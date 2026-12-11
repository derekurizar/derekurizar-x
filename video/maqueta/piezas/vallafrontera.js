// Pieza «vallafrontera» (ficha: vallafrontera.json; reglas: scripts/maqueta_tipos/vallafrontera.py): el escenario de una
// frontera GENÉRICA en un llano, en METROS × `tamano`, centrado en `lugar` (el punto de la valla junto al grupo) y orientado por
// `rumbo` (u: a lo largo de la valla; v: a su izquierda. El lado v < 0 es el del camino de patrulla; v > 0, el otro lado).
// - El LLANO (árido o de pasto, con su ruido de tono, matorrales, piedras y un cauce seco) a los dos lados.
// - La VALLA: barrotes verticales de acero sobre su zapata de concreto, con su travesaño arriba, de `largo_m` y `alto_m`; de
//   cerca barrote por barrote (se ve a través), a lo lejos más ralos.
// - Del lado de la patrulla: la franja raspada junto a la valla, el CAMINO DE PATRULLA de tierra con sus roderas, POSTES DE LUZ
//   cada 60 m (encendidos de noche, con su charco de luz) y TORRES DE CÁMARA cada 240 m cuya cabeza gira despacio.
// - El GRUPO: personas genéricas que esperan junto a la valla (de pie y algunas sentadas en piedras); se voltean cuando llegan
//   los agentes. El grupo ilustra, no cuenta. Con `personajes: true`, el grupo es de la biblioteca design/personajes/
//   (migrante_joven, migrante_mujer y migrante_mayor, por la semilla); sin él, `persona` como siempre.
// - Las PATRULLAS: camionetas pick-up blancas sin logos ni barra de luces que llegan por el camino (frenan con su polvo) y se
//   detienen junto al grupo en `llegada_s` (una cada 2.5 s); de cada una bajan agentes sin rostro, de uniforme liso de un
//   solo tono, que caminan hasta el grupo y se quedan de pie frente a él.
// - Un FURGÓN blanco sin rótulos estacionado aparte, sobre una explanada de grava (con `bus`).
// - De noche (ES.noche): las lámparas, los faros y los pilotos encendidos; las ventanas del furgón con luz tenue.
// Seek puro: todo lo que se mueve es función de t. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni marcas.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  // el recorrido de una camioneta que llega y frena: dónde va (metros desde su alto, negativo = antes) y su velocidad
  const V0 = 13, TF = 5;                       // m/s antes de frenar; segundos de frenado
  const llegada = (t, T) => {
    const d = T - t;
    if (d <= 0) return [0, 0];
    if (d <= TF) { const a = V0 / TF; return [-0.5 * a * d * d, a * d]; }
    return [-0.5 * V0 * TF - V0 * (d - TF), V0];
  };
  MAQ.PIEZAS.vallafrontera = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, ctx.altura(x, y) + h * M, -y]; };
        const XW = (x, y, z) => E(x, z, y);
        const XL = (x, y, z) => [x, y, z];
        const arido = p.suelo !== "pasto";

        // ---- los tonos (todos del estilo)
        const cLlano = arido ? tonos.arena.clone().lerp(lin(COL.tierra_media), 0.3) : tonos.campo.clone();
        const cLlano2 = arido ? tonos.arena.clone().lerp(tonos.calle, 0.35).multiplyScalar(oscuro ? 1.0 : 1.06) : tonos.campo2.clone();
        const cRaspado = tonos.arena.clone().lerp(tonos.calle, 0.5).multiplyScalar(oscuro ? 1.1 : 1.1);
        const cCamino = tonos.calle.clone().lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 1.05 : 0.98);
        const cRodera = cCamino.clone().multiplyScalar(0.76);
        const cCauce = cLlano.clone().lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 0.85 : 0.86);
        const cMata = (arido ? tonos.verde.clone().lerp(lin(COL.tierra_media), 0.45) : tonos.verde.clone()).multiplyScalar(oscuro ? 1.3 : 0.78);
        const cPiedra = tonos.arena.clone().lerp(tonos.asfalto, 0.45);
        const cAcero = tonos.asfalto.clone().lerp(lin(COL.tierra_alta), 0.25).multiplyScalar(oscuro ? 1.1 : 0.62);
        const cAceroO = cAcero.clone().multiplyScalar(0.72);
        const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.4);
        const cPoste = tonos.asfalto.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.0 : 0.8);
        const cBlanco = tonos.muro.clone().lerp(lin(COL.costa), 0.35).multiplyScalar(oscuro ? 1.25 : 1.12);
        const cVidrio = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.55 : 0.32);
        const cLlanta = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.5 : 0.22);
        const cRin = tonos.muro.clone().lerp(tonos.asfalto, 0.4);
        const cLuz = lin(COL.luces);
        const cFaro = noche ? cLuz.clone() : cBlanco.clone().lerp(cVidrio, 0.25);
        const cPiloto = noche ? tonos.mal.clone().multiplyScalar(1.4) : tonos.mal.clone().multiplyScalar(0.8);
        const cGrava = cRaspado.clone().lerp(tonos.asfalto, 0.25);
        const cUnif = lin(COL.tierra_media).lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 1.5 : 0.95);
        const cPolvo = tonos.arena.clone().multiplyScalar(noche ? 0.02 : 0.07);
        const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;

        // ---- caras con la luz horneada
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
        const tubo = (acc, A, B, rr, seg, col, tapa) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          const o = (q) => [0, 1, 2].map((j) => (Math.cos(q) * p1[j] + Math.sin(q) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
            cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
            if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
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
        const gmu = (acc, u, v, h, rx, ry, rz, rot, col) => gema(acc, E(u, v, h), rx * M, ry * M, rz * M, rot, col);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, h, cel, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cel)), nv = Math.max(1, Math.round((v1 - v0) / cel)), l = sombra(0, 1, 0);
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h), c = colf(uu, vv); acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const franja = (acc, pts, ancho, off, h, colf) => {
          const l = sombra(0, 1, 0), N = pts.map((P, i) => {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv) || 1;
            return [-dv / L, du / L]; });
          for (let i = 0; i < pts.length - 1; i++) {
            const q = acc.pos.length / 3;
            for (const [j, s] of [[i, 1], [i + 1, 1], [i + 1, -1], [i, -1]]) {
              const w = off + s * ancho / 2, uu = pts[j][0] + N[j][0] * w, vv = pts[j][1] + N[j][1] * w, P = E(uu, vv, h), c = colf(uu, vv);
              acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
            }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const mats = [];
        const nueva = () => malla.nueva();
        const poner = (acc, op) => { const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); mats.push(m.material); return m; };

        // ================= las medidas
        const H = clamp(p.largo_m / 2, 50, 1000), A = clamp(p.alto_m, 4, 10), VC = -15, VA = 320;   // medio largo, alto, camino, ancho del llano
        const GU = 0, GV = -3.4;                                  // el centro del grupo
        const piso = nueva(), marcas = nueva(), solido = nueva(), veg = nueva(), acero = nueva(), vid = nueva();

        // ================= el llano, la franja raspada, el camino de patrulla y un cauce seco
        const U0 = -H - 70, U1 = H + 70;
        const tonoLlano = (u, v) => cLlano.clone().lerp(cLlano2, clamp(ruido(u, v, 46, 3) * 1.3 - 0.15, 0, 1)).multiplyScalar(0.93 + 0.1 * ruido(u, v, 8, 4));
        losa(piso, U0, U1, -VA, VA, 0.14, 14, tonoLlano);
        const recta = (v, paso) => { const P = []; for (let u = U0 + 4; u <= U1 - 4; u += paso) P.push([u, v]); return P; };
        franja(marcas, recta(-4.6, 8), 8.4, 0, 0.17, (u, v) => cRaspado.clone().multiplyScalar(0.95 + 0.08 * ruido(u, v, 5, 6)));
        franja(marcas, recta(VC, 8), 7.5, 0, 0.18, (u, v) => cCamino.clone().multiplyScalar(0.94 + 0.1 * ruido(u, v, 6, 7)));
        for (const o of [-1.0, 1.0]) franja(marcas, recta(VC + o, 8), 0.55, 0, 0.2, () => cRodera);
        franja(marcas, recta(3.2, 8), 5.0, 0, 0.16, (u, v) => cRaspado.clone().lerp(cLlano, 0.5));     // el otro lado, apenas raspado
        // el cauce seco: serpentea lejos del camino, del lado de la patrulla y del otro
        for (const [v0, amp, k] of [[-95, 18, 1], [70, 22, 2]]) {
          const P = []; for (let u = U0 + 6; u <= U1 - 6; u += 6) P.push([u, v0 + amp * Math.sin(u / 70 + k * 1.7) + 6 * Math.sin(u / 23 + k)]);
          franja(marcas, P, 6.5, 0, 0.16, (u, v) => cCauce.clone().multiplyScalar(0.92 + 0.12 * ruido(u, v, 4, 8)));
          franja(marcas, P, 2.2, 0, 0.17, () => cCauce.clone().lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 1.15 : 1.08));
        }
        // la explanada de grava del furgón
        const BU = 62, BVv = -30;
        if (p.bus) losa(marcas, BU - 13, BU + 13, BVv - 7, BVv + 7, 0.19, 2, (u, v) => cGrava.clone().multiplyScalar(0.9 + 0.15 * ruido(u, v, 1.5, 9)));
        const libre = (u, v, m) => {
          if (u < U0 + 2 || u > U1 - 2 || Math.abs(v) > VA - 2) return false;
          if (v > -9.5 - m && v < 6.2 + m) return false;                       // la valla y sus franjas
          if (Math.abs(v - VC) < 4.5 + m) return false;                         // el camino
          if (p.bus && Math.abs(u - BU) < 15 + m && Math.abs(v - BVv) < 9 + m) return false;
          return true;
        };
        // matorrales, piedras y alguna mata más alta
        for (let i = 0, n = 0; i < 4200 && n < 1100; i++) {
          const u = U0 + (U1 - U0) * hz(i, 31), v = -VA + 2 * VA * hz(i, 32);
          if (!libre(u, v, 0)) continue; n++;
          const big = hz(i, 38) < 0.12, rr = (big ? 0.9 : 0.4) + (big ? 0.7 : 0.35) * hz(i, 33);
          const c = cMata.clone().multiplyScalar(0.78 + 0.35 * hz(i, 37));
          gmu(veg, u, v, rr * 0.45, rr, rr * (0.55 + 0.25 * hz(i, 34)), rr * (0.8 + 0.3 * hz(i, 35)), hz(i, 36) * 3, c);
          if (big) for (let j = 0; j < 3; j++) { const a = TAU * (j / 3 + hz(i, 39)); gmu(veg, u + Math.cos(a) * rr * 0.6, v + Math.sin(a) * rr * 0.6, rr * 0.35, rr * 0.6, rr * 0.45, rr * 0.6, a, c.clone().multiplyScalar(0.9 + 0.08 * j)); }
        }
        for (let i = 0, n = 0; i < 1500 && n < 260; i++) {
          const u = U0 + (U1 - U0) * hz(i, 41), v = -VA + 2 * VA * hz(i, 42);
          if (!libre(u, v, 0)) continue; n++;
          const rr = 0.25 + 0.55 * hz(i, 43) * hz(i, 44);
          gmu(solido, u, v, rr * 0.25, rr * 1.2, rr * 0.6, rr, hz(i, 45) * 3, cPiedra.clone().multiplyScalar(0.8 + 0.3 * hz(i, 46)));
        }

        // ================= la valla: zapata, barrotes, travesaño (de cerca uno por uno; a lo lejos, más ralos)
        cw(solido, -H, H, -0.55, 0.55, -0.05, 0.32, cConc, { tope: cConc.clone().multiplyScalar(1.05) });
        const BW = 0.16, NEAR = Math.min(H, 170);
        for (let u = -H; u < H; ) {
          const lejos = Math.abs(u) > NEAR, paso = lejos ? (Math.abs(u) > 420 ? 1.05 : 0.62) : 0.31;
          const k = Math.round(u * 10), dh = 0.04 * (hz(k, 51) - 0.5);
          const c = cAcero.clone().multiplyScalar(0.9 + 0.16 * hz(k, 52));
          cw(acero, u, u + BW, -BW / 2, BW / 2, 0.3, A - 0.55 + dh, c);
          u += paso;
        }
        // el travesaño de arriba: una placa con su labio y las juntas cada 6 m
        cw(acero, -H, H, -0.2, 0.2, A - 0.6, A, cAceroO, { tope: cAcero, fondo: true });
        for (let u = -H + 6; u < H; u += 6) cw(acero, u - 0.06, u + 0.06, -0.23, 0.23, A - 0.62, A + 0.03, cAcero.clone().multiplyScalar(0.8));
        // contrafuertes del lado de la patrulla cada 30 m (cerca)
        for (let u = -NEAR + 15; u < NEAR; u += 30) {
          twu(acero, u, -0.2, 0.3, u, -2.4, 0.1, 0.09, 8, cAceroO, null);
          cw(solido, u - 0.4, u + 0.4, -2.8, -2.0, 0, 0.18, cConc);
        }

        // ================= postes de luz cada 60 m y torres de cámara cada 240 m
        const LUCES = [];   // [u, v, h, clase, alfa]
        for (let u = 20 - 60 * Math.floor((H + 20) / 60); u <= H - 10; u += 60) {
          if (u < -H + 5) continue;
          const v = -6.2;
          cw(solido, u - 0.45, u + 0.45, v - 0.45, v + 0.45, 0, 0.35, cConc);
          twu(solido, u, v, 0.35, u, v, 9.2, 0.12, 12, cPoste, cPoste);
          twu(solido, u, v, 9.0, u, v + 2.1, 9.35, 0.06, 8, cPoste, null);
          cw(solido, u - 0.32, u + 0.32, v + 1.8, v + 2.6, 9.1, 9.42, cPoste, { fondo: true });
          cw(vid, u - 0.26, u + 0.26, v + 1.86, v + 2.54, 9.06, 9.1, noche ? cLuz : cVidrio.clone().lerp(cBlanco, 0.4), { fondo: true });
          cw(solido, u - 0.3, u + 0.3, v - 0.42, v - 0.2, 1.2, 1.9, cPoste);      // la caja eléctrica
          LUCES.push([u, v + 2.2, 8.95, 0, 1.0]);
        }
        const torres = [];
        for (let u = -60 - 240 * Math.floor((H - 60) / 240); u <= H - 30; u += 240) {
          if (u < -H + 20) continue;
          const v = -10.6;
          cw(solido, u - 0.7, u + 0.7, v - 0.7, v + 0.7, 0, 0.4, cConc);
          twu(solido, u, v, 0.4, u, v, 13.0, 0.18, 12, cPoste, cPoste);
          cw(solido, u - 0.5, u + 0.5, v - 0.15, v + 0.15, 2.5, 3.6, cPoste);   // el gabinete
          cw(solido, u - 0.7, u + 0.7, v - 0.7, v + 0.7, 12.6, 12.75, cPoste);
          cw(solido, u - 0.45, u + 0.45, v - 0.45, v + 0.05, 10.8, 11.6, cBlanco.clone().multiplyScalar(0.85));   // un panel
          torres.push([u, v]);
          LUCES.push([u, v, 13.2, 2, 0.6]);
        }

        // ================= las mallas fijas
        poner(piso, { desfase: 1 });
        poner(marcas, { desfase: 3 });
        poner(solido, { desfase: 1 });
        poner(veg);
        poner(acero);
        const mVid = poner(vid, { desfase: 2 }); mats.splice(mats.indexOf(mVid.material), 1);
        const BV = noche ? 1.8 : 1.0;

        // ================= lo que se mueve: geometrías en METROS locales (x adelante, y arriba, z a la derecha)
        const geos = {};
        const geo = (clave, hacer) => { if (!geos[clave]) { const acc = malla.nueva(); hacer(acc); geos[clave] = malla.geometria(acc); } return geos[clave]; };
        const matMov = malla.material(); mats.push(matMov);
        const mm = (g) => { const m = new THREE.Mesh(g, matMov); m.frustumCulled = false; m.renderOrder = 4; return m; };
        // la cabeza de la cámara (gira)
        const gCam = geo("camara", (acc) => {
          bx(acc, XL, -0.25, 0.25, 0, 0.35, -0.25, 0.25, cPoste);
          bx(acc, XL, -0.2, 0.75, 0.32, 0.72, -0.2, 0.2, cBlanco.clone().multiplyScalar(0.9));
          tubo(acc, [0.75, 0.52, 0], [0.86, 0.52, 0], 0.12, 12, cVidrio, cVidrio);
          bx(acc, XL, -0.24, 0.85, 0.72, 0.76, -0.26, 0.26, cPoste);
        });
        const camaras = torres.map(([u, v], i) => {
          const m = mm(gCam), P = E(u, v, 12.75); m.position.set(P[0], P[1], P[2]); m.scale.setScalar(M); m.rotation.order = "YXZ"; scene.add(m);
          return { m, f: hz(i, 61) * TAU };
        });
        // la camioneta pick-up genérica (5.6 × 2.0 m; sin logos, sin barra de luces). Origen: el centro, en el suelo
        const pickup = (acc, k) => {
          const cB = cBlanco.clone().multiplyScalar(0.96 + 0.05 * k), cO = cB.clone().multiplyScalar(0.8), cN = cLlanta.clone().lerp(cPoste, 0.3);
          bx(acc, XL, -2.8, 2.8, 0.5, 1.05, -0.98, 0.98, cB);                                   // la carrocería baja
          bx(acc, XL, 1.55, 2.8, 1.05, 1.16, -0.95, 0.95, cB);                                  // el cofre
          bx(acc, XL, -0.35, 1.5, 1.05, 1.86, -0.93, 0.93, cB, { tope: cB.clone().multiplyScalar(1.04) });   // la cabina
          cara(acc, [[1.5, 1.12, -0.88], [1.5, 1.12, 0.88], [1.22, 1.82, 0.84], [1.22, 1.82, -0.84]], cVidrio, [1, 0.4, 0]);      // parabrisas
          cara(acc, [[1.56, 1.06, -0.93], [1.56, 1.06, 0.93], [1.5, 1.12, 0.93], [1.5, 1.12, -0.93]], cO, [1, 0.5, 0]);
          for (const z of [-1, 1]) {
            const zz = z * 0.94;
            cara(acc, [[-0.2, 1.16, zz], [0.62, 1.16, zz], [0.62, 1.74, zz], [-0.2, 1.74, zz]], cVidrio, [0, 0, z]);           // ventanas
            cara(acc, [[0.72, 1.16, zz], [1.36, 1.16, zz], [1.18, 1.74, zz], [0.72, 1.74, zz]], cVidrio, [0, 0, z]);
            cara(acc, [[0.66, 0.55, z * 0.985], [0.68, 0.55, z * 0.985], [0.68, 1.8, z * 0.985], [0.66, 1.8, z * 0.985]], cO, [0, 0, z]);   // junta de puertas
            bx(acc, XL, 1.25, 1.42, 1.42, 1.6, z > 0 ? 0.93 : -1.12, z > 0 ? 1.12 : -0.93, cN);                          // espejo
            bx(acc, XL, -2.8, -0.38, 1.05, 1.5, z > 0 ? 0.88 : -0.98, z > 0 ? 0.98 : -0.88, cB, { tope: cO });          // costado de la batea
            for (const x of [1.75, -1.75]) bx(acc, XL, x - 0.62, x + 0.62, 0.5, 0.92, z > 0 ? 0.97 : -1.01, z > 0 ? 1.01 : -0.97, cN);   // salpicaderas
            bx(acc, XL, -0.3, 1.5, 0.42, 0.52, z > 0 ? 0.9 : -1.06, z > 0 ? 1.06 : -0.9, cN);                           // estribo
          }
          bx(acc, XL, -2.8, -2.7, 1.05, 1.48, -0.88, 0.88, cO);                                // la compuerta
          bx(acc, XL, -2.7, -0.4, 0.98, 1.06, -0.88, 0.88, cN);                                // el piso de la batea
          bx(acc, XL, 2.8, 2.95, 0.42, 0.7, -0.98, 0.98, cN); bx(acc, XL, -2.95, -2.8, 0.42, 0.66, -0.98, 0.98, cN);   // defensas
          bx(acc, XL, 2.8, 2.84, 0.74, 1.0, -0.42, 0.42, cN);                                  // parrilla
          for (const z of [-0.72, 0.72]) {
            bx(acc, XL, 2.8, 2.86, 0.8, 0.98, z - 0.16, z + 0.16, cFaro);
            bx(acc, XL, -2.86, -2.8, 0.95, 1.25, z - 0.1, z + 0.1, cPiloto);
          }
        };
        const llanta = (acc) => {   // radio 0.4, eje z
          tubo(acc, [0, 0, -0.14], [0, 0, 0.14], 0.4, 16, cLlanta, cLlanta);
          tubo(acc, [0, 0, -0.15], [0, 0, 0.15], 0.22, 12, cRin, cRin);
          for (let i = 0; i < 5; i++) { const a = TAU * i / 5; bx(acc, (x, y, z) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y, z], 0.05, 0.21, -0.025, 0.025, -0.16, 0.16, cLlanta); }
        };
        const polvoG = geo("polvo", (acc) => gema(acc, [0, 0, 0], 1, 0.7, 1, 0.4, cPolvo));
        const matPolvo = malla.material({ aditivo: true });
        // las patrullas: alto, hacia dónde mira y a qué hora llega cada una
        const NP = clamp(p.patrullas | 0, 0, 3), TL = +p.llegada_s || 0;
        const ALTOS = [[GU + 9, 1], [GU - 9, 1], [GU + 27, -1]];
        const pats = [];
        for (let i = 0; i < NP; i++) {
          const g = new THREE.Group(); g.rotation.order = "YXZ"; scene.add(g);
          g.add(mm(geo("pickup" + (i % 2), (acc) => pickup(acc, i % 2))));
          const ruedas = [];
          for (const x of [1.75, -1.75]) for (const z of [-0.86, 0.86]) { const w = mm(geo("llanta", llanta)); w.position.set(x, 0.4, z); g.add(w); ruedas.push(w); }
          const polvo = [0, 1, 2, 3, 4].map(() => { const m = new THREE.Mesh(polvoG, matPolvo); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return m; });
          pats.push({ g, ruedas, polvo, U: ALTOS[i][0], sg: ALTOS[i][1], T: TL + 2.5 * i });
        }
        // el furgón blanco sin rótulos (≈ 9 m), estacionado aparte
        if (p.bus) {
          const gF = geo("furgon", (acc) => {
            const cB = cBlanco.clone(), cO = cB.clone().multiplyScalar(0.8), cN = cLlanta.clone().lerp(cPoste, 0.3);
            bx(acc, XL, -4.5, 4.5, 0.55, 3.0, -1.2, 1.2, cB, { tope: cB.clone().multiplyScalar(1.05) });
            bx(acc, XL, -4.3, 3.6, 3.0, 3.12, -1.0, 1.0, cO);                                  // el techo
            cara(acc, [[4.5, 1.55, -1.12], [4.5, 1.55, 1.12], [4.38, 2.75, 1.08], [4.38, 2.75, -1.08]], cVidrio, [1, 0.1, 0]);
            for (const z of [-1, 1]) {
              for (let k = 0; k < 6; k++) { const x0 = -3.9 + k * 1.2; cara(acc, [[x0, 1.75, z * 1.21], [x0 + 1.0, 1.75, z * 1.21], [x0 + 1.0, 2.6, z * 1.21], [x0, 2.6, z * 1.21]], noche ? cLuz.clone().multiplyScalar(0.4) : cVidrio, [0, 0, z]); }
              cara(acc, [[3.4, 1.4, z * 1.21], [4.3, 1.4, z * 1.21], [4.3, 2.6, z * 1.21], [3.4, 2.6, z * 1.21]], cVidrio, [0, 0, z]);
              bx(acc, XL, -4.5, 4.5, 0.5, 0.75, z > 0 ? 1.18 : -1.24, z > 0 ? 1.24 : -1.18, cN);
              for (const x of [3.0, -2.9]) bx(acc, XL, x - 0.62, x + 0.62, 0.55, 1.05, z > 0 ? 1.19 : -1.23, z > 0 ? 1.23 : -1.19, cN);
            }
            bx(acc, XL, 4.5, 4.62, 0.42, 0.75, -1.2, 1.2, cN); bx(acc, XL, -4.62, -4.5, 0.42, 0.75, -1.2, 1.2, cN);
            for (const z of [-0.85, 0.85]) { bx(acc, XL, 4.5, 4.56, 0.9, 1.1, z - 0.2, z + 0.2, cFaro); bx(acc, XL, -4.56, -4.5, 1.0, 1.4, z - 0.12, z + 0.12, cPiloto); }
            for (const x of [3.0, -2.9]) for (const z of [-1.02, 1.02]) { const q = acc.pos.length; llanta({ pos: acc.pos, col: acc.col, idx: acc.idx }); for (let j = q; j < acc.pos.length; j += 3) { acc.pos[j] += x; acc.pos[j + 1] += 0.4; acc.pos[j + 2] += z; } }
          });
          const m = mm(gF), P = E(BU, BVv, 0.2); m.position.set(P[0], P[1], P[2]); m.scale.setScalar(M); m.rotation.order = "YXZ"; m.rotation.y = r + Math.PI + 0.12; scene.add(m);
        }

        // ================= la gente: el grupo que espera y los agentes
        const camisas = [tonos.secundario.clone().multiplyScalar(0.8), tonos.muro.clone().multiplyScalar(0.95), tonos.arena.clone(), tonos.techo.clone().multiplyScalar(0.9),
          lin(COL.costa).multiplyScalar(0.85), lin(COL.tierra_media).multiplyScalar(0.8)];
        const NG = clamp(p.grupo | 0, 0, 12), GRU = [];
        for (let i = 0, k = 0; GRU.length < NG && k < 400; k++) {
          const a = TAU * hz(k, 71), d = 0.9 + 2.6 * Math.sqrt(hz(k, 72)), u = GU + Math.cos(a) * d * 1.3, v = GV + Math.sin(a) * d * 0.6;
          if (v > -1.4 || GRU.some((q) => Math.hypot(q.u - u, q.v - v) < 0.95)) continue;
          const sentado = GRU.length > 0 && hz(k, 73) < 0.3;
          GRU.push({ u, v, sentado, rot: (hz(k, 74) - 0.5) * 1.6, f: hz(k, 75) }); i++;
        }
        // la piedra donde se sienta cada quien (en una malla propia: las fijas ya se pusieron)
        { const extra = nueva(); for (const q of GRU) if (q.sentado) gmu(extra, q.u, q.v, 0.35, 0.42, 0.26, 0.36, q.rot, cPiedra.clone().multiplyScalar(0.92)); poner(extra, { desfase: 1 }); }
        const opGr = { tamano: K * 1.2, lev: 0.16 * K, orden: 6, semilla: p.semilla % 991, pieza: p.id,
          color: (i) => camisas[(i + p.semilla) % camisas.length], pose: (i) => (GRU[i] && GRU[i].sentado ? { nombre: "sentado", banco: false } : "de_pie") };
        // m849: con `personajes`, migrantes de la biblioteca (un tipo por persona, por la semilla)
        const migr = (j) => { const u = hz(j, 76); return u < 0.45 ? "migrante_joven" : u < 0.78 ? "migrante_mujer" : "migrante_mayor"; };
        const flGr = !NG ? null : p.personajes === true && MAQ.GENTE ? MAQ.GENTE.flota(ctx, migr, NG, opGr) : ctx.flota("persona", NG, opGr);
        const NA = clamp(p.agentes | 0, 0, 6), AG = [];
        for (let i = 0; i < NA; i++) {
          const pi = NP ? i % NP : -1, j = NP ? Math.floor(i / NP) : i;
          const c = i - (NA - 1) / 2, tu = GU + 1.7 * c + (hz(i, 81) - 0.5) * 0.4, tv = GV - 3.5 - 0.35 * Math.abs(c);
          AG.push({ pi, j, tu, tv });
        }
        const flAg = NA ? ctx.flota("persona", NA, { tamano: K * 1.2, lev: 0.19 * K, orden: 6, semilla: (p.semilla + 29) % 991, pieza: p.id, color: () => cUnif }) : null;

        // ================= de noche: charcos de luz bajo las lámparas
        if (noche) {
          const ch = nueva();
          for (const [u, v, , cl] of LUCES) {
            if (cl !== 0) continue;
            const R = 12, n = 22, q = ch.pos.length / 3, nuc = cLuz.clone().multiplyScalar(0.2);
            const C = E(u, v + 1.5, 0.24); ch.pos.push(C[0], C[1], C[2]); ch.col.push(nuc.r, nuc.g, nuc.b);
            for (let i = 0; i < n; i++) { const a = TAU * i / n, P = E(u + R * 1.3 * Math.cos(a), v + 1.5 + R * Math.sin(a), 0.24); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
          }
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC);
        }
        // las luces que brillan: lámparas, la luz de las cámaras y los faros de las patrullas (4 por camioneta)
        const NFix = LUCES.length, NL = NFix + 4 * NP;
        const gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        LUCES.forEach(([u, v, h, cl, a], i) => { posP.set(E(u, v, h), i * 3); aP[i * 2] = noche ? a : 0; aP[i * 2 + 1] = cl; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz }, cB: { value: tonos.mal.clone() } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " float m = aK.y < 0.5 ? 3.2 : (aK.y < 1.5 ? 1.4 : 0.9); gl_PointSize = aK.x > 0.0 ? clamp(m * uTam * uPx / max(1e-3, -mv.z), 2.0, 64.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA, cB; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = vK.y > 2.5 || (vK.y > 1.5 && vK.y < 2.5) ? cB : cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);

        return { id: p.id, M, r, ux, uy, W, E, noche, mats, vidrios: [mVid.material], BV, H, VC, GU, GV, pats, camaras, GRU, flGr, AG, flAg,
          gP, aP, posP, matP, NFix, NP };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.4 * kb;
        for (const m of s.vidrios) m.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        const { r, ux, uy, W, E, M, noche } = s;
        // ---- las cámaras giran despacio de un lado al otro
        for (const c of s.camaras) c.m.rotation.y = r + Math.PI / 2 + 0.9 * Math.sin(0.22 * t + c.f);
        // ---- las patrullas: llegan por el camino, frenan y se quedan
        const puerta = [];   // dónde baja la gente de cada una (u, v) y desde qué segundo
        s.pats.forEach((P, i) => {
          const [d, vel] = llegada(t, P.T), u = P.U + P.sg * d, vis = Math.abs(u) < s.H + 60;
          P.g.visible = vis;
          const Q = E(u, s.VC + 0.9 * P.sg * -1, 0.19);
          P.g.position.set(Q[0], Q[1], Q[2]); P.g.rotation.y = P.sg > 0 ? r : r + Math.PI; P.g.scale.setScalar(M);
          for (const w of P.ruedas) w.rotation.z = -d / 0.4;
          // el polvo: detrás, mientras rueda (crece con la velocidad)
          P.polvo.forEach((m, k) => {
            const kk = vel > 0.5 && vis ? clamp(vel / 13, 0, 1) : 0, du = -P.sg * (3.2 + 2.6 * k), w = 1 + 0.6 * k;
            const X = E(u + du, s.VC + 0.6 * Math.sin(1.3 * k + 0.7 * t), 0.5 + 0.35 * k);
            m.visible = kk > 0.02; m.position.set(X[0], X[1], X[2]); m.scale.setScalar(M * (0.4 + 0.9 * kk) * w);
          });
          puerta.push([u, s.VC - 0.9 * P.sg + 1.4, P.T + 1.0]);
          // los faros y pilotos (de noche)
          const fr = P.sg, base = s.NFix + i * 4;
          [[2.9, -0.72, 0.9, 1], [2.9, 0.72, 0.9, 1], [-2.9, -0.72, 1.1, 3], [-2.9, 0.72, 1.1, 3]].forEach(([x, z, h, cl], k) => {
            const uu = u + fr * x, vv = s.VC + 0.9 * -fr + (-z) * fr;
            s.posP.set(E(uu, vv, h), (base + k) * 3);
            s.aP[(base + k) * 2] = noche && vis ? (cl === 1 ? 0.95 : 0.7) : 0; s.aP[(base + k) * 2 + 1] = cl;
          });
        });
        s.gP.attributes.position.needsUpdate = true;
        // ---- los agentes: bajan de su patrulla, caminan hasta el grupo y se quedan de pie frente a él
        const llego = s.NP ? Math.min(...s.pats.map((P) => P.T)) + 1.0 : -1e9;
        if (s.flAg) {
          s.AG.forEach((a, i) => {
            if (a.pi < 0) {   // sin patrullas: ya están ahí
              const [x, y] = W(a.tu, a.tv), [gx, gy] = W(s.GU, s.GV), l = Math.hypot(gx - x, gy - y) || 1;
              s.flAg.poner(i, x, y, (gx - x) / l, (gy - y) / l, 1, 0, 0); return;
            }
            const [pu, pv, t0] = puerta[a.pi], ts = t0 + 0.7 * a.j;
            if (t < ts) { s.flAg.poner(i, 0, 0, 1, 0, 0); return; }
            const su = pu + (a.j % 2 ? -0.9 : 0.9), sv = pv + 0.8, L = Math.hypot(a.tu - su, a.tv - sv), dur = L / 1.5, q = clamp((t - ts) / Math.max(0.1, dur), 0, 1);
            const u = su + (a.tu - su) * q, v = sv + (a.tv - sv) * q;
            const [x, y] = W(u, v);
            let du, dv;
            if (q < 1) { du = (a.tu - su) / (L || 1); dv = (a.tv - sv) / (L || 1); } else { const l2 = Math.hypot(s.GU - u, s.GV - v) || 1; du = (s.GU - u) / l2; dv = (s.GV - v) / l2; }
            s.flAg.poner(i, x, y, du * ux - dv * uy, du * uy + dv * ux, clamp((t - ts) / 0.25, 0, 1), 0, q < 1 ? 1.5 : 0);
          });
          s.flAg.listo();
        }
        // ---- el grupo: espera mirando a todos lados; cuando bajan los agentes, se voltea hacia ellos
        if (s.flGr) {
          const vu = s.NP ? clamp((t - llego) / 1.2, 0, 1) : 1;
          s.GRU.forEach((g, i) => {
            const a0 = Math.PI / 2 + g.rot + 0.25 * Math.sin(0.3 * t + g.f * TAU), a1 = -Math.PI / 2 + 0.3 * g.rot;
            const a = a0 + (a1 - a0) * s3(vu - g.f * 0.3), du = Math.cos(a), dv = Math.sin(a);
            const [x, y] = W(g.u, g.v);
            s.flGr.poner(i, x, y, du * ux - dv * uy, du * uy + dv * ux, 1, 0, 0);
          });
          s.flGr.listo();
        }
        // ---- las lámparas titilan apenas de noche
        if (noche) for (let i = 0; i < s.NFix; i++) if (s.aP[i * 2 + 1] === 2) s.aP[i * 2] = 0.35 + 0.35 * (Math.sin(t * 3.1 + i) > 0.6 ? 1 : 0);
        s.gP.attributes.aK.needsUpdate = true;
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
