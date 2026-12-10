// Objeto «enfermera» (ficha: enfermera.json): una enfermera, de filipina y pantalón de uniforme claros, zapatos blancos y el pelo recogido. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.enfermera = MAQ.FIGURA.crear({
    cuerpo: "mujer", pelo: { estilo: "mono", color: "negro" },
    tintes: ["celeste", "blanco", "turquesa", "lila_claro"], tintes2: ["celeste", "blanco", "turquesa", "lila_claro"],
    prendas: [{ tipo: "pantalon", color: "tinte", bolsas: false }, { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.8, cuello: "redondo", color_cuello: "blanco", bolsa: true },
      { tipo: "calzado", estilo: "tenis", color: "blanco" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
