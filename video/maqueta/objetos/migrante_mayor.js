// Objeto «migrante_mayor» (ficha: migrante_mayor.json): un hombre mayor que viaja (la migración, la ruta, la frontera, el
// tren): sombrero de ala, camisa de manga larga (el color de la instancia), pantalón de tela, cinturón, zapatos y un COSTAL
// AL HOMBRO derecho que sostiene con la mano por la boca. Personaje de la biblioteca design/personajes/ (grupo ladino /
// mestizo, por papel: P1); su tono de piel es el de la instancia (P2). Genérico: sin marca ni rótulo, sin la vestimenta de
// ningún pueblo, sin persona real. Cuerpo, vestuario y poses del kit figura (las de `persona`). El costal va al hombro de pie,
// caminando o hablando; en las demás poses (sentado, agarrado, acostado) queda en el suelo a su lado, salvo en `agarrado`,
// donde no sale. Pose: `costal: 0` lo quita.
(function (MAQ) {
  const F = MAQ.FIGURA;
  const LIBRES = ["de_pie", "caminar", "hablar"];
  MAQ.OBJETOS.migrante_mayor = F.crear({
    cuerpo: "anciano", pelo: { estilo: "corto", color: "entrecano" }, siempre: ["sombrero"], alto_extra: 0.08,
    tintes: ["crudo", "celeste", "caqui", "blanco", "gris", "beige", "cafe_claro"], tintes2: ["cafe", "gris_oscuro", "caqui", "negro", "mezclilla_oscura"],
    grupos: { costal_h: { pivote: [0, 1.4, 0.2], padre: "torso" }, costal_s: { pivote: [0, 0, 0] } },
    prendas: [{ tipo: "pantalon", color: "tinte2", bolsas: true }, { tipo: "cinturon", color: "cuero_oscuro" },
      { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.94, botones: true },
      { tipo: "sombrero", ala: 0.25, copa: 0.1, alto: 0.1, color: "paja", cinta: "negro", caida: 0.015 }, { tipo: "calzado", estilo: "zapatos", color: "cuero_oscuro" }],
    extra(ctx, pon, C, K) {
      const { T, Fm } = K, yu = "yute";
      // el COSTAL al hombro: el bulto lleno detrás del hombro y la boca amarrada que pasa por encima, hacia la mano
      pon(Fm.malla(T, [{ c: [-0.36, 1.24, 0.19], rz: 0.06, rx: 0.06 }, { c: [-0.27, 1.37, 0.19], rz: 0.14, rx: 0.12 }, { c: [-0.13, 1.51, 0.19], rz: 0.15, rx: 0.12 },
        { c: [-0.01, 1.565, 0.2], rz: 0.1, rx: 0.07 }, { c: [0.1, 1.5, 0.22], rz: 0.045, rx: 0.04 }, { c: [0.16, 1.41, 0.24], rz: 0.03, rx: 0.03 }], { seg: 14, tapa0: true, tapa1: true }), yu, "costal_h");
      pon(Fm.malla(T, [{ c: [0.105, 1.505, 0.222], rz: 0.05, rx: 0.045 }, { c: [0.12, 1.475, 0.227], rz: 0.05, rx: 0.045 }], { seg: 12, lineal: true }), "cuero", "costal_h");
      // el mismo costal en el suelo, a su lado (sentado)
      pon(Fm.malla(T, [[0, 0.17, [0.16, 0.16], 0.05, 0.48], [0.2, 0.19, [0.18, 0.18], 0.05, 0.48], [0.4, 0.14, [0.13, 0.13], 0.05, 0.48], [0.5, 0.05, [0.05, 0.05], 0.05, 0.48]], { seg: 14, tapa0: true, tapa1: true }), yu, "costal_s");
      pon(Fm.malla(T, [[0.45, 0.06, 0.06, 0.05, 0.48], [0.48, 0.06, 0.06, 0.05, 0.48]], { seg: 10, lineal: true }), "cuero", "costal_s");
    },
    anima(G, t, i, ctx, est) {
      const { nom, O } = MAQ.GENTE.pose(est), sin = O.costal === 0 || O.costal === false;
      const hombro = !sin && LIBRES.indexOf(nom) >= 0;
      G.costal_h[6] = hombro ? 1 : 0;
      G.costal_s[6] = !sin && (nom === "sentado" || nom === "cuclillas") ? 1 : 0;
      if (!hombro) return;
      // la mano derecha sube al hombro y sostiene la boca del costal; el torso se ladea un poco bajo el peso
      const r = 0.012 * Math.sin(2 * Math.PI * (t / 2.7 + ctx.hash(i, 731)));
      G.brazo_d[0] = -0.2; G.brazo_d[1] = 0; G.brazo_d[2] = 0.25 + r;
      G.antebrazo_d[0] = 0; G.antebrazo_d[1] = 0; G.antebrazo_d[2] = 2.3;
      G.torso[0] -= 0.04;
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
