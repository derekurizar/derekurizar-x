// Objeto «universitaria» (ficha: universitaria.json): una joven, de playera, pantalón de lona, tenis, mochila y el pelo largo suelto. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.universitaria = MAQ.FIGURA.crear({
    cuerpo: "mujer", pelo: { estilo: "largo", color: "castano_oscuro" }, siempre: ["mochila"],
    tintes: ["blanco", "negro", "rojo", "amarillo", "verde_claro", "lila", "gris"], tintes2: ["mezclilla", "mezclilla_oscura", "negro"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.84, cuello: "redondo" }, { tipo: "calzado", estilo: "tenis", color: "blanco" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
