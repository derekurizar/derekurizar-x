// Pieza «plantatratamiento» (ficha: plantatratamiento.json; reglas: scripts/maqueta_tipos/plantatratamiento.py): una planta
// municipal de lodos activados, GENÉRICA, completa y de cerca, junto a un río y al pie de un pueblo. Centrada en `lugar` (la
// línea del agua de la orilla) y orientada por `rumbo` (u: hacia el río; v: a su izquierda, río abajo). METROS × `tamano`.
// Sin lugar real, sin texto, sin marcas, sin personas reales.
// - LA PLANTA (cercada, en orden): llegada del colector, canal de rejas, dos canales de desarenado con compuertas, trampa de
//   grasas, sedimentador primario circular con su puente que gira, dos tanques de aireación lado a lado con difusores de
//   burbuja fina y la caseta de compresores aparte, sedimentador secundario con puente y el tubo de recirculación de lodo de
//   vuelta a la aireación, tanque de contacto de cloro con mamparas y clorador de tabletas, digestor y patio de secado (con
//   sus tubos de lodo, quietos), edificio de control, lámparas, y la salida al río.
// - EL AGUA: café a la llegada, parda con espuma en la aireación, más clara al final (`efluente`: cuánto; nunca limpia del
//   todo). Corre por canales y tubos en pulsos (función de t).
// - EL PUEBLO detrás: la calle con el colector (tapas de pozo) y dos filas de casas genéricas; el río con sus orillas, piedras,
//   árboles y su corriente.
// - ESTADO «terreno» (fase 0): la misma orilla sin la planta: el lote ilustrativo de 20 × 30 m (estacas y cinta, opcionales) y
//   el tubo municipal que descarga crudo al río con su mancha. La fase «lote» (0–1) levanta la planta unidad por unidad en el
//   orden del agua; el tubo crudo deja de correr al final.
// - De noche (ES.noche): ventanas, faroles y lámparas de la planta. Sin colores escritos; sin texto.
(function (MAQ) {
  const HL = 0.6, HA = 0.1, U_ORILLA = -6, U_RIO1 = 34, U_RIO2 = 38, U_LEJOS = 60, U_TIERRA = -120, U_CALLE = -74, AC = 3.5, LV = 80;
  const PL = { u0: -66, u1: -10, v0: -62, v1: 50 };
  const PRIM = [-52, -10, 6.5], SEC = [-26, 16, 7], DIG = [-22, -22, 4.5];
  const TQ = [{ v0: 4, v1: 12 }, { v0: 15, v1: 23 }], TQU = [-60, -42];          // aireación 2 (v 4…12) y 1 (v 15…23)
  const CL = { u0: -30, u1: -18, v0: -6, v1: 2 };
  const LOTE = { u0: -48, u1: -28, v0: -23, v1: 7 };
  const V_TUBO = -68, SAL_V = -2;
  const TAU = 2 * Math.PI;
  const fr = (x) => ((x % 1) + 1) % 1;
  const piso = (u) => u < U_ORILLA ? HL : u < 0 ? HL + (HA + 0.04 - HL) * (u - U_ORILLA) / -U_ORILLA
    : u < U_RIO1 ? HA : u < U_RIO2 ? HA + 0.04 + (HL - HA - 0.04) * (u - U_RIO1) / (U_RIO2 - U_RIO1) : HL;
  const ORDEN = ["patio", "entrada", "rejas", "desarenador", "grasas", "primario", "aireacion", "compresores", "secundario", "cloro", "lodos", "salida", "edificio", "tubos"];
  MAQ.PIEZAS.plantatratamiento = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cAgua = tonos.agua.clone(), cAguaH = tonos.agua.clone().multiplyScalar(oscuro ? 0.8 : 0.74).lerp(tonos.linea, 0.06);
      const cAguaB = tonos.agua.clone().lerp(tonos.verde, 0.22).lerp(tonos.arena, 0.12);
      const cArena = tonos.arena.clone(), cArenaM = tonos.arena.clone().lerp(cAgua, 0.25).multiplyScalar(0.82);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.4), cPasto2 = tonos.campo2.clone();
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.4).multiplyScalar(0.85);
      const cPatio = tonos.calle.clone().lerp(tonos.pavimento, 0.5);
      const cCalle = tonos.calle.clone().multiplyScalar(dia ? 0.9 : 1), cCuneta = tonos.calle.clone().multiplyScalar(0.75);
      const cMuros = [tonos.muro.clone(), tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.25), tonos.muro.clone().lerp(lin(COL.costa), 0.3),
        tonos.muro.clone().lerp(tonos.secundario, 0.18), tonos.muro.clone().lerp(tonos.verde, 0.15)];
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45), cTeja = tonos.techo.clone(), cTeja2 = tonos.techo.clone().multiplyScalar(0.82);
      const cLosaT = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(0.9);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.72);
      const cPintado = cConcreto.clone().lerp(lin(COL.costa), 0.18).multiplyScalar(1.04);
      const cTubo = tonos.asfalto.clone().lerp(tonos.pavimento, 0.55).multiplyScalar(dia ? 1.05 : 1.15), cTuboO = cTubo.clone().multiplyScalar(0.7);
      const cTuboL = tonos.secundario.clone().lerp(tonos.pavimento, 0.45);
      const cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.55);
      const cCafe = lin(COL.tierra_media).lerp(tonos.arena, 0.2).lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 1.2 : 0.8);
      const cPardo = cCafe.clone().lerp(tonos.verde, 0.15).lerp(cAgua, 0.12);
      const cClaraMax = cAgua.clone().lerp(lin(COL.costa), 0.3);
      const cLodo = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.9 : 0.6);
      const cMojado = cArena.clone().lerp(cCafe, 0.55).multiplyScalar(0.8);
      const cTronco = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cHoja = tonos.verde.clone().multiplyScalar(0.8), cHoja2 = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.25).multiplyScalar(0.85);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cBaranda = tonos.secundario.clone().lerp(tonos.linea, 0.3);
      const cVidrio = noche ? lin(COL.luces).lerp(lin(COL.costa), 0.25) : tonos.agua.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.6);
      const cVidrioA = tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.5);
      const cPuerta = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.35).multiplyScalar(0.75);
      const cEspuma = tonos.agua.clone().lerp(lin(COL.costa), 0.85), cEspumaP = cEspuma.clone().lerp(cPardo, 0.5);
      const cEstaca = lin(COL.tierra_alta).lerp(tonos.arena, 0.3), cCinta = tonos.mal.clone().lerp(tonos.arena, 0.2);
      const cPiedra = cArenaM.clone().lerp(tonos.asfalto, 0.35);
      const cLuz = lin(COL.luces);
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
          [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
        F.forEach((q, k) => {
          if ((k === 0 && op.sinTope) || (k === 5 && !op.fondo)) return;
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
          if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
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

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const XW = (x, y, z) => E(x, z, y);
        const cw = (acc, u0, u1, v0, v1, h0, h1, col, op) => bx(acc, XW, Math.min(u0, u1), Math.max(u0, u1), h0, h1, Math.min(v0, v1), Math.max(v0, v1), col, op);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const haciaU = (s) => [s * ux, 0.1, -s * uy], haciaV = (s) => [-s * uy, 0.1, -s * ux];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0), q0 = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, P = E(uu, vv, hf(uu, vv)), c = colf(uu, vv);
            acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        // un disco en anillos (u, v, h): color por anillo (colf(f) con f 0 centro … 1 borde)
        const disco = (acc, u, v, h, R, n, colf, nr = 1) => {
          for (let rg = 0; rg < nr; rg++) for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, r0 = R * rg / nr, r1 = R * (rg + 1) / nr, c = typeof colf === "function" ? colf((rg + 0.5) / nr) : colf;
            quad(acc, [[u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h], [u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h], [u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h], [u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h]], c);
          }
        };
        const cilU = (acc, u, v, h0, h1, R, n, col, tapa) => {
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), h0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h1), E(u + R * Math.cos(a0), v + R * Math.sin(a0), h1)], col,
              [Math.cos(am) * ux - Math.sin(am) * uy, 0, -(Math.cos(am) * uy + Math.sin(am) * ux)]); }
          if (tapa) disco(acc, u, v, h1, R, n, tapa);
        };
        // un anillo plano (corona) entre R0 y R1 a la altura h
        const corona = (acc, u, v, h, R0, R1, n, col) => { for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
          quad(acc, [[u + R0 * Math.cos(a0), v + R0 * Math.sin(a0), h], [u + R1 * Math.cos(a0), v + R1 * Math.sin(a0), h], [u + R1 * Math.cos(a1), v + R1 * Math.sin(a1), h], [u + R0 * Math.cos(a1), v + R0 * Math.sin(a1), h]], col); } };
        // un tanque rectangular abierto: cuatro muros con su corona y el agua adentro
        const tanque = (acc, aguaAcc, u0, u1, v0, v1, h, e, col, colAgua) => {
          cw(acc, u0 - e, u1 + e, v0 - e, v0, HL, h, col, { tope: cConcretoO }); cw(acc, u0 - e, u1 + e, v1, v1 + e, HL, h, col, { tope: cConcretoO });
          cw(acc, u0 - e, u0, v0, v1, HL, h, col, { tope: cConcretoO }); cw(acc, u1, u1 + e, v0, v1, HL, h, col, { tope: cConcretoO });
          losa(aguaAcc, u0, u1, v0, v1, Math.min(1.2, u1 - u0), Math.min(1.2, v1 - v0), () => h - 0.3, colAgua);
        };
        const nueva = () => malla.nueva();
        const mats = [];
        const poner = (acc, op, orden, lista) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); (lista || mats).push(m.material); return m; };
        const EF = clamp(p.efluente, 0, 1), cClara = cPardo.clone().lerp(cClaraMax, 0.25 + 0.6 * EF);
        const suelo = nueva(), agua = nueva(), solido = nueva(), techos = nueva(), vid = nueva(), plantas = nueva(), marcas = nueva();
        const luces = [];      // [u, v, h, a, grupo|null]

        // ================= LOS GRUPOS DE LA PLANTA (cada uno sube con la fase «lote», en el orden del agua)
        const G = {};
        ORDEN.forEach((nm, k) => { G[nm] = { nm, k, s: nueva(), a: nueva(), c: [0, 0] }; });
        G.patio.c = [-38, -6]; G.entrada.c = [-60, -56]; G.rejas.c = [-52, -50]; G.desarenador.c = [-52, -36]; G.grasas.c = [-52, -25];
        G.primario.c = [PRIM[0], PRIM[1]]; G.aireacion.c = [-51, 13]; G.compresores.c = [-56, 30]; G.secundario.c = [SEC[0], SEC[1]];
        G.cloro.c = [-24, -2]; G.lodos.c = [-24, -36]; G.salida.c = [-10, SAL_V]; G.edificio.c = [-36, 38]; G.tubos.c = [-38, 0];

        // ================= el río, las orillas en rampa y la tierra (de los dos lados)
        losa(agua, 0, U_RIO1, -LV, LV, 2, 8, () => HA, (u, v) => {
          const f = Math.min(u, U_RIO1 - u) / 8, n = ruido(u, v, 18, 3);
          return cAguaB.clone().lerp(cAgua, clamp(f, 0, 1)).lerp(cAguaH, clamp(f - 0.8, 0, 0.6)).multiplyScalar(0.94 + 0.1 * n);
        });
        losa(suelo, U_ORILLA, 0, -LV, LV, 2, 4, (u) => piso(u), (u, v) => cArena.clone().lerp(cArenaM, clamp((u + 3) / 3, 0, 1)).multiplyScalar(0.9 + 0.12 * ruido(u, v, 3, 5)));
        losa(suelo, U_RIO1, U_RIO2, -LV, LV, 2, 4, (u) => piso(u), (u, v) => cArenaM.clone().lerp(cPasto, clamp((u - U_RIO1) / 4, 0, 1)).multiplyScalar(0.9 + 0.12 * ruido(u, v, 3, 6)));
        const pasto = (u, v) => cPasto.clone().lerp(cPasto2, ruido(u, v, 22, 7)).multiplyScalar(0.92 + 0.12 * ruido(u, v, 5, 8));
        losa(suelo, U_TIERRA, U_ORILLA, -LV, LV, 4, 4, () => HL, pasto);
        losa(suelo, U_RIO2, U_LEJOS, -LV, LV, 4, 4, () => HL, pasto);
        const cFaldon = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(0.7);
        quad(solido, [[U_TIERRA, -LV, 0], [U_TIERRA, LV, 0], [U_TIERRA, LV, HL], [U_TIERRA, -LV, HL]], cFaldon, haciaU(-1));
        quad(solido, [[U_LEJOS, -LV, 0], [U_LEJOS, LV, 0], [U_LEJOS, LV, HL], [U_LEJOS, -LV, HL]], cFaldon, haciaU(1));
        for (const s of [-1, 1]) {
          quad(solido, [[U_TIERRA, s * LV, 0], [U_ORILLA, s * LV, 0], [U_ORILLA, s * LV, HL], [U_TIERRA, s * LV, HL]], cFaldon, haciaV(s));
          quad(solido, [[U_RIO2, s * LV, 0], [U_LEJOS, s * LV, 0], [U_LEJOS, s * LV, HL], [U_RIO2, s * LV, HL]], cFaldon, haciaV(s));
        }
        // piedras en las dos orillas
        for (let i = 0; i < 110; i++) {
          const lado = i % 2, v = -LV * 0.95 + LV * 1.9 * hz(i, 11), u = lado ? U_RIO1 - 0.5 + 2.5 * hz(i, 12) : -3.5 + 3.8 * hz(i, 12), rr = 0.25 + 0.5 * hz(i, 14);
          if (!lado && (Math.abs(v - V_TUBO) < 3 || Math.abs(v - SAL_V) < 3)) continue;
          gema(solido, E(u, v, piso(u) + 0.05), rr * M, rr * 0.55 * M, rr * 0.8 * M, hz(i, 15) * TAU, cPiedra.clone().multiplyScalar(0.8 + 0.3 * hz(i, 16)));
        }
        // árboles: la otra orilla (un bosque de galería), la orilla de acá fuera de la planta y entre el pueblo y la planta
        const arbol = (u, v, i) => { const ht = 3 + 3 * hz(i, 67), rc = 2.0 + 1.6 * hz(i, 68);
          twu(plantas, u, v, HL, u, v, HL + ht, 0.2, 8, cTronco, null);
          gema(plantas, E(u, v, HL + ht + rc * 0.5), rc * M, rc * 0.85 * M, rc * M, hz(i, 69) * TAU, (hz(i, 70) < 0.5 ? cHoja : cHoja2).clone().multiplyScalar(0.85 + 0.25 * hz(i, 71)), true); };
        for (let i = 0; i < 34; i++) arbol(40 + 18 * hz(i, 60), -76 + 152 * hz(i, 61), i);
        for (let i = 0; i < 9; i++) arbol(-8.5 + 1.5 * hz(i, 62), 52 + 26 * hz(i, 63), 40 + i);
        for (let i = 0; i < 6; i++) arbol(-8.5 + 1.5 * hz(i, 64), -78 + 6 * hz(i, 65) + (i % 2 ? 0 : 3), 60 + i);
        for (let i = 0; i < 12; i++) arbol(-69 + 1.5 * hz(i, 66), -75 + 150 * (i + 0.5) / 12, 80 + i);
        // matas de la orilla
        for (let i = 0; i < 60; i++) { const v = -LV + 2 * LV * hz(i, 17), u = -6.5 - 2 * hz(i, 18), rr = 0.5 + 0.5 * hz(i, 19);
          if (Math.abs(v - V_TUBO) < 4 || Math.abs(v - SAL_V) < 4) continue;
          gema(plantas, E(u, v, HL + rr * 0.4), rr * M, rr * 0.7 * M, rr * M, hz(i, 20) * TAU, cHoja2.clone().multiplyScalar(0.9 + 0.2 * hz(i, 21))); }

        // ================= la calle del pueblo (con cunetas), las tapas de pozo del colector y el pueblo
        losa(suelo, U_CALLE - AC, U_CALLE + AC, -LV, LV, AC, 8, () => HL + 0.05, (u, v) => cCalle.clone().multiplyScalar(0.92 + 0.1 * ruido(u, v, 6, 9)));
        for (const s of [-1, 1]) losa(suelo, U_CALLE + s * AC - (s < 0 ? 0.5 : 0), U_CALLE + s * AC + (s > 0 ? 0.5 : 0), -LV, LV, 0.5, 10, () => HL + 0.03, () => cCuneta);
        for (const v of [V_TUBO + 6, 50]) { disco(marcas, U_CALLE, v, HL + 0.07, 0.55, 14, cHueco); disco(marcas, U_CALLE, v, HL + 0.075, 0.4, 14, cMetal); }
        // el pueblo: dos filas de casas genéricas (un piso con teja o dos con losa) que miran a la calle
        for (let f = 0; f < 2; f++) for (let j = 0; j < 11; j++) {
          const i = f * 11 + j; if (hz(i, 30) < 0.12) continue;
          const uc = f ? -104 : -86, v = -70 + 14 * j + (hz(i, 31) - 0.5) * 2, w = 7 + 2.5 * hz(i, 41), d = 6 + 1.6 * hz(i, 42), dos = hz(i, 43) < 0.3, h = dos ? 5.6 : 2.7 + 0.5 * hz(i, 44);
          const cm = cMuros[Math.floor(hz(i, 45) * cMuros.length)].clone().multiplyScalar(0.94 + 0.1 * hz(i, 46));
          const uf = uc + d / 2, ut = uc - d / 2;
          losa(suelo, uc - 6, uc + 6, v - 6.4, v + 6.4, 12, 12.8, () => HL + 0.02, (uu, vv) => cPatio.clone().multiplyScalar(0.88 + 0.12 * ruido(uu, vv, 4, 47 + i)));
          cw(solido, ut, uf, v - w / 2, v + w / 2, HL, HL + h, cm, { sinTope: !dos, tope: cLosaT });
          cw(solido, ut - 0.04, uf + 0.04, v - w / 2 - 0.04, v + w / 2 + 0.04, HL, HL + 0.45, cZocalo, { sinTope: true });
          if (dos) {
            cw(solido, ut - 0.15, uf + 0.15, v - w / 2 - 0.15, v + w / 2 + 0.15, HL + h, HL + h + 0.15, cLosaT);
            cw(solido, ut - 0.15, uf + 0.15, v - w / 2 - 0.15, v + w / 2 + 0.15, HL + 2.8, HL + 2.95, cLosaT);
            cilU(techos, ut + 1.2, v + w / 2 - 1.2, HL + h + 0.15, HL + h + 1.3, 0.55, 14, cHueco.clone().lerp(tonos.secundario, 0.3), cHueco);
          } else {
            const al = 0.45, hc = HL + h + 1.3 + 0.3 * hz(i, 48), u0 = ut - al, u1 = uf + al, um2 = (u0 + u1) / 2, he = HL + h - 0.12;
            const tj = (hz(i, 49) < 0.5 ? cTeja : cTeja2).clone().multiplyScalar(0.94 + 0.1 * hz(i, 50));
            quad(techos, [[u0, v - w / 2 - al, he], [um2, v - w / 2 - al, hc], [um2, v + w / 2 + al, hc], [u0, v + w / 2 + al, he]], tj, haciaU(-1).map((x, k) => k === 1 ? 0.8 : x));
            quad(techos, [[u1, v - w / 2 - al, he], [um2, v - w / 2 - al, hc], [um2, v + w / 2 + al, hc], [u1, v + w / 2 + al, he]], tj.clone().multiplyScalar(0.92), haciaU(1).map((x, k) => k === 1 ? 0.8 : x));
            for (let vv = v - w / 2 - al + 0.35; vv < v + w / 2 + al; vv += 0.7) for (const [ua, ub] of [[u0, um2], [u1, um2]])
              quad(techos, [[ua, vv - 0.04, he + 0.03], [ub, vv - 0.04, hc + 0.03], [ub, vv + 0.04, hc + 0.03], [ua, vv + 0.04, he + 0.03]], tj.clone().multiplyScalar(0.72));
            for (const e of [-1, 1]) quad(solido, [[ut, v + e * w / 2, HL + h], [uf, v + e * w / 2, HL + h], [um2, v + e * w / 2, hc - 0.1], [um2, v + e * w / 2, hc - 0.1]], cm, haciaV(e));
          }
          // la puerta y las ventanas de la fachada (hacia la calle, u+)
          const fu = uf + 0.03, pv = v + (hz(i, 51) - 0.5) * (w - 3);
          quad(solido, [[fu, pv - 0.5, HL + 0.05], [fu, pv + 0.5, HL + 0.05], [fu, pv + 0.5, HL + 2.1], [fu, pv - 0.5, HL + 2.1]], cPuerta, haciaU(1));
          (dos ? [HL + 1.0, HL + 3.8] : [HL + 1.0]).forEach((h0, kp) => {
            for (const vv of [v - w / 2 + 1.3, v + w / 2 - 1.3]) {
              if (kp === 0 && Math.abs(vv - pv) < 1.2) continue;
              const enc = noche && hz(i * 7 + kp * 3 + (vv > v ? 1 : 0), 52) < 0.75;
              cw(solido, fu, fu + 0.08, vv - 0.7, vv + 0.7, h0 - 0.08, h0 + 1.22, cZocalo);
              quad(enc ? vid : solido, [[fu + 0.1, vv - 0.6, h0], [fu + 0.1, vv + 0.6, h0], [fu + 0.1, vv + 0.6, h0 + 1.1], [fu + 0.1, vv - 0.6, h0 + 1.1]], enc ? cVidrio : cVidrioA, haciaU(1));
            }
          });
          if (hz(i, 55) < 0.5) arbol(ut - 3.5, v + (hz(i, 57) - 0.5) * 8, 100 + i);
        }
        // faroles de la calle
        for (let v = -70; v <= 70; v += 35) { const uf = U_CALLE + AC + 0.7;
          twu(solido, uf, v, HL, uf, v, HL + 6, 0.08, 10, cMetal, cHueco); twu(solido, uf, v, HL + 6, uf - 1.2, v, HL + 6.1, 0.05, 6, cMetal, null);
          cw(solido, uf - 1.45, uf - 1.0, v - 0.2, v + 0.2, HL + 5.85, HL + 6.1, cHueco); luces.push([uf - 1.2, v, HL + 5.8, 0.85, null]); }

        // ================= EL AGUA QUE CORRE (guiones con color = función de t): canales y tubos
        const DASH = [], dash = nueva();          // {i0, s, tipo, vel, grupo}
        const corre = (pts, ancho, h, tipo, vel, grupo, s0 = 0) => {
          let s = s0;
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va] = pts[k], [ub, vb] = pts[k + 1], L = Math.hypot(ub - ua, vb - va), du = (ub - ua) / (L || 1), dv = (vb - va) / (L || 1);
            const n = Math.max(1, Math.floor(L / 1.0)), ha = pts[k][2] !== undefined ? pts[k][2] : h, hb = pts[k + 1][2] !== undefined ? pts[k + 1][2] : h;
            for (let q = 0; q < n; q++) {
              const f0 = (q + 0.12) / n, f1 = (q + 0.88) / n, P = (f) => [ua + (ub - ua) * f, va + (vb - va) * f, ha + (hb - ha) * f];
              const A = P(f0), B = P(f1), i0 = dash.pos.length / 3;
              for (const [a, e] of [[A, -1], [B, -1], [B, 1], [A, 1]]) { const Q = E(a[0] - dv * e * ancho, a[1] + du * e * ancho, a[2]); dash.pos.push(Q[0], Q[1], Q[2]); dash.col.push(0, 0, 0); }
              dash.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
              DASH.push({ i0, s: s + L * (q + 0.5) / n, tipo, vel, grupo });
            }
            s += L;
          }
          return s;
        };

        // ================= EL TERRENO: el lote ilustrativo (estacas y cinta, opcionales) y el tubo municipal crudo
        const lote = nueva();
        losa(lote, LOTE.u0, LOTE.u1, LOTE.v0, LOTE.v1, 1, 1, () => HL + 0.025, (u, v) => cTierra.clone().lerp(cPasto, 0.35 * ruido(u, v, 3, 23)).multiplyScalar(0.88 + 0.16 * ruido(u, v, 1.2, 24)));
        if (p.estacas) {
          const esq = [[LOTE.u0, LOTE.v0], [LOTE.u1, LOTE.v0], [LOTE.u1, LOTE.v1], [LOTE.u0, LOTE.v1]], post = [];
          esq.forEach(([ua, va], k) => { const [ub, vb] = esq[(k + 1) % 4], L = Math.hypot(ub - ua, vb - va), n = Math.round(L / 5);
            for (let q = 0; q < n; q++) post.push([ua + (ub - ua) * q / n, va + (vb - va) * q / n]); });
          post.forEach(([u, v], i) => { cw(lote, u - 0.06, u + 0.06, v - 0.06, v + 0.06, HL, HL + 1.0 + 0.1 * hz(i, 25), cEstaca, { tope: cEstaca.clone().multiplyScalar(0.8) }); });
          post.forEach(([u, v], i) => { const [u2, v2] = post[(i + 1) % post.length];
            quad(lote, [[u, v, HL + 0.78], [u2, v2, HL + 0.78], [u2, v2, HL + 0.9], [u, v, HL + 0.9]], cCinta, Math.abs(u2 - u) > Math.abs(v2 - v) ? haciaV(1) : haciaU(1)); });
        }
        // el tubo municipal: sale de la tierra antes de la orilla y descarga crudo sobre la rampa
        const tuboC = nueva(), RT = 0.45, hTb = piso(-4) + RT + 0.15;
        twu(tuboC, -14, V_TUBO, HL - 0.2, -4, V_TUBO, hTb, RT, 14, cTubo, null);
        twu(tuboC, -4.15, V_TUBO, hTb, -3.95, V_TUBO, hTb, RT * 1.15, 14, cTuboO, cHueco);
        cw(tuboC, -5.2, -4.4, V_TUBO - 1.4, V_TUBO + 1.4, piso(-5) - 0.1, hTb + RT + 0.2, cConcreto, { tope: cConcretoO });
        losa(marcas, -4, 1, V_TUBO - 1.1, V_TUBO + 1.1, 0.5, 0.5, (u) => piso(u) + 0.02, (u, v) => cMojado.clone().multiplyScalar(0.9 + 0.15 * ruido(u, v, 1, 26)));
        corre([[-4, V_TUBO, piso(-4) + 0.04], [1, V_TUBO, HA + 0.03]], 0.45, 0, "crudo", 1.6, "crudo");
        // la tierra removida por donde va el tubo enterrado (de la calle a la orilla)
        losa(marcas, U_CALLE + AC + 0.6, -14, V_TUBO - 0.7, V_TUBO + 0.7, 2, 1.4, () => HL + 0.03, (u, v) => cTierra.clone().multiplyScalar(0.85 + 0.15 * ruido(u, v, 2, 27)));

        // ================= LA PLANTA
        const g = (nm) => G[nm].s, ga = (nm) => G[nm].a;
        // ---- el patio de concreto, la cerca, el portón y la entrada desde la calle
        losa(g("patio"), PL.u0, PL.u1, PL.v0, PL.v1, 4, 4, () => HL + 0.03, (u, v) => cPatio.clone().lerp(cConcreto, 0.3).multiplyScalar(0.9 + 0.1 * ruido(u, v, 5, 74)));
        { const lados = [[PL.u0, PL.v0, PL.u1, PL.v0], [PL.u1, PL.v0, PL.u1, PL.v1], [PL.u1, PL.v1, PL.u0, PL.v1], [PL.u0, PL.v1, PL.u0, PL.v0]];
          const P0 = 30, P1 = 38;    // el portón (lado de la calle, v 30…38)
          lados.forEach(([ua, va, ub, vb], k) => {
            const L = Math.hypot(ub - ua, vb - va), n = Math.round(L / 3);
            for (let q = 0; q <= n; q++) { const u = ua + (ub - ua) * q / n, v = va + (vb - va) * q / n;
              if (k === 3 && v > P0 && v < P1) continue;
              cw(g("patio"), u - 0.06, u + 0.06, v - 0.06, v + 0.06, HL, HL + 2.0, cMetal); }
            for (const h of [0.5, 1.2, 1.9]) {
              if (k === 3) { twu(g("patio"), ua, va, HL + h, ua, P1, HL + h, 0.02, 4, cMetal, null); twu(g("patio"), ua, P0, HL + h, ub, vb, HL + h, 0.02, 4, cMetal, null); }
              else twu(g("patio"), ua, va, HL + h, ub, vb, HL + h, 0.02, 4, cMetal, null);
            }
          });
          for (const v of [P0, P1]) cw(g("patio"), PL.u0 - 0.12, PL.u0 + 0.12, v - 0.12, v + 0.12, HL, HL + 2.3, cMetal);
          losa(g("patio"), U_CALLE + AC, PL.u0, P0 + 0.5, P1 - 0.5, 2, 3.5, () => HL + 0.04, (u, v) => cCalle.clone().multiplyScalar(0.95 + 0.08 * ruido(u, v, 3, 75)));
        }
        // ---- la llegada del colector: la caja (pozo) de llegada, con su tapa, y el tubo que sale de la tierra hacia las rejas
        { const s = g("entrada"); cw(s, -62.5, -57.5, -58.5, -53.5, HL, HL + 1.4, cConcreto, { tope: cConcretoO });
          disco(s, -60, -56, HL + 1.41, 0.7, 16, cMetal); disco(s, -60, -56, HL + 1.42, 0.5, 16, cHueco.clone().lerp(cMetal, 0.5));
          twu(s, -57.5, -56, HL + 0.8, -54.2, -56, HL + 0.8, 0.4, 14, cTubo, null);
          twu(s, -65, -56, HL - 0.3, -62.5, -56, HL + 0.5, 0.4, 14, cTubo, null); }
        losa(marcas, U_CALLE + AC + 0.6, -65, -56.7, -55.3, 2, 1.4, () => HL + 0.03, (u, v) => cTierra.clone().multiplyScalar(0.85 + 0.15 * ruido(u, v, 2, 28)));
        // ---- el canal de rejas: paredes, agua café, la reja fina de barras, la pasarela y el contenedor de lo que se retira
        const CR = { u0: -53.2, u1: -50.8, v0: -57, v1: -44 }, hC = HL + 1.1;
        { const s = g("rejas"), a = ga("rejas");
          tanque(s, a, CR.u0, CR.u1, CR.v0, CR.v1, hC, 0.3, cConcreto, (u, v) => cCafe.clone().multiplyScalar(0.92 + 0.12 * ruido(u, v, 0.8, 28)));
          for (let u = CR.u0 + 0.15; u < CR.u1; u += 0.22) twu(s, u, -49.2, HL + 0.3, u, -50.0, hC + 0.5, 0.025, 4, cMetal, null);
          cw(s, CR.u0 - 0.3, CR.u1 + 0.3, -50.2, -49.9, hC + 0.45, hC + 0.55, cBaranda);
          cw(s, CR.u1 + 0.3, CR.u1 + 1.6, -51.4, -48.4, HL, HL + 0.12, cMetal);                            // la plataforma del operario
          cw(s, CR.u1 + 1.8, CR.u1 + 3.0, -48.0, -46.2, HL, HL + 1.0, tonos.secundario.clone().lerp(cMetal, 0.5), { tope: cHueco });   // el contenedor
          for (let k = 0; k < 4; k++) gema(s, E(CR.u1 + 2.1 + 0.3 * k, -47.4 + 0.25 * (k % 2), HL + 1.02), 0.25 * M, 0.12 * M, 0.2 * M, k, cLodo.clone().multiplyScalar(0.9 + 0.1 * k));
          corre([[-52, -56.5], [-52, -44.2]], 0.35, hC - 0.27, "crudo", 1.3, "rejas"); }
        // ---- el desarenador: dos canales con sus compuertas (volantes) a la entrada y a la salida
        const DS = [[-55.0, -52.6], [-51.4, -49.0]], hD = HL + 1.3;
        { const s = g("desarenador"), a = ga("desarenador");
          DS.forEach(([u0, u1], k) => {
            tanque(s, a, u0, u1, -43, -30, hD, 0.3, cPintado, (u, v) => cCafe.clone().lerp(cArena, 0.15).multiplyScalar(0.9 + 0.12 * ruido(u, v, 0.9, 29 + k)));
            for (const v of [-42.4, -30.6]) { cw(s, u0 - 0.1, u1 + 0.1, v - 0.1, v + 0.1, HL + 0.4, hD + 0.6, cMetal);
              twu(s, (u0 + u1) / 2, v, hD + 0.6, (u0 + u1) / 2, v, hD + 1.3, 0.05, 6, cMetal, null);
              cilU(s, (u0 + u1) / 2, v, hD + 1.3, hD + 1.38, 0.38, 14, cBaranda, cBaranda); }
            corre([[(u0 + u1) / 2, -42.6], [(u0 + u1) / 2, -30.4]], 0.3, hD - 0.27, "crudo", 1.0, "desarenador");
          });
          cw(s, -56, -48, -44, -43.3, HL, HL + 0.9, cConcreto, { tope: cConcretoO });          // la repartición
          twu(s, -52, -44.2, HL + 0.8, -52, -43.3, HL + 0.8, 0.4, 14, cTubo, null); }
        // ---- la trampa de grasas: un tanque con su mampara, la grasa que flota en una orilla y la tapa a medias
        { const s = g("grasas"), a = ga("grasas"), h = HL + 1.4;
          tanque(s, a, -56, -48, -28.5, -21.5, h, 0.3, cConcreto, (u, v) => (u < -54 ? cCafe.clone().lerp(cArena, 0.4).multiplyScalar(1.1) : cCafe).clone().multiplyScalar(0.92 + 0.1 * ruido(u, v, 0.7, 31)));
          cw(s, -54.1, -53.9, -28.5, -21.5, HL + 0.5, h + 0.1, cConcreto);
          cw(s, -56.3, -52, -28.8, -25.2, h, h + 0.12, cConcretoO);
          twu(s, -52, -29.8, HL + 0.8, -52, -28.8, HL + 0.8, 0.4, 14, cTubo, null);
          twu(s, -52, -21.2, HL + 0.8, -52, PRIM[1] - PRIM[2] - 0.3, HL + 0.8, 0.4, 14, cTubo, null);
          corre([[-52.5, -28.2], [-52.5, -21.8]], 0.4, h - 0.28, "crudo", 0.8, "grasas"); }
        // ---- los sedimentadores circulares (primario y secundario): muro, agua por anillos, canaleta, columna y puente que gira
        const puentes = [];
        const sedimentador = (nm, [cu, cv, R], cDentro, cBorde) => {
          const s = g(nm), a = ga(nm), hc = HL + 2.2, n = 36;
          cilU(s, cu, cv, HL, hc, R + 0.3, n, cPintado, null);
          corona(s, cu, cv, hc, R, R + 0.3, n, cConcretoO);
          cilU(s, cu, cv, HL, HL + 0.4, R + 0.35, n, cZocalo, null);
          disco(a, cu, cv, hc - 0.25, R, n, (f) => cDentro.clone().lerp(cBorde, f), 4);
          cilU(s, cu, cv, hc - 0.45, hc - 0.1, R - 0.35, n, cMetal, null);                 // la canaleta del vertedero
          cilU(s, cu, cv, hc - 0.4, hc + 0.9, 0.5, 16, cConcreto, cConcretoO);              // la columna del centro
          for (let k = 0; k < 4; k++) { const an = TAU * (k + 0.5) / 4; twu(s, cu + (R + 0.3) * Math.cos(an), cv + (R + 0.3) * Math.sin(an), hc, cu + (R + 1.6) * Math.cos(an), cv + (R + 1.6) * Math.sin(an), HL, 0.06, 6, cMetal, null); }
          // el puente que gira: en ejes locales (x a lo largo del radio)
          const b = nueva(), L = (x, y, z) => [x, y, z];
          bx(b, L, 0, R + 0.35, 0, 0.18, -0.5, 0.5, cMetal);
          for (const sg of [-1, 1]) { tubo(b, [0, 0.18, sg * 0.5], [R + 0.35, 0.18, sg * 0.5], 0.03, 4, cBaranda, null); tubo(b, [0, 1.0, sg * 0.5], [R + 0.35, 1.0, sg * 0.5], 0.035, 6, cBaranda, null);
            for (let x = 0.4; x < R + 0.4; x += 1.3) tubo(b, [x, 0.18, sg * 0.5], [x, 1.0, sg * 0.5], 0.03, 4, cBaranda, null); }
          bx(b, L, -0.6, 0.6, 0.18, 0.9, -0.6, 0.6, tonos.secundario.clone().lerp(cMetal, 0.4));
          bx(b, L, R - 0.1, R + 0.5, -0.4, 0.5, -0.5, 0.5, cMetal);                         // el carro de la rueda sobre el muro
          tubo(b, [R - 0.4, 0.0, 0], [R - 0.4, -1.6, 0], 0.06, 6, cMetal, null);
          bx(b, L, 0.5, R - 0.3, -1.65, -1.55, -0.05, 0.05, cMetal);                      // la rastra
          bx(b, L, 0.5, R - 0.3, -0.05, 0.05, -0.6, -0.5, cEspumaP);                       // el desnatador
          const geo = malla.geometria(b); geo.scale(M, M, M);
          const m = new THREE.Mesh(geo, malla.material({})); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); mats.push(m.material);
          puentes.push({ m, P: E(cu, cv, hc + 0.9), per: 50 + 10 * puentes.length, ph: hz(puentes.length, 81), grupo: nm });
        };
        sedimentador("primario", PRIM, cCafe.clone().multiplyScalar(0.95), cCafe.clone().lerp(cPardo, 0.6));
        sedimentador("secundario", SEC, cPardo.clone().lerp(cClara, 0.3), cClara);
        // ---- la aireación: dos tanques lado a lado, con su canal de reparto, pasarelas con baranda y la parrilla de aire
        const hT = HL + 2.6, burb = [], espumas = [];
        { const s = g("aireacion"), a = ga("aireacion");
          cw(s, -61, -41, 1.3, 3.2, HL, hT - 0.5, cConcreto, { tope: cConcretoO });               // el canal de reparto
          losa(a, -60.6, -41.4, 1.7, 2.8, 1, 1.1, () => hT - 0.75, () => cCafe.clone().lerp(cPardo, 0.3));
          TQ.forEach((T, k) => {
            tanque(s, a, TQU[0], TQU[1], T.v0, T.v1, hT, 0.35, cPintado, (u, v) => cPardo.clone().lerp(cEspumaP, 0.12 * ruido(u, v, 1.4, 33 + k)).multiplyScalar(0.92 + 0.12 * ruido(u, v, 0.6, 35 + k)));
            // la parrilla de aire que baja al fondo (los bajantes por la orilla del tanque)
            for (let u = TQU[0] + 2; u < TQU[1] - 1; u += 3) { twu(s, u, T.v1 + 0.1, hT + 0.7, u, T.v1 + 0.1, HL + 0.4, 0.07, 8, cTuboL, null); cw(s, u - 0.15, u + 0.15, T.v1 + 0.0, T.v1 + 0.3, hT + 0.35, hT + 0.55, cBaranda); }
            twu(s, TQU[0] - 0.5, T.v1 + 0.1, hT + 0.7, TQU[1] + 0.5, T.v1 + 0.1, hT + 0.7, 0.14, 10, cTuboL, null);   // el cabezal de aire
            // la pasarela en el muro del lado, con barandas
            cw(s, TQU[0] - 0.4, TQU[1] + 0.4, T.v0 - 1.0, T.v0 - 0.35, hT - 0.05, hT + 0.08, cMetal);
            for (const vb of [T.v0 - 1.0, T.v0 - 0.35]) { twu(s, TQU[0], vb, hT + 1.1, TQU[1], vb, hT + 1.1, 0.035, 6, cBaranda, null);
              for (let u = TQU[0]; u <= TQU[1]; u += 2.5) twu(s, u, vb, hT + 0.08, u, vb, hT + 1.1, 0.03, 4, cBaranda, null); }
            // la entrada desde el canal y la salida hacia el secundario
            cw(s, TQU[0] + 0.5, TQU[0] + 1.5, T.v0 - 0.35, T.v0, hT - 0.9, hT - 0.4, cHueco);
            // las burbujas finas: una parrilla regular (los difusores) que hierve en la superficie
            for (let u = TQU[0] + 0.9; u < TQU[1] - 0.6; u += 1.35) for (let v = T.v0 + 0.8; v < T.v1 - 0.6; v += 1.35) {
              const i = burb.length; burb.push([u + 0.25 * (hz(i, 77) - 0.5), v + 0.25 * (hz(i, 78) - 0.5), hz(i, 79), 0.9 + 0.8 * hz(i, 80)]); }
            for (let j = 0; j < 7; j++) { const i = espumas.length; espumas.push({ u: TQU[0] + 2 + (TQU[1] - TQU[0] - 4) * hz(i, 82), v: T.v0 + 1.2 + (T.v1 - T.v0 - 2.4) * hz(i, 83), r: 0.4 + 0.45 * hz(i, 84), ph: hz(i, 85) * TAU, w: 0.25 + 0.2 * hz(i, 86) }); }
            corre([[TQU[0] + 1, (T.v0 + T.v1) / 2], [TQU[1] - 1, (T.v0 + T.v1) / 2]], 0.4, hT - 0.27, "pardo", 0.5, "aireacion");
          });
          corre([[-60.5, 2.25], [-41.5, 2.25]], 0.35, hT - 0.73, "crudo", 0.9, "aireacion");
          // del primario al canal de reparto
          twu(s, PRIM[0], PRIM[1] + PRIM[2] + 0.3, HL + 1.2, PRIM[0], 1.3, HL + 1.2, 0.4, 14, cTubo, null);
          // de la aireación al secundario (un tubo por tanque que se une)
          for (const T of TQ) twu(s, TQU[1] + 0.35, (T.v0 + T.v1) / 2, HL + 1.6, -38, (T.v0 + T.v1) / 2, HL + 1.6, 0.35, 12, cTubo, null);
          twu(s, -38, 8, HL + 1.6, -38, 19.4, HL + 1.6, 0.4, 12, cTubo, null);
          twu(s, -38, 16, HL + 1.6, SEC[0] - SEC[2] - 0.3, 16, HL + 1.6, 0.4, 12, cTubo, null); }
        // ---- los compresores: una caseta abierta con dos sopladores y el tubo de aire a los tanques (equipo aparte)
        { const s = g("compresores"), u0 = -61, u1 = -51, v0 = 26.5, v1 = 34.5, h = HL + 3.2;
          cw(s, u0, u1, v0, v1, HL, HL + 0.25, cConcreto, { tope: cConcretoO });
          for (const [uu, vv] of [[u0 + 0.2, v0 + 0.2], [u1 - 0.2, v0 + 0.2], [u0 + 0.2, v1 - 0.2], [u1 - 0.2, v1 - 0.2]]) cw(s, uu - 0.15, uu + 0.15, vv - 0.15, vv + 0.15, HL, h, cMetal);
          cw(s, u0, u1, v1 - 0.2, v1, HL, h, cMuros[1].clone().lerp(cConcreto, 0.4));
          cw(s, u0 - 0.4, u1 + 0.4, v0 - 0.5, v1 + 0.5, h, h + 0.15, cTeja2, { tope: cTeja2.clone().multiplyScalar(0.9) });
          for (let k = 0; k < 2; k++) { const uc = u0 + 3 + 4 * k;
            cw(s, uc - 1.3, uc + 1.3, 28.2, 31.6, HL + 0.25, HL + 0.45, cHueco);
            cw(s, uc - 1.1, uc + 1.1, 28.5, 30.2, HL + 0.45, HL + 1.6, tonos.secundario.clone().lerp(cMetal, 0.3), { tope: cMetal });     // el motor
            cilU(s, uc, 31.0, HL + 0.45, HL + 1.9, 0.6, 14, cTuboL, cMetal);                                                            // el soplador
            twu(s, uc, 31.0, HL + 1.9, uc, 31.0, HL + 2.7, 0.18, 10, cTuboL, null); twu(s, uc, 31.0, HL + 2.7, uc, 25.6, HL + 2.7, 0.18, 10, cTuboL, null); }
          // el colector de aire que baja hacia los dos cabezales
          twu(s, -59, 25.6, HL + 2.7, -53, 25.6, HL + 2.7, 0.2, 10, cTuboL, null);
          twu(s, -60.5, 25.6, HL + 2.7, -60.5, TQ[1].v1 + 0.1, hT + 0.7, 0.18, 10, cTuboL, null);
          twu(s, -60.5, TQ[1].v1 + 0.1, hT + 0.7, -60.5, TQ[0].v1 + 0.1, hT + 0.7, 0.18, 10, cTuboL, null);
          luces.push([u0 + 0.5, 30.5, h - 0.4, 0.5, "compresores"]); }
        // ---- el tanque de contacto de cloro: mamparas en zigzag, el clorador de tabletas y su caseta
        { const s = g("cloro"), a = ga("cloro"), h = HL + 1.6;
          tanque(s, a, CL.u0, CL.u1, CL.v0, CL.v1, h, 0.3, cPintado, (u, v) => cClara.clone().lerp(cAgua, 0.08 * (u - CL.u0) / (CL.u1 - CL.u0)).multiplyScalar(0.95 + 0.08 * ruido(u, v, 0.8, 37)));
          for (let k = 1; k < 6; k++) { const u = CL.u0 + (CL.u1 - CL.u0) * k / 6, lado = k % 2; cw(s, u - 0.1, u + 0.1, lado ? CL.v0 : CL.v0 + 1.4, lado ? CL.v1 - 1.4 : CL.v1, HL + 0.3, h + 0.05, cConcreto, { tope: cConcretoO }); }
          // el clorador de tabletas (un cilindro con tapa) en la entrada
          cilU(s, CL.u0 - 1.4, CL.v1 - 1.5, HL, HL + 1.3, 0.45, 16, cTuboL.clone().lerp(cMetal, 0.4), cMetal);
          twu(s, CL.u0 - 1.4, CL.v1 - 1.5, HL + 0.8, CL.u0 - 0.3, CL.v1 - 1.5, HL + 0.8, 0.12, 8, cTuboL, null);
          // del secundario al cloro y del cloro a la salida
          twu(s, SEC[0] + 2, SEC[1] - SEC[2] - 0.3, HL + 1.0, SEC[0] + 2, CL.v1 + 0.3, HL + 1.0, 0.35, 12, cTubo, null);
          let ss = 0; for (let k = 0; k < 6; k++) { const ua = CL.u0 + (CL.u1 - CL.u0) * (k + 0.5) / 6, vA = k % 2 ? CL.v1 - 0.7 : CL.v0 + 0.7, vB = k % 2 ? CL.v0 + 0.7 : CL.v1 - 0.7;
            ss = corre([[ua, vA], [ua, vB]], 0.3, h - 0.27, "clara", 0.6, "cloro", ss); } }
        // ---- la salida: el tubo que cruza a la orilla, el cabezal y la boca sobre el río
        const hSal = piso(-4) + 0.55;
        { const s = g("salida");
          twu(s, CL.u1 + 0.3, SAL_V, HL + 1.1, -11, SAL_V, HL + 1.1, 0.4, 14, cTubo, null);
          cw(s, -12, -10, SAL_V - 1, SAL_V + 1, HL, HL + 1.4, cConcreto, { tope: cConcretoO });    // la caja de registro de la salida
          twu(s, -10, SAL_V, HL + 1.0, -4.2, SAL_V, hSal, 0.4, 14, cTubo, null);
          twu(s, -4.35, SAL_V, hSal, -4.1, SAL_V, hSal, 0.46, 14, cTuboO, cHueco);
          cw(s, -5.3, -4.5, SAL_V - 1.3, SAL_V + 1.3, piso(-5) - 0.1, hSal + 0.6, cConcreto, { tope: cConcretoO });
          losa(s, -4.1, 0.8, SAL_V - 1.0, SAL_V + 1.0, 0.5, 0.5, (u) => piso(u) + 0.03, (u, v) => cArenaM.clone().lerp(cClara, 0.3).multiplyScalar(0.9 + 0.1 * ruido(u, v, 1, 38)));
          corre([[CL.u1 + 0.3, SAL_V, HL + 1.55], [-11, SAL_V, HL + 1.55]], 0.25, 0, "clara", 1.2, "salida");
          corre([[-4, SAL_V, piso(-4) + 0.05], [1, SAL_V, HA + 0.03]], 0.4, 0, "clara", 1.3, "salida"); }
        // ---- los lodos: el digestor (cilindro con domo y tubo de gas), las bombas y el patio de secado; tubos quietos
        { const s = g("lodos"), a = ga("lodos"), [du, dv, R] = DIG, h = HL + 5.0, n = 32;
          cilU(s, du, dv, HL, h, R, n, cPintado.clone().multiplyScalar(0.96), null);
          cilU(s, du, dv, HL, HL + 0.5, R + 0.08, n, cZocalo, null);
          for (let rg = 0; rg < 4; rg++) { const f0 = rg / 4, f1 = (rg + 1) / 4, r0 = R * Math.cos(f0 * Math.PI / 2), r1 = R * Math.cos(f1 * Math.PI / 2), z0 = h + 1.6 * Math.sin(f0 * Math.PI / 2), z1 = h + 1.6 * Math.sin(f1 * Math.PI / 2);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              quad(s, [[du + r0 * Math.cos(a0), dv + r0 * Math.sin(a0), z0], [du + r1 * Math.cos(a0), dv + r1 * Math.sin(a0), z1], [du + r1 * Math.cos(a1), dv + r1 * Math.sin(a1), z1], [du + r0 * Math.cos(a1), dv + r0 * Math.sin(a1), z0]], cConcreto.clone().multiplyScalar(0.9 + 0.1 * (rg % 2))); } }
          twu(s, du, dv, h + 1.5, du, dv, h + 2.6, 0.12, 10, cMetal, null); twu(s, du, dv, h + 2.6, du + 1.2, dv, h + 2.6, 0.1, 8, cMetal, cHueco);
          // la escalera de gato
          for (const e of [-0.3, 0.3]) twu(s, du + R + 0.1, dv + e, HL, du + R + 0.1, dv + e, h + 0.4, 0.035, 4, cMetal, null);
          for (let z = HL + 0.4; z < h; z += 0.45) twu(s, du + R + 0.1, dv - 0.3, z, du + R + 0.1, dv + 0.3, z, 0.025, 4, cMetal, null);
          // la caseta de bombas de lodo y los tubos: secundario → digestor → patio (sin correr: no se dibujan a plena marcha)
          cw(s, -16.5, -13.5, 6.5, 9.5, HL, HL + 2.0, cMuros[2].clone().lerp(cConcreto, 0.4), { tope: cLosaT });
          twu(s, SEC[0] + 4.5, SEC[1] - 5.5, HL + 0.5, -15, 8, HL + 0.5, 0.2, 10, cTuboL, null);
          twu(s, -15, 6.5, HL + 0.5, -15, dv, HL + 0.5, 0.2, 10, cTuboL, null);
          twu(s, -15, dv, HL + 0.5, du + R, dv, HL + 0.5, 0.2, 10, cTuboL, null);
          twu(s, du, dv - R, HL + 0.5, du, -38.5, HL + 0.5, 0.2, 10, cTuboL, null);
          // el patio de secado: cuatro celdas con lodo agrietado, muros bajos
          for (let k = 0; k < 4; k++) { const u0 = -34 + 5 * k, u1 = u0 + 4.6, v0 = -56, v1 = -39;
            losa(a, u0, u1, v0, v1, 0.6, 0.6, () => HL + 0.3, (u, v) => cLodo.clone().multiplyScalar(ruido(u, v, 0.55, 40 + k) < 0.22 ? 0.6 : (k === 1 ? 0.75 : 0.95) + 0.1 * ruido(u, v, 2, 44)));
            cw(s, u0 - 0.2, u0, v0, v1, HL, HL + 0.55, cConcreto, { tope: cConcretoO }); }
          cw(s, -14.2, -14.0, -56, -39, HL, HL + 0.55, cConcreto, { tope: cConcretoO });
          cw(s, -34.2, -14.0, -56.2, -56, HL, HL + 0.55, cConcreto, { tope: cConcretoO }); cw(s, -34.2, -14.0, -39, -38.8, HL, HL + 0.55, cConcreto, { tope: cConcretoO });
          // una carretilla y una pala junto al patio
          cw(s, -36.4, -35.2, -45.2, -44.4, HL + 0.35, HL + 0.75, cMetal, { tope: cLodo }); twu(s, -35.8, -44.8, HL + 0.2, -35.8, -44.8, HL + 0.35, 0.18, 10, cHueco, null);
          twu(s, -36.6, -46.5, HL + 0.05, -35.6, -47.6, HL + 1.4, 0.03, 4, cTronco, null); }
        // ---- el edificio de control: losa con pretil, puerta, ventanas y la unidad del techo; la lámpara de la puerta
        { const s = g("edificio"), u0 = -42, u1 = -30, v0 = 34, v1 = 44, hb = HL + 3.4;
          cw(s, u0, u1, v0, v1, HL, hb, cMuros[2].clone().lerp(cConcreto, 0.4), { tope: cLosaT });
          cw(s, u0 - 0.05, u1 + 0.05, v0 - 0.05, v1 + 0.05, HL, HL + 0.5, cZocalo, { sinTope: true });
          for (const [a0, a1, b0, b1] of [[u0, u1, v0, v0 + 0.2], [u0, u1, v1 - 0.2, v1], [u0, u0 + 0.2, v0, v1], [u1 - 0.2, u1, v0, v1]]) cw(s, a0, a1, b0, b1, hb, hb + 0.45, cConcreto, { tope: cConcretoO });
          cw(s, -37.5, -35, 38, 40.5, hb, hb + 0.9, cMetal);
          quad(s, [[u1 + 0.03, 38.4, HL + 0.05], [u1 + 0.03, 39.6, HL + 0.05], [u1 + 0.03, 39.6, HL + 2.2], [u1 + 0.03, 38.4, HL + 2.2]], cPuerta, haciaU(1));
          for (const vv of [36, 42]) quad(noche ? vid : s, [[u1 + 0.03, vv - 0.9, HL + 1.1], [u1 + 0.03, vv + 0.9, HL + 1.1], [u1 + 0.03, vv + 0.9, HL + 2.3], [u1 + 0.03, vv - 0.9, HL + 2.3]], noche ? cVidrio : cVidrioA, haciaU(1));
          for (const uu of [-39.5, -35.5]) quad(noche ? vid : s, [[uu - 0.9, v0 - 0.03, HL + 1.1], [uu + 0.9, v0 - 0.03, HL + 1.1], [uu + 0.9, v0 - 0.03, HL + 2.3], [uu - 0.9, v0 - 0.03, HL + 2.3]], noche ? cVidrio : cVidrioA, haciaV(-1));
          luces.push([u1 + 0.4, 39, HL + 2.6, 0.6, "edificio"]); }
        // ---- las lámparas de la planta
        for (const [u, v] of [[-64, -60], [-64, -18], [-64, 22], [-12, -60], [-12, -24], [-12, 22], [-12, 48], [-46, 48]]) {
          twu(g("tubos"), u, v, HL, u, v, HL + 6, 0.07, 10, cMetal, cHueco); twu(g("tubos"), u, v, HL + 6, u + (u < -30 ? 0.9 : -0.9), v, HL + 6, 0.05, 6, cMetal, null);
          luces.push([u + (u < -30 ? 0.9 : -0.9), v, HL + 5.9, 0.85, "tubos"]); }
        // ---- la recirculación: del secundario de vuelta al canal de reparto de la aireación (corre lodo, despacio)
        { const s = g("tubos"), hr = HL + 2.9, R = [[-30, 8.2, HL + 0.5], [-30, 8.2, hr], [-38.8, 3.4, hr], [-38.8, -1.2, hr], [-50, -1.2, hr], [-50, 1.3, hr]];
          // la bomba de recirculación junto al secundario
          cw(s, R[0][0] - 0.8, R[0][0] + 0.8, R[0][1] - 0.8, R[0][1] + 0.8, HL, HL + 1.0, tonos.secundario.clone().lerp(cMetal, 0.3), { tope: cMetal });
          for (let k = 0; k + 1 < R.length; k++) twu(s, R[k][0], R[k][1], R[k][2], R[k + 1][0], R[k + 1][1], R[k + 1][2], 0.25, 12, cTuboL.clone().lerp(cLodo, 0.35), null);
          for (let k = 2; k + 1 < R.length; k++) { const [a0, b0] = R[k], [a1, b1] = R[k + 1], L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.round(L / 3));
            for (let q = 0; q <= n; q++) { const u = a0 + (a1 - a0) * q / n, v = b0 + (b1 - b0) * q / n; twu(s, u, v, HL, u, v, hr - 0.25, 0.06, 6, cMetal, null); } }
          corre(R.slice(1).map(([u, v, h]) => [u, v, h + 0.27]), 0.16, 0, "lodo", 0.5, "tubos"); }

        // ================= las mallas fijas
        poner(agua, { desfase: 1 }, 1);
        poner(suelo, { desfase: 2 }, 2);
        poner(marcas, { desfase: 3 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(techos, {}, 3);
        poner(plantas, {}, 3);
        const mVid = poner(vid, { desfase: 3 }, 4, []);
        const mLote = poner(lote, { desfase: 3 }, 3);
        const mTuboC = poner(tuboC, {}, 3);
        // los grupos de la planta: cada uno en su malla, con el origen en su base (sube escalando la altura)
        const grupos = ORDEN.map((nm) => {
          const Gr = G[nm], B = E(Gr.c[0], Gr.c[1], 0), out = [];
          for (const [acc, orden, op] of [[Gr.s, 3, {}], [Gr.a, 2, { desfase: 2 }]]) {
            if (!acc.idx.length) continue;
            const geo = malla.geometria(acc); geo.translate(-B[0], -B[1], -B[2]);
            const m = new THREE.Mesh(geo, malla.material(op)); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); mats.push(m.material);
            m.position.set(B[0], B[1], B[2]); out.push(m);
          }
          return { nm, k: Gr.k, ms: out };
        });
        const kGrupo = {};
        // el agua que corre: guiones (sus colores se calculan con t)
        const gDash = malla.geometria(dash), matDash = malla.material({ desfase: 4 });
        const mDash = new THREE.Mesh(gDash, matDash); mDash.frustumCulled = false; mDash.renderOrder = 5; scene.add(mDash); mats.push(matDash);
        const colDash = gDash.attributes.color.array, posDash = gDash.attributes.position.array, pos0Dash = Float32Array.from(posDash);
        const lTop = sombra(0, 1, 0);
        const cFlujo = { crudo: [cCafe.clone().multiplyScalar(lTop * 0.75), cCafe.clone().lerp(cArena, 0.15).multiplyScalar(lTop * 1.25)],
          pardo: [cPardo.clone().multiplyScalar(lTop * 0.85), cEspumaP.clone().multiplyScalar(lTop * 1.1)],
          clara: [cClara.clone().multiplyScalar(lTop * 0.85), cClara.clone().lerp(cEspuma, 0.3).multiplyScalar(lTop * 1.15)],
          lodo: [cTuboL.clone().lerp(cLodo, 0.35).multiplyScalar(lTop), cLodo.clone().multiplyScalar(lTop * 0.7)] };

        // ================= las manchas en el río: la del tubo crudo (café, larga río abajo) y la de la salida (pálida, corta)
        const mancha = (v0, R, col, larga, k0) => {
          const a = nueva(), n = 40, NR = 6, cu = 2 + R * 0.35, C = E(cu, v0, HA + 0.012);
          const borde = (th) => R * (0.8 + 0.3 * ruido(Math.cos(th) * 3 + k0, Math.sin(th) * 3, 1.3, 92));
          for (let rg = 0; rg < NR; rg++) for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, f0 = rg / NR, f1 = (rg + 1) / NR;
            const ca = col.clone().lerp(cAguaB, Math.pow(f0, 1.5)), cb = col.clone().lerp(cAguaB, Math.pow(f1, 1.5));
            const P = (f, th) => { const s = Math.sin(th), st = s > 0 ? larga : 0.6; return E(cu + f * borde(th) * Math.cos(th) * 0.45, v0 + f * borde(th) * s * st, HA + 0.012); };
            const q = a.pos.length / 3;
            for (const [Q, c] of [[P(f0, a0), ca], [P(f1, a0), cb], [P(f1, a1), cb], [P(f0, a1), ca]]) { a.pos.push(Q[0] - C[0], Q[1] - C[1], Q[2] - C[2]); a.col.push(c.r * lTop, c.g * lTop, c.b * lTop); }
            a.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
          const m = new THREE.Mesh(malla.geometria(a), malla.material({ alfa: 0.85, desfase: 2 })); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); mats.push(m.material);
          m.position.set(C[0], C[1], C[2]); return m;
        };
        const mManchaC = mancha(V_TUBO, 9, cCafe.clone().lerp(cAguaB, 0.15), 2.4, 3);
        const mManchaS = mancha(SAL_V, 5, cClara.clone().lerp(cCafe, 0.25 * (1 - EF)), 1.6, 9);
        // ================= los chorros: gotas que caen de la boca a la orilla
        const gGota = (col) => { const a = nueva(); gema(a, [0, 0, 0], 0.12, 0.17, 0.12, 0, col, false); return malla.geometria(a); };
        const matG = malla.material({}); mats.push(matG);
        const gotas = [], gGC = gGota(cCafe.clone().multiplyScalar(1.1)), gGS = gGota(cClara);
        for (const [v, h, gg, tipo] of [[V_TUBO, hTb, gGC, "crudo"], [SAL_V, hSal, gGS, "salida"]])
          for (let j = 0; j < 10; j++) { const m = new THREE.Mesh(gg, matG); m.frustumCulled = false; m.renderOrder = 5; m.scale.setScalar(M); scene.add(m);
            gotas.push({ m, v, h, tipo, f0: j / 10 + 0.05 * hz(j + v, 95), dv: (hz(j + v, 96) - 0.5) * 0.5 }); }
        // ================= las burbujas finas de la aireación y la espuma que deriva
        const gB = (() => { const a = nueva(); gema(a, [0, 0, 0], 0.17, 0.07, 0.17, 0, cEspuma, false); return malla.geometria(a); })();
        const burbM = burb.map(() => { const m = new THREE.Mesh(gB, matG); m.frustumCulled = false; m.renderOrder = 5; m.scale.setScalar(M); scene.add(m); return m; });
        const gE = (() => { const a = nueva(); gema(a, [0, 0, 0], 1, 0.12, 0.7, 0, cEspuma.clone().lerp(cEspumaP, 0.3), true); return malla.geometria(a); })();
        const espM = espumas.map(() => { const m = new THREE.Mesh(gE, matG); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m; });
        // ================= la corriente del río: rayas claras que bajan con el agua (aditivas)
        const ND = 170, gD = new THREE.BufferGeometry(), posD = new Float32Array(ND * 4 * 3), colD = new Float32Array(ND * 4 * 3), idxD = [], RAY = [];
        for (let i = 0; i < ND; i++) { RAY.push([2 + (U_RIO1 - 4) * hz(i, 150), hz(i, 151), 1.2 + 2.4 * hz(i, 152), 0.8 + 0.8 * hz(i, 153), TAU * hz(i, 154)]); idxD.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
        gD.setAttribute("position", new THREE.BufferAttribute(posD, 3)); gD.setAttribute("color", new THREE.BufferAttribute(colD, 3)); gD.setIndex(idxD);
        const mD = new THREE.Mesh(gD, malla.material({ aditivo: true, desfase: 3 })); mD.frustumCulled = false; mD.renderOrder = 5; scene.add(mD);

        // ================= los operarios (sin rostro, genéricos): rejas, aireación, secundario, patio de secado
        const NP = clamp(p.personas | 0, 0, 4);
        const camisas = [tonos.secundario.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.medio.clone()];
        const GENTE = [[CR.u1 + 0.95, -49.9, -1, 0, "atender", "rejas"], [TQU[1] - 6, TQ[1].v0 - 0.68, 0, 1, "atender", "aireacion", hT + 0.08 - HL],
          [SEC[0] + SEC[2] + 1.4, SEC[1] - 1.5, -1, 0, "de_pie", "secundario"], [-37.4, -49.5, 1, 0, "atender", "lodos"]].slice(0, NP);
        const flP = NP ? ctx.flota("persona", NP, { tamano: K * 1.25, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i + p.semilla) % camisas.length],
          pose: (i) => GENTE[i][4] }) : null;

        // ================= las luces de noche: puntos que brillan y sus charcos de luz
        const NL = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        luces.forEach(([u, v, h, a], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = 2.2; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        // los charcos de luz: uno por lámpara, en su propia malla (los de la planta suben con ella)
        const charcos = [];
        if (noche) luces.forEach(([u, v, h, , gr]) => {
          const ch = nueva(), R = Math.min(8, h * 1.3), n = 18, c0 = cLuz.clone().multiplyScalar(0.13), hh = HL + 0.09, C = E(u, v, hh);
          ch.pos.push(0, 0, 0); ch.col.push(c0.r, c0.g, c0.b);
          for (let i = 0; i < n; i++) { const P = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), hh); ch.pos.push(P[0] - C[0], P[1] - C[1], P[2] - C[2]); ch.col.push(0, 0, 0); }
          for (let i = 0; i < n; i++) ch.idx.push(0, 1 + i, 1 + ((i + 1) % n));
          const m = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); m.position.set(C[0], C[1], C[2]);
          charcos.push({ m, gr });
        });

        const F0 = p.fase_lote !== null && p.fase_lote !== undefined ? clamp(p.fase_lote, 0, 1) : (p.estado === "terreno" ? 0 : 1);
        return { id: p.id, K, M, r, ux, uy, E, W, mats, vidrio: mVid ? mVid.material : null, BV: noche ? 1.7 : 1.0, DASH, colDash, gDash, cFlujo,
          posDash, pos0Dash, grupos, kGrupo, mLote, mTuboC, mManchaC, mManchaS, gotas, puentes, burb, burbM, espumas, espM, hT, RAY, posD, colD, gD, ND,
          flP, GENTE, luces, aP, gP, matP, charcos, noche, F0, hz };
      });
    },
    en(t, lista, ctx) {
      const { clamp, suave } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        if (s.vidrio) s.vidrio.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        const { E } = s;
        // ---- la fase «lote»: el evento manda; si no, el parámetro (o el estado)
        const F = ctx.faseEscrita && ctx.faseEscrita(s.id, "lote") ? clamp(ctx.fase(s.id, "lote"), 0, 1) : s.F0;
        const kOn = suave(0.97, 1.0, F);                        // la planta en marcha (lo que se mueve)
        const kCrudo = 1 - suave(0.85, 1.0, F);                 // el tubo municipal crudo
        for (const gr of s.grupos) {
          const a = 0.04 + 0.055 * gr.k, kg = gr.nm === "patio" ? suave(0, 0.12, F) : suave(a, a + 0.25, F);
          s.kGrupo[gr.nm] = kg;
          for (const m of gr.ms) { m.visible = kg > 0.002; m.scale.set(1, Math.max(0.002, kg), 1); }
        }
        const vivo = (nm) => (s.kGrupo[nm] || 0) > 0.995 && kOn > 0;
        // el lote y sus estacas: se ven en el terreno y se van cuando sube el patio
        if (s.mLote) s.mLote.visible = F < 0.12;
        // ---- el agua que corre: pulsos que avanzan (color = función de t y de dónde está el guion)
        for (const D of s.DASH) {
          const on = D.grupo === "crudo" ? kCrudo : vivo(D.grupo) ? kOn : 0;
          const f = fr(D.s / 6 - t * D.vel / 6), a = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.cos(TAU * f), 3);
          const [c0, c1] = s.cFlujo[D.tipo];
          const rr = (c0.r + (c1.r - c0.r) * a) * on, gg = (c0.g + (c1.g - c0.g) * a) * on, bb = (c0.b + (c1.b - c0.b) * a) * on;
          for (let j = 0; j < 4; j++) { const o = (D.i0 + j) * 3; s.colDash[o] = rr; s.colDash[o + 1] = gg; s.colDash[o + 2] = bb;
            // un guion apagado (on = 0) no se dibuja: sus cuatro vértices caen sobre el primero
            const o0 = on > 0.01 ? o : D.i0 * 3; s.posDash[o] = s.pos0Dash[o0]; s.posDash[o + 1] = s.pos0Dash[o0 + 1]; s.posDash[o + 2] = s.pos0Dash[o0 + 2]; }
        }
        s.gDash.attributes.color.needsUpdate = true; s.gDash.attributes.position.needsUpdate = true;
        // ---- las manchas en el río: la cruda con el tubo, la de la salida con la planta; respiran
        s.mManchaC.visible = kCrudo > 0.01; s.mManchaC.scale.set(Math.max(0.01, kCrudo) * (0.95 + 0.05 * Math.sin(t * 0.5)), 1, Math.max(0.01, kCrudo) * (0.95 + 0.05 * Math.sin(t * 0.5)));
        s.mManchaC.material.uniforms.uAlfa.value = 0.85 * kCrudo;
        const kS = vivo("salida") ? kOn : 0;
        s.mManchaS.visible = kS > 0.01; s.mManchaS.scale.setScalar(Math.max(0.01, kS) * (0.95 + 0.05 * Math.sin(t * 0.6 + 1)));
        s.mManchaS.material.uniforms.uAlfa.value = 0.7 * kS;
        // ---- las gotas de los chorros: de la boca a la orilla (caída con gravedad), en bucle
        for (const Gt of s.gotas) {
          const k = Gt.tipo === "crudo" ? kCrudo : kS, q = fr(t * 1.6 + Gt.f0);
          Gt.m.visible = k > 0.05;
          const P = E(-4 + 1.1 * q, Gt.v + Gt.dv, Gt.h - 0.1 - (Gt.h - 0.12) * q * q);
          Gt.m.position.set(P[0], P[1], P[2]); Gt.m.scale.setScalar(s.M * (1 - 0.4 * q) * Math.max(0.01, k));
        }
        // ---- los puentes de los sedimentadores giran despacio (cuando su tanque está de pie)
        for (const Pn of s.puentes) { const kg = s.kGrupo[Pn.grupo] || 0;
          Pn.m.visible = kg > 0.99; Pn.m.position.set(Pn.P[0], Pn.P[1], Pn.P[2]); Pn.m.rotation.set(0, TAU * (t / Pn.per + Pn.ph) * kOn, 0); }
        // ---- las burbujas finas: suben, crecen y se apagan; la espuma deriva en círculos lentos
        const vA = vivo("aireacion");
        s.burb.forEach(([u, v, ph, per], i) => {
          const m = s.burbM[i]; m.visible = vA;
          if (!vA) return;
          const q = fr(t / per + ph), P = E(u, v, s.hT - 0.29 + 0.1 * q);
          m.position.set(P[0], P[1], P[2]); m.scale.setScalar(s.M * Math.max(1e-4, Math.sin(Math.PI * q)) * 1.1);
        });
        s.espumas.forEach((e, i) => {
          const m = s.espM[i]; m.visible = vA;
          if (!vA) return;
          const P = E(e.u + 0.9 * Math.cos(t * e.w + e.ph), e.v + 0.6 * Math.sin(t * e.w * 1.3 + e.ph), s.hT - 0.26);
          m.position.set(P[0], P[1], P[2]); m.scale.setScalar(s.M * e.r * (0.9 + 0.1 * Math.sin(t * 1.7 + e.ph))); m.rotation.set(0, e.ph + 0.2 * t * e.w, 0);
        });
        // ---- la corriente del río: rayas que bajan (v+), aparecen y se apagan
        for (let i = 0; i < s.ND; i++) {
          const [u, v0, L, w, ph] = s.RAY[i], q = fr(v0 + t * w * 0.8 / 160), v = -LV + 2 * LV * q;
          const a = Math.pow(Math.max(0, Math.sin(Math.PI * fr(t * w * 0.18 + ph / TAU))), 3) * (s.noche ? 0.1 : 0.22) * Math.min(1, (LV - Math.abs(v)) / 6);
          const P = [E(u - 0.07, v - L / 2, HA + 0.02), E(u + 0.07, v - L / 2, HA + 0.02), E(u + 0.07, v + L / 2, HA + 0.02), E(u - 0.07, v + L / 2, HA + 0.02)];
          P.forEach((Q, j) => { s.posD.set(Q, (i * 4 + j) * 3); s.colD.set([0.9 * a, 0.95 * a, a], (i * 4 + j) * 3); });
        }
        s.gD.attributes.position.needsUpdate = true; s.gD.attributes.color.needsUpdate = true;
        // ---- las luces: las de la planta solo cuando su grupo está de pie
        if (s.noche) {
          s.luces.forEach(([, , , a, gr], j) => { s.aP[j * 2] = gr ? a * ((s.kGrupo[gr] || 0) > 0.98 ? 1 : 0) : a; });
          s.gP.attributes.aK.needsUpdate = true;
          for (const c of s.charcos) c.m.visible = !c.gr || (s.kGrupo[c.gr] || 0) > 0.98;
        }
        // ---- los operarios: solo con la planta en marcha
        if (s.flP) {
          s.GENTE.forEach((g, i) => {
            const [x, y] = s.W(g[0], g[1]), dx = g[2] * s.ux - g[3] * s.uy, dy = g[2] * s.uy + g[3] * s.ux, l = Math.hypot(dx, dy) || 1;
            const k = vivo(g[5]) ? 1 : 0;
            s.flP.poner(i, x, y, dx / l, dy / l, k, 0, 0, g[6] ? { lev: g[6] * s.K } : null);
          });
          s.flP.listo();
        }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
  // lo que la pieza publica para sus eventos: sus constantes y dónde va cada etapa (u, v en metros)
  MAQ.PLANTATRATAMIENTO = { ORDEN, PRIM, SEC, DIG, TQ, TQU, CL, LOTE, V_TUBO, SAL_V };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
