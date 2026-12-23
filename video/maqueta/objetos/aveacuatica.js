// Objeto «aveacuatica» (ficha: aveacuatica.json): un ave acuática GENÉRICA, una zancuda de cuello y patas largas y pico
// largo, de un solo tono neutro (gris o crudo por instancia; pico y patas más oscuros). SIN ESPECIE: no afirma garza,
// garceta ni cigüeña; ni su color ni su tamaño cuentan una especie (las medidas son las de una zancuda mediana: ≈ 1 m de
// alto de pie y ≈ 1.6 m de punta a punta de las alas). En METROS (x adelante = el pico, y arriba, z a su derecha; el
// origen en el suelo o en la superficie del agua, bajo el tronco). Lo dibujan las piezas que lo `usa`n (actor, flujo)
// con ctx.flota; con `tamano` 6–8 se lee como silueta en vuelo a 300–720 m y con 1–3, de cerca a 5–60 m.
// Sobre el esqueleto de ave del kit fauna (MAQ.FAUNA.ave: tronco → cuello → cabeza, alas, cola, patas de dos tramos);
// la POSE es propia (una zancuda no se mueve como una guacamaya) y suma tres grupos sin padre que quedan en el agua:
// `onda_d` / `onda_i` (los anillos que abre cada pata al pisar el agua) y `onda_p` (el del pico al pescar).
// POSES: `posado` (o `posada`: de pie en la orilla o en las raíces, con `lev_m`; respira, mira, se encoge), `caminar`
// (paso lento de acecho que levanta la pata y la dobla), `vadear` (camina con el agua a media pata: el cuerpo baja
// `pose_param.alto` m, 0.2 por defecto, y cada pisada abre un anillo), `pescar` (quieta en el agua, el cuello recogido;
// cada 5–7 s lanza el pico al agua y abre un anillo) y `volar` (cuello estirado, patas atrás, aleteo lento de
// `pose_param.periodo` s, 0.8 por defecto, con planeos cortos; el actor la lleva a su altura con `lev_m`) y
// `volar_lejos` (la misma, con la silueta ×2.5 sobre su `tamano`: con 8, ≈ 40 m de envergadura, para que se lea a
// 300–720 m; solo en tomas lejanas, donde no hay nada con qué compararla; el actor no pasa de `tamano` 8). Sin `pose`:
// `volar` si va a más de 2.5 m/s, `caminar` si avanza y `posado` si no. Todo es función pura de t (fase por instancia
// con ctx.hash). Sin luces: de noche se lee por la silueta. Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const fr = (x) => x - Math.floor(x);
  const PA = { x: -0.01, y: 0.55, z: 0.045, muslo: 0.21, r: 0.011, color: "gris_oscuro", dedo: 0.065 };
  const PLIEGA = 1.32, ALA_PLEGADA = 0.56;          // el ala plegada: abatida hacia atrás y más corta (se dobla en la muñeca)
  const PICO_X = 0.46;                               // dónde toca el agua el pico al pescar (m adelante del origen)
  const base = MAQ.FAUNA.ave({
    medidas: { largo_m: 0.7, ancho_m: 0.24, alto_m: 1.05 }, tintes: ["gris", "crudo"], zancada: 0.34, celda: 0.01,
    // el tronco: de la rabadilla al pecho, alzado adelante (≈ 24°), estrecho y largo
    tronco: [[-0.2, 0.55, 0.035, 0.03, 0.035], [-0.14, 0.56, 0.075, 0.065, 0.075], [-0.05, 0.59, 0.09, 0.085, 0.095],
      [0.04, 0.63, 0.085, 0.08, 0.09], [0.11, 0.67, 0.06, 0.055, 0.06], [0.14, 0.7, 0.035, 0.035, 0.035]],
    // el cuello largo en S suave: sale del pecho, sube, se recoge y adelanta la cabeza
    cuello: [[0.11, 0.68, 0.045], [0.15, 0.75, 0.033], [0.15, 0.83, 0.028], [0.12, 0.9, 0.026], [0.13, 0.96, 0.025], [0.17, 0.99, 0.024]],
    // la cabeza chica y el pico largo, recto y en punta (oscuro, sin afirmar color de especie)
    cabeza: { r: 0.036, pico: { largo: 0.14, alto: 0.026, ancho: 0.02, cae: 0.004, color: "gris_oscuro" }, ojo: "ojo" },
    // alas anchas: ≈ 1.6 m de punta a punta abiertas
    ala: { x: 0.06, y: 0.64, z: 0.07, largo: 0.72, cuerda: 0.3, flecha: 0.35, grosor: 0.012 },
    cola: { x: -0.17, y: 0.555, largo: 0.15, ancho: 0.1, sube: -0.25, punta: 0.5, grosor: 0.014 },
    pata: PA,
    plumaje() { return { liso: "tinte" }; },
    // los anillos de agua: tres aros por grupo, finos, en la superficie (y = 0), del color del agua aclarado
    extra(K) {
      const { ctx, T, pon } = K, tonos = ctx.tonos, noche = ctx.ES.modo === 1, costa = ctx.lin(ctx.COL.costa), LUZ = noche ? 0.25 : 0.3;
      const onda = (f) => tonos.agua.clone().lerp(costa, (noche ? 0.55 : 0.65) * (1 - 0.5 * f));
      const aros = (grupo, cx, cz, r0) => { for (let k = 0; k < 3; k++) pon(new T.TorusGeometry(r0 + r0 * 0.9 * k, 0.008 - 0.0015 * k, 4, 32).rotateX(Math.PI / 2).translate(cx, 0.012, cz), onda(k / 2), grupo, { luz: LUZ }); };
      aros("onda_d", PA.x + 0.1, PA.z, 0.06);
      aros("onda_i", PA.x + 0.1, -PA.z, 0.06);
      aros("onda_p", PICO_X, 0, 0.07);
    },
  });
  const grupos = Object.assign({}, base.grupos, {
    onda_d: { pivote: [PA.x + 0.1, 0, PA.z] }, onda_i: { pivote: [PA.x + 0.1, 0, -PA.z] }, onda_p: { pivote: [PICO_X, 0, 0] },
  });
  const POSES = ["posado", "caminar", "vadear", "pescar", "volar", "volar_lejos"];
  const LEJOS = 2.5;                                 // volar_lejos: la silueta agrandada para la toma lejana (con tamano 8 ≈ ×20)
  const ALIAS = { posada: "posado", quieta: "posado", comer: "pescar", caminar_agua: "vadear" };
  const cero = () => [0, 0, 0, 0, 0, 0, 1];
  // las alas plegadas contra el cuerpo (de canto, hacia atrás)
  const plegar = (G) => { G.ala_d = [0, -PLIEGA, 1.2, 0, 0, 0, ALA_PLEGADA]; G.ala_i = [0, PLIEGA, 1.2, 0, 0, 0, ALA_PLEGADA]; };
  // un anillo que nace con la fase 0 y se abre y apaga hasta la fase 1
  const anillo = (f) => [0, 0, 0, 0, 0, 0, 0.5 + 2.2 * s3(f), Math.max(0, 1 - f)];
  // el paso: la cadera va y viene; la pata que avanza se alza y dobla el tarso (el pie atrás) y se estira al apoyar
  function paso(G, w, amp, alza) {
    const s = Math.sin(w), c = Math.cos(w);
    G.pata_d[2] = amp * s + 0.14 * Math.max(0, c); G.pata_i[2] = -amp * s + 0.14 * Math.max(0, -c);
    G.tarso_d[2] = -alza * Math.pow(Math.max(0, c), 1.4); G.tarso_i[2] = -alza * Math.pow(Math.max(0, -c), 1.4);
    return s;
  }
  base.grupos = grupos;
  base.poses = POSES.concat(["posada"]);   // «posada» = posado (el nombre del brief)
  base.pose = function (t, i, ctx, est) {
    const h = ctx.hash, E = est || {}, O = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose || null };
    const vel = E.vel !== null && E.vel !== undefined ? Math.abs(E.vel) : null, dist = typeof E.dist === "number" ? E.dist : null;
    let nom = O.nombre || O.pose || null; nom = ALIAS[nom] || nom;
    if (!nom || POSES.indexOf(nom) < 0) nom = vel !== null && vel > 2.5 ? "volar" : vel === null || vel > 0.1 ? "caminar" : "posado";
    const G = {}; for (const g of Object.keys(grupos)) G[g] = cero();
    for (const g of ["onda_d", "onda_i", "onda_p"]) G[g] = [0, 0, 0, 0, 0, 0, 0, 0];
    const f0 = h(i, 41), resp = Math.sin(TAU * (t / 2.6 + f0));
    // la mirada lenta, con pausas (no gira la cabeza todo el tiempo)
    const mira = Math.sin(TAU * (t / 6.1 + f0)) * s3(Math.abs(Math.sin(TAU * (t / 9.7 + h(i, 42)))) * 1.6);
    const hondo = typeof O.alto === "number" ? Math.max(0, Math.min(0.4, O.alto)) : 0.2;

    if (nom === "volar" || nom === "volar_lejos") {
      // cuerpo nivelado, cuello estirado adelante, patas atrás; aletea lento y cada 5–7 s planea ≈ 1.5 s
      const per = typeof O.periodo === "number" && O.periodo > 0.2 ? O.periodo : 0.8;
      const w = TAU * (t / per + f0), fl = Math.sin(w);
      const C = 5 + 2 * h(i, 43), q = fr(t / C + h(i, 44)) * C, pl = 1.5;
      const env = Math.max(1 - s3((q - (C - pl)) / 0.4), s3((q - (C - 0.45)) / 0.45));   // 1 = aletea, 0 = planea
      const a = env * -(0.08 + 0.58 * fl) + (1 - env) * 0.1;
      G.ala_d[0] = a; G.ala_i[0] = -a;
      G.tronco[2] = -0.35 + 0.02 * env * Math.cos(w); G.tronco[4] = 0.025 * env * Math.cos(w);
      G.cuello[2] = -0.88; G.cabeza[2] = 1.08 + 0.03 * Math.sin(TAU * (t / 3.3 + f0));
      G.cuello[1] = 0.05 * mira;
      for (const s of ["d", "i"]) { G["pata_" + s][2] = -1.07 + 0.03 * Math.sin(w + 1); G["tarso_" + s][2] = -0.08; }
      G.cola[2] = 0.05 * fl * env;
      if (nom === "volar_lejos") G.cuerpo[6] = LEJOS;
      return G;
    }
    plegar(G);
    G.tronco[4] = 0.003 * resp; G.cola[2] = 0.05 * Math.sin(TAU * (t / 3.7 + f0));
    if (nom === "posado") {
      // de pie: a ratos se encoge (el cuello baja hacia los hombros) y a ratos se estira a mirar
      const enc = s3(Math.sin(TAU * (t / 13 + h(i, 45))) * 1.5 + 0.2);
      G.cuello[4] = -0.07 * enc; G.cuello[2] = 0.12 * enc; G.cabeza[2] = -0.1 * enc;
      G.cuello[1] = 0.12 * mira; G.cabeza[1] = 0.45 * mira;
      return G;
    }
    if (nom === "caminar" || nom === "vadear") {
      const agua = nom === "vadear", per = agua ? 1.9 : 1.4, zan = agua ? 0.28 : 0.34;
      const w = TAU * (dist !== null ? dist / zan + f0 : t / per + f0);
      const s = paso(G, w, agua ? 0.3 : 0.34, agua ? 1.0 : 0.85);
      // la cabeza empuja adelante con cada pisada (el cabeceo de las zancudas) y el cuello va más bajo en el agua
      G.cuello[3] = 0.018 * Math.sin(2 * w); G.tronco[4] += 0.006 * Math.abs(s);
      G.cuello[1] = 0.06 * mira; G.cabeza[1] = 0.25 * mira;
      if (agua) {
        G.cuerpo[4] = -hondo; G.cuello[2] = -0.22; G.cabeza[2] = 0.12;
        // cada pisada abre su anillo (la pata d apoya cuando sen = 1; la i, cuando sen = −1)
        G.onda_d = anillo(fr(w / TAU - 0.25)); G.onda_i = anillo(fr(w / TAU - 0.75));
      }
      return G;
    }
    // pescar: quieta con el agua a media pata, el cuello recogido y la cabeza hacia el agua; el lance al final del ciclo
    G.cuerpo[4] = -hondo;
    const C = 5 + 2 * h(i, 46), q = fr(t / C + h(i, 47)) * C, L = 1.0, d = (q - (C - L)) / L;
    let cz = 0.2, cy = -0.06, kz = -0.38, tz = 0;
    if (d > 0) {
      // se tensa (0–0.25), lanza (0.25–0.4), queda con el pico en el agua (0.4–0.6) y vuelve (0.6–1)
      const lanza = s3((d - 0.25) / 0.15) * (1 - s3((d - 0.6) / 0.4)), tensa = s3(d / 0.25) * (1 - s3((d - 0.25) / 0.1));
      cz = 0.2 + 0.12 * tensa - 1.75 * lanza; cy = -0.06 - 0.03 * tensa + 0.04 * lanza; kz = -0.38 + 0.2 * lanza; tz = -0.28 * lanza;
    }
    G.cuello[2] = cz; G.cuello[4] = cy; G.cabeza[2] = kz; G.tronco[2] = tz;
    G.cuello[1] = 0.05 * mira * (d > 0 ? 0 : 1); G.cabeza[1] = 0.18 * mira * (d > 0 ? 0 : 1);
    // el anillo del pico nace cuando toca el agua (d ≈ 0.4) y se abre 1.6 s
    const desde = (q - (C - L + 0.4 * L) + C) % C;
    if (desde < 1.6) G.onda_p = anillo(desde / 1.6);
    return G;
  };
  MAQ.OBJETOS.aveacuatica = base;
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
