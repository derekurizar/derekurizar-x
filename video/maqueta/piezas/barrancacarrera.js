// Pieza «barrancacarrera» (ficha: barrancacarrera.json; reglas: scripts/maqueta_tipos/barrancacarrera.py): un tramo
// RECTO de barranca de arena gris que baja de un volcán genérico y, en paralelo, una carretera de dos carriles. Con la
// fase «carrera» el FRENTE de un flujo piroclástico baja por el cauce a `vel_flujo_kmh`, una persona corre por el hombro
// a `vel_corredor_kmh` y se queda atrás (y, con `vel_carro_kmh`, un carro va por el carril). Es un esquema ilustrativo:
// ninguna carretera real corre así junto a una barranca; lo que se conserva es la PROPORCIÓN de las velocidades.
// Ejes locales: u = hacia el volcán (`rumbo`), v = a su izquierda; todo en METROS. La barranca corre por v = 0, la
// carretera a la derecha (v < 0) y cerca del cono se dobla hacia afuera.
// - EL TERRENO (la misma cuenta que barrancacarrera.py → Geo): llano que sube suave hacia el volcán, el CONO con su
//   cráter y costillas (ceniza y roca arriba, zacate, bosque, potrero abajo) y la BARRANCA: fondo de arena gris oscura con
//   CRESTAS de bloques a lo largo, paredes de roca con vetas, árboles secos y chamuscados en la orilla alta.
// - LA CARRETERA: asfalto de dos carriles con raya central discontinua y orillas pintadas, hombros de grava, baranda
//   metálica del lado de la barranca, delineadores (reflejan de noche) del otro, cerca de potrero y postes del tendido.
// - EL FLUJO: una BASE densa gris oscura pegada al fondo (con bloques que ruedan en la cabeza y oleadas que la recorren:
//   los pulsos sucesivos) y encima una NUBE gris turbulenta, más ancha que el cauce y más oscura que el vapor que sale
//   del cráter. Sin brillo ni borde encendido (de día no lo sostiene ninguna fuente). Baja pegado al suelo.
// - LA CARRERA (fase «carrera», 0–1; sin evento, el parámetro `carrera`): los tres salen juntos de la línea de salida.
//   La fase manda: f > 0 ? f : carrera. Nada se mueve antes de su evento: el corredor espera de pie.
// - CON VIDA (seek puro): la nube se enrosca, el vapor del cráter sube y se lo lleva el viento, los bloques ruedan.
// Publica MAQ.BARRANCACARRERA.piezas[id] (su terreno y la carrera) y, por su .py, el relieve, los caminos «<id>.carretera»
// y «<id>.cauce» y los lugares (frente, corredor y carro, móviles). Sin colores escritos; sin texto ni marcas.
(function (MAQ) {
  const Z0 = 6, GRADO = 0.03, FD = 200, DB = 12, TAU = 2 * Math.PI;
  const liso = (a, b, x) => { if (a === b) return x >= b ? 1 : 0; const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  // la cuenta del terreno (espejo de barrancacarrera.py → Geo)
  const geo = (L, W, ph, volcan) => {
    const RB = Math.min(1400, Math.max(450, 0.55 * L)), HS = 0.72 * RB, UC = L / 2 + RB, VC = 0.1 * RB;
    const UTOP = volcan ? UC - 0.45 * RB : L / 2 + 120, VR0 = -(W / 2 + 20), UBEND = L / 2 - 80;
    const US = L / 2 - 120, UE = -L / 2 + 80, D = US - UE, UA = -L / 2 - 260;
    const UB = volcan ? UC + RB + 40 : L / 2 + 300;
    const VA = volcan ? Math.min(VC - RB - 40, VR0 - 300) : VR0 - 300, VB = volcan ? Math.max(VC + RB + 40, W / 2 + 260) : W / 2 + 300;
    const plain = (u) => Z0 + GRADO * (u + L / 2);
    const cone = (u, v) => {
      if (!volcan) return 0;
      const du = u - UC, dv = v - VC, x = Math.hypot(du, dv) / RB;
      if (x >= 1) return 0;
      const th = Math.atan2(dv, -du);
      let h = HS * Math.pow(1 - x, 1.45);
      h *= 1 + 0.05 * Math.sin(9 * th + ph) * 4 * x * (1 - x);
      h += 6 * Math.exp(-Math.pow((x - 0.07) / 0.025, 2));
      if (x < 0.07) h -= 40 * (1 - (x / 0.07) * (x / 0.07));
      return h;
    };
    const ondula = (u, v) => 5 * Math.sin(u / 170 + ph) * Math.sin(v / 130 + 2 * ph) * (liso(W / 2 + 40, W / 2 + 140, v) + (1 - liso(VR0 - 140, VR0 - 40, v)));
    const base = (u, v) => plain(u) + cone(u, v) + ondula(u, v);
    const fade = (u, v) => liso(UA - FD, UA, u) * liso(UB + FD, UB, u) * liso(VA - FD, VA, v) * liso(VB + FD, VB, v);
    const hw = (u) => W / 2 * (0.35 + 0.65 * (1 - liso(L / 2 - 100, UTOP, u)));
    const floor = (u) => base(u, 0) - DB * (0.5 + 0.5 * (1 - liso(L / 2, UTOP, u))) * (1 - liso(UTOP - 120, UTOP, u));
    const mOf = (u, v) => (u > UTOP ? 99 : Math.abs(v) / Math.max(1e-6, hw(u)));
    const carved = (u, v) => { const b = base(u, v), pr = 1 - liso(0.7, 1.12, mOf(u, v)); return b + (floor(u) - b) * pr; };
    const alto = (u, v) => fade(u, v) * carved(u, v);
    const vis = (u, v) => Math.max(0, alto(u, v) - 0.6);
    const vr = (u) => (volcan ? VR0 - 0.003 * Math.pow(Math.max(0, u - UBEND), 2) : VR0);
    const hroad = (u) => vis(u, vr(u)) + 0.12;
    const roadUs = () => { const o = []; for (let u = UB + FD; u >= UA - FD; u -= 8) if (vr(u) > VA - FD + 10) o.push(u); return o; };
    return { L, W, RB, HS, UC, VC, UTOP, VR0, UBEND, US, UE, D, UA, UB, VA, VB, plain, cone, base, fade, hw, floor, mOf, alto, vis, vr, hroad, roadUs, volcan };
  };
  // los metros que lleva recorridos desde la salida quien va a `vel` km/h con la fase f (la proporción frente al flujo)
  const recorrido = (G, f, vel, vf) => G.D * Math.min(1, Math.max(0, f)) * (vf > 0 ? vel / vf : 0);

  // MAQ.BARRANCACARRERA = {geo, recorrido, piezas: {id: {G, W2, M, fase(t) → f, frente(f) → u, corredor(f) → u, carro(f) → u}}}
  MAQ.BARRANCACARRERA = { geo, recorrido, piezas: {} };
  MAQ.PIEZAS.barrancacarrera = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone();
      const cBosque = tonos.verde.clone().lerp(tonos.campo2, 0.45).multiplyScalar(oscuro ? 0.95 : 0.8);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cGris = tonos.asfalto.clone().lerp(tonos.muro, 0.35).lerp(tonos.arena, 0.15).multiplyScalar(oscuro ? 1.05 : 0.72);
      const cGris2 = cGris.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.88);
      const cPared = cRoca.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(oscuro ? 0.85 : 0.62);
      const cVeta = lin(COL.tierra_alta).lerp(cGris, 0.5).multiplyScalar(oscuro ? 0.95 : 0.85);
      const cCeniza = lin(COL.tierra_alta).lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 1.05 : 0.78);
      const cZacate = cPasto.clone().lerp(lin(COL.tierra_alta), 0.4).multiplyScalar(0.95);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(dia ? 0.6 : oscuro ? 1.0 : 0.75);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.5 : dia ? 0.85 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cQuemado = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 0.9 : 0.45);
      const cAsf = tonos.asfalto.clone().lerp(tonos.pavimento, oscuro ? 0.22 : 0.1);
      const cRayaC = lin(ES.modo === 4 ? COL.linea : COL.luces), cRayaB = lin(ES.modo === 4 ? COL.linea : COL.costa);
      const cGrava = tonos.arena.clone().lerp(tonos.asfalto, 0.4);
      const cMetal = tonos.pavimento.clone().lerp(lin(COL.costa), 0.25).multiplyScalar(oscuro ? 1.15 : 1.05);
      const cPoste = tonos.pavimento.clone().lerp(tonos.muro, 0.35);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cRefl = lin(COL.luces), cAmbar = tonos.mal.clone().lerp(lin(COL.luces), 0.55);
      // el flujo: base densa gris oscura, nube gris más oscura que el vapor del cráter (gris claro a blanco)
      const cBase = tonos.asfalto.clone().lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.0 : 0.62);
      const cBaseTop = cBase.clone().lerp(tonos.muro, 0.35);
      const cBloque = tonos.asfalto.clone().lerp(tonos.muro, 0.15).multiplyScalar(oscuro ? 0.9 : 0.5);
      const kN = noche ? 0.6 : 1;
      const cNubeB = tonos.asfalto.clone().lerp(tonos.linea, 0.15).multiplyScalar((oscuro ? 1.0 : 0.62) * kN);
      const cNubeA = tonos.asfalto.clone().lerp(tonos.pavimento, 0.3).multiplyScalar((oscuro ? 1.1 : 0.95) * kN);
      const cVapB = lin(COL.luz).lerp(tonos.muro, 0.3).multiplyScalar(kN), cVapA = lin(COL.luz).multiplyScalar(kN);

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
      const cara = (acc, P, col, ref) => {
        const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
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
      const conoG = (acc, P, r, h, seg, col) => {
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
      const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      const matPuntos = (cB, cA, uPx) => new THREE.ShaderMaterial({ uniforms: { uPx, cB: { value: cB }, cA: { value: cA }, uHora: ctx.uComun().uHora }, transparent: true, depthWrite: false,
        vertexShader: "uniform float uPx; attribute vec3 aP; varying float vA, vS; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aP.x > 0.002 ? clamp(aP.y * uPx / max(1e-3, -mv.z), 1.5, 460.0) : 0.0; vA = aP.x; vS = aP.z; }",
        fragmentShader: SRGB + "uniform vec3 cB, cA, uHora; varying float vA, vS; void main(){ vec2 p = gl_PointCoord - 0.5; float r = length(p) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 2.4); if (a < 0.004) discard; float l = 0.84 + 0.28 * clamp(0.5 - p.y, 0.0, 1.0); gl_FragColor = vec4(srgb(mix(cB, cA, vS) * l * uHora), a); }" });

      return piezas.map((p, np) => {
        const M = metros(1), ph = fase(p.semilla);
        const G = geo(clamp(p.largo_m, 600, 3000), clamp(p.ancho_barranca_m, 20, 150), ph, p.volcan !== false);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const Eg = (u, v, lev) => E(u, v, G.vis(u, v) + lev);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const nueva = () => malla.nueva();
        const enVia = (u, v, m) => Math.abs(v - G.vr(u)) < m;

        // ================= el terreno: filas en u, columnas densas en la barranca y junto a la carretera
        const cols = [];
        const VMIN = G.VA - FD - 40, VMAX = G.VB + FD + 40;
        for (let j = 0; j <= 14; j++) cols.push(["o", j / 14]);                  // derecha lejos, rala
        for (let j = 1; j <= 12; j++) cols.push(["r", j / 12]);                  // la franja de la carretera, densa
        for (let j = 1; j < 22; j++) cols.push(["i", -1.5 + 3 * j / 22]);        // la barranca, densa
        for (let j = 0; j <= 18; j++) cols.push(["n", j / 18]);                  // izquierda, rala
        const URANGE = G.UB + FD + 30 - (G.UA - FD - 30), SU = Math.max(12, URANGE / 170);
        const Pt = [], Ct = [];
        for (let u = G.UA - FD - 30; u <= G.UB + FD + 30 + 1e-6; u += SU) {
          const hw = G.hw(u), vR0 = G.vr(u) - 30, vR1 = -1.5 * hw - 0.01, fila = [], filc = [];
          for (const [z, f] of cols) {
            let v;
            if (z === "o") v = VMIN + (Math.min(vR0, vR1 - 5) - VMIN) * f;
            else if (z === "r") v = Math.min(vR0, vR1 - 5) + (vR1 - Math.min(vR0, vR1 - 5)) * f;
            else if (z === "i") v = f * hw;
            else v = 1.5 * hw + 0.01 + (VMAX - 1.5 * hw) * f;
            const m = G.mOf(u, v), h = G.alto(u, v), fl = G.floor(u) * G.fade(u, v);
            fila.push(E(u, v, h - 0.6 + (m < 0.7 ? 0.3 * (ruido(u, v, 9, 3) - 0.5) : 0)));
            const n1 = ruido(u, v, 70, 11), n2 = ruido(u, v, 14, 12);
            const x = G.volcan ? Math.hypot(u - G.UC, v - G.VC) / G.RB : 9;
            let c;
            if (x < 0.13) c = cCeniza.clone().lerp(cRoca, 0.35 * n2);
            else if (x < 0.3) c = cZacate.clone().lerp(cCeniza, 1 - liso(0.12, 0.24, x)).lerp(cRoca, 0.25 * n2 * (1 - liso(0.2, 0.3, x)));
            else if (x < 0.72) c = cBosque.clone().lerp(cZacate, 1 - liso(0.28, 0.36, x)).lerp(cPasto2, 0.3 * n1).lerp(cPasto, liso(0.62, 0.72, x));
            else c = cPasto.clone().lerp(cPasto2, 0.55 * n1).lerp(cTierra, 0.14 * n2);
            // junto a la vía el zacate de la cuneta, más seco
            const dv = Math.abs(v - G.vr(u));
            if (dv < 16) c.lerp(cZacate, 0.35 * (1 - liso(8, 16, dv)));
            // la barranca: fondo de arena gris oscura con regueros; paredes de roca con vetas
            if (u <= G.UTOP && m < 1.2) {
              const prof = 1 - liso(0.7, 1.12, m);
              const fondo = cGris.clone().lerp(cGris2, 0.55 * ruido(u * 0.3, v, 6, 13)).lerp(cRoca, 0.18 * n2);
              const pared = cPared.clone().lerp(cVeta, 0.5 + 0.5 * Math.sin((h - fl) * 1.3 + n2 * 2)).multiplyScalar(0.85 + 0.2 * n2);
              c = c.lerp(m < 0.72 ? fondo : pared, Math.max(prof > 0.02 ? 1 : 0, liso(1.2, 1.1, m) * 0.6));
            }
            filc.push(c.multiplyScalar(0.93 + 0.1 * n2));
          }
          Pt.push(fila); Ct.push(filc);
        }
        const tierra = nueva(); lamina(tierra, Pt, Ct);

        // ================= el fondo de la barranca: crestas de bloques a lo largo, piedras sueltas, roca en las paredes
        const solido = nueva(), veg = nueva();
        const U0 = G.UA - 120, U1 = G.UTOP - 60;
        for (const [mr, kk] of [[-0.42, 1], [0.04, 2], [0.4, 3]]) {
          for (let u = U0; u < U1; u += 5.5) {
            const k = Math.round(u * 3 + kk * 9001);
            if (hz(k, 14) < 0.22) continue;
            const v = (mr + 0.08 * Math.sin(u / 47 + kk) + 0.05 * (hz(k, 15) - 0.5)) * G.hw(u) * 0.95;
            const rr = 0.8 + 1.5 * hz(k, 16) * (0.6 + 0.4 * Math.sin(u / 90 + kk));
            gema(solido, Eg(u, v, rr * 0.2), rr * 1.3 * M, rr * 0.6 * M, rr * M, TAU * hz(k, 17), (k % 3 ? cRoca : cGris2).clone().multiplyScalar(0.62 + 0.35 * hz(k, 18)));
          }
        }
        for (let k = 0; k < 260; k++) {
          const u = U0 + (U1 - U0) * hz(k, 20), m = (hz(k, 21) - 0.5) * 1.4, v = m * G.hw(u);
          const rr = k % 11 === 0 ? 2.0 + 2.2 * hz(k, 22) : 0.4 + 0.9 * hz(k, 22);
          gema(solido, Eg(u, v, rr * 0.18), rr * 1.25 * M, rr * 0.62 * M, rr * M, TAU * hz(k, 23), cGris2.clone().lerp(cRoca, hz(k, 19)).multiplyScalar(0.7 + 0.4 * hz(k, 24)));
        }
        for (let k = 0; k < 160; k++) {
          const u = U0 + (U1 - U0) * hz(k, 25), sg = hz(k, 26) < 0.5 ? 1 : -1, m = 0.8 + 0.25 * hz(k, 27), v = sg * m * G.hw(u);
          const rr = 1.2 + 2.0 * hz(k, 28);
          gema(solido, Eg(u, v, 0), rr * 1.4 * M, rr * 0.9 * M, rr * M, TAU * hz(k, 29), cPared.clone().multiplyScalar(0.7 + 0.35 * hz(k, 30)));
        }

        // ================= árboles
        const pino = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.35 * M, P[2]], 0.035 * al * M, 4, cTronco);
          for (let j = 0; j < 2; j++) conoG(veg, [P[0], P[1] + al * (0.25 + 0.3 * j) * M, P[2]], al * (0.3 - 0.09 * j) * M, al * (0.5 - 0.08 * j) * M, 6,
            cPino.clone().multiplyScalar(0.88 + 0.2 * hz(k, 40 + j)));
        };
        const frondoso = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.4 * M, P[2]], [P[0], P[1] + al * 0.6 * M, P[2]], 0.04 * al * M, 5, cTronco);
          for (let j = 0; j < 3; j++) { const a = TAU * hz(k, 50 + j), rr = j ? al * 0.2 : 0;
            gema(veg, [P[0] + Math.cos(a) * rr * M, P[1] + al * (0.74 - 0.08 * j) * M, P[2] + Math.sin(a) * rr * M], al * 0.32 * M, al * 0.24 * M, al * 0.3 * M, a,
              cCopa.clone().multiplyScalar(0.82 + 0.28 * hz(k, 53 + j))); }
        };
        // un árbol seco y chamuscado: tronco oscuro y dos o tres ramas peladas
        const seco = (P, al, k) => {
          const T = [P[0], P[1] + al * M, P[2]];
          tubo(veg, [P[0], P[1] - 0.3 * M, P[2]], T, 0.05 * al * M, 5, cQuemado);
          for (let j = 0; j < 3; j++) {
            const a = TAU * (j / 3 + hz(k, 56)), y0 = P[1] + al * (0.45 + 0.17 * j) * M, lr = al * (0.32 - 0.07 * j) * M;
            tubo(veg, [P[0], y0, P[2]], [P[0] + Math.cos(a) * lr, y0 + lr * 0.7, P[2] + Math.sin(a) * lr], 0.022 * al * M, 4, cQuemado);
          }
        };
        if (G.volcan) {
          let nArb = 0;
          for (let k = 0; k < 5000 && nArb < 320; k++) {
            const x = 0.3 + 0.42 * Math.sqrt(hz(k, 70)), th = -Math.PI + TAU * hz(k, 71);
            const u = G.UC - x * G.RB * Math.cos(th), v = G.VC + x * G.RB * Math.sin(th);
            if (G.mOf(u, v) < 1.4 || enVia(u, v, 18) || ruido(u, v, 60, 72) < 0.35 || hz(k, 73) > 0.8) continue;
            const al = 12 + 9 * hz(k, 74), P = Eg(u, v, 0);
            if (x < 0.5 || hz(k, 75) < 0.3) pino(P, al, k); else frondoso(P, al * 0.9, k);
            nArb++;
          }
        }
        // en la orilla alta, árboles secos y chamuscados; más abajo, árboles en la orilla y sueltos por el llano
        for (let k = 0; k < 70; k++) {
          const u = G.L * 0.05 + (G.UTOP - 80 - G.L * 0.05) * hz(k, 76), sg = hz(k, 77) < 0.6 ? 1 : -1, v = sg * G.hw(u) * (1.2 + 0.35 * hz(k, 78));
          if (enVia(u, v, 9)) continue;
          seco(Eg(u, v, 0), 6 + 6 * hz(k, 79), k + 300);
        }
        for (let k = 0; k < 170; k++) {
          const u = G.UA + (G.L * 0.1 - G.UA) * hz(k, 80), sg = hz(k, 81) < 0.6 ? 1 : -1, v = sg * G.hw(u) * (1.25 + 0.6 * hz(k, 82));
          if (enVia(u, v, 10)) continue;
          frondoso(Eg(u, v, 0), 8 + 7 * hz(k, 83), k + 500);
        }
        for (let k = 0; k < 260; k++) {
          const u = G.UA + (Math.min(G.UB, G.L / 2 + 300) - G.UA) * hz(k, 84), v = G.VA + (G.VB - G.VA) * hz(k, 85);
          if (G.mOf(u, v) < 1.5 || enVia(u, v, 22) || ruido(u, v, 90, 86) < 0.55) continue;
          if (G.volcan && Math.hypot(u - G.UC, v - G.VC) < G.RB * 0.75) continue;
          frondoso(Eg(u, v, 0), 7 + 8 * hz(k, 87), k + 900);
        }

        // matorrales y macollas de zacate por el llano (no en la barranca ni en la vía)
        for (let k = 0; k < 520; k++) {
          const u = G.UA + (Math.min(G.UB, G.L / 2 + 400) - G.UA) * hz(k, 140), v = G.VA + (G.VB - G.VA) * hz(k, 141);
          if (G.mOf(u, v) < 1.3 || enVia(u, v, 9) || Math.abs(v - G.vr(u) + 12) < 1.5) continue;
          if (G.volcan && Math.hypot(u - G.UC, v - G.VC) < G.RB * 0.7) continue;
          const rr = 0.8 + 1.6 * hz(k, 142), seco2 = hz(k, 143) < 0.35;
          gema(veg, Eg(u, v, rr * 0.25), rr * 1.3 * M, rr * 0.7 * M, rr * 1.1 * M, TAU * hz(k, 144),
            (seco2 ? cZacate : cCopa.clone().lerp(cPasto2, 0.4)).clone().multiplyScalar(0.75 + 0.3 * hz(k, 145)));
        }

        // ================= la carretera: asfalto, rayas, hombros de grava, baranda, delineadores, cerca y tendido
        const asf = nueva(), rayas = nueva(), muros = nueva(), luces = nueva();
        const RU = G.roadUs().slice().reverse();                               // de abajo hacia arriba (u creciente)
        const RS = [0]; for (let i = 1; i < RU.length; i++) RS.push(RS[i - 1] + Math.hypot(RU[i] - RU[i - 1], G.vr(RU[i]) - G.vr(RU[i - 1])));
        const nor = (u) => { const d = G.vr(u + 1) - G.vr(u - 1), Ld = Math.hypot(2, d); return [-d / Ld, 2 / Ld]; };   // (du, dv): hacia la barranca
        const lado = (u, o) => { const n = nor(u); return [u + n[0] * o, G.vr(u) + n[1] * o]; };
        const enRoad = (u, o, lev) => { const [uu, vv] = lado(u, o); return E(uu, vv, G.hroad(u) + lev); };
        const tira = (acc, o0, o1, col, lev, filtro) => {
          for (let i = 0; i + 1 < RU.length; i++) {
            if (filtro && !filtro(RS[i], RS[i + 1])) continue;
            const a = RU[i], b = RU[i + 1];
            cara(acc, [enRoad(a, o0, lev), enRoad(b, o0, lev), enRoad(b, o1, lev), enRoad(a, o1, lev)], col);
          }
        };
        tira(asf, -3.6, 3.6, cAsf, 0.02);
        tira(asf, 3.6, 6.1, cGrava, 0.0); tira(asf, -6.1, -3.6, cGrava, 0.0);
        tira(rayas, 3.3, 3.45, cRayaB, 0.05); tira(rayas, -3.45, -3.3, cRayaB, 0.05);
        tira(rayas, -0.08, 0.08, cRayaC, 0.05, (s0) => Math.floor(s0 / 6) % 2 === 0);
        // la baranda metálica del lado de la barranca (genérica): postes cada 4 m y la viga doble
        const BU0 = Math.max(G.UA - 100, RU[0]), BU1 = Math.min(G.US + 60, G.UBEND + 40);
        const rail = [];
        for (let u = BU0; u <= BU1; u += 4) {
          const [uu, vv] = lado(u, 6.6), [x, y] = W2(uu, vv);
          rail.push([x, y, (G.hroad(u) - 0.05) * M]);
          const P = enRoad(u, 6.6, -0.1);
          tubo(muros, P, [P[0], P[1] + 0.85 * M, P[2]], 0.07 * M, 4, cPoste);
        }
        malla.pared(muros, rail, 0.5 * M, 0.82 * M, cMetal, { grosor: 0.08 * M });
        // los delineadores del otro lado, cada 40 m (de noche, su ojo refleja)
        for (let u = RU[0] + 20; u < RU[RU.length - 1] - 20; u += 40) {
          const P = enRoad(u, -6.4, -0.05);
          tubo(muros, P, [P[0], P[1] + 1.0 * M, P[2]], 0.06 * M, 4, cMetal);
          const q0 = luces.pos.length / 3;
          gema(luces, [P[0], P[1] + 0.86 * M, P[2]], 0.09 * M, 0.11 * M, 0.09 * M, 0, cAmbar);
          if (noche) malla.marcarLuz(luces, q0, 0.9);
        }
        // la cerca del potrero (postes de madera y dos hilos) y el tendido eléctrico, más allá del hombro derecho
        const CU0 = RU[0], CU1 = Math.min(RU[RU.length - 1], G.UBEND + 60);
        const hilo = [[], []];
        for (let u = CU0; u <= CU1; u += 5) {
          const P = enRoad(u, -12, -0.1), al = 1.25 + 0.15 * hz(Math.round(u), 60);
          tubo(muros, P, [P[0], P[1] + al * M, P[2]], 0.06 * M, 4, cMadera);
          const [uu, vv] = lado(u, -12), [x, y] = W2(uu, vv), z = (G.hroad(u) - 0.1) * M;
          hilo[0].push([x, y, z]); hilo[1].push([x, y, z]);
        }
        malla.pared(muros, hilo[0], 0.62 * M, 0.66 * M, cMadera, { grosor: 0.03 * M });
        malla.pared(muros, hilo[1], 1.05 * M, 1.09 * M, cMadera, { grosor: 0.03 * M });
        let prev = null;
        for (let u = CU0 + 15; u <= CU1; u += 62) {
          const P = enRoad(u, -16, -0.1), T = [P[0], P[1] + 9 * M, P[2]];
          tubo(muros, P, T, 0.14 * M, 6, cPoste);
          const n = nor(u), [ax, ay] = [n[0] * ux - n[1] * uy, n[0] * uy + n[1] * ux];
          const B0 = [T[0] - ax * 1.1 * M, T[1] - 0.4 * M, T[2] + ay * 1.1 * M], B1 = [T[0] + ax * 1.1 * M, T[1] - 0.4 * M, T[2] - ay * 1.1 * M];
          tubo(muros, B0, B1, 0.06 * M, 4, cMadera);
          if (prev) for (const [a, b] of [[prev[0], B0], [prev[1], B1]]) {
            let q = a;
            for (let j = 1; j <= 4; j++) { const f = j / 4, sag = 0.9 * M * 4 * f * (1 - f);
              const w = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag + 0.05 * M, a[2] + (b[2] - a[2]) * f];
              tubo(muros, q, w, 0.025 * M, 3, tonos.linea.clone()); q = w; }
          }
          prev = [B0, B1];
        }

        // ================= el cráter: de noche, un resplandor apenas en su fondo
        let craterP = null;
        if (G.volcan) {
          const zc = G.vis(G.UC, G.VC);
          craterP = E(G.UC, G.VC, zc + 2);
          if (noche) {
            const q0 = luces.pos.length / 3;
            for (let k = 0; k < 7; k++) { const a = TAU * k / 7, rr = 0.03 * G.RB * (0.5 + 0.5 * hz(k, 120));
              gema(luces, E(G.UC + Math.cos(a) * rr, G.VC + Math.sin(a) * rr, zc + 1.5), 10 * M, 2 * M, 10 * M, a, cAmbar.clone().lerp(tonos.mal, 0.4)); }
            malla.marcarLuz(luces, q0, 0.55);
          }
        }

        // ================= las mallas fijas
        poner(tierra, { desfase: 0 }, 2);
        poner(asf, { desfase: 4, textura: 0.6 }, 3);
        poner(rayas, { desfase: 6 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(muros, {}, 3);
        if (luces.pos.length) { const ml = malla.material({ luz: noche }); malla.poner(luces, ml, 4); mats.push(ml); if (noche) ml.uniforms.uBrillo.value = 1.6; }

        // ================= EL FLUJO: la base densa (una lámina que se recalcula con la carrera), sus bloques y la nube
        const BU = []; for (let u = G.UTOP - 40; u > G.UA - FD + 40; u -= 4) BU.push(u);
        const NCb = 11, NRb = BU.length;
        const gB = new THREE.BufferGeometry(), bpos = new Float32Array(NRb * NCb * 3), bcol = new Float32Array(NRb * NCb * 3);
        gB.setAttribute("position", new THREE.BufferAttribute(bpos, 3)); gB.setAttribute("color", new THREE.BufferAttribute(bcol, 3));
        { const idx = []; for (let i = 0; i + 1 < NRb; i++) for (let j = 0; j + 1 < NCb; j++) { const a = i * NCb + j, b = a + 1, c = a + NCb, d = c + 1; idx.push(a, c, b, b, c, d); }
          gB.setIndex(NRb * NCb > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1)); }
        const matB = malla.material({ desfase: 2 }); mats.push(matB);
        const base = new THREE.Mesh(gB, matB); base.frustumCulled = false; base.renderOrder = 3; scene.add(base);
        const NBk = 46, OP = oct.length / 3;
        const gK = new THREE.BufferGeometry(), kpos = new Float32Array(NBk * OP * 3), kcol = new Float32Array(NBk * OP * 3);
        gK.setAttribute("position", new THREE.BufferAttribute(kpos, 3)); gK.setAttribute("color", new THREE.BufferAttribute(kcol, 3));
        const matK = malla.material({}); mats.push(matK);
        const bloques = new THREE.Mesh(gK, matK); bloques.frustumCulled = false; bloques.renderOrder = 3; scene.add(bloques);
        const uPx = { value: 1 };
        const NN = 560, NH = 150, NV = G.volcan ? 90 : 0;
        const gN = new THREE.BufferGeometry(), npos = new Float32Array((NN + NH) * 3), nA = new Float32Array((NN + NH) * 3);
        gN.setAttribute("position", new THREE.BufferAttribute(npos, 3)); gN.setAttribute("aP", new THREE.BufferAttribute(nA, 3));
        const nube = new THREE.Points(gN, matPuntos(cNubeB, cNubeA, uPx)); nube.frustumCulled = false; nube.renderOrder = 8; scene.add(nube);
        let vapor = null;
        if (NV) {
          const gV = new THREE.BufferGeometry(), vpos = new Float32Array(NV * 3), vA = new Float32Array(NV * 3);
          gV.setAttribute("position", new THREE.BufferAttribute(vpos, 3)); gV.setAttribute("aP", new THREE.BufferAttribute(vA, 3));
          vapor = new THREE.Points(gV, matPuntos(cVapB, cVapA, uPx)); vapor.frustumCulled = false; vapor.renderOrder = 8; scene.add(vapor);
        }
        const part = []; for (let i = 0; i < NN + NH + NBk + NV; i++) part.push([hz(i + 700, 1), hz(i + 700, 2), hz(i + 700, 3), hz(i + 700, 4), hz(i + 700, 5), hz(i + 700, 6)]);

        // ================= la gente y el carro
        const TG = clamp(+p.tamano_gente || 1, 1, 4);
        const tipoP = p.personajes !== false && MAQ.OBJETOS.joven_urbano ? "joven_urbano" : "persona";
        const corre = p.vel_corredor_kmh >= 0 ? ctx.flota(tipoP, 1, { tamano: TG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id }) : null;
        // tamano_carro: escala SOLO el carro (1 = real), para que se lea junto al frente a 450–1100 m; crece hacia el carril
        // de afuera (lejos del corredor del hombro), así no se le monta encima
        const TC = clamp(+p.tamano_carro || 1, 1, 6);
        const carro = p.vel_carro_kmh > 0 ? ctx.flota("carro", 1, { tamano: TC, orden: 5, luces: true, semilla: (p.semilla + 3) % 991, pieza: p.id,
          color: (j, vs) => vs[(p.semilla * 3 + 1) % vs.length] }) : null;

        const est = { id: p.id, p, G, M, W2, E, ux, uy, mats, uPx, base, gB, bpos, bcol, BU, NCb, NRb, bloques, gK, kpos, kcol, NBk,
          nube, gN, npos, nA, NN, NH, vapor, NV, part, corre, carro, TC, craterP, hz,
          cBase, cBaseTop, cBloque, oct, sombra };
        const leerFase = (ct) => { const f = ctx.fase(p.id, "carrera"); return f > 0 ? f : clamp(+p.carrera || 0, 0, 1); };
        MAQ.BARRANCACARRERA.piezas[p.id] = { G, W2, M, ux, uy, fase: leerFase,
          frente: (f) => G.US - recorrido(G, f, p.vel_flujo_kmh, p.vel_flujo_kmh),
          corredor: (f) => G.US - recorrido(G, f, p.vel_corredor_kmh, p.vel_flujo_kmh),
          carro: (f) => G.US - recorrido(G, f, p.vel_carro_kmh, p.vel_flujo_kmh) };
        est.pub = MAQ.BARRANCACARRERA.piezas[p.id];
        return est;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const { G, M, W2, E, p, part, hz } = s;
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !m.uniforms.uLuz) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        const f = s.pub.fase(t), uf = s.pub.frente(f), HB = 5.2;
        const enC = (u, m) => { const v = m * G.hw(u); return E(u, v, G.vis(u, v)); };
        // el grosor de la base a d metros detrás del frente (la cabeza más gruesa; oleadas que la recorren hacia el frente)
        const grosor = (d, u) => {
          const nariz = 0.22 + 0.78 * liso(-3, 20, d), cuerpo = 0.74 + 0.36 * Math.exp(-Math.max(0, d) / 90);
          const ola = 1 + 0.2 * Math.max(0, Math.sin(TAU * (d + t * 9) / 75)) * liso(10, 40, d);
          return HB * nariz * cuerpo * ola * (1 - 0.55 * liso(G.UTOP - 320, G.UTOP - 40, u));
        };
        // ---- la base
        {
          const { bpos, bcol, BU, NCb, NRb, cBase, cBaseTop, sombra } = s;
          let nv = 0;
          for (let i = 0; i < NRb; i++) {
            const u0 = BU[i], last = u0 < uf - 3;
            const u = last ? uf - 3 : u0, d = u - uf;
            for (let j = 0; j < NCb; j++) {
              const m = -0.95 + 1.9 * j / (NCb - 1), c = Math.max(0, 1 - Math.pow(Math.abs(m) / 0.95, 4));
              const v = m * G.hw(u), g = grosor(d, u) * c, rug = 0.4 * c * Math.sin(u * 0.7 + m * 6 + t * 2.6) * Math.sin(u * 0.23 - t * 1.3);
              const [x, y] = W2(u, v), k = (i * NCb + j) * 3;
              bpos[k] = x; bpos[k + 1] = ctx.suelo(x, y) + (G.vis(u, v) + 0.15 + g + rug) * M; bpos[k + 2] = -y;
            }
            nv = i + 1;
            if (last) break;
          }
          // la luz de cada vértice con la normal de la lámina (diferencias con los vecinos)
          const P = (i, j) => { const k = (Math.max(0, Math.min(nv - 1, i)) * NCb + Math.max(0, Math.min(NCb - 1, j))) * 3; return [bpos[k], bpos[k + 1], bpos[k + 2]]; };
          for (let i = 0; i < nv; i++) for (let j = 0; j < NCb; j++) {
            const a = P(i - 1, j), bb = P(i + 1, j), c = P(i, j - 1), d = P(i, j + 1);
            const e1 = [bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const l = sombra(nx / n, ny / n, nz / n), k = (i * NCb + j) * 3;
            const w = 0.5 + 0.5 * Math.sin(BU[i] * 0.31 + j * 1.7), mm = Math.abs(-0.95 + 1.9 * j / (NCb - 1));
            const cr = cBase.r + (cBaseTop.r - cBase.r) * w * (1 - mm), cg = cBase.g + (cBaseTop.g - cBase.g) * w * (1 - mm), cb = cBase.b + (cBaseTop.b - cBase.b) * w * (1 - mm);
            bcol[k] = cr * l; bcol[k + 1] = cg * l; bcol[k + 2] = cb * l;
          }
          s.gB.setDrawRange(0, Math.max(0, nv - 1) * (NCb - 1) * 6);
          s.gB.attributes.position.needsUpdate = true; s.gB.attributes.color.needsUpdate = true;
          s.base.visible = nv > 1;
        }
        // ---- los bloques que ruedan en la cabeza
        {
          const { kpos, kcol, NBk, oct, cBloque, sombra } = s, OP = oct.length / 3;
          let o = 0;
          for (let q = 0; q < NBk; q++) {
            const h = part[s.NN + s.NH + q];
            const a = ((h[0] - t * (0.08 + 0.06 * h[1])) % 1 + 1) % 1, d = -2.5 + 42 * a * a;
            const u = uf + d, m = (h[2] - 0.5) * 1.5;
            const sz = (0.7 + 1.6 * h[3] * h[3]) * Math.sin(Math.PI * a), ok = u <= G.UTOP - 40 && sz > 0.02;
            const v = m * G.hw(u), c = Math.max(0, 1 - Math.pow(Math.abs(m) / 0.95, 4));
            const [x, y] = W2(u, v), z0 = ctx.suelo(x, y) + (G.vis(u, v) + 0.15 + grosor(d, u) * c * 0.92 + sz * 0.4) * M;
            const ang = -t * (1.5 + 2 * h[4]) * (1 + 0.6 * (1 - a)), ca = Math.cos(ang), sa = Math.sin(ang), ry = TAU * h[5];
            // gira alrededor del eje transversal (rueda cuesta abajo): en local (a lo largo, arriba, a lo ancho)
            const fu = [-s.ux, -s.uy], fl = [-s.uy, s.ux];                   // cuesta abajo y a lo ancho (hacia +v), en (x, y) del mundo
            for (let k = 0; k < OP; k += 3) {
              const tri = [];
              for (let jj = 0; jj < 3; jj++) {
                const vx = oct[(k + jj) * 3] * sz * 1.15, vy = oct[(k + jj) * 3 + 1] * sz * 0.8, vz = oct[(k + jj) * 3 + 2] * sz;
                const lx = vx * Math.cos(ry) - vz * Math.sin(ry), lz = vx * Math.sin(ry) + vz * Math.cos(ry);
                const al = lx * ca - vy * sa, ar = lx * sa + vy * ca;      // rodar: a lo largo y arriba
                tri.push([x + (fu[0] * al + fl[0] * lz) * M, z0 + ar * M, -(y + (fu[1] * al + fl[1] * lz) * M)]);
              }
              const e1 = [tri[1][0] - tri[0][0], tri[1][1] - tri[0][1], tri[1][2] - tri[0][2]], e2 = [tri[2][0] - tri[0][0], tri[2][1] - tri[0][1], tri[2][2] - tri[0][2]];
              let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
              const n = Math.hypot(nx, ny, nz) || 1, l = sombra(nx / n, Math.abs(ny / n), nz / n) * (0.75 + 0.45 * h[1]);
              for (const w of tri) {
                kpos[o * 3] = ok ? w[0] : 0; kpos[o * 3 + 1] = ok ? w[1] : -1e5; kpos[o * 3 + 2] = ok ? w[2] : 0;
                kcol[o * 3] = cBloque.r * l; kcol[o * 3 + 1] = cBloque.g * l; kcol[o * 3 + 2] = cBloque.b * l; o++;
              }
            }
          }
          s.gK.attributes.position.needsUpdate = true; s.gK.attributes.color.needsUpdate = true;
        }
        // ---- la nube: el cuerpo (se queda atrás y se aclara) y la cabeza que se enrosca sobre el frente
        {
          const { npos, nA, NN, NH } = s;
          let o = 0;
          const pon = (X, Y, Z, a, tam, sh) => { npos[o * 3] = X; npos[o * 3 + 1] = Z; npos[o * 3 + 2] = -Y; nA[o * 3] = a; nA[o * 3 + 1] = tam * M; nA[o * 3 + 2] = sh; o++; };
          for (let k = 0; k < NN; k++) {
            const h = part[k], a = ((h[0] + t * 0.045) % 1 + 1) % 1, bm = -2 + 300 * Math.pow(a, 1.35), u = uf + bm;
            if (u > G.UTOP - 20) { pon(0, 0, 0, 0, 0, 0); continue; }
            const ancho = G.hw(u) * (0.75 + 0.6 * a) * 1.15, v = (h[1] - 0.5) * 2 * ancho + 5 * Math.sin(t * 0.7 + TAU * h[3]) * a;
            const [x, y] = W2(u + 4 * Math.sin(t * 0.9 + TAU * h[4]) * (0.3 + a), v), g = grosor(bm, u);
            const z = ctx.suelo(x, y) + (G.vis(u, 0) + g + 1.5 + (4 + 30 * Math.pow(a, 0.8)) * (0.35 + 0.65 * h[2]) + 2 * Math.sin(t * 1.1 + TAU * h[5])) * M;
            const tam = 9 + 20 * a + 8 * h[3], al = 0.52 * Math.pow(1 - a, 0.8) * liso(-2, 6, bm) * (0.7 + 0.3 * h[2]);
            pon(x, y, z, al, tam, Math.min(1, 0.1 + 0.9 * a * (0.5 + 0.5 * h[2])));
          }
          for (let k = 0; k < NH; k++) {
            const h = part[NN + k], ang = t * (1.3 + 0.5 * h[0]) + TAU * h[1], R = 4 + 7 * h[2];
            const u = uf + 3 + R * (1 - Math.cos(ang)) * 0.8 + 10 * h[3];
            if (u > G.UTOP - 20) { pon(0, 0, 0, 0, 0, 0); continue; }
            const v = (h[4] - 0.5) * 2 * G.hw(u) * 0.95;
            const [x, y] = W2(u, v), g = grosor(u - uf, u);
            const z = ctx.suelo(x, y) + (G.vis(u, 0) + g * 0.8 + R * (1 + Math.sin(ang)) * 0.75 + 1) * M;
            pon(x, y, z, 0.55 * (0.7 + 0.3 * h[5]), 7 + 9 * h[2], 0.12 + 0.3 * h[5]);
          }
          s.gN.attributes.position.needsUpdate = true; s.gN.attributes.aP.needsUpdate = true;
        }
        // ---- el vapor del cráter (gris claro a blanco): sube y se lo lleva el viento
        if (s.vapor) {
          const g = s.vapor.geometry, P = g.attributes.position.array, A = g.attributes.aP.array, C = s.craterP;
          for (let k = 0; k < s.NV; k++) {
            const h = part[s.NN + s.NH + s.NBk + k], a = ((t / 14 + h[0]) % 1 + 1) % 1;
            const dx = (s.ux * -0.4 - s.uy * 0.9), dy = (s.uy * -0.4 + s.ux * 0.9);
                        P[k * 3] = C[0] + (dx * a * a * 260 + (h[1] - 0.5) * 50 * (0.3 + a)) * M;
            P[k * 3 + 1] = C[1] + (10 + 240 * Math.pow(a, 0.7) + 20 * h[2]) * M;
            P[k * 3 + 2] = C[2] - (dy * a * a * 260 + (h[3] - 0.5) * 50 * (0.3 + a)) * M;
            A[k * 3] = 0.5 * (1 - a) * liso(0, 0.12, a) * (0.7 + 0.3 * h[4]); A[k * 3 + 1] = (30 + 110 * a) * M; A[k * 3 + 2] = 0.4 + 0.6 * h[5];
          }
          g.attributes.position.needsUpdate = true; g.attributes.aP.needsUpdate = true;
        }
        // ---- el corredor y el carro: salen de la línea con la fase (antes, el corredor espera de pie y el carro no está)
        // con un evento, corre mientras la fase avanza; sin él, `carrera` entre 0 y 1 es un instante de la carrera (en zancada)
        const corriendo = f > 0 && f < 1;
        const dir = [-s.ux, -s.uy];                                          // cuesta abajo
        if (s.corre) {
          const u = s.pub.corredor(f), v = G.vr(u) + 4.9, [x, y] = W2(u, v), vel = corriendo && p.vel_corredor_kmh > 0 ? p.vel_corredor_kmh / 3.6 : 0;
          s.corre.poner(0, x, y, dir[0], dir[1], 1, 0, vel);
          s.corre.listo();
        }
        if (s.carro) {
          const u = s.pub.carro(f), v = G.vr(u) + 1.8 - (s.TC - 1) * 1.1, [x, y] = W2(u, v);
          s.carro.poner(0, x, y, dir[0], dir[1], 1, 0, corriendo ? p.vel_carro_kmh / 3.6 : 0);
          s.carro.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
