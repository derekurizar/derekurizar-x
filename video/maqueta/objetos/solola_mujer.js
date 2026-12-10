// Objeto «solola_mujer» (ficha: solola_mujer.json): una mujer kaqchikel de Sololá con su traje de DIARIO de hoy.
// Personaje de la biblioteca design/personajes/ (grupo pueblo). Su traje (design/personajes/trajes/solola_mujer.json) quedó
// «PARCIAL» y se dibuja por decisión del usuario (2026-12-10: «no los dejes fuera»; `personaje.parcial_aprobado`): el
// huipil sí tiene procedencia en Sololá —de mangas cosidas hasta el codo, largo y metido en el corte, de fondo oscuro con
// rayas a lo largo, el brocado solo en el tercio de arriba en hileras de bloques de un color con su figura, tres cuadros
// brocados en cada manga junto al hombro y el zigzag de la línea de hombros—; el corte (azul marino de franjas de jaspe,
// enrollado sin pliegues a media pantorrilla, con su randa horizontal) y la faja (un palmo, brocada) salen de fichas de
// museo que dicen «departamento de Sololá» sin nombrar el pueblo. Calzado y peinado, genéricos. Solo aparece cuando la
// voz o el lugar son Sololá.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const bloques = (nu, y0, alto) => (C) => { const cs = ["rosa", "verde", "azul", "naranja", "morado", "turquesa", "amarillo"].map(C), fondo = C("azul_marino"), bl = C("blanco");
    return (u, v, p) => { const gx = Math.floor(u * nu), gy = Math.floor((p[1] - y0) / alto), a = fr(u * nu) - 0.5, b = fr((p[1] - y0) / alto) - 0.5;
      if (Math.abs(a) > 0.42 || Math.abs(b) > 0.4) return fondo; return Math.abs(a) + Math.abs(b) < 0.2 ? bl : cs[Math.floor(h2(gx, gy) * cs.length)]; }; };
  const rayas = (C, TL, n) => TL.rayas([[5, C("azul_marino")], [1, C("turquesa").multiplyScalar(0.7)], [3, C("azul_marino")], [1, C("corinto")]], n);
  const huipil = (C, TL) => { const r = rayas(C, TL, 12), b = bloques(9, 1.24, 0.05)(C), z = TL.zigzag(C("morado"), C("naranja"), 30, 1.4, 0.03, 0.4);
    return (u, v, p) => (p[1] > 1.4 ? z(u, v, p) : p[1] > 1.24 ? b(u, v, p) : r(u, v, p)); };
  const manga = (C, TL) => { const r = rayas(C, TL, 5), b = bloques(2, 1.25, 0.05)(C); return (u, v, p) => (p[1] > 1.25 && p[1] < 1.4 && u > 0.05 && u < 0.45 ? b(u, v, p) : r(u, v, p)); };
  MAQ.OBJETOS.solola_mujer = MAQ.FIGURA.crear({
    cuerpo: "mujer",
    pelo: { estilo: "mono", color: "negro" },
    prendas: [
      { tipo: "falda", largo: 0.3, vuelo: 0, color: "azul_marino", celda: [0.005, 0.014], motivo: (C, TL) => { const n = C("azul_marino"), j = (u, v, p) => (h2(Math.floor(u * 80), Math.floor(p[1] / 0.024)) < 0.5 ? C("turquesa") : n);
        const base = (u, v, p) => { const x = fr(u * 6); return x < 0.5 ? n : x < 0.62 ? C("azul") : x < 0.8 ? j(u, v, p) : C("verde_oscuro"); }, randa = TL.franjas([[1, C("rosa")], [1, C("amarillo")], [1, C("verde")], [1, C("morado")]], 0.027, 0.72);
        return (u, v, p) => (p[1] > 0.72 && p[1] < 0.747 ? randa(u, v, p) : base(u, v, p)); } },
      { tipo: "camisa", manga: "codo", largo: 0.93, cuello: "ninguno", fondo: "azul_marino", color_manga: "azul_marino", celda: 0.008, motivo: huipil, motivo_manga: manga },
      { tipo: "faja", ancho: 0.1, y: 0.915, celda: 0.006, motivo: (C, TL) => TL.rombos(C("azul"), ["rosa", "amarillo", "turquesa"].map(C), 14, 0.05, 0.42) },
      { tipo: "calzado", estilo: "sandalias" },
    ],
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
