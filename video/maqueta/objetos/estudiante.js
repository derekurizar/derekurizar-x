// Objeto «estudiante» (ficha: estudiante.json): una estudiante de primaria o básicos, de blusa blanca, falda azul plisada, calcetas y mochila. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.estudiante = MAQ.FIGURA.crear({
    cuerpo: "nina", estatura: 1.14, pelo: { estilo: "cola", color: "negro", cinta: "rojo" }, siempre: ["mochila"],
    tintes: ["blanco"], tintes2: ["azul_marino", "corinto", "verde_oscuro", "gris_oscuro"],
    prendas: [{ tipo: "falda", color: "tinte2", largo: 0.5, vuelo: 0.07, pliegues: 14 },
      { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.92, botones: true }, { tipo: "calzado", estilo: "zapatos", color: "negro" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
