// Pieza «domobloques» (ficha: domobloques.json; reglas: scripts/maqueta_tipos/domobloques.py): un DOMO DE LAVA genérico de
// cerca (dacita en bloques; sin lugar real ni la forma de un domo concreto: el esquema lleva «Esquema»), sobre la falda de su
// volcán. Centrada en `lugar` (el respiradero) y orientada por `rumbo` (u: hacia donde mira el FRENTE del domo; v: a su
// izquierda). METROS × `tamano`.
// - EL LUGAR (la misma cuenta que domobloques.py → `alto`): una falda ancha y cóncava con barrancos (uno por cada rumbo de
//   `flancos`), escoria y ceniza arriba, zacate ralo y bosque genérico abajo (`bosque`); encima el domo: un montículo
//   achatado de bordes empinados, cubierto de bloques angulares de dacita gris parda, con espinas y lajas en la cumbre, un
//   anillo de grietas alrededor del respiradero, un cráter chico con la lava rebosando y un talud de bloques al pie del
//   frente. Con `sendero`: un camino de tierra sin marcar (sin letreros, escalones ni construcciones) hasta un mirador.
// - CON VIDA (seek puro, todo de t; el azar fijo es ctx.hash): bocanadas de gas y ceniza oscura que salen del anillo de
//   grietas (`bocanadas` por minuto: ilustrativo, no un ritmo real) y se inclinan con el viento; rocas que se desprenden del
//   frente y ruedan al pie (`caidas` por minuto: ilustrativo).
// - LAS FASES («la fase manda»: lo escrito en el cuadro; sin evento, su parámetro):
//   · extruir: por el respiradero la lava asoma en bloques encendidos, A PASOS, que empujan a los de arriba; pasada la
//     columna, los de arriba se vuelcan sobre la cumbre (pasta de dientes).
//   · apilar: los bloques se apilan inestables en lo alto, hacia el frente.
//   · derrumbar: el frente cede: la pila y los bloques del frente bajan en avalancha con su lengua y una nube baja de ceniza.
//   · solidificar: todo se enfría (el brillo se apaga; queda la roca gris).
//   · flujo: lenguas largas de bloques y ceniza bajan en pulsos por los barrancos de `flancos`, hasta `flujo_km`, con su
//     nube de ceniza fina; en 1 quedan quietas (depósito gris).
// - EL CORTE (`corte`): bloque-diagrama cortado por el respiradero (se ve la mitad de atrás): capas genéricas de la falda, el
//   cuerpo del domo, la lava solidificada pegada a los costados (más oscura, con vesículas arriba), un SOLO conducto
//   esquemático y en él un TAPÓN endurecido de dacita que sube a pasos con `extruir` y empuja los bloques de arriba; grietas
//   del anillo hasta la superficie. En el corte nada brilla (la roca es gris parda): el brillo solo en la superficie y de noche.
// - DE NOCHE (ES.noche): brillan los bloques frescos, el cráter, la cabeza de las lenguas y su halo; de día apenas se nota.
// PUBLICA en MAQ.DOMOBLOQUES: {alto, domo, caminoFlujo, rumboSendero, sendero, constantes, piezas[id] = {W2(u, v) → [x, y],
// respiradero() → [x, y, z] (three), estado() → {extruir, apilar, derrumbar, solidificar, flujo, tapon_m}}}.
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números; nadie en la escena.
(function (MAQ) {
  const HW = 152, LT = 280, TAP0 = 190, SUBE = 160, HF = 520, RF = 2400, HD = 170, DU = 60, RDF = 330, RDB = 230, RU = -20, RCR = 48, LC = 760, WC = 620, DC = 460;
  const DECO = [0.9, 1.7, 2.6, 3.5, 4.6], TAU = 2 * Math.PI;
  // la cabeza redonda del tapón (m bajo su centro): cabe bajo la superficie del domo aun arriba del todo
  const capT = (u) => -110 * Math.min(1, Math.pow((u - RU) / (HW - 6), 2));
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const envolver = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const eje = (a, k, x) => a + 0.05 * Math.sin(x * 8 + k * 1.3);
  // el domo: [alto sobre la falda, xd (distancia normalizada), fr (0 atrás – 1 frente)]
  const domo = (u, v, ph) => {
    const du = u - DU, dv = v, th = Math.atan2(dv, du), fr = 0.5 + 0.5 * Math.cos(th);
    const rd = (RDB + (RDF - RDB) * fr) * (1 + 0.06 * Math.sin(3 * th + ph) + 0.03 * Math.sin(7 * th + 2 * ph));
    const xd = Math.hypot(du, dv) / rd;
    if (xd >= 1) return [0, xd, fr];
    const pe = 2.4 + 2.2 * fr * fr;
    let h = HD * Math.pow(1 - Math.pow(xd, pe), 0.55);
    h *= 1 + 0.05 * Math.sin(5 * th + ph) * xd;
    h += 5 * Math.sin(u / 23 + ph) * Math.sin(v / 19 + 0.7 * ph) * (1 - xd);
    return [h, xd, fr];
  };
  // → [h (m sobre el suelo del mundo), g (0–1: fondo de barranco), x (r / RF), xd, hFalda (sin domo ni cráter), fr]
  // con `sendero_fin_m` el final del sendero puede quedar sobre el flanco empinado: un talud de bloques (≈ 37°) lo une con la falda
  const liso0 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rampa = (aS, xf, ph) => { const c = Math.cos(aS), s = Math.sin(aS), d0 = xf * RF, he = domo(d0 * c, d0 * s, ph)[0]; return he > 0 ? [c, s, d0, he] : null; };
  const alto = (u, v, ph, FL, R) => {
    const r = Math.hypot(u, v), x = Math.hypot(r, 80) / RF;
    if (x >= 1) return [0, 0, x, 9, 0, 0];
    const th = Math.atan2(v, u);
    let h = HF * Math.pow(1 - x, 1.5), g = 0;
    h += 6 * Math.sin(th * 11 + ph + 2 * Math.sin(x * 9)) * 4 * x * (1 - x);
    const f = Math.min(1, Math.max(0, (x - 0.13) / 0.85));
    for (let k = 0; k < FL.length; k++) {
      const d = 14 * Math.pow(Math.sin(Math.PI * f), 0.7); if (d <= 0) continue;
      const m = envolver(th - eje(FL[k], k, x)) * r / (22 + 40 * x);
      if (Math.abs(m) < 3.5) { const e = Math.exp(-m * m); h -= d * e; g = Math.max(g, e * Math.min(1, d / 8)); }
    }
    for (let k = 0; k < DECO.length; k++) {
      const d = 9 * Math.pow(Math.sin(Math.PI * f), 0.8); if (d <= 0) continue;
      const m = envolver(th - eje(DECO[k] + ph, k + 7, x)) * r / (16 + 30 * x);
      if (Math.abs(m) < 3.5) { const e = Math.exp(-m * m); h -= d * e; g = Math.max(g, 0.7 * e * Math.min(1, d / 8)); }
    }
    const hf = h, [hd0, xd, fr] = domo(u, v, ph);
    let hd = hd0;
    if (R) { const pr = u * R[0] + v * R[1], pe = Math.abs(-u * R[1] + v * R[0]);
      if (pr > R[2] - 5 && pe < 110) hd = Math.max(hd, (R[3] - (pr - R[2]) * 0.75 - 0.45 * Math.max(0, pe - 14)) * (1 - liso0(40, 110, pe))); }
    h += hd;
    const dc = Math.hypot(u - RU, v) / RCR;
    if (dc < 1.6) { h += 5 * Math.exp(-Math.pow((dc - 1) / 0.25, 2)); if (dc < 1) h -= 16 * (1 - dc * dc); }
    return [h, g, x, xd, hf, fr];
  };
  const caminoFlujo = (a, k, largo) => {
    const r0 = 300, n = Math.max(2, Math.floor(largo / 20)), pts = [];
    for (let i = 0; i <= n; i++) { const r = r0 + largo * i / n, x = Math.min(1, Math.hypot(r, 80) / RF), th = eje(a, k, x); pts.push([r * Math.cos(th), r * Math.sin(th)]); }
    return pts;
  };
  const rumboSendero = (FL) => {
    const malos = [0].concat(FL); let mejor = -1, ang = Math.PI;
    for (let i = 0; i < 36; i++) { const a = -Math.PI + TAU * i / 36, d = Math.min(...malos.map((b) => Math.abs(envolver(a - b)))); if (d > mejor + 1e-9) { mejor = d; ang = a; } }
    return ang;
  };
  // el final del sendero (r / RF): el de siempre (0.16, el mirador a ≈ 384 m) o, con `sendero_fin_m`, a esa distancia del respiradero
  const X_FIN = 0.16;
  const xFin = (aS, finM) => {
    if (!finM) return X_FIN;
    const d = Math.max(60, +finM), c = Math.cos(aS), sn = Math.sin(aS), r = RU * c + Math.sqrt(Math.max(0, d * d - Math.pow(RU * sn, 2)));
    return Math.max(0.03, Math.min(0.6, r / RF));
  };
  const sendero = (aS, xf) => {
    const pts = [], xe = xf == null ? X_FIN : xf;
    for (let i = 0; i <= 40; i++) { const x = 0.92 - (0.92 - xe) * i / 40, th = aS + 0.11 * Math.sin(x * 34) * Math.min(1, (x - xe) / 0.1), r = x * RF; pts.push([r * Math.cos(th), r * Math.sin(th)]); }
    return pts;
  };
  MAQ.DOMOBLOQUES = { alto, domo, caminoFlujo, rumboSendero, sendero, xFin, rampa, fase, HF, RF, HD, DU, RDF, RDB, RU, RCR, LC, WC, DC, piezas: {} };

  MAQ.PIEZAS.domobloques = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      MAQ.DOMOBLOQUES.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const liso = (a, b, x) => { const v = clamp((x - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo): dacita gris parda, escoria, zacate, bosque; fuego y ceniza
      const cDacita = tonos.muro.clone().lerp(tonos.asfalto, 0.62).lerp(C("tierra_media", "secundario"), 0.25).multiplyScalar(oscuro ? 1.05 : dia ? 0.6 : 0.72);
      const cDacita2 = cDacita.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.85);
      const cDacitaC = cDacita.clone().lerp(tonos.muro, 0.35).multiplyScalar(1.12);
      const cGrieta = tonos.asfalto.clone().multiplyScalar(0.28);
      const cEscoria = tonos.asfalto.clone().lerp(tonos.linea, 0.3).lerp(C("tierra_media", "secundario"), 0.35).multiplyScalar(oscuro ? 1.05 : dia ? 0.55 : 0.66);
      const cArena = cEscoria.clone().lerp(tonos.arena || tonos.pavimento, 0.35).lerp(tonos.muro, 0.12);
      const cTalud = cDacita.clone().lerp(cEscoria, 0.45).multiplyScalar(0.92);
      const cZacate = tonos.campo.clone().lerp(C("tierra_alta", "secundario"), 0.42).lerp(cArena, 0.2);
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone();
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.45).multiplyScalar(oscuro ? 0.95 : 0.74);
      const cConif = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.58 : oscuro ? 1.0 : 0.72);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.4 : dia ? 0.82 : 0.92);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo || tonos.muro, 0.4);
      const cCamino = C("tierra_media", "secundario").lerp(tonos.arena || tonos.pavimento, 0.45).multiplyScalar(oscuro ? 1.1 : 1.0);
      const cFuego = lin(COL.luces || COL.acento).lerp(tonos.mal, 0.7);
      const cDeposito = cDacita.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.92);
      const cCeniza = tonos.asfalto.clone().lerp(C("tierra_media", "secundario"), 0.22).lerp(tonos.muro, 0.12).multiplyScalar(oscuro ? 1.1 : noche ? 0.6 : 0.62);
      const cCenizaF = cCeniza.clone().lerp(tonos.muro, 0.35).multiplyScalar(1.15);
      // el corte
      const cCapa1 = C("tierra_media", "secundario").lerp(tonos.muro, 0.25).lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.0 : 0.82);
      const cCapa2 = cCapa1.clone().lerp(C("tierra_alta", "secundario"), 0.3).multiplyScalar(0.9);
      const cCuerpo = cDacita.clone().multiplyScalar(1.05);
      const cCostado = cDacita.clone().lerp(C("tierra_media", "secundario"), 0.35).multiplyScalar(0.62);
      const cVesicula = cCostado.clone().multiplyScalar(0.4);
      const cDucto = cDacita2.clone().multiplyScalar(0.8), cPared = tonos.asfalto.clone().multiplyScalar(0.3);
      const cTapon = cDacitaC.clone().lerp(tonos.muro, 0.5).lerp(cCeniza.clone().lerp(tonos.muro, 0.3).multiplyScalar(1.25), 0.35).multiplyScalar(oscuro ? 1.25 : 1.3);
      // la lava solidificada de los costados: parda, en bandas de flujo (no el gris del cuerpo)
      const cLengua1 = C("tierra_media", "secundario").lerp(cDacita, 0.3).lerp(cCeniza, 0.15).multiplyScalar(oscuro ? 1.45 : 1.3);
      const cLengua2 = cLengua1.clone().multiplyScalar(0.6);
      const cLenguaB = cLengua1.clone().lerp(tonos.muro, 0.4).multiplyScalar(1.25);
      // el resalte del conducto (esquema, en el acento: no es brillo ni incandescencia)
      const cAcento = lin(COL.acento || COL.luces || COL.secundario);
      // los estratos de la rebanada: lavas (oscuras), tobas y ceniza (claras), capas pardas; su contacto; el cuerpo en bandas
      const cToba = cCeniza.clone().lerp(tonos.muro, 0.75).lerp(C("tierra_alta", "secundario"), 0.15).multiplyScalar(oscuro ? 1.3 : 1.7);
      const cLavaS = cCapa1.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(0.62);
      const cContacto = cCapa1.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.45);
      const cCuerpo2 = cCuerpo.clone().lerp(tonos.muro, 0.18).multiplyScalar(1.08);
      const cMuesca = cTapon.clone().multiplyScalar(0.8);
      // el piso alrededor del bloque-diagrama: ceniza y bosque
      const cCenizaS = cCeniza.clone().lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.0 : 1.25);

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
        for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) { const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1; acc.idx.push(a, c, b, b, c, d); }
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
          cara(acc, [[A[0] + Math.cos(a0) * r, A[1], A[2] + Math.sin(a0) * r], [A[0] + Math.cos(a1) * r, A[1], A[2] + Math.sin(a1) * r],
            [B[0] + Math.cos(a1) * r, B[1], B[2] + Math.sin(a1) * r], [B[0] + Math.cos(a0) * r, B[1], B[2] + Math.sin(a0) * r]], col, [Math.cos(am), 0, Math.sin(am)]);
        }
      };
      const cono = (acc, P, r, h, seg, col) => {
        const T = [P[0], P[1] + h, P[2]];
        for (let i = 0; i < seg; i++) {
          const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
          cara(acc, [[P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)], T, T], col, [Math.cos(am), r / h, Math.sin(am)]);
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col, tilt) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt || 0), st = Math.sin(tilt || 0), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) {
            const x = oct[i + j] * rx, y0 = oct[i + j + 1] * ry, z0 = oct[i + j + 2] * rz, y = y0 * ct - z0 * st, z = y0 * st + z0 * ct;
            v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]);
          }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      // un prisma de n lados de A (abajo) a B (arriba), de radio ra a rb: espinas de dacita
      const prisma = (acc, A, B, ra, rb, n, rot, col) => {
        for (let i = 0; i < n; i++) {
          const a0 = rot + TAU * i / n, a1 = rot + TAU * (i + 1) / n, am = (a0 + a1) / 2, k = 0.85 + 0.25 * ((i * 7) % 5) / 4;
          cara(acc, [[A[0] + ra * Math.cos(a0), A[1], A[2] + ra * Math.sin(a0)], [A[0] + ra * Math.cos(a1), A[1], A[2] + ra * Math.sin(a1)],
            [B[0] + rb * Math.cos(a1), B[1], B[2] + rb * Math.sin(a1)], [B[0] + rb * Math.cos(a0), B[1], B[2] + rb * Math.sin(a0)]], col.clone().multiplyScalar(k), [Math.cos(am), 0.2, Math.sin(am)]);
        }
        const top = []; for (let i = 0; i < n; i++) { const a = rot + TAU * i / n; top.push([B[0] + rb * Math.cos(a), B[1] + (i % 2) * rb * 0.4, B[2] + rb * Math.sin(a)]); }
        for (let i = 1; i + 1 < n; i++) cara(acc, [top[0], top[i], top[i + 1], top[i + 1]], col.clone().multiplyScalar(1.05), [0, 1, 0]);
      };
      // una losa (laja) orientada: centro P, medio largo a, medio ancho b, medio grueso c; giro `rot` y vuelco `tilt`
      const losa = (acc, P, a, b, c, rot, tilt, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
        const V = (x, y, z) => { const y1 = y * ct - x * st, x1 = x * ct + y * st; return [P[0] + x1 * cr - z * sr, P[1] + y1, P[2] + x1 * sr + z * cr]; };
        const q = [[-a, -c, -b], [a, -c, -b], [a, c, -b], [-a, c, -b], [-a, -c, b], [a, -c, b], [a, c, b], [-a, c, b]].map((w) => V(...w));
        const cen = V(0, 0, 0), F = [[3, 2, 6, 7], [0, 1, 5, 4], [0, 1, 2, 3], [4, 5, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]];
        F.forEach((f, i) => { const P4 = f.map((k) => q[k]), m = [0, 1, 2, 3].reduce((s, k) => [s[0] + P4[k][0] / 4, s[1] + P4[k][1] / 4, s[2] + P4[k][2] / 4], [0, 0, 0]);
          cara(acc, P4, col.clone().multiplyScalar(i === 0 ? 1.08 : 0.92), [m[0] - cen[0], m[1] - cen[1], m[2] - cen[2]]); });
      };
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano || 1, M = metros(1) * K, ph = fase(p.semilla || 1), corte = !!p.corte;
        const r = (p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const FL = (p.flancos && p.flancos.length ? p.flancos : [270, 225]).slice(0, 3).map((f) => (+f - (p.rumbo || 0)) * Math.PI / 180);
        const sem = (p.semilla || 1) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const y0 = ctx.suelo(p.x, p.y);
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const Ep = (u, v, h) => { const [x, y] = W2(u, v); return [x, y0 + h * M, -y]; };
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const aS = rumboSendero(FL), xS = xFin(aS, p.sendero_fin_m), RAMPA = p.sendero && p.sendero_fin_m && !corte ? rampa(aS, xS, ph) : null;
        const A = (u, v) => alto(u, v, ph, FL, RAMPA);
        const dentro = (u, v, m) => !corte || (v >= (m || 0) && v <= WC - (m || 0) && Math.abs(u) <= LC - (m || 0));
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const fBos = clamp(p.bosque == null ? 0.7 : +p.bosque, 0, 1);
        const LF = clamp((+p.flujo_km || 2) * 1000, 500, 4000);
        const SEN = sendero(aS, xS);
        const SEND = []; for (let i = 0; i + 1 < SEN.length; i++) for (let j = 0; j < 10; j++) SEND.push([SEN[i][0] + (SEN[i + 1][0] - SEN[i][0]) * j / 10, SEN[i][1] + (SEN[i + 1][1] - SEN[i][1]) * j / 10]);
        SEND.push(SEN[SEN.length - 1]);
        const FLU = FL.map((a, k) => caminoFlujo(a, k, LF));
        const cerca = (u, v, pts, d) => { for (const q of pts) if (Math.abs(q[0] - u) < d && Math.abs(q[1] - v) < d && Math.hypot(q[0] - u, q[1] - v) < d) return true; return false; };
        const enAvalancha = (u, v) => u > DU + RDF * 0.6 && u < DU + RDF + 760 && Math.abs(v) < 110 + 0.25 * (u - DU - RDF);
        const enFlujo = (u, v) => FLU.some((c) => cerca(u, v, c, 60));
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(Object.assign({}, op || {})); mats.push(mat); return { m: malla.poner(acc, mat, orden), mat }; };

        // ================= el suelo: la falda y el domo (malla radial; con `corte`, la tapa del bloque)
        const colSuelo = (u, v) => {
          const [, g, x, xd, , fr] = A(u, v), n1 = ruido(u, v, 90, 11), n2 = ruido(u, v, 14, 12), dc = Math.hypot(u - RU, v) / RCR;
          let c;
          if (dc < 0.95) c = cGrieta.clone().lerp(cDacita2, 0.35 + 0.3 * n2);
          else if (xd < 1) c = cDacita.clone().lerp(cDacita2, 0.55 * n2 + 0.2 * n1).lerp(cDacitaC, 0.25 * liso(0.4, 0.9, xd) * n1);
          else if (xd < 1.7) c = cTalud.clone().lerp(cEscoria, liso(1.0, 1.7, xd) * (0.6 - 0.4 * fr)).multiplyScalar(0.9 + 0.12 * n2);
          else if (x < 0.22) c = cEscoria.clone().lerp(cArena, 0.4 * n1);
          else if (x < 0.42) c = cEscoria.clone().lerp(cZacate, liso(0.2, 0.42, x) * (0.5 + 0.5 * n1));
          else c = cZacate.clone().lerp(cPasto2, 0.3 * n1).lerp(cBosque, fBos * liso(0.4, 0.55, x) * (0.55 + 0.45 * n1)).lerp(cPasto, 0.3 * liso(0.88, 1, x));
          if (g > 0 && xd > 1.1) c.lerp(x < 0.45 ? cArena.clone().multiplyScalar(1.06) : cArena.clone().lerp(cBosque, 0.25), 0.5 * g);
          return c.multiplyScalar(0.9 + 0.14 * n2);
        };
        const tierra = malla.nueva();
        if (!corte) {
          const NR = 76, NS = 190, P = [], Cc = [];
          for (let i = 0; i <= NR; i++) {
            const x = 0.002 + 0.998 * Math.pow(i / NR, 1.65), fila = [], filc = [];
            for (let j = 0; j <= NS; j++) { const th = -Math.PI + TAU * (j % NS) / NS, u = x * RF * Math.cos(th), v = x * RF * Math.sin(th);
              fila.push(E(u, v, A(u, v)[0] - 0.6)); filc.push(colSuelo(u, v)); }
            P.push(fila); Cc.push(filc);
          }
          lamina(tierra, P, Cc);
        } else {
          const nu = Math.ceil(2 * LC / 10), nv = Math.ceil(WC / 10), P = [], Cc = [];
          for (let j = 0; j <= nv; j++) { const v = WC * j / nv, fila = [], filc = [];
            for (let i = 0; i <= nu; i++) { const u = -LC + 2 * LC * i / nu; fila.push(E(u, v, A(u, v)[0] - 0.6)); filc.push(colSuelo(u, v)); }
            P.push(fila); Cc.push(filc); }
          lamina(tierra, P, Cc);
        }

        // ================= el corte: la cara (v = 0), los cantos, el fondo, el conducto y las grietas
        const caraC = malla.nueva(); let tapon = null, luzC = null, lng = null, zV = A(RU, 0)[0];
        if (corte) {
          const nF = wd(0, -1, 0), lF = sombra(...nF), Z0 = -1, Z0C = 0, zt = zV - TAP0;
          // LA REBANADA: la cara (v = 0) en estratos de roca paralelos a la ladera (lavas, tobas y ceniza en tonos del estilo,
          // con su contacto oscuro), el cuerpo del domo en bandas de flujo y su costra; los cantos y el fondo con los mismos estratos.
          const quad = (acc, P4, c, l) => { const q = acc.pos.length / 3; for (const P of P4) { acc.pos.push(...P); acc.col.push(c.r * l, c.g * l, c.b * l); } acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
          const NS = 9, capas = [], tipoC = [3, 1, 2, 0, 3, 2, 1, 0, 2], tonoC = [cCapa1.clone().multiplyScalar(1.2), cCapa2.clone().lerp(C("tierra_alta", "secundario"), 0.3).multiplyScalar(1.3), cToba, cLavaS];
          { const g = []; let tot = 0; for (let k = 0; k < NS; k++) { const w = 0.55 + 0.9 * hz(k, 170); g.push(w); tot += w; }
            let q = 0; for (let k = 0; k <= NS; k++) { capas.push(q / tot); if (k < NS) q += g[k]; } }
          const borde = (w, k, f) => { if (k <= 0) return Z0; if (k >= NS) return f;
            const gap = Math.min(capas[k] - capas[k - 1], capas[k + 1] - capas[k]);
            return Z0 + (f - Z0) * (capas[k] + 0.3 * gap * Math.sin(w / 64 + k * 1.7 + ph) + 0.12 * gap * Math.sin(w / 17 + k * 3.1)); };
          const pilaCapas = (Va, Vb, wa, wb, fa, fb, l) => {
            for (let k = 0; k < NS; k++) {
              const ia = k ? 1.1 : 0, ib = k + 1 < NS ? 1.1 : 0, c = tonoC[tipoC[k]].clone().multiplyScalar(0.9 + 0.16 * ruido((wa + wb) / 2, k * 37, 55, 171));
              quad(caraC, [Va(borde(wa, k, fa) + ia), Vb(borde(wb, k, fb) + ia), Vb(borde(wb, k + 1, fb) - ib), Va(borde(wa, k + 1, fa) - ib)], c, l);
              if (k) quad(caraC, [Va(borde(wa, k, fa) - 1.1), Vb(borde(wb, k, fb) - 1.1), Vb(borde(wb, k, fb) + 1.1), Va(borde(wa, k, fa) + 1.1)], cContacto, l);
            }
          };
          const nc = Math.ceil(2 * LC / 8), NRd = 6, fCol = [];
          for (let i = 0; i < nc; i++) {
            const u0 = -LC + 2 * LC * i / nc, u1 = -LC + 2 * LC * (i + 1) / nc, a0 = A(u0, 0), a1 = A(u1, 0), um = (u0 + u1) / 2;
            const f0 = Math.min(a0[4], a0[0]), f1 = Math.min(a1[4], a1[0]);
            fCol.push([u0, u1, f0, f1]);
            pilaCapas((z) => E(u0, 0, z), (z) => E(u1, 0, z), u0, u1, f0, f1, lF);
            if (a0[0] - f0 < 0.5 && a1[0] - f1 < 0.5) continue;
            // el cuerpo del domo: bandas de flujo paralelas a su techo, la costra de bloques arriba y el contacto con la falda vieja
            const [, xdm] = domo(um, 0, ph), za = (k, a, f) => f + (a - f) * (k / NRd + (k > 0 && k < NRd ? 0.05 * Math.sin(um / 21 + k * 2.2 + ph) : 0));
            for (let k = 0; k < NRd; k++) {
              const n = ruido(um, k * 41, 26, 8);
              let c = (k % 2 ? cCuerpo2 : cCuerpo).clone().lerp(cDacita2, 0.3 * n).multiplyScalar(0.94 + 0.1 * ruido(um, k * 13, 7, 9));
              if (k === NRd - 1 && xdm > 0.3) c = cDacita2.clone().multiplyScalar(0.82 + 0.2 * n);
              quad(caraC, [E(u0, 0, za(k, a0[0], f0)), E(u1, 0, za(k, a1[0], f1)), E(u1, 0, za(k + 1, a1[0], f1)), E(u0, 0, za(k + 1, a0[0], f0))], c, lF);
            }
            quad(caraC, [E(u0, -0.1, f0 - 1.6), E(u1, -0.1, f1 - 1.6), E(u1, -0.1, f1 + 1.6), E(u0, -0.1, f0 + 1.6)], cContacto, lF);
          }
          // el grano de la roca: clastos en las tobas, vesículas en las lavas (rombos chicos un poco delante de la cara)
          for (let k = 0, n = 0; k < 2400 && n < 700; k++) {
            const c = fCol[Math.floor(hz(k, 173) * fCol.length)], f = hz(k, 174), u = c[0] + (c[1] - c[0]) * f, fu = c[2] + (c[3] - c[2]) * f;
            if (Math.abs(u - RU) < HW + 4 || fu < 30) continue;
            const kk = Math.floor(hz(k, 175) * NS), t = tipoC[kk], z0 = borde(u, kk, fu) + 2, z1 = borde(u, kk + 1, fu) - 2; if (z1 - z0 < 6) continue;
            const z = z0 + (z1 - z0) * hz(k, 176), r = t === 3 ? 0.8 + 1.0 * hz(k, 177) : 1.4 + 2.6 * hz(k, 177);
            const cc = t === 3 ? tonoC[3].clone().multiplyScalar(0.55) : (hz(k, 178) < 0.5 ? cLavaS.clone().multiplyScalar(0.8) : cToba.clone().multiplyScalar(1.12));
            quad(caraC, [E(u - r, -0.3, z), E(u, -0.3, z - r * 0.75), E(u + r, -0.3, z), E(u, -0.3, z + r * 0.75)], cc, lF); n++;
          }
          // los cantos (u = ±LC) y el fondo (v = WC), con los mismos estratos
          for (const s of [-1, 1]) { const u = s * LC, nv = Math.ceil(WC / 14), l = sombra(...wd(s, 0, 0));
            for (let j = 0; j < nv; j++) { const v0 = WC * j / nv, v1 = WC * (j + 1) / nv;
              pilaCapas((z) => E(u, v0, z), (z) => E(u, v1, z), 3000 * s + v0, 3000 * s + v1, A(u, v0)[0], A(u, v1)[0], l); } }
          { const nu2 = Math.ceil(2 * LC / 16), l = sombra(...wd(0, 1, 0));
            for (let i = 0; i < nu2; i++) { const u0 = -LC + 2 * LC * i / nu2, u1 = -LC + 2 * LC * (i + 1) / nu2;
              pilaCapas((z) => E(u0, WC, z), (z) => E(u1, WC, z), u0, u1, A(u0, WC)[0], A(u1, WC)[0], l); } }
          // el conducto (uno solo, esquemático, ancho): de la base del corte al respiradero, sin pasar de la superficie;
          // relleno oscuro con grano, paredes irregulares y una muesca por cada paso del tapón. Su resalte (acento) lo pone `en`.
          const supC = (u) => Math.min(zV, A(u, 0)[0]) - 1, paredU = (s, z) => RU + s * HW + 2.5 * Math.sin(z / 23 + s) + 1.5 * Math.sin(z / 9 + 2 * s);
          for (let u = RU - HW; u < RU + HW - 0.1; u += 8) {
            const ub = Math.min(RU + HW, u + 8), ta = supC(u), tb = supC(ub), NZ = 12;
            for (let k = 0; k < NZ; k++) { const z0a = Z0C + (ta - Z0C) * k / NZ, z1a = Z0C + (ta - Z0C) * (k + 1) / NZ, z0b = Z0C + (tb - Z0C) * k / NZ, z1b = Z0C + (tb - Z0C) * (k + 1) / NZ;
              quad(caraC, [E(u, -0.4, z0a), E(ub, -0.4, z0b), E(ub, -0.4, z1b), E(u, -0.4, z1a)], cDucto.clone().lerp(cLavaS, 0.3).multiplyScalar(0.7 + 0.5 * ruido(u, (z0a + z1a) / 2, 30, 172) * (0.6 + 0.4 * ruido(u, z0a, 9, 177))), lF); }
          }
          for (const s of [-1, 1]) { const zTopP = supC(RU + s * HW) + 2, NZ = 30;
            for (let k = 0; k < NZ; k++) { const za = Z0C + (zTopP - Z0C) * k / NZ, zb = Z0C + (zTopP - Z0C) * (k + 1) / NZ, ua = paredU(s, za), ub = paredU(s, zb);
              quad(caraC, [E(ua - 3, -0.6, za), E(ua + 3, -0.6, za), E(ub + 3, -0.6, zb), E(ub - 3, -0.6, zb)], cPared, lF); }
            for (let i = 0; i <= 6; i++) { const z = zt + capT(RU + s * (HW - 10)) + SUBE * i / 6; if (z > zTopP - 4) continue;
              const ua = paredU(s, z), ub = ua - s * 16;
              quad(caraC, [E(Math.min(ua, ub), -0.65, z - 1.3), E(Math.max(ua, ub), -0.65, z - 1.3), E(Math.max(ua, ub), -0.65, z + 1.3), E(Math.min(ua, ub), -0.65, z + 1.3)], cMuesca, lF); }
          }
          // el anillo de grietas en el corte: dos fisuras que suben del borde del conducto a la superficie (sin salirse de ella)
          for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
            const fa = k / 6, fb = (k + 1) / 6, ua = RU + s * (HW + 4 + 30 * fa) + 3 * Math.sin(k * 2.1), ub = RU + s * (HW + 4 + 30 * fb) + 3 * Math.sin(k * 2.1 + 2.1);
            const zs = A(RU + s * (HW + 34), 0)[0] - 1, zi = Math.min(zV - 60, A(RU + s * (HW + 4), 0)[0] - 50), za = zi + (zs - zi) * fa, zb = zi + (zs - zi) * fb;
            quad(caraC, [E(ua - 1.6, -0.7, za), E(ua + 1.6, -0.7, za), E(ub + 1.6, -0.7, zb), E(ub - 1.6, -0.7, zb)], cGrieta, lF);
          }
          // el tapón: dacita endurecida, grande (≥ 1/5 del corte), de cabeza redonda, en columnas con juntas que no se alinean
          // (diaclasas) y su borde; sube a pasos con mesh.position
          const tp = malla.nueva(), x0 = RU - HW + 6, x1 = RU + HW - 6, cu = (x0 + x1) / 2, half = (x1 - x0) / 2, zb = zt - LT;
          const topT = (u) => zt + capT(u), botT = (u) => zb + 12 * Math.pow((u - cu) / half, 2);
          const NJ = 6, jb = (j, z) => j <= 0 ? x0 : j >= NJ ? x1 : x0 + (x1 - x0) * j / NJ + 6 * Math.sin(z / 29 + j * 2.3) + 3 * Math.sin(z / 11 + j);
          const cruces = []; for (let j = 0; j < NJ; j++) { const n = 2 + Math.floor(2 * hz(j, 180)), L = []; for (let i = 0; i < n; i++) L.push({ f: (i + 0.3 + 0.5 * hz(j * 5 + i, 181)) / (n + 0.2), tilt: (hz(j * 5 + i, 182) - 0.5) * 0.24 }); cruces.push(L); }
          const celda = (u, z) => { let j = 0; while (j < NJ - 1 && u > jb(j + 1, z)) j++; const f = (z - botT(u)) / Math.max(1, topT(u) - botT(u)); let c = 0; for (const q of cruces[j]) if (f > q.f + q.tilt * ((u - jb(j, z)) / ((x1 - x0) / NJ) - 0.5)) c++; return [j, c]; };
          for (let u = x0; u < x1 - 0.1; u += 6) {
            const ub = Math.min(x1, u + 6), NZ = 22;
            for (let k = 0; k < NZ; k++) {
              const za0 = botT(u) + (topT(u) - botT(u)) * k / NZ, za1 = botT(u) + (topT(u) - botT(u)) * (k + 1) / NZ, zb0 = botT(ub) + (topT(ub) - botT(ub)) * k / NZ, zb1 = botT(ub) + (topT(ub) - botT(ub)) * (k + 1) / NZ;
              const [j, c] = celda((u + ub) / 2, (za0 + za1 + zb0 + zb1) / 4);
              quad(tp, [E(u, -1.2, za0), E(ub, -1.2, zb0), E(ub, -1.2, zb1), E(u, -1.2, za1)], cTapon.clone().multiplyScalar(0.84 + 0.24 * hz(j * 11 + c, 175) + 0.05 * ruido(u, za0, 9, 176)), lF);
            }
          }
          const junta = cTapon.clone().multiplyScalar(0.42), borde2 = cTapon.clone().multiplyScalar(0.5);
          for (let j = 1; j < NJ; j++) for (let k = 0; k < 24; k++) {   // las juntas de las columnas
            const uj = jb(j, zb), za = botT(uj) + (topT(uj) - botT(uj)) * k / 24, zc = botT(uj) + (topT(uj) - botT(uj)) * (k + 1) / 24, ua = jb(j, za), uc = jb(j, zc);
            quad(tp, [E(ua - 1.3, -1.4, za), E(ua + 1.3, -1.4, za), E(uc + 1.3, -1.4, zc), E(uc - 1.3, -1.4, zc)], junta, lF);
          }
          for (let j = 0; j < NJ; j++) for (const q of cruces[j]) {   // las juntas cruzadas, cada columna a su altura
            const zm = zb + LT * q.f, ua = jb(j, zm) + 1, uc = jb(j + 1, zm) - 1, W = (x1 - x0) / NJ;
            const zA = botT(ua) + (topT(ua) - botT(ua)) * (q.f + q.tilt * ((ua - jb(j, zm)) / W - 0.5)), zC = botT(uc) + (topT(uc) - botT(uc)) * (q.f + q.tilt * ((uc - jb(j, zm)) / W - 0.5));
            quad(tp, [E(ua, -1.4, zA - 1.1), E(uc, -1.4, zC - 1.1), E(uc, -1.4, zC + 1.1), E(ua, -1.4, zA + 1.1)], junta, lF);
          }
          for (let k = 0; k < 30; k++) {   // el borde: la cabeza redonda, el pie y los lados
            const ua = x0 + (x1 - x0) * k / 30, uc = x0 + (x1 - x0) * (k + 1) / 30;
            quad(tp, [E(ua, -1.45, topT(ua) - 4), E(uc, -1.45, topT(uc) - 4), E(uc, -1.45, topT(uc)), E(ua, -1.45, topT(ua))], borde2, lF);
            quad(tp, [E(ua, -1.45, botT(ua)), E(uc, -1.45, botT(uc)), E(uc, -1.45, botT(uc) + 4), E(ua, -1.45, botT(ua) + 4)], borde2, lF);
          }
          for (const [a, b] of [[x0, x0 + 4], [x1 - 4, x1]]) quad(tp, [E(a, -1.45, botT(a)), E(b, -1.45, botT(b)), E(b, -1.45, topT(b)), E(a, -1.45, topT(a))], borde2, lF);
          for (let k = 0; k < 40; k++) {   // poros: el tapón es denso, pocos
            const u = x0 + 10 + (x1 - x0 - 20) * hz(k, 97), z = botT(u) + 8 + (topT(u) - botT(u) - 16) * hz(k, 98), rr = 1 + 1.4 * hz(k, 99);
            quad(tp, [E(u - rr, -1.3, z), E(u, -1.3, z - rr), E(u + rr, -1.3, z), E(u, -1.3, z + rr)], cTapon.clone().multiplyScalar(0.62), lF);
          }
          tapon = poner(tp, { desfase: 3 }, 5);
          // el resalte del conducto: dos bandas en las paredes y el fondo; su alto lo pone `en`
          luzC = malla.nueva();
          for (let i = 0; i < 12; i++) { luzC.pos.push(0, 0, 0); luzC.col.push(cAcento.r, cAcento.g, cAcento.b); }
          for (let q = 0; q < 3; q++) luzC.idx.push(4 * q, 4 * q + 1, 4 * q + 2, 4 * q, 4 * q + 2, 4 * q + 3);
          luzC = poner(luzC, { desfase: 3 }, 5); if (luzC) { luzC.m.frustumCulled = false; luzC.zMax = [supC(RU - HW + 6), supC(RU + HW - 6)]; }
          // las lenguas de lava solidificada de los costados (del domo y de su pie): bandas de flujo onduladas, costra de
          // bloques arriba y abajo (autobrecha), vesículas arriba y el contacto claro; su grueso lo pone `en` con `solidificar`
          lng = { cols: [], ves: [], chi: [] };
          const acL = malla.nueva(), NLB = 5, du = 8;
          for (let u = -LC; u < LC; u += du) {
            const um = u + du / 2, [, xdm] = domo(um, 0, ph); if (xdm < 0.45 || xdm > 1.9) continue;
            if (Math.abs(um - RU) < HW + 30) continue;
            const w = liso(0.45, 0.6, xdm) * (1 - liso(1.45, 1.9, xdm)), lob = 0.45 + 0.55 * Math.pow(Math.abs(Math.sin((um - RU) / 34 + ph)), 0.6);
            lng.cols.push({ u0: u, u1: u + du, s0: A(u, 0)[0], s1: A(u + du, 0)[0], g: w * lob, q: acL.pos.length / 3 });
            for (let k = 0; k < NLB; k++) {
              const c = (k % 2 ? cLengua2 : cLengua1).clone().multiplyScalar((0.9 + 0.18 * hz(Math.round(u), 130 + k)) * lF);
              for (let j = 0; j < 4; j++) { acL.pos.push(0, 0, 0); acL.col.push(c.r, c.g, c.b); }
            }
            const cb = cLenguaB.clone().multiplyScalar(lF);   // el contacto de abajo, más claro: donde la lengua se pega al cuerpo
            for (let j = 0; j < 4; j++) { acL.pos.push(0, 0, 0); acL.col.push(cb.r, cb.g, cb.b); }
          }
          for (let k = 0, n = 0; k < 1200 && n < 220 && lng.cols.length; k++) {
            const c = lng.cols[Math.floor(hz(k, 131) * lng.cols.length)]; if (c.g < 0.3) continue;
            lng.ves.push({ c, f: hz(k, 132), d: 0.16 + 0.26 * Math.pow(hz(k, 133), 1.4), r: 0.9 + 1.5 * hz(k, 134), q: acL.pos.length / 3 }); n++;
            const cv = cVesicula.clone().multiplyScalar(lF); for (let j = 0; j < 4; j++) { acL.pos.push(0, 0, 0); acL.col.push(cv.r, cv.g, cv.b); }
          }
          for (let k = 0, n = 0; k < 1600 && n < 320 && lng.cols.length; k++) {   // la costra de bloques: arriba (oscura) y abajo (clara)
            const c = lng.cols[Math.floor(hz(k, 135) * lng.cols.length)]; if (c.g < 0.25) continue;
            const arriba = hz(k, 136) < 0.62;
            lng.chi.push({ c, f: hz(k, 137), d: arriba ? 0.02 + 0.1 * hz(k, 138) : 0.86 + 0.1 * hz(k, 138), r: 1.6 + 2.6 * hz(k, 139), q: acL.pos.length / 3 }); n++;
            const cv = (arriba ? cLengua2.clone().multiplyScalar(0.72) : cLenguaB.clone().multiplyScalar(0.92)).multiplyScalar((0.9 + 0.2 * hz(k, 140)) * lF);
            for (let j = 0; j < 4; j++) { acL.pos.push(0, 0, 0); acL.col.push(cv.r, cv.g, cv.b); }
          }
          for (let q = 0; q < acL.pos.length / 3; q += 4) acL.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          lng.NLB = NLB; lng.m = poner(acL, { desfase: 2 }, 4); if (lng.m) lng.m.m.frustumCulled = false;
          // el piso alrededor del bloque: ceniza cerca y bosque lejos (tapa la retícula del mundo)
          // la falda de adelante: queda la parte baja del volcán delante del corte (bosque y ceniza), abierta frente al conducto
          const hfC = (u) => A(clamp(u, -LC, LC), 0)[4];
          const hFr = (u, v) => { if (v > -2) return 0; const au = Math.abs(u);
            return 0.42 * hfC(u) * liso(-1100, -70, v) * liso(HW - 30, HW + 190, Math.abs(u - RU)) * (1 - liso(LC, LC + 600, au)) + 5 * (ruido(u, v, 70, 160) - 0.5) * liso(-1100, -300, v); };
          { const nu = 96, nv = 56, P = [], Cc = [];
            for (let j = 0; j <= nv; j++) { const v = -1150 + 1148 * j / nv, fila = [], filc = [];
              for (let i = 0; i <= nu; i++) { const u = -LC - 650 + (2 * LC + 1300) * i / nu, h = hFr(u, v), n1 = ruido(u, v, 160, 161), n2 = ruido(u, v, 35, 162);
                const ce = clamp(0.1 + 0.9 * liso(-450, -60, v) * (0.4 + 0.6 * n1) + 0.45 * (1 - liso(HW - 30, HW + 190, Math.abs(u - RU))), 0, 1);
                fila.push(E(u, v, Math.max(0.8, h + 1))); filc.push(cBosque.clone().lerp(cPasto2, 0.2 * n2).lerp(cCenizaS, 0.8 * ce).multiplyScalar(0.86 + 0.22 * n2)); }
              P.push(fila); Cc.push(filc); }
            const fd = malla.nueva(); lamina(fd, P, Cc); poner(fd, { desfase: 1, textura: 0.35 }, 2); }
          const RA = 3600, nA = 72, PA = [], CA = [];
          for (let j = 0; j <= nA; j++) { const v = -RA + 2 * RA * j / nA, fila = [], filc = [];
            for (let i = 0; i <= nA; i++) { const u = -RA + 2 * RA * i / nA, dB = Math.hypot(Math.max(0, Math.abs(u) - LC), Math.max(0, -v, v - WC));
              const n1 = ruido(u, v, 420, 140), n2 = ruido(u, v, 120, 141), ce = clamp(1 - liso(250, 1500, dB) + 0.5 * (n1 - 0.5), 0, 1);
              fila.push(E(u, v, 0.8)); filc.push(cBosque.clone().lerp(cPasto2, 0.25 * n2).lerp(cCenizaS, 0.85 * ce).multiplyScalar(0.88 + 0.2 * n2)); }
            PA.push(fila); CA.push(filc); }
          const piso = malla.nueva(); lamina(piso, PA, CA); poner(piso, { desfase: 1, textura: 0.35 }, 2);
          const arb = malla.nueva();
          for (let k = 0, n = 0, nf = 0; k < 16000 && n < 2600; k++) {
            const fr = k % 3 === 0; if (!fr && n - nf > 1500) continue; if (fr && nf > 1100) continue;
            const u = fr ? -LC - 650 + (2 * LC + 1300) * hz(k, 150) : -RA + 2 * RA * hz(k, 150), v = fr ? -1100 + 1060 * hz(k, 151) : -RA + 2 * RA * hz(k, 151), dB = Math.hypot(Math.max(0, Math.abs(u) - LC), Math.max(0, -v, v - WC));
            if ((dB < 160 && !(v < -40 && Math.abs(u - RU) > HW + 110)) || hz(k, 152) > (fr ? 0.3 + 0.6 * liso(80, 600, dB) : 0.15 + 0.85 * liso(160, 900, dB)) * (0.4 + 0.9 * ruido(u, v, 300, 153))) continue;
            const P = E(u, v, 0.4 + hFr(u, v)), al = (fr ? 26 : 16) + (fr ? 18 : 14) * hz(k, 154), ce = clamp(1 - liso(200, 1400, dB), 0, 1) * hz(k, 155);
            const cc = cConif.clone().lerp(cCenizaS, 0.3 * ce).multiplyScalar(0.8 + 0.25 * hz(k, 156));
            if (hz(k, 157) < 0.75) { cono(arb, [P[0], P[1] + al * 0.1 * M, P[2]], al * 0.28 * M, al * 0.8 * M, 6, cc); cono(arb, [P[0], P[1] + al * 0.42 * M, P[2]], al * 0.2 * M, al * 0.52 * M, 6, cc.clone().multiplyScalar(1.08)); }
            else { tubo(arb, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.55 * M, P[2]], 0.04 * al * M, 4, cTronco);
              gema(arb, [P[0], P[1] + al * 0.68 * M, P[2]], al * 0.34 * M, al * 0.27 * M, al * 0.32 * M, TAU * hz(k, 158), cCopa.clone().lerp(cCenizaS, 0.3 * ce), 0); }
            n++; if (fr) nf++;
          }
          poner(arb, {}, 3);
        }

        // ================= los bloques de dacita (estáticos): sobre el domo, el talud del frente, espinas, lajas, grietas
        const solido = malla.nueva();
        for (let k = 0, n = 0; k < 4200 && n < 1000; k++) {
          const ang = TAU * hz(k, 50), rr = RDF * 1.05 * Math.sqrt(hz(k, 51)), u = DU + rr * Math.cos(ang), v = rr * Math.sin(ang);
          const a = A(u, v), dc = Math.hypot(u - RU, v) / RCR;
          if (a[3] > 1.02 || dc < 1.15 || !dentro(u, v, 4) || (p.sendero && cerca(u, v, SEND, 24))) continue;
          const rad = 4 + 12 * Math.pow(hz(k, 52), 2.0), c = cDacita.clone().lerp(hz(k, 53) < 0.5 ? cDacita2 : cDacitaC, hz(k, 54)).multiplyScalar(0.8 + 0.35 * hz(k, 55));
          gema(solido, E(u, v, a[0] + rad * 0.15), rad * (1 + 0.5 * hz(k, 56)) * M, rad * (0.55 + 0.4 * hz(k, 57)) * M, rad * M, TAU * hz(k, 58), c, (hz(k, 59) - 0.5) * 0.7); n++;
        }
        for (let k = 0, n = 0; k < 4000 && n < 520; k++) {   // el talud: bloques que ya rodaron al pie (más al frente)
          const th = (hz(k, 60) - 0.5) * TAU * (hz(k, 61) < 0.7 ? 0.35 : 1), xd = 0.95 + 0.75 * Math.pow(hz(k, 62), 1.4);
          const rd = RDB + (RDF - RDB) * (0.5 + 0.5 * Math.cos(th)), u = DU + xd * rd * Math.cos(th), v = xd * rd * Math.sin(th);
          if (!dentro(u, v, 4) || (Math.cos(th) < 0.3 && xd > 1.25) || (p.sendero && cerca(u, v, SEND, 18))) continue;
          const a = A(u, v), rad = 3 + 9 * Math.pow(hz(k, 63), 2.2);
          gema(solido, E(u, v, a[0] + rad * 0.2), rad * 1.2 * M, rad * 0.65 * M, rad * M, TAU * hz(k, 64), cTalud.clone().lerp(cDacita, hz(k, 65)).multiplyScalar(0.8 + 0.35 * hz(k, 66)), (hz(k, 67) - 0.5) * 0.8); n++;
        }
        for (let k = 0, n = 0; k < 60 && n < 8; k++) {   // las espinas de la cumbre (genéricas, sin tamaño afirmado)
          const ang = TAU * hz(k, 70), rr = 70 + 120 * hz(k, 71), u = RU + rr * Math.cos(ang), v = rr * Math.sin(ang), a = A(u, v);
          if (a[3] > 0.7 || !dentro(u, v, 10) || (p.sendero && cerca(u, v, SEND, 16))) continue;
          const al = 26 + 26 * hz(k, 72), ra = 6 + 5 * hz(k, 73), ti = 0.12 + 0.3 * hz(k, 74), td = TAU * hz(k, 75), B0 = E(u, v, a[0] - 3);
          const B1 = [B0[0] + Math.cos(td) * Math.sin(ti) * al * M, B0[1] + Math.cos(ti) * al * M, B0[2] + Math.sin(td) * Math.sin(ti) * al * M];
          prisma(solido, B0, B1, ra * M, ra * 0.45 * M, 5, TAU * hz(k, 76), cDacitaC.clone().multiplyScalar(0.85 + 0.25 * hz(k, 77))); n++;
        }
        for (let k = 0, n = 0; k < 80 && n < 14; k++) {   // las lajas: losas inclinadas en la cumbre y el borde
          const ang = TAU * hz(k, 80), rr = 60 + 200 * hz(k, 81), u = DU + rr * Math.cos(ang), v = rr * Math.sin(ang), a = A(u, v);
          if (a[3] > 0.9 || Math.hypot(u - RU, v) < RCR * 1.3 || !dentro(u, v, 10) || (p.sendero && cerca(u, v, SEND, 16))) continue;
          losa(solido, E(u, v, a[0] + 4), (12 + 9 * hz(k, 82)) * M, (7 + 5 * hz(k, 83)) * M, 2.2 * M, TAU * hz(k, 84), 0.5 + 0.6 * hz(k, 85), cDacitaC.clone().lerp(cDacita, 0.4 * hz(k, 86))); n++;
        }
        for (let k = 0; k < 30; k++) {   // el anillo de grietas alrededor del respiradero
          const ang = TAU * (k + 0.4 * hz(k, 87)) / 30, rr = 60 + 6 * hz(k, 88), u = RU + rr * Math.cos(ang), v = rr * Math.sin(ang);
          if (!dentro(u, v, 2)) continue;
          gema(solido, E(u, v, A(u, v)[0] + 0.3), 7 * M, 0.5 * M, 1.4 * M, -ang + Math.PI / 2, cGrieta, 0);
        }
        for (let k = 0, n = 0; k < 2000 && n < 260; k++) {   // escoria y piedras sueltas en la falda alta
          const x = 0.16 + 0.3 * Math.pow(hz(k, 100), 1.3), th = TAU * hz(k, 101), u = x * RF * Math.cos(th), v = x * RF * Math.sin(th);
          if (!dentro(u, v, 4) || A(u, v)[3] < 1.6) continue;
          const rad = 1.2 + 2.5 * hz(k, 102);
          gema(solido, E(u, v, A(u, v)[0] + rad * 0.2), rad * 1.2 * M, rad * 0.6 * M, rad * M, TAU * hz(k, 103), cEscoria.clone().lerp(cDacita, 0.4 * hz(k, 104)), 0); n++;
        }

        // ================= la vegetación: zacate y árboles genéricos (coníferas y copas, sin especie) en la falda
        const veg = malla.nueva();
        const conifera = (P, al, k, cerca_) => {
          if (cerca_) tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.35 * M, P[2]], 0.035 * al * M, 3, cTronco);
          for (let j = 0; j < (cerca_ ? 2 : 1); j++) cono(veg, [P[0], P[1] + al * (0.12 + 0.3 * j) * M, P[2]], al * (0.3 - 0.09 * j) * M, al * (0.75 - 0.2 * j) * M, cerca_ ? 6 : 5, cConif.clone().multiplyScalar(0.88 + 0.2 * hz(k, 20 + j)));
        };
        const copa = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.6 * M, P[2]], 0.04 * al * M, 4, cTronco);
          gema(veg, [P[0], P[1] + al * 0.72 * M, P[2]], al * 0.34 * M, al * 0.26 * M, al * 0.32 * M, TAU * hz(k, 30), cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(k, 31)), 0);
        };
        const libre = (u, v, g) => g < 0.3 && dentro(u, v, 3) && !enAvalancha(u, v) && !enFlujo(u, v) && !(p.sendero && cerca(u, v, SEN, 34));
        for (let k = 0, n = 0, N = 160 + Math.round(2600 * fBos); k < N * 6 && n < N; k++) {
          const x = 0.28 + 0.7 * Math.pow(hz(k, 40), 1.25), th = TAU * hz(k, 41), u = x * RF * Math.cos(th), v = x * RF * Math.sin(th);
          const a = A(u, v), dens = 0.15 + fBos * 0.85 * liso(0.36, 0.5, x), mancha = ruido(u, v, 220, 43);
          if (!libre(u, v, a[1]) || hz(k, 42) > dens * (0.25 + 1.1 * mancha)) continue;
          const P = E(u, v, a[0] - 0.6), al = 15 + 13 * hz(k, 44), cerca_ = x < 0.55;
          if (hz(k, 45) < 0.72) conifera(P, al, k, cerca_); else copa(P, al * 0.85, k);
          n++;
        }
        for (let k = 0, n = 0; k < 3000 && n < 420; k++) {   // matas de zacate en la falda media
          const x = 0.2 + 0.32 * hz(k, 110), th = TAU * hz(k, 111), u = x * RF * Math.cos(th), v = x * RF * Math.sin(th);
          const a = A(u, v); if (!libre(u, v, a[1]) || a[3] < 1.8 || hz(k, 112) > liso(0.2, 0.34, x)) continue;
          cono(veg, E(u, v, a[0] - 0.3), (1.6 + 1.4 * hz(k, 113)) * M, (1.2 + 1.0 * hz(k, 114)) * M, 5, cZacate.clone().multiplyScalar(0.85 + 0.3 * hz(k, 115))); n++;
        }

        // ================= el sendero (camino de tierra sin marcar) y el mirador
        const camino = malla.nueva();
        if (p.sendero) {
          const dens = []; for (let i = 0; i + 1 < SEN.length; i++) for (let j = 0; j < 4; j++) { const f = j / 4; dens.push([SEN[i][0] + (SEN[i + 1][0] - SEN[i][0]) * f, SEN[i][1] + (SEN[i + 1][1] - SEN[i][1]) * f]); }
          dens.push(SEN[SEN.length - 1]);
          const P = [[], []], Cc = [[], []];
          for (let i = 0; i < dens.length; i++) {
            const a = dens[Math.max(0, i - 1)], b = dens[Math.min(dens.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L;
            const w = 2.6 + 0.6 * Math.sin(i * 0.7);
            for (const s of [0, 1]) { const u = dens[i][0] + nu * w * (s ? 1 : -1), v = dens[i][1] + nv * w * (s ? 1 : -1);
              P[s].push(E(u, v, A(u, v)[0] + 0.35)); Cc[s].push(cCamino.clone().multiplyScalar(0.92 + 0.12 * hz(i, 120 + s))); }
          }
          if (dentro(dens[0][0], dens[0][1])) lamina(camino, P, Cc);
          const [mu, mv] = SEN[SEN.length - 1], Pm = [], Cm = [];
          for (const f of [0, 0.5, 1]) { const fila = [], filc = [];
            for (let j = 0; j <= 20; j++) { const an = TAU * j / 20, rr = f * (15 + 3 * Math.sin(an * 3)), u = mu + rr * Math.cos(an), v = mv + rr * Math.sin(an);
              fila.push(E(u, v, A(u, v)[0] + 0.4)); filc.push(cCamino.clone().multiplyScalar(1.02 - 0.08 * f)); }
            Pm.push(fila); Cm.push(filc); }
          lamina(camino, Pm, Cm);
        }

        // ================= el cráter: la lava que rebosa (emite; de día apenas se nota)
        const brasa = malla.nueva();
        { const Pb = [], Cb = [];
          for (const f of [0, 0.5, 1]) { const fila = [], filc = [];
            for (let j = 0; j <= 24; j++) { const an = TAU * j / 24, rr = f * RCR * 0.95, u = RU + rr * Math.cos(an), v = rr * Math.sin(an);
              fila.push(Ep(u, corte ? Math.max(0.5, v) : v, A(u, v)[0] + 0.6)); filc.push(cFuego.clone().multiplyScalar((noche ? 1 : 0.4) * (1 - 0.55 * f))); }
            Pb.push(fila); Cb.push(filc); }
          lamina(brasa, Pb, Cb);
        }

        poner(tierra, { desfase: 0, textura: 0.25 }, 2);
        if (corte) poner(caraC, { desfase: 1 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(camino, { desfase: 2 }, 3);
        malla.marcarLuz(brasa, 0, 1);
        const matBrasa = malla.material({ desfase: 2, luz: true }); malla.poner(brasa, matBrasa, 4);

        // ================= lo que se mueve: los bloques (una malla de NDYN piedras que se reescribe cada cuadro)
        const NCOL = 84, NPIL = 110, NFRE = 70, NDER = 60, NCAI = 16, NFH = 45;
        const NTAP = corte ? 30 : 0, NDYN = NCOL + NPIL + NFRE + NDER + NCAI + NFH * FL.length + NTAP;
        const dyn = malla.nueva();
        for (let i = 0; i < NDYN * 24; i++) { dyn.pos.push(0, 0, 0); dyn.col.push(0, 0, 0); }
        for (let i = 0; i < NDYN * 24; i++) dyn.idx.push(i);
        malla.marcarLuz(dyn, 0, 0);
        const matDyn = malla.material({ desfase: 1, luz: true }); mats.push(matDyn);
        const mDyn = malla.poner(dyn, matDyn, 4);
        // las lenguas: la de la avalancha del frente y una por flanco (cintas que se revelan hasta su cabeza)
        const cintas = [];
        const cinta = (pts, ancho, lev) => {
          const N = pts.length, S = [0]; for (let i = 1; i < N; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
          const full = [], cen = [], NA_ = 5;
          for (let i = 0; i < N; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L;
            const w = ancho(S[i], i);
            for (let j = 0; j < NA_; j++) { const o = (j / (NA_ - 1) - 0.5) * 2 * w, u = pts[i][0] + nu * o, v = pts[i][1] + nv * o;
              full.push(E(u, v, A(u, v)[0] + lev * (1 - 0.6 * Math.abs(j / (NA_ - 1) - 0.5) * 2))); }
            cen.push(E(pts[i][0], pts[i][1], A(pts[i][0], pts[i][1])[0] - 4));
          }
          const acc = malla.nueva();
          for (let i = 0; i < N * NA_; i++) { acc.pos.push(0, 0, 0); acc.col.push(0, 0, 0); }
          for (let i = 0; i + 1 < N; i++) for (let j = 0; j + 1 < NA_; j++) { const q = i * NA_ + j; acc.idx.push(q, q + NA_, q + 1, q + 1, q + NA_, q + NA_ + 1); }
          malla.marcarLuz(acc, 0, 0);
          const mat = malla.material({ desfase: 2, luz: true }); mats.push(mat);
          const m = malla.poner(acc, mat, 3);
          return { pts, S, full, cen, NA: NA_, N, m, L: S[N - 1] };
        };
        const AV0 = DU + RDF * 0.97, AVL = 620;
        const avPts = []; for (let i = 0; i <= 40; i++) avPts.push([AV0 + AVL * i / 40, 14 * Math.sin(i * 0.31 + ph)]);
        const avCinta = !corte ? cinta(avPts, (s) => 34 + 46 * s / AVL + 8 * Math.sin(s / 70), 2.2) : null;
        const fluCintas = !corte ? FLU.map((c, k) => cinta(c, (s) => 18 + 8 * Math.sin(s / 140 + k) + 10 * Math.min(1, s / 600), 1.6)) : [];

        // ================= el humo (ceniza, gas, polvo) y el halo de lo encendido: partículas
        const NA = 460, NH = 300;
        const uPx = { value: 1 };
        const geoA = new THREE.BufferGeometry(), posA = new Float32Array(NA * 3), sA = new Float32Array(NA), aA = new Float32Array(NA), kA = new Float32Array(NA), fA = new Float32Array(NA);
        geoA.setAttribute("position", new THREE.BufferAttribute(posA, 3)); geoA.setAttribute("aS", new THREE.BufferAttribute(sA, 1));
        geoA.setAttribute("aA", new THREE.BufferAttribute(aA, 1)); geoA.setAttribute("aK", new THREE.BufferAttribute(kA, 1)); geoA.setAttribute("aF", new THREE.BufferAttribute(fA, 1));
        const matA = new THREE.ShaderMaterial({ uniforms: { uPx, cC: { value: cCeniza.clone() }, cG: { value: cCenizaF.clone() }, cF: { value: cFuego.clone() }, uF: { value: noche ? 1.0 : 0.2 } },
          transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx; attribute float aS, aA, aK, aF; varying float vA, vK, vF; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 700.0) : 0.0; vA = aA; vK = aK; vF = aF; }",
          fragmentShader: sRGB + "uniform vec3 cC, cG, cF; uniform float uF; varying float vA, vK, vF; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 2.4); if (a < 0.004) discard; vec3 c = mix(cC, cG, vK) * (0.82 + 0.3 * (0.5 - q.y)); c = mix(c, cF, clamp(vF * uF * (0.6 + q.y), 0.0, 0.8)); gl_FragColor = vec4(srgb(c), a); }" });
        const mA = new THREE.Points(geoA, matA); mA.frustumCulled = false; mA.renderOrder = 9; scene.add(mA);
        const geoH = new THREE.BufferGeometry(), posH = new Float32Array(NH * 3), sH = new Float32Array(NH), cH = new Float32Array(NH);
        geoH.setAttribute("position", new THREE.BufferAttribute(posH, 3)); geoH.setAttribute("aS", new THREE.BufferAttribute(sH, 1)); geoH.setAttribute("aC", new THREE.BufferAttribute(cH, 1));
        const matH = new THREE.ShaderMaterial({ uniforms: { uPx, cF: { value: cFuego.clone() }, uK: { value: noche ? 0.85 : 0.0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "uniform float uPx; attribute float aS, aC; varying float vC; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aS > 0.0 ? clamp(aS * uPx / max(1e-3, -mv.z), 3.0, 500.0) : 0.0; vC = aC; }",
          fragmentShader: sRGB + "uniform vec3 cF; uniform float uK; varying float vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * min(1.2, vC) * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cF) * a, a); }" });
        const mH = new THREE.Points(geoH, matH); mH.frustumCulled = false; mH.renderOrder = 11; scene.add(mH);

        // ================= lo precalculado de cada bloque que se mueve
        const zBase = A(RU, 0)[0] - 4;
        const col = [];   // la columna que asoma: 7 por anillo, 12 niveles (0 = el primero que salió: arriba)
        for (let l = 0; l < 12; l++) for (let i = 0; i < 7; i++) {
          const k = l * 7 + i, an = TAU * (i + 0.5 * (l % 2)) / 7, rr = 17 + 4 * hz(k, 300);
          const ta = (hz(k, 301) - 0.5) * 1.7, td = 30 + 85 * hz(k, 302), tu = RU + td * Math.cos(ta), tv = td * Math.sin(ta);
          col.push({ l, u: RU + rr * Math.cos(an), v: rr * Math.sin(an), rad: 7 + 4 * hz(k, 303), rot: TAU * hz(k, 304), tu, tv, tz: A(tu, tv)[0], k });
        }
        const PCu = DU + RDF * 0.5, pil = [];
        for (let j = 0; j < NPIL; j++) {
          const rr = 92 * Math.sqrt(hz(j, 310)), an = TAU * hz(j, 311), u = PCu + rr * Math.cos(an) * 1.1, v = rr * Math.sin(an);
          const hs = 62 * Math.pow(Math.max(0, 1 - rr / 92), 1.1) * (0.5 + 0.5 * hz(j, 312));
          pil.push({ u, v, z: A(u, v)[0] + hs, hs, rad: 6.5 + 5 * hz(j, 313), rot: TAU * hz(j, 314), k: j });
        }
        pil.sort((a, b) => a.hs - b.hs);
        const fre = [];
        for (let k = 0; fre.length < NFRE && k < 3000; k++) {
          const th = (hz(k, 320) - 0.5) * 1.9, xd = 0.66 + 0.32 * hz(k, 321), rd = RDB + (RDF - RDB) * (0.5 + 0.5 * Math.cos(th)), u = DU + xd * rd * Math.cos(th), v = xd * rd * Math.sin(th);
          if (A(u, v)[3] > 0.99) continue;
          fre.push({ u, v, z: A(u, v)[0], rad: 5.5 + 5 * hz(k, 322), rot: TAU * hz(k, 323), k });
        }
        const der = [];
        for (let k = 0; der.length < NDER && k < 3000; k++) {
          const th = (hz(k, 330) - 0.5) * 1.5, xd = 0.45 + 0.4 * hz(k, 331), rd = RDB + (RDF - RDB) * (0.5 + 0.5 * Math.cos(th)), u = DU + xd * rd * Math.cos(th), v = xd * rd * Math.sin(th);
          der.push({ u, v, z: A(u, v)[0], rad: 5 + 5 * hz(k, 332), rot: TAU * hz(k, 333), k: k + 500 });
        }
        // el destino de cada bloque que baja en la avalancha: el depósito al pie del frente
        const destino = (b, j) => { const fin = 0.25 + 0.75 * Math.pow(hz(j, 340), 0.7), u = AV0 + 60 + (AVL - 80) * fin, v = b.v * 1.3 + (hz(j, 341) - 0.5) * (50 + 90 * fin);
          return { du: u, dv: v, lag: 0.3 * hz(j, 342), fin }; };
        for (const b of pil) Object.assign(b, destino(b, b.k + 1000));
        for (const b of fre) Object.assign(b, destino(b, b.k + 2000));
        for (const b of der) Object.assign(b, destino(b, b.k + 3000));
        const DUR = Math.max(30, +(ctx.M && ctx.M.duracion_s) || 180);
        const bocas = [];
        if (+p.bocanadas > 0) { const per = 60 / +p.bocanadas; let te = -per * 0.55;
          for (let i = 0; i < 300 && te < DUR + 2; i++) { bocas.push({ t0: te, inten: 0.5 + 0.5 * hz(i, 350), a0: TAU * hz(i, 351), k: i }); te += per * (0.6 + 0.8 * hz(i, 352)); } }
        const vr = (+p.viento_rumbo || 250) * Math.PI / 180, wx = Math.cos(vr), wz = -Math.sin(vr), lx = -wz, lz = wx;
        const CR = Ep(RU, 0, zBase + 6);
        // los bloques del conducto sobre el tapón (en la cara del corte): 5 por fila, 6 filas, sin alinear; el tapón los empuja
        const tap = [];
        for (let k = 0; k < NTAP; k++) { const c = (k % 5) - 2, r = Math.floor(k / 5);
          tap.push({ u: RU + c * 54 + 14 * (r % 2 ? 0.5 : -0.5) + 16 * (hz(k, 140) - 0.5), r, z: 18 + 28 * r + 12 * (hz(k, 141) - 0.5), rad: 14 + 9 * hz(k, 142), rot: TAU * hz(k, 143),
            lado: c || (hz(k, 144) < 0.5 ? -1 : 1), k }); }
        const estado = { extruir: 0, apilar: 0, derrumbar: 0, solidificar: 0, flujo: 0, tapon_m: 0 };
        MAQ.DOMOBLOQUES.piezas[p.id] = { W2, respiradero: () => CR.slice(), estado: () => Object.assign({}, estado) };
        return { id: p.id, p, M, K, mats, matBrasa, noche, dia, corte, A, E, Ep, hz, ph, FL, uPx, dentro,
          mDyn, NDYN, col, pil, fre, der, NCAI, NFH, avCinta, fluCintas, AV0, AVL, zBase, bocas, wx, wz, lx, lz, CR, estado,
          tapon, luzC, lng, tap, zV, posA, sA, aA, kA, fA, geoA, NA, posH, sH, cH, geoH, NH, oct,
          cDacita, cDacita2, cDacitaC, cFuego, cDeposito, cTalud, lArriba: sombra(0, 1, 0) };
      });
    },
    en(t, lista, ctx) {
      const { clamp, sombra } = ctx;
      for (const s of lista) {
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        const { p, hz, A, Ep, M, oct } = s;
        const lee = (n, def) => (ctx.faseEscrita && ctx.faseEscrita(s.id, n) ? clamp(ctx.fase(s.id, n), 0, 1) : clamp(def == null ? 0 : +def, 0, 1));
        const fE = lee("extruir", p.extruir), fP = lee("apilar", p.apilar), fD = lee("derrumbar", p.derrumbar), fS = lee("solidificar", p.solidificar), fF = lee("flujo", p.flujo);
        const vivo = 1 - fS;   // lo que aún brilla
        const kL = s.noche ? 1 : 0.22;   // cuánto se ve el brillo (de día apenas)
        // ---- extruir a pasos: 6 pasos; cada uno sube y se queda quieto
        const paso = (e) => { const q = Math.min(e, 0.99999) * 6, i = Math.floor(q), f = q - i; return (i + ctx.suave(0.45, 1, f)) / 6; };
        const fEp = fE >= 1 ? 1 : paso(fE), Lv = 12 * fEp, tapon_m = SUBE * fEp;
        Object.assign(s.estado, { extruir: fE, apilar: fP, derrumbar: fD, solidificar: fS, flujo: fF, tapon_m });
        if (s.tapon) s.tapon.m.position.y = tapon_m * M;
        // el resalte del conducto: de abajo arriba hasta lo alto del tapón, a pasos con `extruir`
        if (s.luzC) {
          const zTop = s.zV - TAP0 + tapon_m + capT(RU - HW + 6), zF = zTop * clamp(fEp * 1.6 + (fE > 0 ? 0.08 : 0), 0, 1), P = s.luzC.m.geometry.attributes.position.array;
          const zm = s.luzC.zMax || [zF, zF];
          const Q = [[RU - HW + 3, RU - HW + 10, 0, Math.min(zF, zm[0])], [RU + HW - 10, RU + HW - 3, 0, Math.min(zF, zm[1])], [RU - HW + 3, RU + HW - 3, 0, 0]];
          Q.forEach(([a, b, c, d], q) => { const V = [s.E(a, -1.0, c), s.E(b, -1.0, c), s.E(b, -1.0, d), s.E(a, -1.0, d)]; V.forEach((w, j) => P.set(w, (q * 4 + j) * 3)); });
          s.luzC.m.geometry.attributes.position.needsUpdate = true;
        }
        // las lenguas solidificadas de los costados: `solidificar` las engruesa
        if (s.lng && s.lng.m) {
          const P = s.lng.m.m.geometry.attributes.position.array, NLB = s.lng.NLB, T = 24 + 36 * fS, E2 = s.E;
          for (const c of s.lng.cols) {
            const t0 = T * c.g, t1 = T * c.g, put = (q, za0, za1, zb0, zb1) => { P.set(E2(c.u0, -0.8, za0), q * 3); P.set(E2(c.u1, -0.8, zb0), q * 3 + 3); P.set(E2(c.u1, -0.8, zb1), q * 3 + 6); P.set(E2(c.u0, -0.8, za1), q * 3 + 9); };
            // bandas de flujo onduladas (no paralelas: la textura propia de la lengua)
            const fb = (k, u) => k <= 0 ? 0 : k >= NLB ? 1 : k / NLB + 0.07 * Math.sin(u / 23 + k * 1.9 + s.ph) + 0.03 * Math.sin(u / 7 + k);
            for (let k = 0; k < NLB; k++) put(c.q + 4 * k, c.s0 - t0 * fb(k + 1, c.u0), c.s0 - t0 * fb(k, c.u0), c.s1 - t1 * fb(k + 1, c.u1), c.s1 - t1 * fb(k, c.u1));
            put(c.q + 4 * NLB, c.s0 - t0 - 1.6, c.s0 - t0 + 0.4, c.s1 - t1 - 1.6, c.s1 - t1 + 0.4);
          }
          for (const w of s.lng.ves) { const c = w.c, u = c.u0 + (c.u1 - c.u0) * w.f, z = c.s0 + (c.s1 - c.s0) * w.f - T * c.g * w.d, r = Math.min(w.r, T * c.g * 0.15);
            P.set(E2(u - r, -1.0, z - r), w.q * 3); P.set(E2(u + r, -1.0, z - r), w.q * 3 + 3); P.set(E2(u + r, -1.0, z + r * 0.8), w.q * 3 + 6); P.set(E2(u - r, -1.0, z + r * 0.8), w.q * 3 + 9); }
          for (const w of s.lng.chi) { const c = w.c, u = c.u0 + (c.u1 - c.u0) * w.f, z = c.s0 + (c.s1 - c.s0) * w.f - T * c.g * w.d, r = Math.min(w.r, T * c.g * 0.16);
            P.set(E2(u - r, -1.1, z), w.q * 3); P.set(E2(u + r * 0.2, -1.1, z - r * 0.8), w.q * 3 + 3); P.set(E2(u + r, -1.1, z + r * 0.1), w.q * 3 + 6); P.set(E2(u - r * 0.1, -1.1, z + r * 0.75), w.q * 3 + 9); }
          s.lng.m.m.geometry.attributes.position.needsUpdate = true;
        }
        // ---- la malla de bloques
        const G = s.mDyn.geometry, pos = G.attributes.position.array, colA = G.attributes.color.array, luzA = G.attributes.aLuz.array;
        let nb = 0, nh = 0, na = 0;
        const cc = { r: 0, g: 0, b: 0 };
        const halo = (P, d, c) => { if (nh >= s.NH || c < 0.05 || !s.noche) return; s.posH.set(P, nh * 3); s.sH[nh] = d * M; s.cH[nh] = c; nh++; };
        const humo = (P, d, a, k, f) => { if (na >= s.NA || a < 0.003) return; s.posA.set(P, na * 3); s.sA[na] = d * M; s.aA[na] = a; s.kA[na] = k; s.fA[na] = f; na++; };
        const piedra = (u, v, z, rad, rot, tilt, base, cal, libre) => {
          if (nb >= s.NDYN) return;
          if (!libre && !s.dentro(u, v, 1)) return;
          const P = Ep(u, v, z), rx = rad * 1.15 * M, ry = rad * 0.7 * M, rz = rad * 0.95 * M;
          const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt), o = nb * 72;
          const heat = clamp(cal * vivo, 0, 1), mezcla = heat * (s.noche ? 0.95 : 0.2);
          cc.r = base.r + (s.cFuego.r * 1.15 - base.r) * mezcla; cc.g = base.g + (s.cFuego.g * 1.15 - base.g) * mezcla; cc.b = base.b + (s.cFuego.b * 1.15 - base.b) * mezcla;
          for (let i = 0; i < 72; i += 9) {
            const V = [];
            for (let j = 0; j < 9; j += 3) {
              const x = oct[i + j] * rx, y0 = oct[i + j + 1] * ry, z0 = oct[i + j + 2] * rz, y = y0 * ct - z0 * st, zz = y0 * st + z0 * ct;
              V.push(P[0] + x * cr - zz * sr, P[1] + y, P[2] + x * sr + zz * cr);
            }
            const e1x = V[3] - V[0], e1y = V[4] - V[1], e1z = V[5] - V[2], e2x = V[6] - V[0], e2y = V[7] - V[1], e2z = V[8] - V[2];
            const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x, n = Math.hypot(nx, ny, nz) || 1;
            const l = mezcla > 0.5 ? 1 : sombra(nx / n, Math.abs(ny / n), nz / n);
            for (let j = 0; j < 9; j++) pos[o + i + j] = V[j];
            for (let j = 0; j < 9; j += 3) { colA[o + i + j] = cc.r * l; colA[o + i + j + 1] = cc.g * l; colA[o + i + j + 2] = cc.b * l; }
          }
          const lz = heat * kL; for (let j = 0; j < 24; j++) luzA[nb * 24 + j] = lz;
          if (heat > 0.15) halo(P, rad * 4.5, heat * 0.4);
          nb++;
        };
        // ---- 1. la columna que asoma por el respiradero y empuja a los de arriba; pasada la columna, se vuelcan
        for (const b of s.col) {
          const sobre = Lv - b.l; if (sobre <= 0.05) continue;
          const h0 = s.zBase + sobre * 14 - 12;
          if (sobre <= 4.5) {
            const tam = clamp(sobre / 0.6, 0.2, 1), tl = sobre > 3.6 && fP > 0 && fP < 1 ? 0.1 * Math.sin(t * 0.8 + b.k) : 0;
            piedra(b.u, b.v, h0, b.rad * tam, b.rot, tl, s.cDacita, 1);
          } else {
            const q = clamp((sobre - 4.5) / 1.2, 0, 1), e = q * q * (3 - 2 * q), zt = s.zBase + 4.5 * 14 - 12;
            const u = b.u + (b.tu - b.u) * e, v = b.v + (b.tv - b.v) * e, z = zt + (b.tz + b.rad * 0.5 + 2 * (b.l % 3) - zt) * e + 18 * Math.sin(Math.PI * e);
            piedra(u, v, z, b.rad, b.rot + 2.5 * e, 0.6 * e, s.cDacita, 0.85);
          }
        }
        // ---- 1b. en el corte: los bloques del conducto sobre el tapón suben con él; los que pasan la superficie se vuelcan a un lado
        if (s.corte) {
          const zTop = s.zV - TAP0 + tapon_m, q6 = Math.min(fE, 0.99999) * 6, sacude = fE > 0 && fE < 1 && q6 - Math.floor(q6) > 0.45 ? 1 : 0;
          for (const b of s.tap) {
            const z0 = zTop + capT(b.u) + b.z, sup = A(b.u, 0)[0];
            if (z0 + b.rad * 0.4 < sup) { piedra(b.u, -1.5, z0, b.rad, b.rot, sacude * 0.06 * Math.sin(t * 9 + b.k), s.cDacitaC, 0, true); continue; }
            const out = clamp((z0 + b.rad * 0.4 - sup) / 45, 0, 1), e = out * out * (3 - 2 * out);
            const u = b.u + b.lado * (20 + 70 * e + 26 * b.r * e), zs = A(u, 0)[0] + b.rad * 0.55;
            piedra(u, -1.5, Math.max(zs, z0 * (1 - e) + zs * e), b.rad, b.rot + 2.2 * e, 0.7 * e * b.lado, s.cDacitaC, 0, true);
          }
        }
        // ---- 2. la pila inestable en lo alto (apilar) y 3. el frente que cede (derrumbar)
        const baja = (b, z0, cal0) => {
          const pr = clamp((fD - b.lag) / 0.55, 0, 1);
          if (pr <= 0) return false;
          const e = 1 - Math.pow(1 - pr, 2), u = b.u + (b.du - b.u) * e, v = b.v + (b.dv - b.v) * e;
          const zt = A(u, v)[0] + b.rad * 0.55, z = z0 + (zt - z0) * clamp(e / 0.18, 0, 1) + (pr < 1 ? 2.5 * Math.abs(Math.sin(t * 4 + b.k)) * (1 - e) : 0);
          piedra(u, v, Math.max(z, zt), b.rad, b.rot + 6 * e, 0.8 * e, s.cDacita2, cal0 * (pr < 1 ? 1 : 0.7));
          return true;
        };
        const nPil = fP * s.pil.length;
        s.pil.forEach((b, j) => {
          const q = clamp((nPil - j) / 4, 0, 1); if (q <= 0) return;
          const cal = 0.5 + 0.5 * j / s.pil.length;
          if (b.u > DU + RDF * 0.38 && baja(b, b.z + b.rad * 0.4, cal)) return;
          const e = q * q * (3 - 2 * q), u = RU + (b.u - RU) * e, v = b.v * e, z = s.zBase + 40 + (b.z + b.rad * 0.4 - s.zBase - 40) * e + 20 * Math.sin(Math.PI * e);
          const tl = j > s.pil.length * 0.8 && fP > 0 && fP < 1 ? 0.12 * Math.sin(t * 0.7 + j) : 0.15 * (hz(j, 360) - 0.5);
          piedra(u, v, z, b.rad, b.rot, tl, s.cDacita, cal);
        });
        for (const b of s.fre) if (!baja(b, b.z + b.rad * 0.3, 0.45)) piedra(b.u, b.v, b.z + b.rad * 0.3, b.rad, b.rot, 0.2 * (hz(b.k, 361) - 0.5), s.cDacita2, 0);
        for (const b of s.der) baja(b, b.z, 0.6);
        // ---- 4. rocas que caen del frente (vida; ilustrativo)
        if (+p.caidas > 0) for (let j = 0; j < s.NCAI; j++) {
          const per = s.NCAI * 60 / +p.caidas * (0.8 + 0.4 * hz(j, 370)), tau = ((t - hz(j, 371) * per) % per + per) % per;
          if (tau > 18) continue;
          const th = (hz(j, 372) - 0.5) * 1.2, rd = RDB + (RDF - RDB) * (0.5 + 0.5 * Math.cos(th)), u0 = DU + 0.82 * rd * Math.cos(th), v0 = 0.82 * rd * Math.sin(th);
          const L = 140 + 260 * hz(j, 373), e = 1 - Math.exp(-tau / 4), u = u0 + Math.cos(th) * L * e, v = v0 + Math.sin(th) * L * e;
          const rad = 4.5 + 4 * hz(j, 374), zt = A(u, v)[0] + rad * 0.5;
          piedra(u, v, zt + 3 * Math.abs(Math.sin(tau * 2.7 + j)) * Math.exp(-tau / 6), rad, tau * 1.7, tau * 1.1, s.cDacita2, 0.7 * Math.exp(-tau / 10));
          if (tau < 12) humo(Ep(u, v, zt + 4), 14 + 3 * tau, 0.25 * Math.exp(-tau / 5), 0.6, 0);
        }
        // ---- 5. los flujos largos por los flancos: cabeza de bloques, lengua, ceniza
        const pulso = (f) => f - Math.sin(8 * Math.PI * f) / (8 * Math.PI);
        const revelar = (cn, frente, cal) => {
          const G2 = cn.m.geometry, P = G2.attributes.position.array, Cc = G2.attributes.color.array, Lz = G2.attributes.aLuz.array;
          for (let i = 0; i < cn.N; i++) {
            const sI = cn.S[i], vis = clamp((frente - sI) / 30, 0, 1), w = Math.sqrt(vis), calI = cal * clamp(0.3 + 0.7 * Math.exp(-(frente - sI) / 280), 0, 1) * vivo;
            for (let j = 0; j < cn.NA; j++) {
              const q = i * cn.NA + j, F = cn.full[q], Cn = cn.cen[i], bo = Math.abs(j / (cn.NA - 1) - 0.5) * 2;
              if (vis > 0) { P[q * 3] = Cn[0] + (F[0] - Cn[0]) * w; P[q * 3 + 1] = F[1]; P[q * 3 + 2] = Cn[2] + (F[2] - Cn[2]) * w; }
              else { P[q * 3] = Cn[0]; P[q * 3 + 1] = Cn[1]; P[q * 3 + 2] = Cn[2]; }
              const n = hz(q, 380), base = s.cDeposito, m = clamp(calI * (0.6 + 0.4 * n) * (1 - 0.35 * bo) * (s.noche ? 1 : 0.2), 0, 1), sh = (0.86 + 0.18 * n) * (m > 0.5 ? 1 : s.lArriba);
              Cc[q * 3] = (base.r + (s.cFuego.r - base.r) * m) * sh; Cc[q * 3 + 1] = (base.g + (s.cFuego.g - base.g) * m) * sh; Cc[q * 3 + 2] = (base.b + (s.cFuego.b - base.b) * m) * sh;
              Lz[q] = calI * kL * (0.6 + 0.4 * n);
            }
          }
          G2.attributes.position.needsUpdate = true; G2.attributes.color.needsUpdate = true; G2.attributes.aLuz.needsUpdate = true;
        };
        const enCinta = (cn, sv) => { let i = 0; while (i + 1 < cn.N && cn.S[i + 1] < sv) i++; const j = Math.min(cn.N - 1, i + 1), f = cn.S[j] > cn.S[i] ? clamp((sv - cn.S[i]) / (cn.S[j] - cn.S[i]), 0, 1) : 0;
          const a = cn.pts[i], b = cn.pts[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, -(b[1] - a[1]) / L, (b[0] - a[0]) / L]; };
        s.fluCintas.forEach((cn, k) => {
          const fk = clamp(fF * 1.15 - 0.15 * k, 0, 1), frente = cn.L * pulso(fk), mueve = fk > 0 && fk < 1;
          revelar(cn, fk > 0 ? frente : -1, 1);
          if (fk <= 0) return;
          for (let j = 0; j < s.NFH; j++) {
            const sv = Math.max(0, frente - 130 * Math.pow(hz(j + k * 97, 390), 1.5)), [u0, v0, nu, nv] = enCinta(cn, sv), o = (hz(j + k * 97, 391) - 0.5) * 50;
            const u = u0 + nu * o, v = v0 + nv * o, rad = 4 + 5 * hz(j + k * 97, 392), zt = A(u, v)[0] + rad * 0.5;
            piedra(u, v, zt + (mueve ? 2.5 * Math.abs(Math.sin(t * 3.6 + j)) : 0), rad, (mueve ? t * 1.3 : 0) + j, mueve ? t * 0.9 + j : j * 0.3, s.cDacita2, mueve ? 0.9 : 0.45);
          }
          // la ceniza: sobre la cabeza y a lo largo, que el viento inclina
          for (let j = 0; j < 34; j++) {
            const back = 900 * Math.pow(hz(j + k * 53, 395), 1.4), sv = Math.max(0, frente - back), [u, v] = enCinta(cn, sv), zt = A(u, v)[0];
            const alt = 20 + 140 * hz(j + k * 53, 396) + back * 0.12, dr = back * 0.25;
            const P = Ep(u, v, zt + alt);
            humo([P[0] + s.wx * dr * M, P[1], P[2] + s.wz * dr * M], 70 + 150 * hz(j + k * 53, 397) + back * 0.12, (mueve ? 0.38 : 0.12) * Math.exp(-back / 700) * ctx.suave(0, 0.04, fk), 0.6, mueve ? 0.5 * Math.exp(-back / 200) : 0);
          }
        });
        // el velo de ceniza fina que envuelve el edificio mientras bajan los flujos
        if (fF > 0) for (let j = 0; j < 24; j++) {
          const an = TAU * hz(j, 400), rr = 150 + 900 * Math.sqrt(hz(j, 401)), u = rr * Math.cos(an), v = rr * Math.sin(an);
          const P = Ep(u, v, A(u, v)[0] + 80 + 260 * hz(j, 402)), dr = 140 * hz(j, 403);
          humo([P[0] + s.wx * dr * M, P[1], P[2] + s.wz * dr * M], 320 + 260 * hz(j, 404), 0.06 * ctx.suave(0, 0.08, fF) * (fF < 1 ? 1 : 0.5), 0.85, 0);
        }
        // ---- la lengua de la avalancha del frente y su nube baja
        if (s.avCinta) {
          const fr = fD > 0 ? s.AVL * Math.min(1, fD * 1.2) : -1;
          revelar(s.avCinta, fr, 0.8);
          if (fD > 0) for (let j = 0; j < 46; j++) {
            const back = 380 * Math.pow(hz(j, 410), 1.3), sv = Math.max(0, fr - back), [u, v] = enCinta(s.avCinta, sv), o = (hz(j, 411) - 0.5) * 90;
            const zt = A(u, v + o)[0], mueve = fD < 1, alt = 12 + 50 * hz(j, 412) + back * 0.08;
            const P = Ep(u, v + o, zt + alt), dr = back * 0.15;
            humo([P[0] + s.wx * dr * M, P[1], P[2] + s.wz * dr * M], 50 + 90 * hz(j, 413) + back * 0.25, (mueve ? 0.48 : 0.1) * Math.exp(-back / 420) * ctx.suave(0, 0.05, fD), 0.3, mueve ? 0.25 * Math.exp(-back / 120) : 0);
          }
        }
        // ---- las bocanadas de gas y ceniza desde el anillo de grietas (vida; ilustrativo)
        for (const B of s.bocas) {
          const tau = t - B.t0; if (tau < 0 || tau > 70) continue;
          for (let j = 0; j < 20; j++) {
            const k = B.k * 131 + j, an = B.a0 + TAU * j / 20, rr = 60, Hp = (180 + 280 * B.inten) * (0.3 + 0.7 * hz(k, 420));
            const sube = 1 - Math.exp(-tau / 6), ab = (10 + 60 * sube) * hz(k, 421), dr = 4 * tau * (0.3 + 0.9 * sube);
            const u = RU + rr * Math.cos(an) * (1 - 0.6 * sube), v = rr * Math.sin(an) * (1 - 0.6 * sube);
            if (s.corte && v < 0) continue;
            const P = Ep(u, v, s.zBase + 20 + Hp * sube), d = (40 + 140 * sube + 2 * tau) * (0.7 + 0.6 * hz(k, 422));
            const a = 0.75 * ctx.suave(0, 1.5, tau) * Math.exp(-tau / 26) * (1 - ctx.suave(55, 70, tau));
            humo([P[0] + (Math.cos(an) * ab + s.wx * dr) * M, P[1], P[2] + (Math.sin(an) * ab + s.wz * dr) * M], d, a, 0.25 * hz(k, 423), 0.3 * Math.exp(-tau / 4) * vivo);
          }
        }
        // el resplandor del cráter (la lava que rebosa)
        halo([s.CR[0], s.CR[1] + 10 * M, s.CR[2]], 70, (0.5 + 0.3 * Math.min(1, fE * 2)) * vivo);
        if (s.matBrasa && ctx.malla.encender) ctx.malla.encender(s.matBrasa, clamp((0.35 + 0.65 * vivo) * (s.noche ? 1 : 0.6), 0, 1.2));
        // los huecos de la malla: plegados en un punto (no se ven)
        for (let i = nb * 72; i < s.NDYN * 72; i++) pos[i] = 0;
        for (let i = nb * 24; i < s.NDYN * 24; i++) luzA[i] = 0;
        G.attributes.position.needsUpdate = true; G.attributes.color.needsUpdate = true; G.attributes.aLuz.needsUpdate = true;
        s.geoA.setDrawRange(0, na); s.geoH.setDrawRange(0, nh);
        for (const n of ["position", "aS", "aA", "aK", "aF"]) s.geoA.attributes[n].needsUpdate = true;
        for (const n of ["position", "aS", "aC"]) s.geoH.attributes[n].needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
