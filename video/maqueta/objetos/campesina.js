// Objeto «campesina» (ficha: campesina.json): una campesina, de sombrero de palma, blusa de manga larga, falda larga con delantal de cintura y botas de hule. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.campesina = MAQ.FIGURA.crear({
    cuerpo: "mujer", pelo: { estilo: "trenza", color: "negro" }, siempre: ["sombrero"], alto_extra: 0.09, sin: ["delantal"],
    tintes: ["crudo", "celeste", "rosa", "amarillo", "blanco"], tintes2: ["cafe", "azul_marino", "verde_oscuro", "corinto", "gris_oscuro"],
    prendas: [{ tipo: "falda", color: "tinte2", largo: 0.22, vuelo: 0.06, pliegues: 9 }, { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.9, cuello: "redondo" },
      { tipo: "delantal", color: "crudo", color_cinta: "crudo", color_bolsa: "blanco", largo: 0.45, vuelo: 0.06, peto: false },
      { tipo: "sombrero", ala: 0.27, copa: 0.1, alto: 0.11, color: "palma", cinta: "cuero_oscuro", caida: 0.02 }, { tipo: "calzado", estilo: "botas", color: "hule" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
