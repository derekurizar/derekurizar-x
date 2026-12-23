// Pieza «cuadracomercio» (ficha: cuadracomercio.json; reglas: scripts/maqueta_tipos/cuadracomercio.py): una cuadra
// GENÉRICA de colonia urbana densa en un día cualquiera, centrada en `lugar` y orientada por `rumbo` (u: a lo largo de la
// calle; v: a su izquierda). Todo en METROS locales × `tamano`.
// El lugar: la calle de asfalto con parches y tragantes, banquetas con bordillo y juntas, la calle que cruza en la esquina.
// Lado +v: una fila de `casas` casas de block (repelladas y pintadas o de block visto con sus juntas) de uno y dos niveles
// (puerta de metal, portón, ventanas con balcón de hierro, terraza con pretil, tinaco y varillas, o lámina con piedras) y,
// en la esquina, la TIENDA de barrio: persiana enrollada arriba, toldo de lámina, franja pintada sin letras, mostrador con
// reja y ventanilla, estanterías con cajas sin marca, refrigerador, cajillas y una banca; la comerciante despacha a una
// vecina. Lado −v: otra fila de casas de un nivel (o, con `enfrente: false`, un solar con tapia baja de block, pilares y
// arbustos, para que una cámara desde la calle vea la banqueta y la gente) y la PARADA (techo de lámina, banca, respaldo de
// malla, placa en blanco). Publica también «calle_ojo»: adónde mira una cámara a 2–4 m sobre el asfalto.
// EL BUS urbano genérico (sin rótulos ni ruta; ventanas abiertas, puerta plegable, asientos y el piloto al volante) llega
// (`bus_llega_desde`), frena, se detiene con su puerta junto a la parada, la abre y los que esperan suben uno a uno; con
// `bus_espera_s` cierra y arranca. Motos y carros pasan; postes, cables, acometidas, un transformador, lámparas y un árbol.
// Sin rótulos, letras, números ni marcas. NUNCA dibuja un cobro, una amenaza, un arma, un pandillero ni una víctima.
// Publica MAQ.CUADRACOMERCIO.piezas[id] = {bus(t), W2, lugares} y sus casas con ctx.publicarCasas. Seek puro: todo sale de t.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.05, CA = 4, BQ = 5.8, HB = 0.15, V0 = -17, V1 = 17, LOTE = 6.6, LOTE_T = 8;
  const BV = -2.15, BUS_PUERTA = 4.45, BUS_L = 5.5;      // el carril del bus (v de su centro), su puerta (a local) y su medio largo
  // la traza (la misma que en la regla de Python)
  const traza = (n) => {
    const lrow = n * LOTE + LOTE_T, u0 = -lrow / 2, xb0 = lrow / 2, xu0 = xb0 + 1.8, xu1 = xu0 + 8, xb1 = xu1 + 1.8, u1 = xb1 + 8;
    const up = u0 + 0.42 * lrow;
    return { lrow, u0, xb0, xu0, xu1, xb1, u1, up, ub: up + 3.5 - BUS_PUERTA };
  };
  MAQ.CUADRACOMERCIO = { traza, BV, piezas: {} };

  MAQ.PIEZAS.cuadracomercio = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cAsf = tonos.asfalto.clone().lerp(tonos.pavimento, 0.22).multiplyScalar(oscuro ? 1.05 : 1);
      const cBanq = tonos.pavimento.clone().lerp(tonos.arena, 0.25).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cJunta = cBanq.clone().multiplyScalar(0.8);
      const cBord = cBanq.clone().lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.3 : 1.08);
      const cCorte = tonos.pavimento.clone().multiplyScalar(oscuro ? 1.25 : 0.82);
      const cPatio = lin(COL.tierra_media).lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cMuroBase = tonos.muro.clone();
      const MUROS = [cMuroBase.clone().lerp(lin(COL.costa), 0.3), cMuroBase.clone().lerp(tonos.arena, 0.5), cMuroBase.clone().lerp(tonos.secundario, 0.22),
        cMuroBase.clone().lerp(lin(COL.tierra_alta), 0.35), cMuroBase.clone().lerp(tonos.techo, 0.22), cMuroBase.clone().multiplyScalar(0.9),
        cMuroBase.clone().lerp(tonos.verde, 0.18), cMuroBase.clone().lerp(tonos.medio, 0.2)];
      const cBlock = tonos.pavimento.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.2 : 1);
      const cBlockV = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.15 : 0.95);   // el block visto
      const cJuntaB = cBlockV.clone().multiplyScalar(0.72);
      const cZoc = tonos.muro.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.82);
      const PUERTAS = [tonos.asfalto.clone().lerp(tonos.linea, 0.3), tonos.secundario.clone().lerp(tonos.asfalto, 0.45), tonos.techo.clone().lerp(tonos.asfalto, 0.45),
        lin(COL.tierra_media).lerp(tonos.asfalto, 0.4), tonos.verde.clone().lerp(tonos.asfalto, 0.5)];
      const cVidrio = tonos.agua.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 1.2 : 0.85);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.3);
      const cReja = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.8 : 1);
      const cLamina = tonos.pavimento.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 1.15 : 1.02);
      const cOxido = lin(COL.tierra_media).lerp(tonos.techo, 0.4).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cTinaco = tonos.linea.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 1.9 : 1);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.2 : 0.95);
      const cCable = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.6 : 0.7);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.5);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cLuz = lin(COL.luces);
      const cRojo = tonos.mal.clone();
      const cBlanco = lin(COL.costa).lerp(tonos.arena, 0.06).multiplyScalar(oscuro ? 0.95 : 1.04);
      const cAcento = lin(COL.acento).multiplyScalar(oscuro ? 1 : 0.95);
      const cLlanta = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.5 : 0.25);
      const cRin = tonos.muro.clone().lerp(tonos.asfalto, 0.4);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.75 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(0.7);
      const cBus = tonos.secundario.clone().lerp(cBlanco, 0.06).multiplyScalar(oscuro ? 1.05 : 1);
      const cBusF = cBlanco.clone().multiplyScalar(0.98);
      const cBusO = cBus.clone().lerp(tonos.asfalto, 0.55);
      const cAsiento = tonos.techo.clone().lerp(tonos.asfalto, 0.45);
      const cPisoBus = tonos.asfalto.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(0.75);
      const CAJAS = [tonos.mal, tonos.medio, tonos.bien, tonos.secundario, cBlanco, tonos.techo, cAcento];
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const T = traza(p.casas | 0), U0 = T.u0, U1 = T.u1, XB0 = T.xb0, XU0 = T.xu0, XU1 = T.xu1, XB1 = T.xb1, UP = T.up, UB = T.ub;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + (h + BASE) * M, -y]; };
        const TL = (a, b, h) => [a, h, -b];                       // ejes de un vehículo (metros; la malla se escala con M)
        const enBanq = (u, v) => ((u >= XU0 && u <= XU1) || Math.abs(v) <= CA ? 0 : HB);
        // ---- caras con la luz horneada
        const cara = (acc, P, col, ref) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, Tf, a0, a1, b0, b1, c0, c1, col, op = {}) => {
          const C = Tf((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [[[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]], [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]], [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]], [[a0, b0, c0], [a1, b0, c0], [a1, b1, c0], [a0, b1, c0]]];
          caras.forEach((q, k) => {
            if ((k === 0 && op.sinTope) || (k === 5 && !op.fondo)) return;
            const V = q.map((a) => Tf(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
          });
        };
        const cj = (acc, u0, u1, v0, v1, h0, h1, col, op) => caja(acc, E, Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1), h0, h1, col, op);
        const bl = (acc, a0, a1, b0, b1, h0, h1, col, op) => caja(acc, TL, Math.min(a0, a1), Math.max(a0, a1), Math.min(b0, b1), Math.max(b0, b1), h0, h1, col, op);
        // una cara vertical de frente (a lo largo de u, en v), mirando hacia la calle del lado s
        const frente = (acc, u0, u1, v, h0, h1, col, s) => cara(acc, [E(u0, v, h0), E(u1, v, h0), E(u1, v, h1), E(u0, v, h1)], col, (() => { const d = D2(0, -s); return [d[0], 0, -d[1]]; })());
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, col) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = col((a + b) / 2, (e + f) / 2, k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const gema = (acc, P, rx, ry, rz, rot, col, plana = 0, esc = M) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
          for (let i = 0; i < ico1.length; i += 3) {
            const x = ico1[i] * rx * esc, y = ico1[i + 1] * ry * esc, z = ico1[i + 2] * rz * esc;
            v.push(P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr);
          }
          for (let i = 0; i < v.length; i += 9) {
            const e1 = [v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2]], e2 = [v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1, sb = sombra(nx / n, Math.abs(ny / n), nz / n);
            c.copy(col).multiplyScalar(plana + (1 - plana) * sb);
            const q = acc.pos.length / 3;
            for (let j = 0; j < 9; j += 3) { acc.pos.push(v[i + j], v[i + j + 1], v[i + j + 2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        // un tubo de A a B (coordenadas de three) de radio rr (mismas unidades)
        const tubo = (acc, A, B, rr, seg, col, tapa) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          const o = (q) => [0, 1, 2].map((j) => (Math.cos(q) * p1[j] + Math.sin(q) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
            cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
            if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
          }
        };
        const tw = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa) => tw(acc, u, v, h0, u, v, h1, rr, seg, col, tapa);
        const cable = (acc, A, B, comba, rr, col) => {
          const n = 10; let P = E(A[0], A[1], A[2]);
          for (let i = 1; i <= n; i++) {
            const s = i / n, Q = E(A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s, A[2] + (B[2] - A[2]) * s - comba * 4 * s * (1 - s));
            tubo(acc, P, Q, rr * M, 4, col, null); P = Q;
          }
        };
        const mats = [], vivos = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), rayas = malla.nueva(), muros = malla.nueva(), solido = malla.nueva(), techo = malla.nueva();
        const huecos = malla.nueva(), focos = malla.nueva(), veg = malla.nueva(), hierro = malla.nueva(), cables = malla.nueva();
        const brillos = [], charcos = [];

        // ================= el piso: la calle, la que cruza, las banquetas, los patios de atrás
        losa(suelo, U0, U1, -CA, CA, 0, 2, 2, (u, v, k) => c.copy(cAsf).multiplyScalar(0.93 + 0.07 * hz(Math.floor(u / 4) * 131 + Math.floor(v / 4), 11) + 0.03 * hz(k, 12)).clone());
        for (const [v0, v1] of [[V0, -CA], [CA, V1]]) losa(suelo, XU0, XU1, v0, v1, 0, 2, 2, (u, v, k) => c.copy(cAsf).multiplyScalar(0.94 + 0.06 * hz(k + 900, 13)).clone());
        cj(solido, U0, U1, V0, V1, -BASE, 0, cCorte, { sinTope: true });
        for (let i = 0; i < 6; i++) {   // parches de asfalto
          const pu = U0 + 6 + (T.lrow - 10) * hz(i, 90), pv = (hz(i, 91) - 0.5) * 5, pl = 1.2 + 2 * hz(i, 92), pw = 0.9 + 0.9 * hz(i, 93);
          losa(rayas, pu - pl / 2, pu + pl / 2, pv - pw / 2, pv + pw / 2, 0.006, pl, pw, () => cAsf.clone().multiplyScalar(oscuro ? 0.8 : 0.86));
        }
        for (const [tu, s] of [[U0 + 5, 1], [UP - 6, -1], [XB0 - 12, 1], [XB0 - 2, -1]]) cj(huecos, tu - 0.45, tu + 0.45, s * (CA - 0.35), s * (CA - 0.02), 0, 0.012, cHueco);
        const banqueta = (u0, u1, v0, v1) => {
          cj(solido, u0, u1, v0, v1, 0, HB, cCorte, { tope: cBanq });
          for (let u = u0 + 1.5; u < u1 - 0.2; u += 1.5) losa(rayas, u - 0.02, u + 0.02, Math.min(v0, v1), Math.max(v0, v1), HB + 0.004, 0.04, 6, () => cJunta);
        };
        for (const s of [-1, 1]) {
          for (const [a, b] of [[U0, XB0], [XB1, U1]]) {
            banqueta(a, b, s * CA, s * BQ);
            cj(solido, a, b, s * (CA - 0.02), s * (CA + 0.14), 0, HB + 0.02, cBord);
          }
          for (const [a, b] of [[XB0, XU0], [XU1, XB1]]) {
            banqueta(a, b, s * CA, s * V1);
            cj(solido, a === XB0 ? XU0 - 0.14 : XU1 - 0.02, a === XB0 ? XU0 + 0.02 : XU1 + 0.14, s * CA, s * V1, 0, HB + 0.02, cBord);
          }
        }
        for (const s of [-1, 1]) for (const [a, b] of [[U0, XB0], [XB1, U1]]) cj(solido, a, b, s * BQ, s * V1, 0, HB, cCorte, { tope: cPatio });

        // ================= los lotes: la fila (+v) con la tienda en la esquina, la de enfrente (−v, de un nivel) y los de después de la esquina
        const lotes = [];
        const repartir = (a, b, n, s, una, k0) => {
          const w = []; let sum = 0;
          for (let i = 0; i < n; i++) { const x = 0.8 + 0.4 * hz(k0 + i, 1); w.push(x); sum += x; }
          let u = a;
          for (let i = 0; i < n; i++) { const ww = (b - a) * w[i] / sum; lotes.push({ u0: u, u1: u + ww, s, una, k: k0 + i }); u += ww; }
        };
        repartir(U0, XB0 - LOTE_T, p.casas | 0, 1, (p.plantas_max | 0) < 2, 0);
        const lotTienda = { u0: XB0 - LOTE_T, u1: XB0, s: 1, una: true, k: 40, tienda: !!p.tienda };
        lotes.push(lotTienda);
        const ENF = p.enfrente !== false;
        if (ENF) repartir(U0, XB0, Math.max(3, Math.round(T.lrow / 8)), -1, true, 60);
        lotes.push({ u0: XB1, u1: U1, s: 1, una: (p.plantas_max | 0) < 2, k: 90 });
        if (ENF) lotes.push({ u0: XB1, u1: U1, s: -1, una: true, k: 91 });
        const puertas = [];
        const ventanaReja = (u0, u1, s, h0, h1, k, piso) => {
          const luzOn = noche && hz(k, 20) < (piso ? 0.55 : 0.68), vF = s * BQ;
          const col = luzOn ? cLuz.clone().multiplyScalar(0.4 + 0.2 * hz(k, 21)) : cVidrio.clone().multiplyScalar(0.9 + 0.2 * hz(k, 22));
          cj(luzOn ? focos : huecos, u0, u1, vF, vF - s * 0.02, h0, h1, col);
          cj(solido, u0 - 0.1, u1 + 0.1, vF, vF - s * 0.16, h0 - 0.1, h0, cBlock.clone().lerp(cBlanco, 0.3));
          cj(solido, u0 - 0.06, u1 + 0.06, vF, vF - s * 0.06, h1, h1 + 0.1, cBlock.clone().lerp(cBlanco, 0.2));
          const n = Math.max(3, Math.round((u1 - u0) / 0.16));
          for (let i = 0; i <= n; i++) { const uu = u0 + (u1 - u0) * i / n; cj(hierro, uu - 0.015, uu + 0.015, vF - s * 0.07, vF - s * 0.1, h0, h1, cReja); }
          for (const hh of [h0 + 0.02, (h0 + h1) / 2, h1 - 0.03]) cj(hierro, u0, u1, vF - s * 0.06, vF - s * 0.11, hh - 0.02, hh + 0.02, cReja);
          if (luzOn && hz(k, 23) < 0.4) brillos.push(E((u0 + u1) / 2, vF - s * 0.5, (h0 + h1) / 2));
        };
        // las juntas del block visto en una fachada (hiladas de 0.2 m, piezas de 0.4 m trabadas)
        const juntas = (u0, u1, s, h0, h1) => {
          const vF = s * BQ - s * 0.004;
          for (let h = h0 + 0.2, f = 0; h < h1 - 0.05; h += 0.2, f++) {
            frente(rayas, u0, u1, vF, h - 0.007, h + 0.007, cJuntaB, s);
            for (let u = u0 + (f % 2 ? 0.2 : 0.4); u < u1 - 0.05; u += 0.4) frente(rayas, u - 0.007, u + 0.007, vF, h, Math.min(h + 0.2, h1), cJuntaB, s);
          }
        };
        // el remate de arriba: lámina con piedras (tipo 0) o terraza con pretil, tinaco y varillas
        const remate = (k, a0, a1, s, HT, D, tipo) => {
          const vv = (d) => s * (BQ + d), F = s * BQ, w = a1 - a0, cM = MUROS[Math.floor(hz(k, 5) * MUROS.length)];
          if (tipo === 0) {
            cj(muros, a0, a1, F, vv(0.15), HB + HT, HB + HT + 0.35, cM);
            const cl = hz(k, 13) < 0.4 ? cOxido : cLamina, h0 = HB + HT + 0.38, h1 = HB + HT - 0.3;
            const P = (uu, d) => E(uu, vv(d), h0 + (h1 - h0) * (d + 0.35) / (D + 0.65));
            cara(techo, [P(a0 - 0.1, -0.35), P(a1 + 0.1, -0.35), P(a1 + 0.1, D + 0.3), P(a0 - 0.1, D + 0.3)], cl);
            for (let uu = a0; uu < a1; uu += 0.32) {
              const Q = (d, dh) => E(uu, vv(d), h0 + (h1 - h0) * (d + 0.35) / (D + 0.65) + dh);
              cara(techo, [Q(-0.35, 0.025), E(uu + 0.06, vv(-0.35), h0 + 0.025), E(uu + 0.06, vv(D + 0.3), h1 + 0.025), Q(D + 0.3, 0.025)], cl.clone().multiplyScalar(1.12));
            }
            for (let i = 0; i < 3; i++) { const d = 1 + (D - 2) * hz(k * 3 + i, 14), uu = a0 + 0.5 + (w - 1) * hz(k * 3 + i, 15); gema(techo, E(uu, vv(d), h0 + (h1 - h0) * (d + 0.35) / (D + 0.65) + 0.1), 0.22, 0.14, 0.2, hz(i, 16) * 3, cBlock.clone().multiplyScalar(0.9)); }
          } else {
            cj(muros, a0, a1, F, vv(0.15), HB + HT, HB + HT + 0.55, cM.clone().multiplyScalar(1.03), { tope: cBlock.clone().lerp(cBlanco, 0.25) });
            for (const e of [a0, a1 - 0.15]) cj(muros, e, e + 0.15, vv(0.15), vv(D), HB + HT, HB + HT + 0.45, cM.clone().multiplyScalar(0.95));
            const tu = a0 + 1.2 + (w - 2.4) * hz(k, 17), td = D - 1.6;
            cil(solido, tu, vv(td), HB + HT, HB + HT + 0.25, 0.62, 16, cBlock, cBlock);
            cil(solido, tu, vv(td), HB + HT + 0.25, HB + HT + 1.35, 0.55, 16, cTinaco, cTinaco.clone().multiplyScalar(0.85));
            if (tipo === 4 || hz(k, 18) < 0.35) for (const e of [a0 + 0.12, (a0 + a1) / 2, a1 - 0.12]) for (const d of [0.12, D * 0.55]) {
              if (tipo === 4) cj(solido, e - 0.11, e + 0.11, vv(d - 0.11), vv(d + 0.11), HB + HT, HB + HT + 1.3, cBlock);
              for (const o of [-0.05, 0.05]) tw(hierro, e + o, vv(d), HB + HT + (tipo === 4 ? 1.3 : 0.2), e + o, vv(d), HB + HT + (tipo === 4 ? 1.85 : 0.75), 0.012, 4, cOxido, null);
            }
            if (tipo === 4) {
              cj(solido, a0 + 0.23, (a0 + a1) / 2 - 0.11, vv(0), vv(0.15), HB + HT, HB + HT + 1.0, cBlock);
              for (let hh = 0.2; hh < 1; hh += 0.2) cj(rayas, a0 + 0.23, (a0 + a1) / 2 - 0.11, F - s * 0.003, F, HB + HT + hh, HB + HT + hh + 0.012, cBlock.clone().multiplyScalar(0.8));
            }
          }
        };
        // ---- la tienda de barrio en la esquina (lado +v)
        let TI = null;
        const tienda = (L) => {
          const s = 1, a0 = L.u0 + 0.06, a1 = L.u1 - 0.06, D = 9, uc = (a0 + a1) / 2 - 0.4, ab = 2.2, H = 3.1, hA = HB + 2.45, F = s * BQ, R = 3.4;
          const vv = (d) => s * (BQ + d), cM = MUROS[2].clone().lerp(cBlanco, 0.35);
          cj(muros, a0, a1, vv(R), vv(D), HB, HB + H, cM);
          cj(muros, a0, uc - ab, vv(0), vv(R), HB, HB + H, cM); cj(muros, uc + ab, a1, vv(0), vv(R), HB, HB + H, cM);
          cj(muros, uc - ab, uc + ab, vv(0), vv(R), hA, HB + H, cM);
          cj(solido, a0, a1, F, F - s * 0.04, HB, HB + 0.45, cZoc);
          cj(solido, a1, a1 + 0.04, vv(0), vv(D), HB, HB + 0.45, cZoc);
          // el interior: el fondo (de noche encendido), el piso, las estanterías llenas, el refrigerador
          cj(noche ? focos : huecos, uc - ab, uc + ab, vv(R - 0.02), vv(R), HB, hA, noche ? cLuz.clone().multiplyScalar(0.45) : cHueco.clone().multiplyScalar(2.2));
          cj(solido, uc - ab, uc + ab, vv(0.02), vv(R), HB, HB + 0.02, cBanq.clone().multiplyScalar(0.85));
          cj(noche ? focos : huecos, uc - ab, uc + ab, vv(0.1), vv(R), hA - 0.02, hA, noche ? cLuz.clone().multiplyScalar(0.3) : cHueco.clone().multiplyScalar(1.5));
          const estante = (e0, e1, d0, d1) => {
            for (let f = 0; f < 5; f++) {
              const hh = HB + 0.3 + f * 0.4;
              cj(solido, e0, e1, vv(d0), vv(d1), hh, hh + 0.03, cMadera);
              for (let b = 0, uu = e0 + 0.06; b < 14; b++) {
                const w = 0.14 + 0.12 * hz(f * 40 + b + d0 * 7, 2);
                if (uu + w > e1 - 0.05) break;
                const cc = CAJAS[Math.floor(hz(f * 40 + b + d0 * 7, 3) * CAJAS.length) % CAJAS.length].clone().multiplyScalar(0.8 + 0.2 * hz(b, 4));
                cj(solido, uu, uu + w, vv(d0 + 0.04), vv(d1 - 0.04), hh + 0.03, hh + 0.14 + 0.18 * hz(f * 40 + b, 5), cc);
                uu += w + 0.03;
              }
            }
            for (const e of [e0, e1 - 0.04]) cj(solido, e, e + 0.04, vv(d0), vv(d1), HB, HB + 2.25, cMadera.clone().multiplyScalar(0.8));
          };
          estante(uc - ab + 0.1, uc + ab - 1.1, R - 0.45, R - 0.02);
          estante(uc - ab + 0.02, uc - ab + 0.42, 1.4, R - 0.5);
          // el refrigerador con puerta de vidrio (de noche, encendido)
          const fu0 = uc + ab - 1.0, fu1 = uc + ab - 0.1;
          cj(solido, fu0, fu1, vv(R - 0.75), vv(R - 0.05), HB, HB + 1.95, cBlanco.clone().multiplyScalar(0.92));
          cj(noche ? focos : huecos, fu0 + 0.06, fu1 - 0.06, vv(R - 0.77), vv(R - 0.75), HB + 0.25, HB + 1.8, noche ? cLuz.clone().lerp(cBlanco, 0.4).multiplyScalar(0.7) : cVidrio.clone().lerp(cBlanco, 0.3));
          for (let hh = HB + 0.6; hh < HB + 1.8; hh += 0.38) for (let i = 0; i < 6; i++) cj(solido, fu0 + 0.1 + i * 0.12, fu0 + 0.17 + i * 0.12, vv(R - 0.79), vv(R - 0.77), hh - 0.3, hh - 0.02, CAJAS[(i + Math.round(hh * 10)) % CAJAS.length].clone().multiplyScalar(0.7));
          cj(solido, fu0, fu1, vv(R - 0.79), vv(R - 0.75), HB + 1.82, HB + 1.95, cAcento.clone().lerp(cBlanco, 0.5));
          // el mostrador (madera con su tablero) y la reja de piso a dintel con la ventanilla al centro
          const dm0 = 0.35, dm1 = 0.85, hM = HB + 1.0;
          cj(solido, uc - ab + 0.04, uc + ab - 0.04, vv(dm0), vv(dm1), HB, hM - 0.04, cMadera.clone().multiplyScalar(0.82));
          cj(solido, uc - ab + 0.02, uc + ab - 0.02, vv(dm0 - 0.05), vv(dm1), hM - 0.04, hM, cMadera.clone().multiplyScalar(1.1));
          for (let uu = uc - ab + 0.3; uu < uc + ab - 0.2; uu += 0.6) cj(rayas, uu, uu + 0.02, vv(dm0 - 0.006), vv(dm0), HB + 0.1, hM - 0.1, cMadera.clone().multiplyScalar(0.6));
          for (let i = 0; i < 4; i++) cil(solido, uc + 0.7 + i * 0.22, vv(0.62), hM, hM + 0.22, 0.08, 12, cVidrio.clone().lerp(cBlanco, 0.4), CAJAS[i].clone());   // frascos
          cj(solido, uc - 1.4, uc - 0.9, vv(0.5), vv(0.8), hM, hM + 0.12, cMadera.clone().lerp(cTierra, 0.4));                                       // una canasta
          const vR = vv(dm0 + 0.03), hV = hM + 0.42, gap = 0.36;
          for (let uu = uc - ab + 0.06; uu <= uc + ab - 0.05; uu += 0.12) {
            const h0 = Math.abs(uu - uc) < gap ? hV : hM;
            cj(hierro, uu - 0.012, uu + 0.012, vR - 0.012, vR + 0.012, h0, hA, cReja);
          }
          for (const hh of [hM + 0.02, hV, hV + 0.5, hA - 0.03]) {
            if (hh < hV) { cj(hierro, uc - ab, uc - gap, vR - 0.02, vR + 0.02, hh - 0.02, hh + 0.02, cReja); cj(hierro, uc + gap, uc + ab, vR - 0.02, vR + 0.02, hh - 0.02, hh + 0.02, cReja); }
            else cj(hierro, uc - ab, uc + ab, vR - 0.02, vR + 0.02, hh - 0.02, hh + 0.02, cReja);
          }
          for (const e of [uc - gap, uc + gap]) cj(hierro, e - 0.02, e + 0.02, vR - 0.02, vR + 0.02, hM, hV, cReja);
          // la persiana enrollada arriba: el tambor, las guías a los lados y el labio de abajo
          cj(solido, uc - ab - 0.1, uc + ab + 0.1, F, F - s * 0.34, hA + 0.02, hA + 0.4, cMetal.clone().multiplyScalar(0.9));
          for (let i = 0; i < 4; i++) cj(rayas, uc - ab - 0.1, uc + ab + 0.1, F - s * 0.341, F - s * 0.343, hA + 0.08 + i * 0.09, hA + 0.1 + i * 0.09, cMetal.clone().multiplyScalar(0.7));
          cj(hierro, uc - ab, uc + ab, F - s * 0.04, F - s * 0.1, hA - 0.06, hA + 0.02, cMetal.clone().multiplyScalar(1.05));
          for (const e of [-1, 1]) cj(solido, uc + e * ab - 0.05, uc + e * ab + 0.05, F, F - s * 0.1, HB, hA, cMetal);
          // el toldo de lámina en ménsulas y la franja pintada (sin letras), al frente y al costado
          const t0h = hA + 0.75, t1h = hA + 0.42, tv = 1.4;
          cara(techo, [E(a0 + 0.1, F - s * 0.02, t0h), E(a1 - 0.1, F - s * 0.02, t0h), E(a1 - 0.1, F - s * tv, t1h), E(a0 + 0.1, F - s * tv, t1h)], cLamina.clone().lerp(cAcento, 0.25));
          for (let uu = a0 + 0.1; uu < a1 - 0.15; uu += 0.3) cara(techo, [E(uu, F - s * 0.02, t0h + 0.02), E(uu + 0.05, F - s * 0.02, t0h + 0.02), E(uu + 0.05, F - s * tv, t1h + 0.02), E(uu, F - s * tv, t1h + 0.02)], cLamina.clone().lerp(cAcento, 0.25).multiplyScalar(1.12));
          for (const uu of [a0 + 0.3, (a0 + a1) / 2, a1 - 0.3]) tw(hierro, uu, F - s * 0.02, t0h - 0.55, uu, F - s * (tv - 0.05), t1h - 0.02, 0.02, 6, cReja, null);
          cj(solido, a0 + 0.15, a1 - 0.15, F, F - s * 0.03, t0h + 0.08, HB + H - 0.08, cAcento.clone().lerp(cM, 0.45));
          cj(solido, a1, a1 + 0.03, vv(0.3), vv(D - 0.4), HB + 2.2, HB + H - 0.15, cAcento.clone().lerp(cM, 0.45));
          // al costado (la calle que cruza): una ventana con reja
          { const vF = a1, v0 = vv(4.4), v1 = vv(6.0), h0 = HB + 1.0, h1 = HB + 2.0;
            cj(noche ? focos : huecos, vF, vF + 0.02, v0, v1, h0, h1, noche ? cLuz.clone().multiplyScalar(0.5) : cVidrio);
            for (let vv2 = v0; vv2 <= v1 + 0.01; vv2 += 0.16) cj(hierro, vF + 0.06, vF + 0.09, vv2 - 0.015, vv2 + 0.015, h0, h1, cReja); }
          remate(L.k, a0, a1, s, H, D, 1);
          // afuera: cajillas apiladas y una banca
          for (let i = 0; i < 4; i++) {
            const cu = a0 + 0.45 + (i % 2) * 0.55, h0 = HB + Math.floor(i / 2) * 0.3, cc = CAJAS[(i + 1) % 3].clone().multiplyScalar(0.75);
            cj(solido, cu - 0.24, cu + 0.24, F - s * 0.75, F - s * 0.4, h0, h0 + 0.28, cc, { tope: cc.clone().multiplyScalar(0.6) });
            for (let j = 0; j < 3; j++) cil(solido, cu - 0.14 + j * 0.14, (F - s * 0.575), h0 + 0.28, h0 + 0.42, 0.04, 8, cVidrio.clone().lerp(tonos.bien, 0.3), null);
          }
          const bu0 = a1 - 1.9, bu1 = a1 - 0.5;
          cj(solido, bu0, bu1, F - s * 0.55, F - s * 0.2, HB + 0.42, HB + 0.47, cMadera);
          for (const e of [bu0 + 0.1, bu1 - 0.15]) cj(solido, e, e + 0.05, F - s * 0.5, F - s * 0.25, HB, HB + 0.42, cMadera.clone().multiplyScalar(0.7));
          if (noche) { brillos.push(E(uc, vv(1.6), hA - 0.2)); brillos.push(E(uc, F - s * 1.0, t1h - 0.1)); charcos.push([uc, s * (BQ - 1.6), 4.6, 0.22]); }
          TI = { uc, ab, hM, F, D, R };
          return { a0, a1, H, D };
        };
        // ---- una casa
        const casa = (L) => {
          if (L.tienda) return tienda(L);
          const { u0, u1, s, k } = L, a0 = u0 + 0.06, a1 = u1 - 0.06, w = a1 - a0;
          const vv = (d) => s * (BQ + d), F = s * BQ;
          const visto = hz(k, 40) < 0.33;
          const cM = visto ? cBlockV.clone().multiplyScalar(0.96 + 0.08 * hz(k, 6)) : MUROS[Math.floor(hz(k, 5) * MUROS.length)].clone().multiplyScalar(0.94 + 0.1 * hz(k, 6));
          const x7 = hz(k, 7);
          let tipo = L.una ? (x7 < 0.4 ? 0 : x7 < 0.85 ? 1 : 4) : (x7 < 0.18 ? 0 : x7 < 0.4 ? 1 : x7 < 0.75 ? 2 : x7 < 0.88 ? 3 : 4);
          if (w < 6.3 && tipo === 3) tipo = 2;
          const H1 = 2.9 + 0.35 * hz(k, 8), dos = tipo === 2 || tipo === 3, H = dos ? H1 + 2.75 : H1, D = 9 + 2 * hz(k, 9);
          cj(muros, a0, a1, vv(0), vv(D), HB, HB + H, cM);
          if (visto) juntas(a0, a1, s, HB + 0.45, HB + H);
          cj(solido, a0, a1, F, F - s * 0.04, HB, HB + 0.45, cZoc);
          const conPorton = w > 6.6 && hz(k, 10) < 0.6;
          const ud = conPorton ? a0 + 0.7 : a0 + 0.7 + (w - 2.6) * hz(k, 11), cP = PUERTAS[Math.floor(hz(k, 12) * PUERTAS.length)];
          cj(solido, ud - 0.08, ud + 1.08, F, F - s * 0.05, HB, HB + 2.28, cBlock.clone().lerp(cBlanco, 0.25));
          cj(solido, ud, ud + 1.0, F - s * 0.05, F - s * 0.07, HB, HB + 2.2, cP);
          for (const hh of [0.75, 1.5]) cj(solido, ud + 0.06, ud + 0.94, F - s * 0.07, F - s * 0.085, HB + hh, HB + hh + 0.04, cP.clone().multiplyScalar(0.8));
          cj(hierro, ud + 0.8, ud + 0.88, F - s * 0.07, F - s * 0.12, HB + 1.0, HB + 1.08, cMetal);
          puertas.push({ u: ud + 0.5, s, k });
          let libre0 = ud + 1.3, libre1 = a1 - 0.3;
          if (conPorton) {
            const pu0 = a1 - 3.0, pu1 = a1 - 0.35;
            cj(solido, pu0, pu1, F - s * 0.02, F - s * 0.06, HB, HB + 2.4, cP.clone().lerp(cMetal, 0.4));
            for (let hh = 0.25; hh < 2.4; hh += 0.3) cj(solido, pu0 + 0.05, pu1 - 0.05, F - s * 0.06, F - s * 0.08, HB + hh, HB + hh + 0.05, cP.clone().lerp(cMetal, 0.4).multiplyScalar(0.82));
            libre1 = pu0 - 0.3;
          }
          if (libre1 - libre0 > 1.3) { const wv = Math.min(1.6, libre1 - libre0 - 0.2), uv = libre0 + (libre1 - libre0 - wv) / 2; ventanaReja(uv, uv + wv, s, HB + 1.0, HB + 2.15, k * 10 + 1, false); }
          if (dos) {
            cj(solido, a0, a1, F, F - s * 0.12, HB + H1 - 0.22, HB + H1 + 0.05, cM.clone().multiplyScalar(1.07));
            const nv = w > 7.2 ? 2 : 1;
            for (let j = 0; j < nv; j++) { const wv = 1.4, uv = a0 + (w / nv) * (j + 0.5) - wv / 2; ventanaReja(uv, uv + wv, s, HB + H1 + 0.9, HB + H1 + 2.05, k * 10 + 2 + j, true); }
            if (tipo === 3) {
              const b0 = a0 + w * 0.2, b1 = a0 + w * 0.2 + Math.min(3.2, w * 0.55);
              cj(solido, b0, b1, F, F - s * 0.9, HB + H1 - 0.1, HB + H1 + 0.06, cM.clone().multiplyScalar(1.04));
              for (let uu = b0 + 0.05; uu <= b1 - 0.04; uu += 0.18) cj(hierro, uu - 0.015, uu + 0.015, F - s * 0.84, F - s * 0.87, HB + H1 + 0.06, HB + H1 + 1.0, cReja);
              cj(hierro, b0, b1, F - s * 0.82, F - s * 0.9, HB + H1 + 0.98, HB + H1 + 1.04, cReja);
              for (const e of [b0, b1]) cj(hierro, e - 0.02, e + 0.02, F, F - s * 0.9, HB + H1 + 0.98, HB + H1 + 1.04, cReja);
            }
          }
          remate(k, a0, a1, s, H, D, tipo);
          return { a0, a1, H, D };
        };
        const casas = lotes.map((L) => Object.assign(L, casa(L)));
        ctx.publicarCasas && ctx.publicarCasas(p.id, casas.map((q) => {
          const [x, y] = W2((q.a0 + q.a1) / 2, q.s * (BQ + q.D / 2));
          return { x, y, la: (q.a1 - q.a0) * M, lb: q.D * M, rumbo: r, alto: q.H * M, grupo: q.tienda ? "tienda" : q.s > 0 ? "fila" : "enfrente" };
        }));

        // ================= sin la fila de enfrente: un solar con su tapia baja de block visto (≈ 0.8 m, pilares con remate
        // cada ≈ 3 m, una entrada sin reja) y arbustos detrás; nada pasa de ≈ 1.1 m, así la calle se ve desde el lado −v
        if (!ENF) {
          const hT = HB + 0.8, vT0 = -BQ, vT1 = -(BQ + 0.16), cRem = cBlock.clone().lerp(cBlanco, 0.25);
          for (const [a, b, k0] of [[U0 + 0.1, XB0 - 0.1, 70], [XB1 + 0.1, U1 - 0.1, 80]]) {
            const ent = a + (b - a) * (0.25 + 0.5 * hz(k0, 1)), tramos = [[a, ent - 1.1], [ent + 1.1, b]];   // la entrada: 2.2 m sin tapia
            for (const [t0, t1] of tramos) {
              if (t1 - t0 < 0.5) continue;
              cj(muros, t0, t1, vT0, vT1, HB, hT, cBlockV, { tope: cRem });
              juntas(t0, t1, -1, HB, hT);
              const np = Math.max(1, Math.round((t1 - t0) / 3));
              for (let i = 0; i <= np; i++) {
                const pu = t0 + 0.14 + (t1 - t0 - 0.28) * i / np;
                cj(muros, pu - 0.16, pu + 0.16, vT0 + 0.04, vT1 - 0.04, HB, hT + 0.18, cBlock.clone().multiplyScalar(0.95 + 0.08 * hz(k0 + i, 2)));
                cj(solido, pu - 0.2, pu + 0.2, vT0 + 0.07, vT1 - 0.07, hT + 0.18, hT + 0.24, cRem);
              }
            }
            // el piso de la entrada y un camino de tierra apisonada hacia adentro
            cj(solido, ent - 1.0, ent + 1.0, vT0, -(BQ + 4.5), HB, HB + 0.02, cTierra.clone().lerp(cBanq, 0.4));
            // los arbustos detrás de la tapia (copas bajas, con variación de tamaño y tono)
            const nA = Math.round((b - a) / 1.6);
            for (let i = 0; i < nA; i++) {
              const ua = a + 0.6 + (b - a - 1.2) * (i + 0.5 * hz(k0 * 7 + i, 3)) / nA;
              if (Math.abs(ua - ent) < 1.6) continue;
              const va = -(BQ + 0.9 + 2.2 * hz(k0 * 7 + i, 4)), sz = 0.45 + 0.35 * hz(k0 * 7 + i, 5);
              gema(veg, E(ua, va, HB + sz * 0.85), sz, sz * 0.8, sz, hz(i, 6) * 3, cCopa.clone().multiplyScalar(0.78 + 0.3 * hz(k0 * 7 + i, 7)), 0.2);
              if (hz(k0 * 7 + i, 8) < 0.45) gema(veg, E(ua + 0.4, va - 0.3, HB + sz * 0.6), sz * 0.7, sz * 0.55, sz * 0.7, hz(i, 9) * 3, cCopa.clone().lerp(tonos.campo2, 0.25).multiplyScalar(0.85), 0.2);
            }
          }
        }

        // ================= la parada (lado −v): techo de lámina inclinado en dos postes, banca, respaldo de malla, placa en blanco
        if (p.parada) {
          const pu0 = UP - 2.5, pu1 = UP + 2.5, vb = -(BQ - 0.3), vf = -(CA + 0.15), hb = HB + 2.75, hf = HB + 2.45;
          for (const e of [pu0 + 0.15, pu1 - 0.15]) {
            cj(solido, e - 0.06, e + 0.06, vb - 0.06, vb + 0.06, HB, hb, cMetal);
            tw(hierro, e, vb, hb - 0.35, e, vf + 0.1, hf - 0.05, 0.03, 6, cMetal, null);
          }
          cara(techo, [E(pu0, vb - 0.1, hb + 0.05), E(pu1, vb - 0.1, hb + 0.05), E(pu1, vf, hf), E(pu0, vf, hf)], cLamina.clone().lerp(tonos.secundario, 0.3));
          for (let uu = pu0; uu < pu1 - 0.05; uu += 0.28) cara(techo, [E(uu, vb - 0.1, hb + 0.07), E(uu + 0.05, vb - 0.1, hb + 0.07), E(uu + 0.05, vf, hf + 0.02), E(uu, vf, hf + 0.02)], cLamina.clone().lerp(tonos.secundario, 0.3).multiplyScalar(1.12));
          cj(solido, pu0, pu1, vf - 0.03, vf + 0.03, hf - 0.12, hf, cMetal.clone().multiplyScalar(1.1));
          // el respaldo de malla
          cj(hierro, pu0 + 0.15, pu1 - 0.15, vb - 0.02, vb + 0.02, HB + 0.35, HB + 0.4, cMetal);
          cj(hierro, pu0 + 0.15, pu1 - 0.15, vb - 0.02, vb + 0.02, HB + 2.15, HB + 2.2, cMetal);
          for (let uu = pu0 + 0.3; uu < pu1 - 0.2; uu += 0.15) cj(hierro, uu - 0.008, uu + 0.008, vb - 0.01, vb + 0.01, HB + 0.4, HB + 2.15, cReja);
          for (let hh = HB + 0.55; hh < HB + 2.15; hh += 0.15) cj(hierro, pu0 + 0.15, pu1 - 0.15, vb - 0.01, vb + 0.01, hh - 0.008, hh + 0.008, cReja);
          // la banca
          cj(solido, pu0 + 0.5, pu1 - 0.5, vb + 0.08, vb + 0.5, HB + 0.42, HB + 0.47, cMadera);
          for (const e of [pu0 + 0.7, UP, pu1 - 0.7]) cj(solido, e - 0.03, e + 0.03, vb + 0.12, vb + 0.46, HB, HB + 0.42, cMetal);
          // el poste con su placa en blanco (sin letras)
          cil(solido, pu1 + 0.9, vf + 0.25, HB, HB + 2.7, 0.04, 10, cMetal, cMetal);
          cj(solido, pu1 + 0.62, pu1 + 1.18, vf + 0.23, vf + 0.27, HB + 2.25, HB + 2.7, cBlanco, { tope: cBlanco });
          cj(rayas, pu1 + 0.64, pu1 + 1.16, vf + 0.21, vf + 0.229, HB + 2.6, HB + 2.66, tonos.secundario.clone());
          if (noche) charcos.push([UP, vf - 0.6, 3.2, 0.12]);
        }

        // ================= los postes de concreto, sus crucetas, los cables, las acometidas y las lámparas
        const POSTES = [];
        for (const s of [-1, 1]) for (let u = U0 + 3 + (s > 0 ? 0 : 7); u < XB0 - 1; u += 15) {
          if (s < 0 && Math.abs(u - UP) < 3.4) continue;
          POSTES.push([u, s]);
        }
        POSTES.push([XB1 + 3, 1], [XB1 + 4, -1]);
        const vP = (s) => s * (CA + 0.35);
        POSTES.forEach(([pu, s], i) => {
          const v = vP(s);
          cil(solido, pu, v, HB, HB + 3, 0.15, 12, cConc, null);
          cil(solido, pu, v, HB + 3, HB + 6, 0.13, 12, cConc, null);
          cil(solido, pu, v, HB + 6, HB + 9, 0.11, 12, cConc, cConc);
          cj(solido, pu - 0.06, pu + 0.06, v - 0.8, v + 0.8, HB + 8.3, HB + 8.45, cConc.clone().multiplyScalar(0.92));
          for (const o of [-0.65, 0, 0.65]) cil(solido, pu, v + o, HB + 8.45, HB + 8.62, 0.04, 8, cBlanco.clone().multiplyScalar(0.85), null);
          cj(solido, pu - 0.08, pu + 0.08, v - 0.08, v + 0.08, HB + 6.05, HB + 6.25, cOscuro);
          if (i % 2 === 0) {
            tw(solido, pu, v, HB + 7.0, pu, v - s * 1.6, HB + 7.4, 0.04, 6, cMetal, null);
            cj(noche ? focos : solido, pu - 0.18, pu + 0.18, v - s * 1.4, v - s * 1.9, HB + 7.28, HB + 7.4, noche ? cLuz : cMetal.clone().multiplyScalar(1.2));
            if (noche) { brillos.push(E(pu, v - s * 1.65, HB + 7.15)); charcos.push([pu, v - s * 2.2, 7.5, 0.3]); }
          }
          if (i === 2) cil(solido, pu + 0.35, v, HB + 6.6, HB + 7.6, 0.33, 14, cMetal.clone().multiplyScalar(1.1), cMetal);   // el transformador
        });
        for (const s of [-1, 1]) {
          const ps = POSTES.filter((q) => q[1] === s).sort((a, b) => a[0] - b[0]);
          for (let i = 0; i + 1 < ps.length; i++) {
            const A = ps[i][0], B = ps[i + 1][0], L = B - A;
            for (const o of [-0.65, 0, 0.65]) cable(cables, [A, vP(s) + o, HB + 8.62], [B, vP(s) + o, HB + 8.62], 0.012 * L + 0.1, 0.022, cCable);
            cable(cables, [A, vP(s), HB + 6.15], [B, vP(s), HB + 6.15], 0.015 * L + 0.15, 0.035, cCable);
          }
        }
        for (const [pu, s] of POSTES) {
          const cs = casas.filter((q) => q.s === s && q.a1 > pu - 9 && q.a0 < pu + 9 && Math.abs((q.a0 + q.a1) / 2 - pu) > 1.5).slice(0, 2);
          for (const q of cs) cable(cables, [pu, vP(s), HB + 6.1], [(q.a0 + q.a1) / 2, s * (BQ - 0.05), HB + Math.min(q.H, 3.2) - 0.25], 0.25, 0.015, cCable);
        }

        // ================= el árbol de la banqueta (la copa se mece)
        const arboles = [];
        for (const [au, s, k] of [[Math.min(UP + 11.5, XB0 - 2.5), -1, 0], [U0 + 0.62 * T.lrow, 1, 1]]) {   // el de enfrente, pasada la parada (no la tapa)
          const av = s * (CA + 0.9);
          cj(solido, au - 0.55, au + 0.55, av - 0.55, av + 0.55, HB, HB + 0.04, cTierra);
          const ht = 2.2 + 0.5 * hz(k, 27);
          cil(veg, au, av, HB, HB + ht, 0.15, 12, cTronco, null);
          const copa = malla.nueva(), Pv = E(au, av, HB + ht);
          for (let b = 0; b < 3; b++) { const a = TAU * (b / 3 + hz(b + k * 5, 28) * 0.2); tubo(copa, Pv, E(au + 0.9 * Math.cos(a), av + 0.9 * Math.sin(a), HB + ht + 1.1), 0.07 * M, 4, cTronco, null); }
          for (let i = 0; i < 16; i++) {
            const a = TAU * hz(i + k * 40, 29), rr = 1.6 * Math.sqrt(hz(i + k * 40, 30)), hh = HB + ht + 1.2 + 1.3 * hz(i + k * 40, 31), sz = 0.8 + 0.6 * hz(i + k * 40, 32);
            gema(copa, E(au + rr * Math.cos(a), av + rr * Math.sin(a), hh), sz, sz * 0.72, sz, hz(i, 33) * 3, cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i + k * 40, 34)), 0.25);
          }
          const g = malla.geometria(copa); g.translate(-Pv[0], -Pv[1], -Pv[2]);
          const mat = malla.material(); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.position.set(Pv[0], Pv[1], Pv[2]); scene.add(m);
          arboles.push({ m, f: hz(k, 35) * TAU, ax: [ux, -uy] });
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2, textura: 0.6 }, 2);
        poner(rayas, { desfase: 3 }, 2);
        poner(muros, { lejos: 0.3 }, 3);
        poner(techo, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(hierro, { desfase: 2 }, 3);
        poner(cables, {}, 3);
        poner(veg, {}, 3);
        poner(huecos, { desfase: 2 }, 3);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;

        // ================= EL BUS urbano genérico (malla propia en metros locales; el grupo lo coloca en cada cuadro)
        const matMov = malla.material(); mats.push(matMov);
        const mm = (g, mat = matMov, orden = 4) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; return m; };
        const KS = ctx.CFG.sombra_contacto || (dia ? 0.4 : 0.22);
        const matSom = new THREE.ShaderMaterial({ uniforms: { uK: { value: KS * 0.8 } }, transparent: true, depthWrite: false,
          vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: "uniform float uK; varying vec2 vUv; void main(){ vec2 q = abs(vUv - 0.5) * 2.0; float a = uK * (1.0 - smoothstep(0.6, 1.0, max(q.x, q.y))); gl_FragColor = vec4(0.0, 0.0, 0.0, a); }" });
        let bus = null;
        if (p.bus) {
          const cuerpo = malla.nueva(), luzBus = malla.nueva();
          const cV = noche ? cVidrio.clone().lerp(cLuz, 0.35) : cVidrio.clone();
          const L = BUS_L, Wb = 1.25, hF = 0.85;
          // el faldón, los costados con la franja, la banda de ventanas (abiertas: paral cada ≈ 1.1 m y el vidrio corrido abajo), la banda alta
          bl(cuerpo, -L + 0.1, L - 0.1, -Wb + 0.08, Wb - 0.08, 0.28, 0.4, cOscuro);
          for (const z of [-1, 1]) {
            const b0 = z * Wb, b1 = z * (Wb - 0.06);
            const tramos = z < 0 ? [[-L, 3.9], [5.0, L]] : [[-L, L]];
            for (const [a0, a1] of tramos) bl(cuerpo, a0, a1, b0, b1, 0.38, 1.55, cBus);
            for (const [a0, a1] of tramos) bl(cuerpo, a0, a1, z * (Wb + 0.01), b1, 1.08, 1.26, cBusF);
            for (const [a0, a1] of tramos) bl(cuerpo, a0, a1, z * (Wb + 0.012), b1, 0.38, 0.5, cBusO);
            bl(cuerpo, -L, L, b0, b1, 2.45, 3.05, cBus);
            const wEnd = z < 0 ? 3.9 : 3.95, nW = z < 0 ? 8 : 8, paso = (wEnd + 5.0) / nW;
            bl(cuerpo, -L, -5.0, b0, b1, 1.55, 2.45, cBus);
            bl(cuerpo, z < 0 ? 5.0 : 5.0, L, b0, b1, 1.55, 2.45, cBus);
            for (let k = 0; k <= nW; k++) { const a = -5.0 + k * paso; bl(cuerpo, a - 0.06, a + 0.06, b0, b1, 1.55, 2.45, cBus); }
            for (let k = 0; k < nW; k++) {
              const a = -5.0 + k * paso, alto = 1.95 - 0.25 * hz(k + (z > 0 ? 20 : 0), 140);
              bl(noche ? luzBus : cuerpo, a + 0.06, a + paso - 0.06, z * (Wb - 0.03), z * (Wb - 0.05), 1.55, alto, cV);
              bl(cuerpo, a + 0.06, a + paso - 0.06, z * (Wb - 0.02), z * (Wb - 0.06), alto - 0.03, alto + 0.01, cMetal);
            }
            if (z > 0) {   // la ventana del piloto
              bl(cuerpo, 3.95, 5.0, b0, b1, 2.35, 2.45, cBus);
            }
          }
          // el frente: panel bajo con los faros, el parabrisas (abierto, con su paral al centro y el limpiador), la caja del letrero en blanco
          bl(cuerpo, L - 0.08, L, -Wb, Wb, 0.38, 1.4, cBus);
          bl(cuerpo, L - 0.08, L + 0.005, -Wb, Wb, 1.0, 1.12, cBusF);
          bl(cuerpo, L, L + 0.12, -Wb + 0.05, Wb - 0.05, 0.3, 0.55, cOscuro);
          for (const z of [-1, 1]) {
            bl(noche ? luzBus : cuerpo, L, L + 0.02, z * 0.85, z * 1.12, 0.65, 0.88, noche ? cLuz : cBlanco.clone().lerp(cVidrio, 0.25));
            bl(cuerpo, L - 0.08, L, z * Wb, z * (Wb - 0.12), 1.4, 2.62, cBus);
            bl(cuerpo, L - 0.3, L + 0.25, z * (Wb + 0.05), z * (Wb + 0.25), 2.0, 2.06, cOscuro);
            bl(cuerpo, L + 0.18, L + 0.24, z * (Wb + 0.15), z * (Wb + 0.3), 1.65, 2.05, cOscuro);
          }
          bl(cuerpo, L - 0.08, L, -0.04, 0.04, 1.4, 2.62, cBus);
          bl(cuerpo, L - 0.04, L, -Wb, Wb, 1.38, 1.42, cOscuro);
          bl(cuerpo, L - 0.04, L, -Wb, Wb, 2.6, 2.64, cOscuro);
          for (const z of [-0.6, 0.55]) caja(cuerpo, TL, L - 0.02, L + 0.01, z - 0.02, z + 0.02, 1.42, 2.0, cOscuro);
          bl(cuerpo, L - 0.08, L, -Wb, Wb, 2.62, 3.05, cBus);
          bl(noche ? luzBus : cuerpo, L, L + 0.02, -0.95, 0.95, 2.7, 2.95, noche ? cLuz.clone().multiplyScalar(0.8) : cOscuro.clone().lerp(cVidrio, 0.4));
          // atrás: el panel, la ventana, los pilotos rojos y el parachoques
          bl(cuerpo, -L, -L + 0.08, -Wb, Wb, 0.38, 3.05, cBus);
          bl(cuerpo, -L - 0.01, -L, -0.9, 0.9, 1.75, 2.45, cVidrio.clone().multiplyScalar(0.75));
          for (const z of [-1, 1]) bl(noche ? luzBus : cuerpo, -L - 0.02, -L, z * 0.9, z * 1.15, 0.7, 1.05, noche ? cRojo.clone().multiplyScalar(1.4) : cRojo.clone().multiplyScalar(0.8));
          bl(cuerpo, -L - 0.12, -L, -Wb + 0.05, Wb - 0.05, 0.3, 0.55, cOscuro);
          // el techo con sus bordes redondeados y una escotilla
          bl(cuerpo, -L, L, -Wb + 0.1, Wb - 0.1, 3.05, 3.16, cBus, { tope: cBusF });
          for (const z of [-1, 1]) bl(cuerpo, -L, L, z * (Wb - 0.1), z * Wb, 3.05, 3.1, cBus);
          bl(cuerpo, -1.6, -0.6, -0.45, 0.45, 3.16, 3.24, cBusF.clone().multiplyScalar(0.9));
          // adentro: el piso, los asientos en fila, los pasamanos, la luz del techo
          bl(cuerpo, -L + 0.08, L - 0.08, -Wb + 0.06, Wb - 0.06, hF - 0.06, hF, cPisoBus, { tope: cPisoBus });
          bl(noche ? luzBus : cuerpo, -L + 0.1, L - 0.2, -Wb + 0.06, Wb - 0.06, 3.0, 3.05, noche ? cLuz.clone().multiplyScalar(0.55) : cBusF.clone().multiplyScalar(0.8), { fondo: true });
          for (const z of [-1, 1]) {
            const aMax = z < 0 ? 3.3 : 3.5;
            for (let a = -4.9; a <= aMax; a += 0.8) {
              bl(cuerpo, a - 0.22, a + 0.2, z * 0.25, z * 1.14, hF + 0.36, hF + 0.46, cAsiento);
              bl(cuerpo, a - 0.28, a - 0.2, z * 0.25, z * 1.14, hF + 0.46, hF + 1.12, cAsiento.clone().multiplyScalar(0.9));
              bl(cuerpo, a - 0.05, a + 0.05, z * 0.6, z * 0.7, hF, hF + 0.36, cMetal);
            }
            tubo(cuerpo, TL(-L + 0.3, z * 0.35, 2.75), TL(3.6, z * 0.35, 2.75), 0.022, 6, cMetal, null);
          }
          tubo(cuerpo, TL(3.85, -1.0, hF), TL(3.85, -1.0, 2.9), 0.025, 8, cMetal, null);
          tubo(cuerpo, TL(5.05, -1.0, hF), TL(5.05, -1.0, 2.9), 0.025, 8, cMetal, null);
          // el puesto del piloto: su asiento, el tablero, la tapa del motor y el timón
          bl(cuerpo, 4.1, 4.55, 0.32, 0.92, hF + 0.36, hF + 0.47, cAsiento.clone().multiplyScalar(0.8));
          bl(cuerpo, 4.04, 4.12, 0.32, 0.92, hF + 0.47, hF + 1.15, cAsiento.clone().multiplyScalar(0.75));
          bl(cuerpo, 4.95, L - 0.08, -Wb + 0.08, Wb - 0.08, hF, hF + 0.55, cOscuro.clone().lerp(cMetal, 0.3), { tope: cOscuro });
          bl(cuerpo, 4.2, 4.95, -0.3, 0.2, hF, hF + 0.42, cBusO, { tope: cBusO.clone().multiplyScalar(1.1) });
          { const C = [4.82, 0.6, hF + 0.95], R = 0.22, n = 14, tl = 0.6;
            const P = (q) => TL(C[0] - Math.sin(q) * R * Math.sin(tl), C[1] + Math.cos(q) * R, C[2] + Math.sin(q) * R * Math.cos(tl));
            for (let i = 0; i < n; i++) tubo(cuerpo, P(TAU * i / n), P(TAU * (i + 1) / n), 0.022, 5, cOscuro, null);
            tubo(cuerpo, TL(C[0], C[1], C[2]), TL(5.15, 0.6, hF + 0.5), 0.03, 6, cOscuro, null); }
          // las gradas de la puerta
          bl(cuerpo, 3.92, 4.98, -Wb, -Wb + 0.3, 0.3, 0.42, cPisoBus.clone().multiplyScalar(1.2), { tope: cMetal });
          bl(cuerpo, 3.92, 4.98, -Wb + 0.3, -Wb + 0.55, 0.3, 0.62, cPisoBus.clone().multiplyScalar(1.2), { tope: cMetal });
          bl(cuerpo, 3.92, 4.98, -Wb - 0.01, -Wb + 0.02, 2.55, 2.62, cBus);
          const g = new THREE.Group(); g.rotation.order = "YXZ"; scene.add(g);
          g.add(mm(malla.geometria(cuerpo)));
          let matLB = null;
          if (luzBus.idx.length) { matLB = malla.material(); mats.push(matLB); matLB.uniforms.uBrillo.value = noche ? 1.7 : 1; g.add(mm(malla.geometria(luzBus), matLB, 5)); }
          // las dos hojas de la puerta plegable (se pliegan hacia adentro)
          const hoja = (dir) => { const acc = malla.nueva(); const a0 = dir > 0 ? 0 : -0.52, a1 = dir > 0 ? 0.52 : 0;
            bl(acc, a0, a1, -0.025, 0.025, 0.42, 2.52, cBus); bl(acc, a0 + 0.06, a1 - 0.06, -0.03, 0.03, 1.0, 2.35, cV); bl(acc, a0 + 0.06, a1 - 0.06, -0.035, 0.035, 0.55, 0.9, cBusO); return malla.geometria(acc); };
          const hojas = [];
          for (const [a, dir] of [[3.94, 1], [4.96, -1]]) { const m = mm(hoja(dir)); m.position.set(a, 0, Wb - 0.02); g.add(m); hojas.push({ m, dir }); }
          // las llantas (giran)
          const gLl = (() => { const acc = malla.nueva(); tubo(acc, [0, 0, -0.16], [0, 0, 0.16], 0.5, 16, cLlanta, cLlanta); tubo(acc, [0, 0, -0.17], [0, 0, 0.17], 0.27, 12, cRin, cRin); return malla.geometria(acc); })();
          const ruedas = [];
          for (const a of [3.2, -3.4]) for (const z of [-1.05, 1.05]) { const w = mm(gLl); w.position.set(a, 0.5, z); g.add(w); ruedas.push(w); }
          const sg = new THREE.PlaneGeometry(11.8, 2.9); sg.rotateX(-Math.PI / 2); sg.translate(0, 0.03, 0);
          const som = new THREE.Mesh(sg, matSom); som.renderOrder = 3; som.frustumCulled = false; g.add(som);
          bus = { g, ruedas, hojas };
        }
        // dónde va el bus en t (puro): llega, frena, se detiene, abre, (se va)
        const tA = p.bus_llega_desde === null || p.bus_llega_desde === undefined ? null : +p.bus_llega_desde;
        const uIni = U0 - 14, D0 = UB - uIni, VB = 9, DB = 16, TB = 2 * DB / VB, TC = (D0 - DB) / VB;
        const tS = tA === null ? -0.6 : tA + TC + TB;
        const NPER = clamp(p.personas | 0, 0, 12);
        const NW = p.parada || p.bus ? Math.min(4, NPER > 0 ? Math.max(1, Math.round(NPER * 0.4)) : 0) : 0;
        const SUBE = p.bus ? NW : 0, tSube = (i) => tS + 0.7 + 1.5 * i;
        const tUlt = SUBE ? tSube(SUBE - 1) + 3.2 : tS + 1;
        const espera = +p.bus_espera_s || 0, tD = espera > 0 ? Math.max(tS + espera, tUlt + 0.8) : null;
        const busEn = (t) => {
          if (!p.bus) return null;
          let u, vel = 0, puerta = 0;
          if (tA !== null && t < tA) return { u: uIni, v: BV, vel: 0, puerta: 0, vis: 0, d: 0 };
          if (t < tS - TB) { u = uIni + VB * (t - tA); vel = VB; }
          else if (t < tS) { const q = (tS - t) / TB; u = UB - DB * q * q; vel = VB * q; }
          else {
            u = UB; puerta = clamp((t - tS) / 0.7, 0, 1);
            if (tD !== null && t > tD) {
              puerta = 1 - clamp((t - tD) / 0.6, 0, 1);
              const q = Math.max(0, t - tD - 0.8); u = UB + 0.7 * q * q; vel = 1.4 * q;
            }
          }
          const vis = u > U1 + 20 ? 0 : 1;
          return { u, v: BV, vel, puerta, vis, d: u - uIni };
        };

        // ================= LA GENTE (personajes de la biblioteca): G[j].pos(t, B) → {u, v, du, dv, vel, k, pose, lev}
        const G = [];
        const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
        // la comerciante detrás del mostrador (despacha: atiende, se voltea al estante y vuelve)
        if (p.tienda && TI) {
          const { uc, F } = TI;
          G.push({ tipo: "comerciante", pos: (t) => { const ci = ((t + 2) % 11 + 11) % 11, al = ci > 7.2 && ci < 9.6;
            const u = uc + (al ? -0.9 * s3((ci - 7.2) / 0.6) * (1 - s3((ci - 9.0) / 0.6)) : 0);
            return { u, v: F + 1.2 + (al ? 0.9 * s3((ci - 7.4) / 0.5) * (1 - s3((ci - 9.0) / 0.5)) : 0), du: 0, dv: al && ci > 7.6 && ci < 9.0 ? 1 : -1, vel: 0, k: 1, pose: al ? "de_pie" : "atender", lev: HB }; } });
        }
        // el piloto, sentado al volante (va con el bus)
        if (p.bus) G.push({ tipo: "piloto_bus", bus: true, pos: (t, B) => ({ u: B.u + 4.3, v: BV + 0.62, du: 1, dv: 0, vel: 0, k: B.vis, pose: { nombre: "sentado", banco: false }, lev: 0.88 }) });
        // dos pasajeros sentados adentro, junto a las ventanas
        if (p.bus) for (const [a, b, tipo] of [[-1.7, 0.72, "oficinista"], [0.7, -0.72, "vecina_urbana"]]) G.push({ tipo, bus: true, pos: (t, B) => ({ u: B.u + a + 0.05, v: BV + b, du: 1, dv: 0, vel: 0, k: B.vis, pose: { nombre: "sentado", banco: false }, lev: 0.86 }) });
        // los que esperan en la parada y suben al bus
        const TW = ["vecina_urbana", "estudiante", "anciano", "joven_urbano"];
        const puertaFuera = [UB + BUS_PUERTA, BV - 1.85], puertaDentro = [UB + BUS_PUERTA - 0.1, BV - 0.55];
        for (let i = 0; i < NW; i++) {
          const sienta = i === 2;
          const spot = sienta ? [UP - 0.6, -(BQ - 0.62)] : [UP + 1.9 - 1.25 * i + (hz(i, 150) - 0.5) * 0.3, -(CA + 0.6 + 0.45 * (i % 2))];
          G.push({ tipo: TW[i % TW.length], pos: (t, B) => {
            const tb = SUBE ? tSube(i) : 1e9;
            if (!B || t < tb || B.puerta < 0.9 && t < tb + 0.1) {
              const mira = B && B.vis && t > tS - 2.5 ? [B.u + BUS_PUERTA - spot[0], BV - spot[1]] : [0.15 * Math.sin(0.3 * t + i), 1];
              return { u: spot[0], v: spot[1], du: mira[0], dv: mira[1], vel: 0, k: 1, pose: sienta ? { nombre: "sentado", banco: false } : i % 2 ? "hablar" : "de_pie", lev: HB + (sienta ? 0.06 : 0) };
            }
            const d1 = Math.hypot(puertaFuera[0] - spot[0], puertaFuera[1] - spot[1]), T1 = d1 / 1.2, x = t - tb;
            if (x < T1) { const f = x / T1, u = spot[0] + (puertaFuera[0] - spot[0]) * f, v = spot[1] + (puertaFuera[1] - spot[1]) * f;
              return { u, v, du: puertaFuera[0] - spot[0], dv: puertaFuera[1] - spot[1], vel: 1.2, k: 1, pose: "caminar", lev: enBanq(u, v) }; }
            const y = x - T1, T2 = 1.1;
            if (y < T2) { const f = y / T2, u = puertaFuera[0] + (puertaDentro[0] - puertaFuera[0]) * f, v = puertaFuera[1] + (puertaDentro[1] - puertaFuera[1]) * f;
              return { u, v, du: 0.2, dv: 1, vel: 0.8, k: 1, pose: "caminar", lev: 0.85 * s3(f * 1.2) }; }
            const z = y - T2, f = clamp(z / 1.2, 0, 1);
            return { u: puertaDentro[0] - 1.6 * f, v: puertaDentro[1] + 0.1, du: -1, dv: 0, vel: f < 1 ? 0.9 : 0, k: 1 - s3((z - 0.9) / 0.4), pose: "caminar", lev: 0.85 }; } });
        }
        // los demás: la vecina que compra, quien camina por la banqueta, quienes platican en una puerta, el niño que va a la tienda
        const resto = NPER - NW;
        const ida = (A, B, vel, pausa, ph) => (t) => {
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, Tl = L / vel, per = 2 * (Tl + pausa), q = (((t + ph * per) % per) + per) % per;
          const va = q < Tl + pausa, w = va ? q : q - Tl - pausa, f = clamp(w / Tl, 0, 1), O = va ? A : B, Q = va ? B : A;
          const anda = w < Tl;
          return { u: O[0] + (Q[0] - O[0]) * f, v: O[1] + (Q[1] - O[1]) * f, du: anda ? Q[0] - O[0] : (Q[0] - O[0]) * 0.2 + 0.0001, dv: anda ? Q[1] - O[1] : 1 * Math.sign(O[1] || 1) * -1, vel: anda ? vel : 0, k: 1, pose: anda ? "caminar" : "de_pie" };
        };
        const pf = puertas.filter((q) => q.s > 0 && q.u < XB0 - LOTE_T - 2);
        const pe = puertas.filter((q) => q.s < 0 && Math.abs(q.u - UP) > 5);
        for (let j = 0; j < resto; j++) {
          const m = j % 6;
          if (m === 0 && p.tienda && TI) {        // la vecina que compra en la ventanilla
            G.push({ tipo: "vecina_urbana", pos: (t) => ({ u: TI.uc + 0.05, v: TI.F - 0.15, du: 0, dv: 1, vel: 0, k: 1, pose: ((t % 9) + 9) % 9 < 6 ? "atender" : "hablar", lev: HB }) });
          } else if (m === 1 || (m === 0 && !(p.tienda && TI))) {   // camina por la banqueta de la fila
            const f = ida([U0 + 3 + 6 * hz(j, 160), BQ - 0.75], [XB0 - LOTE_T - 2, BQ - 0.8], 1.15, 2.5, hz(j, 161));
            G.push({ tipo: j % 2 ? "vecino_urbano" : "oficinista", pos: (t) => Object.assign(f(t), { lev: HB }) });
          } else if (m === 2 && pf.length) {      // dos que platican en una puerta
            const q = pf[Math.floor(hz(j, 162) * pf.length) % pf.length];
            for (const [o, tipo] of [[-0.45, "anciana"], [0.45, "vecina_urbana"]]) G.push({ tipo, pos: (t) => ({ u: q.u + o, v: BQ - 0.45, du: -o + 0.1 * Math.sin(0.2 * t), dv: -0.25, vel: 0, k: 1, pose: o < 0 ? "hablar" : ((t + 1) % 7 + 7) % 7 < 3.5 ? "hablar" : "de_pie", lev: HB }) });
            j++;
          } else if (m === 3) {                    // camina por la banqueta de enfrente (lejos de la parada)
            const f = ida([U0 + 2, -(BQ - 0.7)], [UP - 4.5, -(BQ - 0.7)], 1.1, 3, hz(j, 163));
            G.push({ tipo: j % 2 ? "joven_urbano" : "anciano", pos: (t) => Object.assign(f(t), { lev: HB }) });
          } else if (m === 4 && p.tienda && TI && pf.length) {   // el niño que va de su casa a la tienda y vuelve
            const q = pf[pf.length - 1], f = ida([q.u, BQ - 0.55], [TI.uc - 1.1, BQ - 0.45], 1.25, 4, hz(j, 164));
            G.push({ tipo: hz(j, 165) < 0.5 ? "nino" : "nina", pos: (t) => Object.assign(f(t), { lev: HB }) });
          } else if (pe.length) {                  // alguien de pie en su puerta, enfrente
            const q = pe[Math.floor(hz(j, 166) * pe.length) % pe.length];
            G.push({ tipo: "vecino_urbano", pos: (t) => ({ u: q.u, v: -(BQ - 0.45), du: 0.2 * Math.sin(0.25 * t + j), dv: 1, vel: 0, k: 1, pose: "de_pie", lev: HB }) });
          } else if (!ENF) {                       // sin casas enfrente: camina por esa banqueta, del otro lado de la parada
            const f = ida([UP + 4.5, -(BQ - 0.75)], [XB0 - 1.5, -(BQ - 0.75)], 1.05, 3.5, hz(j, 167));
            G.push({ tipo: "vecino_urbano", pos: (t) => Object.assign(f(t), { lev: HB }) });
          }
        }
        const PG = 1.1, PJ = p.personajes !== false && !!MAQ.GENTE;
        const poses = new Array(G.length).fill("de_pie");
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), tonos.secundario.clone(), tonos.muro.clone().multiplyScalar(0.9)];
        const flG = G.length ? (PJ ? MAQ.GENTE.flota(ctx, (j) => G[j].tipo, G.length, { tamano: K * PG, orden: 6, pieza: p.id, semilla: (p.semilla | 0) % 991, pose: (j) => poses[j] })
          : ctx.flota("persona", G.length, { tamano: K * PG, orden: 6, pieza: p.id, semilla: (p.semilla | 0) % 991, pose: (j) => poses[j], color: (i) => camisas[(i * 3 + (p.semilla | 0)) % camisas.length] })) : null;

        // ================= los vehículos: uno estacionado, los carros que pasan (carril +v, hacia −u) y las motos (en los dos sentidos)
        const NC = clamp(p.carros | 0, 0, 3), NMo = clamp(p.motos | 0, 0, 4);
        const flCar = ctx.flota("carro", 1 + NC, { tamano: K, orden: 4, pieza: p.id, semilla: (p.semilla | 0) % 97, luces: true });
        const flMoto = NMo ? ctx.flota("moto", NMo, { tamano: K, orden: 4, pieza: p.id, semilla: (p.semilla | 0) % 89, luces: true }) : null;
        const LV = U1 - U0 + 50;

        // ---- los charcos de luz (de noche) y los puntos de luz
        const disco = (n = 28) => { const g = new THREE.CircleGeometry(1, n); g.rotateX(-Math.PI / 2); return g; };
        const matCharco = (col, k) => new THREE.ShaderMaterial({ uniforms: { cA: { value: col.clone() }, uK: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12,
          vertexShader: "varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying vec2 vP; void main(){ float r = length(vP); float a = uK * exp(-r * r * 3.2) * (1.0 - smoothstep(0.85, 1.0, r)); gl_FragColor = vec4(srgb(cA) * a, a); }" });
        if (noche) for (const [cu, cv, R, k] of charcos) {
          const m = new THREE.Mesh(disco(), matCharco(cLuz, k)), P = E(cu, cv, Math.abs(cv) > CA ? HB + 0.02 : 0.02);
          m.position.set(P[0], P[1], P[2]); m.scale.setScalar(R * M); m.renderOrder = 4; m.frustumCulled = false; scene.add(m);
        }
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 36); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.6 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 34.0); vA = 0.9 + 0.06 * sin(uT * 3.1 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }

        MAQ.CUADRACOMERCIO.piezas[p.id] = { bus: (t) => { const B = busEn(t); if (!B) return null; const [x, y] = W2(B.u, B.v); return Object.assign({ x, y }, B); }, W2, M,
          lugares: { tienda: TI ? [TI.uc, BQ + 0.6] : null, parada: [UP, -(BQ - 1.0)], bus: [UB, BV], esquina: [(XU0 + XU1) / 2, 0],
            calle_ojo: [(UB + BUS_L + XB0 - LOTE_T) / 2, BQ - 0.9] }, enfrente: ENF };
        return { id: p.id, M, K, W2, D2, E, mats, uPx, uT, arboles, bus, busEn, G, flG, poses, flCar, flMoto, NC, NMo, LV, U0, U1, UP, XU0, hz, yaw: r, enBanq };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.45)) m.uniforms.uBrillo.value = 1 + 0.2 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const { W2, D2, E, M } = s;
        for (const a of s.arboles) { const w = 0.018 * Math.sin(TAU * t / 5.3 + a.f) + 0.008 * Math.sin(TAU * t / 2.1 + a.f * 2); a.m.rotation.set(w * a.ax[1], 0, w * a.ax[0]); }
        // ---- el bus
        const B = s.busEn(t);
        if (s.bus && B) {
          const P = E(B.u, B.v, 0);
          s.bus.g.position.set(P[0], P[1], P[2]); s.bus.g.rotation.y = s.yaw; s.bus.g.scale.setScalar(M); s.bus.g.visible = B.vis > 0;
          for (const w of s.bus.ruedas) w.rotation.z = -B.d / 0.5;
          for (const h of s.bus.hojas) h.m.rotation.y = h.dir * 1.35 * s3(B.puerta);
        }
        // ---- la gente
        if (s.flG) {
          s.G.forEach((g, j) => {
            const o = g.pos(t, B || { u: 0, v: 0, vel: 0, puerta: 0, vis: 0 });
            s.poses[j] = o.pose;
            const [x, y] = W2(o.u, o.v), [dx, dy] = D2(o.du, o.dv), n = Math.hypot(dx, dy) || 1;
            s.flG.poner(j, x, y, dx / n, dy / n, o.k, 0, o.vel, { lev: (o.lev || 0) * s.K });
          });
          s.flG.listo();
        }
        // ---- los vehículos
        { const [x, y] = W2(s.XU0 + 1.15, 9.5), [dx, dy] = D2(0, 1); s.flCar.poner(0, x, y, dx, dy, 1, 0, 0); }   // estacionado en la calle que cruza
        for (let i = 0; i < s.NC; i++) {
          const vel = 8, ph = (i / Math.max(1, s.NC) + 0.12 * s.hz(1, 171)) * s.LV;
          const q = ((t * vel + ph) % s.LV + s.LV) % s.LV, u = s.U1 + 25 - q, kk = s3(Math.min(q, s.LV - q) / 4);
          const [x, y] = W2(u, 2.0), [dx, dy] = D2(-1, 0);
          s.flCar.poner(1 + i, x, y, dx, dy, u < s.U1 + 15 && u > s.U0 - 15 ? kk : 0, 0, vel);
        }
        s.flCar.listo();
        if (s.flMoto) {
          for (let i = 0; i < s.NMo; i++) {
            const dir = i % 2 ? -1 : 1, vel = dir > 0 ? 10 : 11, ph = (Math.floor(i / 2) / Math.max(1, Math.ceil(s.NMo / 2)) + 0.31 * s.hz(dir > 0 ? 1 : 2, 173)) * s.LV;
            const q = ((t * vel + ph) % s.LV + s.LV) % s.LV, u = dir > 0 ? s.U0 - 25 + q : s.U1 + 25 - q, kk = s3(Math.min(q, s.LV - q) / 4);
            const v = dir > 0 ? -0.45 + 0.1 * Math.sin(q * 0.05) : 0.55;
            const [x, y] = W2(u, v), [dx, dy] = D2(dir, 0);
            s.flMoto.poner(i, x, y, dx, dy, u < s.U1 + 15 && u > s.U0 - 15 ? kk : 0, 0, vel);
          }
          s.flMoto.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
