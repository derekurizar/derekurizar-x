// Objeto «pipa» (ficha: pipa.json): un camión cisterna genérico de un solo cuerpo (10 × 2.5 m, 3.15 m al barandal) con cabina
// de cofre, chasis de tres ejes (delantero sencillo y tándem trasero de llantas dobles) y un tanque cilíndrico largo de sección
// elíptica con sus tapas abombadas, anillos de refuerzo, domos con pasarela y barandal arriba, escalera atrás, la caja de
// válvulas y los tubos porta-manguera. Sin logo, sin marca, sin rótulo ni rombo de carga (la fuente no dice qué empresa ni
// qué carga: genérico). En METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, al centro). Lo dibujan actor
// y flujo con ctx.flota: la cabina toma el color de la instancia (`tinte`, una de `variantes`; el protagonista, en el acento) y
// el tanque el segundo (`tinte2`: tonos de metal, nunca el acento).
// ARTICULADO (grupos): `cabina` (cabina y cofre: se mece en la suspensión al rodar) · `tanque` (el tanque y lo que va encima:
// cabecea apenas con el líquido) · `e0`…`e2` (un eje con sus llantas, rines y tuercas: giran con lo recorrido) ·
// `humo0`…`humo4` (el escape: bocanadas). POSES: `rodar` (por defecto). Lo recorrido: `est.dist` (m) si quien lo lleva lo
// da; si no, vel × t. Todo es función pura de t. Sin colores escritos: todo de ctx.tonos / ctx.COL.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const TAU = 2 * Math.PI;
  const fr = (x) => ((x % 1) + 1) % 1;
  const RR = 0.5;                                           // radio de llanta
  const EJES = [[3.75, false], [-2.25, true], [-3.5, true]];
  // el tanque: de x0 a x1 (cilindro), tapas abombadas de PROF, centro en YC, semiejes RY (alto) y RZ (ancho)
  const X0 = -4.45, X1 = 1.55, PROF = 0.32, YC = 1.98, RY = 0.86, RZ = 1.17, XC = (X0 + X1) / 2, LT = X1 - X0;
  const TOP = YC + RY;
  const XE = 1.98, YE = 3.45, ZE = 0.98;                    // la boca del escape vertical
  const NH = 5, PH = 2.5;
  const RUEDA = (T, x, z, ancho) => new T.CylinderGeometry(RR, RR, ancho, 18).rotateX(Math.PI / 2).translate(x, RR, z);
  const DISCO = (T, r, x, z, gr) => new T.CylinderGeometry(r, r, gr, 14).rotateX(Math.PI / 2).translate(x, RR, z);
  // un tramo del tanque (cilindro elíptico a lo largo de x) de radio relativo k
  const CASCO = (T, k, l, x) => new T.CylinderGeometry(1, 1, l, 28, 1, true).rotateZ(Math.PI / 2).scale(1, RY * k, RZ * k).translate(x, YC, 0);
  // una tapa abombada hacia s (+1 adelante, −1 atrás)
  const TAPA = (T, x, s) => new T.SphereGeometry(1, 28, 8, 0, TAU, 0, Math.PI / 2).rotateZ(-s * Math.PI / 2).scale(PROF, RY, RZ).translate(x, YC, 0);
  // alto del tanque en z (su contorno visto de frente): para posar cosas sobre él
  const LOMO = (z) => YC + RY * Math.sqrt(Math.max(0, 1 - (z / RZ) * (z / RZ)));

  const grupos = {
    cabina: { pivote: [3.0, 1.05, 0] },
    tanque: { pivote: [XC, 1.1, 0] },
  };
  EJES.forEach(([x], k) => { grupos["e" + k] = { pivote: [x, RR, 0] }; });
  for (let k = 0; k < NH; k++) grupos["humo" + k] = { pivote: [XE, YE, ZE] };

  MAQ.OBJETOS.pipa = {
    medidas: { largo_m: 10.0, ancho_m: 2.5, alto_m: 3.2 },
    cabecea: true,                       // sobre el relieve de una pieza se inclina con la pendiente (motor.js: flota)
    poses: ["rodar"],
    faros: [[4.98, 0.92, -0.82], [4.98, 0.92, 0.82]], pilotos: [[-4.98, 0.78, -1.02], [-4.98, 0.78, 1.02]],
    grupos,
    variantes: (ctx) => ctx.tonos.vehiculos,
    // el tanque: metal (acero claro, aluminio, pintura gastada), nunca el acento
    variantes2(ctx) {
      const { tonos, ES, lin, COL } = ctx, noche = ES.modo === 1;
      const base = noche ? tonos.muro.clone().lerp(lin(COL.luces), 0.12) : tonos.muro.clone().lerp(lin(COL.luces), 0.3);
      return [base, base.clone().lerp(tonos.linea, 0.18), base.clone().lerp(tonos.muro, 0.3), base.clone().multiplyScalar(0.88), base.clone().lerp(tonos.secundario, 0.15)];
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1);
      const noche = ES.modo === 1;
      const vidrio = tonos.linea.clone().lerp(tonos.techo, 0.25), llanta = tonos.linea.clone().multiplyScalar(0.85);
      const metal = tonos.linea.clone().lerp(tonos.muro, 0.6), chasis = tonos.linea.clone().lerp(tonos.muro, 0.35);
      const rin = tonos.muro.clone().lerp(tonos.arena, 0.3), cromo = tonos.muro.clone().lerp(lin(COL.luces), 0.35);
      const luzC = lin(COL.luces), luzR = tonos.mal;
      const P = [];
      const pon = (geo, color, extra) => P.push(Object.assign({ geo, color }, extra || {}));

      // ── CHASIS (fijo): largueros, travesaños, defensa trasera con su protección, loderas, guardafangos y protecciones laterales
      for (const z of [-0.45, 0.45]) pon(B(T, 9.6, 0.26, 0.12, -0.1, 0.74, z), chasis);
      for (const x of [-4.4, -2.9, -1.2, 0.4, 1.9, 3.2, 4.4]) pon(B(T, 0.12, 0.16, 0.9, x, 0.8, 0), chasis);
      pon(B(T, 0.18, 0.18, 2.3, -4.88, 0.42, 0), chasis);                                 // la defensa trasera (antiempotramiento)
      for (const z of [-0.8, 0.8]) pon(B(T, 0.1, 0.42, 0.1, -4.82, 0.55, z), chasis);
      for (const z of [-0.98, 0.98]) pon(B(T, 0.04, 0.6, 0.5, -4.15, 0.18, z), llanta);    // las loderas
      for (const s of [-1, 1]) {
        pon(B(T, 2.7, 0.06, 0.4, -2.88, 1.08, s * 1.06), chasis);                          // el guardafango del tándem
        for (const x of [-4.15, -1.6]) pon(B(T, 0.06, 0.3, 0.4, x, 0.8, s * 1.06), chasis);
        for (const y of [0.55, 0.8]) pon(B(T, 2.6, 0.07, 0.05, 0.2, y, s * 1.12), metal);  // la protección lateral (dos barras)
        for (const x of [-1.05, 0.2, 1.45]) pon(B(T, 0.06, 0.4, 0.05, x, 0.5, s * 1.1), chasis);
      }
      // las cunas que cargan el tanque sobre el chasis
      for (const x of [X0 + 0.4, XC, X1 - 0.4]) pon(B(T, 0.22, 0.2, 1.4, x, 0.92, 0), chasis);
      // tanque de combustible y caja de baterías bajo la cabina
      pon(new T.CylinderGeometry(0.27, 0.27, 0.85, 14).rotateZ(Math.PI / 2).translate(2.45, 0.78, -0.9), cromo);
      pon(B(T, 0.6, 0.45, 0.42, 2.5, 0.58, 0.86), chasis);

      // ── RUEDAS (grupos e0…e2): llantas, rin con aro y seis tuercas (que se vea el giro), y la masa
      EJES.forEach(([x, dobles], k) => {
        const g = { grupo: "e" + k };
        const zs = dobles ? [-1.06, -0.74, 0.74, 1.06] : [-1.03, 1.03];
        for (const z of zs) pon(RUEDA(T, x, z, 0.3), llanta, g);
        for (const s of [-1, 1]) {
          const zf = s * (dobles ? 1.22 : 1.19);
          pon(DISCO(T, 0.29, x, zf, 0.03), rin, g);
          pon(DISCO(T, 0.1, x, zf + s * 0.02, 0.04), chasis, g);
          for (let b = 0; b < 6; b++) {
            const a = b * TAU / 6;
            pon(B(T, 0.06, 0.06, 0.03, x + 0.19 * Math.cos(a), RR + 0.19 * Math.sin(a) - 0.03, zf + s * 0.025), chasis, g);
          }
        }
        pon(new T.CylinderGeometry(0.07, 0.07, 1.7, 8).rotateX(Math.PI / 2).translate(x, RR, 0), chasis, g);
      });

      // ── LA CABINA (grupo, se mece): cabina, cofre, guardafangos, parrilla, defensa, vidrios, espejos, estribos, luces de techo
      const cab = { grupo: "cabina" }, ct = { grupo: "cabina", tinte: true };
      pon(B(T, 1.45, 1.95, 2.3, 2.85, 1.05, 0), blanco, ct);                                 // la cabina
      pon(B(T, 1.55, 0.07, 2.36, 2.85, 3.0, 0), blanco, ct);                                 // el techo
      pon(B(T, 0.9, 0.22, 2.0, 2.7, 3.07, 0), blanco, ct);                                   // el deflector
      pon(B(T, 1.35, 0.95, 1.85, 4.25, 1.05, 0), blanco, ct);                                // el cofre
      pon(new T.BoxGeometry(1.3, 0.14, 1.75).rotateZ(-0.08).translate(4.22, 2.04, 0), blanco, ct);
      for (const s of [-1, 1]) {
        // el guardafango delantero sobre la rueda y su ceja
        pon(B(T, 1.25, 0.1, 0.36, 3.85, 1.12, s * 1.06), blanco, ct);
        pon(new T.BoxGeometry(0.45, 0.08, 0.36).rotateZ(-0.6).translate(4.55, 0.98, s * 1.06), blanco, ct);
        pon(new T.BoxGeometry(0.45, 0.08, 0.36).rotateZ(0.6).translate(3.12, 0.98, s * 1.06), blanco, ct);
        pon(B(T, 0.7, 0.6, 0.03, 2.75, 2.2, s * 1.165), vidrio, { ...cab, luz: noche ? 0.25 : 0 });   // la ventana
        pon(B(T, 0.04, 0.22, 0.08, 2.35, 1.72, s * 1.175), metal, cab);                    // la manija
        pon(B(T, 0.5, 0.06, 0.4, 2.65, 0.6, s * 1.0), metal, cab);                          // el estribo
        pon(B(T, 0.04, 0.04, 0.32, 3.5, 2.5, s * 1.25), metal, cab);                        // el brazo del espejo
        pon(B(T, 0.06, 0.45, 0.14, 3.5, 2.28, s * 1.4), chasis, cab);                       // el espejo
      }
      pon(B(T, 0.04, 0.7, 2.05, 3.58, 2.2, 0), vidrio, { ...cab, luz: noche ? 0.25 : 0 });   // el parabrisas
      pon(B(T, 0.06, 0.1, 2.32, 3.58, 2.92, 0), chasis, cab);
      pon(B(T, 0.06, 0.82, 1.3, 4.94, 1.15, 0), chasis, cab);                                // la parrilla
      for (let k = 0; k < 5; k++) pon(B(T, 0.04, 0.05, 1.25, 4.98, 1.22 + k * 0.15, 0), metal, cab);
      pon(B(T, 0.22, 0.3, 2.4, 5.0, 0.68, 0), cromo, cab);                                   // la defensa
      for (const z of [-0.5, -0.25, 0, 0.25, 0.5]) pon(B(T, 0.08, 0.06, 0.1, 3.4, 3.1, z), luzC, { ...cab, luz: 0.8 });
      for (const z of [-0.82, 0.82]) pon(B(T, 0.05, 0.2, 0.34, 4.95, 0.9, z), luzC, { ...cab, luz: 1 });
      // el escape vertical detrás de la cabina, con su protector y su boca
      pon(new T.CylinderGeometry(0.075, 0.075, 2.45, 12).translate(XE, 1.0 + 1.22, ZE), metal);
      pon(new T.CylinderGeometry(0.11, 0.11, 0.8, 12).translate(XE, 2.15, ZE), cromo);
      pon(new T.CylinderGeometry(0.085, 0.075, 0.12, 12).translate(XE, YE - 0.04, ZE), chasis);

      // ── EL TANQUE (grupo): casco elíptico, tapas abombadas, anillos de refuerzo, domos, pasarela, barandal, escalera
      const tk = { grupo: "tanque" }, tv = { grupo: "tanque", tinte2: true };
      pon(CASCO(T, 1, LT, XC), blanco, tv);
      pon(TAPA(T, X1, 1), blanco, tv);
      pon(TAPA(T, X0, -1), blanco, tv);
      // los anillos (costillas) que abrazan el casco: un poco más oscuros que el tanque
      const nA = 5;
      for (let k = 0; k <= nA; k++) {
        const x = X0 + 0.06 + (LT - 0.12) * k / nA;
        pon(CASCO(T, 1.025, 0.1, x), metal, tk);
      }
      // la franja baja a lo largo (una moldura) y las luces de gálibo del costado (ámbar del estilo)
      for (const s of [-1, 1]) {
        pon(B(T, LT, 0.06, 0.05, XC, YC - 0.05, s * (RZ + 0.01)), metal, tk);
        for (const x of [X0 + 0.25, XC, X1 - 0.25]) pon(B(T, 0.12, 0.08, 0.04, x, 1.18, s * 1.05), luzC, { ...tk, luz: 0.7 });
      }
      // los domos (bocas de carga) arriba, con su tapa y su bisagra
      const DOMOS = [X0 + 0.9, XC, X1 - 0.9];
      for (const x of DOMOS) {
        pon(new T.CylinderGeometry(0.28, 0.3, 0.16, 16).translate(x, TOP - 0.04, 0), metal, tk);
        pon(new T.CylinderGeometry(0.31, 0.31, 0.05, 16).translate(x, TOP + 0.13, 0), cromo, tk);
        pon(B(T, 0.08, 0.06, 0.18, x - 0.3, TOP + 0.1, 0), chasis, tk);
      }
      // la pasarela a lo largo (rejilla: tablas y travesaños) a un lado de los domos y el barandal plegado
      pon(B(T, LT - 0.6, 0.04, 0.42, XC, TOP + 0.01, -0.5), chasis, tk);
      for (let k = 0; k <= 12; k++) pon(B(T, 0.05, 0.03, 0.42, X0 + 0.35 + (LT - 0.7) * k / 12, TOP + 0.05, -0.5), metal, tk);
      for (const z of [-0.76, 0.42]) {
        const yb = LOMO(Math.abs(z)) - 0.04;
        for (let k = 0; k <= 4; k++) pon(B(T, 0.05, TOP + 0.38 - yb, 0.05, X0 + 0.4 + (LT - 0.8) * k / 4, yb, z), metal, tk);
        pon(B(T, LT - 0.75, 0.05, 0.05, XC, TOP + 0.36, z), cromo, tk);
      }
      // la escalera trasera (dos rieles y peldaños) sobre la tapa de atrás
      const XL = X0 - PROF - 0.06;
      for (const z of [-0.22, 0.22]) pon(B(T, 0.05, TOP + 0.3 - 0.9, 0.05, XL, 0.9, z), metal, tk);
      for (let k = 0; k < 6; k++) pon(B(T, 0.05, 0.04, 0.44, XL, 1.1 + k * 0.3, 0), metal, tk);
      // la tubería de descarga atrás: el colector bajo el tanque, la válvula con su volante y la caja de válvulas
      pon(new T.CylinderGeometry(0.08, 0.08, 1.2, 12).rotateZ(Math.PI / 2).translate(X0 - 0.2, 1.0, 0.3), metal, tk);
      pon(new T.CylinderGeometry(0.13, 0.13, 0.2, 12).rotateZ(Math.PI / 2).translate(X0 - 0.72, 1.0, 0.3), chasis, tk);
      pon(new T.TorusGeometry(0.14, 0.025, 6, 14).rotateY(Math.PI / 2).translate(X0 - 0.86, 1.0, 0.3), cromo, tk);
      pon(B(T, 0.6, 0.45, 1.0, X0 + 0.05, 0.98, -0.65), chasis, tk);
      // los tubos porta-manguera a lo largo, bajo el casco, a cada lado, con sus tapas
      for (const s of [-1, 1]) {
        pon(new T.CylinderGeometry(0.09, 0.09, 3.6, 12).rotateZ(Math.PI / 2).translate(XC + 0.7, 1.24, s * 1.0), metal, tk);
        for (const x of [XC + 0.7 - 1.82, XC + 0.7 + 1.82]) pon(new T.CylinderGeometry(0.105, 0.105, 0.06, 12).rotateZ(Math.PI / 2).translate(x, 1.24, s * 1.0), chasis, tk);
      }
      // los pilotos (rojo «mal» del estilo) y la luz de reversa, en la defensa de atrás
      for (const z of [-1.02, 1.02]) pon(B(T, 0.06, 0.28, 0.28, -4.95, 0.66, z), luzR, { luz: 0.6 });
      for (const z of [-0.6, 0.6]) pon(B(T, 0.06, 0.12, 0.16, -4.95, 0.7, z), luzC, { luz: 0.3 });

      // ── EL HUMO del escape (grupos humo0…humo4), gris neutro
      const humo = noche ? tonos.muro.clone().lerp(luzC, 0.25) : luzC.clone().lerp(tonos.linea, 0.45);
      for (let k = 0; k < NH; k++) pon(new T.IcosahedronGeometry(0.16, 1).translate(XE, YE + 0.08, ZE), humo, { grupo: "humo" + k });
      return P;
    },
    // la pose en t (pura): ruedas que giran con lo recorrido, el mecido de la cabina, el cabeceo del tanque y el humo
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash;
      const vel = E.vel === undefined || E.vel === null ? 0 : Math.abs(E.vel);
      const d = typeof E.dist === "number" ? E.dist : vel * t;
      const kv = ctx.suave(0.3, 4, vel);
      const w = TAU * t / (1.0 + 0.3 * h(i, 71)) + h(i, 72) * TAU;
      const a = -d / RR + TAU * h(i, 73);
      const R = {
        cabina: [0.006 * Math.sin(w * 0.7) * kv, 0, 0.005 * Math.sin(w) * kv, 0, 0.018 * Math.sin(w * 1.3) * kv, 0],
        tanque: [0.004 * Math.sin(w * 0.8 + 1) * kv, 0, 0.003 * Math.sin(w * 0.6 + 2) * kv, 0, 0.008 * Math.sin(w * 1.1 + 1) * kv, 0],
      };
      EJES.forEach((_, k) => { R["e" + k] = [0, 0, a]; });
      for (let k = 0; k < NH; k++) {
        const u = fr(t / PH + k / NH + h(i, 91));
        R["humo" + k] = [0, 0, 0, -(0.25 + 2.2 * kv) * u, (1.4 - 0.8 * kv) * u, 0.2 * Math.sin(TAU * (u + k * 0.37)), (0.5 + 1.6 * u) * (u < 0.75 ? 1 : (1 - u) / 0.25)];
      }
      return R;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
