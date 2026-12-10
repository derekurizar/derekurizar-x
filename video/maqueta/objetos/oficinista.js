// Objeto «oficinista» (ficha: oficinista.json): un oficinista, de camisa de manga larga, corbata, pantalón de vestir y lentes. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.oficinista = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelo: { estilo: "corto", color: "negro" },
    tintes: ["blanco", "celeste", "crudo", "lila_claro"], tintes2: ["gris_oscuro", "azul_marino", "negro", "cafe"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "cinturon", color: "negro" },
      { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.94, botones: true }, { tipo: "corbata", color: "rojo_oscuro" },
      { tipo: "lentes" }, { tipo: "calzado", estilo: "zapatos", color: "negro" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
