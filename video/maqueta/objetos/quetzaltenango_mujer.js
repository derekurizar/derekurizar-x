// Objeto «quetzaltenango_mujer» (ficha: quetzaltenango_mujer.json): una mujer k'iche' de Quetzaltenango con su traje.
// Personaje de la biblioteca design/personajes/ (grupo pueblo). Su traje (design/personajes/trajes/quetzaltenango_mujer.json)
// quedó «PARCIAL» y se dibuja por decisión del usuario (2026-12-10: «no los dejes fuera»; `personaje.parcial_aprobado`):
// el huipil y el corte están descritos por museo con piezas de 1950–1970 (el huipil de diario de hoy no está claro): el
// huipil de tres lienzos unidos por dos randas verticales bordadas, de fondo crema, con el brocado en hileras de figuras
// pequeñas donde dominan el amarillo y el morado, cerrado abajo por una franja de cuadritos verde y blanco, el cuello
// cuadrado con su tira de rosas y los hombros de terciopelo azul marino con ribete amarillo; y el corte PLEGADO, de
// pliegues menudos y vuelo hasta media pantorrilla, negro con franjas delgadas de jaspe claro y una randa vertical al
// frente. La faja queda oculta y no se dibuja; calzado y peinado, genéricos. Solo aparece cuando la voz o el lugar son
// Quetzaltenango.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const huipil = (nu) => (C, TL) => { const cr = C("crudo"), cs = ["amarillo", "morado", "amarillo", "morado", "magenta", "verde", "azul", "rosa"].map(C), randa = TL.franjas([[1, C("amarillo")], [1, C("morado")], [1, C("rojo")]], 0.03);
    return (u, v, p) => { const y = p[1];
      if (y > 1.405) return C("azul_marino");                                   // los hombros de terciopelo
      if (y > 1.395) return C("amarillo");
      if (nu > 4 && ((u > 0.375 && u < 0.405) || (u > 0.595 && u < 0.625) || (u > 0.095 && u < 0.125) || (u > 0.875 && u < 0.905))) return randa(u, v, p);   // las randas que unen los lienzos
      if (y < 1.08) return cr;
      if (y < 1.1) return (Math.floor(u * nu * 4) + Math.floor(y / 0.01)) % 2 ? C("verde") : C("blanco");
      const n2 = nu * 2, a = fr(u * n2) - 0.5, b = fr(y / 0.045) - 0.5, fila = Math.floor(y / 0.045);
      return Math.abs(a) + Math.abs(b) < 0.36 ? cs[(fila * 3 + Math.floor(u * n2)) % cs.length] : cr; }; };
  MAQ.OBJETOS.quetzaltenango_mujer = MAQ.FIGURA.crear({
    cuerpo: "mujer",
    pelo: { estilo: "trenza", color: "negro" },
    prendas: [
      { tipo: "falda", largo: 0.3, vuelo: 0.13, pliegues: 26, talle: 0.96, color: "negro", celda: [0.005, 0.016],
        motivo: (C, TL) => { const n = C("negro"), cl = C("celeste"), randa = TL.franjas([[1, C("amarillo")], [1, C("morado")], [1, C("rojo")], [1, C("verde")]], 0.03);
          return (u, v, p) => (u > 0.44 && u < 0.5 ? randa(u, v, p) : fr(u * 14) < 0.12 && h2(Math.floor(u * 14), Math.floor(p[1] / 0.022)) < 0.6 ? cl : n); } },
      { tipo: "huipil", largo: 0.93, manga: 1.26, ancho: 0.05, color: "crudo", color_cuello: "rojo", motivo: huipil(10), motivo_manga: (C) => (u, v, p) => (p[1] < 1.285 ? C("amarillo") : C("azul_marino")), celda: 0.0075 },
      { tipo: "calzado", estilo: "sandalias" },
    ],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
