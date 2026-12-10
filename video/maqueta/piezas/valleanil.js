// Pieza «valleanil» (ficha: valleanil.json; reglas: scripts/maqueta_tipos/valleanil.py): un valle seco GENÉRICO del oriente
// en la colonia, sin lugar real, centrado en `lugar` y orientado por `rumbo` (u: a lo largo del valle, hacia donde corre el
// río; v: a su izquierda). METROS locales (u, v) × `tamano`. Sin nombres, sin ropa de ningún pueblo, sin cifras, sin texto.
// - EL TERRENO (geo, espejo de valleanil.py): el fondo casi plano con el cauce del río al medio; a cada lado una ladera que
//   sube a una banca (las laderas altas) y luego a la cresta, con monte bajo, árboles secos y rocas; la vereda sube del
//   caserío del fondo a la cresta.
// - AL PRINCIPIO: ranchos indígenas genéricos (paredes de tierra, paja a dos aguas, patio, fogón con humo, leña) y milpas en
//   surcos en el fondo, con gente que trabaja (en cuclillas en la milpa, cosechando, caminando, en el fogón, rajando leña) y
//   una fila de cargadores con su bulto a la espalda (sin mecapal ni cacaxte: la fuente no dice con qué cargaban).
// - FASES (ctx.fase(id, …), 0–1; la fase manda; sin evento, su parámetro; con un evento `fase` de esa fase, 0 antes de él):
//   «cargadores»: la fila sale por la vereda hasta pasar la cresta (sin evento, camina en bucle por la vereda).
//   «vaciar»: los ranchos del fondo se quedan con menos gente (la gente se va uno a uno; los fogones se apagan).
//   «haciendas»: los ranchos y las milpas del fondo se hunden; suben las cercas de cuatro potreros, la casa de hacienda (muros
//   encalados, teja a dos aguas con corredor de horcones, cocina con humo), los corrales de palo con su bebedero y el
//   chiquero, y el obraje de añil (tres pilas de mampostería en grada: remojo, batido y asiento; el montón de planta y el
//   secadero con el lodo azul al sol); entra el ganado (vacas, caballos, cerdos), los peones (dos baten la pila del medio
//   con remos largos, otro remueve el remojo, otro saca el lodo, otro lo extiende, otro acarrea la planta) y los vaqueros.
//   «laderas»: suben los ranchos con su milpa en la banca de las laderas altas, con su gente (sin evento ni parámetro: siguen
//   a «haciendas» en su segunda mitad).
// - CON VIDA (puro de t): la gente, el ganado que pasta, el vaquero que cabalga (las patas del caballo andan), el agua del
//   río (destellos), el humo, el agua de la pila del batido (olas y espuma; pasa de amarillo verdoso a azul en ≈ 10 s desde
//   que termina «haciendas»). De noche: puertas, ventanas y fogones encendidos.
// PUBLICA MAQ.VALLEANIL = {geo, fase, constantes, piezas: {id: {G, W2, E, M, estado()}}}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const UA = -420, UB = 420, FDU = 120, HF0 = 1.6, HB = 30, HB2 = 7, D1 = 75, D2 = 140, D3 = 220, D4 = 320, D5 = 360, BAJA = 0.3;
  // la disposición (la misma en valleanil.py)
  const CASA = [-70, -88], CORRAL = [-128, -62], OBRAJE = [24.5, -40], OB0 = 11.3;
  const POTREROS = [[55, 260, -140, -26], [-330, -175, -140, -26], [-270, -55, 24, 134], [-35, 230, 24, 132]];
  const VEREDA = [[-60, 70, 0], [-98, 96, 0], [-104, -8, 1], [-128, 26, 1], [-98, 50, 1], [-132, 80, 1], [-165, 98, 1],
    [-188, 150, 1], [-162, 182, 1], [-204, 222, 1], [-232, 270, 1], [-252, 330, 1]];
  const LADERA = [[-70, 1], [-110, 1], [-20, 1], [-215, 1], [30, 1], [-110, -1], [-260, 1], [80, 1], [10, -1], [130, 1], [-230, -1], [130, -1]];
  const FONDO = [[-60, 70], [-30, 92], [-95, 88], [0, 66], [-125, 60], [30, 95], [-155, 92], [60, 72], [-185, 66], [90, 100], [-215, 98],
    [120, 66], [-62, -70], [-100, -104], [20, -82], [150, 98]];
  const MILPAS = [[-90, -40, 104, 130], [-20, 25, 108, 132], [-150, -105, 30, 52], [40, 85, 30, 52], [-60, -15, 30, 50], [-240, -195, 30, 55],
    [100, 140, 106, 132], [-175, -130, 106, 130]];
  const CHIQ = [-156, -144.5, -72, -60];
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const polil = (pts, cerrado) => {
    const P = cerrado ? pts.concat([pts[0]]) : pts.slice(), S = [0];
    for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    return { pts: P, S, L: S[S.length - 1] };
  };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  // la cuenta del terreno (espejo de valleanil.py → Geo)
  const geo = (ph, rio) => {
    const vf = (u, s) => (s > 0 ? 150 + 10 * Math.sin(u / 130 + ph) : 158 + 12 * Math.sin(u / 115 + 1.3 * ph));
    const hc = (u, s) => 76 + 12 * Math.sin(u / 170 + ph * (s > 0 ? 1.7 : 2.3));
    const vr = (u) => 10 * Math.sin(u / 95 + ph) + 5 * Math.sin(u / 41 + 2 * ph);
    const ladera = (u, d, s) => {
      if (d <= 0) return 0;
      if (d < D1) return HB * lisa(0, D1, d);
      if (d < D2) return HB + HB2 * (d - D1) / (D2 - D1);
      const c = hc(u, s);
      if (d < D3) return HB + HB2 + (c - HB - HB2) * lisa(D2, D3, d);
      return c * (1 - lisa(D3, D4, d));
    };
    const alto = (u, v) => {
      const s = v >= 0 ? 1 : -1, f = vf(u, s), av = Math.abs(v), d = av - f, base = HF0 + 0.008 * Math.min(av, f);
      const ond = 2.2 * Math.sin(u / 47 + ph) * Math.sin(v / 33 + 0.6 * ph) * lisa(5, 40, d) * (1 - lisa(250, D4, d));
      const ri = rio ? -1.4 * (1 - lisa(3.5, 7.5, Math.abs(v - vr(u)))) : 0;
      const fu = 1 - lisa(UB, UB + FDU, Math.abs(u)), fv = 1 - lisa(D4, D5, d);
      return Math.max(0, (base + ladera(u, d, s) + ond + ri) * fu * fv);
    };
    const vis = (u, v) => Math.max(0, alto(u, v) - BAJA);
    const dLad = (u, v) => Math.abs(v) - vf(u, v >= 0 ? 1 : -1);
    const vereda = () => VEREDA.map(([u, w, rel]) => [u, rel ? vf(u, 1) + w : w]);
    const laderaPt = (i) => { const [u, s] = LADERA[i]; return [u, s * (vf(u, s) + 100)]; };
    return { ph, rio, vf, hc, vr, alto, vis, dLad, vereda, laderaPt };
  };
  MAQ.VALLEANIL = { geo, fase, UA, UB, FDU, BAJA, CASA, CORRAL, OBRAJE, POTREROS, piezas: {} };

  MAQ.PIEZAS.valleanil = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const UP = [0, 1, 0];
      // ---- los tonos (todos del estilo)
      const cZacate = C("tierra_alta").lerp(tonos.arena, 0.3).lerp(tonos.campo, 0.25).multiplyScalar(oscuro ? 0.95 : 0.9);
      const cTierra = C("tierra_media").lerp(tonos.calle, 0.3).multiplyScalar(oscuro ? 0.9 : 0.7);
      const cLadera = C("tierra_media").lerp(C("tierra_alta"), 0.45).lerp(tonos.campo, 0.12).multiplyScalar(oscuro ? 0.95 : 0.84);
      const cRoca = tonos.muro.clone().lerp(tonos.pavimento, 0.35).lerp(tonos.asfalto, 0.18).multiplyScalar(oscuro ? 1.05 : dia ? 0.8 : 0.88);
      const cMonte = tonos.verde.clone().lerp(C("tierra_media"), 0.5).lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.1 : 0.74);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.15 : dia ? 0.7 : 0.8);
      const cCopaSeca = cCopa.clone().lerp(C("tierra_alta"), 0.4);
      const cRibera = tonos.verde.clone().multiplyScalar(oscuro ? 1.2 : dia ? 0.62 : 0.75);
      const cOrilla = cTierra.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.85);
      const cAgua = tonos.agua.clone().lerp(C("costa", "secundario"), 0.12);
      const cBrilloAgua = C("costa", "secundario").lerp(C("luz", "luces"), 0.3);
      const cPasto = tonos.campo.clone().lerp(C("tierra_alta"), 0.35).lerp(tonos.verde, 0.18).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cSurco = cTierra.clone().lerp(tonos.asfalto, 0.12).multiplyScalar(0.9);
      const cMaiz = tonos.verde.clone().lerp(tonos.campo2, 0.18).multiplyScalar(oscuro ? 1.35 : dia ? 0.95 : 1.05);
      const cPatio = tonos.calle.clone().lerp(C("tierra_media"), 0.45).lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 1 : 0.92);
      const cVereda = cPatio.clone().lerp(tonos.arena, 0.3).multiplyScalar(1.08);
      const cCorral = cTierra.clone().lerp(tonos.asfalto, 0.2).multiplyScalar(0.92);
      const cLodo = cTierra.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cPalo = cMadera.clone().lerp(C("tierra_media"), 0.3).multiplyScalar(1.05);
      const cTronco = cMadera.clone().lerp(tonos.muro, 0.25);
      const cBaj = tonos.muro.clone().lerp(C("tierra_media"), 0.4).lerp(tonos.arena, 0.15);
      const cZocalo = cBaj.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.8);
      const cPaja = C("tierra_alta").lerp(tonos.medio, 0.3).multiplyScalar(oscuro ? 0.92 : 0.86);
      const cCal = tonos.muro.clone().lerp(C("costa", "secundario"), 0.22).multiplyScalar(oscuro ? 1.0 : 1.05);
      const cZocCasa = cCal.clone().lerp(C("tierra_media"), 0.5).multiplyScalar(0.76);
      const cPiso = cZocCasa.clone().lerp(tonos.arena, 0.3);
      const cTeja = tonos.mal.clone().lerp(C("tierra_media"), 0.5).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cBarro = cTeja.clone().lerp(C("tierra_media"), 0.4);
      const cMamp = tonos.muro.clone().lerp(tonos.pavimento, 0.3).lerp(C("tierra_media"), 0.14).multiplyScalar(oscuro ? 1.0 : 0.98);
      const cMampTope = cMamp.clone().lerp(cCal, 0.4).multiplyScalar(1.06);
      const cMampIn = cMamp.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.78);
      const cRemojo = tonos.verde.clone().lerp(C("tierra_alta"), 0.45).lerp(cAgua, 0.3).multiplyScalar(oscuro ? 1.1 : 0.85);
      const cAmar = C("tierra_alta").lerp(tonos.verde, 0.35).lerp(C("mar"), 0.25);
      const cAnil = C("mar").lerp(C("mar_hondo", "mar"), 0.5).lerp(tonos.asfalto, 0.15).multiplyScalar(oscuro ? 1.15 : 0.72);
      const cLodoAz = cAnil.clone().multiplyScalar(0.72);
      const cEspuma = tonos.muro.clone().lerp(C("costa", "secundario"), 0.45).lerp(C("luz", "luces"), 0.15);
      const cHoja = tonos.verde.clone().lerp(tonos.campo2, 0.2).multiplyScalar(oscuro ? 1.1 : 0.8);
      const cPetate = C("tierra_alta").lerp(tonos.arena, 0.4).multiplyScalar(0.95);
      const cSaco = tonos.muro.clone().lerp(tonos.arena, 0.35).lerp(C("tierra_media"), 0.15).multiplyScalar(0.9);
      const cPiedra = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cLuz = C("luces", "acento"), cLuzP = cLuz.clone().multiplyScalar(0.7), cLuzF = cLuz.clone().multiplyScalar(0.9);
      const cHumo = tonos.muro.clone().lerp(C("costa"), 0.5);
      const cVacas = [tonos.linea.clone().lerp(C("tierra_media"), 0.35).multiplyScalar(oscuro ? 1.4 : 0.75), tonos.muro.clone().lerp(tonos.arena, 0.4),
        tonos.mal.clone().lerp(C("tierra_media"), 0.6).multiplyScalar(0.8)];
      const cCaballos = [tonos.mal.clone().lerp(tonos.linea, 0.55).multiplyScalar(oscuro ? 1.4 : 0.8), tonos.linea.clone().multiplyScalar(oscuro ? 1.6 : 0.6),
        tonos.arena.clone().lerp(tonos.muro, 0.4)];
      const cCerdos = [tonos.muro.clone().lerp(tonos.mal, 0.25).multiplyScalar(0.95), tonos.linea.clone().lerp(C("tierra_media"), 0.4).multiplyScalar(oscuro ? 1.4 : 0.8)];
      const cCuerno = tonos.muro.clone().lerp(tonos.arena, 0.2), cPezuna = tonos.linea.clone().multiplyScalar(oscuro ? 1.3 : 0.7);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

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
      const tubo = (acc, A, B, r, seg, col, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        const rb = r2 === undefined ? r : r2;
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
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
      // una caja en un marco F(a, b, h): cuatro caras con su afuera y la tapa (sinTope: sin ella)
      const caja = (acc, F, a0, a1, b0, b1, h0, h1, col, colTope, sinTope) => {
        const o = F((a0 + a1) / 2, (b0 + b1) / 2, h0);
        for (const [pa, pb, qa, qb] of [[a0, b0, a1, b0], [a1, b0, a1, b1], [a1, b1, a0, b1], [a0, b1, a0, b0]]) {
          const m = F((pa + qa) / 2, (pb + qb) / 2, h0);
          cara(acc, [F(pa, pb, h0), F(qa, qb, h0), F(qa, qb, h1), F(pa, pb, h1)], col, [m[0] - o[0], 0, m[2] - o[2]]);
        }
        if (!sinTope) cara(acc, [F(a0, b0, h1), F(a1, b0, h1), F(a1, b1, h1), F(a0, b1, h1)], colTope || col, UP);
      };
      const FO = (a, b, h) => [a, h, b];                  // el marco de un objeto (metros; x adelante, z de lado)
      const sRef = (F, a, b) => { const o = F(0, 0, 0), m = F(a, b, 0); return [m[0] - o[0], 0, m[2] - o[2]]; };
      // el techo de teja: una agua de b0 (altura h0) a b1 (h1), de a0 a a1, en canales de 0.5 m y su canto
      const teja = (acc, F, a0, a1, b0, b1, h0, h1, col) => {
        const n = Math.max(2, Math.round((a1 - a0) / 0.5));
        for (let i = 0; i < n; i++) {
          const x0 = a0 + (a1 - a0) * i / n, x1 = a0 + (a1 - a0) * (i + 1) / n;
          cara(acc, [F(x0, b0, h0 + 0.02), F(x1, b0, h0 + 0.02), F(x1, b1, h1), F(x0, b1, h1)], col.clone().multiplyScalar(i % 2 ? 0.84 : 1.0), null);
        }
        cara(acc, [F(a0, b1, h1), F(a1, b1, h1), F(a1, b1, h1 - 0.14), F(a0, b1, h1 - 0.14)], col.clone().multiplyScalar(0.55), sRef(F, 0, b1 - b0));
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, TG = clamp(+p.tamano_gente || 1.25, 1, 2), rio = p.rio !== false;
        const G = geo(fase(p.semilla), rio);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const DIR = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const Eg = (u, v, lev) => E(u, v, G.vis(u, v) + lev);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const marco = (u0, v0, rot, base) => {
          const c = Math.cos(rot), sn = Math.sin(rot);
          return (a, b, h) => { const [x, y] = W2(u0 + a * c - b * sn, v0 + a * sn + b * c); return [x, ctx.suelo(x, y) + (base + h) * M, -y]; };
        };
        const aUV = (u0, v0, rot) => { const c = Math.cos(rot), sn = Math.sin(rot); return (a, b) => [u0 + a * c - b * sn, v0 + a * sn + b * c]; };
        const baseMin = (u0, v0, rot, pts) => { const f = aUV(u0, v0, rot); let m = 1e9; for (const [a, b] of pts) { const [u, v] = f(a, b); m = Math.min(m, G.vis(u, v)); } return m; };
        const baseMax = (u0, v0, rot, pts) => { const f = aUV(u0, v0, rot); let m = -1e9; for (const [a, b] of pts) { const [u, v] = f(a, b); m = Math.max(m, G.vis(u, v)); } return m; };
        const sombraEn = (u, v) => {
          const e = 2, hx = (G.vis(u + e, v) - G.vis(u - e, v)) / (2 * e), hy = (G.vis(u, v + e) - G.vis(u, v - e)) / (2 * e);
          const [a, b] = DIR(-hx, -hy), n = Math.hypot(a, b, 1); return sombra(a / n, 1 / n, -b / n);
        };
        const nR = clamp(p.ranchos | 0, 4, 16), nM = clamp(Math.round(nR / 2), 2, 8), nL = clamp(Math.ceil(nR * 0.75), 3, 12);
        // los grupos: lo que se hunde o sube con las fases
        // (cada grupo es su propia malla: sube o se hunde moviéndola, y lo hundido del todo se apaga: así su sombra real también se va)
        const gFR = (i) => 1 + i, gFM = (i) => 17 + i, gPO = (i) => 25 + i, G_CASA = 29, G_CORRAL = 30, G_OBRAJE = 31, gLR = (i) => 32 + i, gLM = (i) => 44 + i;
        const nueva = () => malla.nueva();
        let gS = null, gP = null, gL = null;                           // el grupo que se arma: sólido, a ras del suelo, lo que se enciende
        const GR = {};
        const tierra = nueva(), sP = nueva(), sS = nueva(), aguaR = nueva();
        const humos = [], brillos = [];                                // {P, g, f}
        const enGrupo = (g, fn) => {
          const q = GR[g] || (GR[g] = { S: nueva(), P: nueva(), L: nueva() }), antes = [gS, gP, gL];
          gS = q.S; gP = q.P; gL = q.L; const r0 = fn(); [gS, gP, gL] = antes; return r0;
        };
        const luzEn = (fn) => { const q = gL.pos.length / 3; fn(); if (noche) malla.marcarLuz(gL, q, 1); };
        const disco = (acc, u0, v0, R, col, lev, k) => {
          const n = 16, Cp = Eg(u0, v0, lev), q0 = acc.pos.length / 3, l0 = sombraEn(u0, v0);
          acc.pos.push(...Cp); acc.col.push(col.r * l0, col.g * l0, col.b * l0);
          for (let i = 0; i < n; i++) {
            const a = TAU * i / n, rr = R * (0.82 + 0.3 * hz(k * 17 + i, 31)), u = u0 + Math.cos(a) * rr, v = v0 + Math.sin(a) * rr, l = sombraEn(u, v) * 0.97;
            acc.pos.push(...Eg(u, v, lev)); acc.col.push(col.r * l, col.g * l, col.b * l);
          }
          for (let i = 0; i < n; i++) acc.idx.push(q0, q0 + 1 + i, q0 + 1 + ((i + 1) % n));
        };
        const parche = (acc, uA, uB, wA, wB, mapV, paso, colF, lev) => {
          const nu = Math.max(1, Math.ceil((uB - uA) / paso)), nw = Math.max(1, Math.ceil((wB - wA) / paso)), q0 = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) {
            const u = uA + (uB - uA) * i / nu, w = wA + (wB - wA) * j / nw, v = mapV(u, w), c = colF(u, v), l = sombraEn(u, v);
            acc.pos.push(...Eg(u, v, lev)); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) { const a = q0 + i * (nw + 1) + j, b = a + 1, d = a + nw + 1, e = d + 1; acc.idx.push(a, d, b, b, d, e); }
        };
        const idV = (u, w) => w;

        // ================= el terreno: filas en u, columnas siguiendo el cauce (densas en el río)
        {
          const W = [];
          for (let w = -540; w <= -20; w += 10) W.push(w);
          for (let w = -14; w <= 14; w += 2) W.push(w);
          for (let w = 20; w <= 530; w += 10) W.push(w);
          const Pt = [], Ct = [];
          for (let u = UA - FDU - 5; u <= UB + FDU + 5; u += 10) {
            const fila = [], filc = [], vc = rio ? G.vr(u) : 0;
            for (const w of W) {
              const v = vc + w, h = G.alto(u, v) - BAJA, d = G.dLad(u, v);
              const n1 = ruido(u, v, 60, 11), n2 = ruido(u, v, 14, 12), n3 = ruido(u, v, 30, 13);
              const c = cZacate.clone().lerp(cTierra, 0.22 + 0.3 * n1), aw = Math.abs(w);
              if (rio) { c.lerp(cOrilla, 0.7 * (1 - lisa(5, 13, aw))); c.lerp(cRibera, 0.32 * (1 - lisa(8, 22, aw)) * lisa(4, 7, aw)); }
              if (d > -6) {
                const sl = Math.abs(G.alto(u, v + 3) - G.alto(u, v - 3)) / 6;
                c.lerp(cLadera.clone().lerp(cMonte, 0.4 * n3), lisa(-6, 22, d));
                c.lerp(cZacate, 0.5 * lisa(D1 - 6, D1 + 10, d) * (1 - lisa(D2 - 10, D2 + 6, d)));
                c.lerp(cRoca, 0.45 * lisa(0.6, 0.8, n2) * lisa(D2 - 10, D3, d) * (1 - lisa(D3 + 30, D4, d)));
                c.lerp(cTierra, 0.3 * lisa(0.4, 0.8, sl));
              }
              c.multiplyScalar(0.92 + 0.12 * n2);
              fila.push(E(u, v, h)); filc.push(c);
            }
            Pt.push(fila); Ct.push(filc);
          }
          lamina(tierra, Pt, Ct);
        }
        // ================= el río: una franja de agua por el cauce
        if (rio) {
          const P = [], Cc = [];
          for (let u = UA - 30; u <= UB + 30; u += 6) {
            const vc = G.vr(u), y = G.alto(u, vc) - BAJA + 0.65, f = [], fc = [];
            for (const d of [-5.6, -2.8, 0, 2.8, 5.6]) { f.push(E(u, vc + d, y)); fc.push(cAgua.clone().multiplyScalar(Math.abs(d) > 5 ? 0.88 : 1)); }
            P.push(f); Cc.push(fc);
          }
          lamina(aguaR, P, Cc);
          // piedras del cauce
          for (let k = 0; k < 70; k++) {
            const u = UA + (UB - UA) * hz(k, 20), w = (hz(k, 21) < 0.5 ? -1 : 1) * (4 + 4 * hz(k, 22)), rr = 0.4 + 0.9 * hz(k, 23);
            if (u > OB0 - 30 && u < OB0 + 40 && w < 0) continue;
            gema(sS, oct, Eg(u, G.vr(u) + w, rr * 0.15), rr * 1.3 * M, rr * 0.55 * M, rr * M, TAU * hz(k, 24), cRoca.clone().multiplyScalar(0.75 + 0.3 * hz(k, 25)), 0.15);
          }
        }
        // ================= la vereda: una franja de tierra clara del caserío a la cresta
        const VP = polil(G.vereda());
        {
          const PL = [], CL = [];
          for (let s = 0; s <= VP.L + 0.01; s += 2.5) {
            const [u, v] = enPol(VP, s), A = enPol(VP, s - 3), B = enPol(VP, s + 3), dl = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
            const nu = -(B[1] - A[1]) / dl, nv = (B[0] - A[0]) / dl, wv = 1.0, f = [], fc = [];
            for (const sg of [-1, 0, 1]) { const uu = u + nu * wv * sg, vv = v + nv * wv * sg; f.push(Eg(uu, vv, 0.12)); fc.push(cVereda.clone().multiplyScalar((sg ? 0.92 : 1.02) * (0.94 + 0.1 * ruido(u, v, 9, 40)))); }
            PL.push(f); CL.push(fc);
          }
          lamina(sP, PL, CL);
        }
        const dVereda = (u, v) => {
          let m = 1e9;
          for (let i = 1; i < VP.pts.length; i++) {
            const [ax, ay] = VP.pts[i - 1], [bx, by] = VP.pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
            const t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / l2));
            m = Math.min(m, Math.hypot(u - ax - dx * t, v - ay - dy * t));
          }
          return m;
        };

        // ================= los cercos: postes cada `paso` m con travesaños (hueco: [s0, s1] sin cerco)
        const cerco = (acc, pts, cerrado, paso, hP, rails, col, hueco, k0) => {
          const P = polil(pts, cerrado), N = Math.max(1, Math.round(P.L / paso));
          let prev = null;
          for (let i = 0; i <= N; i++) {
            const s = P.L * i / N, k = k0 + i;
            if (hueco && s > hueco[0] && s < hueco[1]) { prev = null; continue; }
            const [u, v] = enPol(P, s), A = Eg(u, v, -0.25), hh = hP + 0.15 * hz(k, 1), lx = (hz(k, 2) - 0.5) * 0.1, lz = (hz(k, 3) - 0.5) * 0.1;
            tubo(acc, A, [A[0] + lx * M, A[1] + (hh + 0.25) * M, A[2] + lz * M], 0.08 * M, 4, col.clone().multiplyScalar(0.85 + 0.25 * hz(k, 4)), 0.06 * M);
            if (prev) for (const y of rails) {
              const a0 = Eg(prev[0], prev[1], y), a1 = Eg(u, v, y + 0.03 * (hz(k, 5) - 0.5));
              cara(acc, [a0, a1, [a1[0], a1[1] + 0.1 * M, a1[2]], [a0[0], a0[1] + 0.1 * M, a0[2]]], col.clone().multiplyScalar(0.9 + 0.12 * hz(k, 6)), sRef((a, b, h) => E(a, b, h), 0, 1));
            }
            prev = [u, v];
          }
          return P;
        };
        // ================= una mata de maíz: dos hojas en rombo cruzadas
        const planta = (acc, u, v, k) => {
          const B = Eg(u, v, 0), H = 1.7 + 0.6 * hz(k, 1), a0 = hz(k, 2) * Math.PI, col = cMaiz.clone().multiplyScalar(0.8 + 0.32 * hz(k, 3));
          const lx = (hz(k, 4) - 0.5) * 0.3 * M, lz = (hz(k, 5) - 0.5) * 0.3 * M;
          for (let j = 0; j < 2; j++) {
            const a = a0 + j * Math.PI / 2, [dx, dy] = DIR(Math.cos(a), Math.sin(a)), w = 0.5 * M;
            const L = [B[0] - dx * w, B[1] + H * 0.52 * M, B[2] + dy * w], R = [B[0] + dx * w, B[1] + H * 0.6 * M, B[2] - dy * w], T = [B[0] + lx, B[1] + H * M, B[2] + lz];
            cara(acc, [B, R, T, L], col.clone().multiplyScalar(j ? 0.9 : 1), null);
          }
        };
        const milpa = (uA, uB, wA, wB, mapV, k0) => {
          parche(gP, uA, uB, wA, wB, mapV, 5, (u, v) => cSurco.clone().multiplyScalar(0.88 + 0.2 * ruido(u, v, 6, 41)), 0.06);
          let k = k0;
          for (let w = wA + 1.1; w < wB - 0.4; w += 2.2) for (let u = uA + 0.9; u < uB - 0.4; u += 1.8) {
            k++; if (hz(k, 42) < 0.05) continue;
            planta(gS, u + (hz(k, 43) - 0.5) * 0.4, mapV(u, w) + (hz(k, 44) - 0.5) * 0.25, k);
          }
        };
        // ================= un rancho genérico: paredes de tierra con zócalo, paja a dos aguas con fleco, puerta, fogón y leña
        const rancho = (u0, v0, rot, k) => {
          const L = 2.4 + 0.5 * hz(k, 1), W = 1.75 + 0.3 * hz(k, 2), HW = 2.0 + 0.25 * hz(k, 3), RI = HW + 1.55 + 0.25 * hz(k, 4), OV = 0.65;
          const b0 = baseMin(u0, v0, rot, [[-L - 0.6, -W - OV], [L + 0.6, -W - OV], [L + 0.6, W + OV], [-L - 0.6, W + OV]]) - 0.05;
          const F = marco(u0, v0, rot, b0), uv = aUV(u0, v0, rot);
          const pc = uv(0.6, W + 1.6); disco(gP, pc[0], pc[1], 6.5 + 2 * hz(k, 5), cPatio.clone().multiplyScalar(0.95 + 0.1 * hz(k, 6)), 0.07, k);
          caja(gS, F, -L - 0.05, L + 0.05, -W - 0.05, W + 0.05, -0.9, 0.32, cZocalo);
          caja(gS, F, -L, L, -W, W, 0.32, HW, cBaj.clone().multiplyScalar(0.88 + 0.18 * hz(k, 7)), null, true);
          for (const [a, b] of [[-L, -W], [L, -W], [L, W], [-L, W]]) tubo(gS, F(a, b, 0), F(a, b, HW + 0.12), 0.09 * M, 5, cPalo);
          for (const sg of [-1, 1]) cara(gS, [F(sg * L, -W, HW), F(sg * L, W, HW), F(sg * L, 0, RI - 0.05), F(sg * L, 0, RI - 0.05)], cBaj.clone().multiplyScalar(0.92), sRef(F, sg, 0));
          const he = HW - OV * (RI - HW) / W, Ls = L + 0.5;
          for (const sg of [-1, 1]) {
            cara(gS, [F(-Ls, sg * (W + OV), he), F(Ls, sg * (W + OV), he), F(Ls, 0, RI + 0.1), F(-Ls, 0, RI + 0.1)], cPaja.clone().multiplyScalar(0.9 + 0.12 * hz(k * 2 + (sg > 0 ? 1 : 0), 8)), null);
            cara(gS, [F(-Ls, sg * (W + OV), he + 0.06), F(Ls, sg * (W + OV), he + 0.06), F(Ls, sg * (W + OV + 0.06), he - 0.24), F(-Ls, sg * (W + OV + 0.06), he - 0.24)], cPaja.clone().multiplyScalar(0.62), sRef(F, 0, sg));
          }
          tubo(gS, F(-Ls, 0, RI + 0.16), F(Ls, 0, RI + 0.16), 0.13 * M, 6, cPaja.clone().multiplyScalar(0.72));
          luzEn(() => cara(gL, [F(-0.45, W + 0.03, 0.34), F(0.45, W + 0.03, 0.34), F(0.45, W + 0.03, 1.85), F(-0.45, W + 0.03, 1.85)], noche ? cLuzP : cHueco, sRef(F, 0, 1)));
          caja(gS, F, -0.56, -0.45, W - 0.02, W + 0.08, 0.32, 1.95, cMadera); caja(gS, F, 0.45, 0.56, W - 0.02, W + 0.08, 0.32, 1.95, cMadera);
          const FG = [L + 1.7, W + 1.3];
          for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + 0.3; gema(gS, ico, F(FG[0] + 0.3 * Math.cos(a), FG[1] + 0.3 * Math.sin(a), 0.16), 0.19 * M, 0.15 * M, 0.19 * M, hz(k * 3 + i, 9) * 3, cPiedra.clone().multiplyScalar(0.85 + 0.3 * hz(k * 3 + i, 10)), 0.1); }
          if (noche) luzEn(() => gema(gL, oct, F(FG[0], FG[1], 0.12), 0.17 * M, 0.07 * M, 0.17 * M, 0, cLuzF, 0.6));
          for (let i = 0; i < 6; i++) { const a = -L - 0.45 - (i % 3) * 0.17, h = 0.1 + Math.floor(i / 3) * 0.16; tubo(gS, F(a, -0.95, h), F(a + 0.03, 0.95, h), 0.08 * M, 5, cTronco.clone().multiplyScalar(0.8 + 0.3 * hz(k * 6 + i, 11))); }
          return { u: u0, v: v0, rot, fogon: uv(FG[0], FG[1]), puerta: uv(0, W + 1.0), lena: uv(-L - 1.4, 0.2), humo: F(FG[0], FG[1], 0.5), luzP: F(0, W + 0.7, 1.1), luzF: F(FG[0], FG[1], 0.3), W, L };
        };
        const rumboA = (v, k) => (v >= 0 ? Math.PI : 0) + (hz(k, 12) - 0.5) * 0.9;     // la puerta mira al río

        // ================= el fondo de antes: ranchos y milpas (se hunden con «haciendas»)
        const RF = [], MF = [];
        for (let m = 0; m < nM; m++) { const q = MILPAS[m]; enGrupo(gFM(m), () => milpa(q[0], q[1], q[2], q[3], idV, 5000 + m * 997)); MF.push(q); }
        for (let i = 0; i < nR; i++) {
          const [u, v] = FONDO[i], k = 100 + i * 13;
          const R = enGrupo(gFR(i), () => rancho(u, v, rumboA(v, k), k));
          let best = 0, bd = 1e9; MF.forEach((q, m) => { const d = Math.hypot((q[0] + q[1]) / 2 - u, (q[2] + q[3]) / 2 - v); if (d < bd) { bd = d; best = m; } });
          R.milpa = MF[best]; RF.push(R);
          humos.push({ P: R.humo, g: gFR(i), f: hz(i, 65), fondo: i });
          if (noche) { brillos.push({ P: R.luzP, g: gFR(i), f: hz(i, 66), fondo: i }); brillos.push({ P: R.luzF, g: gFR(i), f: hz(i, 67), fondo: i }); }
        }

        // ================= los potreros: pasto y cerco de palo (suben con «haciendas»)
        POTREROS.forEach(([u0, u1, v0, v1], i) => enGrupo(gPO(i), () => {
          parche(gP, u0 + 0.6, u1 - 0.6, v0 + 0.6, v1 - 0.6, idV, 10, (u, v) => cPasto.clone().multiplyScalar(0.84 + 0.26 * ruido(u, v, 18, 50 + i)).lerp(cZacate, 0.3 * ruido(u, v, 40, 60 + i)), 0.05);
          const rio1 = v0 > 0;                                    // la puerta, del lado del río
          const pts = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], Lw = u1 - u0, Lh = v1 - v0;
          const sG = rio1 ? Lw * 0.5 : Lw + Lh + Lw * 0.5;
          cerco(gS, pts, true, 4.5, 1.45, [0.55, 1.1], cPalo, [sG - 2.8, sG + 2.8], 2000 + i * 300);
        }));

        // ================= la casa de hacienda: muros encalados con zócalo, teja a dos aguas, corredor de horcones, cocina
        let casaInfo = null;
        enGrupo(G_CASA, () => {
          const [cu, cv] = CASA, b0 = baseMin(cu, cv, 0, [[-15, -5], [10.6, -5], [10.6, 7.6], [-15, 7.6]]) - 0.05, F = marco(cu, cv, 0, b0);
          parche(gP, cu - 18, cu + 14, cv + 7.2, cv + 21, idV, 4, (u, v) => cPatio.clone().multiplyScalar(0.98 + 0.1 * ruido(u, v, 5, 70)), 0.07);
          const HW = 3.4, RI = 5.8, CB = 7.0, HC = 2.75;
          caja(gS, F, -10.4, 10.4, -4.4, 7.25, -0.9, 0.35, cZocCasa, cPiso);
          caja(gS, F, -10.04, 10.04, -4.04, 4.04, 0.35, 1.0, cZocCasa, null, true);
          caja(gS, F, -10, 10, -4, 4, 1.0, HW, cCal, null, true);
          for (const sg of [-1, 1]) cara(gS, [F(sg * 10, -4, HW), F(sg * 10, 4, HW), F(sg * 10, 0, RI), F(sg * 10, 0, RI)], cCal.clone().multiplyScalar(0.95), sRef(F, sg, 0));
          teja(gS, F, -10.5, 10.5, 0, -4.7, RI, RI - 0.6 * 4.7, cTeja);
          teja(gS, F, -10.5, 10.5, 0, 4.15, RI, RI - 0.6 * 4.15, cTeja);
          teja(gS, F, -10.5, 10.5, 4.15, CB + 0.35, RI - 0.6 * 4.15, HC, cTeja.clone().multiplyScalar(0.96));
          tubo(gS, F(-10.6, 0, RI + 0.06), F(10.6, 0, RI + 0.06), 0.15 * M, 8, cTeja.clone().multiplyScalar(0.7));
          for (let a = -9.6; a <= 9.61; a += 2.4) {
            caja(gS, F, a - 0.2, a + 0.2, CB - 0.3, CB + 0.1, 0.35, 0.55, cPiedra);
            tubo(gS, F(a, CB - 0.1, 0.55), F(a, CB - 0.1, HC - 0.05), 0.11 * M, 10, cMadera);
          }
          tubo(gS, F(-10.3, CB - 0.1, HC - 0.02), F(10.3, CB - 0.1, HC - 0.02), 0.1 * M, 6, cMadera);
          const fr = sRef(F, 0, 1), at = sRef(F, 0, -1);
          for (const a of [-6, 0, 6]) {
            luzEn(() => cara(gL, [F(a - 0.65, 4.03, 0.36), F(a + 0.65, 4.03, 0.36), F(a + 0.65, 4.03, 2.5), F(a - 0.65, 4.03, 2.5)], noche ? cLuzP : cHueco, fr));
            caja(gS, F, a - 0.8, a - 0.65, 3.98, 4.1, 0.35, 2.6, cMadera); caja(gS, F, a + 0.65, a + 0.8, 3.98, 4.1, 0.35, 2.6, cMadera); caja(gS, F, a - 0.8, a + 0.8, 3.98, 4.1, 2.5, 2.65, cMadera);
            if (noche) brillos.push({ P: F(a, 5.2, 1.4), g: G_CASA, f: hz(a + 20, 68) });
          }
          for (const a of [-8.3, -3, 3, 8.3]) {
            luzEn(() => cara(gL, [F(a - 0.45, 4.03, 1.25), F(a + 0.45, 4.03, 1.25), F(a + 0.45, 4.03, 2.4), F(a - 0.45, 4.03, 2.4)], noche ? cLuzP.clone().multiplyScalar(0.8) : cHueco, fr));
            caja(gS, F, a - 0.6, a + 0.6, 3.98, 4.22, 1.12, 1.25, cMadera);
            for (const x of [-0.25, 0, 0.25]) tubo(gS, F(a + x, 4.12, 1.25), F(a + x, 4.12, 2.4), 0.035 * M, 4, cMadera);
          }
          for (const a of [-5, 0, 5]) luzEn(() => cara(gL, [F(a - 0.45, -4.03, 1.3), F(a + 0.45, -4.03, 1.3), F(a + 0.45, -4.03, 2.3), F(a - 0.45, -4.03, 2.3)], noche ? cLuzP.clone().multiplyScalar(0.7) : cHueco, at));
          for (let i = 0; i < 3; i++) {
            const B = F(-8.9 + i * 0.75, 5.0, 0.35);
            tubo(gS, B, [B[0], B[1] + 0.62 * M, B[2]], 0.27 * M, 12, cBarro.clone().multiplyScalar(0.9 + 0.12 * i), 0.18 * M);
          }
          caja(gS, F, 1.6, 4.2, 4.45, 4.85, 0.35, 0.8, cMadera.clone().multiplyScalar(1.1));
          // la cocina: un anexo con techo de una agua y su humo
          caja(gS, F, -14.6, -10, -3.25, 2.25, -0.9, 0.3, cZocCasa);
          caja(gS, F, -14.5, -10, -3.1, 2.1, 0.3, 2.8, cCal.clone().multiplyScalar(0.94), null, true);
          for (const b of [-3.1, 2.1]) cara(gS, [F(-14.5, b, 2.8), F(-10, b, 2.8), F(-10, b, b > 0 ? 3.25 : 2.8), F(-14.5, b, b > 0 ? 3.25 : 2.8)], cCal.clone().multiplyScalar(0.9), sRef(F, 0, b));
          cara(gS, [F(-14.5, 2.1, 3.25), F(-14.5, -3.1, 2.8), F(-14.5, -3.1, 2.8), F(-14.5, 2.1, 2.8)], cCal.clone().multiplyScalar(0.9), sRef(F, -1, 0));
          teja(gS, F, -15, -9.8, 2.7, -3.6, 3.35, 2.7, cTeja.clone().multiplyScalar(0.92));
          luzEn(() => cara(gL, [F(-13.0, 2.13, 0.32), F(-11.9, 2.13, 0.32), F(-11.9, 2.13, 2.15), F(-13.0, 2.13, 2.15)], noche ? cLuzF : cHueco, fr));
          for (let i = 0; i < 9; i++) { const b = -2.4 + (i % 3) * 0.2, h = 0.1 + Math.floor(i / 3) * 0.16; tubo(gS, F(-16.2, b, h), F(-15.0, b + 0.05, h), 0.08 * M, 5, cTronco.clone().multiplyScalar(0.8 + 0.3 * hz(i, 69))); }
          humos.push({ P: F(-12.2, -0.4, 3.15), g: G_CASA, f: hz(5, 65), fuerte: 1 });
          casaInfo = { F, lena: [cu - 16.8, cv - 1.4] };
        });

        // ================= los corrales: cerco de palo, bebedero y el chiquero con su ramada
        enGrupo(G_CORRAL, () => {
          const [cu, cv] = CORRAL, A = 15, B = 10;
          parche(gP, cu - A, cu + A, cv - B, cv + B, idV, 4, (u, v) => cCorral.clone().multiplyScalar(0.86 + 0.22 * ruido(u, v, 5, 80)), 0.06);
          const sG = 2 * A + 2 * B + (A - 4);
          cerco(gS, [[cu - A, cv - B], [cu + A, cv - B], [cu + A, cv + B], [cu - A, cv + B]], true, 2.5, 1.6, [0.45, 0.9, 1.35], cPalo, [sG - 1.9, sG + 1.9], 4000);
          const g0 = Eg(cu + 5.9, cv + B, 0);
          for (const y of [0.5, 1.05]) tubo(gS, [g0[0], g0[1] + y * M, g0[2]], Eg(cu + 8.6, cv + B + 2.4, 0.05), 0.04 * M, 5, cPalo);
          const Fb = marco(cu + 6, cv - 6, 0, G.vis(cu + 6, cv - 6));
          caja(gS, Fb, -2, 2, -0.4, 0.4, -0.2, 0.6, cMadera.clone().multiplyScalar(0.9));
          cara(gP, [Fb(-1.85, -0.28, 0.5), Fb(1.85, -0.28, 0.5), Fb(1.85, 0.28, 0.5), Fb(-1.85, 0.28, 0.5)], cAgua, UP);
          const [q0, q1, q2, q3] = CHIQ;
          parche(gP, q0, q1, q2, q3, idV, 3, (u, v) => cLodo.clone().multiplyScalar(0.85 + 0.25 * ruido(u, v, 3, 81)), 0.065);
          cerco(gS, [[q0, q2], [q1, q2], [q1, q3], [q0, q3]], true, 2.0, 1.0, [0.3, 0.6, 0.9], cPalo, null, 4300);
          const Fr = marco(q0 + 2.2, q2 + 2.2, 0, G.vis(q0 + 2.2, q2 + 2.2));
          for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) tubo(gS, Fr(a, b, -0.2), Fr(a, b, b > 0 ? 2.1 : 1.6), 0.07 * M, 5, cPalo);
          cara(gS, [Fr(-2, -2.1, 1.5), Fr(2, -2.1, 1.5), Fr(2, 2.1, 2.2), Fr(-2, 2.1, 2.2)], cPaja.clone().multiplyScalar(0.85), null);
        });

        // ================= el obraje de añil: tres pilas de mampostería en grada, el montón de planta y el secadero
        const OBR = enGrupo(G_OBRAJE, () => {
          const v0 = OBRAJE[1], hb = baseMax(OB0, v0, 0, [[-14, -7.5], [36, -7.5], [36, 7.5], [-14, 7.5], [10, 0], [25, 0]]), F = marco(OB0, v0, 0, hb);
          parche(gP, OB0 - 16, OB0 + 37, v0 - 9, v0 + 8, idV, 3, (u, v) => cPatio.clone().multiplyScalar(0.94 + 0.12 * ruido(u, v, 4, 90)), 0.07);
          const pila = (a0, a1, b0, b1, top, fondo, gr, k) => {
            caja(gS, F, a0, a1, b0, b1, -0.7, top, cMamp.clone().multiplyScalar(0.95 + 0.08 * hz(k, 1)), null, true);
            const ia0 = a0 + gr, ia1 = a1 - gr, ib0 = b0 + gr, ib1 = b1 - gr;
            cara(gS, [F(a0, b0, top), F(a1, b0, top), F(ia1, ib0, top), F(ia0, ib0, top)], cMampTope, UP);
            cara(gS, [F(a1, b0, top), F(a1, b1, top), F(ia1, ib1, top), F(ia1, ib0, top)], cMampTope, UP);
            cara(gS, [F(a1, b1, top), F(a0, b1, top), F(ia0, ib1, top), F(ia1, ib1, top)], cMampTope, UP);
            cara(gS, [F(a0, b1, top), F(a0, b0, top), F(ia0, ib0, top), F(ia0, ib1, top)], cMampTope, UP);
            const o = F((a0 + a1) / 2, (b0 + b1) / 2, fondo);
            for (const [pa, pb, qa, qb] of [[ia0, ib0, ia1, ib0], [ia1, ib0, ia1, ib1], [ia1, ib1, ia0, ib1], [ia0, ib1, ia0, ib0]]) {
              const m = F((pa + qa) / 2, (pb + qb) / 2, fondo);
              cara(gS, [F(pa, pb, fondo), F(qa, qb, fondo), F(qa, qb, top), F(pa, pb, top)], cMampIn, [o[0] - m[0], 0, o[2] - m[2]]);
            }
            cara(gS, [F(ia0, ib0, fondo), F(ia1, ib0, fondo), F(ia1, ib1, fondo), F(ia0, ib1, fondo)], cMampIn.clone().multiplyScalar(0.8), UP);
            // el cal y canto: piedras que asoman en las caras de afuera
            for (let i = 0; i < 26; i++) {
              const ld = i % 4, x = hz(k * 40 + i, 2), h0 = -0.1 + (top - 0.35) * hz(k * 40 + i, 3), w = 0.28 + 0.25 * hz(k * 40 + i, 4), hh = 0.18 + 0.14 * hz(k * 40 + i, 5);
              const col = cMamp.clone().multiplyScalar(0.72 + 0.4 * hz(k * 40 + i, 6));
              if (ld === 0) { const a = a0 + 0.2 + (a1 - a0 - 0.6) * x; cara(gS, [F(a, b0 - 0.02, h0), F(a + w, b0 - 0.02, h0), F(a + w, b0 - 0.02, h0 + hh), F(a, b0 - 0.02, h0 + hh)], col, sRef(F, 0, -1)); }
              else if (ld === 1) { const a = a0 + 0.2 + (a1 - a0 - 0.6) * x; cara(gS, [F(a, b1 + 0.02, h0), F(a + w, b1 + 0.02, h0), F(a + w, b1 + 0.02, h0 + hh), F(a, b1 + 0.02, h0 + hh)], col, sRef(F, 0, 1)); }
              else if (ld === 2) { const b = b0 + 0.2 + (b1 - b0 - 0.6) * x; cara(gS, [F(a0 - 0.02, b, h0), F(a0 - 0.02, b + w, h0), F(a0 - 0.02, b + w, h0 + hh), F(a0 - 0.02, b, h0 + hh)], col, sRef(F, -1, 0)); }
              else { const b = b0 + 0.2 + (b1 - b0 - 0.6) * x; cara(gS, [F(a1 + 0.02, b, h0), F(a1 + 0.02, b + w, h0), F(a1 + 0.02, b + w, h0 + hh), F(a1 + 0.02, b, h0 + hh)], col, sRef(F, 1, 0)); }
            }
            return { ia0, ia1, ib0, ib1 };
          };
          // pila 1 (remojo): la planta se macera en el agua
          const P1 = pila(0, 9, -3.5, 3.5, 2.2, 1.0, 0.45, 1);
          cara(gP, [F(P1.ia0, P1.ib0, 1.85), F(P1.ia1, P1.ib0, 1.85), F(P1.ia1, P1.ib1, 1.85), F(P1.ia0, P1.ib1, 1.85)], cRemojo, UP);
          for (let i = 0; i < 14; i++) gema(gS, ico, F(0.9 + 7.2 * hz(i, 91), -2.6 + 5.2 * hz(i, 92), 1.9), (0.5 + 0.3 * hz(i, 93)) * M, 0.16 * M, (0.32 + 0.15 * hz(i, 94)) * M, hz(i, 95) * 3, cHoja.clone().lerp(cRemojo, 0.35 * hz(i, 96)), 0.2);
          // pila 2 (batido): su agua la dibuja `en` (olas, espuma y el color)
          const P2 = pila(9.2, 17.2, -4, 4, 1.4, 0.15, 0.45, 2);
          // pila 3 (asiento): el lodo azul
          const P3 = pila(17.4, 23.4, -3, 3, 0.75, 0.05, 0.4, 3);
          cara(gP, [F(P3.ia0, P3.ib0, 0.32), F(P3.ia1, P3.ib0, 0.32), F(P3.ia1, P3.ib1, 0.32), F(P3.ia0, P3.ib1, 0.32)], cLodoAz, UP);
          for (let i = 0; i < 8; i++) gema(gS, ico, F(18.3 + 4.2 * hz(i, 97), -2.1 + 4.2 * hz(i, 98), 0.34), (0.3 + 0.2 * hz(i, 99)) * M, 0.08 * M, (0.25 + 0.15 * hz(i, 100)) * M, hz(i, 101) * 3, cLodoAz.clone().multiplyScalar(0.85 + 0.3 * hz(i, 102)), 0.3);
          // los caños de una pila a la otra
          cara(gP, [F(8.98, -0.3, 1.88), F(8.98, 0.3, 1.88), F(9.65, 0.3, 1.05), F(9.65, -0.3, 1.05)], cRemojo.clone().lerp(cAmar, 0.4), sRef(F, 1, 0));
          caja(gS, F, 8.6, 9.5, -0.45, -0.3, 1.7, 2.3, cMampTope); caja(gS, F, 8.6, 9.5, 0.3, 0.45, 1.7, 2.3, cMampTope);
          cara(gP, [F(17.18, -0.25, 1.06), F(17.18, 0.25, 1.06), F(17.85, 0.25, 0.4), F(17.85, -0.25, 0.4)], cAnil.clone().lerp(cAmar, 0.3), sRef(F, 1, 0));
          // la escalinata a la pila 1
          for (let i = 0; i < 4; i++) caja(gS, F, 1.2, 2.9, -3.5 - (4 - i) * 0.45, -3.45, -0.4, 0.55 * (i + 1), cMamp.clone().multiplyScalar(0.9 + 0.05 * i), cMampTope);
          // el montón de planta (manojos) junto a la escalinata
          for (let i = 0; i < 18; i++) {
            const a = -13.5 + 5.5 * hz(i, 103), b = -7.2 + 4 * hz(i, 104), h = 0.25 + 0.75 * hz(i, 105) * (1 - Math.abs(a + 10.7) / 3.2);
            gema(gS, ico, F(a, b, Math.max(0.2, h)), (0.7 + 0.3 * hz(i, 106)) * M, 0.32 * M, (0.42 + 0.15 * hz(i, 107)) * M, hz(i, 108) * 3, cHoja.clone().multiplyScalar(0.8 + 0.3 * hz(i, 109)), 0.2);
          }
          // el secadero: petates con el lodo azul al sol
          parche(gP, OB0 + 24.6, OB0 + 35.4, v0 - 4.4, v0 + 4.4, idV, 2.2, (u, v) => cPatio.clone().lerp(cCal, 0.35).multiplyScalar(0.95 + 0.08 * ruido(u, v, 2, 110)), 0.09);
          for (let j = 0; j < 4; j++) {
            const a0 = 25.3 + (j % 2) * 5.1, b0 = -3.8 + Math.floor(j / 2) * 4.0;
            caja(gS, F, a0, a0 + 4.3, b0, b0 + 3.1, 0.0, 0.12, cPetate.clone().multiplyScalar(0.9 + 0.12 * hz(j, 111)));
            for (let i = 0; i < 15; i++) {
              const a = a0 + 0.45 + (i % 5) * 0.82, b = b0 + 0.5 + Math.floor(i / 5) * 1.02, s = 0.17 + 0.05 * hz(j * 20 + i, 112);
              caja(gS, F, a - s, a + s, b - s, b + s, 0.12, 0.24 + 0.05 * hz(j * 20 + i, 113), cLodoAz.clone().multiplyScalar(0.8 + 0.35 * hz(j * 20 + i, 114)));
            }
          }
          for (let i = 0; i < 2; i++) { const B = F(19.5 + i * 1.6, 4.3, 0); tubo(gS, B, [B[0], B[1] + 0.7 * M, B[2]], 0.3 * M, 12, cBarro.clone().multiplyScalar(0.9 + 0.1 * i), 0.2 * M); }
          return { hb, F, P2 };
        });

        // ================= las laderas altas: ranchos con su milpa (suben con «laderas»)
        const RL = [];
        for (let i = 0; i < nL; i++) {
          const [u, v] = G.laderaPt(i), s = LADERA[i][1], k = 700 + i * 17, lado = i % 2 ? -1 : 1;
          const mapV = (uu, w) => s * (G.vf(uu, s) + w);
          const mu0 = lado > 0 ? u + 6 : u - 22, mu1 = mu0 + 16;
          enGrupo(gLM(i), () => milpa(mu0, mu1, 86, 112, mapV, 9000 + i * 401));
          const R = enGrupo(gLR(i), () => rancho(u, v, rumboA(v, k), k));
          R.milpa = { u0: mu0, u1: mu1, mapV }; R.s = s; RL.push(R);
          humos.push({ P: R.humo, g: gLR(i), f: hz(i, 165), ladera: i });
          if (noche) { brillos.push({ P: R.luzP, g: gLR(i), f: hz(i, 166), ladera: i }); brillos.push({ P: R.luzF, g: gLR(i), f: hz(i, 167), ladera: i }); }
        }

        // ================= el monte: árboles secos, la ribera, matorral y rocas (fijos)
        const enRect = (u, v, q, m) => u > q[0] - m && u < q[1] + m && v > q[2] - m && v < q[3] + m;
        const reservado = (u, v, m, sinRio) => {
          if (rio && !sinRio && Math.abs(v - G.vr(u)) < 9 + m) return true;
          for (let i = 0; i < nR; i++) if (Math.hypot(u - FONDO[i][0], v - FONDO[i][1]) < 10 + m) return true;
          for (const q of MF) if (enRect(u, v, q, 2 + m)) return true;
          if (enRect(u, v, [CASA[0] - 18, CASA[0] + 14, CASA[1] - 8, CASA[1] + 22], m)) return true;
          if (enRect(u, v, [CHIQ[0] - 2, CORRAL[0] + 17, CORRAL[1] - 12, CORRAL[1] + 14], m)) return true;
          if (enRect(u, v, [OB0 - 17, OB0 + 38, OBRAJE[1] - 10, OBRAJE[1] + 9], m)) return true;
          for (const R of RL) { if (Math.hypot(u - R.u, v - R.v) < 12 + m) return true; const w = Math.abs(v) - G.vf(u, R.s); if (u > R.milpa.u0 - 2 - m && u < R.milpa.u1 + 2 + m && w > 84 - m && w < 114 + m && Math.sign(v) === R.s) return true; }
          return dVereda(u, v) < 3 + m;
        };
        const enPotrero = (u, v) => POTREROS.some((q) => enRect(u, v, q, 0));
        const arbol = (u, v, H, col, k) => {
          const B = Eg(u, v, -0.25), sc = H / 6, top = [B[0] + (hz(k, 1) - 0.5) * 0.4 * M, B[1] + H * 0.55 * M, B[2] + (hz(k, 2) - 0.5) * 0.4 * M];
          tubo(sS, B, top, 0.17 * sc * M, 5, cTronco, 0.1 * sc * M);
          for (let c = 0; c < 3; c++) {
            const a = hz(k * 3 + c, 3) * TAU, rr = 0.26 * H * hz(k * 3 + c, 4);
            gema(sS, ico, [top[0] + Math.cos(a) * rr * M, top[1] + (0.1 + 0.1 * c) * H * M, top[2] + Math.sin(a) * rr * M], 0.36 * H * M * (0.8 + 0.3 * hz(k * 3 + c, 5)), 0.17 * H * M, 0.34 * H * M, hz(k * 3 + c, 6) * 3, col.clone().multiplyScalar(0.84 + 0.25 * hz(k * 3 + c, 7)), 0.15);
          }
        };
        {
          let n = 0;
          for (let k = 0; k < 90 && n < 22; k++) {
            const u = UA + 20 + (UB - UA - 40) * hz(k, 300), v = (hz(k, 301) < 0.5 ? -1 : 1) * (20 + 125 * hz(k, 302));
            if (reservado(u, v, 3) || G.dLad(u, v) > -4) continue;
            if (enPotrero(u, v) && hz(k, 303) > 0.3) continue;
            arbol(u, v, 5 + 3.5 * hz(k, 304), hz(k, 305) < 0.4 ? cCopaSeca : cCopa, 3000 + k); n++;
          }
          n = 0;
          for (let k = 0; k < 120 && n < 30 && rio; k++) {
            const u = UA + (UB - UA) * hz(k, 310), w = (hz(k, 311) < 0.5 ? -1 : 1) * (9.5 + 9 * hz(k, 312)), v = G.vr(u) + w;
            if (reservado(u, v, 2, true) || enPotrero(u, v) && hz(k, 313) > 0.5) continue;
            arbol(u, v, 6.5 + 4 * hz(k, 314), cRibera.clone().lerp(cCopa, 0.4), 3500 + k); n++;
          }
          n = 0;
          for (let k = 0; k < 260 && n < 48; k++) {
            const s = hz(k, 320) < 0.5 ? -1 : 1, u = UA + 10 + (UB - UA - 20) * hz(k, 321), d = 8 + 285 * Math.pow(hz(k, 322), 0.85), v = s * (G.vf(u, s) + d);
            if (reservado(u, v, 4)) continue;
            arbol(u, v, 4 + 3 * hz(k, 323), hz(k, 324) < 0.55 ? cCopaSeca : cMonte.clone().lerp(cCopa, 0.5), 4000 + k); n++;
          }
          for (let k = 0; k < 300; k++) {
            const s = hz(k, 330) < 0.5 ? -1 : 1, u = UA - 30 + (UB - UA + 60) * hz(k, 331), d = -20 + 320 * hz(k, 332), v = s * (G.vf(u, s) + d);
            if (reservado(u, v, 1)) continue;
            const sz = 0.7 + 1.1 * hz(k, 333), B = Eg(u, v, 0), cc = cMonte.clone().lerp(cZacate, 0.3 * hz(k, 334)).multiplyScalar(0.8 + 0.3 * hz(k, 335));
            gema(sS, oct, [B[0], B[1] + 0.4 * sz * M, B[2]], 1.2 * sz * M, 0.65 * sz * M, 1.0 * sz * M, hz(k, 336) * 3, cc, 0.15);
          }
          for (let k = 0; k < 45; k++) {
            const s = hz(k, 340) < 0.5 ? -1 : 1, u = UA + (UB - UA) * hz(k, 341), d = 30 + 270 * hz(k, 342), v = s * (G.vf(u, s) + d);
            if (reservado(u, v, 2)) continue;
            const rr = 1.2 + 2.6 * hz(k, 343);
            gema(sS, oct, Eg(u, v, rr * 0.15), rr * 1.4 * M, rr * 0.7 * M, rr * M, TAU * hz(k, 344), cRoca.clone().multiplyScalar(0.8 + 0.3 * hz(k, 345)), 0.12);
          }
        }

        // ================= las mallas
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(tierra, { lejos: 0.3 }, 2);
        poner(aguaR, { desfase: 2 }, 3);
        poner(sP, { desfase: 3 }, 3);
        poner(sS, {}, 3);
        const matGS = malla.material({}), matGP = malla.material({ desfase: 3 }), matGL = malla.material({ desfase: 2, luz: true });
        mats.push(matGS, matGP, matGL);
        const GRM = {};
        for (const g of Object.keys(GR)) {
          const q = GR[g], L = [];
          if (q.S.idx.length) L.push(malla.poner(q.S, matGS, 3));
          if (q.P.idx.length) L.push(malla.poner(q.P, matGP, 3));
          if (q.L.idx.length) { malla.marcarLuz(q.L, q.L.pos.length / 3, 0); L.push(malla.poner(q.L, matGL, 4)); }
          GRM[g] = L;
        }

        // ================= el agua de la pila del batido (olas, espuma, el color que cambia: la mueve `en`)
        const NA2 = 14, NB2 = 14, P2 = OBR.P2, FP = OBR.F;
        const aguaP = (() => {
          const g = new THREE.BufferGeometry(), n = (NA2 + 1) * (NB2 + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [], ab = [];
          for (let i = 0; i <= NA2; i++) for (let j = 0; j <= NB2; j++) {
            const a = P2.ia0 + (P2.ia1 - P2.ia0) * i / NA2, b = P2.ib0 + (P2.ib1 - P2.ib0) * j / NB2;
            ab.push([a, b, FP(a, b, 1.05)]);
          }
          for (let i = 0; i < NA2; i++) for (let j = 0; j < NB2; j++) { const a = i * (NB2 + 1) + j, b = a + 1, d = a + NB2 + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
          const mat = malla.material({ desfase: 1 }); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
          return { g, ab };
        })();

        // ================= puntos: humo, brillos de noche, destellos del río, espuma
        const uPx = { value: 1 }, uT = { value: 0 };
        const mkPts = (n, attrs, vs, fs, orden, aditivo, col) => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Math.max(1, n) * 3), 3));
          for (const [nm, d] of attrs) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(Math.max(1, n) * d), d));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, cA: { value: col.clone() }, uK: { value: 1 }, uV: { value: new THREE.Vector2(0, 0) } },
            transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: vs, fragmentShader: sRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return { g, mat };
        };
        const NPh = 8;
        const humo = mkPts(humos.length * NPh, [["aF", 2], ["aV", 1]],
          "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec2 aF; attribute float aV; varying float vA; void main(){ float a = fract(uT / 7.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 5.0, a * 8.0, uV.y * a * a * 5.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aV > 0.01 ? clamp((0.6 + 2.6 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 70.0) : 0.0; vA = aV * (1.0 - a) * smoothstep(0.0, 0.12, a); }",
          "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }",
          8, false, cHumo);
        {
          const P = humo.g.attributes.position.array, A = humo.g.attributes.aF.array;
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { P.set(h.P, (i * NPh + j) * 3); A[(i * NPh + j) * 2] = h.f; A[(i * NPh + j) * 2 + 1] = j / NPh; } });
          const vi = DIR(Math.cos(2.2), Math.sin(2.2)); humo.mat.uniforms.uV.value.set(vi[0], -vi[1]); humo.mat.uniforms.uK.value = noche ? 0.14 : 0.4;
        }
        const brillo = brillos.length ? mkPts(brillos.length, [["aF", 1], ["aV", 1]],
          "uniform float uPx, uM, uT; attribute float aF, aV; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aV > 0.01 ? clamp(3.0 * uM * uPx / max(1e-3, -mv.z), 1.5, 34.0) : 0.0; vA = aV * (0.8 + 0.12 * sin(uT * 7.3 + aF * 40.0) + 0.08 * sin(uT * 2.9 + aF * 17.0)); }",
          "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }",
          9, true, cLuz) : null;
        if (brillo) { const P = brillo.g.attributes.position.array, A = brillo.g.attributes.aF.array; brillos.forEach((b, i) => { P.set(b.P, i * 3); A[i] = b.f; }); }
        const NDe = rio ? 170 : 0;
        const destellos = NDe ? mkPts(NDe, [["aA", 1]],
          "uniform float uPx, uM; attribute float aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(1.8 * uM * uPx / max(1e-3, -mv.z), 1.2, 9.0); vA = aA; }",
          "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 3.0); gl_FragColor = vec4(srgb(cA) * a, a); }",
          7, true, cBrilloAgua) : null;
        if (destellos) destellos.mat.uniforms.uK.value = noche ? 0.35 : 0.65;
        const gl = Array.from({ length: NDe }, (_, i) => ({ s0: hz(i, 200), o: (hz(i, 201) - 0.5) * 1.6, f: hz(i, 202), vel: 1.2 + 1.0 * hz(i, 203) }));
        const NEs = 46;
        const espuma = mkPts(NEs, [["aA", 1], ["aS", 1]],
          "uniform float uPx, uM; attribute float aA, aS; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uM * uPx / max(1e-3, -mv.z), 1.0, 40.0) : 0.0; vA = aA; }",
          "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.2); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }",
          5, false, cEspuma);
        espuma.mat.uniforms.uK.value = noche ? 0.5 : 0.9;
        const esp = Array.from({ length: NEs }, (_, i) => ({ c: i % 3, a: hz(i, 210), b: hz(i, 211), f: hz(i, 212), w: 0.9 + 1.4 * hz(i, 213), s: 0.35 + 0.5 * hz(i, 214) }));

        // ================= los animales (geometrías en metros; x adelante): vacas, caballos, cerdos
        const geoA = (fn) => { const a = nueva(); fn(a); return malla.geometria(a); };
        const pata = (a, x, z, y1, w, col) => caja(a, FO, x - w, x + w, z - w, z + w, 0, y1, col);
        const vacaG = (col, baja) => geoA((a) => {
          caja(a, FO, -0.95, 0.85, -0.33, 0.33, 0.72, 1.38, col);
          gema(a, oct, [0, 0.95, 0], 0.95, 0.36, 0.37, 0, col.clone().multiplyScalar(0.95));
          for (const [x, z] of [[0.62, 0.2], [0.62, -0.2], [-0.7, 0.2], [-0.7, -0.2]]) { pata(a, x, z, 0.76, 0.07, col.clone().multiplyScalar(0.85)); caja(a, FO, x - 0.075, x + 0.075, z - 0.075, z + 0.075, 0, 0.1, cPezuna); }
          if (baja) { caja(a, FO, 0.75, 1.05, -0.17, 0.17, 0.5, 1.25, col); caja(a, FO, 1.0, 1.4, -0.16, 0.16, 0.12, 0.55, col); caja(a, FO, 1.32, 1.5, -0.12, 0.12, 0.04, 0.26, col.clone().lerp(cCuerno, 0.4)); }
          else { caja(a, FO, 0.82, 1.35, -0.17, 0.17, 1.05, 1.45, col); caja(a, FO, 1.3, 1.5, -0.13, 0.13, 1.0, 1.24, col.clone().lerp(cCuerno, 0.4)); }
          const hy = baja ? 0.5 : 1.42, hx = baja ? 1.15 : 1.0;
          tubo(a, [hx, hy, 0.12], [hx - 0.05, hy + 0.1, 0.32], 0.035, 5, cCuerno, 0.02); tubo(a, [hx, hy, -0.12], [hx - 0.05, hy + 0.1, -0.32], 0.035, 5, cCuerno, 0.02);
          tubo(a, [-0.95, 1.3, 0], [-1.04, 0.55, 0], 0.04, 4, col.clone().multiplyScalar(0.8), 0.03);
        });
        const caballoG = (col, baja, sinPatas) => geoA((a) => {
          caja(a, FO, -0.8, 0.72, -0.25, 0.25, 0.98, 1.5, col);
          gema(a, oct, [0, 1.2, 0], 0.85, 0.3, 0.29, 0, col.clone().multiplyScalar(0.95));
          if (!sinPatas) for (const [x, z] of [[0.58, 0.15], [0.58, -0.15], [-0.62, 0.15], [-0.62, -0.15]]) { tubo(a, [x, 1.02, z], [x, 0.08, z], 0.065, 5, col.clone().multiplyScalar(0.8), 0.05); caja(a, FO, x - 0.06, x + 0.06, z - 0.06, z + 0.06, 0, 0.1, cPezuna); }
          if (baja) { tubo(a, [0.65, 1.35, 0], [1.05, 0.7, 0], 0.17, 6, col, 0.13); tubo(a, [1.05, 0.7, 0], [1.25, 0.15, 0], 0.13, 6, col, 0.09); }
          else { tubo(a, [0.62, 1.35, 0], [0.98, 1.95, 0], 0.17, 6, col, 0.13); tubo(a, [0.98, 1.98, 0], [1.4, 1.62, 0], 0.13, 6, col, 0.09); }
          const mn = baja ? [[0.6, 1.5], [1.0, 0.85]] : [[0.58, 1.5], [0.92, 2.05]];
          tubo(a, [mn[0][0], mn[0][1], 0], [mn[1][0], mn[1][1], 0], 0.06, 4, cPezuna);
          tubo(a, [-0.82, 1.42, 0], [-1.02, 0.72, 0], 0.08, 5, cPezuna, 0.04);
        });
        const cerdoG = (col) => geoA((a) => {
          caja(a, FO, -0.5, 0.45, -0.24, 0.24, 0.25, 0.7, col);
          gema(a, oct, [0, 0.48, 0], 0.58, 0.27, 0.28, 0, col.clone().multiplyScalar(0.96));
          caja(a, FO, 0.45, 0.75, -0.17, 0.17, 0.32, 0.62, col); caja(a, FO, 0.75, 0.86, -0.09, 0.09, 0.36, 0.5, col.clone().lerp(tonos.mal, 0.2));
          for (const z of [0.11, -0.11]) cara(a, [[0.6, 0.62, z], [0.68, 0.62, z * 1.5], [0.66, 0.74, z * 1.6], [0.6, 0.7, z * 1.3]], col.clone().multiplyScalar(0.9), [0, 0, Math.sign(z)]);
          for (const [x, z] of [[0.3, 0.15], [0.3, -0.15], [-0.35, 0.15], [-0.35, -0.15]]) pata(a, x, z, 0.3, 0.05, col.clone().multiplyScalar(0.85));
        });
        const NAn = clamp(p.ganado | 0, 0, 30), matAn = malla.material({}); mats.push(matAn);
        const animales = [];
        if (NAn) {
          const geoV = cVacas.map((c) => [vacaG(c, false), vacaG(c, true)]), geoC = cCaballos.map((c) => [caballoG(c, false), caballoG(c, true)]), geoP = cCerdos.map((c) => cerdoG(c));
          let enCorral = 0, cPot = 0;
          for (let i = 0; i < NAn; i++) {
            const tipo = i % 7 < 4 ? "vaca" : i % 7 < 6 ? "caballo" : "cerdo", k = 600 + i;
            const baja = hz(k, 1) < 0.55;
            const geom = tipo === "vaca" ? geoV[i % 3][baja ? 1 : 0] : tipo === "caballo" ? geoC[(i >> 1) % 3][baja ? 1 : 0] : geoP[i % 2];
            let u, v;
            if (tipo === "cerdo") { u = CHIQ[0] + 1.6 + (CHIQ[1] - CHIQ[0] - 3.2) * hz(k, 2); v = CHIQ[2] + 1.6 + (CHIQ[3] - CHIQ[2] - 3.2) * hz(k, 3); }
            else if (tipo === "vaca" && enCorral < 4) { enCorral++; u = CORRAL[0] - 12 + 24 * hz(k, 2); v = CORRAL[1] - 7.5 + 15 * hz(k, 3); }
            else { const q = POTREROS[cPot++ % 4]; u = q[0] + 10 + (q[1] - q[0] - 20) * hz(k, 2); v = q[2] + 10 + (q[3] - q[2] - 20) * hz(k, 3); }
            const mesh = new THREE.Mesh(geom, matAn); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; scene.add(mesh);
            animales.push({ mesh, u, v, f: TAU * hz(k, 4), w: 0.04 + 0.05 * hz(k, 5), amp: tipo === "cerdo" ? 0.5 : 0.9, ang: TAU * hz(k, 6), esc: 0.9 + 0.2 * hz(k, 7), th: 0.62 + 0.26 * i / Math.max(1, NAn) });
          }
        }

        // ================= la gente
        const gente = [];                                        // {sx, pose, u, v, du, dv | ru, vel, s0, lev, kf, bulto, ...}
        const ROLF = [["cuclillas", "p"], ["camina", "p"], ["fogon", "m"], ["cosechar", "p"], ["camina", "m"], ["hachar", "p"], ["cuclillas", "m"], ["puerta", "m"], ["cosechar", "p"], ["camina", "p"]];
        const nFP = Math.min(10, nR), keep = Math.ceil(nFP * 0.3);
        const enMilpa = (q, k, mapV) => { const u = q[0] + 3 + (q[1] - q[0] - 6) * hz(k, 1), w = q[2] + 2.2 * (1 + Math.floor((q[3] - q[2] - 4) / 2.2 * hz(k, 2))); return [u, mapV ? mapV(u, w) : w]; };
        const rolEn = (rol, R, q, k, mapV) => {
          const g = {};
          if (rol === "cuclillas" || rol === "cosechar") { const [u, v] = enMilpa(q, k, mapV); Object.assign(g, { u, v, du: 1, dv: 0, pose: rol === "cuclillas" ? { nombre: "cuclillas", alto: 0.2 } : { nombre: "cosechar", periodo: 3 + hz(k, 3), fase: hz(k, 4) } }); }
          else if (rol === "camina") { const [mu, mv] = enMilpa(q, k + 7, mapV); g.ru = polil([R.puerta, [mu, mv]]); g.vel = 0.75 + 0.25 * hz(k, 5); g.s0 = hz(k, 6); g.pose = "de_pie"; }
          else if (rol === "fogon") { const [fu, fv] = R.fogon, a = TAU * hz(k, 7); Object.assign(g, { u: fu + Math.cos(a) * 0.95, v: fv + Math.sin(a) * 0.95, du: -Math.cos(a), dv: -Math.sin(a), pose: { nombre: "cuclillas", alto: 0.3 } }); }
          else if (rol === "hachar") { Object.assign(g, { u: R.lena[0], v: R.lena[1] - 1.2, du: 0, dv: 1, pose: { nombre: "hachar", periodo: 1.6 + 0.4 * hz(k, 8), fase: hz(k, 9) } }); }
          else { const [du, dv] = [R.puerta[0] - R.u, R.puerta[1] - R.v], l = Math.hypot(du, dv) || 1; Object.assign(g, { u: R.puerta[0] + du / l * 0.5, v: R.puerta[1] + dv / l * 0.5, du: du / l, dv: dv / l, pose: "de_pie" }); }
          return g;
        };
        for (let j = 0; j < nFP; j++) {
          const r0 = j % nR, R = RF[r0], [rol, sx] = ROLF[j % ROLF.length];
          const g = rolEn(rol, R, R.milpa, 1200 + j * 7);
          const th = j >= keep ? 0.05 + 0.72 * (nFP - 1 - j) / Math.max(1, nFP - keep) : 2;
          g.sx = sx; g.kf = (S) => (1 - S.skFR[r0]) * (1 - lisa(th, th + 0.15, S.fV)); gente.push(g);
        }
        const ROLL = [["cuclillas", "p"], ["fogon", "m"], ["camina", "p"], ["puerta", "m"], ["cosechar", "p"], ["camina", "m"], ["cuclillas", "m"], ["hachar", "p"]];
        const nLP = Math.min(8, nL);
        for (let j = 0; j < nLP; j++) {
          const R = RL[j], [rol, sx] = ROLL[j % ROLL.length], q = [R.milpa.u0, R.milpa.u1, 86, 112];
          const g = rolEn(rol, R, q, 1500 + j * 7, R.milpa.mapV);
          g.sx = sx; g.kf = (S) => lisa(0.55, 1, S.kLR[j]); gente.push(g);
        }
        // los peones (con «haciendas»)
        const nPe = clamp(p.peones | 0, 0, 8), O = OBR, Fo = (a, b) => [OB0 + a, OBRAJE[1] + b];
        const levO = (a, b, h) => { const [u, v] = Fo(a, b); return Math.max(0, (O.hb + h) - G.vis(u, v)) * K; };
        const PEON = [
          { u: Fo(11.4, 3.78)[0], v: Fo(11.4, 3.78)[1], du: 0, dv: -1, lev: levO(11.4, 3.78, 1.4), pose: { nombre: "empujar_vara", vara: 2.8, periodo: 2.4, fase: 0 }, bate: [11.4, 2.0] },
          { u: Fo(15.0, -3.78)[0], v: Fo(15.0, -3.78)[1], du: 0, dv: 1, lev: levO(15.0, -3.78, 1.4), pose: { nombre: "empujar_vara", vara: 2.8, periodo: 2.4, fase: 0.5 }, bate: [15.0, -2.0] },
          { u: Fo(20.4, 2.8)[0], v: Fo(20.4, 2.8)[1], du: 0, dv: -1, lev: levO(20.4, 2.8, 0.75), pose: { nombre: "cuclillas", alto: 0.1 } },
          { u: Fo(28.0, 0.15)[0], v: Fo(28.0, 0.15)[1], du: 0.3, dv: -1, lev: 0.1 * K, pose: { nombre: "cuclillas", alto: 0.15 } },
          { ru: polil([Fo(-8.2, -5.4), Fo(0.8, -5.9)]), vel: 0.8, s0: 0.2, pose: "de_pie", manojo: true },
          { u: Fo(4.5, -3.27)[0], v: Fo(4.5, -3.27)[1], du: 0, dv: 1, lev: levO(4.5, -3.27, 2.2), pose: { nombre: "empujar_vara", vara: 2.6, periodo: 3.6, fase: 0.3 } },
          { ru: polil([[CORRAL[0] - 12, CORRAL[1] + 12.5], [CORRAL[0] + 12, CORRAL[1] + 12.5]]), vel: 0.7, s0: 0.6, pose: "de_pie" },
          { u: casaInfo.lena[0], v: casaInfo.lena[1], du: 1, dv: 0, pose: { nombre: "hachar", periodo: 1.7, fase: 0.2 } },
        ];
        for (let j = 0; j < nPe; j++) { const g = Object.assign({ sx: "p" }, PEON[j]); g.kf = (S) => lisa(0.78 + 0.02 * j, 0.9 + 0.02 * j, S.fH); gente.push(g); }
        const bateCol = PEON.slice(0, Math.min(2, nPe)).map((q) => q.bate);
        // los cargadores (la vereda)
        const nC = clamp(p.cargadores | 0, 0, 10), SPc = 4.6;
        for (let j = 0; j < nC; j++) gente.push({ sx: "p", carga: j, pose: "de_pie", bulto: true });
        // los vaqueros (a caballo)
        const nV = clamp(p.vaqueros | 0, 0, 3), VQ = [POTREROS[0], POTREROS[2], POTREROS[3]];
        const caballos = [];
        if (nV) {
          const pataG = geoA((a) => { tubo(a, [0, 0, 0], [0, -0.94, 0], 0.065, 5, cPezuna.clone().lerp(cCaballos[0], 0.5), 0.05); caja(a, FO, -0.06, 0.06, -0.06, 0.06, -1.02, -0.92, cPezuna); });
          for (let j = 0; j < nV; j++) {
            const q = VQ[j], ru = polil([[q[0] + 12, q[2] + 12], [q[1] - 12, q[2] + 12], [q[1] - 12, q[3] - 12], [q[0] + 12, q[3] - 12]], true);
            const grp = new THREE.Group(), body = new THREE.Mesh(caballoG(cCaballos[j % 3], false, true), matAn); body.frustumCulled = false; grp.add(body);
            const patas = [[0.58, 0.15, 0], [0.58, -0.15, 0.5], [-0.62, 0.15, 0.5], [-0.62, -0.15, 0]].map(([x, z, o]) => { const m = new THREE.Mesh(pataG, matAn); m.frustumCulled = false; m.position.set(x, 1.02, z); grp.add(m); return { m, o }; });
            grp.visible = false; scene.add(grp);
            caballos.push({ grp, patas, ru, s0: ru.L * hz(j, 400), vel: 1.5 });
            gente.push({ sx: "p", vaquero: j, pose: { nombre: "sentado", banco: false }, lev: 0.98 * TG * K });
          }
        }
        const gp = gente.filter((g) => g.sx === "p"), gm = gente.filter((g) => g.sx === "m");
        const flo = (tipo, L, s0) => L.length ? ctx.flota(tipo, L.length, { tamano: K * TG, orden: 6, semilla: (p.semilla * 13 + np * 7 + s0) % 991, pieza: p.id,
          pose: (i) => L[i].poseAhora || "de_pie" }) : null;
        const flP = flo("persona", gp, 0), flM = flo("mujer", gm, 500);
        const geoBulto = geoA((a) => gema(a, ico, [0, 0, 0], 0.27, 0.33, 0.25, 0, cSaco, 0.15)), geoManojo = geoA((a) => gema(a, ico, [0, 0, 0], 0.42, 0.24, 0.3, 0, cHoja, 0.2));
        for (const g of gente) if (g.bulto || g.manojo) { g.mb = new THREE.Mesh(g.manojo ? geoManojo : geoBulto, matAn); g.mb.frustumCulled = false; g.mb.renderOrder = 6; g.mb.visible = false; scene.add(g.mb); }

        // los eventos «fase» de esta pieza: antes del primero de cada fase, esa fase vale 0; el fin de «haciendas» y la duración de «cargadores»
        const t0 = {}, tFin = {}, durC = [];
        for (const ev of (ctx.M.eventos || [])) if (ev.tipo === "fase" && ev.pieza === p.id) {
          t0[ev.nombre] = Math.min(t0[ev.nombre] === undefined ? 1e9 : t0[ev.nombre], ev.t);
          tFin[ev.nombre] = Math.max(tFin[ev.nombre] === undefined ? -1e9 : tFin[ev.nombre], ev.t + (ev.dur || 0));
          if (ev.nombre === "cargadores") durC.push([ev.t, ev.dur || 1]);
        }
        const st = { id: p.id, p, M, K, TG, G, W2, DIR, E, Eg, mats, GRM, uPx, uT, humo, humos, brillo, brillos, destellos, gl, espuma, esp, aguaP, FP, P2, OBR, bateCol,
          animales, caballos, gente, gp, gm, flP, flM, VP, SPc, nC, nR, nM, nL, nFP, t0, tFin, durC, rio,
          aR: Array.from({ length: nR }, (_, i) => 0.02 + 0.22 * i / Math.max(1, nR - 1)), aM: Array.from({ length: nM }, (_, i) => 0.06 + 0.2 * i / Math.max(1, nM - 1)),
          aL: Array.from({ length: nL }, (_, i) => 0.05 + 0.45 * i / Math.max(1, nL - 1)), keepR: Math.ceil(nR * 0.35), noche,
          gFR, gFM, gPO, G_CASA, G_CORRAL, G_OBRAJE, gLR, gLM, cAmar, cAnil, cEspuma, estado: {} };
        MAQ.VALLEANIL.piezas[p.id] = { G, W2, E, M, ux, uy, estado: () => Object.assign({}, st.estado) };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const p = s.p, M = s.M, G = s.G;
        const escrita = (n) => !!(ctx.faseEscrita && ctx.faseEscrita(s.id, n));
        const fz = (n, par) => { if (escrita(n)) return clamp(+ctx.fase(s.id, n) || 0, 0, 1); const a = s.t0[n]; return a !== undefined && t < a ? 0 : clamp(+par || 0, 0, 1); };
        const fV = fz("vaciar", p.vaciado), fH = fz("haciendas", p.hacendado);
        const conL = escrita("laderas") || s.t0.laderas !== undefined || (p.en_laderas !== null && p.en_laderas !== undefined);
        const fL = conL ? fz("laderas", p.en_laderas === null || p.en_laderas === undefined ? 0 : p.en_laderas) : lisa(0.55, 1, fH);
        const conC = escrita("cargadores") || s.t0.cargadores !== undefined, fC = conC ? fz("cargadores", 0) : null;
        s.estado = { cargadores: fC, vaciar: fV, haciendas: fH, laderas: fL };
        // ---- lo que se hunde y lo que sube
        const S = { fV, fH, fL, skFR: [], kLR: [] };
        // hundir (k = 0 arriba · 1 abajo del todo): la malla del grupo baja `prof` metros y, del todo abajo, se apaga
        const hund = (g, k, prof) => { for (const m of s.GRM[g] || []) { m.position.y = -k * prof * M; m.visible = k < 0.999; } };
        for (let i = 0; i < s.nR; i++) { const k = lisa(s.aR[i], s.aR[i] + 0.15, fH); S.skFR.push(k); hund(s.gFR(i), k, 7); }
        for (let i = 0; i < s.nM; i++) hund(s.gFM(i), lisa(s.aM[i], s.aM[i] + 0.15, fH), 3.4);
        for (let i = 0; i < 4; i++) hund(s.gPO(i), 1 - lisa(0.2 + 0.07 * i, 0.4 + 0.07 * i, fH), 2.6);
        const kCasa = lisa(0.35, 0.6, fH), kCor = lisa(0.42, 0.66, fH), kOb = lisa(0.5, 0.75, fH);
        hund(s.G_CASA, 1 - kCasa, 9); hund(s.G_CORRAL, 1 - kCor, 3); hund(s.G_OBRAJE, 1 - kOb, 3.8);
        for (let i = 0; i < s.nL; i++) {
          const k = lisa(s.aL[i], s.aL[i] + 0.2, fL), km = lisa(s.aL[i] + 0.1, s.aL[i] + 0.3, fL); S.kLR.push(k);
          hund(s.gLR(i), 1 - k, 7); hund(s.gLM(i), 1 - km, 3.4);
        }
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // ---- el humo y los brillos: se van con lo que se hunde (y con «vaciar», los fogones del fondo)
        const visF = (q) => {
          if (q.fondo !== undefined) { const r = q.fondo, th = r >= s.keepR ? 0.1 + 0.7 * (s.nR - 1 - r) / Math.max(1, s.nR - s.keepR) : 2; return (1 - S.skFR[r]) * (1 - lisa(th, th + 0.15, fV)) * (S.skFR[r] > 0.02 ? 0 : 1); }
          if (q.ladera !== undefined) return S.kLR[q.ladera] > 0.97 ? 1 : 0;
          return kCasa > 0.97 ? 1 : 0;
        };
        { const A = s.humo.g.attributes.aV.array, NPh = 8; s.humos.forEach((q, i) => { const v = visF(q); for (let j = 0; j < NPh; j++) A[i * NPh + j] = v; }); s.humo.g.attributes.aV.needsUpdate = true; }
        if (s.brillo) { const A = s.brillo.g.attributes.aV.array; s.brillos.forEach((q, i) => { A[i] = visF(q); }); s.brillo.g.attributes.aV.needsUpdate = true; }
        // ---- el agua que corre
        if (s.destellos) {
          const g = s.destellos.g, P = g.attributes.position.array, A = g.attributes.aA.array, V0 = UA - 20, SP = UB - UA + 40;
          s.gl.forEach((q, i) => {
            const u = V0 + ((((q.s0 * SP + q.vel * t) % SP) + SP) % SP), vc = G.vr(u);
            P.set(s.E(u, vc + q.o * 4.2, G.alto(u, vc) - BAJA + 0.7), i * 3);
            const ph = (t * 0.9 + q.f * 7) % 1;
            A[i] = Math.pow(Math.sin(Math.PI * ph), 2) * lisa(V0, V0 + 40, u) * (1 - lisa(V0 + SP - 40, V0 + SP, u));
          });
          g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true;
        }
        // ---- la pila del batido: olas (con los remos), el color (amarillo verdoso → azul) y la espuma
        {
          const bat = s.bateCol.length && kOb > 0.99 ? lisa(0.78, 0.92, fH) : 0;
          const tA = s.tFin.haciendas !== undefined ? s.tFin.haciendas : 0;
          const azul = kOb >= 1 && fH >= 1 ? lisa(tA, tA + 10, t) : 0;
          const hundO = (1 - kOb) * 3.8 * M;
          const ola = (a, bb) => {
            let h = 0.04 * Math.sin(1.7 * a - 2.3 * t) + 0.03 * Math.sin(1.3 * bb + 1.9 * t + 1.0);
            s.bateCol.forEach(([pa, pb], j) => { const r2 = (a - pa) * (a - pa) + (bb - pb) * (bb - pb); h += bat * 0.14 * Math.exp(-r2 / 1.6) * Math.sin(TAU * t / 2.4 + j * Math.PI + Math.sqrt(r2) * 2.2); });
            return h;
          };
          const g = s.aguaP.g, P = g.attributes.position.array, Cc = g.attributes.color.array, cb = s.cAmar.clone().lerp(s.cAnil, azul), cc = cb.clone();
          s.aguaP.ab.forEach(([a, bb, B], i) => {
            const h = ola(a, bb), sl = (ola(a + 0.3, bb) - ola(a - 0.3, bb)) / 0.6;
            P[i * 3] = B[0]; P[i * 3 + 1] = B[1] + h * M - hundO; P[i * 3 + 2] = B[2];
            cc.copy(cb).multiplyScalar(0.9 + clamp(sl * 1.6, -0.25, 0.25)); if (h > 0.07) cc.lerp(s.cEspuma, clamp((h - 0.07) * 5, 0, 0.5));
            Cc[i * 3] = cc.r; Cc[i * 3 + 1] = cc.g; Cc[i * 3 + 2] = cc.b;
          });
          g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
          const ge = s.espuma.g, PE = ge.attributes.position.array, AE = ge.attributes.aA.array, SE = ge.attributes.aS.array, P2 = s.P2;
          s.esp.forEach((q, i) => {
            let a, bb, al;
            if (q.c < 2 && s.bateCol[q.c]) { const [pa, pb] = s.bateCol[q.c], an = TAU * q.a + t * q.w * 0.3, rr = 0.3 + 1.3 * q.b; a = pa + Math.cos(an) * rr; bb = pb + Math.sin(an) * rr * 0.8; al = bat * (0.45 + 0.45 * Math.sin(TAU * t / 2.4 + q.f * 6)); }
            else { a = P2.ia0 + 0.3 + (P2.ia1 - P2.ia0 - 0.6) * ((q.a + 0.02 * t * q.w) % 1); bb = P2.ib0 + 0.3 + (P2.ib1 - P2.ib0 - 0.6) * q.b; al = bat * 0.35 * (0.5 + 0.5 * Math.sin(t * q.w + q.f * 9)); }
            a = clamp(a, P2.ia0 + 0.15, P2.ia1 - 0.15); bb = clamp(bb, P2.ib0 + 0.15, P2.ib1 - 0.15);
            const B = s.FP(a, bb, 1.05 + ola(a, bb) + 0.05); PE[i * 3] = B[0]; PE[i * 3 + 1] = B[1] - hundO; PE[i * 3 + 2] = B[2];
            AE[i] = Math.max(0, al); SE[i] = q.s;
          });
          ge.attributes.position.needsUpdate = true; ge.attributes.aA.needsUpdate = true; ge.attributes.aS.needsUpdate = true;
        }
        // ---- el ganado: pasta y se mueve poco
        for (const a of s.animales) {
          const k = lisa(a.th, a.th + 0.08, fH);
          a.mesh.visible = k > 0.01;
          if (!a.mesh.visible) continue;
          const u = a.u + a.amp * Math.sin(t * a.w + a.f), v = a.v + a.amp * 0.7 * Math.sin(t * a.w * 0.8 + a.f * 1.7);
          const [x, y] = s.W2(u, v), [dx, dy] = s.DIR(Math.cos(a.ang + 0.5 * Math.sin(t * a.w * 0.6 + a.f)), Math.sin(a.ang + 0.5 * Math.sin(t * a.w * 0.6 + a.f)));
          a.mesh.position.set(x, ctx.altura(x, y), -y); a.mesh.rotation.set(0, Math.atan2(dy, dx), 0); a.mesh.scale.setScalar(M * s.TG * a.esc * k);
        }
        // ---- los caballos de los vaqueros (las patas andan con lo recorrido)
        const kVaq = lisa(0.8, 0.92, fH);
        const montura = s.caballos.map((c) => {
          const sv = ((c.s0 + c.vel * t) % c.ru.L + c.ru.L) % c.ru.L, [u, v, du, dv] = enPol(c.ru, sv), [x, y] = s.W2(u, v), [dx, dy] = s.DIR(du, dv), l = Math.hypot(dx, dy) || 1;
          c.grp.visible = kVaq > 0.01;
          c.grp.position.set(x, ctx.altura(x, y), -y); c.grp.rotation.set(0, Math.atan2(dy / l, dx / l), 0); c.grp.scale.setScalar(M * s.TG * Math.max(kVaq, 1e-3));
          const fa = sv / 1.7 * TAU; c.patas.forEach((q) => q.m.rotation.set(0, 0, 0.42 * Math.sin(fa + q.o * TAU)));
          return { x, y, dx: dx / l, dy: dy / l };
        });
        // ---- la gente
        const VP = s.VP;
        let carga = null;
        if (s.nC) {
          const Lt = VP.L + 10, n = s.nC;
          if (fC === null) {
            const LC = VP.L + n * s.SPc + 30, h = (((30 + n * s.SPc + 0.95 * t) % LC) + LC) % LC;
            carga = { h, mov: true, vel: 0.95 };
          } else {
            const SH0 = 16 + n * s.SPc, h = SH0 + fC * (Lt + n * s.SPc - SH0), ev = s.durC.find(([a, d]) => t >= a && t <= a + d);
            carga = { h, mov: fC > 0 && fC < 1 && !!ev, vel: ev ? (Lt + n * s.SPc - SH0) / ev[1] : 0 };
          }
        }
        const ponerL = (L, fl) => {
          if (!fl) return;
          L.forEach((g, i) => {
            let u, v, du = 1, dv = 0, vel = 0, k = 1, lev = g.lev || 0, x, y, dx, dy;
            g.poseAhora = g.pose;
            if (g.carga !== undefined) {
              const sv = carga.h - g.carga * s.SPc;
              k = sv < 0 || sv > VP.L ? 0 : lisa(0, 5, sv) * (1 - lisa(VP.L - 8, VP.L, sv));
              [u, v, du, dv] = enPol(VP, sv);
              if (carga.mov) { vel = carga.vel * s.K; g.poseAhora = "caminar"; }
            } else if (g.vaquero !== undefined) {
              const m = montura[g.vaquero]; k = kVaq;
              x = m.x - m.dx * 0.12 * s.TG * M; y = m.y - m.dy * 0.12 * s.TG * M; dx = m.dx; dy = m.dy;
            } else {
              k = g.kf(S);
              if (g.ru) {
                const Lr = g.ru.L || 1, mm = ((g.s0 * 2 * Lr + g.vel * t) % (2 * Lr) + 2 * Lr) % (2 * Lr), qq = mm > Lr ? 2 * Lr - mm : mm, sg = mm > Lr ? -1 : 1;
                [u, v, du, dv] = enPol(g.ru, qq); du *= sg; dv *= sg; vel = g.vel * s.K; g.poseAhora = "caminar"; g.ida = sg > 0;
              } else { u = g.u; v = g.v; du = g.du; dv = g.dv; }
            }
            if (x === undefined) { [x, y] = s.W2(u, v); [dx, dy] = s.DIR(du, dv); }
            const l = Math.hypot(dx, dy) || 1;
            fl.poner(i, x, y, dx / l, dy / l, k, 0, vel, lev ? { lev } : null);
            if (g.mb) {
              const vis = k > 0.02 && (!g.manojo || g.ida);
              g.mb.visible = vis;
              if (vis) {
                const kk = s.M * s.TG, bob = vel > 0 ? 0.03 * Math.abs(Math.sin(t * 6)) : 0, bx = x - dx / l * 0.27 * kk, by = y - dy / l * 0.27 * kk;
                g.mb.position.set(bx, ctx.altura(bx, by) + (g.manojo ? 1.5 : 1.22 + bob) * kk, -by); g.mb.rotation.set(0, Math.atan2(dy, dx), 0); g.mb.scale.setScalar(kk * Math.max(k, 1e-3));
              }
            }
          });
          fl.listo();
        };
        ponerL(s.gp, s.flP); ponerL(s.gm, s.flM);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
