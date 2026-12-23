// Objeto «joven_urbano» (ficha: joven_urbano.json): un joven, de playera, pantalón de lona, gorra y tenis. Personaje de la biblioteca design/personajes/
// (grupo ladino / mestizo): se nombra por su papel, no por su origen, y su tono de piel es el de la instancia. Genérico:
// ropa lisa, sin marca, sin rótulo, sin la vestimenta de ningún pueblo, sin persona real. Cuerpo, vestuario y poses del
// kit figura (las poses son las de `persona`).
//
// DOS POSES PROPIAS (2026-12-12, brief «turistas» de Santiaguito), que `persona` no tiene y la receta resuelve en `anima`:
// - `grabar`: de pie, el brazo derecho en alto hacia adelante con el teléfono vertical (la pantalla hacia quien graba; de
//   noche, encendida), la cabeza alzada hacia lo que graba y un paneo lento del torso. Si el actor ARRANCA (su velocidad
//   pasa de ≈ 0.8 m/s), la pose se funde sola en `correr` con el teléfono todavía en la mano: «grababa… y bajaron
//   corriendo» con un solo actor (quieto mientras graba, `claves` que lo echan a andar después).
// - `correr`: zancada larga con rodilla alta, el torso inclinado al frente, los brazos doblados que bracean y el rebote del
//   cuerpo; sin teléfono (`pose_param: {mochila: 1}` vale). Detenido, se queda jadeando, inclinado.
// Todo es función pura de t y de la velocidad que pasa el actor (ctx.hash para el desfase por instancia). Las publica
// MAQ.POSES_PRISA (poses, grupo del teléfono, sus partes y `anima`) para que otra receta del kit figura las adopte.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const CADERA = 0.88, HOMBRO = 1.4, CODO = 1.11, MUNECA = 0.85, HZ = 0.255;
  const L1 = HOMBRO - CODO, L2 = CODO - MUNECA + 0.05, LT = HOMBRO - CADERA;   // el brazo de `persona` (con la mano)
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const PIVOTE_TEL = [0.01, MUNECA - 0.06, HZ];
  const HUESOS = ["torso", "cabeza", "brazo_d", "brazo_i", "antebrazo_d", "antebrazo_i", "pierna_d", "pierna_i", "espinilla_d", "espinilla_i"];
  // la mano hacia (tx, ty) del cuerpo, con el torso inclinado th y el cuerpo corrido dy → [rz del brazo (rel. al torso), rz del codo]
  const ik = (tx, ty, th, dy) => {
    const sx = -LT * Math.sin(th), sy = CADERA + dy + LT * Math.cos(th);
    const vx = tx - sx, vy = ty - sy, d = Math.max(0.06, Math.min(L1 + L2 - 0.005, Math.hypot(vx, vy)));
    const fT = Math.atan2(vx, -vy);
    const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const b = Math.acos(Math.max(-1, Math.min(1, (L2 * L2 + d * d - L1 * L1) / (2 * L2 * d))));
    return [fT - a - th, a + b];
  };
  // GRABAR: {hueso: [rx, ry, rz, dx, dy, dz]} y el giro que endereza el teléfono en la mano
  function grabar(t, i, h) {
    const respira = Math.sin(TAU * (t / (3.2 + 0.6 * h(i, 95)) + h(i, 96)));
    const pan = 0.08 * Math.sin(TAU * (t / (6 + 2 * h(i, 97)) + h(i, 98)));      // sigue lo que graba, despacio
    const tiembla = 0.005 * Math.sin(TAU * (t * 1.7 + h(i, 99)));
    const th = 0.05 + 0.008 * respira;
    const [a, e] = ik(0.34, 1.72 + tiembla, th, 0), [ai, ei] = ik(0.2, 1.06, th, 0);
    return { P: { torso: [0, pan, th, 0, 0, 0], cabeza: [0, pan * 0.4, 0.2, 0, 0, 0],
      brazo_d: [-0.14, 0, a, 0, 0, 0], antebrazo_d: [0, 0, e, 0, 0, 0], brazo_i: [0.16, 0, ai, 0, 0, 0], antebrazo_i: [0, 0, ei, 0, 0, 0],
      pierna_d: [-0.05, 0, 0.12, 0, 0, 0], espinilla_d: [0, 0, -0.1, 0, 0, 0], pierna_i: [0.05, 0, -0.08, 0, 0, 0], espinilla_i: [0, 0, -0.03, 0, 0, 0] },
      tel: -(th + a + e) + 0.08, dy: 0 };
  }
  // CORRER: la zancada por reloj (cada instancia con su cadencia), el cuerpo que rebota
  function correr(t, i, h) {
    const per = 0.62 + 0.08 * h(i, 91), w = TAU * (t / per + h(i, 92)), s = Math.sin(w), c = Math.cos(w);
    const th = -0.2, dy = 0.03 * Math.abs(c) - 0.02;
    const b = 0.6 * s;
    return { P: { torso: [0, 0.06 * s, th, 0, 0, 0], cabeza: [0, -0.04 * s, 0.16, 0, 0, 0],
      brazo_d: [-0.1, 0, -b + 0.12, 0, 0, 0], antebrazo_d: [0, 0, 1.35 + 0.15 * s, 0, 0, 0],
      brazo_i: [0.1, 0, b + 0.12, 0, 0, 0], antebrazo_i: [0, 0, 1.35 - 0.15 * s, 0, 0, 0],
      pierna_d: [0, 0, 0.66 * s + 0.18, 0, 0, 0], espinilla_d: [0, 0, -(0.25 + 1.15 * Math.max(0, c)), 0, 0, 0],
      pierna_i: [0, 0, -0.66 * s + 0.18, 0, 0, 0], espinilla_i: [0, 0, -(0.25 + 1.15 * Math.max(0, -c)), 0, 0, 0] },
      tel: -(th + (-b + 0.12) + 1.35 + 0.15 * s) + 0.6, dy };
  }
  // JADEO: quien corría y se detiene, inclinado, respirando rápido
  function jadeo(t, i, h) {
    const r = Math.sin(TAU * (t / (0.9 + 0.2 * h(i, 93)) + h(i, 94))), th = -0.16 + 0.025 * r;
    const [a, e] = ik(0.26, 0.62, th, -0.03);
    return { P: { torso: [0, 0, th, 0, 0, 0], cabeza: [0, 0.1 * Math.sin(TAU * t / 5), 0.18, 0, 0, 0],
      brazo_d: [-0.05, 0, a, 0, 0, 0], antebrazo_d: [0, 0, e, 0, 0, 0], brazo_i: [0.05, 0, a, 0, 0, 0], antebrazo_i: [0, 0, e, 0, 0, 0],
      pierna_d: [-0.06, 0, 0.22, 0, 0, 0], espinilla_d: [0, 0, -0.32, 0, 0, 0], pierna_i: [0.06, 0, 0.12, 0, 0, 0], espinilla_i: [0, 0, -0.24, 0, 0, 0] },
      tel: 0, dy: -0.03 };
  }
  const mezcla = (A, B, k) => { const P = {}; for (const g of HUESOS) P[g] = A.P[g].map((v, j) => v + (B.P[g][j] - v) * k);
    return { P, tel: A.tel + (B.tel - A.tel) * k, dy: A.dy + (B.dy - A.dy) * k }; };
  // anima(G, t, i, ctx, est): solo toca a quien pidió `grabar` o `correr`; las demás poses quedan como las da `persona`
  function anima(G, t, i, ctx, est) {
    const n = est && est.pose && (est.pose.nombre || est.pose);
    if (G.telefono) G.telefono[6] = 0;
    if (n !== "grabar" && n !== "correr") return;
    const vel = est && typeof est.vel === "number" ? est.vel : null, h = ctx.hash;
    let R;
    if (n === "grabar") { const k = vel === null ? 0 : s3((vel - 0.8) / 1.2); R = k <= 0 ? grabar(t, i, h) : k >= 1 ? correr(t, i, h) : mezcla(grabar(t, i, h), correr(t, i, h), k); }
    else { const k = vel === null ? 1 : s3((vel - 0.3) / 0.9); R = k >= 1 ? correr(t, i, h) : k <= 0 ? jadeo(t, i, h) : mezcla(jadeo(t, i, h), correr(t, i, h), k); }
    for (const g of HUESOS) { const q = R.P[g]; for (let j = 0; j < 6; j++) G[g][j] = q[j]; }
    const c = G.cuerpo, e = c[6] === undefined || c[6] === null ? 1 : c[6];
    c[0] = 0; c[1] = 0; c[2] = 0; c[3] = 0; c[4] = R.dy * e; c[5] = 0;
    if (n === "grabar" && G.telefono) { G.telefono[2] = R.tel; G.telefono[6] = 1; }
  }
  // el teléfono en la mano derecha: cuerpo oscuro con su marco, la pantalla hacia quien graba (encendida de noche) y la
  // cámara atrás. Algo más grande que uno real (≈ 9 × 18 cm) para que se lea en la mano a 30 m con `tamano` 1.8
  function telefono(ctx, pon, C, K) {
    const { T, Fm } = K, [px, py, pz] = PIVOTE_TEL, x = px + 0.03, y = py + 0.04;
    const pant = ctx.ES && ctx.ES.noche ? ctx.lin(ctx.COL.luz) : C("gris");
    pon(Fm.caja(T, [0.016, 0.18, 0.09], [x, y, pz]), "negro", "telefono");
    pon(Fm.caja(T, [0.003, 0.164, 0.078], [x - 0.0085, y, pz]), pant, "telefono", { luz: ctx.ES && ctx.ES.noche ? 1 : 0.3 });
    pon(new T.CylinderGeometry(0.009, 0.009, 0.004, 12).rotateZ(Math.PI / 2).translate(x + 0.0095, y + 0.062, pz - 0.022), "gris_oscuro", "telefono");
    // los dedos que lo sujetan por el canto
    for (let k = 0; k < 3; k++) pon(Fm.esfera(T, [0.012, 0.011, 0.011], [x, y - 0.03 + 0.024 * k, pz + 0.048], { seg: [8, 6] }), "piel", "telefono");
  }
  MAQ.POSES_PRISA = { poses: ["grabar", "correr"], grupos: { telefono: { pivote: PIVOTE_TEL, padre: "antebrazo_d" } }, anima, telefono };
  const base = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelo: { estilo: "rapado", color: "negro" }, alto_extra: 0.03,
    tintes: ["blanco", "negro", "rojo", "gris", "amarillo", "azul", "verde_claro"], tintes2: ["mezclilla", "mezclilla_oscura", "negro", "caqui"],
    prendas: [{ tipo: "pantalon", color: "tinte2" }, { tipo: "camisa", color: "tinte", manga: "corta", largo: 0.84, cuello: "redondo" },
      { tipo: "gorra", color: "negro" }, { tipo: "calzado", estilo: "tenis", color: "blanco" }],
    grupos: MAQ.POSES_PRISA.grupos,
    anima,
    extra(ctx, pon, C, K) { telefono(ctx, pon, C, K); },
  });
  Object.defineProperty(base, "poses", { get() { return MAQ.OBJETOS.persona.poses.concat(MAQ.POSES_PRISA.poses); } });   // persona carga después
  MAQ.OBJETOS.joven_urbano = base;
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
