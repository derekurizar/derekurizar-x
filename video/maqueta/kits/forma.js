// Kit «forma» (video/maqueta/kits/): las mallas con que se modelan los personajes de design/personajes/ (figura.js,
// fauna.js) y sus telas (tela.js). No es un módulo del catálogo: lo pide una ficha con `"kits": ["forma", …]` y
// scripts/maqueta3d.py lo copia antes que los módulos. Publica MAQ.FORMA. Todo en METROS, en los ejes de un objeto
// (x adelante, y arriba, z a su derecha). Sin colores escritos: `color(ctx, nombre)` los toma de la paleta
// design/personajes/paleta.json (ctx.CFG.personajes) y los lleva al estilo. Puro: nada de azar ni reloj.
//
// malla(T, anillos, op) → BufferGeometry NO indexada con normales SUAVES (la parte va con `suave: true`) y, si lleva
// `motivo`, el color de cada CELDA en el atributo `color` (la parte va con `porVertice: true`): un tubo de sección
// elíptica que pasa por los anillos (un torso, un brazo, una falda, un sombrero, el lomo de un jaguar).
//   anillos: [{c: [x, y, z], rz, rx | [frente, atras], v?}] — el centro, el radio a los lados (z) y el radio hacia el
//            frente y hacia atrás; o la forma corta de un tubo vertical: [y, rz, rx | [frente, atras], x = 0, z = 0].
//   op: seg (lados, 16) · sub (pasos entre anillos, 3; con `lineal`, 1 y sin curva) · arco [u0, u1] (un paño abierto:
//       u = 0 atrás, 0.25 a su derecha, 0.5 al frente, 0.75 a su izquierda) · doble (las dos caras de un paño) ·
//       tapa0 / tapa1 (true, o "dentro" si mira hacia el tubo) · lado ([0, 0, 1]) y frente (hacia dónde mira u = 0.5; por defecto +x en un tubo vertical y +y en
//       uno tendido) · onda(u, v) → factor del radio (los pliegues) · motivo(u, v, p, iu, iv) → THREE.Color.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const uni = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  const anillo = (a) => {
    if (Array.isArray(a)) { const rx = a[2]; return { c: [a[3] || 0, a[0], a[4] || 0], rz: a[1], rf: Array.isArray(rx) ? rx[0] : rx, rb: Array.isArray(rx) ? rx[1] : rx, v: a[5] }; }
    const rx = a.rx === undefined ? a.rz : a.rx;
    return { c: a.c, rz: a.rz, rf: Array.isArray(rx) ? rx[0] : rx, rb: Array.isArray(rx) ? rx[1] : rx, v: a.v };
  };
  function malla(T, anillos, op = {}) {
    const A = anillos.map(anillo), n = A.length, sub = op.lineal ? 1 : Math.max(1, op.sub || 3), seg = Math.max(3, op.seg || 16);
    // las filas: los anillos y, entre ellos, la curva que los une
    const F = [];
    for (let k = 0; k < n - 1; k++) {
      const a0 = A[Math.max(0, k - 1)], a1 = A[k], a2 = A[k + 1], a3 = A[Math.min(n - 1, k + 2)];
      for (let s = 0; s < sub; s++) {
        const t = s / sub, f = (q) => (op.lineal ? q(a1) + (q(a2) - q(a1)) * t : cr(q(a0), q(a1), q(a2), q(a3), t));
        const lim = (q) => Math.max(0.0004, Math.min(Math.max(q(a1), q(a2)) * 1.12, f(q)));
        F.push({ c: [f((a) => a.c[0]), f((a) => a.c[1]), f((a) => a.c[2])], rz: lim((a) => a.rz), rf: lim((a) => a.rf), rb: lim((a) => a.rb), k: k + t });
      }
    }
    const u = A[n - 1]; F.push({ c: u.c.slice(), rz: Math.max(0.0004, u.rz), rf: Math.max(0.0004, u.rf), rb: Math.max(0.0004, u.rb), k: n - 1 });
    const NF = F.length;
    // v de cada fila: la del anillo si la trae (interpolada), o su avance de 0 a 1
    for (const f of F) { const k0 = Math.min(n - 2, Math.floor(f.k)), t = f.k - k0, v0 = A[k0].v, v1 = A[k0 + 1].v;
      f.v = v0 !== undefined && v1 !== undefined ? v0 + (v1 - v0) * t : f.k / (n - 1); }
    // el marco de cada fila: la tangente, el lado (z) y el frente (perpendicular a los dos), sin saltos de una fila a otra
    const S = uni(op.lado || [0, 0, 1]);
    let Nant = null;
    for (let i = 0; i < NF; i++) {
      const a = F[Math.max(0, i - 1)].c, b = F[Math.min(NF - 1, i + 1)].c, t = uni([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      let N = uni(cruz(t, S));
      if (!Nant) { const ref = op.frente || (Math.abs(t[1]) >= 0.7 ? [1, 0, 0] : [0, 1, 0]); if (pto(N, ref) < 0) N = [-N[0], -N[1], -N[2]]; }
      else if (pto(N, Nant) < 0) N = [-N[0], -N[1], -N[2]];
      F[i].N = N; F[i].t = t; Nant = N;
    }
    const abierto = Array.isArray(op.arco), u0 = abierto ? op.arco[0] : 0, u1 = abierto ? op.arco[1] : 1, NC = abierto ? seg + 1 : seg;
    const G = [];                                          // G[fila][columna] = [x, y, z]
    for (let i = 0; i < NF; i++) {
      const f = F[i], fila = [];
      for (let j = 0; j < NC; j++) {
        const uu = u0 + (u1 - u0) * (j / seg), a = -Math.PI / 2 + TAU * uu, co = Math.cos(a), si = Math.sin(a);
        const k = op.onda ? op.onda(uu, f.v) : 1, rz = f.rz * k, rx = (si >= 0 ? f.rf : f.rb) * k;
        fila.push([f.c[0] + S[0] * rz * co + f.N[0] * rx * si, f.c[1] + S[1] * rz * co + f.N[1] * rx * si, f.c[2] + S[2] * rz * co + f.N[2] * rx * si]);
      }
      G.push(fila);
    }
    const col = (j) => (abierto ? j : ((j % seg) + seg) % seg), NQ = seg;
    // hacia dónde es «afuera»: la fila más ancha decide el orden de los vértices
    let im = 0; for (let i = 0; i < NF - 1; i++) if (F[i].rz + F[i].rf > F[im].rz + F[im].rf) im = i;
    im = Math.min(im, NF - 2);
    const tri = (a, b, c) => cruz([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    let jm = 0; { let mejor = -1; for (let j = 0; j < NQ; j++) { const p = G[im][col(j)], d = Math.hypot(p[0] - F[im].c[0], p[1] - F[im].c[1], p[2] - F[im].c[2]); if (d > mejor) { mejor = d; jm = j; } } }
    const p00 = G[im][col(jm)], nq = tri(p00, G[im + 1][col(jm)], G[im][col(jm + 1)]);
    const fuera = pto(nq, [p00[0] - F[im].c[0], p00[1] - F[im].c[1], p00[2] - F[im].c[2]]) >= 0;
    // las normales suaves: en cada vértice de la rejilla, la suma de las de sus caras
    const NR = G.map((fila) => fila.map(() => [0, 0, 0]));
    const suma = (i, j, v) => { const q = NR[i][col(j)]; q[0] += v[0]; q[1] += v[1]; q[2] += v[2]; };
    for (let i = 0; i < NF - 1; i++) for (let j = 0; j < NQ; j++) {
      const a = G[i][col(j)], b = G[i + 1][col(j)], c = G[i + 1][col(j + 1)], d = G[i][col(j + 1)];
      let v = tri(a, b, d), w = tri(b, c, d);
      if (!fuera) { v = [-v[0], -v[1], -v[2]]; w = [-w[0], -w[1], -w[2]]; }
      const s = [v[0] + w[0], v[1] + w[1], v[2] + w[2]];
      suma(i, j, s); suma(i + 1, j, s); suma(i + 1, j + 1, s); suma(i, j + 1, s);
    }
    for (const fila of NR) for (let j = 0; j < fila.length; j++) fila[j] = uni(fila[j]);
    const pos = [], nor = [], colr = op.motivo ? [] : null;
    const pon = (p, nn, c, s) => { pos.push(p[0], p[1], p[2]); nor.push(nn[0] * s, nn[1] * s, nn[2] * s); if (colr) colr.push(c.r, c.g, c.b); };
    const cara = (pa, na, pb, nb, pc, nc, c) => {
      if (fuera) { pon(pa, na, c, 1); pon(pb, nb, c, 1); pon(pc, nc, c, 1); } else { pon(pa, na, c, 1); pon(pc, nc, c, 1); pon(pb, nb, c, 1); }
      if (op.doble) { if (fuera) { pon(pa, na, c, -1); pon(pc, nc, c, -1); pon(pb, nb, c, -1); } else { pon(pa, na, c, -1); pon(pb, nb, c, -1); pon(pc, nc, c, -1); } }
    };
    for (let i = 0; i < NF - 1; i++) for (let j = 0; j < NQ; j++) {
      const j1 = col(j), j2 = col(j + 1), a = G[i][j1], b = G[i + 1][j1], c = G[i + 1][j2], d = G[i][j2];
      let k = null;
      if (colr) { const uu = u0 + (u1 - u0) * ((j + 0.5) / seg), vv = (F[i].v + F[i + 1].v) / 2;
        k = op.motivo(uu, vv, [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4], j, i); }
      cara(a, NR[i][j1], b, NR[i + 1][j1], d, NR[i][j2], k);
      cara(b, NR[i + 1][j1], c, NR[i + 1][j2], d, NR[i][j2], k);
    }
    // las tapas: un abanico plano en cada extremo
    const tapa = (i, signo) => {
      const f = F[i], nn = [f.t[0] * signo, f.t[1] * signo, f.t[2] * signo];
      for (let j = 0; j < NQ; j++) {
        const a = G[i][col(j)], b = G[i][col(j + 1)], v = tri(f.c, a, b), ok = pto(v, nn) >= 0;
        let k = null;
        if (colr) k = op.motivo(u0 + (u1 - u0) * ((j + 0.5) / seg), f.v, f.c, j, i);
        if (ok) { pon(f.c, nn, k, 1); pon(a, nn, k, 1); pon(b, nn, k, 1); } else { pon(f.c, nn, k, 1); pon(b, nn, k, 1); pon(a, nn, k, 1); }
      }
    };
    if (op.tapa0) tapa(0, op.tapa0 === "dentro" ? 1 : -1);       // "dentro": la tapa mira hacia el tubo (el fondo de un canasto)
    if (op.tapa1) tapa(NF - 1, op.tapa1 === "dentro" ? -1 : 1);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("normal", new T.BufferAttribute(new Float32Array(nor), 3));
    if (colr) g.setAttribute("color", new T.BufferAttribute(new Float32Array(colr), 3));
    return g;
  }
  // esfera(T, radios, centro, op): un elipsoide de normales suaves; op.seg [ancho, alto] (14 × 10) y op.deforma(p) → p
  // (en el marco del elipsoide ya escalado y centrado en el origen, antes de llevarlo a su centro)
  function esfera(T, r, c, op = {}) {
    const R = Array.isArray(r) ? r : [r, r, r], sg = op.seg || [14, 10];
    const g = new T.SphereGeometry(1, sg[0], sg[1]); g.scale(R[0], R[1], R[2]);
    if (op.deforma) { const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const q = op.deforma([P.getX(i), P.getY(i), P.getZ(i)]); P.setXYZ(i, q[0], q[1], q[2]); }
      g.computeVertexNormals(); }
    if (op.gira) g.rotateZ(op.gira);
    g.translate(c[0], c[1], c[2]);
    return g.index ? g.toNonIndexed() : g;
  }
  // caja(T, [largo, alto, ancho], centro, giroZ): una caja (facetada: la parte va SIN `suave`)
  function caja(T, d, c, gz) { const g = new T.BoxGeometry(d[0], d[1], d[2]); if (gz) g.rotateZ(gz); g.translate(c[0], c[1], c[2]); return g; }
  // color(ctx, nombre | THREE.Color): un color de la paleta de personajes, llevado al estilo. En los estilos de color
  // (dia, color, contorno, voxel) es el real; en noche se apaga hacia los tonos de la escena y en plano queda en la
  // tinta del plano según su claridad. Sin paleta (un arnés de prueba), un gris del estilo.
  function color(ctx, nombre) {
    const T = ctx.THREE, tonos = ctx.tonos, ES = ctx.ES || {}, P = (ctx.CFG && ctx.CFG.personajes) || {};
    if (nombre && nombre.isColor) return nombre.clone();
    let hex = null;
    for (const g of ["tela", "material", "piel", "pelo", "pelaje"]) if (P[g] && P[g][nombre]) { hex = P[g][nombre]; break; }
    const c = hex && ctx.lin ? ctx.lin(hex) : tonos.secundario.clone().lerp(tonos.linea, 0.35);
    const lum = Math.sqrt(Math.max(0, 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b));
    if (ES.modo === 4) return tonos.muro.clone().lerp(tonos.linea, 0.12 + 0.6 * lum);
    if (ES.modo === 1) return c.lerp(tonos.muro.clone().lerp(tonos.secundario, lum), 0.55);
    return new T.Color(c.r, c.g, c.b);
  }
  // parte(geo, color, grupo, mas): una parte de objeto con las banderas que esta geometría necesita
  const parte = (geo, col, grupo, mas) => Object.assign({ geo, color: col, grupo, suave: !!(geo.attributes && geo.attributes.normal), porVertice: !!(geo.attributes && geo.attributes.color) }, mas || {});
  const triangulos = (partes) => partes.reduce((s, p) => s + (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count) / 3, 0);
  MAQ.FORMA = { TAU, malla, esfera, caja, color, parte, triangulos };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
