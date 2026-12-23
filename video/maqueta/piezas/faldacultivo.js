// Pieza «faldacultivo» (ficha: faldacultivo.json; reglas: scripts/maqueta_tipos/faldacultivo.py): el MANTO de la falda de
// un volcán a escala de kilómetros (esquema), genérico y sin especie: tapa el piso del esquema con un disco de `radio_m`
// alrededor de `lugar` y deja huecos en las huellas de `evitar` (la aldea, la cumbre), que dibujan otras piezas.
// - EL SUELO: pasto y monte con manchas; el piso del bosque se oscurece donde el bosque es denso; dentro de la LÍNEA DEL
//   BOSQUE (`linea_bosque_m` desde la cumbre) solo zacate que pasa a escoria.
// - LAS PARCELAS (las coloca el .py): MILPAS con sus surcos en hileras a lo largo de la falda (algunas en rastrojo), y
//   POTREROS de pasto con árboles de lindero; RANCHOS genéricos junto a ellas (de noche, una luz en la puerta).
// - EL BOSQUE: coníferas y copas redondas genéricas que se espesan hacia la cumbre (la misma regla de densidad que el .py:
//   `grad`), nunca sobre parcelas ni caminos, nunca dentro de la línea del bosque.
// - LOS CAMINOS DE TIERRA: salen de la aldea (o del borde) y suben serpenteando; terminan antes de la línea del bosque.
// - CON VIDA (seek puro): vacas en los potreros que pastan y a ratos caminan (objeto `vaca` de la biblioteca).
// Nadie por encima de la línea del bosque: ni gente, ni vehículos, ni ranchos. Sin colores escritos; sin texto.
// PUBLICA MAQ.FALDACULTIVO = {grad, piezas[id] = {densidad(x, y) → 0–1, libre(x, y) → bool}}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // la misma cuenta que faldacultivo.py → gradiente()
  const grad = (d, linea, lejos) => (lejos <= 0 ? 0 : Math.pow(Math.max(0, Math.min(1, 1 - (d - linea) / lejos)), 0.9));
  MAQ.FALDACULTIVO = { grad, piezas: {} };

  MAQ.PIEZAS.faldacultivo = {
    orden: 5,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const liso = (a, b, x) => { const v = clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone();
      const cMonte = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 0.75 : 0.5);
      const cEscoria = tonos.asfalto.clone().lerp(tonos.linea, 0.35).lerp(tonos.muro, 0.15).multiplyScalar(oscuro ? 1.05 : dia ? 0.62 : 0.72);
      const cZacate = tonos.campo.clone().lerp(lin(COL.tierra_alta), 0.45).lerp(cEscoria, 0.15);
      const cSuelo = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.95 : 0.8);
      const cCamino = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(oscuro ? 1.15 : noche ? 1.05 : 0.95);
      const cMilpa = tonos.verde.clone().lerp(tonos.campo, 0.3).multiplyScalar(oscuro ? 1.15 : 0.85);
      const cRastrojo = tonos.campo.clone().lerp(tonos.arena, 0.55).lerp(lin(COL.tierra_alta), 0.2);
      const cPotrero = tonos.campo.clone().lerp(tonos.campo2, 0.15).lerp(tonos.arena, 0.08).multiplyScalar(oscuro ? 1.15 : 1.06);
      const cConif = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.58 : oscuro ? 1.0 : 0.72);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.4 : dia ? 0.82 : 0.92);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cMuro = tonos.muro.clone().lerp(tonos.arena, 0.3), cTecho = tonos.techo.clone().lerp(tonos.linea, 0.15);
      const cLuz = lin(COL.luces);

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
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const cono = (acc, P, r, h, seg, col, a0) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const b0 = a0 + TAU * i / seg, b1 = a0 + TAU * (i + 1) / seg, am = (b0 + b1) / 2;
          cara(acc, [[P[0] + r * Math.cos(b0), P[1], P[2] + r * Math.sin(b0)], [P[0] + r * Math.cos(b1), P[1], P[2] + r * Math.sin(b1)], T, T],
            col, [Math.cos(am), r / h, Math.sin(am)]);
        }
      };
      const tubo = (acc, A, B, r, seg, col) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          const va = [Math.cos(a0) * r, Math.sin(a0) * r], vb = [Math.cos(a1) * r, Math.sin(a1) * r];
          cara(acc, [[A[0] + va[0], A[1], A[2] + va[1]], [A[0] + vb[0], A[1], A[2] + vb[1]], [B[0] + vb[0], B[1], B[2] + vb[1]], [B[0] + va[0], B[1], B[2] + va[1]]],
            col, [Math.cos(am), 0, Math.sin(am)]);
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

      return piezas.map((p, np) => {
        const Mu = metros(1), R = p.R, cx = p.x, cy = p.y, EV = p.evitar || [], CU = p.cumbre, linea = p.linea, lejos = p.lejos;
        const bosque = clamp(+p.bosque || 0, 0, 1);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const E = (x, y, h) => [x, ctx.suelo(x, y) + h * Mu, -y];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // distancia con signo al borde del manto (positiva dentro, en unidades)
        const borde = (x, y) => {
          let s = R - Math.hypot(x - cx, y - cy);
          for (const [ex, ey, er] of EV) s = Math.min(s, Math.hypot(x - ex, y - ey) - er);
          return s;
        };
        const dcum = (x, y) => (CU ? Math.hypot(x - CU[0], y - CU[1]) : 1e9);
        const gr = (x, y) => (CU ? grad(dcum(x, y), linea, lejos) : 0.3);
        const densidad = (x, y) => {
          if (CU && dcum(x, y) < linea) return 0;
          const n = ruido(x, y, 420 * Mu, 5) * 0.7 + ruido(x, y, 120 * Mu, 6) * 0.3;
          return clamp(bosque * (0.12 + 0.88 * gr(x, y)) * (0.25 + 1.0 * n), 0, 1);
        };

        // ---- índices: parcelas y caminos (para que el bosque no los pise)
        const PA = p.parcelas || [], CA = p.caminos || [];
        let celP = 1; for (const q of PA) celP = Math.max(celP, q[2], q[3]);
        const idxP = new Map(), kP = (x, y) => Math.floor(x / celP) + "," + Math.floor(y / celP);
        PA.forEach((q, i) => { const k = kP(q[0], q[1]); if (!idxP.has(k)) idxP.set(k, []); idxP.get(k).push(i); });
        const enParcela = (x, y, m) => {
          const ix = Math.floor(x / celP), iy = Math.floor(y / celP);
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of idxP.get((ix + a) + "," + (iy + b)) || []) {
            const q = PA[i], c = Math.cos(q[4]), s = Math.sin(q[4]), dx = x - q[0], dy = y - q[1];
            if (Math.abs(dx * c + dy * s) < q[2] / 2 + m && Math.abs(-dx * s + dy * c) < q[3] / 2 + m) return true;
          }
          return false;
        };
        const celC = 90 * Mu, idxC = new Map();
        for (const c of CA) for (let j = 0; j + 3 < c.length; j += 2) {
          const k = Math.floor((c[j] + c[j + 2]) / 2 / celC) + "," + Math.floor((c[j + 1] + c[j + 3]) / 2 / celC);
          if (!idxC.has(k)) idxC.set(k, []); idxC.get(k).push([c[j], c[j + 1], c[j + 2], c[j + 3]]);
        }
        const cercaCamino = (x, y, r) => {
          const ix = Math.floor(x / celC), iy = Math.floor(y / celC);
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [ax, ay, bx, by] of idxC.get((ix + a) + "," + (iy + b)) || []) {
            const dx = bx - ax, dy = by - ay, h = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1);
            if (Math.hypot(x - ax - dx * h, y - ay - dy * h) < r) return true;
          }
          return false;
        };

        // ================= el suelo: un disco con huecos (lo de fuera se hunde bajo el piso del mundo)
        const NG = 84, Pg = [], Cg = [];
        for (let i = 0; i <= NG; i++) {
          const fila = [], filc = [];
          for (let j = 0; j <= NG; j++) {
            const x = cx - R + 2 * R * j / NG, y = cy - R + 2 * R * i / NG, sm = borde(x, y) / Mu;
            fila.push(E(x, y, Math.max(-8, Math.min(0.9, 0.08 * sm))));
            const n1 = ruido(x, y, 260 * Mu, 11), n2 = ruido(x, y, 70 * Mu, 12), d = dcum(x, y);
            let c;
            if (CU && d < linea) c = cZacate.clone().lerp(cEscoria, 1 - liso(linea * 0.6, linea * 0.95, d)).lerp(cEscoria, 0.2 * n1);
            else {
              c = cPasto.clone().lerp(cPasto2, 0.25 + 0.4 * n1).lerp(cSuelo, 0.12 * n2);
              c.lerp(cMonte, clamp(densidad(x, y) * 1.8, 0, 0.92));
              if (CU) c.lerp(cZacate, 1 - liso(linea, linea + 140 * Mu, d));
            }
            filc.push(c.multiplyScalar(0.9 + 0.14 * n2));
          }
          Pg.push(fila); Cg.push(filc);
        }
        const tierra = malla.nueva(); lamina(tierra, Pg, Cg);

        // ================= las parcelas: milpa con surcos (lomos sembrados) · potrero de pasto
        const parc = malla.nueva(), lindero = [];
        for (const q of PA) {
          const [x, y, la, lb, g, tipo, tono] = q, ax = Math.cos(g), ay = Math.sin(g), bx = -ay, by = ax;
          const P = (su, sv, h) => E(x + ax * su + bx * sv, y + ay * su + by * sv, h);
          if (tipo === 0) {
            const seca = tono > 0.78, cS = cSuelo.clone().multiplyScalar(0.92 + 0.15 * tono);
            cara(parc, [P(-la / 2, -lb / 2, 1.1), P(la / 2, -lb / 2, 1.1), P(la / 2, lb / 2, 1.1), P(-la / 2, lb / 2, 1.1)], cS);
            const ns = clamp(Math.round(lb / (11 * Mu)), 6, 16), w = lb / ns;
            const cM = (seca ? cRastrojo : cMilpa).clone().multiplyScalar(0.88 + 0.22 * hz(Math.round(x), 3));
            const hM = seca ? 1.0 : 2.2;
            for (let j = 0; j < ns; j++) {
              const v0 = -lb / 2 + (j + 0.18) * w, v1 = -lb / 2 + (j + 0.78) * w, u0 = -la / 2 * 0.95, u1 = la / 2 * 0.95;
              const ct = cM.clone().multiplyScalar(0.94 + 0.12 * hz(j, Math.round(y)));
              cara(parc, [P(u0, v0, 1.1 + hM), P(u1, v0, 1.1 + hM), P(u1, v1, 1.1 + hM), P(u0, v1, 1.1 + hM)], ct);
              cara(parc, [P(u0, v0, 1.1), P(u1, v0, 1.1), P(u1, v0, 1.1 + hM), P(u0, v0, 1.1 + hM)], ct.clone().multiplyScalar(0.85), [-bx, 0, by]);
              cara(parc, [P(u0, v1, 1.1), P(u1, v1, 1.1), P(u1, v1, 1.1 + hM), P(u0, v1, 1.1 + hM)], ct.clone().multiplyScalar(0.85), [bx, 0, -by]);
            }
            if (tono < 0.35) for (let u = -la / 2; u <= la / 2; u += 26 * Mu) lindero.push([x + ax * u + bx * (lb / 2 + 4 * Mu), y + ay * u + by * (lb / 2 + 4 * Mu)]);
          } else {
            const Pp = [], Cp = [];
            for (let i = 0; i <= 3; i++) { const fila = [], filc = [];
              for (let j = 0; j <= 3; j++) { const su = -la / 2 + la * j / 3, sv = -lb / 2 + lb * i / 3, pt = P(su, sv, 1.05);
                fila.push(pt); filc.push(cPotrero.clone().lerp(cPasto2, 0.3 * hz(i * 7 + j, Math.round(x))).multiplyScalar(0.94 + 0.1 * tono)); }
              Pp.push(fila); Cp.push(filc); }
            lamina(parc, Pp, Cp);
            for (let u = -la / 2; u <= la / 2; u += 20 * Mu) lindero.push([x + ax * u - bx * (lb / 2 + 4 * Mu), y + ay * u - by * (lb / 2 + 4 * Mu)]);
            if (tono > 0.5) for (let v = -lb / 2; v <= lb / 2; v += 24 * Mu) lindero.push([x - ax * (la / 2 + 4 * Mu) + bx * v, y - ay * (la / 2 + 4 * Mu) + by * v]);
            lindero.push([x + ax * la * 0.15, y + ay * la * 0.15]);   // el árbol de sombra del potrero
          }
        }

        // ================= los caminos de tierra: cintas sobre el suelo
        const cam = malla.nueva(), AN = 4.5 * Mu;
        CA.forEach((c, ic) => {
          const n = c.length / 2, P = [[], []], C = [[], []];
          for (let j = 0; j < n; j++) {
            const a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1);
            let dx = c[2 * b] - c[2 * a], dy = c[2 * b + 1] - c[2 * a + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
            const x = c[2 * j], y = c[2 * j + 1], w = AN * (ic >= 3 ? 0.8 : 1);
            P[0].push(E(x - dy * w, y + dx * w, 1.4)); P[1].push(E(x + dy * w, y - dx * w, 1.4));
            const t = cCamino.clone().multiplyScalar(0.92 + 0.12 * hz(j, ic + 40));
            C[0].push(t); C[1].push(t);
          }
          if (n >= 2) lamina(cam, P, C);
        });

        // ================= el bosque: coníferas y copas genéricas que se espesan hacia la cumbre
        const veg = malla.nueva(), sK = 1.5 * clamp(R / Mu / 3000, 0.85, 1.4);
        const conifera = (x, y, al, k) => {
          const P = E(x, y, 0.6), c = cConif.clone().multiplyScalar(0.86 + 0.24 * hz(k, 20));
          cono(veg, [P[0], P[1], P[2]], al * 0.28 * Mu, al * 0.62 * Mu, 5, c, hz(k, 21) * TAU);
          cono(veg, [P[0], P[1] + al * 0.38 * Mu, P[2]], al * 0.2 * Mu, al * 0.62 * Mu, 5, c.clone().multiplyScalar(1.06), hz(k, 22) * TAU);
        };
        const copa = (x, y, al, k) => {
          const P = E(x, y, 0.4);
          tubo(veg, [P[0], P[1], P[2]], [P[0], P[1] + al * 0.55 * Mu, P[2]], 0.05 * al * Mu, 3, cTronco);
          gema(veg, [P[0], P[1] + al * 0.68 * Mu, P[2]], al * 0.38 * Mu, al * 0.3 * Mu, al * 0.36 * Mu, TAU * hz(k, 30), cCopa.clone().multiplyScalar(0.82 + 0.28 * hz(k, 31)));
        };
        // en matas: cada semilla aceptada (más donde el bosque es denso) suelta un grupo de árboles alrededor
        const NT = Math.round(2100 * bosque);
        let nArb = 0;
        for (let k = 0; k < NT * 6 && nArb < NT; k++) {
          const rr = R * Math.sqrt(hz(k, 1)), th = TAU * hz(k, 2), x0 = cx + rr * Math.cos(th), y0 = cy + rr * Math.sin(th);
          const d0 = densidad(x0, y0);
          if (hz(k, 3) > d0 * 1.3) continue;
          const nm = 2 + Math.floor(4 * d0 * hz(k, 6)), g = gr(x0, y0);
          for (let m = 0; m < nm && nArb < NT; m++) {
            const a = TAU * hz(k * 7 + m, 7), q = (8 + 30 * hz(k * 7 + m, 8)) * Mu * sK, x = x0 + q * Math.cos(a), y = y0 + q * Math.sin(a);
            if (borde(x, y) < 12 * Mu || (CU && dcum(x, y) < linea) || enParcela(x, y, 5 * Mu) || cercaCamino(x, y, 11 * Mu)) continue;
            const al = (15 + 12 * hz(k * 7 + m, 4)) * sK * (0.9 + 0.25 * g);
            if (hz(k * 7 + m, 5) < 0.5 + 0.3 * g) conifera(x, y, al, k * 7 + m); else copa(x, y, al * 0.9, k * 7 + m);
            nArb++;
          }
        }
        let nLin = 0;
        for (let i = 0; i < lindero.length && nLin < 320; i++) {
          const [x, y] = lindero[i];
          if (borde(x, y) < 8 * Mu || cercaCamino(x, y, 9 * Mu) || (CU && dcum(x, y) < linea + 60 * Mu)) continue;
          const al = (11 + 8 * hz(i, 60)) * sK;
          if (hz(i, 61) < 0.35) conifera(x, y, al, i + 50000); else copa(x, y, al, i + 50000);
          nLin++;
        }

        // ================= los ranchos (genéricos: paredes, techo de dos aguas); de noche, la luz de la puerta
        const casas = malla.nueva(), luzAcc = malla.nueva();
        (p.ranchos || []).forEach(([x, y, g], i) => {
          const la = (7 + 2 * hz(i, 70)) * Mu, lb = (5 + 1.5 * hz(i, 71)) * Mu, hp = 2.8, hc = 4.4;
          const ax = Math.cos(g), ay = Math.sin(g), bx = -ay, by = ax;
          const P = (su, sv, h) => { const X = x + ax * su + bx * sv, Y = y + ay * su + by * sv; return [X, ctx.suelo(x, y) + h * Mu, -Y]; };
          const cm = cMuro.clone().multiplyScalar(0.9 + 0.15 * hz(i, 72)), ct = cTecho.clone().multiplyScalar(0.85 + 0.2 * hz(i, 73));
          const A = la / 2, B = lb / 2;
          cara(casas, [P(-A, -B, 0), P(A, -B, 0), P(A, -B, hp), P(-A, -B, hp)], cm, [-bx, 0, by]);
          cara(casas, [P(-A, B, 0), P(A, B, 0), P(A, B, hp), P(-A, B, hp)], cm, [bx, 0, -by]);
          cara(casas, [P(-A, -B, 0), P(-A, B, 0), P(-A, B, hp), P(-A, -B, hp)], cm, [-ax, 0, ay]);
          cara(casas, [P(A, -B, 0), P(A, B, 0), P(A, B, hp), P(A, -B, hp)], cm, [ax, 0, -ay]);
          cara(casas, [P(-A, -B, hp), P(A, -B, hp), P(A, 0, hc), P(-A, 0, hc)], cm, [-ax, 0, ay]);
          cara(casas, [P(-A - 0.5, -B - 0.6, hp - 0.3), P(A + 0.5, -B - 0.6, hp - 0.3), P(A + 0.5, 0, hc), P(-A - 0.5, 0, hc)], ct);
          cara(casas, [P(-A - 0.5, B + 0.6, hp - 0.3), P(A + 0.5, B + 0.6, hp - 0.3), P(A + 0.5, 0, hc), P(-A - 0.5, 0, hc)], ct);
          cara(casas, [P(-A, -B, hp), P(-A, B, hp), P(-A, 0, hc), P(-A, 0, hc)], cm, [-ax, 0, ay]);
          cara(casas, [P(A, -B, hp), P(A, B, hp), P(A, 0, hc), P(A, 0, hc)], cm, [ax, 0, -ay]);
          // la puerta (de día oscura; de noche encendida, con un foco a su lado)
          const cP = noche ? cLuz.clone() : tonos.linea.clone().multiplyScalar(0.6), acc = noche ? luzAcc : casas;
          cara(acc, [P(-0.6 * Mu, -B - 0.08, 0), P(0.6 * Mu, -B - 0.08, 0), P(0.6 * Mu, -B - 0.08, 2), P(-0.6 * Mu, -B - 0.08, 2)], cP, [-bx, 0, by]);
          if (noche) gema(luzAcc, P(1.2 * Mu, -B - 0.4, 2.4), 0.9 * Mu, 0.9 * Mu, 0.9 * Mu, 0, cLuz);
        });

        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = malla.material(op); mats.push(m); malla.poner(acc, m, orden); return m; };
        poner(tierra, { desfase: 1 }, 2);
        poner(parc, { desfase: 2 }, 2);
        poner(cam, { desfase: 3 }, 2);
        poner(veg, {}, 3);
        poner(casas, {}, 3);
        if (luzAcc.idx.length) { malla.marcarLuz(luzAcc, 0, 1); const m = malla.material({ luz: true, desfase: 1 }); mats.push(m); malla.poner(luzAcc, m, 4); }

        // ================= las vacas: pastan y a ratos caminan un trecho (seek puro: el trecho recorrido es función de t)
        const VA = (p.vacas || []).map((v, i) => ({ x: v[0], y: v[1], r: Math.max(4 * Mu, v[2]), a0: TAU * hz(i, 80), per: 16 + 10 * hz(i, 81),
          off: hz(i, 82), dur: 3 + 3 * hz(i, 83), dir: hz(i, 84) < 0.5 ? 1 : -1, vel: 0.7 }));
        const andando = (c, t) => { const f = ((t / c.per + c.off) % 1 + 1) % 1, w = c.dur / c.per; return f < w; };
        const trecho = (c, t) => {   // metros recorridos hasta t: ciclos completos + lo de este ciclo
          const u = t / c.per + c.off, n = Math.floor(u), f = u - n, w = c.dur / c.per;
          return c.vel * c.per * (n * w + Math.min(f, w));
        };
        const fl = VA.length && MAQ.OBJETOS.vaca ? ctx.flota("vaca", VA.length, { tamano: 1.5, lev: 0, orden: 4, semilla: p.semilla % 991,
          pose: (i, t) => (andando(VA[i], t) ? "caminar" : "comer") }) : null;

        MAQ.FALDACULTIVO.piezas[p.id] = { densidad, libre: (x, y) => borde(x, y) > 0 && !(CU && dcum(x, y) < linea) };
        return { id: p.id, VA, fl, trecho, andando, Mu, mats };
      });
    },
    en(t, lista, ctx) {
      for (const s of lista) {
        if (!s.fl) continue;
        s.VA.forEach((c, i) => {
          const a = c.a0 + c.dir * s.trecho(c, t) * s.Mu / c.r, x = c.x + c.r * Math.cos(a), y = c.y + c.r * Math.sin(a);
          const dx = -Math.sin(a) * c.dir, dy = Math.cos(a) * c.dir;
          s.fl.poner(i, x, y, dx, dy, 1, 0, s.andando(c, t) ? c.vel : 0);
        });
        s.fl.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
