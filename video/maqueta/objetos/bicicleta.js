// Objeto «bicicleta» (ficha: bicicleta.json): una bicicleta urbana genérica (1.75 m de largo, ruedas de 0.68 m), sin marca.
// En METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, entre las ruedas). La dibujan actor y flujo con
// ctx.flota; el cuadro toma el color de la instancia (`tinte`, una de `variantes`; la protagonista, en el acento).
// ARTICULADO: `rueda_t` y `rueda_d` (giran en su eje) y `biela` (las bielas con sus pedales y el plato, giran en el eje del
// pedalier). POSES: `rodar` (por defecto: las ruedas giran con lo recorrido) y `estacionada` (quieta, sobre su pata).
// Lo recorrido: `est.dist` (m) si quien la lleva lo da; si no, vel × t (con `vel` constante es lo mismo; si la velocidad
// cambia, el giro se adelanta o se atrasa un poco). Puro de t.
// PUBLICA `MAQ.BICI` (sus medidas y `partes(ctx, op)`), que usa la pose `pedalear` de `persona` para dibujar la bici como
// accesorio y poner los pies en los pedales: una sola geometría para las dos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const RR = 0.34, XT = -0.52, XD = 0.53, BB = [-0.02, 0.3], SILLIN = [-0.25, 0.84], MANUBRIO = [0.42, 1.0], BIELA = 0.17;
  const CABEZA_A = [0.37, 0.82], CABEZA_B = [0.4, 0.66], PEDAL_Z = 0.1, RELACION = 2.6;   // una vuelta de biela = 2.6 de rueda
  // un tubo de a a b ([x, y]) a la altura z, de radio r
  const tubo = (T, a, b, r, z = 0, seg = 8) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    return new T.CylinderGeometry(r, r, l, seg).rotateZ(Math.atan2(-dx, dy)).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
  };
  // la vuelta de rueda (rad, negativa: hacia adelante) y la de biela, a lo recorrido d (m)
  const giro = (d) => -d / RR;
  const recorrido = (t, est, porDefecto) => {
    const E = est || {};
    if (typeof E.dist === "number") return E.dist;
    const v = E.vel === null || E.vel === undefined ? porDefecto : Math.max(0, E.vel);
    return v * t;
  };

  MAQ.BICI = {
    RR, XT, XD, BB, SILLIN, MANUBRIO, BIELA, PEDAL_Z, RELACION, giro, recorrido,
    // los pivotes de sus grupos (con un prefijo: «bici_» en persona)
    grupos(pre = "") {
      return { [pre + "rueda_t"]: { pivote: [XT, RR, 0] }, [pre + "rueda_d"]: { pivote: [XD, RR, 0] }, [pre + "biela"]: { pivote: [BB[0], BB[1], 0] },
        ...(pre ? { [pre + "cuadro"]: { pivote: [0, 0, 0] } } : {}) };
    },
    // las partes: op = {pre, tinte (el cuadro toma el color de la instancia), cuadro (su color si no), pata (la pata de
    // estacionar)}; lo fijo va en el grupo `<pre>cuadro` si hay prefijo (para apagarlo), si no, sin grupo
    partes(ctx, op = {}) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, pre = op.pre || "", blanco = new T.Color(1, 1, 1), noche = ES && ES.modo === 1;
      const llanta = tonos.linea.clone().multiplyScalar(0.8), metal = tonos.linea.clone().lerp(tonos.muro, 0.55);
      const cromo = tonos.muro.clone().lerp(lin(COL.luz || COL.luces), 0.35), asiento = tonos.linea.clone().lerp(tonos.muro, 0.2);
      const cuadroC = op.tinte ? blanco : (op.cuadro || tonos.secundario.clone());
      const fijo = pre ? { grupo: pre + "cuadro" } : {}, ct = op.tinte ? { tinte: true } : {};
      const P = [], pon = (geo, color, extra) => P.push(Object.assign({ geo, color }, fijo, extra || {}));
      // EL CUADRO: tubo del asiento, superior, diagonal, vainas y tirantes (dos lados), dirección, horquilla
      const ejeT = [XT, RR], ejeD = [XD, RR], tope = [SILLIN[0] + 0.03, SILLIN[1] - 0.08];
      pon(tubo(T, BB, tope, 0.018), cuadroC, ct);
      pon(tubo(T, tope, CABEZA_A, 0.017), cuadroC, ct);
      pon(tubo(T, BB, CABEZA_B, 0.02), cuadroC, ct);
      pon(tubo(T, CABEZA_B, CABEZA_A, 0.024, 0, 10), cuadroC, ct);
      for (const z of [-0.05, 0.05]) {
        pon(tubo(T, BB, ejeT, 0.011, z), cuadroC, ct);
        pon(tubo(T, tope, ejeT, 0.01, z), cuadroC, ct);
        pon(tubo(T, CABEZA_B, ejeD, 0.012, z * 1.1), cuadroC, ct);
      }
      // el poste y el sillín; la potencia y el manubrio con sus puños; guardafangos; la pata (si se pide)
      pon(tubo(T, tope, [SILLIN[0], SILLIN[1] - 0.02], 0.012), cromo);
      pon(new T.BoxGeometry(0.26, 0.05, 0.14).translate(SILLIN[0] - 0.02, SILLIN[1], 0), asiento);
      pon(new T.BoxGeometry(0.08, 0.04, 0.17).translate(SILLIN[0] + 0.1, SILLIN[1] - 0.005, 0), asiento);
      pon(tubo(T, CABEZA_A, [MANUBRIO[0] - 0.02, MANUBRIO[1] - 0.02], 0.014), cromo);
      pon(new T.CylinderGeometry(0.012, 0.012, 0.56, 8).rotateX(Math.PI / 2).translate(MANUBRIO[0], MANUBRIO[1], 0), cromo);
      for (const z of [-0.24, 0.24]) pon(new T.CylinderGeometry(0.017, 0.017, 0.1, 8).rotateX(Math.PI / 2).translate(MANUBRIO[0], MANUBRIO[1], z), asiento);
      for (const [x, a0, a1] of [[XT, 0.15 * Math.PI, 0.85 * Math.PI], [XD, 0.1 * Math.PI, 0.6 * Math.PI]])
        pon(new T.TorusGeometry(RR + 0.03, 0.012, 4, 14, a1 - a0).rotateZ(a0).scale(1, 1, 3).translate(x, RR, 0), cuadroC.clone().multiplyScalar(op.tinte ? 0.9 : 0.85), ct);
      if (op.pata) P.push({ geo: tubo(T, [BB[0] - 0.12, BB[1] - 0.02], [BB[0] - 0.22, 0.0], 0.01, -0.07), color: metal, grupo: "pata" });   // solo estacionada
      // la luz de adelante y el reflector de atrás (de noche, encendidos)
      pon(new T.BoxGeometry(0.05, 0.05, 0.06).translate(MANUBRIO[0] + 0.05, MANUBRIO[1] - 0.06, 0), lin(COL.luces), { luz: noche ? 1 : 0.15 });
      pon(new T.BoxGeometry(0.02, 0.04, 0.05).translate(XT - 0.12, RR + 0.32, 0), tonos.mal.clone(), { luz: noche ? 0.6 : 0 });
      // LAS RUEDAS (grupos): llanta, rin, rayos y maza
      for (const [g, x] of [[pre + "rueda_t", XT], [pre + "rueda_d", XD]]) {
        P.push({ geo: new T.TorusGeometry(RR - 0.02, 0.022, 6, 28).translate(x, RR, 0), color: llanta, grupo: g });
        P.push({ geo: new T.TorusGeometry(RR - 0.05, 0.009, 4, 28).translate(x, RR, 0), color: cromo, grupo: g });
        for (let k = 0; k < 8; k++) P.push({ geo: new T.BoxGeometry(0.006, RR - 0.06, 0.006).translate(0, (RR - 0.06) / 2, 0).rotateZ(TAU * k / 8).translate(x, RR, 0), color: metal, grupo: g });
        P.push({ geo: new T.CylinderGeometry(0.025, 0.025, 0.12, 10).rotateX(Math.PI / 2).translate(x, RR, 0), color: metal, grupo: g });
      }
      // LA BIELA (grupo): el plato, las dos bielas opuestas y sus pedales (la derecha apunta a +x en reposo)
      const gb = { grupo: pre + "biela" };
      P.push(Object.assign({ geo: new T.TorusGeometry(0.1, 0.012, 4, 20).translate(BB[0], BB[1], 0.06), color: cromo }, gb));
      P.push(Object.assign({ geo: new T.CylinderGeometry(0.03, 0.03, 0.16, 10).rotateX(Math.PI / 2).translate(BB[0], BB[1], 0), color: metal }, gb));
      for (const s of [1, -1]) {
        const px = BB[0] + s * BIELA;
        P.push(Object.assign({ geo: new T.BoxGeometry(BIELA, 0.022, 0.014).translate(BB[0] + s * BIELA / 2, BB[1], s * 0.075), color: metal }, gb));
        P.push(Object.assign({ geo: new T.BoxGeometry(0.09, 0.02, 0.07).translate(px, BB[1], s * PEDAL_Z), color: asiento }, gb));
      }
      // la cadena: dos tramos del plato al piñón (fijos)
      for (const dy of [0.09, -0.09]) pon(tubo(T, [BB[0], BB[1] + dy], [XT, RR + dy * 0.4], 0.006, 0.06, 4), metal);
      return P;
    },
  };

  MAQ.OBJETOS.bicicleta = {
    medidas: { largo_m: 1.75, ancho_m: 0.6, alto_m: 1.05 },
    poses: ["rodar", "estacionada"],
    grupos: Object.assign(MAQ.BICI.grupos(""), { pata: { pivote: [BB[0] - 0.12, BB[1] - 0.02, -0.07] } }),
    variantes: (ctx) => ctx.tonos.vehiculos,
    partes(ctx) { return MAQ.BICI.partes(ctx, { tinte: true, pata: true }); },
    // las ruedas giran con lo recorrido; la biela, RELACION veces más despacio (rueda libre: estacionada, todo quieto)
    pose(t, i, ctx, est) {
      const E = est || {}, nom = E.pose && typeof E.pose === "object" ? (E.pose.nombre || E.pose.pose) : E.pose;
      const d = nom === "estacionada" ? 0 : recorrido(t, E, 0) + 3 * ctx.hash(i, 31);
      const a = giro(d);
      return { rueda_t: [0, 0, a], rueda_d: [0, 0, a], biela: [0, 0, a / RELACION], pata: [0, 0, 0, 0, 0, 0, nom === "estacionada" ? 1 : 0] };
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
