// Objeto «helechoarborescente» (ficha: helechoarborescente.json): un helecho arborescente suelto (los «chipes» del bosque
// nuboso; genérico, sin especie). En METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, al pie del
// tronco). Lo dibuja `actor` (quieto en un `lugar`) para ponerlo en primer plano en la ladera, entre la niebla.
//
// Lo que se ve: un TRONCO delgado y fibroso (la base ensanchada por el manto de raíces, las cicatrices de las hojas en
// espiral, manchas de musgo), de 3 a 6 m; la CORONA arriba: de 8 a 16 FRONDAS largas (2.3–3 m) que salen hacia arriba y se
// arquean hasta colgar, cada una con su raquis y sus pinnas en peine (bipinnadas: el borde lobulado), más cortas hacia la
// base y la punta; en el centro, los BÁCULOS (las frondas nuevas enrolladas) y, bajo la corona, una falda de frondas secas.
// Como un objeto no se rehace por instancia, la altura y el número de frondas salen de la POSE: el tronco son una base fija
// de 3 m y seis tramos de 0.5 m (grupos) que se muestran o se esconden; la corona (grupo) sube a la punta del tronco; cada
// fronda es un grupo hijo de la corona (su rumbo en el ángulo áureo, su caída por edad) y su MITAD DE AFUERA es otro grupo
// hijo que se dobla aparte: la fronda se curva con el viento, no gira como una tabla.
//
// Poses: «mecer» (por defecto: el viento en ráfagas, puro de t, las frondas del lado del viento suben y las de sotavento
// caen, la punta flamea y se tuerce) y «quieto». `pose_param` (números): alto = el tronco (3–6 m; sin él, 3.4–5.6 por la
// semilla), pila = cuántas frondas (8–16; sin él, 11–15), alcance = la fuerza del viento (0–1, defecto 0.5),
// periodo = los segundos de un vaivén (2–12, defecto 5.2). (Los nombres son los que el actor deja pasar en `pose_param`.)
// Sin luces: de noche, solo la silueta (el verde aclarado en el estilo oscuro para que se lea).
(function (MAQ) {
  const NF = 16, NS = 4, NE = 6, BASE = 3.0, PASO = 0.5, AUREO = 2.39996;
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // azar fijo de la geometría
  const CYL = (T, a, b, ra, rb, seg) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = Math.max(0.005, d.length());
    return new T.CylinderGeometry(rb, ra, l, seg || 8, 1, false)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
      .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  // triángulos sueltos → una geometría de dos caras (la hoja se ve por arriba y por abajo)
  const LAMINA = (T, tri) => {
    const a = [];
    for (let i = 0; i < tri.length; i += 3) { const p = tri[i], q = tri[i + 1], r = tri[i + 2]; a.push(...p, ...q, ...r, ...p, ...r, ...q); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(a), 3)); return g;
  };
  const add = (p, q, k) => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];
  const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // UNA FRONDA a lo largo de +x desde el origen (la corona): el raquis es una cúbica en el plano xy que sube ≈ 52° y se
  // arquea hasta colgar; las pinnas salen a los dos lados (±z), adelantadas y caídas, con el borde en peine. Devuelve las
  // partes de la mitad de adentro y la de afuera (corte en u = CORTE) y el punto del corte (el pivote de la de afuera).
  const CORTE = 0.5;
  // los puntos de control del raquis (m): sube ≈ 50°, se abre casi horizontal y la punta cae apenas (la seca, del todo)
  const CP = (L, seca) => [[0.06, 0.02], [0.36 * L, 0.44 * L], [0.76 * L, 0.34 * L], [0.99 * L, (seca ? -0.3 : 0.04) * L]];
  const LARGO = (k) => 2.5 + 0.8 * h01(k, 1);
  function fronda(T, L, k, c, seca) {
    const [P0, P1, P2, P3] = CP(L, seca);
    const B = (u) => { const v = 1 - u; return [0, 1].map((j) => v * v * v * P0[j] + 3 * v * v * u * P1[j] + 3 * v * u * u * P2[j] + u * u * u * P3[j]).concat([0]); };
    const D = (u) => { const v = 1 - u; return nrm([0, 1].map((j) => 3 * v * v * (P1[j] - P0[j]) + 6 * v * u * (P2[j] - P1[j]) + 3 * u * u * (P3[j] - P2[j])).concat([0])); };
    const dentro = [], fuera = [], triD = [], triF = [];
    // el raquis: grueso y oscuro (escamoso) en la base del estípite, verde y fino hacia la punta
    const NR = 14;
    for (let m = 0; m < NR; m++) {
      const u0 = m / NR, u1 = (m + 1) / NR, r0 = 0.034 - 0.026 * u0, r1 = 0.034 - 0.026 * u1;
      (u0 < CORTE ? dentro : fuera).push({ geo: CYL(T, B(u0), B(u1), r0, r1, 8), color: u0 < 0.2 ? c.estipe : c.raquis });
    }
    // las escamas del estípite: unos bultos oscuros en el tramo sin hojas
    if (!seca) for (let j = 0; j < 4; j++) { const p = B(0.03 + 0.045 * j); dentro.push({ geo: new T.IcosahedronGeometry(0.03, 0).scale(1.4, 0.8, 1).translate(p[0], p[1] + 0.015, (j % 2 ? 1 : -1) * 0.022), color: c.escama }); }
    // las pinnas
    const NP = seca ? 14 : 32, PM = (seca ? 0.11 : 0.21) * L, WM = (seca ? 0.02 : 0.062) * L;
    for (let j = 0; j < NP; j++) {
      const u = 0.2 + (0.78 * (j + 0.5)) / NP, base = B(u), t = D(u), up = [-t[1], t[0], 0];
      const forma = Math.pow(Math.sin(Math.PI * Math.min(1, (u - 0.17) / 0.86)), 0.75) * (1 - 0.35 * u);
      const lp = PM * forma * (0.9 + 0.2 * h01(k, 300 + j)), wp = WM * (0.55 + 0.45 * forma);
      const tri = u < CORTE ? triD : triF;
      for (const sg of [1, -1]) {
        // la pinna: adelantada 30° hacia la punta, caída (más en las secas) y alternada apenas entre los lados
        const caida = seca ? 0.55 : 0.18 + 0.1 * u, d = nrm([t[0] * 0.5 + up[0] * -caida, t[1] * 0.5 + up[1] * -caida, sg * 0.87]);
        const e = nrm(cruz(up, d)), o = add(base, t, sg > 0 ? 0 : 0.012), n = 9;
        let prev = null;
        for (let m = 0; m <= n; m++) {
          const s = m / n, w = wp * Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.08 + 0.92 * s)), 0.7) * (m % 2 ? 0.62 : 1) * (1 - 0.55 * s);
          const cc = add(add(o, d, lp * s), up, -lp * 0.28 * s * s + (seca ? -lp * 0.25 * s : 0));   // la pinna se curva hacia abajo
          const lomo = add(cc, up, w * 0.18), a = add(cc, e, w / 2), b = add(cc, e, -w / 2);
          if (prev) tri.push(prev[0], prev[1], lomo, prev[1], a, lomo, prev[0], lomo, prev[2], prev[2], lomo, b);
          prev = [lomo, a, b];
        }
      }
    }
    const col = seca ? c.seca : null;
    if (triD.length) dentro.push(seca ? { geo: LAMINA(T, triD), color: col } : { geo: LAMINA(T, triD), color: c.hoja(0.86), tinte: true });
    if (triF.length) fuera.push(seca ? { geo: LAMINA(T, triF), color: col } : { geo: LAMINA(T, triF), color: c.hoja(1.04), tinte: true });
    return { dentro, fuera, corte: B(CORTE) };
  }

  // el tronco: un tramo de a0 a a1 (m) de radio r0 → r1, con cicatrices de hojas en espiral (óvalos en relieve)
  function tramo(T, y0, y1, r0, r1, c, P, sem) {
    P.push({ geo: new T.CylinderGeometry(r1, r0, y1 - y0, 14, 2).translate(0, (y0 + y1) / 2, 0), color: c.tronco });
    const n = Math.max(1, Math.round((y1 - y0) / 0.085));
    for (let j = 0; j < n; j++) {
      const y = y0 + (j + 0.5) * ((y1 - y0) / n), a = (sem * 7 + j) * AUREO, r = r0 + (r1 - r0) * ((y - y0) / (y1 - y0));
      P.push({ geo: new T.IcosahedronGeometry(0.03, 0).scale(1.25, 1.9, 0.55).rotateY(-a + Math.PI / 2).translate(r * Math.cos(a), y, -r * Math.sin(a)),
        color: j % 3 === 0 ? c.cicatriz2 : c.cicatriz });
    }
  }

  const leer = (est, ctx, i) => {
    const q = est && est.pose, o = q && typeof q === "object" ? q : {}, nombre = typeof q === "string" ? q : o.nombre;
    const c = (v, a, b, d) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
    return {
      H: c(o.alto, 3, 6, 3.4 + 2.2 * ctx.hash(i, 951)),
      N: Math.round(c(o.pila, 8, NF, 11 + Math.floor(5 * ctx.hash(i, 952)))),
      V: nombre === "quieto" ? 0 : c(o.alcance, 0, 1, 0.5),
      Tp: c(o.periodo, 2, 12, 5.2),
    };
  };

  const GR = { fuste: { pivote: [0, 0, 0] }, corona: { pivote: [0, BASE, 0], padre: "fuste" } };
  for (let j = 0; j < NE; j++) GR["e" + j] = { pivote: [0, BASE, 0], padre: "fuste" };
  const CORTES = [];   // el pivote de la mitad de afuera de cada fronda (en el marco de la fronda, sin girar)
  for (let k = 0; k < NF; k++) {
    const [P0, P1, P2, P3] = CP(LARGO(k), false), u = CORTE, v = 1 - u;
    const x = v * v * v * P0[0] + 3 * v * v * u * P1[0] + 3 * v * u * u * P2[0] + u * u * u * P3[0], y = v * v * v * P0[1] + 3 * v * v * u * P1[1] + 3 * v * u * u * P2[1] + u * u * u * P3[1];
    CORTES.push([x, BASE + y, 0]);
    GR["f" + k] = { pivote: [0, BASE, 0], padre: "corona" };
    GR["g" + k] = { pivote: CORTES[k], padre: "f" + k };
  }
  const CERO = [0, 0, 0, 0, 0, 0, 0];

  MAQ.OBJETOS.helechoarborescente = {
    medidas: { largo_m: 6.4, ancho_m: 6.4, alto_m: 6.6 },
    // el verde de las frondas: 0 fresco, 1 más oscuro (sombra del bosque), 2 algo amarillento (frondas viejas al sol)
    variantes(ctx) {
      const { tonos, lin, COL, ES } = ctx, s = ES.modo === 1 ? 2.0 : 1.08;
      const v = tonos.verde.clone().lerp(tonos.campo2 || tonos.verde, 0.2).multiplyScalar(s);
      return [v.clone(), v.clone().multiplyScalar(0.8), v.clone().lerp(lin(COL.tierra_media), 0.22).multiplyScalar(1.06)];
    },
    grupos: GR,
    poses: ["mecer", "quieto"],
    pose(t, i, ctx, est) {
      const { H, N, V, Tp } = leer(est, ctx, i), G = {}, ph = 2 * Math.PI * ctx.hash(i, 953);
      // el tronco se inclina un poco (en la ladera), siempre igual; con viento, apenas
      const inc = 0.035 + 0.045 * ctx.hash(i, 954), az = 2 * Math.PI * ctx.hash(i, 955);
      const w0 = (2 * Math.PI * t) / Tp + ph, rafaga = 0.62 + 0.38 * Math.sin((2 * Math.PI * t) / 8.3 + ph * 1.7) * Math.sin((2 * Math.PI * t) / 3.1 + ph);
      G.fuste = [inc * Math.cos(az) + V * 0.004 * Math.sin(w0), 0, inc * Math.sin(az) + V * 0.005 * Math.sin(w0 + 0.7), 0, 0, 0];
      // los tramos de 0.5 m sobre la base de 3 m: tantos como pide la altura; el último baja para cerrar justo en H
      const sobra = H - BASE;
      for (let j = 0; j < NE; j++) G["e" + j] = j * PASO < sobra - 1e-3 ? [0, 0, 0, 0, Math.min(0, sobra - (j + 1) * PASO), 0, 1] : CERO;
      // la corona: en la punta del tronco; con el viento, se mece en ráfagas
      G.corona = [V * 0.02 * rafaga * Math.sin(w0 * 1.1), 0, V * 0.026 * rafaga * Math.sin(w0 + 1.2), 0, sobra, 0];
      const giro = 2 * Math.PI * ctx.hash(i, 956), vdir = 2 * Math.PI * ctx.hash(i, 957);
      for (let k = 0; k < NF; k++) {
        if (k >= N) { G["f" + k] = CERO; G["g" + k] = CERO; continue; }
        // rumbo en el ángulo áureo; las de índice alto, más viejas: más bajas y caídas; las nuevas, más paradas y cortas
        const r = N > 1 ? k / (N - 1) : 0.5, yaw = giro + k * AUREO, hk = ctx.hash(i * 31 + k, 958);
        const caida = 0.16 - 0.44 * r + 0.1 * (hk - 0.5), esc = (0.82 + 0.22 * Math.min(1, r * 1.6)) * (0.94 + 0.1 * ctx.hash(i * 31 + k, 959));
        // el viento: de un rumbo fijo; la fronda que lo recibe de frente se levanta, la de sotavento cae; ráfagas y aleteo
        const frente = Math.cos(yaw - vdir), w = w0 - 0.35 * Math.cos(yaw - vdir) + 0.4 * hk;
        const sube = V * rafaga * (0.05 * frente + 0.045 * Math.sin(w) + 0.018 * Math.sin(2.6 * w + k));
        G["f" + k] = [0, yaw, caida + sube, 0, 0, 0, esc];
        // la mitad de afuera: se dobla más y se tuerce sobre su eje (la punta flamea)
        G["g" + k] = [V * rafaga * (0.09 * Math.sin(1.7 * w + k) + 0.05 * frente), 0, V * rafaga * (0.07 * Math.sin(w - 0.9) + 0.03 * Math.sin(3.1 * w + 2 * k)) - 0.05 * r, 0, 0, 0];
      }
      return G;
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, oscuro = ES.modo === 1, P = [], blanco = new T.Color(1, 1, 1);
      const pardo = tonos.linea.clone().lerp(tonos.muro, 0.5).lerp(lin(COL.tierra_media), 0.3);
      const c = {
        tronco: pardo.clone().multiplyScalar(oscuro ? 1.25 : 0.62),
        cicatriz: pardo.clone().multiplyScalar(oscuro ? 1.6 : 0.9), cicatriz2: pardo.clone().multiplyScalar(oscuro ? 0.9 : 0.42),
        raiz: pardo.clone().multiplyScalar(oscuro ? 1.0 : 0.45),
        musgo: tonos.verde.clone().lerp(lin(COL.tierra_media), 0.1).multiplyScalar(oscuro ? 1.7 : 0.95),
        estipe: pardo.clone().lerp(tonos.verde, 0.25).multiplyScalar(oscuro ? 1.3 : 0.6),
        escama: lin(COL.tierra_media).lerp(pardo, 0.5).multiplyScalar(oscuro ? 1.3 : 0.75),
        raquis: tonos.verde.clone().lerp(pardo, 0.35).multiplyScalar(oscuro ? 1.6 : 0.9),
        seca: lin(COL.tierra_media).lerp(pardo, 0.45).multiplyScalar(oscuro ? 1.35 : 0.8),
        baculo: lin(COL.tierra_media).lerp(tonos.verde, 0.35).multiplyScalar(oscuro ? 1.5 : 0.92),
        hoja: (f) => blanco.clone().multiplyScalar(f),
      };
      const g = (grupo, q) => q.forEach((p) => { p.grupo = grupo; P.push(p); });
      // EL FUSTE (base de 3 m): ensanchado abajo por el manto de raíces fibrosas, cicatrices en espiral, musgo
      const fu = [];
      tramo(T, 0, 0.9, 0.2, 0.15, c, fu, 1); tramo(T, 0.9, 2.0, 0.15, 0.125, c, fu, 2); tramo(T, 2.0, BASE + 0.02, 0.125, 0.115, c, fu, 3);
      for (let j = 0; j < 22; j++) {   // las raíces adventicias: hebras que bajan pegadas al tronco y se abren en el suelo
        const a = (j / 22) * 2 * Math.PI + 0.3 * h01(j, 5), y = 0.45 + 0.9 * h01(j, 6), r = 0.16 + 0.05 * h01(j, 7), R = 0.26 + 0.14 * h01(j, 8);
        fu.push({ geo: CYL(T, [r * 0.8 * Math.cos(a), y, r * 0.8 * Math.sin(a)], [r * Math.cos(a), y * 0.45, r * Math.sin(a)], 0.018, 0.024, 5), color: c.raiz });
        fu.push({ geo: CYL(T, [r * Math.cos(a), y * 0.45, r * Math.sin(a)], [R * Math.cos(a + 0.1), -0.05, R * Math.sin(a + 0.1)], 0.024, 0.03, 5), color: c.raiz });
      }
      fu.push({ geo: new T.CylinderGeometry(0.22, 0.32, 0.22, 14).translate(0, 0.08, 0), color: c.raiz });   // el pie
      for (let j = 0; j < 7; j++) {   // el musgo: manchas pegadas al tronco, más del lado de la sombra
        const a = 2.4 + 1.6 * h01(j, 11), y = 0.35 + 2.4 * h01(j, 12), r = y < 0.9 ? 0.17 : 0.13, s = 0.07 + 0.05 * h01(j, 13);
        fu.push({ geo: new T.IcosahedronGeometry(s, 1).scale(0.7, 1.6, 1.3).rotateY(-a).translate(r * Math.cos(a), y, -r * Math.sin(a)), color: c.musgo.clone().multiplyScalar(0.85 + 0.3 * h01(j, 14)) });
      }
      g("fuste", fu);
      // LOS TRAMOS de 0.5 m (de 3 a 6 m), cada uno con sus cicatrices
      for (let j = 0; j < NE; j++) { const q = []; tramo(T, BASE + j * PASO - 0.01, BASE + (j + 1) * PASO + 0.01, 0.115, 0.112, c, q, 10 + j); g("e" + j, q); }
      // LA CORONA: el cogollo, los báculos que se desenrollan, la falda de frondas secas
      const co = [];
      co.push({ geo: new T.IcosahedronGeometry(0.17, 2).scale(1, 0.75, 1).translate(0, BASE + 0.05, 0), color: c.escama });
      for (let j = 0; j < 3; j++) {
        const a = j * 2.1 + 0.4, x = 0.07 * Math.cos(a), z = 0.07 * Math.sin(a), hb = 0.32 + 0.12 * j;
        co.push({ geo: CYL(T, [x * 0.5, BASE + 0.05, z * 0.5], [x, BASE + hb, z], 0.022, 0.017, 6), color: c.baculo });
        co.push({ geo: new T.TorusGeometry(0.065 + 0.012 * j, 0.022, 6, 16, 1.65 * Math.PI).rotateZ(-0.5 * Math.PI).rotateY(-a).translate(x + 0.06 * Math.cos(a), BASE + hb + 0.03, z + 0.06 * Math.sin(a)), color: c.baculo });
        co.push({ geo: new T.TorusGeometry(0.03, 0.017, 6, 12, 1.5 * Math.PI).rotateY(-a).translate(x + 0.07 * Math.cos(a), BASE + hb + 0.04, z + 0.07 * Math.sin(a)), color: c.baculo });
      }
      for (let j = 0; j < NS; j++) {   // las frondas secas cuelgan pegadas al tronco
        const s = fronda(T, 1.5 + 0.3 * h01(j, 21), 40 + j, c, true), yaw = j * (2 * Math.PI / NS) + 0.6, caida = -1.0 - 0.25 * h01(j, 22);
        s.dentro.concat(s.fuera).forEach((p) => { p.geo.rotateZ(caida).rotateY(yaw).translate(0, BASE - 0.05, 0); co.push(p); });
      }
      g("corona", co);
      // LAS FRONDAS: cada una en dos mitades (la de afuera se dobla aparte)
      for (let k = 0; k < NF; k++) {
        const f = fronda(T, LARGO(k), k, c, false);
        f.dentro.forEach((p) => p.geo.translate(0, BASE, 0)); f.fuera.forEach((p) => p.geo.translate(0, BASE, 0));
        g("f" + k, f.dentro); g("g" + k, f.fuera);
      }
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
