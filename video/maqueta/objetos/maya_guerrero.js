// Objeto «maya_guerrero» (ficha: maya_guerrero.json): un guerrero maya: tocado con cabeza de jaguar, túnica corta de manga corta de piel de jaguar, taparrabo con paño de cadera corto con fleco, orejeras de disco, collar, pulseras y bandas en los tobillos; la lanza de asta de madera más alta que él con punta de pedernal y el escudo rectangular flexible con su reborde de tiras. Personaje de la biblioteca design/personajes/ (grupo maya_clasico):
// GENÉRICO, del periodo Clásico de las tierras bajas (c. 250–900 d. C.). Lo que lleva sale de su ficha verificada
// (design/personajes/trajes/maya_guerrero.json); lo que quedó sin verificar o sin color documentado no se dibuja (va descalzo:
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
  MAQ.OBJETOS.maya_guerrero = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelvis: "blanco", pelo: { estilo: "recogido", color: "negro" }, pieles: ["trigo", "canela", "morena", "tostada"], alto_extra: 0.5,
    grupos: { lanza: { pivote: [0.005, 0.79, 0.255], padre: "antebrazo_d" }, escudo: { pivote: [0, 1.0, -0.255], padre: "antebrazo_i" } },
    prendas: [{ tipo: "falda", largo: 0.66, vuelo: 0.03, talle: 0.95, color: "blanco" },
      { tipo: "camisa", manga: "corta", largo: 0.82, cuello: "ninguno", fondo: "crudo", color_manga: "crudo", celda: 0.008, motivo: (C, TL) => TL.motas(C("crudo"), C("jaguar_mancha"), 0.06, 0.8, 0.3) }],
    extra(ctx, pon, C, K) {
      const { T, Fm, cu } = K, Z = 0.255, PZ = 0.095;
      cabos(K, pon, 0.56); orejeras(K, pon, "hueso", 0.032); collar(K, pon, "hueso", 16, 0.105, 1.3, 0.012, 0.018);
      for (const sg of [1, -1]) { bandas(K, "hueso", "antebrazo_" + (sg > 0 ? "d" : "i"), 0.87, 0.92, cu.brazo * 0.64 + 0.01, cu.brazo * 0.7 + 0.01, sg * Z, pon); bandas(K, "hueso", "espinilla_" + (sg > 0 ? "d" : "i"), 0.1, 0.15, cu.pierna * 0.45 + 0.01, cu.pierna * 0.48 + 0.01, sg * PZ, pon); }
      for (let k = 0; k < 22; k++) { const a = TAU * k / 22; pon(Fm.caja(T, [0.008, 0.05, 0.008], [Math.sin(a) * (cu.fondo + 0.05), 0.64, Math.cos(a) * (cu.cadera + 0.045)]), "blanco", "cuerpo"); }   // el fleco del paño
      // el tocado: la cabeza del jaguar sobre la suya, con sus orejas, su hocico y sus manchas
      pon(Fm.malla(T, [{ c: [-0.1, 1.74, 0], rz: 0.06, rx: 0.05 }, { c: [-0.03, 1.76, 0], rz: 0.125, rx: [0.085, 0.06] }, { c: [0.05, 1.755, 0], rz: 0.13, rx: [0.08, 0.055] }, { c: [0.13, 1.725, 0], rz: 0.095, rx: [0.055, 0.04] }, { c: [0.19, 1.7, 0], rz: 0.06, rx: [0.035, 0.03] }],
        { seg: 40, sub: 6, frente: [0, 1, 0], tapa0: true, tapa1: true, motivo: MAQ.TELA.motas(C("jaguar"), C("jaguar_mancha"), 0.04, 0.75, 0.28) }), "blanco", "cabeza");
      for (const sg of [1, -1]) { pon(Fm.esfera(T, [0.018, 0.04, 0.036], [-0.02, 1.855, sg * 0.09], { seg: [8, 6] }), "jaguar_mancha", "cabeza"); pon(Fm.esfera(T, [0.01, 0.012, 0.014], [0.12, 1.76, sg * 0.06], { seg: [6, 5] }), "jaguar_ojo", "cabeza"); }
      pon(Fm.esfera(T, [0.016, 0.016, 0.022], [0.2, 1.708, 0], { seg: [6, 5] }), "nariz", "cabeza");
      // la lanza: el asta de madera, más alta que él, con su punta de pedernal
      pon(new T.CylinderGeometry(0.013, 0.015, 2.08, 8).translate(0.045, 1.05, Z + 0.03), "madera", "lanza");
      pon(Fm.malla(T, [[2.08, 0.03, 0.008, 0.045, Z + 0.03], [2.17, 0.022, 0.008, 0.045, Z + 0.03], [2.26, 0.003, 0.003, 0.045, Z + 0.03]], { seg: 6, lineal: true, tapa0: true }), "gris", "lanza");
      pon(Fm.malla(T, [[2.05, 0.02, 0.02, 0.045, Z + 0.03], [2.085, 0.02, 0.02, 0.045, Z + 0.03]], { seg: 8, lineal: true }), "cuero", "lanza");
      // el escudo: rectangular y flexible, más alto que ancho, con su reborde de tiras
      pon(Fm.caja(T, [0.4, 0.62, 0.02], [0.03, 0.98, -(Z + 0.07)]), "cuero", "escudo");
      pon(Fm.caja(T, [0.33, 0.55, 0.024], [0.03, 0.98, -(Z + 0.07)]), "yute", "escudo");
      for (let k = 0; k < 11; k++) for (const y of [0.65, 1.31]) pon(Fm.caja(T, [0.014, 0.05, 0.012], [-0.16 + 0.038 * k, y, -(Z + 0.07)]), "hueso", "escudo");
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
