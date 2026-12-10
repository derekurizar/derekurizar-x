// Objeto «santa_catarina_palopo_mujer» (ficha: santa_catarina_palopo_mujer.json): una mujer kaqchikel de Santa Catarina
// Palopó (Sololá) con su traje de DIARIO de hoy, el azul (el rojo de antes lo llevan sobre todo las mayores). Personaje de
// la biblioteca design/personajes/ (grupo pueblo). Lo que lleva sale de su traje verificado
// (design/personajes/trajes/santa_catarina_palopo_mujer.json): el huipil de fondo azul casi tapado por un brocado
// geométrico denso en franjas horizontales (zigzag y rombos en azul, turquesa y verde, con morado y toques de rosado,
// rojo y naranja), con el cuello redondo de triángulos rojos, metido en el corte; el corte negro de columnas verticales de
// figuritas de colores separadas por líneas finas; la faja azul turquesa brocada; y el tocado: un paño liso torcido y
// enrollado con el pelo como turbante grueso, anudado al frente. Sandalias comunes (ningún calzado quedó verificado). No
// se dibuja el perraje (opcional). Solo aparece cuando la voz o el lugar son Santa Catarina Palopó.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const huipil = (nu) => (C, TL) => { const az = C("azul_cobalto"), osc = C("azul_marino"), cs = ["turquesa", "verde", "morado", "turquesa", "rosa", "naranja", "azul"].map(C);
    return (u, v, p) => { const y = p[1]; if (y > 1.425) return (Math.floor(u * nu * 3) % 2 ? C("rojo_vivo") : az);
      const f = Math.floor(y / 0.044), b = fr(y / 0.044);
      if (b < 0.1) return osc;
      if (f % 2) { const t = Math.abs(fr(u * nu * 2) - 0.5) * 2; return Math.abs(b - 0.1 - t * 0.8) < 0.2 ? C(f % 4 === 1 ? "turquesa" : "verde") : az; }
      const a = fr(u * nu) - 0.5, bb = (b - 0.55); return Math.abs(a) + Math.abs(bb) < 0.4 ? cs[(f + Math.floor(u * nu)) % cs.length] : az; }; };
  const corte = (C) => { const n = C("negro"), li = C("gris_oscuro"), cs = ["turquesa", "rosa", "amarillo", "verde", "morado", "blanco"].map(C);
    return (u, v, p) => { const a = fr(u * 6), k = Math.floor(u * 6), g = Math.floor(p[1] / 0.05), b = fr(p[1] / 0.05) - 0.5;
      if (a < 0.07 || a > 0.93) return li; return Math.abs(a - 0.5) < 0.2 && Math.abs(b) < 0.26 && Math.abs(a - 0.5) + Math.abs(b) * 0.6 < 0.24 ? cs[Math.floor(h2(k, g) * cs.length)] : n; }; };
  MAQ.OBJETOS.santa_catarina_palopo_mujer = MAQ.FIGURA.crear({
    cuerpo: "mujer",
    pelo: { estilo: "recogido", color: "negro" }, alto_extra: 0.05,
    prendas: [
      { tipo: "falda", largo: 0.32, vuelo: 0, color: "negro", motivo: corte, celda: [0.005, 0.008] },
      { tipo: "huipil", largo: 0.93, manga: 1.2, ancho: 0.06, color: "azul_cobalto", color_cuello: "morado", motivo: huipil(12), motivo_manga: huipil(4), celda: 0.007 },
      { tipo: "faja", ancho: 0.08, y: 0.925, celda: 0.006, motivo: (C, TL) => TL.rombos(C("turquesa"), ["azul", "verde", "azul_marino"].map(C), 16, 0.04, 0.42) },
      { tipo: "calzado", estilo: "sandalias" },
    ],
    extra(ctx, pon, C, K) {   // el tocado: el paño torcido y enrollado con el pelo, anudado al frente
      const { T, Fm } = K;
      pon(new T.TorusGeometry(0.1, 0.046, 10, 24).rotateX(Math.PI / 2).rotateZ(-0.12).translate(0.004, 1.695, 0), "verde_oscuro", "cabeza", { suave: true });
      pon(new T.TorusGeometry(0.1, 0.03, 8, 24).rotateX(Math.PI / 2).rotateZ(-0.05).translate(0.0, 1.725, 0), "verde_oscuro", "cabeza", { suave: true, k: 0.86 });
      pon(Fm.esfera(T, [0.04, 0.045, 0.05], [0.14, 1.69, 0], { seg: [8, 6] }), "verde_oscuro", "cabeza", { k: 0.9 });
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
