// Evento «perfilplan» (ficha: perfilplan.json; reglas: scripts/maqueta_tipos/perfilplan.py): EL PLAN dibujado sobre un
// `taludcorte`, no la obra hecha. En el corte lateral (las dos puntas del bloque) aparece una LÍNEA DISCONTINUA que va del
// pie a la cima con el ángulo anunciado (`angulo`; por defecto el angulo_final de la pieza) y, con `cuna`, una CUÑA tenue
// rayada marca la tierra que quedaría entre la pared de hoy y esa línea: la que habría que sacar. Arriba, sobre la meseta,
// una banda tenue y otra línea discontinua marcan hasta dónde llegaría la nueva cresta.
// En el cerro no se mueve nada: ni máquinas, ni obreros, ni tierra que se va. La línea es recta (el ángulo), sin bermas:
// no afirma cuántas bermas ni su ancho. La cifra del ángulo o del volumen va en la capa 2D con su respaldo.
// La geometría es la de la pieza: MAQ.TALUDCORTE (perfil, fondo, VL, D) con sus mismos parámetros (los copia el resolver).
// Seek puro: todo sale de t; sin azar más que el fijo de ctx.hash. Sin colores escritos (ctx.COL, ctx.lin, ctx.tonos).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const clave = (e) => e.pieza + "|" + e.t + "|" + e.dur;

  MAQ.EVENTOS.perfilplan = {
    orden: 49,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, scene, metros, clamp } = ctx;
      const T = MAQ.TALUDCORTE;
      if (!T) return null;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const cAcento = lin(COL.acento || COL.secundario);
      const cLinea = cAcento.clone().multiplyScalar(noche ? 1.35 : 1.0);
      const cHalo = tonos.linea.clone().lerp(tonos.muro, oscuro ? 0.2 : 0.7);
      const cCuna = cAcento.clone().lerp(tonos.muro, 0.15);
      const items = {};

      // una cinta propia (VERT_CINTA del núcleo): se dibuja hasta `uHasta` (en metros de arco) y en rayas de `uRaya` m
      const cinta = (pts, color, px, orden, raya, halo) => {
        const mat = new THREE.ShaderMaterial({
          uniforms: Object.assign(ctx.uComun(), { uAncho: { value: px }, cColor: { value: color.clone() }, uAlfa: { value: 0 },
            uHasta: { value: 0 }, uRaya: { value: raya }, uHalo: { value: halo ? 1 : 0 } }),
          vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false, depthTest: true,
          fragmentShader: SRGB + "uniform vec3 cColor; uniform float uAlfa, uHasta, uRaya, uHalo; varying float vLado, vS;" +
            "void main(){ if (vS > uHasta) discard; float a = uAlfa * smoothstep(0.0, 0.5, 1.0 - abs(vLado));" +
            " if (uRaya > 0.0 && uHalo < 0.5) { float f = fract(vS / uRaya); a *= smoothstep(0.0, 0.04, f) * (1.0 - smoothstep(0.56, 0.62, f)); }" +
            " float cab = 1.0 - smoothstep(0.0, uRaya * 0.8 + 0.01, uHasta - vS); vec3 c = mix(cColor, vec3(1.0), 0.35 * cab * (1.0 - uHalo));" +
            " if (a < 0.01) discard; gl_FragColor = vec4(srgb(c), a); }" });
        mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -6;
        const m = new THREE.Mesh(ctx.geoCinta(pts), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
        ctx.registrarCinta(mat, px, 1);
        return mat;
      };
      // una cara translúcida rayada (la cuña y la banda de la meseta): aP = (u, z) en metros para la trama
      const mkCara = (pos, aP, idx, orden) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute("aP", new THREE.BufferAttribute(new Float32Array(aP), 2)); g.setIndex(idx);
        const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
          uniforms: { cA: { value: cCuna.clone() }, uA: { value: 0 }, uTr: { value: noche ? 0.55 : 0.45 } },
          vertexShader: "attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "uniform vec3 cA; uniform float uA, uTr; varying vec2 vP;" +
            "void main(){ float d = fract((vP.x + vP.y) / 3.2); float raya = smoothstep(0.0, 0.08, d) * (1.0 - smoothstep(0.32, 0.4, d));" +
            " float a = uA * (uTr + (1.0 - uTr) * raya); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }" });
        mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -4;
        const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
        return mat;
      };

      lista.forEach((e) => {
        const M = metros(1), ph = fase(e.semilla || 1), H = e.alto_m || 70, N = clamp(e.bermas | 0, 0, 6);
        const ang0 = e.epoca === "abatido" ? (e.angulo_final || 40) : (e.angulo_pieza || 75);
        const angP = clamp(e.angulo || e.angulo_final || 40, 15, 85);
        const VL = T.VL, D = T.D;
        const UH = T.fondo(e.angulo_pieza || 75, e.angulo_final || 40, H, N);
        const r = (e.rumbo || 0) * Math.PI / 180, fx = Math.cos(r), fy = Math.sin(r);
        const y0 = ctx.suelo(e.x, e.y);
        const W2 = (u, v) => [e.x + (-u * fx - v * fy) * M, e.y + (-u * fy + v * fx) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return new THREE.Vector3(x, y0 + (D + z) * M, -y); };
        const P0 = T.perfil(ang0, H, N), uc0 = P0[P0.length - 1][0];
        const meseta = (u, v) => H + 1.6 * Math.sin(v / 37 + ph) * liso(uc0 + 2, uc0 + 25, u) + 0.8 * Math.sin(v / 13 + 2 * ph) * liso(uc0 + 4, uc0 + 30, u);
        const alto = (u, v) => {
          if (u <= 0) return 0;
          for (let k = 1; k < P0.length; k++) if (u <= P0[k][0]) { const w = (u - P0[k - 1][0]) / Math.max(1e-6, P0[k][0] - P0[k - 1][0]); return P0[k - 1][1] + (P0[k][1] - P0[k - 1][1]) * w; }
          return meseta(u, v);
        };
        const tg = Math.tan(angP * Math.PI / 180), u1 = Math.min(H / tg, UH - 4), zP = (u) => Math.min(H, u * tg);
        const LAT = e.corte_lateral !== false, CUNA = e.cuna !== false;
        const lados = LAT ? [1, -1] : [];
        const largo = Math.hypot(u1, zP(u1));
        const mats = { linea: [], halo: [], cuna: [], banda: [], cresta: [] };
        const raya = Math.max(2.5, largo / 16);

        // ---- la línea del plan en cada corte lateral (de la cara hacia afuera 0.4 m) y su halo para que se lea
        for (const sv of lados) {
          const v = sv * (VL + 0.4), pts = [];
          for (let j = 0; j <= 48; j++) { const u = u1 * j / 48, z = zP(u); pts.push({ v: E(u, v, Math.max(z, 0) + 0.15), s: Math.hypot(u, z), salto: j === 48 }); }
          mats.halo.push(cinta(pts, cHalo, noche ? 6 : 7, 21, raya, true));
          mats.linea.push(cinta(pts, cLinea, noche ? 3.6 : 4, 22, raya, false));
        }
        // ---- la cuña: entre la pared de hoy (arriba) y la línea del plan (abajo), en cada corte lateral
        if (CUNA) {
          for (const sv of lados) {
            const v = sv * (VL + 0.25), pos = [], aP = [], idx = [], NU = 64;
            for (let j = 0; j <= NU; j++) {
              const u = u1 * j / NU, zb = zP(u), zt = Math.max(zb, alto(u, v) - 0.1);
              const A = E(u, v, zb), B = E(u, v, zt);
              pos.push(A.x, A.y, A.z, B.x, B.y, B.z); aP.push(u, zb, u, zt);
              if (j < NU) { const a = 2 * j; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
            }
            mats.cuna.push(mkCara(pos, aP, idx, 20));
          }
          // arriba: la banda de la meseta entre la cresta de hoy y la nueva (lo que se quitaría visto desde arriba)
          if (u1 > uc0 + 1) {
            const pos = [], aP = [], idx = [], NV = 40, NU = 10;
            for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
              const u = uc0 + (u1 - uc0) * i / NU, v = -VL + 2 * VL * j / NV, A = E(u, v, meseta(u, v) + 0.25);
              pos.push(A.x, A.y, A.z); aP.push(u, v);
              if (i < NU && j < NV) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
            }
            mats.banda.push(mkCara(pos, aP, idx, 20));
          }
        }
        // ---- la nueva cresta sobre la meseta: una línea discontinua a lo largo del cerro
        {
          const pts = [];
          for (let j = 0; j <= 60; j++) { const v = -VL + 2 * VL * j / 60; pts.push({ v: E(u1, v, meseta(u1, v) + 0.3), s: (v + VL), salto: j === 60 }); }
          mats.cresta.push(cinta(pts, cLinea, noche ? 3.2 : 3.6, 22, Math.max(4, raya * 1.4), false));
        }
        const gancho = e.t <= 0.1, dur = Math.max(0.6, e.dur || 4);
        items[clave(e)] = { e, mats, largo, VL, t0: e.t - (gancho ? 0.3 * dur : 0), dur, CUNA, ph };
      });
      return { items };
    },
    inicio(t, st) {
      if (!st) return;
      for (const k in st.items) {
        const m = st.items[k].mats;
        for (const g of [m.linea, m.halo, m.cresta]) g.forEach((x) => { x.uniforms.uAlfa.value = 0; x.uniforms.uHasta.value = 0; });
        for (const g of [m.cuna, m.banda]) g.forEach((x) => { x.uniforms.uA.value = 0; });
      }
    },
    aplicar() {},
    // todo sale de t: la línea crece del pie a la cima, luego la cuña y la nueva cresta; el plan se queda dibujado
    en(t, st) {
      if (!st) return;
      for (const k in st.items) {
        const it = st.items[k];
        const f = (t - it.t0) / it.dur;
        if (f <= 0) continue;
        const kl = liso(0, 0.45, f), kc = liso(0.35, 0.75, f), kr = liso(0.55, 0.9, f);
        const resp = 0.9 + 0.1 * Math.sin(TAU * t / 2.4 + it.ph);   // la línea respira apenas: el plan, no la obra
        it.mats.halo.forEach((x) => { x.uniforms.uHasta.value = it.largo * kl + 0.01; x.uniforms.uAlfa.value = 0.55 * liso(0, 0.08, f); });
        it.mats.linea.forEach((x) => { x.uniforms.uHasta.value = it.largo * kl + 0.01; x.uniforms.uAlfa.value = resp * liso(0, 0.08, f); });
        it.mats.cresta.forEach((x) => { x.uniforms.uHasta.value = 2 * it.VL * kr + 0.01; x.uniforms.uAlfa.value = resp * kr; });
        it.mats.cuna.forEach((x) => { x.uniforms.uA.value = 0.42 * kc; });
        it.mats.banda.forEach((x) => { x.uniforms.uA.value = 0.3 * kc; });
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
