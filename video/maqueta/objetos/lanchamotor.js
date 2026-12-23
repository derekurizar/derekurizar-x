// Objeto «lanchamotor» (ficha: lanchamotor.json): una lancha de motor fuera de borda genérica, abierta y SIN TOLDO (≈ 7.0 ×
// 1.8 m de fibra, sin marca, nombre, número ni color afirmado), con la proa larga y alta, tres bancas de borda a borda, el
// motor fuera de borda con su caña, el lanchero sin rostro sentado a popa con la mano en la caña y de 0 a 4 pasajeros sin
// rostro sentados en las dos bancas de adelante. A proa, una cubierta corta con la bita y el ancla; a popa, el tanque.
// En METROS (x adelante = proa, y arriba, z a su derecha = estribor; el origen en la línea de flotación, al centro).
// La dibujan las piezas que la `usa`n (actor, flujo; o una pieza propia con ctx.flota y la pose como objeto).
// Pensada para leerse TAMBIÉN DE LEJOS (300–720 m con el `tamano` del actor ≈ 6–8): el casco claro de una pieza, la proa
// alzada y una estela larga y blanca que dibuja el rumbo; de cerca (8–250 m), la gente, el motor y las bancas.
// EL CASCO es una malla propia de pantoque en V: costado (toma el color de la instancia: `tinte`, una de `variantes`; el
// protagonista, en el acento), fondo más oscuro, regala, defensa de goma (tono de línea: ninguna franja de color), espejo.
// ARTICULADO (grupos con `padre`): `casco` (todo lo que flota: balance, cabeceo y arfada) → `motor` (abajo navegando, se
// levanta amarrada) → `cana` (la caña: queda tendida aunque el motor se levante); `casco` → `cabos` (las amarras a babor:
// solo amarrada), `lanchero` → `lbrazo` (la mano en la caña; amarrada, en la rodilla) y `lc` (su chaleco); `p0…p3`
// (pasajeros sentados) → `c0…c3` (sus chalecos). `estela`, `proa` y `anillo` no siguen al casco: quedan en el agua.
// POSES (`est.pose`, nombre u objeto {nombre, …}): `navegar` (proa alzada, motor abajo con su vibración, la caña que
// corrige, estela y ola de proa que crecen con la marcha), `quieta` (motor abajo y parado, se mece con un oleaje suave y
// deja anillos en el agua) y `amarrada` (motor levantado, amarras a babor, se mece apenas); con sufijo `_chaleco`, la gente
// lleva chaleco salvavidas (por defecto no: no se afirma). Parámetros de la pose (desde el actor, en `pose_param`):
// `carga` (pasajeros 0–4, defecto 2; una pieza con ctx.flota también `pasajeros`), `periodo` (s: el mecido de `quieta`) y
// `alto` (m: la ola de `quieta`, 0.05–0.6, defecto 0.2; ilustrativa). Sin pose: navega si avanza (> 0.3 m/s) o si nadie
// da la velocidad; si no, quieta.
// De noche (`ES.noche`): luz blanca de popa en su asta y la luz bicolor de proa (en los tonos bien y mal del estilo).
// Todo es función pura de t. Sin colores escritos: ctx.tonos, ctx.COL y ctx.lin.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const TAU = 2 * Math.PI;
  const L = 7.0, AN = 1.8, FL = 0.12, SEAT = 0.5, XP = -L / 2;              // largo, manga, piso, asiento, espejo de popa
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  // la planta y el perfil en s ∈ [−1, 1] (−1 popa, 1 proa): popa llena, proa larga y fina, arrufo que sube a proa
  const media = (s) => s <= 0 ? (AN / 2) * (0.88 + 0.12 * s3((s + 1) / 0.7))
    : (AN / 2) * Math.pow(Math.max(0, 1 - Math.pow(s, 1.8)), 0.7);
  const tope = (s) => 0.6 + 0.42 * Math.pow(Math.max(0, s), 2.4);
  const pant = (s) => -0.06 + 0.52 * Math.pow(Math.max(0, (s - 0.35) / 0.65), 2);
  const quilla = (s) => -0.3 + 0.75 * Math.pow(Math.max(0, (s - 0.3) / 0.7), 2.2);
  const sx = (x) => x / (L / 2);
  const adentro = (x) => Math.max(0.05, media(sx(x)) - 0.09);
  const seccion = (s) => {
    const x = s * L / 2, w = media(s), yt = tope(s), yc = Math.min(pant(s), yt - 0.05), yk = Math.min(quilla(s), yc - 0.02), ym = lerp(yt, yc, 0.55);
    const L1 = [[-w, yt], [-0.95 * w, ym], [-0.87 * w, yc], [-0.45 * w, lerp(yc, yk, 0.6)], [0, yk]];
    return L1.concat(L1.slice(0, 4).reverse().map(([z, y]) => [-z, y])).map(([z, y]) => [x, y, z]);
  };
  // malla de triángulos con la normal hacia `hacia(p)` (se voltea si queda al revés)
  const malla = (T) => {
    const P = [];
    const tri = (a, b, c, h) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const d = h((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
      if (nx * d[0] + ny * d[1] + nz * d[2] < 0) P.push(...a, ...c, ...b); else P.push(...a, ...b, ...c);
    };
    const quad = (a, b, c, d, h) => { tri(a, b, c, h); tri(a, c, d, h); };
    const geo = () => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
    return { tri, quad, geo };
  };
  const NS = 40, SCU = 0.7;                                              // secciones; dónde empieza la cubierta de proa
  const casco = (T) => {
    const S = []; for (let i = 0; i <= NS; i++) S.push(-1 + 2 * i / NS);
    const fuera = (x, y, z) => [0, (y - 0.3) * 0.35, z];
    const COST = malla(T), FON = malla(T);
    for (let i = 0; i < NS; i++) {
      const a = seccion(S[i]), b = seccion(S[i + 1]);
      for (let k = 0; k < a.length - 1; k++) (k < 2 || k >= a.length - 3 ? COST : FON).quad(a[k], b[k], b[k + 1], a[k + 1], fuera);
    }
    const E = malla(T), sp = seccion(-1), cen = [XP, (tope(-1) + quilla(-1)) / 2, 0];
    for (let k = 0; k < sp.length - 1; k++) E.tri(cen, sp[k], sp[k + 1], () => [-1, 0, 0]);
    E.quad(sp[0], sp[sp.length - 1], [XP, tope(-1), 0], [XP, tope(-1), 0], () => [-1, 0, 0]);
    const IN = malla(T), PI_ = malla(T), RE = malla(T), CU = malla(T);
    const SI = S.filter((s) => s <= SCU + 0.02);
    const interior = (s) => { const x = s * L / 2, w = media(s), yt = tope(s);
      return [[x, yt - 0.01, -(w - 0.05)], [x, FL, -(w - 0.13)], [x, FL, w - 0.13], [x, yt - 0.01, w - 0.05]]; };
    for (let i = 0; i < SI.length - 1; i++) {
      const a = interior(SI[i]), b = interior(SI[i + 1]);
      IN.quad(a[0], b[0], b[1], a[1], () => [0, 0.3, 1]);
      IN.quad(a[2], b[2], b[3], a[3], () => [0, 0.3, -1]);
      PI_.quad(a[1], b[1], b[2], a[2], () => [0, 1, 0]);
      const oa = seccion(SI[i]), ob = seccion(SI[i + 1]), n = oa.length - 1;
      RE.quad([oa[0][0], oa[0][1] + 0.025, oa[0][2] - 0.03], [ob[0][0], ob[0][1] + 0.025, ob[0][2] - 0.03], [b[0][0], b[0][1] + 0.025, b[0][2]], [a[0][0], a[0][1] + 0.025, a[0][2]], () => [0, 1, 0]);
      RE.quad([oa[n][0], oa[n][1] + 0.025, oa[n][2] + 0.03], [ob[n][0], ob[n][1] + 0.025, ob[n][2] + 0.03], [b[3][0], b[3][1] + 0.025, b[3][2]], [a[3][0], a[3][1] + 0.025, a[3][2]], () => [0, 1, 0]);
    }
    { const a = interior(-1); IN.quad(a[0], a[1], a[2], a[3], () => [1, 0, 0]); }
    const SC = S.filter((s) => s >= SCU);
    for (let i = 0; i < SC.length - 1; i++) {
      const a = seccion(SC[i]), b = seccion(SC[i + 1]), n = a.length - 1;
      const pa = [a[0][0], a[0][1] + 0.08 * (1 - SC[i]), 0], pb = [b[0][0], b[0][1] + 0.08 * (1 - SC[i + 1]), 0];
      CU.quad(a[0], b[0], pb, pa, () => [0, 1, 0]); CU.quad(pa, pb, b[n], a[n], () => [0, 1, 0]);
    }
    { const s = SC[0], x = s * L / 2, w = media(s) - 0.05, yt = tope(s), yp = yt + 0.08 * (1 - s);
      CU.quad([x, FL, -w], [x, FL, w], [x, yt, w], [x, yt, -w], () => [-1, 0, 0]);
      CU.tri([x, yt, -w], [x, yt, w], [x, yp, 0], () => [-1, 0, 0]); }
    return { costado: COST.geo(), fondo: FON.geo(), espejo: E.geo(), dentro: IN.geo(), piso: PI_.geo(), regala: RE.geo(), cubierta: CU.geo() };
  };
  // una tira a lo largo del costado (por fuera), bajo la borda: la defensa de goma
  const tira = (T, d0, d1, sale, desde, hasta) => {
    const M = malla(T), S = []; for (let i = 0; i <= NS; i++) { const s = -1 + 2 * i / NS; if (s >= desde && s <= hasta) S.push(s); }
    const en = (s, d, lado) => { const sec = seccion(s), g = sec[0], m = sec[1], yt = g[1], y = yt - d, k = cl(d / Math.max(0.01, yt - m[1]), 0, 1);
      return [g[0], y, lado * (Math.abs(g[2]) + (Math.abs(m[2]) - Math.abs(g[2])) * k + sale)]; };
    for (const lado of [-1, 1]) for (let i = 0; i < S.length - 1; i++) {
      const a0 = en(S[i], d0, lado), b0 = en(S[i + 1], d0, lado), a1 = en(S[i], d1, lado), b1 = en(S[i + 1], d1, lado);
      M.quad(a0, b0, b1, a1, () => [0, 0, lado]);
      const a2 = [a0[0], a0[1], a0[2] - lado * sale], b2 = [b0[0], b0[1], b0[2] - lado * sale];
      M.quad(a2, b2, b0, a0, () => [0, 1, 0]);
    }
    return M.geo();
  };
  const vara = (T, a, b, r0, r1, seg) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = Math.max(0.001, d.length());
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return new T.CylinderGeometry(r1, r0, l, seg).applyQuaternion(q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  const capsula = (T, a, b, r) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = Math.max(0.001, d.length());
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return new T.CapsuleGeometry(r, l, 4, 10).applyQuaternion(q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  // LAS BANCAS: dos para los pasajeros (centro y proa) y la de popa, la del lanchero
  const FILAS = [1.45, 0.15, -2.35];
  const ASIENTOS = [[0.07, -0.42], [0.07, 0.42], [1.37, -0.34], [1.37, 0.34]];   // se llenan en este orden
  const XL = -2.43, ZL = 0.36;                                                   // el lanchero, a popa por estribor
  const PIV_MOTOR = [XP - 0.08, 0.62, 0], XM = XP - 0.3;
  const RAIZ_CANA = [XM + 0.24, 0.82, 0.02], CANA = [-2.2, SEAT + 0.24, 0.13];   // la caña, de la capota a la mano
  const HOMBRO = [XL - 0.04, SEAT + 0.53, ZL - 0.21];
  const grupos = {
    casco: { pivote: [0, 0, 0] },
    motor: { pivote: PIV_MOTOR, padre: "casco" },
    cana: { pivote: RAIZ_CANA, padre: "motor" },
    cabos: { pivote: [0, 0.7, 0], padre: "casco" },
    lanchero: { pivote: [XL, SEAT, ZL], padre: "casco" },
    lbrazo: { pivote: HOMBRO, padre: "lanchero" },
    lc: { pivote: [XL, SEAT + 0.4, ZL], padre: "lanchero" },
    estela: { pivote: [XP, 0, 0] },
    proa: { pivote: [L / 2 - 2.2, 0, 0] },
    anillo: { pivote: [0, 0, 0] },
  };
  ASIENTOS.forEach(([x, z], j) => {
    grupos["p" + j] = { pivote: [x, SEAT, z], padre: "casco" };
    grupos["c" + j] = { pivote: [x, SEAT + 0.4, z], padre: "p" + j };
  });

  // una persona sin rostro sentada (cadera en el asiento, mirando a proa); `brazos`: qué brazos dibuja aquí
  const sentado = (T, P, x, z, C, g, gc, op) => {
    const y = SEAT, o = op || {}, pon = (geo, color, gr) => P.push({ geo, color, grupo: gr || g });
    pon(B(T, 0.34, 0.15, 0.38, x, y, z), C.pant);
    for (const d of [-0.1, 0.1]) {
      pon(capsula(T, [x + 0.04, y + 0.08, z + d], [x + 0.42, y + 0.09, z + d * 1.1], 0.075), C.pant);
      pon(capsula(T, [x + 0.43, y + 0.06, z + d * 1.1], [x + 0.45, FL + 0.1, z + d * 1.1], 0.06), C.pant);
      pon(B(T, 0.23, 0.07, 0.11, x + 0.51, FL, z + d * 1.1), C.zap);
    }
    pon(capsula(T, [0, y + 0.22, 0], [-0.01, y + 0.45, 0], 0.17).scale(0.72, 1, 1.08).translate(x - 0.03, 0, z), C.ropa);
    pon(capsula(T, [x - 0.04, y + 0.53, z - 0.15], [x - 0.04, y + 0.53, z + 0.15], 0.07), C.ropa);
    pon(new T.CylinderGeometry(0.05, 0.055, 0.08, 10).translate(x - 0.03, y + 0.62, z), C.piel);
    pon(new T.SphereGeometry(0.105, 16, 12).scale(0.95, 1.08, 0.92).translate(x - 0.03, y + 0.76, z), C.piel);
    if (o.gorra) {
      pon(new T.SphereGeometry(0.115, 16, 8, 0, TAU, 0, Math.PI * 0.5).translate(x - 0.035, y + 0.785, z), C.gorra);
      pon(new T.CylinderGeometry(0.09, 0.09, 0.015, 14, 1, false, 0, Math.PI).scale(1.25, 1, 1).translate(x + 0.05, y + 0.8, z), C.gorra);
    } else pon(new T.SphereGeometry(0.112, 16, 8, 0, TAU, 0, Math.PI * 0.55).scale(0.98, 1.05, 0.95).rotateZ(0.25).translate(x - 0.045, y + 0.775, z), C.pelo);
    for (const l of [-1, 1]) {
      if (o.sinIzq && l === -1) continue;
      const h = [x - 0.04, y + 0.53, z + l * 0.21], c = [x + 0.06, y + 0.3, z + l * 0.24], m = [x + 0.3, y + 0.2, z + l * 0.13];
      pon(capsula(T, h, c, 0.055), C.ropa); pon(capsula(T, c, m, 0.045), C.piel);
    }
    // el chaleco: más grueso que el torso, el cuello inflado y la correa
    pon(capsula(T, [0, y + 0.22, 0], [-0.005, y + 0.42, 0], 0.2).scale(0.8, 1, 1.08).translate(x - 0.03, 0, z), C.chal, gc);
    pon(new T.TorusGeometry(0.115, 0.05, 8, 18).rotateX(Math.PI / 2).scale(1, 1, 1.15).translate(x - 0.045, y + 0.6, z), C.chal, gc);
    pon(B(T, 0.03, 0.04, 0.3, x + 0.135, y + 0.3, z), C.correa, gc);
  };

  MAQ.OBJETOS.lanchamotor = {
    medidas: { largo_m: L, ancho_m: AN, alto_m: 1.45 },
    poses: ["navegar", "quieta", "amarrada", "navegar_chaleco", "quieta_chaleco", "amarrada_chaleco"],
    grupos,
    // la fibra del casco por instancia (de tonos del estilo): claros, ninguno de marca
    variantes(ctx) {
      const t = ctx.tonos, C = (k) => ctx.lin(ctx.COL[k]);
      if (ctx.ES.modo === 1) return [t.secundario.clone().multiplyScalar(0.85), C("costa").multiplyScalar(0.9), t.techo.clone().multiplyScalar(1.2)];
      return [t.muro.clone(), t.muro.clone().lerp(C("costa"), 0.45), t.muro.clone().lerp(t.arena, 0.3), t.muro.clone().lerp(t.secundario, 0.15)];
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, noche = !!ES.noche;
      const gris = (v) => new T.Color(v, v, v), luces = lin(COL.luces);
      const P = [], pon = (geo, color, extra) => P.push(Object.assign({ geo, color }, extra || {}));
      const CA = { grupo: "casco" };
      const H = casco(T);
      // EL CASCO: costado en el color de la instancia, fondo más oscuro, regala clara, por dentro en sombra
      pon(H.costado, gris(1.0), { grupo: "casco", tinte: true });
      pon(H.fondo, gris(0.6), { grupo: "casco", tinte: true });
      pon(H.espejo, gris(0.84), { grupo: "casco", tinte: true });
      pon(H.dentro, gris(0.78), { grupo: "casco", tinte: true });
      pon(H.piso, tonos.linea.clone().lerp(tonos.muro, 0.55), CA);
      pon(H.regala, gris(1.12), { grupo: "casco", tinte: true });
      pon(H.cubierta, gris(1.05), { grupo: "casco", tinte: true });
      // la defensa de goma bajo la borda (tono de línea, sin franja de color) y la roda
      const goma = tonos.linea.clone().lerp(tonos.muro, 0.2), metal = tonos.muro.clone().lerp(tonos.linea, 0.45);
      pon(tira(T, 0.0, 0.06, 0.04, -1, 0.97), goma, CA);
      { const pts = []; for (let i = 0; i <= 8; i++) { const s = 0.8 + 0.2 * i / 8, sec = seccion(s); pts.push([sec[0][0] + 0.01, sec[4][1], 0]); }
        pts.push([L / 2 + 0.03, tope(1) + 0.02, 0]);
        for (let i = 0; i < pts.length - 1; i++) pon(vara(T, pts[i], pts[i + 1], 0.03, 0.03, 8), goma.clone().lerp(tonos.muro, 0.2), CA); }
      // el piso: listones
      for (let k = -2; k <= 2; k++) pon(B(T, 5.0, 0.015, 0.05, -0.6, FL + 0.003, k * 0.17), tonos.linea.clone().lerp(tonos.muro, 0.4), CA);
      // LAS BANCAS de borda a borda, con su listón y su pata al centro
      const madera = noche ? tonos.techo.clone().lerp(tonos.muro, 0.4) : tonos.arena.clone().lerp(tonos.techo, 0.45);
      for (const x of FILAS) {
        const w = 2 * adentro(x) + 0.06;
        pon(B(T, 0.32, 0.045, w, x - 0.08, SEAT - 0.045, 0), madera, CA);
        pon(B(T, 0.04, 0.06, w, x + 0.07, SEAT - 0.09, 0), madera.clone().multiplyScalar(0.8), CA);
        pon(B(T, 0.06, SEAT - 0.045 - FL, 0.06, x - 0.08, FL, 0), madera.clone().multiplyScalar(0.7), CA);
      }
      // A PROA: la bita, el ancla y su cabo enrollado; A POPA: el tanque con su manguera, dos bitas
      const cabo = tonos.arena.clone().lerp(tonos.muro, 0.3);
      const yC = (x) => tope(sx(x)) + 0.08 * (1 - sx(x)) - 0.02;
      { const xb = 3.05, yb = yC(xb);
        pon(new T.CylinderGeometry(0.03, 0.04, 0.1, 12).translate(xb, yb, 0), metal, CA);
        pon(B(T, 0.035, 0.03, 0.16, xb, yb + 0.08, 0), metal, CA);
        const xa = 2.7, ya = yC(xa);
        pon(new T.CylinderGeometry(0.02, 0.02, 0.36, 10).rotateZ(Math.PI / 2).translate(xa, ya + 0.03, -0.1), metal, CA);
        for (const l of [-1, 1]) pon(B(T, 0.16, 0.025, 0.06, 0, 0, 0).rotateY(l * 0.55).translate(xa - 0.18, ya + 0.01, -0.1 + l * 0.06), metal, CA);
        pon(new T.TorusGeometry(0.13, 0.03, 8, 20).rotateX(Math.PI / 2).translate(2.5, yC(2.5) + 0.03, 0.14), cabo, CA); }
      pon(B(T, 0.42, 0.26, 0.3, XP + 0.55, FL, -0.5), tonos.mal.clone().lerp(tonos.linea, 0.35), CA);
      pon(new T.CylinderGeometry(0.035, 0.035, 0.05, 10).translate(XP + 0.65, FL + 0.26, -0.5), tonos.linea, CA);
      pon(vara(T, [XP + 0.4, FL + 0.18, -0.5], [XP + 0.06, 0.62, -0.1], 0.012, 0.012, 6), tonos.linea, CA);
      for (const l of [-1, 1]) {
        pon(new T.CylinderGeometry(0.03, 0.04, 0.09, 10).translate(XP + 0.25, tope(-1) + 0.02, l * 0.72), metal, CA);
        pon(B(T, 0.16, 0.03, 0.04, XP + 0.25, tope(-1) + 0.09, l * 0.72), metal, CA);
      }
      // LAS LUCES: la blanca de popa en su asta, la bicolor de proa; de día apagadas (su caja), de noche encendidas
      const lz = noche ? 1 : 0;
      pon(new T.CylinderGeometry(0.018, 0.018, 1.1, 8).translate(XP + 0.12, tope(-1) + 0.55, -0.7), metal, CA);
      pon(new T.SphereGeometry(0.05, 10, 8).translate(XP + 0.12, tope(-1) + 1.12, -0.7), noche ? luces : gris(0.9), { grupo: "casco", luz: lz });
      for (const l of [-1, 1]) pon(B(T, 0.1, 0.05, 0.045, 3.3, yC(3.3) + 0.02, l * 0.05), noche ? (l > 0 ? tonos.bien : tonos.mal).clone().lerp(luces, 0.2) : (l > 0 ? tonos.bien : tonos.mal).clone().multiplyScalar(0.6), { grupo: "casco", luz: lz * 0.85 });
      // EL MOTOR fuera de borda: la abrazadera en el espejo, la pierna, la placa, la cola con su hélice y aleta, la capota
      const MO = { grupo: "motor" }, cap = tonos.linea.clone().lerp(tonos.muro, 0.16), pie = tonos.linea.clone().lerp(tonos.muro, 0.3);
      pon(B(T, 0.16, 0.32, 0.22, XP - 0.08, 0.46, 0), pie, MO);
      pon(B(T, 0.16, 0.16, 0.36, XP - 0.06, tope(-1) - 0.08, 0), pie, MO);
      pon(capsula(T, [XM, -0.3, 0], [XM, 0.6, 0], 0.08).scale(1.45, 1, 0.72).translate(-XM * 0.45, 0, 0), pie, MO);
      pon(B(T, 0.52, 0.025, 0.3, XM - 0.04, -0.2, 0), pie, MO);
      pon(capsula(T, [XM + 0.14, -0.44, 0], [XM - 0.26, -0.44, 0], 0.07), pie, MO);
      pon(B(T, 0.18, 0.17, 0.025, XM - 0.04, -0.66, 0), pie, MO);
      for (let k = 0; k < 3; k++) pon(B(T, 0.04, 0.22, 0.1, 0, 0, 0).rotateX(k * TAU / 3 + 0.3).translate(XM - 0.34, -0.44, 0), pie, MO);
      pon(new T.SphereGeometry(0.3, 20, 14).scale(1.3, 0.95, 0.8).translate(XM, 1.0, 0), cap, MO);
      pon(B(T, 0.6, 0.32, 0.42, XM - 0.01, 0.6, 0), cap, MO);
      pon(B(T, 0.63, 0.035, 0.44, XM - 0.01, 0.9, 0), cap.clone().lerp(tonos.muro, 0.45), MO);
      pon(B(T, 0.06, 0.12, 0.32, XM - 0.32, 0.7, 0), cap.clone().multiplyScalar(0.7), MO);
      // la caña (grupo propio: queda tendida aunque el motor se levante) con su puño
      pon(vara(T, RAIZ_CANA, CANA, 0.03, 0.026, 12), pie, { grupo: "cana" });
      pon(capsula(T, [CANA[0] - 0.13, CANA[1] - 0.01, CANA[2] - 0.03], [CANA[0] + 0.05, CANA[1], CANA[2] + 0.01], 0.034), tonos.linea, { grupo: "cana" });
      // LAS AMARRAS a babor (hacia el muelle): de la bita de proa y de la de popa, con su seno
      const CB = { grupo: "cabos" }, catena = (a, b, n, cae) => { for (let k = 0; k < n; k++) {
        const u0 = k / n, u1 = (k + 1) / n, p = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - cae * 4 * u * (1 - u), lerp(a[2], b[2], u)];
        pon(vara(T, p(u0), p(u1), 0.02, 0.02, 6), cabo, CB); } };
      catena([3.05, yC(3.05) + 0.08, -0.04], [3.7, 0.55, -(AN / 2 + 1.0)], 6, 0.18);
      catena([XP + 0.25, tope(-1) + 0.08, -0.72], [XP - 0.4, 0.55, -(AN / 2 + 1.0)], 6, 0.15);
      // EL AGUA: espuma revuelta tras el motor y los brazos en V, largos (el rumbo se lee de lejos); la ola de proa
      // YA: la espuma va justo sobre la lámina de `agua` (lagos a 0.2 m y ríos a 0.25 m sobre el suelo donde se posa el objeto)
      const YA = 0.28, costa = lin(COL.costa), LUZ = noche ? 0.14 : 0.45;
      const espuma = (f) => tonos.agua.clone().lerp(costa, (noche ? 0.55 : 0.85) * (1 - 0.55 * f));
      // la espuma revuelta: discos que se abren y se desvanecen hacia atrás (≈ 15 m), un poco sobre el agua
      for (let k = 0; k < 11; k++) { const f = k / 10;
        pon(new T.CylinderGeometry(1, 1, 0.04, 18).scale(0.7 + 0.7 * f, 1, 0.38 + 1.1 * f).translate(XP - 0.6 - 1.45 * k, YA, 0.14 * Math.sin(k * 1.7)), espuma(0.05 + 0.75 * f), { grupo: "estela", luz: LUZ }); }
      // los brazos en V (≈ 20 m, unos 19° del eje): crestas largas, más anchas cerca de la popa
      for (const l of [-1, 1]) for (let k = 0; k < 16; k++) {
        const f = k / 15, cx = XP - 0.4 - k * 1.3, cz = l * (0.6 + k * 0.45);
        pon(new T.CylinderGeometry(1, 1, 0.04, 12).scale(0.85 - 0.25 * f, 1, 0.2 - 0.1 * f).rotateY(l * 0.34).translate(cx, YA - 0.01, cz), espuma(f), { grupo: "estela", luz: LUZ });
      }
      for (const l of [-1, 1]) for (let k = 0; k < 5; k++) {
        const x = L / 2 - 2.0 - k * 0.55, z = l * (media(sx(L / 2 - 2.0)) + 0.12 + k * 0.24);
        pon(new T.CylinderGeometry(1, 1, 0.05, 12).scale(0.5, 1, 0.12).rotateY(l * 0.42).translate(x, YA, z), espuma(0.15 * k), { grupo: "proa", luz: LUZ });
        pon(new T.SphereGeometry(0.08, 8, 6).scale(1.5, 0.7, 1).translate(x + 0.1, YA + 0.16 + 0.12 * Math.sin(k), z + l * 0.1), espuma(0.2 * k), { grupo: "proa", luz: LUZ });
      }
      // los anillos que deja en el agua cuando está quieta (se mece en su sitio)
      for (const [sxl, szl] of [[4.4, 1.5], [5.6, 2.3]]) pon(new T.TorusGeometry(1, 0.025, 4, 48).rotateX(Math.PI / 2).scale(sxl, 1, szl).translate(0, YA, 0), espuma(0.75), { grupo: "anillo", luz: LUZ * 0.5 });
      // LA GENTE sin rostro: el lanchero a popa (gorra; su brazo izquierdo en `lbrazo`, a la caña) y hasta 4 pasajeros
      const pieles = ES.dia ? [lin(COL.tierra_media).lerp(tonos.secundario, 0.28), lin(COL.tierra_media).lerp(tonos.techo, 0.35), lin(COL.tierra_media).multiplyScalar(0.78)]
        : [tonos.secundario.clone().lerp(tonos.techo, 0.4), tonos.secundario.clone().lerp(tonos.techo, 0.6), tonos.techo.clone().multiplyScalar(0.9)];
      const ropas = ES.dia ? [tonos.secundario.clone().lerp(tonos.arena, 0.3), lin(COL.mar).lerp(tonos.linea, 0.3), tonos.techo.clone().lerp(tonos.muro, 0.2), tonos.bien.clone().lerp(tonos.muro, 0.35), lin(COL.tierra_alta).multiplyScalar(0.9)]
        : [tonos.secundario.clone().lerp(tonos.muro, 0.3), tonos.muro.clone(), tonos.arena.clone().lerp(tonos.muro, 0.5), tonos.techo.clone().lerp(tonos.muro, 0.4)];
      const pants = [tonos.linea.clone().lerp(tonos.muro, 0.3), lin(COL.mar).lerp(tonos.linea, 0.55), tonos.arena.clone().lerp(tonos.linea, 0.45)];
      const pelo = tonos.linea.clone().multiplyScalar(0.55);
      const chal = tonos.medio.clone().lerp(tonos.mal, noche ? 0.15 : 0.3), correa = tonos.linea.clone().lerp(tonos.muro, 0.2);
      const vest = (j) => ({ piel: pieles[(j * 7 + 1) % pieles.length], ropa: ropas[(j * 5 + 2) % ropas.length], pant: pants[(j * 3) % pants.length],
        zap: tonos.linea.clone().multiplyScalar(0.7), pelo, chal, correa, gorra: tonos.secundario.clone().lerp(tonos.linea, 0.4) });
      const VL = Object.assign(vest(9), { ropa: tonos.muro.clone().lerp(tonos.secundario, 0.25) });
      sentado(T, P, XL, ZL, VL, "lanchero", "lc", { gorra: true, sinIzq: true });
      { const c = [XL + 0.04, SEAT + 0.34, ZL - 0.26];
        pon(capsula(T, HOMBRO, c, 0.055), VL.ropa, { grupo: "lbrazo" });
        pon(capsula(T, c, CANA, 0.045), VL.piel, { grupo: "lbrazo" });
        pon(new T.SphereGeometry(0.05, 8, 6).translate(...CANA), VL.piel, { grupo: "lbrazo" }); }
      ASIENTOS.forEach(([x, z], j) => sentado(T, P, x, z, vest(j), "p" + j, "c" + j));
      return P.filter((p) => p.geo.attributes.position.count > 0);
    },
    // la pose en t (pura): el mecido por pose, el motor, la caña, la gente y el agua
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash, vel = E.vel === undefined || E.vel === null ? null : Math.abs(E.vel);
      const PO = E.pose && typeof E.pose === "object" ? E.pose : {};
      let nom = (E.pose && typeof E.pose === "object" ? (PO.nombre || PO.pose) : E.pose) || "";
      const conChal = /_chaleco$/.test(nom); nom = nom.replace(/_chaleco$/, "");
      if (nom === "quieto" || nom === "deriva") nom = "quieta";
      if (["navegar", "quieta", "amarrada"].indexOf(nom) < 0) nom = vel === null || vel > 0.3 ? "navegar" : "quieta";
      const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
      const n = Math.round(cl(num(PO.pasajeros, num(PO.carga, 2)), 0, 4));
      const chal = conChal || PO.chalecos === true;
      const ola = cl((num(PO.alto, 0.2) - 0.05) / 0.55, 0, 1);
      const f = h(i, 71) * TAU, R = {};
      const w = TAU * t / (3.2 + 0.8 * h(i, 72)) + f;
      let roll, pitch, heave;
      if (nom === "navegar") {
        // la proa alzada (planea), la vibración del motor y un golpeteo corto contra el agua
        const m = vel === null ? 1 : ctx.suave(0.3, 6, vel);
        pitch = (0.04 + 0.05 * m) + 0.01 * Math.sin(w * 2.1) + 0.003 * Math.sin(t * 47 + f);
        roll = 0.014 * Math.sin(w) + 0.002 * Math.sin(t * 53 + f);
        heave = 0.04 * m + 0.025 * Math.sin(w * 1.4 + 0.4);
      } else if (nom === "quieta") {
        const per = Math.max(1.5, num(PO.periodo, 3.4 + 0.6 * h(i, 73))), wo = TAU * t / per + f, a = 0.4 + 1.2 * ola;
        pitch = a * (0.018 * Math.sin(wo * 0.8 + 1.3) + 0.006 * Math.sin(wo * 1.9));
        roll = a * 0.032 * Math.sin(wo) + 0.006 * Math.sin(wo * 2.3 + 0.5);
        heave = a * 0.035 * Math.sin(wo * 1.2 + 0.4);
      } else {
        pitch = 0.007 * Math.sin(w * 0.73 + 1.3); roll = 0.02 * Math.sin(w); heave = 0.016 * Math.sin(w * 1.21 + 0.4);
      }
      // la carga hunde un poco el casco
      heave -= 0.015 * n;
      R.casco = [roll, 0, pitch, 0, heave, 0];
      // EL MOTOR: abajo navegando (la caña corrige el rumbo), abajo y quieto a la deriva, levantado amarrada
      const arriba = nom === "amarrada", corr = nom === "navegar" ? 0.05 * Math.sin(w * 0.9 + 0.5) + 0.012 * Math.sin(t * 2.7 + f) : 0;
      R.motor = [0, corr, arriba ? -0.92 : 0];
      R.cana = [0, 0, arriba ? 0.92 : 0];
      R.cabos = [0, 0, 0, 0, 0, 0, arriba ? 1 : 0];
      // EL LANCHERO: se balancea con el bote; navegando se inclina hacia proa y su mano sigue la caña; amarrado, la suelta
      R.lanchero = [-roll * 0.5, nom === "navegar" ? 0 : 0.12 * Math.sin(w * 0.35), nom === "navegar" ? -0.06 : 0];
      R.lbrazo = arriba ? [0.25, 0.35, -0.45] : [0, corr * 0.9, 0];
      R.lc = [0, 0, 0, 0, 0, 0, chal ? 1 : 0];
      // LOS PASAJEROS: sentados de proa a popa según `pasajeros`; navegando, el cuerpo hacia atrás por la arrancada
      for (let j = 0; j < 4; j++) {
        const mec = nom === "quieta" ? -roll * 0.35 : -roll * 0.2, atras = nom === "navegar" ? 0.07 + 0.02 * Math.sin(w * 2.1 + j) : 0.02 * Math.sin(w * 0.5 + j * 1.3);
        R["p" + j] = [mec, 0, atras, 0, 0, 0, j < n ? 1 : 0];
        R["c" + j] = [0, 0, 0, 0, 0, 0, chal ? 1 : 0];
      }
      // EL AGUA: la estela y la ola de proa crecen con la marcha; los anillos, solo quieta
      const marcha = nom === "navegar" ? (vel === null ? 1 : ctx.suave(0.3, 5, vel)) : 0;
      R.estela = [0, 0, 0, 0, 0, 0, Math.max(0.001, marcha * (0.92 + 0.08 * Math.sin(w * 1.7)))];
      R.proa = [0, 0, 0, 0, 0, 0, Math.max(0.001, marcha * (0.9 + 0.1 * Math.sin(w * 2.6)))];
      const aq = nom === "quieta" ? 1 + 0.08 * Math.sin(TAU * t / 2.6 + f) : 0.001;
      R.anillo = [0, 0, 0, 0, 0, 0, aq];
      return R;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
