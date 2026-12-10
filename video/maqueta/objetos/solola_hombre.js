// Objeto «solola_hombre» (ficha: solola_hombre.json): un hombre kaqchikel de Sololá con su traje de DIARIO de hoy.
// Personaje de la biblioteca design/personajes/ (grupo pueblo). Lo que lleva sale de su traje verificado
// (design/personajes/trajes/solola_hombre.json): la camisa que hace de chaqueta, de manga larga, cuello de puntas y
// cremallera, por fuera hasta la cadera, de fondo azul marino con bandas horizontales de figuras pequeñas brocadas
// (fucsia, anaranjado, verde, turquesa, morado y blanco) separadas por líneas punteadas, y su trencilla blanca: el
// murciélago de alas abiertas en la espalda alta dentro de su marco y los dos roleos del pecho; el pantalón largo corinto
// de rayas verticales finas con hileras de figuras brocadas de la rodilla al tobillo; la rodillera, la manta de lana café
// casi negra de cuadrícula de puntos blancos, enrollada a la cadera hasta poco arriba de la rodilla, con su fleco; y el
// morral de lana blanco con figuras negras. Sombrero y zapatos comunes (son comerciales: sin forma propia). No se dibuja
// el saco de lana (opcional, y de ceremonia según un cofrade) ni lo de cofradía. Solo aparece cuando la voz o el lugar son
// Sololá.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const camisa = (nu) => (C) => { const f = C("azul_marino"), cs = ["fucsia", "naranja", "verde", "turquesa", "morado", "blanco"].map(C), az = C("azul"), bl = C("blanco");
    return (u, v, p) => { const b = fr(p[1] / 0.046), fila = Math.floor(p[1] / 0.046);
      if (b < 0.1) return Math.floor(u * nu * 6) % 2 ? az : bl;                    // la línea punteada entre bandas
      const a = fr(u * nu * 2) - 0.5; return Math.abs(a) < 0.3 && Math.abs(b - 0.55) < 0.26 && Math.abs(a) + Math.abs(b - 0.55) < 0.4 ? cs[Math.floor(h2(Math.floor(u * nu * 2), fila) * cs.length)] : f; }; };
  const pantalon = (C) => { const f = C("corinto"), rs = ["azul", "blanco", "verde", "morado", "naranja"].map(C), cs = ["amarillo", "turquesa", "fucsia", "blanco", "verde"].map(C);
    return (u, v, p) => { const k = Math.floor(u * 16), a = fr(u * 16); if (a < 0.16) return rs[k % rs.length];
      const b = fr(p[1] / 0.06) - 0.5; return p[1] < 0.46 && Math.abs(a - 0.58) < 0.22 && Math.abs(b) < 0.2 ? cs[Math.floor(h2(k, Math.floor(p[1] / 0.06)) * cs.length)] : f; }; };
  MAQ.OBJETOS.solola_hombre = MAQ.FIGURA.crear({
    cuerpo: "hombre",
    pelo: { estilo: "corto", color: "negro" }, siempre: ["sombrero"], alto_extra: 0.09,
    prendas: [
      { tipo: "pantalon", color: "corinto", fondo: "corinto", motivo: pantalon, celda: [0.005, 0.014], bolsas: false },
      { tipo: "falda", largo: 0.52, vuelo: 0.02, talle: 0.96, color: "cafe", celda: [0.006, 0.0075],
        motivo: (C) => { const f = C("cafe").multiplyScalar(0.42), b = C("blanco"); return (u, v, p) => (fr(u * 30) < 0.24 && fr(p[1] / 0.022) < 0.26 ? b : f); } },
      { tipo: "camisa", manga: "larga", largo: 0.82, cuello: "camisa", color_cuello: "azul_marino", fondo: "azul_marino", color_manga: "azul_marino", holgura: 0.02, celda: 0.0095, motivo: camisa(12), motivo_manga: camisa(4) },
      { tipo: "morral", color: "blanco", color_correa: "blanco", celda: 0.008, motivo: (C, TL) => TL.cuadros(C("blanco"), C("negro"), C("negro"), 6, 0.05, 0.3) },
      { tipo: "sombrero", ala: 0.19, copa: 0.1, alto: 0.11, color: "gris_oscuro", cinta: "negro", caida: 0.012 },
      { tipo: "calzado", estilo: "zapatos", color: "cuero_oscuro" },
    ],
    extra(ctx, pon, C, K) {
      const { T, Fm, cu } = K, xb = -(cu.fondo + 0.026), xf = cu.fondo + 0.03, T2 = (r, t, a) => new T.TorusGeometry(r, t, 4, 14, a);
      // la cremallera y, a sus lados, los dos roleos de trencilla blanca del pecho
      pon(Fm.malla(T, MAQ.FIGURA.entre(MAQ.FIGURA.aTorso(cu, 0.024), 0.84, 1.42), { seg: 2, arco: [0.494, 0.506], doble: true }), "gris", "torso");
      for (const sg of [1, -1]) pon(T2(0.03, 0.004, 4.6).rotateY(Math.PI / 2).rotateX(sg > 0 ? 0 : Math.PI).translate(xf + 0.012, 1.27, sg * 0.062), "blanco", "torso", { suave: true });
      // el murciélago de la espalda: el marco tipo escudo, el cuerpo y las dos alas abiertas, de trencilla blanca
      pon(T2(0.1, 0.004, 6.283).rotateY(Math.PI / 2).scale(1, 0.85, 1.15).translate(xb - 0.014, 1.27, 0), "blanco", "torso", { suave: true });
      pon(Fm.esfera(T, [0.004, 0.03, 0.012], [xb - 0.014, 1.27, 0], { seg: [6, 5] }), "blanco", "torso");
      pon(Fm.esfera(T, [0.004, 0.011, 0.011], [xb - 0.014, 1.308, 0], { seg: [6, 5] }), "blanco", "torso");
      for (const sg of [1, -1]) { pon(new T.BoxGeometry(0.005, 0.006, 0.085).rotateX(sg * 0.18).translate(xb - 0.014, 1.292, sg * 0.047), "blanco", "torso");
        for (let k = 0; k < 3; k++) pon(T2(0.016, 0.003, 3.14).rotateY(Math.PI / 2).rotateX(Math.PI).translate(xb - 0.014, 1.268, sg * (0.022 + 0.032 * k)), "blanco", "torso", { suave: true }); }
      // el fleco de la rodillera, en su borde vertical
      for (let k = 0; k < 12; k++) pon(Fm.caja(T, [0.03, 0.005, 0.005], [cu.fondo + 0.05, 0.54 + 0.034 * k, -0.06]), "cafe", "cuerpo", { k: 0.5 });
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
