// Objeto «vaca» (ficha: vaca.json): una vaca criolla, blanca con manchas café, de cuernos cortos. Personaje de la biblioteca design/personajes/ (grupo animal),
// sobre el kit fauna: tronco, cuello, cabeza, cuatro patas de dos tramos y cola. Genérico (un animal doméstico común, sin
// raza afirmada); proporciones a escala. Poses: quieto, caminar, trotar, comer y echado.
(function (MAQ) {
  MAQ.OBJETOS.vaca = MAQ.FAUNA.cuadrupedo({
    dx: -0.3, celda: 0.028, medidas: {"largo_m": 2.5, "ancho_m": 0.7, "alto_m": 1.5}, zancada: 1.5, comer: [-1.1, -0.25],
    tronco: [[-0.85, 1.08, 0.1, 0.1, 0.12], [-0.75, 1.05, 0.26, 0.2, 0.3], [-0.45, 1.03, 0.3, 0.2, 0.38], [0, 1.0, 0.32, 0.2, 0.42], [0.4, 1.02, 0.3, 0.22, 0.4], [0.65, 1.06, 0.24, 0.22, 0.34], [0.78, 1.1, 0.14, 0.15, 0.2]],
    cuello: [[0.68, 1.08, 0.17, 0.17, 0.2], [0.9, 1.14, 0.14, 0.14, 0.16], [1.05, 1.18, 0.12, 0.12, 0.13]],
    hombro: [0.55, 0.82, 0.2], codo: [0.55, 0.45], mano: 0.03, cadera: [-0.6, 0.85, 0.19], corva: [-0.55, 0.47], pie_x: -0.6,
    pata_del: {"r1": 0.095, "r2": 0.06, "r3": 0.05}, pata_tra: {"r1": 0.11, "r2": 0.065, "r3": 0.05}, garra: {"largo": 0.07, "alto": 0.06, "ancho": 0.06},
    cola: [[-0.85, 1.15, 0.03], [-0.9, 0.85, 0.022], [-0.9, 0.55, 0.018], [-0.9, 0.35, 0.035]],
    cabeza: { largo: 0.48, ancho: 0.24, alto: 0.26, hocico: 0.085, cae: 0.14, hocico_color: "hocico_claro", orejas: { tipo: "punta", alto: 0.1, x: 0.14 }, cuernos: { largo: 0.2 } },
    pelaje(C, TL) { const b = C("blanco"), m = C("cafe"), man = TL.motas(b, m, 0.42, 0.6, 0.5); return { liso: b, garra: C("pezuna"), tronco: man, patas: TL.motas(b, m, 0.3, 0.35, 0.45), cola: null, cabeza: TL.motas(b, m, 0.26, 0.6, 0.5) }; },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
