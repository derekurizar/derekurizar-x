// Objeto «tapir» (ficha: tapir.json): un tapir centroamericano o danta (Tapirus bairdii) adulto. Personaje de la biblioteca
// design/personajes/ (grupo animal), sobre el kit fauna. Lo que se dibuja sale de su ficha verificada
// (design/personajes/trajes/tapir.json): el cuerpo de barril con la grupa alta, el cuello y las patas cortos, la trompa
// corta y carnosa curvada hacia abajo, las orejas ovaladas y erguidas con el borde de la punta blanco y la cola de muñón;
// pardo oscuro uniforme, con las mejillas y la garganta crema grisáceo. MEDIDAS: 2.05 m de cabeza y cuerpo y ≈ 1.2 m a la
// cruz (la especie es mesoamericana: 200–230 cm y ≈ 120 cm). No se dibuja rojizo ni con el parche blanco del pecho (sin
// verificar). Poses: quieto, caminar, trotar, comer y echado.
(function (MAQ) {
  MAQ.OBJETOS.tapir = MAQ.FAUNA.cuadrupedo({
    dx: -0.2, medidas: { largo_m: 2.3, ancho_m: 0.72, alto_m: 1.32 }, zancada: 1.3, comer: [-0.75, -0.25],
    tronco: [[-0.85, 0.93, 0.1, 0.12, 0.14], [-0.72, 0.92, 0.27, 0.27, 0.3], [-0.4, 0.9, 0.33, 0.3, 0.36], [0, 0.88, 0.34, 0.28, 0.38], [0.35, 0.88, 0.32, 0.27, 0.36], [0.58, 0.92, 0.24, 0.24, 0.3], [0.7, 0.96, 0.15, 0.17, 0.2]],
    cuello: [[0.6, 1.02, 0.2, 0.2, 0.22], [0.75, 1.05, 0.17, 0.17, 0.18], [0.88, 1.07, 0.15, 0.15, 0.15]],
    hombro: [0.45, 0.78, 0.2], codo: [0.45, 0.43], mano: 0.03, cadera: [-0.55, 0.82, 0.2], corva: [-0.5, 0.45], pie_x: -0.55,
    pata_del: { r1: 0.1, r2: 0.07, r3: 0.06 }, pata_tra: { r1: 0.12, r2: 0.075, r3: 0.06 }, garra: { largo: 0.07, alto: 0.05, ancho: 0.07 },
    cola: [[-0.85, 1.06, 0.03], [-0.88, 1.02, 0.025], [-0.9, 0.99, 0.02], [-0.91, 0.96, 0.015]],
    cabeza: { largo: 0.52, ancho: 0.22, alto: 0.26, hocico: 0.055, cae: 0.24, nariz: "tapir", orejas: { tipo: "redonda", alto: 0.07, x: 0.16 } },
    pelaje(C) { const o = C("tapir"), c = C("tapir_claro");
      return { liso: o, garra: C("pezuna"), cabeza: (u, v) => ((u < 0.27 || u > 0.73) && v > 0.12 && v < 0.62 ? c : o) }; },
    extra(K) {   // el borde blanco de la punta de las orejas
      const { T, Fm, pon } = K, N = this.cuello[2], x = N[0] - 0.0624 + 0.52 * 0.16, y = N[1] + 0.13 * 0.86 + 0.07 * 1.18;
      for (const sg of [1, -1]) pon(Fm.esfera(T, [0.018, 0.016, 0.05], [x, y, sg * 0.086], { seg: [6, 5] }), "blanco", "cabeza");
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
