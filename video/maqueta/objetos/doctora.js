// Objeto «doctora» (ficha: doctora.json): una médica, de bata blanca larga sobre blusa y pantalón, con estetoscopio y el pelo en cola. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.doctora = MAQ.FIGURA.crear({
    cuerpo: "mujer", pelo: { estilo: "cola", color: "castano_oscuro", cinta: "negro" },
    tintes: ["celeste", "rosa", "verde_claro", "lila"], tintes2: ["gris_oscuro", "azul_marino", "negro"],
    prendas: [{ tipo: "pantalon", color: "tinte2", bolsas: false }, { tipo: "camisa", color: "tinte", manga: "sin", largo: 0.93, cuello: "redondo" },
      { tipo: "camisa", color: "blanco", manga: "larga", largo: 0.62, holgura: 0.026, botones: true, color_botones: "gris", bolsa: true },
      { tipo: "estetoscopio" }, { tipo: "calzado", estilo: "zapatos", color: "negro" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
