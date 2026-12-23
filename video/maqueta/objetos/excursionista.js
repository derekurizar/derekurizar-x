// Objeto «excursionista» (ficha: excursionista.json): una persona que sube a la montaña: gorro de lana (tres tonos por
// instancia, la mitad con pompón), chumpa de manga larga con cierre y cuello alto (el color de la instancia), pantalón de
// montaña, botas, MOCHILA DE TREKKING grande a la espalda (`tinte2`, un color por instancia) y dos BASTONES que, al
// caminar, se plantan adelante: el ángulo de cada bastón sale de la altura de su mano en ese cuadro, así la punta toca el
// suelo sin atravesarlo (puro de t). Variante GUÍA (`pose_param: {mochila: 1}`, «lleva la mochila chica»): mochila chica
// y chaleco liso de bolsas encima de la chumpa, sin logo (la mochila de `persona` no se dibuja: la suya la reemplaza). Personaje de la biblioteca design/personajes/ (grupo ladino / mestizo, por papel: P1);
// piel por instancia (P2). Genérico: sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo,
// vestuario y poses del kit figura (las de `persona`). Los bastones salen en caminar y de pie; en las demás poses se
// guardan. Al caminar sube inclinado hacia la cuesta. `carga: 0` le quita la mochila.
(function (MAQ) {
  const F = MAQ.FIGURA, MUN = F.MUNECA, HZ = F.HZ, CODO = F.CODO, CAD = F.CADERA;
  const L = 1.06;                                        // el bastón: de la empuñadura (en la mano) a la punta, m
  const GR = MUN - 0.03;                                 // la altura de la mano (el pivote del bastón)
  const GORROS = ["gris_oscuro", "rojo_oscuro", "azul_marino"];
  const ver = (G, g, v) => { if (G[g]) G[g][6] = v ? 1 : 0; };
  // la altura y el avance de la mano con los giros de torso (T), brazo (a) y antebrazo (e), sin la escala del cuerpo
  const mano = (T, a, e) => {
    const sx = -(HZ * 0 + (1.4 - CAD)) * Math.sin(T), sy = CAD + (1.4 - CAD) * Math.cos(T), A = T + a, B = A + e;
    const l1 = 1.4 - CODO, l2 = CODO - GR;
    return [sx + l1 * Math.sin(A) + l2 * Math.sin(B), sy - l1 * Math.cos(A) - l2 * Math.cos(B)];
  };
  MAQ.OBJETOS.excursionista = F.crear({
    cuerpo: "hombre", sin: ["mochila"], pelo: { estilo: "corto", color: "castano_oscuro" }, alto_extra: 0.06,
    tintes: ["rojo", "azul", "naranja", "verde", "celeste", "negro", "mostaza", "turquesa"],
    tintes2: ["gris_oscuro", "negro", "rojo_oscuro", "azul_marino", "verde_oscuro", "mostaza", "naranja"],
    grupos: {
      carga: { pivote: [-0.2, 1.2, 0], padre: "torso" },
      carga_chica: { pivote: [-0.2, 1.2, 0], padre: "torso" },
      chaleco: { pivote: [0, CAD, 0], padre: "torso" },
      gorro_0: { pivote: [0, 1.45, 0], padre: "cabeza" }, gorro_1: { pivote: [0, 1.45, 0], padre: "cabeza" }, gorro_2: { pivote: [0, 1.45, 0], padre: "cabeza" },
      pompon: { pivote: [0, 1.45, 0], padre: "cabeza" },
      baston_d: { pivote: [0.004, GR, HZ], padre: "antebrazo_d" },
      baston_i: { pivote: [0.004, GR, -HZ], padre: "antebrazo_i" },
    },
    prendas: [{ tipo: "pantalon", color: "gris_oscuro", ancho: 0.016 },
      { tipo: "camisa", color: "tinte", manga: "larga", largo: 0.8, holgura: 0.026, cuello: "ninguno", bolsa: true },
      { tipo: "calzado", estilo: "botas", color: "cafe" },
      { tipo: "mochila", tamano: "grande", grupo: "carga", colchoneta: false, color_correa: "gris_oscuro" },
      { tipo: "mochila", tamano: "mediana", grupo: "carga_chica", color: "negro", color_correa: "gris_oscuro" }],
    extra(ctx, pon, C, K) {
      const { T, Fm, cu } = K, hx = 0.012, hy = 1.612;
      // la chumpa: el cuello alto, el cierre al frente, la cintura elástica y las dos bolsas de mano
      pon(Fm.malla(T, [[1.425, 0.088, [0.084, 0.088]], [1.462, 0.08, [0.076, 0.078]], [1.51, 0.074, [0.07, 0.072]]], { seg: 18, lineal: true, doble: true }), "tinte", "torso");
      pon(Fm.malla(T, F.entre(F.aTorso(cu, 0.031), 0.8, 1.43), { seg: 3, arco: [0.493, 0.507] }), "gris_oscuro", "torso");
      pon(Fm.malla(T, F.entre(F.aTorso(cu, 0.03), 0.8, 0.84), { seg: 20, lineal: true }), "tinte", "torso", { k: 0.82 });
      for (const a of [[0.565, 0.66], [0.34, 0.435]]) pon(Fm.malla(T, F.entre(F.aTorso(cu, 0.031), 0.87, 0.98), { seg: 4, arco: a, doble: true }), "tinte", "torso", { k: 0.86 });
      // el gorro de lana: la copa sobre el pelo y el doblez acanalado abajo (tres tonos: uno por instancia) y el pompón
      GORROS.forEach((g, k) => {
        pon(Fm.esfera(T, [0.118, 0.11, 0.108], [hx - 0.006, hy + 0.05, 0], { seg: [18, 10], deforma: (q) => [q[0], Math.max(q[1], -0.02), q[2]] }), g, "gorro_" + k);
        pon(Fm.malla(T, [[hy + 0.025, 0.112, [0.122, 0.124], hx - 0.006], [hy + 0.068, 0.114, [0.123, 0.125], hx - 0.006]], { seg: 20, lineal: true, onda: (u) => 1 + 0.03 * Math.cos(u * 6.283 * 18) }), g, "gorro_" + k, { k: 0.85 });
      });
      pon(Fm.esfera(T, 0.04, [hx - 0.012, hy + 0.17, 0], { seg: [10, 8] }), "crudo", "pompon");
      // el chaleco del guía: sin mangas, abierto al frente, con dos bolsas de parche y su ribete
      const A = F.aTorso(cu, 0.045);
      pon(Fm.malla(T, F.entre(A, 0.86, 1.435), { seg: 22, arco: [0.55, 1.45], doble: true }), "caqui", "chaleco");
      pon(Fm.malla(T, F.entre(F.aTorso(cu, 0.047), 0.86, 0.885), { seg: 22, arco: [0.55, 1.45], doble: true, lineal: true }), "caqui", "chaleco", { k: 0.78 });
      for (const a of [[0.57, 0.66], [0.34, 0.43]]) {
        pon(Fm.malla(T, F.entre(F.aTorso(cu, 0.05), 0.92, 1.03), { seg: 4, arco: a, doble: true }), "caqui", "chaleco", { k: 0.84 });
        pon(Fm.malla(T, F.entre(F.aTorso(cu, 0.051), 1.2, 1.27), { seg: 4, arco: a, doble: true }), "caqui", "chaleco", { k: 0.84 });
      }
      // los bastones: empuñadura con su correa, tubo de dos tramos, la rueda de nieve y la punta (en el eje del pivote)
      for (const [s, sg] of [["d", 1], ["i", -1]]) {
        const g = "baston_" + s, x = 0.004, z = sg * HZ;
        pon(Fm.malla(T, [[GR - 0.05, 0.016, 0.016, x, z], [GR + 0.02, 0.019, 0.019, x, z], [GR + 0.075, 0.017, 0.017, x, z], [GR + 0.09, 0.012, 0.012, x, z]], { seg: 12, tapa0: true, tapa1: true }), "negro", g);
        pon(new T.TorusGeometry(0.03, 0.004, 4, 12).rotateX(Math.PI / 2).rotateZ(0.5).translate(x - 0.01, GR + 0.07, z), "gris_oscuro", g, { suave: true });
        pon(Fm.malla(T, [[GR - 0.5, 0.0095, 0.0095, x, z], [GR - 0.05, 0.0095, 0.0095, x, z]], { seg: 12, lineal: true }), "plata", g);
        pon(Fm.malla(T, [[GR - 0.53, 0.012, 0.012, x, z], [GR - 0.49, 0.012, 0.012, x, z]], { seg: 12, lineal: true, tapa0: true, tapa1: true }), "negro", g);
        pon(Fm.malla(T, [[GR - L + 0.03, 0.0075, 0.0075, x, z], [GR - 0.5, 0.008, 0.008, x, z]], { seg: 12, lineal: true }), "plata", g, { k: 0.8 });
        pon(new T.CylinderGeometry(0.032, 0.024, 0.008, 12).translate(x, GR - L + 0.08, z), "negro", g, { suave: true });
        pon(new T.ConeGeometry(0.008, 0.035, 8).rotateX(Math.PI).translate(x, GR - L + 0.017, z), "gris_oscuro", g, { suave: true });
      }
    },
    anima(G, t, i, ctx, est) {
      const { nom, O } = MAQ.GENTE.pose(est);
      const guia = +O.mochila > 0;
      ver(G, "carga", !guia); ver(G, "carga_chica", guia); ver(G, "chaleco", guia);
      if (nom === "acostado" || O.carga === 0 || O.carga === false) { ver(G, "carga", false); ver(G, "carga_chica", false); }
      const kg = Math.floor(ctx.hash(i, 733) * GORROS.length) % GORROS.length;
      GORROS.forEach((_, k) => ver(G, "gorro_" + k, k === kg));
      ver(G, "pompon", ctx.hash(i, 734) < 0.5);
      // de subida: el torso se inclina hacia la cuesta
      if (nom === "caminar") G.torso[2] -= 0.13;
      const con = nom === "caminar" || nom === "de_pie";
      ver(G, "baston_d", con); ver(G, "baston_i", con);
      if (!con) return;
      // de pie, apoyado: los antebrazos al frente y las manos en las empuñaduras (los bastones quedan cortos y abiertos)
      if (nom === "de_pie") for (const s of ["d", "i"]) { G["brazo_" + s][2] = 0.12 + 0.01 * Math.sin(t * 1.7 + i); G["antebrazo_" + s][2] = 0.95; }
      const pend = 0, Tz = G.torso[2], lado = nom === "de_pie" ? 0.16 : 0.06;
      for (const s of ["d", "i"]) {
        const a = G["brazo_" + s][2], e = G["antebrazo_" + s][2], [hxm, hym] = mano(Tz, a, e);
        // el ángulo (respecto de la vertical, hacia adelante) con el que la punta queda en el suelo (y en la cuesta)
        let phi = 0;
        for (let k = 0; k < 3; k++) {
          const tip = 0.015 + pend * Math.max(0, hxm + L * Math.sin(phi)), c = (hym - tip) / (L * Math.cos(lado));
          phi = c >= 1 ? 0 : Math.acos(Math.max(-1, c));
        }
        const B = G["baston_" + s];
        B[0] = (s === "d" ? -1 : 1) * lado; B[1] = 0; B[2] = phi - (Tz + a + e);
      }
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
