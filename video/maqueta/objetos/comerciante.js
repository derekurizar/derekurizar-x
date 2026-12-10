// Objeto «comerciante» (ficha: comerciante.json): una comerciante, de blusa, pantalón y delantal corto de cintura con bolsa, el pelo en cola. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.comerciante = MAQ.FIGURA.crear({
    cuerpo: "robusta", pelo: { estilo: "cola", color: "negro", cinta: "azul" }, sin: ["delantal"],
    tintes: ["turquesa", "rosa", "blanco", "amarillo", "lila"], tintes2: ["mezclilla_oscura", "negro", "gris_oscuro", "cafe"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.86, cuello: "redondo" },
      { tipo: "delantal", color: "azul_marino", color_cinta: "azul_marino", color_bolsa: "gris", largo: 0.62, vuelo: 0.0, peto: false, vuelito: false },
      { tipo: "calzado", estilo: "tenis", color: "gris" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
