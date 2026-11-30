// Evento «energizar» (ficha: energizar.json): pulsos de luz corren por una pieza ruta o linea entre dos de sus lugares
// (el tramo lo resuelve scripts/maqueta_tipos/energizar.py, de `desde` a `hasta`) y la dejan encendida. El primer pulso
// es la cabeza que enciende la línea a su paso; los demás salen detrás a intervalos iguales. Cada nodo del tramo (sus
// extremos y los lugares o vértices de la pieza) destella cuando un pulso lo cruza y queda como brasa; al llegar la cabeza,
// el destino abre anillos. Velocidad constante (la corriente no acelera). La cantidad de pulsos es dibujo, no un dato.
// Seek puro: todo sale de t − e.t.
(function (MAQ) {
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));";
  const ANCHO = 4.0;   // px (medio ancho) de la cinta; el núcleo lo ajusta a la distancia (registrarCinta)
  const NMAX = 8;

  function claveDe(e) { return [e.t, e.pieza, (e.pts || []).length, e.largo].map((v) => String(v)).join("|"); }

  // los tiempos del evento (en segundos desde e.t): salida de cada pulso y cuánto tarda en recorrer el tramo
  function plan(e) {
    const D = Math.max(0.8, e.dur || 3), N = Math.max(1, Math.min(NMAX, e.pulsos || 3));
    const tSale = 0.05 * D, Tv = (N > 1 ? 0.5 : 0.62) * D;
    const gap = N > 1 ? Math.min(0.42 * Tv, (0.9 * D - tSale - Tv) / (N - 1)) : 0;
    return { D, N, tSale, Tv, gap };
  }

  MAQ.EVENTOS.energizar = {
    orden: 44,
    armar(ctx, lista) {
      const { THREE, lin, COL, CFG, ES, scene } = ctx;
      const S = ctx.superficieVista ? ctx.superficieVista(ctx.altura) : ctx.altura;
      const lev = ES.cubos ? 0.55 : 0.42;
      const cAc = lin(COL.acento);
      const cNuc = ES.aditivo ? lin(COL.luces).lerp(lin(COL.acento), 0.3) : lin(COL.acento).lerp(lin(COL.luces), 0.35);
      const cBorde = lin(COL.linea);
      let NP = 1;
      const evs = lista.map((e) => {
        const L = Math.max(1e-3, e.largo || 1);
        const cad = (e.pts || []).map((q, i, a) => [q[0], q[1], q[2], i === a.length - 1 ? 1 : 0]);
        const pts = ctx.pegar(cad, Math.max(0.3, L / 220), lev);
        for (const q of pts) { q.v.y = S(q.v.x, -q.v.z) + lev; q.s = q.s / L; }
        for (let i = 0; i < pts.length; i++) pts[i].salto = i === pts.length - 1;
        const P = plan(e);
        const mat = new THREE.ShaderMaterial({
          uniforms: { ...ctx.uComun(), uAncho: { value: ES.aditivo ? ANCHO : ANCHO * 1.35 }, cAc: { value: cAc }, cNuc: { value: cNuc }, cBorde: { value: cBorde },
            uCab: { value: 0 }, uAlfa: { value: 0 }, uResp: { value: 1 }, uL: { value: L }, uSig: { value: Math.max(1.2, 0.028 * L) },
            uP: { value: new Array(NMAX).fill(-9) }, uAditivo: { value: ES.aditivo ? 1 : 0 }, uNoche: { value: ES.noche ? 1 : 0 } },
          vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false, depthTest: true,
          blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
          fragmentShader: `uniform vec3 cAc, cNuc, cBorde; uniform float uCab, uAlfa, uResp, uL, uSig, uAditivo, uNoche; uniform float uP[${NMAX}];
            varying float vLado, vS;
            void main(){ if (vS > uCab + 0.001) discard;
              float l = abs(vLado);
              float perfil = exp(-l * l * 4.5) * (1.0 - smoothstep(0.84, 1.0, l));
              float pul = 0.0;
              for (int k = 0; k < ${NMAX}; k++) { float d = (vS - uP[k]) * uL; if (uP[k] > -1.0) {
                float q = d / uSig; pul += exp(-q * q) * (d < 0.0 ? 1.0 : 0.0) + exp(-q * q * 9.0) * (d >= 0.0 ? 1.0 : 0.0); } }
              pul = clamp(pul, 0.0, 1.6);
              float b = (uAditivo > 0.5 ? 0.46 + 0.12 * uNoche : 0.82) * uResp + 1.1 * pul;
              float a = uAlfa * perfil * clamp(b, 0.0, 1.0); if (a < 0.004) discard;
              vec3 c = mix(cAc, cNuc, clamp(pul, 0.0, 1.0) * exp(-l * l * 10.0));
              if (uAditivo < 0.5) c = mix(cBorde, c, smoothstep(0.55, 0.85, 1.0 - l * 0.9 + 0.35));
              ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
        const m = new THREE.Mesh(ctx.geoCinta(pts), mat); m.frustumCulled = false; m.renderOrder = 11; m.visible = false; scene.add(m);
        if (ctx.registrarCinta) ctx.registrarCinta(mat, ES.aditivo ? ANCHO : ANCHO * 1.35);
        // los nodos: su posición 3D y su fracción del tramo
        const nodos = (e.nodos || e.pts || []).map((q) => ({ v: ctx.V3(q[0], q[1], lev + 0.25), f: q[2] / L }));
        NP += NMAX + nodos.length;
        return { e, m, mat, pts, nodos, P, clave: claveDe(e) };
      });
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
            float an = (anillo(r, clamp(vFase, 0.0, 1.0)) + anillo(r, clamp(vFase - 0.35, 0.0, 1.0)) * step(0.35, vFase)) * vAn;
            float w = nuc / max(nuc + br, 1e-4);
            vec3 c = uAditivo > 0.5 ? mix(mix(cBrasa, cAc, w), cNuc, clamp(nuc - 0.6, 0.0, 1.0)) : mix(cBorde, mix(cBrasa, cAc, w), clamp((nuc + br + an) * 1.6, 0.0, 1.0));
            float a = clamp(nuc + br + an * 0.9, 0.0, 1.0) * (1.0 - smoothstep(0.92, 1.0, r)); if (a < 0.003) discard;
            ${SRGB} gl_FragColor = vec4(c, a); }` });
      const puntos = new THREE.Points(g, mp); puntos.frustumCulled = false; puntos.renderOrder = 13; scene.add(puntos);
      return { lista, evs, puntos, NP, marcas: [] };
    },
    inicio(t, st) {
      if (!st) return;
      for (const v of st.evs) v.m.visible = false;
      st.marcas = [];
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      const { suave, clamp } = ctx, tr = t - e.t, queda = e.queda !== false;
      let iv = st.lista.indexOf(e); if (iv < 0) { const k = claveDe(e); iv = st.evs.findIndex((v) => v.clave === k); }
      const V = st.evs[iv]; if (!V) return;
      const { D, N, tSale, Tv, gap } = V.P;
      const fin = queda ? 1 : 1 - suave(D, D + 0.6, tr);
      if (fin <= 0) return;
      const U = V.mat.uniforms;
      // cada pulso: su fracción del tramo (linear: velocidad constante); -9 = todavía no sale o ya llegó
      const pos = [];
      for (let k = 0; k < NMAX; k++) {
        const u = k < N ? (tr - tSale - k * gap) / Tv : -1;
        pos.push(u > 0 && u < 1 ? u : -9);
        U.uP.value[k] = u > 0 && u < 1 ? u : -9;
      }
      const cab = clamp((tr - tSale) / Tv);
      const enc = suave(tSale * 0.5, tSale + 0.06 * D, tr);
      const llega = tSale + Tv;
      // al terminar queda encendida y respira apenas
      const reposo = suave(D * 0.9, D + 0.4, tr);
      U.uCab.value = cab; U.uAlfa.value = 0.95 * enc * fin;
      U.uResp.value = 1 + reposo * 0.18 * (0.5 + 0.5 * Math.sin(tr * 2.1 + 6.283 * ctx.hash(iv, 3)));
      V.m.visible = true;
      // las cabezas de los pulsos (puntos que brillan sobre la cinta)
      const ultimo = V.pts.length - 1;
      for (let k = 0; k < N; k++) {
        const u = pos[k]; if (u < 0) continue;
        const i = Math.min(ultimo, Math.round(u * ultimo));
        st.marcas.push({ p: V.pts[i].v, nuc: (k === 0 ? 0.95 : 0.6) * enc * fin, br: 0, an: 0, fase: 0, tam: k === 0 ? 0.24 : 0.17 });
      }
      // los nodos: destello cuando un pulso los cruza, brasa después; el destino abre anillos con la cabeza
      for (let j = 0; j < V.nodos.length; j++) {
        const nd = V.nodos[j], f = nd.f, esFin = j === V.nodos.length - 1, esIni = j === 0;
        const t0 = tSale + f * Tv;               // cuando la cabeza lo cruza
        if (tr < t0 - 0.05 && !esIni) continue;
        let fl = 0;
        for (let k = 0; k < N; k++) {
          const tk = tSale + k * gap + f * Tv, dt = tr - tk;
          if (dt > -0.04) fl += (k === 0 ? 1 : 0.55) * Math.exp(-Math.max(0, dt) * 4.2) * suave(-0.04, 0.02, dt);
        }
        const brasa = (esIni ? enc : suave(t0 - 0.02, t0 + 0.2, tr)) * (0.5 + (esFin ? 0.15 : 0)) *
          (0.9 + 0.1 * Math.sin(tr * 2.3 + 6.283 * ctx.hash(iv * 17 + j, 7)));
        const dtF = tr - llega, an = esFin && dtF > 0 ? 1 - suave(1.4, 2.2, dtF) : 0;
        const big = esFin ? 1.25 : esIni ? 1.0 : 0.8;
        st.marcas.push({ p: nd.v, nuc: Math.min(1.6, fl) * big * fin, br: brasa * fin, an: an * fin, fase: Math.max(0, dtF) / 1.6,
          tam: (esFin ? 0.62 : esIni ? 0.5 : 0.38) * (ctx.ES.aditivo ? 1 : 1.25) });
      }
    },
    en(t, st) {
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
