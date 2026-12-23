// Objeto «rescatista» (ficha: rescatista.json): un rescatista GENÉRICO de una evacuación (la alerta de un volcán, una
// crecida, un deslave): casco con su ala, chaqueta oscura de manga larga con las FRANJAS REFLECTIVAS (dos en el
// torso, una en cada brazo y en cada puño), pantalón oscuro con su franja abajo, botas, guantes y una LINTERNA de mano
// en la derecha (de noche, el foco encendido con `luz`). Sin insignias, sin parches, sin texto, sin número, sin los
// colores de ningún cuerpo real (los de Bomberos Voluntarios no están verificados): no copia ningún uniforme. Personaje
// de la biblioteca design/personajes/ (grupo ladino / mestizo, por papel: P1); su tono de piel es el de la instancia (P2).
// Cuerpo, vestuario y poses del kit figura (las de `persona`: de_pie, caminar, gesticular, agarrado…). La linterna se
// guarda en las poses que ocupan las dos manos (cargar, empujar, agarrado, pedalear, sentado_escribir…) o con
// `linterna: 0` en pose_param.
(function (MAQ) {
  const F = MAQ.FIGURA, MUN = F.MUNECA, HZ = F.HZ, PZ = F.PZ, CODO = F.CODO;
  const CON_LINTERNA = ["de_pie", "caminar", "hablar", "gesticular", "sorber", "atender", "cuclillas", "sentado"];
  MAQ.OBJETOS.rescatista = F.crear({
    cuerpo: "hombre", pelo: { estilo: "corto", color: "negro" }, alto_extra: 0.06,
    tintes: ["azul_marino", "gris_oscuro", "negro", "azul_marino"],
    tintes2: ["azul_marino", "negro", "gris_oscuro"],
    grupos: { linterna: { pivote: [0, MUN - 0.05, HZ], padre: "antebrazo_d" } },
    prendas: [{ tipo: "pantalon", color: "tinte2", holgura: 0.018, ancho: 0.03 },
      { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.82, holgura: 0.03, cuello: "camisa", bolsa: true },
      { tipo: "casco", color: "naranja" }, { tipo: "calzado", estilo: "botas", color: "negro" }],
    extra(ctx, pon, C, K) {
      const { T, Fm, cu } = K, h = 0.03;
      const banda = "amarillo", brillo = "plata";
      const noche = !!(ctx.ES && (ctx.ES.noche || ctx.ES.modo === 1));
      // las FRANJAS de la chaqueta: una banda ancha con su hilo plateado al centro (pecho y cintura, todo alrededor)
      for (const y of [0.92, 1.19]) {
        pon(Fm.malla(T, F.entre(F.aTorso(cu, h + 0.004), y, y + 0.05), { seg: 22, lineal: true }), banda, "torso");
        pon(Fm.malla(T, F.entre(F.aTorso(cu, h + 0.007), y + 0.017, y + 0.033), { seg: 22, lineal: true }), brillo, "torso");
      }
      // los tirantes que suben del pecho al hombro (la franja en U de las chaquetas de rescate)
      for (const sg of [1, -1]) pon(Fm.malla(T, F.entre(F.aTorso(cu, h + 0.005), 1.24, 1.43), { seg: 3, arco: sg > 0 ? [0.32, 0.37] : [0.63, 0.68], doble: true }), banda, "torso");
      for (const [s, sg] of [["d", 1], ["i", -1]]) {
        const z = sg * HZ, zp = sg * PZ;
        // franja del brazo, la del puño y el guante
        pon(Fm.malla(T, F.entre(F.aBrazo(cu, z, h + 0.008), 1.2, 1.245), { seg: 12, lineal: true }), banda, "brazo_" + s);
        pon(Fm.malla(T, F.entre(F.aAnte(cu, z, h + 0.008), 0.93, 0.97), { seg: 12, lineal: true }), banda, "antebrazo_" + s);
        pon(Fm.esfera(T, [0.04, 0.04, 0.022], [0.004, MUN - 0.028, z], { seg: [10, 8] }), "negro", "antebrazo_" + s);
        // la franja baja del pantalón
        pon(Fm.malla(T, [[0.2, cu.pierna * 0.56 + 0.04, cu.pierna * 0.6 + 0.04, 0, zp], [0.245, cu.pierna * 0.6 + 0.038, cu.pierna * 0.66 + 0.038, 0, zp]], { seg: 14, lineal: true }), banda, "espinilla_" + s);
      }
      // un radio chico en el pecho izquierdo (liso, sin marca) y su antena corta
      pon(Fm.caja(T, [0.03, 0.1, 0.055], [cu.fondo + h + 0.02, 1.29, -0.09]), "gris_oscuro", "torso");
      pon(Fm.caja(T, [0.012, 0.06, 0.012], [cu.fondo + h + 0.02, 1.37, -0.105]), "negro", "torso");
      // LA LINTERNA en la mano derecha, apuntando al frente: mango, cabeza ensanchada y el foco
      const yL = MUN - 0.05, zL = HZ - 0.008;
      pon(new T.CylinderGeometry(0.018, 0.018, 0.16, 14).rotateZ(-Math.PI / 2).translate(0.07, yL, zL), "gris_oscuro", "linterna");
      pon(new T.CylinderGeometry(0.032, 0.02, 0.06, 14).rotateZ(-Math.PI / 2).translate(0.175, yL, zL), "negro", "linterna");
      pon(new T.CylinderGeometry(0.029, 0.029, 0.008, 14).rotateZ(-Math.PI / 2).translate(0.208, yL, zL), noche ? C("blanco") : "plata", "linterna", noche ? { luz: 1 } : undefined);
      if (noche) pon(new T.CylinderGeometry(0.06, 0.03, 0.05, 14, 1, true).rotateZ(-Math.PI / 2).translate(0.24, yL, zL), C("amarillo"), "linterna", { luz: 0.45 });
    },
    anima(G, t, i, ctx, est) {
      const { nom, O } = MAQ.GENTE.pose(est);
      G.linterna[6] = O.linterna === 0 || O.linterna === false ? 0 : CON_LINTERNA.indexOf(nom) >= 0 ? 1 : 0;
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
