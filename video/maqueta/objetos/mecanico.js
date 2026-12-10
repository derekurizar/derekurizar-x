// Objeto «mecanico» (ficha: mecanico.json): un mecánico, de overol de una pieza, gorra y botas de trabajo. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.mecanico = MAQ.FIGURA.crear({
    cuerpo: "robusto", pelo: { estilo: "rapado", color: "negro" }, alto_extra: 0.03,
    tintes: ["azul_marino", "gris_oscuro", "azul", "cafe"], tintes2: ["azul_marino"],
    prendas: [{ tipo: "pantalon", color: "tinte", bolsas: false }, { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.88, botones: true, color_botones: "gris", bolsa: true },
      { tipo: "cinturon", color: "negro" }, { tipo: "gorra", color: "gris_oscuro" }, { tipo: "calzado", estilo: "botas", color: "cuero_oscuro" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
