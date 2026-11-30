// Pieza «redbarrio» (ficha: redbarrio.json; reglas: scripts/maqueta_tipos/redbarrio.py): la red de distribución de un
// barrio GENÉRICO (sin marca, sin la forma de una subestación real, sin tensiones), de cerca. Centrada en `lugar` (el
// centro del predio) y orientada por `rumbo` (u: de la subestación hacia la esquina, a lo largo de la calle; v: a su
// izquierda). Todo en METROS × `tamano`.
// - LA SUBESTACIÓN chica al fondo: patio de grava con malla, la línea de alta que llega por detrás a un pórtico, el
//   transformador de alta a media (tanque con radiadores, aisladores altos y bajos, conservador), interruptores, la
//   caseta de control y el pórtico de salida de la línea de media.
// - LA CALLE: asfalto con su raya, aceras con bordillo, la esquina con una calle transversal; postes de concreto con
//   cruceta y aisladores (media arriba) y un bastidor de baja abajo; luminarias en uno de cada dos.
// - EL POSTE DEL TRANSFORMADOR: cortacircuitos, bajantes y un transformador de poste de media a baja que alimenta el
//   conductor de baja; de los postes sale la ACOMETIDA aérea de cada casa a su gancho y baja a la caja del MEDIDOR, en el
//   límite con la calle y de frente a ella.
// - LAS CASAS: block con zócalo, losa con pretil o lámina a dos aguas, tinaco, puerta y ventanas con marco y barrotes;
//   algunas con muro al frente. La casa protagonista tiene corredor con su familia; una tienda de esquina con toldo,
//   mostrador y estantes. Carros estacionados, dos que pasan por la transversal, gente en la acera.
// - CON VIDA (todo función de t): desde `viaje_desde` la energía recorre la cadena en pulsos del acento (alta → el
//   transformador de la subestación → media por los postes → el transformador de poste → baja → acometida → la casa) y
//   cada casa enciende sus ventanas cuando le llega; la gente camina, los carros pasan.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto. «resaltar» la pieza aviva todo; los cables, más.
(function (MAQ) {
  const HL = 0.3, TAU = 2 * Math.PI;
  const LW = 9, SUB_U0 = -46, U_CALLE0 = 0, V_POSTE = 4, H_MEDIA = 10.45, H_BAJA = 7.8, V_FACHADA = 6.5, V_PAD = 24;
  const H_POSTE = 11, TR_AT = [-24, -2.5], GROSOR = 3.2;
  // lo mismo que geometria() de redbarrio.py
  const geometria = (casas, postes) => {
    const nA = Math.floor((casas + 1) / 2), nB = casas - nA, U1 = U_CALLE0 + 4 + Math.max(nA, nB) * LW + 2;
    const pu0 = U_CALLE0 + 2, pu1 = U1 - 2, P = Math.max(2, postes), pu = [];
    for (let j = 0; j < P; j++) pu.push(pu0 + (pu1 - pu0) * j / (P - 1));
    const iP = Math.floor(nA / 2), uP = U_CALLE0 + 4 + LW * (iP + 0.5);
    let jH = 0; for (let j = 1; j < P; j++) if (Math.abs(pu[j] - uP) < Math.abs(pu[jH] - uP)) jH = j;
    const jT = jH > 0 ? jH - 1 : Math.min(1, P - 1);
    return { nA, nB, U1, pu, iP, uP, jH, jT, PAD: { u0: SUB_U0, u1: U1 + 13, v0: -V_PAD, v1: V_PAD } };
  };
  MAQ.PIEZAS.redbarrio = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.3), cPasto2 = tonos.campo2.clone();
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.9);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.4).multiplyScalar(0.85);
      const cCalle = tonos.calle.clone().multiplyScalar(dia ? 0.9 : 1), cBanq = tonos.pavimento.clone().lerp(tonos.muro, 0.3);
      const cBord = cBanq.clone().multiplyScalar(0.8), cRaya = tonos.linea.clone().lerp(tonos.pavimento, 0.2);
      const cMuros = [tonos.muro.clone(), tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.3), tonos.muro.clone().lerp(lin(COL.costa), 0.35),
        tonos.muro.clone().lerp(tonos.secundario, 0.22), tonos.muro.clone().lerp(tonos.verde, 0.2), tonos.muro.clone().lerp(tonos.arena, 0.4)];
      const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.45);
      const cZocalo = tonos.muro.clone().lerp(tonos.asfalto, 0.45), cLosa = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(0.9);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.72);
      const cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.55);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cAcero = tonos.linea.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.85);
      const cLamina = tonos.techo.clone().lerp(tonos.linea, 0.25), cLaminaO = cLamina.clone().multiplyScalar(0.78);
      const cTeja = tonos.techo.clone().lerp(lin(COL.tierra_alta), 0.35);
      const cVidrioA = tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.45), cVidrio = lin(COL.luces).lerp(lin(COL.costa), 0.15);
      const cPuerta = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.35).multiplyScalar(0.75);
      const cTronco = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cHoja = tonos.verde.clone().multiplyScalar(0.8), cHoja2 = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.25).multiplyScalar(0.85);
      const cPorcel = tonos.linea.clone().lerp(tonos.muro, 0.3), cTrafo = tonos.pavimento.clone().lerp(tonos.linea, 0.35), cTrafoO = cTrafo.clone().multiplyScalar(0.78);
      const cCable = tonos.asfalto.clone().lerp(tonos.linea, 0.25).multiplyScalar(oscuro ? 1.6 : 0.6);
      const cAcento = lin(COL.acento).multiplyScalar(oscuro ? 1.6 : 1.15);
      const cToldo = tonos.secundario.clone().lerp(tonos.mal, 0.3), cToldo2 = tonos.linea.clone().lerp(tonos.muro, 0.4);
      const cProd = [tonos.secundario.clone(), tonos.mal.clone(), tonos.bien.clone(), tonos.medio.clone(), lin(COL.costa)];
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
          cara(acc, V, k === 0 && op.tope ? op.tope : (op.lados && k > 0 ? op.lados : col), m);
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
      const puntos = (col) => new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: 1 }, cA: { value: col } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
          " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 56.0) : 0.0; }",
        fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
          " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
          " float a = min(vK.x, 1.0) * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });

      return piezas.map((p, np) => {
        const G = geometria(p.casas | 0, p.postes | 0), { nA, nB, U1, pu, iP, uP, jH, jT, PAD } = G, P = pu.length;
        const UC = (PAD.u0 + PAD.u1) / 2;
        const K = p.tamano, M = metros(1) * K;
        const DESP = p.despejar !== false, PORCHE = p.porche !== false, FAMT = clamp(+p.familia_tamano || 1.35, 1, 1.5);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u0, v) => { const u = u0 - UC; return [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M]; };
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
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
        const losa = (acc, u0, u1, v0, v1, cu, cv, h, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0), q0 = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, Q = E(uu, vv, h), c = colf(uu, vv);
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
        const mats = [], mCab = [];
        const poner = (acc, op, orden, lista) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); (lista || mats).push(m.material); return m; };
        const suelo = nueva(), marcas = nueva(), solido = nueva(), techos = nueva(), plantas = nueva(), equipo = nueva(), cables = nueva();
        const flF = nueva(), flA = nueva(), SEG = [];          // los conductores por donde viaja la energía: el mismo tubo en dos colores
        const luces = [];      // [u, v, h, alfa, casa (−1 = siempre, −2 = la luz del porche)]
        const porLuz = nueva(), PORCHE_LUZ = [];               // el globo encendido del porche y dónde está
        const hitos = [];      // [u, v, h, sv]: donde la energía cambia de tensión (los transformadores) y llega (el medidor)

        // ---- un conductor con catenaria: fijo, o por donde viaja la energía (sv de A a B: el avance de la cadena 0–1)
        const cable = (A, B, sag, rr, svA, svB) => {
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(3, Math.min(12, Math.round(L / 3))), pts = [];
          for (let i = 0; i <= n; i++) { const f = i / n; pts.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f - sag * 4 * f * (1 - f)]); }
          for (let i = 0; i < n; i++) {
            if (svA === undefined || svA === null) { twu(cables, ...pts[i], ...pts[i + 1], rr, 4, cCable, null); continue; }
            const i0 = flF.pos.length / 3;
            twu(flF, ...pts[i], ...pts[i + 1], rr * GROSOR, 6, cCable, null);     // agrandados para leerse a la distancia de la escena
            twu(flA, ...pts[i], ...pts[i + 1], rr * GROSOR, 6, cAcento, null);
            SEG.push([i0, flF.pos.length / 3, svA + (svB - svA) * (i + 0.5) / n]);
          }
        };
        // el avance de la cadena: alta 0–0.12 · transformador 0.12–0.15 · media 0.15–0.55 · poste 0.55–0.62 · baja 0.62–0.85 · acometida 0.85–1
        const svAlta = (u) => 0.12 * clamp((u - SUB_U0) / (TR_AT[0] - SUB_U0), 0, 1);
        const svMedia = (u) => 0.15 + 0.40 * (u - TR_AT[0]) / (pu[jT] - TR_AT[0]);
        const dB = Math.max(4, Math.abs(pu[jH] - pu[jT]));
        const svBaja = (u) => 0.62 + 0.23 * Math.abs(u - pu[jT]) / dB;

        // ================= el suelo: grama con faldón, la subestación en grava, la calle, las aceras, la transversal
        losa(suelo, PAD.u0, PAD.u1, PAD.v0, PAD.v1, 4, 4, HL, (u, v) => cPasto.clone().lerp(cPasto2, ruido(u, v, 16, 3)).multiplyScalar(0.88 + 0.12 * ruido(u, v, 5, 4)));
        const cFaldon = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(0.7);
        for (const s of [-1, 1]) {
          const uu = s < 0 ? PAD.u0 : PAD.u1, vv = s < 0 ? PAD.v0 : PAD.v1;
          quad(solido, [[uu, PAD.v0, 0], [uu, PAD.v1, 0], [uu, PAD.v1, HL], [uu, PAD.v0, HL]], cFaldon, haciaU(s));
          quad(solido, [[PAD.u0, vv, 0], [PAD.u1, vv, 0], [PAD.u1, vv, HL], [PAD.u0, vv, HL]], cFaldon, haciaV(s));
        }
        const SUB = { u0: -40, u1: -7, v0: -14, v1: 14 };
        losa(suelo, SUB.u0, SUB.u1, SUB.v0, SUB.v1, 1.5, 1.5, HL + 0.04, (u, v) => cGrava.clone().multiplyScalar(0.86 + 0.18 * ruido(u, v, 1.2, 5)));
        // la calle (con su raya discontinua), la entrada a la subestación y la transversal
        const hC = HL + 0.03, hA = HL + 0.17;
        losa(suelo, -7, U1, -3.5, 3.5, 2, 1.75, hC, (u, v) => cCalle.clone().multiplyScalar(0.9 + 0.1 * ruido(u, v, 4, 8)));
        losa(suelo, U1, U1 + 8, PAD.v0, PAD.v1, 2, 2, hC, (u, v) => cCalle.clone().multiplyScalar(0.9 + 0.1 * ruido(u, v, 4, 9)));
        for (let u = U_CALLE0 + 1; u < U1 - 2; u += 4) quad(marcas, [[u, -0.08, hC + 0.01], [u + 2, -0.08, hC + 0.01], [u + 2, 0.08, hC + 0.01], [u, 0.08, hC + 0.01]], cRaya);
        for (let v = PAD.v0 + 1; v < PAD.v1 - 1; v += 4) if (Math.abs(v) > 5) quad(marcas, [[U1 + 3.92, v, hC + 0.01], [U1 + 4.08, v, hC + 0.01], [U1 + 4.08, v + 2, hC + 0.01], [U1 + 3.92, v + 2, hC + 0.01]], cRaya);
        // el paso de cebra en la esquina
        for (let v = -3.2; v < 3.2; v += 0.9) quad(marcas, [[U1 - 2.6, v, hC + 0.01], [U1 - 0.6, v, hC + 0.01], [U1 - 0.6, v + 0.5, hC + 0.01], [U1 - 2.6, v + 0.5, hC + 0.01]], cRaya);
        // las aceras con bordillo (a los dos lados de la calle y del otro lado de la transversal)
        const acera = (u0, u1, v0, v1) => {
          losa(suelo, u0, u1, v0, v1, 1.5, Math.max(0.5, v1 - v0), hA, (u, v) => cBanq.clone().multiplyScalar(0.92 + 0.1 * ruido(u, v, 1.0, 10)));
          cw(solido, u0, u1, v0, v1, hC, hA, cBord, { sinTope: true });
          for (let u = u0 + 1; u < u1; u += 1.0) quad(marcas, [[u, v0, hA + 0.005], [u + 0.03, v0, hA + 0.005], [u + 0.03, v1, hA + 0.005], [u, v1, hA + 0.005]], cBord);
        };
        acera(U_CALLE0 - 6, U1, 3.5, 5.5); acera(U_CALLE0 - 6, U1, -5.5, -3.5);
        acera(U1 + 8, U1 + 10, PAD.v0, PAD.v1);
        acera(U1 - 0.01, U1 + 0.01, PAD.v0, -5.5); acera(U1 - 0.01, U1 + 0.01, 5.5, PAD.v1);
        // los frentes de lote (tierra apisonada y grama entre acera y fachada)
        losa(suelo, U_CALLE0 - 6, U1, 5.5, V_FACHADA, 1.5, 1, HL + 0.06, (u, v) => cTierra.clone().multiplyScalar(0.92 + 0.1 * ruido(u, v, 2, 11)));
        losa(suelo, U_CALLE0 - 6, U1, -V_FACHADA, -5.5, 1.5, 1, HL + 0.06, (u, v) => cTierra.clone().multiplyScalar(0.92 + 0.1 * ruido(u, v, 2, 12)));

        // ================= LA SUBESTACIÓN
        // la malla perimetral (postes, dos alambres y el velo de malla) con el portón hacia la calle
        { const hc = 2.4, lados = [[SUB.u0, SUB.v0, SUB.u1, SUB.v0], [SUB.u1, SUB.v0, SUB.u1, SUB.v1], [SUB.u1, SUB.v1, SUB.u0, SUB.v1], [SUB.u0, SUB.v1, SUB.u0, SUB.v0]];
          lados.forEach(([ua, va, ub, vb], k) => {
            const L = Math.hypot(ub - ua, vb - va), n = Math.round(L / 3);
            const corte = k === 1 ? [-3.5, 3.5] : null;        // el portón (v) en el lado de la calle
            for (let q = 0; q <= n; q++) { const u = ua + (ub - ua) * q / n, v = va + (vb - va) * q / n;
              if (corte && v > corte[0] + 0.2 && v < corte[1] - 0.2) continue;
              twu(solido, u, v, HL, u, v, HL + hc + 0.3, 0.05, 8, cMetal, cMetalO); }
            const tramos = corte ? [[va, corte[0]], [corte[1], vb]].map(([a, b]) => [ua, Math.min(a, b), ua, Math.max(a, b)]) : [[ua, va, ub, vb]];
            for (const [a0, b0, a1, b1] of tramos) {
              for (const hh of [HL + 0.15, HL + hc, HL + hc + 0.25]) twu(solido, a0, b0, hh, a1, b1, hh, 0.022, 4, cMetal, null);
              const LL = Math.hypot(a1 - a0, b1 - b0), du = (a1 - a0) / LL, dv = (b1 - b0) / LL;
              for (let s = 0.4; s < LL; s += 0.8) twu(solido, a0 + du * s, b0 + dv * s, HL + 0.15, a0 + du * s, b0 + dv * s, HL + hc, 0.008, 3, cMetalO, null);
            }
          });
          for (const [v0, s] of [[-3.5, 1], [3.5, -1]]) {        // dos hojas abiertas hacia adentro
            const eu = SUB.u1 - 3.3 * Math.sin(1.0), ev = v0 + s * 3.3 * Math.cos(1.0);
            for (const hh of [HL + 0.15, HL + 2.1]) twu(solido, SUB.u1, v0, hh, eu, ev, hh, 0.04, 6, cMetal, null);
            for (let f = 0; f <= 1.001; f += 0.2) twu(solido, SUB.u1 + (eu - SUB.u1) * f, v0 + (ev - v0) * f, HL + 0.15, SUB.u1 + (eu - SUB.u1) * f, v0 + (ev - v0) * f, HL + 2.1, 0.02, 4, cMetal, null);
          }
          losa(suelo, SUB.u1, U_CALLE0 - 6, -3.5, 3.5, 1, 1.75, hC, () => cCalle);
        }
        // la línea de alta que llega por detrás: torre de celosía afuera del predio y el pórtico de entrada
        const portico = (u, v0, v1, h, perfil) => {
          for (const v of [v0, v1]) { cw(equipo, u - 0.3, u + 0.3, v - 0.3, v + 0.3, HL, HL + 0.5, cConcreto, { tope: cConcretoO });
            for (const [du, dv] of [[-0.22, -0.22], [0.22, -0.22], [0.22, 0.22], [-0.22, 0.22]]) twu(equipo, u + du, v + dv, HL + 0.5, u + du * 0.5, v + dv * 0.5, HL + h, perfil, 4, cAcero, null);
            for (let hh = HL + 1.5; hh < HL + h - 0.5; hh += 1.5) { twu(equipo, u - 0.2, v - 0.2, hh, u + 0.2, v + 0.2, hh + 1.5, 0.025, 3, cAcero, null); twu(equipo, u + 0.2, v - 0.2, hh, u - 0.2, v + 0.2, hh + 1.5, 0.025, 3, cAcero, null); } }
          cw(equipo, u - 0.25, u + 0.25, v0, v1, HL + h - 0.5, HL + h, cAcero, { tope: cMetalO });
          for (let v = v0 + 0.6; v < v1 - 0.4; v += 0.8) twu(equipo, u, v, HL + h - 0.5, u, v + 0.8, HL + h, 0.02, 3, cAcero, null);
        };
        { const u = SUB_U0 + 2, hT = 17;                       // la torre (afuera, al fondo)
          for (const [du, dv] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) twu(equipo, u + du, dv, HL, u + du * 0.25, dv * 0.25, HL + hT, 0.08, 5, cAcero, null);
          for (let hh = HL + 1.5, w = 1.45; hh < HL + hT - 1; hh += 2, w *= 0.86) {
            const w2 = w * 0.86;
            for (const s of [-1, 1]) { twu(equipo, u - w, s * w, hh, u + w2, s * w2, hh + 2, 0.03, 3, cAcero, null); twu(equipo, u + w, s * w, hh, u - w2, s * w2, hh + 2, 0.03, 3, cAcero, null);
              twu(equipo, s * w + u, -w, hh, s * w2 + u, w2, hh + 2, 0.03, 3, cAcero, null); twu(equipo, s * w + u, w, hh, s * w2 + u, -w2, hh + 2, 0.03, 3, cAcero, null); } }
          cw(equipo, u - 0.25, u + 0.25, -4.2, 4.2, HL + hT - 3.3, HL + hT - 3.0, cAcero);
          cw(equipo, u - 0.25, u + 0.25, -2.5, 2.5, HL + hT - 0.3, HL + hT, cAcero);
          for (const v of [-3.5, 0, 3.5]) cilU(equipo, u, v, HL + hT - 4.4, HL + hT - 3.3, 0.12, 10, cPorcel, null);
        }
        portico(-36, -5, 5, 11.5, 0.07);
        portico(-11, 1.5, 7, 9.6, 0.06);
        // el transformador de alta a media: losa, tanque con costillas, radiadores, conservador, aisladores altos y bajos
        const [tu, tv] = TR_AT;
        { cw(equipo, tu - 3.6, tu + 3.6, tv - 3.2, tv + 3.2, HL, HL + 0.35, cConcreto, { tope: cConcretoO });
          cw(equipo, tu - 2.0, tu + 2.0, tv - 1.4, tv + 1.4, HL + 0.35, HL + 3.4, cTrafo, { tope: cTrafoO });
          for (let u = tu - 1.8; u <= tu + 1.81; u += 0.6) for (const s of [-1, 1]) cw(equipo, u - 0.04, u + 0.04, tv + s * 1.4, tv + s * 1.48, HL + 0.45, HL + 3.3, cTrafoO);
          for (const s of [-1, 1]) for (let k = 0; k < 9; k++) {             // los radiadores (aletas)
            const u = tu - 1.6 + k * 0.4; cw(equipo, u - 0.05, u + 0.05, tv + s * 1.6, tv + s * 2.6, HL + 0.8, HL + 3.0, cTrafoO.clone().multiplyScalar(0.95 + 0.05 * (k % 2)), { tope: cTrafo }); }
          for (const s of [-1, 1]) twu(equipo, tu - 1.8, tv + s * 2.1, HL + 3.05, tu + 1.8, tv + s * 2.1, HL + 3.05, 0.08, 8, cTrafo, cTrafoO);
          twu(equipo, tu - 1.5, tv - 1.0, HL + 4.3, tu - 1.5, tv + 1.0, HL + 4.3, 0.42, 16, cTrafo, cTrafoO);      // el conservador
          for (const s of [-1, 1]) twu(equipo, tu - 1.5, tv + s * 0.8, HL + 3.4, tu - 1.5, tv + s * 0.8, HL + 3.9, 0.05, 6, cMetalO, null);
          for (let k = 0; k < 3; k++) { const v = tv - 0.9 + k * 0.9;
            for (let hh = HL + 3.4; hh < HL + 5.3; hh += 0.18) cilU(equipo, tu - 0.3, v, hh, hh + 0.12, 0.17, 12, cPorcel, null, 0.12);   // los de alta
            cilU(equipo, tu - 0.3, v, HL + 5.3, HL + 5.5, 0.06, 8, cMetal, cMetalO);
            for (let hh = HL + 3.4; hh < HL + 4.3; hh += 0.15) cilU(equipo, tu + 1.3, v, hh, hh + 0.1, 0.12, 12, cPorcel, null, 0.09);    // los de media
            cilU(equipo, tu + 1.3, v, HL + 4.3, HL + 4.45, 0.05, 8, cMetal, cMetalO); }
          hitos.push([tu, tv, HL + 3.6, 0.135]);
        }
        // los interruptores de alta (tres columnas de aisladores sobre su caja) y los de media
        const interruptor = (u, v, h) => { cw(equipo, u - 0.5, u + 0.5, v - 0.5, v + 0.5, HL, HL + 0.3, cConcreto);
          twu(equipo, u, v, HL + 0.3, u, v, HL + 1.6, 0.1, 8, cAcero, null);
          cw(equipo, u - 0.35, u + 0.35, v - 0.35, v + 0.35, HL + 1.6, HL + 2.3, cMetal, { tope: cMetalO });
          for (let hh = HL + 2.3; hh < HL + h; hh += 0.16) cilU(equipo, u, v, hh, hh + 0.11, 0.14, 12, cPorcel, null, 0.1); };
        for (const v of [-3.4, -2.5, -1.6]) interruptor(-31, v, 4.6);
        for (const v of [2.5, 4, 5.5]) interruptor(-15, v, 3.6);
        // la caseta de control: block, losa con pretil, puerta, ventana, lámpara
        { const u0 = -38.5, u1 = -31.5, v0 = 7.5, v1 = 12.5, h = 3.2, cm = cBlock.clone();
          cw(solido, u0, u1, v0, v1, HL, HL + h, cm, { tope: cLosa });
          cw(solido, u0 - 0.05, u1 + 0.05, v0 - 0.05, v1 + 0.05, HL, HL + 0.45, cZocalo, { sinTope: true });
          cw(techos, u0 - 0.3, u1 + 0.3, v0 - 0.3, v1 + 0.3, HL + h, HL + h + 0.2, cLosa);
          for (const [a0, a1, b0, b1] of [[u0 - 0.3, u1 + 0.3, v0 - 0.3, v0 - 0.1], [u0 - 0.3, u1 + 0.3, v1 + 0.1, v1 + 0.3], [u0 - 0.3, u0 - 0.1, v0 - 0.3, v1 + 0.3], [u1 + 0.1, u1 + 0.3, v0 - 0.3, v1 + 0.3]])
            cw(techos, a0, a1, b0, b1, HL + h + 0.2, HL + h + 0.55, cConcreto, { tope: cConcretoO });
          for (let hh = HL + 0.7; hh < HL + h - 0.1; hh += 0.4) quad(marcas, [[u1 + 0.015, v0, hh], [u1 + 0.015, v1, hh], [u1 + 0.015, v1, hh + 0.025], [u1 + 0.015, v0, hh + 0.025]], cm.clone().multiplyScalar(0.82), haciaU(1));
          quad(solido, [[u1 + 0.03, 8.3, HL + 0.05], [u1 + 0.03, 9.3, HL + 0.05], [u1 + 0.03, 9.3, HL + 2.2], [u1 + 0.03, 8.3, HL + 2.2]], cPuerta.clone().lerp(cMetal, 0.4), haciaU(1));
          quad(solido, [[u1 + 0.03, 10.3, HL + 1.3], [u1 + 0.03, 11.8, HL + 1.3], [u1 + 0.03, 11.8, HL + 2.3], [u1 + 0.03, 10.3, HL + 2.3]], cVidrioA, haciaU(1));
          for (let k = 0; k <= 4; k++) twu(solido, u1 + 0.06, 10.3 + k * 0.375, HL + 1.3, u1 + 0.06, 10.3 + k * 0.375, HL + 2.3, 0.02, 4, cMetal, null);
          cw(solido, u1 + 0.03, u1 + 0.3, 8.6, 9.0, HL + 2.4, HL + 2.6, cHueco);
          luces.push([u1 + 0.3, 8.8, HL + 2.4, 0.8, -1]); }
        // las lámparas del patio
        for (const [u, v] of [[-20, 10], [-28, -10]]) {
          twu(solido, u, v, HL, u, v, HL + 7, 0.08, 10, cMetal, cHueco);
          cw(solido, u - 0.25, u + 0.25, v - 0.25, v + 0.25, HL + 7, HL + 7.25, cHueco);
          luces.push([u, v, HL + 6.95, 0.9, -1]); }
        // los conductores dentro de la subestación: de la torre al pórtico, al interruptor, al transformador; de media al pórtico de salida
        { const uT = SUB_U0 + 2;
          [-3.5, 0, 3.5].forEach((v, k) => {
            const vi = -3.4 + k * 0.9, vb = tv - 0.9 + k * 0.9;
            cable([uT, v, HL + 13], [-36, -3.4 + k * 3.4, HL + 11], 0.5, 0.035, svAlta(uT), svAlta(-36));
            cable([-36, -3.4 + k * 3.4, HL + 11], [-31, vi, HL + 4.6], 0.15, 0.03, svAlta(-36), svAlta(-31));
            cable([-31, vi, HL + 4.6], [tu - 0.3, vb, HL + 5.5], 0.2, 0.03, svAlta(-31), 0.12);
            const vo = 2.5 + k * 1.5;
            cable([tu + 1.3, vb, HL + 4.45], [-15, vo, HL + 3.6], 0.15, 0.03, 0.15, svMedia(-15));
            cable([-15, vo, HL + 3.6], [-11, 3 + k, HL + 9.1], 0.1, 0.03, svMedia(-15), svMedia(-11));
            cable([-11, 3 + k, HL + 9.1], [pu[0], V_POSTE - 0.9 + k * 0.9, H_MEDIA + HL], 0.35, 0.03, svMedia(-11), svMedia(pu[0]));
          });
        }

        // ================= LOS POSTES: concreto con cruceta y aisladores de media, bastidor de baja, luminaria en uno de cada dos
        const hBaja = [H_BAJA - 0.4, H_BAJA, H_BAJA + 0.4], vBaja = V_POSTE - 0.32;
        pu.forEach((u, j) => {
          const v = V_POSTE;
          cilU(solido, u, v, HL + 0.17, HL + H_POSTE, 0.19, 14, cConcreto, cConcretoO, 0.12);
          cilU(solido, u, v, HL + 0.17, HL + 0.6, 0.23, 14, cConcretoO, null, 0.2);
          cw(solido, u - 0.07, u + 0.07, v - 1.25, v + 1.25, HL + H_MEDIA - 0.55, HL + H_MEDIA - 0.4, cConcretoO, { tope: cConcreto });
          for (const s of [-1, 1]) twu(solido, u, v, HL + H_MEDIA - 1.3, u, v + s * 0.85, HL + H_MEDIA - 0.5, 0.025, 4, cMetalO, null);
          for (const dv of [-0.9, 0, 0.9]) { cilU(solido, u, v + dv, HL + H_MEDIA - 0.4, HL + H_MEDIA - 0.3, 0.06, 8, cMetal, null);
            for (let hh = HL + H_MEDIA - 0.3; hh < HL + H_MEDIA - 0.05; hh += 0.08) cilU(solido, u, v + dv, hh, hh + 0.06, 0.1, 10, cPorcel, cPorcel, 0.07); }
          // el bastidor de baja (pletina con tres carretes)
          cw(solido, u - 0.04, u + 0.04, vBaja - 0.06, vBaja + 0.12, HL + hBaja[0] - 0.2, HL + hBaja[2] + 0.2, cMetalO);
          for (const hh of hBaja) twu(solido, u - 0.06, vBaja - 0.04, HL + hh, u + 0.06, vBaja - 0.04, HL + hh, 0.07, 8, cPorcel, cPorcel);
          if (j % 2 === 0) {                                  // la luminaria hacia la calle
            twu(solido, u, v - 0.18, HL + 6.6, u, v - 1.6, HL + 7.1, 0.045, 6, cMetal, null);
            cw(solido, u - 0.22, u + 0.22, v - 2.15, v - 1.45, HL + 6.95, HL + 7.18, cMetalO, { tope: cMetal });
            luces.push([u, v - 1.8, HL + 6.9, 0.95, -1]);
          }
        });
        // la media por los postes (tres conductores) y la baja (tres, más abajo)
        for (let j = 0; j + 1 < P; j++) {
          const a = pu[j], b = pu[j + 1];
          [-0.9, 0, 0.9].forEach((dv) => cable([a, V_POSTE + dv, HL + H_MEDIA], [b, V_POSTE + dv, HL + H_MEDIA], 0.35, 0.028, svMedia(a), svMedia(b)));
          hBaja.forEach((hh) => cable([a, vBaja - 0.07, HL + hh], [b, vBaja - 0.07, HL + hh], 0.45, 0.03, svBaja(a), svBaja(b)));
        }
        // el poste del transformador: cortacircuitos, bajantes, el transformador de media a baja y su salida a la baja
        { const u = pu[jT], v = V_POSTE, vt = v + 0.62, h0 = HL + 8.6, h1 = HL + 9.75;
          cw(solido, u - 0.07, u + 0.07, v - 0.9, v + 0.9, HL + H_MEDIA - 1.5, HL + H_MEDIA - 1.36, cConcretoO);
          for (const dv of [-0.6, 0.6]) {
            twu(solido, u + 0.03, v + dv, HL + H_MEDIA - 1.36, u + 0.12, v + dv, HL + H_MEDIA - 0.95, 0.05, 6, cPorcel, null);
            cable([u, v + dv * 1.5, HL + H_MEDIA - 0.05], [u + 0.12, v + dv, HL + H_MEDIA - 0.95], 0.02, 0.015, svMedia(u), 0.56);
            cable([u + 0.12, v + dv, HL + H_MEDIA - 1.36], [u + 0.1, vt + dv * 0.4, h1 + 0.35], 0.05, 0.015, 0.56, 0.58);
          }
          // los dos herrajes que lo cuelgan del poste
          for (const hh of [h0 + 0.2, h1 - 0.2]) cw(solido, u - 0.12, u + 0.12, v, vt - 0.3, hh - 0.05, hh + 0.05, cMetalO);
          cilU(solido, u, vt, h0, h1, 0.36, 18, cTrafo, cTrafoO);
          for (let hh = h0 + 0.15; hh < h1 - 0.1; hh += 0.2) cilU(solido, u, vt, hh, hh + 0.05, 0.385, 18, cTrafoO, null);
          cilU(solido, u, vt, h1, h1 + 0.08, 0.38, 18, cTrafoO, cTrafo);
          for (const dv of [-0.16, 0.16]) cilU(solido, u + 0.1, vt + dv, h1 + 0.08, h1 + 0.35, 0.05, 8, cPorcel, cPorcel);
          for (const dv of [-0.2, 0, 0.2]) cilU(solido, u - 0.36, vt + dv, h0 + 0.7, h0 + 0.85, 0.04, 6, cPorcel, cPorcel);
          hBaja.forEach((hh, k) => cable([u - 0.38, vt + (k - 1) * 0.2, h0 + 0.8], [u, vBaja - 0.07, HL + hh], 0.05, 0.02, 0.6, 0.62));
          hitos.push([u, vt, (h0 + h1) / 2, 0.59]);
        }

        // ================= LAS CASAS (lado +v: nA, la protagonista en iP; lado −v: nB, la tienda en la esquina)
        const casas = [];
        for (let k = 0; k < nA; k++) casas.push({ s: 1, k });
        for (let k = 0; k < nB; k++) casas.push({ s: -1, k });
        const iProt = iP, iTienda = nB ? nA + nB - 1 : -1;
        const vid = casas.map(() => nueva());                 // el vidrio encendido de cada casa (una malla por casa)
        const svFin = [];
        casas.forEach(({ s, k }, i) => {
          const prot = i === iProt, tienda = i === iTienda;
          const uc = U_CALLE0 + 4 + LW * (k + 0.5), w = LW - 0.8 - 0.8 * hz(i, 20);
          const sb = prot ? 2.6 : tienda ? 0 : hz(i, 21) < 0.35 ? 1.6 + 0.6 * hz(i, 22) : 0;
          const fvA = V_FACHADA + sb, fv = s * fvA, d = 8 + 2.2 * hz(i, 23), vt = fv + s * d;
          const dos = !prot && !tienda && hz(i, 24) < 0.3 && !(DESP && s < 0 && Math.abs(uc - uP) < 14), h =   // enfrente de la protagonista, de una planta: la toma de la casa pasa por encima
          dos ? 5.8 : 3.0 + 0.3 * hz(i, 25);
          const lamina = !dos && !prot && !tienda && hz(i, 26) < 0.35;
          const cm = (prot ? cMuros[2] : cMuros[Math.floor(hz(i, 27) * cMuros.length) % cMuros.length]).clone().multiplyScalar(0.93 + 0.1 * hz(i, 28));
          const u0 = uc - w / 2, u1 = uc + w / 2, Vn = Math.min(fv, vt), Vx = Math.max(fv, vt);
          // el patio de atrás
          losa(suelo, u0, u1, s > 0 ? vt : vt - 3.5, s > 0 ? vt + 3.5 : vt, 1.5, 1.2, HL + 0.05, (u, v) => cTierra.clone().lerp(cPasto, 0.4).multiplyScalar(0.9 + 0.12 * ruido(u, v, 2, 13)));
          if (!tienda) {
            cw(solido, u0, u1, Vn, Vx, HL, HL + h, cm, { tope: cLosa });
          } else {                                             // la tienda: abierta al frente
            cw(solido, u0, u1, vt - s * 0.2, vt, HL, HL + h, cm, { tope: cLosa });
            cw(solido, u0, u0 + 0.2, Vn, Vx, HL, HL + h, cm, { tope: cLosa });
            cw(solido, u1 - 0.2, u1, Vn, Vx, HL, HL + h, cm, { tope: cLosa });
            cw(solido, u0, u1, fv, fv + s * 0.2, HL + 2.55, HL + h, cm, { tope: cLosa });
            cw(solido, u0, u0 + 1.0, fv, fv + s * 0.2, HL, HL + 2.55, cm);
            cw(solido, u1 - 1.0, u1, fv, fv + s * 0.2, HL, HL + 2.55, cm);
            losa(suelo, u0 + 0.2, u1 - 0.2, Math.min(fv, vt), Math.max(fv, vt), 1, 1, HL + 0.08, (u, v) => cBanq.clone().multiplyScalar(0.85 + 0.1 * ruido(u, v, 0.8, 14)));
            cw(techos, u0, u1, Vn, Vx, HL + h - 0.05, HL + h, cLosa);
            // adentro: estantes con productos en la pared de atrás y a un lado, mostrador, refrigerador
            const vb = vt - s * 0.25;
            for (const hh of [0.5, 1.1, 1.7, 2.3]) {
              cw(equipo, u0 + 0.6, u1 - 0.6, vb, vb - s * 0.45, HL + hh - 0.04, HL + hh, cPuerta);
              for (let q = 0, uu = u0 + 0.7; uu < u1 - 0.8; q++) { const a = 0.16 + 0.14 * hz(i * 97 + q + hh * 10, 30), hb = 0.18 + 0.2 * hz(i * 97 + q + hh * 10, 31);
                cw(equipo, uu, uu + a, vb - s * 0.05, vb - s * (0.2 + 0.2 * hz(q, 32)), HL + hh, HL + hh + hb, cProd[Math.floor(hz(i * 97 + q + hh * 10, 33) * cProd.length) % cProd.length].clone().multiplyScalar(0.8)); uu += a + 0.05; }
            }
            const vm = fv + s * 1.3;                            // el mostrador
            cw(equipo, u0 + 1.0, u1 - 1.6, vm, vm + s * 0.6, HL + 0.08, HL + 1.05, cPuerta.clone().lerp(cMuros[3], 0.3), { tope: cMetal });
            cw(equipo, u0 + 1.3, u0 + 2.2, vm + s * 0.05, vm + s * 0.5, HL + 1.05, HL + 1.4, cVidrioA);
            cw(equipo, u1 - 1.4, u1 - 0.4, vb - s * 0.9, vb, HL + 0.08, HL + 2.0, cMetal, { tope: cMetalO });   // refrigerador
            quad(vid[i], [[u1 - 1.3, vb - s * 0.92, HL + 0.3], [u1 - 0.5, vb - s * 0.92, HL + 0.3], [u1 - 0.5, vb - s * 0.92, HL + 1.9], [u1 - 1.3, vb - s * 0.92, HL + 1.9]], cVidrio, haciaV(-s));
            quad(solido, [[u1 - 1.3, vb - s * 0.915, HL + 0.3], [u1 - 0.5, vb - s * 0.915, HL + 0.3], [u1 - 0.5, vb - s * 0.915, HL + 1.9], [u1 - 1.3, vb - s * 0.915, HL + 1.9]], cVidrioA, haciaV(-s));
            // la cortina enrollada arriba, el toldo sobre la acera y su luz
            twu(solido, u0 + 1.0, fv - s * 0.15, HL + 2.4, u1 - 1.0, fv - s * 0.15, HL + 2.4, 0.15, 12, cMetalO, cMetal);
            const vo = fv - s * 1.9;
            quad(techos, [[u0 + 0.2, fv - s * 0.05, HL + 2.95], [u1 - 0.2, fv - s * 0.05, HL + 2.95], [u1 - 0.2, vo, HL + 2.4], [u0 + 0.2, vo, HL + 2.4]], cToldo, [0, 1, 0]);
            for (let uu = u0 + 0.2, q = 0; uu < u1 - 0.3; uu += 0.55, q++)
              quad(techos, [[uu, vo, HL + 2.4], [uu + 0.55, vo, HL + 2.4], [uu + 0.55, vo, HL + 2.15], [uu, vo, HL + 2.15]], q % 2 ? cToldo : cToldo2, haciaV(-s));
            for (const uu of [u0 + 0.3, u1 - 0.3]) twu(solido, uu, fv - s * 0.1, HL + 2.6, uu, vo, HL + 2.4, 0.02, 4, cMetal, null);
            quad(vid[i], [[u0 + 0.3, vb - s * 0.5, HL + 2.5], [u1 - 0.3, vb - s * 0.5, HL + 2.5], [u1 - 0.3, vb - s * 0.5, HL + 2.6], [u0 + 0.3, vb - s * 0.5, HL + 2.6]], cVidrio, haciaV(-s));
            luces.push([uc, fv - s * 0.8, HL + 2.8, 0.8, i]);
            // cajas de refrescos apiladas en la acera junto a la puerta
            for (let q = 0; q < 3; q++) cw(equipo, u1 - 1.0, u1 - 0.4, fv - s * 0.2, fv - s * 0.7, HL + 0.17 + q * 0.3, HL + 0.45 + q * 0.3, cProd[(q + i) % cProd.length].clone().multiplyScalar(0.7), { tope: cHueco });
          }
          cw(solido, u0 - 0.04, u1 + 0.04, Vn - 0.04, Vx + 0.04, HL, HL + 0.45, cZocalo, { sinTope: true });
          // las hiladas del block en la fachada
          for (let hh = HL + 0.75; hh < HL + h - 0.15; hh += 0.45) quad(marcas, [[u0, fv - s * 0.012, hh], [u1, fv - s * 0.012, hh], [u1, fv - s * 0.012, hh + 0.022], [u0, fv - s * 0.012, hh + 0.022]], cm.clone().multiplyScalar(0.86), haciaV(-s));
          // el techo: losa con pretil y tinaco, o lámina a dos aguas
          if (lamina) {
            const vm = (fv + vt) / 2, hr = HL + h + 1.1;
            for (const [va, vb2] of [[fv - s * 0.5, vm], [vt + s * 0.5, vm]]) {
              quad(techos, [[u0 - 0.35, va, HL + h - 0.1], [u1 + 0.35, va, HL + h - 0.1], [u1 + 0.35, vb2, hr], [u0 - 0.35, vb2, hr]], cLamina, [0, 1, 0]);
              for (let uu = u0 - 0.2; uu < u1 + 0.3; uu += 0.5) quad(marcas, [[uu, va, HL + h - 0.08], [uu + 0.05, va, HL + h - 0.08], [uu + 0.05, vb2, hr + 0.02], [uu, vb2, hr + 0.02]], cLaminaO, [0, 1, 0]);
            }
            for (const uu of [u0, u1]) quad(solido, [[uu, fv, HL + h], [uu, vt, HL + h], [uu, vm, hr - 0.05], [uu, vm, hr - 0.05]], cm, haciaU(uu === u0 ? -1 : 1));
            twu(techos, u0 - 0.35, vm, hr + 0.04, u1 + 0.35, vm, hr + 0.04, 0.08, 6, cLaminaO, null);
          } else if (!tienda) {
            cw(techos, u0 - 0.12, u1 + 0.12, Vn - 0.12, Vx + 0.12, HL + h, HL + h + 0.15, cLosa);
            if (dos) cw(techos, u0 - 0.12, u1 + 0.12, Vn - 0.12, Vx + 0.12, HL + 2.85, HL + 3.0, cLosa);
            for (const [a0, a1, b0, b1] of [[u0 - 0.12, u1 + 0.12, Vn - 0.12, Vn + 0.05], [u0 - 0.12, u1 + 0.12, Vx - 0.05, Vx + 0.12], [u0 - 0.12, u0 + 0.05, Vn - 0.12, Vx + 0.12], [u1 - 0.05, u1 + 0.12, Vn - 0.12, Vx + 0.12]])
              cw(techos, a0, a1, b0, b1, HL + h + 0.15, HL + h + 0.5, cConcreto, { tope: cConcretoO });
            const tcu = uc + (hz(i, 29) - 0.5) * (w - 2.6), tcv = vt - s * 1.4;
            cw(techos, tcu - 0.7, tcu + 0.7, tcv - 0.7, tcv + 0.7, HL + h + 0.15, HL + h + 0.45, cConcreto);
            cilU(techos, tcu, tcv, HL + h + 0.45, HL + h + 1.6, 0.6, 16, cHueco.clone().lerp(tonos.secundario, 0.35), null, 0.55);
            disco(techos, tcu, tcv, HL + h + 1.6, 0.55, 16, cHueco.clone().lerp(tonos.secundario, 0.25));
          } else {
            for (const [a0, a1, b0, b1] of [[u0 - 0.1, u1 + 0.1, Vn - 0.1, Vn + 0.05], [u0 - 0.1, u1 + 0.1, Vx - 0.05, Vx + 0.1], [u0 - 0.1, u0 + 0.05, Vn - 0.1, Vx + 0.1], [u1 - 0.05, u1 + 0.1, Vn - 0.1, Vx + 0.1]])
              cw(techos, a0, a1, b0, b1, HL + h, HL + h + 0.45, cConcreto, { tope: cConcretoO });
          }
          // la puerta y las ventanas (con marco y barrotes); el vidrio encendido va en la malla de su casa
          if (!tienda) {
            const pu2 = prot ? uc - 1.4 : uc + (hz(i, 34) - 0.5) * (w - 3);
            cw(solido, pu2 - 0.6, pu2 + 0.6, fv, fv - s * 0.07, HL + 0.05, HL + 2.25, cZocalo);
            quad(solido, [[pu2 - 0.5, fv - s * 0.08, HL + 0.05], [pu2 + 0.5, fv - s * 0.08, HL + 0.05], [pu2 + 0.5, fv - s * 0.08, HL + 2.15], [pu2 - 0.5, fv - s * 0.08, HL + 2.15]], cPuerta, haciaV(-s));
            const pisos = dos ? [HL + 1.0, HL + 3.9] : [HL + 1.0];
            pisos.forEach((h0, kp) => {
              const us = kp === 0 ? [uc - w / 2 + 1.3, uc + w / 2 - 1.3] : [uc - w / 4, uc + w / 4];
              us.forEach((uu, q) => {
                if (kp === 0 && Math.abs(uu - pu2) < 1.3) return;
                const V = fv - s * 0.1, ww = prot ? 0.8 : 0.62;
                cw(solido, uu - ww - 0.12, uu + ww + 0.12, fv, fv - s * 0.08, h0 - 0.1, h0 + 1.22, cZocalo);
                const Q = [[uu - ww, V, h0], [uu + ww, V, h0], [uu + ww, V, h0 + 1.1], [uu - ww, V, h0 + 1.1]];
                quad(solido, Q, cVidrioA, haciaV(-s));
                quad(vid[i], Q.map(([a, b, c]) => [a, b - s * 0.01, c]), cVidrio.clone().multiplyScalar(0.85 + 0.25 * hz(i * 5 + q + kp * 2, 35)), haciaV(-s));
                for (let dd = -ww + 0.3; dd < ww - 0.1; dd += 0.3) quad(solido, [[uu + dd - 0.025, V - s * 0.03, h0], [uu + dd + 0.025, V - s * 0.03, h0], [uu + dd + 0.025, V - s * 0.03, h0 + 1.1], [uu + dd - 0.025, V - s * 0.03, h0 + 1.1]], cMetal, haciaV(-s));
                cw(solido, uu - ww - 0.15, uu + ww + 0.15, fv, fv - s * 0.16, h0 - 0.16, h0 - 0.06, cConcreto);
              });
            });
            if (prot) {                                       // el corredor: piso, pilares, alero y la lámpara de la puerta
              losa(suelo, u0, u1, Math.min(s * V_FACHADA, fv), Math.max(s * V_FACHADA, fv), 1, 1, HL + 0.1, (u, v) => cBanq.clone().lerp(cTeja, 0.35).multiplyScalar(0.92 + 0.1 * ruido(u, v, 0.6, 15)));
              cw(techos, u0 - 0.1, u1 + 0.1, fv, fv - s * 2.1, HL + 2.7, HL + 2.85, cLosa, { fondo: true });
              for (const uu of [u0 + 0.2, u1 - 0.2]) cw(solido, uu - 0.15, uu + 0.15, fv - s * 1.85, fv - s * 2.15, HL + 0.1, HL + 2.7, cm);
              cw(solido, pu2 + 0.75, pu2 + 0.95, fv - s * 0.08, fv - s * 0.25, HL + 2.2, HL + 2.4, cHueco);
              luces.push([pu2 + 0.85, fv - s * 0.3, HL + 2.25, 0.85, i]);
              if (PORCHE) {                                   // la luz del porche: plafón bajo el alero, pantalla y globo
                const lu = uc + 0.9, lv = fv - s * 1.05, hT = HL + 2.7;
                cw(solido, lu - 0.2, lu + 0.2, lv - 0.2, lv + 0.2, hT - 0.06, hT, cMetalO, { tope: cMetal, fondo: true });
                twu(solido, lu, lv, hT - 0.06, lu, lv, hT - 0.2, 0.018, 6, cMetal, null);
                cilU(solido, lu, lv, hT - 0.3, hT - 0.2, 0.2, 16, cMetalO, cMetal, 0.07);
                gema(solido, E(lu, lv, hT - 0.4), 0.12 * M, 0.13 * M, 0.12 * M, 0, cVidrioA, true);
                gema(porLuz, E(lu, lv, hT - 0.4), 0.135 * M, 0.145 * M, 0.135 * M, 0, cVidrio.clone().multiplyScalar(1.2), true);
                luces.push([lu, lv, hT - 0.42, 1.0, -2]);
                PORCHE_LUZ.push([lu, lv, hT, fv, s, u0, u1]);
              }
              quad(vid[i], [[pu2 - 0.15, fv - s * 0.09, HL + 1.4], [pu2 + 0.15, fv - s * 0.09, HL + 1.4], [pu2 + 0.15, fv - s * 0.09, HL + 1.9], [pu2 - 0.15, fv - s * 0.09, HL + 1.9]], cVidrio, haciaV(-s));
            }
          }
          // el muro al frente (si la casa está retirada): pilares, reja y portón
          if (sb > 0) {
            const vm = s * V_FACHADA, gu = prot ? uc - 1.4 : uc;
            for (const [a, b] of [[u0, gu - 0.7], [gu + 0.7, u1]]) {
              cw(solido, a, b, vm, vm + s * 0.2, HL, HL + 0.9, cm, { tope: cConcreto });
              for (let uu = a + 0.15; uu < b; uu += 0.18) twu(solido, uu, vm + s * 0.1, HL + 0.9, uu, vm + s * 0.1, HL + 1.6, 0.012, 3, cMetal, null);
              twu(solido, a, vm + s * 0.1, HL + 1.6, b, vm + s * 0.1, HL + 1.6, 0.02, 4, cMetal, null);
            }
            for (const uu of [u0, gu - 0.7, gu + 0.7, u1]) cw(solido, uu - 0.18, uu + 0.18, vm - s * 0.03, vm + s * 0.23, HL, HL + 1.8, cm, { tope: cConcretoO });
            cw(solido, u0, u0 + 0.15, vm, fv, HL, HL + 1.6, cm); cw(solido, u1 - 0.15, u1, vm, fv, HL, HL + 1.6, cm);
          }
          // LA ACOMETIDA: del poste más cercano al gancho en el predio y por tubo a la caja del medidor, en el límite con la calle
          const uM = clamp(i === iProt ? pu[jH] + clamp(uc - pu[jH], -3, 3) : uc + (u1 - uc) * 0.75 * (hz(i, 36) < 0.5 ? -1 : 1), u0 + 0.4, u1 - 0.4);
          let j = 0; for (let q = 1; q < P; q++) if (Math.abs(pu[q] - uM) < Math.abs(pu[j] - uM)) j = q;
          const vM = s * V_FACHADA - s * 0.04, hm = sb > 0 ? HL + 4.6 : HL + h + (lamina ? 1.4 : 1.1);
          const mastV = sb > 0 ? s * (V_FACHADA + 0.1) : fv - s * 0.12;
          twu(solido, uM, mastV, sb > 0 ? HL + 1.8 : HL + h - 0.6, uM, mastV, hm, 0.045, 8, cMetal, cMetalO);       // el mástil
          twu(solido, uM, mastV, hm - 0.25, uM, mastV - s * 0.25, hm - 0.2, 0.025, 4, cMetalO, null);               // el gancho
          twu(solido, uM, mastV - s * 0.25, hm - 0.2, uM, mastV - s * 0.25, hm - 0.38, 0.025, 4, cMetalO, null);
          twu(solido, uM + 0.08, mastV, HL + 1.95, uM + 0.08, mastV, sb > 0 ? HL + 1.8 : hm - 0.3, 0.025, 6, cHueco, null);   // la bajada al medidor
          const mv = sb > 0 ? vM - s * 0.0 : fv - s * 0.08, hb0 = HL + 1.35, hb1 = HL + 1.95;
          cw(solido, uM - 0.2, uM + 0.25, mv, mv - s * 0.2, hb0, hb1, cMetal, { tope: cMetalO });
          quad(solido, [[uM - 0.1, mv - s * 0.205, hb0 + 0.25], [uM + 0.15, mv - s * 0.205, hb0 + 0.25], [uM + 0.15, mv - s * 0.205, hb1 - 0.08], [uM - 0.1, mv - s * 0.205, hb1 - 0.08]], cVidrioA, haciaV(-s));
          cilU(solido, uM + 0.025, mv - s * 0.21, hb0 + 0.33, hb0 + 0.34, 0.08, 10, cPorcel, cPorcel);
          const A = [pu[j], vBaja - 0.07, HL + H_BAJA], B = [uM, mastV - s * 0.25, hm - 0.38];
          const sv0 = svBaja(pu[j]), sv1 = i === iProt ? 1 : sv0 + 0.15;
          cable([A[0], A[1] - 0.06, A[2] + 0.06], B, 0.3, 0.022, sv0, sv1);
          cable([A[0], A[1] + 0.06, A[2] - 0.06], [B[0] + 0.05, B[1], B[2]], 0.3, 0.018, null, null);
          svFin.push(sv1);
          if (i === iProt) hitos.push([uM, mv - s * 0.25, (hb0 + hb1) / 2, 1.0]);
          // un árbol en algunos patios de atrás
          if (hz(i, 37) < 0.55 && !(DESP && Math.abs(uc - uP) < 14)) { const ua = uc + (hz(i, 38) - 0.5) * 5, va = vt + s * (1.6 + 1.2 * hz(i, 39)), ht = 2.4 + 1.6 * hz(i, 40), rc = 1.7 + 0.9 * hz(i, 41);
            twu(plantas, ua, va, HL, ua, va, HL + ht, 0.16, 8, cTronco, null);
            gema(plantas, E(ua, va, HL + ht + rc * 0.5), rc * M, rc * 0.8 * M, rc * M, hz(i, 42) * TAU, (hz(i, 43) < 0.5 ? cHoja : cHoja2).clone().multiplyScalar(0.9 + 0.2 * hz(i, 44)), true); }
        });
        // árboles sueltos: detrás de la subestación, al otro lado de la transversal y en los fondos
        for (let i = 0; i < 26; i++) {
          const z = i % 3;
          const u = z === 0 ? SUB.u0 + 2 + 30 * hz(i, 50) : z === 1 ? U1 + 10.8 + 1.6 * hz(i, 51) : U_CALLE0 + 2 + (U1 - 4) * hz(i, 52);
          const v = z === 0 ? (hz(i, 53) < 0.5 ? -1 : 1) * (16 + 6 * hz(i, 54)) : z === 1 ? PAD.v0 + 2 + (PAD.v1 - PAD.v0 - 4) * hz(i, 55) : (hz(i, 56) < 0.5 ? -1 : 1) * (20.5 + 2.5 * hz(i, 57));
          const ht = 3 + 3 * hz(i, 58), rc = 1.9 + 1.4 * hz(i, 59);
          if (DESP && z === 2 && Math.abs(u - uP) < 16) continue;      // nada de copas entre la cámara y la casa protagonista
          twu(plantas, u, v, HL, u, v, HL + ht, 0.2, 8, cTronco, null);
          gema(plantas, E(u, v, HL + ht + rc * 0.5), rc * M, rc * 0.85 * M, rc * M, hz(i, 60) * TAU, (hz(i, 61) < 0.5 ? cHoja : cHoja2).clone().multiplyScalar(0.85 + 0.25 * hz(i, 62)), true);
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(marcas, { desfase: 3 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(techos, {}, 3);
        poner(plantas, {}, 3);
        poner(equipo, {}, 3);
        poner(cables, {}, 4, mCab);
        const mVid = vid.map((a) => { const m = poner(a, { desfase: 4 }, 4, []); if (m) m.visible = false; return m; });
        // la luz del porche encendida: el globo, y su charco cálido en el piso del corredor, el alero y la fachada (detrás de la familia)
        const mPor = poner(porLuz, { desfase: 4 }, 4, []); if (mPor) mPor.visible = false;
        let mPorCh = null;
        if (PORCHE_LUZ.length) {
          const ch = nueva(), [lu, lv, hT, fv, sd, a0, a1] = PORCHE_LUZ[0];
          const abanico = (C, R1, R2, pt, k) => {          // un disco que se apaga hacia el borde; pt(ang, r) → [u, v, h]
            const q = ch.pos.length / 3, c0 = cLuz.clone().multiplyScalar(k), P0 = E(...C), n = 24;
            ch.pos.push(P0[0], P0[1], P0[2]); ch.col.push(c0.r, c0.g, c0.b);
            for (let j = 0; j < n; j++) { const Q = E(...pt(TAU * j / n, R1, R2)); ch.pos.push(Q[0], Q[1], Q[2]); ch.col.push(0, 0, 0); }
            for (let j = 0; j < n; j++) ch.idx.push(q, q + 1 + j, q + 1 + ((j + 1) % n));
          };
          const vc = fv - sd * 1.35, hp = HL + 0.13, vw = fv - sd * 0.13;
          abanico([lu, vc, hp], 3.4, 2.4, (a, R1, R2) => [lu + R1 * Math.cos(a), vc + R2 * Math.sin(a), hp], 0.34);            // el piso
          abanico([lu, lv, hT - 0.02], 2.2, 1.4, (a, R1, R2) => [lu + R1 * Math.cos(a), lv + R2 * Math.sin(a), hT - 0.02], 0.3); // el alero
          abanico([lu, vw, HL + 1.6], 3.0, 1.35, (a, R1, R2) => [clamp(lu + R1 * Math.cos(a), a0, a1), vw, clamp(HL + 1.6 + R2 * Math.sin(a), HL + 0.12, hT - 0.03)], 0.26); // la fachada
          mPorCh = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 6 })); mPorCh.frustumCulled = false; mPorCh.renderOrder = 5; mPorCh.visible = false; scene.add(mPorCh);
        }
        const gF = malla.geometria(flF), matF = malla.material({}), mF = new THREE.Mesh(gF, matF);
        mF.frustumCulled = false; mF.renderOrder = 4; scene.add(mF); mCab.push(matF);
        const colF = gF.attributes.color.array, colB = Float32Array.from(colF);
        const colA = Float32Array.from(malla.geometria(flA).attributes.color.array);

        // ================= la gente: la familia en el corredor, el tendero y un cliente en la tienda, vecinos en la acera
        const NP = clamp(p.personas | 0, 0, 12);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.mal.clone(), tonos.muro.clone().lerp(tonos.secundario, 0.5)];
        const cP = casas[iProt], fvP = cP.s * (V_FACHADA + 2.6), uPc = U_CALLE0 + 4 + LW * (cP.k + 0.5);
        const ut = iTienda >= 0 ? U_CALLE0 + 4 + LW * (casas[iTienda].k + 0.5) : U1 - 6;
        const GENTE = [];          // [tipo, u, v, du, dv, pose, vel | {u0, u1, v, fase, vel}]
        const FAM = [];            // la familia en el corredor, de frente a la calle, bajo la luz del porche (su propia flota, más grande)
        if (NP >= 1) FAM.push([uPc + 0.2, fvP - cP.s * 1.55, 0.35, -cP.s, "hablar"]);
        if (NP >= 2) FAM.push([uPc + 1.65, fvP - cP.s * 1.6, -0.45, -cP.s * 0.9, "de_pie"]);
        if (NP >= 4 && iTienda >= 0) GENTE.push(["fijo", ut + 0.6, -(V_FACHADA + 1.95), 0, 1, "atender"]);
        if (NP >= 5 && iTienda >= 0) GENTE.push(["fijo", ut - 0.4, -(V_FACHADA - 1.4), 0.15, 1, "hablar"]);
        while (GENTE.length + FAM.length < NP - (NP >= 3 ? 1 : 0)) { const q = GENTE.length, lado = q % 2 ? -1 : 1;
          GENTE.push(["acera", 0, 0, 0, 0, "caminar", { u0: U_CALLE0 - 3, u1: U1 - 1, v: lado * (lado > 0 ? 4.85 : 4.5), fase: hz(q, 70), vel: 1.1 + 0.35 * hz(q, 71) }]); }
        const flFam = FAM.length ? ctx.flota("persona", FAM.length, { tamano: K * FAMT, lev: 0, orden: 6, semilla: (p.semilla + 11) % 991,
          color: (q) => camisas[(q + p.semilla + 2) % camisas.length].clone().multiplyScalar(1.15), pose: (q) => FAM[q][4] }) : null;
        const flP = GENTE.length ? ctx.flota("persona", GENTE.length, { tamano: K * 1.15, lev: 0, orden: 6, semilla: p.semilla % 991,
          color: (q) => camisas[(q + p.semilla) % camisas.length], pose: (q) => GENTE[q][5] }) : null;
        const flN = NP >= 3 ? ctx.flota("persona", 1, { tamano: K * 0.72 * FAMT / 1.15, lev: 0, orden: 6, semilla: (p.semilla + 7) % 991, color: () => tonos.bien.clone(), pose: "de_pie" }) : null;
        // ================= los carros: estacionados junto al bordillo y dos que pasan por la transversal
        const NPk = clamp(Math.round((p.casas | 0) / 5), 1, 5), PARK = [];
        for (let q = 0; q < NPk; q++) { const lado = q % 2 ? -1 : 1; let u = U_CALLE0 + 6 + (U1 - 14) * (q + 0.3 + 0.4 * hz(q, 72)) / NPk;
          if (lado > 0 && Math.abs(u - uPc) < 4) u += 7;
          PARK.push([u, lado * 2.45, hz(q, 73) < 0.5 ? 1 : -1]); }
        const flC = ctx.flota("carro", NPk, { tamano: K, lev: 0, orden: 5, semilla: p.semilla % 997, luces: false });
        const flM = ctx.flota("carro", 2, { tamano: K, lev: 0, orden: 5, semilla: (p.semilla + 3) % 997, luces: true });

        // ================= las luces de noche: puntos que brillan y sus charcos; y el brillo del acento donde cambia la tensión
        const NL = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        luces.forEach(([u, v, h, a], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = 0; aP[j * 2 + 1] = 2.0; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = puntos(cLuz); matP.uniforms.uTam.value = M;
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        let mCh = null;
        if (noche) { const ch = nueva();
          luces.forEach(([u, v, h, , g]) => { if (g !== -1) return; const q = ch.pos.length / 3, R = Math.min(7, h * 1.1), n = 18, c0 = cLuz.clone().multiplyScalar(0.13), hh = HL + 0.22;
            const C = E(u, v, hh); ch.pos.push(C[0], C[1], C[2]); ch.col.push(c0.r, c0.g, c0.b);
            for (let k = 0; k < n; k++) { const Q = E(u + R * Math.cos(TAU * k / n), v + R * Math.sin(TAU * k / n), hh); ch.pos.push(Q[0], Q[1], Q[2]); ch.col.push(0, 0, 0); }
            for (let k = 0; k < n; k++) ch.idx.push(q, q + 1 + k, q + 1 + ((k + 1) % n)); });
          mCh = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mCh.frustumCulled = false; mCh.renderOrder = 5; scene.add(mCh); }
        const NH = hitos.length, gH = new THREE.BufferGeometry(), posH = new Float32Array(NH * 3), aH = new Float32Array(NH * 2);
        hitos.forEach(([u, v, h], j) => { posH.set(E(u, v, h), j * 3); aH[j * 2 + 1] = j === 0 ? 9 : 4.5; });
        gH.setAttribute("position", new THREE.BufferAttribute(posH, 3)); gH.setAttribute("aK", new THREE.BufferAttribute(aH, 2));
        const matH = puntos(cAcento); matH.uniforms.uTam.value = M;
        const mH = new THREE.Points(gH, matH); mH.frustumCulled = false; mH.renderOrder = 9; scene.add(mH);

        return { id: p.id, K, M, ux, uy, W, mats, mCab, mVid, colF, colB, colA, gF, SEG, svFin, gP, aP, luces, mCh, matP, gH, aH, hitos, matH,
          noche, BV: noche ? 1.7 : 1.0, flP, flN, flFam, FAM, sP: cP.s, mPor, mPorCh, flC, flM, GENTE, PARK, U1, uPc, fvP, iProt, enc: p.encendidas, encF: p.encendidas_final,
          viaje: p.viaje_desde, viaje_s: Math.max(0.5, p.viaje_s || 5), hz };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        for (const m of s.mCab) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.6 * kb;
        // ---- el viaje de la energía: el frente f avanza por la cadena (0 → 1 en viaje_s) y deja pulsos detrás
        const hayV = s.viaje !== null && s.viaje !== undefined, tau = hayV ? t - s.viaje : -1, f = hayV && tau >= 0 ? tau / s.viaje_s : -1;
        for (const [i0, i1, sv] of s.SEG) {
          let a = 0;
          if (f >= sv) { const ph = sv * 9 - tau * 1.4, pul = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * ph), 4), d = (f - sv) / 0.03;
            a = Math.max(0.3 + 0.7 * pul, Math.exp(-d * d)); }
          for (let v = i0 * 3, e = i1 * 3; v < e; v++) s.colF[v] = s.colB[v] + (s.colA[v] - s.colB[v]) * a;
        }
        s.gF.attributes.color.needsUpdate = true;
        s.hitos.forEach(([, , , sv], j) => { const d = (f - sv) / 0.04; s.aH[j * 2] = f >= sv - 0.01 ? 0.45 + 0.75 * Math.exp(-d * d) : 0; });
        s.gH.attributes.aK.needsUpdate = true;
        // ---- las ventanas: la casa enciende cuando le llega la energía (la protagonista siempre; las demás, según encendidas_final)
        // el tramo «casa» de energizarbarrio (ctx.fase): la protagonista y su porche encienden con él, aunque el viaje no llegue
        const kCasa = ctx.fase ? ctx.fase(s.id, "casa") || 0 : 0;
        const lit = s.mVid.map((m, i) => {
          const sel = (x) => i === s.iProt ? x > 0 : s.hz(i, 60) < x;
          let on = sel(s.enc) || (i === s.iProt && kCasa > 0.05);
          if (!on && f >= 0 && sel(Math.max(s.enc, s.encF))) on = f >= s.svFin[i] + (i === s.iProt ? 0 : 0.02 + 0.12 * s.hz(i, 61));
          if (m) { m.visible = on; m.material.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb); }
          return on;
        });
        // la luz del porche: enciende con la casa (rampa corta con el tramo «casa»; si no, de golpe con las ventanas)
        const kPor = lit[s.iProt] ? (kCasa > 0 ? ctx.suave(0.05, 0.3, kCasa) : 1) : 0;
        if (s.mPor) { s.mPor.visible = kPor > 0.01; s.mPor.material.uniforms.uBrillo.value = s.BV * kPor * (1 + 0.2 * kb); }
        if (s.mPorCh) { s.mPorCh.visible = kPor > 0.01; s.mPorCh.material.uniforms.uBrillo.value = kPor * (s.noche ? 1 : 0.35); }
        for (let j = 0; j < s.luces.length; j++) { const g = s.luces[j][4];
          s.aP[j * 2] = g === -2 ? kPor * (s.noche ? 1.0 : 0.45) : s.noche && (g < 0 || lit[g]) ? s.luces[j][3] : 0; }
        s.gP.attributes.aK.needsUpdate = true;
        // ---- la gente
        const dirW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
        if (s.flP) {
          s.GENTE.forEach((g, i) => {
            if (g[0] === "fijo") { const [x, y] = s.W(g[1], g[2]), [dx, dy] = dirW(g[3], g[4]); s.flP.poner(i, x, y, dx, dy, 1, 0, 0); return; }
            const o = g[6], L = o.u1 - o.u0, T = 2 * L / o.vel, q = ((t / T + o.fase) % 1 + 1) % 1, ida = q < 0.5;
            const u = ida ? o.u0 + L * q * 2 : o.u1 - L * (q - 0.5) * 2, [x, y] = s.W(u, o.v), [dx, dy] = dirW(ida ? 1 : -1, 0);
            s.flP.poner(i, x, y, dx, dy, 1, 0, o.vel);
          });
          s.flP.listo();
        }
        if (s.flFam) { s.FAM.forEach((g, i) => { const [x, y] = s.W(g[0], g[1]), [dx, dy] = dirW(g[2], g[3]); s.flFam.poner(i, x, y, dx, dy, 1, 0, 0); }); s.flFam.listo(); }
        if (s.flN) { const [x, y] = s.W(s.uPc + 0.95, s.fvP - s.sP * 1.35), [dx, dy] = dirW(-0.3, -s.sP); s.flN.poner(0, x, y, dx, dy, 1, 0, 0); s.flN.listo(); }
        // ---- los carros
        s.PARK.forEach(([u, v, d], i) => { const [x, y] = s.W(u, v), [dx, dy] = dirW(d, 0); s.flC.poner(i, x, y, dx, dy, 1, 0, 0); });
        for (let k = 0; k < 2; k++) {
          const lado = k ? -1 : 1, vel = 8 + 2 * k, L = 96, q = ((t * vel / L + 0.37 * k + 0.15) % 1 + 1) % 1, v = lado * (-48 + L * q);
          const kk = clamp((V_PAD - 1.5 - Math.abs(v)) / 3, 0, 1), u = s.U1 + (lado > 0 ? 2.1 : 5.9);
          const [x, y] = s.W(u, v), [dx, dy] = dirW(0, lado); s.flM.poner(k, x, y, dx, dy, kk, 0, vel);
        }
        s.flC.listo(); s.flM.listo();
        const px = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.matP.uniforms.uPx.value = px; s.matH.uniforms.uPx.value = px;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
