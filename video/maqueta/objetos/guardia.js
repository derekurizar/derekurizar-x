// Objeto «guardia» (ficha: guardia.json): UN soldado de guardia GENÉRICO (≈ 1.72 m, la talla varía por instancia),
// ARTICULADO. Muñeco sin rostro, sin insignias, parches, nombre, grado, bandera ni número; SIN ARMAS visibles. Uniforme de
// campaña LISO (sin camuflaje dibujado) en un solo tono oliva: guerrera de manga larga con bolsillos de pecho con su tapa
// y bolsillos bajos, el cuello de la guerrera, puños, pantalón de campaña con bolsillos de cargo en el muslo y el bajo
// metido en las botas altas de cordones; CASCO redondo con su cubierta y el ala corta, barboquejo; cinto de campaña
// (correaje) con tirantes en los hombros, portacargadores cerrados lisos, cantimplora atrás y una linterna de mano
// colgada al cinto (de noche encendida). Low-poly con primitivas de three.js, en METROS (x adelante, y arriba, z a su
// derecha; el origen en el suelo, al centro). Lo dibujan las piezas que lo `usa`n (actor, flujo) con ctx.flota.
// ESQUELETO (grupos anidados con `padre`): `cuerpo` (raíz: la talla) → `torso` (cadera; guerrera y correaje)
// → `cabeza` (cuello; el casco); `torso` → `brazo_d|i` (hombro) → `antebrazo_d|i` (codo; la mano); `cuerpo` →
// `pierna_d|i` (cadera) → `espinilla_d|i` (rodilla; la bota).
// POSES (`est.pose`: nombre, o {nombre, manos: "frente"|"atras"|"cinturon"}): de_pie (guardia: los pies abiertos, la
// espalda recta; las manos atrás, al frente o en el cinto según la instancia o `manos`; respira, barre con la mirada de un
// lado al otro, cambia el peso y cada 10–15 s se acomoda el casco con la mano derecha 2 s), caminar (paso de ronda medido,
// 1.0–1.15 s, brazos con balanceo corto, la cabeza mira a los lados), vigilar (de_pie con las manos atrás). `quieto`,
// `guardia` y `parado` valen como de_pie; `ronda` como caminar. Sin pose: caminar si vel > 0.3 m/s (o si nadie da la
// velocidad), de_pie si no. Todo es función pura de t, desfasada por instancia con ctx.hash(i).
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
  MAQ.OBJETOS.guardia = {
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
      const { THREE: T, tonos, lin, COL, ES } = ctx, dia = !!(ES && ES.dia), noche = !!(ES && (ES.noche || ES.modo === 1));
      const L = (k) => (lin && COL && COL[k] ? lin(COL[k]) : tonos.techo.clone());
      const verde = tonos.verde ? tonos.verde.clone() : L("tierra_baja");
      // el OLIVA del uniforme de campaña: verde apagado hacia tierra y tinta (liso, sin camuflaje)
      const oliva = verde.clone().lerp(L("tierra_media"), 0.35).lerp(tonos.linea, dia ? 0.45 : 0.4);
      const guerrera = oliva.clone();
      const pantalon = oliva.clone().multiplyScalar(0.9);
      const costura = oliva.clone().multiplyScalar(0.74);
      const tapa = oliva.clone().multiplyScalar(0.82);
      const piel = dia ? L("tierra_media").lerp(tonos.secundario, 0.28) : tonos.secundario.clone().lerp(tonos.techo, 0.4);
      const casco = oliva.clone().lerp(tonos.linea, 0.22);
      const cinta = casco.clone().multiplyScalar(0.72);
      const correa = oliva.clone().lerp(tonos.linea, 0.55);
      const hebilla = tonos.secundario.clone().lerp(tonos.muro, 0.4);
      const bota = tonos.linea.clone().lerp(tonos.muro, noche ? 0.3 : 0.06);
      const suela = bota.clone().lerp(tonos.secundario, 0.2);
      const metal = tonos.linea.clone().lerp(tonos.muro, 0.2);
      const foco = noche ? L("luces") : tonos.secundario.clone().lerp(tonos.muro, 0.3);
      const P = [
        // CUERPO: la cadera
        { geo: B(T, 0.25, 0.14, 0.36, 0, CADERA - 0.1, 0), color: pantalon, grupo: "cuerpo" },
        // TORSO: la guerrera (un poco holgada), el faldón que cae sobre el cinto y el cuello vuelto
        { geo: B(T, 0.27, LT + 0.02, 0.39, 0, CADERA, 0), color: guerrera, grupo: "torso" },
        { geo: B(T, 0.23, 0.07, 0.47, 0, HOMBRO - 0.04, 0), color: guerrera, grupo: "torso" },
        { geo: B(T, 0.29, 0.13, 0.41, 0, CADERA - 0.14, 0), color: guerrera.clone().multiplyScalar(0.95), grupo: "torso" },
        { geo: B(T, 0.17, 0.05, 0.2, 0.01, HOMBRO - 0.01, 0), color: tapa, grupo: "torso" },
        { geo: B(T, 0.03, 0.06, 0.05, 0.1, HOMBRO - 0.04, 0.06), color: tapa, grupo: "torso" },
        { geo: B(T, 0.03, 0.06, 0.05, 0.1, HOMBRO - 0.04, -0.06), color: tapa, grupo: "torso" },
        // la tapeta de botones (una costura lisa al centro)
        { geo: B(T, 0.006, LT - 0.06, 0.03, 0.137, CADERA - 0.12, 0), color: costura, grupo: "torso" },
        // bolsillos de pecho con su tapa y bolsillos bajos (lisos: ningún parche ni insignia)
        { geo: B(T, 0.03, 0.12, 0.12, 0.14, CADERA + 0.26, 0.1), color: tapa, grupo: "torso" },
        { geo: B(T, 0.03, 0.12, 0.12, 0.14, CADERA + 0.26, -0.1), color: tapa, grupo: "torso" },
        { geo: B(T, 0.035, 0.035, 0.13, 0.142, CADERA + 0.37, 0.1), color: costura, grupo: "torso" },
        { geo: B(T, 0.035, 0.035, 0.13, 0.142, CADERA + 0.37, -0.1), color: costura, grupo: "torso" },
        { geo: B(T, 0.03, 0.11, 0.13, 0.146, CADERA - 0.12, 0.11), color: tapa, grupo: "torso" },
        { geo: B(T, 0.03, 0.11, 0.13, 0.146, CADERA - 0.12, -0.11), color: tapa, grupo: "torso" },
        // el CORREAJE: tirantes que bajan del hombro al cinto por delante y por detrás
        { geo: B(T, 0.012, LT - 0.06, 0.04, 0.142, CADERA + 0.02, 0.15), color: correa, grupo: "torso" },
        { geo: B(T, 0.012, LT - 0.06, 0.04, 0.142, CADERA + 0.02, -0.15), color: correa, grupo: "torso" },
        { geo: B(T, 0.012, LT - 0.06, 0.04, -0.142, CADERA + 0.02, 0.15), color: correa, grupo: "torso" },
        { geo: B(T, 0.012, LT - 0.06, 0.04, -0.142, CADERA + 0.02, -0.15), color: correa, grupo: "torso" },
        { geo: B(T, 0.29, 0.015, 0.04, 0, HOMBRO - 0.02, 0.15), color: correa, grupo: "torso" },
        { geo: B(T, 0.29, 0.015, 0.04, 0, HOMBRO - 0.02, -0.15), color: correa, grupo: "torso" },
        // el CINTO de campaña con su hebilla, los portacargadores cerrados (lisos), la cantimplora atrás y la linterna
        { geo: B(T, 0.3, 0.06, 0.42, 0, CADERA - 0.03, 0), color: correa, grupo: "torso" },
        { geo: B(T, 0.02, 0.045, 0.06, 0.152, CADERA - 0.02, 0), color: hebilla, grupo: "torso" },
        { geo: B(T, 0.07, 0.1, 0.08, 0.13, CADERA - 0.07, 0.15), color: correa, grupo: "torso" },
        { geo: B(T, 0.07, 0.1, 0.08, 0.13, CADERA - 0.07, -0.15), color: correa, grupo: "torso" },
        { geo: B(T, 0.075, 0.025, 0.085, 0.13, CADERA + 0.02, 0.15), color: correa.clone().lerp(hebilla, 0.15), grupo: "torso" },
        { geo: B(T, 0.075, 0.025, 0.085, 0.13, CADERA + 0.02, -0.15), color: correa.clone().lerp(hebilla, 0.15), grupo: "torso" },
        { geo: new T.CylinderGeometry(0.06, 0.06, 0.17, 14).scale(0.7, 1, 1).translate(-0.19, CADERA - 0.13, 0.1), color: casco.clone().multiplyScalar(0.9), grupo: "torso" },
        { geo: new T.CylinderGeometry(0.018, 0.018, 0.03, 10).translate(-0.19, CADERA + 0.05, 0.1), color: metal, grupo: "torso" },
        { geo: B(T, 0.08, 0.1, 0.08, -0.12, CADERA - 0.09, -0.16), color: correa, grupo: "torso" },
        { geo: new T.CylinderGeometry(0.02, 0.02, 0.14, 12).translate(0.02, CADERA - 0.11, -0.225), color: metal, grupo: "torso" },
        { geo: new T.CylinderGeometry(0.025, 0.025, 0.02, 12).translate(0.02, CADERA - 0.19, -0.225), color: foco, luz: noche ? 0.9 : 0, grupo: "torso" },
        // CABEZA: cuello, cabeza sin rostro, la nuca rapada
        { geo: new T.CylinderGeometry(0.05, 0.056, 0.1, 12).translate(0, HOMBRO + 0.06, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.118, 16, 12).scale(1, 1.06, 0.95).translate(0, 1.59, 0), color: piel, grupo: "cabeza" },
        // el CASCO: la copa redonda con su cubierta, el ala corta, la cinta de la cubierta y el barboquejo
        { geo: new T.SphereGeometry(0.152, 20, 12, 0, TAU, 0, 0.55 * Math.PI).scale(1.06, 0.88, 1).translate(-0.004, 1.6, 0), color: casco, grupo: "cabeza" },
        { geo: new T.CylinderGeometry(0.163, 0.168, 0.025, 20).scale(1.06, 1, 1).translate(-0.004, 1.6, 0), color: casco.clone().multiplyScalar(0.88), grupo: "cabeza" },
        { geo: new T.CylinderGeometry(0.154, 0.157, 0.03, 20).scale(1.06, 1, 1).translate(-0.004, 1.665, 0), color: cinta, grupo: "cabeza" },
        { geo: B(T, 0.012, 0.012, 0.25, 0.07, 1.5, 0), color: correa, grupo: "cabeza" },
        { geo: B(T, 0.08, 0.1, 0.012, 0.03, 1.5, 0.118), color: correa, grupo: "cabeza" },
        { geo: B(T, 0.08, 0.1, 0.012, 0.03, 1.5, -0.118), color: correa, grupo: "cabeza" },
      ];
      // PIERNAS: muslo con el bolsillo de cargo, espinilla y la BOTA alta de campaña (caña, cordones y suela gruesa)
      for (const [s, z, zs] of [["d", PZ, 1], ["i", -PZ, -1]]) P.push(
        { geo: B(T, 0.16, CADERA - RODILLA + 0.02, 0.15, 0, RODILLA - 0.01, z), color: pantalon, grupo: "pierna_" + s },
        { geo: B(T, 0.12, 0.15, 0.03, 0.0, RODILLA + 0.13, z + zs * 0.085), color: tapa, grupo: "pierna_" + s },
        { geo: B(T, 0.125, 0.03, 0.035, 0.0, RODILLA + 0.27, z + zs * 0.085), color: costura, grupo: "pierna_" + s },
        { geo: B(T, 0.14, RODILLA - 0.22, 0.13, 0, 0.22, z), color: pantalon, grupo: "espinilla_" + s },
        { geo: B(T, 0.155, 0.05, 0.145, 0, 0.2, z), color: pantalon.clone().multiplyScalar(0.85), grupo: "espinilla_" + s },
        { geo: B(T, 0.14, 0.2, 0.13, 0, 0.03, z), color: bota, grupo: "espinilla_" + s },
        { geo: B(T, 0.012, 0.16, 0.05, 0.072, 0.05, z), color: bota.clone().lerp(tonos.secundario, 0.15), grupo: "espinilla_" + s },
        { geo: B(T, 0.29, 0.08, 0.13, 0.05, 0.015, z), color: bota, grupo: "espinilla_" + s },
        { geo: B(T, 0.3, 0.03, 0.14, 0.05, 0, z), color: suela, grupo: "espinilla_" + s },
      );
      // BRAZOS: manga larga de la guerrera, bolsillo de manga liso, el puño abotonado y la mano
      for (const [s, z, zs] of [["d", HZ + 0.01, 1], ["i", -HZ - 0.01, -1]]) P.push(
        { geo: B(T, 0.105, L1 + 0.03, 0.105, 0, CODO - 0.02, z), color: guerrera, grupo: "brazo_" + s },
        { geo: B(T, 0.07, 0.09, 0.02, 0, HOMBRO - 0.17, z + zs * 0.055), color: tapa, grupo: "brazo_" + s },
        { geo: B(T, 0.096, CODO - MUNECA - 0.02, 0.096, 0, MUNECA + 0.02, z), color: guerrera, grupo: "antebrazo_" + s },
        { geo: B(T, 0.1, 0.035, 0.1, 0, MUNECA, z), color: costura, grupo: "antebrazo_" + s },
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
      if (nom === "parado" || nom === "guardia" || nom === "quieto") nom = "de_pie";
      if (nom === "ronda") nom = "caminar";
      if (!nom || POSES.indexOf(nom) < 0) nom = vel === null || vel > 0.3 ? "caminar" : "de_pie";
      const G = {};
      for (const g of Object.keys(MAQ.OBJETOS.guardia.grupos)) G[g] = [0, 0, 0, 0, 0, 0, 1];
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
        // el casco: cada 10–15 s la mano derecha sube al ala del casco 2 s y lo acomoda (la cabeza se endereza)
        const pr = 10 + 5 * h(i, 91), qr = fr(t / pr + h(i, 92)) * pr;
        const r = qr < 0.5 ? s3(qr / 0.5) : qr < 2.0 ? 1 : qr < 2.6 ? 1 - s3((qr - 2.0) / 0.6) : 0;
        const cy = CADERA + LT + 0.2;   // la altura del ala del casco
        const mezcla = (a, b) => a + (b - a) * r;
        if (manos === "frente") {
          brazo("d", mezcla(0.13, 0.2), mezcla(CADERA - 0.06, cy), th, 0, mezcla(-0.32, 0.05));
          brazo("i", 0.13, CADERA - 0.06, th, 0, 0.32);
        } else if (manos === "atras") {
          brazo("d", mezcla(-0.16, 0.2), mezcla(CADERA - 0.04, cy), th, 0, mezcla(-0.28, 0.05));
          brazo("i", -0.16, CADERA - 0.04, th, 0, 0.28);
        } else {
          // los pulgares en el cinto
          brazo("d", mezcla(0.08, 0.2), mezcla(CADERA, cy), th, 0, mezcla(0.3, 0.05));
          brazo("i", 0.08, CADERA, th, 0, -0.3);
        }
        pon("cabeza", [0.04 * r, 0.4 * mira * (1 - r), -0.03 + 0.05 * r]);
      }
      return G;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
