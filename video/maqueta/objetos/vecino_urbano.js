// Objeto «vecino_urbano» (ficha: vecino_urbano.json): un hombre de ciudad o de pueblo, de camisa de botones y pantalón de lona, con
// zapatos. Personaje de la biblioteca design/personajes/ (grupo ladino / mestizo): se nombra por su papel, no por su
// origen, y su tono de piel es el de la instancia. El cuerpo, el vestuario y las poses salen del kit figura (las poses
// son las de `persona`). La camisa lleva el tinte de la instancia y el pantalón el segundo.
(function (MAQ) {
  MAQ.OBJETOS.vecino_urbano = MAQ.FIGURA.crear({
    cuerpo: "hombre",
    pelo: { estilo: "corto", color: "negro" },
    tintes: ["celeste", "blanco", "crudo", "gris", "verde_claro", "mostaza", "rojo_oscuro"],
    tintes2: ["mezclilla", "mezclilla_oscura", "gris_oscuro", "caqui", "negro"],
    prendas: [
      { tipo: "pantalon", color: "tinte2" },
      { tipo: "cinturon", color: "cuero_oscuro" },
      { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.94, botones: true, bolsa: true },
      { tipo: "calzado", estilo: "zapatos", color: "cuero_oscuro" },
    ],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
