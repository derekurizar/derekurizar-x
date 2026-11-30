// Pieza «demoras» (ficha: demoras.json; reglas: scripts/maqueta_tipos/demoras.py): las demoras de un mecanismo como
// estaciones en fila sobre un camino y, delante de cada una, un montón de figuritas sin rostro con su conteo EXACTO (una
// figura por caso). Centrada en `lugar` y orientada por `rumbo` (u: a lo largo de la fila, de la estación 1 a la N; v: a su
// izquierda, hacia el fondo; los montones crecen hacia −v, hacia la cámara). Todo en METROS locales × `tamano`.
// Las estaciones son convenciones de dibujo GENÉRICAS (ningún lugar real, sin texto, ni cruz, ni logo):
// - casa: casa de tablas de madera, techo de lámina a dos aguas, una puerta y una ventana; humo del fogón por el techo;
//   milpa (maíz en surcos y frijol al pie) alrededor. Sin postes ni cables.
// - cruce: la encrucijada: el camino se abre en dos veredas hacia el fondo, un árbol grande en la horqueta, un poste con dos
//   tablas en blanco (sin letras), piedras y matas.
// - camino: un tramo de camino de montaña que sube en vueltas por un cerro con pinos y piedras (sin superficie afirmada,
//   sin vehículo).
// - hospital: un edificio público genérico de dos plantas con su entrada (puertas de vidrio), ventanas, pretil, tinacos y
//   un ala baja; patio de entrada con dos postes de luz. Sin ambulancia, rampa, alero ni bancas.
// El suelo: las estaciones que no son hospital van sobre tierra (el lado de la comunidad) y la de hospital sobre piso claro
// (el lado del servicio de salud), con un bordillo donde cambia. El camino corre a lo largo de la fila.
// Los montones: COLS figuras de ancho (3–10, las que caben en la separación) y tantas filas como pida el conteo; así el
// largo del montón ES el conteo. Con
// `llenan`, cada montón se llena en `llenado_s` desde el camino hacia la cámara (cada figura cae y crece en 0.35 s) y
// queda quieto. Todas en un tono neutro claro; `destaca` (o «resaltar» con `elemento`) pinta un montón en el acento.
// Lo que se mueve (puro de t): el llenado, el humo del fogón; de noche, las ventanas y los postes tiemblan apenas.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const COLS_MAX = 10, PASO = 0.85, V_EST = 9.0, V_MON = -2.4, VA = 2.3, BASE = 0.1;   // la misma traza en demoras.py
  // EXT: cuánto se abre cada estación a cada lado de su centro (m locales, antes de KS)
  const EXT = { casa: [5, 5], cruce: [4, 4], camino: [10.5, 10.5], hospital: [7.8, 12.4] };
  let RS = 1;                                  // la escala de los radios sueltos (KS mientras se dibuja una estación)

  MAQ.PIEZAS.demoras = {
    orden: 41,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const ico0 = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cTierra = lin(COL.tierra_media).lerp(tonos.calle, 0.3).multiplyScalar(oscuro ? 0.95 : 0.72);
      const cTierra2 = cTierra.clone().lerp(tonos.verde, 0.18).multiplyScalar(0.94);
      const cPisoS = tonos.pavimento.clone().lerp(tonos.muro, 0.25).multiplyScalar(oscuro ? 1.05 : 0.98);
      const cCamino = lin(COL.tierra_media).lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 0.82 : 0.58);
      const cPasto = tonos.verde.clone().lerp(tonos.campo, 0.35).multiplyScalar(oscuro ? 1.0 : 0.78);
      const cCerro = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.3).lerp(tonos.campo2, 0.2).multiplyScalar(oscuro ? 0.95 : 0.72);
      const cMonte = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.05 : 0.62);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.4).multiplyScalar(oscuro ? 0.85 : 0.5);
      const cMaiz = tonos.verde.clone().lerp(tonos.campo2, 0.18).multiplyScalar(oscuro ? 1.35 : dia ? 0.95 : 1.05);
      const cFrijol = tonos.verde.clone().lerp(tonos.campo, 0.25).multiplyScalar(oscuro ? 1.15 : 0.8);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTabla = cMadera.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(oscuro ? 1.15 : 1.1);
      const cTronco = cMadera.clone().lerp(tonos.muro, 0.25);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.35).lerp(tonos.asfalto, 0.2).multiplyScalar(oscuro ? 1.1 : 1.0);
      const cOxido = cLamina.clone().lerp(lin(COL.tierra_media), 0.55).multiplyScalar(0.85);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cPiedra = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cMuro = tonos.muro.clone().lerp(tonos.pavimento, 0.35).multiplyScalar(oscuro ? 1.1 : 1.02);
      const cMuro2 = cMuro.clone().lerp(tonos.secundario, 0.15).multiplyScalar(0.9);
      const cLosa = cMuro.clone().multiplyScalar(0.8);
      const cVidrio = tonos.asfalto.clone().lerp(lin(COL.mar), 0.35).multiplyScalar(oscuro ? 1.2 : 0.6);
      const cMarco = tonos.linea.clone().lerp(tonos.muro, 0.4);
      const cTabBlanca = tonos.arena.clone().lerp(tonos.muro, 0.3);
      const cLuz = lin(COL.luces), cHumo = tonos.muro.clone().lerp(lin(COL.costa), 0.5);
      const cFig = tonos.secundario.clone().lerp(tonos.muro, 0.15);
      const cAcento = tonos.acento.clone();
      const UP = [0, 1, 0];
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        r *= RS; const rb = (r2 === undefined ? r / RS : r2) * RS;
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
        }
      };
      const disco = (acc, C, r0, seg, col) => {
        const r = r0 * RS;
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, B = [C[0] + r * Math.cos(a0), C[1], C[2] + r * Math.sin(a0)], D = [C[0] + r * Math.cos(a1), C[1], C[2] + r * Math.sin(a1)];
          cara(acc, [C, B, D, D], col, UP);
        }
      };
      const gema = (acc, tri, P, rx0, ry0, rz0, rot, col) => {
        const rx = rx0 * RS, ry = ry0 * RS, rz = rz0 * RS;
        const cr = Math.cos(rot), sr = Math.sin(rot);
        for (let i = 0; i < tri.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * rx, y = tri[i + j + 1] * ry, z = tri[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], n = Math.hypot(nx, ny, nz) || 1;
          const l = sombra(nx / n, Math.abs(ny / n), nz / n), q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M0 = metros(1) * K; let M = M0;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M0, p.y + (u * uy + v * ux) * M0];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const Y0 = ctx.altura(p.x, p.y);
        let ST = null;                                                     // la estación que se dibuja (su escala KS)
        const P3 = (u, v, h) => { if (ST !== null) { u = ST + (u - ST) * KS; v = VA + (v - VA) * KS; } const [x, y] = W2(u, v); return [x, Y0 + h * M, -y]; };
        const Dw = (du, dv) => { const [x, y] = D2(du, dv); return [x, 0, -y]; };          // una dirección local en 3D
        // tamano_figura: cada figurita crece TF veces y el paso entre ellas crece menos (hombro con hombro: el montón se lee
        // como una masa que crece con TF). El ancho del montón cabe en la separación: las columnas salen de SEP (3–10) y el
        // largo, del conteo. Con estaciones juntas (SEP < 20) las estaciones se dibujan a escala KS (≥ 0.6) desde la orilla
        // del camino, para que la fila entera quepa en un 9:16 (la misma regla en demoras.py)
        const TF = p.tamano_figura || 1, PF = PASO * (1 + 0.35 * (TF - 1)), ARB = p.arboles === undefined || p.arboles === null ? 1 : p.arboles;
        const N = p.conteos.length, SEP = Math.max(p.separacion_m, 3 * PF + 1.2);
        const COLS = Math.max(3, Math.min(COLS_MAX, Math.floor((SEP - 1.2) / PF)));
        const KS = Math.max(0.6, Math.min(1, SEP / 20)), SEPL = SEP / KS;
        const US = p.conteos.map((c, i) => (i - (N - 1) / 2) * SEP);
        const filas = (n) => Math.max(1, Math.ceil(n / COLS));
        const fondo = Math.max(...p.conteos.map(filas)) * PF;
        const ext = (i, s) => Math.max(SEP / 2, EXT[p.estaciones[i]][s] * KS);
        const U0 = US[0] - ext(0, 0) - 1.5, U1 = US[N - 1] + ext(N - 1, 1) + 1.5, V0 = V_MON - fondo - 2.5, V1 = VA + (22 - VA) * KS;
        const mats = [];
        const nueva = () => malla.nueva();
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = nueva(), solido = nueva(), lamina = nueva(), verde = nueva(), huecos = nueva(), focos = nueva(), caminoA = nueva();
        const brillos = [], humos = [];
        // una caja en ejes locales (u0..u1, v0..v1, h0..h1) con su tapa; `lados` = qué caras (s: −v, n: +v, o: −u, e: +u)
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, colT, lados = "snoe") => {
          const A = (u, v, h) => P3(u, v, h);
          if (lados.includes("s")) cara(acc, [A(u0, v0, h0), A(u1, v0, h0), A(u1, v0, h1), A(u0, v0, h1)], col, Dw(0, -1));
          if (lados.includes("n")) cara(acc, [A(u1, v1, h0), A(u0, v1, h0), A(u0, v1, h1), A(u1, v1, h1)], col, Dw(0, 1));
          if (lados.includes("o")) cara(acc, [A(u0, v1, h0), A(u0, v0, h0), A(u0, v0, h1), A(u0, v1, h1)], col, Dw(-1, 0));
          if (lados.includes("e")) cara(acc, [A(u1, v0, h0), A(u1, v1, h0), A(u1, v1, h1), A(u1, v0, h1)], col, Dw(1, 0));
          cara(acc, [A(u0, v0, h1), A(u1, v0, h1), A(u1, v1, h1), A(u0, v1, h1)], colT || col, UP);
        };
        const tinte = (c, i, k, a = 0.12) => c.clone().multiplyScalar(1 - a + 2 * a * hz(i, k));

        // ================= el suelo: la comunidad en tierra, el servicio de salud en piso claro; el camino a lo largo
        const lado = (i) => (p.estaciones[i] === "hospital" ? 1 : 0);
        const cortes = [U0];
        for (let i = 1; i < N; i++) if (lado(i) !== lado(i - 1)) cortes.push((US[i - 1] + US[i]) / 2);
        cortes.push(U1);
        const idxEn = (u) => { let i = 0; while (i < N - 1 && u > (US[i] + US[i + 1]) / 2) i++; return i; };
        const ladoEn = (u) => lado(idxEn(u));
        // el piso llega hacia la cámara solo hasta donde llega el montón de su estación (sin lote vacío): un borde escalonado
        const VMIN = p.conteos.map((c) => V_MON - filas(c) * PF - 2.5), MIDS = US.slice(1).map((u, i) => (US[i] + u) / 2);
        const vminEn = (u) => VMIN[idxEn(u)];
        // delante del camino, del lado del servicio, una explanada más oscura que el patio: las figuras claras se leen encima
        const CEL = 3, CW0 = 2.4, cExpl = cPisoS.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 0.62 : 0.6);
        const VS = [];                                                     // los bordes de fila, con uno en −CW0
        for (let v = V0; v < V1 - 1e-6; v += CEL) VS.push(v);
        if (!VS.some((v) => Math.abs(v + CW0) < 1e-6)) VS.push(-CW0);
        VS.sort((a, b) => a - b); VS.push(V1);
        for (let u = U0, iu = 0; u < U1 - 1e-6; u += CEL, iu++) for (let iv = 0; iv < VS.length - 1; iv++) {
          const v = VS[iv], v2 = VS[iv + 1], u2 = Math.min(U1, u + CEL);
          if (v2 - v < 1e-6) continue;
          // las celdas de un lado no cruzan el corte: se parten donde cambia
          const cs = MIDS.filter((c) => c > u && c < u2);
          const tramos = [u].concat(cs, [u2]);
          for (let j = 0; j < tramos.length - 1; j++) {
            const a = tramos[j], b = tramos[j + 1], s2 = ladoEn((a + b) / 2), vm = vminEn((a + b) / 2);
            if (v2 <= vm + 1e-6) continue;
            const v = Math.max(VS[iv], vm);
            const base = s2 ? (v2 <= -CW0 ? cExpl : cPisoS) : (v > 18 ? cTierra2 : cTierra);
            cara(suelo, [P3(a, v, 0), P3(b, v, 0), P3(b, v2, 0), P3(a, v2, 0)], tinte(base, iu * 97 + iv * 13 + j, 3, s2 ? 0.035 : 0.07), UP);
          }
        }
        // el canto del piso (hasta el suelo del mundo) y el bordillo donde cambia de lado
        const hb = -BASE;
        const cCanto = cTierra.clone().multiplyScalar(0.7), BU = [U0].concat(MIDS, [U1]);
        for (let i = 0; i < N; i++) {
          cara(suelo, [P3(BU[i], VMIN[i], hb), P3(BU[i + 1], VMIN[i], hb), P3(BU[i + 1], VMIN[i], 0), P3(BU[i], VMIN[i], 0)], cCanto, Dw(0, -1));
          if (i) { const a = Math.min(VMIN[i - 1], VMIN[i]), b = Math.max(VMIN[i - 1], VMIN[i]), sg = VMIN[i] < VMIN[i - 1] ? -1 : 1;
            if (b - a > 1e-6) cara(suelo, [P3(BU[i], b, hb), P3(BU[i], a, hb), P3(BU[i], a, 0), P3(BU[i], b, 0)], cCanto, Dw(sg, 0)); }
        }
        cara(suelo, [P3(U1, V1, hb), P3(U0, V1, hb), P3(U0, V1, 0), P3(U1, V1, 0)], cCanto, Dw(0, 1));
        cara(suelo, [P3(U0, V1, hb), P3(U0, VMIN[0], hb), P3(U0, VMIN[0], 0), P3(U0, V1, 0)], cCanto, Dw(-1, 0));
        cara(suelo, [P3(U1, VMIN[N - 1], hb), P3(U1, V1, hb), P3(U1, V1, 0), P3(U1, VMIN[N - 1], 0)], cCanto, Dw(1, 0));
        for (const c of cortes.slice(1, -1)) caja(solido, c - 0.12, c + 0.12, Math.max(vminEn(c - 0.5), vminEn(c + 0.5)) + 0.5, V1 - 0.5, 0, 0.16, cLosa, cLosa.clone().multiplyScalar(1.1));
        // el camino: una banda de tierra apisonada a lo largo de la fila (ancho que cambia un poco), con piedras sueltas;
        // sobre el piso claro, banqueta
        const CW = 1.6;
        for (let u = U0; u < U1 - 1e-6; u += 1) {
          const u2 = Math.min(U1, u + 1), w0 = CW + 0.25 * Math.sin(u * 0.7 + 1), w1 = CW + 0.25 * Math.sin(u2 * 0.7 + 1), sv = ladoEn(u + 0.5);
          const col = sv ? cLosa : tinte(cCamino, Math.round(u * 3), 9, 0.06);
          cara(caminoA, [P3(u, -w0, 0.03), P3(u2, -w1, 0.03), P3(u2, w1, 0.03), P3(u, w0, 0.03)], col, UP);
        }
        for (let i = 0; i < 70; i++) {
          const u = U0 + (U1 - U0) * hz(i, 11); if (ladoEn(u)) continue;
          const v = (hz(i, 12) - 0.5) * 2 * (CW + 0.6), rr = 0.08 + 0.14 * hz(i, 13);
          gema(solido, ico0, P3(u, v, 0.02), rr * 1.3, rr * 0.6, rr, hz(i, 14) * 6, tinte(cPiedra, i, 15));
        }
        // matas sueltas en la tierra (fuera del camino y de los montones)
        const libre = (u, v) => {
          if (Math.abs(v) < CW + 0.8) return false;
          for (let i = 0; i < N; i++) if (Math.abs(u - US[i]) < COLS * PF / 2 + 1.2 && v < V_MON + 0.8 && v > V_MON - filas(p.conteos[i]) * PF - 1.2) return false;
          return true;
        };
        for (let i = 0; i < 160; i++) {
          const u = U0 + 1 + (U1 - U0 - 2) * hz(i, 21), v = V0 + 1 + (V1 - V0 - 2) * hz(i, 22);
          if (ladoEn(u) || !libre(u, v) || v < vminEn(u) + 0.6 || (v > 2.5 && v < V1 - 2 && US.some((uc) => Math.abs(u - uc) < SEP / 2 - 2))) continue;
          const rr = 0.25 + 0.35 * hz(i, 23);
          gema(verde, ico0, P3(u, v, 0.05), rr, rr * 0.55, rr * 0.9, hz(i, 24) * 6, tinte(cPasto, i, 25));
        }

        // ---- piezas comunes de las estaciones
        const arbol = (u, v, alto, copa, i) => {
          const A = P3(u, v, 0), B = P3(u, v, alto * 0.62);
          tubo(solido, A, B, 0.16 * alto / 5, 10, cTronco, 0.11 * alto / 5);
          for (let j = 0; j < 4; j++) {
            const a = TAU * j / 4 + hz(i, 30 + j), d = copa * 0.4;
            gema(verde, ico1, P3(u + Math.cos(a) * d, v + Math.sin(a) * d, alto * (0.7 + 0.08 * hz(i, 40 + j))), copa * 0.75, copa * 0.55, copa * 0.75, a, tinte(cMonte, i * 7 + j, 41));
          }
          gema(verde, ico1, P3(u, v, alto * 0.9), copa * 0.7, copa * 0.5, copa * 0.7, hz(i, 42), tinte(cMonte, i, 43).multiplyScalar(1.08));
        };
        const pino = (A, alto, i) => {
          tubo(solido, A, [A[0], A[1] + alto * 0.3 * M, A[2]], 0.1 * M0, 6, cTronco);
          for (let j = 0; j < 3; j++) {
            const h0 = alto * (0.22 + 0.22 * j), rr = alto * (0.3 - 0.07 * j);
            tubo(verde, [A[0], A[1] + h0 * M, A[2]], [A[0], A[1] + (h0 + alto * 0.42) * M, A[2]], rr * M0, 10, tinte(cPino, i * 3 + j, 44), 0.01 * M0);
          }
        };
        const ventana = (u0, u1, v, h0, h1, fuera, i, luzK = 0.75) => {
          const lit = noche && hz(i, 50) < luzK, n = Dw(0, fuera);
          const d = 0.03 * fuera;
          cara(lit ? focos : huecos, [P3(u0, v + d, h0), P3(u1, v + d, h0), P3(u1, v + d, h1), P3(u0, v + d, h1)], lit ? cLuz.clone().multiplyScalar(0.45 + 0.2 * hz(i, 51)) : cVidrio, n);
          // el marco
          const m = 0.07, e = 0.05 * fuera;
          caja(solido, u0 - m, u1 + m, Math.min(v, v + e), Math.max(v, v + e), h0 - m, h0, cMarco);
          caja(solido, u0 - m, u1 + m, Math.min(v, v + e), Math.max(v, v + e), h1, h1 + m, cMarco);
          caja(solido, u0 - m, u0, Math.min(v, v + e), Math.max(v, v + e), h0, h1, cMarco);
          caja(solido, u1, u1 + m, Math.min(v, v + e), Math.max(v, v + e), h0, h1, cMarco);
          if (lit) brillos.push({ P: P3((u0 + u1) / 2, v + 0.6 * fuera, (h0 + h1) / 2), k: 0.5 });
        };

        // ================= las estaciones
        p.estaciones.forEach((tipo, i) => {
          const uc = US[i];
          ST = uc; M = M0 * KS; RS = KS;
          if (tipo === "casa") {
            const a0 = uc - 3.2, a1 = uc + 3.2, b0 = V_EST - 2.6, b1 = V_EST + 2.6, HW = 2.3, HR = 3.4;
            // piedras de base y el piso de tierra un poco alzado
            caja(solido, a0 - 0.15, a1 + 0.15, b0 - 0.15, b1 + 0.15, 0, 0.12, cPiedra, cTierra.clone().multiplyScalar(0.85));
            // las paredes de tablas verticales (cada tabla de su tono, con su tapajunta más oscura)
            const tablas = (pa, pb, fuera, k0) => {
              const L = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), n = Math.max(1, Math.round(L / 0.3));
              for (let j = 0; j < n; j++) {
                const f0 = j / n, f1 = (j + 1) / n, q0 = [pa[0] + (pb[0] - pa[0]) * f0, pa[1] + (pb[1] - pa[1]) * f0], q1 = [pa[0] + (pb[0] - pa[0]) * f1, pa[1] + (pb[1] - pa[1]) * f1];
                cara(solido, [P3(q0[0], q0[1], 0.12), P3(q1[0], q1[1], 0.12), P3(q1[0], q1[1], HW), P3(q0[0], q0[1], HW)], tinte(cTabla, k0 + j, 52, 0.16), fuera);
                if (j) { const fx = fuera[0] * 0.04, fz = fuera[2] * 0.04;
                  const w = 0.04, dx = (pb[0] - pa[0]) / L * w, dy = (pb[1] - pa[1]) / L * w, Qa = (h) => { const P = P3(q0[0] - dx, q0[1] - dy, h); return [P[0] + fx * M, P[1], P[2] + fz * M]; }, Qb = (h) => { const P = P3(q0[0] + dx, q0[1] + dy, h); return [P[0] + fx * M, P[1], P[2] + fz * M]; };
                  cara(solido, [Qa(0.12), Qb(0.12), Qb(HW), Qa(HW)], cTabla.clone().multiplyScalar(0.62), fuera); }
              }
            };
            tablas([a0, b0], [a1, b0], Dw(0, -1), 100 * i + 1);
            tablas([a1, b1], [a0, b1], Dw(0, 1), 100 * i + 30);
            tablas([a0, b1], [a0, b0], Dw(-1, 0), 100 * i + 60);
            tablas([a1, b0], [a1, b1], Dw(1, 0), 100 * i + 80);
            // horcones en las esquinas y la solera
            for (const [cu, cv] of [[a0, b0], [a1, b0], [a0, b1], [a1, b1]]) caja(solido, cu - 0.09, cu + 0.09, cv - 0.09, cv + 0.09, 0, HW + 0.05, cTronco);
            caja(solido, a0 - 0.05, a1 + 0.05, b0 - 0.12, b0 + 0.02, HW - 0.14, HW, cTronco);
            // los hastiales (triángulos de tablas)
            for (const [cu, sg] of [[a0, -1], [a1, 1]]) {
              const T = (v, h) => P3(cu, v, h);
              cara(solido, [T(b0, HW), T(b1, HW), T(V_EST, HR), T(V_EST, HR)], tinte(cTabla, 100 * i + 95 + sg, 53), Dw(sg, 0));
            }
            // la puerta (tablas oscuras, entreabierta: un hueco) y la ventana con postigo
            cara(huecos, [P3(uc - 1.9, b0 - 0.03, 0.12), P3(uc - 1.0, b0 - 0.03, 0.12), P3(uc - 1.0, b0 - 0.03, 1.95), P3(uc - 1.9, b0 - 0.03, 1.95)], noche ? cLuz.clone().multiplyScalar(0.3) : cHueco, Dw(0, -1));
            if (noche) brillos.push({ P: P3(uc - 1.45, b0 - 0.7, 1.0), k: 0.6 });
            caja(solido, uc - 1.0, uc - 0.92, b0 - 0.9, b0 - 0.02, 0.12, 1.95, tinte(cTabla, 100 * i + 97, 54));
            ventana(uc + 0.7, uc + 1.7, b0, 1.0, 1.6, -1, 100 * i + 2, 1.0);
            caja(solido, uc + 1.7, uc + 2.25, b0 - 0.35, b0 - 0.05, 1.0, 1.6, tinte(cTabla, 100 * i + 98, 54));
            // el techo de lámina acanalada a dos aguas (franjas de dos tonos, alguna con óxido), con su caballete
            const EU = 0.45, EV = 0.55;
            for (const sg of [-1, 1]) {
              const vE = sg < 0 ? b0 - EV : b1 + EV, hE = HW - 0.15, n = Math.round((a1 - a0 + 2 * EU) / 0.18);
              for (let j = 0; j < n; j++) {
                const u0 = a0 - EU + (a1 - a0 + 2 * EU) * j / n, u1 = a0 - EU + (a1 - a0 + 2 * EU) * (j + 1) / n;
                const ox = hz(100 * i + j + (sg > 0 ? 500 : 0), 55) < 0.12 || (Math.floor(j / 5) + i + (sg > 0 ? 1 : 0)) % 7 === 3;
                const col = (ox ? cOxido : cLamina).clone().multiplyScalar(j % 2 ? 0.86 : 1.0);
                cara(lamina, [P3(u0, vE, hE), P3(u1, vE, hE), P3(u1, V_EST, HR), P3(u0, V_EST, HR)], col, Dw(0, sg).map((x, k) => (k === 1 ? 1.2 : x)));
              }
            }
            tubo(lamina, P3(a0 - EU, V_EST, HR + 0.02), P3(a1 + EU, V_EST, HR + 0.02), 0.12, 8, cLamina.clone().multiplyScalar(0.8));
            // leña apilada contra la pared del lado y el tronco de rajar
            for (let j = 0; j < 14; j++) {
              const fila = Math.floor(j / 5), k = j % 5, vv = b0 + 0.5 + k * 0.26 + (fila % 2) * 0.13;
              tubo(solido, P3(a1 + 0.2, vv, 0.22 + fila * 0.22), P3(a1 + 1.4, vv, 0.22 + fila * 0.22), 0.11, 7, tinte(cTronco, j, 56, 0.2));
            }
            tubo(solido, P3(uc + 2.8, b0 - 1.6, 0), P3(uc + 2.8, b0 - 1.6, 0.5), 0.26, 12, cTronco);
            // el humo del fogón (adentro, en el piso de la cocina) sale por el techo
            humos.push({ P: P3(uc + 1.4, V_EST + 0.6, HR - 0.2), f: hz(i, 57) });
            // la milpa: maíz en surcos detrás y a los lados, frijol al pie (nunca sobre el camino ni sobre el montón)
            let km = 0;
            for (let su = uc - SEPL / 2 + 2; su <= uc + SEPL / 2 - 2; su += 1.1) for (let sv = 3.2; sv <= 17.5; sv += 0.95) {
              if (su > a0 - 1.6 && su < a1 + 2.0 && sv < b1 + 1.6) continue;            // el patio de la casa
              const j = km++, du = (hz(j, 60) - 0.5) * 0.3, dv = (hz(j, 61) - 0.5) * 0.25, alto = 1.7 + 0.6 * hz(j, 62);
              const A = P3(su + du, sv + dv, 0), B = P3(su + du, sv + dv, alto);
              tubo(verde, A, B, 0.035, 4, tinte(cMaiz, j, 63));
              for (let f = 0; f < 3; f++) {                                              // hojas: lancetas que se doblan
                const a = hz(j, 64 + f) * TAU, h = alto * (0.35 + 0.2 * f), L = 0.55 + 0.2 * hz(j, 67 + f), d = Dw(Math.cos(a), Math.sin(a));
                const P0 = P3(su + du, sv + dv, h), P1 = [P0[0] + d[0] * L * M, P0[1] + 0.18 * M, P0[2] + d[2] * L * M], P2 = [P0[0] + d[0] * L * 1.5 * M, P0[1] - 0.12 * M, P0[2] + d[2] * L * 1.5 * M];
                const s = Dw(-Math.sin(a), Math.cos(a)).map((x) => x * 0.06 * M);
                cara(verde, [[P0[0] - s[0], P0[1], P0[2] - s[2]], [P1[0] - s[0], P1[1], P1[2] - s[2]], [P1[0] + s[0], P1[1], P1[2] + s[2]], [P0[0] + s[0], P0[1], P0[2] + s[2]]], tinte(cMaiz, j * 3 + f, 70), UP);
                cara(verde, [P1, P2, P2, [P1[0] + s[0], P1[1], P1[2] + s[2]]], tinte(cMaiz, j * 3 + f, 71).multiplyScalar(0.9), UP);
              }
              if (hz(j, 72) < 0.6) gema(verde, ico0, P3(su + du + 0.25, sv + dv, 0.18), 0.28, 0.2, 0.28, hz(j, 73) * 6, tinte(cFrijol, j, 74));
            }
          } else if (tipo === "cruce") {
            // dos veredas que salen del camino y se abren hacia el fondo (la encrucijada)
            const rama = (ang, k) => {
              let pu = uc, pv = CW - 0.2;
              for (let s = 0; s < 22; s++) {
                const a = ang + 0.15 * Math.sin(s * 0.6 + k), qu = pu + Math.cos(a) * 0.8, qv = pv + Math.sin(a) * 0.8, w = 0.85 + 0.1 * Math.sin(s + k);
                const nu = -Math.sin(a) * w, nv = Math.cos(a) * w;
                cara(caminoA, [P3(pu - nu, pv - nv, 0.035), P3(qu - nu, qv - nv, 0.035), P3(qu + nu, qv + nv, 0.035), P3(pu + nu, pv + nv, 0.035)], tinte(cCamino, s + k * 40, 75, 0.06), UP);
                pu = qu; pv = qv;
              }
            };
            rama(Math.PI / 2 + 0.55, 1); rama(Math.PI / 2 - 0.55, 2);
            // el árbol grande en la horqueta, con piedras grandes al pie
            if (ARB > 0) arbol(uc, V_EST + 2.5, 6.5, 2.6, 300 + i);
            for (let j = 0; j < 5; j++) { const a = TAU * j / 5 + 0.3; gema(solido, ico0, P3(uc + Math.cos(a) * 1.4, V_EST + 2.5 + Math.sin(a) * 1.4, 0.15), 0.4, 0.3, 0.35, a, tinte(cPiedra, j + 10 * i, 76)); }
            // el poste con dos tablas en blanco que apuntan a cada vereda (sin letras)
            const pu = uc + 0.2, pv = CW + 1.2;
            caja(solido, pu - 0.07, pu + 0.07, pv - 0.07, pv + 0.07, 0, 2.4, cTronco);
            for (const [sg, h] of [[-1, 2.05], [1, 1.65]]) {
              const a = Math.PI / 2 + sg * 0.55, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]], L = 0.9, H = 0.22;
              const Q = (s, t, hh) => P3(pu + d[0] * s + n[0] * t, pv + d[1] * s + n[1] * t, hh);
              cara(solido, [Q(0.05, -0.04, h - H / 2), Q(L, -0.04, h - H / 2), Q(L, -0.04, h + H / 2), Q(0.05, -0.04, h + H / 2)], cTabBlanca, Dw(n[0], n[1]).map((x) => -x));
              cara(solido, [Q(L, 0.04, h - H / 2), Q(0.05, 0.04, h - H / 2), Q(0.05, 0.04, h + H / 2), Q(L, 0.04, h + H / 2)], cTabBlanca, Dw(n[0], n[1]));
              cara(solido, [Q(L, -0.04, h - H / 2), Q(L + 0.2, 0, h), Q(L + 0.2, 0, h), Q(L, -0.04, h + H / 2)], cTabBlanca.clone().multiplyScalar(0.9), Dw(d[0], d[1]));
              cara(solido, [Q(L, 0.04, h - H / 2), Q(L + 0.2, 0, h), Q(L + 0.2, 0, h), Q(L, 0.04, h + H / 2)], cTabBlanca.clone().multiplyScalar(0.9), Dw(d[0], d[1]));
            }
            // monte entre las veredas y a los lados: arbustos y árboles chicos
            for (let j = 0; j < 26; j++) {
              const su = uc + (hz(j + 40 * i, 77) - 0.5) * (SEPL - 5), sv = 4 + 13 * hz(j + 40 * i, 78), dv = sv - (CW - 0.2), du = Math.abs(su - uc);
              if (Math.abs(du - Math.tan(0.55) * dv) < 1.8 || (du < 3 && sv < V_EST + 5)) continue;   // las veredas y el árbol
              // los árboles chicos, solo detrás de la línea de las estaciones (nunca entre la cámara y un montón) y según `arboles`
              if (j % 5 === 0) { if (sv > V_EST + 1 && hz(j + 40 * i, 96) < ARB) arbol(su, sv, 3.5 + 1.5 * hz(j, 79), 1.3, 400 + j + 40 * i); }
              else if (hz(j + 40 * i, 97) < 0.35 + 0.65 * ARB) { const rr = 0.5 + 0.5 * hz(j, 80); gema(verde, ico1, P3(su, sv, rr * 0.4), rr, rr * 0.7, rr, hz(j, 81) * 6, tinte(cMonte, j, 82)); }
            }
          } else if (tipo === "camino") {
            // el cerro: una loma de tierra y pasto, y el camino que la sube en vueltas
            const HC = 6.5, RU = 9.5, RV = 6.5, VC = V_EST + 3;
            const alt = (u, v) => HC * Math.exp(-(((u - uc) / RU) ** 2 + ((v - VC) / RV) ** 2) * 1.6) - 0.02;
            const nG = 26, mG = 18, du = (2 * RU + 2) / nG, dv = (2 * RV + 3) / mG;
            for (let a = 0; a < nG; a++) for (let b = 0; b < mG; b++) {
              const u0 = uc - RU - 1 + a * du, v0 = VC - RV - 1.5 + b * dv, u1 = u0 + du, v1 = v0 + dv;
              if (v0 < 2.4 || Math.max(alt(u0, v0), alt(u1, v0), alt(u1, v1), alt(u0, v1)) < 0.06) continue;
              const hc = (alt(u0, v0) + alt(u1, v1)) / 2, col = cTierra.clone().lerp(hc > 1.2 ? cCerro : cPasto, Math.min(1, hc / 0.9)).lerp(cMonte, Math.min(1, hc / HC) * 0.35);
              cara(verde, [P3(u0, v0, Math.max(0, alt(u0, v0))), P3(u1, v0, Math.max(0, alt(u1, v0))), P3(u1, v1, Math.max(0, alt(u1, v1))), P3(u0, v1, Math.max(0, alt(u0, v1)))], tinte(col, a * 31 + b, 83, 0.05), UP);
            }
            const VUELTAS = [[uc - SEPL / 2 + 3, 0], [uc - 6.5, 0.6], [uc - 4.5, 3.2], [uc + 4.0, 5.5], [uc + 5.2, 7.5], [uc - 3.8, 9.5], [uc - 4.8, 11.4], [uc + 1.5, 13.4], [uc + 3, 15.5]];
            const lis = []; for (let j = 0; j < VUELTAS.length - 1; j++) for (let s = 0; s < 8; s++) {
              const f = s / 8, A = VUELTAS[j], B = VUELTAS[j + 1], P = VUELTAS[Math.max(0, j - 1)], Q = VUELTAS[Math.min(VUELTAS.length - 1, j + 2)];
              const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
              lis.push([cr(P[0], A[0], B[0], Q[0]), cr(P[1], A[1], B[1], Q[1])]);
            }
            lis.push(VUELTAS[VUELTAS.length - 1]);
            for (let j = 0; j < lis.length - 1; j++) {
              const [au, av] = lis[j], [bu, bv] = lis[j + 1], L = Math.hypot(bu - au, bv - av) || 1, w = 1.0, nu = -(bv - av) / L * w, nv = (bu - au) / L * w;
              const H = (u, v) => Math.max(0, alt(u, v)) + 0.06;
              cara(caminoA, [P3(au - nu, av - nv, H(au - nu, av - nv)), P3(bu - nu, bv - nv, H(bu - nu, bv - nv)), P3(bu + nu, bv + nv, H(bu + nu, bv + nv)), P3(au + nu, av + nv, H(au + nu, av + nv))], tinte(cCamino, j, 84, 0.06), UP);
              if (j % 3 === 0) for (const sg of [-1, 1]) { const qu = au + sg * nu * 1.35, qv = av + sg * nv * 1.35; gema(solido, ico0, P3(qu, qv, H(qu, qv)), 0.18, 0.12, 0.16, j, tinte(cPiedra, j * 2 + sg, 85)); }
            }
            // pinos sobre el cerro (fuera del camino) y piedras
            const lejos = (u, v) => lis.every(([a, b]) => Math.hypot(a - u, b - v) > 1.9);
            for (let j = 0; j < 40; j++) {
              const a = hz(j + 60 * i, 86) * TAU, rr = Math.sqrt(hz(j + 60 * i, 87)), su = uc + Math.cos(a) * RU * rr, sv = VC + Math.sin(a) * RV * rr;
              if (sv < 3.5 || !lejos(su, sv)) continue;
              if (j % 3) { if (sv > V_EST && hz(j + 60 * i, 98) < ARB) pino(P3(su, sv, Math.max(0, alt(su, sv))), 3.2 + 2.2 * hz(j, 88), j + 60 * i); }
              else gema(solido, ico0, P3(su, sv, Math.max(0, alt(su, sv)) + 0.15), 0.5, 0.35, 0.45, a, tinte(cPiedra, j, 89));
            }
          } else if (tipo === "hospital") {
            // el patio de entrada, el edificio de dos plantas con su entrada al centro y un ala baja; genérico
            const a0 = uc - 7.5, a1 = uc + 7.5, b0 = V_EST - 3, b1 = V_EST + 5, H1 = 3.5, H2 = 7.0;
            caja(solido, a0 - 0.2, a1 + 0.2, b0 - 0.2, b1 + 0.2, 0, 0.25, cLosa);
            caja(solido, a0, a1, b0, b1, 0.25, H2, cMuro, cLosa, "snoe");
            caja(solido, a0 - 0.12, a1 + 0.12, b0 - 0.12, b1 + 0.12, H1 - 0.1, H1 + 0.2, cMuro2);    // la losa del primer piso
            caja(solido, a0 - 0.12, a1 + 0.12, b0 - 0.12, b1 + 0.12, H2, H2 + 0.25, cMuro2);
            caja(solido, a0, a1, b0, b0 + 0.18, H2 + 0.25, H2 + 0.85, cMuro2, cMuro2);                // el pretil
            caja(solido, a0, a1, b1 - 0.18, b1, H2 + 0.25, H2 + 0.85, cMuro2, cMuro2);
            caja(solido, a0, a0 + 0.18, b0, b1, H2 + 0.25, H2 + 0.85, cMuro2, cMuro2);
            caja(solido, a1 - 0.18, a1, b0, b1, H2 + 0.25, H2 + 0.85, cMuro2, cMuro2);
            // pilastras y ventanas del frente (dos plantas), y de los lados
            for (let j = 0; j <= 6; j++) { const pu = a0 + j * 15 / 6; caja(solido, pu - 0.18, pu + 0.18, b0 - 0.16, b0, 0.25, H2, cMuro2); }
            for (let j = 0; j < 6; j++) {
              const cu = a0 + (j + 0.5) * 15 / 6;
              if (j !== 2 && j !== 3) ventana(cu - 0.7, cu + 0.7, b0, 1.2, 2.6, -1, 1000 * i + j);
              ventana(cu - 0.7, cu + 0.7, b0, H1 + 0.9, H1 + 2.4, -1, 1000 * i + 20 + j);
            }
            // la entrada: un cuerpo saliente con las puertas de vidrio
            const e0 = uc - 2.2, e1 = uc + 2.2;
            caja(solido, e0, e1, b0 - 1.2, b0, 0.25, H1 - 0.1, cMuro2, cLosa);
            cara(noche ? focos : huecos, [P3(e0 + 0.4, b0 - 1.23, 0.25), P3(e1 - 0.4, b0 - 1.23, 0.25), P3(e1 - 0.4, b0 - 1.23, 2.6), P3(e0 + 0.4, b0 - 1.23, 2.6)], noche ? cLuz.clone().multiplyScalar(0.6) : cVidrio, Dw(0, -1));
            caja(solido, uc - 0.05, uc + 0.05, b0 - 1.28, b0 - 1.2, 0.25, 2.6, cMarco);
            caja(solido, e0 + 0.3, e1 - 0.3, b0 - 1.28, b0 - 1.2, 2.6, 2.72, cMarco);
            if (noche) brillos.push({ P: P3(uc, b0 - 2.2, 1.4), k: 0.9 });
            // el ala baja
            caja(solido, a1, a1 + 4.5, b0 + 1.2, b1 - 0.8, 0.25, H1, cMuro, cLosa);
            caja(solido, a1, a1 + 4.6, b0 + 1.1, b1 - 0.7, H1, H1 + 0.3, cMuro2);
            for (let j = 0; j < 2; j++) ventana(a1 + 0.8 + j * 2, a1 + 1.9 + j * 2, b0 + 1.2, 1.1, 2.4, -1, 1000 * i + 40 + j);
            // los lados: ventanas en el oeste
            for (let j = 0; j < 3; j++) for (let f = 0; f < 2; f++) {
              const cv = b0 + 1.4 + j * 2.4, lit = noche && hz(1000 * i + 60 + j * 2 + f, 50) < 0.7, h0 = f ? H1 + 0.9 : 1.2, h1 = f ? H1 + 2.4 : 2.6;
              cara(lit ? focos : huecos, [P3(a0 - 0.03, cv + 0.7, h0), P3(a0 - 0.03, cv - 0.7, h0), P3(a0 - 0.03, cv - 0.7, h1), P3(a0 - 0.03, cv + 0.7, h1)], lit ? cLuz.clone().multiplyScalar(0.5) : cVidrio, Dw(-1, 0));
            }
            // la azotea: tinacos, un aparato y la caseta de la escalera
            for (let j = 0; j < 2; j++) { const C = P3(a1 - 2 - j * 1.6, b1 - 1.6, H2 + 0.25); tubo(solido, C, [C[0], C[1] + 1.2 * M, C[2]], 0.6 * M0, 14, cLamina.clone().multiplyScalar(0.7)); disco(solido, [C[0], C[1] + 1.2 * M, C[2]], 0.6 * M0, 14, cLamina.clone().multiplyScalar(0.8)); }
            caja(solido, a0 + 1.2, a0 + 3.6, b1 - 3, b1 - 0.8, H2 + 0.25, H2 + 2.4, cMuro2, cLosa);
            caja(solido, uc - 1, uc + 0.6, b0 + 2, b0 + 3, H2 + 0.25, H2 + 1.0, cLamina);
            // dos postes de luz en el patio y arriates con arbustos
            for (const sg of [-1, 1]) {
              const pu = uc + sg * 5.5, pv = b0 - 1.8;
              tubo(solido, P3(pu, pv, 0), P3(pu, pv, 4.2), 0.07, 10, cMarco);
              tubo(solido, P3(pu, pv, 4.2), P3(pu - sg * 0.7, pv, 4.4), 0.05, 8, cMarco);
              gema(noche ? focos : solido, ico1, P3(pu - sg * 0.75, pv, 4.3), 0.18, 0.1, 0.18, 0, noche ? cLuz.clone() : cLamina);
              if (noche) brillos.push({ P: P3(pu - sg * 0.75, pv, 4.2), k: 1.1 });
              caja(solido, uc + sg * 3.2 - 1.2, uc + sg * 3.2 + 1.2, b0 - 2.6, b0 - 1.6, 0, 0.35, cLosa);
              for (let j = 0; j < 3; j++) gema(verde, ico1, P3(uc + sg * 3.2 + (j - 1) * 0.75, b0 - 2.1, 0.6), 0.45, 0.4, 0.4, j, tinte(cMonte, j + (sg > 0 ? 9 : 0), 90));
            }
            // dos árboles detrás de la línea del edificio (no a su lado, donde taparían la fila mirada en diagonal)
            if (hz(700 + i, 99) < ARB) arbol(a0 - 2.5, b1 + 1.5, 5, 1.8, 700 + i);
            if (hz(720 + i, 99) < ARB) arbol(a1 + 2.5, b1 + 1.8, 4.5, 1.6, 720 + i);
          }
        });
        ST = null; M = M0; RS = KS;
        // el fondo: lomas bajas detrás de toda la fila (genéricas), a la escala de las estaciones
        for (let j = 0; j < Math.round((U1 - U0) / (7 * KS)); j++) {
          const su = U0 + 3 * KS + j * 7 * KS + 2 * KS * hz(j, 91), rr = 5 + 3 * hz(j, 92);
          gema(verde, ico1, P3(su, V1 - 4 * KS, 0), rr, 2 + 2.5 * hz(j, 93), 3.5, hz(j, 94), tinte(cCerro, j, 95));
        }
        RS = 1;

        poner(suelo, { desfase: 2, textura: 0.4 }, 2);
        poner(caminoA, { desfase: 3, textura: 0.5 }, 3);
        poner(solido, {}, 3); poner(lamina, {}, 3); poner(verde, {}, 3);
        poner(huecos, { desfase: 2 }, 4);
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = 1.7;

        // ================= el brillo de las luces de noche y el humo del fogón
        const uPx = { value: 1 }, uT = { value: 0 };
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length * 2);
          brillos.forEach((b, j) => { pos.set(b.P, j * 3); fa[j * 2] = hz(j, 140); fa[j * 2 + 1] = b.k; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.0 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute vec2 aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 40.0); vA = aF.y * (0.9 + 0.06 * sin(uT * 3.1 + aF.x * 40.0) + 0.04 * sin(uT * 1.7 + aF.x * 17.0)); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const m = new THREE.Points(g, mB); m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
        }
        if (humos.length) {
          const NPh = 9, g = new THREE.BufferGeometry(), pos = new Float32Array(humos.length * NPh * 3), fa = new Float32Array(humos.length * NPh * 2);
          humos.forEach((h, j) => { for (let q = 0; q < NPh; q++) { pos.set(h.P, (j * NPh + q) * 3); fa[(j * NPh + q) * 2] = h.f; fa[(j * NPh + q) * 2 + 1] = q / NPh; } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const vi = D2(Math.cos(2.2), Math.sin(2.2));
          const mH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M0 * KS }, uV: { value: new THREE.Vector2(vi[0], -vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.14 : 0.38 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / 7.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 4.0, a * 6.5, uV.y * a * a * 4.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.4 + 2.2 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 70.0); vA = (1.0 - a) * smoothstep(0.0, 0.12, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mH); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
        }

        // ================= los montones: COLS de ancho, de la orilla del camino hacia la cámara; una figura por caso
        const mon = p.conteos.map((n, i) => {
          const pos = [];
          for (let j = 0; j < n; j++) {
            const fila = Math.floor(j / COLS), enFila = Math.min(COLS, n - fila * COLS), c = j % COLS;
            const u = US[i] + (c - (enFila - 1) / 2) * PF + (hz(j + 3000 * i, 101) - 0.5) * 0.14 * TF;
            const v = V_MON - fila * PF - PF / 2 + (hz(j + 3000 * i, 102) - 0.5) * 0.14 * TF;
            const a = (hz(j + 3000 * i, 103) - 0.5) * 0.5;
            const [x, y] = W2(u, v), [dx, dy] = D2(Math.sin(a), -Math.cos(a));
            pos.push({ x, y, dx, dy });
          }
          // cada figura es una MUJER (las muertes maternas): un solo tono, la falda un poco más oscura para que se lea la silueta
          const op = (tn) => { const t2 = tn.clone().multiplyScalar(0.3);
            return { tamano: K * TF, orden: 6, semilla: (p.semilla * 17 + i * 31 + np * 7) % 997, pose: "de_pie", color: () => tn, color2: () => t2, luces: false }; };
          const fl = n ? ctx.flota("mujer", n, op(cFig)) : null;
          const flA = n ? ctx.flota("mujer", n, op(cAcento)) : null;
          const t0 = p.llenan && p.llenan[i] !== undefined && p.llenan[i] !== null ? p.llenan[i] : null;
          return { n, pos, fl, flA, t0 };
        });
        return { id: p.id, M: M0, mats, uPx, uT, mon, dur: p.llenado_s, destaca: p.destaca, TF };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.1 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const el = {};
        for (const e of ctx.cuadro.elementos[s.id] || []) el[e.i] = Math.max(el[e.i] || 0, e.k);
        s.mon.forEach((m, i) => {
          if (!m.n) return;
          const acento = s.destaca === i + 1 || (el[i] || 0) > 0.5;
          for (let j = 0; j < m.n; j++) {
            let k = 1, lev = 0;
            if (m.t0 !== null) {
              const tj = m.t0 + s.dur * (m.n > 1 ? j / (m.n - 1) : 0) * 0.9;
              const u = clamp((t - tj) / 0.35, 0, 1);
              k = ctx.suave(0, 1, u); lev = 0.7 * s.TF * (1 - u) * (1 - u);
            }
            const q = m.pos[j], o = lev > 0 ? { lev } : null;
            m.fl.poner(j, q.x, q.y, q.dx, q.dy, acento ? 0 : k, 0, 0, o);
            m.flA.poner(j, q.x, q.y, q.dx, q.dy, acento ? k : 0, 0, 0, o);
          }
          m.fl.listo(); m.flA.listo();
        });
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
