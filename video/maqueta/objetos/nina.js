// Objeto «nina» (ficha: nina.json): una niña pequeña, de blusa, falda corta de vuelo, dos trenzas y sandalias. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.nina = MAQ.FIGURA.crear({
    cuerpo: "nina", pelo: { estilo: "trenzas", color: "negro", cinta: "rosa" },
    tintes: ["rosa", "amarillo", "celeste", "lila", "blanco", "turquesa"], tintes2: ["fucsia", "morado", "azul", "rojo", "verde"],
    prendas: [{ tipo: "falda", color: "tinte2", largo: 0.52, vuelo: 0.1, pliegues: 12 },
      { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.9, cuello: "redondo", color_cuello: "blanco" }, { tipo: "calzado", estilo: "sandalias" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
