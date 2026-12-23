// Evento «atascar» (ficha: atascar.json): sobre una terraceriamonte, un PICKUP DE DOBLE TRACCIÓN genérico (cabina doble,
// palangana con una carga tapada, llantas de taco; sin marca, sin color dicho: un tono neutro del estilo) sube por el
// carril-1, entra al lodazal (o a la orilla hundida), sus cuatro llantas giran y salpican lodo, se hunde y se ladea hacia el
// lado del barranco, y se queda atascado: las llantas se detienen, el conductor (personaje de la biblioteca) abre la puerta,
// baja, rodea el frente y se agacha a mirar la llanta hundida. Al final todo queda quieto.
// - EL MARCO: el de la pieza, por lo que ella publica (MAQ.TERRACERIAMONTE: FR y piezas[id].punto(s, d)); nada copiado de
//   sus cuentas. El suelo, ctx.altura (la calzada es relieve publicado). d < 0 = el lado del barranco (derecha de quien sube).
// - LA FASE MANDA: escribe en su pieza la fase «lodo» (en lodazal) o «hundimiento» (en hundimiento) con el mayor entre lo que
//   la pieza ya trae y lo que el atasco pide, solo desde e.t: antes no toca nada.
// - EL TIEMPO: T = t − e.t. Llega (0 → TL), patina (TL → TL + patina_s), queda (con baja_conductor: la puerta, el conductor
//   que rodea el frente y se agacha). Con queda = false, en vez de quedarse sale del lodo despacio y sigue.
// - DE NOCHE (ES.noche): faros con su halo, pilotos tenues y la luz de cabina cuando abre la puerta.
// Seek puro: todo sale de T; el azar es ctx.hash. Sin colores escritos. Nada de texto en el 3D.
// La pieza debe ir con `pickup: false` (su propio pickup no se publica y no se puede ceder a un evento).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const TL = 2.6, DL = 13;                 // la llegada: segundos y metros que recorre hasta el lodo
  const R = 0.44;                          // radio de llanta (m)
  const WS = 14;                           // giro de las llantas al patinar (rad/s)
  // en el lodazal se atasca en el CENTRO de la mancha grande de la pieza (s ≈ lodazal + 0.55 m, d ≈ −0.6): ni en el borde ni
  // en la orilla; las llantas del barranco quedan en el lodo y el conductor rodea el frente sobre la calzada
  const D_LODO = -0.6;
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const sale = (u) => { const v = Math.min(1, Math.max(0, u)); return MAQ.ANIMAR && MAQ.ANIMAR.sale ? MAQ.ANIMAR.sale(v) : 1 - Math.pow(1 - v, 3); };

  function preparar(ctx, e, ie) {
    const { THREE, malla, tonos, lin, COL, ES, hash, scene, sombra } = ctx;
    const noche = !!ES.noche, oscuro = ES.modo === 1;
    const hz = (i, k) => hash(i + 7919 * (ie + 1) + (e.semilla | 0) * 131, k);
    // ---- los tonos (todos del estilo)
    const cTM = lin(COL.tierra_media), cTA = lin(COL.tierra_alta), cLuz = lin(COL.luces);
    const cPick = tonos.muro.clone().lerp(tonos.asfalto, 0.16 + 0.08 * hz(1, 1)).multiplyScalar(1.02);
    const cPickO = cPick.clone().multiplyScalar(0.78);
    const cNegro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
    const cGoma = tonos.linea.clone().multiplyScalar(oscuro ? 1.0 : 0.85);
    const cRin = tonos.muro.clone().lerp(tonos.techo, 0.35);
    const cVidrio = tonos.linea.clone().lerp(tonos.secundario, 0.2).multiplyScalar(0.8);
    const cCromo = tonos.muro.clone().lerp(tonos.linea, 0.25);
    const cLona = cTA.clone().lerp(tonos.verde, 0.3).lerp(tonos.asfalto, 0.25).multiplyScalar(0.85);
    const cLazo = cTA.clone().lerp(tonos.arena, 0.5);
    const cLodo = cTM.clone().lerp(cTA, 0.3).lerp(tonos.asfalto, 0.15).multiplyScalar(oscuro ? 0.8 : 0.55);
    const cLodo2 = cTM.clone().lerp(cTA, 0.5).multiplyScalar(oscuro ? 0.85 : 0.68);
    const cPiloto = tonos.mal.clone().multiplyScalar(0.8);

    // ---- caras con la luz horneada (marco del pickup en metros: x adelante, y arriba, z a su derecha)
    const cara = (acc, P, col, ref) => {
      const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
      const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
      if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
      for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
      acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
    };
    const bx = (acc, a0, a1, h0, h1, b0, b1, col, op = {}) => {
      const C = [(a0 + a1) / 2, (h0 + h1) / 2, (b0 + b1) / 2];
      const F = [[[a0, h1, b0], [a1, h1, b0], [a1, h1, b1], [a0, h1, b1]], [[a0, h0, b0], [a1, h0, b0], [a1, h0, b1], [a0, h0, b1]],
        [[a0, h0, b1], [a1, h0, b1], [a1, h1, b1], [a0, h1, b1]], [[a0, h0, b0], [a0, h0, b1], [a0, h1, b1], [a0, h1, b0]],
        [[a1, h0, b0], [a1, h0, b1], [a1, h1, b1], [a1, h1, b0]], [[a0, h0, b0], [a1, h0, b0], [a1, h1, b0], [a0, h1, b0]]];
      F.forEach((q, k) => {
        if (k === 1 && !op.fondo) return;
        const m = [0, 1, 2].map((j) => (q[0][j] + q[1][j] + q[2][j] + q[3][j]) / 4 - C[j]);
        cara(acc, q, k === 0 && op.tope ? op.tope : col, m);
      });
    };
    // un prisma de perfil (x, y) extruido en z (para la cabina con el parabrisas inclinado y el cofre)
    const prisma = (acc, perfil, b0, b1, col, colTope) => {
      const n = perfil.length;
      let cx = 0, cy = 0; for (const p of perfil) { cx += p[0] / n; cy += p[1] / n; }
      for (let i = 0; i < n; i++) {
        const a = perfil[i], b = perfil[(i + 1) % n], mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy;
        const up = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) && my > 0;
        cara(acc, [[a[0], a[1], b0], [b[0], b[1], b0], [b[0], b[1], b1], [a[0], a[1], b1]], up && colTope ? colTope : col, [mx, my, 0]);
      }
      for (const [z, s] of [[b0, -1], [b1, 1]]) for (let i = 1; i + 1 < n; i++)
        cara(acc, [[perfil[0][0], perfil[0][1], z], [perfil[i][0], perfil[i][1], z], [perfil[i + 1][0], perfil[i + 1][1], z], [perfil[i + 1][0], perfil[i + 1][1], z]], col, [0, 0, s]);
    };
    const tubo = (acc, A, B, r, seg, col, tapa) => {
      const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
      let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
      const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
      const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
      for (let i = 0; i < seg; i++) {
        const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
        cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
        if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, vb), S(A, va), A, A], tapa, a.map((x) => -x)); }
      }
    };

    // ================= la carrocería (fija en el marco del pickup)
    const acc = malla.nueva();
    // chasís, estribos y defensas
    bx(acc, -2.55, 2.55, 0.42, 0.6, -0.6, 0.6, cNegro, { fondo: true });
    for (const s of [-1, 1]) bx(acc, -0.6, 1.05, 0.46, 0.53, s * 0.95, s * 1.12, cNegro);                    // estribos
    bx(acc, 2.55, 2.78, 0.48, 0.78, -0.98, 0.98, cCromo, { fondo: true });                                     // defensa delantera
    bx(acc, -2.82, -2.6, 0.5, 0.72, -0.96, 0.96, cCromo, { fondo: true });                                     // defensa trasera
    bx(acc, 2.72, 2.88, 0.52, 0.6, -0.12, 0.12, cNegro);                                                       // el gancho
    // cofre y trompa (perfil inclinado)
    prisma(acc, [[1.15, 0.66], [2.66, 0.66], [2.68, 1.14], [2.5, 1.2], [1.15, 1.26]], -0.93, 0.93, cPick, cPick.clone().multiplyScalar(1.1));
    bx(acc, 2.66, 2.7, 0.8, 1.1, -0.62, 0.62, cNegro);                                                         // la parrilla
    for (let i = 0; i < 4; i++) bx(acc, 2.695, 2.71, 0.84 + 0.065 * i, 0.87 + 0.065 * i, -0.6, 0.6, cCromo);
    // la cabina doble (parabrisas inclinado)
    prisma(acc, [[-0.62, 0.66], [1.15, 0.66], [1.15, 1.26], [0.95, 1.86], [-0.56, 1.9], [-0.62, 1.26]], -0.94, 0.94, cPick, cPick.clone().multiplyScalar(1.12));
    // vidrios: parabrisas, laterales (dos puertas por lado) y medallón
    { const q0 = [1.13, 1.3], q1 = [0.96, 1.82]; cara(acc, [[q0[0] + 0.01, q0[1], -0.82], [q0[0] + 0.01, q0[1], 0.82], [q1[0] + 0.01, q1[1], 0.82], [q1[0] + 0.01, q1[1], -0.82]], cVidrio, [1, 0.6, 0]); }
    for (const s of [-1, 1]) for (const [a0, a1] of [[-0.48, 0.2], [0.27, 0.9]]) bx(acc, a0, a1, 1.3, 1.8, s * 0.94 - 0.015, s * 0.94 + 0.015, cVidrio);
    bx(acc, -0.64, -0.61, 1.32, 1.8, -0.78, 0.78, cVidrio);
    // las juntas de las puertas (líneas oscuras) y las manijas
    for (const s of [-1, 1]) { for (const a of [-0.58, 0.24]) bx(acc, a - 0.012, a + 0.012, 0.7, 1.25, s * 0.945 - 0.006, s * 0.945 + 0.006, cNegro);
      for (const a of [-0.1, 0.62]) bx(acc, a, a + 0.14, 1.08, 1.12, s * 0.95, s * 0.965, cCromo); }
    // espejos
    for (const s of [-1, 1]) { bx(acc, 1.0, 1.08, 1.3, 1.34, s * 0.94, s * 1.12, cNegro); bx(acc, 0.98, 1.1, 1.26, 1.46, s * 1.1, s * 1.2, cNegro); }
    // la palangana: piso, laterales, compuerta y loderas
    bx(acc, -2.6, -0.66, 0.66, 0.78, -0.94, 0.94, cPickO, { fondo: true });
    for (const s of [-1, 1]) bx(acc, -2.6, -0.66, 0.78, 1.26, s * 0.94 - (s > 0 ? 0.07 : 0), s * 0.94 + (s < 0 ? 0.07 : 0), cPick, { tope: cPick.clone().multiplyScalar(1.08) });
    bx(acc, -2.64, -2.57, 0.66, 1.24, -0.94, 0.94, cPick);
    bx(acc, -0.74, -0.66, 0.78, 1.26, -0.94, 0.94, cPickO);
    // la barra antivuelco (tubos)
    for (const s of [-1, 1]) { tubo(acc, [-0.82, 1.24, s * 0.86], [-0.82, 1.95, s * 0.8], 0.04, 10, cNegro); }
    tubo(acc, [-0.82, 1.95, -0.8], [-0.82, 1.95, 0.8], 0.04, 10, cNegro);
    // la carga tapada con lona y amarrada (genérica: nada dicho de qué es)
    const nb = 3 + Math.floor(hz(3, 2) * 3);
    for (let i = 0; i < nb; i++) { const a = -2.45 + i * 1.6 / nb, w = 1.4 / nb, hh = 0.3 + 0.2 * hz(i, 3);
      bx(acc, a, a + w, 0.78, 0.78 + hh, -0.8 + 0.1 * hz(i, 4), 0.8 - 0.1 * hz(i, 5), cLona, { tope: cLona.clone().multiplyScalar(1.12) }); }
    for (let i = 0; i < 3; i++) { const a = -2.3 + i * 0.6; bx(acc, a, a + 0.04, 0.78, 1.32, -0.86, 0.86, cLazo); }
    // guardafangos (arcos) y loderas
    for (const s of [-1, 1]) for (const a of [-1.72, 1.78]) {
      for (let k = 0; k < 6; k++) { const t0 = Math.PI * k / 6, t1 = Math.PI * (k + 1) / 6, rr = R + 0.1;
        const A = [a + rr * Math.cos(t0), 0.5 + rr * Math.sin(t0)], B = [a + rr * Math.cos(t1), 0.5 + rr * Math.sin(t1)];
        cara(acc, [[A[0], A[1], s * 0.9], [B[0], B[1], s * 0.9], [B[0], B[1], s * 1.13], [A[0], A[1], s * 1.13]], cNegro, [(A[0] + B[0]) / 2 - a, (A[1] + B[1]) / 2 - 0.5, 0]); }
      bx(acc, a - 0.62, a - 0.58, 0.22, 0.52, s * 0.94, s * 1.12, cNegro);
    }
    // la llanta de repuesto bajo la palangana
    tubo(acc, [-2.3, 0.36, 0], [-2.3, 0.62, 0], 0.36, 14, cGoma, cRin);
    // el escape
    tubo(acc, [-2.0, 0.4, -0.55], [-2.75, 0.4, -0.55], 0.04, 8, cNegro);
    // faros y pilotos
    const qf = acc.pos.length / 3;
    for (const s of [-1, 1]) bx(acc, 2.66, 2.72, 0.94, 1.1, s * 0.7 - 0.16, s * 0.7 + 0.16, noche ? cLuz : cCromo.clone().multiplyScalar(1.15));
    const qp = acc.pos.length / 3;
    for (const s of [-1, 1]) bx(acc, -2.67, -2.6, 0.92, 1.18, s * 0.86 - 0.07, s * 0.86 + 0.07, cPiloto);
    if (noche) { malla.marcarLuz(acc, qf, 1); }
    const matPk = malla.material(noche ? { luz: true } : {});
    const g = new THREE.Group(); g.matrixAutoUpdate = false; g.visible = false; scene.add(g);
    const body = new THREE.Mesh(malla.geometria(acc), matPk); body.frustumCulled = false; body.renderOrder = 5; g.add(body);
    void qp;

    // ================= la puerta del conductor (adelante a la izquierda), con su bisagra al frente
    const accP = malla.nueva();
    bx(accP, -0.66, 0, 0.7, 1.26, -0.05, 0.0, cPick);
    bx(accP, -0.63, -0.03, 1.3, 1.78, -0.035, -0.01, cVidrio);
    bx(accP, -0.66, 0, 1.26, 1.3, -0.05, 0.0, cPick);
    bx(accP, -0.62, -0.02, 0.72, 1.24, -0.005, 0.01, cPickO);        // el forro de adentro
    bx(accP, -0.5, -0.36, 1.08, 1.12, -0.065, -0.05, cCromo);
    const puerta = new THREE.Group(); puerta.position.set(0.9, 0, -0.95); g.add(puerta);
    const mPu = new THREE.Mesh(malla.geometria(accP), matPk); mPu.frustumCulled = false; mPu.renderOrder = 5; puerta.add(mPu);
    // el hueco de la puerta (oscuro adentro: el asiento y el volante se intuyen)
    const accH = malla.nueva();
    bx(accH, 0.26, 0.88, 0.72, 1.24, -0.93, -0.92, cNegro.clone().multiplyScalar(0.7));
    bx(accH, 0.3, 0.7, 0.75, 1.02, -0.88, -0.3, cNegro.clone().multiplyScalar(0.85), { tope: cNegro });
    tubo(accH, [0.95, 1.22, -0.5], [0.85, 1.3, -0.5], 0.17, 12, cNegro);
    const mHueco = new THREE.Mesh(malla.geometria(accH), malla.material({})); mHueco.frustumCulled = false; mHueco.renderOrder = 4; mHueco.visible = false; g.add(mHueco);
    // la luz de cabina (de noche, cuando abre la puerta)
    let domo = null;
    if (noche) { const accD = malla.nueva(); bx(accD, 0.2, 0.5, 1.84, 1.86, -0.15, 0.15, cLuz); malla.marcarLuz(accD, 0, 1);
      const matD = malla.material({ luz: true }); domo = new THREE.Mesh(malla.geometria(accD), matD); domo.frustumCulled = false; domo.renderOrder = 6; domo.visible = false; g.add(domo); }

    // ================= el lodo pegado: paneles bajos que crecen hacia arriba mientras patina
    const accL = malla.nueva();
    for (const s of [-1, 1]) {
      for (let i = 0; i < 16; i++) { const a = -2.6 + i * 0.33 + 0.12 * hz(i + (s > 0 ? 20 : 0), 6), w = 0.18 + 0.22 * hz(i, 7), h = 0.18 + 0.4 * hz(i + 40, 8) * (i % 3 === 0 ? 1 : 0.6);
        bx(accL, a, Math.min(2.7, a + w), 0, h, s * 0.955 - 0.012, s * 0.955 + 0.012, i % 2 ? cLodo : cLodo2); }
    }
    bx(accL, -2.83, -2.81, 0, 0.6, -0.9, 0.9, cLodo);
    bx(accL, 2.79, 2.81, 0, 0.45, -0.9, 0.9, cLodo2);
    const lodoG = new THREE.Group(); lodoG.position.set(0, 0.45, 0); g.add(lodoG);
    const mLodo = new THREE.Mesh(malla.geometria(accL), malla.material({ desfase: 2 })); mLodo.frustumCulled = false; mLodo.renderOrder = 6; lodoG.add(mLodo);

    // ================= las cuatro llantas de taco (giran solas): neumático, rin, birlos y tacos
    const rueda = malla.nueva();
    tubo(rueda, [0, 0, -0.16], [0, 0, 0.16], R, 20, cGoma, null);
    for (const z of [-0.16, 0.16]) { const q = rueda.pos.length / 3; for (let i = 0; i < 20; i++) { const a = TAU * i / 20; rueda.pos.push(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, z * 1.01); rueda.col.push(cRin.r, cRin.g, cRin.b); }
      for (let i = 1; i + 1 < 20; i++) rueda.idx.push(q, q + i, q + i + 1);
      const q2 = rueda.pos.length / 3; for (let i = 0; i < 20; i++) { const a = TAU * i / 20; for (const rr of [R * 0.6, R]) { rueda.pos.push(Math.cos(a) * rr, Math.sin(a) * rr, z * 1.0); rueda.col.push(cGoma.r * 0.8, cGoma.g * 0.8, cGoma.b * 0.8); } }
      for (let i = 0; i < 20; i++) { const a0 = q2 + 2 * i, a1 = q2 + 2 * ((i + 1) % 20); rueda.idx.push(a0, a0 + 1, a1 + 1, a0, a1 + 1, a1); } }
    for (let i = 0; i < 16; i++) { const a = TAU * i / 16, c = Math.cos(a), s = Math.sin(a), zz = i % 2 ? 0.04 : -0.04;
      const acc2 = malla.nueva(); bx(acc2, -0.05, 0.05, R - 0.01, R + 0.035, zz - 0.11, zz + 0.11, cGoma.clone().multiplyScalar(0.9));
      for (let k = 0; k < acc2.pos.length; k += 3) { const x = acc2.pos[k], y = acc2.pos[k + 1]; acc2.pos[k] = x * c - y * s; acc2.pos[k + 1] = x * s + y * c; }
      const base = rueda.pos.length / 3; rueda.pos.push(...acc2.pos); rueda.col.push(...acc2.col); rueda.idx.push(...acc2.idx.map((v) => v + base)); }
    for (let i = 0; i < 6; i++) { const a = TAU * i / 6; for (const z of [-1, 1]) bx(rueda, Math.cos(a) * 0.12 - 0.02, Math.cos(a) * 0.12 + 0.02, Math.sin(a) * 0.12 - 0.02, Math.sin(a) * 0.12 + 0.02, z * 0.165, z * 0.18, cCromo); }
    const geoR = malla.geometria(rueda), ruedas = [];
    for (const s of [-1, 1]) for (const a of [-1.72, 1.78]) { const w = new THREE.Mesh(geoR, matPk); w.frustumCulled = false; w.renderOrder = 5; w.position.set(a, R, s * 0.98); g.add(w); ruedas.push({ w, s, a }); }

    // ================= de noche: los halos de los faros y de los pilotos
    let uPx = { value: 1 };
    if (noche) {
      const mk = (pts, tam, col, k) => {
        const gP = new THREE.BufferGeometry(); gP.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts), 3));
        const m = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: tam }, cA: { value: col.clone() }, uK: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "uniform float uPx, uTam; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0); }",
          fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * (exp(-r * r * 6.0) + 0.5 * exp(-r * r * 40.0)); gl_FragColor = vec4(srgb(cA) * a, a); }" });
        const P = new THREE.Points(gP, m); P.frustumCulled = false; P.renderOrder = 9; g.add(P); return m;
      };
      mk([2.76, 1.02, -0.7, 2.76, 1.02, 0.7], 1.5, cLuz, 0.85);
      mk([-2.7, 1.05, -0.86, -2.7, 1.05, 0.86], 0.6, cPiloto, 0.6);
    }

    // ================= el conductor (personaje de la biblioteca) y las partículas
    const est = { pose: "de_pie" };
    const pzA = (ctx.M.piezas || []).find((p) => p.id === e.pieza) || {}, KA = +pzA.tamano || 1;
    const PJ = e.personajes !== false && !!MAQ.GENTE;
    const flC = e.baja_conductor !== false ? (PJ ? MAQ.GENTE.flota(ctx, ["campesino"], 1, { tamano: KA, orden: 6, pieza: e.pieza, semilla: (e.semilla | 0) % 991, pose: () => est.pose })
      : ctx.flota("persona", 1, { tamano: KA, orden: 6, pieza: e.pieza, semilla: (e.semilla | 0) % 991, pose: () => est.pose })) : null;
    const salpica = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 200, "salpica") : null;
    const terrones = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 60, "polvo") : null;
    const humo = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 40, "humo") : null;
    return { e, g, ruedas, puerta, mHueco, domo, lodoG, uPx, est, flC, salpica, terrones, humo, matPk, hz };
  }

  // ---- el camino de la pieza (por lo que publica): s en metros de la pieza, d al lado
  function marco(ctx, P) {
    const e = P.e, TM = MAQ.TERRACERIAMONTE, Pz = TM && TM.piezas && TM.piezas[e.pieza];
    if (!Pz || !Pz.punto) return null;
    const pz = (ctx.M.piezas || []).find((p) => p.id === e.pieza) || {};
    const M = ctx.metros(1) * (+pz.tamano || 1);
    let LT = 0, a = Pz.punto(0, 0);
    for (let i = 1; i <= 160; i++) { const b = Pz.punto(i / 160, 0); LT += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; }
    LT /= M;
    const en = e.en === "hundimiento" ? "hundimiento" : "lodazal";
    const FR = TM.FR || {};
    return { Pz, pz, M, LT, en, sF: (FR[en] || 0.44) * LT + (en === "lodazal" ? 0.1 : 0), pt: (s, d) => Pz.punto(Math.min(1, Math.max(0, s / LT)), d) };
  }

  // la pose del pickup en T: s (m sobre el camino), d (al lado), hunde (m), roll (rad, + = hacia el barranco), yaw, giro de llantas, patina (0–1)
  function pose(T, e, en) {
    const P = Math.max(1, +e.patina_s || 3), D = 0.18 * P;
    const qa = Math.min(1, Math.max(0, T / TL));
    let s = -DL * (1 - (1 - (1 - qa) * (1 - qa)));                 // llega frenando (velocidad que baja a 0 en el lodo)
    const rodado = s + DL;
    const tp = Math.min(P, Math.max(0, T - TL)), qp = tp / P;
    const over = Math.max(0, tp - (P - D)), spin = WS * (tp - over * over / (2 * D)) * 1.0;
    const fuerza = T < TL ? 0 : liso(0, 0.12, qp) * (1 - liso(0.82, 1, qp));
    const kq = sale(qp);
    const enH = en === "hundimiento";
    let hunde = (enH ? 0.16 : 0.3) * kq, roll = (enH ? 0.2 : 0.15) * kq, yaw = -0.07 * kq;
    s += 0.6 * sale(Math.min(1, qp * 1.6)) - 0.15 * kq;          // se mece: avanza un poco y se regresa
    let gira = rodado / R + spin, d = enH ? -2.15 : D_LODO;
    if (e.queda === false) {                                       // sale del lodo despacio y sigue
      const qs = liso(TL + P, TL + P + 3.2, T), avance = 9 * Math.pow(qs, 1.6);
      s += avance; hunde *= 1 - liso(0, 0.5, qs); roll *= 1 - liso(0, 0.7, qs); yaw *= 1 - liso(0, 0.6, qs);
      gira += avance / R;
    }
    const temb = fuerza;                                           // vibra mientras patina
    return { s, d, hunde, roll, yaw, gira, fuerza, temb, qp, P };
  }

  // la ruta del conductor (en el marco del pickup, metros): de la puerta al frente y a la llanta delantera del barranco
  const RUTA = [[0.55, -1.45], [2.9, -1.55], [3.45, -0.7], [3.3, 0.55], [2.35, 1.55]];
  const RUTA_L = (() => { const L = [0]; for (let i = 1; i < RUTA.length; i++) L.push(L[i - 1] + Math.hypot(RUTA[i][0] - RUTA[i - 1][0], RUTA[i][1] - RUTA[i - 1][1])); return L; })();
  const enRuta = (dd) => { const L = RUTA_L, d = Math.min(L[L.length - 1], Math.max(0, dd)); let i = 0; while (i < L.length - 2 && L[i + 1] < d) i++;
    const f = (d - L[i]) / Math.max(1e-6, L[i + 1] - L[i]), A = RUTA[i], B = RUTA[i + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
    return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, (B[0] - A[0]) / l, (B[1] - A[1]) / l]; };

  const _m = {};
  function dibujar(t, P, ctx, espera) {
    const { THREE } = ctx, e = P.e, F = marco(ctx, P);
    if (!F) return;
    const T = t - e.t, Q = pose(T, e, F.en), M = F.M, mt = ctx.metros(1);
    if (!_m.A) { _m.A = new THREE.Matrix4(); _m.B = new THREE.Matrix4(); _m.S = new THREE.Matrix4(); _m.v0 = new THREE.Vector3(); _m.v1 = new THREE.Vector3(); _m.v2 = new THREE.Vector3(); }
    const s = F.sF + Q.s;
    const [x, y] = F.pt(s, Q.d), [xa, ya] = F.pt(s + 1.2, Q.d), [xb, yb] = F.pt(s - 1.2, Q.d);
    let fx = xa - xb, fy = ya - yb; const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
    const rx = fy, ry = -fx;                                       // la derecha en la escena (el lado del barranco)
    const hF = ctx.altura(x + fx * 1.75 * M, y + fy * 1.75 * M), hB = ctx.altura(x - fx * 1.75 * M, y - fy * 1.75 * M);
    const h0 = (hF + hB) / 2, pitch = Math.atan2(hF - hB, 3.5 * M);
    const vib = 0.018 * Q.temb * Math.sin(t * 31 + 1.3) + 0.01 * Q.temb * Math.sin(t * 47);
    _m.v0.set(fx, 0, -fy); _m.v1.set(0, 1, 0); _m.v2.set(rx, 0, -ry);
    _m.A.makeBasis(_m.v0, _m.v1, _m.v2).setPosition(x, h0 - Q.hunde * M + vib * M, -y);
    _m.A.multiply(_m.B.makeRotationY(Q.yaw)).multiply(_m.B.makeRotationZ(pitch - 0.035 * Q.qp * (F.en === "lodazal" ? 1 : 0) + 0.012 * Q.temb * Math.sin(t * 23)));
    _m.A.multiply(_m.B.makeRotationX(Q.roll + 0.02 * Q.temb * Math.sin(t * 19 + 0.7))).multiply(_m.S.makeScale(M, M, M));
    P.g.matrix.copy(_m.A); P.g.matrixWorldNeedsUpdate = true; P.g.visible = true;
    P.ruedas.forEach((r, i) => { r.w.rotation.z = -(Q.gira + i * 0.7 + (r.a < 0 ? 0.04 * Q.fuerza * Math.sin(t * 13) : 0)); });
    P.lodoG.scale.set(1, Math.max(0.02, liso(0, 0.6, Q.qp) * (e.queda === false ? 1 : 1)), 1);
    P.lodoG.visible = Q.qp > 0.02;
    P.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
    // ---- el lodo que salpican las cuatro llantas (doble tracción): ráfagas que nacen mientras patina
    const sal = Math.max(0, Math.min(1, +e.salpica === 0 ? 0 : (+e.salpica || 0.8)));
    if (P.salpica && sal > 0 && T > TL) {
      const t0 = e.t + TL, t1 = t0 + Q.P * 0.9;
      P.ruedas.forEach((r, i) => {
        const trasera = r.a < 0, per = trasera ? 0.42 : 0.6, dur = 1.0;
        for (let m = 0; m < 3; m++) {
          const n0 = Math.floor((t - t0 - m * per / 3) / per);
          for (let n = Math.max(0, n0 - 2); n <= n0; n++) {
            const nace = t0 + m * per / 3 + n * per, tr = t - nace;
            if (nace > t1 || tr < 0 || tr > dur) continue;
            const kk = liso(t0, t0 + 0.3, nace) * (1 - liso(t1 - 0.5, t1, nace));
            const atr = (r.a - 0.55) * M, lat = r.s * 1.05 * M;
            const xx = x + fx * atr + rx * lat, yy = y + fy * atr + ry * lat;
            P.salpica.rafaga(tr, { x: xx, y: yy, lev: 0.15, radio_m: (trasera ? 1.7 : 1.1) * M / mt, alto_m: (trasera ? 1.6 : 1.0) * M / mt, dur, cuantas: trasera ? 16 : 9, semilla: 61 + i * 13 + m * 5 + (n % 7), k: sal * kk });
          }
        }
        if (P.terrones && trasera) {
          const per2 = 0.7, n0 = Math.floor((t - t0) / per2);
          for (let n = Math.max(0, n0 - 2); n <= n0; n++) {
            const nace = t0 + n * per2, tr = t - nace;
            if (nace > t1 || tr < 0 || tr > 1.6) continue;
            const xx = x + fx * (r.a - 1.2) * M + rx * r.s * 1.0 * M, yy = y + fy * (r.a - 1.2) * M + ry * r.s * 1.0 * M;
            P.terrones.rafaga(tr, { x: xx, y: yy, lev: 0.1, radio_m: 1.4 * M / mt, alto_m: 0.6 * M / mt, dur: 1.6, cuantas: 7, semilla: 91 + i * 7 + (n % 5), k: 0.55 * sal });
          }
        }
      });
    }
    // ---- el humo del escape mientras acelera
    if (P.humo && T > TL * 0.5) {
      const t0 = e.t + TL * 0.5, t1 = e.t + TL + Q.P * 0.9, per = 0.5, n0 = Math.floor((t - t0) / per);
      for (let n = Math.max(0, n0 - 5); n <= n0; n++) {
        const nace = t0 + n * per, tr = t - nace;
        if (nace > t1 || tr < 0 || tr > 2.4) continue;
        const xx = x - fx * 2.8 * M - rx * 0.55 * M, yy = y - fy * 2.8 * M - ry * 0.55 * M;
        P.humo.rafaga(tr, { x: xx, y: yy, lev: 0.45 * M / mt, radio_m: 0.35 * M / mt, alto_m: 2.2 * M / mt, dur: 2.4, cuantas: 4, semilla: 131 + (n % 9), k: 0.45 });
      }
    }
    // ---- el conductor baja: la puerta se abre, baja, rodea el frente y se agacha frente a la llanta hundida
    if (e.queda !== false && e.baja_conductor !== false) {
      const TB = TL + Q.P + 0.35;
      const ab = sale((T - TB) / 0.7) * (1 - 0.35 * liso(TB + 4.5, TB + 5.3, T)), ang = 1.15 * ab;
      P.puerta.rotation.y = -ang;                                // gira hacia afuera (la izquierda)
      P.mHueco.visible = ab > 0.02;
      if (P.domo) P.domo.visible = ab > 0.05;
      if (P.flC) {
        const tb = T - TB - 0.55, VEL = 1.35, Lr = RUTA_L[RUTA_L.length - 1], tw = Lr / VEL;
        if (tb >= 0) {
          const q = enRuta(tb < tw ? VEL * tb * (0.5 + 0.5 * liso(0, 0.5, tb)) : Lr);
          let ux = q[2], uz = q[3];
          if (tb >= tw) { const tx = 1.78 - 2.35, tz = 1.0 - 1.55, l = Math.hypot(tx, tz) || 1; ux = tx / l; uz = tz / l; }   // mira la llanta
          const kp = liso(0, 0.3, tb);
          const camina = tb < tw, agacha = tb > tw + 0.35;
          P.est.pose = camina ? (tb < 0.25 ? "de_pie" : "caminar") : agacha ? "cuclillas" : "de_pie";
          const px = x + fx * q[0] * M + rx * q[1] * M, py = y + fy * q[0] * M + ry * q[1] * M;
          const dx = fx * ux + rx * uz, dy = fy * ux + ry * uz, dl = Math.hypot(dx, dy) || 1;
          P.flC.poner(0, px, py, dx / dl, dy / dl, kp, 0, camina && tb >= 0.25 ? VEL : 0);
        } else P.flC.poner(0, x, y, fx, fy, 0);
        P.flC.listo();
      }
    }
    // ---- la fase manda: el lodazal (o la orilla hundida) donde se atasca, desde e.t
    if (ctx.fase && T >= 0 && !espera) {
      const nom = F.en === "hundimiento" ? "hundimiento" : "lodo";
      const base = Math.max(0, Math.min(1, +F.pz[nom] || 0)), quiere = (F.en === "hundimiento" ? 1 : 0.85) * liso(0, TL + 0.6, T);
      ctx.fase(e.pieza, nom, Math.max(base, quiere));
    }
  }

  MAQ.EVENTOS.atascar = {
    orden: 52,                                      // antes que su pieza (74), que lee la fase en su `en`
    armar(ctx, lista) {
      return { lista, P: lista.map((e, i) => preparar(ctx, e, i)) };
    },
    inicio(t, st, ctx) {
      if (!st) return;
      for (const P of st.P) {
        P.g.visible = false;
        if (P.salpica) P.salpica.limpiar();
        if (P.terrones) P.terrones.limpiar();
        if (P.humo) P.humo.limpiar();
        if (P.flC) { P.flC.poner(0, 0, 0, 1, 0, 0); P.flC.listo(); }
        P.puerta.rotation.y = 0; P.mHueco.visible = false; if (P.domo) P.domo.visible = false;
        // antes de su segundo el pickup ya espera quieto en su punto de partida (nada se mueve antes de la voz)
        if (t < P.e.t) dibujar(P.e.t, P, ctx, true);
        if (t < P.e.t && P.salpica) P.salpica.limpiar();
        if (t < P.e.t && P.humo) P.humo.limpiar();
      }
      for (const P of st.P) { if (P.salpica) P.salpica.listo(); if (P.terrones) P.terrones.listo(); if (P.humo) P.humo.listo(); }
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      const i = st.lista.indexOf(e);
      const P = i >= 0 ? st.P[i] : st.P.find((q) => q.e.t === e.t && q.e.pieza === e.pieza);
      if (!P) return;
      if (P.salpica) P.salpica.limpiar(); if (P.terrones) P.terrones.limpiar(); if (P.humo) P.humo.limpiar();
      dibujar(t, P, ctx);
      if (P.salpica) P.salpica.listo(); if (P.terrones) P.terrones.listo(); if (P.humo) P.humo.listo();
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
