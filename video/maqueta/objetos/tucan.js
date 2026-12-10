// Objeto «tucan» (ficha: tucan.json): un tucán real o pico iris (Ramphastos sulfuratus). Personaje de la biblioteca
// design/personajes/ (grupo animal), sobre el kit fauna (aves). Lo que se dibuja sale de su ficha verificada
// (design/personajes/trajes/tucan.json): el pico en forma de banano, de cerca de un tercio del largo total, con la maxila
// verde amarillenta, la cuña naranja en el costado, el último cuarto rojo granate, la mandíbula verde en la base y celeste
// pálido después, y la línea negra de la base; el babero amarillo vivo (mejillas, garganta y pecho alto); la piel verde
// alrededor del ojo; el cuerpo, las alas y la cola negros; la rabadilla blanca; las cobertoras de debajo de la cola rojas;
// y las patas azul grisáceo. MEDIDAS: 53 cm de largo total con el pico (52.0–55.4 cm de media) y 14 cm de pico. No se dibuja
// la banda roja bajo el babero (no se ve en las fotos) ni se afirma la envergadura. Poses: posado, caminar, comer y volar.
(function (MAQ) {
  MAQ.OBJETOS.tucan = MAQ.FAUNA.ave({
    medidas: { largo_m: 0.58, ancho_m: 0.18, alto_m: 0.47 }, zancada: 0.12, aleteo: 0.4, comer: [-0.9, -0.4],
    tronco: [[-0.1, 0.16, 0.03, 0.035, 0.035], [-0.06, 0.19, 0.065, 0.07, 0.07], [0.0, 0.24, 0.075, 0.08, 0.08], [0.05, 0.3, 0.07, 0.075, 0.075], [0.08, 0.34, 0.05, 0.055, 0.055]],
    cuello: [[0.07, 0.33, 0.05], [0.085, 0.365, 0.046], [0.095, 0.395, 0.044]],
    cabeza: { r: 0.048, cara: "piel_ojo", pico: { largo: 0.14, alto: 0.056, ancho: 0.036, cae: 0.036 } },
    ala: { x: 0.02, y: 0.3, z: 0.07, largo: 0.2, cuerda: 0.14, flecha: 0.3 },
    cola: { x: -0.09, y: 0.17, largo: 0.2, ancho: 0.075, sube: -0.4, punta: 0.9 },
    pata: { x: 0.0, y: 0.14, z: 0.03, muslo: 0.05, tarso: 0.05, r: 0.008, color: "pata_azulada", muslo_color: "negro" },
    plumaje(C) { const n = C("negro"), am = C("amarillo"), bl = C("blanco"), ro = C("rojo_vivo"), ve = C("pico_verde"), na = C("naranja"), gr = C("corinto"), ce = C("pico_celeste");
      const bajo = (u) => u < 0.3 || u > 0.7;
      return { liso: n, ala_liso: n, cola_liso: n,
        tronco: (u, v) => (v > 0.66 && bajo(u) ? am : v < 0.2 ? (bajo(u) ? ro : bl) : n),
        cuello: (u) => (u > 0.2 && u < 0.8 ? am : n),
        cabeza: (u, v) => (bajo(u) && v > 0.3 ? am : n),
        pico: (u, v) => (v < 0.035 ? n : v > 0.75 ? gr : bajo(u) ? (v < 0.33 ? ve : ce) : ((u < 0.36 || u > 0.64) && v > 0.3 && v < 0.7 ? na : ve)) }; },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
