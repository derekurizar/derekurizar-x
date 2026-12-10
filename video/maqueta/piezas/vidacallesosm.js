// Pieza «vidacallesosm» (ficha: vidacallesosm.json; reglas: scripts/maqueta_tipos/vidacallesosm.py): la vida de las calles
// y plazas peatonales de un lugar, SOLO sobre el trazo real de OpenStreetMap del set. No dibuja edificios (los de OSM los
// pone la pieza `edificios`, como están) ni nada con nombre. Python resuelve las vías de las clases pedidas recortadas al
// radio y a lo que no pisa un edificio, la holgura de cada una, los faroles, las bancas y los grupos. Aquí se dibuja:
//   · la piedra (losas con su orilla, sin rótulo) a lo largo de las vías peatonales;
//   · faroles de cuello curvo y bancas de madera al borde de esas vías;
//   · gente (hombres y mujeres genéricos) que camina por las vías, grupos de 2 o 3 que conversan y gente sentada.
// CON VIDA (puro de t): quien camina va y viene por su tramo (posición = función de t y de su semilla, desvío lateral
// dentro de la holgura: nunca entra en un edificio); los grupos hablan y gesticulan. De noche, los faroles encendidos con
// su charco de luz. «resaltar» la pieza aviva la piedra.
// Publica MAQ.VIDACALLESOSM.piezas[id] = {centro, vias, donde(i, t)} (dónde va cada caminante, para un evento).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  MAQ.VIDACALLESOSM = { piezas: {} };

  MAQ.PIEZAS.vidacallesosm = {
    orden: 12,
    armar(ctx, piezas) {
      const { malla, tonos, sombra, hash, ES, lin, COL, clamp } = ctx;
      const noche = !!ES.noche, dia = !!ES.dia, M = ctx.metros(1);
      const alt = (x, y) => ctx.altura(x, y);
      const cPiedra = tonos.pavimento.clone().lerp(tonos.arena, 0.4).multiplyScalar(dia ? 1.0 : 1.15);
      const cLosa = cPiedra.clone().lerp(lin(COL.costa), 0.15);
      const cOrilla = cPiedra.clone().lerp(tonos.muro, 0.3).multiplyScalar(0.86);
      const cLuz = lin(COL.luces || COL.luz), cAc = lin(COL.acento);
      const cMetal = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.8);
      const cVidrio = tonos.asfalto.clone().lerp(lin(COL.mar), 0.3).multiplyScalar(dia ? 0.62 : 0.7);
      const cMadera = lin(COL.tierra_media).lerp(lin(COL.tierra_alta || COL.tierra_media), 0.35).multiplyScalar(0.8);
      const camisas = [tonos.mal.clone(), lin(COL.mar).multiplyScalar(0.9), tonos.bien.clone(), lin(COL.costa), tonos.medio.clone(), lin(COL.tierra_media), tonos.secundario.clone()]
        .map((x) => (dia ? x.multiplyScalar(0.75) : x.lerp(lin(COL.costa), 0.25).multiplyScalar(1.2)));

      // ---- geometría: E = (este, norte, alto) → three; un marco local F (u adelante por `ang`, v a su izquierda, h arriba)
      const E = (x, y, z) => [x, z, -y];
      const marco = (x, y, ang, z0) => ({ x, y, z0, c: Math.cos(ang), s: Math.sin(ang) });
      const P = (F, u, v, h) => E(F.x + (u * F.c - v * F.s) * M, F.y + (u * F.s + v * F.c) * M, F.z0 + h * M);
      const R = (F, du, dv, dh) => [du * F.c - dv * F.s, dh, -(du * F.s + dv * F.c)];
      const pon = (acc, V, col, ref) => {
        const [A, B, C] = V, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of V) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        if (V.length === 4) acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); else acc.idx.push(q, q + 1, q + 2);
      };
      const quad = (acc, F, pts, col, ref) => pon(acc, pts.map((a) => P(F, a[0], a[1], a[2])), col, ref ? R(F, ref[0], ref[1], ref[2]) : null);
      const caja = (acc, F, a0, a1, b0, b1, h0, h1, col) => {
        quad(acc, F, [[a0, b0, h1], [a1, b0, h1], [a1, b1, h1], [a0, b1, h1]], col, [0, 0, 1]);
        quad(acc, F, [[a0, b0, h0], [a1, b0, h0], [a1, b0, h1], [a0, b0, h1]], col, [0, -1, 0]);
        quad(acc, F, [[a0, b1, h0], [a1, b1, h0], [a1, b1, h1], [a0, b1, h1]], col, [0, 1, 0]);
        quad(acc, F, [[a0, b0, h0], [a0, b1, h0], [a0, b1, h1], [a0, b0, h1]], col, [-1, 0, 0]);
        quad(acc, F, [[a1, b0, h0], [a1, b1, h0], [a1, b1, h1], [a1, b0, h1]], col, [1, 0, 0]);
      };
      const cil = (acc, F, u, v, h0, h1, r0, r1, seg, col, tapa) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          quad(acc, F, [[u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h0], [u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h0],
            [u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h1], [u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h1]], col, [Math.cos(am), Math.sin(am), (r0 - r1) * 0.5]);
          if (tapa) pon(acc, [P(F, u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h1), P(F, u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h1), P(F, u, v, h1)], tapa, R(F, 0, 0, 1));
        }
      };
      // una cinta sobre el suelo a lo largo de una polilínea plana [x0, y0, x1, y1…], de ancho w, desplazada d, a lev m;
      // `tramo` (m) parte la cinta en losas de tono alterno
      const cintaSuelo = (acc, flat, w, d, lev, col, semk, tramo) => {
        const pts = []; for (let i = 0; i + 1 < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
        let s = 0;
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const na = (() => { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i + 1], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1; return [-(p1[1] - p0[1]) / l, (p1[0] - p0[0]) / l]; })();
          const nb = (() => { const p0 = pts[i], p1 = pts[Math.min(pts.length - 1, i + 2)], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1; return [-(p1[1] - p0[1]) / l, (p1[0] - p0[0]) / l]; })();
          const G = (q, n, o) => { const x = q[0] + n[0] * o * M, y = q[1] + n[1] * o * M; return E(x, y, alt(x, y) + lev * M); };
          const k = tramo ? Math.floor((s + L / 2) / tramo) : i;
          const cc = col.clone().multiplyScalar(0.94 + 0.1 * hash(k * 37 + semk, 4));
          pon(acc, [G(a, na, d - w / 2), G(b, nb, d - w / 2), G(b, nb, d + w / 2), G(a, na, d + w / 2)], cc, [0, 1, 0]);
          s += L;
        }
      };

      return piezas.map((p, np) => {
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const piedra = malla.nueva(), mueb = malla.nueva(), muebL = malla.nueva(), luzA = malla.nueva();
        const charcos = [];
        // ---- la piedra: losas a lo largo de cada vía peatonal (con su orilla de otro tono), sin rótulo
        if (p.pavimento) p.vias.forEach((v, n) => {
          if (v.clase !== "peatonal") return;
          const w = v.w;
          cintaSuelo(piedra, v.pts, w - 1.0, 0, 0.3, cLosa, n * 101, 1.5);
          for (const s of [-1, 1]) cintaSuelo(piedra, v.pts, 0.5, s * (w / 2 - 0.25), 0.33, cOrilla, n * 101 + 50, 0.8);
        });
        // ---- las plazas (plazas: true): los claros que encierra la red peatonal, con la misma losa, en franjas de la
        // rejilla de Python (cada una partida cada ≤ 4 m para seguir el relieve), apenas bajo la piedra de las vías
        if (p.plazas && p.plazas.length) {
          const cs = p.plaza_celda, paso = 4 / M;
          p.plazas.forEach((pz, n) => {
            for (const [y, a, b] of pz.filas) {
              const k = Math.max(1, Math.ceil((b - a) / paso));
              for (let q = 0; q < k; q++) {
                const xa = a + (b - a) * q / k, xb = a + (b - a) * (q + 1) / k;
                const G = (x, yy) => E(x, yy, alt(x, yy) + 0.28 * M);
                const cc = cLosa.clone().multiplyScalar(0.95 + 0.08 * hash(n * 53 + q + Math.round(y * 7), 6));
                pon(piedra, [G(xa, y), G(xb, y), G(xb, y + cs), G(xa, y + cs)], cc, [0, 1, 0]);
              }
            }
          });
        }
        // ---- los faroles de cuello curvo (de noche, la linterna encendida y su charco)
        for (const [x, y, a] of p.faroles) {
          const F = marco(x, y, a, alt(x, y) + 0.3 * M);
          cil(mueb, F, 0, 0, 0, 0.55, 0.2, 0.14, 12, cMetal);
          cil(mueb, F, 0, 0, 0.55, 3.9, 0.075, 0.06, 8, cMetal);
          let pu = 0, ph = 3.9;
          for (let k = 1; k <= 5; k++) {
            const th = Math.PI * 0.95 * k / 5, nu = 0.55 * Math.sin(th) + 0.12 * k, nh = 3.9 + 0.55 * Math.sin(th * 0.9) - 0.06 * k;
            const Fk = marco(F.x + pu * F.c * M, F.y + pu * F.s * M, a, F.z0), du = nu - pu, dh = nh - ph, Lk = Math.hypot(du, dh);
            const r = 0.045, nx = -dh / Lk * r, nz = du / Lk * r;
            for (const s of [-1, 1]) quad(mueb, Fk, [[nx, s * r, ph + nz], [du + nx, s * r, nh + nz], [du - nx, s * r, nh - nz], [-nx, s * r, ph - nz]], cMetal, [0, s, 0]);
            quad(mueb, Fk, [[nx, -r, ph + nz], [du + nx, -r, nh + nz], [du + nx, r, nh + nz], [nx, r, ph + nz]], cMetal, [nx, 0, nz]);
            pu = nu; ph = nh;
          }
          cil(mueb, F, pu, 0, ph - 0.12, ph + 0.02, 0.05, 0.05, 6, cMetal);
          cil(mueb, F, pu, 0, ph - 0.2, ph - 0.12, 0.3, 0.18, 12, cMetal, cMetal);
          const q = muebL.pos.length / 3;
          cil(muebL, F, pu, 0, ph - 0.72, ph - 0.2, 0.16, 0.24, 12, noche ? cLuz : cVidrio.clone().lerp(cOrilla, 0.35));
          malla.marcarLuz(muebL, q, noche ? 1 : 0);
          if (noche) charcos.push([...P(F, pu, 0, -0.25), 6.5, 0.85]);
        }
        // ---- las bancas: patas de metal, tres tablas de asiento y respaldo (el frente, v +, mira a la vía)
        for (const [x, y, a] of p.bancas) {
          const F = marco(x, y, a, alt(x, y) + 0.33 * M);
          for (const u of [-0.75, 0.75]) { caja(mueb, F, u - 0.05, u + 0.05, -0.25, 0.25, 0, 0.42, cMetal); caja(mueb, F, u - 0.04, u + 0.04, -0.3, -0.24, 0.42, 0.92, cMetal); }
          for (let k = 0; k < 3; k++) caja(mueb, F, -0.95, 0.95, -0.24 + k * 0.17, -0.1 + k * 0.17, 0.42, 0.47, cMadera.clone().multiplyScalar(0.95 + 0.05 * k));
          for (let k = 0; k < 2; k++) caja(mueb, F, -0.95, 0.95, -0.3, -0.25, 0.56 + k * 0.18, 0.7 + k * 0.18, cMadera.clone().multiplyScalar(0.92 + 0.06 * k));
        }

        const mPiedra = malla.material({ desfase: 2, textura: 0.5, juntas: 1.2 }), mMueb = malla.material({}), mMuebL = malla.material({ luz: true });
        const ms = {};
        const pone = (k, acc, mat, orden) => { if (acc.pos.length) ms[k] = malla.poner(acc, mat, orden); };
        pone("piedra", piedra, mPiedra, 3); pone("mueb", mueb, mMueb, 5); pone("muebL", muebL, mMuebL, 6);
        malla.encender(mMuebL, noche ? 1 : 0);
        for (const [X, Y, Z, rr, kk] of charcos) {
          const n = 16, q = luzA.pos.length / 3, col = cLuz.clone().multiplyScalar(0.34 * kk);
          luzA.pos.push(X, Y + 0.45 * M, Z); luzA.col.push(col.r, col.g, col.b);
          for (const [f, a] of [[0.5, 0.55], [1, 0]]) for (let i = 0; i < n; i++) { const t0 = TAU * i / n;
            luzA.pos.push(X + rr * f * Math.cos(t0) * M, Y + 0.45 * M, Z + rr * f * Math.sin(t0) * M); luzA.col.push(col.r * a, col.g * a, col.b * a); }
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; luzA.idx.push(q, q + 1 + i, q + 1 + j, q + 1 + i, q + 1 + n + i, q + 1 + n + j, q + 1 + i, q + 1 + n + j, q + 1 + j); }
        }
        if (luzA.pos.length) ms.luz = malla.poner(luzA, malla.material({ aditivo: true, desfase: 6 }), 6);
        mPiedra.uniforms.cTinte.value.copy(cAc);

        // ================= la gente: grupos que conversan, sentados en las bancas y caminantes por las vías
        const viasP = p.vias.map((v) => { const pts = []; for (let i = 0; i + 1 < v.pts.length; i += 2) pts.push([v.pts[i], v.pts[i + 1]]);
          const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / M);
          return { pts, s, L: s[s.length - 1], lat: v.lat, peat: v.clase === "peatonal" }; }).filter((v) => v.L > 10);
        const gente = [];
        let N = clamp(p.gente | 0, 0, 80);
        p.grupos.forEach(([x, y, k, a0], g) => {
          for (let j = 0; j < k && N > 0; j++, N--) {
            const a = a0 + TAU * j / k, r = 0.55 * p.tamano_gente;
            gente.push({ x: x + Math.cos(a) * r * M, y: y + Math.sin(a) * r * M, dx: -Math.cos(a), dy: -Math.sin(a),
              pose: j === 0 ? "gesticular" : j === 1 ? "hablar" : "de_pie" });
          }
        });
        const nSit = Math.min(p.bancas.length, Math.round(N * 0.2));
        for (let i = 0; i < nSit; i++, N--) {
          const [x, y, a] = p.bancas[i], ab = a + Math.PI / 2, off = (i % 2 ? 0.45 : -0.45);
          gente.push({ x: x + Math.cos(a) * off * M, y: y + Math.sin(a) * off * M, dx: Math.cos(ab), dy: Math.sin(ab), pose: { nombre: "sentado", banco: false } });
        }
        if (viasP.length) {
          const peso = viasP.map((v) => v.L * (v.peat ? 2.5 : 1)), tot = peso.reduce((a, b) => a + b, 0);
          for (let i = 0; N > 0; i++, N--) {
            let u = hz(i, 41) * tot, k = 0; while (k < viasP.length - 1 && u > peso[k]) { u -= peso[k]; k++; }
            const V = viasP[k];
            gente.push({ via: k, s0: hz(i, 42) * V.L * 2, v: 0.95 + 0.5 * hz(i, 43), d: (hz(i, 44) * 2 - 1) * V.lat, pose: "caminar" });
          }
        }
        gente.forEach((g, i) => { g.mujer = hz(i, 45) < 0.5; });
        const nuevaFlota = (tipo, lista) => (lista.length && MAQ.OBJETOS[tipo] ? ctx.flota(tipo, lista.length, { tamano: p.tamano_gente, lev: 0.33, orden: 6,
          semilla: (p.semilla * 13 + np * 7 + (tipo === "mujer" ? 5 : 0)) % 991, color: (i) => camisas[Math.floor(hz(i + (tipo === "mujer" ? 500 : 0), 46) * camisas.length)],
          pose: (i) => lista[i].pose }) : null);
        const lH = gente.filter((g) => !g.mujer || !MAQ.OBJETOS.mujer), lM = gente.filter((g) => g.mujer && MAQ.OBJETOS.mujer);
        const flH = nuevaFlota("persona", lH), flM = nuevaFlota("mujer", lM);

        const donde = (g, t) => {
          if (g.via === undefined) return [g.x, g.y, g.dx, g.dy, 0];
          const V = viasP[g.via], L = V.L, w = (((g.s0 + g.v * t) % (2 * L)) + 2 * L) % (2 * L), ida = w < L, u = ida ? w : 2 * L - w;
          let j = 0; while (j < V.s.length - 2 && V.s[j + 1] < u) j++;
          const a = V.pts[j], b = V.pts[j + 1], lg = Math.max(1e-6, V.s[j + 1] - V.s[j]), f = clamp((u - V.s[j]) / lg, 0, 1);
          const dx = (b[0] - a[0]) / (lg * M), dy = (b[1] - a[1]) / (lg * M), sg = ida ? 1 : -1, d = g.d * sg;
          return [a[0] + (b[0] - a[0]) * f - dy * d * M, a[1] + (b[1] - a[1]) * f + dx * d * M, dx * sg, dy * sg, g.v];
        };
        const est = { id: p.id, p, ms, mPiedra, lH, lM, flH, flM, donde };
        MAQ.VIDACALLESOSM.piezas[p.id] = { centro: p.centro, vias: viasP, donde: (i, t) => donde(gente[i], t) };
        return est;
      });
    },

    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kp = b ? clamp((b - 1) / 0.9, 0, 1) : 0;
        s.mPiedra.uniforms.uTinte.value = 0.22 * kp;
        for (const [fl, l] of [[s.flH, s.lH], [s.flM, s.lM]]) {
          if (!fl) continue;
          l.forEach((g, i) => { const [x, y, dx, dy, v] = s.donde(g, t); fl.poner(i, x, y, dx, dy, 1, 0, v); });
          fl.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
