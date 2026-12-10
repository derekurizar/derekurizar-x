// Objeto «universitario» (ficha: universitario.json): un joven, de sudadera de manga larga, pantalón de lona, tenis y mochila. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.universitario = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelo: { estilo: "corto", color: "castano_oscuro" }, siempre: ["mochila"],
    tintes: ["gris", "azul_marino", "rojo_oscuro", "verde_oscuro", "negro", "mostaza"], tintes2: ["mezclilla", "mezclilla_oscura", "negro"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.82, holgura: 0.022, cuello: "redondo" }, { tipo: "calzado", estilo: "tenis", color: "blanco" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
