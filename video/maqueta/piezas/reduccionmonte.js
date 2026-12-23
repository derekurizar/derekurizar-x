// Pieza «reduccionmonte» (ficha: reduccionmonte.json; reglas: scripts/maqueta_tipos/reduccionmonte.py): el altiplano
// disperso de mediados del siglo XVI, genérico y sin lugar real. Centrada en `lugar` y orientada por `rumbo` (u: hacia el
// llano; v: a su izquierda). METROS × `tamano`.
// - EL MONTE: laderas que suben detrás de un llano (el relieve lo publica la pieza: `_alturas`), lomas y `barrancos` con
//   su fondo de roca y piedras sueltas (nada de cuevas: solo roca); pinos y encinos genéricos, matas.
// - LOS RANCHOS: `ranchos` casas pequeñas y genéricas (sin afirmar material: paredes lisas de un tono de tierra, techo a
//   dos aguas de un tono neutro), cada una sobre su terraza apisonada, con su puerta, su fogón de tres piedras con comal,
//   ceniza, leña y humo, un cántaro y su milpa al lado; unas milpas más, apartadas, lejos de todo.
// - LAS VEREDAS: tres troncales que bajan por los lomos hasta el llano, un ramal de cada rancho y la de los frailes.
// - EL LLANO: tierra apisonada que se vuelve zacate; con `estacas`, una hilera de estacas en cuadro (no verificado).
// - CON VIDA (seek puro; las fases mandan): antes, cada familia en su rancho (la mujer en cuclillas junto al fogón, el
//   hombre en la milpa, los niños junto a la puerta); fase «llegan»: `frailes` (hábito sobrio y liso, sin orden) suben por
//   su vereda hasta el encuentro; fase «juntar»: las familias salen con sus bultos, una tras otra, bajan en columnas por las
//   troncales y se quedan en el llano; los frailes bajan delante; con `apagar_fogones`, el humo de cada rancho se apaga
//   cuando su familia sale (de noche, también la brasa y la luz de la puerta). La gente es `persona` y `mujer` (genéricas,
//   sin traje de un pueblo: la biblioteca no tiene gente del siglo XVI).
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto. Publica MAQ.REDUCCIONMONTE.piezas[id].
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const BASE = 0.12, U0 = -200, U1 = 125, V0 = -155, V1 = 155, BORDE = 40;
  const BARR_V = [-30, 32, -92, 88], TRONCO_V = [-60, 0, 60], LLANO = [76, 0];
  const ENTRADA = [[124, 10], [98, 7], [72, 3], [54, 0]], ENCUENTRO_D = 78;
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const barrV = (i, u) => BARR_V[i] + 7 * Math.sin(u / 31 + 2 * i);
  const barrW = (d) => 5 + 0.06 * Math.max(0, d);
  const troncoV = (i, u) => TRONCO_V[i] + 5 * Math.sin(u / 27 + i);
  const tronco = (i) => { const p = []; for (let u = -120; u < 44; u += 4) p.push([u, troncoV(i, u)]); p.push([50, TRONCO_V[i] * 0.55], [58, TRONCO_V[i] * 0.35]); return p; };
  const rutaFrailes = () => { const uE = BORDE - ENCUENTRO_D, p = ENTRADA.map((q) => q.slice()); for (let u = 40; u > Math.trunc(uE) - 1; u -= 4) p.push([u, troncoV(1, u)]); return p; };
  const polil = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const dPol = (u, v, pts) => {
    let d = 1e9;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = pts[i], [c, e] = pts[i + 1], du = c - a, dv = e - b, l2 = du * du + dv * dv || 1;
      const f = Math.max(0, Math.min(1, ((u - a) * du + (v - b) * dv) / l2));
      d = Math.min(d, Math.hypot(u - a - du * f, v - b - dv * f));
    }
    return d;
  };
  const remuestra = (pts, paso) => {
    const P = polil(pts), n = Math.max(1, Math.round(P.L / paso)), out = [];
    for (let i = 0; i <= n; i++) { const q = enPol(P, P.L * i / n); out.push([q[0], q[1]]); }
    return out;
  };
  const NFOG = 32;
  const PUB = MAQ.REDUCCIONMONTE = MAQ.REDUCCIONMONTE || { piezas: {} };
  Object.assign(PUB, { BORDE, LLANO, barrV, barrW, troncoV, tronco, rutaFrailes });

  MAQ.PIEZAS.reduccionmonte = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.95 : 0.82);
      const cApis = tonos.calle.clone().lerp(cTierra, 0.6).multiplyScalar(oscuro ? 1.0 : 0.94);
      const cZacate = tonos.campo.clone().lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cMonte = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.1 : 0.8);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.45), cRocaB = cRoca.clone().lerp(cTierra, 0.35).multiplyScalar(0.8);
      const cVereda = tonos.calle.clone().lerp(cTierra, 0.35).multiplyScalar(oscuro ? 1.05 : 1.02);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      // la casa genérica (sin afirmar material): paredes de un tono de tierra parejo, techo de un tono neutro
      const cMuro = tonos.muro.clone().lerp(lin(COL.tierra_media), 0.45).lerp(tonos.arena, 0.12);
      const cTecho = (dia ? lin(COL.tierra_alta) : lin(COL.tierra_media)).lerp(tonos.muro, 0.45).lerp(tonos.linea, 0.12).multiplyScalar(oscuro ? 0.85 : 0.8);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cPino = cCopa.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.85);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cMata = tonos.verde.clone().lerp(tonos.campo2, 0.4).lerp(lin(COL.tierra_alta), 0.22).multiplyScalar(oscuro ? 1.1 : 0.78);
      const cMilpa = tonos.verde.clone().lerp(tonos.campo, 0.3).multiplyScalar(oscuro ? 1.35 : 0.95);
      const cEspiga = lin(COL.tierra_alta).lerp(tonos.arena, 0.4);
      const cSurco = cTierra.clone().multiplyScalar(0.78);
      const cCeniza = tonos.muro.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.8);
      const cTinta = tonos.asfalto.clone().multiplyScalar(0.35);
      const cBarro = tonos.mal.clone().lerp(lin(COL.tierra_media), 0.65);
      const cSaco = lin(COL.tierra_alta).lerp(tonos.arena, 0.5).multiplyScalar(0.9);
      const cHabito = tonos.muro.clone().lerp(tonos.asfalto, 0.55).lerp(lin(COL.tierra_media), 0.15).multiplyScalar(oscuro ? 1.1 : 0.62);
      const cCordon = lin(COL.costa).lerp(tonos.arena, 0.4).multiplyScalar(0.85);
      const cLuz = lin(COL.luces), cHumo = tonos.muro.clone().lerp(lin(COL.costa), 0.5);
      const ROPA = [lin(COL.costa).lerp(tonos.arena, 0.35), lin(COL.costa).lerp(tonos.muro, 0.5), lin(COL.tierra_alta).lerp(tonos.arena, 0.5),
        tonos.muro.clone().lerp(lin(COL.tierra_media), 0.35), lin(COL.costa).lerp(lin(COL.tierra_alta), 0.4)];
      const FALDA = [tonos.linea.clone().lerp(tonos.muro, 0.35), lin(COL.tierra_media).lerp(tonos.linea, 0.45), tonos.muro.clone().lerp(tonos.asfalto, 0.4)];
      const neg = (d) => [-d[0], -d[1], -d[2]], UP = [0, 1, 0];

      // ---- caras con la luz horneada (las mismas ayudas que cabildoranchos)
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
      const disco = (acc, C, r, seg, col, abajo) => {
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, P0 = [C[0] + r * Math.cos(a0), C[1], C[2] + r * Math.sin(a0)], P1 = [C[0] + r * Math.cos(a1), C[1], C[2] + r * Math.sin(a1)];
          cara(acc, [C, P0, P1, P1], col, abajo ? [0, -1, 0] : UP);
        }
      };
      const cono = (acc, P, r, h, seg, col) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          cara(acc, [[P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)], T, T], col, [Math.cos(am), r / Math.max(1e-6, Math.abs(h)), Math.sin(am)]);
        }
      };
      const gema = (acc, tri, P, rx, ry, rz, rot, col, plana = 0) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
        for (let i = 0; i < tri.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * rx, y = tri[i + j + 1] * ry, z = tri[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1;
          cc.copy(col).multiplyScalar(plana + (1 - plana) * sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const nb = clamp(p.barrancos | 0, 1, 4);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const alt = (u, v) => { const [x, y] = W2(u, v); return ctx.altura(x, y); };
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.altura(x, y) + h * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const gB = (u, v) => { const d = BORDE - u; if (d <= 0) return 0; let g = 0; for (let i = 0; i < nb; i++) g = Math.max(g, Math.exp(-(((v - barrV(i, u)) / barrW(d)) ** 2))); return g * lisa(4, 24, d); };
        // el marco de un edificio sobre su terraza: s a lo largo de `ang` (radianes, plano local), t a su izquierda; y0 = la terraza
        const marco = (cu, cv, ang, y0) => {
          const a = ang + r, ax = Math.cos(a), ay = Math.sin(a), [cx, cy] = W2(cu, cv);
          const F = (s, t, y) => [cx + (ax * s - ay * t) * M, y0 + y * M, -(cy + (ay * s + ax * t) * M)];
          const P2 = (s, t) => [cx + (ax * s - ay * t) * M, cy + (ay * s + ax * t) * M];
          const D = (ds, dt) => [ax * ds - ay * dt, ay * ds + ax * dt];
          return { F, P2, D, S: [ax, 0, -ay], T: [-ay, 0, -ax] };
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), sendas = malla.nueva(), muros = malla.nueva(), techos = malla.nueva(), solido = malla.nueva();
        const veg = malla.nueva(), milpas = malla.nueva(), huecos = malla.nueva(), rocas = malla.nueva();

        // ================= las veredas: tres troncales, la de los frailes y (abajo) un ramal por rancho
        const troncos = [0, 1, 2].map((i) => tronco(i));
        const rFr = rutaFrailes();

        // ================= los ranchos: dónde cae cada uno (en ladera, lejos de los barrancos, de las troncales y de los demás)
        const nR = clamp(p.ranchos | 0, 1, 30), ranchos = [];
        for (const sep of [20, 14, 10]) {
          for (let i = 0; i < 900 && ranchos.length < nR; i++) {
            const k = 50 + i * 3 + sep * 1000, d = 24 + 122 * hz(k, 1), v = -118 + 236 * hz(k, 2), u = BORDE - d;
            let mal = false;
            for (let b = 0; b < nb && !mal; b++) if (Math.abs(v - barrV(b, u)) < barrW(d) * 1.5 + 6) mal = true;
            for (let t = 0; t < 3 && !mal; t++) if (Math.abs(v - troncoV(t, u)) < 9) mal = true;
            if (mal || ranchos.some((q) => Math.hypot(q.u - u, q.v - v) < sep)) continue;
            ranchos.push({ u, v, d, k: 300 + ranchos.length * 37 });
          }
        }
        const hogares = ranchos.map((q, j) => {
          const { u: cu, v: cv, k } = q;
          const ang = -Math.PI / 2 + (hz(k, 5) - 0.5) * 0.7;                 // el frente (t+) mira ladera abajo, hacia el llano
          const L = 2.1 + 0.6 * hz(k, 2), Wd = 1.6 + 0.35 * hz(k, 3), hw = 2.0 + 0.25 * hz(k, 4);
          const ca = Math.cos(ang), sa = Math.sin(ang), loc = (s, t) => [cu + ca * s - sa * t, cv + sa * s + ca * t];
          let y0 = 0, ymx = -1e9;                                          // la terraza: cortada en la ladera (media) y rellena abajo
          for (const s of [-L - 1.2, 0, L + 1.2]) for (const t of [-Wd - 1, 0, Wd + 2.4]) { const h = alt(...loc(s, t)); y0 += h / 9; ymx = Math.max(ymx, h); }
          y0 = Math.max(y0, ymx - 0.9 * M) + 0.06 * M;
          const sD = (hz(k, 10) - 0.5) * (L - 1.0), sF = sD + (hz(k, 11) < 0.5 ? -1.7 : 1.7);
          const B = marco(cu, cv, ang, y0);
          const lado = hz(k, 12) < 0.5 ? 1 : -1;
          const milpa = [cu + 3 + 4 * hz(k, 13), cv + lado * (L + 9 + 3 * hz(k, 14))];
          return { j, k, cu, cv, ang, L, Wd, hw, y0, sD, sF, B, loc, puerta: loc(sD, Wd + 1.3), fogon: loc(sF, Wd + 1.5), milpa };
        });
        // el ramal de cada rancho: de la puerta a la troncal más cercana, un poco ladera abajo
        hogares.forEach((q) => {
          let best = 0, dm = 1e9;
          for (let t = 0; t < 3; t++) { const dd = Math.abs(q.puerta[1] - troncoV(t, q.puerta[0])); if (dd < dm) { dm = dd; best = t; } }
          const T = troncos[best];
          let ki = 0; for (let i = 0; i < T.length; i++) if (T[i][0] <= q.puerta[0] + 6) ki = i;
          ki = Math.min(T.length - 3, ki + 1);
          const J = T[ki], m = [(q.puerta[0] + J[0]) / 2 + (hz(q.k, 15) - 0.5) * 4, (q.puerta[1] + J[1]) / 2 + (hz(q.k, 16) - 0.5) * 4];
          q.tronco = best; q.ki = ki; q.ramal = [q.puerta, m, J];
        });

        // ================= el suelo: la malla del relieve (llano apisonado → zacate → monte; barrancos de roca y tierra)
        {
          const paso = 3, NU = Math.ceil((U1 - U0) / paso), NV = Math.ceil((V1 - V0) / paso), q0 = suelo.pos.length / 3, e = 1.5 * M;
          for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
            const u = U0 + i * paso, v = V0 + j * paso, [x, y] = W2(u, v), h = ctx.altura(x, y);
            const hx = (ctx.altura(x + e, y) - ctx.altura(x - e, y)) / (2 * e), hy = (ctx.altura(x, y + e) - ctx.altura(x, y - e)) / (2 * e);
            const n = Math.hypot(hx, 1, hy), l = sombra(-hx / n, 1 / n, hy / n), d = BORDE - u, n1 = ruido(u, v, 17, 3), n2 = ruido(u, v, 5, 4);
            if (d <= 0) {
              const rl = Math.hypot((u - LLANO[0]) / 46, (v - LLANO[1]) / 62);
              c.copy(cApis).lerp(cZacate, p.llano ? clamp(lisa(0.4, 0.95, rl) + 0.35 * (n1 - 0.5), 0, 1) : 1);
            } else {
              c.copy(cZacate).lerp(cMonte, clamp(lisa(6, 90, d) * 0.65 + (n1 - 0.5) * 0.9, 0, 1));
              c.lerp(cTierra, lisa(0.5, 1.1, Math.hypot(hx, hy)) * 0.6);
              c.lerp(cRocaB, gB(u, v) * 0.8);
            }
            c.multiplyScalar(0.9 + 0.16 * n2);
            suelo.pos.push(x, h + 0.02 * M, -y); suelo.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
            const a = q0 + i * (NV + 1) + j, b = a + 1, d = a + NV + 1, f = d + 1;
            suelo.idx.push(a, b, d, b, f, d);
          }
        }
        // ---- franjas de suelo a lo largo de una polilínea (veredas), pegadas al relieve
        const franja = (acc, pts, w, col, lev, k) => {
          const n = pts.length, L = [], R = [];
          for (let i = 0; i < n; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
            const nu = -dv / l, nv = du / l, ww = w * (0.85 + 0.3 * hz(k * 131 + i, 31)) / 2;
            L.push([pts[i][0] + nu * ww, pts[i][1] + nv * ww]); R.push([pts[i][0] - nu * ww, pts[i][1] - nv * ww]);
          }
          for (let i = 0; i + 1 < n; i++) {
            const cc = col.clone().multiplyScalar(0.9 + 0.16 * hz(k * 131 + i, 32));
            cara(acc, [E(...L[i], lev), E(...R[i], lev), E(...R[i + 1], lev), E(...L[i + 1], lev)], cc, null);
          }
        };
        troncos.forEach((T, i) => franja(sendas, remuestra(T, 1.5), 1.5, cVereda, 0.07, 1 + i));
        franja(sendas, remuestra(ENTRADA, 1.5), 1.5, cVereda, 0.07, 5);
        hogares.forEach((q, i) => franja(sendas, remuestra(q.ramal, 1.2), 1.0, cVereda.clone().lerp(cZacate, 0.25), 0.06, 10 + i));

        // ================= los ranchos (casa genérica sobre su terraza), su fogón y su milpa
        const fogones = [];
        const milpa = (mu, mv, k, lado) => {
          const LU = 8 + 3 * hz(k, 60), LV = 6 + 3 * hz(k, 61), g = (hz(k, 62) - 0.5) * 0.5, cg = Math.cos(g), sg = Math.sin(g);
          const P = (a, b) => [mu + a * cg - b * sg, mv + a * sg + b * cg];
          const NA = 5, NB = 4;
          for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) {
            const a0 = -LU / 2 + LU * i / NA, a1 = -LU / 2 + LU * (i + 1) / NA, b0 = -LV / 2 + LV * j / NB, b1 = -LV / 2 + LV * (j + 1) / NB;
            cara(milpas, [E(...P(a0, b0), 0.05), E(...P(a1, b0), 0.05), E(...P(a1, b1), 0.05), E(...P(a0, b1), 0.05)], cSurco.clone().multiplyScalar(0.92 + 0.14 * hz(k * 17 + i * 5 + j, 63)), null);
          }
          const filas = Math.max(3, Math.round(LV / 1.0)), porFila = Math.max(4, Math.round(LU / 0.95));
          for (let fI = 0; fI < filas; fI++) for (let pI = 0; pI < porFila; pI++) {
            const kk = k * 1013 + fI * 97 + pI;
            if (hz(kk, 64) < 0.08) continue;
            const a = -LU / 2 + LU * (pI + 0.5) / porFila + (hz(kk, 65) - 0.5) * 0.3, b = -LV / 2 + LV * (fI + 0.5) / filas + (hz(kk, 66) - 0.5) * 0.25;
            const [pu, pv] = P(a, b), h = 1.6 + 0.6 * hz(kk, 67), B0 = E(pu, pv, 0), cm = cMilpa.clone().multiplyScalar(0.82 + 0.3 * hz(kk, 68));
            const T = [B0[0], B0[1] + h * M, B0[2]];
            tubo(milpas, B0, T, 0.025 * M, 3, cm.clone().multiplyScalar(0.85));
            for (let q = 0; q < 3; q++) {
              const ah = TAU * hz(kk, 69 + q), yy = (0.5 + 0.38 * q) * h, lh = (0.75 - 0.12 * q) * M, ca2 = Math.cos(ah) * lh, sa2 = Math.sin(ah) * lh;
              const R0 = [B0[0], B0[1] + yy * M, B0[2]], R1 = [B0[0] + ca2, B0[1] + (yy + 0.12) * M, B0[2] + sa2], R2 = [B0[0] + ca2 * 1.15, B0[1] + (yy - 0.25) * M, B0[2] + sa2 * 1.15];
              cara(milpas, [R0, [R0[0] - sa2 * 0.12, R0[1], R0[2] + ca2 * 0.12], R1, R2], cm, UP);
            }
            gema(milpas, oct, [T[0], T[1] + 0.06 * M, T[2]], 0.05 * M, 0.14 * M, 0.05 * M, 0, cEspiga, 0.3);
          }
        };
        for (const q of hogares) {
          const { B, L, Wd, hw, k, sD, sF, loc } = q, F = B.F;
          // la terraza apisonada (con sus taludes de tierra hasta el suelo)
          const sT0 = -L - 1.2, sT1 = L + 1.2, tT0 = -Wd - 1, tT1 = Wd + 2.4;
          cara(sendas, [F(sT0, tT0, 0), F(sT1, tT0, 0), F(sT1, tT1, 0), F(sT0, tT1, 0)], cApis.clone().multiplyScalar(0.95 + 0.08 * hz(k, 20)), UP);
          const borde = [[[sT0, tT1], [sT1, tT1], B.T], [[sT1, tT0], [sT0, tT0], neg(B.T)], [[sT1, tT1], [sT1, tT0], B.S], [[sT0, tT0], [sT0, tT1], neg(B.S)]];
          for (const [a, b, n] of borde) for (let i = 0; i < 4; i++) {
            const f0 = i / 4, f1 = (i + 1) / 4, A = [a[0] + (b[0] - a[0]) * f0, a[1] + (b[1] - a[1]) * f0], Bp = [a[0] + (b[0] - a[0]) * f1, a[1] + (b[1] - a[1]) * f1];
            const gA = (alt(...loc(A[0], A[1])) - q.y0) / M - 0.25, gBb = (alt(...loc(Bp[0], Bp[1])) - q.y0) / M - 0.25;
            cara(solido, [F(A[0], A[1], gA), F(Bp[0], Bp[1], gBb), F(Bp[0], Bp[1], 0), F(A[0], A[1], 0)], cTierra.clone().multiplyScalar(0.8 + 0.1 * hz(k * 7 + i, 21)), n);
          }
          // las paredes (franjas de tono desparejo, un zócalo más oscuro), la puerta y los horcones de las esquinas
          const pared = (eje, a0, a1, fijo, lado, alto, kk, hueco) => {
            const ref = eje === "s" ? (lado > 0 ? B.T : neg(B.T)) : (lado > 0 ? B.S : neg(B.S));
            const P = (a, y) => eje === "s" ? F(a, fijo, y) : F(fijo, a, y);
            const n = Math.max(2, Math.round((a1 - a0) / 0.5));
            for (let i = 0; i < n; i++) {
              const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, m = (a + b) / 2;
              const enH = hueco && m > hueco[0] && m < hueco[1];
              const cc = cMuro.clone().multiplyScalar(0.86 + 0.18 * hz(kk * 977 + i, 22));
              cara(muros, [P(a, enH ? hueco[2] : 0.35), P(b, enH ? hueco[2] : 0.35), P(b, alto(b)), P(a, alto(a))], cc, ref);
              if (!enH) cara(muros, [P(a, -0.05), P(b, -0.05), P(b, 0.35), P(a, 0.35)], cc.clone().multiplyScalar(0.72), ref);
            }
          };
          const pz = 0.72, tp = Math.tan(pz), gable = (tt) => hw + (Wd - Math.abs(tt)) * tp, recto = () => hw;
          pared("s", -L, L, Wd, 1, recto, k, [sD - 0.42, sD + 0.42, 1.8]);
          pared("s", -L, L, -Wd, -1, recto, k + 1);
          pared("t", -Wd, Wd, L, 1, gable, k + 2);
          pared("t", -Wd, Wd, -L, -1, gable, k + 3);
          cara(huecos, [F(sD - 0.42, Wd - 0.08, 0), F(sD + 0.42, Wd - 0.08, 0), F(sD + 0.42, Wd - 0.08, 1.8), F(sD - 0.42, Wd - 0.08, 1.8)], cHueco, B.T);
          for (const ss of [sD - 0.47, sD + 0.47]) tubo(solido, F(ss, Wd + 0.04, -0.02), F(ss, Wd + 0.04, 1.86), 0.05 * M, 4, cMadera);
          tubo(solido, F(sD - 0.6, Wd + 0.04, 1.86), F(sD + 0.6, Wd + 0.04, 1.86), 0.05 * M, 4, cMadera);
          for (const [s, t] of [[-L, Wd], [L, Wd], [-L, -Wd], [L, -Wd]]) tubo(solido, F(s, t, -0.1), F(s, t, hw + 0.05), 0.09 * M, 6, cMadera);
          // el techo a dos aguas (grosor, alero, cumbrera), de un tono neutro: sin afirmar de qué es
          {
            const ov = 0.6, Ls = L + 0.5, yR = hw + Wd * tp, dth = 0.22, ct = cTecho.clone().multiplyScalar(0.9 + 0.14 * hz(k, 23));
            for (const sg of [1, -1]) {
              const te = sg * (Wd + ov), ye = hw - ov * tp, fuera = sg > 0 ? B.T : neg(B.T), nH = 4;
              for (let i = 0; i < nH; i++) {                          // en hiladas, cada una de tono un poco distinto
                const f0 = i / nH, f1 = (i + 1) / nH, t0 = te * (1 - f0), t1 = te * (1 - f1), y0 = ye + (yR - ye) * f0, y1 = ye + (yR - ye) * f1;
                cara(techos, [F(-Ls, t0, y0 + dth), F(Ls, t0, y0 + dth), F(Ls, t1, y1 + dth), F(-Ls, t1, y1 + dth)], ct.clone().multiplyScalar(0.92 + 0.1 * hz(k * 13 + i + (sg > 0 ? 7 : 0), 24)), null);
              }
              cara(techos, [F(-Ls, te, ye), F(Ls, te, ye), F(Ls, 0, yR), F(-Ls, 0, yR)], ct.clone().multiplyScalar(0.45), [0, -1, 0]);
              cara(techos, [F(-Ls, te, ye), F(Ls, te, ye), F(Ls, te, ye + dth), F(-Ls, te, ye + dth)], ct.clone().multiplyScalar(0.68), fuera);
              for (const ss of [Ls, -Ls]) cara(techos, [F(ss, te, ye), F(ss, 0, yR), F(ss, 0, yR + dth), F(ss, te, ye + dth)], ct.clone().multiplyScalar(0.6), ss > 0 ? B.S : neg(B.S));
            }
            tubo(techos, F(-Ls - 0.05, 0, yR + dth + 0.02), F(Ls + 0.05, 0, yR + dth + 0.02), 0.16 * M, 8, ct.clone().multiplyScalar(0.72));
          }
          // el fogón de tres piedras con su comal, ceniza y leña (el humo y la brasa, en shaders)
          {
            const C = F(sF, Wd + 1.5, 0), Cm = (dy) => [C[0], C[1] + dy * M, C[2]];
            disco(solido, Cm(0.03), 0.62 * M, 12, cCeniza);
            for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + hz(k, 25); gema(solido, ico, [C[0] + 0.3 * M * Math.cos(a), C[1] + 0.12 * M, C[2] + 0.3 * M * Math.sin(a)], 0.17 * M, 0.15 * M, 0.15 * M, a, cRoca.clone().multiplyScalar(0.85 + 0.25 * hz(k * 7 + i, 26)), 0.2); }
            disco(solido, Cm(0.3), 0.34 * M, 14, cTinta.clone().lerp(cRoca, 0.3));
            disco(solido, Cm(0.27), 0.34 * M, 14, cTinta, true);
            for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + 0.6 + hz(k, 27); tubo(solido, [C[0] + 0.15 * M * Math.cos(a), C[1] + 0.1 * M, C[2] + 0.15 * M * Math.sin(a)], [C[0] + 0.85 * M * Math.cos(a), C[1] + 0.07 * M, C[2] + 0.85 * M * Math.sin(a)], 0.04 * M, 5, cMadera); }
            const pu = F(sD, Wd + 0.6, 0.95);
            fogones.push({ P: Cm(0.4), brasa: Cm(0.2), puerta: pu, f: hz(k, 28) });
          }
          // el cántaro junto a la puerta y la leña apilada al costado
          { const Ct = F(sD + (sD > 0 ? -0.95 : 0.95), Wd + 0.45, 0.24);
            gema(solido, ico1, Ct, 0.2 * M, 0.23 * M, 0.2 * M, 0, cBarro.clone().multiplyScalar(0.9 + 0.2 * hz(k, 29)), 0.15);
            tubo(solido, [Ct[0], Ct[1] + 0.18 * M, Ct[2]], [Ct[0], Ct[1] + 0.31 * M, Ct[2]], 0.07 * M, 8, cBarro.clone().multiplyScalar(0.85)); }
          for (let i = 0; i < 7; i++) {
            const row = i < 4 ? 0 : 1, c2 = row ? i - 4 : i, ss = L + 0.32 + c2 * 0.17 + row * 0.085, yy = 0.09 + row * 0.15;
            tubo(solido, F(ss, -Wd + 0.3, yy), F(ss, -Wd + 1.6, yy), 0.075 * M, 5, cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(k * 5 + i, 30)));
          }
          milpa(q.milpa[0], q.milpa[1], k, 1);
        }
        // milpas apartadas, lejos de los ranchos (en lo alto)
        for (let i = 0, n = 0; i < 200 && n < 3; i++) {
          const d = 120 + 40 * hz(i, 90), v = -110 + 220 * hz(i, 91), u = BORDE - d;
          let mal = false;
          for (let b = 0; b < nb && !mal; b++) if (Math.abs(v - barrV(b, u)) < barrW(d) * 1.6 + 8) mal = true;
          for (let t = 0; t < 3 && !mal; t++) if (Math.abs(v - troncoV(t, u)) < 9) mal = true;
          if (mal || hogares.some((q) => Math.hypot(q.cu - u, q.cv - v) < 24)) continue;
          milpa(u, v, 9000 + i, 1); n++;
        }

        // ================= los barrancos: piedras sueltas en el fondo y en las paredes (solo roca)
        for (let b = 0; b < nb; b++) for (let u = BORDE - 14, i = 0; u > U0 + 36; u -= 5.5, i++) {
          const d = BORDE - u, w = barrW(d), kk = b * 500 + i;
          for (let q = 0; q < 2; q++) {
            const v = barrV(b, u) + (hz(kk, 40 + q) - 0.5) * w * (q ? 1.6 : 0.6), s = (0.5 + 1.3 * hz(kk, 42 + q)) * (q ? 1.0 : 1.3);
            gema(rocas, ico, E(u + (hz(kk, 44 + q) - 0.5) * 3, v, s * 0.25), s * M, s * 0.62 * M, s * 0.85 * M, hz(kk, 46 + q) * 3, cRoca.clone().multiplyScalar(0.75 + 0.35 * hz(kk, 48 + q)), 0.15);
          }
        }

        // ================= los árboles (pinos y encinos genéricos) y las matas
        const libre = (u, v, rr) => !hogares.some((q) => Math.hypot(q.cu - u, q.cv - v) < rr || Math.hypot(q.milpa[0] - u, q.milpa[1] - v) < rr - 1)
          && troncos.every((T) => dPol(u, v, T) > 4) && !hogares.some((q) => dPol(u, v, q.ramal) < 2.5);
        {
          let n = 0;
          for (let i = 0; i < 1400 && n < 150; i++) {
            const u = U0 + 25 + (BORDE + 18 - U0 - 25) * hz(i, 50), v = V0 + 15 + (V1 - V0 - 30) * hz(i, 51);
            const d = BORDE - u;
            if (d < -15) continue;
            if (d < 10 && hz(i, 52) < 0.75) continue;
            if (ruido(u, v, 30, 53) < 0.38 || !libre(u, v, 12)) continue;
            const pino = hz(i, 54) < 0.55 && d > 30, P = E(u, v, -0.2), h = (pino ? 9 : 6) + 4 * hz(i, 55);
            if (pino) {
              tubo(veg, P, [P[0], P[1] + h * 0.55 * M, P[2]], 0.18 * M, 6, cTronco);
              for (let q = 0; q < 3; q++) cono(veg, [P[0], P[1] + (h * 0.28 + q * h * 0.2) * M, P[2]], (2.1 - 0.55 * q) * (0.85 + 0.3 * hz(i, 56)) * M, (h * 0.42) * M, 10, cPino.clone().multiplyScalar(0.85 + 0.25 * hz(i * 3 + q, 57)));
            } else {
              const R = 1.8 + 1.2 * hz(i, 58);
              tubo(veg, P, [P[0] + 0.3 * M * (hz(i, 59) - 0.5), P[1] + h * 0.6 * M, P[2]], 0.17 * M * (h / 6), 6, cTronco);
              for (let q = 0; q < 5; q++) {
                const a = TAU * q / 5 + hz(i, 60) * 3, dd = q === 4 ? 0 : R * 0.55;
                gema(veg, ico1, [P[0] + dd * Math.cos(a) * M, P[1] + (h * 0.66 + (q === 4 ? R * 0.45 : 0.25 * R * hz(i * 7 + q, 61))) * M, P[2] + dd * Math.sin(a) * M],
                  R * (0.62 + 0.2 * hz(i * 7 + q, 62)) * M, R * 0.5 * M, R * (0.6 + 0.2 * hz(i * 7 + q, 63)) * M, a, cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i * 7 + q, 64)), 0.15);
              }
            }
            n++;
          }
          let m = 0;
          for (let i = 0; i < 2400 && m < 520; i++) {
            const u = U0 + 20 + (U1 - U0 - 30) * hz(i, 70), v = V0 + 10 + (V1 - V0 - 20) * hz(i, 71), d = BORDE - u;
            if (d < 0 && Math.hypot((u - LLANO[0]) / 46, (v - LLANO[1]) / 62) < 0.95) continue;
            if (ruido(u, v, 11, 72) < 0.4 || !libre(u, v, 6)) continue;
            gema(veg, oct, E(u, v, 0.15), (0.35 + 0.3 * hz(i, 73)) * M, (0.3 + 0.35 * hz(i, 74)) * M, (0.35 + 0.25 * hz(i, 75)) * M, hz(i, 76) * 3, cMata.clone().multiplyScalar(0.8 + 0.35 * hz(i, 77)), 0.25);
            m++;
          }
        }
        // ================= el llano: las estacas (solo si se piden) y unas piedras
        if (p.estacas) {
          const u0 = 56, u1 = 96, v0 = -28, v1 = 28, pts = [];
          for (let u = u0; u <= u1; u += 5) pts.push([u, v0], [u, v1]);
          for (let v = v0 + 5; v < v1; v += 5) pts.push([u0, v], [u1, v]);
          pts.forEach(([u, v], i) => { const P = E(u, v, -0.1), h = 0.9 + 0.15 * hz(i, 80); tubo(solido, P, [P[0], P[1] + h * M, P[2]], 0.05 * M, 6, cMadera); cono(solido, [P[0], P[1] + h * M, P[2]], 0.05 * M, 0.12 * M, 6, cMadera); });
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 1 }, 2);
        poner(sendas, { desfase: 3 }, 2);
        poner(milpas, {}, 3);
        poner(muros, {}, 3);
        poner(techos, { textura: 0.35 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(rocas, {}, 3);
        poner(veg, {}, 3);
        poner(huecos, { desfase: 2 }, 3);

        // ================= el humo, la brasa y la luz de la puerta (shaders; cada fogón con su «encendido» en uOn)
        const uPx = { value: 1 }, uT = { value: 0 }, uOn = { value: new Array(NFOG).fill(1) };
        if (fogones.length) {
          const NPh = 8, g = new THREE.BufferGeometry(), pos = new Float32Array(fogones.length * NPh * 3), fa = new Float32Array(fogones.length * NPh * 3);
          fogones.forEach((h, i) => { for (let j = 0; j < NPh; j++) { pos.set(h.P, (i * NPh + j) * 3); fa.set([h.f, j / NPh, i], (i * NPh + j) * 3); } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 3));
          const vi = D2(Math.cos(2.4), Math.sin(2.4));
          const mH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uOn, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], -vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.16 : 0.45 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform float uOn[" + NFOG + "]; uniform vec2 uV; attribute vec3 aF; varying float vA; void main(){ float on = uOn[int(aF.z + 0.5)]; float a = fract(uT / 7.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 5.0, a * 8.0, uV.y * a * a * 5.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.6 + 2.6 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 70.0); vA = on * (1.0 - a) * smoothstep(0.0, 0.12, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
          // la brasa (siempre, chica de día) y, de noche, la luz de la puerta
          const bs = [];
          fogones.forEach((h, i) => { bs.push([h.brasa, i, noche ? 1 : 0.35]); if (noche) bs.push([h.puerta, i, 0.8]); });
          const g2 = new THREE.BufferGeometry(), p2 = new Float32Array(bs.length * 3), f2 = new Float32Array(bs.length * 3);
          bs.forEach(([P, i, k], j) => { p2.set(P, j * 3); f2.set([hz(i, 140), i, k], j * 3); });
          g2.setAttribute("position", new THREE.BufferAttribute(p2, 3)); g2.setAttribute("aF", new THREE.BufferAttribute(f2, 3));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uOn, uTam: { value: (noche ? 3.2 : 1.4) * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; uniform float uOn[" + NFOG + "]; attribute vec3 aF; varying float vA; void main(){ float on = uOn[int(aF.y + 0.5)]; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * aF.z * uPx / max(1e-3, -mv.z), 1.5, 34.0); vA = on * (0.8 + 0.12 * sin(uT * 7.3 + aF.x * 40.0) + 0.08 * sin(uT * 2.9 + aF.x * 17.0)); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0 || vA < 0.01) discard; float a = 0.55 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m2 = new THREE.Points(g2, mB); m2.frustumCulled = false; m2.renderOrder = 9; scene.add(m2);
        }

        // ================= la gente: las familias (cada una en su rancho, luego en columna hasta el llano) y los frailes
        const nF = clamp(p.familias | 0, 0, 16), fams = [];
        for (let j = 0; j < nF; j++) {
          const q = hogares[Math.floor(j * hogares.length / Math.max(1, nF)) % hogares.length];
          const n = 2 + (hz(j, 100) < 0.55 ? 1 : 0) + (hz(j, 101) < 0.3 ? 1 : 0);
          const T = troncos[q.tronco], dest = [62 + 9 * (j % 4) + (hz(j, 102) - 0.5) * 3, -27 + 18 * Math.floor(j / 4) + (hz(j, 103) - 0.5) * 3];
          const comun = [q.puerta, q.ramal[1]].concat(T.slice(q.ki));
          fams.push({ j, q, n, comun, dest, f0: 0.03 + 0.3 * hz(j, 104) });
        }
        const miembros = [];
        fams.forEach((F) => {
          const { q } = F;
          for (let m = 0; m < F.n; m++) {
            const rol = m === 0 ? "hombre" : m === 1 ? "mujer" : "nino";
            let idle, pose, mira;
            if (rol === "hombre") { idle = [q.milpa[0] - 3.5 + hz(F.j, 110) * 2, q.milpa[1] + (hz(F.j, 111) - 0.5) * 3]; pose = "cosechar"; mira = [0, -1]; }
            else if (rol === "mujer") { const fg = q.loc(q.sF + 0.85, q.Wd + 1.5); idle = fg; pose = "cuclillas"; mira = [q.loc(q.sF, q.Wd + 1.5)[0] - fg[0], q.loc(q.sF, q.Wd + 1.5)[1] - fg[1]]; }
            else { idle = q.loc(q.sD + (m === 2 ? -1.2 : 1.3), q.Wd + 2.0); pose = m === 2 ? "hablar" : "de_pie"; mira = [1, 0.3 * (m - 2.5)]; }
            const off = [(m % 2 ? 1 : -1) * 0.9, (m - 1.5) * 0.9];
            const ruta = polil([idle].concat(F.comun, [[F.dest[0] + off[0], F.dest[1] + off[1]]]));
            miembros.push({ F, m, rol, idle, pose, mira, ruta, retraso: m * 0.012 });
          }
        });
        const Lmax = Math.max(1, ...miembros.map((a) => a.ruta.L)), SPD = Lmax / 0.6;
        const flotaDe = (tipo, lista, tam, extra) => lista.length ? ctx.flota(tipo, lista.length, Object.assign({ tamano: K * tam, orden: 6, semilla: (p.semilla * 13 + np * 7 + tam * 10) % 991, pieza: p.id,
          color: (i) => ROPA[Math.floor(hz(i * 7 + tam * 3, 120) * ROPA.length) % ROPA.length], pose: (i) => lista[i].poseAhora || "de_pie" }, extra || {})) : null;
        const hom = miembros.filter((a) => a.rol === "hombre"), muj = miembros.filter((a) => a.rol === "mujer"), nin = miembros.filter((a) => a.rol === "nino");
        const flH = flotaDe("persona", hom, 1), flM = flotaDe("mujer", muj, 1, { color2: (i) => FALDA[Math.floor(hz(i, 121) * FALDA.length) % FALDA.length] }), flN = flotaDe("persona", nin, 0.64);
        hom.forEach((a, i) => { a.fl = flH; a.i = i; }); muj.forEach((a, i) => { a.fl = flM; a.i = i; }); nin.forEach((a, i) => { a.fl = flN; a.i = i; });
        // el bulto a la espalda (de los adultos; sale cuando la familia sale)
        const BULTO = [
          { geo: new THREE.SphereGeometry(0.27, 12, 8).scale(0.75, 1.05, 1.1).translate(-0.27, 1.12, 0), color: cSaco },
          { geo: new THREE.SphereGeometry(0.2, 10, 6).scale(0.8, 0.7, 1).translate(-0.27, 1.42, 0), color: cSaco.clone().multiplyScalar(0.85) },
          { geo: new THREE.BoxGeometry(0.04, 0.5, 0.36).translate(-0.12, 1.28, 0), color: cMadera },
        ];
        for (const a of hom.concat(muj)) a.bulto = a.fl.adjunto(a.i, BULTO, { sombra: false });
        // los frailes: hábito sobrio y liso hasta los tobillos, capucha caída y cordón (sin orden ni color de orden)
        const nFr = clamp(p.frailes | 0, 0, 4);
        const RFr = polil(rFr);
        const HABITO = [
          { geo: new THREE.CylinderGeometry(0.2, 0.31, 1.32, 16).translate(0, 0.72, 0), color: cHabito },
          { geo: new THREE.CylinderGeometry(0.235, 0.235, 0.36, 14).scale(0.9, 1, 1.2).translate(0, 1.2, 0), color: cHabito },
          { geo: new THREE.SphereGeometry(0.15, 12, 8, 0, TAU, 0, 0.6 * Math.PI).scale(1, 0.9, 1.1).rotateZ(1.2).translate(-0.12, 1.44, 0), color: cHabito.clone().multiplyScalar(0.85) },
          { geo: new THREE.TorusGeometry(0.235, 0.02, 6, 16).rotateX(Math.PI / 2).translate(0, 0.98, 0), color: cCordon },
          { geo: new THREE.CylinderGeometry(0.014, 0.014, 0.55, 5).translate(0.06, 0.72, 0.2), color: cCordon },
        ];
        const frailes = [];
        for (let i = 0; i < nFr; i++) frailes.push({ i, poseAhora: "de_pie" });
        const flF = nFr ? ctx.flota("persona", nFr, { tamano: K, orden: 6, semilla: (p.semilla * 17 + np * 5 + 3) % 991, pieza: p.id, color: () => cHabito, pose: (i) => frailes[i].poseAhora }) : null;
        frailes.forEach((a) => { a.habito = flF.adjunto(a.i, HABITO, { sombra: false }); });
        // lo que se publica: dónde está cada rancho y cada familia, y las fases
        const sLlano = polil(ENTRADA).L;
        const st = { id: p.id, M, K, W2, D2, mats, uPx, uT, uOn, fogones, hogares, fams, miembros, SPD, frailes, flF, RFr, sLlano, flotas: [flH, flM, flN].filter(Boolean), p };
        PUB.piezas[p.id] = {
          ranchos: hogares.map((q) => { const [x, y] = W2(q.cu, q.cv); return { u: q.cu, v: q.cv, x, y }; }),
          llano: W2(LLANO[0], LLANO[1]),
          fases: (t) => st.fasesEn ? st.fasesEn(t) : { llegan: p.llegan, juntar: p.juntar },
        };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const p = s.p;
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // las fases: lo que escribe su evento manda; si no, el reloj (…_desde, …_s) o el parámetro
        const fase = (nm, param, desde, dur) => {
          const e = ctx.fase(s.id, nm);
          if (e > 0) return [e, true];
          if (desde !== undefined && desde !== null) return [clamp((t - desde) / Math.max(0.1, dur || 6), 0, 1), t > desde && t < desde + (dur || 6)];
          return [clamp(param, 0, 1), false];
        };
        const [fl, mueveL] = fase("llegan", p.llegan, p.llegan_desde, p.llegan_s);
        const [fj, mueveJ] = fase("juntar", p.juntar, p.juntar_desde, p.juntar_s);
        s.fasesEn = () => ({ llegan: fl, juntar: fj });
        // los fogones: cada uno se apaga cuando sale su familia (o, sin familia que se vea, a su turno)
        s.fogones.forEach((fg, i) => {
          if (i >= s.uOn.value.length) return;
          if (!p.apagar_fogones) { s.uOn.value[i] = 1; return; }
          const F = s.fams.find((f) => f.q.j === i), fd = F ? F.f0 + 0.05 : 0.1 + 0.55 * ctx.hash(i + p.semilla * 31, 150);
          s.uOn.value[i] = 1 - ctx.suave(fd, fd + 0.12, fj);
        });
        // las familias
        const vW = 1.1;
        for (const a of s.miembros) {
          const sv = clamp((fj - a.F.f0 - a.retraso) * s.SPD, 0, a.ruta.L);
          let u, v, du, dv, vel = 0;
          if (sv <= 0) {
            [u, v] = a.idle; const l = Math.hypot(...a.mira) || 1; du = a.mira[0] / l; dv = a.mira[1] / l; a.poseAhora = a.pose;
          } else if (sv >= a.ruta.L - 0.01) {
            [u, v] = enPol(a.ruta, a.ruta.L); const l = Math.hypot(LLANO[0] - 40 - u, LLANO[1] - v) || 1; du = -1; dv = 0; a.poseAhora = a.rol === "nino" ? "de_pie" : (a.m === 0 ? "hablar" : "de_pie");
          } else {
            [u, v, du, dv] = enPol(a.ruta, sv); const camina = mueveJ; a.poseAhora = camina ? "caminar" : "de_pie"; vel = camina ? vW : 0;
          }
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
          a.fl.poner(a.i, x, y, dx, dy, 1, 0, vel);
          if (a.bulto) a.bulto.poner(sv > 0 ? 1 : 0);
        }
        for (const f of s.flotas) f.listo();
        // los frailes: suben por su vereda (llegan) hasta el encuentro y bajan delante de las familias (juntar)
        if (s.flF) {
          const efL = fj > 0 ? Math.max(fl, 1) : fl, L = s.RFr.L;
          for (const a of s.frailes) {
            const sep = a.i * 1.9;
            if (efL <= 0) { s.flF.poner(a.i, 0, 0, 1, 0, 0); a.habito.poner(0); continue; }
            const sUp = clamp(efL * L - sep, 0, L - sep), sBaja = Math.max(0, s.sLlano - sep - 4);
            const kb2 = clamp(fj / 0.45, 0, 1), sAhora = sUp + (sBaja - sUp) * kb2;
            let [u, v, du, dv] = enPol(s.RFr, sAhora);
            let vel = 0;
            const subiendo = fj <= 0 && efL < 1 && sUp > 0 && sUp < L - sep - 0.01, bajando = kb2 > 0 && kb2 < 1;
            if (bajando) { du = -du; dv = -dv; }
            if ((subiendo && mueveL) || (bajando && mueveJ)) { a.poseAhora = "caminar"; vel = 1.0; }
            else if (kb2 >= 1) { a.poseAhora = "de_pie"; du = -1; dv = 0; }
            else if (sUp >= L - sep - 0.01) { a.poseAhora = a.i % 2 ? "gesticular" : "hablar"; du = -1; dv = 0.2 * (a.i - 1.5); }
            else a.poseAhora = "de_pie";
            if (sUp <= 0 && efL > 0 && fj <= 0) { s.flF.poner(a.i, 0, 0, 1, 0, 0); a.habito.poner(0); continue; }
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
            s.flF.poner(a.i, x, y, dx, dy, 1, 0, vel);
            a.habito.poner(1);
          }
          s.flF.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
