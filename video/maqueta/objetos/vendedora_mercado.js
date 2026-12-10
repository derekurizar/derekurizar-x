// Objeto «vendedora_mercado» (ficha: vendedora_mercado.json): una vendedora de mercado, de blusa, falda a media pierna y gabacha de
// cuadros con peto y bolsa, sandalias, el pelo en una trenza y el canasto de venta en la cabeza. Personaje de la
// biblioteca design/personajes/ (grupo ladino / mestizo): se nombra por su papel y su tono de piel es el de la instancia.
// Genérica: ropa lisa, sin la vestimenta de ningún pueblo. La blusa lleva el tinte de la instancia y la falda el segundo.
(function (MAQ) {
  MAQ.OBJETOS.vendedora_mercado = MAQ.FIGURA.crear({
    cuerpo: "robusta",
    pelo: { estilo: "trenza", color: "negro", cinta: "rojo" },
    tintes: ["rosa", "lila", "celeste", "amarillo", "blanco", "turquesa"],
    tintes2: ["azul_marino", "corinto", "verde_oscuro", "gris_oscuro", "cafe"],
    alto_extra: 0.22, sin: ["delantal"],                   // su gabacha es la suya: la de la pose `atender` de persona no sale
    prendas: [
      { tipo: "falda", color: "tinte2", largo: 0.3, vuelo: 0.05, pliegues: 9 },
      { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.9, cuello: "redondo", color_cuello: "blanco" },
      { tipo: "delantal", color: "celeste", color_cinta: "blanco", color_bolsa: "blanco", largo: 0.4, vuelo: 0.05,
        motivo: (C, TL) => TL.cuadros(C("celeste"), C("blanco"), C("azul"), 10, 0.07, 0.3) },
      { tipo: "calzado", estilo: "sandalias" },
      { tipo: "canasto" },
    ],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
