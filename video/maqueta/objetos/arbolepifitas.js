// Objeto «arbolepifitas» (ficha: arbolepifitas.json): UN árbol de bosque nuboso para el primer plano, sin especie: tronco
// con contrafuertes y musgo (más verde abajo), ramas casi horizontales cargadas de epífitas genéricas —musgo en el lomo,
// rosetas tipo bromelia, orquídeas sin especie (hojas en cinta y una vara arqueada de flores pálidas), helechos chicos— y
// musgo colgante en barbas bajo las ramas; la copa en grumos planos en la punta de cada rama. Sin fauna. Lo verificado
// (visual-nuboso-h01): epífitas abundantes —bromelias, orquídeas, musgos y helechos— en ramas y troncos.
// En METROS (x adelante, y arriba, z a su derecha); el origen en el suelo, al pie del tronco. Lo dibuja `actor` (quieto) o
// cualquier pieza con ctx.flota.
//
// TRES FORMAS DE COPA (pose_param `pila`; sin ella, una por semilla): 1 PARASOL (ramas largas y planas, copa ancha),
// 2 ALTA (fuste largo, ramas que suben, copa en pisos) y 3 VIEJA (tronco grueso y bajo, brazos largos y horizontales, copa
// rala y las ramas muy cargadas). `carga` (0–1) dice cuánta carga se ve (sin él, la de su forma: 0.75, 0.6, 1); lo que
// sobra va a escala 0 en tres pisos (e1, e2 y las barbas por turno). La pose «gotear» suelta gotas de neblina de la punta de
// las barbas (h02: la neblina que la vegetación intercepta). Cada forma es un grupo (t·) con sus hijos: copa (c·), pisos de
// epífitas (e·_1, e·_2), cada barba (b·_j) y cada gota (g·_j); la pose apaga las formas que no son.
// POSES: «mecer» (defecto) = las barbas se mecen (≈ 4°, cada una a su ritmo, con una racha que recorre el árbol) y la copa
// apenas (≈ 0.8°); «gotear» = «mecer» con las gotas; «quieto» (o `quieto: 1`) = nada se mueve. Todo puro de t (la semilla del actor desfasa el viento).
// Sin luces propias: de noche, la silueta con los verdes aclarados en el estilo oscuro.
(function (MAQ) {
  const NF = 3, NBARBA = 16, NGOTA = 8;
  const DENS = [0.75, 0.6, 1.0];
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // azar fijo de la geometría
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const bez = (p0, p1, p2, u) => [0, 1, 2].map((c) => (1 - u) * (1 - u) * p0[c] + 2 * (1 - u) * u * p1[c] + u * u * p2[c]);

  // ---- EL ESQUELETO de cada forma (sin THREE: de aquí salen también los pivotes de los grupos)
  const FORMA = [
    { H: 8.6, r0: 0.4, r1: 0.24, nb: 6, h0: 5.2, h1: 8.0, L0: 3.6, L1: 4.8, sube: 0.9, copa: 1.0, lean: [0.25, 0.15] },   // parasol
    { H: 11.2, r0: 0.36, r1: 0.2, nb: 7, h0: 5.0, h1: 10.4, L0: 2.4, L1: 3.6, sube: 1.8, copa: 0.85, lean: [-0.2, 0.25] }, // alta
    { H: 7.0, r0: 0.58, r1: 0.34, nb: 5, h0: 4.4, h1: 6.6, L0: 4.2, L1: 5.4, sube: 0.5, copa: 0.6, lean: [0.35, -0.2] },  // vieja
  ];
  const SK = FORMA.map((F, f) => {
    const top = [F.lean[0], F.H, F.lean[1]], eje = (h) => [F.lean[0] * (h / F.H) * (h / F.H), h, F.lean[1] * (h / F.H) * (h / F.H)];
    const rad = (h) => F.r0 + (F.r1 - F.r0) * Math.min(1, h / F.H);
    const ramas = [];
    for (let j = 0; j < F.nb; j++) {
      const az = (j / F.nb) * 2 * Math.PI + (h01(f * 31 + j, 1) - 0.5) * 0.7, h = F.h0 + (F.h1 - F.h0) * ((j * 0.618 + h01(f, j + 2) * 0.3) % 1);
      const L = F.L0 + (F.L1 - F.L0) * h01(f * 31 + j, 3) * (f === 1 ? 1 - 0.35 * (h - F.h0) / (F.h1 - F.h0) : 1), d = [Math.cos(az), 0, Math.sin(az)];
      const p0 = eje(h), sube = F.sube * (0.6 + 0.6 * h01(f * 31 + j, 4));
      const p1 = add(add(p0, d, L * 0.5), [0, 1, 0], sube * 0.15 - (f === 2 ? 0.25 : 0)), p2 = add(add(p0, d, L), [0, 1, 0], sube);
      const r0 = rad(h) * (f === 2 ? 0.62 : 0.5), r1 = r0 * 0.35;
      // la horqueta: a 60 % sale una rama hija que se abre y sube más
      const a2 = az + (j % 2 ? 0.7 : -0.7), d2 = [Math.cos(a2), 0, Math.sin(a2)], q0 = bez(p0, p1, p2, 0.6), L2 = L * 0.48;
      const hija = { p0: q0, p1: add(add(q0, d2, L2 * 0.5), [0, 1, 0], 0.35), p2: add(add(q0, d2, L2), [0, 1, 0], 0.9 + sube * 0.4), r0: r0 * 0.55, r1: r0 * 0.25 };
      ramas.push({ p0, p1, p2, r0, r1, az, L, hija });
    }
    // las barbas: bajo las ramas (en su vientre), repartidas por las ramas y su largo; las gotas, en la punta de algunas
    const barbas = [];
    for (let j = 0; j < NBARBA; j++) {
      const R = ramas[j % F.nb], hijo = j >= F.nb * 2 && R.hija, B = hijo ? R.hija : R;
      const u = hijo ? 0.35 + 0.4 * h01(f * 53 + j, 5) : (j < F.nb ? 0.28 + 0.2 * h01(f * 53 + j, 6) : 0.55 + 0.3 * h01(f * 53 + j, 7));
      const q = bez(B.p0, B.p1, B.p2, u), r = B.r0 + (B.r1 - B.r0) * u;
      const L = (f === 2 ? 1.6 : 1.1) + 1.4 * h01(f * 53 + j, 8);
      barbas.push({ piv: [q[0], q[1] - r * 0.8, q[2]], L, k: f * 53 + j });
    }
    const gotas = [];
    for (let j = 0; j < NGOTA; j++) { const b = barbas[(j * 2 + 1) % NBARBA]; gotas.push({ piv: [b.piv[0], b.piv[1] - b.L * 0.92, b.piv[2]], k: b.k + 700 }); }
    return { F, top, eje, rad, ramas, barbas, gotas };
  });

  const GR = {};
  for (let f = 0; f < NF; f++) {
    const S = SK[f];
    GR["t" + f] = { pivote: [0, 0, 0] };
    GR["c" + f] = { pivote: [S.top[0], S.F.h0, S.top[2]], padre: "t" + f };
    GR["e" + f + "_1"] = { pivote: [0, 0, 0], padre: "t" + f };
    GR["e" + f + "_2"] = { pivote: [0, 0, 0], padre: "t" + f };
    S.barbas.forEach((b, j) => { GR["b" + f + "_" + j] = { pivote: b.piv, padre: "t" + f }; });
    S.gotas.forEach((g, j) => { GR["g" + f + "_" + j] = { pivote: g.piv, padre: "t" + f }; });
  }

  // ---- GEOMETRÍA (con THREE)
  const CYL = (T, a, b, ra, rb, seg) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = Math.max(0.01, d.length());
    return new T.CylinderGeometry(rb, ra, l, seg || 8, 1, false)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
      .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  // una cinta (hoja, fronda) por los puntos pts, de ancho w[i], con su cara hacia `nrm`; las dos caras (no indexada)
  const CINTA = (T, pts, w, nrm) => {
    const V = [], n = new T.Vector3(...nrm).normalize(), L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new T.Vector3().crossVectors(d, n);
      if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize().multiplyScalar(w[i] / 2);
      L.push([pts[i][0] - s.x, pts[i][1] - s.y, pts[i][2] - s.z]); R.push([pts[i][0] + s.x, pts[i][1] + s.y, pts[i][2] + s.z]);
    }
    for (let i = 0; i + 1 < pts.length; i++) {
      const q = [L[i], R[i], R[i + 1], L[i], R[i + 1], L[i + 1]];
      q.forEach((p) => V.push(...p));
      [L[i], R[i + 1], R[i], L[i], L[i + 1], R[i + 1]].forEach((p) => V.push(...p));
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(V), 3)); return g;
  };
  const GRUMO = (T, r, sx, sy, sz, x, y, z, rot) => new T.IcosahedronGeometry(r, 1).scale(sx, sy, sz).rotateY(rot || 0).translate(x, y, z);

  // una ROSETA tipo bromelia en p (sentada en la rama): hojas en cinta que suben y se abren, el centro más cálido
  function bromelia(T, p, R, k, c, P) {
    const n = 9 + Math.floor(h01(k, 1) * 4);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * 2 * Math.PI + h01(k, 10 + j) * 0.4, ca = Math.cos(a), sa = Math.sin(a), l = R * (0.75 + 0.35 * h01(k, 20 + j));
      const pts = [0, 0.33, 0.66, 1].map((u) => [p[0] + ca * l * (0.15 + 0.85 * u), p[1] + 0.05 + l * (0.95 * u - 0.55 * u * u), p[2] + sa * l * (0.15 + 0.85 * u)]);
      P.push({ geo: CINTA(T, pts, [0.13 * R / 0.5, 0.12 * R / 0.5, 0.09 * R / 0.5, 0.01], [-sa * 0.3, 1, ca * 0.3].map((v, m) => (m === 1 ? v : v))), color: (j % 2 ? c.brom : c.brom2) });
    }
    P.push({ geo: new T.ConeGeometry(R * 0.22, R * 0.5, 10).translate(p[0], p[1] + R * 0.2, p[2]), color: c.bromCentro });
  }
  // una ORQUÍDEA sin especie en p: hojas en cinta que caen, un seudobulbo y una vara arqueada de flores pálidas
  function orquidea(T, p, k, c, P, az) {
    const n = 5 + Math.floor(h01(k, 1) * 2);
    P.push({ geo: GRUMO(T, 0.12, 0.8, 1.4, 0.8, p[0], p[1] + 0.1, p[2]), color: c.brom2 });
    for (let j = 0; j < n; j++) {
      const a = az + (j / n) * 2 * Math.PI + h01(k, 5 + j), ca = Math.cos(a), sa = Math.sin(a), l = 0.5 + 0.25 * h01(k, 9 + j);
      const pts = [0, 0.35, 0.7, 1].map((u) => [p[0] + ca * l * u, p[1] + 0.12 + 0.18 * u - 0.45 * u * u * l, p[2] + sa * l * u]);
      P.push({ geo: CINTA(T, pts, [0.06, 0.07, 0.055, 0.01], [0, 1, 0]), color: c.hojaOrq });
    }
    // la vara: arco que sale hacia afuera y cuelga; 6 flores a lo largo de su segunda mitad
    const d = [Math.cos(az + 0.5), 0, Math.sin(az + 0.5)], v0 = [p[0], p[1] + 0.15, p[2]];
    const v1 = add(add(v0, d, 0.45), [0, 1, 0], 0.5), v2 = add(add(v0, d, 1.0), [0, 1, 0], -0.05);
    for (let m = 0; m < 5; m++) P.push({ geo: CYL(T, bez(v0, v1, v2, m / 5), bez(v0, v1, v2, (m + 1) / 5), 0.012, 0.01, 5), color: c.hojaOrq });
    for (let m = 0; m < 6; m++) {
      const q = bez(v0, v1, v2, 0.45 + 0.11 * m), s = 0.085 + 0.02 * h01(k, 30 + m);
      P.push({ geo: new T.IcosahedronGeometry(s, 0).scale(1.3, 0.55, 1.3).rotateZ(0.4).translate(q[0], q[1] - 0.04, q[2]), color: m % 2 ? c.flor : c.flor2 });
      P.push({ geo: new T.IcosahedronGeometry(s * 0.45, 0).translate(q[0], q[1] - 0.06, q[2]), color: c.florCentro });
    }
  }
  // un HELECHO chico en p: frondas en cinta, arqueadas hacia afuera, con sus pinnas como dientes (cinta ancha-angosta)
  function helecho(T, p, R, k, c, P) {
    const n = 6 + Math.floor(h01(k, 1) * 3);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * 2 * Math.PI + h01(k, 3 + j) * 0.5, ca = Math.cos(a), sa = Math.sin(a), l = R * (0.75 + 0.4 * h01(k, 13 + j));
      const N = 7, pts = [], w = [];
      for (let m = 0; m <= N; m++) { const u = m / N; pts.push([p[0] + ca * l * u, p[1] + l * (0.9 * u - 0.95 * u * u), p[2] + sa * l * u]); w.push(m === N ? 0.01 : (m % 2 ? 0.2 : 0.07) * R * (1 - 0.6 * u)); }
      P.push({ geo: CINTA(T, pts, w, [0, 1, 0]), color: j % 2 ? c.helecho : c.helecho2 });
    }
  }
  // una BARBA de musgo colgante desde (0,0,0) relativa al pivote: un manojo de hebras que caen, más anchas arriba
  function barba(T, piv, L, k, c, P) {
    P.push({ geo: GRUMO(T, 0.16, 1.4, 0.7, 1.1, piv[0], piv[1] + 0.03, piv[2], h01(k, 1) * 3), color: c.musgo });
    const nh = 5 + Math.floor(h01(k, 2) * 3);
    for (let j = 0; j < nh; j++) {
      const a = h01(k, 3 + j) * 2 * Math.PI, o = 0.05 + 0.13 * h01(k, 12 + j), l = L * (j === 0 ? 1 : 0.4 + 0.55 * h01(k, 20 + j));
      const N = 5, pts = [];
      for (let m = 0; m <= N; m++) {
        const u = m / N, wig = 0.05 * Math.sin(u * 7 + j * 2.1);
        pts.push([piv[0] + Math.cos(a) * o * (1 - 0.5 * u) + wig, piv[1] - l * u, piv[2] + Math.sin(a) * o * (1 - 0.5 * u) + wig * 0.6]);
      }
      const col = j % 2 ? c.barba : c.barba2;
      for (let m = 0; m < N; m++) P.push({ geo: CYL(T, pts[m], pts[m + 1], 0.06 * (1 - 0.75 * m / N) + 0.012, 0.06 * (1 - 0.75 * (m + 1) / N) + 0.008, 5), color: col });
      // unos flecos laterales: cintas cortas cruzadas, la textura del liquen
      for (let m = 1; m < N; m += 2) { const q = pts[m]; P.push({ geo: CINTA(T, [q, [q[0] + 0.04, q[1] - 0.22, q[2] + 0.03]], [0.12, 0.02], [Math.cos(a + 1), 0, Math.sin(a + 1)]), color: col }); }
    }
  }

  function forma(T, f, c) {
    const S = SK[f], F = S.F, out = { t: [], c: [], e1: [], e2: [], b: [], g: [] };
    const mus = (h, x) => c.corteza.clone().lerp(c.musgo, Math.max(0.12, Math.min(0.85, 0.8 - 0.5 * h / F.H + 0.2 * (x - 0.5))));
    // el tronco en tramos (más musgo abajo), con su cuello ancho y los contrafuertes
    const N = 7;
    for (let m = 0; m < N; m++) {
      const h0 = (F.H * m) / N, h1 = (F.H * (m + 1)) / N, w = m === 0 ? 1.45 : 1;
      out.t.push({ geo: CYL(T, S.eje(h0), S.eje(h1), S.rad(h0) * w, S.rad(h1), 14), color: mus(h0, h01(f, 40 + m)) });
    }
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * 2 * Math.PI + h01(f, 50 + k), e = F.r0 * (2.0 + 0.7 * h01(f, 55 + k));
      out.t.push({ geo: CYL(T, [Math.cos(a) * e, 0.05, Math.sin(a) * e], [Math.cos(a) * F.r0 * 0.4, 1.3 + 0.6 * h01(f, 60 + k), Math.sin(a) * F.r0 * 0.4], F.r0 * 0.4, F.r0 * 0.7, 8), color: mus(0, 0.6) });
    }
    // matas de musgo en el tronco y la base, y un par de helechos al pie
    for (let k = 0; k < 14; k++) {
      const h = 0.3 + (F.h1 - 0.3) * Math.pow(h01(f, 70 + k), 1.4), a = h01(f, 90 + k) * 2 * Math.PI, q = S.eje(h), r = S.rad(h) * (k < 4 ? 1.3 : 0.95);
      out.t.push({ geo: GRUMO(T, 0.3 + 0.2 * h01(f, 110 + k), 0.9, 1.2, 0.7, q[0] + Math.cos(a) * r, q[1], q[2] + Math.sin(a) * r, -a), color: k % 3 ? c.musgo : c.musgo2 });
    }
    helecho(T, [F.r0 * 1.6, 0.1, F.r0 * 0.8], 0.9, f * 9 + 1, c, out.t);
    helecho(T, [-F.r0 * 1.3, 0.1, -F.r0 * 1.4], 0.75, f * 9 + 2, c, out.t);
    // la punta del fuste y su copa alta
    out.c.push({ geo: GRUMO(T, 2.2 * F.copa + 0.4, 1.2, 0.45, 1.1, S.top[0], S.top[1] + 0.6, S.top[2], h01(f, 3)), color: c.hoja(1.04), tinte: true });
    out.c.push({ geo: GRUMO(T, 1.4 * F.copa + 0.3, 1.1, 0.5, 1.0, S.top[0] + 0.6, S.top[1] + 1.1, S.top[2] - 0.4, 1), color: c.hoja(1.15), tinte: true });
    let ne = 0;
    S.ramas.forEach((R, j) => {
      for (const B of [R, R.hija]) {
        const hija = B === R.hija;
        for (let m = 0; m < 5; m++) out.t.push({ geo: CYL(T, bez(B.p0, B.p1, B.p2, m / 5), bez(B.p0, B.p1, B.p2, (m + 1) / 5), B.r0 + (B.r1 - B.r0) * m / 5, B.r0 + (B.r1 - B.r0) * (m + 1) / 5, 10), color: mus(B.p0[1], 0.4 + 0.1 * m) });
        // el lomo con musgo: grumos aplastados, en fila, a lo largo de la rama
        const nl = Math.round((hija ? 4 : 8) * (f === 2 ? 1.3 : 1));
        for (let m = 0; m < nl; m++) {
          const u = 0.06 + 0.88 * (m + 0.5) / nl, q = bez(B.p0, B.p1, B.p2, u), r = B.r0 + (B.r1 - B.r0) * u;
          out.t.push({ geo: GRUMO(T, r * 1.6 + 0.08, 1.4, 0.55, 1.0, q[0], q[1] + r * 0.75, q[2], -R.az + (hija ? 0.7 : 0)), color: (m + j) % 3 ? c.musgo : c.musgo2 });
        }
        // las epífitas sentadas en la rama: bromelia, orquídea o helecho; en pisos (e1 siempre, e2 y el resto por carga)
        const pos = hija ? [0.45, 0.8] : [0.22, 0.4, 0.58, 0.76];
        pos.forEach((u0, m) => {
          const k = f * 1000 + j * 20 + m + (hija ? 10 : 0), u = u0 + 0.08 * (h01(k, 1) - 0.5), q = bez(B.p0, B.p1, B.p2, u), r = B.r0 + (B.r1 - B.r0) * u;
          const p = [q[0], q[1] + r * 0.85, q[2]], cual = (j + m + (hija ? 1 : 0)) % 3, dest = ne % 3 === 0 ? out.t : ne % 3 === 1 ? out.e1 : out.e2;
          if (cual === 0) bromelia(T, p, (f === 2 ? 0.8 : 0.68) + 0.2 * h01(k, 2), k, c, dest);
          else if (cual === 1) orquidea(T, [p[0], p[1] - r * 0.2, p[2]], k, c, dest, R.az + Math.PI / 2);
          else helecho(T, p, 0.7 + 0.25 * h01(k, 3), k, c, dest);
          ne++;
        });
        // la copa: grumos planos en la punta (más ralos en la vieja), su cara de abajo en sombra
        const tip = B.p2, Rc = (hija ? 1.3 : 1.8) * F.copa + 0.3 * h01(f * 7 + j, hija ? 2 : 1);
        out.c.push({ geo: GRUMO(T, Rc, 1.2, 0.4, 1.0, tip[0], tip[1] + Rc * 0.2, tip[2], R.az), color: c.hoja(0.95 + 0.15 * h01(j, f)), tinte: true });
        out.c.push({ geo: GRUMO(T, Rc * 0.7, 1.1, 0.5, 1.0, tip[0] + 0.3, tip[1] + Rc * 0.45, tip[2] - 0.2, R.az + 1), color: c.hoja(1.12), tinte: true });
        out.c.push({ geo: GRUMO(T, Rc * 0.95, 1.25, 0.15, 1.05, tip[0], tip[1] - Rc * 0.08, tip[2], R.az), color: c.hoja(0.55), tinte: true });
      }
    });
    out.b = S.barbas.map((b) => { const P = []; barba(T, b.piv, b.L, b.k, c, P); return P; });
    out.g = S.gotas.map((g) => [{ geo: new T.IcosahedronGeometry(0.05, 1).scale(1, 1.5, 1).translate(g.piv[0], g.piv[1] - 0.06, g.piv[2]), color: c.gota }]);
    return out;
  }

  const CERO = [0, 0, 0, 0, 0, 0, 0], UNO = [0, 0, 0, 0, 0, 0, 1];
  const leer = (est) => {
    const q = est && est.pose, o = q && typeof q === "object" ? q : {}, nombre = (typeof q === "string" ? q : o.nombre) || "mecer";
    const num = (v, a, b) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : null);
    // la forma va en `pila` y la carga en `carga` (las claves de pose_param que el validador acepta; ver la ficha)
    return { nombre, forma: num(o.pila, 1, 3), dens: num(o.carga, 0, 1), gotas: nombre === "gotear", quieto: nombre === "quieto" || (typeof o.quieto === "number" && o.quieto > 0) };
  };

  MAQ.OBJETOS.arbolepifitas = {
    medidas: { largo_m: 14, ancho_m: 14, alto_m: 13.5 },
    // el verde de la copa (variante del actor): 0 verde pleno, 1 oscuro y frío, 2 más claro y amarillento
    variantes(ctx) {
      const { tonos, lin, COL, ES } = ctx, s = ES.modo === 1 ? 1.9 : 0.85, v = tonos.verde.clone().multiplyScalar(s);
      return [v.clone(), v.clone().lerp(tonos.linea, 0.18).multiplyScalar(0.85), v.clone().lerp(lin(COL.tierra_media), 0.15).multiplyScalar(1.1)];
    },
    grupos: GR,
    poses: ["mecer", "quieto", "gotear"],
    pose(t, i, ctx, est) {
      const L = leer(est), G = {}, f = L.forma !== null ? Math.round(L.forma) - 1 : Math.floor(ctx.hash(i, 811) * NF) % NF;
      const dens = L.dens !== null ? L.dens : DENS[f], vive = !L.quieto, ph = 2 * Math.PI * ctx.hash(i, 812);
      for (let g = 0; g < NF; g++) {
        const S = SK[g], es = g === f;
        G["t" + g] = es ? UNO : CERO;
        // la copa: un vaivén de ≈ 0.8° y un temblor más corto
        const w = (2 * Math.PI * t) / 5.3 + ph;
        G["c" + g] = !es ? CERO : vive ? [0.011 * Math.sin(w) + 0.003 * Math.sin(2.3 * w + 1), 0, 0.008 * Math.cos(0.8 * w + 0.4), 0, 0, 0, 1] : UNO;
        G["e" + g + "_1"] = es && dens > 0.35 ? UNO : CERO;
        G["e" + g + "_2"] = es && dens > 0.7 ? UNO : CERO;
        S.barbas.forEach((b, j) => {
          const ve = es && (j + 0.5) / NBARBA <= 0.15 + 0.85 * dens;
          if (!ve) { G["b" + g + "_" + j] = CERO; return; }
          if (!vive) { G["b" + g + "_" + j] = UNO; return; }
          // cada barba a su ritmo (periodo 2.6–3.8 s) y una racha que cruza el árbol a lo largo de x
          const P = 2.6 + 1.2 * h01(b.k, 91), a = (2 * Math.PI * t) / P + 2 * Math.PI * h01(b.k, 92) + ph;
          const racha = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 7.5 - b.piv[0] * 0.35 + ph);
          G["b" + g + "_" + j] = [0.06 * Math.sin(a) * (0.6 + 0.6 * racha), 0, 0.045 * Math.sin(a * 0.83 + 1.1) + 0.035 * racha, 0, 0, 0, 1];
        });
        S.gotas.forEach((d, j) => {
          const n = "g" + g + "_" + j;
          if (!(es && L.gotas && vive)) { G[n] = CERO; return; }
          // la gota se forma en la punta (crece), se suelta y cae; luego no está hasta su siguiente turno
          const P = 2.4 + 1.6 * h01(d.k, 1), u = (((t / P) + h01(d.k, 2)) % 1 + 1) % 1;
          if (u < 0.55) G[n] = [0, 0, 0, 0, 0, 0, 0.35 + 0.65 * (u / 0.55)];
          else if (u < 0.8) { const tau = (u - 0.55) * P; G[n] = [0, 0, 0, 0, -Math.min(3.5, 4.9 * tau * tau), 0, 1]; }
          else G[n] = CERO;
        });
      }
      return G;
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, os = ES.modo === 1, P = [], blanco = new T.Color(1, 1, 1);
      const corteza = tonos.linea.clone().lerp(lin(COL.tierra_media), 0.5).multiplyScalar(os ? 1.3 : 0.82);
      const musgo = tonos.verde.clone().lerp(tonos.bien, 0.25).lerp(lin(COL.luces), 0.1).multiplyScalar(os ? 1.35 : 0.98);
      const c = {
        corteza, musgo, musgo2: musgo.clone().lerp(lin(COL.tierra_media), 0.2).multiplyScalar(0.85),
        barba: tonos.verde.clone().lerp(lin(COL.costa), 0.22).lerp(tonos.bien, 0.15).multiplyScalar(os ? 1.25 : 0.88),
        barba2: tonos.verde.clone().lerp(lin(COL.costa), 0.32).lerp(lin(COL.luces), 0.08).multiplyScalar(os ? 1.3 : 0.98),
        brom: tonos.verde.clone().lerp(tonos.bien, 0.35).multiplyScalar(os ? 1.4 : 1.05),
        brom2: tonos.verde.clone().lerp(tonos.medio, 0.25).multiplyScalar(os ? 1.3 : 0.92),
        bromCentro: tonos.medio.clone().lerp(tonos.verde, 0.45).multiplyScalar(os ? 1.2 : 0.9),
        hojaOrq: tonos.verde.clone().lerp(tonos.linea, 0.15).multiplyScalar(os ? 1.3 : 0.85),
        flor: lin(COL.luz).lerp(tonos.medio, 0.12), flor2: lin(COL.luz).lerp(lin(COL.costa), 0.25),
        florCentro: tonos.medio.clone().lerp(lin(COL.luz), 0.3),
        helecho: tonos.verde.clone().lerp(tonos.bien, 0.4).multiplyScalar(os ? 1.35 : 0.98),
        helecho2: tonos.verde.clone().lerp(tonos.campo2 || tonos.verde, 0.4).multiplyScalar(os ? 1.2 : 0.85),
        gota: lin(COL.costa).lerp(lin(COL.luz), 0.6),
        hoja: (k) => blanco.clone().multiplyScalar(k),
      };
      const g = (grupo, q) => q.forEach((p) => { p.grupo = grupo; P.push(p); });
      for (let f = 0; f < NF; f++) {
        const o = forma(T, f, c);
        g("t" + f, o.t); g("c" + f, o.c); g("e" + f + "_1", o.e1); g("e" + f + "_2", o.e2);
        o.b.forEach((q, j) => g("b" + f + "_" + j, q));
        o.g.forEach((q, j) => g("g" + f + "_" + j, q));
      }
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
