// Objeto «vecina_urbana» (ficha: vecina_urbana.json): una mujer de ciudad, de blusa de manga corta, pantalón de lona, el pelo largo suelto y bolso al hombro. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.vecina_urbana = MAQ.FIGURA.crear({
    cuerpo: "mujer", pelo: { estilo: "largo", color: "negro" },
    tintes: ["rosa", "blanco", "turquesa", "amarillo", "lila", "celeste", "rojo"], tintes2: ["mezclilla", "mezclilla_oscura", "negro", "gris_oscuro"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.86, cuello: "redondo" },
      { tipo: "morral", color: "cuero", color_correa: "cuero_oscuro", lado: 1 }, { tipo: "calzado", estilo: "tenis", color: "blanco" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
