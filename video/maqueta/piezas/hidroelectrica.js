// Pieza «hidroelectrica» (ficha: hidroelectrica.json; reglas: scripts/maqueta_tipos/hidroelectrica.py): el CORTE genérico
// de una central de embalse con túnel largo (esquema, no a escala, sin lugar real: ninguna medida, marca ni rótulo).
// Centrada en `lugar` y orientada por `rumbo` (u: el camino del agua, del embalse a la sierra, a la casa de máquinas y al
// río; v: a su izquierda; la CARA DEL CORTE es v = V0, la del frente). METROS × `tamano`; z = altura sobre el suelo.
// - EL EMBALSE: una cuenca con su lago, cerrada atrás por una PRESA de enrocamiento en la garganta (cresta con camino y
//   pretiles, roca suelta en los taludes) y abajo de ella el río que sigue. En el corte, el lago se ve de lado.
// - LA BOCATOMA: una torre genérica en el agua, con su compuerta abajo y un puente al camino de tierra por la falda.
// - EL TÚNEL DE ADUCCIÓN, largo, por dentro de la sierra: en el corte, el revestimiento y el agua que corre en pulsos.
//   La CHIMENEA DE EQUILIBRIO: el pozo que sube del túnel (con el agua que oscila adentro) y su tanque arriba.
// - LA TUBERÍA por la ladera sobre silletas y anclajes, que dobla en el valle y se reparte en N ramales.
// - LA CASA DE MÁQUINAS junto al río: con `corte`, sin la pared del frente ni medio techo, se ven las N unidades (caracol,
//   generador con costillas, excitatriz que gira), los tableros, el puente grúa; abajo, la DESCARGA de cada unidad a un
//   canal que corre al RÍO. Sin `corte`, cerrada (ventanales y techo).
// - LA SUBESTACIÓN (opcional): patio de grava cercado, transformadores, pórticos, barras e interruptores, y la SALIDA DE
//   LÍNEA en torres de celosía.
// - CON VIDA: el agua corre (túnel, tubería, ramales, descarga, río, aguas abajo de la presa), las excitatrices giran (con
//   un «turbinar» encima, cada una espera a su fase «unidad-N» y gira con el ángulo «giro-N» del evento: m489), el
//   nivel de la chimenea sube y baja un poco, vehículos por los caminos y gente que pasa por el del valle (sin rol). De
//   noche: ventanales, lámparas de la casa, la subestación, la bocatoma y el portal, faros.
// Seek puro (todo de t; el azar fijo es ctx.hash). Sin colores escritos; sin texto. La misma cuenta del relieve vive en
// hidroelectrica.py (`alto`, `u_acceso`, `portal`).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const RE_FASE = /^(unidad-\d+|giro-\d+|entrar|equilibrio|caer|girar|generar)$/;   // lo que escribe «turbinar» (ctx.fase)
  const U0 = -220, U1 = 240, V0 = -80, V1 = 110, UC = 10, VC = 15;
  const ZW = 66, ZV = 10, ZB = 34, PEAK = 140, ZD = 71;
  const DAM_U0 = -182, DAM_U1 = -108, DAM_V = 52, DAM_CW = 4, DAM_S = 0.9;
  const RU = 214, RW = 9, CMU0 = 138, UB = -96, VBK = -70, UCH = 80, VP = -72, UPB = 132, ZR = 74, RD_U = 126, RD_V = -44;
  const CV0 = -76, CV1 = -56, FZ = ZV + 0.5, HCM = 16;        // la casa de máquinas (v) y su piso
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const largoCasa = (n) => 8 + 6.5 * n;
  const alto = (u, v, ph) => {
    const low = ZB + (ZV - ZB) * liso(45, 125, u);
    const s = liso(-112, -30, u) * (1 - liso(45, 125, u));
    const mod = 0.88 + 0.08 * Math.sin(v / 29 + ph) + 0.04 * Math.sin(v / 11 + 2 * ph) + 0.03 * Math.sin(u / 13 + ph);
    let h = low + (PEAK - low) * s * mod;
    const gap = liso(-184, -170, u) * (1 - liso(-118, -104, u)), rimU = liso(10, -20, u);
    h = Math.max(h, low + 70 * liso(24, 66, v) * rimU * (1 - gap), low + 58 * liso(-186, -214, u));
    h -= 14 * gap * liso(66, 96, v) * (1 - s);
    if (u >= DAM_U0 && u <= DAM_U1) {
      const d = Math.max(0, Math.abs(v - DAM_V) - DAM_CW);
      h = Math.max(h, ZD - d / DAM_S - 1.2 * Math.max(0, DAM_U0 + 10 - u, u - (DAM_U1 - 10)));
    }
    const rv = 1 - ((u - RU) / RW) ** 2;
    if (rv > 0) h = Math.min(h, ZV - 5 * rv);
    if (v < -76.5 && u > CMU0 - 1 && u < RU - RW + 2) h = Math.min(h, ZV - 3);
    return h;
  };
  const esPresa = (u, v, ph) => {
    if (u < DAM_U0 || u > DAM_U1) return 0;
    const d = Math.max(0, Math.abs(v - DAM_V) - DAM_CW), hd = ZD - d / DAM_S - 1.2 * Math.max(0, DAM_U0 + 10 - u, u - (DAM_U1 - 10));
    return hd >= alto(u, v, ph) - 0.01 && hd > 20.5 ? 1 : 0;
  };
  const uAcceso = (v, ph) => { let a = -112, b = -30; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (alto(m, v, ph) < ZR) a = m; else b = m; } return (a + b) / 2; };
  const portal = (ph) => { let u = UCH + 4; while (u < UPB - 6 && alto(u, VP, ph) > 41) u += 0.5; return u; };
  // el eje del túnel (z) en u: de la bocatoma baja suave hasta la chimenea, luego horizontal hasta el portal
  const zTunel = (u) => (u <= UCH ? 45 - 7 * (u - UB) / (UCH - UB) : 38);

  MAQ.PIEZAS.hidroelectrica = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.45), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.25);
      const cMonte = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.25).multiplyScalar(0.92);
      const cRoca = tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.35).multiplyScalar(0.82), cRoca2 = cRoca.clone().lerp(tonos.asfalto, 0.3);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.4).multiplyScalar(0.85);
      const cEstr = [lin(COL.tierra_media).lerp(tonos.arena, 0.25).multiplyScalar(0.8), lin(COL.tierra_alta).lerp(tonos.muro, 0.3).multiplyScalar(0.72),
        lin(COL.tierra_media).lerp(tonos.asfalto, 0.3).multiplyScalar(0.7), lin(COL.tierra_alta).lerp(tonos.asfalto, 0.45).multiplyScalar(0.62)];
      const cSuelo = lin(COL.tierra_media).lerp(tonos.verde, 0.25).multiplyScalar(0.8);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.9);
      const cAsf = tonos.asfalto.clone().lerp(tonos.pavimento, 0.2);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.72);
      const cMuro = tonos.muro.clone().lerp(tonos.pavimento, 0.4), cMuroO = cMuro.clone().multiplyScalar(0.8);
      const cTecho = tonos.techo.clone().lerp(tonos.linea, 0.25), cTechoO = cTecho.clone().multiplyScalar(0.75);
      const cTubo = tonos.asfalto.clone().lerp(tonos.pavimento, 0.5).multiplyScalar(dia ? 1.05 : 1.15), cTuboO = cTubo.clone().multiplyScalar(0.7);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.45);
      const cGen = tonos.secundario.clone().lerp(tonos.linea, 0.15), cGenO = cGen.clone().multiplyScalar(0.72);
      const cCaracol = tonos.medio.clone().lerp(tonos.asfalto, 0.45), cCaracolO = cCaracol.clone().multiplyScalar(0.75);
      const cTablero = tonos.pavimento.clone().lerp(tonos.linea, 0.25);
      const cVidrio = lin(COL.luces).lerp(lin(COL.costa), 0.25), cVidrioA = tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.5);
      const cTronco = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cHoja = tonos.verde.clone().multiplyScalar(0.78), cHoja2 = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(0.82);
      const cPorcel = tonos.linea.clone().lerp(tonos.muro, 0.3), cTrafo = tonos.pavimento.clone().lerp(tonos.linea, 0.35);
      const cLago = tonos.agua.clone().lerp(lin(COL.costa), 0.25).multiplyScalar(oscuro ? 1.5 : 1.0);
      const cLagoH = tonos.agua.clone().multiplyScalar(oscuro ? 1.0 : 0.62);
      const cAgua = tonos.agua.clone().lerp(lin(COL.costa), 0.45).multiplyScalar(oscuro ? 2.4 : 1.35);
      const cAguaO = tonos.agua.clone().multiplyScalar(oscuro ? 1.0 : 0.55);
      const cEspuma = cAgua.clone().lerp(tonos.linea, 0.45);
      const cLuz = lin(COL.luces);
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
          if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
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

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), N = clamp(p.unidades | 0, 1, 8), CORTE = p.corte !== false;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u0, v0) => { const u = u0 - UC, v = v0 - VC; return [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M]; };
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const H = (u, v) => alto(u, v, ph);
        const XW = (x, y, z) => E(x, z, y);
        const cw = (acc, u0, u1, v0, v1, h0, h1, col, op) => bx(acc, XW, Math.min(u0, u1), Math.max(u0, u1), h0, h1, Math.min(v0, v1), Math.max(v0, v1), col, op);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const haciaU = (s) => [s * ux, 0.1, -s * uy], haciaV = (s) => [-s * uy, 0.1, -s * ux];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), q0 = acc.pos.length / 3;
          const P = [];
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv; P.push([uu, vv, hf(uu, vv)]); }
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const [uu, vv, hh] = P[i * (nv + 1) + j];
            // la normal por diferencias (la luz horneada sigue la pendiente)
            const hu = (P[Math.min(nu, i + 1) * (nv + 1) + j][2] - P[Math.max(0, i - 1) * (nv + 1) + j][2]) / ((Math.min(nu, i + 1) - Math.max(0, i - 1)) * (u1 - u0) / nu);
            const hv = (P[i * (nv + 1) + Math.min(nv, j + 1)][2] - P[i * (nv + 1) + Math.max(0, j - 1)][2]) / ((Math.min(nv, j + 1) - Math.max(0, j - 1)) * (v1 - v0) / nv);
            const nu_ = -hu, nv_ = -hv, nn = Math.hypot(nu_, nv_, 1);
            const nx = (nu_ * ux - nv_ * uy) / nn, ny = (nu_ * uy + nv_ * ux) / nn, l = sombra(nx, 1 / nn, -ny);
            const Q = E(uu, vv, hh), c = colf(uu, vv, hh, 1 / nn);
            acc.pos.push(Q[0], Q[1], Q[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        const disco = (acc, u, v, h, R, n, col) => { const C = E(u, v, h);
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n; cara(acc, [C, E(u + R * Math.cos(a0), v + R * Math.sin(a0), h), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h), C], col, [0, 1, 0]); } };
        const cilU = (acc, u, v, h0, h1, R, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), h0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h0), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), h1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), h1)], col,
              [Math.cos(am) * ux - Math.sin(am) * uy, 0, -(Math.cos(am) * uy + Math.sin(am) * ux)]); }
          if (tapa) disco(acc, u, v, h1, Rb, n, tapa);
        };
        const nueva = () => malla.nueva();
        const mats = [], mAgua = [];
        const poner = (acc, op, orden, lista) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); (lista || mats).push(m.material); return m; };
        const aparte = (armar, u, v, h, op, orden, lista) => {
          const a = nueva(); armar(a); if (!a.idx.length) return null;
          const P0 = E(u, v, h);
          for (let i = 0; i < a.pos.length; i += 3) { a.pos[i] -= P0[0]; a.pos[i + 1] -= P0[1]; a.pos[i + 2] -= P0[2]; }
          const m = new THREE.Mesh(malla.geometria(a), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 4;
          m.position.set(P0[0], P0[1], P0[2]); scene.add(m); (lista || mats).push(m.material); return m;
        };
        const suelo = nueva(), cortes = nueva(), solido = nueva(), techos = nueva(), plantas = nueva(), red = nueva(), equipo = nueva(), vid = nueva(), marcas = nueva(), lago = nueva();
        const luces = [];      // [u, v, h, alfa]
        const L = largoCasa(N), CMU1 = CMU0 + L, UP = portal(ph);
        const UNI = []; for (let k = 0; k < N; k++) UNI.push(CMU0 + 4 + 3.25 + 6.5 * k);

        // ================= el terreno: una malla sobre el relieve, con el color de lo que hay (pasto, monte, roca, presa)
        losa(suelo, U0, U1, V0, V1, 3, 3, H, (u, v, h, nz) => {
          if (esPresa(u, v, ph)) return (Math.abs(v - DAM_V) <= DAM_CW + 0.5 ? cGrava : cRoca.clone().lerp(cRoca2, ruido(u, v, 3, 11))).clone().multiplyScalar(0.86 + 0.2 * ruido(u, v, 1.5, 12));
          const empin = clamp((0.8 - nz) * 4, 0, 1);               // lo empinado, roca
          const monte = liso(16, 60, h) * liso(ZW + 2, ZW + 8, h + (u > 0 ? 40 : 0));
          let c = cPasto.clone().lerp(cPasto2, ruido(u, v, 20, 3)).lerp(cMonte, 0.75 * monte);
          if (h < ZW + 1.5 && u < 10 && v < DAM_V) c = c.lerp(cTierra, liso(ZW + 1.5, ZW - 2, h));      // la orilla y el fondo del lago
          c.lerp(cRoca, 0.5 * empin * empin);
          return c.multiplyScalar(0.86 + 0.16 * ruido(u, v, 5, 4));
        });

        // ================= las caras del bloque (corte): estratos en el frente; liso en los otros lados
        const zAgua = (u) => (u < 10 ? ZW : (u > CMU0 - 1 && u < RU - RW + 2 ? ZV - 1.2 : (Math.abs(u - RU) < RW ? ZV - 2 : -1)));
        const caraBloque = (acc, pts, ref, frente) => {   // pts: [[u, v]] a lo largo del borde
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va] = pts[k], [ub, vb] = pts[k + 1], ha = H(ua, va), hb = H(ub, vb), NR = 7;
            for (let j = 0; j < NR; j++) {
              const f0 = j / NR, f1 = (j + 1) / NR, za0 = ha * f0, za1 = ha * f1, zb0 = hb * f0, zb1 = hb * f1;
              const banda = j === NR - 1 ? cSuelo : cEstr[j % cEstr.length];
              const col = (frente ? banda : banda.clone().lerp(cEstr[3], 0.4)).clone().multiplyScalar(0.94 + 0.08 * ruido(ua, j * 9, 34, 14));
              quad(cortes, [[ua, va, za0], [ub, vb, zb0], [ub, vb, zb1], [ua, va, za1]], col, ref);
            }
            // el agua de lado (lago, canal, río) donde la superficie queda bajo el nivel
            const wa = frente || vb === V1 ? zAgua((ua + ub) / 2) : -1;
            if (wa > 0 && (ha < wa || hb < wa) && !(vb === V1 && (ua + ub) / 2 < 10)) quad(lago, [[ua, va, Math.min(ha, wa)], [ub, vb, Math.min(hb, wa)], [ub, vb, wa], [ua, va, wa]], cLagoH, ref);
          }
        };
        const borde = (a, b, n, f) => { const o = []; for (let i = 0; i <= n; i++) o.push(f(a + (b - a) * i / n)); return o; };
        caraBloque(cortes, borde(U0, U1, 230, (u) => [u, V0]), haciaV(-1), true);
        caraBloque(cortes, borde(U0, U1, 115, (u) => [u, V1]), haciaV(1), false);
        caraBloque(cortes, borde(V0, V1, 48, (v) => [U0, v]), haciaU(-1), false);
        caraBloque(cortes, borde(V0, V1, 48, (v) => [U1, v]), haciaU(1), false);
        // aguas abajo de la presa: el río que sigue por la garganta (cara de atrás); en el corte de atrás, con su agua
        { const zr = 22;
          quad(lago, [[-160, 94, zr], [-128, 94, zr], [-128, V1, zr], [-160, V1, zr]], cLago, [0, 1, 0]); }

        // ================= el lago: un plano al nivel del agua; el relieve que lo pasa lo tapa
        losa(lago, U0, 12, V0, DAM_V, 6, 6, () => ZW, (u, v) => cLago.clone().multiplyScalar(0.93 + 0.12 * ruido(u, v, 30, 20)));
        // el río del valle y el canal de descarga (agua a su nivel)
        losa(lago, RU - RW, RU + RW, V0, V1, 3, 6, () => ZV - 2, () => cLago);
        losa(lago, CMU0 - 1, RU - RW + 2, V0, -76.5, 3, 1.75, () => ZV - 1.2, () => cLago);

        // ================= el agua que corre: pulsos sobre tubos (arriba) o sobre una cara (el túnel en el corte)
        const DASH = [], dash = nueva();
        const pulsos = (pts, ancho, lev, info, vel, s0, sobreCara) => {
          let s = s0 || 0;
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va, ha] = pts[k], [ub, vb, hb] = pts[k + 1], Lk = Math.hypot(ub - ua, vb - va, hb - ha), n = Math.max(1, Math.floor(Lk / 2.4));
            const du = (ub - ua) / (Lk || 1), dv = (vb - va) / (Lk || 1);
            for (let q = 0; q < n; q++) {
              const P = (f) => [ua + (ub - ua) * f, va + (vb - va) * f, ha + (hb - ha) * f], A = P((q + 0.1) / n), B = P((q + 0.9) / n), i0 = dash.pos.length / 3;
              const cuatro = sobreCara ? [[A, -1], [B, -1], [B, 1], [A, 1]].map(([a, e]) => E(a[0], V0 - 0.35, a[2] + e * ancho))
                : [[A, -1], [B, -1], [B, 1], [A, 1]].map(([a, e]) => E(a[0] - dv * e * ancho, a[1] + du * e * ancho, a[2] + lev));
              for (const Q of cuatro) { dash.pos.push(Q[0], Q[1], Q[2]); dash.col.push(0, 0, 0); }
              dash.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
              DASH.push(Object.assign({ i0, s: s + Lk * (q + 0.5) / n, vel }, info));
            }
            s += Lk;
          }
          return s;
        };

        // ================= el túnel en el corte: revestimiento (anillo), el hueco y el agua que corre
        const TR = 3.2;   // radio de dibujo (agrandado para leerse)
        if (CORTE) {
          const paso = 3;
          for (let u = UB; u < UP; u += paso) {
            const u2 = Math.min(UP, u + paso), z1 = zTunel(u), z2 = zTunel(u2);
            quad(equipo, [[u, V0 - 0.15, z1 - TR - 0.8], [u2, V0 - 0.15, z2 - TR - 0.8], [u2, V0 - 0.15, z2 + TR + 0.8], [u, V0 - 0.15, z1 + TR + 0.8]], cConcreto, haciaV(-1));
            quad(equipo, [[u, V0 - 0.25, z1 - TR], [u2, V0 - 0.25, z2 - TR], [u2, V0 - 0.25, z2 + TR], [u, V0 - 0.25, z1 + TR]], cAguaO, haciaV(-1));
          }
          const eje = []; for (let u = UB; u <= UP + 0.01; u += 6) eje.push([u, V0, zTunel(u)]);
          pulsos(eje, TR * 0.55, 0, { tipo: "tunel" }, 7.0, 0, true);
          // la chimenea: el pozo (revestido) del túnel a la superficie, con el agua adentro (se mueve en `en`)
          const hC = H(UCH, V0);
          quad(equipo, [[UCH - 3.2, V0 - 0.15, zTunel(UCH)], [UCH + 3.2, V0 - 0.15, zTunel(UCH)], [UCH + 3.2, V0 - 0.15, hC + 0.3], [UCH - 3.2, V0 - 0.15, hC + 0.3]], cConcreto, haciaV(-1));
          quad(equipo, [[UCH - 2.4, V0 - 0.22, zTunel(UCH)], [UCH + 2.4, V0 - 0.22, zTunel(UCH)], [UCH + 2.4, V0 - 0.22, hC + 0.3], [UCH - 2.4, V0 - 0.22, hC + 0.3]], cHueco, haciaV(-1));
        }
        const zC0 = zTunel(UCH) + TR, zC1 = H(UCH, V0) - 12;
        const mNivel = CORTE ? aparte((a) => {
          cara(a, [E(UCH - 2.4, V0 - 0.3, zC0), E(UCH + 2.4, V0 - 0.3, zC0), E(UCH + 2.4, V0 - 0.3, zC1), E(UCH - 2.4, V0 - 0.3, zC1)], cAguaO, haciaV(-1));
          cara(a, [E(UCH - 2.4, V0 - 0.32, zC1 - 0.5), E(UCH + 2.4, V0 - 0.32, zC1 - 0.5), E(UCH + 2.4, V0 - 0.32, zC1), E(UCH - 2.4, V0 - 0.32, zC1)], cEspuma, haciaV(-1));
        }, UCH, V0, zC0, { desfase: 4 }, 5, mAgua) : null;
        // el tanque de la chimenea arriba (genérico: cilindro de concreto con cúpula, baranda y escalera)
        { const vt = V0 + 7, hb = H(UCH, vt) - 0.5, R = 4.6, h1 = hb + 9;
          cilU(solido, UCH, vt, hb - 1, hb + 0.6, R + 1.4, 32, cConcretoO, cConcreto);
          cilU(solido, UCH, vt, hb + 0.6, h1, R, 32, cConcreto, null);
          for (let k = 0; k < 12; k++) { const a = TAU * k / 12; twu(solido, UCH + (R + 0.1) * Math.cos(a), vt + (R + 0.1) * Math.sin(a), hb + 0.6, UCH + (R + 0.1) * Math.cos(a), vt + (R + 0.1) * Math.sin(a), h1, 0.16, 4, cConcretoO, null); }
          cilU(solido, UCH, vt, h1, h1 + 0.4, R + 0.3, 32, cConcretoO, null);
          cilU(techos, UCH, vt, h1 + 0.4, h1 + 2.2, R + 0.3, 32, cTecho, cTecho, 0.8);
          for (let k = 0; k < 16; k++) { const a0 = TAU * k / 16, a1 = TAU * (k + 1) / 16, Rr = R + 0.15;
            twu(equipo, UCH + Rr * Math.cos(a0), vt + Rr * Math.sin(a0), h1 + 1.4, UCH + Rr * Math.cos(a1), vt + Rr * Math.sin(a1), h1 + 1.4, 0.03, 4, cMetal, null); }
          for (const d of [-0.3, 0.3]) twu(equipo, UCH - R - 0.4, vt + d, hb + 0.6, UCH - R - 0.4, vt + d, h1 + 1.5, 0.04, 4, cMetal, null);
          for (let hh = hb + 1; hh < h1 + 1.2; hh += 0.45) twu(equipo, UCH - R - 0.4, vt - 0.3, hh, UCH - R - 0.4, vt + 0.3, hh, 0.025, 3, cMetal, null);
          luces.push([UCH - R - 0.8, vt, h1 + 1.8, 0.7]);
        }

        // ================= la bocatoma: torre en el agua con compuerta, rejas, caseta arriba y puente a la falda
        { const tb = H(UB, VBK) - 1, h1 = ZR, ua = uAcceso(VBK, ph);
          cw(solido, UB - 4, UB + 4, VBK - 4, VBK + 4, tb, tb + 2, cConcretoO);
          cw(solido, UB - 3, UB + 3, VBK - 3, VBK + 3, tb + 2, h1, cConcreto, { tope: cConcretoO });
          for (const s of [-1, 1]) for (const d of [-3.1, 3.1]) cw(solido, UB + d - 0.35, UB + d + 0.35, VBK + s * 3 - 0.3, VBK + s * 3 + 0.3, tb + 2, h1, cConcretoO);
          // las rejas de la toma (abajo, mirando al lago) y la compuerta
          for (let k = -2; k <= 2; k++) twu(equipo, UB - 3.1, VBK + k * 0.9, tb + 3, UB - 3.1, VBK + k * 0.9, tb + 8, 0.08, 4, cMetalO, null);
          cw(equipo, UB - 3.15, UB - 3.05, VBK - 2.2, VBK + 2.2, tb + 2.8, tb + 8.2, cHueco);
          cw(solido, UB - 3.5, UB + 3.5, VBK - 3.5, VBK + 3.5, h1, h1 + 0.5, cConcretoO);
          cw(solido, UB - 2.2, UB + 2.2, VBK - 2.2, VBK + 2.2, h1 + 0.5, h1 + 3.4, cMuro, { tope: cConcretoO });
          quad(solido, [[UB - 2.25, VBK - 0.7, h1 + 0.6], [UB - 2.25, VBK + 0.7, h1 + 0.6], [UB - 2.25, VBK + 0.7, h1 + 2.6], [UB - 2.25, VBK - 0.7, h1 + 2.6]], cHueco, haciaU(-1));
          { const Q = [[UB + 2.25, VBK - 0.8, h1 + 1.6], [UB + 2.25, VBK + 0.8, h1 + 1.6], [UB + 2.25, VBK + 0.8, h1 + 2.6], [UB + 2.25, VBK - 0.8, h1 + 2.6]];
            if (noche) quad(vid, Q, cVidrio, haciaU(1)); else quad(solido, Q, cVidrioA, haciaU(1)); }
          // el izaje de la compuerta (marco y malacate) sobre la losa
          for (const d of [-1.6, 1.6]) twu(equipo, UB - 2.8, VBK + d, h1 + 0.5, UB - 2.8, VBK + d, h1 + 5, 0.12, 6, cMetal, null);
          twu(equipo, UB - 2.8, VBK - 1.8, h1 + 5, UB - 2.8, VBK + 1.8, h1 + 5, 0.16, 6, cMetal, null);
          cw(equipo, UB - 3.2, UB - 2.4, VBK - 0.5, VBK + 0.5, h1 + 4.2, h1 + 4.9, cMetalO, { tope: cMetal });
          // el puente al camino de tierra
          cw(solido, UB + 3, ua - 1, VBK - 2, VBK + 2, h1 - 0.6, h1, cConcreto, { tope: cAsf });
          for (let u = UB + 9; u < ua - 4; u += 8) cw(solido, u - 0.6, u + 0.6, VBK - 1.2, VBK + 1.2, H(u, VBK) - 1, h1 - 0.6, cConcretoO);
          for (const s of [-1, 1]) { twu(equipo, UB + 3, VBK + s * 1.9, h1 + 1.0, ua - 1, VBK + s * 1.9, h1 + 1.0, 0.05, 4, cMetal, null);
            for (let u = UB + 3; u < ua - 1; u += 2) twu(equipo, u, VBK + s * 1.9, h1, u, VBK + s * 1.9, h1 + 1.0, 0.035, 4, cMetal, null); }
          luces.push([UB + 2.6, VBK + 2.6, h1 + 3.6, 0.8]);
          luces.push([(UB + ua) / 2, VBK + 2.1, h1 + 2.2, 0.5]);
        }

        // ================= el camino de la bocatoma (cota ZR por la falda) y el del valle
        const ACC = []; for (let v = 40; v >= -66; v -= 4) ACC.push([uAcceso(v, ph) + 2.5, v]);
        const tira = (pts, ancho, hf, col) => {
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va] = pts[k], [ub, vb] = pts[k + 1], Lk = Math.hypot(ub - ua, vb - va) || 1, nu = -(vb - va) / Lk * ancho, nv = (ub - ua) / Lk * ancho;
            const c = col.clone().multiplyScalar(0.9 + 0.12 * ruido(ua, va, 4, 30));
            quad(suelo, [[ua - nu, va - nv, hf(ua - nu, va - nv)], [ub - nu, vb - nv, hf(ub - nu, vb - nv)], [ub + nu, vb + nv, hf(ub + nu, vb + nv)], [ua + nu, va + nv, hf(ua + nu, va + nv)]], c, [0, 1, 0]);
          }
        };
        tira(ACC, 2.6, (u, v) => H(u, v) + 0.25, cTierra);
        const VALLE = [[RD_U, V1 - 0.5], [RD_U, RD_V], [RU - RW - 4, RD_V]];
        const VALLEd = []; { const pts = VALLE; for (let k = 0; k + 1 < pts.length; k++) { const [a, b] = [pts[k], pts[k + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let i = 0; i < n; i++) VALLEd.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); } VALLEd.push(pts[pts.length - 1]); }
        tira(VALLEd, 3.2, (u, v) => Math.max(ZV, H(u, v)) + 0.12, cAsf);
        // la raya del centro del camino del valle
        for (let k = 0; k + 1 < VALLEd.length; k++) { const [ua, va] = VALLEd[k], [ub, vb] = VALLEd[k + 1], Lk = Math.hypot(ub - ua, vb - va) || 1, nu = -(vb - va) / Lk * 0.12, nv = (ub - ua) / Lk * 0.12;
          quad(marcas, [[ua - nu, va - nv, ZV + 0.16], [ua + (ub - ua) * 0.5 - nu, va + (vb - va) * 0.5 - nv, ZV + 0.16], [ua + (ub - ua) * 0.5 + nu, va + (vb - va) * 0.5 + nv, ZV + 0.16], [ua + nu, va + nv, ZV + 0.16]], tonos.linea.clone().lerp(tonos.pavimento, 0.3), [0, 1, 0]); }
        // postes de luz del valle
        for (let v = 90; v > RD_V; v -= 26) { cilU(solido, RD_U + 4.2, v, ZV, ZV + 7, 0.12, 8, cMetal, null); twu(solido, RD_U + 4.2, v, ZV + 7, RD_U + 2.6, v, ZV + 7.2, 0.06, 4, cMetal, null); luces.push([RD_U + 2.5, v, ZV + 7, 0.55]); }

        // ================= la presa: cresta con camino y pretiles, roca suelta en el talud de aguas abajo
        { const c0 = DAM_U0 + 12, c1 = DAM_U1 - 12;
          quad(suelo, [[c0, DAM_V - 2.6, ZD + 0.15], [c1, DAM_V - 2.6, ZD + 0.15], [c1, DAM_V + 2.6, ZD + 0.15], [c0, DAM_V + 2.6, ZD + 0.15]], cAsf, [0, 1, 0]);
          for (const s of [-1, 1]) cw(solido, c0, c1, DAM_V + s * 3.5 - 0.3, DAM_V + s * 3.5 + 0.3, ZD, ZD + 1.0, cConcreto, { tope: cConcretoO });
          for (let u = c0 + 6; u < c1; u += 16) { cilU(solido, u, DAM_V + 3.5, ZD + 1, ZD + 6, 0.1, 6, cMetal, null); luces.push([u, DAM_V + 2.6, ZD + 6, 0.5]); }
          for (let i = 0; i < 150; i++) {
            const u = DAM_U0 + 12 + (DAM_U1 - DAM_U0 - 24) * hz(i, 40), v = DAM_V + DAM_CW + 2 + 40 * hz(i, 41);
            if (!esPresa(u, v, ph)) continue;
            const rr = 0.8 + 1.1 * hz(i, 42);
            gema(equipo, E(u, v, H(u, v) + rr * 0.3), rr * M, rr * 0.6 * M, rr * 0.9 * M, hz(i, 43) * TAU, cRoca.clone().lerp(cRoca2, hz(i, 44)).multiplyScalar(0.8 + 0.3 * hz(i, 45)), false);
          }
          // el aliviadero de la orilla (canal de concreto con escalones) y el agua que sigue abajo
          const ua = DAM_U1 - 6;
          for (let k = 0; k < 8; k++) { const v0 = DAM_V + 4 + k * 5, z = H(ua, v0);
            cw(solido, ua - 3, ua + 3, v0, v0 + 5, z - 1.5, z + 0.4, cConcreto, { tope: cConcretoO }); }
        }

        // ================= la tubería: por la ladera sobre silletas, anclajes en los quiebres, dobla y se reparte
        const PEN = []; for (let u = UP; u < UPB; u += 3) PEN.push([u, VP, H(u, VP) + 1.6]); PEN.push([UPB, VP, ZV + 1.6]);
        const RP = 1.25;
        { // el portal (muro de cabeza en la ladera) y su compuerta
          const zp = H(UP, VP);
          cw(solido, UP - 2.2, UP - 0.4, VP - 4.5, VP + 4.5, zp - 2, zp + 6.5, cConcreto, { tope: cConcretoO });
          cw(solido, UP - 0.4, UP + 3, VP - 2.4, VP + 2.4, zp - 1, zp + 4.2, cConcreto, { tope: cConcretoO });
          cw(equipo, UP + 0.2, UP + 1.8, VP - 1.0, VP + 1.0, zp + 4.2, zp + 5.2, cMetal, { tope: cMetalO });
          luces.push([UP - 0.2, VP - 4.8, zp + 5.4, 0.7]);
        }
        let sPen = 0;
        for (let k = 0; k + 1 < PEN.length; k++) { const [a, b] = [PEN[k], PEN[k + 1]]; twu(red, a[0], a[1], a[2], b[0], b[1], b[2], RP, 16, cTubo, null); }
        for (let k = 1; k + 1 < PEN.length; k++) { const [u, v, z] = PEN[k];
          if (k % 3 === 0) { cw(solido, u - 1.2, u + 1.2, v - 1.6, v + 1.6, H(u, v) - 1, z - RP * 0.6, cConcreto, { tope: cConcretoO }); }
          twu(red, u - 0.2, v, z, u + 0.2, v, z, RP * 1.12, 16, cTuboO, cTuboO); }
        for (const k of [0, Math.floor(PEN.length / 2), PEN.length - 1]) { const [u, v, z] = PEN[k]; cw(solido, u - 2.6, u + 2.6, v - 2.6, v + 2.6, H(u, v) - 1, z + RP + 0.8, cConcretoO, { tope: cConcreto }); }
        sPen = pulsos(PEN, RP * 0.5, RP + 0.03, { tipo: "tuberia" }, 9, 0, false);
        const MAN = [[UPB, VP, ZV + 1.6], [UPB, -52, ZV + 1.6], [UNI[N - 1], -52, ZV + 1.6]];
        twu(red, UPB, VP, ZV + 1.6, UPB, -52, ZV + 1.6, RP, 16, cTubo, null);
        twu(red, UPB, -52, ZV + 1.6, UNI[N - 1] + 0.6, -52, ZV + 1.6, RP * 0.85, 16, cTubo, cTuboO);
        cilU(red, UPB, -52, ZV + 1.6 - RP - 0.1, ZV + 1.6 + RP + 0.1, RP + 0.1, 16, cTuboO, cTuboO);
        pulsos(MAN, RP * 0.45, RP * 0.85 + 0.03, { tipo: "tuberia" }, 9, sPen, false);
        for (let u = UPB + 5; u < UNI[N - 1]; u += 6) cw(solido, u - 0.5, u + 0.5, -53.4, -50.6, ZV, ZV + 0.6, cConcreto, { tope: cConcretoO });
        // los ramales: uno por unidad, con su válvula, por la pared de atrás hasta el caracol
        UNI.forEach((uk, k) => {
          twu(red, uk, -52, ZV + 1.6, uk, -63.6, ZV + 1.4, 0.55, 12, cTubo, null);
          cilU(equipo, uk, -54.2, ZV + 0.4, ZV + 2.8, 0.75, 12, cTuboO, cMetalO);
          twu(equipo, uk, -54.2, ZV + 2.8, uk, -54.2, ZV + 3.6, 0.05, 4, cMetal, null);
          pulsos([[uk, -52, ZV + 1.6], [uk, -63, ZV + 1.4]], 0.3, 0.58, { tipo: "ramal", unidad: k }, 6, sPen + 30, false);
        });

        // ================= la casa de máquinas
        { const h = HCM, zt = ZV + h;
          cw(solido, CMU0 - 1, CMU1 + 1, CV0 - 1, CV1 + 1, ZV - 3, FZ, cConcretoO, { tope: cConcreto });
          // el piso de la sala con sus juntas
          for (let u = CMU0 + 1; u < CMU1; u += 3.25) quad(marcas, [[u - 0.03, CV0 + 0.5, FZ + 0.02], [u + 0.03, CV0 + 0.5, FZ + 0.02], [u + 0.03, CV1 - 0.5, FZ + 0.02], [u - 0.03, CV1 - 0.5, FZ + 0.02]], cConcretoO, [0, 1, 0]);
          // pared de atrás y los lados (block con zócalo), columnas, vigas
          cw(solido, CMU0, CMU1, CV1 - 0.5, CV1, FZ, zt, cMuro);
          for (const [a, b] of [[CMU0, CMU0 + 0.5], [CMU1 - 0.5, CMU1]]) cw(solido, a, b, CV0, CV1, FZ, zt, cMuro);
          cw(solido, CMU0 - 0.08, CMU1 + 0.08, CV1 - 0.58, CV1 + 0.08, FZ, FZ + 1.0, cMuroO, { sinTope: true });
          for (let hh = FZ + 1.4; hh < zt - 0.2; hh += 0.6) quad(marcas, [[CMU0, CV1 + 0.02, hh], [CMU1, CV1 + 0.02, hh], [CMU1, CV1 + 0.02, hh + 0.04], [CMU0, CV1 + 0.02, hh + 0.04]], cMuroO, haciaV(1));
          const cols = []; for (let u = CMU0; u <= CMU1 + 0.01; u += 6.5) cols.push(u);
          for (const u of cols) for (const v of [CV0 + 0.4, CV1 - 0.4]) cw(solido, u - 0.4, u + 0.4, v - 0.4, v + 0.4, FZ, zt, cConcretoO, { tope: cConcreto });
          // ventanales altos en la pared de atrás y en los lados
          for (let u = CMU0 + 3.25; u < CMU1 - 2; u += 6.5) {
            const Q = [[u - 2, CV1 + 0.06, FZ + 9], [u + 2, CV1 + 0.06, FZ + 9], [u + 2, CV1 + 0.06, FZ + 13.5], [u - 2, CV1 + 0.06, FZ + 13.5]];
            if (noche) quad(vid, Q, cVidrio, haciaV(1)); else quad(solido, Q, cVidrioA, haciaV(1));
            for (const d of [-1, 0, 1]) quad(marcas, [[u + d - 0.05, CV1 + 0.1, FZ + 9], [u + d + 0.05, CV1 + 0.1, FZ + 9], [u + d + 0.05, CV1 + 0.1, FZ + 13.5], [u + d - 0.05, CV1 + 0.1, FZ + 13.5]], cMetal, haciaV(1));
          }
          for (const [uu, s] of [[CMU0 - 0.06, -1], [CMU1 + 0.06, 1]]) for (let v = CV0 + 4; v < CV1 - 3; v += 6) {
            const Q = [[uu, v - 1.6, FZ + 9], [uu, v + 1.6, FZ + 9], [uu, v + 1.6, FZ + 13.5], [uu, v - 1.6, FZ + 13.5]];
            if (noche) quad(vid, Q, cVidrio, haciaU(s)); else quad(solido, Q, cVidrioA, haciaU(s));
          }
          // el portón (lado oeste, hacia el camino) y su lámpara
          quad(solido, [[CMU0 - 0.08, -64, FZ], [CMU0 - 0.08, -58, FZ], [CMU0 - 0.08, -58, FZ + 6], [CMU0 - 0.08, -64, FZ + 6]], cMetal.clone().lerp(tonos.asfalto, 0.3), haciaU(-1));
          for (let hh = FZ + 0.4; hh < FZ + 6; hh += 0.45) quad(marcas, [[CMU0 - 0.12, -64, hh], [CMU0 - 0.12, -58, hh], [CMU0 - 0.12, -58, hh + 0.05], [CMU0 - 0.12, -64, hh + 0.05]], cMetalO, haciaU(-1));
          luces.push([CMU0 - 0.8, -61, FZ + 7, 0.9]);
          // el frente y el techo: con corte, abiertos (pretil bajo, medio techo y las cerchas); sin corte, cerrados
          if (CORTE) {
            cw(solido, CMU0, CMU1, CV0, CV0 + 0.4, FZ, FZ + 1.1, cMuro, { tope: cConcretoO });
            cw(techos, CMU0 - 0.3, CMU1 + 0.3, -65, CV1 + 0.4, zt, zt + 0.5, cTecho, { tope: cTecho });
            cw(techos, CMU0 - 0.3, CMU1 + 0.3, -65.3, -65, zt - 0.6, zt + 0.5, cConcretoO);
            for (const u of cols) { twu(techos, u, CV0 + 0.4, zt, u, CV1 - 0.4, zt, 0.22, 6, cMetalO, null);
              twu(techos, u, CV0 + 0.4, zt, u, (CV0 + CV1) / 2, zt + 1.8, 0.12, 4, cMetalO, null); twu(techos, u, (CV0 + CV1) / 2, zt + 1.8, u, CV1 - 0.4, zt, 0.12, 4, cMetalO, null); }
            twu(techos, CMU0, CV0 + 0.4, zt, CMU1, CV0 + 0.4, zt, 0.3, 6, cConcretoO, null);
          } else {
            cw(solido, CMU0, CMU1, CV0, CV0 + 0.5, FZ, zt, cMuro);
            cw(solido, CMU0 - 0.08, CMU1 + 0.08, CV0 - 0.08, CV0 + 0.5, FZ, FZ + 1.0, cMuroO, { sinTope: true });
            for (let u = CMU0 + 3.25; u < CMU1 - 2; u += 6.5) {
              const Q = [[u - 2, CV0 - 0.06, FZ + 4], [u + 2, CV0 - 0.06, FZ + 4], [u + 2, CV0 - 0.06, FZ + 13.5], [u - 2, CV0 - 0.06, FZ + 13.5]];
              if (noche) quad(vid, Q, cVidrio, haciaV(-1)); else quad(solido, Q, cVidrioA, haciaV(-1));
              for (let hh = FZ + 6; hh < FZ + 13; hh += 2.5) quad(marcas, [[u - 2, CV0 - 0.1, hh], [u + 2, CV0 - 0.1, hh], [u + 2, CV0 - 0.1, hh + 0.08], [u - 2, CV0 - 0.1, hh + 0.08]], cMetal, haciaV(-1));
            }
            cw(techos, CMU0 - 0.4, CMU1 + 0.4, CV0 - 0.4, CV1 + 0.4, zt, zt + 0.5, cTecho, { tope: cTecho });
            for (let u = CMU0; u < CMU1; u += 1.2) quad(techos, [[u, CV0 - 0.4, zt + 0.52], [u + 0.12, CV0 - 0.4, zt + 0.52], [u + 0.12, CV1 + 0.4, zt + 0.52], [u, CV1 + 0.4, zt + 0.52]], cTechoO, [0, 1, 0]);
          }
          // el puente grúa (rieles en las columnas, la viga y el carro; quieto)
          for (const v of [CV0 + 0.9, CV1 - 0.9]) cw(solido, CMU0, CMU1, v - 0.25, v + 0.25, FZ + 11, FZ + 11.6, cMetalO);
          { const ug = CMU0 + L * 0.22;
            cw(equipo, ug - 0.6, ug + 0.6, CV0 + 0.6, CV1 - 0.6, FZ + 11.6, FZ + 12.6, cGen.clone().lerp(tonos.medio, 0.5), { tope: cGenO });
            cw(equipo, ug - 1.0, ug + 1.0, -67, -65, FZ + 11.2, FZ + 12.9, cMetal, { tope: cMetalO });
            twu(equipo, ug, -66, FZ + 11.2, ug, -66, FZ + 8, 0.05, 4, cHueco, null);
            cw(equipo, ug - 0.35, ug + 0.35, -66.35, -65.65, FZ + 7.3, FZ + 8, cMetalO); }
          // las lámparas de la sala (de noche, encendidas)
          for (const u of UNI) luces.push([u, -66, FZ + 10.5, 0.85]);
        }
        // las unidades: caracol, generador con costillas, cubierta, excitatriz (gira) y su tablero
        const EXC = [];
        UNI.forEach((uk, k) => {
          const vc = -66;
          cilU(equipo, uk, vc, FZ, FZ + 1.3, 2.9, 24, cCaracol, cCaracolO);
          twu(equipo, uk, vc + 2.4, FZ + 0.7, uk, -63.4, FZ + 0.7, 0.62, 12, cCaracolO, null);
          cilU(equipo, uk, vc, FZ + 1.3, FZ + 1.5, 2.6, 24, cMetalO, cMetalO);
          cilU(equipo, uk, vc, FZ + 1.5, FZ + 4.0, 2.3, 28, cGen, null);
          for (let j = 0; j < 14; j++) { const a = TAU * j / 14; twu(equipo, uk + 2.33 * Math.cos(a), vc + 2.33 * Math.sin(a), FZ + 1.6, uk + 2.33 * Math.cos(a), vc + 2.33 * Math.sin(a), FZ + 3.9, 0.07, 4, cGenO, null); }
          cilU(equipo, uk, vc, FZ + 4.0, FZ + 4.3, 2.45, 28, cMetal, cMetal.clone().multiplyScalar(0.9));
          cilU(equipo, uk, vc, FZ + 4.3, FZ + 4.5, 1.3, 20, cMetalO, cMetalO);
          // la baranda alrededor de la tapa
          for (let j = 0; j < 12; j++) { const a0 = TAU * j / 12, a1 = TAU * (j + 1) / 12; twu(equipo, uk + 2.3 * Math.cos(a0), vc + 2.3 * Math.sin(a0), FZ + 5.0, uk + 2.3 * Math.cos(a1), vc + 2.3 * Math.sin(a1), FZ + 5.0, 0.03, 3, cMetal, null);
            if (j % 2 === 0) twu(equipo, uk + 2.3 * Math.cos(a0), vc + 2.3 * Math.sin(a0), FZ + 4.3, uk + 2.3 * Math.cos(a0), vc + 2.3 * Math.sin(a0), FZ + 5.0, 0.025, 3, cMetal, null); }
          // la excitatriz que gira (franjas para que se lea el giro)
          const mx = aparte((a) => {
            for (let j = 0; j < 12; j++) { const a0 = TAU * j / 12, a1 = TAU * (j + 1) / 12, c = j % 2 ? cGen : cMetal;
              cara(a, [E(uk + 1.0 * Math.cos(a0), vc + 1.0 * Math.sin(a0), FZ + 4.5), E(uk + 1.0 * Math.cos(a1), vc + 1.0 * Math.sin(a1), FZ + 4.5), E(uk + 1.0 * Math.cos(a1), vc + 1.0 * Math.sin(a1), FZ + 5.4), E(uk + 1.0 * Math.cos(a0), vc + 1.0 * Math.sin(a0), FZ + 5.4)], c, [Math.cos((a0 + a1) / 2) * ux - Math.sin((a0 + a1) / 2) * uy, 0, -(Math.cos((a0 + a1) / 2) * uy + Math.sin((a0 + a1) / 2) * ux)]);
              cara(a, [E(uk, vc, FZ + 5.4), E(uk + 1.0 * Math.cos(a0), vc + 1.0 * Math.sin(a0), FZ + 5.4), E(uk + 1.0 * Math.cos(a1), vc + 1.0 * Math.sin(a1), FZ + 5.4), E(uk, vc, FZ + 5.4)], j % 2 ? cGenO : cMetalO, [0, 1, 0]); }
          }, uk, vc, FZ + 4.5, {}, 5);
          EXC.push({ m: mx, w: 2.2 + 0.2 * hz(k, 50), f: hz(k, 51) * TAU });
          // el tablero de la unidad
          cw(equipo, uk - 1.0, uk + 1.0, CV1 - 1.6, CV1 - 0.9, FZ, FZ + 2.2, cTablero, { tope: cTablero.clone().multiplyScalar(0.85) });
          for (const d of [-0.5, 0, 0.5]) quad(marcas, [[uk + d - 0.18, CV1 - 1.62, FZ + 1.4], [uk + d + 0.18, CV1 - 1.62, FZ + 1.4], [uk + d + 0.18, CV1 - 1.62, FZ + 1.8], [uk + d - 0.18, CV1 - 1.62, FZ + 1.8]], noche ? cVidrio : cHueco, haciaV(-1));
          // la descarga: la boca bajo el frente y el chorro al canal
          cw(solido, uk - 1.8, uk + 1.8, -77.2, CV0, ZV - 3, ZV - 0.4, cConcreto, { tope: cConcretoO });
          quad(equipo, [[uk - 1.3, -77.25, ZV - 2.8], [uk + 1.3, -77.25, ZV - 2.8], [uk + 1.3, -77.25, ZV - 1.0], [uk - 1.3, -77.25, ZV - 1.0]], cHueco, haciaV(-1));
          pulsos([[uk, -72, ZV - 1.15], [uk, -79.5, ZV - 1.15]], 0.9, 0.02, { tipo: "descarga", unidad: k }, 4, 0, false);
        });
        // el canal de descarga al río: muros y el agua que corre
        cw(solido, CMU0 - 1, RU - RW + 2, -76.8, -76.3, ZV - 3, ZV + 0.3, cConcreto, { tope: cConcretoO });
        { const pts = []; for (let u = CMU0; u <= RU - RW + 1; u += 4) pts.push([u, -78.4, ZV - 1.15]); pulsos(pts, 1.1, 0.02, { tipo: "canal" }, 5, 0, false); }
        // el río: pulsos a lo largo de v (hacia el frente)
        for (const dv of [-4, 0, 4]) { const pts = []; for (let v = V1; v >= V0; v -= 6) pts.push([RU + dv, v, ZV - 2]); pulsos(pts, 0.9, 0.03, { tipo: "rio" }, 3.2, 0, false); }
        { const pts = []; for (let v = 95; v <= V1; v += 3) pts.push([-144, v, 22]); pulsos(pts, 1.4, 0.03, { tipo: "rio" }, 3.2, 0, false); }

        // ================= la subestación y la salida de línea
        if (p.subestacion !== false) {
          const su0 = 148, su1 = 196, sv0 = -32, sv1 = 8;
          losa(suelo, su0, su1, sv0, sv1, 2, 2, () => ZV + 0.12, (u, v) => cGrava.clone().multiplyScalar(0.86 + 0.16 * ruido(u, v, 1.6, 31)));
          const lados = [[su0, sv0, su1, sv0], [su1, sv0, su1, sv1], [su1, sv1, su0, sv1], [su0, sv1, su0, sv0]];
          for (const [ua, va, ub, vb] of lados) { const Lk = Math.hypot(ub - ua, vb - va), n = Math.round(Lk / 3);
            for (let q = 0; q <= n; q++) { const u = ua + (ub - ua) * q / n, v = va + (vb - va) * q / n; twu(solido, u, v, ZV, u, v, ZV + 2.4, 0.05, 4, cMetal, null); }
            twu(solido, ua, va, ZV + 2.4, ub, vb, ZV + 2.4, 0.035, 4, cMetal, null); twu(solido, ua, va, ZV + 1.2, ub, vb, ZV + 1.2, 0.025, 3, cMetalO, null); }
          // los transformadores (tanque, radiadores, aisladores)
          const TU = [158, 172, 186];
          for (const u of TU) { const v = -22;
            cw(equipo, u - 3, u + 3, v - 2.6, v + 2.6, ZV, ZV + 0.6, cConcreto, { tope: cConcretoO });
            cw(equipo, u - 2, u + 2, v - 1.4, v + 1.4, ZV + 0.6, ZV + 4.2, cTrafo, { tope: cTrafo.clone().multiplyScalar(0.85) });
            for (let j = -3; j <= 3; j++) cw(equipo, u + j * 0.5 - 0.08, u + j * 0.5 + 0.08, v - 2.1, v - 1.4, ZV + 1, ZV + 3.8, cTrafo.clone().multiplyScalar(0.78));
            for (let j = -3; j <= 3; j++) cw(equipo, u + j * 0.5 - 0.08, u + j * 0.5 + 0.08, v + 1.4, v + 2.1, ZV + 1, ZV + 3.8, cTrafo.clone().multiplyScalar(0.78));
            cilU(equipo, u + 1.2, v, ZV + 4.2, ZV + 5.4, 0.55, 12, cTrafo, cTrafo.clone().multiplyScalar(0.8));
            for (const d of [-1, 0, 1]) { cilU(equipo, u + d * 1.1, v - 0.6, ZV + 4.2, ZV + 6.4, 0.14, 8, cPorcel, cPorcel); for (let hh = ZV + 4.5; hh < ZV + 6.3; hh += 0.3) cilU(equipo, u + d * 1.1, v - 0.6, hh, hh + 0.08, 0.24, 8, cPorcel, null); }
            // del transformador a la barra: interruptor y seccionador sobre sus bases
            for (const d of [-1, 0, 1]) { const uu = u + d * 1.6;
              cilU(equipo, uu, -12, ZV, ZV + 2.5, 0.12, 6, cMetal, null); cilU(equipo, uu, -12, ZV + 2.5, ZV + 4.8, 0.32, 10, cPorcel, cMetalO);
              cilU(equipo, uu, -4, ZV, ZV + 3, 0.1, 6, cMetal, null); cilU(equipo, uu, -4, ZV + 3, ZV + 4.4, 0.16, 8, cPorcel, cPorcel);
              twu(equipo, u + d * 1.1, v - 0.6, ZV + 6.4, uu, -12, ZV + 4.8, 0.035, 3, cHueco, null);
              twu(equipo, uu, -12, ZV + 4.8, uu, -4, ZV + 4.4, 0.035, 3, cHueco, null);
              twu(equipo, uu, -4, ZV + 4.4, uu, 4, ZV + 9.2, 0.035, 3, cHueco, null); }
          }
          // los pórticos y las barras
          const portico = (v, hp) => { for (const u of [su0 + 3, (su0 + su1) / 2, su1 - 3]) { for (const d of [-0.5, 0.5]) twu(equipo, u + d, v, ZV, u + d * 0.4, v, ZV + hp, 0.12, 6, cMetal, null);
              for (let hh = ZV + 1; hh < ZV + hp - 0.5; hh += 1.6) twu(equipo, u - 0.48, v, hh, u + 0.48, v, hh + 1.4, 0.04, 3, cMetalO, null); }
            twu(equipo, su0 + 3, v, ZV + hp, su1 - 3, v, ZV + hp, 0.16, 6, cMetal, null); twu(equipo, su0 + 3, v, ZV + hp - 0.8, su1 - 3, v, ZV + hp - 0.8, 0.1, 4, cMetalO, null); };
          portico(4, 10); portico(-30, 10);
          for (const d of [-0.6, 0, 0.6]) twu(equipo, su0 + 3, 4 + d, ZV + 9.2, su1 - 3, 4 + d, ZV + 9.2, 0.07, 4, cMetalO, null);
          // la bajada de la casa de máquinas al patio (catenarias del muro de atrás al pórtico del sur)
          for (const d of [-2, 0, 2]) { const A = [CMU0 + L * 0.6 + d, CV1 + 0.3, ZV + HCM - 0.5], B = [172 + d * 4, -30, ZV + 9.2], n = 10;
            cilU(equipo, A[0], A[1], A[2] - 1.0, A[2], 0.18, 8, cPorcel, cPorcel);
            for (let i = 0; i < n; i++) { const P = (f) => [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f - 1.4 * 4 * f * (1 - f)];
              twu(equipo, ...P(i / n), ...P((i + 1) / n), 0.04, 3, cHueco, null); } }
          // la caseta de control
          cw(solido, su1 - 10, su1 - 2, -30, -25, ZV + 0.12, ZV + 3.4, cMuro, { tope: cConcretoO });
          { const Q = [[su1 - 8, -30.06, ZV + 1.4], [su1 - 4, -30.06, ZV + 1.4], [su1 - 4, -30.06, ZV + 2.6], [su1 - 8, -30.06, ZV + 2.6]]; if (noche) quad(vid, Q, cVidrio, haciaV(-1)); else quad(solido, Q, cVidrioA, haciaV(-1)); }
          for (const [u, v] of [[su0 + 1, sv0 + 1], [su1 - 1, sv0 + 1], [su0 + 1, sv1 - 1], [su1 - 1, sv1 - 1]]) { cilU(solido, u, v, ZV, ZV + 9, 0.12, 6, cMetal, null); luces.push([u, v, ZV + 9.2, 0.75]); }
          // la salida de línea: torres de celosía hacia atrás
          const TORRES = [[174, 40], [170, 76], [166, 106]], HT = 30;
          const torre = (tu, tv) => {
            const pie = (s, t, z) => { const f = 1 - 0.78 * (z - ZV) / HT, a = 3.2 * f; return [tu + s * a, tv + t * a, z]; };
            for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { cw(solido, tu + s * 3.2 - 0.7, tu + s * 3.2 + 0.7, tv + t * 3.2 - 0.7, tv + t * 3.2 + 0.7, ZV - 0.2, ZV + 0.5, cConcreto, { tope: cConcretoO });
              const A = pie(s, t, ZV), B = pie(s, t, ZV + HT); twu(equipo, ...A, ...B, 0.13, 4, cMetal, null); }
            for (let z = ZV; z < ZV + HT - 0.1; z += 4) { const z2 = Math.min(ZV + HT, z + 4);
              for (const [s0, t0, s1, t1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
                twu(equipo, ...pie(s0, t0, z), ...pie(s1, t1, z2), 0.05, 3, cMetalO, null); twu(equipo, ...pie(s1, t1, z), ...pie(s0, t0, z2), 0.05, 3, cMetalO, null);
                twu(equipo, ...pie(s0, t0, z2), ...pie(s1, t1, z2), 0.05, 3, cMetalO, null); } }
            // tres crucetas (a los dos lados) y el cable de guarda arriba
            for (const [z, a] of [[ZV + 20, 6.5], [ZV + 24, 5.5], [ZV + 28, 4.5]]) { twu(equipo, tu - a, tv, z, tu + a, tv, z, 0.1, 4, cMetal, null);
              for (const s of [-1, 1]) { twu(equipo, tu + s * a, tv, z, tu + s * 1.2, tv, z + 1.4, 0.05, 3, cMetalO, null); for (let hh = z - 1.8; hh < z - 0.1; hh += 0.3) cilU(equipo, tu + s * (a - 0.3), tv, hh, hh + 0.08, 0.2, 6, cPorcel, null); } }
            twu(equipo, tu, tv, ZV + HT, tu, tv, ZV + HT + 2.5, 0.08, 4, cMetal, null);
          };
          TORRES.forEach(([u, v]) => torre(u, v));
          const vano = (A, B, caida) => { const n = 14; for (let i = 0; i < n; i++) { const P = (f) => [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f - caida * 4 * f * (1 - f)];
            twu(equipo, ...P(i / n), ...P((i + 1) / n), 0.045, 3, cHueco, null); } };
          const fases = [[-6.2, ZV + 18.2], [6.2, ZV + 18.2], [-5.2, ZV + 22.2], [5.2, ZV + 22.2], [-4.2, ZV + 26.2], [4.2, ZV + 26.2]];
          for (const [du, z] of fases) { let prev = [168 + du * 0.6, 4, ZV + 9.6];
            for (const [tu, tv] of TORRES) { const P = [tu + du, tv, z]; vano(prev, P, 1.6); prev = P; }
            vano(prev, [prev[0] - 0.5, V1, z - 1], 0.4); }
          { let prev = [TORRES[0][0], TORRES[0][1], ZV + HT + 2.5]; for (const [tu, tv] of TORRES.slice(1)) { const P = [tu, tv, ZV + HT + 2.5]; vano(prev, P, 1.2); prev = P; } }
        }

        // ================= árboles: monte en la sierra y los bordes, nada en el agua, las obras ni los caminos
        const libre = (u, v) => {
          const h = H(u, v);
          if (h < ZW + 1.5 && u < 12 && v < DAM_V + 1) return false;
          if (esPresa(u, v, ph) || (u > DAM_U0 - 2 && u < DAM_U1 + 2 && v > DAM_V - 30 && v < V1)) return false;
          if (Math.abs(u - RU) < RW + 3) return false;
          if (u > UPB - 8 && v < 12) return false;                                         // la casa, el patio, el canal
          if (Math.abs(u - RD_U) < 6 || (u > RD_U - 4 && Math.abs(v - RD_V) < 6)) return false;
          if (u > 155 && u < 185 && v > 10) return false;                                  // la franja de la línea
          if (Math.abs(v - VP) < 6 && u > UP - 6 && u < UPB + 4) return false;             // la tubería
          if (Math.hypot(u - UCH, v - V0 - 7) < 10 || v < V0 + 2.5 || v > V1 - 2 || u < U0 + 2 || u > U1 - 2) return false;
          if (Math.abs(u - (uAcceso(clamp(v, -66, 40), ph) + 2.5)) < 5 && v < 42 && v > -70) return false;
          if (Math.abs(v - VBK) < 5 && u > UB - 5 && u < -60) return false;
          return true;
        };
        let nt = 0;
        for (let i = 0; i < 900 && nt < 330; i++) {
          const u = U0 + (U1 - U0) * hz(i, 60), v = V0 + (V1 - V0) * hz(i, 61);
          const h = H(u, v), dens = 0.25 + 0.75 * liso(ZW, ZW + 25, h + (u > 20 ? 50 : 0)) * (h > 30 ? 1 : 0.4);
          if (hz(i, 62) > dens || !libre(u, v)) continue;
          nt++;
          const ht = 4 + 5 * hz(i, 66), rc = 2.6 + 2.0 * hz(i, 67);
          twu(plantas, u, v, h - 0.3, u, v, h + ht, 0.3, 6, cTronco, null);
          gema(plantas, E(u, v, h + ht + rc * 0.45), rc * M, rc * 0.9 * M, rc * M, hz(i, 68) * TAU, (hz(i, 69) < 0.5 ? cHoja : cHoja2).clone().multiplyScalar(0.8 + 0.3 * hz(i, 70)), true);
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(cortes, { desfase: 1 }, 3);
        poner(lago, { desfase: 3 }, 3, mAgua);
        poner(marcas, { desfase: 3 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(techos, {}, 3);
        poner(plantas, {}, 3);
        poner(equipo, {}, 4);
        poner(red, {}, 4, mAgua);
        const mVid = poner(vid, { desfase: 3 }, 4, []);
        const gDash = malla.geometria(dash), matDash = malla.material({ desfase: 5 });
        const mDash = new THREE.Mesh(gDash, matDash); mDash.frustumCulled = false; mDash.renderOrder = 5; scene.add(mDash); mAgua.push(matDash);
        const colDash = gDash.attributes.color.array;
        const lTop = sombra(0, 1, 0), cFondoT = cTubo.clone().multiplyScalar(lTop), cFondoA = cAguaO.clone(), cFlujo = cAgua.clone().multiplyScalar(lTop);
        for (const D of DASH) D.c0 = D.tipo === "tuberia" || D.tipo === "ramal" ? cFondoT : D.tipo === "tunel" ? cFondoA : cLago;

        // ================= la gente que pasa (sin rol) y los vehículos por los caminos
        const NP = clamp(p.personas | 0, 0, 8), NV = clamp(p.vehiculos | 0, 0, 3);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.mal.clone(), lin(COL.tierra_alta).multiplyScalar(0.8)];
        const GENTE = []; for (let i = 0; i < NP; i++) GENTE.push({ f0: hz(i, 100), vel: 1.0 + 0.4 * hz(i, 101), carril: (i % 2 ? 1 : -1) * (3.9 + 0.3 * hz(i, 102)) });
        const flP = NP ? ctx.flota("persona", NP, { tamano: K * 1.6, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i + p.semilla) % camisas.length], pose: () => "caminar" }) : null;
        const VEH = [{ tipo: "carro", ruta: "valle", f0: 0.15, vel: 7 }, { tipo: "camion", ruta: "acceso", f0: 0.55, vel: 5 }, { tipo: "camion", ruta: "valle", f0: 0.7, vel: 6 }].slice(0, NV);
        const flV = VEH.map((c, i) => ctx.flota(c.tipo, 1, { tamano: K * 1.5, orden: 6, luces: noche, semilla: (p.semilla + i * 7) % 991, pieza: p.id }));
        const cad = (pts) => { const o = []; let s = 0; pts.forEach((q, i) => { if (i) s += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]); o.push([q[0], q[1], s]); }); return o; };
        const RUTAS = { valle: cad(VALLEd), acceso: cad(ACC) };

        // ================= las luces de noche: puntos que brillan y sus charcos de luz
        const NL = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        luces.forEach(([u, v, h, a], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = 2.4; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        if (noche) { const ch = nueva();
          luces.forEach(([u, v, h]) => { const q = ch.pos.length / 3, R = Math.min(9, (h - ZV) * 1.1 + 2), n = 18, c0 = cLuz.clone().multiplyScalar(0.13);
            const hh = (u > CMU0 - 2 && u < CMU1 + 2 && v > CV0 && v < CV1) ? FZ + 0.08 : Math.max(ZV, H(u, v)) + 0.3;
            const C = E(u, v, hh); ch.pos.push(C[0], C[1], C[2]); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const P = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), hh); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          const mCh = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mCh.frustumCulled = false; mCh.renderOrder = 5; scene.add(mCh); }

        return { id: p.id, K, M, ux, uy, W, E, mats, mAgua, vidrio: mVid ? mVid.material : null, BV: noche ? 1.7 : 1.0,
          DASH, colDash, gDash, cFlujo, EXC, mNivel, zC0, zC1, flP, GENTE, flV, VEH, RUTAS, matP };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        for (const m of s.mAgua) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        if (s.vidrio) s.vidrio.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        // las excitatrices: sin un evento encima giran solas (como siempre). Con un «turbinar» sobre la pieza MANDA el evento
        // (m489; A1/A2): quieta mientras su «unidad-N» es 0 y solidaria con su rodete («giro-N» = la fracción de vuelta, 0–1,
        // que lleva el eje: el mismo ángulo que el aro del evento). Lo que el evento escribió está en ctx.cuadro.fases[id]
        const F = ctx.cuadro.fases && ctx.cuadro.fases[s.id], manda = !!F && Object.keys(F).some((n) => RE_FASE.test(n));
        s.EXC.forEach((e, k) => {
          if (!e.m) return;
          let a = e.f + e.w * t;
          if (manda) { const g = "giro-" + (k + 1);
            a = g in F ? e.f - TAU * ctx.fase(s.id, g) : e.f + (ctx.fase(s.id, "unidad-" + (k + 1)) > 0 ? e.w * t : 0); }
          e.m.rotation.set(0, a, 0);
        });
        // el nivel de la chimenea sube y baja un poco (ilustrativo)
        if (s.mNivel) { const f = 1 + 0.06 * Math.sin(t * 0.9) + 0.02 * Math.sin(t * 2.3 + 1); s.mNivel.scale.set(1, Math.max(1e-3, f), 1); }
        // el agua que corre: pulsos
        for (const D of s.DASH) {
          const lam = D.tipo === "tunel" || D.tipo === "tuberia" ? 18 : 8;
          const f = (((D.s / lam - t * D.vel / lam) % 1) + 1) % 1, a = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * f), 3);
          const c0 = D.c0, c1 = s.cFlujo, rr = c0.r + (c1.r - c0.r) * a, gg = c0.g + (c1.g - c0.g) * a, bb = c0.b + (c1.b - c0.b) * a;
          for (let j = 0; j < 4; j++) { const o = (D.i0 + j) * 3; s.colDash[o] = rr; s.colDash[o + 1] = gg; s.colDash[o + 2] = bb; }
        }
        s.gDash.attributes.color.needsUpdate = true;
        // la gente: pasa por el camino del valle (posición = función de t)
        const enRuta = (R, sAbs) => { const Lr = R[R.length - 1][2]; let x = ((sAbs % (2 * Lr)) + 2 * Lr) % (2 * Lr), dir = 1; if (x > Lr) { x = 2 * Lr - x; dir = -1; }
          let k = 0; while (k + 2 < R.length && R[k + 1][2] < x) k++;
          const A = R[k], B = R[k + 1], f = (x - A[2]) / ((B[2] - A[2]) || 1), du = B[0] - A[0], dv = B[1] - A[1], l = Math.hypot(du, dv) || 1;
          return { u: A[0] + du * f, v: A[1] + dv * f, du: dir * du / l, dv: dir * dv / l }; };
        if (s.flP) {
          const R = s.RUTAS.valle, Lr = R[R.length - 1][2];
          s.GENTE.forEach((g, i) => {
            const q = enRuta(R, g.f0 * 2 * Lr + t * g.vel), u = q.u - q.dv * g.carril, v = q.v + q.du * g.carril;
            const [x, y] = s.W(u, v), dx = q.du * s.ux - q.dv * s.uy, dy = q.du * s.uy + q.dv * s.ux;
            s.flP.poner(i, x, y, dx, dy, 1, 0, g.vel);
          });
          s.flP.listo();
        }
        // los vehículos: van y vuelven por su camino, por su carril
        s.VEH.forEach((c, i) => {
          const R = s.RUTAS[c.ruta], Lr = R[R.length - 1][2], q = enRuta(R, c.f0 * 2 * Lr + t * c.vel), lado = 1.4;
          const u = q.u + q.dv * lado, v = q.v - q.du * lado;
          const [x, y] = s.W(u, v), dx = q.du * s.ux - q.dv * s.uy, dy = q.du * s.uy + q.dv * s.ux;
          s.flV[i].poner(0, x, y, dx, dy, 1, 0, c.vel); s.flV[i].listo();
        });
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
