// Objeto «ejecutiva» (ficha: ejecutiva.json): una ejecutiva, de saco sobre blusa, pantalón de vestir, zapatos bajos y el pelo recogido. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.ejecutiva = MAQ.FIGURA.crear({
    cuerpo: "mujer", pelo: { estilo: "mono", color: "castano_oscuro" },
    tintes: ["blanco", "celeste", "crudo", "rosa"], tintes2: ["azul_marino", "gris_oscuro", "negro", "corinto"],
    prendas: [{ tipo: "pantalon", color: "tinte2", bolsas: false }, { tipo: "camisa", color: "tinte", manga: "sin", largo: 0.93, cuello: "redondo" },
      { tipo: "camisa", color: "tinte2", manga: "larga", largo: 0.8, holgura: 0.024, botones: true, color_botones: "gris" }, { tipo: "calzado", estilo: "zapatos", color: "negro" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
