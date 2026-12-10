// Objeto «san_juan_atitan_hombre» (ficha: san_juan_atitan_hombre.json): un hombre mam de San Juan Atitán (Huehuetenango)
// con su traje de DIARIO. Personaje de la biblioteca design/personajes/ (grupo pueblo). Su traje
// (design/personajes/trajes/san_juan_atitan_hombre.json) quedó «PARCIAL» porque no hay foto libre del capixay, y se dibuja
// por decisión del usuario (2026-12-10; `personaje.parcial_aprobado`): la camisa roja de rayas blancas finas, de manga
// larga, con bandas de brocado geométrico en el codo, el puño y el cuello; el pantalón blanco, holgado y liso, a media
// pantorrilla; el capixay, la sobretúnica de lana café oscuro que entra por la cabeza, abierta a los costados, con fleco
// abajo y sus dos mangas falsas largas y estrechas colgando a la espalda, modelado con la descripción de dos museos; la
// faja roja ancha que lo ciñe; el sombrero de paja de copa baja y ala plana con su cinta negra ancha de ribete fucsia; el
// morral cruzado de diseños geométricos; y las sandalias de cuero con talonera. Solo aparece cuando la voz o el lugar son
// San Juan Atitán.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const banda = (C, TL, y0) => TL.zigzag(C("rojo"), C("amarillo"), 10, y0, 0.03, 0.36);
  MAQ.OBJETOS.san_juan_atitan_hombre = MAQ.FIGURA.crear({
    cuerpo: "hombre",
    pelo: { estilo: "corto", color: "negro" }, siempre: ["sombrero"], alto_extra: 0.07,
    prendas: [
      { tipo: "pantalon", color: "crudo", largo: "pescador", holgura: 0.024, bolsas: false },
      { tipo: "camisa", manga: "larga", largo: 0.9, cuello: "ninguno", fondo: "rojo", color_manga: "rojo", seg: 80, celda: [0.004, 0.006],
        motivo: (C, TL) => { const r = TL.rayas([[4, C("rojo")], [1, C("blanco")]], 16), v = ["verde", "amarillo", "rosa", "morado"].map(C); return (u, v2, p) => (p[1] > 1.4 ? v[Math.floor(u * 24) % 4] : r(u, v2, p)); },
        motivo_manga: (C, TL) => { const r = TL.rayas([[4, C("rojo")], [1, C("blanco")]], 16), v = ["verde", "amarillo", "rosa", "morado"].map(C);
          return (u, v2, p) => ((p[1] > 1.07 && p[1] < 1.13) || p[1] < 0.93 ? v[(Math.floor(u * 12) + Math.floor(p[1] / 0.02)) % 4] : r(u, v2, p)); } },
      { tipo: "sombrero", ala: 0.165, copa: 0.09, alto: 0.1, color: "paja", caida: 0.004 },
      { tipo: "morral", color: "blanco", color_correa: "rojo", celda: 0.007, motivo: (C, TL) => TL.rombos(C("blanco"), ["verde", "rosa", "azul"].map(C), 5, 0.05, 0.42) },
      { tipo: "calzado", estilo: "caites", color: "cuero" },
    ],
    extra(ctx, pon, C, K) {
      const { T, Fm, cu, tela } = K, F = MAQ.FIGURA, h = 0.04, cafe = C("cafe").multiplyScalar(0.5);
      // el capixay: el paño de adelante y el de atrás, unidos en los hombros y abiertos a los costados, con su fleco
      const A = F.aTorso(cu, h), pano = F.entre(A, 0.86, 1.44); pano.unshift([0.54, cu.cadera + h + 0.03, [cu.fondo + h + 0.03, cu.fondo + h + 0.035]]);
      for (const arco of [[0.31, 0.69], [0.81, 1.19]]) pon(Fm.malla(T, pano, { seg: 14, arco, doble: true }), cafe, "torso");
      pon(Fm.malla(T, F.entre(A, 1.36, 1.452), { seg: 20 }), cafe, "torso");
      for (let k = 0; k < 13; k++) for (const sx of [1, -1]) pon(Fm.caja(T, [0.006, 0.05, 0.008], [sx * (cu.fondo + h + 0.03), 0.515, -0.15 + 0.025 * k]), cafe, "torso", { k: 0.8 });
      // las dos mangas falsas, largas y estrechas, echadas a la espalda
      for (const sg of [1, -1]) pon(Fm.malla(T, [{ c: [-0.05, 1.43, sg * 0.17], rz: 0.03, rx: 0.02 }, { c: [-(cu.fondo + h + 0.02), 1.3, sg * 0.13], rz: 0.028, rx: 0.016 }, { c: [-(cu.fondo + h + 0.035), 1.0, sg * 0.1], rz: 0.024, rx: 0.014 }], { seg: 6, tapa0: true, tapa1: true, frente: [1, 0, 0] }), cafe, "torso", { k: 0.85 });
      // la faja roja ancha que ciñe el capixay, con sus bandas de color en las puntas
      tela({ celda: [0.02, 0.006], motivo: (C2, TL2) => TL2.porAltura([[0.9, 0.925, TL2.franjas([[1, C2("amarillo")], [1, C2("verde")]], 0.012, 0.9)]], C2("rojo")) },
        F.entre(F.aTorso(cu, h + 0.012), 0.9, 1.05), "torso", { lineal: true });
      // la cinta negra ancha del sombrero, con su ribete fucsia
      pon(Fm.malla(T, [[1.695, 0.104, 0.112], [1.755, 0.099, 0.107]], { seg: 20, lineal: true }), "negro", "sombrero");
      pon(Fm.malla(T, [[1.755, 0.1, 0.108], [1.766, 0.098, 0.106]], { seg: 20, lineal: true }), "fucsia", "sombrero");
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
