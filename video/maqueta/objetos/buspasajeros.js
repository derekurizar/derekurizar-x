// Objeto «buspasajeros» (ficha: buspasajeros.json): un bus de pasajeros de carretera de 11.6 × 2.5 m que se lee como bus
// también a tamaño de teléfono: hilera de ventanas con sus parales, parabrisas partido con su letrero de ruta (sin texto),
// puerta de pasajeros de vidrio adelante a la derecha, seis llantas a la vista con su guardafango y sus tuercas, defensas,
// espejos «de oreja», aire en el techo y ventana trasera. Genérico: ninguna línea, marca ni librea (la carrocería toma el
// color de la instancia: `tinte`, una de `variantes`; el protagonista, en el acento). En METROS (x adelante, y arriba, z a su
// derecha; el origen en el suelo, al centro). Lo dibujan las piezas que lo `usa`n (actor, flujo) con ctx.flota.
// ARTICULADO (grupos): `ejeD` y `ejeT` (las llantas: giran según la marcha, recorrido / radio) y `caja` (la carrocería se
// mece apenas sobre la suspensión al rodar). POSES: `marcha` (por defecto) y `quieto` (≤ 0.3 m/s: ruedas quietas, la caja
// en reposo). De noche (`ES.noche`) la cabina, el letrero, los faros y los pilotos se encienden (`luz`). Todo es función pura
// de t (y de la velocidad de quien lo lleva). Sin colores escritos: todo sale de ctx.tonos y ctx.COL.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const TAU = 2 * Math.PI;
  const L = 11.6, A = 2.5, R = 0.52;              // largo, ancho, radio de la llanta
  const XD = 3.55, XT = -2.75;                    // ejes delantero y trasero (el trasero, de llanta doble)
  const XF = L / 2, XA = -L / 2;                  // frente y cola
  const grupos = {
    caja: { pivote: [0, 0.75, 0] },
    ejeD: { pivote: [XD, R, 0] },
    ejeT: { pivote: [XT, R, 0] },
  };

  MAQ.OBJETOS.buspasajeros = {
    medidas: { largo_m: L, ancho_m: A, alto_m: 3.4 },
    cabecea: true,                       // sobre el relieve de una pieza se inclina con la pendiente (motor.js: flota)
    poses: ["marcha", "quieto"],
    grupos,
    faros: [[XF + 0.05, 0.95, -0.85], [XF + 0.05, 0.95, 0.85]], pilotos: [[XA - 0.05, 1.05, -1.0], [XA - 0.05, 1.05, 1.0]],
    variantes: (ctx) => ctx.tonos.vehiculos,
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1), noche = !!ES.noche;
      const luces = lin(COL.luces);
      // el vidrio: oscuro y frío de día (se distingue de la carrocería); de noche, la cabina encendida
      const vidrio = noche ? tonos.linea.clone().lerp(luces, 0.55) : tonos.linea.clone().lerp(tonos.secundario, 0.22).lerp(tonos.techo, 0.12);
      const vidrioF = noche ? tonos.linea.clone().lerp(luces, 0.3) : vidrio.clone().lerp(tonos.techo, 0.12);   // parabrisas
      const marco = tonos.linea.clone().lerp(tonos.muro, 0.25);
      const llanta = tonos.linea.clone(), rin = tonos.muro.clone().lerp(tonos.techo, 0.35), tuerca = tonos.linea.clone().lerp(tonos.muro, 0.5);
      const hueco = tonos.linea.clone().multiplyScalar(0.6);
      const defensa = tonos.linea.clone().lerp(tonos.muro, 0.45);
      const techo = noche ? tonos.techo.clone().lerp(tonos.muro, 0.4) : tonos.techo.clone().lerp(tonos.muro, 0.2);
      const franja = tonos.techo.clone().lerp(tonos.linea, 0.15);
      const P = [];
      const pon = (geo, color, extra) => P.push(Object.assign({ geo, color }, extra || {}));

      // LLANTAS (giran con su eje): el neumático, el rin con su cubo y cinco tuercas que delatan el giro
      const llantaEn = (g, x, z, ancho) => {
        const s = Math.sign(z);
        pon(new T.CylinderGeometry(R, R, ancho, 20).rotateX(Math.PI / 2).translate(x, R, z), llanta, { grupo: g });
        pon(new T.CylinderGeometry(0.31, 0.31, 0.03, 18).rotateX(Math.PI / 2).translate(x, R, z + s * ancho / 2), rin, { grupo: g });
        pon(new T.CylinderGeometry(0.11, 0.13, 0.06, 14).rotateX(Math.PI / 2).translate(x, R, z + s * (ancho / 2 + 0.03)), tuerca, { grupo: g });
        for (let k = 0; k < 5; k++) {
          const a = TAU * k / 5;
          pon(B(T, 0.05, 0.05, 0.05, x + 0.2 * Math.cos(a), R + 0.2 * Math.sin(a) - 0.025, z + s * (ancho / 2 + 0.03)), tuerca, { grupo: g });
        }
      };
      for (const z of [-1.1, 1.1]) llantaEn("ejeD", XD, z, 0.3);
      for (const z of [-1.1, 1.1]) llantaEn("ejeT", XT, z, 0.3);
      for (const z of [-0.78, 0.78]) pon(new T.CylinderGeometry(R, R, 0.28, 20).rotateX(Math.PI / 2).translate(XT, R, z), llanta, { grupo: "ejeT" });
      // ejes y bastidor (no se mecen)
      pon(new T.CylinderGeometry(0.07, 0.07, 2.0, 12).rotateX(Math.PI / 2).translate(XD, R, 0), hueco);
      pon(new T.CylinderGeometry(0.08, 0.08, 2.0, 12).rotateX(Math.PI / 2).translate(XT, R, 0), hueco);
      pon(B(T, L - 1.2, 0.3, 1.6, 0, 0.42, 0), hueco);

      // LA CARROCERÍA (se mece con la caja)
      const C = { grupo: "caja" };
      const Y0 = 0.72, YC = 1.95, YT = 3.12;            // piso, cintura y techo
      // zócalo oscuro bajo la carrocería, el cuerpo bajo (con las bodegas) y el cuerpo alto (los parales entre ventanas)
      pon(B(T, L - 0.2, 0.18, A - 0.06, 0, Y0 - 0.1, 0), defensa, C);
      pon(B(T, L, YC - Y0, A, 0, Y0, 0), blanco, { grupo: "caja", tinte: true });
      pon(B(T, L - 0.1, YT - YC, A - 0.06, -0.05, YC, 0), blanco, { grupo: "caja", tinte: true });
      // la franja de la cintura y la del zócalo (un tono claro neutro: se lee la línea del bus, sin librea)
      for (const z of [-1, 1]) {
        pon(B(T, L - 0.3, 0.12, 0.02, -0.05, YC - 0.06, z * (A / 2 + 0.01)), franja, C);
        pon(B(T, L - 0.3, 0.07, 0.02, -0.05, Y0 + 0.14, z * (A / 2 + 0.01)), franja.clone().lerp(tonos.linea, 0.3), C);
      }
      // guardafangos: el hueco oscuro sobre cada llanta y su ceja, a los dos lados
      for (const x of [XD, XT]) for (const z of [-1, 1]) {
        pon(B(T, 1.32, 0.62, 0.03, x, Y0 - 0.05, z * (A / 2 + 0.005)), hueco, C);
        pon(B(T, 1.46, 0.07, 0.05, x, Y0 + 0.56, z * (A / 2 + 0.02)), defensa, C);
      }
      // las puertas de las bodegas de equipaje (entre ejes): líneas de junta
      for (const z of [-1, 1]) for (let k = 0; k < 4; k++) {
        const x = -1.5 + k * 1.12;
        pon(B(T, 0.04, 0.82, 0.02, x, Y0 + 0.3, z * (A / 2 + 0.012)), marco, C);
      }
      for (const z of [-1, 1]) pon(B(T, 4.48, 0.04, 0.02, 0.18, Y0 + 1.1, z * (A / 2 + 0.012)), marco, C);

      // VENTANAS: hilera de paños con su marco; los parales son la carrocería que queda entre ellas
      const yv0 = YC + 0.12, yv1 = YT - 0.2, luzV = noche ? 0.55 : 0;
      const hilera = (z, desde, hasta, n) => {
        const paso = (hasta - desde) / n;
        for (let k = 0; k < n; k++) {
          const x = desde + paso * (k + 0.5), l = paso - 0.2;
          pon(B(T, l + 0.08, yv1 - yv0 + 0.08, 0.02, x, yv0 - 0.04, z * (A / 2 - 0.01)), marco, C);
          pon(B(T, l, yv1 - yv0, 0.03, x, yv0, z * (A / 2 + 0.005)), vidrio, { grupo: "caja", luz: luzV });
          // la corredera: una línea que parte cada paño
          pon(B(T, 0.035, yv1 - yv0, 0.035, x + l * 0.1, yv0, z * (A / 2 + 0.02)), marco, C);
        }
      };
      hilera(-1, XA + 0.85, XF - 0.35, 7);              // lado izquierdo (el del chofer), hasta el frente
      hilera(1, XA + 0.85, XF - 1.55, 6);               // lado derecho, hasta la puerta
      // la ventana del chofer abre más abajo (lado izquierdo, adelante)
      pon(B(T, 0.95, 0.45, 0.03, XF - 0.85, YC - 0.35, -(A / 2 + 0.005)), vidrio, { grupo: "caja", luz: luzV * 0.7 });

      // LA PUERTA de pasajeros: adelante a la derecha, de vidrio a casi toda la altura, en dos hojas con su marco y su escalón
      const xp = XF - 0.85, lp = 1.0;
      pon(B(T, lp + 0.12, YT - 0.3 - 0.36, 0.03, xp, 0.36, A / 2 + 0.008), marco, C);
      for (const d of [-0.25, 0.25]) {
        pon(B(T, lp / 2 - 0.08, 0.95, 0.03, xp + d, Y0 + 0.08, A / 2 + 0.02), vidrio, { grupo: "caja", luz: luzV * 0.8 });
        pon(B(T, lp / 2 - 0.08, 0.9, 0.03, xp + d, Y0 + 1.15, A / 2 + 0.02), vidrio, { grupo: "caja", luz: luzV * 0.8 });
      }
      pon(B(T, 0.04, YT - 0.3 - Y0, 0.04, xp, Y0, A / 2 + 0.035), marco, C);
      pon(B(T, lp, 0.1, 0.35, xp, 0.33, A / 2 - 0.1), defensa, C);                       // el escalón

      // EL FRENTE: parabrisas partido, letrero de ruta (sin texto), limpiadores, parrilla, faros y defensa
      pon(B(T, 0.04, 1.48, A - 0.14, XF + 0.005, 1.48, 0), marco, C);
      pon(B(T, 0.04, 1.36, A - 0.26, XF + 0.02, 1.54, 0), vidrioF, { grupo: "caja", luz: noche ? 0.35 : 0 });
      pon(B(T, 0.06, 1.36, 0.06, XF + 0.04, 1.54, 0), marco, C);                           // el paral del medio
      pon(B(T, 0.05, 0.24, A - 0.5, XF + 0.03, YT - 0.32, 0), noche ? luces.clone().lerp(tonos.medio, 0.3) : hueco,
        { grupo: "caja", luz: noche ? 0.9 : 0 });                                          // letrero de ruta, sin texto
      for (const z of [-0.55, 0.55]) pon(B(T, 0.03, 0.05, 0.85, XF + 0.06, 1.6, z).rotateX(z > 0 ? 0.5 : -0.5), hueco, C);  // limpiadores
      pon(B(T, 0.05, 0.42, 1.25, XF + 0.02, 0.95, 0), hueco, C);                            // parrilla
      for (let k = 0; k < 4; k++) pon(B(T, 0.04, 0.035, 1.2, XF + 0.05, 0.99 + k * 0.09, 0), marco, C);
      for (const z of [-0.85, 0.85]) {
        pon(B(T, 0.06, 0.2, 0.42, XF + 0.03, 0.88, z), luces, { grupo: "caja", luz: 1 });
        pon(B(T, 0.06, 0.1, 0.2, XF + 0.03, 1.12, z * 1.08), tonos.medio, { grupo: "caja", luz: noche ? 0.7 : 0.2 });  // direccionales
      }
      pon(B(T, 0.22, 0.26, A + 0.04, XF + 0.04, 0.42, 0), defensa, C);                     // defensa
      // espejos «de oreja»: el brazo que sale del techo hacia adelante y el espejo colgado
      for (const z of [-1, 1]) {
        pon(B(T, 0.55, 0.05, 0.05, XF + 0.2, YT - 0.45, z * (A / 2 + 0.05)), marco, C);
        pon(B(T, 0.08, 0.42, 0.22, XF + 0.46, YT - 0.85, z * (A / 2 + 0.08)), marco, C);
      }

      // LA COLA: ventana trasera, rejilla del motor, pilotos y defensa
      pon(B(T, 0.04, 0.8, A - 0.4, XA - 0.005, YC + 0.1, 0), vidrio, { grupo: "caja", luz: luzV * 0.6 });
      pon(B(T, 0.04, 0.6, A - 0.6, XA - 0.01, 0.95, 0), hueco, C);
      for (let k = 0; k < 5; k++) pon(B(T, 0.04, 0.04, A - 0.65, XA - 0.03, 1.0 + k * 0.11, 0), marco, C);
      for (const z of [-1.0, 1.0]) {
        pon(B(T, 0.06, 0.34, 0.24, XA - 0.02, 0.95, z), tonos.mal, { grupo: "caja", luz: noche ? 0.9 : 0.5 });
        pon(B(T, 0.06, 0.12, 0.24, XA - 0.02, 1.32, z), tonos.medio, { grupo: "caja", luz: noche ? 0.6 : 0.2 });
      }
      pon(B(T, 0.2, 0.26, A + 0.04, XA - 0.04, 0.42, 0), defensa, C);

      // EL TECHO: tapa con alero, el equipo de aire y dos escotillas
      pon(B(T, L - 0.1, 0.12, A - 0.02, -0.05, YT, 0), techo, C);
      pon(B(T, 2.4, 0.26, 1.5, -0.6, YT + 0.12, 0), techo.clone().lerp(tonos.muro, 0.3), C);
      for (let k = 0; k < 6; k++) pon(B(T, 0.05, 0.03, 1.4, -1.6 + k * 0.4, YT + 0.38, 0), marco, C);
      for (const x of [2.6, -3.8]) pon(B(T, 0.7, 0.08, 0.7, x, YT + 0.12, 0), techo.clone().multiplyScalar(0.85), C);
      return P;
    },
    // la pose en t (pura): las llantas giran según la velocidad y la caja se mece apenas al rodar
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash, vel = E.vel === undefined || E.vel === null ? null : Math.abs(E.vel);
      const nom = E.pose && typeof E.pose === "object" ? (E.pose.nombre || E.pose.pose) : E.pose;
      const quieto = nom === "quieto" || (!nom && vel !== null && vel <= 0.3);
      const v = quieto ? 0 : vel === null ? 8 : vel;
      const F = {};
      F.ejeD = [0, 0, -(v * t) / R - TAU * h(i, 41), 0, 0, 0];
      F.ejeT = [0, 0, -(v * t) / R - TAU * h(i, 42), 0, 0, 0];
      const m = quieto ? 0 : Math.min(1, v / 10);
      const w = TAU * t / (1.6 + 0.4 * h(i, 43)) + TAU * h(i, 44);
      F.caja = [0.006 * m * Math.sin(w), 0, 0.004 * m * Math.sin(1.7 * w + 1), 0, 0.012 * m * Math.sin(2.3 * w), 0];
      return F;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
