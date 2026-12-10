// Objeto «tortillera» (ficha: tortillera.json): una tortillera, de blusa de manga corta, falda larga, gabacha con peto y el pelo en dos trenzas. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.tortillera = MAQ.FIGURA.crear({
    cuerpo: "robusta", pelo: { estilo: "trenzas", color: "negro", cinta: "morado" }, sin: ["delantal"],
    tintes: ["amarillo", "rosa", "turquesa", "blanco", "lila"], tintes2: ["corinto", "azul_marino", "verde_oscuro", "cafe"],
    prendas: [{ tipo: "falda", color: "tinte2", largo: 0.24, vuelo: 0.05, pliegues: 10 },
      { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.9, cuello: "redondo", color_cuello: "blanco" },
      { tipo: "delantal", color: "rosa", color_cinta: "blanco", color_bolsa: "blanco", largo: 0.36, vuelo: 0.05,
        motivo: (C, TL) => TL.cuadros(C("blanco"), C("rosa"), C("fucsia"), 12, 0.06, 0.34) },
      { tipo: "calzado", estilo: "sandalias" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
