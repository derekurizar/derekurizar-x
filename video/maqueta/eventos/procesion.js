// Evento «procesion» (ficha: procesion.json; reglas: scripts/maqueta_tipos/procesion.py): un cortejo GENÉRICO que avanza
// sobre una `callealfombra` y la deshace bajo sus pies, tramo a tramo. De adelante hacia atrás:
//  · dos filas de figuras con túnica por las orillas de la alfombra (y, si son 6 o más, dos que cierran detrás de las andas);
//  · las ANDAS: dos varas largas sobre el hombro de dos filas de cargadores con túnica, travesaños, la tarima con su
//    faldón y su galón, una peana escalonada con molduras, una IMAGEN EN SILUETA sin rostro (genérica: ningún parecido) y
//    seis lámparas en sus postes; todo se mece de lado a lado con el paso (función de la distancia andada);
//  · con `con_limpieza`, una cuadrilla barre con escobas y otro recoge en cuclillas; los restos van en dos montones que
//    empujan, y detrás la calle queda gris (el empedrado limpio, con sus juntas).
// Público quieto en las dos banquetas (hombres y mujeres, de pie o hablando bajo). De noche se encienden las lámparas de
// las andas (partes con luz y su resplandor); el resto de la luz es la de la pieza (ventanas). Nada de faroles, incienso,
// antorchas, camión ni máquina de limpieza: no están verificados.
// Le dice a la pieza cuánto va deshecho por el canal oficial: ctx.fase(pieza, "deshacer", frente / largo). La geometría
// sale de lo que publica la pieza (MAQ.CALLEALFOMBRA.piezas[id]: L, W, W2; MAQ.CALLEALFOMBRA.traza: el bordillo).
// Tres tramos en su tiempo: ENTRAR (aparece antes de `desde` y llega a la alfombra), PISAR (de `desde` a `hacia`: ≈ 75 %
// de `dur`, o a `velocidad`) y BARRER (la cuadrilla alcanza lo que el cortejo dejó). Seek puro: todo sale de t.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const SP = 0.8, VV = 1.0, HV = 1.44, SEG = 0.5, ALF = 0.1;
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };

  // dónde va el cortejo en t (puro): el frente de las andas, su centro, la cola, la cuadrilla y el vaivén
  const estado = (t, e, s, ctx) => {
    const pre = e.t <= 0.1 ? 0.3 * (s.u1 - s.ini) : 0;
    const anda = Math.max(0, t - e.t) * s.vel + pre;
    let front = s.ini + anda, moving = true;
    if (s.para && front >= s.u1) { front = s.u1; moving = false; }
    const dist = front - s.ini;
    const uc = front - 0.3 - (s.nRow - 1) * SP / 2;
    const tail = front - 0.3 - (s.nRow - 1) * SP - 0.6 - (s.cierran ? 1.6 : 0);
    const cuad = tail - 2.4, ph = TAU * dist / 1.7;
    const kIn = ctx.suave(e.t - (pre ? 1 : 0), e.t + 0.6, t);
    const kOut = s.para ? 1 : 1 - s3((tail - (s.L + 9)) / 6);
    return { front, moving, uc, tail, cuad, ph, kIn, kOut, on: t >= e.t || pre > 0 };
  };

  MAQ.EVENTOS.procesion = {
    orden: 40,
    armar(ctx, lista) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, clamp, metros } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const M = metros(1);
      const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo; la túnica es genérica: un morado apagado de la paleta, sin afirmar el de nadie)
      const cTun = tonos.secundario.clone().lerp(tonos.mal, 0.45).lerp(tonos.linea, 0.25).multiplyScalar(oscuro ? 0.7 : 0.42);
      const cCord = tonos.muro.clone().lerp(tonos.medio, 0.35);
      const cMad = (oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.5) : tonos.linea.clone().lerp(tonos.techo, 0.5)).lerp(lin(COL.tierra_media), 0.35);
      const cMadO = cMad.clone().multiplyScalar(0.65);
      const cTela = tonos.secundario.clone().lerp(tonos.linea, 0.45).multiplyScalar(0.55);
      const cOro = tonos.medio.clone().lerp(tonos.muro, 0.25).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cSil = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.45);
      const cVid = tonos.muro.clone().lerp(lin(COL.luces || COL.luz || COL.costa), 0.5);
      const cLuz = lin(COL.luces || COL.luz || COL.costa);
      const cGris = tonos.pavimento.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.78);
      const cResto = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(0.8);
      const PALR = [tonos.acento, tonos.mal, tonos.secundario, tonos.bien, tonos.medio].map((c) => c.clone().lerp(cResto, 0.45));

      // ---- caras con la luz horneada, en metros locales (x adelante = u, y arriba, z = −v)
      const P = (u, h, v) => [u, h, -v];
      const cara = (acc, Q, col, ref) => {
        const [A, B, , D] = Q, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of Q) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const caja = (acc, u0, u1, v0, v1, h0, h1, col, tapa) => {
        cara(acc, [P(u0, h1, v0), P(u1, h1, v0), P(u1, h1, v1), P(u0, h1, v1)], tapa || col, [0, 1, 0]);
        cara(acc, [P(u0, h0, v0), P(u1, h0, v0), P(u1, h0, v1), P(u0, h0, v1)], col.clone().multiplyScalar(0.55), [0, -1, 0]);
        cara(acc, [P(u1, h0, v0), P(u1, h1, v0), P(u1, h1, v1), P(u1, h0, v1)], col, [1, 0, 0]);
        cara(acc, [P(u0, h0, v0), P(u0, h1, v0), P(u0, h1, v1), P(u0, h0, v1)], col, [-1, 0, 0]);
        cara(acc, [P(u0, h0, v1), P(u1, h0, v1), P(u1, h1, v1), P(u0, h1, v1)], col, [0, 0, -1]);
        cara(acc, [P(u0, h0, v0), P(u1, h0, v0), P(u1, h1, v0), P(u0, h1, v0)], col, [0, 0, 1]);
      };
      // un sólido de revolución (eje vertical en (u, v)): perfil [[r, h], …]
      const torno = (acc, u, v, perfil, seg, col) => {
        for (let j = 0; j < perfil.length - 1; j++) {
          const [r0, h0] = perfil[j], [r1, h1] = perfil[j + 1];
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
            cara(acc, [P(u + r0 * Math.cos(a0), h0, v + r0 * Math.sin(a0)), P(u + r0 * Math.cos(a1), h0, v + r0 * Math.sin(a1)),
              P(u + r1 * Math.cos(a1), h1, v + r1 * Math.sin(a1)), P(u + r1 * Math.cos(a0), h1, v + r1 * Math.sin(a0))], col, [Math.cos(am), 0.2, -Math.sin(am)]);
          }
        }
      };
      const tubo = (acc, A, B, r, seg, col) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (Q, v) => [Q[0] + v[0], Q[1] + v[1], Q[2] + v[2]];
        for (let i = 0; i < seg; i++) { const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg; cara(acc, [S(A, o(t0)), S(A, o(t1)), S(B, o(t1)), S(B, o(t0))], col, o((t0 + t1) / 2)); }
      };
      const gema = (acc, c3, rx, ry, rz, col) => {
        for (let i = 0; i < ico.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) v.push([c3[0] + ico[i + j] * rx, c3[1] + ico[i + j + 1] * ry, c3[2] + ico[i + j + 2] * rz]);
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], n = Math.hypot(nx, ny, nz) || 1;
          const l = sombra(nx / n, Math.abs(ny / n), nz / n), q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      // ---- LAS ANDAS (una malla por evento: su largo depende de los cargadores)
      const andas = (nRow) => {
        const acc = malla.nueva(), La = (nRow - 1) * SP + 1.2, h2 = La / 2, lamps = [];
        for (const sg of [1, -1]) {                                        // las varas (sobre el hombro) con sus puntas
          caja(acc, -h2 - 0.55, h2 + 0.55, sg * VV - 0.06, sg * VV + 0.06, HV, HV + 0.13, cMad, cMad.clone().multiplyScalar(1.1));
          for (const ue of [-h2 - 0.55, h2 + 0.55]) caja(acc, ue - 0.05, ue + 0.05, sg * VV - 0.075, sg * VV + 0.075, HV - 0.015, HV + 0.145, cOro);
        }
        for (let u = -h2 + 0.2; u <= h2 - 0.15; u += 1.2) caja(acc, u - 0.05, u + 0.05, -VV, VV, HV + 0.08, HV + 0.16, cMadO);   // travesaños
        const hT0 = HV + 0.13, hT1 = hT0 + 0.16, wT = VV - 0.04, Z = 0.012;   // Z: dos caras nunca en el mismo plano (z-fighting)
        caja(acc, -h2, h2, -wT, wT, hT0, hT1, cMad, cMad.clone().multiplyScalar(1.08));                                  // la tarima
        caja(acc, -h2 - 0.02, h2 + 0.02, -wT - 0.02, wT + 0.02, hT1 - 0.04, hT1 - Z, cOro);                               // su galón (bajo la tapa: sin caras en el mismo plano, que parpadean)
        // el faldón: cae entre las dos filas de cargadores, con su galón y flecos abajo
        for (const sg of [1, -1]) {
          caja(acc, -h2 + 0.05, h2 - 0.05, sg * (wT - 0.12) - 0.015, sg * (wT - 0.12) + 0.015, 1.0, hT0, cTela);
          caja(acc, -h2 + 0.05, h2 - 0.05, sg * (wT - 0.12) - 0.025, sg * (wT - 0.12) + 0.025, 1.0, 1.06, cOro);
          for (let u = -h2 + 0.2; u < h2 - 0.1; u += 0.5) gema(acc, P(u, 1.07, sg * (wT - 0.12)), 0.05, 0.035, 0.05, cOro);
        }
        for (const sg of [1, -1]) caja(acc, sg * (h2 - 0.07) - 0.015, sg * (h2 - 0.07) + 0.015, -wT + 0.12, wT - 0.12, 1.0, hT0, cTela);
        // molduras talladas a lo largo de la tarima
        for (const sg of [1, -1]) for (let u = -h2 + 0.3; u < h2 - 0.2; u += 0.6) gema(acc, P(u, hT0 + 0.08, sg * (wT + 0.03)), 0.09, 0.06, 0.03, cOro);
        // la peana escalonada, con sus cantos dorados
        const pe = [[Math.min(1.3, h2 - 0.3), 0.72, 0.18], [Math.min(0.95, h2 - 0.5), 0.54, 0.16], [Math.min(0.62, h2 - 0.7), 0.4, 0.16]];
        let h = hT1;
        for (const [lu, lv, dh] of pe) {
          caja(acc, -lu, lu, -lv, lv, h - 2 * Z, h + dh, cMad.clone().multiplyScalar(1.12), cMad.clone().multiplyScalar(1.25));
          caja(acc, -lu - 0.015, lu + 0.015, -lv - 0.015, lv + 0.015, h + dh - 0.03, h + dh - Z, cOro);
          for (const su of [-1, 1]) for (const sv of [-1, 1]) gema(acc, P(su * lu, h + dh * 0.5, sv * lv), 0.06, 0.07, 0.06, cOro);
          h += dh;
        }
        // la IMAGEN en silueta (sin rostro, genérica): manto, hombros, cabeza, brazos al frente
        const hb = h;
        torno(acc, 0, 0, [[0.42, hb], [0.4, hb + 0.25], [0.3, hb + 0.85], [0.22, hb + 1.25], [0.2, hb + 1.42], [0.09, hb + 1.5]], 16, cSil);
        gema(acc, P(0.02, hb + 1.62, 0), 0.115, 0.14, 0.11, cSil);
        tubo(acc, P(0, hb + 1.36, 0.19), P(0.28, hb + 1.0, 0.12), 0.07, 8, cSil);
        tubo(acc, P(0, hb + 1.36, -0.19), P(0.3, hb + 1.05, -0.08), 0.07, 8, cSil);
        gema(acc, P(0.3, hb + 1.02, 0.02), 0.08, 0.06, 0.14, cSil);
        // las seis lámparas: poste, farol de vidrio (emite de noche) y su remate
        const pL = [[h2 - 0.3, wT - 0.15], [h2 - 0.3, -wT + 0.15], [-h2 + 0.3, wT - 0.15], [-h2 + 0.3, -wT + 0.15], [0, wT - 0.12], [0, -wT + 0.12]];
        for (const [u, v] of pL) {
          tubo(acc, P(u, hT1, v), P(u, hT1 + 0.75, v), 0.025, 10, cOro);
          torno(acc, u, v, [[0.06, hT1 - Z], [0.09, hT1 + 0.04], [0.04, hT1 + 0.12]], 12, cOro);
          caja(acc, u - 0.11, u + 0.11, v - 0.11, v + 0.11, hT1 + 0.73, hT1 + 0.77, cOro);
          const q = acc.pos.length / 3;
          caja(acc, u - 0.08, u + 0.08, v - 0.08, v + 0.08, hT1 + 0.77 - Z, hT1 + 1.0, noche ? cLuz : cVid);
          malla.marcarLuz(acc, q, 1);
          torno(acc, u, v, [[0.12, hT1 + 1.0], [0.02, hT1 + 1.12]], 12, cOro);
          lamps.push(P(u, hT1 + 0.885, v));
        }
        const mat = malla.material({ luz: true });
        const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; scene.add(m);
        malla.encender(mat, noche ? 1 : 0);
        return { m, mat, lamps, La };
      };

      // ---- los restos que empuja la cuadrilla: un montón de aserrín revuelto
      const montonGeo = (() => {
        const acc = malla.nueva();
        gema(acc, [0, 0.06, 0], 0.4, 0.09, 0.28, cResto);
        for (let i = 0; i < 9; i++) gema(acc, [(hash(i, 3) - 0.5) * 0.55, 0.08 + 0.03 * hash(i, 4), (hash(i, 5) - 0.5) * 0.35], 0.07 + 0.05 * hash(i, 6), 0.035, 0.06, PALR[i % PALR.length]);
        return malla.geometria(acc);
      })();

      // ---- la túnica (adjunto del cuerpo): falda larga cónica, el cordón a la cintura
      const tunica = [{ geo: new THREE.CylinderGeometry(0.19, 0.31, 0.92, 14, 1, true).translate(0, 0.55, 0), color: cTun.clone(), grupo: "cuerpo" },
        { geo: new THREE.CylinderGeometry(0.31, 0.31, 0.02, 14).translate(0, 0.1, 0), color: cTun.clone().multiplyScalar(0.8), grupo: "cuerpo" },
        { geo: new THREE.CylinderGeometry(0.2, 0.2, 0.045, 14).translate(0, 1.0, 0), color: cCord.clone(), grupo: "torso" }];

      const est = lista.map((e, ne) => {
        const A = MAQ.CALLEALFOMBRA && MAQ.CALLEALFOMBRA.piezas[e.pieza];
        if (!A) return null;
        const pz = (ctx.M.piezas || []).find((q) => q.id === e.pieza) || {};
        const T = MAQ.CALLEALFOMBRA.traza(pz.fondo, A.L, A.W), vB = T.Wc / 2;
        const sem = (e.semilla | 0) * 7919 + ne * 104729, hz = (i, k) => hash(i + sem, k);
        const o0 = A.W2(0, 0), o1 = A.W2(1, 0), dl = Math.hypot(o1[0] - o0[0], o1[1] - o0[1]) || 1;
        const dir = [(o1[0] - o0[0]) / dl, (o1[1] - o0[1]) / dl];
        const NC = clamp(e.cargadores | 0, 8, 40), nRow = Math.ceil(NC / 2), NAc = clamp(e.acompanantes | 0, 0, 30);
        const cierran = NAc >= 6, NAd = cierran ? NAc - 2 : NAc;
        const AN = andas(nRow);
        const ini = e.u0 - 0.6, para = e.u1 < A.L - 0.5;
        const vel = e.velocidad > 0 ? e.velocidad : Math.max(0.12, (e.u1 - ini) / Math.max(0.5, 0.75 * e.dur));
        const W = A.W;
        // el público en las dos banquetas
        const NPu = clamp(e.publico | 0, 0, 80), pub = [];
        const pu0 = Math.max(-12, e.u0 - 10), pu1 = Math.min(A.L + 10, e.u1 + 6);
        for (let i = 0; i < NPu; i++) {
          const sg = i % 2 ? 1 : -1, u = pu0 + (pu1 - pu0) * ((i >> 1) + 0.2 + 0.6 * hz(i, 11)) / Math.ceil(NPu / 2);
          pub.push({ u, v: sg * (vB + 0.35 + 0.75 * hz(i, 12)), sg, muj: hz(i, 13) < clamp(+e.mujeres || 0, 0, 1), pose: hz(i, 14) < 0.22 ? "hablar" : "de_pie",
            te: e.t + 0.9 * hz(i, 15), giro: (hz(i, 16) - 0.5) * 0.9 });
        }
        const pubH = pub.filter((q) => !q.muj), pubM = pub.filter((q) => q.muj);
        const semF = (k) => ((e.semilla | 0) * 13 + ne * 7 + k) % 997;
        const fl = (tipo, n, op) => n ? ctx.flota(tipo, n, Object.assign({ tamano: 1, orden: 6 }, op)) : null;
        const fC = fl("persona", NC, { semilla: semF(1), pose: (i) => S.poseC, color: () => cTun.clone(), adjuntos: tunica });
        const fA = fl("persona", NAc, { semilla: semF(2), pose: (i) => S.poseC, color: () => cTun.clone(), adjuntos: tunica });
        const fH = fl("persona", pubH.length, { semilla: semF(3), pose: (i) => pubH[i].pose });
        const fM = fl("mujer", pubM.length, { semilla: semF(4), pose: (i) => pubM[i].pose });
        const NL = e.con_limpieza ? 5 : 0;
        const fL = fl("persona", NL, { semilla: semF(5), pose: (i) => (i === 4 ? { nombre: "cuclillas", alto: 0.12 } : S.poseL) });
        // la calle barrida: franjas de 0.5 m a lo largo de la alfombra (el gris del empedrado limpio y unas briznas)
        let gris = null;
        if (NL) {
          const acc = malla.nueva(), idxDe = [0], uC = A.uC;
          const E3 = (u, v, h) => { const [x, y] = A.W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
          for (let u = 0; u < A.L - 1e-6; u += SEG) {
            const u1 = Math.min(A.L, u + SEG), i = Math.round(u / SEG), wa = W / 2 + 0.3 + 0.12 * hz(i, 20), wb = W / 2 + 0.3 + 0.12 * hz(i + 1, 20);
            const q = acc.pos.length / 3;
            for (const Q of [E3(u, -wa, 0.115), E3(u1, -wb, 0.115), E3(u1, wb, 0.115), E3(u, wa, 0.115)]) { acc.pos.push(...Q); acc.col.push(cGris.r, cGris.g, cGris.b); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            if (Math.abs(u - uC) < 70) for (let k = 0; k < 2; k++) {        // lo que la escoba dejó: briznas de color
              const pu = u + SEG * hz(i * 3 + k, 21), pv = (hz(i * 3 + k, 22) - 0.5) * (W + 0.4), c = PALR[Math.floor(hz(i * 3 + k, 23) * PALR.length)];
              const r = 0.025 + 0.03 * hz(i * 3 + k, 24), qq = acc.pos.length / 3;
              for (const Q of [E3(pu - r, pv - r, 0.118), E3(pu + r, pv - r, 0.118), E3(pu + r, pv + r, 0.118), E3(pu - r, pv + r, 0.118)]) { acc.pos.push(...Q); acc.col.push(c.r, c.g, c.b); }
              acc.idx.push(qq, qq + 1, qq + 2, qq, qq + 2, qq + 3);
            }
            idxDe.push(acc.idx.length);
          }
          const mat = malla.material({ textura: 0.9, juntas: 0.32, desfase: 8 });
          const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m);
          gris = { m, idxDe };
        }
        const mont = NL ? [0, 1].map(() => { const m = new THREE.Mesh(montonGeo, malla.material({})); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m); return m; }) : [];
        // el resplandor de las lámparas de noche
        let glow = null;
        if (noche) {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(AN.lamps.length * 3), 3));
          g.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(AN.lamps.length), 1));
          const pm = new THREE.ShaderMaterial({ uniforms: { cA: { value: cLuz.clone() }, uTam: { value: 0.9 }, uPx: { value: 1 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "attribute float aK; uniform float uTam, uPx; varying float vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK > 0.0 ? clamp(uTam * uPx / max(1e-3, -mv.z) * 3.0, 4.0, 48.0) : 0.0; }",
            fragmentShader: SRGB + "uniform vec3 cA; varying float vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = (0.55 * exp(-r * r * 6.0) + exp(-r * r * 40.0)) * vK; gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const pts = new THREE.Points(g, pm); pts.frustumCulled = false; pts.renderOrder = 9; scene.add(pts);
          glow = { pts, pm };
        }
        const S = { e, A, W, vB, dir, NC, nRow, NAc, NAd, cierran, AN, ini, para, vel, L: A.L, u1: e.u1, pub, pubH, pubM, fC, fA, fH, fM, fL, NL, gris, mont, glow, hz,
          poseC: "caminar", poseL: "rastrillar" };
        return S;
      }).filter(Boolean);
      return { est, v3: new THREE.Vector3(), Y: new THREE.Vector3(0, 1, 0) };
    },

    aplicar(t, e, ctx, st) {
      if (!st) return;
      const s = st.est.find((q) => q.e === e); if (!s) return;
      const z = estado(t, e, s, ctx);
      if (!z.on || z.front <= 0) return;
      ctx.fase(e.pieza, "deshacer", ctx.clamp(Math.min(z.front, s.u1) / s.L, 0, 1));
    },

    en(t, st, ctx) {
      if (!st) return;
      const { clamp, suelo } = ctx, M = ctx.metros(1);
      for (const s of st.est) {
        const e = s.e, z = estado(t, e, s, ctx), W = s.W, A = s.A;
        const k = z.on ? z.kIn * z.kOut : 0;
        const sway = Math.sin(z.ph), ls = z.moving ? 0.08 * sway : 0.08 * sway * 0.4;
        const vW = z.moving ? s.vel : 0;
        s.poseC = z.moving ? "caminar" : "de_pie";
        s.poseL = "rastrillar";
        const lev = (u, v) => (u > -0.2 && u < s.L + 0.2 && Math.abs(v) < W / 2 + 0.2 ? ALF : 0);
        const pon = (f, i, u, v, du, dv, kk, vel) => {
          const [x, y] = A.W2(u, v), dx = s.dir[0] * du - s.dir[1] * dv, dy = s.dir[1] * du + s.dir[0] * dv, l = Math.hypot(dx, dy) || 1;
          f.poner(i, x, y, dx / l, dy / l, kk, 0, vel, { lev: lev(u, v) });
        };
        // ---- los cargadores: dos filas bajo las varas, con el vaivén de las andas
        if (s.fC) {
          for (let i = 0; i < s.NC; i++) {
            const sg = i % 2 ? 1 : -1, r = i >> 1;
            pon(s.fC, i, z.front - 0.3 - r * SP, sg * (VV + 0.22) + ls, 1, 0, k, vW);
          }
          s.fC.listo();
        }
        // ---- las figuras con túnica: delante por las orillas y dos que cierran detrás
        if (s.fA) {
          for (let i = 0; i < s.NAc; i++) {
            if (i < s.NAd) { const sg = i % 2 ? 1 : -1, j = i >> 1; pon(s.fA, i, z.front + 1.5 + 1.3 * j, sg * (W / 2 + 0.55), 1, 0, k, vW); }
            else { const sg = i % 2 ? 1 : -1; pon(s.fA, i, z.front - 0.3 - (s.nRow - 1) * SP - 1.5, sg * 0.6, 1, 0, k, vW); }
          }
          s.fA.listo();
        }
        // ---- las andas
        const AN = s.AN;
        if (k > 0) {
          const [x, y] = A.W2(z.uc, ls), hb = suelo(x, y) + (ALF + 0.025 * (1 - Math.cos(2 * z.ph)) * (z.moving ? 1 : 0.3)) * M;
          AN.m.visible = true;
          AN.m.position.set(x, hb, -y);
          AN.m.rotation.set(0, 0, 0);
          AN.m.rotateY(Math.atan2(s.dir[1], s.dir[0]));
          AN.m.rotateX(0.03 * sway * (z.moving ? 1 : 0.4));
          AN.m.scale.setScalar(M * k);
        } else AN.m.visible = false;
        // ---- la cuadrilla: cuatro escobas a lo ancho y uno que recoge en cuclillas; los montones que empujan
        let barrido = -1;
        if (s.fL) {
          const kL = z.cuad > -6 ? k : 0;
          for (let i = 0; i < 5; i++) {
            if (i < 4) pon(s.fL, i, z.cuad - 0.6 * (i % 2), (i - 1.5) * (W / 4.2), 1, (i - 1.5) * 0.15, kL, z.moving ? s.vel : 0.3);
            else pon(s.fL, i, z.cuad - 1.5, (W / 2 + 0.25), 0.3, -1, kL, 0);
          }
          s.fL.listo();
          barrido = kL > 0 ? clamp(Math.min(z.cuad - 0.8, s.u1), 0, s.L) : -1;
          const ini0 = Math.max(0, estado(e.t, e, s, ctx).cuad - 0.8);
          if (s.gris) {
            const i0 = Math.floor(ini0 / SEG), i1 = Math.floor(Math.max(0, barrido) / SEG), D = s.gris.idxDe;
            if (barrido > ini0 && i1 > i0) {
              s.gris.m.visible = true;
              s.gris.m.geometry.setDrawRange(D[Math.min(i0, D.length - 1)], D[Math.min(i1, D.length - 1)] - D[Math.min(i0, D.length - 1)]);
            } else s.gris.m.visible = false;
          }
          s.mont.forEach((m, j) => {
            const u = z.cuad + 0.45, v = (j ? 1 : -1) * (W / 4.2) * 0.9;
            if (kL <= 0 || u < 0) { m.visible = false; return; }
            const [x, y] = A.W2(u, v), r = Math.atan2(s.dir[1], s.dir[0]);
            m.visible = true; m.position.set(x, suelo(x, y) + lev(u, v) * M, -y); m.rotation.set(0, r + 0.4 * (j - 0.5), 0);
            m.scale.setScalar(M * (0.8 + 0.25 * j));
          });
        }
        // ---- el público: quieto en las banquetas, mirando la calle
        const pubPon = (f, arr) => {
          if (!f) return;
          arr.forEach((q, i) => {
            const kk = z.on ? ctx.suave(q.te, q.te + 0.5, t) * (z.kOut > 0 ? 1 : 0) : 0;
            const [x, y] = A.W2(q.u, q.v), du = Math.sin(q.giro), dv = -q.sg * Math.cos(q.giro);
            const dx = s.dir[0] * du - s.dir[1] * dv, dy = s.dir[1] * du + s.dir[0] * dv, l = Math.hypot(dx, dy) || 1;
            f.poner(i, x, y, dx / l, dy / l, kk, 0, 0, { lev: 0.165 });
          });
          f.listo();
        };
        pubPon(s.fH, s.pubH); pubPon(s.fM, s.pubM);
        // ---- de noche: el resplandor de cada lámpara (sigue a las andas)
        if (s.glow) {
          const G = s.glow.pts.geometry.attributes;
          AN.m.updateMatrixWorld(true);
          AN.lamps.forEach((p, j) => {
            st.v3.set(p[0], p[1], p[2]).applyMatrix4(AN.m.matrixWorld);
            G.position.setXYZ(j, st.v3.x, st.v3.y, st.v3.z);
            G.aK.setX(j, k > 0 ? 0.85 + 0.15 * Math.sin(t * 7.3 + j * 1.9) : 0);
          });
          G.position.needsUpdate = true; G.aK.needsUpdate = true;
          s.glow.pm.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
