// Objeto «campesino» (ficha: campesino.json): un campesino, de sombrero de palma, camisa de manga larga, pantalón de lona y botas de hule. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.campesino = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelo: { estilo: "corto", color: "negro" }, siempre: ["sombrero"], alto_extra: 0.09,
    tintes: ["crudo", "celeste", "caqui", "blanco", "verde_claro"], tintes2: ["mezclilla_oscura", "cafe", "gris_oscuro", "caqui"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "cinturon", color: "cuero" },
      { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.94, botones: true },
      { tipo: "sombrero", ala: 0.27, copa: 0.1, alto: 0.11, color: "palma", cinta: "cuero_oscuro", caida: 0.02 },
      { tipo: "morral", color: "yute", color_correa: "cuero" }, { tipo: "calzado", estilo: "botas", color: "hule" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
