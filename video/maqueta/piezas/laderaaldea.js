// Pieza «laderaaldea» (ficha: laderaaldea.json; reglas: scripts/maqueta_tipos/laderaaldea.py): una ladera del altiplano
// con una aldea dispersa, como escenario completo y genérico (sin lugar real, sin departamento, sin trajes de un pueblo).
// Centrada en `lugar` y orientada por `rumbo` (u: ladera arriba; v: a su izquierda, por las curvas de nivel). METROS × tamano.
// - EL TERRENO (la misma cuenta que laderaaldea.py → Geo): el llano al pie, la ladera que sube con `pendiente`, un lomo y
//   una hondonada suaves, y los CERROS detrás con sus cumbres; pasto con manchas de tierra, matorral y piedras sueltas.
// - LA ALDEA DISPERSA: casas chicas de adobe con teja (zócalo, corredor de postes) y de block con lámina (solera, juntas),
//   sueltas y en grupos pequeños, cada una con su patio de tierra, algunas con un cuarto anexo y un cerco de varas.
// - EL MINIFUNDIO: muchas parcelas chicas de milpa (matas con hojas y espiga) y de hortalizas (camellones con repollos,
//   hojas y cebollas), alineadas con las curvas de nivel, cada una con su lindero de piedra o de arbustos.
// - LOS PINOS en manchas irregulares por la ladera y en las cumbres (nunca un bloque), el CAMINO DE TIERRA en zigzag y la
//   VEREDA que sube entre las casas.
// - CON VIDA (seek puro): el rebaño de ovejas pasta (cabezas que bajan) y avanza despacio con quien lo cuida y su perro;
//   gente trabajando (personajes de la biblioteca: cosechar, rastrillar, cargar) y alguien que sube por la vereda;
//   perros echados en los patios; gallinas que caminan y picotean.
// - LOS PATIOS CON GENTE (personas_patio 1–4, defecto 0 = la aldea de antes): una casa de adobe fija (PCASA) cuyo patio es el
//   lugar «patio»: alguien tiende la ropa (tendedero con ropa que se mece) y alguien desgrana mazorcas en cuclillas sobre un
//   petate; en patios vecinos, alguien barre con el rastrillo y alguien tiende otra ropa. Personajes de la biblioteca.
// - DE NOCHE (ES.noche): ventanas y puertas encendidas.
// Publica MAQ.LADERAALDEA = {geo, curva, constantes, piezas: {id: {G, W2, M, ux, uy, casas, parcelas, centroRebano}}} y
// sus casas con ctx.publicarCasas; los lugares «rebano» y «pastor» (resolver) siguen al rebaño por tramos de t.
// - LA VEREDA VESTIDA (vereda_vestida 0–1, defecto 0 = la aldea de antes): el sendero del patio a la vereda y, por la
//   bajada, parcelas angostas de milpa u hortaliza a cada lado con cerco de varas o lindero de piedra y matorral en los
//   huecos; publica el camino «<id>.bajada» y el lugar «vereda» pasa a media ladera, entre esas parcelas.
// Sin colores escritos; sin texto.
(function (MAQ) {
  const U0 = -260, U1 = 330, UC = 560, UA = -520, UE = 900, VA = -420, VB = 420, FD = 240, TAU = 2 * Math.PI;
  const CAMINO = [[-520, -330], [-300, -250], [-190, -150], [-120, -40], [-60, 40], [0, 120], [60, 190], [120, 230], [170, 200],
    [195, 120], [215, 20], [245, -80], [300, -160], [380, -210]];
  const VEREDA = [[-460, 110], [-300, 90], [-200, 70], [-140, 30], [-80, -20], [-20, -55], [40, -75], [100, -80],
    [160, -65], [220, -80], [280, -60], [360, -10]];
  const CENTRO = [-50, 20], P0 = [-115, 110], RB = [165, 40], PINAR = [250, 140];
  // la casa del patio con gente (solo con personas_patio > 0; espejo de laderaaldea.py): adobe con corredor, de frente
  // ladera abajo; su patio (el lugar «patio») queda PDP m ladera abajo de la casa
  const PCASA = [-30, -10], PL = 3.6, PWd = 2.6, PR0 = 7.0, PRAD = 15, PDP = PWd + 1 + PR0 * 0.6;
  // los centros de los grupos de casas (caseríos); las casas sueltas van fuera de ellos
  const GR = [[-75, 60], [-130, -40], [10, 25], [-250, 30], [-25, -125], [80, 110], [-240, 160], [-165, 125], [110, -25], [55, -165],
    [-110, 195], [-270, -60], [165, 180], [150, -150], [-190, -130]];
  const lisoF = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const sp = (x, w) => (x + Math.sqrt(x * x + w * w)) / 2;
  // la cuenta del terreno (espejo de laderaaldea.py → Geo)
  const geo = (pend, ph) => {
    const g = 0.08 + 0.22 * pend + 1.6 * Math.pow(Math.max(0, pend - 0.6), 2);   // > 0.6, más empinada (0.9 ≈ 42 %)
    const ucr = (v) => UC + 40 * Math.sin(v / 180 + ph);
    const alto = (u, v) => {
      const ramp = g * (sp(u - U0, 50) - sp(u - U1, 70));
      const amp = 70 + 45 * Math.sin(v / 230 + ph) + 30 * Math.sin(v / 97 + 2.1 * ph);
      const cer = amp * Math.exp(-Math.pow((u - ucr(v)) / 170, 2));
      const ond = 2.5 * Math.sin(u / 47 + ph) * Math.sin(v / 61 + 0.6 * ph) + 1.4 * Math.sin((u - v) / 37 + 2 * ph);
      const spur = 9 * Math.sin(v / 115 + ph) * lisoF(U0, U0 + 160, u) * (1 - lisoF(U1, U1 + 120, u));
      const fade = lisoF(VA - FD, VA, v) * lisoF(VB + FD, VB, v) * lisoF(UE + FD, UE, u);
      return fade * (ramp + cer + spur + ond * lisoF(U0 - 80, U0 + 40, u));
    };
    const vis = (u, v) => Math.max(0, alto(u, v) - 0.4);
    return { g, ucr, alto, vis };
  };
  // Catmull-Rom cada ~paso m (espejo de laderaaldea.py → curva)
  const curva = (P, paso = 4) => {
    const out = [], n = P.length;
    for (let i = 0; i < n - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
      const m = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / paso));
      for (let j = 0; j < m; j++) {
        const t = j / m, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
      }
    }
    out.push(P[n - 1].slice());
    return out;
  };
  // distancia a una polilínea muestreada, con una rejilla de 20 m
  const rejilla = (pts) => {
    const C = 20, H = new Map(), key = (i, j) => i * 100003 + j;
    pts.forEach((q, n) => { const k = key(Math.floor(q[0] / C), Math.floor(q[1] / C)); if (!H.has(k)) H.set(k, []); H.get(k).push(n); });
    return (u, v, R) => {
      const r = Math.ceil(R / C) + 1, i0 = Math.floor(u / C), j0 = Math.floor(v / C);
      let d = Infinity;
      for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) {
        const L = H.get(key(i, j)); if (!L) continue;
        for (const n of L) { const e = Math.hypot(pts[n][0] - u, pts[n][1] - v); if (e < d) d = e; }
      }
      return d;
    };
  };
  // la BAJADA (vereda_vestida > 0; espejo de laderaaldea.py → bajada): con la casa del patio, un sendero de su patio
  // ladera abajo hasta la vereda en (−80, −20) y la vereda abajo hasta el llano; sin ella, la vereda desde (−20, −55).
  // Se viste (parcelas, cercos, linderos, matorral) hasta u = VU_FIN; el lugar «vereda» queda donde u cruza VU_LUGAR.
  const VU_FIN = -235, VU_LUGAR = -110, SENDERO = [[PCASA[0] - PDP, PCASA[1]], [-50, -12.5], [-64, -16.5], [-80, -20]];
  const bajada = (conPatio) => {
    const V = curva(VEREDA), ref = conPatio ? [-80, -20] : [-20, -55];
    let j = 0, dj = Infinity;
    V.forEach((q, i) => { const d = Math.hypot(q[0] - ref[0], q[1] - ref[1]); if (d < dj) { dj = d; j = i; } });
    const out = conPatio ? curva(SENDERO, 2).slice(0, -1) : [];
    const nS = out.length;
    for (let i = j; i >= 0; i--) out.push(V[i].slice());
    return { pts: out, nS };
  };
  MAQ.LADERAALDEA = { geo, curva, bajada, VU_FIN, VU_LUGAR, SENDERO, U0, U1, UC, UA, UE, VA, VB, FD, CAMINO, VEREDA, CENTRO, P0, RB, PINAR, GR, PCASA, PDP, piezas: {} };

  MAQ.PIEZAS.laderaaldea = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const liso = lisoF, C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const neg = (d) => [-d[0], -d[1], -d[2]], UP = [0, 1, 0];
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(C("tierra_alta", "costa"), 0.16);
      const cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.2);
      const cTierra = C("tierra_media").lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.95 : 0.86);
      const cPatio = cTierra.clone().lerp(tonos.arena, 0.3).multiplyScalar(1.04);
      const cCamino = cTierra.clone().lerp(tonos.arena, 0.4).lerp(tonos.pavimento, 0.12);
      const cSurco = C("tierra_media").lerp(tonos.asfalto, 0.22).multiplyScalar(oscuro ? 0.9 : 0.66);
      const cRoca = tonos.muro.clone().lerp(tonos.pavimento, 0.35).lerp(tonos.asfalto, 0.2).multiplyScalar(oscuro ? 1.0 : dia ? 0.78 : 0.86);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(dia ? 0.52 : oscuro ? 0.95 : 0.68);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cMata = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.66 : oscuro ? 1.05 : 0.8);
      const cMilpa = tonos.verde.clone().lerp(tonos.bien, 0.25).multiplyScalar(dia ? 0.82 : oscuro ? 1.15 : 0.92);
      const cEspiga = C("tierra_alta", "costa").lerp(tonos.medio, 0.35).multiplyScalar(oscuro ? 0.9 : 1.0);
      const cRepollo = tonos.verde.clone().lerp(C("costa", "secundario"), 0.3).lerp(tonos.muro, 0.15).multiplyScalar(oscuro ? 1.2 : 1.0);
      const cHoja = tonos.verde.clone().lerp(tonos.bien, 0.4).multiplyScalar(oscuro ? 1.05 : 0.8);
      const cCebolla = tonos.verde.clone().lerp(C("costa", "secundario"), 0.45).multiplyScalar(oscuro ? 1.15 : 0.95);
      const cPiedra = cRoca.clone().lerp(C("tierra_media"), 0.2).multiplyScalar(0.92);
      const cAdobe = tonos.muro.clone().lerp(C("tierra_media"), 0.45).lerp(tonos.arena, 0.15);
      const cZocalo = cAdobe.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.82);
      const cBlock = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(oscuro ? 1.05 : 0.96);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.6).multiplyScalar(1.06);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTeja = tonos.mal.clone().lerp(C("tierra_media"), 0.5).multiplyScalar(oscuro ? 0.9 : 0.86);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.25).lerp(C("costa"), 0.12).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cOxido = cLamina.clone().lerp(tonos.mal, 0.3).lerp(C("tierra_media"), 0.2);
      const cPuerta = cMadera.clone().multiplyScalar(0.85), cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.3);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cLuz = C("luces", "acento"), cCostal = tonos.arena.clone().lerp(tonos.muro, 0.3).multiplyScalar(0.95);
      const cLana = tonos.muro.clone().lerp(C("costa", "secundario"), 0.5).lerp(C("luz", "costa"), 0.3).multiplyScalar(oscuro ? 1.0 : 1.06);
      const cCara = tonos.linea.clone().lerp(C("tierra_media"), 0.3).multiplyScalar(oscuro ? 1.4 : 0.7);

      // ---- caras con la luz horneada (4 puntos; ref = afuera; sin ref, arriba)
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
      const cono = (acc, P, r, h, seg, col, a0 = 0) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const a = a0 + TAU * i / seg, b = a0 + TAU * (i + 1) / seg, am = (a + b) / 2;
          cara(acc, [[P[0] + r * Math.cos(a), P[1], P[2] + r * Math.sin(a)], [P[0] + r * Math.cos(b), P[1], P[2] + r * Math.sin(b)], T, T],
            col.clone().multiplyScalar(0.94 + 0.1 * Math.cos(am * 3 + a0)), [Math.cos(am), r / h, Math.sin(am)]);
        }
      };
      const poli = (arr) => (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < arr.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = arr[i + j] * rx, y = arr[i + j + 1] * ry, z = arr[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      const gema = poli(oct), bola = poli(ico);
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
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      const CAMs = curva(CAMINO), VERs = curva(VEREDA), dCam = rejilla(CAMs), dVer = rejilla(VERs);

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), G = geo(clamp(p.pendiente, 0, 1), ph);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const dW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const Eg = (u, v, lev) => E(u, v, G.vis(u, v) + lev);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const nueva = () => malla.nueva();
        const tierra = nueva(), suelos = nueva(), cultivo = nueva(), veg = nueva(), solido = nueva(), muros = nueva(), techos = nueva(), huecos = nueva(), focos = nueva();
        const brillos = [];

        // ================= lo que reserva suelo: el rebaño, la parcela fija, las casas y las parcelas
        const casas = [], PARC = [];
        const enRect = (u, v, R, m) => u > R.u0 - m && u < R.u1 + m && v > R.v0 - m && v < R.v1 + m;
        const enParc = (u, v, m) => PARC.some((R) => enRect(u, v, R, m));
        const enCasa = (u, v, m) => casas.some((c) => Math.hypot(c.u - u, c.v - v) < c.rad + m);
        const enRebano = (u, v, m) => Math.hypot(u - RB[0], v - RB[1]) < 55 + m;
        const dentro = (u, v) => u > -320 && u < 280 && Math.abs(v) < 300;
        const P0R = { u0: P0[0] - 15, u1: P0[0] + 15, v0: P0[1] - 22, v1: P0[1] + 22, cl: 0, lind: 0, i: 0 };

        // ----- las casas: en grupos pequeños y algunas sueltas
        const NC = clamp(p.casas | 0, 10, 40), ng = clamp(Math.ceil(NC / 3.2), 3, GR.length);
        // con gente en los patios, la casa del patio va primero en su sitio fijo (las demás se apartan de ella y de su patio)
        const NPP = clamp((p.personas_patio | 0) || 0, 0, 4);
        // la vereda vestida (vereda_vestida > 0): la bajada y su distancia (las casas se apartan de ella como de la vereda)
        const VV = clamp(+p.vereda_vestida || 0, 0, 1), BJo = VV > 0 ? bajada(NPP > 0) : null, BJ = BJo ? BJo.pts : null;
        const dBj = BJ ? rejilla(BJ) : null;
        if (NPP) casas.push({ u: PCASA[0], v: PCASA[1], k: 9973, g: -1, adobe: true, L: PL, Wd: PWd, rad: PRAD, ang: Math.PI / 2, R0: PR0,
          corredor: true, sinCerco: true, principal: true, gentePatio: true });
        for (let k = 0; k < NC - (NPP ? 1 : 0); k++) {
          const suelta = k % 5 === 4;
          const g = k < ng ? k : Math.floor(hz(k, 1) * ng);
          for (let a = 0; a < 60; a++) {
            const q = k * 61 + a;
            let u, v;
            if (suelta) { u = -310 + 570 * hz(q, 2); v = -280 + 560 * hz(q, 3); }
            else { const an = TAU * hz(q, 2), d = 7 + 18 * Math.sqrt(hz(q, 3)); u = GR[g][0] + Math.cos(an) * d; v = GR[g][1] + Math.sin(an) * d; }
            const adobe = hz(k, 4) < 0.5, L = 2.8 + 1.6 * hz(k, 5), Wd = 2.2 + 0.8 * hz(k, 6), rad = Math.hypot(L, Wd) + 1.5;
            if (!dentro(u, v) || dCam(u, v, 12) < rad + 4 || dVer(u, v, 10) < rad + 2 || (dBj && dBj(u, v, rad + 6) < rad + 2.5) || enRect(u, v, P0R, rad + 4) || enRebano(u, v, rad)) continue;
            if (casas.some((c) => Math.hypot(c.u - u, c.v - v) < c.rad + rad + 3)) continue;
            if (Math.hypot(u - PINAR[0], v - PINAR[1]) < 45) continue;
            casas.push({ u, v, k, g: suelta ? -1 : g, adobe, L, Wd, rad, ang: Math.PI / 2 + (hz(k, 7) - 0.5) * 0.7 });
            break;
          }
        }
        if (NPP) casas.push(casas.shift());                       // la del patio, al final: gallinas y perros van a las demás
        // ----- las parcelas: la fija y las demás en retazos (junto a otra o cerca de un grupo), por las curvas de nivel
        const NPc = clamp(p.parcelas | 0, 6, 30), FH = clamp(+p.hortalizas, 0, 1);
        // ----- las TERRAZAS (terrazas > 0): cada parcela en la ladera es una franja entre dos curvas de nivel, en bancos
        // planos de DH m de alto con su talud al frente (relleno: el banco queda sobre el terreno). hTz(h) es la altura del
        // banco donde el terreno mide h; los bordes de cada banco son curvas de nivel de verdad (uDe: dónde el terreno
        // llega a L a lo largo de u, en v). Con terrazas = 0, nada de esto existe (la aldea de antes).
        const TZ = clamp(+p.terrazas || 0, 0, 1), DH = 1.5;
        const hTz = (h) => { const n = Math.floor(h / DH), f = h / DH - n; return h + TZ * (DH * n + DH * liso(0, 0.22, f) - h); };
        const uDe = (L, v, R) => {
          let a = R.ba, b = R.bb;
          if (G.vis(a, v) >= L) return a;
          if (G.vis(b, v) <= L) return b;
          for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (G.vis(m, v) < L) a = m; else b = m; }
          return (a + b) / 2;
        };
        const bandear = (R, cu, cv, su, sv, kk) => {
          if (TZ <= 0) return false;
          const sl = (G.vis(cu + 2, cv) - G.vis(cu - 2, cv)) / 4;
          if (sl < 0.1) return false;                                   // en el llano no hay terrazas
          const kLo = Math.ceil(G.vis(cu - su / 2, cv) / DH), kHi = Math.floor(G.vis(cu + su / 2, cv) / DH);
          if (kHi - kLo < 2) return false;
          R.ba = cu - su; R.bb = cu + su;
          const B = [];
          let u0 = Infinity, u1 = -Infinity;
          for (let n = kLo; n < kHi; n++) {                           // cada banco, con sus puntas escalonadas
            const vA = R.v0 + 0.16 * sv * hz(kk * 37 + n, 230), vB = R.v1 - 0.16 * sv * hz(kk * 37 + n, 231);
            B.push({ n, vA, vB });
            for (const v of [vA, (vA + vB) / 2, vB]) { u0 = Math.min(u0, uDe(DH * n, v, R)); u1 = Math.max(u1, uDe(DH * (n + 1), v, R)); }
          }
          R.u0 = u0; R.u1 = u1; R.tz = true; R.B = B;
          return true;
        };
        if (TZ > 0) bandear(P0R, P0[0], P0[1], 30, 44, 7);
        PARC.push(P0R);
        // ----- LA VEREDA VESTIDA (vereda_vestida > 0): a cada lado de la bajada, tramos de parcela angosta (milpa u
        // hortaliza, con su cerco de varas o su lindero de piedra del lado de la vereda) y, entre ellos, matorral y
        // piedras: quien baja del patio va entre cultivos y casas, nunca por pasto liso. En (s, n): s a lo largo de la
        // bajada, n hacia un lado (sg = 1 a su izquierda, −1 a su derecha).
        const ORI = [], MATO = [];
        let dOr = null, SB = null, NB = null, enS = null, nB = 0;
        if (BJ) {
          NB = BJ.map((q, i) => { const A = BJ[Math.max(0, i - 2)], B = BJ[Math.min(BJ.length - 1, i + 2)], du = B[0] - A[0], dv = B[1] - A[1], L = Math.hypot(du, dv) || 1; return [-dv / L, du / L]; });
          SB = [0]; for (let i = 1; i < BJ.length; i++) SB.push(SB[i - 1] + Math.hypot(BJ[i][0] - BJ[i - 1][0], BJ[i][1] - BJ[i - 1][1]));
          const iF = BJ.findIndex((q) => q[0] < VU_FIN); nB = iF < 0 ? BJ.length - 1 : iF;
          enS = (s, n) => {                                             // el punto (u, v) a s m por la bajada y n m al lado
            let i = 0; while (i < BJ.length - 2 && SB[i + 1] < s) i++;
            const w = clamp((s - SB[i]) / Math.max(1e-6, SB[i + 1] - SB[i]), 0, 1), A = BJ[i], B = BJ[i + 1];
            const nu = NB[i][0] * (1 - w) + NB[i + 1][0] * w, nv = NB[i][1] * (1 - w) + NB[i + 1][1] * w, l = Math.hypot(nu, nv) || 1;
            return [A[0] + (B[0] - A[0]) * w + nu / l * n, A[1] + (B[1] - A[1]) * w + nv / l * n];
          };
          const okO = (u, v) => dentro(u, v) && !(enCasa(u, v, 1.2) || enParc(u, v, 1.5) || dCam(u, v, 8) < 4.5 || enRebano(u, v, 0)
            || dBj(u, v, 3) < 1.25 || dVer(u, v, 3) < 1.25 || Math.hypot(u - PINAR[0], v - PINAR[1]) < 45);
          const s0 = 10, sF = SB[nB], pOr = [];
          for (const sg of [1, -1]) {
            let s = s0 + (sg > 0 ? 0 : 3 * hz(sg + 7, 249)), k = 0;
            while (s < sF - 4) {
              const kk = 3000 + (sg > 0 ? 0 : 700) + k++;
              const esParc = hz(kk, 250) < 0.3 + 0.62 * VV;
              const largo = esParc ? 14 + 18 * hz(kk, 251) : 3 + 8 * hz(kk, 252) * (1.3 - VV);
              const sa = s, sb = Math.min(sF, s + largo);
              let hecho = false;
              if (esParc && sb - sa > 8) {
                // la hondura que cabe: la mayor (de metro en metro) en la que toda la franja queda libre
                const n0 = 1.45 + 0.35 * hz(kk, 253), quiere = n0 + 6 + 9 * hz(kk, 254);
                let n1 = n0;
                for (let n = n0; n <= quiere + 1e-6; n += 1) {
                  let todo = true;
                  for (let ss = sa; ss <= sb + 1e-6 && todo; ss += 1.5) { const [u, v] = enS(Math.min(ss, sb), sg * n); if (!okO(u, v)) todo = false; }
                  if (!todo) break; n1 = n;
                }
                if (n1 - n0 >= 4) {
                  const O = { sg, sa, sb, n0, n1, cl: hz(kk, 255) < Math.max(FH, 0.4) ? 1 : 0, cerco: hz(kk, 256) < 0.6, lind: hz(kk, 257) < 0.55 ? 0 : 1, k: kk, i: 900 + ORI.length };
                  ORI.push(O); hecho = true;
                  for (let ss = sa; ss <= sb; ss += 2) for (let n = n0; n <= n1; n += 2) pOr.push(enS(ss, sg * n));
                  s = sb + 1.6 + 1.6 * hz(kk, 258);                      // un paso de hueco con su mata
                  const [u, v] = enS(sb + 0.9, sg * (n0 + 0.8)); if (okO(u, v)) MATO.push([u, v, 0.5 + 0.35 * hz(kk, 259), kk]);
                }
              }
              if (!hecho) {
                // el matorral del hueco: matas y piedras a la orilla, más tupido con vereda_vestida
                const nm = Math.round((sb - sa) * (0.5 + 0.9 * VV));
                for (let q = 0; q < nm; q++) {
                  const kq = kk * 37 + q, [u, v] = enS(sa + (sb - sa) * hz(kq, 260), sg * (1.3 + 6.5 * Math.pow(hz(kq, 261), 1.4)));
                  if (okO(u, v)) MATO.push([u, v, 0.35 + 0.75 * hz(kq, 262), kq]);
                }
                s = sb + 0.5;
              }
            }
          }
          if (pOr.length) dOr = rejilla(pOr);
        }
        const libre = (R, alto) => {
          for (let u = R.u0 - 3; u <= R.u1 + 3; u += 4) for (let v = R.v0 - 3; v <= R.v1 + 3; v += 4) {
            if (!(alto ? u > -320 && u < 345 && Math.abs(v) < 340 : dentro(u, v)) || enRebano(u, v, 0) || enCasa(u, v, 3)) return false;
            if (dOr && (dOr(u, v, 3) < 2.4 || dBj(u, v, 3) < 2)) return false;
          }
          const cu = (R.u0 + R.u1) / 2, cv = (R.v0 + R.v1) / 2, hd = Math.hypot(R.u1 - R.u0, R.v1 - R.v0) / 2;
          if (dCam(cu, cv, hd + 8) < hd + 1) {
            for (let u = R.u0 - 3; u <= R.u1 + 3; u += 3) for (let v = R.v0 - 3; v <= R.v1 + 3; v += 3) if (dCam(u, v, 6) < 4.5) return false;
          }
          if (dVer(cu, cv, hd + 6) < hd + 1) {
            for (let u = R.u0 - 2; u <= R.u1 + 2; u += 3) for (let v = R.v0 - 2; v <= R.v1 + 2; v += 3) if (dVer(u, v, 4) < 2.2) return false;
          }
          if (PARC.some((Q) => R.u0 < Q.u1 + 2 && R.u1 > Q.u0 - 2 && R.v0 < Q.v1 + 2 && R.v1 > Q.v0 - 2)) return false;
          return Math.hypot(cu - PINAR[0], cv - PINAR[1]) > 45;
        };
        for (let k = 0; k < 2500 && PARC.length < NPc; k++) {
          const su = (18 + 16 * hz(k, 10)) * (1 + 0.5 * TZ), sv = (26 + 30 * hz(k, 11)) * (1 + 0.4 * TZ);
          let cu, cv;
          if (hz(k, 12) < 0.55 && PARC.length) {
            const Q = PARC[Math.floor(hz(k, 13) * PARC.length)], lado = Math.floor(hz(k, 14) * 4), gap = 2.4;
            if (lado === 0) { cu = Q.u1 + gap + su / 2; cv = (Q.v0 + Q.v1) / 2 + (hz(k, 15) - 0.5) * 20; }
            else if (lado === 1) { cu = Q.u0 - gap - su / 2; cv = (Q.v0 + Q.v1) / 2 + (hz(k, 15) - 0.5) * 14; }
            else if (lado === 2) { cv = Q.v1 + gap + sv / 2; cu = (Q.u0 + Q.u1) / 2 + (hz(k, 15) - 0.5) * 8; }
            else { cv = Q.v0 - gap - sv / 2; cu = (Q.u0 + Q.u1) / 2 + (hz(k, 15) - 0.5) * 8; }
          } else {
            const g = GR[Math.floor(hz(k, 16) * ng)], an = TAU * hz(k, 17), d = 18 + 60 * hz(k, 18);
            cu = g[0] + Math.cos(an) * d; cv = g[1] + Math.sin(an) * d;
          }
          const R = { u0: cu - su / 2, u1: cu + su / 2, v0: cv - sv / 2, v1: cv + sv / 2 };
          if (TZ > 0) bandear(R, cu, cv, su, sv, k + 11);
          if (!libre(R)) continue;
          R.i = PARC.length; R.cl = hz(R.i, 19) < FH ? 1 : 0; R.lind = hz(R.i, 20) < 0.5 ? 0 : 1;
          PARC.push(R);
        }
        // con terrazas, la milpa de la parte alta (visual-aldea-h03): franjas grandes de terrazas ladera arriba
        if (TZ > 0) {
          const NX = Math.round(18 * TZ);                               // dos de cada tres arriba; el resto, entre las casas
          for (let k = 0, n = 0; k < 2500 && n < NX; k++) {
            const arriba = k % 3 !== 2, su = (arriba ? 30 : 22) + 18 * hz(k, 240), sv = (arriba ? 48 : 34) + 40 * hz(k, 241);
            const cu = arriba ? 20 + 300 * hz(k, 242) : -230 + 250 * hz(k, 242), cv = -320 + 640 * hz(k, 243);
            const R = { u0: cu - su / 2, u1: cu + su / 2, v0: cv - sv / 2, v1: cv + sv / 2 };
            if (!bandear(R, cu, cv, su, sv, 600 + k) || !libre(R, true)) continue;
            R.i = PARC.length; R.cl = 0; R.lind = hz(R.i, 20) < 0.5 ? 0 : 1; R.alta = true;
            PARC.push(R); n++;
          }
        }
        // ----- las manchas de pino (irregulares): por la ladera, en las cumbres; nunca en un bloque
        const FP = clamp(+p.pinos, 0, 1), PINOS = [];
        const libreArbol = (u, v) => !(dCam(u, v, 8) < 6 || dVer(u, v, 6) < 3.5 || enCasa(u, v, 5) || enParc(u, v, 2.5) || enRebano(u, v, 0)
          || (dBj && dBj(u, v, 6) < 3.5) || (dOr && dOr(u, v, 4) < 2.6));
        if (FP > 0) {
          const nMan = Math.round(3 + 15 * FP);
          for (let m = 0; m < nMan; m++) {
            let cu, cv;
            if (m === 0) { cu = PINAR[0]; cv = PINAR[1]; }
            else if (hz(m, 30) < 0.45) { cu = 230 + 410 * hz(m, 31); cv = VA + 40 + (VB - VA - 80) * hz(m, 32); }
            else { cu = -220 + 480 * hz(m, 31); cv = -330 + 660 * hz(m, 32); }
            const R = 16 + 38 * hz(m, 33) * (0.6 + 0.6 * FP), n = Math.round(Math.PI * R * R / 34);
            for (let j = 0; j < n; j++) {
              const q = m * 997 + j, a = TAU * hz(q, 34), d = 1.35 * R * Math.sqrt(hz(q, 35)), u = cu + Math.cos(a) * d, v = cv + Math.sin(a) * d;
              if (d > R * (0.5 + 0.75 * ruido(u, v, R * 0.55, 36 + m))) continue;
              if (!libreArbol(u, v)) continue;
              PINOS.push([u, v, 9 + 10 * hz(q, 37), q]);
            }
          }
          // el cinturón de las cumbres: manchas que siguen la cresta de los cerros
          const nC = Math.round(1400 * FP);
          for (let j = 0; j < nC; j++) {
            const q = 50000 + j, v = VA - 120 + (VB - VA + 240) * hz(q, 38), u = G.ucr(v) + (hz(q, 39) - 0.5) * 300;
            if (ruido(u, v, 70, 40) < 0.62 - 0.12 * FP) continue;
            if (!libreArbol(u, v)) continue;
            PINOS.push([u, v, 10 + 10 * hz(q, 41), q]);
          }
        }

        // ================= el terreno: pasto con manchas de tierra; más oscuro bajo los pinos
        {
          const filas = [];
          for (let u = UA; u < 360; u += 6) filas.push(u);
          for (let u = 360; u <= UE + FD + 1; u += 12) filas.push(u);
          const Pt = [], Ct = [];
          for (const u of filas) {
            const fila = [], filc = [];
            for (let v = VA - FD; v <= VB + FD + 1e-6; v += 6.5) {
              const h = G.alto(u, v), n1 = ruido(u, v, 70, 11), n2 = ruido(u, v, 11, 12), n3 = ruido(u, v, 26, 14);
              fila.push(E(u, v, h - 0.4));
              const sl = Math.abs(G.alto(u + 3, v) - G.alto(u - 3, v)) / 6;
              const c = cPasto.clone().lerp(cPasto2, 0.6 * n1).lerp(cTierra, 0.1 * n2 + 0.28 * liso(0.66, 0.86, n3));
              c.lerp(cRoca, 0.25 * liso(0.35, 0.6, sl) * n2);
              c.lerp(cPino, 0.22 * liso(150, 300, u - (G.ucr(v) - 260)) * liso(0.45, 0.7, ruido(u, v, 70, 40)));
              if (Math.hypot(u - CENTRO[0], v - CENTRO[1]) < 200) c.lerp(cTierra, 0.06);
              filc.push(c.multiplyScalar(0.94 + 0.1 * n2));
            }
            Pt.push(fila); Ct.push(filc);
          }
          lamina(tierra, Pt, Ct);
        }

        // ================= el camino de tierra (con orillas) y la vereda
        const tira = (acc, pts, a0, a1, col, lev, k) => {
          const P = [], Cc = [];
          for (let i = 0; i < pts.length; i++) {
            const A = pts[Math.max(0, i - 1)], B = pts[Math.min(pts.length - 1, i + 1)], du = B[0] - A[0], dv = B[1] - A[1], L = Math.hypot(du, dv) || 1;
            const nu = -dv / L, nv = du / L, f = [], fc = [];
            for (let j = 0; j <= 4; j++) {
              const tt = a0 + (a1 - a0) * j / 4, uu = pts[i][0] + nu * tt, vv = pts[i][1] + nv * tt;
              f.push(Eg(uu, vv, lev)); fc.push(col.clone().multiplyScalar(0.9 + 0.14 * ruido(uu, vv, 4, k) - (j === 1 || j === 3 ? 0.05 : 0)));
            }
            P.push(f); Cc.push(fc);
          }
          lamina(acc, P, Cc);
        };
        tira(suelos, CAMs, -3.2, 3.2, cTierra.clone().lerp(cPasto, 0.3), 0.04, 100);
        tira(suelos, CAMs, -2.1, 2.1, cCamino, 0.08, 101);
        tira(suelos, VERs, -0.7, 0.7, cCamino.clone().multiplyScalar(0.95), 0.07, 102);
        // piedras a la orilla del camino
        for (let i = 0; i < CAMs.length; i += 3) {
          if (hz(i, 103) < 0.55) continue;
          const A = CAMs[Math.max(0, i - 1)], B = CAMs[Math.min(CAMs.length - 1, i + 1)], du = B[0] - A[0], dv = B[1] - A[1], L = Math.hypot(du, dv) || 1;
          const sg = hz(i, 104) < 0.5 ? -1 : 1, u = CAMs[i][0] - dv / L * sg * (2.9 + 0.6 * hz(i, 105)), v = CAMs[i][1] + du / L * sg * (2.9 + 0.6 * hz(i, 105)), rr = 0.2 + 0.35 * hz(i, 106);
          gema(solido, Eg(u, v, rr * 0.2), rr * 1.3 * M, rr * 0.7 * M, rr * M, TAU * hz(i, 107), cPiedra.clone().multiplyScalar(0.85 + 0.3 * hz(i, 108)));
        }

        // ================= el matorral y las piedras sueltas del pasto
        for (let k = 0; k < 1500; k++) {
          const u = -360 + 880 * hz(k, 110), v = VA + (VB - VA) * hz(k, 111);
          if (!libreArbol(u, v)) continue;
          if (hz(k, 112) < 0.55) {
            const rr = 0.45 + 0.8 * hz(k, 113), P = Eg(u, v, rr * 0.5);
            bola(veg, P, rr * 1.1 * M, rr * 0.75 * M, rr * M, TAU * hz(k, 114), cMata.clone().multiplyScalar(0.8 + 0.35 * hz(k, 115)));
            if (hz(k, 116) < 0.5) bola(veg, Eg(u + rr * 0.9, v + rr * 0.4, rr * 0.35), rr * 0.7 * M, rr * 0.5 * M, rr * 0.7 * M, 0, cMata.clone().multiplyScalar(0.9));
          } else {
            const rr = 0.25 + 0.7 * hz(k, 117);
            gema(solido, Eg(u, v, rr * 0.15), rr * 1.3 * M, rr * 0.6 * M, rr * M, TAU * hz(k, 118), cRoca.clone().multiplyScalar(0.8 + 0.35 * hz(k, 119)));
          }
        }

        // ================= los pinos
        for (const [u, v, al, q] of PINOS) {
          const P = Eg(u, v, 0), lejos = u > 400, seg = lejos ? 7 : 10;
          tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.45 * M, P[2]], (0.022 + 0.01 * hz(q, 42)) * al * M, lejos ? 4 : 6, cTronco);
          const nk = lejos ? 3 : 4, cc = cPino.clone().multiplyScalar(0.82 + 0.3 * hz(q, 43)), a0 = TAU * hz(q, 44);
          for (let j = 0; j < nk; j++) {
            const y = al * (0.2 + 0.19 * j), rr = al * (0.3 - 0.055 * j) * (0.9 + 0.2 * hz(q, 45 + j)), hh = al * (0.4 - 0.04 * j);
            cono(veg, [P[0], P[1] + y * M, P[2]], rr * M, hh * M, seg, cc.clone().multiplyScalar(0.92 + 0.06 * j), a0 + j);
          }
        }

        // ================= las parcelas: suelo labrado, siembra y lindero
        const linderoPiedra = (pts, k0) => {
          for (let i = 0; i + 1 < pts.length; i++) {
            const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.55));
            for (let q = 0; q < n; q++) {
              const k = k0 * 997 + i * 131 + q, s = (q + 0.5) / n, u = a[0] + (b[0] - a[0]) * s + (hz(k, 60) - 0.5) * 0.25, v = a[1] + (b[1] - a[1]) * s + (hz(k, 61) - 0.5) * 0.25;
              const rr = 0.26 + 0.16 * hz(k, 62), cc = cPiedra.clone().multiplyScalar(0.78 + 0.36 * hz(k, 63));
              gema(muros, Eg(u, v, rr * 0.55), rr * 1.2 * M, rr * 0.8 * M, rr * M, TAU * hz(k, 64), cc);
              if (hz(k, 65) < 0.6) gema(muros, Eg(u + 0.1, v - 0.1, rr * 1.35), rr * 0.9 * M, rr * 0.6 * M, rr * 0.8 * M, TAU * hz(k, 66), cc.clone().multiplyScalar(1.05));
            }
          }
        };
        const linderoMata = (pts, k0) => {
          for (let i = 0; i + 1 < pts.length; i++) {
            const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.25));
            for (let q = 0; q < n; q++) {
              const k = k0 * 991 + i * 127 + q;
              if (hz(k, 67) < 0.12) continue;
              const s = (q + 0.5) / n, u = a[0] + (b[0] - a[0]) * s, v = a[1] + (b[1] - a[1]) * s, rr = 0.55 + 0.45 * hz(k, 68);
              bola(veg, Eg(u, v, rr * 0.8), rr * M, rr * 1.0 * M, rr * M, TAU * hz(k, 69), cMata.clone().lerp(tonos.verde, 0.2).multiplyScalar(0.78 + 0.32 * hz(k, 70)));
            }
          }
        };
        const mata = (u, v, h, k, Ef = Eg) => {                         // una mata de milpa: caña, hojas y espiga
          const B = Ef(u, v, 0), T = [B[0], B[1] + h * M, B[2]], cc = cMilpa.clone().multiplyScalar(0.84 + 0.28 * hz(k, 71));
          tubo(cultivo, B, T, 0.028 * M, 4, cc.clone().multiplyScalar(0.85));
          const a0 = TAU * hz(k, 72);
          for (let j = 0; j < 5; j++) {
            const a = a0 + j * 2.4, ca = Math.cos(a), sa = Math.sin(a), y = h * (0.22 + 0.13 * j), L = (0.9 - 0.08 * j) * M, w = 0.1 * M;
            const P0 = [B[0], B[1] + y * M, B[2]], P1 = [B[0] + ca * L * 0.5, P0[1] + 0.16 * M, B[2] + sa * L * 0.5], P2 = [B[0] + ca * L, P0[1] - 0.12 * M, B[2] + sa * L];
            const nx = -sa * w, nz = ca * w, ref = [0, 1, 0];
            cara(cultivo, [[P0[0] - nx * 0.5, P0[1], P0[2] - nz * 0.5], [P0[0] + nx * 0.5, P0[1], P0[2] + nz * 0.5], [P1[0] + nx, P1[1], P1[2] + nz], [P1[0] - nx, P1[1], P1[2] - nz]], cc, ref);
            cara(cultivo, [[P1[0] - nx, P1[1], P1[2] - nz], [P1[0] + nx, P1[1], P1[2] + nz], P2, P2], cc.clone().multiplyScalar(0.92), ref);
          }
          cono(cultivo, [T[0], T[1] - 0.05 * M, T[2]], 0.07 * M, 0.38 * M, 4, cEspiga, a0);
        };
        // ----- una parcela en terrazas: cada banco es una lámina entre dos curvas de nivel (con su talud al frente y sus
        // costados cerrados), la siembra en hileras que siguen la curva y, en el labio de cada talud, un muro de piedra o
        // una barrera viva (conservación de suelos, visual-aldea-h03)
        const FS = [0, 0.05, 0.1, 0.16, 0.22, 0.4, 0.6, 0.8, 1];
        const Et = (u, v, lev) => E(u, v, hTz(G.vis(u, v)) + lev);
        const lado = (sg) => { const [x, y] = dW(0, sg); return [x, 0, -y]; };
        const uEn = (Bn, v, f) => {                                     // dónde va la fracción f del banco en v (de la lámina)
          const q = clamp((v - Bn.vA) / Math.max(1e-6, Bn.vB - Bn.vA) * Bn.nv, 0, Bn.nv), i = Math.min(Bn.nv - 1, Math.floor(q)), w = q - i;
          let j = 0; while (j < FS.length - 2 && FS[j + 1] < f) j++;
          const s = clamp((f - FS[j]) / (FS[j + 1] - FS[j]), 0, 1), U = (r) => r[j] + (r[j + 1] - r[j]) * s;
          return U(Bn.U[i]) * (1 - w) + U(Bn.U[i + 1]) * w;
        };
        const cBanco = (cl) => cSurco.clone().lerp(cl ? cTierra : cMilpa, cl ? 0.15 : 0.3);
        const cTalud = cPasto.clone().lerp(cTierra, 0.3).multiplyScalar(0.92), cTaludP = cPiedra.clone().lerp(cTierra, 0.25).multiplyScalar(0.9);
        const terrazas = (R) => {
          const { cl, i: ip } = R, cB = cBanco(cl), cT = R.lind === 0 ? cTaludP : cTalud;
          for (const Bn of R.B) {
            const n = Bn.n, nv = Math.max(4, Math.ceil((Bn.vB - Bn.vA) / 1.6)), P = [], Cc = [];
            Bn.nv = nv; Bn.U = [];
            for (let i = 0; i <= nv; i++) {
              const v = Bn.vA + (Bn.vB - Bn.vA) * i / nv, f = [], fc = [], ur = [];
              for (const fr of FS) {
                const L = DH * (n + fr), u = uDe(L, v, R);
                ur.push(u); f.push(E(u, v, hTz(L) + 0.05));
                fc.push((fr < 0.2 ? cT : cB).clone().multiplyScalar(0.88 + 0.16 * ruido(u, v, 7, 232)));
              }
              P.push(f); Cc.push(fc); Bn.U.push(ur);
            }
            lamina(suelos, P, Cc);
            // los costados del banco: del borde del banco al terreno
            for (const [i, sg] of [[0, -1], [nv, 1]]) {
              const v = Bn.vA + (Bn.vB - Bn.vA) * i / nv, U = Bn.U[i];
              for (let j = 0; j + 1 < FS.length; j++) {
                const La = DH * (n + FS[j]), Lb = DH * (n + FS[j + 1]);
                cara(suelos, [E(U[j], v, hTz(La) + 0.05), E(U[j + 1], v, hTz(Lb) + 0.05), E(U[j + 1], v, Lb - 0.4), E(U[j], v, La - 0.4)], cT.clone().multiplyScalar(0.8), lado(sg));
              }
            }
            // el labio del talud: piedras (muro) o matas (barrera viva)
            const Lv = Bn.vB - Bn.vA;
            if (R.lind === 0) {
              for (let q = 0, nq = Math.round(Lv / 0.7); q < nq; q++) {
                const k = ip * 7919 + n * 613 + q, v = Bn.vA + (q + 0.5) / nq * Lv, fr = 0.03 + 0.15 * hz(k, 233), u = uEn(Bn, v, fr), rr = 0.24 + 0.14 * hz(k, 234);
                gema(muros, E(u, v, hTz(DH * (n + fr)) + rr * 0.4), rr * 1.2 * M, rr * 0.8 * M, rr * M, TAU * hz(k, 235), cPiedra.clone().multiplyScalar(0.78 + 0.34 * hz(k, 236)));
              }
            } else {
              for (let q = 0, nq = Math.round(Lv / 1.5); q < nq; q++) {
                const k = ip * 7907 + n * 617 + q; if (hz(k, 237) < 0.15) continue;
                const v = Bn.vA + (q + 0.5) / nq * Lv, u = uEn(Bn, v, 0.24), rr = 0.42 + 0.3 * hz(k, 238);
                bola(veg, Et(u, v, rr * 0.7), rr * M, rr * 0.9 * M, rr * M, TAU * hz(k, 239), cMata.clone().lerp(tonos.verde, 0.2).multiplyScalar(0.78 + 0.3 * hz(k, 240)));
              }
            }
            // la siembra: hileras que siguen la curva de nivel
            const bw = Bn.U[nv >> 1][FS.length - 1] - Bn.U[nv >> 1][0], nr = Math.max(1, Math.round(bw * 0.66 / (cl ? 1.15 : 1.0)));
            for (let jr = 0; jr < nr; jr++) {
              const fr = 0.36 + 0.6 * (jr + 0.5) / nr;
              if (cl === 0) {
                const hm = 1.6 + 0.8 * hz(ip, 74), paso = R.alta ? 1.0 : 0.85;
                for (let v = Bn.vA + 0.7; v < Bn.vB - 0.5; v += paso) {
                  const k = ip * 100003 + n * 4099 + jr * 1009 + Math.round(v * 10);
                  if (hz(k, 75) < 0.05) continue;
                  mata(uEn(Bn, v, fr) + (hz(k, 76) - 0.5) * 0.15, v + (hz(k, 77) - 0.5) * 0.3, hm * (0.85 + 0.25 * hz(k, 78)), k, Et);
                }
              } else {
                const P = [], Cc = [], cama = Math.floor(hz(ip * 131 + n * 17 + jr, 79) * 3), cs = cSurco.clone().lerp(cHoja, 0.25).multiplyScalar(0.95);
                for (let i = 0; i <= nv; i++) {
                  const v = Bn.vA + 0.4 + (Lv - 0.8) * i / nv, u = uEn(Bn, v, fr);
                  P.push([Et(u - 0.4, v, 0.06), Et(u, v, 0.22), Et(u + 0.4, v, 0.06)]); Cc.push([cs.clone().multiplyScalar(0.85), cs, cs.clone().multiplyScalar(0.85)]);
                }
                lamina(suelos, P, Cc);
                for (let v = Bn.vA + 0.8; v < Bn.vB - 0.7; v += cama === 2 ? 0.28 : 0.55) hortaliza(uEn(Bn, v, fr), v, cama, ip * 100019 + n * 4111 + jr * 1013 + Math.round(v * 10), Et);
              }
            }
          }
        };
        // una planta de hortaliza sobre su camellón: repollo (0), hojas (1) o cebollas (2)
        const hortaliza = (u, v, cama, k, Ef = Eg) => {
          if (cama === 0) {
            const rr = 0.26 + 0.09 * hz(k, 80), cc = cRepollo.clone().multiplyScalar(0.88 + 0.2 * hz(k, 81));
            bola(cultivo, Ef(u, v, 0.2 + rr * 0.8), rr * M, rr * 0.85 * M, rr * M, TAU * hz(k, 82), cc);
            for (let j = 0; j < 3; j++) { const a = TAU * (j / 3 + hz(k, 83)); gema(cultivo, Ef(u + Math.cos(a) * rr, v + Math.sin(a) * rr, 0.24), rr * 0.9 * M, 0.06 * M, rr * 0.7 * M, a, cc.clone().multiplyScalar(0.85)); }
          } else if (cama === 1) {
            const cc = cHoja.clone().multiplyScalar(0.85 + 0.25 * hz(k, 84));
            for (let j = 0; j < 4; j++) { const a = TAU * (j / 4 + hz(k, 85)); gema(cultivo, Ef(u + Math.cos(a) * 0.14, v + Math.sin(a) * 0.14, 0.3), 0.24 * M, 0.15 * M, 0.13 * M, a, cc.clone().multiplyScalar(0.9 + 0.07 * j)); }
          } else {
            const cc = cCebolla.clone().multiplyScalar(0.85 + 0.25 * hz(k, 86));
            for (const o of [-0.22, 0, 0.22]) cono(cultivo, Ef(u + o + (hz(k, 87) - 0.5) * 0.08, v, 0.12 + 0.1 * (1 - Math.abs(o) * 4)), 0.07 * M, (0.45 + 0.2 * hz(k + Math.round(o * 10), 88)) * M, 3, cc, TAU * hz(k, 89));
          }
        };
        PARC.forEach((R) => {
          if (R.tz) { terrazas(R); return; }
          const { u0, u1, v0, v1, cl, i: ip } = R;
          // el suelo labrado
          {
            const P = [], Cc = [], du = (u1 - u0) / 10, dv = (v1 - v0) / 12;
            for (let u = u0; u <= u1 + 1e-6; u += du) {
              const f = [], fc = [];
              for (let v = v0; v <= v1 + 1e-6; v += dv) { f.push(Eg(u, v, 0.05)); fc.push(cSurco.clone().lerp(cl ? cTierra : cMilpa, cl ? 0.15 : 0.3).multiplyScalar(0.9 + 0.15 * ruido(u, v, 9, 73))); }
              P.push(f); Cc.push(fc);
            }
            lamina(suelos, P, Cc);
          }
          if (cl === 0) {
            // la milpa: surcos por las curvas de nivel, matas de 1.6–2.4 m
            const hm = 1.6 + 0.8 * hz(ip, 74);
            for (let u = u0 + 0.9; u < u1 - 0.6; u += 1.0) {
              for (let v = v0 + 0.8; v < v1 - 0.6; v += 0.85) {
                const k = ip * 100003 + Math.round(u * 10) * 1009 + Math.round(v * 10);
                if (hz(k, 75) < 0.05) continue;
                mata(u + (hz(k, 76) - 0.5) * 0.2, v + (hz(k, 77) - 0.5) * 0.3, hm * (0.85 + 0.25 * hz(k, 78)), k);
              }
            }
          } else {
            // las hortalizas: camellones con repollos, hojas o cebollas
            for (let u = u0 + 0.9, b = 0; u < u1 - 0.6; u += 1.15, b++) {
              const P = [], Cc = [], cama = Math.floor(hz(ip * 131 + b, 79) * 3);
              for (let v = v0 + 0.6; v <= v1 - 0.6 + 1e-6; v += (v1 - v0 - 1.2) / 8) {
                P.push([Eg(u - 0.42, v, 0.05), Eg(u, v, 0.22), Eg(u + 0.42, v, 0.05)]); const cs = cSurco.clone().lerp(cHoja, 0.25).multiplyScalar(0.95);
                Cc.push([cs.clone().multiplyScalar(0.85), cs, cs.clone().multiplyScalar(0.85)]);
              }
              lamina(suelos, P, Cc);
              const paso = cama === 2 ? 0.28 : 0.55;
              for (let v = v0 + 0.9; v < v1 - 0.8; v += paso) {
                const k = ip * 100019 + b * 1013 + Math.round(v * 10);
                if (cama === 0) {
                  const rr = 0.26 + 0.09 * hz(k, 80), cc = cRepollo.clone().multiplyScalar(0.88 + 0.2 * hz(k, 81));
                  bola(cultivo, Eg(u, v, 0.2 + rr * 0.8), rr * M, rr * 0.85 * M, rr * M, TAU * hz(k, 82), cc);
                  for (let j = 0; j < 3; j++) { const a = TAU * (j / 3 + hz(k, 83)); gema(cultivo, Eg(u + Math.cos(a) * rr, v + Math.sin(a) * rr, 0.24), rr * 0.9 * M, 0.06 * M, rr * 0.7 * M, a, cc.clone().multiplyScalar(0.85)); }
                } else if (cama === 1) {
                  const cc = cHoja.clone().multiplyScalar(0.85 + 0.25 * hz(k, 84));
                  for (let j = 0; j < 4; j++) { const a = TAU * (j / 4 + hz(k, 85)); gema(cultivo, Eg(u + Math.cos(a) * 0.14, v + Math.sin(a) * 0.14, 0.3), 0.24 * M, 0.15 * M, 0.13 * M, a, cc.clone().multiplyScalar(0.9 + 0.07 * j)); }
                } else {
                  const cc = cCebolla.clone().multiplyScalar(0.85 + 0.25 * hz(k, 86));
                  for (const o of [-0.22, 0, 0.22]) cono(cultivo, Eg(u + o + (hz(k, 87) - 0.5) * 0.08, v, 0.12 + 0.1 * (1 - Math.abs(o) * 4)), 0.07 * M, (0.45 + 0.2 * hz(k + Math.round(o * 10), 88)) * M, 3, cc, TAU * hz(k, 89));
                }
              }
            }
          }
          // el lindero, abierto a la mitad del lado de abajo
          const ent = (v0 + v1) / 2, pts = [[u0, ent + 1.4], [u0, v1], [u1, v1], [u1, v0], [u0, v0], [u0, ent - 1.4]];
          if (R.lind === 0) linderoPiedra(pts, ip + 1); else linderoMata(pts, ip + 1);
        });
        // los costales de la cosecha junto a la parcela fija (donde alguien carga)
        const CARGA = [P0R.u0 - 2.2, P0R.v0 + 6];
        for (let j = 0; j < 5; j++) {
          const u = CARGA[0] + (j % 3) * 0.6 - 0.6, v = CARGA[1] + 1.2 + Math.floor(j / 3) * 0.5, y = Math.floor(j / 3) * 0.45;
          bola(solido, Eg(u, v, 0.25 + y), 0.32 * M, 0.25 * M, 0.42 * M, 0.3 * j, cCostal.clone().multiplyScalar(0.9 + 0.15 * hz(j, 90)));
        }

        // ================= la vereda vestida: el sendero del patio, las parcelas de la orilla con su cerco o su lindero, el matorral
        if (BJ) {
          if (BJo.nS > 1) {                                             // el sendero de tierra del patio a la vereda, con sus piedras
            const SP = BJ.slice(0, BJo.nS + 1);
            tira(suelos, SP, -1.0, 1.0, cTierra.clone().lerp(cPasto, 0.35), 0.05, 270);
            tira(suelos, SP, -0.6, 0.6, cCamino.clone().multiplyScalar(0.95), 0.08, 271);
          }
          const cerco = (O, n, kk) => {                                 // cerco de varas: horcones torcidos y dos varas, con su paso al medio
            const L = O.sb - O.sa, np = Math.max(2, Math.round(L / 1.7)), sm = (O.sa + O.sb) / 2, P = [];
            for (let q = 0; q <= np; q++) {
              const ss = O.sa + L * q / np, kq = kk * 53 + q;
              if (Math.abs(ss - sm) < 1.0) { P.push(null); continue; }
              const [u, v] = enS(ss, O.sg * n), al = 1.1 + 0.25 * hz(kq, 272), lu = (hz(kq, 273) - 0.5) * 0.12, lv = (hz(kq, 274) - 0.5) * 0.12;
              tubo(solido, Eg(u, v, -0.15), Eg(u + lu, v + lv, al), (0.075 + 0.02 * hz(kq, 275)) * M, 8, cMadera.clone().multiplyScalar(0.8 + 0.3 * hz(kq, 276)));
              P.push([u, v, kq]);
            }
            for (let q = 0; q + 1 < P.length; q++) {
              const A = P[q], B = P[q + 1]; if (!A || !B) continue;
              for (const [y, dy] of [[0.42, 0.05], [0.86, -0.04]]) tubo(solido, Eg(A[0], A[1], y + dy * hz(A[2], 277)), Eg(B[0], B[1], y - dy * hz(B[2], 277)), 0.038 * M, 6, cMadera.clone().multiplyScalar(0.72 + 0.2 * hz(A[2], 278)));
            }
            // el paso: dos piedras planas en la entrada
            for (const d of [-0.35, 0.35]) { const [u, v] = enS(sm + d, O.sg * (n + 0.2)); gema(muros, Eg(u, v, 0.06), 0.4 * M, 0.08 * M, 0.3 * M, TAU * hz(kk * 3 + (d > 0 ? 1 : 0), 279), cPiedra.clone().multiplyScalar(0.95)); }
          };
          for (const O of ORI) {
            const { sg, sa, sb, n0, n1, cl, i: ip } = O, L = sb - sa, ns = Math.max(4, Math.ceil(L / 1.6)), nn = Math.max(3, Math.ceil((n1 - n0) / 1.8));
            const W = (ss, n) => enS(ss, sg * n);
            {                                                           // el suelo labrado
              const P = [], Cc = [];
              for (let a = 0; a <= ns; a++) {
                const f = [], fc = [];
                for (let b = 0; b <= nn; b++) { const [u, v] = W(sa + L * a / ns, n0 + (n1 - n0) * b / nn); f.push(Eg(u, v, 0.05)); fc.push(cSurco.clone().lerp(cl ? cTierra : cMilpa, cl ? 0.15 : 0.3).multiplyScalar(0.9 + 0.15 * ruido(u, v, 9, 73))); }
                P.push(f); Cc.push(fc);
              }
              lamina(suelos, P, Cc);
            }
            if (cl === 0) {                                             // la milpa en hileras paralelas a la vereda
              const hm = 1.6 + 0.8 * hz(ip, 74);
              for (let n = n0 + 0.9, r = 0; n < n1 - 0.4; n += 1.0, r++) for (let ss = sa + 0.8 + 0.3 * (r % 2); ss < sb - 0.6; ss += 0.85) {
                const k = ip * 100003 + r * 1009 + Math.round(ss * 10);
                if (hz(k, 75) < 0.05) continue;
                const [u, v] = W(ss + (hz(k, 77) - 0.5) * 0.3, n + (hz(k, 76) - 0.5) * 0.2);
                mata(u, v, hm * (0.85 + 0.25 * hz(k, 78)), k);
              }
            } else {                                                    // las hortalizas en camellones paralelos a la vereda
              for (let n = n0 + 0.9, b = 0; n < n1 - 0.5; n += 1.15, b++) {
                const P = [], Cc = [], cama = Math.floor(hz(ip * 131 + b, 79) * 3), cs = cSurco.clone().lerp(cHoja, 0.25).multiplyScalar(0.95), m = Math.max(4, Math.ceil(L / 2));
                for (let a = 0; a <= m; a++) {
                  const ss = sa + 0.6 + (L - 1.2) * a / m, A = W(ss, n - 0.42), B = W(ss, n), D = W(ss, n + 0.42);
                  P.push([Eg(A[0], A[1], 0.05), Eg(B[0], B[1], 0.22), Eg(D[0], D[1], 0.05)]); Cc.push([cs.clone().multiplyScalar(0.85), cs, cs.clone().multiplyScalar(0.85)]);
                }
                lamina(suelos, P, Cc);
                for (let ss = sa + 0.9; ss < sb - 0.8; ss += cama === 2 ? 0.28 : 0.55) { const [u, v] = W(ss, n); hortaliza(u, v, cama, ip * 100019 + b * 1013 + Math.round(ss * 10)); }
              }
            }
            // del lado de la vereda, el cerco de varas o el lindero de piedra; atrás y en las puntas, piedra o matas
            if (O.cerco) cerco(O, n0 - 0.3, O.k);
            else { const m = Math.max(2, Math.ceil(L / 3)), pts = []; for (let a = 0; a <= m; a++) pts.push(W(sa + L * a / m, n0 - 0.3)); linderoPiedra(pts, ip + 1); }
            const m = Math.max(2, Math.ceil(L / 3)), atras = [W(sa, n0), W(sa, n1 + 0.3)];
            for (let a = 1; a <= m; a++) atras.push(W(sa + L * a / m, n1 + 0.3));
            atras.push(W(sb, n0));
            if (O.lind === 0) linderoPiedra(atras, ip + 51); else linderoMata(atras, ip + 51);
          }
          // el matorral de los huecos (y alguna piedra entre las matas)
          for (const [u, v, rr, k] of MATO) {
            if (hz(k, 280) < 0.78) {
              bola(veg, Eg(u, v, rr * 0.55), rr * 1.15 * M, rr * 0.85 * M, rr * M, TAU * hz(k, 281), cMata.clone().multiplyScalar(0.75 + 0.4 * hz(k, 282)));
              if (hz(k, 283) < 0.6) bola(veg, Eg(u + rr * 0.8, v - rr * 0.5, rr * 0.4), rr * 0.7 * M, rr * 0.6 * M, rr * 0.7 * M, 0.7, cMata.clone().lerp(tonos.verde, 0.25).multiplyScalar(0.85));
              if (hz(k, 284) < 0.35) for (let j = 0; j < 4; j++) tubo(veg, Eg(u, v, rr * 0.5), Eg(u + (hz(k + j, 285) - 0.5) * rr * 2, v + (hz(k + j, 286) - 0.5) * rr * 2, rr * 1.9), 0.02 * M, 3, cTronco);
            } else gema(solido, Eg(u, v, rr * 0.12), rr * 1.3 * M, rr * 0.6 * M, rr * M, TAU * hz(k, 287), cRoca.clone().multiplyScalar(0.8 + 0.35 * hz(k, 288)));
          }
        }

        // ================= las casas
        const marco = (cu, cv, ang, y0) => {
          const a = ang + r, ax = Math.cos(a), ay = Math.sin(a), [cx, cy] = W2(cu, cv), b0 = ctx.suelo(cx, cy) + y0 * M;
          const F = (s, t, y) => [cx + (ax * s - ay * t) * M, b0 + y * M, -(cy + (ay * s + ax * t) * M)];
          return { F, S: [ax, 0, -ay], T: [-ay, 0, -ax], ax, ay };
        };
        const caja = (acc, B, s0, s1, t0, t1, y0, y1, col, sinTapa) => {
          const F = B.F;
          if (!sinTapa) cara(acc, [F(s0, t0, y1), F(s1, t0, y1), F(s1, t1, y1), F(s0, t1, y1)], col, UP);
          cara(acc, [F(s1, t0, y0), F(s1, t1, y0), F(s1, t1, y1), F(s1, t0, y1)], col.clone().multiplyScalar(0.97), B.S);
          cara(acc, [F(s0, t0, y0), F(s0, t1, y0), F(s0, t1, y1), F(s0, t0, y1)], col.clone().multiplyScalar(0.97), neg(B.S));
          cara(acc, [F(s0, t1, y0), F(s1, t1, y0), F(s1, t1, y1), F(s0, t1, y1)], col, B.T);
          cara(acc, [F(s0, t0, y0), F(s1, t0, y0), F(s1, t0, y1), F(s0, t0, y1)], col, neg(B.T));
        };
        const vano = (B, tf, lado, s0, s1, y0, y1, prendido, puerta) => {
          const F = B.F, t = tf + lado * 0.04, ref = lado > 0 ? B.T : neg(B.T);
          if (prendido) { cara(focos, [F(s0, t, y0), F(s1, t, y0), F(s1, t, y1), F(s0, t, y1)], cLuz, ref); brillos.push(F((s0 + s1) / 2, tf + lado * 0.6, (y0 + y1) / 2)); }
          else cara(puerta ? muros : huecos, [F(s0, t, y0), F(s1, t, y0), F(s1, t, y1), F(s0, t, y1)], puerta ? puerta : cHueco, ref);
          const tm = tf + lado * 0.07;
          for (const [a, b, c, d] of [[s0 - 0.08, s0, y0, y1 + 0.08], [s1, s1 + 0.08, y0, y1 + 0.08], [s0 - 0.08, s1 + 0.08, y1, y1 + 0.08]]) cara(muros, [F(a, tm, c), F(b, tm, c), F(b, tm, d), F(a, tm, d)], cMadera, ref);
          if (!puerta) cara(muros, [F(s0 - 0.1, tm + lado * 0.03, y0 - 0.07), F(s1 + 0.1, tm + lado * 0.03, y0 - 0.07), F(s1 + 0.1, tm + lado * 0.03, y0), F(s0 - 0.1, tm + lado * 0.03, y0)], cMadera, ref);
        };
        const techoDos = (B, L, Wd, H, ov, col, teja) => {               // a dos aguas, cumbrera a lo largo de s
          const rise = Wd * 0.45, yR = H + rise, th = teja ? 0.1 : 0.05, paso = teja ? 0.3 : 0.24;
          const n = Math.max(6, Math.round((2 * L + 2 * ov) / paso)), yE = H - ov * rise / Wd;
          for (const sg of [1, -1]) {
            for (let i = 0; i < n; i++) {
              const a = -L - ov + (2 * L + 2 * ov) * i / n, b = -L - ov + (2 * L + 2 * ov) * (i + 1) / n, m = (a + b) / 2;
              const cc = col.clone().multiplyScalar((sg > 0 ? 1 : 0.9) * (i % 2 ? 0.84 : 1.04));
              if (teja) {                                                 // las tejas: canales con la cresta al medio
                cara(techos, [B.F(a, sg * (Wd + ov), yE + th), B.F(m, sg * (Wd + ov), yE + th + 0.06), B.F(m, 0, yR + th + 0.06), B.F(a, 0, yR + th)], cc, null);
                cara(techos, [B.F(m, sg * (Wd + ov), yE + th + 0.06), B.F(b, sg * (Wd + ov), yE + th), B.F(b, 0, yR + th), B.F(m, 0, yR + th + 0.06)], cc.clone().multiplyScalar(0.9), null);
              } else cara(techos, [B.F(a, sg * (Wd + ov), yE + th), B.F(b, sg * (Wd + ov), yE + th), B.F(b, 0, yR + th), B.F(a, 0, yR + th)], cc, null);
            }
            cara(techos, [B.F(-L - ov, sg * (Wd + ov), yE), B.F(L + ov, sg * (Wd + ov), yE), B.F(L + ov, sg * (Wd + ov), yE + th), B.F(-L - ov, sg * (Wd + ov), yE + th)], col.clone().multiplyScalar(0.62), sg > 0 ? B.T : neg(B.T));
            cara(techos, [B.F(-L - ov, sg * (Wd + ov), yE - 0.01), B.F(L + ov, sg * (Wd + ov), yE - 0.01), B.F(L + ov, 0, yR - 0.01), B.F(-L - ov, 0, yR - 0.01)], col.clone().multiplyScalar(0.4), [0, -1, 0]);
          }
          caja(techos, B, -L - ov, L + ov, -0.16, 0.16, yR + th, yR + th + 0.14, col.clone().multiplyScalar(0.8));
          return yR;
        };
        const lamTecho = (B, s0, s1, t0, t1, yA, yB, col) => {           // una agua de lámina acanalada (baja hacia t1 = yB)
          const F = B.F, n = Math.max(6, Math.min(30, Math.round((s1 - s0) / 0.2)));
          for (let i = 0; i < n; i++) {
            const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n;
            cara(techos, [F(a, t0, yA + 0.06), F(b, t0, yA + 0.06), F(b, t1, yB + 0.06), F(a, t1, yB + 0.06)], col.clone().multiplyScalar(i % 2 ? 0.84 : 1.04), null);
          }
          cara(techos, [F(s0, t0, yA), F(s1, t0, yA), F(s1, t1, yB), F(s0, t1, yB)], col.clone().multiplyScalar(0.42), [0, -1, 0]);
        };
        const PUB = [];
        for (const c of casas) {
          const k = c.k, L = c.L, Wd = c.Wd, H = c.adobe ? 2.3 + 0.3 * hz(k, 130) : 2.5 + 0.3 * hz(k, 130);
          // la terraza: el piso a la altura de la esquina más alta; el cimiento baja hasta la más baja
          const a = c.ang + 0, ca = Math.cos(a), sa = Math.sin(a);
          let hmin = Infinity, hmax = -Infinity;
          for (const [s, t] of [[-L - 1, -Wd - 2], [L + 1, -Wd - 2], [L + 1, Wd + 2.5], [-L - 1, Wd + 2.5], [0, 0]]) {
            const h = G.vis(c.u + ca * s - sa * t, c.v + sa * s + ca * t); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h);
          }
          const y0 = hmax + 0.2, B = marco(c.u, c.v, c.ang, y0), base = hmin - y0 - 0.4;
          c.y0 = y0; c.B = B; c.H = H;
          const cm = (c.adobe ? cAdobe : cBlock).clone().multiplyScalar(0.92 + 0.14 * hz(k, 131));
          // la plataforma de la terraza (piedra o concreto) y el corredor
          const fr = c.corredor !== undefined ? c.corredor : c.adobe && hz(k, 132) < 0.65;   // corredor de postes al frente
          caja(muros, B, -L - 0.5, L + 0.5, -Wd - 0.5, Wd + (fr ? 2.1 : 0.9), base, 0, (c.adobe ? cPiedra : cConcreto).clone().multiplyScalar(0.92));
          if (c.principal) {                                              // la casa del patio: gradas de piedra del patio al corredor
            const tf = Wd + (fr ? 2.1 : 0.9), tu = c.u - sa * (tf + 0.7), tv = c.v + ca * (tf + 0.7), drop = Math.max(0.2, y0 - G.vis(tu, tv)), n = Math.max(1, Math.round(drop / 0.2));
            for (let i = 1; i <= n; i++) caja(muros, B, -0.8, 0.8, tf - 0.05 + (i - 1) * 0.3, tf + i * 0.3, -drop - 0.25, -drop * i / (n + 1), cPiedra.clone().multiplyScalar(0.86 + 0.12 * (i % 2)));
          }
          caja(muros, B, -L, L, -Wd, Wd, 0, H, cm, true);
          if (c.adobe) {
            caja(muros, B, -L - 0.03, L + 0.03, -Wd - 0.03, Wd + 0.03, 0, 0.7, cZocalo, true);                        // el zócalo
            for (let y = 1.05; y < H; y += 0.38) for (const sg of [1, -1]) cara(muros, [B.F(-L, sg * (Wd + 0.01), y), B.F(L, sg * (Wd + 0.01), y), B.F(L, sg * (Wd + 0.01), y + 0.03), B.F(-L, sg * (Wd + 0.01), y + 0.03)], cm.clone().multiplyScalar(0.84), sg > 0 ? B.T : neg(B.T));
          } else {
            for (let y = 0.2, f = 0; y < H - 0.25; y += 0.2, f++) for (const sg of [1, -1]) {
              cara(muros, [B.F(-L, sg * (Wd + 0.01), y), B.F(L, sg * (Wd + 0.01), y), B.F(L, sg * (Wd + 0.01), y + 0.02), B.F(-L, sg * (Wd + 0.01), y + 0.02)], cm.clone().multiplyScalar(0.8), sg > 0 ? B.T : neg(B.T));
              for (let s = -L + (f % 2 ? 0.2 : 0.4); s < L - 0.1; s += 0.4) cara(muros, [B.F(s, sg * (Wd + 0.012), y), B.F(s + 0.02, sg * (Wd + 0.012), y), B.F(s + 0.02, sg * (Wd + 0.012), y + 0.2), B.F(s, sg * (Wd + 0.012), y + 0.2)], cm.clone().multiplyScalar(0.84), sg > 0 ? B.T : neg(B.T));
            }
            caja(muros, B, -L - 0.03, L + 0.03, -Wd - 0.03, Wd + 0.03, H - 0.22, H, cConcreto, true);                  // la solera
          }
          // puerta y ventanas (de noche, algunas encendidas)
          const on = noche && hz(k, 133) < 0.75;
          vano(B, Wd, 1, -0.5, 0.5, 0, 2.0, noche && hz(k, 134) < 0.25, noche && hz(k, 134) < 0.25 ? null : (c.adobe ? cPuerta : cMetal));
          vano(B, Wd, 1, L * 0.55 - 0.45, L * 0.55 + 0.45, 1.0, 1.75, on);
          if (hz(k, 135) < 0.6) vano(B, Wd, 1, -L * 0.55 - 0.4, -L * 0.55 + 0.4, 1.0, 1.7, noche && hz(k, 136) < 0.5);
          vano(B, -Wd, -1, -0.4, 0.4, 1.1, 1.7, noche && hz(k, 137) < 0.3);
          // el techo
          if (c.adobe) {
            const yR = H + Wd * 0.45;
            for (const ss of [-L, L]) cara(muros, [B.F(ss, -Wd, H), B.F(ss, Wd, H), B.F(ss, 0, yR), B.F(ss, 0, yR)], cm, ss > 0 ? B.S : neg(B.S));
            techoDos(B, L, Wd, H, 0.55, cTeja.clone().multiplyScalar(0.9 + 0.14 * hz(k, 138)), true);
            if (fr) {                                                       // el corredor: alero de teja sobre postes
              const yA = H - 0.05, yB = H - 0.55;
              const n = Math.max(6, Math.round(2 * L / 0.3));
              for (let i = 0; i < n; i++) { const s0 = -L - 0.3 + (2 * L + 0.6) * i / n, s1 = -L - 0.3 + (2 * L + 0.6) * (i + 1) / n;
                cara(techos, [B.F(s0, Wd + 0.1, yA + 0.12), B.F(s1, Wd + 0.1, yA + 0.12), B.F(s1, Wd + 2.0, yB + 0.12), B.F(s0, Wd + 2.0, yB + 0.12)], cTeja.clone().multiplyScalar(i % 2 ? 0.8 : 0.98), null); }
              cara(techos, [B.F(-L - 0.3, Wd + 0.1, yA), B.F(L + 0.3, Wd + 0.1, yA), B.F(L + 0.3, Wd + 2.0, yB), B.F(-L - 0.3, Wd + 2.0, yB)], cTeja.clone().multiplyScalar(0.4), [0, -1, 0]);
              for (let q = 0; q < 3; q++) { const s = -L + 0.15 + (2 * L - 0.3) * q / 2, P = B.F(s, Wd + 1.85, 0), Q = B.F(s, Wd + 1.85, yB); tubo(solido, P, Q, 0.07 * M, 6, cMadera); }
              caja(solido, B, -L - 0.2, L + 0.2, Wd + 1.77, Wd + 1.93, yB - 0.12, yB, cMadera);
            }
          } else if (hz(k, 139) < 0.7) {
            for (const ss of [-L, L]) cara(muros, [B.F(ss, -Wd, H), B.F(ss, Wd, H), B.F(ss, Wd, H + 0.45), B.F(ss, -Wd, H)], cm, ss > 0 ? B.S : neg(B.S));
            cara(muros, [B.F(-L, Wd, H), B.F(L, Wd, H), B.F(L, Wd, H + 0.45), B.F(-L, Wd, H + 0.45)], cm, B.T);
            lamTecho(B, -L - 0.4, L + 0.4, Wd + 0.6, -Wd - 0.6, H + 0.55, H - 0.1, (hz(k, 140) < 0.3 ? cOxido : cLamina).clone().multiplyScalar(0.92 + 0.12 * hz(k, 141)));
          } else {
            const yR = H + Wd * 0.45;
            for (const ss of [-L, L]) cara(muros, [B.F(ss, -Wd, H), B.F(ss, Wd, H), B.F(ss, 0, yR), B.F(ss, 0, yR)], cm, ss > 0 ? B.S : neg(B.S));
            techoDos(B, L, Wd, H, 0.4, cLamina.clone().multiplyScalar(0.92 + 0.12 * hz(k, 141)), false);
          }
          // un cuarto anexo con techo de lámina
          if (hz(k, 142) < 0.45) {
            const sg = hz(k, 143) < 0.5 ? 1 : -1, s0 = sg > 0 ? L + 0.1 : -L - 3.2, s1 = s0 + 3.1, h2 = 2.1;
            caja(muros, B, s0 - 0.1, s1 + 0.1, -Wd - 0.1, -Wd + 3.3, base, 0, cPiedra.clone().multiplyScalar(0.88));
            caja(muros, B, s0, s1, -Wd + 0.1, -Wd + 3.0, 0, h2, (c.adobe ? cAdobe : cBlock).clone().multiplyScalar(0.88));
            vano(B, -Wd + 3.0, 1, (s0 + s1) / 2 - 0.4, (s0 + s1) / 2 + 0.4, 0, 1.8, false, cMadera);
            lamTecho(B, s0 - 0.3, s1 + 0.3, -Wd - 0.3, -Wd + 3.5, h2 + 0.4, h2 - 0.1, cOxido.clone().multiplyScalar(0.9 + 0.15 * hz(k, 144)));
          }
          // el patio de tierra al frente y, a veces, su cerco de varas
          {
            const P = [], Cc = [], R0 = c.R0 || 5 + 2.5 * hz(k, 145);
            for (let i = 0; i <= 8; i++) {
              const f = [], fc = [], rr = R0 * i / 8;
              for (let j = 0; j <= 16; j++) {
                const an = TAU * j / 16, s = Math.cos(an) * rr * 1.3, t = Wd + 1 + R0 * 0.6 + Math.sin(an) * rr;
                const uu = c.u + ca * s - sa * t, vv = c.v + sa * s + ca * t;
                f.push(Eg(uu, vv, 0.06)); fc.push(cPatio.clone().lerp(cPasto, 0.5 * Math.pow(i / 8, 3)).multiplyScalar(0.95 + 0.08 * ruido(uu, vv, 3, 146)));
              }
              P.push(f); Cc.push(fc);
            }
            lamina(suelos, P, Cc);
            c.patio = [c.u - sa * (Wd + 1 + R0 * 0.6), c.v + ca * (Wd + 1 + R0 * 0.6), R0];
            if (!c.sinCerco && hz(k, 147) < 0.45) {
              const n = 22;
              for (let i = 0; i < n; i++) {
                if (i > 2 && i < 5) continue;                           // la entrada
                const an = Math.PI * 1.05 * (i / (n - 1)) - 0.03, rr = R0 + 1.5, s = Math.cos(an) * rr * 1.3, t = Wd + 1 + R0 * 0.6 + Math.sin(an) * rr;
                const uu = c.u + ca * s - sa * t, vv = c.v + sa * s + ca * t, P1 = Eg(uu, vv, -0.1), P2 = Eg(uu, vv, 1.1 + 0.15 * hz(k + i, 148));
                tubo(solido, P1, P2, 0.04 * M, 4, cMadera.clone().multiplyScalar(0.85 + 0.25 * hz(k + i, 149)));
                if (i + 1 < n && !(i + 1 > 2 && i + 1 < 5)) {
                  const an2 = Math.PI * 1.05 * ((i + 1) / (n - 1)) - 0.03, s2 = Math.cos(an2) * rr * 1.3, t2 = Wd + 1 + R0 * 0.6 + Math.sin(an2) * rr;
                  const u2 = c.u + ca * s2 - sa * t2, v2 = c.v + sa * s2 + ca * t2;
                  for (const y of [0.45, 0.9]) tubo(solido, Eg(uu, vv, y), Eg(u2, v2, y), 0.025 * M, 3, cMadera.clone().multiplyScalar(0.8));
                }
              }
            }
          }
          const [px, py] = W2(c.u, c.v);
          PUB.push({ x: px, y: py, la: 2 * L * M, lb: 2 * Wd * M, rumbo: c.ang + r, alto: (H + Wd * 0.45) * M, grupo: 0, adobe: c.adobe, caserio: c.g });
        }
        if (ctx.publicarCasas) ctx.publicarCasas(p.id, PUB);

        // ================= la gente de los patios (personas_patio 1–4): en el patio de la casa fija tiende la ropa (1) y
        // desgrana mazorcas en cuclillas sobre un petate (2); en los patios vecinos rastrilla y barre (3) y tiende otra ropa (4).
        // Los patios en (a, b): a a lo largo del frente de la casa, b ladera abajo desde el centro del patio.
        const PP = [], ROPA = [];
        let PATIO0 = null;
        if (NPP) {
          const cs = (c) => [Math.cos(c.ang), Math.sin(c.ang)];
          const enP = (c, a, b) => { const [ca, sa] = cs(c); return [c.patio[0] + ca * a - sa * b, c.patio[1] + sa * a + ca * b]; };
          const dirP = (c, da, db) => { const [ca, sa] = cs(c); return [ca * da - sa * db, sa * da + ca * db]; };
          const Ep = (c, a, b, lev) => { const [u, v] = enP(c, a, b); return Eg(u, v, lev); };
          // lo chico va sobre UNA base (el suelo bajo su centro): no se tuerce con la ladera
          const base = (c, a, b) => { const [u, v] = enP(c, a, b), [x, y] = W2(u, v); return ctx.suelo(x, y) + (G.vis(u, v) + 0.04) * M; };
          const Eb = (c, a, b, y, y0) => { const [u, v] = enP(c, a, b), [x, yy] = W2(u, v); return [x, y0 + y * M, -yy]; };
          const cPalma = cMadera.clone().lerp(tonos.arena, 0.55).multiplyScalar(1.05);
          const cGrano = cEspiga.clone().lerp(tonos.medio, 0.3).multiplyScalar(1.08);
          const cTusa = cCostal.clone().lerp(cEspiga, 0.35), cOlote = tonos.arena.clone().lerp(tonos.mal, 0.25).multiplyScalar(0.92);
          const cPetate = cPalma.clone().lerp(cTierra, 0.2), cHojaSeca = cTierra.clone().lerp(cEspiga, 0.3).lerp(cMata, 0.2);
          const TELAS = [tonos.muro.clone().multiplyScalar(1.05), C("costa", "secundario").lerp(tonos.muro, 0.25), tonos.mal.clone().lerp(tonos.muro, 0.35),
            tonos.medio.clone().lerp(tonos.muro, 0.25), tonos.bien.clone().lerp(tonos.muro, 0.3), C("secundario", "costa").lerp(tonos.asfalto, 0.25),
            tonos.arena.clone().lerp(tonos.muro, 0.3)];
          // un canasto de palma tejida (16 lados, dos bandas alternadas) con lo que lleva arriba
          const canasto = (c, a, b, r, h, cTop) => {
            const y0 = base(c, a, b), n = 16, P = (an, rr, y) => Eb(c, a + Math.cos(an) * rr, b + Math.sin(an) * rr, y, y0);
            for (let j = 0; j < n; j++) {
              const a0 = TAU * j / n, a1 = TAU * (j + 1) / n, am = (a0 + a1) / 2;
              for (let z = 0; z < 2; z++) {
                const ya = h * z / 2, yb = h * (z + 1) / 2, ra = r * (0.84 + 0.08 * z), rb = r * (0.84 + 0.08 * (z + 1));
                const o = P(am, rb * 2, ya), q = P(am, 0, ya);
                cara(solido, [P(a0, ra, ya), P(a1, ra, ya), P(a1, rb, yb), P(a0, rb, yb)], cPalma.clone().multiplyScalar((j + z) % 2 ? 0.84 : 1.03),
                  [o[0] - q[0], 0, o[2] - q[2]]);
              }
              cara(solido, [P(a0, r, h), P(a1, r, h), P(a1, r * 1.04, h + 0.035), P(a0, r * 1.04, h + 0.035)], cPalma.clone().multiplyScalar(0.78), UP);
              const C0 = P(0, 0, h * 0.86 + 0.04);
              cara(solido, [C0, P(a0, r * 0.98, h * 0.86), P(a1, r * 0.98, h * 0.86), P(a1, r * 0.98, h * 0.86)], cTop.clone().multiplyScalar(0.94 + 0.1 * hz(j, 200)), UP);
            }
          };
          // el tendedero: dos postes, el alambre que cuelga un poco y la ropa colgada (se mece con el viento: ROPA)
          const tendedero = (c, a0, a1, b, aRopa, kk) => {
            const ySag = (a) => { const s = (a - a0) / (a1 - a0); return 1.95 - 0.5 * s * (1 - s); };
            for (const a of [a0, a1]) {
              tubo(solido, Ep(c, a, b, -0.2), Ep(c, a, b, 2.08), 0.055 * M, 8, cMadera.clone().multiplyScalar(0.9 + 0.2 * hz(kk * 7 + Math.round(a * 10), 201)));
              tubo(solido, Ep(c, a - 0.12, b, 2.0), Ep(c, a + 0.12, b, 2.0), 0.03 * M, 4, cMadera.clone().multiplyScalar(0.85));
            }
            const nS = 14;
            for (let i = 0; i < nS; i++) {
              const aa = a0 + (a1 - a0) * i / nS, ab = a0 + (a1 - a0) * (i + 1) / nS;
              tubo(solido, Ep(c, aa, b, ySag(aa)), Ep(c, ab, b, ySag(ab)), 0.014 * M, 3, cMetal);
            }
            const [ddu, ddv] = dirP(c, 1, 0), [wx, wy] = dW(ddu, ddv), rotY = Math.atan2(wy, wx);
            let a = a0 + 0.3, q = 0;
            while (a < aRopa) {
              const kq = kk * 31 + q, tipo = Math.floor(hz(kq, 202) * 4), w = [0.62, 0.5, 1.15, 0.3][tipo] * (0.85 + 0.3 * hz(kq, 203));
              if (a + w > aRopa + 0.2) break;
              const h = [0.68, 0.9, 1.0, 0.36][tipo] * (0.85 + 0.25 * hz(kq, 204)), col = TELAS[Math.floor(hz(kq, 205) * TELAS.length)].clone();
              const acc = nueva(), W = w / 2, d = 0.012;
              const rect = (x0, x1, y0, y1, cc) => {
                cara(acc, [[x0, y0, d], [x1, y0, d], [x1, y1, d], [x0, y1, d]], cc, [0, 0, 1]);
                cara(acc, [[x0, y0, -d], [x1, y0, -d], [x1, y1, -d], [x0, y1, -d]], cc.clone().multiplyScalar(0.86), [0, 0, -1]);
              };
              if (tipo === 0) { rect(-W, W, -0.26 * h, 0, col); rect(-W * 0.6, W * 0.6, -h, -0.26 * h, col.clone().multiplyScalar(0.97)); }     // una camisa
              else if (tipo === 1) {                                                                                                         // un pantalón
                rect(-W, W, -0.2 * h, 0, col); rect(-W, -W * 0.08, -h, -0.2 * h, col.clone().multiplyScalar(0.96)); rect(W * 0.08, W, -h, -0.2 * h, col.clone().multiplyScalar(0.96));
              } else if (tipo === 2) { rect(-W, W, -h, 0, col); rect(-W, W, -h, -h + 0.06, col.clone().multiplyScalar(0.8)); }                    // una sábana
              else rect(-W, W, -h, 0, col);                                                                                                   // un trapo
              for (let i = 0; i < acc.pos.length; i++) acc.pos[i] *= M;
              const am = a + W, g = new THREE.Group(), mesh = new THREE.Mesh(malla.geometria(acc), matRopa);
              mesh.frustumCulled = false; mesh.renderOrder = 3; g.add(mesh); scene.add(g);
              const P = Ep(c, am, b, ySag(am) - 0.02); g.position.set(P[0], P[1], P[2]); g.rotation.set(0, rotY, 0);
              ROPA.push({ mesh, f: TAU * hz(kq, 206), w: 1.1 + 0.5 * hz(kq, 207), amp: (tipo === 2 ? 0.1 : 0.16) * (0.8 + 0.4 * hz(kq, 208)) });
              a += w + 0.12 + 0.15 * hz(kq, 209); q++;
            }
          };
          const matRopa = malla.material({}); mats.push(matRopa);
          // quien trabaja en el patio: de pie (o en cuclillas) en (a, b), de frente a (da, db)
          const quieto = (c, a, b, da, db) => { const [u, v] = enP(c, a, b), [du, dv] = dirP(c, da, db); return () => ({ u, v, du, dv, vel: 0 }); };
          const vaiven = (c, aA, aB, b, vel, f0) => {                   // va y viene a lo largo del patio (barre)
            const Lp = aB - aA, per = 2 * Lp / vel;
            return (t) => {
              const q = (((t / per + f0) % 1) + 1) % 1, ida = q < 0.5, a = aA + (ida ? 2 * q : 2 - 2 * q) * Lp, [u, v] = enP(c, a, b), [du, dv] = dirP(c, ida ? 1 : -1, 0.15);
              return { u, v, du, dv, vel };
            };
          };
          const c0 = casas.find((c) => c.principal);
          PATIO0 = c0.patio;
          // (1) tiende la ropa: el alambre al frente, ella en el extremo libre, el canasto de ropa al lado
          tendedero(c0, -6.6, -0.6, 1.6, -2.7, 1);
          canasto(c0, -1.15, 0.45, 0.27, 0.28, TELAS[2]);
          PP.push({ g: 1, pos: quieto(c0, -1.9, 0.95, 0, 1), pose: "cosechar" });
          // (2) desgrana: en cuclillas sobre un petate, el canasto de grano al frente, mazorcas a un lado, olotes al otro
          if (NPP >= 2) {
            const pa = 3.4, pb = -1.3;
            for (let i = 0; i < 9; i++) {                              // el petate: tiras de palma alternadas
              const a0 = pa - 0.9 + 1.8 * i / 9, a1 = pa - 0.9 + 1.8 * (i + 1) / 9;
              cara(suelos, [Ep(c0, a0, pb - 0.55, 0.09), Ep(c0, a1, pb - 0.55, 0.09), Ep(c0, a1, pb + 0.95, 0.09), Ep(c0, a0, pb + 0.95, 0.09)], cPetate.clone().multiplyScalar(i % 2 ? 0.86 : 1.0), UP);
            }
            canasto(c0, pa, pb + 0.55, 0.28, 0.3, cGrano);
            const y0 = base(c0, pa + 0.75, pb + 0.5);
            for (let i = 0; i < 16; i++) {                             // el montón de mazorcas (algunas con su tusa)
              const capa = i < 8 ? 0 : i < 13 ? 1 : 2, an = TAU * hz(i, 210), rr = (0.3 - 0.09 * capa) * Math.sqrt(hz(i, 211));
              const P = Eb(c0, pa + 0.75 + Math.cos(an) * rr, pb + 0.5 + Math.sin(an) * rr, 0.08 + 0.075 * capa, y0);
              gema(solido, P, 0.12 * M, 0.05 * M, 0.05 * M, TAU * hz(i, 212), (hz(i, 213) < 0.3 ? cTusa : cGrano).clone().multiplyScalar(0.88 + 0.2 * hz(i, 214)));
            }
            const y1 = base(c0, pa - 0.75, pb + 0.45);
            for (let i = 0; i < 12; i++) {                             // los olotes ya desgranados
              const an = TAU * hz(i, 215), rr = 0.22 * Math.sqrt(hz(i, 216));
              gema(solido, Eb(c0, pa - 0.75 + Math.cos(an) * rr, pb + 0.45 + Math.sin(an) * rr, 0.06 + 0.05 * (i % 3 === 2), y1), 0.1 * M, 0.035 * M, 0.035 * M, TAU * hz(i, 217), cOlote.clone().multiplyScalar(0.9 + 0.2 * hz(i, 218)));
            }
            bola(solido, Eb(c0, pa + 1.1, pb - 0.4, 0.33, base(c0, pa + 1.1, pb - 0.4)), 0.28 * M, 0.36 * M, 0.26 * M, 0.4, cCostal);   // un costal de mazorcas
            PP.push({ g: 0, pos: quieto(c0, pa, pb, 0, 1), pose: { nombre: "cuclillas", alto: 0.36 } });
          }
          // los patios vecinos: los más cercanos con su patio libre (sin parcela encima, lejos del camino y de la vereda)
          const libreP = (c) => c.patio && !c.principal && !enParc(c.patio[0], c.patio[1], 1) && !(dCam(c.patio[0], c.patio[1], c.patio[2] + 6) < c.patio[2] + 4)
            && !(dVer(c.patio[0], c.patio[1], c.patio[2] + 4) < c.patio[2] + 1.5);
          const vecinas = casas.filter(libreP).sort((x, y) => Math.hypot(x.u - c0.u, x.v - c0.v) - Math.hypot(y.u - c0.u, y.v - c0.v));
          // (3) barre el patio con el rastrillo, de un lado al otro; la basura juntada en un montoncito
          if (NPP >= 3) {
            const c = vecinas[0] || c0, b = c === c0 ? 3.4 : 0.6, aA = c === c0 ? 0.8 : -2.8;
            c.gentePatio = true;
            const y0 = base(c, aA - 1.1, b + 0.3);
            for (let i = 0; i < 14; i++) { const an = TAU * hz(i, 220), rr = 0.32 * Math.sqrt(hz(i, 221)); gema(solido, Eb(c, aA - 1.1 + Math.cos(an) * rr, b + 0.3 + Math.sin(an) * rr, 0.03 + 0.04 * (1 - rr / 0.32), y0), 0.12 * M, 0.04 * M, 0.09 * M, TAU * hz(i, 222), cHojaSeca.clone().multiplyScalar(0.85 + 0.3 * hz(i, 223))); }
            PP.push({ g: 1, pos: vaiven(c, aA, aA + 5.6, b, 0.22, hz(3, 224)), pose: "rastrillar" });
          }
          // (4) tiende otra ropa en el patio de al lado
          if (NPP >= 4) {
            const c = vecinas[1] || vecinas[0] || c0;
            if (c !== c0) {
              c.gentePatio = true;
              tendedero(c, -4.4, 0.8, 1.3, -1.1, 2);
              canasto(c, 1.45, 0.4, 0.25, 0.26, TELAS[4]);
              PP.push({ g: 0, pos: quieto(c, 0.35, 0.7, 0, 1), pose: "cosechar" });
            } else PP.push({ g: 0, pos: quieto(c0, 0.6, 2.6, -1, 0.4), pose: "de_pie" });
          }
        }

        // ================= las mallas fijas
        poner(tierra, { desfase: 0 }, 2);
        poner(suelos, { desfase: 3 }, 2);
        poner(cultivo, {}, 3);
        poner(veg, {}, 3);
        poner(muros, {}, 3);
        poner(techos, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(huecos, { desfase: 2 }, 3);
        if (focos.idx.length) { malla.marcarLuz(focos, 0, 1); const mF = malla.material({ desfase: 3, luz: true }); mats.push(mF); malla.poner(focos, mF, 4); if (mF.uniforms && mF.uniforms.uBrillo) mF.uniforms.uBrillo.value = 1.6; }
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length);
          brillos.forEach((b, i) => { pos.set(b, i * 3); fa[i] = hz(i, 150); });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.0 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 30.0); vA = 0.85 + 0.1 * sin(uT * 5.3 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }

        // ================= el rebaño: ovejas (cuerpo y cabeza que baja a pastar) y quien lo cuida, con su perro
        const NO = clamp(p.ovejas | 0, 0, 30), ovejas = [];
        if (NO) {
          const cuerpo = nueva(), cabeza = nueva();
          bola(cuerpo, [0, 0.74, 0], 0.62, 0.36, 0.38, 0, cLana);
          bola(cuerpo, [-0.2, 0.8, 0], 0.46, 0.32, 0.34, 0.4, cLana.clone().multiplyScalar(1.04));
          bola(cuerpo, [0.28, 0.78, 0], 0.36, 0.3, 0.32, 0.9, cLana.clone().multiplyScalar(0.98));
          bola(cuerpo, [-0.62, 0.74, 0], 0.1, 0.1, 0.1, 0, cLana);                    // la cola
          const pata = (x, z) => tubo(cuerpo, [x, 0, z], [x, 0.52, z], 0.045, 4, cCara);
          pata(0.35, 0.15); pata(0.35, -0.15); pata(-0.36, 0.15); pata(-0.36, -0.15);
          // la cabeza desde el pivote del cuello (0.55, 0.8): hocico hacia +x
          gema(cabeza, [0.16, 0.02, 0], 0.18, 0.12, 0.11, 0, cCara);
          gema(cabeza, [0.3, -0.03, 0], 0.09, 0.08, 0.08, 0, cCara.clone().multiplyScalar(0.9));
          gema(cabeza, [0.1, 0.08, 0.13], 0.04, 0.025, 0.09, 0.3, cCara); gema(cabeza, [0.1, 0.08, -0.13], 0.04, 0.025, 0.09, -0.3, cCara);
          bola(cabeza, [0.02, 0.06, 0], 0.11, 0.1, 0.12, 0, cLana);
          for (const acc of [cuerpo, cabeza]) for (let i = 0; i < acc.pos.length; i++) acc.pos[i] *= M;
          const gC = malla.geometria(cuerpo), gH = malla.geometria(cabeza), matO = malla.material({}); mats.push(matO);
          for (let i = 0; i < NO; i++) {
            const grp = new THREE.Group(), mc = new THREE.Mesh(gC, matO), mh = new THREE.Mesh(gH, matO);
            mc.frustumCulled = false; mh.frustumCulled = false; mc.renderOrder = 3; mh.renderOrder = 3;
            mh.position.set(0.55 * M, 0.8 * M, 0); grp.add(mc); grp.add(mh); scene.add(grp);
            const a = TAU * hz(i, 160), d = (2.5 + 2.0 * Math.sqrt(NO)) * Math.sqrt(hz(i, 161));
            ovejas.push({ grp, mh, ou: Math.cos(a) * d, ov: Math.sin(a) * d, f: TAU * hz(i, 162), w: 0.12 + 0.14 * hz(i, 163), rumbo: TAU * hz(i, 164), esc: 0.82 + 0.28 * hz(i, 165), per: 5 + 5 * hz(i, 166) });
          }
        }
        // el centro del rebaño (u, v) en t: quieto hasta rebano_desde_s y luego avanza despacio (espejo de laderaaldea.py →
        // centro_rebano: los lugares «rebano» y «pastor» que publica el resolver siguen esta misma cuenta)
        const desdeR = Math.max(0, +p.rebano_desde_s || 0);
        const centroR = (t) => { const tt = Math.max(0, t - desdeR); return [RB[0] + 14 * Math.sin(tt / 37 + ph), RB[1] + 18 * Math.sin(tt / 51 + 0.5 * ph)]; };
        const RRB = 2.5 + 2.0 * Math.sqrt(Math.max(1, NO));
        const usaP = p.personajes !== false && !!MAQ.GENTE;
        const TIPOS = usaP ? ["campesino", "campesina"] : ["persona", "mujer"];
        const flotaGente = (reparto, n, op) => (MAQ.GENTE ? MAQ.GENTE.flota(ctx, reparto, n, op) : ctx.flota("persona", n, op));
        const conPastor = NO > 0 && p.pastor !== false;
        const tipoPastor = TIPOS[(p.semilla | 0) % 2];
        const flPast = conPastor ? flotaGente(() => tipoPastor, 1, { tamano: K, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id,
          pose: (i, t) => { const a = centroR(t), b = centroR(t + 0.5); return Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.12 ? "caminar" : "de_pie"; } }) : null;

        // ================= los perros: uno con el rebaño, los demás echados o quietos en los patios
        const NPe = clamp(p.perros | 0, 0, 6), PERROS = [];
        if (conPastor) PERROS.push({ rebano: true, f: TAU * hz(1, 170) });
        for (let i = 0; i < NPe && i < casas.length; i++) {
          const c = casas[Math.floor((i * 0.37 + hz(i, 171)) * casas.length) % casas.length];
          if (!c.patio || c.gentePatio) continue;
          const an = TAU * hz(i, 172);
          PERROS.push({ u: c.patio[0] + Math.cos(an) * c.patio[2] * 0.5, v: c.patio[1] + Math.sin(an) * c.patio[2] * 0.5, dir: TAU * hz(i, 173), pose: hz(i, 174) < 0.6 ? "echado" : "quieto" });
        }
        if (PATIO0 && NPe) PERROS.push({ u: PATIO0[0] + 1.9, v: PATIO0[1] - 2.6, dir: Math.PI + 0.5, pose: "echado" });   // echado junto a las gradas
        const perroEn = (q, t) => {
          if (q.rebano) {
            const c = centroR(t), an = q.f + 0.085 * t, R = RRB + 6;
            return { u: c[0] + Math.cos(an) * R, v: c[1] + Math.sin(an) * R, du: -Math.sin(an), dv: Math.cos(an), vel: 0.085 * R, pose: "trotar" };
          }
          return { u: q.u, v: q.v, du: Math.cos(q.dir), dv: Math.sin(q.dir), vel: 0, pose: q.pose };
        };
        const flPerro = PERROS.length && MAQ.OBJETOS.perro ? ctx.flota("perro", PERROS.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla | 0) % 991, pose: (j, t) => perroEn(PERROS[j], t).pose }) : null;

        // ================= las gallinas de los patios: unos pasos en círculo y picotean
        const NGa = clamp(p.gallinas | 0, 0, 30), GAL = [];
        for (let i = 0; i < NGa && casas.length; i++) {
          const c = casas[Math.floor(i / 3) % casas.length];
          if (!c.patio || c.gentePatio) continue;
          const an = TAU * hz(i, 180), d = c.patio[2] * (0.3 + 0.5 * hz(i, 181));
          GAL.push({ cu: c.patio[0] + Math.cos(an) * d, cv: c.patio[1] + Math.sin(an) * d, R: 0.5 + 0.5 * hz(i, 182), f0: TAU * hz(i, 183), per: 4 + 3 * hz(i, 184), sg: i % 2 ? 1 : -1 });
        }
        if (PATIO0) for (let i = 0; i < 3; i++) {                     // el patio con gente: tres gallinas en la parte de abajo, lejos de la gente
          const pa = -1.5 + 3.2 * i + hz(i, 185), pb = 3.6 + 1.2 * hz(i, 186);
          GAL.push({ cu: PATIO0[0] - pb, cv: PATIO0[1] + pa, R: 0.5 + 0.4 * hz(i, 187), f0: TAU * hz(i, 188), per: 4 + 3 * hz(i, 189), sg: i % 2 ? 1 : -1 });
        }
        const galEn = (g, t) => { const n = Math.floor(t / g.per), rr = t - n * g.per, anda = rr < 1.2, w = 0.25 / g.R, ang = g.f0 + g.sg * w * (n * 1.2 + Math.min(rr, 1.2));
          return { u: g.cu + g.R * Math.cos(ang), v: g.cv + g.R * Math.sin(ang), du: -Math.sin(ang) * g.sg, dv: Math.cos(ang) * g.sg, vel: anda ? 0.25 : 0, pose: anda ? "caminar" : "comer" }; };
        const flGal = GAL.length && MAQ.OBJETOS.gallina ? ctx.flota("gallina", GAL.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla | 0) % 991, pose: (j, t) => galEn(GAL[j], t).pose }) : null;

        // ================= la gente que trabaja: cosecha en la milpa, rastrilla las hortalizas, carga costales, sube la vereda
        const NPer = clamp(p.personas | 0, 0, 10), GENTE = [];
        const milpas = PARC.filter((R) => R.cl === 0), hortas = PARC.filter((R) => R.cl === 1);
        // en una parcela en terrazas, quien trabaja va por el labio de un banco (entre el talud y la primera hilera), sobre
        // la altura del banco (z): ni enterrado en el relleno ni flotando
        const labio = (R, u, v) => {
          const h = G.vis(u, v), n = Math.floor(h / DH), L = DH * (n + 0.28);
          return { u: uDe(L, v, R), z: hTz(L) + 0.05 };
        };
        const enParcela = (R, j, pose, vel, fu0) => {
          const fu = fu0 !== undefined ? fu0 : 0.25 + 0.5 * hz(j, 190), u = R.u0 + Math.round((R.u1 - R.u0) * fu) + 0.4, f0 = hz(j, 191);
          // en terrazas, por un banco (sus puntas): la del medio de la parcela, o la de la fracción fu
          const Bn = R.tz ? R.B[clamp(Math.floor(R.B.length * fu), 0, R.B.length - 1)] : null;
          const va = Bn ? Bn.vA + 1.2 : R.v0 + 2, Lv = Bn ? Math.max(2, Bn.vB - Bn.vA - 2.4) : R.v1 - R.v0 - 4;
          return (t) => {
            let v, dv = 1;
            if (vel > 0) { const per = 2 * Lv / vel, q = (((t / per + f0) % 1) + 1) % 1; v = va + (q < 0.5 ? 2 * q : 2 - 2 * q) * Lv; dv = q < 0.5 ? 1 : -1; }
            else v = va + Lv * (0.2 + 0.6 * f0) + 0.6 * Math.sin(t / 7 + 6 * f0);
            if (Bn) { const L = DH * (Bn.n + 0.28), uu = uDe(L, v, R); return { u: uu, v, du: vel > 0 ? 0 : -0.3, dv, vel, pose, z: hTz(L) + 0.05 }; }
            return { u, v, du: vel > 0 ? 0 : -0.3, dv, vel, pose, ...(R.tz ? labio(R, u, v) : {}) };
          };
        };
        const tramoVereda = (j) => {                                    // sube y baja un tramo de la vereda entre casas
          const i0 = Math.floor(VERs.length * (0.32 + 0.2 * hz(j, 192))), n = 30, vel = 1.1;
          const S = [0]; for (let i = 1; i <= n; i++) S.push(S[i - 1] + Math.hypot(VERs[i0 + i][0] - VERs[i0 + i - 1][0], VERs[i0 + i][1] - VERs[i0 + i - 1][1]));
          const Lt = S[n], per = 2 * Lt / vel, f0 = hz(j, 193);
          return (t) => {
            const q = (((t / per + f0) % 1) + 1) % 1, ida = q < 0.5, s = (ida ? 2 * q : 2 - 2 * q) * Lt;
            let i = 1; while (i < n && S[i] < s) i++;
            const A = VERs[i0 + i - 1], B = VERs[i0 + i], w = (s - S[i - 1]) / Math.max(1e-6, S[i] - S[i - 1]), du = (B[0] - A[0]) * (ida ? 1 : -1), dv = (B[1] - A[1]) * (ida ? 1 : -1), L = Math.hypot(du, dv) || 1;
            return { u: A[0] + (B[0] - A[0]) * w - dv / L * 0.35, v: A[1] + (B[1] - A[1]) * w + du / L * 0.35, du: du / L, dv: dv / L, vel, pose: "caminar" };
          };
        };
        for (let j = 0; j < NPer; j++) {
          const rol = j % 6, tipo = TIPOS[(j + (p.semilla | 0)) % 2];
          let pos;
          if (rol === 0) pos = enParcela(P0R, j, "cosechar", 0);
          else if (rol === 1) pos = enParcela(hortas[0] || milpas[1] || P0R, j, hortas[0] ? "rastrillar" : "cosechar", hortas[0] ? 0.22 : 0);
          else if (rol === 2) pos = () => ({ u: CARGA[0] - 0.9, v: CARGA[1] + 1.4, du: 1, dv: 0.1, vel: 0, pose: "cargar" });
          else if (rol === 3) pos = tramoVereda(j);
          else if (rol === 4) pos = enParcela(milpas[1 + (j >> 3)] || P0R, j, "cosechar", 0);
          else pos = enParcela(hortas[1 + (j >> 3)] || hortas[0] || milpas[2] || P0R, j, (hortas[1] || hortas[0]) ? "rastrillar" : "cosechar", (hortas[1] || hortas[0]) ? 0.2 : 0);
          GENTE.push({ tipo, pos });
        }
        // personas_parcela (0–4): gente que se distingue a ≤ 60 m de «parcela» y de «patio»: cosecha y rastrilla en la
        // parcela fija; la 3.ª y la 4.ª, en la parcela más cercana al patio (si hay una a ≤ 60 m; si no, también en la fija)
        const NPa = clamp((p.personas_parcela | 0) || 0, 0, 4);
        if (NPa) {
          const PU = [PCASA[0] - PDP, PCASA[1]], cen = (R) => [(R.u0 + R.u1) / 2, (R.v0 + R.v1) / 2];
          const cerca = PARC.filter((R) => R !== P0R).map((R) => [R, Math.hypot(cen(R)[0] - PU[0], cen(R)[1] - PU[1])]).filter((x) => x[1] <= 60).sort((a, b) => a[1] - b[1]);
          const RP = cerca.length ? cerca[0][0] : P0R;
          const plan = [[P0R, "cosechar", 0, 0.35], [P0R, "rastrillar", 0.24, 0.62], [RP, RP.cl === 1 ? "rastrillar" : "cosechar", RP.cl === 1 ? 0.22 : 0, 0.4],
            [RP, "rastrillar", 0.2, RP === P0R ? 0.82 : 0.7]];
          for (let j = 0; j < NPa; j++) {
            const [R, pose, vel, fu] = plan[j];
            GENTE.push({ tipo: TIPOS[(j + 1 + (p.semilla | 0)) % 2], pos: enParcela(R, 40 + j, pose, vel, fu) });
          }
        }
        const flG = GENTE.length ? flotaGente((j) => GENTE[j].tipo, GENTE.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla * 29 + np * 3) % 991,
          pose: (j, t) => GENTE[j].pos(t).pose }) : null;
        // la gente de los patios (personas_patio): su propia flota, con los mismos personajes
        const flPP = PP.length ? flotaGente((j) => TIPOS[PP[j].g], PP.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla * 41 + np * 11 + 5) % 991,
          pose: (j) => PP[j].pose }) : null;

        MAQ.LADERAALDEA.piezas[p.id] = { G, W2, ux, uy, M, tamano: K, casas, parcelas: PARC, centroRebano: centroR, patio: PATIO0, terrazas: TZ, DH, hTz, bajada: BJ, orilla: ORI };
        return { id: p.id, M, ux, uy, W2, dW, G, mats, uPx, uT, ovejas, centroR, flPast, PERROS, perroEn, flPerro, GAL, galEn, flGal, GENTE, flG, PP, flPP, ROPA };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !m.uniforms.uLuz) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const G = s.G, ponerEn = (fl, j, o) => { const [x, y] = s.W2(o.u, o.v), [dx, dy] = s.dW(o.du, o.dv), n = Math.hypot(dx, dy) || 1;
          fl.poner(j, x, y, dx / n, dy / n, 1, 0, o.vel * s.M / ctx.metros(1), o.z !== undefined ? { z: ctx.suelo(x, y) + o.z * s.M } : null); };
        // las ovejas pastan: se mueven poco alrededor de su lugar, bajan la cabeza, y el rebaño avanza despacio
        if (s.ovejas.length) {
          const c = s.centroR(t);
          s.ovejas.forEach((o) => {
            const u = c[0] + o.ou + 1.2 * Math.sin(t * o.w + o.f), v = c[1] + o.ov + 1.0 * Math.sin(t * o.w * 0.8 + o.f * 1.7);
            const [x, y] = s.W2(u, v), z = ctx.suelo(x, y) + G.vis(u, v) * s.M;
            const ang = o.rumbo + 0.5 * Math.sin(t * o.w * 0.6 + o.f) + Math.atan2(s.uy, s.ux);
            o.grp.position.set(x, z, -y); o.grp.rotation.set(0, ang, 0); o.grp.scale.setScalar(o.esc);
            const q = (((t / o.per + o.f / TAU) % 1) + 1) % 1, baja = q < 0.7 ? lisoF(0, 0.12, q) : 1 - lisoF(0.7, 0.85, q);
            o.mh.rotation.set(0, 0, 0.25 - 1.05 * baja + 0.06 * Math.sin(t * 7 + o.f) * baja);
          });
        }
        if (s.flPast) {
          const c = s.centroR(t), c2 = s.centroR(t + 0.5), du = c2[0] - c[0], dv = c2[1] - c[1], L = Math.hypot(du, dv);
          const RR = 2.5 + 2.0 * Math.sqrt(Math.max(1, s.ovejas.length));
          const o = { u: c[0] - RR - 3, v: c[1] - 2, du: L > 0.03 ? du / L : 0.6, dv: L > 0.03 ? dv / L : 0.8, vel: L * 2 };
          ponerEn(s.flPast, 0, o); s.flPast.listo();
        }
        if (s.flPerro) { s.PERROS.forEach((q, j) => ponerEn(s.flPerro, j, s.perroEn(q, t))); s.flPerro.listo(); }
        if (s.flGal) { s.GAL.forEach((g, j) => ponerEn(s.flGal, j, s.galEn(g, t))); s.flGal.listo(); }
        if (s.flG) { s.GENTE.forEach((g, j) => ponerEn(s.flG, j, g.pos(t))); s.flG.listo(); }
        if (s.flPP) { s.PP.forEach((q, j) => ponerEn(s.flPP, j, q.pos(t))); s.flPP.listo(); }
        // la ropa tendida se mece con el viento (alrededor del alambre)
        for (const r of s.ROPA) r.mesh.rotation.x = 0.05 + r.amp * (0.7 * Math.sin(t * r.w + r.f) + 0.3 * Math.sin(t * r.w * 2.3 + 2 * r.f));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
