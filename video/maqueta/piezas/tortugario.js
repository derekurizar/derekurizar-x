// Pieza «tortugario» (ficha: tortugario.json; reglas: scripts/maqueta_tipos/tortugario.py): un tortugario GENÉRICO del
// Pacífico junto a la playa, como escenario. Centrada en `lugar` (el centro del vivero) y orientada por `rumbo` (u: del
// vivero hacia el mar, perpendicular a la costa; v: a su izquierda, a lo largo de la costa). Todo en METROS × `tamano`.
// - Lo verificado (referencia visual del brief): vivero rectangular con suelo de arena, paredes de media altura con grandes
//   huecos de ventilación (block calado y malla de acero, como visual genérico) y techo abierto de sombra (sarán oscuro);
//   cerca de la duna, detrás de la franja de arena y perpendicular a la costa; huecos de unos 30 cm donde se siembran los
//   huevos; dos o más guardarrecursos (ropa de trabajo neutra, sin insignia); un kiosco frente a la playa; recipientes
//   grandes genéricos junto al cuarto donde se resguardan las crías; playa plana de arena negra volcánica, duna baja con
//   vegetación escasa y, más atrás, casas, cultivos y bosque seco.
// - Lo genérico (sin afirmar): el número de huecos y de hileras, las estacas (marcadores lisos, sin texto ni rótulo), la
//   forma del kiosco y del cuarto, los troncos varados. Sin palmeras ni hilera de árboles junto a la arena, sin farolas;
//   sin cubetas, bolsas ni herramientas: los guardarrecursos llegan, se agachan junto al hueco y los huevos bajan a él.
// - Corte de maqueta: el techo de sombra cubre la parte de atrás (`techo`, 0–1 del largo); adelante, solo su armazón.
// Lo que se mueve (puro de t): la fase «sembrar» (0–1; el parámetro si nadie la escribe) trae a los guardarrecursos de la
// playa por la entrada (primer 10 %) y siembra HUECO POR HUECO, hilera por hilera: se cava (el hoyo y su montón), bajan los
// huevos, se tapa (el montículo) y se clava la estaca; cada guardarrecursos lleva sus huecos y camina al siguiente. La fase
// «emerger» (0–1) mueve la arena del hueco `hueco_emerger` y salen las crías, que se arrastran alrededor. Las olas llegan y
// se hunden en la arena; las crías aletean. De noche: la luz del kiosco (la playa, sin luces propias).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // la traza (la misma en tortugario.py)
  const R_LUGAR = 60;
  const U0 = -6.5, U1 = 6.5, V0 = -4.5, V1 = 4.5;
  const HILERAS_V = [0.9, -0.9, 2.0, -2.0, 3.1, -3.1], COL_U0 = -5.4, COL_PASO = 0.8, NCOL = 12, NSLOT = HILERAS_V.length * NCOL;
  const H_TECHO = 2.4, H_BLOCK = 0.6, H_MALLA = 1.4, PUERTA = 0.75;
  const ARRIBO = 0.1;                     // la parte de «sembrar» en la que llegan desde la playa
  const slotUV = (i) => { const k = Math.max(0, Math.min(NSLOT - 1, i | 0)); return [COL_U0 + COL_PASO * (k % NCOL), HILERAS_V[Math.floor(k / NCOL)]]; };
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fr = (x) => x - Math.floor(x);
  const c01 = (x) => Math.min(1, Math.max(0, x));

  MAQ.TORTUGARIO = MAQ.TORTUGARIO || { piezas: {} };
  MAQ.TORTUGARIO.slotUV = slotUV;
  MAQ.TORTUGARIO.NSLOT = NSLOT;

  MAQ.PIEZAS.tortugario = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cArena = tonos.asfalto.clone().lerp(tonos.arena, 0.28).lerp(lin(COL.tierra_media), 0.08).multiplyScalar(oscuro ? 1.25 : 0.95);
      const cArenaMoj = cArena.clone().lerp(tonos.agua, 0.18).multiplyScalar(0.72);
      const cArenaViv = cArena.clone().lerp(tonos.arena, 0.12).multiplyScalar(1.12);
      const cSurco = cArenaViv.clone().multiplyScalar(0.84);
      const cDuna = cArena.clone().lerp(tonos.arena, 0.08).multiplyScalar(1.05);
      const cTierra = lin(COL.tierra_media).lerp(cArena, 0.45).multiplyScalar(oscuro ? 1 : 0.8);
      const cMonte = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 1.05 : 0.7);
      const cSeco = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(oscuro ? 1.0 : 0.72);
      const cRastrera = tonos.verde.clone().lerp(tonos.campo, 0.3).multiplyScalar(oscuro ? 1.1 : 0.8);
      const cTronco = tonos.linea.clone().lerp(lin(COL.tierra_media), 0.4).lerp(tonos.muro, 0.15);
      const cVarado = tonos.muro.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(0.85);
      const cCultivo = tonos.verde.clone().lerp(tonos.campo, 0.4).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cMar = tonos.agua.clone().multiplyScalar(oscuro ? 1 : 0.92), cMarHondo = tonos.agua.clone().lerp(lin(COL.mar_hondo || COL.mar || COL.costa), 0.45).multiplyScalar(0.8);
      const cEspuma = lin(COL.luz).lerp(tonos.agua, 0.25);
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.35);
      const cJunta = cBlock.clone().lerp(tonos.linea, 0.4);
      const cMetal = tonos.pavimento.clone().lerp(tonos.linea, 0.35);
      const cMalla = tonos.linea.clone().lerp(tonos.pavimento, 0.45);
      const cSaran = tonos.linea.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(oscuro ? 0.9 : 0.55);
      const cSaranB = cSaran.clone().multiplyScalar(0.75);
      const cMadera = tonos.linea.clone().lerp(tonos.techo, 0.45).lerp(lin(COL.tierra_media), 0.2);
      const cEstaca = cMadera.clone().lerp(tonos.arena, 0.25).multiplyScalar(1.15);
      const cPaja = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(0.92);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(0.95);
      const cMuroCasa = tonos.muro.clone().lerp(tonos.arena, 0.15);
      const cTecho = tonos.techo.clone();
      const cTina = tonos.pavimento.clone().lerp(tonos.secundario, 0.35);
      const cHueco = tonos.asfalto.clone().lerp(tonos.linea, 0.5).multiplyScalar(0.35);
      const cHuevo = lin(COL.luz).lerp(tonos.arena, 0.25);
      const cCria = tonos.linea.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.55);
      const cCriaB = cCria.clone().lerp(tonos.muro, 0.25);
      const cLuz = lin(COL.luces);
      const UP = [0, 1, 0];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        const rb = r2 === undefined ? r : r2;
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
        }
      };
      const gema = (acc, tri, P, rx, ry, rz, rot, col, plana = 0) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
        for (let i = 0; i < tri.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * rx, y = tri[i + j + 1] * ry, z = tri[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1;
          cc.copy(col).multiplyScalar(plana + (1 - plana) * sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const K = p.tamano || 1, M = metros(1) * K;
        const r = (p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla || 1) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const Y0 = ctx.altura(p.x, p.y);
        const P3 = (u, v, h) => { const [x, y] = W2(u, v); return [x, Y0 + h * M, -y]; };
        // local: la misma orientación sin la traslación (para lo que se mueve con mesh.position)
        const L3 = (u, v, h) => { const [dx, dy] = D2(u, v); return [dx * M, h * M, -dy * M]; };
        const dirL = (du, dv) => { const [dx, dy] = D2(du, dv); return [dx, 0, -dy]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // el suelo (m sobre el piso del lugar): la duna baja detrás del vivero, la llanura de atrás, la playa que baja apenas al mar
        const hSuelo = (u, v) => {
          const duna = 1.5 * Math.exp(-Math.pow((u + 17) / 5.5, 2)) * (0.7 + 0.6 * ruido(v + 300, u, 9, 31));
          const atras = 0.5 * lisa(-12, -26, u) * (0.8 + 0.4 * ruido(u, v, 14, 32));
          const playa = -0.1 * lisa(9, 30, u);
          const rizo = 0.015 * (ruido(u, v, 1.6, 34) - 0.5) * (1 - lisa(14, 22, u));
          const viv = (u > U0 - 2 && u < U1 + 2 && v > V0 - 2 && v < V1 + 2) ? 0 : 1;
          return duna + atras + playa + rizo * viv;
        };
        const E = (u, v, h) => P3(u, v, hSuelo(u, v) + h);
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), piso = malla.nueva(), mar = malla.nueva(), solido = malla.nueva(), malla_ = malla.nueva();
        const veg = malla.nueva(), saran = malla.nueva(), focos = malla.nueva();
        // una caja alineada con el vivero (u0..u1, v0..v1, h0..h1 en metros sobre el piso)
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, base) => {
          const F = base || P3, C = [(u0 + u1) / 2, (v0 + v1) / 2];
          const fz = [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]];
          for (const [[pa, pb], [qa, qb]] of fz) cara(acc, [F(pa, pb, h0), F(qa, qb, h0), F(qa, qb, h1), F(pa, pb, h1)], col, dirL((pa + qa) / 2 - C[0], (pb + qb) / 2 - C[1]));
          cara(acc, [F(u0, v0, h1), F(u1, v0, h1), F(u1, v1, h1), F(u0, v1, h1)], col.clone().multiplyScalar(1.06), UP);
        };
        // una caja girada (centro u, v; largo a lo largo de (du, dv))
        const cajaR = (acc, u, v, du, dv, la, an, h0, h1, col, base) => {
          const n = Math.hypot(du, dv) || 1, a = [du / n, dv / n], b = [-a[1], a[0]], F = base || P3;
          const Q = (s, w, h) => F(u + a[0] * s + b[0] * w, v + a[1] * s + b[1] * w, h);
          const L = la / 2, A = an / 2;
          cara(acc, [Q(-L, -A, h0), Q(L, -A, h0), Q(L, -A, h1), Q(-L, -A, h1)], col, dirL(-b[0], -b[1]));
          cara(acc, [Q(L, A, h0), Q(-L, A, h0), Q(-L, A, h1), Q(L, A, h1)], col, dirL(b[0], b[1]));
          cara(acc, [Q(L, -A, h0), Q(L, A, h0), Q(L, A, h1), Q(L, -A, h1)], col, dirL(a[0], a[1]));
          cara(acc, [Q(-L, A, h0), Q(-L, -A, h0), Q(-L, -A, h1), Q(-L, A, h1)], col, dirL(-a[0], -a[1]));
          cara(acc, [Q(-L, -A, h1), Q(L, -A, h1), Q(L, A, h1), Q(-L, A, h1)], col.clone().multiplyScalar(1.06), UP);
        };

        // ================= el suelo: arena negra de la playa, la duna, la llanura de atrás (cuadrícula de 2 m)
        {
          const UA = -R_LUGAR, UB = 34, VA = -R_LUGAR, VB = R_LUGAR, PS = 2;
          for (let u = UA; u < UB; u += PS) for (let v = VA; v < VB; v += PS) {
            const uc = u + PS / 2, vc = v + PS / 2;
            if (Math.hypot(Math.min(uc, 0), vc) > R_LUGAR + 2) continue;
            const hu = hSuelo(uc, vc), mojado = lisa(15, 21, uc), atras = lisa(-22, -30, uc);
            const col = cArena.clone().lerp(cArenaMoj, mojado).lerp(cTierra, atras * 0.8).lerp(cDuna, lisa(-9, -13, uc) * (1 - atras))
              .multiplyScalar(0.93 + 0.12 * ruido(uc, vc, 5, 40) + 0.05 * (hu > 0.6 ? 1 : 0));
            const Q = (a, b) => P3(a, b, hSuelo(a, b));
            cara(suelo, [Q(u, v), Q(u + PS, v), Q(u + PS, v + PS), Q(u, v + PS)], col, UP);
          }
          // el mar: del borde de la playa hacia afuera, más hondo a lo lejos
          for (let u = 17; u < 72; u += 3) for (let v = -R_LUGAR; v < R_LUGAR; v += 6) {
            const k0 = lisa(20, 60, u), k1 = lisa(20, 60, u + 3);
            const c0 = cMar.clone().lerp(cMarHondo, k0), c1 = cMar.clone().lerp(cMarHondo, k1);
            const q = mar.pos.length / 3, l = sombra(0, 1, 0);
            for (const [a, b, c] of [[u, v, c0], [u + 3, v, c1], [u + 3, v + 6, c1], [u, v + 6, c0]]) {
              const P = P3(a, b, -0.06); mar.pos.push(P[0], P[1], P[2]); mar.col.push(c.r * l, c.g * l, c.b * l);
            }
            mar.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
          // troncos varados en la playa
          for (let i = 0; i < 6; i++) {
            const u = 10 + 9 * hz(i, 41), v = -40 + 80 * hz(i, 42), a = hz(i, 43) * TAU, l = 1.2 + 2.2 * hz(i, 44), rr = 0.08 + 0.08 * hz(i, 45);
            if (Math.abs(v) < 12 && u < 14) continue;
            const A = E(u - Math.cos(a) * l / 2, v - Math.sin(a) * l / 2, rr * 0.7), B = E(u + Math.cos(a) * l / 2, v + Math.sin(a) * l / 2, rr * 0.7);
            tubo(solido, A, B, rr * M, 8, cVarado.clone().multiplyScalar(0.85 + 0.25 * hz(i, 46)), rr * M * 0.7);
          }
          // la duna: matas bajas y rastreras (escasas)
          for (let i = 0; i < 90; i++) {
            const u = -24 + 14 * hz(i, 50), v = -55 + 110 * hz(i, 51);
            if (hz(i, 52) < 0.35) continue;
            const s = 0.3 + 0.7 * hz(i, 53), B = E(u, v, 0);
            if (hz(i, 54) < 0.55) gema(veg, ico, [B[0], B[1] + 0.25 * s * M, B[2]], 0.55 * s * M, 0.35 * s * M, 0.5 * s * M, hz(i, 55) * 3, cMonte.clone().multiplyScalar(0.8 + 0.35 * hz(i, 56)), 0.25);
            else gema(veg, ico, [B[0], B[1] + 0.03 * M, B[2]], 1.1 * s * M, 0.07 * M, 0.8 * s * M, hz(i, 57) * 3, cRastrera.clone().multiplyScalar(0.8 + 0.3 * hz(i, 58)), 0.4);
          }
          // atrás: bosque seco disperso (copas ralas), cultivos en surcos y unas casas
          const libre = (u, v) => !((u < -30 && u > -52 && v > 16 && v < 40) || (u < -30 && u > -50 && v < -20 && v > -42));
          for (let i = 0; i < 80; i++) {
            const u = -27 - 30 * hz(i, 60), v = -56 + 112 * hz(i, 61);
            if (!libre(u, v) || Math.hypot(u, v) > R_LUGAR - 1) continue;
            const s = 0.7 + 0.6 * hz(i, 62), B = E(u, v, 0), h = 3.4 * s;
            tubo(solido, B, [B[0], B[1] + h * 0.7 * M, B[2]], 0.12 * s * M, 6, cTronco, 0.08 * s * M);
            const nc = 2 + Math.floor(hz(i, 63) * 2);
            for (let j = 0; j < nc; j++) {
              const a = hz(i * 7 + j, 64) * TAU, d = 0.7 * s;
              gema(veg, ico, [B[0] + Math.cos(a) * d * M, B[1] + (h * 0.75 + 0.4 * j) * M, B[2] + Math.sin(a) * d * M], 1.3 * s * M, 0.8 * s * M, 1.2 * s * M, hz(i, 65 + j) * 3,
                cSeco.clone().lerp(cMonte, hz(i, 68) * 0.5).multiplyScalar(0.8 + 0.3 * hz(i * 3 + j, 69)), 0.25);
            }
          }
          const surcos = (u0, u1, v0, v1) => {
            for (let v = v0; v < v1; v += 1.2) {
              const A = (u) => E(u, v, 0.04), B = (u) => E(u, v + 0.55, 0.04);
              cara(veg, [A(u0), A(u1), B(u1), B(u0)], cCultivo.clone().multiplyScalar(0.85 + 0.25 * hz(Math.round(v * 10), 70)), UP);
            }
          };
          surcos(-50, -31, 17, 39); surcos(-49, -31, -41, -21);
          const casas = [[-36, 8, 0.2], [-42, -12, -0.3], [-48, 2, 0.5], [-38, 46, 0.1], [-52, -48, -0.2], [-44, 50, 0.7]];
          casas.forEach(([u, v, g], i) => {
            if (Math.hypot(u, v) > R_LUGAR - 3) return;
            const la = 6 + 2 * hz(i, 71), an = 4.5 + hz(i, 72), du = Math.cos(g), dv = Math.sin(g), B = (a, b, h) => E(a, b, h);
            cajaR(solido, u, v, du, dv, la, an, -0.2, 2.6, cMuroCasa.clone().multiplyScalar(0.9 + 0.2 * hz(i, 73)), B);
            const hb = 2.6, hc = 3.7, n = [-dv, du];
            const Q = (s, w, h) => E(u + du * s + n[0] * w, v + dv * s + n[1] * w, h);
            const L = la / 2 + 0.4, A = an / 2 + 0.4;
            cara(solido, [Q(-L, -A, hb), Q(L, -A, hb), Q(L, 0, hc), Q(-L, 0, hc)], cTecho, dirL(-n[0], -n[1]).map((x, j) => (j === 1 ? 1 : x)));
            cara(solido, [Q(L, A, hb), Q(-L, A, hb), Q(-L, 0, hc), Q(L, 0, hc)], cTecho.clone().multiplyScalar(0.9), dirL(n[0], n[1]).map((x, j) => (j === 1 ? 1 : x)));
          });
        }

        // ================= el vivero: el piso de arena rastrillada con sus surcos y la vereda de en medio
        {
          cara(piso, [P3(U0, V0, 0.006), P3(U1, V0, 0.006), P3(U1, V1, 0.006), P3(U0, V1, 0.006)], cArenaViv, UP);
          for (let v = V0 + 0.2; v < V1 - 0.2; v += 0.36) {
            if (Math.abs(v) < 0.45) continue;
            cara(piso, [P3(U0 + 0.15, v, 0.009), P3(U1 - 0.15, v, 0.009), P3(U1 - 0.15, v + 0.06, 0.009), P3(U0 + 0.15, v + 0.06, 0.009)], cSurco, UP);
          }
          // la vereda pisada de la entrada al fondo
          cara(piso, [P3(U0 + 0.3, -0.4, 0.01), P3(U1 + 3, -0.4, 0.01), P3(U1 + 3, 0.4, 0.01), P3(U0 + 0.3, 0.4, 0.01)], cArenaViv.clone().multiplyScalar(0.9), UP);
        }
        // ================= las paredes: block calado a media altura y malla encima, postes; la entrada al frente (u = U1)
        const lados = [[[U0, V0], [U1, V0]], [[U1, V0], [U1, V1]], [[U1, V1], [U0, V1]], [[U0, V1], [U0, V0]]];
        const postes = [];
        lados.forEach(([A, B], li) => {
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]), a = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], nrm = [a[1], -a[0]];
          const enPuerta = (s) => li === 1 && Math.abs(A[1] + a[1] * s) < PUERTA;
          const NB = Math.round(L / 0.4), lb = L / NB, gro = 0.15;
          for (let c = 0; c < 3; c++) for (let b = 0; b < NB; b++) {
            const s = (b + 0.5) * lb + (c === 1 ? lb / 2 : 0);
            if (s > L) continue;
            if (enPuerta(s)) continue;
            if (c === 1 && b % 2 === 1) continue;                    // el calado: un hueco de ventilación cada dos blocks
            const u = A[0] + a[0] * s, v = A[1] + a[1] * s;
            cajaR(solido, u, v, a[0], a[1], lb - 0.018, gro, c * 0.2 + 0.006, c * 0.2 + 0.194, cBlock.clone().multiplyScalar(0.88 + 0.2 * hz(li * 999 + c * 97 + b, 80)));
          }
          // la solera de concreto sobre los block y la junta de abajo
          for (let s = 0; s < L; s += 0.5) {
            const s1 = Math.min(L, s + 0.5);
            if (enPuerta((s + s1) / 2)) continue;
            const u = A[0] + a[0] * (s + s1) / 2, v = A[1] + a[1] * (s + s1) / 2;
            cajaR(solido, u, v, a[0], a[1], s1 - s, gro + 0.03, H_BLOCK, H_BLOCK + 0.06, cJunta.clone().lerp(cBlock, 0.5));
          }
          // postes cada ≈ 2.2 m
          const NP = Math.max(1, Math.round(L / 2.2));
          for (let k = 0; k <= NP; k++) {
            const s = L * k / NP; if (enPuerta(s)) continue;
            postes.push([A[0] + a[0] * s, A[1] + a[1] * s]);
          }
          // la malla de acero: hilos verticales y horizontales entre el block y el pasamanos
          const W = (s, h) => P3(A[0] + a[0] * s, A[1] + a[1] * s, h), dn = dirL(nrm[0], nrm[1]);
          for (let s = 0.05; s < L; s += 0.11) {
            if (enPuerta(s)) continue;
            const w = 0.006;
            cara(malla_, [W(s - w, H_BLOCK + 0.06), W(s + w, H_BLOCK + 0.06), W(s + w, H_MALLA), W(s - w, H_MALLA)], cMalla, dn);
          }
          for (let h = H_BLOCK + 0.16; h < H_MALLA; h += 0.11) {
            let s0 = 0;
            const tramo = (sa, sb) => { if (sb - sa > 0.05) cara(malla_, [W(sa, h - 0.006), W(sb, h - 0.006), W(sb, h + 0.006), W(sa, h + 0.006)], cMalla, dn); };
            if (li === 1) { const sp = (-PUERTA - A[1]) / a[1], sq = (PUERTA - A[1]) / a[1]; tramo(0, Math.min(sp, sq)); tramo(Math.max(sp, sq), L); }
            else tramo(s0, L);
          }
          // el pasamanos de tubo
          const tramos = li === 1 ? [[0, (V0 + V1) / 2 - PUERTA - A[1]], [(V0 + V1) / 2 + PUERTA - A[1], L]] : [[0, L]];
          for (const [sa, sb] of tramos) if (sb - sa > 0.1) tubo(solido, W(sa, H_MALLA), W(sb, H_MALLA), 0.025 * M, 8, cMetal);
        });
        for (const [u, v] of postes) {
          caja(solido, u - 0.04, u + 0.04, v - 0.04, v + 0.04, 0, H_TECHO, cMetal);
          caja(solido, u - 0.12, u + 0.12, v - 0.12, v + 0.12, 0, 0.08, cJunta);      // el dado de concreto
        }
        // la entrada: dos postes con su dintel y la hoja de malla abierta hacia la playa
        {
          for (const sv of [-PUERTA, PUERTA]) caja(solido, U1 - 0.05, U1 + 0.05, sv - 0.05, sv + 0.05, 0, 2.05, cMetal);
          tubo(solido, P3(U1, -PUERTA, 2.05), P3(U1, PUERTA, 2.05), 0.035 * M, 8, cMetal);
          const H0 = [U1 + 0.02, PUERTA], ang = 1.15, la = 2 * PUERTA - 0.08, d = [Math.sin(ang), Math.cos(ang)];
          const Q = (s, h) => P3(H0[0] + d[0] * s, H0[1] - d[1] * s, h);
          for (const h of [0.08, 1.0, 1.9]) tubo(solido, Q(0, h), Q(la, h), 0.02 * M, 6, cMetal);
          for (const s of [0, la]) tubo(solido, Q(s, 0.08), Q(s, 1.9), 0.02 * M, 6, cMetal);
          const dn = dirL(d[1], d[0]);
          for (let s = 0.08; s < la; s += 0.11) cara(malla_, [Q(s - 0.006, 0.1), Q(s + 0.006, 0.1), Q(s + 0.006, 1.88), Q(s - 0.006, 1.88)], cMalla, dn);
          for (let h = 0.2; h < 1.88; h += 0.11) cara(malla_, [Q(0, h - 0.006), Q(la, h - 0.006), Q(la, h + 0.006), Q(0, h + 0.006)], cMalla, dn);
        }
        // ================= el techo de sombra: vigas y alambres; el sarán cubre la parte de atrás (corte de maqueta)
        const NU = 6, cubre = clamp(p.techo === undefined ? 0.5 : +p.techo, 0, 1), uCub = U0 + cubre * (U1 - U0);
        {
          for (let k = 0; k <= NU; k++) {
            const u = U0 + (U1 - U0) * k / NU;
            tubo(solido, P3(u, V0, H_TECHO), P3(u, V1, H_TECHO), 0.04 * M, 8, cMetal);
          }
          for (const v of [V0, V1]) tubo(solido, P3(U0, v, H_TECHO), P3(U1, v, H_TECHO), 0.04 * M, 8, cMetal);
          for (let v = V0 + 1.5; v < V1 - 0.5; v += 1.5) tubo(solido, P3(U0, v, H_TECHO + 0.02), P3(U1, v, H_TECHO + 0.02), 0.01 * M, 5, cMetal);
          if (cubre > 0.01) {
            const du = 0.5, dv = 0.5, sag = (u, v) => {
              const fu = fr((u - U0) / ((U1 - U0) / NU)), fv = fr((v - V0) / 1.5);
              return H_TECHO + 0.035 - 0.07 * Math.sin(Math.PI * fu) * (0.4 + 0.6 * Math.sin(Math.PI * fv));
            };
            for (let u = U0; u < uCub - 1e-6; u += du) for (let v = V0; v < V1 - 1e-6; v += dv) {
              const ua = u, ub = Math.min(uCub, u + du), va = v, vb = Math.min(V1, v + dv);
              cara(saran, [P3(ua, va, sag(ua, va)), P3(ub, va, sag(ub, va)), P3(ub, vb, sag(ub, vb)), P3(ua, vb, sag(ua, vb))],
                cSaran.clone().multiplyScalar(0.9 + 0.15 * hz(Math.round(u * 10) * 131 + Math.round(v * 10), 85)), UP);
            }
            // el dobladillo del borde abierto
            cara(saran, [P3(uCub - 0.06, V0, H_TECHO + 0.03), P3(uCub, V0, H_TECHO + 0.03), P3(uCub, V1, H_TECHO + 0.03), P3(uCub - 0.06, V1, H_TECHO + 0.03)], cSaranB, UP);
          }
        }
        // ================= el cuarto donde se resguardan las crías y los recipientes grandes (genéricos), junto al vivero
        {
          const ua = -6.2, ub = -3.0, va = 5.2, vb = 7.8, hh = 2.3;
          const NB = 8;
          for (let c = 0; c < 11; c++) {
            const h0 = c * 0.2, h1 = Math.min(hh, h0 + 0.194);
            for (const [A, B] of [[[ua, va], [ub, va]], [[ub, va], [ub, vb]], [[ub, vb], [ua, vb]], [[ua, vb], [ua, va]]]) {
              const L = Math.hypot(B[0] - A[0], B[1] - A[1]), a = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
              for (let b = 0; b < NB; b++) {
                const s0 = (b + (c % 2) * 0.5) * L / NB, s1 = Math.min(L, s0 + L / NB - 0.015);
                if (s1 - s0 < 0.05) continue;
                const sm = (s0 + s1) / 2, u = A[0] + a[0] * sm, v = A[1] + a[1] * sm;
                if (Math.abs(u - ub) < 0.01 && Math.abs(v - (va + vb) / 2) < 0.5 && h0 < 1.95) continue;   // la puerta
                cajaR(solido, u, v, a[0], a[1], s1 - s0, 0.14, h0, h1, cBlock.clone().multiplyScalar(0.86 + 0.2 * hz(c * 31 + b, 87)));
              }
            }
          }
          // la puerta cerrada (lámina) y el techo de lámina con su caída
          caja(solido, ub + 0.005, ub + 0.04, (va + vb) / 2 - 0.45, (va + vb) / 2 + 0.45, 0, 1.95, cLamina.clone().multiplyScalar(0.9));
          for (let k = 0; k < 7; k++) {
            const v0 = va - 0.2 + k * (vb - va + 0.4) / 7, v1 = v0 + (vb - va + 0.4) / 7;
            cara(solido, [P3(ua - 0.25, v0, hh + 0.25), P3(ub + 0.3, v0, hh + 0.02), P3(ub + 0.3, v1, hh + 0.02), P3(ua - 0.25, v1, hh + 0.25)], cLamina.clone().multiplyScalar(0.92 + 0.12 * (k % 2)), UP);
          }
          // los recipientes grandes (tinas) frente al cuarto
          [[-2.2, 5.9], [-1.1, 6.6]].forEach(([u, v], i) => {
            const B = P3(u, v, 0), R = 0.42 * M;
            tubo(solido, B, [B[0], B[1] + 0.42 * M, B[2]], R * 0.82, 16, cTina.clone().multiplyScalar(0.95 + 0.1 * i), R);
            tubo(solido, [B[0], B[1] + 0.4 * M, B[2]], [B[0], B[1] + 0.44 * M, B[2]], R * 1.04, 16, cTina.clone().multiplyScalar(1.1));
            const q = solido.pos.length / 3; cara(solido, [[B[0] - R * 0.9, B[1] + 0.3 * M, B[2] - R * 0.9], [B[0] + R * 0.9, B[1] + 0.3 * M, B[2] - R * 0.9], [B[0] + R * 0.9, B[1] + 0.3 * M, B[2] + R * 0.9], [B[0] - R * 0.9, B[1] + 0.3 * M, B[2] + R * 0.9]], cArena.clone().multiplyScalar(0.85), UP);
            void q;
          });
        }
        // ================= el kiosco frente a la playa (genérico): horcones, mostrador, techo de paja a cuatro aguas, bancas
        const kiosco = p.kiosco !== false, KU = 11, KV = -8, KL = 1.6;
        if (kiosco) {
          for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tubo(solido, P3(KU + su * KL, KV + sv * KL, 0), P3(KU + su * KL, KV + sv * KL, 2.4), 0.07 * M, 8, cMadera);
          caja(solido, KU - KL, KU + KL, KV - KL - 0.05, KV - KL + 0.05, 0, 1.0, cMadera.clone().multiplyScalar(1.1));
          caja(solido, KU - KL - 0.05, KU - KL + 0.05, KV - KL, KV + KL, 0, 1.0, cMadera.clone().multiplyScalar(1.0));
          caja(solido, KU - KL, KU + KL, KV + KL - 0.05, KV + KL + 0.05, 0, 1.0, cMadera.clone().multiplyScalar(1.05));
          caja(solido, KU + KL - 0.3, KU + KL + 0.15, KV - KL, KV + KL, 0.95, 1.05, cMadera.clone().multiplyScalar(1.2));    // el mostrador
          caja(solido, KU - KL + 0.1, KU + 0.6, KV - KL + 0.1, KV + KL - 0.1, 0.0, 0.03, cMadera.clone().multiplyScalar(0.8)); // el entablado
          const T = 3.5, A = KL + 0.6, hE = 2.3;
          const ap = [P3(KU - A, KV - A, hE), P3(KU + A, KV - A, hE), P3(KU + A, KV + A, hE), P3(KU - A, KV + A, hE)], cima = P3(KU, KV, T);
          for (let k = 0; k < 4; k++) {
            const a = ap[k], b = ap[(k + 1) % 4];
            for (let j = 0; j < 4; j++) {   // la paja en hiladas
              const f0 = j / 4, f1 = (j + 1) / 4, L = (P, f) => [P[0] + (cima[0] - P[0]) * f, P[1] + (cima[1] - P[1]) * f, P[2] + (cima[2] - P[2]) * f];
              const o = [(a[0] + b[0]) / 2 - cima[0], 0.6 * M, (a[2] + b[2]) / 2 - cima[2]];
              cara(solido, [L(a, f0), L(b, f0), L(b, f1), L(a, f1)], cPaja.clone().multiplyScalar(0.86 + 0.08 * (j % 2) + 0.05 * k), o);
            }
          }
          for (const [bu, bv] of [[KU + 3.2, KV - 0.8], [KU + 3.2, KV + 1.0]]) {
            caja(solido, bu - 0.18, bu + 0.18, bv - 0.7, bv + 0.7, 0.4, 0.45, cMadera.clone().multiplyScalar(1.15));
            for (const sv of [-0.55, 0.55]) caja(solido, bu - 0.12, bu + 0.12, bv + sv - 0.04, bv + sv + 0.04, 0, 0.4, cMadera);
          }
          // de noche, el foco bajo el techo
          if (noche) {
            const d0 = focos.pos.length / 3, F = P3(KU, KV, 2.15);
            gema(focos, ico1, F, 0.07 * M, 0.09 * M, 0.07 * M, 0, cLuz.clone(), 0.9);
            malla.marcarLuz(focos, d0, 1);
            const d1 = focos.pos.length / 3;
            cara(focos, [P3(KU - KL + 0.1, KV - KL + 0.1, 0.035), P3(KU + 0.6, KV - KL + 0.1, 0.035), P3(KU + 0.6, KV + KL - 0.1, 0.035), P3(KU - KL + 0.1, KV + KL - 0.1, 0.035)], cLuz.clone().lerp(cMadera, 0.55).multiplyScalar(0.7), UP);
            malla.marcarLuz(focos, d1, 0.6);
          }
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 1, textura: 0.6 }, 2);
        poner(mar, { desfase: 1 }, 2);
        poner(piso, { desfase: 3, textura: 0.5 }, 3);
        poner(solido, {}, 3); poner(veg, {}, 3); poner(malla_, {}, 4); poner(saran, {}, 4);
        let matFoc = null;
        if (focos.idx.length) { matFoc = malla.material({ luz: true, desfase: 2 }); mats.push(matFoc); malla.poner(focos, matFoc, 4); malla.encender(matFoc, noche ? 1 : 0); }

        // ================= lo que se mueve: las olas, los huecos, los huevos, los montículos, las estacas, las crías
        const matMov = malla.material({}); mats.push(matMov);
        const nueva = (acc, orden) => { const m = new THREE.Mesh(malla.geometria(acc), matMov); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; scene.add(m); return m; };
        // las olas: tres franjas de espuma a lo largo de la costa que entran y se hunden en la arena
        const olas = [0, 1, 2].map((k) => {
          const acc = malla.nueva();
          for (let v = -R_LUGAR; v < R_LUGAR; v += 2) {
            const w = (vv) => 0.5 * Math.sin(vv * 0.21 + k * 2.1) + 0.3 * Math.sin(vv * 0.53 + k);
            const A0 = L3(w(v) - 0.5, v, 0), A1 = L3(w(v + 2) - 0.5, v + 2, 0), B0 = L3(w(v) + 0.5, v, 0.07), B1 = L3(w(v + 2) + 0.5, v + 2, 0.07);
            const C0 = L3(w(v) + 1.0, v, 0), C1 = L3(w(v + 2) + 1.0, v + 2, 0);
            cara(acc, [A0, A1, B1, B0], cEspuma.clone().multiplyScalar(0.92), [-ux, 0.7, uy]);
            cara(acc, [B0, B1, C1, C0], cEspuma.clone().lerp(cMar, 0.35), [ux, 0.7, -uy]);
          }
          return nueva(acc, 3);
        });
        // un hueco recién cavado: el hoyo oscuro de 30 cm y la arena sacada a un lado
        const accHueco = malla.nueva();
        {
          const R = 0.15, seg = 16;
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, C = L3(0, 0, 0.012);
            const Q = (a, rr) => L3(Math.cos(a) * rr, Math.sin(a) * rr, 0.012);
            cara(accHueco, [C, Q(a0, R * 0.6), Q(a1, R * 0.6), C], cHueco.clone().multiplyScalar(0.7), UP);
            cara(accHueco, [Q(a0, R * 0.6), Q(a0, R), Q(a1, R), Q(a1, R * 0.6)], cHueco, UP);
          }
          for (let j = 0; j < 6; j++) {
            const a = -0.9 + 1.8 * j / 5 + 0.2 * (hz(j, 90) - 0.5), d = 0.25 + 0.06 * hz(j, 91), P = L3(Math.cos(a) * d, Math.sin(a) * d, 0.02);
            gema(accHueco, ico1, P, 0.08 * M, 0.04 * M, 0.07 * M, hz(j, 92) * 3, cArenaViv.clone().multiplyScalar(0.82 + 0.1 * hz(j, 93)), 0.3);
          }
        }
        // los huevos (genéricos, sin contarlos): un racimo que baja al hoyo
        const accHuevos = malla.nueva();
        for (let j = 0; j < 9; j++) {
          const a = TAU * j / 7 + hz(j, 94), d = j < 7 ? 0.06 : 0.015, P = L3(Math.cos(a) * d, Math.sin(a) * d, 0.025 + (j >= 7 ? 0.035 : 0));
          gema(accHuevos, ico1, P, 0.022 * M, 0.022 * M, 0.022 * M, 0, cHuevo.clone().multiplyScalar(0.94 + 0.08 * hz(j, 95)), 0.35);
        }
        // el montículo del hueco tapado (arena removida, un poco más oscura)
        const accMont = malla.nueva();
        gema(accMont, ico1, L3(0, 0, 0.0), 0.24 * M, 0.07 * M, 0.22 * M, 0.3, cArenaViv.clone().lerp(cHueco, 0.25).multiplyScalar(0.8), 0.3);
        // la estaca: un palo liso con su punta (sin texto ni rótulo)
        const accEst = malla.nueva();
        {
          const w = 0.018, h = 0.5;
          const Q = (a, b, c) => L3(a, b, c);
          cara(accEst, [Q(-w, -w, 0), Q(w, -w, 0), Q(w, -w, h), Q(-w, -w, h)], cEstaca, [0, 0, 1]);
          cara(accEst, [Q(w, -w, 0), Q(w, w, 0), Q(w, w, h), Q(w, -w, h)], cEstaca.clone().multiplyScalar(0.9), [1, 0, 0]);
          cara(accEst, [Q(w, w, 0), Q(-w, w, 0), Q(-w, w, h), Q(w, w, h)], cEstaca.clone().multiplyScalar(0.95), [0, 0, -1]);
          cara(accEst, [Q(-w, w, 0), Q(-w, -w, 0), Q(-w, -w, h), Q(-w, w, h)], cEstaca.clone().multiplyScalar(0.85), [-1, 0, 0]);
          cara(accEst, [Q(-w, -w, h), Q(w, -w, h), Q(w, w, h), Q(-w, w, h)], cEstaca.clone().multiplyScalar(1.15), UP);
        }
        const huecos = clamp(p.huecos | 0, 1, NSLOT);
        const slots = [];
        for (let i = 0; i < huecos; i++) {
          const [u, v] = slotUV(i), [x, y] = W2(u, v), P = [x, Y0, -y];
          const mk = (acc, o) => { const m = nueva(acc, o); m.position.set(P[0], P[1], P[2]); m.rotation.y = 0; return m; };
          slots.push({ u, v, P, hueco: mk(accHueco, 4), huevos: mk(accHuevos, 5), mont: mk(accMont, 4), est: mk(accEst, 5) });
        }
        // las crías del hueco que emerge (pequeñas y oscuras, genéricas; maqueta: el doble de su tamaño para leerse)
        const ESC = 2;
        const accCuerpo = malla.nueva(), accAleta = malla.nueva();
        gema(accCuerpo, ico1, [0, 0.014 * ESC * M, 0], 0.03 * ESC * M, 0.012 * ESC * M, 0.026 * ESC * M, 0, cCria, 0.3);
        gema(accCuerpo, ico1, [0.036 * ESC * M, 0.013 * ESC * M, 0], 0.012 * ESC * M, 0.009 * ESC * M, 0.01 * ESC * M, 0, cCriaB, 0.3);
        gema(accAleta, ico, [0.022 * ESC * M, 0.008 * ESC * M, 0], 0.024 * ESC * M, 0.003 * ESC * M, 0.008 * ESC * M, 0, cCriaB, 0.4);
        const geoCuerpo = malla.geometria(accCuerpo), geoAleta = malla.geometria(accAleta);
        const nC = clamp(p.crias | 0, 0, 16);
        const crias = [];
        for (let k = 0; k < nC; k++) {
          const body = new THREE.Mesh(geoCuerpo, matMov); body.frustumCulled = false; body.renderOrder = 5; body.visible = false; scene.add(body);
          const aletas = [];
          for (const [ax, sz, esc] of [[0.012, 1, 1], [0.012, -1, 1], [-0.022, 1, 0.6], [-0.022, -1, 0.6]]) {
            const f = new THREE.Mesh(geoAleta, matMov); f.frustumCulled = false; f.renderOrder = 5;
            f.position.set(ax * ESC * M, 0.006 * ESC * M, sz * 0.018 * ESC * M); f.scale.set(esc, 1, esc);
            f.userData = { sz, esc }; body.add(f); aletas.push(f);
          }
          crias.push({ body, aletas, a: hz(k, 100) * TAU, d: 0.35 + 0.45 * hz(k, 101), s: 0.3 + 0.4 * k / Math.max(1, nC), f: hz(k, 102) * TAU });
        }
        // la arena que se mueve sobre el hueco que emerge
        const accGrano = malla.nueva();
        gema(accGrano, ico, [0, 0, 0], 0.025 * M, 0.018 * M, 0.025 * M, 0, cArenaViv.clone().multiplyScalar(0.8), 0.3);
        const geoGrano = malla.geometria(accGrano);
        const granos = [];
        for (let k = 0; k < 12; k++) { const m = new THREE.Mesh(geoGrano, matMov); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; scene.add(m); granos.push(m); }

        // ================= la gente: los guardarrecursos (de la biblioteca, ropa de trabajo neutra, sin insignia)
        const nP = clamp(p.personas | 0, 2, 4);
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const estado = [];
        for (let j = 0; j < nP; j++) estado.push({ pose: "de_pie", vel: 0 });
        const op = { tamano: K, orden: 6, semilla: ((p.semilla || 1) * 11 + np * 5) % 997, pose: (j) => estado[j].pose };
        const flota = PJ ? MAQ.GENTE.flota(ctx, (j) => (j % 2 === 0 ? "vecino_urbano" : "vecina_urbana"), nP, op) : ctx.flota("persona", nP, op);

        // el reparto: cada guardarrecursos lleva su hilera (o un tramo de ella), del fondo hacia la entrada; así las estacas
        // se suman en hilera y la gente no se amontona
        const R = Math.ceil(huecos / NCOL), pp = Math.ceil(nP / R), lista = [];
        for (let j = 0; j < nP; j++) lista.push([]);
        const asig = [];
        for (let i = 0; i < huecos; i++) {
          const rr = Math.floor(i / NCOL), c = i % NCOL, nRow = Math.min(NCOL, huecos - rr * NCOL), part = Math.min(pp - 1, Math.floor(c * pp / nRow));
          const j = (rr * pp + part) % nP; asig[i] = { j, k: lista[j].length }; lista[j].push(i);
        }
        for (let j = 0; j < nP; j++) if (!lista[j].length) lista[j] = [lista[(j + 1) % nP].length ? lista[(j + 1) % nP][0] : 0];
        const Tw = Math.max(...lista.map((l) => l.length));
        const s = { id: p.id, p, M, mats, matFoc, W2, D2, Y0, L3, hz, ux, uy, olas, slots, huecos, crias, granos, flota, estado, nP, lista, asig, Tw };
        MAQ.TORTUGARIO.piezas[p.id] = {
          slot: (i) => { const [u, v] = slotUV(i); return W2(u, v); },
          huecos,
          // lo sembrado en t: cuántos huecos llevan estaca y el avance de cada uno (lo que la pieza dibujó en su último `en`)
          estado: () => ({ sembrar: s.fs || 0, emerger: s.fe || 0, estacas: s.nEst || 0, hueco: p.hueco_emerger | 0 }),
        };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.1 * kb;
        // ---- la fase manda: lo escrito en este cuadro; si nadie la escribe, el parámetro
        const lee = (nombre, par) => (ctx.faseEscrita && ctx.faseEscrita(s.id, nombre) ? clamp(ctx.fase(s.id, nombre), 0, 1) : clamp(+par || 0, 0, 1));
        const g = lee("sembrar", s.p.sembrar === undefined ? 1 : s.p.sembrar), e = lee("emerger", s.p.emerger);
        s.fs = g; s.fe = e;
        const M = s.M, P3 = (u, v, h) => { const [x, y] = s.W2(u, v); return [x, s.Y0 + h * M, -y]; };
        // ---- las olas: entran desde afuera y se hunden en la arena (la franja va bajo la playa al final)
        s.olas.forEach((m, k) => {
          const ph = fr(t / 7.5 + k / 3), u = 33 - 15 * (1 - Math.pow(1 - ph, 1.6)), hund = -0.05 - 0.12 * lisa(0.75, 1, ph);
          const P = P3(u, 0, hund);
          m.visible = true; m.position.set(P[0], P[1], P[2]);
        });
        // ---- los huecos: n avanza de 0 a T (huecos + nP − 1); el hueco i va de 0 a 1 mientras n pasa de i a i + nP
        const nP = s.nP, w = clamp((g - ARRIBO) / (1 - ARRIBO), 0, 1) * s.Tw;
        const he = clamp(s.p.hueco_emerger | 0, 0, s.huecos - 1);
        let nEst = 0;
        s.slots.forEach((q, i) => {
          const l = clamp(w - s.asig[i].k, 0, 1);
          const cav = lisa(0.02, 0.3, l), tapa = lisa(0.58, 0.72, l);
          const emer = i === he ? e : 0, abre = lisa(0.3, 0.5, emer);
          // el hoyo: crece al cavar, se tapa; se vuelve a abrir cuando emergen las crías
          const kh = Math.max(cav * (1 - tapa), abre * 0.7);
          q.hueco.visible = kh > 0.02; q.hueco.scale.set(Math.max(0.3, kh), 1, Math.max(0.3, kh));
          // los huevos bajan al hoyo y quedan tapados
          const baja = lisa(0.3, 0.52, l);
          q.huevos.visible = l > 0.3 && l < 0.66;
          q.huevos.position.y = s.Y0 + (0.45 * (1 - baja) - 0.01 * baja) * M;
          // el montículo; con la fase emerger tiembla, se infla y se abre
          const amp = Math.sin(Math.PI * lisa(0, 0.42, emer)) * (emer < 0.42 ? 1 : 0);
          const km = tapa * (1 - 0.6 * abre);
          q.mont.visible = km > 0.02;
          q.mont.scale.set(km * (1 + 0.08 * amp * Math.sin(t * 13)), km * (1 + 0.5 * amp * Math.abs(Math.sin(t * 7.3))), km * (1 + 0.08 * amp * Math.cos(t * 11)));
          q.mont.rotation.y = 0.25 * amp * Math.sin(t * 5.1);
          // la estaca: se clava al final (baja desde arriba)
          const ke = lisa(0.8, 0.97, l);
          q.est.visible = ke > 0.01;
          const [x, y] = s.W2(q.u - 0.2, q.v);
          q.est.position.set(x, s.Y0 + (0.35 * (1 - ke) - 0.12 * ke) * M, -y);
          if (ke > 0.97) nEst++;
        });
        s.nEst = nEst;
        // ---- la arena que se mueve y las crías del hueco que emerge
        {
          const q = s.slots[he], amp = Math.sin(Math.PI * lisa(0, 0.42, e)) * (e > 0 && e < 0.6 ? 1 : 0);
          s.granos.forEach((m, k) => {
            const c = fr(t * 1.3 + s.hz(k, 110)), a = s.hz(k, 111) * TAU + t * 0.3, rr = 0.04 + 0.16 * c;
            m.visible = amp > 0.05;
            const P = P3(q.u + Math.cos(a) * rr, q.v + Math.sin(a) * rr, 0.02 + 0.09 * Math.sin(Math.PI * c) * amp);
            m.position.set(P[0], P[1], P[2]); m.rotation.y = a; m.scale.setScalar(0.6 + 0.6 * amp);
          });
          s.crias.forEach((c) => {
            const qq = c01((e - c.s) / 0.3);
            c.body.visible = qq > 0;
            if (qq <= 0) return;
            const sube = lisa(0, 0.25, qq), anda = lisa(0.2, 1, qq);
            const wig = 0.25 * Math.sin(t * 3 + c.f) * anda;
            const rr = 0.04 + c.d * anda, a = c.a + wig * 0.3;
            const P = P3(q.u + Math.cos(a) * rr, q.v + Math.sin(a) * rr, -0.03 * (1 - sube) + 0.002);
            c.body.position.set(P[0], P[1], P[2]);
            const [dx, dy] = s.D2(Math.cos(a + wig), Math.sin(a + wig));
            c.body.rotation.set(0, Math.atan2(dy, dx), 0.25 * (1 - sube));
            const mueve = qq < 1 ? 1 : 0.35, ph = t * (qq < 1 ? 8 : 3) + c.f;
            c.aletas.forEach((f, j) => {
              const del = j < 2, w = Math.sin(ph + (del ? 0 : Math.PI)) * mueve;
              f.rotation.set(0, f.userData.sz * (del ? 0.7 + 0.6 * w : 0.4 + 0.3 * w), 0);
            });
          });
        }
        // ---- la gente: llegan de la playa por la entrada y siembran sus huecos (uno sí, nP − 1 no: cada quien los suyos)
        const lado = (v) => (v > 0 ? -0.5 : 0.5);
        const junto = (i) => { const [u, v] = slotUV(i); return [u + 0.05, v + lado(v)]; };
        for (let j = 0; j < nP; j++) {
          const est = s.estado[j];
          let u, v, du, dv;
          if (e > 0.001) {
            // todos miran el hueco que emerge: uno agachado junto a él, los demás de pie en la vereda
            const q = s.slots[he], sgn = q.v > 0 ? -1 : 1;
            if (j === 0) { u = q.u + 0.05; v = q.v + sgn * 0.6; est.pose = { nombre: "cuclillas", alto: 0.2 }; }
            else { u = q.u + (j - nP / 2) * 0.8 + 0.4; v = q.v + sgn * (1.25 + 0.15 * (j % 2)); est.pose = "de_pie"; }
            du = q.u - u; dv = q.v - v; est.vel = 0;
          } else if (g < ARRIBO) {
            // la llegada: de la playa (junto al kiosco) a la entrada y por la vereda hasta su primer hueco
            const a = g / ARRIBO, pj = c01(a * 1.3 - 0.1 * j);
            const W = junto(s.lista[j][0]);
            const ruta = [[17 + 0.9 * j, -6 - 0.6 * j], [8.5, -0.3 + 0.3 * j], [5.5, 0.25 * (j % 2 ? 1 : -1)], [W[0], W[1]]];
            const segs = []; let Ltot = 0;
            for (let k = 0; k < 3; k++) { const l = Math.hypot(ruta[k + 1][0] - ruta[k][0], ruta[k + 1][1] - ruta[k][1]); segs.push(l); Ltot += l; }
            let d = pj * Ltot, k = 0;
            while (k < 2 && d > segs[k]) { d -= segs[k]; k++; }
            const f = segs[k] ? Math.min(1, d / segs[k]) : 1;
            u = ruta[k][0] + (ruta[k + 1][0] - ruta[k][0]) * f; v = ruta[k][1] + (ruta[k + 1][1] - ruta[k][1]) * f;
            du = ruta[k + 1][0] - ruta[k][0]; dv = ruta[k + 1][1] - ruta[k][1];
            const anda = pj > 0 && pj < 1;
            est.pose = anda ? "caminar" : pj >= 1 ? { nombre: "cuclillas", alto: 0.2 } : "de_pie"; est.vel = anda ? 1.0 : 0;
            if (pj >= 1) { const [hu, hv] = slotUV(s.lista[j][0]); du = hu - u; dv = hv - v; }
          } else {
            // el hueco de j que está en curso (o el último suyo); al final del avance camina al siguiente
            const Lj = s.lista[j], kk = clamp(Math.floor(w), 0, Lj.length - 1), ii = Lj[kk], l = clamp(w - kk, 0, 1);
            const tieneSig = kk + 1 < Lj.length, sig = tieneSig ? Lj[kk + 1] : ii;
            const A = junto(ii);
            const mov = tieneSig ? lisa(0.88, 1, l) : 0;
            const B = junto(sig);
            u = A[0] + (B[0] - A[0]) * mov; v = A[1] + (B[1] - A[1]) * mov;
            const anda = mov > 0.02 && mov < 0.98;
            if (anda) { du = B[0] - A[0]; dv = B[1] - A[1]; est.pose = "caminar"; est.vel = 0.9; }
            else { const [hu, hv] = slotUV(ii); du = hu - u; dv = hv - v; est.pose = { nombre: "cuclillas", alto: 0.2 }; est.vel = 0; }
          }
          const [x, y] = s.W2(u, v), dd = s.D2(du || 1, dv || 0);
          s.flota.poner(j, x, y, dd[0], dd[1], 1, 0, est.vel);
        }
        s.flota.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
