// Objeto «ejecutivo» (ficha: ejecutivo.json): un hombre de traje: saco y pantalón del mismo color, camisa clara, corbata y zapatos de vestir. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.ejecutivo = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelo: { estilo: "corto", color: "negro" },
    tintes: ["blanco", "celeste", "crudo"], tintes2: ["azul_marino", "gris_oscuro", "negro", "cafe"],
    prendas: [{ tipo: "pantalon", color: "tinte2", bolsas: false }, { tipo: "camisa", color: "tinte", manga: "sin", largo: 0.93, cuello: "camisa" }, { tipo: "corbata", color: "rojo_oscuro" },
      { tipo: "camisa", color: "tinte2", manga: "larga", largo: 0.78, holgura: 0.026, cuello: "ninguno", botones: true, color_botones: "gris" }, { tipo: "calzado", estilo: "zapatos", color: "negro" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
