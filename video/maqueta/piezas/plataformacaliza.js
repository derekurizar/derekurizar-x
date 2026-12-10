// Pieza «plataformacaliza» (ficha: plataformacaliza.json; reglas: scripts/maqueta_tipos/plataformacaliza.py): un
// BLOQUE-DIAGRAMA genérico (esquema, no a escala, sin lugar real) cortado de sur a norte con el canto a la vista: cómo una
// pila de capas de caliza hecha en el fondo de un mar queda arriba como meseta y abajo como llanura. Centrado en `lugar` y
// orientado por `rumbo` (u: del sur al norte; v: a lo largo de la falla; la CARA del frente es v = −WV). METROS × `tamano`;
// z = altura sobre el piso de la pila (el basamento va de ZB a 0); el bloque se apoya en el suelo del mundo.
// - TRES ZONAS: al SUR de la falla de rumbo (u < UF), el BLOQUE que puede subir (UF < u < UB) y la LLANURA baja (u > UB).
// - LA PILA: `capas` capas de caliza horizontales (dos tonos que alternan) sobre un basamento oscuro; arriba un suelo
//   delgado y pedregoso. En la llanura, lomas suaves y dos o tres DOLINAS; una corta la cara del frente: el techo hundido
//   de una caverna, en corte, con agua en el fondo. GRIETAS en el canto por donde baja el agua (gotas que bajan).
// - ENCIMA: selva de hoja ancha con algunas palmas en la llanura y al sur; en el bloque alzado, pasto bajo con manchones
//   de pino y rocas claras (`vegetacion_meseta`). Sin gente, casas, máquinas ni vehículos.
// - FASES (las mueve el evento `fase`; «la fase manda»; sin ninguna, el estado de hoy):
//   mar (las capas se apilan una a una bajo un mar poco hondo y el sedimento cae), emerger (el agua baja a pasos, no de
//   golpe, y aparece la tierra con su suelo, su relieve y su selva), deslizar (los dos lados de la falla corren en
//   horizontal y en sentidos opuestos, paralelos a la falla: el sur hacia el frente, el norte hacia el fondo; flechas
//   mientras corren) y levantar (el bloque sube rígido con las mismas capas, su basamento se estira y la llanura se queda
//   abajo; flechas hacia arriba mientras sube; su cubierta pasa de selva a pasto con pinos). Una fase que va antes de la
//   primera que tiene evento arranca hecha; una que va después de la última con evento, sin hacer.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. La misma cuenta vive en plataformacaliza.py.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const L = 950, WV = 380, UF = -470, UB = 290, ZB = -260, PILA = 220, MARH = 80, SLIDE = 120, LIFTM = 620, SUELO = 7;
  const ZONAS = [[-L, UF], [UF, UB], [UB, L]];
  const DOL = [[640, -WV, 64, 32], [835, 150, 46, 20], [470, 120, 36, 14]];   // [u, v, radio, hondo] en la llanura
  const NOMBRES = ["mar", "emerger", "deslizar", "levantar"];
  const UD = DOL[0][0], ZC = PILA - 104, CA = 72, CB = 36;                     // la caverna del frente (centro, semiejes)
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const lomas = (u, v, ph, a) => a * (0.65 * Math.sin(u / 97 + ph) * Math.sin(v / 83 + 0.7 * ph) + 0.35 * Math.sin(u / 41 + v / 57 + 2 * ph));
  const dolina = (u, v) => { let h = 0; for (const [cu, cv, r, d] of DOL) { const q = Math.hypot(u - cu, v - cv) / r; if (q < 1) h -= d * (1 - q * q) * (1 - q * q); } return h; };
  // el relieve de hoy (m sobre el techo de la pila) en cada zona: 0 sur, 1 bloque, 2 llanura
  const relieve = (z, u, v, ph) => z === 2 ? lomas(u, v, ph, 5) + dolina(u, v) : lomas(u, v, ph + z, z === 1 ? 10 : 6);
  const escalera = (f) => f - Math.sin(TAU * 3 * f) / (TAU * 3);              // baja a pasos: intermitente, nunca de golpe
  MAQ.PLATAFORMACALIZA = { L, WV, UF, UB, ZB, PILA, MARH, SLIDE, LIFTM, ZONAS, NOMBRES, relieve, escalera, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.plataformacaliza = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const oscuro = ES.modo === 1, noche = !!ES.noche;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const cono = new THREE.ConeGeometry(1, 1, 8).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cCalA = tonos.arena.clone().lerp(tonos.muro, 0.4).multiplyScalar(oscuro ? 1.0 : 0.98);
      const cCalB = tonos.muro.clone().lerp(C("tierra_media", "secundario"), 0.22).lerp(tonos.asfalto, 0.12).multiplyScalar(oscuro ? 0.9 : 0.8);
      const cFresca = cCalA.clone().lerp(tonos.muro, 0.3).multiplyScalar(1.1);
      const cBase = tonos.asfalto.clone().lerp(tonos.muro, 0.3).lerp(C("tierra_media", "secundario"), 0.15).multiplyScalar(oscuro ? 0.8 : 0.62);
      const cSuelo = C("tierra_media", "secundario").lerp(tonos.asfalto, 0.4).multiplyScalar(0.72);
      const cLodo = tonos.arena.clone().lerp(tonos.agua, 0.22).multiplyScalar(0.95);
      const cMar = tonos.agua.clone();
      const cSelva = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 0.85 : 0.58);
      const cPasto = tonos.campo.clone().lerp(tonos.arena, 0.35).lerp(C("tierra_alta", "secundario"), 0.18);
      const cPasto2 = cPasto.clone().lerp(tonos.verde, 0.25).multiplyScalar(0.88);
      const cRocaC = tonos.muro.clone().lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 1.05 : 1.0);
      const cDol = C("tierra_media", "secundario").lerp(tonos.muro, 0.4).multiplyScalar(0.7);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.2 : 0.78);
      const cCopa2 = tonos.verde.clone().lerp(tonos.campo, 0.35).multiplyScalar(oscuro ? 1.25 : 0.86);
      const cPalma = tonos.campo.clone().lerp(tonos.verde, 0.55).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cPino = tonos.verde.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 1.1 : 0.7);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cGrieta = cHueco.clone().lerp(cCalB, 0.25);
      const cGota = tonos.agua.clone().lerp(C("costa", "secundario"), 0.35).multiplyScalar(oscuro ? 1.4 : 1.15);
      const cAcento = C("acento", "secundario");
      const cLinea = tonos.linea.clone().multiplyScalar(oscuro ? 1 : 0.8);
      const evs = (ctx.M && ctx.M.eventos) || [];

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), N = clamp(p.capas | 0, 3, 8), T = PILA / N;
        const LIFT = LIFTM * clamp(p.alto_bloque, 0.3, 1), SEL = clamp(p.selva, 0, 1), VM = clamp(p.vegetacion_meseta, 0, 1);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y) - 0.8 * M;
        const E = (u, v, z) => [p.x + (u * ux - v * uy) * M, y0 + (z - ZB) * M, -(p.y + (u * uy + v * ux) * M)];
        const wN = (a, b, c) => [a * ux - b * uy, c, -(a * uy + b * ux)];        // normal local (u, v, z) → mundo
        const dV = [-uy * M, 0, -ux * M];                                         // un metro hacia +v, en el mundo
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); const m = malla.poner(acc, mat, orden); m.userData.mat = mat; return m; };
        // una rejilla R × C de vértices (en cero) con sus triángulos; se llena después
        const rejilla = (acc, R, Cn) => {
          const q0 = acc.pos.length / 3;
          for (let i = 0; i < R * Cn; i++) { acc.pos.push(0, 0, 0); acc.col.push(0, 0, 0); }
          for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) { const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1; acc.idx.push(a, c, b, b, c, d); }
          return { q0, R, Cn };
        };
        const solido = (acc, arr, P, rx, ry, rz, rot, col, inc) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color(), ia = inc || 0, ci = Math.cos(ia), si = Math.sin(ia);
          for (let i = 0; i < arr.length; i += 9) {
            const w = [];
            for (let j = 0; j < 9; j += 3) {
              let x = arr[i + j] * rx, y = arr[i + j + 1] * ry, z = arr[i + j + 2] * rz;
              if (ia) { const x2 = x * ci - y * si, y2 = x * si + y * ci; x = x2; y = y2; }
              w.push([P[0] + (x * cr - z * sr) * M, P[1] + y * M, P[2] + (x * sr + z * cr) * M]);
            }
            const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
            const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
            const q = acc.pos.length / 3;
            for (const x of w) { acc.pos.push(x[0], x[1], x[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const poli = (acc, pts, col, n, v) => {        // un abanico plano en la cara del frente: pts [[u, z], …] (convexo)
          const l = sombra(...n), q = acc.pos.length / 3;
          for (const [u, z] of pts) { acc.pos.push(...E(u, v, z)); acc.col.push(col.r * l, col.g * l, col.b * l); }
          for (let i = 1; i + 1 < pts.length; i++) acc.idx.push(q, q + i, q + i + 1);
        };
        const nF = wN(0, -1, 0), nB = wN(0, 1, 0), nS = wN(-1, 0, 0), nN = wN(1, 0, 0);

        // ================= las tres zonas: tapa y cuatro caras, posiciones y colores por cuadro (dependen de las fases)
        const NBA = 5, NBd = N + 1 + NBA, RW = 2 * NBd;          // bandas: basamento (5), capas, suelo
        const zonas = ZONAS.map(([u0, u1], z) => {
          const acc = malla.nueva();
          const nu = Math.ceil((u1 - u0) / 8), nv = Math.ceil(2 * WV / 10);
          const top = rejilla(acc, nv + 1, nu + 1);
          const caras = [];
          const cara = (pts, n) => caras.push({ pts, n, g: rejilla(acc, RW, pts.length) });
          const nuF = Math.ceil((u1 - u0) / 6), nvE = Math.ceil(2 * WV / 10);
          const alo = (v) => Array.from({ length: nuF + 1 }, (_, i) => [u0 + (u1 - u0) * i / nuF, v]);
          const ancho = (u) => Array.from({ length: nvE + 1 }, (_, j) => [u, -WV + 2 * WV * j / nvE]);
          cara(alo(-WV), nF); cara(alo(WV), nB); cara(ancho(u0), nS); cara(ancho(u1), nN);
          const m = poner(acc, { desfase: 0, textura: 0.3 }, 2);
          return { z, u0, u1, nu, nv, top, caras, m, memo: "" };
        });
        const colCapa = (k, u, z, S, fila) => {
          const n1 = ruido(u, z * 3, 40, 3 + k), base = (k & 1) ? cCalB : cCalA;
          const c = base.clone().multiplyScalar(0.9 + 0.14 * n1 - (fila ? 0 : 0.05));
          if (S.mar < 1 && k === Math.min(N - 1, Math.floor(S.dep / T))) c.lerp(cFresca, 0.45);
          return c;
        };
        const llenarZona = (Z, S) => {
          const key = [S.dep, S.kr, Z.z === 1 ? S.lift : 0, S.kM, S.sumergido ? 1 : 0, S.mar < 1 ? Math.floor(S.dep / T) : -1].map((x) => (+x).toFixed(2)).join(",");
          if (key === Z.memo) return; Z.memo = key;
          const g = Z.m.geometry, P = g.attributes.position.array, Cc = g.attributes.color.array;
          const lift = Z.z === 1 ? S.lift : 0, soil = SUELO * S.kr;
          const ht = (u, v) => S.dep + S.kr * relieve(Z.z, u, v, ph);
          const put = (i, pos, c, l) => { P.set(pos, i * 3); Cc[i * 3] = c.r * l; Cc[i * 3 + 1] = c.g * l; Cc[i * 3 + 2] = c.b * l; };
          // la tapa
          const { q0, R, Cn } = Z.top, H = new Float32Array(R * Cn);
          for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) { const u = Z.u0 + (Z.u1 - Z.u0) * j / (Cn - 1), v = -WV + 2 * WV * i / (R - 1); H[i * Cn + j] = ht(u, v); }
          const du = (Z.u1 - Z.u0) / (Cn - 1), dv = 2 * WV / (R - 1);
          for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
            const u = Z.u0 + du * j, v = -WV + dv * i, h = H[i * Cn + j];
            const hx = (H[i * Cn + Math.min(Cn - 1, j + 1)] - H[i * Cn + Math.max(0, j - 1)]) / (2 * du), hy = (H[Math.min(R - 1, i + 1) * Cn + j] - H[Math.max(0, i - 1) * Cn + j]) / (2 * dv);
            const nl = Math.hypot(hx, hy, 1), w = wN(-hx / nl, -hy / nl, 1 / nl), l = sombra(w[0], w[1], w[2]);
            const n1 = ruido(u, v, 120, 11), n2 = ruido(u, v, 30, 12);
            let c;
            if (S.sumergido) c = cLodo.clone().multiplyScalar(0.92 + 0.1 * n2);
            else {
              c = cSelva.clone().multiplyScalar(0.9 + 0.18 * n1);
              if (Z.z === 1 && S.kM > 0) {
                const m = cPasto.clone().lerp(cPasto2, liso(0.4, 0.75, n1)).lerp(cRocaC, 0.55 * liso(0.6, 0.85, n2));
                c.lerp(m, S.kM);
              }
              const rel = relieve(Z.z, u, v, ph);
              if (Z.z === 2 && rel < -3) c.lerp(cDol, 0.75 * liso(-3, -14, rel) * S.kr);
              c.lerp(cLodo, 1 - liso(0.2, 0.9, S.kr));
            }
            put(q0 + i * Cn + j, E(u, v, h + lift), c, l);
          }
          // las caras: basamento, capas y el suelo delgado, cada banda con sus dos filas
          for (const F of Z.caras) {
            const l = sombra(F.n[0], F.n[1], F.n[2]), { q0: f0, Cn: FC } = F.g;
            F.pts.forEach(([u, v], j) => {
              const h = ht(u, v), hs = h - soil, nb = ruido(u, 0, 60, 13);
              for (let b = 0; b < NBd; b++) {
                let zb, zt, cb, ct, lb = lift, lt = lift;
                if (b < NBA) {             // el basamento: más viejo y oscuro, en vetas que se estiran cuando el bloque sube
                  zb = ZB + (0 - ZB) * b / NBA; zt = ZB + (0 - ZB) * (b + 1) / NBA; lb = lift * b / NBA; lt = lift * (b + 1) / NBA;
                  const k = 0.66 + 0.1 * (b & 1) + 0.06 * b + 0.12 * ruido(u + 37 * b, 0, 45, 13 + b);
                  cb = cBase.clone().multiplyScalar(k * (b === 0 ? 0.85 : 1)); ct = cBase.clone().multiplyScalar(k + 0.08);
                  zt = Math.min(zt, hs); zb = Math.min(zb, hs);
                }
                else if (b < NBA + N) { const k = b - NBA; zb = Math.min(k * T, hs); zt = Math.min((k + 1) * T, hs); cb = colCapa(k, u, zb, S, 0); ct = colCapa(k, u, zt, S, 1); }
                else { zb = hs; zt = h; cb = cSuelo.clone().multiplyScalar(0.85 + 0.25 * ruido(u, 1, 9, 14)); ct = cb.clone().multiplyScalar(1.12); }
                put(f0 + (2 * b) * FC + j, E(u, v, zb + lb), cb, l);
                put(f0 + (2 * b + 1) * FC + j, E(u, v, zt + lt), ct, l);
              }
            });
          }
          g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
        };

        // ================= el mar: una caja de agua translúcida del techo de la pila al nivel (por cuadro)
        const accA = malla.nueva(), AN = 28, AV = 10;
        const aTop = rejilla(accA, AV + 1, AN + 1);
        const aCar = [[alo2(-WV), nF], [alo2(WV), nB], [anc2(-L), nS], [anc2(L), nN]].map(([pts, n]) => ({ pts, n, g: rejilla(accA, 2, pts.length) }));
        function alo2(v) { return Array.from({ length: AN + 1 }, (_, i) => [-L + 2 * L * i / AN, v]); }
        function anc2(u) { return Array.from({ length: AV + 1 }, (_, j) => [u, -WV + 2 * WV * j / AV]); }
        const mAgua = poner(accA, { alfa: oscuro ? 0.6 : 0.52, desfase: 2 }, 7);
        const llenarAgua = (S, t) => {
          const g = mAgua.geometry, P = g.attributes.position.array, Cc = g.attributes.color.array;
          const put = (i, pos, c, l) => { P.set(pos, i * 3); Cc[i * 3] = c.r * l; Cc[i * 3 + 1] = c.g * l; Cc[i * 3 + 2] = c.b * l; };
          const ola = (u, v) => 1.4 * Math.sin(u / 37 + v / 53 + t * 1.3) * Math.sin(v / 29 - t * 0.9);
          { const { q0, R, Cn } = aTop, l = sombra(0, 1, 0);
            for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) { const u = -L + 2 * L * j / (Cn - 1), v = -WV + 2 * WV * i / (R - 1);
              put(q0 + i * Cn + j, E(u, v, S.W + ola(u, v)), cMar.clone().multiplyScalar(0.95 + 0.08 * ruido(u, v, 90, 15)), l); } }
          for (const F of aCar) { const l = sombra(...F.n), { q0, Cn } = F.g;
            F.pts.forEach(([u, v], j) => { put(q0 + j, E(u, v, S.dep + 0.5), cMar.clone().lerp(cLodo, 0.2).multiplyScalar(0.8), l); put(q0 + Cn + j, E(u, v, S.W + ola(u, v)), cMar, l); }); }
          g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
        };

        // ================= la caverna del frente (en la llanura): el techo hundido, la cámara oscura y el agua del fondo
        const accCv = malla.nueva(), vC = -WV - 0.8;
        { const hTop = PILA + relieve(2, UD, -WV, ph);
          const elip = [];
          for (let i = 0; i < 40; i++) { const a = TAU * i / 40, s = Math.sin(a); elip.push([UD + CA * Math.cos(a) * (1 + 0.07 * Math.sin(3 * a + ph)), ZC + CB * s * (s > 0 ? 1 : 0.75)]); }
          poli(accCv, elip, cHueco, nF, vC);
          // la chimenea del hundimiento: del fondo de la dolina al techo de la cámara
          const ch = [[UD - 16, hTop + 1], [UD + 14, hTop + 1], [UD + 22, ZC + CB * 0.6], [UD - 24, ZC + CB * 0.6]];
          poli(accCv, ch, cHueco, nF, vC);
          // el agua en el fondo de la cámara
          const zw = ZC - CB * 0.75 * 0.4, ag = elip.filter(([, z]) => z < zw);
          const ex = Math.sqrt(Math.max(0, 1 - Math.pow((zw - ZC) / (CB * 0.75), 2))) * CA;
          poli(accCv, [[UD + ex, zw], ...ag.sort((a, b) => b[0] - a[0]), [UD - ex, zw]], cGota.clone().lerp(cMar, 0.5).multiplyScalar(0.8), nF, vC - 0.4);
          // los bloques del techo caído, al pie de la chimenea
          for (let k = 0; k < 7; k++) { const bu = UD - 28 + 56 * hz(k, 80), bz = zw + 2 + 8 * hz(k, 81), rr = 5 + 6 * hz(k, 82), pts = [];
            for (let i = 0; i < 6; i++) { const a = TAU * i / 6 + hz(k, 83); pts.push([bu + rr * Math.cos(a), bz + rr * 0.7 * Math.sin(a)]); }
            poli(accCv, pts, cCalB.clone().multiplyScalar(0.55 + 0.25 * hz(k, 84)), nF, vC - 0.6); }
        }
        const mCueva = poner(accCv, { desfase: 3 }, 4);

        // ================= las grietas del canto (llanura) por donde baja el agua
        const GRI = [];
        { const accG = malla.nueva(), vG = -WV - 0.6;
          const linea = (pts, w) => {                     // una cinta de ancho w en la cara del frente, pts [[u, z], …]
            const l = sombra(...nF);
            for (let i = 0; i + 1 < pts.length; i++) {
              const [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1, ox = -dz / n * w / 2, oz = dx / n * w / 2;
              const q = accG.pos.length / 3;
              for (const [u, z] of [[a[0] + ox, a[1] + oz], [a[0] - ox, a[1] - oz], [b[0] - ox, b[1] - oz], [b[0] + ox, b[1] + oz]]) { accG.pos.push(...E(u, vG, z)); accG.col.push(cGrieta.r * l, cGrieta.g * l, cGrieta.b * l); }
              accG.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
          };
          const defs = [[372, 120], [505, 92], [738, 0], [898, 140]];
          defs.forEach(([gu, hondo], k) => {
            const zt = PILA + relieve(2, gu, -WV, ph) - 1, pts = [[gu, zt]];
            if (hondo === 0) { pts.push([gu - 6, zt - 26], [gu - 18, zt - 52], [UD + CA * 0.72, ZC + CB * 0.55]); }
            else { const nS_ = 5; for (let s = 1; s <= nS_; s++) pts.push([gu + (hz(k, 90 + s) - 0.5) * 16, zt - hondo * s / nS_]); }
            linea(pts, 2.6);
            GRI.push(pts);
          });
          GRI.mesh = poner(accG, { desfase: 3 }, 4);
        }

        // ================= la vegetación (se arma sobre el relieve de hoy; aparece al emerger)
        const vegs = [];
        const enDolina = (u, v) => { for (const [cu, cv, rr] of DOL) if (Math.hypot(u - cu, v - cv) < rr * 1.05) return true; return false; };
        const arbol = (acc, u, v, z, i, k0, esc) => {
          const B = E(u, v, z - 1), alto_ = (15 + 10 * hz(i, k0)) * esc, rc = (8 + 5 * hz(i, k0 + 1)) * esc;
          const col = (hz(i, k0 + 2) < 0.6 ? cCopa : cCopa2).clone().multiplyScalar(0.82 + 0.3 * hz(i, k0 + 3));
          solido(acc, oct, [B[0], B[1] + alto_ * 0.25 * M, B[2]], 1.1, alto_ * 0.3, 1.1, 0, cTronco);
          solido(acc, ico, [B[0], B[1] + alto_ * 0.66 * M, B[2]], rc, alto_ * 0.36, rc * (0.85 + 0.3 * hz(i, k0 + 4)), TAU * hz(i, k0 + 5), col);
        };
        const palma = (acc, u, v, z, i) => {
          const B = E(u, v, z - 1), alto_ = 16 + 8 * hz(i, 60), inc = (hz(i, 61) - 0.5) * 0.25, rot = TAU * hz(i, 62);
          solido(acc, oct, [B[0], B[1] + alto_ * 0.5 * M, B[2]], 0.7, alto_ * 0.5, 0.7, rot, cTronco, inc);
          const top = [B[0] + Math.cos(rot) * Math.sin(inc) * alto_ * M, B[1] + alto_ * M, B[2] + Math.sin(rot) * Math.sin(inc) * alto_ * M];
          for (let f = 0; f < 7; f++) {
            const a = TAU * f / 7 + rot, c = cPalma.clone().multiplyScalar(0.85 + 0.25 * hz(i * 7 + f, 63));
            solido(acc, oct, [top[0] + Math.cos(a) * 4.5 * M, top[1] - 1.6 * M, top[2] + Math.sin(a) * 4.5 * M], 5.2, 0.5, 1.3, -a, c, -0.35);
          }
        };
        const pino = (acc, u, v, z, i) => {
          const B = E(u, v, z - 0.5), alto_ = 12 + 9 * hz(i, 70), rr = 2.6 + 1.4 * hz(i, 71), c = cPino.clone().multiplyScalar(0.85 + 0.3 * hz(i, 72));
          solido(acc, oct, [B[0], B[1] + alto_ * 0.15 * M, B[2]], 0.6, alto_ * 0.16, 0.6, 0, cTronco);
          solido(acc, cono, [B[0], B[1] + alto_ * 0.45 * M, B[2]], rr * 1.3, alto_ * 0.55, rr * 1.3, TAU * hz(i, 73), c);
          solido(acc, cono, [B[0], B[1] + alto_ * 0.75 * M, B[2]], rr * 0.9, alto_ * 0.45, rr * 0.9, TAU * hz(i, 74), c.clone().multiplyScalar(1.08));
        };
        const sembrar = (z, nMax, cada) => {
          const [u0, u1] = ZONAS[z], acc = malla.nueva();
          for (let i = 0, k = 0; i < nMax * 4 && k < nMax; i++) {
            const u = u0 + 10 + (u1 - u0 - 20) * hz(i + z * 9973, 20), v = -WV + 10 + (2 * WV - 20) * hz(i + z * 9973, 21);
            if (cada(acc, u, v, i + z * 9973, PILA + relieve(z, u, v, ph))) k++;
          }
          return acc;
        };
        const selvaEn = (z, n, palmas) => sembrar(z, n, (acc, u, v, i, h) => {
          if (enDolina(u, v)) return false;
          if (hz(i, 22) > 0.55 + 0.45 * ruido(u, v, 90, 23)) return false;
          if (palmas && hz(i, 24) < 0.07) palma(acc, u, v, h, i); else arbol(acc, u, v, h, i, 30, hz(i, 25) < 0.08 ? 1.35 : 1);
          return true;
        });
        vegs.push({ m: poner(selvaEn(0, Math.round(420 * SEL), true), {}, 3), z: 0, cual: "selva" });
        vegs.push({ m: poner(selvaEn(1, Math.round(520 * SEL), true), {}, 3), z: 1, cual: "selva" });
        vegs.push({ m: poner(selvaEn(2, Math.round(1150 * SEL), true), {}, 3), z: 2, cual: "selva" });
        // el bloque alzado: manchones de pino y rocas claras entre el pasto
        { const acc = sembrar(1, Math.round(380 * VM) + 260, (acc_, u, v, i, h) => {
            if (hz(i, 40) < 0.4) {        // roca clara
              const s = 2.2 + 3.5 * hz(i, 41), B = E(u, v, h);
              solido(acc_, ico, [B[0], B[1] + s * 0.15 * M, B[2]], s * (1 + 0.5 * hz(i, 42)), s * 0.45, s, TAU * hz(i, 43), cRocaC.clone().multiplyScalar(0.85 + 0.25 * hz(i, 44)));
              return true;
            }
            if (VM <= 0 || ruido(u, v, 70, 45) < 0.58 - 0.12 * VM) return false;   // los pinos van en manchones
            pino(acc_, u, v, h, i); return true;
          });
          vegs.push({ m: poner(acc, {}, 3), z: 1, cual: "meseta" }); }

        // ================= la traza de la falla (sobre la tapa del sur, al borde) y las flechas
        let mTraza = null;
        { const acc = malla.nueva(), P = [[], []], l = sombra(0, 1, 0);
          for (let j = 0; j <= 40; j++) { const v = -WV + 2 * WV * j / 40;
            for (const [k, uu] of [[0, UF - 9], [1, UF - 1]]) { P[k].push(E(uu, v, PILA + relieve(0, uu, v, ph) + 1.2)); } }
          const q0 = acc.pos.length / 3;
          for (const fila of P) for (const x of fila) { acc.pos.push(...x); acc.col.push(cLinea.r * l, cLinea.g * l, cLinea.b * l); }
          for (let j = 0; j < 40; j++) { const a = q0 + j, b = a + 1, c = q0 + 41 + j, d = c + 1; acc.idx.push(a, c, b, b, c, d); }
          mTraza = poner(acc, { desfase: 3 }, 4); }
        const flecha = (acc, u, va, vb, z, w, col) => {      // flecha plana horizontal de va a vb (a lo largo de v), a la altura z
          const s = Math.sign(vb - va), vh = vb - s * w * 1.6, l = sombra(0, 1, 0), q = acc.pos.length / 3;
          for (const [uu, vv] of [[u - w / 2, va], [u + w / 2, va], [u + w / 2, vh], [u - w / 2, vh], [u - w * 1.4, vh], [u + w * 1.4, vh], [u, vb]]) { acc.pos.push(...E(uu, vv, z)); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3, q + 4, q + 5, q + 6);
        };
        const flechaV = (acc, u, v, za, zb, w, col) => {     // flecha vertical delante de la cara del frente
          const zh = zb - w * 1.6, l = sombra(...nF), q = acc.pos.length / 3;
          for (const [uu, zz] of [[u - w / 2, za], [u + w / 2, za], [u + w / 2, zh], [u - w / 2, zh], [u - w * 1.4, zh], [u + w * 1.4, zh], [u, zb]]) { acc.pos.push(...E(uu, v, zz)); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3, q + 4, q + 5, q + 6);
        };
        const fl = [];
        { const a = malla.nueva(); flecha(a, UF - 95, 170, -200, PILA + 48, 26, cAcento); flecha(a, -860, 120, -150, PILA + 48, 20, cAcento); fl.push({ m: poner(a, { alfa: 0.92, desfase: 4 }, 12), z: 0, de: "deslizar" }); }
        { const a = malla.nueva(); flecha(a, UF + 95, -170, 200, PILA + 48, 26, cAcento); flecha(a, 640, -120, 150, PILA + 48, 20, cAcento); fl.push({ m: poner(a, { alfa: 0.92, desfase: 4 }, 12), z: 2, de: "deslizar" }); }
        { const a = malla.nueva(); flecha(a, UF + 120, 0, 150, PILA + 48, 22, cAcento); fl.push({ m: poner(a, { alfa: 0.92, desfase: 4 }, 12), z: 1, de: "deslizar", sube: true }); }
        { const a = malla.nueva(); for (const uu of [UF + 170, (UF + UB) / 2, UB - 170]) flechaV(a, uu, -WV - 30, -140, 60, 34, cAcento); fl.push({ m: poner(a, { alfa: 0.92, desfase: 4 }, 12), z: 1, de: "levantar", sube: true }); }

        // ================= lo que se mueve: el sedimento que cae en el mar y las gotas por las grietas
        const uPx = { value: 1 }, puntos = [];
        const mkPts = (n, col, alfa, orden) => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: col.clone() }, uK: { value: alfa } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 40.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * (1.0 - smoothstep(0.6, 1.0, r)); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); puntos.push(mat); return { g, m };
        };
        const NSED = 900, SED = mkPts(NSED, cFresca, 0.85, 8), sed = [];
        for (let i = 0; i < NSED; i++) sed.push({ u: -L + 20 + (2 * L - 40) * hz(i, 50), v: -WV + 10 + (2 * WV - 20) * hz(i, 51), f: hz(i, 52), per: 5 + 4 * hz(i, 53), s: 4 + 3 * hz(i, 54) });
        const GxN = 5, gotas = [];
        GRI.forEach((pts, k) => { const lens = [0]; for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
          for (let j = 0; j < GxN; j++) gotas.push({ pts, lens, f: (j + 0.4 * hz(k * 13 + j, 55)) / GxN, per: 3.2 + 1.6 * hz(k, 56) }); });
        // y las gotas que caen del techo hundido al agua de la cámara
        for (let j = 0; j < 4; j++) { const uu = UD - 10 + 20 * hz(j, 57), zt = ZC + CB * 0.6, zb = ZC - CB * 0.75 * 0.4;
          gotas.push({ pts: [[uu, zt], [uu, zb]], lens: [0, zt - zb], f: j / 4 + 0.1 * hz(j, 58), per: 1.6 + 0.6 * hz(j, 59) }); }
        const GOT = mkPts(gotas.length, cGota, noche ? 1 : 0.95, 8);

        const st = { id: p.id, M, mats, uPx, zonas, mAgua, mCueva, mGri: GRI.mesh, vegs, mTraza, fl, SED, sed, GOT, gotas, E, dV, LIFT, N, T, llenarZona, llenarAgua };
        // el estado de las fases (lo leen sus eventos; una sola cuenta)
        const pres = {}; for (const n of NOMBRES) pres[n] = evs.some((e) => e && e.tipo === "fase" && e.pieza === p.id && e.nombre === n);
        st.estado = (t) => {
          const F = (n) => (ctx.cuadro ? ctx.fase(p.id, n) : 0);
          const hay = NOMBRES.map((n) => pres[n] || (ctx.cuadro ? ctx.faseEscrita(p.id, n) : false)), alguna = hay.some(Boolean);
          const v = NOMBRES.map((n, k) => hay[k] ? F(n) : (!alguna || hay.slice(k + 1).some(Boolean)) ? 1 : 0);
          for (let k = 3; k > 0; k--) if (v[k] > 0) for (let j = 0; j < k; j++) v[j] = 1;
          const [mar, emerger, deslizar, levantar] = v;
          const dep = PILA * mar, ZM = PILA + MARH, W = ZM - (ZM - (PILA - 30)) * escalera(emerger);
          const sumergido = W > dep + 0.3;
          return { mar, emerger, deslizar, levantar, dep, W, sumergido, kr: liso(0.78, 1, emerger), veg: emerger >= 0.94,
            s: SLIDE * liso(0, 1, deslizar), lift: LIFT * liso(0, 1, levantar), kM: liso(0.3, 0.8, levantar), hoy: !alguna };
        };
        MAQ.PLATAFORMACALIZA.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        const S = s.estado(t);
        const desl = (z) => (z === 0 ? -S.s : S.s);
        const off = (m, z, sube) => { const d = desl(z); m.position.set(s.dV[0] * d, (sube ? S.lift * s.M : 0), s.dV[2] * d); };
        for (const Z of s.zonas) { s.llenarZona(Z, S); off(Z.m, Z.z, false); }
        // el mar
        s.mAgua.visible = S.sumergido;
        if (S.sumergido) s.llenarAgua(S, t);
        // la caverna, las grietas, la traza: solo con la tierra afuera
        const karst = S.kr > 0.97 && !S.sumergido;
        if (s.mCueva) { s.mCueva.visible = karst; off(s.mCueva, 2, false); }
        if (s.mGri) { s.mGri.visible = karst; off(s.mGri, 2, false); }
        if (s.mTraza) { s.mTraza.visible = karst && S.deslizar > 0; off(s.mTraza, 0, false); }
        for (const V of s.vegs) {
          if (!V.m) continue;
          V.m.visible = S.veg && (V.z !== 1 || (V.cual === "selva" ? S.kM < 0.5 : S.kM >= 0.5));
          off(V.m, V.z, V.z === 1);
        }
        for (const f of s.fl) {
          if (!f.m) continue;
          const x = f.de === "deslizar" ? S.deslizar : S.levantar, a = liso(0, 0.06, x) * (1 - liso(0.94, 1, x));
          f.m.visible = a > 0.01 && !S.hoy; f.m.userData.mat.uniforms.uAlfa.value = 0.92 * a; off(f.m, f.z, !!f.sube);
        }
        // el sedimento: cae del nivel del mar al techo de la pila mientras se apilan las capas
        { const g = s.SED.g, P = g.attributes.position.array, A = g.attributes.aA.array, Sz = g.attributes.aS.array;
          const k = S.sumergido ? liso(0, 0.04, S.mar) * (1 - liso(0.96, 1, S.mar)) : 0;
          s.SED.m.visible = k > 0.01;
          if (k > 0.01) {
            s.sed.forEach((q, i) => { const f = ((q.f + t / q.per) % 1 + 1) % 1, z = S.W - 4 - f * (S.W - 4 - S.dep);
              P.set(s.E(q.u + 6 * Math.sin(t * 0.7 + i), q.v, z), i * 3); A[i] = k * liso(0, 0.12, f) * (1 - liso(0.88, 1, f)); Sz[i] = q.s * s.M; });
            g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true; g.attributes.aS.needsUpdate = true;
          }
        }
        // las gotas por las grietas (con la tierra afuera)
        { const g = s.GOT.g, P = g.attributes.position.array, A = g.attributes.aA.array, Sz = g.attributes.aS.array;
          s.GOT.m.visible = karst;
          if (karst) {
            const d = S.s;
            s.gotas.forEach((q, i) => {
              const f = ((q.f + t / q.per) % 1 + 1) % 1, tot = q.lens[q.lens.length - 1], x = f * tot;
              let j = 1; while (j < q.lens.length - 1 && q.lens[j] < x) j++;
              const a = q.pts[j - 1], b = q.pts[j], w = (x - q.lens[j - 1]) / Math.max(1e-6, q.lens[j] - q.lens[j - 1]);
              const W = s.E(a[0] + (b[0] - a[0]) * w, -WV - 2, a[1] + (b[1] - a[1]) * w);
              P.set([W[0] + s.dV[0] * d, W[1], W[2] + s.dV[2] * d], i * 3);
              A[i] = liso(0, 0.1, f) * (1 - liso(0.9, 1, f)); Sz[i] = 4.5 * s.M;
            });
            g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true; g.attributes.aS.needsUpdate = true;
          }
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
