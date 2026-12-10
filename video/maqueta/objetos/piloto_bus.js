// Objeto «piloto_bus» (ficha: piloto_bus.json): un piloto de bus, de camisa de manga corta, pantalón de lona y gorra. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.piloto_bus = MAQ.FIGURA.crear({
    cuerpo: "robusto", pelo: { estilo: "rapado", color: "negro" }, alto_extra: 0.03,
    tintes: ["celeste", "blanco", "gris", "mostaza"], tintes2: ["mezclilla", "mezclilla_oscura", "gris_oscuro"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "cinturon", color: "cuero_oscuro" },
      { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.94, botones: true, bolsa: true }, { tipo: "gorra", color: "azul_marino" },
      { tipo: "calzado", estilo: "tenis", color: "gris" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
