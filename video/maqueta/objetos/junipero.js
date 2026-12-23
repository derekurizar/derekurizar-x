// Objeto «junipero» (ficha: junipero.json): UN junípero de altura (Juniperus) SUELTO, para el primer plano del pinar alto,
// en el sitio seco junto a los pinos. Lo verificado (Islebe, Cleef y Velázquez 1994, Acta Botánica Mexicana): el junípero
// es parte del bosque mixto de la Cadena Volcánica entre 3,000 y 4,000 m y, con el pino de las alturas, forma el bosque de
// los lugares MÁS SECOS. Lo demás es genérico y concuerda con el junípero que siembra `piezas/pinaraltura.js` (el lugar
// «cedro»): tronco corto y torcido, copa IRREGULAR en matas gris azuladas, follaje en ESCAMAS (ramillas en cordón, no
// agujas), la corteza en fibras que se enroscan. Sin rótulo («cedro» es el nombre del lugar en la pieza, no se escribe),
// sin texto, sin colores escritos.
// En METROS (x adelante, y arriba, z a su derecha); el origen en el suelo, al pie del tronco. Lo dibuja `actor` (quieto en
// un `lugar`) o una pieza con `ctx.flota("junipero", n, …)`.
//
// TRES FORMAS en el mismo objeto (un objeto no se rehace por instancia; la variante es el color): la MATA (≈ 4.5 m, varios
// tallos desde el pie y la copa baja y ancha), el ARBOLITO (≈ 8 m, un tronco que se tuerce y se abre en tres guías) y el
// VIEJO (≈ 12 m, tronco grueso y retorcido, la copa cargada a un lado y una rama muerta, pelada y gris). Cada forma es un
// grupo raíz (giro y porte de la instancia; con el pedregal seco y las macollas de su pie) con su tronco y sus guías como
// grupo hijo (lo que se recuesta con el viento) y un grupo por mata de follaje (colgada de su ramilla: se mece sola).
// `pose_param.alto` elige (< 6 m mata, 6–10 arbolito, ≥ 10 viejo) y el árbol llega a esa altura; sin él, la semilla.
// Poses: «mecer» (defecto): el tronco apenas cede con la ráfaga y cada mata cabecea con retraso desde abajo (la de arriba
// y la de la punta de la guía, más), con un temblor corto; «quieto»: casi inmóvil. Puro de t: el viento sale de t, de la
// semilla y de `pose_param` (`periodo`, `fase`) y sopla hacia el +x del objeto (su `rumbo`), como en `pinabete`.
// Sin luces: de noche, la silueta (el gris azulado aclarado en el estilo oscuro).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7 + 0.37) * 43758.5453; return s - Math.floor(s); };   // azar fijo
  // las tres formas: alto, alto del tronco (fracción), guías, de dónde salen, cuánto se abren, radio del tronco, matas por guía,
  // tamaño de la mata (fracción del alto), lado al que carga la copa (radianes; null = pareja), rama muerta
  const FORMA = [
    { H: 4.5, tr: 0.1, nl: 4, abre: 0.46, rt: 0.13, nc: 3, R: 0.25, carga: null, muerta: false, sem: 13, gira: 0.4 },
    { H: 8.0, tr: 0.36, nl: 3, abre: 0.3, rt: 0.24, nc: 3, R: 0.19, carga: null, muerta: false, sem: 29, gira: 0.9 },
    { H: 12.0, tr: 0.42, nl: 4, abre: 0.34, rt: 0.42, nc: 4, R: 0.145, carga: 0.9, muerta: true, sem: 47, gira: 1.4 },
  ];
  const TOPE = [4.7, 8.9, 12.3];                                              // el alto real de cada forma (la punta de su mata)
  const ALTO = (k) => (k === 0 ? "m" : k === 1 ? "a" : "v");
  const bez = (p0, p1, p2, u) => [0, 1, 2].map((c) => (1 - u) * (1 - u) * p0[c] + 2 * (1 - u) * u * p1[c] + u * u * p2[c]);
  // EL PLAN de la forma k en números (sin THREE: los pivotes de los grupos salen de aquí al cargar)
  const PLAN = FORMA.map((F, k) => {
    const H = F.H, s = F.sem, tronco = [];
    // el tronco: 5 tramos que se tuercen (la deriva lateral crece hacia arriba)
    const nT = 5, Ht = H * F.tr;
    for (let j = 0; j <= nT; j++) {
      const f = j / nT, w = H * 0.05 * f;
      tronco.push({ p: [Math.sin(2.3 * f * TAU * 0.25 + s) * w + (F.carga !== null ? Math.cos(F.carga) * 0.06 * H * f * f : 0),
        Ht * f, Math.cos(3.1 * f + s * 0.7) * w * 0.8 + (F.carga !== null ? Math.sin(F.carga) * 0.06 * H * f * f : 0)],
        r: F.rt * (1.25 - 0.5 * f) * (j === 0 ? 1.25 : 1) });
    }
    const top = tronco[nT].p, guias = [], matas = [];
    for (let L = 0; L < F.nl; L++) {
      const muerta = F.muerta && L === F.nl - 1;
      let az = TAU * (L + 0.35 * h01(s, L)) / F.nl + 0.6 * k;
      if (F.carga !== null && !muerta) az = F.carga + (L - (F.nl - 2) / 2) * 1.15 + 0.3 * (h01(s, 5 + L) - 0.5);   // la copa a un lado
      if (muerta) az = F.carga + Math.PI + 0.4;                                                                     // la muerta, al otro
      const dom = L === 0 && k > 0, ca = Math.cos(az), sa = Math.sin(az);
      const reach = H * F.abre * (dom ? 0.45 : 0.75 + 0.45 * h01(s, 10 + L)) * (muerta ? 0.9 : 1);
      const yE = muerta ? top[1] + H * 0.16 : H * (dom ? 0.93 : 0.62 + 0.24 * h01(s, 20 + L)) - H * F.R * 0.45;
      const S = k === 0 ? [top[0] + ca * F.rt, top[1] * (0.4 + 0.6 * h01(s, 30 + L)), top[2] + sa * F.rt] : top.slice();
      const C = [S[0] + ca * reach * (muerta ? 0.75 : 0.55) + 0.3 * Math.cos(az + 1.6) * h01(s, 40 + L),
        S[1] + (yE - S[1]) * (muerta ? 0.75 : 0.32), S[2] + sa * reach * (muerta ? 0.75 : 0.55) + 0.3 * Math.sin(az + 1.6) * h01(s, 40 + L)];
      const E = [S[0] + ca * reach, yE, S[2] + sa * reach];
      const r0 = F.rt * (k === 0 ? 0.62 : dom ? 0.72 : 0.58) * (muerta ? 0.8 : 1);
      guias.push({ S, C, E, r0, muerta, az });
      if (muerta) continue;
      for (let m = 0; m < F.nc; m++) {
        const u = m === F.nc - 1 ? 1 : 0.45 + (0.5 / (F.nc - 1)) * m + 0.06 * h01(s, 50 + L * 7 + m), at = bez(S, C, E, u);
        const lado = m === F.nc - 1 ? 0 : (m % 2 ? 1 : -1) * (1.2 + 0.5 * h01(s, 60 + L * 7 + m));
        const R = H * F.R * (0.75 + 0.45 * h01(s, 70 + L * 7 + m)) * (u === 1 ? 1.12 : 0.85);
        const d = [Math.cos(az + lado), 0, Math.sin(az + lado)], sal = u === 1 ? R * 0.15 : R * 0.7;
        const c = [at[0] + d[0] * sal, at[1] + R * (u === 1 ? 0.35 : 0.2), at[2] + d[2] * sal];
        matas.push({ at, c, R, q: c[1] / H, sx: R * (1.05 + 0.3 * h01(s, 80 + L * 7 + m)), sy: R * (0.72 + 0.22 * h01(s, 90 + L * 7 + m)),
          sz: R * (0.9 + 0.3 * h01(s, 100 + L * 7 + m)), rot: TAU * h01(s, 110 + L * 7 + m), sem: s * 1000 + L * 10 + m });
      }
    }
    // en la mata y el viejo, unas matas bajas pegadas al tronco (el follaje que baja casi hasta el suelo)
    const nb = k === 1 ? 1 : 2;
    for (let b = 0; b < nb; b++) {
      const j = k === 0 ? 1 : 3 + b, at = tronco[Math.min(nT, j)].p, az = TAU * h01(s, 120 + b) + 2.1 * b, R = H * F.R * 0.7;
      const c = [at[0] + Math.cos(az) * R * 0.8, at[1] + R * 0.1, at[2] + Math.sin(az) * R * 0.8];
      matas.push({ at, c, R, q: c[1] / H, sx: R * 1.1, sy: R * 0.6, sz: R * 0.95, rot: TAU * h01(s, 130 + b), sem: s * 1000 + 900 + b });
    }
    return { tronco, guias, matas };
  });
  const GR = {};
  PLAN.forEach((pl, k) => {
    const S = ALTO(k).toUpperCase();
    GR[S] = { pivote: [0, 0, 0] };                                             // la raíz: giro, porte y el pedregal del pie
    GR[S + "t"] = { pivote: [0, 0, 0], padre: S };                             // tronco y guías: se recuestan con la ráfaga
    pl.matas.forEach((m, i) => { GR[ALTO(k) + i] = { pivote: m.at.slice(), padre: S + "t" }; });
  });
  // un cilindro de a a b con radios ra (en a) y rb (en b)
  const CYL = (T, a, b, ra, rb, seg) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = Math.max(0.01, d.length());
    return new T.CylinderGeometry(rb, ra, l, seg || 6, 1, false)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
      .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  // geometría desde listas de posiciones y multiplicadores de color (por vértice)
  const GEO = (T, pos, col) => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(col), 3));
    return g;
  };
  // UNA MATA en escamas: un cuerpo grumoso de contorno irregular (de abajo plano y en sombra, de arriba claro) erizado de
  // ramillas en cordón (dos láminas cruzadas de borde en zigzag: las escamas), más claras en la punta. En ejes del objeto.
  function mata(T, m) {
    const pos = [], col = [], s = m.sem, cr = Math.cos(m.rot), sr = Math.sin(m.rot);
    const P = (x, y, z) => [m.c[0] + (x * cr - z * sr), m.c[1] + y, m.c[2] + (x * sr + z * cr)];
    const tri = (a, ka, b, kb, c, kc, dos) => {
      pos.push(...a, ...b, ...c); col.push(ka, ka, ka, kb, kb, kb, kc, kc, kc);
      if (dos) { pos.push(...a, ...c, ...b); col.push(ka, ka, ka, kc, kc, kc, kb, kb, kb); }
    };
    // el cuerpo: tres lóbulos (icosaedros de detalle 2) que se encaraman, cada vértice empujado por su azar (el mismo en
    // los vértices compartidos); abajo planos y en sombra: el contorno de la mata sale irregular, no una bola
    const ico0 = new T.IcosahedronGeometry(1, 2), ico = ico0.index ? ico0.toNonIndexed() : ico0, A = ico.attributes.position.array;
    const LOB = [0, 1, 2].map((l) => {
      const a = TAU * (l / 3 + 0.3 * h01(s, 20 + l)), d = l === 0 ? 0 : 0.42;
      return { o: [Math.cos(a) * d * m.sx, (l === 0 ? 0.12 : -0.08 + 0.2 * h01(s, 23 + l)) * m.sy, Math.sin(a) * d * m.sz],
        k: l === 0 ? 0.72 : 0.5 + 0.12 * h01(s, 26 + l) };
    });
    const cuerpo = (x, y, z, l) => {
      const key = Math.round(x * 97) * 7 + Math.round(y * 89) * 13 + Math.round(z * 83) * 3 + l * 31;
      const f = 0.7 + 0.55 * h01(s, key % 997) + 0.15 * Math.sin(3 * x + 2 * z + s + l);
      const yy = y < 0 ? y * 0.5 : y, L = LOB[l];
      return [L.o[0] + x * m.sx * f * L.k, L.o[1] + yy * m.sy * f * L.k * 1.15, L.o[2] + z * m.sz * f * L.k];
    };
    for (let l = 0; l < 3; l++) for (let i = 0; i < A.length; i += 9) {
      const v = [0, 3, 6].map((o) => cuerpo(A[i + o], A[i + o + 1], A[i + o + 2], l));
      const k = [0, 3, 6].map((o) => (0.42 + 0.6 * (A[i + o + 1] * 0.5 + 0.5)) * (0.82 + 0.3 * h01(s, 300 + i + 50 * l)));
      tri(P(...v[0]), k[0], P(...v[1]), k[1], P(...v[2]), k[2], false);
    }
    // las ramillas en escamas: salen de los lóbulos hacia afuera y se doblan hacia abajo con su peso (las de abajo cuelgan)
    const n = 44 + Math.floor(14 * h01(s, 1));
    for (let j = 0; j < n; j++) {
      const yv = 1 - 2 * (j + 0.5) / n, rr = Math.sqrt(1 - yv * yv), ph = j * 2.39996 + h01(s, 400 + j), L0 = LOB[j % 3];
      let dx = Math.cos(ph) * rr, dy = yv * 0.6 + 0.05, dz = Math.sin(ph) * rr;
      if (yv < -0.25) dy = -0.45 - 0.35 * h01(s, 450 + j);
      const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
      const b0 = [L0.o[0] + dx * m.sx * 0.7 * L0.k, L0.o[1] + dy * m.sy * (dy > 0 ? 0.85 : 0.45) * L0.k, L0.o[2] + dz * m.sz * 0.7 * L0.k];
      const L = m.R * (0.24 + 0.22 * h01(s, 500 + j)), nseg = 4, w0 = m.R * (0.055 + 0.025 * h01(s, 550 + j));
      // dos ejes perpendiculares a la ramilla: un plano casi horizontal y otro casi vertical (la cruz)
      let px = -dz, pz = dx; const pl = Math.hypot(px, pz) || 1; px /= pl; pz /= pl;
      const q1 = [px, 0, pz], q2 = [dy * pz - 0, dz * px - dx * pz, 0 - dy * px];
      const q2l = Math.hypot(...q2) || 1; q2[0] /= q2l; q2[1] /= q2l; q2[2] /= q2l;
      const cae = -(0.25 + 0.25 * h01(s, 560 + j)) * L;
      for (const q of [q1, q2]) {
        for (let g = 0; g < nseg; g++) {
          const f0 = g / nseg, f1 = (g + 1) / nseg, fm = (g + 0.5) / nseg;
          const C = (f) => [b0[0] + dx * L * f, b0[1] + dy * L * f + cae * f * f, b0[2] + dz * L * f];
          const wz = (f, ancho) => w0 * (1 - 0.75 * f) * ancho;
          const c0 = C(f0), c1 = C(f1), cm = C(fm), wm = wz(fm, 1.35), w0b = wz(f0, 0.6);
          const L0 = [c0[0] + q[0] * w0b, c0[1] + q[1] * w0b, c0[2] + q[2] * w0b], R0 = [c0[0] - q[0] * w0b, c0[1] - q[1] * w0b, c0[2] - q[2] * w0b];
          const Lm = [cm[0] + q[0] * wm, cm[1] + q[1] * wm, cm[2] + q[2] * wm], Rm = [cm[0] - q[0] * wm, cm[1] - q[1] * wm, cm[2] - q[2] * wm];
          const k0 = 0.72 + 0.4 * f0 + 0.1 * h01(s, 600 + j), k1 = 0.72 + 0.4 * f1 + 0.1 * h01(s, 600 + j), km = (k0 + k1) / 2;
          // la escama: un rombo por tramo (ancho al medio, angosto en las uniones) → el borde en zigzag
          tri(P(...L0), k0, P(...Lm), km, P(...c1), k1, true);
          tri(P(...L0), k0, P(...c1), k1, P(...Rm), km, true);
          tri(P(...L0), k0, P(...Rm), km, P(...R0), k0, true);
          if (g === nseg - 1) tri(P(...Lm), km, P(...c1), k1 * 1.05, P(...Rm), km, true);
        }
      }
    }
    return GEO(T, pos, col);
  }
  const CERO = [0, 0, 0, 0, 0, 0, 0];
  // pose_param (nombres que el actor admite): `alto` (m, 3–15: < 6 mata, 6–10 arbolito, ≥ 10 viejo; llega a esa altura),
  // `periodo` (s del cabeceo de las matas, 2–8; defecto 3.8) y `fase` (0–1). El viento corre hacia +x del objeto
  const leer = (est) => {
    const q = est && est.pose && typeof est.pose === "object" ? est.pose : {}, nombre = est && typeof est.pose === "string" ? est.pose : q.nombre;
    const num = (v, a, b, d) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
    return { quieto: nombre === "quieto", alto: num(q.alto, 3, 15, null), periodo: num(q.periodo, 2, 8, 3.8), fase: num(q.fase, 0, 1, 0) };
  };
  const formaDe = (p, i, ctx) => {
    if (p.alto !== null) return p.alto < 6 ? 0 : p.alto < 10 ? 1 : 2;
    const h = ctx.hash(i, 961); return h < 0.3 ? 0 : h < 0.7 ? 1 : 2;
  };
  MAQ.OBJETOS.junipero = {
    medidas: { largo_m: 12, ancho_m: 12, alto_m: 12.5 },
    // el gris azulado del junípero (el de la pieza pinaraltura): 0 ese, 1 más azul y hondo, 2 algo oliva (más seco)
    variantes(ctx) {
      const { tonos, lin, COL, ES } = ctx, oscura = ES.modo === 1;
      const v = tonos.verde.clone().lerp(lin(COL.costa), 0.32).lerp(tonos.linea, 0.1).multiplyScalar(oscura ? 1.25 : 0.72);
      return [v.clone(), v.clone().lerp(lin(COL.costa), 0.18).multiplyScalar(0.88), v.clone().lerp(tonos.arena, 0.16).multiplyScalar(1.04)];
    },
    grupos: GR,
    poses: ["mecer", "quieto"],
    pose(t, i, ctx, est) {
      const p = leer(est), G = {}, k = formaDe(p, i, ctx);
      const ph = TAU * (ctx.hash(i, 962) + p.fase), giro = TAU * ctx.hash(i, 963);
      const esc = p.alto === null ? 0.9 + 0.2 * ctx.hash(i, 964) : (p.alto / TOPE[k]) * (0.97 + 0.06 * ctx.hash(i, 964));
      const raf = p.quieto ? 0 : (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(TAU * t / 8.7 + ph)) * (0.6 + 0.4 * Math.sin(TAU * t / 3.9 + 1.7 * ph)));
      const ca = Math.cos(giro), sa = Math.sin(giro);
      const incl = (th, tc) => [th * sa - tc * ca, 0, -th * ca - tc * sa];     // th a favor del viento, tc de través
      PLAN.forEach((pl, kk) => {
        const S = ALTO(kk).toUpperCase(), s = ALTO(kk);
        if (kk !== k) { G[S] = CERO; G[S + "t"] = CERO; pl.matas.forEach((_, j) => { G[s + j] = CERO; }); return; }
        G[S] = [0, giro, 0, 0, 0, 0, esc];
        if (p.quieto) {
          G[S + "t"] = incl(0.0015 * Math.sin(TAU * t / 6.5 + ph), 0);
          pl.matas.forEach((m, j) => { G[s + j] = incl(0.003 * m.q * Math.sin(TAU * t / 5.3 + ph + j), 0); });
          return;
        }
        // el tronco: corto y duro, apenas cede (el arbolito y la mata, un poco más)
        const dureza = kk === 2 ? 0.6 : kk === 1 ? 0.85 : 1;
        const th = raf * dureza * (0.005 + 0.003 * Math.sin(TAU * t / 5.4 + ph));
        const t0 = incl(th, 0.002 * raf * Math.sin(TAU * t / 7.1 + 2.1 * ph));
        G[S + "t"] = [t0[0], 0.004 * raf * Math.sin(TAU * t / 6.3 + ph), t0[2]];
        // cada mata cabecea desde su ramilla: retraso con la altura, la de arriba más; temblor corto de las escamas
        pl.matas.forEach((m, j) => {
          const w = TAU * t / p.periodo - 1.4 * m.q + ph + 0.6 * j, amp = raf * (0.018 + 0.04 * m.q);
          const tr = 0.006 * raf * Math.sin(TAU * t / 0.95 + j * 2.7 + ph);
          const d = incl(amp * (0.5 + 0.5 * Math.sin(w)) + tr, amp * 0.45 * Math.sin(w * 0.85 + j * 1.3));
          G[s + j] = [d[0], 0.03 * raf * Math.sin(w + j), d[2]];
        });
      });
      return G;
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, oscura = ES.modo === 1, P = [];
      const corteza = tonos.linea.clone().lerp(lin(COL.tierra_media), 0.5).multiplyScalar(oscura ? 0.95 : 0.85);   // la de la pieza
      const cortezaO = corteza.clone().multiplyScalar(0.68), fibra = corteza.clone().lerp(tonos.arena, 0.25).multiplyScalar(1.12);
      const muerta = corteza.clone().lerp(tonos.arena, 0.55).lerp(tonos.techo, 0.2).multiplyScalar(oscura ? 1.1 : 1.25);   // pelada, gris
      const roca = tonos.muro.clone().lerp(tonos.arena, 0.3).lerp(tonos.linea, 0.15).multiplyScalar(oscura ? 0.9 : 0.68), rocaO = roca.clone().multiplyScalar(0.78);
      const zacate = tonos.arena.clone().lerp(tonos.verde, 0.28).multiplyScalar(oscura ? 1.05 : 0.95);
      const blanco = new T.Color(1, 1, 1);
      const put = (grupo, geo, color, extra) => P.push(Object.assign({ geo, color, grupo }, extra || {}));
      PLAN.forEach((pl, k) => {
        const F = FORMA[k], S = ALTO(k).toUpperCase(), s = ALTO(k), H = F.H, sem = F.sem;
        // ---- el pie (grupo raíz, no se mece): el cuello con raíces que asoman y se meten, el pedregal seco y las macollas
        const pie = pl.tronco[0];
        put(S, CYL(T, [0, -0.4, 0], [0, 0.35, 0], pie.r * 1.3, pie.r * 1.05, 14), cortezaO);
        const nr = k === 2 ? 6 : 4;
        for (let j = 0; j < nr; j++) {
          const az = TAU * (j + 0.35 * h01(sem, 200 + j)) / nr, R = pie.r * (2.4 + 1.6 * h01(sem, 210 + j)), mid = R * 0.55;
          const a = [0, 0.3, 0], b = [Math.cos(az + 0.25) * mid, 0.12 + 0.1 * h01(sem, 220 + j), Math.sin(az + 0.25) * mid], c = [Math.cos(az) * R, -0.2, Math.sin(az) * R];
          put(S, CYL(T, a, b, pie.r * 0.42, pie.r * 0.28, 7), cortezaO);
          put(S, CYL(T, b, c, pie.r * 0.28, pie.r * 0.08, 6), cortezaO);
          put(S, new T.SphereGeometry(pie.r * 0.29, 7, 5).translate(...b), cortezaO);
        }
        const nP = 4 + k;
        for (let j = 0; j < nP; j++) {
          const az = TAU * h01(sem, 240 + j), d = H * (0.18 + 0.22 * h01(sem, 250 + j)) + 0.6, r = 0.25 + 0.45 * h01(sem, 260 + j) * (j === 0 ? 2 : 1);
          const g = new T.DodecahedronGeometry(r, 0).scale(1.2 + 0.4 * h01(sem, 270 + j), 0.55 + 0.25 * h01(sem, 280 + j), 1)
            .rotateY(TAU * h01(sem, 290 + j)).translate(Math.cos(az) * d, r * 0.18, Math.sin(az) * d);
          put(S, g, j % 2 ? roca : rocaO);
        }
        const nM = 5 + k;
        for (let j = 0; j < nM; j++) {
          const az = TAU * h01(sem, 300 + j), d = H * (0.12 + 0.3 * h01(sem, 310 + j)) + 0.5, cx = Math.cos(az) * d, cz = Math.sin(az) * d;
          for (let h = 0; h < 7; h++) {
            const a2 = TAU * h / 7 + h01(sem, 320 + j * 7 + h), l = 0.35 + 0.3 * h01(sem, 330 + j * 7 + h);
            put(S, CYL(T, [cx, 0, cz], [cx + Math.cos(a2) * l * 0.45, l, cz + Math.sin(a2) * l * 0.45], 0.035, 0.004, 4),
              zacate.clone().multiplyScalar(0.85 + 0.3 * h01(sem, 340 + j * 7 + h)));
          }
        }
        // ---- el tronco (grupo «t»): tramos que se tuercen, nudos en las uniones y fibras de corteza que se enroscan
        const tr = pl.tronco;
        for (let j = 0; j < tr.length - 1; j++) {
          const a = tr[j].p, b = tr[j + 1].p;
          put(S + "t", CYL(T, a, b, tr[j].r, tr[j + 1].r, 14), corteza);
          put(S + "t", new T.SphereGeometry(tr[j + 1].r * 1.05, 12, 8).translate(...b), corteza);
          for (let f = 0; f < 5; f++) {                                            // las fibras: cordones que giran F.gira por tramo
            const t0 = TAU * f / 5 + F.gira * j, t1 = t0 + F.gira;
            const A = [a[0] + Math.cos(t0) * tr[j].r * 0.97, a[1], a[2] + Math.sin(t0) * tr[j].r * 0.97];
            const B = [b[0] + Math.cos(t1) * tr[j + 1].r * 0.97, b[1], b[2] + Math.sin(t1) * tr[j + 1].r * 0.97];
            put(S + "t", CYL(T, A, B, tr[j].r * 0.2, tr[j + 1].r * 0.2, 5), f % 2 ? fibra : cortezaO);
          }
        }
        if (k === 2) {                                                               // el viejo: un nudo grande y una herida pelada
          const n = tr[2].p;
          put(S + "t", new T.SphereGeometry(tr[2].r * 0.55, 10, 7).scale(1, 1.4, 1).translate(n[0] + tr[2].r * 0.85, n[1] - 0.3, n[2]), cortezaO);
          put(S + "t", CYL(T, [tr[1].p[0] - tr[1].r * 0.8, tr[1].p[1], tr[1].p[2] + 0.1], [tr[3].p[0] - tr[3].r * 0.75, tr[3].p[1], tr[3].p[2] + 0.1],
            tr[1].r * 0.35, tr[3].r * 0.25, 6), muerta);
        }
        // ---- las guías: brazos curvos de grueso a fino; la muerta, pelada, con sus puntas secas
        pl.guias.forEach((g, L) => {
          const N = 6;
          for (let j = 0; j < N; j++) {
            const a = bez(g.S, g.C, g.E, j / N), b = bez(g.S, g.C, g.E, (j + 1) / N);
            const ra = g.r0 * (1 - 0.7 * j / N), rb = g.r0 * (1 - 0.7 * (j + 1) / N);
            put(S + "t", CYL(T, a, b, ra, rb, 10), g.muerta ? muerta : corteza);
            put(S + "t", new T.SphereGeometry(rb * 1.02, 8, 6).translate(...b), g.muerta ? muerta : corteza);
          }
          if (g.muerta) {
            for (let j = 0; j < 5; j++) {
              const u = 0.35 + 0.13 * j, a = bez(g.S, g.C, g.E, u), az = g.az + (j % 2 ? 1 : -1) * (0.7 + 0.6 * h01(sem, 400 + j)), l = H * (0.06 + 0.06 * h01(sem, 410 + j));
              put(S + "t", CYL(T, a, [a[0] + Math.cos(az) * l, a[1] + l * (0.5 + 0.6 * h01(sem, 420 + j)), a[2] + Math.sin(az) * l], g.r0 * 0.22, 0.02, 5), muerta);
            }
            const e = g.E, l = H * 0.08;
            put(S + "t", CYL(T, e, [e[0] + Math.cos(g.az) * l, e[1] + l * 0.7, e[2] + Math.sin(g.az) * l], g.r0 * 0.3, 0.015, 5), muerta);
          }
        });
        // ---- las matas: la ramilla que la sostiene (de la guía al cuerpo) y el follaje en escamas
        pl.matas.forEach((m, j) => {
          const g = s + j, rm = Math.max(0.035, m.R * 0.07);
          const mid = [(m.at[0] + m.c[0]) / 2, (m.at[1] + m.c[1]) / 2 - m.R * 0.1, (m.at[2] + m.c[2]) / 2];
          put(g, CYL(T, m.at, mid, rm * 1.3, rm, 7), corteza);
          put(g, CYL(T, mid, m.c, rm, rm * 0.5, 7), corteza);
          for (let b = 0; b < 3; b++) {                                             // ramillas que se abren dentro de la mata
            const az = m.rot + TAU * b / 3, e = [m.c[0] + Math.cos(az) * m.sx * 0.6, m.c[1] + m.sy * (0.15 + 0.2 * b), m.c[2] + Math.sin(az) * m.sz * 0.6];
            put(g, CYL(T, mid, e, rm * 0.7, rm * 0.25, 5), corteza);
          }
          const tono = 0.9 + 0.12 * m.q + 0.1 * h01(m.sem, 7);
          put(g, mata(T, m), blanco.clone().multiplyScalar(tono), { tinte: true, porVertice: true });
        });
      });
      // el color por vértice de la mata es un multiplicador: se multiplica por el de la parte (y la instancia lo tiñe)
      for (const p of P) if (p.porVertice) {
        const c = p.geo.attributes.color.array;
        for (let k = 0; k < c.length; k += 3) { c[k] *= p.color.r; c[k + 1] *= p.color.g; c[k + 2] *= p.color.b; }
      }
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
