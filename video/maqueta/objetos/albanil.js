// Objeto «albanil» (ficha: albanil.json): un albañil, de casco amarillo, chaleco reflectivo sobre la playera, pantalón de lona y botas. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
(function (MAQ) {
  MAQ.OBJETOS.albanil = MAQ.FIGURA.crear({
    cuerpo: "robusto", pelo: { estilo: "rapado", color: "negro" }, alto_extra: 0.08,
    tintes: ["gris", "blanco", "azul", "rojo_oscuro"], tintes2: ["mezclilla", "mezclilla_oscura", "caqui"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.84, cuello: "redondo" },
      { tipo: "chaleco", color: "naranja" }, { tipo: "casco", color: "amarillo" }, { tipo: "calzado", estilo: "botas", color: "cuero" }],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
