// Objeto «migrante» (ficha: migrante.json): UNA persona que viaja a pie (≈ 1.70 m, la talla varía por instancia), con una
// MOCHILA GRANDE a la espalda. Muñeco sin rostro, genérico (ninguna vestimenta de un pueblo, ninguna persona real, sin marca):
// gorra o sombrero de ala (según la instancia), camisa de manga larga (toma el color de la instancia: `tinte`), pantalón,
// zapatos y, en algunas instancias, una botella de agua en la mano izquierda. La mochila (segundo color de la instancia:
// `tinte2`) lleva cuerpo, tapa, bolsas laterales, una colchoneta enrollada encima, correas que pasan por los hombros y una
// cinta en la cintura. Low-poly con primitivas de three.js, en METROS (x adelante, y arriba, z a su derecha; el origen en el
// suelo, al centro). Lo dibujan las piezas que lo `usa`n (actor, flujo) con ctx.flota.
// ESQUELETO (grupos anidados con `padre`): `cuerpo` (raíz: lleva la talla y baja al sentarse) → `torso` (cadera) → `cabeza`
// (cuello) → `gorra` | `sombrero`; `torso` → `mochila` (pivote en lo alto de la espalda: se mece al andar) · `brazo_d|i`
// (hombro) → `antebrazo_d|i` (codo; la mano) → `botella` (mano izquierda); `torso` → `nino` (a la cadera izquierda) · `bulto`
// (al hombro derecho); `cuerpo` → `pierna_d|i` (cadera) → `espinilla_d|i` (rodilla). `asiento`: la mochila tumbada en el
// suelo, sin padre de torso (cuelga de `cuerpo` sin su bajada), donde se sienta.
// POSES (`est.pose`: nombre, o {nombre, carga: "nino"|"bulto", botella: bool}): caminar (paso cansado de 1.15–1.4 s, el torso
// inclinado bajo el peso, la cabeza baja, la mochila se mece con cada paso; una mano en la correa), de_pie (respira, cambia
// el peso de pie, mira alrededor, las dos manos en las correas; quien trae botella bebe cada 7–10 s), sentado (sobre la
// mochila tumbada, codos en las rodillas, la cabeza baja; bebe si trae botella), cargar (un niño a la cadera izquierda o un
// bulto al hombro derecho, según la instancia o `carga`; camina con él si avanza). Sin pose: caminar si vel > 0.3 m/s (o si
// nadie da la velocidad), de_pie si no. Todo es función pura de t, desfasada por instancia con ctx.hash(i).
// Sin colores escritos: todo sale de ctx.tonos, ctx.COL y ctx.lin.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const CADERA = 0.86, RODILLA = 0.46, HOMBRO = 1.37, CUELLO = 1.42, CODO = 1.09, MUNECA = 0.84;
  const PZ = 0.095, HZ = 0.25, L1 = HOMBRO - CODO, L2 = CODO - MUNECA + 0.05, LT = HOMBRO - CADERA;
  const MX = -0.155;                      // la cara de la espalda (donde se apoya la mochila)
  const TAU = 2 * Math.PI, SENT = 0.4;    // la altura del asiento (la mochila tumbada)
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const fr = (x) => ((x % 1) + 1) % 1;
  const POSES = ["caminar", "de_pie", "sentado", "cargar"];
  const ACC = ["gorra", "sombrero", "botella", "nino", "bulto", "asiento"];
  // IK de dos huesos del brazo en su plano: la mano hacia (tx, ty) con el torso inclinado th y el cuerpo corrido dy
  const ik = (tx, ty, th, dy) => {
    const sx = -LT * Math.sin(th), sy = CADERA + dy + LT * Math.cos(th);
    const vx = tx - sx, vy = ty - sy, d = Math.max(0.06, Math.min(L1 + L2 - 0.005, Math.hypot(vx, vy)));
    const fT = Math.atan2(vx, -vy);
    const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const b = Math.acos(Math.max(-1, Math.min(1, (L2 * L2 + d * d - L1 * L1) / (2 * L2 * d))));
    return [fT - a - th, a + b];
  };
  // IK de la pierna: la suela hacia (fx, fy) con el cuerpo corrido (dx, dy) → [rz del muslo, rz de la rodilla]
  const ikPierna = (fx, fy, dx, dy) => {
    const A = CADERA - RODILLA, C = RODILLA, vx = fx - dx, vy = fy - (CADERA + dy);
    const d = Math.max(0.1, Math.min(A + C - 0.003, Math.hypot(vx, vy))), fT = Math.atan2(vx, -vy);
    const al = Math.acos(Math.max(-1, Math.min(1, (A * A + d * d - C * C) / (2 * A * d))));
    const be = Math.acos(Math.max(-1, Math.min(1, (C * C + d * d - A * A) / (2 * C * d))));
    return [fT + al, -(al + be)];
  };
  MAQ.OBJETOS.migrante = {
    medidas: { largo_m: 0.75, ancho_m: 0.6, alto_m: 1.78 },
    poses: POSES,
    grupos: {
      cuerpo: { pivote: [0, 0, 0] },
      torso: { pivote: [0, CADERA, 0], padre: "cuerpo" },
      cabeza: { pivote: [0, CUELLO, 0], padre: "torso" },
      gorra: { pivote: [0, 1.62, 0], padre: "cabeza" },
      sombrero: { pivote: [0, 1.62, 0], padre: "cabeza" },
      mochila: { pivote: [MX - 0.05, HOMBRO - 0.02, 0], padre: "torso" },
      brazo_d: { pivote: [0, HOMBRO, HZ], padre: "torso" },
      brazo_i: { pivote: [0, HOMBRO, -HZ], padre: "torso" },
      antebrazo_d: { pivote: [0, CODO, HZ], padre: "brazo_d" },
      antebrazo_i: { pivote: [0, CODO, -HZ], padre: "brazo_i" },
      botella: { pivote: [0, MUNECA - 0.05, -HZ], padre: "antebrazo_i" },
      nino: { pivote: [0.08, CADERA + 0.08, -0.2], padre: "torso" },
      bulto: { pivote: [0, HOMBRO + 0.08, 0.2], padre: "torso" },
      pierna_d: { pivote: [0, CADERA, PZ], padre: "cuerpo" },
      pierna_i: { pivote: [0, CADERA, -PZ], padre: "cuerpo" },
      espinilla_d: { pivote: [0, RODILLA, PZ], padre: "pierna_d" },
      espinilla_i: { pivote: [0, RODILLA, -PZ], padre: "pierna_i" },
      asiento: { pivote: [0, 0, 0] },
    },
    // la camisa por instancia: tonos de tela gastada (arena, oliva, gris, vino, azul deslavado); nunca el acento
    variantes(ctx) {
      const { tonos, COL, lin, ES } = ctx;
      if (ES.dia) return [tonos.arena.clone().lerp(tonos.linea, 0.2), lin(COL.tierra_baja).lerp(tonos.linea, 0.35),
        tonos.linea.clone().lerp(lin(COL.costa), 0.4), tonos.techo.clone().lerp(tonos.linea, 0.4), lin(COL.mar).lerp(tonos.secundario, 0.45),
        tonos.secundario.clone().lerp(tonos.arena, 0.35)];
      return tonos.vehiculos;
    },
    // la mochila por instancia (multiplica su blanco): oscuras y de lona, que se lean contra la camisa
    variantes2(ctx) {
      const { tonos, COL, lin, ES } = ctx;
      const base = [tonos.linea.clone().lerp(tonos.muro, 0.25), lin(COL.mar).lerp(tonos.linea, 0.6), lin(COL.tierra_baja).lerp(tonos.linea, 0.55),
        tonos.techo.clone().lerp(tonos.linea, 0.6), lin(COL.tierra_alta).lerp(tonos.linea, 0.5)];
      return ES.dia ? base : base.map((c) => c.lerp(tonos.secundario, 0.35));
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1), dia = !!(ES && ES.dia), noche = ES && ES.modo === 1;
      const L = (k) => (lin && COL && COL[k] ? lin(COL[k]) : tonos.techo.clone());
      const piel = dia ? L("tierra_media").lerp(tonos.secundario, 0.28) : tonos.secundario.clone().lerp(tonos.techo, 0.4);
      const pantalon = dia ? L("mar").lerp(tonos.linea, 0.55) : tonos.linea.clone().lerp(tonos.muro, 0.5);
      const zapato = tonos.linea.clone().lerp(tonos.muro, noche ? 0.3 : 0.1);
      const suela = zapato.clone().lerp(tonos.secundario, 0.25);
      const pelo = tonos.linea.clone().lerp(tonos.muro, noche ? 0.4 : 0.12);
      const gorra = dia ? tonos.linea.clone().lerp(L("tierra_baja"), 0.4) : tonos.secundario.clone().lerp(tonos.muro, 0.4);
      const paja = noche ? L("luces").lerp(tonos.techo, 0.3) : ES && ES.modo === 4 ? tonos.techo.clone() : L("luces").lerp(tonos.arena, 0.55);
      const correa = tonos.linea.clone().lerp(tonos.muro, 0.2);
      const hebilla = tonos.secundario.clone().lerp(tonos.muro, 0.4);
      const rollo = dia ? L("tierra_alta").lerp(tonos.linea, 0.3) : tonos.arena.clone().lerp(tonos.linea, 0.25);
      const agua = dia ? L("costa").lerp(tonos.secundario, 0.55) : tonos.secundario.clone().lerp(L("costa"), 0.4);
      const tapon = tonos.secundario.clone().lerp(tonos.muro, 0.2);
      const tela = dia ? L("tierra_media").lerp(tonos.arena, 0.5) : tonos.arena.clone().lerp(tonos.linea, 0.2);
      const ninoRopa = dia ? L("costa").lerp(tonos.linea, 0.35) : tonos.secundario.clone().lerp(L("costa"), 0.3);
      const P = [
        // CUERPO: la cadera y el cinturón
        { geo: B(T, 0.25, 0.14, 0.36, 0, CADERA - 0.1, 0), color: pantalon, grupo: "cuerpo" },
        { geo: B(T, 0.26, 0.035, 0.37, 0, CADERA + 0.02, 0), color: correa, grupo: "cuerpo" },
        // TORSO: camisa de manga larga (tinte), hombros, cuello abierto y la tapeta
        { geo: B(T, 0.27, LT + 0.02, 0.39, 0, CADERA, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: B(T, 0.22, 0.07, 0.46, 0, HOMBRO - 0.04, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: B(T, 0.012, LT - 0.1, 0.02, 0.137, CADERA + 0.04, 0), color: correa, grupo: "torso" },
        { geo: B(T, 0.05, 0.08, 0.1, 0.11, HOMBRO - 0.07, 0), color: piel, grupo: "torso" },
        // las CORREAS de la mochila: bajan por el pecho desde el hombro y la cinta de la cintura con su hebilla
        { geo: B(T, 0.025, 0.34, 0.06, 0.14, HOMBRO - 0.36, 0.13), color: correa, grupo: "torso" },
        { geo: B(T, 0.025, 0.34, 0.06, 0.14, HOMBRO - 0.36, -0.13), color: correa, grupo: "torso" },
        { geo: B(T, 0.3, 0.05, 0.065, -0.01, HOMBRO - 0.02, 0.13), color: correa, grupo: "torso" },
        { geo: B(T, 0.3, 0.05, 0.065, -0.01, HOMBRO - 0.02, -0.13), color: correa, grupo: "torso" },
        { geo: B(T, 0.02, 0.03, 0.3, 0.14, HOMBRO - 0.2, 0), color: correa, grupo: "torso" },
        { geo: B(T, 0.29, 0.045, 0.41, -0.01, CADERA + 0.06, 0), color: correa, grupo: "torso" },
        { geo: B(T, 0.02, 0.06, 0.07, 0.14, CADERA + 0.05, 0), color: hebilla, grupo: "torso" },
        // CABEZA: cuello, cabeza sin rostro (coronilla a 1.70 m), pelo como casquete y la nuca
        { geo: new T.CylinderGeometry(0.05, 0.055, 0.1, 10).translate(0, HOMBRO + 0.06, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.12, 14, 10).scale(1, 1.06, 0.95).translate(0, 1.575, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.126, 14, 10, 0, TAU, 0, 0.5 * Math.PI).scale(1, 0.95, 0.97).translate(-0.014, 1.595, 0), color: pelo, grupo: "cabeza" },
        // GORRA: copa, visera al frente y el botón
        { geo: new T.SphereGeometry(0.132, 14, 8, 0, TAU, 0, 0.5 * Math.PI).scale(1, 0.75, 1).translate(0, 1.615, 0), color: gorra, grupo: "gorra" },
        { geo: new T.CylinderGeometry(0.11, 0.11, 0.012, 14, 1, false, 0, Math.PI).scale(1, 1, 1.05).translate(0.06, 1.62, 0), color: gorra.clone().multiplyScalar(0.8), grupo: "gorra" },
        { geo: new T.SphereGeometry(0.016, 6, 4).translate(0, 1.715, 0), color: gorra.clone().multiplyScalar(0.7), grupo: "gorra" },
        // SOMBRERO de ala (paja): ala, copa y cinta
        { geo: new T.CylinderGeometry(0.27, 0.28, 0.022, 18).translate(0, 1.645, 0), color: paja, grupo: "sombrero" },
        { geo: new T.CylinderGeometry(0.11, 0.13, 0.12, 14).translate(0, 1.715, 0), color: paja, grupo: "sombrero" },
        { geo: new T.CylinderGeometry(0.132, 0.132, 0.03, 14).translate(0, 1.67, 0), color: paja.clone().multiplyScalar(0.55), grupo: "sombrero" },
      ];
      // la MOCHILA (tinte2): cuerpo, tapa, bolsa al frente, bolsas laterales, fondo reforzado y la colchoneta enrollada encima
      const mochila = (g, lev) => {
        const x0 = MX - 0.285, y0 = CADERA - 0.06 + lev;
        P.push(
          { geo: B(T, 0.3, 0.62, 0.38, x0 + 0.15, y0, 0), color: blanco, tinte2: true, grupo: g },
          { geo: B(T, 0.33, 0.1, 0.4, x0 + 0.14, y0 + 0.58, 0), color: blanco.clone().multiplyScalar(0.82), tinte2: true, grupo: g },
          { geo: B(T, 0.08, 0.3, 0.28, x0 - 0.03, y0 + 0.1, 0), color: blanco.clone().multiplyScalar(0.88), tinte2: true, grupo: g },
          { geo: B(T, 0.2, 0.24, 0.07, x0 + 0.15, y0 + 0.06, 0.22), color: blanco.clone().multiplyScalar(0.9), tinte2: true, grupo: g },
          { geo: B(T, 0.2, 0.24, 0.07, x0 + 0.15, y0 + 0.06, -0.22), color: blanco.clone().multiplyScalar(0.9), tinte2: true, grupo: g },
          { geo: B(T, 0.32, 0.05, 0.4, x0 + 0.15, y0 - 0.02, 0), color: correa, grupo: g },
          // compresores: dos cintas que abrazan el cuerpo
          { geo: B(T, 0.31, 0.025, 0.39, x0 + 0.15, y0 + 0.2, 0), color: correa, grupo: g },
          { geo: B(T, 0.31, 0.025, 0.39, x0 + 0.15, y0 + 0.42, 0), color: correa, grupo: g },
          { geo: new T.CylinderGeometry(0.075, 0.075, 0.46, 14).rotateX(Math.PI / 2).translate(x0 + 0.14, y0 + 0.75, 0), color: rollo, grupo: g },
          { geo: new T.CylinderGeometry(0.077, 0.077, 0.02, 14).rotateX(Math.PI / 2).translate(x0 + 0.14, y0 + 0.75, 0.12), color: correa, grupo: g },
          { geo: new T.CylinderGeometry(0.077, 0.077, 0.02, 14).rotateX(Math.PI / 2).translate(x0 + 0.14, y0 + 0.75, -0.12), color: correa, grupo: g },
        );
      };
      mochila("mochila", 0);
      // ASIENTO: la misma mochila tumbada en el suelo (de costado, a lo largo de z), bajo la cadera
      P.push(
        { geo: B(T, 0.34, SENT - 0.02, 0.6, -0.04, 0, 0), color: blanco, tinte2: true, grupo: "asiento" },
        { geo: B(T, 0.36, 0.03, 0.62, -0.04, SENT - 0.03, 0), color: blanco.clone().multiplyScalar(0.82), tinte2: true, grupo: "asiento" },
        { geo: B(T, 0.35, 0.025, 0.08, -0.04, 0.08, 0.2), color: correa, grupo: "asiento" },
        { geo: B(T, 0.35, 0.025, 0.08, -0.04, 0.08, -0.2), color: correa, grupo: "asiento" },
        { geo: new T.CylinderGeometry(0.075, 0.075, 0.34, 14).rotateZ(Math.PI / 2).translate(-0.04, 0.075, -0.38), color: rollo, grupo: "asiento" },
      );
      // PIERNAS: muslo, espinilla con el ruedo y el zapato
      for (const [s, z] of [["d", PZ], ["i", -PZ]]) P.push(
        { geo: B(T, 0.15, CADERA - RODILLA + 0.02, 0.14, 0, RODILLA - 0.01, z), color: pantalon, grupo: "pierna_" + s },
        { geo: B(T, 0.13, RODILLA - 0.06, 0.12, 0, 0.06, z), color: pantalon, grupo: "espinilla_" + s },
        { geo: B(T, 0.14, 0.03, 0.13, 0, 0.08, z), color: pantalon.clone().multiplyScalar(0.8), grupo: "espinilla_" + s },
        { geo: B(T, 0.27, 0.07, 0.12, 0.045, 0.015, z), color: zapato, grupo: "espinilla_" + s },
        { geo: B(T, 0.28, 0.02, 0.125, 0.045, 0, z), color: suela, grupo: "espinilla_" + s },
      );
      // BRAZOS: manga larga (tinte), puño, antebrazo con su manga y la mano
      for (const [s, z] of [["d", HZ + 0.01], ["i", -HZ - 0.01]]) P.push(
        { geo: B(T, 0.1, L1 + 0.03, 0.1, 0, CODO - 0.02, z), color: blanco, tinte: true, grupo: "brazo_" + s },
        { geo: B(T, 0.092, CODO - MUNECA - 0.02, 0.092, 0, MUNECA + 0.02, z), color: blanco, tinte: true, grupo: "antebrazo_" + s },
        { geo: B(T, 0.096, 0.03, 0.096, 0, MUNECA, z), color: blanco.clone().multiplyScalar(0.8), tinte: true, grupo: "antebrazo_" + s },
        { geo: B(T, 0.085, 0.09, 0.07, 0.005, MUNECA - 0.09, z), color: piel, grupo: "antebrazo_" + s },
      );
      // BOTELLA de agua en la mano izquierda (cuerpo traslúcido claro, hombro y tapón), colgando con la mano
      P.push(
        { geo: new T.CylinderGeometry(0.035, 0.035, 0.2, 12).translate(0.02, MUNECA - 0.15, -HZ - 0.01), color: agua, grupo: "botella" },
        { geo: new T.CylinderGeometry(0.018, 0.035, 0.04, 12).translate(0.02, MUNECA - 0.03, -HZ - 0.01), color: agua, grupo: "botella" },
        { geo: new T.CylinderGeometry(0.018, 0.018, 0.025, 10).translate(0.02, MUNECA, -HZ - 0.01), color: tapon, grupo: "botella" },
      );
      // NIÑO a la cadera izquierda: sentado de lado, las piernas a horcajadas, sin rostro (≈ 0.8 m)
      { const nx = 0.12, ny = CADERA + 0.06, nz = -0.24;
        P.push(
          { geo: B(T, 0.17, 0.27, 0.18, nx, ny, nz), color: ninoRopa, grupo: "nino" },
          { geo: new T.SphereGeometry(0.085, 12, 9).translate(nx + 0.0, ny + 0.36, nz), color: piel, grupo: "nino" },
          { geo: new T.SphereGeometry(0.089, 12, 9, 0, TAU, 0, 0.5 * Math.PI).translate(nx - 0.01, ny + 0.37, nz), color: pelo, grupo: "nino" },
          { geo: B(T, 0.22, 0.08, 0.07, nx + 0.1, ny - 0.02, nz + 0.07), color: pantalon.clone().lerp(ninoRopa, 0.4), grupo: "nino" },
          { geo: B(T, 0.22, 0.08, 0.07, nx - 0.12, ny - 0.02, nz - 0.03), color: pantalon.clone().lerp(ninoRopa, 0.4), grupo: "nino" },
          { geo: B(T, 0.07, 0.18, 0.07, nx + 0.06, ny + 0.06, nz + 0.12), color: ninoRopa, grupo: "nino" },
        ); }
      // BULTO al hombro derecho: un atado de tela con su nudo
      P.push(
        { geo: new T.SphereGeometry(0.2, 14, 10).scale(1.25, 0.8, 0.85).translate(-0.04, HOMBRO + 0.18, 0.2), color: tela, grupo: "bulto" },
        { geo: new T.SphereGeometry(0.06, 10, 6).translate(0.14, HOMBRO + 0.27, 0.2), color: tela.clone().multiplyScalar(0.75), grupo: "bulto" },
        { geo: B(T, 0.3, 0.02, 0.05, -0.04, HOMBRO + 0.17, 0.2), color: tela.clone().multiplyScalar(0.7), grupo: "bulto" },
      );
      return P;
    },
    // la pose en t (función pura). est = {vel (m/s o null), pose (nombre u objeto {nombre, carga, botella})}
    pose(t, i, ctx, est) {
      const h = ctx.hash, E = est || {};
      const O = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose || null };
      const vel = E.vel !== null && E.vel !== undefined ? E.vel : null;
      let nom = O.nombre || O.pose || null;
      if (!nom || POSES.indexOf(nom) < 0) nom = vel === null || vel > 0.3 ? "caminar" : "de_pie";
      const G = {};
      for (const g of Object.keys(MAQ.OBJETOS.migrante.grupos)) G[g] = [0, 0, 0, 0, 0, 0, ACC.indexOf(g) >= 0 ? 0 : 1];
      const pon = (g, r) => { for (let k = 0; k < r.length; k++) G[g][k] = r[k]; };
      const ve = (g) => { G[g][6] = 1; };
      const brazo = (s, tx, ty, th, dy, rx = 0) => { const [a, e] = ik(tx, ty, th, dy); pon("brazo_" + s, [rx, 0, a]); pon("antebrazo_" + s, [0, 0, e]); };
      // lo que trae esta instancia (fijo por su semilla): la talla, gorra o sombrero, la botella y qué carga
      const talla = 0.93 + 0.12 * h(i, 40);
      ve(h(i, 41) < 0.55 ? "gorra" : "sombrero");
      const botella = O.botella !== undefined ? !!O.botella : h(i, 42) < 0.6;
      const carga = O.carga === "nino" || O.carga === "bulto" ? O.carga : h(i, 43) < 0.55 ? "nino" : "bulto";
      const respira = Math.sin(TAU * (t / (3.2 + 0.8 * h(i, 85)) + h(i, 86)));
      const mira = Math.sin(TAU * (t / (7 + 3 * h(i, 87)) + h(i, 88)));
      // beber: cada 7–10 s sube la botella a la boca 0.8 s, bebe 1.2 s, la baja 0.8 s → 0–1
      const bebe = () => { const per = 7 + 3 * h(i, 91), q = fr(t / per + h(i, 92)) * per;
        return q < 0.8 ? s3(q / 0.8) : q < 2.0 ? 1 : q < 2.8 ? 1 - s3((q - 2.0) / 0.8) : 0; };
      // el paso cansado: más lento que el de ciudad, corto, con la bajada del cuerpo y la mochila que se mece
      const paso = (f) => {
        const per = 1.15 + 0.25 * h(i, 81), w = TAU * (t / (2 * per) + h(i, 82)), s = f * Math.sin(w), c = Math.cos(w);
        const a = 0.24 * (0.9 + 0.2 * h(i, 83)) * s;
        pon("pierna_d", [0, 0, a]); pon("pierna_i", [0, 0, -a]);
        pon("espinilla_d", [0, 0, -f * (0.1 + 0.5 * Math.max(0, c))]); pon("espinilla_i", [0, 0, -f * (0.1 + 0.5 * Math.max(0, -c))]);
        G.cuerpo[4] = -0.018 * f * Math.abs(Math.cos(w));
        G.mochila[0] = 0.07 * f * Math.sin(w + 0.6);                    // se mece de lado con cada paso (con retraso)
        G.mochila[2] = 0.035 * f * Math.abs(Math.cos(w + 0.4));        // y se despega apenas de la espalda al pisar
        return s;
      };
      const fv = (v0) => (vel === null ? 1 : Math.min(1, Math.max(0, vel) / v0));
      G.cuerpo[6] = talla;

      if (nom === "caminar") {
        const f = fv(0.45), s = paso(f), th = -0.13 - 0.03 * f;
        pon("torso", [0.02 * s, 0, th]);
        pon("cabeza", [0, 0.1 * mira, 0.1]);
        // la mano derecha va en la correa (cansancio); la izquierda se balancea, con la botella si la trae
        brazo("d", 0.17, HOMBRO - 0.17, th, G.cuerpo[4], 0.1);
        if (botella) ve("botella");
        pon("brazo_i", [0.05, 0, th * -0.6 + 0.2 * s]); pon("antebrazo_i", [0, 0, 0.18 + 0.15 * Math.max(0, s)]);
      } else if (nom === "de_pie") {
        const peso = Math.sin(TAU * (t / (9 + 3 * h(i, 89)) + h(i, 90)));
        const th = -0.06 + 0.012 * respira;
        pon("cuerpo", [0.03 * peso, 0, 0, 0, 0, 0, talla]);
        pon("torso", [-0.02 * peso, 0, th]);
        pon("pierna_d", [-0.03, 0, 0.03 * peso]); pon("pierna_i", [0.03, 0, -0.03 * peso]);
        pon("espinilla_d", [0, 0, -0.04 * Math.max(0, -peso)]); pon("espinilla_i", [0, 0, -0.04 * Math.max(0, peso)]);
        brazo("d", 0.17, HOMBRO - 0.16, th, 0, 0.1);
        G.mochila[2] = 0.01 * respira;
        if (botella) {
          ve("botella");
          const r = bebe();
          brazo("i", 0.03 + (0.13 - 0.03) * r, 0.8 + (HOMBRO + 0.13 - 0.8) * r, th, 0, -0.04 - 0.3 * r);   // la botella cuelga hasta que bebe
          pon("cabeza", [0, 0.2 * mira * (1 - r), 0.28 * r - 0.04]);
        } else {
          brazo("i", 0.17, HOMBRO - 0.16, th, 0, -0.1);
          pon("cabeza", [0, 0.25 * mira, -0.04]);
        }
      } else if (nom === "sentado") {
        ve("asiento");
        G.mochila[6] = 0;                                              // la mochila está en el suelo: es el asiento
        const r = botella ? bebe() : 0, dy = SENT - CADERA, th = -0.42 + 0.3 * r + 0.015 * respira;
        pon("cuerpo", [0, 0, 0, 0, dy, 0, talla]);
        pon("torso", [0, 0, th]);
        // pies en el suelo, un poco adelante; rodillas arriba
        const pd = ikPierna(0.42, 0, 0, dy), pi = ikPierna(0.38, 0, 0, dy);
        pon("pierna_d", [-0.05, 0, pd[0]]); pon("espinilla_d", [0, 0, pd[1]]);
        pon("pierna_i", [0.05, 0, pi[0]]); pon("espinilla_i", [0, 0, pi[1]]);
        // codos en las rodillas, las manos colgando entre ellas
        brazo("d", 0.42, 0.52 + dy + CADERA - SENT - 0.02, th, dy, 0.05);
        if (botella) {
          ve("botella");
          const by = 0.52 + dy + CADERA - SENT - 0.02, cy = CADERA + dy + LT * Math.cos(th) + 0.16;
          brazo("i", 0.4 + (0.18 - 0.4) * r, by + (cy - by) * r, th, dy, -0.05 - 0.25 * r);
          G.antebrazo_i[0] = 0.5 * r;
          pon("cabeza", [0, 0.1 * mira * (1 - r), -0.35 * (1 - r) + 0.45 * r]);
        } else {
          brazo("i", 0.42, 0.52 + dy + CADERA - SENT - 0.02, th, dy, -0.05);
          pon("cabeza", [0, 0.12 * mira, -0.35]);
        }
      } else if (nom === "cargar") {
        const f = vel === null ? 0.7 : Math.min(1, Math.max(0, vel) / 0.45), s = f > 0.05 ? paso(f) : 0;
        if (carga === "nino") {
          ve("nino");
          const th = -0.08 - 0.03 * f;
          pon("torso", [0.06 + 0.015 * s, 0, th]);                      // la cadera sale hacia el niño
          G.nino = [0.02 * respira, 0, 0.03 * s, 0, 0, 0, 1];
          // el brazo izquierdo abraza al niño por debajo; el derecho en la correa
          brazo("i", 0.26, CADERA + 0.06, th, G.cuerpo[4], -0.35);
          brazo("d", 0.17, HOMBRO - 0.17, th, G.cuerpo[4], 0.1);
          pon("cabeza", [0, -0.2 + 0.08 * mira, 0.02]);
        } else {
          ve("bulto");
          const th = -0.15 - 0.03 * f;
          pon("torso", [-0.05, 0, th]);                                  // se ladea bajo el peso del hombro
          G.bulto = [0.03 * s, 0, 0.02 * s, 0, 0, 0, 1];
          // la mano derecha sube al hombro y sostiene el atado; la izquierda se balancea (con la botella si la trae)
          brazo("d", 0.04, HOMBRO + 0.14, th, G.cuerpo[4], 0.25);
          if (botella) ve("botella");
          pon("brazo_i", [0.06, 0, 0.12 + 0.2 * s]); pon("antebrazo_i", [0, 0, 0.2]);
          pon("cabeza", [0.12, 0.06 * mira, 0.06]);
        }
        if (f <= 0.05) { pon("pierna_d", [-0.03, 0, 0]); pon("pierna_i", [0.03, 0, 0]); }
      }
      return G;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
