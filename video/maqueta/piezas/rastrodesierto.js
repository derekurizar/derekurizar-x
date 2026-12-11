// Pieza «rastrodesierto» (ficha: rastrodesierto.json; reglas: scripts/maqueta_tipos/rastrodesierto.py): en un llano árido
// GENÉRICO (sin lugar real, sin texto, sin marcas, sin personas reales), el rastro de un grupo que caminó. Centrada en `lugar`
// (donde está el grupo, la cabeza del rastro) y orientada por `rumbo` (u: hacia donde iba el grupo; v: a su izquierda). Todo
// en METROS × `tamano`. El rastro va de la cabeza (s = 0) hacia atrás (s = largo_m): el punto s está en u = −s, v = vtr(s)
// (la misma curva en rastrodesierto.py).
// - EL LLANO: arena con manchas de costra agrietada, rizos de viento, piedras sueltas y peñas, matorral bajo y reseco, macollas
//   de zacate seco y algún palo muerto; en el horizonte, mesetas bajas.
// - EL RASTRO: una franja pisoteada y las huellas en fila de varios caminantes (pie izquierdo y derecho, suela y tacón), más
//   borradas por el viento mientras más lejos; botellas de agua vacías (acostadas, algunas aplastadas) y garrafones, y
//   bultos tirados (mochila, costal, chamarra) junto al rastro.
// - LA FASE «trazar» (la fase manda: f > 0 ? f : `fase`): cuánto rastro se ve, desde el grupo hacia atrás; lo tirado aparece
//   cuando el rastro lo alcanza (drawRange sobre lo ordenado por s: puro de t).
// - EL GRUPO (`grupo`, personajes migrante_joven, migrante_mujer y migrante_mayor): de pie mirando adelante, sentado,
//   en cuclillas, uno que camina despacio de ida y vuelta, otro acostado.
// - CON VIDA: el polvo que el viento arrastra a ras del suelo, los zopilotes que planean en círculo, quien camina.
// - DE NOCHE (ES.noche): una linterna en la mano de quien está de pie, con su charco de luz en la arena.
// Publica MAQ.RASTRODESIERTO.piezas[id] = {visible(t), punto(s), largo}. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin).
(function (MAQ) {
  const TAU = 2 * Math.PI, HS = 0.04;
  const vtr = (s, sem) => {
    const f1 = (sem * 0.7311) % TAU, f2 = (sem * 1.9133) % TAU;
    return 5.0 * Math.sin(s / 52 + f1) * Math.min(1, s / 25) + 1.6 * Math.sin(s / 16 + f2) * Math.min(1, s / 12);
  };
  const fr = (x) => x - Math.floor(x);
  MAQ.RASTRODESIERTO = MAQ.RASTRODESIERTO || { piezas: {}, vtr };

  MAQ.PIEZAS.rastrodesierto = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const cTA = lin(COL.tierra_alta), cTM = lin(COL.tierra_media);
      const cArena = tonos.arena.clone().lerp(cTA, 0.22).multiplyScalar(oscuro ? 0.9 : 1.0);
      const cArenaC = cArena.clone().lerp(lin(COL.costa), 0.18), cArenaO = cArena.clone().lerp(cTM, 0.3).multiplyScalar(0.9);
      const cCostra = cArena.clone().lerp(cTM, 0.45).multiplyScalar(0.86), cGrieta = cCostra.clone().multiplyScalar(0.62);
      const cRizo = cArena.clone().multiplyScalar(0.84);
      const cHuella = cArena.clone().lerp(cTM, 0.35).multiplyScalar(0.62), cPisado = cArena.clone().lerp(cTM, 0.2).multiplyScalar(0.86);
      const cPiedra = tonos.arena.clone().lerp(tonos.asfalto, 0.38), cPena = cTA.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.85);
      const cMata = tonos.verde.clone().lerp(tonos.arena, 0.62).multiplyScalar(0.7), cMata2 = tonos.verde.clone().lerp(cTM, 0.62).multiplyScalar(0.62);
      const cSeco = tonos.arena.clone().lerp(cTA, 0.4).multiplyScalar(0.78), cPaja = tonos.arena.clone().lerp(lin(COL.costa), 0.15).multiplyScalar(1.02);
      const cRama = cTA.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.7), cPalo = cTA.clone().lerp(tonos.arena, 0.5).multiplyScalar(0.8);
      const cMeseta = cTA.clone().lerp(cTM, 0.35).lerp(tonos.arena, 0.25), cMesetaT = cMeseta.clone().lerp(cArena, 0.4);
      const cBot = tonos.agua.clone().lerp(tonos.muro, 0.55), cBot2 = tonos.muro.clone().lerp(tonos.agua, 0.2).multiplyScalar(1.02);
      const cTapa = [tonos.secundario.clone(), tonos.bien.clone().lerp(tonos.muro, 0.2), tonos.medio.clone().lerp(tonos.muro, 0.2)];
      const cGarra = tonos.muro.clone().lerp(cArena, 0.25).multiplyScalar(0.98);
      const cMoch = tonos.secundario.clone().lerp(tonos.asfalto, 0.45), cMochO = cMoch.clone().multiplyScalar(0.7);
      const cCostal = tonos.arena.clone().lerp(tonos.muro, 0.35).multiplyScalar(0.9), cChamarra = tonos.mal.clone().lerp(tonos.asfalto, 0.5);
      const cSoga = tonos.arena.clone().lerp(cTA, 0.4).multiplyScalar(0.85);
      const cAve = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.5 : 0.28), cAveC = cAve.clone().lerp(tonos.muro, 0.25);
      const cPolvo = cArenaC.clone(), cLuz = lin(COL.luces);
      const OCT = [new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array, new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array];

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
          [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]]];
        F.forEach((q, k) => {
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
          if (tapa) { cara(acc, [S(B, o(t0, rb)), S(B, o(t1, rb)), B, B], tapa, a); cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), A, A], tapa, a.map((x) => -x)); }
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col, fino) => {
        const oct = OCT[fino ? 1 : 0], cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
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
      const XL = (x, y, z) => [x, y, z];

      // ---- el zopilote (m, ejes propios: x hacia adelante, y arriba): cuerpo, cabeza pelada, alas largas en V abierta con las
      // plumas de la punta abiertas como dedos, y la cola en abanico
      const geoAve = (() => { const a = malla.nueva();
        gema(a, [0, 0, 0], 0.36, 0.12, 0.13, 0, cAve, true);
        gema(a, [0.42, 0.03, 0], 0.08, 0.06, 0.06, 0, cAveC, true);
        for (const s of [-1, 1]) {
          const r0 = 0.06 * s, P = (x, z) => [x, Math.abs(z) * 0.14, z];
          cara(a, [P(0.16, r0), P(0.1, s * 0.9), P(-0.2, s * 0.9), P(-0.2, r0)], cAve, [0, 1, 0]);
          for (let k = 0; k < 5; k++) { const x0 = 0.1 - 0.065 * k; cara(a, [P(x0, s * 0.9), P(x0 - 0.02, s * (1.22 - 0.03 * k)), P(x0 - 0.05, s * (1.2 - 0.03 * k)), P(x0 - 0.05, s * 0.9)], cAveC, [0, 1, 0]); }
        }
        cara(a, [[-0.3, 0, -0.05], [-0.3, 0, 0.05], [-0.56, 0.01, 0.13], [-0.56, 0.01, -0.13]], cAve, [0, 1, 0]);
        return malla.geometria(a); })();

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, L = clamp(+p.largo_m || 150, 20, 400);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const dirW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa, r2) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa, r2 === undefined ? undefined : r2 * M);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const S = p.semilla | 0;
        const cen = (s) => [-s, vtr(s, S)];
        const tan = (s) => { const d = (vtr(s + 0.5, S) - vtr(Math.max(0, s - 0.5), S)) / (s >= 0.5 ? 1 : 0.5 + s); const n = Math.hypot(1, d); return [-1 / n, d / n]; };
        const distRastro = (u, v) => { if (u > 3) return Math.hypot(u - 3, v); if (u < -L) return Math.hypot(u + L, v - vtr(L, S)); return Math.abs(v - vtr(-u, S)); };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0), q0 = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, P = E(uu, vv, hf(uu, vv)), c = colf(uu, vv);
            acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };

        // ================= el llano: arena con manchas claras y oscuras y costra donde el agua estancó alguna vez
        const costra = (u, v) => clamp((ruido(u, v, 38, 3) - 0.6) * 4, 0, 1);
        const colSuelo = (u, v) => {
          const n = ruido(u, v, 60, 1), m = ruido(u, v, 14, 2), g = ruido(u, v, 4, 5);
          return cArena.clone().lerp(cArenaC, clamp((n - 0.45) * 1.8, 0, 0.7)).lerp(cArenaO, clamp((0.45 - n) * 1.6, 0, 0.6))
            .lerp(cCostra, costra(u, v) * 0.8).multiplyScalar(0.93 + 0.08 * m + 0.04 * g);
        };
        const RH = L + 330, GC = -L * 0.45, GR = RH * 1.35, U0 = GC - GR, U1 = GC + GR, VV = GR;
        const suelo = malla.nueva(), fino = malla.nueva(), solido = malla.nueva(), plantas = malla.nueva(), pasto = malla.nueva();
        // cerca, celdas finas (las manchas se leen); lejos, más grandes
        losa(suelo, -70, 60, -50, 50, 2, 2, () => HS, colSuelo);
        for (const [a0, a1, b0, b1] of [[U0, -70, -VV, VV], [60, U1, -VV, VV], [-70, 60, -VV, -50], [-70, 60, 50, VV]]) losa(suelo, a0, a1, b0, b1, 12, 12, () => HS, colSuelo);
        // las grietas de la costra: polígonos chatos con su raya oscura alrededor (cerca del grupo y a lo largo del rastro)
        for (let i = 0; i < 520; i++) {
          const u = -Math.min(L + 40, 160) * Math.pow(hz(i, 10), 0.8) + 30 * hz(i, 11) - 10, v = (hz(i, 12) - 0.5) * 120;
          if (costra(u, v) < 0.35) continue;
          const R = 0.6 + 0.9 * hz(i, 13), n = 6, a0 = TAU * hz(i, 14), h = HS + 0.012;
          for (let k = 0; k < n; k++) {
            const a1 = a0 + TAU * k / n, a2 = a0 + TAU * (k + 1) / n, r1 = R * (0.8 + 0.35 * hz(i * 7 + k, 15)), r2 = R * (0.8 + 0.35 * hz(i * 7 + ((k + 1) % n), 15)), w = 0.035;
            const P1 = [u + r1 * Math.cos(a1), v + r1 * Math.sin(a1)], P2 = [u + r2 * Math.cos(a2), v + r2 * Math.sin(a2)];
            const dx = P2[0] - P1[0], dy = P2[1] - P1[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w;
            quad(fino, [[P1[0] - nx, P1[1] - ny, h], [P2[0] - nx, P2[1] - ny, h], [P2[0] + nx, P2[1] + ny, h], [P1[0] + nx, P1[1] + ny, h]], cGrieta);
          }
        }
        // los rizos del viento: rayas curvas y cortas, todas de través al viento
        const aV = TAU * hz(1, 20), vu = Math.cos(aV), vv = Math.sin(aV);
        for (let i = 0; i < 700; i++) {
          const u = -Math.min(L + 30, 180) * Math.pow(hz(i, 21), 0.9) + 40 * hz(i, 22) - 15, v = (hz(i, 23) - 0.5) * 130;
          if (costra(u, v) > 0.2 || distRastro(u, v) < 1.8) continue;
          const Lr = 1.2 + 2.6 * hz(i, 24), n = 5, h = HS + 0.01, c = cRizo.clone().multiplyScalar(0.94 + 0.08 * hz(i, 25));
          for (let k = 0; k < n; k++) {
            const q0 = k / n - 0.5, q1 = (k + 1) / n - 0.5, b0 = 0.25 * Math.cos(Math.PI * q0) * Lr * 0.2, b1 = 0.25 * Math.cos(Math.PI * q1) * Lr * 0.2, w0 = 0.05 * Math.cos(Math.PI * q0), w1 = 0.05 * Math.cos(Math.PI * q1);
            const A = [u - vv * q0 * Lr + vu * b0, v + vu * q0 * Lr + vv * b0], B = [u - vv * q1 * Lr + vu * b1, v + vu * q1 * Lr + vv * b1];
            quad(fino, [[A[0] - vu * w0, A[1] - vv * w0, h], [B[0] - vu * w1, B[1] - vv * w1, h], [B[0] + vu * w1, B[1] + vv * w1, h], [A[0] + vu * w0, A[1] + vv * w0, h]], c);
          }
        }
        // piedras sueltas, más juntas cerca del grupo, y unas peñas grandes medio enterradas
        for (let i = 0; i < 520; i++) {
          const u = -(L + 120) * Math.pow(hz(i, 30), 1.6) + 90 * hz(i, 31) - 30, v = (hz(i, 32) - 0.5) * 2 * (40 + 0.5 * Math.abs(u));
          if (distRastro(u, v) < 0.9) continue;
          const rr = 0.06 + 0.22 * Math.pow(hz(i, 33), 2);
          gema(solido, E(u, v, HS + rr * 0.25), rr * M, rr * 0.55 * M, rr * 0.8 * M, TAU * hz(i, 34), cPiedra.clone().multiplyScalar(0.78 + 0.35 * hz(i, 35)));
        }
        for (let i = 0; i < 260; i++) {   // y delante del grupo, donde suele ir la cámara
          const u = 3 + 45 * hz(i, 36), v = (hz(i, 37) - 0.5) * 2 * (8 + 0.8 * u), rr = 0.05 + 0.2 * Math.pow(hz(i, 38), 2.2);
          if (Math.abs(u - 3) < 7 && Math.abs(v) < 4) continue;
          gema(solido, E(u, v, HS + rr * 0.25), rr * M, rr * 0.55 * M, rr * 0.8 * M, TAU * hz(i, 39), cPiedra.clone().multiplyScalar(0.78 + 0.35 * hz(i, 35)));
        }
        for (let i = 0; i < 26; i++) {
          const u = -(L + 60) * hz(i, 40) + 50, v = (hz(i, 41) < 0.5 ? -1 : 1) * (12 + 60 * hz(i, 42)), R = 0.8 + 2.2 * hz(i, 43);
          for (let k = 0; k < 3; k++) gema(solido, E(u + R * 0.6 * (hz(i * 3 + k, 44) - 0.5), v + R * 0.6 * (hz(i * 3 + k, 45) - 0.5), HS + R * 0.2), R * (0.6 + 0.4 * hz(i * 3 + k, 46)) * M, R * 0.55 * M, R * 0.8 * M, TAU * hz(i * 3 + k, 47), cPena.clone().multiplyScalar(0.8 + 0.3 * hz(i * 3 + k, 48)), true);
        }
        // el matorral bajo: matas de ramitas con follaje chico y reseco; macollas de zacate seco; palos muertos
        const mata = (u, v, R, k) => {
          const nr = 5 + Math.floor(4 * hz(k, 50));
          for (let b = 0; b < nr; b++) {
            const a = TAU * hz(k * 11 + b, 51), inc = 0.35 + 0.4 * hz(k * 11 + b, 52), hh = R * (0.8 + 0.5 * hz(k * 11 + b, 53));
            const tu = u + Math.cos(a) * inc * R, tv = v + Math.sin(a) * inc * R;
            twu(plantas, u, v, HS, tu, tv, HS + hh, 0.025, 5, cRama, null, 0.01);
            if (hz(k * 11 + b, 54) < 0.8) gema(plantas, E(tu, tv, HS + hh * 0.95), R * 0.32 * M, R * 0.22 * M, R * 0.32 * M, TAU * hz(k * 11 + b, 55), (hz(k, 56) < 0.5 ? cMata : cMata2).clone().multiplyScalar(0.82 + 0.3 * hz(k * 11 + b, 57)), true);
          }
          gema(plantas, E(u, v, HS + R * 0.35), R * 0.45 * M, R * 0.35 * M, R * 0.45 * M, TAU * hz(k, 58), cSeco.clone().multiplyScalar(0.85 + 0.2 * hz(k, 59)), true);
        };
        for (let i = 0; i < 330; i++) {
          const u = -(L + 160) * Math.pow(hz(i, 60), 1.3) + 110 * hz(i, 61) - 40, v = (hz(i, 62) - 0.5) * 2 * (45 + 0.6 * Math.abs(u));
          if (distRastro(u, v) < 2.4 || (Math.abs(u - 2) < 7 && Math.abs(v) < 5)) continue;
          mata(u, v, 0.45 + 0.9 * hz(i, 63), i);
        }
        for (let i = 0; i < 40; i++) {
          const u = 8 + 45 * hz(i, 64), v = (hz(i, 65) - 0.5) * 2 * (6 + 0.8 * u);
          mata(u, v, 0.4 + 0.7 * hz(i, 66), 5000 + i);
        }
        const manojo = (u, v, alto, nb, k) => {
          for (let b = 0; b < nb; b++) {
            const a = TAU * hz(k * 13 + b, 70), dd = 0.15 * hz(k * 13 + b, 71), uu = u + dd * Math.cos(a), vv2 = v + dd * Math.sin(a);
            const inc = 0.5 * alto * hz(k * 13 + b, 72), ia = TAU * hz(k * 13 + b, 73), hh = alto * (0.6 + 0.45 * hz(k * 13 + b, 74)), w = 0.03;
            const tu = uu + inc * Math.cos(ia), tv = vv2 + inc * Math.sin(ia), c0 = cSeco.clone().multiplyScalar(0.8 + 0.25 * hz(k * 13 + b, 75));
            const P = [E(uu - w * Math.sin(ia), vv2 + w * Math.cos(ia), HS), E(uu + w * Math.sin(ia), vv2 - w * Math.cos(ia), HS), E(tu, tv, HS + hh)];
            const q = pasto.pos.length / 3;
            for (let j = 0; j < 3; j++) { const c = j < 2 ? c0 : cPaja; pasto.pos.push(P[j][0], P[j][1], P[j][2]); pasto.col.push(c.r * 0.92, c.g * 0.92, c.b * 0.92); }
            pasto.idx.push(q, q + 1, q + 2);
          }
        };
        for (let i = 0; i < 520; i++) {
          const u = -(L + 80) * Math.pow(hz(i, 80), 1.4) + 80 * hz(i, 81) - 25, v = (hz(i, 82) - 0.5) * 2 * (35 + 0.5 * Math.abs(u));
          if (distRastro(u, v) < 1.3 || (Math.abs(u - 2) < 6 && Math.abs(v) < 4)) continue;
          manojo(u, v, 0.25 + 0.4 * hz(i, 83), 8, i);
        }
        for (let i = 0; i < 140; i++) {
          const u = 4 + 45 * hz(i, 84), v = (hz(i, 85) - 0.5) * 2 * (6 + 0.8 * u);
          if (Math.abs(u - 3) < 7 && Math.abs(v) < 4) continue;
          manojo(u, v, 0.2 + 0.35 * hz(i, 86), 7, 7000 + i);
        }
        for (let i = 0; i < 9; i++) {   // palos secos: un tronquito torcido con dos o tres ramas peladas
          const u = -(L + 40) * hz(i, 90) + 30, v = (hz(i, 91) < 0.5 ? -1 : 1) * (6 + 40 * hz(i, 92)), hh = 1.2 + 1.6 * hz(i, 93);
          const tu = u + 0.3 * (hz(i, 94) - 0.5), tv = v + 0.3 * (hz(i, 95) - 0.5);
          twu(plantas, u, v, HS - 0.05, tu, tv, HS + hh, 0.07, 8, cPalo, cPalo, 0.035);
          for (let b = 0; b < 3; b++) { const a = TAU * hz(i * 3 + b, 96), f = 0.45 + 0.4 * hz(i * 3 + b, 97), l = 0.5 + 0.7 * hz(i * 3 + b, 98);
            const bu = u + (tu - u) * f, bv = v + (tv - v) * f; twu(plantas, bu, bv, HS + hh * f, bu + l * Math.cos(a), bv + l * Math.sin(a), HS + hh * f + l * 0.6, 0.03, 6, cPalo, null, 0.012); }
        }
        // las mesetas del horizonte: lomas chatas de tierra (8 lados, base ancha y tapa angosta)
        for (let i = 0; i < 18; i++) {
          const a = TAU * (i + 0.5 * hz(i, 100)) / 18, R = RH * (0.95 + 0.25 * hz(i, 101)), cu = GC + R * Math.cos(a), cv = R * Math.sin(a) * 0.9;
          const RB = 40 + 70 * hz(i, 102), RT = RB * (0.55 + 0.2 * hz(i, 103)), Hm = 12 + 26 * hz(i, 104), n = 9;
          const pb = [], pt = [];
          for (let k = 0; k < n; k++) { const g = TAU * k / n + hz(i, 105), q = 0.8 + 0.35 * hz(i * 9 + k, 106); pb.push([cu + RB * q * Math.cos(g), cv + RB * q * Math.sin(g) * 0.7]); pt.push([cu + RT * q * Math.cos(g), cv + RT * q * Math.sin(g) * 0.7]); }
          for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, P = [E(pb[k][0], pb[k][1], 0), E(pb[k2][0], pb[k2][1], 0), E(pt[k2][0], pt[k2][1], Hm), E(pt[k][0], pt[k][1], Hm)];
            const mu = (pb[k][0] + pb[k2][0]) / 2 - cu, mv = (pb[k][1] + pb[k2][1]) / 2 - cv, o = dirW(mu, mv);
            cara(solido, P, cMeseta.clone().multiplyScalar(0.88 + 0.15 * hz(i * 9 + k, 107)), [o[0], 0.4, -o[1]]); }
          const q = solido.pos.length / 3, C0 = E(cu, cv, Hm), l = sombra(0, 1, 0); solido.pos.push(...C0); solido.col.push(cMesetaT.r * l, cMesetaT.g * l, cMesetaT.b * l);
          for (let k = 0; k < n; k++) { const P = E(pt[k][0], pt[k][1], Hm); solido.pos.push(...P); solido.col.push(cMesetaT.r * l, cMesetaT.g * l, cMesetaT.b * l); }
          for (let k = 0; k < n; k++) solido.idx.push(q, q + 1 + k, q + 1 + ((k + 1) % n));
        }

        // ================= el rastro (todo ordenado por s, de la cabeza hacia atrás: la fase recorta con drawRange)
        // la franja pisoteada: más oscura al centro y del color del suelo en los bordes (sin costura)
        const franja = malla.nueva(), corteF = [];
        { const ds = 1.5, nS = Math.ceil(L / ds), ofs = [-1.5, -0.7, 0, 0.7, 1.5], l = sombra(0, 1, 0), h = HS + 0.006;
          const fila = (s) => { const [cu, cv] = cen(s), [tu, tv] = tan(s), nu = -tv, nv = tu, kL = 1 - 0.55 * s / L; const q = franja.pos.length / 3;
            ofs.forEach((o, j) => { const w = o * (1 + 0.25 * (ruido(s, j, 6, 120) - 0.5)), uu = cu + nu * w, vv2 = cv + nv * w, P = E(uu, vv2, h), cs = colSuelo(uu, vv2);
              const c = (j === 0 || j === 4) ? cs : cs.clone().lerp(cPisado, (j === 2 ? 0.75 : 0.45) * kL); franja.pos.push(...P); franja.col.push(c.r * l, c.g * l, c.b * l); });
            return q; };
          let q0 = fila(0);
          for (let i = 1; i <= nS; i++) { const q1 = fila(Math.min(L, i * ds)); for (let j = 0; j < 4; j++) franja.idx.push(q0 + j, q1 + j, q1 + j + 1, q0 + j, q1 + j + 1, q0 + j + 1); q0 = q1; corteF.push([Math.min(L, i * ds), franja.idx.length]); }
        }
        // las huellas: NW caminantes, pie izquierdo y derecho (suela y tacón); el viento las borra mientras más atrás
        const huellas = malla.nueva(), corteH = [], lista = [];
        const NW = clamp(Math.max(2, (p.grupo | 0) || 4), 2, 6);
        for (let w = 0; w < NW; w++) {
          const o0 = (w - (NW - 1) / 2) * 0.55 + 0.12 * (hz(w, 110) - 0.5), paso = 0.36 + 0.05 * hz(w, 111);
          for (let k = 0, s = 0.6 + 0.3 * w * hz(w, 112); s < L; k++, s += paso) {
            const borr = 0.04 + 0.7 * Math.pow(s / L, 1.3);
            if (hz(w * 100003 + k, 113) < borr) continue;
            lista.push([s, w, k, o0 + 0.22 * Math.sin(s / 9 + w * 1.7) + (k % 2 ? 0.11 : -0.11)]);
          }
        }
        lista.sort((a, b) => a[0] - b[0]);
        for (const [s, w, k, o] of lista) {
          const [cu, cv] = cen(s), [tu, tv] = tan(s), du = -tu, dv = -tv, nu = -dv, nv = du;   // d: hacia el grupo (adelante)
          const a = 0.18 * (hz(w * 7 + k, 114) - 0.5), ca = Math.cos(a), sa = Math.sin(a), fu = du * ca - dv * sa, fv = du * sa + dv * ca, gu = -fv, gv = fu;
          const pu = cu + nu * o, pv = cv + nv * o, h = HS + 0.013, kf = 1 - 0.55 * Math.pow(s / L, 0.8);
          const c = colSuelo(pu, pv).lerp(cHuella, 0.85 * kf);
          const pie = (x0, x1, y) => quad(huellas, [[pu + fu * x0 - gu * y, pv + fv * x0 - gv * y, h], [pu + fu * x1 - gu * y * 0.8, pv + fv * x1 - gv * y * 0.8, h], [pu + fu * x1 + gu * y * 0.8, pv + fv * x1 + gv * y * 0.8, h], [pu + fu * x0 + gu * y, pv + fv * x0 + gv * y, h]], c);
          pie(-0.03, 0.15, 0.055); pie(-0.13, -0.06, 0.045);
          corteH.push([s, huellas.idx.length]);
        }
        // lo tirado: botellas vacías (acostadas, algunas aplastadas), garrafones y bultos, ordenados por s
        const tirado = malla.nueva(), corteT = [], cosas = [];
        const NBt = clamp(p.botellas | 0, 0, 20), NBu = clamp(p.bultos | 0, 0, 5);
        for (let i = 0; i < NBt; i++) cosas.push([i === 0 ? 2.5 + 3 * hz(i, 120) : 3 + (L - 4) * Math.pow(hz(i, 121), 1.5), "botella", i]);
        for (let i = 0; i < NBu; i++) cosas.push([i === 0 ? 5 + 6 * hz(i, 122) : 6 + (L * 0.9 - 6) * Math.pow(hz(i, 123), 1.3), "bulto", i]);
        cosas.sort((a, b) => a[0] - b[0]);
        for (const [s, que, i] of cosas) {
          const [cu, cv] = cen(s), [tu, tv] = tan(s), lado = hz(i * 3 + (que === "bulto" ? 7 : 1), 124) < 0.5 ? -1 : 1, d = 0.5 + 1.8 * hz(i, que === "bulto" ? 125 : 126);
          const u = cu - tv * lado * d, v = cv + tu * lado * d, rot = TAU * hz(i, que === "bulto" ? 127 : 128);
          const cr = Math.cos(rot), sr = Math.sin(rot), X = (x, y, z) => E(u + x * cr - z * sr, v + x * sr + z * cr, HS + y);
          if (que === "botella") {
            const garra = hz(i, 129) < 0.25, apl = !garra && hz(i, 130) < 0.35;
            if (garra) {   // el garrafón de galón: cuerpo de caja con cantos, asa y tapa, acostado de lado
              const cg = cGarra.clone().multiplyScalar(0.92 + 0.1 * hz(i, 131));
              bx(tirado, X, -0.14, 0.14, 0, 0.15, -0.08, 0.08, cg, { tope: cg.clone().multiplyScalar(1.08) });
              bx(tirado, X, 0.14, 0.18, 0.04, 0.11, -0.03, 0.03, cg.clone().multiplyScalar(0.9));
              bx(tirado, X, 0.18, 0.2, 0.045, 0.105, -0.025, 0.025, cTapa[i % 3]);
              bx(tirado, X, -0.06, 0.08, 0.15, 0.18, -0.015, 0.015, cg.clone().multiplyScalar(0.85));
            } else {       // la botella de medio litro: cuerpo de 12 caras, hombro, cuello y tapa de color
              const rB = 0.035, ry = apl ? 0.35 : 1, c = (hz(i, 132) < 0.5 ? cBot : cBot2).clone().multiplyScalar(0.92 + 0.1 * hz(i, 133));
              const P = (x) => X(x, rB * ry, 0);
              const seg = 12, sq = (A, B, ra, rb, col) => { const a0 = A, b0 = B;
                for (let k = 0; k < seg; k++) { const g0 = TAU * k / seg, g1 = TAU * (k + 1) / seg;
                  const Q = (P0, rr, g) => { const y = Math.cos(g) * rr * ry, z = Math.sin(g) * rr; return X(P0, rB * ry + y, z); };
                  cara(tirado, [Q(a0, ra, g0), Q(a0, ra, g1), Q(b0, rb, g1), Q(b0, rb, g0)], col, (() => { const m = X((a0 + b0) / 2, rB * ry + Math.cos((g0 + g1) / 2), Math.sin((g0 + g1) / 2)), o = P((a0 + b0) / 2); return [m[0] - o[0], m[1] - o[1], m[2] - o[2]]; })()); } };
              sq(-0.1, 0.07, rB, rB, c); sq(0.07, 0.1, rB, 0.014, c.clone().multiplyScalar(0.95)); sq(0.1, 0.12, 0.014, 0.014, c);
              sq(-0.03, 0.03, rB * 1.04, rB * 1.04, c.clone().lerp(cTapa[(i + 1) % 3], 0.5));   // la etiqueta sin texto
              if (hz(i, 134) < 0.7) sq(0.12, 0.14, 0.016, 0.016, cTapa[i % 3]);
            }
          } else {
            const tip = i % 3, cc = (tip === 0 ? cMoch : tip === 1 ? cCostal : cChamarra).clone().multiplyScalar(0.9 + 0.15 * hz(i, 135));
            if (tip === 0) {        // la mochila tirada de espaldas: cuerpo, bolsillo, tapa y tirantes
              bx(tirado, X, -0.22, 0.22, 0, 0.17, -0.15, 0.15, cc, { tope: cc.clone().multiplyScalar(1.08) });
              bx(tirado, X, -0.16, 0.12, 0.17, 0.23, -0.1, 0.1, cMochO);
              bx(tirado, X, 0.16, 0.26, 0.02, 0.17, -0.15, 0.15, cMochO);
              for (const z of [-0.08, 0.08]) bx(tirado, X, -0.4, -0.18, 0, 0.025, z - 0.02, z + 0.02, cMochO);
            } else if (tip === 1) { // el costal amarrado
              bx(tirado, X, -0.32, 0.32, 0, 0.26, -0.2, 0.2, cc, { tope: cc.clone().multiplyScalar(1.07) });
              bx(tirado, X, 0.32, 0.4, 0.06, 0.2, -0.08, 0.08, cc.clone().multiplyScalar(0.85));
              bx(tirado, X, 0.33, 0.36, 0.05, 0.21, -0.09, 0.09, cSoga);
            } else {                // la chamarra tirada: un bulto chato con sus mangas abiertas
              bx(tirado, X, -0.25, 0.25, 0, 0.07, -0.2, 0.2, cc, { tope: cc.clone().multiplyScalar(1.1) });
              bx(tirado, X, -0.12, 0.05, 0, 0.05, 0.2, 0.55, cc.clone().multiplyScalar(0.9));
              bx(tirado, X, 0.0, 0.15, 0, 0.05, -0.52, -0.2, cc.clone().multiplyScalar(0.9));
              bx(tirado, X, 0.2, 0.28, 0.02, 0.1, -0.12, 0.12, cc.clone().multiplyScalar(0.8));
            }
          }
          corteT.push([s, tirado.idx.length]);
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 1, textura: 0.5 }, 1);
        poner(fino, { desfase: 2 }, 2);
        poner(solido, { desfase: 1 }, 3);
        poner(plantas, {}, 3);
        poner(pasto, {}, 3);
        const mF = poner(franja, { desfase: 2 }, 2), mH = poner(huellas, { desfase: 3 }, 2), mT = poner(tirado, {}, 3);

        // ================= el polvo que arrastra el viento: cintas a ras del suelo (función de t)
        const ND = 46, NSV = 6, NVV = (NSV + 1) * 2, gD = new THREE.BufferGeometry(), posD = new Float32Array(ND * NVV * 3), colD = new Float32Array(ND * NVV * 3), idxD = [], POL = [];
        for (let i = 0; i < ND; i++) {
          POL.push([-80 + 110 * hz(i, 140), (hz(i, 141) - 0.5) * 90, 4 + 6 * hz(i, 142), 1.8 + 1.6 * hz(i, 143), 0.12 + 0.2 * hz(i, 144), TAU * hz(i, 145), 0.05 + 0.25 * hz(i, 146)]);
          for (let k = 0; k < NSV; k++) { const a = i * NVV + k * 2; idxD.push(a, a + 2, a + 3, a, a + 3, a + 1); }
        }
        gD.setAttribute("position", new THREE.BufferAttribute(posD, 3)); gD.setAttribute("color", new THREE.BufferAttribute(colD, 3)); gD.setIndex(idxD);
        const mD = new THREE.Mesh(gD, malla.material({ aditivo: true, desfase: 4 })); mD.frustumCulled = false; mD.renderOrder = 5; scene.add(mD);

        // ================= los zopilotes
        const NZ = clamp(p.zopilotes | 0, 0, 4);
        const aves = Array.from({ length: NZ }, (_, i) => { const m = new THREE.Mesh(geoAve, malla.material({})); m.frustumCulled = false; m.renderOrder = 4; m.scale.setScalar(M * 1.5); scene.add(m); mats.push(m.material);
          return { m, R: 14 + 10 * hz(i, 150), h: 24 + 12 * hz(i, 151), w: (0.16 + 0.06 * hz(i, 152)) * (i % 2 ? -1 : 1), ph: TAU * hz(i, 153), cu: -10 - 25 * hz(i, 154), cv: 10 * (hz(i, 155) - 0.5) }; });

        // ================= el grupo, en la cabeza del rastro
        const NG = clamp(p.grupo | 0, 0, 8);
        const SIT = [[1.6, 0.5, "de_pie", 1, 0.1], [0.6, -1.5, "sentado", 0.6, 0.8], [-0.2, 1.7, "cuclillas", 1, -0.4], [3.0, -0.3, "caminar", 1, 0], [-1.0, -2.8, "acostado", 0.2, 1], [2.4, 2.3, "de_pie", 0.4, -1], [0.0, 0.2, "sentado", 1, 0.3], [-0.6, -0.4, "cuclillas", -0.3, 1]].slice(0, NG);
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const mig = (j) => { const q = hz(j, 160); return q < 0.42 ? "migrante_joven" : q < 0.76 ? "migrante_mujer" : "migrante_mayor"; };
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.muro.clone().multiplyScalar(0.9), tonos.secundario.clone()];
        const poseDe = (j) => { const n = SIT[j][2]; return n === "sentado" ? { nombre: "sentado", banco: false } : n === "caminar" ? null : { nombre: n }; };
        const opG = { tamano: K, lev: 0, orden: 6, semilla: p.semilla % 991, color: (j) => camisas[(j * 5 + p.semilla) % camisas.length], pose: (j) => poseDe(j) };
        const flG = NG ? (PJ ? MAQ.GENTE.flota(ctx, (j) => mig(j), NG, opG) : ctx.flota("persona", NG, opG)) : null;

        // ================= de noche: la linterna de quien está de pie, con su charco de luz en la arena
        const luces = [];
        if (NG) luces.push([SIT[0][0] + 0.4, SIT[0][1] - 0.25, 1.05, 1.0]);
        const gP = new THREE.BufferGeometry(), posP = new Float32Array(Math.max(1, luces.length) * 3), aP = new Float32Array(Math.max(1, luces.length) * 2);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 40.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        luces.forEach(([u, v, h, a], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = 0.9; });
        if (noche && luces.length) {
          const ch = malla.nueva(), [u0, v0] = luces[0], n = 20, hh = HS + 0.02;
          // el haz cae adelante (hacia donde iban) en una elipse; el centro más vivo
          const cu = u0 + 3.2, c0 = cLuz.clone().multiplyScalar(0.3), q = 0; const C0 = E(cu, v0, hh); ch.pos.push(...C0); ch.col.push(c0.r, c0.g, c0.b);
          for (let i = 0; i < n; i++) { const g = TAU * i / n, Pk = E(cu + 3.2 * Math.cos(g), v0 + 1.6 * Math.sin(g), hh); ch.pos.push(...Pk); ch.col.push(0, 0, 0); }
          for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC);
        }

        const est = { id: p.id, L, M, W, E, dirW, base0, fase0: clamp(+p.fase, 0, 1), mF, mH, mT, corteF, corteH, corteT, POL, posD, colD, gD, NSV, NVV, ND, vu, vv,
          aves, flG, SIT, matP, mats, noche, cPolvo, hz };
        MAQ.RASTRODESIERTO.piezas[p.id] = { largo: L, punto: (s) => W(...cen(clamp(s, 0, L))), visible: (t) => est.vis !== undefined ? est.vis : est.fase0 };
        return est;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const corta = (cortes, sMax) => { let lo = 0, hi = cortes.length; while (lo < hi) { const m = (lo + hi) >> 1; if (cortes[m][0] <= sMax) lo = m + 1; else hi = m; } return lo ? cortes[lo - 1][1] : 0; };
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        // ---- la fase manda: cuánto rastro se ve, desde el grupo hacia atrás
        const f = typeof ctx.fase === "function" ? clamp(+ctx.fase(s.id, "trazar") || 0, 0, 1) : 0;
        const vis = f > 0 ? f : s.fase0; s.vis = vis;
        const sMax = vis * s.L;
        if (s.mF) s.mF.geometry.setDrawRange(0, corta(s.corteF, sMax));
        if (s.mH) s.mH.geometry.setDrawRange(0, corta(s.corteH, sMax));
        if (s.mT) s.mT.geometry.setDrawRange(0, corta(s.corteT, sMax));
        const { E, W, dirW, M, base0 } = s;
        // ---- el polvo: cada cinta cruza con el viento y se apaga en las puntas de su recorrido
        for (let i = 0; i < s.ND; i++) {
          const [u0, v0, Lp, vel, w, fv, alto] = s.POL[i], ff = fr((i * 0.137) + vel * t / 120), d = (ff - 0.5) * 120;
          const a = Math.min(1, ff * 8, (1 - ff) * 8) * (s.noche ? 0.012 : 0.03) * (0.6 + 0.4 * Math.sin(i * 2.1 + t * 0.9));
          const cu = u0 + s.vu * d, cv = v0 + s.vv * d;
          for (let k = 0; k <= s.NSV; k++) {
            const q = k / s.NSV, bq = Math.sin(Math.PI * q), off = (q - 0.5) * Lp, lat = 0.6 * Math.sin(TAU * q + fv + t * 0.7);
            const pu = cu + s.vu * off - s.vv * lat, pv = cv + s.vv * off + s.vu * lat, ww = w * (0.3 + 0.7 * bq), h = HS + 0.05 + alto * bq;
            const o = (s.NVV * i + k * 2) * 3, P0 = E(pu + s.vv * ww, pv - s.vu * ww, h), P1 = E(pu - s.vv * ww, pv + s.vu * ww, h), ak = a * bq, c = s.cPolvo;
            s.posD.set(P0, o); s.posD.set(P1, o + 3); s.colD.set([c.r * ak, c.g * ak, c.b * ak, c.r * ak, c.g * ak, c.b * ak], o);
          }
        }
        s.gD.attributes.position.needsUpdate = true; s.gD.attributes.color.needsUpdate = true;
        // ---- los zopilotes planean en círculo, ladeados hacia adentro, subiendo y bajando poco
        for (const A of s.aves) {
          const g = A.ph + A.w * t, u = A.cu + A.R * Math.cos(g), v = A.cv + A.R * Math.sin(g), h = A.h + 1.5 * Math.sin(t * 0.3 + A.ph);
          const sg = A.w > 0 ? 1 : -1, [dx, dy] = dirW(-Math.sin(g) * sg, Math.cos(g) * sg), P = E(u, v, h);
          A.m.position.set(P[0], P[1], P[2]); A.m.rotation.set(-0.32 * sg + 0.05 * Math.sin(t * 0.8 + A.ph), Math.atan2(dy, dx), 0, "YXZ");
        }
        // ---- el grupo: quietos en su pose; uno camina despacio de ida y vuelta adelante del rastro
        if (s.flG) {
          s.SIT.forEach((g, j) => {
            let u = g[0], v = g[1], du = g[3], dv = g[4], vel = 0;
            if (g[2] === "caminar") { const T = 2 * 6 / 0.55, q = fr(t / T + 0.2), ida = q < 0.5, w = ida ? q * 2 : 2 - q * 2; u = g[0] + 6 * w; du = ida ? 1 : -1; dv = 0; vel = 0.55; }
            const [x, y] = W(u, v), [dx, dy] = dirW(du, dv), n = Math.hypot(dx, dy) || 1;
            s.flG.poner(j, x, y, dx / n, dy / n, 1, 0, vel, { z: base0 + HS * M });
          });
          s.flG.listo();
        }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
