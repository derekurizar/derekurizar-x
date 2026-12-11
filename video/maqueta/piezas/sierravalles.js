// Pieza «sierravalles» (ficha: sierravalles.json; reglas: scripts/maqueta_tipos/sierravalles.py): el escenario de una
// sierra alta NO volcánica, de cerca y genérica (sin lugar real ni nombres). En el centro, la TIERRA ALTA (pasto, roca
// clara genérica, pinos, cipreses y juníperos) con una hondonada; de ella bajan 3–6 VALLES hondos, cada uno con su río,
// separados por CRESTAS. En cada valle, 1–2 ALDEAS; una VEREDA de tierra va de aldea en aldea cruzando las crestas.
// Centrada en `lugar` y orientada por `rumbo` (u hacia `rumbo`; v a su izquierda). METROS × tamano.
// - `epoca: "hoy"` (sierra): casas de block con lámina o losa (las más), de adobe y teja y de bahareque con paja o
//   tejamanil; temazcal de piedra y lodo en algunos patios, leña, milpa en la ladera, trigo en el fondo del valle;
//   arriba, parcelas de papa, haba y trigo (nunca maíz) y un rebaño con su pastora (de día); un molino de rueda en un río;
//   gente que trabaja, platica y camina. Con un actor que sigue «<id>.vereda», un PULSO marca cada aldea al llegar (hasta
//   `pulsos`), en su tono si `tonos`.
// - `epoca: "origen"` (cuna; pensada para contorno): solo la ALDEA MADRE en la hondonada de arriba; con la fase «bajar»
//   bajan columnas de familias por los valles y nacen las aldeas, cada una teñida de su tono; «separar» aparta los tonos
//   (más valle contra valle que dentro del valle); «partir» parte una aldea otra vez: nace la «nueva» con un tono vecino.
//   Ranchos y milpa genéricos.
// - CON VIDA (seek puro): el agua corre (destellos), humo de fogones, gente con su pose, el rebaño pasta, la rueda gira.
//   DE NOCHE: ventanas encendidas; el rebaño y la gente del campo se recogen.
// - `suelo_propio` (por defecto en «origen»): la sierra cubre TODO el suelo del mundo hasta la orilla de su placa (lomas,
//   pasto ralo, roca clara, pinos y juníperos; los valles siguen abiertos con su río) y tapa la receta (`_recorte` con
//   `suelo: true`: ni parcelas ni caminos de `campo`); adentro todo queda igual.
// Publica MAQ.SIERRAVALLES = {geo, lomas, constantes, piezas: {id: {G, W2, L2W, M, ux, uy, aldeas, estado(t), suelo_propio,
// alto(u, v)}}}. Sin colores escritos; sin texto.
(function (MAQ) {
  const HT = 100, HB = 92, RB = 50, RE = 360, FD = 150, A0 = 22, LAM = 70, RG = 518, DS = 7, NG = 148, TAU = 2 * Math.PI, GAP = 2.4;
  const lisoF = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  // la cuenta del terreno (espejo de sierravalles.py → Geo); `angulos` en grados locales, en el orden de la vereda.
  // `sp` (suelo_propio): afuera de RE la sierra NO baja a cero: sigue en lomas y cerros (genéricos) hasta la orilla del
  // mundo y los valles siguen abiertos con su río; adentro de RE − 20 todo queda igual (lugares, vereda, fases).
  const lomas = (u, v, ph) => 24 * Math.sin(u / 187 + 0.7 * ph) * Math.sin(v / 163 + 1.9 * ph) + 12 * Math.sin((u + v) / 109 + 2.3 * ph)
    + 7 * Math.sin((u - 2 * v) / 71 + 0.4 * ph) + 3 * Math.sin((2 * u + v) / 33 + 1.1 * ph);
  const geo = (angulos, ph, sp) => {
    const A = angulos.map((a) => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]);
    const base = (u, v) => {
      const r = Math.hypot(u, v), ridge = HT - 0.5 * HT * lisoF(80, RE, r), hondo = (HT - HB) * (1 - lisoF(RB * 0.35, RB * 1.4, r));
      const ond = (5 * Math.sin(u / 53 + ph) * Math.sin(v / 47 + 1.3 * ph) + 3 * Math.sin((u - v) / 31 + 2 * ph) + 2 * Math.sin((u + 2 * v) / 19 + 0.5 * ph)) * lisoF(40, 110, r);
      return ridge - hondo + ond + (sp ? lomas(u, v, ph) * lisoF(RE, RE + FD + 150, r) : 0);
    };
    const F = (al) => { const x = Math.max(0, al - A0); return HB - (HB - 2) * (1 - Math.exp(-x * x / (LAM * (x + 30)))); };
    const wf = (al) => 6 + 0.08 * Math.max(0, al), ws = (al) => 28 + 0.55 * Math.max(0, al), wr = (al) => 1.0 + 0.012 * Math.max(0, al);
    const latc = (al, k) => 12 * Math.sin(al / 64 + ph + 1.7 * k) * lisoF(60, 160, al);
    const valle = (u, v, k) => {
      const ax = A[k][0], ay = A[k][1], al = u * ax + v * ay, lat = -u * ay + v * ax, s = lat - latc(al, k);
      return [al, s, Math.min(1, Math.max(0, (Math.abs(s) - wf(al)) / ws(al)))];
    };
    const alto = (u, v) => {
      const b = base(u, v); let h = b;
      for (let k = 0; k < A.length; k++) {
        const q = valle(u, v, k), hd = lisoF(A0 - 25, A0 + 15, q[0]);
        if (hd <= 0) continue;
        const Fk = F(q[0]); if (Fk >= b) continue;
        const hk = Fk + (b - Fk) * Math.pow(q[2], 1.35);
        h = Math.min(h, b + (hk - b) * hd);
      }
      return sp ? h : h * lisoF(RE + FD, RE - 20, Math.hypot(u, v));
    };
    // la superficie que se dibuja: nodos cada DS, partidos en triángulos como la lámina (y como sierravalles.py → lam)
    const N1 = NG + 1, nod = new Float64Array(N1 * N1);
    for (let i = 0; i < N1; i++) for (let j = 0; j < N1; j++) nod[i * N1 + j] = alto(-RG + i * DS, -RG + j * DS) - 0.6;
    const lam = (u, v) => {
      const fu = Math.min(NG - 1e-6, Math.max(0, (u + RG) / DS)), fv = Math.min(NG - 1e-6, Math.max(0, (v + RG) / DS));
      const i = Math.floor(fu), j = Math.floor(fv), a = fu - i, b = fv - j;
      const h00 = nod[i * N1 + j], h01 = nod[i * N1 + j + 1], h10 = nod[(i + 1) * N1 + j], h11 = nod[(i + 1) * N1 + j + 1];
      return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
    };
    const vis = (u, v) => Math.max(0, lam(u, v));
    const cerca = (u, v) => {                     // el valle que manda en (u, v): el de menor X (luego el de menor |s|)
      let m = null;
      for (let k = 0; k < A.length; k++) { const q = valle(u, v, k); if (q[0] < A0 - 10) continue;
        if (!m || q[2] < m.X || (q[2] === m.X && Math.abs(q[1]) < Math.abs(m.s))) m = { k, al: q[0], s: q[1], X: q[2] }; }
      return m;
    };
    const Xmin = (u, v) => { const q = cerca(u, v); return q ? q.X : 1; };
    return { A, base, F, wf, ws, wr, latc, valle, alto, lam, vis, cerca, Xmin, N1, nod, sp: !!sp };
  };
  MAQ.SIERRAVALLES = { geo, lomas, HT, HB, RB, RE, FD, A0, RG, DS, NG, piezas: {} };

  MAQ.PIEZAS.sierravalles = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia, liso = lisoF;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const neg = (d) => [-d[0], -d[1], -d[2]], UP = [0, 1, 0];
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(C("tierra_alta", "costa"), 0.3);
      const cPasto2 = tonos.campo2.clone().lerp(C("tierra_alta", "costa"), 0.22);
      const cVerde = tonos.campo.clone().multiplyScalar(dia ? 0.92 : 1);
      const cLadera = tonos.campo.clone().lerp(tonos.campo2, 0.45);
      const cTierra = C("tierra_media").lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cRoca = tonos.muro.clone().lerp(tonos.pavimento, 0.35).lerp(tonos.asfalto, 0.12).multiplyScalar(oscuro ? 1.05 : dia ? 0.86 : 0.92);
      const cRoca2 = cRoca.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.85);
      const cGrava = tonos.arena.clone().lerp(tonos.asfalto, 0.25).lerp(cRoca, 0.3);
      const cAgua = tonos.agua.clone().lerp(C("costa", "secundario"), 0.12);
      const cBrilloAgua = C("costa", "secundario").lerp(C("luz", "luces"), 0.3);
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(dia ? 0.62 : oscuro ? 1.0 : 0.78);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.55 : oscuro ? 1.0 : 0.72);
      const cCipres = tonos.verde.clone().lerp(C("mar", "costa"), 0.12).multiplyScalar(dia ? 0.45 : oscuro ? 0.9 : 0.62);
      const cJuni = tonos.verde.clone().lerp(C("costa", "secundario"), 0.12).multiplyScalar(dia ? 0.5 : oscuro ? 0.95 : 0.66);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cPiedra = cRoca.clone().lerp(C("tierra_media"), 0.15).multiplyScalar(0.86);
      const cSurco = C("tierra_media").lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 0.9 : 0.7);
      const cMilpa = tonos.bien.clone().lerp(tonos.verde, 0.55).multiplyScalar(oscuro ? 1.1 : 0.85);
      const cEspiga = C("tierra_alta", "costa").lerp(tonos.medio, 0.3);
      const cCalabaza = tonos.medio.clone().lerp(tonos.bien, 0.35).multiplyScalar(0.9);
      const cPapa = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.2 : 0.85);
      const cHaba = tonos.bien.clone().lerp(tonos.verde, 0.6).multiplyScalar(oscuro ? 1.0 : 0.82);
      const cTrigo = C("tierra_alta", "costa").lerp(tonos.medio, 0.2).multiplyScalar(oscuro ? 0.85 : 0.98);
      const cAdobe = tonos.muro.clone().lerp(C("tierra_media"), 0.42).lerp(tonos.arena, 0.15);
      const cBlock = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cLosa = tonos.pavimento.clone().lerp(tonos.asfalto, 0.15);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cBahareque = cAdobe.clone().lerp(cMadera, 0.22);
      const cTeja = tonos.mal.clone().lerp(C("tierra_media"), 0.5).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cPaja = C("tierra_alta", "costa").lerp(tonos.arena, 0.4).multiplyScalar(oscuro ? 0.85 : 0.88);
      const cTejaman = cMadera.clone().lerp(tonos.arena, 0.35);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.25).lerp(C("costa"), 0.12).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cLuz = C("luces", "acento"), cHumo = tonos.muro.clone().lerp(C("costa"), 0.5);
      const cLana = tonos.muro.clone().lerp(C("costa", "secundario"), 0.55).lerp(C("luz", "costa"), 0.25).multiplyScalar(oscuro ? 1.0 : 1.05);
      const cCara = tonos.linea.clone().lerp(C("tierra_media"), 0.3).multiplyScalar(oscuro ? 1.4 : 0.7);
      // los tonos de las aldeas: el de la madre es el acento (lo protagonista); las ramas, tonos del estilo bien separados
      const CAT = [C("mar_hondo", "mar"), C("medio", "luces"), C("bien", "secundario"), C("mal", "acento"),
        C("mal", "acento").lerp(C("mar_hondo", "mar"), 0.5), C("bien", "secundario").lerp(C("mar", "costa"), 0.5)];
      const cMadre = tonos.acento.clone();

      // ---- caras con la luz horneada (de mesetaalta: 4 puntos; ref = afuera; sin ref, arriba)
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
      const lamina = (acc, P, Cc) => {
        const R = P.length, Cn = P[0].length, q0 = acc.pos.length / 3;
        for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
          const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(Cn - 1, j + 1)];
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx / n, ny / n, nz / n), col = Cc[i][j];
          acc.pos.push(...P[i][j]); acc.col.push(col.r * l, col.g * l, col.b * l);
        }
        for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) {
          const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1;
          acc.idx.push(a, c, b, b, c, d);
        }
      };
      // un bloque orientado: centro P (three), ejes unitarios ex, ey, ez y sus medios lados
      const bloque = (acc, P, ex, ey, ez, hx, hy, hzz, col) => {
        const V = (a, b, c) => [0, 1, 2].map((q) => P[q] + ex[q] * a * hx + ey[q] * b * hy + ez[q] * c * hzz);
        cara(acc, [V(1, -1, -1), V(1, 1, -1), V(1, 1, 1), V(1, -1, 1)], col, ex);
        cara(acc, [V(-1, -1, -1), V(-1, 1, -1), V(-1, 1, 1), V(-1, -1, 1)], col, neg(ex));
        cara(acc, [V(-1, 1, -1), V(1, 1, -1), V(1, 1, 1), V(-1, 1, 1)], col, ey);
        cara(acc, [V(-1, -1, -1), V(1, -1, -1), V(1, -1, 1), V(-1, -1, 1)], col, neg(ey));
        cara(acc, [V(-1, -1, 1), V(1, -1, 1), V(1, 1, 1), V(-1, 1, 1)], col, ez);
        cara(acc, [V(-1, -1, -1), V(1, -1, -1), V(1, 1, -1), V(-1, 1, -1)], col, neg(ez));
      };
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const SP = !!p.suelo_propio;
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), G = geo(p.angulos, ph, SP), hoy = p.epoca !== "origen";
        const rb = p.rumbo * Math.PI / 180, ux = Math.cos(rb), uy = Math.sin(rb), NV = G.A.length;
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const L2W = (x, y) => { const a = (x - p.x) / M, b = (y - p.y) / M; return [a * ux + b * uy, -a * uy + b * ux]; };
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        // ---- el SUELO PROPIO (suelo_propio): la sierra sigue hasta la orilla del mundo (la placa de esquema.js: caja ± 12 %),
        // en una lámina de nodos alineada con el mundo; su altura y su color se funden con el exterior donde se funde la placa
        let FU = null;
        if (SP) {
          const cj = p.suelo_caja || ctx.caja, T = Math.max(cj[2] - cj[0], cj[3] - cj[1]), ub = 0.1 * T, ext = 0.07 * T;
          const X0 = cj[0] - ext, X1 = cj[2] + ext, Y0 = cj[1] - ext, Y1 = cj[3] + ext;
          const NC = Math.round(clamp(Math.max(X1 - X0, Y1 - Y0) / (14 * metros(1)), 50, 130)), dx = (X1 - X0) / NC, dy = (Y1 - Y0) / NC, NJ = NC + 1;
          const fz = (x, y) => liso(-0.6 * ub, ub, Math.min(x - cj[0], cj[2] - x, y - cj[1], cj[3] - y));
          const hN = new Float64Array(NJ * NJ), uvN = new Float64Array(NJ * NJ * 2);
          for (let i = 0; i <= NC; i++) for (let j = 0; j <= NC; j++) {
            const x = X0 + i * dx, y = Y0 + j * dy, [u, v] = L2W(x, y), q = i * NJ + j;
            uvN[2 * q] = u; uvN[2 * q + 1] = v;
            // un poco más abajo donde se cruza con la lámina fina del centro (que manda ahí)
            hN[q] = G.alto(u, v) * fz(x, y) - 0.6 - 0.3 * (1 - liso(RG - 4, RG + 24, Math.hypot(u, v)));
          }
          const lamF = (x, y) => {
            const fu = clamp((x - X0) / dx, 0, NC - 1e-6), fv = clamp((y - Y0) / dy, 0, NC - 1e-6), i = Math.floor(fu), j = Math.floor(fv), a = fu - i, b = fv - j;
            const h00 = hN[i * NJ + j], h01 = hN[i * NJ + j + 1], h10 = hN[(i + 1) * NJ + j], h11 = hN[(i + 1) * NJ + j + 1];
            return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
          };
          FU = { cj, X0, X1, Y0, Y1, NC, NJ, dx, dy, hN, uvN, fz, lamF, fzL: (u, v) => { const [x, y] = W2(u, v); return fz(x, y); } };
        }
        // la altura que SE VE (metros locales): la lámina fina del centro y, con suelo propio, la de afuera
        const hV = SP ? (u, v) => (Math.hypot(u, v) < RG - 8 ? G.vis(u, v) : (() => { const [x, y] = W2(u, v); return Math.max(0, FU.lamF(x, y)); })()) : (u, v) => G.vis(u, v);
        const Eg = (u, v, lev) => E(u, v, hV(u, v) + lev);
        const dW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const T3 = (du, dv) => { const [x, y] = dW(du, dv); return [x, 0, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const bosque = (u, v) => liso(0.55, 0.7, ruido(u, v, 85, 31));
        const mats = [];
        const poner = (acc, op, orden) => { const mat = malla.material(op || {}); mats.push(mat); return malla.poner(acc, mat, orden); };
        const nueva = () => malla.nueva();
        const grad = (u, v) => [(G.lam(u + 1.5, v) - G.lam(u - 1.5, v)) / 3, (G.lam(u, v + 1.5) - G.lam(u, v - 1.5)) / 3];

        // ================= la vereda (local) y su distancia rápida
        const VP = p.vereda_uv || [], CEL = 20, celdas = new Map(), ck = (a, b) => (a + 500) * 1000 + (b + 500);
        for (let i = 0; i + 1 < VP.length; i++) { const key = ck(Math.floor(VP[i][0] / CEL), Math.floor(VP[i][1] / CEL)); if (!celdas.has(key)) celdas.set(key, []); celdas.get(key).push(i); }
        const dVer = (u, v) => {
          if (!hoy || !p.vereda || VP.length < 2) return 1e9;
          const a = Math.floor(u / CEL), b = Math.floor(v / CEL); let m = 1e9;
          for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
            const L = celdas.get(ck(a + da, b + db)); if (!L) continue;
            for (const i of L) { const P0 = VP[i], P1 = VP[i + 1], dx = P1[0] - P0[0], dy = P1[1] - P0[1];
              const h = Math.min(1, Math.max(0, ((u - P0[0]) * dx + (v - P0[1]) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
              m = Math.min(m, Math.hypot(u - P0[0] - dx * h, v - P0[1] - dy * h)); }
          }
          return m;
        };

        // ================= las aldeas: las del valle (orden de la vereda), y en «origen» la madre y la nueva
        const ALD = (p.aldeas || []).map((a, i) => Object.assign({}, a, { id: i, tipo: "valle", Ra: 22 }));
        const NA = ALD.length;
        if (!hoy) {
          ALD.push(Object.assign({}, p.madre, { id: NA, tipo: "madre", Ra: 26, valle: -1 }));
          ALD.push(Object.assign({}, p.nueva, { id: NA + 1, tipo: "nueva", Ra: 18 }));
        }
        const parcelas = [];            // {cu, cv, ea, eb, la, lb, clase, ald}: clase 0 milpa · 1 trigo · 2 papa · 3 haba
        const enParc = (u, v, m) => parcelas.some((q) => { const du = u - q.cu, dv = v - q.cv, a = du * q.ea[0] + dv * q.ea[1], b = du * q.eb[0] + dv * q.eb[1];
          return Math.abs(a) < q.la / 2 + m && Math.abs(b) < q.lb / 2 + m; });
        const enAldea = (u, v, m) => ALD.some((a) => Math.hypot(u - a.u, v - a.v) < a.Ra + m);
        const enRio = (u, v, m) => { for (let k = 0; k < NV; k++) { const q = G.valle(u, v, k); if (q[0] > A0 && Math.abs(q[1]) < G.wr(q[0]) + m) return true; } return false; };
        let rebano = null, molino = null;
        const libre = (u, v, m) => !(enAldea(u, v, m + 4) || enParc(u, v, m) || dVer(u, v) < m + 1 || enRio(u, v, m + 2)
          || (rebano && Math.hypot(u - rebano[0], v - rebano[1]) < 36 + m) || (molino && Math.hypot(u - molino.u, v - molino.v) < 9 + m));
        // un rectángulo de cultivo es válido si sus puntos caen en ladera media o en el fondo, lejos de la vereda y del río
        const parcelaOk = (cu, cv, ea, eb, la, lb, f) => {
          for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) {
            const u = cu + ea[0] * a * la + eb[0] * b * lb, v = cv + ea[1] * a * la + eb[1] * b * lb;
            if (!f(u, v) || dVer(u, v) < 3.5 || enRio(u, v, 3) || enParc(u, v, 3)) return false;
          }
          return true;
        };
        ALD.forEach((a) => {
          if (a.tipo === "madre") return;
          const ax = G.A[a.valle][0], ay = G.A[a.valle][1], ea = [ax, ay], eb = [-ay * a.lado, ax * a.lado];
          const cand = a.tipo === "nueva" ? [[0, a.Ra + 12]] : [[-15, a.Ra + 11], [15, a.Ra + 11], [-38, a.Ra + 4], [38, a.Ra + 4], [0, a.Ra + 24]];
          let n = 0;
          for (const [da, db] of cand) {
            if (n >= (a.tipo === "nueva" ? 1 : 2)) break;
            const cu = a.u + ea[0] * da + eb[0] * db, cv = a.v + ea[1] * da + eb[1] * db;
            const ok = parcelaOk(cu, cv, ea, eb, 24, 16, (u, v) => { const X = G.Xmin(u, v); return X < 0.72 && !ALD.some((b) => b !== a && Math.hypot(u - b.u, v - b.v) < b.Ra + 6); });
            if (ok) { parcelas.push({ cu, cv, ea, eb, la: 24, lb: 16, clase: 0, ald: a.id }); n++; }
          }
        });
        // el trigo en el fondo del valle (hoy): enfrente de la aldea de más abajo, del otro lado del río
        if (hoy) for (let k = 0; k < NV; k++) {
          const a = ALD.filter((q) => q.valle === k).sort((x, y) => y.al - x.al)[0]; if (!a) continue;
          const ax = G.A[k][0], ay = G.A[k][1], lat = G.latc(a.al, k) - a.lado * (G.wr(a.al) + 10);
          const cu = a.al * ax - lat * ay, cv = a.al * ay + lat * ax, eb = [-ay, ax];
          if (parcelaOk(cu, cv, [ax, ay], eb, 32, 11, (u, v) => G.Xmin(u, v) < 0.12 && !enAldea(u, v, 4))) parcelas.push({ cu, cv, ea: [ax, ay], eb, la: 32, lb: 11, clase: 1, ald: -1 });
        }
        // el molino (hoy): junto al río del primer valle, un poco arriba de la primera aldea
        if (hoy && p.molino && NA) {
          const a = ALD[0], k = a.valle, ax = G.A[k][0], ay = G.A[k][1];
          for (const dal of [-32, 32, -50, 50]) {
            const al = a.al + dal; if (al < 120 || al > RE - 20) continue;
            const lc = G.latc(al, k), w = G.wr(al), lh = lc + a.lado * (w + 4.8), lw = lc + a.lado * w * 0.45;
            const hu = al * ax - lh * ay, hv = al * ay + lh * ax;
            if (dVer(hu, hv) < 9 || enAldea(hu, hv, 3) || enParc(hu, hv, 3)) continue;
            molino = { u: hu, v: hv, k, al, lado: a.lado, wu: al * ax - lw * ay, wv: al * ay + lw * ax, ea: [ax, ay], en: [-ay, ax] };
            break;
          }
        }
        // el rebaño (hoy, de día): en la tierra alta, lejos de la vereda
        if (hoy && p.ovejas > 0) for (let g = 0; g < 80 && !rebano; g++) {
          const a = TAU * hz(g, 300), d = 75 + 120 * hz(g, 301), u = d * Math.cos(a), v = d * Math.sin(a);
          if ([[0, 0], [28, 0], [-28, 0], [0, 28], [0, -28]].every(([du, dv]) => G.Xmin(u + du, v + dv) > 0.97 && dVer(u + du, v + dv) > 26)) rebano = [u, v];
        }
        // las parcelas de la tierra alta (hoy): papa, haba y trigo; nunca maíz
        if (hoy) {
          let n = 0;
          for (let g = 0; g < 120 && n < 3; g++) {
            const a = TAU * hz(g, 310), d = 70 + 170 * hz(g, 311), cu = d * Math.cos(a), cv = d * Math.sin(a), ang = TAU * hz(g, 312);
            const ea = [Math.cos(ang), Math.sin(ang)], eb = [-ea[1], ea[0]];
            if (rebano && Math.hypot(cu - rebano[0], cv - rebano[1]) < 70) continue;
            if (!parcelaOk(cu, cv, ea, eb, 44, 32, (u, v) => G.Xmin(u, v) > 0.95 && G.vis(u, v) > 55 && dVer(u, v) > 8)) continue;
            parcelas.push({ cu, cv, ea, eb, la: 44, lb: 32, clase: [2, 3, 1][n], ald: -1 }); n++;
          }
        }

        // ================= el terreno: la lámina de nodos (la misma que publica el relieve)
        const colorSuelo = (u, v, h, sl) => {
          const q = G.cerca(u, v), Xm = q ? q.X : 1, rr = Math.hypot(u, v);
          const n1 = ruido(u, v, 70, 11), n2 = ruido(u, v, 11, 12), n3 = ruido(u, v, 26, 14);
          const c = cPasto.clone().lerp(cPasto2, 0.55 * n1);
          const lad = 1 - liso(0.7, 1.0, Xm);
          c.lerp(cLadera, 0.85 * lad);
          c.lerp(cVerde, 0.75 * lad * (1 - liso(0.04, 0.35, Xm)));
          c.lerp(cBosque, 0.7 * bosque(u, v) * liso(0.15, 0.4, Xm) * (1 - 0.5 * liso(0.95, 1, Xm)));
          c.lerp(cTierra, 0.3 * liso(0.45, 0.85, sl) * (0.6 + 0.4 * n2));
          c.lerp(cRoca, 0.6 * liso(0.8, 1.25, sl) * (0.55 + 0.45 * n3));
          c.lerp(cRoca, 0.38 * liso(0.64, 0.8, n3) * liso(0.88, 1, Xm) * liso(50, 80, h) * (0.5 + 0.5 * ruido(u, v, 4, 16)));
          if (q && q.al > A0 + 2) { const w = G.wr(q.al); c.lerp(cGrava, 0.85 * (1 - liso(w + 0.5, w + 4.5, Math.abs(q.s)))); }
          if (!SP) c.lerp(tonos.campo, 0.6 * liso(RE - 20, RE + FD - 30, rr));       // sin suelo propio, la orilla se funde con el campo
          else if (rr > RE - 20) {                    // con suelo propio, las lomas altas de afuera: pasto ralo y roca clara, como arriba
            const fo = liso(RE - 20, RE + 140, rr);
            c.lerp(cPasto.clone().lerp(cPasto2, 0.45 * n1), 0.55 * fo * liso(22, 60, h) * liso(0.5, 0.9, Xm));
            c.lerp(cRoca, 0.34 * fo * liso(0.66, 0.82, n3) * liso(40, 72, h) * (0.5 + 0.5 * ruido(u, v, 4, 16)));
          }
          return c.multiplyScalar(0.94 + 0.1 * n2);
        };
        const tierra = nueva(), N1 = G.N1;
        for (let i = 0; i < N1; i++) for (let j = 0; j < N1; j++) {
          const u = -RG + i * DS, v = -RG + j * DS, h = G.nod[i * N1 + j];
          const i0 = Math.max(0, i - 1), i1 = Math.min(N1 - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(N1 - 1, j + 1);
          const hu = (G.nod[i1 * N1 + j] - G.nod[i0 * N1 + j]) / (DS * (i1 - i0)), hv = (G.nod[i * N1 + j1] - G.nod[i * N1 + j0]) / (DS * (j1 - j0));
          const [gx, gy] = dW(hu, hv), nn = Math.hypot(gx, 1, gy), l = sombra(-gx / nn, 1 / nn, gy / nn);
          const P = E(u, v, h), c = colorSuelo(u, v, h, Math.hypot(hu, hv));
          tierra.pos.push(P[0], P[1], P[2]); tierra.col.push(c.r * l, c.g * l, c.b * l);
        }
        for (let i = 0; i < NG; i++) for (let j = 0; j < NG; j++) {
          if (Math.hypot(-RG + (i + 0.5) * DS, -RG + (j + 0.5) * DS) > RG - 4) continue;
          const a = i * N1 + j, b = a + 1, c = a + N1, d = c + 1;
          tierra.idx.push(a, c, b, b, c, d);
        }
        // ---- el suelo propio: la lámina de afuera (alineada con el mundo), del borde de la fina hasta la orilla de la placa
        const cExt = C("exterior", "fondo2");
        let tierraF = null;
        if (SP) {
          tierraF = nueva();
          const { NC, NJ, dx, dy, hN, uvN, X0, Y0, fz } = FU;
          for (let i = 0; i <= NC; i++) for (let j = 0; j <= NC; j++) {
            const q = i * NJ + j, x = X0 + i * dx, y = Y0 + j * dy, u = uvN[2 * q], v = uvN[2 * q + 1], h = hN[q];
            const i0 = Math.max(0, i - 1), i1 = Math.min(NC, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NC, j + 1);
            const gx = (hN[i1 * NJ + j] - hN[i0 * NJ + j]) * M / (dx * (i1 - i0)), gy = (hN[i * NJ + j1] - hN[i * NJ + j0]) * M / (dy * (j1 - j0));
            const nn = Math.hypot(gx, 1, gy), l = sombra(-gx / nn, 1 / nn, gy / nn), c = colorSuelo(u, v, Math.max(0, h), Math.hypot(gx, gy)).multiplyScalar(l);
            c.lerp(cExt, 1 - fz(x, y));
            tierraF.pos.push(x, ctx.suelo(x, y) + h * M, -y); tierraF.col.push(c.r, c.g, c.b);
          }
          for (let i = 0; i < NC; i++) for (let j = 0; j < NC; j++) {
            const a = i * NJ + j, b = a + 1, c = a + NJ, d = c + 1;
            if ([a, b, c, d].every((n) => Math.hypot(uvN[2 * n], uvN[2 * n + 1]) < RG - 18)) continue;   // ahí dibuja la fina
            tierraF.idx.push(a, c, b, b, c, d);
          }
        }

        const solido = nueva(), veg = nueva(), suelos = nueva(), cultivo = nueva(), agua = nueva(), camino = nueva();
        const humos = [], brillos = [];

        // ================= los ríos: una franja de agua por el eje de cada valle (con suelo propio, hasta la orilla del mundo)
        const alFin = G.A.map(([ax, ay], k) => {
          let al = RE + FD - 25;
          if (SP) for (; al < 20000; al += 10) { const lc = G.latc(al + 10, k); if (FU.fzL((al + 10) * ax - lc * ay, (al + 10) * ay + lc * ax) < 0.02) break; }
          return al;
        });
        G.A.forEach(([ax, ay], k) => {
          const P = [], Cc = [];
          for (let al = A0 + 6; al <= alFin[k]; al += al < RE + FD - 25 ? 5 : 9) {
            const lc = G.latc(al, k), w = G.wr(al), hw = hV(al * ax - lc * ay, al * ay + lc * ax) + 0.3, f = [], fc = [];
            const fe = SP ? FU.fzL(al * ax - lc * ay, al * ay + lc * ax) : 1;
            for (const d of [-1, -0.5, 0, 0.5, 1]) { const lat = lc + d * w; f.push(E(al * ax - lat * ay, al * ay + lat * ax, hw)); fc.push(cAgua.clone().multiplyScalar(Math.abs(d) === 1 ? 0.92 : 1).lerp(cExt, 1 - fe)); }
            P.push(f); Cc.push(fc);
          }
          lamina(agua, P, Cc);
          // piedras en las orillas
          for (let q = 0; q < 70; q++) {
            const al = A0 + 20 + (RE - A0) * hz(k * 131 + q, 20), sg = hz(k * 131 + q, 21) < 0.5 ? -1 : 1, w = G.wr(al);
            const lat = G.latc(al, k) + sg * (w + 0.4 + 3.2 * hz(k * 131 + q, 22)), u = al * ax - lat * ay, v = al * ay + lat * ax, rr = 0.4 + 1.3 * hz(k * 131 + q, 23);
            if (dVer(u, v) < 2 || enAldea(u, v, 0)) continue;
            gema(solido, Eg(u, v, rr * 0.2), rr * 1.3 * M, rr * 0.7 * M, rr * M, TAU * hz(k * 131 + q, 24), (q % 3 ? cRoca2 : cRoca).clone().multiplyScalar(0.8 + 0.3 * hz(k * 131 + q, 25)));
          }
        });

        // ================= la vereda: una franja de tierra apisonada, y troncos donde cruza un río (hoy)
        if (hoy && p.vereda && VP.length > 1) {
          const P = [], Cc = [];
          for (let i = 0; i < VP.length; i++) {
            const a = VP[Math.max(0, i - 1)], b = VP[Math.min(VP.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
            const nx = -dy / L, ny = dx / L, [u, v] = VP[i], cc = cTierra.clone().multiplyScalar(0.98 + 0.12 * ruido(u, v, 3, 140));
            P.push([Eg(u - nx * 0.8, v - ny * 0.8, 0.1), Eg(u, v, 0.13), Eg(u + nx * 0.8, v + ny * 0.8, 0.1)]);
            Cc.push([cc.clone().multiplyScalar(0.93), cc.clone().multiplyScalar(1.05), cc.clone().multiplyScalar(0.93)]);
          }
          lamina(camino, P, Cc);
          for (let i = 0; i + 1 < VP.length; i++) for (let k = 0; k < NV; k++) {
            const q0 = G.valle(VP[i][0], VP[i][1], k), q1 = G.valle(VP[i + 1][0], VP[i + 1][1], k);
            if (q0[0] < A0 + 15 || q0[0] > RE + 100 || Math.sign(q0[1]) === Math.sign(q1[1]) || Math.abs(q0[1]) > 20) continue;
            const f = q0[1] / (q0[1] - q1[1]), cu = VP[i][0] + (VP[i + 1][0] - VP[i][0]) * f, cv = VP[i][1] + (VP[i + 1][1] - VP[i][1]) * f;
            let dx = VP[i + 1][0] - VP[i][0], dy = VP[i + 1][1] - VP[i][1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
            const half = G.wr(q0[0]) + 2.6, ax = G.A[k][0], ay = G.A[k][1], lc = G.latc(q0[0], k);
            const hw = G.vis(q0[0] * ax - lc * ay, q0[0] * ay + lc * ax) + 0.3;
            const pa = [cu - dx * half, cv - dy * half], pb = [cu + dx * half, cv + dy * half];
            const ya = Math.max(G.vis(pa[0], pa[1]), hw + 0.45), yb = Math.max(G.vis(pb[0], pb[1]), hw + 0.45);
            for (const o of [-0.42, 0.42]) tubo(solido, E(pa[0] - dy * o, pa[1] + dx * o, ya + 0.18), E(pb[0] - dy * o, pb[1] + dx * o, yb + 0.18), 0.19 * M, 8, cMadera.clone().multiplyScalar(0.95));
            const n = Math.max(4, Math.round(2 * half / 0.45));
            for (let j = 0; j <= n; j++) {
              const s = -half + 2 * half * j / n, y = ya + (yb - ya) * (j / n) + 0.38, uu = cu + dx * s, vv = cv + dy * s, w = 0.17;
              cara(solido, [E(uu - dx * w - dy * 0.68, vv - dy * w + dx * 0.68, y), E(uu + dx * w - dy * 0.68, vv + dy * w + dx * 0.68, y),
                E(uu + dx * w + dy * 0.68, vv + dy * w - dx * 0.68, y), E(uu - dx * w + dy * 0.68, vv - dy * w - dx * 0.68, y)], cMadera.clone().multiplyScalar(0.85 + 0.25 * hz(i * 7 + j, 150)), null);
            }
          }
        }

        // ================= la roca clara de la tierra alta y de las crestas (genérica), y piedras sueltas
        for (let g = 0, na = 0; g < 300 && na < 22; g++) {
          const u = -RE + 2 * RE * hz(g, 40), v = -RE + 2 * RE * hz(g, 41);
          if (Math.hypot(u, v) > RE || G.Xmin(u, v) < 0.9 || G.vis(u, v) < 45 || !libre(u, v, 10)) continue;
          na++;
          const n = 5 + Math.floor(8 * hz(g, 42)), ang = TAU * hz(g, 43);
          for (let j = 0; j < n; j++) {
            const a = ang + (hz(g * 31 + j, 44) - 0.5) * 1.2, d = 16 * (hz(g * 31 + j, 45) - 0.5) * 1.6, o = 6 * (hz(g * 31 + j, 46) - 0.5);
            const uu = u + Math.cos(ang) * d - Math.sin(ang) * o, vv = v + Math.sin(ang) * d + Math.cos(ang) * o, rr = 0.9 + 2.6 * hz(g * 31 + j, 47);
            gema(solido, Eg(uu, vv, rr * 0.18), rr * 1.4 * M, rr * 0.8 * M, rr * M, a, cRoca.clone().multiplyScalar(0.84 + 0.3 * hz(g * 31 + j, 48)));
          }
        }
        for (let g = 0; g < 900; g++) {
          const u = -RE + 2 * RE * hz(g, 50), v = -RE + 2 * RE * hz(g, 51);
          if (Math.hypot(u, v) > RE + 30 || G.Xmin(u, v) < 0.55 || !libre(u, v, 1)) continue;
          if (ruido(u, v, 26, 14) < 0.5 && hz(g, 52) < 0.65) continue;
          const rr = 0.3 + 0.7 * hz(g, 53);
          gema(solido, Eg(u, v, rr * 0.15), rr * 1.3 * M, rr * 0.6 * M, rr * M, TAU * hz(g, 54), cRoca.clone().multiplyScalar(0.8 + 0.35 * hz(g, 55)));
        }

        // ================= pinos, cipreses y juníperos: arriba, en las crestas y en manchones de la ladera
        const pino = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.35 * M, P[2]], 0.035 * al * M, 5, cTronco);
          for (let j = 0; j < 3; j++) cono(veg, [P[0], P[1] + al * (0.22 + 0.22 * j) * M, P[2]], al * (0.27 - 0.06 * j) * M, al * (0.42 - 0.06 * j) * M, 8,
            cPino.clone().multiplyScalar(0.86 + 0.22 * hz(k, 60 + j)));
        };
        const cipres = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.3 * M, P[2]], [P[0], P[1] + al * 0.15 * M, P[2]], 0.04 * al * M, 5, cTronco);
          cono(veg, [P[0], P[1] + al * 0.08 * M, P[2]], al * 0.15 * M, al * 0.95 * M, 9, cCipres.clone().multiplyScalar(0.85 + 0.25 * hz(k, 63)));
        };
        const junipero = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.2 * M, P[2]], [P[0], P[1] + al * 0.3 * M, P[2]], 0.05 * al * M, 5, cTronco);
          for (let j = 0; j < 3; j++) { const a = TAU * hz(k, 64 + j), rr = j ? al * 0.16 : 0;
            gema(veg, [P[0] + Math.cos(a) * rr * M, P[1] + al * (0.55 + 0.12 * j) * M, P[2] + Math.sin(a) * rr * M], al * 0.34 * M, al * 0.36 * M, al * 0.32 * M, a,
              cJuni.clone().multiplyScalar(0.84 + 0.26 * hz(k, 67 + j))); }
        };
        const NT = clamp(p.arboles | 0, 0, 400);
        let nT = 0;
        for (let g = 0; g < 600 && nT < NT; g++) {
          const cu = -RE + 2 * RE * hz(g, 70), cv = -RE + 2 * RE * hz(g, 71);
          if (Math.hypot(cu, cv) > RE + 50) continue;
          const xm = G.Xmin(cu, cv), h = G.vis(cu, cv), arriba = xm > 0.85 && h > 45;
          if (!(arriba ? hz(g, 72) < 0.55 : xm > 0.28 && bosque(cu, cv) > 0.3)) continue;
          const n = 3 + Math.floor((arriba ? 7 : 12) * hz(g, 73)), R = 7 + 20 * hz(g, 74);
          for (let j = 0; j < n && nT < NT; j++) {
            const k = g * 41 + j, a = TAU * hz(k, 75), d = R * Math.sqrt(hz(k, 76)), u = cu + Math.cos(a) * d, v = cv + Math.sin(a) * d;
            if (!libre(u, v, 3) || G.Xmin(u, v) < 0.22) continue;
            const P = Eg(u, v, 0), t = hz(k, 77);
            if (t < 0.55) pino(P, 9 + 9 * hz(k, 78), k); else if (t < 0.82) cipres(P, 8 + 7 * hz(k, 78), k); else junipero(P, 3 + 3.5 * hz(k, 78), k);
            nT++;
          }
        }
        // ---- con suelo propio, la sierra de afuera: pinos y juníperos en grupos (en la ladera y arriba, nunca en el fondo
        // del valle ni en el río), roca clara en lo alto y piedras sueltas; más ralo hacia la orilla del mundo
        if (SP) {
          const { X0, X1, Y0, Y1, fz } = FU, area = (X1 - X0) * (Y1 - Y0) / (M * M), dentro = Math.PI * (RE + 60) * (RE + 60);
          const fx = Math.max(0, area - dentro) / dentro;
          const pinoL = (P, al, k) => {       // el de lejos: menos caras, la misma silueta
            tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.35 * M, P[2]], 0.035 * al * M, 4, cTronco);
            for (let j = 0; j < 2; j++) cono(veg, [P[0], P[1] + al * (0.25 + 0.3 * j) * M, P[2]], al * (0.27 - 0.07 * j) * M, al * (0.5 - 0.08 * j) * M, 7,
              cPino.clone().multiplyScalar(0.86 + 0.22 * hz(k, 60 + j)));
          };
          const NTF = Math.round(clamp(NT * 0.55 * fx, 0, 520));
          let nF = 0;
          for (let g = 0; g < NTF * 4 && nF < NTF; g++) {
            const [cu, cv] = L2W(X0 + (X1 - X0) * hz(g, 400), Y0 + (Y1 - Y0) * hz(g, 401)), rr = Math.hypot(cu, cv);
            if (rr < RE + 40 || FU.fzL(cu, cv) < 0.6) continue;
            const xm = G.Xmin(cu, cv), arriba = xm > 0.85;
            if (!(arriba ? hz(g, 402) < 0.4 : xm > 0.32 && bosque(cu, cv) > 0.3)) continue;
            const n = 4 + Math.floor(10 * hz(g, 403)), R = 10 + 26 * hz(g, 404);
            for (let j = 0; j < n && nF < NTF; j++) {
              const k = 50000 + g * 41 + j, a = TAU * hz(k, 75), d = R * Math.sqrt(hz(k, 76)), u = cu + Math.cos(a) * d, v = cv + Math.sin(a) * d;
              if (G.Xmin(u, v) < 0.28 || enRio(u, v, 4) || FU.fzL(u, v) < 0.5) continue;
              const P = Eg(u, v, 0);
              if (hz(k, 77) < 0.62) pinoL(P, 9 + 9 * hz(k, 78), k); else junipero(P, 3 + 3.5 * hz(k, 78), k);
              nF++;
            }
          }
          for (let g = 0, na = 0, NAF = Math.round(clamp(8 * fx, 0, 60)); g < 900 && na < NAF; g++) {
            const [u, v] = L2W(X0 + (X1 - X0) * hz(g, 410), Y0 + (Y1 - Y0) * hz(g, 411));
            if (Math.hypot(u, v) < RE + 30 || FU.fzL(u, v) < 0.6 || G.Xmin(u, v) < 0.9 || hV(u, v) < 42) continue;
            na++;
            const n = 5 + Math.floor(8 * hz(g, 412)), ang = TAU * hz(g, 413);
            for (let j = 0; j < n; j++) {
              const kk = 70000 + g * 31 + j, a = ang + (hz(kk, 44) - 0.5) * 1.2, d = 20 * (hz(kk, 45) - 0.5) * 1.6, o = 7 * (hz(kk, 46) - 0.5);
              const uu = u + Math.cos(ang) * d - Math.sin(ang) * o, vv = v + Math.sin(ang) * d + Math.cos(ang) * o, r2 = 1.0 + 2.8 * hz(kk, 47);
              gema(solido, Eg(uu, vv, r2 * 0.18), r2 * 1.4 * M, r2 * 0.8 * M, r2 * M, a, cRoca.clone().multiplyScalar(0.84 + 0.3 * hz(kk, 48)));
            }
          }
        }

        // ================= los cultivos: milpa en la ladera (maíz con calabaza), trigo en el fondo, papa y haba arriba
        parcelas.forEach((q, ip) => {
          const pt = (a, b, lev) => Eg(q.cu + q.ea[0] * a + q.eb[0] * b, q.cv + q.ea[1] * a + q.eb[1] * b, lev);
          const acc = q.ald >= 0 ? null : cultivo;
          q.acc = acc;
          q.dibujar = (dst) => {
            const P = [], Cc = [];
            for (let i = 0; i <= 10; i++) { const a = -q.la / 2 + q.la * i / 10, f = [], fc = [];
              for (let j = 0; j <= 8; j++) { const b = -q.lb / 2 + q.lb * j / 8; f.push(pt(a, b, 0.07)); fc.push((q.clase === 1 ? cTrigo.clone().lerp(cSurco, 0.4) : cSurco).clone().multiplyScalar(0.9 + 0.15 * ruido(a + q.cu, b + q.cv, 9, 93))); }
              P.push(f); Cc.push(fc); }
            lamina(dst, P, Cc);
            const paso = [1.3, 0.8, 1.5, 1.7][q.clase], alto = [1.9, 0.75, 0.45, 0.9][q.clase], ccol = [cMilpa, cTrigo, cPapa, cHaba][q.clase];
            for (let b = -q.lb / 2 + 1; b <= q.lb / 2 - 1 + 1e-6; b += paso) {
              const R = [], Rc = [], ws = q.clase === 1 ? paso * 0.48 : paso * 0.34;
              for (let i = 0; i <= 10; i++) { const a = -q.la / 2 + 1 + (q.la - 2) * i / 10, h = alto * (0.82 + 0.3 * ruido(a + q.cu * 3, b + q.cv * 3, 4, 94));
                const cc = ccol.clone().multiplyScalar(0.82 + 0.3 * ruido(a + q.cu, b, 5, 95));
                R.push([pt(a, b - ws, 0.07), pt(a, b, h), pt(a, b + ws, 0.07)]); Rc.push([cc.clone().multiplyScalar(0.8), cc, cc.clone().multiplyScalar(0.8)]); }
              lamina(dst, R, Rc);
              if (q.clase === 0) for (let a = -q.la / 2 + 2; a < q.la / 2 - 1.5; a += 3.1) {
                const kk = ip * 997 + Math.round(a * 7 + b * 31);
                gema(dst, pt(a, b, alto * (1.02 + 0.08 * hz(kk, 96))), 0.16 * M, 0.32 * M, 0.16 * M, 0, cEspiga.clone().multiplyScalar(0.85 + 0.3 * hz(kk, 97)));
              }
              if (q.clase === 3) for (let a = -q.la / 2 + 2; a < q.la / 2 - 1.5; a += 2.4) gema(dst, pt(a, b, alto * 0.9), 0.4 * M, 0.32 * M, 0.4 * M, TAU * hz(ip + Math.round(a * 5), 98), cHaba.clone().multiplyScalar(0.85 + 0.25 * hz(ip + Math.round(a * 5), 99)));
            }
            if (q.clase === 0) for (let j = 0; j < 7; j++) {               // la calabaza entre los surcos
              const a = (hz(ip * 13 + j, 100) - 0.5) * (q.la - 3), b = (hz(ip * 13 + j, 101) - 0.5) * (q.lb - 3);
              gema(dst, pt(a, b + 0.65, 0.3), 0.42 * M, 0.3 * M, 0.38 * M, 0, cCalabaza.clone().multiplyScalar(0.85 + 0.3 * hz(ip * 13 + j, 102)));
            }
          };
          if (acc) q.dibujar(acc);
        });

        // ================= las casas (hoy) y los ranchos (origen)
        const marco = (cu, cv, ang, L, Wd) => {
          const a = ang + rb, ax = Math.cos(a), ay = Math.sin(a), [cx, cy] = W2(cu, cv), g0 = ctx.suelo(cx, cy), ca = Math.cos(ang), sa = Math.sin(ang);
          const hc = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => G.vis(cu + ca * i * L - sa * j * Wd, cv + sa * i * L + ca * j * Wd));
          const hmin = Math.min(...hc), hmax = Math.max(...hc), hmed = (hmin + hmax) / 2 + 0.12, y0 = g0 + hmed * M;
          const F = (s, t, y) => [cx + (ax * s - ay * t) * M, y0 + y * M, -(cy + (ay * s + ax * t) * M)];
          const L2 = (s, t) => [cu + ca * s - sa * t, cv + sa * s + ca * t];
          return { F, L2, S: [ax, 0, -ay], T: [-ay, 0, -ax], baja: hmin - hmed };
        };
        const caja = (acc, B, s0, s1, t0, t1, y0, y1, col, sinTapa) => {
          const F = B.F;
          if (!sinTapa) cara(acc, [F(s0, t0, y1), F(s1, t0, y1), F(s1, t1, y1), F(s0, t1, y1)], col, UP);
          cara(acc, [F(s1, t0, y0), F(s1, t1, y0), F(s1, t1, y1), F(s1, t0, y1)], col, B.S);
          cara(acc, [F(s0, t0, y0), F(s0, t1, y0), F(s0, t1, y1), F(s0, t0, y1)], col, neg(B.S));
          cara(acc, [F(s0, t1, y0), F(s1, t1, y0), F(s1, t1, y1), F(s0, t1, y1)], col, B.T);
          cara(acc, [F(s0, t0, y0), F(s1, t0, y0), F(s1, t0, y1), F(s0, t0, y1)], col, neg(B.T));
        };
        const vano = (ac, B, tf, lado, s0, s1, y0, y1, prendido) => {
          const F = B.F, t = tf + lado * 0.04, ref = lado > 0 ? B.T : neg(B.T);
          cara(prendido ? ac.focos : ac.cuerpo, [F(s0, t, y0), F(s1, t, y0), F(s1, t, y1), F(s0, t, y1)], prendido ? cLuz : cHueco, ref);
          cara(ac.cuerpo, [F(s0 - 0.08, t, y1), F(s1 + 0.08, t, y1), F(s1 + 0.08, t, y1 + 0.1), F(s0 - 0.08, t, y1 + 0.1)], cMadera, ref);
          if (prendido) brillos.push(F((s0 + s1) / 2, tf + lado * 0.5, (y0 + y1) / 2));
        };
        const techoDos = (acc, B, L, Wd, H, ov, col, tipo) => {               // a dos aguas, cumbrera a lo largo de s
          const rise = Wd * (tipo === 1 ? 0.78 : 0.42), yR = H + rise, th = tipo === 1 ? 0.28 : 0.07, kk = Math.floor(L * 100 + Wd * 10);
          const n = Math.max(6, Math.round((2 * L + 2 * ov) / (tipo === 0 ? 0.35 : tipo === 2 ? 0.25 : 0.6)));
          for (const sg of [1, -1]) {
            for (let i = 0; i < n; i++) {
              const a = -L - ov + (2 * L + 2 * ov) * i / n, b = -L - ov + (2 * L + 2 * ov) * (i + 1) / n;
              const cc = col.clone().multiplyScalar((sg > 0 ? 1 : 0.92) * (tipo === 1 ? 0.92 + 0.12 * hz(kk + i, 113) : i % 2 ? 0.86 : 1.02));
              cara(acc, [B.F(a, sg * (Wd + ov), H - ov * rise / Wd + th), B.F(b, sg * (Wd + ov), H - ov * rise / Wd + th), B.F(b, 0, yR + th), B.F(a, 0, yR + th)], cc, null);
            }
            cara(acc, [B.F(-L - ov, sg * (Wd + ov), H - ov * rise / Wd), B.F(L + ov, sg * (Wd + ov), H - ov * rise / Wd), B.F(L + ov, sg * (Wd + ov), H - ov * rise / Wd + th), B.F(-L - ov, sg * (Wd + ov), H - ov * rise / Wd + th)], col.clone().multiplyScalar(0.7), sg > 0 ? B.T : neg(B.T));
          }
          caja(acc, B, -L - ov, L + ov, -0.14, 0.14, yR + th - 0.02, yR + th + 0.12, col.clone().multiplyScalar(0.8));
          return yR;
        };
        const lamTecho = (acc, B, s0, s1, t0, t1, yA, yB, col) => {
          const F = B.F, n = Math.max(4, Math.min(18, Math.round((s1 - s0) / 0.5)));
          for (let i = 0; i < n; i++) {
            const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n;
            cara(acc, [F(a, t0, yB + 0.06), F(b, t0, yB + 0.06), F(b, t1, yA + 0.06), F(a, t1, yA + 0.06)], col.clone().multiplyScalar(i % 2 ? 0.86 : 1.02), null);
          }
          cara(acc, [F(s0, t0, yB), F(s1, t0, yB), F(s1, t1, yA), F(s0, t1, yA)], col.clone().multiplyScalar(0.42), [0, -1, 0]);
        };
        // una casa: tipo 0 block + lámina · 1 block + losa · 2 adobe + teja · 3 bahareque + paja · 4 bahareque + tejamanil · 5 rancho (origen)
        const casa = (ac, c) => {
          const k = c.k, L = c.L, Wd = c.Wd, H = c.H, tp = c.tipo, B = marco(c.u, c.v, c.ang, L + 0.2, Wd + 0.2);
          const block = tp <= 1, cm = (block ? cBlock : tp === 2 ? cAdobe : cBahareque).clone().multiplyScalar(0.9 + 0.14 * hz(k, 125));
          caja(ac.cuerpo, B, -L - 0.18, L + 0.18, -Wd - 0.18, Wd + 0.18, B.baja - 0.45, 0.3, (block ? cLosa : cPiedra).clone().multiplyScalar(0.9));
          caja(ac.cuerpo, B, -L, L, -Wd, Wd, 0.3, H, cm, true);
          if (tp <= 2) {                                              // las hiladas del block o del adobe
            const paso = block ? 0.4 : 0.42;
            for (let y = 0.3 + paso; y < H - 0.05; y += paso) for (const sg of [1, -1]) {
              cara(ac.cuerpo, [B.F(-L, sg * (Wd + 0.012), y), B.F(L, sg * (Wd + 0.012), y), B.F(L, sg * (Wd + 0.012), y + 0.025), B.F(-L, sg * (Wd + 0.012), y + 0.025)], cm.clone().multiplyScalar(0.8), sg > 0 ? B.T : neg(B.T));
              cara(ac.cuerpo, [B.F(sg * (L + 0.012), -Wd, y), B.F(sg * (L + 0.012), Wd, y), B.F(sg * (L + 0.012), Wd, y + 0.025), B.F(sg * (L + 0.012), -Wd, y + 0.025)], cm.clone().multiplyScalar(0.8), sg > 0 ? B.S : neg(B.S));
            }
          } else for (let s = -L + 0.25; s < L; s += 0.3) for (const sg of [1, -1])   // los horcones y varas del bahareque o del rancho
            cara(ac.cuerpo, [B.F(s, sg * (Wd + 0.012), 0.3), B.F(s + 0.07, sg * (Wd + 0.012), 0.3), B.F(s + 0.07, sg * (Wd + 0.012), H), B.F(s, sg * (Wd + 0.012), H)], cMadera.clone().multiplyScalar(0.85), sg > 0 ? B.T : neg(B.T));
          const on = noche && hoy && hz(k, 126) < 0.75;
          vano(ac, B, Wd, 1, -0.45, 0.45, 0.3, 2.0, false);
          if (tp !== 5) vano(ac, B, Wd, 1, L * 0.5 - 0.4, L * 0.5 + 0.4, 1.1, 1.7, on);
          if (block) vano(ac, B, -Wd, -1, -0.4, 0.4, 1.1, 1.7, noche && hoy && hz(k, 127) < 0.4);
          if (tp === 0) {                                             // lámina a un agua: la pared de enfrente sube
            for (const ss of [-L, L]) cara(ac.cuerpo, [B.F(ss, -Wd, H), B.F(ss, Wd, H), B.F(ss, Wd, H + 0.5), B.F(ss, -Wd, H)], cm, ss > 0 ? B.S : neg(B.S));
            cara(ac.cuerpo, [B.F(-L, Wd, H), B.F(L, Wd, H), B.F(L, Wd, H + 0.5), B.F(-L, Wd, H + 0.5)], cm, B.T);
            lamTecho(ac.techo, B, -L - 0.4, L + 0.4, -Wd - 0.5, Wd + 0.5, H + 0.6, H - 0.05, cLamina.clone().multiplyScalar(0.9 + 0.14 * hz(k, 128)));
            if (hz(k, 130) < 0.5) for (let q = 0; q < 3; q++) gema(ac.techo, B.F(-L * 0.6 + q * L * 0.6, -Wd * 0.2 + 0.4 * q, H + 0.35 + 0.12 * q), 0.2 * M, 0.13 * M, 0.17 * M, q, cPiedra);
          } else if (tp === 1) {                                      // losa: la placa, su borde y las varillas de la que sigue
            caja(ac.techo, B, -L - 0.15, L + 0.15, -Wd - 0.15, Wd + 0.15, H, H + 0.22, cLosa.clone().multiplyScalar(0.95 + 0.1 * hz(k, 128)));
            for (const [s0, s1, t0, t1] of [[-L - 0.15, L + 0.15, Wd, Wd + 0.15], [-L - 0.15, L + 0.15, -Wd - 0.15, -Wd], [-L - 0.15, -L, -Wd, Wd], [L, L + 0.15, -Wd, Wd]])
              caja(ac.techo, B, s0, s1, t0, t1, H + 0.22, H + 0.4, cLosa.clone().multiplyScalar(0.85));
            if (hz(k, 130) < 0.55) for (const [s, t] of [[-L, -Wd], [L, -Wd], [L, Wd], [-L, Wd]]) for (const o of [-0.08, 0.08])
              tubo(ac.techo, B.F(s * 0.92 + o, t * 0.9, H + 0.25), B.F(s * 0.92 + o, t * 0.9, H + 0.95), 0.012 * M, 4, cMadera.clone().lerp(tonos.asfalto, 0.5));
          } else {
            const tt = tp === 2 ? 0 : tp === 4 ? 2 : 1, col = [cTeja, cPaja, cTejaman][tt].clone().multiplyScalar(0.92 + 0.12 * hz(k, 128));
            const yR = H + Wd * (tt === 1 ? 0.78 : 0.42);
            for (const ss of [-L, L]) cara(ac.cuerpo, [B.F(ss, -Wd, H), B.F(ss, Wd, H), B.F(ss, 0, yR), B.F(ss, 0, yR)], cm, ss > 0 ? B.S : neg(B.S));
            techoDos(ac.techo, B, L, Wd, H, tt === 1 ? 0.6 : 0.45, col, tt);
          }
          if (hz(k, 129) < (hoy ? 0.5 : 0.45)) humos.push({ P: B.F(-L * 0.5, 0, H + Wd * 0.7), f: hz(k, 131), ald: ac.id });
          c.puerta = B.L2(0, Wd + 1.3);
          // la leña junto a la casa (y su hachero)
          if (hz(k, 132) < (hoy ? 0.55 : 0.4)) {
            const pl = B.L2(-L - 1.4, Wd * 0.3), BL = marco(pl[0], pl[1], c.ang, 0.7, 0.4);
            for (let q = 0; q < 5; q++) for (let r2 = 0; r2 < 3 - (q % 2); r2++)
              tubo(ac.cuerpo, BL.F(-0.6, -0.3 + q * 0.15, 0.1 + r2 * 0.14), BL.F(0.6, -0.3 + q * 0.15, 0.1 + r2 * 0.14), 0.065 * M, 5, cMadera.clone().multiplyScalar(0.85 + 0.3 * hz(k + q * 3 + r2, 133)));
            c.lena = B.L2(-L - 2.6, Wd * 0.3 + 0.8);
          }
          // el temazcal de piedra y lodo en el patio (hoy, detalle)
          if (hoy && tp !== 5 && hz(k, 134) < 0.32) {
            const pc = B.L2(L + 2.2, -Wd * 0.2), BT = marco(pc[0], pc[1], c.ang, 1.0, 0.8);
            caja(ac.cuerpo, BT, -0.95, 0.95, -0.75, 0.75, BT.baja - 0.3, 0.95, cPiedra.clone().multiplyScalar(0.88));
            for (let y = 0.25; y < 0.95; y += 0.24) cara(ac.cuerpo, [BT.F(-0.95, 0.762, y), BT.F(0.95, 0.762, y), BT.F(0.95, 0.762, y + 0.03), BT.F(-0.95, 0.762, y + 0.03)], cPiedra.clone().multiplyScalar(0.7), BT.T);
            gema(ac.cuerpo, BT.F(0, 0, 0.98), 1.08 * M, 0.42 * M, 0.85 * M, c.ang + rb, cTierra.clone().lerp(cAdobe, 0.4));
            cara(ac.cuerpo, [BT.F(-0.28, 0.79, 0.05), BT.F(0.28, 0.79, 0.05), BT.F(0.28, 0.79, 0.6), BT.F(-0.28, 0.79, 0.6)], cHueco, BT.T);
          }
        };

        // ================= cada aldea: su patio, sus casas, su milpa; una malla por aldea (en «origen» nacen y se tiñen)
        const grupos = [];
        ALD.forEach((a) => {
          const ac = { id: a.id, cuerpo: nueva(), techo: nueva(), focos: nueva(), patio: nueva() };
          // el patio: tierra apisonada en un disco irregular pegado al suelo
          {
            const P = [], Cc = [], ph2 = TAU * hz(a.id, 140), Rp = a.Ra + 5;
            for (let ir = 0; ir <= 7; ir++) { const f = [], fc = [];
              for (let is = 0; is <= 40; is++) { const th = TAU * is / 40, R = Rp * (ir / 7) * (1 + 0.14 * Math.sin(3 * th + ph2) + 0.07 * Math.sin(5 * th + 2 * ph2));
                const u = a.u + R * Math.cos(th), v = a.v + R * Math.sin(th);
                f.push(Eg(u, v, 0.16)); fc.push(cTierra.clone().lerp(cPasto, 0.2 + 0.25 * ruido(u, v, 7, 141)).multiplyScalar(ir === 7 ? 0.97 : 1)); }
              P.push(f); Cc.push(fc); }
            lamina(ac.patio, P, Cc);
          }
          // las casas
          const n = a.tipo === "madre" ? 8 : a.tipo === "nueva" ? 4 : hoy ? 5 + Math.floor(4 * hz(a.id, 141)) : 4 + Math.floor(3 * hz(a.id, 141));
          a.casas = [];
          for (let g = 0; g < 400 && a.casas.length < n; g++) {
            const th = TAU * hz(a.id * 401 + g, 142), d = 4 + (a.Ra - 5) * Math.sqrt(hz(a.id * 401 + g, 143)), u = a.u + d * Math.cos(th), v = a.v + d * Math.sin(th);
            if (enRio(u, v, 5) || G.Xmin(u, v) > 0.45 || dVer(u, v) < 5.5 || enParc(u, v, 3) || a.casas.some((c) => Math.hypot(c.u - u, c.v - v) < 10)) continue;
            if (molino && Math.hypot(u - molino.u, v - molino.v) < 10) continue;
            const [gu, gv] = grad(u, v), down = Math.hypot(gu, gv) > 0.02 ? Math.atan2(-gv, -gu) : Math.atan2(a.v - v, a.u - u) + Math.PI;
            const k = a.id * 1009 + g, q = hz(k, 124);
            const tipo = !hoy ? 5 : q < 0.38 ? 0 : q < 0.62 ? 1 : q < 0.82 ? 2 : q < 0.93 ? 3 : 4;
            a.casas.push({ u, v, k, tipo, ang: down - Math.PI / 2 + (hz(k, 144) - 0.5) * 0.5, L: 2.6 + 1.3 * hz(k, 120), Wd: 2.0 + 0.7 * hz(k, 121), H: tipo === 5 ? 2.1 : 2.45 + 0.35 * hz(k, 122) });
          }
          a.casas.forEach((c) => casa(ac, c));
          parcelas.filter((q) => q.ald === a.id).forEach((q) => q.dibujar(ac.cuerpo));
          // las mallas de la aldea
          const mP = malla.material({ desfase: 3 }), mC = malla.material({}), mT = malla.material({});
          mats.push(mP, mC, mT);
          const meshes = [malla.poner(ac.patio, mP, 2), malla.poner(ac.cuerpo, mC, 3), malla.poner(ac.techo, mT, 3)];
          if (ac.focos.pos.length) { const mF = malla.material({ desfase: 2, luz: true }); mats.push(mF); meshes.push(malla.poner(ac.focos, mF, 4)); if (mF.uniforms.uBrillo) mF.uniforms.uBrillo.value = noche ? 1.7 : 1; }
          grupos.push({ a, meshes, A3: Eg(a.u, a.v, 0), mP, mT });
        });

        // ================= el molino (hoy): una casita junto al río y su rueda de paletas que gira con el agua
        let rueda = null;
        if (molino) {
          const ac = { id: -1, cuerpo: solido, techo: solido, focos: solido };
          const ang = Math.atan2(molino.ea[1], molino.ea[0]);
          casa(ac, { u: molino.u, v: molino.v, k: 777, tipo: 2, ang, L: 2.0, Wd: 1.7, H: 2.3 });
          const R = 1.75, acc = nueva(), ex = [1, 0, 0];
          tubo(acc, [-0.45, 0, 0], [0.45, 0, 0], 0.16, 10, cMadera);
          for (let q = 0; q < 8; q++) {
            const a = TAU * q / 8, rd = [0, Math.cos(a), Math.sin(a)], tg = [0, -Math.sin(a), Math.cos(a)];
            bloque(acc, [0, rd[1] * 0.85, rd[2] * 0.85], rd, tg, ex, 0.85, 0.05, 0.05, cMadera.clone().multiplyScalar(0.9));
            bloque(acc, [0, rd[1] * 1.5, rd[2] * 1.5], rd, tg, ex, 0.3, 0.035, 0.4, cMadera.clone().multiplyScalar(1.05));
          }
          for (let q = 0; q < 16; q++) for (const x of [-0.36, 0.36]) {
            const a = TAU * (q + 0.5) / 16, rd = [0, Math.cos(a), Math.sin(a)], tg = [0, -Math.sin(a), Math.cos(a)];
            bloque(acc, [x, rd[1] * R, rd[2] * R], rd, tg, ex, 0.06, R * Math.sin(Math.PI / 16) * 1.05, 0.05, cMadera.clone().multiplyScalar(0.8));
          }
          for (let i = 0; i < acc.pos.length; i++) acc.pos[i] *= M;
          // el eje de la rueda (de un lado al otro del río) y el agua que baja por debajo
          const lc = G.latc(molino.al, molino.k), hw = G.vis(molino.al * molino.ea[0] - lc * molino.ea[1], molino.al * molino.ea[1] + lc * molino.ea[0]) + 0.3;
          const P = E(molino.wu, molino.wv, hw + 1.1), en3 = T3(molino.en[0], molino.en[1]), aguas = T3(molino.ea[0], molino.ea[1]);
          const beta = Math.atan2(-en3[2], en3[0]);
          // ¿hacia dónde gira? el borde de abajo va con el agua
          const sb = Math.sin(beta), cb = Math.cos(beta), menosZ = [-sb, 0, -cb], signo = menosZ[0] * aguas[0] + menosZ[2] * aguas[2] > 0 ? 1 : -1;
          const mat = malla.material({}); mats.push(mat);
          const mesh = new THREE.Mesh(malla.geometria(acc), mat); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
          mesh.position.set(P[0], P[1], P[2]); mesh.rotation.order = "YXZ"; mesh.rotation.y = beta;
          rueda = { mesh, signo };
          // el soporte: dos postes a los lados del eje
          for (const o of [-0.6, 0.6]) { const pu = molino.wu + molino.en[0] * o, pv = molino.wv + molino.en[1] * o;
            tubo(solido, E(pu, pv, hw - 0.5), E(pu, pv, hw + 1.2), 0.09 * M, 6, cMadera.clone().multiplyScalar(0.8)); }
        }

        // ================= las mallas fijas
        poner(tierra, { desfase: 0 }, 2);
        // la de afuera es suelo del mundo, no la pieza: no se aviva con «resaltar» (y cede ante la fina donde se cruzan)
        if (tierraF && tierraF.idx.length) malla.poner(tierraF, malla.material({ desfase: -1 }), 2);
        poner(agua, { desfase: 2 }, 2);
        if (camino.pos.length) poner(camino, { desfase: 4 }, 2);
        if (suelos.pos.length) poner(suelos, { desfase: 3 }, 2);
        if (cultivo.pos.length) poner(cultivo, { desfase: 3 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);

        // ================= lo que se mueve en shaders: brillos de ventanas, humo, destellos del agua
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 170); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const matB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 30.0); vA = 0.85 + 0.1 * sin(uT * 6.1 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, matB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        let humo = null;
        if (humos.length) {
          const NPh = 7, g = new THREE.BufferGeometry(), pos = new Float32Array(humos.length * NPh * 3), fa = new Float32Array(humos.length * NPh * 2), ak = new Float32Array(humos.length * NPh).fill(1);
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { pos.set(h.P, (i * NPh + j) * 3); fa[(i * NPh + j) * 2] = h.f; fa[(i * NPh + j) * 2 + 1] = j / NPh; } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2)); g.setAttribute("aK", new THREE.BufferAttribute(ak, 1));
          const vi = [Math.cos(rb + 2.2), -Math.sin(rb + 2.2)];
          const matH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.16 : 0.42 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec2 aF; attribute float aK; varying float vA; void main(){ float a = fract(uT / 8.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 8.0, a * 10.0, uV.y * a * a * 8.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK > 0.01 ? clamp((1.0 + 3.2 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 60.0) : 0.0; vA = aK * (1.0 - a) * smoothstep(0.0, 0.15, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, matH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
          humo = { g, NPh };
        }
        const mkPts = (n, attrs, vs, fs, orden, aditivo, col) => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(n * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, cA: { value: col.clone() }, uK: { value: 1 } },
            transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: vs, fragmentShader: sRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return { g, mat };
        };
        const NGk = SP ? 96 : 48, destellos = mkPts(NGk * NV, [["aA", 1]],
          "uniform float uPx, uM; attribute float aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(2.2 * uM * uPx / max(1e-3, -mv.z), 1.2, 10.0); vA = aA; }",
          "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 3.0); gl_FragColor = vec4(srgb(cA) * a, a); }", 7, true, cBrilloAgua);
        destellos.mat.uniforms.uK.value = noche ? 0.35 : 0.7;
        const gl = Array.from({ length: NGk * NV }, (_, i) => ({ k: Math.floor(i / NGk), s0: hz(i, 200), o: (hz(i, 201) - 0.5) * 1.5, f: hz(i, 202), vel: 1.8 + 1.4 * hz(i, 203) }));

        // ================= los pulsos (hoy): un disco pegado al suelo de cada aldea, con un anillo que crece al llegar
        const discos = [];
        if (hoy) ALD.forEach((a, i) => {
          if (i === 0 || a.tipo !== "valle") return;
          const NR = 12, NS = 44, R = 34, pos = [], aR = [], idx = [];
          for (let ir = 0; ir <= NR; ir++) for (let is = 0; is <= NS; is++) {
            const rr = R * ir / NR, th = TAU * is / NS, u = a.u + rr * Math.cos(th), v = a.v + rr * Math.sin(th);
            pos.push(...Eg(u, v, 0.5)); aR.push(rr);
          }
          for (let ir = 0; ir < NR; ir++) for (let is = 0; is < NS; is++) { const q = ir * (NS + 1) + is; idx.push(q, q + NS + 1, q + 1, q + 1, q + NS + 1, q + NS + 2); }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aR", new THREE.BufferAttribute(new Float32Array(aR), 1)); g.setIndex(idx);
          const col = p.tonos ? CAT[(i - 1) % CAT.length].clone() : cMadre.clone();
          const mat = new THREE.ShaderMaterial({ uniforms: { uR: { value: 0 }, uA: { value: 0 }, uF: { value: 0 }, cA: { value: col } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
            vertexShader: "attribute float aR; varying float vR; void main(){ vR = aR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uR, uA, uF; varying float vR; void main(){ float d = (vR - uR) / 2.4; float a = uA * (exp(-d * d) + 0.2 * (1.0 - smoothstep(0.0, uR + 0.01, vR))); float f = uF * exp(-pow((vR - 27.0) / 1.3, 2.0)); a = max(a, f); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), min(1.0, a)); }" });
          const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; scene.add(mesh);
          discos.push({ i, a, mat, mesh });
        });
        const pzs = (ctx.M && (ctx.M.piezas || (ctx.M.mundo && ctx.M.mundo.piezas))) || [];   // resuelto: MAQUETA.piezas
        const camId = p.caminante || ((pzs.find((q) => q.tipo === "actor" && q.camino === p.id + ".vereda") || {}).id) || null;
        const camOk = !!camId && ((pzs.find((q) => q.id === camId) || {}).camino === p.id + ".vereda");

        // ================= el rebaño (hoy): ovejas que pastan arriba, con su pastora (de día)
        const ovejas = [];
        if (rebano) {
          const acc = nueva();
          gema(acc, [0, 0.72, 0], 0.62, 0.36, 0.38, 0, cLana);
          gema(acc, [-0.15, 0.82, 0], 0.45, 0.3, 0.33, 0, cLana.clone().multiplyScalar(1.04));
          gema(acc, [0.68, 0.72, 0], 0.2, 0.14, 0.12, 0, cCara);
          gema(acc, [0.6, 0.8, 0.12], 0.05, 0.03, 0.1, 0, cCara); gema(acc, [0.6, 0.8, -0.12], 0.05, 0.03, 0.1, 0, cCara);
          for (const [x, z] of [[0.35, 0.16], [0.35, -0.16], [-0.38, 0.16], [-0.38, -0.16]]) bloque(acc, [x, 0.25, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.045, 0.25, 0.045, cCara);
          for (let i = 0; i < acc.pos.length; i++) acc.pos[i] *= M;
          const geom = malla.geometria(acc), matO = malla.material({}); mats.push(matO);
          const NO = clamp(p.ovejas | 0, 0, 30);
          for (let i = 0; i < NO; i++) {
            const mesh = new THREE.Mesh(geom, matO); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = !noche; scene.add(mesh);
            const a = TAU * hz(i, 220), d = (3 + 2.2 * Math.sqrt(NO)) * Math.sqrt(hz(i, 221));
            ovejas.push({ mesh, ou: Math.cos(a) * d, ov: Math.sin(a) * d, f: TAU * hz(i, 222), w: 0.15 + 0.15 * hz(i, 223), rumbo: TAU * hz(i, 224), esc: 0.85 + 0.25 * hz(i, 225) });
          }
        }
        const centroR = (t) => rebano ? [rebano[0] + 16 * Math.sin(t / 40 + ph), rebano[1] + 18 * Math.sin(t / 55 + 0.5 * ph)] : [0, 0];

        // ================= la gente: cada quien con su lugar y su pose, función de t
        const gente = [];
        const nuevaG = (o) => { const g = Object.assign({ tipo: gente.length % 2 ? "mujer" : "persona", color: null, pose: "de_pie" }, o); gente.push(g); return g; };
        const nVer = (a) => { let b = 0, m = 1e9; VP.forEach((q, i) => { const d = Math.hypot(q[0] - a.u, q[1] - a.v); if (d < m) { m = d; b = i; } }); return b; };
        const fijo = (u, v, du, dv, pose) => () => ({ u, v, du, dv, pose, vel: 0, k: 1 });
        if (hoy) {
          ALD.forEach((a) => {
            if (a.tipo !== "valle") return;
            const n = clamp(p.personas | 0, 0, 12), parc = parcelas.filter((q) => q.ald === a.id), casas = a.casas;
            const iv = VP.length ? nVer(a) : 0, dir = iv + 14 < VP.length ? 1 : -1;
            for (let r = 0; r < n; r++) {
              const k = a.id * 31 + r, rol = r % 8;
              if ((rol === 0 || rol === 5) && parc.length) {          // en la milpa
                const q = parc[r % parc.length], aa = (hz(k, 230) - 0.5) * (q.la - 4), bb = Math.round(((hz(k, 231) - 0.5) * (q.lb - 3)) / 1.3) * 1.3 + 0.65;
                nuevaG({ f: fijo(q.cu + q.ea[0] * aa + q.eb[0] * bb, q.cv + q.ea[1] * aa + q.eb[1] * bb, q.ea[0], q.ea[1], rol === 0 ? "cosechar" : "rastrillar"), campo: true });
              } else if ((rol === 1 || rol === 2) && casas.length) {  // dos que platican en el patio
                const c = casas[(r >> 1) % casas.length], [pu, pv] = c.puerta, th = TAU * hz(a.id * 7 + (r >> 1), 232), o = rol === 1 ? 0.75 : -0.75;
                nuevaG({ f: fijo(pu + Math.cos(th) * o, pv + Math.sin(th) * o, -Math.cos(th) * Math.sign(o), -Math.sin(th) * Math.sign(o), rol === 1 ? "hablar" : "gesticular") });
              } else if ((rol === 3 || rol === 7) && VP.length > 12 && p.vereda) {   // camina por la vereda, de ida y vuelta
                const i0 = iv + dir * (rol === 3 ? 2 : 5), i1 = Math.max(0, Math.min(VP.length - 1, iv + dir * (rol === 3 ? 14 : 11)));
                const seg = []; for (let i = i0; dir > 0 ? i <= i1 : i >= i1; i += dir) if (VP[i]) seg.push(VP[i]);
                if (seg.length < 2) continue;
                const Ls = [0]; for (let i = 1; i < seg.length; i++) Ls.push(Ls[i - 1] + Math.hypot(seg[i][0] - seg[i - 1][0], seg[i][1] - seg[i - 1][1]));
                const LT = Ls[Ls.length - 1] || 1, per = 2 * LT / 1.1, f0 = hz(k, 233);
                nuevaG({ campo: true, f: (t) => {
                  const q = ((t / per + f0) % 1 + 1) % 1, ida = q < 0.5, s = (ida ? q * 2 : 2 - q * 2) * LT;
                  let i = 1; while (i < Ls.length - 1 && Ls[i] < s) i++;
                  const A = seg[i - 1] || seg[0], B = seg[i] || seg[0], ff = clamp((s - Ls[i - 1]) / Math.max(1e-6, Ls[i] - Ls[i - 1]), 0, 1), sg = ida ? 1 : -1;
                  return { u: A[0] + (B[0] - A[0]) * ff + 0.4, v: A[1] + (B[1] - A[1]) * ff, du: (B[0] - A[0]) * sg, dv: (B[1] - A[1]) * sg, pose: "caminar", vel: 1.1, k: 1 };
                } });
              } else if (rol === 4) {                                 // parte leña
                const c = casas.find((cc) => cc.lena) || casas[0]; if (!c) continue;
                const [lu, lv] = c.lena || c.puerta;
                nuevaG({ tipo: "persona", f: fijo(lu, lv, Math.cos(c.ang), Math.sin(c.ang), c.lena ? "hachar" : "de_pie") });
              } else if (casas.length) {                              // en la puerta, o en cuclillas junto a la pared
                const c = casas[(r * 3) % casas.length], [pu, pv] = c.puerta;
                nuevaG({ f: fijo(pu + 0.6, pv, -Math.sin(c.ang), Math.cos(c.ang), rol === 6 ? "de_pie" : "cuclillas") });
              }
            }
          });
          if (rebano) nuevaG({ tipo: "mujer", campo: true, f: (t) => {
            const c = centroR(t), c2 = centroR(t + 0.5), du = c2[0] - c[0], dv = c2[1] - c[1], L = Math.hypot(du, dv);
            return { u: c[0] - 10, v: c[1] - 8, du: L > 0.05 ? du : 0.6, dv: L > 0.05 ? dv : 0.8, pose: L > 0.18 ? "caminar" : "de_pie", vel: L * 2, k: 1 };
          } });
        }

        // ================= «origen»: las columnas que bajan de la madre y fundan las aldeas, y la que parte después
        const ruta = (pts) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, L, T: L[L.length - 1] }; };
        const enRuta = (R, s) => {
          const P = R.pts, L = R.L; if (s <= 0) return [P[0][0], P[0][1], P[1][0] - P[0][0], P[1][1] - P[0][1]];
          let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; }
          const f = clamp((s - L[lo]) / Math.max(1e-6, L[hi] - L[lo]), 0, 1);
          return [P[lo][0] + (P[hi][0] - P[lo][0]) * f, P[lo][1] + (P[hi][1] - P[lo][1]) * f, P[hi][0] - P[lo][0], P[hi][1] - P[lo][1]];
        };
        const columnas = [];
        let parte = null;
        const POSES_LLEGA = ["de_pie", "hablar", "cuclillas", "gesticular"];
        const miembro = (col, i, dest, Ld, tono) => {
          const a = ALD[dest], th = TAU * hz(dest * 53 + i, 240), d = 5 + 9 * hz(dest * 53 + i, 241), spot = [a.u + d * Math.cos(th), a.v + d * Math.sin(th)];
          const pose = POSES_LLEGA[(i + dest) % 4];
          nuevaG({ color: p.tonos ? tono : null, f: (t, S) => {
            const sf = S.sf[col], si = sf - i * GAP;
            if (si <= 0) return { u: 0, v: 0, du: 1, dv: 0, pose: "de_pie", vel: 0, k: 0 };
            if (si < Ld) { const q = enRuta(col === "parte" ? parte.R : columnas[col].R, si); return { u: q[0], v: q[1], du: q[2], dv: q[3], pose: "caminar", vel: 1.2, k: clamp(si / 3, 0, 1) }; }
            const c = [a.u, a.v], dl = Math.hypot(spot[0] - c[0], spot[1] - c[1]), x = si - Ld;
            if (x < dl) { const f = x / dl; return { u: c[0] + (spot[0] - c[0]) * f, v: c[1] + (spot[1] - c[1]) * f, du: spot[0] - c[0], dv: spot[1] - c[1], pose: "caminar", vel: 1.2, k: 1 }; }
            return { u: spot[0], v: spot[1], du: c[0] - spot[0], dv: c[1] - spot[1], pose, vel: 0, k: 1 };
          } });
        };
        if (!hoy) {
          const madre = ALD[NA], nP = clamp(p.personas | 0, 0, 12);
          for (let j = 0; j < NV; j++) {
            const dsts = ALD.filter((a) => a.tipo === "valle" && a.valle === j).sort((x, y) => x.al - y.al);
            if (!dsts.length) continue;
            const ax = G.A[j][0], ay = G.A[j][1], ain = dsts[0], pts = [[madre.u, madre.v]];
            for (let al = 40; al < ain.al; al += 4) { const lat = G.latc(al, j) + ain.lado * (G.wf(al) + 9) * liso(40, ain.al, al); pts.push([al * ax - lat * ay, al * ay + lat * ax]); }
            pts.push([ain.u, ain.v]);
            const iIn = pts.length - 1;
            let iOut = -1;
            if (dsts[1]) {
              const b = dsts[1], la = ain.lado * (G.wf(ain.al) + 9), lb = b.lado * (G.wf(b.al) + 9);
              for (let al = ain.al + 4; al < b.al; al += 4) { const t = (al - ain.al) / (b.al - ain.al), lat = G.latc(al, j) + la + (lb - la) * liso(0, 1, t); pts.push([al * ax - lat * ay, al * ay + lat * ax]); }
              pts.push([b.u, b.v]); iOut = pts.length - 1;
            }
            const R = ruta(pts), m = nP ? clamp(Math.round(nP / 3), 2, 4) : 0, mv = m || 3;
            // adelante van los que siguen hasta la de abajo; atrás, los que se quedan en la de arriba
            const nOut = iOut >= 0 ? mv : 0, Lin = R.L[iIn], Lout = iOut >= 0 ? R.L[iOut] : Lin, tono = cMadre.clone().lerp(CAT[j % CAT.length], 0.6);
            const col = { R, j, Lin, Lout, nOut, mtot: nOut + mv, ain: ain.id, aout: dsts[1] ? dsts[1].id : -1 };
            columnas.push(col);
            const ci = columnas.length - 1;
            if (m) for (let i = 0; i < nOut + m; i++) { const dest = i < nOut ? col.aout : col.ain; miembro(ci, i, dest, i < nOut ? Lout : Lin, tono); }
          }
          // la columna que parte: de su aldea a la nueva, cruzando el río
          {
            const A = ALD[p.nueva.de], B = ALD[NA + 1], mid = [(A.u + B.u) / 2, (A.v + B.v) / 2], ax = G.A[B.valle][0], ay = G.A[B.valle][1];
            const Q = [mid[0] + ax * 6, mid[1] + ay * 6], pts = [];
            for (let q = 0; q <= 24; q++) { const t = q / 24; pts.push([(1 - t) * (1 - t) * A.u + 2 * t * (1 - t) * Q[0] + t * t * B.u, (1 - t) * (1 - t) * A.v + 2 * t * (1 - t) * Q[1] + t * t * B.v]); }
            parte = { R: ruta(pts), de: A.id, a: B.id, m: nP ? 3 : 0 };
            const tono = cMadre.clone().lerp(CAT[A.valle % CAT.length], 0.6).lerp(C("secundario"), 0.3);
            for (let i = 0; i < parte.m; i++) miembro("parte", i, B.id, parte.R.T, tono);
          }
          // la gente de la madre: platica, se agacha, camina en el patio
          for (let r = 0; r < nP; r++) {
            const k = 900 + r, th = TAU * hz(k, 250), d = 4 + 14 * hz(k, 251);
            if (r % 4 === 3) { const R0 = 9 + 4 * hz(k, 252), w = (hz(k, 253) < 0.5 ? 1 : -1) * 0.12, f0 = TAU * hz(k, 254);
              nuevaG({ color: p.tonos ? cMadre.clone().lerp(C("secundario"), 0.25) : null, f: (t) => { const a = f0 + w * t; return { u: madre.u + R0 * Math.cos(a), v: madre.v + R0 * Math.sin(a), du: -Math.sin(a) * w, dv: Math.cos(a) * w, pose: "caminar", vel: 1.1, k: 1 }; } });
            } else nuevaG({ color: p.tonos ? cMadre.clone().lerp(C("secundario"), 0.25) : null, f: fijo(madre.u + d * Math.cos(th), madre.v + d * Math.sin(th), -Math.cos(th), -Math.sin(th), ["hablar", "cuclillas", "de_pie"][r % 4]) });
          }
        }
        // m849: con `personajes` (y en «hoy»), la gente de las aldeas es de la biblioteca (design/personajes/), por papel y sin
        // el traje de ningún pueblo: en la milpa y con el hacha, campesinos; los demás hombres, campesino, anciano o niño; las
        // mujeres, campesina, tortillera, anciana o niña (por la semilla). Sin él, `persona` y `mujer` como siempre
        const PJ = p.personajes === true && !!MAQ.GENTE && hoy;
        if (PJ) gente.forEach((g, n) => {
          const q = g.f(0), u = hz(np * 131 + n, 260), oficio = q && ["cosechar", "rastrillar", "hachar"].indexOf(q.pose) >= 0;
          g.tipo = MAQ.GENTE.tipo(g.tipo === "mujer" ? (u < 0.45 ? "campesina" : u < 0.65 ? "tortillera" : u < 0.82 ? "anciana" : "nina")
            : oficio ? "campesino" : u < 0.5 ? "campesino" : u < 0.72 ? "anciano" : "nino");
        });
        // las flotas
        const flotas = {}, TIPOS = PJ ? gente.map((g) => g.tipo).filter((t, k, a) => a.indexOf(t) === k) : ["persona", "mujer"];
        for (const tipo of TIPOS) {
          const L = gente.filter((g) => g.tipo === tipo); if (!L.length) continue;
          L.forEach((g, i) => { g.i = i; });
          const sx = PJ ? 11 * TIPOS.indexOf(tipo) : tipo === "mujer" ? 5 : 0;
          flotas[tipo] = ctx.flota(tipo, L.length, { tamano: K, orden: 6, semilla: (p.semilla * 13 + np * 7 + sx) % 991, pieza: p.id,
            pose: (i) => (L[i] ? L[i].pose : "de_pie"), color: (i, vs) => (L[i] && L[i].color) || vs[(i * 3 + p.semilla) % vs.length] });
          L.forEach((g) => { g.fl = flotas[tipo]; });
        }

        // ================= el estado de «origen» en t: cuánto ha nacido cada aldea y de qué tono es
        const estado = (t) => {
          const f = (nm, v) => { const x = ctx.cuadro ? ctx.fase(p.id, nm) : 0; return x > 0 ? x : v; };
          const fb = hoy ? 1 : f("bajar", p.bajar), fsp = hoy ? 0 : f("separar", p.separar), fpp = hoy ? 0 : f("partir", p.partir);
          const g = ALD.map((a) => (a.tipo === "madre" || hoy ? 1 : 0)), sf = {};
          columnas.forEach((c, ci) => {
            const fj = clamp((fb - 0.07 * c.j) / Math.max(0.3, 1 - 0.07 * (NV - 1)), 0, 1), s = fj * (c.Lout + c.mtot * GAP + 25);
            sf[ci] = s;
            if (c.aout >= 0) g[c.aout] = clamp((s - c.Lout) / 20, 0, 1);
            g[c.ain] = clamp((s - c.nOut * GAP - c.Lin) / 20, 0, 1);
          });
          if (parte) { const s = fpp * (parte.R.T + 3 * GAP + 25); sf.parte = s; g[parte.a] = clamp((s - parte.R.T) / 20, 0, 1); }
          const tono = (a) => {
            if (a.tipo === "madre") return cMadre.clone();
            if (a.tipo === "nueva") { const pt = tono(ALD[a.de]); return pt.clone().lerp(pt.clone().lerp(C("secundario"), 0.6), 0.6); }
            const cat = CAT[a.valle % CAT.length], b = cMadre.clone().lerp(cat, 0.35 + 0.65 * fsp);
            return a.j === 1 ? b.lerp(cat.clone().lerp(C("linea"), 0.35), 0.5 * fsp) : b;
          };
          return { fb, fsp, fpp, g, sf, tono };
        };
        grupos.forEach((gr) => { const k = hoy || gr.a.tipo === "madre" ? 1 : 0; for (const m of gr.meshes) m.visible = k > 0.001; });
        MAQ.SIERRAVALLES.piezas[p.id] = { G, W2, L2W, M, ux, uy, tamano: K, aldeas: ALD.map((a) => ({ id: a.id, tipo: a.tipo, u: a.u, v: a.v, valle: a.valle })), estado,
          suelo_propio: SP, alto: hV };      // alto(u, v): la altura que se ve (metros locales), también afuera con suelo propio
        return { id: p.id, p, hoy, M, ux, uy, W2, E, G, hV, FU, alFin, mats, uPx, uT, destellos, gl, NGk, humo, humos, ovejas, centroR, gente, flotas, grupos, discos, camId, camOk,
          sAld: p.s_aldeas || [], pulsos: clamp(p.pulsos | 0, 0, 5), rueda, estado, noche };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx, liso = lisoF;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = (m.uniforms.uLuz && s.noche ? 1.7 : 1) + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const G = s.G, dW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
        // el agua que corre: destellos que bajan por cada río (hacia afuera), puros de t
        {
          const g = s.destellos.g, P = g.attributes.position.array, A = g.attributes.aA.array, V0 = A0 + 10;
          s.gl.forEach((q, i) => {
            const SPk = s.alFin[q.k] - 15 - V0;          // hasta donde llega el río (sin suelo propio: RE + FD − 40 − V0)
            const al = V0 + ((((q.s0 * SPk + q.vel * t) % SPk) + SPk) % SPk), ax = G.A[q.k][0], ay = G.A[q.k][1], lc = G.latc(al, q.k), w = G.wr(al), lat = lc + q.o * w;
            P.set(s.E(al * ax - lat * ay, al * ay + lat * ax, s.hV(al * ax - lc * ay, al * ay + lc * ax) + 0.36), i * 3);
            const ph = (t * 0.9 + q.f * 7) % 1;
            A[i] = Math.pow(Math.sin(Math.PI * ph), 2) * liso(V0, V0 + 40, al) * (1 - liso(V0 + SPk - 60, V0 + SPk, al)) * (s.FU ? s.FU.fzL(al * ax - lc * ay, al * ay + lc * ax) : 1);
          });
          g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true;
        }
        // «origen»: las aldeas nacen (crecen desde su centro) y se tiñen; el humo sale cuando hay aldea
        const S = s.estado(t);
        if (!s.hoy) {
          s.grupos.forEach((gr) => {
            const k = S.g[gr.a.id], sc = k >= 1 ? 1 : 1 - Math.pow(1 - k, 3);
            for (const m of gr.meshes) { m.visible = sc > 0.001; m.scale.setScalar(Math.max(1e-3, sc)); m.position.set(gr.A3[0] * (1 - sc), gr.A3[1] * (1 - sc), gr.A3[2] * (1 - sc)); }
            if (s.p.tonos) { const c = S.tono(gr.a);
              for (const [mat, u] of [[gr.mP, 0.8], [gr.mT, 0.62]]) if (mat.uniforms.cTinte) { mat.uniforms.cTinte.value.copy(c); mat.uniforms.uTinte.value = u * Math.min(1, k * 1.5); } }
          });
          if (s.humo) {
            const ak = s.humo.g.attributes.aK.array;
            s.humos.forEach((h, i) => { const k = h.ald >= 0 ? S.g[h.ald] : 1; for (let j = 0; j < s.humo.NPh; j++) ak[i * s.humo.NPh + j] = k >= 1 ? 1 : 0; });
            s.humo.g.attributes.aK.needsUpdate = true;
          }
        }
        // las ovejas pastan (de día); la rueda del molino gira con el agua
        if (s.ovejas.length) {
          const c = s.centroR(t);
          s.ovejas.forEach((o) => {
            o.mesh.visible = !s.noche;
            const u = c[0] + o.ou + 1.3 * Math.sin(t * o.w + o.f), v = c[1] + o.ov + 1.1 * Math.sin(t * o.w * 0.8 + o.f * 1.7);
            const [x, y] = s.W2(u, v), z = ctx.suelo(x, y) + G.vis(u, v) * s.M;
            o.mesh.position.set(x, z, -y); o.mesh.rotation.set(0, o.rumbo + 0.5 * Math.sin(t * o.w * 0.6 + o.f) + Math.atan2(s.uy, s.ux), 0); o.mesh.scale.setScalar(o.esc);
          });
        }
        if (s.rueda) s.rueda.mesh.rotation.x = s.rueda.signo * 0.9 * t;
        // la gente
        for (const g of s.gente) {
          const q = g.f(t, S), [x, y] = s.W2(q.u, q.v), L = Math.hypot(q.du, q.dv) || 1, [dx, dy] = dW(q.du / L, q.dv / L);
          const k = s.noche && g.campo ? 0 : q.k;
          g.pose = q.pose;
          g.fl.poner(g.i, x, y, dx, dy, k, 0, q.vel * s.M / ctx.metros(1), { z: ctx.suelo(x, y) + G.vis(q.u, q.v) * s.M });
        }
        for (const nm in s.flotas) s.flotas[nm].listo();
        // los pulsos: al llegar el caminante a cada aldea (por la vereda: su `s`), un anillo crece y queda una marca tenue
        if (s.discos.length) {
          const mv = s.camId ? ctx.moviles[s.camId] : null;
          for (const d of s.discos) {
            let uR = 0, uA = 0, uF = 0;
            if (mv && d.i <= s.pulsos) {
              if (s.camOk && s.sAld[d.i] !== undefined) {
                const sk = s.sAld[d.i] - 5 * s.M, sv = (tt) => { const r = mv(tt); return r && r.s !== undefined ? r.s : -1e9; };
                if (sv(t) >= sk) {
                  let lo = t - 20, n = 0; while (sv(lo) >= sk && n++ < 40) lo -= 60;
                  let hi = t; for (let it = 0; it < 30; it++) { const m = (lo + hi) / 2; if (sv(m) >= sk) hi = m; else lo = m; }
                  const age = t - hi, u = clamp(age / 1.8, 0, 1);
                  uR = 3 + 29 * (1 - (1 - u) * (1 - u)); uA = 0.95 * (1 - u); uF = 0.62 * liso(0.25, 0.9, age);
                }
              } else {
                const q = mv(t), [x, y] = s.W2(d.a.u, d.a.v), dd = q ? Math.hypot(q.x - x, q.y - y) / s.M : 1e9;
                if (dd < 30) { uR = 30 - dd; uA = 0.6 * (1 - dd / 30); }
              }
            }
            d.mesh.visible = uA > 0.004 || uF > 0.004;
            d.mat.uniforms.uR.value = uR; d.mat.uniforms.uA.value = uA; d.mat.uniforms.uF.value = uF;
          }
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
