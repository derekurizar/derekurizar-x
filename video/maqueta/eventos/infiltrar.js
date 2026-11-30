// Evento «infiltrar» (ficha: infiltrar.json; reglas: scripts/maqueta_tipos/infiltrar.py): LLUEVE sobre una pieza
// `acuiferocorte` y el agua hace dos cosas distintas según dónde cae (`donde`: cerro, ciudad o ambos):
// - EN EL CERRO entra al suelo: las gotas salpican entre el bosque y, en las caras del corte (frente y costado del cerro),
//   un FRENTE MOJADO baja con dedos desde la superficie hasta el nivel freático, con gotas que descienden por él.
// - EN LA CIUDAD no entra: el asfalto y las azoteas se mojan y brillan; el agua de los techos baja por las paredes, corre
//   por las cunetas hacia el frente del bloque, cae por la reja de un TRAGANTE, baja por su tubo y se va por un COLECTOR
//   bajo la calle (en el corte) que sale por el costado del bloque. Bajo el asfalto, el corte queda seco.
// Ilustrativo: sin medida de recarga, de caudal ni de tiempo (la cifra, si la hay, va en la capa 2D con su respaldo).
// La geometría es la de la pieza: usa MAQ.ACUIFEROCORTE (alto, L, WV, D, UCIT, pozosU) y copia de acuiferocorte.js las
// calles, las manzanas, los edificios (para mojar sus azoteas) y el nivel (si allá cambia, cambia aquí).
// Seek puro: todo sale de t; el azar fijo es ctx.hash. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const P_MZ = 56, CALLE = 12, ZS0 = -126;               // copia de acuiferocorte.js
  const Z_COL = -5.5, R_COL = 1.25, R_BAJ = 0.55;        // el colector bajo la calle y la bajada del tragante (m de maqueta)
  const VS = 26, VT = 13;                                // rapidez del agua en la calle y en los techos (m/s de maqueta; didáctica)
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const NOISE = "float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }" +
    "float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }" +
    "float fbm(vec2 p){ return 0.5 * vn(p) + 0.25 * vn(p * 2.03 + 3.1) + 0.125 * vn(p * 4.1 + 7.7); }";
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const sello0 = (u, ph) => ZS0 + 4 * Math.sin(u / 70 + ph) + 2 * Math.sin(u / 23 + 2 * ph);
  const clave = (e) => e.pieza + "|" + e.t + "|" + e.dur;

  // una polilínea [u, v, z] con su largo → dónde va lo andado s
  function cadena(pts) {
    const S = [0];
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; S.push(S[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
    const Lc = S[S.length - 1];
    const en = (s) => {
      s = Math.max(0, Math.min(Lc, s));
      let k = 1; while (k < S.length - 1 && S[k] < s) k++;
      const a = pts[k - 1], b = pts[k], f = (s - S[k - 1]) / ((S[k] - S[k - 1]) || 1);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };
    return { L: Lc, en };
  }

  MAQ.EVENTOS.infiltrar = {
    orden: 48,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, hash, scene, metros, sombra, malla, clamp } = ctx;
      const A = MAQ.ACUIFEROCORTE;
      if (!A) return null;
      const { L, WV, D, UCIT } = A;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const cLluvia = C("costa").lerp(tonos.agua, 0.35).multiplyScalar(noche ? 1.3 : 1);
      const cGota = tonos.agua.clone().lerp(C("costa"), 0.5).multiplyScalar(oscuro ? 2.2 : 1.25);
      const cMoja = tonos.agua.clone().lerp(C("costa"), 0.3).multiplyScalar(oscuro ? 1.5 : 0.95);
      const cFrente = tonos.agua.clone().lerp(C("costa"), 0.6).multiplyScalar(oscuro ? 2.1 : 1.3);
      const cBrillo = tonos.agua.clone().lerp(tonos.linea, 0.4).lerp(C("costa"), 0.2).multiplyScalar(oscuro ? 1.6 : 1.15);
      const cEsc = tonos.agua.clone().lerp(C("costa"), 0.4).lerp(tonos.asfalto, 0.15).multiplyScalar(oscuro ? 2.0 : 1.1);
      const cTubo = tonos.asfalto.clone().lerp(tonos.pavimento, 0.55).multiplyScalar(oscuro ? 1.25 : 1.05), cTuboO = cTubo.clone().multiplyScalar(0.62);
      const cReja = tonos.linea.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(0.55), cMarco = tonos.pavimento.clone().lerp(tonos.muro, 0.4);
      const cBoca = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.35);
      const items = {};

      const mkMat = (o) => new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false }, o));
      const ptsMat = (color, uPx, aditivo) => mkMat({
        uniforms: { uPx, cA: { value: color.clone() } }, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 40.0) : 0.0; vA = aA; }",
        fragmentShader: SRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.5, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA * (1.12 - 0.25 * r)), a); }" });
      const mkPts = (n, color, uPx, orden) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Math.max(1, n) * 3), 3));
        g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(Math.max(1, n)), 1));
        g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(Math.max(1, n)), 1));
        const m = new THREE.Points(g, ptsMat(color, uPx, false)); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
        return g;
      };

      lista.forEach((e, ie) => {
        const K = e.tamano || 1, M = metros(1) * K, ph = fase(e.semilla || 1), CERRO = !!e.cerro, UC = CERRO ? UCIT : L;
        const r = (e.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (e.semilla || 1) * 7919 + (e.np || 0) * 104729, hz = (i, k) => hash(i + sem, k);
        const ev = (i, k) => hash(i + 31 * (e.e_semilla || 1) + 977 * ie, k);
        const y0 = ctx.suelo(e.x, e.y);
        const W2 = (u, v) => [e.x + (u * ux - v * uy) * M, e.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const h = (u, v) => A.alto(u, v, ph, CERRO);
        const LL = clamp(e.lluvia == null ? 0.8 : e.lluvia, 0, 1);
        const enCerro = CERRO && (e.donde === "cerro" || e.donde === "ambos");
        const enCiudad = e.donde === "ciudad" || e.donde === "ambos";
        const gancho = e.t <= 0.1, dur = Math.max(0.5, e.dur || 6);
        const t0 = e.t - (gancho ? 0.3 * dur : 0), tE = e.t + dur;
        const uPx = { value: 1 }, uT = { value: 0 }, uOn = { value: 0 };

        // ---- la ciudad de la pieza (copia de acuiferocorte.js): calles, pozos y edificios con su azotea
        const callesU = () => { const a = []; for (let u = -L + 30; u < UC - 8; u += P_MZ) a.push(u); return a; };
        const callesV = () => { const a = []; for (let v = -WV + 34; v < WV - 8; v += P_MZ) a.push(v); return a; };
        const CU = callesU(), CV = callesV();
        const NP = clamp(e.pozos | 0, 1, 6), PZ = A.pozosU(NP, clamp(e.hondos | 0, 0, 3), CERRO);
        const POZOS = PZ.u.map((u, i) => ({ u, hondo: PZ.hondo[i], edificio: !PZ.hondo[i] && i % 2 === 1 }));
        const libre = (u, v, m) => POZOS.every((q) => Math.abs(u - q.u) > 11 + m || v > -WV + 30 + m);
        const cortes = (ls, a, b) => { const out = [a]; for (const c of ls) out.push(c - CALLE / 2, c + CALLE / 2); out.push(b); const r_ = []; for (let i = 0; i < out.length; i += 2) if (out[i + 1] - out[i] > 6) r_.push([out[i], out[i + 1]]); return r_; };
        const MU = cortes(CU, -L, UC - 2), MV = cortes(CV, -WV, WV), EDIF = [];
        let kb = 0;
        for (const [ua, ub] of MU) for (const [va, vb] of MV) {
          const nu = (ub - ua) > 30 ? 2 : 1, nv = (vb - va) > 30 ? 2 : 1;
          for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
            const lu0 = ua + 3 + (ub - ua - 6) * a / nu, lu1 = ua + 3 + (ub - ua - 6) * (a + 1) / nu, lv0 = va + 3 + (vb - va - 6) * b / nv, lv1 = va + 3 + (vb - va - 6) * (b + 1) / nv;
            const k = kb++;
            if (!libre((lu0 + lu1) / 2, lv0, 6) || hz(k, 16) > 0.9) continue;
            const m = 0.8 + 1.6 * hz(k, 17), H = 7 + 34 * Math.pow(hz(k, 18), 2) * (1 - 0.4 * liso(UC - 60, UC, lu1));
            EDIF.push([lu0 + m, lu1 - m, lv0 + m, lv1 - m, H]);
          }
        }
        POZOS.forEach((q, i) => { if (q.edificio) EDIF.push([q.u - 10, q.u + 10, -WV + 2, -WV + 22, 30 + 14 * hz(i, 30)]); });
        const techo = (u, v) => { for (const b of EDIF) if (u > b[0] && u < b[1] && v > b[2] && v < b[3]) return b[4] + 0.3; return 0.32; };

        // ---- el nivel (copia de acuiferocorte.js: de nivel a nivel_final, o la fase «bajar» de la pieza)
        const loma = (u) => (CERRO ? 12 * liso(60, 200, u) : 0);
        const nivelZ = (t, u) => {
          let n = clamp(e.nivel == null ? 0.75 : e.nivel, 0, 1);
          const fz = typeof ctx.fase === "function" ? ctx.fase(e.pieza, "bajar") : 0;
          if (e.nivel_final != null) {
            const k = fz > 0 ? fz : e.baja_desde != null ? liso(e.baja_desde, e.baja_desde + Math.max(0.3, e.baja_s || 6), t) : 0;
            n = n + (e.nivel_final - n) * k;
          } else if (fz > 0) n = n * (1 - 0.7 * fz);
          return Math.max(-22 - (1 - n) * 96 + loma(u), sello0(u, ph) + 1.5);
        };

        // ================= la lluvia: rayas que caen sobre lo que toca (bosque del cerro, azoteas, calles) y salpican
        const zonas = [];
        if (enCerro) zonas.push([UC + 6, L - 4, 0.55]);
        if (enCiudad) zonas.push([-L + 4, UC - 4, CERRO && enCerro ? 0.45 : 1]);
        let gR = null, gS = null;
        if (zonas.length && LL > 0) {
          const ND = Math.round(600 + 2600 * LL), pos = [], at = [], sp = [], sa = [];
          for (let i = 0; i < ND; i++) {
            const zq = zonas.length === 2 ? (ev(i, 1) < zonas[0][2] ? zonas[0] : zonas[1]) : zonas[0];
            const u = zq[0] + (zq[1] - zq[0]) * ev(i, 2), v = -WV + 4 + (2 * WV - 8) * ev(i, 3);
            const z0 = u > UC ? h(u, v) + 0.5 : techo(u, v), P = E(u, v, z0), T = E(u, v, z0 + 75 + 45 * ev(i, 4));
            const per = 1.1 + 0.6 * ev(i, 6), f0 = ev(i, 5);
            for (const k of [0, 1]) { pos.push(P[0], P[1], P[2]); at.push(T[1] - P[1], f0, k, per); }
            sp.push(P[0], P[1], P[2]); sa.push(f0, per);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 4));
          const mat = mkMat({ uniforms: { uT, uOn, uM: { value: M }, cA: { value: cLluvia.clone() }, uA: { value: (noche ? 0.34 : 0.42) + 0.28 * LL } },
            vertexShader: "uniform float uT, uM; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / aF.w + aF.y); vec3 p = position + vec3(0.0, aF.x * (1.0 - a) + aF.z * 6.0 * uM, 0.0); vA = smoothstep(0.0, 0.08, a) * (1.0 - smoothstep(0.93, 1.0, a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: SRGB + "uniform vec3 cA; uniform float uA, uOn; varying float vA; void main(){ float a = uA * uOn * vA; if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 11; scene.add(m); gR = g;
          // la salpicadura: un punto que se abre donde cae cada gota, justo cuando cae
          const g2 = new THREE.BufferGeometry();
          g2.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sp), 3));
          g2.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(sa), 2));
          const m2 = mkMat({ uniforms: { uT, uOn, uPx, uM: { value: M }, cA: { value: cBrillo.clone() } },
            vertexShader: "uniform float uT, uM, uPx, uOn; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / aF.y + aF.x); vA = uOn * (1.0 - smoothstep(0.0, 0.09, a)); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = vA > 0.01 ? clamp((0.8 + 22.0 * a) * uM * uPx / max(1e-3, -mv.z), 1.5, 16.0) : 0.0; }",
            fragmentShader: SRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * 0.75 * smoothstep(0.35, 0.8, r) * (1.0 - smoothstep(0.8, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const mS = new THREE.Points(g2, m2); mS.frustumCulled = false; mS.renderOrder = 11; scene.add(mS); gS = g2;
        }

        // ================= EL CERRO: el frente mojado que baja por las caras del corte hasta el nivel
        const CORT = [];   // {pts:[[u,v]], out:[du,dv], g}
        const uFr = { value: 0 }, NRF = 30;
        let matF = null;
        if (enCerro) {
          matF = mkMat({ uniforms: { uFr, uT, cA: { value: cMoja.clone() }, cF: { value: cFrente.clone() }, uSem: { value: 7.3 * (e.semilla || 1) } },
            side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10,
            vertexShader: "attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: SRGB + NOISE + "uniform vec3 cA, cF; uniform float uFr, uT, uSem; varying vec2 vP; void main(){" +
              " if (uFr < 0.005) discard;" +
              " float n = fbm(vec2(vP.x * 0.09 + uSem, 0.5)), n2 = vn(vec2(vP.x * 0.35, vP.y * 5.0 - uT * 0.9));" +
              " float fr = uFr * 1.14 - 0.16 * n - 0.03;" +
              " float w = 1.0 - smoothstep(fr - 0.05, fr, vP.y); if (w < 0.01) discard;" +
              " float rim = smoothstep(fr - 0.16, fr - 0.03, vP.y) * w;" +
              " vec3 c = mix(cA, cF, 0.75 * rim) * (0.9 + 0.2 * n2);" +
              " gl_FragColor = vec4(srgb(c), w * (0.34 + 0.16 * n2 + 0.32 * rim)); }" });
          const hacer = (pts, out) => {
            const Cn = pts.length, n = Cn * NRF, pos = new Float32Array(n * 3), aP = new Float32Array(n * 2), idx = [];
            let s = 0;
            pts.forEach((q, j) => { if (j) s += Math.hypot(q[0] - pts[j - 1][0], q[1] - pts[j - 1][1]); for (let k = 0; k < NRF; k++) aP.set([s, k / (NRF - 1)], (k * Cn + j) * 2); });
            for (let k = 0; k + 1 < NRF; k++) for (let j = 0; j + 1 < Cn; j++) { const a = k * Cn + j, b = a + 1, c = a + Cn, d = c + 1; idx.push(a, c, b, b, c, d); }
            const g = new THREE.BufferGeometry();
            g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aP", new THREE.BufferAttribute(aP, 2)); g.setIndex(idx);
            const m = new THREE.Mesh(g, matF); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
            CORT.push({ pts, out, g, Cn });
          };
          const fr = [], co = [];
          for (let u = UC + 2; u <= L + 0.01; u += 2) fr.push([u, -WV]);
          for (let v = -WV; v <= WV + 0.01; v += 3) co.push([L, v]);
          hacer(fr, [0, -1]); hacer(co, [1, 0]);
        }
        // las gotas que bajan por el frente mojado
        const INF = [];
        if (enCerro) {
          const NI = Math.round(70 + 130 * LL);
          for (let i = 0; i < NI; i++) {
            const lado = ev(i, 20) < 0.62 ? 0 : 1;
            const u = lado ? L : UC + 10 + (L - UC - 14) * ev(i, 21), v = lado ? -WV + 6 + (2 * WV - 12) * ev(i, 21) : -WV;
            INF.push({ u, v, o: lado ? [1, 0] : [0, -1], ph: ev(i, 22), T: 3.2 + 2.4 * ev(i, 23) });
          }
        }
        const gI = INF.length ? mkPts(INF.length, cGota, uPx, 9) : null;

        // ================= LA CIUDAD: el brillo mojado (calles y azoteas), el agua que escurre, los tragantes y el colector
        const uW = { value: 0 };
        const RUN = [], TECHO = [];
        let gE = null, gT = null;
        if (enCiudad) {
          // el brillo: el suelo de la ciudad y cada azotea, con su textura que corre
          const pos = [], aP = [], idx = [];
          const quad = (u0, u1, v0, v1, z) => {
            const q = pos.length / 3;
            for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) { pos.push(...E(u, v, z)); aP.push(u, v); }
            idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          };
          quad(-L, UC - 2, -WV, WV, 0.3);
          for (const b of EDIF) quad(b[0] + 0.45, b[1] - 0.45, b[2] + 0.45, b[3] - 0.45, b[4] + 0.08);
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aP", new THREE.BufferAttribute(new Float32Array(aP), 2)); g.setIndex(idx);
          const mat = mkMat({ uniforms: { uW, uT, cA: { value: cMoja.clone() }, cB: { value: cBrillo.clone() } },
            side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
            vertexShader: "attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: SRGB + NOISE + "uniform vec3 cA, cB; uniform float uW, uT; varying vec2 vP; void main(){" +
              " if (uW < 0.005) discard;" +
              " float n = fbm(vP * 0.06), s = vn(vec2(vP.x * 0.5 + uT * 2.2, vP.y * 0.12));" +
              " float hoja = smoothstep(0.35, 0.75, n) * 0.5 + 0.5;" +
              " vec3 c = mix(cA, cB, 0.55 * smoothstep(0.55, 0.95, s) * hoja);" +
              " gl_FragColor = vec4(srgb(c), uW * (0.22 + 0.2 * hoja + 0.18 * smoothstep(0.55, 0.95, s))); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);

          // los tragantes al frente de cada calle que baja al frente, su bajada y el colector en el corte
          const acc = malla.nueva();
          const cara = (P, col, ref) => {
            const [a, b, , d] = P, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
            if (nx * ref[0] + ny * ref[1] + nz * ref[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
            for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          };
          const caja = (u0, u1, v0, v1, z0, z1, col) => {
            cara([E(u0, v0, z1), E(u1, v0, z1), E(u1, v1, z1), E(u0, v1, z1)], col, [0, 1, 0]);
            cara([E(u0, v0, z0), E(u1, v0, z0), E(u1, v0, z1), E(u0, v0, z1)], col, wd(0, -1, 0));
            cara([E(u1, v1, z0), E(u0, v1, z0), E(u0, v1, z1), E(u1, v1, z1)], col, wd(0, 1, 0));
            cara([E(u0, v1, z0), E(u0, v0, z0), E(u0, v0, z1), E(u0, v1, z1)], col, wd(-1, 0, 0));
            cara([E(u1, v0, z0), E(u1, v1, z0), E(u1, v1, z1), E(u1, v0, z1)], col, wd(1, 0, 0));
          };
          // un tubo entre dos puntos locales [u, v, z] (14 lados) con su boca
          const tubo = (a, b, R, col, boca) => {
            const Pa = E(...a), Pb = E(...b), d = [Pb[0] - Pa[0], Pb[1] - Pa[1], Pb[2] - Pa[2]], l = Math.hypot(...d) || 1, ax = d.map((x) => x / l);
            let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
            const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]], rr = R * M;
            const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
            for (let i = 0; i < 14; i++) { const a0 = TAU * i / 14, a1 = TAU * (i + 1) / 14; cara([S(Pa, o(a0)), S(Pa, o(a1)), S(Pb, o(a1)), S(Pb, o(a0))], col, o((a0 + a1) / 2)); }
            if (boca) for (let i = 0; i < 14; i++) { const a0 = TAU * i / 14, a1 = TAU * (i + 1) / 14;
              cara([Pb, S(Pb, o(a0).map((x) => x * 0.8)), S(Pb, o(a1).map((x) => x * 0.8)), Pb], cBoca, ax);
              cara([S(Pb, o(a0).map((x) => x * 0.8)), S(Pb, o(a0)), S(Pb, o(a1)), S(Pb, o(a1).map((x) => x * 0.8))], cTubo, ax); }
          };
          const TR = CU.map((c) => c + CALLE / 2 - 1.3);       // el tragante: junto a la banqueta, al borde del frente
          for (const u of TR) {
            caja(u - 1.1, u + 1.1, -WV + 0.1, -WV + 1.5, 0.06, 0.2, cMarco);
            caja(u - 0.85, u + 0.85, -WV + 0.3, -WV + 1.3, 0.2, 0.23, cReja);
            for (let k = -3; k <= 3; k++) caja(u + k * 0.24 - 0.05, u + k * 0.24 + 0.05, -WV + 0.32, -WV + 1.28, 0.23, 0.27, cMarco);
            tubo([u, -WV, 0.1], [u, -WV, Z_COL + R_COL * 0.6], R_BAJ, cTubo, false);
            cil0(u);
          }
          function cil0(u) { tubo([u - R_COL * 1.15, -WV, Z_COL], [u + R_COL * 1.15, -WV, Z_COL], R_COL * 1.12, cTuboO, false); }
          const uMax = TR.length ? Math.max(...TR) + 1.5 : -L;
          tubo([uMax, -WV, Z_COL], [-L - 3, -WV, Z_COL], R_COL, cTubo, true);
          // la tapa del colector en su punta del este
          tubo([uMax + 0.6, -WV, Z_COL], [uMax, -WV, Z_COL], R_COL * 1.12, cTuboO, false);
          if (acc.idx.length) { const mt = malla.material({ desfase: 2 }); malla.poner(acc, mt, 6); }

          // el agua que escurre: de la calle (a lo largo) a la calle que baja al frente, al tragante, por su bajada y el colector
          const NR = Math.round(70 + 150 * LL);
          const gut = (c) => c + CALLE / 2 - 1.3;
          for (let i = 0; i < NR && CU.length; i++) {
            let pts;
            const zc = 0.42, sale = [[-L - 3, -WV - R_COL - 0.15, Z_COL], [-L - 7, -WV - R_COL - 0.15, Z_COL - 3.5], [-L - 9, -WV - R_COL - 0.15, Z_COL - 9]];
            const fin = (uT_) => [[uT_, -WV + 0.8, zc], [uT_, -WV - R_BAJ - 0.15, -0.4], [uT_, -WV - R_BAJ - 0.15, Z_COL + R_COL], [uT_ - 1.5, -WV - R_COL - 0.15, Z_COL]].concat(sale);
            if (CV.length && ev(i, 30) < 0.55) {
              // por una calle a lo largo (v fija), contra u, hasta la calle que baja al frente más cercana
              const c = CV[Math.floor(ev(i, 31) * CV.length) % CV.length], lado = ev(i, 32) < 0.5 ? -1 : 1, vv = c + lado * (CALLE / 2 - 1.2);
              const u0 = CU[0] + 8 + (UC - 10 - CU[0] - 8) * ev(i, 33);
              const cu = CU.filter((x) => x < u0).pop() ?? CU[0], ut = gut(cu);
              pts = [[u0, vv, zc], [ut, vv, zc]].concat(vv > -WV + 2 ? [[ut, -WV + 0.8, zc]] : []).concat(fin(ut).slice(1));
            } else {
              const cu = CU[Math.floor(ev(i, 34) * CU.length) % CU.length], ut = gut(cu), v0 = -WV + 12 + (2 * WV - 18) * ev(i, 35);
              pts = [[ut, v0, zc]].concat(fin(ut));
            }
            RUN.push({ c: cadena(pts), ph: ev(i, 36), gap: 0.6 + 1.6 * ev(i, 37) });
          }
          gE = RUN.length ? mkPts(RUN.length, cEsc, uPx, 9) : null;
          // el agua de los techos: hasta el borde de la azotea, por la pared abajo y a la cuneta
          EDIF.forEach((b, j) => {
            const [u0, u1, v0, v1, H] = b;
            for (let k = 0; k < 2; k++) {
              const i = j * 2 + k, lado = Math.floor(ev(i, 40) * 4) % 4, f = 0.2 + 0.6 * ev(i, 41);
              const uc = u0 + (u1 - u0) * f, vc = v0 + (v1 - v0) * (0.2 + 0.6 * ev(i, 42));
              const [eu, evv, du, dv] = lado === 0 ? [uc, v0, 0, -1] : lado === 1 ? [uc, v1, 0, 1] : lado === 2 ? [u0, vc, -1, 0] : [u1, vc, 1, 0];
              const pts = [[uc + (eu - uc) * 0.1 + 0, vc + (evv - vc) * 0.1, H + 0.35], [eu - du * 0.6, evv - dv * 0.6, H + 0.35], [eu + du * 0.5, evv + dv * 0.5, H + 1.2],
                [eu + du * 0.6, evv + dv * 0.6, 0.6], [eu + du * 3.2, evv + dv * 3.2, 0.42]];
              TECHO.push({ c: cadena(pts), ph: ev(i, 43), gap: 0.8 + 2.2 * ev(i, 44) });
            }
          });
          gT = TECHO.length ? mkPts(TECHO.length, cEsc, uPx, 9) : null;
        }
        items[clave(e)] = { e, E, h, t0, tE, LL, gR, gS, CORT, NRF, uFr, INF, gI, uW, RUN, gE, TECHO, gT, uPx, uT, uOn, nivelZ, M, queda: e.queda !== false, enCerro, enCiudad };
      });
      return { items };
    },
    inicio(t, st) {
      if (!st) return;
      for (const k in st.items) {
        const it = st.items[k];
        it.uOn.value = 0; it.uFr.value = 0; it.uW.value = 0;
        for (const g of [it.gI, it.gE, it.gT]) if (g) { g.attributes.aA.array.fill(0); g.attributes.aA.needsUpdate = true; }
      }
    },
    aplicar(t, e, ctx, st) {
      if (!st) return;
      const it = st.items[clave(e)];
      if (!it) return;
      const { E, t0, tE } = it;
      it.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      it.uT.value = t;
      if (t < t0) return;
      const p = Math.min(1, (t - t0) / Math.max(0.3, tE - t0));
      const fuera = it.queda ? 1 : 1 - liso(tE + 0.5, tE + 2.5, t);
      // la lluvia: entra en 0.6 s y escampa en 0.8 s al terminar
      it.uOn.value = liso(t0, t0 + 0.6, t) * (1 - liso(tE, tE + 0.8, t));
      const ventana = (tl) => tl >= t0 + 0.25 && tl <= tE;   // el agua que ya iba cuando escampa termina su camino
      // ---- el cerro: el frente mojado baja hasta el nivel (llega hacia el 80 % del evento) y se queda (con queda)
      if (it.enCerro) {
        const x = Math.min(1, Math.max(0, (t - t0 - 0.5) / Math.max(0.3, 0.8 * (tE - t0)))), fr = 1 - Math.pow(1 - x, 1.5);
        it.uFr.value = fr * fuera;
        for (const F of it.CORT) {
          const P = F.g.attributes.position.array, o = F.out;
          F.pts.forEach(([u, v], j) => {
            const zt = it.h(u, v) - 0.8, zn = it.nivelZ(t, u), uu = u + o[0] * 0.7, vv = v + o[1] * 0.7;
            for (let k = 0; k < it.NRF; k++) { const z = zt + (zn - zt) * k / (it.NRF - 1); P.set(E(uu, vv, z), (k * F.Cn + j) * 3); }
          });
          F.g.attributes.position.needsUpdate = true;
        }
        if (it.gI) {
          const P = it.gI.attributes.position.array, S = it.gI.attributes.aS.array, Al = it.gI.attributes.aA.array;
          it.INF.forEach((q, i) => {
            const tl = Math.floor((t - q.ph * q.T) / q.T) * q.T + q.ph * q.T, f = (t - tl) / q.T;
            if (!ventana(tl)) { Al[i] = 0; return; }
            const zt = it.h(q.u, q.v) - 1.2, zn = it.nivelZ(t, q.u), zf = zt + (zn - zt) * Math.max(0.08, fr * 0.97), z = zt + (zf - zt) * f;
            P.set(E(q.u + q.o[0] * 1.0, q.v + q.o[1] * 1.0, z), i * 3); S[i] = 2.3 * it.M;
            Al[i] = 0.9 * liso(0, 0.1, f) * (1 - liso(0.86, 1, f)) * fuera;
          });
          it.gI.attributes.position.needsUpdate = true; it.gI.attributes.aA.needsUpdate = true; it.gI.attributes.aS.needsUpdate = true;
        }
      }
      // ---- la ciudad: se moja y brilla; el agua corre a los tragantes y se va por el colector
      if (it.enCiudad) {
        const sec = it.queda ? 0.85 : 1 - liso(tE + 0.5, tE + 3, t);
        it.uW.value = liso(t0 + 0.2, t0 + 0.2 + 0.35 * (tE - t0), t) * (t > tE ? sec : 1);
        const correr = (lista, g, V, tam) => {
          if (!g) return;
          const P = g.attributes.position.array, S = g.attributes.aS.array, Al = g.attributes.aA.array;
          lista.forEach((q, i) => {
            const T = q.c.L / V + q.gap, tl = Math.floor((t - q.ph * T) / T) * T + q.ph * T, s = (t - tl) * V;
            if (!ventana(tl) || s > q.c.L) { Al[i] = 0; return; }
            P.set(E(...q.c.en(s)), i * 3); S[i] = tam * it.M;
            Al[i] = 0.92 * liso(0, 4, s) * (1 - liso(q.c.L - 6, q.c.L, s));
          });
          g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true; g.attributes.aS.needsUpdate = true;
        };
        correr(it.RUN, it.gE, VS, 2.5);
        correr(it.TECHO, it.gT, VT, 1.9);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
