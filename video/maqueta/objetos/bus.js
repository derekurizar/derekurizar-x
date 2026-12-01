// Objeto «bus» (ficha: bus.json): un bus urbano de 12 × 2.5 m, con ventanas que de noche brillan. Low-poly con primitivas de three.js, en METROS
// (x adelante, y arriba, z a su derecha; el origen en el suelo, al centro). Lo dibujan las piezas que lo `usa`n (actor,
// flujo) con ctx.flota: las partes con `tinte` toman el color de la instancia (una de `variantes`, por semilla); `luz` = parte
// que brilla sola (faros, ventanas de noche). Sin colores escritos: todo sale de ctx.tonos y ctx.COL.
// OFICIO 2 (m601; solo con `maqueta.oficio` ≥ 2 —M.oficio—; con 1, la geometría exacta de antes): DOS CARROCERÍAS por
// instancia, deterministas: el bus URBANO (frente plano con parabrisas grande y su letrero, ventanas partidas por
// parales, la puerta) y la CAMIONETA extraurbana (la nariz del motor adelante, parabrisas inclinado, franja clara y la
// parrilla del techo con bultos). Comunes: llantas con su aro, faros, pilotos y parachoques. Las MISMAS medidas
// exteriores, origen y eje de avance; cada carrocería es un grupo (`formas`) y la pose deja a escala 0 la que no es.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const FORMAS = ["urbano", "camioneta"], PESO = [0.6, 0.4];
  const of2 = (ctx) => ((ctx.M && ctx.M.oficio) || 1) >= 2;
  const forma = (ctx, i) => { const u = ctx.hash(i, 601); let a = 0; for (let k = 0; k < PESO.length; k++) { a += PESO[k]; if (u < a) return k; } return 0; };
  function partes2(ctx) {
    const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1), luz = lin(COL.luces);
    const vidrio = tonos.linea.clone().lerp(lin(COL.mar || COL.costa), 0.3).lerp(luz, ES.noche ? 0.35 : 0.06), kv = ES.noche ? 0.5 : 0;
    const llanta = tonos.linea.clone().multiplyScalar(0.85), aro = tonos.secundario.clone().lerp(tonos.linea, 0.45), negro = tonos.linea.clone().lerp(tonos.muro, 0.3);
    const claro = blanco.clone().multiplyScalar(1.35);    // una franja más clara que la carrocería (el tinte por 1.35)
    const P = [
      { geo: B(T, 0.14, 0.3, 2.44, 5.93, 0.3, 0), color: negro }, { geo: B(T, 0.14, 0.3, 2.44, -5.93, 0.3, 0), color: negro },
      ...[-0.95, 0.95].map((z) => ({ geo: B(T, 0.05, 0.2, 0.4, 5.98, 0.66, z), color: luz, luz: 1 })),
      ...[-1.0, 1.0].map((z) => ({ geo: B(T, 0.05, 0.3, 0.28, -5.98, 0.8, z), color: tonos.mal, luz: 0.6 })),
    ];
    for (const x of [3.9, -3.6]) for (const s of [1, -1]) {
      P.push({ geo: new T.CylinderGeometry(0.5, 0.5, 0.3, 12).rotateX(Math.PI / 2).translate(x, 0.5, s * 1.09), color: llanta });
      P.push({ geo: new T.CylinderGeometry(0.28, 0.28, 0.015, 10).rotateX(Math.PI / 2).translate(x, 0.5, s * 1.245), color: aro });
    }
    const g = (grupo, q) => q.forEach((p) => { p.grupo = grupo; P.push(p); });
    // los parales entre ventanas: cajas del color de la carrocería que parten la banda de vidrio cada `paso` m
    const parales = (x0, x1, y, h, paso) => { const q = []; for (let x = x0 + paso; x < x1 - 0.3; x += paso) for (const s of [1, -1]) q.push({ geo: B(T, 0.14, h, 0.04, x, y, s * 1.255), color: blanco, tinte: true }); return q; };
    g("urbano", [
      { geo: B(T, 11.9, 2.5, 2.46, 0, 0.42, 0), color: blanco, tinte: true },
      { geo: B(T, 11.7, 0.1, 2.36, 0, 2.92, 0), color: blanco, tinte: true },
      { geo: B(T, 10.4, 0.95, 2.52, -0.4, 1.62, 0), color: vidrio, luz: kv },
      ...parales(-5.6, 4.8, 1.62, 0.95, 1.5),
      { geo: B(T, 0.06, 1.55, 2.3, 5.95, 1.1, 0), color: vidrio, luz: kv },
      { geo: B(T, 0.06, 0.24, 1.5, 5.96, 2.66, 0), color: luz, luz: 0.8 },                            // el letrero de la ruta
      { geo: B(T, 1.0, 1.95, 0.04, 4.6, 0.5, 1.25), color: vidrio.clone().multiplyScalar(0.8) },        // la puerta
      { geo: B(T, 11.9, 0.12, 2.5, 0, 0.42, 0), color: negro },
    ]);
    g("camioneta", [
      { geo: B(T, 1.5, 0.95, 2.2, 5.2, 0.55, 0), color: blanco, tinte: true },                         // la nariz del motor
      { geo: B(T, 0.08, 0.55, 1.4, 5.96, 0.75, 0), color: negro },                                     // la parrilla
      { geo: B(T, 10.3, 2.3, 2.46, -0.85, 0.5, 0), color: blanco, tinte: true },
      { geo: B(T, 10.3, 0.18, 2.48, -0.85, 1.25, 0), color: claro, tinte: true },                      // la franja clara
      { geo: B(T, 9.4, 0.8, 2.52, -1.15, 1.65, 0), color: vidrio, luz: kv },
      ...parales(-5.85, 3.5, 1.65, 0.8, 1.05),
      { geo: B(T, 0.06, 1.05, 2.3, 4.31, 1.55, 0), color: vidrio, luz: kv },                           // el parabrisas, sobre la nariz
      // la parrilla del techo y lo que lleva
      { geo: B(T, 6.6, 0.12, 0.06, -1.5, 2.8, 1.05), color: negro }, { geo: B(T, 6.6, 0.12, 0.06, -1.5, 2.8, -1.05), color: negro },
      { geo: B(T, 1.4, 0.24, 1.6, -0.6, 2.8, 0.1), color: tonos.arena.clone().lerp(tonos.linea, 0.2) },
      { geo: B(T, 0.9, 0.34, 0.9, -2.3, 2.8, -0.4), color: tonos.techo.clone().lerp(tonos.linea, 0.25) },
      { geo: B(T, 1.0, 0.2, 1.0, -3.6, 2.8, 0.3), color: lin(COL.tierra_alta || COL.costa).lerp(tonos.linea, 0.3) },
      { geo: B(T, 10.3, 0.12, 2.5, -0.85, 0.5, 0), color: negro },
    ]);
    return P;
  }
  MAQ.OBJETOS.bus = {
    medidas: { largo_m: 12.0, ancho_m: 2.5, alto_m: 3.2 },
    cabecea: true,                       // sobre el relieve de una pieza se inclina con la pendiente (motor.js: flota)
    faros: [[6.05, 0.75, -0.95], [6.05, 0.75, 0.95]], pilotos: [[-6.05, 0.9, -1.0], [-6.05, 0.9, 1.0]],
    variantes: (ctx) => ctx.tonos.vehiculos,
    // m601: las carrocerías de oficio 2 (grupos sin padre, en el marco del objeto); con oficio 1 ninguna parte las usa
    formas: FORMAS,
    grupos: { urbano: { pivote: [0, 0, 0] }, camioneta: { pivote: [0, 0, 0] } },
    forma,
    pose(t, i, ctx) { const k = forma(ctx, i), G = {}; FORMAS.forEach((f, j) => { if (j !== k) G[f] = [0, 0, 0, 0, 0, 0, 0]; }); return G; },
    partes(ctx) {
      if (of2(ctx)) return partes2(ctx);
      const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1), vidrio = tonos.linea.clone().lerp(lin(COL.luces), ES.noche ? 0.35 : 0.1);
      return [
        { geo: B(T, 12, 2.6, 2.5, 0, 0.35, 0), color: blanco, tinte: true },
        { geo: B(T, 11.0, 0.85, 2.54, 0.3, 1.65, 0), color: vidrio, luz: ES.noche ? 0.5 : 0 },
        { geo: B(T, 0.06, 1.2, 2.3, 6.0, 1.45, 0), color: vidrio },
        { geo: B(T, 0.08, 0.22, 0.4, 6.0, 0.62, -0.95), color: lin(COL.luces), luz: 1 },
        { geo: B(T, 0.08, 0.22, 0.4, 6.0, 0.62, 0.95), color: lin(COL.luces), luz: 1 },
        { geo: B(T, 0.06, 0.3, 0.3, -6.02, 0.8, -1.0), color: tonos.mal, luz: 0.6 },
        { geo: B(T, 0.06, 0.3, 0.3, -6.02, 0.8, 1.0), color: tonos.mal, luz: 0.6 },
      ];
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
