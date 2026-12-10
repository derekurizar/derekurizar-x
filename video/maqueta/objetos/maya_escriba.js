// Objeto «maya_escriba» (ficha: maya_escriba.json): un escriba (ajtz'ib) maya: torso desnudo, turbante de tela con un pincel en el nudo, paño de cadera sobre el taparrabo, orejera redonda y collar de cuentas con colgante; el pincel en la mano, el tintero de media concha en la otra y, sentado, el códice delante con su tapa de piel de jaguar. Personaje de la biblioteca design/personajes/ (grupo maya_clasico):
// GENÉRICO, del periodo Clásico de las tierras bajas (c. 250–900 d. C.). Lo que lleva sale de su ficha verificada
// (design/personajes/trajes/maya_escriba.json); lo que quedó sin verificar o sin color documentado no se dibuja (va descalzo:
// ninguna sandalia quedó verificada; las telas sin color documentado van en el blanco del algodón).
// Sentado (poses sentado, sentado_escribir, cuclillas) tiene el códice delante, en el suelo.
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
  MAQ.OBJETOS.maya_escriba = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelvis: "blanco", pelo: { estilo: "recogido", color: "negro" }, pieles: ["trigo", "canela", "morena", "tostada"], alto_extra: 0.06,
    grupos: { codice: { pivote: [0, 0, 0] }, pincel: { pivote: [0.005, 0.79, 0.255], padre: "antebrazo_d" }, tintero: { pivote: [0.005, 0.79, -0.255], padre: "antebrazo_i" } },
    prendas: [{ tipo: "falda", largo: 0.6, vuelo: 0.03, talle: 0.95, color: "blanco" }, { tipo: "faja", ancho: 0.05, y: 0.91, holgura: 0.03, color: "blanco" }],
    anima(G, t, i, ctx, est) { const n = est && est.pose && (est.pose.nombre || est.pose); G.codice[6] = ["sentado", "sentado_escribir", "cuclillas"].indexOf(n) >= 0 ? 1 : 0; if (n === "sentado_escribir") G.pincel[6] = 0; },
    extra(ctx, pon, C, K) {
      const { T, Fm } = K;
      cabos(K, pon, 0.5); orejeras(K, pon, "hueso", 0.026); collar(K, pon, "hueso", 16, 0.1, 1.3, 0.011, 0.016);
      pon(Fm.esfera(T, [0.012, 0.028, 0.02], [K.cu.fondo + 0.03, 1.262, 0], { seg: [6, 5] }), "concha", "torso");
      // el turbante: el paño enrollado y su nudo al frente, con el pincel metido
      pon(new T.TorusGeometry(0.106, 0.036, 8, 20).rotateX(Math.PI / 2).rotateZ(-0.1).translate(0.006, 1.69, 0), "blanco", "cabeza", { suave: true });
      pon(Fm.esfera(T, [0.1, 0.05, 0.095], [0.0, 1.725, 0], { seg: [12, 8] }), "blanco", "cabeza");
      pon(Fm.esfera(T, [0.03, 0.035, 0.04], [0.108, 1.7, 0], { seg: [8, 6] }), "blanco", "cabeza", { k: 0.9 });
      pon(Fm.caja(T, [0.008, 0.15, 0.008], [0.1, 1.76, 0.01], -0.5), "madera", "cabeza");
      // el pincel en la mano derecha y la media concha del tintero en la izquierda
      pon(Fm.caja(T, [0.007, 0.16, 0.007], [0.03, 0.76, 0.25], 0.5), "madera", "pincel");
      pon(Fm.esfera(T, [0.004, 0.012, 0.004], [0.068, 0.692, 0.25], { seg: [5, 4] }), "obsidiana", "pincel");
      pon(Fm.esfera(T, [0.045, 0.022, 0.035], [0.03, 0.75, -0.25], { seg: [10, 6], deforma: (q) => [q[0], Math.min(q[1], 0.004), q[2]] }), "concha", "tintero");
      pon(Fm.esfera(T, [0.03, 0.004, 0.022], [0.03, 0.752, -0.25], { seg: [8, 4] }), "obsidiana", "tintero");
      // el códice: un bloque bajo doblado en biombo, con tapa de piel de jaguar
      pon(Fm.caja(T, [0.22, 0.05, 0.3], [0.62, 0.025, 0]), "hueso", "codice");
      pon(Fm.malla(T, [{ c: [0.62, 0.05, -0.152], rz: 0.112, rx: 0.004 }, { c: [0.62, 0.05, 0.152], rz: 0.112, rx: 0.004 }], { seg: 24, sub: 26, lado: [1, 0, 0], frente: [0, 1, 0], lineal: true, tapa0: true, tapa1: true,
        motivo: MAQ.TELA.rosetas(C("jaguar"), C("jaguar_mancha"), 0.06, 0.95, (u, v, p) => [p[0], p[2]]) }), "blanco", "codice");
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
