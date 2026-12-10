// Objeto «pavo_ocelado» (ficha: pavo_ocelado.json): un pavo ocelado macho (Meleagris ocellata), el de Petén, Belice y
// Yucatán. Personaje de la biblioteca design/personajes/ (grupo animal), sobre el kit fauna (aves). Lo que se dibuja sale de
// su ficha verificada (design/personajes/trajes/pavo_ocelado.json): un pavo esbelto de patas largas, sin barba; la cabeza y
// el cuello alto desnudos, azul celeste, con nódulos anaranjados arriba y rojos hacia el cuello, y la corona carnosa del
// macho; el pico negro en la base y hueso en la punta; el cuerpo verde bronce con el filete dorado que dibuja escamas; el
// panel cobre del ala y las remeras barradas en negro y blanco; la cola gris azulada de barrado fino, con un ocelo azul
// bordeado de negro y la punta dorada en cada pluma; y las patas rojas. MEDIDAS: 95 cm de largo (machos, 90–100 cm). La
// envergadura y la alzada no quedaron verificadas. Poses: posado, caminar, comer y volar.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  MAQ.OBJETOS.pavo_ocelado = MAQ.FAUNA.ave({
    medidas: { largo_m: 1.2, ancho_m: 0.36, alto_m: 0.98 }, zancada: 0.4, aleteo: 0.45, comer: [-1.3, -0.5], celda: 0.01,
    tronco: [[-0.28, 0.5, 0.05, 0.06, 0.06], [-0.2, 0.5, 0.13, 0.13, 0.14], [-0.05, 0.49, 0.16, 0.15, 0.17], [0.1, 0.5, 0.15, 0.14, 0.17], [0.2, 0.54, 0.1, 0.11, 0.13], [0.25, 0.58, 0.06, 0.07, 0.08]],
    cuello: [[0.22, 0.58, 0.06], [0.28, 0.68, 0.04], [0.3, 0.78, 0.032], [0.31, 0.85, 0.03]],
    cabeza: { r: 0.038, color: "pavo_azul", cresta: "pavo_azul", pico: { largo: 0.042, alto: 0.022, ancho: 0.02 } },
    ala: { x: 0.08, y: 0.58, z: 0.13, largo: 0.4, cuerda: 0.26, flecha: 0.3 },
    cola: { x: -0.26, y: 0.5, largo: 0.33, ancho: 0.2, sube: -0.25, punta: 1.15 },
    pata: { x: 0.0, y: 0.34, z: 0.07, muslo: 0.12, tarso: 0.2, r: 0.012, color: "rojo", muslo_color: "pavo_bronce" },
    plumaje(C) { const az = C("pavo_azul"), br = C("pavo_bronce"), osc = C("pavo_bronce").multiplyScalar(0.45), oro = C("pavo_dorado"), co = C("pavo_cobre"), gris = C("pavo_cola"), n = C("negro"), bl = C("blanco"), ocelo = C("azul_cobalto");
      return { liso: br, cuello: () => az,
        // las escamas: cada pluma verde bronce sobre oscuro, con su filete dorado
        tronco: (u, v, p) => { const f = Math.floor(p[0] / 0.034), a = fr(u * 26 + (f % 2) * 0.5), b = fr(p[0] / 0.034); return b < 0.16 ? oro : b > 0.8 || a < 0.14 ? osc : br; },
        ala: (u, v) => (v < 0.5 ? (fr(v * 14) < 0.18 ? oro : co) : Math.floor(v * 30) % 2 ? bl : n),
        cola: (u, v) => { if (v > 0.9) return oro; const k = fr(u * 9) - 0.5, w = (v - 0.78) / 0.07, d = Math.hypot(k * 1.6, w);
          return v > 0.6 && d < 0.5 ? ocelo : v > 0.6 && d < 0.8 ? n : Math.floor(v * 46) % 3 === 0 ? gris.clone().multiplyScalar(0.6) : gris; },
        pico: (u, v) => (v < 0.4 ? n : C("hueso")) }; },
    extra(K) {   // los nódulos: anaranjados en la cabeza y la corona, rojos hacia el cuello
      const { T, Fm, pon } = K, N = this.cuello, f = N[N.length - 1], hx = f[0] + 0.038 * 0.35, hy = f[1] + 0.038 * 0.55;
      for (let k = 0; k < 9; k++) { const a = k * 2.4; pon(Fm.esfera(T, 0.007, [hx + 0.004 + Math.cos(a) * 0.02, hy + 0.042 + 0.012 * (k % 3), Math.sin(a) * 0.022], { seg: [5, 4] }), "naranja", "cabeza"); }
      for (let k = 0; k < 8; k++) { const a = k * 2.1, q = N[2 + (k % 2)]; pon(Fm.esfera(T, 0.006, [q[0] + Math.cos(a) * q[2], q[1] - 0.02 * (k % 3), Math.sin(a) * q[2]], { seg: [5, 4] }), "rojo_vivo", "cuello"); }
      for (const sg of [1, -1]) pon(new T.TorusGeometry(0.009, 0.0025, 4, 10).rotateY(Math.PI / 2).translate(hx + 0.016, hy + 0.007, sg * 0.036), "rojo_vivo", "cabeza", { suave: true });
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
