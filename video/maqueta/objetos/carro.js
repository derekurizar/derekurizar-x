// Objeto «carro» (ficha: carro.json): un carro (sedán) de 4.5 × 1.8 m, con faros y pilotos. Low-poly con primitivas de three.js, en METROS
// (x adelante, y arriba, z a su derecha; el origen en el suelo, al centro). Lo dibujan las piezas que lo `usa`n (actor,
// flujo) con ctx.flota: las partes con `tinte` toman el color de la instancia (una de `variantes`, por semilla); `luz` = parte
// que brilla sola (faros, ventanas de noche). Sin colores escritos: todo sale de ctx.tonos y ctx.COL.
// OFICIO 2 (m601; solo con `maqueta.oficio` ≥ 2 —M.oficio—; con 1, la geometría exacta de antes): TRES CARROCERÍAS por
// instancia, deterministas (ctx.hash de la instancia + la semilla de la flota): sedán (cofre, cabina de vidrio con el
// parabrisas inclinado, baúl), camioneta (cabina larga hasta atrás) y pickup (cabina corta y palangana abierta, oscura por
// dentro). Comunes a las tres: llantas con su aro claro, faros, pilotos y parachoques. Las MISMAS medidas exteriores, el
// mismo origen y el mismo eje de avance. Cada carrocería es un grupo (`formas`) y la pose deja a escala 0 las que no son.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  // m601: un prisma de lados inclinados (la cabina): abajo de x0 a x1 con ancho w0 en y0, arriba de xt0 a xt1 con ancho wt en y1
  const CUNA = (T, x0, x1, y0, w0, xt0, xt1, y1, wt) => {
    const g = new T.BoxGeometry(1, 1, 1), P = g.attributes.position;
    for (let k = 0; k < P.count; k++) {
      const v = P.getY(k) + 0.5, u = P.getX(k) + 0.5, a = x0 + (xt0 - x0) * v, b = x1 + (xt1 - x1) * v;
      P.setXYZ(k, a + (b - a) * u, y0 + (y1 - y0) * v, P.getZ(k) * (w0 + (wt - w0) * v));
    }
    return g;
  };
  const FORMAS = ["sedan", "camioneta", "pickup"], PESO = [0.5, 0.3, 0.2];
  const of2 = (ctx) => ((ctx.M && ctx.M.oficio) || 1) >= 2;
  const forma = (ctx, i) => { const u = ctx.hash(i, 601); let a = 0; for (let k = 0; k < PESO.length; k++) { a += PESO[k]; if (u < a) return k; } return 0; };
  function partes2(ctx) {
    const { THREE: T, tonos, lin, COL } = ctx, blanco = new T.Color(1, 1, 1), vidrio = tonos.linea.clone().lerp(lin(COL.mar || COL.costa), 0.3).lerp(tonos.techo, 0.12);
    const llanta = tonos.linea.clone().multiplyScalar(0.85), aro = tonos.secundario.clone().lerp(tonos.linea, 0.45);
    const negro = tonos.linea.clone().lerp(tonos.muro, 0.3), luz = lin(COL.luces);
    const P = [
      // parachoques, faros y pilotos (los puntos de noche siguen en `faros`/`pilotos`)
      { geo: B(T, 0.12, 0.18, 1.72, 2.19, 0.28, 0), color: negro }, { geo: B(T, 0.12, 0.18, 1.72, -2.19, 0.28, 0), color: negro },
      ...[-0.58, 0.58].map((z) => ({ geo: B(T, 0.05, 0.13, 0.34, 2.21, 0.6, z), color: luz, luz: 1 })),
      ...[-0.62, 0.62].map((z) => ({ geo: B(T, 0.05, 0.14, 0.26, -2.21, 0.68, z), color: tonos.mal, luz: 0.6 })),
    ];
    // las llantas (asoman 3 cm de la carrocería) con su aro claro por fuera: lo que dice «rueda» desde lejos
    for (const x of [1.4, -1.4]) for (const s of [1, -1]) {
      P.push({ geo: new T.CylinderGeometry(0.33, 0.33, 0.2, 12).rotateX(Math.PI / 2).translate(x, 0.33, s * 0.8), color: llanta });
      P.push({ geo: new T.CylinderGeometry(0.19, 0.19, 0.012, 10).rotateX(Math.PI / 2).translate(x, 0.33, s * 0.896), color: aro });
    }
    const g = (grupo, q) => q.map((p) => Object.assign(p, { grupo }));
    P.push(...g("sedan", [
      { geo: B(T, 4.4, 0.5, 1.74, 0, 0.34, 0), color: blanco, tinte: true },
      { geo: CUNA(T, -1.3, 1.0, 0.84, 1.64, -0.9, 0.2, 1.36, 1.34), color: vidrio },
      { geo: CUNA(T, -0.88, 0.18, 1.36, 1.34, -0.82, 0.12, 1.42, 1.28), color: blanco, tinte: true },
    ]));
    P.push(...g("camioneta", [
      { geo: B(T, 4.4, 0.62, 1.76, 0, 0.34, 0), color: blanco, tinte: true },
      { geo: CUNA(T, -2.12, 1.0, 0.96, 1.66, -2.06, 0.28, 1.42, 1.48), color: vidrio },
      { geo: B(T, 2.38, 0.06, 1.5, -0.89, 1.42, 0), color: blanco, tinte: true },
      { geo: B(T, 0.06, 0.4, 1.5, -2.09, 0.98, 0), color: blanco, tinte: true },
    ]));
    P.push(...g("pickup", [
      { geo: B(T, 4.4, 0.52, 1.76, 0, 0.34, 0), color: blanco, tinte: true },
      { geo: CUNA(T, -0.5, 1.0, 0.86, 1.66, -0.5, 0.3, 1.44, 1.42), color: vidrio },
      { geo: B(T, 0.82, 0.06, 1.42, -0.1, 1.44, 0), color: blanco, tinte: true },
      { geo: B(T, 0.06, 0.58, 1.62, -0.5, 0.86, 0), color: blanco, tinte: true },
      { geo: B(T, 1.66, 0.3, 0.08, -1.35, 0.86, 0.84), color: blanco, tinte: true },
      { geo: B(T, 1.66, 0.3, 0.08, -1.35, 0.86, -0.84), color: blanco, tinte: true },
      { geo: B(T, 0.08, 0.3, 1.76, -2.16, 0.86, 0), color: blanco, tinte: true },
      { geo: B(T, 1.6, 0.01, 1.58, -1.33, 0.86, 0), color: negro },
    ]));
    return P;
  }
  MAQ.OBJETOS.carro = {
    medidas: { largo_m: 4.5, ancho_m: 1.8, alto_m: 1.5 },
    cabecea: true,                       // sobre el relieve de una pieza se inclina con la pendiente (motor.js: flota)
    faros: [[2.3, 0.62, -0.6], [2.3, 0.62, 0.6]], pilotos: [[-2.3, 0.72, -0.62], [-2.3, 0.72, 0.62]],
    variantes: (ctx) => ctx.tonos.vehiculos,
    // m601: las carrocerías de oficio 2 (grupos sin padre, en el marco del objeto); con oficio 1 ninguna parte las usa
    formas: FORMAS,
    grupos: { sedan: { pivote: [0, 0, 0] }, camioneta: { pivote: [0, 0, 0] }, pickup: { pivote: [0, 0, 0] } },
    forma,
    pose(t, i, ctx) { const k = forma(ctx, i), G = {}; FORMAS.forEach((f, j) => { if (j !== k) G[f] = [0, 0, 0, 0, 0, 0, 0]; }); return G; },
    partes(ctx) {
      if (of2(ctx)) return partes2(ctx);
      const { THREE: T, tonos, lin, COL } = ctx, blanco = new T.Color(1, 1, 1), vidrio = tonos.linea.clone().lerp(tonos.techo, 0.25), rueda = tonos.linea.clone();
      return [
        { geo: B(T, 4.5, 0.72, 1.8, 0, 0.3, 0), color: blanco, tinte: true },
        { geo: B(T, 2.3, 0.5, 1.6, -0.3, 1.02, 0), color: vidrio },
        { geo: B(T, 2.0, 0.06, 1.5, -0.35, 1.52, 0), color: blanco, tinte: true },
        { geo: B(T, 0.08, 0.16, 0.34, 2.23, 0.56, -0.6), color: lin(COL.luces), luz: 1 },
        { geo: B(T, 0.08, 0.16, 0.34, 2.23, 0.56, 0.6), color: lin(COL.luces), luz: 1 },
        { geo: B(T, 0.06, 0.14, 0.34, -2.24, 0.66, -0.6), color: tonos.mal, luz: 0.6 },
        { geo: B(T, 0.06, 0.14, 0.34, -2.24, 0.66, 0.6), color: tonos.mal, luz: 0.6 },
        ...[[1.4, 0.86], [1.4, -0.86], [-1.4, 0.86], [-1.4, -0.86]].map(([x, z]) => ({ geo: new T.CylinderGeometry(0.33, 0.33, 0.24, 8).rotateX(Math.PI / 2).translate(x, 0.33, z), color: rueda })),
      ];
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
