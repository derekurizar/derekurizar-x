// Pieza «cuencacircular» (ficha: cuencacircular.json; reglas: scripts/maqueta_tipos/cuencacircular.py): la maqueta REDONDA de
// una cuenca sobre una base con canto. Genérica e ilustrativa (ni un lugar real ni una escala): cerros con bosque atrás, el
// río que nace en ellos, cruza la cuenca y cae por el borde; una finca con riego, una planta industrial con chimenea, un hotel
// con piscina y un pueblo con su edificio municipal y su chorro público. En el centro, una plaza con un pedestal VACÍO. El
// frente queda plano y despejado para otra pieza. Sin rótulos, banderas ni escudos.
// METROS locales × k (tamano / 60): x a la derecha de quien la ve de frente, y hacia el fondo, z sobre el valle.
// FASES (ctx.fase): municipal (se encienden ventanas, arcos y faroles del pueblo y corre el chorro) y senalar_<parte>
// (centro, finca, planta, hotel, pueblo, rio): su contorno en el acento, esa parte se aviva y lo demás baja un poco.
// Seek puro: la malla se arma una vez; lo que se mueve sale de t. Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI, RB = 30, ZB = 2.2, ZPED = 2.6, RPED = 2.2;       // los mismos de cuencacircular.py
  const RIO = [[-1, 27.5, 8.2, 0.7], [-2.5, 23, 7.2, 0.8], [-4, 20, 6.4, 0.9], [-4.9, 18.2, 3.6, 1.0], [-7, 14, 2.6, 1.1],
    [-9.3, 9, 1.9, 1.25], [-9.6, 5, 1.7, 1.3], [-9.3, 2.5, 0.1, 1.45], [-8.8, -1, -0.3, 1.5], [-6.3, -5.2, -0.3, 1.55],
    [-1, -8.2, -0.35, 1.65], [7, -9.2, -0.4, 1.7], [15, -8.8, -0.45, 1.75], [22, -10.4, -0.5, 1.8], [28.6, -13.6, -0.55, 1.9]];
  const ZONAS = { finca: [-26.5, -12, -12.8, 1.6], pueblo: [-25.5, 5.6, -12.2, 12.8], planta: [8.5, 5.8, 24.5, 13], hotel: [9.5, -6.6, 26, 1.8] };
  const CERROS = [[-14, 21, 12.5, 12], [2, 27, 11, 12], [14, 20.5, 14.5, 13], [-24, 15.5, 6, 7.5], [25, 14.5, 7, 8]];
  const PARTES = ["monte", "centro", "finca", "planta", "hotel", "pueblo", "rio"];
  const cl = (v) => Math.min(1, Math.max(0, v)), mez = (a, b, k) => a + (b - a) * k;
  const liso = (a, b, x) => { const v = cl((x - a) / (b - a)); return v * v * (3 - 2 * v); };
  const curva = (n) => {
    const out = [], R = RIO, m = R.length;
    for (let i = 0; i < m - 1; i++) {
      const a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(m - 1, i + 2)];
      for (let j = 0; j < n + (i === m - 2 ? 1 : 0); j++) {
        const t = j / n, s = liso(0, 1, t), q = [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
        out.push([q[0], q[1], mez(b[2], c[2], s), mez(b[3], c[3], s)]);
      }
    }
    return out;
  };
  // el relieve: la MISMA cuenta de cuencacircular.py
  const relieve = (semilla) => {
    const ph = ((semilla * 0.6180339887) % 1) * TAU, C = curva(5);
    const rio = (x, y) => {
      let m = 1e18, z = 0, w = 1;
      for (let i = 0; i < C.length - 1; i++) {
        const a = C[i], b = C[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], u = cl(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy));
        const d = (x - a[0] - dx * u) ** 2 + (y - a[1] - dy * u) ** 2;
        if (d < m) { m = d; z = mez(a[2], b[2], u); w = mez(a[3], b[3], u); }
      }
      return [Math.sqrt(m), z, w];
    };
    const alto = (x, y) => {
      const r0 = Math.hypot(x, y); let h = 2.2 * liso(2.2, 5.2, y) * liso(6.5, 9.5, r0), f = 1, c = 0;
      for (const k in ZONAS) { const [x0, y0, x1, y1] = ZONAS[k]; f *= liso(0.2, 4.6, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1))); }
      for (const [cx, cy, H, R] of CERROS) c += Math.pow(H * Math.pow(Math.max(0, 1 - Math.hypot(x - cx, y - cy) / R), 1.12), 3);
      c = Math.cbrt(c) * (1 + 0.10 * Math.sin(x * 0.9 + 1.7 * Math.sin(y * 0.55 + ph)) + 0.07 * Math.sin(y * 1.5 - x * 1.1 + 2 * ph));
      h += f * (c + 0.22 * liso(7, 11, r0) * liso(-13, -10, y) * (1 + Math.sin(x * 0.6 + ph) * Math.sin(y * 0.5 + 2 * ph)));
      const [d, z, w] = rio(x, y);
      if (d < w + 3.6) { const o = d < w ? z - 0.65 * (1 - (d / w) ** 2) : z + 0.35 * Math.min(1, (d - w) / 0.6); h = o + (h - o) * liso(w + 0.5, w + 3.6, d); }
      return h;
    };
    return { rio, alto, ph };
  };
  MAQ.CUENCACIRCULAR = { relieve, curva, ZONAS, RB, ZB, ZPED, RPED, PARTES, piezas: {} };

  MAQ.PIEZAS.cuencacircular = {
    orden: 6,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros } = ctx;
      const noche = !!ES.noche, oscura = ES.modo === 1;
      const C = (k) => lin(COL[k] || COL.secundario), mx = (a, b, k) => a.clone().lerp(b, k), por = (c, k) => c.clone().multiplyScalar(k);
      // ---- los tonos, todos del estilo (en el estilo noche los de cerca salen de los mismos nombres, más claros)
      const cl1 = C("costa"), tm = C("tierra_media"), ta = C("tierra_alta"), bien = C("bien"), mal = C("mal"), cAc = C("acento"), cLuz = C("luces");
      const G0 = oscura ? mx(tonos.campo, bien, 0.2) : mx(tonos.campo, bien, 0.12);
      const cPasto = G0, cPasto2 = oscura ? mx(tonos.campo2, bien, 0.14) : por(mx(tonos.campo2, tonos.verde, 0.3), 0.92), cFrente = por(mx(cPasto, tonos.arena, 0.12), 1.04);
      const cHojas = [por(mx(tonos.verde, bien, 0.3), oscura ? 1.7 : 0.72), por(mx(tonos.verde, bien, 0.12), oscura ? 1.9 : 0.62), por(mx(tonos.campo2, bien, 0.3), oscura ? 1.5 : 0.82)];
      const cPino = [por(mx(tonos.verde, tonos.linea || C("linea"), 0.15), oscura ? 1.7 : 0.52), por(mx(tonos.verde, bien, 0.2), oscura ? 1.5 : 0.58)];
      const cPiedra = oscura ? mx(tonos.techo, cl1, 0.28) : mx(tonos.muro, C("linea"), 0.28), cRoca = por(mx(cPiedra, tm, 0.3), 0.72), cPiedraC = mx(cPiedra, cl1, oscura ? 0.4 : 0.6);
      const cTierra = por(mx(tm, tonos.arena, 0.3), oscura ? 0.75 : 0.8), cArado = por(tm, oscura ? 0.6 : 0.62), cVia = mx(tonos.arena, tm, 0.2);
      const cMuro = oscura ? mx(tonos.techo, cl1, 0.5) : mx(tonos.muro, cl1, 0.5), cGris = mx(cPiedra, C("linea"), 0.3), cMadera = por(tm, 0.6), cHueco = por(mx(C("linea"), C("mar_hondo") || C("linea"), 0.4), oscura ? 0.5 : 0.42);
      const cTeja = oscura ? mx(mal, tm, 0.45) : tonos.techo, cAguaR = mx(tonos.agua, cl1, 0.12), cPisc = mx(mx(C("mar"), bien, 0.38), cl1, 0.08), cBase = por(mx(tm, C("linea"), 0.35), oscura ? 0.5 : 0.5);
      const PINTURA = [mx(cMuro, ta, 0.35), mx(cMuro, mal, 0.22), mx(cMuro, C("mar"), 0.28), mx(cMuro, cLuz, 0.25), cMuro];

      return piezas.map((p, np) => {
        const K = p.tamano / 60, M = metros(1) * K, F = relieve(p.semilla), { alto, rio, ph } = F;
        const hz = (i, k) => hash(i + p.semilla * 7919 + np * 104729, k);
        const a0 = (p.rumbo + 90) * Math.PI / 180, ca = Math.cos(a0), sa = Math.sin(a0), s0 = ctx.suelo(p.x, p.y);
        const W = (x, y) => [p.x + (x * ca - y * sa) * M, p.y + (x * sa + y * ca) * M];
        const P = (x, y, z) => { const [X, Y] = W(x, y); return [X, s0 + (ZB + z) * M, -Y]; };
        const dirM = (a) => [Math.cos(a + a0), Math.sin(a + a0)];
        // ---- los acumuladores: por parte, lo fijo (F), lo que se mece (V), el suelo (S) y los huecos que se encienden (L)
        const nv = () => { const a = malla.nueva(); a.mec = []; return a; };
        const A = {}; for (const k of PARTES) A[k] = { F: nv(), V: nv(), S: nv(), L: nv() };
        const push = (acc, Q, c, m) => { acc.pos.push(Q[0], Q[1], Q[2]); acc.col.push(c.r, c.g, c.b); acc.mec.push(m || 0); };
        const c1 = new THREE.Color();
        // una cara plana de puntos three; la normal se aleja de `ref`
        const cara = (acc, Q, col, ref, m, liso_) => {
          const [a, b, d] = Q, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
          let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l);
          if (ref && (a[0] - ref[0]) * n[0] + (a[1] - ref[1]) * n[1] + (a[2] - ref[2]) * n[2] < 0) n = n.map((x) => -x);
          c1.copy(col).multiplyScalar(liso_ ? 1 : sombra(n[0], n[1], n[2])); const q = acc.pos.length / 3;
          Q.forEach((X, i) => push(acc, X, c1, Array.isArray(m) ? m[i] : m)); for (let i = 1; i + 1 < Q.length; i++) acc.idx.push(q, q + i, q + i + 1);
        };
        const marco = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a), f = (u, v) => [x + u * c - v * s, y + u * s + v * c]; f.a = a; return f; };
        const cajaF = (acc, f, x0, x1, y0, y1, z0, z1, col, tapa) => {
          const q = (u, v, z) => { const [x, y] = f(u, v); return P(x, y, z); }, ref = q((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), e = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
          for (let i = 0; i < 4; i++) { const g = e[i], h = e[(i + 1) % 4]; cara(acc, [q(g[0], g[1], z0), q(h[0], h[1], z0), q(h[0], h[1], z1), q(g[0], g[1], z1)], col, ref); }
          cara(acc, e.map((g) => q(g[0], g[1], z1)), tapa || col, ref);
        };
        const cil = (acc, x, y, r0, r1, z0, z1, n, col, tapa, giro) => {
          const pt = (i, r, z) => { const t = TAU * i / n + (giro || 0); return P(x + r * Math.cos(t), y + r * Math.sin(t), z); }, ref = P(x, y, (z0 + z1) / 2);
          for (let i = 0; i < n; i++) cara(acc, r1 > 0.001 ? [pt(i, r0, z0), pt(i + 1, r0, z0), pt(i + 1, r1, z1), pt(i, r1, z1)] : [pt(i, r0, z0), pt(i + 1, r0, z0), pt(i, 0, z1)], col, ref);
          if (tapa !== null && r1 > 0.001) { const Q = []; for (let i = 0; i < n; i++) Q.push(pt(i, r1, z1)); cara(acc, Q, tapa || col, ref); }
        };
        const tubo = (acc, a, b, r, n, col, r1) => {
          const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, x = d.map((v) => v / l);
          let u = Math.abs(x[2]) < 0.9 ? [x[1], -x[0], 0] : [1, 0, 0]; const lu = Math.hypot(...u); u = u.map((v) => v / lu);
          const w = [x[1] * u[2] - x[2] * u[1], x[2] * u[0] - x[0] * u[2], x[0] * u[1] - x[1] * u[0]], ref = P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
          const pt = (o, i, rr) => { const t = TAU * i / n, c = Math.cos(t) * rr, s = Math.sin(t) * rr; return P(o[0] + u[0] * c + w[0] * s, o[1] + u[1] * c + w[1] * s, o[2] + u[2] * c + w[2] * s); };
          for (let i = 0; i < n; i++) cara(acc, [pt(a, i, r), pt(a, i + 1, r), pt(b, i + 1, r1 || r), pt(b, i, r1 || r)], col, ref);
        };
        // una franja pegada al relieve (caminos, canales, bordes): ancho 2w, a dz del suelo o a la altura del punto
        const franja = (acc, pts, w, dz, col, zf) => {
          const D = []; for (let i = 0; i + 1 < pts.length; i++) { const g = pts[i], h = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(h[0] - g[0], h[1] - g[1]) / 0.45)); for (let j = 0; j < n; j++) D.push([mez(g[0], h[0], j / n), mez(g[1], h[1], j / n)]); } D.push(pts[pts.length - 1]);
          let ant = null; const sb = sombra(0, 1, 0);
          D.forEach((g, i) => { const h = D[Math.min(D.length - 1, i + 1)], e = D[Math.max(0, i - 1)], dx = h[0] - e[0], dy = h[1] - e[1], l = Math.hypot(dx, dy) || 1, q = acc.pos.length / 3; c1.copy(col).multiplyScalar(sb * (0.95 + 0.1 * hz(i, 41)));
            for (const o of [-1, 0, 1]) { const x = g[0] - dy / l * w * o, y = g[1] + dx / l * w * o; push(acc, P(x, y, (zf ? zf(x, y) : alto(x, y)) + dz), c1); }
            if (ant !== null) for (const j of [0, 1]) acc.idx.push(ant + j, q + j, ant + j + 1, ant + j + 1, q + j, q + j + 1); ant = q; });
        };
        // un grumo de caras planas (copa, mata, roca)
        const ico = MAQ.CUENCACIRCULAR.ico = MAQ.CUENCACIRCULAR.ico || [0, 1].map((d) => Array.from(new THREE.IcosahedronGeometry(1, d).toNonIndexed().attributes.position.array));
        const grumo = (acc, x, y, z, r, h, col, q, m, fino) => {
          const V = ico[fino ? 1 : 0], ref = P(x, y, z), t = hz(q, 1) * TAU, ct = Math.cos(t), st = Math.sin(t);
          for (let i = 0; i < V.length; i += 9) { const Q = [], mm = []; for (let j = 0; j < 9; j += 3) { const a = V[i + j], b = V[i + j + 2], c = V[i + j + 1], f = 0.84 + 0.32 * hz(q + Math.round(a * 40) * 7 + Math.round(b * 40) * 131 + Math.round(c * 40) * 17, 2); Q.push(P(x + (a * ct - b * st) * r * f, y + (a * st + b * ct) * r * f, z + c * h * f)); mm.push(m * (0.6 + 0.4 * c)); }
            cara(acc, Q, por(col, (0.9 + 0.2 * hz(q + i, 3)) * (0.88 + 0.16 * V[i + 1])), ref, mm); }
        };
        const pino = (acc, x, y, h, q) => { const z = alto(x, y) - 0.1, col = por(cPino[q & 1], 0.85 + 0.4 * hz(q, 5)), g = hz(q, 6) * 6; tubo(acc, [x, y, z], [x, y, z + h * 0.35], 0.05 * h, 5, cMadera);
          for (let k = 0; k < 4; k++) { const b = 0.2 + 0.19 * k, r = h * (0.27 - 0.055 * k), n = 8, zb = z + h * b, zt = zb + h * 0.32, ref = P(x, y, zb); for (let i = 0; i < n; i++) { const t0 = TAU * i / n + g + k, t1 = t0 + TAU / n, r0 = r * (i & 1 ? 1 : 0.86), r1 = r * (i & 1 ? 0.86 : 1); cara(acc, [P(x + r0 * Math.cos(t0), y + r0 * Math.sin(t0), zb), P(x + r1 * Math.cos(t1), y + r1 * Math.sin(t1), zb), P(x, y, zt)], por(col, 0.9 + 0.09 * k), ref, [b, b, b + 0.3]); } } };
        const arbol = (acc, x, y, h, q, z_) => { const z = (z_ === undefined ? alto(x, y) : z_) - 0.1, col = por(cHojas[q % 3], 0.88 + 0.3 * hz(q, 7)), r = h * 0.3; tubo(acc, [x, y, z], [x, y, z + h * 0.6], 0.045 * h, 6, cMadera, 0.03 * h);
          for (let k = 0; k < 3; k++) { const t = TAU * k / 3 + hz(q, 8) * 6; tubo(acc, [x, y, z + h * 0.4], [x + Math.cos(t) * r * 0.6, y + Math.sin(t) * r * 0.6, z + h * 0.65], 0.022 * h, 4, cMadera); grumo(acc, x + Math.cos(t) * r * 0.62, y + Math.sin(t) * r * 0.62, z + h * (0.62 + 0.1 * hz(q + k, 9)), r * 0.75, r * 0.62, col, q * 5 + k, 0.6); } grumo(acc, x, y, z + h * 0.84, r * 0.8, r * 0.62, por(col, 1.08), q * 5 + 4, 1); };
        const palma = (acc, x, y, h, q, z_) => { const z = z_ === undefined ? alto(x, y) : z_, dx = 0.35 * (hz(q, 10) - 0.5), top = [x + dx, y, z + h]; tubo(acc, [x, y, z], [x + dx * 0.4, y, z + h * 0.5], 0.13, 8, por(cMadera, 1.3), 0.1); tubo(acc, [x + dx * 0.4, y, z + h * 0.5], top, 0.1, 8, por(cMadera, 1.45), 0.08);
          for (let k = 0; k < 11; k++) { const t = TAU * k / 11 + hz(q + k, 11) * 0.3, L = 1.35 + 0.3 * hz(q + k, 12), cx = Math.cos(t), cy = Math.sin(t); let an = null; for (let j = 0; j <= 5; j++) { const u = j / 5, r = L * u, zz = top[2] + 0.75 * u - 1.35 * u * u, w = 0.24 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)), e = [P(top[0] + cx * r - cy * w, top[1] + cy * r + cx * w, zz - w * 0.6), P(top[0] + cx * r, top[1] + cy * r, zz), P(top[0] + cx * r + cy * w, top[1] + cy * r - cx * w, zz - w * 0.6)];
              if (an) { const col = por(cHojas[2], 0.95 + 0.3 * u), m = [0.9 * (u - 0.2), 0.9 * (u - 0.2), 0.9 * u, 0.9 * u]; cara(acc, [an[0], an[1], e[1], e[0]], col, P(x, y, z), m); cara(acc, [an[1], an[2], e[2], e[1]], por(col, 0.85), P(x, y, z), m); } an = e; } } };

        // ---- las paredes de una construcción: sus cuatro lados y lo que llevan (ventanas, puertas, arcos)
        const lados = (f, x0, x1, y0, y1) => [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].map(([ax, ay, bx, by]) => { const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, w = (s, o, z) => { const [x, y] = f(ax + ux * s + uy * o, ay + uy * s - ux * o); return P(x, y, z); }; w.L = L; return w; });
        const panel = (acc, w, s0_, s1, z0, z1, o, col) => cara(acc, [w(s0_, o, z0), w(s1, o, z0), w(s1, o, z1), w(s0_, o, z1)], col, w((s0_ + s1) / 2, o - 1, z0));
        const bloqueP = (acc, w, s0_, s1, z0, z1, o0, o1, col) => { const ref = w((s0_ + s1) / 2, (o0 + o1) / 2, (z0 + z1) / 2), c = [[s0_, o1, s1, o1], [s0_, o0, s0_, o1], [s1, o0, s1, o1]]; for (const [a, oa, b, ob] of c) cara(acc, [w(a, oa, z0), w(b, ob, z0), w(b, ob, z1), w(a, oa, z1)], col, ref); for (const z of [z0, z1]) cara(acc, [w(s0_, o0, z), w(s1, o0, z), w(s1, o1, z), w(s0_, o1, z)], col, ref); };
        const ventana = (B, w, s, z, an, al, marcoC) => { panel(B.F, w, s - an / 2 - 0.07, s + an / 2 + 0.07, z - 0.07, z + al + 0.07, 0.025, marcoC || cMuro); panel(B.L, w, s - an / 2, s + an / 2, z, z + al, 0.045, cHueco); bloqueP(B.F, w, s - an / 2 - 0.12, s + an / 2 + 0.12, z - 0.14, z - 0.06, 0, 0.12, marcoC || cMuro); panel(B.F, w, s - 0.025, s + 0.025, z, z + al, 0.06, marcoC || cMuro); };
        const puerta = (B, w, s, z, an, al, col) => { panel(B.F, w, s - an / 2 - 0.08, s + an / 2 + 0.08, z, z + al + 0.08, 0.025, por(cMadera, 0.8)); panel(B.F, w, s - an / 2, s + an / 2, z, z + al, 0.045, col || cMadera); };
        const arco = (B, w, s, z, an, al, col) => { const forma = (acc, r, zt, o, c) => { const Q = [w(s - r, o, z), w(s + r, o, z)]; for (let i = 0; i <= 10; i++) { const t = Math.PI * i / 10; Q.push(w(s + r * Math.cos(t), o, zt + r * Math.sin(t))); } cara(acc, Q, c, w(s, o - 1, z)); }; forma(B.F, an / 2 + 0.11, z + al - an / 2, 0.03, col); forma(B.L, an / 2, z + al - an / 2, 0.05, cHueco); };
        // un techo de dos aguas con alero, cumbrera a lo largo de x del marco
        const techo2 = (acc, f, x0, x1, y0, y1, z, h, col, muro) => { const v = 0.22, q = (u, w, zz) => { const [x, y] = f(u, w); return P(x, y, zz); }, ym = (y0 + y1) / 2, ref = q((x0 + x1) / 2, ym, z - 1);
          const caida = h * v / (ym - y0); for (const [e, s] of [[y0 - v, 1], [y1 + v, 1]]) { const n = 7; for (let i = 0; i < n; i++) { const a = mez(x0 - v, x1 + v, i / n), b = mez(x0 - v, x1 + v, (i + 1) / n); cara(acc, [q(a, e, z - caida), q(b, e, z - caida), q(b, ym, z + h), q(a, ym, z + h)], por(col, i & 1 ? 0.93 : 1.03), ref); } cara(acc, [q(x0 - v, e, z - caida - 0.08), q(x1 + v, e, z - caida - 0.08), q(x1 + v, e, z - caida), q(x0 - v, e, z - caida)], por(col, 0.7), ref); }
          for (const x of [x0, x1]) cara(acc, [q(x, y0, z), q(x, y1, z), q(x, ym, z + h)], muro, q((x0 + x1) / 2, ym, z)); const [a, b] = [f(x0 - v, ym), f(x1 + v, ym)]; tubo(acc, [a[0], a[1], z + h], [b[0], b[1], z + h], 0.06, 6, por(col, 0.82)); };

        // ================= el suelo: anillos hasta el canto, cada celda en su parte
        const enZona = (k, x, y, m) => { const z = ZONAS[k]; return x > z[0] - m && x < z[2] + m && y > z[1] - m && y < z[3] + m; };
        const parteDe = (x, y) => { if (Math.hypot(x, y) < 6.2) return "centro"; for (const k in ZONAS) if (enZona(k, x, y, -0.2)) return k; return "monte"; };
        const NR = 96, NA = 384, GR = [], cS = new THREE.Color();
        for (let i = 0; i <= NR; i++) { const r = RB * i / NR; GR.push([]); for (let j = 0; j <= NA; j++) { if (j === NA) { GR[i].push(GR[i][0]); continue; } const t = TAU * j / NA, x = r * Math.cos(t), y = r * Math.sin(t); GR[i].push({ x, y, z: alto(x, y) }); } }
        const tinteSuelo = (q, n) => {
          const { x, y, z } = q, [d, zr, w] = rio(x, y), g = 0.5 + 0.28 * Math.sin(x * 0.7 + 2 * Math.sin(y * 0.5 + ph)) + 0.22 * Math.sin(y * 1.3 - x * 0.4);
          cS.copy(cPasto).lerp(cPasto2, cl(g)); if (y < -12.6) cS.lerp(cFrente, 0.75 * liso(-12.6, -14.5, y));
          const emp = 1 - n[1]; cS.lerp(cRoca, liso(0.22, 0.42, emp + 0.05 * (g - 0.5)) * 0.85 + 0.0); if (z > 9) cS.lerp(cRoca, 0.75 * liso(9, 11.5, z + g));
          if (d < w + 1.3) cS.lerp(mx(tonos.arena, cPiedra, 0.4), 0.85 * (1 - liso(w + 0.35, w + 1.3, d))); if (d < w) cS.lerp(por(cTierra, 0.6), 0.6);
          { const f = ZONAS.finca; cS.lerp(cTierra, 0.35 * liso(0, 1.4, Math.min(x - f[0], f[2] - x, y - f[1], f[3] - y))); } return cS.multiplyScalar(sombra(n[0], n[1], n[2]) * (0.96 + 0.08 * hz(Math.round(x * 9) * 611 + Math.round(y * 9), 21)));
        };
        const nor = (i, j) => { const e = 0.35, { x, y } = GR[i][j], gx = (alto(x + e, y) - alto(x - e, y)) / (2 * e), gy = (alto(x, y + e) - alto(x, y - e)) / (2 * e), l = Math.hypot(gx, gy, 1); return [(-gx * ca + gy * sa) / l, 1 / l, (gx * sa + gy * ca) / l]; };
        for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) { const q = GR[i][j]; if (i === 0 && j > 0) { q.c = GR[0][0].c; continue; } q.c = tinteSuelo(q, nor(i, j)).clone(); }
        for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const Q = [GR[i][j], GR[i + 1][j], GR[i + 1][j + 1], GR[i][j + 1]], acc = A[parteDe((Q[1].x + Q[3].x) / 2, (Q[1].y + Q[3].y) / 2)].S, b = acc.pos.length / 3; Q.forEach((q) => push(acc, P(q.x, q.y, q.z), q.c)); acc.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
        // el canto: capas de suelo, tierra y roca, y la tarima
        const mon = A.monte;
        for (let j = 0; j < NA; j++) { const g = GR[NR][j], h = GR[NR][j + 1], ref = P(0, 0, 0), q = (o, z) => P(o.x, o.y, z), f0 = -1.5, cap = (o, k) => { const t = Math.atan2(o.y, o.x), H = o.z - f0; return o.z - Math.min(H, [0, 0.28, 0.28 + 0.34 * H + 0.1 * Math.sin(t * 9 + ph), 0.28 + 0.7 * H + 0.12 * Math.sin(t * 6), H][k]); };
          [cPasto2, cTierra, por(cTierra, 0.72), cRoca].forEach((c, k) => cara(mon.F, [q(g, cap(g, k + 1)), q(h, cap(h, k + 1)), q(h, cap(h, k)), q(g, cap(g, k))], por(c, 0.92 + 0.12 * hz((j >> 2) * 5 + k, 22)), ref)); }
        cil(mon.F, 0, 0, 31.5, 31.5, -2.2, -1.62, 160, cBase, null); cil(mon.F, 0, 0, 31.5, 31.3, -1.62, -1.5, 160, por(cBase, 1.5), por(cBase, 1.25));

        // ================= el río: cinta con su corriente; el salto, los rápidos y la cascada del borde
        const agua = (acc, tipo, ord) => {
          const g = malla.geometria(acc); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(acc.f), 3));
          const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...ctx.uComun(), uBrillo: { value: 1 }, uTT: { value: 0 }, uTipo: { value: tipo }, uEsc: { value: M }, uN: { value: noche && tipo > 0.5 ? 1 : 0 }, cEsp: { value: mx(cl1, cAguaR, 0.12) } },
            vertexShader: "attribute vec3 color, aF; varying vec3 vCol, vPos, vF; void main(){ vCol = color; vF = aF; vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
            fragmentShader: ctx.GLSL_COMUN + "uniform float uBrillo, uTT, uTipo, uEsc, uN; uniform vec3 cEsp; varying vec3 vCol, vPos, vF; void main(){ vec3 c = vCol; vec2 q = vPos.xz / uEsc;" +
              " if (uTipo < 0.5) { float v = vF.x - uTT * mix(1.7, 3.4, vF.z), n = ruido2(vec2(v * 0.9, vF.y * 3.0)) * 0.55 + ruido2(vec2(v * 2.3 + 4.0, vF.y * 6.5)) * 0.45; c *= 0.82 + 0.4 * n; float e = smoothstep(mix(0.7, 0.3, vF.z), mix(0.86, 0.6, vF.z), n) + 0.55 * smoothstep(0.72, 0.98, abs(vF.y) + 0.25 * (n - 0.5)); c = mix(c, cEsp, clamp(e, 0.0, 1.0) * mix(0.55, 0.92, vF.z)); }" +
              " else { float a = ruido2(q * 2.1 + vec2(uTT * 0.5, uTT * 0.3)), b = ruido2(q * 2.7 - vec2(uTT * 0.4, -uTT * 0.45) + 5.0), r = 1.0 - abs(a - b) * 5.0; c *= 0.93 + 0.12 * a; c = mix(c, cEsp, 0.3 * smoothstep(0.6, 1.0, r)); }" +
              " c *= uBrillo; c *= mix(vec3(1.0), vec3(1.0) / max(uHora, vec3(0.05)), 0.75 * uN); gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
          const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ord; scene.add(o); return m;
        };
        const cinA = (pts, col, NC) => { const acc = malla.nueva(); acc.f = []; let s = 0; pts.forEach((q, i) => { const e = pts[Math.max(0, i - 1)], h = pts[Math.min(pts.length - 1, i + 1)], dx = h[0] - e[0], dy = h[1] - e[1], l = Math.hypot(dx, dy) || 1; if (i) s += Math.hypot(q[0] - e[0], q[1] - e[1], q[2] - e[2]);
          const cae = liso(0.12, 0.8, (e[2] - h[2]) / l); for (let j = 0; j < NC; j++) { const o = -1 + 2 * j / (NC - 1), X = P(q[0] - dy / l * q[3] * o, q[1] + dx / l * q[3] * o, q[2] + 0.03); acc.pos.push(...X); const c = por(col, 1.08 - 0.22 * (1 - Math.abs(o))); acc.col.push(c.r, c.g, c.b); acc.f.push(s, o, q[4] === undefined ? cae : q[4]); if (i && j) { const b = i * NC + j; acc.idx.push(b - NC - 1, b - 1, b - NC, b - NC, b - 1, b); } } }); return acc; };
        const CR = curva(16).filter((q) => Math.hypot(q[0], q[1]) < 29.95).map((q) => [q[0], q[1], q[2], q[3] * 1.22]);
        const u0 = CR[CR.length - 1], uL = Math.hypot(u0[0], u0[1]), ux = u0[0] / uL, uy = u0[1] / uL; for (const [r, z, e] of [[30.08, -0.57, 0.5], [30.28, -0.75, 1], [30.42, -1.05, 1], [30.5, -1.46, 1], [30.9, -1.47, 0.8]]) CR.push([ux * r, uy * r, z, 1.75, e]);
        const mRio = agua(cinA(CR, cAguaR, 9), 0, 4), rioB = A.rio;
        for (let k = 0, n = 0; k < 900 && n < 170; k++) { const q = CR[Math.floor(hz(k, 31) * (CR.length - 14)) + 6], h = CR[Math.min(CR.length - 1, CR.indexOf(q) + 1)], dx = h[0] - q[0], dy = h[1] - q[1], l = Math.hypot(dx, dy) || 1, sg = hz(k, 32) < 0.5 ? -1 : 1, o = q[3] * (0.88 + 0.35 * hz(k, 33)) * sg, x = q[0] - dy / l * o, y = q[1] + dx / l * o; if (Math.hypot(x, y) > 29.3 || (Math.abs(y - 1) < 1.5 && x < 0) || Math.hypot(x + 8.8, y + 2.6) < 0.8) continue; const r = 0.13 + 0.26 * hz(k, 34); grumo(rioB.F, x, y, Math.max(alto(x, y), q[2] - 0.05) + r * 0.2, r, r * 0.65, por(cRoca, 0.95 + 0.5 * hz(k, 35)), k, 0); n++; }

        // ================= los cerros: bosque denso; árboles sueltos y matas en el valle
        const CAM = [[[-5.4, 0.9], [-11.6, 1.1], [-12.4, 2.6], [-14.2, 5], [-16, 6.4]], [[-12, 1.2], [-13.6, 0.7], [-24.5, -0.9]], [[5.4, 0.9], [8.2, 1.9], [9.2, 4.2], [11, 6.4], [12.5, 6.9]], [[7.9, 1.6], [9.6, 0.2], [11.2, -0.6]], [[0, -5.4], [0.2, -6.4]]];
        const cercaCam = (x, y, m) => CAM.some((L) => L.some((g, i) => { if (!i) return false; const h = L[i - 1], dx = g[0] - h[0], dy = g[1] - h[1], u = cl(((x - h[0]) * dx + (y - h[1]) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - h[0] - dx * u, y - h[1] - dy * u) < m; }));
        const libre = (x, y, m) => { const r = Math.hypot(x, y); if (r > 29.1 || r < 7 || y < -12.6) return false; for (const k in ZONAS) if (enZona(k, x, y, m)) return false; const [d, , w] = rio(x, y); return d > w + 0.75 && !cercaCam(x, y, 1.1); };
        for (let gx = -23, q = 0; gx < 23; gx++) for (let gy = 4; gy < 23; gy++) { q++; const x = (gx + 0.8 * hz(q, 51)) * 1.28, y = (gy + 0.8 * hz(q, 52)) * 1.28; if (!libre(x, y, 0.7)) continue; const z = alto(x, y); if (z < 3.1 && hz(q, 53) > 0.16) continue; if (z > 10.6 && hz(q, 53) > 0.3) continue; if (y > 9 && y < 12.6 && Math.abs(x) < 9 && z < 3) continue;
          const h = 1.55 + 1.15 * hz(q, 54); if (z > 5.5 ? hz(q, 55) < 0.82 : hz(q, 55) < 0.4) pino(mon.V, x, y, h * 1.18, q); else arbol(mon.V, x, y, h, q); }
        for (let k = 0, n = 0; k < 500 && n < 16; k++) { const x = -29 + 58 * hz(k, 61), y = -12 + 17 * hz(k, 62); if (!libre(x, y, 0.8)) continue; arbol(mon.V, x, y, 2.2 + 1.1 * hz(k, 63), 4000 + k); n++; }
        for (let k = 0, n = 0; k < 900 && n < 120; k++) { const x = -29 + 58 * hz(k, 64), y = -12.4 + 22 * hz(k, 65); if (!libre(x, y, 0.25)) continue; const r = 0.16 + 0.22 * hz(k, 66); grumo(mon.V, x, y, alto(x, y) + r * 0.5, r, r * 0.8, cHojas[k % 3], 5000 + k, 0.12); n++; }
        for (const L of CAM) franja(mon.F, L, 0.62, 0.05, cVia);

        // ================= el centro: plaza empedrada y el pedestal VACÍO
        const cen = A.centro;
        for (let r = 0; r < 7; r++) { const r0 = r * 0.8, r1 = r0 + 0.76, n = Math.max(6, r * 9 + 6); for (let i = 0; i < n; i++) { const Q = []; for (const [rr, j] of [[r0, 0], [r1, 0], [r1, 0.5], [r1, 1], [r0, 1], [r0, 0.5]]) { const t = TAU * (i + 0.03 + 0.94 * j) / n + r * 0.4; Q.push(P(rr * Math.cos(t), rr * Math.sin(t), 0.07)); } cara(cen.F, Q, por(mx(cPiedra, cVia, 0.35), 0.84 + 0.2 * hz(i + r * 71, 71)), P(0, 0, -3)); } }
        cil(cen.F, 0, 0, 5.75, 5.75, -0.2, 0.05, 72, por(cPiedra, 0.7), por(cPiedra, 0.62));
        for (let i = 0; i < 48; i++) { const t = TAU * (i + 0.5) / 48; if (Math.abs(Math.sin(t) - 0.16) < 0.2 || (Math.sin(t) < -0.9)) continue; const f = marco(5.72 * Math.cos(t), 5.72 * Math.sin(t), t); cajaF(cen.F, f, -0.13, 0.13, -0.34, 0.34, 0, 0.3, por(cPiedra, 0.92 + 0.12 * hz(i, 72))); }
        const ped = !!p.pedestal, zL = ped ? ZPED : 0.09;
        if (ped) { cil(cen.F, 0, 0, 3.5, 3.5, 0, 0.26, 48, cPiedra, mx(cPiedra, cl1, 0.1)); cil(cen.F, 0, 0, 3, 3, 0.26, 0.52, 48, cPiedra, mx(cPiedra, cl1, 0.18)); cil(cen.F, 0, 0, 2.35, 2.3, 0.52, 0.78, 48, cPiedraC); cil(cen.F, 0, 0, 2.3, 1.85, 0.78, 0.94, 48, cPiedraC, null); cil(cen.F, 0, 0, 1.82, 1.76, 0.94, 2.08, 48, cPiedra, null);
          for (let i = 0; i < 16; i++) { const t = TAU * i / 16; cajaF(cen.F, marco(1.8 * Math.cos(t), 1.8 * Math.sin(t), t), -0.1, 0.09, -0.11, 0.11, 0.94, 2.08, cPiedraC); }
          cil(cen.F, 0, 0, 1.85, 2.12, 2.08, 2.26, 48, cPiedraC, null); cil(cen.F, 0, 0, RPED, RPED, 2.26, ZPED, 48, cPiedraC, mx(cPiedraC, cl1, 0.45)); cil(cen.F, 0, 0, 1.86, 1.86, ZPED, ZPED + 0.015, 48, cPiedra, cPiedra); }

        // ================= la finca: cuatro parcelas, canal con compuerta, aspersores, bodega y tanque
        const fin = A.finca, suelo0 = (x, y) => alto(x, y);
        const PAR = [[-19, -13.2, -5.9, -1.9, 0], [-26, -19.6, -5.9, -1.9, 1], [-19, -13.2, -11.7, -7.3, 2], [-25.6, -19.6, -11.2, -7.3, 3]];
        for (const [x0, x1, y0, y1, tipo] of PAR) {
          const dentro = (x, y) => Math.hypot(x, y) < 28.9; { const nx = 14, ny = 10; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const Q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [mez(x0, x1, a / nx), mez(y0, y1, b / ny)]); if (Q.every((g) => dentro(g[0], g[1]))) cara(fin.F, Q.map((g) => P(g[0], g[1], suelo0(g[0], g[1]) + 0.07)), por(cArado, 0.92 + 0.16 * hz(i * 31 + j + tipo * 997, 81)), P(x0, y0, -5)); } }
          const paso = [0.62, 0.52, 0.56, 0.95][tipo]; for (let y = y0 + 0.3, r = 0; y < y1 - 0.1; y += paso, r++) { for (let x = x0 + 0.2; x < x1 - 0.3; x += 0.6) if (dentro(x + 0.6, y - 0.2)) { const q = (a, b, z) => P(a, b, suelo0(a, b) + z), xe = Math.min(x1 - 0.1, x + 0.6); for (const s of [-1, 1]) cara(fin.F, [q(x, y + s * 0.2, 0.07), q(xe, y + s * 0.2, 0.07), q(xe, y, 0.2), q(x, y, 0.2)], por(cArado, 1.15), P(x, y, -2)); }
            const dx = [0.34, 0.46, 0.4, 0.85][tipo]; for (let x = x0 + 0.35, c = 0; x < x1 - 0.2; x += dx, c++) { if (!dentro(x, y - 0.3)) continue; const k = 6000 + tipo * 5000 + r * 71 + c, z = suelo0(x, y) + 0.18, xx = x + 0.08 * (hz(k, 82) - 0.5);
              if (tipo === 0) { const h = 0.95 + 0.35 * hz(k, 83), col = por(cHojas[2], 1.05 + 0.25 * hz(k, 84)); tubo(fin.V, [xx, y, z], [xx, y, z + h], 0.025, 4, col); for (let j = 0; j < 5; j++) { const t = hz(k, 85) * 3 + j * 2.5, L = 0.34, zz = z + h * (0.25 + 0.15 * j), c_ = Math.cos(t), s_ = Math.sin(t); cara(fin.V, [P(xx, y, zz), P(xx + c_ * L * 0.55 - s_ * 0.05, y + s_ * L * 0.55 + c_ * 0.05, zz + 0.2), P(xx + c_ * L, y + s_ * L, zz + 0.08), P(xx + c_ * L * 0.55 + s_ * 0.05, y + s_ * L * 0.55 - c_ * 0.05, zz + 0.16)], col, P(xx, y, z - 1), 0.25); } }
              else if (tipo === 1) grumo(fin.V, xx, y, z + 0.08, 0.17, 0.14, por(mx(bien, cHojas[2], 0.45), 0.95 + 0.25 * hz(k, 86)), k, 0.03);
              else if (tipo === 2) { for (let j = 0; j < 4; j++) { const t = j * 1.57 + hz(k, 87); cara(fin.V, [P(xx, y, z), P(xx + 0.14 * Math.cos(t + 0.4), y + 0.14 * Math.sin(t + 0.4), z + 0.17), P(xx + 0.2 * Math.cos(t), y + 0.2 * Math.sin(t), z + 0.24)], cHojas[0], P(xx, y, z - 1), 0.05); } }
              else { tubo(fin.V, [xx, y, z], [xx, y, z + 0.35], 0.04, 5, cMadera); grumo(fin.V, xx, y, z + 0.6, 0.33, 0.36, por(cHojas[1], 1.1 + 0.2 * hz(k, 88)), k, 0.1); for (let j = 0; j < 4; j++) { const t = j * 1.6 + hz(k, 89) * 3; grumo(fin.V, xx + 0.3 * Math.cos(t), y + 0.3 * Math.sin(t), z + 0.5 + 0.12 * j, 0.055, 0.055, mx(mal, cLuz, 0.35), k + j, 0.1); } } } }
        }
        const CAN = [[-9.6, -2.7], [-12.2, -3.4], [-12.65, -4.6], [-12.75, -6.6], [-25.8, -6.6]], cz = (x, y) => Math.max(alto(x, y), -0.1); franja(fin.F, CAN, 0.42, 0.1, por(cPiedra, 0.95), cz);
        const canP = []; for (let i = 0; i + 1 < CAN.length; i++) for (let j = 0; j < 14; j++) { const x = mez(CAN[i][0], CAN[i + 1][0], j / 14), y = mez(CAN[i][1], CAN[i + 1][1], j / 14); canP.push([x, y, cz(x, y) + 0.1, 0.25, 0.05]); } canP.push([-25.8, -6.6, cz(-25.8, -6.6) + 0.1, 0.25, 0.05]); const mCan = agua(cinA(canP, cAguaR, 5), 0, 4);
        { const f = marco(-10.9, -3.05, -0.26), z = cz(-10.9, -3.05); for (const s of [-0.5, 0.5]) cajaF(fin.F, f, -0.09, 0.09, s - 0.08, s + 0.08, z, z + 1.05, cPiedraC); cajaF(fin.F, f, -0.05, 0.05, -0.42, 0.42, z + 0.42, z + 0.85, cMadera); cajaF(fin.F, f, -0.1, 0.1, -0.62, 0.62, z + 1.05, z + 1.17, cPiedraC); cil(fin.F, -10.9, -3.05, 0.03, 0.03, z + 1.17, z + 1.45, 8, cGris); cil(fin.F, -10.9, -3.05, 0.2, 0.2, z + 1.45, z + 1.5, 14, mx(mal, cGris, 0.3)); }
        { const f = marco(-23, 0.25, 0.05), L = lados(f, -1.9, 1.9, -1, 1); cajaF(fin.F, f, -2.05, 2.05, -1.15, 1.15, -0.1, 0.16, por(cPiedra, 0.8)); cajaF(fin.F, f, -1.9, 1.9, -1, 1, 0.16, 1.9, mx(cMuro, tm, 0.35)); techo2(fin.F, f, -1.9, 1.9, -1, 1, 1.9, 0.8, mx(cGris, cl1, 0.2), mx(cMuro, tm, 0.35)); puerta(fin, L[0], 1.2, 0.16, 1.15, 1.35, mx(cMadera, bien, 0.3)); ventana(fin, L[0], 2.9, 0.8, 0.6, 0.6); ventana(fin, L[1], 1, 0.8, 0.6, 0.6); for (let i = 0; i < 5; i++) cajaF(fin.F, marco(-20.6 + 0.42 * (i % 3), 0.1 + 0.36 * (i > 2 ? 1 : 0), 0.2 * i), -0.18, 0.18, -0.14, 0.14, 0, 0.3, por(cMadera, 1.6)); }
        { const x = -18.2, y = 0.3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tubo(fin.F, [x + 0.62 * a, y + 0.62 * b, 0], [x + 0.45 * a, y + 0.45 * b, 1.9], 0.06, 6, cMadera); for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { tubo(fin.F, [x + 0.6 * a, y + 0.6 * b, 0.35], [x + 0.48 * c, y + 0.48 * d, 1.6], 0.03, 5, cMadera); } cajaF(fin.F, marco(x, y, 0), -0.7, 0.7, -0.7, 0.7, 1.9, 2, cMadera); cil(fin.F, x, y, 0.62, 0.62, 2, 3.1, 24, mx(cMuro, C("mar"), 0.35)); for (const z of [2.25, 2.55, 2.85]) cil(fin.F, x, y, 0.645, 0.645, z, z + 0.05, 24, mx(cGris, C("mar"), 0.3), null); cil(fin.F, x, y, 0.66, 0.1, 3.1, 3.4, 24, cGris); tubo(fin.F, [x + 0.3, y - 0.3, 0], [x + 0.3, y - 0.3, 2], 0.04, 6, cGris); }
        for (let x = -26.2; x < -13; x += 1.1) if (Math.hypot(x, 1.5) < 29) { cil(fin.F, x, 1.45, 0.05, 0.05, -0.1, 0.75, 6, cMadera); if (x < -14.2) for (const z of [0.35, 0.62]) tubo(fin.F, [x, 1.45, z], [x + 1.1, 1.45, z], 0.025, 4, cMadera); }
        // los aspersores: el tubo fijo y, aparte, dos chorros que giran
        const ASP = [[-22.8, -3.9], [-16.1, -9.5], [-22.6, -9.2]].map(([x, y], i) => { cil(fin.F, x, y, 0.05, 0.04, 0, 0.95, 8, cGris); cil(fin.F, x, y, 0.09, 0.09, 0.95, 1.05, 10, cGris); const acc = nv(), [X, Y] = W(x, y), z0 = s0 + (ZB + 1.02) * M;
          for (const sg of [0, Math.PI]) for (const w of [0, 1]) { let an = null; for (let j = 0; j <= 14; j++) { const u = j / 14, r = 2.1 * u, z = 1.35 * u - 2.3 * u * u, e = 0.02 + 0.085 * u, c = Math.cos(sg), s = Math.sin(sg), q = (o, h) => [(c * r - s * o) * M, (z + h) * M, (s * r + c * o) * M], pr = w ? [q(0, e), q(0, -e)] : [q(e, 0), q(-e, 0)]; if (an) cara(acc, [an[0], an[1], pr[1], pr[0]], mx(cl1, cAguaR, 0.25), null, 0, true); an = pr; } }
          const m = malla.poner(acc, malla.material({ alfa: 0.72 }), 7); m.position.set(X, z0, -Y); return { m, x, y, X, Y, i }; });

        // ================= la planta industrial: nave en dientes de sierra, chimenea, tanques, tubería desde el río
        const pla = A.planta, zP = 2.2;
        cajaF(pla.F, marco(16.5, 9.35, 0), -7.7, 7.7, -3.3, 3.3, zP - 0.4, zP + 0.08, por(cGris, 0.9), mx(cGris, cPiedra, 0.5));
        { const f = marco(16.4, 10.4, 0), z0 = zP + 0.08, zt = z0 + 2.9, nave = mx(cMuro, C("mar"), 0.16), L = lados(f, -4.4, 4.4, -2.1, 2.1); cajaF(pla.F, f, -4.4, 4.4, -2.1, 2.1, z0, zt, nave); for (const w of L) { bloqueP(pla.F, w, 0, w.L, z0, z0 + 0.35, 0, 0.06, por(cGris, 0.8)); for (let s = 0.4; s < w.L; s += 0.4) bloqueP(pla.F, w, s - 0.025, s + 0.025, z0 + 0.35, zt, 0, 0.045, por(nave, 0.86)); }
          for (let i = 0; i < 4; i++) { const x0 = -4.4 + 2.2 * i, x1 = x0 + 2.2, q = (u, v, z) => { const [x, y] = f(u, v); return P(x, y, z); }, ref = q((x0 + x1) / 2, 0, zt), zh = zt + 1.15; cara(pla.F, [q(x0, -2.2, zh), q(x0, 2.2, zh), q(x1, 2.2, zt), q(x1, -2.2, zt)], mx(cGris, cl1, 0.3), ref); cara(pla.F, [q(x0, -2.2, zt), q(x0, 2.2, zt), q(x0, 2.2, zh), q(x0, -2.2, zh)], cGris, ref); cara(pla.L, [q(x0 - 0.03, -2, zt + 0.2), q(x0 - 0.03, 2, zt + 0.2), q(x0 - 0.03, 2, zh - 0.15), q(x0 - 0.03, -2, zh - 0.15)], cHueco, ref); for (const y of [-2.2, 2.2]) cara(pla.F, [q(x0, y, zt), q(x1, y, zt), q(x0, y, zh)], por(nave, 0.95), ref); for (const y of [-1.1, 0, 1.1]) tubo(pla.F, [f(x0, y)[0], f(x0, y)[1], zh], [f(x1, y)[0], f(x1, y)[1], zt], 0.03, 4, cGris); }
          for (const s of [1.6, 4.4]) { panel(pla.F, L[0], s - 0.95, s + 0.95, z0, z0 + 2.05, 0.06, por(cGris, 0.6)); for (let k = 0; k < 7; k++) bloqueP(pla.F, L[0], s - 0.85, s + 0.85, z0 + 0.04 + 0.28 * k, z0 + 0.27 + 0.28 * k, 0.06, 0.1, mx(cGris, cl1, 0.35)); } puerta(pla, L[0], 6.3, z0, 0.6, 1.5, mx(cMadera, mal, 0.4)); for (const s of [7.2, 8.1]) ventana(pla, L[0], s, z0 + 1, 0.55, 0.75); for (const s of [1.1, 2.1, 3.1]) ventana(pla, L[1], s, z0 + 1.3, 0.6, 0.7); }
        { const x = 22.5, y = 10.6, z0 = zP + 0.08; cajaF(pla.F, marco(x, y, 0), -1, 1, -1, 1, z0, z0 + 0.9, por(cTeja, 0.9)); cil(pla.F, x, y, 0.72, 0.44, z0 + 0.9, 13.4, 28, mx(cMuro, cTeja, 0.45), por(cHueco, 0.5)); for (const [z, r, h] of [[11.5, 0.52, 0.9], [9.3, 0.575, 0.9]]) cil(pla.F, x, y, r, r - 0.03, z, z + h, 28, mal, null); cil(pla.F, x, y, 0.55, 0.55, 13.2, 13.5, 28, cGris, por(cHueco, 0.5)); for (let z = z0 + 1.2; z < 13; z += 0.36) cajaF(pla.F, marco(x, y - mez(0.75, 0.5, (z - 3) / 10), 0), -0.13, 0.13, -0.05, 0.02, z, z + 0.05, cGris); }
        for (const [x, y, r, h] of [[10.1, 11.4, 1.05, 3.2], [10.1, 8.8, 0.95, 2.5]]) { cil(pla.F, x, y, r + 0.12, r + 0.12, zP, zP + 0.25, 28, cGris); cil(pla.F, x, y, r, r, zP + 0.25, zP + h, 28, cMuro); for (let k = 1; k < 4; k++) cil(pla.F, x, y, r + 0.03, r + 0.03, zP + h * k / 4, zP + h * k / 4 + 0.06, 28, cGris, null); cil(pla.F, x, y, r + 0.04, 0.1, zP + h, zP + h + 0.42, 28, mx(cGris, cl1, 0.25)); }
        { const cT = mx(C("mar"), cGris, 0.35), z = zP + 0.62, T = [[-7.6, 11.6, z], [-6, 11.6, z], [6.4, 11.6, z], [9.1, 11.6, z]]; for (let i = 0; i + 1 < T.length; i++) tubo(pla.F, T[i], T[i + 1], 0.13, 10, cT); tubo(pla.F, [-7.6, 11.6, 1.9], [-7.6, 11.6, z], 0.13, 10, cT); for (let x = -5; x < 9; x += 1.9) { const g = alto(x, 11.6); cajaF(pla.F, marco(x, 11.6, 0), -0.09, 0.09, -0.2, 0.2, g - 0.1, z - 0.1, cPiedraC); cil(pla.F, x + 0.9, 11.6, 0.001, 0.001, z, z, 3, cT, null); } cajaF(pla.F, marco(-6.3, 11.6, 0), -0.5, 0.5, -0.42, 0.42, alto(-6.3, 11.6) - 0.3, z + 0.45, mx(cMuro, C("mar"), 0.25), cGris); tubo(pla.F, [10.1, 10.4, zP + 1.9], [10.1, 9.7, zP + 1.9], 0.09, 8, cT); tubo(pla.F, [11, 11.4, zP + 2.4], [12.1, 11.4, zP + 2.4], 0.09, 8, cT); }
        for (let i = 0; i < 6; i++) cajaF(pla.F, marco(19.6 + 0.75 * (i % 3), 7.2 + 0.7 * Math.floor(i / 3), 0.06 * i), -0.3, 0.3, -0.28, 0.28, zP + 0.08, zP + 0.62 + 0.3 * hz(i, 91), por(mx(cMadera, ta, 0.5), 1 + 0.2 * hz(i, 92)));
        for (const x of [9.3, 23.8]) arbol(pla.V, x, 6.4, 2.3, 700 + Math.round(x));

        // ================= el hotel: dos pisos con balcones, terraza, piscina, sombrillas, camastros y palmas
        const hot = A.hotel, cH = mx(cMuro, cLuz, 0.12), f2 = marco(20.2, -0.05, 0);
        { const X0 = -5.2, X1 = 5.2, Y0 = -1.5, Y1 = 1.5, L = lados(f2, X0, X1, Y0, Y1); cajaF(hot.F, f2, X0 - 0.2, X1 + 0.2, Y0 - 0.9, Y1 + 0.2, -0.2, 0.2, por(cPiedra, 0.95)); cajaF(hot.F, f2, X0, X1, Y0, Y1, 0.2, 4.9, cH); cajaF(hot.F, f2, X0 - 0.25, X1 + 0.25, Y0 - 0.3, Y1 + 0.2, 4.9, 5.1, cl1); cajaF(hot.F, f2, -1.3, 1.3, -0.6, 0.9, 5.1, 5.9, cH, cGris); for (const x of [-4, -2.9, 3.2]) cajaF(hot.F, f2, x - 0.3, x + 0.3, 0.2, 0.8, 5.1, 5.45, cGris);
          for (const z of [0.2, 2.6]) for (let i = 0; i < 6; i++) { const s = 0.87 + 1.73 * i; if (z < 1 && (i === 2 || i === 3)) continue; panel(hot.L, L[0], s - 0.5, s + 0.5, z + 0.12, z + 1.8, 0.04, cHueco); for (const o of [-0.54, 0, 0.54]) panel(hot.F, L[0], s + o - 0.035, s + o + 0.035, z, z + 1.87, 0.06, cl1); bloqueP(hot.F, L[0], s - 0.54, s + 0.54, z + 1.8, z + 1.88, 0, 0.08, cl1); if (z > 1) { bloqueP(hot.F, L[0], s - 0.72, s + 0.72, z - 0.1, z + 0.02, 0, 0.72, cl1); for (let j = 0; j <= 8; j++) bloqueP(hot.F, L[0], s - 0.7 + 0.175 * j - 0.015, s - 0.7 + 0.175 * j + 0.015, z, z + 0.62, 0.66, 0.69, cGris); bloqueP(hot.F, L[0], s - 0.72, s + 0.72, z + 0.62, z + 0.68, 0.63, 0.72, cMadera); } }
          panel(hot.L, L[0], 4.1, 6.3, 0.2, 2.1, 0.04, cHueco); for (const s of [4.05, 5.2, 6.35]) bloqueP(hot.F, L[0], s - 0.05, s + 0.05, 0.2, 2.15, 0, 0.08, cMadera); bloqueP(hot.F, L[0], 3.7, 6.7, 2.2, 2.36, 0, 1.15, mx(cAguaR, cl1, 0.3)); for (const s of [3.85, 6.55]) bloqueP(hot.F, L[0], s - 0.06, s + 0.06, 0.2, 2.2, 1, 1.1, cl1); for (const k of [1, 3]) for (const z of [1, 3.3]) for (const s of [0.9, 2.1]) ventana(hot, L[k], s, z, 0.6, 0.85, cl1); }
        const PZ = [11.4, 18.2, -5.7, -3.1], zD = 0.34; { const D = [10.3, 22.6, -6.5, -2.2], f = marco(0, 0, 0); for (const [a, b, c, d] of [[D[0], PZ[0], D[2], D[3]], [PZ[1], D[1], D[2], D[3]], [PZ[0], PZ[1], D[2], PZ[2]], [PZ[0], PZ[1], PZ[3], D[3]]]) { const nx = Math.max(1, Math.round((b - a) / 0.75)), ny = Math.max(1, Math.round((d - c) / 0.6)); cajaF(hot.F, f, a, b, c, d, -0.5, zD - 0.01, por(cPiedraC, 0.8)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = mez(a, b, i / nx), y = mez(c, d, j / ny); cara(hot.F, [P(x + 0.02, y + 0.02, zD), P(x + (b - a) / nx - 0.02, y + 0.02, zD), P(x + (b - a) / nx - 0.02, y + (d - c) / ny - 0.02, zD), P(x + 0.02, y + (d - c) / ny - 0.02, zD)], por(cPiedraC, 0.95 + 0.1 * hz(i * 17 + j + Math.round(a * 7), 93)), P(x, y, -4)); } }
          for (const [a, b, c, d] of [[PZ[0] - 0.14, PZ[1] + 0.14, PZ[2] - 0.14, PZ[2]], [PZ[0] - 0.14, PZ[1] + 0.14, PZ[3], PZ[3] + 0.14], [PZ[0] - 0.14, PZ[0], PZ[2], PZ[3]], [PZ[1], PZ[1] + 0.14, PZ[2], PZ[3]]]) cajaF(hot.F, f, a, b, c, d, zD, zD + 0.06, cl1); for (const y of [-4.9, -4.5]) for (const z of [zD + 0.5]) { tubo(hot.F, [PZ[1] + 0.12, y, zD], [PZ[1] + 0.12, y, z], 0.03, 6, cGris); tubo(hot.F, [PZ[1] + 0.12, y, z], [PZ[1] - 0.3, y, zD - 0.1], 0.03, 6, cGris); } }
        const aP = malla.nueva(); aP.f = []; { const nx = 12, ny = 5; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { aP.pos.push(...P(mez(PZ[0], PZ[1], i / nx), mez(PZ[2], PZ[3], j / ny), zD - 0.1)); const c = por(cPisc, 0.82 + 0.28 * i / nx); aP.col.push(c.r, c.g, c.b); aP.f.push(0, 0, 0); if (i && j) { const b = j * (nx + 1) + i; aP.idx.push(b - nx - 2, b - nx - 1, b, b - nx - 2, b, b - 1); } } } const mPis = agua(aP, 1, 4);
        [[19.4, -5.3], [21.4, -5.3], [21.2, -3.1]].forEach(([x, y], i) => { cil(hot.F, x, y, 0.035, 0.035, zD, zD + 1.75, 8, cl1, null); const n = 12, c = [mx(mal, cl1, 0.15), mx(C("mar"), cl1, 0.2), mx(cLuz, mal, 0.25)][i]; for (let j = 0; j < n; j++) { const t0 = TAU * j / n, t1 = TAU * (j + 1) / n; cara(hot.F, [P(x + 0.95 * Math.cos(t0), y + 0.95 * Math.sin(t0), zD + 1.45), P(x + 0.95 * Math.cos(t1), y + 0.95 * Math.sin(t1), zD + 1.45), P(x, y, zD + 1.9)], j & 1 ? cl1 : c, P(x, y, zD)); }
          for (const o of [-0.62, 0.62]) { const g = marco(x + o, y, 0); cajaF(hot.F, g, -0.26, 0.26, -0.85, 0.35, zD + 0.2, zD + 0.29, cl1); for (const a of [-0.2, 0.2]) for (const b of [-0.75, 0.25]) cajaF(hot.F, g, a - 0.025, a + 0.025, b - 0.025, b + 0.025, zD, zD + 0.2, cGris); const q = (u, v, z) => { const [X, Y] = g(u, v); return P(X, Y, z); }; cara(hot.F, [q(-0.26, 0.3, zD + 0.28), q(0.26, 0.3, zD + 0.28), q(0.26, 0.75, zD + 0.72), q(-0.26, 0.75, zD + 0.72)], cl1, q(0, 0.9, 0)); } });
        [[10.6, -6, 3.4], [10.7, -2.7, 3.9], [14.2, -1.5, 3.3], [23.4, -6, 3.6], [24.6, -4.1, 4.2], [25.7, -2.6, 3.4]].forEach(([x, y, h], i) => palma(hot.V, x, y, h, 800 + i, y > -6.4 && x < 22.6 && y < -2.2 ? zD : undefined)); for (let i = 0; i < 16; i++) { const x = 15.2 + 0.66 * i; if (Math.abs(x - 20.2) < 1.8) continue; grumo(hot.V, x, -2, 0.42, 0.27, 0.3, cHojas[i % 3], 860 + i, 0.05); }

        // ================= el pueblo: edificio municipal, casas, plaza, faroles y el chorro público
        const pue = A.pueblo, z0 = 2.2;
        { const x0 = -22.6, x1 = -13, y0 = 5.7, y1 = 9.1, nx = 16, ny = 6; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = mez(x0, x1, i / nx), b = mez(y0, y1, j / ny), e = (x1 - x0) / nx - 0.04, g = (y1 - y0) / ny - 0.04; cara(pue.F, [P(a, b, z0 + 0.06), P(a + e, b, z0 + 0.06), P(a + e, b + g, z0 + 0.06), P(a, b + g, z0 + 0.06)], por(mx(cPiedra, cVia, 0.4), ((i + j) & 1 ? 0.92 : 1.04) + 0.08 * hz(i * 9 + j, 101)), P(a, b, -4)); } }
        { const f = marco(-18.7, 10.7, 0), X = 3.7, cM = mx(cMuro, cl1, 0.35), L = lados(f, -X, X, -1.35, 1.35), zt = z0 + 4.3; cajaF(pue.F, f, -X - 0.25, X + 0.25, -1.75, 1.5, z0 - 0.2, z0 + 0.22, cPiedra); cajaF(pue.F, f, -X, X, -1.35, 1.35, z0 + 0.22, zt, cM); bloqueP(pue.F, L[0], -0.06, 2 * X + 0.06, z0 + 2.25, z0 + 2.42, 0, 0.14, cPiedraC); bloqueP(pue.F, L[0], 0, 2 * X, z0 + 0.22, z0 + 0.55, 0, 0.05, por(cPiedra, 0.85)); cajaF(pue.F, f, -X - 0.18, X + 0.18, -1.55, 1.5, zt, zt + 0.2, cPiedraC); for (let i = 0; i < 19; i++) cajaF(pue.F, f, -X + 0.06 + 0.4 * i, -X + 0.24 + 0.4 * i, -1.5, -1.38, zt + 0.2, zt + 0.5, cPiedraC); cajaF(pue.F, f, -X, X, -1.55, -1.33, zt + 0.5, zt + 0.6, cPiedraC); techo2(pue.F, f, -X, X, -1.2, 1.35, zt + 0.2, 0.75, cTeja, cM);
          for (let i = 0; i < 7; i++) { const s = 0.53 + 1.057 * i; arco(pue, L[0], s, z0 + 0.22, i === 3 ? 0.84 : 0.7, 1.78, cPiedraC); arco(pue, L[0], s, z0 + 2.65, 0.52, 1.2, cPiedraC); bloqueP(pue.F, L[0], s - 0.4, s + 0.4, z0 + 2.5, z0 + 2.6, 0, 0.24, cPiedraC); if (i < 6) bloqueP(pue.F, L[0], s + 0.47, s + 0.59, z0 + 0.22, zt, 0, 0.09, cPiedraC); } for (const k of [1, 3]) for (const s of [0.8, 1.9]) for (const z of [0.9, 2.8]) ventana(pue, L[k], s, z0 + z, 0.5, 0.85, cPiedraC);
          // la torrecilla: dos cuerpos, un vano de campana y su cúpula (sin rótulo, bandera ni escudo)
          const g = marco(-18.7, 10.1, 0), Lt = lados(g, -0.85, 0.85, -0.72, 0.8); cajaF(pue.F, g, -0.85, 0.85, -0.72, 0.8, zt + 0.2, zt + 1.7, cM); cajaF(pue.F, g, -1, 1, -0.87, 0.95, zt + 1.7, zt + 1.85, cPiedraC); arco(pue, Lt[0], 0.85, zt + 0.55, 0.62, 1, cPiedraC); arco(pue, Lt[1], 0.76, zt + 0.55, 0.6, 1, cPiedraC); arco(pue, Lt[3], 0.76, zt + 0.55, 0.6, 1, cPiedraC); let ra = 0.78; for (let k = 1; k <= 5; k++) { const r = 0.78 * Math.cos(k / 5 * 1.45); cil(pue.F, -18.7, 10.14, ra, r, zt + 1.85 + 0.75 * Math.sin((k - 1) / 5 * 1.45), zt + 1.85 + 0.75 * Math.sin(k / 5 * 1.45), 20, cTeja, k === 5 ? cTeja : null); ra = r; } cil(pue.F, -18.7, 10.14, 0.09, 0.02, zt + 2.55, zt + 2.95, 8, cPiedraC); }
        [[-24.1, 7.1, 1.45, 2.7], [-24, 10.9, 1.35, 2.7], [-13.3, 11.4, -0.12, 2.5], [-13.35, 8.6, -1.5, 2.4]].forEach(([x, y, g, la], i) => { const f = marco(x, y, g), X = la / 2, Y = 1.05, c = PINTURA[i % 5], L = lados(f, -X, X, -Y, Y), zz = z0 + 0.12, h = 1.85 + 0.2 * hz(i, 102); cajaF(pue.F, f, -X - 0.12, X + 0.12, -Y - 0.2, Y + 0.1, z0 - 0.5, zz, por(cPiedra, 0.8)); cajaF(pue.F, f, -X, X, -Y, Y, zz, zz + h, c); bloqueP(pue.F, L[0], 0, la, zz, zz + 0.4, 0, 0.03, por(c, 0.7)); techo2(pue.F, f, -X, X, -Y, Y, zz + h, 0.75, por(cTeja, 0.9 + 0.2 * hz(i, 103)), c); puerta(pue, L[0], 0.7, zz, 0.6, 1.4); ventana(pue, L[0], 1.75, zz + 0.65, 0.6, 0.65); ventana(pue, L[1], Y, zz + 0.65, 0.55, 0.65); ventana(pue, L[3], Y, zz + 0.65, 0.55, 0.65); });
        const FAR = [[-22.3, 6], [-19.9, 5.95], [-17.4, 5.95], [-22.3, 8.9]]; for (const [x, y] of FAR) { cil(pue.F, x, y, 0.13, 0.08, z0, z0 + 0.35, 10, por(cGris, 0.6)); cil(pue.F, x, y, 0.045, 0.04, z0 + 0.35, z0 + 2.1, 8, por(cGris, 0.6)); cil(pue.L, x, y, 0.1, 0.17, z0 + 2.1, z0 + 2.45, 10, cHueco); cil(pue.F, x, y, 0.22, 0.03, z0 + 2.45, z0 + 2.62, 10, por(cGris, 0.6)); }
        for (const [x, y] of [[-21.2, 6.6], [-18.6, 6.6]]) { const f = marco(x, y, 0); cajaF(pue.F, f, -0.6, 0.6, -0.17, 0.17, z0 + 0.4, z0 + 0.47, cMadera); cajaF(pue.F, f, -0.6, 0.6, 0.15, 0.2, z0 + 0.6, z0 + 0.85, cMadera); for (const u of [-0.5, 0.5]) cajaF(pue.F, f, u - 0.05, u + 0.05, -0.16, 0.18, z0, z0 + 0.8, por(cGris, 0.6)); } arbol(pue.V, -22.9, 5.2, 2.7, 911, alto(-22.9, 5.2)); arbol(pue.V, -16.6, 8.7, 2.6, 912, z0);
        // el chorro: muro con tres caños sobre su pila
        const CH = marco(-14.6, 7.2, 0), CAN3 = [-0.7, 0, 0.7]; { cajaF(pue.F, CH, -1.35, 1.35, 0, 0.35, z0, z0 + 1.55, cMuro); cajaF(pue.F, CH, -1.5, 1.5, -0.06, 0.42, z0 + 1.55, z0 + 1.72, cPiedraC); { const n = 12, Q = []; for (let i = 0; i <= n; i++) { const t = Math.PI * i / n, g = CH(0.8 * Math.cos(t), -0.01); Q.push(P(g[0], g[1], z0 + 1.72 + 0.5 * Math.sin(t))); } cara(pue.F, Q, cMuro, P(...CH(0, 1), z0 + 1.8)); const Q2 = []; for (let i = 0; i <= n; i++) { const t = Math.PI * i / n, g = CH(0.8 * Math.cos(t), 0.35); Q2.push(P(g[0], g[1], z0 + 1.72 + 0.5 * Math.sin(t))); } cara(pue.F, Q2, cMuro, P(...CH(0, -1), z0 + 1.8)); for (let i = 0; i < n; i++) cara(pue.F, [Q[i], Q[i + 1], Q2[i + 1], Q2[i]], cPiedraC, P(...CH(0, 0.2), z0 + 1.5)); }
          cajaF(pue.F, CH, -1.35, 1.35, -0.02, 0, z0 + 0.62, z0 + 1.35, mx(C("mar"), cl1, 0.35)); for (const [a, b, c, d] of [[-1.35, 1.35, -1, -0.84], [-1.35, -1.2, -0.84, 0], [1.2, 1.35, -0.84, 0]]) cajaF(pue.F, CH, a, b, c, d, z0, z0 + 0.55, cPiedra, cPiedraC); cajaF(pue.F, CH, -1.2, 1.2, -0.84, 0, z0, z0 + 0.3, por(cPiedra, 0.55)); for (const u of CAN3) { const g = CH(u, 0), h = CH(u, -0.32); tubo(pue.F, [g[0], g[1], z0 + 1.15], [h[0], h[1], z0 + 1.15], 0.055, 8, mx(ta, cLuz, 0.3)); } }
        // lo que la fase «municipal» deja correr: tres chorros y el agua en la pila
        const accC = malla.nueva(); accC.f = []; for (const u of CAN3) for (const pl of [0, 1]) { let s = 0, q0 = null; for (let j = 0; j <= 10; j++) { const v = j / 10, y = -0.32 - 0.2 * v, z = z0 + 1.13 - 0.68 * v * v, e = 0.05 + 0.03 * v, b = accC.pos.length / 3; for (const o of [-1, 1]) { const g = pl ? CH(u, y + o * e) : CH(u + o * e, y); accC.pos.push(...P(g[0], g[1], z)); const c = mx(cAguaR, cl1, 0.55); accC.col.push(c.r, c.g, c.b); accC.f.push(s, o * 0.6, 0.9); } s += 0.12; if (q0 !== null) accC.idx.push(q0, q0 + 1, b, b, q0 + 1, b + 1); q0 = b; } }
        const mCho = agua(accC, 0, 6), oCho = scene.children[scene.children.length - 1]; { const b = malla.nueva(); b.f = []; for (const [u, v] of [[-1.2, -0.84], [1.2, -0.84], [1.2, 0], [-1.2, 0]]) { const g = CH(u, v); b.pos.push(...P(g[0], g[1], z0 + 0.45)); const c = mx(cAguaR, cl1, 0.3); b.col.push(c.r, c.g, c.b); b.f.push(0, 0, 0); } b.idx.push(0, 1, 2, 0, 2, 3); accC.pila = agua(b, 1, 5); } const oPila = scene.children[scene.children.length - 1];

        // ================= el puente del río
        { const x0 = -11.5, x1 = -6.9, y = 1, zf = (x) => 0.42 + 0.35 * Math.sin(Math.PI * cl((x - x0) / (x1 - x0))); for (let i = 0; i < 16; i++) { const a = mez(x0, x1, i / 16), b = mez(x0, x1, (i + 0.9) / 16), z = zf((a + b) / 2); cajaF(mon.F, marco(0, 0, 0), a, b, y - 0.75, y + 0.75, z - 0.09, z, por(cMadera, 1.25 + 0.3 * hz(i, 111))); } for (const s of [-0.72, 0.72]) { for (let i = 0; i <= 5; i++) { const x = mez(x0, x1, i / 5); tubo(mon.F, [x, y + s, zf(x) - 0.6], [x, y + s, zf(x) + 0.62], 0.055, 6, cMadera); if (i < 5) for (const h of [0.32, 0.58]) { const xb = mez(x0, x1, (i + 1) / 5); tubo(mon.F, [x, y + s, zf(x) + h], [xb, y + s, zf(xb) + h], 0.035, 5, cMadera); } } for (let i = 0; i < 6; i++) { const a = mez(x0, x1, i / 6), b = mez(x0, x1, (i + 1) / 6); tubo(mon.F, [a, y + s * 0.8, zf(a) - 0.18], [b, y + s * 0.8, zf(b) - 0.18], 0.09, 6, por(cMadera, 0.8)); } } for (const x of [x0 - 0.1, x1 + 0.1]) cajaF(mon.F, marco(x, y, 0), -0.4, 0.4, -0.95, 0.95, -0.7, 0.36, cPiedra); }

        // ================= las mallas, por parte
        const VM = "attribute vec3 color; attribute float aMec; uniform float uMV, uMM; varying vec3 vCol, vPos; void main(){ vCol = color; vec4 w = modelMatrix * vec4(position, 1.0); float a = w.x / uMM * 0.35 + w.z / uMM * 0.27; w.x += uMM * aMec * (0.055 * sin(uMV * 1.2 + a) + 0.02 * sin(uMV * 3.1 + a * 4.0)); w.z += uMM * aMec * 0.035 * sin(uMV * 0.9 + a * 1.7); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
        const uMV = { value: 0 }, MP = {};
        for (const k of PARTES) { const B = A[k], L = MP[k] = { m: [], luz: null };
          if (B.S.idx.length) { const m = malla.material({ textura: 0.5 }); malla.poner(B.S, m, 2); L.m.push(m); } if (B.F.idx.length) { const m = malla.material(); malla.poner(B.F, m, 3); L.m.push(m); }
          if (B.V.idx.length) { const m = malla.material(); m.vertexShader = VM; m.uniforms.uMV = uMV; m.uniforms.uMM = { value: M }; const o = malla.poner(B.V, m, 3); o.geometry.setAttribute("aMec", new THREE.BufferAttribute(new Float32Array(B.V.mec), 1)); L.m.push(m); }
          if (B.L.idx.length) { malla.marcarLuz(B.L, 0, 1); const m = malla.material({ luz: true, desfase: 1 }); m.uniforms.cTinte.value = noche ? por(mx(cLuz, cl1, 0.12), 1.05) : (() => { const c = cLuz.clone(), q = c.getHSL({}); return c.setHSL(q.h, 0.95, 0.56); })(); /* de día, más cálida: el muro claro se la comía */ malla.poner(B.L, m, 4); L.luz = m; } }
        MP.rio.m.push(mRio, mCan); MP.hotel.m.push(mPis); MP.pueblo.m.push(mCho, accC.pila);

        // ---- los resplandores del pueblo (aditivos): al pie de cada farol y frente a los arcos
        const accR = nv(), halo = (x, y, r, z, k) => { const q = accR.pos.length / 3, c = por(cLuz, k), n = new THREE.Color(0, 0, 0); push(accR, P(x, y, z), c); for (let i = 0; i <= 24; i++) push(accR, P(x + r * Math.cos(TAU * i / 24), y + r * Math.sin(TAU * i / 24), z), n); for (let i = 1; i <= 24; i++) accR.idx.push(q, q + i, q + i + 1); };
        for (const [x, y] of FAR) halo(x, y, 1.5, z0 + 0.1, 0.4); for (let i = 0; i < 4; i++) halo(-21.6 + 1.95 * i, 8.7, 1.6, z0 + 0.11, 0.34); halo(-14.6, 6.4, 1.6, z0 + 0.1, 0.3);
        const mHalo = malla.material({ aditivo: true, desfase: 2 }), oHalo = malla.poner(accR, mHalo, 6);

        // ---- los contornos que señalan: una línea en el acento por parte
        const linea = (L, cierra) => { let s = 0; const Q = cierra ? L.concat([L[0]]) : L; return Q.map((q, i) => { if (i) s += Math.hypot(q[0] - Q[i - 1][0], q[1] - Q[i - 1][1]) * M; return { v: new THREE.Vector3(...P(q[0], q[1], q[2])), s, salto: i === Q.length - 1 }; }); };
        const marca = {}; const pone = (k, L, cierra, px, extra) => (marca[k] = marca[k] || []).push(ctx.cinta(linea(L, cierra), COL.acento, px, 0, 8, extra || {}));
        for (const k in ZONAS) { const [x0, y0, x1, y1] = ZONAS[k], L = [], r = 1.4; for (const [cx, cy, t0] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]]) for (let i = 0; i <= 8; i++) { const t = (t0 + i / 8) * Math.PI / 2; L.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
          const D = []; L.forEach((g, i) => { const h = L[(i + 1) % L.length], n = Math.max(1, Math.ceil(Math.hypot(h[0] - g[0], h[1] - g[1]) / 0.5)); for (let j = 0; j < n; j++) { let x = mez(g[0], h[0], j / n), y = mez(g[1], h[1], j / n); const rr = Math.hypot(x, y); if (rr > 29.5) { x *= 29.5 / rr; y *= 29.5 / rr; } D.push([x, y, alto(x, y) + 0.16]); } }); pone(k, D, true, 5); }
        const aro = (r, z) => { const L = []; for (let i = 0; i < 72; i++) L.push([r * Math.cos(TAU * i / 72), r * Math.sin(TAU * i / 72), z]); return L; };
        pone("centro", aro(ped ? RPED + 0.02 : 2.3, zL + 0.03), true, 7); if (ped) pone("centro", aro(RPED + 0.03, 2.24), true, 4); pone("centro", aro(ped ? 3.72 : 3.4, 0.14), true, 4);
        for (const sg of [-1, 1]) pone("rio", CR.slice(4, -5).filter((q, i) => i % 2 === 0).map((q, i, L) => { const e = L[Math.max(0, i - 1)], h = L[Math.min(L.length - 1, i + 1)], dx = h[0] - e[0], dy = h[1] - e[1], l = Math.hypot(dx, dy) || 1, x = q[0] - dy / l * q[3] * sg * 1.1, y = q[1] + dx / l * q[3] * sg * 1.1; return [x, y, Math.max(alto(x, y), q[2]) + 0.12]; }), false, 4);
        // el filo del pedestal: un cuerpo fino que toma el acento
        const accF = nv(); if (ped) cil(accF, 0, 0, RPED + 0.04, RPED + 0.04, 2.3, ZPED - 0.05, 64, cPiedraC, null); else { const q = accF; cil(q, 0, 0, 2.35, 2.3, 0.08, 0.11, 64, cPiedra, null); }
        const mFilo = malla.material({ luz: true }); malla.marcarLuz(accF, 0, 1); mFilo.uniforms.cTinte.value = cAc.clone(); malla.poner(accF, mFilo, 4);

        // ================= la gente, por turnos entre los lugares
        const pasea = (x0, y0, x1, y1, v, f) => ({ anda: [x0, y0, x1, y1], v, f });
        const TODOS = [
          { t: "campesino", x: -16.4, y: -6.25, a: 1.4, pose: "rastrillar" }, { t: "vecina_urbana", x: -14.6, y: 5.95, a: 1.57, pose: "atender" }, { t: "albanil", x: 17.2, y: 7.3, z: zP + 0.08, a: 2.6, pose: "hablar" }, { t: "banista", x: 14.2, y: -4.2, z: zD - 0.1, a: 0.2, pose: "nadar" },
          { t: "campesina", x: -20.4, y: -9.4, a: 0.2, pose: "cosechar" }, { t: "vecino_urbano", ...pasea(-22, 7.6, -16.2, 7.6, 0.55, 0.2), z: z0 + 0.06, pose: "caminar" }, { t: "albanil", x: 16.1, y: 7.8, z: zP + 0.08, a: -0.5, pose: "gesticular" }, { t: "universitaria", ...pasea(11, -2.6, 18.4, -2.6, 0.5, 0.5), z: zD, pose: "caminar" },
          { t: "campesino", ...pasea(-24.4, -1.3, -14.6, -1.3, 0.6, 0.1), pose: "caminar" }, { t: "nino", x: -15.75, y: 6.1, z: z0 + 0.06, a: 0.7, pose: "de_pie" }, { t: "albanil", ...pasea(12.6, 6.7, 21, 6.6, 0.6, 0.7), z: zP + 0.08, pose: "caminar" }, { t: "banista", x: 16.8, y: -4.9, z: zD - 0.1, a: 2.2, pose: "flotar" },
          { t: "campesina", x: -14.3, y: -6.3, a: 1.2, pose: "cuclillas" }, { t: "anciana", x: -21.2, y: 6.62, z: z0 + 0.06, a: -1.57, pose: { nombre: "sentado", banco: false } }, { t: "joven_urbano", x: -9.2, y: 1, z: 0.77, a: -1.2, pose: "de_pie" }, { t: "joven_urbano", x: 21.4, y: -2.4, z: zD, a: -2.2, pose: "hablar" },
          { t: "vendedora_mercado", x: -19.8, y: 7.3, z: z0 + 0.06, a: -1.2, pose: "hablar" }, { t: "vecina_urbana", x: 20.6, y: -2.55, z: zD, a: -0.5, pose: "hablar" }];
        const GEN = TODOS.slice(0, Math.max(0, p.personas | 0)), opG = { tamano: K, lev: 0, orden: 3, semilla: p.semilla % 991 };
        const BAN = GEN.filter((g) => g.t === "banista" && MAQ.OBJETOS.banista), SEC = GEN.filter((g) => g.t !== "banista");
        const fB = BAN.length ? ctx.flota("banista", BAN.length, { ...opG, pose: (j) => BAN[j].pose }) : null;
        const fG = !SEC.length ? null : p.personajes && MAQ.GENTE ? MAQ.GENTE.flota(ctx, (j) => SEC[j].t, SEC.length, { ...opG, pose: (j) => SEC[j].pose }) : ctx.flota("persona", SEC.length, { ...opG, pose: (j) => SEC[j].pose });
        const ponerGente = (t) => {
          const una = (fl, L) => { if (!fl) return; L.forEach((g, j) => { let x = g.x, y = g.y, a = g.a, v = null; if (g.anda) { const [ax, ay, bx, by] = g.anda, D = Math.hypot(bx - ax, by - ay), q = ((t * g.v + g.f * D) % (2 * D) + 2 * D) % (2 * D), vu = q > D, u = (vu ? 2 * D - q : q) / D; x = mez(ax, bx, u); y = mez(ay, by, u); a = Math.atan2(by - ay, bx - ax) + (vu ? Math.PI : 0); v = g.v; }
            if (g.t === "banista" && g.pose === "nadar") { const T = 11, w = TAU * (t / T); x = 14.6 + 2.1 * Math.cos(w); y = -4.35 + 0.72 * Math.sin(w); a = Math.atan2(0.72 * Math.cos(w), -2.1 * Math.sin(w)); v = 0.8; }
            const [X, Y] = W(x, y), d = dirM(a), z = g.z !== undefined ? g.z : alto(x, y) + 0.06; fl.poner(j, X, Y, d[0], d[1], 1, 0, v, { z: s0 + (ZB + z) * M }); }); fl.listo(); };
          una(fG, SEC); una(fB, BAN);
        };
        // ---- los vehículos, quietos: un camión en el patio de la planta y un carro en la finca
        const VEH = [["camion", 13.6, 7.35, 0.08, zP + 0.08, 0.52], ["carro", -15.6, 0.45, Math.PI, 0.06, 0.62]].filter((v) => MAQ.OBJETOS[v[0]]).map(([t, x, y, a, z, e]) => ({ f: ctx.flota(t, 1, { tamano: K * e, orden: 3, luces: false, cabeceo: false }), x, y, a, z }));
        const ponerVeh = () => VEH.forEach((v) => { const [X, Y] = W(v.x, v.y), d = dirM(v.a); v.f.poner(0, X, Y, d[0], d[1], 1, 0, 0, { z: s0 + (ZB + v.z) * M }); v.f.listo(); });

        // ================= humo y gotas (kit)
        const humo = MAQ.PARTICULAS.nube(ctx, 260, "humo"), gotas = MAQ.PARTICULAS.nube(ctx, 520, "salpica");
        const lev = (x, y, z) => { const [X, Y] = W(x, y); return [X, Y, (s0 + (ZB + z) * M - ctx.altura(X, Y)) / metros(1)]; };
        const FU = [[...lev(22.5, 10.6, 13.5), 0]], GO = [[-5, 17.7, 3.5, 0.9, 0.8, 14], [ux * 30.8, uy * 30.8, -1.4, 1.1, 0.6, 14], [-9.4, 2.7, 0.15, 0.9, 0.35, 8]].map(([x, y, z, r, a, n]) => ({ p: lev(x, y, z), r, a, n })), GC = CAN3.map((u) => { const g = CH(u, -0.52); return lev(g[0], g[1], z0 + 0.46); });
        const rociar = (t, fm) => { humo.limpiar(); gotas.limpiar(); const viento = [ca, sa];
          for (let o = 0; o < 6; o++) { const d = 7, c = t / d + o / 6, m = c - Math.floor(c), q = FU[0]; humo.rafaga(m * d, { x: q[0] + viento[0] * m * 3.2 * M, y: q[1] + viento[1] * m * 3.2 * M, lev: q[2], radio_m: 0.95 * K, alto_m: 5.2 * K, dur: d, cuantas: 26, semilla: 11 + o + 7 * (Math.floor(c) % 5), k: 0.75 }); }
          const gota = (q, r, a, n, k, s) => { for (const o of [0, 0.5]) { const d = 0.8, c = t / d + o + s * 0.37, m = c - Math.floor(c); gotas.rafaga(m * d, { x: q[0], y: q[1], lev: q[2], radio_m: r * K, alto_m: a * K, dur: d, cuantas: n, semilla: 60 + s * 9 + Math.floor(c) % 5, k }); } };
          GO.forEach((g, i) => gota(g.p, g.r, g.a, g.n, 0.85, i)); if (fm > 0.35) GC.forEach((g, i) => gota(g, 0.24, 0.24, 9, liso(0.35, 0.7, fm), 20 + i)); ASP.forEach((g, i) => { const w = t * 1.5 + i * 2.1; for (const s of [0, Math.PI]) { const q = lev(g.x + 2 * Math.cos(w + s), g.y + 2 * Math.sin(w + s), 0.2); gota(q, 0.42, 0.16, 5, 0.6, 30 + i * 2 + (s ? 1 : 0)); } }); humo.listo(); gotas.listo(); };

        const est = () => { const o = { municipal: ctx.fase(p.id, "municipal") }; for (const k of PARTES) if (k !== "monte") o[k] = ctx.fase(p.id, "senalar_" + k); return o; };
        MAQ.CUENCACIRCULAR.piezas[p.id] = { P, W, k: K, alto, rio, pedestal: ped ? { r: RPED * K, z: s0 + (ZB + ZPED) * M } : null, estado: est };
        return { p, est, MP, mAg: [mRio, mCan, mPis, mCho, accC.pila], mFilo, marca, uMV, ASP, oCho, oPila, mHalo, oHalo, ponerGente, ponerVeh, rociar, a0 };
      });
    },
    en(t, lista, ctx) {
      const noche = !!ctx.ES.noche;
      for (const s of lista) {
        const E = s.est(), fm = E.municipal, b = ctx.cuadro.brillo[s.p.id], kb = b ? cl((b - 1) / 0.9) : 0;
        let mx_ = 0; for (const k of PARTES) mx_ = Math.max(mx_, E[k] || 0);
        for (const k of PARTES) { const f = E[k] || 0, v = (1 + 0.22 * kb + 0.2 * f - 0.36 * (mx_ - f)) * (k === "pueblo" ? 1 + 0.16 * fm : 1), L = s.MP[k]; for (const m of L.m) m.uniforms.uBrillo.value = v;
          if (L.luz) { const on = k === "pueblo" ? Math.max(noche ? 0.1 : 0, liso(0.05, 0.75, fm)) : noche ? 0.85 : 0; L.luz.uniforms.uTinte.value = on; L.luz.uniforms.uBrillo.value = 1 - 0.3 * (mx_ - f); ctx.malla.encender(L.luz, on); } }
        s.mHalo.uniforms.uBrillo.value = liso(0.2, 0.9, fm) * (noche ? 1 : 0.5); s.oHalo.visible = fm > 0.2;
        for (const k in s.marca) for (const c of s.marca[k]) c.mat.uniforms.uAlfa.value = liso(0, 0.6, E[k] || 0);
        s.mFilo.uniforms.uTinte.value = liso(0, 0.7, E.centro); ctx.malla.encender(s.mFilo, liso(0, 0.7, E.centro)); s.mFilo.uniforms.uBrillo.value = 1 + 0.12 * E.centro - 0.36 * (mx_ - E.centro);
        for (const m of s.mAg) m.uniforms.uTT.value = t; s.uMV.value = t; s.oCho.visible = fm > 0.3; s.oPila.visible = fm > 0.12;
        for (const g of s.ASP) g.m.rotation.y = t * 1.5 + g.i * 2.1 + s.a0;
        s.ponerGente(t); s.ponerVeh(); s.rociar(t, fm);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
