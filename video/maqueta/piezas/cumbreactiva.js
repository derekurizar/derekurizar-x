// Pieza «cumbreactiva» (ficha: cumbreactiva.json; reglas: scripts/maqueta_tipos/cumbreactiva.py): la CUMBRE DE UN VOLCÁN
// BASÁLTICO ACTIVO vista de cerca (300–2000 m), genérica: sin lugar real ni la forma exacta de su cráter. Centrada en `lugar`
// (el cráter) y orientada por `rumbo` (u: hacia donde baja el barranco principal; v: a su izquierda). METROS × `tamano`.
// - EL CONO (la misma cuenta que cumbreactiva.py → `alto`): cono de escoria cóncavo de 560 m sobre el suelo (maqueta, no a
//   escala), el cráter con su labio ABIERTO hacia el barranco principal, costillas y ocho barrancos radiales; arriba material
//   suelto (escoria y bloques), luego zacate ralo y abajo vegetación genérica (coníferas y copas, sin especie); las SIERRAS al
//   fondo en un anillo de lomas bajas.
// - CON VIDA (seek puro, todo de t; el azar fijo es ctx.hash): un hilo de gas claro sale siempre del cráter; EXPLOSIONES
//   repetidas a un ritmo irregular (`explosiones` por minuto del video: ilustrativo, nunca el ritmo real), cada una con su
//   bocanada de ceniza gris parda que sube y se inclina con el viento (`viento_rumbo`), BLOQUES INCANDESCENTES que suben
//   hasta unos 300 m sobre la cumbre, caen en las laderas, ruedan y se enfrían, y un destello del cráter.
// - LAS FASES («la fase manda»: lo escrito en el cuadro; sin evento, su parámetro):
//   · explotar (0–1): UNA explosión más, en avance (0 = sale; 1 = ≈ 20 s después: los bloques ya en la ladera).
//   · avalanchas (0–1; parámetro `avalancha`): bloques encendidos bajan por el barranco principal desde la brecha del
//     cráter, con su polvo; 1 = quietos al pie, enfriándose.
//   · columna (0–1; parámetro `columna`): una columna de ceniza sostenida que crece hasta ≈ 1.1 km sobre la cumbre y se
//     dobla con el viento.
// - DE NOCHE (ES.noche): brillan el fondo del cráter, su resplandor, los bloques (también los que quedan en las laderas) y el
//   pie de la ceniza teñido por el fuego.
// - EL VECINO (`vecino`, m499: opcional, apagado por defecto): un cono más alto (`vecino_alto` × HS) hacia `vecino_rumbo`, en
//   cadena con el activo (las faldas se juntan en un collado), QUIETO: sin humo, sin brillo, sin bocanadas; cumbre pelona con
//   una hondonada suave (genérica), zacate y una falda de bosque denso (genérico, sin especie). La misma cuenta que
//   cumbreactiva.py → `alto_vecino`.
// - EL BOSQUE (`bosque` 0–1; 0 = la vegetación de siempre): bosque denso en la falda media del activo (x ≈ 0.42–0.85), a los
//   lados de los barrancos: la avalancha llega hasta él por el barranco principal y NO lo quema (los árboles no cambian).
// PUBLICA en MAQ.CUMBREACTIVA: {alto, altoV, vecinoDe, fase, HS, RB, RC_M, piezas[id] = {W2(u, v) → [x, y], crater() → [x, y, z]
// (three), vecino() → [x, y, z] | null, brillo() → 0–1.6 (el resplandor del cráter este cuadro)}} y sus lugares (crater, cumbre,
// ladera-alta, barranco, pie, falda-bosque, avalancha-pie y, con vecino, vecino).
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto; nadie en la escena.
(function (MAQ) {
  const HS = 560, RB = 1100, RC_M = 62, TAU = 2 * Math.PI, X_PIE = 0.78, TEXP = 20, G = 9.8;
  const BARR = [[0, 30, 1.0], [-0.75, 20, 0.85], [0.8, 22, 0.9], [-1.5, 18, 0.8], [1.55, 19, 0.8],
    [-2.3, 16, 0.75], [2.35, 17, 0.75], [3.05, 15, 0.7]];
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const ejeB = (k, x, ph) => BARR[k][0] + 0.09 * Math.sin(x * 7 + k * 1.7 + ph) + 0.04 * Math.sin(x * 23 + k * 2.9);
  const hondo = (k, x) => { const f = Math.min(1, Math.max(0, (x - 0.045) / 0.9)); return BARR[k][1] * Math.pow(Math.sin(Math.PI * f), 0.7); };
  const anchoB = (k, x) => (10 + 30 * x) * BARR[k][2] * (1 + 0.3 * Math.sin(x * 17 + k));
  const envolver = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  // → [h (m sobre el suelo del mundo), g (0–1: fondo de barranco), x (r / RB), th]
  const alto = (u, v, ph) => {
    const r = Math.hypot(u, v), x = r / RB, th = Math.atan2(v, u), rc = RC_M / RB;
    if (x >= 1) return [0, 0, x, th];
    let h = HS * Math.pow(1 - x, 1.3);
    h *= 1 + 0.03 * Math.sin(9 * th + ph) * 4 * x * (1 - x);
    h += 5 * Math.sin(th * 31 + 2 * Math.sin(x * 14 + ph)) * 4 * x * (1 - x) * Math.min(1, x / 0.08);
    const abre = Math.exp(-Math.pow(envolver(th) / 0.45, 2));
    h += (7 - 16 * abre) * Math.exp(-Math.pow((x - rc) / (0.35 * rc), 2));
    if (x < rc) h -= 34 * (1 - (x / rc) * (x / rc));
    let g = 0;
    for (let k = 0; k < BARR.length; k++) {
      const d = hondo(k, x); if (d <= 0) continue;
      const m = envolver(th - ejeB(k, x, ph)) * r / anchoB(k, x);
      if (Math.abs(m) < 3.5) { const e = Math.exp(-m * m); h -= d * e; g = Math.max(g, e * Math.min(1, d / 8)); }
    }
    return [h, g, x, th];
  };
  // ---- el vecino: dónde está (u, v locales del activo), su radio de base y su alto (m) → misma cuenta que cumbreactiva.py
  const vecinoDe = (rumbo, vRumbo, vAlto) => {
    const rbv = RB * 1.1 * vAlto, d = 0.8 * RB + 0.78 * rbv, a = (vRumbo - rumbo) * Math.PI / 180;
    return { cu: d * Math.cos(a), cv: d * Math.sin(a), rbv, hv: HS * vAlto };
  };
  // la altura del vecino en (u, v) relativos a SU centro → [h, g (fondo de quebrada), x (r / rbv), th]
  const altoV = (u, v, ph, rbv, hv) => {
    const r = Math.hypot(u, v), x = r / rbv, th = Math.atan2(v, u);
    if (x >= 1) return [0, 0, x, th];
    let h = hv * Math.pow(1 - x, 1.25) * (1 - 0.06 * Math.exp(-Math.pow(x / 0.06, 2)));
    h += 8 * Math.sin(th * 13 + ph * 1.3 + 1.5 * Math.sin(x * 9)) * 4 * x * (1 - x) * Math.min(1, x / 0.1);
    if (x < 0.035) h -= 10 * (1 - (x / 0.035) * (x / 0.035));
    let g = 0;
    for (let k = 0; k < 6; k++) {
      const f = Math.min(1, Math.max(0, (x - 0.08) / 0.85)), d = 14 * Math.pow(Math.sin(Math.PI * f), 0.8);
      if (d <= 0) continue;
      const m = envolver(th - (k * TAU / 6 + ph * 0.5) - 0.06 * Math.sin(x * 6 + k)) * r / (18 + 40 * x);
      if (Math.abs(m) < 3.5) { const e = Math.exp(-m * m); h -= d * e; g = Math.max(g, e * Math.min(1, d / 8)); }
    }
    return [h, g, x, th];
  };
  MAQ.CUMBREACTIVA = { alto, altoV, vecinoDe, fase, HS, RB, RC_M, piezas: {} };

  MAQ.PIEZAS.cumbreactiva = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const liso = (a, b, x) => { const v = clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo): escoria y arena gris genéricas, zacate, vegetación, sierras; fuego, ceniza y gas
      const cEscoria = tonos.asfalto.clone().lerp(tonos.linea, 0.35).lerp(tonos.muro, 0.15).multiplyScalar(oscuro ? 1.05 : dia ? 0.62 : 0.72);
      const cArena = cEscoria.clone().lerp(tonos.arena, 0.38).lerp(tonos.muro, 0.12);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.62).multiplyScalar(oscuro ? 1.0 : 0.7);
      const cZacate = tonos.campo.clone().lerp(lin(COL.tierra_alta), 0.45).lerp(cArena, 0.25);
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.45).multiplyScalar(oscuro ? 0.95 : 0.78);
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone();
      const cSierra = cBosque.clone().lerp(tonos.campo2, 0.3).lerp(lin(COL.costa), 0.08);
      const cConif = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.58 : oscuro ? 1.0 : 0.72);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.4 : dia ? 0.82 : 0.92);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cHumeda = cArena.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.8);
      const cFuego = lin(COL.luces).lerp(tonos.mal, 0.72);
      const cCeniza = tonos.asfalto.clone().lerp(lin(COL.tierra_media), 0.28).lerp(tonos.muro, 0.18).multiplyScalar(oscuro ? 1.15 : noche ? 0.75 : 0.72);
      const cGas = lin(COL.costa).lerp(tonos.muro, 0.3).multiplyScalar(noche ? 0.55 : 1.0);
      const cBloque = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 1.1 : 0.5);

      const lamina = (acc, P, C) => {
        const R = P.length, Cn = P[0].length, q0 = acc.pos.length / 3;
        for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
          const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(Cn - 1, j + 1)];
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx / n, ny / n, nz / n), col = C[i][j];
          acc.pos.push(...P[i][j]); acc.col.push(col.r * l, col.g * l, col.b * l);
        }
        for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) {
          const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1;
          acc.idx.push(a, c, b, b, c, d);
        }
      };
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          const o = (a) => [Math.cos(a) * r, 0, Math.sin(a) * r];
          const va = o(a0), vb = o(a1);
          cara(acc, [[A[0] + va[0], A[1], A[2] + va[2]], [A[0] + vb[0], A[1], A[2] + vb[2]], [B[0] + vb[0], B[1], B[2] + vb[2]], [B[0] + va[0], B[1], B[2] + va[2]]],
            col, [Math.cos(am), 0, Math.sin(am)]);
        }
      };
      const cono = (acc, P, r, h, seg, col) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          cara(acc, [[P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)], T, T],
            col, [Math.cos(am), r / h, Math.sin(am)]);
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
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
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const y0 = ctx.suelo(p.x, p.y);
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const Ep = (u, v, h) => { const [x, y] = W2(u, v); return [x, y0 + h * M, -y]; };   // lo que se mueve: sin pedir el suelo
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const polar = (x, th) => [x * RB * Math.cos(th), x * RB * Math.sin(th)];
        const mats = [];
        const poner = (acc, op, orden) => { const mat = malla.material(Object.assign({}, op || {})); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const nueva = () => malla.nueva();
        const rc = RC_M / RB;
        const fBos = clamp(+p.bosque || 0, 0, 1), conV = !!p.vecino;
        const VE = conV ? vecinoDe(p.rumbo, p.vecino_rumbo == null ? 90 : +p.vecino_rumbo, clamp(+p.vecino_alto || 1.15, 0.8, 1.6)) : null;
        const hV = (u, v) => (VE ? altoV(u - VE.cu, v - VE.cv, ph, VE.rbv, VE.hv) : [0, 0, 9, 0]);
        // la banda del bosque denso en la falda media del activo (0 fuera; 1 en el centro de la banda)
        const banda = (x) => liso(0.4, 0.5, x) * (1 - liso(0.8, 0.9, x));
        const cDenso = cBosque.clone().lerp(cConif, 0.55).multiplyScalar(0.92);

        // ================= el cono: malla radial con la luz y el tono horneados (más anillos cerca de la cumbre)
        const NR = 64, NS = 200, Pv = [], Cv = [];
        for (let i = 0; i <= NR; i++) {
          const x = 0.003 + (1 - 0.003) * Math.pow(i / NR, 1.35), fila = [], filc = [];
          for (let j = 0; j <= NS; j++) {
            const th = -Math.PI + TAU * (j % NS) / NS, [u, v] = polar(x, th), [h, g] = alto(u, v, ph);
            fila.push(E(u, v, h - 0.6));
            const n1 = ruido(u, v, 90, 11), n2 = ruido(u, v, 16, 12);
            let c;
            if (x < rc * 0.9) c = cRoca.clone().multiplyScalar(0.55).lerp(cFuego, 0.08);
            else if (x < 0.3) c = cEscoria.clone().lerp(cArena, 0.35 + 0.4 * n1).lerp(cRoca, 0.25 * n2);
            else if (x < 0.5) c = cArena.clone().lerp(cZacate, liso(0.28, 0.5, x) * (0.4 + 0.6 * n1)).lerp(cEscoria, 0.2 * n2);
            else c = cBosque.clone().lerp(cZacate, 1 - liso(0.48, 0.6, x)).lerp(cPasto2, 0.3 * n1).lerp(cPasto, 0.35 * liso(0.85, 1, x));
            if (fBos > 0) c.lerp(cDenso, 0.75 * fBos * banda(x) * (1 - g) * (0.7 + 0.3 * n1));
            if (g > 0) c.lerp(x < 0.55 ? cArena.clone().multiplyScalar(1.08) : cHumeda, 0.55 * g);
            c.multiplyScalar(0.9 + 0.14 * n2);
            filc.push(c);
          }
          Pv.push(fila); Cv.push(filc);
        }
        const tierra = nueva(); lamina(tierra, Pv, Cv);

        // ================= las sierras al fondo: lomas bajas en un anillo (no se publican: solo horizonte)
        const sierra = nueva(), NRs = 16, NSs = 120, Ps = [], Cs = [];
        const loma = (x, th) => {
          const e = liso(1.02, 1.3, x) * (1 - liso(2.1, 2.45, x));
          const cresta = 0.55 + 0.45 * Math.sin(th * 3 + ph) * Math.sin(th * 7.3 + 1.1) + 0.3 * ruido(th * 300, x * 300, 140, 13);
          return e * (70 + 190 * Math.max(0, cresta)) * Math.exp(-Math.pow((x - 1.75) / 0.42, 2));
        };
        for (let i = 0; i <= NRs; i++) {
          const x = 1.0 + 1.45 * i / NRs, fila = [], filc = [];
          for (let j = 0; j <= NSs; j++) {
            const th = -Math.PI + TAU * (j % NSs) / NSs, [u, v] = polar(x, th);
            const lejosV = VE ? liso(0.8, 1.15, Math.hypot(u - VE.cu, v - VE.cv) / VE.rbv) : 1;
            fila.push(E(u, v, loma(x, th) * lejosV - 1.2));
            filc.push(cSierra.clone().lerp(cPasto2, 0.25 * ruido(u, v, 200, 14)).multiplyScalar(0.92 + 0.1 * ruido(u, v, 60, 15)));
          }
          Ps.push(fila); Cs.push(filc);
        }
        lamina(sierra, Ps, Cs);

        // ================= el vecino: un cono más alto, quieto (sin humo ni brillo), con su falda de bosque
        let vecinoM = null;
        if (VE) {
          vecinoM = nueva();
          const NRv = 44, NSv = 150, P = [], C = [];
          const cPelon = cRoca.clone().lerp(cArena, 0.45).multiplyScalar(0.92), cZv = cZacate.clone().lerp(cPelon, 0.25);
          for (let i = 0; i <= NRv; i++) {
            const x = 0.004 + 0.996 * Math.pow(i / NRv, 1.3), fila = [], filc = [];
            for (let j = 0; j <= NSv; j++) {
              const th = -Math.PI + TAU * (j % NSv) / NSv, u = VE.cu + x * VE.rbv * Math.cos(th), v = VE.cv + x * VE.rbv * Math.sin(th);
              const [h, g] = altoV(u - VE.cu, v - VE.cv, ph, VE.rbv, VE.hv);
              fila.push(E(u, v, h - 0.6));
              const n1 = ruido(u, v, 110, 61), n2 = ruido(u, v, 20, 62);
              let c;
              if (x < 0.14) c = cPelon.clone().lerp(cRoca, 0.3 * n2);
              else if (x < 0.36) c = cPelon.clone().lerp(cZv, liso(0.12, 0.3, x) * (0.5 + 0.5 * n1));
              else c = cDenso.clone().lerp(cZv, 1 - liso(0.32, 0.46, x)).lerp(cPasto2, 0.2 * n1).lerp(cPasto, 0.3 * liso(0.88, 1, x));
              if (g > 0) c.lerp(cHumeda, 0.35 * g);
              c.multiplyScalar(0.9 + 0.14 * n2);
              filc.push(c);
            }
            P.push(fila); C.push(filc);
          }
          lamina(vecinoM, P, C);
        }

        // ================= vegetación genérica en la falda; material suelto (escoria y bloques) arriba
        const veg = nueva(), solido = nueva();
        const conifera = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.35 * M, P[2]], 0.035 * al * M, 4, cTronco);
          for (let j = 0; j < 2; j++) cono(veg, [P[0], P[1] + al * (0.25 + 0.3 * j) * M, P[2]], al * (0.3 - 0.09 * j) * M, al * (0.5 - 0.08 * j) * M, 6,
            cConif.clone().multiplyScalar(0.88 + 0.2 * hz(k, 20 + j)));
        };
        const copa = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.6 * M, P[2]], 0.04 * al * M, 4, cTronco);
          gema(veg, [P[0], P[1] + al * 0.72 * M, P[2]], al * 0.34 * M, al * 0.26 * M, al * 0.32 * M, TAU * hz(k, 30), cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(k, 31)));
        };
        let nArb = 0;
        for (let k = 0; k < 5000 && nArb < 420; k++) {
          const x = 0.5 + 0.49 * Math.sqrt(hz(k, 40)), th = -Math.PI + TAU * hz(k, 41), [u, v] = polar(x, th);
          const [h, g] = alto(u, v, ph), n = ruido(u, v, 80, 42);
          if (g > 0.35 || n < 0.38 || hz(k, 43) > 0.4 + 0.5 * liso(0.5, 0.7, x) || (VE && hV(u, v)[0] > h)) continue;
          const P = E(u, v, h - 0.6), al = 14 + 10 * hz(k, 44);
          if (hz(k, 45) < 0.62) conifera(P, al, k); else copa(P, al * 0.85, k);
          nArb++;
        }
        // el bosque denso de la falda media (parámetro `bosque`): a los lados de los barrancos, nunca en su fondo
        for (let k = 0, n = 0, N = Math.round(820 * fBos); k < N * 6 && n < N; k++) {
          const x = 0.42 + 0.44 * hz(k, 70), th = -Math.PI + TAU * hz(k, 71), [u, v] = polar(x, th);
          const [h, g] = alto(u, v, ph), hv = hV(u, v)[0];
          if (g > 0.28 || hv > h || hz(k, 72) > 0.25 + 0.75 * banda(x)) continue;
          const P = E(u, v, h - 0.6), al = 15 + 11 * hz(k, 73);
          if (hz(k, 74) < 0.7) conifera(P, al, k + 9000); else copa(P, al * 0.85, k + 9000);
          n++;
        }
        // la falda de bosque del vecino (donde el vecino manda sobre el activo)
        if (VE) for (let k = 0, n = 0; k < 4000 && n < 520; k++) {
          const x = 0.36 + 0.6 * Math.sqrt(hz(k, 80)), th = -Math.PI + TAU * hz(k, 81);
          const u = VE.cu + x * VE.rbv * Math.cos(th), v = VE.cv + x * VE.rbv * Math.sin(th);
          const [h, g] = altoV(u - VE.cu, v - VE.cv, ph, VE.rbv, VE.hv);
          if (g > 0.4 || alto(u, v, ph)[0] > h || ruido(u, v, 90, 82) < 0.3 || hz(k, 83) > 0.35 + 0.6 * liso(0.36, 0.5, x)) continue;
          const P = E(u, v, h - 0.6), al = 16 + 12 * hz(k, 84);
          if (hz(k, 85) < 0.68) conifera(P, al, k + 20000); else copa(P, al * 0.85, k + 20000);
          n++;
        }
        for (let k = 0; k < 170; k++) {
          const x = rc * 1.25 + (0.4 - rc * 1.25) * Math.pow(hz(k, 50), 1.3), th = -Math.PI + TAU * hz(k, 51), [u, v] = polar(x, th), [h] = alto(u, v, ph);
          const rr = 2.5 + 7 * Math.pow(hz(k, 52), 2);
          gema(solido, E(u, v, h - 0.6 + rr * 0.2), rr * 1.3 * M, rr * 0.7 * M, rr * M, TAU * hz(k, 53), cRoca.clone().multiplyScalar(0.7 + 0.4 * hz(k, 54)));
        }

        // ================= el fondo del cráter: la brasa (emite; de día apenas se nota)
        const brasa = nueva();
        { const hF = alto(0, 0, ph)[0] + 0.8, P = [], C = [];
          for (const f of [0, 0.55, 1]) { const fila = [], filc = [];
            for (let j = 0; j <= 24; j++) { const a = TAU * j / 24, rr = f * RC_M * 0.62; fila.push(Ep(rr * Math.cos(a), rr * Math.sin(a), hF + (1 - f) * 0.6));
              filc.push(cFuego.clone().multiplyScalar((noche ? 1.0 : 0.45) * (1 - 0.65 * f))); }
            P.push(fila); C.push(filc); }
          lamina(brasa, P, C);
        }

        poner(tierra, { desfase: 0 }, 2);
        poner(sierra, { desfase: 0 }, 1);
        if (vecinoM) poner(vecinoM, { desfase: 0 }, 2);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        malla.marcarLuz(brasa, 0, 1);
        const matBrasa = malla.material({ desfase: 2, luz: true }); malla.poner(brasa, matBrasa, 4);

        // ================= las explosiones: el calendario (fijo, de la semilla) y sus bloques (vuelo resuelto al armar)
        const h0 = alto(0, 0, ph)[0] + 2;
        const bloques = (n, inten, k0) => {
          const B = [];
          for (let i = 0; i < n; i++) {
            const k = k0 * 97 + i, ps = TAU * hz(k, 200), vh = 5 + 30 * Math.pow(hz(k, 201), 1.4);
            const H = (110 + 190 * inten) * (0.3 + 0.7 * Math.pow(hz(k, 202), 0.7)) + 40, v0 = Math.sqrt(2 * G * H);
            const du = Math.cos(ps) * vh, dv = Math.sin(ps) * vh, cu = (hz(k, 203) - 0.5) * 24, cv = (hz(k, 204) - 0.5) * 24;
            let tl = 0;
            for (let tau = v0 / G; tau < 40; tau += 0.2) { const z = h0 + v0 * tau - 0.5 * G * tau * tau; if (z <= alto(cu + du * tau, cv + dv * tau, ph)[0] + 1) { tl = tau; break; } }
            if (!tl) tl = 40;
            const lu = cu + du * tl, lv = cv + dv * tl, L = Math.hypot(lu, lv) || 1;
            const roll = (25 + 230 * Math.pow(hz(k, 205), 2)) * clamp(L / (RB * 0.12), 0.25, 1);
            B.push({ cu, cv, du, dv, v0, tl, lu, lv, ru: lu / L, rv: lv / L, roll, rad: 1.4 + 3.2 * Math.pow(hz(k, 206), 2), k });
          }
          return B;
        };
        const DUR = Math.max(30, +(ctx.M && ctx.M.duracion_s) || 180);
        const per = p.explosiones > 0 ? 60 / p.explosiones : 0, expl = [];
        if (per) {
          let te = -per * 0.45;
          for (let i = 0; i < 400 && te < DUR + 2; i++) {
            const inten = 0.45 + 0.55 * hz(i, 210);
            expl.push({ t0: te, inten, B: bloques(Math.round(16 + 22 * inten), inten, i + 1), k: i });
            te += per * (0.45 + 1.1 * hz(i, 211));
          }
        }
        const extra = { inten: 1, B: bloques(40, 1, 777), k: 777 };

        // ================= las partículas: bloques (núcleo y brillo) y humo (ceniza, gas, polvo)
        const NB = 520, NA = 360;
        const uPx = { value: 1 }, uT = { value: 0 };
        const geoB = new THREE.BufferGeometry(), posB = new Float32Array(NB * 3), sB = new Float32Array(NB), cB = new Float32Array(NB);
        geoB.setAttribute("position", new THREE.BufferAttribute(posB, 3)); geoB.setAttribute("aS", new THREE.BufferAttribute(sB, 1)); geoB.setAttribute("aC", new THREE.BufferAttribute(cB, 1));
        const matBn = new THREE.ShaderMaterial({ uniforms: { uPx, cR: { value: cBloque.clone() }, cF: { value: cFuego.clone() }, uK: { value: noche ? 1.0 : 0.75 } }, transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx; attribute float aS, aC; varying float vC; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aS > 0.0 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.6, 40.0) : 0.0; vC = aC; }",
          fragmentShader: sRGB + "uniform vec3 cR, cF; uniform float uK; varying float vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; vec3 c = mix(cR, cF * 1.2, clamp(vC * uK, 0.0, 1.0)); gl_FragColor = vec4(srgb(c), 1.0); }" });
        const mBn = new THREE.Points(geoB, matBn); mBn.frustumCulled = false; mBn.renderOrder = 7; scene.add(mBn);
        const matBg = new THREE.ShaderMaterial({ uniforms: { uPx, cF: { value: cFuego.clone() }, uK: { value: noche ? 0.9 : 0.5 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "uniform float uPx; attribute float aS, aC; varying float vC; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aS > 0.0 && aC > 0.02 ? clamp(aS * 5.0 * uPx / max(1e-3, -mv.z), 4.0, 600.0) : 0.0; vC = aC; }",
          fragmentShader: sRGB + "uniform vec3 cF; uniform float uK; varying float vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * min(1.4, vC) * exp(-r * r * 5.0); gl_FragColor = vec4(srgb(cF) * a, a); }" });
        const mBg = new THREE.Points(geoB, matBg); mBg.frustumCulled = false; mBg.renderOrder = 11; scene.add(mBg);

        const geoA = new THREE.BufferGeometry(), posA = new Float32Array(NA * 3), sA = new Float32Array(NA), aA = new Float32Array(NA), kA = new Float32Array(NA), fA = new Float32Array(NA);
        geoA.setAttribute("position", new THREE.BufferAttribute(posA, 3)); geoA.setAttribute("aS", new THREE.BufferAttribute(sA, 1));
        geoA.setAttribute("aA", new THREE.BufferAttribute(aA, 1)); geoA.setAttribute("aK", new THREE.BufferAttribute(kA, 1)); geoA.setAttribute("aF", new THREE.BufferAttribute(fA, 1));
        const matA = new THREE.ShaderMaterial({ uniforms: { uPx, uT, cC: { value: cCeniza.clone() }, cG: { value: cGas.clone() }, cF: { value: cFuego.clone() }, uF: { value: noche ? 1.0 : 0.25 } },
          transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx; attribute float aS, aA, aK, aF; varying float vA, vK, vF; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 700.0) : 0.0; vA = aA; vK = aK; vF = aF; }",
          fragmentShader: sRGB + "uniform vec3 cC, cG, cF; uniform float uF; varying float vA, vK, vF; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 2.4); if (a < 0.004) discard; vec3 c = mix(cC, cG, vK) * (0.82 + 0.3 * (0.5 - q.y)); c = mix(c, cF, clamp(vF * uF * (0.6 + q.y), 0.0, 0.85)); gl_FragColor = vec4(srgb(c), a); }" });
        const mA = new THREE.Points(geoA, matA); mA.frustumCulled = false; mA.renderOrder = 9; scene.add(mA);

        // el barranco principal (de la brecha del cráter al pie) y el viento (mundo → three)
        const barr = (s) => { const x = 0.06 + (X_PIE - 0.06) * s, th = ejeB(0, x, ph); return [x * RB * Math.cos(th), x * RB * Math.sin(th), th, x]; };
        const vr = p.viento_rumbo * Math.PI / 180, wx = Math.cos(vr), wz = -Math.sin(vr), lx = -wz, lz = wx;
        const CR = Ep(0, 0, h0);
        const CV = VE ? Ep(VE.cu, VE.cv, altoV(0, 0, ph, VE.rbv, VE.hv)[0]) : null;
        MAQ.CUMBREACTIVA.piezas[p.id] = { W2, crater: () => CR.slice(), vecino: () => (CV ? CV.slice() : null), brillo: () => 0 };
        return { id: p.id, p, M, K, mats, matBrasa, noche, uPx, uT, expl, extra, NB, NA, posB, sB, cB, geoB, posA, sA, aA, kA, fA, geoA,
          h0, CR, Ep, barr, wx, wz, lx, lz, hz, ph, pub: MAQ.CUMBREACTIVA.piezas[p.id] };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const { p, hz, Ep, M, h0, CR, wx, wz, lx, lz } = s;
        // ---- la fase manda: lo escrito en este cuadro; sin evento, el parámetro
        const lee = (n, def) => (ctx.faseEscrita && ctx.faseEscrita(s.id, n) ? clamp(ctx.fase(s.id, n), 0, 1) : def);
        const fExp = lee("explotar", 0), fAv = lee("avalanchas", clamp(p.avalancha, 0, 1)), fCol = lee("columna", clamp(p.columna, 0, 1));
        const avMueve = ctx.faseEscrita && ctx.faseEscrita(s.id, "avalanchas") && fAv > 0 && fAv < 1;
        let nb = 0, na = 0, flash = 0;
        const bloque = (P, rad, cal) => { if (nb >= s.NB) return; s.posB.set(P, nb * 3); s.sB[nb] = rad * 2 * M; s.cB[nb] = cal; nb++; };
        const humo = (x, y, z, d, a, k, f) => { if (na >= s.NA || a < 0.003) return; s.posA[na * 3] = x; s.posA[na * 3 + 1] = y; s.posA[na * 3 + 2] = z; s.sA[na] = d * M; s.aA[na] = a; s.kA[na] = k; s.fA[na] = f; na++; };
        // ---- una explosión con edad tau: bloques (vuelo, caída, rodada, enfriarse), bocanada de ceniza y destello
        const explosion = (E, tau) => {
          if (tau < 0 || tau > 75) return;
          flash += Math.exp(-tau / 2.2) * (0.6 + 0.6 * E.inten);
          for (const B of E.B) {
            let P, cal;
            if (tau < B.tl) {
              const u = B.cu + B.du * tau, v = B.cv + B.dv * tau, z = h0 + B.v0 * tau - 0.5 * 9.8 * tau * tau;
              P = Ep(u, v, z); cal = 1;
            } else {
              const tr = tau - B.tl, d = B.roll * (1 - Math.exp(-tr / 6)), u = B.lu + B.ru * d, v = B.lv + B.rv * d;
              const salto = 3 * Math.abs(Math.sin(tr * 2.6 + B.k)) * Math.exp(-tr / 2.5);
              P = Ep(u, v, MAQ.CUMBREACTIVA.alto(u, v, s.ph)[0] + B.rad * 0.6 + salto); cal = Math.exp(-tr / 18);
            }
            bloque(P, B.rad, cal);
          }
          // la bocanada: sube, se abre y el viento la inclina; se va en ≈ 60 s
          const NP = 22;
          for (let j = 0; j < NP; j++) {
            const k = E.k * 131 + j, q = hz(k, 220), Hp = (170 + 330 * E.inten) * (0.3 + 0.7 * q);
            const sube = 1 - Math.exp(-tau / 4.5), zr = Hp * sube / 500;
            const ang = TAU * hz(k, 221), ab = (12 + 70 * sube) * hz(k, 222), dr = 4.5 * tau * (0.25 + 0.9 * zr);
            const P = Ep(0, 0, h0 + Hp * sube);
            const d = (55 + 150 * sube + 2.2 * tau) * (0.7 + 0.6 * hz(k, 223));
            const a = 0.9 * ctx.suave(0, 1.0, tau) * Math.exp(-tau / 24) * (1 - ctx.suave(55, 75, tau));
            humo(P[0] + (Math.cos(ang) * ab + wx * dr) * M, P[1], P[2] + (Math.sin(ang) * ab + wz * dr) * M, d, a, 0.12 * hz(k, 224),
              Math.exp(-tau / 3) * (1 - zr * 0.5) + 0.25 * Math.exp(-zr * 3));
          }
        };
        for (const E of s.expl) explosion(E, t - E.t0);
        if (fExp > 0) explosion(s.extra, fExp * TEXP);
        // ---- el hilo de gas: siempre, claro y tenue
        for (let j = 0; j < 26; j++) {
          const a = (t / 16 + j / 26 + hz(j, 230)) % 1, z = h0 + 8 + 240 * a;
          const off = 22 * Math.sin(t * 0.21 + j * 1.7) * a, dr = 70 * Math.pow(a, 1.5);
          const P = Ep(0, 0, z);
          humo(P[0] + (wx * dr + lx * off) * M, P[1], P[2] + (wz * dr + lz * off) * M, 16 + 60 * a, 0.3 * (1 - a) * ctx.suave(0, 0.1, a) * (1 - 0.6 * fCol), 1, 0.35 * (1 - a));
        }
        // ---- la columna sostenida (fase «columna»): crece hasta ≈ 1.1 km y se dobla con el viento
        if (fCol > 0) {
          for (let j = 0; j < 70; j++) {
            const sj = (j / 70 + t / 45) % 1;
            if (sj > fCol) continue;
            const z = h0 + sj * 1100, bend = 520 * Math.pow(sj, 1.7), wob = (14 + 60 * sj) * Math.sin(t * 0.35 + j * 2.3);
            const P = Ep(0, 0, z);
            const d = 45 + 230 * Math.pow(sj, 0.8), a = 0.72 * ctx.suave(0, 0.03, sj) * (1 - ctx.suave(fCol - 0.08, fCol + 0.001, sj));
            humo(P[0] + (wx * bend + lx * wob) * M, P[1], P[2] + (wz * bend + lz * wob) * M, d, a, 0.05, Math.exp(-sj * 9));
          }
          flash += 0.35 * fCol;
        }
        // ---- las avalanchas (fase «avalanchas»): bloques encendidos por el barranco principal, con su polvo
        if (fAv > 0) {
          const fr = fAv * 1.25;
          for (let i = 0; i < 90; i++) {
            const lag = 0.28 * Math.pow(hz(i, 240), 0.7), fin = 0.5 + 0.5 * hz(i, 241), raw = fr - lag;
            if (raw <= 0) continue;
            const sb = Math.min(raw, fin), [u, v, th, x] = s.barr(sb), off = (hz(i, 242) - 0.5) * (10 + 30 * x) * 0.9;
            const uu = u - Math.sin(th) * off, vv = v + Math.cos(th) * off, rad = 1.2 + 3.0 * Math.pow(hz(i, 243), 2);
            const salto = avMueve && raw < fin ? 2.5 * Math.abs(Math.sin(t * 4.2 + i * 1.3)) : 0;
            bloque(Ep(uu, vv, MAQ.CUMBREACTIVA.alto(uu, vv, s.ph)[0] + rad * 0.6 + salto), rad, 0.55 * (1 - 0.5 * sb) * (raw < fin ? 1 : 0.75));
          }
          const sf = Math.min(fr, 1);
          for (let j = 0; j < 28; j++) {
            const sd = sf - 0.32 * hz(j, 250); if (sd < 0) continue;
            const [u, v, , x] = s.barr(sd), dd = sf - sd, o = (hz(j, 251) - 0.5) * 30 * x;
            const d = 18 + 110 * dd / 0.32, P = Ep(u, v + o, MAQ.CUMBREACTIVA.alto(u, v + o, s.ph)[0] + d * 0.3);
            humo(P[0] + wx * dd * 60 * M, P[1], P[2] + wz * dd * 60 * M, d, 0.42 * (1 - dd / 0.32) * (fAv < 1 ? 1 : 0.4), 0.35, 0.4 * Math.exp(-dd * 12));
          }
        }
        // ---- el resplandor del cráter: un punto grande en el pool de bloques (al último)
        const brillo = clamp((s.noche ? 0.5 : 0.12) + flash, 0, 1.6);
        if (nb < s.NB) { s.posB.set([CR[0], CR[1] + 14 * M, CR[2]], nb * 3); s.sB[nb] = 30 * M; s.cB[nb] = brillo; nb++; }
        s.pub.brillo = () => brillo;
        if (s.matBrasa && ctx.malla.encender) ctx.malla.encender(s.matBrasa, clamp(0.6 + 0.4 * brillo, 0, 1.4));
        s.geoB.setDrawRange(0, nb); s.geoA.setDrawRange(0, na);
        for (const n of ["position", "aS", "aC"]) s.geoB.attributes[n].needsUpdate = true;
        for (const n of ["position", "aS", "aA", "aK", "aF"]) s.geoA.attributes[n].needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
