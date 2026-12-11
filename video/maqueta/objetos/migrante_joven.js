// Objeto «migrante_joven» (ficha: migrante_joven.json): un hombre joven que viaja (la migración, la ruta, la frontera, el
// tren): gorra, camisa de manga larga (el color de la instancia), pantalón de lona, tenis y una MOCHILA GRANDE a la espalda
// con la colchoneta enrollada encima (un color por instancia: `tinte2`); en algunas instancias, una botella de agua en la
// mano derecha. Personaje de la biblioteca design/personajes/ (grupo ladino / mestizo, por papel: P1); su tono de piel es el
// de la instancia (P2). Genérico: sin marca ni rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo,
// vestuario y poses del kit figura (las de `persona`). La mochila se apaga cuando es el asiento (`sentado` con
// `sobre_mochila: 1`), al acostarse o con `carga: 0` (una multitud apretada). Pose: `botella` true | false fuerza la botella (sin él, ≈ la mitad la trae).
(function (MAQ) {
  const F = MAQ.FIGURA, MUN = F.MUNECA, HZ = F.HZ;
  MAQ.OBJETOS.migrante_joven = F.crear({
    cuerpo: "hombre", pelo: { estilo: "corto", color: "negro" }, alto_extra: 0.05,
    tintes: ["caqui", "gris", "azul", "verde_oscuro", "corinto", "celeste", "beige", "blanco"],
    tintes2: ["gris_oscuro", "negro", "verde_oscuro", "azul_marino", "cafe", "corinto", "mostaza"],
    grupos: { carga: { pivote: [-0.2, 1.2, 0], padre: "torso" }, botella: { pivote: [0, MUN - 0.05, HZ], padre: "antebrazo_d" } },
    prendas: [{ tipo: "pantalon", color: "mezclilla" }, { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.84, botones: true },
      { tipo: "gorra", color: "gris_oscuro" }, { tipo: "calzado", estilo: "tenis", color: "blanco", color2: "gris_oscuro" },
      { tipo: "mochila", tamano: "grande", grupo: "carga", colchoneta: "verde_oscuro" }],
    extra(ctx, pon, C, K) {
      const { T, Fm } = K;
      // la botella de agua: en la mano derecha, del lado de la palma; cuerpo, hombro y tapón
      pon(Fm.malla(T, [[MUN - 0.2, 0.031, 0.031, 0.058, HZ - 0.012], [MUN - 0.04, 0.031, 0.031, 0.058, HZ - 0.012], [MUN - 0.0, 0.016, 0.016, 0.058, HZ - 0.012]], { seg: 14, tapa0: true, tapa1: true, lineal: true }), "celeste", "botella");
      pon(Fm.malla(T, [[MUN, 0.017, 0.017, 0.058, HZ - 0.012], [MUN + 0.024, 0.017, 0.017, 0.058, HZ - 0.012]], { seg: 10, tapa1: true, lineal: true }), "azul", "botella");
      pon(Fm.malla(T, [[MUN - 0.15, 0.0325, 0.0325, 0.058, HZ - 0.012], [MUN - 0.08, 0.0325, 0.0325, 0.058, HZ - 0.012]], { seg: 14, lineal: true }), "blanco", "botella");
    },
    anima(G, t, i, ctx, est) {
      const { nom, O } = MAQ.GENTE.pose(est);
      if ((nom === "sentado" && O.sobre_mochila) || nom === "acostado" || O.carga === 0 || O.carga === false) G.carga[6] = 0;
      const bot = O.botella !== undefined ? !!O.botella : ctx.hash(i, 711) < 0.5;
      G.botella[6] = bot && ["de_pie", "caminar", "hablar", "sentado", "cuclillas"].indexOf(nom) >= 0 ? 1 : 0;
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
