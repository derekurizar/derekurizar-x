// Pieza «patiocriaderos» (ficha: patiocriaderos.json; reglas: scripts/maqueta_tipos/patiocriaderos.py): el patio trasero
// GENÉRICO de una casa de barrio, leído a 6–40 m. Sin lugar real, sin rótulos, sin gente (los actores van aparte).
// Marco local (metros × `tamano`): u hacia `rumbo`, v a su izquierda, h sobre el suelo. El patio va de u −5.5 a 5.5 y de
// v −4 a 4; la casa queda a −u (su pared trasera da al patio, con puerta y ventana); muro de block a +v y a +u; el muro de
// −v va CORTADO bajo (tres hiladas) para ver adentro desde ese lado (azimut = rumbo, elevación 15–30°).
// - Bajo la galera de lámina (pegada a la casa, a +v): la pila (un depósito genérico con su lavadero y su tapa de tabla), los
//   toneles (1–3, genéricos, con su tapa recostada) y el cepillo recostado en la pila. Afuera: el tendedero con ropa que se
//   mece, las llantas viejas tiradas (1–5), los floreros con mata (0–6) junto a la pared de la casa, los botes (0–6) y dos
//   cubetas sueltas, un palo de pie en la esquina, monte al pie de los muros y las casas vecinas de lámina detrás.
// LAS FASES (la fase manda: si un evento —p. ej. el genérico `fase`— la escribió, vale lo escrito; si no, el parámetro):
//   «llover» (0–1): cae la lluvia mientras avanza y los recipientes al aire se llenan (cada uno a su paso) y salen charcos;
//   «secar»  (0–1): se secan UNO POR UNO (charcos, botes, cubetas, floreros, llantas, por semilla) y cada uno deja la marca
//                    oscura en la línea donde estuvo el agua;
//   «guardar» (0–1): el nivel del agua guardada en los toneles y la pila (no depende de la lluvia ni de secar: siguen llenos);
//   «tapar»  (0–1): las tapas suben de su sitio a los toneles, uno tras otro, y al final la tabla tapa la pila.
// Publica MAQ.PATIOCRIADEROS.piezas[id].estado (el último cuadro: fases y nivel de cada recipiente) y, desde su .py, los
// lugares pila, tonel, llanta, florero, botes, huevos-llanta (el borde interior de la primera llanta), tendedero, galera, patio.
// Seek puro (todo de t y de las fases; el azar es ctx.hash). Sin colores escritos; sin texto ni cifras en el 3D. De noche: la
// ventana y la puerta de la casa, el foco de la galera y las ventanas vecinas encendidas.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  // la traza (la misma en patiocriaderos.py)
  const PU = 5.5, PV = 4.0;                                          // medio largo y medio ancho del patio
  const GAL = { u0: -PU, u1: 0.45, v0: 1.0, v1: PV + 0.05 };         // la galera de lámina
  const PILA = { u0: -5.15, u1: -3.15, v0: 2.45, v1: 3.55, tq: -3.95, h: 0.85 };   // depósito u0..tq, lavadero tq..u1
  const TONEL = (i) => [-2.25 + 0.8 * i, 3.3], RT = 0.3, HT = 0.92;
  const LLANTAS = [[3.4, -2.2], [4.55, -1.2], [2.3, -1.25], [4.6, -3.15], [3.15, -3.35]];
  const FLOREROS = [[-5.0, -3.45], [-5.0, -2.9], [-5.0, -2.35], [-5.0, -0.45], [-5.0, 0.0], [-4.55, -3.45]];
  const BOTES = [[0.7, -3.45], [1.35, -3.6], [1.95, -3.35], [5.05, 0.6], [4.95, 1.3], [-0.55, -2.75]];
  const CUBETAS = [[-1.05, 0.25], [0.55, -0.45]];
  const CHARCOS = [[1.25, 0.75, 0.75], [-1.7, -1.0, 0.55], [2.75, -0.15, 0.45]];
  const TEND = [[-2.3, -3.2], [3.9, 2.35]];
  const cl01 = (x) => Math.min(1, Math.max(0, x));
  const liso = (a, b, x) => { const v = cl01((x - a) / ((b - a) || 1e-9)); return v * v * (3 - 2 * v); };

  MAQ.PATIOCRIADEROS = { PU, PV, GAL, PILA, TONEL, RT, HT, LLANTAS, FLOREROS, BOTES, CUBETAS, CHARCOS, TEND, piezas: {} };

  MAQ.PIEZAS.patiocriaderos = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, lin, COL, ES, scene, metros, hash, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo y la paleta)
      const cTierra = lin(COL.tierra_media).lerp(tonos.calle, 0.35).multiplyScalar(oscuro ? 0.9 : 0.74);
      const cTorta = tonos.pavimento.clone().lerp(tonos.muro, 0.35);
      const cAfuera = tonos.campo.clone().lerp(lin(COL.tierra_media), 0.35);
      const cBlock = tonos.muro.clone().lerp(tonos.asfalto, 0.3), cMortero = cBlock.clone().multiplyScalar(0.62);
      const cSolera = tonos.muro.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(1.05), cCorte = tonos.muro.clone().lerp(lin(COL.luz), 0.4);
      const cRepello = tonos.muro.clone().lerp(tonos.arena, 0.25), cZocalo = cRepello.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.8);
      const cLamina = tonos.pavimento.clone().lerp(tonos.techo, 0.25).lerp(tonos.muro, 0.2), cOxido = tonos.techo.clone().lerp(lin(COL.tierra_media), 0.4);
      const cMadera = tonos.techo.clone().lerp(tonos.linea, 0.45), cMetal = tonos.asfalto.clone().lerp(tonos.muro, 0.3);
      const cPila = tonos.pavimento.clone().lerp(tonos.muro, 0.5), cPilaIn = cPila.clone().multiplyScalar(0.55);
      const cTonel = lin(COL.mar).lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 1.35 : 1.0), cTonelIn = cTonel.clone().multiplyScalar(0.5);
      const cLlanta = tonos.asfalto.clone().lerp(tonos.linea, 0.6).multiplyScalar(0.55), cLlantaIn = cLlanta.clone().multiplyScalar(0.6);
      const cBarro = tonos.techo.clone().lerp(tonos.arena, 0.3), cBarroIn = cBarro.clone().multiplyScalar(0.5);
      const cCubeta = tonos.secundario.clone().lerp(tonos.muro, 0.35), cLata = tonos.pavimento.clone().lerp(tonos.linea, 0.25);
      const cPlastico = tonos.campo2.clone().lerp(tonos.muro, 0.45);
      const cHoja = tonos.verde.clone().lerp(tonos.campo2, 0.2).multiplyScalar(oscuro ? 1.25 : 0.85);
      const cFlor = tonos.secundario.clone().lerp(tonos.arena, 0.25);
      const cMarca = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.35);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cAgua = tonos.agua.clone().lerp(lin(COL.luz), 0.12), cLuz = lin(COL.luces), cLluvia = tonos.agua.clone().lerp(lin(COL.luz), 0.6);
      const ROPA = [tonos.secundario.clone(), tonos.muro.clone().lerp(lin(COL.luz), 0.3), lin(COL.mar).lerp(tonos.muro, 0.3), tonos.campo2.clone().lerp(tonos.arena, 0.3), tonos.techo.clone().lerp(tonos.arena, 0.4)];

      return piezas.map((p, np) => {
        const K = p.tamano || 1, M = metros(1) * K, r = (p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const base = ctx.suelo(p.x, p.y);
        const sem = (p.semilla || 1) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const P3 = (u, v, h) => { const [x, y] = W(u, v); return [x, base + h * M, -y]; };
        const dirW = (du, dv, dh) => [du * ux - dv * uy, dh, -(du * uy + dv * ux)];
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };

        // ---- geometría en el marco local: caras con la luz horneada (ref = hacia dónde es «afuera», en local)
        const cara = (acc, pts, col, ref) => {
          const q = pts.map((a) => P3(a[0], a[1], a[2]));
          if (q.length === 3) q.push(q[2]);
          const e1 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], e2 = [q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          const R = ref ? dirW(ref[0], ref[1], ref[2]) : null;
          if (R ? nx * R[0] + ny * R[1] + nz * R[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), b0 = acc.pos.length / 3;
          for (const v of q) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
        };
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, op = {}) => {
          const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
          const L = [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]];
          L.forEach(([[a, b], [c2, d]], i) => {
            const k = op.tonos ? op.tonos[i] : 1;
            cara(acc, [[a, b, h0], [c2, d, h0], [c2, d, h1], [a, b, h1]], col.clone().multiplyScalar(k), [(a + c2) / 2 - cu, (b + d) / 2 - cv, 0]);
          });
          if (!op.sinTope) cara(acc, [[u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1]], op.tope || col, [0, 0, 1]);
        };
        // un cilindro vertical (r0 abajo, r1 arriba); op.dentro: abierto (pared interior y fondo a op.fondo); op.tapa: cerrado
        const cil = (acc, u, v, h0, h1, r0, r1, seg, col, op = {}) => {
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
            const cc = col.clone().multiplyScalar(op.rayas ? 0.92 + 0.1 * (i % 2) : 1);
            cara(acc, [[u + r0 * c0, v + r0 * s0, h0], [u + r0 * c1, v + r0 * s1, h0], [u + r1 * c1, v + r1 * s1, h1], [u + r1 * c0, v + r1 * s0, h1]], cc, [Math.cos(am), Math.sin(am), 0]);
            if (op.dentro) {
              const g = op.grosor || 0.02, ri = r1 - g, rf = r0 - g, hf = h0 + (op.fondo || 0.02);
              cara(acc, [[u + rf * c0, v + rf * s0, hf], [u + rf * c1, v + rf * s1, hf], [u + ri * c1, v + ri * s1, h1], [u + ri * c0, v + ri * s0, h1]], op.dentro, [-Math.cos(am), -Math.sin(am), 0]);
              cara(acc, [[u + ri * c0, v + ri * s0, h1], [u + ri * c1, v + ri * s1, h1], [u + r1 * c1, v + r1 * s1, h1], [u + r1 * c0, v + r1 * s0, h1]], col.clone().multiplyScalar(1.12), [0, 0, 1]);
              cara(acc, [[u, v, hf], [u + rf * c0, v + rf * s0, hf], [u + rf * c1, v + rf * s1, hf]], op.dentro.clone().multiplyScalar(0.8), [0, 0, 1]);
            } else if (op.tapa !== false) cara(acc, [[u, v, h1], [u + r1 * c0, v + r1 * s0, h1], [u + r1 * c1, v + r1 * s1, h1]], op.tapa || col, [0, 0, 1]);
          }
        };
        const disco = (acc, u, v, h, rr, seg, col) => { for (let i = 0; i < seg; i++) { const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg; cara(acc, [[u, v, h], [u + rr * Math.cos(a0), v + rr * Math.sin(a0), h], [u + rr * Math.cos(a1), v + rr * Math.sin(a1), h]], col, [0, 0, 1]); } };
        const anillo = (acc, u, v, h, r0, r1, seg, col) => { for (let i = 0; i < seg; i++) { const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg; cara(acc, [[u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h], [u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h], [u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h], [u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h]], col, [0, 0, 1]); } };
        // un tubo entre dos puntos locales
        const tubo = (acc, A, B, r0, seg, col, r1) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[2]) < 0.9 ? [-a[1], a[0], 0] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]], rb = r1 === undefined ? r0 : r1;
          const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < seg; i++) { const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg; cara(acc, [S(A, o(t0, r0)), S(A, o(t1, r0)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1)); }
        };
        // la llanta tirada: un toro con la boca interior abierta (se ve la cavidad), y su cara de adentro oscura
        const B_ABRE0 = Math.PI / 2 + 0.55, B_ABRE1 = Math.PI - 0.22;
        const toro = (acc, u, v, R, rr, col, colIn) => {
          const nA = 22, nB = 12;
          for (const [rad, cc, sg] of [[rr, col, 1], [rr * 0.82, colIn, -1]]) for (let i = 0; i < nA; i++) for (let j = 0; j < nB; j++) {
            const a0 = TAU * i / nA, a1 = TAU * (i + 1) / nA, b0 = -Math.PI + TAU * j / nB, b1 = -Math.PI + TAU * (j + 1) / nB, bm = (b0 + b1) / 2, am = (a0 + a1) / 2;
            if (bm > B_ABRE0 && bm < B_ABRE1) continue;
            const pt = (a, b) => [u + (R + rad * Math.cos(b)) * Math.cos(a), v + (R + rad * Math.cos(b)) * Math.sin(a), rr + rad * Math.sin(b)];
            const k = sg > 0 ? (0.85 + 0.15 * Math.abs(Math.sin(bm))) * (j % 2 ? 0.94 : 1) : 1;
            cara(acc, [pt(a0, b0), pt(a1, b0), pt(a1, b1), pt(a0, b1)], cc.clone().multiplyScalar(k), [sg * Math.cos(bm) * Math.cos(am), sg * Math.cos(bm) * Math.sin(am), sg * Math.sin(bm)]);
          }
          // los labios de la boca (une la cara de afuera con la de adentro)
          for (const b of [B_ABRE0, B_ABRE1]) for (let i = 0; i < nA; i++) {
            const a0 = TAU * i / nA, a1 = TAU * (i + 1) / nA;
            const pt = (a, rad) => [u + (R + rad * Math.cos(b)) * Math.cos(a), v + (R + rad * Math.cos(b)) * Math.sin(a), rr + rad * Math.sin(b)];
            cara(acc, [pt(a0, rr), pt(a1, rr), pt(a1, rr * 0.82), pt(a0, rr * 0.82)], col.clone().multiplyScalar(1.1), [0, 0, 1]);
          }
        };
        const gema = (acc, tri, C, rx, ry, rz, rot, col, plana = 0) => {
          const P = P3(C[0], C[1], C[2]), cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
          for (let i = 0; i < tri.length; i += 9) {
            const v = [];
            for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * rx * M, y = tri[i + j + 1] * ry * M, z = tri[i + j + 2] * rz * M; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
            const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
            const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], n = Math.hypot(nx, ny, nz) || 1;
            cc.copy(col).multiplyScalar(plana + (1 - plana) * sombra(nx / n, Math.abs(ny / n), nz / n));
            const q = acc.pos.length / 3;
            for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        // la lámina acanalada: O (esquina), A (a lo largo de los canales, la caída) y B (a lo ancho), en local
        const lamina = (acc, O, A, B, col, kk) => {
          const LB = Math.hypot(...B), nB = Math.max(2, Math.round(LB / 0.17)), RH = 0.03;
          let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const nl = Math.hypot(...n) || 1; n = n.map((x) => x / nl); if (n[2] < 0) n = n.map((x) => -x);
          const pt = (a, b, up) => [0, 1, 2].map((j) => O[j] + A[j] * a + B[j] * b + n[j] * up);
          for (let j = 0; j < nB; j++) {
            const b0 = j / nB, bm = (j + 0.5) / nB, b1 = (j + 1) / nB, panel = Math.floor(j * LB / nB / 0.85);
            const tono = col.clone().lerp(cOxido, 0.35 * hz(panel + kk, 41) * hz(panel + kk, 42)).multiplyScalar(0.9 + 0.16 * hz(panel + kk, 40));
            cara(acc, [pt(0, b0, 0), pt(1, b0, 0), pt(1, bm, RH), pt(0, bm, RH)], tono, n);
            cara(acc, [pt(0, bm, RH), pt(1, bm, RH), pt(1, b1, 0), pt(0, b1, 0)], tono.clone().multiplyScalar(0.93), n);
          }
          cara(acc, [pt(0, 0, -0.01), pt(1, 0, -0.01), pt(1, 1, -0.01), pt(0, 1, -0.01)], col.clone().multiplyScalar(0.45), n.map((x) => -x));
        };
        // el muro de block: cara de mortero y los blocks (40 × 20) encima, con su tono; castillos y solera
        const muro = (acc, u0, v0, u1, v1, alto, gr, op = {}) => {
          const L = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / L, dv = (v1 - v0) / L, nu = -dv, nv = du;
          const Q = (s, o, h) => [u0 + du * s + nu * o, v0 + dv * s + nv * o, h];
          for (const sg of [1, -1]) {
            cara(acc, [Q(0, sg * gr / 2, 0), Q(L, sg * gr / 2, 0), Q(L, sg * gr / 2, alto), Q(0, sg * gr / 2, alto)], cMortero, [nu * sg, nv * sg, 0]);
            const nh = Math.round(alto / 0.2), ns = Math.ceil(L / 0.4) + 1;
            for (let c = 0; c < nh; c++) for (let s = 0; s < ns; s++) {
              const s0 = Math.max(0, s * 0.4 - (c % 2) * 0.2) + 0.006, s1 = Math.min(L, (s + 1) * 0.4 - (c % 2) * 0.2) - 0.006;
              if (s1 - s0 < 0.05) continue;
              const k = 0.88 + 0.16 * hz(c * 131 + s + (sg > 0 ? 0 : 7000) + (op.k || 0), 3);
              cara(acc, [Q(s0, sg * (gr / 2 + 0.004), c * 0.2 + 0.006), Q(s1, sg * (gr / 2 + 0.004), c * 0.2 + 0.006), Q(s1, sg * (gr / 2 + 0.004), c * 0.2 + 0.194), Q(s0, sg * (gr / 2 + 0.004), c * 0.2 + 0.194)], cBlock.clone().multiplyScalar(k), [nu * sg, nv * sg, 0]);
            }
          }
          for (const [s, sg2] of [[0, -1], [L, 1]]) cara(acc, [Q(s, -gr / 2, 0), Q(s, gr / 2, 0), Q(s, gr / 2, alto), Q(s, -gr / 2, alto)], cBlock, [du * sg2, dv * sg2, 0]);
          // la solera (o el canto cortado, claro)
          const sol = op.corte ? cCorte : cSolera, g2 = gr / 2 + (op.corte ? 0 : 0.02), ht = alto + (op.corte ? 0.005 : 0.08);
          cara(acc, [Q(0, -g2, ht), Q(L, -g2, ht), Q(L, g2, ht), Q(0, g2, ht)], sol, [0, 0, 1]);
          if (!op.corte) for (const sg of [1, -1]) cara(acc, [Q(0, sg * g2, alto), Q(L, sg * g2, alto), Q(L, sg * g2, ht), Q(0, sg * g2, ht)], sol.clone().multiplyScalar(0.9), [nu * sg, nv * sg, 0]);
          if (!op.corte) for (let s = 0; s <= L + 0.01; s += L / Math.max(1, Math.round(L / 2.8))) {
            const sc = clamp(s, 0.12, L - 0.12), a = Q(sc - 0.12, 0, 0), b = Q(sc + 0.12, 0, 0);
            const [cu0, cu1] = [Math.min(a[0], b[0]) - Math.abs(nu) * (gr / 2 + 0.015), Math.max(a[0], b[0]) + Math.abs(nu) * (gr / 2 + 0.015)];
            const [cv0, cv1] = [Math.min(a[1], b[1]) - Math.abs(nv) * (gr / 2 + 0.015), Math.max(a[1], b[1]) + Math.abs(nv) * (gr / 2 + 0.015)];
            caja(acc, cu0, cu1, cv0, cv1, 0, alto + 0.02, cRepello.clone().multiplyScalar(0.92));
          }
        };

        const suelo = malla.nueva(), A = malla.nueva(), techos = malla.nueva(), monte = malla.nueva(), focos = malla.nueva(), huecos = malla.nueva(), marcasAcc = [];
        const brillos = [];

        // ================= el suelo: el patio de tierra apisonada, la torta de cemento bajo la galera, afuera los patios vecinos
        {
          const G = 0.5, u0 = -22, u1 = 22, v0 = -16, v1 = 16, Nu = Math.round((u1 - u0) / G), Nv = Math.round((v1 - v0) / G), q0 = 0;
          const ruido = (x, y, cel, k) => {
            const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
            const vv = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k);
            return (vv(ix, iy) * (1 - sx) + vv(ix + 1, iy) * sx) * (1 - sy) + (vv(ix, iy + 1) * (1 - sx) + vv(ix + 1, iy + 1) * sx) * sy;
          };
          const c = new THREE.Color();
          for (let i = 0; i <= Nu; i++) for (let j = 0; j <= Nv; j++) {
            const u = u0 + i * G, v = v0 + j * G, n1 = ruido(u, v, 3, 1), n2 = ruido(u, v, 0.9, 2);
            const dentro = u > -PU - 0.05 && u < PU + 0.05 && v > -PV - 0.05 && v < PV + 0.05;
            if (dentro && u < GAL.u1 && v > GAL.v0 - 0.1) c.copy(cTorta).multiplyScalar(0.93 + 0.08 * n2);
            else if (dentro) c.copy(cTierra).multiplyScalar(0.86 + 0.2 * n1 + 0.08 * n2);
            else c.copy(cAfuera).lerp(cTierra, 0.4 * n1).multiplyScalar(0.84 + 0.16 * n2);
            const l = sombra(0, 1, 0), P = P3(u, v, 0.012);
            suelo.pos.push(...P); suelo.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) { const a = q0 + i * (Nv + 1) + j, b = a + 1, d = a + Nv + 1, e = d + 1; suelo.idx.push(a, d, b, b, d, e); }
        }

        // ================= los muros de block (atrás y al costado, completos; el de adelante, cortado bajo)
        muro(A, -PU, PV + 0.1, PU + 0.1, PV + 0.1, 2.2, 0.15, { k: 1 });
        muro(A, PU + 0.1, PV + 0.1, PU + 0.1, -PV - 0.1, 2.2, 0.15, { k: 2 });
        muro(A, PU + 0.1, -PV - 0.1, -PU, -PV - 0.1, 0.6, 0.15, { k: 3, corte: true });

        // ================= la casa (a −u): repello con zócalo, puerta y ventana al patio, techo de lámina a un agua
        const CU0 = -9.3, CU1 = -PU, CV = PV + 0.15, HC = 2.75;
        caja(A, CU0, CU1, -CV, CV, 0, HC, cRepello, { tonos: [0.95, 1, 0.97, 0.9] });
        caja(A, CU1 - 0.01, CU1 + 0.03, -CV, CV, 0, 0.45, cZocalo, { sinTope: true });
        // la puerta (−1.65..−0.75) y la ventana (bajo la galera)
        const dU = [1, 0, 0];
        cara(noche ? focos : huecos, [[CU1 + 0.035, -1.62, 0.02], [CU1 + 0.035, -0.78, 0.02], [CU1 + 0.035, -0.78, 2.02], [CU1 + 0.035, -1.62, 2.02]], noche ? cLuz.clone().multiplyScalar(0.62) : cMetal.clone().multiplyScalar(0.8), dU);
        if (!noche) for (let k = 0; k < 3; k++) cara(A, [[CU1 + 0.045, -1.55, 0.12 + k * 0.65], [CU1 + 0.045, -0.85, 0.12 + k * 0.65], [CU1 + 0.045, -0.85, 0.62 + k * 0.65], [CU1 + 0.045, -1.55, 0.62 + k * 0.65]], cMetal.clone().multiplyScalar(0.95), dU);
        caja(A, CU1, CU1 + 0.07, -1.72, -1.62, 0, 2.1, cMetal); caja(A, CU1, CU1 + 0.07, -0.78, -0.68, 0, 2.1, cMetal); caja(A, CU1, CU1 + 0.07, -1.72, -0.68, 2.02, 2.12, cMetal);
        caja(A, CU1, CU1 + 0.25, -1.75, -0.65, 0, 0.1, cTorta);                       // el escalón
        cara(noche ? focos : huecos, [[CU1 + 0.035, 1.45, 1.15], [CU1 + 0.035, 2.35, 1.15], [CU1 + 0.035, 2.35, 1.95], [CU1 + 0.035, 1.45, 1.95]], noche ? cLuz.clone().multiplyScalar(0.5) : cHueco, dU);
        for (let k = 0; k < 4; k++) caja(A, CU1 + 0.02, CU1 + 0.06, 1.5 + k * 0.27, 1.53 + k * 0.27, 1.15, 1.95, cMetal);   // los barrotes
        caja(A, CU1, CU1 + 0.08, 1.4, 2.4, 1.1, 1.15, cTorta);
        if (noche) { brillos.push({ P: P3(CU1 + 0.6, -1.2, 1.1), k: 1 }); brillos.push({ P: P3(CU1 + 0.4, 1.9, 1.5), k: 0.7 }); }
        lamina(techos, [CU1 + 0.25, -CV - 0.25, HC + 0.32], [CU0 - 0.35 - CU1 - 0.25, 0, -0.35], [0, 2 * CV + 0.5, 0], cLamina, 10);

        // ================= la galera: lámina sobre dos postes de tubo y su viga, pegada a la casa
        {
          const hA = 2.62, hB = 2.24;
          lamina(techos, [GAL.u0, GAL.v0, hA], [GAL.u1 - GAL.u0 + 0.2, 0, hB - hA], [0, GAL.v1 - GAL.v0, 0], cLamina.clone().multiplyScalar(1.04), 30);
          for (const v of [GAL.v0 + 0.12, GAL.v1 - 0.18]) tubo(A, [GAL.u1 - 0.05, v, 0], [GAL.u1 - 0.05, v, hB - 0.03], 0.045, 10, cMetal);
          tubo(A, [GAL.u1 - 0.05, GAL.v0 + 0.05, hB - 0.05], [GAL.u1 - 0.05, GAL.v1, hB - 0.05], 0.04, 8, cMetal);
          for (const u of [-3.6, -1.6]) tubo(A, [u, GAL.v0 + 0.05, hA + (hB - hA) * (u - GAL.u0) / (GAL.u1 - GAL.u0 + 0.2) - 0.06], [u, GAL.v1, hA + (hB - hA) * (u - GAL.u0) / (GAL.u1 - GAL.u0 + 0.2) - 0.06], 0.035, 6, cMadera);
          // el foco colgado de la galera
          const fu = -2.6, fv = 2.3, fh = hA + (hB - hA) * (fu - GAL.u0) / (GAL.u1 - GAL.u0 + 0.2);
          tubo(A, [fu, fv, fh - 0.05], [fu, fv, fh - 0.35], 0.008, 4, cMetal);
          gema(noche ? focos : A, oct, [fu, fv, fh - 0.42], 0.06, 0.08, 0.06, 0, noche ? cLuz.clone() : cTorta, 0.5);
          if (noche) brillos.push({ P: P3(fu, fv, fh - 0.45), k: 1.3 });
        }

        // ================= la pila: el depósito (paredes, fondo, borde) y el lavadero de canales; agua adentro; el cepillo
        {
          const { u0, u1, v0, v1, tq, h } = PILA, g = 0.09;
          caja(A, u0, tq, v0, v1, 0, h, cPila, { sinTope: true });
          // el borde del depósito y su interior
          cara(A, [[u0, v0, h], [tq, v0, h], [tq, v0 + g, h], [u0, v0 + g, h]], cPila.clone().multiplyScalar(1.12), [0, 0, 1]);
          cara(A, [[u0, v1 - g, h], [tq, v1 - g, h], [tq, v1, h], [u0, v1, h]], cPila.clone().multiplyScalar(1.12), [0, 0, 1]);
          cara(A, [[u0, v0, h], [u0 + g, v0, h], [u0 + g, v1, h], [u0, v1, h]], cPila.clone().multiplyScalar(1.12), [0, 0, 1]);
          cara(A, [[tq - g, v0, h], [tq, v0, h], [tq, v1, h], [tq - g, v1, h]], cPila.clone().multiplyScalar(1.12), [0, 0, 1]);
          caja(A, u0 + g, tq - g, v0 + g, v1 - g, 0.15, h, cPilaIn, { sinTope: true, tonos: [1, 1, 1, 1] });
          cara(A, [[u0 + g, v0 + g, 0.16], [tq - g, v0 + g, 0.16], [tq - g, v1 - g, 0.16], [u0 + g, v1 - g, 0.16]], cPilaIn.clone().multiplyScalar(0.85), [0, 0, 1]);
          // el lavadero: un bloque con la cara de arriba en declive y canales
          caja(A, tq, u1, v0, v1, 0, h - 0.1, cPila, { sinTope: true });
          const nc = 9;
          for (let k = 0; k < nc; k++) {
            const a = v0 + 0.06 + (v1 - v0 - 0.12) * k / nc, b = v0 + 0.06 + (v1 - v0 - 0.12) * (k + 1) / nc, m = (a + b) / 2;
            cara(A, [[tq, a, h - 0.02], [u1, a, h - 0.12], [u1, m, h - 0.1], [tq, m, h]], cPila.clone().multiplyScalar(1.05), [0, 0, 1]);
            cara(A, [[tq, m, h], [u1, m, h - 0.1], [u1, b, h - 0.12], [tq, b, h - 0.02]], cPila.clone().multiplyScalar(0.92), [0, 0, 1]);
          }
          cara(A, [[tq, v0, h - 0.12], [tq, v0, h], [tq, v0 + 0.06, h], [tq, v0 + 0.06, h - 0.12]], cPila, [0, -1, 0]);
          caja(A, u1 - 0.04, u1 + 0.02, v0, v1, h - 0.16, h - 0.04, cPila.clone().multiplyScalar(1.1));
          // el chorro: un tubo y su llave sobre la pila
          tubo(A, [u0 + 0.5, PV + 0.02, 1.25], [u0 + 0.5, v1 - 0.25, 1.25], 0.02, 8, cMetal);
          tubo(A, [u0 + 0.5, v1 - 0.25, 1.25], [u0 + 0.5, v1 - 0.25, 1.05], 0.02, 8, cMetal);
          // el cepillo recostado al lavadero (palo y cabeza con cerdas)
          const cb = [u1 + 0.25, v0 + 0.35, 0.04], ct = [u1 + 0.04, v0 + 0.55, 1.15];
          tubo(A, cb, ct, 0.018, 8, cMadera.clone().multiplyScalar(1.2));
          caja(A, cb[0] - 0.13, cb[0] + 0.13, cb[1] - 0.05, cb[1] + 0.05, 0.03, 0.09, cCubeta);
          caja(A, cb[0] - 0.12, cb[0] + 0.12, cb[1] - 0.045, cb[1] + 0.045, 0.0, 0.03, tonos.linea.clone().lerp(tonos.arena, 0.3));
        }

        // ================= los toneles (genéricos: un cilindro con aros), abiertos, con el agua guardada adentro
        const nT = clamp(p.toneles | 0, 1, 3);
        for (let i = 0; i < nT; i++) {
          const [u, v] = TONEL(i);
          cil(A, u, v, 0, HT, RT * 0.94, RT, 20, cTonel, { dentro: cTonelIn, fondo: 0.03, grosor: 0.02, rayas: true });
          for (const hh of [0.28, 0.62]) cil(A, u, v, hh, hh + 0.04, RT + 0.012, RT + 0.012, 20, cTonel.clone().multiplyScalar(0.8), { tapa: false });
        }

        // ================= las llantas, los floreros, los botes, las cubetas: cada recipiente con su agua y su marca
        const rec = [];
        const nL = clamp(p.llantas | 0, 1, 5), nF = clamp(p.floreros | 0, 0, 6), nB = clamp(p.botes | 0, 0, 6);
        const BASE_SECA = { charco: 0, bote: 0.14, cubeta: 0.28, florero: 0.36, llanta: 0.55 };
        const nuevo = (tipo, i, u, v, op) => {
          const o = clamp(BASE_SECA[tipo] + 0.22 * hz(i * 17 + tipo.length, 70), 0, 0.8);
          const a = 0.35 * hz(i * 13 + tipo.length, 71);
          const R = Object.assign({ tipo, i, u, v, o, a }, op); rec.push(R); return R;
        };
        for (let i = 0; i < nL; i++) {
          const [u, v] = LLANTAS[i], Rm = 0.27 * (0.92 + 0.16 * hz(i, 80)), rr = 0.11 * (0.92 + 0.14 * hz(i, 81));
          toro(A, u, v, Rm, rr, cLlanta.clone().multiplyScalar(0.9 + 0.2 * hz(i, 82)), cLlantaIn);
          nuevo("llanta", i, u, v, { forma: "anillo", r0: Rm - 0.55 * rr, r1: Rm + 0.62 * rr, hF: rr * 0.45, hM: rr * 1.05, marcaR: [Rm - rr * 0.99, rr * 1.16], Rm, rr });
        }
        for (let i = 0; i < nF; i++) {
          const [u, v] = FLOREROS[i], hh = 0.3 + 0.08 * hz(i, 90), r0 = 0.08, r1 = 0.12 + 0.02 * hz(i, 91);
          cil(A, u, v, 0, hh, r0, r1, 16, cBarro.clone().multiplyScalar(0.9 + 0.2 * hz(i, 92)), { dentro: cBarroIn, fondo: 0.04, grosor: 0.015 });
          // la mata: tallos y hojas a un lado (deja ver el agua), unas flores
          const ph = hz(i, 93) * TAU;
          for (let k = 0; k < 4; k++) {
            const a = ph + k * 1.4, du = Math.cos(a) * 0.05, dv = Math.sin(a) * 0.05, top = [u + du * 3.2, v + dv * 3.2, hh + 0.32 + 0.14 * hz(i * 5 + k, 94)];
            tubo(A, [u + du, v + dv, hh - 0.02], top, 0.007, 4, cHoja.clone().multiplyScalar(0.8));
            gema(monte, ico, top, 0.07, 0.04, 0.06, a, cHoja.clone().multiplyScalar(0.85 + 0.25 * hz(i * 5 + k, 95)), 0.2);
            if (k % 2 === 0) gema(monte, oct, [top[0], top[1], top[2] + 0.05], 0.035, 0.035, 0.035, a, cFlor, 0.4);
          }
          nuevo("florero", i, u, v, { forma: "disco", rr: r1 - 0.018, hF: 0.06, hM: hh - 0.03, marcaH: hh - 0.03, marcaR: r1 - 0.016 });
        }
        for (let i = 0; i < nB; i++) {
          const [u, v] = BOTES[i], lata = i % 2 === 0, rr = lata ? 0.055 : 0.085, hh = lata ? 0.13 : 0.2;
          cil(A, u, v, 0, hh, rr, rr * (lata ? 1 : 0.94), 14, lata ? cLata.clone().multiplyScalar(0.9 + 0.2 * hz(i, 96)) : cPlastico, { dentro: (lata ? cLata : cPlastico).clone().multiplyScalar(0.45), fondo: 0.02, grosor: 0.008 });
          nuevo("bote", i, u, v, { forma: "disco", rr: rr * 0.9, hF: 0.025, hM: hh - 0.015, marcaH: hh - 0.015, marcaR: rr * 0.92 });
        }
        CUBETAS.forEach(([u, v], i) => {
          cil(A, u, v, 0, 0.3, 0.12, 0.155, 16, cCubeta.clone().multiplyScalar(0.92 + 0.12 * i), { dentro: cCubeta.clone().multiplyScalar(0.5), fondo: 0.02, grosor: 0.012 });
          for (let k = 0; k < 6; k++) {                                       // el asa
            const a0 = Math.PI * k / 6, a1 = Math.PI * (k + 1) / 6, w = 0.16;
            tubo(A, [u + w * Math.cos(a0), v, 0.3 + 0.12 * Math.sin(a0)], [u + w * Math.cos(a1), v, 0.3 + 0.12 * Math.sin(a1)], 0.006, 4, cMetal);
          }
          nuevo("cubeta", i, u, v, { forma: "disco", rr: 0.14, hF: 0.025, hM: 0.27, marcaH: 0.27, marcaR: 0.142 });
        });
        CHARCOS.forEach(([u, v, rr], i) => nuevo("charco", i, u, v, { forma: "charco", rr, hF: 0.016, hM: 0.02 }));

        // el agua de cada recipiente (una malla propia que sube y baja) y su marca (la línea oscura donde estuvo el agua)
        const matAgua = malla.material({ desfase: 2 }), matMarca = malla.material({ desfase: 3 }); mats.push(matAgua, matMarca);
        const malla0 = (fn) => {
          const a = malla.nueva(); fn(a);
          const C = P3(0, 0, 0);
          let cx = 0, cz = 0; const n = a.pos.length / 3;
          for (let i = 0; i < n; i++) { cx += a.pos[3 * i]; cz += a.pos[3 * i + 2]; }
          cx /= n || 1; cz /= n || 1;
          for (let i = 0; i < n; i++) { a.pos[3 * i] -= cx; a.pos[3 * i + 1] -= C[1]; a.pos[3 * i + 2] -= cz; }
          return { a, cx, cz };
        };
        const ponerMalla = (m, mat, orden) => { const o = new THREE.Mesh(malla.geometria(m.a), mat); o.position.set(m.cx, base, m.cz); o.frustumCulled = false; o.renderOrder = orden; scene.add(o); return o; };
        for (const R of rec) {
          const tono = cAgua.clone().multiplyScalar(R.tipo === "charco" ? 0.85 : 0.95);
          let m;
          if (R.forma === "anillo") m = malla0((a) => anillo(a, R.u, R.v, 0, R.r0, R.r1, 22, tono));
          else if (R.forma === "charco") m = malla0((a) => {
            const seg = 18; for (let i = 0; i < seg; i++) {
              const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, f = (x) => R.rr * (0.78 + 0.3 * hz(R.i * 31 + Math.round(x * 100) % 18, 72));
              cara(a, [[R.u, R.v, 0], [R.u + f(i / seg) * Math.cos(a0), R.v + 0.75 * f(i / seg) * Math.sin(a0), 0], [R.u + f(((i + 1) % seg) / seg) * Math.cos(a1), R.v + 0.75 * f(((i + 1) % seg) / seg) * Math.sin(a1), 0]], tono, [0, 0, 1]);
            }
          });
          else m = malla0((a) => disco(a, R.u, R.v, 0, R.rr, 16, tono));
          R.mesh = ponerMalla(m, matAgua, 5); R.mesh.visible = false;
          if (R.tipo === "charco") continue;
          // la marca: manchitas oscuras en fila sobre la pared, en la línea del agua llena (no a escala: se lee como marca)
          const mk = malla0((a) => {
            const seg = R.forma === "anillo" ? 26 : 16;
            for (let i = 0; i < seg; i++) {
              if (hz(R.i * 53 + i + R.tipo.length * 7, 73) < 0.18) continue;
              const a0 = TAU * (i + 0.1) / seg, a1 = TAU * (i + 0.9) / seg, rr = R.forma === "anillo" ? R.marcaR[0] : R.marcaR, h0 = R.forma === "anillo" ? R.marcaR[1] : R.marcaH;
              const hb = 0.012 + 0.01 * hz(R.i * 59 + i, 74);
              cara(a, [[R.u + rr * Math.cos(a0), R.v + rr * Math.sin(a0), h0 - hb], [R.u + rr * Math.cos(a1), R.v + rr * Math.sin(a1), h0 - hb], [R.u + rr * Math.cos(a1), R.v + rr * Math.sin(a1), h0 + 0.008], [R.u + rr * Math.cos(a0), R.v + rr * Math.sin(a0), h0 + 0.008]], cMarca, [-Math.cos((a0 + a1) / 2), -Math.sin((a0 + a1) / 2), 0]);
            }
          });
          R.marca = ponerMalla(mk, matMarca, 5); R.marca.visible = false;
        }
        // el agua guardada: la de cada tonel y la del depósito de la pila
        const guardados = [];
        for (let i = 0; i < nT; i++) {
          const [u, v] = TONEL(i), m = malla0((a) => disco(a, u, v, 0, RT * 0.93 - 0.02, 20, cAgua));
          guardados.push({ mesh: ponerMalla(m, matAgua, 5), hF: 0.05, hM: HT - 0.08 });
        }
        {
          const { u0, v0, v1, tq } = PILA, g = 0.09, m = malla0((a) => cara(a, [[u0 + g, v0 + g, 0], [tq - g, v0 + g, 0], [tq - g, v1 - g, 0], [u0 + g, v1 - g, 0]], cAgua, [0, 0, 1]));
          guardados.push({ mesh: ponerMalla(m, matAgua, 5), hF: 0.18, hM: PILA.h - 0.07 });
        }

        // ================= las tapas: una por tonel (recostada a su frente) y la tabla de la pila (recostada a la casa)
        const tapas = [];
        const matTapa = malla.material({}); mats.push(matTapa);
        for (let i = 0; i < nT; i++) {
          const [u, v] = TONEL(i), a = malla.nueva(), rT = RT + 0.03;
          // armada horizontal y centrada en el origen local (u, v, 0): disco y su ceja
          cil(a, u, v, -0.015, 0.015, rT, rT, 20, cTonel.clone().multiplyScalar(0.85), { tapa: cTonel.clone().multiplyScalar(0.95) });
          caja(a, u - 0.08, u + 0.08, v - 0.03, v + 0.03, 0.015, 0.05, cTonel.clone().multiplyScalar(0.7));
          const m = { a, cx: 0, cz: 0 }, C = P3(u, v, 0);
          for (let k = 0; k < a.pos.length / 3; k++) { a.pos[3 * k] -= C[0]; a.pos[3 * k + 1] -= C[1]; a.pos[3 * k + 2] -= C[2]; }
          const o = new THREE.Mesh(malla.geometria(m.a), matTapa); o.frustumCulled = false; o.renderOrder = 5; scene.add(o);
          // de dónde a dónde: recostada al frente del tonel (−v), luego encima
          const d = dirW(0, -1, 0);
          tapas.push({ o, desde: P3(u, v - RT - 0.06, rT * 0.98), hasta: P3(u, v, HT + 0.017), eje: [d[2], 0, -d[0]], ang: 1.32 });
        }
        {
          const { u0, v0, v1, tq, h } = PILA, a = malla.nueva(), cu = (u0 + tq) / 2, cv = (v0 + v1) / 2, lu = (tq - u0) / 2 + 0.03, lv = (v1 - v0) / 2 + 0.03;
          caja(a, cu - lu, cu + lu, cv - lv, cv + lv, -0.02, 0.02, cMadera.clone().multiplyScalar(1.15), { tope: cMadera.clone().multiplyScalar(1.25) });
          for (const s of [-0.3, 0.3]) caja(a, cu - lu + 0.04, cu + lu - 0.04, cv + s - 0.03, cv + s + 0.03, 0.02, 0.05, cMadera);
          const C = P3(cu, cv, 0);
          for (let k = 0; k < a.pos.length / 3; k++) { a.pos[3 * k] -= C[0]; a.pos[3 * k + 1] -= C[1]; a.pos[3 * k + 2] -= C[2]; }
          const o = new THREE.Mesh(malla.geometria(a), matTapa); o.frustumCulled = false; o.renderOrder = 5; scene.add(o);
          const d = dirW(1, 0, 0);       // recostada a la pared de la casa: se inclina hacia −u (la pared)
          tapas.push({ o, desde: P3(CU1 + 0.25, 0.8, lu * 0.97), hasta: P3(cu, cv, h + 0.022), eje: [d[2], 0, -d[0]], ang: 1.36, pila: true });
        }

        // ================= el tendedero: dos postes, el alambre y la ropa (cada prenda se mece)
        const ropa = [];
        if (p.tendedero !== false) {
          const [a, b] = TEND, hW = 1.95;
          for (const [u, v] of [a, b]) { tubo(A, [u, v, 0], [u, v, hW + 0.1], 0.04, 10, cMadera); tubo(A, [u - 0.18, v, hW], [u + 0.18, v, hW], 0.02, 6, cMadera); }
          tubo(A, [a[0], a[1], hW], [b[0], b[1], hW], 0.007, 4, cMetal);
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]), du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L, nu = -dv, nv = du;
          let s = 0.9, k = 0;
          while (s < L - 0.8 && k < 8) {
            const w = 0.38 + 0.4 * hz(k, 60), hh = 0.45 + 0.4 * hz(k, 61), sc = s + w / 2, cu = a[0] + du * sc, cv = a[1] + dv * sc, sag = 0.04 * Math.sin(Math.PI * sc / L);
            const acc = malla.nueva(), col = ROPA[Math.floor(hz(k, 62) * ROPA.length) % ROPA.length].clone().multiplyScalar(0.85 + 0.2 * hz(k, 63));
            const Q = (x, z, o) => [cu + du * x + nu * o, cv + dv * x + nv * o, hW - sag - z];
            // la prenda en dos paños (un pliegue al medio) y su doblez sobre el alambre
            cara(acc, [Q(-w / 2, 0, 0), Q(0, 0, 0.03), Q(0, hh, 0.03), Q(-w / 2, hh * (0.95 + 0.08 * hz(k, 64)), 0)], col, [nu, nv, 0]);
            cara(acc, [Q(0, 0, 0.03), Q(w / 2, 0, 0), Q(w / 2, hh * (0.95 + 0.08 * hz(k, 65)), 0), Q(0, hh, 0.03)], col.clone().multiplyScalar(0.9), [nu, nv, 0]);
            cara(acc, [Q(-w / 2, -0.005, -0.01), Q(w / 2, -0.005, -0.01), Q(w / 2, 0.12, -0.012), Q(-w / 2, 0.12, -0.012)], col.clone().multiplyScalar(0.8), [-nu, -nv, 0]);
            const C = P3(cu, cv, hW - sag);
            for (let q = 0; q < acc.pos.length / 3; q++) { acc.pos[3 * q] -= C[0]; acc.pos[3 * q + 1] -= C[1]; acc.pos[3 * q + 2] -= C[2]; }
            const mat = malla.material({}); mats.push(mat);
            const o = new THREE.Mesh(malla.geometria(acc), mat); o.position.set(C[0], C[1], C[2]); o.frustumCulled = false; o.renderOrder = 4; scene.add(o);
            const ej = dirW(du, dv, 0), el = Math.hypot(...ej) || 1;
            ropa.push({ o, eje: new THREE.Vector3(ej[0] / el, 0, ej[2] / el), f: hz(k, 66) * TAU, amp: 0.1 + 0.08 * hz(k, 67) });
            s += w + 0.25 + 0.3 * hz(k, 68); k++;
          }
        }

        // ================= el árbol de la esquina, el monte al pie de los muros y los patios vecinos
        {
          const au = 4.55, av = 3.15, Ht = 3.4;
          tubo(A, [au, av, 0], [au + 0.1, av - 0.05, Ht], 0.13, 10, cMadera.clone().multiplyScalar(0.9), 0.07);
          for (let b = 0; b < 4; b++) {
            const a = hz(b, 50) * TAU, A0 = [au + 0.08, av, Ht * (0.6 + 0.1 * b)], B0 = [A0[0] + Math.cos(a) * 1.0, A0[1] + Math.sin(a) * 0.8, A0[2] + 0.7];
            tubo(A, A0, B0, 0.05, 6, cMadera, 0.025);
            gema(monte, ico, B0, 0.85, 0.6, 0.8, hz(b, 51) * 3, cHoja.clone().multiplyScalar(0.85 + 0.2 * hz(b, 52)), 0.15);
          }
          gema(monte, ico, [au, av, Ht + 0.4], 1.2, 0.85, 1.1, 0.4, cHoja.clone().multiplyScalar(0.95), 0.15);
        }
        for (let i = 0; i < 46; i++) {
          // a lo largo de los muros (por dentro y por fuera), fuera de donde hay cosas
          const lado = i % 3, s = hz(i, 54), fuera = hz(i, 55) < 0.45;
          let u, v;
          if (lado === 0) { u = -PU + 2 * PU * s; v = PV + (fuera ? 0.45 : -0.25); if (!fuera && u < GAL.u1 + 0.3) continue; }
          else if (lado === 1) { u = PU + (fuera ? 0.45 : -0.25); v = -PV + 2 * PV * s; if (!fuera && (Math.abs(v - 0.95) < 0.6 || v < -0.6)) continue; }
          else { u = -PU + 2 * PU * s; v = -PV + (fuera ? -0.45 : 0.25); if (!fuera && u > 0.3) continue; }
          const k = 0.5 + 0.7 * hz(i, 56);
          gema(monte, ico, [u, v, 0.12 * k], 0.28 * k, 0.2 * k, 0.24 * k, hz(i, 57) * 3, cHoja.clone().lerp(tonos.campo, 0.3).multiplyScalar(0.8 + 0.3 * hz(i, 58)), 0.2);
        }
        // las casas vecinas: cajas de block/repello con lámina a un agua y una ventana (de noche, encendida)
        const VEC = [[-1.5, 8.6, 5.2, 4.6, 2.6], [5.2, 8.4, 4.4, 4.2, 2.9], [9.6, 1.6, 4.0, 6.0, 2.5], [9.4, -5.2, 4.2, 4.6, 2.7], [-7.2, 8.8, 4.0, 4.8, 2.8], [-12.2, -0.3, 4.6, 7.6, 2.7]];
        VEC.forEach(([u, v, lu, lv, hh], i) => {
          const col = (i % 2 ? cRepello : cBlock).clone().multiplyScalar(0.88 + 0.14 * hz(i, 59));
          caja(A, u - lu / 2, u + lu / 2, v - lv / 2, v + lv / 2, 0, hh, col, { tonos: [0.95, 1, 0.97, 0.9] });
          const lean = hz(i, 60) < 0.5;
          lamina(techos, lean ? [u - lu / 2 - 0.2, v - lv / 2 - 0.2, hh + 0.35] : [u + lu / 2 + 0.2, v - lv / 2 - 0.2, hh + 0.35], [lean ? lu + 0.4 : -lu - 0.4, 0, -0.32], [0, lv + 0.4, 0], cLamina.clone().multiplyScalar(0.92 + 0.12 * hz(i, 61)), 60 + i * 7);
          // una ventana en la cara que mira al patio
          const fu = u < -PU ? u + lu / 2 + 0.02 : u > PU ? u - lu / 2 - 0.02 : null, fv = fu === null ? (v > 0 ? v - lv / 2 - 0.02 : v + lv / 2 + 0.02) : null;
          const enc = noche && hz(i, 62) < 0.7, colV = enc ? cLuz.clone().multiplyScalar(0.5) : cHueco, accV = enc ? focos : huecos;
          if (fu !== null) cara(accV, [[fu, v - 0.5, 1.1], [fu, v + 0.5, 1.1], [fu, v + 0.5, 1.8], [fu, v - 0.5, 1.8]], colV, [u < 0 ? 1 : -1, 0, 0]);
          else cara(accV, [[u - 0.55, fv, 1.1], [u + 0.55, fv, 1.1], [u + 0.55, fv, 1.8], [u - 0.55, fv, 1.8]], colV, [0, v > 0 ? -1 : 1, 0]);
        });
        // el poste de luz detrás del muro y su cable a la casa
        {
          const pu = -3.6, pv = PV + 1.0;
          tubo(A, [pu, pv, 0], [pu, pv, 6.2], 0.1, 10, cRepello.clone().multiplyScalar(0.85), 0.08);
          tubo(A, [pu - 0.5, pv, 5.8], [pu + 0.5, pv, 5.8], 0.04, 6, cMadera);
          const C0 = [pu, pv, 5.6], C1 = [CU1 - 0.3, PV - 0.3, HC + 0.25];
          for (let k = 0; k < 8; k++) {
            const f0 = k / 8, f1 = (k + 1) / 8, sg = (f) => 0.5 * Math.sin(Math.PI * f);
            const P0 = [0, 1, 2].map((j) => C0[j] + (C1[j] - C0[j]) * f0), P1 = [0, 1, 2].map((j) => C0[j] + (C1[j] - C0[j]) * f1);
            P0[2] -= sg(f0); P1[2] -= sg(f1);
            tubo(A, P0, P1, 0.008, 4, tonos.linea.clone());
          }
        }

        // ================= las mallas fijas
        const matSuelo = poner(suelo, { desfase: 1, textura: 0.6 }, 2);
        poner(A, {}, 3); poner(techos, {}, 3); poner(monte, {}, 3); poner(huecos, { desfase: 2 }, 4);
        if (focos.idx.length) { malla.marcarLuz(focos, 0, 1); const mf = poner(focos, { desfase: 3, luz: true }, 4); if (mf) { mf.uniforms.uBrillo.value = 1.5; malla.encender(mf, 1); } }

        // ================= la lluvia: rayas que caen (solo mientras avanza «llover»), fuera de los techos
        const uT = { value: 0 }, uK = { value: 0 }, uPx = { value: 1 };
        let lluvia = null;
        {
          const N = 900, pos = [], aF = [];
          let k = 0, tries = 0;
          while (k < N && tries < N * 3) {
            tries++;
            const u = -11 + 22 * hz(tries, 120), v = -9 + 18 * hz(tries, 121);
            if (u < -PU + 0.1 && u > CU0 - 0.6) continue;                          // la casa
            if (u < GAL.u1 + 0.2 && u > GAL.u0 && v > GAL.v0 - 0.1 && v < GAL.v1 + 0.1) continue;   // la galera
            const P = P3(u, v, 0), sd = hz(tries, 122);
            pos.push(P[0], P[1], P[2], P[0], P[1], P[2]); aF.push(sd, 0, sd, 1);
            k++;
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(aF), 2));
          const [wx, , wz] = dirW(0.12, -0.05, 0);
          const mL = new THREE.ShaderMaterial({ uniforms: { uT, uK, uAlto: { value: 6.5 * M }, uLen: { value: 0.42 * M }, uW: { value: new THREE.Vector2(wx * M, wz * M) }, cA: { value: cLluvia.clone() } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uT, uAlto, uLen; uniform vec2 uW; attribute vec2 aF; varying float vA; void main(){ float ph = fract(uT * 1.15 + aF.x * 17.31); vec3 p = position; float d = (1.0 - ph) * uAlto + aF.y * uLen; p.y += d; p.xz += uW * d; vA = smoothstep(0.0, 0.06, ph) * (0.55 + 0.45 * aF.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: SRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float a = uK * vA * 0.6; if (a < 0.003) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          lluvia = new THREE.LineSegments(g, mL); lluvia.frustumCulled = false; lluvia.renderOrder = 9; lluvia.visible = false; scene.add(lluvia);
        }
        // el resplandor de las luces de noche (tiembla apenas)
        let mBr = null;
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length * 2);
          brillos.forEach((b, i) => { pos.set(b.P, i * 3); fa[2 * i] = hz(i, 140); fa[2 * i + 1] = b.k; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          mBr = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute vec2 aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * aF.y * uPx / max(1e-3, -mv.z), 1.5, 60.0); vA = 0.85 + 0.08 * sin(uT * 5.3 + aF.x * 40.0) + 0.05 * sin(uT * 2.1 + aF.x * 17.0); }",
            fragmentShader: SRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.45 * vA * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mBr); m.frustumCulled = false; m.renderOrder = 10; scene.add(m);
        }

        const pub = { id: p.id, estado: null };
        MAQ.PATIOCRIADEROS.piezas[p.id] = pub;
        return { id: p.id, p, M, base, mats, matSuelo, matAgua, rec, guardados, tapas, ropa, lluvia, uT, uK, uPx, pub, nT };
      });
    },
    en(t, lista, ctx) {
      const { clamp, THREE } = ctx;
      const q = new THREE.Quaternion(), ax = new THREE.Vector3();
      for (const s of lista) {
        const p = s.p, b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        // la fase manda: escrita por un evento en este cuadro vale lo escrito; si no, el parámetro
        const lee = (n, par) => (ctx.faseEscrita && ctx.faseEscrita(s.id, n) ? clamp(ctx.fase(s.id, n), 0, 1) : clamp(par == null ? 0 : par, 0, 1));
        const ll = lee("llover", p.llover), se = lee("secar", p.secar), gu = lee("guardar", p.guardar == null ? 1 : p.guardar), ta = lee("tapar", p.tapar);
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.18 * kb;
        // el suelo mojado se oscurece; el agua brilla y tiembla
        const moj = ll * (1 - liso(0.05, 0.6, se));
        s.matSuelo.uniforms.uBrillo.value = (1 - 0.2 * moj) * (1 + 0.12 * kb);
        s.matAgua.uniforms.uBrillo.value = (1 + 0.1 * Math.sin(t * 1.9) + 0.05 * Math.sin(t * 4.7)) * (1 + 0.25 * kb);
        // la lluvia: mientras avanza «llover» (ni antes ni ya terminada)
        const rk = liso(0, 0.05, ll) * (1 - liso(0.93, 1, ll));
        s.uK.value = rk; s.lluvia.visible = rk > 0.004;
        // cada recipiente al aire: se llena con la lluvia (a su paso) y se seca a su turno, dejando la marca
        const est = [];
        for (const R of s.rec) {
          const fill = liso(R.a, R.a + 0.6, ll), seco = liso(R.o, R.o + 0.17, se), nivel = fill * (1 - seco);
          if (R.forma === "charco") {
            const k = Math.max(0.001, nivel);
            R.mesh.visible = nivel > 0.02; R.mesh.scale.set(k, 1, k); R.mesh.position.y = s.base + R.hM * s.M;
          } else {
            R.mesh.visible = nivel > 0.02; R.mesh.position.y = s.base + (R.hF + nivel * (R.hM - R.hF)) * s.M;
            if (R.marca) R.marca.visible = fill > 0.3 && seco > 0.5;
          }
          est.push({ tipo: R.tipo, i: R.i, nivel: +nivel.toFixed(3), marca: !!(R.marca && R.marca.visible) });
        }
        // el agua guardada (toneles y pila): solo la fase «guardar»; ni la lluvia ni secar la tocan
        for (const G of s.guardados) { G.mesh.visible = gu > 0.02; G.mesh.position.y = s.base + (G.hF + gu * (G.hM - G.hF)) * s.M; }
        // las tapas: una tras otra (los toneles y al final la pila)
        const nTap = s.tapas.length;
        s.tapas.forEach((T, i) => {
          const a0 = nTap > 1 ? 0.72 * i / (nTap - 1) : 0, f = liso(a0, a0 + 0.28, ta);
          const y = T.desde[1] + (T.hasta[1] - T.desde[1]) * f + 0.35 * s.M * Math.sin(Math.PI * f);
          T.o.position.set(T.desde[0] + (T.hasta[0] - T.desde[0]) * f, y, T.desde[2] + (T.hasta[2] - T.desde[2]) * f);
          ax.set(T.eje[0], 0, T.eje[2]).normalize(); q.setFromAxisAngle(ax, T.ang * (1 - f)); T.o.quaternion.copy(q);
        });
        // la ropa se mece en el alambre
        for (const R of s.ropa) { q.setFromAxisAngle(R.eje, R.amp * Math.sin(1.25 * t + R.f) + 0.04 * Math.sin(3.1 * t + 2 * R.f)); R.o.quaternion.copy(q); }
        s.pub.estado = { t, llover: ll, secar: se, guardar: gu, tapar: ta, recipientes: est };
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
