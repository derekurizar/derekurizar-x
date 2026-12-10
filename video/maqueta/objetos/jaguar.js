// Objeto «jaguar» (ficha: jaguar.json): un jaguar (Panthera onca) adulto. Personaje de la biblioteca design/personajes/
// (grupo animal), sobre el kit fauna. Lo que se dibuja sale de su ficha verificada (design/personajes/trajes/jaguar.json):
// la cabeza grande, ancha y redondeada; el cuerpo compacto de pecho profundo; las patas cortas y macizas con manos
// grandes; la cola corta, gruesa y afinada; el pelaje leonado con el vientre, la garganta y la cara interna de las
// patas blanquecinos; rosetas (un anillo negro roto con puntos dentro) en hombros, lomo y flancos; manchas sólidas en
// cabeza, cuello y patas; la cola con manchas, anillos negros al final y la punta negra; orejas pequeñas y redondas,
// negras por detrás; el iris amarillo dorado. MEDIDAS: 1.40 m de cabeza y cuerpo, 0.55 m de cola y 0.68 m a la cruz,
// dentro de los rangos de la especie (112–185 cm, 45–75 cm, 68–75 cm): ninguna fuente da medidas tomadas en Guatemala,
// así que va en la parte baja del rango (los de Centroamérica pesan cerca de la mitad que los del Pantanal).
// Poses: quieto, caminar, trotar, comer (bebe o come con el cuello abajo) y echado.
(function (MAQ) {
  MAQ.OBJETOS.jaguar = MAQ.FAUNA.cuadrupedo({
    medidas: { largo_m: 1.95, ancho_m: 0.46, alto_m: 0.88 },
    zancada: 1.05, celda: 0.0085,
    tronco: [[-0.52, 0.565, 0.06, 0.07, 0.08], [-0.45, 0.555, 0.155, 0.135, 0.165], [-0.31, 0.545, 0.185, 0.14, 0.195], [-0.1, 0.535, 0.178, 0.135, 0.19],
      [0.1, 0.525, 0.192, 0.145, 0.22], [0.28, 0.525, 0.2, 0.152, 0.235], [0.4, 0.555, 0.168, 0.145, 0.2], [0.47, 0.595, 0.11, 0.11, 0.125]],
    cuello: [[0.38, 0.59, 0.14, 0.125, 0.15], [0.48, 0.64, 0.128, 0.115, 0.13], [0.57, 0.685, 0.12, 0.108, 0.115]],
    hombro: [0.3, 0.47, 0.13], codo: [0.3, 0.26], mano: 0.03,
    cadera: [-0.36, 0.49, 0.125], corva: [-0.3, 0.27], pie_x: -0.37,
    pata_del: { r1: 0.085, r2: 0.068, r3: 0.058 }, pata_tra: { r1: 0.092, r2: 0.064, r3: 0.054 },
    garra: { largo: 0.1, alto: 0.05, ancho: 0.08, dedos: true },
    cola: [[-0.5, 0.6, 0.05], [-0.68, 0.5, 0.044], [-0.85, 0.38, 0.039], [-1.02, 0.36, 0.03]],
    comer: [-1.0, -0.3],
    pelaje(C, TL) {
      const base = C("jaguar"), lomo = C("jaguar_lomo"), vientre = C("jaguar_vientre"), negro = C("jaguar_mancha");
      // el fondo: el vientre claro, los flancos leonados y el lomo algo más oscuro
      const fondo = (u) => (u < 0.11 || u > 0.89 ? vientre : u > 0.42 && u < 0.58 ? lomo : base);
      const cuerpo = TL.rosetas(fondo, negro, 0.105, 0.93, (u, v, p) => [p[0], u * 1.2]);   // tendidas sobre la piel: el largo y la vuelta (≈ 1.2 m)
      const interna = (u, v, p) => (Math.abs(p[2]) < 0.09 ? vientre : base);
      return {
        liso: base, garra: base,
        tronco: (u, v, p) => (u < 0.11 || u > 0.89 ? TL.motas(vientre, negro, 0.09, 0.45, 0.24)(u, v, p) : cuerpo(u, v, p)),
        patas: TL.motas(interna, negro, 0.05, 0.72, 0.3),
        cola: TL.motas((u) => (u < 0.2 || u > 0.8 ? vientre : base), negro, 0.045, 0.75, 0.3),
        punta: (u, v, p) => (v > 0.8 || (v > 0.52 && v < 0.66) || (v > 0.22 && v < 0.36) ? negro : u < 0.2 || u > 0.8 ? vientre : base),
        cabeza: TL.motas((u) => (u < 0.2 || u > 0.8 ? vientre : base), negro, 0.036, 0.7, 0.28),
      };
    },
    // la cabeza: ancha y redonda, de la nuca al hocico; orejas pequeñas y redondas, ojos dorados y nariz oscura
    cabeza(K) {
      const { T, Fm, C, pj } = K, out = [], pon = (geo, col, mas) => out.push(Fm.parte(geo, geo.attributes.color ? new T.Color(1, 1, 1) : col.isColor ? col : C(col), "cabeza", mas));
      const an = (x, y, rz, a, b) => ({ c: [x, y, 0], rz, rx: [a, b] });
      pon(Fm.malla(T, [an(0.52, 0.69, 0.08, 0.08, 0.08), an(0.61, 0.705, 0.142, 0.122, 0.118), an(0.7, 0.71, 0.152, 0.118, 0.128), an(0.78, 0.692, 0.122, 0.088, 0.112), an(0.85, 0.672, 0.092, 0.062, 0.082), an(0.895, 0.666, 0.064, 0.042, 0.056)],
        { seg: 64, sub: 7, frente: [0, 1, 0], tapa0: true, tapa1: true, motivo: pj.cabeza }), "blanco");
      pon(Fm.esfera(T, [0.024, 0.026, 0.034], [0.898, 0.682, 0], { seg: [8, 6] }), "nariz");
      // las almohadillas del hocico, claras, con sus puntos; la barbilla blanca y la línea de la boca
      for (const sg of [1, -1]) { pon(Fm.esfera(T, [0.04, 0.034, 0.038], [0.872, 0.652, sg * 0.03], { seg: [10, 7] }), "jaguar_vientre");
        for (let k = 0; k < 3; k++) pon(Fm.esfera(T, 0.0045, [0.9 - 0.012 * k, 0.652 + 0.008 * (k % 2), sg * (0.052 + 0.006 * k)], { seg: [5, 4] }), "jaguar_mancha"); }
      pon(Fm.esfera(T, [0.045, 0.026, 0.05], [0.845, 0.618, 0], { seg: [10, 7] }), "jaguar_vientre");
      pon(Fm.caja(T, [0.05, 0.004, 0.07], [0.862, 0.632, 0]), "jaguar_mancha");
      for (const sg of [1, -1]) {
        pon(Fm.esfera(T, [0.022, 0.048, 0.046], [0.625, 0.83, sg * 0.105], { seg: [8, 6] }), "jaguar_mancha");
        pon(Fm.esfera(T, [0.013, 0.034, 0.032], [0.641, 0.828, sg * 0.105], { seg: [8, 6] }), "jaguar_vientre");
        pon(Fm.esfera(T, [0.014, 0.017, 0.02], [0.772, 0.762, sg * 0.078], { seg: [8, 6] }), "jaguar_ojo");
        pon(Fm.esfera(T, [0.007, 0.011, 0.008], [0.783, 0.762, sg * 0.08], { seg: [6, 4] }), "jaguar_mancha");
      }
      return out;
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
