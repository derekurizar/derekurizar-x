// Objeto «santiago_atitlan_mujer» (ficha: santiago_atitlan_mujer.json): una mujer tz'utujil de Santiago Atitlán (Sololá)
// con su traje de DIARIO de hoy. Personaje de la biblioteca design/personajes/ (grupo pueblo). Lo que lleva sale de su
// traje verificado (design/personajes/trajes/santiago_atitlan_mujer.json: cada pieza con dos fuentes): el huipil ancho
// y sin mangas, que cae hasta arriba del codo y va metido en el corte, de fondo lila con su cuadrícula de rayas moradas
// verticales cruzadas por líneas brocadas, un pájaro pequeño bordado en cada casilla y el cuello rodeado de flores
// grandes (rojas, rosadas, naranjas, azules y lilas, con hojas verdes) que bajan a los hombros; el corte enrollado como
// tubo, sin pliegues, hasta el tobillo, de franjas verticales que alternan color liso e hileras de jaspe; y la faja
// angosta y oscura que hoy muchas usan. SIN tocoyal: hoy solo lo llevan ancianas y cofradías. Sandalias comunes: ningún
// calzado quedó verificado. No se dibuja el perraje (opcional) ni lo ceremonial. Solo aparece cuando la voz o el lugar son
// Santiago Atitlán.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  // el huipil: la cuadrícula (rayas moradas a lo largo, líneas brocadas a lo ancho), un pájaro por casilla y las flores del cuello
  const huipil = (nu) => (C) => {
    const fondo = C("lila_claro"), raya = C("morado"), linea = C("lila"), aves = [C("rojo"), C("corinto"), C("morado")], hoja = C("verde"), flores = ["rojo_vivo", "rosa", "naranja", "azul", "lila", "fucsia"].map(C);
    return (u, v, p) => {
      if (p[1] > 1.355) {                                   // las flores grandes, con sus hojas, alrededor del cuello y sobre los hombros
        const gx = Math.floor(u * 16), gy = Math.floor(p[1] / 0.05), cx = fr(u * 16) - 0.5, cy = fr(p[1] / 0.05) - 0.5, d = Math.hypot(cx, cy);
        return d < 0.36 ? (d < 0.1 ? C("amarillo") : flores[Math.floor(h2(gx, gy) * flores.length)]) : hoja;
      }
      const a = fr(u * nu), b = fr(p[1] / 0.05);
      if (a < 0.14) return raya;
      if (b < 0.12) return linea;
      const ax = (a - 0.14) / 0.86 - 0.5, by = (b - 0.12) / 0.88 - 0.5;                    // el pájaro: un cuerpo y su pico
      if (Math.abs(ax) < 0.16 && Math.abs(by) < 0.2) return aves[Math.floor(h2(Math.floor(u * nu), Math.floor(p[1] / 0.05)) * 3)];
      return fondo;
    };
  };
  // el corte: franjas verticales que alternan color liso e hileras de jaspe
  const corte = (C, TL) => { const a = C("turquesa"), n = C("negro"), b = C("blanco"), v = C("verde_oscuro"), jas = (u, v2, p) => (h2(Math.floor(u * 70), Math.floor(p[1] / 0.022 + h2(Math.floor(u * 70), 3) * 2)) < 0.46 ? b : n);   // el jaspe: trazos blancos cortos, corridos de un hilo a otro
    return (u, v2, p) => { const x = fr(u * 5); return x < 0.3 ? a : x < 0.42 ? n : x < 0.72 ? jas(u, v2, p) : x < 0.84 ? n : v; }; };
  MAQ.OBJETOS.santiago_atitlan_mujer = MAQ.FIGURA.crear({
    cuerpo: "mujer",
    pelo: { estilo: "trenza", color: "negro" },
    prendas: [
      { tipo: "falda", largo: 0.1, vuelo: 0, color: "turquesa", motivo: corte, celda: [0.006, 0.014] },
      { tipo: "huipil", largo: 0.93, manga: 1.2, ancho: 0.06, color: "lila_claro", color_cuello: "morado", motivo: huipil(22), motivo_manga: huipil(8), celda: 0.007 },
      { tipo: "faja", ancho: 0.04, y: 0.935, color: "negro" },
      { tipo: "calzado", estilo: "sandalias" },
    ],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
