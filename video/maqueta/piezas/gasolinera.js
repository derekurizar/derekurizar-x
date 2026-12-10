// Pieza «gasolinera» (ficha: gasolinera.json; reglas: scripts/maqueta_tipos/gasolinera.py): una GASOLINERA GENÉRICA SIN
// MARCA en una esquina de ciudad, en bloque-diagrama (esquema, no a escala: ni el número de islas, bombas, carros o
// personas, ni la forma de los tanques, ni el orden de la descarga son datos; sin texto, logo ni rótulo). Centrada en
// `lugar` y orientada por `rumbo` (u: hacia la calle del frente; v: a su izquierda, hacia la calle del costado). METROS ×
// `tamano`; h = altura sobre el pie del bloque (el suelo del lote está a LT = 4 m: debajo van los tanques).
// - LA ESQUINA: la calle del frente (u 27…38) con su raya, la del costado (v 24…34), aceras con bordillo y rampas de
//   entrada y de salida, postes de luz, árboles y el tótem sin rótulo en la esquina.
// - LA ESTACIÓN: losa de concreto con juntas; 1–4 ISLAS (bordillo, topes, dos bombas surtidoras con su pantalla, sus
//   pistolas colgadas y su manguera, columna, basurero) bajo la MARQUESINA de techo plano (losa, faldón con franja,
//   lámparas abajo); la TIENDA chica al fondo (vidriera con parteluces, puerta, alero, pretil, aire acondicionado).
// - LO ENTERRADO: tres tanques horizontales bajo la losa, con sus bocas de llenado (tapas), su bandeja y sus tubos de
//   venteo; con `corte` el costado del bloque (v = −36) va cortado y se ven los tanques abiertos por la mitad, con el
//   combustible adentro (el acento) y el tubo de llenado bajando a uno.
// - CON VIDA: los carros entran desde la calle, se detienen junto a una bomba, el despachador les pone la manguera
//   (pulsos del acento de la bomba al carro) y salen; la PIPA (objeto `pipa`) estacionada descarga por su manguera a la
//   boca del tanque (pulsos de la pipa al tanque; el nivel sube con la fase); alguien camina de la tienda a las islas.
// LAS FASES (ctx.fase(id, nombre); «la fase manda»):
//   despachar (escrita: los carros quietos junto a su bomba y los pulsos con esa intensidad; > 0.98 se apagan) ·
//   salir (0–1: los carros se van uno tras otro por la salida) · descargar (escrita: pulsos de la pipa y el nivel del
//   tanque que sube; sin escribir, la pipa descarga si `pipa`). Sin ninguna fase de carros, con `ciclo` los carros van
//   y vienen solos (entran, cargan, salen); sin `ciclo`, quietos en su bomba con la manguera puesta y sin pulsos.
// De noche (ES.noche): las lámparas de la marquesina y su charco de luz, la vidriera de la tienda, las pantallas de las
//   bombas, el tótem, los postes; los faros de los carros y de la pipa los pone su flota. Sin colores escritos.
// PUBLICA en MAQ.GASOLINERA: LT, islasU(n), piezas[id] = {W, E, estado: {despachar, salir, descargar, nivel}}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const LT = 4, U0 = -38, U1 = 38, V0 = -36, V1 = 34;
  const UC = 27, UA = 23, VC = 24, VA = 20;               // calle y acera del frente (u) y del costado (v)
  const ESP = 9, UI0 = 3, VI0 = -11, VI1 = -1, VB = [-9, -3];   // islas: separación, centro, de v0 a v1; las dos bombas
  const VS = -5.5, VPUERTA = -4.0;                         // donde se detiene el carro (su centro) y su boca de tanque
  const HC = 1.75, RT = 1.3, TQ = [-31, -23, -15], LTQ = 7;     // los tanques: eje a HC, radio, centros u, largo
  const VPORT = -34.6, UPIPA = -21.5, VPIPA = -29.2;
  const islasU = (n) => { const o = []; for (let i = 0; i < n; i++) o.push(UI0 + (i - (n - 1) / 2) * ESP); return o; };
  MAQ.GASOLINERA = { LT, islasU, piezas: {} };

  // un camino en (u, v) con las esquinas redondeadas: en(s) → [u, v, du, dv]
  const ruta = (pts, rr) => {
    const P = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const A = pts[i - 1], B = pts[i], C = pts[i + 1];
      const la = Math.hypot(B[0] - A[0], B[1] - A[1]), lc = Math.hypot(C[0] - B[0], C[1] - B[1]), r = Math.min(rr, la / 2, lc / 2);
      const a = [B[0] + (A[0] - B[0]) * r / la, B[1] + (A[1] - B[1]) * r / la], c = [B[0] + (C[0] - B[0]) * r / lc, B[1] + (C[1] - B[1]) * r / lc];
      for (let k = 0; k <= 10; k++) { const s = k / 10, m = 1 - s; P.push([m * m * a[0] + 2 * m * s * B[0] + s * s * c[0], m * m * a[1] + 2 * m * s * B[1] + s * s * c[1]]); }
    }
    P.push(pts[pts.length - 1]);
    const L = [0];
    for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const tot = L[L.length - 1];
    return { tot, en(s) {
      s = Math.max(0, Math.min(tot, s));
      let i = 1; while (i < P.length - 1 && L[i] < s) i++;
      const A = P[i - 1], B = P[i], d = (L[i] - L[i - 1]) || 1, q = (s - L[i - 1]) / d;
      return [A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q, (B[0] - A[0]) / d, (B[1] - A[1]) / d];
    } };
  };

  MAQ.PIEZAS.gasolinera = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- los tonos (todos del estilo)
      const cAsf = tonos.asfalto.clone().multiplyScalar(oscuro ? 1.2 : 0.95), cRaya = tonos.muro.clone().lerp(tonos.medio, 0.3);
      const cAcera = tonos.pavimento.clone().lerp(tonos.muro, 0.45), cBord = tonos.muro.clone().multiplyScalar(dia ? 1.0 : 1.1);
      const cLosa = tonos.pavimento.clone().lerp(tonos.muro, 0.25).multiplyScalar(0.95), cLosaM = cLosa.clone().lerp(tonos.muro, 0.3);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.5).multiplyScalar(0.85);
      const cTierra = C("tierra_media").lerp(tonos.arena, 0.25).multiplyScalar(0.7), cTierraO = cTierra.clone().multiplyScalar(0.68);
      const cRelleno = tonos.arena.clone().lerp(cTierra, 0.35).multiplyScalar(0.92);
      const cMuro = tonos.muro.clone().lerp(tonos.pavimento, 0.2), cMuroO = cMuro.clone().multiplyScalar(0.8);
      const cTecho = tonos.techo.clone().lerp(tonos.muro, 0.35), cTechoB = tonos.muro.clone().lerp(tonos.linea, 0.15).multiplyScalar(dia ? 1.05 : 1.0);
      const cFranja = tonos.secundario.clone().lerp(tonos.medio, 0.25), cFranjaO = cFranja.clone().multiplyScalar(0.75);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.4), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cBomba = tonos.muro.clone().lerp(tonos.linea, 0.1).multiplyScalar(1.02), cBombaO = tonos.medio.clone().lerp(tonos.asfalto, 0.3);
      const cTope = tonos.medio.clone().lerp(tonos.muro, 0.2), cOsc = tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(oscuro ? 1.0 : 0.5);
      const cManguera = tonos.asfalto.clone().multiplyScalar(oscuro ? 1.3 : 0.55);
      const cTanque = tonos.muro.clone().lerp(tonos.pavimento, 0.4), cTanqueIn = cTanque.clone().multiplyScalar(0.55), cTanqueC = cTanque.clone().multiplyScalar(0.42);
      const cTronco = C("tierra_alta").lerp(tonos.asfalto, 0.35).multiplyScalar(0.8), cCopa = tonos.verde.clone().lerp(tonos.campo, 0.2).multiplyScalar(0.9);
      const cLuz = C("luces", "acento");
      const cVidrio = tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.55), cVidrioN = cLuz.clone().multiplyScalar(1.15);
      const cLampDia = tonos.muro.clone().multiplyScalar(1.08);
      const cAcento = C("acento"), cComb = cAcento.clone().lerp(tonos.mal, 0.2).multiplyScalar(oscuro ? 1.2 : 0.95), cCombT = cAcento.clone().multiplyScalar(oscuro ? 1.5 : 1.15);
      const cPulso = cAcento.clone().multiplyScalar(oscuro ? 1.7 : 1.25);

      const cara = (acc, P, col, ref) => {
        const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col, tapa) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
          if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
        }
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const haciaU = (s) => [s * ux, 0.1, -s * uy], haciaV = (s) => [-s * uy, 0.1, -s * ux];
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const plano = (acc, u0, u1, v0, v1, h, col) => quad(acc, [[u0, v0, h], [u1, v0, h], [u1, v1, h], [u0, v1, h]], col);
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, tope) => {
          const P = (a, b, c) => E(a, b, c);
          quad(acc, [[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], tope || col, [0, 1, 0]);
          cara(acc, [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], col, haciaV(-1));
          cara(acc, [P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)], col, haciaV(1));
          cara(acc, [P(u0, v0, z0), P(u0, v1, z0), P(u0, v1, z1), P(u0, v0, z1)], col, haciaU(-1));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, haciaU(1));
        };
        const disco = (acc, u, v, h, R, n, col) => { const Cc = E(u, v, h);
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n; cara(acc, [Cc, E(u + R * Math.cos(a0), v + R * Math.sin(a0), h), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h), Cc], col, [0, 1, 0]); } };
        const cil = (acc, u, v, h0, h1, R, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), h0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h0), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), h1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), h1)], col,
              [Math.cos(am) * ux - Math.sin(am) * uy, 0, -(Math.cos(am) * uy + Math.sin(am) * ux)]); }
          if (tapa) disco(acc, u, v, h1, Rb, n, tapa);
        };
        const twu = (acc, A, B, rr, seg, col, tapa) => tubo(acc, E(...A), E(...B), rr * M, seg, col, tapa);
        const linea = (acc, pts, rr, seg, col) => { for (let k = 0; k + 1 < pts.length; k++) twu(acc, pts[k], pts[k + 1], rr, seg, col, null); };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };

        const NI = clamp(p.islas | 0, 1, 4), UIS = islasU(NI), CORTE = p.corte !== false, PIPA = p.pipa !== false;
        const LANES = []; UIS.forEach((ui, i) => { for (const sg of [-1, 1]) LANES.push({ ui, sg, u: ui + sg * 2.6, isla: i }); });
        const UM0 = UIS[0] - 4.6, UM1 = UIS[NI - 1] + 4.6, VM0 = -14.5, VM1 = 2.5, HM = LT + 5.2;   // la marquesina

        const asf = malla.nueva(), losa = malla.nueva(), acera = malla.nueva(), solido = malla.nueva(), equipo = malla.nueva();
        const luzA = malla.nueva(), pasto = malla.nueva();
        const luces = [], charcos = [];   // [u, v, h, alfa, clase]; [u, v, h, R]
        const em = (acc, f) => { const d = acc.pos.length / 3; f(); if (noche) malla.marcarLuz(acc, d, 1); };

        // ================= el suelo: calles, aceras con su bordillo, la losa del lote y las jardineras
        const HA = LT + 0.15;
        plano(asf, UC, U1, V0, V1, LT, cAsf);                       // la calle del frente
        plano(asf, U0, UC, VC, V1, LT, cAsf);                       // la del costado
        for (let v = V0 + 1; v < V1 - 2; v += 6) plano(asf, 32.4, 32.6, v, v + 3, LT + 0.02, cRaya);
        for (let u = U0 + 1; u < UC - 3; u += 6) plano(asf, u, u + 3, 28.9, 29.1, LT + 0.02, cRaya);
        for (let k = 0; k < 6; k++) plano(asf, UC + 0.6, UC + 4.2, VC - 0.2 + 0.9 * k + 4.5, VC + 0.4 + 0.9 * k + 4.5, LT + 0.02, cRaya);   // paso de cebra
        // aceras (con dos rampas de carros en el frente)
        const tramosF = [[V0, -33], [-21, 10], [20, VA]];
        for (const [a, b] of tramosF) if (b > a) caja(acera, UA, UC, a, b, LT, HA, cBord, cAcera);
        caja(acera, UA, UC, VA, VC, LT, HA, cBord, cAcera);
        caja(acera, U0, UA, VA, VC, LT, HA, cBord, cAcera);
        for (const [a, b] of [[-33, -21], [10, 20]]) plano(losa, UA, UC, a, b, LT + 0.03, cLosaM);   // las rampas
        // la losa del lote, con jardineras al fondo y al costado del lote
        plano(losa, U0, UA, V0, VA, LT + 0.02, cLosa);
        plano(losa, UM0, UM1, VM0, VM1, LT + 0.03, cLosaM);
        caja(pasto, U0, U0 + 1.6, -20, VA, LT, LT + 0.3, cTierraO, cPasto);
        caja(pasto, -9, 21, VA - 1.4, VA, LT, LT + 0.3, cTierraO, cPasto);
        // estacionamiento de la tienda (rayas)
        for (let v = -16; v <= -4; v += 3) plano(losa, -25.5, -20.5, v - 0.06, v + 0.06, LT + 0.05, cRaya);
        // las flechas de entrada y salida (sin texto: chevrones)
        for (const [u0, v0, s] of [[19, 13, -1], [19, -24, -1]]) for (let k = 0; k < 2; k++) {
          const vv = v0 + k * 1.2 * s;
          quad(losa, [[u0 - 1.2, vv, LT + 0.05], [u0, vv + 0.7 * s, LT + 0.05], [u0, vv + 1.05 * s, LT + 0.05], [u0 - 1.2, vv + 0.35 * s, LT + 0.05]], cRaya);
          quad(losa, [[u0 + 1.2, vv, LT + 0.05], [u0, vv + 0.7 * s, LT + 0.05], [u0, vv + 1.05 * s, LT + 0.05], [u0 + 1.2, vv + 0.35 * s, LT + 0.05]], cRaya);
        }

        // ================= los costados del bloque: tierra, con el corte de los tanques en v = V0
        const ladoTierra = (pts, s, eje) => {
          for (const [a0, a1, h0, h1, col] of pts) {
            if (a1 <= a0 || h1 <= h0) continue;
            if (eje === "v") cara(solido, [E(a0, s, h0), E(a1, s, h0), E(a1, s, h1), E(a0, s, h1)], col, haciaV(s < 0 ? -1 : 1));
            else cara(solido, [E(s, a0, h0), E(s, a1, h0), E(s, a1, h1), E(s, a0, h1)], col, haciaU(s < 0 ? -1 : 1));
          }
        };
        const capas = (a0, a1) => [[a0, a1, 0, 0.7, cTierraO], [a0, a1, 0.7, LT - 0.3, cTierra], [a0, a1, LT - 0.3, LT, cMuroO]];
        ladoTierra(capas(V0, V1), U0, "u"); ladoTierra(capas(V0, V1), U1, "u"); ladoTierra(capas(U0, U1), V1, "v");
        const UT0 = TQ[0] - LTQ / 2, UT1 = TQ[TQ.length - 1] + LTQ / 2;
        if (CORTE) {
          // el relleno de arena alrededor de los tanques, la tierra a los lados, y huecos donde van los tanques
          const hb = HC - RT, ht = HC + RT, fosa0 = UT0 - 1.6, fosa1 = UT1 + 1.6, FZ = 0.25;
          ladoTierra([[U0, fosa0, 0, 0.7, cTierraO], [U0, fosa0, 0.7, LT - 0.3, cTierra], [fosa1, U1, 0, 0.7, cTierraO], [fosa1, U1, 0.7, LT - 0.3, cTierra],
            [fosa0, fosa1, 0, FZ, cMuroO], [fosa0, fosa1, FZ, hb, cRelleno], [fosa0, fosa1, ht, LT - 0.3, cRelleno], [U0, U1, LT - 0.3, LT, cMuroO]], V0, "v");
          const huecos = [[fosa0, TQ[0] - LTQ / 2]];
          for (let i = 0; i + 1 < TQ.length; i++) huecos.push([TQ[i] + LTQ / 2, TQ[i + 1] - LTQ / 2]);
          huecos.push([UT1, fosa1]);
          for (const [a, b] of huecos) ladoTierra([[a, b, hb, ht, cRelleno]], V0, "v");
          // un grano de piedrín en el relleno (puntos más oscuros, fijos)
          for (let i = 0; i < 90; i++) {
            const u = fosa0 + (fosa1 - fosa0) * hz(i, 61), h = FZ + (LT - 0.55 - FZ) * hz(i, 62);
            const enT = TQ.some((c) => Math.abs(u - c) < LTQ / 2 + 0.1) && h > hb - 0.05 && h < ht + 0.05;
            if (enT) continue;
            const s = 0.07 + 0.08 * hz(i, 63);
            cara(solido, [E(u - s, V0 - 0.01, h - s), E(u + s, V0 - 0.01, h - s * 0.6), E(u + s * 0.8, V0 - 0.01, h + s), E(u - s * 0.9, V0 - 0.01, h + s * 0.7)], cTierraO, haciaV(-1));
          }
          // los tanques cortados por su eje: la media concha de atrás, sus tapas, el borde de la lámina y las cunas de concreto
          TQ.forEach((uc) => {
            const a0 = uc - LTQ / 2, a1 = uc + LTQ / 2, n = 24;
            for (let i = 0; i < n; i++) {
              const t0 = Math.PI * i / n, t1 = Math.PI * (i + 1) / n;
              const P = (u, t) => E(u, V0 + RT * Math.sin(t), HC + RT * Math.cos(t));
              cara(equipo, [P(a0, t0), P(a1, t0), P(a1, t1), P(a0, t1)], i % 6 === 0 ? cTanqueC : cTanqueIn, haciaV(-1));
              for (const [u, s] of [[a0, 1], [a1, -1]]) cara(equipo, [E(u, V0, HC), P(u, t0), P(u, t1), E(u, V0, HC)], cTanqueC, haciaU(s));
            }
            const B = 0.09;   // el borde de la lámina en el plano del corte
            cara(equipo, [E(a0 - B, V0 - 0.02, HC + RT), E(a1 + B, V0 - 0.02, HC + RT), E(a1 + B, V0 - 0.02, HC + RT + B), E(a0 - B, V0 - 0.02, HC + RT + B)], cTanque, haciaV(-1));
            cara(equipo, [E(a0 - B, V0 - 0.02, HC - RT - B), E(a1 + B, V0 - 0.02, HC - RT - B), E(a1 + B, V0 - 0.02, HC - RT), E(a0 - B, V0 - 0.02, HC - RT)], cTanque, haciaV(-1));
            for (const u of [a0 - B, a1]) cara(equipo, [E(u, V0 - 0.02, HC - RT - B), E(u + B, V0 - 0.02, HC - RT - B), E(u + B, V0 - 0.02, HC + RT + B), E(u, V0 - 0.02, HC + RT + B)], cTanque, haciaV(-1));
            for (const u of [a0 + 1.2, a1 - 1.2]) caja(equipo, u - 0.3, u + 0.3, V0, V0 + 1.0, FZ, HC - RT + 0.15, cMuroO, cMuro);
            // el tubo de llenado (cortado a la mitad) de la boca al tanque, y el de venteo
            twu(equipo, [uc, V0 + 0.05, HC + RT], [uc, V0 + 0.05, LT - 0.02], 0.12, 12, cMetal, null);
            twu(equipo, [uc + 2.4, V0 + 0.05, HC + RT], [uc + 2.4, V0 + 0.05, LT - 0.02], 0.06, 10, cMetalO, null);
          });
        } else {
          ladoTierra(capas(U0, U1), V0, "v");
        }

        // ================= las bocas de llenado de los tanques, su bandeja y los tubos de venteo
        TQ.forEach((uc) => {
          caja(equipo, uc - 0.75, uc + 0.75, VPORT - 0.75, VPORT + 0.75, LT, LT + 0.06, cMetalO, cMetal);
          cil(equipo, uc, VPORT, LT + 0.06, LT + 0.12, 0.45, 18, cOsc, cMetalO);
          caja(equipo, uc + 0.9, uc + 1.3, VPORT - 0.2, VPORT + 0.2, LT, LT + 0.18, cTope);   // la tapa del venteo
        });
        caja(equipo, TQ[1] - 1.3, TQ[1] + 1.3, VPORT - 1.2, VPORT + 1.2, LT + 0.02, LT + 0.07, cOsc, cMetalO);   // la bandeja de recolección
        for (let k = 0; k < 3; k++) { const u = U0 + 2.6 + 0.4 * k; cil(equipo, u, V0 + 1.0, LT, LT + 4.6, 0.07, 10, cMetal, cMetalO); cil(equipo, u, V0 + 1.0, LT + 4.6, LT + 4.8, 0.13, 10, cMetalO, cMetalO); }
        caja(equipo, U0 + 2.2, U0 + 3.8, V0 + 0.7, V0 + 1.3, LT, LT + 0.4, cMuroO, cMuro);
        // conos y un murito que separan la zona de descarga
        for (const u of [-34.5, -11.5]) { cil(equipo, u, -31.8, LT, LT + 0.7, 0.22, 14, cTope, null, 0.04); caja(equipo, u - 0.25, u + 0.25, -32.05, -31.55, LT, LT + 0.04, cOsc); }

        // ================= las islas y sus bombas
        const BOCAS = [];   // por carril: la pistola de la bomba (u, v, h)
        UIS.forEach((ui, i) => {
          caja(solido, ui - 0.75, ui + 0.75, VI0, VI1, LT, LT + 0.22, cBord, cLosaM);
          for (const v of [VI0 - 0.6, VI1 + 0.6]) { cil(equipo, ui, v, LT, LT + 0.9, 0.17, 14, cTope, cTope); for (let z = LT + 0.25; z < LT + 0.9; z += 0.3) cil(equipo, ui, v, z, z + 0.08, 0.175, 14, cOsc, null); }
          // la columna
          caja(solido, ui - 0.22, ui + 0.22, -6.2, -5.8, LT + 0.22, HM, cMuroO, cMuro);
          // dos bombas surtidoras: zócalo, cuerpo, cabezal con pantallas a cada lado, pistolas colgadas y la manguera enrollada
          VB.forEach((vb) => {
            const h0 = LT + 0.22;
            caja(equipo, ui - 0.42, ui + 0.42, vb - 0.6, vb + 0.6, h0, h0 + 0.18, cOsc);
            caja(equipo, ui - 0.36, ui + 0.36, vb - 0.55, vb + 0.55, h0 + 0.18, h0 + 1.45, cBombaO, cBomba);
            caja(equipo, ui - 0.4, ui + 0.4, vb - 0.58, vb + 0.58, h0 + 1.45, h0 + 2.05, cBomba, cBomba);
            caja(equipo, ui - 0.42, ui + 0.42, vb - 0.6, vb + 0.6, h0 + 2.05, h0 + 2.15, cFranjaO, cFranja);
            for (const sg of [-1, 1]) {
              em(luzA, () => quad(luzA, [[ui + sg * 0.41, vb - 0.4, h0 + 1.58], [ui + sg * 0.41, vb + 0.4, h0 + 1.58], [ui + sg * 0.41, vb + 0.4, h0 + 1.95], [ui + sg * 0.41, vb - 0.4, h0 + 1.95]], noche ? cVidrioN : cVidrio, haciaU(sg)));
              for (const dv of [-0.3, 0, 0.3]) caja(equipo, ui + sg * 0.36, ui + sg * 0.44, vb + dv - 0.07, vb + dv + 0.07, h0 + 1.0, h0 + 1.25, cOsc);
              caja(equipo, ui + sg * 0.37, ui + sg * 0.43, vb - 0.3, vb + 0.3, h0 + 0.55, h0 + 0.85, cMetalO);   // el teclado
              linea(equipo, [[ui + sg * 0.42, vb + 0.45, h0 + 1.2], [ui + sg * 0.62, vb + 0.5, h0 + 0.6], [ui + sg * 0.5, vb + 0.55, h0 + 0.2], [ui + sg * 0.4, vb + 0.5, h0 + 0.15]], 0.035, 6, cManguera);
              if (vb === VB[1]) BOCAS[LANES.findIndex((L) => L.ui === ui && L.sg === sg)] = [ui + sg * 0.46, vb, h0 + 1.15];
            }
          });
          // basurero y dispensador de agua entre las bombas
          cil(equipo, ui, -6.9, LT + 0.22, LT + 1.1, 0.24, 14, cMetalO, cOsc);
          caja(equipo, ui - 0.18, ui + 0.18, -5.2, -4.8, LT + 0.22, LT + 1.3, cMetalO, cMetal);
        });

        // ================= la marquesina: losa, faldón con franja, lámparas
        caja(solido, UM0, UM1, VM0, VM1, HM, HM + 0.7, cTechoB, cTecho);
        const FA = 0.35;
        for (const [a0, a1, b0, b1] of [[UM0 - FA, UM1 + FA, VM0 - FA, VM0], [UM0 - FA, UM1 + FA, VM1, VM1 + FA], [UM0 - FA, UM0, VM0, VM1], [UM1, UM1 + FA, VM0, VM1]]) {
          caja(solido, a0, a1, b0, b1, HM - 0.25, HM + 1.0, cMuro, cMuro);
          caja(solido, a0 - 0.02, a1 + 0.02, b0 - 0.02, b1 + 0.02, HM + 0.2, HM + 0.55, cFranja, cFranja);
        }
        for (let u = UM0 + 1.6; u < UM1 - 1; u += 3.2) for (let v = VM0 + 1.8; v < VM1 - 1; v += 3.4) {
          em(luzA, () => quad(luzA, [[u - 0.6, v - 0.35, HM - 0.02], [u + 0.6, v - 0.35, HM - 0.02], [u + 0.6, v + 0.35, HM - 0.02], [u - 0.6, v + 0.35, HM - 0.02]], noche ? cVidrioN : cLampDia, [0, -1, 0]));
        }
        if (noche) for (const ui of UIS) for (const sg of [-1, 1]) charcos.push([ui + sg * 2.4, -6, LT + 0.05, 5.0, 0.2]);
        for (const ui of UIS) luces.push([ui, -6, HM - 0.4, 0.55, 1]);

        // ================= la tienda: muros, vidriera con parteluces, puerta, alero, pretil, aire acondicionado
        const TU0 = -36, TU1 = -26, TV0 = -2, TV1 = 16, HT = LT + 4.0;
        caja(solido, TU0, TU1, TV0, TV1, LT, HT, cMuroO, cMuro);
        caja(solido, TU0 - 0.1, TU1 + 0.1, TV0 - 0.1, TV1 + 0.1, LT, LT + 0.5, cOsc, cOsc);
        caja(solido, TU0 - 0.15, TU1 + 0.15, TV0 - 0.15, TV1 + 0.15, HT, HT + 0.7, cMuro, cTecho);   // el pretil
        caja(solido, TU0 + 0.4, TU1 - 0.4, TV0 + 0.4, TV1 - 0.4, HT + 0.35, HT + 0.45, cTecho);
        caja(solido, TU1 - 0.1, TU1 + 0.12, TV0 - 0.2, TV1 + 0.2, HT + 0.1, HT + 0.5, cFranja, cFranja);
        // la vidriera hacia las islas (u = TU1) y una ventana al costado
        em(luzA, () => quad(luzA, [[TU1 + 0.02, TV0 + 1.2, LT + 0.55], [TU1 + 0.02, TV1 - 4.5, LT + 0.55], [TU1 + 0.02, TV1 - 4.5, LT + 3.2], [TU1 + 0.02, TV0 + 1.2, LT + 3.2]], noche ? cVidrioN : cVidrio, haciaU(1)));
        em(luzA, () => quad(luzA, [[TU1 + 0.02, TV1 - 3.6, LT + 0.05], [TU1 + 0.02, TV1 - 1.4, LT + 0.05], [TU1 + 0.02, TV1 - 1.4, LT + 3.0], [TU1 + 0.02, TV1 - 3.6, LT + 3.0]], noche ? cVidrioN.clone().multiplyScalar(0.8) : cVidrio.clone().multiplyScalar(0.8), haciaU(1)));
        em(luzA, () => quad(luzA, [[TU0 + 1.5, TV1 + 0.02, LT + 1.2], [TU1 - 1.5, TV1 + 0.02, LT + 1.2], [TU1 - 1.5, TV1 + 0.02, LT + 2.8], [TU0 + 1.5, TV1 + 0.02, LT + 2.8]], noche ? cVidrioN : cVidrio, haciaV(1)));
        for (let v = TV0 + 1.2; v <= TV1 - 4.4; v += 2.15) caja(equipo, TU1, TU1 + 0.12, v - 0.06, v + 0.06, LT + 0.5, LT + 3.25, cMetalO, cMetal);
        caja(equipo, TU1, TU1 + 0.12, TV0 + 1.2, TV1 - 4.5, LT + 3.2, LT + 3.3, cMetalO, cMetal);
        caja(equipo, TU1, TU1 + 0.12, TV1 - 3.7, TV1 - 1.3, LT + 3.0, LT + 3.1, cMetalO, cMetal);
        caja(equipo, TU1 + 0.05, TU1 + 0.12, TV1 - 2.55, TV1 - 2.45, LT, LT + 3.0, cMetalO, cMetal);
        // el alero sobre la vidriera, la banca, el basurero y el aire acondicionado en el techo
        caja(solido, TU1, TU1 + 1.8, TV0 - 0.3, TV1 + 0.3, LT + 3.4, LT + 3.6, cFranjaO, cFranja);
        caja(equipo, TU1 + 0.6, TU1 + 1.0, TV0 + 2, TV0 + 4.4, LT + 0.42, LT + 0.5, cTronco, cTronco);
        for (const v of [TV0 + 2.2, TV0 + 4.2]) caja(equipo, TU1 + 0.65, TU1 + 0.95, v - 0.05, v + 0.05, LT, LT + 0.42, cMetalO);
        cil(equipo, TU1 + 0.9, TV1 - 0.6, LT, LT + 0.95, 0.28, 14, cMetalO, cOsc);
        for (const [u, v] of [[-33, 3], [-30, 10]]) { caja(equipo, u - 0.9, u + 0.9, v - 0.6, v + 0.6, HT + 0.45, HT + 1.4, cMetalO, cMetal); cil(equipo, u, v, HT + 1.4, HT + 1.42, 0.45, 14, cOsc, cOsc); }
        // aire y agua: un poste chico junto a la jardinera
        caja(equipo, -13.5, -13.0, 16.2, 16.7, LT, LT + 1.4, cBombaO, cBomba);
        linea(equipo, [[-13.0, 16.45, LT + 1.1], [-12.6, 16.3, LT + 0.5], [-12.9, 16.1, LT + 0.2]], 0.03, 6, cManguera);

        // ================= el tótem sin rótulo en la esquina (paneles que se encienden de noche)
        caja(solido, 20.3, 20.9, 15.5, 16.1, LT + 0.3, LT + 5.5, cMetalO, cMetal);
        caja(solido, 20.0, 21.2, 14.4, 17.2, LT + 3.4, LT + 7.6, cMuro, cMuro);
        caja(pasto, 19.2, 22.0, 13.8, 17.8, LT, LT + 0.3, cTierraO, cPasto);
        for (let k = 0; k < 3; k++) for (const sg of [-1, 1]) {
          const h = LT + 3.75 + 1.2 * k;
          em(luzA, () => quad(luzA, [[20.6 + sg * 0.62, 14.7, h], [20.6 + sg * 0.62, 16.9, h], [20.6 + sg * 0.62, 16.9, h + 0.85], [20.6 + sg * 0.62, 14.7, h + 0.85]], noche ? cVidrioN : (k === 0 ? cFranja : cLampDia), haciaU(sg)));
        }
        caja(solido, 19.95, 21.25, 14.35, 17.25, LT + 7.6, LT + 7.85, cFranja, cFranja);

        // ================= postes de luz, árboles y bolardos
        for (const [u, v, du, dv] of [[25.4, -16, -1, 0], [25.4, 6, -1, 0], [-8, 22.4, 0, -1], [-30, 22.4, 0, -1]]) {
          cil(equipo, u, v, HA, HA + 7.5, 0.12, 10, cMetalO, null, 0.08);
          twu(equipo, [u, v, HA + 7.4], [u + du * 1.6, v + dv * 1.6, HA + 7.6], 0.06, 8, cMetalO, null);
          caja(equipo, u + du * 1.6 - 0.3, u + du * 1.6 + 0.3, v + dv * 1.6 - 0.18, v + dv * 1.6 + 0.18, HA + 7.45, HA + 7.65, cMetalO, cMetal);
          luces.push([u + du * 1.6, v + dv * 1.6, HA + 7.35, 0.9, 0]);
          charcos.push([u + du * 1.8, v + dv * 1.8, HA + 0.03, 6.0, 0.14]);
        }
        const ARB = [[-19, 22.1], [3, 22.1], [25.0, -27.5], [25.0, 0]];
        ARB.forEach(([u, v], i) => {
          const s = 0.85 + 0.3 * hz(i, 21), hT = 2.6 * s;
          caja(pasto, u - 0.7, u + 0.7, v - 0.7, v + 0.7, HA, HA + 0.12, cTierraO, cTierra);
          cil(equipo, u, v, HA, HA + hT, 0.16 * s, 10, cTronco, null, 0.12 * s);
          const cc = cCopa.clone().multiplyScalar(0.88 + 0.2 * hz(i, 22));
          cil(equipo, u, v, HA + hT - 0.4, HA + hT + 1.4 * s, 1.5 * s, 14, cc, null, 1.7 * s);
          cil(equipo, u, v, HA + hT + 1.4 * s, HA + hT + 3.0 * s, 1.7 * s, 14, cc.clone().multiplyScalar(1.08), cc.clone().multiplyScalar(1.12), 0.6 * s);
        });
        for (let v = -32; v <= -22; v += 2.5) cil(equipo, UA - 0.3, v, LT, LT + 0.8, 0.1, 10, cTope, cTope);

        // ================= las mangueras de despacho (una por carril, visibles cuando el carro carga) con sus pulsos
        const hoseLane = LANES.map((L, j) => {
          const B = BOCAS[j] || [L.ui + L.sg * 0.46, VB[1], LT + 1.4];
          const D = [L.u - L.sg * 0.92, VPUERTA, LT + 0.85];
          const pts = []; for (let k = 0; k <= 10; k++) { const f = k / 10; pts.push([B[0] + (D[0] - B[0]) * f, B[1] + (D[1] - B[1]) * f, B[2] + (D[2] - B[2]) * f - 0.55 * Math.sin(Math.PI * f)]); }
          const a = malla.nueva(); linea(a, pts, 0.045, 8, cManguera);
          caja(a, D[0] - L.sg * 0.05 - 0.09, D[0] - L.sg * 0.05 + 0.09, D[1] - 0.12, D[1] + 0.12, D[2] - 0.08, D[2] + 0.12, cOsc);   // la pistola puesta
          const m = poner(a, {}, 4);
          return { m, pts };
        });
        // los pulsos: tramos de tubo un poco más gruesos cuyo color cambia cada cuadro
        const pulsos = (pts, rr, n) => {
          const acc = malla.nueva(), D = [];
          const L = [0]; for (let k = 1; k < pts.length; k++) L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]));
          const tot = L[L.length - 1], en = (s) => { let k = 1; while (k < pts.length - 1 && L[k] < s) k++; const q = (s - L[k - 1]) / ((L[k] - L[k - 1]) || 1); return [0, 1, 2].map((j) => pts[k - 1][j] + (pts[k][j] - pts[k - 1][j]) * q); };
          for (let i = 0; i < n; i++) {
            const s0 = tot * (i + 0.15) / n, s1 = tot * (i + 0.85) / n, i0 = acc.pos.length / 3;
            twu(acc, en(s0), en(s1), rr, 8, cManguera, null);
            D.push({ i0, nv: acc.pos.length / 3 - i0, s: (i + 0.5) / n });
          }
          const g = malla.geometria(acc), mat = malla.material({ desfase: 2 }), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); mats.push(mat);
          return { m, g, D, c0: cManguera.clone() };
        };
        hoseLane.forEach((H) => { H.pul = pulsos(H.pts, 0.058, 7); });
        // la manguera de la pipa a la boca del tanque de en medio (y, con corte, por el tubo de llenado hasta el tanque)
        let pipaHose = null, pipaPul = null;
        const XR = UPIPA - 5.05;
        if (PIPA) {
          const pts = [[XR, VPIPA - 0.6, LT + 0.75], [XR - 0.4, VPIPA - 1.4, LT + 0.25], [XR - 0.6, VPIPA - 2.6, LT + 0.12], [TQ[1] - 1.5, VPORT + 1.3, LT + 0.12], [TQ[1] - 0.3, VPORT + 0.3, LT + 0.18], [TQ[1], VPORT, LT + 0.35]];
          const a = malla.nueva(); linea(a, pts, 0.07, 10, cManguera);
          cil(a, TQ[1], VPORT, LT + 0.12, LT + 0.5, 0.16, 14, cMetalO, cMetal);   // el codo de descarga sobre la boca
          pipaHose = poner(a, {}, 4);
          const pp = pts.slice();
          if (CORTE) { pp.push([TQ[1], VPORT, LT - 0.2]); pp.push([TQ[1], V0 - 0.08, LT - 0.25]); pp.push([TQ[1], V0 - 0.08, HC + RT - 0.05]); }
          pipaPul = pulsos(pp, 0.09, 12);
        }

        // ================= el combustible dentro de los tanques cortados (la cara del corte y la superficie; el nivel se mueve)
        let comb = null;
        if (CORTE) {
          const acc = malla.nueva(), NIV0 = [0.58, 0.38, 0.7];
          TQ.forEach((uc, i) => {
            const a0 = uc - LTQ / 2 + 0.06, a1 = uc + LTQ / 2 - 0.06, hl = HC - RT + 2 * RT * NIV0[i], vb = V0 + Math.sqrt(Math.max(0, RT * RT - (hl - HC) ** 2));
            cara(acc, [E(a0, V0 - 0.03, HC - RT + 0.04), E(a1, V0 - 0.03, HC - RT + 0.04), E(a1, V0 - 0.03, hl), E(a0, V0 - 0.03, hl)], cComb, haciaV(-1));
            cara(acc, [E(a0, V0 - 0.03, hl), E(a1, V0 - 0.03, hl), E(a1, vb, hl), E(a0, vb, hl)], cCombT, [0, 1, 0]);
          });
          const g = malla.geometria(acc), mat = malla.material({ desfase: 3 }), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); mats.push(mat);
          comb = { g, NIV0, a: TQ.map((uc) => [uc - LTQ / 2 + 0.06, uc + LTQ / 2 - 0.06]) };
        }

        // ================= las mallas fijas
        poner(asf, { textura: 0.6, desfase: 1 }, 2);
        poner(losa, { textura: 0.35, juntas: 4, desfase: 2 }, 2);
        poner(acera, { textura: 0.3, juntas: 1.5 }, 3);
        poner(pasto, { textura: 0.5 }, 3);
        poner(solido, {}, 3);
        poner(equipo, {}, 4);
        const mLuz = luzA.idx.length ? (() => { if (noche) malla.marcarLuz(luzA, luzA.pos.length / 3, 0); const m = new THREE.Mesh(malla.geometria(luzA), malla.material({ desfase: 2, luz: noche })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m; })() : null;
        if (noche && charcos.length) {
          const ch = malla.nueva();
          charcos.forEach(([u, v, h, R, a]) => { const q = ch.pos.length / 3, n = 20, c0 = cLuz.clone().multiplyScalar(a), Cc = E(u, v, h);
            ch.pos.push(Cc[0], Cc[1], Cc[2]); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const P = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), h); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          const mCh = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mCh.frustumCulled = false; mCh.renderOrder = 5; scene.add(mCh);
        }
        // las luces (puntos que brillan de noche)
        const gP = new THREE.BufferGeometry(), posP = new Float32Array(luces.length * 3), aP = new Float32Array(luces.length * 2);
        luces.forEach(([u, v, h, a, k], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = k; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " float m = aK.y < 0.5 ? 2.2 : 1.4; gl_PointSize = aK.x > 0.0 ? clamp(m * uTam * uPx / max(1e-3, -mv.z), 2.0, 64.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);

        // ================= los carros: cada uno a su carril; entran, cargan y salen (función de t)
        const NC = clamp(p.carros | 0, 0, 6), NL = LANES.length;
        const CARROS = [];
        for (let j = 0; j < NC; j++) {
          const L = LANES[j % NL], cola = Math.floor(j / NL);
          const entra = ruta([[29.6, V1 + 8], [29.6, 17.5], [L.u, 12], [L.u, VS + 6.5 * cola]], 5);
          const sale = ruta([[L.u, VS + 6.5 * cola], [L.u, -19], [24, -26], [29.6, -31], [29.6, V0 - 8]], 5);
          CARROS.push({ L, lane: j % NL, cola, entra, sale, of: (cola * 16 + (j % NL) * 4.3 + 9 * hz(j, 31)) % 32 });
        }
        const flC = NC ? ctx.flota("carro", NC, { tamano: K, orden: 5, pieza: p.id, semilla: p.semilla % 97, luces: noche,
          color: (j, vs) => vs[Math.floor(hz(j, 32) * vs.length) % vs.length] }) : null;
        const flPipa = PIPA ? ctx.flota("pipa", 1, { tamano: K, orden: 5, pieza: p.id, semilla: p.semilla % 89, luces: noche }) : null;

        // ================= la gente: despachadores, quien camina de la tienda a las islas y quien sale de la tienda
        const NPER = clamp(p.personas | 0, 0, 6);
        const ROLES = [];
        const desp = (k) => { if (k < NL) ROLES.push({ rol: "desp", lane: k }); };
        desp(0); desp(1); ROLES.push({ rol: "caminar" }); desp(2); ROLES.push({ rol: "puerta" }); desp(3);
        while (ROLES.length < 6) ROLES.push({ rol: "pipa" });
        const GENTE = ROLES.slice(0, NPER);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), C("costa").multiplyScalar(0.85), tonos.bien.clone(), C("tierra_media").multiplyScalar(0.85)];
        const unif = tonos.medio.clone().lerp(tonos.secundario, 0.4);
        const poseAhora = GENTE.map(() => "de_pie");
        const flP = NPER ? ctx.flota("persona", NPER, { tamano: K, lev: 0, orden: 6, semilla: p.semilla % 991,
          color: (i) => (GENTE[i].rol === "desp" ? unif.clone() : camisas[(i + p.semilla) % camisas.length]), pose: (i) => poseAhora[i] }) : null;
        const camino = ruta([[TU1 + 0.8, TV1 - 2.5], [-18, 8], [UIS[0] - 1.6, 1.8], [UIS[0] - 1.4, -2.6]], 3);

        const pub = MAQ.GASOLINERA.piezas[p.id] = { W, E, estado: { despachar: 0, salir: 0, descargar: 0, nivel: 0 } };
        return { id: p.id, K, M, ux, uy, W, E, base0, mats, mLuz, noche, matP, CARROS, flC, flPipa, flP, GENTE, poseAhora, camino,
          hoseLane, pipaHose, pipaPul, comb, LANES, ciclo: p.ciclo !== false, PIPA, pub };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const frac = (x) => ((x % 1) + 1) % 1;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        if (s.mLuz) s.mLuz.material.uniforms.uBrillo.value = (s.noche ? 1.5 : 1.0) * (1 + 0.2 * kb);
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // las fases («la fase manda»)
        const wD = ctx.faseEscrita(s.id, "despachar"), wS = ctx.faseEscrita(s.id, "salir"), wQ = ctx.faseEscrita(s.id, "descargar");
        const fD = wD ? clamp(ctx.fase(s.id, "despachar"), 0, 1) : 0, fS = wS ? clamp(ctx.fase(s.id, "salir"), 0, 1) : 0;
        const fQ = wQ ? clamp(ctx.fase(s.id, "descargar"), 0, 1) : 0;
        const libre = s.ciclo && !wD && !wS;
        const kDesp = wD ? ctx.suave(0, 0.04, fD) * (1 - ctx.suave(0.96, 1, fD)) : 0;
        // ---- los carros
        const carga = s.LANES.map(() => 0);     // cuánto carga cada carril (pulsos de su manguera)
        const conecta = s.LANES.map(() => false);
        const toU = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
        if (s.flC) {
          s.CARROS.forEach((Cr, j) => {
            let u, v, du, dv, vel = 0, fr = 0, vis = true;
            if (libre) {
              const P = 32, tau = frac((t + Cr.of) / P) * P, TE = 7, TF = 12, TX = 7;
              if (tau < TE) { const x = tau / TE; [u, v, du, dv] = Cr.entra.en(Cr.entra.tot * (1 - (1 - x) * (1 - x))); vel = 2 * Cr.entra.tot * (1 - x) / TE; fr = x > 0.6 ? 1 : 0; }
              else if (tau < TE + TF) { [u, v, du, dv] = Cr.entra.en(Cr.entra.tot); fr = 1; if (Cr.cola === 0) { conecta[Cr.lane] = true; const x = (tau - TE) / TF; carga[Cr.lane] = ctx.suave(0.06, 0.16, x) * (1 - ctx.suave(0.84, 0.94, x)); } }
              else if (tau < TE + TF + TX) { const x = (tau - TE - TF) / TX; [u, v, du, dv] = Cr.sale.en(Cr.sale.tot * x * x); vel = 2 * Cr.sale.tot * x / TX; }
              else vis = false;
            } else {
              const xs = clamp(fS * 1.7 - (Cr.cola * 0.35 + (Cr.lane % 4) * 0.12), 0, 1);
              if (xs > 0) { [u, v, du, dv] = Cr.sale.en(Cr.sale.tot * xs * xs); vel = 6; }
              else { [u, v, du, dv] = Cr.entra.en(Cr.entra.tot); fr = 1; if (Cr.cola === 0) { conecta[Cr.lane] = true; carga[Cr.lane] = kDesp; } }
            }
            if (vis && (v > V1 - 0.5 || v < V0 + 0.5)) vis = false;
            if (!vis) { s.flC.poner(j, 0, 0, 1, 0, 0); return; }
            const [x, y] = s.W(u, v), [dx, dy] = toU(du, dv), z = s.base0 + LT * s.M;
            const kk = clamp(Math.min(V1 - 0.5 - v, v - V0 - 0.5) / 2.5, 0, 1);
            s.flC.poner(j, x, y, dx, dy, kk, fr, vel, { z });
          });
          s.flC.listo();
        }
        // ---- las mangueras de despacho y sus pulsos
        s.hoseLane.forEach((H, j) => {
          H.m.visible = conecta[j]; H.pul.m.visible = conecta[j];
          if (!conecta[j]) return;
          pintar(H.pul, carga[j], t, 1.6, ctx);
        });
        // ---- la pipa y su descarga
        const kQ = wQ ? ctx.suave(0, 0.04, fQ) * (1 - ctx.suave(0.97, 1, fQ)) : (s.PIPA ? 1 : 0);
        if (s.flPipa) {
          const [x, y] = s.W(UPIPA, VPIPA);
          s.flPipa.poner(0, x, y, s.ux, s.uy, 1, 0, 0, { z: s.base0 + LT * s.M });
          s.flPipa.listo();
          if (s.pipaPul) pintar(s.pipaPul, kQ, t, 1.2, ctx);
        }
        // el nivel del tanque que recibe (el de en medio) sube con la fase escrita
        let nivel = 0;
        if (s.comb) {
          const pos = s.comb.g.attributes.position.array;
          s.comb.a.forEach(([a0, a1], i) => {
            const nv = s.comb.NIV0[i] + (i === 1 && wQ ? 0.42 * fQ : 0);
            if (i === 1) nivel = nv;
            const hl = HC - RT + 2 * RT * nv, vb = V0 + Math.sqrt(Math.max(0, RT * RT - (hl - HC) ** 2));
            const P = [s.E(a0, V0 - 0.03, HC - RT + 0.04), s.E(a1, V0 - 0.03, HC - RT + 0.04), s.E(a1, V0 - 0.03, hl), s.E(a0, V0 - 0.03, hl),
              s.E(a0, V0 - 0.03, hl), s.E(a1, V0 - 0.03, hl), s.E(a1, vb, hl), s.E(a0, vb, hl)];
            P.forEach((q, k) => pos.set(q, (i * 8 + k) * 3));
          });
          s.comb.g.attributes.position.needsUpdate = true;
        }
        s.pub.estado = { despachar: wD ? fD : (libre ? 1 : 0), salir: fS, descargar: wQ ? fQ : (s.PIPA ? 1 : 0), nivel };
        // ---- la gente
        if (s.flP) {
          const z = s.base0 + LT * s.M;
          s.GENTE.forEach((g, i) => {
            if (g.rol === "desp") {
              const L = s.LANES[g.lane];
              if (conecta[g.lane]) {
                s.poseAhora[i] = "atender";
                const [x, y] = s.W(L.ui + L.sg * 1.25, VPUERTA - 0.5), [dx, dy] = toU(L.sg, 0.2);
                s.flP.poner(i, x, y, dx, dy, 1, 0, 0, { z });
              } else {
                s.poseAhora[i] = "de_pie";
                const [x, y] = s.W(L.ui + L.sg * 1.2, -7.6), [dx, dy] = toU(L.sg, -0.4);
                s.flP.poner(i, x, y, dx, dy, 1, 0, 0, { z });
              }
            } else if (g.rol === "caminar") {
              s.poseAhora[i] = "caminar";
              const per = 2 * s.camino.tot / 1.15 + 6, q = frac(t / per + 0.15), mov = (per - 6) / per;
              let d, ida;
              if (q < mov / 2) { d = s.camino.tot * q / (mov / 2); ida = true; }
              else if (q < mov / 2 + 3 / per) { d = s.camino.tot; ida = true; s.poseAhora[i] = "de_pie"; }
              else if (q < mov + 3 / per) { d = s.camino.tot * (1 - (q - mov / 2 - 3 / per) / (mov / 2)); ida = false; }
              else { d = 0; ida = false; s.poseAhora[i] = "de_pie"; }
              const [u, v, du, dv] = s.camino.en(d), [x, y] = s.W(u, v), [dx, dy] = toU(ida ? du : -du, ida ? dv : -dv);
              s.flP.poner(i, x, y, dx, dy, 1, 0, s.poseAhora[i] === "caminar" ? 1.15 : 0, { z });
            } else if (g.rol === "puerta") {
              s.poseAhora[i] = "sorber";
              const [x, y] = s.W(-24.6, 9.5), [dx, dy] = toU(0.6, -1);
              s.flP.poner(i, x, y, dx, dy, 1, 0, 0, { z });
            } else {
              s.poseAhora[i] = "de_pie";
              const [x, y] = s.W(UPIPA - 5.6, VPIPA - 2.3), [dx, dy] = toU(0.3, -1);
              s.flP.poner(i, x, y, dx, dy, s.PIPA ? 1 : 0, 0, 0, { z });
            }
          });
          s.flP.listo();
        }
      }
    },
  };
  // los pulsos que corren por una manguera: el color de cada tramo, función de t
  function pintar(P, k, t, vel, ctx) {
    const col = P.g.attributes.color.array, c0 = P.c0, c1 = ctx.lin(ctx.COL.acento).multiplyScalar(ctx.ES.modo === 1 ? 1.7 : 1.25);
    for (const d of P.D) {
      const f = frac1(d.s - t * vel * 0.35), a = k * (0.15 + 0.85 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * f), 4));
      const rr = c0.r + (c1.r - c0.r) * a, gg = c0.g + (c1.g - c0.g) * a, bb = c0.b + (c1.b - c0.b) * a;
      for (let j = 0; j < d.nv; j++) { const o = (d.i0 + j) * 3; col[o] = rr; col[o + 1] = gg; col[o + 2] = bb; }
    }
    P.g.attributes.color.needsUpdate = true;
  }
  function frac1(x) { return ((x % 1) + 1) % 1; }
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
