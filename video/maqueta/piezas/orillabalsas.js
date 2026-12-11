// Pieza «orillabalsas» (ficha: orillabalsas.json; reglas: scripts/maqueta_tipos/orillabalsas.py): las dos orillas de un río
// fronterizo genérico, ancho y café, SIN puente, rótulos, banderas ni uniformes, y las balsas de tablas sobre cámaras de
// llanta que lo cruzan. Centrada en `lugar` (el medio del río) y orientada por `rumbo` (u: de la salida a la llegada; v: a
// su izquierda; el agua corre hacia +v). Todo en METROS × `tamano`. Sin lugar real, sin texto, sin personas reales.
// - EL RÍO: agua turbia café verdosa con su tono por hondura, manchas que serpentean y vetas curvas y cortas de limo que
//   bajan (posición = función de t); nada de líneas rectas.
// - LAS ORILLAS: rampa de lodo con charcos, huellas, piedras y palos varados; cañas y zacate en el borde; matorral, monte y
//   árboles tierra adentro; los senderos pisoteados de cada embarcadero al camino que entra al monte.
// - LAS BALSAS: ocho tablas sobre travesaños amarrados a DOS cámaras de llanta negras, con sacos de asiento y bultos; con su estela corta y curva; cruzan, atracan,
//   la gente baja, el balsero pasa al otro extremo y vuelven vacías; en la salida sube la siguiente tanda.
// - EL BALSERO: de pie en la balsa con su vara que se clava en el fondo y empuja (`impulso: vara`), o en el agua a la cintura
//   empujando por detrás (`impulso: a_pie`), o de pie atrás con un REMO largo de pala que entra al agua por un costado en
//   paladas: la pala barre de adelante hacia atrás dentro del agua, sale, vuelve por el aire y salpica al entrar y al salir
//   (`impulso: remo`; nunca toca el fondo).
// - LA GENTE (con mochila): espera en la orilla de salida, baja a la balsa, cruza sentada, baja en la llegada, sube la orilla
//   y se pierde en el monte; en la ribera de llegada, bultos, gente que descansa o anda y vendedores bajo un toldo. Con
//   `personajes` (por defecto) es gente de la biblioteca design/personajes/: los que cruzan y esperan, migrante_joven,
//   migrante_mujer y migrante_mayor; los balseros, pescador y campesino; los vendedores, vendedor_ambulante y
//   vendedora_mercado (repartidos por la semilla). Con `personajes: false`, `persona` con su mochila, como antes.
// - DE NOCHE (ES.noche): el foco del toldo y los faroles de los embarcaderos, con su charco de luz y su reflejo en el agua.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin).
(function (MAQ) {
  const HA = 0.1, HB = 1.4, SL = 7, LV = 320, UT = 180;
  const DU = 2.0, DV = 1.2, RT = 0.82, HT = 0.32, HDK = HA + 0.04 + HT + 0.1;   // la balsa: medio largo, medio ancho, cámara (radio, tubo), cubierta
  const CAM = [-1.08, 1.08];                                                 // dónde va cada una de las dos cámaras
  const DOCK = 2.3, UB = 1.65, TAU = 2 * Math.PI;
  const SEATS = [[-1.0, 0.6], [-1.0, -0.6], [0.1, 0.6], [0.1, -0.6], [1.2, 0.6], [1.2, -0.6]];
  const hOrilla = (d) => {
    if (d <= -1.5) return HA - 0.3;
    if (d <= 0) return HA - 0.3 + 0.33 * (d + 1.5) / 1.5;
    if (d <= 2.5) return HA + 0.03 + 0.19 * d / 2.5;
    if (d <= SL) { const s = (d - 2.5) / (SL - 2.5); return HA + 0.22 + (HB - HA - 0.22) * s * s * (3 - 2 * s); }
    return HB;
  };
  const fr = (x) => x - Math.floor(x);
  const suave = (f) => f * f * (3 - 2 * f);
  // una polilínea [[u, v], …] con su largo acumulado; en(s) → [u, v, du, dv]
  const linea = (pts) => {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, L, largo: L[L.length - 1], en(s) {
      s = Math.max(0, Math.min(this.largo, s));
      let i = 1; while (i < pts.length - 1 && L[i] < s) i++;
      const a = pts[i - 1], b = pts[i], l = (L[i] - L[i - 1]) || 1, f = (s - L[i - 1]) / l, du = (b[0] - a[0]) / l, dv = (b[1] - a[1]) / l;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, du, dv];
    } };
  };
  const distLinea = (u, v, pts) => {
    let m = 1e9;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const f = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / l2));
      m = Math.min(m, Math.hypot(u - ax - f * dx, v - ay - f * dy));
    }
    return m;
  };

  MAQ.PIEZAS.orillabalsas = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cTierraM = lin(COL.tierra_media), cTierraA = lin(COL.tierra_alta);
      // el río: café verdoso, turbio (tierra alta y media con un poco de verde; nada de gris ni de azul)
      const cRio = cTierraA.clone().lerp(cTierraM, 0.42).lerp(tonos.verde, 0.2).multiplyScalar(oscuro ? 0.72 : 0.86);
      const cRioH = cRio.clone().lerp(tonos.verde, 0.1).multiplyScalar(0.8), cRioB = cRio.clone().lerp(cTierraM, 0.32);
      const cRioV = cRio.clone().lerp(tonos.verde, 0.3).multiplyScalar(0.92), cRioL = cRio.clone().lerp(cTierraM, 0.45).multiplyScalar(1.06);
      const cVeta = cTierraM.clone().lerp(tonos.arena, 0.5);   // el limo que la corriente arrastra (se suma al agua)
      const cLodo = cTierraM.clone().lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.85 : 0.82), cLodoM = cLodo.clone().multiplyScalar(0.68).lerp(cRio, 0.2);
      const cHuella = cLodoM.clone().multiplyScalar(0.78), cCharco = cRio.clone().lerp(tonos.agua, 0.2).multiplyScalar(0.9);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.45), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.2);
      const cZacate = tonos.verde.clone().lerp(tonos.arena, 0.3), cZacateP = tonos.arena.clone().lerp(tonos.verde, 0.3).multiplyScalar(1.05);
      const cCana = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(0.9), cCanaP = tonos.arena.clone().lerp(cTierraA, 0.3);
      const cHoja = tonos.verde.clone().multiplyScalar(0.72), cHoja2 = tonos.verde.clone().lerp(cTierraM, 0.22).multiplyScalar(0.8), cMata = tonos.verde.clone().multiplyScalar(0.6);
      const cTronco = cTierraA.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cCamino = tonos.calle.clone().lerp(tonos.arena, 0.35).lerp(cTierraM, 0.25);
      const cMadera = cTierraA.clone().lerp(cTierraM, 0.55).multiplyScalar(oscuro ? 0.78 : 0.95), cMaderaO = cMadera.clone().multiplyScalar(0.64), cMaderaC = cMadera.clone().lerp(tonos.arena, 0.4);
      const cPalo = cTierraA.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.75);
      const cLlanta = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.6 : 0.3), cLlantaB = cLlanta.clone().lerp(tonos.muro, 0.12);
      const cSoga = tonos.arena.clone().lerp(cTierraA, 0.4).multiplyScalar(0.85);
      const cSaco = tonos.arena.clone().lerp(tonos.muro, 0.3).multiplyScalar(0.92), cSaco2 = tonos.arena.clone().lerp(cTierraA, 0.25);
      const cNylon = tonos.secundario.clone().lerp(tonos.muro, 0.3), cNylon2 = tonos.medio.clone().lerp(tonos.muro, 0.35).multiplyScalar(0.85);
      const cCaja = cTierraA.clone().lerp(tonos.arena, 0.55);
      const cLona = tonos.secundario.clone().lerp(tonos.muro, 0.2), cLonaO = cLona.clone().multiplyScalar(0.72);
      const cMesa = cMadera.clone().lerp(tonos.muro, 0.25), cPlast = tonos.muro.clone().lerp(tonos.secundario, 0.25);
      const cBot = [tonos.bien.clone().lerp(tonos.muro, 0.3), tonos.medio.clone().lerp(tonos.muro, 0.3), tonos.mal.clone().lerp(tonos.muro, 0.3), tonos.agua.clone().lerp(tonos.muro, 0.4)];
      const cPiedra = tonos.arena.clone().lerp(tonos.asfalto, 0.4);
      const cMoch = tonos.secundario.clone().lerp(tonos.asfalto, 0.45), cMochO = cMoch.clone().multiplyScalar(0.7);
      const cLuz = lin(COL.luces), cBrillo = tonos.arena.clone().lerp(lin(COL.costa), 0.5), cMetal = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.8 : 0.45);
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
          if ((k === 0 && op.sinTope) || (k === 5 && !op.fondo)) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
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
      // una cámara de llanta acostada (toro) en ejes locales
      const toro = (acc, cx, cy, cz, R, r, nT, nR, col, colB) => {
        for (let i = 0; i < nT; i++) for (let j = 0; j < nR; j++) {
          const a0 = TAU * i / nT, a1 = TAU * (i + 1) / nT, b0 = TAU * j / nR, b1 = TAU * (j + 1) / nR;
          const P = (a, b) => [cx + (R + r * Math.cos(b)) * Math.cos(a), cy + r * Math.sin(b), cz + (R + r * Math.cos(b)) * Math.sin(a)];
          const am = (a0 + a1) / 2, bm = (b0 + b1) / 2, n = [Math.cos(bm) * Math.cos(am), Math.sin(bm), Math.cos(bm) * Math.sin(am)];
          cara(acc, [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)], j === 2 || j === 3 ? colB : col, n);
        }
      };
      const XL = (x, y, z) => [x, y, z];
      const nueva = () => malla.nueva();

      // ---- las piezas que comparten todas: la balsa (por tamaño de tanda), la vara, la estela, el humo de luz
      const geoBalsa = (NPB, semB) => {
        const a = nueva();
        // dos cámaras de llanta grandes (negras, a medio hundir), una bajo cada mitad: se asoman por las puntas y los lados
        for (const cu of CAM) toro(a, cu, HA + 0.04, 0, RT, HT, 28, 10, cLlanta, cLlantaB);
        // los travesaños (de lado a lado) que montan sobre las cámaras, y las amarras de soga que abrazan cada cámara
        const y0 = HA + 0.04 + HT - 0.04;
        for (const x of [-1.8, CAM[0], 0, CAM[1], 1.8]) bx(a, XL, x - 0.07, x + 0.07, y0, y0 + 0.1, -DV + 0.04, DV - 0.04, cMaderaO);
        for (const cu of CAM) for (const z of [-0.78, 0.78]) for (const s of [-1, 1]) {
          const xr = cu + s * (RT + HT * 0.55);
          bx(a, XL, xr - 0.035, xr + 0.035, HA - 0.05, y0 + 0.12, z - 0.06, z + 0.06, cSoga);
        }
        // ocho tablas a lo largo, con su rendija, su tono y su largo
        const TB = 8, GAP = 0.035, WB = (2 * DV - (TB - 1) * GAP) / TB;
        for (let i = 0; i < TB; i++) {
          const z0 = -DV + i * (WB + GAP), c = cMadera.clone().multiplyScalar(0.8 + 0.28 * hash(semB + i, 4));
          const d0 = 0.08 * hash(semB + i, 3), d1 = 0.08 * hash(semB + i, 5);
          bx(a, XL, -DU - d0, DU + d1, y0 + 0.1, HDK, z0, z0 + WB, c, { tope: c.clone().lerp(cMaderaC, 0.25) });
          // los clavos: una veta oscura sobre cada travesaño
          for (const x of [-1.8, 0, 1.8]) bx(a, XL, x - 0.03, x + 0.03, HDK, HDK + 0.008, z0 + 0.05, z0 + WB - 0.05, c.clone().multiplyScalar(0.62));
        }
        // las tablas de borde en las puntas
        for (const s of [-1, 1]) bx(a, XL, s > 0 ? DU - 0.12 : -DU, s > 0 ? DU : -DU + 0.12, HDK, HDK + 0.14, -DV, DV, cMaderaO);
        // los asientos: sacos llenos (la gente se sienta en ellos) y dos bultos atrás
        for (let k = 0; k < NPB; k++) {
          const [su, sv] = SEATS[k], c = (k % 2 ? cSaco : cSaco2).clone().multiplyScalar(0.92 + 0.12 * hash(semB + k, 6));
          bx(a, XL, su - 0.3, su + 0.16, HDK, HDK + 0.42, -sv - 0.24, -sv + 0.24, c, { tope: c.clone().multiplyScalar(1.08) });
          bx(a, XL, su - 0.31, su + 0.17, HDK + 0.3, HDK + 0.34, -sv - 0.25, -sv + 0.25, c.clone().multiplyScalar(0.8));
        }
        for (const z of [-0.98, 0.98]) {
          bx(a, XL, -1.95, -1.6, HDK, HDK + 0.32, z - 0.2, z + 0.2, z > 0 ? cNylon : cCaja, { tope: (z > 0 ? cNylon : cCaja).clone().multiplyScalar(1.1) });
          bx(a, XL, -1.96, -1.59, HDK + 0.12, HDK + 0.16, z - 0.21, z + 0.21, cSoga);
        }
        return malla.geometria(a);
      };
      // el remo largo (m, ejes propios: el puño en el origen, la caña hacia +y): puño en T, caña de 3.7 m, cuello y pala
      // ancha de tabla con su refuerzo; el balsero lo toma por el puño y la pala entra al agua por el costado
      const geoRemo = (() => { const a = nueva(), cP = cPalo.clone().multiplyScalar(1.12), cPa = cMadera.clone().multiplyScalar(0.92);
        tubo(a, [0, -0.35, 0], [0, 2.95, 0], 0.03, 12, cP, cP);
        bx(a, XL, -0.13, 0.13, -0.38, -0.33, -0.025, 0.025, cPalo);                    // el puño en T
        bx(a, XL, -0.05, 0.05, 2.85, 3.05, -0.03, 0.03, cPa.clone().multiplyScalar(0.8)); // el cuello
        bx(a, XL, -0.16, 0.16, 3.0, 3.8, -0.02, 0.02, cPa, { tope: cPa.clone().multiplyScalar(1.1), fondo: true }); // la pala
        bx(a, XL, -0.025, 0.025, 2.95, 3.55, -0.03, 0.03, cPa.clone().multiplyScalar(0.7)); // la costilla de la pala
        for (const y of [0.6, 1.4]) bx(a, XL, -0.035, 0.035, y, y + 0.08, -0.035, 0.035, cSoga);  // amarras de agarre
        return malla.geometria(a); })();
      // la salpicadura de la palada: un anillo de espuma chato sobre el agua (aditivo; crece y se apaga con la escala)
      const geoSalpica = (() => { const a = nueva(), cE = cVeta.clone().lerp(cBrillo, 0.7), n = 16;
        const pon = (x, z, k) => { a.pos.push(x, 0.035, z); a.col.push(cE.r * k, cE.g * k, cE.b * k); };
        const q = a.pos.length / 3;
        for (let i = 0; i <= n; i++) { const g = TAU * i / n; pon(0.35 * Math.cos(g), 0.35 * Math.sin(g), 0.05); pon(0.75 * Math.cos(g), 0.75 * Math.sin(g), 0.22); pon(1.0 * Math.cos(g), 1.0 * Math.sin(g), 0); }
        for (let i = 0; i < n; i++) { const r0 = q + i * 3; a.idx.push(r0, r0 + 3, r0 + 4, r0, r0 + 4, r0 + 1, r0 + 1, r0 + 4, r0 + 5, r0 + 1, r0 + 5, r0 + 2); }
        return malla.geometria(a); })();
      const geoVara = (() => { const a = nueva(); tubo(a, [0, 0, 0], [0, 1, 0], 0.035, 8, cPalo, cPalo); return malla.geometria(a); })();
      // la estela: dos brazos cortos y curvos que se abren detrás de la balsa (se afinan y se apagan), espuma revuelta en la
      // popa y una ola chica en la proa; en ejes de la balsa (x hacia donde va), sobre el agua
      const geoEstela = (() => { const a = nueva(), cE = cVeta.clone().lerp(cBrillo, 0.5), NS = 10;
        const pon = (x, z, k) => { a.pos.push(x, 0.03, z); a.col.push(cE.r * k, cE.g * k, cE.b * k); };
        for (const s of [-1, 1]) {
          const q0 = a.pos.length / 3;
          for (let i = 0; i <= NS; i++) {
            const f = i / NS, x = -1.9 - 3.6 * f, z = s * (0.95 + 1.5 * f * f + 0.25 * Math.sin(Math.PI * f)), w = 0.28 * (1 - 0.8 * f), dx = -3.6, dz = s * (3 * f + 0.25 * Math.PI * Math.cos(Math.PI * f)), n = Math.hypot(dx, dz);
            const k = 0.34 * Math.pow(1 - f, 1.4) * Math.min(1, f * 6 + 0.3);
            pon(x - w * dz / n, z + w * dx / n, k); pon(x + w * dz / n, z - w * dx / n, k);
          }
          for (let i = 0; i < NS; i++) { const q = q0 + i * 2; a.idx.push(q, q + 2, q + 3, q, q + 3, q + 1); }
        }
        { // la espuma de la popa: un abanico revuelto
          const q = a.pos.length / 3, n = 14; pon(-2.1, 0, 0.3);
          for (let i = 0; i <= n; i++) { const g = Math.PI * (0.5 + i / n), R = 1.4 + 0.35 * Math.sin(i * 2.3); pon(-2.1 + R * Math.cos(g) * 1.2, R * Math.sin(g) * 0.85, 0); }
          for (let i = 0; i < n; i++) a.idx.push(q, q + 1 + i, q + 2 + i);
        }
        { // la ola de la proa: una media luna
          const q = a.pos.length / 3, n = 10;
          for (let i = 0; i <= n; i++) { const g = -Math.PI / 2 + Math.PI * i / n, k = 0.26 * Math.sin(Math.PI * i / n); pon(2.15 + 0.35 * Math.cos(g), 1.25 * Math.sin(g), k); pon(2.15 + 0.75 * Math.cos(g), 1.55 * Math.sin(g), 0); }
          for (let i = 0; i < n; i++) { const r0 = q + i * 2; a.idx.push(r0, r0 + 2, r0 + 3, r0, r0 + 3, r0 + 1); }
        }
        return malla.geometria(a); })();

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const XW = (x, y, z) => E(x, z, y);
        const cw = (acc, u0, u1, v0, v1, h0, h1, col, op) => bx(acc, XW, u0, u1, h0, h1, v0, v1, col, op);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0), q0 = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, P = E(uu, vv, hf(uu, vv)), c = colf(uu, vv);
            acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        const W2 = p.ancho_rio_m / 2, NB = clamp(p.balsas | 0, 1, 6), NPB = clamp(p.por_balsa | 0, 1, 6);
        const C = clamp(+p.ciclo_s || 14, 6, 30), D = clamp(0.4 * C, 6, 9), P = 2 * C + 2 * D;
        const VJ = Array.from({ length: NB }, (_, j) => (j - (NB - 1) / 2) * 10), VL = 5 * (NB - 1);
        const Hg = (u) => hOrilla(Math.abs(u) - W2);
        const APIE = p.impulso === "a_pie", REMO = p.impulso === "remo", CONB = p.balseros !== false;
        const rema = new Array(NB).fill(false);   // en este cuadro: quién va remando (lo pone `en` desde t, antes de la pose)
        const suelo = nueva(), agua = nueva(), solido = nueva(), plantas = nueva(), pasto = nueva();
        // los senderos (u, v): de la llegada tierra adentro y de tierra adentro a la salida
        const SUB = [[W2 + 0.5, 0], [W2 + 9, 0], [W2 + 18, 3], [W2 + 31, 1], [W2 + 60, -6], [W2 + 100, 4], [W2 + UT - 5, 0]];
        const BAJ = [[-W2 - UT + 5, 0], [-W2 - 70, 5], [-W2 - 34, 0], [-W2 - 22, -2], [-W2 - 12, 0], [-W2 - 0.5, 0]];
        const TU = W2 + 13, TV = -(VL + 13);     // el toldo de los vendedores
        // lo que se deja libre de matorral: los embarcaderos, el toldo y los senderos
        const libre = (u, v) => {
          const d = Math.abs(u) - W2;
          if (u > 0 && d < 21 && v > -(VL + 19) && v < VL + 12) return false;
          if (u < 0 && d < 17 && Math.abs(v) < VL + 9) return false;
          return Math.min(distLinea(u, v, SUB), distLinea(u, v, BAJ)) > 2.6;
        };

        // ================= el río: agua turbia, más oscura al centro, más clara y lodosa en la orilla
        losa(agua, -W2 - 1.2, W2 + 1.2, -LV, LV, 2.5, 5, () => HA, (u, v) => {
          // manchas largas que siguen la corriente y serpentean (un tono más verde, otro más limoso), sin líneas rectas
          const f = clamp(1 - Math.abs(u) / W2, 0, 1), um = u + 6 * Math.sin(v / 37 + 1.3) + 3 * Math.sin(v / 13);
          const n = ruido(um, v * 0.35, 24, 3), nv = ruido(um * 1.3, v * 0.25, 18, 9), nl = ruido(um, v * 0.5, 11, 10);
          return cRioB.clone().lerp(cRio, clamp(f * 3, 0, 1)).lerp(cRioH, clamp(f - 0.4, 0, 1) * 1.2)
            .lerp(cRioV, clamp((nv - 0.45) * 1.6, 0, 0.55)).lerp(cRioL, clamp((nl - 0.55) * 1.8, 0, 0.45)).multiplyScalar(0.92 + 0.12 * n);
        });
        // ================= las orillas: la rampa de lodo (mojado abajo, seco y con zacate arriba) y la tierra
        for (const s of [-1, 1]) {
          const u0 = s > 0 ? W2 - 1.6 : -W2 - SL, u1 = s > 0 ? W2 + SL : -W2 + 1.6;
          losa(suelo, u0, u1, -LV, LV, 0.8, 3, (u) => Hg(u), (u, v) => {
            const d = Math.abs(u) - W2, n = ruido(u, v, 5, 5 + s);
            return cLodoM.clone().lerp(cLodo, clamp((d + 0.3) / 3, 0, 1)).lerp(cPasto, clamp((d - 4.5) / 2.5, 0, 1) * (0.5 + 0.5 * ruido(u, v, 9, 6))).multiplyScalar(0.9 + 0.14 * n);
          });
          const t0 = s > 0 ? W2 + SL : -W2 - UT, t1 = s > 0 ? W2 + UT : -W2 - SL;
          losa(suelo, t0, t1, -LV, LV, 6, 8, () => HB, (u, v) => cPasto.clone().lerp(cPasto2, ruido(u, v, 35, 7 + s)).lerp(cLodo, clamp(1 - (Math.abs(u) - W2 - SL) / 6, 0, 1) * 0.35).multiplyScalar(0.9 + 0.12 * ruido(u, v, 8, 8)));
        }
        // los senderos pisoteados (tiras de tierra que siguen el relieve) y los trillos de cada embarcadero
        const tira = (pts, ancho, col, k0, hO = 0.04) => {
          for (let i = 1; i < pts.length; i++) {
            const [a0, b0] = pts[i - 1], [a1, b1] = pts[i], L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.ceil(L / 1.5));
            const nu = -(b1 - b0) / (L || 1), nv = (a1 - a0) / (L || 1);
            for (let j = 0; j < n; j++) {
              const f0 = j / n, f1 = (j + 1) / n, P0 = [a0 + (a1 - a0) * f0, b0 + (b1 - b0) * f0], P1 = [a0 + (a1 - a0) * f1, b0 + (b1 - b0) * f1];
              const w0 = ancho * (0.85 + 0.3 * hz(k0 + i * 97 + j, 20)), w1 = ancho * (0.85 + 0.3 * hz(k0 + i * 97 + j + 1, 20));
              const c = col.clone().multiplyScalar(0.93 + 0.08 * hz(k0 + i * 97 + j, 21));
              quad(suelo, [[P0[0] - nu * w0 / 2, P0[1] - nv * w0 / 2, Hg(P0[0] - nu * w0 / 2) + hO], [P1[0] - nu * w1 / 2, P1[1] - nv * w1 / 2, Hg(P1[0] - nu * w1 / 2) + hO],
                [P1[0] + nu * w1 / 2, P1[1] + nv * w1 / 2, Hg(P1[0] + nu * w1 / 2) + hO], [P0[0] + nu * w0 / 2, P0[1] + nv * w0 / 2, Hg(P0[0] + nu * w0 / 2) + hO]], c);
            }
          }
        };
        tira(SUB, 2.4, cCamino, 100); tira(BAJ, 2.4, cCamino, 300);
        VJ.forEach((vj, j) => { if (Math.abs(vj) < 1) return; tira([[W2 + 0.2, vj], [W2 + 4.5, vj * 0.7], [W2 + 9, 0]], 1.6, cHuella, 500 + j * 31, 0.03); tira([[-W2 - 0.2, vj], [-W2 - 5, vj * 0.8], [-W2 - 12, 0]], 1.6, cHuella, 700 + j * 31, 0.03); });
        // huellas, charcos, piedras y palos varados en el lodo
        for (const s of [-1, 1]) {
          for (let i = 0; i < 160; i++) {
            const d = 0.3 + 4.5 * hz(i, 30 + s), v = (hz(i, 32 + s) - 0.5) * (2 * VL + 26), u = s * (W2 + d), a = TAU * hz(i, 34), l = 0.14, w = 0.06;
            const c = Math.cos(a), sn = Math.sin(a), h = Hg(u) + 0.045;
            quad(suelo, [[u - c * l - sn * w, v - sn * l + c * w, h], [u + c * l - sn * w, v + sn * l + c * w, h], [u + c * l + sn * w, v + sn * l - c * w, h], [u - c * l + sn * w, v - sn * l - c * w, h]], cHuella.clone().multiplyScalar(0.85));
          }
          for (let i = 0; i < 14; i++) {
            const d = 0.4 + 2.0 * hz(i, 40 + s), v = (hz(i, 42 + s) - 0.5) * 2 * (VL + 40), u = s * (W2 + d), R = 0.6 + 1.6 * hz(i, 44), n = 14, h = Hg(u) + 0.05;
            const q = suelo.pos.length / 3, C0 = E(u, v, h), cc = cCharco.clone().multiplyScalar(0.92 + 0.1 * hz(i, 45)), l = sombra(0, 1, 0);
            suelo.pos.push(...C0); suelo.col.push(cc.r * l, cc.g * l, cc.b * l);
            for (let k = 0; k < n; k++) { const a = TAU * k / n, rr = R * (0.75 + 0.35 * hz(i * 31 + k, 46)), Pk = E(u + rr * 0.6 * Math.cos(a), v + rr * Math.sin(a), h); suelo.pos.push(...Pk); suelo.col.push(cc.r * l, cc.g * l, cc.b * l); }
            for (let k = 0; k < n; k++) suelo.idx.push(q, q + 1 + k, q + 1 + ((k + 1) % n));
          }
          for (let i = 0; i < 70; i++) {
            const d = -0.4 + 6 * hz(i, 50 + s), v = (hz(i, 52 + s) - 0.5) * 2 * 160, u = s * (W2 + d), rr = 0.15 + 0.35 * hz(i, 54);
            gema(solido, E(u, v, Hg(u) + rr * 0.3), rr * M, rr * 0.5 * M, rr * 0.8 * M, TAU * hz(i, 55), cPiedra.clone().multiplyScalar(0.8 + 0.3 * hz(i, 56)));
          }
          for (let i = 0; i < 7; i++) {
            let v = (hz(i, 60 + s) - 0.5) * 2 * 140; if (Math.abs(v) < VL + 22) v += (v < 0 ? -1 : 1) * (VL + 24);
            const d = 0.6 + 2.2 * hz(i, 62), u = s * (W2 + d), a = TAU * hz(i, 63), L = 2.5 + 3 * hz(i, 64), h = Hg(u) + 0.12;
            twu(solido, u - Math.cos(a) * L / 2 * 0.3, v - Math.sin(a) * L / 2, h, u + Math.cos(a) * L / 2 * 0.3, v + Math.sin(a) * L / 2, h + 0.05, 0.13 + 0.06 * hz(i, 65), 8, cTronco.clone().lerp(tonos.arena, 0.3), cMaderaC);
          }
        }

        // ================= el matorral: cañas en el borde del agua, zacate en la rampa, matas y monte con árboles
        const mata = (acc, u, v, h, R, k) => { const nc = 2 + Math.floor(2 * hz(k, 70));
          for (let c = 0; c < nc; c++) { const a = TAU * hz(k * 7 + c, 71), dd = R * 0.5 * hz(k * 7 + c, 72), rr = R * (0.6 + 0.4 * hz(k * 7 + c, 73));
            gema(acc, E(u + dd * Math.cos(a), v + dd * Math.sin(a), h + rr * 0.55), rr * M, rr * 0.75 * M, rr * M, hz(k * 7 + c, 74) * TAU, (hz(k, 75) < 0.5 ? cMata : cHoja2).clone().multiplyScalar(0.8 + 0.3 * hz(k * 7 + c, 76)), R > 0.9); } };
        const arbol = (u, v, h0, alto, k) => {
          twu(plantas, u, v, h0, u, v, h0 + alto * 0.5, 0.06 * alto * 0.5 + 0.1, 8, cTronco, null);
          const nc = 2 + Math.floor(3 * hz(k, 80));
          for (let c = 0; c < nc; c++) { const a = TAU * hz(k * 5 + c, 81), dd = alto * 0.14 * hz(k * 5 + c, 82), rr = alto * (0.24 + 0.1 * hz(k * 5 + c, 83));
            gema(plantas, E(u + dd * Math.cos(a), v + dd * Math.sin(a), h0 + alto * (0.6 + 0.16 * hz(k * 5 + c, 84))), rr * M, rr * 0.75 * M, rr * M, hz(k * 5 + c, 85) * TAU, (hz(k, 86) < 0.5 ? cHoja : cHoja2).clone().multiplyScalar(0.8 + 0.3 * hz(k * 5 + c, 87)), true); }
        };
        const manojo = (u, v, h0, alto, nb, k, cb, ct) => {
          for (let b = 0; b < nb; b++) {
            const a = TAU * hz(k * 13 + b, 90), dd = 0.3 * hz(k * 13 + b, 91), uu = u + dd * Math.cos(a), vv = v + dd * Math.sin(a);
            const inc = 0.3 * alto * hz(k * 13 + b, 92), ia = TAU * hz(k * 13 + b, 93), hh = alto * (0.65 + 0.4 * hz(k * 13 + b, 94)), w = 0.06;
            const tu = uu + inc * Math.cos(ia), tv = vv + inc * Math.sin(ia), c0 = cb.clone().multiplyScalar(0.8 + 0.25 * hz(k * 13 + b, 95));
            const P = [E(uu - w * Math.sin(ia), vv + w * Math.cos(ia), h0), E(uu + w * Math.sin(ia), vv - w * Math.cos(ia), h0), E(tu, tv, h0 + hh)];
            const q = pasto.pos.length / 3;
            for (let j = 0; j < 3; j++) { const c = j < 2 ? c0 : ct; pasto.pos.push(P[j][0], P[j][1], P[j][2]); pasto.col.push(c.r * 0.92, c.g * 0.92, c.b * 0.92); }
            pasto.idx.push(q, q + 1, q + 2);
          }
        };
        for (const s of [-1, 1]) {
          // cañas y zacate alto en la orilla (fuera de los embarcaderos)
          for (let i = 0; i < 420; i++) {
            const d = -0.6 + 9 * Math.pow(hz(i, 100 + s), 1.3), v = (hz(i, 102 + s) - 0.5) * 2 * 230, u = s * (W2 + d);
            if (!libre(u, v) || ruido(u, v, 12, 104 + s) < 0.35) continue;
            const cana = d < 2.5 && hz(i, 105) < 0.6;
            manojo(u, v, Math.max(Hg(u), HA), cana ? 2.4 + 1.6 * hz(i, 106) : 0.7 + 0.6 * hz(i, 106), cana ? 9 : 7, i * 3 + (s > 0 ? 1 : 2), cana ? cCana : cZacate, cana ? cCanaP : cZacateP);
          }
          // matas bajas y medianas en lo alto de la orilla
          for (let i = 0; i < 240; i++) {
            const d = 6 + 30 * Math.pow(hz(i, 110 + s), 0.9), v = (hz(i, 112 + s) - 0.5) * 2 * 260, u = s * (W2 + d);
            if (!libre(u, v)) continue;
            mata(plantas, u, v, HB, 0.7 + 1.2 * hz(i, 114), i * 5 + (s > 0 ? 1 : 3));
          }
          // el monte: una franja tupida a 24–40 m (donde se pierde el sendero) y árboles sueltos más atrás
          for (let i = 0; i < 150; i++) {
            const d = 23 + 18 * hz(i, 120 + s), v = (hz(i, 122 + s) - 0.5) * 2 * 240, u = s * (W2 + d);
            if (Math.min(distLinea(u, v, SUB), distLinea(u, v, BAJ)) < 2.2) continue;
            if (hz(i, 124) < 0.45) arbol(u, v, HB, 7 + 7 * hz(i, 125), i * 3 + (s > 0 ? 1 : 2)); else mata(plantas, u, v, HB, 1.4 + 1.4 * hz(i, 126), 9000 + i * 3 + s);
          }
          for (let i = 0; i < 110; i++) {
            const d = 42 + 130 * hz(i, 130 + s), v = (hz(i, 132 + s) - 0.5) * 2 * 300, u = s * (W2 + d);
            if (Math.min(distLinea(u, v, SUB), distLinea(u, v, BAJ)) < 3) continue;
            arbol(u, v, HB, 8 + 9 * hz(i, 134), 3000 + i * 3 + (s > 0 ? 1 : 2));
          }
        }

        // ================= los bultos: sacos, fardos envueltos en nylon con su amarra, cajas
        const bulto = (u, v, h, k, seat) => {
          const tip = seat ? 0 : Math.floor(3 * hz(k, 140)), rot = (hz(k, 141) - 0.5) * 0.5;
          const lu = tip === 2 ? 0.45 : 0.5 + 0.2 * hz(k, 142), lv = tip === 2 ? 0.45 : 0.38 + 0.12 * hz(k, 143), lh = tip === 1 ? 0.5 : 0.4 + 0.12 * hz(k, 144);
          const c = tip === 0 ? (hz(k, 145) < 0.5 ? cSaco : cSaco2) : tip === 1 ? (hz(k, 145) < 0.5 ? cNylon : cNylon2) : cCaja;
          const cr = Math.cos(rot), sr = Math.sin(rot), X = (x, y, z) => E(u + x * cr - z * sr, v + x * sr + z * cr, h + y);
          const cc = c.clone().multiplyScalar(0.88 + 0.2 * hz(k, 146));
          bx(solido, X, -lu / 2, lu / 2, 0, lh, -lv / 2, lv / 2, cc, { tope: cc.clone().multiplyScalar(1.08) });
          if (tip === 0) bx(solido, X, -lu / 2 - 0.01, lu / 2 + 0.01, lh - 0.1, lh - 0.06, -lv / 2 - 0.01, lv / 2 + 0.01, cc.clone().multiplyScalar(0.78));
          else bx(solido, X, -0.03, 0.03, -0.01, lh + 0.01, -lv / 2 - 0.01, lv / 2 + 0.01, cSoga);
          return lh;
        };
        const pila = (u, v, n, k) => {
          for (let i = 0; i < n; i++) {
            const capa = i < Math.ceil(n * 0.6) ? 0 : 1, a = TAU * hz(k + i, 150), dd = capa ? 0.25 * hz(k + i, 151) : 0.35 + 0.5 * hz(k + i, 151);
            const uu = u + dd * Math.cos(a), vv = v + dd * Math.sin(a);
            bulto(uu, vv, Hg(uu) + (capa ? 0.4 : 0), k + i, false);
          }
        };
        pila(W2 + 4.8, VL + 6, 9, 1000); pila(W2 + 10.5, VL + 9.5, 7, 1100); pila(-W2 - 9.5, -(VL + 6), 8, 1200); pila(-W2 - 7, VL + 7, 5, 1300);
        // un palo de amarre en cada embarcadero (sin muelle: la balsa se arrima al lodo)
        VJ.forEach((vj, j) => { for (const s of [-1, 1]) { const u = s * (W2 + 0.4), v = vj + 2.2; twu(solido, u, v, Hg(u) - 0.3, u, v, Hg(u) + 1.1, 0.07, 8, cPalo, cMaderaC); twu(solido, u, v, Hg(u) + 0.6, u - s * 0.9, vj + 1.3, HA + 0.3, 0.02, 4, cSoga, null); } });

        // ================= el toldo de los vendedores: lona sobre cuatro palos con sus vientos, mesa con mercancía, hielera y bancos
        const luces = [];
        { const a0 = TU - 2.2, a1 = TU + 2.2, b0 = TV - 3, b1 = TV + 3, hA = HB + 2.8, hBj = HB + 2.25;
          const hT = (u) => hA + (hBj - hA) * (u - a0) / (a1 - a0);
          for (const [u, v] of [[a0, b0], [a0, b1], [a1, b0], [a1, b1]]) { twu(solido, u, v, HB, u, v, hT(u) + 0.08, 0.05, 8, cPalo, cMaderaC); twu(solido, u, v, hT(u), u + (u < TU ? -1.4 : 1.4), v + (v < TV ? -1.2 : 1.2), HB, 0.012, 4, cSoga, null); }
          const nu = 4, nv = 6;
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const u0 = a0 + (a1 - a0) * i / nu, u1 = a0 + (a1 - a0) * (i + 1) / nu, v0 = b0 + (b1 - b0) * j / nv, v1 = b0 + (b1 - b0) * (j + 1) / nv;
            const sag = (u, v) => -0.18 * Math.sin(Math.PI * (u - a0) / (a1 - a0)) * Math.sin(Math.PI * (v - b0) / (b1 - b0));
            const Q = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [u, v, hT(u) + sag(u, v)]);
            quad(solido, Q, cLona.clone().multiplyScalar(0.94 + 0.08 * ((i + j) % 2)), [0, 1, 0]);
            quad(solido, Q.map(([u, v, h]) => [u, v, h - 0.015]), cLonaO, [0, -1, 0]);
          }
          for (const v of [b0, b1]) cw(solido, a0, a1, v - 0.01, v + 0.01, hT(a1) - 0.25, hT(a1), cLonaO);
          // la mesa (frente al sendero), con cajitas, botellas y fruta genéricas
          const mu0 = TU - 1.6, mu1 = TU + 1.6, mv0 = TV + 1.3, mv1 = TV + 2.1, hm = HB + 0.82;
          cw(solido, mu0, mu1, mv0, mv1, hm - 0.05, hm, cMesa, { tope: cMesa.clone().multiplyScalar(1.1) });
          for (const [u, v] of [[mu0 + 0.08, mv0 + 0.08], [mu0 + 0.08, mv1 - 0.08], [mu1 - 0.08, mv0 + 0.08], [mu1 - 0.08, mv1 - 0.08]]) twu(solido, u, v, HB, u, v, hm - 0.05, 0.03, 6, cMetal, null);
          for (let i = 0; i < 14; i++) {
            const u = mu0 + 0.2 + (mu1 - mu0 - 0.4) * (i + 0.5) / 14, col = cBot[i % 4];
            if (i % 3 === 0) cw(solido, u - 0.1, u + 0.1, mv0 + 0.15, mv0 + 0.4, hm, hm + 0.18, col.clone().lerp(cCaja, 0.4), { tope: col });
            else twu(solido, u, mv0 + 0.3, hm, u, mv0 + 0.3, hm + 0.26, 0.035, 10, col, col.clone().multiplyScalar(0.7));
            gema(solido, E(u, mv1 - 0.25, hm + 0.07), 0.07 * M, 0.07 * M, 0.07 * M, i, (i % 2 ? tonos.medio : tonos.mal).clone().lerp(tonos.muro, 0.15), true);
          }
          cw(solido, TU + 1.9, TU + 2.5, TV - 0.6, TV + 0.4, HB, HB + 0.45, cPlast, { tope: cPlast.clone().multiplyScalar(1.08) });
          for (const [u, v] of [[TU - 0.8, TV - 0.4], [TU + 0.6, TV - 0.6]]) twu(solido, u, v, HB, u, v, HB + 0.42, 0.17, 12, cPlast, cPlast.clone().multiplyScalar(1.1));
          pila(TU - 1.4, TV - 2.2, 4, 1400);
          // el foco colgado del toldo
          twu(solido, TU, TV, hT(TU) - 0.12, TU, TV, hT(TU) - 0.5, 0.008, 4, cMetal, null);
          luces.push([TU, TV, hT(TU) - 0.55, 1.0]);
        }
        // un farol en cada orilla (poste de palo con su foco), junto a los embarcaderos
        for (const s of [-1, 1]) { const u = s * (W2 + 7.5), v = s > 0 ? VL + 12 : -(VL + 11);
          twu(solido, u, v, HB, u, v, HB + 4.2, 0.08, 10, cPalo, cMaderaC); twu(solido, u, v, HB + 4.1, u - s * 0.8, v, HB + 4.1, 0.04, 6, cPalo, null);
          luces.push([u - s * 0.8, v, HB + 3.9, 0.85]); }

        // ================= las mallas fijas
        poner(agua, { desfase: 1 }, 1);
        poner(suelo, { desfase: 2 }, 2);
        poner(solido, { desfase: 1 }, 3);
        poner(plantas, {}, 3);
        poner(pasto, {}, 3);

        // ================= la corriente: vetas que bajan con el agua (función de t)
        // cada veta es una cinta curva y corta (NSV tramos) que se afina en las puntas: limo y espuma que baja, no rayas
        const ND = 150, NSV = 8, NVV = (NSV + 1) * 2, gD = new THREE.BufferGeometry(), posD = new Float32Array(ND * NVV * 3), colD = new Float32Array(ND * NVV * 3), idxD = [];
        const VET = [];
        for (let i = 0; i < ND; i++) {
          const u = (hz(i, 160) - 0.5) * 2 * (W2 - 3), f = 1 - Math.pow(Math.abs(u) / W2, 2);
          // [u, v0, largo, velocidad, ancho, curva (m, con signo), fase de la curva]
          VET.push([u, hz(i, 161) * 2 * LV, 2.5 + 4 * hz(i, 162), (0.9 + 1.2 * hz(i, 163)) * (0.45 + 0.55 * f), 0.1 + 0.12 * hz(i, 164), (hz(i, 165) - 0.5) * 2.4, TAU * hz(i, 166)]);
          for (let k = 0; k < NSV; k++) { const a = i * NVV + k * 2; idxD.push(a, a + 2, a + 3, a, a + 3, a + 1); }
        }
        gD.setAttribute("position", new THREE.BufferAttribute(posD, 3)); gD.setAttribute("color", new THREE.BufferAttribute(colD, 3)); gD.setIndex(idxD);
        const mD = new THREE.Mesh(gD, malla.material({ aditivo: true, desfase: 3 })); mD.frustumCulled = false; mD.renderOrder = 5; scene.add(mD);

        // ================= las balsas, sus varas y sus estelas
        const gB = geoBalsa(NPB, sem), matB = malla.material({}), matE = malla.material({ aditivo: true, desfase: 4 });
        mats.push(matB);
        const mk = (geo, mat, ord) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = ord || 4; m.scale.setScalar(M); scene.add(m); return m; };
        const balsas = VJ.map((vj, j) => ({ m: mk(gB, matB), e: mk(geoEstela, matE, 5), vara: CONB && !APIE && !REMO ? mk(geoVara, matB) : null,
          remo: CONB && REMO ? mk(geoRemo, matB) : null, sal: CONB && REMO ? mk(geoSalpica, matE, 5) : null, vj, ph: j / NB + 0.07 * hz(j, 170), j }));

        // ================= la gente
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.muro.clone().multiplyScalar(0.9), tonos.secundario.clone()];
        const mochila = () => {
          const m1 = new THREE.BoxGeometry(0.2, 0.42, 0.32); m1.translate(-0.25, 1.14, 0);
          const m2 = new THREE.BoxGeometry(0.22, 0.08, 0.3); m2.translate(-0.25, 1.37, 0);
          const m3 = new THREE.BoxGeometry(0.06, 0.2, 0.26); m3.translate(-0.37, 1.04, 0);
          const t1 = new THREE.BoxGeometry(0.32, 0.03, 0.035); t1.translate(-0.02, 1.42, 0.11);
          const t2 = new THREE.BoxGeometry(0.32, 0.03, 0.035); t2.translate(-0.02, 1.42, -0.11);
          return [{ geo: m1, color: cMoch, grupo: "torso" }, { geo: m2, color: cMochO, grupo: "torso" }, { geo: m3, color: cMochO, grupo: "torso" }, { geo: t1, color: cMochO, grupo: "torso" }, { geo: t2, color: cMochO, grupo: "torso" }];
        };
        // pasajeros: sentados (una tanda por balsa) y a pie (tres tandas por balsa: la que llega, la que espera, la que se va)
        const NS = NB * NPB;
        // m849: con personajes, la gente de la biblioteca (un tipo por persona, por la semilla); sin ellos, `persona` como antes
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const mig = (j, k) => { const u = hz(j, k); return u < 0.45 ? "migrante_joven" : u < 0.78 ? "migrante_mujer" : "migrante_mayor"; };
        const conMochila = (tipo) => (tipo === "persona" ? mochila() : null);
        const gente = (n, reparto, op) => (PJ ? MAQ.GENTE.flota(ctx, reparto, n, Object.assign({}, op, { adjuntos: op.adjuntos ? conMochila : undefined }))
          : ctx.flota("persona", n, Object.assign({}, op, { adjuntos: op.adjuntos ? mochila() : undefined })));
        const flSen = gente(NS, (j) => mig(j, 191), { tamano: K, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i * 5 + p.semilla) % camisas.length], pose: { nombre: "sentado", banco: false }, adjuntos: true });
        const flPie = gente(NS * 3, (j) => mig(j, 192), { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 7) % 991, color: (i) => camisas[((i / 3 | 0) * 5 + p.semilla) % camisas.length], adjuntos: true });
        const poseBal = REMO ? (i) => (rema[i] ? { nombre: "empujar", alto: 1.12 } : null) : undefined;
        const flBal = !CONB ? null : gente(NB, (j) => (hz(j, 193) < 0.6 ? "pescador" : "campesino"), { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 13) % 991, color: (i) => tonos.muro.clone().lerp(tonos.asfalto, 0.25 + 0.2 * (i % 2)),
          pose: poseBal && PJ ? (i) => poseBal(i) : poseBal });
        // los caminos de cada pasajero (j, k): de la espera a la balsa en la salida, y de la balsa al monte en la llegada
        const RUTA = [];
        VJ.forEach((vj, j) => { for (let k = 0; k < NPB; k++) {
          const [su, sv] = SEATS[k], h1 = hz(j * 7 + k, 180), vw = 1.15 + 0.25 * hz(j * 7 + k, 181);
          const Wk = [-W2 - 8 - 1.2 * (k >> 1) - 0.6 * h1, vj + (k % 2 ? 0.9 : -0.9) + 0.4 * (hz(j * 7 + k, 182) - 0.5)];
          const IN = linea([[-W2 - 35, 0.6 * (h1 - 0.5)], [-W2 - 22, -2 + 0.5 * (k % 2)], [-W2 - 13, vj * 0.7 + 0.4 * (k % 2 ? 1 : -1)], Wk]);
          const BA = linea([Wk, [-W2 - 0.6, vj + sv * 0.8], [-W2 + DOCK + su - 0.3, vj + sv]]);
          const SA = linea([[W2 - DOCK + su + 0.3, vj + sv], [W2 + 0.4, vj + sv * 0.8], [W2 + 4.5, vj * 0.7 + sv], [W2 + 9, 0.6 * sv], [W2 + 18, 3 + 0.5 * sv], [W2 + 31, 1 + 0.6 * sv]]);
          RUTA.push({ j, k, vw, IN, BA, SA });
        } });
        // la gente de la orilla: de pie, sentada en un bulto o andando (en este orden)
        const NG = clamp(p.gente_orilla | 0, 0, 10);
        const GO = [["pie", TU + 0.4, TV + 3.4, 0, -1], ["sienta", W2 + 5.6, VL + 4.4], ["anda", W2 + 10.5, 0], ["pie", -W2 - 10.5, -(VL + 4.5), 1, 0.3], ["pie", TU - 0.7, TV + 3.2, 0.2, -1],
          ["sienta", W2 + 11.2, VL + 8.2], ["anda", -W2 - 9.5, 1], ["pie", W2 + 2.2, VL + 3.5, -1, 0.2], ["sienta", -W2 - 8.7, -(VL + 5.2)], ["anda", W2 + 14, 2]].slice(0, NG);
        GO.forEach((g, i) => { if (g[0] === "sienta") bulto(g[1] - 0.05, g[2], Hg(g[1]), 1500 + i, true); });
        const goPie = GO.filter((g) => g[0] !== "sienta"), goSen = GO.filter((g) => g[0] === "sienta");
        const flGo = goPie.length ? gente(goPie.length, (j) => mig(j, 194), { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 21) % 991, color: (i) => camisas[(i + 2) % camisas.length], adjuntos: true }) : null;
        const flGs = goSen.length ? gente(goSen.length, (j) => mig(j, 195), { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 25) % 991, color: (i) => camisas[(i + 4) % camisas.length], pose: { nombre: "sentado", banco: false } }) : null;
        const NV = clamp(p.vendedores | 0, 0, 3);
        const flVd = NV ? gente(NV, (j) => (j % 2 ? "vendedor_ambulante" : "vendedora_mercado"), { tamano: K, lev: 0, orden: 6, semilla: (p.semilla + 29) % 991, color: (i) => camisas[(i + 1) % camisas.length], pose: "atender" }) : null;

        // ================= las luces de noche (puntos que brillan) y su charco y su reflejo
        const NLT = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array(NLT * 3), aP = new Float32Array(NLT * 2);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        luces.forEach(([u, v, h, a], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = 2.2; });
        if (noche) { const ch = nueva();
          luces.forEach(([u, v, h]) => { const q = ch.pos.length / 3, R = Math.min(9, (h - HB) * 2.2), n = 18, c0 = cLuz.clone().multiplyScalar(0.16), hh = HB + 0.08;
            const C0 = E(u, v, hh); ch.pos.push(...C0); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const Pk = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), hh); ch.pos.push(...Pk); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
            // el reflejo en el agua: una franja de luz que va de la orilla hacia el centro del río
            const s = u > 0 ? 1 : -1, q2 = ch.pos.length / 3, c1 = cLuz.clone().multiplyScalar(0.1);
            for (const [uu, vv, c] of [[s * (W2 - 0.5), v - 0.5, c1], [s * (W2 - 0.5), v + 0.5, c1], [s * (W2 - 12), v + 0.2, null], [s * (W2 - 12), v - 0.2, null]]) { const Pk = E(uu, vv, HA + 0.03); ch.pos.push(...Pk); if (c) ch.col.push(c.r, c.g, c.b); else ch.col.push(0, 0, 0); }
            ch.idx.push(q2, q2 + 1, q2 + 2, q2, q2 + 2, q2 + 3); });
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC); }

        return { id: p.id, M, r, ux, uy, W, E, Hg, base0, W2, NB, NPB, C, D, P, VJ, APIE, CONB, balsas, flSen, flPie, flBal, RUTA, REMO, rema,
          goPie, goSen, flGo, flGs, flVd, NV, TU, TV, VET, ND, NSV, NVV, cVeta, posD, colD, gD, gP, matP, mats, noche, hz };
      });
    },
    en(t, lista, ctx) {
      const { clamp, THREE } = ctx;
      const Y = new THREE.Vector3(0, 1, 0), dir3 = new THREE.Vector3();
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        const { E, W, Hg, W2, C, D, P, M, r, ux, uy, base0 } = s;
        const dirW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const zDe = (h) => base0 + h * M;
        // ---- la corriente: cada veta baja con el agua y se apaga al envolver
        for (let i = 0; i < s.ND; i++) {
          const [u, v0, L, vel, w, cv, fv] = s.VET[i], ff = fr((v0 + vel * t) / (2 * LV)), v = -LV + 2 * LV * ff;
          const a = Math.min(1, ff * 20, (1 - ff) * 20) * (s.noche ? 0.05 : 0.11) * (0.6 + 0.4 * Math.sin(i * 1.7 + t * 0.6));
          const ul = u + 0.8 * Math.sin(v / 23 + fv);   // la veta serpentea con la corriente
          for (let k = 0; k <= s.NSV; k++) {
            const q = k / s.NSV, b = Math.sin(Math.PI * q), vv = v + (q - 0.5) * L, uu = ul + cv * (b - 0.5) + 0.25 * cv * Math.sin(TAU * q + fv);
            const du = cv * Math.PI * Math.cos(Math.PI * q) / L, nn = Math.hypot(1, du) || 1, ww = w * (0.25 + 0.75 * b);
            const o = (s.NVV * i + k * 2) * 3, P0 = E(uu - ww / nn, vv + ww * du / nn, HA + 0.02), P1 = E(uu + ww / nn, vv - ww * du / nn, HA + 0.02), ak = a * b;
            s.posD.set(P0, o); s.posD.set(P1, o + 3);
            const c = s.cVeta; s.colD.set([c.r * ak, c.g * ak, c.b * ak, c.r * ak, c.g * ak, c.b * ak], o);
          }
        }
        s.gD.attributes.position.needsUpdate = true; s.gD.attributes.color.needsUpdate = true;
        // ---- dónde va la balsa j en el viaje n (tau = t − T_n; el viaje n cruza en [T_n, T_n + C))
        const u0 = -W2 + DOCK, u1 = W2 - DOCK, DR = 0.06 * 2 * W2;
        const enViaje = (B, tau) => {
          if (tau < 0) return [u0, B.vj, 1, 0];
          if (tau < C) { const f = tau / C, g = suave(f); return [u0 + (u1 - u0) * g, B.vj + DR * Math.sin(Math.PI * g), 1, (u1 - u0) * 6 * f * (1 - f) / C]; }
          if (tau < C + D) return [u1, B.vj, 1, 0];
          if (tau < 2 * C + D) { const f = (tau - C - D) / C, g = suave(f); return [u1 + (u0 - u1) * g, B.vj + DR * Math.sin(Math.PI * g), -1, (u1 - u0) * 6 * f * (1 - f) / C]; }
          return [u0, B.vj, -1, 0];
        };
        const viaje = (B, tt) => { const n = Math.floor((tt + D) / P + B.ph), Tn = (n - B.ph) * P; return { n, Tn, tau: tt - Tn }; };
        const bob = (B) => 0.025 * Math.sin(t * 1.6 + B.j * 1.3);
        const estado = s.balsas.map((B) => {
          const { n, Tn, tau } = viaje(B, t), [u, v, dir, vel] = enViaje(B, tau), hb = bob(B);
          const P0 = E(u, v, hb); B.m.position.set(P0[0], P0[1], P0[2]); B.m.rotation.set(0.012 * Math.sin(t * 1.1 + B.j), r, 0.01 * Math.sin(t * 1.3 + B.j * 2), "YXZ");
          const kv = clamp(vel / 3, 0, 1);
          B.e.position.set(P0[0], E(u, v, HA)[1], P0[2]); B.e.rotation.set(0, r + (dir > 0 ? 0 : Math.PI), 0); B.e.scale.set(s.M * (0.35 + 0.65 * kv), s.M, s.M * (0.6 + 0.4 * kv)); B.e.visible = kv > 0.08;
          // el balsero: en el extremo de atrás según hacia dónde va; cruza la cubierta en cada orilla, antes de que suban
          let ub, vb = 0, mira = dir, velB = 0;
          const L = s.APIE ? 2.7 : UB;
          if (tau < -D + 0.9) { const f = (tau + D) / 0.9; ub = L + (-L - L) * f; mira = -1; velB = 2 * L / 0.9; if (s.APIE) vb = 1.9 * Math.sin(Math.PI * f); }
          else if (tau < C + D - 1.4) { ub = -L; mira = tau < C ? 1 : 1; }
          else if (tau < C + D - 0.2) { const f = (tau - (C + D - 1.4)) / 1.2; ub = -L + 2 * L * f; mira = 1; velB = 2 * L / 1.2; if (s.APIE) vb = 1.9 * Math.sin(Math.PI * f); }
          else { ub = L; mira = -1; }
          if (tau >= C + D) mira = -1;
          if (tau >= C + D - 1.4 && tau < C + D - 0.2) mira = 1;
          // con remo: rema mientras la balsa cruza y él está quieto en su extremo (no mientras pasa la cubierta)
          const remando = s.REMO && ((tau >= 0 && tau < C) || (tau >= C + D && tau < 2 * C + D)) && velB === 0;
          if (s.REMO) s.rema[B.j] = remando;
          if (s.flBal) {
            const [x, y] = W(u + ub, v + vb), [dx, dy] = dirW(mira, 0);
            const h = s.APIE ? HA - 0.9 : HDK + hb, vv = s.APIE && vel > 0.05 ? vel : velB;
            s.flBal.poner(B.j, x, y, dx, dy, 1, 0, vv, { z: zDe(h) });
          }
          // la vara: se clava en el fondo detrás de la balsa y empuja; al final del golpe sale del agua y vuelve a clavarse
          if (B.vara) {
            const side = -0.32 * mira, hU = u + ub + mira * 0.28, hV = v + vb + side, hH = HDK + hb + 1.2;
            let bU, bV = hV + side * 0.8, bH;
            if ((tau >= 0 && tau < C) || (tau >= C + D && tau < 2 * C + D)) {
              const tc = tau < C ? tau : tau - C - D, Tp = 2.4, ph = fr(tc / Tp + 0.37 * B.j), ts = Math.max(0, tc - ph * Tp);
              const uIni = enViaje(B, (tau < C ? 0 : C + D) + ts)[0] + ub - dir * 1.4;
              const uSig = u + ub - dir * 1.4;
              if (ph < 0.75) { bU = uIni; bH = HA - 1.4; }
              else { const q = (ph - 0.75) / 0.25; bU = uIni + (uSig - uIni) * q; bH = HA - 1.4 + 1.9 * Math.sin(Math.PI * q); }
            } else { bU = hU + mira * 0.1; bH = HA - 1.2; }
            const A = E(bU, bV, bH), Bp = E(hU, hV, hH);
            dir3.set(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]); const l = dir3.length() || 1; dir3.divideScalar(l);
            const ltot = l + 0.9 * s.M;
            B.vara.position.set(A[0], A[1], A[2]); B.vara.quaternion.setFromUnitVectors(Y, dir3); B.vara.scale.set(s.M, ltot, s.M);
          }
          // el remo: el puño en las manos del balsero; la pala entra al agua por su costado, barre de adelante hacia atrás
          // (la palada, 0–0.6 del golpe), sale y vuelve por el aire (0.6–1). Atracada, la pala descansa alzada junto a la balsa
          if (B.remo) {
            const side = B.j % 2 ? -1 : 1, LB = 3.35;
            const hU = u + ub + mira * (remando ? 0.66 : 0.3), hV = v + vb + side * 0.3, hH = HDK + hb + (remando ? 1.12 : 0.95);
            let psi, hBl, kS = 0;
            if (remando) {
              const tc = tau < C ? tau : tau - C - D, Tp = 2.3, ph = fr(tc / Tp + 0.37 * B.j);
              if (ph < 0.6) { const w = ph / 0.6; psi = 0.5 - 1.05 * suave(w); hBl = HA - 0.18; kS = Math.max(0, 1 - Math.abs(w - 0.08) / 0.16, 1 - Math.abs(w - 0.96) / 0.12); }
              else { const w = (ph - 0.6) / 0.4; psi = -0.55 + 1.05 * suave(w); hBl = HA - 0.18 + 0.75 * Math.sin(Math.PI * w); }
            } else { psi = 0.25; hBl = HA + 0.55; }
            // de las manos a la pala: el largo fijo LB, la caída hBl − hH y el barrido psi (0 = de través; + = hacia adelante)
            const dz = hBl - hH, hor = Math.sqrt(Math.max(0.05, LB * LB - dz * dz));
            const pu = mira * Math.sin(psi) * hor, pv = side * Math.cos(psi) * hor;
            const A = E(hU, hV, hH), Bp = E(hU + pu, hV + pv, hBl);
            dir3.set(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]).normalize();
            B.remo.position.set(A[0], A[1], A[2]); B.remo.quaternion.setFromUnitVectors(Y, dir3);
            if (B.sal) {
              const S0 = E(hU + pu, hV + pv, HA); B.sal.position.set(S0[0], S0[1], S0[2]);
              const ks = 0.25 + 0.4 * kS; B.sal.scale.set(s.M * ks, s.M, s.M * ks); B.sal.visible = kS > 0.05;
            }
          }
          return { u, v, dir, vel, hb, n, Tn, tau };
        });
        if (s.flBal) s.flBal.listo();
        // ---- los pasajeros
        const hEn = (B, est, uu, vv) => (Math.abs(uu - est.u) <= DU + 0.05 && Math.abs(vv - est.v) <= DV + 0.05 ? HDK + est.hb : Hg(uu));
        s.RUTA.forEach((R, idx) => {
          const B = s.balsas[R.j], est = estado[R.j], [su, sv] = SEATS[R.k];
          // sentado: desde que llega a su saco en la salida hasta que se levanta en la llegada (viaje en curso)
          const tauS0 = -D + 1 + 0.45 * R.k, tauS1 = C + 0.4 + 0.55 * R.k;
          if (est.tau >= tauS0 && est.tau < tauS1) { const [x, y] = W(est.u + su, est.v + sv), [dx, dy] = dirW(1, 0); s.flSen.poner(idx, x, y, dx, dy, 1, 0, 0, { z: zDe(HDK + est.hb) }); }
          else s.flSen.poner(idx, 0, 0, 1, 0, 0);
          // a pie: tres tandas (n mod 3); cada una vive desde que entra del monte en la salida hasta que se pierde en el monte del otro lado
          for (let q = 0; q < 3; q++) {
            const i = idx * 3 + q;
            let hecho = false;
            for (let dn = -3; dn <= 3 && !hecho; dn++) {
              const n = est.n + dn; if ((((n % 3) + 3) % 3) !== q) continue;
              const Tn = (n - B.ph) * P;
              const tArr = Tn - D + 1 + 0.45 * R.k, tD0 = tArr - R.BA.largo / R.vw, tUp = Tn + C + 0.4 + 0.55 * R.k, tEnd = tUp + R.SA.largo / R.vw;
              const tIn0 = Math.min(Tn - P - D + 0.9 * R.k, tD0 - R.IN.largo / R.vw - 0.5);
              if (t < tIn0 || t >= tEnd || (t >= tArr && t < tUp)) continue;
              let pt, vel, k = 1;
              if (t < tD0) { const sIn = R.vw * (t - tIn0); pt = R.IN.en(sIn); vel = sIn < R.IN.largo ? R.vw : 0; if (vel === 0) { pt[2] = 1; pt[3] = 0; } k = clamp((t - tIn0) / 0.6, 0, 1); }
              else if (t < tArr) { pt = R.BA.en(R.vw * (t - tD0)); vel = R.vw; }
              else { const sS = R.vw * (t - tUp); pt = R.SA.en(sS); vel = R.vw; k = clamp((tEnd - t) / 0.8, 0, 1); }
              // la altura: en la balsa (si está atracada ahí) o en el suelo de la orilla
              const est2 = t < tArr || t >= tUp ? (() => { const tau = t - Tn, [u, v] = enViaje(B, tau); return { u, v, hb: bob(B) }; })() : est;
              const h = hEn(B, est2, pt[0], pt[1]);
              const [x, y] = W(pt[0], pt[1]), [dx, dy] = dirW(pt[2], pt[3]);
              s.flPie.poner(i, x, y, dx, dy, Math.max(1e-3, k), 0, vel, { z: zDe(h) });
              hecho = true;
            }
            if (!hecho) s.flPie.poner(i, 0, 0, 1, 0, 0);
          }
        });
        s.flSen.listo(); s.flPie.listo();
        // ---- la gente de la orilla
        if (s.flGo) {
          s.goPie.forEach((g, i) => {
            if (g[0] === "anda") {   // anda a lo largo de la orilla, de ida y vuelta (onda triangular: función de t)
              const T = 60 / 1.0, f = fr(t / T + 0.31 * i), ida = f < 0.5, w = ida ? f * 2 : 2 - f * 2, v = g[2] - 30 + 60 * w, u = g[1];
              const [x, y] = W(u, v), [dx, dy] = dirW(0, ida ? 1 : -1); s.flGo.poner(i, x, y, dx, dy, 1, 0, 1.0, { z: zDe(Hg(u)) });
            } else { const [x, y] = W(g[1], g[2]), [dx, dy] = dirW(g[3], g[4]); s.flGo.poner(i, x, y, dx, dy, 1, 0, 0, { z: zDe(Hg(g[1])) }); }
          });
          s.flGo.listo();
        }
        if (s.flGs) { s.goSen.forEach((g, i) => { const [x, y] = W(g[1], g[2]), [dx, dy] = dirW(g[1] > 0 ? -1 : 1, 0.2); s.flGs.poner(i, x, y, dx, dy, 1, 0, 0, { z: zDe(Hg(g[1])) }); }); s.flGs.listo(); }
        if (s.flVd) { for (let i = 0; i < s.NV; i++) { const u = s.TU - 1.0 + 1.0 * i, v = s.TV + 0.7, [x, y] = W(u, v), [dx, dy] = dirW(0, 1); s.flVd.poner(i, x, y, dx, dy, 1, 0, 0, { z: zDe(HB) }); } s.flVd.listo(); }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
