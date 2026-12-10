// Objeto «coban_mujer» (ficha: coban_mujer.json): una mujer q'eqchi' de Cobán (Alta Verapaz) con su traje de DIARIO.
// Personaje de la biblioteca design/personajes/ (grupo pueblo). Lo que lleva sale de su traje verificado
// (design/personajes/trajes/coban_mujer.json): el huipil corto, muy ancho y suelto, por fuera del corte, que cae a la cadera
// y tapa la cintura, blanco liso, con una banda bordada multicolor alrededor del cuello y otra más angosta en el borde de
// cada manga; y el corte PLEGADO (no envuelto), fruncido en la cintura y con mucho vuelo, azul marino con su cuadrícula
// menuda de líneas finas blancas y una franja clara cerca del ruedo. Sin faja a la vista (lo que ciñe el corte es un cordón
// que el huipil tapa). Sandalias oscuras. NO se dibuja el huipil calado de telar (pikb'il) ni el tupuy: hoy son de
// ceremonia. Solo aparece cuando la voz o el lugar son Cobán.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const banda = (C) => { const cs = ["rojo", "rosa", "amarillo", "verde", "azul", "morado"].map(C); return (u, v, p, iu) => cs[Math.floor(fr(u * 5) * cs.length)]; };
  MAQ.OBJETOS.coban_mujer = MAQ.FIGURA.crear({
    cuerpo: "mujer",
    pelo: { estilo: "trenza", color: "negro" },
    prendas: [
      { tipo: "falda", largo: 0.2, vuelo: 0.14, pliegues: 22, talle: 0.96, color: "azul_marino", celda: [0.005, 0.01],
        motivo: (C, TL) => TL.porAltura([[0.2, 0.31, TL.franjas([[2, C("celeste")], [1, C("blanco")], [2, C("azul")]], 0.036, 0.2)]], TL.cuadros(C("azul_marino"), C("blanco"), C("blanco"), 34, 0.022, 0.2)) },
      { tipo: "huipil", largo: 0.8, manga: 1.14, ancho: 0.075, holgura: 0.03, suelto: 0.075, color: "blanco", color_cuello: "negro", celda: 0.011,
        motivo: (C) => { const b = banda(C), bl = C("blanco"); return (u, v, p, iu) => (p[1] > 1.375 ? b(u, v, p, iu) : bl); },
        motivo_manga: (C) => { const b = banda(C), bl = C("blanco"); return (u, v, p, iu) => (p[1] < 1.185 ? b(u, v, p, iu) : bl); } },
      { tipo: "calzado", estilo: "sandalias", color: "cuero_oscuro" },
    ],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
