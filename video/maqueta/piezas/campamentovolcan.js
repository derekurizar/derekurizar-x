// Pieza «campamentovolcan» (ficha: campamentovolcan.json; reglas: scripts/maqueta_tipos/campamentovolcan.py): la ladera
// alta de un volcán dormido genérico (sin humo ni lava) con un campamento informal. ESQUEMA: la referencia visual solo
// verificó cabañas y campamentos con infraestructura informal, una fogata pequeña genérica y guías con ropa genérica de
// montaña; material, número, tamaño, distancias, terrazas y altura NO se afirman (todo genérico, sin texto ni logos).
// Centrada en `lugar` (el centro del campamento) y orientada por `rumbo` (u: ladera arriba, hacia la cumbre; v: a su
// izquierda). METROS × `tamano`. La ladera es `alto(u, v)`: la MISMA fórmula que el .py (publica `_alturas`).
// - LA LADERA: zacate y pinos dispersos abajo, escoria y piedra suelta arriba, la cumbre redondeada, una barranca a un
//   lado (v < 0) y el campamento en rellanos.
// - LAS CABAÑAS: rollizos en las esquinas, tablas verticales de tono desigual, puerta y ventanita, techo de lámina
//   acanalada a un agua con piedras encima y amarrado con alambre a estacas; una lámina suelta y una lona que golpetean.
// - LAS TIENDAS: domos de nylon de colores con varillas, puerta, vientos y estacas; la solapa del frente golpetea.
// - LA FOGATA: anillo de piedras, ceniza, leña; encendida solo si se pide (llamas, humo, luz de noche).
// - EL SENDERO: en zigzag del pie a la cumbre, de tierra pisada más oscura; gente que sube y baja.
// - LA GENTE (personajes): excursionistas con mochila y guías; sentados, hablando, de cuclillas, caminando.
// - EL FONDO: sierras y conos lejanos en anillo, y la niebla (un mar de nubes abajo y un banco que cruza: fase «niebla»).
// - FASES: «viento» (lonas y láminas golpetean, la niebla corre) y «niebla» (el banco cruza el campamento).
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const UMIN = -110, UMAX = 300, VMAX = 160, H0 = 60, HS = 185, UC = 245, VB = -70;
  const FOGATA = [0, -3];
  // las cabañas en un grupo propio, ladera arriba y a un lado de la fogata (su centro es el lugar «refugios»)
  const CABANAS = [[12, 12], [22, 8], [18, 21], [30, 17], [8, 24], [28, 28], [34, 5], [-2, 18]];
  const TIENDAS = [[-6, 6], [-7, -12], [8, -6], [-14, -2], [14, 0], [8, -16], [-16, 10], [-12, 20], [-22, -14], [20, -12], [-26, 0], [26, -4]];
  const SENDERO = [[-108, -14], [-84, -42], [-58, -16], [-36, -40], [-14, -32], [10, -36], [34, -30], [52, -14], [74, 22], [96, -20],
    [118, 18], [140, -16], [160, 14], [178, -10], [194, 6], [208, -6], [224, 4], [240, 0]];
  const SURCOS = [-112, -44, -20, 2, 24, 48, 74, 104];
  const fr = (x) => x - Math.floor(x);
  const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const fh = (i, k, sem) => fr(Math.sin(i * 12.9898 + k * 78.233 + sem * 0.1373) * 43758.5453);
  const chaikin = (pts, n) => { for (let it = 0; it < n; it++) { const o = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; o.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); }
    o.push(pts[pts.length - 1]); pts = o; } return pts; };
  // `sep` (separacion, 0.5–1): las cabañas se juntan hacia el centro de su grupo (1 = como siempre); la MISMA cuenta en el .py
  const rellanos = (nc, nt, sem, sep) => {
    const out = [[FOGATA[0], FOGATA[1], 2.6]], sp = sep === undefined ? 1 : Math.max(0.5, Math.min(1, +sep || 1));
    let gu = 0, gv = 0; for (let i = 0; i < nc; i++) { gu += CABANAS[i][0] / nc; gv += CABANAS[i][1] / nc; }
    for (let i = 0; i < nc; i++) out.push([gu + (CABANAS[i][0] - gu) * sp + 1.6 * sp * (fh(i, 1, sem) - 0.5), gv + (CABANAS[i][1] - gv) * sp + 1.6 * sp * (fh(i, 2, sem) - 0.5), 2.9]);
    for (let i = 0; i < nt; i++) out.push([TIENDAS[i][0] + 1.4 * (fh(i, 3, sem) - 0.5), TIENDAS[i][1] + 1.4 * (fh(i, 4, sem) - 0.5), 1.8]);
    return out;
  };
  // cumbre_cerca (0–1): el cono cercano que se lee DETRÁS del grupo de cabañas desde una cámara baja (elevación ≈ 15°):
  // su cima en (UCN, VCN), DN metros sobre el campamento (con la cámara a 15° el borde de arriba del cuadro queda a +10°
  // sobre la horizontal: un cono más alto se sale del cuadro). Con 0, la ladera de siempre; la MISMA cuenta en el .py.
  const UCN = 150, VCN = -20, DN = 27, AN = 40, BN = 8, RN = 300, CAMP = [18, 16];
  // cono_alto (0–1): el volcán alto detrás del campamento: cima en (UCA, VCA), DA metros sobre el campamento, radio RA,
  // flancos que se empinan hacia arriba (PA) y cima redondeada (RCA); la pieza se alarga UEXT ladera arriba para que el
  // cono baje por detrás. Con 0, nada cambia. La MISMA cuenta en el .py.
  const UCA = 215, VCA = -15, DA = 90, RA = 300, PA = 1.8, RCA = 14, UEXT = 100;
  const ccDe = (c) => Math.max(0, Math.min(1, +c || 0));
  const cimaDe = (c, ca) => { c = ccDe(c); ca = ccDe(ca); const u = UC + (UCN - UC) * c, v = VCN * c; return [u + (UCA - u) * ca, v + (VCA - v) * ca]; };
  const umaxDe = (ca) => UMAX + UEXT * ccDe(ca);
  // el sendero se encoge hacia la cima cercana o la del cono alto (del rellano de u = 52 para arriba)
  const senderoDe = (c, ca) => { c = ccDe(c); ca = ccDe(ca); if (!c && !ca) return SENDERO; const [us, vs] = cimaDe(c, ca), k = Math.max(c, ca);
    return SENDERO.map(([u, v]) => u <= 52 ? [u, v] : [52 + (u - 52) * (us - 52) / (240 - 52), v * (1 - 0.3 * k) + vs * sm((u - 52) / (240 - 52))]); };
  const hacerAlto = (sem, pads, cc, ca) => {
    cc = ccDe(cc); ca = ccDe(ca);
    const s1 = (sem * 0.37) % TAU, s2 = (sem * 0.91) % TAU;
    const [UCs, VCs] = cimaDe(cc, ca), umax = umaxDe(ca);
    // u «como si» la cumbre estuviera en UC: el color de la escoria y los surcos siguen a la cumbre que se acerca
    const uq = (u) => u <= 45 ? u : 45 + (u - 45) * (UC - 45) / (UCs - 45);
    const smin = (a, b, k) => { const h = Math.min(1, Math.max(0, 0.5 + 0.5 * (b - a) / k)); return b * (1 - h) + a * h - k * h * (1 - h); };
    const vbDe = (u) => VB + 6 * Math.sin(u / 40 + s1);
    const rampa = (x) => x <= 0 ? 0 : x < 40 ? x * x / 80 : x - 20;
    // los surcos de la ladera de detrás: cauces someros que bajan de la cumbre y se abren en abanico (−1 cauce, +1 lomo);
    // su luz y su color dicen hacia dónde sube la ladera aunque la cámara la vea de frente
    const surco = (u0, v) => {
      const u = uq(u0);
      if (u < 40 || u > 238) return 0;
      const f = (UC - u) / (UC - 45), env = sm((u - 40) / 35) * sm((238 - u) / 45);
      v -= VCs * (1 - f);
      let g = 0;
      for (let k = 0; k < SURCOS.length; k++) { const vk = SURCOS[k] * f + 3 * Math.sin(u / 23 + k * 1.7 + s1), w = 2.5 + 4.5 * f, d = Math.abs(v - vk) / w;
        if (d < 2.2) g += d < 1 ? -Math.pow(1 - d, 1.5) : 0.35 * Math.sin(Math.PI * (d - 1) / 1.2); }
      return g * env;
    };
    const viejo = (u, v) => {
      // la pendiente: suave en el hombro del campamento (0.38) y más empinada detrás (0.90 desde u ≈ 60), para que se lea
      const fl = 0.38 * u + 0.52 * rampa(u - 20) - (0.0003 + 0.0035 * sm((u - 80) / 150)) * v * v - 0.02 * Math.max(0, Math.abs(v) - 110) ** 2;
      // la cumbre: un casquete hiperbólico (redondo arriba, en cono abajo) que nunca corta el hombro del campamento
      const cap = HS - 25 * (Math.sqrt(1 + ((u - UC) ** 2 + v * v) / 1600) - 1);
      return smin(fl, cap, 10);
    };
    // el cono cercano: un faldón ancho cóncavo y un cono de cima, normalizados a DN sobre el campamento; abajo del
    // campamento la ladera sigue bajando
    const crudo = (u, v) => { const r = Math.hypot(u - UCN, v - VCN), q = Math.min(1, Math.sqrt(r * r + 64) / RN), b = Math.max(0, 1 - Math.sqrt(r * r + 36) / 50);
      return AN * Math.pow(1 - q, 1.6) + BN * Math.pow(b, 1.4); };
    const Ho = viejo(CAMP[0], CAMP[1]), c0 = crudo(CAMP[0], CAMP[1]), kN = DN / (crudo(UCN, VCN) - c0);
    const nuevo = (u, v) => Ho + kN * (crudo(u, v) - c0) + 0.3 * (u < -30 ? u + 15 : u < 0 ? -u * u / 60 : 0) - 0.02 * Math.max(0, Math.abs(v) - 110) ** 2;
    // el cono alto: flancos cóncavos (más empinados arriba, ≈ 30° bajo la cima), normalizado a DA sobre el campamento
    const crudoA = (u, v) => { const r = Math.max(0, Math.sqrt((u - UCA) ** 2 + (v - VCA) ** 2 + RCA * RCA) - RCA); return Math.pow(Math.max(0, 1 - r / RA), PA); };
    const a0 = crudoA(CAMP[0], CAMP[1]), kA = DA / (crudoA(UCA, VCA) - a0);
    const alta = (u, v) => Ho + kA * (crudoA(u, v) - a0) + 0.3 * (u < -30 ? u + 15 : u < 0 ? -u * u / 60 : 0) - 0.02 * Math.max(0, Math.abs(v) - 110) ** 2;
    const base = (u, v) => {
      let h = cc ? viejo(u, v) * (1 - cc) + nuevo(u, v) * cc : viejo(u, v);
      if (ca) h = h * (1 - ca) + alta(u, v) * ca;
      const dc = Math.hypot(u / 1.2, v);
      h += (0.9 * Math.sin(0.071 * u + 0.4 + s1) * Math.sin(0.053 * v + 1.1) + 0.45 * Math.sin(0.13 * u - 0.09 * v + s2)) * (0.3 + 0.7 * sm((dc - 30) / 30));
      const D = 20 * sm((260 - u) / 120) * (1 - 0.6 * cc), w = Math.max(5, 8 + 0.04 * (240 - u));
      h -= D * Math.pow(Math.max(0, 1 - Math.abs(v - vbDe(u)) / w), 1.4);
      return h + 2.6 * (1 - 0.5 * cc) * surco(u, v);
    };
    const P = pads.map(([u, v, r]) => [u, v, r, base(u, v)]);
    const alto = (u, v) => {
      let h = base(u, v);
      for (const [pu, pv, r, hp] of P) { const d = Math.hypot(u - pu, v - pv); if (d < r + 3) h += (hp - h) * (1 - sm((d - r) / 3)); }
      const e = Math.min(u - UMIN, umax - u, VMAX - Math.abs(v));
      return Math.max(0, (H0 + h) * sm(e / 50));
    };
    // qué tan dentro de la barranca está (0 fuera, 1 en el fondo)
    const enBarranca = (u, v) => { const w = Math.max(5, 8 + 0.04 * (240 - u)), D = sm((260 - u) / 120) * (1 - 0.6 * cc); return D * Math.max(0, 1 - Math.abs(v - vbDe(u)) / w); };
    return { alto, enBarranca, vbDe, surco, uq, cima: [UCs, VCs], umax };
  };
  MAQ.CAMPAMENTOVOLCAN = { piezas: {}, hacerAlto, rellanos, senderoDe, cimaDe, umaxDe };

  MAQ.PIEZAS.campamentovolcan = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const cTM = lin(COL.tierra_media), cTA = lin(COL.tierra_alta), cLuz = lin(COL.luces);
      const cZac = tonos.campo.clone().lerp(tonos.verde, 0.35).lerp(tonos.arena, 0.25), cZac2 = tonos.campo2.clone().lerp(tonos.arena, 0.35);
      const cEsc = cTA.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.85), cEsc2 = tonos.asfalto.clone().lerp(cTM, 0.3).multiplyScalar(0.75);
      const cTierra = cTM.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.8), cSend = tonos.asfalto.clone().lerp(cTM, 0.25).multiplyScalar(0.62);
      const cRoca = tonos.asfalto.clone().lerp(tonos.muro, 0.3).multiplyScalar(0.72), cRoca2 = cTA.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.7);
      const cPino = tonos.verde.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.62), cPino2 = tonos.verde.clone().lerp(tonos.agua, 0.15).multiplyScalar(0.55);
      const cTronco = cTA.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.6);
      const cPalo = cTA.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.7), cPaloO = cPalo.clone().multiplyScalar(0.7);
      const cTabla = cTA.clone().lerp(tonos.asfalto, 0.25).lerp(tonos.arena, 0.2).multiplyScalar(0.62), cTablaV = cTabla.clone().lerp(tonos.asfalto, 0.3);
      const cLam = tonos.muro.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(oscuro ? 1.0 : 0.88), cOxido = tonos.mal.clone().lerp(cTA, 0.5).multiplyScalar(0.7);
      const cAlambre = tonos.asfalto.clone().multiplyScalar(0.5), cHueco = tonos.asfalto.clone().multiplyScalar(0.22);
      const cCeniza = tonos.asfalto.clone().lerp(tonos.muro, 0.3).multiplyScalar(0.55);
      const cLona = tonos.secundario.clone().lerp(tonos.muro, 0.25).lerp(tonos.agua, 0.3).multiplyScalar(0.72);
      const cTiendas = [tonos.mal.clone().lerp(tonos.muro, 0.1), tonos.medio.clone(), tonos.bien.clone().lerp(tonos.muro, 0.1), tonos.secundario.clone(), lin(COL.costa).multiplyScalar(0.9), tonos.medio.clone().lerp(tonos.mal, 0.5)];
      const cNiebla = tonos.muro.clone().lerp(tonos.linea, 0.25).multiplyScalar(oscuro ? 0.42 : 1.0);
      const cLlama = cLuz.clone().lerp(tonos.medio, 0.45), cLlama2 = tonos.mal.clone().lerp(cLuz, 0.4);
      const cLejos = cTM.clone().lerp(tonos.verde, 0.2).lerp(tonos.linea, 0.45).multiplyScalar(oscuro ? 0.55 : 0.9), cLejos2 = cLejos.clone().lerp(tonos.linea, 0.3);
      const OCT = [new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array, new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const bx = (acc, X, x0, x1, y0, y1, z0, z1, col, op = {}) => {
        const C = X((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
          [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
          [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
        F.forEach((q, k) => {
          if (k === 5 && !op.fondo) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
        });
      };
      const tubo = (acc, A, B, r, seg, col, tapaB, tapaA) => {
        const rA = Array.isArray(r) ? r[0] : r, rB = Array.isArray(r) ? r[1] : r;
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, c = col.clone ? col : col(i);
          cara(acc, [S(A, o(t0, rA)), S(A, o(t1, rA)), S(B, o(t1, rB)), S(B, o(t0, rB))], c, o((t0 + t1) / 2, 1));
          if (tapaB) cara(acc, [S(B, o(t0, rB)), S(B, o(t1, rB)), B, B], tapaB, a);
          if (tapaA) cara(acc, [S(A, o(t0, rA)), S(A, o(t1, rA)), A, A], tapaA, a.map((x) => -x));
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col, fino) => {
        const oct = OCT[fino ? 1 : 0], cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      const tri = (acc, A, B, C, col) => {
        const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; const l = sombra(nx / n, Math.abs(ny / n), nz / n), q = acc.pos.length / 3;
        for (const v of [A, B, C]) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2);
      };
      const nueva = () => malla.nueva();

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla | 0, hz = (i, k) => hash(i + sem * 7919 + np * 104729, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const NC = clamp(p.cabanas | 0, 0, 8), NT = clamp(p.tiendas | 0, 0, 12), NG = clamp(p.gente | 0, 0, 20);
        const SEP = clamp(p.separacion === undefined ? 1 : +p.separacion, 0.5, 1), TG = clamp(+p.tamano_gente || 1, 1, 3), ENS = p.enseres !== false;
        const CC = ccDe(p.cumbre_cerca), CA = ccDe(p.cono_alto), pads = rellanos(NC, NT, sem, SEP), T = hacerAlto(sem, pads, CC, CA), alto = T.alto, uq = T.uq, UMX = T.umax;
        // con cumbre_cerca, nada alto entre el grupo de cabañas y la cima cercana: el cono se lee detrás de los techos
        const GC = (() => { let a = 0, b = 0; for (let i = 1; i <= NC; i++) { a += pads[i][0] / NC; b += pads[i][1] / NC; } return NC ? [a, b] : CAMP; })();
        const corredor = (u, v) => { if (!CC && !CA) return false; const [su, sv] = T.cima, eu = su - GC[0], ev = sv - GC[1], L2 = eu * eu + ev * ev || 1;
          const f = ((u - GC[0]) * eu + (v - GC[1]) * ev) / L2; if (f < 0.04 || f > 1.15) return false;
          return Math.hypot(u - GC[0] - eu * f, v - GC[1] - ev * f) < 12 + 0.28 * f * Math.sqrt(L2); };
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const EA = (u, v, dh) => E(u, v, alto(u, v) + (dh || 0));
        const dirW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const yawDe = (du, dv) => { const [dx, dy] = dirW(du, dv); return Math.atan2(dy, dx); };
        const twu = (acc, A, B, rr, seg, col, tB, tA) => tubo(acc, E(A[0], A[1], A[2]), E(B[0], B[1], B[2]), Array.isArray(rr) ? rr.map((x) => x * M) : rr * M, seg, col, tB, tA);
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        const matMov = malla.material({}); mats.push(matMov);
        const camp = (u, v) => Math.hypot((u - 10) / 44, (v - 7) / 36);
        // la vista de la ladera desde abajo (cámaras con azimut ≈ rumbo − 90 ± 40 y elevación alta): sin pinos grandes en
        // primer plano; el abanico va del grupo de cabañas ladera abajo
        const vista = (u, v) => { const du = u - 15, dv = v - 12; if (du > 4 || Math.hypot(du, dv) > 115) return false; const a = Math.atan2(dv, -du); return a > -0.75 && a < 1.15; };
        // el sendero (alisado) y su distancia
        const SP = chaikin(senderoDe(CC, CA), 3), SL = [0]; for (let i = 1; i < SP.length; i++) SL.push(SL[i - 1] + Math.hypot(SP[i][0] - SP[i - 1][0], SP[i][1] - SP[i - 1][1]));
        const LS = SL[SL.length - 1];
        const enS = (s) => { s = clamp(s, 0, LS); let lo = 0, hi = SL.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (SL[m] <= s) lo = m; else hi = m; }
          const f = (s - SL[lo]) / ((SL[hi] - SL[lo]) || 1); return [SP[lo][0] + (SP[hi][0] - SP[lo][0]) * f, SP[lo][1] + (SP[hi][1] - SP[lo][1]) * f, SP[hi][0] - SP[lo][0], SP[hi][1] - SP[lo][1]]; };
        const distS = (u, v) => { let d = 1e9; for (let i = 1; i < SP.length; i++) { const a = SP[i - 1], b = SP[i], ex = b[0] - a[0], ey = b[1] - a[1], L2 = ex * ex + ey * ey || 1;
          const f = clamp(((u - a[0]) * ex + (v - a[1]) * ey) / L2, 0, 1), dx = u - a[0] - ex * f, dy = v - a[1] - ey * f; d = Math.min(d, dx * dx + dy * dy); } return Math.sqrt(d); };
        const SPUR = [[FOGATA[0], FOGATA[1] - 2.5], [1, -18], [0, -33]];
        const libre = (u, v, m) => { if (distS(u, v) < 2.2 + m) return false; for (const [pu, pv, rr] of pads) if (Math.hypot(u - pu, v - pv) < rr + 1 + m) return false;
          if (Math.abs(u - 0.5) < 1.6 + m && v < -4 && v > -34) return false; return true; };

        // ================= la ladera: una malla con más detalle en el campamento
        const eje = (a, b, c, d, pasoF, pasoG) => { const o = []; for (let x = a; x < b; x += pasoG) o.push(x); for (let x = b; x < c; x += pasoF) o.push(x); for (let x = c; x <= d + 1e-6; x += pasoG) o.push(x); return o; };
        const US = eje(UMIN, -45, 45, UMX, 1, 3), VS = eje(-VMAX, -45, 45, VMAX, 1, 3);
        const suelo = nueva(), nu = US.length, nv = VS.length;
        const colSuelo = (u, v, h) => {
          const n1 = hz(Math.floor(u / 2.3) * 977 + Math.floor(v / 2.3), 3), n2 = 0.5 + 0.5 * Math.sin(u * 0.21 + v * 0.17) * Math.sin(u * 0.07 - v * 0.13);
          const alt = sm((uq(u) - 115) / 80), bq = T.enBarranca(u, v);
          let c = cZac.clone().lerp(cZac2, n2).lerp(cEsc, alt).lerp(cEsc2, clamp(bq * 1.4, 0, 1));
          if (uq(u) > 200) c.lerp(cEsc2, sm((uq(u) - 200) / 40) * 0.5);
          { const g = T.surco(u, v); if (g < 0) c.lerp(cEsc2, -g * 0.45); else c.multiplyScalar(1 + 0.25 * g); }
          let kp = 0; for (const [pu, pv, rr] of pads) { const dd = Math.hypot(u - pu, v - pv); if (dd < rr + 2.5) kp = Math.max(kp, 1 - sm((dd - rr) / 2.2)); }
          const kc = Math.max(kp, (1 - sm((camp(u, v) - 0.25) / 0.35)) * (0.45 + 0.4 * n2)); c.lerp(cTierra, kc * 0.85);
          const ds = Math.min(distS(u, v), Math.abs(u - 0.5) < 1.2 && v < -4 && v > -34 ? 0 : 99); c.lerp(cSend, 1 - sm((ds - 0.4) / 0.9));
          return c.multiplyScalar(0.88 + 0.2 * n1);
        };
        { const H = new Float32Array(nu * nv); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) H[i * nv + j] = alto(US[i], VS[j]);
          const U3 = [ux, 0, -uy], V3 = [-uy, 0, -ux];
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const u = US[i], v = VS[j], h = H[i * nv + j], P = E(u, v, h);
            const i0 = Math.max(0, i - 1), i1 = Math.min(nu - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nv - 1, j + 1);
            const hu = (H[i1 * nv + j] - H[i0 * nv + j]) / (US[i1] - US[i0]), hv = (H[i * nv + j1] - H[i * nv + j0]) / (VS[j1] - VS[j0]);
            let nx = -hu * U3[0] - hv * V3[0], ny = 1, nz = -hu * U3[2] - hv * V3[2]; const nn = Math.hypot(nx, ny, nz); nx /= nn; ny /= nn; nz /= nn;
            const l = sombra(nx, ny, nz), c = colSuelo(u, v, h);
            suelo.pos.push(P[0], P[1], P[2]); suelo.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j, b = a + nv; suelo.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        }
        poner(suelo, { desfase: 1, textura: 0.4 }, 1);

        // ================= el sendero: una franja de tierra pisada sobre la ladera, con piedras a la orilla
        const send = nueva();
        const franja = (pts, ancho) => {
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.ceil(L / 1.2)), nU = -(b[1] - a[1]) / L, nV = (b[0] - a[0]) / L;
            for (let k = 0; k < n; k++) {
              const f0 = k / n, f1 = (k + 1) / n, u0 = a[0] + (b[0] - a[0]) * f0, v0 = a[1] + (b[1] - a[1]) * f0, u1 = a[0] + (b[0] - a[0]) * f1, v1 = a[1] + (b[1] - a[1]) * f1;
              const w = ancho / 2, c = cSend.clone().multiplyScalar(0.85 + 0.25 * hz(i * 131 + k, 5));
              cara(send, [EA(u0 - nU * w, v0 - nV * w, 0.07), EA(u1 - nU * w, v1 - nV * w, 0.07), EA(u1 + nU * w, v1 + nV * w, 0.07), EA(u0 + nU * w, v0 + nV * w, 0.07)], c, [0, 1, 0]);
            }
          }
        };
        franja(SP, 1.5); franja(SPUR, 1.2);
        poner(send, { desfase: 2 }, 2);

        // ================= rocas, zacate y pinos dispersos
        const solido = nueva(), plantas = nueva(), pasto = nueva();
        for (let i = 0; i < 420; i++) {
          const u = UMIN + 20 + (UMX - UMIN - 60) * Math.pow(hz(i, 10), 0.8), v = (hz(i, 11) - 0.5) * 2 * (VMAX - 30);
          if (!libre(u, v, 0.5) || camp(u, v) < 0.75) continue;
          const rr = (0.25 + 0.9 * Math.pow(hz(i, 12), 2.2)) * (uq(u) > 140 ? 1.4 : 1);
          gema(solido, EA(u, v, rr * 0.25), rr * M, rr * 0.6 * M, rr * 0.85 * M, TAU * hz(i, 13), (hz(i, 14) < 0.5 ? cRoca : cRoca2).clone().multiplyScalar(0.8 + 0.35 * hz(i, 15)), rr > 0.8);
        }
        // piedras sueltas en la barranca
        for (let i = 0; i < 160; i++) {
          const u = -100 + 330 * hz(i, 16), w = Math.max(5, 8 + 0.04 * (240 - u)), v = T.vbDe(u) + (hz(i, 17) - 0.5) * w * 1.2;
          if (T.enBarranca(u, v) < 0.15) continue;
          const rr = 0.2 + 0.6 * hz(i, 18); gema(solido, EA(u, v, rr * 0.2), rr * M, rr * 0.55 * M, rr * 0.8 * M, TAU * hz(i, 19), cRoca.clone().multiplyScalar(0.7 + 0.3 * hz(i, 20)));
        }
        const manojo = (u, v, alto0, nb, k, cb, ct) => {
          const h0 = alto(u, v);
          for (let b = 0; b < nb; b++) {
            const a = TAU * hz(k * 13 + b, 90), dd = 0.25 * hz(k * 13 + b, 91), uu = u + dd * Math.cos(a), vv = v + dd * Math.sin(a);
            const inc = 0.35 * alto0 * hz(k * 13 + b, 92), ia = TAU * hz(k * 13 + b, 93), hh = alto0 * (0.65 + 0.4 * hz(k * 13 + b, 94)), w = 0.05;
            const tu = uu + inc * Math.cos(ia), tv = vv + inc * Math.sin(ia), c0 = cb.clone().multiplyScalar(0.8 + 0.25 * hz(k * 13 + b, 95));
            const P = [E(uu - w * Math.sin(ia), vv + w * Math.cos(ia), h0), E(uu + w * Math.sin(ia), vv - w * Math.cos(ia), h0), E(tu, tv, h0 + hh)];
            const q = pasto.pos.length / 3;
            for (let j = 0; j < 3; j++) { const c = j < 2 ? c0 : ct; pasto.pos.push(P[j][0], P[j][1], P[j][2]); pasto.col.push(c.r * 0.92, c.g * 0.92, c.b * 0.92); }
            pasto.idx.push(q, q + 1, q + 2);
          }
        };
        for (let i = 0; i < 2800; i++) {
          const cerca = i < 1400, u = cerca ? -50 + 110 * hz(i, 100) : UMIN + 15 + (230 - UMIN) * hz(i, 100), v = cerca ? (hz(i, 101) - 0.5) * 100 : (hz(i, 101) - 0.5) * 2 * (VMAX - 25);
          if (!libre(u, v, 0.4) || camp(u, v) < 0.3 || T.enBarranca(u, v) > 0.5) continue;
          if (uq(u) > 170 && hz(i, 102) < 0.7) continue;
          manojo(u, v, 0.35 + 0.45 * hz(i, 104), 7, i, cZac2.clone().lerp(cZac, 0.4), tonos.arena.clone().lerp(cZac2, 0.4));
        }
        // el pino genérico: tronco y pisos de copa en cono (sin especie)
        const pino = (u, v, altoP, k, seg) => {
          const h0 = alto(u, v) - 0.15, inc = 0.15 * (hz(k, 60) - 0.5);
          twu(plantas, [u, v, h0], [u + inc, v, h0 + altoP * 0.45], [0.05 * altoP / 2 + 0.06, 0.035 * altoP / 2 + 0.03], seg, cTronco, null, null);
          const npis = 3 + Math.floor(2 * hz(k, 61)), cp = (hz(k, 62) < 0.5 ? cPino : cPino2).clone().multiplyScalar(0.82 + 0.3 * hz(k, 63));
          for (let j = 0; j < npis; j++) {
            const f = j / npis, z0 = h0 + altoP * (0.28 + 0.6 * f), z1 = z0 + altoP * (0.36 - 0.12 * f), rr = altoP * (0.26 - 0.16 * f) * (0.85 + 0.3 * hz(k * 7 + j, 64));
            twu(plantas, [u + inc * (0.6 + f), v, z0], [u + inc * (0.8 + f), v, z1], [rr, 0.02], seg, cp.clone().multiplyScalar(0.9 + 0.12 * j / npis), cp.clone().multiplyScalar(0.6), null);
          }
        };
        let npin = 0;
        for (let i = 0; i < 900 && npin < 340; i++) {
          // dispersos, en grupitos: un centro por cada 5
          const g = Math.floor(i / 5), cu = UMIN + 15 + 260 * Math.pow(hz(g, 50), 1.25), cv = (hz(g, 51) - 0.5) * 2 * (VMAX - 25);
          const u = cu + 9 * (hz(i, 52) - 0.5), v = cv + 9 * (hz(i, 53) - 0.5);
          if (uq(u) > 175 + 25 * hz(i, 54) || !libre(u, v, 2.5) || camp(u, v) < 0.55 || vista(u, v) || corredor(u, v) || T.enBarranca(u, v) > 0.35) continue;
          if (u > 60 && hz(i, 55) < 0.45) continue;
          const altoP = (7 + 9 * hz(i, 56)) * (uq(u) > 110 ? 0.75 : 1);
          pino(u, v, altoP, 3000 + i, Math.hypot(u, v) < 70 ? 12 : 8); npin++;
        }
        // la ladera de detrás: pinos que suben en hileras sueltas (sus troncos a distintas alturas dicen la pendiente)
        for (let i = 0; i < 520; i++) {
          const g = Math.floor(i / 4), cu = 44 + 120 * Math.pow(hz(g, 70), 0.9), cv = (hz(g, 71) - 0.5) * 2 * 95;
          const u = cu + 7 * (hz(i, 72) - 0.5), v = cv + 7 * (hz(i, 73) - 0.5);
          if (!libre(u, v, 2.0) || camp(u, v) < 0.8 || T.enBarranca(u, v) > 0.3 || hz(i, 74) < 0.25 || corredor(u, v) || ((CC || CA) && uq(u) > 170)) continue;
          pino(u, v, (6 + 7 * hz(i, 75)) * (uq(u) > 120 ? 0.8 : 1), 6000 + i, 8);
        }

        // ================= las cabañas
        const luces = [], ventanas = nueva(), dinam = [], cabFr = [];
        const cabana = (pad, k) => {
          const [cu, cv] = pad, hp = alto(cu, cv);
          let au = FOGATA[0] - cu, av = FOGATA[1] - cv; { const l = Math.hypot(au, av) || 1; au = au / l * 0.6 - 0.4; av = av / l * 0.6; const l2 = Math.hypot(au, av) || 1; au /= l2; av /= l2; }
          const bu = -av, bv = au;
          const L2 = 1.6 + 0.4 * hz(k, 140), D2 = 1.2 + 0.25 * hz(k, 141), HF = 2.25 + 0.2 * hz(k, 142), HT = 1.85 + 0.1 * hz(k, 143);
          const X = (x, y, z) => E(cu + au * x + bu * z, cv + av * x + bv * z, hp + y);
          const Pt = (x, y, z) => [cu + au * x + bu * z, cv + av * x + bv * z, hp + y];
          const hTecho = (x) => HT + (HF - HT) * (x + D2) / (2 * D2);   // x: hacia el frente
          // rollizos de las esquinas y del medio (sin cimiento: unas piedras calzan las esquinas)
          for (const [x, z] of [[-D2, -L2], [-D2, L2], [D2, -L2], [D2, L2], [D2, 0.55], [D2, -0.55], [-D2, 0]]) {
            twu(solido, Pt(x, -0.05, z), Pt(x, hTecho(x) + 0.05, z), [0.075, 0.065], 9, cPalo.clone().multiplyScalar(0.85 + 0.25 * hz(k * 17 + x * 3 + z, 144)), cPaloO, null);
            gema(solido, X(x + 0.12, 0.08, z + 0.1), 0.16 * M, 0.11 * M, 0.14 * M, k + z, cRoca.clone().multiplyScalar(0.85));
          }
          // las tablas verticales (tono desigual, rendijas): atrás, a los lados y al frente con su puerta
          const pared = (x0, z0, x1, z1, hueco) => {
            const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 0.24)), ex = (x1 - x0) / L, ez = (z1 - z0) / L, nx = ez, nz = -ex;
            for (let i = 0; i < n; i++) {
              const f0 = (i + 0.04) / n, f1 = (i + 0.96) / n, xa = x0 + (x1 - x0) * f0, za = z0 + (z1 - z0) * f0, xb = x0 + (x1 - x0) * f1, zb = z0 + (z1 - z0) * f1;
              const xm = (xa + xb) / 2, zm = (za + zb) / 2;
              if (hueco && hueco(xm, zm)) { // sobre la puerta, una tabla corta
                const y0 = 1.8, y1 = Math.min(hTecho(xa), hTecho(xb)) - 0.02, c = cTabla.clone().multiplyScalar(0.8 + 0.3 * hz(k * 101 + i, 145));
                cara(solido, [X(xa, y0, za), X(xb, y0, zb), X(xb, y1, zb), X(xa, y1, za)], c, [0, 0, 0]);
                continue;
              }
              const y1a = hTecho(xa) - 0.02 - 0.06 * hz(k * 101 + i, 146), y1b = hTecho(xb) - 0.02 - 0.06 * hz(k * 101 + i, 146);
              const c = (hz(k * 101 + i, 147) < 0.2 ? cTablaV : cTabla).clone().multiplyScalar(0.78 + 0.34 * hz(k * 101 + i, 145));
              const o = 0.012;
              cara(solido, [X(xa + nx * o, 0.02, za + nz * o), X(xb + nx * o, 0.02, zb + nz * o), X(xb + nx * o, y1b, zb + nz * o), X(xa + nx * o, y1a, za + nz * o)], c, [0, 0, 0]);
              cara(solido, [X(xa - nx * o, 0.02, za - nz * o), X(xb - nx * o, 0.02, zb - nz * o), X(xb - nx * o, y1b, zb - nz * o), X(xa - nx * o, y1a, za - nz * o)], c.clone().multiplyScalar(0.55), [0, 0, 0]);
            }
            // las reglas horizontales que clavan las tablas
            for (const y of [0.35, 1.45]) twu(solido, Pt(x0, y, z0), Pt(x1, y, z1), 0.035, 5, cPaloO, null, null);
          };
          const puerta = (x, z) => x > D2 - 0.05 && Math.abs(z - 0.0) < 0.5;
          pared(-D2, -L2, -D2, L2); pared(-D2, -L2, D2, -L2); pared(-D2, L2, D2, L2); pared(D2, -L2, D2, L2, puerta);
          // la puerta: el hueco oscuro adentro y la hoja de tablas entreabierta
          cara(solido, [X(D2 - 0.4, 0.02, -0.5), X(D2 - 0.4, 0.02, 0.5), X(D2 - 0.4, 1.8, 0.5), X(D2 - 0.4, 1.8, -0.5)], noche ? cLuz.clone().multiplyScalar(0.5) : cHueco, [1, 0, 0]);
          { const g = 0.9 + 0.4 * hz(k, 148); bx(solido, (x, y, z) => X(D2 + Math.sin(g) * z + x, y, -0.5 + Math.cos(g) * z), -0.02, 0.02, 0.03, 1.78, 0, 0.95, cTabla.clone().multiplyScalar(0.8)); }
          // la ventanita en un lado (un hueco con su marco); de noche, encendida
          { const z = L2 + 0.02, x0 = -0.35, x1 = 0.35, y0 = 1.05, y1 = 1.5;
            cara(ventanas, [X(x0, y0, z), X(x1, y0, z), X(x1, y1, z), X(x0, y1, z)], noche ? cLuz : cHueco, [0, 0, 1]);
            for (const [a, b] of [[[x0, y0], [x1, y0]], [[x0, y1], [x1, y1]], [[x0, y0], [x0, y1]], [[x1, y0], [x1, y1]]]) twu(solido, Pt(a[0], a[1], z + 0.02), Pt(b[0], b[1], z + 0.02), 0.03, 5, cPaloO, null, null);
            if (noche) luces.push([...Pt(0, 1.25, z + 0.4), 0.7, 1.4]); }
          if (noche) luces.push([...Pt(D2 + 0.2, 1.1, 0), 0.8, 2.2]);
          // el techo: láminas acanaladas a un agua (más alto al frente), con su vuelo, piedras encima y alambres a estacas
          const VO = 0.35, NL = Math.max(3, Math.round((2 * L2 + 2 * VO) / 0.82)), ANCH = (2 * L2 + 2 * VO) / NL;
          for (let s = 0; s < NL; s++) {
            const z0 = -L2 - VO + s * ANCH - 0.04, z1 = z0 + ANCH + 0.08, ox = hz(k * 31 + s, 150) < 0.3, cc = (ox ? cLam.clone().lerp(cOxido, 0.6) : cLam).clone().multiplyScalar(0.85 + 0.22 * hz(k * 31 + s, 151));
            const NO = 7;
            for (let o = 0; o < NO; o++) {
              const za = z0 + (z1 - z0) * o / NO, zb = z0 + (z1 - z0) * (o + 1) / NO, ya = 0.035 * Math.sin(Math.PI * 2 * o / NO * 1.0 + 0) , yb = 0.035 * Math.sin(Math.PI * 2 * (o + 1) / NO);
              const xa = -D2 - VO, xb = D2 + VO, lift = 0.06 + 0.012 * (s % 2);
              cara(solido, [X(xa, hTecho(xa) + lift + ya, za), X(xa, hTecho(xa) + lift + yb, zb), X(xb, hTecho(xb) + lift + yb, zb), X(xb, hTecho(xb) + lift + ya, za)], cc.clone().multiplyScalar(o % 2 ? 0.9 : 1.05), [0, 1, 0]);
            }
          }
          for (let i = 0; i < 3; i++) { const z = -L2 + 2 * L2 * (0.2 + 0.6 * hz(k * 7 + i, 152)), x = (hz(k * 7 + i, 153) - 0.5) * D2; gema(solido, X(x, hTecho(x) + 0.17, z), 0.2 * M, 0.13 * M, 0.17 * M, i, cRoca.clone().multiplyScalar(0.85 + 0.3 * hz(k + i, 154))); }
          for (const z of [-L2 * 0.6, L2 * 0.6]) {
            const A = Pt(-D2 - VO - 0.05, hTecho(-D2 - VO) + 0.08, z), B = Pt(D2 + VO + 0.05, hTecho(D2 + VO) + 0.08, z);
            twu(solido, A, B, 0.012, 4, cAlambre, null, null);
            for (const [P, sx] of [[A, -1], [B, 1]]) { const su = P[0] + au * sx * 0.9, sv = P[1] + av * sx * 0.9, sh = alto(su, sv);
              twu(solido, P, [su, sv, sh + 0.25], 0.012, 4, cAlambre, null, null); twu(solido, [su, sv, sh - 0.05], [su, sv, sh + 0.3], 0.03, 5, cPaloO, cPaloO, null); }
          }
          // una lámina suelta en la esquina del frente (golpetea con el viento) y una lona en el costado
          dinam.push({ tipo: "lamina", k, pivote: Pt(D2 + VO - 1.0, hTecho(D2 + VO - 1.0) + 0.1, L2 - 0.15), pend: Math.atan2(HF - HT, 2 * D2), au, av, bu, bv, cc: cLam.clone().lerp(cOxido, 0.35), ph: TAU * hz(k, 155) });
          dinam.push({ tipo: "lona", k, P0: Pt(-D2 + 0.1, hTecho(-D2 + 0.1) - 0.05, -L2 - 0.03), P1: Pt(D2 - 0.25, hTecho(D2 - 0.25) - 0.05, -L2 - 0.03), caida: 1.3 + 0.3 * hz(k, 156), n: [-bu, -bv], ph: TAU * hz(k, 157) });
          // un tambo de agua y leña junto a la cabaña
          { const x = -D2 - 0.2, z = L2 + 0.55; twu(solido, Pt(x, 0, z), Pt(x, 0.85, z), 0.28, 12, cTiendas[(k + 1) % cTiendas.length].clone().multiplyScalar(0.8), cTiendas[(k + 1) % cTiendas.length].clone().multiplyScalar(0.6), null); }
          for (let i = 0; i < 5; i++) { const z = -L2 + 0.2 + 0.18 * i, x = -D2 - 0.35; twu(solido, Pt(x - 0.5, 0.1 + 0.15 * (i % 2), z), Pt(x + 0.5, 0.1 + 0.15 * (i % 2), z), 0.07, 7, cTronco, cPalo, cPalo); }
          cabFr.push({ cu, cv, au, av, bu, bv, D2, L2, Pt });
          if (!ENS) return;
          // ---- los enseres del oficio junto a la puerta (genéricos): un banco de tabla, mochilas apoyadas en la pared con su
          // colchoneta enrollada, bastones recostados en la esquina, una garrafa y un toldo de lona sobre el banco que ondea
          { const xb = D2 + 0.42, za = 0.72, zb = 1.52, cB = cTabla.clone().multiplyScalar(0.95);
            bx(solido, X, xb - 0.16, xb + 0.16, 0.41, 0.46, za, zb, cB, { tope: cB.clone().multiplyScalar(1.12) });
            for (const z of [za + 0.08, zb - 0.08]) bx(solido, X, xb - 0.12, xb + 0.12, 0.0, 0.41, z - 0.03, z + 0.03, cPaloO); }
          const cMoch = [cTiendas[(k + 2) % cTiendas.length], cTiendas[(k + 4) % cTiendas.length], cTiendas[(k + 5) % cTiendas.length]];
          [-0.95, -1.38].forEach((z, i) => {
            const c = cMoch[i].clone().multiplyScalar(0.78), x = D2 + 0.2, ya = 0.3 + 0.03 * i;
            gema(solido, X(x, ya, z), 0.17 * M, 0.3 * M, 0.15 * M, k + i, c, true);                       // el cuerpo
            gema(solido, X(x + 0.13, ya - 0.08, z), 0.1 * M, 0.12 * M, 0.11 * M, k + i, c.clone().multiplyScalar(0.8), true); // el bolsillo
            twu(solido, Pt(x - 0.02, ya + 0.32, z - 0.21), Pt(x - 0.02, ya + 0.32, z + 0.21), 0.075, 12, cMoch[2 - i].clone().lerp(tonos.muro, 0.3), cMoch[2 - i].clone().multiplyScalar(0.6), cMoch[2 - i].clone().multiplyScalar(0.6));
            for (const dz of [-0.08, 0.08]) twu(solido, Pt(x + 0.15, ya + 0.22, z + dz), Pt(x + 0.17, ya - 0.18, z + dz), 0.015, 4, cAlambre, null, null); // las correas
          });
          for (let i = 0; i < 2; i++) { const z0 = -L2 + 0.25 + 0.14 * i, top = Pt(D2 + 0.04, 1.18 - 0.05 * i, -L2 + 0.35 + 0.1 * i);
            twu(solido, Pt(D2 + 0.48 + 0.06 * i, 0.0, z0), top, 0.012, 5, cAlambre.clone().lerp(tonos.muro, 0.4), null, null);
            twu(solido, top, [top[0], top[1], top[2] + 0.13], 0.024, 8, cTiendas[(k + i) % cTiendas.length].clone().multiplyScalar(0.6), cAlambre, null); }
          twu(solido, Pt(D2 + 0.35, 0, 1.78), Pt(D2 + 0.35, 0.42, 1.78), 0.14, 12, tonos.agua.clone().lerp(tonos.muro, 0.5), tonos.muro.clone().multiplyScalar(0.8), null);
          // el toldo: dos palos afuera, sus vientos a estacas y la lona amarrada al alero del frente
          const xt0 = D2 + VO - 0.05, xt1 = D2 + VO + 1.55, zt0 = 0.5, zt1 = 1.85, yP = 1.78;
          for (const z of [zt0, zt1]) {
            twu(solido, Pt(xt1, -0.05, z), Pt(xt1, yP + 0.08, z), 0.035, 9, cPalo, cPaloO, null);
            const su = cu + au * (xt1 + 0.9) + bu * (z + (z > 1 ? 0.35 : -0.35)), sv = cv + av * (xt1 + 0.9) + bv * (z + (z > 1 ? 0.35 : -0.35)), sh = alto(su, sv);
            twu(solido, Pt(xt1, yP + 0.04, z), [su, sv, sh + 0.12], 0.008, 3, cAlambre.clone().lerp(tonos.muro, 0.5), null, null);
            twu(solido, [su, sv, sh - 0.05], [su, sv, sh + 0.16], 0.022, 4, cPaloO, null, null);
          }
          dinam.push({ tipo: "toldo", k, A0: Pt(xt0, hTecho(xt0) + 0.1, zt0), A1: Pt(xt0, hTecho(xt0) + 0.1, zt1), B0: Pt(xt1, yP + 0.06, zt0), B1: Pt(xt1, yP + 0.06, zt1),
            col: cTiendas[(k + 1) % cTiendas.length].clone().lerp(cLona, 0.35), ph: TAU * hz(k, 158) });
        };
        for (let i = 0; i < NC; i++) cabana(pads[1 + i], i + 1);

        // ================= las tiendas: domos con varillas, puerta, vientos y estacas
        const tiendas = [];
        const tienda = (pad, k) => {
          const [cu, cv] = pad, hp = alto(cu, cv) + 0.02;
          const ang = Math.atan2(FOGATA[1] - cv, FOGATA[0] - cu) + 0.6 * (hz(k, 160) - 0.5), au = Math.cos(ang), av = Math.sin(ang), bu = -av, bv = au;
          const A = 1.05 + 0.2 * hz(k, 161), B = 0.75 + 0.15 * hz(k, 162), Ht = 1.0 + 0.2 * hz(k, 163), col = cTiendas[(k + sem) % cTiendas.length];
          const Pt = (x, y, z) => [cu + au * x + bu * z, cv + av * x + bv * z, hp + y];
          const NA = 16, NR = 5, Q = [];
          for (let j = 0; j <= NR; j++) { const ph = (Math.PI / 2) * j / NR, fila = [];
            for (let i = 0; i < NA; i++) { const th = TAU * i / NA, ra = Math.pow(Math.cos(ph), 0.8); fila.push(E(...Pt(A * Math.cos(th) * ra, Ht * Math.sin(ph), B * Math.sin(th) * ra))); }
            Q.push(fila); }
          for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) {
            const i1 = (i + 1) % NA, th = TAU * (i + 0.5) / NA, frente = Math.cos(th) > 0.82 && j < 3;
            const c = frente ? col.clone().multiplyScalar(0.45) : col.clone().multiplyScalar((i % 4 < 2 ? 1.0 : 0.86) * (0.92 + 0.08 * j / NR));
            const ref = [Q[j][i][0] - E(cu, cv, hp)[0], Q[j][i][1] - E(cu, cv, hp)[1] + 0.3, Q[j][i][2] - E(cu, cv, hp)[2]];
            cara(solido, [Q[j][i], Q[j][i1], Q[j + 1][i1], Q[j + 1][i]], c, ref);
          }
          // las varillas en cruz
          for (const g of [Math.PI / 4, -Math.PI / 4]) {
            let prev = null;
            for (let j = -8; j <= 8; j++) { const ph = (Math.PI / 2) * (1 - Math.abs(j) / 8), sg = j < 0 ? -1 : 1, ra = Math.pow(Math.cos(ph), 0.8) * 1.02;
              const P = Pt(sg * A * Math.cos(g) * ra, Ht * Math.sin(ph) * 1.02, sg * B * Math.sin(g) * ra); if (prev) twu(solido, prev, P, 0.012, 4, cAlambre, null, null); prev = P; }
          }
          // vientos y estacas
          for (const [x, z] of [[A * 0.55, B * 0.7], [A * 0.55, -B * 0.7], [-A * 0.55, B * 0.7], [-A * 0.55, -B * 0.7]]) {
            const P = Pt(x, Ht * 0.62, z), su = cu + au * x * 2.0 + bu * z * 2.2, sv = cv + av * x * 2.0 + bv * z * 2.2, sh = alto(su, sv);
            twu(solido, P, [su, sv, sh + 0.08], 0.006, 3, cAlambre.clone().lerp(tonos.muro, 0.5), null, null);
            twu(solido, [su, sv, sh - 0.05], [su, sv, sh + 0.12], 0.02, 4, cAlambre, null, null);
          }
          // una mochila recostada en la entrada
          gema(solido, E(...Pt(A + 0.35, 0.28, 0.35)), 0.18 * M, 0.3 * M, 0.14 * M, ang, cTiendas[(k + 3) % cTiendas.length].clone().multiplyScalar(0.7), true);
          if (noche) luces.push([...Pt(0, Ht * 0.45, 0), 0.6, 1.6]);
          dinam.push({ tipo: "solapa", k, pivote: Pt(A * 0.98, Ht * 0.55, 0), au, av, bu, bv, col: col.clone().multiplyScalar(0.9), ph: TAU * hz(k, 164), lado: hz(k, 165) < 0.5 ? 1 : -1 });
          tiendas.push([cu, cv]);
        };
        for (let i = 0; i < NT; i++) tienda(pads[1 + NC + i], 20 + i);

        // ================= la fogata: anillo de piedras, ceniza, leña y troncos para sentarse
        const [fu, fv] = FOGATA, hf = alto(fu, fv);
        for (let i = 0; i < 11; i++) { const a = TAU * i / 11, rr = 0.6 + 0.06 * hz(i, 170); gema(solido, E(fu + rr * Math.cos(a), fv + rr * Math.sin(a), hf + 0.08), 0.17 * M, 0.13 * M, 0.15 * M, a, cRoca.clone().multiplyScalar(0.75 + 0.3 * hz(i, 171))); }
        { const q = suelo.pos.length; const cz = nueva(), C0 = E(fu, fv, hf + 0.03), l = sombra(0, 1, 0); cz.pos.push(...C0); cz.col.push(cCeniza.r * l, cCeniza.g * l, cCeniza.b * l);
          for (let i = 0; i < 14; i++) { const a = TAU * i / 14, Pk = E(fu + 0.55 * Math.cos(a), fv + 0.55 * Math.sin(a), hf + 0.03); cz.pos.push(...Pk); cz.col.push(cCeniza.r * l, cCeniza.g * l, cCeniza.b * l); }
          for (let i = 0; i < 14; i++) cz.idx.push(0, 1 + i, 1 + ((i + 1) % 14)); void q; poner(cz, { desfase: 3 }, 2); }
        for (let i = 0; i < 4; i++) { const a = TAU * i / 4 + 0.4; twu(solido, [fu + 0.5 * Math.cos(a), fv + 0.5 * Math.sin(a), hf + 0.06], [fu + 0.06 * Math.cos(a), fv + 0.06 * Math.sin(a), hf + 0.28], 0.06, 7, cTronco, cCeniza, cPalo); }
        const ASIENTOS = [[0, 2.4, 0], [-2.3, -0.6, 1.3], [2.2, -1.2, 1.9]];
        for (const [du, dv, g] of ASIENTOS) { const c = Math.cos(g), s = Math.sin(g), h0 = alto(fu + du, fv + dv);
          twu(solido, [fu + du - 0.9 * c, fv + dv - 0.9 * s, h0 + 0.2], [fu + du + 0.9 * c, fv + dv + 0.9 * s, h0 + 0.2], 0.2, 12, cTronco, cPalo, cPalo); }

        poner(solido, {}, 3); poner(plantas, {}, 3); poner(pasto, {}, 3);
        const mV = poner(ventanas, noche ? { luz: true } : {}, 3); void mV;

        // ================= el fondo: sierras y conos lejanos en anillo (más bajos que el campamento, en bruma)
        if (p.fondo !== false) {
          const fondo = nueva(), NA = 120, hc = alto(0, 0);
          // con cono_alto, las sierras bajan (quedan bajo el campamento, sin picos que asomen junto al cono)
          const R = (i) => 950 + 260 * hz(i % NA, 180), Hm = (i) => hc - 70 + 120 * Math.pow(hz(i % NA, 181), 1.6) * (1 - 0.6 * CA) + 30 * (1 - 0.5 * CA) * Math.sin(i * 0.7) - 40 * CA;
          for (let i = 0; i < NA; i++) {
            const a0 = TAU * i / NA, a1 = TAU * (i + 1) / NA, r0 = R(i), r1 = R(i + 1), h0 = Hm(i), h1 = Hm(i + 1);
            const P = (a, rr, h) => E(rr * Math.cos(a), rr * Math.sin(a), h);
            const c = cLejos.clone().multiplyScalar(0.85 + 0.2 * hz(i, 182));
            cara(fondo, [P(a0, r0 - 300, -40), P(a1, r1 - 300, -40), P(a1, r1, h1), P(a0, r0, h0)], c, [0, 1, 0]);
            cara(fondo, [P(a0, r0, h0), P(a1, r1, h1), P(a1, r1 + 250, hc - 120), P(a0, r0 + 250, hc - 120)], c.clone().lerp(cLejos2, 0.4), [0, 1, 0]);
          }
          // dos conos lejanos genéricos, quietos
          for (const [a, d, hh, rb] of [[Math.PI * 0.78, 1500, hc + 40 - 70 * CA, 600], [Math.PI * 1.22, 1700, hc - 10 - 40 * CA, 520]]) {
            const cu = d * Math.cos(a), cv = d * Math.sin(a), n = 18;
            for (let i = 0; i < n; i++) { const g0 = TAU * i / n, g1 = TAU * (i + 1) / n;
              tri(fondo, E(cu + rb * Math.cos(g0), cv + rb * Math.sin(g0), -40), E(cu + rb * Math.cos(g1), cv + rb * Math.sin(g1), -40), E(cu + 40 * Math.cos((g0 + g1) / 2), cv + 40 * Math.sin((g0 + g1) / 2), hh), cLejos2.clone().multiplyScalar(0.9 + 0.12 * (i % 2))); }
          }
          poner(fondo, {}, 0);
        }

        // ================= lo que se mueve: láminas sueltas, lonas y solapas
        const mkGeo = (fn) => { const a = nueva(); fn(a); return malla.geometria(a); };
        const XL = (x, y, z) => [x, y, z];
        const vivos = dinam.map((d) => {
          if (d.tipo === "lamina") {
            const geo = mkGeo((a) => { for (let o = 0; o < 6; o++) { const z0 = o * 0.14, z1 = (o + 1) * 0.14; bx(a, XL, 0, 1.0, -0.004 + 0.02 * (o % 2), 0.004 + 0.02 * (o % 2), z0, z1, d.cc.clone().multiplyScalar(o % 2 ? 0.9 : 1.05)); } });
            const g = new THREE.Group(); g.position.set(...E(...d.pivote)); g.scale.setScalar(M); scene.add(g);
            const m = new THREE.Mesh(geo, matMov); m.frustumCulled = false; m.renderOrder = 4; g.add(m);
            g.rotation.y = yawDe(d.au, d.av); return { d, g };
          }
          if (d.tipo === "solapa") {
            const geo = mkGeo((a) => { tri(a, [0, 0, 0], [0.02, -0.62, 0], [0.03, -0.6, 0.45 * d.lado], d.col); tri(a, [0, 0, 0], [0.03, -0.6, 0.45 * d.lado], [0.02, -0.62, 0], d.col.clone().multiplyScalar(0.75)); });
            const g = new THREE.Group(); g.position.set(...E(...d.pivote)); g.scale.setScalar(M); scene.add(g);
            const m = new THREE.Mesh(geo, matMov); m.frustumCulled = false; m.renderOrder = 4; g.add(m);
            g.rotation.y = yawDe(d.au, d.av); return { d, g };
          }
          if (d.tipo === "toldo") {
            // el toldo: una malla 8 × 5 entre el alero y los palos que se comba y ondea (función de t)
            const NX = 8, NY = 5, geo = new THREE.BufferGeometry(), pos = new Float32Array((NX + 1) * (NY + 1) * 3), col = new Float32Array((NX + 1) * (NY + 1) * 3), idx = [];
            for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const a = i * (NY + 1) + j, b = a + NY + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
            for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) { const c = d.col.clone().multiplyScalar(sombra(0, 1, 0) * (i % 2 ? 0.9 : 1.02) * (1 - 0.08 * j / NY)); col.set([c.r, c.g, c.b], (i * (NY + 1) + j) * 3); }
            geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
            const m = new THREE.Mesh(geo, malla.material({})); m.material.side = THREE.DoubleSide; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); mats.push(m.material);
            return { d, geo, pos, NX, NY };
          }
          // la lona: una malla 7 × 4 que se deforma cada cuadro (función de t)
          const NX = 7, NY = 4, geo = new THREE.BufferGeometry(), pos = new Float32Array((NX + 1) * (NY + 1) * 3), col = new Float32Array((NX + 1) * (NY + 1) * 3), idx = [];
          for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const a = i * (NY + 1) + j, b = a + NY + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
          for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) { const c = cLona.clone().multiplyScalar(sombra(d.n[0] * ux, 0.3, -d.n[0] * uy) * (0.9 + 0.12 * ((i + j) % 2))); col.set([c.r, c.g, c.b], (i * (NY + 1) + j) * 3); }
          geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
          const m = new THREE.Mesh(geo, malla.material({})); m.material.side = THREE.DoubleSide; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); mats.push(m.material);
          return { d, geo, pos, NX, NY };
        });

        // ================= la fogata encendida (si se pide): llamas y humo del kit
        const geoLlama = mkGeo((a) => { gema(a, [0, 0.45, 0], 0.18, 0.5, 0.18, 0, cLlama, false); gema(a, [0, 0.3, 0], 0.26, 0.32, 0.26, 0.6, cLlama2, false); });
        const encendida = !!p.fogata_encendida;
        const llamas = encendida ? [0, 1, 2].map(() => { const m = new THREE.Mesh(geoLlama, malla.material({ luz: true })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m; }) : [];
        const humo = encendida && MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 60, "humo") : null;
        if (encendida && noche) luces.push([fu, fv, hf + 0.5, 1.0, 3.4]);

        // ================= la niebla: puntos grandes y suaves (mar de nubes abajo y un banco que cruza)
        const NN = 170, gN = new THREE.BufferGeometry(), posN = new Float32Array(NN * 3), aN = new Float32Array(NN * 2), NBL = [];
        for (let i = 0; i < NN; i++) {
          if (i < 90) { const a = TAU * hz(i, 190), d = 230 + 600 * Math.sqrt(hz(i, 191)); NBL.push({ mar: true, u0: d * Math.cos(a), v0: d * Math.sin(a), h: alto(0, 0) - 75 - 35 * hz(i, 192), tam: 140 + 120 * hz(i, 193), ph: hz(i, 194) }); }
          else NBL.push({ mar: false, u0: -60 + 160 * hz(i, 195), v0: hz(i, 196), dh: 3 + 14 * hz(i, 197), tam: 18 + 20 * hz(i, 198), ph: hz(i, 199) });
        }
        gN.setAttribute("position", new THREE.BufferAttribute(posN, 3)); gN.setAttribute("aK", new THREE.BufferAttribute(aN, 2));
        const matN = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cN: { value: cNiebla } }, transparent: true, depthWrite: false,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying float vA; void main(){ vA = aK.x; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 900.0) : 0.0; }",
          fragmentShader: "uniform vec3 cN; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = mix(cN * 12.92, 1.055 * pow(max(cN, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, cN)); float a = vA * exp(-r * r * 3.2) * (1.0 - smoothstep(0.7, 1.0, r)); gl_FragColor = vec4(c, a); }" });
        const mN = new THREE.Points(gN, matN); mN.frustumCulled = false; mN.renderOrder = 8; scene.add(mN);

        // ================= las luces de noche (puntos que brillan) y su charco
        const NLT = Math.max(1, luces.length), gP = new THREE.BufferGeometry(), posP = new Float32Array(NLT * 3), aP = new Float32Array(NLT * 2);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 64.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        luces.forEach(([u, v, h, a, tam], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = tam; });
        if (noche && luces.length) { const ch = nueva();
          luces.forEach(([u, v, h, a, tam]) => { const q = ch.pos.length / 3, R = tam > 3 ? 7 : tam > 2 ? 3.2 : 2.2, n = 18, c0 = cLuz.clone().multiplyScalar(tam > 3 ? 0.26 : 0.12);
            const C0 = EA(u, v, 0.06); ch.pos.push(...C0); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const Pk = EA(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), 0.06); ch.pos.push(...Pk); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC); }

        // ================= la gente: excursionistas con mochila y guías (personajes), en su sitio o en el sendero
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const sF = (() => { let best = 0, bd = 1e9; for (let i = 0; i < SP.length; i++) { const d = Math.hypot(SP[i][0], SP[i][1] + 33); if (d < bd) { bd = d; best = SL[i]; } } return best; })();
        // [rol, tipo, u, v, mira_u, mira_v, pose] · rol: «quieto» o «sube»/«baja» con [s0, s1] en el sendero
        const SIT = [
          ["quieto", "joven_urbano", fu + 1.4, fv + 1.6, -1, -1, "hablar"],
          ["quieto", "universitaria", fu + ASIENTOS[0][0], fv + ASIENTOS[0][1], 0, -1, "sentado"],
          ["quieto", "universitario", fu + ASIENTOS[1][0] + 0.3, fv + ASIENTOS[1][1] - 0.2, 1, 0.2, "sentado"],
          ["sube", "joven_urbano", sF + 6, sF + 70],
          ["sube", "universitario", sF + 3, sF + 67],
          ["sube", "universitaria", sF + 0, sF + 64],
          ["quieto", "vecina_urbana", fu - 1.6, fv + 1.2, 1, -0.6, "gesticular"],
          ["quieto", "universitario", 0, 0, 1, 0, "cuclillas"],
          ["baja", "universitaria", sF - 90, sF - 10],
          ["baja", "universitario", sF - 86, sF - 6],
          ["quieto", "joven_urbano", 0, 0, -1, 0, "de_pie"],
          ["quieto", "universitaria", 0, 0, -1, 0.5, "sobre_mochila"],
          ["sube", "joven_urbano", sF + 160, sF + 240],
          ["sube", "universitario", sF + 156, sF + 236],
          ["sube", "universitaria", sF + 152, sF + 232],
          ["sube", "vecina_urbana", sF + 148, sF + 228],
          ["baja", "joven_urbano", sF + 300, sF + 380],
          ["baja", "universitario", sF + 296, sF + 376],
          ["sube", "universitaria", sF - 60, sF - 2],
          ["quieto", "universitario", 0, 0, -1, 0.3, "de_pie"],
        ].slice(0, NG);
        // con el sendero más corto (cumbre_cerca), los tramos de arriba se reparten en lo que queda
        if (CC || CA) { const S0 = chaikin(SENDERO, 3); let L0 = 0; for (let i = 1; i < S0.length; i++) L0 += Math.hypot(S0[i][0] - S0[i - 1][0], S0[i][1] - S0[i - 1][1]);
          const kS = (LS - sF) / Math.max(1, L0 - sF); for (const g of SIT) if (g[0] !== "quieto") for (const q of [2, 3]) if (g[q] > sF) g[q] = sF + (g[q] - sF) * kS; }
        // los «quieto» sin sitio: junto a una tienda (cuclillas) o a una cabaña (de pie)
        // con cabañas, en el marco de cada una (frente a su puerta, nunca dentro): uno de cuclillas arregla las mochilas
        // apoyadas, dos platican junto a la puerta (uno de pie, otro sentado en el banco) y otro espera de pie con su mochila
        const JC = { 7: [0, 0.75, -1.15, -1, 0, "cuclillas"], 10: [1, 1.4, 0.2, -0.45, 1, "hablar"], 11: [1, 0.5, 1.12, 1, -0.2, ENS ? "sentado_banco" : "sobre_mochila"], 6: [2, 1.3, 0.3, -0.7, -0.6, "gesticular"], 19: [3, 1.15, -0.85, -0.6, -0.8, "de_pie"] };
        if (NC) SIT.forEach((g, j) => {
          const c = JC[j]; if (!c || g[0] !== "quieto") return;
          const F = cabFr[c[0] % NC], P = F.Pt(F.D2 + c[1], 0, c[2]);
          g[2] = P[0]; g[3] = P[1]; g[4] = F.au * c[3] + F.bu * c[4]; g[5] = F.av * c[3] + F.bv * c[4]; g[6] = c[5];
        });
        SIT.forEach((g, j) => {
          if (g[0] !== "quieto" || g[2] !== 0 || g[3] !== 0) return;
          const src = (g[6] === "cuclillas" || g[6] === "sobre_mochila") && tiendas.length ? tiendas[j % tiendas.length] : NC ? pads[1 + (j % NC)] : [6, 8];
          g[2] = src[0] - 2.0; g[3] = src[1] + 1.0;
        });
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.secundario.clone(), tonos.muro.clone().multiplyScalar(0.8)];
        const poseDe = (j) => { const g = SIT[j]; if (g[0] !== "quieto") return null; return g[6] === "sentado" || g[6] === "sentado_banco" ? { nombre: "sentado", banco: false } : g[6] === "sobre_mochila" ? { nombre: "sentado", sobre_mochila: 1 } : { nombre: g[6] }; };
        const opG = { tamano: K * TG, lev: 0, orden: 6, semilla: sem % 991, color: (j) => camisas[(j * 5 + sem) % camisas.length], pose: (j) => poseDe(j) };
        const flG = NG ? (PJ ? MAQ.GENTE.flota(ctx, (j) => SIT[j][1], NG, opG) : ctx.flota("persona", NG, opG)) : null;

        const est = { id: p.id, M, E, W, EA, alto, dirW, yawDe, base0, vivos, llamas, humo, NBL, posN, aN, gN, matN, matP, gP, aP, NLT, luces, mats, noche,
          SIT, flG, enS, LS, TG, fu, fv, hf, viento0: clamp(+p.viento || 0, 0, 1), niebla0: clamp(+p.niebla || 0, 0, 1), hz };
        MAQ.CAMPAMENTOVOLCAN.piezas[p.id] = { alto, W, E, sendero: (s) => { const q = enS(s); return W(q[0], q[1]); }, largo_sendero: LS,
          viento: (t) => est.vf !== undefined ? est.vf : est.viento0, niebla: (t) => est.nf !== undefined ? est.nf : est.niebla0 };
        return est;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        // ---- la fase manda: viento y niebla
        const fV = typeof ctx.fase === "function" ? clamp(+ctx.fase(s.id, "viento") || 0, 0, 1) : 0;
        const fN = typeof ctx.fase === "function" ? clamp(+ctx.fase(s.id, "niebla") || 0, 0, 1) : 0;
        const vf = fV > 0 ? fV : s.viento0, nf = fN > 0 ? fN : s.niebla0; s.vf = vf; s.nf = nf;
        const { E, M } = s;
        // ---- láminas, solapas y lonas: golpetean con el viento (racha irregular, función de t)
        for (const V of s.vivos) {
          const d = V.d, racha = 0.55 + 0.45 * Math.sin(t * 0.9 + d.ph) * Math.sin(t * 0.37 + 2 * d.ph);
          if (d.tipo === "lamina") {
            const a = vf * racha * (0.25 + 0.2 * Math.abs(Math.sin(t * 7.5 + d.ph))) + 0.02 * vf;
            V.g.rotation.set(0, s.yawDe(d.au, d.av), d.pend + a, "YXZ");
          } else if (d.tipo === "solapa") {
            const a = vf * racha * (0.5 + 0.35 * Math.sin(t * 6.3 + d.ph)) * d.lado;
            V.g.rotation.set(a * 0.6, s.yawDe(d.au, d.av), 0.15 * vf * Math.sin(t * 4.1 + d.ph), "YXZ");
          } else if (d.tipo === "toldo") {
            // a lo ancho (fx) entre los dos palos; hacia afuera (fy) del alero a los palos: se comba al medio y ondea más lejos del alero
            const { NX, NY, pos } = V;
            for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) {
              const fx = i / NX, fy = j / NY, A = d.A0.map((a, q) => a + (d.A1[q] - a) * fx), B = d.B0.map((a, q) => a + (d.B1[q] - a) * fx);
              const comba = 0.16 * Math.sin(Math.PI * fx) * Math.sin(Math.PI * Math.min(1, fy * 1.15)) * (1 - 0.4 * vf * racha);
              const ond = (0.02 + 0.2 * vf * racha) * Math.sin(Math.PI * fx) * fy * Math.sin(4.5 * fx + 3 * fy - t * (4.5 + 3 * vf) + d.ph);
              const P = E(A[0] + (B[0] - A[0]) * fy, A[1] + (B[1] - A[1]) * fy, A[2] + (B[2] - A[2]) * fy - comba + ond);
              pos.set(P, (i * (NY + 1) + j) * 3);
            }
            V.geo.attributes.position.needsUpdate = true; V.geo.computeBoundingSphere();
          } else {
            const { NX, NY, pos } = V;
            for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) {
              const fx = i / NX, fy = j / NY, u = d.P0[0] + (d.P1[0] - d.P0[0]) * fx, v = d.P0[1] + (d.P1[1] - d.P0[1]) * fx, h0 = d.P0[2] + (d.P1[2] - d.P0[2]) * fx;
              const ond = (0.04 + 0.32 * vf * racha) * fy * fy * Math.sin(5.5 * fx - t * (4 + 3 * vf) + d.ph + 1.3 * fy), sopla = 0.5 * vf * racha * fy * fy;
              const P = E(u + d.n[0] * (0.03 + ond + sopla), v + d.n[1] * (0.03 + ond + sopla), h0 - d.caida * fy * (1 - 0.35 * vf * racha * fy));
              pos.set(P, (i * (NY + 1) + j) * 3);
            }
            V.geo.attributes.position.needsUpdate = true; V.geo.computeBoundingSphere();
          }
        }
        // ---- la fogata encendida: llamas que tiemblan, humo que sube y se inclina con el viento
        s.llamas.forEach((m, i) => {
          const fl = 0.75 + 0.25 * Math.sin(t * (7 + i * 2.3) + i) * Math.sin(t * (3.1 + i) + 2 * i), a = TAU * i / 3, P = E(s.fu + 0.15 * Math.cos(a), s.fv + 0.15 * Math.sin(a), s.hf + 0.1);
          m.position.set(P[0], P[1], P[2]); m.rotation.set(0.25 * s.vf * Math.sin(t * 3 + i), t * 0.8 + i, 0); m.scale.setScalar(M * (0.75 + 0.2 * i) * fl);
        });
        if (s.humo) {
          s.humo.limpiar();
          const [x, y] = s.W(s.fu, s.fv);
          for (let k = 0; k < 4; k++) { const T = 6, tr = fr(t / T + k / 4) * T; s.humo.rafaga(tr, { x, y, lev: s.hf + 0.6, radio_m: 0.3 + 1.2 * s.vf, alto_m: 6 - 3 * s.vf, dur: T, cuantas: 14, semilla: k, k: 0.8 }); }
          s.humo.listo();
        }
        // ---- la niebla: el mar de nubes abajo deriva; el banco cruza el campamento a lo ancho (v), más rápido con viento
        const vel = 1.2 + 4 * vf;
        for (let i = 0; i < s.NBL.length; i++) {
          const n = s.NBL[i]; let u, v, h, a;
          if (n.mar) { u = n.u0 + 6 * Math.sin(t * 0.03 + n.ph * 9); v = n.v0 + vel * 0.6 * t; h = n.h + 4 * Math.sin(t * 0.05 + n.ph * 7); a = (0.25 + 0.55 * Math.max(nf, 0.25)) * (0.7 + 0.3 * Math.sin(t * 0.1 + n.ph * 11)); }
          else { const span = 260, q = fr(n.v0 + vel * t / span), vv = -span / 2 + span * q; u = n.u0; v = vv; h = s.alto(u, v) + n.dh;
            const borde = Math.min(1, q * 6, (1 - q) * 6); a = nf * 0.22 * borde * (0.6 + 0.4 * Math.sin(t * 0.3 + n.ph * 13)); }
          s.posN.set(E(u, v, h), i * 3); s.aN[i * 2] = a; s.aN[i * 2 + 1] = n.tam;
        }
        s.gN.attributes.position.needsUpdate = true; s.gN.attributes.aK.needsUpdate = true;
        const px = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.matN.uniforms.uPx.value = px; s.matP.uniforms.uPx.value = px;
        // ---- la luz de la fogata tiembla de noche
        if (s.noche) { for (let j = 0; j < s.NLT; j++) if (s.aP[j * 2 + 1] > 3) s.aP[j * 2] = 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3 + 1); s.gP.attributes.aK.needsUpdate = true; }
        // ---- la gente: los quietos en su pose; los del sendero suben o bajan de ida y vuelta (con una pausa al dar la vuelta)
        if (s.flG) {
          s.SIT.forEach((g, j) => {
            let u, v, du, dv, vel = 0;
            if (g[0] === "quieto") { u = g[2]; v = g[3]; du = g[4]; dv = g[5]; }
            else {
              const s0 = Math.max(0, g[2]), s1 = Math.min(s.LS, g[3]), L = Math.max(1, s1 - s0), sp = 0.55, Tc = 2 * L / sp + 6, q = fr(t / Tc + 0.13 * j);
              const ida = (g[0] === "sube"), tq = q * Tc; let f, dir;
              if (tq < L / sp) { f = tq * sp / L; dir = 1; vel = sp; } else if (tq < L / sp + 3) { f = 1; dir = -1; } else if (tq < 2 * L / sp + 3) { f = 1 - (tq - L / sp - 3) * sp / L; dir = -1; vel = sp; } else { f = 0; dir = 1; }
              const sv = ida ? s0 + L * f : s1 - L * f, sgn = ida ? dir : -dir, q2 = s.enS(sv);
              u = q2[0] + 0.35 * (j % 2 ? 1 : -1) * (-q2[3]) / (Math.hypot(q2[2], q2[3]) || 1); v = q2[1] + 0.35 * (j % 2 ? 1 : -1) * q2[2] / (Math.hypot(q2[2], q2[3]) || 1);
              du = q2[2] * sgn; dv = q2[3] * sgn;
            }
            const [x, y] = s.W(u, v), [dx, dy] = s.dirW(du, dv), n = Math.hypot(dx, dy) || 1;
            // sentado en un tronco o en el banco (≈ 0.45 m): con la gente agrandada, la cadera baja hasta el asiento
            const baja = g[0] === "quieto" && (g[6] === "sentado" || g[6] === "sentado_banco") ? 0.47 * (s.TG - 1) : 0;
            s.flG.poner(j, x, y, dx / n, dy / n, 1, 0, vel, { z: s.base0 + (s.alto(u, v) - baja) * M });
          });
          s.flG.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
