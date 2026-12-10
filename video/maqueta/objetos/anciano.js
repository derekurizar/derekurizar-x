// Objeto «anciano» (ficha: anciano.json): un anciano, de sombrero, camisa de manga larga, chaleco de punto, pantalón de vestir y lentes, con el pelo cano. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.anciano = MAQ.FIGURA.crear({
    cuerpo: "anciano", pelo: { estilo: "corto", color: "cano" }, siempre: ["sombrero"], alto_extra: 0.09,
    tintes: ["crudo", "blanco", "celeste"], tintes2: ["cafe", "gris_oscuro", "caqui", "negro"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "cinturon", color: "cuero_oscuro" },
      { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.94, botones: true },
      { tipo: "chaleco", color: "cafe", bandas: false, largo: 0.93 },
      { tipo: "sombrero", ala: 0.2, copa: 0.1, alto: 0.105, color: "beige", cinta: "cafe", caida: 0.012 },
      { tipo: "lentes" }, { tipo: "calzado", estilo: "zapatos", color: "cuero_oscuro" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
