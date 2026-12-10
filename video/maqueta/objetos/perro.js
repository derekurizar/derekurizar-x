// Objeto «perro» (ficha: perro.json): un perro mediano, sin raza: orejas en punta, hocico largo y la cola hacia arriba. Personaje de la biblioteca design/personajes/ (grupo animal),
// sobre el kit fauna: tronco, cuello, cabeza, cuatro patas de dos tramos y cola. Genérico (un animal doméstico común, sin
// raza afirmada); proporciones a escala. Poses: quieto, caminar, trotar, comer y echado.
(function (MAQ) {
  MAQ.OBJETOS.perro = MAQ.FAUNA.cuadrupedo({
    dx: -0.065, medidas: {"largo_m": 0.98, "ancho_m": 0.26, "alto_m": 0.76}, zancada: 0.6, comer: [-1.0, -0.3],
    tronco: [[-0.3, 0.44, 0.04, 0.045, 0.05], [-0.25, 0.44, 0.085, 0.08, 0.09], [-0.12, 0.435, 0.095, 0.075, 0.085], [0.0, 0.43, 0.09, 0.07, 0.08], [0.12, 0.43, 0.105, 0.08, 0.11], [0.22, 0.435, 0.11, 0.085, 0.125], [0.28, 0.45, 0.08, 0.075, 0.095]],
    cuello: [[0.24, 0.47, 0.07, 0.065, 0.075], [0.31, 0.54, 0.06, 0.058, 0.062], [0.36, 0.6, 0.055, 0.054, 0.055]],
    hombro: [0.2, 0.36, 0.075], codo: [0.2, 0.2], mano: 0.02, cadera: [-0.22, 0.38, 0.07], corva: [-0.18, 0.2], pie_x: -0.23,
    pata_del: {"r1": 0.04, "r2": 0.03, "r3": 0.025}, pata_tra: {"r1": 0.05, "r2": 0.032, "r3": 0.024}, garra: {"largo": 0.045, "alto": 0.025, "ancho": 0.035},
    cola: [[-0.3, 0.47, 0.025], [-0.38, 0.55, 0.02], [-0.4, 0.66, 0.016], [-0.34, 0.72, 0.01]],
    cabeza: { largo: 0.2, ancho: 0.13, alto: 0.12, hocico: 0.034, color: "tinte", orejas: { tipo: "punta", alto: 0.075, color: "tinte" } },
    tintes: ["cafe_claro", "crudo", "negro", "cafe", "beige", "gris"],
    pelaje(C, TL) { return { liso: "tinte", garra: "tinte" }; },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
