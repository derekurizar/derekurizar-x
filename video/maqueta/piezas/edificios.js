// Pieza «edificios» (ficha: edificios.json): cada edificio extruido con su altura real (m) desde el suelo, en una sola
// malla: muros y techo con la luz del estilo horneada en el color (sin luces en la escena: el cuadro es puro), un tono
// por edificio (más claro el techo cuanto más alto) y, en los estilos de línea (contorno, plano), sus aristas en línea.
// `destacado` (el edificio de `destacar`) va en el acento todo el video; «resaltar» con `elemento` enciende UNO en el
// acento mientras dura (ctx.cuadro.elementos[id] = [{i, k}]); «resaltar» la pieza entera la aclara.
// `fachadas` (por defecto): un edificio de ≥ 7 m o de ≥ 400 m² de planta lleva fachada en vez de prisma liso: una fila de
// ventanas por piso (cada 3.2 m) en cada muro de ≥ 4 m, un antepecho y un parapeto de 0.9 m alrededor del techo. De noche,
// parte de las filas se encienden (fijo por edificio y piso: hash). Ventanas y parapeto son del edificio: «resaltar» los pinta.
// `quitar` (m331, lo aplica edificios.py): zonas (lugar + radio_m o polígono) de las que se sacan los edificios.
// EL OFICIO (2026-12-04; `p.ofi`, lo arma edificios.py y solo viaja con `vestido` vernaculo|mixto, `tono_variado` o
// `equipos_techo`: sin ellos la pieza es la de siempre). Sobre la MISMA huella de OSM: en el núcleo, muros blanco lechoso
// con zócalo y cornisa, ventanas sueltas con marco y dintel, puertas, portales (columnas, viga y tejadillo) en los lados que
// dan a una vía peatonal, torres y cupulines; techos de teja a dos o cuatro aguas (las aguas salen de la caja orientada de
// la huella: el techo es el mínimo de unos planos, cada agua se recorta de la huella y los muros suben hasta el techo).
// Afuera: tono por edificio, teja en los chicos y, en los grandes, techo plano de concreto con parapeto, tanques y equipos.
(function (MAQ) {
  MAQ.PIEZAS.edificios = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL } = ctx;
      const noche = !!ES.noche, cLuz = lin(COL.luces || COL.luz), cVidrio = tonos.asfalto.clone().lerp(lin(COL.mar), 0.3).multiplyScalar(0.85);
      // el oficio: los colores, todos del estilo (ninguno escrito)
      const oscuro = ES.modo === 1 || ES.modo === 4;
      const cBlanco = oscuro ? tonos.muro.clone().lerp(lin(COL.costa), ES.modo === 1 ? 0.22 : 0.04) : lin(COL.secundario).lerp(lin(COL.costa), 0.6);
      const cCrema = cBlanco.clone().lerp(lin(COL.tierra_alta), 0.22);
      const cPiedra = cBlanco.clone().lerp(lin(COL.tierra_alta), 0.55).multiplyScalar(0.86);
      const cTeja = ES.modo === 4 ? tonos.techo.clone() : ES.dia ? tonos.techo.clone().lerp(lin(COL.mal || COL.tierra_media), 0.25)
        : lin(COL.mal || COL.tierra_media).lerp(tonos.techo, 0.55);
      const cMadera = lin(COL.tierra_media).multiplyScalar(oscuro ? 0.7 : 0.55), cHueco = tonos.asfalto.clone().lerp(lin(COL.linea), 0.5).multiplyScalar(0.7);
      const MUROS = [lin(COL.tierra_alta), tonos.arena, lin(COL.costa), tonos.pavimento, cCrema, lin(COL.tierra_alta).lerp(lin(COL.mal || COL.tierra_media), 0.25)];
      const PLANOS = [tonos.pavimento.clone(), tonos.asfalto.clone().lerp(lin(COL.costa), 0.55), lin(COL.costa).lerp(lin(COL.linea), 0.12), lin(COL.tierra_alta).lerp(lin(COL.costa), 0.5), tonos.asfalto.clone().lerp(tonos.pavimento, 0.6)];
      const cTanque = lin(COL.linea).lerp(tonos.asfalto, 0.4), cEquipo = tonos.pavimento.clone().lerp(lin(COL.costa), 0.4);
      const PEND = 0.5;                                                  // las aguas: ≈ 27°
      return piezas.map((p, np) => {
        const acc = malla.nueva(), rangos = [], aristas = [], luz = [], c = new THREE.Color(), hmax = Math.max(12, ...p.edificios.map((e) => e[0]));
        const ofi = p.ofi || null;
        // ---- las ayudas del oficio: P = [x, y, z] con z arriba (el plano de la escena: y al norte)
        const V = (x, y, z, col, sh) => { acc.pos.push(x, z, -y); acc.col.push(col.r * sh, col.g * sh, col.b * sh); luz.push(sh); };
        const Q = (P, col, sh) => { const q = acc.pos.length / 3; for (const v of P) V(v[0], v[1], v[2], col, sh); acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
        const Qn = (P, col) => {                                         // un cuadrilátero sombreado por su normal
          const ax = P[1][0] - P[0][0], ay = P[1][1] - P[0][1], az = P[1][2] - P[0][2], bx = P[3][0] - P[0][0], by = P[3][1] - P[0][1], bz = P[3][2] - P[0][2];
          let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const L = Math.hypot(nx, ny, nz) || 1;
          if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
          Q(P, col, sombra(nx / L, nz / L, -ny / L));
        };
        // una caja de `la` (a lo largo de u) por `an`, de z0 a z1, centrada en (x, y)
        const caja = (x, y, ux, uy, la, an, z0, z1, col, colTapa) => {
          const vx = -uy, vy = ux, l = la / 2, w = an / 2, P = (s, t, z) => [x + ux * s + vx * t, y + uy * s + vy * t, z];
          Q([P(l, -w, z0), P(l, w, z0), P(l, w, z1), P(l, -w, z1)], col, sombra(ux, 0, -uy));
          Q([P(-l, w, z0), P(-l, -w, z0), P(-l, -w, z1), P(-l, w, z1)], col, sombra(-ux, 0, uy));
          Q([P(l, w, z0), P(-l, w, z0), P(-l, w, z1), P(l, w, z1)], col, sombra(vx, 0, -vy));
          Q([P(-l, -w, z0), P(l, -w, z0), P(l, -w, z1), P(-l, -w, z1)], col, sombra(-vx, 0, vy));
          Q([P(-l, -w, z1), P(l, -w, z1), P(l, w, z1), P(-l, w, z1)], colTapa || col, sombra(0, 1, 0));
        };
        const cilindro = (x, y, r, z0, z1, col, seg = 12, tapa = null) => {
          const st = sombra(0, 1, 0);
          for (let k = 0; k < seg; k++) {
            const a0 = 2 * Math.PI * k / seg, a1 = 2 * Math.PI * (k + 1) / seg, am = (a0 + a1) / 2;
            Q([[x + r * Math.cos(a0), y + r * Math.sin(a0), z0], [x + r * Math.cos(a1), y + r * Math.sin(a1), z0], [x + r * Math.cos(a1), y + r * Math.sin(a1), z1], [x + r * Math.cos(a0), y + r * Math.sin(a0), z1]],
              col, sombra(Math.cos(am), 0, -Math.sin(am)));
          }
          if (tapa) { const c0 = acc.pos.length / 3; V(x, y, z1, tapa, st); for (let k = 0; k <= seg; k++) { const a = 2 * Math.PI * k / seg; V(x + r * Math.cos(a), y + r * Math.sin(a), z1, tapa, st); }
            for (let k = 0; k < seg; k++) acc.idx.push(c0, c0 + 1 + k, c0 + 2 + k); }
        };
        const cupula = (x, y, r, z0, col, seg = 12, anillos = 4) => {     // media esfera (un cupulín)
          for (let a = 0; a < anillos; a++) {
            const f0 = (Math.PI / 2) * a / anillos, f1 = (Math.PI / 2) * (a + 1) / anillos;
            for (let k = 0; k < seg; k++) {
              const t0 = 2 * Math.PI * k / seg, t1 = 2 * Math.PI * (k + 1) / seg, tm = (t0 + t1) / 2, fm = (f0 + f1) / 2;
              const P = (f, t) => [x + r * Math.cos(f) * Math.cos(t), y + r * Math.cos(f) * Math.sin(t), z0 + r * Math.sin(f)];
              Q([P(f0, t0), P(f0, t1), P(f1, t1), P(f1, t0)], col, sombra(Math.cos(fm) * Math.cos(tm), Math.sin(fm), -Math.cos(fm) * Math.sin(tm)));
            }
          }
        };
        // el techo de teja: z = top + PEND · max(0, min de los planos f = a·u + b·v + c) sobre la caja orientada
        const planos = (O, tope) => { const [, , , , L, W] = O.ob, C = tope / PEND;
          return O.r === 1 ? [[0, -1, W], [0, 1, W], [0, 0, C]] : [[0, -1, W], [0, 1, W], [-1, 0, L], [1, 0, L], [0, 0, C]]; };
        const uv = (O, x, y) => { const [cx, cy, ux, uy] = O.ob, dx = x - cx, dy = y - cy; return [dx * ux + dy * uy, -dx * uy + dy * ux]; };
        const fmin = (F, u, v) => { let m = Infinity; for (const f of F) m = Math.min(m, f[0] * u + f[1] * v + f[2]); return Math.max(0, m); };
        const recortar = (P, A, B, C0) => { const out = [];
          for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], da = A * a[0] + B * a[1] + C0, db = A * b[0] + B * b[1] + C0;
            if (da <= 1e-9) out.push(a);
            if ((da < -1e-9 && db > 1e-9) || (da > 1e-9 && db < -1e-9)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
          return out; };

        // los tanques, equipos y casetas de un techo plano (a la altura z)
        const equipos = (O, z, i) => { for (const [x, y, k, g] of O.e || []) {
          const ux = Math.cos(g), uy = Math.sin(g);
          if (k === 0) { const r = 0.9 + 0.35 * hash(i, 71 + x), hz = 1.6 + 0.6 * hash(i, 72 + y);
            caja(x, y, ux, uy, 2 * r + 0.4, 2 * r + 0.4, z, z + 0.35, cEquipo.clone().multiplyScalar(0.8));
            cilindro(x, y, r, z + 0.35, z + 0.35 + hz, cTanque, 12, cTanque.clone().multiplyScalar(1.15)); }
          else if (k === 1) { caja(x, y, ux, uy, 2.2, 1.4, z, z + 1.1, cEquipo); caja(x + ux * 0.4, y + uy * 0.4, ux, uy, 0.9, 0.9, z + 1.1, z + 1.25, cTanque); }
          else { caja(x, y, ux, uy, 4.0, 3.2, z, z + 2.7, tonos.muro.clone().multiplyScalar(0.95), PLANOS[1]); caja(x + ux * 2.1, y + uy * 2.1, ux, uy, 0.25, 1.1, z, z + 2.2, cMadera); }
        } };
        // UN EDIFICIO CON OFICIO (techo de teja): muros que suben hasta el techo, zócalo, cornisa, ventanas, puertas, portales, torre
        const vestir = (i, h, pts, base, top, O, pie = base) => {
          const nuc = !!O.n, F = planos(O, nuc ? 3.2 : 2.4), [cx0, cy0, oux, ouy] = O.ob;
          const zt = (x, y) => { const [u, v] = uv(O, x, y); return top + PEND * fmin(F, u, v); };
          const tv = O.tv || [0, 0];
          let muro = nuc ? cBlanco.clone().lerp(cCrema, 0.55 * hash(i, 51)).multiplyScalar(0.95 + 0.07 * hash(i, 52))
            : tonos.muro.clone().lerp(MUROS[Math.floor(tv[0] * MUROS.length) % MUROS.length], 0.65 * tv[1] * (0.4 + 0.6 * hash(i, 54))).multiplyScalar(0.93 + 0.12 * hash(i, 55));
          let teja = cTeja.clone().lerp(lin(COL.tierra_media), 0.3 * hash(i, 56)).multiplyScalar(0.88 + 0.18 * hash(i, 57));
          if (i === p.destacado) { muro = tonos.acento.clone().multiplyScalar(0.75); teja = tonos.acento.clone(); }
          const terraza = PLANOS[1].clone().lerp(cBlanco, 0.35).multiplyScalar(0.95 + 0.06 * hash(i, 60));
          const marco = nuc ? cPiedra : muro.clone().multiplyScalar(0.82), sombraMuro = muro.clone().multiplyScalar(0.6);
          const portal = new Set(O.p || []), pisos = Math.max(1, Math.floor((h - 0.6) / 3.2)), HP = 3.6;
          for (let k = 0; k < pts.length; k++) {
            const a = pts[k], b = pts[(k + 1) % pts.length], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
            const ux = dx / L, uy = dy / L, nx = uy, ny = -ux, s = sombra(nx, 0, -ny);
            // el muro: partido donde el techo cambia de agua, sube hasta él
            const fa = (f, q) => f[0] * uv(O, q.x, q.y)[0] + f[1] * uv(O, q.x, q.y)[1] + f[2];
            const ts = [0, 1];
            for (let m = 0; m < F.length; m++) for (let n = m + 1; n < F.length; n++) {
              const d0 = fa(F[m], a) - fa(F[n], a), d1 = fa(F[m], b) - fa(F[n], b);
              if ((d0 < 0 && d1 > 0) || (d0 > 0 && d1 < 0)) ts.push(d0 / (d0 - d1));
            }
            ts.sort((x, y) => x - y);
            for (let m = 0; m + 1 < ts.length; m++) {
              const x0 = a.x + dx * ts[m], y0 = a.y + dy * ts[m], x1 = a.x + dx * ts[m + 1], y1 = a.y + dy * ts[m + 1];
              if (ts[m + 1] - ts[m] < 1e-6) continue;
              const q = acc.pos.length / 3;
              V(x0, y0, pie, muro, s); V(x1, y1, pie, muro, s); V(x1, y1, zt(x1, y1), muro, s); V(x0, y0, zt(x0, y0), muro, s);
              acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
            // sobre la cara del muro: u a lo largo, z arriba, `o` cm afuera
            const cara = (u0, u1, z0, z1, col, sh, o = 0.08) => Q([[a.x + ux * u0 + nx * o, a.y + uy * u0 + ny * o, z0], [a.x + ux * u1 + nx * o, a.y + uy * u1 + ny * o, z0],
              [a.x + ux * u1 + nx * o, a.y + uy * u1 + ny * o, z1], [a.x + ux * u0 + nx * o, a.y + uy * u0 + ny * o, z1]], col, sh);
            const z00 = base + 0.5;
            cara(0, L, pie, z00 + 0.55, nuc ? cPiedra : muro.clone().multiplyScalar(0.8), s, 0.05);           // el zócalo
            cara(0, L, top - 0.32, top, sombraMuro, s, 0.05);                                                  // la sombra del alero
            if (ES.modo === 2 || ES.modo === 4) aristas.push(a.x, base, -a.y, a.x, top, -a.y, a.x, top, -a.y, b.x, top, -b.y);
            if (L < 2.6) continue;
            const esP = nuc && portal.has(k);
            // los vanos: una ventana cada ≈ 3 m (afuera del núcleo cada 3.6), sueltas
            const paso = nuc ? 3.0 : 3.6, nv = Math.max(1, Math.floor((L - 0.8) / paso)), pw = L / nv;
            const puerta = L >= 5 ? Math.floor(hash(i * 13 + k, 61) * nv) : -1;
            for (let f = 0; f < pisos; f++) {
              const tienda = esP && f === 0, wv = tienda ? 2.1 : nuc ? 1.05 : 1.0, hv = tienda ? 2.4 : 1.45;
              const zc = tienda ? z00 + 1.45 : z00 + 1.0 + f * 3.2 + hv / 2;
              if (zc + hv / 2 > top - 0.4) break;
              for (let w = 0; w < nv; w++) {
                const uc = (w + 0.5) * pw;
                if (f === 0 && (w === puerta || (esP && w % 2 === 1))) {                                      // la puerta
                  const pwid = esP ? 1.6 : 1.25, ph = esP ? 2.8 : 2.4;
                  if (nuc) cara(uc - pwid / 2 - 0.18, uc + pwid / 2 + 0.18, z00 - 0.05, z00 + ph + 0.2, marco, s, 0.1);
                  cara(uc - pwid / 2, uc + pwid / 2, z00 - 0.05, z00 + ph, cMadera, s, 0.13);
                  continue;
                }
                const on = noche && hash(i * 31 + f * 7 + w, 41 + k) > (tienda ? 0.25 : 0.5);
                const cv = on ? cLuz.clone().multiplyScalar(0.75 + 0.25 * hash(i, 43 + f)) : cVidrio.clone().multiplyScalar(0.85 + 0.2 * hash(i * 3 + w, 44 + f));
                if (nuc) cara(uc - wv / 2 - 0.16, uc + wv / 2 + 0.16, zc - hv / 2 - 0.22, zc + hv / 2 + 0.16, marco, s, 0.1);   // el marco y el alféizar
                const v0 = acc.pos.length / 3;
                cara(uc - wv / 2, uc + wv / 2, zc - hv / 2, zc + hv / 2, cv, on ? 1 : s, 0.13);
                if (on) malla.marcarLuz(acc, v0, 1);
                if (!on && nuc) cara(uc - wv / 2, uc + wv / 2, zc + hv / 2 - 0.22, zc + hv / 2, cHueco, s, 0.14);   // la sombra del dintel
              }
            }
            // el portal: columnas a 2.6 m del muro, su viga y un tejadillo de teja; el muro de atrás en sombra
            if (esP && L >= 5) {
              const D = 2.6, nb = Math.max(1, Math.round((L - 0.6) / 3.2)), bw = (L - 0.6) / nb;
              cara(0.2, L - 0.2, z00 - 0.05, base + HP, sombraMuro, s, 0.06);
              for (let cI = 0; cI <= nb; cI++) {
                const uc = 0.3 + cI * bw, x = a.x + ux * uc + nx * D, y = a.y + uy * uc + ny * D;
                caja(x, y, ux, uy, 0.62, 0.62, pie, z00 + 0.35, cPiedra);                                     // el basamento
                caja(x, y, ux, uy, 0.46, 0.46, z00 + 0.35, base + HP - 0.25, cBlanco);                         // el fuste
                caja(x, y, ux, uy, 0.64, 0.64, base + HP - 0.25, base + HP, cPiedra);                          // el capitel
              }
              const mx = a.x + ux * L / 2 + nx * D, my = a.y + uy * L / 2 + ny * D;
              caja(mx, my, ux, uy, L - 0.3, 0.55, base + HP, base + HP + 0.55, muro.clone().multiplyScalar(0.97));   // la viga
              const P = (u, d, z) => [a.x + ux * u + nx * d, a.y + uy * u + ny * d, z];
              Qn([P(0.15, 0, base + HP + 1.25), P(L - 0.15, 0, base + HP + 1.25), P(L - 0.15, D + 0.45, base + HP + 0.6), P(0.15, D + 0.45, base + HP + 0.6)], teja);
              Q([P(0.15, 0, base + HP), P(L - 0.15, 0, base + HP), P(L - 0.15, D, base + HP), P(0.15, D, base + HP)], sombraMuro, 0.7);   // el cielo raso
              if (noche) for (let cI = 0; cI < nb; cI++) { const uc = 0.3 + (cI + 0.5) * bw, v0 = acc.pos.length / 3;
                Q([P(uc - 0.22, D * 0.45, base + HP - 0.02), P(uc + 0.22, D * 0.45, base + HP - 0.02), P(uc + 0.22, D * 0.55, base + HP - 0.02), P(uc - 0.22, D * 0.55, base + HP - 0.02)], cLuz, 1);
                malla.marcarLuz(acc, v0, 1); }
            }
          }
          // el techo: cada agua, recortada de la huella, en su plano
          const Puv = pts.map((q) => uv(O, q.x, q.y));
          for (let j = 0; j < F.length; j++) {
            let R = Puv;
            for (let m = 0; m < F.length && R.length >= 3; m++) if (m !== j) R = recortar(R, F[j][0] - F[m][0], F[j][1] - F[m][1], F[j][2] - F[m][2]);
            R = R.filter((q, k) => { const n = R[(k + 1) % R.length]; return Math.hypot(q[0] - n[0], q[1] - n[1]) > 1e-4; });
            if (R.length < 3) continue;
            const W2 = R.map((q) => new THREE.Vector2(cx0 + q[0] * oux - q[1] * ouy, cy0 + q[0] * ouy + q[1] * oux));
            let ar = 0; for (let k = 0; k < W2.length; k++) { const A = W2[k], B = W2[(k + 1) % W2.length]; ar += A.x * B.y - B.x * A.y; }
            if (Math.abs(ar) < 0.02) continue;
            if (ar < 0) W2.reverse();
            const [fa, fb] = F[j], gx = PEND * (fa * oux - fb * ouy), gy = PEND * (fa * ouy + fb * oux), gl = Math.hypot(gx, gy, 1);
            const st = sombra(-gx / gl, 1 / gl, gy / gl), tj = F[j][0] === 0 && F[j][1] === 0 ? terraza : teja;   // lo que la teja no alcanza a cubrir (una planta grande): azotea de concreto
            const q0 = acc.pos.length / 3;
            for (const q of W2) V(q.x, q.y, zt(q.x, q.y) + 0.04, tj, st);
            let tris = []; try { tris = THREE.ShapeUtils.triangulateShape(W2, []); } catch (err) { tris = []; }
            for (const tr of tris) acc.idx.push(q0 + tr[0], q0 + tr[1], q0 + tr[2]);
          }
          // la torre o el cupulín, sobre el techo
          if (O.t) {
            const [x, y, kind, lado, sale] = O.t, z0 = top - 0.3, zr = zt(x, y), z1 = zr + sale;
            if (kind === 0) {
              caja(x, y, oux, ouy, lado, lado, z0, z1, muro.clone().lerp(cBlanco, 0.5));
              caja(x, y, oux, ouy, lado + 0.4, lado + 0.4, z1 - 0.35, z1, marco);                              // la cornisa
              for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {                                     // los vanos del campanario
                const ex = oux * sx - ouy * sy, ey = ouy * sx + oux * sy, tx = -ey, ty = ex, d = lado / 2 + 0.03, hw = lado * 0.17;
                Q([[x + ex * d - tx * hw, y + ey * d - ty * hw, z1 - 2.2], [x + ex * d + tx * hw, y + ey * d + ty * hw, z1 - 2.2], [x + ex * d + tx * hw, y + ey * d + ty * hw, z1 - 0.7], [x + ex * d - tx * hw, y + ey * d - ty * hw, z1 - 0.7]],
                  cHueco, 1);
              }
              const r2 = lado / 2 + 0.25, ap = [x, y, z1 + lado * 0.65];                                         // el chapitel de teja, a cuatro aguas
              for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
                const c1 = [x + (oux * sx - ouy * sy) * r2, y + (ouy * sx + oux * sy) * r2, z1], c2 = [x + (oux * -sy - ouy * sx) * r2, y + (ouy * -sy + oux * sx) * r2, z1];
                Qn([c1, c2, ap, ap], teja);
              }
            } else {
              const r = lado / 2;
              cilindro(x, y, r, z0, zr + 1.2, muro.clone().lerp(cBlanco, 0.5), 16);                           // el tambor
              cilindro(x, y, r + 0.18, zr + 1.2, zr + 1.5, marco, 16);                                          // la cornisa
              cupula(x, y, r, zr + 1.5, teja, 16, 5);
              cilindro(x, y, r * 0.25, zr + 1.5 + r - 0.1, zr + 1.5 + r + 0.9, cBlanco, 8, teja);              // la linternilla
            }
          }
        };
        p.edificios.forEach((e, i) => {
          const h = e[0], pts = [];
          for (let k = 1; k + 1 < e.length; k += 2) pts.push(new THREE.Vector2(e[k], e[k + 1]));
          if (pts.length < 3) { rangos.push([acc.pos.length / 3, 0]); return; }
          if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();          // antihorario: las normales de los muros miran afuera
          // el pie: en una loma el suelo sube de un lado. El piso del edificio va sobre el punto MÁS ALTO del suelo bajo su
          // planta (más la losa de las plazas, ≤ 0.4 m) y los muros bajan hasta el más bajo: un zócalo, nunca enterrado.
          const zs = (x, y) => Math.max(ctx.altura(x, y), ctx.sueloVisto ? ctx.sueloVisto(x, y) : -Infinity);
          let zmin = Infinity, zmax = -Infinity;
          for (let k = 0; k < pts.length; k++) {
            const a = pts[k], b = pts[(k + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3));
            for (let j = 0; j < n; j++) { const z = zs(a.x + (b.x - a.x) * j / n, a.y + (b.y - a.y) * j / n); zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); }
          }
          const pie = zmin - 0.5, base = zmax - 0.1;
          const top = base + 0.5 + h, ini = acc.pos.length / 3, var_ = 0.9 + 0.2 * hash(i, 17 + np);
          let area = 0; for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; area += a.x * b.y - b.x * a.y; }
          const O = ofi && ofi[i] ? ofi[i] : null;
          if (O && O.r > 0) { vestir(i, h, pts, base, top, O, pie); rangos.push([ini, acc.pos.length / 3 - ini]); return; }
          const FA = p.fachadas !== false && (h >= 7 || Math.abs(area) / 2 >= 400), PAR = FA || (O && p.vestido !== "bloque") ? 0.9 : 0;
          const tv = O && O.tv ? O.tv : [0, 0];
          const muro = (i === p.destacado ? tonos.acento.clone().multiplyScalar(0.75)
            : tonos.muro.clone().lerp(MUROS[Math.floor(tv[0] * MUROS.length) % MUROS.length], 0.65 * tv[1] * (0.4 + 0.6 * hash(i, 54)))).multiplyScalar(var_);
          const techo = i === p.destacado ? tonos.acento.clone()
            : O && p.vestido !== "bloque" ? PLANOS[Math.floor(hash(i, 58) * PLANOS.length)].clone().lerp(tonos.pavimento, 1 - Math.max(0.35, tv[1])).multiplyScalar(0.92 + 0.12 * hash(i, 59))
            : tonos.techo.clone().lerp(tonos.muro, 0.35 * (1 - Math.min(1, h / hmax))).multiplyScalar(var_)
              .lerp(PLANOS[Math.floor(tv[0] * PLANOS.length) % PLANOS.length], 0.6 * tv[1]);
          // muros: un cuadrilátero por lado
          for (let k = 0; k < pts.length; k++) {
            const a = pts[k], b = pts[(k + 1) % pts.length], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
            const s = sombra(dy / L, 0, dx / L);                            // normal afuera (dy, −dx) en el plano → three (x, 0, −y)
            c.copy(muro).multiplyScalar(s);
            const q = acc.pos.length / 3;
            acc.pos.push(a.x, pie, -a.y, b.x, pie, -b.y, b.x, top + PAR, -b.y, a.x, top + PAR, -a.y);
            for (let r = 0; r < 4; r++) { acc.col.push(c.r, c.g, c.b); luz.push(s); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            if (FA || PAR) {
              const ux = dx / L, uy = dy / L, ox = uy * 0.08, oy = -ux * 0.08;            // 8 cm afuera del muro
              const quad = (u0, u1, z0, z1, col, sh, ex = 0, ey = 0) => { const r0 = acc.pos.length / 3;
                acc.pos.push(a.x + ux * u0 + ox + ex, z0, -(a.y + uy * u0 + oy + ey), a.x + ux * u1 + ox + ex, z0, -(a.y + uy * u1 + oy + ey),
                  a.x + ux * u1 + ox + ex, z1, -(a.y + uy * u1 + oy + ey), a.x + ux * u0 + ox + ex, z1, -(a.y + uy * u0 + oy + ey));
                for (let r = 0; r < 4; r++) { acc.col.push(col.r, col.g, col.b); luz.push(sh); }
                acc.idx.push(r0, r0 + 1, r0 + 2, r0, r0 + 2, r0 + 3); };
              // las filas de ventanas: una por piso, partida en paños de ≈ 3 m con su montante (el muro que asoma)
              if (FA && L >= 4) {
                const pisos = Math.max(1, Math.floor((h - 0.6) / 3.2)), np2 = Math.max(1, Math.round((L - 1.2) / 3)), pw = (L - 1.2) / np2;
                for (let f = 0; f < pisos; f++) {
                  const z0 = base + 0.5 + 1.0 + f * 3.2, z1 = z0 + 1.5;
                  if (z1 > top - 0.3) break;
                  const on = noche && hash(i * 31 + f, 41 + k) > 0.45;
                  const cv = on ? cLuz.clone().multiplyScalar(0.75 + 0.25 * hash(i, 43 + f)) : cVidrio.clone().multiplyScalar(s * (0.9 + 0.15 * hash(i, 44 + f)));
                  const v0 = acc.pos.length / 3;
                  for (let w = 0; w < np2; w++) quad(0.6 + w * pw + 0.18, 0.6 + (w + 1) * pw - 0.18, z0, z1, cv, s);
                  if (on) malla.marcarLuz(acc, v0, 1);          // m526: la ventana encendida EMITE (la hora de la noche no la apaga)
                  // el antepecho: una franja más oscura bajo cada fila
                  quad(0.45, L - 0.45, z0 - 0.35, z0 - 0.12, muro.clone().multiplyScalar(s * 0.78), s);
                }
              }
              // el parapeto: su canto arriba y su cara de adentro, hacia el techo (35 cm adentro)
              const ix = -uy * 0.35, iy = ux * 0.35, ct = muro.clone().multiplyScalar(sombra(0, 1, 0) * 0.95), ci = muro.clone().multiplyScalar(s * 0.7);
              const r0 = acc.pos.length / 3;
              acc.pos.push(a.x, top + PAR, -a.y, b.x, top + PAR, -b.y, b.x + ix, top + PAR, -(b.y + iy), a.x + ix, top + PAR, -(a.y + iy),
                a.x + ix, top, -(a.y + iy), b.x + ix, top, -(b.y + iy), b.x + ix, top + PAR, -(b.y + iy), a.x + ix, top + PAR, -(a.y + iy));
              for (let r = 0; r < 4; r++) { acc.col.push(ct.r, ct.g, ct.b); luz.push(1); }
              for (let r = 0; r < 4; r++) { acc.col.push(ci.r, ci.g, ci.b); luz.push(s); }
              acc.idx.push(r0, r0 + 1, r0 + 2, r0, r0 + 2, r0 + 3, r0 + 4, r0 + 5, r0 + 6, r0 + 4, r0 + 6, r0 + 7);
            }
            if (ES.modo === 2 || ES.modo === 4) aristas.push(a.x, pie, -a.y, a.x, top + PAR, -a.y, a.x, top + PAR, -a.y, b.x, top + PAR, -b.y);
          }
          // techo
          const st = sombra(0, 1, 0); c.copy(techo).multiplyScalar(st);
          const q = acc.pos.length / 3;
          for (const v of pts) { acc.pos.push(v.x, top, -v.y); acc.col.push(c.r, c.g, c.b); luz.push(st * 1.1); }
          for (const tr of THREE.ShapeUtils.triangulateShape(pts, [])) acc.idx.push(q + tr[0], q + tr[1], q + tr[2]);
          if (O && O.e) equipos(O, top, i);
          rangos.push([ini, acc.pos.length / 3 - ini]);
        });
        // de día (cfg.contraste_lejos, m265) los muros del fondo no se lavan con la bruma
        if (acc.luz) malla.marcarLuz(acc, acc.pos.length / 3, 0);  // (el atributo, completo hasta el último vértice)
        const mat = malla.material({ lejos: ctx.CFG.contraste_lejos || 0, luz: !!acc.luz }), mesh = malla.poner(acc, mat, 2);
        // las aristas: con cfg.arista_px (contorno, m352) en líneas de ancho en píxeles que se leen de lejos; sin él, de 1 px
        if (aristas.length) ctx.aristas(aristas, { color: COL.linea, px: ctx.CFG.arista_px || 0, alfa: ES.modo === 4 ? 0.85 : ctx.CFG.arista_px ? 0.9 : 0.7, orden: 3 });
        const atr = mesh.geometry.attributes.color;
        return { id: p.id, mat, atr, base: Float32Array.from(atr.array), rangos, luz, pintados: [] };
      });
    },
    en(t, lista, ctx) {
      const { tonos } = ctx;
      for (const s of lista) {
        s.mat.uniforms.uBrillo.value = ctx.cuadro.brillo[s.id] ? 1 + 0.25 * (ctx.cuadro.brillo[s.id] - 1) : 1;
        const els = ctx.cuadro.elementos[s.id] || [];
        if (!els.length && !s.pintados.length) continue;
        const A = s.atr.array;
        for (const i of s.pintados) { const [a, n] = s.rangos[i]; A.set(s.base.subarray(3 * a, 3 * (a + n)), 3 * a); }   // lo de antes vuelve a su color
        s.pintados = [];
        for (const el of els) {
          const r = s.rangos[el.i]; if (!r) continue;
          const [a, n] = r, k = Math.min(1, el.k);
          const ac = [tonos.acento.r, tonos.acento.g, tonos.acento.b];
          for (let v = a; v < a + n; v++) for (let j = 0; j < 3; j++) A[3 * v + j] = s.base[3 * v + j] + (ac[j] * s.luz[v] - s.base[3 * v + j]) * k;
          s.pintados.push(el.i);
        }
        s.atr.needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
