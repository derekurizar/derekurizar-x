// Objeto «caballo» (ficha: caballo.json): un caballo criollo, con crin y cola largas. Personaje de la biblioteca design/personajes/ (grupo animal),
// sobre el kit fauna: tronco, cuello, cabeza, cuatro patas de dos tramos y cola. Genérico (un animal doméstico común, sin
// raza afirmada); proporciones a escala. Poses: quieto, caminar, trotar, comer y echado.
(function (MAQ) {
  MAQ.OBJETOS.caballo = MAQ.FAUNA.cuadrupedo({
    dx: -0.24, medidas: {"largo_m": 2.5, "ancho_m": 0.6, "alto_m": 1.95}, zancada: 1.7, comer: [-1.5, -0.2],
    tronco: [[-0.8, 1.2, 0.08, 0.09, 0.1], [-0.7, 1.17, 0.23, 0.2, 0.25], [-0.4, 1.14, 0.26, 0.19, 0.27], [0, 1.1, 0.25, 0.17, 0.27], [0.4, 1.12, 0.26, 0.2, 0.3], [0.62, 1.17, 0.2, 0.2, 0.27], [0.72, 1.24, 0.12, 0.14, 0.17]],
    cuello: [[0.62, 1.22, 0.15, 0.17, 0.2], [0.82, 1.45, 0.11, 0.13, 0.15], [0.98, 1.66, 0.09, 0.1, 0.1]],
    hombro: [0.52, 0.95, 0.17], codo: [0.52, 0.52], mano: 0.03, cadera: [-0.58, 0.98, 0.17], corva: [-0.52, 0.55], pie_x: -0.58,
    pata_del: {"r1": 0.08, "r2": 0.05, "r3": 0.04}, pata_tra: {"r1": 0.1, "r2": 0.055, "r3": 0.04}, garra: {"largo": 0.06, "alto": 0.06, "ancho": 0.055},
    cola: [[-0.8, 1.25, 0.04], [-0.9, 1.0, 0.06], [-0.92, 0.7, 0.07], [-0.9, 0.4, 0.03]],
    cabeza: { largo: 0.46, ancho: 0.2, alto: 0.27, hocico: 0.085, cae: 0.24, sube: 0.03, color: "tinte", orejas: { tipo: "punta", alto: 0.11, x: 0.12, color: "tinte" } },
    tintes: ["cafe", "cafe_claro", "negro", "crudo", "gris"],
    pelaje(C, TL) { return { liso: "tinte", garra: C("pezuna") }; },
    extra(K) {   // la crin: una cresta a lo largo del cuello, y el mechón de la frente
      const { T, Fm, pon, C } = K, N = this.cuello, q = (a, d) => ({ c: [a[0] - 0.02, a[1] + (a[3] || a[2]) + d, 0], rz: 0.022, rx: 0.05 });
      pon(Fm.malla(T, [q(N[0], -0.01), q(N[1], 0.0), q(N[2], 0.0)], { seg: 6, frente: [0, 1, 0], tapa0: true, tapa1: true }), C("crin"), "cuello");
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
