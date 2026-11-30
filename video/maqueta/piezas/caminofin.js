// Pieza «caminofin» (ficha: caminofin.json; reglas: scripts/maqueta_tipos/caminofin.py): el FINAL de un camino de tierra
// para carretas (genérico, siglo XIX) visto de cerca. El lecho llega por un claro de potrero entre lomas, se borra y lo
// cierra una PARED de maleza con troncos caídos atravesados; detrás, la selva. La carreta con sus mulas y las mulas
// cargadas llegan DE FRENTE a esa pared y se detienen en el claro, a la vista (nada alto entre el camino y la cámara que lo
// mira desde atrás o de lado); un arriero se da vuelta (`vuelta_s`) y otro baja la carga de una mula (`descarga_s`).
// Sin estacas, sin asfalto, sin postes ni camión; el trazo es genérico. Anclada en `lugar` = el fin (el pie de la pared) y
// orientada por `rumbo` (u: hacia donde va el camino; v: a su izquierda). Todo en METROS × `tamano`.
// - El EJE va de u = −largo a u = 0 con una media onda que se endereza al llegar (amplitud ≤ 6 m; el .py la repite).
// - El TERRENO: potrero con lomas a los lados (atrás), el claro de pasto corto alrededor del fin y la selva desde u ≈ 8.
// - La PARED: troncos caídos (corteza, ramas rotas, la madera clara de la punta quebrada, un raigón con su tierra) y matas
//   de maleza que crecen hacia atrás hasta el monte; la maleza entra por las orillas en los últimos 15 m del lecho.
// - La RECUA (seek puro: la posición es función de t): carreta de dos ruedas con una pareja de mulas en collera, la fila
//   de mulas cargadas a su derecha (sobre el pasto) y los arrieros a pie. Llegan y se detienen en `llegada_s`; quietas,
//   las mulas cabecean, pastan, mueven la cola y cambian de pata.
// - Con vida: de día, zopilotes que planean sobre la selva; de noche, el farol de la carreta y luciérnagas en la orilla.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  MAQ.PIEZAS.caminofin = {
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
      // la mula en partes: el tronco (cuerpo), la cabeza (cuello, crin, cabeza y orejas; gira en la cruz para cabecear o
      // pastar), la cola (se mece) y las patas. Origen: el centro del cuerpo en el suelo; la nariz llega a x ≈ +1.2
      const CRUZ = [0.56, 1.18, 0], RABO = [-0.84, 1.14, 0];
      const tronco = (acc, col) => {
        tubo(acc, [-0.6, 1.08, 0], [0.48, 1.12, 0], 0.29, 12, col, col);
        gema(acc, [-0.62, 1.06, 0], 0.25, 0.28, 0.28, 0, col); gema(acc, [0.5, 1.1, 0], 0.26, 0.29, 0.27, 0, col);
        gema(acc, [-0.05, 0.9, 0], 0.5, 0.14, 0.23, 0, col.clone().multiplyScalar(0.88));   // el vientre
      };
      const cabeza = (acc, col) => {
        const cO = col.clone().multiplyScalar(0.72), cC = col.clone().lerp(cHueco, 0.5);
        const T = (x, y, z) => [x - CRUZ[0], y - CRUZ[1], z - CRUZ[2]];
        tubo(acc, T(0.56, 1.18, 0), T(0.9, 1.56, 0), 0.13, 10, col, col);
        bx(acc, T, 0.54, 0.86, 1.26, 1.66, -0.025, 0.025, cO);                                           // la crin
        tubo(acc, T(0.9, 1.58, 0), T(1.16, 1.26, 0), 0.1, 10, col, cC);
        for (const z of [-0.06, 0.06]) tubo(acc, T(0.88, 1.66, z), T(0.78, 2.0, z * 2.2), 0.03, 5, cO, null);   // orejas largas
      };
      const cola = (acc, col) => {
        const cO = col.clone().multiplyScalar(0.62);
        tubo(acc, [0, 0, 0], [-0.12, -0.5, 0], 0.04, 6, cO, cO);
        gema(acc, [-0.14, -0.58, 0], 0.07, 0.14, 0.07, 0, cO);
      };
      const pata = (acc, col) => {   // de la cadera (y 0) al casco (y −1.0)
        bx(acc, XL, -0.065, 0.065, -0.55, 0.05, -0.055, 0.055, col);
        bx(acc, XL, -0.045, 0.045, -0.93, -0.55, -0.04, 0.04, col.clone().multiplyScalar(0.85));
        bx(acc, XL, -0.06, 0.06, -1.0, -0.92, -0.055, 0.055, col.clone().lerp(cHueco, 0.6));
      };
      const aparejo = (acc, k) => {   // el aparejo, los dos bultos de los costados y sus sogas
        const c1 = CARGA[k % CARGA.length];
        bx(acc, XL, -0.48, 0.4, 1.34, 1.44, -0.34, 0.34, cMaderaO);
        for (const z of [-1, 1]) {
          bx(acc, XL, -0.4, 0.34, 0.76, 1.38, z > 0 ? 0.3 : -0.58, z > 0 ? 0.58 : -0.3, c1.clone().multiplyScalar(0.92 + 0.08 * z));
          for (const x of [-0.2, 0.14]) bx(acc, XL, x - 0.02, x + 0.02, 0.74, 1.4, z > 0 ? 0.58 : -0.6, z > 0 ? 0.6 : -0.58, cSoga);
        }
      };
      const bulto = (acc, k) => {     // el fardo de encima (el que se baja) con su soga
        bx(acc, XL, -0.34, 0.28, 1.44, 1.72, -0.26, 0.26, CARGA[(k + 1) % CARGA.length]);
        bx(acc, XL, -0.04, 0.0, 1.43, 1.74, -0.3, 0.3, cSoga);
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
        g.add(malla0(geo("tronco" + ic, (acc) => tronco(acc, col))));
        const cab = malla0(geo("cabeza" + ic, (acc) => cabeza(acc, col)), CRUZ[0], CRUZ[1], 0); g.add(cab);
        const cl = malla0(geo("cola" + ic, (acc) => cola(acc, col)), RABO[0], RABO[1], 0); g.add(cl);
        let bul = null;
        if (carga) {
          g.add(malla0(geo("carga" + (k % CARGA.length), (acc) => aparejo(acc, k))));
          bul = malla0(geo("bulto" + (k % CARGA.length), (acc) => bulto(acc, k))); g.add(bul);
        }
        if (tiro) g.add(malla0(geo("collera", collera)));
        const patas = [[0.46, -0.16, 0], [0.46, 0.16, Math.PI], [-0.54, -0.16, Math.PI], [-0.54, 0.16, 0]].map(([x, z, f]) => {
          const m = malla0(geo("pata" + ic, (acc) => pata(acc, col)), x, 1.0, z); m.userData.f = f; g.add(m); return m; });
        return { g, patas, cab, cl, bul, tiro, fa: TAU * hash(k + 17, 301), pe: 7 + 4 * hash(k + 17, 302) };
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, EF = clamp(p.enfasis || 1.2, 1, 1.5);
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

        // ================= el eje (el mismo de caminofin.py)
        const L = clamp(p.largo_m, 60, 220), AMP = 6 * clamp(p.curva, 0, 1);
        const vc = (u) => { if (u >= 0) return 0; const x = (u + L) / L; return AMP * Math.sin(Math.PI * x) * Math.sqrt(Math.max(0, 1 - x)); };
        const vcp = (u) => vc(u + 0.5) - vc(u - 0.5);
        const enU = (u, d) => { const th = Math.atan(vcp(u)); return [u - d * Math.sin(th), vc(u) + d * Math.cos(th), th]; };
        const dDe = (u, v) => (v - vc(u)) / Math.sqrt(1 + vcp(u) * vcp(u));
        const SELVA = clamp(p.selva, 0, 1), SD = 45 + 55 * SELVA, U0 = -L - 14, U1 = 10 + SD, VW = 80, H0 = 0.35;
        // el borde de la selva: detrás de la pared, irregular; a los lados se arrima un poco al claro
        const uS = (v) => 8 + 7 * (ruido(0, v, 18, 140) - 0.45) - 7 * liso(26, 72, Math.abs(v));
        const enSelva = (u, v) => u > uS(v);
        const lomaK = (u, v) => liso(36, 78, Math.abs(v)) * (1 - liso(-25, 15, u));
        const campo = (u, v) => {
          const d = dDe(u, v);
          const loma = 11 * lomaK(u, v) * (0.5 + 0.8 * ruido(u, v, 46, 1));
          const ond = 0.9 * (ruido(u, v, 20, 2) - 0.4) + 0.3 * ruido(u, v, 6, 3) + (enSelva(u, v) ? 0.6 * ruido(u, v, 10, 4) : 0);
          const f = Math.max(liso(2.6, 10, Math.abs(d)), liso(-3, 4, u));
          return { h: Math.max(0.12, 0.28 + (loma + ond) * f), d };
        };
        const alt = (u, v) => { const d = dDe(u, v); return Math.abs(d) <= 2.4 && u <= 1 ? H0 + 0.04 : campo(u, v).h; };

        const nueva = () => malla.nueva();
        const poner = (acc, op, orden) => { const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };

        // ================= el terreno con sus faldones
        const PASO = 2.5, NU = Math.round((U1 - U0) / PASO), NV = Math.round(2 * VW / PASO);
        const cClaro = cPasto.clone().lerp(tonos.arena, 0.22).multiplyScalar(1.04);
        const tono = (u, v) => {
          const n1 = ruido(u, v, 24, 31), n2 = ruido(u, v, 5, 32);
          let c = cPasto2.clone().lerp(cPasto, 0.45 + 0.45 * n1);
          c.lerp(cLoma, 0.75 * lomaK(u, v)).lerp(cPinar, lomaK(u, v) * clamp(ruido(u, v, 30, 62) * 1.8 - 0.8, 0, 1));
          c.lerp(cClaro, 0.45 * (1 - liso(14, 34, Math.hypot((u + 12) * 0.7, v))));         // el claro de pasto corto
          if (enSelva(u, v)) c = cSelvaSuelo.clone().lerp(cMata, 0.25 * n1);
          else c.lerp(cSelvaSuelo, 0.55 * liso(uS(v) - 10, uS(v), u));
          return c.multiplyScalar(0.9 + 0.12 * n2);
        };
        const suelo = nueva(), Pg = [], Cg = [];
        for (let j = 0; j <= NV; j++) {
          const v = -VW + j * PASO, fila = [], filc = [];
          for (let i = 0; i <= NU; i++) { const u = U0 + i * PASO; fila.push(E(u, v, campo(u, v).h)); filc.push(tono(u, v)); }
          Pg.push(fila); Cg.push(filc);
        }
        lamina(suelo, Pg, Cg);
        const falda = nueva();
        for (const [i0, j0, di, dj, n] of [[0, 0, 1, 0, NU], [0, NV, 1, 0, NU], [0, 0, 0, 1, NV], [NU, 0, 0, 1, NV]]) {
          for (let k = 0; k < n; k++) {
            const a = [U0 + (i0 + di * k) * PASO, -VW + (j0 + dj * k) * PASO], b = [U0 + (i0 + di * (k + 1)) * PASO, -VW + (j0 + dj * (k + 1)) * PASO];
            cara(falda, [E(a[0], a[1], piso(a[0], a[1]) - 0.6), E(b[0], b[1], piso(b[0], b[1]) - 0.6), E(b[0], b[1], campo(b[0], b[1]).h), E(a[0], a[1], campo(a[0], a[1]).h)], cCorte, null);
          }
        }

        // ================= el lecho: tierra apisonada, dos roderas y el lomo de pasto; se borra contra la pared
        const banda = nueva(), Pb = [], Cb = [];
        const D = [-7, -5.2, -3.6, -2.4, -1.25, -0.95, -0.55, -0.2, 0.2, 0.55, 0.95, 1.25, 2.4, 3.6, 5.2, 7];
        for (let u = -L; u <= 1.51; u += 1.5) {
          const fila = [], filc = [], borra = liso(-16, 1.5, u);
          for (const d of D) {
            const [uu, vv] = enU(u, d), ad = Math.abs(d), ru = ruido(uu, vv, 3, 33), enLecho = ad <= 2.4;
            fila.push(E(uu, vv, enLecho ? H0 + 0.04 + 0.03 * ru - (ad > 0.55 && ad < 1.25 ? 0.05 : 0) : campo(uu, vv).h + 0.02));
            let c;
            if (ad > 2.4) c = cTierra.clone().lerp(cPasto, liso(2.4, 6.5, ad)).lerp(tono(uu, vv), liso(3.6, 7, ad));
            else if (ad > 0.55 && ad < 1.25) c = cRodera.clone().lerp(cTierra, 0.15 * ru);
            else if (ad <= 0.2) c = cTierra.clone().lerp(cPasto, 0.45 + 0.2 * ru);
            else c = cTierra.clone().multiplyScalar(0.94 + 0.1 * ru);
            c.lerp(tono(uu, vv), borra * (enLecho ? 0.75 : 1));
            filc.push(c);
          }
          Pb.push(fila); Cb.push(filc);
        }
        lamina(banda, Pb, Cb);

        // ================= la vegetación del potrero y las lomas (nada alto en el camino ni en el claro)
        const veg = nueva(), selva = nueva(), pared = nueva();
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
        const cFuste = cTronco.clone().lerp(cSelva[0], 0.45).multiplyScalar(0.7);
        const arbol = (acc, u, v, h, alto, ancho, k, cols) => {   // fuste corto y copa ancha en grumos (no postes)
          const P = E(u, v, h), T = [P[0], P[1] + alto * 0.55 * M, P[2]];
          tubo(acc, [P[0], P[1] - 0.3 * M, P[2]], T, (0.18 + 0.02 * alto) * M, 7, cFuste, null);
          for (let j = 0; j < 6; j++) {
            const an = TAU * (j / 6 + hz(k, 111)), rr = j ? ancho * 0.45 : 0;
            gema(acc, [T[0] + Math.cos(an) * rr * M, T[1] + (j ? alto * 0.1 : alto * 0.26) * M, T[2] + Math.sin(an) * rr * M],
              ancho * 0.6 * M, alto * 0.22 * M, ancho * 0.55 * M, an, cols[(k + j) % cols.length].clone().multiplyScalar(0.86 + 0.24 * hz(k, 112 + j)));
          }
        };
        const palma = (acc, u, v, h, alto, k) => {
          const P = E(u, v, h), inc = 0.3 * (hz(k, 120) - 0.5), T = [P[0] + inc * alto * M, P[1] + alto * M, P[2]];
          tubo(acc, [P[0], P[1] - 0.2 * M, P[2]], T, 0.17 * M, 7, cTronco.clone().lerp(cPalma, 0.2), null);
          for (let j = 0; j < 8; j++) { const an = TAU * j / 8 + hz(k, 121), Lh = (2.4 + 0.6 * hz(k, 122 + j)) * Math.min(1, alto / 7);
            gema(acc, [T[0] + Math.cos(an) * Lh * 0.75 * M, T[1] - 0.35 * M, T[2] + Math.sin(an) * Lh * 0.75 * M], Lh * M, 0.12 * M, 0.42 * M, -an,
              cPalma.clone().multiplyScalar(0.85 + 0.25 * hz(k, 130 + j))); }
        };
        const libre = (u, v) => u > -24 && u < 1 && Math.abs(v) < 9.5;              // donde se detiene la recua
        for (let k = 0, n = 0; k < 900 && n < 46; k++) {                               // pinos en grupos en las lomas
          const u = U0 + 4 + (-30 - U0 - 4) * hz(k, 60), v = (hz(k, 61) < 0.5 ? -1 : 1) * (46 + 30 * hz(k, 65));
          if (lomaK(u, v) < 0.4 || ruido(u, v, 30, 62) < 0.45) continue;
          pino(u, v, campo(u, v).h, 9 + 7 * hz(k, 64), k); n++;
        }
        for (let k = 0, n = 0; k < 300 && n < 16; k++) {                               // árboles sueltos en el potrero lejano
          const u = U0 + 6 + (-40 - U0) * hz(k, 77), v = (hz(k, 78) < 0.5 ? -1 : 1) * (34 + 40 * hz(k, 79));
          arbol(veg, u, v, campo(u, v).h, 7 + 5 * hz(k, 80), 4.5 + 3 * hz(k, 81), k + 500, cSelva); n++;
        }
        for (let k = 0; k < 170; k++) {                                                // matas bajas del potrero y el claro
          const u = U0 + 4 + (uS(0) - U0 - 6) * hz(k, 74), v = -VW + 4 + (2 * VW - 8) * hz(k, 75);
          const q = campo(u, v), claro = 1 - liso(14, 30, Math.hypot((u + 12) * 0.7, v));
          if (Math.abs(q.d) < 4 || enSelva(u, v) || libre(u, v) || (claro > 0.5 && hz(k, 76) > 0.25)) continue;
          mata(veg, u, v, q.h, 0.5 + 0.8 * hz(k, 73), k + 300, cMata);
        }
        for (let k = 0; k < 26; k++) {                                                 // la maleza entra por la orilla izquierda del lecho
          const u = -15 + 14 * hz(k, 90), d = 3.6 + 2 * hz(k, 91), [uu, vv] = enU(u, d);
          mata(veg, uu, vv, campo(uu, vv).h, (0.35 + 0.5 * hz(k, 92)) * (0.6 + 0.6 * liso(-15, 0, u)), k + 700, cMaleza);
        }
        for (let k = 0; k < 18; k++) {                                                 // y por la derecha, más allá de las mulas
          const u = -15 + 14 * hz(k, 93), d = -(7.5 + 2.5 * hz(k, 94)), [uu, vv] = enU(u, d);
          mata(veg, uu, vv, campo(uu, vv).h, (0.4 + 0.6 * hz(k, 95)) * (0.6 + 0.6 * liso(-15, 0, u)), k + 760, cMaleza);
        }

        // ================= la pared: troncos caídos atravesados y la maleza que cierra el camino
        const NTR = clamp(p.troncos | 0, 2, 8);
        const cCorteza = cTronco.clone().lerp(cMaderaO, 0.45).multiplyScalar(oscuro ? 1.1 : 0.9);
        const cAstilla = cMadera.clone().lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 1.0 : 1.12);
        const cHojaSeca = lin(COL.tierra_media).lerp(cMata, 0.35).multiplyScalar(oscuro ? 1.0 : 0.85);
        const cRaiz = lin(COL.tierra_media).lerp(cCorte, 0.4).multiplyScalar(0.8);
        const tierraEn = (u, v) => campo(u, v).h;
        for (let i = 0; i < NTR; i++) {
          const capa = i < Math.max(2, Math.ceil(NTR * 0.6)) ? 0 : 1;
          const uc = 0.3 + 2.2 * hz(i, 200) + 1.3 * capa, vcn = (2 * hz(i, 201) - 1) * 2.4;
          const yaw = (2 * hz(i, 202) - 1) * 0.26, len = 7 + 5 * hz(i, 203), rad = 0.26 + 0.22 * hz(i, 204);
          const du = Math.sin(yaw), dv = Math.cos(yaw);
          const a = [uc - du * len / 2, vcn - dv * len / 2], b = [uc + du * len / 2, vcn + dv * len / 2];
          const alza = capa ? 0.45 + 0.5 * hz(i, 205) : 0;
          const ha = tierraEn(...a) + rad * 0.85 + alza, hb = tierraEn(...b) + rad * 0.85 + (capa ? 0.15 : 0);
          const A = E(a[0], a[1], ha), B = E(b[0], b[1], hb);
          tubo(pared, A, B, rad * M, 12, cCorteza.clone().multiplyScalar(0.88 + 0.22 * hz(i, 206)), cAstilla);
          for (let j = 0; j < 3; j++) {                                                // ramas rotas y su hojarasca seca
            const f = 0.2 + 0.28 * j + 0.1 * hz(i, 210 + j), P = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f];
            const an = TAU * hz(i, 213 + j), lr = (0.8 + 0.9 * hz(i, 216 + j)) * M;
            const Q = [P[0] + Math.cos(an) * lr * 0.6, P[1] + lr * (0.5 + 0.4 * hz(i, 219 + j)), P[2] + Math.sin(an) * lr * 0.6];
            tubo(pared, P, Q, rad * 0.28 * M, 6, cCorteza, cAstilla);
            if (hz(i, 222 + j) < 0.55) gema(pared, Q, 0.45 * M, 0.3 * M, 0.4 * M, an, cHojaSeca.clone().multiplyScalar(0.85 + 0.3 * hz(i, 225 + j)));
          }
          if (i === 0) {                                                               // el raigón: la raíz con su tierra
            const n = [(A[0] - B[0]), (A[1] - B[1]), (A[2] - B[2])], nl = Math.hypot(...n) || 1, ry = Math.atan2(n[2], n[0]);
            gema(pared, [A[0] + n[0] / nl * 0.2 * M, A[1] + 0.35 * M, A[2] + n[2] / nl * 0.2 * M], 0.35 * M, 1.5 * M, 1.6 * M, ry, cRaiz);
            const ex = n[0] / nl, ez = n[2] / nl, px = -ez, pz = ex;                   // a lo ancho del tronco, en el suelo
            for (let j = 0; j < 6; j++) {
              const an = TAU * j / 6 + 0.3, R = (1.1 + 0.5 * hz(i, 230 + j)) * M;
              tubo(pared, A, [A[0] + ex * 0.35 * M + Math.cos(an) * px * R, A[1] + 0.3 * M + Math.sin(an) * R * 0.9, A[2] + ez * 0.35 * M + Math.cos(an) * pz * R], 0.07 * M, 5, cCorteza, null);
            }
          }
        }
        for (let k = 0; k < 150; k++) {                                                // la maleza: cierra de orilla a orilla y crece hacia el monte
          const u = 1.8 + 8 * Math.pow(hz(k, 240), 0.85), v = (2 * hz(k, 241) - 1) * (11 + 0.6 * u);
          if (u > uS(v) + 3) continue;
          const s = 0.8 + 1.2 * hz(k, 242) + 0.11 * (u + 0.6);
          mata(pared, u, v, campo(u, v).h, s, k + 3000, cMaleza.clone().lerp(cSelva[k % 3], 0.35 * hz(k, 243)));
        }
        for (let k = 0; k < 5; k++) {                                                  // platanillos y palmas bajas en la maleza
          const u = 4 + 4 * hz(k, 250), v = (2 * hz(k, 251) - 1) * 9;
          palma(pared, u, v, campo(u, v).h, 3.5 + 2.5 * hz(k, 252), k + 3400);
        }
        // ================= la selva: árboles altos, emergentes y palmas desde su borde, con el sotobosque al frente
        const NS = Math.round(60 + 200 * SELVA);
        for (let k = 0, n = 0; k < NS * 4 && n < NS; k++) {
          const v = -VW + 3 + (2 * VW - 6) * hz(k, 140), u = uS(v) + 2 + (U1 - 3 - uS(v) - 2) * Math.pow(hz(k, 141), 0.8);
          if (u > U1 - 3) continue;
          const h = campo(u, v).h, tipo = hz(k, 142), borde = u - uS(v) < 7;
          if (tipo < 0.12 && !borde) arbol(selva, u, v, h, 25 + 6 * hz(k, 143), 13 + 4 * hz(k, 144), k + 1000, cSelva);
          else if (tipo < 0.36) palma(selva, u, v, h, 7 + 5 * hz(k, 143), k + 1000);
          else arbol(selva, u, v, h, (borde ? 9 : 14) + (borde ? 5 : 9) * hz(k, 143), 7 + 5 * hz(k, 144), k + 1000, cSelva);
          n++;
        }
        for (let k = 0; k < 60 + 120 * SELVA; k++) {
          const v = -VW + 2 + (2 * VW - 4) * hz(k, 150), u = uS(v) - 2 + 12 * hz(k, 151);
          if (u > U1 - 2 || Math.abs(v) < 12 && u < 9) continue;
          mata(selva, u, v, campo(u, v).h, 1.0 + 1.5 * hz(k, 152), k + 2000, cMaleza.clone().lerp(cSelva[0], 0.4));
        }

        poner(suelo, { desfase: 0 }, 2);
        poner(falda, { desfase: 0 }, 2);
        poner(banda, { desfase: 2 }, 2);
        poner(veg, {}, 3);
        poner(pared, {}, 3);
        poner(selva, {}, 3);

        // ================= la recua: carreta con su pareja en collera, mulas cargadas a su derecha, arrieros a pie
        const NMu = clamp(p.mulas | 0, 0, 6), CAR = p.carreta !== false;
        const nT = CAR ? Math.min(2, NMu) : 0, nP = NMu - nT;
        const uN = -3.2, vP = CAR ? -3.3 * EF : 0;            // la nariz de la cabeza; la fila de las cargadas
        const unidades = [];                                   // {g, an, ruedas, uF (final del origen), off, L}
        if (CAR) {
          const g = new THREE.Group(); g.rotation.order = "YXZ"; scene.add(g);
          g.add(malla0(geo("carreta", carreta)));
          const ruedas = [-1, 1].map((z) => { const w = malla0(geo("rueda", rueda), -3.05, 0.78, z * 1.02); g.add(w); return w; });
          unidades.push({ g, an: [], ruedas, uF: uN - (nT ? 0.4 : 0) * EF, off: 0, L: 4.7 * EF, carreta: true });
          for (let j = 0; j < nT; j++) {
            const Aa = animal(j + p.semilla, false, true); Aa.g.rotation.order = "YXZ"; scene.add(Aa.g);
            unidades.push({ g: Aa.g, an: [Aa], ruedas: [], uF: uN - 1.2 * EF, off: nT === 2 ? (j ? 0.5 : -0.5) * EF : 0, L: 2 * EF });
          }
        }
        const cargadas = [];
        for (let j = 0; j < nP; j++) {
          const Aa = animal(j + 2 + p.semilla, true, false); Aa.g.rotation.order = "YXZ"; scene.add(Aa.g);
          const q = { g: Aa.g, an: [Aa], ruedas: [], uF: uN - (CAR ? 0.6 + 1.2 : 1.2) * EF - j * 3.4 * EF, off: vP, L: 2 * EF };
          unidades.push(q); cargadas.push(q);
        }
        // el avance (seek puro): la cabeza llega en llegada_s, frenando en los últimos T1 s
        const LL = Math.max(0, p.llegada_s), T1 = Math.min(2.5, LL);
        const u0 = -L + clamp(p.desde, 0, 1) * (L - 3), VEL = LL > 0 ? clamp((uN - u0) / Math.max(0.5, LL - T1 / 2), 0.4, 2.2) : 0;
        const resta = (tau) => tau <= 0 || !VEL ? 0 : tau < T1 ? VEL * tau * tau / (2 * T1) : VEL * (tau - T1 / 2);
        const quieta = CAR && nT === 0;
        const atras = (t) => quieta ? 0 : resta(LL - t);
        const velEn = (t) => quieta || !VEL ? 0 : LL - t <= 0 ? 0 : VEL * Math.min(1, (LL - t) / Math.max(1e-3, T1));

        // los arrieros (sin rostro): 0 al frente, junto a la pareja; 1 junto a la primera cargada (la descarga);
        // 2 junto a la carreta; 3 detrás de la fila
        const camisas = [tonos.secundario.clone().multiplyScalar(0.8), tonos.muro.clone().multiplyScalar(0.95), tonos.arena.clone(), tonos.techo.clone().multiplyScalar(0.9)];
        const NA = clamp(p.arrieros | 0, 0, 4);
        const c0 = cargadas[0];
        const POS = [[uN - 0.4 * EF, 2.5 * EF], c0 ? [c0.uF - 0.1 * EF, vP - 1.33 * EF] : [uN - 7 * EF, -2.6 * EF],
          [uN - 8.4 * EF, 2.3 * EF], [uN - (3 + 3.4 * Math.max(nP, 2)) * EF, (CAR ? vP : 0) - 1.6 * EF]];
        const PER = 7;
        const DS = p.descarga_s !== null && p.descarga_s !== undefined && NA >= 2 && c0 ? Math.max(p.descarga_s, LL + 0.8) : null;
        const VS = p.vuelta_s !== null && p.vuelta_s !== undefined && NA >= 1 ? Math.max(p.vuelta_s, LL) : null;
        const idxA = []; for (let i = 0; i < NA; i++) if (!(i === 1 && DS !== null)) idxA.push(i);
        const flA = idxA.length ? ctx.flota("persona", idxA.length, { tamano: K * EF, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[idxA[i] % camisas.length] }) : null;
        const flD = DS !== null ? ctx.flota("persona", 1, { tamano: K * EF, lev: 0, orden: 6, semilla: (p.semilla + 5) % 991, color: () => camisas[1],
          pose: { nombre: "descargar", periodo: PER, fase: 0, alto: 1.3, alcance: 0.75, trecho: 0.9, pila: 3 }, pose_desde: DS }) : null;

        // las aves (de día) y las luces (de noche: el farol y las luciérnagas)
        const aves = dia || !noche ? [0, 1, 2].map((j) => { const m = malla0(geo("ave", ave)); m.rotation.order = "YXZ"; m.scale.setScalar(M * 1.6); scene.add(m);
          return { m, R: 16 + 10 * hz(j, 160), f: TAU * hz(j, 161), w: 0.22 + 0.06 * hz(j, 162), h: 32 + 7 * j, cu: 12 + SD * (0.25 + 0.3 * hz(j, 163)), cv: 30 * (hz(j, 164) - 0.5) }; }) : [];
        let gP = null, matP = null, aK = null, NF = 0;
        if (noche) {
          NF = 40;
          const pos = new Float32Array((NF + 1) * 3); aK = new Float32Array(NF + 1);
          for (let i = 0; i < NF; i++) {
            const v = (2 * hz(i, 170) - 1) * 50, u = Math.min(uS(v), 6) - 8 + 12 * hz(i, 171), P = E(u, v, campo(u, v).h + 0.6 + 2.2 * hz(i, 172));
            pos.set(P, (i + 1) * 3);
          }
          gP = new THREE.BufferGeometry(); gP.setAttribute("position", new THREE.BufferAttribute(pos, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
          matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: lin(COL.luces) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "attribute float aK; uniform float uPx, uTam; varying float vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK > 0.0 ? clamp((aK > 1.5 ? 2.2 : 0.5) * uTam * uPx / max(1e-3, -mv.z), 1.5, 26.0) : 0.0; }",
            fragmentShader: "uniform vec3 cA; varying float vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); float a = min(vK, 1.0) * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
          const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        }
        return { id: p.id, mats, M, EF, ux, uy, W2, E, base0, enU, alt, L, unidades, atras, velEn, LL: quieta ? 0 : LL, flA, flD, idxA, POS, DS, VS, PER,
          bulto0: c0 ? c0.an[0].bul : null, aves, gP, matP, aK, NF };
      });
    },
    en(t, lista, ctx) {
      const { THREE, clamp } = ctx;
      const v3 = new THREE.Vector3();
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.4 * kb;
        // un punto en u (m por el eje) y d de lado → escena, rumbo y altura; yaw gira el rumbo (positivo: a la izquierda)
        const enP = (u, d, yaw = 0) => {
          const [uu, vv, th] = s.enU(u, d), [x, y] = s.W2(uu, vv);
          const a = th + yaw, du = Math.cos(a), dv = Math.sin(a);
          return { x, y, dx: du * s.ux - dv * s.uy, dy: du * s.uy + dv * s.ux, h: s.base0 + s.alt(uu, vv) * s.M };
        };
        const at = s.atras(t), vel = s.velEn(t), quieto = 1 - Math.min(1, vel / 0.3);
        for (const q of s.unidades) {
          const u = q.uF - at, k = clamp((u + s.L + 2) / 4, 0, 1);
          q.g.visible = k > 0;
          if (!q.g.visible) continue;
          const A = enP(u, q.off), B = enP(u - q.L, q.off);
          q.g.position.set(A.x, A.h, -A.y);
          q.g.rotation.y = Math.atan2(A.dy, A.dx);
          q.g.rotation.z = Math.atan2(A.h - B.h, Math.hypot(A.x - B.x, A.y - B.y) || 1e-3);
          q.g.scale.setScalar(s.M * s.EF * k);
          for (const Aa of q.an) {
            const ph = Aa.fa, pisa = Math.floor(ctx.hash(Math.floor((t + ph) / Aa.pe), 303) * 4);
            Aa.patas.forEach((m, j) => {
              const anda = (vel > 0.05 ? 0.42 * Math.min(1, vel) : 0) * Math.sin(TAU * u / 1.7 + m.userData.f);
              const cambia = j === pisa ? 0.3 * Math.pow(Math.max(0, Math.sin(TAU * (t + ph) / Aa.pe)), 10) * quieto : 0;   // cambia de pata
              m.rotation.z = anda + cambia;
            });
            // la cabeza: cabecea al andar; quieta, la cargada baja a pastar y la de collera sacude la cabeza
            const ciclo = 0.5 + 0.5 * Math.sin(TAU * t / Aa.pe + ph);
            const baja = Aa.tiro ? 0.12 * s3((ciclo - 0.7) / 0.3) : 0.75 * s3((ciclo - 0.45) / 0.35);
            Aa.cab.rotation.z = 0.07 * Math.sin(TAU * u / 0.85) * (1 - quieto) - baja * quieto;
            Aa.cab.rotation.x = 0.1 * Math.sin(TAU * t / 3.1 + ph) * quieto;
            Aa.cl.rotation.x = 0.3 * Math.sin(TAU * t / 2.3 + ph) * (0.4 + 0.6 * quieto);
          }
          for (const w of q.ruedas) w.rotation.z = -u / 0.78;
          if (q.carreta && s.gP) {   // el farol de la carreta (de noche)
            q.g.updateMatrixWorld(true); v3.set(-1.2, 2.2, 0.82).applyMatrix4(q.g.matrixWorld);
            const P = s.gP.attributes.position; P.setXYZ(0, v3.x, v3.y, v3.z); P.needsUpdate = true;
            s.aK[0] = 2 * (0.92 + 0.08 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1));
          }
        }
        // el fardo de encima de la primera cargada: se va cuando el arriero lo toma
        if (s.bulto0) s.bulto0.visible = !(s.DS !== null && t >= s.DS + 0.1 * s.PER);
        // los arrieros: llegan y se detienen; uno se da vuelta, otro se arrima a la mula y la descarga
        const arriero = (i) => {
          const [uf, off] = s.POS[i];
          let u = uf - at, yaw = 0, vv = vel;
          if (i === 0 && s.VS !== null) {
            const f = s3((t - s.VS) / 1.3), w = clamp((t - s.VS - 1.3) / 2.2, 0, 1);
            yaw = Math.PI * f; u -= 1.4 * s.EF * s3(w);
            if (t > s.VS && t < s.VS + 1.3) vv = 0.4; else if (w > 0 && w < 1) vv = 0.7;
          }
          if (i === 1 && s.DS !== null) {
            const t0 = Math.min(s.DS - 1.0, s.LL + 0.2), f = s3((t - t0) / 0.9);
            yaw = 0.5 * Math.PI * f;
            if (t > t0 && t < t0 + 0.9) vv = 0.4;
          }
          const P = enP(u, off, yaw), k = clamp((u + s.L + 2) / 4, 0, 1);
          return { P, k, vv };
        };
        if (s.flA) {
          s.idxA.forEach((i, j) => { const { P, k, vv } = arriero(i); s.flA.poner(j, P.x, P.y, P.dx, P.dy, k, 0, vv, { z: P.h }); });
          s.flA.listo();
        }
        if (s.flD) { const { P, k, vv } = arriero(1); s.flD.poner(0, P.x, P.y, P.dx, P.dy, k, 0, vv, { z: P.h }); s.flD.listo(); }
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
