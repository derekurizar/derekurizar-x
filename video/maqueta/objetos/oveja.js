// Objeto «oveja» (ficha: oveja.json): una oveja criolla de lana tupida, sin raza afirmada. Personaje de la biblioteca
// design/personajes/ (grupo animal), sobre el kit fauna: tronco de lana con rizos y vellones que rompen la silueta,
// cuello corto, cabeza fina con orejas de lado y copete de lana, patas delgadas que asoman bajo el vellón, cola corta.
// El color de la lana es el de la instancia (`variante`): casi siempre clara, a veces café o negra. Poses: quieto,
// caminar, trotar, comer y echado. Lo que suma al kit (todo puro de t, desfasado por instancia con ctx.hash):
// - comer: la oveja pasta de verdad: el hocico barre la hierba a un lado y al otro, mastica, cada tanto da un paso corto
//   con una mano y alza la cabeza a mirar mientras rumia, y vuelve a bajar (`pose_param.periodo` = segundos del ciclo,
//   `fase` lo corre).
// - echado: rumia (la quijada) y alza la cabeza de vez en cuando.
// - siempre: la cola corta se sacude a ratos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const fr = (x) => x - Math.floor(x);
  const campana = (u, a, b) => { if (u <= a || u >= b) return 0; const s = (u - a) / (b - a); return Math.sin(Math.PI * s) ** 2; };
  const hz = (a, b) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);       // el azar fijo de la geometría (no depende de t)

  const base = MAQ.FAUNA.cuadrupedo({
    dx: -0.12, celda: 0.012, medidas: { largo_m: 1.3, ancho_m: 0.56, alto_m: 0.92 }, zancada: 0.75, comer: [-1.05, -0.45],
    echado: { baja: -0.29 },
    // el tronco de la grupa al pecho: [x, y, medio ancho, lomo, vientre] (con la lana: un barril ancho y alto)
    tronco: [[-0.5, 0.6, 0.08, 0.08, 0.08], [-0.44, 0.6, 0.19, 0.17, 0.18], [-0.28, 0.6, 0.245, 0.205, 0.225], [-0.02, 0.59, 0.255, 0.21, 0.235],
      [0.22, 0.6, 0.24, 0.205, 0.225], [0.36, 0.62, 0.2, 0.18, 0.2], [0.45, 0.65, 0.1, 0.1, 0.11]],
    cuello: [[0.36, 0.66, 0.13, 0.13, 0.14], [0.48, 0.76, 0.095, 0.095, 0.1], [0.58, 0.86, 0.07, 0.07, 0.075]],
    hombro: [0.3, 0.5, 0.12], codo: [0.31, 0.25], mano: 0.02, cadera: [-0.33, 0.52, 0.12], corva: [-0.3, 0.25], pie_x: -0.34,
    pata_del: { r1: 0.06, r2: 0.03, r3: 0.023 }, pata_tra: { r1: 0.072, r2: 0.032, r3: 0.023 }, garra: { largo: 0.045, alto: 0.04, ancho: 0.036 },
    cola: [[-0.5, 0.64, 0.05], [-0.55, 0.54, 0.048], [-0.56, 0.44, 0.04], [-0.55, 0.36, 0.024]],
    cabeza: { largo: 0.25, ancho: 0.12, alto: 0.135, hocico: 0.042, cae: 0.09, sube: 0.01, color: "tinte", nariz: "nariz",
      orejas: { tipo: "caida", alto: 0.1, x: 0.24, color: "tinte" } },
    tintes: ["crudo", "blanco", "beige", "crudo", "blanco", "cafe_claro", "crudo", "negro"],
    pelaje(C, TL) {
      const b = C("blanco"), rizo = b.clone().multiplyScalar(0.9), hondo = b.clone().multiplyScalar(0.83), pata = b.clone().multiplyScalar(0.7);
      // la lana: rizos en sombra sobre el vellón (con el color de la instancia encima), y las patas sin lana, más oscuras
      const lana = TL.motas(TL.motas(b, rizo, 0.03, 0.8, 0.36), hondo, 0.02, 0.4, 0.3);
      return { liso: "tinte", tronco: lana, patas: TL.liso(pata), cola: lana, garra: C("pezuna") };
    },
    extra(K) {
      const { T, Fm, pon, C } = K, TR = this.tronco, NK = this.cuello, H = this.hombro, CA = this.cadera;
      // los VELLONES: bultos de lana sobre el lomo y los costados (no en la panza), la silueta rota de una oveja
      const anillo = (x) => { for (let k = 1; k < TR.length; k++) if (x <= TR[k][0]) { const a = TR[k - 1], b = TR[k], s = (x - a[0]) / (b[0] - a[0] || 1);
        return [0, 1, 2, 3, 4].map((j) => a[j] + (b[j] - a[j]) * s); } return TR[TR.length - 1]; };
      const x0 = TR[1][0] + 0.02, x1 = TR[TR.length - 2][0];
      let n = 0;
      for (let fx = 0; fx < 7; fx++) for (let fa = 0; fa < 7; fa++) {
        const x = x0 + (x1 - x0) * (fx + 0.15 + 0.7 * hz(fx, fa)) / 7, A = anillo(x);
        const ang = (-1.15 + 2.3 * (fa + 0.2 + 0.6 * hz(fa, fx + 9)) / 7);          // del costado izquierdo al derecho, por arriba
        const ry = A[3], rz = A[2], y = A[1] + Math.cos(ang) * ry * 0.86, z = Math.sin(ang) * rz * 0.9;
        const r = 0.055 + 0.035 * hz(fx + 3, fa + 5), deja = 0.8 + 0.25 * hz(fx + 7, fa);
        pon(Fm.esfera(T, [r * 1.15, r * 0.7 * deja, r], [x, y - 0.01, z], { seg: [12, 8] }), "tinte", "lomo");
        n++;
      }
      // la grupa redonda y el pecho, con más lana
      pon(Fm.esfera(T, [0.12, 0.17, 0.2], [TR[1][0] + 0.02, TR[1][1] + 0.02, 0], { seg: [12, 9] }), "tinte", "lomo");
      pon(Fm.esfera(T, [0.11, 0.15, 0.17], [TR[TR.length - 2][0] + 0.04, TR[TR.length - 2][1] - 0.04, 0], { seg: [12, 9] }), "tinte", "lomo");
      // la lana del cuello, que sube hasta la nuca
      for (let k = 0; k < NK.length - 1; k++) pon(Fm.esfera(T, [NK[k][2] * 0.9, NK[k][2] * 1.05, NK[k][2] * 1.1], [NK[k][0], NK[k][1] + 0.01, 0], { seg: [10, 7] }), "tinte", "cuello");
      // los muslos y los brazos con su lana: el vellón baja hasta medio hueso y la pata delgada asoma debajo
      for (const sg of [1, -1]) {
        const s = sg > 0 ? "d" : "i";
        pon(Fm.esfera(T, [0.1, 0.13, 0.085], [H[0] - 0.01, H[1] - 0.06, sg * H[2]], { seg: [10, 7] }), "tinte", "pata_d" + s);
        pon(Fm.esfera(T, [0.12, 0.15, 0.095], [CA[0] + 0.01, CA[1] - 0.07, sg * CA[2]], { seg: [10, 7] }), "tinte", "pata_t" + s);
      }
      // el copete de lana sobre la frente, entre las orejas
      const cx = NK[NK.length - 1][0] + 0.03, cy = NK[NK.length - 1][1] + 0.08;
      pon(Fm.esfera(T, [0.065, 0.045, 0.06], [cx, cy, 0], { seg: [10, 7] }), "tinte", "cabeza");
      pon(Fm.esfera(T, [0.04, 0.035, 0.035], [cx + 0.045, cy - 0.005, 0], { seg: [8, 6] }), "tinte", "cabeza");
      return n;
    },
  });

  const POSES = base.poses;
  MAQ.OBJETOS.oveja = Object.assign({}, base, {
    pose(t, i, ctx, est) {
      const G = base.pose(t, i, ctx, est), h = ctx.hash, E = est || {};
      const O = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose || null };
      const vel = E.vel !== null && E.vel !== undefined ? E.vel : null;
      let nom = O.nombre || O.pose || null;
      if (!nom || POSES.indexOf(nom) < 0) nom = vel === null || vel > 0.15 ? "caminar" : "quieto";
      // la cola corta se sacude a ratos (no se mece como la de una vaca)
      const sac = campana(fr(t / (3.1 + 1.6 * h(i, 41)) + h(i, 42)), 0.0, 0.18);
      G.cola1[1] = 0.1 * G.cola1[1] + 0.45 * sac * Math.sin(TAU * t / 0.22);
      G.cola2[1] *= 0.4; G.cola3[1] *= 0.4;
      if (nom === "comer") {
        const P = typeof O.periodo === "number" && O.periodo > 1 ? O.periodo : 7 + 5 * h(i, 31);
        const u = fr(t / P + (typeof O.fase === "number" ? O.fase : 0) + h(i, 32));
        const alza = campana(u, 0.66, 0.94);                                // alza la cabeza y mira mientras rumia
        const paso = campana(u, 0.12, 0.3), lado = h(i, 33) < 0.5 ? "d" : "i";   // un paso corto con una mano
        const barre = Math.sin(TAU * (t / (2.6 + 0.8 * h(i, 34)) + h(i, 35)));   // el hocico barre la hierba
        const tira = Math.max(0, Math.sin(TAU * (t / 1.3 + h(i, 36)))) ** 6;     // arranca un bocado: un tirón corto
        const mast = Math.sin(TAU * (t / 0.55 + h(i, 37)));
        // el hocico llega a la hierba: el cuello baja casi a plomo, la cabeza queda vertical, el lomo se inclina un poco
        // al frente y las manos se abren hacia adelante (de pie, sin hundirse)
        const abajo = 1 - alza;
        G.lomo[2] = -0.05 * abajo; G.pata_dd[2] += 0.08 * abajo; G.pata_di[2] += 0.08 * abajo; G.pata_td[2] -= 0.04 * abajo; G.pata_ti[2] -= 0.04 * abajo;
        G.cuello[2] = abajo * (-1.62 + 0.05 * tira) + alza * -0.1;
        G.cabeza[2] = abajo * (0.3 + 0.05 * mast - 0.1 * tira) + alza * (0.08 + 0.03 * mast);
        G.cuello[1] = (1 - alza) * 0.22 * barre + alza * 0.35 * Math.sin(TAU * (t / 4.1 + h(i, 38)));
        G.cabeza[1] = (1 - alza) * 0.12 * barre + alza * 0.3 * Math.sin(TAU * (t / 4.1 + h(i, 38)) + 0.4);
        G.cabeza[0] = (1 - alza) * 0.08 * barre;
        G["pata_d" + lado][2] += 0.22 * paso; G["mano_d" + lado][2] += -0.55 * paso;
        G.lomo[2] += 0.015 * paso; G.lomo[4] += 0.006 * paso;
        G.lomo[0] = 0.012 * barre;                                          // el peso se carga al lado que come
        return G;
      }
      if (nom === "echado") {
        const P = typeof O.periodo === "number" && O.periodo > 1 ? O.periodo : 9 + 5 * h(i, 31);
        const u = fr(t / P + (typeof O.fase === "number" ? O.fase : 0) + h(i, 32)), alza = campana(u, 0.55, 0.85);
        G.cabeza[2] += 0.035 * Math.sin(TAU * (t / 0.7 + h(i, 37))) * (1 - alza) - 0.1 * (1 - alza) + 0.12 * alza;
        G.cuello[2] += 0.15 * alza; G.cuello[1] += 0.25 * alza * Math.sin(TAU * (t / 3.7 + h(i, 38)));
        G.cola1[1] *= 0.3;
        return G;
      }
      if (nom === "quieto") {
        // de pie: oreja atenta, la cabeza a media altura y alguna mirada brusca
        const giro = campana(fr(t / (5.5 + 2 * h(i, 43)) + h(i, 44)), 0.2, 0.42);
        G.cuello[2] += -0.1; G.cabeza[1] += 0.35 * giro * (h(i, 45) < 0.5 ? 1 : -1);
        G.cabeza[2] += 0.03 * Math.sin(TAU * (t / 0.6 + h(i, 37))) * (h(i, 46) < 0.6 ? 1 : 0);   // rumia
        return G;
      }
      return G;
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
