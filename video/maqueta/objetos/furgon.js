// Objeto «furgon» (ficha: furgon.json): un furgón o microbús de pasajeros de 5.4 × 2.0 m (el «bus» de una ruta corta, el
// que lleva gente a la frontera, el de una agencia), que se lee de cerca: trompa corta con el capó inclinado, parabrisas,
// hilera de ventanas con sus parales, puerta corrediza a la derecha (la junta y su riel), cuatro llantas con rin bajo sus
// guardafangos, defensas, espejos, faros y pilotos, parrilla del techo con algo de carga. Genérico: ninguna empresa, ruta
// ni librea (la carrocería toma el color de la instancia: `tinte`, una de `variantes`; el protagonista, en el acento). En
// METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, al centro). Lo dibujan las piezas que lo `usa`n
// (actor, flujo) con ctx.flota (m405: antes el bus de vallafrontera era una caja sola).
// ARTICULADO: `ejeD` y `ejeT` (las llantas giran con la marcha: recorrido / radio) y `caja` (la carrocería se mece apenas al
// rodar). POSES: `marcha` (por defecto) y `quieto` (≤ 0.3 m/s). De noche (`ES.noche`) la cabina, los faros y los pilotos se
// encienden (`luz`). Todo es función pura de t (y de la velocidad de quien lo lleva). Sin colores escritos.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const TAU = 2 * Math.PI;
  const L = 5.4, A = 2.0, R = 0.34;               // largo, ancho, radio de la llanta
  const XD = 1.75, XT = -1.65;                    // ejes delantero y trasero
  const XF = L / 2, XA = -L / 2;                  // frente y cola
  const Y0 = 0.42, YC = 1.22, YT = 2.28;          // piso, cintura (donde empiezan las ventanas) y techo

  MAQ.OBJETOS.furgon = {
    medidas: { largo_m: L, ancho_m: A, alto_m: 2.5 },
    cabecea: true,                       // sobre el relieve de una pieza se inclina con la pendiente (motor.js: flota)
    poses: ["marcha", "quieto"],
    grupos: { caja: { pivote: [0, 0.6, 0] }, ejeD: { pivote: [XD, R, 0] }, ejeT: { pivote: [XT, R, 0] } },
    faros: [[XF + 0.05, 0.78, -0.68], [XF + 0.05, 0.78, 0.68]], pilotos: [[XA - 0.05, 0.95, -0.82], [XA - 0.05, 0.95, 0.82]],
    variantes: (ctx) => ctx.tonos.vehiculos,
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1), noche = !!ES.noche, luces = lin(COL.luces);
      const vidrio = noche ? tonos.linea.clone().lerp(luces, 0.5) : tonos.linea.clone().lerp(tonos.secundario, 0.22).lerp(tonos.techo, 0.12);
      const vidrioF = noche ? tonos.linea.clone().lerp(luces, 0.28) : vidrio.clone().lerp(tonos.techo, 0.14);
      const marco = tonos.linea.clone().lerp(tonos.muro, 0.25), hueco = tonos.linea.clone().multiplyScalar(0.6);
      const llanta = tonos.linea.clone(), rin = tonos.muro.clone().lerp(tonos.techo, 0.35), defensa = tonos.linea.clone().lerp(tonos.muro, 0.45);
      const carga = tonos.arena ? tonos.arena.clone().lerp(tonos.linea, 0.2) : tonos.techo.clone();
      const P = [], pon = (geo, color, extra) => P.push(Object.assign({ geo, color }, extra || {}));
      const C = { grupo: "caja" }, Cl = (k) => ({ grupo: "caja", luz: k });

      // LLANTAS (giran con su eje): neumático, rin y cubo con cuatro tuercas que delatan el giro
      for (const [g, x] of [["ejeD", XD], ["ejeT", XT]]) for (const s of [-1, 1]) {
        const z = s * (A / 2 - 0.12);
        pon(new T.CylinderGeometry(R, R, 0.22, 18).rotateX(Math.PI / 2).translate(x, R, z), llanta, { grupo: g });
        pon(new T.CylinderGeometry(0.2, 0.2, 0.03, 16).rotateX(Math.PI / 2).translate(x, R, z + s * 0.11), rin, { grupo: g });
        for (let k = 0; k < 4; k++) { const a = TAU * k / 4;
          pon(B(T, 0.04, 0.04, 0.04, x + 0.11 * Math.cos(a), R + 0.11 * Math.sin(a) - 0.02, z + s * 0.13), hueco, { grupo: g }); }
      }
      pon(B(T, L - 0.9, 0.2, 1.3, 0, 0.3, 0), hueco);                                   // el bastidor (no se mece)

      // LA CARROCERÍA: el cuerpo bajo (hasta la cintura), el alto (los parales) un poco más angosto, y la TROMPA corta
      pon(B(T, L - 0.75, YC - Y0, A, -0.35, Y0, 0), blanco, { grupo: "caja", tinte: true });
      pon(B(T, L - 0.95, YT - YC, A - 0.06, -0.42, YC, 0), blanco, { grupo: "caja", tinte: true });
      pon(B(T, 0.75, 0.55, A - 0.04, XF - 0.37, Y0, 0), blanco, { grupo: "caja", tinte: true });   // la trompa (motor)
      // el capó inclinado y el parabrisas: dos placas que suben de la trompa al techo
      { const x0 = XF - 0.02, y0 = Y0 + 0.55, x1 = XF - 0.75, y1 = YC + 0.02, l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
        pon(new T.BoxGeometry(l, 0.05, A - 0.06).rotateZ(a).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), blanco, { grupo: "caja", tinte: true });
        const x2 = XF - 1.1, y2 = YT - 0.02, l2 = Math.hypot(x2 - x1, y2 - y1), a2 = Math.atan2(y2 - y1, x2 - x1);
        pon(new T.BoxGeometry(l2, 0.04, A - 0.2).rotateZ(a2).translate((x1 + x2) / 2 + 0.02, (y1 + y2) / 2 + 0.01, 0), vidrioF, Cl(noche ? 0.3 : 0));
        pon(new T.BoxGeometry(l2, 0.05, 0.08).rotateZ(a2).translate((x1 + x2) / 2 + 0.01, (y1 + y2) / 2, -(A / 2 - 0.06)), marco, C);
        pon(new T.BoxGeometry(l2, 0.05, 0.08).rotateZ(a2).translate((x1 + x2) / 2 + 0.01, (y1 + y2) / 2, A / 2 - 0.06), marco, C); }
      // la franja de la cintura (un tono neutro: se lee la línea del furgón, sin librea)
      for (const z of [-1, 1]) pon(B(T, L - 1.0, 0.06, 0.02, -0.4, YC - 0.08, z * (A / 2 + 0.01)), tonos.techo.clone().lerp(tonos.linea, 0.2), C);
      // guardafangos: el hueco oscuro sobre cada llanta, a los dos lados
      for (const x of [XD, XT]) for (const z of [-1, 1]) pon(B(T, 0.86, 0.42, 0.03, x, Y0 - 0.12, z * (A / 2 + 0.005)), hueco, C);

      // VENTANAS: hilera a los dos lados (la del chofer adelante a la izquierda) con sus parales; la cabina, a la derecha
      const yv0 = YC + 0.06, yv1 = YT - 0.16, luzV = noche ? 0.55 : 0;
      const hilera = (z, desde, hasta, n) => { const paso = (hasta - desde) / n;
        for (let k = 0; k < n; k++) { const x = desde + paso * (k + 0.5), l = paso - 0.14;
          pon(B(T, l + 0.06, yv1 - yv0 + 0.06, 0.02, x, yv0 - 0.03, z * (A / 2 - 0.02)), marco, C);
          pon(B(T, l, yv1 - yv0, 0.03, x, yv0, z * (A / 2 - 0.005)), vidrio, Cl(luzV)); } };
      hilera(-1, XA + 0.25, XF - 1.15, 4);
      hilera(1, XA + 0.25, XF - 2.35, 2);
      pon(B(T, 0.6, yv1 - yv0, 0.03, XF - 1.42, yv0, A / 2 - 0.005), vidrio, Cl(luzV * 0.8));          // la ventana de la cabina
      // la PUERTA CORREDIZA (derecha, entre la cabina y la segunda ventana): su ventana, la junta y el riel de arriba
      { const xp = XF - 2.05, lp = 1.05;
        pon(B(T, lp - 0.16, yv1 - yv0, 0.03, xp, yv0, A / 2 + 0.01), vidrio, Cl(luzV));
        for (const d of [-lp / 2, lp / 2]) pon(B(T, 0.03, YT - Y0 - 0.2, 0.02, xp + d, Y0 + 0.04, A / 2 + 0.015), marco, C);
        pon(B(T, lp + 0.5, 0.035, 0.03, xp - 0.25, yv0 - 0.06, A / 2 + 0.02), marco, C);
        pon(B(T, 0.12, 0.04, 0.03, xp - lp / 2 + 0.12, Y0 + 0.5, A / 2 + 0.03), marco, C); }       // la manija

      // EL FRENTE: parrilla, faros, direccionales, defensa y los espejos
      pon(B(T, 0.03, 0.22, 1.0, XF + 0.01, Y0 + 0.18, 0), hueco, C);
      for (let k = 0; k < 3; k++) pon(B(T, 0.03, 0.025, 0.96, XF + 0.025, Y0 + 0.22 + k * 0.06, 0), marco, C);
      for (const z of [-0.68, 0.68]) {
        pon(B(T, 0.05, 0.14, 0.3, XF + 0.01, Y0 + 0.28, z), luces, Cl(1));
        pon(B(T, 0.05, 0.07, 0.12, XF + 0.01, Y0 + 0.2, z * 1.22), tonos.medio, Cl(noche ? 0.7 : 0.2));
      }
      pon(B(T, 0.16, 0.18, A + 0.04, XF + 0.04, 0.26, 0), defensa, C);
      for (const z of [-1, 1]) {
        pon(B(T, 0.18, 0.04, 0.12, XF - 0.72, YC + 0.08, z * (A / 2 + 0.06)), marco, C);
        pon(B(T, 0.05, 0.2, 0.13, XF - 0.65, YC + 0.12, z * (A / 2 + 0.15)), marco, C);
      }

      // LA COLA: las dos hojas de la puerta trasera con su ventana, pilotos y defensa
      pon(B(T, 0.03, yv1 - yv0, A - 0.5, XA - 0.005, yv0, 0), vidrio, Cl(luzV * 0.6));
      pon(B(T, 0.03, YT - Y0 - 0.2, 0.03, XA - 0.02, Y0 + 0.04, 0), marco, C);
      for (const z of [-0.82, 0.82]) pon(B(T, 0.05, 0.36, 0.14, XA - 0.01, 0.8, z), tonos.mal, Cl(noche ? 0.9 : 0.5));
      pon(B(T, 0.14, 0.18, A + 0.04, XA - 0.04, 0.26, 0), defensa, C);

      // EL TECHO: la tapa, la parrilla de carga con sus barras y unos bultos amarrados (la ruta larga)
      pon(B(T, L - 1.1, 0.06, A - 0.1, -0.45, YT, 0), tonos.techo.clone().lerp(tonos.muro, noche ? 0.4 : 0.2), C);
      for (const z of [-0.8, 0.8]) pon(B(T, 3.0, 0.05, 0.05, -0.55, YT + 0.16, z), marco, C);
      for (let k = 0; k < 5; k++) pon(B(T, 0.05, 0.05, 1.65, -1.95 + 0.7 * k, YT + 0.16, 0), marco, C);
      for (const z of [-0.8, 0.8]) for (const x of [-1.95, 0.85]) pon(B(T, 0.05, 0.16, 0.05, x, YT + 0.04, z), marco, C);
      pon(B(T, 0.8, 0.32, 0.9, -0.9, YT + 0.21, -0.25), carga, C);
      pon(B(T, 0.6, 0.24, 0.6, -0.2, YT + 0.21, 0.35), carga.clone().multiplyScalar(0.85), C);
      return P;
    },
    // la pose en t (pura): las llantas giran según la velocidad y la caja se mece apenas al rodar
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash, vel = E.vel === undefined || E.vel === null ? null : Math.abs(E.vel);
      const nom = E.pose && typeof E.pose === "object" ? (E.pose.nombre || E.pose.pose) : E.pose;
      const quieto = nom === "quieto" || (!nom && vel !== null && vel <= 0.3);
      const v = quieto ? 0 : vel === null ? 8 : vel;
      const F = {};
      F.ejeD = [0, 0, -(v * t) / R - TAU * h(i, 51), 0, 0, 0];
      F.ejeT = [0, 0, -(v * t) / R - TAU * h(i, 52), 0, 0, 0];
      const m = quieto ? 0 : Math.min(1, v / 10), w = TAU * t / (1.3 + 0.3 * h(i, 53)) + TAU * h(i, 54);
      F.caja = [0.008 * m * Math.sin(w), 0, 0.005 * m * Math.sin(1.7 * w + 1), 0, 0.012 * m * Math.sin(2.3 * w), 0];
      return F;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
