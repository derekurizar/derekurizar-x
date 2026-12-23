// Pieza «parquemall» (ficha: parquemall.json; reglas: scripts/maqueta_tipos/parquemall.py): el ESCENARIO de cerca del parque
// al aire libre de un centro comercial, GENÉRICO (la composición no está confirmada: no afirma dónde queda cada cosa), en
// METROS × `tamano`, centrado en `lugar` y orientado por `rumbo` (u: hacia el rumbo; v: a su izquierda, hacia la fachada).
// - El LOTE (104 × 64 m) de césped con senderos: un lazo que lo recorre, el eje del acceso al centro, un paseo al pie de la
//   fachada; árboles de varias alturas, arbustos, bancas y faroles.
// - Al centro, la FUENTE: pila redonda con borde de piedra y chorros (anillo, anillo chico y el del centro) que BAILAN: suben y
//   bajan por turnos (ola, pares y nones, todos juntos); la fase «bailar» (0–1) manda; sin evento, el parámetro `bailar`.
//   Forma, luz y color de la fuente: genéricos.
// - Adelante a la derecha, los JUEGOS INFANTILES (genéricos): piso blando, torre con resbaladero y escalera, columpios que se
//   mecen, sube y baja, carrusel que gira, arenero; niños jugando y adultos mirando.
// - Adelante a la izquierda, el PET PARK cercado (malla con zócalo de madera, puerta doble abierta hacia dentro y el sendero que
//   entra por ella), piso de gravilla con un pasto sintético de otro tono, bebedero, bancas y la pista de agilidad (aro, rampa,
//   postes de zigzag, salto, troncos); perros que trotan, comen o se echan y sus dueñas y dueños; otros pasean por el lazo.
// - A los lados, los FIRE PITS: cazo de piedra con su fuego, bancas alrededor y gente sentada.
// - Al pie de la fachada, las TERRAZAS de cuatro restaurantes sin marcas (duela, mesas, sillas, sombrillas, comensales).
// - Detrás, la FACHADA DE VIDRIO (genérica): planta con vidrieras y un acceso de doble altura, muro cortina con montantes y
//   franjas por nivel, pretil y tragaluces en el techo.
// - De noche (ES.noche): vidrieras y algunos tramos del muro cortina con luz cálida genérica, faroles, guirnaldas sobre las
//   terrazas y el fuego de los fire pits.
// Publica MAQ.PARQUEMALL (constantes, chorro(j, t, b) y piezas[id].estado() → {bailar}). Seek puro: todo es función de t.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni marcas.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const md = (a, n) => ((a % n) + n) % n;
  // ---- las medidas del lugar (metros)
  const D = { u0: -52, u1: 52, v0: -34, v1: 30 };              // el lote (la fachada en v = 30)
  const HB = 23, VB = 50;                                      // el edificio: alto y fondo
  const FUENTE = [0, 2, 6.5], PLZ = 14;                         // centro y radio de la pila; radio de la plaza
  const JUEGOS = [22, 44, -27, -7], PET = [-46, -24, -27, -5];
  const FIRE = [[-36, 8], [36, 8]];
  const TER = [[-48, -12], [12, 48]], TV = [21.2, 28.6];        // terrazas (u) y su fondo (v)
  const PASEO = [12.6, 19.6];                                  // el paseo al pie de las terrazas (v)
  const LAZO = [[0, -28], [-11, -26], [-18, -17], [-20, -4], [-28, 1], [-40, 0], [-48, 6], [-45, 14.5], [-30, 16.5], [-14, 16.5],
    [0, 16.5], [14, 16.5], [30, 16.5], [45, 14.5], [48, 6], [40, 0], [28, 1], [20, -4], [18, -17], [11, -26], [0, -28]];
  // los chorros: 16 del anillo (r 4.3), 6 del anillo chico (r 2.0) y el del centro
  const NR = 16, NI = 6, NJ = NR + NI + 1;
  const HJ = (j) => (j < NR ? 4.2 : j < NR + NI ? 2.8 : 6.4);
  // cuánto sube el chorro j (0–1) en t con el baile b (0 = burbujea; 1 = baila completo): tres figuras que se turnan cada 9 s
  const chorro = (j, t, b) => {
    const anillo = j < NR, cen = j === NJ - 1, a = anillo ? TAU * j / NR : TAU * (j - NR) / NI;
    const ola = 0.5 + 0.5 * Math.sin(t * 2.3 - a * 2);
    const par = 0.5 + 0.5 * Math.sin(t * 3.0 + ((anillo ? j : j - NR) % 2) * Math.PI);
    const todos = Math.pow(0.5 + 0.5 * Math.sin(t * 1.5 + (anillo ? 0 : 1.2)), 1.6);
    const fz = md(t / 9, 3), w = (k) => Math.max(0, 1 - Math.min(Math.abs(fz - k), Math.abs(fz - k - 3), Math.abs(fz - k + 3)));
    let v = (ola * w(0) + par * w(1) + todos * w(2)) / Math.max(1e-3, w(0) + w(1) + w(2));
    if (cen) v = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.1), 2);
    return 0.07 + (0.12 + 0.81 * v - 0.07) * b;
  };
  const columpio = (i, t) => 0.55 * Math.sin(TAU * t / (2.7 + 0.25 * i) + 1.9 * i);
  const subeybaja = (t) => 0.2 * Math.sin(TAU * t / 3.4);
  MAQ.PARQUEMALL = { D, HB, FUENTE, PLZ, JUEGOS, PET, PUERTA: [-35, -5], SENDERO_PET: [[-9, -2], [-20, -4], [-28, 1], [-35, 0.4], [-35, -5], [-35, -11]], FIRE, TER, LAZO, NJ, HJ, chorro, piezas: {} };

  // el lazo: longitudes acumuladas y dónde va en s
  const LZ = (() => { const S = [0]; for (let i = 1; i < LAZO.length; i++) S.push(S[i - 1] + Math.hypot(LAZO[i][0] - LAZO[i - 1][0], LAZO[i][1] - LAZO[i - 1][1])); return S; })();
  const LTOT = LZ[LZ.length - 1];
  const enLazo = (s) => {
    const q = md(s, LTOT); let i = 1;
    while (i < LZ.length - 1 && LZ[i] < q) i++;
    const A = LAZO[i - 1], B = LAZO[i], L = LZ[i] - LZ[i - 1] || 1, f = (q - LZ[i - 1]) / L;
    return { u: A[0] + (B[0] - A[0]) * f, v: A[1] + (B[1] - A[1]) * f, du: (B[0] - A[0]) / L, dv: (B[1] - A[1]) / L };
  };
  const distSeg = (u, v, A, B) => { const dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy || 1, q = Math.max(0, Math.min(1, ((u - A[0]) * dx + (v - A[1]) * dy) / L2)); return Math.hypot(u - A[0] - dx * q, v - A[1] - dy * q); };
  const distLazo = (u, v) => { let d = 1e9; for (let i = 1; i < LAZO.length; i++) d = Math.min(d, distSeg(u, v, LAZO[i - 1], LAZO[i])); return d; };

  MAQ.PIEZAS.parquemall = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const suelo = ctx.suelo || ctx.altura;
      return piezas.map((p, np) => {
        const K = p.tamano || 1, M = metros(1) * K;
        const r = (p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla | 0) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const Z0 = suelo(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, Z0 + h * M, -y]; };
        const XW = (x, y, z) => E(x, z, y);
        const XL = (x, y, z) => [x, y, -z];
        const refW = (du, dv, dh = 0) => [du * ux - dv * uy, dh, -(du * uy + dv * ux)];

        // ---- los tonos (todos del estilo)
        const cCesped = tonos.verde.clone().lerp(tonos.campo, 0.4).multiplyScalar(oscuro ? 1.45 : 1.0);
        const cCesped2 = cCesped.clone().lerp(tonos.arena, 0.12).multiplyScalar(1.06);
        const cSend = tonos.pavimento.clone().lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 1.2 : 1.02);
        const cPlaza = tonos.pavimento.clone().lerp(tonos.muro, 0.45).multiplyScalar(oscuro ? 1.15 : 1.0);
        const cPlaza2 = cPlaza.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.9);
        const cPiedra = tonos.muro.clone().lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 1.1 : 0.92);
        const cPiedraO = cPiedra.clone().lerp(tonos.asfalto, 0.35);
        const cBorde = tonos.muro.clone().lerp(tonos.arena, 0.25).multiplyScalar(oscuro ? 1.1 : 0.95);
        const cAgua = tonos.agua.clone().multiplyScalar(oscuro ? 1.3 : 1.0);
        const cChorro = tonos.agua.clone().lerp(lin(COL.costa), 0.6).lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.6 : 1.35);
        const cMadera = tonos.techo.clone().lerp(tonos.arena, 0.55).multiplyScalar(oscuro ? 1.2 : 0.92);
        const cHoja = tonos.verde.clone().multiplyScalar(oscuro ? 1.6 : 0.8);
        const cHoja2 = tonos.verde.clone().lerp(tonos.arena, 0.25).multiplyScalar(oscuro ? 1.5 : 0.95);
        const cHoja3 = tonos.verde.clone().lerp(tonos.campo, 0.6).multiplyScalar(oscuro ? 1.5 : 0.9);
        const cTronco = lin(COL.tierra_media).lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 1.3 : 0.75);
        const cAcero = tonos.asfalto.clone().lerp(lin(COL.costa), 0.3).multiplyScalar(oscuro ? 1.25 : 0.7);
        const cAceroC = cAcero.clone().lerp(tonos.muro, 0.4);
        const cOscuro = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.5 : 0.3);
        const cFach = tonos.muro.clone().lerp(lin(COL.costa), 0.15).multiplyScalar(oscuro ? 1.15 : 1.0);
        const cFach2 = cFach.clone().lerp(tonos.asfalto, 0.25);
        const cVidrio = tonos.agua.clone().lerp(tonos.asfalto, 0.5).lerp(lin(COL.costa), 0.2).multiplyScalar(oscuro ? 0.8 : 0.62);
        const cLuz = lin(COL.luces);
        const cVitrina = noche ? cLuz.clone().multiplyScalar(0.75).lerp(tonos.muro, 0.15) : cVidrio.clone().multiplyScalar(0.9);
        const cVentanal = cLuz.clone().multiplyScalar(0.5).lerp(lin(COL.costa), 0.3);
        const cMesa = tonos.muro.clone().lerp(lin(COL.costa), 0.3).multiplyScalar(oscuro ? 1.3 : 1.1);
        const cSilla = cAcero.clone().lerp(cMadera, 0.45);
        const cBlando = tonos.secundario.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.2 : 0.95);
        const cJuego = tonos.mal.clone().lerp(tonos.muro, 0.15).multiplyScalar(oscuro ? 1.2 : 1.0);
        const cJuego2 = tonos.medio.clone().lerp(tonos.muro, 0.1);
        const cJuego3 = tonos.bien.clone().lerp(lin(COL.costa), 0.3);
        const cArena = tonos.arena.clone().multiplyScalar(oscuro ? 1.2 : 1.05);
        const cFuego = cLuz.clone().lerp(tonos.mal, 0.45);
        const TOLDOS = [tonos.secundario.clone().multiplyScalar(0.9), tonos.techo.clone(), tonos.verde.clone().lerp(tonos.muro, 0.35),
          tonos.arena.clone().lerp(tonos.techo, 0.5)];
        const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;

        // ---- caras con la luz horneada
        const cara = (acc, P, col, ref) => {
          const [Q0, Q1, , Q3] = P, e1 = [Q1[0] - Q0[0], Q1[1] - Q0[1], Q1[2] - Q0[2]], e2 = [Q3[0] - Q0[0], Q3[1] - Q0[1], Q3[2] - Q0[2]];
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
        const tubo = (acc, P0, P1, rr, seg, col, tapa) => {
          const d = [P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          const o = (q) => [0, 1, 2].map((j) => (Math.cos(q) * p1[j] + Math.sin(q) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
            cara(acc, [S(P0, va), S(P0, vb), S(P1, vb), S(P1, va)], col, o((t0 + t1) / 2));
            if (tapa) { cara(acc, [S(P1, va), S(P1, vb), P1, P1], tapa, a); cara(acc, [S(P0, va), S(P0, vb), P0, P0], tapa, a.map((x) => -x)); }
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
        const cw = (acc, u0, u1, v0, v1, h0, h1, col, op) => bx(acc, XW, u0, u1, h0, h1, v0, v1, col, op);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const cil = (acc, u, v, rr, h0, h1, col, seg = 16, tapa) => tubo(acc, E(u, v, h0), E(u, v, h1), rr * M, seg, col, tapa);
        const gmu = (acc, u, v, h, rx, ry, rz, rot, col) => gema(acc, E(u, v, h), rx * M, ry * M, rz * M, rot, col);
        const losa = (acc, u0, u1, v0, v1, h, cel, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cel)), nv = Math.max(1, Math.round((v1 - v0) / cel)), l = sombra(0, 1, 0);
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h), c = colf(uu, vv); acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const disco = (acc, u, v, R, h, col, seg = 24, R0 = 0) => {
          for (let k = 0; k < seg; k++) {
            const a = TAU * k / seg, b = TAU * (k + 1) / seg;
            cara(acc, [E(u + R0 * Math.cos(a), v + R0 * Math.sin(a), h), E(u + R * Math.cos(a), v + R * Math.sin(a), h), E(u + R * Math.cos(b), v + R * Math.sin(b), h), E(u + R0 * Math.cos(b), v + R0 * Math.sin(b), h)], col, [0, 1, 0]);
          }
        };
        const cinta = (acc, pts, w, h, col) => {
          for (let i = 0; i + 1 < pts.length; i++) {
            const [a, b] = pts[i], [c, d] = pts[i + 1], L = Math.hypot(c - a, d - b) || 1, nu = -(d - b) / L * w / 2, nv = (c - a) / L * w / 2;
            cara(acc, [E(a + nu, b + nv, h), E(c + nu, d + nv, h), E(c - nu, d - nv, h), E(a - nu, b - nv, h)], col, [0, 1, 0]);
            disco(acc, c, d, w / 2, h, col, 10);
          }
        };
        const panel = (acc, u0, v0, u1, v1, h0, h1, col, du, dv) => cara(acc, [E(u0, v0, h0), E(u1, v1, h0), E(u1, v1, h1), E(u0, v0, h1)], col, refW(du, dv));
        const mats = [];
        const nueva = () => malla.nueva();
        const poner = (acc, op) => { const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = (op && op.alfa < 1) ? 6 : 3; scene.add(m); mats.push(m.material); return m; };
        const suelo0 = nueva(), piso = nueva(), solido = nueva(), veg = nueva(), acero = nueva(), vid = nueva(), vidL = nueva(), cristal = nueva(), deck = nueva(), juego = nueva();
        const vidN = noche ? vidL : vid;
        const LUCES = [];   // [u, v, h, clase (0 farol, 1 foco chico, 2 fuego), alfa]
        const CHARCOS = [];

        // ================= el suelo: césped con su borde, senderos, plaza de la fuente, paseo
        losa(suelo0, D.u0, D.u1, D.v0, PASEO[0], 0.05, 4, (u, v) => (hz(Math.floor(u / 4) * 131 + Math.floor(v / 4), 7) < 0.5 ? cCesped : cCesped2).clone().multiplyScalar(0.94 + 0.1 * hz(Math.floor(u / 2) * 71 + Math.floor(v / 2), 8)));
        // la acera del frente con su bordillo y un seto bajo
        losa(piso, D.u0, D.u1, D.v0 - 4, D.v0, 0.14, 2, (u) => cPlaza.clone().multiplyScalar(0.95 + 0.06 * hz(Math.floor(u / 2), 9)));
        cw(solido, D.u0, D.u1, D.v0 - 4.25, D.v0 - 4, 0, 0.18, cBorde);
        for (let u = D.u0 + 1; u < D.u1 - 1; u += 1.1) {
          if (Math.abs(u) < 3) continue;
          gmu(veg, u, D.v0 + 0.6, 0.55, 0.7, 0.5, 0.55, u, cHoja2.clone().multiplyScalar(0.85 + 0.2 * hz(Math.round(u * 10), 10)));
        }
        // el paseo al pie de las terrazas
        losa(piso, D.u0, D.u1, PASEO[0], PASEO[1], 0.13, 1.6, (u, v) => (Math.abs(v - 16.1) < 0.4 ? cPlaza2 : cPlaza).clone().multiplyScalar(0.95 + 0.07 * hz(Math.floor(u / 1.6) * 37 + Math.floor(v / 1.6), 11)));
        // el lazo y los caminos que lo cruzan
        cinta(piso, LAZO.slice(0, 8), 3.0, 0.12, cSend);
        cinta(piso, LAZO.slice(13), 3.0, 0.12, cSend);
        cinta(piso, [[0, D.v0], [0, -PLZ + 0.5]], 4.2, 0.125, cSend);
        cinta(piso, [[-20, -4], [-9, -2]], 2.6, 0.12, cSend);
        cinta(piso, [[20, -4], [9, -2]], 2.6, 0.12, cSend);
        cinta(piso, [[-35, 0.4], [-35, -4.6]], 2.4, 0.12, cSend);
        cinta(piso, [[18, -17], [22, -17]], 2.4, 0.12, cSend);
        // la plaza de la fuente: anillos de losa
        disco(piso, FUENTE[0], FUENTE[1], PLZ, 0.14, cPlaza, 40);
        disco(piso, FUENTE[0], FUENTE[1], PLZ - 0.6, 0.145, cPlaza2, 40, PLZ - 1.2);
        disco(piso, FUENTE[0], FUENTE[1], FUENTE[2] + 3.2, 0.145, cPlaza2, 40, FUENTE[2] + 2.6);
        // las plazas de los fire pits
        for (const [u, v] of FIRE) { disco(piso, u, v, 5.6, 0.14, cPlaza, 28); disco(piso, u, v, 5.6, 0.145, cPlaza2, 28, 5.0); }

        // ================= la FUENTE: pila de piedra, agua, boquillas (los chorros son otra malla)
        {
          const [fu, fv, fr] = FUENTE;
          cil(solido, fu, fv, fr + 0.45, 0.14, 0.62, cPiedraO, 40, null);
          cil(solido, fu, fv, fr, 0.14, 0.62, cPiedra, 40, null);
          disco(solido, fu, fv, fr + 0.45, 0.62, cPiedra.clone().multiplyScalar(1.08), 40, fr);
          disco(solido, fu, fv, fr, 0.45, cAgua, 40);
          disco(solido, fu, fv, fr - 0.4, 0.455, cAgua.clone().lerp(cChorro, 0.25), 40, fr - 1.0);
          for (let j = 0; j < NR + NI; j++) {
            const an = j < NR, a = an ? TAU * j / NR : TAU * (j - NR) / NI, R = an ? 4.3 : 2.0;
            cil(solido, fu + R * Math.cos(a), fv + R * Math.sin(a), 0.14, 0.4, 0.52, cAceroC, 8, cOscuro);
          }
          cil(solido, fu, fv, 0.5, 0.4, 0.6, cPiedraO, 16, cAceroC);
          // bancas de piedra alrededor de la plaza
          for (let k = 0; k < 8; k++) {
            const a = TAU * (k + 0.5) / 8; if (Math.abs(Math.sin(a)) > 0.92) continue;
            const bu = fu + (PLZ - 2.2) * Math.cos(a), bv = fv + (PLZ - 2.2) * Math.sin(a), tu = -Math.sin(a), tv = Math.cos(a);
            const P = (s, d, h) => E(bu + tu * s + Math.cos(a) * d, bv + tv * s + Math.sin(a) * d, h);
            for (const [d0, d1, h0, h1] of [[-0.3, 0.3, 0.45, 0.5]]) {
              cara(solido, [P(-1.4, d0, h1), P(1.4, d0, h1), P(1.4, d1, h1), P(-1.4, d1, h1)], cMadera, [0, 1, 0]);
              cara(solido, [P(-1.4, d0, h0), P(1.4, d0, h0), P(1.4, d0, h1), P(-1.4, d0, h1)], cMadera.clone().multiplyScalar(0.85), refW(-Math.cos(a), -Math.sin(a)));
            }
            for (const s of [-1.1, 1.1]) cara(solido, [P(s - 0.15, -0.25, 0.14), P(s + 0.15, -0.25, 0.14), P(s + 0.15, -0.25, 0.45), P(s - 0.15, -0.25, 0.45)], cPiedraO, refW(-Math.cos(a), -Math.sin(a)));
          }
        }

        // ================= los JUEGOS INFANTILES (genéricos)
        const SWING = { u: [35.2, 37.4, 39.6], v: -11.5, H: 2.7, L: 2.15 };
        const SEESAW = { u: 28, v: -12, h: 0.55 };
        const CARR = { u: 40, v: -21.5 };
        {
          const [j0, j1, k0, k1] = JUEGOS;
          losa(piso, j0, j1, k0, k1, 0.16, 2, (u, v) => cBlando.clone().multiplyScalar(0.93 + 0.1 * hz(Math.floor(u / 2) * 31 + Math.floor(v / 2), 12)));
          cw(solido, j0 - 0.3, j1 + 0.3, k0 - 0.3, k0, 0, 0.32, cBorde); cw(solido, j0 - 0.3, j1 + 0.3, k1, k1 + 0.3, 0, 0.32, cBorde);
          cw(solido, j0 - 0.3, j0, k0, k1, 0, 0.32, cBorde); cw(solido, j1, j1 + 0.3, k0, k1, 0, 0.32, cBorde);
          // la torre con techo, el resbaladero y la escalera
          const tu = 26, tv = -21.5, th = 1.6;
          for (const [a, b] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) cil(juego, tu + a, tv + b, 0.08, 0.16, 3.6, cJuego2, 12, null);
          cw(juego, tu - 1.2, tu + 1.2, tv - 1.2, tv + 1.2, th - 0.08, th, cJuego3, { fondo: true });
          for (const [a0, a1, b0, b1] of [[-1.15, 1.15, -1.18, -1.1], [-1.15, 1.15, 1.1, 1.18], [-1.18, -1.1, -1.15, 1.15]]) cw(juego, tu + a0, tu + a1, tv + b0, tv + b1, th, th + 0.9, cJuego, { fondo: true });
          for (let k = 0; k < 4; k++) { const a = TAU * k / 4 + Math.PI / 4, b = TAU * (k + 1) / 4 + Math.PI / 4; cara(juego, [E(tu + 1.75 * Math.cos(a), tv + 1.75 * Math.sin(a), 3.5), E(tu + 1.75 * Math.cos(b), tv + 1.75 * Math.sin(b), 3.5), E(tu, tv, 4.5), E(tu, tv, 4.5)], cJuego2.clone().multiplyScalar(k % 2 ? 0.9 : 1.05), [0, 1, 0]); }
          // el resbaladero: rampa con bordes que baja al este y su salida plana
          const R0 = [tu + 1.2, tv], R1 = [tu + 5.4, tv];
          cara(juego, [E(R0[0], tv - 0.45, th), E(R1[0], tv - 0.45, 0.45), E(R1[0], tv + 0.45, 0.45), E(R0[0], tv + 0.45, th)], cJuego3.clone().multiplyScalar(1.1), [0, 1, 0]);
          for (const s of [-0.5, 0.5]) cara(juego, [E(R0[0], tv + s, th), E(R1[0], tv + s, 0.45), E(R1[0], tv + s, 0.75), E(R0[0], tv + s, th + 0.3)], cJuego3, refW(0, s));
          cw(juego, R1[0], R1[0] + 0.9, tv - 0.5, tv + 0.5, 0.3, 0.45, cJuego3, { fondo: true });
          cil(juego, R1[0] - 0.3, tv, 0.06, 0.16, 0.45, cJuego2, 8, null);
          // la escalera al oeste
          for (const s of [-0.4, 0.4]) twu(juego, tu - 2.7, tv + s, 0.16, tu - 1.2, tv + s, th + 0.9, 0.05, 8, cJuego2, null);
          for (let k = 1; k < 6; k++) { const q = k / 6; twu(juego, tu - 2.7 + 1.5 * q, tv - 0.4, 0.16 + (th + 0.9 - 0.16) * q, tu - 2.7 + 1.5 * q, tv + 0.4, 0.16 + (th + 0.9 - 0.16) * q, 0.035, 6, cAceroC, null); }
          // los columpios: marco en A a los lados y travesaño (los asientos se mecen: otra malla)
          const s0 = SWING.u[0] - 1.6, s1 = SWING.u[2] + 1.6;
          for (const u of [s0, s1]) for (const dv of [-1.3, 1.3]) twu(juego, u, SWING.v + dv, 0.16, u, SWING.v, SWING.H, 0.07, 12, cJuego, null);
          twu(juego, s0, SWING.v, SWING.H, s1, SWING.v, SWING.H, 0.08, 12, cJuego2, cJuego2);
          // el sube y baja: base (la tabla se mece)
          cw(juego, SEESAW.u - 0.25, SEESAW.u + 0.25, SEESAW.v - 0.35, SEESAW.v + 0.35, 0.16, SEESAW.h - 0.05, cJuego2);
          // el carrusel: base (el disco gira)
          cil(juego, CARR.u, CARR.v, 0.25, 0.16, 0.42, cAceroC, 12, cAceroC);
          // el arenero con su borde de madera
          const au = 33, av = -24.5;
          cw(deck, au - 2.6, au + 2.6, av - 1.6, av + 1.6, 0.16, 0.42, cMadera, { tope: cMadera.clone().multiplyScalar(1.08) });
          losa(piso, au - 2.3, au + 2.3, av - 1.3, av + 1.3, 0.38, 1, () => cArena);
          for (const [a, b, c] of [[-1, 0.2, cJuego], [0.9, -0.3, cJuego3]]) gmu(juego, au + a, av + b, 0.5, 0.3, 0.12, 0.3, a, c);
          // bancas para los adultos que miran
          for (const u of [27, 33, 39]) {
            const vb = k1 + 1.3;
            cw(deck, u - 1.0, u + 1.0, vb - 0.22, vb + 0.22, 0.42, 0.48, cMadera);
            cw(deck, u - 1.0, u + 1.0, vb + 0.24, vb + 0.3, 0.5, 0.9, cMadera);
            for (const e of [-0.85, 0.85]) cw(acero, u + e - 0.04, u + e + 0.04, vb - 0.2, vb + 0.25, 0, 0.44, cAcero);
          }
        }

        // ================= el PET PARK: piso de gravilla y pasto sintético, cerca de malla con zócalo de madera, puerta doble
        // abierta hacia dentro, el sendero que entra, bebedero, bancas y la pista de agilidad (aro, rampa, postes, salto, troncos)
        const BEBE = [-28, -24];
        const SINT = [-44.5, -30.5, -23, -11.5];   // el pasto sintético (u0, u1, v0, v1) dentro de la gravilla
        {
          const [p0, p1, q0, q1] = PET;
          const cGrava = tonos.arena.clone().lerp(tonos.pavimento, 0.5).multiplyScalar(oscuro ? 1.25 : 1.0);
          const cSint = tonos.verde.clone().lerp(lin(COL.costa), 0.3).multiplyScalar(oscuro ? 1.55 : 0.82);
          const cSint2 = cSint.clone().multiplyScalar(1.12);
          losa(piso, p0, p1, q0, q1, 0.1, 1, (u, v) => cGrava.clone().multiplyScalar(0.9 + 0.16 * hz(Math.floor(u) * 53 + Math.floor(v), 13)));
          {
            const [s0, s1, t0, t1] = SINT;
            losa(piso, s0, s1, t0, t1, 0.13, 1, (u) => (Math.floor((u - s0) / 2) % 2 ? cSint : cSint2).clone().multiplyScalar(0.97 + 0.05 * hz(Math.floor(u * 3), 14)));
            for (const [a0, a1, b0, b1] of [[s0 - 0.2, s1 + 0.2, t0 - 0.2, t0], [s0 - 0.2, s1 + 0.2, t1, t1 + 0.2], [s0 - 0.2, s0, t0, t1], [s1, s1 + 0.2, t0, t1]])
              cw(solido, a0, a1, b0, b1, 0.1, 0.17, cBorde);
          }
          // el sendero que entra por la puerta hasta el pasto sintético
          cinta(piso, [[-35, -4.6], [-35, -11.3]], 2.2, 0.125, cSend);
          const cerca = (a, b, c, d, hueco) => {
            const L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / 2.4));
            for (let k = 0; k <= n; k++) { const q = k / n, u = a + (c - a) * q, v = b + (d - b) * q; if (hueco && Math.abs(u - hueco) < 1.5 && k !== 0 && k !== n) continue; cil(acero, u, v, 0.05, 0.05, 1.35, cAcero, 8, cAcero); }
            const tramos = hueco ? [[a, Math.min(hueco - 1.5, c)], [Math.max(hueco + 1.5, a), c]] : [[a, c]];
            for (const [x0, x1] of (b === d ? tramos : [[a, c]])) {
              const y0 = b, y1 = d;
              const A = b === d ? [x0, y0] : [a, b], B = b === d ? [x1, y1] : [c, d];
              twu(acero, A[0], A[1], 1.3, B[0], B[1], 1.3, 0.035, 6, cAceroC, null);
              twu(acero, A[0], A[1], 0.15, B[0], B[1], 0.15, 0.03, 6, cAceroC, null);
              const nx = B[1] - A[1], ny = -(B[0] - A[0]), nl = Math.hypot(nx, ny) || 1;
              panel(cristal, A[0], A[1], B[0], B[1], 0.4, 1.3, cAceroC.clone().lerp(cCesped, 0.2), nx / nl, ny / nl);
              // el zócalo de madera al pie de la malla
              panel(deck, A[0], A[1], B[0], B[1], 0.08, 0.42, cMadera.clone().multiplyScalar(0.88), nx / nl, ny / nl);
              twu(deck, A[0], A[1], 0.42, B[0], B[1], 0.42, 0.04, 6, cMadera, null);
            }
          };
          cerca(p0, q0, p1, q0); cerca(p1, q0, p1, q1); cerca(p0, q1, p1, q1, -35); cerca(p0, q0, p0, q1);
          // la puerta doble: dos postes altos, el dintel por fuera y dos hojas de malla abiertas hacia dentro
          for (const s of [-1.5, 1.5]) cil(acero, -35 + s, q1, 0.08, 0.05, 1.6, cAcero, 12, cAcero);
          twu(acero, -36.5, q1 + 1.4, 1.3, -33.5, q1 + 1.4, 1.3, 0.035, 6, cAceroC, null);
          for (const s of [-1.5, 1.5]) twu(acero, -35 + s, q1, 1.3, -35 + s, q1 + 1.4, 1.3, 0.035, 6, cAceroC, null);
          for (const sg of [-1, 1]) {
            const hu = -35 + 1.5 * sg, a = 70 * Math.PI / 180, eu = hu - sg * 1.4 * Math.cos(a), ev = q1 - 1.4 * Math.sin(a);
            for (const h of [0.2, 1.2]) twu(acero, hu, q1, h, eu, ev, h, 0.03, 6, cAceroC, null);
            twu(acero, eu, ev, 0.2, eu, ev, 1.2, 0.03, 6, cAceroC, null);
            const nx = ev - q1, ny = -(eu - hu), nl = Math.hypot(nx, ny) || 1;
            panel(cristal, hu, q1, eu, ev, 0.2, 1.2, cAceroC.clone().lerp(cCesped, 0.2), nx / nl, ny / nl);
          }
          // el bebedero de piedra con su pileta, la caseta de bolsas y un basurero
          cil(solido, BEBE[0], BEBE[1], 0.35, 0.1, 0.95, cPiedra, 14, cPiedraO);
          disco(solido, BEBE[0] + 0.6, BEBE[1], 0.45, 0.2, cAgua, 14);
          cil(solido, BEBE[0] + 0.6, BEBE[1], 0.48, 0.1, 0.2, cPiedraO, 14, null);
          cil(acero, BEBE[0], BEBE[1], 0.06, 0.95, 1.08, cAceroC, 8, cAceroC);
          cw(acero, -45.4, -45.0, -8.4, -8.0, 0.1, 1.3, cAcero); cw(solido, -45.6, -44.8, -8.6, -7.8, 1.3, 1.9, cJuego3);
          cil(solido, -44.0, -8.2, 0.28, 0.1, 0.95, cAcero.clone().lerp(cJuego3, 0.35), 14, cOscuro);
          // el aro sobre sus dos patas
          for (let k = 0; k < 12; k++) { const a = Math.PI * k / 11; twu(juego, -40 + 0.9 * Math.cos(a) - 0.04, -18, 0.13 + 0.9 * Math.sin(a), -40 + 0.9 * Math.cos(a + Math.PI / 11), -18, 0.13 + 0.9 * Math.sin(a + Math.PI / 11), 0.05, 6, cJuego, null); }
          for (let k = 0; k < 24; k++) { const a = TAU * k / 24, b = TAU * (k + 1) / 24; twu(juego, -40 + 0.55 * Math.cos(a), -18, 1.03 + 0.55 * Math.sin(a), -40 + 0.55 * Math.cos(b), -18, 1.03 + 0.55 * Math.sin(b), 0.045, 6, cJuego3, null); }
          // la rampa en A con sus listones
          const RU = [-36, -34.4, -32.8], RV = [-14.6, -13.4];
          cara(juego, [E(RU[0], RV[0], 0.13), E(RU[1], RV[0], 0.85), E(RU[1], RV[1], 0.85), E(RU[0], RV[1], 0.13)], cJuego2, [0, 1, 0]);
          cara(juego, [E(RU[1], RV[0], 0.85), E(RU[2], RV[0], 0.13), E(RU[2], RV[1], 0.13), E(RU[1], RV[1], 0.85)], cJuego2.clone().multiplyScalar(0.9), [0, 1, 0]);
          for (let k = 1; k < 5; k++) for (const [x0, x1] of [[RU[0], RU[1]], [RU[2], RU[1]]]) { const q = k / 5, u = x0 + (x1 - x0) * q; twu(juego, u, RV[0], 0.14 + 0.72 * q, u, RV[1], 0.14 + 0.72 * q, 0.025, 4, cJuego3, null); }
          for (const v of RV) cara(juego, [E(RU[0], v, 0.13), E(RU[1], v, 0.85), E(RU[2], v, 0.13), E(RU[2], v, 0.13)], cJuego2.clone().multiplyScalar(0.8), refW(0, v - (RV[0] + RV[1]) / 2));
          // los postes de zigzag (slalom) en fila, de dos colores
          for (let k = 0; k < 7; k++) { const u = -43 + 1.25 * k; cil(juego, u, -21.2, 0.04, 0.13, 1.05, k % 2 ? cJuego : cJuego3, 12, cAceroC); disco(juego, u, -21.2, 0.16, 0.14, cAceroC, 12); }
          // el salto: dos postes y una barra
          for (const v of [-18.9, -17.1]) { cil(juego, -33, v, 0.05, 0.13, 0.95, cJuego2, 12, cAceroC); cw(juego, -33.2, -32.8, v - 0.2, v + 0.2, 0.13, 0.18, cAceroC); }
          twu(juego, -33, -18.9, 0.55, -33, -17.1, 0.55, 0.035, 8, cJuego, cJuego);
          // troncos para saltar
          for (const [a, b] of [[-42, -11], [-38.5, -9.5]]) twu(veg, a - 1.2, b, 0.35, a + 1.2, b, 0.35, 0.3, 12, cTronco, cTronco.clone().lerp(cArena, 0.4));
          // bancas de madera para los dueños
          for (const u of [-44, -30]) { cw(deck, u - 1.0, u + 1.0, q0 + 1.2, q0 + 1.6, 0.42, 0.48, cMadera); cw(deck, u - 1.0, u + 1.0, q0 + 1.0, q0 + 1.08, 0.5, 0.9, cMadera); for (const e of [-0.85, 0.85]) cw(acero, u + e - 0.04, u + e + 0.04, q0 + 1.0, q0 + 1.6, 0, 0.44, cAcero); }
        }

        // ================= los FIRE PITS: cazo de piedra, piedras de lava, bancas alrededor
        const FBANCA = [];   // [u, v, a]: dónde se sienta alguien (mirando al fuego)
        for (const [u, v] of FIRE) {
          cil(solido, u, v, 1.35, 0.14, 0.6, cPiedraO, 20, null);
          disco(solido, u, v, 1.35, 0.6, cPiedra, 20, 0.95);
          disco(solido, u, v, 0.95, 0.5, cOscuro, 20);
          for (let k = 0; k < 9; k++) { const a = TAU * k / 9; gmu(solido, u + 0.55 * Math.cos(a), v + 0.55 * Math.sin(a), 0.52, 0.18, 0.08, 0.15, a, cOscuro.clone().lerp(cPiedraO, 0.3)); }
          for (let k = 0; k < 4; k++) {
            const a = TAU * k / 4 + Math.PI / 4, bu = u + 3.5 * Math.cos(a), bv = v + 3.5 * Math.sin(a), tu = -Math.sin(a), tv = Math.cos(a);
            const P = (s, d, h) => E(bu + tu * s + Math.cos(a) * d, bv + tv * s + Math.sin(a) * d, h);
            cara(deck, [P(-1.3, -0.25, 0.47), P(1.3, -0.25, 0.47), P(1.3, 0.25, 0.47), P(-1.3, 0.25, 0.47)], cMadera, [0, 1, 0]);
            cara(deck, [P(-1.3, 0.28, 0.5), P(1.3, 0.28, 0.5), P(1.3, 0.36, 0.95), P(-1.3, 0.36, 0.95)], cMadera.clone().multiplyScalar(0.9), refW(-Math.cos(a), -Math.sin(a)));
            for (const s of [-1.1, 1.1]) cara(deck, [P(s - 0.1, -0.2, 0.14), P(s + 0.1, -0.2, 0.14), P(s + 0.1, -0.2, 0.47), P(s - 0.1, -0.2, 0.47)], cAcero, refW(-Math.cos(a), -Math.sin(a)));
            for (const s of [-0.6, 0.6]) FBANCA.push([bu + tu * s + Math.cos(a) * 0.05, bv + tv * s + Math.sin(a) * 0.05, a]);
          }
          LUCES.push([u, v, 0.95, 2, 1]); CHARCOS.push([u, v, 6, 0.22]);
        }

        // ================= la FACHADA DE VIDRIO (genérica) y el edificio
        const VF = D.v1, PORT = 7;
        cw(solido, D.u0 - 1, D.u1 + 1, VF + 0.4, VB, 0, HB, cFach2, { tope: cFach });
        // el pretil y los tragaluces (genéricos) del techo
        cw(solido, D.u0 - 1, D.u1 + 1, VF, VF + 0.6, HB, HB + 1.1, cFach, { tope: cFach.clone().multiplyScalar(1.06) });
        for (const u of [-30, -10, 10, 30]) {
          const v0 = VF + 5, v1 = VB - 4, hh = HB + 1.8;
          cw(acero, u - 4, u + 4, v0, v1, HB, HB + 0.4, cAceroC);
          cara(cristal, [E(u - 3.8, v0, HB + 0.4), E(u + 3.8, v0, HB + 0.4), E(u + 3.8, (v0 + v1) / 2, hh), E(u - 3.8, (v0 + v1) / 2, hh)], cVidrio.clone().lerp(lin(COL.costa), 0.4), [0, 1, -1]);
          cara(cristal, [E(u - 3.8, v1, HB + 0.4), E(u + 3.8, v1, HB + 0.4), E(u + 3.8, (v0 + v1) / 2, hh), E(u - 3.8, (v0 + v1) / 2, hh)], cVidrio.clone().lerp(lin(COL.costa), 0.4), [0, 1, 1]);
        }
        // el muro cortina de los niveles de arriba: franjas por nivel y montantes
        const NIV = [5.8, 10.2, 14.6, 19.0];
        for (let i = 0; i < NIV.length; i++) {
          const h0 = NIV[i], h1 = i + 1 < NIV.length ? NIV[i + 1] : HB;
          cw(solido, D.u0 - 0.6, D.u1 + 0.6, VF - 0.2, VF + 0.4, h0 - 0.45, h0 + 0.35, cFach, { fondo: true });
          for (let u = D.u0; u < D.u1 - 0.1; u += 6.5) {
            const a = u + 0.05, b = Math.min(D.u1, u + 6.5) - 0.05, lit = noche && hz(i * 31 + Math.round(u), 14) < 0.42;
            panel(lit ? vidL : vid, a, VF + 0.1, b, VF + 0.1, h0 + 0.35, h1 - 0.45, lit ? cVentanal : cVidrio.clone().multiplyScalar(0.92 + 0.14 * hz(i * 17 + Math.round(u), 15)), 0, -1);
          }
        }
        for (let u = D.u0; u <= D.u1 + 0.01; u += 1.625) cw(acero, u - 0.06, u + 0.06, VF - 0.12, VF + 0.12, 5.6, HB, Math.round((u - D.u0) / 1.625) % 4 === 0 ? cAceroC : cAcero);
        cw(solido, D.u0 - 1, D.u0, VF, VB, 0, HB + 1.1, cFach); cw(solido, D.u1, D.u1 + 1, VF, VB, 0, HB + 1.1, cFach);
        // la planta: los cuatro restaurantes (vidrieras, puertas, toldos) y el acceso de doble altura al centro
        const DOORS = [];
        const LOC = [[-48, -31], [-29, -12], [12, 29], [31, 48]];
        LOC.forEach(([a, b], k) => {
          cw(solido, a - 0.4, a + 0.3, VF - 0.35, VF + 0.4, 0, 5.8, cFach);
          cw(solido, b - 0.3, b + 0.4, VF - 0.35, VF + 0.4, 0, 5.8, cFach);
          panel(vidN, a + 0.3, VF + 0.15, b - 0.3, VF + 0.15, 0.15, 3.6, cVitrina, 0, -1);
          for (let u = a + 2.2; u < b - 0.8; u += 2.0) cw(acero, u - 0.05, u + 0.05, VF + 0.05, VF + 0.15, 0.15, 3.6, cAcero);
          cw(solido, a + 0.3, b - 0.3, VF, VF + 0.35, 3.6, 5.4, cFach.clone().multiplyScalar(0.95 + 0.07 * hz(k, 16)));
          const cT = TOLDOS[Math.floor(hz(k, 17) * TOLDOS.length)];
          cara(solido, [E(a + 0.6, VF, 3.95), E(b - 0.6, VF, 3.95), E(b - 0.6, VF - 2.2, 3.4), E(a + 0.6, VF - 2.2, 3.4)], cT, [0, 1, 0]);
          cara(solido, [E(a + 0.6, VF - 2.2, 3.4), E(b - 0.6, VF - 2.2, 3.4), E(b - 0.6, VF - 2.2, 3.12), E(a + 0.6, VF - 2.2, 3.12)], cT.clone().multiplyScalar(0.82), refW(0, -1));
          const ud = (a + b) / 2 + (hz(k, 18) < 0.5 ? -3 : 3);
          cw(solido, ud - 0.9, ud + 0.9, VF + 0.05, VF + 0.2, 0.15, 2.6, cOscuro);
          DOORS.push([ud, VF - 0.6]);
        });
        // el acceso: marco de doble altura, vidrio y marquesina
        cw(solido, -PORT - 0.6, -PORT, VF - 0.6, VF + 0.4, 0, 10.4, cFach); cw(solido, PORT, PORT + 0.6, VF - 0.6, VF + 0.4, 0, 10.4, cFach);
        cw(solido, -PORT - 0.6, PORT + 0.6, VF - 0.6, VF + 0.4, 9.8, 10.6, cFach, { fondo: true });
        panel(vidN, -PORT, VF + 0.2, PORT, VF + 0.2, 0.15, 9.8, noche ? cVitrina : cVidrio.clone().lerp(lin(COL.costa), 0.15), 0, -1);
        for (let u = -PORT + 2.33; u < PORT - 0.5; u += 2.33) cw(acero, u - 0.06, u + 0.06, VF + 0.1, VF + 0.25, 0.15, 9.8, cAcero);
        cw(acero, -PORT, PORT, VF + 0.1, VF + 0.25, 3.2, 3.32, cAcero);
        cw(solido, -PORT - 1.5, PORT + 1.5, VF - 4.0, VF, 4.2, 4.55, cAceroC, { fondo: true, tope: cFach });
        for (const u of [-PORT - 1.2, PORT + 1.2]) cil(acero, u, VF - 3.6, 0.12, 0.14, 4.2, cAceroC, 12, null);
        CHARCOS.push([0, VF - 3, 6, 0.16]);

        // ================= las TERRAZAS: duela, jardineras, mesas con sillas y sombrillas, guirnaldas
        for (const [a, b] of TER) {
          losa(deck, a, b, TV[0], TV[1], 0.2, 1.0, (u) => cMadera.clone().multiplyScalar(0.9 + 0.12 * hz(Math.floor(u * 2), 19)));
          cw(solido, a, b, TV[0] - 0.12, TV[0], 0, 0.2, cBorde);
          for (let u = a; u < b - 1; u += 4.5) {
            if (Math.abs(u + 2.25 - (a + b) / 2) < 2.4) continue;   // el paso al centro de la terraza
            cw(solido, u + 0.3, u + 3.9, TV[0] - 0.4, TV[0] + 0.25, 0, 0.62, cBorde, { tope: cCesped });
            for (let q = 0; q < 4; q++) gmu(veg, u + 0.7 + q * 0.85, TV[0] - 0.07, 0.85, 0.42, 0.36, 0.32, q, cHoja.clone().multiplyScalar(0.9 + 0.2 * hz(Math.round(u) * 7 + q, 20)));
          }
        }
        const SIT = [];
        for (const [a, b] of TER) for (let u = a + 2.4; u < b - 1.6; u += 4.2) SIT.push([u, 23.6]);
        for (const [a, b] of TER) for (let u = a + 4.5; u < b - 1.6; u += 4.2) SIT.push([u, 26.6]);
        const NM = clamp(p.mesas | 0, 0, SIT.length), MESAS = SIT.slice(0, NM).filter(([u]) => true);
        const SENT = [];   // [u, v, du, dv, periodo, fase]
        const HT = 0.74, H0 = 0.2;
        MESAS.forEach(([u, v], i) => {
          const a0 = hz(i, 51) * TAU, cuatro = hz(i, 52) < 0.4;
          tubo(deck, E(u, v, H0), E(u, v, H0 + HT - 0.03), 0.045 * M, 8, cAcero, null);
          tubo(deck, E(u, v, H0), E(u, v, H0 + 0.04), 0.26 * M, 12, cAcero, cAcero);
          tubo(deck, E(u, v, H0 + HT - 0.035), E(u, v, H0 + HT), 0.46 * M, 16, cMesa, cMesa);
          const nS = cuatro ? 4 : 2, oc = clamp(Math.round(nS * (0.45 + 0.6 * hz(i, 53))), 0, nS);
          for (let s = 0; s < nS; s++) {
            const a = a0 + TAU * s / nS, cu = u + Math.cos(a) * 0.68, cv = v + Math.sin(a) * 0.68, ca = Math.cos(a), sa = Math.sin(a);
            const sx = (du, dv, h) => E(cu + du * ca - dv * sa, cv + du * sa + dv * ca, H0 + h);
            cara(deck, [sx(-0.21, -0.21, 0.46), sx(0.21, -0.21, 0.46), sx(0.21, 0.21, 0.46), sx(-0.21, 0.21, 0.46)], cSilla, [0, 1, 0]);
            cara(deck, [sx(0.22, -0.21, 0.46), sx(0.22, 0.21, 0.46), sx(0.26, 0.21, 0.92), sx(0.26, -0.21, 0.92)], cSilla.clone().multiplyScalar(0.9), refW(-ca, -sa));
            for (const [du, dv] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) tubo(deck, sx(du, dv, 0), sx(du, dv, 0.46), 0.018 * M, 4, cAcero, null);
            if (s < oc) SENT.push([cu, cv, -ca, -sa, 4 + 2 * hz(i * 5 + s, 54), hz(i * 5 + s, 55)]);
            else tubo(deck, E(u - ca * 0.28, v - sa * 0.28, H0 + HT), E(u - ca * 0.28, v - sa * 0.28, H0 + HT + 0.015), 0.11 * M, 10, cMesa.clone().multiplyScalar(1.08), cMesa.clone().multiplyScalar(1.12));
          }
          if (hz(i, 56) < 0.4) {
            const cT = TOLDOS[Math.floor(hz(i, 57) * TOLDOS.length)], R = 1.35, hT = H0 + 2.55;
            tubo(deck, E(u, v, H0 + HT), E(u, v, hT + 0.35), 0.03 * M, 6, cAcero, null);
            for (let k = 0; k < 8; k++) {
              const a = TAU * k / 8, b = TAU * (k + 1) / 8;
              cara(deck, [E(u, v, hT + 0.35), E(u, v, hT + 0.35), E(u + R * Math.cos(b), v + R * Math.sin(b), hT), E(u + R * Math.cos(a), v + R * Math.sin(a), hT)], cT.clone().multiplyScalar(k % 2 ? 0.92 : 1), [0, 1, 0]);
            }
          }
        });
        // guirnaldas: postes al borde de cada terraza y cable hasta la fachada (de noche, focos)
        for (const [a, b] of TER) for (let u = a + 3; u < b; u += 6) {
          twu(acero, u, TV[0] + 0.2, 0.2, u, TV[0] + 0.2, 3.9, 0.05, 8, cAcero, null);
          let prev = null; const n = 8;
          for (let k = 0; k <= n; k++) {
            const q = k / n, v = TV[0] + 0.2 + (VF - TV[0] - 0.2) * q, h = 3.9 + 0.5 * q - 0.6 * Math.sin(Math.PI * q);
            if (prev) twu(acero, u, prev[0], prev[1], u, v, h, 0.012, 3, cOscuro, null);
            prev = [v, h];
            if (k > 0 && k < n) LUCES.push([u, v, h - 0.08, 1, 0.8]);
          }
        }

        // ================= árboles, arbustos, bancas y faroles
        const libre = (u, v, m) => {
          if (Math.hypot(u - FUENTE[0], v - FUENTE[1]) < PLZ + m) return false;
          if (u > JUEGOS[0] - m && u < JUEGOS[1] + m && v > JUEGOS[2] - m && v < JUEGOS[3] + m) return false;
          if (u > PET[0] - m && u < PET[1] + m && v > PET[2] - m && v < PET[3] + m) return false;
          if (FIRE.some(([a, b]) => Math.hypot(u - a, v - b) < 5.6 + m)) return false;
          if (distLazo(u, v) < 1.5 + m && v < 12) return false;
          if (Math.abs(u) < 2.1 + m && v < -PLZ) return false;
          return u > D.u0 + 1.5 && u < D.u1 - 1.5 && v > D.v0 + 1.5 && v < PASEO[0] - 0.5;
        };
        const arbol = (u, v, i, alto) => {
          const ht = alto * (0.85 + 0.35 * hz(i, 22)), rc = ht * (0.3 + 0.1 * hz(i, 23)), tipo = hz(i, 24);
          twu(veg, u, v, 0.05, u, v, ht * 0.62, 0.11 + 0.04 * ht / 6, 12, cTronco, null);
          if (tipo < 0.25) {        // una palma chica: hojas en estrella
            for (let k = 0; k < 7; k++) { const a = TAU * k / 7 + hz(i, 25); gmu(veg, u + Math.cos(a) * 0.9, v + Math.sin(a) * 0.9, ht * 0.62 + 0.2, 1.3, 0.12, 0.35, -a, cHoja3.clone().multiplyScalar(0.9 + 0.15 * hz(i * 7 + k, 26))); }
            return;
          }
          const n = 5 + Math.floor(3 * hz(i, 27));
          for (let j = 0; j < n; j++) {
            const a = TAU * (j / n + hz(i, 28)), rr = j === 0 ? 0 : rc * 0.6, c = [cHoja, cHoja2, cHoja3][(j + i) % 3];
            gmu(veg, u + Math.cos(a) * rr, v + Math.sin(a) * rr, ht * 0.7 + (j === 0 ? rc * 0.5 : rc * 0.1 * hz(i * 9 + j, 29)), rc * 0.85, rc * 0.7, rc * 0.85, a, c.clone().multiplyScalar(0.86 + 0.2 * hz(i * 7 + j, 30)));
          }
        };
        let na = 0;
        for (let i = 0; i < 420 && na < 46; i++) {
          const u = D.u0 + (D.u1 - D.u0) * hz(i, 31), v = D.v0 + (PASEO[0] - D.v0) * hz(i, 32);
          if (!libre(u, v, 2.6)) continue;
          if (Math.abs(u) < 12 && v > -12) continue;   // la vista de la fuente a la fachada queda abierta
          arbol(u, v, i, 4.5 + 4 * hz(i, 33)); na++;
        }
        for (let u = -48; u <= 48; u += 8) if (Math.abs(u) > 9) arbol(u, PASEO[0] - 1.6, 500 + u, 6.5);   // la fila al pie del paseo
        // arbustos en macizos al borde de los senderos
        for (let i = 0, nb = 0; i < 500 && nb < 90; i++) {
          const u = D.u0 + (D.u1 - D.u0) * hz(i, 34), v = D.v0 + (PASEO[0] - D.v0) * hz(i, 35);
          if (!libre(u, v, 0.4)) continue; if (distLazo(u, v) > 3.4 && Math.hypot(u, v - FUENTE[1]) > PLZ + 2.5) continue;
          nb++; gmu(veg, u, v, 0.45, 0.55 + 0.3 * hz(i, 36), 0.45, 0.55, hz(i, 37) * 3, (hz(i, 38) < 0.3 ? cHoja3 : cHoja2).clone().multiplyScalar(0.85 + 0.2 * hz(i, 39)));
        }
        // bancas al borde del lazo y faroles cada tanto
        const FAR = [];
        for (let s = 4, k = 0; s < LTOT - 2; s += 9, k++) {
          const P = enLazo(s); if (P.v > 12) continue;
          const nu = -P.dv, nv = P.du, lado = k % 2 ? 1 : -1, fu = P.u + nu * 2.2 * lado, fv = P.v + nv * 2.2 * lado;
          if (!libre(fu, fv, -1.2) && Math.hypot(fu - FUENTE[0], fv - FUENTE[1]) > PLZ + 0.5) continue;
          if (k % 3 === 0) {
            const a = Math.atan2(-nv * lado, -nu * lado), tu = -Math.sin(a), tv = Math.cos(a);
            const bu = P.u + nu * 2.3 * lado, bv = P.v + nv * 2.3 * lado;
            const B = (s2, d, h) => E(bu + tu * s2 + Math.cos(a) * d, bv + tv * s2 + Math.sin(a) * d, h);
            cara(deck, [B(-1, -0.22, 0.46), B(1, -0.22, 0.46), B(1, 0.22, 0.46), B(-1, 0.22, 0.46)], cMadera, [0, 1, 0]);
            cara(deck, [B(-1, 0.25, 0.5), B(1, 0.25, 0.5), B(1, 0.3, 0.9), B(-1, 0.3, 0.9)], cMadera.clone().multiplyScalar(0.9), refW(-Math.cos(a), -Math.sin(a)));
            for (const e of [-0.85, 0.85]) cara(acero, [B(e - 0.04, -0.2, 0.05), B(e + 0.04, -0.2, 0.05), B(e + 0.04, -0.2, 0.46), B(e - 0.04, -0.2, 0.46)], cAcero, refW(-Math.cos(a), -Math.sin(a)));
          } else FAR.push([fu, fv]);
        }
        for (let u = -44; u <= 44; u += 11) FAR.push([u, PASEO[0] + 0.5]);
        for (let k = 0; k < 6; k++) { const a = TAU * (k + 0.25) / 6; FAR.push([FUENTE[0] + (PLZ - 0.8) * Math.cos(a), FUENTE[1] + (PLZ - 0.8) * Math.sin(a)]); }
        for (const [u, v] of FAR) {
          cil(acero, u, v, 0.14, 0.1, 0.4, cAcero, 10, cAcero);
          cil(acero, u, v, 0.065, 0.4, 4.0, cAcero, 10, null);
          cw(acero, u - 0.2, u + 0.2, v - 0.2, v + 0.2, 4.0, 4.4, noche ? cLuz : cAceroC.clone().lerp(cVidrio, 0.4), { fondo: true });
          cw(acero, u - 0.26, u + 0.26, v - 0.26, v + 0.26, 4.4, 4.48, cAcero);
          LUCES.push([u, v, 4.2, 0, 1]); CHARCOS.push([u, v, 4.5, 0.16]);
        }

        // ================= las mallas fijas
        poner(suelo0, { desfase: 0, textura: 0.5 });
        poner(piso, { desfase: 1, juntas: 1.2 * M, textura: 0.3 });
        poner(deck, { desfase: 2 });
        poner(solido, { desfase: 1 });
        poner(juego, { desfase: 1 });
        poner(veg);
        poner(acero);
        const mVid = poner(vid, { desfase: 2 }); mats.splice(mats.indexOf(mVid.material), 1);
        const extraLuz = [];
        if (vidL.pos.length) { malla.marcarLuz(vidL, 0, 1); const mL = poner(vidL, { desfase: 2, luz: true }); mats.splice(mats.indexOf(mL.material), 1); }
        const mCri = poner(cristal, { alfa: 0.35 }); mats.splice(mats.indexOf(mCri.material), 1);
        const BV = noche ? 1.7 : 1.0;

        // ================= los chorros de la fuente (grupos que se hunden)
        const jet = nueva();
        for (let j = 0; j < NJ; j++) {
          const d0 = jet.pos.length / 3, an = j < NR, cen = j === NJ - 1;
          const a = an ? TAU * j / NR : TAU * (j - NR) / NI, R = cen ? 0 : an ? 4.3 : 2.0, h = HJ(j);
          const u = FUENTE[0] + R * Math.cos(a), v = FUENTE[1] + R * Math.sin(a);
          // el chorro se inclina un poco hacia afuera (el del centro, recto) y remata en una corona de gotas
          const lu = u + (cen ? 0 : 0.35 * Math.cos(a)), lv = v + (cen ? 0 : 0.35 * Math.sin(a));
          twu(jet, u, v, 0.4, lu, lv, 0.45 + h, cen ? 0.32 : 0.16, 12, cChorro, null);
          twu(jet, lu, lv, 0.45 + h, lu, lv, 0.45 + h + 0.25, cen ? 0.2 : 0.1, 8, cChorro.clone().multiplyScalar(1.08), null);
          for (let k = 0; k < (cen ? 8 : 4); k++) {
            const b = TAU * k / (cen ? 8 : 4) + a, rr = cen ? 0.55 : 0.25;
            gmu(jet, lu + rr * Math.cos(b), lv + rr * Math.sin(b), 0.45 + h - 0.15, cen ? 0.3 : 0.17, cen ? 0.45 : 0.28, cen ? 0.3 : 0.17, b, cChorro.clone().multiplyScalar(1.12));
          }
          malla.marcarGrupo(jet, d0, j + 1);
        }
        const matJ = malla.material({ grupos: NJ, desfase: 2, alfa: 0.92 });
        const mJ = malla.poner(jet, matJ, 6);
        // la espuma al pie de los chorros (crece con el baile)
        const esp = nueva();
        disco(esp, FUENTE[0], FUENTE[1], 4.8, 0.47, cChorro.clone().multiplyScalar(0.9), 40, 3.8);
        disco(esp, FUENTE[0], FUENTE[1], 2.5, 0.47, cChorro.clone().multiplyScalar(0.9), 24, 1.5);
        disco(esp, FUENTE[0], FUENTE[1], 0.9, 0.475, cChorro, 16);
        const matE = malla.material({ alfa: 0.6, desfase: 3 });
        const mE = new THREE.Mesh(malla.geometria(esp), matE); mE.frustumCulled = false; mE.renderOrder = 6; scene.add(mE);

        // ================= lo que se mueve en sus grupos: columpios, sube y baja, carrusel, fuego
        const matMov = malla.material(); mats.push(matMov);
        const mesh = (acc, mat, orden = 4) => { const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; return m; };
        const grupo = () => { const g = new THREE.Group(); g.rotation.order = "YXZ"; g.rotation.y = r; g.scale.setScalar(M); scene.add(g); return g; };
        const colocar = (g, u, v, h) => { const P = E(u, v, h); g.position.set(P[0], P[1], P[2]); };
        // un columpio: dos cadenas y el asiento, colgando del travesaño (el pivote en el origen)
        const gSw = (() => { const s = nueva(); const L = SWING.L;
          for (const du of [-0.24, 0.24]) tubo(s, XL(du, -0.05, 0), XL(du, -L, 0), 0.015, 4, cAceroC, null);
          bx(s, XL, -0.28, 0.28, -L - 0.04, -L + 0.04, -0.12, 0.12, cOscuro, { fondo: true });
          return malla.geometria(s); })();
        const SW = SWING.u.map((u) => { const g = grupo(); const m = new THREE.Mesh(gSw, matMov); m.frustumCulled = false; m.renderOrder = 4; g.add(m); colocar(g, u, SWING.v, SWING.H); return g; });
        const gSee = (() => { const s = nueva();
          bx(s, XL, -1.9, 1.9, -0.05, 0.05, -0.17, 0.17, cJuego3, { fondo: true });
          for (const e of [-1.6, 1.6]) { tubo(s, XL(e + 0.3 * Math.sign(-e), 0.05, -0.2), XL(e + 0.3 * Math.sign(-e), 0.45, -0.2), 0.025, 6, cJuego2, null); tubo(s, XL(e + 0.3 * Math.sign(-e), 0.05, 0.2), XL(e + 0.3 * Math.sign(-e), 0.45, 0.2), 0.025, 6, cJuego2, null); tubo(s, XL(e + 0.3 * Math.sign(-e), 0.45, -0.2), XL(e + 0.3 * Math.sign(-e), 0.45, 0.2), 0.025, 6, cJuego2, null); }
          return malla.geometria(s); })();
        const SEE = grupo(); { const m = new THREE.Mesh(gSee, matMov); m.frustumCulled = false; m.renderOrder = 4; SEE.add(m); colocar(SEE, SEESAW.u, SEESAW.v, SEESAW.h); }
        const gCar = (() => { const s = nueva();
          tubo(s, XL(0, 0, 0), XL(0, 0.12, 0), 1.6, 20, cJuego, cJuego.clone().multiplyScalar(1.05));
          tubo(s, XL(0, 0.12, 0), XL(0, 1.05, 0), 0.06, 8, cAceroC, null);
          for (let k = 0; k < 4; k++) { const a = TAU * k / 4; tubo(s, XL(1.4 * Math.cos(a), 0.12, 1.4 * Math.sin(a)), XL(1.4 * Math.cos(a), 0.85, 1.4 * Math.sin(a)), 0.035, 6, cJuego2, null); tubo(s, XL(1.4 * Math.cos(a), 0.85, 1.4 * Math.sin(a)), XL(0, 1.0, 0), 0.03, 6, cJuego2, null); }
          for (let k = 0; k < 4; k++) { const a = TAU * (k + 0.5) / 4; cara(s, [XL(0, 0.125, 0), XL(1.6 * Math.cos(a - 0.3), 0.125, 1.6 * Math.sin(a - 0.3)), XL(1.6 * Math.cos(a + 0.3), 0.125, 1.6 * Math.sin(a + 0.3)), XL(0, 0.125, 0)], cJuego3, [0, 1, 0]); }
          return malla.geometria(s); })();
        const CAR = grupo(); { const m = new THREE.Mesh(gCar, matMov); m.frustumCulled = false; m.renderOrder = 4; CAR.add(m); colocar(CAR, CARR.u, CARR.v, 0.42); }
        // el fuego de cada fire pit: lenguas que se avivan (escala por cuadro)
        const matF = malla.material({ luz: true, desfase: 2 });
        const FUEGO = FIRE.map(([u, v], i) => {
          const s = nueva();
          for (let k = 0; k < 7; k++) { const a = TAU * k / 7 + i, rr = k === 0 ? 0 : 0.42; gema(s, XL(rr * Math.cos(a), 0.3 + (k === 0 ? 0.15 : 0), rr * Math.sin(a)), 0.2, k === 0 ? 0.6 : 0.4, 0.2, a, k === 0 ? cLuz.clone().lerp(cFuego, 0.3) : cFuego); }
          malla.marcarLuz(s, 0, 1);
          const g = grupo(); const m = mesh(s, matF, 5); g.add(m); colocar(g, u, v, 0.5); return g;
        });
        malla.encender && malla.encender(matF, noche ? 1 : 0.55);

        // ================= la gente y los perros
        const usaP = p.personajes !== false && !!MAQ.GENTE;
        const camisas = [tonos.secundario.clone().multiplyScalar(0.85), tonos.muro.clone().multiplyScalar(0.95), tonos.arena.clone(), tonos.techo.clone().multiplyScalar(0.9),
          lin(COL.costa).multiplyScalar(0.85), lin(COL.tierra_media).multiplyScalar(0.8), tonos.bien.clone(), tonos.mal.clone().lerp(tonos.muro, 0.3)];
        const fl = (reparto, n, op) => (!n ? null : usaP ? MAQ.GENTE.flota(ctx, reparto, n, op) : ctx.flota("persona", n, op));
        const ADU = ["vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "universitario", "ejecutiva", "ejecutivo", "anciana", "anciano", "oficinista"];
        const NIN = ["nino", "nina"];
        // los comensales de las terrazas
        const COM = ["ejecutiva", "ejecutivo", "vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "oficinista", "anciana"];
        const flCom = fl((j) => COM[Math.floor(hz(j, 71) * COM.length)], SENT.length, { tamano: K, orden: 6, semilla: (p.semilla | 0) % 991, pieza: p.id,
          color: (j) => camisas[(j + p.semilla) % camisas.length],
          pose: (j) => ({ nombre: "sentado_sorber", banco: false, mesa: HT, tazax: 0.5, periodo: SENT[j][4], fase: SENT[j][5] }) });
        // quienes pasean por el lazo (cada cuarto, un niño junto a quien va delante: familias); los primeros, con su perro
        const NG = clamp(p.gente | 0, 0, 40), PAS = [];
        for (let j = 0; j < NG; j++) {
          const fam = j % 4 === 1;
          PAS.push(fam ? { fam: true } : { s0: hz(j, 72) * LTOT, vel: 1.0 + 0.3 * hz(j, 73), dir: hz(j, 74) < 0.5 ? 1 : -1, lado: (hz(j, 75) - 0.5) * 1.2 });
        }
        const estPas = (j, t) => {
          const P = PAS[j];
          if (P.fam) { const Q = PAS[j - 1], e = enLazo(Q.s0 + Q.dir * Q.vel * t), d = Q.dir; return { u: e.u - e.dv * d * (Q.lado + 0.85 * d), v: e.v + e.du * d * (Q.lado + 0.85 * d), du: e.du * d, dv: e.dv * d, vel: Q.vel }; }
          const e = enLazo(P.s0 + P.dir * P.vel * t);
          return { u: e.u - e.dv * P.dir * P.lado, v: e.v + e.du * P.dir * P.lado, du: e.du * P.dir, dv: e.dv * P.dir, vel: P.vel };
        };
        const flPas = fl((j) => (PAS[j].fam ? NIN[j % 2] : ADU[Math.floor(hz(j, 76) * ADU.length)]), NG, { tamano: K, orden: 6, semilla: ((p.semilla | 0) + 13) % 991, pieza: p.id,
          color: (j) => camisas[(j * 3 + p.semilla) % camisas.length], pose: () => "caminar" });
        // los quietos: frente a la fuente, mirando a los niños en los juegos, dueños en el pet park, sentados en los fire pits
        const QUI = [];   // [u, v, du, dv, pose, h, tipo]
        if (NG > 0) {
          for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.42 + 0.1 * hz(k, 77), R = FUENTE[2] + 1.6 + 0.6 * hz(k, 78); QUI.push([FUENTE[0] + R * Math.cos(a), FUENTE[1] + R * Math.sin(a), -Math.cos(a), -Math.sin(a), k % 3 === 1 ? "hablar" : "de_pie", 0.14, k % 3 === 2 ? NIN[k % 2] : ADU[Math.floor(hz(k, 79) * ADU.length)]]); }
          for (let k = 0; k < 2; k++) QUI.push([27 + 6 * k, JUEGOS[3] + 1.3, 0, -1, "sentado", 0.0, ADU[(k * 3 + 1) % ADU.length], true]);
          QUI.push([23, -15, 1, 0, "de_pie", 0.16, ADU[4]]);
          // los dueños dentro del pet park (dueñas y dueños), mirando a sus perros
          for (const [u, v, tp, ps] of [[-39.5, -9.8, 0, "de_pie"], [-30.2, -10.4, 2, "hablar"], [-42.6, -15.2, 3, "de_pie"]]) {
            const du = -36 - u, dv = -16.5 - v, n = Math.hypot(du, dv) || 1;
            QUI.push([u, v, du / n, dv / n, ps, 0.13, ADU[tp]]);
          }
          const nF = Math.min(FBANCA.length, 10);
          for (let k = 0; k < nF; k++) { if (hz(k, 80) < 0.3) continue; const [u, v, a] = FBANCA[k]; QUI.push([u, v, -Math.cos(a), -Math.sin(a), "sentado", 0.0, ADU[Math.floor(hz(k, 81) * ADU.length)], true]); }
        }
        const flQui = fl((j) => QUI[j][6], QUI.length, { tamano: K, orden: 6, semilla: ((p.semilla | 0) + 29) % 991, pieza: p.id,
          color: (j) => camisas[(j * 5 + 1 + p.semilla) % camisas.length], pose: (j) => (QUI[j][4] === "sentado" ? { nombre: "sentado", banco: false } : QUI[j][4]) });
        // los niños de los juegos: dos en los columpios, dos en el sube y baja, los demás corren entre los juegos
        const NN = clamp(p.ninos | 0, 0, 16), NIN_J = [];
        for (let j = 0; j < NN; j++) {
          if (j < 2) NIN_J.push({ q: "columpio", i: j });
          else if (j < 4) NIN_J.push({ q: "subeybaja", e: j === 2 ? -1.55 : 1.55 });
          else NIN_J.push({ q: "corre", cu: 25 + 15 * hz(j, 82), cv: -24 + 13 * hz(j, 83), ru: 1.8 + 1.6 * hz(j, 84), rv: 1.2 + 1.2 * hz(j, 85), w: (hz(j, 86) < 0.5 ? 1 : -1) * (0.35 + 0.2 * hz(j, 87)), f: TAU * hz(j, 88) });
        }
        const estNin = (j, t) => {
          const N = NIN_J[j];
          if (N.q === "columpio") { const th = columpio(N.i, t), L = SWING.L; return { u: SWING.u[N.i], v: SWING.v + L * Math.sin(th) - 0.1, h: L * (1 - Math.cos(th)) + 0.2, du: 0, dv: 1, vel: 0, sent: true }; }
          if (N.q === "subeybaja") { const ph = subeybaja(t), x = N.e; return { u: SEESAW.u + x * Math.cos(ph), v: SEESAW.v, h: SEESAW.h + x * Math.sin(ph) - 0.26, du: -Math.sign(x), dv: 0, vel: 0, sent: true }; }
          const a = N.f + N.w * t;
          let u = N.cu + N.ru * Math.cos(a), v = N.cv + N.rv * Math.sin(a);
          u = clamp(u, JUEGOS[0] + 0.8, JUEGOS[1] - 0.8); v = clamp(v, JUEGOS[2] + 0.8, JUEGOS[3] - 0.8);
          const du = -N.ru * Math.sin(a) * Math.sign(N.w), dv = N.rv * Math.cos(a) * Math.sign(N.w), n = Math.hypot(du, dv) || 1;
          return { u, v, h: 0.16, du: du / n, dv: dv / n, vel: Math.abs(N.w) * Math.hypot(N.ru, N.rv) * 0.75 };
        };
        const flNin = fl((j) => NIN[(j + (p.semilla | 0)) % 2], NN, { tamano: K, orden: 6, semilla: ((p.semilla | 0) + 47) % 991, pieza: p.id,
          color: (j) => camisas[(j * 7 + 2 + p.semilla) % camisas.length],
          pose: (j) => (NIN_J[j].q === "corre" ? "caminar" : { nombre: "sentado", banco: false }) });
        // los perros: los primeros pasean junto a su dueño en el lazo; los demás, en el pet park
        const NP = clamp(p.perros | 0, 0, 10), PER = [];
        const conDueno = PAS.map((P, j) => (!P.fam ? j : -1)).filter((j) => j >= 0).slice(0, Math.min(2, Math.floor(NP / 3)));
        for (let k = 0; k < NP; k++) {
          if (k < conDueno.length) PER.push({ q: "paseo", j: conDueno[k] });
          else {
            const m = k - conDueno.length, z = m % 4;
            if (z === 3) PER.push({ q: "quieto", u: BEBE[0] + 1.3, v: BEBE[1] + 0.2, du: -1, dv: 0, pose: "comer" });
            else if (z === 2 && m > 3) PER.push({ q: "quieto", u: -43 + 2 * hz(k, 89), v: -22 + 3 * hz(k, 90), du: 1, dv: 0.3, pose: "echado" });
            else PER.push({ q: "trota", cu: -35 + 4 * (hz(k, 91) - 0.5), cv: -16 + 4 * (hz(k, 92) - 0.5), ru: 5 + 3 * hz(k, 93), rv: 3.5 + 2.5 * hz(k, 94), w: (k % 2 ? 1 : -1) * (0.28 + 0.12 * hz(k, 95)), f: TAU * hz(k, 96) });
          }
        }
        const estPer = (k, t) => {
          const P = PER[k];
          if (P.q === "paseo") { const e = estPas(P.j, t); return { u: e.u - e.dv * 0.9 + e.du * 0.5, v: e.v + e.du * 0.9 + e.dv * 0.5, du: e.du, dv: e.dv, vel: e.vel, pose: "caminar", h: 0.13 }; }
          if (P.q === "quieto") return { u: P.u, v: P.v, du: P.du, dv: P.dv, vel: 0, pose: P.pose, h: 0.13 };
          const a = P.f + P.w * t, u = P.cu + P.ru * Math.cos(a), v = P.cv + P.rv * Math.sin(a);
          const du = -P.ru * Math.sin(a) * Math.sign(P.w), dv = P.rv * Math.cos(a) * Math.sign(P.w), n = Math.hypot(du, dv) || 1;
          return { u, v, du: du / n, dv: dv / n, vel: Math.abs(P.w) * Math.hypot(P.ru, P.rv) * 0.7, pose: "trotar", h: 0.13 };
        };
        const flPer = NP ? ctx.flota("perro", NP, { tamano: K, orden: 6, semilla: ((p.semilla | 0) + 5) % 991, pieza: p.id, pose: (k, tc) => estPer(k, tc).pose }) : null;

        // ================= de noche: charcos de luz
        if (noche) {
          const ch = nueva();
          const charco = (u, v, R, kk) => {
            const n = 20, q = ch.pos.length / 3, nuc = cLuz.clone().multiplyScalar(kk);
            const C = E(u, v, 0.2); ch.pos.push(C[0], C[1], C[2]); ch.col.push(nuc.r, nuc.g, nuc.b);
            for (let i = 0; i < n; i++) { const a = TAU * i / n, P = E(u + R * Math.cos(a), v + R * Math.sin(a), 0.2); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
          };
          for (const [u, v, R, kk] of CHARCOS) charco(u, v, R, kk);
          for (const [a, b] of LOC) charco((a + b) / 2, VF - 3, 7, 0.14);
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC);
        }
        // las luces que brillan (puntos)
        const NL = LUCES.length;
        const gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        LUCES.forEach(([u, v, h, cl, a], i) => { posP.set(E(u, v, h), i * 3); aP[i * 2] = noche ? a : 0; aP[i * 2 + 1] = cl; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " float m = aK.y < 0.5 ? 2.4 : (aK.y < 1.5 ? 0.55 : 3.2); gl_PointSize = aK.x > 0.0 ? clamp(m * uTam * uPx / max(1e-3, -mv.z), 1.5, 64.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);

        const st = { id: p.id, p, M, r, ux, uy, W, E, noche, mats, vidrios: [mVid.material], BV, matJ, matE, colocar,
          SW, SEE, CAR, FUEGO, flCom, SENT, flPas, estPas, NG, flQui, QUI, flNin, estNin, NN, flPer, estPer, NP, matP, aP, gP, LUCES,
          bailar0: clamp(p.bailar === undefined ? 1 : +p.bailar, 0, 1), bailar: 0 };
        MAQ.PARQUEMALL.piezas[p.id] = { estado: () => ({ bailar: st.bailar }), W, E };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.4 * kb;
        for (const m of s.vidrios) m.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        const { W, ux, uy, E, colocar, M } = s;
        // ---- la fuente: la fase «bailar» manda (0 si nadie la escribe: entonces el parámetro)
        const f = typeof ctx.fase === "function" ? ctx.fase(s.id, "bailar") || 0 : 0;
        const bb = f > 0 ? clamp(f, 0, 1) : s.bailar0;
        s.bailar = bb;
        for (let j = 0; j < NJ; j++) malla.hundir(s.matJ, j + 1, (1 - chorro(j, t, bb)) * (HJ(j) + 0.25) * M);
        if (s.matE.uniforms && s.matE.uniforms.uAlfa) s.matE.uniforms.uAlfa.value = 0.25 + 0.45 * bb;
        // ---- columpios, sube y baja, carrusel, fuego
        s.SW.forEach((g, i) => { g.rotation.x = columpio(i, t); });
        s.SEE.rotation.z = subeybaja(t);
        s.CAR.rotation.y = s.r + 0.55 * t;
        s.FUEGO.forEach((g, i) => { const k = 0.85 + 0.18 * Math.sin(t * 7.1 + i * 2) + 0.08 * Math.sin(t * 13.3 + i); g.scale.set(M * (0.95 + 0.06 * Math.sin(t * 5 + i)), M * k, M * (0.95 + 0.06 * Math.cos(t * 5.7 + i))); });
        if (s.noche) {
          s.LUCES.forEach(([, , , cl, a], j) => { if (cl === 2) s.aP[j * 2] = a * (0.8 + 0.2 * Math.sin(t * 8.3 + j)); });
          s.gP.attributes.aK.needsUpdate = true;
        }
        // ---- la gente
        const pon = (fl, j, u, v, du, dv, vel, h) => { const [x, y] = W(u, v); fl.poner(j, x, y, du * ux - dv * uy, du * uy + dv * ux, 1, 0, vel, { z: E(u, v, h)[1] }); };
        if (s.flCom) { s.SENT.forEach((q, j) => pon(s.flCom, j, q[0], q[1], q[2], q[3], 0, 0.2)); s.flCom.listo(); }
        if (s.flPas) { for (let j = 0; j < s.NG; j++) { const e = s.estPas(j, t); pon(s.flPas, j, e.u, e.v, e.du, e.dv, e.vel, 0.12); } s.flPas.listo(); }
        if (s.flQui) { s.QUI.forEach((q, j) => pon(s.flQui, j, q[0], q[1], q[2], q[3], 0, q[5])); s.flQui.listo(); }
        if (s.flNin) { for (let j = 0; j < s.NN; j++) { const e = s.estNin(j, t); pon(s.flNin, j, e.u, e.v, e.du, e.dv, e.vel, e.h); } s.flNin.listo(); }
        if (s.flPer) { for (let k = 0; k < s.NP; k++) { const e = s.estPer(k, t); pon(s.flPer, k, e.u, e.v, e.du, e.dv, e.vel, e.h); } s.flPer.listo(); }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
