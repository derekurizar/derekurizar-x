// Objeto «nino» (ficha: nino.json): un niño pequeño, de playera, pantalón corto y tenis. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.nino = MAQ.FIGURA.crear({
    cuerpo: "nino", pelo: { estilo: "corto", color: "negro" },
    tintes: ["rojo", "amarillo", "celeste", "verde_claro", "blanco", "naranja"], tintes2: ["mezclilla", "azul_marino", "caqui", "gris_oscuro"],
    prendas: [{ tipo: "pantalon", color: "tinte2", largo: "corto" },
      { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.84, cuello: "redondo" }, { tipo: "calzado", estilo: "tenis", color: "blanco" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
