// Objeto «cerdo» (ficha: cerdo.json): un cerdo de patio, de cuerpo de barril, orejas caídas y cola enroscada. Personaje de la biblioteca design/personajes/ (grupo animal),
// sobre el kit fauna: tronco, cuello, cabeza, cuatro patas de dos tramos y cola. Genérico (un animal doméstico común, sin
// raza afirmada); proporciones a escala. Poses: quieto, caminar, trotar, comer y echado.
(function (MAQ) {
  MAQ.OBJETOS.cerdo = MAQ.FAUNA.cuadrupedo({
    dx: -0.12, medidas: {"largo_m": 1.35, "ancho_m": 0.46, "alto_m": 0.66}, zancada: 0.7, comer: [-0.5, -0.25],
    tronco: [[-0.48, 0.42, 0.08, 0.09, 0.1], [-0.4, 0.4, 0.19, 0.17, 0.2], [-0.15, 0.39, 0.21, 0.17, 0.22], [0.1, 0.39, 0.21, 0.17, 0.22], [0.3, 0.4, 0.19, 0.17, 0.2], [0.4, 0.42, 0.13, 0.13, 0.15]],
    cuello: [[0.34, 0.42, 0.16, 0.15, 0.16], [0.42, 0.43, 0.15, 0.14, 0.15], [0.48, 0.44, 0.13, 0.13, 0.13]],
    hombro: [0.26, 0.3, 0.12], codo: [0.26, 0.16], mano: 0.02, cadera: [-0.3, 0.31, 0.12], corva: [-0.27, 0.17], pie_x: -0.3,
    pata_del: {"r1": 0.05, "r2": 0.035, "r3": 0.03}, pata_tra: {"r1": 0.06, "r2": 0.038, "r3": 0.03}, garra: {"largo": 0.04, "alto": 0.03, "ancho": 0.035},
    cola: [[-0.48, 0.46, 0.015], [-0.53, 0.5, 0.012], [-0.52, 0.55, 0.01], [-0.49, 0.53, 0.008]],
    cabeza: { largo: 0.3, ancho: 0.2, alto: 0.2, hocico: 0.06, cae: 0.05, color: "tinte", nariz: "rosa", orejas: { tipo: "caida", alto: 0.1, x: 0.22, color: "tinte" } },
    tintes: ["cerdo", "cafe_claro", "gris_oscuro", "beige"],
    pelaje(C, TL) { return { liso: "tinte", garra: C("pezuna") }; },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
