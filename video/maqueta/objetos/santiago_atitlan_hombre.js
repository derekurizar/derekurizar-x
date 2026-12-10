// Objeto «santiago_atitlan_hombre» (ficha: santiago_atitlan_hombre.json): un hombre tz'utujil de Santiago Atitlán (Sololá)
// con su traje de DIARIO de hoy. Personaje de la biblioteca design/personajes/ (grupo pueblo). Lo que lleva sale de su
// traje verificado (design/personajes/trajes/santiago_atitlan_hombre.json): el pantalón corto y muy ancho, a la rodilla,
// blanco con una raya vertical oscura fina cada dos o tres centímetros, SIN bordado (como en la calle; la franja de
// pájaros bordados del tercio bajo es opcional y no se dibuja); la faja ancha que da vuelta a la cintura sobre el pantalón,
// anudada al frente, con las puntas colgando a medio muslo y su fleco; y la camisa de corte occidental metida en el
// pantalón, comercial y de cualquier color (el de la instancia). Sombrero de paja y zapatos comunes: son comerciales. No
// se dibuja lo de cofradía. Solo aparece cuando la voz o el lugar son Santiago Atitlán.
(function (MAQ) {
  MAQ.OBJETOS.santiago_atitlan_hombre = MAQ.FIGURA.crear({
    cuerpo: "hombre",
    pelo: { estilo: "corto", color: "negro" }, siempre: ["sombrero"], alto_extra: 0.09,
    tintes: ["celeste", "blanco", "rojo_oscuro", "crudo", "verde_claro", "gris"],
    prendas: [
      { tipo: "pantalon", color: "blanco", fondo: "blanco", largo: "corto", holgura: 0.034, seg: 80, sub: 2, bolsas: false, motivo: (C, TL) => TL.rayas([[9, C("blanco")], [1, C("corinto")]], 8) },
      { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.94, botones: true, bolsa: true },
      { tipo: "faja", ancho: 0.12, y: 0.9, holgura: 0.04, color: "azul_marino" },
      { tipo: "sombrero", ala: 0.2, copa: 0.1, alto: 0.11, color: "crudo", cinta: "negro", caida: 0.016 },
      { tipo: "calzado", estilo: "zapatos", color: "cuero_oscuro" },
    ],
    extra(ctx, pon, C, K) {   // la moña de la faja al frente y sus dos puntas colgando a medio muslo, con fleco
      const { T, Fm, cu } = K, x = cu.fondo + 0.062;
      pon(Fm.esfera(T, [0.03, 0.04, 0.05], [x, 0.96, 0], { seg: [8, 6] }), "azul_marino", "cuerpo");
      for (const sg of [1, -1]) { pon(Fm.caja(T, [0.012, 0.3, 0.07], [x + 0.004, 0.8, sg * 0.045], sg * 0.0), "azul_marino", "cuerpo");
        for (let k = 0; k < 5; k++) pon(Fm.caja(T, [0.006, 0.04, 0.006], [x + 0.004, 0.63, sg * 0.045 - 0.03 + 0.015 * k]), "azul_marino", "cuerpo", { k: 0.7 }); }
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
