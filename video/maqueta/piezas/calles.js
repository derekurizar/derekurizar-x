// Pieza «calles» (ficha: calles.json): la red de calles por clase, en metros (de un set de ciudad o de la receta de un
// esquema; las resuelve scripts/maqueta_tipos/calles.py): bandas de su ancho real posadas sobre el suelo, las mayores más
// claras. «resaltar» la sube entera (por su id) o, con `elemento`, enciende UNA calle en el acento (ctx.cuadro.elementos).
// RECORTES (m379): donde otra pieza publica su huella (`_recorte`: ctx.recortes) no se dibuja calle (la pieza trae las
// suyas: un nudo vial, una plaza). De día (estilo con cfg.textura) el asfalto lleva manchas y grano (m265).
// PUENTES (m503): un tramo que OpenStreetMap marca `bridge` y cruza un barranco no baja al fondo: va por su TABLERO (el
// plano de estribo a estribo que resuelve scripts/maqueta_tipos/_tablero.py → `p.puentes`), con su losa, sus vigas, sus
// pilas hasta el suelo y su barandal; el acceso que el relieve dejó cuesta abajo va sobre un terraplén. Sobre suelo plano
// (un paso a desnivel) nada cambia. El oficio vive en MAQ.TABLERO, que también usa la pieza `carretera`.
(function (MAQ) {
  // ---------- MAQ.TABLERO: el tablero de un puente (el oficio de barrancopuente.js: carpeta, losa, vigas de canto variable
  // sobre las pilas, pilas de dos columnas con su cabezal, estribos y baranda), para una vía cualquiera
  const T = MAQ.TABLERO = {};
  const CANTO = 1.3, VUELO = 0.7, BORD = 0.2, BAR = 0.95, VANO = 42, PILA_MIN = 8, VIGA = 1.3, CARTELA = 2.4, FINO = 4;
  // el plano de un puente resuelto: h(x, y) → su altura (absoluta) o null fuera de su zona (la cuenta de _tablero.altura)
  T.plano = function (pu) {
    const ax = pu.a[0], ay = pu.a[1], Lc = Math.hypot(pu.b[0] - ax, pu.b[1] - ay) || 1, ux = (pu.b[0] - ax) / Lc, uy = (pu.b[1] - ay) / Lc;
    const u = (x, y) => (x - ax) * ux + (y - ay) * uy, w = (x, y) => -(x - ax) * uy + (y - ay) * ux;
    const h = (x, y) => { const q = u(x, y);
      if (Math.abs(w(x, y)) > pu.lat || q < -pu.ea - pu.margen || q > Lc + pu.eb + pu.margen) return null;
      if (q < -pu.ea) return pu.za - pu.rampa * (-pu.ea - q);
      if (q > Lc + pu.eb) return pu.zb - pu.rampa * (q - Lc - pu.eb);
      return pu.za + (pu.zb - pu.za) * (q + pu.ea) / (Lc + pu.ea + pu.eb); };
    return { pu, Lc, u, w, h };
  };
  // el piso de una vía sobre sus planos: (x, y) → el plano que la cubre (nunca bajo tierra) o el suelo del mundo
  T.piso = function (ctx, planos) {
    const f = (x, y) => { let g = ctx.suelo(x, y); for (const P of planos) { const h = P.h(x, y); if (h !== null && h > g) g = h; } return g; };
    f.zona = (x, y) => planos.some((P) => P.h(x, y) !== null);
    return f;
  };
  // la polilínea con un punto cada ≤ paso (≤ FINO dentro de `zona`)
  T.densa = function (pts, paso, zona) {
    const d = [];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const k = Math.max(1, Math.ceil(L / (zona && (zona(a[0], a[1]) || zona(b[0], b[1])) ? Math.min(paso, FINO) : paso)));
      for (let j = 0; j < k; j++) d.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
    d.push(pts[pts.length - 1]);
    return d;
  };
  // el trozo de una polilínea entre las distancias s0 y s1 (desde su primer punto)
  T.trozo = function (pts, s0, s1) {
    const out = []; let s = 0;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L > 0 && s + L >= s0 && s <= s1) {
        const en = (v) => [a[0] + (b[0] - a[0]) * (v - s) / L, a[1] + (b[1] - a[1]) * (v - s) / L];
        if (!out.length) out.push(s >= s0 ? [a[0], a[1]] : en(s0));
        out.push(s + L <= s1 ? [b[0], b[1]] : en(s1));
      }
      s += L; }
    return out;
  };
  // como malla.banda, pero posada sobre `piso` (el tablero o el suelo) y no sobre el suelo del mundo
  T.banda = function (ctx, acc, pts, ancho, lev, paso, color, piso) {
    const d = T.densa(pts, paso, piso.zona);
    if (d.length < 2) return;
    const base = acc.pos.length / 3, h = ancho / 2;
    for (let i = 0; i < d.length; i++) {
      const a = d[Math.max(0, i - 1)], b = d[Math.min(d.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / L * h, ny = (b[0] - a[0]) / L * h, x = d[i][0], y = d[i][1];
      for (const s of [1, -1]) { const px = x + nx * s, py = y + ny * s; acc.pos.push(px, piso(px, py) + lev, -py); acc.col.push(color.r, color.g, color.b); }
      if (i) { const q = base + 2 * i; acc.idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
    }
  };
  // las HUELLAS de todos los tableros de la maqueta (las calzadas gemelas de un puente y la carretera que pasa por ellas se
  // enciman): quien dibuja un borde pregunta si cae dentro de otra (ahí no va barandal ni canto) y la carretera, que va
  // después de las calles, no repite las vigas ni las pilas que ellas ya pusieron. Orden: las calles, luego las carreteras
  T.huellas = function (ctx) {
    if (T._de === ctx.M) return T._huellas;
    const H = [];
    const poner = (clave, pts, medio) => { if (pts.length < 2) return; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const q of pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
      H.push({ clave, pts, medio, caja: [x0 - medio, y0 - medio, x1 + medio, y1 + medio] }); };
    for (const p of ctx.M.piezas) if (p.tipo === "calles") (p.puentes || []).forEach((pu, k) => {
      for (const [i, s0, s1] of pu.tramos) { const q = p.calles[i], o = []; for (let j = 1; j + 1 < q.length; j += 2) o.push([q[j], q[j + 1]]);
        poner(p.id + ":" + k + ":" + i, T.trozo(o, s0, s1), p.anchos[q[0]] / 2); } });
    for (const p of ctx.M.piezas) if (p.tipo === "carretera") (p.puentes || []).forEach((pu, k) => {
      const P = T.plano(pu); poner(p.id + ":" + k, T.enZona(p.eje, P), T.medioCarretera(p)); });
    T._de = ctx.M; T._huellas = H;
    return H;
  };
  T.medioCarretera = (p) => (p.carriles * p.ancho_carril + p.mediana + 2.4) / 2 + (p.bordillo ? 3.2 : 0);
  // el trozo de un eje que cae en la zona de un plano (denso)
  T.enZona = function (eje, P) { const o = []; for (const q of T.densa(eje, FINO)) if (P.h(q[0], q[1]) !== null) o.push(q); return o; };
  // ¿(x, y) cae dentro de la huella de OTRO tablero? (`antes`: solo de los que van antes que `clave` en el orden)
  T.cubierto = function (H, x, y, clave, antes) {
    for (const h of H) {
      if (h.clave === clave) { if (antes) return false; continue; }
      if (x < h.caja[0] || x > h.caja[2] || y < h.caja[1] || y > h.caja[3]) continue;
      const lim = h.medio - 0.6;
      for (let i = 0; i < h.pts.length - 1; i++) { const a = h.pts[i], b = h.pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1];
        const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / ((dx * dx + dy * dy) || 1e-9)));
        if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < lim) return true; }
    }
    return false;
  };
  // LA OBRA de un tablero sobre su eje (denso: T.densa(…, FINO)) de medio ancho `medio`: en el puente (entre sus dos cabos),
  // la losa con su canto, las vigas (más hondas sobre las pilas), las pilas hasta el suelo donde el claro lo pide, los
  // estribos y el barandal; en los accesos, el terraplén (sus muros hasta el suelo). `lev`: lo que la carpeta de la vía
  // sube sobre el plano. Todo va en `acc` (color por vértice, del estilo).
  T.obra = function (ctx, acc, eje, medio, P, clave, lev) {
    const { tonos, sombra, ES } = ctx, oscuro = ES.modo === 1;
    const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.1 : 1.0);
    const cMuro = cConc.clone().multiplyScalar(0.84), cBajo = cConc.clone().multiplyScalar(0.55);
    const cViga = tonos.muro.clone().lerp(tonos.asfalto, 0.5).lerp(tonos.arena, 0.12).multiplyScalar(oscuro ? 1.1 : 0.9);
    const H = T.huellas(ctx), n = eje.length; if (n < 2) return;
    // una cara de 4 puntos [x, altura, y] con la luz horneada; ref: hacia dónde es «afuera» (en x, arriba, y)
    const cara = (Q, col, ref) => {
      const A = Q[0], B = Q[1], D = Q[3], e1 = [B[0] - A[0], B[1] - A[1], -(B[2] - A[2])], e2 = [D[0] - A[0], D[1] - A[1], -(D[2] - A[2])];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
      const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
      if (nx * ref[0] + ny * ref[1] - nz * ref[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
      for (const v of Q) { acc.pos.push(v[0], v[1], -v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
      acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
    };
    const nor = (i) => { const a = eje[Math.max(0, i - 1)], b = eje[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; };
    const N = eje.map((_, i) => nor(i)), U = eje.map((q) => P.u(q[0], q[1]));
    const pt = (i, d) => [eje[i][0] + N[i][0] * d, eje[i][1] + N[i][1] * d];
    const plano = (q) => { const h = P.h(q[0], q[1]); return h === null ? ctx.suelo(q[0], q[1]) : h; };
    const piso = (q) => Math.max(plano(q), ctx.suelo(q[0], q[1]));
    const V = (q, z) => [q[0], z, q[1]];
    // las pilas: cada VANO m por la recta del puente, donde el claro lo pide
    // (un puente alto lleva vanos más largos, hasta 90 m, y sus vigas y sus pilas engordan con ellos)
    const vano = Math.max(VANO, Math.min(90, 0.5 * (P.pu.claro || 0))), kv = vano / VANO, cartela = CARTELA * kv;
    const np = Math.max(0, Math.round(P.Lc / vano) - 1), up = []; for (let k = 1; k <= np; k++) up.push(P.Lc * k / (np + 1));
    const dViga = (u) => VIGA + (up.length ? cartela * Math.exp(-Math.pow(Math.min(...up.map((v) => Math.abs(v - u))) / (15 * kv), 2)) : 0);
    const e = medio + VUELO, tope = lev + BORD;
    for (let i = 0; i < n - 1; i++) {
      const um = (U[i] + U[i + 1]) / 2, enPuente = um >= 0 && um <= P.Lc;
      const mx = (eje[i][0] + eje[i + 1][0]) / 2, my = (eje[i][1] + eje[i + 1][1]) / 2;
      const dx = eje[i + 1][0] - eje[i][0], dy = eje[i + 1][1] - eje[i][1], L = Math.hypot(dx, dy) || 1, tx = dx / L, ty = dy / L, sx = -ty, sy = tx;
      const tapado = T.cubierto(H, mx, my, clave, true);
      for (const sg of [1, -1]) {
        const A = pt(i, sg * e), B = pt(i + 1, sg * e), a = pt(i, sg * medio), b = pt(i + 1, sg * medio), fuera = [sg * sx, 0, sg * sy];
        if (T.cubierto(H, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, clave, false)) continue;      // dentro de otro tablero: ni canto ni barandal
        const hA = piso(A) + tope, hB = piso(B) + tope, gA = ctx.suelo(A[0], A[1]), gB = ctx.suelo(B[0], B[1]);
        const alzado = Math.max(hA - gA, hB - gB) > 0.9;                 // el borde va en el aire (o sobre su terraplén)
        if (!enPuente && !alzado) continue;
        cara([V(a, hA), V(b, hB), V(B, hB), V(A, hA)], cConc, [0, 1, 0]);      // el bordillo: de la carpeta al canto
        if (enPuente) cara([V(A, hA - tope - CANTO), V(B, hB - tope - CANTO), V(B, hB), V(A, hA)], cMuro, fuera);   // el canto de la losa
        else cara([V(A, Math.min(gA, hA) - 0.3), V(B, Math.min(gB, hB) - 0.3), V(B, hB), V(A, hA)], cMuro, fuera);      // el muro del terraplén, al suelo
        if (enPuente || Math.min(hA - gA, hB - gB) > 2.5) {               // el barandal: un parapeto con sus dos caras y su canto
          const A1 = pt(i, sg * (e - 0.08)), B1 = pt(i + 1, sg * (e - 0.08)), A0 = pt(i, sg * (e - 0.4)), B0 = pt(i + 1, sg * (e - 0.4));
          cara([V(A1, hA), V(B1, hB), V(B1, hB + BAR), V(A1, hA + BAR)], cConc, fuera);
          cara([V(A0, hA), V(B0, hB), V(B0, hB + BAR), V(A0, hA + BAR)], cMuro, [-fuera[0], 0, -fuera[2]]);
          cara([V(A0, hA + BAR), V(B0, hB + BAR), V(B1, hB + BAR), V(A1, hA + BAR)], cConc, [0, 1, 0]);
        }
      }
      if (!enPuente || tapado) continue;
      // por debajo: la losa y dos vigas (alma por fuera y por dentro, y su patín)
      const I0 = pt(i, -e), I1 = pt(i + 1, -e), D0 = pt(i, e), D1 = pt(i + 1, e), z0 = plano(eje[i]) - CANTO, z1 = plano(eje[i + 1]) - CANTO;
      cara([V(I0, z0), V(I1, z1), V(D1, z1), V(D0, z0)], cBajo, [0, -1, 0]);
      const g0 = dViga(U[i]), g1 = dViga(U[i + 1]), wv = Math.min(1.1, medio * 0.22);
      for (const tg of medio >= 5 ? [-0.52 * medio, 0.52 * medio] : [0]) {
        for (const sg of [1, -1]) { const q0 = pt(i, tg + sg * wv), q1 = pt(i + 1, tg + sg * wv);
          cara([V(q0, z0 - g0), V(q1, z1 - g1), V(q1, z1), V(q0, z0)], sg > 0 ? cViga : cViga.clone().multiplyScalar(0.9), [sg * sx, 0, sg * sy]); }
        cara([V(pt(i, tg - wv), z0 - g0), V(pt(i + 1, tg - wv), z1 - g1), V(pt(i + 1, tg + wv), z1 - g1), V(pt(i, tg + wv), z0 - g0)], cBajo, [0, -1, 0]);
      }
    }
    // el punto del eje donde la recta del puente vale u (null si este eje no llega)
    const enU = (u) => { for (let i = 0; i < n - 1; i++) if ((U[i] - u) * (U[i + 1] - u) <= 0 && U[i] !== U[i + 1]) { const k = (u - U[i]) / (U[i + 1] - U[i]);
      const dx = eje[i + 1][0] - eje[i][0], dy = eje[i + 1][1] - eje[i][1], L = Math.hypot(dx, dy) || 1;
      return { x: eje[i][0] + dx * k, y: eje[i][1] + dy * k, tx: dx / L, ty: dy / L }; } return null; };
    const caja = (c, la, an, z0, z1, col) => {       // un bloque centrado en c, `la` a lo largo de la vía y `an` a lo ancho
      const p = (s, t) => [c.x + c.tx * s - c.ty * t, c.y + c.ty * s + c.tx * t], l = la / 2, w = an / 2;
      cara([V(p(l, -w), z0), V(p(l, w), z0), V(p(l, w), z1), V(p(l, -w), z1)], col, [c.tx, 0, c.ty]);
      cara([V(p(-l, -w), z0), V(p(-l, w), z0), V(p(-l, w), z1), V(p(-l, -w), z1)], col, [-c.tx, 0, -c.ty]);
      cara([V(p(-l, w), z0), V(p(l, w), z0), V(p(l, w), z1), V(p(-l, w), z1)], col.clone().multiplyScalar(0.9), [-c.ty, 0, c.tx]);
      cara([V(p(-l, -w), z0), V(p(l, -w), z0), V(p(l, -w), z1), V(p(-l, -w), z1)], col.clone().multiplyScalar(0.9), [c.ty, 0, -c.tx]);
      cara([V(p(-l, -w), z0), V(p(l, -w), z0), V(p(l, w), z0), V(p(-l, w), z0)], cBajo, [0, -1, 0]);
    };
    for (const u of up) {
      const c = enU(u); if (!c || T.cubierto(H, c.x, c.y, clave, true)) continue;
      const zt = plano([c.x, c.y]) - CANTO - VIGA - cartela, alto = zt + CANTO + VIGA + cartela - ctx.suelo(c.x, c.y);   // bajo las vigas
      if (alto < PILA_MIN) continue;                                         // sin claro, sin pila
      const cols = medio >= 5 ? [-0.52 * medio, 0.52 * medio] : [0], r = Math.min(3.4, 0.6 + medio * 0.07 + 0.013 * alto), SEG = 12;
      caja(c, 2 * r + 0.8, (medio >= 5 ? 1.04 * medio : 0) + 2 * r + 1.2, zt - 1.4, zt, cConc);      // el cabezal
      for (const t of cols) {
        const x = c.x - c.ty * t, y = c.y + c.tx * t, zb = ctx.suelo(x, y) - 1.5;
        for (let k = 0; k < SEG; k++) { const a0 = 2 * Math.PI * k / SEG, a1 = 2 * Math.PI * (k + 1) / SEG, am = (a0 + a1) / 2;
          const q0 = [x + r * Math.cos(a0), y + r * Math.sin(a0)], q1 = [x + r * Math.cos(a1), y + r * Math.sin(a1)];
          cara([V(q0, zb), V(q1, zb), V(q1, zt - 1.4), V(q0, zt - 1.4)], cMuro, [Math.cos(am), 0, Math.sin(am)]); }
      }
    }
    // los estribos: en cada cabo del puente, el muro de frente al barranco (del canto de la losa al suelo)
    for (const [u, sg] of [[0, 1], [P.Lc, -1]]) {
      const c = enU(u); if (!c || T.cubierto(H, c.x, c.y, clave, true)) continue;
      const hacia = P.u(c.x + c.tx, c.y + c.ty) > P.u(c.x, c.y) ? sg : -sg;      // hacia el vano, en el sentido de este eje
      const I = [c.x + c.ty * e, c.y - c.tx * e], D = [c.x - c.ty * e, c.y + c.tx * e], zt = plano([c.x, c.y]) - CANTO * 0.5;
      const gI = ctx.suelo(I[0], I[1]) - 0.5, gD = ctx.suelo(D[0], D[1]) - 0.5;
      if (zt - Math.min(gI, gD) < 1.2) continue;
      cara([V(I, Math.min(gI, zt)), V(D, Math.min(gD, zt)), V(D, zt), V(I, zt)], cMuro, [c.tx * hacia, 0, c.ty * hacia]);
    }
  };

  // EN UNA CIUDAD (2026-12-08): la malla del suelo tiene un vértice cada ≈ 15 m y triángulos con su diagonal; una banda
  // posada cada 24 m (malla.banda) quedaba por debajo del suelo entre muestra y muestra y en el medio de las anchas (el
  // relieve exagerado asomaba en parches por dentro de la calle). Aquí la banda lleva una muestra cada ≤ SUELO_PASO m a lo
  // largo y un vértice cada ≤ SUELO_PASO m a lo ancho, cada uno sobre el suelo que SE VE (ctx.sueloVisto, triángulo a
  // triángulo) o el del mundo, el más alto.
  const SUELO_PASO = 5;
  function bandaSuelo(acc, pts, ancho, lev, color) {
    const ctx = bandaSuelo.ctx, paso = ctx.metros(SUELO_PASO), d = T.densa(pts, paso);
    if (d.length < 2) return;
    const n = Math.max(2, Math.ceil(ancho / paso) + 1), h = ancho / 2, base = acc.pos.length / 3;
    const z = (x, y) => Math.max(ctx.suelo(x, y), ctx.sueloVisto(x, y)) + lev;
    for (let i = 0; i < d.length; i++) {
      const a = d[Math.max(0, i - 1)], b = d[Math.min(d.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, x = d[i][0], y = d[i][1];
      for (let k = 0; k < n; k++) { const s = -h + ancho * k / (n - 1), px = x + nx * s, py = y + ny * s;
        acc.pos.push(px, z(px, py), -py); acc.col.push(color.r, color.g, color.b); }
      if (i) { const q0 = base + n * (i - 1), q1 = base + n * i;
        for (let k = 0; k < n - 1; k++) acc.idx.push(q0 + k, q0 + k + 1, q1 + k, q0 + k + 1, q1 + k + 1, q1 + k); }
    }
  }

  const MAYORES = { autopista: 1, primaria: 0.75, secundaria: 0.45, terciaria: 0.25 };
  MAQ.PIEZAS.calles = {
    orden: 6,
    armar(ctx, piezas) {
      const { malla, tonos } = ctx;
      bandaSuelo.ctx = ctx;
      return piezas.map((p) => {
        const acc = malla.nueva(), tono = p.clases.map((cl) => tonos.calle.clone().lerp(tonos.calle_mayor, MAYORES[cl] || 0));
        const R = (ctx.recortes || []).filter((z) => z.pieza !== p.id);
        // los tramos de una polilínea que quedan FUERA de los recortes (densificada a ≤ 4 m para cortar en el borde)
        const cortar = (o) => {
          if (!R.length) return [o];
          const d = [];
          for (let i = 0; i < o.length - 1; i++) { const a = o[i], b = o[i + 1], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / ctx.metros(4)));
            for (let j = 0; j < k; j++) d.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
          if (o.length) d.push(o[o.length - 1]);
          const runs = []; let cur = [];
          for (const q2 of d) { if (ctx.enZona(R, q2[0], q2[1])) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(q2); }
          if (cur.length > 1) runs.push(cur);
          return runs; };
        const puntos = (q) => { const o = []; for (let i = 1; i + 1 < q.length; i += 2) o.push([q[i], q[i + 1]]); return o; };
        // m503: lo que cada calle tiene sobre un tablero: {i: [{s0, s1, P (su plano), k (su puente)}]}, en orden
        const sobre = {};
        (p.puentes || []).forEach((pu, k) => { const P = T.plano(pu); for (const [i, s0, s1] of pu.tramos) (sobre[i] = sobre[i] || []).push({ s0, s1, P, k }); });
        for (const i in sobre) sobre[i].sort((a, b) => a.s0 - b.s0);
        // las partes de la calle i: [{run, piso}] (piso: su tablero; null: posada sobre el suelo, lo de siempre)
        const partes = (i) => { const q = p.calles[i], o = puntos(q), I = sobre[i];
          if (!I) return cortar(o).map((run) => ({ run, piso: null }));
          let L = 0; for (let j = 0; j < o.length - 1; j++) L += Math.hypot(o[j + 1][0] - o[j][0], o[j + 1][1] - o[j][1]);
          const out = []; let pos = 0;
          const suma = (a, b, it) => { const tr = T.trozo(o, a, b); if (tr.length > 1) for (const run of cortar(tr)) out.push({ run, piso: it ? T.piso(ctx, [it.P]) : null, it }); };
          for (const it of I) { if (it.s0 > pos + 0.5) suma(pos, it.s0, null); if (it.s1 > Math.max(pos, it.s0)) suma(Math.max(pos, it.s0), it.s1, it); pos = Math.max(pos, it.s1); }
          if (pos < L - 0.5) suma(pos, L, null);
          return out; };
        const banda = (a, i, ancho, lev, paso, color) => { for (const { run, piso } of partes(i))
          if (piso) T.banda(ctx, a, run, ancho, lev, paso, color, piso); else if (ctx.rejillaSuelo) bandaSuelo(a, run, ancho, lev, color); else malla.banda(a, run, ancho, lev, paso, color); };
        const levDe = (q) => 0.3 + 0.02 * (p.clases.length - q[0]);
        for (let i = 0; i < p.calles.length; i++) { const q = p.calles[i]; banda(acc, i, p.anchos[q[0]], levDe(q), 24, tono[q[0]]); }
        const mat = malla.material({ desfase: 1, textura: ctx.CFG.textura || 0 }), mesh = malla.poner(acc, mat, 1);
        // la obra de los puentes (losa, vigas, pilas, estribos, barandal y terraplenes), en su propia malla
        let matObra = null;
        if (p.puentes && p.puentes.length) {
          const ob = malla.nueva();
          for (const i in sobre) for (const it of sobre[i]) { const q = p.calles[i], tr = T.trozo(puntos(q), it.s0, it.s1);
            if (tr.length > 1) T.obra(ctx, ob, T.densa(tr, 4), p.anchos[q[0]] / 2, it.P, p.id + ":" + it.k + ":" + i, levDe(q)); }
          if (ob.pos.length) { matObra = malla.material({}); malla.poner(ob, matObra, 2); }
        }
        // las calles que un «resaltar» con `elemento` enciende: una banda propia en el acento, apagada hasta su evento
        const extra = {};
        for (const e of ctx.M.eventos) if (e.pieza === p.id && e.indice !== undefined && !extra[e.indice]) {
          const a = malla.nueva(), q = p.calles[e.indice];
          banda(a, e.indice, p.anchos[q[0]] * 1.7, 0.9, 12, tonos.acento);
          const m = malla.material({ alfa: 0, desfase: 2 }); extra[e.indice] = { mat: m, mesh: malla.poner(a, m, 3) };
        }
        return { id: p.id, mat, matObra, extra };
      });
    },
    en(t, lista, ctx) {
      for (const s of lista) {
        s.mat.uniforms.uBrillo.value = ctx.cuadro.brillo[s.id] ? 1 + 0.35 * (ctx.cuadro.brillo[s.id] - 1) : 1;
        if (s.matObra) s.matObra.uniforms.uBrillo.value = s.mat.uniforms.uBrillo.value;
        for (const i in s.extra) s.extra[i].mat.uniforms.uAlfa.value = 0;
        for (const el of ctx.cuadro.elementos[s.id] || []) if (s.extra[el.i]) s.extra[el.i].mat.uniforms.uAlfa.value = Math.min(1, el.k);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
