// Pieza «laderaacceso» (ficha: laderaacceso.json; reglas: scripts/maqueta_tipos/laderaacceso.py): una ladera GENÉRICA
// junto a una vía urbana de dos sentidos, cortada en gradas (taludes) para un acceso vehicular. Al otro lado de la vía, el
// muro de concreto de un estacionamiento y el volumen de un templo grande sin rótulo, cruz ni marca; edificios genéricos al
// fondo. Todo en METROS; u entra a la ladera (u < 0: la vía, el muro, el estacionamiento y el templo), v a lo largo de la
// vía. Nada afirma un sitio, una máquina, un número de gradas ni una cota (Esquema).
// - LA LADERA: malla de alturas = min(natural, gradas) detrás del FRENTE DEL CORTE (fase «cortar», 0→1: el frente avanza de
//   +v a −v). Lo que se va a cortar ya está desmontado (sin árboles); arriba y a los lados, monte y árboles genéricos. Las
//   caras de tierra fresca, las bermas apisonadas, la plataforma del pie; la berma 1 se ensancha en el ACCESO.
// - LAS MÁQUINAS: excavadoras hidráulicas (oruga, torre que gira, pluma, brazo y cucharón articulados) en el frente, una
//   por nivel: cavan, giran, vacían en el volteo (las de arriba echan la tierra hacia abajo) y vuelven; volteos que entran
//   de reversa desde el patio de obra, cargan y salen. Polvo del kit `particulas`.
// - LA OBRA FUERA DE LOS CARRILES: barreras de obra en el hombro, el patio con su torre de luz, conos, obreros (albañil de
//   la biblioteca) y agentes de tránsito (policía genérico) que dan el paso POR TURNOS: cada sentido se detiene a su vez y
//   se forma la fila (seek puro: cada vehículo sale de su hora de entrada y de la ventana de alto, nada se simula).
// - LA VÍA: carriles de 3.4 m, raya de orilla, raya doble discontinua del reversible (junto al muro), acera, postes de luz.
// - EL MURO de concreto (pilastras, corona, juntas), el ESTACIONAMIENTO (cajones, islas con árboles, carros, postes) y el
//   TEMPLO genérico (nave con pilastras y banda de vidrio, techo a dos aguas, vestíbulo de vidrio con marquesina).
// - Fase «plan» (0→1): un PUENTE CURVO de `largo_puente_m`, en raya discontinua y tenue (nunca sólido), sale de la vía y
//   sube al acceso: los bordes del tablero, la viga y las pilas, tramo a tramo.
// - De noche (ES.noche): ventanas, postes, torre de luz, faros de máquinas y vehículos.
// La fase manda: ctx.fase(id, "cortar" | "plan") si un evento la escribe; si no, `cortar_s`/`plan_s`; si no, `avance`/`plan`.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números.
(function (MAQ) {
  const LW = 3.4, P0 = 12, BERMA = 4, ACW = 14, EP = 48, TD = 58;
  const T_NAT = Math.tan(55 * Math.PI / 180), T_CARA = Math.tan(65 * Math.PI / 180), TAU = 2 * Math.PI;
  const s3 = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
  // ---- la ladera (la misma cuenta que scripts/maqueta_tipos/laderaacceso.py)
  const natural = (D, u, v, ph) => {
    const uu = u - s3((v - D.VC) / 8) * (P0 + 2);
    if (uu <= 0) return 0;
    const x = Math.min(1, uu / D.UN);
    return D.HN * (1 - (1 - x) * (1 - x)) + 0.05 * D.H * Math.sin(v / 23 + ph) * s3(uu / 30) + 0.03 * D.H * Math.sin(v / 9 + 2 * ph) * s3(uu / 40);
  };
  const anchoAcceso = (D, v) => (ACW - BERMA) * s3((v - (D.vB - 14)) / 6) * s3(((D.vB + 14) - v) / 6);
  const grada = (D, u, v) => {
    if (u <= P0) return 0;
    let x = P0;
    for (let i = 0; i < D.N; i++) {
      if (u <= x + D.rf || i === D.N - 1) return i * D.hb + (u - x) * T_CARA;
      x += D.rf;
      const b = BERMA + (i === 0 ? anchoAcceso(D, v) : 0);
      if (u <= x + b) return (i + 1) * D.hb;
      x += b;
    }
    return 1e9;
  };
  const frente = (D, A) => D.VC + 8 - (2 * D.VC + 16) * A;
  const kCorte = (D, v, A) => s3((v - frente(D, A)) / 10 + 0.5) * s3((D.VC + 6 - Math.abs(v)) / 12);
  const alto = (D, u, v, A, ph) => {
    const nat = natural(D, u, v, ph), k = kCorte(D, v, A);
    return k <= 0 ? nat : nat - k * Math.max(0, nat - Math.min(nat, grada(D, u, v)));
  };
  // dónde va la excavadora del nivel j (0 = la plataforma del pie; j ≥ 1 = la berma j)
  const nivelU = (D, j) => (j === 0 ? P0 - 3.0 : P0 + j * D.rf + (j - 1) * BERMA + BERMA / 2);
  // LAS MÁQUINAS A SU TAMAÑO (`tamano_maquinas` TM, la misma cuenta que maquinas() del .py): la excavadora del pie se aparta
  // de la cara, la de una berma se mete hacia la cara lo que su oruga no cabe (nunca vuela sobre el borde), los carriles de
  // los volteos se abren y el punto de carga se aleja, todo con TM (con TM = 1, el sitio de siempre)
  const excU = (D, j, TM) => (j === 0 ? P0 - 3.0 * TM : nivelU(D, j) + Math.max(0, 1.62 * TM - BERMA / 2 + 0.1));
  const carrilVolteo = (i, TM) => 4.0 + (i % 2 ? 1 : -1) * 1.4 * TM;
  const TI = 8, TCG = 7, PERV = 2 * (2 * TI + TCG);   // el volteo: ida, carga, vuelta y fuera (s)
  // cuánto trabaja la obra con el corte en A (trabajar_al_final: sigue con el corte completo)
  const trabajo = (A, sigue) => s3(A / 0.05) * (sigue ? 1 : 1 - s3((A - 0.97) / 0.03));
  MAQ.LADERAACCESO = { LW, P0, BERMA, ACW, natural, grada, alto, frente, nivelU, excU, carrilVolteo, trabajo, TI, TCG, PERV, piezas: {} };

  MAQ.PIEZAS.laderaacceso = {
    orden: 9,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (k, alt) => lin(COL[k] || COL[alt] || COL.linea);
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.verde.clone().lerp(tonos.campo, 0.4).multiplyScalar(oscuro ? 1.05 : 0.85);
      const cMonte = cPasto.clone().lerp(C("tierra_media", "campo"), 0.22).multiplyScalar(0.78);
      const cTierra = C("tierra_alta", "arena").lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 1.0 : 0.97);
      const cCara = cTierra.clone().lerp(C("tierra_media", "arena"), 0.4).multiplyScalar(0.88);
      const cBerma = cTierra.clone().lerp(tonos.pavimento, 0.22).multiplyScalar(1.02);
      const cDesm = cTierra.clone().lerp(cPasto, 0.38).multiplyScalar(0.86);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.5).multiplyScalar(0.92);
      const cCanto = C("tierra_media", "arena").lerp(tonos.asfalto, 0.35).multiplyScalar(0.72);
      const cAsf = tonos.asfalto.clone().lerp(tonos.calle, 0.25).multiplyScalar(oscuro ? 1.05 : 0.85);
      const cAsfE = tonos.asfalto.clone().lerp(tonos.calle, 0.4).multiplyScalar(oscuro ? 1.0 : 0.92);
      const cRaya = (tonos.raya || tonos.linea).clone().lerp(tonos.muro, 0.6).multiplyScalar(oscuro ? 1 : 1.1);
      const cRayaA = tonos.secundario.clone().lerp(cRaya, 0.25);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.45), cConcO = cConc.clone().multiplyScalar(0.8);
      const cMuro = tonos.pavimento.clone().lerp(tonos.muro, 0.62);
      const cOsc = tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(oscuro ? 1.0 : 0.5);
      const cLlanta = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.75 : 0.35);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cAcero = tonos.linea.clone().lerp(tonos.muro, 0.55).multiplyScalar(oscuro ? 1.0 : 0.85);
      const cMaq = tonos.medio.clone().lerp(tonos.muro, 0.18);
      const cMal = tonos.mal.clone().lerp(tonos.muro, 0.12), cBlanco = tonos.muro.clone().lerp(tonos.linea, 0.06);
      const cTecho = tonos.techo.clone().lerp(tonos.asfalto, 0.12);
      const cVidrio = noche ? C("luces", "acento").lerp(C("luz", "luces"), 0.3) : tonos.agua.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.72);
      const cVidrioO = tonos.agua.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscuro ? 0.9 : 0.55);
      const cFaro = noche ? C("luces", "acento") : tonos.muro.clone().lerp(tonos.linea, 0.4);
      const cLuz = C("luces", "acento");
      const CABS = [tonos.secundario.clone(), tonos.medio.clone().lerp(tonos.muro, 0.15), tonos.bien.clone().multiplyScalar(0.85), C("costa", "agua").multiplyScalar(0.9)];
      const MUROS = [tonos.muro.clone(), tonos.muro.clone().lerp(tonos.secundario, 0.2), tonos.muro.clone().lerp(C("costa", "agua"), 0.25), tonos.muro.clone().lerp(tonos.pavimento, 0.4)];
      const oct = new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array;

      // ---- caras con la luz horneada (ref = hacia dónde es «afuera»)
      const cara = (acc, P, col, ref) => {
        const [A, B, , Dq] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dq[0] - A[0], Dq[1] - A[1], Dq[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const bx = (acc, X, x0, x1, y0, y1, z0, z1, col, op = {}) => {
        const Cc = X((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
          [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
          [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
        F.forEach((q, k) => {
          if ((k === 0 && op.sinTope) || (k === 5 && !op.fondo)) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - Cc[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
        });
      };
      const tubo = (acc, A, B, r, seg, col, tapa, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const rb = r2 === undefined ? r : r2;
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
          if (tapa) { cara(acc, [S(B, o(t0, rb)), S(B, o(t1, rb)), B, B], tapa, a); cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), A, A], tapa, a.map((x) => -x)); }
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = Math.max(0, oct[i + j + 1]) * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      // una viga en el plano xy (de A a B, medio canto h0 → h1, medio ancho zw): la pluma y el brazo
      const viga = (acc, A, B, h0, h1, zw, col) => {
        const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        const P = [[A[0] + nx * h0, A[1] + ny * h0], [B[0] + nx * h1, B[1] + ny * h1], [B[0] - nx * h1, B[1] - ny * h1], [A[0] - nx * h0, A[1] - ny * h0]];
        cara(acc, [[P[0][0], P[0][1], -zw], [P[1][0], P[1][1], -zw], [P[1][0], P[1][1], zw], [P[0][0], P[0][1], zw]], col, [nx, ny, 0]);
        cara(acc, [[P[3][0], P[3][1], -zw], [P[2][0], P[2][1], -zw], [P[2][0], P[2][1], zw], [P[3][0], P[3][1], zw]], col.clone().multiplyScalar(0.8), [-nx, -ny, 0]);
        for (const s of [-1, 1]) cara(acc, P.map((q) => [q[0], q[1], s * zw]), col.clone().multiplyScalar(0.92), [0, 0, s]);
        cara(acc, [[P[1][0], P[1][1], -zw], [P[2][0], P[2][1], -zw], [P[2][0], P[2][1], zw], [P[1][0], P[1][1], zw]], col.clone().multiplyScalar(0.85), [dx, dy, 0]);
      };
      const XL = (x, y, z) => [x, y, z];

      // ---- la EXCAVADORA hidráulica (metros; x adelante, y arriba, z a la derecha): base, torre, pluma, brazo, cucharón
      const excavadoraGeo = () => {
        const base = malla.nueva(), up = malla.nueva(), upL = malla.nueva(), boom = malla.nueva(), stick = malla.nueva(), buck = malla.nueva(), X = XL;
        for (const s of [-1, 1]) {
          const z0 = s * 1.12, z1 = s * 1.62;
          bx(base, X, -2.0, 2.0, 0.08, 0.92, Math.min(z0, z1), Math.max(z0, z1), cLlanta, { tope: cOsc });
          for (const x of [-2.0, 2.0]) tubo(base, [x, 0.5, z0], [x, 0.5, z1], 0.43, 14, cLlanta, cOsc);
          for (let x = -1.9; x <= 1.9; x += 0.3) bx(base, X, x, x + 0.12, 0.9, 0.98, Math.min(z0, z1) - 0.01, Math.max(z0, z1) + 0.01, cOsc);
          for (const x of [-1.2, -0.4, 0.4, 1.2]) tubo(base, [x, 0.25, z0 - s * 0.02], [x, 0.25, z1 + s * 0.02], 0.16, 10, cMetal, cOsc);
          bx(base, X, -1.6, 1.6, 0.7, 0.82, Math.min(z0, s * 1.6), Math.max(z0, s * 1.6), cMaq.clone().multiplyScalar(0.7));
        }
        bx(base, X, -1.3, 1.3, 0.55, 1.0, -1.12, 1.12, cMaq.clone().multiplyScalar(0.62));
        tubo(base, [0, 1.0, 0], [0, 1.18, 0], 1.0, 18, cOsc, cOsc);
        // la torre: chasis, contrapeso curvo, capó, escape, barandal y la cabina a la izquierda
        bx(up, X, -1.75, 1.25, 1.18, 2.15, -1.35, 1.35, cMaq, { tope: cMaq.clone().multiplyScalar(1.08), fondo: true });
        const NC = 12;
        for (let k = 0; k < NC; k++) {
          const a0 = Math.PI / 2 + Math.PI * k / NC, a1 = Math.PI / 2 + Math.PI * (k + 1) / NC;
          const p0 = [-1.75 + 0.6 * Math.cos(a0), 1.35 * Math.sin(a0)], p1 = [-1.75 + 0.6 * Math.cos(a1), 1.35 * Math.sin(a1)];
          const P = [[p0[0], 1.2, -p0[1]], [p1[0], 1.2, -p1[1]], [p1[0], 2.2, -p1[1]], [p0[0], 2.2, -p0[1]]];
          cara(up, P, cMaq.clone().multiplyScalar(0.82), [Math.cos((a0 + a1) / 2), 0, -Math.sin((a0 + a1) / 2)]);
          cara(up, [[-1.75, 2.2, 0], [p0[0], 2.2, -p0[1]], [p1[0], 2.2, -p1[1]], [-1.75, 2.2, 0]], cMaq.clone().multiplyScalar(0.95), [0, 1, 0]);
        }
        bx(up, X, -1.7, -0.1, 2.15, 2.5, 0.05, 1.3, cMaq.clone().multiplyScalar(0.9), { tope: cMaq.clone().multiplyScalar(0.98) });
        for (let x = -1.5; x < -0.3; x += 0.22) bx(up, X, x, x + 0.1, 2.5, 2.52, 0.2, 1.15, cOsc);
        tubo(up, [-0.9, 2.5, 0.95], [-0.9, 3.25, 0.95], 0.08, 12, cOsc, cOsc);
        for (const x of [-1.6, -0.2]) tubo(up, [x, 2.5, 1.3], [x, 3.1, 1.3], 0.025, 5, cAcero, null);
        tubo(up, [-1.6, 3.1, 1.3], [-0.2, 3.1, 1.3], 0.025, 5, cAcero, null);
        bx(up, X, 0.1, 1.2, 2.15, 3.55, -1.32, -0.35, cMaq.clone().multiplyScalar(1.02), { tope: cMaq.clone().multiplyScalar(1.1) });
        // los vidrios de la cabina y sus marcos
        const gl = upL, d0 = gl.pos.length / 3;
        cara(gl, [[1.21, 2.35, -1.25], [1.21, 2.35, -0.42], [1.21, 3.45, -0.42], [1.21, 3.45, -1.25]], cVidrioO, [1, 0, 0]);
        cara(gl, [[0.2, 2.45, -1.33], [1.1, 2.45, -1.33], [1.1, 3.45, -1.33], [0.2, 3.45, -1.33]], cVidrioO, [0, 0, -1]);
        cara(gl, [[0.2, 2.45, -0.34], [1.1, 2.45, -0.34], [1.1, 3.45, -0.34], [0.2, 3.45, -0.34]], cVidrioO, [0, 0, 1]);
        malla.marcarLuz(gl, d0, 0);
        const d1 = gl.pos.length / 3;
        for (const z of [-1.1, -0.55]) cara(gl, [[1.23, 3.4, z - 0.12], [1.23, 3.4, z + 0.12], [1.23, 3.55, z + 0.12], [1.23, 3.55, z - 0.12]], cFaro, [1, 0, 0]);
        malla.marcarLuz(gl, d1, noche ? 1 : 0);
        // la pluma (pivote en el origen de su grupo), sus cilindros y el brazo, y el cucharón con dientes
        viga(boom, [0, 0], [2.8, 1.45], 0.36, 0.33, 0.3, cMaq);
        viga(boom, [2.8, 1.45], [5.6, 0.25], 0.33, 0.24, 0.28, cMaq);
        for (const s of [-1, 1]) tubo(boom, [0.35, -0.75, s * 0.42], [2.1, 0.75, s * 0.42], 0.1, 10, cAcero, cOsc);
        tubo(boom, [2.4, 1.85, 0], [5.4, 0.9, 0], 0.09, 10, cAcero, cOsc);
        tubo(boom, [0.0, 0, -0.32], [0.0, 0, 0.32], 0.2, 12, cOsc, cOsc);
        viga(stick, [0, 0.7], [0.15, -2.9], 0.26, 0.18, 0.22, cMaq.clone().multiplyScalar(0.96));
        tubo(stick, [0, 0, -0.3], [0, 0, 0.3], 0.16, 12, cOsc, cOsc);
        tubo(stick, [-0.25, 0.55, 0], [-0.05, -2.3, 0], 0.07, 8, cAcero, cOsc);
        const PB = [[0, 0], [0.55, -0.15], [0.95, -0.55], [1.05, -0.95], [0.8, -1.25], [0.35, -1.3]];
        for (let k = 0; k < PB.length - 1; k++) {
          const a = PB[k], b = PB[k + 1], dx = b[0] - a[0], dy = b[1] - a[1];
          cara(buck, [[a[0], a[1], -0.6], [b[0], b[1], -0.6], [b[0], b[1], 0.6], [a[0], a[1], 0.6]], cOsc.clone().lerp(cMaq, 0.4), [dy, -dx, 0]);
        }
        for (const s of [-1, 1]) for (let k = 1; k < PB.length - 1; k++) cara(buck, [[0, 0, s * 0.6], [PB[k][0], PB[k][1], s * 0.6], [PB[k + 1][0], PB[k + 1][1], s * 0.6], [0, 0, s * 0.6]], cOsc.clone().lerp(cMaq, 0.3), [0, 0, s]);
        for (let z = -0.5; z <= 0.51; z += 0.25) bx(buck, X, 0.18, 0.36, -1.42, -1.26, z - 0.06, z + 0.06, cAcero);
        const tierra = malla.nueva(); gema(tierra, [0, 0, 0], 1, 1, 1, 0.3, cTierra.clone().multiplyScalar(1.05));
        return { base, up, upL, boom, stick, buck, tierra };
      };
      // ---- el VOLTEO (x adelante): chasis, seis llantas, cabina con vidrios y faros, tolva con costillas
      const volteoGeo = (cCab) => {
        const a = malla.nueva(), g = malla.nueva(), X = XL;
        bx(a, X, -3.4, 3.4, 0.55, 0.85, -0.5, 0.5, cOsc);
        for (const x of [2.6, -1.5, -2.7]) for (const s of [-1, 1]) {
          tubo(a, [x, 0.5, s * 0.82], [x, 0.5, s * 1.18], 0.5, 16, cLlanta, cOsc);
          tubo(a, [x, 0.5, s * 1.18], [x, 0.5, s * 1.2], 0.22, 10, cMetal, cMetal);
        }
        bx(a, X, 1.6, 3.0, 0.85, 2.75, -1.1, 1.1, cCab, { tope: cCab.clone().multiplyScalar(1.08) });
        bx(a, X, 3.0, 4.1, 0.85, 1.75, -0.95, 0.95, cCab.clone().multiplyScalar(0.95), { tope: cCab.clone().multiplyScalar(1.05) });
        for (const s of [-1, 1]) bx(a, X, 2.0, 3.5, 0.85, 1.05, s * 1.15 - 0.1, s * 1.15 + 0.1, cCab.clone().multiplyScalar(0.8));
        bx(a, X, 4.1, 4.15, 0.95, 1.65, -0.7, 0.7, cOsc);
        bx(a, X, 4.1, 4.3, 0.55, 0.82, -1.1, 1.1, cOsc);
        for (const s of [-1, 1]) tubo(a, [3.0, 2.3, s * 1.1], [3.1, 2.3, s * 1.35], 0.03, 4, cOsc, null);
        const cCaja = cMetal.clone().lerp(tonos.secundario, 0.25).multiplyScalar(1.1);
        bx(a, X, -3.4, 1.4, 0.9, 1.05, -1.22, 1.22, cCaja);
        for (const s of [-1, 1]) {
          bx(a, X, -3.4, 1.4, 1.05, 2.25, s * 1.22 - 0.06, s * 1.22 + 0.06, cCaja, { tope: cCaja.clone().multiplyScalar(0.85) });
          for (let x = -3.1; x < 1.3; x += 0.75) bx(a, X, x, x + 0.1, 1.05, 2.25, s * 1.28 - 0.04, s * 1.28 + 0.04, cCaja.clone().multiplyScalar(0.8));
        }
        bx(a, X, 1.3, 1.4, 1.05, 2.6, -1.22, 1.22, cCaja); bx(a, X, 1.4, 2.25, 2.55, 2.65, -1.15, 1.15, cCaja.clone().multiplyScalar(0.9));
        bx(a, X, -3.48, -3.38, 1.05, 2.2, -1.22, 1.22, cCaja.clone().multiplyScalar(0.85));
        cara(g, [[3.02, 1.85, -0.95], [3.02, 1.85, 0.95], [3.02, 2.6, 0.95], [3.02, 2.6, -0.95]], cVidrioO, [1, 0, 0]);
        for (const s of [-1, 1]) cara(g, [[1.9, 1.85, s * 1.11], [2.85, 1.85, s * 1.11], [2.85, 2.55, s * 1.11], [1.9, 2.55, s * 1.11]], cVidrioO, [0, 0, s]);
        const d0 = g.pos.length / 3;
        for (const s of [-1, 1]) cara(g, [[4.16, 1.2, s * 0.75 - 0.15], [4.16, 1.2, s * 0.75 + 0.15], [4.16, 1.42, s * 0.75 + 0.15], [4.16, 1.42, s * 0.75 - 0.15]], cFaro, [1, 0, 0]);
        malla.marcarLuz(g, 0, 0); malla.marcarLuz(g, d0, noche ? 1 : 0);
        return [a, g];
      };

      return piezas.map((p, np) => {
        const M = metros(1), D = p.d, ph = ((p.semilla * 0.6180339887) % 1) * TAU;
        const r = p.rumbo * Math.PI / 180, fx = Math.cos(r), fy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const TG = clamp(+p.tamano_gente || 1, 1, 2), TM = clamp(+p.tamano_maquinas || 1, 1, 1.6);
        const base0 = (ctx.suelo || ctx.altura)(p.x, p.y);
        const W = (u, v) => [p.x + (-u * fx - v * fy) * M, p.y + (-u * fy + v * fx) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const yaw = (du, dv) => Math.atan2(-du * fy + dv * fx, -du * fx - dv * fy);
        const XW = (x, y, z) => E(x, z, y);
        const cw = (acc, u0, u1, v0, v1, h0, h1, col, op) => bx(acc, XW, u0, u1, h0, h1, v0, v1, col, op);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa, r2) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa, r2 === undefined ? undefined : r2 * M);
        const ruido = (x, y, cel, k) => {
          const fx2 = x / cel, fy2 = y / cel, ix = Math.floor(fx2), iy = Math.floor(fy2), tx = fx2 - ix, ty = fy2 - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const muro = (acc, u0, v0, u1, v1, h0, h1, th, col, tope) => {
          const Lm = Math.hypot(u1 - u0, v1 - v0) || 1, du = (u1 - u0) / Lm, dv = (v1 - v0) / Lm, nu = -dv * th / 2, nv = du * th / 2;
          const c = [[u0 + nu, v0 + nv], [u1 + nu, v1 + nv], [u1 - nu, v1 - nv], [u0 - nu, v0 - nv]], Cc = E((u0 + u1) / 2, (v0 + v1) / 2, (h0 + h1) / 2);
          for (let i = 0; i < 4; i++) {
            const a = c[i], b = c[(i + 1) % 4], V = [E(a[0], a[1], h0), E(b[0], b[1], h0), E(b[0], b[1], h1), E(a[0], a[1], h1)];
            cara(acc, V, col, [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - Cc[j]));
          }
          cara(acc, c.map((a) => E(a[0], a[1], h1)), tope || col, [0, 1, 0]);
        };
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = colf((a + b) / 2, (e + f) / 2, k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const hAt = (u, v, A) => alto(D, u, v, A, ph);
        const out = { id: p.id, p, D, M, W, E, yaw, hAt, noche, r, fx, fy, base0, TG, TM };

        // ================= LA LADERA: una malla de alturas que se recalcula cuando cambia la fase «cortar»
        const VL = D.VL, VC = D.VC, UH = D.UH;
        const uEsc = P0 + D.N * D.rf + (D.N - 1) * BERMA + ACW + 8;
        const US = [], VS = [];
        for (let u = -1.6; u < uEsc; u += 0.6) US.push(u);
        for (let u = uEsc; u < UH; u += 1.5) US.push(u);
        US.push(UH);
        for (let v = -VL; v < -VC - 14; v += 3) VS.push(v);
        for (let v = -VC - 14; v < VC + 16; v += 1.5) VS.push(v);
        for (let v = VC + 16; v < VL; v += 3) VS.push(v);
        VS.push(VL);
        const NU = US.length, NVv = VS.length;
        const gPos = new Float32Array(NU * NVv * 3), gCol = new Float32Array(NU * NVv * 3), gIdx = [];
        for (let j = 0; j < NVv - 1; j++) for (let i = 0; i < NU - 1; i++) { const a = j * NU + i; gIdx.push(a, a + 1, a + NU + 1, a, a + NU + 1, a + NU); }
        const huella = (u, v) => s3((VC + 6 - Math.abs(v)) / 12) > 0.02 && grada(D, u, v) < natural(D, u, v, ph) - 0.3;
        const caja = [];
        for (let j = 0; j < NVv; j++) for (let i = 0; i < NU; i++) if (Math.abs(VS[j]) <= VC + 14 && US[i] <= uEsc + 10) caja.push(j * NU + i);
        const geoT = new THREE.BufferGeometry();
        geoT.setAttribute("position", new THREE.BufferAttribute(gPos, 3)); geoT.setAttribute("color", new THREE.BufferAttribute(gCol, 3));
        geoT.setIndex(new THREE.BufferAttribute(new Uint32Array(gIdx), 1));
        const cT = new THREE.Color(), lUp = sombra(0, 1, 0);
        const terreno = (A, todos) => {
          const lista = todos ? Array.from({ length: NU * NVv }, (_, k) => k) : caja;
          for (const k of lista) {
            const u = US[k % NU], v = VS[Math.floor(k / NU)];
            const h = hAt(u, v, A), nat = natural(D, u, v, ph), corte = nat - h;
            const e = 0.5, dhu = (hAt(u + e, v, A) - hAt(u - e, v, A)) / (2 * e), dhv = (hAt(u, v + e, A) - hAt(u, v - e, A)) / (2 * e);
            const dx = -dhu * fx - dhv * fy, dy = -dhu * fy + dhv * fx, nn = Math.hypot(dx, 1, dy);
            const l0 = sombra(-dx / nn, 1 / nn, dy / nn), l = Math.max(0.35, l0 + 1.3 * (l0 - lUp)) * (1 - 0.2 * clamp((1 - 1 / nn) * 3, 0, 1));
            const yard = u <= 0.2 || (v > VC && h < 0.05);
            if (yard) cT.copy(cGrava).multiplyScalar(0.88 + 0.18 * ruido(u, v, 3, 7));
            else if (corte > 0.15) {
              if (1 / nn < 0.8) cT.copy(cCara).multiplyScalar(0.86 + 0.1 * Math.sin(h * 2.6 + 3 * ruido(u, v, 6, 8)) + 0.08 * ruido(u, v, 1.5, 9));
              else cT.copy(cBerma).multiplyScalar(0.88 + 0.14 * ruido(u, v, 2.2, 10) - 0.06 * (Math.abs(Math.sin(v * 1.7)) < 0.18 ? 1 : 0));
              cT.lerp(cDesm, clamp(1 - corte / 0.6, 0, 1) * 0.5);
            } else if (huella(u, v)) cT.copy(cDesm).multiplyScalar(0.84 + 0.22 * ruido(u, v, 4, 11)).lerp(cTierra, 0.3 * ruido(u, v, 9, 12));
            else cT.copy(cPasto).multiplyScalar(0.8 + 0.24 * ruido(u, v, 13, 13)).lerp(cMonte, 0.6 * s3((ruido(u, v, 5, 14) - 0.45) / 0.2));
            const P = E(u, v, h + 0.03); gPos[k * 3] = P[0]; gPos[k * 3 + 1] = P[1]; gPos[k * 3 + 2] = P[2];
            gCol[k * 3] = cT.r * l; gCol[k * 3 + 1] = cT.g * l; gCol[k * 3 + 2] = cT.b * l;
          }
          geoT.attributes.position.needsUpdate = true; geoT.attributes.color.needsUpdate = true;
        };
        terreno(0, true);
        const matT = malla.material({ desfase: 1, sombra: 0.4, textura: 0.5 });
        const mT = new THREE.Mesh(geoT, matT); mT.frustumCulled = false; mT.renderOrder = 2; scene.add(mT);
        Object.assign(out, { terreno, matT, Aprev: 0 });

        const fijo = malla.nueva(), rayas = malla.nueva(), vidrio = malla.nueva();
        // el canto del bloque de la ladera (lados v = ±VL y fondo u = UH): fijos, fuera del corte
        const canto = (pts) => {
          for (let k = 0; k < pts.length - 1; k++) {
            const [u0, v0] = pts[k], [u1, v1] = pts[k + 1], h0 = hAt(u0, v0, 0), h1 = hAt(u1, v1, 0);
            const Cc = E((u0 + u1) / 2, (v0 + v1) / 2, 0), Ce = E((u0 + u1) / 2 * 0.98 + 0.02 * UH, (v0 + v1) / 2 * 1.02, 0);
            cara(fijo, [E(u0, v0, -2.5), E(u1, v1, -2.5), E(u1, v1, h1 + 0.03), E(u0, v0, h0 + 0.03)], cCanto.clone().multiplyScalar(0.88 + 0.14 * hz(k, 20)), [Ce[0] - Cc[0], 0, Ce[2] - Cc[2]]);
          }
        };
        for (const s of [-1, 1]) canto(US.filter((u) => u >= 0).map((u) => [u, s * VL]));
        canto(VS.map((v) => [UH, v]));

        // ================= LA VÍA, la acera, el muro, el estacionamiento y el templo
        const n = clamp(p.carriles | 0, 2, 4), nA = Math.ceil(n / 2), uR0 = D.uR0, uR1 = D.uR1, uM = D.uM;
        const LANES = []; for (let i = 0; i < n; i++) LANES.push([uR0 - LW * (i + 0.5), i < nA ? 1 : -1]);
        const tonoAsf = (u, v, k) => cAsf.clone().multiplyScalar(0.92 + 0.1 * ruido(u, v, 9, 21) + 0.03 * hz(k, 22));
        losa(fijo, uR1, uR0, -VL, VL, 0.06, LW, 6, tonoAsf);
        losa(fijo, uR0, -0.2, -VL, VL, 0.05, 1.4, 6, (u, v, k) => cAsfE.clone().lerp(cGrava, 0.35).multiplyScalar(0.9 + 0.1 * hz(k, 23)));
        // las rayas: orilla continua, carriles discontinuas, la doble discontinua del reversible (junto al muro)
        const raya = (u, w, v0, v1, paso, llena, col) => {
          for (let v = v0; v < v1; v += paso) losa(rayas, u - w / 2, u + w / 2, v, Math.min(v1, v + paso * llena), 0.09, w, paso, () => col);
        };
        raya(uR0 - 0.2, 0.15, -VL, VL, 12, 1, cRaya); raya(uR1 + 0.2, 0.15, -VL, VL, 12, 1, cRaya);
        for (let i = 1; i < n; i++) {
          const u = uR0 - LW * i;
          if (i === n - 1) { raya(u + 0.16, 0.13, -VL, VL, 6, 0.5, cRayaA); raya(u - 0.16, 0.13, -VL, VL, 6, 0.5, cRayaA); }
          else if (i === nA) { raya(u + 0.14, 0.12, -VL, VL, 12, 1, cRayaA); raya(u - 0.14, 0.12, -VL, VL, 12, 1, cRayaA); }
          else raya(u, 0.13, -VL, VL, 9, 0.4, cRaya);
        }
        // la acera con su bordillo y juntas
        cw(fijo, uR1 - 1.8, uR1, -VL, VL, 0.0, 0.18, cConc, { tope: cConc.clone().multiplyScalar(1.04) });
        cw(fijo, uR1 - 0.18, uR1, -VL, VL, 0.0, 0.2, cConcO);
        for (let v = -VL + 1.5; v < VL; v += 1.5) losa(rayas, uR1 - 1.75, uR1 - 0.2, v, v + 0.05, 0.19, 1.6, 0.05, () => cConcO);
        // el MURO de concreto: zapata, paños con juntas, pilastras, corona
        const MH = clamp(+p.muro_m || 3.5, 1.5, 10);
        cw(fijo, uM - 0.35, uM + 0.35, -VL + 1, VL - 1, 0, 0.25, cConcO);
        cw(fijo, uM - 0.15, uM + 0.15, -VL + 1, VL - 1, 0.25, MH, cMuro, { tope: cMuro.clone().multiplyScalar(1.05) });
        cw(fijo, uM - 0.24, uM + 0.24, -VL + 1, VL - 1, MH, MH + 0.14, cConc);
        for (let v = -VL + 1; v <= VL - 1; v += 5) {
          cw(fijo, uM - 0.3, uM + 0.3, v - 0.28, v + 0.28, 0.25, MH + 0.24, cMuro.clone().multiplyScalar(0.94), { tope: cConc });
          for (const dv of [1.65, 3.35]) if (v + dv < VL - 1) { losa(rayas, uM + 0.155, uM + 0.16, v + dv - 0.03, v + dv + 0.03, 0.3, 0.01, 0.06, () => cConcO); }
        }
        for (let v = -VL + 1; v < VL - 1; v += 1.2) cw(rayas, uM + 0.15, uM + 0.17, v, v + 1.2, 0.25 + 1.1 + 0.04 * Math.sin(v), 0.25 + 1.13 + 0.04 * Math.sin(v), cConcO.clone().multiplyScalar(0.92));
        const LUCES = [], charcos = [];
        // postes de luz de la vía (en la acera, con brazo sobre los carriles)
        for (let v = -VL + 10; v < VL - 5; v += 30) {
          const u = uR1 - 0.6;
          twu(fijo, u, v, 0.18, u, v, 8.2, 0.12, 10, cMetal, cMetal, 0.08);
          twu(fijo, u, v, 8.0, u + 2.4, v, 8.4, 0.05, 6, cMetal, null);
          cw(fijo, u + 2.2, u + 2.9, v - 0.18, v + 0.18, 8.2, 8.42, cOsc);
          LUCES.push([E(u + 2.55, v, 8.15), 0.9]); charcos.push([u + 2.6, v, 0.1, 7]);
        }
        // el ESTACIONAMIENTO: carpeta, cajones, islas, postes y carros
        const PARK = [];
        if (p.estacionamiento) {
          const uP1 = D.uP1, uP0 = uM - 0.35;
          losa(fijo, uP1, uP0, -VL + 2, VL - 2, 0.05, 6, 8, (u, v, k) => cAsf.clone().lerp(tonos.pavimento, 0.12).multiplyScalar(0.92 + 0.08 * ruido(u, v, 11, 31)));
          const filas = [[uP0 - 5.2, uP0, 1], [uP0 - 17.7, uP0 - 12.5, -1], [uP0 - 22.9, uP0 - 17.7, 1], [uP1 + 0.2, uP1 + 5.4, -1]];
          filas.forEach(([a, b, fr], fi) => {
            for (let v = -VL + 8; v < VL - 8; v += 2.6) {
              losa(rayas, a, b, v - 0.06, v + 0.06, 0.08, b - a, 0.12, () => cRaya);
              const isla = Math.abs(((v + VL) % 39) - 1) < 1.4;
              if (isla) { cw(fijo, a + 0.2, b - 0.2, v + 0.15, v + 2.45, 0, 0.18, cConc, { tope: cPasto }); PARK.push([(a + b) / 2, v + 1.3, "arbol"]); continue; }
              if (hz(Math.round(v * 10) + fi * 977, 33) < 0.62) PARK.push([(a + b) / 2 + fr * 0.1 * (hz(v * 3 + fi, 34) - 0.5), v + 1.3, "carro", fr]);
            }
          });
          for (let v = -VL + 20; v < VL - 10; v += 34) for (const u of [uP0 - 15.1, uP1 + 6.0]) {
            twu(fijo, u, v, 0, u, v, 9.5, 0.12, 10, cMetal, cMetal, 0.08);
            for (const s of [-1, 1]) { twu(fijo, u, v, 9.3, u, v + s * 1.4, 9.5, 0.05, 6, cMetal, null); cw(fijo, u - 0.25, u + 0.25, v + s * 1.4 - 0.35, v + s * 1.4 + 0.35, 9.35, 9.55, cOsc); LUCES.push([E(u, v + s * 1.4, 9.3), 0.8]); }
            charcos.push([u, v, 0.08, 8]);
          }
        }
        // el TEMPLO genérico: zócalo, nave con pilastras y banda de vidrio, techo a dos aguas, vestíbulo con marquesina
        const dLuz = [];
        if (p.templo) {
          const u0 = D.uT1, u1 = D.uT1 + TD, TW = Math.min(130, 2 * VL - 30), v0 = -TW / 2, v1 = TW / 2, uN1 = u1 - 14, HN = 16.5;
          cw(fijo, u0 - 2, u1 + 1, v0 - 2, v1 + 2, 0, 0.8, cConc, { tope: cConc.clone().multiplyScalar(1.05) });
          cw(fijo, u0, uN1, v0, v1, 0.8, HN, cMuro.clone().lerp(tonos.muro, 0.4), { tope: cTecho });
          for (let v = v0; v <= v1 + 0.01; v += 6) for (const uu of [u0, uN1]) cw(fijo, uu - 0.45, uu + 0.45, v - 0.45, v + 0.45, 0.8, HN + 0.3, cMuro.clone().multiplyScalar(0.95));
          for (let u = u0 + 6; u < uN1; u += 6) for (const vv of [v0, v1]) cw(fijo, u - 0.45, u + 0.45, vv - 0.45, vv + 0.45, 0.8, HN + 0.3, cMuro.clone().multiplyScalar(0.95));
          const dv0 = vidrio.pos.length / 3;
          for (const vv of [v0 - 0.05, v1 + 0.05]) cara(vidrio, [E(u0 + 1, vv, 12.2), E(uN1 - 1, vv, 12.2), E(uN1 - 1, vv, 14.8), E(u0 + 1, vv, 14.8)], cVidrio, [vv < 0 ? fy : -fy, 0, vv < 0 ? -fx : fx]);
          cara(vidrio, [E(uN1 + 0.05, v0 + 1, 12.2), E(uN1 + 0.05, v1 - 1, 12.2), E(uN1 + 0.05, v1 - 1, 14.8), E(uN1 + 0.05, v0 + 1, 14.8)], cVidrio, [-fx, 0, fy]);
          dLuz.push([dv0, vidrio.pos.length / 3, 1]);
          // el techo: dos aguas con cumbrera a lo largo de v, aleros
          const hc = HN + 3.6, um = (u0 + uN1) / 2;
          for (const [ua, ub, sg] of [[u0 - 0.8, um, 1], [uN1 + 0.8, um, -1]]) {
            cara(fijo, [E(ua, v0 - 0.8, HN), E(ua, v1 + 0.8, HN), E(ub, v1 + 0.8, hc), E(ub, v0 - 0.8, hc)], cTecho.clone().multiplyScalar(sg > 0 ? 0.92 : 1.04), [0, 1, 0]);
            for (let v = v0; v < v1; v += 3) twu(rayas, ua, v, HN + 0.06, ub, v, hc + 0.06, 0.05, 4, cTecho.clone().multiplyScalar(0.8), null);
          }
          for (const vv of [v0 - 0.8, v1 + 0.8]) cara(fijo, [E(u0 - 0.8, vv, HN), E(uN1 + 0.8, vv, HN), E(um, vv, hc), E(um, vv, hc)], cMuro.clone().multiplyScalar(0.9), [vv < 0 ? fy : -fy, 0, vv < 0 ? -fx : fx]);
          for (let k = 0; k < 5; k++) { const vv = v0 + 12 + (TW - 24) * hz(k, 41), uu = u0 + 5 + 8 * hz(k, 42); cw(fijo, uu, uu + 3.5, vv, vv + 2.4, HN + 0.8, HN + 2.4 + hz(k, 43), cMetal); }
          // el vestíbulo de vidrio con parteluces y la marquesina sobre columnas
          const vl0 = -TW * 0.32, vl1 = TW * 0.32;
          cw(fijo, uN1, u1 - 0.3, vl0, vl1, 0.8, 8.2, cMuro.clone().multiplyScalar(0.98), { tope: cConc });
          const dv1 = vidrio.pos.length / 3;
          cara(vidrio, [E(u1 - 0.25, vl0 + 1, 1.0), E(u1 - 0.25, vl1 - 1, 1.0), E(u1 - 0.25, vl1 - 1, 7.4), E(u1 - 0.25, vl0 + 1, 7.4)], cVidrio, [-fx, 0, fy]);
          dLuz.push([dv1, vidrio.pos.length / 3, 1]);
          for (let v = vl0 + 1; v <= vl1 - 0.9; v += 2.5) cw(rayas, u1 - 0.3, u1 - 0.1, v - 0.07, v + 0.07, 1.0, 7.4, cMetal);
          for (const h of [3.6, 7.4]) cw(rayas, u1 - 0.3, u1 - 0.1, vl0 + 1, vl1 - 1, h - 0.07, h + 0.07, cMetal);
          cw(fijo, u1 - 0.5, u1 + 7, -TW * 0.16, TW * 0.16, 6.0, 6.5, cConc, { fondo: true, tope: cConc.clone().multiplyScalar(1.05) });
          for (const vv of [-TW * 0.16 + 0.6, -TW * 0.05, TW * 0.05, TW * 0.16 - 0.6]) twu(fijo, u1 + 6.3, vv, 0.8, u1 + 6.3, vv, 6.0, 0.25, 14, cConc, cConc);
          // gradas de la entrada
          for (let k = 0; k < 3; k++) cw(fijo, u1 + 1 + k * 0.5, u1 + 2.5, -TW * 0.12, TW * 0.12, 0.8 - (k + 1) * 0.26, 0.8 - k * 0.26, cConc);
          charcos.push([u1 + 3, 0, 0.82, 10]);
        }
        // edificios genéricos al fondo
        const NED = p.templo ? 7 : 4;
        for (let k = 0; k < NED; k++) {
          const ue = D.uT1 - 26 - 40 * hz(k, 51) - (k % 2) * 18, ve = -VL + 12 + (2 * VL - 24) * (k + 0.5 * hz(k, 52)) / NED;
          const a = 14 + 10 * hz(k, 53), b = 14 + 8 * hz(k, 54), He = 18 + 38 * hz(k, 55), cE = MUROS[k % MUROS.length].clone().multiplyScalar(0.86 + 0.1 * hz(k, 56));
          cw(fijo, ue - a / 2, ue + a / 2, ve - b / 2, ve + b / 2, 0, He, cE, { tope: cE.clone().multiplyScalar(0.9) });
          cw(fijo, ue - a / 2 - 0.2, ue + a / 2 + 0.2, ve - b / 2 - 0.2, ve + b / 2 + 0.2, He, He + 1.0, cE.clone().multiplyScalar(0.8));
          for (let h = 3.2; h < He - 1.5; h += 3.2) for (let w = -b / 2 + 1; w < b / 2 - 1.2; w += 2.4) {
            const lit = hz(k * 997 + Math.round(h * 10) + Math.round(w * 7), 57) < 0.55 ? 1 : 0, c = lit && noche ? cVidrio : cVidrioO, q0 = vidrio.pos.length / 3;
            cara(vidrio, [E(ue + a / 2 + 0.03, ve + w, h - 1.0), E(ue + a / 2 + 0.03, ve + w + 1.4, h - 1.0), E(ue + a / 2 + 0.03, ve + w + 1.4, h + 0.2), E(ue + a / 2 + 0.03, ve + w, h + 0.2)], c, [-fx, 0, fy]);
            dLuz.push([q0, vidrio.pos.length / 3, lit]);
          }
        }
        // ================= LA OBRA: barreras, patio con torre de luz, conos
        const vg = VC + 8;
        for (let v = -VC - 12; v < VL - 3; v += 2.0) {
          if (Math.abs(v - vg) < 6) continue;
          const c = (Math.round((v + VC) / 2) % 2) ? cMal : cBlanco, u = -0.9;
          cw(fijo, u - 0.3, u + 0.3, v + 0.05, v + 1.9, 0.05, 0.4, c, { tope: c.clone().multiplyScalar(0.95) });
          cw(fijo, u - 0.17, u + 0.17, v + 0.08, v + 1.87, 0.4, 0.92, c);
          cw(fijo, u - 0.2, u + 0.2, v + 0.08, v + 1.87, 0.92, 1.0, c.clone().multiplyScalar(0.92));
        }
        // la torre de luz del patio (mástil, panel de cuatro lámparas, remolque)
        {
          const ut = 3.2, vt = VC + 34;
          cw(fijo, ut - 1.0, ut + 1.0, vt - 1.6, vt + 1.6, 0.4, 1.4, cMaq.clone().multiplyScalar(0.9), { tope: cMaq });
          for (const s of [-1, 1]) twu(fijo, ut + s * 1.05, vt, 0.45, ut + s * 1.25, vt, 0.45, 0.42, 12, cLlanta, cOsc);
          twu(fijo, ut, vt, 1.4, ut, vt, 8.5, 0.09, 10, cMetal, cMetal, 0.06);
          cw(fijo, ut - 0.15, ut + 0.15, vt - 1.1, vt + 1.1, 8.4, 9.4, cOsc);
          for (const dv of [-0.55, 0.55]) for (const h of [8.65, 9.15]) { LUCES.push([E(ut - 0.25, vt + dv, h), 1.2]); }
          charcos.push([ut - 4, vt - 2, 0.1, 14]);
        }
        // conos: alrededor de la boca del patio, junto a los agentes y a lo largo de la orilla
        const NCO = clamp(p.conos | 0, 0, 40), CONOS = [];
        const nAg = clamp(p.agentes | 0, 0, 4);
        const AG = [[uR0 - 1.0, vg - 12, 0, -1], [uR1 + 1.0, vg + 12, 0, 1], [(uR0 + uR1) / 2 + LW * 0.5, vg, -1, 0], [uR0 - 1.0, vg - 40, 0, -1]].slice(0, nAg);
        for (let k = 0; k < 7; k++) CONOS.push([uR0 - 0.5 - 0.12 * k, vg - 9 + 3 * k]);
        AG.forEach(([u, v, du, dv]) => { for (const [a, b] of [[0.9, 1.2], [-0.9, 1.2], [0, 2.2]]) CONOS.push([u + a, v + b * (dv || 1)]); });
        for (let v = vg - 14; CONOS.length < NCO && v > -VL + 6; v -= 6) CONOS.push([uR0 - 0.5, v]);
        CONOS.length = Math.min(CONOS.length, NCO);
        for (const [u, v] of CONOS) {
          cw(fijo, u - 0.22, u + 0.22, v - 0.22, v + 0.22, 0.06, 0.1, cOsc);
          twu(fijo, u, v, 0.1, u, v, 0.4, 0.17, 12, cMal, null, 0.11);
          twu(fijo, u, v, 0.4, u, v, 0.52, 0.11, 12, cBlanco, null, 0.08);
          twu(fijo, u, v, 0.52, u, v, 0.75, 0.08, 12, cMal, cMal, 0.02);
        }
        out.CONOS = CONOS;
        malla.poner(fijo, malla.material({ desfase: 2, textura: 0.35 }), 2);
        malla.poner(rayas, malla.material({ desfase: 4 }), 3);
        const matV = malla.material({ desfase: 3, luz: true });
        if (vidrio.pos.length) {
          malla.marcarLuz(vidrio, 0, 0);
          for (const [a, b, lit] of dLuz) for (let k = a; k < b; k++) vidrio.luz[k] = noche && lit ? 1 : 0;
          malla.encender(matV, noche ? 1 : 0);
          malla.poner(vidrio, matV, 3);
        }

        // ================= los árboles: monte genérico fuera de la huella del corte (lo de adentro ya se retiró)
        const ARB = [];
        for (let k = 0; k < 900 && ARB.length < 220; k++) {
          const u = 3 + (UH - 6) * hz(k, 60), v = -VL + 4 + (2 * VL - 8) * hz(k, 61);
          if (huella(u, v) || Math.abs(v - VC - 30) < 18 && u < P0 + 8) continue;
          if (ruido(u, v, 14, 62) < 0.38 && hz(k, 63) < 0.6) continue;
          ARB.push([u, v, 0.8 + 0.6 * hz(k, 64)]);
        }
        PARK.forEach((q) => { if (q[2] === "arbol") ARB.push([q[0], q[1], 0.7, true]); });
        out.ARB = ARB;
        out.flA = ARB.length ? ctx.flota("arbol", ARB.length, { tamano: 1.2, lev: 0.04, orden: 5, semilla: (p.semilla * 3 + 1) % 97, pieza: p.id }) : null;
        const PC = PARK.filter((q) => q[2] === "carro");
        out.PC = PC;
        out.flPC = PC.length ? ctx.flota("carro", PC.length, { tamano: 1, lev: 0.05, orden: 5, semilla: (p.semilla * 5 + 2) % 97, pieza: p.id }) : null;

        // ================= las máquinas
        const NE = clamp(p.excavadoras | 0, 1, Math.min(4, D.N)), NVo = clamp(p.volteos | 0, 0, 4);
        const matMov = malla.material(), matLuz = malla.material({ luz: true }); malla.encender(matLuz, noche ? 1 : 0);
        const mk = (geo, mat, par, orden) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = orden || 4; par.add(m); return m; };
        const EXG = excavadoraGeo(), geoE = {};
        for (const k of Object.keys(EXG)) geoE[k] = malla.geometria(EXG[k]);
        out.exc = [];
        for (let j = 0; j < NE; j++) {
          const g = new THREE.Group(); g.scale.setScalar(M * TM); scene.add(g);
          mk(geoE.base, matMov, g);
          const gU = new THREE.Group(); g.add(gU); mk(geoE.up, matMov, gU); mk(geoE.upL, matLuz, gU);
          const gB = new THREE.Group(); gB.position.set(1.15, 1.85, 0.35); gU.add(gB); mk(geoE.boom, matMov, gB);
          const gS = new THREE.Group(); gS.position.set(5.6, 0.25, 0); gB.add(gS); mk(geoE.stick, matMov, gS);
          const gK = new THREE.Group(); gK.position.set(0.15, -2.9, 0); gS.add(gK); mk(geoE.buck, matMov, gK);
          const tierra = mk(geoE.tierra, matMov, gK); tierra.position.set(0.55, -0.75, 0);
          // con `carga_s`, la del pie vacía el cucharón (q ≈ 0.52) justo en ese segundo, sobre el volteo que carga
          const per = 10.5 + 2 * hz(j, 70), phE = j === 0 && p.carga_s !== null && p.carga_s !== undefined ? (((0.52 - p.carga_s / per) % 1) + 1) % 1 : hz(j, 71);
          out.exc.push({ g, gU, gB, gS, gK, tierra, j, per, ph: phE, park: [9.5 - 2.2 * j, VC + 16 + 7 * TM * j] });
        }
        out.vol = [];
        for (let i = 0; i < NVo; i++) {
          const [a, gl] = volteoGeo(CABS[(i + Math.floor(hz(2, 72) * CABS.length)) % CABS.length]);
          const g = new THREE.Group(); g.scale.setScalar(M * TM); scene.add(g);
          mk(malla.geometria(a), matMov, g); mk(malla.geometria(gl), matLuz, g);
          const tl = malla.nueva(); gema(tl, [0, 0, 0], 1, 1, 1, 0.7, cTierra);
          const carga = mk(malla.geometria(tl), matMov, g); carga.position.set(-1.0, 1.95, 0);
          // con `carga_s`, el volteo 1 está a media carga en ese segundo (los demás guardan su desfase)
          const corre = p.carga_s !== null && p.carga_s !== undefined ? (TI + TCG / 2 - p.carga_s) / PERV : 0;
          out.vol.push({ g, carga, carril: carrilVolteo(i, TM), ph: (i >> 1) * 0.5 + (i % 2) * 0.23 + corre, park: [carrilVolteo(i, TM), VC + 44 + 9 * TM * (i >> 1)] });
        }
        out.polvo = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 520, "polvo") : null;

        // ================= la gente: obreros (albañil) y agentes de tránsito (policía), de la biblioteca si `personajes`
        const OB = [["de_pie", "fe", 1.0, 4, 0, -1], ["rastrillar", "fe", P0 - 1.0, 15, 1, 0], ["hablar", "pa", 4.0, 30, 1, 0.2], ["de_pie", "pa", 5.3, 30.6, -1, -0.3],
          ["caminar", "or", -0.2, 0, 0, 1], ["de_pie", "be", 0, 18, -1, -0.3], ["de_pie", "pa", 0.0, 8, -1, 0], ["cargar", "pa", 7.5, 24, 0, -1],
          ["cuclillas", "fe", P0 - 0.9, 21, 1, 0], ["rastrillar", "be", 0, 26, 0, 1]].slice(0, clamp(p.obreros | 0, 0, 10));
        out.OB = OB; out.AG = AG;
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), C("costa", "agua").multiplyScalar(0.85), tonos.secundario.clone()];
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const opO = { tamano: 1.25 * TG, orden: 6, semilla: p.semilla % 991, pieza: p.id, color: (i) => camisas[(i + p.semilla) % camisas.length],
          pose: (i) => (OB[i][0] === "cuclillas" ? { nombre: "cuclillas", alto: 0.15 } : OB[i][0]) };
        out.flO = OB.length ? (PJ ? MAQ.GENTE.flota(ctx, () => "albanil", OB.length, opO) : ctx.flota("persona", OB.length, opO)) : null;
        const opA = { tamano: 1.25 * TG, orden: 6, semilla: (p.semilla + 7) % 991, pieza: p.id, color: () => tonos.asfalto.clone().lerp(C("costa", "agua"), 0.35), pose: () => (PJ ? "vigilar" : "de_pie") };
        out.flAg = AG.length ? (PJ ? MAQ.GENTE.flota(ctx, () => "policia", AG.length, opA) : ctx.flota("persona", AG.length, opA)) : null;

        // ================= el tránsito por turnos (seek puro: hora de entrada + ventana de alto de su sentido)
        const NVH = clamp(p.vehiculos | 0, 0, 20), V = 8.5, TC = 28, RJ = 11, LR = 2 * VL;
        const Hd = NVH ? Math.max(2.4, n * LR / (V * NVH)) : 0, NI = NVH ? Math.ceil((LR / V + RJ + 10) / Hd) + 2 : 0;
        Object.assign(out, { LANES, V, TC, RJ, LR, Hd, NI, vg });
        out.flCar = NVH ? ctx.flota("carro", n * NI, { tamano: 1, lev: 0.06, orden: 6, luces: noche, semilla: p.semilla % 997, pieza: p.id }) : null;
        out.flCam = NVH ? ctx.flota("camion", n * NI, { tamano: 1, lev: 0.06, orden: 6, luces: noche, semilla: (p.semilla + 3) % 997, pieza: p.id }) : null;

        // ================= el PLAN: el puente curvo en raya discontinua y tenue, tramo a tramo
        const NSG = 14, cintas = [], uC = D.uC, R = D.R, th = D.th, vA = D.vA, hb = D.hb;
        const arco = (f, off) => { const a = th * f, u = uC + R * (1 - Math.cos(a)), v = vA + R * Math.sin(a), nu = Math.cos(a), nv = -Math.sin(a); return [u + nu * off, v + nv * off]; };
        const zDeck = (f) => 0.6 + (hb - 0.6) * s3(f);
        const pegarSeg = (f0, f1, off, dz) => {
          const pts = [];
          for (let k = 0; k <= 6; k++) { const f = f0 + (f1 - f0) * k / 6, [u, v] = arco(f, off), [x, y] = W(u, v); pts.push([x, y, undefined, false, (zDeck(f) + dz) * M]); }
          return ctx.pegar(pts, 1.5 * M, 0);
        };
        const colPlan = COL.acento;
        for (let sgi = 0; sgi < NSG; sgi++) {
          const f0 = sgi / NSG, f1 = (sgi + 1) / NSG, grp = [];
          for (const [off, dz, px] of [[-4.5, 1.1, 2.2], [4.5, 1.1, 2.2], [-4.5, 0, 3.2], [4.5, 0, 3.2], [-3.5, -1.3, 2.0], [3.5, -1.3, 2.0]]) grp.push(ctx.cinta(pegarSeg(f0, f1, off, dz), colPlan, px, 0, 8, { raya: 2.4 * M }));
          // la pila de este tramo (si el tablero va sobre el suelo)
          const fm = (f0 + f1) / 2, [um, vm] = arco(fm, 0), z0 = Math.max(0, hAt(um, vm, 1)), z1 = zDeck(fm) - 1.3;
          if (sgi % 3 === 1 && z1 - z0 > 1.2) for (const off of [-2.5, 2.5]) {
            const [uu, vv] = arco(fm, off), [x, y] = W(uu, vv);
            grp.push(ctx.cinta(ctx.pegar([[x, y, undefined, false, z0 * M], [x, y, undefined, false, z1 * M]], 0.5 * M, 0), colPlan, 2.4, 0, 8, { raya: 1.2 * M }));
          }
          cintas.push(grp);
        }
        out.plan = cintas;

        // ================= las luces de noche: charcos y puntos
        const charco = malla.nueva();
        if (noche) for (const [u, v, h, Rr] of charcos) {
          const nn = 22, q = charco.pos.length / 3, nucleo = cLuz.clone().multiplyScalar(0.16);
          const Cc = E(u, v, h); charco.pos.push(Cc[0], Cc[1], Cc[2]); charco.col.push(nucleo.r, nucleo.g, nucleo.b);
          for (let i = 0; i < nn; i++) { const a = TAU * i / nn, P = E(u + Rr * Math.cos(a), v + Rr * Math.sin(a), h); charco.pos.push(P[0], P[1], P[2]); charco.col.push(0, 0, 0); }
          for (let i = 0; i < nn; i++) charco.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % nn));
        }
        if (noche && charco.pos.length) { const mC = new THREE.Mesh(malla.geometria(charco), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC); }
        const NL = Math.max(1, LUCES.length);
        const gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        LUCES.forEach(([P, a], j) => { posP.set(P, j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = 0; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(3.0 * uTam * uPx / max(1e-3, -mv.z), 2.0, 64.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 s = mix(cA * 12.92, 1.055 * pow(max(cA, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, cA));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        Object.assign(out, { matP, mats: [matT, matMov, matV] });
        out.pub = { D, W, E, hAt: (u, v) => hAt(u, v, out.C || 0), lanes: LANES, vg, C: 0, P: 0 };
        MAQ.LADERAACCESO.piezas[p.id] = out.pub;
        return out;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx, PI = Math.PI;
      const fr = (x) => ((x % 1) + 1) % 1;
      const AN = MAQ.ANIMAR, viaje = (x) => (AN && AN.entraSale ? AN.entraSale(x) : s3(x));
      const ang = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
      for (const s of lista) {
        const p = s.p, D = s.D, M = s.M;
        // ---- las fases: el evento manda; si no, el segundo propio; si no, el estado
        const fase = (nom, t0, dur, f0) => (ctx.faseEscrita && ctx.faseEscrita(s.id, nom)) ? clamp(+ctx.fase(s.id, nom) || 0, 0, 1)
          : (t0 !== null && t0 !== undefined ? clamp((t - t0) / Math.max(0.1, dur), 0, 1) : clamp(+f0 || 0, 0, 1));
        const A = fase("cortar", p.cortar_s, p.cortar_dur, p.avance), P = fase("plan", p.plan_s, p.plan_dur, p.plan);
        s.C = A; s.pub.C = A; s.pub.P = P;
        // ---- el resalte: la ladera toma el acento
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        if (s.matT.uniforms.cTinte) { s.matT.uniforms.cTinte.value.copy(ctx.tonos.acento); s.matT.uniforms.uTinte.value = 0.25 * clamp(kb, 0, 1); }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        if (Math.abs(A - s.Aprev) > 1e-6) { s.terreno(A, false); s.Aprev = A; }
        const relieve = (x, y) => ((ctx.altura(x, y) - s.base0) / M);
        const polvo = s.polvo; if (polvo) polvo.limpiar();
        const nubePolvo = (u, v, h, tr, dur, radio, altoP, cuantas, sem, k) => {
          if (!polvo || k <= 0.01) return;
          const [x, y] = s.W(u, v);
          polvo.rafaga(tr, { x, y, lev: h - relieve(x, y), radio_m: radio, alto_m: altoP, dur, cuantas, semilla: sem, k: k * (s.noche ? 0.35 : 1) });
        };
        // ---- el frente y el trabajo
        const L = MAQ.LADERAACCESO, TM = s.TM;
        const vf = L.frente(D, A), w = L.trabajo(A, !!p.trabajar_al_final), wP = s3(A / 0.05);
        const vfC = clamp(vf, -D.VC + 4, D.VC + 4);
        // ---- las excavadoras: cavan el frente, giran, vacían y vuelven
        const vE0 = vfC + 6;
        const vCarga = vE0 + 9.5 * TM;
        s.exc.forEach((ex) => {
          const j = ex.j, uW = L.excU(D, j, TM), vW = vfC + 6 + 3.5 * j;
          const u = ex.park[0] + (uW - ex.park[0]) * wP, v = ex.park[1] + (vW - ex.park[1]) * wP;
          const h = s.hAt(u, v, A), hf = s.hAt(u, v - 2 * TM, A), hb = s.hAt(u, v + 2 * TM, A);
          const Pp = s.E(u, v, Math.max(h, (hf + hb) / 2) + 0.02);
          ex.g.position.set(Pp[0], Pp[1], Pp[2]);
          const yM = s.yaw(0, -1);
          ex.g.rotation.set(0, yM, 0);
          ex.g.rotateZ(Math.atan2(hf - hb, 4 * TM) * 0.6);
          // a dónde vacía: el volteo (nivel 0) o ladera abajo (los de arriba)
          const yT = j === 0 ? s.yaw(4.0 - u, vCarga - v) : s.yaw(-1, 0.25);
          const th = ang(yT - yM);
          const q = fr(t / ex.per + ex.ph), seg = (a, b2) => s3((q - a) / (b2 - a));
          let sw = 0, al = -0.2, be = 0.55, ga = 0.3, carga = 0;
          if (q < 0.3) { const k = seg(0, 0.3); al = -0.2 + 0.12 * k; be = 0.55 - 1.15 * k; ga = 0.3 - 1.5 * k; carga = s3((k - 0.4) / 0.5); }
          else if (q < 0.45) { const k = seg(0.3, 0.45); sw = th * k; al = -0.08 + 0.45 * k; be = -0.6 + 0.35 * k; ga = -1.2; carga = 1; }
          else if (q < 0.6) { const k = seg(0.45, 0.6); sw = th; al = 0.37; be = -0.25 + 0.45 * k; ga = -1.2 + 2.1 * k; carga = 1 - s3((k - 0.25) / 0.45); }
          else if (q < 0.82) { const k = seg(0.6, 0.82); sw = th * (1 - k); al = 0.37 - 0.57 * k; be = 0.2 + 0.35 * k; ga = 0.9 - 0.6 * k; }
          ex.gU.rotation.set(0, sw * w, 0);
          ex.gB.rotation.set(0, 0, (-0.05 + (al + 0.05) * w));
          ex.gS.rotation.set(0, 0, 0.2 + (be - 0.2) * w);
          ex.gK.rotation.set(0, 0, 0.3 + (ga - 0.3) * w);
          const kc = carga * w;
          ex.tierra.scale.set(0.45 * kc + 1e-4, 0.4 * kc + 1e-4, 0.5 * kc + 1e-4);
          // polvo: al cavar (en el frente) y al vaciar (donde cae)
          const tDig = q * ex.per, tDump = (q - 0.47) * ex.per;
          nubePolvo(u + (j === 0 ? 1 : 0), v - 7 * TM, h, tDig, 0.32 * ex.per, 2.2 * TM, 1.6 * TM, 26, ex.j * 31 + 3 + Math.floor(t / ex.per), w * (0.4 + 0.5 * p.polvo));
          if (j === 0) nubePolvo(4.0, vCarga, 2.2 * TM, tDump, 2.4, 1.8 * TM, 1.6 * TM, 22, ex.j * 31 + 7 + Math.floor(t / ex.per), w * (0.35 + 0.5 * p.polvo));
          else nubePolvo(u - 4 * TM, v - 1, Math.max(0, h - D.hb * 0.6), tDump, 3.2, 3.2 * TM, 2.4 * TM, 30, ex.j * 31 + 9 + Math.floor(t / ex.per), w * (0.4 + 0.6 * p.polvo));
        });
        // ---- los volteos: entran de reversa desde el patio, cargan junto a la excavadora y salen
        const TI = L.TI, TCg = L.TCG, PER = L.PERV, vEnd = D.VL + 8 * TM;
        s.vol.forEach((vo, i) => {
          const tc = fr(t / PER + vo.ph) * PER;
          let v, carga = 0, mov = 0;
          if (tc < TI) { const k = viaje(tc / TI); v = vEnd + (vCarga - vEnd) * k; mov = 1 - Math.abs(2 * tc / TI - 1); }
          else if (tc < TI + TCg) { v = vCarga; carga = s3((tc - TI - 0.8) / (TCg - 1.8)); }
          else if (tc < 2 * TI + TCg) { const k = viaje((tc - TI - TCg) / TI); v = vCarga + (vEnd - vCarga) * k; carga = 1; mov = 1 - Math.abs(2 * (tc - TI - TCg) / TI - 1); }
          else { v = vEnd + 20; }
          let u = vo.carril;
          u = vo.park[0] + (u - vo.park[0]) * w; v = vo.park[1] + (v - vo.park[1]) * w;
          const fuera = v > D.VL - 2;
          const Pp = s.E(u, v, s.hAt(u, v, A) + 0.03);
          vo.g.position.set(Pp[0], Pp[1], Pp[2]); vo.g.rotation.set(0, s.yaw(0, 1), 0);
          vo.g.scale.setScalar(fuera ? 1e-4 : M * TM);
          const kc = carga * w;
          vo.carga.scale.set(2.2 * kc + 1e-4, 0.8 * kc + 1e-4, 1.1 * kc + 1e-4);
          if (!fuera) nubePolvo(u, v - 3.5 * TM, 0, fr(t / 1.4 + i * 0.37) * 1.4, 1.4, 2.0, 1.4, 14, i * 53 + Math.floor(t / 1.4), mov * w * (0.4 + 0.6 * p.polvo));
        });
        // ---- el polvo que baja la visibilidad en el sector (sobre la vía, junto al frente)
        if (p.polvo > 0) for (let k = 0; k < 4; k++) {
          const per = 7 + k, tr = fr((t + 1.9 * k) / per) * per;
          nubePolvo(-3 - 3 * (k % 2), vfC + 4 + 12 * k, 0, tr, per, 9 + 3 * (k % 2), 5, 40, k * 17 + 5 * Math.floor((t + 1.9 * k) / per), 0.55 * p.polvo * (0.3 + 0.7 * w));
        }
        if (polvo) polvo.listo();
        // ---- los árboles y los carros estacionados
        if (s.flA) { s.ARB.forEach(([u, v, sc, plano], i) => { const [x, y] = s.W(u, v); s.flA.poner(i, x, y, 1, 0, sc, 0, 0, { z: s.base0 + (plano ? 0.18 : s.hAt(u, v, A)) * M }); }); s.flA.listo(); }
        if (s.flPC) { s.PC.forEach(([u, v, , frr], i) => { const [x, y] = s.W(u, v); const dd = frr > 0 ? [-s.fx, -s.fy] : [s.fx, s.fy]; s.flPC.poner(i, x, y, dd[0], dd[1], 1, 0); }); s.flPC.listo(); }
        // ---- los obreros: junto al frente (fe), en la berma (be), en el patio (pa) o por la orilla (or)
        if (s.flO) {
          s.OB.forEach((o, i) => {
            const [pose, zona, u0, v0, du0, dv0] = o;
            let u = u0, v, du = du0, dv = dv0, vel = 0;
            if (zona === "fe") v = vE0 + v0 * wP + (D.VC + 20 + v0) * (1 - wP);
            else if (zona === "be") { u = L.nivelU(D, 1) + 0.6; v = vE0 + v0 * wP + (D.VC + 26) * (1 - wP); if (D.N < 2 || wP < 0.5) { u = 6.5; v = D.VC + 26 + v0 * 0.2; } }
            else if (zona === "pa") v = D.VC + v0;
            else {
              const va = D.VC + 18, vb = vfC + 2, Lc = Math.max(4, Math.abs(va - vb)), per = 2 * Lc / 1.1 + 6, q = fr(t / per + i * 0.29), ida = q < 0.5;
              const qq = clamp(((ida ? q : q - 0.5) - 0.03) / 0.44, 0, 1);
              v = ida ? va + (vb - va) * qq : vb + (va - vb) * qq; du = 0; dv = Math.sign(vb - va) * (ida ? 1 : -1); vel = qq > 0 && qq < 1 ? 1.1 : 0;
            }
            const nn = Math.hypot(du, dv) || 1, [x, y] = s.W(u, v), wx = (-du * s.fx - dv * s.fy) / nn, wy = (-du * s.fy + dv * s.fx) / nn;
            s.flO.poner(i, x, y, wx, wy, 1, 0, vel, { z: s.base0 + Math.max(0, s.hAt(u, v, A)) * M + 0.02 * M });
          });
          s.flO.listo();
        }
        // ---- los agentes: miran al sentido que detienen
        const tc0 = fr(t / s.TC) * s.TC, rojoMas = tc0 < s.RJ, rojoMenos = tc0 >= 14 && tc0 < 14 + s.RJ;
        if (s.flAg) {
          s.AG.forEach(([u, v, du, dv], i) => {
            let a = dv;
            if (i === 2) a = rojoMas ? -1 : rojoMenos ? 1 : 0;
            const ddu = i === 2 && a === 0 ? -1 : du, ddv = i === 2 ? a : dv;
            const [x, y] = s.W(u, v), nn = Math.hypot(ddu, ddv) || 1;
            s.flAg.poner(i, x, y, (-ddu * s.fx - ddv * s.fy) / nn, (-ddu * s.fy + ddv * s.fx) / nn, 1, 0, 0);
          });
          s.flAg.listo();
        }
        // ---- el tránsito: cada sentido se detiene por turnos ante los agentes y se forma la fila
        if (s.flCar) {
          const V = s.V, Hd = s.Hd, NI = s.NI, LR = s.LR, usado = new Uint8Array(s.LANES.length * NI * 2);
          s.LANES.forEach(([u, d], l) => {
            const off = d > 0 ? 0 : 14, Xs = d > 0 ? s.vg - 14 + D.VL : D.VL - (s.vg + 14), phl = 1.7 * l + 0.9 * hz0(l);
            const nHi = Math.floor((t - phl) / Hd), nLo = nHi - NI + 1;
            let sPrev = Infinity;
            for (let nn = nLo; nn <= nHi; nn++) {
              const te = nn * Hd + phl, tx = te + Xs / V, wv = Math.floor((tx - off) / s.TC), tr0 = off + wv * s.TC;
              const rank = Math.floor((tx - tr0) / Hd);
              let r = tr0 + s.RJ + rank * 1.6, sv, frn = 0;
              if (tx - tr0 < s.RJ + rank * 1.6 + 2.5 && tx >= tr0) {
                const qs = Xs - rank * 7, ta = te + qs / V, tb = 2.4, tb0 = ta - tb / 2; r = Math.max(r, tb0 + tb);
                if (t < tb0) sv = V * (t - te);
                else if (t < tb0 + tb) { const dd = t - tb0; sv = qs - V * tb / 2 + V * dd - V * dd * dd / (2 * tb); frn = 1; }
                else if (t < r) { sv = qs; frn = 1; }
                else { const dd = t - r, ta2 = 3; sv = dd < ta2 ? qs + V * dd * dd / (2 * ta2) : qs + V * ta2 / 2 + V * (dd - ta2); }
              } else sv = V * (t - te);
              if (sv > sPrev - 7) { sv = sPrev - 7; frn = 1; }
              sPrev = sv;
              if (sv < 0 || sv > LR) continue;
              const v = d > 0 ? -D.VL + sv : D.VL - sv, [x, y] = s.W(u, v);
              const wx = -d * s.fy, wy = d * s.fx;
              const cam = hz0(nn * 7 + l * 13 + 5) < 0.14, fl = cam ? s.flCam : s.flCar, slot = l * NI + (((nn % NI) + NI) % NI);
              fl.poner(slot, x, y, wx, wy, 1, frn, V);
              usado[slot * 2 + (cam ? 1 : 0)] = 1;
            }
          });
          for (let k = 0; k < s.LANES.length * NI; k++) {
            if (!usado[k * 2]) s.flCar.poner(k, s.p.x, s.p.y, 1, 0, 0);
            if (!usado[k * 2 + 1]) s.flCam.poner(k, s.p.x, s.p.y, 1, 0, 0);
          }
          s.flCar.listo(); s.flCam.listo();
        }
        // ---- el plan del puente: tramo a tramo, discontinuo y tenue (nunca sólido)
        const NSG = s.plan.length;
        s.plan.forEach((grp, k) => { const a = 0.5 * s3(P * NSG - k) * (1 + 0.4 * kb); for (const c of grp) c.mat.uniforms.uAlfa.value = a; });
      }
      function s3(x) { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); }
      function hz0(i) { return ctx.hash(i, 91); }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
