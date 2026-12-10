// Objeto «gallina» (ficha: gallina.json): una gallina de patio. Personaje de la biblioteca design/personajes/ (grupo
// animal), sobre el kit fauna (aves): tronco, cuello, cabeza con pico, cresta y barba, alas plegadas, cola levantada y
// patas de dos tramos. Genérica (sin raza afirmada), a escala; su color es el de la instancia. Poses: posado, caminar,
// comer (picotea) y volar (aletea).
(function (MAQ) {
  MAQ.OBJETOS.gallina = MAQ.FAUNA.ave({
    medidas: { largo_m: 0.52, ancho_m: 0.24, alto_m: 0.47 }, zancada: 0.16, aleteo: 0.3,
    tronco: [[-0.13, 0.26, 0.04, 0.05, 0.05], [-0.08, 0.25, 0.085, 0.09, 0.09], [0.0, 0.24, 0.1, 0.1, 0.105], [0.08, 0.25, 0.09, 0.095, 0.1], [0.13, 0.27, 0.055, 0.065, 0.07]],
    cuello: [[0.1, 0.29, 0.05], [0.13, 0.34, 0.04], [0.15, 0.38, 0.035]],
    cabeza: { r: 0.04, color: "tinte", pico: { largo: 0.036, alto: 0.022, ancho: 0.02, color: "mostaza" }, cresta: "rojo_vivo", barba: "rojo_vivo" },
    ala: { x: 0.03, y: 0.28, z: 0.085, largo: 0.17, cuerda: 0.16, flecha: 0.3 },
    cola: { x: -0.11, y: 0.28, largo: 0.14, ancho: 0.13, sube: 0.95, punta: 0.5 },
    pata: { x: 0.0, y: 0.165, z: 0.045, muslo: 0.07, tarso: 0.08, r: 0.008, color: "mostaza", muslo_color: "tinte" },
    tintes: ["cafe_claro", "blanco", "negro", "cafe", "mostaza", "gris"],
    plumaje() { return { liso: "tinte", ala_liso: "tinte", cola_liso: "tinte" }; },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
