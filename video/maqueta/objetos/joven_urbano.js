// Objeto «joven_urbano» (ficha: joven_urbano.json): un joven, de playera, pantalón de lona, gorra y tenis. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.joven_urbano = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelo: { estilo: "rapado", color: "negro" }, alto_extra: 0.03,
    tintes: ["blanco", "negro", "rojo", "gris", "amarillo", "azul", "verde_claro"], tintes2: ["mezclilla", "mezclilla_oscura", "negro", "caqui"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.84, cuello: "redondo" },
      { tipo: "gorra", color: "negro" }, { tipo: "calzado", estilo: "tenis", color: "blanco" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
