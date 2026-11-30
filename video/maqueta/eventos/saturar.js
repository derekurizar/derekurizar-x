// Evento «saturar» (ficha: saturar.json; reglas: scripts/maqueta_tipos/saturar.py): LLUEVE sobre la cima de una pieza
// `taludcorte` y el agua entra al cerro:
// - LA LLUVIA cae sobre el bloque (más tupida en la cima) y salpica en la meseta y las bermas.
// - EN EL CORTE LATERAL (las dos puntas del bloque): un FRENTE MOJADO con dedos baja desde la superficie, con gotas que
//   entran, mientras el AGUA SUBTERRÁNEA sube del `nivel` de la pieza a `nivel_final` (su tinte y una línea viva).
// - LA PARED: las bermas y el revestimiento se oscurecen de humedad; la cara queda mojada bajo la línea nueva, con
//   chorreaduras, y (con `brota`) salen POCOS HILOS DE AGUA (cintas, no puntos) al pie de las bermas bajo la línea nueva, que bajan
//   por la cara al pie dejando una mancha oscura de humedad en el concreto.
// - Con `queda`, todo se queda al escampar; si no, vuelve al estado de la pieza en ≈ 2 s.
// Ilustrativo: un solo material arenoso (el de la pieza), sin estratos, sin drenes ni nada bajo la carpeta; sin medida de
// lluvia ni de tiempo (la cifra, si la hay, va en la capa 2D con su respaldo).
// La geometría es la de la pieza: MAQ.TALUDCORTE (perfil, via, fondo) con sus mismos parámetros (los copia el resolver);
// la meseta y el agua subterránea copian la cuenta de taludcorte.js (si allá cambia, cambia aquí).
// Seek puro: todo sale de t; el azar fijo es ctx.hash. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin).
(function (MAQ) {
  const TAU = 2 * Math.PI, D = 12;
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const NOISE = "float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }" +
    "float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }" +
    "float fbm(vec2 p){ return 0.5 * vn(p) + 0.25 * vn(p * 2.03 + 3.1) + 0.125 * vn(p * 4.1 + 7.7); }";
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const clave = (e) => e.pieza + "|" + e.t + "|" + e.dur;

  MAQ.EVENTOS.saturar = {
    orden: 48,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, hash, scene, metros, clamp } = ctx;
      const T = MAQ.TALUDCORTE;
      if (!T) return null;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const plano = ES.modo === 4;   // plano: la cara en un valor medio entre la vía (oscura) y las bermas (claras), como taludcorte.js
      const cArena = plano ? C("fondo").lerp(C("linea"), 0.2) : C("tierra_alta").lerp(tonos.arena, 0.5);
      const cMoj = cArena.clone().lerp(tonos.agua, 0.42).lerp(tonos.asfalto, 0.32).multiplyScalar(oscuro ? 0.8 : 0.55);
      const cMoj2 = cMoj.clone().lerp(tonos.agua, 0.35).multiplyScalar(oscuro ? 1.15 : 1.05);
      const cSat = tonos.agua.clone().lerp(C("costa"), 0.3).lerp(cArena, 0.4).multiplyScalar(oscuro ? 1.15 : 0.72);
      const cFr = cArena.clone().lerp(tonos.agua, 0.35).multiplyScalar(oscuro ? 0.85 : 0.66);
      const cRim = tonos.agua.clone().lerp(C("costa"), 0.6).multiplyScalar(oscuro ? 2.0 : 1.25);
      const cNivel = tonos.agua.clone().lerp(C("costa"), 0.45).multiplyScalar(oscuro ? 2.3 : 1.4);
      // los hilos: agua clara pero sin brillo propio (no son luces); la mancha que dejan, más oscura que la cara
      const cHilo = tonos.agua.clone().lerp(C("costa"), plano ? 0.5 : 0.55).lerp(tonos.linea, 0.1).multiplyScalar(plano ? 1 : (oscuro ? 1.5 : 1.1));
      const cMojH = cMoj.clone().multiplyScalar(plano ? 0.75 : 0.85);
      const cLluvia = C("costa").lerp(tonos.agua, 0.35).multiplyScalar(noche ? 1.3 : 1);
      const cGota = tonos.agua.clone().lerp(C("costa"), 0.5).multiplyScalar(oscuro ? 2.2 : 1.3);
      const cSalp = tonos.agua.clone().lerp(tonos.linea, 0.4).lerp(C("costa"), 0.2).multiplyScalar(oscuro ? 1.6 : 1.15);
      const items = {};

      const mkMat = (o) => new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false }, o));
      const mkPts = (n, color, uPx, orden) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Math.max(1, n) * 3), 3));
        g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(Math.max(1, n)), 1));
        g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(Math.max(1, n)), 1));
        const mat = mkMat({ uniforms: { uPx, cA: { value: color.clone() } },
          vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 40.0) : 0.0; vA = aA; }",
          fragmentShader: SRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.5, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA * (1.12 - 0.25 * r)), a); }" });
        const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
        return g;
      };
      // una tira de dos filas (arriba, abajo) por columna: posiciones que se rehacen cada cuadro, aP = (u, fila)
      const mkTira = (nc, mat, orden) => {
        const g = new THREE.BufferGeometry(), pos = new Float32Array(nc * 2 * 3), aP = new Float32Array(nc * 2 * 2), idx = [];
        for (let j = 0; j + 1 < nc; j++) { const a = 2 * j, b = a + 1; idx.push(a, b, a + 2, a + 2, b, b + 2); }
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aP", new THREE.BufferAttribute(aP, 2)); g.setIndex(idx);
        const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
        return { g, pos, aP, nc };
      };

      lista.forEach((e, ie) => {
        const M = metros(1), ph = fase(e.semilla || 1), H = e.alto_m || 70, N = clamp(e.bermas | 0, 0, 6);
        const ang0 = e.angulo || 75, ang1 = e.angulo_final || 40;
        const V = T.via(clamp(e.carriles | 0, 2, 8), e.mediana_m == null ? 2 : e.mediana_m), UR = V.UR, VL = T.VL;
        const UH = T.fondo(ang0, ang1, H, N), UCM = Math.max(T.cresta(ang0, H, N), T.cresta(ang1, H, N));
        const r = (e.rumbo || 0) * Math.PI / 180, fx = Math.cos(r), fy = Math.sin(r);
        const ev = (i, k) => hash(i + 31 * (e.e_semilla || 1) + 977 * ie, k);
        const y0 = ctx.suelo(e.x, e.y);
        const W2 = (u, v) => [e.x + (-u * fx - v * fy) * M, e.y + (-u * fy + v * fx) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const meseta = (u, v, uc) => H + 1.6 * Math.sin(v / 37 + ph) * liso(uc + 2, uc + 25, u) + 0.8 * Math.sin(v / 13 + 2 * ph) * liso(uc + 4, uc + 30, u) + 7 * liso(UH - 70, UH, u);
        // el agua subterránea de la pieza para un nivel n (0–1): nace en la cara y sube hacia adentro
        const zwN = (n, u) => { const zf = clamp(n, 0, 1) * H * 0.9, zb = Math.max(zf + 4, H * 0.82); return zf + (zb - zf) * liso(-10, UH, u); };
        const n0 = clamp(e.nivel == null ? 0.4 : e.nivel, 0, 1), nf = clamp(e.nivel_final == null ? 0.85 : e.nivel_final, 0, 1);
        const LL = clamp(e.lluvia == null ? 0.8 : e.lluvia, 0, 1), LAT = e.corte_lateral !== false, CONC = e.concreto !== false;
        const gancho = e.t <= 0.1, dur = Math.max(0.5, e.dur || 6);
        const t0 = e.t - (gancho ? 0.3 * dur : 0), tE = e.t + dur;
        const uPx = { value: 1 }, uT = { value: 0 }, uOn = { value: 0 };

        // ---- el perfil para un ángulo: los puntos [u, z, clase, banco], su arco y la altura de la superficie
        const perfil = (ang) => {
          const P = T.perfil(ang, H, N), pts = P.map((q) => [q[0], q[1]]), sa = [0];
          for (let k = 1; k < pts.length; k++) sa.push(sa[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
          return { P, pts, sa, uc: pts[pts.length - 1][0] };
        };
        const alto = (pr, u, v) => {
          if (u <= 0) return 0;
          const pts = pr.pts;
          for (let k = 1; k < pts.length; k++) if (u <= pts[k][0]) { const w = (u - pts[k - 1][0]) / Math.max(1e-6, pts[k][0] - pts[k - 1][0]); return pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * w; }
          return meseta(u, v, pr.uc);
        };
        const enArco = (pr, a) => {
          const { pts, sa } = pr;
          for (let k = 1; k < pts.length; k++) if (a <= sa[k] || k === pts.length - 1) {
            const c = clamp((a - sa[k - 1]) / Math.max(1e-6, sa[k] - sa[k - 1]), 0, 1);
            return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * c, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * c];
          }
          return pts[0];
        };
        // dónde corta la cara el agua subterránea de nivel n: lo andado del arco desde el pie (0: no la corta)
        const emerge = (pr, n) => {
          let sE = 0;
          for (let k = 1; k < pr.pts.length; k++) {
            const A = pr.pts[k - 1], B = pr.pts[k];
            for (let j = 1; j <= 24; j++) { const w = j / 24, u = A[0] + (B[0] - A[0]) * w, z = A[1] + (B[1] - A[1]) * w;
              if (z <= zwN(n, u)) sE = pr.sa[k - 1] + (pr.sa[k] - pr.sa[k - 1]) * w; }
          }
          return sE;
        };
        // las columnas del corte (cerro, u > 0): 8 por cara, 3 por berma, 40 en la meseta (cuenta fija para un N)
        const NCOL = 1 + 8 * (N + 1) + 3 * N + 40;
        const columnas = (pr) => {
          const us = [0.25];
          for (let k = 1; k < pr.P.length; k++) { const n = pr.P[k][2] === "c" ? 8 : 3, A = pr.P[k - 1][0], B = pr.P[k][0]; for (let i = 1; i <= n; i++) us.push(A + (B - A) * i / n); }
          for (let i = 1; i <= 40; i++) us.push(pr.uc + (UH - 0.4 - pr.uc) * i / 40);
          return us;
        };

        // ================= la lluvia: rayas sobre el bloque (más en la cima) y salpicaduras en la meseta y las bermas
        const pr0 = perfil(e.epoca === "abatido" ? ang1 : ang0);
        let gR = null;
        if (LL > 0) {
          const ND = Math.round(500 + 2300 * LL), pos = [], at = [], sp = [], sa = [];
          for (let i = 0; i < ND; i++) {
            const cima = ev(i, 1) < 0.62;
            const u = cima ? pr0.uc - 4 + (UH - 4 - pr0.uc + 4) * ev(i, 2) : -UR * 0.45 + (pr0.uc + UR * 0.45) * ev(i, 2);
            const v = -VL + 3 + (2 * VL - 6) * ev(i, 3), z0 = alto(pr0, u, v) + 0.4;
            const P = E(u, v, z0), Q = E(u, v, z0 + H * 0.7 + 30 + 30 * ev(i, 4)), per = 1.0 + 0.6 * ev(i, 6), f0 = ev(i, 5);
            for (const k of [0, 1]) { pos.push(P[0], P[1], P[2]); at.push(Q[1] - P[1], f0, k, per); }
            if (u > pr0.uc + 2 && i % 3 === 0) { sp.push(P[0], P[1], P[2]); sa.push(f0, per); }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 4));
          const mat = mkMat({ uniforms: { uT, uOn, uM: { value: M }, cA: { value: cLluvia.clone() }, uA: { value: (noche ? 0.34 : 0.42) + 0.26 * LL } },
            vertexShader: "uniform float uT, uM; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / aF.w + aF.y); vec3 p = position + vec3(0.0, aF.x * (1.0 - a) + aF.z * 4.5 * uM, 0.0); vA = smoothstep(0.0, 0.08, a) * (1.0 - smoothstep(0.93, 1.0, a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: SRGB + "uniform vec3 cA; uniform float uA, uOn; varying float vA; void main(){ float a = uA * uOn * vA; if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 11; scene.add(m); gR = g;
          if (sp.length) {
            const g2 = new THREE.BufferGeometry();
            g2.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sp), 3));
            g2.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(sa), 2));
            const m2 = mkMat({ uniforms: { uT, uOn, uPx, uM: { value: M }, cA: { value: cSalp.clone() } },
              vertexShader: "uniform float uT, uM, uPx, uOn; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / aF.y + aF.x); vA = 0.6 * uOn * (1.0 - smoothstep(0.0, 0.09, a)); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = vA > 0.01 ? clamp((0.8 + 18.0 * a) * uM * uPx / max(1e-3, -mv.z), 1.5, 30.0) : 0.0; }",
              fragmentShader: SRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * 0.75 * smoothstep(0.35, 0.8, r) * (1.0 - smoothstep(0.8, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }" });
            const mS = new THREE.Points(g2, m2); mS.frustumCulled = false; mS.renderOrder = 11; scene.add(mS);
          }
        }

        // ================= LA PARED: humedad en las bermas, el revestimiento, la cara bajo la línea nueva y la meseta
        // filas a lo largo del perfil (6 por cara, 2 por berma, 14 en la meseta) × 49 columnas a lo largo de v
        const NVV = 48, FILAS = [];
        for (let k = 1; k <= 2 * N + 1; k++) { const n = k % 2 === 1 ? 6 : 2; for (let i = (k === 1 ? 0 : 1); i <= n; i++) FILAS.push({ k, w: i / n }); }
        for (let i = 1; i <= 14; i++) FILAS.push({ k: -1, w: i / 14 });
        const NF = FILAS.length, nPar = NF * (NVV + 1);
        const gW = new THREE.BufferGeometry(), pW = new Float32Array(nPar * 3), qW = new Float32Array(nPar * 4), iW = [];
        for (let f = 0; f + 1 < NF; f++) for (let j = 0; j < NVV; j++) { const a = f * (NVV + 1) + j, b = a + 1, c = a + NVV + 1, d = c + 1; iW.push(a, c, b, b, c, d); }
        gW.setAttribute("position", new THREE.BufferAttribute(pW, 3)); gW.setAttribute("aQ", new THREE.BufferAttribute(qW, 4)); gW.setIndex(iW);
        const uZf = { value: 0 }, uZb = { value: 0 }, uZo = { value: 0 }, uZob = { value: 0 }, uLl = { value: 0 }, uSat = { value: 0 }, uHi = { value: 0 };
        const matW = mkMat({ uniforms: { uZf, uZb, uZo, uZob, uLl, uSat, uHi, cA: { value: cMoj.clone() }, cB: { value: cMoj2.clone() } },
          side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10,
          vertexShader: "attribute vec4 aQ; varying vec4 vQ; void main(){ vQ = aQ; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + NOISE + "uniform vec3 cA, cB; uniform float uZf, uZb, uZo, uZob, uLl, uSat, uHi; varying vec4 vQ; void main(){" +
            " float v = vQ.x, z = vQ.y, kind = vQ.z, L = vQ.w;" +
            " if (uLl + uSat < 0.005) discard;" +
            " float zw = uZf + (uZb - uZf) * L, zo = uZo + (uZob - uZo) * L;" +
            " float n = fbm(vec2(v, z) * 0.13), ch = vn(vec2(v * 0.8, 0.37 + kind));" +
            " float bajo = (1.0 - smoothstep(zw - 1.2, zw + 0.5, z)) * smoothstep(zo - 3.0, zo + 0.5, z) * uSat;" +
            " float lluv = uLl * (kind > 1.5 ? 0.38 : kind > 0.5 ? 0.85 : 0.42) * (0.75 + 0.5 * n);" +
            " float chorro = smoothstep(0.62, 0.85, ch) * (1.0 - smoothstep(zw - 0.8, zw + 0.3, z)) * uHi * (kind > 1.5 ? 0.0 : 1.0);" +
            " float w = clamp(max(0.85 * bajo, lluv) + 0.45 * chorro, 0.0, 1.0); if (w < 0.01) discard;" +
            " vec3 c = mix(cA, cB, clamp(0.35 * n + 0.6 * chorro, 0.0, 1.0));" +
            " gl_FragColor = vec4(srgb(c), w * (0.62 + 0.22 * n)); }" });
        const mW = new THREE.Mesh(gW, matW); mW.frustumCulled = false; mW.renderOrder = 5; scene.add(mW);
        const pared = (pr) => {
          for (let f = 0; f < NF; f++) {
            const F = FILAS[f];
            let u, z, kind;
            if (F.k > 0) { const A = pr.P[F.k - 1], B = pr.P[F.k]; u = A[0] + (B[0] - A[0]) * F.w; z = A[1] + (B[1] - A[1]) * F.w;
              kind = CONC && (B[2] === "b" || B[3] === 0) ? 1 : 0; }
            else { u = pr.uc + (UH - 0.5 - pr.uc) * F.w; z = 0; kind = 2; }
            const L = liso(-10, UH, u);
            for (let j = 0; j <= NVV; j++) {
              const v = -VL + 0.3 + (2 * VL - 0.6) * j / NVV, zz = F.k > 0 ? z : meseta(u, v, pr.uc), o = f * (NVV + 1) + j;
              pW.set(E(u, v, zz), o * 3); qW.set([v, zz, kind, L], o * 4);
            }
          }
          gW.attributes.position.needsUpdate = true; gW.attributes.aQ.needsUpdate = true; gW.computeBoundingSphere();
        };

        // ================= EL CORTE LATERAL: el frente mojado que baja, el agua que sube y su línea (las dos puntas)
        const uFr = { value: 0 }, uSa = { value: 0 }, uLn = { value: 0 };
        const matFr = mkMat({ uniforms: { uFr, uT, cA: { value: cFr.clone() }, cF: { value: cRim.clone() }, uSem: { value: 5.1 * (e.e_semilla || 1) } },
          side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10,
          vertexShader: "attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + NOISE + "uniform vec3 cA, cF; uniform float uFr, uT, uSem; varying vec2 vP; void main(){" +
            " if (uFr < 0.005) discard;" +
            " float n = fbm(vec2(vP.x * 0.11 + uSem, 0.5)), n2 = vn(vec2(vP.x * 0.4, vP.y * 6.0 - uT * 0.8));" +
            " float fr = uFr * 1.16 - 0.17 * n - 0.03;" +
            " float w = 1.0 - smoothstep(fr - 0.05, fr, vP.y); if (w < 0.01) discard;" +
            " float rim = smoothstep(fr - 0.15, fr - 0.03, vP.y) * w;" +
            " vec3 c = mix(cA, cF, 0.7 * rim) * (0.9 + 0.2 * n2);" +
            " gl_FragColor = vec4(srgb(c), w * (0.4 + 0.16 * n2 + 0.3 * rim)); }" });
        const matSa = mkMat({ uniforms: { uSa, uT, cA: { value: cSat.clone() } },
          side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12,
          vertexShader: "attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + NOISE + "uniform vec3 cA; uniform float uSa, uT; varying vec2 vP; void main(){" +
            " if (uSa < 0.005) discard;" +
            " float n = fbm(vec2(vP.x * 0.2, vP.y * 3.0 + uT * 0.15));" +
            " gl_FragColor = vec4(srgb(cA * (0.88 + 0.24 * n)), uSa * (0.66 + 0.18 * n) * (1.0 - 0.25 * vP.y)); }" });
        const matLn = mkMat({ uniforms: { uLn, cA: { value: cNivel.clone() } },
          side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14,
          vertexShader: "attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "uniform vec3 cA; uniform float uLn; varying vec2 vP; void main(){ if (uLn < 0.005) discard; float a = uLn * (1.0 - smoothstep(0.55, 1.0, abs(vP.y - 0.5) * 2.0)); gl_FragColor = vec4(srgb(cA), a); }" });
        const LADOS = LAT ? [-1, 1].map((sv) => ({ sv, fr: mkTira(NCOL, matFr, 6), sa: mkTira(NCOL, matSa, 6), ln: mkTira(NCOL, matLn, 7) })) : [];

        // las gotas que entran por el corte: bajan de la superficie hasta el frente mojado
        const INF = [];
        if (LAT) { const NI = Math.round(50 + 90 * LL);
          for (let i = 0; i < NI; i++) INF.push({ sv: i % 2 ? 1 : -1, x: ev(i, 20), ph: ev(i, 22), T: 2.6 + 2.0 * ev(i, 23) }); }
        const gI = INF.length ? mkPts(INF.length, cGota, uPx, 9) : null;

        // ================= LOS HILOS: pocos (≤ 6), nacen al pie de una berma bajo el agua nueva (en el borde de adentro, al pie
        // del banco de arriba), cruzan la berma y bajan por la cara hasta el pie como una cinta de agua que corre; debajo, la
        // mancha oscura de la humedad que dejan en el concreto. Cintas continuas, no puntos.
        const NH = e.brota !== false ? 6 : 0, NPA = 56, HIL = [];
        const mkCinta = (color, alfa, dash, orden, fo) => {
          const u = { uT, uK: { value: 0 }, uA: { value: 0 }, uL: { value: 1 }, uSem: { value: 0 }, uDash: { value: dash }, cA: { value: color.clone() } };
          const mat = mkMat({ uniforms: u, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: fo, polygonOffsetUnits: 3 * fo,
            vertexShader: "attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: SRGB + NOISE + "uniform vec3 cA; uniform float uT, uK, uA, uL, uSem, uDash; varying vec2 vP; void main(){" +
              " if (uA < 0.005) discard; float d = vP.x;" +
              " float fr = 1.0 - smoothstep(uK * uL - 1.5, uK * uL, d); if (fr < 0.01) discard;" +
              " float n = vn(vec2(d * 0.35 + uSem, vP.y * 1.5));" +
              " float lado = 1.0 - smoothstep(0.45 + 0.3 * n, 1.0, abs(vP.y));" +
              " float corre = uDash > 0.5 ? 0.55 + 0.45 * smoothstep(0.25, 0.75, fract(d / 2.8 - uT * 1.4 + uSem)) : 0.75 + 0.25 * n;" +
              " float a = uA * fr * lado * corre; if (a < 0.01) discard;" +
              " gl_FragColor = vec4(srgb(cA * (0.9 + 0.2 * corre)), a); }" });
          const g = new THREE.BufferGeometry(), pos = new Float32Array(NPA * 2 * 3), aP = new Float32Array(NPA * 2 * 2), idx = [];
          for (let j = 0; j + 1 < NPA; j++) { const a = 2 * j, b = a + 1; idx.push(a, b, a + 2, a + 2, b, b + 2); }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aP", new THREE.BufferAttribute(aP, 2)); g.setIndex(idx);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
          return { g, pos, aP, u, alfa };
        };
        for (let i = 0; i < NH; i++) {
          const h = { v: -0.8 * VL + 1.6 * VL * ((i + 0.2 + 0.6 * ev(i, 31)) / NH), ph: ev(i, 32), w: 0.45 + 0.3 * ev(i, 33), lag: 0.4 * ev(i, 34),
            moj: mkCinta(cMojH, 0.62, 0, 8, -4), agua: mkCinta(cHilo, 0.88, 1, 9, -6) };
          h.moj.u.uSem.value = h.agua.u.uSem.value = 7.3 * h.ph;
          HIL.push(h);
        }

        items[clave(e)] = { e, E, t0, tE, dur, LL, M, n0, nf, H, N, ang0, ang1, UH, UCM, VL, perfil, alto, enArco, emerge, columnas, pared,
          zwN, LADOS, INF, gI, HIL, NPA, gR, uPx, uT, uOn, uZf, uZb, uZo, uZob, uLl, uSat, uHi, uFr, uSa, uLn,
          queda: e.queda !== false, vivo: false, angU: null, pr: null };
      });
      return { items };
    },
    inicio(t, st) {
      if (!st) return;
      for (const k in st.items) {
        const it = st.items[k];
        it.vivo = false;
        for (const u of [it.uOn, it.uLl, it.uSat, it.uHi, it.uFr, it.uSa, it.uLn]) u.value = 0;
        for (const h of it.HIL) { h.moj.u.uA.value = 0; h.agua.u.uA.value = 0; }
        for (const g of [it.gI]) if (g) { g.attributes.aA.array.fill(0); g.attributes.aA.needsUpdate = true; }
      }
    },
    aplicar(t, e, ctx, st) {
      if (!st) return;
      const it = st.items[clave(e)];
      if (it) it.vivo = true;
    },
    // la pared puede estar cambiando de ángulo (un «transformar» sobre la pieza): se arma después de todos los eventos
    en(t, st, ctx) {
      if (!st) return;
      const { clamp } = ctx;
      for (const k in st.items) {
        const it = st.items[k];
        if (!it.vivo) continue;
        const { e, E, t0, tE, dur } = it;
        it.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        it.uT.value = t;
        if (t < t0) continue;
        // ---- el ángulo de la cara: el de la época de la pieza o el que va pasando en un «transformar» (como la pieza)
        const angDe = (x) => (x === "abatido" ? it.ang1 : x === "corte" ? it.ang0 : null);
        let ang = e.epoca === "abatido" ? it.ang1 : it.ang0;
        const EP = ctx.cuadro.epoca && ctx.cuadro.epoca[e.pieza];
        if (EP) { const a0 = angDe(EP.de), a1 = angDe(EP.a);
          if (a0 !== null && a1 !== null) { const q = clamp((EP.u - 0.12) / 0.7, 0, 1); ang = a0 + (a1 - a0) * q * q * (3 - 2 * q); } }
        if (it.angU === null || Math.abs(ang - it.angU) > 1e-4) { it.angU = ang; it.pr = it.perfil(ang); it.pared(it.pr); }
        const pr = it.pr, D_ = dur;
        // ---- el reloj del evento
        const vuelve = it.queda ? 1 : 1 - liso(tE + 0.5, tE + 2.5, t);
        it.uOn.value = liso(t0, t0 + 0.6, t) * (1 - liso(tE, tE + 0.8, t));
        const kf = liso(t0 + 0.3, t0 + 0.3 + 0.55 * D_, t) * vuelve;            // el frente mojado baja
        const kn = liso(t0 + 0.25 * D_, t0 + 0.85 * D_, t) * vuelve;            // el agua sube
        const kl = liso(t0 + 0.1 * D_, t0 + 0.5 * D_, t) * vuelve;              // las bermas se oscurecen
        const kb = e.brota === false ? 0 : liso(t0 + 0.45 * D_, t0 + 0.75 * D_, t) * vuelve;   // brotan los hilos
        const n = it.n0 + (it.nf - it.n0) * kn;
        const zfN = (x) => clamp(x, 0, 1) * it.H * 0.9, zbN = (x) => Math.max(zfN(x) + 4, it.H * 0.82);
        it.uZf.value = zfN(n); it.uZb.value = zbN(n); it.uZo.value = zfN(it.n0); it.uZob.value = zbN(it.n0);
        it.uLl.value = kl * (0.55 + 0.45 * it.LL); it.uSat.value = Math.min(1, kn * 3); it.uHi.value = kb;
        it.uFr.value = kf; it.uSa.value = Math.min(1, kn * 2.5); it.uLn.value = Math.min(1, kn * 4) * 0.95;
        // ---- el corte lateral: el frente (de la superficie al agua), el agua (del nivel viejo al nuevo) y su línea
        const us = it.columnas(pr);
        for (const L of it.LADOS) {
          const v = L.sv * it.VL;
          for (let j = 0; j < us.length && j < L.fr.nc; j++) {
            const u = us[j], top = it.alto(pr, u, v), zHi = Math.min(it.zwN(n, u), top - 0.35);
            const zTop = top - 0.5, zLo = Math.min(Math.min(it.zwN(it.n0, u), top) - 2.5, zHi);
            const oF = v + L.sv * 0.7, oS = v + L.sv * 0.8, oL = v + L.sv * 1.0;
            L.fr.pos.set(E(u, oF, zTop), j * 6); L.fr.pos.set(E(u, oF, Math.min(zTop, zHi)), j * 6 + 3);
            L.fr.aP.set([u, 0, u, 1], j * 4);
            L.sa.pos.set(E(u, oS, zHi), j * 6); L.sa.pos.set(E(u, oS, zLo), j * 6 + 3);
            L.sa.aP.set([u, 0, u, 1], j * 4);
            const enCerro = zHi < top - 0.3 ? 1 : 0;
            L.ln.pos.set(E(u, oL, zHi + 0.6 * enCerro), j * 6); L.ln.pos.set(E(u, oL, zHi - 0.6 * enCerro), j * 6 + 3);
            L.ln.aP.set([u, 0, u, 1], j * 4);
          }
          for (const q of [L.fr, L.sa, L.ln]) { q.g.attributes.position.needsUpdate = true; q.g.attributes.aP.needsUpdate = true; q.g.computeBoundingSphere(); }
        }
        // ---- las gotas que entran por el corte (mientras llueve; las que ya iban terminan su camino)
        if (it.gI) {
          const P = it.gI.attributes.position.array, S = it.gI.attributes.aS.array, Al = it.gI.attributes.aA.array;
          it.INF.forEach((q, i) => {
            const tl = Math.floor((t - q.ph * q.T) / q.T) * q.T + q.ph * q.T, f = (t - tl) / q.T;
            if (tl < t0 + 0.2 || tl > tE) { Al[i] = 0; return; }
            const u = pr.uc + 2 + (it.UH - 6 - pr.uc) * q.x, v = q.sv * (it.VL + 1.0), top = it.alto(pr, u, v);
            const zHi = Math.min(it.zwN(n, u), top - 0.35), zF = top - 0.8 - (top - 0.8 - zHi) * Math.max(0.12, kf * 0.97), z = top - 0.8 + (zF - top + 0.8) * f;
            P.set(E(u, v, z), i * 3); S[i] = 2.0 * it.M; Al[i] = 0.9 * liso(0, 0.1, f) * (1 - liso(0.85, 1, f)) * vuelve;
          });
          it.gI.attributes.position.needsUpdate = true; it.gI.attributes.aA.needsUpdate = true; it.gI.attributes.aS.needsUpdate = true;
        }
        // ---- los hilos: del pie de una berma bajo el agua final, por el arco del perfil, hasta el pie de la cara
        if (it.HIL.length) {
          const fuentes = [];
          for (let k = 0; k < it.N; k++) { const q = pr.P[2 * k + 2]; if (q && q[1] <= it.zwN(it.nf, q[0]) + 1) fuentes.push(pr.sa[2 * k + 2] - 0.6); }
          const sE = it.emerge(pr, it.nf);
          it.HIL.forEach((h, i) => {
            const aS = fuentes.length ? fuentes[i % fuentes.length] : sE, prog = liso(h.lag, h.lag + 0.5, kb);
            if (aS < 1 || prog <= 0) { h.moj.u.uA.value = 0; h.agua.u.uA.value = 0; return; }
            for (const [c, ancho, sep] of [[h.moj, h.w * 2.6, 0.12], [h.agua, h.w, 0.28]]) {
              for (let j = 0; j < it.NPA; j++) {
                const d = aS * j / (it.NPA - 1), a = aS - d, q = it.enArco(pr, a);
                const vv = h.v + 0.8 * Math.sin(a * 0.21 + TAU * h.ph) + 0.3 * Math.sin(a * 0.67 + 11 * h.ph);
                const hw = ancho * (0.3 + 0.7 * liso(0, 2.5, d)) * (1 + 0.25 * liso(aS - 3, aS, d));
                c.pos.set(E(q[0] - sep, vv - hw, q[1] + sep), j * 6); c.pos.set(E(q[0] - sep, vv + hw, q[1] + sep), j * 6 + 3);
                c.aP.set([d, -1, d, 1], j * 4);
              }
              c.g.attributes.position.needsUpdate = true; c.g.attributes.aP.needsUpdate = true; c.g.computeBoundingSphere();
              c.u.uL.value = aS; c.u.uK.value = prog * 1.05; c.u.uA.value = c.alfa * Math.min(1, kb * 3);
            }
          });
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
