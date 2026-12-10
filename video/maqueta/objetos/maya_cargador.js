// Objeto «maya_cargador» (ficha: maya_cargador.json): un cargador maya, inclinado por el peso: torso desnudo, taparrabo sencillo y pañuelo de tela en la cabeza; el mecapal, la banda ancha sobre la frente que baja a la carga, y a la espalda la olla grande de cuello angosto, atada, más ancha que su torso. Personaje de la biblioteca design/personajes/ (grupo maya_clasico):
// GENÉRICO, del periodo Clásico de las tierras bajas (c. 250–900 d. C.). Lo que lleva sale de su ficha verificada
// (design/personajes/trajes/maya_cargador.json); lo que quedó sin verificar o sin color documentado no se dibuja (va descalzo:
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
  MAQ.OBJETOS.maya_cargador = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelvis: "blanco", pelo: { estilo: "recogido", color: "negro" }, pieles: ["trigo", "canela", "morena", "tostada"],
    anima(G) { G.torso[2] = (G.torso[2] || 0) - 0.32; G.cabeza[2] = (G.cabeza[2] || 0) + 0.2; },   // inclinado por el peso, la mirada al frente
    extra(ctx, pon, C, K) {
      const { T, Fm, cu } = K;
      cabos(K, pon, 0.56);
      pon(Fm.malla(T, [[0.9, cu.cadera + 0.02, [cu.fondo + 0.02, cu.fondo + 0.024]], [0.95, cu.cintura + 0.022, [cu.fondo + 0.014, cu.fondo + 0.016]]], { seg: 16, lineal: true }), "blanco", "cuerpo");
      // el pañuelo en la cabeza, anudado atrás
      pon(Fm.esfera(T, [0.114, 0.07, 0.102], [0.004, 1.69, 0], { seg: [14, 8], deforma: (q) => [q[0], Math.max(q[1], -0.01), q[2]] }), "blanco", "cabeza");
      pon(Fm.esfera(T, [0.03, 0.03, 0.04], [-0.11, 1.66, 0], { seg: [8, 6] }), "blanco", "cabeza", { k: 0.9 });
      // el mecapal: la banda sobre la frente y sus dos cuerdas hasta la carga
      pon(Fm.malla(T, [[1.672, 0.112, 0.122, 0.006], [1.71, 0.11, 0.12, 0.006]], { seg: 16, lineal: true, arco: [0.22, 0.78], doble: true }), "cuero", "cabeza");
      for (const sg of [1, -1]) pon(Fm.caja(T, [0.3, 0.012, 0.03], [-0.16, 1.5, sg * 0.125], 0.95), "cuero", "torso");
      // la carga: la olla grande de cuello angosto, en su red de cuerdas
      pon(Fm.malla(T, [[0.98, 0.07, 0.07, -0.33], [1.04, 0.2, 0.2, -0.33], [1.2, 0.26, 0.26, -0.33], [1.36, 0.2, 0.2, -0.33], [1.44, 0.09, 0.09, -0.33], [1.5, 0.085, 0.085, -0.33], [1.52, 0.1, 0.1, -0.33]], { seg: 18, tapa0: true }), "barro", "torso");
      for (const y of [1.1, 1.3]) pon(new T.TorusGeometry(y === 1.1 ? 0.245 : 0.235, 0.008, 5, 20).rotateX(Math.PI / 2).translate(-0.33, y, 0), "yute", "torso", { suave: true });
      for (let k = 0; k < 6; k++) { const a = TAU * k / 6; pon(Fm.caja(T, [0.01, 0.3, 0.01], [-0.33 + Math.sin(a) * 0.25, 1.2, Math.cos(a) * 0.25]), "yute", "torso"); }
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
