// Pieza «ventanillastramite» (ficha: ventanillastramite.json; reglas: scripts/maqueta_tipos/ventanillastramite.py): una fila
// de 1 a 5 VENTANILLAS de atención genéricas bajo un mismo techo y una persona que llega a cada una a mostrar una hoja EN
// BLANCO. Cada ventanilla baja su persiana metálica y la persona sigue a la próxima. Ninguna es una oficina real: sin texto,
// sin logos y sin escudos (el tablero sobre cada dintel va liso: ahí se posa el rótulo de la capa 2D).
// Marco local en METROS × `tamano`: u hacia el público (el `rumbo`), v a su izquierda; u = 0 es la cara de la fachada. La
// ventanilla 1 queda en −v: a la izquierda de quien mira de frente (azimut = rumbo + 90).
// FASES (la fase manda; sin evento, su parámetro):
//   «recorrer» 0–1: en k/n la persona ya llegó a la ventanilla k y muestra la hoja (el primer 30 % del tramo siguiente
//     sigue ahí; luego baja la hoja y camina). Así un evento continuo trae sus paradas y varios seguidos paran donde se quiera.
//   «cerrar_1»…«cerrar_5» 0–1: quien atiende sube las manos, toma la persiana y la baja; acelera, golpea el mostrador, rebota
//     apenas y levanta polvo. Nadie hace un gesto de rechazo.
// El paso va ligado a los metros recorridos (los pies no resbalan) y la hoja cuelga de la mano: para eso el solicitante es su
// objeto del catálogo con la pose envuelta (`conHoja`). Publica MAQ.VENTANILLASTRAMITE.piezas[id] = {W2, estado()}.
(function (MAQ) {
  const TAU = 2 * Math.PI, NMAX = 5;
  const BASE = 0.06, WM = 2.7, WO = 2.1, UB = -2.8;             // la plaza, el ancho de un módulo, el del vano, el fondo
  const HM = 1.05, HD = 2.4, HT = 3.12, STOP = 1.12, VS = -0.4, VA = 0.42;            // mostrador, dintel, techo; dónde se paran la persona y quien atiende (que la hoja no lo tape)
  const HP0 = 2.19, HP1 = HM + 0.012, UP = -0.1;                // el borde de la persiana arriba y abajo, y su plano
  const PG = 1.08, UA = -0.62;                                  // la gente, un poco más grande para leerse; dónde está quien atiende
  const RESTA = 0.05, TOT = 1 + 2 * Math.sqrt(RESTA) + 2 * RESTA, UG = 1 / TOT, TOMA = 0.14;   // el rebote; cuándo golpea; lo que tarda en tomarla
  // el brazo de `persona` (mismos huesos): IK de dos huesos hacia (x, y) del cuerpo, con el torso inclinado th
  const CADERA = 0.88, HOMBRO = 1.4, L1 = 0.29, L2 = 0.31, LT = HOMBRO - CADERA, MANO = [0, 0.8, 0.255];
  const ik = (tx, ty, th) => {
    const vx = tx + LT * Math.sin(th), vy = ty - CADERA - LT * Math.cos(th), d = Math.max(0.06, Math.min(L1 + L2 - 0.005, Math.hypot(vx, vy)));
    const ac = (x) => Math.acos(Math.max(-1, Math.min(1, x)));
    const a = ac((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)), b = ac((L2 * L2 + d * d - L1 * L1) / (2 * L2 * d));
    return [Math.atan2(vx, -vy) - a - th, a + b];
  };
  // un objeto con esqueleto (persona o personaje) que lleva una hoja en la mano derecha. est.pose = {dist, paso, alza}
  function conHoja(tipo) {
    const nom = tipo + "_con_hoja";
    if (MAQ.OBJETOS[nom]) return nom;
    const O = MAQ.OBJETOS[tipo], W = Object.create(O);
    Object.defineProperty(W, "grupos", { get: () => Object.assign({}, O.grupos, { hoja_g: { pivote: MANO, padre: "antebrazo_d" }, hoja: { pivote: MANO, padre: "hoja_g" } }) });
    W.pose = (t, i, ctx, est) => {
      const q = est.pose || {}, r = q.alza || 0;
      const G = O.pose(t, i, ctx, { vel: 0.5 * (q.paso || 0), dist: q.dist || 0, pose: { nombre: "caminar" } });
      const res = 0.012 * Math.sin(TAU * t / 3.6);                                      // respira
      G.torso[2] += res;
      const th = G.torso[2], bamb = 0.012 * (q.paso || 0) * Math.sin(TAU * (q.dist || 0) / 0.75);
      const [a, e] = ik(0.35 + 0.1 * r, 1.13 + 0.36 * r + bamb, th), yaw = -0.12 - 0.42 * r;
      G.brazo_d[0] = 0; G.brazo_d[1] = yaw; G.brazo_d[2] = a;
      G.antebrazo_d[0] = 0; G.antebrazo_d[1] = 0; G.antebrazo_d[2] = e;
      G.cabeza[2] += -0.16 * (1 - r) * (1 - (q.paso || 0)) + 0.05 * r;                  // quieta y con la hoja abajo, la mira
      G.hoja_g = [0, 0, -(a + e), 0, 0, 0, 1];                                          // la hoja queda a plomo, gire lo que gire el brazo
      G.hoja = [0, -yaw + 1.35 * (1 - r), 0, 0, 0, 0, 1];                               // de costado al caminar; de frente a la ventanilla al mostrarla
      return G;
    };
    MAQ.OBJETOS[nom] = W;
    return nom;
  }

  // quien atiende, con las DOS manos parejas en la barra (o en el mostrador): el gesto es bajar la persiana, no detener a nadie
  function conBarra(tipo) {
    const nom = tipo + "_con_barra", O = MAQ.OBJETOS[tipo];
    if (!O) return "persona";
    if (MAQ.OBJETOS[nom]) return nom;
    const W = Object.create(O);
    W.pose = (t, i, ctx, est) => {
      const G = O.pose(t, i, ctx, est), q = est.pose || {};
      if (q.nombre !== "agarrado") return G;
      const e0 = G.cuerpo[6] || 1, [a, e] = ik((q.alcance - 0.02 - (G.cuerpo[3] || 0)) / e0, (q.alto - (G.cuerpo[4] || 0)) / e0, G.torso[2]);
      for (const m of ["d", "i"]) { G["brazo_" + m][0] = 0; G["brazo_" + m][1] = 0; G["brazo_" + m][2] = a; G["antebrazo_" + m][0] = 0; G["antebrazo_" + m][1] = 0; G["antebrazo_" + m][2] = e; }
      G.cabeza[1] *= 0.3;
      return G;
    };
    MAQ.OBJETOS[nom] = W;
    return nom;
  }

  MAQ.VENTANILLASTRAMITE = MAQ.VENTANILLASTRAMITE || { piezas: {} };
  MAQ.PIEZAS.ventanillastramite = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, osc = oscuro ? 1.15 : 1;
      const mz = (a, b, k) => a.clone().lerp(b, k), por = (a, k) => a.clone().multiplyScalar(k);
      const claro = lin(COL.costa), cLuz = lin(COL.luces);
      const cMuro = por(mz(tonos.muro, tonos.arena, 0.35), 0.88), cCorte = por(tonos.pavimento, 0.8);
      const cInt = mz(tonos.muro, claro, 0.3), cLosa = mz(tonos.pavimento, tonos.arena, 0.35), cLosa2 = por(cLosa, 0.88);
      const cMetal = por(mz(tonos.pavimento, tonos.asfalto, 0.35), osc), cMetalO = mz(tonos.asfalto, tonos.linea, 0.4), cMetalC = mz(tonos.pavimento, claro, 0.4);
      const cPers = por(mz(tonos.pavimento, tonos.asfalto, 0.22), 0.95 * osc);
      const cMad = por(mz(lin(COL.tierra_alta), lin(COL.tierra_media), 0.55), 0.85), cMadC = por(cMad, 1.25);
      const cTecho = por(mz(tonos.pavimento, tonos.muro, 0.4), 0.92), cPapel = mz(claro, tonos.arena, 0.1);
      const cHoja = por(mz(tonos.verde, tonos.campo2, 0.15), oscuro ? 1.35 : 0.9), cMaceta = por(mz(lin(COL.tierra_media), tonos.muro, 0.35), 0.9), cTierra = por(cMad, 0.5);
      const cVid = mz(tonos.agua, claro, 0.6);
      // cada ventanilla, su tono (tres instituciones distintas sin decir cuáles)
      const cFr = [mz(tonos.agua, tonos.muro, 0.45), mz(tonos.verde, tonos.muro, 0.45), mz(tonos.techo, tonos.muro, 0.45), mz(tonos.medio, tonos.muro, 0.5), mz(tonos.asfalto, tonos.muro, 0.45)].map((c) => por(c, 0.82 * osc));
      const cCarp = [tonos.agua, tonos.verde, tonos.medio, tonos.techo, tonos.arena].map((c) => mz(c, tonos.muro, 0.35));

      return piezas.map((p, np) => {
        const n = p.ventanillas, K = p.tamano, M = metros(1) * K, L = n * WM, ZU = UB - 0.5;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), hz = (i, k) => hash(i + p.semilla * 7919 + np * 104729, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const Z0 = ctx.suelo(p.x, p.y) + (p.base || 0);                 // `base`: el relieve de la pieza que tenga debajo (lo mide el resolver)
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, Z0 + (h + BASE) * M, -y]; };
        const vk = (k) => (k - (n - 1) / 2) * WM;
        // ---- caras con la luz horneada
        const cara = (acc, P, col, ref) => {
          const [A, B, , D] = P, a = [0, 1, 2].map((j) => B[j] - A[j]), b = [0, 1, 2].map((j) => D[j] - A[j]);
          let N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
          const l0 = Math.hypot(...N) || 1; N = N.map((x) => x / l0);
          if (N[0] * ref[0] + N[1] * ref[1] + N[2] * ref[2] < 0) N = N.map((x) => -x);
          const l = sombra(N[0], N[1], N[2]), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, tope) => {
          const C = E((u0 + u1) / 2, (v0 + v1) / 2, (h0 + h1) / 2);
          for (const [k, q] of [[[u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1]], [[u0, v0, h0], [u1, v0, h0], [u1, v1, h0], [u0, v1, h0]],
            [[u0, v0, h0], [u1, v0, h0], [u1, v0, h1], [u0, v0, h1]], [[u0, v1, h0], [u1, v1, h0], [u1, v1, h1], [u0, v1, h1]],
            [[u0, v0, h0], [u0, v1, h0], [u0, v1, h1], [u0, v0, h1]], [[u1, v0, h0], [u1, v1, h0], [u1, v1, h1], [u1, v0, h1]]].entries()) {
            const V = q.map((a) => E(...a)); cara(acc, V, k === 0 && tope ? tope : col, [0, 1, 2].map((j) => (V[0][j] + V[2][j]) / 2 - C[j])); }
        };
        const cil = (acc, u, v, h0, h1, r0, r1, col, tapa, seg = 16) => {
          const C = E(u, v, (h0 + h1) / 2);
          for (let i = 0; i < seg; i++) { const a = TAU * i / seg, b = TAU * (i + 1) / seg, R = (an, rr, h) => E(u + rr * Math.cos(an), v + rr * Math.sin(an), h);
            const P = [R(a, r0, h0), R(b, r0, h0), R(b, r1, h1), R(a, r1, h1)]; cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - C[j]));
            if (tapa) { const T = E(u, v, h1); cara(acc, [P[3], P[2], T, T], tapa, [0, 1, 0]); } }
        };
        // una hoja de planta: dos triángulos doblados por su nervio
        const pala = (acc, u, v, h, an, lar, sube, col) => {
          const c = Math.cos(an), s = Math.sin(an), w = lar * 0.17, P = (d, k, z) => E(u + c * d - s * k, v + s * d + c * k, z), pun = P(lar, 0, h + sube * 0.72), med = P(lar * 0.55, 0, h + sube);
          for (const k of [-1, 1]) { cara(acc, [P(0, 0, h), P(lar * 0.5, k * w, h + sube * 0.88), med, med], k > 0 ? col : por(col, 0.86), [0, 1, 0]); cara(acc, [P(lar * 0.5, k * w, h + sube * 0.88), pun, med, med], k > 0 ? col : por(col, 0.86), [0, 1, 0]); }
        };
        const mats = [];
        const poner = (acc, op, orden) => { const m = malla.material(op || {}); mats.push(m); return { mesh: malla.poner(acc, m, orden), mat: m }; };
        const piso = malla.nueva(), obra = malla.nueva(), deta = malla.nueva(), vidrio = malla.nueva(), plant = malla.nueva();

        // ================= la plaza: losas con su variación, bordillo y sombra de contacto del edificio
        const VP = L / 2 + 2.5, UPZ = 3.6, NU = Math.round((UPZ - ZU) / 0.9), NV = Math.round(2 * VP / 0.9);
        for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
          const a = ZU + (UPZ - ZU) * i / NU, b = ZU + (UPZ - ZU) * (i + 1) / NU, c = -VP + 2 * VP * j / NV, d = -VP + 2 * VP * (j + 1) / NV, g = 0.012;
          cara(piso, [E(a + g, c + g, 0), E(b - g, c + g, 0), E(b - g, d - g, 0), E(a + g, d - g, 0)], por((i + j) % 2 ? cLosa : cLosa2, 0.95 + 0.1 * hz(i * 41 + j, 3)), [0, 1, 0]); }
        caja(piso, ZU, UPZ, -VP, VP, -BASE - 0.02 - (p.caida || 0) / M, -0.006, por(cLosa, 0.7));

        // ================= la caseta: zócalo, fachada, pilares, dintel, muros, divisiones y techo
        const m2 = L / 2 + 0.12;
        caja(obra, UB, 0.05, -m2, m2, 0, 0.14, cCorte);
        caja(obra, UB, UB + 0.12, -m2, m2, 0.14, HT, cMuro);
        for (const s of [-1, 1]) caja(obra, UB, 0, Math.min(s * m2, s * (m2 - 0.12)), Math.max(s * m2, s * (m2 - 0.12)), 0.14, HT, cMuro);
        caja(obra, UB, 0, -m2, m2, 0.06, 0.13, mz(cInt, cMad, 0.3));
        caja(obra, UB - 0.1, 0.42, -m2 - 0.14, m2 + 0.14, HT, HT + 0.14, cTecho, por(cTecho, 1.06));
        for (const [a, b, c, d] of [[UB - 0.1, 0.42, -m2 - 0.14, -m2 - 0.06], [UB - 0.1, 0.42, m2 + 0.06, m2 + 0.14], [UB - 0.1, UB - 0.02, -m2, m2], [0.34, 0.42, -m2, m2]]) caja(obra, a, b, c, d, HT + 0.14, HT + 0.3, por(cTecho, 0.94), cMetalC);
        caja(deta, 0.42, 0.45, -m2 - 0.14, m2 + 0.14, HT + 0.02, HT + 0.08, cMetalO);                      // el gotero del alero
        // sobre el techo: la unidad de aire y los respiraderos; atrás, la puerta de servicio y la bajada de agua
        caja(deta, -1.9, -1.1, -0.55, 0.55, HT + 0.2, HT + 0.8, cMetalC); cil(deta, -1.5, 0, HT + 0.8, HT + 0.83, 0.27, 0.27, cMetalO, cMetal);
        for (let k = 0; k < 5; k++) caja(deta, -1.1, -1.09, -0.48, 0.48, HT + 0.28 + 0.095 * k, HT + 0.32 + 0.095 * k, cMetalO);
        if (n > 1) for (const s of [-1, 1]) { cil(deta, -1.7, s * (L / 2 - 0.7), HT + 0.14, HT + 0.52, 0.07, 0.07, cMetal, cMetalO); cil(deta, -1.7, s * (L / 2 - 0.7), HT + 0.5, HT + 0.6, 0.14, 0.05, cMetalO, cMetalO); }
        caja(deta, UB - 0.03, UB, -0.45, 0.45, 0.02, 2.1, cMetal); caja(deta, UB - 0.07, UB - 0.03, 0.28, 0.33, 1.0, 1.14, cMetalO);
        caja(deta, UB - 0.09, UB, m2 - 0.3, m2 - 0.21, 0.02, HT, cMetalC);

        const V = [];
        for (let k = 0; k < n; k++) {
          const vc = vk(k), a = vc - WO / 2, b = vc + WO / 2, ma = vc - WM / 2, mb = vc + WM / 2, cf = cFr[k % cFr.length], dentro = malla.nueva();
          // la fachada bajo el mostrador, con sus tablones verticales, y los pilares
          caja(obra, -0.12, 0, ma, mb, 0.14, HM - 0.06, cf);
          for (let j = 0; j < 7; j++) { const v0 = a + 0.06 + (WO - 0.12) * j / 7; caja(deta, 0, 0.022, v0 + 0.02, v0 + (WO - 0.12) / 7 - 0.02, 0.24, HM - 0.16, por(cf, 1.04 + 0.05 * hz(k * 9 + j, 5))); }
          for (const [c, d] of [[ma, a], [b, mb]]) { caja(obra, -0.14, 0.03, c, d, HM - 0.06, HD, cMuro); caja(deta, 0.0, 0.045, c + (c === ma ? 0 : 0.02), d - (c === ma ? 0.02 : 0), 0.14, 0.3, por(cf, 0.75)); }
          caja(obra, -0.14, 0.03, ma, mb, HD, HT, cMuro);
          // el tablero liso sobre el dintel (sin texto: ahí va el rótulo de la capa 2D), con su marco y su lámpara de cuello
          caja(deta, 0.03, 0.07, a - 0.1, b + 0.1, HD + 0.1, HT - 0.1, cMetalO);
          // el mostrador: la repisa de afuera y la de adentro, con canto y ménsulas
          caja(deta, -0.34, 0.34, a - 0.06, b + 0.06, HM - 0.06, HM, cMad, cMadC); caja(deta, 0.34, 0.352, a - 0.06, b + 0.06, HM - 0.065, HM + 0.004, cMetalC);
          for (const v0 of [a + 0.2, vc, b - 0.2]) caja(deta, 0, 0.24, v0 - 0.025, v0 + 0.025, HM - 0.2, HM - 0.06, cMetalO);
          // el marco del vano, las guías de la persiana y su cajón
          for (const [c, d] of [[a, a + 0.05], [b - 0.05, b]]) caja(deta, -0.15, 0.05, c, d, HM, HD, cMetalO);
          caja(deta, -0.32, -0.02, a, b, HD - 0.05, HD + 0.02, cMetalO);
          // el vidrio: dos hojas con la ranura para pasar papeles, montante y travesaño
          for (const [c, d] of [[a + 0.05, vc - 0.02], [vc + 0.02, b - 0.05]]) cara(vidrio, [E(0.02, c, HM + 0.24), E(0.02, d, HM + 0.24), E(0.02, d, 1.98), E(0.02, c, 1.98)], cVid, [ux, 0.3, -uy]);
          caja(deta, 0.0, 0.035, a + 0.05, b - 0.05, HM + 0.21, HM + 0.245, cMetalC); caja(deta, 0.0, 0.035, a + 0.05, b - 0.05, 1.97, 2.0, cMetalC); caja(deta, 0.0, 0.035, vc - 0.018, vc + 0.018, HM + 0.21, 2.0, cMetalC);
          // lo del oficio: bandeja de papeles, sello, portalápices
          caja(deta, -0.32, -0.16, a + 0.18, a + 0.5, HM, HM + 0.05, cMetalO, cPapel); cil(deta, -0.24, b - 0.3, HM, HM + 0.04, 0.035, 0.03, cMad); cil(deta, -0.24, b - 0.3, HM + 0.04, HM + 0.12, 0.014, 0.024, cMetalO, cMetalO);
          cil(deta, 0.22, b - 0.14, HM, HM + 0.1, 0.035, 0.035, cMetalO, cMetal);
          // ---- adentro: la pared clara, la división, el estante con carpetas y la lámpara colgada
          const d0 = dentro.pos.length / 3;
          caja(dentro, UB + 0.12, UB + 0.14, ma + 0.05, mb - 0.05, 0.14, HT - 0.04, cInt);
          if (k < n - 1) caja(dentro, UB + 0.12, -0.14, mb - 0.04, mb + 0.04, 0.14, HT - 0.02, por(cInt, 0.92));
          caja(dentro, UB + 0.14, UB + 0.5, a, b, 0.14, 0.9, por(cMad, 0.9), cMadC);
          for (let e = 0; e < 3; e++) { const h = 1.12 + 0.48 * e; caja(dentro, UB + 0.14, UB + 0.44, a, b, h - 0.03, h, cMad, cMadC);
            for (let v0 = a + 0.05, j = 0; v0 < b - 0.12; j++) { const w = 0.05 + 0.05 * hz(k * 97 + e * 31 + j, 7), al = 0.27 + 0.09 * hz(k * 97 + e * 31 + j, 8); if (hz(k * 97 + e * 31 + j, 9) > 0.13) caja(dentro, UB + 0.16, UB + 0.4, v0, v0 + w, h, h + al, cCarp[Math.floor(hz(k * 97 + e * 31 + j, 10) * 5) % 5]); v0 += w + 0.008; } }
          if (noche) malla.marcarLuz(dentro, d0, 0.42);
          const f0 = dentro.pos.length / 3;
          cil(dentro, -0.95, vc - 0.5, 2.28, HT - 0.02, 0.01, 0.01, cMetalO, null, 8); cil(dentro, -0.95, vc - 0.5, 2.06, 2.28, 0.2, 0.05, por(cf, 1.1), cf, 20);
          const f1 = dentro.pos.length / 3; cil(dentro, -0.95, vc - 0.5, 2.0, 2.09, 0.05, 0.08, cLuz, cLuz, 12);
          if (noche) { malla.marcarLuz(dentro, f0, 0.3); for (let j = f1; j < dentro.pos.length / 3; j++) dentro.luz[j] = 1; }
          const D = poner(dentro, noche ? { luz: true, sombra: 0.35 } : { sombra: 0.35 }, 3);
          // la lámpara de afuera, sobre el tablero
          const foco = malla.nueva(); for (const s of [-0.6, 0.6]) { caja(deta, 0.03, 0.3, vc + s - 0.012, vc + s + 0.012, HT - 0.07, HT - 0.045, cMetalO); cil(deta, 0.29, vc + s, HT - 0.12, HT - 0.03, 0.09, 0.03, cMetalO, cMetalO, 14); cil(foco, 0.29, vc + s, HT - 0.145, HT - 0.115, 0.055, 0.075, noche ? cLuz : cPapel, noche ? cLuz : cPapel, 12); }
          if (noche) malla.marcarLuz(foco, 0, 1);
          { const q = foco.pos.length / 3; caja(foco, 0.07, 0.085, a - 0.05, b + 0.05, HD + 0.15, HT - 0.15, cf); if (noche) malla.marcarLuz(foco, q, 0.4); }   // el tablero, alumbrado por sus lámparas
          const F = poner(foco, noche ? { luz: true } : {}, 4);
          // ---- LA PERSIANA: tablillas acanaladas sobre una barra de cierre; cada cuadro sus vértices bajan y lo que queda sobre el dintel se pliega en el cajón
          const per = malla.nueva(), s0 = 0.082, NS = 18, v0 = a + 0.045, v1 = b - 0.045, dU = [ux, 0, -uy];
          const G = (du, v, h) => E(UP + du, v, h);
          caja(per, UP - 0.025, UP + 0.03, v0, v1, 0, 0.07, cMetalO); caja(per, UP + 0.03, UP + 0.05, vc - 0.16, vc + 0.16, 0.02, 0.05, tonos.medio);
          for (let j = 0; j < NS; j++) { const h = 0.07 + j * s0, c = por(cPers, 0.96 + 0.08 * hz(k * 53 + j, 12));
            cara(per, [G(0, v0, h), G(0, v1, h), G(0.03, v1, h + 0.03), G(0.03, v0, h + 0.03)], por(c, 0.72), dU);
            cara(per, [G(0.03, v0, h + 0.03), G(0.03, v1, h + 0.03), G(0.03, v1, h + 0.058), G(0.03, v0, h + 0.058)], c, dU);
            cara(per, [G(0.03, v0, h + 0.058), G(0.03, v1, h + 0.058), G(0, v1, h + s0), G(0, v0, h + s0)], por(c, 1.12), [ux * 0.5, 0.8, -uy * 0.5]); }
          const mp = poner(per, {}, 3), at = mp.mesh.geometry.attributes.position, y0 = Float32Array.from({ length: at.count }, (_, i) => at.getY(i));
          // de noche, la mancha de luz que la ventanilla echa en la plaza (se va con su persiana)
          let charco = null;
          if (noche) {
            const g = new THREE.BufferGeometry(), P = [E(0.05, a - 0.5, 0.012), E(0.05, b + 0.5, 0.012), E(3.0, b + 0.9, 0.012), E(3.0, a - 0.9, 0.012)];
            g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P.flat()), 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
            charco = new THREE.ShaderMaterial({ uniforms: { cA: { value: cLuz.clone() }, uK: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
              vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
              fragmentShader: "uniform vec3 cA; uniform float uK; varying vec2 vU; void main(){ float x = (vU.x - 0.5) * 2.0; float a = uK * 0.34 * exp(-x * x * 3.5) * pow(1.0 - vU.y, 1.4) * (1.0 - smoothstep(0.75, 1.0, abs(x))); gl_FragColor = vec4(cA * a, 1.0); }" });
            const q = new THREE.Mesh(g, charco); q.frustumCulled = false; q.renderOrder = 4; scene.add(q);
          }
          V.push({ vc, D, F, at, y0, mesh: mp.mesh, charco });
        }

        // ================= el entorno inmediato: jardineras a los dos lados, banca, basurero y un farol
        for (const [s, u] of [[-1, 0.35], [1, 0.35], [1, -1.6], [-1, -1.6]]) {
          const v = s * (L / 2 + 0.95); caja(deta, u - 0.32, u + 0.32, v - 0.45, v + 0.45, 0, 0.46, cMaceta, por(cMaceta, 1.1)); caja(deta, u - 0.26, u + 0.26, v - 0.39, v + 0.39, 0.46, 0.468, cTierra);
          for (let j = 0; j < 34; j++) { const e = j + (s + 2) * 50 + (u < 0 ? 400 : 0); pala(plant, u + 0.36 * (hz(e, 20) - 0.5), v + 0.6 * (hz(e, 21) - 0.5), 0.45, TAU * hz(e, 22), 0.28 + 0.26 * hz(e, 23), 0.3 + 0.42 * hz(e, 24), por(cHoja, 0.8 + 0.4 * hz(e, 25))); } }
        { const v = L / 2 + 1.75; for (let j = 0; j < 4; j++) caja(deta, 0.5 + 0.12 * j, 0.6 + 0.12 * j, v - 0.65, v + 0.65, 0.43, 0.47, cMad, cMadC); for (let j = 0; j < 3; j++) caja(deta, 0.44, 0.475, v - 0.65, v + 0.65, 0.56 + 0.12 * j, 0.66 + 0.12 * j, cMad);
          for (const e of [-0.5, 0.5]) { caja(deta, 0.44, 0.96, v + e - 0.03, v + e + 0.03, 0.38, 0.43, cMetalO); caja(deta, 0.42, 0.46, v + e - 0.03, v + e + 0.03, 0, 0.92, cMetalO); caja(deta, 0.9, 0.95, v + e - 0.03, v + e + 0.03, 0, 0.4, cMetalO); }
          cil(deta, 0.2, v + 0.5 - 1.75 + 0.55, 0, 0.62, 0.15, 0.18, cMetal, cMetalO, 18); }
        const farol = malla.nueva(); { const v = -L / 2 - 1.85; cil(deta, 0.2, v, 0, 0.2, 0.11, 0.08, cMetalO, cMetalO); cil(deta, 0.2, v, 0.2, 3.3, 0.045, 0.035, cMetalO, cMetalO, 12); cil(deta, 0.2, v, 3.56, 3.68, 0.2, 0.04, cMetalO, cMetalO, 18); cil(farol, 0.2, v, 3.3, 3.56, 0.08, 0.14, noche ? cLuz : cPapel, noche ? cLuz : cPapel, 16); }
        if (noche) malla.marcarLuz(farol, 0, 1);
        poner(piso, { desfase: 1, textura: 0.4 }, 2); poner(obra, { textura: 0.25 }, 3); poner(deta, {}, 3); poner(plant, {}, 3); poner(farol, noche ? { luz: true } : {}, 3);
        poner(vidrio, { alfa: 0.16 }, 7);

        // ================= la gente: quien atiende en cada ventanilla y quien llega con su hoja
        const est = { sol: {}, ati: V.map(() => ({ nombre: "clasificar" })) };
        const ati = MAQ.GENTE.flota(ctx, (p.personajes ? ["oficinista", "ejecutiva", "ejecutivo"] : ["persona"]).map(conBarra), n, { tamano: K * PG, lev: 0.07 * K, orden: 3, semilla: (p.semilla * 11 + 5) % 97, pose: (j) => est.ati[j] });
        const T = THREE, hoja = new T.BoxGeometry(0.008, 0.42, 0.31, 1, 6, 6), hp = hoja.attributes.position;
        for (let i = 0; i < hp.count; i++) { const y = hp.getY(i), z = hp.getZ(i); hp.setX(i, hp.getX(i) + 0.02 * Math.cos(z * 9) - 0.05 * Math.max(0, y) * Math.max(0, y) * 3); }
        hoja.translate(MANO[0], MANO[1] + 0.17, MANO[2]);
        const sol = ctx.flota(conHoja(MAQ.OBJETOS[p.solicitante] ? p.solicitante : "persona"), 1, { tamano: K * PG, orden: 5, semilla: (p.semilla * 7 + 3) % 97, pose: () => est.sol, color: (i, vs) => vs[p.semilla % vs.length],
          adjuntos: [{ geo: hoja, color: por(claro, 1.1), grupo: "hoja", luz: noche ? 0.36 : 0.3 }] });
        const polvo = MAQ.PARTICULAS.nube(ctx, 48 * n, "polvo");

        // ---- el recorrido, en metros locales: la ruta hasta la primera parada y luego de parada en parada
        const ruta = p.ruta, largo = [0]; for (let i = 1; i < ruta.length; i++) largo.push(largo[i - 1] + Math.hypot(ruta[i][0] - ruta[i - 1][0], ruta[i][1] - ruta[i - 1][1]));
        const D1 = largo[largo.length - 1];
        const enRuta = (d) => { d = Math.max(0, Math.min(D1 + (n - 1) * WM, d)); if (d >= D1) return [STOP, vk(0) + VS + d - D1]; let i = 1; while (i < largo.length - 1 && d > largo[i]) i++; const w = (d - largo[i - 1]) / Math.max(1e-6, largo[i] - largo[i - 1]); return [0, 1].map((j) => ruta[i - 1][j] + (ruta[i][j] - ruta[i - 1][j]) * w); };
        const s = { id: p.id, p, n, K, M, Z0, W2, V, est, ati, sol, polvo, mats, noche, D1, enRuta, estado: {} };
        MAQ.VENTANILLASTRAMITE.piezas[p.id] = { W2, estado: () => Object.assign({}, s.estado) };
        return s;
      });
    },
    en(t, lista, ctx) {
      const A = MAQ.ANIMAR, { clamp } = ctx, su = (a, b, x) => A.suave((x - a) / (b - a));
      // un viaje con arranque y frenado cortos y velocidad pareja en medio
      const viaje = (u) => { u = clamp(u, 0, 1); const a = 0.18, v = 1 / (1 - a); return u < a ? v * u * u / (2 * a) : u > 1 - a ? 1 - v * (1 - u) * (1 - u) / (2 * a) : v * (u - a / 2); };
      for (const s of lista) {
        const { p, n, K, M, V } = s;
        const fz = (nom, par) => clamp(ctx.faseEscrita(s.id, nom) ? +ctx.fase(s.id, nom) || 0 : +par || 0, 0, 1);
        const rec = fz("recorrer", p.recorrer), cer = V.map((_, k) => fz("cerrar_" + (k + 1), p.cerrar));
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) m.uniforms.uBrillo.value = 1 + 0.25 * kb;

        // ---- dónde va la persona: `d` metros, cuánto alza la hoja, hacia dónde mira (ángulo local: π = a la ventanilla)
        const x = rec * n, k = Math.min(n - 1, Math.floor(x + 1e-9)), f = clamp(x - k, 0, 1), i0 = k === 0 ? 0 : 0.38;
        const da = k === 0 ? 0 : s.D1 + (k - 1) * WM, db = s.D1 + k * WM, d = da + (db - da) * viaje((f - i0) / (0.9 - i0));
        const paso = Math.min(1, (d - da) / 0.3, (db - d) / 0.3);
        const fin = rec >= 1 ? su(0.74, 1, cer[n - 1]) : 0;
        const alza = Math.max(k === 0 ? 0 : 1 - su(0.28, 0.4, f), su(0.86, 0.985, f)) * (1 - fin);
        const [pu, pv] = s.enRuta(d), q0 = s.enRuta(d - 0.35), q1 = s.enRuta(Math.min(d + 0.35, Math.max(db, 0.35)));
        const giro = (a, b2, w) => { let e = b2 - a; while (e > Math.PI) e -= TAU; while (e < -Math.PI) e += TAU; return a + e * w; };
        let an = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]);
        an = giro(an, Math.PI, Math.max(k === 0 ? 0 : 1 - su(0.3, 0.46, f), su(0.8, 0.95, f)));
        an = giro(an, 0.42 * Math.PI, fin);                                              // al final se vuelve hacia el público, con su hoja
        s.est.sol = { dist: d, paso: Math.max(0, paso), alza };
        const r = p.rumbo * Math.PI / 180, [px, py] = s.W2(pu, pv);
        s.sol.poner(0, px, py, Math.cos(an + r), Math.sin(an + r), 1, 0, paso); s.sol.listo(); s.sol.brillo(1 + 0.25 * kb);

        // ---- cada ventanilla: la persiana con su peso, quien la baja, el polvo del golpe y su luz
        s.polvo.limpiar();
        V.forEach((w, j) => {
          const c = cer[j], u = clamp((c - TOMA) / (1 - TOMA), 0, 1), h = HP0 + (HP1 - HP0) * A.rebote(u, 2, RESTA);
          const tr = (u - UG) / (1 - UG) * 0.8, tb = A.temblor(tr, { amp: 0.014 * M, dur: 0.8, semilla: j }, ctx.hash), tope = s.Z0 + (HD + BASE) * M;
          for (let i = 0; i < w.at.count; i++) w.at.setY(i, Math.min(tope, w.y0[i] + h * M));
          w.at.needsUpdate = true;
          w.mesh.position.set(Math.cos(r) * tb[0], 0, -Math.sin(r) * tb[0]);
          if (tr > 0 && tr < 0.8) for (const e of [-0.75, 0, 0.75]) { const [bx, by] = s.W2(0.12, w.vc + e); s.polvo.rafaga(tr, { x: bx, y: by, lev: (HM + BASE - 0.12) * K, radio_m: 0.42 * K, alto_m: 0.4 * K, dur: 0.8, cuantas: 14, semilla: j * 7 + e * 4 + 9, k: 0.8 }); }
          const luz = 1 - su(0.5, 0.95, c);
          if (s.noche) { ctx.malla.encender(w.D.mat, luz); w.charco.uniforms.uK.value = 0.12 + 0.88 * luz; w.F.mat.uniforms.uBrillo.value = 1.3; }
          // quien atiende ordena papeles; al llegar la persona, las manos al mostrador; al cerrar, toma la barra y la baja
          const cerca = Math.abs(pv - w.vc - VS) < 0.5 && Math.abs(pu - STOP) < 0.5 || c > 0;
          const alto = c <= 0 ? 1.16 : c < TOMA ? 1.16 + 0.9 * A.suave(c / TOMA) : Math.max(1.16, Math.min(2.06, h / PG));
          s.est.ati[j] = cerca ? { nombre: "agarrado", alto, alcance: 0.5 } : { nombre: "clasificar", mesa: HM / PG, periodo: 2.4 + 0.5 * j };
          const [ax, ay] = s.W2(UA, w.vc + VA);
          s.ati.poner(j, ax, ay, Math.cos(r), Math.sin(r), 1, 0, 0);
        });
        s.ati.listo(); s.polvo.listo();
        s.estado = { recorrer: rec, cerrar: cer, solicitante: { u: pu, v: pv }, alza };
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
