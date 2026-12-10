// Pieza «arboladotraficoosm» (ficha: arboladotraficoosm.json; reglas: scripts/maqueta_tipos/arboladotraficoosm.py): el
// arbolado de calle y el tráfico de un lugar real, SOLO sobre el trazo de OpenStreetMap del set. No dibuja calles ni
// edificios (los ponen `calles` y `edificios`). Python resuelve dónde va cada cosa sin pisar un edificio ni otra calle;
// aquí se dibuja:
//   · árboles de calle en hilera (flota «arbol»: más chicos que los de una cobertura y de un verde oliva propio), doble
//     hilera a tresbolillo en primarias y secundarias, cada uno con su alcorque (tierra y bordillo);
//   · jardineras de piedra con arbustos al borde de las vías peatonales;
//   · luminarias de brazo a lo largo de primarias y secundarias (la cabeza encendida de noche, con su charco);
//   · carros que circulan en ambos sentidos por las clases pedidas (flota «carro», faros de noche).
// Con `tamano` ≥ 3 (el mapa de lejos) y por defecto: carros claros sobre el asfalto (`carros_color`) y árboles de un verde
// claro propio y más bajos (`arboles_tono`), que no se confunden con la copa de una cobertura por celdas ni se avivan con ella.
// CON VIDA (puro de t): cada carro va por su tramo a su velocidad (s = s0 + v·t, vuelta al tramo), por su carril, y se
// desvanece en los cabos del tramo; «resaltar» la pieza aviva las jardineras.
// Publica MAQ.ARBOLADOTRAFICOOSM.piezas[id] = {centro, tramos, donde(i, t)} (dónde va cada carro, para un evento).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  MAQ.ARBOLADOTRAFICOOSM = { piezas: {} };

  MAQ.PIEZAS.arboladotraficoosm = {
    orden: 13,
    armar(ctx, piezas) {
      const { malla, tonos, sombra, hash, ES, lin, COL, clamp } = ctx;
      const noche = !!ES.noche, dia = !!ES.dia, M = ctx.metros(1);
      const alt = (x, y) => ctx.altura(x, y);
      const n1 = ES.modo === 1 ? 2.0 : 1;
      const cHojaB = tonos.verde.clone().multiplyScalar(n1).lerp(lin(COL.tierra_alta || COL.tierra_media), 0.38);
      const hojas = [cHojaB.clone(), cHojaB.clone().multiplyScalar(0.88), cHojaB.clone().multiplyScalar(1.12).lerp(lin(COL.costa), 0.06)];
      const cTierra = lin(COL.tierra_media).lerp(tonos.suelo, 0.4).multiplyScalar(dia ? 0.55 : 0.75);
      const cBord = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(dia ? 0.92 : 1.1);
      const cPiedra = tonos.pavimento.clone().lerp(tonos.arena, 0.45).multiplyScalar(dia ? 0.95 : 1.15);
      const cArbusto = tonos.verde.clone().multiplyScalar(n1 * 1.05).lerp(lin(COL.tierra_baja), 0.2);
      const cFlor = lin(COL.acento).lerp(lin(COL.costa), 0.35);
      const cMetal = tonos.linea.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.8);
      const cLuz = lin(COL.luces || COL.luz);
      const cVidrio = tonos.asfalto.clone().lerp(cBord, 0.4);
      // arboles_tono «claro» (el mapa de lejos): un verde claro y amarillento propio, que no pasa por la copa de una cobertura
      const cClaroB = lin(COL.tierra_baja).lerp(lin(COL.tierra_alta), 0.42).lerp(lin(COL.acento), 0.18).lerp(lin(COL.luces), 0.1).multiplyScalar(noche ? 1.6 : 1.12);
      const hojasClaro = [cClaroB.clone(), cClaroB.clone().multiplyScalar(0.92), cClaroB.clone().lerp(lin(COL.luces), 0.12)];
      // carros_color «claro»: carrocerías claras que se leen sobre el asfalto; «variado»: las claras y unas pocas de color
      const cBlanco = lin(COL.secundario).multiplyScalar(0.94), cGris = lin(COL.secundario).lerp(lin(COL.linea), 0.22);
      const carClaros = [cBlanco, lin(COL.costa), lin(COL.luces).multiplyScalar(0.96), cGris, lin(COL.tierra_alta).lerp(lin(COL.costa), 0.5)];
      const carColor = [lin(COL.mal || COL.acento).lerp(cBlanco, 0.1), lin(COL.medio || COL.luces), lin(COL.mar || COL.costa).lerp(cBlanco, 0.25)];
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
      const caja = (acc, F, a0, a1, b0, b1, h0, h1, col, sinTapa) => {
        if (!sinTapa) quad(acc, F, [[a0, b0, h1], [a1, b0, h1], [a1, b1, h1], [a0, b1, h1]], col, [0, 0, 1]);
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
      // un arbusto: un domo bajo de 8 caras con su copete (low poly, sin texturas)
      const arbusto = (acc, F, u, v, h0, r, col) => {
        const seg = 8, h = r * 1.1;
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          quad(acc, F, [[u + r * Math.cos(a0), v + r * Math.sin(a0), h0], [u + r * Math.cos(a1), v + r * Math.sin(a1), h0],
            [u + r * 0.7 * Math.cos(a1), v + r * 0.7 * Math.sin(a1), h0 + h * 0.6], [u + r * 0.7 * Math.cos(a0), v + r * 0.7 * Math.sin(a0), h0 + h * 0.6]],
            col.clone().multiplyScalar(0.92 + 0.08 * (i % 2)), [Math.cos(am), Math.sin(am), 0.4]);
          pon(acc, [P(F, u + r * 0.7 * Math.cos(a0), v + r * 0.7 * Math.sin(a0), h0 + h * 0.6), P(F, u + r * 0.7 * Math.cos(a1), v + r * 0.7 * Math.sin(a1), h0 + h * 0.6),
            P(F, u, v, h0 + h)], col.clone().multiplyScalar(1.06), R(F, Math.cos(am), Math.sin(am), 1.2));
        }
      };

      return piezas.map((p, np) => {
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k), T = clamp(p.tamano || 1, 1, 4);
        const suelo = malla.nueva(), obra = malla.nueva(), jard = malla.nueva(), luzM = malla.nueva(), luzA = malla.nueva();
        const charcos = [];
        // ---- alcorques: la tierra al pie de cada árbol con su bordillo
        for (const [x, y, g, k] of p.arboles) {
          const a = 0.7 * T, F = marco(x, y, g, alt(x, y) + 0.12 * M);
          quad(suelo, F, [[-a, -a, 0.2], [a, -a, 0.2], [a, a, 0.2], [-a, a, 0.2]], cTierra.clone().multiplyScalar(0.9 + 0.2 * hz(Math.round(x * 3 + y), 3)), [0, 0, 1]);
          const b = 0.14 * T;
          caja(obra, F, -a - b, a + b, -a - b, -a, 0, 0.32, cBord); caja(obra, F, -a - b, a + b, a, a + b, 0, 0.32, cBord);
          caja(obra, F, -a - b, -a, -a, a, 0, 0.32, cBord); caja(obra, F, a, a + b, -a, a, 0, 0.32, cBord);
        }
        // ---- jardineras de piedra con arbustos y unas flores (al borde de las peatonales)
        p.jardineras.forEach(([x, y, g], j) => {
          const F = marco(x, y, g, alt(x, y) + 0.1 * M), L = 1.3 + 0.25 * hz(j, 11), W = 0.55, H = 0.55;
          caja(jard, F, -L, L, -W, W, 0, H, cPiedra, true);
          caja(jard, F, -L - 0.06, L + 0.06, -W - 0.06, W + 0.06, H, H + 0.08, cPiedra.clone().multiplyScalar(1.08), true);
          quad(jard, F, [[-L + 0.1, -W + 0.1, H - 0.05], [L - 0.1, -W + 0.1, H - 0.05], [L - 0.1, W - 0.1, H - 0.05], [-L + 0.1, W - 0.1, H - 0.05]], cTierra, [0, 0, 1]);
          const nb = 3;
          for (let b = 0; b < nb; b++) {
            const u = -L + 0.45 + (2 * L - 0.9) * b / (nb - 1);
            arbusto(jard, F, u, (hz(j * 7 + b, 12) - 0.5) * 0.2, H - 0.05, 0.38 + 0.12 * hz(j * 7 + b, 13), cArbusto.clone().multiplyScalar(0.9 + 0.2 * hz(j * 7 + b, 14)));
          }
          for (let f = 0; f < 4; f++) { const u = -L + 0.3 + (2 * L - 0.6) * hz(j * 9 + f, 15), v = (hz(j * 9 + f, 16) - 0.5) * 0.7;
            caja(jard, F, u - 0.07, u + 0.07, v - 0.07, v + 0.07, H + 0.3, H + 0.45, cFlor); }
        });
        // ---- luminarias de brazo (la cabeza mira a la calzada; de noche, encendida y con su charco)
        for (const [x, y, g] of p.luminarias) {
          const F = marco(x, y, g, alt(x, y) + 0.1 * M);
          cil(obra, F, 0, 0, 0, 0.6, 0.22, 0.16, 12, cMetal);
          cil(obra, F, 0, 0, 0.6, 8.0, 0.09, 0.065, 8, cMetal);
          caja(obra, F, -0.05, 1.9, -0.05, 0.05, 7.85, 7.97, cMetal);
          caja(obra, F, 0, 0.6, -0.03, 0.03, 7.4, 7.9, cMetal);
          caja(obra, F, 1.55, 2.35, -0.2, 0.2, 7.82, 7.95, cMetal);
          const q = luzM.pos.length / 3;
          caja(luzM, F, 1.6, 2.3, -0.16, 0.16, 7.7, 7.83, noche ? cLuz : cVidrio);
          malla.marcarLuz(luzM, q, noche ? 1 : 0);
          if (noche) charcos.push([...P(F, 1.95, 0, -0.05), 7.5, 0.7]);
        }
        const mSuelo = malla.material({ desfase: 2 }), mObra = malla.material({}), mJard = malla.material({}), mLuz = malla.material({ luz: true });
        const ms = {};
        const pone = (k, acc, mat, orden) => { if (acc.pos.length) ms[k] = malla.poner(acc, mat, orden); };
        pone("suelo", suelo, mSuelo, 3); pone("obra", obra, mObra, 5); pone("jard", jard, mJard, 5); pone("luz", luzM, mLuz, 6);
        malla.encender(mLuz, noche ? 1 : 0);
        for (const [X, Y, Z, rr, kk] of charcos) {
          const n = 14, q = luzA.pos.length / 3, col = cLuz.clone().multiplyScalar(0.3 * kk);
          luzA.pos.push(X, Y + 0.35 * M, Z); luzA.col.push(col.r, col.g, col.b);
          for (const [f, a] of [[0.5, 0.5], [1, 0]]) for (let i = 0; i < n; i++) { const t0 = TAU * i / n;
            luzA.pos.push(X + rr * f * Math.cos(t0) * M, Y + 0.35 * M, Z + rr * f * Math.sin(t0) * M); luzA.col.push(col.r * a, col.g * a, col.b * a); }
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; luzA.idx.push(q, q + 1 + i, q + 1 + j, q + 1 + i, q + 1 + n + i, q + 1 + n + j, q + 1 + i, q + 1 + n + j, q + 1 + j); }
        }
        if (luzA.pos.length) ms.charco = malla.poner(luzA, malla.material({ aditivo: true, desfase: 6 }), 6);
        if (mJard.uniforms && mJard.uniforms.cTinte) mJard.uniforms.cTinte.value.copy(lin(COL.acento));

        // ---- los árboles de calle: una flota quieta (más chicos que los de una cobertura, verde oliva, en fila)
        const claroA = p.arboles_tono === "claro", HJ = claroA ? hojasClaro : hojas;
        const flA = p.arboles.length && MAQ.OBJETOS.arbol ? ctx.flota("arbol", p.arboles.length, { tamano: (claroA ? 0.46 : 0.62) * T, lev: 0.3, orden: 4,
          semilla: (p.semilla * 3 + 7) % 97, color: (i) => HJ[Math.floor(hz(i, 21) * HJ.length)],
          pose: (i) => (p.arboles[i][4] === 1 ? "extendida" : "redonda") }) : null;
        if (flA) { p.arboles.forEach(([x, y, g, k], i) => flA.poner(i, x, y, Math.cos(g), Math.sin(g), k, 0)); flA.listo(); }

        // ---- el tráfico
        const tramos = p.tramos.map((t) => { const pts = []; for (let i = 0; i + 1 < t.pts.length; i += 2) pts.push([t.pts[i], t.pts[i + 1]]);
          const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / M);
          return { pts, s, L: s[s.length - 1], carril: t.carril }; });
        const carros = p.carros.filter((c) => tramos[c[0]] && tramos[c[0]].L > 20);
        const flC = carros.length && MAQ.OBJETOS.carro ? ctx.flota("carro", carros.length, { tamano: T, lev: 0.35, orden: 6, luces: noche,
          semilla: (p.semilla * 7 + np) % 997, pieza: p.id,
          color: p.carros_color === "claro" ? (i) => carClaros[Math.floor(hz(i, 41) * carClaros.length) % carClaros.length]
            : p.carros_color === "variado" ? (i) => (hz(i, 42) < 0.72 ? carClaros[Math.floor(hz(i, 41) * carClaros.length) % carClaros.length]
              : carColor[Math.floor(hz(i, 43) * carColor.length) % carColor.length]) : undefined }) : null;
        const donde = (c, t) => {
          const [k, sg, s0, f] = c, V = tramos[k], L = V.L, v = p.vel * f;
          const w = (((s0 + v * t) % L) + L) % L, u = sg > 0 ? w : L - w;
          let j = 0; while (j < V.s.length - 2 && V.s[j + 1] < u) j++;
          const a = V.pts[j], b = V.pts[j + 1], lg = Math.max(1e-6, V.s[j + 1] - V.s[j]), fr = clamp((u - V.s[j]) / lg, 0, 1);
          const dx = (b[0] - a[0]) / (lg * M) * sg, dy = (b[1] - a[1]) / (lg * M) * sg, o = V.carril * T ** 0.5;
          const kk = clamp(Math.min(w, L - w) / 10, 0, 1);
          return [a[0] + (b[0] - a[0]) * fr + dy * o * M, a[1] + (b[1] - a[1]) * fr - dx * o * M, dx, dy, kk, v];
        };
        const est = { id: p.id, ms, mJard, flC, carros, donde };
        MAQ.ARBOLADOTRAFICOOSM.piezas[p.id] = { centro: p.centro, tramos, donde: (i, t) => donde(carros[i], t) };
        return est;
      });
    },

    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kp = b ? clamp((b - 1) / 0.9, 0, 1) : 0;
        if (s.mJard.uniforms && s.mJard.uniforms.uTinte) s.mJard.uniforms.uTinte.value = 0.25 * kp;
        if (!s.flC) continue;
        s.carros.forEach((c, i) => { const [x, y, dx, dy, k, v] = s.donde(c, t); s.flC.poner(i, x, y, dx, dy, k, 0, v); });
        s.flC.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
