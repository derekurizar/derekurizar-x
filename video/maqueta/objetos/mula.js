// Objeto «mula» (ficha: mula.json): una mula: más baja que un caballo, de orejas largas y cola delgada. Personaje de la biblioteca design/personajes/ (grupo animal),
// sobre el kit fauna: tronco, cuello, cabeza, cuatro patas de dos tramos y cola. Genérico (un animal doméstico común, sin
// raza afirmada); proporciones a escala. Poses: quieto, caminar, trotar, comer y echado.
(function (MAQ) {
  MAQ.OBJETOS.mula = MAQ.FAUNA.cuadrupedo({
    dx: -0.24, medidas: {"largo_m": 2.2, "ancho_m": 0.55, "alto_m": 1.85}, zancada: 1.5, comer: [-1.4, -0.2],
    tronco: [[-0.704, 1.056, 0.0704, 0.0792, 0.088], [-0.616, 1.0296, 0.2024, 0.176, 0.22], [-0.352, 1.0032, 0.2288, 0.1672, 0.2376], [0.0, 0.968, 0.22, 0.1496, 0.2376], [0.352, 0.9856, 0.2288, 0.176, 0.264], [0.5456, 1.0296, 0.176, 0.176, 0.2376], [0.6336, 1.0912, 0.1056, 0.1232, 0.1496]],
    cuello: [[0.5456, 1.0736, 0.132, 0.1496, 0.176], [0.7216, 1.276, 0.0968, 0.1144, 0.132], [0.8624, 1.4608, 0.0792, 0.088, 0.088]],
    hombro: [0.4576, 0.836, 0.1496], codo: [0.4576, 0.4576], mano: 0.0264, cadera: [-0.5104, 0.8624, 0.1496], corva: [-0.4576, 0.484], pie_x: -0.5104,
    pata_del: {"r1": 0.0704, "r2": 0.044, "r3": 0.0352}, pata_tra: {"r1": 0.088, "r2": 0.0484, "r3": 0.0352}, garra: {"largo": 0.0528, "alto": 0.0528, "ancho": 0.0484},
    cola: [[-0.704, 1.1, 0.0352], [-0.792, 0.88, 0.0528], [-0.8096, 0.616, 0.0616], [-0.792, 0.352, 0.0264]],
    cabeza: { largo: 0.45, ancho: 0.2, alto: 0.27, hocico: 0.088, cae: 0.22, sube: 0.03, color: "tinte", hocico_color: "hocico_claro", orejas: { tipo: "larga", alto: 0.22, x: 0.12, color: "tinte" } },
    tintes: ["cafe", "gris_oscuro", "cafe_claro", "negro"],
    pelaje(C, TL) { return { liso: "tinte", garra: C("pezuna") }; },
    extra(K) {   // la crin: una cresta a lo largo del cuello, y el mechón de la frente
      const { T, Fm, pon, C } = K, N = this.cuello, q = (a, d) => ({ c: [a[0] - 0.02, a[1] + (a[3] || a[2]) + d, 0], rz: 0.022, rx: 0.05 });
      pon(Fm.malla(T, [q(N[0], -0.01), q(N[1], 0.0), q(N[2], 0.0)], { seg: 6, frente: [0, 1, 0], tapa0: true, tapa1: true }), C("crin"), "cuello");
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
