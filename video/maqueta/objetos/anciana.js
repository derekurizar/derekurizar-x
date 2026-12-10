// Objeto «anciana» (ficha: anciana.json): una anciana, de blusa de manga larga, falda larga, rebozo sobre los hombros, el pelo cano en un moño y sandalias. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.anciana = MAQ.FIGURA.crear({
    cuerpo: "anciana", pelo: { estilo: "mono", color: "cano" },
    tintes: ["lila", "crudo", "celeste", "rosa", "gris"], tintes2: ["gris_oscuro", "corinto", "azul_marino", "cafe", "negro"],
    prendas: [{ tipo: "falda", color: "tinte2", largo: 0.2, vuelo: 0.04, pliegues: 8 },
      { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.9, cuello: "redondo" },
      { tipo: "rebozo", color: "gris_oscuro", chal: true, desde: 1.16 }, { tipo: "calzado", estilo: "sandalias" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
