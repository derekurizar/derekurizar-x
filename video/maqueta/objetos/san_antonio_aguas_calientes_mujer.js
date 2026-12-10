// Objeto «san_antonio_aguas_calientes_mujer» (ficha: san_antonio_aguas_calientes_mujer.json): una mujer kaqchikel de San
// Antonio Aguas Calientes (Sacatepéquez) con su traje. Es una ANCIANA: según la fuente, hoy a diario lo usan solamente las
// ancianas. Personaje de la biblioteca design/personajes/ (grupo pueblo). Lo que lleva sale de su traje verificado
// (design/personajes/trajes/san_antonio_aguas_calientes_mujer.json): el huipil de fondo rojo, todo en franjas
// horizontales: las anchas de doble cara en hombros y pecho, con pájaros grandes (azul, amarillo, naranja), rosas rosadas,
// rojas y amarillas y hojas verdes, y entre ellas las guardas de zigzag grande y de rombos; la parte baja lisa con puntos
// blancos («mosquito»); el cuello en V con ribete verde; el corte hasta el tobillo de rayas verticales angostas y parejas
// (verde limón, verde esmeralda, morado, azul rey y negro) con rayas de jaspe intercaladas; y la faja ancha de fondo verde
// con rosas y pájaros. Sandalias comunes. Solo aparece cuando la voz o el lugar son San Antonio Aguas Calientes.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const flores = (C, fondo, nu, alto, y0) => { const fl = ["rosa", "rojo_vivo", "amarillo", "fucsia"].map(C), av = ["azul", "amarillo", "naranja"].map(C), hoja = C("verde");
    return (u, v, p) => { const gx = Math.floor(u * nu), gy = Math.floor((p[1] - y0) / alto), cx = fr(u * nu) - 0.5, cy = fr((p[1] - y0) / alto) - 0.5, d = Math.hypot(cx, cy);
      if (gx % 3 === 1) return Math.abs(cx) < 0.36 && Math.abs(cy) < 0.3 ? (cy > 0.05 && cx > 0.1 ? av[1] : av[(gx + gy) % 3 === 1 ? 2 : 0]) : fondo;   // el pájaro: su cuerpo y su cabeza
      return d < 0.36 ? (d < 0.1 ? C("amarillo") : fl[Math.floor(h2(gx, gy) * fl.length)]) : d < 0.48 && Math.abs(cx) > Math.abs(cy) ? hoja : fondo; }; };
  const huipil = (nu) => (C, TL) => { const ro = C("rojo"), f1 = flores(C, ro, nu, 0.075, 1.33), f2 = flores(C, ro, nu, 0.075, 1.185), z = (y0, c) => TL.zigzag(ro, c, nu * 2, y0, 0.03, 0.34), romb = TL.rombos(ro, ["amarillo", "verde", "azul", "blanco"].map(C), nu * 2, 0.03, 0.4);
    return (u, v, p) => { const y = p[1]; if (y > 1.33) return f1(u, v, p); if (y > 1.295) return z(1.295, C("amarillo"))(u, v, p); if (y > 1.26) return romb(u, v, p);
      if (y > 1.185) return f2(u, v, p); if (y > 1.15) return z(1.15, C("verde"))(u, v, p);
      return h2(Math.floor(u * nu * 5), Math.floor(y / 0.02)) < 0.1 ? C("blanco") : ro; }; };
  MAQ.OBJETOS.san_antonio_aguas_calientes_mujer = MAQ.FIGURA.crear({
    cuerpo: "anciana",
    pelo: { estilo: "trenza", color: "cano" },
    prendas: [
      { tipo: "falda", largo: 0.1, vuelo: 0, color: "verde", celda: [0.004, 0.016], seg: 56,
        motivo: (C) => { const cs = ["verde_claro", "verde", "morado", "azul", "negro"].map(C), b = C("blanco"), n = C("negro");
          return (u, v, p) => { const k = Math.floor(u * 28); return k % 6 === 5 ? (h2(k, Math.floor(p[1] / 0.024)) < 0.5 ? b : n) : cs[k % 5]; }; } },
      { tipo: "huipil", largo: 0.93, manga: 1.2, ancho: 0.055, color: "rojo", color_cuello: "verde", motivo: huipil(10), motivo_manga: huipil(3), celda: 0.007 },
      { tipo: "faja", ancho: 0.1, y: 0.915, celda: 0.006, motivo: (C) => flores(C, C("verde"), 14, 0.05, 0.915) },
      { tipo: "calzado", estilo: "sandalias" },
    ],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
