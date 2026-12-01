// Objeto «moto» (ficha: moto.json): una moto con su piloto, de 2.1 m. Low-poly con primitivas de three.js, en METROS
// (x adelante, y arriba, z a su derecha; el origen en el suelo, al centro). Lo dibujan las piezas que lo `usa`n (actor,
// flujo) con ctx.flota: las partes con `tinte` toman el color de la instancia (una de `variantes`, por semilla); `luz` = parte
// que brilla sola (faros, ventanas de noche). Sin colores escritos: todo sale de ctx.tonos y ctx.COL.
// OFICIO 2 (m601; solo con `maqueta.oficio` ≥ 2 —M.oficio—; con 1, la geometría exacta de antes): una moto que se lee
// como moto (llantas con aro, horquilla inclinada, manubrio, tanque y asiento, motor y escape) con un PILOTO de verdad
// (piernas a los estribos, brazos al manubrio, casco con visor) y TRES FORMAS por instancia, deterministas: de calle, de
// reparto (la caja atrás) y con pasajero. Las MISMAS medidas exteriores, origen y eje de avance; cada forma es un grupo
// (`formas`) y la pose deja a escala 0 las que no son.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  // m601: un palo de sección g × g de a a b ([x, y, z] en metros): brazos, piernas, la horquilla
  const SEG = (T, a, b, g, g2) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
    return new T.BoxGeometry(l, g, g2 || g).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), d.normalize()))
      .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  const FORMAS = ["calle", "reparto", "pasajero"], PESO = [0.5, 0.3, 0.2];
  const of2 = (ctx) => ((ctx.M && ctx.M.oficio) || 1) >= 2;
  const forma = (ctx, i) => { const u = ctx.hash(i, 601); let a = 0; for (let k = 0; k < PESO.length; k++) { a += PESO[k]; if (u < a) return k; } return 0; };
  // una persona sentada en la moto: cadera en (hx, hy), los pies en los estribos, las manos en el manubrio (o en la cintura
  // de quien va adelante), el casco con su visor. `ropa`: el torso; `casco`: tinte (el color de la instancia) o un tono
  function jinete(T, hx, hy, mano, ropa, pierna, casco, visor, grupo) {
    const P = [], hom = [hx + 0.14, hy + 0.5];
    P.push({ geo: SEG(T, [hx, hy + 0.04, 0], [hom[0], hom[1], 0], 0.3, 0.36), color: ropa });
    P.push({ geo: new T.SphereGeometry(0.15, 10, 8).translate(hom[0] + 0.05, hom[1] + 0.2, 0), ...casco });
    P.push({ geo: new T.BoxGeometry(0.05, 0.1, 0.2).translate(hom[0] + 0.19, hom[1] + 0.19, 0), color: visor });
    for (const s of [1, -1]) {
      P.push({ geo: SEG(T, [hx, hy, s * 0.13], [hx + 0.36, hy - 0.08, s * 0.17], 0.13), color: pierna });
      P.push({ geo: SEG(T, [hx + 0.36, hy - 0.08, s * 0.17], [hx + 0.28, 0.32, s * 0.2], 0.11), color: pierna });
      P.push({ geo: SEG(T, [hom[0], hom[1] - 0.04, s * 0.19], [mano[0], mano[1], s * mano[2]], 0.09), color: ropa });
    }
    return grupo ? P.map((p) => Object.assign(p, { grupo })) : P;
  }
  function partes2(ctx) {
    const { THREE: T, tonos, lin, COL } = ctx, blanco = new T.Color(1, 1, 1), luz = lin(COL.luces);
    const llanta = tonos.linea.clone().multiplyScalar(0.85), aro = tonos.secundario.clone().lerp(tonos.linea, 0.45);
    const metal = tonos.linea.clone().lerp(tonos.muro, 0.45), oscuro = tonos.linea.clone().lerp(tonos.muro, 0.3);
    const ropa = tonos.linea.clone().lerp(tonos.muro, 0.5), pierna = tonos.linea.clone().lerp(tonos.muro, 0.25), visor = tonos.linea.clone().multiplyScalar(0.6);
    const P = [];
    // llantas con su aro a los dos lados
    for (const x of [0.72, -0.72]) {
      P.push({ geo: new T.CylinderGeometry(0.31, 0.31, 0.12, 12).rotateX(Math.PI / 2).translate(x, 0.31, 0), color: llanta });
      P.push({ geo: new T.CylinderGeometry(0.17, 0.17, 0.13, 10).rotateX(Math.PI / 2).translate(x, 0.31, 0), color: aro });
    }
    P.push(
      { geo: SEG(T, [0.72, 0.31, 0], [0.5, 1.0, 0], 0.07, 0.18), color: metal },                       // la horquilla
      { geo: SEG(T, [0.5, 1.02, -0.36], [0.5, 1.02, 0.36], 0.04), color: oscuro },                     // el manubrio
      { geo: B(T, 0.16, 0.16, 0.2, 0.56, 0.84, 0), color: blanco, tinte: true },                       // el carenado del faro
      { geo: B(T, 0.04, 0.1, 0.12, 0.65, 0.86, 0), color: luz, luz: 1 },
      { geo: SEG(T, [0.45, 0.62, 0], [0.05, 0.55, 0], 0.2, 0.3), color: blanco, tinte: true },          // el tanque
      { geo: B(T, 0.38, 0.3, 0.24, 0.08, 0.28, 0), color: oscuro },                                     // el motor
      { geo: SEG(T, [-0.72, 0.31, 0.12], [-0.05, 0.45, 0.12], 0.06), color: metal },                    // el basculante
      { geo: SEG(T, [0.0, 0.3, 0.2], [-0.75, 0.42, 0.2], 0.07), color: metal },                         // el escape
      { geo: B(T, 0.7, 0.09, 0.26, -0.33, 0.66, 0), color: oscuro },                                    // el asiento
      { geo: SEG(T, [-0.6, 0.62, 0], [-0.92, 0.7, 0], 0.08, 0.22), color: blanco, tinte: true },        // la colita y su piloto
      { geo: B(T, 0.04, 0.06, 0.12, -0.95, 0.66, 0), color: tonos.mal, luz: 0.6 },
    );
    const casco = { color: blanco, tinte: true };
    P.push(...jinete(T, -0.2, 0.74, [0.5, 1.02, 0.3], ropa, pierna, casco, visor, null));
    // reparto: la caja atrás, sobre su parrilla
    P.push({ geo: B(T, 0.44, 0.42, 0.44, -0.78, 0.76, 0), color: tonos.techo.clone().lerp(tonos.secundario, 0.5), grupo: "reparto" });
    P.push({ geo: B(T, 0.46, 0.04, 0.46, -0.78, 1.18, 0), color: oscuro, grupo: "reparto" });
    P.push({ geo: B(T, 0.5, 0.04, 0.3, -0.72, 0.72, 0), color: metal, grupo: "reparto" });
    // pasajero: otra persona atrás, las manos en la cintura del piloto, casco de otro tono
    const casco2 = { color: tonos.secundario.clone().lerp(tonos.muro, 0.3) };
    P.push(...jinete(T, -0.58, 0.74, [-0.18, 0.98, 0.2], ropa.clone().lerp(tonos.techo, 0.3), pierna, casco2, visor, "pasajero"));
    return P;
  }
  MAQ.OBJETOS.moto = {
    medidas: { largo_m: 2.1, ancho_m: 0.8, alto_m: 1.6 },
    cabecea: true,                       // sobre el relieve de una pieza se inclina con la pendiente (motor.js: flota)
    faros: [[1.05, 0.95, 0]], pilotos: [[-1.05, 0.85, 0]],
    variantes: (ctx) => ctx.tonos.vehiculos,
    // m601: las formas de oficio 2 (grupos sin padre, en el marco del objeto; «calle» no añade nada); con oficio 1 ninguna parte las usa
    formas: FORMAS,
    grupos: { reparto: { pivote: [0, 0, 0] }, pasajero: { pivote: [0, 0, 0] } },
    forma,
    pose(t, i, ctx) { const k = forma(ctx, i), G = {}; FORMAS.forEach((f, j) => { if (j !== k) G[f] = [0, 0, 0, 0, 0, 0, 0]; }); return G; },
    partes(ctx) {
      if (of2(ctx)) return partes2(ctx);
      const { THREE: T, tonos, lin, COL } = ctx, blanco = new T.Color(1, 1, 1), oscuro = tonos.linea.clone().lerp(tonos.muro, 0.4);
      return [
        { geo: B(T, 1.7, 0.45, 0.36, 0, 0.35, 0), color: blanco, tinte: true },
        { geo: new T.CylinderGeometry(0.32, 0.32, 0.12, 8).rotateX(Math.PI / 2).translate(0.75, 0.32, 0), color: oscuro },
        { geo: new T.CylinderGeometry(0.32, 0.32, 0.12, 8).rotateX(Math.PI / 2).translate(-0.75, 0.32, 0), color: oscuro },
        { geo: B(T, 0.45, 0.65, 0.42, -0.15, 0.8, 0), color: oscuro },
        { geo: new T.SphereGeometry(0.15, 8, 6).translate(-0.05, 1.6, 0), color: blanco, tinte: true },
        { geo: B(T, 0.08, 0.14, 0.18, 0.9, 0.85, 0), color: lin(COL.luces), luz: 1 },
      ];
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
