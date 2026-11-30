// Pieza «casaparto» (ficha: casaparto.json; reglas: scripts/maqueta_tipos/casaparto.py): una casa rural genérica de una aldea
// de montaña donde una mujer va a dar a luz, con la comadrona a su lado. Centrada en `lugar` (el centro de la casa) y
// orientada por `rumbo` (u: hacia donde mira el FRENTE de la casa; v: a su izquierda). Todo en METROS locales × `tamano`.
// Genérica: sin lugar real, sin nombres, sin personas reales, sin ropa de ningún pueblo, sin texto ni cifras.
// - La casa (lo verificado): paredes de tablas de madera, techo de lámina a dos aguas, piso de tierra, dos ambientes
//   (dormir, en −v, y cocina, en +v) separados por un tabique con su vano. Corte de maqueta: la pared del frente de la cocina
//   llega a la cintura y su agua del techo es solo el armazón (vigas y costaneras), para ver adentro. El dormitorio tiene
//   su agua de lámina larga sobre un corredor corto con dos horcones, su puerta entreabierta y una ventana.
// - La cocina por dentro: el fogón en el piso (tres piedras, comal, olla, leña que entra al fuego, brasas que tiemblan y
//   humo que sale por el armazón), la cama baja de tablones con su lona, una tinaja, un tablero con ollas, leña apilada.
// - La embarazada (dibujada aquí, sin rostro, en el acento: es la protagonista): sentada en un banco de madera o recostada
//   en la cama baja; respira (el vientre sube y baja). La comadrona a su lado (persona `atender`, con su gabacha), una
//   palangana de metal y una lona en el piso (genéricos, no un kit). Los familiares (0–3): el primero, de pie junto a la
//   puerta de la cocina, SALE en `sale_s` por el patio y la vereda hasta perderse; la segunda habla junto a la embarazada
//   (gesticula cuando él sale); la tercera, de pie junto al fogón.
// - Afuera: el patio de tierra, leña apilada contra la pared, la vereda angosta y quebrada (tierra, piedras, rodadas) que se
//   va entre la milpa (maíz y frijol en cinco parcelas), árboles genéricos, las casas de los vecinos (0–6, lejos, genéricas,
//   con alguien que hacha leña o mira) y los cerros verdes alrededor. Sin postes ni cables.
// Lo que se mueve (puro de t): el familiar que sale, la comadrona, quien habla, el vientre, las brasas y el humo, el vecino
// que hacha. De noche, las brasas, la puerta del dormitorio y las ventanas de los vecinos se encienden y el piso de la cocina
// se entibia junto al fuego. «resaltar» aviva a la embarazada.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // la traza (la misma en casaparto.py)
  const CU = 2.5, CV = 4.0, HW = 2.4, RI = 3.2, R_PATIO = 75, R0 = 78;
  const VEREDA = [[1.7, 4.0], [1.7, 5.3], [4.6, 6.4], [8.2, 3.6], [13, 1.0], [20, -1.2], [28, 1.2], [37, -0.6], [47, 1.8], [58, -0.8], [69, 1.0], [77, -1.6]];
  const PARCELAS = [
    { u0: -36, u1: -12, v0: -26, v1: 26, f: "v" }, { u0: 13, u1: 38, v0: -30, v1: -4.5, f: "u" }, { u0: 13, u1: 38, v0: 5, v1: 30, f: "u" },
    { u0: -8, u1: 9, v0: -34, v1: -13, f: "v" }, { u0: -8, u1: 9, v0: 14, v1: 32, f: "v" }];
  const VECINOS = [[-50, 34, 0.4], [50, -44, 2.2], [-54, -36, -0.6], [52, 42, 3.6], [-14, 58, 1.2], [20, -62, -1.4]];
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const polil = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const distPol = (P, u, v) => {
    let d = 1e9;
    for (let i = 1; i < P.pts.length; i++) {
      const [ax, ay] = P.pts[i - 1], [bx, by] = P.pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const f = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / l2));
      d = Math.min(d, Math.hypot(u - ax - dx * f, v - ay - dy * f));
    }
    return d;
  };

  MAQ.PIEZAS.casaparto = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.verde.clone().lerp(tonos.campo, 0.35).multiplyScalar(oscuro ? 1.0 : 0.78);
      const cTierra = lin(COL.tierra_media).lerp(tonos.calle, 0.3).multiplyScalar(oscuro ? 0.9 : 0.66);
      const cApis = tonos.calle.clone().lerp(lin(COL.tierra_media), 0.5).lerp(tonos.arena, 0.15).multiplyScalar(oscuro ? 1 : 0.86);
      const cPiso = cApis.clone().multiplyScalar(0.78);
      const cVereda = lin(COL.tierra_media).lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 0.85 : 0.6);
      const cCerro = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.3).lerp(tonos.campo2, 0.2).multiplyScalar(oscuro ? 0.95 : 0.7);
      const cCerroAlto = cCerro.clone().lerp(tonos.campo, 0.3).multiplyScalar(1.05);
      const cMonte = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.05 : 0.62);
      const cMaiz = tonos.verde.clone().lerp(tonos.campo2, 0.18).multiplyScalar(oscuro ? 1.35 : dia ? 0.95 : 1.05);
      const cFrijol = tonos.verde.clone().lerp(tonos.campo, 0.25).multiplyScalar(oscuro ? 1.15 : 0.8);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTabla = cMadera.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(oscuro ? 1.15 : 1.1);
      const cTablaIn = cTabla.clone().multiplyScalar(0.72);
      const cTronco = cMadera.clone().lerp(tonos.muro, 0.25);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.35).lerp(tonos.asfalto, 0.2).multiplyScalar(oscuro ? 1.1 : 1.0);
      const cOxido = cLamina.clone().lerp(lin(COL.tierra_media), 0.55).multiplyScalar(0.85);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cPiedra = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cBarro = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(0.85);
      const cMetal = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(1.05);
      const cLona = tonos.arena.clone().lerp(tonos.muro, 0.4);
      const cLuz = lin(COL.luces), cHumo = tonos.muro.clone().lerp(lin(COL.costa), 0.5);
      const cBrasa = cLuz.clone().lerp(tonos.mal, 0.45);
      const piel = dia ? lin(COL.tierra_media).lerp(tonos.secundario, 0.28) : tonos.secundario.clone().lerp(tonos.techo, 0.4);
      const cPelo = tonos.linea.clone().lerp(tonos.muro, noche ? 0.4 : 0.12);
      const cBlusa = lin(COL.acento).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cFalda = tonos.linea.clone().lerp(lin(COL.mar), 0.35).multiplyScalar(oscuro ? 1.6 : 1.0);
      const UP = [0, 1, 0];
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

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
      const disco = (acc, C, r, seg, col) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
          cara(acc, [C, [C[0] + r * Math.cos(a0), C[1], C[2] + r * Math.sin(a0)], [C[0] + r * Math.cos(a1), C[1], C[2] + r * Math.sin(a1)], [C[0] + r * Math.cos(a1), C[1], C[2] + r * Math.sin(a1)]], col, UP);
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
        const K = p.tamano, M = metros(1) * K, PG = 1.1;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const Y0 = ctx.altura(p.x, p.y);
        const P3 = (u, v, h) => { const [x, y] = W2(u, v); return [x, Y0 + h * M, -y]; };              // sobre el piso de la pieza
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.altura(x, y) + h * M, -y]; };
        const ES0 = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const dirL = (du, dv) => { const [dx, dy] = D2(du, dv); return [dx, 0, -dy]; };          // una dirección local en 3D
        const rotL = (du, dv) => { const [dx, dy] = D2(du, dv); return Math.atan2(-dy, dx); };    // el giro de gema hacia (du, dv)
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), cerros = malla.nueva(), monte = malla.nueva(), solido = malla.nueva(), lamina = malla.nueva();
        const milpa = malla.nueva(), huecos = malla.nueva(), focos = malla.nueva(), fuego = malla.nueva(), vereda = malla.nueva();
        const brillos = [], humos = [];
        const VER = polil(VEREDA);
        const sentada = p.embarazada !== "recostada";
        const FOG = [0.3, 2.9];
        // una caja alineada con la casa (u0..u1, v0..v1, h0..h1 en metros sobre el piso)
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, sinTope) => {
          const C = [(u0 + u1) / 2, (v0 + v1) / 2];
          const fz = [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]];
          for (const [[pa, pb], [qa, qb]] of fz) cara(acc, [P3(pa, pb, h0), P3(qa, qb, h0), P3(qa, qb, h1), P3(pa, pb, h1)], col, dirL((pa + qa) / 2 - C[0], (pb + qb) / 2 - C[1]));
          if (!sinTope) cara(acc, [P3(u0, v0, h1), P3(u1, v0, h1), P3(u1, v1, h1), P3(u0, v1, h1)], col.clone().multiplyScalar(1.05), UP);
        };
        // una caja girada: centro (cu, cv), medio largo a hacia (du, dv), medio ancho b, de h0 a h1
        const cajaR = (acc, cu, cv, a, b, du, dv, h0, h1, col, base) => {
          const l = Math.hypot(du, dv) || 1, fx = du / l, fy = dv / l, F = base || P3;
          const Q = (sa, sb, h) => F(cu + sa * a * fx - sb * b * fy, cv + sa * a * fy + sb * b * fx, h);
          const fz = [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]];
          for (const [[pa, pb], [qa, qb]] of fz) { const ma = (pa + qa) / 2, mb = (pb + qb) / 2; cara(acc, [Q(pa, pb, h0), Q(qa, qb, h0), Q(qa, qb, h1), Q(pa, pb, h1)], col, dirL(ma * fx - mb * fy, ma * fy + mb * fx)); }
          cara(acc, [Q(-1, -1, h1), Q(1, -1, h1), Q(1, 1, h1), Q(-1, 1, h1)], col.clone().multiplyScalar(1.05), UP);
        };

        // ================= el suelo: pasto, el patio apisonado, la tierra de las parcelas; el piso de la cocina se entibia de noche
        const enParcela = (u, v) => PARCELAS.some((q) => u >= q.u0 && u <= q.u1 && v >= q.v0 && v <= q.v1);
        const patioD = (u, v) => Math.hypot((u - 2) / 1.25, (v - 0.5) / 1.05);
        {
          const G = 2, RG = R0 + 6, Nn = Math.round(2 * RG / G), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nn; i++) for (let j = 0; j <= Nn; j++) {
            const u = -RG + i * G, v = -RG + j * G, n1 = ruido(u, v, 9, 3), n2 = ruido(u, v, 2.6, 4);
            c.copy(cPasto).multiplyScalar(0.84 + 0.22 * n1 + 0.1 * n2);
            if (enParcela(u, v)) c.copy(cTierra).multiplyScalar(0.88 + 0.16 * n1 + 0.08 * n2);
            c.lerp(cApis.clone().multiplyScalar(0.9 + 0.15 * n2), 1 - lisa(8, 12, patioD(u, v)));
            const P = E(u, v, 0.03); suelo.pos.push(...P); suelo.col.push(c.r, c.g, c.b);
          }
          for (let i = 0; i < Nn; i++) for (let j = 0; j < Nn; j++) {
            const a = q0 + i * (Nn + 1) + j, b = a + 1, d = a + Nn + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
          // el piso de tierra de la casa (rejilla fina; junto al fogón, más oscuro de hollín y, de noche, tibio)
          const g = 0.25, nu = Math.round(2 * CU / g), nv = Math.round(2 * CV / g), q1 = solido.pos.length / 3;
          const l0 = sombra(0, 1, 0);
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const u = -CU + i * g, v = -CV + j * g, dF = Math.hypot(u - FOG[0], v - FOG[1]);
            c.copy(cPiso).multiplyScalar(0.86 + 0.16 * ruido(u, v, 0.8, 7) + 0.06 * ruido(u, v, 0.3, 8));
            c.multiplyScalar(0.7 + 0.3 * lisa(0.5, 1.6, dF));
            if (noche) c.lerp(cLuz, 0.55 * (1 - lisa(0.4, 3.2, dF)) * (v > 0 ? 1 : 0.15));
            const P = P3(u, v, 0.05); solido.pos.push(...P); solido.col.push(c.r * l0, c.g * l0, c.b * l0);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const a = q1 + i * (nv + 1) + j, b = a + 1, d = a + nv + 1, e = d + 1;
            solido.idx.push(a, d, b, b, d, e);
          }
        }

        // ================= la vereda: angosta, quebrada (el ancho cambia, rodadas y piedras sueltas), del patio a la montaña
        {
          const paso = 0.5, N = Math.round(VER.L / paso);
          let prev = null;
          for (let i = 0; i <= N; i++) {
            const s = VER.L * i / N, [u, v, du, dv] = enPol(VER, s);
            const w = 0.45 + 0.22 * ruido(s, 0, 3, 31) + 0.12 * hz(i, 32), nu = -dv, nv = du;
            const cc = cVereda.clone().multiplyScalar(0.85 + 0.25 * ruido(s, 1, 2, 33));
            const cur = { L: [u + nu * w, v + nv * w], R: [u - nu * w, v - nv * w], C: [u, v], cc };
            if (prev) {
              cara(vereda, [E(prev.L[0], prev.L[1], 0.06), E(cur.L[0], cur.L[1], 0.06), E(cur.C[0], cur.C[1], 0.05), E(prev.C[0], prev.C[1], 0.05)], cc, null);
              cara(vereda, [E(prev.C[0], prev.C[1], 0.05), E(cur.C[0], cur.C[1], 0.05), E(cur.R[0], cur.R[1], 0.06), E(prev.R[0], prev.R[1], 0.06)], cc.clone().multiplyScalar(0.92), null);
            }
            prev = cur;
            if (hz(i, 34) < 0.45) {   // piedras sueltas en la orilla y en medio
              const sd = (hz(i, 35) - 0.5) * 2.4 * w, sp = 0.08 + 0.12 * hz(i, 36);
              gema(solido, ico, E(u + nu * sd, v + nv * sd, sp * 0.4), sp * M, sp * 0.6 * M, sp * 0.85 * M, hz(i, 37) * 3, cPiedra.clone().multiplyScalar(0.8 + 0.35 * hz(i, 38)), 0.15);
            }
            if (i % 2 === 0) {      // las rodadas: dos líneas oscuras que se cortan a tramos
              for (const sg of [-0.45, 0.45]) if (hz(i, 39 + sg) < 0.7) {
                const [u2, v2] = enPol(VER, s + paso * 1.6);
                cara(vereda, [E(u + nu * (sg * w - 0.05), v + nv * (sg * w - 0.05), 0.065), E(u2 + nu * (sg * w - 0.05), v2 + nv * (sg * w - 0.05), 0.065), E(u2 + nu * (sg * w + 0.05), v2 + nv * (sg * w + 0.05), 0.065), E(u + nu * (sg * w + 0.05), v + nv * (sg * w + 0.05), 0.065)], cc.clone().multiplyScalar(0.62), null);
              }
            }
          }
        }

        // ================= la milpa: matas de maíz en surcos y frijol al pie (fuera del patio y de la vereda)
        const mata = (acc, u, v, k) => {
          const B = E(u, v, 0.03), Hm = 1.8 + 0.6 * hz(k, 6), phi = hz(k, 7) * TAU, lean = 0.06 * hz(k, 8), la = hz(k, 9) * TAU;
          const [lx, ly] = D2(Math.cos(la), Math.sin(la));
          const top = [B[0] + lx * lean * M, B[1] + Hm * M, B[2] - ly * lean * M];
          const cc = cMaiz.clone().multiplyScalar(0.82 + 0.28 * hz(k, 10));
          tubo(acc, B, top, 0.035 * M, 3, cMaiz.clone().lerp(tonos.campo2, 0.3), 0.018 * M);
          for (let h = 0; h < 4; h++) {
            const f = (h + 0.5) / 4, hb = 0.35 + f * (Hm - 0.6), a = phi + (h % 2 ? Math.PI : 0) + (hz(k * 7 + h, 11) - 0.5) * 0.8;
            const L = (0.95 - 0.4 * Math.abs(f - 0.4)) * (0.9 + 0.2 * hz(k * 7 + h, 12));
            const [dx, dy] = D2(Math.cos(a), Math.sin(a)), d = [dx, 0, -dy], nrm = [dy, 0, dx], w = 0.065 * M;
            const at = (s, up) => [B[0] + d[0] * s * M, B[1] + (hb + up) * M, B[2] + d[2] * s * M];
            const P0 = at(0.02, 0), P1 = at(L * 0.42, L * 0.26), P2 = at(L * 0.9, L * 0.02);
            cara(acc, [[P0[0] - nrm[0] * w * 0.5, P0[1], P0[2] - nrm[2] * w * 0.5], [P0[0] + nrm[0] * w * 0.5, P0[1], P0[2] + nrm[2] * w * 0.5], [P1[0] + nrm[0] * w, P1[1], P1[2] + nrm[2] * w], [P1[0] - nrm[0] * w, P1[1], P1[2] - nrm[2] * w]], cc.clone().multiplyScalar(0.92 + 0.12 * f), null);
            cara(acc, [[P1[0] - nrm[0] * w, P1[1], P1[2] - nrm[2] * w], [P1[0] + nrm[0] * w, P1[1], P1[2] + nrm[2] * w], P2, P2], cc.clone().multiplyScalar(0.85), null);
          }
          if (k % 2 === 0) {
            const Pf = E(u + 0.25, v, 0.2), cf = cFrijol.clone().multiplyScalar(0.85 + 0.25 * hz(k, 15));
            gema(acc, oct, Pf, 0.26 * M, 0.2 * M, 0.24 * M, hz(k, 16) * 3, cf, 0.3);
          }
        };
        {
          let k = 5000;
          for (const q of PARCELAS) {
            const along = q.f === "u", A0 = along ? q.u0 : q.v0, A1 = along ? q.u1 : q.v1, B0 = along ? q.v0 : q.u0, B1 = along ? q.v1 : q.u1;
            for (let b = B0 + 0.8; b <= B1 - 0.4; b += 1.6) for (let a = A0 + 0.6; a <= A1 - 0.3; a += 1.2) {
              k++;
              const u = (along ? a : b) + (hz(k, 1) - 0.5) * 0.3, v = (along ? b : a) + (hz(k, 2) - 0.5) * 0.2;
              if (hz(k, 3) < 0.05 || distPol(VER, u, v) < 2.2 || patioD(u, v) < 10) continue;
              mata(milpa, u, v, k);
            }
          }
        }

        // ================= la casa: tablas de madera, dos ambientes, techo de lámina; el corte de maqueta en la cocina
        // una pared de tablas de (a0) a (a1) con su perfil de altura `alto(s)`, sus vanos [{s0, s1, h0, h1}] y su lado de afuera
        const pared = (A, B, alto, vanos, fuera) => {
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]), tu = (B[0] - A[0]) / L, tv = (B[1] - A[1]) / L, n = Math.max(1, Math.round(L / 0.24));
          const [ou, ov] = fuera, ref = dirL(ou, ov);
          for (let i = 0; i < n; i++) {
            const s0 = L * i / n, s1 = L * (i + 1) / n, sm = (s0 + s1) / 2, k = Math.round(A[0] * 37 + A[1] * 91 + i * 13);
            const off = (i % 2 ? 0.012 : 0) + 0.004 * hz(k, 1), cc = cTabla.clone().multiplyScalar(0.84 + 0.22 * hz(k, 2)), ci = cTablaIn.clone().multiplyScalar(0.86 + 0.2 * hz(k, 3));
            const h1 = alto(sm), tramos = [[0.02, h1]];
            for (const vn of vanos || []) if (sm > vn.s0 && sm < vn.s1) { tramos.length = 0; if (vn.h0 > 0.05) tramos.push([0.02, vn.h0]); if (vn.h1 < h1 - 0.05) tramos.push([vn.h1, h1]); }
            for (const [h0, hh] of tramos) {
              const pa = [A[0] + tu * s0, A[1] + tv * s0], pb = [A[0] + tu * (s1 - 0.012), A[1] + tv * (s1 - 0.012)];
              const ha0 = Math.min(hh, alto(s0)), hb0 = Math.min(hh, alto(s1));
              cara(solido, [P3(pa[0] + ou * off, pa[1] + ov * off, h0), P3(pb[0] + ou * off, pb[1] + ov * off, h0), P3(pb[0] + ou * off, pb[1] + ov * off, hb0), P3(pa[0] + ou * off, pa[1] + ov * off, ha0)], cc, ref);
              cara(solido, [P3(pa[0] - ou * 0.03, pa[1] - ov * 0.03, h0), P3(pb[0] - ou * 0.03, pb[1] - ov * 0.03, h0), P3(pb[0] - ou * 0.03, pb[1] - ov * 0.03, hb0), P3(pa[0] - ou * 0.03, pa[1] - ov * 0.03, ha0)], ci, dirL(-ou, -ov));
              cara(solido, [P3(pa[0] + ou * off, pa[1] + ov * off, ha0), P3(pb[0] + ou * off, pb[1] + ov * off, hb0), P3(pb[0] - ou * 0.03, pb[1] - ov * 0.03, hb0), P3(pa[0] - ou * 0.03, pa[1] - ov * 0.03, ha0)], cc.clone().multiplyScalar(1.1), UP);
            }
          }
        };
        const gable = (u) => HW + (RI - HW) * (1 - Math.abs(u) / CU);
        // el frente (+u): el dormitorio entero con su puerta y su ventana; la cocina, cortada a la cintura
        pared([CU, -CV], [CU, 0], () => HW, [{ s0: 1.4, s1: 2.35, h0: 0, h1: 1.95 }, { s0: 2.8, s1: 3.6, h0: 1.0, h1: 1.6 }], [1, 0]);
        pared([CU, 0], [CU, CV], () => 1.0, [], [1, 0]);
        caja(solido, CU - 0.06, CU + 0.06, 0, CV, 1.0, 1.08, cMadera);                                         // la solera del corte
        pared([-CU, -CV], [-CU, CV], () => HW, [], [-1, 0]);                                                     // atrás
        pared([-CU, -CV], [CU, -CV], (s) => gable(-CU + s), [{ s0: 1.6, s1: 2.6, h0: 1.05, h1: 1.6 }], [0, -1]); // el lado del dormitorio
        pared([-CU, CV], [CU, CV], (s) => gable(-CU + s), [{ s0: 3.85, s1: 4.6, h0: 0, h1: 1.95 }], [0, 1]);    // el lado de la cocina, con su puerta
        pared([-CU, 0], [CU, 0], (s) => gable(-CU + s), [{ s0: 3.75, s1: 4.55, h0: 0, h1: 1.95 }], [0, -1]);    // el tabique, con su vano
        // horcones en las esquinas y junto al corte; soleras; marcos de puertas y ventanas
        for (const [u, v, hh] of [[CU, -CV, HW], [CU, 0, HW], [CU, CV, HW], [-CU, -CV, HW], [-CU, CV, HW], [-CU, 0, HW]]) {
          caja(solido, u - 0.07, u + 0.07, v - 0.07, v + 0.07, 0, hh + 0.08, cMadera.clone().multiplyScalar(0.9));
          gema(solido, ico, P3(u, v, 0.05), 0.16 * M, 0.08 * M, 0.16 * M, hz(Math.round(u * 3 + v), 40), cPiedra, 0.2);
        }
        caja(solido, CU - 0.06, CU + 0.06, -CV, 0, HW - 0.06, HW + 0.04, cMadera);
        caja(solido, -CU - 0.06, -CU + 0.06, -CV, CV, HW - 0.06, HW + 0.04, cMadera);
        const marco = (u0, u1, v0, v1, h0, h1) => { caja(solido, u0, u1, v0, v1, h0, h1, cMadera.clone().multiplyScalar(0.75)); };
        marco(CU - 0.02, CU + 0.08, -CV + 1.32, -CV + 1.4, 0, 2.0); marco(CU - 0.02, CU + 0.08, -CV + 2.35, -CV + 2.43, 0, 2.0); marco(CU - 0.02, CU + 0.08, -CV + 1.32, -CV + 2.43, 1.95, 2.03);
        marco(-CU + 3.77, -CU + 3.85, CV - 0.02, CV + 0.08, 0, 2.0); marco(-CU + 4.6, -CU + 4.68, CV - 0.02, CV + 0.08, 0, 2.0); marco(-CU + 3.77, -CU + 4.68, CV - 0.02, CV + 0.08, 1.95, 2.03);
        // la puerta del dormitorio entreabierta (hoja de tablas girada hacia adentro) y lo oscuro (o encendido) detrás
        {
          const hu = CU - 0.05, hv = -CV + 1.4, ang = 0.85, du = -Math.sin(ang), dv = Math.cos(ang);
          cajaR(solido, hu + du * 0.46, hv + dv * 0.46, 0.46, 0.025, du, dv, 0.04, 1.92, cTabla.clone().multiplyScalar(0.8));
          cara(noche ? focos : huecos, [P3(CU - 0.08, -CV + 1.75, 0.06), P3(CU - 0.08, -CV + 2.35, 0.06), P3(CU - 0.08, -CV + 2.35, 1.94), P3(CU - 0.08, -CV + 1.75, 1.94)], noche ? cLuz.clone().multiplyScalar(0.55) : cHueco, [1, 0, 0]);
          if (noche) brillos.push({ P: P3(CU + 0.6, -CV + 1.9, 1.1), k: 0.8 });
          // la ventana del frente: postigo de tablas abierto
          cara(noche ? focos : huecos, [P3(CU + 0.015, -CV + 2.8, 1.0), P3(CU + 0.015, -CV + 3.6, 1.0), P3(CU + 0.015, -CV + 3.6, 1.6), P3(CU + 0.015, -CV + 2.8, 1.6)], noche ? cLuz.clone().multiplyScalar(0.4) : cHueco, dirL(1, 0));
          cajaR(solido, CU + 0.42, -CV + 3.62, 0.4, 0.02, 1, 0.15, 1.0, 1.6, cTabla.clone().multiplyScalar(0.85));
          cara(noche ? focos : huecos, [P3(-CU + 1.6, -CV - 0.015, 1.05), P3(-CU + 2.6, -CV - 0.015, 1.05), P3(-CU + 2.6, -CV - 0.015, 1.6), P3(-CU + 1.6, -CV - 0.015, 1.6)], noche ? cLuz.clone().multiplyScalar(0.4) : cHueco, dirL(0, -1));
        }
        // el techo de lámina: hojas acanaladas (cresta y valle cada 7.6 cm), traslapes, alguna con óxido; caballete; el armazón
        const laminas = (uE, uR, v0, v1, k0) => {
          const hE = HW - (Math.abs(uE) - CU) * (RI - HW) / CU, hR = RI, w = 0.038, n = Math.round((v1 - v0) / w), hoja = 0.84;
          const sgn = Math.sign(uE);
          for (let i = 0; i < n; i++) {
            const va = v0 + (v1 - v0) * i / n, vb = v0 + (v1 - v0) * (i + 1) / n, ia = i % 2 ? 0.028 : 0, ib = i % 2 ? 0 : 0.028;
            const sh = Math.floor((va - v0) / hoja), ox = hz(sh + k0, 41) < 0.22, cc = (ox ? cOxido : cLamina).clone().multiplyScalar(0.92 + 0.12 * hz(sh + k0, 42));
            const mid = (uE + uR) / 2, hM = (hE + hR) / 2;
            cara(lamina, [P3(uE, va, hE + ia), P3(uE, vb, hE + ib), P3(mid, vb, hM + ib + 0.015), P3(mid, va, hM + ia + 0.015)], cc, dirL(sgn * 0.4, 0).map((x, j) => j === 1 ? 1 : x));
            const uS = mid + sgn * 0.12, hS = RI - Math.abs(uS) * (RI - HW) / CU + 0.045;
            cara(lamina, [P3(uS, va, hS + ia), P3(uS, vb, hS + ib), P3(uR, vb, hR + ib + 0.03), P3(uR, va, hR + ia + 0.03)], cc.clone().multiplyScalar(1.03), dirL(sgn * 0.4, 0).map((x, j) => j === 1 ? 1 : x));
          }
          // por debajo (lo que se ve desde adentro) y el canto del alero
          cara(lamina, [P3(uE, v0, hE - 0.01), P3(uE, v1, hE - 0.01), P3(uR, v1, hR - 0.01), P3(uR, v0, hR - 0.01)], cLamina.clone().multiplyScalar(0.45), [0, -1, 0]);
          cara(lamina, [P3(uE, v0, hE - 0.03), P3(uE, v1, hE - 0.03), P3(uE, v1, hE + 0.03), P3(uE, v0, hE + 0.03)], cLamina.clone().multiplyScalar(0.6), dirL(sgn, 0));
        };
        laminas(-CU - 0.5, 0, -CV - 0.35, CV + 0.35, 0);                    // el agua de atrás, entera
        laminas(CU + 1.35, 0, -CV - 0.35, -0.05, 7);                          // el agua del frente sobre el dormitorio y su corredor
        // el caballete (lámina doblada sobre la cumbrera) y la cumbrera de madera
        for (let i = 0; i < 10; i++) {
          const v0 = -CV - 0.35 + (2 * CV + 0.7) * i / 10, v1 = -CV - 0.35 + (2 * CV + 0.7) * (i + 1) / 10;
          if (v0 > 0) break;
          for (const sg of [-1, 1]) cara(lamina, [P3(0, v0, RI + 0.05), P3(0, v1, RI + 0.05), P3(sg * 0.22, v1, RI + 0.05 - 0.22 * (RI - HW) / CU), P3(sg * 0.22, v0, RI + 0.05 - 0.22 * (RI - HW) / CU)], cLamina.clone().multiplyScalar(0.8 + 0.1 * (i % 2)), dirL(sg * 0.3, 0).map((x, j) => j === 1 ? 1 : x));
        }
        tubo(solido, P3(0, -CV - 0.3, RI - 0.07), P3(0, CV + 0.3, RI - 0.07), 0.07 * M, 6, cMadera);
        // el armazón del agua del frente de la cocina: vigas de la cumbrera al alero y dos costaneras
        for (const v of [0.12, 1.05, 2.0, 2.95, 3.9]) tubo(solido, P3(0, v, RI - 0.08), P3(CU + 0.45, v, HW - 0.45 * (RI - HW) / CU - 0.05), 0.05 * M, 6, cMadera.clone().multiplyScalar(0.95 + 0.1 * hz(Math.round(v * 9), 43)));
        for (const u of [0.95, 1.9]) tubo(solido, P3(u, 0, RI - u * (RI - HW) / CU + 0.0), P3(u, CV + 0.3, RI - u * (RI - HW) / CU + 0.0), 0.04 * M, 6, cMadera);
        // el corredor: dos horcones con su piedra, la viga del alero y una banca de tabla
        const hC = HW - (CU + 1.2 - CU) * (RI - HW) / CU;
        for (const v of [-CV + 0.25, -0.35]) { tubo(solido, P3(CU + 1.2, v, 0), P3(CU + 1.2, v, hC), 0.08 * M, 10, cMadera); gema(solido, ico, P3(CU + 1.2, v, 0.05), 0.15 * M, 0.08 * M, 0.15 * M, hz(Math.round(v * 5), 44), cPiedra, 0.2); }
        tubo(solido, P3(CU + 1.2, -CV - 0.3, hC), P3(CU + 1.2, 0, hC), 0.06 * M, 6, cMadera);
        caja(solido, CU + 0.15, CU + 0.5, -CV + 2.6, -CV + 3.8, 0.38, 0.44, cTabla); for (const v of [-CV + 2.7, -CV + 3.7]) caja(solido, CU + 0.2, CU + 0.45, v - 0.03, v + 0.03, 0, 0.38, cMadera);

        // ================= la cocina por dentro: el fogón en el piso, la cama baja, la tinaja, el tablero con ollas, la leña
        {
          const [fu, fv] = FOG;
          disco(solido, P3(fu, fv, 0.055), 0.62 * M, 16, cPiso.clone().multiplyScalar(0.45));          // la ceniza
          for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + 0.4; gema(solido, ico1, P3(fu + 0.27 * Math.cos(a), fv + 0.27 * Math.sin(a), 0.14), 0.15 * M, 0.13 * M, 0.15 * M, hz(i, 45) * 3, cPiedra.clone().multiplyScalar(0.8 + 0.3 * hz(i, 46)), 0.1); }
          disco(solido, P3(fu, fv, 0.27), 0.33 * M, 16, tonos.asfalto.clone().multiplyScalar(0.45));    // el comal
          // la olla de barro junto al fogón y la leña que entra al fuego
          { const B = P3(fu - 0.6, fv + 0.35, 0.05); tubo(solido, B, [B[0], B[1] + 0.28 * M, B[2]], 0.17 * M, 14, cBarro, 0.2 * M); disco(solido, [B[0], B[1] + 0.28 * M, B[2]], 0.2 * M, 14, cBarro.clone().multiplyScalar(0.5)); }
          for (let i = 0; i < 3; i++) { const a = 1.2 + i * 0.5; tubo(solido, P3(fu + 0.85 * Math.cos(a), fv + 0.85 * Math.sin(a), 0.08), P3(fu + 0.12 * Math.cos(a), fv + 0.12 * Math.sin(a), 0.1), 0.045 * M, 6, cTronco.clone().multiplyScalar(0.8 + 0.3 * hz(i, 47))); }
          // las brasas y las llamas bajo el comal (tiemblan con uBrillo)
          for (let i = 0; i < 7; i++) gema(fuego, oct, P3(fu + (hz(i, 48) - 0.5) * 0.26, fv + (hz(i, 49) - 0.5) * 0.26, 0.1 + 0.05 * hz(i, 50)), (0.05 + 0.04 * hz(i, 51)) * M, (0.06 + 0.08 * hz(i, 52)) * M, (0.05 + 0.04 * hz(i, 51)) * M, hz(i, 53) * 3, cBrasa.clone().multiplyScalar(0.8 + 0.4 * hz(i, 54)), 0.7);
          brillos.push({ P: P3(fu, fv, 0.25), k: noche ? 1.4 : 0.55, f: 1 });
          humos.push({ P: P3(fu, fv, 0.4), f: hz(1, 55) });
          // la leña apilada adentro, contra el lado de la cocina
          for (let i = 0; i < 9; i++) { const a = (i % 3) * 0.16, b = Math.floor(i / 3) * 0.14; tubo(solido, P3(-1.5 + 0.05 * hz(i, 56), CV - 0.2 - a, 0.1 + b), P3(-0.6, CV - 0.2 - a + 0.05 * hz(i, 57), 0.1 + b), 0.065 * M, 7, cTronco.clone().multiplyScalar(0.8 + 0.3 * hz(i, 58))); }
          // la tinaja y el tablero con ollas en la pared de atrás
          { const B = P3(-2.1, 0.55, 0.05); tubo(solido, B, [B[0], B[1] + 0.3 * M, B[2]], 0.17 * M, 14, cBarro.clone().multiplyScalar(1.1), 0.24 * M); tubo(solido, [B[0], B[1] + 0.3 * M, B[2]], [B[0], B[1] + 0.55 * M, B[2]], 0.24 * M, 14, cBarro.clone().multiplyScalar(1.1), 0.1 * M); tubo(solido, [B[0], B[1] + 0.55 * M, B[2]], [B[0], B[1] + 0.62 * M, B[2]], 0.1 * M, 14, cBarro, 0.12 * M); }
          caja(solido, -CU + 0.04, -CU + 0.4, 2.3, 3.9, 1.25, 1.3, cTabla.clone().multiplyScalar(0.9));
          for (const [v, rr, hh] of [[2.55, 0.12, 0.2], [2.95, 0.15, 0.24], [3.4, 0.11, 0.16], [3.72, 0.1, 0.22]]) { const B = P3(-CU + 0.22, v, 1.3); tubo(solido, B, [B[0], B[1] + hh * M, B[2]], rr * M, 12, (v > 3 ? cMetal : cBarro).clone().multiplyScalar(0.9 + 0.2 * hz(Math.round(v * 7), 59)), rr * 1.1 * M); }
          // la cama baja de tablones (largo en v, contra la pared de atrás) con su lona
          const cu0 = -CU + 0.1, cu1 = -CU + 1.05, cv0 = 0.35, cv1 = 2.3;
          for (const [u, v] of [[cu0 + 0.08, cv0 + 0.08], [cu1 - 0.08, cv0 + 0.08], [cu0 + 0.08, cv1 - 0.08], [cu1 - 0.08, cv1 - 0.08]]) caja(solido, u - 0.05, u + 0.05, v - 0.05, v + 0.05, 0, 0.3, cMadera);
          for (const u of [cu0 + 0.02, cu1 - 0.02]) caja(solido, u - 0.03, u + 0.03, cv0, cv1, 0.2, 0.3, cMadera.clone().multiplyScalar(0.85));
          for (let i = 0; i < 4; i++) { const a = cu0 + (cu1 - cu0) * i / 4, b = cu0 + (cu1 - cu0) * (i + 1) / 4 - 0.02; caja(solido, a, b, cv0 - 0.04, cv1 + 0.04, 0.3, 0.35, cTabla.clone().multiplyScalar(0.85 + 0.2 * hz(i, 60))); }
          caja(solido, cu0 + 0.06, cu1 - 0.06, cv0 + 0.05, cv1 - 0.05, 0.35, 0.39, cLona);
        }

        // ================= la embarazada (sin rostro, en el acento): sentada en un banco o recostada en la cama baja
        const fig = malla.nueva(), vientre = malla.nueva();
        let VC = null;
        {
          const S = PG;
          let fu, fv, fx, fy;
          if (sentada) { fu = -1.05; fv = 2.0; const a = Math.atan2(0.45, 1); fx = Math.cos(a); fy = Math.sin(a); }
          else { fu = -CU + 0.58; fv = 1.35; fx = 0; fy = 1; }                      // a lo largo de la cama: la cabeza hacia −v
          const Fp = (a, b, h) => P3(fu + S * (a * fx - b * fy), fv + S * (a * fy + b * fx), h * S);
          const rot = rotL(fx, fy), R = (x) => x * M * S;
          if (sentada) {
            // el banco de madera
            caja(fig, fu - 0.2 * S, fu + 0.2 * S, fv - 0.2 * S, fv + 0.2 * S, 0.36 * S, 0.42 * S, cTabla.clone().multiplyScalar(1.05));
            for (const [a, b] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) tubo(fig, Fp(a, b, 0.0), Fp(a * 0.9, b * 0.9, 0.37), R(0.025), 6, cMadera);
            gema(fig, ico1, Fp(0, 0, 0.52), R(0.17), R(0.11), R(0.2), rot, cFalda);                                    // la cadera
            tubo(fig, Fp(-0.02, 0, 0.52), Fp(0.43, 0, 0.5), R(0.19), 12, cFalda, R(0.17));                              // el regazo (corte)
            tubo(fig, Fp(0.43, 0, 0.5), Fp(0.47, 0, 0.04), R(0.16), 12, cFalda.clone().multiplyScalar(0.9), R(0.21));  // la caída del corte
            for (const b of [-0.09, 0.09]) gema(fig, ico, Fp(0.55, b, 0.04), R(0.08), R(0.04), R(0.045), rot, cPelo);   // los pies
            tubo(fig, Fp(-0.03, 0, 0.56), Fp(-0.07, 0, 0.98), R(0.155), 12, cBlusa, R(0.15));                          // el torso (güipil)
            gema(fig, ico1, Fp(-0.06, 0, 0.96), R(0.12), R(0.07), R(0.2), rot, cBlusa);                                 // los hombros
            for (const b of [-0.2, 0.2]) {
              tubo(fig, Fp(-0.06, b, 0.95), Fp(0.07, b * 1.08, 0.72), R(0.05), 8, cBlusa.clone().multiplyScalar(0.92));
              tubo(fig, Fp(0.07, b * 1.08, 0.72), Fp(0.22, b * 0.35, 0.7), R(0.04), 8, piel);
              gema(fig, ico, Fp(0.24, b * 0.3, 0.7), R(0.045), R(0.03), R(0.04), rot, piel);
            }
            tubo(fig, Fp(-0.07, 0, 0.98), Fp(-0.07, 0, 1.08), R(0.05), 8, piel);
            gema(fig, ico1, Fp(-0.06, 0, 1.18), R(0.1), R(0.12), R(0.1), rot, piel);                                    // la cabeza, sin rostro
            gema(fig, ico1, Fp(-0.09, 0, 1.21), R(0.105), R(0.11), R(0.1), rot, cPelo);
            tubo(fig, Fp(-0.17, 0, 1.15), Fp(-0.21, 0, 0.82), R(0.035), 6, cPelo, R(0.025));                              // la trenza
            VC = { P: Fp(0.14, 0, 0.72), rx: R(0.17), ry: R(0.17), rz: R(0.16), rot };
          } else {
            // recostada: la cadera al medio de la cama, el torso alzado sobre una lona doblada, las rodillas dobladas
            const z = 0.39;
            cajaR(fig, fu - 0.62 * S * fx, fv - 0.62 * S * fy, 0.3 * S, 0.34 * S, fx, fy, z, z + 0.22 * S, cLona.clone().multiplyScalar(0.9));
            gema(fig, ico1, Fp(0, 0, z + 0.12), R(0.2), R(0.11), R(0.17), rot, cFalda);
            tubo(fig, Fp(-0.04, 0, z + 0.14), Fp(-0.55, 0, z + 0.36), R(0.155), 12, cBlusa, R(0.15));
            gema(fig, ico1, Fp(-0.55, 0, z + 0.37), R(0.08), R(0.12), R(0.2), rot, cBlusa);
            for (const b of [-0.1, 0.1]) {
              tubo(fig, Fp(0.02, b, z + 0.12), Fp(0.38, b * 1.2, z + 0.42), R(0.1), 10, cFalda, R(0.085));
              tubo(fig, Fp(0.38, b * 1.2, z + 0.42), Fp(0.62, b * 1.2, z + 0.04), R(0.085), 10, cFalda.clone().multiplyScalar(0.9), R(0.07));
              gema(fig, ico, Fp(0.68, b * 1.2, z + 0.04), R(0.08), R(0.04), R(0.045), rot, cPelo);
            }
            for (const b of [-0.2, 0.2]) {
              tubo(fig, Fp(-0.52, b, z + 0.38), Fp(-0.3, b * 1.15, z + 0.22), R(0.05), 8, cBlusa.clone().multiplyScalar(0.92));
              tubo(fig, Fp(-0.3, b * 1.15, z + 0.22), Fp(-0.1, b * 0.4, z + 0.36), R(0.04), 8, piel);
            }
            tubo(fig, Fp(-0.6, 0, z + 0.4), Fp(-0.67, 0, z + 0.47), R(0.05), 8, piel);
            gema(fig, ico1, Fp(-0.75, 0, z + 0.53), R(0.12), R(0.1), R(0.1), rot, piel);
            gema(fig, ico1, Fp(-0.79, 0, z + 0.54), R(0.12), R(0.105), R(0.105), rot, cPelo);
            VC = { P: Fp(-0.18, 0, z + 0.3), rx: R(0.19), ry: R(0.16), rz: R(0.17), rot };
          }
          gema(vientre, ico1, [0, 0, 0], VC.rx, VC.ry, VC.rz, VC.rot, cBlusa.clone().multiplyScalar(1.04));
        }
        // la palangana de metal y la lona en el piso, junto a la comadrona (genéricos)
        {
          const [pu, pv] = sentada ? [-0.6, 1.45] : [-1.05, 0.55], B = P3(pu, pv, 0.05);
          tubo(solido, B, [B[0], B[1] + 0.12 * M, B[2]], 0.2 * M, 16, cMetal, 0.27 * M);
          disco(solido, [B[0], B[1] + 0.11 * M, B[2]], 0.25 * M, 16, cMetal.clone().multiplyScalar(0.6));
          const [lu, lv] = sentada ? [-0.4, 2.35] : [-0.95, 1.65];
          cajaR(solido, lu, lv, 0.4, 0.3, 1, 0.3, 0.05, 0.08, cLona.clone().multiplyScalar(1.05));
        }

        // ================= afuera: leña apilada contra el lado de la cocina, árboles, vecinos, cerros
        for (let i = 0; i < 15; i++) { const a = (i % 5) * 0.17, b = Math.floor(i / 5) * 0.16; tubo(solido, P3(-2.2 + 0.06 * hz(i, 61), CV + 0.35 + a, 0.1 + b), P3(-0.9, CV + 0.35 + a + 0.05 * hz(i, 62), 0.1 + b), 0.07 * M, 7, cTronco.clone().multiplyScalar(0.8 + 0.3 * hz(i, 63))); }
        tubo(solido, P3(-1.6, CV + 1.5, 0.05), P3(-1.6, CV + 1.5, 0.45), 0.22 * M, 12, cTronco.clone().multiplyScalar(0.9));   // el tronco de rajar
        disco(solido, P3(-1.6, CV + 1.5, 0.45), 0.22 * M, 12, cTronco.clone().lerp(tonos.arena, 0.4));
        const arbol = (B, Ht, k, base) => {
          const top = [B[0], B[1] + Ht * M, B[2]];
          tubo(solido, B, top, 0.18 * M, 8, cTronco, 0.1 * M);
          for (let b = 0; b < 5; b++) {
            const a = hz(k * 5 + b, 64) * TAU, hb = Ht * (0.6 + 0.08 * b), rr = 1.2 + 0.8 * hz(k * 5 + b, 65);
            const Q = [B[0] + Math.cos(a) * rr * M, B[1] + (hb + 0.5) * M, B[2] + Math.sin(a) * rr * M];
            gema(monte, ico1, Q, (1.4 + 0.5 * hz(k, 66)) * M, (1.0 + 0.3 * hz(k, 67)) * M, (1.3 + 0.5 * hz(k, 68)) * M, hz(k * 5 + b, 69) * 3, cMonte.clone().multiplyScalar(0.85 + 0.3 * hz(k * 5 + b, 70)), 0.2);
          }
          gema(monte, ico1, [top[0], top[1] + 0.4 * M, top[2]], 1.6 * M, 1.2 * M, 1.6 * M, hz(k, 71), cMonte.clone().multiplyScalar(1.05), 0.2);
        };
        const ARB = [[-9, -12], [-11, 9], [11, -12], [-42, -32], [-44, 30], [42, -2], [-6, 40], [4, -42], [30, 34], [28, -36], [-28, 34], [-30, -34], [64, 14], [62, -16], [-62, 6], [-60, -14]];
        ARB.forEach(([u, v], i) => arbol(E(u + (hz(i, 72) - 0.5) * 3, v + (hz(i, 73) - 0.5) * 3, -0.1), 5 + 2.5 * hz(i, 74), i));

        // ---- las casas de los vecinos: genéricas, de tablas y lámina, con su puerta y su ventana
        const nVec = clamp(p.vecinos | 0, 0, 6), casasV = [];
        for (let i = 0; i < nVec; i++) {
          const [u0, v0, a0] = VECINOS[i], a = a0 + (hz(i, 75) - 0.5) * 0.5, fx = Math.cos(a), fy = Math.sin(a);
          const Lc = (du, dv) => [u0 + du * fx - dv * fy, v0 + du * fy + dv * fx];
          const Q = (du, dv, h) => { const [u, v] = Lc(du, dv); return E(u, v, h); };
          const cu = 2.2, cv = 3.0, hw = 2.2, ri = 3.0;
          const muros = [[[cu, -cv], [cu, cv], [1, 0]], [[-cu, cv], [-cu, -cv], [-1, 0]], [[-cu, -cv], [cu, -cv], [0, -1]], [[cu, cv], [-cu, cv], [0, 1]]];
          for (const [A, B, n] of muros) {
            const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ns = Math.round(L / 0.35), ref = dirL(n[0] * fx - n[1] * fy, n[0] * fy + n[1] * fx);
            for (let j = 0; j < ns; j++) {
              const f0 = j / ns, f1 = (j + 1) / ns, pa = [A[0] + (B[0] - A[0]) * f0, A[1] + (B[1] - A[1]) * f0], pb = [A[0] + (B[0] - A[0]) * f1, A[1] + (B[1] - A[1]) * f1];
              const ha = n[1] !== 0 ? hw + (ri - hw) * (1 - Math.abs(pa[0]) / cu) : hw, hb = n[1] !== 0 ? hw + (ri - hw) * (1 - Math.abs(pb[0]) / cu) : hw;
              cara(solido, [Q(pa[0], pa[1], 0), Q(pb[0], pb[1], 0), Q(pb[0], pb[1], hb), Q(pa[0], pa[1], ha)], cTabla.clone().multiplyScalar(0.82 + 0.2 * hz(i * 50 + j, 76) - 0.06 * (j % 2)), ref);
            }
          }
          for (const sg of [-1, 1]) {
            const uE = sg * (cu + 0.4), hE = hw - 0.4 * (ri - hw) / cu, ns = Math.round(2 * (cv + 0.3) / 0.12);
            for (let j = 0; j < ns; j++) {
              const va = -cv - 0.3 + 2 * (cv + 0.3) * j / ns, vb = -cv - 0.3 + 2 * (cv + 0.3) * (j + 1) / ns;
              cara(lamina, [Q(uE, va, hE), Q(uE, vb, hE), Q(0, vb, ri + 0.03), Q(0, va, ri + 0.03)], (hz(i * 7 + Math.floor(j / 7), 77) < 0.25 ? cOxido : cLamina).clone().multiplyScalar(j % 2 ? 0.9 : 1.02), null);
            }
          }
          const dn = dirL(fx, fy), luzV = noche && hz(i, 78) < 0.75;
          cara(luzV ? focos : huecos, [Q(cu + 0.02, -0.4, 0.02), Q(cu + 0.02, 0.45, 0.02), Q(cu + 0.02, 0.45, 1.9), Q(cu + 0.02, -0.4, 1.9)], luzV ? cLuz.clone().multiplyScalar(0.55) : cHueco, dn);
          cara(luzV ? focos : huecos, [Q(cu + 0.02, 1.3, 1.0), Q(cu + 0.02, 2.1, 1.0), Q(cu + 0.02, 2.1, 1.5), Q(cu + 0.02, 1.3, 1.5)], luzV ? cLuz.clone().multiplyScalar(0.4) : cHueco, dn);
          if (luzV) brillos.push({ P: Q(cu + 0.8, 0, 1.1), k: 0.7 });
          // su leña y su tronco de rajar, al frente
          for (let j = 0; j < 6; j++) tubo(solido, Q(-1.2 + (j % 3) * 0.0, -cv - 0.35 - (j % 3) * 0.16, 0.08 + Math.floor(j / 3) * 0.15), Q(0.2, -cv - 0.35 - (j % 3) * 0.16, 0.08 + Math.floor(j / 3) * 0.15), 0.07 * M, 6, cTronco.clone().multiplyScalar(0.85 + 0.25 * hz(i * 9 + j, 79)));
          if (i === 0) humos.push({ P: Q(-0.5, 1.2, ri + 0.2), f: hz(i, 80) });
          casasV.push({ Lc, fx, fy, cu, cv });
        }

        // ---- los cerros verdes alrededor (un anillo de lomas con monte en las faldas)
        function cerroH(a, rr) {
          const x = (rr - R0) / 160; if (x <= 0 || x >= 1) return 0;
          let hm = 0; for (let o = 1; o <= 3; o++) { const ph = hz(o, 90) * TAU; hm += (Math.sin(a * (o * 2 + 1) + ph) * 0.5 + 0.5) / o; }
          const pico = 18 + 34 * hm / 1.83;
          return pico * Math.pow(Math.sin(Math.PI * Math.min(1, x * 1.35)), 1.3) * (x < 0.74 ? 1 : 1 - lisa(0.74, 1, x));
        }
        {
          const NA = 120, NRr = 18, q0 = cerros.pos.length / 3;
          for (let i = 0; i <= NA; i++) for (let j = 0; j <= NRr; j++) {
            const a = TAU * i / NA, rr = R0 + 160 * j / NRr, u = Math.cos(a) * rr, v = Math.sin(a) * rr;
            const h = cerroH(a, rr), dh = cerroH(a, rr + 4) - cerroH(a, rr - 4);
            const n1 = ruido(u, v, 25, 91), n2 = ruido(u, v, 8, 92);
            c.copy(cCerro).lerp(cCerroAlto, clamp(h / 40, 0, 1)).lerp(cMonte, 0.45 * lisa(0.45, 0.85, n1)).multiplyScalar(0.88 + 0.18 * n2);
            if (j === 0) c.lerp(cPasto, 0.6);
            const l = sombra(-Math.cos(a) * dh / 8, 1, Math.sin(a) * dh / 8);
            const P = ES0(u, v, 0.02 + h); cerros.pos.push(...P); cerros.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < NA; i++) for (let j = 0; j < NRr; j++) {
            const a = q0 + i * (NRr + 1) + j, b = a + 1, d = a + NRr + 1, e = d + 1;
            cerros.idx.push(a, b, d, b, e, d);
          }
          for (let i = 0; i < 260; i++) {   // matas de monte en las lomas
            const a = hz(i, 93) * TAU, rr = R0 + 6 + 120 * Math.sqrt(hz(i, 94)), h = cerroH(a, rr);
            const B = ES0(Math.cos(a) * rr, Math.sin(a) * rr, h), s = 1.6 + 2.2 * hz(i, 95);
            gema(monte, ico, [B[0], B[1] + 0.6 * s * M, B[2]], 1.2 * s * M, 0.9 * s * M, 1.1 * s * M, hz(i, 96) * 3, cMonte.clone().multiplyScalar(0.75 + 0.35 * hz(i, 97)), 0.2);
          }
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(cerros, { desfase: 1, lejos: 0.4 }, 2);
        poner(vereda, { desfase: 3 }, 3);
        poner(solido, {}, 3); poner(lamina, {}, 3); poner(monte, {}, 3); poner(milpa, {}, 3);
        poner(huecos, { desfase: 2 }, 4);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;
        const matFuego = malla.material({}); malla.poner(fuego, matFuego, 4);
        const matFig = malla.material({}); malla.poner(fig, matFig, 4);
        const matVientre = malla.material({});
        const mVientre = new THREE.Mesh(malla.geometria(vientre), matVientre); mVientre.frustumCulled = false; mVientre.renderOrder = 4;
        mVientre.position.set(VC.P[0], VC.P[1], VC.P[2]); scene.add(mVientre);

        // ================= el brillo del fuego y de las luces (tiembla) y el humo del fogón
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length * 2);
          brillos.forEach((b, i) => { pos.set(b.P, i * 3); fa[i * 2] = hz(i, 140); fa[i * 2 + 1] = b.k; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.0 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute vec2 aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 40.0); vA = aF.y * (0.8 + 0.12 * sin(uT * 7.3 + aF.x * 40.0) + 0.08 * sin(uT * 2.9 + aF.x * 17.0)); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        if (humos.length) {
          const NPh = 9, g = new THREE.BufferGeometry(), pos = new Float32Array(humos.length * NPh * 3), fa = new Float32Array(humos.length * NPh * 2);
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { pos.set(h.P, (i * NPh + j) * 3); fa[(i * NPh + j) * 2] = h.f; fa[(i * NPh + j) * 2 + 1] = j / NPh; } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const vi = D2(Math.cos(2.2), Math.sin(2.2));
          const mH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], -vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.14 : 0.38 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / 7.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 4.0, a * 6.5, uV.y * a * a * 4.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.4 + 2.2 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 70.0); vA = (1.0 - a) * smoothstep(0.0, 0.12, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }

        // ================= la gente: la comadrona, los familiares (el primero sale en sale_s), los vecinos
        const nF = clamp(p.familiares | 0, 0, 3), SALE = p.sale_s === undefined || p.sale_s === null ? null : +p.sale_s;
        const VEL = 1.45;
        const salida = polil([[1.75, 3.45]].concat(VEREDA.slice(1)));
        const roles = [sentada ? { mujer: true, u: -0.15, v: 1.3, mira: [-0.75, 0.7], pose: () => ({ nombre: "atender" }) } : { mujer: true, u: -0.95, v: 1.05, mira: [-1, 0.1], pose: () => ({ nombre: "atender" }) }];
        if (nF >= 1) roles.push({ sale: true, u: 1.75, v: 3.45, mira: [-1, -0.55], pose: (t) => (SALE !== null && t >= SALE ? "caminar" : "de_pie") });
        if (nF >= 2) roles.push({ mujer: true, u: sentada ? -1.7 : -1.45, v: sentada ? 3.15 : 2.85, mira: sentada ? [0.4, -1] : [-0.3, -1],
          pose: (t) => (SALE !== null && t >= SALE - 1.2 && t < SALE + 3.5 ? { nombre: "gesticular" } : { nombre: "hablar" }) });
        if (nF >= 3) roles.push({ u: 1.2, v: 1.0, mira: [-1, 0.45], pose: () => "de_pie" });
        // la comadrona y la mujer que habla junto a la embarazada son mujeres (objeto «mujer»); el familiar que sale y el que
        // espera, «persona». Cada rol sabe en qué flota va y en qué lugar de ella
        const rolesM = roles.filter((q) => q.mujer), rolesH = roles.filter((q) => !q.mujer);
        rolesM.forEach((q, j) => { q.fl = "M"; q.j = j; }); rolesH.forEach((q, j) => { q.fl = "H"; q.j = j; });
        const flCasa = {
          M: rolesM.length ? ctx.flota("mujer", rolesM.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 11 + np * 5) % 997, pose: (i, t) => rolesM[i].pose(t) }) : null,
          H: rolesH.length ? ctx.flota("persona", rolesH.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 11 + np * 5 + 3) % 997, pose: (i, t) => rolesH[i].pose(t) }) : null,
        };
        const vecG = [];
        casasV.forEach((cv, i) => { if (noche && i % 2) return; vecG.push({ i, hacha: i % 2 === 0, Lc: cv.Lc, fx: cv.fx, fy: cv.fy, cv: cv.cv }); });
        const flVec = vecG.length ? ctx.flota("persona", vecG.length, { tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991,
          pose: (i) => (vecG[i].hacha ? { nombre: "hachar", periodo: 2.4 + 0.4 * hz(i, 81) } : "de_pie") }) : null;

        return { id: p.id, M, mats, matFig, matVientre, matFuego, mVientre, uPx, uT, W2, D2, roles, flCasa, salida, SALE, VEL, vecG, flVec, hz };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.1 * kb;
        s.matFig.uniforms.uBrillo.value = 1 + 0.5 * kb; s.matVientre.uniforms.uBrillo.value = 1 + 0.5 * kb;
        s.matFuego.uniforms.uBrillo.value = 1.6 + 0.35 * Math.sin(t * 9.1) + 0.2 * Math.sin(t * 23.7 + 1.3) + 0.15 * Math.sin(t * 5.3 + 0.7);
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // el vientre respira (≈ 15 por minuto)
        const r = 1 + 0.035 * Math.sin(TAU * t / 4.2);
        s.mVientre.scale.set(r, 1 + 0.02 * Math.sin(TAU * t / 4.2), r);
        s.roles.forEach((q, i) => {
          let u = q.u, v = q.v, du = q.mira[0], dv = q.mira[1], sp = 0, k = 1;
          if (q.sale && s.SALE !== null && t >= s.SALE) {
            const d = (t - s.SALE) * s.VEL;
            [u, v, du, dv] = enPol(s.salida, d); sp = s.VEL;
            k = 1 - clamp((d - (s.salida.L - 3)) / 3, 0, 1);
          }
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
          s.flCasa[q.fl].poner(q.j, x, y, dx, dy, k, 0, sp);
        });
        for (const f of [s.flCasa.M, s.flCasa.H]) if (f) f.listo();
        if (s.flVec) {
          s.vecG.forEach((g, i) => {
            const [u, v] = g.hacha ? g.Lc(-0.4, -g.cv - 1.7) : g.Lc(2.9, -1.2), [du, dv] = g.hacha ? [-g.fy, g.fx] : [g.fx, g.fy];
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(g.hacha ? du : du, g.hacha ? dv : dv);
            s.flVec.poner(i, x, y, dx, dy, 1, 0, 0);
          });
          s.flVec.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
