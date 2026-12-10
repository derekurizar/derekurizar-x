// Objeto «chichicastenango_mujer» (ficha: chichicastenango_mujer.json): una mujer k'iche' de Santo Tomás Chichicastenango
// (Quiché) con su traje de DIARIO. Personaje de la biblioteca design/personajes/ (grupo pueblo). Lo que lleva sale de su
// traje verificado (design/personajes/trajes/chichicastenango_mujer.json): el huipil corto y ancho de fondo oscuro, casi
// tapado de la cintura para arriba por un brocado denso de flores grandes con hojas donde domina el magenta, con el
// cuello redondo rodeado de picos negros (el sol); el corte envolvente y corto, a media pantorrilla, azul marino de
// líneas finas verticales, cruzado por dos randas bordadas de rayas de colores, una horizontal y una vertical; y la faja
// angosta de rayas blancas y negras con sus flecos. Zapato bajo negro. NO se dibujan los cuatro discos negros (las lunas:
// ceremoniales o antiguos) ni el huipil de tres lienzos (de cofradía). Solo aparece cuando la voz o el lugar son
// Chichicastenango.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const brocado = (nu) => (C) => { const fondo = C("corinto").multiplyScalar(0.55), hoja = C("verde"), fl = ["magenta", "magenta", "fucsia", "naranja", "azul", "amarillo"].map(C);
    return (u, v, p) => { if (p[1] < 1.0) return fondo; const gx = Math.floor(u * nu), gy = Math.floor(p[1] / 0.062), cx = fr(u * nu) - 0.5, cy = fr(p[1] / 0.062) - 0.5, d = Math.hypot(cx, cy);
      return d < 0.34 ? (d < 0.1 ? C("amarillo") : fl[Math.floor(h2(gx, gy) * fl.length)]) : d < 0.47 && Math.abs(cx) > Math.abs(cy) ? hoja : fondo; }; };
  const randa = (C, TL) => TL.franjas([[2, C("corinto")], [1, C("amarillo")], [2, C("magenta")], [1, C("verde")], [1, C("azul")]], 0.05, 0.38);
  const corte = (C, TL) => { const base = TL.rayas([[8, C("azul_marino")], [1, C("blanco")], [5, C("azul_marino")], [1, C("magenta")]], 5), r = randa(C, TL), vert = TL.rayas([[2, C("corinto")], [1, C("amarillo")], [2, C("magenta")], [1, C("verde")]], 40);
    return (u, v, p) => (p[1] > 0.4 && p[1] < 0.45 ? r(u, v, p) : u > 0.86 && u < 0.96 ? vert(u, v, p) : base(u, v, p)); };
  MAQ.OBJETOS.chichicastenango_mujer = MAQ.FIGURA.crear({
    cuerpo: "mujer",
    pelo: { estilo: "cola", color: "negro", cinta: "negro" },
    prendas: [
      { tipo: "falda", largo: 0.36, vuelo: 0, color: "azul_marino", motivo: corte, celda: [0.005, 0.012] },
      { tipo: "huipil", largo: 0.93, manga: 1.16, ancho: 0.06, color: "corinto", color_cuello: "azul", motivo: brocado(13), motivo_manga: brocado(5), celda: 0.007 },
      { tipo: "faja", ancho: 0.055, y: 0.93, celda: [0.02, 0.004], motivo: (C, TL) => TL.franjas([[1, C("blanco")], [1, C("negro")]], 0.016, 0.93) },
      { tipo: "calzado", estilo: "zapatos", color: "negro" },
    ],
    extra(ctx, pon, C, K) {   // el sol del cuello: los picos negros alrededor del escote; y los flecos de la faja
      const { T, Fm, cu } = K;
      for (let k = 0; k < 14; k++) { const a = 2 * Math.PI * k / 14, r0 = 0.076, r1 = 0.118;
        pon(Fm.malla(T, [{ c: [Math.sin(a) * r0 + 0.004, 1.452, Math.cos(a) * r0], rz: 0.016, rx: 0.004 }, { c: [Math.sin(a) * r1 + 0.004, 1.426 - 0.02 * Math.abs(Math.cos(a)), Math.cos(a) * r1 * 1.12], rz: 0.002, rx: 0.003 }],
          { seg: 4, lineal: true, lado: [Math.cos(a), 0, -Math.sin(a)], frente: [0, 1, 0], tapa0: true }), "negro", "torso"); }
      for (let k = 0; k < 7; k++) pon(Fm.caja(T, [0.006, 0.07, 0.006], [cu.fondo + 0.03, 0.89, -0.12 + 0.012 * k]), k % 2 ? "negro" : "blanco", "cuerpo");
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
