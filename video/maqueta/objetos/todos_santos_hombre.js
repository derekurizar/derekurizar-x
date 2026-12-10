// Objeto «todos_santos_hombre» (ficha: todos_santos_hombre.json): un hombre mam de Todos Santos Cuchumatán
// (Huehuetenango) con su traje de DIARIO. Personaje de la biblioteca design/personajes/ (grupo pueblo). Lo que lleva sale
// de su traje verificado (design/personajes/trajes/todos_santos_hombre.json: cada pieza con dos fuentes): la camisa de
// manga larga de rayas finas verticales lila sobre blanco, con sus bandas rojas a los lados de la abertura y en la
// espalda, las tapas rojas de las bolsas y los puños brocados; el cuello muy grande, caído sobre los hombros, brocado en
// hileras de zigzag y rombos; el pantalón rojo oscuro al tobillo con rayas blancas delgadas; el sobrepantalón corto de
// lana negra, abierto al frente de las piernas, con su panel de botones blancos y su ribete azul; la faja blanca de
// rayas rojas; y el sombrero pequeño de palma, de copa baja y ala plana, con su cinta ancha azul. Zapato común de cuero
// (ningún calzado propio quedó verificado). NO se dibuja el morral ni el capixay (sin verificar) ni lo de la fiesta
// (plumas, cintas y pañuelos de los jinetes). Solo aparece cuando la voz o el lugar son Todos Santos.
(function (MAQ) {
  const brocado = (C, TL) => {
    const f = C("corinto"), cs = ["verde", "morado", "magenta", "turquesa"].map(C);
    return TL.porAltura([[1.3, 1.322, TL.zigzag(f, C("turquesa"), 20, 1.3, 0.022, 0.38)], [1.322, 1.352, TL.rombos(f, cs, 22, 0.03, 0.4)], [1.33, 1.352, TL.zigzag(f, C("verde"), 20, 1.33, 0.022, 0.38)], [1.352, 1.4, TL.rombos(f, cs, 16, 0.048, 0.42)],
      [1.4, 1.42, TL.zigzag(f, C("magenta"), 20, 1.4, 0.02, 0.38)], [1.42, 1.46, TL.rombos(f, cs, 12, 0.04, 0.42)]], f);
  };
  MAQ.OBJETOS.todos_santos_hombre = MAQ.FIGURA.crear({
    cuerpo: "hombre",
    pelo: { estilo: "corto", color: "negro" },
    siempre: ["sombrero"], alto_extra: 0.05,
    prendas: [
      { tipo: "pantalon", color: "rojo_oscuro", fondo: "rojo_oscuro", seg: 64, sub: 2, motivo: (C, TL) => TL.rayas([[7, C("rojo_oscuro")], [1, C("blanco")]], 8) },
      { tipo: "camisa", manga: "larga", largo: 0.93, cuello: "ninguno", fondo: "lila_claro", color_manga: "lila_claro", seg: 96, sub: 2,
        motivo: (C, TL) => { const banda = TL.rayas([[3, C("rojo")], [1, C("rojo_oscuro")]], 192), fino = TL.rayas([[1, C("blanco")], [1, C("lila")]], 48);
          return TL.porVuelta([[0.458, 0.49, banda], [0.51, 0.542, banda], [0.49, 0.51, () => C("blanco")], [0.984, 1.01, banda], [0, 0.016, banda]], fino); },
        motivo_manga: (C, TL) => TL.rayas([[1, C("blanco")], [1, C("lila")]], 48) },
      { tipo: "faja", ancho: 0.075, y: 0.925, celda: [0.02, 0.005], motivo: (C, TL) => TL.franjas([[2, C("blanco")], [2, C("rojo")], [1, C("blanco")]], 0.038, 0.925) },
      { tipo: "sombrero", ala: 0.165, copa: 0.09, alto: 0.09, color: "palma", caida: 0.004 },
      { tipo: "calzado", estilo: "zapatos", color: "cuero_oscuro" },
    ],
    extra(ctx, pon, C, K) {
      const { T, Fm, TL, cu, tela } = K, F = MAQ.FIGURA, h = 0.02;
      // el cuello grande: cae sobre los hombros, abierto al frente
      tela({ motivo: brocado, celda: 0.006 }, [[1.3, cu.hombro + 0.056, [cu.fondo + 0.044, cu.fondo + 0.046]], [1.39, cu.hombro * 0.95 + 0.026, [0.114, 0.118]], [1.452, 0.09, [0.082, 0.086]], [1.488, 0.064, [0.064, 0.068]]],
        "torso", { arco: [0.535, 1.465], doble: true });
      // las tapas de las bolsas del pecho, de la tela roja de las bandas
      for (const a of [[0.55, 0.64], [0.36, 0.45]]) pon(Fm.malla(T, F.entre(F.aTorso(cu, 0.017), 1.225, 1.262), { seg: 4, arco: a, doble: true }), "rojo", "torso");
      // los puños brocados
      for (const [s, sg] of [["d", 1], ["i", -1]]) tela({ celda: 0.005, motivo: (C2, TL2) => TL2.rombos(C2("corinto"), ["verde", "morado", "magenta"].map(C2), 8, 0.03, 0.42) },
        [[F.MUNECA + 0.022, cu.brazo * 0.62 + 0.012, cu.brazo * 0.6 + 0.012, 0, sg * F.HZ], [F.MUNECA + 0.066, cu.brazo * 0.66 + 0.012, cu.brazo * 0.66 + 0.012, 0, sg * F.HZ]], "antebrazo_" + s, { lineal: true });
      // el sobrepantalón de lana negra: la cintura y la cadera, la espalda y los costados hasta medio muslo, y el panel
      // del frente; el frente de cada pierna queda abierto y deja ver el pantalón rojo
      const an = (y, mas = 0) => [y, cu.cadera + 0.03 + mas, [cu.fondo + 0.036 + mas, cu.fondo + 0.042 + mas]];
      const cint = [0.955, cu.cintura + 0.034, [cu.fondo + 0.02, cu.fondo + 0.022]];
      pon(Fm.malla(T, [an(0.6), an(0.74), an(0.87), cint], { seg: 22, arco: [0.665, 1.335], doble: true }), "negro", "cuerpo");
      pon(Fm.malla(T, [an(0.865), cint], { seg: 12, arco: [0.33, 0.67], doble: true }), "negro", "cuerpo");
      pon(Fm.malla(T, [an(0.66, 0.004), an(0.78, 0.004), an(0.87, 0.004)], { seg: 5, arco: [0.445, 0.555], doble: true }), "negro", "cuerpo");
      for (const a of [[0.437, 0.447], [0.553, 0.563]]) pon(Fm.malla(T, [an(0.66, 0.007), an(0.78, 0.007), an(0.9, 0.007)], { seg: 2, arco: a, doble: true }), "azul", "cuerpo");
      for (const u of [0.475, 0.525]) for (let k = 0; k < 3; k++) { const y = 0.9 - 0.045 * k, a = -Math.PI / 2 + 2 * Math.PI * u;
        pon(Fm.esfera(T, 0.009, [Math.sin(a) * (cu.fondo + 0.045), y, Math.cos(a) * (cu.cadera + 0.036)], { seg: [6, 4] }), "blanco", "cuerpo"); }
      for (const sg of [1, -1]) pon(Fm.caja(T, [0.012, 0.07, 0.035], [cu.fondo + 0.04, 0.63, sg * 0.05]), "azul", "cuerpo");
      // la cinta del sombrero: ancha, cubre casi toda la copa, tejida en azul con líneas claras, con una punta que cuelga
      tela({ celda: [0.01, 0.006], motivo: (C2, TL2) => TL2.franjas([[3, C2("azul_violeta")], [1, C2("blanco")]], 0.022, 1.69) },
        [[1.695, 0.104, 0.112], [1.762, 0.098, 0.106]], "sombrero", { lineal: true });
      pon(Fm.caja(T, [0.01, 0.07, 0.03], [-0.108, 1.672, 0.03], -0.25), "azul_violeta", "sombrero");
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
