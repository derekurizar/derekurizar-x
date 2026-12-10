// Objeto «patzun_mujer» (ficha: patzun_mujer.json): una mujer kaqchikel de Patzún (Chimaltenango) con su traje de DIARIO.
// Personaje de la biblioteca design/personajes/ (grupo pueblo). Su traje (design/personajes/trajes/patzun_mujer.json) quedó
// «PARCIAL» solo porque no hay foto libre de la faja, y se dibuja por decisión del usuario (2026-12-10;
// `personaje.parcial_aprobado`): el huipil rojo de dos lienzos unidos por una randa vertical bordada, con sus grupos de
// listas finas verticales de colores separados por rojo liso, que cubre el brazo hasta cerca del codo y va metido en el
// corte, con el bordado de hoy alrededor del cuello: flores rosadas y fucsia con hojas que llenan pecho y hombros; el
// corte negro de cuadrícula de hilos blancos; y la faja roja angosta de listas amarillas y negras con franjas de brocado
// geométrico, modelada con la descripción concordante de dos museos. Calzado y peinado, genéricos. Solo aparece cuando la
// voz o el lugar son Patzún.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const huipil = (nu) => (C, TL) => { const ro = C("rojo"), ls = ["azul", "verde", "amarillo", "blanco", "naranja", "morado"].map(C), fl = ["rosa", "fucsia", "rosa", "magenta"].map(C), hoja = C("verde"), randa = TL.franjas([[1, C("amarillo")], [1, C("verde")], [1, C("morado")], [1, C("azul")]], 0.04);
    return (u, v, p) => { const y = p[1];
      if (nu > 5 && (Math.abs(u - 0.5) < 0.012 || u < 0.012 || u > 0.988)) return randa(u, v, p);            // la randa que une los dos lienzos
      if (y > 1.29) { const n2 = nu * 1.4, gx = Math.floor(u * n2), gy = Math.floor(y / 0.058), cx = fr(u * n2) - 0.5, cy = fr(y / 0.058) - 0.5, d = Math.hypot(cx, cy);
        return d < 0.36 ? (d < 0.1 ? C("amarillo") : fl[Math.floor(h2(gx, gy) * fl.length)]) : d < 0.49 && Math.abs(cx) > Math.abs(cy) ? hoja : ro; }
      const a = fr(u * nu); return a < 0.3 ? ls[Math.floor(a / 0.05) % ls.length] : ro; }; };
  MAQ.OBJETOS.patzun_mujer = MAQ.FIGURA.crear({
    cuerpo: "mujer",
    pelo: { estilo: "trenza", color: "negro" },
    prendas: [
      { tipo: "falda", largo: 0.22, vuelo: 0, color: "negro", celda: [0.006, 0.009], motivo: (C, TL) => TL.cuadros(C("negro"), C("blanco"), C("blanco"), 16, 0.036, 0.12) },
      { tipo: "huipil", largo: 0.93, manga: 1.16, ancho: 0.07, color: "rojo", color_cuello: "verde", motivo: huipil(12), motivo_manga: huipil(4), celda: 0.008 },
      { tipo: "faja", ancho: 0.075, y: 0.925, celda: 0.005, motivo: (C, TL) => TL.porAltura([[0.95, 0.978, TL.zigzag(C("rojo"), C("amarillo"), 26, 0.95, 0.028, 0.34)]], TL.franjas([[4, C("rojo")], [1, C("amarillo")], [1, C("negro")]], 0.024, 0.925)) },
      { tipo: "calzado", estilo: "sandalias" },
    ],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
