// Objeto «maestra» (ficha: maestra.json): una maestra, de blusa de manga corta, falda a la rodilla, lentes y el pelo recogido en un moño. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.maestra = MAQ.FIGURA.crear({
    cuerpo: "mujer", pelo: { estilo: "mono", color: "castano_oscuro" },
    tintes: ["blanco", "rosa", "celeste", "lila", "amarillo"], tintes2: ["azul_marino", "gris_oscuro", "corinto", "negro"],
    prendas: [{ tipo: "falda", color: "tinte2", largo: 0.46, vuelo: 0.02 }, { tipo: "cinturon", color: "negro", y: 0.965 },
      { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.93, botones: true }, { tipo: "lentes" },
      { tipo: "calzado", estilo: "zapatos", color: "negro" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
