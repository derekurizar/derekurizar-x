// Objeto «migrante_mujer» (ficha: migrante_mujer.json): una mujer que viaja (la migración, la ruta, la frontera, el tren):
// el pelo recogido, un suéter de manga larga (el color de la instancia), pantalón de lona, tenis y una MOCHILA MEDIANA a la
// espalda (un color por instancia: `tinte2`); en algunas instancias lleva a su HIJO PEQUEÑO A LA CADERA izquierda, sentado
// en su antebrazo, con un brazo al hombro de ella. Personaje de la biblioteca design/personajes/ (grupo ladino / mestizo,
// por papel: P1); su tono de piel es el de la instancia (P2) y el del niño, el mismo. Genérico: sin huipil ni corte (no es
// de un pueblo dicho), sin marca ni rótulo, sin persona real. Cuerpo, vestuario y poses del kit figura (las de `persona`).
// El niño sale de pie o caminando (de_pie, caminar, hablar): pose `nino: 1` lo pide y `nino: 0` lo quita;
// sin `nino`, ≈ 4 de cada 10. La mochila se apaga cuando es el asiento (`sentado` con `sobre_mochila: 1`) o al acostarse; `carga: 0` la quita (una multitud apretada).
(function (MAQ) {
  const F = MAQ.FIGURA;
  const S = [0.13, 1.15, -0.3];                    // dónde se sienta el niño: en el antebrazo izquierdo de ella
  const LIBRES = ["de_pie", "caminar", "hablar"];
  MAQ.OBJETOS.migrante_mujer = F.crear({
    cuerpo: "mujer", pelo: { estilo: "mono", color: "negro" }, alto_extra: 0.03,
    tintes: ["rosa", "lila", "celeste", "corinto", "gris", "verde", "mostaza", "morado", "beige"],
    tintes2: ["gris_oscuro", "negro", "azul_marino", "cafe", "verde_oscuro", "morado"],
    grupos: { carga: { pivote: [-0.2, 1.2, 0], padre: "torso" }, nino: { pivote: [S[0], S[1], S[2]], padre: "torso" } },
    prendas: [{ tipo: "pantalon", color: "mezclilla_oscura" }, { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.84, cuello: "redondo" },
      { tipo: "calzado", estilo: "tenis", color: "gris", color2: "blanco" }, { tipo: "mochila", tamano: "mediana", grupo: "carga" }],
    extra(ctx, pon, C, K) {
      const { T, Fm } = K, g = "nino", ropa = "rojo", pan = "mezclilla", [x, y, z] = S;
      // el NIÑO (≈ 2 años) sentado de lado, de frente a ella: la cadera, el torso, el cuello y la cabeza con su pelo
      pon(Fm.esfera(T, [0.08, 0.06, 0.065], [x, y + 0.03, z], { seg: [12, 8] }), pan, g);
      pon(Fm.malla(T, [[y + 0.03, 0.062, 0.082, x, z], [y + 0.15, 0.06, 0.084, x, z], [y + 0.25, 0.058, 0.088, x, z], [y + 0.285, 0.035, 0.05, x, z]], { seg: 14, tapa1: true }), ropa, g);
      pon(Fm.malla(T, [[y + 0.27, 0.026, 0.026, x, z], [y + 0.32, 0.026, 0.026, x, z]], { seg: 10, lineal: true }), "piel", g);
      pon(Fm.esfera(T, [0.082, 0.088, 0.08], [x, y + 0.39, z], { seg: [16, 12] }), "piel", g);
      pon(Fm.esfera(T, [0.086, 0.092, 0.085], [x, y + 0.395, z - 0.006], { seg: [16, 10], deforma: (q) => (q[1] < 0.02 - 0.06 * Math.max(0, -q[2] / 0.085) ? [q[0] * 0.93, 0.02 - 0.06 * Math.max(0, -q[2] / 0.085), q[2] * 0.93] : q) }), "negro", g);
      // las piernas a horcajadas sobre la cadera de ella: una por delante, otra por detrás; los zapatos
      for (const [dx, xk, xf] of [[0.055, 0.25, 0.26], [-0.055, 0.03, 0.02]]) {
        pon(Fm.malla(T, [{ c: [x + dx, y + 0.02, z], rz: 0.034, rx: 0.034 }, { c: [(x + dx + xk) / 2, y + 0.02, z + 0.06], rz: 0.032, rx: 0.032 }, { c: [xk, y + 0.0, -0.205], rz: 0.028, rx: 0.028 },
          { c: [xf, y - 0.1, -0.19], rz: 0.025, rx: 0.025 }, { c: [xf, y - 0.17, -0.185], rz: 0.022, rx: 0.022 }], { seg: 10, tapa0: true }), pan, g);
        pon(Fm.esfera(T, [0.045, 0.026, 0.03], [xf + 0.015, y - 0.19, -0.18], { seg: [8, 6] }), "blanco", g);
      }
      // los brazos: uno al hombro de ella, el otro suelto a su costado; las manos
      pon(Fm.malla(T, [{ c: [x - 0.06, y + 0.24, z + 0.01], rz: 0.025, rx: 0.025 }, { c: [x - 0.08, y + 0.27, z + 0.09], rz: 0.022, rx: 0.022 }, { c: [0.06, y + 0.31, -0.17], rz: 0.019, rx: 0.019 }], { seg: 8, tapa0: true }), ropa, g);
      pon(Fm.esfera(T, 0.02, [0.06, y + 0.315, -0.155], { seg: [6, 5] }), "piel", g);
      pon(Fm.malla(T, [{ c: [x + 0.08, y + 0.24, z], rz: 0.025, rx: 0.025 }, { c: [x + 0.1, y + 0.13, z - 0.01], rz: 0.022, rx: 0.022 }, { c: [x + 0.11, y + 0.05, z], rz: 0.019, rx: 0.019 }], { seg: 8, tapa0: true }), ropa, g);
      pon(Fm.esfera(T, 0.02, [x + 0.11, y + 0.03, z], { seg: [6, 5] }), "piel", g);
    },
    anima(G, t, i, ctx, est) {
      const { nom, O } = MAQ.GENTE.pose(est);
      if ((nom === "sentado" && O.sobre_mochila) || nom === "acostado" || O.carga === 0 || O.carga === false) G.carga[6] = 0;
      const lleva = O.nino !== undefined && O.nino !== null ? !!O.nino : ctx.hash(i, 721) < 0.4;
      if (!lleva || LIBRES.indexOf(nom) < 0) { G.nino[6] = 0; return; }
      G.nino[6] = 1;
      // el brazo izquierdo lo sostiene: el brazo abierto y el antebrazo al frente, bajo el niño; se mece apenas
      const r = 0.015 * Math.sin(2 * Math.PI * (t / 3.1 + ctx.hash(i, 722)));
      G.brazo_i[0] = 0.28; G.brazo_i[1] = 0; G.brazo_i[2] = 0.15 + r;
      G.antebrazo_i[0] = 0; G.antebrazo_i[1] = -0.55; G.antebrazo_i[2] = 1.35;
      G.nino[0] = r; G.nino[2] = 0;
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
