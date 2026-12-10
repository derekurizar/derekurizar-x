// Pieza «cablesubmarino» (ficha: cablesubmarino.json; reglas: scripts/maqueta_tipos/cablesubmarino.py): un cable
// submarino de fibra óptica en un bloque-diagrama (esquema, no a escala, sin lugar real). Centrado en `lugar` y orientado
// por `rumbo` (u: a lo largo del cable, de tierra hacia mar adentro; v: a su izquierda; la CARA DEL CORTE es v = −WV).
// METROS de maqueta × `tamano`; z = altura sobre el nivel del agua (negativa hacia abajo).
// - tramo «fondo»: el lecho del mar profundo (arena con ondas, piedras, un montículo), el agua oscura en el corte y la nieve
//   marina; el cable, delgado frente al lecho, apoyado encima SIN enterrar, cruza el bloque.
// - tramo «costa»: el lecho sube a la playa; el cable, más grueso (doble armadura), va en la cara del corte: sobre el lecho
//   o en su zanja ya cubierta (fase «enterrar», del mar hacia la orilla); en la playa siempre bajo la arena hasta la cámara de
//   playa (caja de concreto en corte, con el empalme) y de ahí bajo tierra a la caseta genérica (cerco, aire acondicionado,
//   lámpara). Olas y espuma en la orilla, rayos de luz en el agua, arbustos y palmas que se mecen.
// - EL CORTE agrandado (fase «corte»): sale del cable y crece hasta flotar a su lado; de adentro hacia afuera, la unidad
//   óptica con `fibras` fibras de vidrio, alambres de acero, tubo de cobre y vaina de polietileno (en costa, además dos
//   capas de alambre de armadura y su forro). Fase «capas»: las capas se escalonan y dejan ver cada una. Fase «luz»: pulsos
//   de luz (lo único en el acento) corren por las fibras y por el cable.
// Seek puro: todo de t y de las fases. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números.
(function (MAQ) {
  const TAU = 2 * Math.PI, SUB = 0.2, HW = 7, US = 1, UCAM = -7.2, UCAS = -12.5, DZ = 0.8, BOX = 0.8;
  const G = { fondo: { UL: 16, WV: 7, DB: 10, R: 0.75, LS: 5, U0: 0.5, rc: 0.075, PASO: 0.72 },
              costa: { UL: 16, WV: 7, DB: 6, R: 0.95, LS: 6, U0: 3, rc: 0.11, PASO: 0.55 } };
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const vcF = (u, ph) => -1.0 + 0.9 * Math.sin(u / 7 + ph);
  const alto = (tr, u, v, ph) => tr === "fondo"
    ? -HW + 0.25 * Math.sin(u / 3.3 + ph) * Math.sin(v / 2.9 + 0.5 * ph) + 0.6 * Math.exp(-((u + 9) * (u + 9) + (v - 3) * (v - 3)) / 8)
    : 1.8 * (1 - liso(-5.5, US, u)) - 3.6 * liso(US, 14, u) + 0.25 * liso(2, 7, v) * (1 - liso(-5.5, US, u));
  // las ondas finas de la arena (solo color y un relieve chico)
  const onda = (u, v, ph) => 0.04 * Math.sin(u * 2.3 + 0.7 * Math.sin(v * 0.5 + ph) + ph);
  // cuánto va enterrado el cable en u (costa): el avance va del mar a la orilla; en la playa, siempre
  const RAMPA = 2.5;
  const enterrado = (u, e, UL) => {
    const span = UL - UCAM, s = UL - u, bp = Math.min(1, Math.max(0, (e * (span + RAMPA) - s) / RAMPA));
    return Math.max(bp, 1 - liso(US - 0.5, US + 2.5, u));
  };
  const B_GLSL = `float enterr(float u, float e, float UL){ float span = UL - ${UCAM.toFixed(2)}; float s = UL - u;
    float bp = clamp((e * (span + ${RAMPA.toFixed(2)}) - s) / ${RAMPA.toFixed(2)}, 0.0, 1.0);
    return max(bp, 1.0 - smoothstep(${(US - 0.5).toFixed(2)}, ${(US + 2.5).toFixed(2)}, u)); }`;
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.cablesubmarino = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, GLSL_COMUN, uComun } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, plano = ES.modo === 4;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const L = (n) => lin(COL[n] || COL.secundario);
      // plano: las caras son del color del fondo; el lecho, el talud y sus capas se aclaran hacia la línea para leerse
      const sube = (c, k) => (oscuro ? c.clone().lerp(tonos.muro, 0.2).multiplyScalar(k) : plano ? c.clone().lerp(L("linea"), 0.3 * (k - 1) + 0.1) : c.clone());
      const claro = (c, k) => (plano ? c.clone().lerp(L("linea"), k) : c);
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const ico0 = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;

      return piezas.map((p, np) => {
        const tr = p.tramo === "costa" ? "costa" : "fondo", costa = tr === "costa", g = G[tr];
        const { UL, WV, DB, R, LS, U0, rc } = g;
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), cr = ux, sr = uy;
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y) - SUB * M;
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (DB + z) * M, -y]; };
        const El = (q) => E(q[0], q[1], q[2]);
        const A = (u, v) => alto(tr, u, v, ph) + onda(u, v, ph) * (alto(tr, u, v, ph) < 0.3 || costa ? 1 : 0);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz(((a & 4095) * 4099 + (b & 4095)) % 1000003, k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };

        // ---- los tonos (todos del estilo)
        const cAgua = plano ? tonos.agua.clone().lerp(C("costa", "mar"), costa ? 0.3 : 0.15) : tonos.agua.clone().lerp(C("mar_hondo", "mar"), costa ? 0.1 : 0.45);
        const cAguaH = C("mar_hondo", "mar").lerp(tonos.agua, 0.25).multiplyScalar(costa ? 0.55 : 0.38);
        const cArena = sube(tonos.arena.clone().multiplyScalar(0.95), 1.1), cArenaH = costa ? sube(tonos.arena.clone().lerp(tonos.asfalto, 0.25).lerp(tonos.agua, 0.12), 1.2)
          : sube(tonos.arena.clone().lerp(tonos.asfalto, 0.4).lerp(C("mar_hondo", "mar"), 0.35).multiplyScalar(0.72), 1.3);
        const cArenaS = sube(tonos.arena.clone().lerp(tonos.techo, 0.18).multiplyScalar(0.85), 1.15);     // la arena mojada / el sedimento
        const cLimo = sube(C("tierra_baja", "secundario").lerp(tonos.arena, 0.4).lerp(tonos.agua, 0.15).multiplyScalar(0.8), 1.3);
        const cArcilla = sube(tonos.techo.clone().lerp(C("tierra_media", "secundario"), 0.4).multiplyScalar(0.8), 1.25);
        const cRoca = sube(tonos.muro.clone().lerp(tonos.asfalto, 0.45), 1.2), cPiedra = sube(tonos.muro.clone().lerp(tonos.asfalto, 0.3), 1.15);
        const cRelleno = plano ? claro(tonos.suelo.clone().lerp(C("costa", "tierra_media"), 0.45), 0.36) : sube(tonos.arena.clone().lerp(tonos.muro, 0.25).multiplyScalar(0.9), 1.15);
        if (plano) {   // plano: la playa clara, el talud y el lecho a medio tono y las capas del corte de más claras a más oscuras
          const s0 = tonos.suelo.clone().lerp(C("tierra_media", "suelo"), 0.25);
          cArena.copy(claro(s0, 0.26)); cArenaS.copy(claro(s0, 0.19)); cArenaH.copy(claro(s0.clone().lerp(C("costa", "mar"), 0.15), 0.15));
          cLimo.copy(claro(s0, 0.1)); cArcilla.copy(claro(s0.clone().lerp(C("tierra_media", "suelo"), 0.4), 0.05)); cRoca.copy(s0.clone().multiplyScalar(0.85)); cPiedra.copy(claro(s0, 0.08));
        }
        const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.35), cHoja = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(0.85);
        const cMadera = sube(tonos.techo.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.8), 1.3);
        const cConcreto = tonos.muro.clone().lerp(tonos.pavimento, 0.4), cConcretoO = cConcreto.clone().multiplyScalar(0.72);
        const cMuro = tonos.muro.clone().lerp(tonos.arena, 0.15), cMetal = tonos.muro.clone().lerp(tonos.asfalto, 0.55), cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.3);
        if (plano) { cConcreto.copy(claro(cConcreto, 0.3)); cConcretoO.copy(claro(cConcretoO, 0.2)); cMuro.copy(claro(cMuro, 0.4)); cMetal.copy(claro(cMetal, 0.14)); cGrava.copy(claro(cGrava, 0.16)); }   // plano: la caseta y la cámara se leen sobre el fondo
        const cLuz = L("luz").clone().lerp(tonos.arena, 0.2), cVidrioV = tonos.agua.clone().lerp(tonos.asfalto, 0.45);
        // el cable y sus capas
        const cVaina = sube(tonos.asfalto.clone().lerp(tonos.muro, 0.22), 1.6);
        const cForro = sube(tonos.asfalto.clone().lerp(tonos.techo, 0.25).multiplyScalar(0.9), 1.6);
        const cAcero = tonos.muro.clone().lerp(L("luz"), 0.25), cAcero2 = tonos.muro.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(0.9);
        if (plano) { cVaina.copy(tonos.asfalto.clone().multiplyScalar(0.55)); cForro.copy(tonos.asfalto.clone().lerp(tonos.techo, 0.3).multiplyScalar(0.5)); }   // plano: el cable, oscuro sobre el lecho claro
        const cCobre = tonos.techo.clone().lerp(tonos.medio, 0.35).multiplyScalar(1.05), cRellenoC = sube(tonos.asfalto.clone().lerp(tonos.muro, 0.4), 1.3);
        const cUnidad = tonos.muro.clone().lerp(L("luz"), 0.45), cGel = tonos.arena.clone().lerp(L("luz"), 0.5).lerp(tonos.agua, 0.15);
        const cVidrio = tonos.agua.clone().lerp(L("luz"), 0.7), cOn = tonos.acento.clone();

        // ---- los acumuladores
        const nuevaV = () => ({ pos: [], col: [], idx: [], f: [], a: [] });
        const fijo = nuevaV(), vivo = nuevaV(), panel = { pos: [], col: [], idx: [], q: [] }, fondoA = nuevaV();
        const luces = malla.nueva();
        const push = (acc, P, c, l, f = 0, ax = 0, ay = 0) => { acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l); if (acc.f) { acc.f.push(f); acc.a.push(ax, ay); } return acc.pos.length / 3 - 1; };
        const normal = (P) => {
          const a = P[0], b = P[1], c = P[2], e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], n = Math.hypot(nx, ny, nz) || 1;
          return [nx / n, ny / n, nz / n];
        };
        const poly = (acc, P, col, ref, f = 0, ax = 0, ays = 0) => {
          let n = normal(P);
          if (ref) { let cx = 0, cy = 0, cz = 0; for (const q of P) { cx += q[0]; cy += q[1]; cz += q[2]; }
            const k = P.length; if (n[0] * (cx / k - ref[0]) + n[1] * (cy / k - ref[1]) + n[2] * (cz / k - ref[2]) < 0) n = n.map((x) => -x); }
          else if (n[1] < 0) n = n.map((x) => -x);
          const l = sombra(n[0], n[1], n[2]), q0 = acc.pos.length / 3;
          P.forEach((q, j) => push(acc, q, col, l, f, ax, Array.isArray(ays) ? ays[j] : ays));
          for (let j = 1; j + 1 < P.length; j++) acc.idx.push(q0, q0 + j, q0 + j + 1);
        };
        const tubo = (acc, Al, Bl, r0, r1, n, col, f = 0, ax = 0, ay0 = 0, ay1 = 0, tapas = false) => {
          const d = [Bl[0] - Al[0], Bl[1] - Al[1], Bl[2] - Al[2]], ln = Math.hypot(...d) || 1, a = d.map((x) => x / ln);
          let p1 = Math.abs(a[2]) < 0.9 ? [-a[1], a[0], 0] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          const anillo = (C0, rr) => { const o = []; for (let i = 0; i < n; i++) { const t = TAU * i / n; o.push(El([0, 1, 2].map((j) => C0[j] + (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr))); } return o; };
          const RA = anillo(Al, r0), RB = anillo(Bl, r1);
          for (let i = 0; i < n; i++) { const j = (i + 1) % n, eje = El([0, 1, 2].map((k) => (Al[k] + Bl[k]) / 2));
            poly(acc, [RA[i], RA[j], RB[j], RB[i]], col.clone().multiplyScalar(0.94 + 0.08 * ((i * 7) % 3) / 2), eje, f, ax, [ay0, ay0, ay1, ay1]); }
          if (tapas) { poly(acc, RA.slice().reverse(), col, El(Bl), f, ax, ay0); poly(acc, RB, col, El(Al), f, ax, ay1); }
        };
        const gema = (acc, Cl, ru, rv, rz, giro, col, f = 0, ax = 0, ay = 0, tri = ico1, plana = 0.25) => {
          const c1 = Math.cos(giro), s1 = Math.sin(giro), ref = El(Cl), c = new THREE.Color();
          for (let i = 0; i < tri.length; i += 9) {
            const P = [];
            for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * ru, y = tri[i + j + 1] * rv, z = tri[i + j + 2] * rz;
              P.push(El([Cl[0] + x * c1 - y * s1, Cl[1] + x * s1 + y * c1, Cl[2] + z])); }
            let n = normal(P); const m = [(P[0][0] + P[1][0] + P[2][0]) / 3 - ref[0], (P[0][1] + P[1][1] + P[2][1]) / 3 - ref[1], (P[0][2] + P[1][2] + P[2][2]) / 3 - ref[2]];
            if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map((x) => -x);
            c.copy(col).multiplyScalar(plana + (1 - plana) * sombra(n[0], n[1], n[2]));
            const q0 = acc.pos.length / 3; for (const q of P) push(acc, q, c, 1, f, ax, ay); acc.idx.push(q0, q0 + 1, q0 + 2);
          }
        };
        // una caja de u0..u1, v0..v1, z0..z1 (local, alineada); `sin` = caras que no se dibujan ("f" frente v0, "a" arriba)
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, sin = "") => {
          const V = (u, v, z) => E(u, v, z), ref = E((u0 + u1) / 2, (v0 + v1) / 2, (z0 + z1) / 2);
          if (!sin.includes("a")) poly(acc, [V(u0, v0, z1), V(u1, v0, z1), V(u1, v1, z1), V(u0, v1, z1)], col, ref);
          if (!sin.includes("f")) poly(acc, [V(u0, v0, z0), V(u1, v0, z0), V(u1, v0, z1), V(u0, v0, z1)], col, ref);
          poly(acc, [V(u0, v1, z0), V(u1, v1, z0), V(u1, v1, z1), V(u0, v1, z1)], col, ref);
          poly(acc, [V(u0, v0, z0), V(u0, v1, z0), V(u0, v1, z1), V(u0, v0, z1)], col, ref);
          poly(acc, [V(u1, v0, z0), V(u1, v1, z0), V(u1, v1, z1), V(u1, v0, z1)], col, ref);
        };

        // ================= la tapa: el lecho (y en costa la playa y el terreno de atrás)
        const enCaja = (u, v) => costa && u > UCAM - BOX - 0.01 && u < UCAM + BOX + 0.01 && v < -WV + 1.31;
        { const du = 0.5, nu = Math.round(2 * UL / du), nv = Math.round(2 * WV / du), Z = [];
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) Z.push(A(-UL + du * i, -WV + du * j));
          const z = (i, j) => Z[i * (nv + 1) + j];
          const colT = (u, v, h) => {
            const n1 = ruido(u, v, 4, 11), n2 = ruido(u, v, 1.1, 12), rz = 0.5 + 0.5 * Math.sin(u * 2.3 + 0.7 * Math.sin(v * 0.5 + ph) + ph);
            let c;
            if (!costa) c = cArenaH.clone().lerp(cLimo, 0.45 * n1).multiplyScalar(0.9 + 0.12 * rz);
            else if (h > 1.2 && v > 1.5 && u < -6) c = cPasto.clone().lerp(cArena, 0.45 * n1);
            else if (h > 0.25) c = cArena.clone().lerp(cArenaS, 0.25 * n1);
            else if (h > -0.6) c = cArenaS.clone().lerp(cArena, 0.3 * n2);
            else c = cArenaH.clone().lerp(cLimo, 0.3 * n1).multiplyScalar(0.92 + 0.1 * rz);
            if (costa && u > UCAS - 2.6 && u < UCAS + 2.6 && v < -WV + 4.6) c = cGrava.clone().multiplyScalar(0.9 + 0.12 * n2);   // el patio de grava
            return c.multiplyScalar(0.92 + 0.12 * n2);
          };
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const ua = -UL + du * i, va = -WV + du * j;
            if (enCaja(ua + du / 2, va + du / 2)) continue;   // la cámara de playa tiene su propia losa
            const P = [E(ua, va, z(i, j)), E(ua + du, va, z(i + 1, j)), E(ua + du, va + du, z(i + 1, j + 1)), E(ua, va + du, z(i, j + 1))];
            const hm = (z(i, j) + z(i + 1, j) + z(i + 1, j + 1) + z(i, j + 1)) / 4;
            poly(fijo, P, colT(ua + du / 2, va + du / 2, hm), null);
          }
        }
        // ================= las caras del corte: el sedimento en capas; el agua (adelante translúcida, atrás de fondo)
        const FR = [0, 0.03, 0.08, 0.16, 0.28, 0.45, 0.65, 1];
        const capa = (u, v, z, top) => {
          const d = top - z, n = ruido(u * 1.7, z * 1.7, 1.6, 20);
          let c;
          if (costa && top > 1.2 && v > 1.5 && u < -6 && d < 0.25) c = cPasto.clone().lerp(cArena, 0.4);
          else if (d < 0.5) c = (costa ? cArena : cArenaH).clone().lerp(cLimo, 0.3 * n);
          else if (d < 1.6) c = cArenaS.clone().lerp(cLimo, 0.4 + 0.3 * Math.sin(z * 3.1 + 2 * n));
          else if (d < 2.6) c = cArcilla.clone().lerp(cArenaS, 0.4 + 0.4 * Math.sin(z * 2.2 + 2.2 * n));
          else c = cRoca.clone().lerp(cArcilla, 0.4 * n);
          return c.multiplyScalar(0.86 + 0.16 * ruido(u, z, 0.6, 21));
        };
        const seccion = (muestras, nrm, atras, frente) => {
          const l = sombra(...nrm), cols = muestras.map(([u, v]) => A(u, v));
          for (let i = 0; i + 1 < muestras.length; i++) {
            const [ua, va, sa] = muestras[i], [ub, vb, sb] = muestras[i + 1], ta = cols[i], tb = cols[i + 1];
            // en la cara del frente, la cámara de playa queda abierta: la cara empieza bajo su piso
            const hueco = frente && costa && ua >= UCAM - BOX - 0.01 && ub <= UCAM + BOX + 0.01;
            const ta2 = hueco ? A(UCAM, -WV) - 1.32 : ta, tb2 = hueco ? A(UCAM, -WV) - 1.32 : tb;
            for (let k = 0; k + 1 < FR.length; k++) {
              const za0 = ta2 + (-DB - ta2) * FR[k], za1 = ta2 + (-DB - ta2) * FR[k + 1], zb0 = tb2 + (-DB - tb2) * FR[k], zb1 = tb2 + (-DB - tb2) * FR[k + 1];
              const q0 = fijo.pos.length / 3;
              push(fijo, E(ua, va, za0), capa(ua, va, za0, ta), l); push(fijo, E(ub, vb, zb0), capa(ub, vb, zb0, tb), l);
              push(fijo, E(ub, vb, zb1), capa(ub, vb, zb1, tb), l); push(fijo, E(ua, va, za1), capa(ua, va, za1, ta), l);
              fijo.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
            }
            const wa = Math.min(0, ta), wb = Math.min(0, tb);
            if (wa >= 0 && wb >= 0) continue;
            if (atras) {
              const q0 = fondoA.pos.length / 3, c = (z) => cAguaH.clone().lerp(cAgua, 0.4 * Math.max(0, 1 + z / 8));
              push(fondoA, E(ua, va, 0), c(0), 1); push(fondoA, E(ub, vb, 0), c(0), 1); push(fondoA, E(ub, vb, wb), c(wb), 1); push(fondoA, E(ua, va, wa), c(wa), 1);
              fondoA.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
            } else {
              const q0 = panel.pos.length / 3;
              for (const [P, s, z] of [[E(ua, va, 0), sa, 0], [E(ub, vb, 0), sb, 0], [E(ub, vb, wb), sb, wb], [E(ua, va, wa), sa, wa]]) {
                panel.pos.push(...P); panel.col.push(cAgua.r, cAgua.g, cAgua.b); panel.q.push(s, z); }
              panel.idx.push(q0, q0 + 1, q0 + 2, q0, q0 + 2, q0 + 3);
            }
          }
        };
        const muestrasU = (v) => { const o = []; for (let u = -UL; u <= UL + 1e-6; u += 0.4) o.push([u, v, u]); return o; };
        const muestrasV = (u) => { const o = []; for (let v = -WV; v <= WV + 1e-6; v += 0.4) o.push([u, v, v + 40]); return o; };
        const nF = [uy, 0, ux], nB = [-uy, 0, -ux], nI = [-ux, 0, uy], nD = [ux, 0, -uy];
        seccion(muestrasU(-WV), nF, false, true); seccion(muestrasU(WV), nB, true, false);
        seccion(muestrasV(-UL), nI, false, false); seccion(muestrasV(UL), nD, false, false);
        // plano: el bloque en línea clara (el perfil del lecho en la cara del corte, los cantos y la línea del agua)
        if (plano) {
          const ar = [], seg = (a, b) => ar.push(...E(...a), ...E(...b));
          for (const v of [-WV, WV]) for (let u = -UL; u < UL - 1e-6; u += 0.4) seg([u, v, A(u, v) + 0.01], [u + 0.4, v, A(u + 0.4, v) + 0.01]);
          for (const u of [-UL, UL]) for (let v = -WV; v < WV - 1e-6; v += 0.4) seg([u, v, A(u, v) + 0.01], [u, v + 0.4, A(u, v + 0.4) + 0.01]);
          for (const [u, v] of [[-UL, -WV], [UL, -WV], [-UL, WV], [UL, WV]]) seg([u, v, -DB], [u, v, A(u, v)]);
          seg([-UL, -WV, -DB], [UL, -WV, -DB]); seg([-UL, -WV, -DB], [-UL, WV, -DB]); seg([UL, -WV, -DB], [UL, WV, -DB]);
          for (let u = -UL; u < UL - 1e-6; u += 0.4) if (A(u, -WV) < 0 && A(u + 0.4, -WV) < 0) seg([u, -WV, 0], [u + 0.4, -WV, 0]);
          const gl = new THREE.BufferGeometry(); gl.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ar), 3));
          const ln = new THREE.LineSegments(gl, new THREE.LineBasicMaterial({ color: L("linea"), transparent: true, opacity: 0.7 }));
          ln.frustumCulled = false; ln.renderOrder = 11; scene.add(ln);
        }

        // ================= el espejo del agua (y la espuma de la orilla en costa)
        const tapaAgua = { pos: [], col: [], idx: [], q: [] };
        { const du = 0.5, nu = Math.round(2 * UL / du), nv = Math.round(2 * WV / du);
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = -UL + i * du, v = -WV + j * du;
            tapaAgua.pos.push(...E(u, v, 0)); tapaAgua.col.push(cAgua.r, cAgua.g, cAgua.b); tapaAgua.q.push(u, -A(u, v)); }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const u = -UL + (i + 0.5) * du, v = -WV + (j + 0.5) * du;
            if (Math.min(A(u - du / 2, v - du / 2), A(u + du / 2, v - du / 2), A(u + du / 2, v + du / 2), A(u - du / 2, v + du / 2)) > 0.02) continue;
            const a = i * (nv + 1) + j; tapaAgua.idx.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2);
          }
        }

        // ================= el lecho: piedras y guijarros (fondo y costa); en costa, palmas, arbustos y un tronco
        for (let i = 0, k = 0; i < 220 && k < (costa ? 26 : 46); i++) {
          const u = -UL + 0.6 + (2 * UL - 1.2) * hz(i, 40), v = -WV + 0.6 + (2 * WV - 1.2) * hz(i, 41);
          const vc = costa ? -WV : vcF(u, ph);
          if (Math.abs(v - vc) < 0.9 || (costa && (u < -3.5 || A(u, v) > -0.3))) continue;
          const s = 0.12 + (hz(i, 42) < 0.2 ? 0.5 : 0.18) * hz(i, 43);
          gema(fijo, [u, v, A(u, v) + s * 0.25], s * (1 + 0.5 * hz(i, 44)), s, s * 0.6, hz(i, 45) * TAU, cPiedra.clone().lerp(cRoca, hz(i, 46)).multiplyScalar(0.85 + 0.25 * hz(i, 47)), 0, 0, 0, ico0, 0.3);
          k++;
        }
        if (costa) {
          // palmas genéricas en lo alto de la playa (troncos curvos y hojas que se mecen)
          for (let i = 0, k = 0; i < 40 && k < 4; i++) {
            const u = -UL + 1.2 + 9 * hz(i, 50), v = 0.5 + (WV - 1.5) * hz(i, 51);
            if (u > UCAS - 3 && u < UCAS + 3 && v < -WV + 6) continue;
            const z0 = A(u, v), h = 4.6 + 1.6 * hz(i, 52), inc = 0.5 + 0.6 * hz(i, 53), dirI = hz(i, 54) * TAU, n = 6;
            let prev = [u, v, z0 - 0.2];
            for (let s = 1; s <= n; s++) { const f = s / n, q = [u + Math.cos(dirI) * inc * f * f * 1.6, v + Math.sin(dirI) * inc * f * f * 1.6, z0 + h * f];
              tubo(vivo, prev, q, 0.17 - 0.05 * (f - 1 / n), 0.17 - 0.05 * f, 8, cMadera.clone().multiplyScalar(s % 2 ? 1 : 0.9), i * 1.3, 0, 0.02 * (f - 1 / n), 0.02 * f); prev = q; }
            for (let j = 0; j < 7; j++) { const a = dirI + TAU * j / 7 + 0.3 * hz(i * 7 + j, 55), ln = 1.9 + 0.5 * hz(i * 7 + j, 56);
              gema(vivo, [prev[0] + Math.cos(a) * ln * 0.55, prev[1] + Math.sin(a) * ln * 0.55, prev[2] - 0.35], ln * 0.62, 0.28, 0.06, a, cHoja.clone().multiplyScalar(0.85 + 0.2 * hz(i * 7 + j, 57)), i * 1.3 + j * 0.4, 0.05, 0.12, ico1, 0.35); }
            k++;
          }
          for (let i = 0, k = 0; i < 80 && k < 12; i++) {
            const u = -UL + 0.8 + 10 * hz(i, 60), v = -1 + (WV + 0.2) * hz(i, 61);
            if (u > UCAS - 3.2 && u < UCAS + 3.2 && v < -WV + 6) continue;
            const s = 0.4 + 0.45 * hz(i, 62);
            gema(vivo, [u, v, A(u, v) + s * 0.5], s * 1.2, s, s * 0.8, hz(i, 63) * TAU, cHoja.clone().lerp(cPasto, 0.4 * hz(i, 64)), i * 2.1, 0, 0.05);
            k++;
          }
          // un tronco de deriva en la arena
          tubo(fijo, [-3.2, -1.5, A(-3.2, -1.5) + 0.12], [-1.4, -0.6, A(-1.4, -0.6) + 0.1], 0.15, 0.11, 10, cMadera.clone().lerp(tonos.arena, 0.35), 0, 0, 0, 0, true);
        }

        // ================= el cable: una cinta de tubo con aU (para los pulsos y para enterrarlo en costa)
        const cab = { pos: [], col: [], idx: [], u: [] }, cabT = { pos: [], col: [], idx: [], u: [] };
        const nl = 12; let dVF = 0;
        const tuboCable = (acc, pts, rr, col, rayas) => {
          // pts: [[u, v, z]] (local); anillos perpendiculares al tramo
          for (let i = 0; i < pts.length; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
            const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ln = Math.hypot(...d) || 1, t = d.map((x) => x / ln);
            let p1 = Math.abs(t[2]) < 0.9 ? [-t[1], t[0], 0] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
            const p2 = [t[1] * p1[2] - t[2] * p1[1], t[2] * p1[0] - t[0] * p1[2], t[0] * p1[1] - t[1] * p1[0]];
            for (let j = 0; j <= nl; j++) {
              const th = TAU * j / nl, nn = [0, 1, 2].map((k) => Math.cos(th) * p1[k] + Math.sin(th) * p2[k]);
              const P = El([0, 1, 2].map((k) => pts[i][k] + nn[k] * rr));
              const wn = [nn[0] * ux - nn[1] * uy, nn[2], -(nn[0] * uy + nn[1] * ux)];
              const raya = rayas ? 0.78 + 0.22 * Math.pow(0.5 + 0.5 * Math.sin(th * 3 - pts[i][0] * (costa ? 9 : 4)), 2) : 1;
              acc.pos.push(...P); const l = sombra(...wn) * raya; acc.col.push(col.r * l, col.g * l, col.b * l); acc.u.push(pts[i][0]);
            }
            if (i) for (let j = 0; j < nl; j++) { const q = acc.pos.length / 3 - (nl + 1) * 2 + j, w = q + nl + 1; acc.idx.push(q, w, q + 1, q + 1, w, w + 1); }
          }
        };
        if (!costa) {
          const pts = []; for (let u = -UL - 0.001; u <= UL + 1e-6; u += 0.2) { const v = vcF(u, ph); pts.push([u, v, alto(tr, u, v, ph) + rc * 0.85]); }
          tuboCable(cab, pts, rc, cVaina, true);
          // su extremo en cada cara del bloque: la sección chica, cortada
        } else {
          // el cable va pegado a la cara del corte, por delante de ella (vF): enterrado se ve dentro de su zanja, sobre el relleno
          const vC = -WV + 0.03, vF = -WV - rc - 0.02, pts = [];
          for (let u = UL; u >= UCAM + BOX - 0.05; u -= 0.2) pts.push([u, vC, A(u, -WV) + rc]);   // al enterrarse pasa a vF (el shader)
          dVF = vF - vC;
          pts.reverse(); tuboCable(cab, pts, rc, cForro, true);
          // de la cámara a la caseta, ya en tierra (bajo la arena, en la cara del corte) y sube a su losa
          const zT = A(UCAM, -WV) - DZ, pT = [];
          pT.push([UCAM - BOX + 0.05, vC, zT]);
          for (let u = UCAM - BOX - 0.25; u >= UCAS + 1.4; u -= 0.25) pT.push([u, vF, zT]);
          pT.push([UCAS + 1.2, vF, zT + 0.15], [UCAS + 1.1, vF, zT + 0.5], [UCAS + 1.1, vF, A(UCAS, -WV) + 0.1]);
          tuboCable(cabT, pT, rc * 0.8, cVaina, false);
          // dentro de la cámara: el cable del mar (ya enterrado: a DZ), el empalme y el de tierra
          tubo(fijo, [UCAM + BOX, vC + 0.02, zT], [UCAM + 0.42, vC + 0.02, zT], rc, rc, 12, cForro);
          tubo(fijo, [UCAM + 0.42, vC + 0.1, zT], [UCAM - 0.42, vC + 0.1, zT], rc * 2.4, rc * 2.4, 16, cMetal.clone().lerp(cAcero, 0.4), 0, 0, 0, 0, true);
          for (const s of [-1, 1]) tubo(fijo, [UCAM + s * 0.42, vC + 0.1, zT], [UCAM + s * 0.5, vC + 0.1, zT], rc * 2.6, rc * 1.2, 16, cMetal, 0, 0, 0, 0, true);
          tubo(fijo, [UCAM - 0.42, vC + 0.02, zT], [UCAM - BOX, vC + 0.02, zT], rc * 0.8, rc * 0.8, 12, cVaina);
          // la cámara de playa: caja de concreto enterrada, vista en corte (piso, muros, losa con su junta)
          const zA = A(UCAM, -WV), zP = zA - 1.2, v0 = -WV, v1 = -WV + 1.3, e = 0.12;
          caja(fijo, UCAM - BOX - e, UCAM + BOX + e, v0, v1 + e, zP - e, zP, cConcretoO, "");
          caja(fijo, UCAM - BOX - e, UCAM - BOX, v0, v1 + e, zP, zA, cConcreto, "a");
          caja(fijo, UCAM + BOX, UCAM + BOX + e, v0, v1 + e, zP, zA, cConcreto, "a");
          caja(fijo, UCAM - BOX, UCAM + BOX, v1, v1 + e, zP, zA, cConcreto.clone().multiplyScalar(0.8), "a");
          caja(fijo, UCAM - BOX - e - 0.05, UCAM + BOX + e + 0.05, v0, v1 + e + 0.05, zA, zA + 0.14, cConcreto.clone().multiplyScalar(1.05));
          caja(fijo, UCAM - 0.02, UCAM + 0.02, v0 + 0.05, v1, zA + 0.14, zA + 0.15, cConcretoO);
          for (const s of [-0.45, 0.45]) caja(fijo, UCAM + s - 0.06, UCAM + s + 0.06, v0 + 0.55, v0 + 0.67, zA + 0.14, zA + 0.18, cMetal);
          // la caseta genérica: losa, muros de block con zócalo, techo con pretil, puerta, rejillas, aire acondicionado, lámpara, cerco
          const za = A(UCAS, -WV), cu0 = UCAS - 2.0, cu1 = UCAS + 2.0, cv0 = -WV + 0.25, cv1 = -WV + 3.45, H = 2.9;
          caja(fijo, cu0 - 0.4, cu1 + 0.4, -WV + 0.004, cv1 + 0.4, za - 0.3, za + 0.22, cConcretoO);
          caja(fijo, cu0, cu1, cv0, cv1, za + 0.22, za + 0.55, cConcreto.clone().multiplyScalar(0.85));
          caja(fijo, cu0 + 0.03, cu1 - 0.03, cv0 + 0.03, cv1 - 0.03, za + 0.55, za + H, cMuro);
          for (let z = za + 0.75; z < za + H - 0.1; z += 0.4) caja(fijo, cu0 + 0.02, cu1 - 0.02, cv0 + 0.02, cv0 + 0.035, z, z + 0.015, cMuro.clone().multiplyScalar(0.88));   // juntas del block
          caja(fijo, cu0 - 0.08, cu1 + 0.08, cv0 - 0.08, cv1 + 0.08, za + H, za + H + 0.18, cConcreto);
          for (const [a0, a1, b0, b1] of [[cu0 - 0.08, cu1 + 0.08, cv0 - 0.08, cv0 + 0.04], [cu0 - 0.08, cu1 + 0.08, cv1 - 0.04, cv1 + 0.08], [cu0 - 0.08, cu0 + 0.04, cv0, cv1], [cu1 - 0.04, cu1 + 0.08, cv0, cv1]])
            caja(fijo, a0, a1, b0, b1, za + H + 0.18, za + H + 0.45, cConcreto.clone().multiplyScalar(0.95));
          const dU = UCAS - 0.6;
          caja(fijo, dU - 0.58, dU + 0.58, cv0 - 0.06, cv0 + 0.01, za + 0.55, za + 2.75, cMetal.clone().multiplyScalar(0.8));
          caja(fijo, dU - 0.5, dU + 0.5, cv0 - 0.09, cv0 - 0.02, za + 0.6, za + 2.68, cMetal);
          caja(fijo, dU + 0.32, dU + 0.4, cv0 - 0.14, cv0 - 0.09, za + 1.5, za + 1.6, cAcero);
          for (let k = 0; k < 5; k++) caja(fijo, UCAS + 0.6, UCAS + 1.6, cv0 - 0.05, cv0 + 0.01, za + 2.0 + k * 0.1, za + 2.04 + k * 0.1, cMetal);   // la rejilla
          { const q0 = luces.pos.length / 3; caja(luces, UCAS + 0.65, UCAS + 1.55, cv0 - 0.02, cv0 + 0.0, za + 1.98, za + 2.5, noche ? cLuz : cVidrioV);
            if (noche) malla.marcarLuz(luces, q0, 1); }
          caja(fijo, dU - 0.15, dU + 0.15, cv0 - 0.25, cv0 - 0.02, za + 2.86, za + 2.95, cMetal);                       // la lámpara
          { const q0 = luces.pos.length / 3; caja(luces, dU - 0.11, dU + 0.11, cv0 - 0.23, cv0 - 0.05, za + 2.82, za + 2.86, noche ? cLuz : cAcero);
            if (noche) malla.marcarLuz(luces, q0, 1); }
          // el aire acondicionado en el muro hacia el mar (su ventilador gira)
          caja(fijo, cu1 + 0.03, cu1 + 0.75, cv0 + 0.8, cv0 + 1.9, za + 0.6, za + 1.45, cAcero.clone().multiplyScalar(0.95));
          caja(fijo, cu1 + 0.1, cu1 + 0.7, cv0 + 0.9, cv0 + 1.8, za + 0.25, za + 0.6, cMetal);
          // el cerco a los lados y atrás: postes, larguero y malla
          const poste = (u, v) => tubo(fijo, [u, v, A(u, v) - 0.1], [u, v, A(u, v) + 1.9], 0.035, 0.035, 8, cAcero2);
          const cerco = [[cu0 - 1.3, -WV + 0.2], [cu0 - 1.3, cv1 + 1.1], [cu1 + 1.3, cv1 + 1.1], [cu1 + 1.3, -WV + 0.2]];
          for (let s = 0; s + 1 < cerco.length; s++) {
            const [a0, b0] = cerco[s], [a1, b1] = cerco[s + 1], n = Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / 1.4));
            for (let k = 0; k <= n; k++) poste(a0 + (a1 - a0) * k / n, b0 + (b1 - b0) * k / n);
            tubo(fijo, [a0, b0, A(a0, b0) + 1.85], [a1, b1, A(a1, b1) + 1.85], 0.02, 0.02, 6, cAcero2);
            for (let k = 0; k <= n * 6; k++) { const f = k / (n * 6), u = a0 + (a1 - a0) * f, v = b0 + (b1 - b0) * f;
              tubo(fijo, [u, v, A(u, v) + 0.05], [u, v, A(u, v) + 1.8], 0.006, 0.006, 3, cAcero2.clone().multiplyScalar(0.8)); }
          }
        }

        // ================= los materiales
        const uTi = { value: 0 }, mats = [];
        const matFijo = malla.material({}); mats.push(matFijo);
        const mFijo = new THREE.Mesh(malla.geometria(fijo), matFijo); mFijo.frustumCulled = false; mFijo.renderOrder = 3; scene.add(mFijo);
        const mFondoA = new THREE.Mesh(malla.geometria(fondoA), matFijo); mFondoA.frustumCulled = false; mFondoA.renderOrder = 3; scene.add(mFondoA);
        if (luces.pos.length) { if (luces.luz) malla.marcarLuz(luces, luces.pos.length / 3, 0); const mL = malla.material({ luz: !!luces.luz }); mats.push(mL); malla.poner(luces, mL, 4); }
        const matVivo = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uM: { value: M } }, side: THREE.DoubleSide,
          vertexShader: "attribute vec3 color; attribute float aF; attribute vec2 aA; uniform float uTi, uM; varying vec3 vCol, vPos;" +
            "void main(){ vCol = color; vec3 p = position; float h = max(0.0, aA.y); p.x += aA.y * uM * 3.0 * sin(uTi * 0.9 + aF); p.z += aA.y * uM * 1.8 * cos(uTi * 0.73 + aF * 1.3); p.y += aA.x * uM * sin(uTi * 1.3 + aF);" +
            " vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
          fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos; void main(){ gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
        mats.push(matVivo);
        if (vivo.pos.length) { const g2 = malla.geometria(vivo); g2.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(vivo.f), 1)); g2.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(vivo.a), 2));
          const m = new THREE.Mesh(g2, matVivo); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); }
        // el agua: modo 0 = el panel del corte, 1 = el espejo (oleaje; en costa, olas y espuma hacia la orilla)
        const matAgua = (modo, alfa) => {
          const m = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uModo: { value: modo }, uAlfa: { value: alfa }, uNoche: { value: noche ? 1 : 0 },
            cHondo: { value: cAguaH.clone() }, cClaro: { value: cAgua.clone().lerp(L("luz"), 0.45) }, uDW: { value: costa ? 4 : HW }, uRayo: { value: costa ? 1 : 0.25 }, uCosta: { value: costa ? 1 : 0 } },
            transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
            vertexShader: "attribute vec3 color; attribute vec2 aQ; varying vec3 vCol, vPos; varying vec2 vQ; void main(){ vCol = color; vQ = aQ; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: GLSL_COMUN + `uniform float uBrillo, uTi, uModo, uAlfa, uNoche, uDW, uRayo, uCosta; uniform vec3 cHondo, cClaro; varying vec3 vCol, vPos; varying vec2 vQ;
              void main(){
                vec3 c; float a;
                if (uModo < 0.5) {
                  float d = clamp(-vQ.y / uDW, 0.0, 1.0);
                  c = mix(vCol, cHondo, 0.3 + 0.55 * d);
                  float rayo = pow(max(0.0, sin(vQ.x * 0.42 + vQ.y * 0.16 + uTi * 0.22 + sin(vQ.x * 0.11 + uTi * 0.13) * 2.0)), 8.0) * (1.0 - d) * 0.5 * uRayo;
                  c = mix(c, cClaro, rayo * (0.6 - 0.35 * uNoche));
                  float borde = smoothstep(-0.2, 0.0, vQ.y);
                  c = mix(c, cClaro, borde * 0.55);
                  a = uAlfa * (0.55 + 0.6 * d) + borde * 0.25;
                } else {
                  float o = sin(vQ.x * 1.7 + uTi * 1.1) * 0.6 + 0.5 * sin(vQ.x * 3.1 + uTi * 1.9 + vPos.z * 0.4);
                  c = vCol * (0.92 + 0.07 * o);
                  float brillo = pow(max(0.0, o - 0.75), 2.0) * (0.9 - 0.4 * uNoche);
                  c = mix(c, cClaro, clamp(brillo, 0.0, 0.5));
                  a = uAlfa;
                  if (uCosta > 0.5) {
                    float d = vQ.y, ola = pow(max(0.0, sin(vQ.x * 0.95 + uTi * 1.25)), 14.0) * smoothstep(0.15, 1.2, d) * (1.0 - smoothstep(2.4, 3.6, d));
                    float esp = 1.0 - smoothstep(0.0, 0.28 + 0.12 * sin(uTi * 1.25 + vQ.x * 0.95), d);
                    float f = clamp(ola * 0.8 + esp, 0.0, 1.0);
                    c = mix(c, cClaro * 1.25, f * (0.85 - 0.35 * uNoche)); a = mix(a, 0.9, f * 0.8);
                    a *= smoothstep(-0.02, 0.06, d);
                  }
                }
                gl_FragColor = vec4(salida(niebla(c * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), a); }` });
          mats.push(m); return m;
        };
        const ponerQ = (acc, mat, orden) => { const g2 = malla.geometria(acc); g2.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(acc.q), 2));
          const m = new THREE.Mesh(g2, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        if (panel.pos.length) ponerQ(panel, matAgua(0, plano ? (costa ? 0.12 : 0.3) : costa ? 0.22 : 0.4), 9);
        if (tapaAgua.idx.length) ponerQ(tapaAgua, matAgua(1, costa ? 0.5 : 0.42), 10);

        // el cable (pulsos de luz; en costa se hunde en su zanja con la fase «enterrar»)
        const uLuz = { value: 0 }, uEnt = { value: 0 }, uNoche = { value: noche ? 1 : 0 };
        const matCable = (hunde) => {
          const m = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uLuz, uEnt, uNoche, uM: { value: M }, uHB: { value: DZ + rc }, uUL: { value: UL }, uHunde: { value: hunde ? 1 : 0 }, cOn: { value: cOn.clone() },
              uDV: { value: new THREE.Vector2(-uy * dVF * M, -ux * dVF * M) } },
            vertexShader: B_GLSL + "attribute vec3 color; attribute float aU; uniform float uEnt, uM, uHB, uUL, uHunde; uniform vec2 uDV; varying vec3 vCol, vPos; varying float vU;" +
              "void main(){ vCol = color; vU = aU; vec3 p = position; float b = uHunde * enterr(aU, uEnt, uUL); p.y -= b * uHB * uM; p.xz += b * uDV; vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: GLSL_COMUN + "uniform float uBrillo, uTi, uLuz, uNoche; uniform vec3 cOn; varying vec3 vCol, vPos; varying float vU;" +
              "void main(){ vec3 c = vCol * uBrillo; float q = fract(vU * 0.11 - uTi * 0.55); float pul = smoothstep(0.0, 0.03, q) * (1.0 - smoothstep(0.03, 0.16, q));" +
              " vec3 n = niebla(c, vPos, gl_FragCoord.xy); float k = uLuz * (0.18 + 0.9 * pul); n = mix(n, cOn * (1.2 + 0.5 * uNoche), clamp(k, 0.0, 0.92));" +
              " gl_FragColor = vec4(salida(n, gl_FragCoord.xy), 1.0); }" });
          mats.push(m); return m;
        };
        const ponerU = (acc, mat, orden) => { const g2 = malla.geometria(acc); g2.setAttribute("aU", new THREE.BufferAttribute(new Float32Array(acc.u), 1));
          const m = new THREE.Mesh(g2, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        ponerU(cab, matCable(costa), 5);
        if (cabT.pos.length) ponerU(cabT, matCable(false), 5);
        // costa: la zanja cubierta (franja arriba) y el relleno en la cara del corte, donde el cable ya va enterrado
        if (costa) {
          const zan = { pos: [], col: [], idx: [], u: [], k: [] }, rel = { pos: [], col: [], idx: [], u: [], k: [] };
          for (let u = UCAM + BOX, i = 0; u <= UL + 1e-6; u += 0.2, i++) {
            const n1 = ruido(u, 0, 0.7, 70);
            for (const [v, kk] of [[-WV + 0.005, 0], [-WV + 0.75, 0]]) { zan.pos.push(...E(u, v, A(u, v) + 0.02)); const c = cArenaS.clone().lerp(cLimo, 0.3 + 0.3 * n1).multiplyScalar(0.92); zan.col.push(c.r, c.g, c.b); zan.u.push(u); zan.k.push(kk); }
            const top = A(u, -WV) - 0.01;
            for (const kk of [0, 1]) { rel.pos.push(...E(u, -WV - 0.012, top)); const c = cRelleno.clone().multiplyScalar(0.85 + 0.15 * n1 + 0.08 * kk); const l = sombra(...nF); rel.col.push(c.r * l, c.g * l, c.b * l); rel.u.push(u); rel.k.push(kk); }
            if (i) { const q = zan.pos.length / 3 - 4; zan.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); rel.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
          }
          const matZ = (modo) => {
            const m = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uEnt, uM: { value: M }, uH: { value: DZ + 2 * rc + 0.2 }, uUL: { value: UL }, uModo: { value: modo } },
              side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
              vertexShader: B_GLSL + "attribute vec3 color; attribute float aU, aK; uniform float uEnt, uM, uH, uUL, uModo; varying vec3 vCol, vPos; varying float vB;" +
                "void main(){ vCol = color; float b = enterr(aU, uEnt, uUL); vB = b; vec3 p = position; if (uModo > 0.5) p.y -= aK * b * uH * uM; vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
              fragmentShader: GLSL_COMUN + "uniform float uBrillo, uModo; varying vec3 vCol, vPos; varying float vB; void main(){ if (vB < (uModo > 0.5 ? 0.02 : 0.6)) discard; gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
            mats.push(m); return m;
          };
          for (const [acc, modo] of [[zan, 0], [rel, 1]]) { const g2 = malla.geometria(acc); g2.setAttribute("aU", new THREE.BufferAttribute(new Float32Array(acc.u), 1)); g2.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(acc.k), 1));
            const m = new THREE.Mesh(g2, matZ(modo)); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); }
        }

        // el ventilador del aire acondicionado (gira)
        let vent = null;
        if (costa) {
          const za = A(UCAS, -WV), acc = malla.nueva(), c0 = [0, 0, 0];
          for (let k = 0; k < 4; k++) { const a = TAU * k / 4, b = a + 0.55;
            const P = [[0, 0, 0], [0.3 * Math.cos(a), 0.3 * Math.sin(a), 0.03], [0.3 * Math.cos(b), 0.3 * Math.sin(b), -0.03]];
            const q0 = acc.pos.length / 3; for (const q of P) { acc.pos.push(q[2], q[1], q[0]); acc.col.push(cMetal.r * 0.7, cMetal.g * 0.7, cMetal.b * 0.7); } acc.idx.push(q0, q0 + 1, q0 + 2); }
          void c0;
          const mV = new THREE.Mesh(malla.geometria(acc), matFijo); mV.frustumCulled = false; mV.renderOrder = 5;
          const gV = new THREE.Group(); gV.add(mV); scene.add(gV);
          const P = E(UCAS + 2.0 + 0.77, -WV + 0.25 + 1.35, za + 1.02); gV.position.set(P[0], P[1], P[2]);
          gV.rotation.y = r; gV.scale.setScalar(M);
          vent = mV;
          // la rejilla del ventilador
          tubo(fijo, [UCAS + 2.78, -WV + 1.6 - 0.33, za + 1.02], [UCAS + 2.78, -WV + 1.6 + 0.33, za + 1.02], 0.012, 0.012, 4, cMetal);
        }

        // ================= la nieve marina / arena suspendida (puro de t)
        { const NP = costa ? 160 : 380, pos = [], fa = [];
          for (let i = 0, k = 0; i < 1600 && k < NP; i++) {
            const u = -UL + 0.4 + (2 * UL - 0.8) * hz(i, 130), v = -WV + 0.4 + (2 * WV - 0.8) * hz(i, 131), zb = A(u, v), z = zb + (0 - zb) * (0.04 + 0.92 * hz(i, 132));
            if (zb > -0.8) continue;
            pos.push(...E(u, v, z)); fa.push(hz(i, 133) * TAU, 0.6 + 0.8 * hz(i, 134)); k++;
          }
          const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g2.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(fa), 2));
          const mat = new THREE.ShaderMaterial({ uniforms: { uTi, uM: { value: M }, cA: { value: L("luz").lerp(cAgua, 0.35) }, uK: { value: costa ? 0.25 : 0.38 }, uPx: { value: 1.7 * ctx.W / 1080 } },
            transparent: true, depthWrite: false,
            vertexShader: "attribute vec2 aF; uniform float uTi, uM, uPx; varying float vA; void main(){ vec3 p = position + uM * vec3(0.3 * sin(uTi * 0.21 + aF.x), -0.12 * uTi * aF.y * 0.0 + 0.25 * sin(uTi * 0.17 * aF.y + aF.x * 2.0), 0.3 * cos(uTi * 0.19 + aF.x * 1.3)); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * aF.y * 1.5; vA = 0.6 + 0.4 * sin(uTi * 0.7 + aF.x * 3.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * (1.0 - smoothstep(0.3, 1.0, r)); gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g2, mat); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }

        // ================= EL CORTE agrandado: un grupo en ejes del cable (x a lo largo, y arriba, z hacia la cara del corte)
        const luzL = (nx, ny, nz) => sombra(nx * cr + nz * sr, ny, -nx * sr + nz * cr);
        const sacc = () => ({ pos: [], col: [], idx: [], x: [] });
        const sv = (a, P, c, l) => { a.pos.push(P[0], P[1], P[2]); a.col.push(c.r * l, c.g * l, c.b * l); a.x.push(P[0]); return a.pos.length / 3 - 1; };
        // un cilindro de radio rr, de x0 a x1 (cara exterior; `dentro` = la de adentro)
        const cil = (a, rr, x0, x1, n, col, nx = 1, dentro = false, rayas = 0) => {
          const q0 = a.pos.length / 3;
          for (let i = 0; i <= nx; i++) for (let j = 0; j <= n; j++) {
            const th = TAU * j / n, x = x0 + (x1 - x0) * i / nx, cy = Math.cos(th), cz = Math.sin(th), s = dentro ? -1 : 1;
            const rr2 = rayas ? 1 + 0 * rayas : 1;
            sv(a, [x, rr * cy * rr2, rr * cz * rr2], col.clone().multiplyScalar(rayas ? 0.85 + 0.15 * Math.pow(0.5 + 0.5 * Math.sin(th * rayas - x * 5), 3) : 1), luzL(0, s * cy, s * cz));
          }
          for (let i = 0; i < nx; i++) for (let j = 0; j < n; j++) { const a0 = q0 + i * (n + 1) + j, b0 = a0 + n + 1; a.idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
        };
        // un anillo plano (corona r0–r1) en x = 0, centrado en (cy, cz), mirando a +x (sg = 1) o −x
        const anillo = (a, r0, r1, n, col, sg = 1, cy = 0, cz = 0, ruidoC = 0) => {
          const q0 = a.pos.length / 3, l = luzL(sg, 0, 0);
          for (let j = 0; j <= n; j++) { const th = TAU * j / n, c = col.clone().multiplyScalar(ruidoC ? 0.9 + 0.12 * hz(j, 90) : 1);
            sv(a, [0, cy + r0 * Math.cos(th), cz + r0 * Math.sin(th)], c, l); sv(a, [0, cy + r1 * Math.cos(th), cz + r1 * Math.sin(th)], c, l); }
          for (let j = 0; j < n; j++) { const q = q0 + 2 * j; a.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
        };
        // un alambre en hélice: radio de la hélice rho, ángulo inicial th0, radio del alambre rw, paso `paso`
        const helice = (a, rho, th0, rw, paso, x0, x1, col, ns, nl2) => {
          const q0 = a.pos.length / 3, w = TAU / paso;
          for (let i = 0; i <= ns; i++) {
            const x = x0 + (x1 - x0) * i / ns, th = th0 + w * x, e1 = [0, Math.cos(th), Math.sin(th)];
            const T = [1, -rho * w * Math.sin(th), rho * w * Math.cos(th)], tl = Math.hypot(...T), t = T.map((q) => q / tl);
            const e2 = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]];
            for (let j = 0; j <= nl2; j++) { const ph2 = TAU * j / nl2, n = [0, 1, 2].map((k) => Math.cos(ph2) * e1[k] + Math.sin(ph2) * e2[k]);
              const P = [x + rw * n[0], rho * e1[1] + rw * n[1], rho * e1[2] + rw * n[2]];
              const bri = 0.86 + 0.22 * Math.pow(Math.max(0, Math.cos(ph2 - 0.6)), 6);
              sv(a, P, col.clone().multiplyScalar(bri), luzL(...n)); }
          }
          for (let i = 0; i < ns; i++) for (let j = 0; j < nl2; j++) { const a0 = q0 + i * (nl2 + 1) + j, b0 = a0 + nl2 + 1; a.idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
        };
        // la lista de capas, de adentro hacia afuera: {lado: cara exterior, tapa: su corona en el corte}
        const NF = Math.max(4, Math.min(24, p.fibras | 0));
        const Rf = 0.034 * R, rU = 0.2 * R, rUi = 0.165 * R;
        const capas = [];
        // 0: la unidad óptica (tubo y gel) — las fibras aparte
        { const lado = sacc(), tapa = sacc(); cil(lado, rU, 0, LS, 32, cUnidad, 1); anillo(tapa, rUi, rU, 32, cUnidad.clone().multiplyScalar(1.05)); anillo(tapa, 0, rUi, 32, cGel, 1, 0, 0, 1);
          capas.push({ lado, tapa }); }
        const rA = costa ? 0.39 * R * 0.62 / 0.62 : 0.36 * R;
        // 1: los alambres de acero (relleno oscuro debajo)
        { const lado = sacc(), tapa = sacc(), rho = costa ? 0.255 * R : 0.34 * R, rw = costa ? 0.045 * R : 0.095 * R;
          const n = Math.max(8, Math.floor(TAU * rho / (2.15 * rw)));
          cil(lado, rho, 0, LS, 32, cRellenoC, 1);
          for (let k = 0; k < n; k++) { helice(lado, rho, TAU * k / n, rw, 2.6 * R * 3, 0, LS, cAcero, 48, 8);
            const q0 = tapa.pos.length / 3; anillo(tapa, 0, rw, 12, cAcero.clone().multiplyScalar(1.1), 1, rho * Math.cos(TAU * k / n), rho * Math.sin(TAU * k / n)); void q0; }
          anillo(tapa, rU, rho, 32, cRellenoC);
          capas.push({ lado, tapa, helice: { paso: 2.6 * R * 3 }, rout: rho + rw });
        }
        const rAc = capas[1].rout;
        // 2: el tubo de cobre
        const rCu1 = rAc + (costa ? 0.055 : 0.075) * R;
        { const lado = sacc(), tapa = sacc(); cil(lado, rCu1, 0, LS, 40, cCobre, 1, false, 14); anillo(tapa, rAc - 0.005 * R, rCu1, 40, cCobre.clone().multiplyScalar(1.15)); capas.push({ lado, tapa, rout: rCu1 }); }
        // 3: la vaina de polietileno
        const rPE = costa ? 0.6 * R : R;
        { const lado = sacc(), tapa = sacc(); cil(lado, rPE, 0, LS, 48, cVaina, 1, false, 9); anillo(tapa, rCu1, rPE, 48, cVaina.clone().multiplyScalar(1.25), 1, 0, 0, 1); capas.push({ lado, tapa, rout: rPE }); }
        if (costa) {
          // 4 y 5: las dos capas de alambre de armadura (en sentidos opuestos), 6: el forro
          let rin = rPE;
          for (const [kk, sg] of [[0, 1], [1, -1]]) {
            const lado = sacc(), tapa = sacc(), rw = 0.07 * R, rho = rin + rw, n = Math.floor(TAU * rho / (2.08 * rw)), paso = sg * 5.2 * R;
            for (let k = 0; k < n; k++) { helice(lado, rho, TAU * k / n, rw, paso, 0, LS, (kk ? cAcero2 : cAcero).clone(), 40, 6);
              anillo(tapa, 0, rw, 10, cAcero.clone().multiplyScalar(1.12), 1, rho * Math.cos(TAU * k / n), rho * Math.sin(TAU * k / n)); }
            anillo(tapa, rin, rho, 40, cRellenoC.clone().multiplyScalar(0.8));
            capas.push({ lado, tapa, helice: { paso }, rout: rho + rw });
            rin = rho + rw;
          }
          const lado = sacc(), tapa = sacc(); cil(lado, R, 0, LS, 56, cForro, 1, false, 22); anillo(tapa, rin, R, 56, cForro.clone().multiplyScalar(1.2), 1, 0, 0, 1);
          capas.push({ lado, tapa, rout: R });
        }
        void rA;
        // la tapa de atrás (x = 0, mirando a −x): todo el cable cerrado
        const atrasT = sacc(); anillo(atrasT, 0, R, 48, (costa ? cForro : cVaina).clone().multiplyScalar(0.9), -1);
        // las fibras: rectas dentro de la unidad, abiertas en abanico pasada la punta
        const EXT = 0.55 * R, fib = { pos: [], col: [], idx: [], x: [], ph: [] }, tips = [], tipD = [];
        { const ga = Math.PI * (3 - Math.sqrt(5));
          for (let i = 0; i < NF; i++) {
            const rr = (rUi - Rf * 1.3) * Math.sqrt((i + 0.5) / NF), th = i * ga + 0.4, cy = rr * Math.cos(th), cz = rr * Math.sin(th), abre = 1.6 + 0.8 * hz(i, 95);
            const ruta = (x) => { const f = Math.max(0, (x - LS) / EXT); return [x, cy + (cy + 0.02 * R * Math.cos(th)) * abre * f * f, cz + (cz + 0.02 * R * Math.sin(th)) * abre * f * f]; };
            const ns = 10, nl2 = 8, q0 = fib.pos.length / 3, phase = hz(i, 96);
            for (let s = 0; s <= ns; s++) {
              const x = s <= 2 ? LS * s / 2 : LS + EXT * (s - 2) / (ns - 2), c0 = ruta(x), c1 = ruta(x + 0.01), t = [c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]], tl = Math.hypot(...t);
              const tt = t.map((q) => q / tl); let p1 = Math.abs(tt[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
              const e1 = [tt[1] * p1[2] - tt[2] * p1[1], tt[2] * p1[0] - tt[0] * p1[2], tt[0] * p1[1] - tt[1] * p1[0]], e1l = Math.hypot(...e1); p1 = e1.map((q) => q / e1l);
              const p2 = [tt[1] * p1[2] - tt[2] * p1[1], tt[2] * p1[0] - tt[0] * p1[2], tt[0] * p1[1] - tt[1] * p1[0]];
              for (let j = 0; j <= nl2; j++) { const a2 = TAU * j / nl2, n = [0, 1, 2].map((k) => Math.cos(a2) * p1[k] + Math.sin(a2) * p2[k]);
                fib.pos.push(c0[0] + n[0] * Rf, c0[1] + n[1] * Rf, c0[2] + n[2] * Rf); const l = 0.55 + 0.45 * luzL(...n); fib.col.push(cVidrio.r * l, cVidrio.g * l, cVidrio.b * l); fib.x.push(x); fib.ph.push(phase); }
              if (s) for (let j = 0; j < nl2; j++) { const a0 = q0 + (s - 1) * (nl2 + 1) + j, b0 = a0 + nl2 + 1; fib.idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
            }
            const e = ruta(LS + EXT); tips.push(LS, cy, cz); tipD.push(EXT, e[1] - cy, e[2] - cz, phase);
          }
        }
        // los materiales del corte: cada capa se recorta en su largo (uFin) y su corona va en la punta
        const uLuzS = { value: 0 }, uCap = { value: 0 };
        const matCorte = (uFin) => {
          const m = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uFin },
            vertexShader: "attribute vec3 color; attribute float aX; varying vec3 vCol, vPos; varying float vX; void main(){ vCol = color; vX = aX; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: GLSL_COMUN + "uniform float uBrillo, uFin; varying vec3 vCol, vPos; varying float vX; void main(){ if (vX > uFin + 1e-4) discard; gl_FragColor = vec4(salida(niebla(vCol * uBrillo, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
          mats.push(m); return m;
        };
        const gCorte = new THREE.Group(); gCorte.rotation.y = r; scene.add(gCorte);
        const malX = (a, mat, orden) => { const g2 = malla.geometria(a); g2.setAttribute("aX", new THREE.BufferAttribute(new Float32Array(a.x), 1));
          const m = new THREE.Mesh(g2, mat); m.frustumCulled = false; m.renderOrder = orden; return m; };
        const capasM = capas.map((c, k) => {
          const uFin = { value: LS }, ml = malX(c.lado, matCorte(uFin), 5), mt = malX(c.tapa, matCorte({ value: 1e6 }), 5);
          gCorte.add(ml); gCorte.add(mt); return { uFin, mt, paso: c.helice ? c.helice.paso : 0, k };
        });
        gCorte.add(malX(atrasT, matCorte({ value: 1e6 }), 5));
        const matFib = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uBrillo: { value: 1 }, uTi, uLuz: uLuzS, uCap, uNoche, uLS: { value: LS }, uEXT: { value: EXT }, cOn: { value: cOn.clone() } },
          vertexShader: "attribute vec3 color; attribute float aX, aP; varying vec3 vCol, vPos; varying float vX, vP; void main(){ vCol = color; vX = aX; vP = aP; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: GLSL_COMUN + "uniform float uBrillo, uTi, uLuz, uCap, uNoche, uLS, uEXT; uniform vec3 cOn; varying vec3 vCol, vPos; varying float vX, vP;" +
            "void main(){ if (vX > uLS + uEXT * uCap + 1e-4) discard; float q = fract(vX * 0.32 / " + R.toFixed(3) + " - uTi * 0.9 + vP); float pul = smoothstep(0.0, 0.04, q) * (1.0 - smoothstep(0.04, 0.22, q));" +
            " vec3 n = niebla(vCol * uBrillo, vPos, gl_FragCoord.xy); n = mix(n, cOn * (1.3 + 0.6 * uNoche), clamp(uLuz * (0.25 + 0.95 * pul), 0.0, 0.95)); gl_FragColor = vec4(salida(n, gl_FragCoord.xy), 1.0); }" });
        mats.push(matFib);
        { const g2 = malla.geometria(fib); g2.setAttribute("aX", new THREE.BufferAttribute(new Float32Array(fib.x), 1)); g2.setAttribute("aP", new THREE.BufferAttribute(new Float32Array(fib.ph), 1));
          const m = new THREE.Mesh(g2, matFib); m.frustumCulled = false; m.renderOrder = 6; gCorte.add(m); }
        // el resplandor de la punta de cada fibra (solo con luz)
        const uPx = { value: 1 }, uEsc = { value: 1 };
        { const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tips), 3)); g2.setAttribute("aD", new THREE.BufferAttribute(new Float32Array(tipD), 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uTi, uLuz: uLuzS, uCap, uPx, uEsc, uS: { value: Rf * 9 }, cA: { value: cOn.clone() }, uK: { value: noche ? 0.7 : 0.55 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "attribute vec4 aD; uniform float uCap, uPx, uS, uLuz, uEsc, uTi; varying float vK; void main(){ vec3 p = position + vec3(aD.x, aD.y, aD.z) * uCap; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;" +
              " float q = fract(" + (0.32 / R).toFixed(4) + " * (" + LS.toFixed(2) + " + aD.x * uCap) - uTi * 0.9 + aD.w); vK = uLuz * (0.45 + 0.55 * (smoothstep(0.0, 0.04, q) * (1.0 - smoothstep(0.04, 0.3, q))));" +
              " gl_PointSize = uLuz > 0.0 ? clamp(uS * uEsc * uPx / max(1e-3, -mv.z), 3.0, 70.0) : 0.0; }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vK * uK * (exp(-r * r * 5.0) * 0.8 + exp(-r * r * 30.0) * 0.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g2, mat); m.frustumCulled = false; m.renderOrder = 12; gCorte.add(m); }

        // dónde está el corte: su centro y el punto del cable de donde sale
        let sU, sV, sZ, pU, pV;
        if (!costa) { pU = 3.0; pV = vcF(pU, ph); sU = U0; sV = pV - 2.2; sZ = alto(tr, pU, pV, ph) + 2.6; }
        else { pU = 6.0; pV = -WV + 0.03; sU = U0; sV = -WV + 2.4; sZ = 2.4; }
        // las dos líneas de la lupa: del cable al corte (crecen con la fase «corte»)
        const lupa = sacc();
        { const P0 = [0, 0, 0], zP0 = alto(tr, pU, pV, ph) + rc - (costa ? enterrado(pU, Math.max(0, Math.min(1, +p.enterrar || 0)), UL) * (DZ + rc) : 0);
          for (const [yy, zz] of [[R * 1.02, 0], [-R * 1.02, 0], [0, R * 1.02]]) {
            const B = [sU - pU, sZ + yy - zP0, -(sV - pV) + zz];   // en ejes del grupo (x = u, y = z, z = −v) relativos al punto del cable
            const n = 24;
            for (let i = 0; i <= n; i++) for (let j = 0; j <= 4; j++) { const f = i / n, th = TAU * j / 4, w = 0.012 * R + 0.006;
              const P = [P0[0] + B[0] * f, P0[1] + B[1] * f + w * Math.cos(th), P0[2] + B[2] * f + w * Math.sin(th)];
              lupa.pos.push(...P); lupa.col.push(tonos.linea.r * 0.9, tonos.linea.g * 0.9, tonos.linea.b * 0.9); lupa.x.push(f); }
            const q0 = lupa.pos.length / 3 - (n + 1) * 5;
            for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a0 = q0 + i * 5 + j, b0 = a0 + 5; lupa.idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
          }
        }
        const uLupa = { value: 0 }, gLupa = new THREE.Group(); gLupa.rotation.y = r; scene.add(gLupa);
        gLupa.add(malX(lupa, matCorte(uLupa), 6));

        return { id: p.id, p, costa, mats, uTi, uLuz, uLuzS, uEnt, uCap, uPx, uEsc, uLupa, capasM, gCorte, gLupa, vent, E, M, R, LS, UL, rc, PASO: g.PASO, sU, sV, sZ, pU, pV, A, nCap: capas.length };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const lee = (s, n) => { const f = ctx.fase(s.id, n); return f > 0 ? f : clamp(+s.p[n] || 0, 0, 1); };
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.2 * kb;
        s.uTi.value = t;
        const luz = lee(s, "luz"), corte = lee(s, "corte"), capas = lee(s, "capas"), ent = s.costa ? lee(s, "enterrar") : 0;
        s.uLuz.value = luz; s.uLuzS.value = luz; s.uEnt.value = ent; s.uCap.value = capas;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // el corte sale del cable y crece hasta su lugar
        const e = corte * corte * (3 - 2 * corte), M = s.M;
        const hP = s.costa ? -enterrado(s.pU, ent, s.UL) * (DZ + s.rc) : 0;
        const P0 = s.E(s.pU, s.pV, s.A(s.pU, s.pV) + s.rc + hP), P1 = s.E(s.sU, s.sV, s.sZ);
        s.gCorte.visible = e > 0.002;
        const k = (s.rc / s.R + (1 - s.rc / s.R) * e) * M;
        s.gCorte.position.set(P0[0] + (P1[0] - P0[0]) * e, P0[1] + (P1[1] - P0[1]) * e, P0[2] + (P1[2] - P0[2]) * e);
        s.gCorte.scale.setScalar(k); s.uEsc.value = k;
        // el grupo va de x = 0 a LS: su punto de anclaje es el comienzo; el centro del corte queda en U0 + LS/2 (ya en sU)
        // las capas se escalonan: la de afuera queda más corta
        for (const c of s.capasM) {
          const fin = s.LS - s.PASO * c.k * capas;
          c.uFin.value = fin; c.mt.position.x = fin;
          c.mt.rotation.x = c.paso ? TAU * fin / c.paso : 0;
        }
        // la lupa: crece con el corte, del cable al corte
        s.gLupa.visible = e > 0.02;
        s.gLupa.position.set(P0[0], P0[1], P0[2]); s.gLupa.scale.setScalar(M);
        s.uLupa.value = clamp((e - 0.15) / 0.85, 0, 1);
        if (s.vent) s.vent.rotation.x = t * 9.0;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
