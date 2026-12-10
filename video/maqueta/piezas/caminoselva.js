// Pieza «caminoselva» (ficha: caminoselva.json; reglas: scripts/maqueta_tipos/caminoselva.py): un camino de terracería
// GENÉRICO (enlodado, sin asfalto, sin rótulos) que cruza la selva baja y plana, y lo que pasa a sus lados: la pérdida de
// bosque nace pegada al camino. Anclada en `lugar` (el centro del camino) y orientada por `rumbo` (u: a lo largo del
// camino; v: a su izquierda). METROS locales × `tamano`. Sin nombres, sin cifras, sin texto, sin marcas.
// - EL TERRENO: la selva baja (árboles de copa ancha de 9–15 m, emergentes, palmas y arbustos) sobre un suelo plano, con
//   faldón; el eje va de u = −largo/2 a +largo/2 con una curva suave (el mismo trazo de caminoselva.py).
// - LOS LOTES (la disposición de caminoselva.py, con el mismo azar `hsh`): a cada lado del camino, lotes de 55–85 m de
//   frente pegados al corredor; los que se desmontan (según `densidad`) tienen frente y fondo.
// - FASES (ctx.fase(id, …), 0–1; la fase manda; sin evento, su parámetro f_*; con un evento `fase` de ese nombre, 0 antes
//   de él):
//   «abrir»: el corredor se abre por tramos a lo largo de u (los árboles se hunden) y aparece el lecho de tierra con sus
//     roderas, cunetas y charcos; al final pasa un camión genérico, sin rótulo.
//   «potreros»: en cada lote, primero las estacas y las figuras que miden (una en cuclillas junto a la estaca, otra tiende
//     la cuerda a lo largo del frente, dos conversan y señalan); luego cae el frente del lote, después su fondo (la pérdida
//     crece desde el camino hacia adentro): queda el pasto con tocones y troncos caídos; suben los cercos de alambre y los
//     ranchos de tabla con techo de palma.
//   «ganado»: entran las reses a los potreros, pastando; las figuras se van (el potrero sin gente a la vista).
//   «quema»: en el límite del monte, detrás de dos potreros, la franja de selva arde: el fuego avanza a lo largo del borde,
//     las copas caen, queda la tierra negra con troncos quemados y humo que sube.
// - CON VIDA (puro de t): reses que pastan, figuras que miden, el camión que va y viene, humo y fuego; de día, zopilotes que
//   planean sobre la quema; de noche, puerta y ventana de los ranchos encendidas, brasas en la quema, faros del camión y
//   luciérnagas en la orilla del monte.
// PUBLICA MAQ.CAMINOSELVA = {lotes, hsh, ranchos, DC, AMP, FQ, piezas: {id: {W2, E, M, estado()}}}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  const lisa = (a, b, x) => s3((x - a) / (b - a));
  const DC = 12, AMP = 6, FQ = 18, NSEG = 12, NQ = 5;
  const hsh = (a, b, sem) => Math.abs(Math.sin((a + 1) * 127.1 + b * 311.7 + sem * 0.7183) * 43758.5453) % 1;
  // los lotes (lo mismo que caminoselva.py: lotes)
  const lotes = (L, W, dens, sem) => {
    const uA = -L / 2, uB = L / 2, out = [];
    for (const s of [1, -1]) {
      let u = uA + 18, j = 0;
      while (u < uB - 40) {
        const w = 55 + 30 * hsh(j, s + 1, sem), u1 = Math.min(u + w, uB - 12);
        const dep = Math.max(30, Math.min(W - 25, (W - 30) * (0.45 + 0.4 * dens) * (0.7 + 0.3 * hsh(j, s + 7, sem))));
        const limp = hsh(j, s + 3, sem) < 0.3 + 0.65 * dens;
        out.push({ s, u0: u, u1, dep, limp, quema: false, j });
        u = u1 + 3 + 9 * hsh(j, s + 5, sem); j++;
      }
    }
    for (const [s, uq, q] of [[1, 0, false], [1, 0.3 * L, true], [-1, -0.25 * L, true]]) {
      const lo = out.find((o) => o.s === s && o.u0 <= uq && uq <= o.u1);
      if (lo) { lo.limp = true; if (q) { lo.quema = true; lo.dep = Math.min(lo.dep, W - DC - FQ - 6); } }
    }
    return out;
  };
  const ranchosDe = (lts, n) => lts.filter((o) => o.limp).sort((a, b) => Math.abs((a.u0 + a.u1) / 2) - Math.abs((b.u0 + b.u1) / 2)).slice(0, n);
  MAQ.CAMINOSELVA = { lotes, hsh, ranchos: ranchosDe, DC, AMP, FQ, piezas: {} };

  MAQ.PIEZAS.caminoselva = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cTierra = tonos.calle.clone().lerp(tonos.arena, 0.45).lerp(lin(COL.tierra_media), 0.35);
      const cLodo = cTierra.clone().lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(0.6);
      const cCharco = tonos.agua.clone().lerp(cLodo, 0.35).multiplyScalar(oscuro ? 1.2 : 0.95);
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone();
      const cPastoSeco = tonos.campo.clone().lerp(tonos.arena, 0.4);
      const cSueloSelva = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(oscuro ? 0.9 : 0.5);
      const cCorte = lin(COL.tierra_media).lerp(tonos.asfalto, 0.45).multiplyScalar(0.8);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cSelva = [0, 1, 2, 3].map((j) => tonos.verde.clone().lerp(tonos.bien, 0.08 + 0.08 * j).lerp(tonos.campo2, 0.12 * (j % 3))
        .multiplyScalar((oscuro ? 1.2 : dia ? 0.6 : 0.76) * (0.88 + 0.1 * j)));
      const cPalma = tonos.bien.clone().lerp(tonos.campo, 0.4).multiplyScalar(oscuro ? 0.9 : 0.72);
      const cMata = tonos.campo2.clone().lerp(tonos.verde, 0.5).multiplyScalar(oscuro ? 1.15 : 0.8);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.8 : 0.95);
      const cMaderaO = cMadera.clone().multiplyScalar(0.66);
      const cPaja = tonos.arena.clone().lerp(lin(COL.tierra_alta), 0.35).multiplyScalar(oscuro ? 0.85 : 0.9);
      const cAlambre = tonos.linea.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.3 : 0.6);
      const cHueco = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.6 : 0.3);
      const cLuz = lin(COL.luces);
      const cNegro = tonos.asfalto.clone().lerp(lin(COL.tierra_media), 0.15).multiplyScalar(oscuro ? 0.45 : 0.28);
      const cCeniza = tonos.muro.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 0.8 : 0.6);
      const cQuemado = tonos.linea.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.4);
      const cHumo = tonos.muro.clone().lerp(lin(COL.costa), 0.45);
      const cFuego = tonos.mal.clone().lerp(cLuz, 0.45);
      const cAve = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.7 : 0.3);
      const cVacas = [tonos.arena.clone().lerp(tonos.muro, 0.3), lin(COL.tierra_media).multiplyScalar(0.7),
        tonos.muro.clone().multiplyScalar(0.95), tonos.asfalto.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(0.7)];
      const cPezuna = tonos.asfalto.clone().multiplyScalar(0.4), cCuerno = tonos.arena.clone().multiplyScalar(0.9);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;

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
      const bx = (acc, X, x0, x1, y0, y1, z0, z1, col, fondo) => {
        const C = X((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
          [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
          [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
        F.forEach((q, k) => {
          if (k === 5 && !fondo) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, col, m);
        });
      };
      const tubo = (acc, A, B, r, seg, col, tapa) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
          if (tapa) cara(acc, [S(B, va), S(B, vb), B, B], tapa, a);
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
      const XL = (x, y, z) => [x, y, z];

      // ---- la res genérica (metros; x adelante): cuerpo, patas, cabeza alta o baja (pastando), cuernos y cola
      const vacaG = (col, baja) => {
        const a = malla.nueva(), cO = col.clone().multiplyScalar(0.85);
        bx(a, XL, -0.95, 0.85, 0.72, 1.38, -0.33, 0.33, col);
        gema(a, [0, 0.95, 0], 0.95, 0.36, 0.37, 0, col.clone().multiplyScalar(0.95));
        for (const [x, z] of [[0.62, 0.2], [0.62, -0.2], [-0.7, 0.2], [-0.7, -0.2]]) {
          bx(a, XL, x - 0.07, x + 0.07, 0.08, 0.78, z - 0.07, z + 0.07, cO); bx(a, XL, x - 0.075, x + 0.075, 0, 0.1, z - 0.075, z + 0.075, cPezuna); }
        if (baja) { bx(a, XL, 0.75, 1.05, 0.5, 1.25, -0.17, 0.17, col); bx(a, XL, 1.0, 1.4, 0.12, 0.55, -0.16, 0.16, col); bx(a, XL, 1.32, 1.5, 0.04, 0.26, -0.12, 0.12, col.clone().lerp(cCuerno, 0.4)); }
        else { bx(a, XL, 0.82, 1.35, 1.05, 1.45, -0.17, 0.17, col); bx(a, XL, 1.3, 1.5, 1.0, 1.24, -0.13, 0.13, col.clone().lerp(cCuerno, 0.4)); }
        const hy = baja ? 0.5 : 1.42, hx = baja ? 1.15 : 1.0;
        tubo(a, [hx, hy, 0.12], [hx - 0.05, hy + 0.1, 0.32], 0.035, 5, cCuerno); tubo(a, [hx, hy, -0.12], [hx - 0.05, hy + 0.1, -0.32], 0.035, 5, cCuerno);
        tubo(a, [-0.95, 1.3, 0], [-1.04, 0.55, 0], 0.04, 4, cO);
        return malla.geometria(a);
      };
      const ave = () => {
        const acc = malla.nueva();
        gema(acc, [0, 0, 0], 0.45, 0.14, 0.14, 0, cAve);
        for (const z of [-1, 1]) cara(acc, [[0.18, 0, 0], [-0.22, 0, 0], [-0.35, 0.22, z * 1.0], [0.05, 0.22, z * 1.0]], cAve, [0, 1, 0]);
        for (const z of [-1, 1]) cara(acc, [[0.05, 0.22, z * 1.0], [-0.35, 0.22, z * 1.0], [-0.42, 0.34, z * 1.75], [-0.12, 0.34, z * 1.8]], cAve, [0, 1, 0]);
        return malla.geometria(acc);
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, base0 + h * M, -y]; };
        const DIR = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const L = clamp(p.largo_m, 240, 900), Wd = clamp(p.ancho_selva_m, 80, 300), uA = -L / 2, uB = L / 2;
        const vc = (u) => AMP * Math.sin(1.5 * Math.PI * (u - uA) / L), vcp = (u) => AMP * 1.5 * Math.PI / L * Math.cos(1.5 * Math.PI * (u - uA) / L);
        const LT = lotes(L, Wd, clamp(p.densidad, 0, 1), p.semilla);
        const RAN = ranchosDe(LT, clamp(p.ranchos | 0, 0, 4));
        const pv = (u, s, d) => vc(u) + s * d;                       // el punto a d m del eje, del lado s
        const hS = (u, v) => 0.06 + 0.14 * ruido(u, v, 14, 3);       // el suelo de la selva (plano, con grano)

        // ================= los grupos: lo que se hunde (bosque) o sube (claro, camino, cercos, ranchos, quema)
        const GR = {};
        const gr = (n) => GR[n] || (GR[n] = { S: malla.nueva(), L: malla.nueva() });
        const mats = [];
        // el orden de cada lote al desmontarse (0–0.45) y su mitad de fondo después
        const ordenL = LT.map((lo, i) => 0.03 + 0.4 * hsh(lo.j, lo.s + 11, p.semilla));
        const loteEn = (u, s, ad) => LT.findIndex((lo) => lo.s === s && u >= lo.u0 && u <= lo.u1 && ad <= DC + lo.dep + (lo.quema ? FQ : 0));

        // ================= el suelo de la selva (todo), con faldones
        const PASO = 5, NU = Math.round(L / PASO), NV = Math.round(2 * Wd / PASO);
        {
          const acc = malla.nueva(), P = [], C = [];
          for (let j = 0; j <= NV; j++) {
            const v = -Wd + j * PASO, fila = [], filc = [];
            for (let i = 0; i <= NU; i++) { const u = uA + i * PASO; fila.push(E(u, v, hS(u, v))); filc.push(cSueloSelva.clone().lerp(cMata, 0.3 * ruido(u, v, 20, 5)).multiplyScalar(0.9 + 0.15 * ruido(u, v, 4, 6))); }
            P.push(fila); C.push(filc);
          }
          lamina(acc, P, C);
          for (const [i0, j0, di, dj, n] of [[0, 0, 1, 0, NU], [0, NV, 1, 0, NU], [0, 0, 0, 1, NV], [NU, 0, 0, 1, NV]]) {
            for (let k = 0; k < n; k++) {
              const a = [uA + (i0 + di * k) * PASO, -Wd + (j0 + dj * k) * PASO], b = [uA + (i0 + di * (k + 1)) * PASO, -Wd + (j0 + dj * (k + 1)) * PASO];
              cara(acc, [E(a[0], a[1], -0.6), E(b[0], b[1], -0.6), E(b[0], b[1], hS(b[0], b[1])), E(a[0], a[1], hS(a[0], a[1]))], cCorte, null);
            }
          }
          const mat = malla.material({ textura: 0.6 }); mats.push(mat); malla.poner(acc, mat, 2);
        }

        // ================= la vegetación: árboles de selva baja, emergentes, palmas, arbustos (cada uno en su grupo)
        const arbol = (acc, u, v, alto, ancho, k) => {
          const P = E(u, v, 0), T = [P[0], P[1] + alto * 0.62 * M, P[2]];
          tubo(acc, [P[0], P[1] - 0.3 * M, P[2]], T, (0.16 + 0.018 * alto) * M, 5, cTronco, null);
          const nG = alto > 17 ? 4 : 3;
          for (let j = 0; j < nG; j++) {
            const an = TAU * (j / nG + hz(k, 111)), rr = j ? ancho * 0.36 : 0;
            gema(acc, [T[0] + Math.cos(an) * rr * M, T[1] + (j ? alto * 0.1 : alto * 0.22) * M, T[2] + Math.sin(an) * rr * M],
              ancho * 0.52 * M, alto * 0.17 * M, ancho * 0.48 * M, an, cSelva[(k + j) % cSelva.length].clone().multiplyScalar(0.84 + 0.28 * hz(k, 112 + j)));
          }
        };
        const palma = (acc, u, v, alto, k) => {
          const P = E(u, v, 0), inc = 0.25 * (hz(k, 120) - 0.5), T = [P[0] + inc * alto * M, P[1] + alto * M, P[2]];
          tubo(acc, [P[0], P[1] - 0.2 * M, P[2]], T, 0.17 * M, 5, cTronco.clone().lerp(cPalma, 0.2), null);
          for (let j = 0; j < 7; j++) { const an = TAU * j / 7 + hz(k, 121), Lh = 2.6 + 0.8 * hz(k, 122 + j);
            gema(acc, [T[0] + Math.cos(an) * Lh * 0.75 * M, T[1] - 0.35 * M, T[2] + Math.sin(an) * Lh * 0.75 * M], Lh * M, 0.12 * M, 0.45 * M, -an,
              cPalma.clone().multiplyScalar(0.85 + 0.25 * hz(k, 130 + j))); }
        };
        const mata = (acc, u, v, h, s, k, col) => {
          const P = E(u, v, h);
          for (let j = 0; j < 2; j++) {
            const a = TAU * hz(k, 50 + j), rr = s * 0.5;
            gema(acc, [P[0] + Math.cos(a) * rr * M, P[1] + s * (0.45 + 0.2 * hz(k, 53 + j)) * M, P[2] + Math.sin(a) * rr * M],
              s * 0.75 * M, s * 0.6 * M, s * 0.7 * M, a, col.clone().multiplyScalar(0.85 + 0.3 * hz(k, 56 + j)));
          }
        };
        const SP = 10.5;
        for (let iu = 0, k = 0; uA + 3 + iu * SP < uB - 2; iu++) for (let iv = 0; -Wd + 3 + iv * SP < Wd - 2; iv++, k++) {
          const u = uA + 3 + (iu + 0.8 * (hz(k, 70) - 0.5)) * SP, v = -Wd + 3 + (iv + 0.8 * (hz(k, 71) - 0.5)) * SP;
          if (u < uA + 2 || u > uB - 2 || Math.abs(v) > Wd - 2) continue;
          const d = v - vc(u), s = d >= 0 ? 1 : -1, ad = Math.abs(d);
          let g;
          if (ad < DC) g = "corr" + clamp(Math.floor((u - uA) / L * NSEG), 0, NSEG - 1);
          else {
            const li = loteEn(u, s, ad), lo = LT[li];
            if (li >= 0 && lo.limp && ad <= DC + lo.dep) g = (ad < DC + lo.dep / 2 ? "bf" : "bb") + li;
            else if (li >= 0 && lo.quema) g = "qb" + li + "_" + clamp(Math.floor((u - lo.u0) / (lo.u1 - lo.u0) * NQ), 0, NQ - 1);
            else g = "selva";
          }
          const acc = gr(g).S, t = hz(k, 72);
          if (t < 0.08) arbol(acc, u, v, 18 + 6 * hz(k, 73), 11 + 4 * hz(k, 74), k);
          else if (t < 0.22) palma(acc, u, v, 7 + 5 * hz(k, 73), k);
          else if (t < 0.3) mata(acc, u, v, 0, 1.8 + 1.4 * hz(k, 73), k, cMata);
          else arbol(acc, u, v, 9 + 6 * hz(k, 73), 8 + 4 * hz(k, 74), k);
          if (hz(k, 75) < 0.35) mata(acc, u + 4 * (hz(k, 76) - 0.5), v + 4 * (hz(k, 77) - 0.5), 0, 0.9 + 0.8 * hz(k, 78), k + 7000, cMata);
        }

        // ================= el camino: por tramos (corr<i> sube con «abrir»): lecho de lodo con roderas, cunetas, charcos
        const enU = (u, d) => { const th = Math.atan(vcp(u)); return [u - d * Math.sin(th), vc(u) + d * Math.cos(th)]; };
        const D = [-DC, -9, -6.5, -5, -4.4, -3.6, -2.4, -1.6, -0.6, 0.6, 1.6, 2.4, 3.6, 4.4, 5, 6.5, 9, DC];
        for (let i = 0; i < NSEG; i++) {
          const acc = gr("camino" + i).S, u0 = uA + L * i / NSEG, u1 = uA + L * (i + 1) / NSEG, P = [], C = [];
          for (let u = u0; u <= u1 + 0.01; u += 2) {
            const fila = [], filc = [];
            for (const d of D) {
              const [uu, vv] = enU(u, d), ad = Math.abs(d), ru = ruido(uu, vv, 3, 33), rl = ruido(uu, vv, 9, 34);
              let h = 0.3, c;
              if (ad > 5) { h = 0.24 + 0.06 * ru; c = cTierra.clone().lerp(cPastoSeco, liso(5, DC, ad) * 0.8).lerp(cMata, 0.2 * rl); }
              else if (ad > 4.3) { h = 0.12; c = cLodo.clone().multiplyScalar(0.75 + 0.1 * ru); }          // la cuneta
              else if (ad > 3.5) { h = 0.3; c = cTierra.clone().lerp(cLodo, 0.4); }
              else if (ad > 1.5 && ad < 2.5) { h = 0.33; c = cLodo.clone().lerp(cTierra, 0.2 * ru); }      // las roderas
              else { h = 0.36 + 0.02 * ru; c = cTierra.clone().lerp(cLodo, 0.35 * rl).multiplyScalar(0.92 + 0.1 * ru); }
              fila.push(E(uu, vv, h)); filc.push(c);
            }
            P.push(fila); C.push(filc);
          }
          lamina(acc, P, C);
          // los charcos del lecho
          for (let k = 0; k < 6; k++) {
            const u = u0 + (u1 - u0) * hz(i * 31 + k, 90), d = (hz(i * 31 + k, 91) - 0.5) * 5.4, [uu, vv] = enU(u, d);
            const ra = 0.8 + 1.4 * hz(i * 31 + k, 92), rb = ra * (0.45 + 0.3 * hz(i * 31 + k, 93)), Pts = [];
            for (let q = 0; q < 10; q++) { const a = TAU * q / 10; Pts.push(E(uu + Math.cos(a) * ra, vv + Math.sin(a) * rb, 0.38)); }
            const C0 = E(uu, vv, 0.38), q0 = acc.pos.length / 3, l = sombra(0, 1, 0);
            acc.pos.push(...C0); acc.col.push(cCharco.r * l, cCharco.g * l, cCharco.b * l);
            for (const w of Pts) { acc.pos.push(...w); acc.col.push(cCharco.r * l, cCharco.g * l, cCharco.b * l); }
            for (let q = 0; q < 10; q++) acc.idx.push(q0, q0 + 1 + q, q0 + 1 + (q + 1) % 10);
          }
        }
        function liso(a, b, x) { return lisa(a, b, x); }

        // ================= los lotes: el claro (pasto, tocones, troncos), estacas y cercos
        const poste = (acc, u, v, h, alto, col) => { const P = E(u, v, h); tubo(acc, [P[0], P[1] - 0.2 * M, P[2]], [P[0], P[1] + alto * M, P[2]], 0.07 * M, 5, col, col.clone().multiplyScalar(0.8)); };
        const cinta = (acc, A, B, y, col) => {   // un hilo de alambre: una cinta vertical de 4 cm entre A y B (u, v)
          cara(acc, [E(A[0], A[1], y), E(B[0], B[1], y), E(B[0], B[1], y + 0.04), E(A[0], A[1], y + 0.04)], col, [-(B[1] - A[1]), 0, B[0] - A[0]]);
        };
        const cerco = (acc, pts, hueco, k0) => {   // pts [[u, v]]: postes cada ≈ 4 m, tres hilos; hueco [i] = tramo sin cerco (la tranquera)
          for (let i = 0; i + 1 < pts.length; i++) {
            const [a, b] = [pts[i], pts[i + 1]], Lg = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(Lg / 4));
            for (let j = 0; j <= n; j++) {
              const f = j / n, u = a[0] + (b[0] - a[0]) * f, v = a[1] + (b[1] - a[1]) * f;
              if (hueco && hueco[0] === i && f > hueco[1] && f < hueco[2]) continue;
              poste(acc, u + 0.15 * (hz(k0 + i * 97 + j, 1) - 0.5), v, 0.2, 1.35 + 0.2 * hz(k0 + i * 97 + j, 2), cMaderaO.clone().multiplyScalar(0.85 + 0.3 * hz(k0 + i * 97 + j, 3)));
            }
            const tramos = hueco && hueco[0] === i ? [[0, hueco[1]], [hueco[2], 1]] : [[0, 1]];
            for (const [f0, f1] of tramos) {
              const A = [a[0] + (b[0] - a[0]) * f0, a[1] + (b[1] - a[1]) * f0], B = [a[0] + (b[0] - a[0]) * f1, a[1] + (b[1] - a[1]) * f1];
              for (const y of [0.55, 0.95, 1.3]) cinta(acc, A, B, y, cAlambre);
            }
          }
        };
        const borde = (lo, d) => { const pts = []; for (let u = lo.u0 + 1.5; u < lo.u1 - 1.5; u += 8) pts.push([u, pv(u, lo.s, d)]); pts.push([lo.u1 - 1.5, pv(lo.u1 - 1.5, lo.s, d)]); return pts; };
        const claro = (acc, lo, d0, d1, k0) => {   // el pasto del claro entre d0 y d1, con tocones, troncos caídos y un árbol suelto
          const P = [], C = [], nU = Math.max(2, Math.round((lo.u1 - lo.u0) / 4)), nD = Math.max(2, Math.round((d1 - d0) / 4));
          for (let j = 0; j <= nD; j++) {
            const d = d0 + (d1 - d0) * j / nD, fila = [], filc = [];
            for (let i = 0; i <= nU; i++) {
              const u = lo.u0 + (lo.u1 - lo.u0) * i / nU, v = pv(u, lo.s, d), n1 = ruido(u, v, 18, 40), n2 = ruido(u, v, 5, 41);
              fila.push(E(u, v, 0.24 + 0.08 * n2));
              filc.push(cPasto2.clone().lerp(cPasto, 0.35 + 0.5 * n1).lerp(cPastoSeco, 0.35 * n2 * n2).lerp(cTierra, 0.15 * (1 - n1)));
            }
            P.push(fila); C.push(filc);
          }
          lamina(acc, P, C);
          const area = (lo.u1 - lo.u0) * (d1 - d0), nT = Math.round(area / 260);
          for (let k = 0; k < nT; k++) {
            const u = lo.u0 + 3 + (lo.u1 - lo.u0 - 6) * hz(k0 + k, 42), d = d0 + 2 + (d1 - d0 - 4) * hz(k0 + k, 43), v = pv(u, lo.s, d), P0 = E(u, v, 0.2);
            if (hz(k0 + k, 44) < 0.6) tubo(acc, P0, [P0[0], P0[1] + (0.4 + 0.4 * hz(k0 + k, 45)) * M, P0[2]], (0.22 + 0.18 * hz(k0 + k, 46)) * M, 6, cTronco.clone().multiplyScalar(0.8), cMadera);
            else { const a = TAU * hz(k0 + k, 47), lg = 4 + 5 * hz(k0 + k, 48), Q = E(u + Math.cos(a) * lg, v + Math.sin(a) * lg, 0.2);
              tubo(acc, [P0[0], P0[1] + 0.3 * M, P0[2]], [Q[0], Q[1] + 0.25 * M, Q[2]], (0.2 + 0.12 * hz(k0 + k, 49)) * M, 6, cTronco.clone().multiplyScalar(0.75), cMadera); }
          }
          if (d1 - d0 > 25 && hz(k0, 50) < 0.7) { const u = (lo.u0 + lo.u1) / 2 + 12 * (hz(k0, 51) - 0.5), d = (d0 + d1) / 2; arbol(acc, u, pv(u, lo.s, d), 11 + 3 * hz(k0, 52), 9, k0 + 3); }
        };
        LT.forEach((lo, li) => {
          // las estacas (sus esquinas: suben antes de que caiga el lote)
          const est = gr("est" + li).S;
          for (const [u, d] of [[lo.u0 + 1.5, DC - 2.5], [lo.u1 - 1.5, DC - 2.5], [lo.u0 + 1.5, DC + lo.dep], [lo.u1 - 1.5, DC + lo.dep]])
            if (lo.limp) poste(est, u, pv(u, lo.s, d), 0.2, 1.1, cMadera.clone().lerp(tonos.arena, 0.4));
          if (!lo.limp) return;
          claro(gr("cf" + li).S, lo, DC - 1, DC + lo.dep / 2, 3000 + li * 53);
          claro(gr("cb" + li).S, lo, DC + lo.dep / 2, DC + lo.dep, 4000 + li * 53);
          // el cerco: frente (con la tranquera), lados y fondo
          const fr = borde(lo, DC - 2.5), fo = borde(lo, DC + lo.dep);
          const ce = gr("cerco" + li).S, ih = Math.floor(fr.length / 2) - 1;
          cerco(ce, fr, [Math.max(0, ih), 0.25, 0.85], 5000 + li * 211);
          cerco(ce, fo, null, 5100 + li * 211);
          for (const u of [lo.u0 + 1.5, lo.u1 - 1.5]) cerco(ce, [[u, pv(u, lo.s, DC - 2.5)], [u, pv(u, lo.s, DC + lo.dep / 2)], [u, pv(u, lo.s, DC + lo.dep)]], null, 5200 + li * 211 + (u > 0 ? 50 : 0));
          // la quema: la franja de tierra negra con troncos quemados detrás del fondo (por tramos, con el fuego)
          if (lo.quema) for (let q = 0; q < NQ; q++) {
            const acc = gr("qs" + li + "_" + q).S, ua = lo.u0 + (lo.u1 - lo.u0) * q / NQ, ub = lo.u0 + (lo.u1 - lo.u0) * (q + 1) / NQ, Pq = [], Cq = [];
            for (let j = 0; j <= 5; j++) {
              const d = DC + lo.dep - 0.5 + (FQ + 2) * j / 5, fila = [], filc = [];
              for (let i = 0; i <= 4; i++) { const u = ua + (ub - ua) * i / 4, v = pv(u, lo.s, d), n = ruido(u, v, 4, 60);
                fila.push(E(u, v, 0.26 + 0.05 * n)); filc.push(cNegro.clone().lerp(cCeniza, 0.5 * n * n + (j === 5 ? 0.3 : 0))); }
              Pq.push(fila); Cq.push(filc);
            }
            lamina(acc, Pq, Cq);
            for (let k = 0; k < 7; k++) {
              const u = ua + 1 + (ub - ua - 2) * hz(li * 100 + q * 10 + k, 61), d = DC + lo.dep + 2 + (FQ - 3) * hz(li * 100 + q * 10 + k, 62), P0 = E(u, pv(u, lo.s, d), 0.2);
              const alto = 2 + 6 * hz(li * 100 + q * 10 + k, 63), inc = 0.6 * (hz(li * 100 + q * 10 + k, 64) - 0.5);
              tubo(acc, P0, [P0[0] + inc * M, P0[1] + alto * M, P0[2]], (0.18 + 0.1 * hz(li * 100 + q * 10 + k, 65)) * M, 5, cQuemado, cQuemado);
            }
          }
        });

        // ================= los ranchos: tabla, techo de palma a dos aguas, alero con horcones, puerta, ventana, leña
        RAN.forEach((lo, ri) => {
          const li = LT.indexOf(lo), g = gr("rancho" + ri), u0 = lo.u0 + 14, d0 = DC + 12, rot = Math.atan(vcp(u0));
          const [cu, cv] = [u0, pv(u0, lo.s, d0)], sgn = lo.s;
          const Lr = 3.2 + 0.4 * hz(ri, 300), Wr = 2.4, Hp = 2.5, Hc = 4.4;
          // ejes del rancho: a lo largo del camino (x) y hacia el camino (z: la puerta mira al camino)
          const X = (x, y, z) => { const c = Math.cos(rot), s = Math.sin(rot), uu = cu + x * c - (-z * sgn) * s, vv = cv + x * s + (-z * sgn) * c; return E(uu, vv, 0.25 + y); };
          const dW = (x, y, z) => { const A = X(0, 0, 0), B = X(x, y, z); return [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; };
          bx(g.S, X, -Lr, Lr, -0.1, 0.35, -Wr, Wr, cTierra.clone().multiplyScalar(0.8));                         // el piso
          bx(g.S, X, -Lr, Lr, 0.35, Hp, -Wr, Wr, cMadera);                                                         // las paredes de tabla
          for (let x = -Lr + 0.3; x < Lr; x += 0.32) for (const z of [Wr + 0.005, -Wr - 0.005]) bx(g.S, X, x, x + 0.04, 0.35, Hp, z - 0.01, z + 0.01, cMaderaO);
          for (const x of [-Lr, Lr]) for (const z of [-Wr, Wr]) bx(g.S, X, x - 0.08, x + 0.08, 0.3, Hp + 0.05, z - 0.08, z + 0.08, cMaderaO);
          for (const x of [-Lr, Lr]) cara(g.S, [X(x, Hp, -Wr), X(x, Hp, Wr), X(x, Hc - 0.2, 0), X(x, Hc - 0.2, 0)], cMadera.clone().multiplyScalar(0.9), dW(x, 0, 0));
          // el techo de palma, con alero al frente (z+: hacia el camino) y su fleco
          const AL = 1.0, ZF = Wr + 1.7;
          for (const z of [1, -1]) {
            const zb = z > 0 ? ZF : -Wr - AL, yb = z > 0 ? Hp - 0.5 : Hp - 0.3;
            cara(g.S, [X(-Lr - AL, yb, zb), X(Lr + AL, yb, zb), X(Lr + AL, Hc, 0), X(-Lr - AL, Hc, 0)], cPaja.clone().multiplyScalar(z > 0 ? 1 : 0.92), dW(0, 1, z));
            cara(g.S, [X(-Lr - AL, yb - 0.25, zb), X(Lr + AL, yb - 0.25, zb), X(Lr + AL, yb, zb), X(-Lr - AL, yb, zb)], cPaja.clone().multiplyScalar(0.7), dW(0, 0, z));
            for (let x = -Lr - AL + 0.4; x < Lr + AL; x += 0.9) cara(g.S, [X(x, yb + 0.02, zb * 0.995), X(x + 0.06, yb + 0.02, zb * 0.995), X(x + 0.06, Hc, 0), X(x, Hc, 0)], cPaja.clone().multiplyScalar(0.8), dW(0, 1, z));
          }
          tubo(g.S, X(-Lr - AL, Hc + 0.05, 0), X(Lr + AL, Hc + 0.05, 0), 0.12 * M, 6, cPaja.clone().multiplyScalar(0.75), null);
          for (const x of [-Lr + 0.2, 0, Lr - 0.2]) tubo(g.S, X(x, 0.3, ZF - 0.2), X(x, Hp - 0.45, ZF - 0.2), 0.09 * M, 6, cMaderaO, null);   // los horcones del alero
          // la puerta y la ventana (de noche, encendidas)
          const lz = noche ? cLuz : cHueco, acL = g.L, q0 = acL.pos.length / 3;
          bx(acL, X, -0.5, 0.5, 0.36, 2.1, Wr + 0.01, Wr + 0.05, lz);
          bx(acL, X, 1.4, 2.3, 1.2, 1.85, Wr + 0.01, Wr + 0.05, lz);
          if (noche) malla.marcarLuz(acL, q0, 1);
          // la leña y un banco bajo el alero
          for (let k = 0; k < 6; k++) tubo(g.S, X(-Lr - 1.2, 0.15 + 0.17 * Math.floor(k / 3), -1 + 0.35 * (k % 3)), X(-Lr - 1.2 + 1.4, 0.15 + 0.17 * Math.floor(k / 3), -1 + 0.35 * (k % 3)), 0.08 * M, 5, cMaderaO, cMadera);
          bx(g.S, X, -2.2, -0.9, 0.45, 0.52, Wr + 0.8, Wr + 1.1, cMadera); for (const x of [-2.1, -1.0]) bx(g.S, X, x - 0.04, x + 0.04, 0.3, 0.45, Wr + 0.9, Wr + 1.0, cMaderaO);
          g.li = li; g.luz = X(0, 1.3, Wr + 0.6);
        });

        // ================= las mallas por grupo (material propio: brillo; el de las luces emite)
        const matS = malla.material({}), matL = malla.material({ luz: true }); mats.push(matS, matL);
        const matSuelo = malla.material({ desfase: 2, textura: 0.4 }); mats.push(matSuelo);
        const GRM = {};
        for (const n of Object.keys(GR)) {
          const q = GR[n], Ls = [], suelo = /^(camino|cf|cb|qs)/.test(n);
          if (q.S.idx.length) Ls.push(malla.poner(q.S, suelo ? matSuelo : matS, suelo ? 2 : 3));
          if (q.L.idx.length) Ls.push(malla.poner(q.L, matL, 4));
          GRM[n] = Ls;
        }

        // ================= las reses: en los claros de los lotes desmontados (su tono, su cabeza alta o pastando)
        const NG = clamp(p.ganado | 0, 0, 30), matAn = malla.material({}); mats.push(matAn);
        const animales = [], limpios = LT.map((lo, i) => i).filter((i) => LT[i].limp);
        if (NG && limpios.length) {
          const geoV = cVacas.map((c) => [vacaG(c, false), vacaG(c, true)]);
          // las reses se reparten en pocos potreros (dos o tres), no en todos
          const pot = limpios.slice().sort((a, b) => Math.abs((LT[a].u0 + LT[a].u1) / 2) - Math.abs((LT[b].u0 + LT[b].u1) / 2)).slice(0, 3);
          for (let i = 0; i < NG; i++) {
            const li = pot[i % pot.length], lo = LT[li], k = 600 + i, baja = hz(k, 1) < 0.6;
            const u = lo.u0 + 6 + (lo.u1 - lo.u0 - 12) * hz(k, 2), d = DC + 4 + (lo.dep - 8) * Math.pow(hz(k, 3), 1.3);
            const mesh = new THREE.Mesh(geoV[i % cVacas.length][baja ? 1 : 0], matAn); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; scene.add(mesh);
            animales.push({ mesh, li, u, v: pv(u, lo.s, d), f: TAU * hz(k, 4), w: 0.05 + 0.05 * hz(k, 5), ang: TAU * hz(k, 6), esc: 0.9 + 0.2 * hz(k, 7), th: 0.05 + 0.6 * i / Math.max(1, NG) });
          }
        }

        // ================= las figuras que miden (genéricas, sin rostro): dos parejas con su cuerda y dos que conversan
        const NP = clamp(p.personas | 0, 0, 6);
        const cen = LT.findIndex((lo) => lo.s === 1 && lo.u0 <= 0 && 0 <= lo.u1);
        const cen2 = (() => { let b = -1, bd = 1e9; LT.forEach((lo, i) => { if (lo.s === -1 && lo.limp) { const dd = Math.abs((lo.u0 + lo.u1) / 2); if (dd < bd) { bd = dd; b = i; } } }); return b; })();
        const camisas = [tonos.secundario.clone().multiplyScalar(0.8), tonos.muro.clone().multiplyScalar(0.95), tonos.arena.clone(), tonos.techo.clone().multiplyScalar(0.9)];
        const flP = NP ? ctx.flota("persona", NP, { tamano: K, orden: 6, semilla: p.semilla % 991, pieza: p.id, color: (i) => camisas[i % camisas.length],
          pose: (i) => (figs[i] && figs[i].poseAhora) || "de_pie" }) : null;
        const figs = [];
        for (let i = 0; i < NP; i++) {
          const pareja = i < 2 ? cen : i < 4 ? null : cen2;
          figs.push({ rol: ["estaca", "cuerda", "senalar", "hablar", "estaca", "cuerda"][i], li: i === 2 || i === 3 ? cen : pareja, poseAhora: "de_pie" });
        }
        const cuerdas = [];
        const geoCuerda = (() => { const a = malla.nueva(); bx(a, XL, 0, 1, -0.5, 0.5, -0.5, 0.5, tonos.arena.clone().lerp(cLuz, 0.25), true); return malla.geometria(a); })();
        for (const li of [cen, cen2]) {
          if (li < 0) continue;
          const m = new THREE.Mesh(geoCuerda, matAn); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; scene.add(m); cuerdas.push({ m, li });
        }

        // ================= el camión (objeto genérico, sin rótulo): va y viene por el camino abierto
        const flC = p.camion !== false ? ctx.flota("camion", 1, { tamano: K, orden: 6, pieza: p.id }) : null;

        // ================= puntos: humo y fuego de la quema, luciérnagas (de noche)
        const uPx = { value: 1 }, uT = { value: 0 };
        const mkPts = (n, attrs, vs, fs, orden, aditivo, col) => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Math.max(1, n) * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(Math.max(1, n) * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, cA: { value: col.clone() }, uK: { value: 1 } },
            transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: vs, fragmentShader: sRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return { g, mat };
        };
        // las fuentes de la quema: por lote de quema, NQ tramos con 3 focos cada uno
        const focos = [];
        LT.forEach((lo, li) => { if (lo.quema) for (let q = 0; q < NQ; q++) for (let j = 0; j < 3; j++) {
          const u = lo.u0 + (lo.u1 - lo.u0) * (q + 0.2 + 0.6 * hz(li * 50 + q * 3 + j, 66)) / NQ, d = DC + lo.dep + 3 + (FQ - 4) * hz(li * 50 + q * 3 + j, 67);
          focos.push({ li, q, P: E(u, pv(u, lo.s, d), 0.5), f: hz(li * 50 + q * 3 + j, 68) });
        } });
        const NPh = 10;
        const humo = mkPts(focos.length * NPh, [["aF", 2], ["aV", 1]],
          "uniform float uPx, uT, uM; attribute vec2 aF; attribute float aV; varying float vA; void main(){ float a = fract(uT / 9.0 + aF.x + aF.y); vec3 p = position + vec3(a * a * 7.0, a * 26.0, a * a * 3.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aV > 0.01 ? clamp((2.0 + 9.0 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 160.0) : 0.0; vA = aV * (1.0 - a) * smoothstep(0.0, 0.1, a); }",
          "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.4); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }",
          8, false, cHumo);
        {
          const P = humo.g.attributes.position.array, A = humo.g.attributes.aF.array;
          focos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { P.set(h.P, (i * NPh + j) * 3); A[(i * NPh + j) * 2] = h.f; A[(i * NPh + j) * 2 + 1] = j / NPh; } });
          humo.mat.uniforms.uK.value = noche ? 0.4 : 0.7;
        }
        const NFu = 6;
        const fuego = mkPts(focos.length * NFu, [["aF", 1], ["aV", 1]],
          "uniform float uPx, uT, uM; attribute float aF, aV; varying float vA; void main(){ float a = fract(uT * 1.3 + aF); vec3 p = position + vec3(sin(aF * 40.0) * 1.6, a * 3.2 - 0.3, cos(aF * 31.0) * 1.6) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aV > 0.01 ? clamp((2.2 - 1.4 * a) * uM * uPx / max(1e-3, -mv.z), 1.5, 60.0) : 0.0; vA = aV * (1.0 - a); }",
          "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 3.0); gl_FragColor = vec4(srgb(cA) * a, a); }",
          9, true, cFuego);
        {
          const P = fuego.g.attributes.position.array, A = fuego.g.attributes.aF.array;
          focos.forEach((h, i) => { for (let j = 0; j < NFu; j++) { P.set(h.P, (i * NFu + j) * 3); A[i * NFu + j] = (h.f * 7.3 + j / NFu) % 1; } });
          fuego.mat.uniforms.uK.value = noche ? 1.0 : 0.85;
        }
        let luci = null;
        if (noche) {
          const NL = 40, cand = [cen, cen2].filter((i) => i >= 0);
          luci = mkPts(NL, [["aF", 1]],
            "uniform float uPx, uT, uM; attribute float aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(0.5 * uM * uPx / max(1e-3, -mv.z), 1.5, 14.0); vA = pow(max(0.0, sin((1.3 + aF) * uT + aF * 40.0)), 6.0); }",
            "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(srgb(cA) * a, a); }",
            9, true, cLuz);
          const P = luci.g.attributes.position.array, A = luci.g.attributes.aF.array;
          for (let i = 0; i < NL; i++) {
            const lo = LT[cand.length ? cand[i % cand.length] : 0], u = lo.u0 + (lo.u1 - lo.u0) * hz(i, 170), d = DC + lo.dep + 1 + 4 * hz(i, 171);
            P.set(E(u, pv(u, lo.s, d), 0.8 + 2.4 * hz(i, 172)), i * 3); A[i] = hz(i, 173);
          }
        }
        // los zopilotes (de día): planean sobre la quema
        const qi = LT.findIndex((lo) => lo.quema), qlo = LT[qi];
        const aves = !noche ? [0, 1, 2].map((j) => { const m = new THREE.Mesh(ave(), matAn); m.frustumCulled = false; m.renderOrder = 4; m.rotation.order = "YXZ"; m.scale.setScalar(M * 1.6); scene.add(m);
          return { m, R: 16 + 10 * hz(j, 160), f: TAU * hz(j, 161), w: 0.2 + 0.06 * hz(j, 162), h: 38 + 7 * j, cu: (qlo.u0 + qlo.u1) / 2 + 20 * (hz(j, 163) - 0.5), cv: pv((qlo.u0 + qlo.u1) / 2, qlo.s, DC + qlo.dep + 6) }; }) : [];

        // los eventos «fase» de esta pieza: antes del primero de cada fase, esa fase vale 0
        const t0 = {};
        for (const ev of (ctx.M.eventos || [])) if (ev.tipo === "fase" && ev.pieza === p.id) t0[ev.nombre] = Math.min(t0[ev.nombre] === undefined ? 1e9 : t0[ev.nombre], ev.t);
        const st = { id: p.id, p, M, K, L, uA, uB, vc, vcp, pv, enU, W2, E, DIR, LT, RAN, GRM, GR, mats, ordenL, animales, figs, flP, cuerdas, flC, humo, fuego, focos, luci, aves,
          uPx, uT, t0, cen, cen2, NPh, NFu, estado: {} };
        MAQ.CAMINOSELVA.piezas[p.id] = { W2, E, M, ux, uy, lotes: LT, estado: () => Object.assign({}, st.estado) };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const p = s.p, M = s.M;
        const escrita = (n) => !!(ctx.faseEscrita && ctx.faseEscrita(s.id, n));
        const fz = (n, par) => { if (escrita(n)) return clamp(+ctx.fase(s.id, n) || 0, 0, 1); const a = s.t0[n]; return a !== undefined && t < a ? 0 : clamp(+par || 0, 0, 1); };
        const fA = fz("abrir", p.f_abrir), fP = fz("potreros", p.f_potreros), fG = fz("ganado", p.f_ganado), fQ = fz("quema", p.f_quema);
        s.estado = { abrir: fA, potreros: fP, ganado: fG, quema: fQ };
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // hundir (k = 0 en su sitio · 1 abajo del todo, apagado)
        const hund = (g, k, prof) => { for (const m of s.GRM[g] || []) { m.position.y = -k * prof * M; m.visible = k < 0.999; } };
        // ---- «abrir»: el corredor, tramo a tramo
        for (let i = 0; i < NSEG; i++) { const a = 0.85 * i / NSEG, k = lisa(a, a + 0.15, fA); hund("corr" + i, k, 26); hund("camino" + i, 1 - k, 1.2); }
        // ---- «potreros»: estacas, el frente, el fondo, el cerco; «quema»: la franja de atrás
        const kL = s.LT.map((lo, i) => {
          const a = s.ordenL[i], kE = lisa(a - 0.03, a + 0.04, fP), kF = lo.limp ? lisa(a + 0.06, a + 0.2, fP) : 0, kB = lo.limp ? lisa(a + 0.26, a + 0.4, fP) : 0;
          const kC = lo.limp ? lisa(a + 0.36, a + 0.5, fP) : 0;
          hund("est" + i, (1 - kE) + kC, 1.6);
          hund("bf" + i, kF, 26); hund("cf" + i, 1 - kF, 1.2);
          hund("bb" + i, kB, 26); hund("cb" + i, 1 - kB, 1.2);
          hund("cerco" + i, 1 - kC, 1.8);
          if (lo.quema) for (let q = 0; q < NQ; q++) {
            const a2 = 0.12 + 0.6 * q / NQ, kq = lisa(a2, a2 + 0.2, fQ);
            hund("qb" + i + "_" + q, kq, 26); hund("qs" + i + "_" + q, 1 - lisa(a2 + 0.05, a2 + 0.15, fQ), 1.2);
          }
          return { kE, kF, kB, kC };
        });
        s.RAN.forEach((lo, ri) => { const a = s.ordenL[s.LT.indexOf(lo)]; hund("rancho" + ri, 1 - lisa(a + 0.22, a + 0.34, fP), 6); });
        // ---- el humo y el fuego de la quema: arde el tramo que cae; luego humea tenue
        {
          const AH = s.humo.g.attributes.aV.array, AF = s.fuego.g.attributes.aV.array;
          s.focos.forEach((h, i) => {
            const a2 = 0.12 + 0.6 * h.q / NQ, arde = lisa(a2 - 0.02, a2 + 0.06, fQ) * (1 - lisa(a2 + 0.25, a2 + 0.4, fQ));
            const queda = lisa(a2, a2 + 0.1, fQ);
            const vh = Math.max(arde, 0.45 * queda), vf = Math.max(arde, 0.25 * queda * (ctx.ES.noche ? 1 : 0.6));
            for (let j = 0; j < s.NPh; j++) AH[i * s.NPh + j] = vh;
            for (let j = 0; j < s.NFu; j++) AF[i * s.NFu + j] = vf;
          });
          s.humo.g.attributes.aV.needsUpdate = true; s.fuego.g.attributes.aV.needsUpdate = true;
        }
        // ---- las reses (entran con «ganado», si su lote ya es potrero): pastan y se mueven poco
        for (const a of s.animales) {
          const k = lisa(a.th, a.th + 0.1, fG) * (kL[a.li].kF > 0.98 ? 1 : 0);
          a.mesh.visible = k > 0.01;
          if (!a.mesh.visible) continue;
          const u = a.u + 0.9 * Math.sin(t * a.w + a.f), v = a.v + 0.6 * Math.sin(t * a.w * 0.8 + a.f * 1.7);
          const [x, y] = s.W2(u, v), ang = a.ang + 0.5 * Math.sin(t * a.w * 0.6 + a.f), [dx, dy] = s.DIR(Math.cos(ang), Math.sin(ang));
          a.mesh.position.set(x, ctx.altura(x, y) + 0.3 * M, -y); a.mesh.rotation.set(0, Math.atan2(dy, dx), 0); a.mesh.scale.setScalar(M * a.esc * k);
        }
        // ---- las figuras que miden: llegan con «potreros», se van con «ganado»
        if (s.flP) {
          const kG = 1 - lisa(0.0, 0.3, fG);
          const mov = escrita("potreros") && fP > 0.01 && fP < 0.99;
          const pos = {};
          s.figs.forEach((g, i) => {
            const lo = s.LT[g.li]; let u, d, du = 1, dv = 0, vel = 0, k = 0;
            g.poseAhora = "de_pie";
            if (lo) {
              const a = s.ordenL[g.li];
              k = lisa(Math.max(0, a - 0.08), Math.max(0.02, a - 0.02), fP) * kG;
              const fr = lisa(a - 0.02, a + 0.12, fP);   // la cuerda se tiende a lo largo del frente
              if (g.rol === "estaca") { u = lo.u0 + 2.2; d = DC - 2.5; g.poseAhora = "cuclillas"; du = 1; }
              else if (g.rol === "cuerda") { u = lo.u0 + 3 + (lo.u1 - lo.u0 - 6) * fr; d = DC - 2.5; du = -1; if (mov && fr > 0.01 && fr < 0.99) { g.poseAhora = "caminar"; vel = 0.9; du = 1; } }
              else if (g.rol === "senalar") { u = lo.u0 + 10; d = 6.5; dv = lo.s; du = 0.3; g.poseAhora = "gesticular"; }
              else { u = lo.u0 + 11.4; d = 5.6; du = -0.6; dv = 0.5 * lo.s; g.poseAhora = "hablar"; }
            } else u = 0, d = 0;
            const v = lo ? s.pv(u, lo.s, d) : 0, [x, y] = s.W2(u, v), [dx, dy] = s.DIR(du, lo ? dv : 0), l = Math.hypot(dx, dy) || 1;
            s.flP.poner(i, x, y, dx / l, dy / l, k, 0, vel, { lev: 0.3 });
            pos[i] = { x, y, k };
          });
          s.flP.listo();
          // las cuerdas: entre la estaca y quien la tiende
          s.cuerdas.forEach((c) => {
            const ie = s.figs.findIndex((g) => g.li === c.li && g.rol === "estaca"), ic = s.figs.findIndex((g) => g.li === c.li && g.rol === "cuerda");
            const A = pos[ie], B = pos[ic];
            c.m.visible = !!(A && B && A.k > 0.5 && B.k > 0.5);
            if (!c.m.visible) return;
            const h = ctx.altura(A.x, A.y) + 0.7 * M, dx = B.x - A.x, dy = B.y - A.y, lg = Math.hypot(dx, dy);
            c.m.position.set(A.x, h, -A.y); c.m.rotation.set(0, Math.atan2(dy, dx), 0); c.m.scale.set(Math.max(1e-3, lg), 0.025 * M, 0.025 * M);
          });
        }
        // ---- el camión: va y viene por el camino abierto, despacio (lodo)
        if (s.flC) {
          const k = lisa(0.85, 1, fA), Lc = s.L - 40, vel = 5.5, ph = ((t * vel + 0.3 * Lc) % (2 * Lc) + 2 * Lc) % (2 * Lc);
          const ida = ph < Lc, sv = ida ? ph : 2 * Lc - ph, u = s.uA + 20 + sv, sg = ida ? 1 : -1, lado = -1.7 * sg;
          const [uu, vv] = s.enU(u, lado), [x, y] = s.W2(uu, vv), [dx, dy] = s.DIR(sg, sg * s.vcp(u)), l = Math.hypot(dx, dy) || 1;
          s.flC.poner(0, x, y, dx / l, dy / l, k, 0, vel, { lev: 0.36 });
          s.flC.listo();
        }
        // ---- los zopilotes
        for (const Av of s.aves) {
          const a = Av.f + Av.w * t, u = Av.cu + Av.R * Math.cos(a), v = Av.cv + Av.R * Math.sin(a), P = s.E(u, v, Av.h);
          Av.m.position.set(P[0], P[1], P[2]);
          const [dx, dy] = s.DIR(-Math.sin(a), Math.cos(a));
          Av.m.rotation.y = Math.atan2(dy, dx); Av.m.rotation.x = -0.35;
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
