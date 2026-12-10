// Objeto «medico» (ficha: medico.json): un médico, de bata blanca larga sobre camisa y pantalón, con estetoscopio al cuello. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.medico = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelo: { estilo: "corto", color: "castano_oscuro" },
    tintes: ["celeste", "blanco", "verde_claro"], tintes2: ["gris_oscuro", "azul_marino", "negro"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "camisa", color: "tinte", manga: "sin", largo: 0.93 },
      { tipo: "camisa", color: "blanco", manga: "larga", largo: 0.62, holgura: 0.026, botones: true, color_botones: "gris", bolsa: true },
      { tipo: "estetoscopio" }, { tipo: "lentes" }, { tipo: "calzado", estilo: "zapatos", color: "negro" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
