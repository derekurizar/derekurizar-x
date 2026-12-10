// Objeto «maya_tejedora» (ficha: maya_tejedora.json): una mujer maya común: el paño liso enrollado al cuerpo y sobre un hombro, el pelo recogido en lo alto con una cinta, orejeras pequeñas redondas y collar de cuentas gruesas. En cuclillas (pose cuclillas) teje en su telar de cintura: las dos barras con la urdimbre tensa, la de abajo en su regazo sujeta por la correa que le rodea la cadera y la de arriba amarrada a un poste. Personaje de la biblioteca design/personajes/ (grupo maya_clasico):
// GENÉRICO, del periodo Clásico de las tierras bajas (c. 250–900 d. C.). Lo que lleva sale de su ficha verificada
// (design/personajes/trajes/maya_tejedora.json); lo que quedó sin verificar o sin color documentado no se dibuja (va descalzo:
// ninguna sandalia quedó verificada; las telas sin color documentado van en el blanco del algodón).
(function (MAQ) {
  const TAU = 2 * Math.PI, F = () => MAQ.FIGURA;
  // el taparrabo: los dos cabos blancos que cuelgan al frente y atrás (la pelvis va en blanco)
  const cabos = (K, pon, largo) => { const { T, Fm, cu } = K; for (const arco of [[0.455, 0.545], [0.955, 1.045]])
    pon(Fm.malla(T, [[largo, cu.cadera * 0.9 + 0.03, [cu.fondo + 0.062, cu.fondo + 0.07]], [0.72, cu.cadera + 0.03, [cu.fondo + 0.058, cu.fondo + 0.066]], [0.92, cu.cadera + 0.024, [cu.fondo + 0.046, cu.fondo + 0.05]]], { seg: 5, arco, doble: true }), "blanco", "cuerpo"); };
  // un collar de cuentas apoyado sobre el pecho, de la nuca abajo
  const collar = (K, pon, col, n, ancho, yb, r0, r1) => { const { T, Fm, cu } = K;
    for (let k = 0; k < n; k++) { const a = TAU * (k + 0.5) / n, baja = (1 - Math.cos(a)) / 2, y = 1.432 - (1.432 - yb) * baja, q = F().entre(F().aTorso(cu, 0), y, y + 0.001)[0], rz = q[1];
      const z = Math.max(-rz * 0.93, Math.min(rz * 0.93, Math.sin(a) * ancho)), kk = Math.sqrt(1 - (z / rz) * (z / rz)), atras = Math.cos(a) > 0.25, r = r0 + (r1 - r0) * baja;
      pon(Fm.esfera(T, r, [(atras ? -q[2][1] : q[2][0]) * kk + (atras ? -1 : 1) * r * 0.55, y, z], { seg: [7, 5] }), col, "torso"); } };
  const orejeras = (K, pon, col, r) => { const { T, Fm } = K; for (const sg of [1, -1]) pon(Fm.esfera(T, [r, r, r * 0.4], [0.006, 1.596, sg * 0.1], { seg: [8, 6] }), col, "cabeza"); };
  const bandas = (K, col, grupo, y0, y1, r0, r1, z, pon) => pon(K.Fm.malla(K.T, [[y0, r0, r0, 0, z], [y1, r1, r1, 0, z]], { seg: 12, lineal: true }), col, grupo);
  MAQ.OBJETOS.maya_tejedora = MAQ.FIGURA.crear({
    cuerpo: "mujer", pelo: { estilo: "recogido", color: "negro" }, pieles: ["trigo", "canela", "morena", "tostada"], alto_extra: 0.08,
    grupos: { telar: { pivote: [0, 0, 0] } },
    prendas: [{ tipo: "falda", largo: 0.3, vuelo: 0.02, talle: 0.98, color: "blanco" }, { tipo: "huipil", largo: 0.94, manga: 1.3, ancho: 0.01, holgura: 0.012, color: "blanco", cuello: false }],
    anima(G, t, i, ctx, est) { const n = est && est.pose && (est.pose.nombre || est.pose); G.telar[6] = n === "cuclillas" ? 1 : 0; },
    extra(ctx, pon, C, K) {
      const { T, Fm, cu } = K;
      orejeras(K, pon, "barro", 0.02); collar(K, pon, "barro", 13, 0.095, 1.32, 0.014, 0.02);
      pon(Fm.esfera(T, [0.06, 0.06, 0.065], [-0.02, 1.78, 0], { seg: [10, 8] }), "negro", "cabeza");
      pon(new T.TorusGeometry(0.05, 0.012, 6, 14).rotateX(Math.PI / 2).translate(-0.02, 1.74, 0), "blanco", "cabeza", { suave: true });
      // el telar de cintura (solo en cuclillas): el poste, las dos barras, la urdimbre, la vara de lizos y la correa
      const x0 = 0.3, y0 = 0.42, x1 = 1.2, y1 = 1.02, ang = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
      pon(new T.CylinderGeometry(0.035, 0.045, 1.4, 8).translate(x1 + 0.06, 0.7, 0), "madera", "telar");
      for (const [x, y] of [[x0, y0], [x1, y1]]) pon(new T.CylinderGeometry(0.014, 0.014, 0.46, 8).rotateX(Math.PI / 2).translate(x, y, 0), "madera", "telar");
      pon(Fm.malla(T, [{ c: [x0, y0, 0], rz: 0.2, rx: 0.003 }, { c: [x1, y1, 0], rz: 0.2, rx: 0.003 }], { seg: 56, sub: 30, frente: [0, 1, 0], lineal: true,
        motivo: (u, v) => (v < 0.34 ? (Math.floor(v * 60) % 2 ? C("blanco") : C("crudo")) : Math.floor(u * 112) % 2 ? C("blanco") : C("crudo").multiplyScalar(0.8)) }), "blanco", "telar");
      pon(new T.CylinderGeometry(0.01, 0.01, 0.44, 6).rotateX(Math.PI / 2).translate(x0 + L * 0.42 * Math.cos(ang), y0 + L * 0.42 * Math.sin(ang) + 0.012, 0), "madera", "telar", { k: 0.8 });
      pon(Fm.caja(T, [0.05, 0.008, 0.46], [x0 + L * 0.3 * Math.cos(ang), y0 + L * 0.3 * Math.sin(ang) + 0.008, 0], ang), "madera", "telar");
      for (const sg of [1, -1]) pon(Fm.caja(T, [0.34, 0.012, 0.03], [x0 - 0.16, y0 + 0.0, sg * 0.21], 0), "cuero", "telar");
      pon(Fm.caja(T, [0.03, 0.012, 0.42], [x0 - 0.33, y0, 0]), "cuero", "telar");
      pon(Fm.caja(T, [0.012, 0.012, 0.012], [x1 + 0.03, y1, 0]), "yute", "telar");
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
