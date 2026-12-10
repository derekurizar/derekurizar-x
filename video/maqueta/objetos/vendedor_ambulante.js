// Objeto «vendedor_ambulante» (ficha: vendedor_ambulante.json): un vendedor ambulante, de camisa de manga corta, pantalón de lona, gorra y morral cruzado. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.vendedor_ambulante = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelo: { estilo: "corto", color: "negro" }, alto_extra: 0.03,
    tintes: ["mostaza", "celeste", "blanco", "rojo_oscuro", "verde_claro"], tintes2: ["mezclilla", "caqui", "gris_oscuro", "mezclilla_oscura"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.84, botones: true },
      { tipo: "gorra", color: "rojo_oscuro" }, { tipo: "morral", color: "yute", color_correa: "cuero" }, { tipo: "calzado", estilo: "tenis", color: "gris" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
