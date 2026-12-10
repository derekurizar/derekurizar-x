// Pieza «sueloosm» (ficha: sueloosm.json; reglas: scripts/maqueta_tipos/sueloosm.py): el MATERIAL del suelo de un lugar
// real sobre las capas de OpenStreetMap del set. No pone edificios, calles ni árboles: cambia el verde plano del mundo por
//   · el césped entre manzanas: una malla sobre la MISMA rejilla del suelo de la ciudad (mismos vértices y diagonal: no lo
//     atraviesa), con manchas de tono (`cesped_variacion`) más claras y amarillentas que la copa de los árboles, que se
//     funde en su orilla con el suelo del mundo;
//   · las zonas de OSM con su textura: park, garden y recreation_ground con césped cuidado en franjas de corte, caminos de
//     grava y arbustos (garden, arriates); grass; pitch como cancha con sus líneas y porterías (genéricas); cemetery con
//     hileras de tumbas genéricas;
//   · setos al borde de jardines, parques y de las calles residenciales donde el borde es verde; matas sueltas;
//   · con losa_nucleo_radio_m > 0, el núcleo en losa con juntas (calles compartidas sin carriles marcados).
// CON VIDA (puro de t): de día, aspersores que barren los parques; de noche, faroles de parque encendidos con su charco.
// «resaltar» la pieza aviva las zonas. Publica MAQ.SUELOOSM.piezas[id] = {centro, radio}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  MAQ.SUELOOSM = { piezas: {} };

  MAQ.PIEZAS.sueloosm = {
    orden: 4,
    armar(ctx, piezas) {
      const { malla, tonos, sombra, hash, ES, lin, COL, clamp } = ctx;
      const noche = !!ES.noche, M = ctx.metros(1);
      const sv = (x, y) => (ctx.sueloVisto ? ctx.sueloVisto(x, y) : ctx.altura(x, y));
      const alt = (x, y) => Math.max(ctx.altura(x, y), sv(x, y));
      const E = (x, y, z) => [x, z, -y];
      const sm = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
      // ruido de valor fijo en el mundo (hash por nodo de la retícula, bilineal suave)
      const vn = (x, y, k) => {
        const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        const h = (i, j) => hash(((i + 4096) & 8191) * 8192 + ((j + 4096) & 8191), k);
        return (h(ix, iy) * (1 - u) + h(ix + 1, iy) * u) * (1 - v) + (h(ix, iy + 1) * (1 - u) + h(ix + 1, iy + 1) * u) * v;
      };
      // ---- los tonos (todo del estilo; el césped, más claro y amarillento que la copa)
      const cSuelo = tonos.suelo.clone();
      const cSeco = tonos.suelo.clone().lerp(tonos.arena, 0.3).multiplyScalar(1.1);
      const cFresco = tonos.suelo.clone().lerp(tonos.verde, 0.3).multiplyScalar(1.05);
      const cCuidado = tonos.verde.clone().lerp(tonos.suelo, 0.45).lerp(tonos.arena, 0.08).multiplyScalar(noche ? 1.05 : 1.16);
      const cGastado = tonos.arena.clone().lerp(tonos.suelo, 0.35);
      const cSint = tonos.campo.clone().lerp(tonos.verde, 0.4).multiplyScalar(0.95);
      const cDura = tonos.pavimento.clone().lerp(lin(COL.tierra_media), 0.4).multiplyScalar(0.92);
      const cRaya = tonos.raya.clone().multiplyScalar(noche ? 0.8 : 0.96);
      const cGrava = tonos.arena.clone().lerp(tonos.pavimento, 0.35);
      const cBorde = cGrava.clone().lerp(tonos.muro, 0.3).multiplyScalar(0.8);
      const cSeto = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.1).multiplyScalar(0.7);
      const cSetoT = cSeto.clone().multiplyScalar(1.18);
      const cTierra = lin(COL.tierra_media).multiplyScalar(0.55);
      const flores = [tonos.mal.clone(), tonos.medio.clone(), lin(COL.costa), tonos.secundario.clone()].map((c) => c.lerp(tonos.verde, 0.3));
      const cTumba = tonos.muro.clone().lerp(lin(COL.costa), 0.35), cLapida = tonos.muro.clone().multiplyScalar(0.92);
      const cLosa = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(noche ? 1.1 : 1.0);
      const cMetal = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.8);
      const cLuz = lin(COL.luces || COL.luz), cAgua = tonos.agua.clone().lerp(lin(COL.costa), 0.6), cAc = lin(COL.acento);
      const cVidrio = tonos.asfalto.clone().lerp(lin(COL.costa), 0.4);

      const pon = (acc, V, col, ref) => {
        const [A, B, C] = V, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of V) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        if (V.length === 4) acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); else acc.idx.push(q, q + 1, q + 2);
      };
      // un cuadrilátero PLANO sobre el suelo (sin sombrear por cara: el tono ya trae la luz del relieve)
      const plano = (acc, P4, col) => { const q = acc.pos.length / 3;
        for (const [x, y, lev] of P4) { const p = E(x, y, sv(x, y) + lev * M); acc.pos.push(p[0], p[1], p[2]); acc.col.push(col.r, col.g, col.b); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
      // la luz del relieve en un punto (la misma cuenta que el suelo de la ciudad)
      const luzSuelo = (x, y) => { const d = 6, dx = (sv(x + d, y) - sv(x - d, y)) / (2 * d), dn = (sv(x, y + d) - sv(x, y - d)) / (2 * d), L = Math.hypot(dx, 1, dn);
        return 0.55 + 0.45 * sombra(-dx / L, 1 / L, dn / L) / 1.12; };
      // marco local (u adelante por ang, v a su izquierda) → mundo
      const W = (F, u, v) => [F.x + (u * F.c - v * F.s) * M, F.y + (u * F.s + v * F.c) * M];
      const caja = (acc, F, u0, u1, v0, v1, h0, h1, col) => {
        const z0 = F.z0, P = (u, v, h) => { const [x, y] = W(F, u, v); return E(x, y, z0 + h * M); };
        const R = (du, dv, dh) => [du * F.c - dv * F.s, dh, -(du * F.s + dv * F.c)];
        pon(acc, [P(u0, v0, h1), P(u1, v0, h1), P(u1, v1, h1), P(u0, v1, h1)], col, R(0, 0, 1));
        pon(acc, [P(u0, v0, h0), P(u1, v0, h0), P(u1, v0, h1), P(u0, v0, h1)], col, R(0, -1, 0));
        pon(acc, [P(u0, v1, h0), P(u1, v1, h0), P(u1, v1, h1), P(u0, v1, h1)], col, R(0, 1, 0));
        pon(acc, [P(u0, v0, h0), P(u0, v1, h0), P(u0, v1, h1), P(u0, v0, h1)], col, R(-1, 0, 0));
        pon(acc, [P(u1, v0, h0), P(u1, v1, h0), P(u1, v1, h1), P(u1, v0, h1)], col, R(1, 0, 0));
      };
      // una cinta sobre el suelo a lo largo de [x0, y0, x1, y1…] de ancho w (m), desplazada d (m), a lev (m)
      const cinta = (acc, pts, w, d, lev, col, semk) => {
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
          const k = Math.max(1, Math.ceil(L / (4 * M)));
          for (let j = 0; j < k; j++) {
            const f0 = j / k, f1 = (j + 1) / k, xa = a[0] + (b[0] - a[0]) * f0, ya = a[1] + (b[1] - a[1]) * f0, xb = a[0] + (b[0] - a[0]) * f1, yb = a[1] + (b[1] - a[1]) * f1;
            const o0 = (d - w / 2) * M, o1 = (d + w / 2) * M, cc = col.clone().multiplyScalar((0.94 + 0.1 * hash(i * 31 + j + semk, 4)) * luzSuelo(xa, ya));
            plano(acc, [[xa + nx * o0, ya + ny * o0, lev], [xb + nx * o0, yb + ny * o0, lev], [xb + nx * o1, yb + ny * o1, lev], [xa + nx * o1, ya + ny * o1, lev]], cc);
          }
        }
      };
      const pares = (f) => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
      const dentroPol = (f, x, y) => { let c = false; const n = f.length >> 1;
        for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = f[2 * i], ay = f[2 * i + 1], bx = f[2 * j], by = f[2 * j + 1];
          if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / ((by - ay) || 1e-9) + ax) c = !c; }
        return c; };
      // un arbusto: un bulto de 7 caras en dos anillos con su punta, tono por semilla
      const bulto = (acc, x, y, r, h, col) => {
        const z0 = alt(x, y), n = 7, a0 = hash(Math.round(x * 13 + y * 7), 9) * TAU;
        const anillo = (f, hh, rr) => { const o = []; for (let i = 0; i < n; i++) { const a = a0 + TAU * i / n, w = 1 + 0.18 * (hash(i + Math.round(x * 3), 10 + f) - 0.5);
          o.push(E(x + Math.cos(a) * rr * w * M, y + Math.sin(a) * rr * w * M, z0 + hh * M)); } return o; };
        const A0 = anillo(0, 0.02, r * 0.72), A1 = anillo(1, h * 0.45, r), A2 = anillo(2, h * 0.85, r * 0.58), top = E(x, y, z0 + h * M);
        for (let i = 0; i < n; i++) { const j = (i + 1) % n, am = a0 + TAU * (i + 0.5) / n, cx = Math.cos(am), cz = -Math.sin(am);
          pon(acc, [A0[i], A0[j], A1[j], A1[i]], col.clone().multiplyScalar(0.82), [cx, -0.2, cz]);
          pon(acc, [A1[i], A1[j], A2[j], A2[i]], col, [cx, 0.5, cz]);
          pon(acc, [A2[i], A2[j], top], col.clone().multiplyScalar(1.08), [cx * 0.4, 1, cz * 0.4]); }
      };

      return piezas.map((p, np) => {
        const sem = p.semilla * 7919 + np * 104729, var_ = clamp(+p.variacion, 0, 1);
        const [cx, cy] = p.centro, R = p.radio;
        const sCesped = malla.nueva(), sZona = malla.nueva(), sCancha = malla.nueva(), sRaya = malla.nueva(), sCamino = malla.nueva(), sLosa = malla.nueva();
        const vol = malla.nueva(), volL = malla.nueva(), luzA = malla.nueva(), charcos = [];
        const aguas = p.aguas || [];
        const enAgua = (x, y) => aguas.some((f) => dentroPol(f, x, y));
        const tonoCesped = (x, y) => {
          const n1 = vn(x / (48 * M), y / (48 * M), 21 + sem % 97), n2 = vn(x / (13 * M), y / (13 * M), 22 + sem % 89), n3 = vn(x / (140 * M), y / (140 * M), 23);
          const f = clamp(0.5 + var_ * ((n1 - 0.5) * 1.5 + (n2 - 0.5) * 0.7 + (n3 - 0.5) * 0.8), 0, 1);
          return cFresco.clone().lerp(cSeco, f);
        };

        // ================= 1 · el césped entre manzanas, sobre la rejilla del suelo de la ciudad
        const RS = ctx.rejillaSuelo;
        if (RS) {
          const [bx0, by0, bx1, by1] = ctx.caja, VX = new Map();
          const vx = (i, j) => { const key = j * (RS.ancho + 1) + i; let q = VX.get(key); if (q !== undefined) return q;
            const x = RS.X0 + (i + 0.5) * RS.CX, y = RS.Y1 - (j + 0.5) * RS.CY, d = Math.hypot(x - cx, y - cy);
            const fo = 1 - sm(R * 0.82, R, d), bd = Math.min(x - bx0, bx1 - x, y - by0, by1 - y), fe = sm(0, 350 * M, bd), k2 = luzSuelo(x, y);
            const c = cSuelo.clone().multiplyScalar(k2).lerp(tonoCesped(x, y).multiplyScalar(k2), fo).lerp(lin(COL.exterior), 1 - fe);
            q = sCesped.pos.length / 3; const P = E(x, y, sv(x, y) + 0.06 * M);
            sCesped.pos.push(P[0], P[1], P[2]); sCesped.col.push(c.r, c.g, c.b); VX.set(key, q); return q; };
          const i0 = Math.max(0, Math.floor((cx - R - RS.X0) / RS.CX) - 1), i1 = Math.min(RS.ancho - 2, Math.ceil((cx + R - RS.X0) / RS.CX));
          const j0 = Math.max(0, Math.floor((RS.Y1 - (cy + R)) / RS.CY) - 1), j1 = Math.min(RS.alto - 2, Math.ceil((RS.Y1 - (cy - R)) / RS.CY));
          for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const x = RS.X0 + (i + 1) * RS.CX, y = RS.Y1 - (j + 1) * RS.CY;
            if (Math.hypot(x - cx, y - cy) > R || enAgua(x, y)) continue;
            const a = vx(i, j), b = vx(i + 1, j), c2 = vx(i, j + 1), d = vx(i + 1, j + 1);
            sCesped.idx.push(a, c2, b, b, c2, d);
          }
        }

        // ================= 2 · las zonas de OSM con su textura (franjas en el marco girado de cada zona)
        p.zonas.forEach((z, nz) => {
          if (z.cancha) return;
          const c = Math.cos(z.ang), s = Math.sin(z.ang), h = z.h * M, fr = z.franja * M;
          const paso = fr > 0 ? fr / (fr > 4 * M ? 2 : 1) : 8 * M;
          const base = z.clase === "grass" ? cFresco.clone().lerp(cCuidado, 0.5) : z.clase === "cemetery" ? cFresco.clone().lerp(cCuidado, 0.3) : cCuidado;
          for (const [v, u0, u1] of z.filas) {
            const k = Math.max(1, Math.ceil((u1 - u0) / paso));
            const cortes = [u0]; if (fr > 0) { for (let u = Math.ceil(u0 / paso) * paso; u < u1; u += paso) if (u > u0 + 0.05) cortes.push(u); } else for (let q = 1; q < k; q++) cortes.push(u0 + (u1 - u0) * q / k);
            cortes.push(u1);
            for (let q = 0; q + 1 < cortes.length; q++) {
              const ua = cortes[q], ub = cortes[q + 1], um = (ua + ub) / 2, X = (u, vv) => [u * c - vv * s, u * s + vv * c];
              const [mx, my] = X(um, v);
              let col = base.clone();
              if (fr > 0) col.multiplyScalar(Math.floor(um / fr) % 2 ? 1.07 : 0.95);
              const nn = vn(mx / (18 * M), my / (18 * M), 30 + nz);
              if (z.clase === "recreation_ground") col.lerp(cGastado, clamp((nn - 0.45) * 1.6, 0, 0.7));
              else col.multiplyScalar(1 + 0.1 * var_ * (nn - 0.5));
              col.multiplyScalar(luzSuelo(mx, my));
              const A = X(ua, v - h / 2), B = X(ub, v - h / 2), C = X(ub, v + h / 2), D = X(ua, v + h / 2);
              plano(sZona, [[A[0], A[1], 0.14], [B[0], B[1], 0.14], [C[0], C[1], 0.14], [D[0], D[1], 0.14]], col);
            }
          }
        });

        // ================= 3 · las canchas: superficie, líneas y porterías (genéricas, por tamaño)
        p.canchas.forEach((cc, nk) => {
          const F = { x: cc.x, y: cc.y, c: Math.cos(cc.ang), s: Math.sin(cc.ang), z0: alt(cc.x, cc.y) };
          const L = cc.L, Wd = cc.W, fut = cc.tipo === "futbol", f5 = cc.tipo === "f5";
          const sup = fut ? cCuidado.clone().multiplyScalar(1.04) : f5 ? cSint : cDura;
          const nu = fut ? 14 : f5 ? 10 : Math.max(1, Math.ceil(L / 6)), nv = Math.max(1, Math.ceil(Wd / 6));
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const u0 = -L / 2 + L * i / nu, u1 = -L / 2 + L * (i + 1) / nu, v0 = -Wd / 2 + Wd * j / nv, v1 = -Wd / 2 + Wd * (j + 1) / nv;
            const [mx, my] = W(F, (u0 + u1) / 2, (v0 + v1) / 2);
            const col = sup.clone().multiplyScalar((fut || f5 ? (i % 2 ? 1.07 : 0.94) : 0.97 + 0.06 * hash(i * 7 + j + nk, 12)) * luzSuelo(mx, my));
            const Q = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [...W(F, u, v), 0.16]);
            plano(sCancha, Q, col);
          }
          const m = fut ? 2.0 : 0.9, uL = L / 2 - m, vL = Wd / 2 - m, lw = fut ? 0.22 : 0.14;
          const seg = (pts) => cinta(sRaya, pts.map(([u, v]) => W(F, u, v)), lw, 0, 0.21, cRaya, nk * 50);
          const rect = (ua, ub, va, vb) => seg([[ua, va], [ub, va], [ub, vb], [ua, vb], [ua, va]]);
          const circ = (u0, r, a0, a1) => { const o = []; for (let i = 0; i <= 28; i++) { const a = a0 + (a1 - a0) * i / 28; o.push([u0 + r * Math.cos(a), r * Math.sin(a)]); } seg(o); };
          rect(-uL, uL, -vL, vL);
          if (cc.tipo !== "dura" || L > 18) seg([[0, -vL], [0, vL]]);
          const k = fut ? (2 * uL) / 105 : (2 * uL) / 40;
          circ(0, fut ? 9.15 * k : Math.min(3, vL * 0.4), 0, TAU);
          const porteria = (lado, gw, gh, fondo) => {
            const u = lado * uL, Fp = { ...F, z0: alt(...W(F, u, 0)) };
            for (const v of [-gw / 2, gw / 2]) { caja(vol, Fp, u - 0.07, u + 0.07, v - 0.07, v + 0.07, 0, gh, cRaya); caja(vol, Fp, u + lado * (fondo - 0.04), u + lado * (fondo + 0.04), v - 0.04, v + 0.04, 0, gh * 0.55, cRaya); }
            caja(vol, Fp, u - 0.07, u + 0.07, -gw / 2, gw / 2, gh - 0.12, gh, cRaya);
            caja(vol, Fp, Math.min(u, u + lado * fondo), Math.max(u, u + lado * fondo), -gw / 2 - 0.04, -gw / 2 + 0.04, gh * 0.55 - 0.06, gh * 0.55, cRaya);
            caja(vol, Fp, Math.min(u, u + lado * fondo), Math.max(u, u + lado * fondo), gw / 2 - 0.04, gw / 2 + 0.04, gh * 0.55 - 0.06, gh * 0.55, cRaya);
          };
          if (fut) for (const l of [-1, 1]) {
            const a = l * uL, b = l * (uL - 16.5 * k), g = l * (uL - 5.5 * k), pv = Math.min(vL - 1, 20.15 * k), gv = Math.min(vL - 2, 9.16 * k);
            seg([[a, -pv], [b, -pv], [b, pv], [a, pv]]); seg([[a, -gv], [g, -gv], [g, gv], [a, gv]]);
            circ(l * (uL - 11 * k), 9.15 * k, l > 0 ? Math.PI - 0.93 : -0.93, l > 0 ? Math.PI + 0.93 : 0.93);
            circ(l * (uL - 11 * k), 0.3, 0, TAU);
            porteria(l, 7.32 * Math.min(1, k * 1.1), 2.44, 1.8);
          } else if (f5) for (const l of [-1, 1]) {
            const a = l * uL, gv = Math.min(vL - 1, 5);
            circ(a, gv, l > 0 ? Math.PI / 2 : -Math.PI / 2, l > 0 ? 1.5 * Math.PI : Math.PI / 2);
            porteria(l, 3, 2, 1.0);
          } else if (L >= 20 && Wd >= 11) for (const l of [-1, 1]) {
            const a = l * uL, b = l * (uL - 5.8), kv = 2.45;
            seg([[a, -kv], [b, -kv], [b, kv], [a, kv]]); circ(b, 1.8, l > 0 ? Math.PI / 2 : -Math.PI / 2, l > 0 ? 1.5 * Math.PI : Math.PI / 2);
            const u = l * (uL + 0.4), Fp = { ...F, z0: alt(...W(F, u, 0)) };
            caja(vol, Fp, u - 0.1, u + 0.1, -0.1, 0.1, 0, 3.2, cMetal); caja(vol, Fp, u - l * 1.25 - 0.05, u - l * 1.25 + 0.05, -0.9, 0.9, 2.9, 3.95, cRaya);
            caja(vol, Fp, Math.min(u, u - l * 1.25), Math.max(u, u - l * 1.25), -0.06, 0.06, 3.1, 3.2, cMetal);
          }
        });

        // ================= 4 · caminos de grava en los parques (con su orilla) y sus faroles
        const faroles = [];
        p.caminos.forEach((cm, n) => {
          const pts = pares(cm.pts);
          cinta(sCamino, pts, cm.w, 0, 0.19, cGrava, n * 77);
          for (const sg of [-1, 1]) cinta(sCamino, pts, 0.22, sg * (cm.w / 2 + 0.06), 0.2, cBorde, n * 77 + 30);
          let acum = 9 * M;
          for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
            acum += L; if (acum >= 24 * M) { acum = 0; const nx = -(b[1] - a[1]) / (L || 1), ny = (b[0] - a[0]) / (L || 1), o = (cm.w / 2 + 0.6) * M; faroles.push([a[0] + nx * o, a[1] + ny * o]); } }
        });
        for (const [x, y] of faroles.slice(0, 120)) {
          const F = { x, y, c: 1, s: 0, z0: alt(x, y) };
          caja(vol, F, -0.12, 0.12, -0.12, 0.12, 0, 0.35, cMetal); caja(vol, F, -0.05, 0.05, -0.05, 0.05, 0.35, 3.3, cMetal);
          const q = volL.pos.length / 3;
          caja(volL, F, -0.2, 0.2, -0.2, 0.2, 3.3, 3.75, noche ? cLuz : cVidrio);
          malla.marcarLuz(volL, q, noche ? 1 : 0);
          caja(vol, F, -0.24, 0.24, -0.24, 0.24, 3.75, 3.85, cMetal);
          if (noche) charcos.push([...E(x, y, F.z0 + 0.25 * M), 5.5, 0.8]);
        }

        // ================= 5 · setos, arbustos, matas y arriates
        for (const st of p.setos) {
          const pts = pares(st.pts), hS = st.alto * M;
          if (pts.length < 2) continue;
          malla.pared(vol, pts, 0, hS, cSeto, { grosor: 0.9 * M, paso: 3 * M });
          malla.pared(vol, pts, hS, hS + 0.16 * M, cSetoT, { grosor: 0.62 * M, paso: 3 * M });
        }
        p.arbustos.slice(0, 1100).forEach(([x, y, r, k], i) => {
          const col = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.25 * hash(i + sem, 14)).multiplyScalar((k < 0 ? 0.82 : 0.74) + 0.2 * hash(i + sem, 15));
          bulto(vol, x, y, r, r * (1.0 + 0.5 * hash(i + sem, 16)), col);
        });
        for (const [x, y, r, j] of p.arriates) {
          const F = { x, y, c: 1, s: 0, z0: alt(x, y) };
          for (let i = 0; i < 14; i++) { const a0 = TAU * i / 14, a1 = TAU * (i + 1) / 14, P = (a, rr, hh) => E(x + Math.cos(a) * rr * M, y + Math.sin(a) * rr * M, F.z0 + hh * M);
            pon(vol, [P(a0, r, 0.02), P(a1, r, 0.02), P(a1, r - 0.25, 0.22), P(a0, r - 0.25, 0.22)], cBorde, [Math.cos(a0), 0.5, -Math.sin(a0)]);
            pon(vol, [P(a0, r - 0.25, 0.2), P(a1, r - 0.25, 0.2), E(x, y, F.z0 + 0.24 * M)], cTierra, [0, 1, 0]); }
          for (let i = 0; i < 9; i++) { const a = TAU * hash(i + j * 17 + sem, 18), rr = (r - 0.6) * Math.sqrt(hash(i + j * 17 + sem, 19));
            bulto(vol, x + Math.cos(a) * rr * M, y + Math.sin(a) * rr * M, 0.32, 0.55, flores[(i + j) % flores.length]); }
        }

        // ================= 6 · el cementerio: hileras de tumbas genéricas
        for (const [x, y, r, a] of p.tumbas) {
          const F = { x, y, c: Math.cos(a), s: Math.sin(a), z0: alt(x, y) }, hT = 0.28 + 0.2 * r;
          caja(vol, F, -0.45, 0.45, -1.0, 1.0, 0, hT, cTumba.clone().multiplyScalar(0.92 + 0.12 * r));
          caja(vol, F, -0.42, 0.42, 0.85, 1.0, hT, hT + 0.5 + 0.35 * r, cLapida);
        }

        // ================= 7 · el núcleo en losa (calles compartidas sin carriles marcados)
        if (p.losa.length) {
          const cs = p.losa_celda;
          p.losa.forEach(([y, a, b], n) => {
            const k = Math.max(1, Math.ceil((b - a) / (4 * M)));
            for (let q = 0; q < k; q++) {
              const xa = a + (b - a) * q / k, xb = a + (b - a) * (q + 1) / k;
              const col = cLosa.clone().multiplyScalar((0.95 + 0.08 * hash(Math.round(y * 3) * 131 + q, 6)) * luzSuelo(xa, y));
              plano(sLosa, [[xa, y, 0.36], [xb, y, 0.36], [xb, y + cs, 0.36], [xa, y + cs, 0.36]], col);
            }
          });
        }

        // ================= 8 · los aspersores (de día barren el césped)
        const asp = [];
        if (!noche) for (const [x, y, f] of p.aspersores) {
          const acc = malla.nueva();
          for (const lado of [0, Math.PI]) for (let i = 1; i <= 14; i++) {
            const u = i * 0.62, hh = 0.35 + u * 0.75 - u * u * 0.085, r = 0.07 + 0.012 * i, X = Math.cos(lado) * u * M, Z = Math.sin(lado) * u * M;
            const q = acc.pos.length / 3, cc = cAgua.clone().multiplyScalar(1.05);
            for (const [dx, dy, dz] of [[r, 0, 0], [0, r, 0], [-r, 0, 0], [0, -r, 0]]) { acc.pos.push(X + dx * M, (hh + dy) * M, Z + dz * M); acc.col.push(cc.r, cc.g, cc.b); }
            for (const [dx, dy, dz] of [[0, 0, r], [0, 0, -r]]) { acc.pos.push(X + dx * M, (hh + dy) * M, Z + dz * M); acc.col.push(cc.r, cc.g, cc.b); }
            acc.idx.push(q, q + 1, q + 4, q + 1, q + 2, q + 4, q + 2, q + 3, q + 4, q + 3, q, q + 4, q, q + 1, q + 5, q + 1, q + 2, q + 5, q + 2, q + 3, q + 5, q + 3, q, q + 5);
          }
          const mesh = malla.poner(acc, malla.material({ alfa: 0.6 }), 7);
          mesh.position.set(x, alt(x, y), -y);
          asp.push({ mesh, f });
          const F = { x, y, c: 1, s: 0, z0: alt(x, y) };
          caja(vol, F, -0.08, 0.08, -0.08, 0.08, 0, 0.35, cMetal);
        }

        // ---- las mallas
        const mZona = malla.material({ desfase: 0.5, textura: 0.85 });
        const ms = {};
        const pone = (k, acc, mat, orden) => { if (acc.pos.length) ms[k] = malla.poner(acc, mat, orden); };
        pone("cesped", sCesped, malla.material({ desfase: 0.5, textura: 0.9 }), 1);
        pone("zona", sZona, mZona, 2);
        pone("cancha", sCancha, malla.material({ desfase: 0.6, textura: 0.4 }), 2);
        pone("raya", sRaya, malla.material({ desfase: 0.8 }), 3);
        pone("camino", sCamino, malla.material({ desfase: 0.8, textura: 0.9 }), 3);
        pone("losa", sLosa, malla.material({ desfase: 2, textura: 0.5, juntas: 1.2 }), 3);
        pone("vol", vol, malla.material({}), 5);
        const mL = malla.material({ luz: true }); pone("volL", volL, mL, 6); malla.encender(mL, noche ? 1 : 0);
        for (const [X, Y, Z, rr, kk] of charcos) {
          const n = 16, q = luzA.pos.length / 3, col = cLuz.clone().multiplyScalar(0.3 * kk);
          luzA.pos.push(X, Y + 0.45 * M, Z); luzA.col.push(col.r, col.g, col.b);
          for (const [f, a] of [[0.5, 0.55], [1, 0]]) for (let i = 0; i < n; i++) { const t0 = TAU * i / n;
            luzA.pos.push(X + rr * f * Math.cos(t0) * M, Y + 0.45 * M, Z + rr * f * Math.sin(t0) * M); luzA.col.push(col.r * a, col.g * a, col.b * a); }
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; luzA.idx.push(q, q + 1 + i, q + 1 + j, q + 1 + i, q + 1 + n + i, q + 1 + n + j, q + 1 + i, q + 1 + n + j, q + 1 + j); }
        }
        if (luzA.pos.length) ms.luz = malla.poner(luzA, malla.material({ aditivo: true, desfase: 6 }), 6);
        mZona.uniforms.cTinte.value.copy(cAc);
        MAQ.SUELOOSM.piezas[p.id] = { centro: p.centro, radio: p.radio };
        return { id: p.id, mZona, asp };
      });
    },

    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kp = b ? clamp((b - 1) / 0.9, 0, 1) : 0;
        s.mZona.uniforms.uTinte.value = 0.2 * kp;
        for (const a of s.asp) a.mesh.rotation.y = a.f + 1.3 * Math.sin(0.7 * t + a.f);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
