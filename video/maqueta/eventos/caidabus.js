// Evento «caidabus» (ficha: caidabus.json; reglas: scripts/maqueta_tipos/caidabus.py): sobre una barrancopuente con su
// calzada, un bus de pasajeros baja por la calzada, se va de lado, roza a 0–3 vehículos del lado de la ciudad, atraviesa
// la baranda metálica del lado del barranco y cae rodando por la ladera de relleno hasta el río, donde queda boca abajo (o
// de lado), medio sumergido, deformado y partido en dos. El puente queda aparte, río arriba: cae junto a él, no desde él.
// - EL MARCO: el de la pieza (MAQ.BARRANCO.piezas[id]: su geo G, W2 y M); u a lo largo del puente, v río abajo, metros de
//   la pieza. La calzada va de u = UE(v) a UE(v) + UCW (la baranda en UE + 0.35). La MISMA cuenta que caidabus.py.
// - EL TIEMPO: T = (t − e.t) · vel, segundos nominales: calzada (0–4, claves KR), caída rodando (4–7.6), asiento (7.6–8.6).
// - EL BUS: las partes del objeto `buspasajeros` (si está cargado; si no, unas cajas), partidas en dos mitades en x = 0, con
//   la luz horneada por cuadro (ctx.sombra) tras su deformación: techo hundido, trompa arrugada, mitad delantera torcida.
// Seek puro: todo sale de T; el azar es ctx.hash. Sin colores escritos. Nada de texto en el 3D.
(function (MAQ) {
  const KR = [[0.0, 14.0, 0.72, 0.0], [1.2, 24.0, 0.70, 0.0], [2.0, 32.0, 0.62, 6.0], [2.7, 39.0, 0.46, 18.0],
    [3.4, 46.0, 0.24, 30.0], [4.0, 52.0, 0.04, 36.0]];
  const T_CRUZA = 4.0, T_RIO = 7.6, T_FIN = 8.6, V_RIO = 59.0, UCW = 9, ZF = 2;
  const LB = 11.6, AB = 2.5, HB = 3.4, D2R = Math.PI / 180, TH_F = Math.PI / 2 + 0.12;
  const TH_GOLPE = [2.0, 2.75, 3.35], A_GOLPE = [3.0, -3.4, -4.6], SP_CARRO = 3.5;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const cr = (p0, p1, p2, p3, s) => 0.5 * (2 * p1 + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (-p0 + 3 * p1 - 3 * p2 + p3) * s * s * s);
  function calle(T) {
    T = Math.min(T_CRUZA, Math.max(0, T));
    let i = 0; while (i < KR.length - 2 && T > KR[i + 1][0]) i++;
    const a = KR[Math.max(0, i - 1)], b = KR[i], c = KR[i + 1], d = KR[Math.min(KR.length - 1, i + 2)];
    const s = (T - b[0]) / Math.max(1e-6, c[0] - b[0]);
    return [1, 2, 3].map((j) => cr(a[j], b[j], c[j], d[j], s));
  }
  const sFall = (T) => Math.min(1, Math.max(0, (T - T_CRUZA) / (T_RIO - T_CRUZA)));
  function uv(G, T) {
    if (T <= T_CRUZA) { const [v, f] = calle(T); return [G.UE(v) + f * UCW, v]; }
    const s = sFall(T), p = Math.pow(s, 1.5), v0 = KR[KR.length - 1][1];
    const u0 = G.UE(v0) + KR[KR.length - 1][2] * UCW, u1 = G.UR(V_RIO);
    return [u0 + (u1 - u0) * p, v0 + (V_RIO - v0) * (1 - (1 - s) * (1 - s))];
  }
  const nivelAgua = (G, v) => (ZF - 1.05) * G.fade(G.UR(v), v);
  // la pose del bus en T: centro (u, v, h en metros de la pieza), rumbo th en el marco, cabeceo, giro phi (+ = hacia el río)
  function pose(G, T, e) {
    const PHI = e.queda === "de_lado" ? 4.5 * Math.PI : 5 * Math.PI;
    const calzada = (Tq) => {
      const [v, f, giro] = calle(Tq), u = G.UE(v) + f * UCW;
      const [ua, va] = uv(G, Math.max(0, Tq - 0.05)), [ub, vb] = uv(G, Math.min(T_CRUZA, Tq + 0.05));
      const th = Math.atan2(vb - va, ub - ua) + giro * D2R;
      const pitch = Math.atan(G.zc(v + 0.5) - G.zc(v - 0.5)) * Math.sin(th);
      return { u, v, h: G.zc(v) + 0.06 + HB / 2, th, pitch, phi: -0.06 * liso(1.8, 3.4, Tq), crush: 0, kink: 0, luces: 1 };
    };
    if (T <= T_CRUZA) return calzada(T);
    const c4 = calzada(T_CRUZA);
    const apoyo = (ph) => Math.abs(Math.cos(ph)) * HB / 2 + Math.abs(Math.sin(ph)) * AB / 2;
    if (T <= T_RIO) {
      const s = sFall(T), p = Math.pow(s, 1.5), [u, v] = uv(G, T);
      const phi = c4.phi + (PHI - c4.phi) * Math.pow(s, 1.25);
      const hg = Math.max(G.alto(u, v), nivelAgua(G, v)), rebote = 2.4 * Math.abs(Math.sin(3 * Math.PI * p)) * Math.pow(1 - p, 1.2);
      return { u, v, h: hg + apoyo(phi) + rebote, th: c4.th + (TH_F - c4.th) * liso(0, 0.3, s), pitch: c4.pitch * (1 - liso(0, 0.15, s)),
        phi, crush: 0.55 * liso(0.1, 1, s), kink: 0, luces: 1 };
    }
    const dt = T - T_RIO, w = liso(T_RIO, T_FIN, T), u = G.UR(V_RIO), v = V_RIO, hw = nivelAgua(G, v);
    const D = e.queda === "de_lado" ? AB : HB, h0 = hw + apoyo(PHI), h1 = hw + (0.5 - e.sumergido) * D;
    return { u, v, h: h0 + (h1 - h0) * w + 0.04 * Math.sin(2.1 * T) * w, th: TH_F + 0.1 * w, pitch: 0,
      phi: PHI + 0.18 * Math.sin(8 * dt) * Math.exp(-3 * dt), crush: 0.55 + 0.45 * liso(T_RIO, T_RIO + 0.4, T),
      kink: liso(T_RIO, T_RIO + 0.5, T), luces: dt < 1.2 ? (Math.floor(T * 9) % 3 === 0 ? 0 : 1) : 0 };
  }

  function lote(ctx, cap, mat, orden) {
    const { THREE } = ctx, g = new THREE.BufferGeometry(), pos = new Float32Array(cap * 9), col = new Float32Array(cap * 9);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; ctx.scene.add(m);
    return { m, pos, col, n: 0, cap };
  }
  function tri3(ctx, L, p, c, luz, piso) {         // un triángulo (9 números, coordenadas de three) con su luz horneada (piso: la luz mínima)
    if (L.n >= L.cap) return;
    const e1x = p[3] - p[0], e1y = p[4] - p[1], e1z = p[5] - p[2], e2x = p[6] - p[0], e2y = p[7] - p[1], e2z = p[8] - p[2];
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x, nn = Math.hypot(nx, ny, nz) || 1;
    const l = luz ? 1 : Math.max(piso || 0, ctx.sombra(nx / nn, ny / nn, nz / nn)), q = L.n * 9;
    for (let z = 0; z < 9; z++) L.pos[q + z] = p[z];
    for (let z = 0; z < 3; z++) { L.col[q + z * 3] = c.r * l; L.col[q + z * 3 + 1] = c.g * l; L.col[q + z * 3 + 2] = c.b * l; }
    L.n++;
  }
  const _p = new Array(9);
  function pegarM(ctx, L, V, m, c) {
    for (let o = 0; o + 8 < V.length && L.n < L.cap; o += 9) {
      for (let z = 0; z < 3; z++) { const a = V[o + z * 3], b = V[o + z * 3 + 1], cc = V[o + z * 3 + 2];
        _p[z * 3] = m[0] * a + m[4] * b + m[8] * cc + m[12]; _p[z * 3 + 1] = m[1] * a + m[5] * b + m[9] * cc + m[13]; _p[z * 3 + 2] = m[2] * a + m[6] * b + m[10] * cc + m[14]; }
      tri3(ctx, L, _p, c, c.luz);
    }
  }
  function cerrar(L) {
    const g = L.m.geometry; g.setDrawRange(0, L.n * 3);
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; L.m.visible = L.n > 0;
  }

  function preparar(ctx, e, ie) {
    const { THREE, malla, tonos, lin, COL, ES, hash, scene } = ctx;
    const B = (MAQ.BARRANCO && MAQ.BARRANCO.piezas || {})[e.pieza];
    if (!B) return null;
    const G = B.G, M = B.M, noche = !!ES.noche, oscuro = ES.modo === 1;
    const hz = (i, k) => hash(i + 7919 * (ie + 1) + (e.semilla | 0) * 131, k);
    const rum = Math.atan2(B.uy, B.ux);
    const E = (u, v, h) => { const [x, y] = B.W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
    // colores
    const cBus = tonos.acento.clone();
    const cLodo = lin(COL.tierra_media).lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 0.9 : 0.7);
    const cTierraF = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.5).multiplyScalar(0.62);
    const cAcero = tonos.muro.clone().lerp(tonos.asfalto, 0.35), cAcero2 = cAcero.clone().multiplyScalar(0.75);
    const cGoma = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.55 : 0.32);
    const cVidrio = tonos.linea.clone().lerp(tonos.secundario, 0.3).lerp(tonos.muro, 0.35);
    const cChispa = lin(COL.luces).lerp(tonos.mal, 0.25); cChispa.luz = true;
    const cAsiento = tonos.linea.clone().lerp(tonos.techo, 0.3);
    const cPolvo = lin(COL.tierra_alta).lerp(tonos.arena, 0.5).multiplyScalar(noche ? 0.32 : 1.0);
    const cEspuma = tonos.agua.clone().lerp(tonos.muro, 0.62).multiplyScalar(noche ? 0.45 : 1.05);
    const tri = (geo) => Array.from(geo.toNonIndexed().attributes.position.array);
    const T3 = { caja: tri(new THREE.BoxGeometry(1, 1, 1)), roca: tri(new THREE.IcosahedronGeometry(1, 0)),
      rueda: tri(new THREE.CylinderGeometry(1, 1, 1, 16).rotateX(Math.PI / 2)) };
    const mtx = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    const X1 = new THREE.Vector3(1, 0, 0), dv = new THREE.Vector3();
    const barra = (L, A, Bp, g, c) => {               // una caja de A a B (coordenadas de three), de grosor g
      dv.set(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]); const len = dv.length(); if (len < 1e-6) return;
      q4.setFromUnitVectors(X1, dv.multiplyScalar(1 / len)); v3.set((A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2, (A[2] + Bp[2]) / 2); s3.set(len, g, g);
      pegarM(ctx, L, T3.caja, mtx.compose(v3, q4, s3).elements, c);
    };
    const Yv = new THREE.Vector3(0, 1, 0), lat = new THREE.Vector3(), up = new THREE.Vector3(), mb = new THREE.Matrix4();
    const franja = (L, A, Bp, gy, gz, c) => {          // una lámina de A a B, plana sobre la ladera (alto gy, ancho gz)
      dv.set(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]); const len = dv.length(); if (len < 1e-6) return;
      dv.multiplyScalar(1 / len); lat.crossVectors(dv, Yv).normalize(); up.crossVectors(lat, dv);
      mb.makeBasis(dv, up, lat); q4.setFromRotationMatrix(mb); v3.set((A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2, (A[2] + Bp[2]) / 2); s3.set(len * 1.25, gy, gz);
      pegarM(ctx, L, T3.caja, mtx.compose(v3, q4, s3).elements, c);
    };
    const pieza = (L, tpl, P3, rot, sc, c) => { eu.set(rot[0], rot[1], rot[2]); q4.setFromEuler(eu); v3.set(P3[0], P3[1], P3[2]); s3.set(sc[0], sc[1], sc[2]); pegarM(ctx, L, T3[tpl], mtx.compose(v3, q4, s3).elements, c); };

    // ---- la plantilla del bus: triángulos en metros (x adelante, y arriba, z a su derecha), partidos en x = 0
    let partes = null;
    const O = MAQ.OBJETOS && MAQ.OBJETOS.buspasajeros;
    if (O && O.partes) { try { partes = O.partes(ctx); } catch (err) { partes = null; } }
    if (!partes) {
      const bx = (l, h, w, x, y, z) => new THREE.BoxGeometry(l, h, w).translate(x, y + h / 2, z);
      partes = [{ geo: bx(LB, 2.2, AB, 0, 0.6, 0), color: cBus, tinte: false }, { geo: bx(LB - 0.6, 0.8, AB + 0.02, -0.2, 1.7, 0), color: cVidrio },
        { geo: bx(LB, 0.15, AB, 0, 2.9, 0), color: cBus }];
      for (const x of [3.55, -2.75]) for (const z of [-1.1, 1.1]) partes.push({ geo: new THREE.CylinderGeometry(0.52, 0.52, 0.3, 14).rotateX(Math.PI / 2).translate(x, 0.52, z), color: cGoma });
    }
    const TV = [], TC = [], TL = [], TF = [];
    for (const p of partes) {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo, A = g.attributes.position.array;
      let mn = 1e9, mx = -1e9; for (let i = 0; i < A.length; i += 3) { mn = Math.min(mn, A[i]); mx = Math.max(mx, A[i]); }
      const parte = mn < -0.1 && mx > 0.1, lados = parte ? [-1, 1] : [(mn + mx) / 2 >= 0 ? 1 : -1];
      const c = (p.tinte ? cBus.clone().multiplyScalar(0.92 + 0.12 * hz(TV.length, 1)) : p.color.clone());
      const luz = noche && (p.luz || 0) >= 0.5;
      for (const ld of lados) for (let i = 0; i + 8 < A.length; i += 9) {
        for (let z = 0; z < 3; z++) { let x = A[i + z * 3]; if (parte) x = ld < 0 ? Math.min(x, -0.03) : Math.max(x, 0.03); TV.push(x, A[i + z * 3 + 1], A[i + z * 3 + 2]); }
        TC.push(c); TL.push(luz ? 1 : 0); TF.push(ld > 0 ? 1 : 0);
      }
    }
    const NT = TC.length;
    // hierros retorcidos entre las dos mitades (cuando se parte)
    const hierros = [];
    for (let j = 0; j < 10; j++) {
      const a = 2 * Math.PI * hz(j, 60), y = 1.75 + 1.35 * Math.sin(a), z = Math.max(-1.2, Math.min(1.2, 1.6 * Math.cos(a)));
      hierros.push({ y, z, dy: (hz(j, 61) - 0.5) * 0.7, dz: (hz(j, 62) - 0.5) * 0.7, g: 0.05 + 0.04 * hz(j, 63) });
    }

    // ---- lotes
    const matS = malla.material({}), matV = malla.material({ desfase: 3 });
    if (noche) matV.uniforms.uBrillo.value = 1.7;
    const bus = lote(ctx, NT + 200, matS, 4), busLuz = lote(ctx, Math.max(64, NT), matV, 5);
    const restos = lote(ctx, 9000, matS, 3), chispas = lote(ctx, 1200, matV, 6), rota = lote(ctx, 3000, matS, 3);

    // ---- la baranda rota (fija; se ve desde que el bus la cruza): rieles doblados hacia el barranco y postes vencidos
    const vB = KR[KR.length - 1][1];
    if (e.baranda) {
      for (const y of [0.5, 0.95]) for (const lado of [-1, 1]) {
        let prev = null;
        for (let k = 0; k <= 12; k++) {
          const v = vB + lado * (1.0 + 4.5 * k / 12), b = Math.exp(-Math.pow((v - vB) / 2.6, 2));
          const u = G.UE(v) + 0.35 - 2.4 * b, h = G.zc(v) + y + 0.07 - 1.1 * b * (0.6 + 0.4 * y) - (1 - k / 12) * 0.25 * lado * lado;
          const P = E(u, v, h);
          if (prev) barra(rota, prev, P, 0.14 * M, k < 3 ? cAcero2 : cAcero);
          prev = P;
        }
      }
      for (const v of [vB - 4, vB - 2, vB + 2, vB + 4]) {
        const b = Math.exp(-Math.pow((v - vB) / 2.6, 2)), u0 = G.UE(v) + 0.35, z0 = G.zc(v);
        barra(rota, E(u0, v, z0), E(u0 - 1.2 * b - 0.1, v + 0.2 * Math.sign(v - vB), z0 + 1.1 - 0.5 * b), 0.12 * M, cAcero2);
      }
    }
    cerrar(rota);

    // ---- marcas de llanta en el asfalto (de T = 1.9 al cruce), las llantas traseras
    const marcas = [];
    for (let T = 1.9; T <= T_CRUZA; T += 0.05) {
      const P = pose(G, T, e), ca = Math.cos(P.th), sa = Math.sin(P.th);
      for (const z of [-1.1, 1.1]) {
        const uu = P.u + (-2.75) * ca + z * sa, vv = P.v + (-2.75) * sa - z * ca;
        marcas.push({ T, z, P: E(uu, vv, G.zc(vv) + 0.09), th: P.th });
      }
    }
    // ---- los golpes: dónde está cada vehículo cuando el bus lo roza
    const golpes = [];
    for (let k = 0; k < Math.min(3, e.golpea | 0); k++) {
      const P = pose(G, TH_GOLPE[k], e), ca = Math.cos(P.th), sa = Math.sin(P.th), a = A_GOLPE[k], lat = 1.85;
      let u = P.u + a * ca + lat * sa, v = P.v + a * sa - lat * ca;
      u = Math.min(u, G.UE(v) + 0.88 * UCW);
      const f = (u - G.UE(v)) / UCW;
      const cu = P.u + a * ca + 1.25 * sa, cv = P.v + a * sa - 1.25 * ca;
      golpes.push({ T: TH_GOLPE[k], u, v, f, giro: k === 0 ? -1 : 1, contacto: E(cu, cv, G.zc(cv) + 0.9) });
    }
    const fl = golpes.length ? ctx.flota("carro", golpes.length, { tamano: B.tamano, luces: true, orden: 3 }) : null;
    // chispas y vidrios en cada golpe
    const chis = [], vidrios = [];
    golpes.forEach((g, k) => {
      for (let i = 0; i < 14; i++) chis.push({ T0: g.T + 0.03 * hz(k * 50 + i, 1), P: g.contacto, vx: (hz(k * 50 + i, 2) - 0.5) * 7, vy: 2 + 3 * hz(k * 50 + i, 3), vz: (hz(k * 50 + i, 4) - 0.5) * 7 });
      for (let i = 0; i < 9; i++) {
        const ang = hz(k * 70 + i, 5) * 6.283, r = 0.6 + 2.2 * hz(k * 70 + i, 6), vv = g.v + r * Math.sin(ang), uu = Math.max(G.UE(vv) + 0.7, Math.min(G.UE(vv) + UCW - 0.7, g.u - 1 + r * Math.cos(ang)));
        vidrios.push({ T0: g.T, from: g.contacto, to: E(uu, vv, G.zc(vv) + 0.1), sc: [0.25 + 0.3 * hz(k * 70 + i, 7), 0.03, 0.2 + 0.2 * hz(k * 70 + i, 8)], rot: [0, hz(k * 70 + i, 9) * 6.3, 0], c: i % 3 ? cVidrio : cBus.clone().multiplyScalar(0.8) });
      }
    });
    // ---- lo que el bus va dejando en la ladera: vidrios, láminas, un asiento, surcos de tierra y una llanta que sigue rodando
    const restosL = [];
    for (let i = 0; i < 36; i++) {
      const p = 0.04 + 0.9 * hz(i, 20), s = Math.pow(p, 2 / 3), T0 = T_CRUZA + (T_RIO - T_CRUZA) * s;
      const [u0, v0] = uv(G, T0), uu = u0 + (hz(i, 21) - 0.5) * 3, vv = v0 + (hz(i, 22) - 0.5) * 9;
      const tipo = hz(i, 23), sc = tipo < 0.5 ? [0.3 + 0.4 * hz(i, 24), 0.04, 0.25 + 0.3 * hz(i, 25)] : tipo < 0.85 ? [0.8 + 0.9 * hz(i, 24), 0.05, 0.5 + 0.5 * hz(i, 25)] : [0.5, 0.45, 0.55];
      const c = tipo < 0.5 ? cVidrio : tipo < 0.85 ? cBus.clone().lerp(cAcero, 0.4).multiplyScalar(0.85) : cAsiento;
      restosL.push({ T0, to: E(uu, vv, Math.max(G.alto(uu, vv), nivelAgua(G, vv)) + sc[1] / 2 + 0.02), sc, rot: [(hz(i, 26) - 0.5) * 0.6, hz(i, 27) * 6.3, (hz(i, 28) - 0.5) * 0.6], c });
    }
    const surcos = [];
    for (let i = 0; i < 26; i++) {
      const s = 0.03 + 0.94 * i / 25, T0 = T_CRUZA + (T_RIO - T_CRUZA) * s, [u, v] = uv(G, T0);
      const pp = Math.pow(s, 1.5), golpe = Math.exp(-Math.pow((pp * 3 - Math.round(pp * 3)) * 4, 2));
      const [ua, va] = uv(G, T0 - 0.12), [ub, vb] = uv(G, T0 + 0.12);
      surcos.push({ T0, A: E(ua, va, G.alto(ua, va) + 0.05), B: E(ub, vb, G.alto(ub, vb) + 0.05), w: (1.4 + 1.6 * golpe) * (0.8 + 0.4 * hz(i, 30)) });
    }
    const pR = 2 / 3, TR0 = T_CRUZA + (T_RIO - T_CRUZA) * Math.pow(pR, 2 / 3), [ur0, vr0] = uv(G, TR0);
    const llanta = { T0: TR0, T1: TR0 + 1.3, u0: ur0, v0: vr0, u1: G.UR(V_RIO + 6) + 6.5, v1: vr0 + 7 };

    // ---- polvo (barrena de la baranda, cada rebote, los golpes) y el agua (salpicadura, anillos)
    const geoP = new THREE.IcosahedronGeometry(1, 2), puffs = [];
    const nube = (T0, P, n, r0, cc, k0) => {
      for (let i = 0; i < n; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: cc.clone().multiplyScalar(0.9 + 0.2 * hz(k0 + i, 1)), transparent: true, opacity: 0, depthWrite: false });
        const m = new THREE.Mesh(geoP, mat); m.visible = false; m.renderOrder = 7; scene.add(m);
        puffs.push({ m, T0: T0 + 0.08 * i, P, r0: r0 * (0.7 + 0.6 * hz(k0 + i, 2)) * M, dx: (hz(k0 + i, 3) - 0.5) * 3 * M, dz: (hz(k0 + i, 4) - 0.5) * 3 * M, sube: (0.8 + 1.2 * hz(k0 + i, 5)) * M });
      }
    };
    if (e.polvo) {
      const pc = pose(G, T_CRUZA, e); nube(T_CRUZA, E(pc.u, pc.v, G.zc(pc.v) + 0.6), 4, 1.6, cPolvo, 300);
      [1 / 3, 2 / 3].forEach((p, j) => { const T0 = T_CRUZA + (T_RIO - T_CRUZA) * Math.pow(p, 2 / 3), [u, v] = uv(G, T0); nube(T0, E(u, v, G.alto(u, v) + 0.4), 5, 2.0, cPolvo, 320 + 20 * j); });
      golpes.forEach((g, k) => nube(g.T, g.contacto, 2, 0.8, cPolvo, 380 + 10 * k));
    }
    const hwR = nivelAgua(G, V_RIO), PR = E(G.UR(V_RIO), V_RIO, hwR + 0.1);
    nube(T_RIO, PR, 6, 2.2, cEspuma, 400);
    const gotas = [];
    for (let i = 0; i < 28; i++) gotas.push({ vx: (hz(i, 40) - 0.5) * 9, vy: 4 + 6 * hz(i, 41), vz: (hz(i, 42) - 0.5) * 9, r: 0.18 + 0.2 * hz(i, 43) });
    const geoR = new THREE.RingGeometry(0.82, 1, 40); geoR.rotateX(-Math.PI / 2);
    const anillos = [0, 1, 2].map(() => { const m = new THREE.Mesh(geoR, new THREE.MeshBasicMaterial({ color: cEspuma, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.renderOrder = 6; scene.add(m); return m; });
    // ---- el cono de los faros sobre el asfalto (de noche)
    let cono = null;
    if (noche) {
      const gc = new THREE.PlaneGeometry(1, 1); gc.rotateX(-Math.PI / 2); gc.translate(0.5, 0, 0);
      const cm = new THREE.ShaderMaterial({ uniforms: { cA: { value: lin(COL.luces) }, uK: { value: 0.28 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform vec3 cA; uniform float uK; varying vec2 vUv; void main(){ float x = vUv.x, y = (vUv.y - 0.5) * 2.0, w = 0.25 + 0.75 * x; float a = uK * (1.0 - x) * smoothstep(0.0, 0.08, x) * exp(-pow(y / w, 2.0) * 2.5); vec3 c = cA; c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c * a, a); }" });
      cono = new THREE.Mesh(gc, cm); cono.frustumCulled = false; cono.renderOrder = 4; cono.visible = false; scene.add(cono);
    }
    // ---- `faro` (de noche): un faro que queda encendido tras asentarse; su cono sobre el agua negra y un halo tenue
    let faroA = null, halo = null;
    if (noche && e.faro && cono) {
      faroA = cono.clone(); faroA.material = cono.material.clone(); faroA.material.uniforms.cA = { value: lin(COL.luces) };
      faroA.material.uniforms.uK = { value: 0.0 }; faroA.visible = false; scene.add(faroA);
      const gh = new THREE.CircleGeometry(1, 40); gh.rotateX(-Math.PI / 2);
      const hm = new THREE.ShaderMaterial({ uniforms: { cA: { value: lin(COL.luces).lerp(tonos.agua, 0.4) }, uK: { value: 0.0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform vec3 cA; uniform float uK; varying vec2 vUv; void main(){ float r = length(vUv - 0.5) * 2.0; float a = uK * exp(-r * r * 3.0); vec3 c = cA; c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c * a, a); }" });
      halo = new THREE.Mesh(gh, hm); halo.frustumCulled = false; halo.renderOrder = 5; halo.visible = false; scene.add(halo);
    }
    return { e, B, G, M, E, rum, hz, NT, TV, TC, TL, TF, hierros, bus, busLuz, restos, chispas, rota, marcas, golpes, fl, chis, vidrios,
      restosL, surcos, llanta, puffs, gotas, anillos, PR, cono, faroA, halo, cLodo, cTierraF, cGoma, cChispa, cEspuma, cAcero, T3, barra, franja, pieza,
      tmp: { m: new THREE.Matrix4(), a: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3() } };
  }

  // los vehículos rozados: van despacio por su carril y, tras el roce, se corren hacia la ciudad, giran un poco y frenan
  function carros(P, T, ctx) {
    if (!P.fl) return;
    const { G, B, M } = P;
    P.golpes.forEach((g, i) => {
      const dT = T - g.T;
      let u = g.u, v = g.v, th = Math.PI / 2, fr = 0, vel = SP_CARRO;
      if (dT < 0) { v += SP_CARRO * dT; u = G.UE(v) + g.f * UCW; }
      else { const a = liso(0, 0.6, dT); u += 1.1 * a; v += 1.3 * a; th += 0.32 * a * g.giro; fr = 1; vel = SP_CARRO * (1 - a); }
      const [x, y] = B.W2(u, v), z = ctx.suelo(x, y) + (G.zc(v) + 0.06) * M, sub = (G.zc(v + 0.5) - G.zc(v - 0.5)) * Math.sin(th);
      const a = P.rum + th;
      P.fl.poner(i, x, y, Math.cos(a), Math.sin(a), v > 10.5 ? 1 : 0, fr, vel, { z, sub });
    });
    P.fl.listo();
  }

  function dibujarBus(P, ctx, ps) {
    const { tmp, M, NT, TV, TC, TL, TF, cLodo } = P, L = P.bus, LZ = P.busLuz;
    const [X, Y] = P.B.W2(ps.u, ps.v), Z = ctx.suelo(X, Y) + ps.h * M;
    // H = T(centro) · Ry(rumbo) · Rz(cabeceo) · Rx(−giro) · S(M) · T(0, −HB/2, 0)
    tmp.e.set(-ps.phi, P.rum + ps.th, ps.pitch, "YZX"); tmp.q.setFromEuler(tmp.e);
    tmp.v.set(X, Z, -Y); tmp.s.set(M, M, M); tmp.m.compose(tmp.v, tmp.q, tmp.s);
    tmp.a.makeTranslation(0, -HB / 2, 0); tmp.m.multiply(tmp.a);
    const m = tmp.m.elements, cr0 = ps.crush, kk = ps.kink, a1 = 0.34 * kk, a2 = 0.15 * kk, c1 = Math.cos(a1), s1 = Math.sin(a1), c2 = Math.cos(a2), s2 = Math.sin(a2);
    const sucio = 0.4 * cr0, sem = P.hz(1, 99) * 6.28;
    const def = (x, y, z, fr, out, o) => {
      if (cr0 > 0) {
        if (y > 1.1) y -= cr0 * 0.62 * ((y - 1.1) / 2.3) * (0.55 + 0.45 * Math.cos(x * 0.9 + sem));
        if (x > 4.6) x -= cr0 * 0.45 * (x - 4.6);
        if (x < -4.9) x += cr0 * 0.3 * (-4.9 - x);
        z *= 1 + cr0 * 0.05 * Math.sin(x * 1.3 + sem);
      }
      if (fr && kk > 0) {
        x += 0.6 * kk; const px = x - 0.3, py = y - 1.6;
        const xa = px * c1 + z * s1, za = -px * s1 + z * c1;
        x = 0.3 + xa * c2 - py * s2; y = 1.6 + xa * s2 + py * c2; z = za;
      }
      out[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; out[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; out[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    };
    const p = new Array(9), cc = P._c || (P._c = TC[0].clone()), piso = ps.piso || 0;
    for (let t = 0; t < NT; t++) {
      const o = t * 9, fr = TF[t];
      for (let z = 0; z < 3; z++) def(TV[o + z * 3], TV[o + z * 3 + 1], TV[o + z * 3 + 2], fr, p, z * 3);
      const luz = TL[t] && ps.luces;
      if (luz) tri3(ctx, LZ, p, TC[t], true);
      else if (TL[t] && ps.faro && fr) tri3(ctx, LZ, p, TC[t], true);   // el faro que queda encendido (mitad delantera)
      else { cc.copy(TC[t]); if (TL[t]) cc.multiplyScalar(0.35); if (sucio > 0) cc.lerp(cLodo, sucio); tri3(ctx, L, p, cc, false, piso); }
    }
    if (kk > 0.05) {                                   // los hierros retorcidos entre las dos mitades
      const A = [0, 0, 0], Bq = [0, 0, 0], Mq = [0, 0, 0];
      for (const h of P.hierros) {
        def(-0.03, h.y, h.z, 0, A, 0); def(0.03, h.y, h.z, 1, Bq, 0); def(0.0, h.y + h.dy * kk, h.z + h.dz * kk, 0, Mq, 0);
        Mq[0] = (A[0] + Bq[0]) / 2 + (Mq[0] - (A[0] + Bq[0]) / 2) * 0.5; Mq[1] = (A[1] + Bq[1]) / 2 + (Mq[1] - (A[1] + Bq[1]) / 2); Mq[2] = (A[2] + Bq[2]) / 2 + (Mq[2] - (A[2] + Bq[2]) / 2);
        P.barra(L, A, Mq, h.g * M, P.cAcero); P.barra(L, Mq, Bq, h.g * M, P.cAcero);
      }
    }
    return { X, Y, Z };
  }

  function dibujar(t, P, ctx) {
    const { e, G, M, E } = P, T = (t - e.t) * e.vel, noche = !!ctx.ES.noche;
    P.bus.n = 0; P.busLuz.n = 0; P.restos.n = 0; P.chispas.n = 0;
    const ps = pose(G, T, e);
    const kF = P.faroA ? liso(T_FIN, T_FIN + 0.8, T) : 0;          // el faro vuelve tras el parpadeo y se queda quieto
    ps.faro = kF > 0.5; ps.piso = 0.42 * kF;
    dibujarBus(P, ctx, ps);
    cerrar(P.bus); cerrar(P.busLuz);
    P.rota.m.visible = P.rota.n > 0 && T >= T_CRUZA - 0.05;
    // marcas de llanta
    const R = P.restos;
    for (let i = 0; i < P.marcas.length; i += 2) for (let j = 0; j < 2; j++) {
      const a = P.marcas[i + j], b = P.marcas[i + j + 2];
      if (!b || b.T > T) continue;
      P.franja(R, a.P, b.P, 0.03 * M, 0.32 * M, P.cGoma);
    }
    // vidrios de los golpes
    for (const g of P.vidrios) {
      const a = liso(0, 0.45, T - g.T0); if (T < g.T0) continue;
      const P3 = [g.from[0] + (g.to[0] - g.from[0]) * a, g.from[1] + (g.to[1] - g.from[1]) * a + 1.2 * M * Math.sin(Math.PI * a), g.from[2] + (g.to[2] - g.from[2]) * a];
      P.pieza(R, "caja", P3, [g.rot[0] + 3 * (1 - a), g.rot[1], 0], g.sc.map((x) => x * M), g.c);
    }
    // surcos y restos en la ladera; la llanta suelta
    for (const s of P.surcos) if (T >= s.T0) P.franja(R, s.A, s.B, 0.08 * M, s.w * M, P.cTierraF);
    for (const r of P.restosL) {
      if (T < r.T0) continue;
      const a = liso(0, 0.5, T - r.T0), q = pose(G, r.T0, e), F = E(q.u, q.v, q.h);
      const P3 = [F[0] + (r.to[0] - F[0]) * a, F[1] + (r.to[1] - F[1]) * a + 1.5 * M * Math.sin(Math.PI * a), F[2] + (r.to[2] - F[2]) * a];
      P.pieza(R, "caja", P3, [r.rot[0] + 4 * (1 - a), r.rot[1], r.rot[2] + 3 * (1 - a)], r.sc.map((x) => x * M), r.c);
    }
    { const L1 = P.llanta;
      if (T >= L1.T0) {
        const a = Math.min(1, (T - L1.T0) / (L1.T1 - L1.T0)), b = 1 - (1 - a) * (1 - a), u = L1.u0 + (L1.u1 - L1.u0) * b, v = L1.v0 + (L1.v1 - L1.v0) * b;
        const asent = liso(0.85, 1, a), hg = Math.max(G.alto(u, v), nivelAgua(G, v)), h = hg + 0.52 * (1 - asent) + 0.16 * asent + 0.8 * Math.abs(Math.sin(4 * Math.PI * b)) * (1 - b);
        const giro = -(b * 22) / 0.52;
        P.pieza(R, "rueda", E(u, v, h), [giro * (1 - asent), P.rum + Math.PI / 2 - 0.3, Math.PI / 2 * asent], [0.52 * M, 0.52 * M, 0.3 * M], P.cGoma);
      } }
    cerrar(R);
    // chispas de los roces
    for (const c of P.chis) {
      const a = T - c.T0; if (a < 0 || a > 0.6) continue;
      const P3 = [c.P[0] + c.vx * a * M, c.P[1] + (c.vy * a - 4.9 * a * a) * M, c.P[2] + c.vz * a * M], k = (1 - a / 0.6) * 0.14 * M;
      P.pieza(P.chispas, "caja", P3, [a * 9, a * 7, 0], [k, k, k], P.cChispa);
    }
    // la salpicadura (gotas)
    { const a = T - T_RIO;
      if (a > 0 && a < 1.4) for (const g of P.gotas) {
        const y = g.vy * a - 4.9 * a * a; if (y < -0.2) continue;
        const r = g.r * (1 - 0.5 * a / 1.4) * M;
        P.pieza(P.chispas, "roca", [P.PR[0] + g.vx * a * M, P.PR[1] + y * M, P.PR[2] + g.vz * a * M], [a * 3, a * 2, 0], [r, r, r], P.cEspuma);
      } }
    cerrar(P.chispas);
    // polvo y bruma
    for (const p of P.puffs) {
      const a = T - p.T0; if (a <= 0) { p.m.visible = false; continue; }
      const op = 0.3 * liso(0, 0.2, a) * Math.exp(-a / 1.2); if (op < 0.01) { p.m.visible = false; continue; }
      const r = p.r0 * (0.8 + 0.8 * a);
      p.m.position.set(p.P[0] + p.dx * a, p.P[1] + 0.4 * r + p.sube * a, p.P[2] + p.dz * a); p.m.scale.set(r * 1.3, r * 0.85, r * 1.3);
      p.m.material.opacity = op; p.m.visible = true;
    }
    // los anillos en el agua: el del golpe y, después, ondas lentas alrededor del bus
    P.anillos.forEach((m, i) => {
      const a = T - T_RIO; if (a <= 0) { m.visible = false; return; }
      let r, op;
      if (i === 0) { r = 1.5 + 9 * (1 - Math.exp(-a / 0.8)); op = 0.55 * Math.exp(-a / 1.2); }
      else { const f = ((a + i * 0.8) / 1.6) % 1; r = 4.5 + 4 * f; op = 0.22 * liso(0.6, 1.4, a) * Math.sin(Math.PI * f); }
      if (op < 0.01) { m.visible = false; return; }
      m.position.set(P.PR[0], P.PR[1] - 0.05 * M, P.PR[2]); m.scale.set(r * M, 1, r * 0.75 * M); m.rotation.y = P.rum; m.material.opacity = op; m.visible = true;
    });
    // el cono de los faros en la calzada
    if (P.cono) {
      if (T <= T_CRUZA + 0.1) {
        const ca = Math.cos(ps.th), sa = Math.sin(ps.th), uu = ps.u + 5.6 * ca, vv = ps.v + 5.6 * sa, F = E(uu, vv, G.zc(vv) + 0.12);
        P.cono.position.set(F[0], F[1], F[2]); P.cono.rotation.set(0, P.rum + ps.th, 0); P.cono.scale.set(16 * M, 1, 6 * M); P.cono.visible = noche;
      } else P.cono.visible = false;
    }
    if (P.faroA) {
      if (kF > 0) {
        const ca = Math.cos(ps.th), sa = Math.sin(ps.th), hw = nivelAgua(G, ps.v) + 0.06;
        const F = E(ps.u + 5.4 * ca, ps.v + 5.4 * sa, hw), C = E(ps.u, ps.v, hw + 0.02);
        P.faroA.position.set(F[0], F[1], F[2]); P.faroA.rotation.set(0, P.rum + ps.th, 0); P.faroA.scale.set(13 * M, 1, 7 * M);
        P.faroA.material.uniforms.uK.value = 0.32 * kF; P.faroA.visible = true;
        P.halo.position.set(C[0], C[1], C[2]); P.halo.scale.set(11 * M, 1, 11 * M); P.halo.material.uniforms.uK.value = 0.22 * kF; P.halo.visible = true;
      } else { P.faroA.visible = false; P.halo.visible = false; }
    }
  }
  const clave = (e) => [e.t, e.pieza, e.semilla, e.golpea].map(String).join("|");

  MAQ.EVENTOS.caidabus = {
    orden: 48,
    armar(ctx, lista) {
      return { lista, P: lista.map((e, i) => preparar(ctx, e, i)) };
    },
    inicio(t, st, ctx) {
      if (!st) return;
      for (const P of st.P) {
        if (!P) continue;
        P.bus.m.visible = false; P.busLuz.m.visible = false; P.restos.m.visible = false; P.chispas.m.visible = false; P.rota.m.visible = false;
        for (const p of P.puffs) p.m.visible = false;
        for (const m of P.anillos) m.visible = false;
        if (P.cono) P.cono.visible = false;
        if (P.faroA) { P.faroA.visible = false; P.halo.visible = false; }
        carros(P, (t - P.e.t) * P.e.vel, ctx);              // los vehículos del roce van por la calzada antes y después
      }
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      let i = st.lista.indexOf(e); if (i < 0) { const k = clave(e); i = st.P.findIndex((P) => P && clave(P.e) === k); }
      if (i >= 0 && st.P[i]) dibujar(t, st.P[i], ctx);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
