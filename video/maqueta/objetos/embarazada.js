// Objeto «embarazada» (ficha: embarazada.json): UNA mujer embarazada de tercer trimestre (≈ 1.50–1.60 m, la talla varía
// por instancia), ARTICULADA. Muñeca sin rostro y genérica (ninguna vestimenta de un pueblo, ninguna persona real, sin
// marca): blusa holgada de manga corta que cubre el VIENTRE (toma el color de la instancia: `tinte`), falda larga hasta la
// pantorrilla (segundo color: `tinte2`), sandalias, el pelo recogido en un moño bajo y una trenza a la espalda. El vientre se
// lee de perfil: un óvalo grande al frente, bajo el pecho. Low-poly con primitivas de three.js, en METROS (x adelante, y
// arriba, z a su derecha; el origen en el suelo, al centro). Lo dibujan las piezas que lo `usa`n (actor, flujo) con ctx.flota.
// ESQUELETO (grupos anidados con `padre`): `cuerpo` (raíz: la talla; se tiende o baja al sentarse) → `torso` (cadera; lleva
// el vientre) → `cabeza` (cuello); `torso` → `brazo_d|i` (hombro) → `antebrazo_d|i` (codo; la mano); `cuerpo` →
// `pierna_d|i` (cadera; el muslo con la falda) → `espinilla_d|i` (rodilla; la falda, el tobillo y la sandalia).
// Sin padre (no se escalan ni se tienden con ella): `banco` (banco bajo de madera, donde se sienta) y `cama` (cama baja de
// tablones con su manta y un rollo de tela de almohada, donde se recuesta).
// POSES (`est.pose`: nombre, o {nombre, banco: 0|1, cama: 0|1}): de_pie (respira, cambia el peso, una mano en el vientre y
// la otra en los riñones; la espalda un poco atrás), caminar (paso lento y corto de 1.5–1.8 s con un balanceo de lado, la
// mano derecha en el vientre y la izquierda en la espalda baja), sentada (en el banco, rodillas abiertas, las dos manos en
// el vientre, que acarician despacio), recostada (boca arriba en la cama de tablones, rodillas dobladas, la cabeza en el
// rollo de tela, una mano en el vientre; respira), apoyada (camina —o espera si vel = 0— colgada del brazo de otra persona
// que va a su IZQUIERDA: el brazo izquierdo sale de lado a la altura del codo ajeno, el cuerpo cargado hacia ese lado y la
// mano derecha en el vientre; la otra persona es otro actor `persona` a ≈ 0.5 m a su izquierda). Sin pose: caminar si
// vel > 0.25 m/s (o si nadie la da), de_pie si no. `acostada` (m481: el nombre de la pose de persona) es `recostada`. Todo es función pura de t, desfasada por instancia con ctx.hash(i).
// Sin colores escritos: todo sale de ctx.tonos, ctx.COL y ctx.lin.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const CADERA = 0.86, RODILLA = 0.46, HOMBRO = 1.37, CUELLO = 1.42, CODO = 1.1, MUNECA = 0.86;
  const PZ = 0.09, HZ = 0.21, L1 = HOMBRO - CODO, L2 = CODO - MUNECA + 0.05, LT = HOMBRO - CADERA;
  const TAU = 2 * Math.PI, SENT = 0.42, CAMA = 0.4;     // la altura del banco y la de la cama
  const VX = 0.11, VY = CADERA + 0.2, VR = 0.19;        // el vientre: centro (adelante y arriba de la cadera) y radio
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const POSES = ["de_pie", "caminar", "sentada", "recostada", "apoyada"];
  const ACC = ["banco", "cama"];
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
  MAQ.OBJETOS.embarazada = {
    medidas: { largo_m: 0.6, ancho_m: 0.55, alto_m: 1.62 },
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
      banco: { pivote: [0, 0, 0] },
      cama: { pivote: [0, 0, 0] },
    },
    // la blusa por instancia: tonos de tela de diario (arena, rosa viejo, celeste deslavado, oliva, crema); nunca el acento
    variantes(ctx) {
      const { tonos, COL, lin, ES } = ctx;
      if (ES.dia) return [tonos.arena.clone().lerp(tonos.secundario, 0.25), tonos.techo.clone().lerp(tonos.secundario, 0.35),
        lin(COL.mar).lerp(tonos.secundario, 0.55), lin(COL.tierra_baja).lerp(tonos.secundario, 0.4),
        lin(COL.costa).lerp(tonos.secundario, 0.45), tonos.secundario.clone().lerp(tonos.arena, 0.3)];
      return tonos.vehiculos;
    },
    // la falda por instancia (multiplica su blanco): más oscura que la blusa, para que el vientre se recorte
    variantes2(ctx) {
      const { tonos, COL, lin, ES } = ctx;
      const base = [lin(COL.mar).lerp(tonos.linea, 0.55), tonos.techo.clone().lerp(tonos.linea, 0.55),
        lin(COL.tierra_baja).lerp(tonos.linea, 0.5), tonos.linea.clone().lerp(tonos.muro, 0.25), lin(COL.tierra_alta).lerp(tonos.linea, 0.5)];
      return ES.dia ? base : base.map((c) => c.lerp(tonos.secundario, 0.3));
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1), dia = !!(ES && ES.dia), noche = ES && ES.modo === 1;
      const L = (k) => (lin && COL && COL[k] ? lin(COL[k]) : tonos.techo.clone());
      const piel = dia ? L("tierra_media").lerp(tonos.secundario, 0.25) : tonos.secundario.clone().lerp(tonos.techo, 0.4);
      const pelo = tonos.linea.clone().lerp(tonos.muro, noche ? 0.4 : 0.1);
      const sandalia = tonos.linea.clone().lerp(L("tierra_baja"), noche ? 0.2 : 0.35);
      const suela = sandalia.clone().lerp(tonos.muro, 0.3);
      const cinta = tonos.linea.clone().lerp(tonos.muro, 0.25);
      const madera = dia ? L("tierra_media").lerp(tonos.arena, 0.3).lerp(tonos.linea, 0.3) : tonos.arena.clone().lerp(tonos.linea, 0.45);
      const madera2 = madera.clone().multiplyScalar(0.82), madera3 = madera.clone().lerp(tonos.secundario, 0.12);
      const manta = dia ? L("tierra_alta").lerp(tonos.secundario, 0.35) : tonos.arena.clone().lerp(tonos.secundario, 0.2);
      const manta2 = manta.clone().multiplyScalar(0.78);
      const rollo = dia ? tonos.secundario.clone().lerp(L("costa"), 0.25) : tonos.secundario.clone().lerp(tonos.muro, 0.3);
      const P = [
        // CUERPO: la cadera con el talle de la falda (tinte2) y la faja
        { geo: new T.CylinderGeometry(0.19, 0.24, 0.3, 16).translate(0, CADERA - 0.12, 0), color: blanco, tinte2: true, grupo: "cuerpo" },
        { geo: new T.CylinderGeometry(0.2, 0.2, 0.05, 16).translate(0, CADERA + 0.02, 0), color: blanco.clone().multiplyScalar(0.78), tinte2: true, grupo: "cuerpo" },
        // TORSO: la blusa (tinte) con su ruedo suelto sobre la falda, hombros redondeados y el cuello abierto
        { geo: B(T, 0.25, LT - 0.02, 0.34, -0.01, CADERA + 0.02, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: new T.CylinderGeometry(0.2, 0.22, 0.12, 16).scale(1, 1, 0.95).translate(0.02, CADERA + 0.06, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: new T.CylinderGeometry(0.07, 0.11, 0.08, 12).rotateZ(Math.PI / 2).scale(1, 1, 1.9).translate(-0.01, HOMBRO - 0.04, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: new T.SphereGeometry(0.11, 14, 10).scale(0.75, 0.62, 1.55).translate(0.07, HOMBRO - 0.17, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: B(T, 0.05, 0.07, 0.11, 0.09, HOMBRO - 0.06, 0), color: piel, grupo: "torso" },
        // el VIENTRE: un óvalo grande bajo el pecho, con la tela que lo envuelve y el pliegue de abajo
        { geo: new T.SphereGeometry(VR, 20, 16).scale(1.05, 1.08, 1.12).translate(VX, VY, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: new T.TorusGeometry(VR * 0.92, 0.012, 6, 20).rotateY(Math.PI / 2).scale(1, 0.9, 1.1).translate(VX + 0.035, VY - 0.07, 0), color: blanco.clone().multiplyScalar(0.8), tinte: true, grupo: "torso" },
        // la espalda baja (los riñones) un poco hundida: el talle de la blusa atrás
        { geo: B(T, 0.04, 0.16, 0.3, -0.13, CADERA + 0.06, 0), color: blanco.clone().multiplyScalar(0.88), tinte: true, grupo: "torso" },
        // CABEZA: cuello, cabeza sin rostro (coronilla a ≈ 1.70 m antes de la talla), pelo como casquete, moño bajo y trenza
        { geo: new T.CylinderGeometry(0.045, 0.05, 0.1, 12).translate(0, HOMBRO + 0.06, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.11, 16, 12).scale(0.98, 1.08, 0.93).translate(0, 1.57, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.117, 16, 12, 0, TAU, 0, 0.55 * Math.PI).scale(1, 1, 0.97).translate(-0.016, 1.585, 0), color: pelo, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.06, 12, 9).scale(0.85, 0.8, 1.1).translate(-0.12, 1.53, 0), color: pelo, grupo: "cabeza" },
        { geo: new T.CylinderGeometry(0.025, 0.018, 0.3, 8).rotateZ(-0.12).translate(-0.135, 1.36, 0), color: pelo, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.026, 8, 6).translate(-0.12, 1.21, 0), color: cinta, grupo: "cabeza" },
      ];
      // PIERNAS: el muslo envuelto en la falda (tinte2), la falda que baja hasta la pantorrilla con su ruedo, el tobillo
      // y la sandalia con su tira
      for (const [s, z] of [["d", PZ], ["i", -PZ]]) P.push(
        { geo: new T.CylinderGeometry(0.115, 0.125, CADERA - RODILLA + 0.06, 14).translate(0, (CADERA + RODILLA) / 2 - 0.02, z * 1.15), color: blanco, tinte2: true, grupo: "pierna_" + s },
        { geo: new T.CylinderGeometry(0.12, 0.135, RODILLA - 0.17, 14).translate(0, (RODILLA + 0.17) / 2 + 0.005, z * 1.15), color: blanco, tinte2: true, grupo: "espinilla_" + s },
        { geo: new T.CylinderGeometry(0.137, 0.137, 0.025, 14).translate(0, 0.17, z * 1.15), color: blanco.clone().multiplyScalar(0.72), tinte2: true, grupo: "espinilla_" + s },
        { geo: new T.CylinderGeometry(0.038, 0.035, 0.15, 10).translate(0, 0.095, z), color: piel, grupo: "espinilla_" + s },
        { geo: B(T, 0.21, 0.045, 0.085, 0.045, 0.012, z), color: piel, grupo: "espinilla_" + s },
        { geo: B(T, 0.23, 0.014, 0.095, 0.045, 0, z), color: suela, grupo: "espinilla_" + s },
        { geo: B(T, 0.03, 0.05, 0.1, 0.08, 0.01, z), color: sandalia, grupo: "espinilla_" + s },
      );
      // BRAZOS: manga corta (tinte), el brazo desnudo, el antebrazo y la mano
      for (const [s, z] of [["d", HZ + 0.005], ["i", -HZ - 0.005]]) P.push(
        { geo: new T.CylinderGeometry(0.058, 0.052, 0.15, 12).translate(0, HOMBRO - 0.065, z), color: blanco, tinte: true, grupo: "brazo_" + s },
        { geo: new T.CylinderGeometry(0.06, 0.06, 0.02, 12).translate(0, HOMBRO - 0.14, z), color: blanco.clone().multiplyScalar(0.8), tinte: true, grupo: "brazo_" + s },
        { geo: new T.CylinderGeometry(0.04, 0.038, L1 - 0.1, 10).translate(0, CODO + (L1 - 0.1) / 2, z), color: piel, grupo: "brazo_" + s },
        { geo: new T.CylinderGeometry(0.037, 0.03, CODO - MUNECA, 10).translate(0, MUNECA + (CODO - MUNECA) / 2, z), color: piel, grupo: "antebrazo_" + s },
        { geo: B(T, 0.075, 0.085, 0.04, 0.008, MUNECA - 0.085, z), color: piel, grupo: "antebrazo_" + s },
      );
      // BANCO bajo de madera (≈ 0.42 m): tabla con su canto, cuatro patas y travesaños; bajo la cadera
      P.push(
        { geo: B(T, 0.36, 0.045, 0.62, -0.05, SENT - 0.045, 0), color: madera3, grupo: "banco" },
        { geo: B(T, 0.37, 0.012, 0.63, -0.05, SENT - 0.057, 0), color: madera2, grupo: "banco" },
      );
      for (const [x, z] of [[0.08, 0.25], [0.08, -0.25], [-0.18, 0.25], [-0.18, -0.25]]) P.push(
        { geo: B(T, 0.05, SENT - 0.055, 0.05, x, 0, z), color: madera2, grupo: "banco" });
      P.push(
        { geo: B(T, 0.03, 0.04, 0.5, 0.08, 0.12, 0), color: madera2, grupo: "banco" },
        { geo: B(T, 0.03, 0.04, 0.5, -0.18, 0.12, 0), color: madera2, grupo: "banco" },
      );
      // CAMA baja de tablones (1.9 × 0.85 m, ≈ 0.4 m): cuatro horcones, largueros, seis tablones con su junta, la manta
      // doblada a los pies y un rollo de tela de almohada
      const CX = -0.1, LC = 1.9, AC = 0.85;
      for (const [x, z] of [[CX + LC / 2 - 0.05, AC / 2 - 0.04], [CX + LC / 2 - 0.05, -AC / 2 + 0.04], [CX - LC / 2 + 0.05, AC / 2 - 0.04], [CX - LC / 2 + 0.05, -AC / 2 + 0.04]]) P.push(
        { geo: B(T, 0.08, CAMA - 0.04, 0.08, x, 0, z), color: madera2, grupo: "cama" });
      P.push(
        { geo: B(T, LC, 0.07, 0.05, CX, CAMA - 0.12, AC / 2 - 0.04), color: madera2, grupo: "cama" },
        { geo: B(T, LC, 0.07, 0.05, CX, CAMA - 0.12, -AC / 2 + 0.04), color: madera2, grupo: "cama" },
        { geo: B(T, 0.05, 0.07, AC - 0.08, CX + LC / 2 - 0.05, CAMA - 0.12, 0), color: madera2, grupo: "cama" },
        { geo: B(T, 0.05, 0.07, AC - 0.08, CX - LC / 2 + 0.05, CAMA - 0.12, 0), color: madera2, grupo: "cama" },
      );
      for (let k = 0; k < 6; k++) {
        const z = -AC / 2 + 0.075 + k * (AC - 0.15) / 5, c = k % 2 ? madera : madera3;
        P.push({ geo: B(T, LC + 0.04 * ((k % 3) - 1), 0.035, 0.125, CX + 0.01 * ((k % 2) * 2 - 1), CAMA - 0.05, z), color: c, grupo: "cama" });
      }
      P.push(
        { geo: B(T, 1.55, 0.02, AC - 0.1, CX - 0.12, CAMA - 0.015, 0), color: manta, grupo: "cama" },
        { geo: B(T, 0.32, 0.06, AC - 0.08, CX + LC / 2 - 0.22, CAMA - 0.015, 0), color: manta2, grupo: "cama" },
        { geo: new T.CylinderGeometry(0.075, 0.075, 0.56, 14).rotateX(Math.PI / 2).translate(CX - LC / 2 + 0.25, CAMA + 0.06, 0), color: rollo, grupo: "cama" },
      );
      return P;
    },
    // la pose en t (función pura). est = {vel (m/s o null), pose (nombre u objeto {nombre, banco, cama})}
    pose(t, i, ctx, est) {
      const h = ctx.hash, E = est || {};
      const O = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose || null };
      const vel = E.vel !== null && E.vel !== undefined ? E.vel : null;
      let nom = O.nombre || O.pose || null;
      if (nom === "sentado") nom = "sentada";
      if (nom === "recostado" || nom === "acostado" || nom === "acostada") nom = "recostada";   // m481: el nombre de persona vale aquí
      if (!nom || POSES.indexOf(nom) < 0) nom = vel === null || vel > 0.25 ? "caminar" : "de_pie";
      const G = {};
      for (const g of Object.keys(MAQ.OBJETOS.embarazada.grupos)) G[g] = [0, 0, 0, 0, 0, 0, ACC.indexOf(g) >= 0 ? 0 : 1];
      const pon = (g, r) => { for (let k = 0; k < r.length; k++) G[g][k] = r[k]; };
      const brazo = (s, tx, ty, th, dy, rx = 0) => { const [a, e] = ik(tx, ty, th, dy); pon("brazo_" + s, [rx, 0, a]); pon("antebrazo_" + s, [0, 0, e]); };
      const talla = 0.88 + 0.08 * h(i, 40);
      const respira = Math.sin(TAU * (t / (3.4 + 0.8 * h(i, 85)) + h(i, 86)));
      const mira = Math.sin(TAU * (t / (8 + 3 * h(i, 87)) + h(i, 88)));
      // la caricia: la mano sobre el vientre describe un óvalo lento (5–7 s por vuelta)
      const cw = TAU * (t / (5 + 2 * h(i, 93)) + h(i, 94)), cax = 0.025 * Math.cos(cw), cay = 0.035 * Math.sin(cw);
      // el paso lento: corto, con el balanceo de lado (la cadera que carga el peso) y la bajada del cuerpo
      const paso = (f) => {
        const per = 1.5 + 0.3 * h(i, 81), w = TAU * (t / (2 * per) + h(i, 82)), s = f * Math.sin(w), c = Math.cos(w);
        const a = 0.17 * (0.9 + 0.2 * h(i, 83)) * s;
        pon("pierna_d", [0.04 * f, 0, a]); pon("pierna_i", [-0.04 * f, 0, -a]);
        pon("espinilla_d", [0, 0, -f * (0.06 + 0.32 * Math.max(0, c))]); pon("espinilla_i", [0, 0, -f * (0.06 + 0.32 * Math.max(0, -c))]);
        G.cuerpo[4] = -0.014 * f * Math.abs(Math.cos(w));
        G.cuerpo[0] = 0.045 * f * s;                                    // se mece de un pie al otro
        return s;
      };
      const fv = (v0) => (vel === null ? 1 : Math.min(1, Math.max(0, vel) / v0));
      G.cuerpo[6] = talla;
      // la mano derecha en el vientre (al frente, del lado derecho): x, y en el marco del cuerpo con el torso th
      const enVientre = (s, th, dy, dx = 0, dyy = 0, rx = 0.42) => {
        const cx = VX + VR * 0.95, cy = VY - 0.02;
        const x = cx * Math.cos(th) - (cy - CADERA) * Math.sin(th), y = CADERA + dy + cx * Math.sin(th) + (cy - CADERA) * Math.cos(th);
        brazo(s, x + dx, y + dyy, th, dy, s === "d" ? rx : -rx);
      };

      if (nom === "caminar" || nom === "apoyada") {
        const f = vel === null ? (nom === "apoyada" ? 0.6 : 1) : fv(0.35), s = f > 0.04 ? paso(f) : 0;
        const th = 0.05 + 0.01 * respira;
        if (nom === "caminar") {
          pon("torso", [-0.5 * G.cuerpo[0], 0, th]);
          enVientre("d", th, G.cuerpo[4], cax * 0.4, cay * 0.4);
          // la izquierda en la espalda baja (los riñones)
          brazo("i", -0.2, CADERA + 0.14, th, G.cuerpo[4], -0.35);
          pon("cabeza", [0.04 * s, 0.12 * mira, -0.1]);
        } else {
          // colgada del brazo de quien va a su izquierda: se carga hacia ese lado y el brazo sale a buscar el codo ajeno
          pon("cuerpo", [-0.07 + 0.6 * G.cuerpo[0], 0, 0, 0, G.cuerpo[4], 0, talla]);
          pon("torso", [-0.04, 0.12, th - 0.03]);
          pon("brazo_i", [-0.42, 0, 0.35]); pon("antebrazo_i", [0, 0, 1.25]);
          enVientre("d", th, G.cuerpo[4], cax * 0.4, cay * 0.4);
          pon("cabeza", [-0.06, -0.25 + 0.08 * mira, -0.14]);
        }
        if (f <= 0.04) { pon("pierna_d", [0.03, 0, 0]); pon("pierna_i", [-0.06, 0, 0]); }
      } else if (nom === "de_pie") {
        const peso = Math.sin(TAU * (t / (9 + 3 * h(i, 89)) + h(i, 90)));
        const th = 0.06 + 0.012 * respira;
        pon("cuerpo", [0.03 * peso, 0, 0, 0, 0, 0, talla]);
        pon("torso", [-0.02 * peso, 0, th]);
        pon("pierna_d", [0.05, 0, 0.03 * peso]); pon("pierna_i", [-0.05, 0, -0.03 * peso]);
        pon("espinilla_d", [0, 0, -0.05 * Math.max(0, -peso)]); pon("espinilla_i", [0, 0, -0.05 * Math.max(0, peso)]);
        enVientre("d", th, 0, cax, cay);
        brazo("i", -0.2, CADERA + 0.15, th, 0, -0.35);
        pon("cabeza", [0, 0.25 * mira, -0.06]);
      } else if (nom === "sentada") {
        if (O.banco === undefined || +O.banco > 0) G.banco[6] = 1;
        const dy = SENT - CADERA + 0.02, th = 0.1 + 0.015 * respira;
        pon("cuerpo", [0, 0, 0, 0, dy, 0, talla]);
        pon("torso", [0, 0, th]);
        // rodillas abiertas (el vientre entre ellas), los pies en el suelo
        const pd = ikPierna(0.46, 0, 0, dy), pi = ikPierna(0.44, 0, 0, dy);
        pon("pierna_d", [-0.22, 0, pd[0]]); pon("espinilla_d", [0.2, 0, pd[1]]);
        pon("pierna_i", [0.22, 0, pi[0]]); pon("espinilla_i", [-0.2, 0, pi[1]]);
        enVientre("d", th, dy, cax, cay - 0.02);
        enVientre("i", th, dy, -cax, -cay - 0.06);
        pon("cabeza", [0, 0.15 * mira, -0.18]);
      } else if (nom === "recostada") {
        if (O.cama === undefined || +O.cama > 0) G.cama[6] = 1;
        // boca arriba: el cuerpo gira 90° (la cabeza hacia −x, el vientre hacia arriba) y sube al colchón de tablones
        const r = 0.006 * respira;
        pon("cuerpo", [0, 0, Math.PI / 2, 0.76, CAMA + 0.15 * talla + 0.005, 0, talla]);
        pon("torso", [0, 0, r]);
        pon("cabeza", [0, 0.25 * mira, 0.18]);
        pon("pierna_d", [-0.08, 0, 0.75]); pon("espinilla_d", [0.05, 0, -1.35]);
        pon("pierna_i", [0.1, 0, 0.55]); pon("espinilla_i", [-0.05, 0, -1.05]);
        enVientre("d", 0, 0, cax, cay + 0.03, 0.35);
        // la izquierda descansa a su lado, sobre la manta
        pon("brazo_i", [-0.18, 0, 0.12]); pon("antebrazo_i", [0, 0, 0.25]);
      }
      return G;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
