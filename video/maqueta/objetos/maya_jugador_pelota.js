// Objeto «maya_jugador_pelota» (ficha: maya_jugador_pelota.json): un jugador de pelota maya: el protector muy grueso del pecho a la cadera, de bandas apiladas y más ancho que los hombros, con un elemento redondo en la espalda baja; la rodillera gruesa en una pierna; un antebrazo y la mano envueltos; el faldellín corto con fleco sobre el taparrabo; bandas en los tobillos; un gorro alto y liso; orejeras de disco y collar con una barra colgante; y la pelota de hule macizo, del tamaño de su cabeza, como en el arte (ninguna medida quedó firme). Personaje de la biblioteca design/personajes/ (grupo maya_clasico):
// GENÉRICO, del periodo Clásico de las tierras bajas (c. 250–900 d. C.). Lo que lleva sale de su ficha verificada
// (design/personajes/trajes/maya_jugador_pelota.json); lo que quedó sin verificar o sin color documentado no se dibuja (va descalzo:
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
  MAQ.OBJETOS.maya_jugador_pelota = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelvis: "blanco", pelo: { estilo: "recogido", color: "negro" }, pieles: ["trigo", "canela", "morena", "tostada"], alto_extra: 0.16,
    grupos: { pelota: { pivote: [0, 1.2, -0.255], padre: "brazo_i" } },
    prendas: [{ tipo: "falda", largo: 0.62, vuelo: 0.04, talle: 0.93, color: "blanco" }],
    extra(ctx, pon, C, K) {
      const { T, Fm, cu, tela } = K, Z = 0.255, PZ = 0.095;
      cabos(K, pon, 0.52); orejeras(K, pon, "hueso", 0.03);
      for (let k = 0; k < 24; k++) { const a = TAU * k / 24; pon(Fm.caja(T, [0.008, 0.05, 0.008], [Math.sin(a) * (cu.fondo + 0.052), 0.6, Math.cos(a) * (cu.cadera + 0.048)]), "blanco", "cuerpo"); }
      // el protector: bandas apiladas, más ancho que los hombros
      tela({ celda: [0.03, 0.006], motivo: (C2, TL2) => TL2.franjas([[3, C2("cuero")], [1, C2("cuero_oscuro")]], 0.062, 0.86) },
        [[0.86, cu.cadera + 0.085, [cu.fondo + 0.09, cu.fondo + 0.09]], [0.98, cu.hombro + 0.06, [cu.fondo + 0.1, cu.fondo + 0.1]], [1.12, cu.hombro + 0.065, [cu.fondo + 0.1, cu.fondo + 0.1]], [1.22, cu.hombro + 0.045, [cu.fondo + 0.085, cu.fondo + 0.085]]],
        "torso", { tapa0: true, tapa1: true, lineal: true });
      pon(Fm.esfera(T, [0.05, 0.1, 0.1], [-(cu.fondo + 0.1), 0.97, 0], { seg: [10, 8] }), "cuero_oscuro", "torso");
      // la rodillera gruesa en la pierna derecha y el antebrazo y la mano derechos envueltos
      pon(Fm.malla(T, [[0.4, cu.pierna * 0.9, cu.pierna * 0.95, 0.01, PZ], [0.47, cu.pierna * 1.12, cu.pierna * 1.2, 0.015, PZ], [0.54, cu.pierna * 0.92, cu.pierna * 0.98, 0.01, PZ]], { seg: 12 }), "cuero", "espinilla_d");
      pon(Fm.malla(T, [[0.76, cu.brazo * 0.95, cu.brazo * 0.95, 0.004, Z], [0.9, cu.brazo * 1.05, cu.brazo * 1.05, 0, Z], [1.06, cu.brazo * 1.1, cu.brazo * 1.1, 0, Z]], { seg: 12, tapa0: true }), "cuero", "antebrazo_d");
      for (const sg of [1, -1]) bandas(K, "hueso", "espinilla_" + (sg > 0 ? "d" : "i"), 0.1, 0.15, cu.pierna * 0.45 + 0.01, cu.pierna * 0.48 + 0.01, sg * PZ, pon);
      // el gorro alto y liso, el collar con su barra y la pelota de hule contra la cadera
      pon(Fm.malla(T, [[1.66, 0.108, 0.118, 0.008], [1.74, 0.106, 0.114, 0.004], [1.84, 0.09, 0.096, -0.004], [1.87, 0.04, 0.045, -0.006]], { seg: 18, tapa1: true }), "blanco", "cabeza");
      collar(K, pon, "hueso", 14, 0.095, 1.34, 0.011, 0.014);
      pon(Fm.caja(T, [0.014, 0.02, 0.09], [cu.fondo + 0.105, 1.245, 0]), "hueso", "torso");
      pon(Fm.esfera(T, 0.115, [0.06, 0.86, -(Z + 0.07)], { seg: [14, 10] }), "hule", "pelota");
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
