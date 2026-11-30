// Pieza «caminotrunco» (ficha: caminotrunco.json; reglas: scripts/maqueta_tipos/caminotrunco.py): un camino de tierra para
// carretas, genérico (siglo XIX), que pasa una loma con pinos, baja a tierra baja y SE ACABA contra la selva: el lecho se
// borra, la maleza lo cierra y detrás está el monte. Sin estacas, sin asfalto, sin postes ni camión. Anclada en `lugar`
// (40 m antes del fin) y orientada por `rumbo` (u: hacia donde se acaba; v: a su izquierda). Todo en METROS × `tamano`.
// - El EJE va de u = 40 − largo a u = 40 (el fin) con `curvas` medias ondas (amplitud ≤ 14 m). Su altura (el .py la repite): 1 m al
//   inicio, sube 14 m la loma y baja a tierra baja. El terreno es un campo propio: lomas con pinos atrás, potrero con matas
//   y árboles sueltos en la tierra baja, y la selva al final (50 + 50·selva m de fondo) con árboles altos, emergentes,
//   palmas y sotobosque; un faldón la baja al suelo del mundo.
// - El LECHO: tierra apisonada de 4.8 m con dos roderas oscuras y la franja de pasto al centro; en los últimos 35 m se
//   borra (las roderas se pierden, entra el pasto) y la maleza crece en las orillas y lo cierra.
// - La RECUA (posición = función de t, seek puro): una carreta de dos ruedas tirada por una pareja de mulas (o una), las
//   demás mulas cargadas detrás, y `arrieros` a pie a su lado (objeto persona). Avanzan y se detienen al final en
//   `llegada_s`; luego un arriero se adelanta unos pasos hacia la maleza y se queda mirando.
// - Con vida: patas y ruedas que andan; de día, zopilotes que planean sobre la selva; de noche, un farol en la carreta y
//   luciérnagas que titilan en la orilla del monte.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  MAQ.PIEZAS.caminotrunco = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cTierra = tonos.calle.clone().lerp(tonos.arena, 0.5).lerp(lin(COL.tierra_media), 0.25);
      const cRodera = cTierra.clone().lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(0.62);
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone();
      const cLoma = tonos.campo.clone().lerp(tonos.arena, 0.22).multiplyScalar(0.95);
      const cPinar = tonos.verde.clone().lerp(tonos.campo2, 0.5).multiplyScalar(0.8);
      const cSelvaSuelo = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(oscuro ? 0.9 : 0.55);
      const cCorte = lin(COL.tierra_media).lerp(tonos.asfalto, 0.45).multiplyScalar(0.8);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.6 : oscuro ? 1.0 : 0.75);
      const cPino2 = cPino.clone().lerp(tonos.bien, 0.12).multiplyScalar(1.15);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cSelva = [0, 1, 2].map((j) => tonos.verde.clone().lerp(tonos.bien, 0.1 + 0.1 * j).lerp(tonos.campo2, 0.15 * j)
        .multiplyScalar((oscuro ? 1.25 : dia ? 0.62 : 0.78) * (0.9 + 0.12 * j)));
      const cPalma = tonos.bien.clone().lerp(tonos.campo, 0.4).multiplyScalar(oscuro ? 0.9 : 0.72);
      const cMata = tonos.campo2.clone().lerp(tonos.verde, 0.5).multiplyScalar(oscuro ? 1.2 : 0.8);
      const cMaleza = tonos.verde.clone().lerp(tonos.campo, 0.35).multiplyScalar(oscuro ? 1.3 : 0.85);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.95);
      const cMaderaO = cMadera.clone().multiplyScalar(0.66);
      const cHierro = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.9 : 0.45);
      const cHueco = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.6 : 0.32);
      const cSoga = tonos.muro.clone().lerp(tonos.arena, 0.4).multiplyScalar(0.85);
      const cAve = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.7 : 0.3);
      const PELO = [lin(COL.tierra_media).multiplyScalar(0.6), lin(COL.tierra_alta).multiplyScalar(0.5),
        tonos.asfalto.clone().lerp(lin(COL.tierra_media), 0.4).multiplyScalar(0.72), tonos.arena.clone().multiplyScalar(0.7)];
      const CARGA = [tonos.arena.clone().lerp(tonos.muro, 0.5), tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(0.9),
        cMadera.clone().lerp(tonos.arena, 0.5), tonos.secundario.clone().lerp(tonos.muro, 0.55).multiplyScalar(0.85)];
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const liso = (a, b, x) => s3((x - a) / (b - a));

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
          if (k === 5 && !op.fondo) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, col, m);
        });
      };
      const tubo = (acc, A, B, r, seg, col, tapa) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
          if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
        }
      };
      const cono = (acc, P, r, h, seg, col) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          const A = [P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], B = [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)];
          cara(acc, [A, B, T, T], col, [Math.cos(am), r / h, Math.sin(am)]);
          cara(acc, [A, B, P, P], col.clone().multiplyScalar(0.55), [0, -1, 0]);
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      const lamina = (acc, P, C) => {
        const R = P.length, Cn = P[0].length, q0 = acc.pos.length / 3;
        for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
          const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(Cn - 1, j + 1)];
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx / n, ny / n, nz / n), col = C[i][j];
          acc.pos.push(...P[i][j]); acc.col.push(col.r * l, col.g * l, col.b * l);
        }
        for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) {
          const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1;
          acc.idx.push(a, c, b, b, c, d);
        }
      };
      const XL = (x, y, z) => [x, y, z];

      // ================= lo que se mueve, en METROS locales (x adelante, y arriba, z a la derecha)
      const geos = {};
      const geo = (clave, hacer) => { if (!geos[clave]) { const acc = malla.nueva(); hacer(acc); geos[clave] = malla.geometria(acc); } return geos[clave]; };
      // una mula genérica (cuerpo, cuello, cabeza con orejas largas, cola); las patas van aparte. Origen: el centro del cuerpo
      // en el suelo; la cabeza llega a x ≈ +1.2
      const cuerpo = (acc, col) => {
        const cO = col.clone().multiplyScalar(0.72), cC = col.clone().lerp(cHueco, 0.5);
        tubo(acc, [-0.6, 1.08, 0], [0.48, 1.12, 0], 0.29, 12, col, col);
        gema(acc, [-0.62, 1.06, 0], 0.25, 0.28, 0.28, 0, col); gema(acc, [0.5, 1.1, 0], 0.26, 0.29, 0.27, 0, col);
        tubo(acc, [0.56, 1.18, 0], [0.9, 1.56, 0], 0.13, 10, col, col);
        bx(acc, XL, 0.54, 0.86, 1.26, 1.66, -0.025, 0.025, cO);
        tubo(acc, [0.9, 1.58, 0], [1.16, 1.26, 0], 0.1, 10, col, cC);
        for (const z of [-0.06, 0.06]) tubo(acc, [0.88, 1.66, z], [0.78, 2.0, z * 2.2], 0.03, 5, cO, null);   // orejas largas
        tubo(acc, [-0.84, 1.14, 0], [-0.96, 0.6, 0], 0.04, 6, cO, cO);
      };
      const pata = (acc, col) => {   // de la cadera (y 0) al casco (y −1.0)
        bx(acc, XL, -0.065, 0.065, -0.55, 0.05, -0.055, 0.055, col);
        bx(acc, XL, -0.045, 0.045, -0.93, -0.55, -0.04, 0.04, col.clone().multiplyScalar(0.85));
        bx(acc, XL, -0.06, 0.06, -1.0, -0.92, -0.055, 0.055, col.clone().lerp(cHueco, 0.6));
      };
      const aparejo = (acc, k) => {   // la carga: aparejo, dos bultos a los costados, uno encima, soga
        const c1 = CARGA[k % CARGA.length], c2 = CARGA[(k + 1) % CARGA.length];
        bx(acc, XL, -0.48, 0.4, 1.34, 1.44, -0.34, 0.34, cMaderaO);
        for (const z of [-1, 1]) {
          bx(acc, XL, -0.4, 0.34, 0.76, 1.38, z > 0 ? 0.3 : -0.58, z > 0 ? 0.58 : -0.3, c1.clone().multiplyScalar(0.92 + 0.08 * z));
          for (const x of [-0.2, 0.14]) bx(acc, XL, x - 0.02, x + 0.02, 0.74, 1.4, z > 0 ? 0.58 : -0.6, z > 0 ? 0.6 : -0.58, cSoga);
        }
        bx(acc, XL, -0.34, 0.28, 1.44, 1.72, -0.26, 0.26, c2);
        bx(acc, XL, -0.04, 0.0, 1.43, 1.74, -0.6, 0.6, cSoga);
      };
      const collera = (acc) => {
        tubo(acc, [0.6, 1.02, -0.19], [0.64, 1.38, -0.17], 0.055, 6, cMaderaO, null); tubo(acc, [0.6, 1.02, 0.19], [0.64, 1.38, 0.17], 0.055, 6, cMaderaO, null);
        tubo(acc, [0.6, 1.02, -0.19], [0.6, 1.02, 0.19], 0.055, 6, cMaderaO, null);
      };
      // la carreta de dos ruedas: plataforma, barandas, lanza, eje, carga en sacos y fardos y el poste del farol. Origen: la
      // punta de la lanza (x 0); la plataforma va de x −1.45 a −4.65
      const carreta = (acc) => {
        bx(acc, XL, -4.65, -1.45, 0.92, 1.04, -0.85, 0.85, cMadera, { fondo: true });
        for (let x = -4.5; x < -1.5; x += 0.42) bx(acc, XL, x, x + 0.05, 1.04, 1.045, -0.85, 0.85, cMadera.clone().multiplyScalar(0.8));
        for (const z of [-1, 1]) {
          bx(acc, XL, -4.65, -1.45, 1.42, 1.5, z > 0 ? 0.8 : -0.85, z > 0 ? 0.85 : -0.8, cMadera);
          for (let x = -4.55; x <= -1.5; x += 0.64) bx(acc, XL, x, x + 0.08, 1.04, 1.5, z > 0 ? 0.79 : -0.86, z > 0 ? 0.86 : -0.79, cMaderaO);
        }
        bx(acc, XL, -4.65, -4.57, 1.04, 1.5, -0.85, 0.85, cMaderaO); bx(acc, XL, -1.53, -1.45, 1.04, 1.5, -0.85, 0.85, cMaderaO);
        tubo(acc, [-0.15, 1.0, 0], [-2.6, 0.95, 0], 0.07, 8, cMaderaO, cMaderaO);
        tubo(acc, [-0.35, 1.0, -0.85], [-0.35, 1.0, 0.85], 0.06, 8, cMaderaO, cMaderaO);
        tubo(acc, [-3.05, 0.78, -1.08], [-3.05, 0.78, 1.08], 0.07, 10, cHierro, cHierro);
        bx(acc, XL, -3.4, -2.7, 0.8, 0.92, -0.7, 0.7, cMaderaO);
        for (let i = 0; i < 7; i++) {
          const x = -4.25 + (i % 4) * 0.72, z = i < 4 ? -0.36 : 0.36, h = 0.34 + 0.08 * ((i * 7) % 5) / 5;
          gema(acc, [x, 1.05 + h * 0.9, z], 0.36, h, 0.32, 0.15 * i, CARGA[i % CARGA.length].clone().multiplyScalar(0.9 + 0.1 * ((i * 3) % 4) / 4));
        }
        bx(acc, XL, -4.4, -2.0, 1.55, 1.82, -0.55, 0.55, CARGA[2].clone().multiplyScalar(0.95));
        tubo(acc, [-1.5, 1.5, 0.82], [-1.5, 2.45, 0.82], 0.035, 6, cMaderaO, cMaderaO);          // el poste del farol
        tubo(acc, [-1.5, 2.42, 0.82], [-1.2, 2.42, 0.82], 0.03, 5, cMaderaO, null);
        bx(acc, XL, -1.28, -1.12, 2.08, 2.32, 0.74, 0.9, cHierro);                                // el farol (de día, apagado)
      };
      const rueda = (acc) => {   // radio 0.78, en el plano x-y (eje z)
        const R = 0.78, n = 16;
        for (let i = 0; i < n; i++) {
          const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
          bx(acc, (x, y, z) => { const a = a0 + (a1 - a0) * (x + 0.5); return [Math.cos(a) * (R - 0.09 + y), Math.sin(a) * (R - 0.09 + y), z]; }, -0.5, 0.5, 0, 0.09, -0.06, 0.06, cMaderaO);
        }
        tubo(acc, [0, 0, -0.12], [0, 0, 0.12], 0.13, 12, cMaderaO, cMadera);
        for (let i = 0; i < 8; i++) { const a = TAU * i / 8; tubo(acc, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0], [Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0], 0.035, 5, cMadera, null); }
      };
      const ave = (acc) => {   // un zopilote planeando: cuerpo y alas largas en V abierta
        gema(acc, [0, 0, 0], 0.45, 0.14, 0.14, 0, cAve);
        for (const z of [-1, 1]) cara(acc, [[0.18, 0, 0], [-0.22, 0, 0], [-0.35, 0.22, z * 1.0], [0.05, 0.22, z * 1.0]], cAve, [0, 1, 0]);
        for (const z of [-1, 1]) cara(acc, [[0.05, 0.22, z * 1.0], [-0.35, 0.22, z * 1.0], [-0.42, 0.34, z * 1.75], [-0.12, 0.34, z * 1.8]], cAve, [0, 1, 0]);
      };
      const matMov = malla.material(), mats = [matMov];
      const malla0 = (g, x, y, z) => { const m = new THREE.Mesh(g, matMov); m.frustumCulled = false; m.renderOrder = 4; m.position.set(x || 0, y || 0, z || 0); return m; };
      const animal = (k, carga, tiro) => {
        const ic = k % PELO.length, col = PELO[ic], g = new THREE.Group();
        g.add(malla0(geo("cuerpo" + ic, (acc) => cuerpo(acc, col))));
        if (carga) g.add(malla0(geo("carga" + (k % CARGA.length), (acc) => aparejo(acc, k))));
        if (tiro) g.add(malla0(geo("collera", collera)));
        const patas = [[0.46, -0.16, 0], [0.46, 0.16, Math.PI], [-0.54, -0.16, Math.PI], [-0.54, 0.16, 0]].map(([x, z, f]) => {
          const m = malla0(geo("pata" + ic, (acc) => pata(acc, col)), x, 1.0, z); m.userData.f = f; g.add(m); return m; });
        return { g, patas };
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, base0 + h * M, -y]; };
        const piso = (u, v) => (ctx.suelo(...W2(u, v)) - base0) / M;
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };

        // ================= el eje (el mismo de caminotrunco.py), su largo y su altura
        const Lr = clamp(p.largo_m, 150, 600), uA = 40 - Lr, uF = 40, NCV = clamp(p.curvas | 0, 0, 3);
        const kk = NCV ? Math.PI * NCV / Lr : 0, A = NCV ? Math.min(14, 1 / (40 * kk * kk)) : 0;
        const vc = (u) => A * Math.sin(kk * (u - uA)), vcp = (u) => A * kk * Math.cos(kk * (u - uA));
        const HL = 14, H0 = 1;
        const hr = (u) => H0 + HL * liso(uA, uA + 0.25 * Lr, u) * (1 - liso(uA + 0.32 * Lr, uA + 0.8 * Lr, u));
        const SELVA = clamp(p.selva, 0, 1), SD = 50 + 50 * SELVA, uB = uF + SD, VW = 100;
        const NT = Math.ceil(Lr), SS = new Float64Array(NT + 1);
        for (let i = 1; i <= NT; i++) { const u0 = uA + Lr * (i - 1) / NT, u1 = uA + Lr * i / NT; SS[i] = SS[i - 1] + Math.hypot(u1 - u0, vc(u1) - vc(u0), hr(u1) - hr(u0)); }
        const LT = SS[NT];
        const uDe = (s) => { const ss = clamp(s, 0, LT); let i = clamp(Math.floor(ss / LT * NT), 0, NT - 1);
          while (i > 0 && SS[i] > ss) i--; while (i < NT - 1 && SS[i + 1] < ss) i++;
          return uA + Lr * (i + (ss - SS[i]) / Math.max(1e-6, SS[i + 1] - SS[i])) / NT; };
        const enU = (u, d) => { const th = Math.atan(vcp(u)); return [u - d * Math.sin(th), vc(u) + d * Math.cos(th), th]; };
        const dDe = (u, v) => (v - vc(u)) / Math.sqrt(1 + vcp(u) * vcp(u));
        // el borde de la selva (irregular; junto al camino, justo donde se acaba)
        const uS = (v) => { const dv = Math.abs(v - vc(uF)); return uF + 1.5 + (14 * (ruido(0, v, 26, 140) - 0.45)) * liso(5, 16, dv) - 6 * liso(18, 60, dv); };
        const enSelva = (u, v) => u > uS(v);

        // ================= el campo de alturas: loma, tierra baja, selva; el lecho del camino plano
        const envLoma = (u) => 1 - liso(uA + 0.45 * Lr, uA + 0.85 * Lr, u);
        const mascara = (u) => 1 - liso(uF + 2, uF + 12, u);                     // el camino aplana hasta su fin
        const campo = (u, v) => {
          const d = dDe(u, v), e = envLoma(u);
          const lom = HL * 0.9 * e * (ruido(u, v, 70, 1) - 0.3) + 3.2 * e * (ruido(u, v, 22, 2) - 0.4) + 0.7 * ruido(u, v, 9, 3)
            + (enSelva(u, v) ? 0.8 * ruido(u, v, 12, 4) : 0);
          const f = liso(2.6, 16, Math.abs(d)) * mascara(u) + (1 - mascara(u));
          return { h: Math.max(0.35, hr(Math.min(u, uF + 12)) + lom * f), d };
        };
        const bajar = (u, d) => 0.9 * (1 - liso(7.5, 10, Math.abs(d))) * mascara(u);

        const nueva = () => malla.nueva();
        const poner = (acc, op, orden) => { const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };

        // ================= la cuadrícula del terreno con sus faldones
        const PASO = 4, NU = Math.round((uB - uA) / PASO), NV = Math.round(2 * VW / PASO);
        const tono = (u, v, q) => {
          const n1 = ruido(u, v, 30, 31), n2 = ruido(u, v, 6, 32), e = envLoma(u);
          let c = cPasto2.clone().lerp(cPasto, 0.5 + 0.4 * n1);                             // potrero de tierra baja
          c.lerp(cLoma, e * 0.8).lerp(cPinar, e * clamp(ruido(u, v, 40, 62) * 1.8 - 0.75, 0, 1));
          if (enSelva(u, v)) c = cSelvaSuelo.clone().lerp(cMata, 0.25 * n1);
          else c.lerp(cSelvaSuelo, 0.6 * liso(uS(v) - 12, uS(v), u));
          return c.multiplyScalar(0.9 + 0.12 * n2);
        };
        const suelo = nueva(), Pg = [], Cg = [];
        for (let j = 0; j <= NV; j++) {
          const v = -VW + j * PASO, fila = [], filc = [];
          for (let i = 0; i <= NU; i++) { const u = uA + i * PASO, q = campo(u, v); fila.push(E(u, v, q.h - bajar(u, q.d))); filc.push(tono(u, v, q)); }
          Pg.push(fila); Cg.push(filc);
        }
        lamina(suelo, Pg, Cg);
        const falda = nueva();
        for (const [i0, j0, di, dj, n] of [[0, 0, 1, 0, NU], [0, NV, 1, 0, NU], [0, 0, 0, 1, NV], [NU, 0, 0, 1, NV]]) {
          for (let k = 0; k < n; k++) {
            const a = [uA + (i0 + di * k) * PASO, -VW + (j0 + dj * k) * PASO], b = [uA + (i0 + di * (k + 1)) * PASO, -VW + (j0 + dj * (k + 1)) * PASO];
            const qa = campo(a[0], a[1]), qb = campo(b[0], b[1]);
            cara(falda, [E(a[0], a[1], piso(a[0], a[1]) - 0.6), E(b[0], b[1], piso(b[0], b[1]) - 0.6), E(b[0], b[1], qb.h - bajar(b[0], qb.d)), E(a[0], a[1], qa.h - bajar(a[0], qa.d))], cCorte, null);
          }
        }

        // ================= el lecho: tierra apisonada, dos roderas y la franja de pasto; se borra al final
        const banda = nueva();
        const Pb = [], Cb = [];
        const D = [-7, -5.2, -3.6, -2.4, -1.25, -0.95, -0.55, -0.2, 0.2, 0.55, 0.95, 1.25, 2.4, 3.6, 5.2, 7];
        for (let u = uA; u <= uF + 8.01; u += 2) {
          const fila = [], filc = [], borra = liso(uF - 35, uF + 4, u), hu = hr(Math.min(u, uF + 12));
          for (const d of D) {
            const [uu, vv] = enU(u, d), q = campo(uu, vv), ad = Math.abs(d), ru = ruido(uu, vv, 3, 33);
            const enLecho = ad <= 2.4;
            fila.push(E(uu, vv, enLecho ? hu + 0.04 + 0.03 * ru - (ad > 0.55 && ad < 1.25 ? 0.05 : 0) : q.h));
            let c;
            if (ad > 2.4) c = cTierra.clone().lerp(cPasto, liso(2.4, 6.5, ad)).lerp(tono(uu, vv, q), liso(3.6, 7, ad));
            else if (ad > 0.55 && ad < 1.25) c = cRodera.clone().lerp(cTierra, 0.15 * ru);       // las roderas
            else if (ad <= 0.2) c = cTierra.clone().lerp(cPasto, 0.45 + 0.2 * ru);               // el lomo de pasto al centro
            else c = cTierra.clone().multiplyScalar(0.94 + 0.1 * ru);
            c.lerp(tono(uu, vv, q), borra * (enLecho ? 0.9 : 1));                                 // se borra contra el monte
            filc.push(c);
          }
          Pb.push(fila); Cb.push(filc);
        }
        lamina(banda, Pb, Cb);

        // ================= la vegetación
        const veg = nueva(), selva = nueva();
        const pino = (u, v, h, alto, k) => {
          const P = E(u, v, h), T = 4, rb = alto * (0.27 + 0.06 * hz(k, 41));
          tubo(veg, [P[0], P[1] - 0.3 * M, P[2]], [P[0], P[1] + alto * 0.45 * M, P[2]], 0.12 * alto / 10 * M, 6, cTronco, null);
          for (let j = 0; j < T; j++) {
            const y0 = alto * (0.22 + 0.62 * j / T), rr = rb * (1 - 0.68 * j / T), hh = alto * (0.42 - 0.04 * j);
            cono(veg, [P[0], P[1] + y0 * M, P[2]], rr * M, hh * M, 8, (j % 2 ? cPino2 : cPino).clone().multiplyScalar(0.92 + 0.14 * hz(k, 42 + j)));
          }
        };
        const mata = (acc, u, v, h, s, k, col) => {
          const P = E(u, v, h);
          for (let j = 0; j < 3; j++) {
            const a = TAU * hz(k, 50 + j), rr = s * 0.55;
            gema(acc, [P[0] + Math.cos(a) * rr * M, P[1] + s * (0.45 + 0.2 * hz(k, 53 + j)) * M, P[2] + Math.sin(a) * rr * M],
              s * 0.75 * M, s * 0.6 * M, s * 0.7 * M, a, col.clone().multiplyScalar(0.85 + 0.3 * hz(k, 56 + j)));
          }
        };
        const arbol = (acc, u, v, h, alto, ancho, k, cols) => {   // árbol de hoja ancha: tronco, ramas y copa en grumos
          const P = E(u, v, h), T = [P[0], P[1] + alto * 0.72 * M, P[2]];
          tubo(acc, [P[0], P[1] - 0.3 * M, P[2]], T, (0.18 + 0.02 * alto) * M, 7, cTronco, null);
          const nG = 5;
          for (let j = 0; j < nG; j++) {
            const an = TAU * (j / nG + hz(k, 111)), rr = j ? ancho * 0.45 : 0;
            gema(acc, [T[0] + Math.cos(an) * rr * M, T[1] + (j ? alto * 0.08 : alto * 0.2) * M, T[2] + Math.sin(an) * rr * M],
              ancho * 0.55 * M, alto * 0.16 * M, ancho * 0.5 * M, an, cols[(k + j) % cols.length].clone().multiplyScalar(0.86 + 0.24 * hz(k, 112 + j)));
          }
        };
        const palma = (acc, u, v, h, alto, k) => {
          const P = E(u, v, h), inc = 0.3 * (hz(k, 120) - 0.5), T = [P[0] + inc * alto * M, P[1] + alto * M, P[2]];
          tubo(acc, [P[0], P[1] - 0.2 * M, P[2]], T, 0.17 * M, 7, cTronco.clone().lerp(cPalma, 0.2), null);
          for (let j = 0; j < 8; j++) { const an = TAU * j / 8 + hz(k, 121), L = 2.4 + 0.6 * hz(k, 122 + j);
            gema(acc, [T[0] + Math.cos(an) * L * 0.75 * M, T[1] - 0.35 * M, T[2] + Math.sin(an) * L * 0.75 * M], L * M, 0.12 * M, 0.42 * M, -an,
              cPalma.clone().multiplyScalar(0.85 + 0.25 * hz(k, 130 + j))); }
        };
        // pinos en grupos sobre la loma, nunca en el camino
        let npin = 0;
        for (let k = 0; k < 1600 && npin < 120; k++) {
          const u = uA + 4 + 0.8 * Lr * hz(k, 60), v = -VW + 4 + (2 * VW - 8) * hz(k, 61), q = campo(u, v);
          if (Math.abs(q.d) < 7 || envLoma(u) < 0.35 || (ruido(u, v, 40, 62) < 0.42 && hz(k, 63) > 0.06)) continue;
          pino(u, v, q.h, 9 + 8 * hz(k, 64), k); npin++;
        }
        // matas en la loma y el potrero; árboles sueltos en la tierra baja
        for (let k = 0; k < 150; k++) {
          const u = uA + (uF - uA) * hz(k, 74), v = -VW + 2 * VW * hz(k, 75), q = campo(u, v);
          if (Math.abs(q.d) < 4 || enSelva(u, v)) continue;
          mata(veg, u, v, q.h, 0.7 + 1.0 * hz(k, 76), k + 300, cMata);
        }
        for (let k = 0, n = 0; k < 200 && n < 18; k++) {
          const u = uA + 0.5 * Lr + (0.45 * Lr - 25) * hz(k, 77), v = -VW + 8 + (2 * VW - 16) * hz(k, 78), q = campo(u, v);
          if (Math.abs(q.d) < 9 || enSelva(u, v) || u > uS(v) - 14) continue;
          arbol(veg, u, v, q.h, 8 + 5 * hz(k, 79), 5 + 3 * hz(k, 80), k + 500, cSelva); n++;
        }
        // la maleza que cierra el camino: crece en las orillas en los últimos 40 m y lo tapa al final
        for (let k = 0; k < 120; k++) {
          const f = hz(k, 85), u = uF - 40 + 52 * f;
          const lado = hz(k, 86) < 0.5 ? -1 : 1, cierra = liso(uF - 6, uF + 2, u);
          const d = lado * (1.6 + 4.5 * hz(k, 87)) * (1 - cierra) + (2 * hz(k, 87) - 1) * 2.6 * cierra;
          if (hz(k, 88) > 0.25 + 0.75 * liso(uF - 40, uF - 5, u)) continue;
          const [uu, vv] = enU(u, d), h = Math.abs(d) <= 2.4 ? hr(Math.min(uu, uF + 12)) : campo(uu, vv).h;
          mata(veg, uu, vv, h, 0.6 + 1.3 * liso(uF - 30, uF + 3, u) + 0.4 * hz(k, 89), k + 900, cMaleza);
        }
        // la selva: árboles altos, emergentes y palmas desde su borde, con el sotobosque al frente
        const NS = Math.round(70 + 250 * SELVA);
        for (let k = 0, n = 0; k < NS * 4 && n < NS; k++) {
          const v = -VW + 3 + (2 * VW - 6) * hz(k, 140), u = uS(v) + 2 + (uB - 3 - uS(v) - 2) * Math.pow(hz(k, 141), 0.8);
          if (u > uB - 3) continue;
          const h = campo(u, v).h, tipo = hz(k, 142);
          if (tipo < 0.12) arbol(selva, u, v, h, 30 + 6 * hz(k, 143), 13 + 4 * hz(k, 144), k + 1000, cSelva);
          else if (tipo < 0.36) palma(selva, u, v, h, 7 + 5 * hz(k, 143), k + 1000);
          else arbol(selva, u, v, h, 16 + 12 * hz(k, 143), 8 + 5 * hz(k, 144), k + 1000, cSelva);
          n++;
        }
        for (let k = 0; k < 70 + 140 * SELVA; k++) {
          const v = -VW + 2 + (2 * VW - 4) * hz(k, 150), u = uS(v) - 3 + 14 * hz(k, 151);
          if (u > uB - 2 || Math.abs(dDe(u, v)) < 2.6 && u < uF - 4) continue;
          mata(selva, u, v, campo(u, v).h, 1.0 + 1.6 * hz(k, 152), k + 2000, cMaleza.clone().lerp(cSelva[0], 0.4));
        }

        poner(suelo, { desfase: 0 }, 2);
        poner(falda, { desfase: 0 }, 2);
        poner(banda, { desfase: 2 }, 2);
        poner(veg, {}, 3);
        poner(selva, {}, 3);

        // ================= la recua: carreta tirada por una pareja (o una mula), mulas cargadas detrás, arrieros a pie
        const NMu = clamp(p.mulas | 0, 0, 6), CAR = p.carreta !== false;
        const nT = CAR ? Math.min(2, NMu) : 0, nP = NMu - nT;
        const unidades = [];   // {g, an, ruedas, atras (m detrás de la cabeza), z, L}
        let atras = 0;
        if (CAR) {
          const g = new THREE.Group(); g.rotation.order = "YXZ"; scene.add(g);
          g.add(malla0(geo("carreta", carreta)));
          const ruedas = [-1, 1].map((z) => { const w = malla0(geo("rueda", rueda), -3.05, 0.78, z * 1.02); g.add(w); return w; });
          const aC = nT ? 0.4 : 0;                           // de la nariz de la mula a la punta de la lanza
          unidades.push({ g, an: [], ruedas, atras: aC, L: 4.7, carreta: true });
          for (let j = 0; j < nT; j++) {
            const Aa = animal(j + p.semilla, false, true); Aa.g.rotation.order = "YXZ"; scene.add(Aa.g);
            unidades.push({ g: Aa.g, an: [Aa], ruedas: [], atras: 1.2, z: nT === 2 ? (j ? 0.5 : -0.5) : 0, L: 2 });
          }
          atras = aC + 4.65 + 1.6;
        }
        for (let j = 0; j < nP; j++) {
          const Aa = animal(j + 2 + p.semilla, true, false); Aa.g.rotation.order = "YXZ"; scene.add(Aa.g);
          unidades.push({ g: Aa.g, an: [Aa], ruedas: [], atras: atras + 1.2, z: 0, L: 2 });
          atras += 3.3;
        }
        // el avance (seek puro): la cabeza llega a sF en llegada_s, frenando en los últimos T1 s
        const sF = LT - 5, LL = Math.max(0, p.llegada_s), T1 = Math.min(2.5, LL);
        const s0 = clamp(p.desde, 0, 1) * sF, VEL = LL > 0 ? clamp((sF - s0) / Math.max(0.5, LL - T1 / 2), 0.4, 2.6) : 0;
        const resta = (tau) => tau <= 0 || !VEL ? 0 : tau < T1 ? VEL * tau * tau / (2 * T1) : VEL * (tau - T1 / 2);
        const quieta = CAR && nT === 0;
        const cabeza = (t) => quieta ? sF : sF - resta(LL - t);
        const velEn = (t) => quieta || !VEL ? 0 : LL - t <= 0 ? 0 : VEL * Math.min(1, (LL - t) / Math.max(1e-3, T1));

        // los arrieros (sin rostro): junto a la recua; al llegar, el primero se adelanta hacia la maleza
        const camisas = [tonos.secundario.clone().multiplyScalar(0.8), tonos.muro.clone().multiplyScalar(0.95), tonos.arena.clone(), tonos.techo.clone().multiplyScalar(0.9)];
        const NA = clamp(p.arrieros | 0, 0, 4);
        const flA = NA ? ctx.flota("persona", NA, { tamano: K * 1.3, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[i % camisas.length] }) : null;
        const POS_A = [[0.6, 1.9], [CAR ? 3.4 : 3.6, -1.9], [Math.max(4, atras + 0.8), 0.9], [CAR ? 5.2 : 6.6, 1.9]];

        // las aves (de día) y las luces (de noche: el farol y las luciérnagas)
        const aves = dia || !noche ? [0, 1, 2].map((j) => { const m = malla0(geo("ave", ave)); m.rotation.order = "YXZ"; m.scale.setScalar(M * 1.6); scene.add(m);
          return { m, R: 18 + 10 * hz(j, 160), f: TAU * hz(j, 161), w: 0.22 + 0.06 * hz(j, 162), h: 34 + 8 * j, cu: uF + SD * (0.3 + 0.3 * hz(j, 163)), cv: vc(uF) + 30 * (hz(j, 164) - 0.5) }; }) : [];
        let gP = null, matP = null, aK = null, NF = 0;
        if (noche) {
          NF = 36;
          const pos = new Float32Array((NF + 1) * 3); aK = new Float32Array(NF + 1);
          for (let i = 0; i < NF; i++) {
            const v = -VW + 6 + (2 * VW - 12) * hz(i, 170), u = uS(v) - 6 + 10 * hz(i, 171), P = E(u, v, campo(u, v).h + 0.6 + 2.2 * hz(i, 172));
            pos.set(P, (i + 1) * 3);
          }
          gP = new THREE.BufferGeometry(); gP.setAttribute("position", new THREE.BufferAttribute(pos, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
          matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: lin(COL.luces) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "attribute float aK; uniform float uPx, uTam; varying float vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK > 0.0 ? clamp((aK > 1.5 ? 2.2 : 0.5) * uTam * uPx / max(1e-3, -mv.z), 1.5, 26.0) : 0.0; }",
            fragmentShader: "uniform vec3 cA; varying float vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); float a = min(vK, 1.0) * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
          const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        }
        return { id: p.id, mats, llegada: quieta ? 0 : LL, M, r, ux, uy, W2, E, base0, enU, uDe, hr, LT, unidades, cabeza, velEn, flA, NA, POS_A, aves, gP, matP, aK, NF, sF, noche, uF, vc };
      });
    },
    en(t, lista, ctx) {
      const { THREE, clamp } = ctx;
      const v3 = new THREE.Vector3();
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.4 * kb;
        // un punto del camino a s (m por el eje) y d de lado → escena, rumbo y altura
        const enS = (sv, d) => {
          const u = s.uDe(sv), [uu, vv, th] = s.enU(u, d), [x, y] = s.W2(uu, vv);
          const du = Math.cos(th), dv = Math.sin(th), dx = du * s.ux - dv * s.uy, dy = du * s.uy + dv * s.ux;
          return { x, y, dx, dy, h: s.base0 + (s.hr(u) + 0.06) * s.M, u };
        };
        const sH = s.cabeza(t), vel = s.velEn(t);
        for (const q of s.unidades) {
          const sv = sH - q.atras, k = clamp((sv + 2) / 4, 0, 1);
          q.g.visible = k > 0;
          if (!q.g.visible) continue;
          const A = enS(sv, q.z || 0), B = enS(sv - q.L, q.z || 0);
          q.g.position.set(A.x, A.h, -A.y);
          q.g.rotation.y = Math.atan2(A.dy, A.dx);
          q.g.rotation.z = Math.atan2(A.h - B.h, Math.hypot(A.x - B.x, A.y - B.y) || 1e-3);
          q.g.scale.setScalar(s.M * k);
          for (const Aa of q.an) for (const m of Aa.patas) m.rotation.z = (vel > 0.05 ? 0.42 * Math.min(1, vel) : 0) * Math.sin(TAU * sv / 1.7 + m.userData.f);
          for (const w of q.ruedas) w.rotation.z = -sv / 0.78;
          if (q.carreta && s.gP) {   // el farol de la carreta (de noche)
            q.g.updateMatrixWorld(true); v3.set(-1.2, 2.2, 0.82).applyMatrix4(q.g.matrixWorld);
            const P = s.gP.attributes.position; P.setXYZ(0, v3.x, v3.y, v3.z); P.needsUpdate = true;
            s.aK[0] = 2 * (0.92 + 0.08 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1));
          }
        }
        // los arrieros
        if (s.flA) {
          const llego = vel <= 0.05;
          for (let i = 0; i < s.NA; i++) {
            const [at, d] = s.POS_A[i];
            let sv = sH - at, dd = d, vv = vel, k = clamp((sv + 2) / 4, 0, 1);
            if (i === 0 && llego) {   // se adelanta unos pasos hasta la maleza y se queda mirando
              const tl = Math.max(0, t - s.llegada), f = clamp(tl / 4, 0, 1);
              sv = Math.min(s.LT - 1.5, sH - at + 3.2 * s3(f)); dd = d * (1 - 0.6 * s3(f)); vv = f > 0 && f < 1 ? 0.8 : 0;
            }
            const P = enS(sv, dd);
            s.flA.poner(i, P.x, P.y, P.dx, P.dy, k, 0, vv, { z: P.h - 0.06 * s.M });
          }
          s.flA.listo();
        }
        // las aves planean en círculos sobre la selva
        for (const Av of s.aves) {
          const a = Av.f + Av.w * t, u = Av.cu + Av.R * Math.cos(a), v = Av.cv + Av.R * Math.sin(a), P = s.E(u, v, Av.h);
          Av.m.position.set(P[0], P[1], P[2]);
          const du = -Math.sin(a), dv = Math.cos(a);
          Av.m.rotation.y = Math.atan2(du * s.uy + dv * s.ux, du * s.ux - dv * s.uy);
          Av.m.rotation.x = -0.35;
        }
        // las luciérnagas titilan (de noche)
        if (s.gP) {
          for (let i = 1; i <= s.NF; i++) { const w = 1.3 + 0.9 * ctx.hash(i, 180), f = TAU * ctx.hash(i, 181); s.aK[i] = Math.pow(Math.max(0, Math.sin(w * t + f)), 6); }
          s.gP.attributes.aK.needsUpdate = true;
          s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
