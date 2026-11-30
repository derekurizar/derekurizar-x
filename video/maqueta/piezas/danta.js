// Pieza «danta» (ficha: danta.json; reglas: scripts/maqueta_tipos/danta.py): el escenario de una gran pirámide preclásica
// maya en la selva, GENÉRICA (inspirada en La Danta, sin su plano). Centrada en `lugar` (el centro de la plataforma basal)
// y orientada por `rumbo` (u: hacia donde mira la fachada; v: a su izquierda). Todo en METROS reales: `alto_m` es la cima.
// - La PIEDRA: troncos de pirámide (tres plataformas y la central en NCU cuerpos; con `templos_cima`, dos menores al
//   frente de la central, a sus lados) en bloques de caliza (cada bloque con su tono, hiladas trabadas) y las escalinatas
//   de piedra al frente con sus alfardas. Arriba, la subida final por una escalera de MADERA en zigzag por la cara del
//   frente (tablones, largueros, postes, pasamanos y tornapuntas contra la cara) hasta la cima pequeña: su cerca contra el
//   precipicio del frente y el mojón en la roca.
// - La SELVA: un dosel en grumos (dos láminas: la fina sobre el sitio y la gruesa hasta el horizonte llano) que cubre los
//   cuerpos y deja la piedra a la vista solo donde la pieza la limpia: la escalinata hasta `limpia`, el pasillo de la
//   escalera de madera, la cumbre y parches de lo alto. Árboles emergentes, palmas y árboles de orilla en el claro del pie;
//   `horizonte_lomas` lomas-pirámide cubiertas de selva que asoman del dosel detrás.
// - La CALZADA elevada sale recta del claro hacia el frente (bajo la selva se adivina por un surco del dosel).
// - Con vida: visitantes con mochila suben (por la escalinata y por el zigzag, posición = función de t), otros miran desde
//   la cima, un guarda habla en el pie; aves que planean. De noche: linternas de los que suben, el farol del guarda y
//   luciérnagas en el claro.
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números en el 3D.
(function (MAQ) {
  const S_PL = 0.8, NCU = 5, ST = 1.15, ZZ = 7.0, SEP = 1.4, HC = 2.2, WC = 10.0, LC = 230.0;   // = danta.py
  const clampN = (x, a, b) => (x < a ? a : x > b ? b : x);

  // ---- la geometría (la misma de danta.py)
  function geometria(H, A, L, templos) {
    const h1 = 0.10 * H, h2 = 0.19 * H, h3 = 0.28 * H, C = [];
    const plat = (cu, cv, bu, bv, z0, z1) => { const r = S_PL * (z1 - z0); C.push({ cu, cv, bu, bv, tu: bu - r, tv: bv - r, z0, z1, k: "plataforma" }); };
    plat(0, 0, A / 2, L / 2, 0, h1);
    plat(-0.08 * A, 0, 0.34 * A, 0.32 * L, h1, h2);
    plat(-0.10 * A, 0, 0.22 * A, 0.17 * L, h2, h3);
    const p3 = C[2], cum = -0.15 * A;
    const bu0 = Math.min(0.15 * A, p3.tu - 2), bv0 = Math.min(0.09 * L, p3.tv - 2);
    const tuT = clampN(0.025 * A, 5, 10), tvT = clampN(0.015 * L, 5, 10), dz = (H - h3) / NCU;
    const su = (bu0 - tuT) / NCU, sv = (bv0 - tvT) / NCU;
    for (let j = 0; j < NCU; j++) {
      const bu = bu0 - j * su, bv = bv0 - j * sv;
      C.push({ cu: cum, cv: 0, bu, bv, tu: j < NCU - 1 ? bu - 0.6 * su : tuT, tv: j < NCU - 1 ? bv - 0.6 * sv : tvT,
        z0: h3 + j * dz, z1: h3 + (j + 1) * dz, k: "central", j });
    }
    const uT3 = p3.cu + p3.tu, bfu = 0.05 * A, bfv = 0.035 * L, cuf = uT3 - bfu - 3, cvf = Math.min(0.10 * L, p3.tv - bfv - 2);
    if (templos) {
      const hf = 0.22 * H;
      for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
        const f = j / 3, bu = bfu * (1 - 0.55 * f), bv = bfv * (1 - 0.55 * f);
        C.push({ cu: cuf, cv: s * cvf, bu, bv, tu: j < 2 ? bu - 0.11 * bfu : 0.35 * bfu, tv: j < 2 ? bv - 0.11 * bfv : 0.35 * bfv,
          z0: h3 + hf * f, z1: h3 + hf * (j + 1) / 3, k: "menor" });
      }
    }
    const We = clampN(0.05 * L, 14, 30) / 2;
    return { h: [0, h1, h2, h3], C, cum, bu0, bv0, tuT, tvT, dz, We, uT: [0, 1, 2].map((k) => C[k].cu + C[k].tu), cuf, cvf, H, A, L };
  }
  function hS(G, u, v) {
    let z = 0;
    for (const c of G.C) {
      const du = Math.abs(u - c.cu) - c.tu, dv = Math.abs(v - c.cv) - c.tv;
      const f = Math.max(Math.max(0, du) / Math.max(1e-6, c.bu - c.tu), Math.max(0, dv) / Math.max(1e-6, c.bv - c.tv));
      if (f <= 1) z = Math.max(z, c.z1 - (c.z1 - c.z0) * f);
    }
    if (Math.abs(v) <= G.We + 1) for (let k = 0; k < 3; k++) {
      const z0 = G.h[k], z1 = G.h[k + 1], uT = G.uT[k], uB = uT + ST * (z1 - z0);
      if (u >= uT && u <= uB) z = Math.max(z, z1 - (u - uT) / ST);
    }
    return z;
  }
  const uEnv = (G, z) => { const f = clampN((z - G.h[3]) / Math.max(1e-6, G.H - G.h[3]), 0, 1); return G.cum + G.bu0 + (G.tuT - G.bu0) * f; };
  function caminoLocal(G) {
    const { A, H, h, uT } = G;
    const P = [[A / 2 + LC - 20, 0, HC], [A / 2 + 68, 0, HC], [A / 2 + 52, 0, 0], [uT[0] + ST * h[1] + 3, 0, 0]];
    for (let k = 0; k < 3; k++) {
      const z0 = h[k], z1 = h[k + 1];
      P.push([uT[k] + ST * (z1 - z0), 0, z0]); P.push([uT[k], 0, z1]);
      if (k < 2) P.push([uT[k + 1] + ST * (h[k + 2] - z1) + 2, 0, z1]);
    }
    let z = h[3];
    P.push([G.cum + G.bu0 + SEP + 2.5, 0, z]);
    const n = Math.max(3, Math.ceil((H - h[3]) / 6)), iZ = P.length;
    let lado = -1;
    P.push([uEnv(G, z) + SEP, lado * ZZ, z]);
    for (let j = 1; j <= n; j++) { z = h[3] + (H - h[3]) * j / n; lado = -lado; P.push([uEnv(G, z) + SEP, j < n ? lado * ZZ : 0, z]); }
    const iF = P.length - 1;
    P.push([G.cum + G.tuT - 1, 0, H]); P.push([G.cum, 0, H]);
    return { P, iZ, iF };
  }

  MAQ.PIEZAS.danta = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia, TAU = 2 * Math.PI;
      // ---- los tonos (todos del estilo)
      const cHoja = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(dia ? 0.78 : oscuro ? 1.25 : 0.9);
      const cHoja2 = tonos.bien.clone().lerp(tonos.campo, 0.55).multiplyScalar(dia ? 0.72 : oscuro ? 0.75 : 0.8);
      const cHueco = cHoja.clone().multiplyScalar(0.55);
      const cPiedra = tonos.muro.clone().lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 1.1 : 0.92);
      const cPiedra2 = cPiedra.clone().lerp(tonos.techo, 0.12).multiplyScalar(0.86);
      const cMusgo = tonos.verde.clone().lerp(tonos.campo2, 0.5).multiplyScalar(0.8);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 0.9 : 0.82);
      const cPasto = tonos.campo.clone().lerp(tonos.campo2, 0.4);
      const cSendero = tonos.arena.clone().lerp(cTierra, 0.5).multiplyScalar(1.05);
      const cCalz = tonos.arena.clone().lerp(tonos.muro, 0.45);
      const cMadera = (oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.5)).multiplyScalar(1.05);
      const cMadera2 = cMadera.clone().multiplyScalar(0.72);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.arena, 0.35);
      const cPalma = tonos.bien.clone().lerp(tonos.campo, 0.35).multiplyScalar(oscuro ? 0.85 : 0.82);
      const cAve = tonos.linea.clone().multiplyScalar(oscuro ? 1.4 : 0.55);
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const liso = (a, b, x) => { const v = clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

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
      const tubo = (acc, A, B, r, seg, col) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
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
      // una lámina (filas × columnas de puntos de la escena) con normales suaves y la luz horneada por vértice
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
      // los ejes de una lámina: paso fino cerca del centro y cada vez más grueso hacia afuera
      const ejes = (a, b, p0, k) => { const out = [0]; let x = 0; while (x < b) { x += p0 + k * x; out.push(Math.min(x, b)); }
        const neg = []; x = 0; while (x > a) { x -= p0 + k * -x; neg.push(Math.max(x, a)); } return neg.reverse().concat(out); };

      return piezas.map((p, np) => {
        const M = metros(1), H = p.alto_m, A = p.ancho_base_m, L = p.largo_base_m;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, base0 + h * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const G = geometria(H, A, L, p.templos_cima !== false), h3 = G.h[3];
        const hs = (u, v) => hS(G, u, v);

        // ================= la selva: qué cubre (1) y qué queda a la vista (0), y la altura del dosel
        const LIM = clamp(p.limpia, 0, 1), U0 = A / 2 + 4, Uend = G.cum + G.bu0, Ulim = U0 - LIM * (U0 - Uend);
        const CL0 = A / 2 - 4, CL1 = A / 2 + 78, CLV = 50;     // el claro del pie
        const lomas = [];
        for (let j = 0; j < clamp(p.horizonte_lomas | 0, 0, 4); j++)
          lomas.push({ u: -(A / 2 + 520 + 380 * hz(j, 1)), v: (hz(j, 2) - 0.5) * 1300 + (j - 1.5) * 260, r: 95 + 60 * hz(j, 3), h: 26 + 20 * hz(j, 4) });
        const jungla = (u, v) => {
          let z = 19 + 5 * ruido(u, v, 90, 11) + 3.6 * Math.pow(ruido(u, v, 13, 12), 1.4) + 1.6 * ruido(u, v, 6, 13);
          for (const l of lomas) { const d = Math.hypot(u - l.u, v - l.v); if (d < l.r) z += l.h * (1 - liso(0, l.r, d)); }
          if (u > CL1 && Math.abs(v) < WC + 8) z -= 3 * (1 - liso(WC - 2, WC + 6, Math.abs(v)));   // el surco de la calzada
          return z;
        };
        const cubre = (u, v, z) => {
          const av = Math.abs(v);
          let c = liso(0, 10, Math.max(CL0 - u, u - CL1, av - CLV) + 7 * (ruido(u, v, 22, 14) - 0.5));          // el claro
          c = Math.min(c, Math.max(liso(G.We + 3, G.We + 9, av), 1 - liso(Ulim - 8, Ulim, u)));                // la escalinata limpia
          c = Math.min(c, Math.max(liso(ZZ + 4, ZZ + 10, av), 1 - liso(G.cum - 4, G.cum, u), 1 - liso(h3 + 0.3, h3 + 2, z)));   // el zigzag
          c = Math.min(c, 1 - liso(H - G.dz * 1.15, H - G.dz * 0.7, z));                                       // la cumbre
          const alto = liso(h3 + 0.25 * (H - h3), h3 + 0.4 * (H - h3), z);                                      // parches de piedra arriba
          c = Math.min(c, 1 - alto * (1 - liso(0.42, 0.58, ruido(u, v, 16, 15))));
          return c;
        };
        const arbol = (u, v, z) => (15 + 5 * ruido(u, v, 20, 16) + 3 * ruido(u, v, 8, 17)) * (1 - 0.8 * liso(h3 + 0.15 * (H - h3), H - G.dz, z));
        const dosel = (u, v) => { const z = hs(u, v), c = cubre(u, v, z), zc = Math.max(jungla(u, v), z + arbol(u, v, z));
          return { z: z - 2.6 + (zc - z + 2.6) * c, s: z, c }; };
        const tonoDosel = (u, v, d) => {
          const g = ruido(u, v, 13, 12), n = ruido(u, v, 45, 18);
          const c = cHueco.clone().lerp(cHoja, liso(0.15, 0.6, g)).lerp(cHoja2, 0.45 * liso(0.55, 0.95, g) + 0.25 * n);
          return c.multiplyScalar(0.88 + 0.2 * ruido(u, v, 5, 19));
        };

        const nueva = () => malla.nueva(), mats = [];
        const poner = (acc, op, orden) => { const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };

        // ---- el dosel fino (sobre el sitio) y el grueso (hasta el horizonte)
        const IU0 = -A / 2 - 85, IU1 = CL1 + 85, IV = L / 2 + 85;
        const pasoI = Math.max(5, Math.sqrt((IU1 - IU0) * 2 * IV / 9000));
        const dI = nueva(), Pi = [], Ci = [];
        const nIu = Math.ceil((IU1 - IU0) / pasoI), nIv = Math.ceil(2 * IV / pasoI);
        for (let j = 0; j <= nIv; j++) {
          const v = -IV + 2 * IV * j / nIv, f = [], fc = [];
          for (let i = 0; i <= nIu; i++) { const u = IU0 + (IU1 - IU0) * i / nIu, d = dosel(u, v); f.push(E(u, v, d.z)); fc.push(tonoDosel(u, v, d)); }
          Pi.push(f); Ci.push(fc);
        }
        lamina(dI, Pi, Ci);
        // su faldón (el borde de la lámina fina baja 5 m: no se ve la costura con la gruesa)
        const fald = nueva();
        const filo = (pts) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]];
          cara(fald, [E(a[0], a[1], a[2] - 6), E(b[0], b[1], b[2] - 6), E(b[0], b[1], b[2]), E(a[0], a[1], a[2])], cHueco, null); } };
        const bordeI = (a, b, n, fu) => { const pts = []; for (let k = 0; k <= n; k++) { const [u, v] = fu(k / n); pts.push([u, v, dosel(u, v).z]); } filo(pts); };
        bordeI(0, 0, nIu, (f) => [IU0 + (IU1 - IU0) * f, -IV]); bordeI(0, 0, nIu, (f) => [IU0 + (IU1 - IU0) * f, IV]);
        bordeI(0, 0, nIv, (f) => [IU0, -IV + 2 * IV * f]); bordeI(0, 0, nIv, (f) => [IU1, -IV + 2 * IV * f]);

        const R = 1900, ejU = ejes(-R, R, 14, 0.035), ejV = ejes(-R, R, 14, 0.035), dO = nueva(), Po = [], Co = [];
        const dentro = (u, v) => u > IU0 + 40 && u < IU1 - 40 && Math.abs(v) < IV - 40;
        for (const v of ejV) {
          const f = [], fc = [];
          for (const u of ejU) {
            const borde = 1 - liso(R - 260, R, Math.max(Math.abs(u), Math.abs(v)));
            const z = dentro(u, v) ? -6 : jungla(u, v) * (0.35 + 0.65 * borde) - 0.6;
            f.push(E(u, v, z)); fc.push(tonoDosel(u, v, null).multiplyScalar(0.92 + 0.08 * borde));
          }
          Po.push(f); Co.push(fc);
        }
        lamina(dO, Po, Co);

        // ================= la piedra: cada cuerpo en bloques (solo las celdas que la selva no tapa)
        const piedra = nueva(), tapas = nueva();
        const visto = (pts) => pts.some(([u, v, z]) => dosel(u, v).z < z + 1.2);
        const tonoBloque = (u, v, z, k) => {
          const m = ruido(u, v + z * 3, 9, 20);
          return (hz(k, 21) < 0.5 ? cPiedra : cPiedra2).clone().multiplyScalar(0.8 + 0.28 * hz(k, 22)).lerp(cMusgo, 0.45 * liso(0.45, 0.9, m));
        };
        let kb = 0;
        // una cara inclinada: de la arista de abajo (a0 → a1) a la de arriba (b0 → b1), en bloques trabados
        const caraBloques = (a0, a1, b0, b1, out) => {
          const largo = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), alto = b0[2] - a0[2];
          const nf = Math.max(1, Math.round(alto / 1.4)), nc = Math.max(1, Math.round(largo / 3.6));
          const at = (s, f) => { const A0 = [a0[0] + (a1[0] - a0[0]) * s, a0[1] + (a1[1] - a0[1]) * s, a0[2]], B0 = [b0[0] + (b1[0] - b0[0]) * s, b0[1] + (b1[1] - b0[1]) * s, b0[2]];
            return [A0[0] + (B0[0] - A0[0]) * f, A0[1] + (B0[1] - A0[1]) * f, A0[2] + (B0[2] - A0[2]) * f]; };
          for (let i = 0; i < nf; i++) {
            const off = (i % 2) * 0.5, f0 = i / nf, f1 = (i + 1) / nf;
            for (let j = -1; j < nc; j++) {
              const s0 = clamp((j + off) / nc, 0, 1), s1 = clamp((j + 1 + off) / nc, 0, 1);
              if (s1 - s0 < 1e-4) continue;
              const P = [at(s0, f0), at(s1, f0), at(s1, f1), at(s0, f1)];
              kb++;
              if (!visto(P)) continue;
              const m = P.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4, a[2] + q[2] / 4], [0, 0, 0]);
              const c = tonoBloque(m[0], m[1], m[2], kb).multiplyScalar(i === nf - 1 ? 1.08 : 1);
              cara(piedra, P.map((q) => E(q[0], q[1], q[2])), c, out);
            }
          }
        };
        const tapa = (c) => {   // lo alto de un cuerpo: tierra y pasto en las plataformas, piedra en la central y las menores
          const n1 = Math.max(1, Math.round(2 * c.tu / 6)), n2 = Math.max(1, Math.round(2 * c.tv / 6));
          for (let i = 0; i < n1; i++) for (let j = 0; j < n2; j++) {
            const u0 = c.cu - c.tu + 2 * c.tu * i / n1, u1 = c.cu - c.tu + 2 * c.tu * (i + 1) / n1;
            const v0 = c.cv - c.tv + 2 * c.tv * j / n2, v1 = c.cv - c.tv + 2 * c.tv * (j + 1) / n2;
            const P = [[u0, v0, c.z1], [u1, v0, c.z1], [u1, v1, c.z1], [u0, v1, c.z1]];
            kb++;
            if (!visto(P)) continue;
            const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
            const col = c.k === "plataforma" ? cTierra.clone().lerp(cPasto, 0.5 + 0.4 * ruido(um, vm, 14, 23)).multiplyScalar(0.9 + 0.15 * hz(kb, 24))
              : tonoBloque(um, vm, c.z1, kb).multiplyScalar(1.06);
            cara(tapas, P.map((q) => E(q[0], q[1], q[2] + 0.02)), col, [0, 1, 0]);
          }
        };
        for (const c of G.C) {
          const { cu, cv, bu, bv, tu, tv, z0, z1 } = c;
          const o = [[cu + bu, cv - bv], [cu + bu, cv + bv], [cu - bu, cv + bv], [cu - bu, cv - bv]];
          const t = [[cu + tu, cv - tv], [cu + tu, cv + tv], [cu - tu, cv + tv], [cu - tu, cv - tv]];
          for (let k = 0; k < 4; k++) {
            const k1 = (k + 1) % 4, n = [[1, 0], [0, 1], [-1, 0], [0, -1]][k];
            const [nx, nz] = [n[0] * ux - n[1] * uy, -(n[0] * uy + n[1] * ux)];
            caraBloques([...o[k], z0], [...o[k1], z0], [...t[k], z1], [...t[k1], z1], [nx, 0.6, nz]);
          }
          tapa(c);
        }
        // las escalinatas de piedra: peldaños de 0.45 m en bloques, con sus alfardas
        const fU = [ux, 0, -uy];
        for (let k = 0; k < 3; k++) {
          const z0 = G.h[k], z1 = G.h[k + 1], uT = G.uT[k], n = Math.max(3, Math.round((z1 - z0) / 0.45)), rz = (z1 - z0) / n, ru = ST * rz, We = G.We;
          for (let i = 0; i < n; i++) {
            const uF = uT + ST * (z1 - z0) - i * ru, zt = z0 + (i + 1) * rz, zb = z0 + i * rz;
            const nb = 5;
            for (let b = 0; b < nb; b++) {
              const v0 = -We + 2 * We * b / nb, v1 = -We + 2 * We * (b + 1) / nb, kk = ++kb;
              if (!visto([[uF, v0, zt], [uF - ru, v1, zt]])) continue;
              const c = tonoBloque(uF, (v0 + v1) / 2, zt, kk);
              cara(piedra, [E(uF - ru, v0, zt), E(uF, v0, zt), E(uF, v1, zt), E(uF - ru, v1, zt)], c.clone().multiplyScalar(1.12), [0, 1, 0]);
              cara(piedra, [E(uF, v0, zb), E(uF, v1, zb), E(uF, v1, zt), E(uF, v0, zt)], c.clone().multiplyScalar(0.9), fU);
            }
          }
          for (const s of [-1, 1]) {   // la alfarda: un muro inclinado a cada lado, 0.6 m sobre los peldaños
            const vA = s * We, vB = s * (We + 1.6);
            for (let i = 0; i < n; i += 2) {
              const i1 = Math.min(n, i + 2), uA = uT + ST * (z1 - z0) - i * ru, uB = uT + ST * (z1 - z0) - i1 * ru, zA = z0 + i * rz + 0.6, zB = z0 + i1 * rz + 0.6, kk = ++kb;
              if (!visto([[uA, vB, zA], [uB, vB, zB]])) continue;
              const c = tonoBloque(uA, vB, zA, kk);
              cara(piedra, [E(uA, vA, zA), E(uB, vA, zB), E(uB, vB, zB), E(uA, vB, zA)], c, [0, 1, 0]);
              const lat = [-s * uy, 0, -s * ux];
              cara(piedra, [E(uA, vB, z0 + i * rz - 0.2), E(uB, vB, z0 + i1 * rz - 0.2), E(uB, vB, zB), E(uA, vB, zA)], c.clone().multiplyScalar(0.85), lat);
              cara(piedra, [E(uA, vA, z0 + i * rz), E(uB, vA, z0 + i1 * rz), E(uB, vA, zB), E(uA, vA, zA)], c.clone().multiplyScalar(0.8), [-lat[0], 0, -lat[2]]);
            }
          }
        }

        // ================= la escalera de madera en zigzag, la cerca de la cima y el mojón
        const mad = nueva();
        const { P: CAM, iZ, iF } = caminoLocal(G);
        const ANCHO = 0.55;
        for (let i = iZ; i < iF; i++) {
          const a = CAM[i], b = CAM[i + 1], du = b[0] - a[0], dv = b[1] - a[1], lh = Math.hypot(du, dv) || 1;
          const pu = -dv / lh, pv = du / lh;                    // a la izquierda del tramo
          const n = Math.max(4, Math.round((b[2] - a[2]) / 0.22));
          for (const s of [-1, 1])                              // los largueros
            tubo(mad, E(a[0] + pu * s * ANCHO, a[1] + pv * s * ANCHO, a[2] - 0.15), E(b[0] + pu * s * ANCHO, b[1] + pv * s * ANCHO, b[2] - 0.15), 0.09, 4, cMadera2);
          for (let k = 1; k < n; k++) {                         // los tablones
            const f = k / n, u = a[0] + du * f, v = a[1] + dv * f, z = a[2] + (b[2] - a[2]) * f, du2 = du / lh * 0.13, dv2 = dv / lh * 0.13;
            cara(mad, [E(u - du2 + pu * ANCHO, v - dv2 + pv * ANCHO, z), E(u + du2 + pu * ANCHO, v + dv2 + pv * ANCHO, z),
              E(u + du2 - pu * ANCHO, v + dv2 - pv * ANCHO, z), E(u - du2 - pu * ANCHO, v - dv2 - pv * ANCHO, z)], cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(i * 50 + k, 30)), [0, 1, 0]);
          }
          const np2 = Math.max(2, Math.round(lh / 1.8));         // postes y pasamanos a los dos lados
          for (const s of [-1, 1]) {
            for (let k = 0; k <= np2; k++) {
              const f = k / np2, u = a[0] + du * f + pu * s * (ANCHO + 0.05), v = a[1] + dv * f + pv * s * (ANCHO + 0.05), z = a[2] + (b[2] - a[2]) * f;
              tubo(mad, E(u, v, z - 0.2), E(u, v, z + 1.0), 0.05, 4, cMadera2);
            }
            tubo(mad, E(a[0] + pu * s * (ANCHO + 0.05), a[1] + pv * s * (ANCHO + 0.05), a[2] + 1.0), E(b[0] + pu * s * (ANCHO + 0.05), b[1] + pv * s * (ANCHO + 0.05), b[2] + 1.0), 0.045, 4, cMadera);
          }
          // el descanso en b: tablado, postes que bajan a la piedra y una tornapunta contra la cara
          const zs = hs(b[0], b[1]);
          for (const [eu, ev] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]])
            tubo(mad, E(b[0] + eu, b[1] + ev, Math.min(b[2] - 0.2, Math.max(zs, b[2] - 7))), E(b[0] + eu, b[1] + ev, b[2] + (eu > 0 ? 1.0 : -0.05)), 0.07, 4, cMadera2);
          cara(mad, [E(b[0] - 0.9, b[1] - 0.9, b[2] - 0.05), E(b[0] + 0.9, b[1] - 0.9, b[2] - 0.05), E(b[0] + 0.9, b[1] + 0.9, b[2] - 0.05), E(b[0] - 0.9, b[1] + 0.9, b[2] - 0.05)], cMadera, [0, 1, 0]);
          tubo(mad, E(b[0] - 0.6, b[1], b[2] - 0.3), E(b[0] - SEP - 1.2, b[1], b[2] - 2.6), 0.06, 4, cMadera2);
        }
        // la cerca de la cima, contra el precipicio del frente (con el paso de la escalera) y el mojón en la roca
        {
          const uc = G.cum + G.tuT - 0.35, nv = Math.max(4, Math.round(2 * G.tvT / 1.6));
          for (let k = 0; k <= nv; k++) { const v = -G.tvT + 0.4 + (2 * G.tvT - 0.8) * k / nv; if (Math.abs(v) < 0.9) continue; tubo(mad, E(uc, v, H - 0.1), E(uc, v, H + 1.1), 0.05, 5, cMadera2); }
          for (const s of [-1, 1]) for (const zz of [0.55, 1.08])
            tubo(mad, E(uc, s * 0.9, H + zz), E(uc, s * (G.tvT - 0.4), H + zz), 0.035, 4, cMadera);
          tubo(mad, E(G.cum - 1.6, 1.4, H - 0.05), E(G.cum - 1.6, 1.4, H + 0.3), 0.16, 12, cPiedra.clone().lerp(tonos.pavimento, 0.5));
        }

        // ================= el claro del pie, la calzada, piedras caídas, palmas, árboles de orilla y emergentes
        const claro = nueva(), veg = nueva();
        {
          const nu = 36, nv = 44, Pc = [], Cc = [];
          for (let j = 0; j <= nv; j++) {
            const v = -CLV - 16 + (2 * CLV + 32) * j / nv, f = [], fc = [];
            for (let i = 0; i <= nu; i++) {
              const u = A / 2 - 14 + (CL1 - A / 2 + 30) * i / nu, enC = Math.abs(v) < 2.2 && u > A / 2 + 2;
              f.push(E(u, v, 0.08)); fc.push((enC ? cSendero : cTierra.clone().lerp(cPasto, 0.45 + 0.5 * ruido(u, v, 9, 25))).clone().multiplyScalar(0.88 + 0.18 * ruido(u, v, 3, 26)));
            }
            Pc.push(f); Cc.push(fc);
          }
          lamina(claro, Pc, Cc);
        }
        // la calzada: berma recta de piedra y tierra con su sendero al centro (bajo la selva, donde no se ve, no se dibuja)
        {
          const u0 = A / 2 + 52, u1 = A / 2 + 68;
          const alto = (u) => (u <= u0 ? 0 : u >= u1 ? HC : HC * (u - u0) / (u1 - u0));
          for (let u = u0; u < 1800; u += 10) {
            const uB = u + 10, zA = alto(u), zB = alto(uB), kk = ++kb;
            if (!visto([[u, 0, zA + 0.3], [uB, WC, zB + 0.3], [uB, -WC, zB + 0.3]])) continue;
            for (const [v0, v1, c] of [[-WC + 1, -1.3, cCalz], [-1.3, 1.3, cSendero], [1.3, WC - 1, cCalz]])
              cara(claro, [E(u, v0, zA + 0.1), E(uB, v0, zB + 0.1), E(uB, v1, zB + 0.1), E(u, v1, zA + 0.1)], c.clone().multiplyScalar(0.9 + 0.15 * hz(kk, 31)), [0, 1, 0]);
            for (const s of [-1, 1]) {
              const lat = [-s * uy, 0.5, -s * ux];
              cara(claro, [E(u, s * (WC - 1), zA + 0.1), E(uB, s * (WC - 1), zB + 0.1), E(uB, s * (WC + 2 * HC), 0), E(u, s * (WC + 2 * HC), 0)], cCalz.clone().lerp(cPasto, 0.35).multiplyScalar(0.85), lat);
            }
          }
        }
        // piedras caídas al pie (bloques de caliza sueltos)
        for (let k = 0; k < 16; k++) {
          const u = A / 2 + 3 + 16 * hz(k, 40), s = hz(k, 41) < 0.5 ? -1 : 1, v = s * (G.We + 3 + 22 * hz(k, 42)), a = 0.6 + 0.6 * hz(k, 43);
          gema(veg, E(u, v, 0.25 * a), 1.0 * a * M, 0.55 * a * M, 0.8 * a * M, TAU * hz(k, 44), tonoBloque(u, v, 0, k + 900));
        }
        // palmas en la orilla del claro
        const palma = (u, v, k) => {
          const z0 = hs(u, v), al = 7 + 5 * hz(k, 50), lean = 0.12 * (hz(k, 51) - 0.5), P = E(u, v, z0 - 0.2), T = E(u + lean * al, v + lean * al * 0.5, z0 + al);
          tubo(veg, P, T, 0.2, 7, cTronco);
          for (let j = 0; j < 8; j++) { const an = TAU * j / 8 + hz(k, 52), Lh = 2.8 + 0.6 * hz(k, 53 + j);
            gema(veg, [T[0] + Math.cos(an) * Lh * 0.75 * M, T[1] - 0.45 * M, T[2] + Math.sin(an) * Lh * 0.75 * M], Lh * M, 0.12 * M, 0.42 * M, -an,
              cPalma.clone().multiplyScalar(0.85 + 0.3 * hz(k, 61 + j))); }
        };
        // un árbol de la orilla: tronco alto a la vista y copa en grumos que se junta con el dosel
        const arbolOrilla = (u, v, k) => {
          const z0 = hs(u, v), top = dosel(u, v).z, al = Math.max(10, top - z0 - 2), P = E(u, v, z0 - 0.3), T = E(u, v, z0 + al);
          tubo(veg, P, T, 0.35 + 0.2 * hz(k, 70), 7, cTronco.clone().multiplyScalar(0.9 + 0.2 * hz(k, 71)));
          for (let j = 0; j < 4; j++) { const an = TAU * (j / 4 + hz(k, 72)), rr = j ? 3.2 : 0;
            gema(veg, [T[0] + Math.cos(an) * rr * M, T[1] + (j ? -0.5 : 1.2) * M, T[2] + Math.sin(an) * rr * M], 4.6 * M, 2.4 * M, 4.2 * M, an, cHoja.clone().lerp(cHoja2, 0.3 * hz(k, 73 + j)).multiplyScalar(0.9 + 0.2 * hz(k, 77 + j))); }
          for (let j = 0; j < 2; j++)   // matas al pie
            gema(veg, E(u + 2 * (hz(k, 80 + j) - 0.5), v + 2 * (hz(k, 82 + j) - 0.5), z0 + 0.5), 1.2 * M, 0.9 * M, 1.1 * M, TAU * hz(k, 84 + j), cMusgo.clone().multiplyScalar(1.1));
        };
        let nPal = 0, nOr = 0;
        for (let k = 0; k < 260 && (nPal < 12 || nOr < 34); k++) {
          const lado = hz(k, 90);
          let u, v;
          if (lado < 0.6) { v = (hz(k, 91) < 0.5 ? -1 : 1) * (CLV - 1 + 9 * hz(k, 92)); u = A / 2 + 4 + (CL1 - A / 2 - 4) * hz(k, 93); }
          else { u = CL1 - 1 + 9 * hz(k, 92); v = (hz(k, 91) - 0.5) * 2 * CLV; if (Math.abs(v) < WC + 3) continue; }
          const pal = hz(k, 94) < 0.32;
          if (pal && nPal < 12) { palma(u - (lado < 0.6 ? 0 : 6), v * (lado < 0.6 ? 0.9 : 1), k); nPal++; }
          else if (!pal && nOr < 34) { arbolOrilla(u, v, k); nOr++; }
        }
        // emergentes: copas que sobresalen del dosel (no en lo limpio)
        for (let k = 0, ne = 0; k < 900 && ne < 190; k++) {
          const rad = 60 + 900 * Math.pow(hz(k, 100), 1.3), an = TAU * hz(k, 101), u = rad * Math.cos(an), v = rad * Math.sin(an);
          const d = dosel(u, v);
          if (d.c < 0.95 || ruido(u, v, 60, 102) < 0.35) continue;
          const T = E(u, v, d.z + 1.5), s = 1 + 0.5 * hz(k, 103), c0 = cHoja2.clone().lerp(cHoja, 0.4 * hz(k, 104)).multiplyScalar(1.05);
          for (let j = 0; j < 3; j++) { const a2 = TAU * (j / 3 + hz(k, 105)), rr = j ? 3.4 * s : 0;
            gema(veg, [T[0] + Math.cos(a2) * rr * M, T[1] + (j ? 0 : 1.6 * s) * M, T[2] + Math.sin(a2) * rr * M], 5.2 * s * M, 2.6 * s * M, 4.8 * s * M, a2, c0.clone().multiplyScalar(0.9 + 0.2 * hz(k, 106 + j))); }
          ne++;
        }
        // matas sobre lo limpio de la piedra (no se talaron todos los árboles: lo alto conserva arbustos)
        for (let k = 0; k < 220; k++) {
          const u = G.cum - G.bu0 + 2 * G.bu0 * hz(k, 110), v = (hz(k, 111) - 0.5) * 2 * G.bv0, z = hs(u, v), d = dosel(u, v);
          if (z < h3 + 1 || d.c > 0.6 || Math.abs(v) < 2.5 && u > G.cum || z > H - 0.3) continue;
          gema(veg, E(u, v, z + 0.5), 1.1 * M, 0.9 * M, 1.0 * M, TAU * hz(k, 112), cMusgo.clone().lerp(cHoja2, 0.4).multiplyScalar(0.9 + 0.25 * hz(k, 113)));
        }

        // ================= las mallas fijas
        poner(dO, {}, 1);
        poner(claro, { desfase: 1 }, 2);
        poner(piedra, {}, 2);
        poner(tapas, { desfase: 1 }, 2);
        poner(dI, {}, 2);
        poner(fald, {}, 2);
        poner(mad, {}, 3);
        poner(veg, {}, 3);

        // ================= el camino (3D) para la gente propia: s → (u, v, z) y su dirección
        const SS = [0];
        for (let i = 1; i < CAM.length; i++) { const a = CAM[i - 1], b = CAM[i]; SS.push(SS[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
        const enS = (s) => {
          const ss = clamp(s, 0, SS[SS.length - 1]); let i = 1; while (i < SS.length - 1 && SS[i] < ss) i++;
          const a = CAM[i - 1], b = CAM[i], f = (ss - SS[i - 1]) / Math.max(1e-6, SS[i] - SS[i - 1]);
          return { u: a[0] + (b[0] - a[0]) * f, v: a[1] + (b[1] - a[1]) * f, z: a[2] + (b[2] - a[2]) * f, du: b[0] - a[0], dv: b[1] - a[1] };
        };
        // los visitantes: 0 sube el zigzag, 1 mira desde la cima, 2 el guarda en el pie, 3 sube la escalinata de piedra,
        // 4 llega por la calzada, 5 otro en la cima
        const ROLES = ["zigzag", "cima", "guarda", "piedra", "calzada", "cima2"].slice(0, clamp(p.personas | 0, 0, 6));
        const camisas = [tonos.secundario.clone().multiplyScalar(0.85), tonos.arena.clone(), tonos.pavimento.clone().lerp(tonos.verde, 0.4), tonos.techo.clone().multiplyScalar(0.9), tonos.muro.clone(), tonos.secundario.clone().lerp(tonos.arena, 0.5)];
        const Send = SS[iF], sZ = SS[iZ] + 2, sP = SS[3] + 5;
        const papel = ROLES.map((ro) => {
          if (ro === "zigzag") return { mueve: true, s0: sZ + 4, v: 0.32, hasta: Send - 1 };
          if (ro === "piedra") return { mueve: true, s0: sP, v: 0.45, hasta: SS[iZ] - 2 };
          if (ro === "calzada") return { mueve: true, s0: 25, v: 0.9, hasta: SS[3] - 4 };
          if (ro === "cima") return { fijo: [G.cum - 1.5, -2.6, H], mira: [-1, 0.25] };
          if (ro === "cima2") return { fijo: [G.cum - 0.2, 2.8, H], mira: [-0.6, -0.8], habla: true };
          return { fijo: [A / 2 + 27, 7, 0], mira: [0.2, -1], guarda: true };
        });
        const corre = (pp, t) => clamp(pp.s0 + pp.v * t, 0, pp.hasta);
        const flP = ROLES.length ? ctx.flota("persona", ROLES.length, { tamano: 1, lev: 0, orden: 6, semilla: p.semilla % 991,
          color: (i) => camisas[i % camisas.length],
          pose: (i, t) => { const pp = papel[i]; if (!pp) return "de_pie";
            if (pp.mueve) return { nombre: pp.s0 + pp.v * t < pp.hasta ? "caminar" : "de_pie", mochila: 1 };
            if (pp.guarda) return { nombre: "gesticular", periodo: 4.2, fase: 0.3 };
            return { nombre: pp.habla ? "hablar" : "de_pie", mochila: 1 }; } }) : null;

        // las aves (de día) y las luces (de noche: linternas de los que suben, el farol del guarda, luciérnagas)
        const geoAve = (() => { const acc = nueva();
          gema(acc, [0, 0, 0], 0.5, 0.15, 0.15, 0, cAve);
          for (const z of [-1, 1]) cara(acc, [[0.2, 0, 0], [-0.25, 0, 0], [-0.4, 0.2, z * 1.1], [0.05, 0.2, z * 1.1]], cAve, [0, 1, 0]);
          for (const z of [-1, 1]) cara(acc, [[0.05, 0.2, z * 1.1], [-0.4, 0.2, z * 1.1], [-0.48, 0.32, z * 1.9], [-0.14, 0.32, z * 1.95]], cAve, [0, 1, 0]);
          return malla.geometria(acc); })();
        const matMov = malla.material(); mats.push(matMov);
        const aves = noche ? [] : [0, 1, 2, 3].map((j) => { const m = new THREE.Mesh(geoAve, matMov); m.frustumCulled = false; m.renderOrder = 4; m.rotation.order = "YXZ"; m.scale.setScalar(M * 1.7); scene.add(m);
          return { m, R: 30 + 25 * hz(j, 120), f: TAU * hz(j, 121), w: 0.16 + 0.05 * hz(j, 122), h: H + 14 + 9 * j, cu: G.cum + 40 * (hz(j, 123) - 0.3), cv: 120 * (hz(j, 124) - 0.5) }; });
        let gP = null, matP = null, aK = null, NF = 0;
        const linternas = ROLES.map((ro, i) => (papel[i].mueve ? i : -1)).filter((i) => i >= 0);
        if (noche) {
          NF = 46;
          const N = 1 + linternas.length + NF, pos = new Float32Array(N * 3); aK = new Float32Array(N);
          for (let i = 0; i < NF; i++) {
            const u = A / 2 + 4 + (CL1 - A / 2) * hz(i, 130), v = (hz(i, 131) - 0.5) * 2 * (CLV + 6);
            pos.set(E(u, v, 0.6 + 2.5 * hz(i, 132)), (1 + linternas.length + i) * 3);
          }
          pos.set(E(A / 2 + 27.6, 7.8, 1.2), 0);
          gP = new THREE.BufferGeometry(); gP.setAttribute("position", new THREE.BufferAttribute(pos, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
          matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: lin(COL.luces) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "attribute float aK; uniform float uPx, uTam; varying float vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK > 0.0 ? clamp((aK > 1.5 ? 2.4 : 0.5) * uTam * uPx / max(1e-3, -mv.z), 1.5, 26.0) : 0.0; }",
            fragmentShader: "uniform vec3 cA; varying float vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); float a = min(vK, 1.0) * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
          const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        }
        return { id: p.id, mats, M, ux, uy, W2, E, base0, enS, papel, corre, flP, aves, gP, matP, aK, NF, linternas, guardaEn: ROLES.indexOf("guarda") };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.4 * kb;
        const dir = (du, dv) => { const l = Math.hypot(du, dv) || 1; return [(du * s.ux - dv * s.uy) / l, (du * s.uy + dv * s.ux) / l]; };
        const donde = [];
        if (s.flP) {
          s.papel.forEach((pp, i) => {
            let u, v, z, d, vel = 0;
            if (pp.mueve) {
              const sv = s.corre(pp, t), q = s.enS(sv); u = q.u; v = q.v; z = q.z; d = dir(q.du, q.dv);
              vel = pp.s0 + pp.v * t < pp.hasta ? pp.v : 0;
            } else { [u, v, z] = pp.fijo; d = dir(pp.mira[0], pp.mira[1]); }
            const [x, y] = s.W2(u, v);
            donde[i] = [x, s.base0 + z * s.M, -y];
            s.flP.poner(i, x, y, d[0], d[1], 1, 0, vel, { z: s.base0 + z * s.M });
          });
          s.flP.listo();
        }
        for (const Av of s.aves) {
          const a = Av.f + Av.w * t, u = Av.cu + Av.R * Math.cos(a), v = Av.cv + Av.R * Math.sin(a), P = s.E(u, v, Av.h);
          Av.m.position.set(P[0], P[1], P[2]);
          const du = -Math.sin(a), dv = Math.cos(a);
          Av.m.rotation.y = Math.atan2(du * s.uy + dv * s.ux, du * s.ux - dv * s.uy);
          Av.m.rotation.x = -0.3;
          Av.m.rotation.z = 0.08 * Math.sin(1.3 * t + Av.f);
        }
        if (s.gP) {
          const P = s.gP.attributes.position;
          s.aK[0] = s.guardaEn >= 0 ? 2 * (0.92 + 0.08 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1)) : 0;
          s.linternas.forEach((i, j) => { const w = donde[i]; if (w) { P.setXYZ(1 + j, w[0], w[1] + 1.65 * s.M, w[2]); s.aK[1 + j] = 2; } });
          P.needsUpdate = true;
          const o = 1 + s.linternas.length;
          for (let i = 0; i < s.NF; i++) { const w = 1.3 + 0.9 * ctx.hash(i, 180), f = 2 * Math.PI * ctx.hash(i, 181); s.aK[o + i] = Math.pow(Math.max(0, Math.sin(w * t + f)), 6); }
          s.gP.attributes.aK.needsUpdate = true;
          s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
