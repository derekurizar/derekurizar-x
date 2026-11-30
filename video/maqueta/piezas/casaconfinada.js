// Pieza «casaconfinada» (ficha: casaconfinada.json; reglas: scripts/maqueta_tipos/casaconfinada.py): un lote GENÉRICO de
// pueblo del altiplano (esquema, no a escala, sin lugar real) con dos casas vecinas de una planta. Centrada en `lugar` y
// orientada por `rumbo` (u: de la confinada a la de adobe; v: hacia el fondo; la calle en −v, los frentes la miran).
// METROS × `tamano`; z = altura sobre el piso del lote.
// - LA CONFINADA: muros de block (40 × 20 cm, 15 de ancho) en paños entre mochetas (esquinas, intersecciones y bordes de
//   vanos, cada ≤ 2.5 m) y soleras al pie, a media altura y en el remate. En obra: una mocheta en formaleta, otra con su
//   armado a la vista; el remate del frente colado en su formaleta, el de la izquierda en formaleta sin colar y los demás
//   con las varillas y los estribos a la vista; burros con tablón, block apilado, arena, sacos, tonel, varillas, mesa de
//   armado, carretilla. Terminada: todo colado, techo de lámina, puerta y ventanas (con refuerzo_visible, las varillas
//   dibujadas sobre las caras de mochetas y soleras: un rayo X de maqueta).
// - LA DE ADOBE: muros gruesos de adobe sin cocer (hiladas de bloques en tono tierra), sin mochetas ni soleras de concreto;
//   soleras y vigas de madera que cargan sobre el adobe y un techo pesado de teja (canal y cobija, cumbrera).
// - ALREDEDOR: casas genéricas (adobe y teja o block y lámina), la calle de tierra con rodadas, árboles, albañiles y vecinos.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. La misma traza vive en casaconfinada.py.
(function (MAQ) {
  const TAU = 2 * Math.PI, BASE = 0.1, R = 42;
  const U0 = -11, U1 = -2, V0 = 0, V1 = 7, T = 0.15, MW = 0.2;     // la confinada
  const A0 = 2, A1 = 10, B0 = 0.5, B1 = 6.5, TA = 0.4, HA = 2.3;   // la de adobe
  const MV = [0, 2.33, 4.67, 7];
  const MUROS = [   // eje, coordenada fija, mochetas a lo largo, vanos [s0, s1, z0, z1]
    { ax: "u", c: V0, m: [-11, -8.75, -6.5, -4.25, -3.2, -2], vanos: [[-3.1, -2.1, 0.2, 2.1], [-8.2, -7.05, 1.4, 2.2]] },
    { ax: "u", c: V1, m: [-11, -8.75, -6.5, -4.25, -2], vanos: [] },
    { ax: "v", c: U0, m: MV, vanos: [] },
    { ax: "v", c: U1, m: MV, vanos: [[3.0, 4.0, 1.4, 2.2]] },
    { ax: "v", c: -6.5, m: MV, vanos: [[3.05, 3.95, 0.2, 2.1]] },
  ];
  // (u, v, ancho, fondo, hacia dónde mira). Las que salen de adobe (hz(i, 61) < 0.5) se publican como «adobe-2…» en
  // casaconfinada.py (CASAS y adobes_alrededor: la misma lista y el mismo azar; m516)
  const CASAS = [[18, 1.5, 7, 6, 1], [-21, 1, 6.5, 6, 1], [27, 0.5, 6, 5.5, 1], [-30, 0.5, 6, 5.5, 1], [0, 16, 7, 6, 1], [-14, 18, 6, 5.5, 1],
    [14, 17, 7, 6, 1], [28, -18, 6, 6, -1], [-26, -18, 6.5, 6, -1], [-27, 14, 6, 5.5, 1], [27, 14, 6, 5.5, 1], [15, -17.5, 6.5, 6, -1],
    [-12, -18, 7, 6, -1], [2, -18.5, 8, 6.5, -1], [-8, -28, 6, 5.5, -1], [8, -28.5, 6.5, 5.5, -1], [-20, -28, 6, 5, -1],
    [21, -28, 6, 5, -1], [0, 27, 6.5, 5.5, 1], [-16, 28, 6, 5, 1]];
  const ARBOLES = [[11.6, 9.5], [-18.5, 10.5], [22, 8], [-8, 11], [33, 6], [-36, 7], [8, -23.5], [-15, -23.5], [24, -23], [-31, -24], [36, -13], [-37, -14]];
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.casaconfinada = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cTierra = C("tierra_alta").lerp(tonos.pavimento, 0.3).multiplyScalar(oscuro ? 0.95 : 0.85), cTierra2 = C("tierra_media").lerp(tonos.pavimento, 0.25).multiplyScalar(0.78);
      const cCalle = C("tierra_media").lerp(tonos.calle || tonos.pavimento, 0.35).multiplyScalar(0.82), cRodada = cCalle.clone().multiplyScalar(0.72);
      const cPasto = tonos.verde.clone().lerp(tonos.campo, 0.4).multiplyScalar(oscuro ? 1 : 0.8), cPasto2 = cPasto.clone().lerp(C("tierra_media"), 0.35);
      const cBlock = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cMortero = cBlock.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.78);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.6).multiplyScalar(1.02), cConcO = cConc.clone().multiplyScalar(0.82), cConcF = cConc.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.85);
      const cVarilla = tonos.linea.clone().lerp(C("tierra_media"), 0.5).multiplyScalar(0.75);
      const cMadera = C("tierra_alta").lerp(tonos.techo, 0.45).lerp(tonos.muro, 0.15), cMaderaO = cMadera.clone().multiplyScalar(0.72);
      const cAdobe = C("tierra_media").lerp(C("tierra_alta"), 0.45).lerp(tonos.arena, 0.2), cAdobeO = cAdobe.clone().multiplyScalar(0.7);
      const cTeja = tonos.techo.clone().lerp(tonos.mal, 0.15), cTejaO = cTeja.clone().multiplyScalar(0.7);
      const cLamina = tonos.muro.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.88);
      const cHueco = tonos.asfalto.clone().multiplyScalar(0.4), cVidrio = tonos.agua.clone().lerp(tonos.linea, 0.45).multiplyScalar(0.55);
      const cLuz = C("luces", "acento"), cAcento = C("acento", "luces");
      const cArena = tonos.arena.clone().lerp(C("tierra_alta"), 0.25), cGrava = tonos.pavimento.clone().lerp(C("tierra_alta"), 0.3).multiplyScalar(0.8);
      const cSaco = tonos.muro.clone().lerp(tonos.arena, 0.3), cLlanta = tonos.asfalto.clone().multiplyScalar(0.45), cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35);
      const cTronco = C("tierra_media").lerp(tonos.asfalto, 0.4).multiplyScalar(0.7), cCopa = tonos.verde.clone().multiplyScalar(oscuro ? 0.9 : 0.7);
      const cMuroV = [tonos.muro.clone(), tonos.muro.clone().lerp(tonos.arena, 0.4), tonos.muro.clone().lerp(tonos.secundario, 0.25), cBlock.clone()];

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, obra = p.obra !== "terminada", RV = p.refuerzo_visible !== false;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (BASE + z) * M, -y]; };
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const suelo = nueva(), block = nueva(), madera = nueva(), equipo = nueva(), adobe = nueva(), teja = nueva(), casas = nueva(), focos = nueva(), verde = nueva(), verdeL = verde, verdeF = nueva();
        const moch = nueva(), sol = nueva(), rem = nueva();       // el refuerzo: tres mallas que «resaltar» enciende por separado
        const mats = [], lamparas = [];
        // ---- primitivas (luz horneada)
        const cara = (acc, P, col, ref) => {
          const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, op = {}) => {
          if (!op.sinTope) cara(acc, [E(u0, v0, z1), E(u1, v0, z1), E(u1, v1, z1), E(u0, v1, z1)], op.tope || col, [0, 1, 0]);
          cara(acc, [E(u0, v0, z0), E(u1, v0, z0), E(u1, v0, z1), E(u0, v0, z1)], op.frente || col, wd(0, -1, 0));
          cara(acc, [E(u1, v1, z0), E(u0, v1, z0), E(u0, v1, z1), E(u1, v1, z1)], col, wd(0, 1, 0));
          cara(acc, [E(u0, v1, z0), E(u0, v0, z0), E(u0, v0, z1), E(u0, v1, z1)], op.lado || col, wd(-1, 0, 0));
          cara(acc, [E(u1, v0, z0), E(u1, v1, z0), E(u1, v1, z1), E(u1, v0, z1)], op.lado || col, wd(1, 0, 0));
        };
        // caja a lo largo de un muro (s a lo largo, n de través)
        const cajaW = (acc, ax, c, s0, s1, n0, n1, z0, z1, col, op) => ax === "u" ? caja(acc, s0, s1, c + n0, c + n1, z0, z1, col, op) : caja(acc, c + n0, c + n1, s0, s1, z0, z1, col, op);
        const caraW = (acc, ax, c, nn, s0, s1, z0, z1, col) => {
          const P = ax === "u" ? (s, z) => E(s, c + nn, z) : (s, z) => E(c + nn, s, z);
          cara(acc, [P(s0, z0), P(s1, z0), P(s1, z1), P(s0, z1)], col, ax === "u" ? wd(0, Math.sign(nn), 0) : wd(Math.sign(nn), 0, 0));
        };
        const ptW = (ax, c, s, n, z) => ax === "u" ? [s, c + n, z] : [c + n, s, z];
        const cil = (acc, u, v, z0, z1, Rr, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? Rr : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + Rr * Math.cos(a0), v + Rr * Math.sin(a0), z0), E(u + Rr * Math.cos(a1), v + Rr * Math.sin(a1), z0),
              E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1)], col, wd(Math.cos(am), Math.sin(am), (Rr - Rb) / Math.max(0.1, z1 - z0))); }
          if (tapa) { const Cc = E(u, v, z1);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              cara(acc, [Cc, E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), Cc], tapa, [0, 1, 0]); } }
        };
        const tuboG = (acc, A, B, rr, col, n, tapa) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, ax = d.map((x) => x / l);
          let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]];
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n; cara(acc, [S(A, o(t0)), S(A, o(t1)), S(B, o(t1)), S(B, o(t0))], col, o((t0 + t1) / 2)); }
          if (tapa) for (const [P, s] of [[A, -1], [B, 1]]) for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n;
            cara(acc, [P, S(P, o(t0)), S(P, o(t1)), P], tapa, ax.map((x) => x * s)); }
        };
        const barra = (acc, a, b, Rr, col, n = 5, tapa = null) => tuboG(acc, E(...a), E(...b), Rr * M, col, n, tapa);
        const bxL = (acc, x0, x1, y0_, y1, z0, z1, col, op = {}) => {
          const Q = [[x0, y0_, z0], [x1, y0_, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0_, z1], [x1, y0_, z1], [x1, y1, z1], [x0, y1, z1]];
          const F = [[[3, 2, 6, 7], [0, 1, 0]], [[0, 1, 5, 4], [0, -1, 0]], [[0, 1, 2, 3], [0, 0, -1]], [[4, 5, 6, 7], [0, 0, 1]], [[0, 3, 7, 4], [-1, 0, 0]], [[1, 2, 6, 5], [1, 0, 0]]];
          for (const [q, n] of F) cara(acc, q.map((i) => Q[i]), n[1] > 0 && op.tope ? op.tope : col, n);
        };
        const tono = (c, i, k, a = 0.16) => c.clone().multiplyScalar(1 - a / 2 + a * hz(i, k));

        // ================= el suelo: anillos (calle de tierra con rodadas, lote de obra, pasto) y un faldón en la orilla
        { const NR = 46, NA = 120, q0 = suelo.pos.length / 3, l = sombra(0, 1, 0);
          const col = (u, v) => {
            const n1 = ruido(u, v, 9, 21), n2 = ruido(u, v, 1.8, 22);
            let c = cPasto.clone().multiplyScalar(0.88 + 0.18 * n2).lerp(cPasto2, Math.max(0, n1 - 0.45) * 1.2);
            const dc = Math.abs(v + 7.5);
            if (dc < 4.2) { const kc = 1 - clamp((dc - 3.4) / 0.8, 0, 1); let cc = cCalle.clone().multiplyScalar(0.9 + 0.16 * n2);
              for (const rv of [-6.3, -8.7]) cc.lerp(cRodada, 0.55 * Math.max(0, 1 - Math.abs(v - rv) / 0.45));
              c.lerp(cc, kc); }
            const lot = u > -18 && u < 11.5 && v > -3.6 && v < 10.5;
            if (lot) c.lerp(cTierra.clone().multiplyScalar(0.9 + 0.14 * n2).lerp(cTierra2, n1 * 0.5), 0.85);
            for (const h of CASAS) if (Math.abs(u - h[0]) < h[2] / 2 + 1.2 && Math.abs(v - h[1]) < h[3] / 2 + 1.2) c.lerp(cTierra2, 0.5);
            return c;
          };
          for (let j = 0; j <= NR; j++) { const rr = R * j / NR;
            for (let i = 0; i < NA; i++) { const a = TAU * i / NA, u = rr * Math.cos(a), v = rr * Math.sin(a), c = col(u, v);
              suelo.pos.push(...E(u, v, 0)); suelo.col.push(c.r * l, c.g * l, c.b * l); } }
          for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = q0 + j * NA + i, b = q0 + j * NA + (i + 1) % NA, c = a + NA, d = b + NA; suelo.idx.push(a, c, b, b, c, d); }
          for (let i = 0; i < NA; i++) { const a0 = TAU * i / NA, a1 = TAU * (i + 1) / NA;
            cara(suelo, [E(R * Math.cos(a0), R * Math.sin(a0), 0), E(R * Math.cos(a1), R * Math.sin(a1), 0), E(R * Math.cos(a1), R * Math.sin(a1), -BASE), E(R * Math.cos(a0), R * Math.sin(a0), -BASE)], cTierra2, wd(Math.cos(a0), Math.sin(a0), 0)); }
          // piedras sueltas en la calle
          for (let i = 0; i < 40; i++) { const u = -38 + 76 * hz(i, 23), v = -7.5 + 6.4 * (hz(i, 24) - 0.5), s = 0.06 + 0.12 * hz(i, 25);
            if (Math.hypot(u, v) > R - 1) continue; caja(suelo, u - s, u + s, v - s * 0.8, v + s * 0.8, 0, s * 0.7, tono(cGrava, i, 26)); } }

        // ================= LA CONFINADA
        const enVano = (W, s, z0, z1) => W.vanos.some(([a, b, za, zb]) => s > a - 0.01 && s < b + 0.01 && z1 > za + 0.01 && z0 < zb - 0.01);
        const mochPts = [];
        for (const W of MUROS) for (const s of W.m) { const [u, v] = ptW(W.ax, W.c, s, 0, 0); if (!mochPts.some((q) => Math.hypot(q[0] - u, q[1] - v) < 0.05)) mochPts.push([u, v]); }
        const HUM = [[0.2, 1.2], [1.4, 2.4]];
        MUROS.forEach((W, wi) => {
          // paños de block entre mochetas, hilada por hilada (traba corrida), con su junta de mortero
          for (let k = 0; k + 1 < W.m.length; k++) {
            const s0 = W.m[k] + MW / 2, s1 = W.m[k + 1] - MW / 2;
            for (const [za, zb] of HUM) for (let h = 0; h < 5; h++) {
              const z0 = za + h * 0.2, z1 = z0 + 0.2;
              // el alma (mortero) por tramos que esquivan los vanos
              const cortes = [s0]; for (const [a, b, va, vb] of W.vanos) if (z1 > va + 0.01 && z0 < vb - 0.01 && b > s0 && a < s1) cortes.push(a, b); cortes.push(s1);
              for (let q = 0; q + 1 < cortes.length; q += 2) if (cortes[q + 1] - cortes[q] > 0.02) cajaW(block, W.ax, W.c, cortes[q], cortes[q + 1], -T / 2 + 0.005, T / 2 - 0.005, z0, z1, cMortero);
              const off = ((h + (za > 1 ? 1 : 0) + wi) % 2) * 0.2;
              for (let s = s0 - off; s < s1 - 0.005; s += 0.4) {
                const a = Math.max(s0, s) + 0.006, b = Math.min(s1, s + 0.4) - 0.006, mid = (a + b) / 2;
                if (b - a < 0.03 || enVano(W, mid, z0, z1)) continue;
                const ib = wi * 9001 + k * 701 + h * 97 + Math.round(s * 10) + (za > 1 ? 31 : 0), c = tono(cBlock, ib, 31, 0.2);
                caraW(block, W.ax, W.c, T / 2 + 0.004, a, b, z0 + 0.006, z1 - 0.006, c);
                caraW(block, W.ax, W.c, -T / 2 - 0.004, a, b, z0 + 0.006, z1 - 0.006, c.clone().multiplyScalar(0.94));
              }
            }
          }
          // las soleras: al pie, intermedia (cortada en las puertas), dinteles sobre los vanos; el remate según la obra
          const sA = W.m[0] - MW / 2, sB = W.m[W.m.length - 1] + MW / 2, n0 = -T / 2 - 0.012, n1 = T / 2 + 0.012;
          cajaW(sol, W.ax, W.c, sA, sB, n0, n1, 0, 0.2, cConc, { tope: cConcO });
          const puertas = W.vanos.filter((q) => q[2] < 1.2);
          const cuts = [sA]; for (const q of puertas) cuts.push(q[0], q[1]); cuts.push(sB);
          for (let q = 0; q + 1 < cuts.length; q += 2) cajaW(sol, W.ax, W.c, cuts[q], cuts[q + 1], n0, n1, 1.2, 1.4, cConc, { tope: cConcO });
          for (const [a, b, , zb] of W.vanos) { cajaW(sol, W.ax, W.c, a - 0.1, b + 0.1, n0 + 0.004, n1 - 0.004, zb, 2.4, cConc, {});
            caraW(block, W.ax, W.c, T / 2 + 0.002, a, b, zb - 0.02, zb, cHueco); }
          const formado = !obra || wi === 0 || wi === 2 || !RV, colado = !obra || wi === 0;
          if (colado) cajaW(rem, W.ax, W.c, sA, sB, n0, n1, 2.4, 2.6, cConc, { tope: cConcO });
          if (obra && formado) {   // la formaleta del remate: tablas a los dos lados, barrotes y separadores encima
            for (const sg of [-1, 1]) { let i = 0;
              for (let s = sA - 0.05; s < sB + 0.05; s += 2.4, i++) { const b = Math.min(sB + 0.05, s + 2.4), na = sg * (T / 2 + 0.015), nb = sg * (T / 2 + 0.04);
                cajaW(madera, W.ax, W.c, s + 0.01, b - 0.01, Math.min(na, nb), Math.max(na, nb), 2.36, 2.68, tono(cMadera, wi * 50 + i * 2 + (sg > 0 ? 1 : 0), 33, 0.25)); }
              for (let s = sA + 0.3; s < sB; s += 0.8) { const na = sg * (T / 2 + 0.04), nb = sg * (T / 2 + 0.09);
                cajaW(madera, W.ax, W.c, s - 0.03, s + 0.03, Math.min(na, nb), Math.max(na, nb), 2.2, 2.72, cMaderaO); } }
            for (let s = sA + 0.3; s < sB; s += 0.8) cajaW(madera, W.ax, W.c, s - 0.025, s + 0.025, -T / 2 - 0.09, T / 2 + 0.09, 2.68, 2.71, cMaderaO);
          }
          if (obra && !colado && (RV || formado)) {   // el armado del remate: cuatro varillas y estribos cada 20 cm
            for (const [nn, zz] of [[-0.045, 2.45], [0.045, 2.45], [-0.045, 2.56], [0.045, 2.56]]) barra(rem, ptW(W.ax, W.c, sA + 0.02, nn, zz), ptW(W.ax, W.c, sB - 0.02, nn, zz), 0.014, cVarilla, 4);
            for (let s = sA + 0.1; s < sB - 0.05; s += 0.2) { const Q = [[-0.06, 2.43], [0.06, 2.43], [0.06, 2.58], [-0.06, 2.58]];
              for (let k = 0; k < 4; k++) barra(rem, ptW(W.ax, W.c, s, Q[k][0], Q[k][1]), ptW(W.ax, W.c, s, Q[(k + 1) % 4][0], Q[(k + 1) % 4][1]), 0.008, cVarilla, 3); }
          }
          if (!obra && RV) {   // terminada: el refuerzo dibujado sobre la cara de afuera (rayo X de maqueta)
            for (const [acc, za, zb] of [[sol, 0.04, 0.16], [sol, 1.24, 1.36], [rem, 2.44, 2.56]]) for (const zz of [za, zb])
              barra(acc, ptW(W.ax, W.c, sA + 0.05, n1 + 0.012, zz), ptW(W.ax, W.c, sB - 0.05, n1 + 0.012, zz), 0.012, cVarilla, 4);
          }
        });
        // las mochetas: colada, en formaleta (la del frente a la derecha) o armada (la de atrás a la derecha)
        mochPts.forEach(([u, v], i) => {
          const enForm = obra && Math.abs(u - U1) < 0.05 && Math.abs(v - V0) < 0.05, armada = obra && RV && Math.abs(u - U1) < 0.05 && Math.abs(v - V1) < 0.05;
          const h = MW / 2;
          if (!armada) caja(moch, u - h, u + h, v - h, v + h, 0.2, 2.4, tono(cConc, i, 35, 0.08), { tope: cConcO });
          if (enForm) {
            const e = h + 0.03;
            caja(madera, u - e, u + e, v - e, v - h - 0.002, 0.2, 2.4, tono(cMadera, i, 36, 0.2)); caja(madera, u - e, u + e, v + h + 0.002, v + e, 0.2, 2.4, tono(cMadera, i, 37, 0.2));
            caja(madera, u - e, u - h - 0.002, v - h, v + h, 0.2, 2.4, tono(cMadera, i, 38, 0.2)); caja(madera, u + h + 0.002, u + e, v - h, v + h, 0.2, 2.4, tono(cMadera, i, 39, 0.2));
            for (const zz of [0.6, 1.3, 2.0]) caja(madera, u - e - 0.04, u + e + 0.04, v - e - 0.04, v + e + 0.04, zz, zz + 0.06, cMaderaO);
          }
          if (armada) {
            for (const [a, b] of [[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]]) barra(moch, [u + a, v + b, 0.2], [u + a, v + b, 2.62], 0.014, cVarilla, 4);
            for (let z = 0.3; z < 2.4; z += 0.2) { const Q = [[-0.065, -0.065], [0.065, -0.065], [0.065, 0.065], [-0.065, 0.065]];
              for (let k = 0; k < 4; k++) barra(moch, [u + Q[k][0], v + Q[k][1], z], [u + Q[(k + 1) % 4][0], v + Q[(k + 1) % 4][1], z], 0.008, cVarilla, 3); }
          }
          if (!obra && RV && (Math.abs(v - V0) < 0.05 || Math.abs(u - U1) < 0.05)) { const fn = Math.abs(v - V0) < 0.05 ? [0, -1] : [1, 0];
            for (const d of [-0.05, 0.05]) { const a = fn[0] ? [u + h + 0.012, v + d] : [u + d, v - h - 0.012]; barra(moch, [a[0], a[1], 0.2], [a[0], a[1], 2.4], 0.012, cVarilla, 4); } }
        });
        // el piso de adentro: tierra apisonada (en obra) o torta de concreto (terminada)
        caja(block, U0 + 0.08, U1 - 0.08, V0 + 0.08, V1 - 0.08, 0, 0.03, obra ? cTierra2 : cConcF);
        if (!obra) {   // terminada: techo de lámina a un agua, puerta y ventanas
          const zf = 3.0, zb = 2.68, va = -0.55, vb = 7.55, ua = U0 - 0.45, ub = U1 + 0.45, NS = Math.round((ub - ua) / 0.12);
          for (let i = 0; i < NS; i++) { const a = ua + (ub - ua) * i / NS, b = ua + (ub - ua) * (i + 1) / NS, cr = i % 2 ? 0.025 : 0;
            cara(casas, [E(a, va, zf + cr), E(b, va, zf + cr), E(b, vb, zb + cr), E(a, vb, zb + cr)], tono(cLamina, Math.floor(i / 7), 41, 0.12).multiplyScalar(i % 2 ? 1 : 0.88), [0, 1, 0]); }
          cara(casas, [E(ua, va, zf), E(ub, va, zf), E(ub, va, zf - 0.06), E(ua, va, zf - 0.06)], cLamina.clone().multiplyScalar(0.7), wd(0, -1, 0));
          for (let u = U0; u <= U1 + 0.01; u += 1.5) barra(madera, [u, va + 0.2, zf - 0.08], [u, vb - 0.2, zb - 0.08], 0.05, cMaderaO, 4);
          caraW(madera, "u", V0, -T / 2 - 0.03, -3.1, -2.1, 0.2, 2.1, cMadera);
          for (const [W, a, b] of [[MUROS[0], -8.2, -7.05], [MUROS[3], 3.0, 4.0]]) { const nn = W.ax === "u" ? -T / 2 - 0.02 : T / 2 + 0.02;
            caraW(noche ? focos : madera, W.ax, W.c, nn, a, b, 1.4, 2.2, noche ? cLuz : cVidrio);
            if (noche) { const P = ptW(W.ax, W.c, (a + b) / 2, nn * 6, 1.8); lamparas.push([P[0], P[1], P[2], 2.2]); } }
        } else {   // en obra: adentro, los vanos dejan ver; burros y tablón contra el frente
          for (const ub of [-9.2, -5.2]) {
            for (const sg of [-1, 1]) for (const dv of [-0.38, 0.38]) barra(madera, [ub + sg * 0.25, -0.9 + dv, 0], [ub, -0.9 + dv * 0.9, 0.88], 0.035, cMaderaO, 4);
            caja(madera, ub - 0.05, ub + 0.05, -1.32, -0.48, 0.84, 0.9, cMadera); }
          caja(madera, -9.7, -4.7, -1.16, -0.66, 0.9, 0.95, tono(cMadera, 3, 42, 0.2), { tope: cMadera.clone().multiplyScalar(1.05) });
        }

        // ================= LA OBRA: block apilado, arena, grava, sacos, tonel, cubetas, varillas, mesa de armado
        if (obra) {
          for (let st = 0; st < 3; st++) { const ua = -16.2 + st * 1.35, va = -2.7 + (st % 2) * 0.15, NL = 6 - (st === 2 ? 2 : 0);
            caja(madera, ua - 0.05, ua + 1.25, va - 0.05, va + 0.85, 0, 0.1, cMaderaO);
            for (let L = 0; L < NL; L++) for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) {
              if (L === NL - 1 && hz(st * 100 + a * 7 + b, 43) < 0.35) continue;
              const u0 = ua + a * 0.41, v0 = va + b * 0.16, z0 = 0.1 + L * 0.201;
              caja(block, u0, u0 + 0.4, v0, v0 + 0.15, z0, z0 + 0.2, tono(cBlock, st * 1000 + L * 50 + a * 7 + b, 44, 0.2), { tope: cBlock.clone().multiplyScalar(0.8) }); } }
          cil(equipo, -16.2, 3.6, 0, 0.95, 1.7, 20, cArena, null, 0.2);
          cil(equipo, -16.6, 6.4, 0, 0.6, 1.1, 16, cGrava, null, 0.15);
          caja(madera, -14.6, -13.4, 4.6, 5.6, 0, 0.12, cMaderaO);
          for (let L = 0; L < 3; L++) for (let i = 0; i < 4; i++) { const a = -14.55 + (i % 2) * 0.58, b = 4.65 + Math.floor(i / 2) * 0.46 + (L % 2) * 0.03;
            caja(equipo, a, a + 0.55, b, b + 0.43, 0.12 + L * 0.15, 0.26 + L * 0.15, tono(cSaco, L * 4 + i, 45, 0.15)); }
          cil(equipo, -12.7, 8.5, 0, 0.9, 0.3, 16, tonos.secundario.clone().lerp(tonos.muro, 0.2), tonos.agua.clone().multiplyScalar(0.7));
          for (const [u, v] of [[-6.0, -1.7], [-12.9, 4.0], [-9.6, -1.6]]) cil(equipo, u, v, 0, 0.32, 0.13, 14, cMetal.clone().multiplyScalar(0.9), cConcF, 0.16);
          for (const a of [-8.6, -6.2, -3.8]) caja(madera, a - 0.08, a + 0.08, -3.05, -2.4, 0, 0.12, cMaderaO);
          for (let i = 0; i < 14; i++) { const vv = -2.95 + 0.04 * i, zz = 0.15 + 0.03 * (i % 3);
            barra(equipo, [-9.2 + 0.3 * hz(i, 47), vv, zz], [-3.2 + 0.3 * hz(i, 48), vv, zz], 0.014, cVarilla, 4); }
          { const a = -15.6, b = 7.6; caja(madera, a, a + 2.2, b, b + 0.7, 0.84, 0.9, cMadera);
            for (const [x, y] of [[0.08, 0.08], [2.12, 0.08], [2.12, 0.62], [0.08, 0.62]]) caja(madera, a + x - 0.04, a + x + 0.04, b + y - 0.04, b + y + 0.04, 0, 0.84, cMaderaO);
            for (let i = 0; i < 4; i++) barra(equipo, [a + 0.1, b + 0.15 + 0.12 * i, 0.92], [a + 2.1, b + 0.15 + 0.12 * i, 0.92], 0.012, cVarilla, 3);
            for (let i = 0; i < 6; i++) { const x = a + 0.3 + 0.3 * i; caja(equipo, x - 0.006, x + 0.006, b + 0.2, b + 0.5, 0.9, 0.93, cVarilla); } }
        }

        // ================= LA DE ADOBE: muros gruesos en hiladas, vanos con madera, techo pesado de teja sobre vigas
        { const AW = [{ ax: "u", c: B0 + TA / 2, s0: A0, s1: A1, sg: -1, vanos: [[5.5, 6.5, 0, 1.9], [7.9, 8.6, 1.0, 1.6]] },
            { ax: "u", c: B1 - TA / 2, s0: A0, s1: A1, sg: 1, vanos: [] },
            { ax: "v", c: A0 + TA / 2, s0: B0 + TA, s1: B1 - TA, sg: -1, vanos: [[3.1, 3.8, 1.0, 1.6]] },
            { ax: "v", c: A1 - TA / 2, s0: B0 + TA, s1: B1 - TA, sg: 1, vanos: [] }];
          const HH = 0.115, NH = Math.round(HA / HH);
          AW.forEach((W, wi) => {
            const ext = W.ax === "u" ? [A0, A1] : [W.s0, W.s1];
            for (let h = 0; h < NH; h++) { const z0 = h * HH, z1 = z0 + HH;
              const cortes = [ext[0]]; for (const [a, b, va, vb] of W.vanos) if (z1 > va + 0.01 && z0 < vb - 0.01) cortes.push(a, b); cortes.push(ext[1]);
              for (let q = 0; q + 1 < cortes.length; q += 2) cajaW(adobe, W.ax, W.c, cortes[q], cortes[q + 1], -TA / 2 + 0.01, TA / 2 - 0.01, z0, z1, cAdobeO, { sinTope: h < NH - 1 });
              const off = ((h + wi) % 2) * 0.22, s0 = W.ax === "u" ? A0 : W.s0 - TA, s1 = W.ax === "u" ? A1 : W.s1 + TA;
              for (let s = s0 - off; s < s1 - 0.01; s += 0.44) { const a = Math.max(s0, s) + 0.012, b = Math.min(s1, s + 0.44) - 0.012, mid = (a + b) / 2;
                if (b - a < 0.05 || W.vanos.some(([va, vb, za, zb]) => mid > va - 0.02 && mid < vb + 0.02 && z1 > za + 0.01 && z0 < zb - 0.01)) continue;
                const ib = wi * 7001 + h * 131 + Math.round(s * 10), er = h < 3 ? 0.78 + 0.1 * hz(ib, 51) : 1;
                caraW(adobe, W.ax, W.c, W.sg * (TA / 2 + 0.006), a, b, z0 + 0.01, z1 - 0.01, tono(cAdobe, ib, 52, 0.22).multiplyScalar(er)); } }
            for (const [a, b, za, zb] of W.vanos) {   // marco de madera, dintel y hoja (la puerta entreabierta)
              const nn = W.sg * (TA / 2 + 0.01);
              cajaW(madera, W.ax, W.c, a - 0.12, b + 0.12, -TA / 2 - 0.02, TA / 2 + 0.02, zb, zb + 0.12, cMaderaO);
              for (const s of [a, b]) cajaW(madera, W.ax, W.c, s - 0.04, s + 0.04, nn - 0.03, nn + 0.03, za, zb, cMadera);
              caraW(noche ? focos : adobe, W.ax, W.c, 0, a, b, za, zb, noche ? cLuz.clone().multiplyScalar(0.8) : cHueco);
              if (za < 0.5) { const [u1, v1] = ptW(W.ax, W.c, a, nn, 0); caja(madera, u1 - 0.02, u1 + 0.05, v1 - 0.85, v1 + 0.02, 0, zb - 0.05, tono(cMadera, wi, 53, 0.2)); }
              if (noche) { const P = ptW(W.ax, W.c, (a + b) / 2, nn * 4, (za + zb) / 2 + 0.3); lamparas.push([P[0], P[1], P[2], za < 0.5 ? 3.2 : 1.8]); }
            }
          });
          // los hastiales de adobe bajo la cumbrera
          for (const uc of [A0 + TA / 2, A1 - TA / 2]) for (let h = 0; h < 10; h++) { const z0 = HA + h * HH, hw = (3.0 - TA) * (1 - (h + 0.5) / 10.5);
            cajaW(adobe, "v", uc, 3.5 - hw, 3.5 + hw, -TA / 2 + 0.01, TA / 2 - 0.01, z0, z0 + HH, tono(cAdobe, h * 3 + (uc > 5 ? 1 : 0), 54, 0.16)); }
          // la madera: soleras sobre los muros largos, la cumbrera y los rollizos que asoman por los aleros
          const VE = -0.55, ZE = 2.12, ZR = 3.55, VR = 3.5;
          for (const vv of [B0 + TA / 2, B1 - TA / 2]) barra(madera, [A0 - 0.3, vv, HA + 0.07], [A1 + 0.3, vv, HA + 0.07], 0.09, cMaderaO, 8, cMaderaO);
          barra(madera, [A0 - 0.45, VR, ZR - 0.12], [A1 + 0.45, VR, ZR - 0.12], 0.1, cMaderaO, 10, cMadera);
          for (let u = A0 - 0.2; u <= A1 + 0.21; u += 0.68) for (const sg of [-1, 1]) {
            const vS = VR + sg * (VR - VE + 0.15);
            barra(madera, [u, VR, ZR - 0.12], [u, vS, ZE - 0.06], 0.05, tono(cMadera, Math.round(u * 10) + (sg > 0 ? 1 : 0), 55, 0.2), 6, cMaderaO); }
          // las tejas: canal y cobija en filas, cada pieza montada sobre la de abajo; la cumbrera de tejas
          const ZT = 0.12, TL = 0.45, NRW = Math.round((A1 - A0 + 0.9) / 0.24);
          for (const sg of [-1, 1]) {
            const VA = VR, VB = VR + sg * (VR - VE), Ls = Math.hypot(VB - VA, ZR - ZE), NT = Math.ceil(Ls / TL);
            for (let i = 0; i < NRW; i++) { const uc = A0 - 0.45 + 0.24 * (i + 0.5), cob = i % 2 === 0, rr = cob ? 0.12 : 0.13, sgn = cob ? 1 : -1, zb = cob ? 0.07 : 0.03;
              for (let k = 0; k < NT; k++) { const f0 = k / NT, f1 = (k + 1) / NT, ib = (sg > 0 ? 50000 : 0) + i * 61 + k, ct = tono(cob ? cTeja : cTejaO, ib, 56, 0.24);
                const P = (f, du, dz) => E(uc + du, VA + (VB - VA) * f, ZR + (ZE - ZR) * f + ZT + zb + dz + 0.03 * (f - f0) / (f1 - f0));
                for (let j = 0; j < 5; j++) { const a0 = Math.PI * j / 5, a1 = Math.PI * (j + 1) / 5;
                  const d0 = [rr * Math.cos(a0), sgn * rr * Math.sin(a0) * 0.7], d1 = [rr * Math.cos(a1), sgn * rr * Math.sin(a1) * 0.7];
                  cara(teja, [P(f0, d0[0], d0[1]), P(f0, d1[0], d1[1]), P(f1, d1[0], d1[1]), P(f1, d0[0], d0[1])], ct.clone().multiplyScalar(0.9 + 0.12 * Math.sin((a0 + a1) / 2)), [0, 1, 0]); }
                if (k === NT - 1) cara(teja, [P(f1, -rr, 0), P(f1, rr, 0), P(f1, rr, -0.05), P(f1, -rr, -0.05)], cTejaO, wd(0, sg, 0)); } }
            cara(teja, [E(A0 - 0.45, VA, ZR + ZT), E(A1 + 0.45, VA, ZR + ZT), E(A1 + 0.45, VB, ZE + ZT), E(A0 - 0.45, VB, ZE + ZT)], cTejaO.clone().multiplyScalar(0.6), [0, 1, 0]);
          }
          for (let u = A0 - 0.45; u < A1 + 0.45 - 0.01; u += 0.4) { const ib = Math.round(u * 10);
            for (let j = 0; j < 6; j++) { const a0 = Math.PI * j / 6, a1 = Math.PI * (j + 1) / 6, z = ZR + ZT + 0.1;
              cara(teja, [E(u, VR + 0.16 * Math.cos(a0), z + 0.12 * Math.sin(a0)), E(u + 0.42, VR + 0.16 * Math.cos(a0), z + 0.12 * Math.sin(a0) + 0.02),
                E(u + 0.42, VR + 0.16 * Math.cos(a1), z + 0.12 * Math.sin(a1) + 0.02), E(u, VR + 0.16 * Math.cos(a1), z + 0.12 * Math.sin(a1))], tono(cTeja, ib, 57, 0.2), [0, 1, 0]); } }
          caja(adobe, A0 + TA, A1 - TA, B0 + TA, B1 - TA, 0, 0.02, cTierra2);
          // una banca de madera bajo el alero
          caja(madera, 8.4, 9.8, -0.05, 0.3, 0.42, 0.48, cMadera); for (const u of [8.55, 9.65]) caja(madera, u - 0.04, u + 0.04, 0, 0.25, 0, 0.42, cMaderaO);
        }

        // ================= LAS CASAS ALREDEDOR (genéricas)
        const NCA = clamp(p.casas_alrededor | 0, 0, 20);
        for (let i = 0; i < NCA; i++) {
          const [uc, vc, w, d, f] = CASAS[i], adb = hz(i, 61) < 0.5, hw = w / 2, hd = d / 2, H = 2.3 + 0.4 * hz(i, 62);
          const cm = adb ? tono(cAdobe, i, 63, 0.12) : cMuroV[Math.floor(hz(i, 64) * cMuroV.length)].clone();
          caja(casas, uc - hw, uc + hw, vc - hd, vc + hd, 0, H, cm, { sinTope: true });
          const vf = vc - f * hd;   // el frente (mira a la calle)
          for (const [s0, s1] of [[uc - hw, uc + hw]]) caja(casas, s0 - 0.01, s1 + 0.01, vf - 0.03, vf + 0.03, 0, 0.35, cm.clone().multiplyScalar(0.72));
          const du = -hw + 1 + (w - 3) * hz(i, 65), pr = (s0, s1, z0, z1, luz) => { const vv = vf - f * 0.035;
            cara(luz ? focos : casas, [E(s0, vv, z0), E(s1, vv, z0), E(s1, vv, z1), E(s0, vv, z1)], luz ? cLuz : cHueco, wd(0, -f, 0)); };
          pr(uc + du, uc + du + 0.9, 0.02, 1.95, false); caja(casas, uc + du - 0.08, uc + du + 0.98, vf - f * 0.06 - 0.03, vf - f * 0.06 + 0.03, 1.95, 2.05, cMaderaO);
          for (const wx of [-hw + 0.8, hw - 1.8]) { if (Math.abs(wx + 0.5 - du - 0.45) < 1.2) continue; const on = noche && hz(i * 3 + Math.round(wx), 66) < 0.7;
            pr(uc + wx, uc + wx + 1.0, 1.0, 1.8, on); if (on) lamparas.push([uc + wx + 0.5, vf - f * 0.6, 1.4, 1.8]); }
          if (adb) {   // a dos aguas, teja (rayada en canal y cobija)
            const ov = 0.5, zr = H + 1.2, NS = Math.round((w + 2 * ov) / 0.24);
            for (const sg of [-1, 1]) { const ve = vc + sg * (hd + ov);
              for (let k = 0; k < NS; k++) { const a = uc - hw - ov + (w + 2 * ov) * k / NS, b = uc - hw - ov + (w + 2 * ov) * (k + 1) / NS, dz = k % 2 ? 0.04 : 0;
                cara(casas, [E(a, vc, zr + dz), E(b, vc, zr + dz), E(b, ve, H - 0.25 + dz), E(a, ve, H - 0.25 + dz)], tono(cTeja, i * 300 + k, 67, 0.12).multiplyScalar(k % 2 ? 1 : 0.82), [0, 1, 0]); }
              cara(casas, [E(uc - hw - ov, ve, H - 0.25), E(uc + hw + ov, ve, H - 0.25), E(uc + hw + ov, ve, H - 0.35), E(uc - hw - ov, ve, H - 0.35)], cTejaO, wd(0, sg, 0)); }
            for (const sg of [-1, 1]) { const uu = uc + sg * hw; cara(casas, [E(uu, vc - hd, H), E(uu, vc + hd, H), E(uu, vc, zr - 0.05), E(uu, vc, zr - 0.05)], cm.clone().multiplyScalar(0.92), wd(sg, 0, 0)); }
          } else {     // a un agua, lámina acanalada
            const ov = 0.4, zf = H + 0.55, zb = H + 0.1, NS = Math.round((w + 2 * ov) / 0.14);
            for (let k = 0; k < NS; k++) { const a = uc - hw - ov + (w + 2 * ov) * k / NS, b = uc - hw - ov + (w + 2 * ov) * (k + 1) / NS, dz = k % 2 ? 0.025 : 0;
              cara(casas, [E(a, vf - f * ov, zf + dz), E(b, vf - f * ov, zf + dz), E(b, vc + f * (hd + ov), zb + dz), E(a, vc + f * (hd + ov), zb + dz)], tono(cLamina, i * 40 + Math.floor(k / 6), 68, 0.14).multiplyScalar(k % 2 ? 1 : 0.86), [0, 1, 0]); }
            for (const sg of [-1, 1]) { const uu = uc + sg * hw; cara(casas, [E(uu, vf, H), E(uu, vc + f * hd, H), E(uu, vc + f * hd, zb), E(uu, vf, zf)], cm.clone().multiplyScalar(0.92), wd(sg, 0, 0)); }
            caja(casas, uc - hw, uc + hw, Math.min(vf, vf + f * 0.01), Math.max(vf, vf + f * 0.01), H, zf, cm.clone().multiplyScalar(0.95), {});
          }
        }

        // ================= ÁRBOLES y matas (genéricos)
        ARBOLES.forEach(([u, v], i) => {
          if (Math.hypot(u, v) > R - 3) return;
          const h = 3.2 + 2.2 * hz(i, 71), rc = 1.6 + 1.0 * hz(i, 72);
          const verde = Math.hypot(u + 6.5, v - 3.5) < 8 || Math.hypot(u - 6, v - 3.5) < 8 ? verdeL : verdeF;   // junto al lote o del alrededor
          cil(verde, u, v, 0, h, 0.16 + 0.06 * hz(i, 73), 12, cTronco, null, 0.11);
          for (let b = 0; b < 3; b++) { const cu = u + (hz(i * 5 + b, 74) - 0.5) * rc * 0.8, cv = v + (hz(i * 5 + b, 75) - 0.5) * rc * 0.8, cz = h + (hz(i * 5 + b, 76) - 0.3) * rc * 0.7, s = rc * (0.6 + 0.35 * hz(i * 5 + b, 77));
            const cc = tono(cCopa, i * 9 + b, 78, 0.22);
            for (let q = 0; q < ico.length; q += 9) { const P = [0, 1, 2].map((j) => { const x = ico[q + j * 3], y = ico[q + j * 3 + 1], z = ico[q + j * 3 + 2]; return E(cu + x * s, cv + z * s, cz + y * s * 0.8); });
              const mx = ico[q] + ico[q + 3] + ico[q + 6], my = ico[q + 1] + ico[q + 4] + ico[q + 7], mz = ico[q + 2] + ico[q + 5] + ico[q + 8];
              cara(verde, [P[0], P[1], P[2], P[2]], cc.clone().multiplyScalar(0.85 + 0.25 * hz(q, 79)), wd(mx, mz, my)); } }
        });
        for (let i = 0; i < 30; i++) { const a = TAU * hz(i, 81), rr = 12 + 26 * hz(i, 82), u = rr * Math.cos(a), v = rr * Math.sin(a);
          if (Math.abs(v + 7.5) < 4.5 || CASAS.slice(0, NCA).some((h) => Math.abs(u - h[0]) < h[2] / 2 + 0.8 && Math.abs(v - h[1]) < h[3] / 2 + 0.8)) continue;
          if (u > -18.5 && u < 12 && v > -4 && v < 11) continue;
          const s = 0.35 + 0.4 * hz(i, 83); cil(verdeF, u, v, 0, s * 1.4, s, 10, tono(cCopa, i, 84, 0.25).multiplyScalar(1.1), tono(cCopa, i, 85, 0.2), s * 0.3); }

        // ================= las mallas fijas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); return { m: malla.poner(acc, mat, orden), mat }; };
        poner(suelo, { desfase: 0, textura: 0.25 }, 2);
        for (const a of [casas, verde, equipo]) poner(a, { desfase: 1 }, 3);
        // los árboles y las matas del alrededor no son una casa (m516): con las casas de adobe vecinas publicadas («adobe-N»),
        // un evento que rompe lo que hay junto a cada una (sacudircasas) se llevaba el árbol de al lado; firmes (ctx.firme),
        // solo los mueve el suelo. El árbol pegado a las dos casas del lote sigue en `verde`, como siempre
        { const q = poner(verdeF, { desfase: 1 }, 3); if (q && ctx.firme) ctx.firme(q.m); }
        const pTeja = poner(teja, { desfase: 1 }, 3);
        const pBlock = poner(block, { desfase: 1 }, 3), pAdobe = poner(adobe, { desfase: 1 }, 3), pMad = poner(madera, { desfase: 2 }, 4);
        const pMoch = poner(moch, { desfase: 2 }, 4), pSol = poner(sol, { desfase: 2 }, 4), pRem = poner(rem, { desfase: 2 }, 4);
        const pf = poner(focos, { desfase: 2 }, 4); if (pf) pf.mat.uniforms.uBrillo.value = 1.7;
        for (const q of [pBlock, pAdobe, pMoch, pSol, pRem]) if (q && q.mat.uniforms.cTinte) q.mat.uniforms.cTinte.value.copy(cAcento);
        const tejaMat = pTeja ? pTeja.mat : null;   // el techo de teja se enciende con la de adobe
        if (tejaMat && tejaMat.uniforms.cTinte) tejaMat.uniforms.cTinte.value.copy(cAcento);

        // ================= la carretilla (la empuja el albañil 2)
        const matMov = malla.material(); mats.push(matMov);
        const gC = new THREE.Group(); scene.add(gC);
        { const cb = nueva();
          const Q = [[-0.55, 0.45, -0.32], [0.45, 0.45, -0.25], [0.45, 0.45, 0.25], [-0.55, 0.45, 0.32], [-0.75, 0.85, -0.42], [0.65, 0.85, -0.36], [0.65, 0.85, 0.36], [-0.75, 0.85, 0.42]];
          const cC = tonos.secundario.clone().lerp(tonos.medio, 0.4);
          for (const [q, nn] of [[[0, 1, 2, 3], [0, -1, 0]], [[0, 1, 5, 4], [0, 0, -1]], [[3, 2, 6, 7], [0, 0, 1]], [[1, 2, 6, 5], [1, 0, 0]], [[0, 3, 7, 4], [-1, 0, 0]]]) cara(cb, q.map((i) => Q[i]), cC, nn);
          for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) bxL(cb, -0.5 + a * 0.42, -0.1 + a * 0.42, 0.62, 0.82, -0.26 + b * 0.17, -0.12 + b * 0.17, tono(cBlock, a * 3 + b, 86, 0.2));
          tuboG(cb, [0.75, 0.22, -0.07], [0.75, 0.22, 0.07], 0.22, cLlanta, 14, cLlanta);
          for (const s of [-1, 1]) { tuboG(cb, [0.75, 0.22, s * 0.08], [-1.35, 0.62, s * 0.3], 0.025, cMetal, 4, null); tuboG(cb, [-0.45, 0.45, s * 0.28], [-0.5, 0.0, s * 0.3], 0.025, cMetal, 4, null); }
          const m = new THREE.Mesh(malla.geometria(cb), matMov); m.frustumCulled = false; m.renderOrder = 4; gC.add(m); }
        gC.visible = obra;

        // ================= la gente: albañiles (en obra, de día) y vecinos
        const NAL = obra ? clamp(p.albaniles | 0, 0, 6) : 0, NVE = clamp(p.vecinos | 0, 0, 10);
        const AL = [
          { u: -7.2, v: -0.95, mira: [-7.2, 1], pose: "atender", z: 0.95 },
          { anda: [[-12.2, -1.9], [-3.2, -1.9]], vel: 0.9, f0: 0.45, pose: "empujar", carretilla: true },
          { anda: [[-13.1, -0.1], [-12.4, 6.8]], vel: 0.8, f0: 0.15, pose: "cargar" },
          { u: -14.5, v: 8.85, mira: [-14.5, 7.9], pose: "atender" },
          { u: -14.6, v: 2.7, mira: [-16.2, 3.6], pose: "rastrillar" },
          { u: -0.9, v: -2.5, mira: [-2.2, -0.6], pose: "hablar" },
        ].slice(0, NAL);
        const VE = [
          { anda: [[-36, -6.6], [36, -6.6]], vel: 1.2, f0: 0.1, pose: "caminar", m: 0 },
          { anda: [[34, -8.6], [-34, -8.6]], vel: 1.0, f0: 0.55, pose: "caminar", m: 1 },
          { u: 5.4, v: -0.9, mira: [3.8, -1.7], pose: "hablar", m: 1, queda: true },
          { u: 3.8, v: -1.7, mira: [5.4, -0.9], pose: "gesticular", m: 0, queda: true },
          { u: 2, v: -14.6, mira: [2, -9], pose: "de_pie", m: 1 },
          { anda: [[28, -5.2], [-28, -5.2]], vel: 0.9, f0: 0.25, pose: "caminar", m: 0 },
          { anda: [[-22, -9.3], [24, -9.3]], vel: 0.8, f0: 0.7, pose: "cargar", m: 1 },
          { u: 17.2, v: -2.4, mira: [17.2, -6], pose: "de_pie", m: 0 },
          { u: -21.2, v: -2.6, mira: [-20, -2.2], pose: "hablar", m: 1 },
          { u: -20, v: -2.2, mira: [-21.2, -2.6], pose: "hablar", m: 0 },
        ].slice(0, NVE);
        const camisas = [tonos.secundario.clone(), tonos.bien.clone(), tonos.mal.clone().lerp(tonos.muro, 0.3), lin(COL.costa || COL.secundario).multiplyScalar(0.85), tonos.medio.clone().lerp(tonos.muro, 0.3), tonos.muro.clone().multiplyScalar(0.8)];
        const grupos = [{ lista: AL, tipo: "persona", alb: true }, { lista: VE.filter((o) => !o.m), tipo: "persona" }, { lista: VE.filter((o) => o.m), tipo: "mujer" }]
          .filter((g) => g.lista.length).map((g, gi) => ({ ...g, fl: ctx.flota(g.tipo, g.lista.length, { pieza: p.id, tamano: K * 1.15, lev: 0.03 * K, orden: 6, semilla: (p.semilla + gi * 17) % 991,
            color: (i) => camisas[(i + gi * 2) % camisas.length], pose: (i) => noche ? (g.lista[i].pose === "caminar" || g.lista[i].pose === "cargar" ? "de_pie" : g.lista[i].pose) : g.lista[i].pose }) }));

        const uPx = { value: 1 };
        if (noche && lamparas.length) {
          const n = lamparas.length, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), aS = new Float32Array(n);
          lamparas.forEach(([u, v, z, s], i) => { pos.set(E(u, v, z), i * 3); aS[i] = s * M; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx; attribute float aS; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 64.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * exp(-r * r * 5.0) + 0.3 * exp(-r * r * 40.0); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        return { id: p.id, M, E, W2, ux, uy, r, noche, obra, grupos, gC, uPx, focoMat: pf ? pf.mat : null, mats,
          tinte: { block: pBlock && pBlock.mat, adobe: pAdobe && pAdobe.mat, teja: tejaMat, moch: pMoch && pMoch.mat, sol: pSol && pSol.mat, rem: pRem && pRem.mat } };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // «resaltar»: la pieza sola o «calle» = todo el refuerzo; con elemento, esa parte (ver casaconfinada.py)
        const b = ctx.cuadro.brillo[s.id], kp = b ? clamp((b - 1) / 0.9, 0, 1) : 0, el = [0, 0, 0, 0, 0, 0];
        for (const e of ctx.cuadro.elementos[s.id] || []) if (e.i >= 0 && e.i < 6) el[e.i] = Math.max(el[e.i], clamp(e.k, 0, 1));
        const kR = Math.max(kp, el[0], el[1]);
        const ks = { moch: Math.max(kR, el[2]), sol: Math.max(kR, el[3]), rem: Math.max(kR, el[4]), block: 0.35 * el[1], adobe: 0.45 * el[5], teja: 0.35 * el[5] };
        for (const k in ks) { const m = s.tinte[k]; if (!m || !m.uniforms.uTinte) continue; m.uniforms.uTinte.value = (k === "block" || k === "adobe" || k === "teja" ? 1 : 0.7) * ks[k]; m.uniforms.uBrillo.value = 1 + 0.25 * ks[k]; }
        // la gente y la carretilla (puro de t)
        let carrito = null;
        for (const g of s.grupos) {
          g.lista.forEach((o, i) => {
            let u, v, du, dv, vel = 0, k = 1, z = null;
            if (s.noche && (g.alb || !o.queda)) { k = 0; u = o.u !== undefined ? o.u : o.anda[0][0]; v = o.v !== undefined ? o.v : o.anda[0][1]; du = 1; dv = 0; }
            else if (o.anda) {
              const [A, B] = o.anda, Lr = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, per = 2 * Lr / o.vel + 5;
              const q = (((t / per + o.f0) % 1) + 1) % 1, pausa = 2.5 / per, ida = q < 0.5;
              const qq = clamp(((ida ? q : q - 0.5) - pausa / 2) / (0.5 - pausa), 0, 1);
              const P0 = ida ? A : B, P1 = ida ? B : A;
              u = P0[0] + (P1[0] - P0[0]) * qq; v = P0[1] + (P1[1] - P0[1]) * qq;
              du = (P1[0] - P0[0]) / Lr; dv = (P1[1] - P0[1]) / Lr; vel = qq > 0 && qq < 1 ? o.vel : 0;
              if (o.carretilla) carrito = [u, v, du, dv];
            } else {
              u = o.u; v = o.v; const l = Math.hypot(o.mira[0] - u, o.mira[1] - v) || 1; du = (o.mira[0] - u) / l; dv = (o.mira[1] - v) / l;
              if (o.z !== undefined) z = s.E(u, v, o.z)[1];
            }
            const [x, y] = s.W2(u, v);
            g.fl.poner(i, x, y, du * s.ux - dv * s.uy, du * s.uy + dv * s.ux, k, 0, vel, z === null ? null : { z });
          });
          g.fl.listo();
        }
        if (!carrito) carrito = [-11.4, -1.9, 1, 0];
        { const [u, v, du, dv] = carrito, P = s.E(u + du * 1.25, v + dv * 1.25, 0);
          s.gC.position.set(P[0], P[1], P[2]); s.gC.scale.setScalar(s.M); s.gC.rotation.set(0, s.r + Math.atan2(dv, du), 0); }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
