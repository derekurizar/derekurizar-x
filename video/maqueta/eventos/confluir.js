// Evento «confluir» (ficha: confluir.json): las rutas elegidas de una pieza carreteras se encienden desde sus extremos y
// corren por la red a la vez hasta un lugar central (con sentido «desde», salen de él). Cada camino (resuelto en
// scripts/maqueta_tipos/confluir.py, del extremo al centro por los tramos de la red) es una cinta en el acento con una
// cabeza brillante que avanza y deja la línea encendida; por lo encendido viajan pulsos de luz en el sentido del evento.
// Todas las cabezas llegan juntas: el centro destella, abre anillos y queda encendido. Seek puro: todo sale de t − e.t.
(function (MAQ) {
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));";
  const ANCHO = 4.2;   // px (medio ancho) de la cinta; el núcleo lo ajusta a la distancia (registrarCinta)

  function claveDe(e) { return [e.t, e.cx, e.cy, (e.caminos || []).length].map((v) => Number(v).toFixed(3)).join("|"); }

  MAQ.EVENTOS.confluir = {
    orden: 43,
    armar(ctx, lista) {
      const { THREE, lin, COL, CFG, ES, scene } = ctx;
      const S = ctx.superficieVista ? ctx.superficieVista(ctx.altura) : ctx.altura;
      const lev = ES.cubos ? 0.5 : 0.38;
      const cAc = lin(COL.acento), cNuc = ES.aditivo ? lin(COL.luces).lerp(lin(COL.acento), 0.35) : lin(COL.acento).lerp(lin(COL.luces), 0.3);
      const cBorde = lin(COL.linea);
      let NP = 1;
      const evs = lista.map((e) => {
        const desde = e.sentido === "desde";
        const cams = (e.caminos || []).map((k) => {
          const L = Math.max(1e-3, k.km || k.pts[k.pts.length - 1][2]);
          const cad = k.pts.map((q, i) => [q[0], q[1], q[2], i === k.pts.length - 1 ? 1 : 0]);
          const pts = ctx.pegar(cad, 0.8, lev);
          for (const q of pts) { q.v.y = S(q.v.x, -q.v.z) + lev; const u = q.s / L; q.s = desde ? 1 - u : u; }
          if (desde) pts.reverse();   // la cinta crece de s = 0 (el centro) a s = 1 (el extremo)
          for (let i = 0; i < pts.length; i++) pts[i].salto = i === pts.length - 1;
          const mat = new THREE.ShaderMaterial({
            uniforms: { ...ctx.uComun(), uAncho: { value: ANCHO }, cAc: { value: cAc }, cNuc: { value: cNuc }, cBorde: { value: cBorde },
              uCab: { value: 0 }, uAlfa: { value: 0 }, uFase: { value: 0 }, uPul: { value: 0 }, uNP: { value: e.pulsos || 0 }, uL: { value: L },
              uAditivo: { value: ES.aditivo ? 1 : 0 } },
            vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false, depthTest: true,
            blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
            fragmentShader: `uniform vec3 cAc, cNuc, cBorde; uniform float uCab, uAlfa, uFase, uPul, uNP, uL, uAditivo; varying float vLado, vS;
              void main(){ if (vS > uCab + 0.002) discard;
                float l = abs(vLado);
                float perfil = exp(-l * l * 5.0) * (1.0 - smoothstep(0.82, 1.0, l));
                float atras = (uCab - vS) * uL;                       // km detrás de la cabeza
                float cabeza = exp(-atras * atras / 18.0) * step(uCab, 0.999);
                float pul = 0.0;
                if (uNP > 0.5) { float ph = fract(vS * uNP - uFase); pul = smoothstep(0.62, 0.96, ph) * (1.0 - smoothstep(0.96, 1.0, ph)); }
                float b = 0.42 + 0.9 * pul * uPul + 1.2 * cabeza;
                float a = uAlfa * perfil * clamp(b, 0.0, 1.0); if (a < 0.004) discard;
                vec3 c = mix(cAc, cNuc, clamp(pul * uPul * 0.8 + cabeza, 0.0, 1.0) * exp(-l * l * 12.0));
                if (uAditivo < 0.5) c = mix(cBorde, c, smoothstep(0.55, 0.85, 1.0 - l * 0.9 + 0.35));
                ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
          const m = new THREE.Mesh(ctx.geoCinta(pts), mat); m.frustumCulled = false; m.renderOrder = 10; m.visible = false; scene.add(m);
          if (ctx.registrarCinta) ctx.registrarCinta(mat, ANCHO);
          return { m, mat, pts };
        });
        NP += cams.length * 2 + 1;
        return { e, cams, clave: claveDe(e) };
      });
      // los puntos: el centro (núcleo y anillos), las cabezas y una brasa en cada extremo
      const g = new THREE.BufferGeometry(), F = (k) => new THREE.BufferAttribute(new Float32Array(NP * k), k);
      g.setAttribute("position", F(3)); for (const a of ["aNuc", "aBrasa", "aAn", "aFase", "aTam"]) g.setAttribute(a, F(1));
      const mp = new THREE.ShaderMaterial({
        uniforms: { cAc: { value: cAc }, cNuc: { value: cNuc }, cBrasa: { value: lin(COL.acento).lerp(lin(COL.luces), 0.25) }, cBorde: { value: cBorde },
          uTam: { value: CFG.resalte_px || 320 }, uAditivo: { value: ES.aditivo ? 1 : 0 } },
        transparent: true, depthWrite: false, depthTest: false, blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: `attribute float aNuc, aBrasa, aAn, aFase, aTam; uniform float uTam; varying float vNuc, vBrasa, vAn, vFase;
          void main(){ vNuc = aNuc; vBrasa = aBrasa; vAn = aAn; vFase = aFase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = (aNuc + aBrasa + aAn) > 0.001 ? uTam * aTam : 0.0; }`,
        fragmentShader: `uniform vec3 cAc, cNuc, cBrasa, cBorde; uniform float uAditivo; varying float vNuc, vBrasa, vAn, vFase;
          float anillo(float r, float ph) { float rr = 0.14 + 0.8 * ph, q = (r - rr) / 0.03; return exp(-q * q) * pow(1.0 - ph, 1.3); }
          void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
            float nuc = (exp(-r * r * 300.0) * 1.25 + exp(-r * r * 42.0) * 0.7 + exp(-r * r * 9.0) * 0.2) * vNuc;
            float br = (exp(-r * r * 160.0) * 0.85 + exp(-r * r * 26.0) * 0.3) * vBrasa;
            float an = (anillo(r, fract(vFase)) + anillo(r, fract(vFase + 0.5))) * vAn;
            float w = nuc / max(nuc + br, 1e-4);
            vec3 c = uAditivo > 0.5 ? mix(mix(cBrasa, cAc, w), cNuc, clamp(nuc - 0.6, 0.0, 1.0)) : mix(cBorde, mix(cBrasa, cAc, w), clamp((nuc + br + an) * 1.6, 0.0, 1.0));
            float a = clamp(nuc + br + an * 0.9, 0.0, 1.0) * (1.0 - smoothstep(0.92, 1.0, r)); if (a < 0.003) discard;
            ${SRGB} gl_FragColor = vec4(c, a); }` });
      const puntos = new THREE.Points(g, mp); puntos.frustumCulled = false; puntos.renderOrder = 12; scene.add(puntos);
      return { lista, evs, puntos, NP, marcas: [] };
    },
    inicio(t, st) {
      if (!st) return;
      for (const v of st.evs) for (const c of v.cams) c.m.visible = false;
      st.marcas = [];
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      const { suave, clamp } = ctx, D = Math.max(0.6, e.dur), tr = t - e.t, queda = e.queda !== false;
      let iv = st.lista.indexOf(e); if (iv < 0) { const k = claveDe(e); iv = st.evs.findIndex((v) => v.clave === k); }
      const V = st.evs[iv]; if (!V) return;
      const fin = queda ? 1 : 1 - suave(D, D + 0.6, tr);
      if (fin <= 0) return;
      const desde = e.sentido === "desde";
      const tSale = 0.06 * D, tLlega = 0.7 * D;
      const x = clamp((tr - tSale) / (tLlega - tSale)), s = x * x * (3 - 2 * x) * 0.85 + x * 0.15;   // arranque y llegada suaves
      const enc = suave(tSale, tSale + 0.1 * D, tr);
      const pul = suave(tSale + 0.1 * D, tSale + 0.3 * D, tr) * (1 - suave(D, D + 0.8, tr));   // los pulsos se calman al terminar
      const fase = Math.max(0, tr - tSale) / Math.max(0.4, e.periodo_s || 1.2);
      const llega = suave(tLlega - 0.03 * D, tLlega + 0.08 * D, tr), tl = Math.max(0, tr - tLlega);
      for (let j = 0; j < V.cams.length; j++) {
        const C = V.cams[j], U = C.mat.uniforms;
        C.m.visible = true;
        U.uCab.value = s; U.uAlfa.value = 0.95 * enc * fin; U.uFase.value = fase; U.uPul.value = pul;
        // la cabeza (se apaga al llegar) y la brasa del extremo
        if (s < 0.999) { const i = Math.min(C.pts.length - 1, Math.round(s * (C.pts.length - 1)));
          st.marcas.push({ p: C.pts[i].v, nuc: 0.9 * enc * (1 - llega), br: 0, an: 0, fase: 0, tam: 0.26 }); }
        const ext = desde ? C.pts[C.pts.length - 1].v : C.pts[0].v;
        const respira = 0.86 + 0.14 * Math.sin(t * 2.4 + 6.283 * ctx.hash(iv * 31 + j, 5));
        const brExt = desde ? suave(tLlega - 0.05 * D, tLlega + 0.15 * D, tr) : enc;
        st.marcas.push({ p: ext, nuc: 0, br: 0.55 * brExt * respira * fin, an: 0, fase: 0, tam: 0.42 });
      }
      // el centro: con «hacia» destella al llegar; con «desde» se enciende al salir y destella cuando las cabezas llegan
      const cen = desde ? enc : llega;
      if (cen > 0) {
        const nuc = cen * (1 + 0.7 * Math.exp(-tl * 3.5) * llega) * (0.94 + 0.06 * Math.cos(tr / 2.2 * 6.283));
        const an = llega * (1 - suave(1.6, 2.8, tl));
        st.marcas.push({ p: ctx.V3(e.cx, e.cy, 0.6), nuc: nuc * fin, br: 0, an: an * fin, fase: tl / 1.4, tam: 0.86 });
      }
      // el resto de la red baja mientras corre (lo lee la pieza carreteras en su `en`)
      if (e.apaga_resto && e.pieza && ctx.cuadro.brillo) {
        const k = suave(0, 0.12 * D, tr) * (queda ? 1 : 1 - suave(D, D + 0.6, tr)), b = 1 - 0.75 * k;
        if (b < 0.999) ctx.cuadro.brillo[e.pieza] = Math.min(ctx.cuadro.brillo[e.pieza] || 1, b);
      }
      // las luces del lugar central (si hay una pieza luces con ese id) se avivan
      if (e.hacia_id && ctx.luces) for (const l of ctx.luces) if (l.id === e.hacia_id) { const k = cen * fin; l.v = l.v * (1 - k) + 1.5 * k; }
    },
    en(t, st, ctx) {
      if (!st) return;
      const G = st.puntos.geometry.attributes;
      for (const k of ["aNuc", "aBrasa", "aAn"]) G[k].array.fill(0);
      let n = 0;
      for (const m of st.marcas) {
        if (n >= st.NP) break;
        G.position.setXYZ(n, m.p.x, m.p.y, m.p.z); G.aNuc.setX(n, m.nuc); G.aBrasa.setX(n, m.br); G.aAn.setX(n, m.an); G.aFase.setX(n, m.fase); G.aTam.setX(n, m.tam); n++;
      }
      for (const k of ["position", "aNuc", "aBrasa", "aAn", "aFase", "aTam"]) G[k].needsUpdate = true;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
