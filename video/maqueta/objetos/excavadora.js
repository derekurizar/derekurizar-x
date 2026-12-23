// Objeto «excavadora» (ficha: excavadora.json): una excavadora de oruga genérica de ≈ 20 t, sin marca ni rótulo. Tren de
// rodaje con dos orugas (rueda guía, rueda motriz, rodillos y zapatas), la tornamesa y encima la TORRETA (caseta de motor
// con rejillas, contrapeso redondeado atrás, cabina a la izquierda con vidrios y operador, tanque a la derecha, escape,
// barandas, baliza y faros de trabajo), la PLUMA acodada, el BRAZO y el CUCHARÓN con dientes, movidos por tres cilindros
// hidráulicos (dos de pluma, uno de brazo, uno de cucharón) que se estiran de verdad entre sus pernos.
// En METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, al centro del tren de rodaje). Lo dibujan actor y
// flujo con ctx.flota. La carrocería toma el color de la instancia (`tinte`: una de `variantes`; la protagonista, el acento).
// ARTICULADO: `torreta` (gira sobre la tornamesa) → `pluma` → `brazo` → `cucharon` → `carga` (la tierra en el cucharón);
// `cilb`/`vb` (pluma), `cila`/`va` (brazo), `cilc`/`vc` (cucharón): camisa que apunta a su perno y vástago que sale;
// `cae0…` (terrones que caen al vaciar), `polvo0…` (el polvo al cortar y al caer la tierra), `monton` (lo cortado en el
// suelo, solo en `cortar`), `humo0…` (el escape) y `zapatas` (las zapatas de arriba corren si avanza).
// La cinemática: el cucharón sigue una trayectoria en metros (alcance y alto del corte) y la pluma y el brazo salen de una
// cinemática inversa de dos tramos (codo arriba). POSES: `quieta` (por defecto), `cortar` (ciclo de 9 s: raspa el frente,
// llena, levanta, gira 35° y vacía a un costado: el montón crece), `girar` (ciclo de 8 s: con el cucharón lleno la torreta
// va y vuelve 90°), `cargar` (ciclo de 12 s: corta, levanta, gira 90° y vacía en alto, en la tolva de un
// volteo). las tres giran a su izquierda; con `_der` (`cortar_der`, `girar_der`,
// `cargar_der`), a su derecha. pose_param: alcance y alto (m: dónde empieza el corte), periodo (s), fase (0–1).
// Todo es función pura de t (y de la velocidad que da quien la lleva). Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const fr = (x) => ((x % 1) + 1) % 1;
  const mix = (a, b, k) => a + (b - a) * k;
  const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  // una viga de sección h (en el plano) × w (en z) entre dos puntos del plano xy, a la altura z
  const VIGA = (T, a, b, h, w, z) => { const dx = b[0] - a[0], dy = b[1] - a[1];
    return new T.BoxGeometry(Math.hypot(dx, dy), h, w).rotateZ(Math.atan2(dy, dx)).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z); };
  const PERNO = (T, r, ancho, x, y, z, seg) => new T.CylinderGeometry(r, r, ancho, seg || 14).rotateX(Math.PI / 2).translate(x, y, z);
  // ── la geometría (metros; coordenadas del objeto en reposo)
  const YT = 1.1, ZB = 0.25;                          // la tornamesa (pivote de la torreta) y el plano de la pluma (a la derecha de la cabina)
  const F = [0.95, 1.75], K = [3.4, 4.0], P0 = [5.9, 4.0], T0 = [6.3, 1.1];     // pie de la pluma, codo, punta, punta del brazo
  const LB = Math.hypot(P0[0] - F[0], P0[1] - F[1]), LS = Math.hypot(T0[0] - P0[0], T0[1] - P0[1]);
  const A0 = Math.atan2(P0[1] - F[1], P0[0] - F[0]), S0 = Math.atan2(T0[1] - P0[1], T0[0] - P0[0]);
  const US = [(T0[0] - P0[0]) / LS, (T0[1] - P0[1]) / LS], NS = [-US[1], US[0]];  // a lo largo del brazo y su cara de adelante
  const SE = [P0[0] - 0.75 * US[0], P0[1] - 0.75 * US[1]];                        // la cola del brazo (arriba del perno)
  // los cilindros: [pie, perno de llegada en reposo, radio]
  const CB = { pie: [1.55, 1.35], fin: [2.55, 2.81], r: 0.13 };                 // pluma (dos, a ZB ± 0.42)
  const CA = { pie: [3.5, 4.45], fin: SE, r: 0.14 };                            // brazo, encima de la pluma
  const KB = [P0[0] + 0.35 * US[0] - 0.3 * NS[0], P0[1] + 0.35 * US[1] - 0.3 * NS[1]];
  const CC = { pie: KB, fin: [T0[0] + 0.35, T0[1] + 0.3], r: 0.11 };            // cucharón, por delante del brazo
  for (const c of [CB, CA, CC]) { c.L = Math.hypot(c.fin[0] - c.pie[0], c.fin[1] - c.pie[1]); c.lc = 0.56 * c.L; c.lv = 0.52 * c.L; }
  // el cucharón (relativo a su perno T0): una concha de radio R alrededor de CU, del perno a la cuchilla, y los dientes
  const CU = [0.1, -0.5], RC = 0.55, TH1 = 100 * Math.PI / 180, TH2 = 300 * Math.PI / 180, ANCHO = 1.1;
  const arco = (th) => [CU[0] + RC * Math.cos(th), CU[1] + RC * Math.sin(th)];
  const TG = [-Math.sin(TH2), Math.cos(TH2)], LAB = [arco(TH2)[0] + 0.32 * TG[0], arco(TH2)[1] + 0.32 * TG[1]];
  const DIENTE = [LAB[0] + 0.18 * TG[0], LAB[1] + 0.18 * TG[1]], BOCA = [0.35, -0.42];
  const EX = [-1.15, 2.62, 0.78];                    // la boca del escape
  const NC = 7, NP = 6, NH = 4;                      // terrones, bocanadas de polvo, de humo
  // cinemática inversa: la punta del brazo en (x, y) del plano de la torreta → giros de pluma y brazo (codo arriba)
  function ik(x, y) {
    const dx = x - F[0], dy = y - F[1], d = Math.max(Math.abs(LB - LS) + 0.05, Math.min(LB + LS - 0.05, Math.hypot(dx, dy)));
    const ph = Math.atan2(dy, dx), al = Math.acos(Math.max(-1, Math.min(1, (LB * LB + d * d - LS * LS) / (2 * LB * d))));
    const A = ph + al, P = [F[0] + LB * Math.cos(A), F[1] + LB * Math.sin(A)], Tr = [F[0] + d * Math.cos(ph), F[1] + d * Math.sin(ph)];
    const S = Math.atan2(Tr[1] - P[1], Tr[0] - P[0]);
    return { rb: A - A0, rs: S - S0, T: Tr };
  }
  const POSES = ["quieta", "cortar", "cortar_der", "girar", "girar_der", "cargar", "cargar_der"];
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  // el estado en t (puro): giro de la torreta g, punta T, giro del cucharón q (0 = reposo, + = recogido), tierra en el
  // cucharón, si cae tierra (w: 0–1 de la vaciada), dónde cae (D, piso) y cuánto montón; polvo del corte (kc)
  function estado(t, i, ctx, pose) {
    const P = pose && typeof pose === "object" ? pose : {};
    const pedida = String(P.nombre || P.pose || pose || ""), der = /_der$/.test(pedida), base = pedida.replace(/_der$/, "");
    const nom = ["quieta", "cortar", "girar", "cargar"].includes(base) ? base : "quieta";
    const h = ctx.hash;
    if (nom === "quieta") return { nom, g: 0, T: [5.6, 1.12], q: 0.15, c: 0, w: -1, kc: 0, m: 0 };
    const per = Math.max(4, num(P.periodo, nom === "cargar" ? 12 : nom === "cortar" ? 9 : 8));
    const fase = typeof P.fase === "number" ? P.fase : h(i, 7);
    const tt = t + fase * per, u = fr(tt / per), n = Math.floor(tt / per);
    const G = (nom === "cortar" ? 35 : 90) * Math.PI / 180 * (der ? -1 : 1);
    const ax = Math.max(4.6, Math.min(8.0, num(P.alcance, 6.8))), ay = 1.02 + Math.max(0, Math.min(3.5, num(P.alto, 0)));
    const Aq = [ax, ay], Bq = [ax - 2.0, 1.18], Cq = [5.0, 4.2];
    if (nom === "girar") {                            // con el cucharón lleno: va, espera y vuelve
      const k = u < 0.15 ? 0 : u < 0.5 ? s3((u - 0.15) / 0.35) : u < 0.65 ? 1 : 1 - s3((u - 0.65) / 0.35);
      return { nom, g: G * k, T: [Cq[0], Cq[1] + 0.08 * Math.sin(TAU * u)], q: 1.15, c: 1, w: -1, kc: 0, m: 0 };
    }
    const alto = nom === "cargar";
    const D = alto ? [5.4, 4.45] : [5.2, 2.35], piso = alto ? 2.45 : 0, E = alto ? [5.6, 3.7] : [5.4, 2.9];
    let g = 0, T = Aq, q = -0.5, c = 0, w = -1, kc = 0;
    if (u < 0.24) {                                   // raspa el frente hacia la máquina y se llena
      const k = u / 0.24, kp = s3(k / 0.85);
      T = [mix(Aq[0], Bq[0], kp), mix(Aq[1], Bq[1], kp) + 0.05 * Math.sin(Math.PI * kp)];
      q = mix(-0.5, 0.95, s3((k - 0.3) / 0.7)); c = s3((k - 0.15) / 0.8); kc = Math.sin(Math.PI * Math.min(1, k * 1.1));
    } else if (u < 0.34) {                            // levanta
      const k = s3((u - 0.24) / 0.1);
      T = [mix(Bq[0], Cq[0], k), mix(Bq[1], Cq[1], k)]; q = mix(0.95, 1.15, k); c = 1;
    } else if (u < 0.5) {                             // gira hacia donde vacía
      const k = s3((u - 0.34) / 0.16);
      g = G * k; T = [mix(Cq[0], D[0], k), mix(Cq[1], D[1], k)]; q = 1.15; c = 1;
    } else if (u < 0.62) {                            // vacía: abre el cucharón y la tierra cae
      g = G; T = D; q = mix(1.15, -1.3, s3((u - 0.5) / 0.08)); c = 1 - s3((u - 0.53) / 0.09);
    } else if (u < 0.82) {                            // vuelve
      const k = s3((u - 0.62) / 0.2);
      g = G * (1 - k); T = [mix(D[0], E[0], k), mix(D[1], E[1], k)]; q = mix(-1.3, -0.4, k);
    } else {                                          // baja al frente
      const k = s3((u - 0.82) / 0.18);
      T = [mix(E[0], Aq[0], k), mix(E[1], Aq[1], k)]; q = mix(-0.4, -0.5, k);
    }
    if (u >= 0.52 && u < 0.7) w = (u - 0.52) / 0.18;
    const m = alto ? 0 : 0.3 + 0.7 * Math.min(1, (n + s3((u - 0.53) / 0.15)) / 3);
    return { nom, g, T, q, c, w, kc, D, piso, m: Math.max(0.3, m), G };
  }
  // del plano de la torreta (x adelante, y arriba, z = ZB) al objeto, con la torreta girada g (+ = a su izquierda)
  const aObjeto = (x, y, g, z) => { const zz = z === undefined ? ZB : z; return [x * Math.cos(g) + zz * Math.sin(g), y, -x * Math.sin(g) + zz * Math.cos(g)]; };

  const grupos = {
    torreta: { pivote: [0, YT, 0] },
    pluma: { pivote: [F[0], F[1], ZB], padre: "torreta" },
    brazo: { pivote: [P0[0], P0[1], ZB], padre: "pluma" },
    cucharon: { pivote: [T0[0], T0[1], ZB], padre: "brazo" },
    carga: { pivote: [T0[0] + 0.22, T0[1] - 0.5, ZB], padre: "cucharon" },
    cilb: { pivote: [CB.pie[0], CB.pie[1], ZB], padre: "torreta" }, vb: { pivote: [CB.pie[0], CB.pie[1], ZB], padre: "cilb" },
    cila: { pivote: [CA.pie[0], CA.pie[1], ZB], padre: "pluma" }, va: { pivote: [CA.pie[0], CA.pie[1], ZB], padre: "cila" },
    cilc: { pivote: [CC.pie[0], CC.pie[1], ZB], padre: "brazo" }, vc: { pivote: [CC.pie[0], CC.pie[1], ZB], padre: "cilc" },
    monton: { pivote: [0, 0, 0] }, zapatas: { pivote: [0, 0, 0] },
  };
  for (let k = 0; k < NC; k++) grupos["cae" + k] = { pivote: [0, 0, 0] };
  for (let k = 0; k < NP; k++) grupos["polvo" + k] = { pivote: [0, 0, 0] };
  for (let k = 0; k < NH; k++) grupos["humo" + k] = { pivote: [EX[0], EX[1], EX[2]], padre: "torreta" };

  // un cilindro hidráulico: la camisa (de pie hacia +y) y el vástago que sale de ella; la pose los apunta y los estira
  function cilindro(T, pon, c, z, gc, gv, camisa, vastago, oscuro) {
    pon(new T.CylinderGeometry(c.r, c.r, c.lc, 14).translate(c.pie[0], c.pie[1] + c.lc / 2, z), camisa, gc);
    pon(new T.CylinderGeometry(c.r * 1.25, c.r * 1.25, 0.1, 14).translate(c.pie[0], c.pie[1] + c.lc - 0.05, z), oscuro, gc);
    pon(PERNO(T, c.r * 0.9, 0.3, c.pie[0], c.pie[1], z), oscuro, gc);
    const y0 = c.pie[1] + c.lc - 0.12;
    pon(new T.CylinderGeometry(c.r * 0.55, c.r * 0.55, c.lv, 12).translate(c.pie[0], y0 + c.lv / 2, z), vastago, gv);
    pon(PERNO(T, c.r * 0.8, 0.28, c.pie[0], y0 + c.lv, z), oscuro, gv);
  }
  // la pose de un cilindro: del pie a su perno de llegada (los dos en el marco de su padre)
  function poseCil(R, c, fin, gc, gv) {
    const dx = fin[0] - c.pie[0], dy = fin[1] - c.pie[1], L = Math.hypot(dx, dy);
    R[gc] = [0, 0, Math.atan2(-dx, dy)];
    R[gv] = [0, 0, 0, 0, L - (c.lc - 0.12 + c.lv), 0];
  }

  MAQ.OBJETOS.excavadora = {
    medidas: { largo_m: 9.6, ancho_m: 2.6, alto_m: 4.4 },
    cabecea: true,
    poses: POSES,
    grupos,
    // el amarillo de obra del estilo (el estado «medio») y dos tonos vecinos; nunca un color escrito
    variantes(ctx) {
      const { tonos, lin, COL } = ctx, am = tonos.medio.clone();
      return [am.clone().multiplyScalar(0.95), am.clone().lerp(lin(COL.luces), 0.35), am.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.92)];
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES, hash } = ctx, blanco = new T.Color(1, 1, 1), noche = !!ES.noche;
      const P = [];
      const pon = (geo, color, grupo, extra) => P.push(Object.assign({ geo, color }, grupo ? { grupo } : {}, extra || {}));
      const cuerpo = (geo, grupo, k) => P.push(Object.assign({ geo, color: blanco.clone().multiplyScalar(k || 1), tinte: true }, grupo ? { grupo } : {}));
      const oscuro = tonos.linea.clone().lerp(tonos.muro, 0.3), oruga = tonos.linea.clone().multiplyScalar(0.8);
      const metal = tonos.linea.clone().lerp(tonos.techo, 0.5), acero = tonos.linea.clone().lerp(tonos.muro, 0.55);
      const cromo = tonos.techo.clone().lerp(lin(COL.luces), 0.25), vidrio = tonos.linea.clone().lerp(tonos.techo, 0.3);
      const luz = lin(COL.luces), ambar = tonos.medio.clone().lerp(luz, 0.5);
      const tierra = tonos.arena.clone().lerp(tonos.calle, 0.35).multiplyScalar(noche ? 1.25 : 0.82);
      const tierraO = tierra.clone().multiplyScalar(0.78);
      // ── TREN DE RODAJE (fijo): las dos orugas (banda, ruedas guía y motriz, rodillos, bastidor), el carro y la tornamesa
      pon(B(T, 2.3, 0.5, 1.5, 0, 0.45, 0), oscuro);
      pon(new T.CylinderGeometry(1.0, 1.05, 0.16, 24).translate(0, 0.95, 0), metal);
      for (const s of [-1, 1]) {
        const zc = s * 1.0;
        pon(B(T, 3.7, 0.1, 0.6, 0, 0.8, zc), oruga);                                   // tramo de arriba
        pon(B(T, 3.7, 0.1, 0.6, 0, 0.0, zc), oruga);                                   // tramo de abajo
        for (const x of [-1.85, 1.85]) {
          pon(PERNO(T, 0.45, 0.6, x, 0.45, zc, 20), oruga);                            // la banda alrededor de las ruedas
          pon(PERNO(T, 0.3, 0.05, x, 0.45, zc + s * 0.31, 16), metal);                 // el cubo de la rueda
          pon(PERNO(T, 0.1, 0.07, x, 0.45, zc + s * 0.34, 10), oscuro);
        }
        pon(B(T, 3.3, 0.5, 0.52, 0, 0.17, zc), oscuro);                                // el bastidor entre los dos tramos
        pon(B(T, 3.0, 0.08, 0.04, 0, 0.62, zc + s * 0.27), metal);                     // su canto
        for (let k = 0; k < 7; k++) pon(PERNO(T, 0.11, 0.05, -1.29 + k * 0.43, 0.22, zc + s * 0.28, 12), metal);   // rodillos
        pon(PERNO(T, 0.32, 0.36, -1.85, 0.45, zc - s * 0.42, 16), oscuro);            // el motor de traslación (por dentro)
        // zapatas abajo (fijas) y garras a los costados de las ruedas
        for (let k = 0; k < 17; k++) pon(B(T, 0.07, 0.05, 0.62, -1.76 + k * 0.22, -0.02, zc), oruga.clone().multiplyScalar(0.85));
      }
      // las zapatas de arriba (grupo: corren hacia adelante si avanza)
      for (const s of [-1, 1]) for (let k = 0; k < 17; k++) pon(B(T, 0.07, 0.05, 0.62, -1.76 + k * 0.22, 0.88, s * 1.0), oruga.clone().multiplyScalar(0.7 + 0.2 * hash(k, 3)), "zapatas");
      // ── LA TORRETA (grupo): plataforma, caseta del motor, contrapeso, tanque, cabina, escape, barandas, luces
      const tr = "torreta";
      pon(B(T, 3.9, 0.16, 2.6, -0.55, 1.1, 0), oscuro, tr);
      cuerpo(B(T, 1.65, 1.0, 2.5, -1.25, 1.26, 0), tr);                                // la caseta del motor
      cuerpo(B(T, 1.7, 0.07, 2.4, -1.25, 2.26, 0), tr, 0.86);                         // su tapa
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) pon(B(T, 0.08, 0.55, 0.03, -1.85 + k * 0.17, 1.5, s * 1.255), oscuro, tr);   // rejillas
      cuerpo(B(T, 0.42, 1.02, 2.5, -2.28, 1.2, 0), tr, 0.8);                          // el contrapeso
      cuerpo(new T.CylinderGeometry(1.25, 1.25, 1.02, 24, 1, false, Math.PI, Math.PI).scale(0.34, 1, 1).translate(-2.49, 1.2 + 0.51, 0), tr, 0.8);
      pon(B(T, 0.06, 0.12, 2.2, -2.5, 1.3, 0), oscuro, tr);                             // su canto de abajo
      cuerpo(B(T, 1.8, 0.82, 0.72, 0.5, 1.26, 0.9), tr);                              // el tanque y la caja de herramientas
      pon(B(T, 0.04, 0.5, 0.5, 0.5, 1.4, 1.265), oscuro, tr);                         // la tapa de servicio
      // la cabina (a la izquierda, adelante): caja, techo, vidrios con su marco, el operador y los espejos
      cuerpo(B(T, 1.5, 1.72, 0.98, 0.7, 1.26, -0.78), tr);
      cuerpo(B(T, 1.6, 0.08, 1.06, 0.7, 2.98, -0.78), tr, 0.85);
      const vl = noche ? 0.4 : 0;
      pon(B(T, 0.03, 0.86, 0.84, 1.46, 2.02, -0.78), vidrio, tr, { luz: vl });         // parabrisas
      pon(B(T, 1.3, 0.84, 0.03, 0.72, 2.03, -1.275), vidrio, tr, { luz: vl });         // ventana izquierda
      pon(B(T, 0.6, 0.84, 0.03, 0.95, 2.03, -0.285), vidrio, tr, { luz: vl });         // ventana derecha
      pon(B(T, 0.06, 0.88, 0.06, 0.55, 2.01, -1.28), oscuro, tr);                      // el parante de la puerta
      pon(B(T, 0.32, 0.36, 0.32, 0.55, 1.9, -0.8), oscuro, tr);                        // el operador: tronco
      pon(new T.SphereGeometry(0.12, 12, 8).translate(0.58, 2.38, -0.8), oscuro, tr);   // y cabeza
      pon(B(T, 0.04, 0.04, 0.3, 1.3, 2.7, -1.38), metal, tr); pon(B(T, 0.05, 0.3, 0.14, 1.3, 2.45, -1.5), oscuro, tr);
      // el escape, la baliza y los faros de trabajo (de noche encendidos)
      pon(new T.CylinderGeometry(0.07, 0.08, 0.36, 12).translate(EX[0], 2.26, EX[2]), metal, tr);
      pon(new T.CylinderGeometry(0.09, 0.07, 0.06, 12).translate(EX[0], EX[1] - 0.04, EX[2]), oscuro, tr);
      pon(new T.CylinderGeometry(0.08, 0.1, 0.14, 12).translate(0.25, 3.06, -0.55), ambar, tr, { luz: noche ? 0.9 : 0.25 });
      for (const z of [-1.1, -0.48]) pon(B(T, 0.1, 0.12, 0.18, 1.42, 3.0, z), luz, tr, { luz: noche ? 1 : 0 });
      for (const z of [-0.95, 0.95]) pon(B(T, 0.06, 0.12, 0.2, -2.6, 1.8, z), tonos.mal, tr, { luz: noche ? 0.6 : 0 });
      // las barandas sobre el tanque
      for (const x of [-0.25, 0.4, 1.2]) pon(B(T, 0.04, 0.42, 0.04, x, 2.08, 1.2), metal, tr);
      pon(B(T, 1.5, 0.04, 0.04, 0.47, 2.48, 1.2), metal, tr);
      // las orejas del pie de la pluma y de los cilindros de pluma, en el frente de la torreta
      for (const s of [-1, 1]) pon(B(T, 0.7, 0.75, 0.1, 1.0, 1.24, ZB + s * 0.33), oscuro, tr);
      pon(B(T, 0.5, 0.3, 1.2, CB.pie[0] - 0.1, 1.2, ZB), oscuro, tr);
      // ── LA PLUMA (grupo): dos tramos acodados con su cajón, el perno del codo, mangueras y el faro de trabajo
      const pl = "pluma";
      cuerpo(VIGA(T, F, K, 0.66, 0.56, ZB), pl);
      cuerpo(VIGA(T, K, P0, 0.56, 0.5, ZB), pl);
      pon(PERNO(T, 0.34, 0.6, K[0], K[1], ZB, 18), blanco.clone().multiplyScalar(0.85), pl, { tinte: true });
      for (const s of [-1, 1]) {
        pon(VIGA(T, [F[0] + 0.3, F[1] + 0.15], [K[0] - 0.05, K[1] - 0.12], 0.06, 0.02, ZB + s * 0.29), oscuro, pl);   // refuerzo
        pon(VIGA(T, [K[0] + 0.2, K[1] - 0.12], [P0[0] - 0.25, P0[1] - 0.1], 0.06, 0.02, ZB + s * 0.26), oscuro, pl);
      }
      pon(VIGA(T, [F[0] + 0.2, F[1] + 0.42], [K[0] - 0.1, K[1] + 0.34], 0.06, 0.12, ZB), oscuro, pl);   // mangueras
      pon(VIGA(T, [K[0] + 0.1, K[1] + 0.3], [P0[0] - 0.2, P0[1] + 0.26], 0.06, 0.12, ZB), oscuro, pl);
      pon(PERNO(T, 0.24, 0.72, F[0], F[1], ZB), metal, pl);
      pon(PERNO(T, 0.22, 0.64, P0[0], P0[1], ZB), metal, pl);
      pon(B(T, 0.22, 0.3, 0.36, CA.pie[0], CA.pie[1] - 0.32, ZB), oscuro, pl);        // la oreja del cilindro del brazo
      pon(B(T, 0.24, 0.22, 0.2, CB.fin[0], CB.fin[1] - 0.06, ZB), oscuro, pl);
      pon(B(T, 0.12, 0.14, 0.2, K[0] - 0.4, K[1] + 0.38, ZB - 0.18), luz, pl, { luz: noche ? 1 : 0 });
      // ── EL BRAZO (grupo): la viga con su cola, las orejas y el perno de la punta
      const bz = "brazo";
      cuerpo(VIGA(T, SE, T0, 0.44, 0.4, ZB), bz);
      cuerpo(VIGA(T, [SE[0] - 0.05, SE[1]], [P0[0] - 0.12, P0[1] - 0.4], 0.5, 0.44, ZB), bz, 0.9);
      for (const s of [-1, 1]) pon(VIGA(T, [P0[0] + 0.1 * US[0], P0[1] + 0.1 * US[1]], [T0[0] - 0.3 * US[0], T0[1] - 0.3 * US[1]], 0.05, 0.02, ZB + s * 0.21), oscuro, bz);
      pon(PERNO(T, 0.14, 0.5, SE[0], SE[1], ZB), metal, bz);
      pon(B(T, 0.2, 0.28, 0.3, KB[0] - 0.04, KB[1] - 0.14, ZB), oscuro, bz);
      pon(PERNO(T, 0.17, 0.62, T0[0], T0[1], ZB), metal, bz);
      // ── EL CUCHARÓN (grupo): concha, caras, cuchilla y cinco dientes, orejas
      const cu = "cucharon", balde = acero, NA = 12;
      for (let k = 0; k < NA; k++) {
        const a = TH1 + (TH2 - TH1) * (k + 0.5) / NA, p = arco(a), l = RC * (TH2 - TH1) / NA * 1.08;
        pon(new T.BoxGeometry(l, 0.07, ANCHO).rotateZ(a + Math.PI / 2).translate(T0[0] + p[0], T0[1] + p[1], ZB), balde, cu);
      }
      const e2 = arco(TH2);
      pon(VIGA(T, e2, LAB, 0.07, ANCHO, 0).translate(T0[0], T0[1], ZB), balde.clone().multiplyScalar(0.9), cu);
      const forma = new T.Shape(), p1 = arco(TH1);
      forma.moveTo(p1[0], p1[1]);
      for (let k = 1; k <= 16; k++) { const p = arco(TH1 + (TH2 - TH1) * k / 16); forma.lineTo(p[0], p[1]); }
      forma.lineTo(LAB[0], LAB[1]); forma.lineTo(0.28, 0.05); forma.closePath();
      for (const s of [-1, 1]) pon(new T.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: false }).translate(T0[0], T0[1], ZB + s * (ANCHO / 2) - 0.025), balde.clone().multiplyScalar(0.85), cu);
      for (let k = 0; k < 5; k++) pon(new T.BoxGeometry(0.24, 0.06, 0.1).translate(0.08, 0, 0).rotateZ(Math.atan2(TG[1], TG[0])).translate(T0[0] + LAB[0], T0[1] + LAB[1], ZB - 0.44 + k * 0.22), metal, cu);
      for (const s of [-1, 1]) pon(B(T, 0.42, 0.32, 0.08, T0[0] + 0.12, T0[1] - 0.12, ZB + s * 0.26), balde, cu);
      pon(B(T, 0.2, 0.2, 0.3, CC.fin[0], CC.fin[1] - 0.1, ZB), oscuro, cu);
      // ── LA TIERRA en el cucharón (grupo «carga»: se llena al cortar y se vacía al volcar)
      const cx = T0[0] + 0.22, cy = T0[1] - 0.5;
      pon(new T.IcosahedronGeometry(0.42, 1).scale(1.0, 0.72, 1.22).translate(cx, cy, ZB), tierra, "carga");
      for (let k = 0; k < 7; k++) pon(new T.DodecahedronGeometry(0.1 + 0.06 * hash(k, 11), 0).rotateY(hash(k, 12) * 3).translate(cx - 0.1 + 0.35 * hash(k, 13), cy + 0.22 + 0.1 * hash(k, 14), ZB - 0.45 + 0.9 * hash(k, 15)), k % 3 ? tierra : tierraO, "carga");
      // ── LOS CILINDROS (camisa del color de la máquina, vástago claro)
      const camisa = blanco.clone().multiplyScalar(0.8);
      const cil = (c, z, gc, gv) => { const n0 = P.length; cilindro(T, pon, c, z, gc, gv, camisa, cromo, oscuro); P[n0].tinte = true; };
      cil(CB, ZB - 0.42, "cilb", "vb"); cil(CB, ZB + 0.42, "cilb", "vb");
      cil(CA, ZB, "cila", "va"); cil(CC, ZB, "cilc", "vc");
      // ── LO QUE CAE (terrones), EL POLVO y EL MONTÓN (grupos con su lugar en la pose)
      for (let k = 0; k < NC; k++) pon(new T.DodecahedronGeometry(0.16 + 0.1 * hash(k, 21), 0).scale(1, 0.8, 1.1), k % 2 ? tierra : tierraO, "cae" + k);
      const polvo = tierra.clone().lerp(lin(COL.costa), 0.45);
      for (let k = 0; k < NP; k++) pon(new T.IcosahedronGeometry(0.42, 1), polvo, "polvo" + k);
      pon(new T.SphereGeometry(1.0, 18, 8, 0, TAU, 0, Math.PI / 2).scale(1.5, 0.62, 1.3), tierra, "monton");
      for (let k = 0; k < 14; k++) {
        const an = hash(k, 31) * TAU, rr = 1.2 * Math.sqrt(hash(k, 32)), y = 0.6 * Math.max(0, 1 - (rr / 1.35) ** 2);
        pon(new T.DodecahedronGeometry(0.12 + 0.12 * hash(k, 33), 0).translate(Math.cos(an) * rr * 1.2, y, Math.sin(an) * rr), k % 3 ? tierraO : tierra, "monton");
      }
      // ── EL HUMO del escape
      const humo = noche ? tonos.muro.clone().lerp(luz, 0.25) : luz.clone().lerp(tonos.linea, 0.45);
      for (let k = 0; k < NH; k++) pon(new T.IcosahedronGeometry(0.15, 1).translate(EX[0], EX[1] + 0.06, EX[2]), humo, "humo" + k);
      return P;
    },
    // la pose en t (pura): giro de la torreta, pluma, brazo y cucharón por cinemática inversa, cilindros, tierra, polvo, humo
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash, vel = E.vel === undefined || E.vel === null ? 0 : E.vel;
      const S = estado(t, i, ctx, E.pose), ik0 = ik(S.T[0], S.T[1]), g = S.g;
      const rb = ik0.rb, rs = ik0.rs, rbr = rs - rb, rc = S.q - rs, Tr = ik0.T;
      const R = {
        torreta: [0, g, 0], pluma: [0, 0, rb], brazo: [0, 0, rbr], cucharon: [0, 0, rc],
        carga: [0, 0, 0, 0, 0, 0, Math.max(0, S.c)],
        zapatas: [0, 0, 0, fr(vel * t / 0.22) * 0.22, 0, 0],
      };
      // los cilindros: cada uno del pie a su perno, en el marco de su padre
      const fb = rot([CB.fin[0] - F[0], CB.fin[1] - F[1]], rb);
      poseCil(R, CB, [F[0] + fb[0], F[1] + fb[1]], "cilb", "vb");
      const fa = rot([CA.fin[0] - P0[0], CA.fin[1] - P0[1]], rbr);
      poseCil(R, CA, [P0[0] + fa[0], P0[1] + fa[1]], "cila", "va");
      const fc = rot([CC.fin[0] - T0[0], CC.fin[1] - T0[1]], rc);
      poseCil(R, CC, [T0[0] + fc[0], T0[1] + fc[1]], "cilc", "vc");
      // la boca y los dientes del cucharón, en el plano de la torreta
      const bo = rot(BOCA, S.q), di = rot(DIENTE, S.q);
      const boca = [Tr[0] + bo[0], Tr[1] + bo[1]], diente = [Tr[0] + di[0], Tr[1] + di[1]];
      // los terrones: de la boca al piso (la tolva del volteo o el suelo), en dos tandas
      for (let k = 0; k < NC; k++) {
        if (S.w < 0) { R["cae" + k] = [0, 0, 0, 0, 0, 0, 0]; continue; }
        const v = fr(S.w * 2.1 + k / NC + 0.13 * h(k, 41)), y = boca[1] - (boca[1] - S.piso - 0.15) * v * v;
        const p = aObjeto(boca[0] + 0.25 * (h(k, 42) - 0.5) + 0.2 * v, y, S.g, ZB + 0.8 * (h(k, 43) - 0.5));
        const vive = S.w < 0.85 ? 1 : (1 - S.w) / 0.15;
        R["cae" + k] = [3 * v + k, 2 * v, 0, p[0], p[1], p[2], (v < 0.92 ? 1 : (1 - v) / 0.08) * vive];
      }
      // el polvo: al raspar sale de los dientes; al caer la tierra, de donde cae
      const qp = S.kc > 0 ? { p: aObjeto(diente[0], 0.25, 0), k: S.kc } : S.w >= 0 ? { p: aObjeto(boca[0] + 0.2, S.piso + 0.3, S.g), k: Math.sin(Math.PI * S.w) * 0.85 } : null;
      for (let k = 0; k < NP; k++) {
        if (!qp) { R["polvo" + k] = [0, 0, 0, 0, 0, 0, 0]; continue; }
        const a = fr(t / 1.3 + k / NP + 0.2 * h(i, 51));
        R["polvo" + k] = [0, a * 2, 0, qp.p[0] - 0.6 * a + 0.5 * (h(k, 52) - 0.5), qp.p[1] + 0.9 * a, qp.p[2] + 1.2 * (h(k, 53) - 0.5) * a,
          qp.k * (0.35 + 1.15 * a) * (a < 0.6 ? 1 : (1 - a) / 0.4)];
      }
      // el montón de lo cortado (solo `cortar`), donde la torreta vacía
      if (S.nom === "cortar") { const p = aObjeto(S.D[0] + 0.35, 0, S.G); R.monton = [0, -S.G, 0, p[0], 0, p[2], S.m]; }
      else R.monton = [0, 0, 0, 0, 0, 0, 0];
      // el humo del escape: más denso mientras trabaja
      const trabajo = S.nom === "quieta" ? 0.55 : 1;
      for (let k = 0; k < NH; k++) {
        const u = fr(t / 2.2 + k / NH + h(i, 61));
        R["humo" + k] = [0, 0, 0, -0.25 * u, 1.3 * u, 0.15 * Math.sin(TAU * (u + k * 0.3)), trabajo * (0.35 + 1.1 * u) * (u < 0.6 ? 1 : (1 - u) / 0.4)];
      }
      return R;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
