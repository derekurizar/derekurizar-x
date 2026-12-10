// Objeto «policia» (ficha: policia.json): UN agente de policía GENÉRICO (≈ 1.72 m, la talla varía por instancia),
// ARTICULADO. Muñeco sin rostro, sin rótulo, sin insignia legible, sin número ni escudo: uniforme oscuro (camisa de manga
// larga azul oscuro, la misma en todos: no toma el color de la instancia), pantalón oscuro con su raya, botas, gorra de
// visera dura (kepí) y CHALECO de custodia (más oscuro que la camisa) con bolsillos al frente,
// hombreras y una franja lisa a la altura del pecho y de la espalda (de noche refleja: `luz`), un radio de mano en la
// hombrera izquierda y un cinturón de servicio con fundas cerradas y una linterna (de noche encendida). Low-poly con
// primitivas de three.js, en METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, al centro). Lo dibujan
// las piezas que lo `usa`n (actor, flujo) con ctx.flota.
// ESQUELETO (grupos anidados con `padre`): `cuerpo` (raíz: la talla) → `torso` (cadera; lleva el chaleco y el cinturón)
// → `cabeza` (cuello; la gorra); `torso` → `brazo_d|i` (hombro) → `antebrazo_d|i` (codo; la mano); `cuerpo` →
// `pierna_d|i` (cadera) → `espinilla_d|i` (rodilla; la bota).
// POSES (`est.pose`: nombre, o {nombre, manos: "frente"|"atras"|"cinturon"}): de_pie (guardia: los pies abiertos al ancho
// de los hombros, la espalda recta; las manos juntas al frente, atrás o en el cinturón según la instancia o `manos`;
// respira, gira la cabeza despacio a un lado y al otro, cambia el peso, y cada 9–14 s se lleva la mano izquierda al radio
// del hombro 2.5 s), caminar (paso de ronda, medido, de 1.0–1.15 s; brazos que se balancean poco, la cabeza que mira a los
// lados), vigilar (alias de de_pie con las manos atrás). Sin pose: caminar si vel > 0.3 m/s (o si nadie da la velocidad),
// de_pie si no. Todo es función pura de t, desfasada por instancia con ctx.hash(i).
// Sin colores escritos: todo sale de ctx.tonos, ctx.COL y ctx.lin.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const CADERA = 0.88, RODILLA = 0.47, HOMBRO = 1.39, CUELLO = 1.44, CODO = 1.1, MUNECA = 0.85;
  const PZ = 0.1, HZ = 0.25, L1 = HOMBRO - CODO, L2 = CODO - MUNECA + 0.05, LT = HOMBRO - CADERA;
  const TAU = 2 * Math.PI;
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const fr = (x) => ((x % 1) + 1) % 1;
  const POSES = ["de_pie", "caminar", "vigilar"];
  const MANOS = ["frente", "atras", "cinturon"];
  // IK de dos huesos del brazo en su plano: la mano hacia (tx, ty) con el torso inclinado th y el cuerpo corrido dy
  const ik = (tx, ty, th, dy) => {
    const sx = -LT * Math.sin(th), sy = CADERA + dy + LT * Math.cos(th);
    const vx = tx - sx, vy = ty - sy, d = Math.max(0.06, Math.min(L1 + L2 - 0.005, Math.hypot(vx, vy)));
    const fT = Math.atan2(vx, -vy);
    const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const b = Math.acos(Math.max(-1, Math.min(1, (L2 * L2 + d * d - L1 * L1) / (2 * L2 * d))));
    return [fT - a - th, a + b];
  };
  MAQ.OBJETOS.policia = {
    medidas: { largo_m: 0.55, ancho_m: 0.62, alto_m: 1.8 },
    poses: POSES,
    grupos: {
      cuerpo: { pivote: [0, 0, 0] },
      torso: { pivote: [0, CADERA, 0], padre: "cuerpo" },
      cabeza: { pivote: [0, CUELLO, 0], padre: "torso" },
      brazo_d: { pivote: [0, HOMBRO, HZ], padre: "torso" },
      brazo_i: { pivote: [0, HOMBRO, -HZ], padre: "torso" },
      antebrazo_d: { pivote: [0, CODO, HZ], padre: "brazo_d" },
      antebrazo_i: { pivote: [0, CODO, -HZ], padre: "brazo_i" },
      pierna_d: { pivote: [0, CADERA, PZ], padre: "cuerpo" },
      pierna_i: { pivote: [0, CADERA, -PZ], padre: "cuerpo" },
      espinilla_d: { pivote: [0, RODILLA, PZ], padre: "pierna_d" },
      espinilla_i: { pivote: [0, RODILLA, -PZ], padre: "pierna_i" },
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1), dia = !!(ES && ES.dia), noche = !!(ES && (ES.noche || ES.modo === 1));
      const L = (k) => (lin && COL && COL[k] ? lin(COL[k]) : tonos.techo.clone());
      const piel = dia ? L("tierra_media").lerp(tonos.secundario, 0.28) : tonos.secundario.clone().lerp(tonos.techo, 0.4);
      const pantalon = dia ? L("mar").lerp(tonos.linea, 0.75) : tonos.linea.clone().lerp(tonos.secundario, 0.22);
      const raya = pantalon.clone().lerp(tonos.secundario, 0.18);
      const bota = tonos.linea.clone().lerp(tonos.muro, noche ? 0.3 : 0.06);
      const suela = bota.clone().lerp(tonos.secundario, 0.2);
      const pelo = tonos.linea.clone().lerp(tonos.muro, noche ? 0.4 : 0.12);
      const gorra = dia ? L("mar").lerp(tonos.linea, 0.7) : tonos.linea.clone().lerp(tonos.secundario, 0.3);
      const visera = tonos.linea.clone().lerp(tonos.muro, noche ? 0.25 : 0.04);
      const cinto = tonos.linea.clone().lerp(tonos.muro, 0.12);
      const hebilla = tonos.secundario.clone().lerp(tonos.muro, 0.35);
      const radio = tonos.linea.clone().lerp(tonos.muro, 0.2);
      // la franja del chaleco: gris claro y lisa (sin letras); de noche refleja
      const franja = noche ? tonos.secundario.clone().lerp(L("luces"), 0.3) : tonos.secundario.clone().lerp(tonos.muro, 0.15);
      const camisa = dia ? L("mar").lerp(tonos.linea, 0.72) : tonos.linea.clone().lerp(tonos.secundario, 0.3).lerp(L("mar"), 0.15);
      const chaleco = dia ? tonos.linea.clone().lerp(L("mar"), 0.12) : tonos.linea.clone().lerp(tonos.secundario, 0.14);
      const foco = noche ? L("luces") : tonos.secundario.clone().lerp(tonos.muro, 0.3);
      const P = [
        // CUERPO: la cadera
        { geo: B(T, 0.25, 0.14, 0.36, 0, CADERA - 0.1, 0), color: pantalon, grupo: "cuerpo" },
        // TORSO: camisa de manga larga, cuello de camisa y el pecho bajo el chaleco
        { geo: B(T, 0.26, LT + 0.02, 0.38, 0, CADERA, 0), color: camisa.clone().multiplyScalar(1), grupo: "torso" },
        { geo: B(T, 0.22, 0.07, 0.46, 0, HOMBRO - 0.04, 0), color: camisa.clone().multiplyScalar(1), grupo: "torso" },
        { geo: B(T, 0.15, 0.05, 0.17, 0.01, HOMBRO + 0.0, 0), color: camisa.clone().multiplyScalar(0.85), grupo: "torso" },
        // el CHALECO: panel de pecho y espalda, hombreras, faldón y costuras
        { geo: B(T, 0.06, LT - 0.12, 0.4, 0.12, CADERA + 0.06, 0), color: chaleco.clone().multiplyScalar(1), grupo: "torso" },
        { geo: B(T, 0.06, LT - 0.12, 0.4, -0.12, CADERA + 0.06, 0), color: chaleco.clone().multiplyScalar(1), grupo: "torso" },
        { geo: B(T, 0.3, LT - 0.12, 0.03, 0, CADERA + 0.06, 0.195), color: chaleco.clone().multiplyScalar(0.9), grupo: "torso" },
        { geo: B(T, 0.3, LT - 0.12, 0.03, 0, CADERA + 0.06, -0.195), color: chaleco.clone().multiplyScalar(0.9), grupo: "torso" },
        { geo: B(T, 0.28, 0.05, 0.1, 0, HOMBRO - 0.06, 0.14), color: chaleco.clone().multiplyScalar(0.85), grupo: "torso" },
        { geo: B(T, 0.28, 0.05, 0.1, 0, HOMBRO - 0.06, -0.14), color: chaleco.clone().multiplyScalar(0.85), grupo: "torso" },
        // bolsillos del frente (dos filas) con su tapa
        { geo: B(T, 0.04, 0.1, 0.1, 0.165, CADERA + 0.1, 0.1), color: chaleco.clone().multiplyScalar(0.8), grupo: "torso" },
        { geo: B(T, 0.04, 0.1, 0.1, 0.165, CADERA + 0.1, -0.1), color: chaleco.clone().multiplyScalar(0.8), grupo: "torso" },
        { geo: B(T, 0.04, 0.09, 0.08, 0.165, CADERA + 0.23, 0.11), color: chaleco.clone().multiplyScalar(0.8), grupo: "torso" },
        { geo: B(T, 0.04, 0.09, 0.08, 0.165, CADERA + 0.23, -0.11), color: chaleco.clone().multiplyScalar(0.8), grupo: "torso" },
        { geo: B(T, 0.045, 0.02, 0.1, 0.167, CADERA + 0.19, 0.1), color: chaleco.clone().multiplyScalar(0.65), grupo: "torso" },
        { geo: B(T, 0.045, 0.02, 0.1, 0.167, CADERA + 0.19, -0.1), color: chaleco.clone().multiplyScalar(0.65), grupo: "torso" },
        // la FRANJA lisa en el pecho y en la espalda (refleja de noche)
        { geo: B(T, 0.012, 0.035, 0.38, 0.153, CADERA + 0.34, 0), color: franja, luz: noche ? 0.55 : 0, grupo: "torso" },
        { geo: B(T, 0.012, 0.035, 0.38, -0.153, CADERA + 0.34, 0), color: franja, luz: noche ? 0.55 : 0, grupo: "torso" },
        { geo: B(T, 0.012, 0.035, 0.38, -0.153, CADERA + 0.2, 0), color: franja, luz: noche ? 0.45 : 0, grupo: "torso" },
        // el RADIO de mano en la hombrera izquierda, con su antena
        { geo: B(T, 0.04, 0.11, 0.06, 0.12, HOMBRO - 0.16, -0.17), color: radio, grupo: "torso" },
        { geo: new T.CylinderGeometry(0.006, 0.008, 0.08, 6).translate(0.12, HOMBRO - 0.01, -0.185), color: radio, grupo: "torso" },
        { geo: B(T, 0.012, 0.02, 0.025, 0.142, HOMBRO - 0.09, -0.17), color: noche ? L("luces") : radio.clone().lerp(tonos.secundario, 0.2), luz: noche ? 0.7 : 0, grupo: "torso" },
        // el CINTURÓN de servicio con hebilla, fundas cerradas a los lados y la linterna
        { geo: B(T, 0.29, 0.055, 0.41, 0, CADERA - 0.02, 0), color: cinto, grupo: "torso" },
        { geo: B(T, 0.02, 0.05, 0.07, 0.147, CADERA - 0.015, 0), color: hebilla, grupo: "torso" },
        { geo: B(T, 0.11, 0.17, 0.06, -0.01, CADERA - 0.14, 0.225), color: cinto, grupo: "torso" },
        { geo: B(T, 0.12, 0.03, 0.065, -0.01, CADERA + 0.02, 0.225), color: cinto.clone().lerp(hebilla, 0.2), grupo: "torso" },
        { geo: B(T, 0.06, 0.08, 0.05, 0.1, CADERA - 0.08, 0.2), color: cinto, grupo: "torso" },
        { geo: B(T, 0.06, 0.08, 0.05, 0.1, CADERA - 0.08, -0.2), color: cinto, grupo: "torso" },
        { geo: B(T, 0.06, 0.08, 0.05, -0.12, CADERA - 0.08, 0.14), color: cinto, grupo: "torso" },
        { geo: new T.CylinderGeometry(0.022, 0.022, 0.15, 12).translate(-0.04, CADERA - 0.1, -0.23), color: radio, grupo: "torso" },
        { geo: new T.CylinderGeometry(0.026, 0.026, 0.02, 12).translate(-0.04, CADERA - 0.185, -0.23), color: foco, luz: noche ? 0.9 : 0, grupo: "torso" },
        // CABEZA: cuello, cabeza sin rostro, pelo corto como casquete
        { geo: new T.CylinderGeometry(0.05, 0.056, 0.1, 12).translate(0, HOMBRO + 0.06, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.118, 16, 12).scale(1, 1.06, 0.95).translate(0, 1.59, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.123, 16, 10, 0, TAU, 0, 0.5 * Math.PI).scale(1, 0.85, 0.97).translate(-0.016, 1.6, 0), color: pelo, grupo: "cabeza" },
        // GORRA de visera dura (kepí): banda, copa plana un poco más ancha arriba, la visera negra y el barboquejo
        { geo: new T.CylinderGeometry(0.127, 0.124, 0.05, 18).translate(0, 1.655, 0), color: gorra.clone().multiplyScalar(0.82), grupo: "cabeza" },
        { geo: new T.CylinderGeometry(0.145, 0.127, 0.075, 18).translate(0.008, 1.717, 0), color: gorra, grupo: "cabeza" },
        { geo: new T.CylinderGeometry(0.146, 0.146, 0.012, 18).translate(0.008, 1.758, 0), color: gorra.clone().multiplyScalar(0.9), grupo: "cabeza" },
        { geo: new T.CylinderGeometry(0.12, 0.12, 0.012, 18, 1, false, 0, Math.PI).scale(1, 1, 0.9).rotateZ(-0.18).translate(0.075, 1.64, 0), color: visera, grupo: "cabeza" },
        { geo: B(T, 0.012, 0.012, 0.25, 0.118, 1.665, 0), color: visera, grupo: "cabeza" },
      ];
      // PIERNAS: muslo con la raya lateral, espinilla y la BOTA alta con su caña y la suela gruesa
      for (const [s, z, zs] of [["d", PZ, 1], ["i", -PZ, -1]]) P.push(
        { geo: B(T, 0.15, CADERA - RODILLA + 0.02, 0.14, 0, RODILLA - 0.01, z), color: pantalon, grupo: "pierna_" + s },
        { geo: B(T, 0.04, CADERA - RODILLA - 0.02, 0.006, 0, RODILLA + 0.01, z + zs * 0.071), color: raya, grupo: "pierna_" + s },
        { geo: B(T, 0.13, RODILLA - 0.2, 0.12, 0, 0.2, z), color: pantalon, grupo: "espinilla_" + s },
        { geo: B(T, 0.14, 0.18, 0.13, 0, 0.04, z), color: bota, grupo: "espinilla_" + s },
        { geo: B(T, 0.15, 0.02, 0.135, 0, 0.2, z), color: bota.clone().lerp(pantalon, 0.3), grupo: "espinilla_" + s },
        { geo: B(T, 0.28, 0.08, 0.13, 0.05, 0.015, z), color: bota, grupo: "espinilla_" + s },
        { geo: B(T, 0.29, 0.025, 0.135, 0.05, 0, z), color: suela, grupo: "espinilla_" + s },
      );
      // BRAZOS: manga larga con su charretera, puño y la mano
      for (const [s, z] of [["d", HZ + 0.01], ["i", -HZ - 0.01]]) P.push(
        { geo: B(T, 0.1, L1 + 0.03, 0.1, 0, CODO - 0.02, z), color: camisa.clone().multiplyScalar(1), grupo: "brazo_" + s },
        { geo: B(T, 0.11, 0.02, 0.11, 0, HOMBRO - 0.02, z), color: camisa.clone().multiplyScalar(0.78), grupo: "brazo_" + s },
        { geo: B(T, 0.092, CODO - MUNECA - 0.02, 0.092, 0, MUNECA + 0.02, z), color: camisa.clone().multiplyScalar(1), grupo: "antebrazo_" + s },
        { geo: B(T, 0.096, 0.03, 0.096, 0, MUNECA, z), color: camisa.clone().multiplyScalar(0.75), grupo: "antebrazo_" + s },
        { geo: B(T, 0.085, 0.09, 0.07, 0.005, MUNECA - 0.09, z), color: piel, grupo: "antebrazo_" + s },
      );
      return P;
    },
    // la pose en t (función pura). est = {vel (m/s o null), pose (nombre u objeto {nombre, manos})}
    pose(t, i, ctx, est) {
      const h = ctx.hash, E = est || {};
      const O = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose || null };
      const vel = E.vel !== null && E.vel !== undefined ? E.vel : null;
      let nom = O.nombre || O.pose || null;
      if (nom === "parado" || nom === "guardia") nom = "de_pie";
      if (!nom || POSES.indexOf(nom) < 0) nom = vel === null || vel > 0.3 ? "caminar" : "de_pie";
      const G = {};
      for (const g of Object.keys(MAQ.OBJETOS.policia.grupos)) G[g] = [0, 0, 0, 0, 0, 0, 1];
      const pon = (g, r) => { for (let k = 0; k < r.length; k++) G[g][k] = r[k]; };
      const brazo = (s, tx, ty, th, dy, rx = 0) => { const [a, e] = ik(tx, ty, th, dy); pon("brazo_" + s, [rx, 0, a]); pon("antebrazo_" + s, [0, 0, e]); };
      const talla = 0.95 + 0.08 * h(i, 40);
      G.cuerpo[6] = talla;
      const respira = Math.sin(TAU * (t / (3.4 + 0.8 * h(i, 85)) + h(i, 86)));
      // la mirada: barre despacio de un lado al otro, con pausas (la guardia)
      const per = 8 + 4 * h(i, 87), q = fr(t / per + h(i, 88));
      const mira = q < 0.35 ? -1 + 2 * s3(q / 0.35) : q < 0.5 ? 1 : q < 0.85 ? 1 - 2 * s3((q - 0.5) / 0.35) : -1;

      if (nom === "caminar") {
        const f = vel === null ? 1 : Math.min(1, Math.max(0, vel) / 0.5);
        const pp = 1.0 + 0.15 * h(i, 81), w = TAU * (t / (2 * pp) + h(i, 82)), s = f * Math.sin(w), c = Math.cos(w);
        const a = 0.3 * s;
        pon("pierna_d", [0, 0, a]); pon("pierna_i", [0, 0, -a]);
        pon("espinilla_d", [0, 0, -f * (0.08 + 0.55 * Math.max(0, c))]); pon("espinilla_i", [0, 0, -f * (0.08 + 0.55 * Math.max(0, -c))]);
        G.cuerpo[4] = -0.014 * f * Math.abs(Math.cos(w));
        pon("torso", [0.015 * s, 0.03 * s, -0.03]);
        pon("cabeza", [0, 0.35 * mira, 0.02]);
        // brazos: balanceo corto y contrario a las piernas; el codo apenas doblado
        pon("brazo_d", [0.06, 0, -0.22 * s]); pon("antebrazo_d", [0, 0, 0.15 + 0.12 * Math.max(0, -s)]);
        pon("brazo_i", [-0.06, 0, 0.22 * s]); pon("antebrazo_i", [0, 0, 0.15 + 0.12 * Math.max(0, s)]);
        if (f <= 0.05) { pon("pierna_d", [0, 0, 0]); pon("pierna_i", [0, 0, 0]); }
      } else {
        // de_pie / vigilar: la guardia
        let manos = O.manos && MANOS.indexOf(O.manos) >= 0 ? O.manos : MANOS[Math.floor(h(i, 43) * 3) % 3];
        if (nom === "vigilar" && !O.manos) manos = "atras";
        const peso = Math.sin(TAU * (t / (10 + 4 * h(i, 89)) + h(i, 90)));
        const th = 0.01 + 0.01 * respira;
        pon("cuerpo", [0.02 * peso, 0, 0, 0, 0.004 * respira, 0, talla]);
        pon("torso", [-0.015 * peso, 0.04 * mira, th]);
        // los pies abiertos al ancho de los hombros
        pon("pierna_d", [-0.08, 0, 0.02 * peso]); pon("pierna_i", [0.08, 0, -0.02 * peso]);
        pon("espinilla_d", [0.08, 0, -0.03 * Math.max(0, -peso)]); pon("espinilla_i", [-0.08, 0, -0.03 * Math.max(0, peso)]);
        // el radio: cada 9–14 s la mano izquierda sube al hombro 2.5 s (y la cabeza se inclina hacia él)
        const pr = 9 + 5 * h(i, 91), qr = fr(t / pr + h(i, 92)) * pr;
        const r = qr < 0.6 ? s3(qr / 0.6) : qr < 2.5 ? 1 : qr < 3.1 ? 1 - s3((qr - 2.5) / 0.6) : 0;
        const sy = CADERA + LT;
        if (manos === "frente") {
          brazo("d", 0.13, CADERA - 0.06, th, 0, -0.32);
          brazo("i", 0.13 + 0.0 * r, (CADERA - 0.06) + (sy - 0.12 - CADERA + 0.06) * r, th, 0, 0.32 - 0.12 * r);
        } else if (manos === "atras") {
          brazo("d", -0.16, CADERA - 0.04, th, 0, -0.28);
          brazo("i", -0.16 + (0.15 + 0.16) * r, (CADERA - 0.04) + (sy - 0.12 - CADERA + 0.04) * r, th, 0, 0.28 - 0.06 * r);
        } else {
          // pulgares en el cinturón
          brazo("d", 0.08, CADERA + 0.0, th, 0, 0.3);
          brazo("i", 0.08 + 0.07 * r, CADERA + (sy - 0.12 - CADERA) * r, th, 0, -0.3 + 0.2 * r);
        }
        pon("cabeza", [-0.1 * r, 0.4 * mira * (1 - r) - 0.2 * r, -0.03 - 0.1 * r]);
      }
      return G;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
