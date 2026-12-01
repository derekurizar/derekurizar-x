// Pieza «lineatransmision» (ficha: lineatransmision.json; reglas: scripts/maqueta_tipos/lineatransmision.py): un escenario
// GENÉRICO de cerros con bosque (esquema, no a escala, sin trazo real). Plano (u, v) en METROS × `tamano`: u a lo largo de
// la línea (hacia `rumbo`), v a su izquierda; la subestación de salida en `lugar` (u = 0).
// - LA SALIDA: subestación genérica en su terraza (grava, cerca, pórtico de línea, barras tubulares, interruptores,
//   seccionadores, un transformador con radiadores y bujes, lámparas). Con `patio` (por defecto 1), lleno: pararrayos,
//   transformadores de corriente y de potencial, tres bahías de transformador, pórticos de celosía con hilos de guarda,
//   gabinetes, canaletas y la caseta de control. Sin rótulos, sin patio de otra tensión.
// - LA LÍNEA: UN circuito en torres de celosía grises (patas que se alargan con la pendiente, ventana, cruceta, tres cadenas
//   de aisladores, tres fases con su flecha y un cable de guarda), cada torre en la cresta de un cerro; el perfil baja a un
//   valle a medio vano. Una torre más detrás del último cerro: la línea sigue.
// - EL NODO a media distancia: patio con barras y un pórtico por cada línea; llegan las líneas de `llegadas` plantas
//   genéricas sin nombre (hidro, térmica o solar), cada una con su central a lo lejos.
// - CON VIDA (seek puro: todo de t): humo de la térmica, agua del desfogue, pulsos de luz por los conductores (`pulsos` o
//   ctx.fase(id, "pulsos"); licencia gráfica) y, al atardecer y de noche, las lámparas de los patios.
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números. La misma cuenta del relieve vive en lineatransmision.py.
(function (MAQ) {
  const LL = 1500, U0 = -320, U1 = 1820, VV = 560, FADE = 200, HS = 30, TAU = 2 * Math.PI;
  const PLANTA_UV = [[-250, 395], [130, -405], [420, 380], [-120, -420]], LETRAS = "abcd";
  const DEF_PLANTAS = ["hidro", "termica", "solar", "hidro"];
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fr = (i, k, s) => { const x = Math.sin(i * 127.1 + k * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const estaciones = (n, s) => {
    const S = LL / (n + 1), kn = Math.ceil((n + 1) / 2), out = [];
    for (let k = 1; k <= n + 1; k++) {
      if (k === kn) out.push([k * S, 60 + 20 * fr(k, 2, s), true]);
      else { let z = 70 + 120 * fr(k, 3, s); if (k === n + 1) z = Math.max(z, 170); out.push([k * S, z, false]); }
    }
    out.push([(n + 2) * S, 110 + 30 * fr(n + 2, 3, s), null]);
    return { est: out, S, kn };
  };
  const nudos = (n, s) => {
    const { est, S } = estaciones(n, s), pts = [[0, HS]];
    let prev = HS;
    est.forEach(([u, z], k) => { pts.push([u - S / 2, Math.max(4, Math.min(prev, z) - (30 + 45 * fr(k + 1, 4, s)))]); pts.push([u, z]); prev = z; });
    return pts;
  };
  const perfil = (u, P) => {
    if (u <= 0) return HS + 90 * liso(70, 260, -u);
    if (u >= P[P.length - 1][0]) return P[P.length - 1][1];
    for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1];
      if (a[0] <= u && u <= b[0]) { const q = (u - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * (0.5 - 0.5 * Math.cos(Math.PI * q)); } }
    return P[P.length - 1][1];
  };
  const cerros = (u, v, ph) => Math.max(2, 80 + 55 * Math.sin(u / 190 + ph) * Math.cos(v / 160 + 2 * ph) + 35 * Math.sin(u / 87 - v / 121 + 3 * ph)
    + 18 * Math.sin(u / 43 + v / 59 + ph) + 60 * liso(150, 520, Math.abs(v)));
  const apaga = (u, v) => liso(U0, U0 + FADE, u) * (1 - liso(U1 - FADE, U1, u)) * (1 - liso(VV - FADE, VV, Math.abs(v)));
  const plantas = (n, lle, s, tipos, ph) => {
    const { est, S, kn } = estaciones(n, s), un = kn * S, out = [];
    for (let i = 0; i < lle; i++) { const [du, dv] = PLANTA_UV[i], cu = un + du, cv = dv;
      out.push([LETRAS[i], tipos[i % tipos.length], cu, cv, Math.min(140, Math.max(18, cerros(cu, cv, ph) * apaga(cu, cv)))]); }
    return out;
  };
  const terrazas = (n, lle, s, tipos, ph) => {
    const { est, kn } = estaciones(n, s), T = [[0, 0, 62, 48, HS], [est[kn - 1][0], 0, 50, 62, est[kn - 1][1]]];
    for (const [, , cu, cv, zc] of plantas(n, lle, s, tipos, ph)) T.push([cu, cv, 60, 60, zc]);
    return T;
  };
  const alto = (u, v, ph, P, T) => {
    const w = Math.exp(-((v / 130) ** 2));
    const lp = perfil(u + 0.25 * v * Math.sin(u / 210 + ph), P) + 3 * Math.sin(u / 37 + v / 29 + ph) * (1 - w);
    let h = (w * lp + (1 - w) * cerros(u, v, ph)) * apaga(u, v);
    for (const [cu, cv, hu, hv, z] of T) {
      const dx = Math.max(0, Math.abs(u - cu) - hu), dy = Math.max(0, Math.abs(v - cv) - hv), k = 1 - liso(0, 70, Math.hypot(dx, dy));
      if (k > 0) h = h * (1 - k) + z * k;
    }
    return Math.max(0, h);
  };
  MAQ.LINEATRANSMISION = MAQ.LINEATRANSMISION || { piezas: {} };
  Object.assign(MAQ.LINEATRANSMISION, { alto, estaciones, nudos, plantas, terrazas, LL, U0, U1, VV });
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.lineatransmision = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, tarde = ES.hora === "atardecer";
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.3);
      const cMonte = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 0.95 : 0.74);
      const cTierra = C("tierra_media", "secundario").lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.9);
      const cRoca = C("tierra_media", "secundario").lerp(tonos.muro, 0.4).multiplyScalar(0.82);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.2).lerp(tonos.asfalto, 0.18).multiplyScalar(oscuro ? 1.1 : 0.66);
      const cHoja = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.2 : 0.8);
      const cTronco = tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 1.0 : 0.9);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.1 : 0.98);
      const cConcO = cConc.clone().multiplyScalar(0.78);
      const cTorre = tonos.muro.clone().lerp(tonos.pavimento, 0.5).multiplyScalar(oscuro ? 1.0 : 0.74);
      const cAcero = tonos.muro.clone().lerp(tonos.linea, 0.25).multiplyScalar(oscuro ? 1.0 : 0.82);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cOsc = tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(oscuro ? 1.0 : 0.55);
      const cAisl = tonos.medio.clone().lerp(tonos.mal, 0.35).multiplyScalar(0.75);
      const cTrafo = tonos.medio.clone().lerp(tonos.muro, 0.6).lerp(tonos.bien, 0.1).multiplyScalar(0.72);
      const cNave = tonos.muro.clone().lerp(tonos.secundario, 0.1);
      const cTecho = tonos.muro.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 0.95 : 0.84);
      const cPanel = tonos.agua.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.7);
      const cAgua = tonos.agua.clone();
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.3);
      const cLuz = C("luces", "acento"), cHumo = tonos.muro.clone().lerp(C("costa", "secundario"), 0.25);
      const cEspuma = tonos.muro.clone().lerp(tonos.agua, 0.3);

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
      const tubo = (acc, A, B, r, seg, col, tapa, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const rb = r2 === undefined ? r : r2;
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
          if (tapa) cara(acc, [S(B, o(t0, rb)), S(B, o(t1, rb)), B, B], tapa, a);
        }
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), sm = p.semilla;
        const N = clamp(p.torres | 0, 4, 14), LLE = clamp(p.llegadas | 0, 0, 4), BOS = clamp(p.bosque, 0, 1);
        const tipos = (p.plantas && p.plantas.length ? p.plantas : DEF_PLANTAS).filter((x) => x === "hidro" || x === "termica" || x === "solar");
        const TIP = tipos.length ? tipos : DEF_PLANTAS;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const hz = (i, k) => fr(i + np * 7919, k + 17, sm);
        const P = nudos(N, sm), T = terrazas(N, LLE, sm, TIP, ph), PL = plantas(N, LLE, sm, TIP, ph);
        const { est, S, kn } = estaciones(N, sm), UN = est[kn - 1][0], ZN = est[kn - 1][1];
        const y0 = ctx.suelo(p.x, p.y) - 0.3 * M;
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + z * M, -y]; };
        const h = (u, v) => alto(u, v, ph, P, T);
        // un marco local: ancla (au, av), ángulo a (en el plano de la pieza), cota z0 → F(x, y, z) en three
        const marco = (au, av, a, z0) => { const c = Math.cos(a), s = Math.sin(a); return (x, y, z) => E(au + x * c - y * s, av + x * s + y * c, z0 + z); };
        const aUV = (au, av, a) => { const c = Math.cos(a), s = Math.sin(a); return (x, y) => [au + x * c - y * s, av + x * s + y * c]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 1023) * 1031 + (b & 1023), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const suelo = malla.nueva(), patios = malla.nueva(), solido = malla.nueva(), finos = malla.nueva(), veg = malla.nueva(), focos = malla.nueva(), agua = malla.nueva();
        const barra = (acc, F, A, B, rr, seg, col, tapa, r2) => tubo(acc, F(A[0], A[1], A[2]), F(B[0], B[1], B[2]), rr * M, seg, col, tapa, r2 === undefined ? undefined : r2 * M);
        const quad = (acc, F, Q, col, ref) => cara(acc, Q.map((q) => F(q[0], q[1], q[2])), col, ref || null);
        const caja = (acc, F, x0, x1, y0_, y1, z0, z1, col, op = {}) => {
          const Cc = F((x0 + x1) / 2, (y0_ + y1) / 2, (z0 + z1) / 2);
          const Fs = [[[x0, y0_, z1], [x1, y0_, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0_, z0], [x1, y0_, z0], [x1, y0_, z1], [x0, y0_, z1]],
            [[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]], [[x0, y1, z0], [x0, y0_, z0], [x0, y0_, z1], [x0, y1, z1]],
            [[x1, y0_, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0_, z1]]];
          Fs.forEach((q, k) => { const V = q.map((a) => F(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - Cc[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m); });
        };
        const lerp3 = (A, B, q) => [A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q, A[2] + (B[2] - A[2]) * q];
        // una cadena de aisladores (local de F): varilla y discos
        const cadena = (acc, F, A, B, n) => {
          barra(acc, F, A, B, 0.05, 4, cMetal);
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, e = d.map((x) => x / l * 0.07);
          for (let i = 0; i < n; i++) { const c = lerp3(A, B, (i + 0.6) / (n + 0.4)); barra(acc, F, [c[0] - e[0], c[1] - e[1], c[2] - e[2]], [c[0] + e[0], c[1] + e[1], c[2] + e[2]], 0.3, 8, cAisl, cAisl); }
        };
        // un aislador de poste con sus faldas (vertical, local de F)
        const poste = (acc, F, x, y, z0, z1, n) => {
          barra(acc, F, [x, y, z0], [x, y, z1], 0.13, 8, cAisl);
          for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * (i + 0.5) / n; barra(acc, F, [x, y, z - 0.05], [x, y, z + 0.05], 0.26, 8, cAisl, cAisl); }
          barra(acc, F, [x, y, z1], [x, y, z1 + 0.2], 0.18, 8, cMetal, cMetal);
        };
        const LUCES = [], puentes = [], evitar = [];          // lámparas · conductores cortos del patio · [u, v, R] sin árboles
        const corredores = [];                                // [u0, v0, u1, v1]: el despeje bajo cada línea
        const ptsW = (F, A) => F(A[0], A[1], A[2]);
        const puente = (F, A, B, sag) => {                    // un conductor corto entre dos puntos (local), con un poco de flecha
          const n = 6; let prev = ptsW(F, A);
          for (let i = 1; i <= n; i++) { const q = i / n, c = lerp3(A, B, q); c[2] -= (sag || 0.6) * 4 * q * (1 - q); const w = ptsW(F, c); puentes.push(...prev, ...w); prev = w; }
        };
        const lampara = (F, x, y) => {
          barra(finos, F, [x, y, 0], [x, y, 10], 0.12, 6, cMetal);
          barra(finos, F, [x, y, 9.8], [x + 0.9, y, 10.1], 0.06, 4, cMetal);
          caja(solido, F, x + 0.5, x + 1.4, y - 0.3, y + 0.3, 9.7, 10.15, cOsc);
          LUCES.push(F(x + 0.95, y, 9.55));
        };
        const cerca = (F, x0, y0_, x1, y1) => {
          const L = Math.hypot(x1 - x0, y1 - y0_), n = Math.max(1, Math.round(L / 3.5));
          for (let k = 0; k <= n; k++) { const q = k / n; barra(finos, F, [x0 + (x1 - x0) * q, y0_ + (y1 - y0_) * q, 0], [x0 + (x1 - x0) * q, y0_ + (y1 - y0_) * q, 2.6], 0.06, 3, cMetal); }
          for (const z of [0.3, 1.4, 2.5]) barra(finos, F, [x0, y0_, z], [x1, y1, z], 0.04, 3, cMetal);
        };
        // la losa de un patio (grava con su tono por losas), con su bordillo
        const losa = (F, x0, x1, y0_, y1, col) => {
          const cel = 6, nu = Math.max(1, Math.round((x1 - x0) / cel)), nv = Math.max(1, Math.round((y1 - y0_) / cel)), l = sombra(0, 1, 0);
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const a = x0 + (x1 - x0) * i / nu, b = x0 + (x1 - x0) * (i + 1) / nu, e = y0_ + (y1 - y0_) * j / nv, f = y0_ + (y1 - y0_) * (j + 1) / nv;
            const cc = col.clone().multiplyScalar(0.9 + 0.14 * hz(i * 97 + j + Math.round(x0 * 13), 5)), q = patios.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const Pp = F(uu, vv, 0.12); patios.pos.push(Pp[0], Pp[1], Pp[2]); patios.col.push(cc.r * l, cc.g * l, cc.b * l); }
            patios.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
          caja(solido, F, x0 - 0.4, x1 + 0.4, y0_ - 0.4, y0_, -0.3, 0.3, cConcO); caja(solido, F, x0 - 0.4, x1 + 0.4, y1, y1 + 0.4, -0.3, 0.3, cConcO);
          caja(solido, F, x0 - 0.4, x0, y0_, y1, -0.3, 0.3, cConcO); caja(solido, F, x1, x1 + 0.4, y0_, y1, -0.3, 0.3, cConcO);
        };
        // ================= un pórtico de línea: dos columnas de celosía, viga, mástil del guarda y tres cadenas de retención.
        // (ox, oy) su centro, (dx, dy) hacia afuera (por donde sale la línea). → {fases: [3 puntos local], guarda}
        const portico = (F, ox, oy, dx, dy, alto_) => {
          const H = alto_ || 15, px = -dy, py = dx, out = { fases: [], guarda: null };
          for (const s of [-12, 12]) {
            const cx = ox + px * s, cy = oy + py * s;
            caja(solido, F, cx - 0.9, cx + 0.9, cy - 0.9, cy + 0.9, -0.2, 0.4, cConcO);
            const Q = [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]];
            for (const [a, b] of Q) barra(finos, F, [cx + a, cy + b, 0.4], [cx + a * 0.6, cy + b * 0.6, H], 0.09, 4, cAcero);
            for (let z = 0.4, k = 0; z < H - 0.5; z += 1.6, k++) { const w0 = 0.6 - 0.24 * z / H, w1 = 0.6 - 0.24 * (z + 1.6) / H;
              const sg = k % 2 ? 1 : -1; barra(finos, F, [cx - w0, cy + sg * w0 * 0, z], [cx + w1, cy, z + 1.6], 0.05, 3, cAcero);
              barra(finos, F, [cx, cy - w0, z], [cx, cy + w1, z + 1.6], 0.05, 3, cAcero); }
          }
          // la viga (dos cordones y su zigzag) y el mástil
          const A = [ox - px * 12, oy - py * 12], B = [ox + px * 12, oy + py * 12];
          for (const z of [H - 1.0, H]) for (const o of [-0.4, 0.4]) barra(finos, F, [A[0] + dx * o, A[1] + dy * o, z], [B[0] + dx * o, B[1] + dy * o, z], 0.07, 4, cAcero);
          for (let k = 0; k < 12; k++) { const q0 = k / 12, q1 = (k + 1) / 12, z0 = k % 2 ? H : H - 1.0, z1 = k % 2 ? H - 1.0 : H;
            barra(finos, F, [A[0] + (B[0] - A[0]) * q0, A[1] + (B[1] - A[1]) * q0, z0], [A[0] + (B[0] - A[0]) * q1, A[1] + (B[1] - A[1]) * q1, z1], 0.045, 3, cAcero); }
          barra(finos, F, [ox, oy, H], [ox, oy, H + 3], 0.1, 4, cAcero);
          out.guarda = [ox, oy, H + 3];
          for (const s of [-7, 0, 7]) {
            const a = [ox + px * s, oy + py * s, H - 1.0], b = [a[0] + dx * 2.8, a[1] + dy * 2.8, H - 1.6];
            cadena(solido, F, a, b, 6); out.fases.push(b);
          }
          return out;
        };
        const interruptor = (F, x, y) => {
          caja(solido, F, x - 0.7, x + 0.7, y - 0.5, y + 0.5, -0.1, 0.4, cConcO);
          barra(finos, F, [x, y, 0.4], [x, y, 2.6], 0.14, 6, cAcero);
          caja(solido, F, x - 0.4, x + 0.4, y - 0.3, y + 0.3, 2.6, 3.5, cMetal);
          poste(solido, F, x, y, 3.5, 6.0, 6);
          return [x, y, 6.2];
        };
        const seccionador = (F, x, y, ax, ay) => {
          const A = [x - ax * 1.2, y - ay * 1.2], B = [x + ax * 1.2, y + ay * 1.2];
          for (const Q of [A, B]) { barra(finos, F, [Q[0], Q[1], 0], [Q[0], Q[1], 2.8], 0.11, 5, cAcero); poste(solido, F, Q[0], Q[1], 2.8, 4.8, 4); }
          barra(finos, F, [A[0], A[1], 2.8], [B[0], B[1], 2.8], 0.08, 4, cAcero);
          barra(finos, F, [A[0], A[1], 5.05], [B[0], B[1], 5.05], 0.05, 4, cMetal);
          return [x, y, 5.1];
        };
        const transformador = (F, x, y) => {
          caja(solido, F, x - 6.5, x + 6.5, y - 5, y + 5, -0.2, 0.25, cConcO);                 // la fosa de aceite
          caja(solido, F, x - 5.6, x + 5.6, y - 4.2, y + 4.2, 0.25, 0.4, cGrava.clone().multiplyScalar(0.8));
          caja(solido, F, x - 4, x + 4, y - 2.3, y + 2.3, 0.4, 5.2, cTrafo, { tope: cTrafo.clone().multiplyScalar(1.1) });
          for (let k = 0; k <= 4; k++) caja(solido, F, x - 4 + 2 * k - 0.08, x - 4 + 2 * k + 0.08, y - 2.42, y + 2.42, 0.6, 5.0, cTrafo.clone().multiplyScalar(0.85));
          for (const s of [-1, 1]) for (let k = 0; k < 9; k++) {                                // los radiadores
            const xx = x - 3.2 + k * 0.8; caja(solido, F, xx - 0.06, xx + 0.06, y + s * 2.4, y + s * 4.0, 1.0, 4.6, cTrafo.clone().multiplyScalar(0.92 - 0.06 * (k % 2)));
          }
          for (const s of [-1, 1]) barra(finos, F, [x - 3.4, y + s * 3.2, 4.7], [x + 3.4, y + s * 3.2, 4.7], 0.12, 5, cTrafo);
          barra(finos, F, [x - 3.4, y - 1.2, 5.2], [x - 3.4, y - 1.2, 6.6], 0.1, 4, cMetal); barra(finos, F, [x - 3.4, y + 1.2, 5.2], [x - 3.4, y + 1.2, 6.6], 0.1, 4, cMetal);
          barra(solido, F, [x - 3.4, y - 2.0, 7.2], [x - 3.4, y + 2.0, 7.2], 0.7, 14, cTrafo, cTrafo);    // el tanque conservador
          const tops = [];
          for (const s of [-1.6, 0, 1.6]) { barra(solido, F, [x + 2.4, y + s, 5.2], [x + 2.4, y + s, 8.6], 0.2, 8, cAisl, cAisl, 0.12);
            for (let k = 0; k < 6; k++) barra(solido, F, [x + 2.4, y + s, 5.6 + k * 0.5], [x + 2.4, y + s, 5.7 + k * 0.5], 0.34 - 0.02 * k, 8, cAisl, cAisl);
            tops.push([x + 2.4, y + s, 8.7]); }
          for (const s of [-1.2, 0, 1.2]) barra(solido, F, [x - 1.6, y + s, 5.2], [x - 1.6, y + s, 6.6], 0.13, 6, cAisl, cAisl, 0.09);
          return tops;
        };
        // las barras tubulares a lo largo de un eje: tres fases sobre aisladores de poste en soportes de acero
        const barras = (F, x0, x1, ys, z, eje) => {           // eje "x": van a lo largo de x en cada y de ys; "y": a lo largo de y en cada x
          const L = x1 - x0, n = Math.max(1, Math.round(L / 12));
          for (const c of ys) {
            for (let k = 0; k <= n; k++) { const s = x0 + L * k / n, [x, y] = eje === "x" ? [s, c] : [c, s];
              caja(solido, F, x - 0.5, x + 0.5, y - 0.5, y + 0.5, -0.1, 0.3, cConcO);
              barra(finos, F, [x, y, 0.3], [x, y, z - 2.4], 0.16, 6, cAcero); poste(solido, F, x, y, z - 2.4, z - 0.2, 4); }
            const A = eje === "x" ? [x0, c, z] : [c, x0, z], B = eje === "x" ? [x1, c, z] : [c, x1, z];
            barra(solido, F, A, B, 0.12, 8, cMetal);
          }
        };

        // ================= el suelo: los cerros (con su color por pendiente, bosque y corredor)
        const dens = (u, v) => BOS * clamp(0.55 + 0.9 * (ruido(u, v, 150, 1) - 0.5) + 0.35 * (ruido(u, v, 45, 2) - 0.5), 0, 1) * Math.sqrt(apaga(u, v));
        const enCorredor = (u, v, w) => {
          for (const [a0, b0, a1, b1] of corredores) { const dx = a1 - a0, dy = b1 - b0, L2 = dx * dx + dy * dy || 1, q = clamp(((u - a0) * dx + (v - b0) * dy) / L2, 0, 1);
            if (Math.hypot(u - a0 - dx * q, v - b0 - dy * q) < w) return true; }
          return false;
        };
        const enTerraza = (u, v, m) => T.some(([cu, cv, hu, hv]) => Math.abs(u - cu) < hu + m && Math.abs(v - cv) < hv + m);

        // ================= las líneas: soportes (pórtico o torre), sus fases y el guarda; la torre se arma aquí
        const HB = 22, HW = 30;
        // una torre de celosía en (u, v) con la línea hacia a; ext: lo que se alarga el cuerpo. → {fases, guarda} en el mundo
        const torre = (u, v, a, ext) => {
          const h0 = h(u, v), F = marco(u, v, a, h0), U = aUV(u, v, a), bw = 4.2, tw = 1.5, top = HB + ext;
          const P4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
          const zl = P4.map(([sx, sy]) => { const [lu, lv] = U(sx * bw, sy * bw); return h(lu, lv) - h0; });
          const z0 = Math.max(...zl) + 1.2;
          const pata = (sx, sy, z) => { const f = clamp(z / top, 0, 1), w = bw + (tw - bw) * f; return [sx * w, sy * w, z]; };
          P4.forEach(([sx, sy], i) => {
            caja(solido, F, sx * bw - 0.7, sx * bw + 0.7, sy * bw - 0.7, sy * bw + 0.7, zl[i] - 0.4, zl[i] + 0.6, cConcO);
            barra(solido, F, [sx * bw, sy * bw, zl[i] + 0.4], pata(sx, sy, z0), 0.2, 4, cTorre);
            barra(solido, F, pata(sx, sy, z0), pata(sx, sy, top), 0.17, 4, cTorre);
          });
          const NV = [z0]; for (let k = 1; k <= 5; k++) NV.push(z0 + (top - z0) * (1 - Math.pow(1 - k / 5, 1.25)));
          for (let k = 0; k + 1 < NV.length; k++) for (let s = 0; s < 4; s++) {
            const [ax, ay] = P4[s], [bx, by] = P4[(s + 1) % 4];
            barra(finos, F, pata(ax, ay, NV[k]), pata(bx, by, NV[k + 1]), 0.07, 3, cTorre);
            barra(finos, F, pata(bx, by, NV[k]), pata(ax, ay, NV[k + 1]), 0.07, 3, cTorre);
            barra(finos, F, pata(ax, ay, NV[k]), pata(bx, by, NV[k]), 0.06, 3, cTorre);
          }
          // la ventana: dos brazos a cada lado (a lo ancho de la línea) hasta la viga
          const zw = HW + ext;
          for (const s of [-1, 1]) for (const xx of [-1, 1]) {
            barra(finos, F, [xx * tw, s * tw, top], [xx * 0.7, s * 5.2, zw], 0.13, 4, cTorre);
            barra(finos, F, [xx * tw, -s * tw, top], [xx * 0.7, s * 2.6, zw - 3.2], 0.06, 3, cTorre);
          }
          for (const s of [-1, 1]) barra(finos, F, [-0.7, s * 5.2, zw], [0.7, s * 5.2, zw], 0.06, 3, cTorre);
          barra(finos, F, [-tw, -tw, top], [-tw, tw, top], 0.07, 3, cTorre); barra(finos, F, [tw, -tw, top], [tw, tw, top], 0.07, 3, cTorre);
          // la viga: cuatro cordones de punta a punta y su zigzag
          for (const xx of [-0.7, 0.7]) for (const z of [zw, zw + 1.4]) barra(finos, F, [xx, -10.2, z], [xx, 10.2, z], 0.08, 4, cTorre);
          for (let k = 0; k < 12; k++) { const y0_ = -10.2 + 20.4 * k / 12, y1 = -10.2 + 20.4 * (k + 1) / 12;
            for (const xx of [-0.7, 0.7]) barra(finos, F, [xx, y0_, k % 2 ? zw : zw + 1.4], [xx, y1, k % 2 ? zw + 1.4 : zw], 0.05, 3, cTorre);
            barra(finos, F, [-0.7, y0_, zw], [0.7, y1, zw], 0.04, 3, cTorre); }
          // el pico del guarda
          for (const [xx, yy] of P4) barra(finos, F, [xx * 0.7, yy * 1.4, zw + 1.4], [0, 0, zw + 5.2], 0.08, 3, cTorre);
          caja(solido, F, -0.15, 0.15, -0.15, 0.15, zw + 5.0, zw + 5.5, cTorre);
          // las cadenas de suspensión y dónde cuelga cada fase
          const fases = [];
          for (const y of [-8.6, 0, 8.6]) { cadena(solido, F, [0, y, zw], [0, y, zw - 3.4], 7); fases.push(F(0, y, zw - 3.5)); }
          evitar.push([u, v, 12]);
          return { fases, guarda: F(0, 0, zw + 5.4) };
        };
        // una línea: lista de soportes {u, v, a, tipo: "torre" | "fijo", ext, fases?, guarda?}; arma las torres que falten,
        // revisa el despeje sobre el cerro (alarga el cuerpo si un vano raspa) y devuelve las fases en el mundo
        const cuerdas = [], guardas = [], caminosPulso = [];
        const zFase = (sp, j) => sp.tipo === "torre" ? h(sp.u, sp.v) + HW + sp.ext - 3.5 : sp.zf[j];
        const linea = (sops) => {
          for (let it = 0; it < 3; it++) for (let i = 0; i + 1 < sops.length; i++) {
            const A = sops[i], B = sops[i + 1], span = Math.hypot(B.u - A.u, B.v - A.v), f = 0.03 * span + 1;
            let falta = 0;
            for (let q = 0.08; q < 0.95; q += 0.07) { const z = zFase(A, 1) + (zFase(B, 1) - zFase(A, 1)) * q - 4 * f * q * (1 - q);
              falta = Math.max(falta, h(A.u + (B.u - A.u) * q, A.v + (B.v - A.v) * q) + 11 - z); }
            if (falta > 0.2) for (const X of [A, B]) if (X.tipo === "torre") X.ext = Math.min(24, X.ext + falta * 1.1);
          }
          const W = sops.map((sp) => sp.tipo === "torre" ? torre(sp.u, sp.v, sp.a, sp.ext) : { fases: sp.fases, guarda: sp.guarda });
          for (let i = 0; i + 1 < sops.length; i++) corredores.push([sops[i].u, sops[i].v, sops[i + 1].u, sops[i + 1].v]);
          const tramo = (A, B, sag, acc) => { const NS = 14; for (let j = 0; j < NS; j++) {
            const q0 = j / NS, q1 = (j + 1) / NS, a = lerp3(A, B, q0), b = lerp3(B, A, 1 - q1); a[1] -= sag * 4 * q0 * (1 - q0); b[1] -= sag * 4 * q1 * (1 - q1); acc.push(...a, ...b); } };
          for (let fz = 0; fz < 3; fz++) { const cam = [];
            for (let i = 0; i + 1 < sops.length; i++) {
              const A = W[i].fases[fz], B = W[i + 1].fases[fz], span = Math.hypot(sops[i + 1].u - sops[i].u, sops[i + 1].v - sops[i].v), sag = (0.03 * span + 1) * M;
              const seg = []; tramo(A, B, sag, seg); cuerdas.push(...seg);
              for (let j = 0; j < seg.length; j += 6) cam.push([seg[j], seg[j + 1], seg[j + 2]]);
              if (i + 2 === sops.length) cam.push(B);
            }
            caminosPulso.push(cam);
          }
          for (let i = 0; i + 1 < sops.length; i++) { const span = Math.hypot(sops[i + 1].u - sops[i].u, sops[i + 1].v - sops[i].v); tramo(W[i].guarda, W[i + 1].guarda, (0.025 * span + 0.6) * M, guardas); }
          return W;
        };

        // ================= la subestación de salida (en u = 0, mirando hacia la línea)
        const FS = marco(0, 0, 0, HS), out = { id: p.id, M, noche };
        losa(FS, -58, 50, -42, 42, cGrava);
        cerca(FS, -60, -44, 52, -44); cerca(FS, 52, -44, 52, 44); cerca(FS, 52, 44, -60, 44); cerca(FS, -60, 44, -60, 8); cerca(FS, -60, -8, -60, -44);
        for (const y of [-18, 18]) caja(patios, FS, -50, 40, y - 0.6, y + 0.6, 0.1, 0.22, cConcO);           // las canaletas de cables
        const pS = portico(FS, 44, 0, 1, 0, 15);
        const bS = [5, 8, 11];
        barras(FS, -36, 36, bS, 9.5, "y");
        // `patio` (0–1): cuánto equipo lleva el patio. 0 = el patio de siempre (una bahía de línea, una de transformador y
        // dos de reserva vacías); 1 = lleno: pararrayos y transformadores de corriente en la bahía de línea, dos bahías de
        // transformador más, transformadores de potencial en las barras, pórticos de celosía con sus hilos de guarda,
        // gabinetes, canaletas y la caseta de control. Genérico: ningún equipo afirma el real de ninguna subestación.
        const PA = clamp(p.patio === undefined || p.patio === null ? 1 : +p.patio, 0, 1);
        const kT = 1 + 0.3 * PA;                                                   // el transformador, a su tamaño de patio lleno
        const trafoK = (F, cx, cy) => {                                              // un transformador escalado alrededor de su centro
          const Fk = (x, y, z) => F(cx + (x - cx) * kT, cy + (y - cy) * kT, z * kT);
          return transformador(Fk, cx, cy).map((q) => [cx + (q[0] - cx) * kT, cy + (q[1] - cy) * kT, q[2] * kT]);
        };
        const pararrayos = (F, x, y) => {                                            // base, poste y la columna de discos con su anillo
          caja(solido, F, x - 0.5, x + 0.5, y - 0.5, y + 0.5, -0.1, 0.35, cConcO);
          barra(finos, F, [x, y, 0.35], [x, y, 3.0], 0.13, 6, cAcero);
          caja(solido, F, x - 0.35, x + 0.35, y - 0.35, y + 0.35, 3.0, 3.25, cMetal);
          for (let k = 0; k < 9; k++) barra(solido, F, [x, y, 3.3 + k * 0.42], [x, y, 3.42 + k * 0.42], 0.3 - 0.01 * k, 10, cAisl, cAisl);
          barra(solido, F, [x, y, 3.25], [x, y, 7.1], 0.14, 8, cAisl.clone().multiplyScalar(0.9));
          barra(finos, F, [x - 0.6, y, 6.9], [x + 0.6, y, 6.9], 0.05, 4, cMetal); barra(finos, F, [x, y - 0.6, 6.9], [x, y + 0.6, 6.9], 0.05, 4, cMetal);
          return [x, y, 7.2];
        };
        const corriente = (F, x, y) => {                                             // transformador de corriente: tanque arriba, aislador
          caja(solido, F, x - 0.5, x + 0.5, y - 0.5, y + 0.5, -0.1, 0.35, cConcO);
          barra(finos, F, [x, y, 0.35], [x, y, 2.4], 0.13, 6, cAcero);
          caja(solido, F, x - 0.45, x + 0.45, y - 0.45, y + 0.45, 2.4, 3.0, cMetal);
          poste(solido, F, x, y, 3.0, 5.4, 6);
          barra(solido, F, [x, y, 5.5], [x, y, 6.5], 0.45, 12, cMetal.clone().multiplyScalar(0.9), cMetal);
          return [x, y, 6.6];
        };
        const potencial = (F, x, y) => {                                             // transformador de potencial: tanque abajo, aislador
          caja(solido, F, x - 0.5, x + 0.5, y - 0.5, y + 0.5, -0.1, 0.35, cConcO);
          barra(finos, F, [x, y, 0.35], [x, y, 2.2], 0.13, 6, cAcero);
          barra(solido, F, [x, y, 2.2], [x, y, 3.3], 0.42, 12, cMetal, cMetal);
          poste(solido, F, x, y, 3.3, 6.0, 7);
          return [x, y, 6.1];
        };
        const gabinete = (F, x, y, ancho) => {                                       // un gabinete de control sobre su base
          caja(solido, F, x - ancho / 2 - 0.2, x + ancho / 2 + 0.2, y - 0.6, y + 0.6, -0.1, 0.3, cConcO);
          caja(solido, F, x - ancho / 2, x + ancho / 2, y - 0.4, y + 0.4, 0.3, 2.2, cNave.clone().multiplyScalar(0.92), { tope: cTecho });
          caja(solido, F, x - ancho / 2 - 0.08, x + ancho / 2 + 0.08, y - 0.5, y + 0.5, 2.2, 2.35, cTecho);
        };
        // una columna de celosía (cuatro cordones que se estrechan y su zigzag) y una viga de celosía entre dos columnas
        const columna = (F, cx, cy, H, w) => {
          caja(solido, F, cx - w - 0.4, cx + w + 0.4, cy - w - 0.4, cy + w + 0.4, -0.2, 0.4, cConcO);
          for (const [a, b] of [[-w, -w], [w, -w], [w, w], [-w, w]]) barra(finos, F, [cx + a, cy + b, 0.4], [cx + a * 0.55, cy + b * 0.55, H], 0.1, 4, cAcero);
          for (let z = 0.4, k = 0; z < H - 0.6; z += 1.5, k++) {
            const w0 = w * (1 - 0.45 * z / H), w1 = w * (1 - 0.45 * (z + 1.5) / H), sg = k % 2 ? 1 : -1;
            barra(finos, F, [cx - w0 * sg, cy - w0, z], [cx + w1 * sg, cy - w1, z + 1.5], 0.05, 3, cAcero);
            barra(finos, F, [cx - w0 * sg, cy + w0, z], [cx + w1 * sg, cy + w1, z + 1.5], 0.05, 3, cAcero);
            barra(finos, F, [cx - w0, cy - w0 * sg, z], [cx - w1, cy + w1 * sg, z + 1.5], 0.05, 3, cAcero);
            barra(finos, F, [cx + w0, cy - w0 * sg, z], [cx + w1, cy + w1 * sg, z + 1.5], 0.05, 3, cAcero);
          }
        };
        const viga = (F, x, y0v, y1v, H) => {
          for (const z of [H - 1.1, H]) for (const o of [-0.45, 0.45]) barra(finos, F, [x + o, y0v, z], [x + o, y1v, z], 0.08, 4, cAcero);
          const n = Math.max(2, Math.round(Math.abs(y1v - y0v) / 1.6));
          for (let k = 0; k < n; k++) { const a = y0v + (y1v - y0v) * k / n, b = y0v + (y1v - y0v) * (k + 1) / n, z0 = k % 2 ? H : H - 1.1, z1 = k % 2 ? H - 1.1 : H;
            for (const o of [-0.45, 0.45]) barra(finos, F, [x + o, a, z0], [x + o, b, z1], 0.045, 3, cAcero); }
        };
        const portalBarras = (F, x, ys, H) => {                                      // pórtico de celosía a lo ancho del patio, con sus mástiles
          for (const y of ys) { columna(F, x, y, H, 0.75); barra(finos, F, [x, y, H], [x, y, H + 4], 0.11, 4, cAcero); }
          viga(F, x, ys[0], ys[ys.length - 1], H);
          return ys.map((y) => [x, y, H + 4]);
        };
        // la bahía de línea: (pararrayos, seccionador, transformador de corriente,) interruptor, del pórtico a las barras
        [-7, 0, 7].forEach((y, j) => {
          const sc = seccionador(FS, 34, y, 1, 0), it = interruptor(FS, 24, y);
          if (PA > 0) {
            const pr = pararrayos(FS, 40.5, y + 1.6), ct = corriente(FS, 29, y);
            puente(FS, pS.fases[j], pr, 0.6); puente(FS, pr, sc, 0.5); puente(FS, sc, ct, 0.25); puente(FS, ct, it, 0.25);
          } else { puente(FS, pS.fases[j], sc, 0.8); puente(FS, sc, it, 0.3); }
          puente(FS, it, [bS[j], y, 9.5], 0.4);
        });
        // la bahía del transformador
        const tops = trafoK(FS, -32, 0);
        [-1.6, 0, 1.6].forEach((dy, j) => {
          const y = [-7, 0, 7][j], it = interruptor(FS, -8, y), sc = seccionador(FS, -18, y, 1, 0);
          puente(FS, [bS[j], y, 9.5], it, 0.4); puente(FS, it, sc, 0.3); puente(FS, sc, tops[j], 0.5);
        });
        const nTx = Math.round(2 * PA);                                              // bahías de transformador de más: 0, 1 o 2
        const ladosTx = [-26, 26].slice(0, nTx);
        for (const y0b of ladosTx) {
          const tp = trafoK(FS, -32, y0b);
          [-3, 0, 3].forEach((d, j) => {
            const y = y0b + d, it = interruptor(FS, -8, y), sc = seccionador(FS, -18, y, 1, 0);
            puente(FS, [bS[j], y, 9.5], it, 0.4); puente(FS, it, sc, 0.3); puente(FS, sc, tp[j], 0.5);
          });
          caja(patios, FS, -57, -42, y0b - 0.7, y0b + 0.7, 0.1, 0.24, cConcO);       // la canaleta de su lado de baja hacia la cerca
          gabinete(FS, -2, y0b + (y0b > 0 ? 6 : -6), 2.4);
        }
        // las bahías que quedan, de reserva: solo sus bases
        for (const y of [-30, 30]) for (const x of [-8, 24]) if (x === 24 ? !(PA >= 0.5 && y > 0) : !ladosTx.includes(y < 0 ? -26 : 26)) caja(solido, FS, x - 0.7, x + 0.7, y - 0.5, y + 0.5, -0.1, 0.4, cConcO);
        if (PA > 0) {
          // los transformadores de potencial de las barras, en los dos extremos
          for (const s of [-1, 1]) bS.forEach((xb, j) => { const pt = potencial(FS, xb + (j - 1) * 0.6, s * 32.5); puente(FS, pt, [xb, s * 34, 9.5], 0.2); });
          // los pórticos de celosía a lo ancho del patio, con los hilos de guarda que cuelgan de sus mástiles al pórtico de línea
          const mA = portalBarras(FS, -13, [-38, -13, 13, 38], 14);
          const mB = PA >= 0.5 ? portalBarras(FS, 17, [-38, -13, 13, 38], 14) : null;
          for (const k of [1, 2]) { if (mB) { puente(FS, mA[k], mB[k], 0.5); puente(FS, mB[k], pS.guarda, 0.4); } else puente(FS, mA[k], pS.guarda, 0.8); }
          if (mB) for (const k of [0, 3]) puente(FS, mA[k], mB[k], 0.5);
          // las canaletas a lo ancho, los gabinetes de cada bahía y el transformador de servicios propios
          for (const x of [-24, 20.5]) caja(patios, FS, x - 0.6, x + 0.6, -40, 40, 0.1, 0.22, cConcO);
          for (const y of [-11, 11]) gabinete(FS, 18.5 + (y > 0 ? 3 : -3), y, 2.6);
          gabinete(FS, -2, -11, 2.4);
          if (PA >= 0.5) {
            caja(solido, FS, 26, 34, -38, -31, -0.1, 0.3, cConcO);
            caja(solido, FS, 27.5, 32.5, -36.5, -32.5, 0.3, 2.6, cTrafo, { tope: cTrafo.clone().multiplyScalar(1.1) });
            for (let k = 0; k < 6; k++) caja(solido, FS, 28 + k * 0.8, 28.15 + k * 0.8, -37.4, -36.5, 0.6, 2.3, cTrafo.clone().multiplyScalar(0.86));
            for (const s of [-1, 0, 1]) barra(solido, FS, [30 + s * 1.1, -34.5, 2.6], [30 + s * 1.1, -34.5, 3.6], 0.14, 6, cAisl, cAisl);
            for (const x of [18, 21, 24]) caja(solido, FS, x - 0.7, x + 0.7, 29.5, 30.5, -0.1, 0.4, cConcO);   // bases de una bahía futura
          }
          // la caseta de control: zócalo, muros, ventanas (encendidas de noche), puerta, alero, pretil y sus equipos de techo
          const cx0 = -57.5, cx1 = -45.5, Y0 = 28, Y1 = 42;
          caja(solido, FS, cx0 - 0.4, cx1 + 0.4, Y0 - 0.4, Y1 + 0.4, -0.1, 0.5, cConcO);
          caja(solido, FS, cx0, cx1, Y0, Y1, 0.5, 4.6, cNave, { tope: cTecho });
          caja(solido, FS, cx0 - 0.2, cx1 + 0.2, Y0 - 0.2, Y1 + 0.2, 4.6, 5.2, cTecho.clone().multiplyScalar(0.92));
          for (let y = Y0 + 0.6; y < Y1 - 0.6; y += 2.7) caja(solido, FS, cx1, cx1 + 0.25, y, y + 0.35, 0.5, 4.6, cNave.clone().multiplyScalar(0.85));
          const luzV = noche || tarde;
          for (let y = Y0 + 1.3; y + 1.6 < Y1 - 3.6; y += 2.7) quad(luzV ? focos : solido, FS, [[cx1 + 0.03, y, 2.2], [cx1 + 0.03, y + 1.6, 2.2], [cx1 + 0.03, y + 1.6, 3.7], [cx1 + 0.03, y, 3.7]], luzV ? cLuz : cHueco, [1, 0, 0]);
          quad(solido, FS, [[cx1 + 0.03, Y1 - 3.0, 0.55], [cx1 + 0.03, Y1 - 1.6, 0.55], [cx1 + 0.03, Y1 - 1.6, 3.0], [cx1 + 0.03, Y1 - 3.0, 3.0]], cOsc, [1, 0, 0]);
          caja(solido, FS, cx1, cx1 + 1.4, Y1 - 3.6, Y1 - 1.0, 3.3, 3.5, cTecho);
          for (let x = cx0 + 1.5; x < cx1 - 1.5; x += 3.2) quad(luzV ? focos : solido, FS, [[x, Y0 - 0.03, 2.2], [x + 1.6, Y0 - 0.03, 2.2], [x + 1.6, Y0 - 0.03, 3.7], [x, Y0 - 0.03, 3.7]], luzV ? cLuz : cHueco, [0, -1, 0]);
          for (const [x, y] of [[-54.5, 33], [-51, 33], [-54.5, 37.5]]) { caja(solido, FS, x - 0.9, x + 0.9, y - 0.7, y + 0.7, 5.2, 6.3, cMetal);
            barra(solido, FS, [x, y, 6.3], [x, y, 6.35], 0.6, 12, cOsc, cOsc); }
          if (luzV) LUCES.push(FS(cx1 + 0.8, Y1 - 2.3, 3.2));
          // el portón de la entrada (dos hojas abiertas hacia adentro)
          for (const s of [-1, 1]) cerca(FS, -60, s * 8, -55.5, s * 3.5);
        }
        const lamps = [[-54, -38], [46, -38], [46, 38], [-54, 38], [-4, -38], [-4, 38]];
        if (PA > 0) lamps[3] = [-50, 24];
        for (const [x, y] of lamps) lampara(FS, x, y);
        evitar.push([0, 0, 90]);

        // ================= el nodo (barras a lo largo de la línea, un pórtico por cada línea)
        const FN = marco(UN, 0, 0, ZN);
        losa(FN, -50, 50, -62, 62, cGrava);
        cerca(FN, -52, -64, 52, -64); cerca(FN, 52, -64, 52, 64); cerca(FN, 52, 64, -52, 64); cerca(FN, -52, 64, -52, -64);
        const bN = { 1: [3, 6, 9], "-1": [-3, -6, -9] };
        barras(FN, -36, 36, bN[1], 9.5, "x"); barras(FN, -36, 36, bN["-1"], 9.5, "x");
        const pIn = portico(FN, -46, 0, -1, 0, 15), pOut = portico(FN, 46, 0, 1, 0, 15);
        [-7, 0, 7].forEach((y, j) => {
          const a = interruptor(FN, -38, y * 0.6), b = interruptor(FN, 38, y * 0.6);
          puente(FN, pIn.fases[2 - j], a, 0.4); puente(FN, a, [-36, bN[1][j], 9.5], 0.4);
          puente(FN, pOut.fases[j], b, 0.4); puente(FN, b, [36, bN[1][j], 9.5], 0.4);
        });
        for (const [x, y] of [[-46, -58], [46, -58], [46, 58], [-46, 58], [0, -58], [0, 58]]) lampara(FN, x, y);
        evitar.push([UN, 0, 85]);
        const llegadaN = {};
        PL.forEach(([le, , cu, cv], i) => {
          const sd = cv > 0 ? 1 : -1, xb = cu < UN ? -20 : 20;
          const pp = portico(FN, xb, sd * 58, 0, sd, 14);
          const bb = bN[sd > 0 ? 1 : "-1"];
          [-7, 0, 7].forEach((dx, j) => { const it = interruptor(FN, xb + dx * 0.8, sd * 40), sc = seccionador(FN, xb + dx * 0.8, sd * 50, 0, 1);
            puente(FN, pp.fases[j], sc, 0.5); puente(FN, sc, it, 0.3); puente(FN, it, [xb + dx * 0.8, bb[j], 9.5], 0.4); });
          const fr_ = pp.fases.slice().reverse();                // al final de la línea: el orden de las fases se invierte
          llegadaN[le] = { tipo: "fijo", u: UN + xb, v: sd * 58, fases: fr_.map((q) => ptsW(FN, q)), guarda: ptsW(FN, pp.guarda), zf: fr_.map((q) => ZN + q[2]) };
        });

        // ================= la línea principal: salida → torres → nodo → torres → la torre de detrás
        const fijo = (F, pr, u, v, z0) => ({ tipo: "fijo", u, v, fases: pr.fases.map((q) => ptsW(F, q)), guarda: ptsW(F, pr.guarda), zf: pr.fases.map((q) => z0 + q[2]) });
        const tramo1 = [fijo(FS, pS, 46.8, 0, HS)], tramo2 = [fijo(FN, pOut, UN + 48.8, 0, ZN)];
        const torresP = [];
        est.forEach(([u, , nodo], k) => {
          if (nodo === true) return;
          const sp = { tipo: "torre", u, v: 0, a: 0, ext: 0 };
          (k < kn - 1 ? tramo1 : tramo2).push(sp);
          if (nodo === false) torresP.push(sp);
        });
        tramo1.push(fijo(FN, { fases: pIn.fases.slice().reverse(), guarda: pIn.guarda }, UN - 48.8, 0, ZN));
        linea(tramo1); linea(tramo2);

        // ================= las centrales y sus líneas al nodo
        const humos = [], espumas = [];
        PL.forEach(([le, tipo, cu, cv, zc], i) => {
          const dest = llegadaN[le], a = Math.atan2(dest.v - cv, dest.u - cu);
          const F = marco(cu, cv, a, zc), U = aUV(cu, cv, a);
          losa(F, -46, 52, -40, 40, cGrava.clone().lerp(cTierra, 0.15));
          cerca(F, -48, -42, 54, -42); cerca(F, 54, -42, 54, 42); cerca(F, 54, 42, -48, 42); cerca(F, -48, 42, -48, 10); cerca(F, -48, -10, -48, -42);
          const pp = portico(F, 46, 0, 1, 0, 14);
          const tt = transformador(F, 28, 0);
          [-7, 0, 7].forEach((y, j) => { const it = interruptor(F, 38, y * 0.7); puente(F, tt[j], it, 0.3); puente(F, it, pp.fases[j], 0.5); });
          for (const [x, y] of [[-42, -36], [48, -36], [48, 36], [-42, 36]]) lampara(F, x, y);
          if (tipo === "hidro") {
            // la casa de máquinas con pilastras y ventanas altas; la tubería sube por la ladera de atrás; el desfogue
            caja(solido, F, -30, -2, -14, 14, 0, 13, cNave, { tope: cTecho });
            for (let x = -30; x <= -2; x += 4) for (const s of [-1, 1]) caja(solido, F, x - 0.35, x + 0.35, s * 14 - 0.35, s * 14 + 0.35, 0, 13.3, cNave.clone().multiplyScalar(0.86));
            caja(solido, F, -30.4, -1.6, -14.4, 14.4, 13, 13.8, cTecho.clone().multiplyScalar(0.9));
            for (let x = -27; x < -3; x += 4) for (const s of [-1, 1]) quad(noche || tarde ? focos : solido, F, [[x, s * 14.05, 8], [x + 2.4, s * 14.05, 8], [x + 2.4, s * 14.05, 11], [x, s * 14.05, 11]], noche || tarde ? cLuz : cHueco, [0, 0, 0]);
            quad(solido, F, [[-1.95, -4, 0.1], [-1.95, 4, 0.1], [-1.95, 4, 8], [-1.95, -4, 8]], cHueco, null);
            const tub = []; for (let k = 0; k <= 16; k++) { const x = -30 - k * 11, [tu, tv] = U(x, -6); tub.push([x, -6, Math.max(0, h(tu, tv) - zc) + 1.6]); }
            for (let k = 0; k + 1 < tub.length; k++) { barra(solido, F, tub[k], tub[k + 1], 1.3, 12, cAcero.clone().multiplyScalar(0.9));
              if (k % 2 === 0) caja(solido, F, tub[k][0] - 1.4, tub[k][0] + 1.4, -8, -4, tub[k][2] - 2.6, tub[k][2] - 0.4, cConcO); }
            const tf = tub[tub.length - 1]; caja(solido, F, tf[0] - 5, tf[0] + 1, -11, -1, tf[2] - 3, tf[2] + 3, cConc);
            evitar.push([...U(-30 - 90, -6), 100]);
            // el desfogue: un canal que sale de la casa hacia el borde del patio
            const c0 = -20, c1 = -6; quad(agua, F, [[c0, -14, 0.3], [c1, -14, 0.3], [c1, -40, 0.3], [c0, -40, 0.3]], cAgua, null);
            caja(solido, F, c0 - 0.8, c0, -40, -14, -0.2, 0.9, cConcO); caja(solido, F, c1, c1 + 0.8, -40, -14, -0.2, 0.9, cConcO);
            espumas.push({ F, x0: c0 + 1, x1: c1 - 1, y0: -15, y1: -40, z: 0.5 });
          } else if (tipo === "termica") {
            // la nave con techo a dos aguas, dos chimeneas con bandas y dos tanques
            caja(solido, F, -34, -2, -15, 15, 0, 14, cNave);
            for (const s of [-1, 1]) quad(solido, F, [[-34.6, s * 15.6, 13.8], [-1.4, s * 15.6, 13.8], [-1.4, 0, 18], [-34.6, 0, 18]], cTecho, [0, 0.4 * s, 1]);
            for (const xx of [-34, -2]) { const q = solido.pos.length / 3, Fx = (y, z) => F(xx, y, z);
              for (const V of [Fx(-15, 14), Fx(15, 14), Fx(0, 18)]) { solido.pos.push(...V); const c = cNave.clone().multiplyScalar(0.9); solido.col.push(c.r, c.g, c.b); }
              solido.idx.push(q, q + 1, q + 2, q, q + 2, q + 1); }
            for (let x = -31; x < -3; x += 4) quad(noche || tarde ? focos : solido, F, [[x, -15.05, 9], [x + 2.2, -15.05, 9], [x + 2.2, -15.05, 12], [x, -15.05, 12]], noche || tarde ? cLuz : cHueco, [0, 0, 0]);
            for (const y of [-7, 7]) {
              barra(solido, F, [-41, y, 0], [-41, y, 42], 2.3, 16, cConc, cOsc, 1.7);
              for (const z of [30, 36]) barra(solido, F, [-41, y, z], [-41, y, z + 1.6], 2.0 - 0.006 * z, 16, cOsc.clone().lerp(tonos.mal, 0.4));
              humos.push({ P: F(-41, y, 42.5), M, ph: hz(i * 3 + (y > 0 ? 1 : 0), 60) });
            }
            for (const y of [-26, 26]) { barra(solido, F, [8, y, 0], [8, y, 8], 5, 18, cConc.clone().lerp(tonos.muro, 0.4), cConc); }
          } else {
            // el campo solar: hileras de paneles inclinados sobre postes, con sus inversores
            for (let rI = 0; rI < 9; rI++) {
              const x = -44 + rI * 7;
              if (x > 18) break;
              for (const s of [-1, 1]) {
                const ya = s > 0 ? 3 : -36, yb = s > 0 ? 36 : -3;
                for (let y = ya; y <= yb; y += 5.5) barra(finos, F, [x, y, 0], [x, y, 1.5], 0.08, 4, cMetal);
                quad(solido, F, [[x - 2, ya, 0.9], [x + 2, ya, 2.4], [x + 2, yb, 2.4], [x - 2, yb, 0.9]], cPanel, [0, 0, 1]);
                barra(finos, F, [x + 2, ya, 2.42], [x + 2, yb, 2.42], 0.05, 3, cAcero);
              }
            }
            for (const y of [-20, 20]) caja(solido, F, 14, 18, y - 1.5, y + 1.5, 0, 2.6, cConc, { tope: cMetal });
          }
          // su línea al nodo: torres cada ≈ 140 m
          const A = fijo(F, pp, ...U(48.8, 0), zc), L = Math.hypot(dest.u - A.u, dest.v - A.v), n = Math.max(1, Math.round(L / 140));
          const sops = [A];
          for (let k = 1; k < n; k++) { const q = k / n; sops.push({ tipo: "torre", u: A.u + (dest.u - A.u) * q, v: A.v + (dest.v - A.v) * q, a: Math.atan2(dest.v - A.v, dest.u - A.u), ext: 0 }); }
          sops.push(dest);
          linea(sops);
          evitar.push([cu, cv, 80]);
        });

        // ================= el suelo (ya con los corredores) y el bosque
        { const du = 14, nu = Math.ceil((U1 - U0) / du), nv = Math.ceil(2 * VV / du), Pp = [], Cc = [];
          for (let j = 0; j <= nv; j++) { const v = -VV + 2 * VV * j / nv, f = [], fc = [];
            for (let i = 0; i <= nu; i++) { const u = U0 + (U1 - U0) * i / nu; f.push([u, v, h(u, v)]); }
            Pp.push(f); }
          for (let j = 0; j <= nv; j++) { const fc = [];
            for (let i = 0; i <= nu; i++) {
              const [u, v, z] = Pp[j][i], a = Pp[j][Math.max(0, i - 1)][2], b = Pp[j][Math.min(nu, i + 1)][2], c = Pp[Math.max(0, j - 1)][i][2], d = Pp[Math.min(nv, j + 1)][i][2];
              const pend = Math.hypot(b - a, d - c) / (2 * du), n2 = ruido(u, v, 30, 3);
              let col = cPasto.clone().lerp(cMonte, clamp(dens(u, v) * 1.25, 0, 1));
              col.lerp(cTierra, clamp((pend - 0.35) * 1.6, 0, 0.8)).lerp(cRoca, clamp((pend - 0.7) * 1.5, 0, 0.6));
              if (enCorredor(u, v, 24)) col.lerp(cPasto, 0.6);
              if (enTerraza(u, v, 6)) col.lerp(cTierra, 0.22);
              col.lerp(tonos.campo, 1 - liso(0, 0.6, apaga(u, v)));
              fc.push(col.multiplyScalar(0.92 + 0.12 * n2));
            }
            Cc.push(fc); }
          const R = Pp.length, Cn = Pp[0].length, q0 = 0;
          for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
            const a = Pp[Math.max(0, i - 1)][j], b = Pp[Math.min(R - 1, i + 1)][j], c = Pp[i][Math.max(0, j - 1)], d = Pp[i][Math.min(Cn - 1, j + 1)];
            const A_ = E(a[0], a[1], a[2]), B_ = E(b[0], b[1], b[2]), C_ = E(c[0], c[1], c[2]), D_ = E(d[0], d[1], d[2]);
            const e1 = [B_[0] - A_[0], B_[1] - A_[1], B_[2] - A_[2]], e2 = [D_[0] - C_[0], D_[1] - C_[1], D_[2] - C_[2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const l = sombra(nx / n, ny / n, nz / n), cc = Cc[i][j], Q = Pp[i][j];
            suelo.pos.push(...E(Q[0], Q[1], Q[2])); suelo.col.push(cc.r * l, cc.g * l, cc.b * l);
          }
          for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) { const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1; suelo.idx.push(a, c, b, b, c, d); }
        }
        { const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
          const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
          const solidoG = (arr, Pc, rx, ry, rz, rot, col) => {
            const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
            for (let i = 0; i < arr.length; i += 9) {
              const w = [];
              for (let j = 0; j < 9; j += 3) { const x = arr[i + j] * rx, y = arr[i + j + 1] * ry, z = arr[i + j + 2] * rz; w.push([Pc[0] + (x * cr - z * sr) * M, Pc[1] + y * M, Pc[2] + (x * sr + z * cr) * M]); }
              const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
              let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
              const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
              const q = veg.pos.length / 3;
              for (const x of w) { veg.pos.push(x[0], x[1], x[2]); veg.col.push(c.r, c.g, c.b); }
              veg.idx.push(q, q + 1, q + 2);
            }
          };
          const libre = (u, v) => { for (const [a, b, R] of evitar) if (Math.hypot(u - a, v - b) < R) return false; return !enCorredor(u, v, 20) && !enTerraza(u, v, 14); };
          const NB = Math.round(400 + 2600 * BOS);
          for (let i = 0, k = 0; i < NB * 5 && k < NB; i++) {
            const u = U0 + 40 + (U1 - U0 - 80) * hz(i, 20), v = -VV + 30 + (2 * VV - 60) * hz(i, 21);
            const d = BOS > 0 ? dens(u, v) / Math.max(0.05, BOS) * Math.min(1, BOS + 0.25) : 0.12 * Math.sqrt(apaga(u, v));
            if (hz(i, 23) > d || !libre(u, v)) continue;
            const z = h(u, v), B = E(u, v, z - 0.6), pino = hz(i, 24) < 0.55;
            if (pino) { const al = 12 + 10 * hz(i, 25), rc = 2.6 + 1.4 * hz(i, 26);
              solidoG(oct, [B[0], B[1] + al * 0.5 * M, B[2]], rc, al * 0.5, rc, TAU * hz(i, 27), cPino.clone().multiplyScalar(0.82 + 0.3 * hz(i, 28))); }
            else { const al = 9 + 6 * hz(i, 25), rc = 4.2 + 2.6 * hz(i, 26);
              solidoG(oct, [B[0], B[1] + al * 0.22 * M, B[2]], 0.5, al * 0.25, 0.5, 0, cTronco);
              solidoG(ico, [B[0], B[1] + al * 0.66 * M, B[2]], rc, al * 0.38, rc * (0.85 + 0.3 * hz(i, 29)), TAU * hz(i, 27), cHoja.clone().multiplyScalar(0.82 + 0.3 * hz(i, 28))); }
            k++;
          }
        }

        // ================= las mallas
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(suelo, { desfase: 0, textura: 0.35 }, 2);
        poner(patios, { desfase: 2 }, 2);
        poner(solido, { desfase: 1 }, 3); poner(finos, { desfase: 1 }, 3); poner(veg, {}, 3);
        const matFoc = poner(focos, { desfase: 2 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = noche ? 1.8 : 1.3;
        poner(agua, { alfa: 0.85, desfase: 3 }, 4);
        // los conductores, el guarda y los puentes del patio
        out.cond = ctx.aristas(cuerdas, { color: COL.linea, px: 1.0, alfa: 0.95, orden: 6 });
        out.guar = ctx.aristas(guardas, { color: COL.linea, px: 0.7, alfa: 0.8, orden: 6 });
        out.pue = ctx.aristas(puentes, { color: COL.linea, px: 1.0, alfa: 0.9, orden: 6 });
        out.mats = mats; out.matFoc = matFoc;

        // ================= lo que brilla y se mueve: lámparas, pulsos, humo y espuma
        const uPx = { value: 1 }, uT = { value: 0 };
        const mkPts = (n, vs, fs, attrs, orden, aditivo, col) => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Math.max(1, n) * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(Math.max(1, n) * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, cA: { value: col.clone() }, uK: { value: 1 } },
            transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: vs, fragmentShader: sRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return { g, mat };
        };
        const VS_LUZ = "uniform float uPx, uM; attribute float aA, aS; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uM * uPx / max(1e-3, -mv.z), 2.0, 40.0) : 0.0; vA = aA; }";
        const FS_LUZ = "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (exp(-r * r * 6.0) + 0.7 * exp(-r * r * 40.0)); gl_FragColor = vec4(srgb(cA) * a, a); }";
        const kLamp = noche ? 1 : tarde ? 0.7 : 0;
        if (kLamp > 0 && LUCES.length) {
          const Lm = mkPts(LUCES.length, VS_LUZ, FS_LUZ, [["aA", 1], ["aS", 1]], 9, true, cLuz);
          LUCES.forEach((q, j) => { Lm.g.attributes.position.array.set(q, j * 3); Lm.g.attributes.aA.array[j] = kLamp; Lm.g.attributes.aS.array[j] = 7; });
        }
        // pulsos: una tanda por fase de cada línea
        out.pulsos = [];
        let NPu = 0;
        for (const cam of caminosPulso) { const Sx = [0]; for (let j = 1; j < cam.length; j++) Sx.push(Sx[j - 1] + Math.hypot(cam[j][0] - cam[j - 1][0], cam[j][1] - cam[j - 1][1], cam[j][2] - cam[j - 1][2]));
          const Lt = Sx[Sx.length - 1], n = Math.max(3, Math.round(Lt / M / 70)); out.pulsos.push({ cam, S: Sx, Lt, n, ph: hz(NPu, 61) }); NPu += n; }
        out.Pu = mkPts(NPu, VS_LUZ, FS_LUZ, [["aA", 1], ["aS", 1]], 9, true, cLuz);
        for (let j = 0; j < NPu; j++) out.Pu.g.attributes.aS.array[j] = 5;
        // el humo: bocanadas que suben de cada chimenea, crecen y se deshacen con el viento
        const VS_HUMO = "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 300.0) : 0.0; vA = aA; }";
        const FS_HUMO = "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA * (1.04 - 0.14 * r)), a); }";
        const NH = 26;
        if (humos.length) { out.humo = mkPts(humos.length * NH, VS_HUMO, FS_HUMO, [["aS", 1], ["aA", 1]], 10, false, cHumo.clone().multiplyScalar(noche ? 0.55 : 1)); out.humo.mat.uniforms.uK.value = noche ? 0.45 : 0.7; }
        out.humos = humos; out.NH = NH;
        const NE = 30;
        if (espumas.length) { out.esp = mkPts(espumas.length * NE, VS_HUMO, FS_HUMO, [["aS", 1], ["aA", 1]], 10, false, cEspuma); out.esp.mat.uniforms.uK.value = 0.8; }
        out.espumas = espumas; out.NE = NE;
        // el viento del humo (en el mundo): hacia v negativo de la pieza
        out.viento = [uy, 0, ux]; out.uPx = uPx; out.uT = uT; out.hz = hz; out.base = p.pulsos || 0;
        MAQ.LINEATRANSMISION.piezas[p.id] = { torres: torresP.map((sp) => [sp.u, sp.v]), nodo: [UN, 0], plantas: PL.map((q) => q.slice()) };
        return out;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const px = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      for (const s of lista) {
        s.uPx.value = px; s.uT.value = t;
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && m !== s.matFoc) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        // los pulsos: corren por cada fase (posición = función de t)
        const fz = typeof ctx.fase === "function" ? ctx.fase(s.id, "pulsos") || 0 : 0, kp = clamp(Math.max(s.base, fz), 0, 1);
        const Pu = s.Pu, P = Pu.g.attributes.position.array, A = Pu.g.attributes.aA.array; let j = 0;
        for (const q of s.pulsos) for (let i = 0; i < q.n; i++, j++) {
          const f = (((t * 90 * s.M / q.Lt + i / q.n + q.ph) % 1) + 1) % 1, sd = f * q.Lt;
          let k = 1; while (k < q.S.length - 1 && q.S[k] < sd) k++;
          const a = q.cam[k - 1], c = q.cam[k], w = clamp((sd - q.S[k - 1]) / Math.max(1e-6, q.S[k] - q.S[k - 1]), 0, 1);
          P[j * 3] = a[0] + (c[0] - a[0]) * w; P[j * 3 + 1] = a[1] + (c[1] - a[1]) * w; P[j * 3 + 2] = a[2] + (c[2] - a[2]) * w;
          A[j] = kp > 0.01 ? (s.noche ? 0.95 : 0.7) * kp * Math.sin(Math.PI * Math.min(1, f * 12, (1 - f) * 12)) : 0;
        }
        Pu.g.attributes.position.needsUpdate = true; Pu.g.attributes.aA.needsUpdate = true;
        // el humo
        if (s.humo) {
          const P2 = s.humo.g.attributes.position.array, S2 = s.humo.g.attributes.aS.array, A2 = s.humo.g.attributes.aA.array, V = s.viento;
          s.humos.forEach((hm, a) => { for (let i = 0; i < s.NH; i++) {
            const q = (((t / 9 + i / s.NH + hm.ph) % 1) + 1) % 1, k = a * s.NH + i, dz = q * 70, dv = q * q * 90 + 6 * Math.sin(t * 0.7 + i);
            P2[k * 3] = hm.P[0] + V[0] * dv * hm.M; P2[k * 3 + 1] = hm.P[1] + dz * hm.M; P2[k * 3 + 2] = hm.P[2] + V[2] * dv * hm.M;
            S2[k] = (5 + 26 * q) * hm.M; A2[k] = Math.min(1, q * 10) * (1 - q) * 0.9;
          } });
          s.humo.g.attributes.position.needsUpdate = true; s.humo.g.attributes.aS.needsUpdate = true; s.humo.g.attributes.aA.needsUpdate = true;
        }
        // la espuma del desfogue: corre canal abajo
        if (s.esp) {
          const P3 = s.esp.g.attributes.position.array, S3 = s.esp.g.attributes.aS.array, A3 = s.esp.g.attributes.aA.array;
          s.espumas.forEach((e, a) => { for (let i = 0; i < s.NE; i++) {
            const k = a * s.NE + i, q = (((t * 0.35 + i / s.NE * 3.7) % 1) + 1) % 1, xx = e.x0 + (e.x1 - e.x0) * s.hz(i, 70);
            P3.set(e.F(xx, e.y0 + (e.y1 - e.y0) * q, e.z), k * 3); S3[k] = (1.4 + 1.2 * s.hz(i, 71)) * s.M; A3[k] = Math.sin(Math.PI * q) * 0.8;
          } });
          s.esp.g.attributes.position.needsUpdate = true; s.esp.g.attributes.aS.needsUpdate = true; s.esp.g.attributes.aA.needsUpdate = true;
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
