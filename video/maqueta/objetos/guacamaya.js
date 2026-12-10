// Objeto «guacamaya» (ficha: guacamaya.json): una guacamaya roja (Ara macao cyanoptera, la del norte de Centroamérica).
// Personaje de la biblioteca design/personajes/ (grupo animal), sobre el kit fauna (aves). Lo que se dibuja sale de su ficha
// verificada (design/personajes/trajes/guacamaya.json): rojo escarlata en cabeza, cuello, espalda alta, hombros, pecho y
// vientre; la cara desnuda blanca; la maxila color hueso con la base y la punta negras y la mandíbula negra; la franja
// ancha amarilla de las cobertoras con la punta azul (casi sin verde: el rasgo de cyanoptera); las remeras azul cobalto; la
// rabadilla azul claro; y la cola muy larga, roja con azul en las puntas. MEDIDAS: 85 cm de largo total (74–95 cm); la
// envergadura no quedó verificada. Poses: posado, caminar, comer y volar.
(function (MAQ) {
  MAQ.OBJETOS.guacamaya = MAQ.FAUNA.ave({
    medidas: { largo_m: 1.16, ancho_m: 0.22, alto_m: 0.6 }, zancada: 0.14, aleteo: 0.5, comer: [-0.9, -0.4],
    tronco: [[-0.12, 0.2, 0.03, 0.04, 0.04], [-0.08, 0.24, 0.07, 0.075, 0.075], [-0.02, 0.3, 0.085, 0.09, 0.09], [0.03, 0.37, 0.08, 0.085, 0.085], [0.06, 0.43, 0.055, 0.06, 0.06]],
    cuello: [[0.05, 0.42, 0.055], [0.065, 0.46, 0.05], [0.075, 0.5, 0.048]],
    cabeza: { r: 0.055, color: "escarlata", cara: "concha", ojo: "maiz", pico: { largo: 0.075, alto: 0.072, ancho: 0.04, cae: 0.062 } },
    ala: { x: 0.02, y: 0.38, z: 0.08, largo: 0.38, cuerda: 0.17, flecha: 0.6 }, pliega: 1.3,
    cola: { x: -0.1, y: 0.2, largo: 0.46, ancho: 0.075, sube: -0.3, punta: 0.25 },
    pata: { x: 0.0, y: 0.17, z: 0.035, muslo: 0.06, tarso: 0.06, r: 0.009, color: "gris_oscuro", muslo_color: "escarlata" },
    plumaje(C) { const r = C("escarlata"), am = C("amarillo"), az = C("azul_cobalto"), cl = C("azul_rabadilla"), hueso = C("hueso"), n = C("negro");
      return { liso: r,
        tronco: (u, v) => (v < 0.36 && u > 0.3 && u < 0.7 ? cl : r),
        ala: (u, v) => (v < 0.2 ? r : v < 0.42 ? am : v < 0.47 ? cl : az),
        cola: (u, v) => (v > 0.72 || u < 0.12 || u > 0.88 || (u > 0.38 && u < 0.62 && v > 0.5) ? (v > 0.86 ? az : cl) : r),
        pico: (u, v) => (u < 0.25 || u > 0.75 ? n : v > 0.84 || v < 0.1 ? n : hueso) }; },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
