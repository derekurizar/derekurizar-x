// Evento «tunelmapa» (ficha: tunelmapa.json; reglas: scripts/maqueta_tipos/tunelmapa.py): un conducto SUBTERRÁNEO
// esquemático entre dos lugares del relieve (un túnel de aducción, una conducción bajo un cerro). Una recta punteada y
// tenue, posada apenas sobre el suelo que se ve, se traza de `desde` a `hacia` en la primera parte del evento (fracción
// `traza` de `dur`); en cada extremo, una boca: un anillo bajo y un punto de agua. Ya trazada, un pulso de agua (núcleo
// claro con estela) la recorre en el sentido del flujo, una y otra vez cada `periodo_s`. Solo une los extremos: es recta
// y a rayas para no afirmar el trazado real. Sin texto en el 3D. Seek puro: todo sale de t − e.t.
(function (MAQ) {
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));";
  const FRAG = `uniform vec3 cBase, cAgua, cClaro; uniform float uAlfa, uDib, uRaya, uL, uHalo, uPul, uFase, uNP;
    varying float vLado, vS;
    void main(){ if (vS > uDib) discard;
      float l = abs(vLado), e = 1.0 - l;
      float perfil = uHalo > 0.5 ? pow(e, 2.4) : smoothstep(0.0, 0.5, e);
      float f = fract(vS / uRaya);
      float raya = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.5, 0.56, f));       // rayas: es un conducto oculto
      float u = vS / uL, p = 0.0;
      if (uPul > 0.001) for (int k = 0; k < 4; k++) { if (float(k) >= uNP) break;
        float cab = fract(uFase + float(k) / uNP);                                          // dónde va la cabeza (0..1)
        float d = cab - u;                                                                  // fracción detrás de la cabeza
        float vive = smoothstep(0.0, 0.06, cab) * (1.0 - smoothstep(0.94, 1.0, cab));       // nace y muere en las bocas
        p += vive * (d >= 0.0 ? exp(-d * 9.0) * (1.0 - smoothstep(0.0, 0.004, -d)) : exp(-d * d * 4.0e4)); }
      p = clamp(p * uPul, 0.0, 1.0);
      float base = 0.42 * raya;                                                             // tenue cuando no pasa agua
      float a = uAlfa * perfil * clamp(base + p * (0.55 + 0.45 * raya), 0.0, 1.0);
      a *= smoothstep(0.0, uL * 0.015, vS);
      if (a < 0.004) discard;
      vec3 c = mix(cBase, mix(cAgua, cClaro, p * p), clamp(p * 1.4, 0.0, 1.0));
      ${SRGB} gl_FragColor = vec4(c, a); }`;

  function claveDe(e) { return [e.t, e.x0, e.y0, e.x1, e.y1].map((v) => Number(v).toFixed(3)).join("|"); }

  MAQ.EVENTOS.tunelmapa = {
    orden: 44,
    armar(ctx, lista) {
      const { THREE, COL, ES, lin, scene } = ctx;
      const cBase = lin(COL.secundario || COL.linea), cAgua = lin(COL.mar).lerp(lin(COL.luz || COL.luces), 0.35);
      const cClaro = lin(COL.mar).lerp(lin(COL.luz || COL.luces), 0.85);
      const evs = lista.map((e) => {
        const L = e.largo, lev = e.lev + (ctx.escala === "pais" ? 0.3 : ctx.metros(0.6));
        const paso = Math.max(1e-3, Math.min(L / 180, ctx.escala === "pais" ? 0.6 : ctx.metros(4)));
        const pts = ctx.pegar([[e.x0, e.y0, 0], [e.x1, e.y1, L]], paso, 0);
        for (const q of pts) { q.v.y = ctx.sueloVisto(q.v.x, -q.v.z) + lev; }
        const geo = ctx.geoCinta(pts), capas = [];
        for (const halo of [true, false]) {
          const mat = new THREE.ShaderMaterial({
            uniforms: { ...ctx.uComun(), uAncho: { value: 1 }, cBase: { value: cBase }, cAgua: { value: cAgua }, cClaro: { value: cClaro },
              uAlfa: { value: 0 }, uDib: { value: -1 }, uRaya: { value: Math.max(1e-3, e.raya) }, uL: { value: L }, uHalo: { value: halo ? 1 : 0 },
              uPul: { value: 0 }, uFase: { value: 0 }, uNP: { value: Math.max(1, Math.min(4, e.pulsos || 1)) } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG, transparent: true, depthWrite: false,
            blending: halo && ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
          const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = halo ? 8 : 9; m.visible = false; scene.add(m);
          ctx.registrarCinta(mat, e.ancho_px * (halo ? 4.2 : 1), 1);
          capas.push({ m, mat, halo, k: halo ? (ES.aditivo ? 0.5 : 0.22) : 1 });
        }
        // las bocas y las cabezas del pulso: puntos en píxeles (2 bocas + hasta 4 cabezas)
        const N = 6, g = new THREE.BufferGeometry(), F = (k) => new THREE.BufferAttribute(new Float32Array(N * k), k);
        g.setAttribute("position", F(3)); g.setAttribute("aBoca", F(1)); g.setAttribute("aCab", F(1));
        const z0 = ctx.sueloVisto(e.x0, e.y0) + lev, z1 = ctx.sueloVisto(e.x1, e.y1) + lev;
        g.attributes.position.setXYZ(0, e.x0, z0, -e.y0); g.attributes.position.setXYZ(1, e.x1, z1, -e.y1);
        const mp = new THREE.ShaderMaterial({
          uniforms: { cBase: { value: cBase }, cAgua: { value: cAgua }, cClaro: { value: cClaro }, uTam: { value: 10 * e.ancho_px }, uAditivo: { value: ES.aditivo ? 1 : 0 } },
          transparent: true, depthWrite: false, depthTest: false, blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: `attribute float aBoca, aCab; uniform float uTam; varying float vBoca, vCab;
            void main(){ vBoca = aBoca; vCab = aCab; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              gl_PointSize = (aBoca + aCab) > 0.001 ? uTam * (aBoca > 0.001 ? 1.5 : 1.0) : 0.0; }`,
          fragmentShader: `uniform vec3 cBase, cAgua, cClaro; uniform float uAditivo; varying float vBoca, vCab;
            void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
              float q = (r - 0.62) / 0.11, anillo = exp(-q * q) * vBoca;                       // la boca: un anillo bajo
              float gota = exp(-r * r * 14.0) * 0.8 * vBoca;                                    // y su agua
              float cab = (exp(-r * r * 40.0) + exp(-r * r * 6.0) * 0.35) * vCab;              // la cabeza del pulso
              float a = clamp(anillo * 0.85 + gota + cab, 0.0, 1.0) * (1.0 - smoothstep(0.9, 1.0, r)); if (a < 0.003) discard;
              vec3 c = mix(mix(cBase, cAgua, clamp(gota * 1.3, 0.0, 1.0)), cClaro, clamp(cab, 0.0, 1.0));
              ${SRGB} gl_FragColor = vec4(c, a); }` });
        const puntos = new THREE.Points(g, mp); puntos.frustumCulled = false; puntos.renderOrder = 12; puntos.visible = false; scene.add(puntos);
        return { e, L, capas, puntos, g, z0, z1, clave: claveDe(e) };
      });
      return { lista, evs };
    },
    inicio(t, st) {
      if (!st) return;
      for (const v of st.evs) { for (const c of v.capas) c.m.visible = false; v.puntos.visible = false; }
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      const { suave, clamp } = ctx;
      let iv = st.lista.indexOf(e); if (iv < 0) { const k = claveDe(e); iv = st.evs.findIndex((v) => v.clave === k); }
      const V = st.evs[iv]; if (!V) return;
      const D = Math.max(0.6, e.dur || 4), tr = t - e.t, Tz = clamp(e.traza, 0.05, 0.9) * D;
      const fin = e.queda ? 1 : 1 - suave(D, D + 0.6, tr);
      if (fin <= 0) return;
      const x = clamp(tr / Tz), dib = x <= 0 ? -1 : V.L * (1 - Math.pow(1 - x, 2.0));
      const enc = suave(0, 0.25, tr) * fin;
      const pul = e.pulso ? suave(Tz, Tz + 0.35, tr) * fin : 0;
      const fase = Math.max(0, tr - Tz) / Math.max(0.3, e.periodo_s);
      for (const c of V.capas) {
        const U = c.mat.uniforms; c.m.visible = true;
        U.uDib.value = x >= 1 ? V.L * 1.01 : dib; U.uAlfa.value = c.k * enc; U.uPul.value = pul; U.uFase.value = fase;
      }
      // bocas: la de salida al empezar, la de llegada cuando el trazo la alcanza; respiran poco
      const G = V.g.attributes, resp = 0.88 + 0.12 * Math.sin(tr * 2.2 + 6.283 * ctx.hash(iv, 3));
      G.aBoca.setX(0, enc * resp); G.aBoca.setX(1, suave(0.85, 1.0, x) * fin * resp);
      const n = Math.max(1, Math.min(4, e.pulsos || 1));
      for (let k = 0; k < 4; k++) {
        let a = 0, px = 0, py = 0, pz = 0;
        if (k < n && pul > 0) {
          const cab = ((fase + k / n) % 1 + 1) % 1, vive = suave(0, 0.06, cab) * (1 - suave(0.94, 1.0, cab));
          px = e.x0 + (e.x1 - e.x0) * cab; py = e.y0 + (e.y1 - e.y0) * cab;
          pz = ctx.sueloVisto(px, py) + (V.z0 - ctx.sueloVisto(e.x0, e.y0));
          a = pul * vive;
        }
        G.position.setXYZ(2 + k, px, pz, -py); G.aCab.setX(2 + k, a);
      }
      for (const k of ["position", "aBoca", "aCab"]) G[k].needsUpdate = true;
      V.puntos.visible = true;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
