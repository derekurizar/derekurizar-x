// Objeto «pinabete» (ficha: pinabete.json): un pinabete (Abies guatemalensis) SUELTO, para ponerlo cerca de la cámara o en
// un parche en primer plano. Lo verificado (INAB, paquete tecnológico forestal del pinabete): copa PIRAMIDAL, regular en los
// jóvenes y de punta más aplanada en los adultos, con las ramas en VERTICILOS (pisos); verde lustroso, no oscuro; crece en
// parches. Concuerda con el pinabete que dibuja `piezas/pinaraltura.js` (fuste recto, pisos de falda en cono de borde
// dentado, la cara de abajo en sombra, la misma mezcla de verde y de corteza).
// En METROS (x adelante, y arriba, z a su derecha); el origen en el suelo, al pie del fuste. Lo dibuja `actor` (quieto en un
// `lugar`) o una pieza con `ctx.flota("pinabete", n, …)`.
//
// Dos formas en el mismo objeto (un objeto no se rehace por instancia): el JOVEN (≈ 16 m, pirámide regular con ramas casi
// hasta el suelo y su guía en la punta) y el ADULTO (≈ 27 m, fuste limpio abajo con muñones de ramas secas, pisos más anchos
// y la punta aplanada). Cada forma es un grupo raíz (giro propio y un ± 8 % de porte por semilla) con su fuste como grupo
// hijo (lo que se inclina con el viento) y un grupo por piso. `pose_param.alto` elige (≥ 21 m adulto, menos joven); sin él, la
// semilla de la instancia (≈ 45 % adultos, como en el escenario).
// Poses: «mecer» (defecto): el árbol se inclina apenas con la ráfaga y cada piso se mece con retraso desde abajo (la ola
// sube por el árbol, la punta se mueve más), con un temblor corto de las puntas; «quieto»: casi inmóvil (respira ≈ 0.1°).
// Puro de t: el viento sale de t, de la semilla y de `pose_param` (`periodo`, `fase`); sopla hacia el +x del objeto (su
// `rumbo`). Sin luces: de noche, solo la silueta (el verde aclarado en el estilo oscuro).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // azar fijo de la geometría
  // las dos formas: alto, pisos, dónde empieza la copa, radio del piso de abajo, radio del fuste
  const FORMA = {
    j: { H: 16, n: 11, h0: 0.1, Rb: 0.25, rt: 0.3, sem: 11 },
    a: { H: 27, n: 13, h0: 0.24, Rb: 0.215, rt: 0.58, sem: 37 },
  };
  // un cilindro de a a b ([x, y, z], metros) con radios ra (en a) y rb (en b)
  const CYL = (T, a, b, ra, rb, seg) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = Math.max(0.01, d.length());
    return new T.CylinderGeometry(rb, ra, l, seg || 6, 1, false)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
      .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  // UN PISO (verticilo): falda en cono de punta arriba y borde dentado (puntas largas que caen y muescas más altas), con
  // flecos de aguja que cuelgan de cada punta y la cara de abajo en sombra. Color por vértice (multiplica el de la instancia).
  function falda(T, cx, cz, yTop, yRim, R, lados, sem) {
    const pos = [], col = [], tri = (a, ka, b, kb, c, kc) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      col.push(ka, ka, ka, kb, kb, kb, kc, kc, kc);
    };
    const alto = yTop - yRim, rim = [], kr = [];
    for (let i = 0; i < 2 * lados; i++) {
      const largo = i % 2 === 0, t = TAU * (i + (h01(sem, 10 + i) - 0.5) * 0.5) / (2 * lados);
      const rr = largo ? R * (0.9 + 0.28 * h01(sem, 40 + i)) : R * (0.66 + 0.1 * h01(sem, 40 + i));
      const y = largo ? yRim - (0.1 + 0.32 * h01(sem, 70 + i)) * alto : yRim + 0.22 * alto;
      rim.push([cx + Math.cos(t) * rr, y, cz + Math.sin(t) * rr]);
      kr.push(largo ? 0.84 + 0.26 * h01(sem, 100 + i) : 0.72);
    }
    const A = [cx, yTop, cz], B = [cx, yRim + 0.4 * alto, cz], N = rim.length;
    for (let i = 0; i < N; i++) {
      const P = rim[i], Q = rim[(i + 1) % N];
      tri(A, 1.08, Q, kr[(i + 1) % N], P, kr[i]);                              // la cara de arriba (lustrosa)
      tri(B, 0.36, P, 0.5, Q, 0.5);                                            // la de abajo, en sombra
    }
    // los flecos: de cada punta larga cuelga una lámina corta de aguja (las dos caras)
    for (let i = 0; i < N; i += 2) {
      const P = rim[i], ux = P[0] - cx, uz = P[2] - cz, l = Math.hypot(ux, uz) || 1, px = -uz / l, pz = ux / l;
      const w = 0.16 * R, cae = (0.18 + 0.16 * h01(sem, 130 + i)) * alto + 0.15;
      const a = [P[0] - ux * 0.22 + px * w, P[1] + 0.05, P[2] - uz * 0.22 + pz * w];
      const b = [P[0] - ux * 0.22 - px * w, P[1] + 0.05, P[2] - uz * 0.22 - pz * w];
      const c = [P[0] - ux * 0.05, P[1] - cae, P[2] - uz * 0.05];
      const k = 0.62 + 0.2 * h01(sem, 160 + i);
      tri(a, 0.9, c, k, b, 0.9); tri(a, 0.9, b, 0.9, c, k);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(col), 3));
    return g;
  }
  // los radios y alturas de cada piso de una forma (igual que en pinaraltura: el adulto aplana la punta)
  function pisos(f) {
    const { H, n } = f, adulto = f === FORMA.a, h0 = H * f.h0, Rb = H * f.Rb, alto0 = adulto ? 0.9 : 1.0, L = [];
    for (let i = 0; i < n; i++) {
      const q = i / n, yRim = h0 + (H * alto0 - h0) * q, paso = (H * alto0 - h0) / n;
      const R = Rb * (adulto ? Math.pow(1 - q, 0.62) * (1 - 0.25 * q) + 0.12 * q : Math.pow(1 - q, 0.95)) + (adulto ? 0.35 : 0.3);
      const yTop = yRim + paso * (adulto && i === n - 1 ? 0.9 : 2.0);
      L.push({ q, yRim, yTop, R });
    }
    return L;
  }
  const GR = {};
  for (const s of ["j", "a"]) {
    const S = s.toUpperCase();
    GR[S] = { pivote: [0, 0, 0] };                                            // la raíz: giro y porte de la instancia
    GR[S + "t"] = { pivote: [0, 0, 0], padre: S };                            // el fuste: se inclina con la ráfaga
    pisos(FORMA[s]).forEach((p, i) => { GR[s + i] = { pivote: [0, p.yRim, 0], padre: S + "t" }; });
  }
  const CERO = [0, 0, 0, 0, 0, 0, 0];
  // pose_param (los nombres que el actor admite): `alto` (m, 12–32: < 21 joven, ≥ 21 adulto, y el árbol llega a esa altura),
  // `periodo` (s de la ola de los pisos, 2–8; defecto 3.4) y `fase` (0–1, desfase propio). El viento corre hacia +x del objeto:
  // un parche con el mismo `rumbo` se mece parejo
  const leer = (est) => {
    const q = est && est.pose && typeof est.pose === "object" ? est.pose : {}, nombre = est && typeof est.pose === "string" ? est.pose : q.nombre;
    const num = (v, a, b, d) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
    return { quieto: nombre === "quieto", alto: num(q.alto, 12, 32, null), periodo: num(q.periodo, 2, 8, 3.4), fase: num(q.fase, 0, 1, 0) };
  };
  MAQ.OBJETOS.pinabete = {
    medidas: { largo_m: 13, ancho_m: 13, alto_m: 27.5 },
    // el verde del pinabete (lustroso, no oscuro): 0 el del escenario, 1 un poco más hondo, 2 el brote nuevo más claro
    variantes(ctx) {
      const { tonos, ES } = ctx, oscura = ES.modo === 1;
      const v = tonos.verde.clone().lerp(tonos.bien, 0.22).lerp(tonos.linea, 0.12).multiplyScalar(oscura ? 1.2 : 0.62);
      return [v.clone(), v.clone().multiplyScalar(0.88), v.clone().lerp(tonos.bien, 0.12).multiplyScalar(1.08)];
    },
    grupos: GR,
    poses: ["mecer", "quieto"],
    pose(t, i, ctx, est) {
      const p = leer(est), G = {}, adulto = p.alto === null ? ctx.hash(i, 951) < 0.45 : p.alto >= 21;
      const ph = TAU * (ctx.hash(i, 952) + p.fase), giro = TAU * ctx.hash(i, 953), porte = 0.92 + 0.16 * ctx.hash(i, 954);
      const esc = p.alto === null ? porte : (p.alto / FORMA[adulto ? "a" : "j"].H) * (0.97 + 0.06 * ctx.hash(i, 954));
      // la ráfaga: dos ondas lentas multiplicadas (sube, se sostiene y cede), entre 0.35 y 1
      const raf = p.quieto ? 0 : (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(TAU * t / 9.3 + ph)) * (0.6 + 0.4 * Math.sin(TAU * t / 4.1 + 1.7 * ph)));
      // el viento en los ejes del fuste (la raíz ya giró `giro`): las inclinaciones van hacia (cos a, sen a) en x, z
      const a = giro, ca = Math.cos(a), sa = Math.sin(a);
      const incl = (th, tc) => [th * sa - tc * ca, 0, -th * ca - tc * sa];   // th a favor del viento, tc de través
      for (const s of ["j", "a"]) {
        const S = s.toUpperCase(), ve = (s === "a") === adulto, L = pisos(FORMA[s]);
        if (!ve) { G[S] = CERO; G[S + "t"] = CERO; L.forEach((_, k) => { G[s + k] = CERO; }); continue; }
        G[S] = [0, giro, 0, 0, 0, 0, esc];
        if (p.quieto) {
          const r = 0.0018 * Math.sin(TAU * t / 6.5 + ph);
          G[S + "t"] = incl(r, 0);
          L.forEach((q, k) => { G[s + k] = incl(0.002 * q.q * Math.sin(TAU * t / 5.2 + ph + k), 0); });
          continue;
        }
        // el fuste: se recuesta a favor del viento con la ráfaga y oscila alrededor (≈ 0.3–0.8°)
        const th = raf * (0.006 + 0.004 * Math.sin(TAU * t / 5.6 + ph));
        const t0 = incl(th, 0.0025 * raf * Math.sin(TAU * t / 7.3 + 2.1 * ph));
        G[S + "t"] = [t0[0], 0.006 * raf * Math.sin(TAU * t / 6.8 + ph), t0[2]];
        // cada piso: la ola sube por el árbol (retraso con la altura), la punta se mueve más; temblor corto de las puntas
        L.forEach((q, k) => {
          const w = TAU * t / p.periodo - 1.5 * q.q + ph, amp = raf * (0.012 + 0.03 * q.q);
          const tr = 0.004 * raf * Math.sin(TAU * t / 1.15 + k * 2.3 + ph);
          const d = incl(amp * (0.55 + 0.45 * Math.sin(w)) + tr, amp * 0.35 * Math.sin(w * 0.8 + k * 0.9));
          G[s + k] = [d[0], 0.01 * raf * Math.sin(w + k), d[2]];
        });
      }
      return G;
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, oscura = ES.modo === 1, P = [];
      const corteza = tonos.linea.clone().lerp(lin(COL.costa), 0.25).multiplyScalar(oscura ? 0.9 : 0.7);    // la del escenario
      const cortezaO = corteza.clone().multiplyScalar(0.72), seca = corteza.clone().lerp(lin(COL.tierra_media), 0.3);
      const blanco = new T.Color(1, 1, 1);
      const put = (grupo, geo, color, extra) => P.push(Object.assign({ geo, color, grupo }, extra || {}));
      for (const s of ["j", "a"]) {
        const f = FORMA[s], S = s.toUpperCase(), H = f.H, rt = f.rt, adulto = s === "a", L = pisos(f);
        const tope = H * (adulto ? 0.9 : 0.97);
        // la raíz: el cuello del fuste y 5–6 aletas que se abren y entran al suelo (no giran con el viento)
        put(S, CYL(T, [0, -0.6, 0], [0, 0.9, 0], rt * 1.35, rt * 1.08, 14), cortezaO);
        const na = adulto ? 6 : 5;
        for (let k = 0; k < na; k++) {
          const az = TAU * (k + 0.3 * h01(f.sem, k)) / na, R = rt * (2.2 + 0.8 * h01(f.sem, 10 + k));
          put(S, CYL(T, [0, 0.75, 0], [Math.cos(az) * R, -0.25, Math.sin(az) * R], rt * 0.42, rt * 0.12, 6), cortezaO);
        }
        // el fuste: recto, de grueso a fino, en dos tramos (el de abajo con anillos de corteza en el adulto)
        put(S + "t", CYL(T, [0, 0.8, 0], [0, H * 0.32, 0], rt * 1.08, rt * 0.78, 14), corteza);
        put(S + "t", CYL(T, [0, H * 0.32, 0], [0, tope, 0], rt * 0.78, rt * 0.12, 12), corteza);
        if (adulto) {
          for (let k = 0; k < 4; k++) {
            const y = H * (0.05 + 0.045 * k);
            put(S + "t", new T.TorusGeometry(rt * (1.04 - 0.05 * k), 0.035, 4, 14).rotateX(Math.PI / 2).translate(0, y, 0), cortezaO);
          }
          // muñones de ramas secas en el fuste limpio, en sus propios verticilos
          for (let k = 0; k < 7; k++) {
            const y = H * (0.09 + 0.15 * h01(f.sem, 30 + k)), az = TAU * h01(f.sem, 40 + k), l = 0.6 + 1.1 * h01(f.sem, 50 + k);
            const r0 = rt * (1.0 - y / H);
            put(S + "t", CYL(T, [Math.cos(az) * r0 * 0.8, y, Math.sin(az) * r0 * 0.8], [Math.cos(az) * (r0 + l), y - 0.25 * l, Math.sin(az) * (r0 + l)], 0.07, 0.025, 5), seca);
          }
        } else {
          // la guía (el brote de arriba del joven): una espiga fina y su último verticilo de yemas
          put(S + "t", CYL(T, [0, tope, 0], [0, H * 1.045, 0], 0.09, 0.015, 8), blanco.clone().multiplyScalar(0.95), { tinte: true });
          for (let k = 0; k < 4; k++) {
            const az = TAU * k / 4 + 0.4;
            put(S + "t", CYL(T, [0, tope - 0.1, 0], [Math.cos(az) * 0.55, tope + 0.15, Math.sin(az) * 0.55], 0.035, 0.012, 5), blanco.clone().multiplyScalar(0.9), { tinte: true });
          }
        }
        // los pisos: falda dentada y, debajo, las ramas del verticilo que salen del fuste
        L.forEach((q, i) => {
          const sem = f.sem * 100 + i, cx = (h01(sem, 1) - 0.5) * 0.18, cz = (h01(sem, 2) - 0.5) * 0.18;
          const lados = q.R > 3 ? 13 : q.R > 1.6 ? 11 : 8;
          put(s + i, falda(T, cx, cz, q.yTop, q.yRim, q.R, lados, sem), blanco.clone().multiplyScalar(0.92 + 0.1 * q.q + 0.08 * h01(sem, 3)),
            { tinte: true, porVertice: true });
          const nr = q.R > 1.2 ? 5 + Math.floor(2 * h01(sem, 4)) : 0, r0 = rt * (1 - q.yRim / H) * 0.85;
          for (let k = 0; k < nr; k++) {
            const az = TAU * (k + 0.4 * h01(sem, 20 + k)) / nr, l = q.R * (0.72 + 0.15 * h01(sem, 30 + k));
            put(s + i, CYL(T, [Math.cos(az) * r0, q.yRim + 0.25, Math.sin(az) * r0], [Math.cos(az) * l, q.yRim - 0.05 - 0.04 * l, Math.sin(az) * l],
              Math.max(0.03, 0.05 + 0.012 * q.R), 0.025, 5), corteza);
          }
        });
      }
      // el color por vértice de la falda es un multiplicador: se multiplica por el de la parte (aquí, por instancia)
      for (const p of P) if (p.porVertice) {
        const c = p.geo.attributes.color.array;
        for (let k = 0; k < c.length; k += 3) { c[k] *= p.color.r; c[k + 1] *= p.color.g; c[k + 2] *= p.color.b; }
      }
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
