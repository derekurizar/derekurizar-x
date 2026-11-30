// Pieza «islasred» (ficha: islasred.json; reglas: scripts/maqueta_tipos/islasred.py): una red eléctrica regional GENÉRICA
// en esquema, para el arranque en negro por islas. Centrada en `lugar` y girada por `rumbo` (u: hacia rumbo; v: a su
// izquierda). Todo en METROS × `tamano`; el plano (u, v) es el mismo de islasred.py.
// - 2–3 CENTRALES CHICAS (casa de máquinas con costillas, banda de ventanas, ventiladores en el techo y portones; caseta de
//   control, tanque, cerca) con su PATIO DE SUBESTACIÓN (transformadores con radiadores y aisladores, interruptores, barras,
//   pórticos de celosía). Ni presa ni chimeneas: un edificio genérico.
// - LÍNEAS en torres de celosía (crucetas, aisladores, tres conductores con su flecha): de cada central a su pueblo, entre
//   islas vecinas (a–b, b–c) y de la central a hasta la CENTRAL GRANDE (nave de turbinas, banco de ventiladores elevado,
//   patio grande con tres transformadores).
// - PUEBLOS en manzanas alrededor de su plaza (quiosco, calles de tierra, postes, casas de techo a dos aguas), su subestación
//   chica de llegada y un CENTRO DE SALUD genérico con su cruz en el techo.
// El ESTADO de cada parte (CLAVES) es un número 0–1 por cuadro: `inicio` lo deja en reposo (apagado / encendidos) y un
// evento lo sube escribiendo MAQ.ISLASRED.poner(id_pieza, clave, v) en su `aplicar`; `en` lo dibuja: ventanas por tandas,
// ventiladores que giran, conductores que se iluminan con pulsos que corren desde la central (licencia gráfica), lámparas.
// Seek puro (todo sale de t y del estado del cuadro); sin colores escritos; sin texto, marcas ni números.
(function (MAQ) {
  const CENTRAL = { a: [-430, -70], b: [0, 190], c: [430, -70] };
  const PUEBLO = { a: [-640, -320], b: [250, 340], c: [640, -320] };
  const GRANDE = [0, -310];
  // el centro de salud (su manzana) desde el centro del pueblo: en el cuadrante OPUESTO a la línea que llega de su central,
  // para que su marca y la línea iluminada no se crucen en pantalla (el mismo de islasred.py)
  const SALUD = { a: [-42, -42], b: [42, 42], c: [42, -42] };
  const CLAVES = ["central-a", "central-b", "central-c", "pueblo-a", "pueblo-b", "pueblo-c", "linea-a", "linea-b", "linea-c",
    "enlace-ab", "enlace-bc", "central-grande", "linea-grande"];
  // lo que publica para un evento del mismo tema: el estado de cada pieza (se reescribe en cada cuadro desde `inicio`)
  MAQ.ISLASRED = MAQ.ISLASRED || { CLAVES, piezas: {} };
  MAQ.ISLASRED.CLAVES = CLAVES;
  MAQ.ISLASRED.poner = function (id, clave, v) {
    const s = this.piezas[id]; if (!s || !(clave in s.v)) return;
    s.v[clave] = Math.max(s.v[clave], Math.max(0, Math.min(1, v)));
  };
  MAQ.ISLASRED.quitar = function (id, clave, v) {
    const s = this.piezas[id]; if (!s || !(clave in s.v)) return;
    s.v[clave] = Math.min(s.v[clave], Math.max(0, Math.min(1, v)));
  };

  MAQ.PIEZAS.islasred = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, TAU = 2 * Math.PI;
      // ---- los tonos (todos del estilo)
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.25).multiplyScalar(oscuro ? 1.12 : 0.96);
      const cConcO = cConc.clone().multiplyScalar(0.76);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.86);
      const cTierra = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.5).multiplyScalar(oscuro ? 0.9 : 0.82);
      const cCamino = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cMuro = tonos.muro.clone().multiplyScalar(oscuro ? 1.0 : 0.97);
      const cNave = tonos.muro.clone().lerp(tonos.secundario, 0.12);
      const cCost = cNave.clone().multiplyScalar(0.8);
      const cTecho = tonos.muro.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 0.95 : 0.88);
      const cAcero = tonos.linea.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.0 : 0.82);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cOsc = tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(oscuro ? 1.0 : 0.5);
      const cTrafo = tonos.medio.clone().lerp(tonos.muro, 0.55).lerp(tonos.bien, 0.12).multiplyScalar(0.8);
      const cAisl = tonos.medio.clone().lerp(tonos.mal, 0.35).multiplyScalar(0.75);
      const cTorre = tonos.linea.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 1.0 : 0.7);
      const cVidrioOff = tonos.agua.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(0.6);
      const cLuz = lin(COL.luces), cVent = lin(COL.luces).lerp(lin(COL.luz || COL.luces), 0.3);
      const cCruz = tonos.mal.clone().lerp(tonos.muro, 0.1);
      const cVerde = tonos.bien.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(0.75);
      const TECHOS = [tonos.mal.clone().lerp(lin(COL.tierra_alta), 0.45).multiplyScalar(0.8), cMetal.clone().multiplyScalar(1.1),
        lin(COL.tierra_alta).lerp(tonos.mal, 0.25).multiplyScalar(0.85), tonos.muro.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.8)];
      const MUROS = [tonos.muro.clone(), tonos.muro.clone().lerp(tonos.arena, 0.35), tonos.muro.clone().lerp(tonos.bien, 0.12),
        tonos.muro.clone().lerp(lin(COL.costa), 0.15), tonos.muro.clone().lerp(tonos.medio, 0.2)];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const bx = (acc, X, x0, x1, y0, y1, z0, z1, col, op = {}) => {
        const C = X((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
          [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
          [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
        F.forEach((q, k) => {
          if ((k === 0 && op.sinTope) || (k === 5 && !op.fondo)) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
        });
      };
      const tubo = (acc, A, B, r, seg, col, tapa, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const rb = r2 === undefined ? r : r2;
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
          if (tapa) cara(acc, [S(B, o(t0, rb)), S(B, o(t1, rb)), B, B], tapa, a);
        }
      };
      const XL = (x, y, z) => [x, y, z];

      // ---- los puntos de luz (lámparas, ventanas de lejos y pulsos): un shader para todos
      const puntos = (n, M) => {
        const g = new THREE.BufferGeometry(), pos = new Float32Array(Math.max(1, n) * 3), aK = new Float32Array(Math.max(1, n) * 2);
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aK", new THREE.BufferAttribute(aK, 2));
        const mat = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz.clone() }, cB: { value: cVent.clone() } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " float m = aK.y < 0.5 ? 7.0 : (aK.y < 1.5 ? 4.0 : 9.0); gl_PointSize = aK.x > 0.0 ? clamp(m * uTam * uPx / max(1e-3, -mv.z), 2.5, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA, cB; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = vK.y > 1.5 ? cB : cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.7 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        return { g, pos, aK, mat };
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, ctx.altura(x, y) + h * M, -y]; };
        // un marco local: ancla (au, av), ángulo a (radianes, en el plano de la pieza) → F(x, y, h) en three
        const marco = (au, av, a) => { const c = Math.cos(a), s = Math.sin(a); return (x, y, h) => E(au + x * c - y * s, av + x * s + y * c, h); };
        const aUV = (au, av, a) => { const c = Math.cos(a), s = Math.sin(a); return (x, y) => [au + x * c - y * s, av + x * s + y * c]; };
        const caja = (acc, F, x0, x1, y0, y1, h0, h1, col, op) => bx(acc, (x, yh, z) => F(x, z, yh), x0, x1, h0, h1, y0, y1, col, op);
        const barra = (acc, F, A, B, rr, seg, col, tapa, r2) => tubo(acc, F(A[0], A[1], A[2]), F(B[0], B[1], B[2]), rr * M, seg, col, tapa, r2 === undefined ? undefined : r2 * M);
        const quad = (acc, F, P, col, ref) => cara(acc, P.map((q) => F(q[0], q[1], q[2])), col, ref || null);
        const losa = (acc, F, x0, x1, y0, y1, h, cel, colf) => {
          const nu = Math.max(1, Math.round((x1 - x0) / cel)), nv = Math.max(1, Math.round((y1 - y0) / cel)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = x0 + (x1 - x0) * i / nu, b = x0 + (x1 - x0) * (i + 1) / nu, e = y0 + (y1 - y0) * j / nv, f = y0 + (y1 - y0) * (j + 1) / nv;
            const cc = colf(k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = F(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const FP = marco(0, 0, 0);
        const ids = "abc".slice(0, clamp(p.islas | 0, 2, 3)).split("");
        const hayG = p.central_grande !== false;

        const out = { id: p.id, M, W, v: {}, base: {}, ventanas: [], fans: [], cond: [], pulsos: [], lamp: [], noche };
        CLAVES.forEach((k) => { out.v[k] = 0; out.base[k] = 0; });
        const piso = malla.nueva(), solido = malla.nueva(), finos = malla.nueva();
        const vid = {};                                     // clave|tanda → acc de ventanas encendibles
        const vacc = (key, j) => { const k = key + "|" + j; if (!vid[k]) vid[k] = { acc: malla.nueva(), key, j }; return vid[k].acc; };
        const LUCES = [];                                   // [P, a, k, key, j]
        const arbolesEvitar = [];                           // [u, v, R]
        const lineas = [];                                  // [u0, v0, u1, v1] para que los árboles no caigan bajo los conductores
        const salidas = {};                                 // clave de sitio → {u, v, a, h, sep}: donde se amarra una línea

        // ================= los caminos de tierra (bajo todo)
        const camino = (A, B, ancho) => {
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(L / 20)), du = (B[0] - A[0]) / L, dv = (B[1] - A[1]) / L;
          const nu = -dv * ancho / 2, nv = du * ancho / 2, l = sombra(0, 1, 0);
          for (let i = 0; i < n; i++) {
            const q0 = i / n, q1 = (i + 1) / n, cc = cCamino.clone().multiplyScalar(0.92 + 0.12 * hz(i + Math.round(A[0]), 5)), q = piso.pos.length / 3;
            const a0 = [A[0] + (B[0] - A[0]) * q0, A[1] + (B[1] - A[1]) * q0], a1 = [A[0] + (B[0] - A[0]) * q1, A[1] + (B[1] - A[1]) * q1];
            for (const [uu, vv] of [[a0[0] + nu, a0[1] + nv], [a1[0] + nu, a1[1] + nv], [a1[0] - nu, a1[1] - nv], [a0[0] - nu, a0[1] - nv]]) {
              const P = E(uu, vv, 0.05); piso.pos.push(P[0], P[1], P[2]); piso.col.push(cc.r * l, cc.g * l, cc.b * l); }
            piso.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };

        // ================= una torre de celosía en (u, v), con la línea en dirección a (radianes)
        const HT = 26, HC = 21;                             // alto de la torre y de la cruceta
        const torre = (u, v, a) => {
          const F = marco(u, v, a), bw = 3.2, tw = 0.9, hb = 18;
          const pata = (sx, sy, h) => { const w = h <= hb ? bw + (tw - bw) * h / hb : tw; return [sx * w, sy * w, h]; };
          const P4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
          caja(solido, F, -bw - 0.6, bw + 0.6, -bw - 0.6, bw + 0.6, 0, 0.3, cConcO);
          for (const [sx, sy] of P4) { barra(solido, F, pata(sx, sy, 0.3), pata(sx, sy, hb), 0.26, 4, cTorre); barra(solido, F, pata(sx, sy, hb), pata(sx, sy, HT), 0.2, 4, cTorre); }
          const NV = [0.3, 4.5, 8.5, 12, 15, hb];
          for (let k = 0; k + 1 < NV.length; k++) for (let s = 0; s < 4; s++) {
            const [ax, ay] = P4[s], [bx2, by] = P4[(s + 1) % 4];
            barra(finos, F, pata(ax, ay, NV[k]), pata(bx2, by, NV[k + 1]), 0.11, 3, cTorre);
            barra(finos, F, pata(bx2, by, NV[k]), pata(ax, ay, NV[k + 1]), 0.11, 3, cTorre);
            if (k) barra(finos, F, pata(ax, ay, NV[k]), pata(bx2, by, NV[k]), 0.1, 3, cTorre);
          }
          // la cruceta (a lo ancho de la línea) y el cuerpo de arriba
          caja(solido, F, -0.5, 0.5, -7, 7, HC, HC + 0.8, cTorre);
          for (const s of [-1, 1]) barra(finos, F, [0, s * 0.9, HT - 0.5], [0, s * 6.6, HC + 0.8], 0.1, 3, cTorre);
          caja(solido, F, -0.4, 0.4, -2.6, 2.6, HT - 0.4, HT, cTorre);
          for (const s of [-1, 0, 1]) barra(solido, F, [0, s * 6, HC], [0, s * 6, HC - 1.6], 0.28, 6, cAisl, cAisl);
          arbolesEvitar.push([u, v, 9]);
        };
        // una línea de A a B (cada uno {u, v, a, h, sep}): torres cada ≈ 115 m, tres fases con su flecha
        const linea = (key, A, B, desde) => {
          const L = Math.hypot(B.u - A.u, B.v - A.v), a = Math.atan2(B.v - A.v, B.u - A.u);
          const n = Math.max(1, Math.round(L / 115));
          const pts = [{ u: A.u, v: A.v, h: A.h, sep: A.sep }];
          for (let i = 1; i < n; i++) { const q = i / n, u = A.u + (B.u - A.u) * q, v = A.v + (B.v - A.v) * q; torre(u, v, a); pts.push({ u, v, h: HC - 1.6, sep: 6 }); }
          pts.push({ u: B.u, v: B.v, h: B.h, sep: B.sep });
          lineas.push([A.u, A.v, B.u, B.v]);
          const nu = -Math.sin(a), nv = Math.cos(a), segs = [], caminos = [[], [], []];
          for (let f = -1; f <= 1; f++) {
            const cam = caminos[f + 1];
            for (let i = 0; i + 1 < pts.length; i++) {
              const P0 = pts[i], P1 = pts[i + 1], span = Math.hypot(P1.u - P0.u, P1.v - P0.v), NS = 10;
              for (let j = 0; j <= NS; j++) {
                if (i > 0 && j === 0) continue;
                const q = j / NS, s0 = f * P0.sep, s1 = f * P1.sep, s = s0 + (s1 - s0) * q;
                const u = P0.u + (P1.u - P0.u) * q + nu * s, v = P0.v + (P1.v - P0.v) * q + nv * s;
                const h = P0.h + (P1.h - P0.h) * q - 0.035 * span * 4 * q * (1 - q);
                cam.push(E(u, v, h));
              }
            }
            for (let j = 0; j + 1 < cam.length; j++) segs.push(...cam[j], ...cam[j + 1]);
          }
          const c = ctx.aristas(segs, { color: COL.linea, px: 1.0, alfa: 0.9, orden: 6 });
          const g = ctx.aristas(segs, { color: COL.luces, px: 4.0, alfa: 0, orden: 7 });
          if (g && g.mat) { g.mat.blending = THREE.AdditiveBlending; g.mat.depthWrite = false; }
          out.cond.push({ c, g, key });
          // los pulsos: corren desde `desde` (0: de A a B)
          caminos.forEach((cam, f) => {
            const S = [0]; for (let j = 1; j < cam.length; j++) S.push(S[j - 1] + Math.hypot(cam[j][0] - cam[j - 1][0], cam[j][1] - cam[j - 1][1], cam[j][2] - cam[j - 1][2]));
            const Lt = S[S.length - 1], np2 = Math.max(3, Math.round(L / 42));
            out.pulsos.push({ cam, S, Lt, n: np2, key, ph: hz(f + out.pulsos.length * 3, 7), dir: desde ? -1 : 1, Lm: L });
          });
        };

        // ================= una central chica en C, con su patio hacia el ángulo a
        const centralChica = (i) => {
          const [cu, cv] = CENTRAL[i], key = "central-" + i;
          const destinos = [PUEBLO[i]];
          if (i === "a" && hayG) destinos.push(GRANDE);
          if (i === "b") destinos.push(CENTRAL.a); if (i === "b" && ids.includes("c")) destinos.push(CENTRAL.c);
          if (i !== "b") destinos.push(CENTRAL.b);
          let sx = 0, sy = 0; for (const [du, dv] of destinos) { const L = Math.hypot(du - cu, dv - cv) || 1; sx += (du - cu) / L; sy += (dv - cv) / L; }
          const a = Math.atan2(sy, sx), F = marco(cu, cv, a), U = aUV(cu, cv, a);
          // el predio: grava con su tono, el patio de la subestación más fino, la cerca y el portón
          losa(piso, F, -44, 44, -30, 30, 0.08, 6, (k) => cGrava.clone().multiplyScalar(0.9 + 0.1 * hz(k, 11)));
          losa(piso, F, 6, 42, -26, 26, 0.1, 4, (k) => cGrava.clone().lerp(tonos.pavimento, 0.4).multiplyScalar(0.84 + 0.08 * hz(k, 12)));
          const cerca = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 4));
            for (let k = 0; k <= n; k++) { const q = k / n; barra(finos, F, [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 0], [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 2.4], 0.07, 3, cMetal); }
            for (const h of [1.2, 2.3]) barra(finos, F, [x0, y0, h], [x1, y1, h], 0.05, 3, cMetal); };
          cerca(-44, -30, 44, -30); cerca(44, -30, 44, 30); cerca(44, 30, -44, 30); cerca(-44, 30, -44, 5); cerca(-44, -5, -44, -30);
          // la casa de máquinas: nave con costillas, zócalo, techo a dos aguas, banda de ventanas alta, portones y ventiladores
          const X0 = -32, X1 = 2, Y0 = 6, Y1 = 24, HN = 12, HR = 2.4;
          caja(solido, F, X0 - 0.4, X1 + 0.4, Y0 - 0.4, Y1 + 0.4, 0, 0.8, cConcO, { tope: cConc });
          caja(solido, F, X0, X1, Y0, Y1, 0.8, HN, cNave, { tope: cTecho });
          for (let x = X0; x <= X1 + 0.01; x += 4.25) for (const y of [Y0 - 0.25, Y1 + 0.25]) caja(solido, F, x - 0.3, x + 0.3, y - 0.25, y + 0.25, 0.8, HN + 0.2, cCost);
          for (const y of [Y0, Y1]) { const s = y === Y0 ? -1 : 1;
            quad(solido, F, [[X0 - 0.5, y + s * 0.6, HN], [X1 + 0.5, y + s * 0.6, HN], [X1 + 0.5, (Y0 + Y1) / 2, HN + HR], [X0 - 0.5, (Y0 + Y1) / 2, HN + HR]], cTecho);
            for (let x = X0 + 2.1; x < X1 - 1; x += 4.25) quad(vacc(key, -1), F, [[x - 1.5, y + s * 0.04, 8.2], [x + 1.5, y + s * 0.04, 8.2], [x + 1.5, y + s * 0.04, 10.0], [x - 1.5, y + s * 0.04, 10.0]], cVent);
          }
          for (const x of [X0, X1]) quad(solido, F, [[x, Y0, HN], [x, Y1, HN], [x, (Y0 + Y1) / 2, HN + HR], [x, (Y0 + Y1) / 2, HN + HR]], cNave);
          for (const yc of [10, 19]) { quad(solido, F, [[X1 + 0.05, yc - 2.2, 0.8], [X1 + 0.05, yc + 2.2, 0.8], [X1 + 0.05, yc + 2.2, 6.2], [X1 + 0.05, yc - 2.2, 6.2]], cOsc);
            for (let h = 1.3; h < 6.2; h += 0.5) caja(finos, F, X1, X1 + 0.12, yc - 2.2, yc + 2.2, h, h + 0.08, cMetal);
            caja(solido, F, X1, X1 + 0.6, yc - 2.6, yc + 2.6, 6.2, 6.7, cCost); LUCES.push([F(X1 + 0.8, yc, 6.0), 0.8, 0, key, -1]); }
          for (let k = 0; k < 3; k++) {
            const x = X0 + 6 + k * 10, y = (Y0 + Y1) / 2, P = F(x, y, HN + HR);
            barra(solido, F, [x, y, HN + HR - 0.4], [x, y, HN + HR + 1.0], 1.7, 14, cMetal, cOsc);
            out.fans.push({ P, r: 1.55, key, w: 5 + hz(k, 21), ph: hz(k, 22) * TAU, h: 1.1 });
          }
          // la caseta de control con su banda de ventanas y parapeto
          caja(solido, F, -34, -18, -24, -13, 0.08, 4.4, cMuro, { tope: cTecho });
          caja(solido, F, -34.2, -17.8, -24.2, -12.8, 4.4, 4.9, cConcO);
          for (let x = -32; x < -19; x += 3) quad(vacc(key, -1), F, [[x, -24.05, 1.7], [x + 2, -24.05, 1.7], [x + 2, -24.05, 3.2], [x, -24.05, 3.2]], cVent);
          // el tanque
          barra(solido, F, [-8, -16, 0.08], [-8, -16, 7], 5, 20, cMuro.clone().lerp(cMetal, 0.3), cTecho);
          for (let h = 1.5; h < 7; h += 1.8) barra(finos, F, [-8, -16, h], [-8, -16, h + 0.12], 5.06, 20, cCost);
          barra(finos, F, [-8, -10.9, 0.1], [-8, -10.9, 7.2], 0.08, 3, cMetal);
          // el patio: dos transformadores con radiadores, bujes y su tanque de expansión
          for (const ty of [-9, 9]) {
            const tx = 14;
            caja(solido, F, tx - 3.5, tx + 3.5, ty - 2.6, ty + 2.6, 0.1, 0.7, cConcO, { tope: cConc });
            caja(solido, F, tx - 2.5, tx + 2.5, ty - 1.7, ty + 1.7, 0.7, 4.3, cTrafo, { tope: cTrafo.clone().multiplyScalar(1.1) });
            for (let k = -2; k <= 2; k++) caja(finos, F, tx + k * 0.9 - 0.12, tx + k * 0.9 + 0.12, ty + 1.7, ty + 2.6, 1.0, 3.9, cTrafo.clone().multiplyScalar(0.85));
            for (const by of [-0.9, 0, 0.9]) barra(solido, F, [tx + 1.6, ty + by, 4.3], [tx + 1.6, ty + by, 6.2], 0.22, 8, cAisl, cAisl, 0.12);
            barra(solido, F, [tx - 2.2, ty - 1.2, 4.9], [tx - 2.2, ty + 1.2, 4.9], 0.5, 12, cTrafo, cTrafo);
            barra(finos, F, [tx - 2.2, ty, 4.3], [tx - 2.2, ty, 4.5], 0.12, 4, cMetal);
          }
          // interruptores y barras
          for (let y = -15; y <= 15; y += 5) {
            caja(solido, F, 23, 24.6, y - 0.8, y + 0.8, 0.1, 1.2, cConcO, { tope: cConc });
            barra(solido, F, [23.8, y, 1.2], [23.8, y, 4.2], 0.32, 8, cMetal, cAisl);
            barra(finos, F, [23.8, y, 4.2], [23.8, y, 6.8], 0.12, 5, cAisl);
          }
          for (const h of [7.0]) barra(finos, F, [23.8, -16, h], [23.8, 16, h], 0.12, 5, cAcero);
          for (const y of [-16, 16]) barra(finos, F, [23.8, y, 0.1], [23.8, y, 7.2], 0.18, 5, cAcero);
          // los pórticos de celosía (la salida de las líneas)
          for (const gx of [31, 39]) {
            for (const gy of [-14, 14]) { caja(solido, F, gx - 0.9, gx + 0.9, gy - 0.9, gy + 0.9, 0.1, 0.5, cConcO);
              for (const [dx, dy] of [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]) barra(finos, F, [gx + dx, gy + dy, 0.5], [gx + dx * 0.6, gy + dy * 0.6, 12], 0.1, 3, cAcero);
              for (let h = 1.5; h < 12; h += 1.6) barra(finos, F, [gx - 0.42, gy, h], [gx + 0.42, gy, h + 1.6], 0.06, 3, cAcero); }
            caja(solido, F, gx - 0.45, gx + 0.45, -14.5, 14.5, 11.2, 12.0, cAcero);
            for (const y of [-6, 0, 6]) barra(solido, F, [gx, y, 11.2], [gx, y, 10.2], 0.22, 6, cAisl, cAisl);
          }
          // las lámparas del patio
          for (const [x, y] of [[-40, -26], [40, -26], [40, 26], [-40, 26], [8, 0]]) {
            barra(finos, F, [x, y, 0.1], [x, y, 9], 0.12, 5, cMetal);
            caja(solido, F, x - 0.4, x + 0.4, y - 0.25, y + 0.25, 8.8, 9.3, cOsc);
            LUCES.push([F(x, y, 8.7), 1.0, 0, key, -1]);
          }
          const [ou, ov] = U(39, 0);
          salidas[key] = { u: ou, v: ov, h: 10.2, sep: 6 };
          const [gu, gv] = U(-48, 0); salidas[key + "|camino"] = [gu, gv];
          arbolesEvitar.push([cu, cv, 62]);
        };

        // ================= la central grande, con su patio hacia la central a
        const centralGrande = () => {
          const [cu, cv] = GRANDE, key = "central-grande", [au, av] = CENTRAL.a, a = Math.atan2(av - cv, au - cu), F = marco(cu, cv, a), U = aUV(cu, cv, a);
          losa(piso, F, -140, 112, -66, 66, 0.08, 10, (k) => cGrava.clone().multiplyScalar(0.88 + 0.1 * hz(k, 31)));
          losa(piso, F, -14, 108, -56, 56, 0.1, 8, (k) => cGrava.clone().lerp(tonos.pavimento, 0.4).multiplyScalar(0.84 + 0.08 * hz(k, 32)));
          const cerca = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 6));
            for (let k = 0; k <= n; k++) { const q = k / n; barra(finos, F, [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 0], [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 2.6], 0.08, 3, cMetal); }
            for (const h of [1.3, 2.5]) barra(finos, F, [x0, y0, h], [x1, y1, h], 0.06, 3, cMetal); };
          cerca(-140, -66, 112, -66); cerca(112, -66, 112, 66); cerca(112, 66, -140, 66); cerca(-140, 66, -140, 8); cerca(-140, -8, -140, -66);
          // la nave de turbinas: costillas, zócalo, techo con linternón, ventanas en dos bandas
          const X0 = -128, X1 = -36, Y0 = 4, Y1 = 50, HN = 26;
          caja(solido, F, X0 - 0.6, X1 + 0.6, Y0 - 0.6, Y1 + 0.6, 0, 1.2, cConcO, { tope: cConc });
          caja(solido, F, X0, X1, Y0, Y1, 1.2, HN, cNave, { tope: cTecho });
          for (let x = X0; x <= X1 + 0.01; x += 7.67) for (const y of [Y0 - 0.4, Y1 + 0.4]) caja(solido, F, x - 0.5, x + 0.5, y - 0.4, y + 0.4, 1.2, HN + 0.4, cCost);
          caja(solido, F, X0 + 6, X1 - 6, (Y0 + Y1) / 2 - 6, (Y0 + Y1) / 2 + 6, HN, HN + 4, cNave.clone().multiplyScalar(0.92), { tope: cTecho });
          for (const y of [Y0, Y1]) { const s = y === Y0 ? -1 : 1;
            for (let x = X0 + 3.8; x < X1 - 2; x += 7.67) for (const h0 of [6, 17]) quad(vacc(key, -1), F, [[x - 2.6, y + s * 0.05, h0], [x + 2.6, y + s * 0.05, h0], [x + 2.6, y + s * 0.05, h0 + 4.5], [x - 2.6, y + s * 0.05, h0 + 4.5]], cVent);
            for (let x = X0 + 9; x < X1 - 8; x += 6) quad(vacc(key, -1), F, [[x - 2, (Y0 + Y1) / 2 + s * 6.05, HN + 1], [x + 2, (Y0 + Y1) / 2 + s * 6.05, HN + 1], [x + 2, (Y0 + Y1) / 2 + s * 6.05, HN + 3], [x - 2, (Y0 + Y1) / 2 + s * 6.05, HN + 3]], cVent);
          }
          for (const yc of [16, 38]) { quad(solido, F, [[X1 + 0.05, yc - 4, 1.2], [X1 + 0.05, yc + 4, 1.2], [X1 + 0.05, yc + 4, 11], [X1 + 0.05, yc - 4, 11]], cOsc);
            for (let h = 2; h < 11; h += 0.8) caja(finos, F, X1, X1 + 0.15, yc - 4, yc + 4, h, h + 0.1, cMetal);
            LUCES.push([F(X1 + 1, yc, 12), 1.0, 0, key, -1]); }
          // el edificio de control junto a la nave
          caja(solido, F, X1 + 2, X1 + 26, Y0 + 26, Y1, 0.08, 9, cMuro, { tope: cTecho });
          for (let x = X1 + 4; x < X1 + 25; x += 3.2) for (const h0 of [2, 5.6]) quad(vacc(key, -1), F, [[x, Y0 + 25.95, h0], [x + 2.2, Y0 + 25.95, h0], [x + 2.2, Y0 + 25.95, h0 + 1.8], [x, Y0 + 25.95, h0 + 1.8]], cVent);
          // el banco de ventiladores elevado (sobre columnas, con faldón)
          const AX0 = -128, AX1 = -40, AY0 = -58, AY1 = -12, HA = 16;
          for (let x = AX0 + 4; x <= AX1 - 3; x += 14) for (const y of [AY0 + 3, (AY0 + AY1) / 2, AY1 - 3]) {
            caja(solido, F, x - 1.2, x + 1.2, y - 1.2, y + 1.2, 0.08, 0.6, cConcO); barra(solido, F, [x, y, 0.6], [x, y, HA], 0.5, 8, cAcero); }
          caja(solido, F, AX0, AX1, AY0, AY1, HA, HA + 1.4, cAcero.clone().multiplyScalar(0.9), { fondo: true, tope: cMetal });
          for (const y of [AY0, AY1]) caja(solido, F, AX0, AX1, y - 0.2, y + 0.2, HA + 1.4, HA + 6.5, cNave.clone().lerp(cMetal, 0.4));
          for (const x of [AX0, AX1]) caja(solido, F, x - 0.2, x + 0.2, AY0, AY1, HA + 1.4, HA + 6.5, cNave.clone().lerp(cMetal, 0.4));
          let kf = 0;
          for (let x = AX0 + 8.8; x < AX1 - 4; x += 17.6) for (const y of [AY0 + 11.5, AY1 - 11.5]) {
            barra(solido, F, [x, y, HA + 1.4], [x, y, HA + 3.6], 5.6, 18, cMetal.clone().multiplyScalar(0.95), cOsc);
            out.fans.push({ P: F(x, y, HA + 3.7), r: 5.2, key, w: 2.2 + 0.4 * hz(kf, 41), ph: hz(kf++, 42) * TAU, h: 2.6 });
          }
          // tres transformadores grandes, interruptores, barras y dos pórticos
          for (const ty of [-30, 0, 30]) {
            const tx = 4;
            caja(solido, F, tx - 7, tx + 7, ty - 5.5, ty + 5.5, 0.1, 1.0, cConcO, { tope: cConc });
            caja(solido, F, tx - 5, tx + 5, ty - 3.6, ty + 3.6, 1.0, 7.5, cTrafo, { tope: cTrafo.clone().multiplyScalar(1.1) });
            for (let k = -4; k <= 4; k++) caja(finos, F, tx + k * 1.05 - 0.15, tx + k * 1.05 + 0.15, ty + 3.6, ty + 5.2, 1.5, 7.0, cTrafo.clone().multiplyScalar(0.85));
            for (const by of [-2, 0, 2]) barra(solido, F, [tx + 3.6, ty + by, 7.5], [tx + 3.6, ty + by, 11], 0.38, 10, cAisl, cAisl, 0.2);
            barra(solido, F, [tx - 4.4, ty - 2.6, 8.6], [tx - 4.4, ty + 2.6, 8.6], 0.9, 14, cTrafo, cTrafo);
            for (const s of [-1, 1]) caja(finos, F, tx - 7.2, tx - 6.8, ty + s * 5.5 - 0.2, ty + s * 5.5 + 0.2, 0.1, 8.5, cConc);
          }
          for (let y = -42; y <= 42; y += 7) {
            caja(solido, F, 36, 39, y - 1.2, y + 1.2, 0.1, 1.5, cConcO, { tope: cConc });
            barra(solido, F, [37.5, y, 1.5], [37.5, y, 6.5], 0.5, 10, cMetal, cAisl);
            barra(finos, F, [37.5, y, 6.5], [37.5, y, 10], 0.18, 5, cAisl);
          }
          barra(finos, F, [52, -44, 12], [52, 44, 12], 0.22, 6, cAcero);
          for (const y of [-44, 0, 44]) barra(finos, F, [52, y, 0.1], [52, y, 12.4], 0.3, 6, cAcero);
          for (const gx of [80, 102]) {
            for (const gy of [-30, 30]) { caja(solido, F, gx - 1.4, gx + 1.4, gy - 1.4, gy + 1.4, 0.1, 0.6, cConcO);
              for (const [dx, dy] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) barra(finos, F, [gx + dx, gy + dy, 0.6], [gx + dx * 0.5, gy + dy * 0.5, 18], 0.16, 3, cAcero);
              for (let h = 2; h < 18; h += 2.2) barra(finos, F, [gx - 0.7, gy, h], [gx + 0.7, gy, h + 2.2], 0.1, 3, cAcero); }
            caja(solido, F, gx - 0.7, gx + 0.7, -31, 31, 17, 18.2, cAcero);
            for (const y of [-6, 0, 6]) barra(solido, F, [gx, y, 17], [gx, y, 15.4], 0.3, 6, cAisl, cAisl);
          }
          for (const [x, y] of [[-136, -62], [108, -62], [108, 62], [-136, 62], [20, -50], [20, 50], [-30, -6]]) {
            barra(finos, F, [x, y, 0.1], [x, y, 12], 0.16, 5, cMetal);
            caja(solido, F, x - 0.5, x + 0.5, y - 0.3, y + 0.3, 11.8, 12.4, cOsc);
            LUCES.push([F(x, y, 11.6), 1.0, 0, key, -1]);
          }
          const [ou, ov] = U(102, 0); salidas[key] = { u: ou, v: ov, h: 15.4, sep: 6 };
          const [gu, gv] = U(-146, 0); salidas[key + "|camino"] = [gu, gv];
          arbolesEvitar.push([cu, cv, 150]);
        };

        // ================= un pueblo en P: manzanas alrededor de la plaza, su subestación chica y su centro de salud
        const pueblo = (i, iP) => {
          const [pu, pv] = PUEBLO[i], key = "pueblo-" + i, [cu, cv] = CENTRAL[i];
          const F = marco(pu, pv, 0);
          // la plaza con su quiosco y sus árboles
          losa(piso, F, -17, 17, -17, 17, 0.09, 4, (k) => cConc.clone().lerp(cTierra, 0.35).multiplyScalar(0.92 + 0.06 * ((k + (k / 9 | 0)) % 2)));
          for (let k = 0; k < 8; k++) { const a0 = TAU * k / 8, a1 = TAU * (k + 1) / 8;
            barra(finos, F, [3.6 * Math.cos(a0), 3.6 * Math.sin(a0), 0.4], [3.6 * Math.cos(a0), 3.6 * Math.sin(a0), 3.4], 0.12, 4, cMuro);
            quad(solido, F, [[4.4 * Math.cos(a0), 4.4 * Math.sin(a0), 3.4], [4.4 * Math.cos(a1), 4.4 * Math.sin(a1), 3.4], [0, 0, 5.2], [0, 0, 5.2]], TECHOS[0]); }
          caja(solido, F, -4.2, 4.2, -4.2, 4.2, 0.09, 0.45, cConc);
          // andadores en cruz, cuatro jardineras con su bordillo y bancas
          for (const [x0, x1, y0, y1] of [[-17, 17, -1.6, 1.6], [-1.6, 1.6, -17, 17]]) losa(piso, F, x0, x1, y0, y1, 0.11, 4, (k) => cConc.clone().multiplyScalar(1.04 + 0.04 * hz(k + iP * 9, 54)));
          for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
            const a0 = 3.4, a1 = 14.6, X = (q) => sx * q, Y = (q) => sy * q;
            caja(solido, F, Math.min(X(a0), X(a1)), Math.max(X(a0), X(a1)), Math.min(Y(a0), Y(a1)), Math.max(Y(a0), Y(a1)), 0.09, 0.32, cConcO, { tope: cVerde.clone().multiplyScalar(0.9 + 0.12 * hz(sx + 2 * sy + iP * 5, 55)) });
            for (const q of [6.5, 11.5]) { const bxq = sx * q, byq = sy * 2.6;
              caja(solido, F, bxq - 0.9, bxq + 0.9, byq - 0.25, byq + 0.25, 0.4, 0.5, cMadera(q + sx * 3));
              caja(finos, F, bxq - 0.9, bxq + 0.9, byq + sy * 0.25, byq + sy * 0.35, 0.5, 0.9, cMadera(q + sy * 5));
              for (const d of [-0.7, 0.7]) caja(finos, F, bxq + d - 0.06, bxq + d + 0.06, byq - 0.2, byq + 0.2, 0.09, 0.4, cMetal);
              const cxq = sx * 2.6, cyq = sy * q;
              caja(solido, F, cxq - 0.25, cxq + 0.25, cyq - 0.9, cyq + 0.9, 0.4, 0.5, cMadera(q + sy * 7));
            }
          }
          // las farolas de la plaza (esquinas y medios lados): poste, brazo y farol; son lo PRIMERO que se enciende en el pueblo
          for (const [x, y] of [[-15.5, -15.5], [15.5, -15.5], [15.5, 15.5], [-15.5, 15.5], [0, -15.5], [15.5, 0], [0, 15.5], [-15.5, 0]]) {
            const ax = -Math.sign(x) * 0.9, ay = -Math.sign(y) * 0.9;
            caja(solido, F, x - 0.3, x + 0.3, y - 0.3, y + 0.3, 0.09, 0.5, cConcO);
            barra(finos, F, [x, y, 0.5], [x, y, 4.6], 0.09, 8, cOsc, null, 0.065);
            barra(finos, F, [x, y, 4.5], [x + ax, y + ay, 4.7], 0.05, 4, cOsc);
            barra(solido, F, [x + ax, y + ay, 4.85], [x + ax, y + ay, 4.25], 0.28, 8, cOsc, cMetal, 0.16);
            LUCES.push([F(x + ax, y + ay, 4.2), 0.6, 0, key, 0]);
          }
          // las calles de tierra
          for (const c of [-21, 21, -63, 63]) { losa(piso, F, -100, 100, c - 3.2, c + 3.2, 0.06, 20, (k) => cCamino.clone().multiplyScalar(0.92 + 0.1 * hz(k + iP * 50 + c, 51)));
            losa(piso, F, c - 3.2, c + 3.2, -100, 100, 0.065, 20, (k) => cCamino.clone().multiplyScalar(0.92 + 0.1 * hz(k + iP * 70 + c, 52))); }
          // los lotes: manzanas de 30 × 30 en 0, ±42, ±84, cuatro lotes cada una; la del centro es la plaza, la del NO el centro de salud
          const LOTES = [];
          for (const bu of [-84, -42, 0, 42, 84]) for (const bv of [-84, -42, 0, 42, 84]) {
            if (bu === 0 && bv === 0) continue; if (bu === SALUD[i][0] && bv === SALUD[i][1]) continue;
            if (Math.abs(bu) === 84 && Math.abs(bv) === 84) continue;
            for (const [lu, lv] of [[-7.5, -7.5], [7.5, -7.5], [7.5, 7.5], [-7.5, 7.5]]) {
              const d = Math.hypot(bu + lu, bv + lv), k = LOTES.length;
              LOTES.push({ u: bu + lu, v: bv + lv, o: d + 45 * hz(k + iP * 101, 53), k, fu: lu > 0 ? 1 : -1, fv: lv > 0 ? 1 : -1 });
            }
          }
          LOTES.sort((A, B) => A.o - B.o);
          const NC = clamp(p.casas_por_pueblo | 0, 6, 40);
          LOTES.slice(0, NC).forEach((L, j) => {
            const k = L.k + iP * 211, w = 7.5 + 3 * hz(k, 61), d = 6.5 + 2 * hz(k, 62), h = 3.0 + 1.0 * hz(k, 63), hr = 1.4 + 0.6 * hz(k, 64);
            // la fachada mira a la calle más cercana (de su manzana hacia afuera, en v)
            const s = L.fv, Fc = marco(pu + L.u, pv + L.v + s * 1.5, s > 0 ? 0 : Math.PI);
            const cm = MUROS[Math.floor(hz(k, 65) * MUROS.length)].clone().multiplyScalar(0.9 + 0.15 * hz(k, 66));
            const ct = TECHOS[Math.floor(hz(k, 67) * TECHOS.length)].clone().multiplyScalar(0.9 + 0.15 * hz(k, 68));
            caja(solido, Fc, -w / 2, w / 2, -d / 2, d / 2, 0.06, 0.35, cConcO);
            caja(solido, Fc, -w / 2, w / 2, -d / 2, d / 2, 0.35, h, cm);
            for (const sy of [-1, 1]) quad(solido, Fc, [[-w / 2 - 0.45, sy * (d / 2 + 0.55), h - 0.15], [w / 2 + 0.45, sy * (d / 2 + 0.55), h - 0.15], [w / 2 + 0.45, 0, h + hr], [-w / 2 - 0.45, 0, h + hr]], ct);
            for (const x of [-w / 2, w / 2]) quad(solido, Fc, [[x, -d / 2, h], [x, d / 2, h], [x, 0, h + hr], [x, 0, h + hr]], cm);
            // la puerta y las ventanas del frente (y = +d/2); una de cada cinco casas queda a oscuras
            const oscura = hz(k, 69) < 0.2, tanda = Math.floor(hz(k, 70) * 4);
            quad(solido, Fc, [[-0.5, d / 2 + 0.04, 0.35], [0.5, d / 2 + 0.04, 0.35], [0.5, d / 2 + 0.04, 2.3], [-0.5, d / 2 + 0.04, 2.3]], cOsc);
            for (const x of [-w / 4 - 0.4, w / 4 + 0.4]) {
              const acc = oscura ? solido : vacc(key, tanda), col = oscura ? cVidrioOff : cVent;
              quad(acc, Fc, [[x - 0.6, d / 2 + 0.05, 1.2], [x + 0.6, d / 2 + 0.05, 1.2], [x + 0.6, d / 2 + 0.05, 2.3], [x - 0.6, d / 2 + 0.05, 2.3]], col);
              caja(finos, Fc, x - 0.7, x + 0.7, d / 2, d / 2 + 0.15, 1.1, 1.2, cConcO);
            }
            if (!oscura) LUCES.push([Fc(0, d / 2 + 0.8, 1.8), 0.55, 1, key, tanda]);
          });
          // el centro de salud: dos cuerpos en L más claros que las casas, con muro perimetral, alero de entrada, banda de
          // ventanas, la cruz grande sobre un pedestal en el techo y otra en la fachada; su frente mira hacia la plaza
          { const [sU, sV] = SALUD[i], Fs = marco(pu + sU, pv + sV, sV < 0 ? Math.PI : 0);
            const cBlanco = cMuro.clone().lerp(tonos.pavimento, 0.15).multiplyScalar(oscuro ? 1.08 : 1.12);
            losa(piso, Fs, -15, 15, -15, 15, 0.08, 5, (k) => cConc.clone().multiplyScalar(0.9 + 0.06 * hz(k, 71)));
            caja(solido, Fs, -12, 12, -12, -2, 0.08, 4.6, cBlanco, { tope: cTecho });
            caja(solido, Fs, -12, -3, -2, 11, 0.08, 4.6, cBlanco.clone().multiplyScalar(0.97), { tope: cTecho });
            caja(solido, Fs, -12.6, 12.6, -12.6, -1.4, 4.6, 5.0, cConcO);
            caja(solido, Fs, -12.6, -2.4, -2, 11.6, 4.6, 5.0, cConcO);
            caja(solido, Fs, -12.2, 12.2, -12.2, -11.8, 0.08, 0.9, cCruz.clone().lerp(cBlanco, 0.35));   // zócalo de color
            // el muro perimetral con su portón (deja libre el frente)
            for (const [x0, y0, x1, y1] of [[-14.5, 14.5, 14.5, 14.5], [14.5, -14.5, 14.5, 14.5], [-14.5, -14.5, -14.5, 14.5]]) {
              const LL = Math.hypot(x1 - x0, y1 - y0), ddx = (x1 - x0) / LL, ddy = (y1 - y0) / LL;
              caja(solido, (x, y, h) => Fs(x0 + ddx * x - ddy * y, y0 + ddy * x + ddx * y, h), 0, LL, -0.15, 0.15, 0.08, 1.6, cMuro.clone().multiplyScalar(0.9), { tope: cConc }); }
            for (const x of [-14.5, -9, 9, 14.5]) caja(solido, Fs, x - 0.3, x + 0.3, -14.8, -14.2, 0.08, 1.9, cConc);
            for (const [x0, x1] of [[-14.5, -9], [9, 14.5]]) caja(solido, Fs, x0, x1, -14.65, -14.35, 0.08, 1.0, cMuro.clone().multiplyScalar(0.9));
            // el alero de la entrada (para la ambulancia) en columnas
            caja(finos, Fs, -6, 8, -13.8, -12, 3.4, 3.7, cConc);
            for (const x of [-5.5, 7.5]) barra(finos, Fs, [x, -13.5, 0.1], [x, -13.5, 3.4], 0.12, 8, cConc);
            for (let x = -10.5; x < 11; x += 3) if (x < -2 || x > 3) {
              quad(vacc(key, 0), Fs, [[x, -12.05, 1.5], [x + 2, -12.05, 1.5], [x + 2, -12.05, 3.2], [x, -12.05, 3.2]], cVent);
              caja(finos, Fs, x - 0.1, x + 2.1, -12.2, -12, 1.4, 1.5, cConcO); }
            quad(solido, Fs, [[-1.2, -12.05, 0.08], [2.2, -12.05, 0.08], [2.2, -12.05, 3.1], [-1.2, -12.05, 3.1]], cVidrioOff);
            for (let y = 0; y < 10; y += 3) quad(vacc(key, 0), Fs, [[-2.95, y, 1.5], [-2.95, y + 2, 1.5], [-2.95, y + 2, 3.2], [-2.95, y, 3.2]], cVent);
            // la cruz del techo, grande y sobre un pedestal (se lee de lejos); la de la fachada, sobre la puerta
            caja(solido, Fs, -4, 4, -10.5, -3.5, 5.0, 5.35, cBlanco);
            caja(solido, Fs, -0.9, 0.9, -10, -4, 5.35, 5.75, cCruz); caja(solido, Fs, -3, 3, -7.9, -6.1, 5.35, 5.75, cCruz);
            caja(solido, Fs, 0.2, 0.8, -12.2, -12.08, 3.85, 4.45, cCruz); caja(solido, Fs, -0.1, 1.1, -12.2, -12.08, 4.0, 4.3, cCruz);
            // la planta de emergencia NO se dibuja: en un apagón total no se afirma qué sigue encendido
            LUCES.push([Fs(0.5, -13.2, 3.0), 0.8, 0, key, 0]); LUCES.push([Fs(-7.5, 4, 5.4), 0.5, 1, key, 0]);
            for (const x of [-14.5, 14.5]) LUCES.push([Fs(x, -14.5, 2.2), 0.45, 0, key, 0]);
            arbolesEvitar.push([pu + sU, pv + sV, 18]); }
          // la subestación chica de llegada, del lado de la central
          const L = Math.hypot(cu - pu, cv - pv), du = (cu - pu) / L, dv = (cv - pv) / L, a = Math.atan2(dv, du);
          const su = pu + du * 120, sv = pv + dv * 120, Fz = marco(su, sv, a);
          losa(piso, Fz, -12, 12, -10, 10, 0.08, 4, (k) => cGrava.clone().multiplyScalar(0.88 + 0.1 * hz(k, 72)));
          for (const [x0, y0, x1, y1] of [[-12, -10, 12, -10], [12, -10, 12, 10], [12, 10, -12, 10], [-12, 10, -12, -10]]) {
            const LL = Math.hypot(x1 - x0, y1 - y0), n = Math.round(LL / 3);
            for (let k = 0; k <= n; k++) { const q = k / n; barra(finos, Fz, [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 0], [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 2.2], 0.06, 3, cMetal); }
            barra(finos, Fz, [x0, y0, 2.1], [x1, y1, 2.1], 0.05, 3, cMetal);
          }
          caja(solido, Fz, -6, -1, -2.2, 2.2, 0.1, 0.6, cConcO, { tope: cConc });
          caja(solido, Fz, -5.2, -1.8, -1.4, 1.4, 0.6, 3.4, cTrafo, { tope: cTrafo.clone().multiplyScalar(1.1) });
          for (let k = -1; k <= 1; k++) caja(finos, Fz, -5 + (k + 1) * 1.1, -4.8 + (k + 1) * 1.1, 1.4, 2.0, 0.9, 3.1, cTrafo.clone().multiplyScalar(0.85));
          for (const by of [-0.8, 0, 0.8]) barra(solido, Fz, [-2.3, by, 3.4], [-2.3, by, 4.9], 0.16, 6, cAisl, cAisl);
          for (const gy of [-7, 7]) for (const [dx, dy] of [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]]) barra(finos, Fz, [6 + dx, gy + dy, 0.1], [6 + dx * 0.6, gy + dy * 0.6, 9], 0.08, 3, cAcero);
          caja(solido, Fz, 5.6, 6.4, -7.5, 7.5, 8.5, 9.1, cAcero);
          for (const y of [-4, 0, 4]) barra(solido, Fz, [6, y, 8.5], [6, y, 7.6], 0.18, 6, cAisl, cAisl);
          LUCES.push([Fz(0, -9, 5), 0.8, 0, key, -1]);
          salidas[key] = { u: su + du * 6, v: sv + dv * 6, h: 7.6, sep: 4 };
          // los postes de distribución: de la subestación a la plaza y alrededor de ella, con sus cables y sus lámparas
          const poste = [], P0 = [su - du * 14, sv - dv * 14];
          const nP = Math.max(2, Math.round((120 - 34) / 26));
          for (let k = 0; k <= nP; k++) { const q = k / nP; poste.push([P0[0] + (pu + du * 22 - P0[0]) * q - pu, P0[1] + (pv + dv * 22 - P0[1]) * q - pv]); }
          const anillo = [[-21, -21], [0, -21], [21, -21], [21, 0], [21, 21], [0, 21], [-21, 21], [-21, 0]].map(([x, y]) => [x + 3.6 * Math.sign(x || 1) * (x ? 1 : 0), y + 3.6 * Math.sign(y || 1) * (y ? 1 : 0)]);
          const segs = [];
          const unir = (A, B) => { const a3 = F(A[0], A[1], 7.4), b3 = F(B[0], B[1], 7.4); segs.push(...a3, ...b3); };
          for (const lista of [poste, anillo.concat([anillo[0]])]) {
            lista.forEach(([x, y], k) => { if (k < lista.length - (lista === poste ? 0 : 1)) {
              barra(finos, F, [x, y, 0], [x, y, 8], 0.14, 4, cMadera(k)); barra(finos, F, [x - 0.9, y, 7.5], [x + 0.9, y, 7.5], 0.07, 3, cOsc);
              if (lista !== poste || k % 2 === 0) LUCES.push([F(x, y, 7.0), 0.75, 0, key, lista === poste ? -1 : 1 + (k % 3)]); }
              if (k) unir(lista[k - 1], [x, y]); });
          }
          unir(poste[poste.length - 1], anillo[0]);
          const c = ctx.aristas(segs, { color: COL.linea, px: 1.0, alfa: 0.8, orden: 6 });
          const g = ctx.aristas(segs, { color: COL.luces, px: 3.5, alfa: 0, orden: 7 });
          if (g && g.mat) { g.mat.blending = THREE.AdditiveBlending; g.mat.depthWrite = false; }
          out.cond.push({ c, g, key, k: 0.6 });
          salidas[key + "|camino"] = [pu + du * 100, pv + dv * 100];
          arbolesEvitar.push([pu, pv, 110]); arbolesEvitar.push([su, sv, 18]);
        };
        const cMadera = (k) => lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.5).multiplyScalar((oscuro ? 0.7 : 0.9) * (0.9 + 0.15 * hz(k, 81)));

        // ================= el campo: parcelas de cultivo, potrero y barbecho bajo toda la red (la pieza trae su propio suelo:
        // la red no flota sobre la mesa). Celdas de 40 m con su tono por semilla y borde irregular; los sitios van encima.
        const campo = malla.nueva();
        { const l0 = sombra(0, 1, 0), base = cVerde.clone().lerp(lin(COL.tierra_media), 0.12);
          const quadC = (P4, cc, h) => { const q = campo.pos.length / 3;
            for (const [uu, vv] of P4) { const P = E(uu, vv, h); campo.pos.push(P[0], P[1], P[2]); campo.col.push(cc.r * l0, cc.g * l0, cc.b * l0); }
            campo.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
          // franjas de ancho variable (28–64 m) y en cada una parcelas de largo variable (36–110 m): nada de damero
          let kk = 0;
          for (let v0 = -480, fr = 0; v0 < 480; fr++) {
            const hv = 28 + 36 * hz(fr, 94), v1 = Math.min(480, v0 + hv);
            for (let u0 = -840 + 50 * hz(fr, 93) - 50; u0 < 840; kk++) {
              const lu = 36 + 74 * hz(kk, 95), u1 = Math.min(840, u0 + lu), cu0 = (u0 + u1) / 2, cv0 = (v0 + v1) / 2;
              if ((cu0 / 840) ** 2 + (cv0 / 480) ** 2 <= 0.9 + 0.14 * hz(kk, 92)) {
                // tono cercano al del campo: poca variación, alguna parcela más terrosa (barbecho) o más oscura (milpa)
                const r = hz(kk, 96), cc = base.clone().multiplyScalar((oscuro ? 0.93 : 0.9) + 0.08 * hz(kk, 97));
                if (r < 0.18) cc.lerp(cTierra, 0.35); else if (r > 0.82) cc.multiplyScalar(0.9);
                const m = 0.9;
                quadC([[u0 + m, v0 + m], [u1 - m, v0 + m], [u1 - m, v1 - m], [u0 + m, v1 - m]], cc, 0.0);
                // surcos en algunas (finos y de poco contraste)
                if (r > 0.82 && u1 - u0 > 12 && v1 - v0 > 12) { const cs = cc.clone().multiplyScalar(0.9);
                  for (let f = v0 + 4; f < v1 - 4; f += 4.5) quadC([[u0 + 3, f], [u1 - 3, f], [u1 - 3, f + 1.4], [u0 + 3, f + 1.4]], cs, 0.02); }
              }
              u0 = u1;
            }
            v0 = v1;
          }
        }

        // ================= armar: sitios, caminos, líneas, árboles
        ids.forEach((i, k) => { centralChica(i); pueblo(i, k); });
        if (hayG) centralGrande();
        ids.forEach((i) => camino(salidas["central-" + i + "|camino"], salidas["pueblo-" + i + "|camino"], 6));
        if (hayG) camino(salidas["central-grande|camino"], salidas["central-a|camino"], 7);
        camino(salidas["central-a|camino"], salidas["central-b|camino"], 6);
        if (ids.includes("c")) camino(salidas["central-b|camino"], salidas["central-c|camino"], 6);
        ids.forEach((i) => linea("linea-" + i, salidas["central-" + i], salidas["pueblo-" + i], 0));
        linea("enlace-ab", salidas["central-a"], salidas["central-b"], 0);
        if (ids.includes("c")) linea("enlace-bc", salidas["central-b"], salidas["central-c"], 0);
        if (hayG) linea("linea-grande", salidas["central-a"], salidas["central-grande"], 0);

        // los árboles: alrededor de cada sitio y sueltos por el campo, lejos de lo construido y de las líneas
        const ARB = [];
        const libre = (u, v) => {
          for (const [a, b, R] of arbolesEvitar) if (Math.hypot(u - a, v - b) < R) return false;
          for (const [a0, b0, a1, b1] of lineas) { const dx = a1 - a0, dy = b1 - b0, L2 = dx * dx + dy * dy || 1, q = clamp(((u - a0) * dx + (v - b0) * dy) / L2, 0, 1);
            if (Math.hypot(u - a0 - dx * q, v - b0 - dy * q) < 16) return false; }
          return true;
        };
        for (let k = 0; ARB.length < 110 && k < 900; k++) {
          const u = -760 + 1520 * hz(k, 91), v = -420 + 880 * hz(k, 92);
          if (libre(u, v)) ARB.push([u, v, 0.8 + 0.6 * hz(k, 93)]);
        }
        for (const i of ids) { const [pu, pv] = PUEBLO[i];
          for (const [x, y] of [[-12, -12], [12, -12], [12, 12], [-12, 12]]) ARB.push([pu + x, pv + y, 0.7]); }
        out.ARB = ARB;
        out.flA = ctx.flota("arbol", ARB.length, { tamano: K * 1.5, lev: 0.05 * K, orden: 5, semilla: (p.semilla * 3 + 1) % 97 });

        // ---- las mallas fijas
        const fijas = [];
        const poner = (acc, op, orden) => { const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); fijas.push(m.material); return m; };
        malla.poner(campo, malla.material({ desfase: 1 }), 1);
        malla.poner(piso, malla.material({ desfase: 2 }), 2);
        poner(solido, { desfase: 1 }, 3); poner(finos, { desfase: 1 }, 3);
        for (const k in vid) { const o = vid[k]; const m = new THREE.Mesh(malla.geometria(o.acc), malla.material({ desfase: 3 })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
          out.ventanas.push({ mat: m.material, key: o.key, j: o.j }); }
        out.mats = fijas;
        // los ventiladores: cuatro aspas que giran (una geometría por radio, en metros × M)
        const geoAspas = (R) => { const acc = malla.nueva();
          for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
            const X = (x, y, z) => [x * c - z * s, y, x * s + z * c]; bx(acc, X, 0.15 * R, 0.95 * R, -0.04 * R, 0.04 * R, -0.09 * R, 0.09 * R, cOsc); }
          tubo(acc, [0, -0.1 * R, 0], [0, 0.1 * R, 0], 0.16 * R, 10, cMetal, cMetal); return malla.geometria(acc); };
        const matF = malla.material(); fijas.push(matF);
        out.fans.forEach((f) => { const m = new THREE.Mesh(geoAspas(f.r), matF); m.frustumCulled = false; m.renderOrder = 4; m.scale.setScalar(M); m.position.set(f.P[0], f.P[1], f.P[2]); scene.add(m); f.m = m; });
        // las luces (fijas) y los pulsos (corren)
        out.L = puntos(LUCES.length, M);
        LUCES.forEach(([P, a, k], j) => { out.L.pos.set(P, j * 3); out.L.aK[j * 2 + 1] = k; });
        out.L.g.attributes.position.needsUpdate = true;
        out.lamp = LUCES.map(([, a, , key, j]) => ({ a, key, j }));
        const NPu = out.pulsos.reduce((s, q) => s + q.n, 0);
        out.Pu = puntos(NPu, M);
        for (let j = 0; j < NPu; j++) out.Pu.aK[j * 2 + 1] = 2;
        MAQ.ISLASRED.piezas[p.id] = out;
        // el reposo: todo apagado (o todo encendido) y lo que `encendidos` ya trae
        CLAVES.forEach((k) => { out.base[k] = p.apagado === false ? 1 : 0; });
        (p.encendidos || []).forEach((k) => { if (k in out.base) out.base[k] = 1; });
        return out;
      });
    },
    inicio(t, lista) {
      for (const s of lista) for (const k in s.base) s.v[k] = s.base[k];
    },
    en(t, lista, ctx) {
      const { clamp, suave } = ctx;
      for (const s of lista) {
        const tanda = (key, j) => { const v = s.v[key] || 0; return j < 0 ? clamp(v * 1.25, 0, 1) : clamp((v - 0.18 * j) / 0.25, 0, 1); };
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.4 * kb;
        // las ventanas: negras apagadas, encendidas por tandas
        for (const w of s.ventanas) if (w.mat.uniforms && w.mat.uniforms.uBrillo) {
          const f = tanda(w.key, w.j); w.mat.uniforms.uBrillo.value = 0.1 + (s.noche ? 2.3 : 0.9) * f; }
        // los ventiladores giran con la central encendida
        for (const f of s.fans) { const v = s.v[f.key] || 0; f.m.rotation.set(0, f.ph + t * f.w * suave(0, 1, v), 0); }
        // los conductores: oscuros apagados; encendidos, en el color de la luz con su halo
        for (const q of s.cond) {
          const v = s.v[q.key] || 0, U = q.c && q.c.mat && q.c.mat.uniforms;
          if (U) { if (!q.c0) q.c0 = U.cColor.value.clone(); U.cColor.value.copy(q.c0).lerp(q.g.mat.uniforms.cColor.value, v); }
          if (q.g && q.g.mat) q.g.mat.uniforms.uAlfa.value = (s.noche ? 0.55 : 0.3) * v * (q.k || 1);
        }
        // las lámparas y las ventanas de lejos
        const L = s.L, kn = s.noche ? 1 : 0;
        s.lamp.forEach((l, j) => { L.aK[j * 2] = l.a * tanda(l.key, l.j) * kn; });
        L.g.attributes.aK.needsUpdate = true;
        // los pulsos: corren por cada fase desde la central (posición = función de t)
        const Pu = s.Pu; let j = 0;
        for (const q of s.pulsos) {
          const v = s.v[q.key] || 0;
          for (let i = 0; i < q.n; i++, j++) {
            let f = (((t * 55 / Math.max(1, q.Lm) + i / q.n + q.ph) % 1) + 1) % 1; if (q.dir < 0) f = 1 - f;
            const sd = f * q.Lt; let k = 1; while (k < q.S.length - 1 && q.S[k] < sd) k++;
            const A = q.cam[k - 1], B = q.cam[k], w = clamp((sd - q.S[k - 1]) / Math.max(1e-6, q.S[k] - q.S[k - 1]), 0, 1);
            Pu.pos[j * 3] = A[0] + (B[0] - A[0]) * w; Pu.pos[j * 3 + 1] = A[1] + (B[1] - A[1]) * w; Pu.pos[j * 3 + 2] = A[2] + (B[2] - A[2]) * w;
            Pu.aK[j * 2] = v > 0.02 ? (s.noche ? 0.9 : 0.6) * suave(0, 1, v) : 0;
          }
        }
        Pu.g.attributes.position.needsUpdate = true; Pu.g.attributes.aK.needsUpdate = true;
        const px = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        L.mat.uniforms.uPx.value = px; Pu.mat.uniforms.uPx.value = px;
        // los árboles
        s.ARB.forEach(([u, v, k], i) => { const [x, y] = s.W(u, v); s.flA.poner(i, x, y, 1, 0, k, 0, 0); });
        s.flA.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
