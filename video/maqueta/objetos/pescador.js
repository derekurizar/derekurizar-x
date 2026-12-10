// Objeto «pescador» (ficha: pescador.json): un pescador, de sombrero de palma, camisa de manga corta abierta al cuello, pantalón corto y descalzo. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.pescador = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelo: { estilo: "corto", color: "negro" }, siempre: ["sombrero"], alto_extra: 0.09, pieles: ["canela", "morena", "tostada", "oscura"],
    tintes: ["crudo", "celeste", "blanco", "mostaza"], tintes2: ["caqui", "mezclilla", "gris_oscuro"],
    prendas: [{ tipo: "pantalon", color: "tinte2", largo: "corto" }, { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.82, botones: true },
      { tipo: "sombrero", ala: 0.25, copa: 0.1, alto: 0.1, color: "palma", caida: 0.02 }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
