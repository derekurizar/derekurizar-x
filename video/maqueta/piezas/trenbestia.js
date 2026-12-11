// Pieza «trenbestia» (ficha: trenbestia.json; reglas: scripts/maqueta_tipos/trenbestia.py): un tramo de vía en un patio
// entre monte bajo tropical con un tren de carga largo y GENÉRICO (sin empresa, marca, logo ni rótulo; ningún tipo de vagón
// afirmado): la locomotora al frente y `vagones` vagones cerrados o de techo corrido sobre tolvas, con gente con mochila en
// el techo (sentada sobre la mochila, de pie, acostada) y algunos agarrados de las escalerillas. Centrada en `lugar` (el medio
// del tren en reposo) y orientada por `rumbo` (u: hacia donde mira la locomotora; v: a su izquierda). METROS × `tamano`.
// - LA VÍA: balasto en terraplén, durmientes de madera de tono variado y dos rieles; la del patio a v = VL con su cambio.
// - EL TREN: se arma una vez (cada vagón su malla, con la luz horneada en el rumbo) y cada cuadro solo se coloca: su
//   desplazamiento d(t) = vel × (t − t_centro) en `fase: avanzar`, 0 en `esperar`, o trecho_m × la fase «avanzar» de un
//   evento (la fase manda). Al andar, cada vagón cabecea un poco (función de d, no de un acumulado).
// - LA GENTE: con `personajes` (por defecto), personajes de la biblioteca (design/personajes/): migrante_joven,
//   migrante_mujer y migrante_mayor repartidos por la semilla, sentados sobre su mochila, de pie, acostados y, en las
//   escalerillas, en la pose `agarrado` (los pies en un peldaño, las manos en los rieles); sin ellos (`personajes: false`, o si
//   la maqueta no los cargó), el objeto `migrante` y `persona` acostada con su mochila, como antes. Va con su vagón.
//   Ilustrativa: ninguna cifra.
// - EL PATIO Y EL MONTE: grava, zacate, pila de durmientes, rieles sueltos, caseta de lámina, postes de luz y el cableado;
//   el monte (selva baja o matorral) más tupido lejos de la vía.
// - DE NOCHE (ES.noche): los faros de la locomotora y su cono en la vía, las lámparas del patio con su charco de luz, la
//   ventana de la caseta y la de la cabina.
// Publica MAQ.TRENBESTIA: las constantes, centros(n, semilla) y piezas[id] = {d, vagon(i)} (lo de este cuadro).
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin).
(function (MAQ) {
  const L_LOCO = 20.5, L_CAJA = 15.5, L_TOLVA = 13.5, GAP = 1.1, H_CAJA = 4.6, H_TOLVA = 4.3, VL = -6.0;
  const LU = 480, LUP = 220, RIEL = 0.62, RR = 0.46, TAU = 2 * Math.PI;
  const esCaja = (i, sem) => ((i * 7 + sem * 3) % 5) < 3;
  const largos = (n, sem) => Array.from({ length: n }, (_, k) => (esCaja(k + 1, sem) ? L_CAJA : L_TOLVA));
  const centros = (n, sem) => {
    const ls = largos(n, sem), total = L_LOCO + ls.reduce((a, b) => a + b, 0) + GAP * n, uf = total / 2, out = [uf - L_LOCO / 2];
    let acc = L_LOCO;
    ls.forEach((l) => { acc += GAP; out.push(uf - acc - l / 2); acc += l; });
    return { c: out, total, ls };
  };
  const fr = (x) => x - Math.floor(x);
  MAQ.TRENBESTIA = { L_LOCO, L_CAJA, L_TOLVA, GAP, H_CAJA, H_TOLVA, VL, esCaja, centros, piezas: {} };

  MAQ.PIEZAS.trenbestia = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      // ---- los tonos (todos del estilo)
      const cTierraM = lin(COL.tierra_media), cTierraA = lin(COL.tierra_alta);
      const cGrava = tonos.arena.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(oscuro ? 0.9 : 0.86), cGravaO = cGrava.clone().lerp(cTierraM, 0.3).multiplyScalar(0.85);
      const cTierra = cTierraM.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.88);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.5), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.25);
      const cDurm = cTierraA.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 0.85 : 0.62);
      const cRiel = tonos.asfalto.clone().lerp(cTierraA, 0.35).multiplyScalar(oscuro ? 0.9 : 0.6), cRielT = tonos.muro.clone().lerp(tonos.asfalto, 0.25);
      const cAcero = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.75 : 0.42), cAceroC = cAcero.clone().lerp(tonos.muro, 0.25);
      const cRueda = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.6 : 0.32);
      const vagTonos = [cTierraA.clone().lerp(tonos.mal, 0.35).multiplyScalar(0.72), tonos.muro.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.72),
        cTierraA.clone().lerp(tonos.arena, 0.25).multiplyScalar(0.8), cTierraM.clone().lerp(tonos.mal, 0.25).multiplyScalar(0.7),
        tonos.secundario.clone().lerp(tonos.muro, 0.45).multiplyScalar(0.8), tonos.arena.clone().lerp(cTierraA, 0.55).multiplyScalar(0.72)].map((c) => (oscuro ? c : c.multiplyScalar(0.88)));
      const cLoco = tonos.acento.clone().lerp(tonos.muro, 0.3).multiplyScalar(0.9), cLocoB = tonos.muro.clone().lerp(tonos.asfalto, 0.15);
      const cVidrio = tonos.asfalto.clone().lerp(tonos.agua, 0.3).multiplyScalar(0.5), cVidrioL = lin(COL.luces).multiplyScalar(0.8);
      const cHoja = tonos.verde.clone().multiplyScalar(0.72), cHoja2 = tonos.verde.clone().lerp(cTierraM, 0.22).multiplyScalar(0.8), cMata = tonos.verde.clone().multiplyScalar(0.6);
      const cSeco = tonos.arena.clone().lerp(tonos.verde, 0.35).multiplyScalar(0.85), cSeco2 = cTierraM.clone().lerp(tonos.verde, 0.3).multiplyScalar(0.8);
      const cTronco = cTierraA.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cPoste = cTierraA.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.72), cCable = tonos.asfalto.clone().multiplyScalar(0.4);
      const cLamina = tonos.muro.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.92), cLaminaO = cLamina.clone().lerp(cTierraA, 0.35).multiplyScalar(0.8);
      const cMadera = cTierraA.clone().lerp(cTierraM, 0.5).multiplyScalar(0.85);
      const cHumo = tonos.asfalto.clone().lerp(tonos.muro, 0.45), cLuz = lin(COL.luces);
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
      // caja en ejes (a, h, b) → X; op: tope (color del techo), sinTope, fondo, solo (lista de caras: 0 techo, 1 −h… )
      const bx = (acc, X, a0, a1, h0, h1, b0, b1, col, op = {}) => {
        const C = X((a0 + a1) / 2, (h0 + h1) / 2, (b0 + b1) / 2);
        const F = [[[a0, h1, b0], [a1, h1, b0], [a1, h1, b1], [a0, h1, b1]], [[a0, h0, b0], [a1, h0, b0], [a1, h0, b1], [a0, h0, b1]],
          [[a0, h0, b1], [a1, h0, b1], [a1, h1, b1], [a0, h1, b1]], [[a0, h0, b0], [a0, h0, b1], [a0, h1, b1], [a0, h1, b0]],
          [[a1, h0, b0], [a1, h0, b1], [a1, h1, b1], [a1, h1, b0]], [[a0, h0, b0], [a1, h0, b0], [a1, h1, b0], [a0, h1, b0]]];
        F.forEach((q, k) => {
          if ((k === 0 && op.sinTope) || (k === 1 && !op.fondo) || (op.sinPuntas && (k === 3 || k === 4))) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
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
          if (tapa) cara(acc, [S(B, va), S(B, vb), B, B], tapa, a);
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
      const nueva = () => malla.nueva();

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const XW = (a, h, b) => E(a, b, h);                                   // (a, h, b) del mundo de la pieza
        const XR = (a, h, b) => [(a * ux - b * uy) * M, h * M, -(a * uy + b * ux) * M];   // relativo (lo que se mueve)
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, cu, cv, h, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0), q0 = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, P = E(uu, vv, h), c = colf(uu, vv);
            acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        const SELVA = p.monte !== "matorral";
        const NV = clamp(p.vagones | 0, 6, 24), SEM = p.semilla | 0;
        const CT = centros(NV, SEM);
        const suelo = nueva(), via = nueva(), solido = nueva(), plantas = nueva(), pasto = nueva(), luzAcc = nueva();
        const luces = [];   // [u, v, h, alcance del charco]

        // ================= el suelo: el patio de grava y tierra cerca de las vías y el campo hacia el monte
        losa(suelo, -LU - 60, LU + 60, -130, 130, 8, 4, 0.0, (u, v) => {
          const a = Math.abs(v - (VL / 2)), n = ruido(u, v, 7, 3), n2 = ruido(u, v, 31, 4);
          const patio = clamp(1 - (a - 9) / 7, 0, 1) * (Math.abs(u) < LUP + 30 ? 1 : clamp(1 - (Math.abs(u) - LUP - 30) / 60, 0.35, 1));
          return cPasto.clone().lerp(cPasto2, n2).lerp(cTierra, patio * (0.55 + 0.35 * n)).lerp(cGravaO, patio * clamp(1 - (a - 4) / 4, 0, 1) * 0.6).multiplyScalar(0.9 + 0.12 * n);
        });
        // ================= las vías: terraplén de balasto, durmientes y rieles
        const terraplen = (v0, u0, u1) => {
          const PR = [[-3.4, 0.0], [-2.3, 0.33], [2.3, 0.33], [3.4, 0.0]];
          for (let u = u0; u < u1; u += 12) {
            const ue = Math.min(u1, u + 12), k = 0.9 + 0.16 * hz(Math.round(u * 3 + v0 * 7), 11);
            for (let j = 0; j < 3; j++) {
              const [va, ha] = PR[j], [vb, hb] = PR[j + 1], c = (j === 1 ? cGrava : cGravaO).clone().multiplyScalar(k);
              cara(via, [E(u, v0 + va, ha), E(ue, v0 + va, ha), E(ue, v0 + vb, hb), E(u, v0 + vb, hb)], c, [0, 1, 0]);
            }
          }
        };
        const durmientes = (v0, u0, u1, paso) => {
          for (let u = u0, i = 0; u < u1; u += paso, i++) {
            const du = (hz(i + v0 * 13, 12) - 0.5) * 0.08, g = (hz(i + v0 * 13, 13) - 0.5) * 0.06, c = cDurm.clone().multiplyScalar(0.78 + 0.4 * hz(i + v0 * 13, 14));
            const a0 = u + du - 0.125, a1 = u + du + 0.125;
            bx(via, XW, a0, a1, 0.3, 0.45, v0 - 1.3 + g, v0 + 1.3 + g, c, { sinPuntas: true });
          }
        };
        const rieles = (v0, u0, u1) => {
          for (let u = u0; u < u1; u += 120) {
            const ue = Math.min(u1, u + 120);
            for (const s of [-0.7175, 0.7175]) {
              bx(via, XW, u, ue, 0.45, 0.5, v0 + s - 0.07, v0 + s + 0.07, cAcero, { sinPuntas: true });     // el patín
              bx(via, XW, u, ue, 0.5, RIEL, v0 + s - 0.035, v0 + s + 0.035, cRiel, { sinPuntas: true, tope: cRielT });
            }
          }
        };
        terraplen(0, -LU - 60, LU + 60); terraplen(VL, -LUP, LUP);
        durmientes(0, -LU - 60, LU + 60, 0.68); durmientes(VL, -LUP, LUP, 0.72);
        rieles(0, -1400, 1400); rieles(VL, -LUP, LUP);
        // los topes de la vía del patio y el cambio con su palanca y su disco
        for (const s of [-1, 1]) { const a = s * (LUP - 1); bx(solido, XW, a - 0.4, a + 0.4, 0.45, 1.5, VL - 1.2, VL + 1.2, cMadera.clone().multiplyScalar(0.8), { tope: cMadera }); bx(solido, XW, a - 0.6 * s - 0.15, a - 0.6 * s + 0.15, 0.9, 1.3, VL - 1.0, VL + 1.0, cAcero); }
        { const a = LUP - 30; twu(solido, a, VL + 2.6, 0, a, VL + 2.6, 1.3, 0.06, 12, cAcero, cAcero); bx(solido, XW, a - 0.25, a + 0.25, 1.25, 1.65, VL + 2.55, VL + 2.65, tonos.mal.clone().multiplyScalar(0.8)); bx(solido, XW, a - 0.2, a + 0.6, 0.15, 0.3, VL + 2.4, VL + 2.8, cAcero); }

        // ================= el patio: caseta, pila de durmientes, rieles sueltos, postes de luz, postes del cableado
        const caseta = (cu, cv) => {
          const lw = 3.4, bw = 2.6, hh = 2.7;
          bx(solido, XW, cu - 1.8, cu + 1.8, 0, 0.18, cv - 1.4, cv + 1.4, cGravaO);                       // la base
          bx(solido, XW, cu - lw / 2, cu + lw / 2, 0.18, hh, cv - bw / 2, cv + bw / 2, cLaminaO, { sinTope: true });
          // las costillas de la lámina de las paredes
          for (let k = 0; k <= 10; k++) { const a = cu - lw / 2 + lw * k / 10; for (const s of [-1, 1]) bx(solido, XW, a - 0.02, a + 0.02, 0.2, hh - 0.05, cv + s * bw / 2 - 0.02, cv + s * bw / 2 + 0.02, cLaminaO.clone().multiplyScalar(0.8)); }
          // el techo de una agua, con alero
          const t0 = hh + 0.35, t1 = hh - 0.05;
          cara(solido, [E(cu - lw / 2 - 0.4, cv - bw / 2 - 0.4, t1), E(cu + lw / 2 + 0.4, cv - bw / 2 - 0.4, t1), E(cu + lw / 2 + 0.4, cv + bw / 2 + 0.4, t0), E(cu - lw / 2 - 0.4, cv + bw / 2 + 0.4, t0)], cLamina, [0, 1, 0]);
          // la puerta (hacia la vía) y la ventana
          bx(solido, XW, cu - 0.45, cu + 0.45, 0.2, 2.1, cv - bw / 2 - 0.04, cv - bw / 2 + 0.02, cMadera);
          const q = solido.pos.length / 3;
          bx(solido, XW, cu + 0.8, cu + 1.4, 1.2, 1.8, cv - bw / 2 - 0.04, cv - bw / 2 + 0.02, noche ? cVidrioL : cVidrio);
          if (noche) malla.marcarLuz(solido, q, 0.9);
          if (noche) luces.push([cu + 1.1, cv - bw / 2 - 0.3, 1.6, 3.5, 0.5]);
          // un tambo y unas cajas genéricas
          twu(solido, cu + 2.4, cv - 0.6, 0, cu + 2.4, cv - 0.6, 0.9, 0.3, 12, tonos.secundario.clone().lerp(tonos.asfalto, 0.4), tonos.secundario.clone().lerp(tonos.asfalto, 0.3));
        };
        caseta(26, 10.5);
        // la pila de durmientes viejos y los rieles sueltos junto a la vía del patio
        for (let cpi = 0; cpi < 2; cpi++) {
          const cu = cpi ? -70 : 64, cv = VL - 5.2;
          for (let fila = 0; fila < 4; fila++) for (let k = 0; k < 6 - fila; k++) {
            const a = cu + (k - (5 - fila) / 2) * 0.32 + (hz(fila * 9 + k + cpi * 50, 15) - 0.5) * 0.06, h = fila * 0.17;
            const c = cDurm.clone().multiplyScalar(0.7 + 0.45 * hz(fila * 9 + k + cpi * 50, 16));
            bx(solido, XW, a - 0.13, a + 0.13, h, h + 0.17, cv - 1.3, cv + 1.3, c, { tope: c.clone().multiplyScalar(1.1) });
          }
          for (let k = 0; k < 3; k++) { const vv = cv - 2.3 - k * 0.35; bx(solido, XW, cu - 6, cu + 6, 0.02, 0.17, vv - 0.04, vv + 0.04, cRiel); }
        }
        // los postes de luz del patio (con su brazo y su lámpara) entre las dos vías
        for (const a of [-95, -15, 70, 150]) {
          const vp = 4.2;
          twu(solido, a, vp, 0, a, vp, 8.5, 0.1, 12, cAceroC, cAceroC);
          twu(solido, a, vp, 8.3, a, vp - 1.8, 8.6, 0.05, 8, cAceroC, null);
          const q = solido.pos.length / 3;
          bx(solido, XW, a - 0.3, a + 0.3, 8.35, 8.55, vp - 2.2, vp - 1.6, noche ? cVidrioL : cAceroC, { fondo: true });
          if (noche) { malla.marcarLuz(solido, q, 1); luces.push([a, vp - 1.9, 8.3, 11, 1]); }
        }
        // los postes del cableado a lo largo de la vía (madera, cruceta, aisladores) y sus cables con flecha
        const PV = 13.5, PP = [];
        for (let a = -LU + 10; a <= LU - 10; a += 48) PP.push(a + (hz(Math.round(a), 17) - 0.5) * 3);
        PP.forEach((a, k) => {
          twu(solido, a, PV, 0, a, PV, 9.5, 0.14, 12, cPoste.clone().multiplyScalar(0.85 + 0.25 * hz(k, 18)), cPoste);
          bx(solido, XW, a - 0.08, a + 0.08, 8.9, 9.08, PV - 1.1, PV + 1.1, cPoste);
          for (const s of [-0.9, 0, 0.9]) bx(solido, XW, a - 0.05, a + 0.05, 9.08, 9.3, PV + s - 0.05, PV + s + 0.05, cAceroC);
          if (k + 1 < PP.length) for (const s of [-0.9, 0.9]) {
            const b = PP[k + 1], NS = 6;
            for (let j = 0; j < NS; j++) {
              const f0 = j / NS, f1 = (j + 1) / NS, h0 = 9.25 - 0.9 * 4 * f0 * (1 - f0), h1 = 9.25 - 0.9 * 4 * f1 * (1 - f1);
              twu(solido, a + (b - a) * f0, PV + s, h0, a + (b - a) * f1, PV + s, h1, 0.018, 4, cCable, null);
            }
          }
        });
        // zacate entre las vías y en el borde del patio (matas de hojas que se abren)
        const manojo = (u, v, alto, nb, k, cb, ct) => {
          for (let b = 0; b < nb; b++) {
            const a = TAU * hz(k * 13 + b, 90), dd = 0.25 * hz(k * 13 + b, 91), uu = u + dd * Math.cos(a), vv = v + dd * Math.sin(a);
            const inc = 0.35 * alto * hz(k * 13 + b, 92), ia = TAU * hz(k * 13 + b, 93), hh = alto * (0.6 + 0.45 * hz(k * 13 + b, 94)), w = 0.05;
            const c0 = cb.clone().multiplyScalar(0.8 + 0.25 * hz(k * 13 + b, 95));
            const P = [E(uu - w * Math.sin(ia), vv + w * Math.cos(ia), 0), E(uu + w * Math.sin(ia), vv - w * Math.cos(ia), 0), E(uu + inc * Math.cos(ia), vv + inc * Math.sin(ia), hh)];
            const q = pasto.pos.length / 3;
            for (let j = 0; j < 3; j++) { const c = j < 2 ? c0 : ct; pasto.pos.push(P[j][0], P[j][1], P[j][2]); pasto.col.push(c.r * 0.92, c.g * 0.92, c.b * 0.92); }
            pasto.idx.push(q, q + 1, q + 2);
          }
        };
        const cZ = SELVA ? cPasto.clone().lerp(tonos.verde, 0.4) : cSeco, cZp = SELVA ? cPasto2.clone().lerp(tonos.arena, 0.2) : tonos.arena.clone();
        for (let i = 0; i < 900; i++) {
          const u = (hz(i, 96) - 0.5) * 2 * (LUP + 40);
          let v = (hz(i, 97) - 0.5) * 30 + VL / 2;
          if (Math.abs(v) < 3.6 || Math.abs(v - VL) < 3.6) v += v > VL / 2 ? 4 : -4;
          if (Math.abs(u - 26) < 4 && Math.abs(v - 10.5) < 3) continue;
          manojo(u, v, 0.35 + 0.5 * hz(i, 98), 4, i, cZ, cZp);
        }

        // ================= el monte: matas y árboles, más tupido lejos de la vía
        const mata = (acc, u, v, R, k, cA, cB, fino) => { const nc = 2 + Math.floor(2 * hz(k, 70));
          for (let c = 0; c < nc; c++) { const a = TAU * hz(k * 7 + c, 71), dd = R * 0.5 * hz(k * 7 + c, 72), rr = R * (0.6 + 0.4 * hz(k * 7 + c, 73));
            gema(acc, E(u + dd * Math.cos(a), v + dd * Math.sin(a), rr * 0.55), rr * M, rr * 0.75 * M, rr * M, hz(k * 7 + c, 74) * TAU, (hz(k, 75) < 0.5 ? cA : cB).clone().multiplyScalar(0.8 + 0.3 * hz(k * 7 + c, 76)), fino); } };
        const arbol = (u, v, alto, k, fino) => {
          twu(plantas, u, v, 0, u, v, alto * 0.55, 0.05 * alto * 0.5 + 0.1, fino ? 8 : 5, cTronco, null);
          const nc = 2 + Math.floor(3 * hz(k, 80));
          for (let c = 0; c < nc; c++) { const a = TAU * hz(k * 5 + c, 81), dd = alto * 0.18 * hz(k * 5 + c, 82), rr = alto * (0.22 + 0.1 * hz(k * 5 + c, 83));
            gema(plantas, E(u + dd * Math.cos(a), v + dd * Math.sin(a), alto * (0.62 + 0.16 * hz(k * 5 + c, 84))), rr * 1.15 * M, rr * 0.62 * M, rr * 1.15 * M, hz(k * 5 + c, 85) * TAU,
              (SELVA ? (hz(k, 86) < 0.5 ? cHoja : cHoja2) : cSeco2).clone().multiplyScalar(0.8 + 0.3 * hz(k * 5 + c, 87)), fino); }
        };
        const celA = SELVA ? 13 : 30, celM = SELVA ? 7 : 5.5, MU = 380, MV = 125;
        let ka = 0;
        for (const s of [-1, 1]) {
          const v0 = s > 0 ? 17 : VL - 10, vA = s > 0 ? 24 : 38;
          for (let u = -MU; u < MU; u += celA) for (let v = vA; v < MV; v += celA) {
            ka++;
            const uu = u + celA * hz(ka, 60), vv = s * (v + celA * hz(ka, 61) * 0.9);
            if (hz(ka, 62) > (SELVA ? 0.9 : 0.6)) continue;
            const cerca = Math.abs(uu) < 170 && Math.abs(vv) < 60;
            arbol(uu, vv, (SELVA ? 6.5 : 4) + (SELVA ? 6.5 : 3.5) * hz(ka, 63), ka, cerca);
          }
          for (let u = -MU; u < MU; u += celM) for (let v = Math.abs(v0) - 3; v < Math.min(MV, 55); v += celM) {
            ka++;
            if (hz(ka, 64) > (SELVA ? 0.75 : 0.55)) continue;
            const uu = u + celM * hz(ka, 65), vv = s * (v + celM * hz(ka, 66));
            if (s > 0 && Math.abs(uu - 26) < 6 && vv < 15) continue;
            mata(plantas, uu, vv, (SELVA ? 1.0 : 0.7) + (SELVA ? 1.4 : 0.9) * hz(ka, 67), ka, SELVA ? cMata : cSeco, SELVA ? cHoja2 : cSeco2, false);
          }
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 1 }, 1);
        poner(via, { desfase: 2 }, 2);
        const mSol = new THREE.Mesh(malla.geometria(solido), malla.material(noche ? { luz: true } : {})); mSol.frustumCulled = false; mSol.renderOrder = 3; scene.add(mSol); mats.push(mSol.material);
        poner(plantas, {}, 3);
        poner(pasto, {}, 3);

        // ================= el tren: cada vagón en su malla (ejes relativos con el rumbo horneado)
        const bogie = (acc, a0, ejes, sep) => {
          const X = XR, n = ejes, ext = (n - 1) * sep / 2 + 0.7;
          bx(acc, X, a0 - ext, a0 + ext, 0.85, 1.2, -1.08, -0.92, cAcero, { fondo: true });
          bx(acc, X, a0 - ext, a0 + ext, 0.85, 1.2, 0.92, 1.08, cAcero, { fondo: true });
          bx(acc, X, a0 - 0.3, a0 + 0.3, 1.0, 1.32, -0.95, 0.95, cAceroC);
          for (let e = 0; e < n; e++) {
            const a = a0 - (n - 1) * sep / 2 + e * sep;
            for (const s of [-1, 1]) tubo(acc, X(a, RIEL + RR, s * 0.62), X(a, RIEL + RR, s * 0.86), RR * M, 12, cRueda, cRueda.clone().lerp(cAceroC, 0.3));
            bx(acc, X, a - 0.18, a + 0.18, RIEL + RR - 0.14, RIEL + RR + 0.14, -1.12, 1.12, cAcero, { sinPuntas: false });   // las cajas de grasa y el eje
          }
        };
        const bastidor = (acc, L, col) => {
          bx(acc, XR, -L / 2, L / 2, 1.2, 1.5, -0.35, 0.35, cAcero, { fondo: true });
          for (const s of [-1, 1]) bx(acc, XR, -L / 2, L / 2, 1.3, 1.55, s * 1.5 - 0.06, s * 1.5 + 0.06, col.clone().multiplyScalar(0.7), { fondo: true });
          for (const s of [-1, 1]) {   // los enganches y la plataforma de cada punta
            const a = s * L / 2;
            bx(acc, XR, Math.min(a, a + s * 0.55), Math.max(a, a + s * 0.55), 1.0, 1.25, -0.16, 0.16, cAcero, { fondo: true });
            bx(acc, XR, Math.min(a, a + s * 0.62), Math.max(a, a + s * 0.62), 0.95, 1.3, -0.22, 0.22, cAceroC);
          }
        };
        const escalerilla = (acc, a, s, h0, h1, col, ancho = 0.45) => {
          const b = s * 1.62;
          for (const da of [0, -Math.sign(a) * ancho]) bx(acc, XR, a + da - 0.03, a + da + 0.03, h0, h1, b - 0.03, b + 0.03, col);
          for (let h = h0 + 0.2; h < h1; h += 0.42) bx(acc, XR, Math.min(a, a - Math.sign(a) * ancho), Math.max(a, a - Math.sign(a) * ancho), h - 0.025, h + 0.025, b - 0.025, b + 0.025, col);
        };
        const vagonCaja = (i, col) => {
          const acc = nueva(), L = L_CAJA, A = L / 2 - 0.15, top = 4.45;
          bastidor(acc, L, col); bogie(acc, -L / 2 + 2.3, 2, 1.8); bogie(acc, L / 2 - 2.3, 2, 1.8);
          bx(acc, XR, -A, A, 1.5, top, -1.45, 1.45, col, { tope: col.clone().lerp(tonos.muro, 0.15) });
          // las costillas de los lados y los postes de las esquinas
          for (let k = 0; k <= 12; k++) { const a = -A + 2 * A * k / 12; if (Math.abs(a) < 1.7) continue;
            for (const s of [-1, 1]) bx(acc, XR, a - 0.05, a + 0.05, 1.55, top - 0.05, s * 1.45 - 0.04 * (s < 0), s * 1.45 + 0.04 * (s > 0), col.clone().multiplyScalar(0.8)); }
          for (const s of [-1, 1]) { // la puerta corrediza con su riel arriba y abajo
            bx(acc, XR, -1.6, 1.6, 1.6, 4.15, s * 1.49 - 0.04, s * 1.49 + 0.04, col.clone().multiplyScalar(0.78).lerp(tonos.asfalto, 0.1));
            for (const h of [1.55, 4.2]) bx(acc, XR, -3.3, 3.3, h - 0.05, h + 0.05, s * 1.53 - 0.03, s * 1.53 + 0.03, cAcero);
            for (const a of [-1.1, 1.1]) bx(acc, XR, a - 0.04, a + 0.04, 2.4, 3.4, s * 1.55 - 0.02, s * 1.55 + 0.02, cAceroC);   // las manijas
          }
          // las costillas de las puntas, el techo con su comba y la pasarela de tablas
          for (const s of [-1, 1]) for (let h = 1.9; h < top; h += 0.55) bx(acc, XR, s * A - 0.04, s * A + 0.04, h - 0.04, h + 0.04, -1.45, 1.45, col.clone().multiplyScalar(0.75));
          bx(acc, XR, -A - 0.05, A + 0.05, top, top + 0.1, -1.52, 1.52, col.clone().lerp(tonos.muro, 0.25), { fondo: true });
          bx(acc, XR, -A, A, top + 0.1, H_CAJA - 0.03, -0.32, 0.32, cMadera.clone().multiplyScalar(0.9), { tope: cMadera });
          for (const [a, s] of [[A - 0.15, 1], [-A + 0.15, -1], [A - 0.15, -1], [-A + 0.15, 1]]) escalerilla(acc, a, s, 1.25, top + 0.15, cAceroC);
          return acc;
        };
        const vagonTolva = (i, col) => {
          const acc = nueva(), L = L_TOLVA, A = L / 2 - 0.15, top = 4.15;
          bastidor(acc, L, col); bogie(acc, -L / 2 + 2.0, 2, 1.8); bogie(acc, L / 2 - 2.0, 2, 1.8);
          bx(acc, XR, -A, A, 2.4, top, -1.48, 1.48, col, { tope: col.clone().lerp(tonos.muro, 0.15), fondo: true });
          // los postes de los lados
          for (let k = 0; k <= 8; k++) { const a = -A + 2 * A * k / 8; for (const s of [-1, 1]) bx(acc, XR, a - 0.07, a + 0.07, 2.35, top - 0.02, s * 1.48 - 0.06 * (s < 0), s * 1.48 + 0.06 * (s > 0), col.clone().multiplyScalar(0.78)); }
          // tres tolvas que bajan en cuña bajo la caja, cada una con su compuerta
          const cT = col.clone().multiplyScalar(0.82);
          for (const ac of [-3.9, 0, 3.9]) {
            const T = [[ac - 1.85, 2.4, -1.4], [ac + 1.85, 2.4, -1.4], [ac + 1.85, 2.4, 1.4], [ac - 1.85, 2.4, 1.4]], B = [[ac - 0.45, 1.25, -0.45], [ac + 0.45, 1.25, -0.45], [ac + 0.45, 1.25, 0.45], [ac - 0.45, 1.25, 0.45]];
            const C0 = XR(ac, 1.8, 0);
            for (let j = 0; j < 4; j++) { const P = [T[j], T[(j + 1) % 4], B[(j + 1) % 4], B[j]].map((q) => XR(q[0], q[1], q[2])), m = [0, 1, 2].map((d) => (P[0][d] + P[1][d] + P[2][d] + P[3][d]) / 4 - C0[d]); cara(acc, P, cT, m); }
            bx(acc, XR, ac - 0.5, ac + 0.5, 1.0, 1.25, -0.5, 0.5, cAcero, { fondo: true });
          }
          // las puntas inclinadas y el techo corrido con pasarela y escotillas
          bx(acc, XR, -A - 0.05, A + 0.05, top, top + 0.08, -1.5, 1.5, col.clone().lerp(tonos.muro, 0.22), { fondo: true });
          bx(acc, XR, -A, A, top + 0.08, H_TOLVA - 0.03, -0.3, 0.3, cMadera.clone().multiplyScalar(0.9), { tope: cMadera });
          for (let k = 0; k < 5; k++) { const a = -A + 1.3 + (2 * A - 2.6) * k / 4; for (const s of [-1, 1]) bx(acc, XR, a - 0.45, a + 0.45, top + 0.08, top + 0.2, s * 0.85 - 0.4, s * 0.85 + 0.4, col.clone().lerp(tonos.asfalto, 0.2)); }
          for (const [a, s] of [[A - 0.15, 1], [-A + 0.15, -1], [A - 0.15, -1], [-A + 0.15, 1]]) escalerilla(acc, a, s, 1.25, top + 0.1, cAceroC);
          return acc;
        };
        const locomotora = () => {
          const acc = nueva(), L = L_LOCO, A = L / 2;
          bastidor(acc, L, cLoco); bogie(acc, -A + 3.6, 3, 1.7); bogie(acc, A - 3.6, 3, 1.7);
          bx(acc, XR, -A + 0.2, A - 0.2, 1.45, 1.62, -1.55, 1.55, cLocoB, { fondo: true });                  // el pasillo
          bx(acc, XR, -3.4, 3.4, 0.7, 1.45, -1.25, 1.25, cAcero, { fondo: true });                           // el tanque
          bx(acc, XR, -A + 0.7, A - 5.6, 1.62, 4.05, -1.08, 1.08, cLoco, { tope: cLoco.clone().multiplyScalar(1.08) });   // el capó
          for (let k = 0; k < 9; k++) { const a = -A + 1.4 + k * 1.55; for (const s of [-1, 1]) bx(acc, XR, a - 0.03, a + 0.03, 1.7, 3.95, s * 1.1 - 0.02, s * 1.1 + 0.02, cLoco.clone().multiplyScalar(0.78)); }   // las puertas del capó
          bx(acc, XR, -A + 1.0, -A + 4.6, 4.05, 4.22, -0.95, 0.95, cAcero);                                   // el radiador
          for (let k = 0; k < 2; k++) tubo(acc, XR(-A + 1.9 + k * 1.8, 4.22, 0), XR(-A + 1.9 + k * 1.8, 4.3, 0), 0.62 * M, 12, cAceroC, cAcero);   // los ventiladores
          tubo(acc, XR(-1.2, 4.05, 0), XR(-1.2, 4.55, 0), 0.2 * M, 12, cAcero, cRueda);                       // la chimenea
          // la cabina con sus ventanas
          bx(acc, XR, A - 5.6, A - 2.6, 1.62, 4.55, -1.5, 1.5, cLoco, { tope: cLocoB });
          bx(acc, XR, A - 5.7, A - 2.5, 4.55, 4.68, -1.55, 1.55, cLocoB);
          const qv = acc.pos.length / 3;
          for (const s of [-1, 1]) bx(acc, XR, A - 5.2, A - 3.2, 3.2, 4.15, s * 1.5 - 0.02, s * 1.5 + 0.02, noche ? cVidrioL.clone().multiplyScalar(0.5) : cVidrio);
          bx(acc, XR, A - 2.62, A - 2.58, 3.25, 4.2, -1.3, 1.3, noche ? cVidrioL.clone().multiplyScalar(0.5) : cVidrio);
          if (noche) malla.marcarLuz(acc, qv, 0.6);
          // la nariz corta, los faros y las barandas
          bx(acc, XR, A - 2.6, A - 0.45, 1.62, 3.3, -1.05, 1.05, cLoco, { tope: cLoco.clone().multiplyScalar(1.08) });
          const qf = acc.pos.length / 3;
          bx(acc, XR, A - 0.47, A - 0.4, 2.8, 3.1, -0.25, 0.25, noche ? cVidrioL : cAceroC);
          for (const s of [-1, 1]) bx(acc, XR, A - 0.05, A + 0.05, 1.5, 1.7, s * 1.05 - 0.12, s * 1.05 + 0.12, noche ? cVidrioL : cAceroC);
          if (noche) malla.marcarLuz(acc, qf, 1);
          for (const s of [-1, 1]) {
            for (let a = -A + 0.4; a <= A - 0.4; a += 2.3) bx(acc, XR, a - 0.03, a + 0.03, 1.62, 2.65, s * 1.5 - 0.03, s * 1.5 + 0.03, tonos.medio.clone().lerp(tonos.muro, 0.3));
            bx(acc, XR, -A + 0.4, A - 0.4, 2.6, 2.66, s * 1.5 - 0.03, s * 1.5 + 0.03, tonos.medio.clone().lerp(tonos.muro, 0.3));
            for (const sa of [-1, 1]) escalerilla(acc, sa * (A - 0.15), s, 0.9, 1.6, cAceroC, 0.5);
          }
          // el quitapiedras al frente
          cara(acc, [XR(A + 0.05, 0.8, -1.3), XR(A + 0.05, 0.8, 1.3), XR(A + 0.55, 1.3, 1.3), XR(A + 0.55, 1.3, -1.3)].map((q) => q), cAcero, XR(1, 0.3, 0));
          return acc;
        };
        const matT = malla.material(noche ? { luz: true } : {}); mats.push(matT);
        const mkT = (acc) => { const m = new THREE.Mesh(malla.geometria(acc), matT); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m; };
        const carros = [{ m: mkT(locomotora()), L: L_LOCO, caja: true, techo: 4.68, i: 0 }];
        for (let i = 1; i <= NV; i++) {
          const caja = esCaja(i, SEM), col = vagTonos[Math.floor(hz(i, 20) * vagTonos.length) % vagTonos.length].clone().multiplyScalar(0.88 + 0.2 * hz(i, 21));
          carros.push({ m: mkT(caja ? vagonCaja(i, col) : vagonTolva(i, col)), L: caja ? L_CAJA : L_TOLVA, caja, techo: caja ? H_CAJA : H_TOLVA, i });
        }

        // ================= el humo de la chimenea: bocanadas que suben, crecen y se deshacen (función de t)
        const NH = 7, gH = (() => { const a = nueva(); gema(a, [0, 0, 0], 1, 0.8, 1, 0, cHumo, true); return malla.geometria(a); })();
        const matH = malla.material({ alfa: 0.5 }); mats.push(matH);
        const humo = Array.from({ length: NH }, (_, j) => { const m = new THREE.Mesh(gH, matH); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return { m, ph: j / NH }; });

        // ================= la gente: lugares en los techos (por la semilla), su pose y su vagón
        const NG = clamp(p.gente_techo | 0, 0, 80), SLOT = [];
        for (let i = 1; i <= NV; i++) {
          const L = carros[i].L, ns = Math.floor((L - 3) / 2);
          for (let k = 0; k < ns; k++) for (const b of [-0.78, 0.78]) SLOT.push({ i, a: -((ns - 1) * 2) / 2 + k * 2 + (hz(i * 31 + k, 30) - 0.5) * 0.5, b: b + (hz(i * 31 + k + (b > 0 ? 7 : 0), 31) - 0.5) * 0.2, o: hz(i * 37 + k + (b > 0 ? 11 : 0), 32) * (1 + 0.18 * Math.abs(i - (NV + 1) / 2)) });
        }
        SLOT.sort((x, y) => x.o - y.o);
        const NE = NG ? Math.min(6, Math.max(NG >= 8 ? 1 : 0, Math.round(NG / 12))) : 0, NTe = NG - NE;
        const MIG = [], ACO = [];
        for (let j = 0; j < NTe && j < SLOT.length; j++) {
          const s = SLOT[j], q = hz(j, 33);
          const giro = q < 0.5 ? (s.b > 0 ? -1 : 1) * Math.PI / 2 + (hz(j, 34) - 0.5) * 1.4 : (hz(j, 35) < 0.5 ? 0 : Math.PI) + (hz(j, 36) - 0.5) * 0.8;
          if (q < 0.18) ACO.push({ i: s.i, a: s.a, b: s.b * 0.75, giro: hz(j, 37) < 0.5 ? 0 : Math.PI });
          else MIG.push({ i: s.i, a: s.a, b: s.b, giro, pose: q < 0.66 ? "sentado" : "de_pie", h: carros[s.i].techo });
        }
        const PJ = p.personajes !== false && !!MAQ.GENTE;   // m849: la gente con personajes de la biblioteca
        for (let e = 0; e < NE; e++) {   // agarrados de una escalerilla, en vagones repartidos
          const i = 1 + Math.floor((e + 0.5) * NV / NE), car = carros[Math.min(NV, i)], sa = hz(e, 38) < 0.5 ? 1 : -1, sb = hz(e, 39) < 0.5 ? 1 : -1;
          // con personajes: al centro de la escalerilla (sus rieles a L/2 − 0.3 y L/2 − 0.75), los pies en el segundo peldaño
          if (PJ) MIG.push({ i: Math.min(NV, i), a: sa * (car.L / 2 - 0.525), b: sb * 1.98, giro: sb > 0 ? -Math.PI / 2 : Math.PI / 2, pose: "agarrado", h: 1.87, esc: true });
          else MIG.push({ i: Math.min(NV, i), a: sa * (car.L / 2 - 0.15) - sa * 0.22, b: sb * 1.98, giro: sb > 0 ? -Math.PI / 2 : Math.PI / 2, pose: "de_pie", h: 1.65 });
        }
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.muro.clone().multiplyScalar(0.9), tonos.secundario.clone(), cTierraA.clone().multiplyScalar(0.8)];
        const objM = MAQ.OBJETOS.migrante ? "migrante" : "persona";
        let flM = null, flA = null;
        if (PJ) {
          // m849: quién es quién (por la semilla): en las escalerillas, jóvenes y algún mayor; en el techo, la mezcla
          const quien = (j, k, esc) => { const u = hz(j, k); return esc ? (u < 0.8 ? "migrante_joven" : "migrante_mayor") : u < 0.45 ? "migrante_joven" : u < 0.75 ? "migrante_mujer" : "migrante_mayor"; };
          const poseDe = (g, tipo) => (g.pose === "agarrado" ? { nombre: "agarrado", alcance: 0.33 }
            : g.pose === "sentado" ? (tipo === "persona" ? { nombre: "sentado", sobre_mochila: 1, mochila: 1 } : { nombre: "sentado", sobre_mochila: 1 })
            : tipo === "persona" ? { nombre: g.pose, mochila: 1 } : g.pose);
          flM = MIG.length ? MAQ.GENTE.flota(ctx, (j) => quien(j, 41, MIG[j].esc), MIG.length, { tamano: K, lev: 0, orden: 6, semilla: p.semilla % 991,
            color: (i) => camisas[(i * 3 + p.semilla) % camisas.length], pose: (i, tc, tipo) => poseDe(MIG[i], tipo) }) : null;
          flA = ACO.length ? MAQ.GENTE.flota(ctx, (j) => quien(j + 97, 41, false), ACO.length, { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 17) % 991,
            color: (i) => camisas[(i * 5 + 2) % camisas.length], pose: (i, tc, tipo) => ({ nombre: "acostado", sobre: 0, mochila: tipo === "persona" ? 1 : 0 }) }) : null;
        } else {
          flM = MIG.length ? ctx.flota(objM, MIG.length, { tamano: K, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i * 3 + p.semilla) % camisas.length],
            pose: objM === "migrante" ? (i) => MIG[i].pose : (i) => ({ nombre: MIG[i].pose, mochila: 1, banco: false }) }) : null;
          flA = ACO.length ? ctx.flota("persona", ACO.length, { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 17) % 991, color: (i) => camisas[(i * 5 + 2) % camisas.length],
            pose: { nombre: "acostado", sobre: 0, mochila: 1 } }) : null;
        }

        // ================= las luces de noche (puntos que brillan) y su charco
        const NL = luces.length + 3, gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        luces.forEach(([u, v, h, , a], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? 0.9 * a : 0; aP[j * 2 + 1] = 1.8; });
        let cono = null;
        if (noche) {
          const ch = nueva();
          luces.forEach(([u, v, , R, a]) => { const q = ch.pos.length / 3, n = 20, c0 = cLuz.clone().multiplyScalar(0.18 * a), hh = 0.06;
            const C0 = E(u, v, hh); ch.pos.push(...C0); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const Pk = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), hh); ch.pos.push(...Pk); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC);
          // el cono de los faros sobre la vía (relativo: va con la locomotora)
          const cc = nueva(), c1 = cLuz.clone().multiplyScalar(0.3), n = 12;
          const q = cc.pos.length / 3; const P0 = XR(L_LOCO / 2 + 0.5, 0.7, 0); cc.pos.push(...P0); cc.col.push(c1.r, c1.g, c1.b);
          for (let i = 0; i <= n; i++) { const g = -0.32 + 0.64 * i / n, P = XR(L_LOCO / 2 + 0.5 + 60 * Math.cos(g), 0.7, 60 * Math.sin(g) * 0.6); cc.pos.push(...P); cc.col.push(0, 0, 0); }
          for (let i = 0; i < n; i++) cc.idx.push(q, q + 1 + i, q + 2 + i);
          cono = new THREE.Mesh(malla.geometria(cc), malla.material({ aditivo: true, desfase: 5 })); cono.frustumCulled = false; cono.renderOrder = 5; scene.add(cono);
        }
        const v_ms = (+p.vel_kmh || 0) / 3.6;
        const st = { id: p.id, M, ux, uy, W, E, XR, base0, carros, CT, humo, MIG, ACO, flM, flA, posP, aP, NLf: luces.length, gP, matP, cono, mats, noche,
          avanza: p.fase === "avanzar", v_ms, t_centro: +p.t_centro || 0, trecho: +p.trecho_m || 0, hz };
        MAQ.TRENBESTIA.piezas[p.id] = { d: 0, vagon: (i) => { const c = st.CT.c[Math.max(0, Math.min(st.CT.c.length - 1, i))] + MAQ.TRENBESTIA.piezas[p.id].d; return W(c, 0); } };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        // ---- dónde va el tren: la fase manda; sin ella, el parámetro
        const f = ctx.fase ? ctx.fase(s.id, "avanzar") || 0 : 0;
        const d = f > 0 ? s.trecho * f : s.avanza ? s.v_ms * (t - s.t_centro) : 0;
        const anda = f > 0 && f < 1 ? 1 : s.avanza && s.v_ms > 0 ? clamp(s.v_ms / 3, 0, 1) : 0;
        MAQ.TRENBESTIA.piezas[s.id].d = d;
        const { W, M, base0, ux, uy, XR } = s;
        const dirW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const pos = []; // [x, y, z0] de cada carro
        s.carros.forEach((c, k) => {
          const uc = s.CT.c[k] + d, [x, y] = W(uc, 0), bob = anda * 0.035 * Math.sin(d * 0.9 + k * 1.7) + anda * 0.02 * Math.sin(d * 2.3 + k);
          c.m.position.set(x, base0 + bob * M, -y);
          pos.push([uc, bob]);
        });
        // ---- el humo: bocanadas desde la chimenea; al andar se quedan atrás
        const uL = pos[0][0], hb = pos[0][1];
        s.humo.forEach((h, j) => {
          const q = fr(t / 2.6 + h.ph), sube = 0.4 + 3.6 * q, R = (0.35 + 1.1 * q) * (1 - 0.65 * q * q * q), atras = (anda ? 4 * anda : 0.8) * q + 0.3 * Math.sin(j * 2.1);
          const P = s.E(uL - 1.2 - atras, 0.25 * Math.sin(j * 1.3 + q * 3), 4.5 + sube + hb);
          h.m.position.set(P[0], P[1], P[2]); h.m.scale.setScalar(Math.max(1e-3, R * M));
        });
        // ---- la gente con su vagón
        if (s.flM) { s.MIG.forEach((g, i) => { const [uc, bb] = pos[g.i], [x, y] = W(uc + g.a, g.b), [dx, dy] = dirW(Math.cos(g.giro), Math.sin(g.giro)); s.flM.poner(i, x, y, dx, dy, 1, 0, 0, { z: base0 + (g.h + bb) * M }); }); s.flM.listo(); }
        if (s.flA) { s.ACO.forEach((g, i) => { const [uc, bb] = pos[g.i], [x, y] = W(uc + g.a, g.b), [dx, dy] = dirW(Math.cos(g.giro), Math.sin(g.giro)); s.flA.poner(i, x, y, dx, dy, 1, 0, 0, { z: base0 + (s.carros[g.i].techo + bb) * M }); }); s.flA.listo(); }
        // ---- los faros de la locomotora y su cono
        const fl = [[L_LOCO / 2 - 0.4, 2.95, 0], [L_LOCO / 2 + 0.06, 1.6, -1.05], [L_LOCO / 2 + 0.06, 1.6, 1.05]];
        fl.forEach(([a, h, b2], j) => { const P = XR(a, h, b2), [x, y] = W(uL, 0); s.posP.set([x + P[0], base0 + P[1] + hb * M, -y + P[2]], (s.NLf + j) * 3); s.aP[(s.NLf + j) * 2] = s.noche ? 1 : 0; s.aP[(s.NLf + j) * 2 + 1] = j ? 1.0 : 1.4; });
        s.gP.attributes.position.needsUpdate = true; s.gP.attributes.aK.needsUpdate = true;
        if (s.cono) { const [x, y] = W(uL, 0); s.cono.position.set(x, base0, -y); }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
