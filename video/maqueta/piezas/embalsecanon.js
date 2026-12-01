// Pieza «embalsecanon» (ficha: embalsecanon.json; reglas: scripts/maqueta_tipos/embalsecanon.py): el ESCENARIO COMPLETO
// de un embalse largo y sinuoso en un cañón encajonado (esquema genérico, no a escala, sin lugar real). Sin bloque-diagrama:
// el relieve se funde con el suelo del mundo a ~2.6 km del centro. Centrada en `lugar` (la confluencia, en medio del lago)
// y orientada por `rumbo` (u: hacia donde corre el agua, de los brazos a la cortina y río abajo; v: a su izquierda).
// METROS locales × `tamano`; la misma cuenta del relieve vive en embalsecanon.py (`red`, `alto`, `sitios`).
// - EL CAÑÓN: laderas empinadas y áridas (roca parda, monte ralo, poco bosque: `bosque`), cumbres de ~250 m, la franja
//   pálida que el agua deja al bajar; hasta tres BRAZOS (`brazos`) donde un río entra al lago.
// - EL AGUA (shader propio, puro de t): reflejo del cielo al rasar, ondas, destellos, la corriente que va hacia la
//   bocatoma (y puntos que la siguen) y el río que corre abajo; translúcida donde es baja. `nivel` (y `nivel_final`)
//   sube o baja el lago; `claro` (y `aclara_desde`) lo aclara hasta ver el VALLE VIEJO con su cauce de meandros.
// - LA CORTINA: enrocamiento en la garganta (más alta que larga), cresta con camino y pretiles, bermas en el talud.
// - LAS COMPUERTAS: tres vanos entre pilas en el estribo izquierdo, con su rápida de concreto hasta el río; con
//   `desfogue` se alzan y el agua baja por la rápida y revienta abajo en espuma. Genéricas.
// - LA BOCATOMA: torre de concreto en el agua (rejas a varias alturas, malacate arriba), sin puente.
// - Sin casetas junto a la presa, sin gente ni vehículos, sin texto. De noche, las lámparas de la cresta y de la torre.
// Sin colores escritos (ctx.tonos, ctx.COL).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const DC = 420, JU = -120, JV = 30, UCEN = -150, RU = 2850, RV = 2600;
  const ZD = 128, ZW0 = 40, ZW1 = 115, ZS = 84, HRID = 250, CRESTA = 6, TALUD_A = 1.6, TALUD_B = 1.5;
  const FIN = { a: 1250, b: 1150, c: 1100 }, CELDA = 250, RADIO = 320, CH_W = 17, CH_U1 = 330, ZEND = 7;
  const liso = (a, b, x) => { if (b <= a) return x >= b ? 1 : 0; const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const zw = (n) => ZW0 + (ZW1 - ZW0) * Math.max(0, Math.min(1, n));
  const nz = (u, v, ph) => 0.5 + 0.25 * Math.sin(u / 410 + ph) * Math.cos(v / 530 - ph) + 0.15 * Math.sin((u + v) / 233 + 2 * ph) + 0.1 * Math.sin((u - 1.3 * v) / 97 + 3 * ph);
  const densa = (wps, paso = 12) => {
    const pts = [[wps[0][0], wps[0][1]]];
    for (let k = 0; k + 1 < wps.length; k++) {
      const a = wps[k], b = wps[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / paso));
      for (let i = 1; i <= n; i++) { const f = i / n; pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    }
    return pts;
  };
  const ruta = (wps, amp, lam, fz) => {
    const P = densa(wps), n = P.length, S = [0];
    for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const Lt = S[n - 1], out = [];
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
      const w = amp * Math.sin(S[i] / lam + fz) * liso(0, 150, S[i]) * liso(0, 150, Lt - S[i]);
      out.push([P[i][0] - ty / tl * w, P[i][1] + tx / tl * w]);
    }
    let s = 0; const res = [];
    out.forEach((q, i) => { if (i) s += Math.hypot(q[0] - out[i - 1][0], q[1] - out[i - 1][1]); res.push([q[0], q[1], s]); });
    return res;
  };
  const red = (ph, brazos) => {
    const R = [];
    R.push({ tipo: "rio", pts: ruta([[DC, 0], [DC + 500, 40], [DC + 1200, -30], [DC + 2700, 20]], 45, 140, ph).map(([u, v, s]) => [u, v, -s]) });
    const tr = ruta([[JU, JV], [150, 60], [DC, 0]], 30, 120, ph + 1), Lt = tr[tr.length - 1][2];
    R.push({ tipo: "tronco", pts: tr.map(([u, v, s]) => [u, v, Lt - s]) });
    const defs = [["a", [[JU, JV], [-700, -40], [-1300, 60], [-3100, -100]], 40, 160, 2],
      ["b", [[JU, JV], [-300, 450], [-650, 1100], [-900, 2900]], 35, 150, 3],
      ["c", [[JU, JV], [-250, -420], [-600, -1100], [-700, -2900]], 35, 150, 4]];
    for (const [tipo, wps, amp, lam, k] of defs.slice(0, Math.max(1, Math.min(3, brazos | 0)))) R.push({ tipo, pts: ruta(wps, amp, lam, ph + k).map(([u, v, s]) => [u, v, Lt + s]) });
    return R;
  };
  const indice = (R) => {
    const idx = new Map();
    for (const t of R) { const P = t.pts;
      for (let k = 0; k + 1 < P.length; k++) {
        const a = P[k], b = P[k + 1];
        const i0 = Math.floor(Math.min(a[0], b[0]) / CELDA), i1 = Math.floor(Math.max(a[0], b[0]) / CELDA);
        const j0 = Math.floor(Math.min(a[1], b[1]) / CELDA), j1 = Math.floor(Math.max(a[1], b[1]) / CELDA);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const key = i * 100003 + j; if (!idx.has(key)) idx.set(key, []); idx.get(key).push([a, b, t.tipo]); }
      } }
    return idx;
  };
  const cerca = (idx, u, v) => {
    const ci = Math.floor(u / CELDA), cj = Math.floor(v / CELDA);
    let best = null;
    for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) {
      const L = idx.get(i * 100003 + j); if (!L) continue;
      for (const [a, b, tipo] of L) {
        const du = b[0] - a[0], dv = b[1] - a[1], L2 = du * du + dv * dv || 1e-9;
        const f = Math.max(0, Math.min(1, ((u - a[0]) * du + (v - a[1]) * dv) / L2)), d = Math.hypot(u - a[0] - du * f, v - a[1] - dv * f);
        if (!best || d < best[0]) { const Ls = Math.sqrt(L2); best = [d, (du * (v - a[1]) - dv * (u - a[0])) / Ls, a[2] + (b[2] - a[2]) * f, tipo]; }
      }
    }
    return best && best[0] <= RADIO ? best : null;
  };
  const fondo = (s, tipo) => { if (s < 0) return 3; const fin = FIN[tipo] === undefined ? 1e9 : FIN[tipo]; return 6 + 0.02 * s + 150 * liso(fin, fin + 700, s); };
  const anchoFondo = (s, tipo) => { if (s < 0) return 20 + 8 * liso(0, 400, -s); const fin = FIN[tipo] === undefined ? 1e9 : FIN[tipo];
    return (20 + 26 * liso(120, 520, s)) * (1 - 0.45 * liso(fin + 200, fin + 900, s)); };
  const anchoPared = (s) => 120 + 110 * liso(60, 420, Math.abs(s));
  const cumbre = (u, v, ph) => HRID * (0.82 + 0.36 * nz(u, v, ph)) + 40 * (nz(v * 1.7, u * 1.7, ph + 1.3) - 0.5);
  const meandro = (s, w, ph) => Math.max(0, w - 9) * 0.7 * Math.sin(s / 55 + 2 * ph);
  // → [h, g (en el cauce viejo), d, s, tipo]
  const base = (idx, u, v, ph) => {
    const c = cerca(idx, u, v), hr = cumbre(u, v, ph);
    let h, g = 0;
    if (!c) h = hr;
    else {
      const [d, lat, s, tipo] = c, f = fondo(s, tipo), w = anchoFondo(s, tipo), cw = anchoPared(s), x = Math.max(0, d - w) / cw;
      if (x >= 1) h = hr;
      else {
        h = f + (hr - f) * (1 - Math.pow(1 - x, 2.2)) + 5 * (nz(u * 4.1, v * 4.1, ph + 2.1) - 0.5) * Math.min(1, x * 4);
        h += 1.5 * Math.pow(Math.min(1, d / w), 2);
        const dc = Math.abs(lat - meandro(s, w, ph));
        g = Math.exp(-(dc / 5.5) * (dc / 5.5)) * (1 - liso(w - 6, w + 2, d));
        h -= 2.8 * g;
      }
    }
    const e = Math.pow(Math.pow((u - UCEN) / RU, 4) + Math.pow(v / RV, 4), 0.25);
    h = h * (1 - liso(0.72, 1, e)) - 2 * liso(0.97, 1, e);
    return [h, g, c];
  };
  const cortina = (u) => (Math.abs(u - DC) > 220 ? -1e9 : ZD - Math.max(0, Math.abs(u - DC) - CRESTA) / (u < DC ? TALUD_A : TALUD_B));
  const masCerca = (P, f) => { let b = P[0], m = Infinity; for (const q of P) { const d = f(q); if (d < m) { m = d; b = q; } } return b; };
  const sitios = (idx, R, ph) => {
    let v = 0; while (v < 300 && base(idx, DC, v, ph)[0] < ZD - 3) v += 1;
    const vA = v + 14, ub = DC + CH_U1, q = masCerca(R[0].pts, (p) => Math.abs(p[0] - ub));
    const t = masCerca(R[1].pts, (p) => Math.abs(p[0] - (DC - 330)));
    let vb = t[1]; while (vb > t[1] - 300 && base(idx, t[0], vb, ph)[0] < 45) vb -= 1;
    let c0 = 0; while (c0 > -300 && base(idx, DC, c0, ph)[0] < ZD) c0 -= 1;
    let c1 = 0; while (c1 < 300 && base(idx, DC, c1, ph)[0] < ZD) c1 += 1;
    return { vA, A: [DC + 4, vA], B: [ub, q[1] + 45], UB: t[0], VB: vb + 5, c0, c1: Math.min(c1, vA - 17) };
  };
  const zrapida = (f) => ZS + (ZEND - ZS) * f;
  // → [h visible, g, flag (0 relieve · 1 cortina · 2 excavado), d]
  const alto = (idx, S, u, v, ph) => {
    const b = base(idx, u, v, ph); let h = b[0], fl = 0;
    const hd = cortina(u); if (hd > h) { h = hd; fl = 1; }
    const vA = S.vA;
    if (u >= DC - 260 && u <= DC + 4 && Math.abs(v - vA) < 120) { const z = ZS - 1 + Math.max(0, Math.abs(v - vA) - 18) * 1.4; if (z < h - 0.3) fl = 2; h = Math.min(h, z); }
    const [au, av] = S.A, [bu, bv] = S.B, du = bu - au, dv = bv - av, L = Math.hypot(du, dv), f = ((u - au) * du + (v - av) * dv) / (L * L);
    if (f > -0.02 && f < 1) { const lat = (du * (v - av) - dv * (u - au)) / L;
      if (Math.abs(lat) < 80) { const z = zrapida(Math.max(0, f)) - 0.6 + Math.max(0, Math.abs(lat) - CH_W - 1.5) * 1.5; if (z < h - 0.3) fl = 2; h = Math.min(h, z); } }
    return [h, b[1], fl, b[2]];
  };
  MAQ.EMBALSECANON = { red, indice, base, alto, sitios, cortina, zw, fase, DC, ZD, ZW0, ZW1, ZS };

  MAQ.PIEZAS.embalsecanon = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cRoca = lin(COL.tierra_alta).lerp(tonos.muro, 0.3).lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 1.0 : 0.82);
      const cRoca2 = cRoca.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(0.85);
      const cSeca = lin(COL.tierra_alta).lerp(tonos.arena, 0.2).lerp(tonos.campo, 0.12).multiplyScalar(oscuro ? 0.95 : 0.86);
      const cMonte = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.4).multiplyScalar(oscuro ? 1.0 : 0.8);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.35).multiplyScalar(0.9);
      const cLecho = tonos.arena.clone().lerp(tonos.muro, 0.35).lerp(lin(COL.tierra_media), 0.2).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cCauce = cLecho.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.75);
      const cFresca = cRoca.clone().lerp(tonos.arena, 0.3).multiplyScalar(1.05);
      const cEnroc = tonos.muro.clone().lerp(tonos.asfalto, 0.35).lerp(lin(COL.tierra_alta), 0.15).multiplyScalar(0.92);
      const cEnroc2 = cEnroc.clone().lerp(tonos.pavimento, 0.35);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.92), cAsf = tonos.asfalto.clone().lerp(tonos.pavimento, 0.25);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.72);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cCompuerta = tonos.secundario.clone().lerp(tonos.asfalto, 0.35);
      const cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.4);
      const cTronco = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.2).multiplyScalar(oscuro ? 1.3 : dia ? 0.8 : 0.9);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(dia ? 0.62 : oscuro ? 1.0 : 0.75);
      const cArbusto = cMonte.clone().lerp(lin(COL.tierra_alta), 0.25);
      const cAgua = tonos.agua.clone(), cAguaH = tonos.agua.clone().multiplyScalar(oscuro ? 0.8 : 0.66);
      const cAguaB = tonos.agua.clone().lerp(tonos.verde, 0.2).lerp(tonos.arena, 0.15);
      const cRio = tonos.agua.clone().lerp(lin(COL.tierra_media), 0.2);
      const cCielo = tonos.agua.clone().lerp(lin(COL.costa), 0.65).multiplyScalar(oscuro ? 1.2 : 1.1);
      const cBrillo = tonos.agua.clone().lerp(lin(COL.costa), 0.85).lerp(tonos.linea, 0.15);
      const cEspuma = lin(COL.costa).lerp(tonos.pavimento, 0.3).multiplyScalar(oscuro ? 1.6 : 1.25);
      const cLuz = lin(COL.luces);

      // ---- caras con la luz horneada
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nzz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nzz) || 1; nx /= n; ny /= n; nzz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nzz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nzz = -nzz; }
        const l = sombra(nx, ny, nzz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) { const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2)); }
      };
      const cono = (acc, P, r, h, seg, col) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) { const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          cara(acc, [[P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)], T, T], col, [Math.cos(am), r / h, Math.sin(am)]); }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nzz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nzz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nzz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      const lamina = (acc, P, C, extra) => {
        const R = P.length, Cn = P[0].length, q0 = acc.pos.length / 3;
        for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
          const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(Cn - 1, j + 1)];
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nzz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nzz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nzz = -nzz; }
          const l = extra ? 1 : sombra(nx / n, ny / n, nzz / n), col = C[i][j];
          acc.pos.push(...P[i][j]); acc.col.push(col.r * l, col.g * l, col.b * l);
          if (extra) acc.f.push(...extra[i][j]);
        }
        for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) {
          if (acc.salta && acc.salta(i, j)) continue;
          const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1;
          acc.idx.push(a, c, b, b, c, d);
        }
      };
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      // ---- el agua: color por vértice, la corriente (aF.xy, unidades/s) y la hondura (aF.z, m); puro de uTT
      const aguaMat = (orden, op) => {
        const U = Object.assign(ctx.uComun(), { uTT: { value: 0 }, uAlfa: { value: 1 }, uClaro: { value: 0 }, uDZ: { value: 0 }, uBrillo: { value: 1 },
          uEsc: { value: op.esc }, uEsp: { value: op.espuma || 0 }, cCielo: { value: cCielo.clone() }, cBrillo: { value: cBrillo.clone() }, cEsp: { value: cEspuma.clone() } });
        const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
          vertexShader: "attribute vec3 color; attribute vec3 aF; varying vec3 vCol, vPos, vF; void main(){ vCol = color; vF = aF; vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
          fragmentShader: ctx.GLSL_COMUN + "uniform float uTT, uAlfa, uClaro, uDZ, uBrillo, uEsc, uEsp; uniform vec3 cCielo, cBrillo, cEsp; varying vec3 vCol, vPos, vF;" +
            "float capa(vec2 q){ return ruido2(q * 0.09) * 0.5 + ruido2(q * 0.27 + 3.1) * 0.3 + ruido2(q * 0.8 + 7.7) * 0.2; }" +
            "void main(){ vec2 q = vPos.xz / uEsc; vec2 fl = vF.xy / uEsc; float T = 8.0; float f1 = fract(uTT / T), f2 = fract(uTT / T + 0.5); float w1 = 1.0 - abs(2.0 * f1 - 1.0);" +
            " float n = mix(capa(q - fl * f2 * T + 17.0), capa(q - fl * f1 * T), w1);" +
            " float o = ruido2(q * 0.55 + vec2(uTT * 0.31, uTT * 0.19)) * 0.5 + ruido2(q * 1.3 - vec2(uTT * 0.23, -uTT * 0.37)) * 0.5;" +
            " float dep = vF.z + uDZ; vec3 V = normalize(cameraPosition - vPos); float fres = pow(1.0 - clamp(abs(V.y), 0.0, 1.0), 3.0);" +
            " vec3 c = vCol * (0.86 + 0.26 * n); c = mix(c, cCielo, 0.18 + 0.42 * fres); c += cBrillo * smoothstep(0.7, 0.86, n * 0.55 + o * 0.55) * 0.32;" +
            " float bajo = 1.0 - smoothstep(0.0, 1.4, dep); c = mix(c, cBrillo, bajo * 0.3);" +
            " float sp = uEsp * smoothstep(0.35, 0.75, n * 0.6 + o * 0.5); c = mix(c, cEsp, clamp(sp, 0.0, 0.85));" +
            " float al = mix(mix(0.5, 0.97, smoothstep(0.0, 14.0, dep)), mix(0.1, 0.45, smoothstep(0.0, 70.0, dep)), uClaro) * uAlfa;" +
            " if (al < 0.003) discard; c *= uBrillo; gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), al); }" });
        return mat;
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), BOS = clamp(p.bosque, 0, 1);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const R = red(ph, p.brazos), idx = indice(R), S = sitios(idx, R, ph);
        const nIni = clamp(p.nivel, 0, 1), Z0 = zw(nIni);
        const nMin = p.nivel_final === null || p.nivel_final === undefined ? nIni : Math.min(nIni, clamp(p.nivel_final, 0, 1));
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const A = (u, v) => alto(idx, S, u, v, ph);
        const H = (u, v) => A(u, v)[0];
        const dW = (du, dv) => [(du * ux - dv * uy) * M, -(du * uy + dv * ux) * M];      // un vector local → (x, z) de la escena
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const mats = [], aguas = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); return malla.poner(acc, mat, orden); };
        // una caja en el marco local (u, v, z), con su tapa
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, tope) => {
          const C = E((u0 + u1) / 2, (v0 + v1) / 2, (z0 + z1) / 2);
          const F = [[[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], [[u0, v0, z0], [u1, v0, z0], [u1, v0, z1], [u0, v0, z1]],
            [[u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1]], [[u0, v0, z0], [u0, v1, z0], [u0, v1, z1], [u0, v0, z1]],
            [[u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1]]];
          F.forEach((q, k) => { const V = q.map((a) => E(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && tope ? tope : col.clone().multiplyScalar(k === 0 ? 1 : 0.96), m); });
        };
        const poste = (acc, u, v, z0, z1, rr, col) => tubo(acc, E(u, v, z0), E(u, v, z1), rr * M, 8, col);
        const luces = [];

        // ================= el relieve: una cuadrícula fina cerca (lago, cortina) y más abierta hacia el borde
        const eje = (a, b, c0, c1, paso, fino) => {
          const xs = []; for (let x = c0; x <= c1 + 1e-6; x += paso) xs.push(x);
          let x = c0, st = paso; while (x > a) { st *= 1.16; x = Math.max(a, x - st); xs.unshift(x); }
          x = c1; st = paso; while (x < b) { st *= 1.16; x = Math.min(b, x + st); xs.push(x); }
          for (const [f0, f1, pf] of fino) for (let y = f0; y <= f1; y += pf) xs.push(y);
          xs.sort((m, n) => m - n); const o = [];
          for (const y of xs) if (!o.length || y - o[o.length - 1] > 2.5) o.push(y);
          return o;
        };
        const UX = eje(UCEN - RU, UCEN + RU, -1500, 1100, 14, [[DC - 240, DC + 360, 7]]);
        const VX = eje(-RV, RV, -950, 950, 14, [[S.c0 - 60, S.vA + 60, 7]]);
        const Pv = [], Cv = [], HH = [];
        const veR = (u, v, h) => h + 6 > Z0 && u < DC + 6;     // la franja que el agua moja
        for (let i = 0; i < UX.length; i++) {
          const fila = [], hf = [];
          for (let j = 0; j < VX.length; j++) { const a = A(UX[i], VX[j]); hf.push(a); fila.push(E(UX[i], VX[j], a[0])); }
          Pv.push(fila); HH.push(hf);
        }
        for (let i = 0; i < UX.length; i++) {
          const filc = [];
          for (let j = 0; j < VX.length; j++) {
            const u = UX[i], v = VX[j], [h, g, fl, c] = HH[i][j];
            const i0 = Math.max(0, i - 1), i1 = Math.min(UX.length - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(VX.length - 1, j + 1);
            const sl = Math.hypot((HH[i1][j][0] - HH[i0][j][0]) / ((UX[i1] - UX[i0]) || 1), (HH[i][j1][0] - HH[i][j0][0]) / ((VX[j1] - VX[j0]) || 1));
            const n1 = nz(u * 2.3, v * 2.3, ph + 0.7), n2 = ruido(u, v, 22, 11), n3 = ruido(u, v, 90, 12);
            let col;
            if (fl === 1) {
              const cresta = Math.abs(u - DC) <= CRESTA + 0.5;
              col = cresta ? cGrava.clone() : cEnroc.clone().lerp(cEnroc2, n2);
              if (!cresta && ((ZD - h) % 24) < 1.6) col.multiplyScalar(0.8);              // las bermas del talud
              if (!cresta && u < DC && h < ZW1 + 1) col.lerp(cLecho, 0.35);
            } else if (fl === 2) col = cFresca.clone().lerp(cRoca2, 0.4 * n2);
            else {
              const roca = liso(0.6, 1.3, sl);
              col = cSeca.clone().lerp(cMonte, clamp(BOS * 0.7 * n3 + 0.08 * n1, 0, 0.6)).lerp(cRoca, roca * (0.7 + 0.3 * n2)).lerp(cRoca2, 0.3 * roca * n3);
              if (h > 210) col.lerp(cSeca, 0.25 * liso(210, 280, h));
              if (u > DC + 100 && c && c[0] < 40 && h < 16) col.lerp(cPasto, 0.55 * (1 - liso(20, 40, c[0])));    // la vega del río de abajo
              if (u < DC + 6) {
                const k = 1 - liso(ZW1, ZW1 + 2, h);
                if (k > 0) {
                  const lc = cLecho.clone().lerp(cRoca2, 0.25 * n2);
                  if (((h % 3.2) + 3.2) % 3.2 < 0.55 && h > ZW0) lc.multiplyScalar(0.88);        // las orillas viejas
                  if (g > 0) lc.lerp(cCauce, Math.min(1, g * 1.1));
                  col.lerp(lc, k);
                }
              }
            }
            col.multiplyScalar(0.92 + 0.14 * n2);
            filc.push(col);
          }
          Cv.push(filc);
        }
        const tierra = nueva(); lamina(tierra, Pv, Cv);

        // ================= monte ralo, poco bosque y rocas: arriba de la franja mojada, menos en lo empinado
        const veg = nueva(), solido = nueva();
        const enPie = (u, v) => { const h = H(u, v), sl = Math.hypot(H(u + 4, v) - H(u - 4, v), H(u, v + 4) - H(u, v - 4)) / 8; return [h, sl]; };
        const libre = (u, v, h) => !(u > DC - 260 && u < DC + 400 && Math.abs(v - S.vA) < 60) && !(Math.abs(u - DC) < 230 && v > S.c0 - 20 && v < S.c1 + 20 && cortina(u) >= h - 0.5);
        let nT = 0;
        for (let k = 0; k < 6000 && nT < 120 + 520 * BOS; k++) {
          const u = -1450 + 2500 * hz(k, 40), v = -900 + 1800 * hz(k, 41), [h, sl] = enPie(u, v);
          if (sl > 0.9 || (u < DC + 6 && h < ZW1 + 4) || h < 2 || !libre(u, v, h)) continue;
          const dens = (0.25 + 0.75 * BOS) * (1 - liso(0.4, 0.9, sl)) * (0.4 + 0.9 * ruido(u, v, 120, 42)) * (h < 30 && u > DC ? 1.6 : 1);
          if (hz(k, 43) > dens) continue;
          const P = E(u, v, h), al = 8 + 7 * hz(k, 44);
          if (hz(k, 45) < 0.35) { tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.35 * M, P[2]], 0.04 * al * M, 4, cTronco);
            for (let j = 0; j < 2; j++) cono(veg, [P[0], P[1] + al * (0.25 + 0.3 * j) * M, P[2]], al * (0.3 - 0.09 * j) * M, al * (0.5 - 0.08 * j) * M, 6, cPino.clone().multiplyScalar(0.88 + 0.2 * hz(k, 20 + j))); }
          else { tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.55 * M, P[2]], 0.045 * al * M, 5, cTronco);
            for (let j = 0; j < 2; j++) { const a = TAU * hz(k, 30 + j), rr = j ? al * 0.2 : 0;
              gema(veg, [P[0] + Math.cos(a) * rr * M, P[1] + al * (0.7 - 0.08 * j) * M, P[2] + Math.sin(a) * rr * M], al * 0.34 * M, al * 0.25 * M, al * 0.3 * M, a, cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(k, 32 + j))); } }
          nT++;
        }
        let nA = 0;
        for (let k = 0; k < 9000 && nA < 1500; k++) {
          const u = -1450 + 2500 * hz(k, 60), v = -900 + 1800 * hz(k, 61), [h, sl] = enPie(u, v);
          if (sl > 1.5 || (u < DC + 6 && h < ZW1 + 2) || h < 2 || !libre(u, v, h)) continue;
          if (hz(k, 62) > 0.35 + 0.5 * ruido(u, v, 70, 63)) continue;
          const rr = 2.2 + 2.4 * hz(k, 64);
          gema(veg, E(u, v, h + rr * 0.25), rr * M, rr * 0.55 * M, rr * 0.85 * M, TAU * hz(k, 65), cArbusto.clone().lerp(cSeca, 0.4 * hz(k, 66)).multiplyScalar(0.8 + 0.3 * hz(k, 67)));
          nA++;
        }
        let nR = 0;
        for (let k = 0; k < 6000 && nR < 260; k++) {
          const u = -1450 + 2500 * hz(k, 70), v = -900 + 1800 * hz(k, 71), [h, sl] = enPie(u, v);
          if (sl < 0.9 || !libre(u, v, h)) continue;
          const rr = 4 + 6 * hz(k, 72);
          gema(solido, E(u, v, h + rr * 0.15), rr * 1.3 * M, rr * 0.7 * M, rr * M, TAU * hz(k, 73), cRoca.clone().lerp(cRoca2, hz(k, 74)).multiplyScalar(0.8 + 0.3 * hz(k, 75)));
          nR++;
        }

        // ================= la cortina: enrocamiento suelto en el talud, la cresta con camino, pretiles y lámparas
        for (let k = 0; k < 520; k++) {
          const lado = hz(k, 80) < 0.7 ? 1 : -1, du = CRESTA + 2 + 200 * Math.pow(hz(k, 81), 1.3), u = DC + lado * du, v = S.c0 - 30 + (S.c1 - S.c0 + 60) * hz(k, 82);
          const hd = cortina(u), a = A(u, v);
          if (a[2] !== 1 || hd < a[0] - 0.05 || (lado < 0 && hd < zw(nMin) - 2)) continue;
          const rr = 1.4 + 1.6 * hz(k, 83);
          gema(solido, E(u, v, hd + rr * 0.2), rr * M, rr * 0.55 * M, rr * 0.9 * M, TAU * hz(k, 84), cEnroc.clone().lerp(cEnroc2, hz(k, 85)).multiplyScalar(0.8 + 0.35 * hz(k, 86)));
        }
        const cv0 = S.c0 - 6, cv1 = S.vA + 19;
        caja(solido, DC - 4, DC + 4, cv0, S.vA - 18, ZD - 0.4, ZD + 0.15, cAsf, cAsf);
        for (const s of [-1, 1]) caja(solido, DC + s * 4.6 - 0.35, DC + s * 4.6 + 0.35, cv0, cv1, ZD, ZD + 1.1, cConcreto, cConcretoO);
        for (let v = cv0 + 6; v < cv1; v += 22) { poste(solido, DC + 4.6, v, ZD + 1.1, ZD + 7, 0.12, cMetal); tubo(solido, E(DC + 4.6, v, ZD + 7), E(DC + 3.2, v, ZD + 7.2), 0.06 * M, 4, cMetal); luces.push([DC + 3.1, v, ZD + 7, 0.6]); }

        // ================= las compuertas: pilas, vanos, umbral, tablero arriba y malacates (genéricas)
        const vA = S.vA, PILAS = [-17, -5.67, 5.67, 17].map((d) => vA + d), VANOS = [];
        for (let k = 0; k + 1 < PILAS.length; k++) VANOS.push([PILAS[k] + 1.2, PILAS[k + 1] - 1.2]);
        caja(solido, DC - 8, DC + 4, vA - 18.2, vA + 18.2, ZS - 3, ZS, cConcreto, cConcreto);                    // el umbral
        for (const pv of PILAS) { caja(solido, DC - 7, DC + 6, pv - 1.2, pv + 1.2, ZS - 1, ZD + 1.2, cConcreto, cConcretoO);
          tubo(solido, E(DC - 7, pv, ZS - 1), E(DC - 7, pv, ZD + 1.2), 1.2 * M, 12, cConcreto); }
        caja(solido, DC - 3.5, DC + 3.5, vA - 18.2, vA + 18.2, ZD, ZD + 1.2, cConcreto, cAsf);
        for (const [a, b] of VANOS) {
          for (const vv of [a + 0.3, b - 0.3]) poste(solido, DC - 5.2, vv, ZD + 1.2, ZD + 8, 0.25, cMetal);
          tubo(solido, E(DC - 5.2, a, ZD + 8), E(DC - 5.2, b, ZD + 8), 0.3 * M, 6, cMetal);
          caja(solido, DC - 6.2, DC - 4.2, (a + b) / 2 - 1, (a + b) / 2 + 1, ZD + 8.2, ZD + 9.6, cMetalO, cMetal);
        }
        luces.push([DC, vA - 18, ZD + 3, 0.6], [DC, vA + 18, ZD + 3, 0.6]);
        // las hojas de las compuertas: una malla aparte que se alza con el desfogue
        const hojas = nueva();
        for (const [a, b] of VANOS) {
          caja(hojas, DC - 5.8, DC - 4.6, a + 0.05, b - 0.05, ZS, ZW1 + 1.5, cCompuerta, cCompuerta.clone().multiplyScalar(0.8));
          for (let z = ZS + 3; z < ZW1 + 1; z += 4) caja(hojas, DC - 4.65, DC - 4.3, a + 0.2, b - 0.2, z, z + 0.5, cMetalO, cMetalO);
        }
        const matHojas = malla.material({}); mats.push(matHojas); const mHojas = malla.poner(hojas, matHojas, 3);

        // ================= la rápida: losa, muros y el salto al pie (excavada en el estribo izquierdo)
        const [au, av] = S.A, [bu, bv] = S.B, Lr = Math.hypot(bu - au, bv - av), tu = (bu - au) / Lr, tv = (bv - av) / Lr, nu = -tv, nv = tu;
        const CP = (f, lat) => [au + tu * f * Lr + nu * lat, av + tv * f * Lr + nv * lat];
        const zR = (f) => zrapida(f) + 2.6 * liso(0.965, 1, f);                                       // el salto de esquí
        const NSR = 60;
        for (let i = 0; i < NSR; i++) {
          const f0 = i / NSR, f1 = (i + 1) / NSR, z0 = zR(f0), z1 = zR(f1);
          const P = (f, lat, z) => { const [u, v] = CP(f, lat); return E(u, v, z); };
          cara(solido, [P(f0, -CH_W, z0), P(f1, -CH_W, z1), P(f1, CH_W, z1), P(f0, CH_W, z0)], cConcreto.clone().multiplyScalar(i % 6 ? 1 : 0.9), [0, 1, 0]);
          for (const s of [-1, 1]) {
            const ref = dW(nu * s, nv * s); const rr = [ref[0], 0, ref[1]], ri = [-ref[0], 0, -ref[1]];
            cara(solido, [P(f0, s * CH_W, z0), P(f1, s * CH_W, z1), P(f1, s * CH_W, z1 + 3.2), P(f0, s * CH_W, z0 + 3.2)], cConcretoO, ri);
            cara(solido, [P(f0, s * (CH_W + 0.7), z0 + 3.2), P(f1, s * (CH_W + 0.7), z1 + 3.2), P(f1, s * CH_W, z1 + 3.2), P(f0, s * CH_W, z0 + 3.2)], cConcreto, [0, 1, 0]);
            cara(solido, [P(f0, s * (CH_W + 0.7), z0 - 1), P(f1, s * (CH_W + 0.7), z1 - 1), P(f1, s * (CH_W + 0.7), z1 + 3.2), P(f0, s * (CH_W + 0.7), z0 + 3.2)], cConcreto.clone().multiplyScalar(0.9), rr);
          }
        }
        // el muro de la punta (de frente al río)
        { const P = (lat, z) => { const [u, v] = CP(1, lat); return E(u, v, z); }, z1 = zR(1), fw = dW(tu, tv);
          cara(solido, [P(-CH_W - 0.7, z1 - 6), P(CH_W + 0.7, z1 - 6), P(CH_W + 0.7, z1 + 0.4), P(-CH_W - 0.7, z1 + 0.4)], cConcretoO, [fw[0], 0, fw[1]]); }

        // ================= la torre de la bocatoma en el agua (rejas a varias alturas, malacate arriba; sin puente)
        { const ub = S.UB, vb = S.VB, hb = H(ub, vb) - 2, ZT = ZW1 + 8, w = 4.5;
          caja(solido, ub - w - 1, ub + w + 1, vb - w - 1, vb + w + 1, hb, hb + 3, cConcretoO, cConcretoO);
          caja(solido, ub - w, ub + w, vb - w, vb + w, hb + 3, ZT, cConcreto, cConcretoO);
          for (const su of [-1, 1]) for (const sv of [-1, 1]) caja(solido, ub + su * w - 0.5, ub + su * w + 0.5, vb + sv * w - 0.5, vb + sv * w + 0.5, hb + 3, ZT, cConcretoO, cConcretoO);
          // las tomas: ventanas con reja en la cara del lago (+v), a varias alturas
          for (let z = hb + 6; z < ZW1 - 4; z += 14) {
            caja(solido, ub - 2.6, ub + 2.6, vb + w - 0.1, vb + w + 0.05, z, z + 6, cHueco, cHueco);
            for (let k = -2; k <= 2; k++) caja(solido, ub + k * 1.05 - 0.12, ub + k * 1.05 + 0.12, vb + w, vb + w + 0.35, z, z + 6, cMetalO, cMetal);
            caja(solido, ub - 3.2, ub + 3.2, vb + w, vb + w + 0.5, z + 6, z + 6.6, cConcretoO, cConcreto);
          }
          caja(solido, ub - w - 1.2, ub + w + 1.2, vb - w - 1.2, vb + w + 1.2, ZT, ZT + 0.8, cConcretoO, cConcreto);
          for (const sv of [-1, 1]) { poste(solido, ub - 2.5, vb + sv * 2.6, ZT + 0.8, ZT + 6, 0.2, cMetal); poste(solido, ub + 2.5, vb + sv * 2.6, ZT + 0.8, ZT + 6, 0.2, cMetal); }
          for (const su of [-2.5, 2.5]) tubo(solido, E(ub + su, vb - 2.6, ZT + 6), E(ub + su, vb + 2.6, ZT + 6), 0.22 * M, 6, cMetal);
          caja(solido, ub - 1.2, ub + 1.2, vb - 1, vb + 1, ZT + 6, ZT + 7.4, cMetalO, cMetal);
          for (let k = 0; k < 24; k++) { const a0 = TAU * k / 24, a1 = TAU * (k + 1) / 24, rr = w + 1.1;
            tubo(solido, E(ub + rr * Math.cos(a0) * 0.98, vb + rr * Math.sin(a0) * 0.98, ZT + 1.8), E(ub + rr * Math.cos(a1) * 0.98, vb + rr * Math.sin(a1) * 0.98, ZT + 1.8), 0.05 * M, 4, cMetal); }
          luces.push([ub + w + 0.6, vb + w + 0.6, ZT + 2.5, 0.7]);
        }

        poner(tierra, { desfase: 0 }, 2);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);

        // ================= el agua: el lago (una cuadrícula al nivel inicial) y los ríos (por el cauce)
        const BU = [S.UB, S.VB], fluir = (du, dv, vel) => { const [fx, fz] = dW(du, dv); return [fx * vel, fz * vel]; };
        const lago = nueva(); lago.f = [];
        { const PAS = 16, U1 = DC - 6, NU = Math.ceil((U1 + 1750) / PAS), V0 = -1350, NV = Math.ceil(2700 / PAS), P = [], C = [], X = [], HL = [];
          for (let i = 0; i <= NU; i++) {
            const u = U1 - (NU - i) * PAS, fila = [], filc = [], filx = [], filh = [];
            for (let j = 0; j <= NV; j++) {
              const v = V0 + j * PAS, h = H(u, v), dep = Z0 - h;
              fila.push(E(u, v, Z0)); filh.push(h);
              const fh = clamp(dep / 45, 0, 1), n = ruido(u, v, 140, 3);
              filc.push(cAguaB.clone().lerp(cAgua, clamp(fh * 2, 0, 1)).lerp(cAguaH, clamp(fh - 0.35, 0, 1)).multiplyScalar(0.95 + 0.08 * n));
              const du = BU[0] - u, dv = BU[1] - v, dd = Math.hypot(du, dv) || 1, vel = 0.06 + 0.9 * Math.exp(-dd / 260);
              const [fx, fz] = fluir(du / dd, dv / dd, vel); filx.push([fx, fz, dep]);
            }
            P.push(fila); C.push(filc); X.push(filx); HL.push(filh);
          }
          const zMax = Math.max(Z0, zw(p.nivel_final === null || p.nivel_final === undefined ? nIni : p.nivel_final)) + 1;
          lago.salta = (i, j) => Math.min(HL[i][j], HL[i + 1][j], HL[i][j + 1], HL[i + 1][j + 1]) > zMax;
          lamina(lago, P, C, X);
        }
        const rios = nueva(); rios.f = [];
        const zRios = zw(nMin) - 0.5;
        for (const t of R) {
          const Pt = t.pts, filas = [], cols = [], ext = [];
          const corta = () => { if (filas.length > 1) { rios.salta = null; lamina(rios, filas.splice(0), cols.splice(0), ext.splice(0)); } else { filas.length = 0; cols.length = 0; ext.length = 0; } };
          for (let i = 0; i < Pt.length; i++) {
            const a = Pt[Math.max(0, i - 1)], b = Pt[Math.min(Pt.length - 1, i + 1)], tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const tx = (b[0] - a[0]) / tl, ty = (b[1] - a[1]) / tl, s = Pt[i][2], w = anchoFondo(s, t.tipo), mo = meandro(s, w, ph);
            const cu = Pt[i][0] - ty * mo, cv = Pt[i][1] + tx * mo, al = A(cu, cv);
            const ok = al[2] === 0 && Math.abs(cu - UCEN) < 2600 && Math.abs(cv) < 2300;
            const zr = al[0] + 1.15;
            if (!ok || (cu < DC + 6 && zr < zRios)) { corta(); continue; }
            const dsx = (Pt[Math.min(Pt.length - 1, i + 1)][2] - Pt[Math.max(0, i - 1)][2]) >= 0 ? 1 : -1;
            const dir = -dsx, fl = fluir(tx * dir, ty * dir, t.tipo === "rio" ? 2.6 : 1.8);
            const W = 3.3 + (t.tipo === "rio" ? 1.6 : 0), f = [], c = [], e = [];
            for (const d of [-1, 0, 1]) { f.push(E(cu - ty * d * W, cv + tx * d * W, zr)); c.push(cRio.clone().multiplyScalar(d ? 0.95 : 1.05)); e.push([fl[0], fl[1], d ? 0.6 : 2.5]); }
            filas.push(f); cols.push(c); ext.push(e);
          }
          corta();
        }
        const ponerAgua = (acc, orden, op) => {
          if (!acc.idx.length) return null;
          const g = malla.geometria(acc); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(acc.f), 3));
          const mat = aguaMat(orden, op); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); aguas.push(mat); return m;
        };
        const mRios = ponerAgua(rios, 4, { esc: M, espuma: 0.25 });
        const mLago = ponerAgua(lago, 6, { esc: M, espuma: 0 });
        // la rápida con agua (solo con desfogue): de los vanos al salto, rápida y blanca
        const rap = nueva(); rap.f = [];
        { const filas = [], cols = [], ext = [], fl = fluir(tu, tv, 12);
          for (let i = -4; i <= NSR; i++) {
            const f = i / NSR, z = i < 0 ? ZS + 1.6 : zR(f) + 0.7, fila = [], fc = [], fe = [];
            for (const lat of [-CH_W + 0.3, 0, CH_W - 0.3]) { const [u, v] = i < 0 ? [DC - 6 + (i + 4) * 2.5, vA + lat] : CP(f, lat); fila.push(E(u, v, z)); fc.push(cEspuma.clone().lerp(cAgua, 0.35)); fe.push([fl[0], fl[1], 30]); }
            filas.push(fila); cols.push(fc); ext.push(fe);
          }
          lamina(rap, filas, cols, ext); }
        const mRap = ponerAgua(rap, 7, { esc: M, espuma: 0.9 });

        // ================= lo que se mueve en puntos: la corriente hacia la bocatoma, el chorro y la espuma del desfogue
        const uPx = { value: 1 }, uT = { value: 0 }, uDZ = { value: 0 }, uKD = { value: 0 };
        const corr = []; for (let k = 0; k < 900 && corr.length < 220; k++) {
          const a = TAU * hz(k, 90), rr = 50 + 330 * Math.sqrt(hz(k, 91)), u = BU[0] + Math.cos(a) * rr, v = BU[1] + Math.sin(a) * rr;
          if (H(u, v) > zw(nMin) - 3 || u > DC - 40) continue;
          corr.push([u, v, rr, hz(k, 92)]);
        }
        let mCorr = null;
        if (corr.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(corr.length * 3), dst = new Float32Array(corr.length * 4);
          const T0 = E(BU[0], BU[1], Z0 + 0.3);
          corr.forEach(([u, v, rr, f], i) => { pos.set(E(u, v, Z0 + 0.3), i * 3); dst.set([T0[0], T0[1], T0[2], f + rr / 9000], i * 4); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aD", new THREE.BufferAttribute(dst, 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uDZ, uTam: { value: 2.6 * M }, cA: { value: cBrillo.clone() }, uK: { value: noche ? 0.35 : 0.55 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT, uDZ; attribute vec4 aD; varying float vA; void main(){ float L = distance(position.xz, aD.xz); float p = fract(uT * 7.0 / max(L, 1.0) + aD.w * 13.0); vec3 q = mix(position, aD.xyz, 0.85 * p); q.y = position.y + uDZ; vec4 mv = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.0, 9.0); vA = sin(3.14159 * p); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 3.0); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA) * a, a); }" });
          mCorr = new THREE.Points(g, mat); mCorr.frustumCulled = false; mCorr.renderOrder = 8; scene.add(mCorr);
        }
        // el chorro del salto y la espuma abajo (con uKD = cuánto desfogue)
        const NCH = 700, gC = new THREE.BufferGeometry(), posC = new Float32Array(NCH * 3), sC = new Float32Array(NCH * 4);
        const P1 = (() => { const [u, v] = CP(1, 0); return E(u, v, zR(1) + 1.2); })(), [fwx, fwz] = dW(tu, tv), [nwx, nwz] = dW(nu, nv);
        for (let i = 0; i < NCH; i++) { posC.set(P1, i * 3); sC.set([hz(i, 100), hz(i, 101) * 2 - 1, hz(i, 102), i < NCH * 0.6 ? 0 : 1], i * 4); }
        gC.setAttribute("position", new THREE.BufferAttribute(posC, 3)); gC.setAttribute("aS", new THREE.BufferAttribute(sC, 4));
        const matC = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uKD, uM: { value: M }, uFw: { value: new THREE.Vector2(fwx / M, fwz / M) }, uNw: { value: new THREE.Vector2(nwx / M, nwz / M) },
          cA: { value: cEspuma.clone() }, uK: { value: noche ? 0.4 : 0.7 } }, transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx, uT, uKD, uM; uniform vec2 uFw, uNw; attribute vec4 aS; varying float vA; void main(){ float p = fract(uT * (0.55 + 0.4 * aS.x) + aS.z * 7.0); vec3 q = position;" +
            " if (aS.w < 0.5) { float s = p * (30.0 + 14.0 * aS.x); q.xz += (uFw * s + uNw * aS.y * (8.0 + 6.0 * p)) * uM; q.y += (s * 0.55 - s * s * 0.016 + 2.0 * aS.y * p) * uM; vA = (1.0 - p) * smoothstep(0.0, 0.08, p); }" +
            " else { float s = 34.0 + 10.0 * aS.x; q.xz += (uFw * s + uNw * aS.y * 20.0) * uM; q.y += (-8.0 + 14.0 * p * (0.4 + aS.x)) * uM; vA = 0.7 * sin(3.14159 * p); }" +
            " vec4 mv = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uKD > 0.001 ? clamp((aS.w < 0.5 ? 2.2 : 6.0) * uM * uPx / max(1e-3, -mv.z), 1.0, 48.0) : 0.0; vA *= uKD; }",
          fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.4); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
        const mCh = new THREE.Points(gC, matC); mCh.frustumCulled = false; mCh.renderOrder = 8; scene.add(mCh);

        // ================= las luces de noche (cresta, compuertas, torre)
        let matP = null;
        if (noche && luces.length) {
          const gP = new THREE.BufferGeometry(), posP = new Float32Array(luces.length * 3), aP = new Float32Array(luces.length);
          luces.forEach(([u, v, h, a], j) => { posP.set(E(u, v, h), j * 3); aP[j] = a; });
          gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 1));
          matP = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: 3.2 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "attribute float aK; uniform float uPx, uTam; varying float vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 2.0, 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vK * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
          // los charcos de luz en la cresta
          const ch = nueva();
          luces.forEach(([u, v, h]) => { const q = ch.pos.length / 3, Rr = 7, n = 16, c0 = cLuz.clone().multiplyScalar(0.12), hh = Math.max(H(u, v), ZD) + 0.3;
            const C = E(u, v, hh); ch.pos.push(...C); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const P = E(u + Rr * Math.cos(TAU * i / n), v + Rr * Math.sin(TAU * i / n), hh); ch.pos.push(...P); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          malla.poner(ch, malla.material({ aditivo: true, desfase: 5 }), 5);
        }

        return { id: p.id, p, M, mats, aguas, mLago, mRios, mRap, mHojas, mCorr, uPx, uT, uDZ, uKD, Z0, nIni };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const rampa = (a, d, x) => (d > 0 ? clamp((x - a) / d, 0, 1) : (x >= a ? 1 : 0));
      const ss = (x) => x * x * (3 - 2 * x);
      for (const s of lista) {
        const p = s.p;
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        // el nivel (sube o baja con nivel_final), lo claro del agua y el desfogue: todo de t
        let n = s.nIni;
        if (p.nivel_final !== null && p.nivel_final !== undefined) n = s.nIni + (clamp(p.nivel_final, 0, 1) - s.nIni) * ss(rampa(p.nivel_desde || 0, Math.max(0.1, p.nivel_s || 6), t));
        const dz = zw(n) - s.Z0;
        let cl = clamp(p.claro || 0, 0, 1);
        if (p.aclara_desde !== null && p.aclara_desde !== undefined) {
          const d = Math.max(0.1, p.aclara_s || 3);
          let k = ss(rampa(p.aclara_desde, d, t));
          if (p.aclara_hasta !== null && p.aclara_hasta !== undefined) k *= 1 - ss(rampa(p.aclara_hasta, d, t));
          cl = cl + (1 - cl) * k;
        }
        let kd = 0;
        if (p.desfogue_desde !== null && p.desfogue_desde !== undefined) kd = ss(rampa(p.desfogue_desde, 2.5, t));
        else if (p.desfogue) kd = 1;
        if (s.mLago) { s.mLago.position.y = dz * s.M; }
        for (const m of s.aguas) { m.uniforms.uTT.value = t; m.uniforms.uBrillo.value = 1 + 0.5 * kb; }
        if (s.mLago) { const u = s.mLago.material.uniforms; u.uDZ.value = dz; u.uClaro.value = cl; }
        if (s.mRap) s.mRap.material.uniforms.uAlfa.value = kd;
        if (s.mHojas) s.mHojas.position.y = kd * 12 * s.M;
        s.uDZ.value = dz * s.M; s.uKD.value = kd; s.uT.value = t;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
