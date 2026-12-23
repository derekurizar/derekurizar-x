// Pieza «aldeasinred» (ficha: aldeasinred.json; reglas: scripts/maqueta_tipos/aldeasinred.py): el final de la red en una
// ladera de montaña. Centrada en `lugar` y orientada por `rumbo` (u: ladera ARRIBA; v: a su izquierda). METROS × `tamano`.
// Genérica: ningún lugar real, sin nombres, sin personas reales, sin ropa de ningún pueblo, sin texto ni cifras.
// - La ladera (su relieve H, el mismo en el .py y publicado en `_alturas`) con bosque de pinos y latifoliadas, el monte de
//   los cerros detrás, la vereda de tierra que sube en zigzag (piedras, rodadas) y los rellanos de cada casa.
// - La línea de distribución: llega de abajo, sube en `postes` (poste genérico con cruceta y aisladores, bastidor de baja),
//   un transformador montado en un poste, las acometidas a las casas de abajo y el ÚLTIMO poste con su remate y su retenida.
// - Las casas (lo verificado: tablas de madera, techo de lámina, piso de tierra): las de abajo, conectadas, con su foco
//   bajo el alero y las ventanas encendidas; las de arriba, sin cable: la luz tenue de la vela que tiembla y el humo de la
//   leña. La casa lejana tiene su galera: el fogón (tres piedras, comal, olla, brasas) y la banca con la vela.
// - La gente (de la biblioteca, `personajes`): la mujer que enciende la vela junto al fogón, el hombre que sube la vereda con
//   una luz de mano y los vecinos de abajo en sus puertas.
// La fase «red» (0–1; el evento `fase` o el parámetro `red`): la línea se enciende poste por poste ladera arriba, cada casa
// conectada prende su foco cuando le llega y la línea se detiene en el último poste. Publica MAQ.ALDEASINRED.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // ---- la traza (la misma en aldeasinred.py)
  const U0 = -90, U1 = 104, V0 = -84, V1 = 84;
  const VEREDA = [[-90, 20], [-72, 30], [-56, 16], [-40, 30], [-24, 15], [-8, 29], [8, 15], [24, 28], [38, 16], [50, 30], [60, 23], [68, 31], [71.2, 33]];
  const LINEA = [[-82, -6], [-50, -2], [-18, -5], [8, 0], [28, 2]];
  const CASAS_RED = [[-70, -17], [-34, 9], [2, -17], [-60, 10], [-22, -21], [16, 11], [-46, -19], [-10, 10], [18, -19], [-56, -34], [-30, -38], [-4, -35]];
  const CASAS_LEJOS = [[75, 33], [42, -9], [58, -28], [66, 58], [86, -2], [48, 52], [90, 40], [62, -52], [84, -36], [55, 6]];
  const PUERTA = [72.6, 33.0], FOGON = [74.4, 28.4];
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const H = (u, v) => {
    const b = u + 84, base = 0.26 * (b + Math.sqrt(b * b + 120)) / 2;
    const ola = (1.5 * Math.sin(0.045 * v + 0.02 * u) + 0.9 * Math.sin(0.09 * u - 0.06 * v + 1.3)) * sm(-92, -64, u);
    const cresta = sm(92, 170, u) * (26 + 16 * Math.sin(0.021 * v + 0.7) + 8 * Math.sin(0.05 * v - 1.1));
    const lados = sm(70, 150, Math.abs(v)) * (22 + 11 * Math.sin(0.03 * u + 0.4 + (v < 0 ? 0.9 : 0)));
    return base + ola + cresta + lados;
  };
  const polil = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
  const enPol = (P, s) => {
    s = Math.max(0, Math.min(P.L, s));
    let k = 1; while (k < P.S.length - 1 && P.S[k] < s) k++;
    const a = P.pts[k - 1], b = P.pts[k], l = (P.S[k] - P.S[k - 1]) || 1, f = (s - P.S[k - 1]) / l;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const distPol = (pts, u, v) => {
    let d = 1e9;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const f = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / l2));
      d = Math.min(d, Math.hypot(u - ax - dx * f, v - ay - dy * f));
    }
    return d;
  };
  const vLinea = (u) => {
    for (let i = 1; i < LINEA.length; i++) {
      const a = LINEA[i - 1], b = LINEA[i];
      if (u <= b[0] || i === LINEA.length - 1) { const f = Math.max(0, Math.min(1, (u - a[0]) / ((b[0] - a[0]) || 1))); return a[1] + (b[1] - a[1]) * f; }
    }
    return LINEA[LINEA.length - 1][1];
  };
  const postesUV = (n) => { const P = polil(LINEA); n = Math.max(2, n | 0); const r = []; for (let j = 0; j < n; j++) { const q = enPol(P, P.L * j / (n - 1)); r.push([q[0], q[1]]); } return r; };
  const casasRed = (n, sep) => {
    const f = 0.55 + 0.45 * sep;
    return CASAS_RED.slice(0, n).map(([u, v]) => { const vl = vLinea(u); let d = (v - vl) * f; if (Math.abs(d) < 8) d = Math.sign(d || 1) * 8; return [u, vl + d]; });
  };
  const casasLejos = (n, sep) => {
    const f = 0.55 + 0.45 * sep, p0 = CASAS_LEJOS[0];
    return [p0].concat(CASAS_LEJOS.slice(1, n).map(([u, v]) => [p0[0] + (u - p0[0]) * f, p0[1] + (v - p0[1]) * f]));
  };
  const forma = (lejos, i) => {
    if (lejos && i === 0) return [0, 5.6, 4.2];
    if (lejos) return [((i * 29 + 3) % 9 - 4) * 5, 4.8 + (i * 11 % 5) * 0.3, 3.8 + (i * 5 % 4) * 0.25];
    return [((i * 37) % 9 - 4) * 5, 5.2 + (i * 13 % 5) * 0.3, 4.0 + (i * 7 % 4) * 0.25];
  };
  const PIEZAS = {};

  MAQ.PIEZAS.aldeasinred = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.verde.clone().lerp(tonos.campo, 0.35).multiplyScalar(oscuro ? 1.0 : 0.74);
      const cSoto = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 0.8 : 0.55);
      const cTierra = lin(COL.tierra_media).lerp(tonos.calle, 0.3).multiplyScalar(oscuro ? 0.9 : 0.66);
      const cApis = tonos.calle.clone().lerp(lin(COL.tierra_media), 0.5).lerp(tonos.arena, 0.15).multiplyScalar(oscuro ? 1 : 0.86);
      const cVereda = lin(COL.tierra_media).lerp(tonos.asfalto, 0.2).multiplyScalar(oscuro ? 0.95 : 0.72);
      const cCerro = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.25).lerp(tonos.campo2, 0.2).multiplyScalar(oscuro ? 0.9 : 0.62);
      const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.35).lerp(tonos.linea, 0.18).multiplyScalar(oscuro ? 0.95 : 0.55);
      const cHoja = tonos.verde.clone().lerp(tonos.campo, 0.2).multiplyScalar(oscuro ? 1.1 : 0.7);
      const cMaiz = tonos.verde.clone().lerp(tonos.campo2, 0.18).multiplyScalar(oscuro ? 1.3 : dia ? 0.95 : 1.05);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTabla = cMadera.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(oscuro ? 1.15 : 1.1);
      const cTronco = cMadera.clone().lerp(tonos.muro, 0.2).multiplyScalar(0.8);
      const cJunta = cTabla.clone().multiplyScalar(0.55);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.35).lerp(tonos.asfalto, 0.2).multiplyScalar(oscuro ? 1.1 : 1.0);
      const cOxido = cLamina.clone().lerp(lin(COL.tierra_media), 0.6).multiplyScalar(0.85);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.2);
      const cPiedra = tonos.muro.clone().lerp(tonos.asfalto, 0.45);
      const cBarro = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(0.85);
      const cMetal = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(1.05);
      const cPoste = tonos.muro.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cPosteO = cPoste.clone().multiplyScalar(0.7);
      const cPorcel = tonos.muro.clone().lerp(tonos.arena, 0.3).multiplyScalar(1.15);
      const cCable = tonos.linea.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(oscuro ? 1.4 : 0.5);
      const cAcento = lin(COL.acento);
      const cCera = tonos.arena.clone().lerp(tonos.muro, 0.2).multiplyScalar(1.2);
      const cLuz = lin(COL.luces), cBrasa = cLuz.clone().lerp(tonos.mal, 0.45);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      const UP = [0, 1, 0];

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
      // puntos que brillan (focos, velas, brasas, la luz de mano, el paso de la energía): aK = cuánto (por cuadro), aF = semilla
      const puntos = (col, tam, tiembla, max, aditivo = true) => {
        const U = { uPx: { value: 1 }, uT: { value: 0 }, uTam: { value: tam }, uMax: { value: max }, uFl: { value: tiembla }, cA: { value: col.clone() } };
        return new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: "uniform float uPx, uTam, uT, uMax, uFl; attribute vec2 aK; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK.x > 0.0 ? clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, uMax) : 0.0; vA = aK.x * (1.0 - uFl * (0.16 - 0.1 * sin(uT * 7.3 + aK.y * 40.0) - 0.06 * sin(uT * 13.1 + aK.y * 17.0))); }",
          fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 4.0); if (a < 0.003) discard; gl_FragColor = vec4(srgb(cA) * a, a); }" });
      };
      const nubePts = (lista, mat, orden) => {
        const g = new THREE.BufferGeometry(), pos = new Float32Array(Math.max(1, lista.length) * 3), aK = new Float32Array(Math.max(1, lista.length) * 2);
        lista.forEach((b, i) => { pos.set(b.P, i * 3); aK[i * 2 + 1] = b.f || 0; });
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aK", new THREE.BufferAttribute(aK, 2));
        const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
        return { g, aK, pos, n: lista.length };
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, PG = 1.1;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const dentro = (u, v) => u >= U0 && u <= U1 && v >= V0 && v <= V1;
        const gy = (u, v) => { const [x, y] = W2(u, v); return dentro(u, v) ? ctx.altura(x, y) : ctx.suelo(x, y) + H(u, v) * M; };
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, gy(u, v) + h * M, -y]; };
        const dirL = (du, dv) => { const [dx, dy] = D2(du, dv); return [dx, 0, -dy]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); return malla.poner(acc, mat, orden); };
        const suelo = malla.nueva(), monte = malla.nueva(), solido = malla.nueva(), lamina = malla.nueva(), vereda = malla.nueva();
        const milpa = malla.nueva(), huecos = malla.nueva(), vent = malla.nueva(), fuego = malla.nueva(), cables = malla.nueva(), llama = malla.nueva();
        const flB = malla.nueva(), flA = malla.nueva(), SEG = [];
        const VER = polil(VEREDA.concat([PUERTA]));
        const sep = clamp(+p.separacion || 0.8, 0.5, 1);
        const PU = postesUV(clamp(p.postes | 0, 3, 10)), NPo = PU.length, jT = NPo > 2 ? Math.floor(NPo / 2) : 0;
        const RED = casasRed(clamp(p.casas_red | 0, 0, 12), sep), LEJ = casasLejos(clamp(p.casas_lejos | 0, 1, 10), sep);
        const LIN = polil(PU), svP = PU.map((q, j) => j / (NPo - 1));

        // ================= las casas: marco, rellano, qué poste les da la acometida
        const CASAS = [];
        const mkCasa = (lejos, i, [cu, cv]) => {
          const [g, la, lb] = forma(lejos, i), a = g * Math.PI / 180;
          const B = [Math.cos(a), Math.sin(a)], A = [-Math.sin(a), Math.cos(a)];        // B: hacia el fondo (ladera arriba); A: a lo largo del frente
          const Yb = gy(cu, cv), wall = 2.35 + 0.2 * hz(i + (lejos ? 50 : 0), 3);
          const UV = (aa, bb) => [cu + aa * A[0] + bb * B[0], cv + aa * A[1] + bb * B[1]];
          const P = (aa, bb, h) => { const [u, v] = UV(aa, bb), [x, y] = W2(u, v); return [x, Yb + h * M, -y]; };
          const D = (da, db) => dirL(da * A[0] + db * B[0], da * A[1] + db * B[1]);
          let jP = 0, dP = 1e9; PU.forEach(([pu, pv], j) => { const d = Math.hypot(pu - cu, pv - cv); if (d < dP) { dP = d; jP = j; } });
          return { lejos, i, cu, cv, la, lb, g, a, A, B, Yb, wall, UV, P, D, jP, sv: svP[jP] };
        };
        RED.forEach((q, i) => CASAS.push(mkCasa(false, i, q)));
        LEJ.forEach((q, i) => CASAS.push(mkCasa(true, i, q)));
        const PROT = CASAS.find((q) => q.lejos && q.i === 0);
        const patioR = (q) => Math.max(q.la, q.lb) / 2 + (q === PROT ? 6.5 : 3.6);
        const cercaCasa = (u, v, extra) => CASAS.some((q) => Math.hypot(u - q.cu, v - q.cv) < patioR(q) + extra);
        // las parcelas de milpa junto a algunas casas de abajo (al lado, fuera de la vereda y de la línea)
        const PARC = [];
        CASAS.forEach((q) => {
          if (q.lejos ? q.i % 3 !== 1 : q.i % 2 !== 0) return;
          const s = hz(q.i + (q.lejos ? 70 : 0), 5) < 0.5 ? 1 : -1, ca = s * (q.la / 2 + 7.5);
          const [pu, pv] = q.UV(ca, 0.5);
          if (distPol(VER.pts, pu, pv) < 9 || distPol(PU, pu, pv) < 8 || CASAS.some((o) => o !== q && Math.hypot(pu - o.cu, pv - o.cv) < patioR(o) + 6)) return;
          PARC.push({ q, ca, pu, pv });
        });
        const enParcela = (u, v) => PARC.some((z) => { const du = u - z.pu, dv = v - z.pv, a = du * z.q.A[0] + dv * z.q.A[1], b = du * z.q.B[0] + dv * z.q.B[1]; return Math.abs(a) < 5 && Math.abs(b) < 4; });

        // ================= el suelo: la ladera (con el relieve publicado) y los cerros alrededor, en UNA malla sin costura
        {
          const lineas = (a0, a1, b0, b1) => { const L = []; for (let x = -200; x < a0 - 0.01; x += 12) L.push(x); for (let x = a0; x < a1 - 0.01; x += (a1 - a0) / Math.round((a1 - a0) / 1.6)) L.push(x); for (let x = a1; x <= b1; x += 10) L.push(x); return L; };
          const Lu = lineas(U0, U1, 0, 340).filter((x) => x >= -200), Lv = [];
          for (let x = -340; x < V0 - 0.01; x += 10) Lv.push(x);
          for (let x = V0; x < V1 - 0.01; x += (V1 - V0) / Math.round((V1 - V0) / 1.6)) Lv.push(x);
          for (let x = V1; x <= 340; x += 10) Lv.push(x);
          const nu = Lu.length, nv = Lv.length, Y = new Float32Array(nu * nv), q0 = suelo.pos.length / 3;
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) Y[i * nv + j] = gy(Lu[i], Lv[j]);
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const u = Lu[i], v = Lv[j], [x, y] = W2(u, v), y0 = Y[i * nv + j];
            const i0 = Math.max(0, i - 1), i1 = Math.min(nu - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nv - 1, j + 1);
            const dyu = (Y[i1 * nv + j] - Y[i0 * nv + j]) / ((Lu[i1] - Lu[i0]) * M), dyv = (Y[i * nv + j1] - Y[i * nv + j0]) / ((Lv[j1] - Lv[j0]) * M);
            const [gux, guy] = D2(1, 0), [gvx, gvy] = D2(0, 1);
            const nx = -(dyu * gux + dyv * gvx), nz = (dyu * guy + dyv * gvy);
            const l = sombra(nx, 1, nz);
            const n1 = ruido(u, v, 11, 3), n2 = ruido(u, v, 3, 4), lejos = !dentro(u, v);
            if (lejos) {
              c.copy(cCerro).lerp(cSoto, 0.5 * sm(0.4, 0.8, ruido(u, v, 26, 5))).multiplyScalar(0.86 + 0.2 * n2);
            } else {
              const bos = sm(0.45, 0.75, ruido(u, v, 18, 6)) * (0.4 + 0.6 * sm(-40, 60, u));
              c.copy(cPasto).lerp(cSoto, 0.75 * bos).multiplyScalar(0.84 + 0.22 * n1 + 0.1 * n2);
              if (enParcela(u, v)) c.copy(cTierra).multiplyScalar(0.88 + 0.16 * n1 + 0.08 * n2);
              let pat = 0; for (const q of CASAS) pat = Math.max(pat, 1 - sm(patioR(q) - 2.2, patioR(q) + 0.6, Math.hypot(u - q.cu, v - q.cv)));
              c.lerp(cApis.clone().multiplyScalar(0.88 + 0.16 * n2), pat);
              const dl = distPol(PU, u, v); if (dl < 4) c.lerp(cPasto.clone().multiplyScalar(1.05), 0.3 * (1 - dl / 4));     // la brecha de la línea, rozada
            }
            suelo.pos.push(x, y0 + 0.02 * M, -y); suelo.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) {
            const a = q0 + i * nv + j, b = a + 1, d = a + nv, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
        }

        // ================= la vereda: angosta y quebrada, de abajo hasta la puerta de la casa lejana
        {
          const paso = 0.5, N = Math.round(VER.L / paso);
          let prev = null;
          for (let i = 0; i <= N; i++) {
            const s = VER.L * i / N, [u, v, du, dv] = enPol(VER, s);
            const w = 0.5 + 0.22 * ruido(s, 0, 3, 31) + 0.12 * hz(i, 32), nu = -dv, nv = du;
            const cc = cVereda.clone().multiplyScalar(0.85 + 0.25 * ruido(s, 1, 2, 33));
            const cur = { L: [u + nu * w, v + nv * w], R: [u - nu * w, v - nv * w], C: [u, v] };
            if (prev) {
              cara(vereda, [E(prev.L[0], prev.L[1], 0.07), E(cur.L[0], cur.L[1], 0.07), E(cur.C[0], cur.C[1], 0.06), E(prev.C[0], prev.C[1], 0.06)], cc, null);
              cara(vereda, [E(prev.C[0], prev.C[1], 0.06), E(cur.C[0], cur.C[1], 0.06), E(cur.R[0], cur.R[1], 0.07), E(prev.R[0], prev.R[1], 0.07)], cc.clone().multiplyScalar(0.9), null);
            }
            prev = cur;
            if (hz(i, 34) < 0.4) {
              const sd = (hz(i, 35) - 0.5) * 2.6 * w, sp = 0.09 + 0.14 * hz(i, 36);
              gema(solido, ico, E(u + nu * sd, v + nv * sd, sp * 0.35), sp * M, sp * 0.6 * M, sp * 0.85 * M, hz(i, 37) * 3, cPiedra.clone().multiplyScalar(0.8 + 0.35 * hz(i, 38)), 0.15);
            }
            if (i % 2 === 0 && hz(i, 39) < 0.6) {        // los escalones de tierra donde la vereda se empina
              cara(vereda, [E(u + nu * w, v + nv * w, 0.075), E(u - nu * w, v - nv * w, 0.075), E(u - nu * w + du * 0.12, v - nv * w + dv * 0.12, 0.075), E(u + nu * w + du * 0.12, v + nv * w + dv * 0.12, 0.075)], cc.clone().multiplyScalar(0.6), null);
            }
          }
        }

        // ================= el bosque: pinos y latifoliadas en la ladera (fuera de casas, vereda, brecha y milpa) y monte en los cerros
        const pino = (u, v, Ht, k) => {
          const B = E(u, v, -0.3), col = cPino.clone().multiplyScalar(0.78 + 0.4 * hz(k, 41));
          tubo(monte, B, [B[0], B[1] + Ht * 0.45 * M, B[2]], 0.16 * Ht / 10 * M, 6, cTronco, 0.1 * Ht / 10 * M);
          for (let t = 0; t < 4; t++) {
            const hb = Ht * (0.2 + 0.19 * t), R = Ht * 0.23 * (1 - 0.2 * t) * (0.9 + 0.2 * hz(k * 5 + t, 42));
            tubo(monte, [B[0], B[1] + hb * M, B[2]], [B[0], B[1] + (hb + Ht * 0.36) * M, B[2]], R * M, 9, col.clone().multiplyScalar(0.92 + 0.06 * t), 0.02 * M);
          }
        };
        const fronda = (u, v, Ht, k) => {
          const B = E(u, v, -0.3), col = cHoja.clone().multiplyScalar(0.75 + 0.4 * hz(k, 43));
          tubo(monte, B, [B[0], B[1] + Ht * 0.6 * M, B[2]], 0.2 * Ht / 9 * M, 6, cTronco, 0.12 * Ht / 9 * M);
          for (let t = 0; t < 3; t++) {
            const a = hz(k * 3 + t, 44) * TAU, d = t ? 0.22 * Ht : 0, R = Ht * (0.3 - 0.05 * t);
            gema(monte, ico1, [B[0] + Math.cos(a) * d * M, B[1] + Ht * (0.68 + 0.1 * t) * M, B[2] + Math.sin(a) * d * M], R * M, R * 0.78 * M, R * M, hz(k, 45) * 3, col.clone().multiplyScalar(0.95 + 0.1 * t), 0.25);
          }
        };
        {
          let k = 0;
          for (let u = U0 + 2; u < U1 + 40; u += 4.2) for (let v = V0 - 40; v < V1 + 40; v += 4.2) {
            k++;
            const uu = u + (hz(k, 46) - 0.5) * 3.4, vv = v + (hz(k, 47) - 0.5) * 3.4;
            const dens = dentro(uu, vv) ? 0.08 + 0.42 * sm(25, 85, uu) + 0.45 * sm(30, 72, Math.abs(vv)) : 0.7;
            if (hz(k, 48) > dens) continue;
            if (distPol(VER.pts, uu, vv) < 3.4 || distPol([[-110, -7.5]].concat(PU), uu, vv) < 7.5 || cercaCasa(uu, vv, 4) || enParcela(uu, vv)) continue;
            if (Math.hypot(uu - PU[NPo - 1][0], vv - PU[NPo - 1][1]) < 13) continue;
            const Ht = 6 + 6.5 * hz(k, 49);
            if (hz(k, 50) < 0.62) pino(uu, vv, Ht, k); else fronda(uu, vv, Ht * 0.8, k);
          }
          for (let i = 0; i < 520; i++) {      // monte en los cerros de alrededor
            const a = hz(i, 93) * TAU, rr = 130 + 180 * Math.sqrt(hz(i, 94)), u = 7 + Math.cos(a) * rr, v = Math.sin(a) * rr;
            if (dentro(u, v)) continue;
            const s = 3 + 4 * hz(i, 95), B = E(u, v, 0);
            gema(monte, ico, [B[0], B[1] + 0.7 * s * M, B[2]], 1.3 * s * M, 1.1 * s * M, 1.2 * s * M, hz(i, 96) * 3, cPino.clone().lerp(cHoja, hz(i, 97) * 0.6).multiplyScalar(0.7 + 0.35 * hz(i, 98)), 0.2);
          }
        }

        // ================= la milpa: matas de maíz en surcos junto a algunas casas
        PARC.forEach((z, kz) => {
          for (let a = -4.4; a <= 4.4; a += 1.1) for (let b = -3.4; b <= 3.4; b += 1.0) {
            const k = 9000 + kz * 200 + Math.round((a + 5) * 13 + b * 3);
            const u = z.pu + a * z.q.A[0] + b * z.q.B[0] + (hz(k, 1) - 0.5) * 0.25, v = z.pv + a * z.q.A[1] + b * z.q.B[1] + (hz(k, 2) - 0.5) * 0.25;
            if (hz(k, 3) < 0.06) continue;
            const B0 = E(u, v, 0.02), Hm = 1.7 + 0.6 * hz(k, 6), cc = cMaiz.clone().multiplyScalar(0.82 + 0.28 * hz(k, 10));
            tubo(milpa, B0, [B0[0], B0[1] + Hm * M, B0[2]], 0.035 * M, 3, cc.clone().lerp(tonos.campo2, 0.3), 0.018 * M);
            for (let h = 0; h < 3; h++) {
              const f = (h + 0.5) / 3, hb = 0.4 + f * (Hm - 0.6), an = hz(k, 7) * TAU + h * 2.2, L = 0.85;
              const [dx, dy] = D2(Math.cos(an), Math.sin(an)), w = 0.06 * M;
              const P0 = [B0[0], B0[1] + hb * M, B0[2]], P1 = [B0[0] + dx * L * 0.45 * M, B0[1] + (hb + 0.22) * M, B0[2] - dy * L * 0.45 * M], P2 = [B0[0] + dx * L * M, B0[1] + (hb - 0.05) * M, B0[2] - dy * L * M];
              cara(milpa, [[P0[0] - dy * w * 0.4, P0[1], P0[2] - dx * w * 0.4], [P0[0] + dy * w * 0.4, P0[1], P0[2] + dx * w * 0.4], [P1[0] + dy * w, P1[1], P1[2] + dx * w], [P1[0] - dy * w, P1[1], P1[2] - dx * w]], cc, null);
              cara(milpa, [[P1[0] - dy * w, P1[1], P1[2] - dx * w], [P1[0] + dy * w, P1[1], P1[2] + dx * w], P2, P2], cc.clone().multiplyScalar(0.85), null);
            }
          }
        });

        // ================= las casas: tablas de madera, horcones, lámina acanalada a dos aguas, puerta y ventana; leña al lado
        const brillos = [], velas = [], humos = [], VENT = [];
        CASAS.forEach((q) => {
          const { la, lb, wall: Hw, P, D } = q, ha = la / 2, hb = lb / 2, Hr = Hw + 0.95, k0 = q.i + (q.lejos ? 100 : 0);
          // el piso de tierra y el zócalo de piedra
          cara(solido, [P(-ha, -hb, 0.04), P(ha, -hb, 0.04), P(ha, hb, 0.04), P(-ha, hb, 0.04)], cApis.clone().multiplyScalar(0.7), UP);
          for (let s = 0; s < 4; s++) {
            const [a0, b0, a1, b1] = [[-ha, -hb, ha, -hb], [ha, -hb, ha, hb], [ha, hb, -ha, hb], [-ha, hb, -ha, -hb]][s];
            const n = Math.max(2, Math.round(Math.hypot(a1 - a0, b1 - b0) / 0.5));
            for (let m = 0; m < n; m++) { const f = (m + 0.5) / n, sp = 0.16 + 0.06 * hz(k0 * 40 + s * 10 + m, 8);
              gema(solido, ico, P(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f, 0.05), sp * M, 0.12 * M, sp * M, hz(k0 + m, 9) * 3, cPiedra.clone().multiplyScalar(0.8 + 0.3 * hz(k0 * 40 + m, 10)), 0.2); }
          }
          // las paredes de tablas (cada tabla con su tono) y las tapajuntas; los hastiales suben hasta la cumbrera
          const puertaA = -la * 0.18, ventA = la * 0.24;
          const pared = (a0, b0, a1, b1, out, frente, hastial) => {
            const L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(3, Math.round(L / 0.24));
            for (let m = 0; m < n; m++) {
              const f0 = m / n, f1 = (m + 1) / n, aa0 = a0 + (a1 - a0) * f0, bb0 = b0 + (b1 - b0) * f0, aa1 = a0 + (a1 - a0) * f1, bb1 = b0 + (b1 - b0) * f1;
              const am = (aa0 + aa1) / 2, bm = (bb0 + bb1) / 2;
              const top = (aa, bb) => (hastial ? Hw + (Hr - Hw) * (1 - Math.abs(bb) / hb) : Hw);
              const cc = cTabla.clone().multiplyScalar(0.8 + 0.32 * hz(k0 * 97 + m + (frente ? 500 : 0) + Math.round(a0 * 7), 11));
              const o = 0.012 * hz(k0 + m, 12);
              const Q = (aa, bb, h) => P(aa + out[0] * o, bb + out[1] * o, h);
              const enPuerta = frente && Math.abs(am - puertaA) < 0.48, enVent = frente && Math.abs(am - ventA) < 0.38;
              if (enPuerta) { cara(solido, [Q(aa0, bb0, 2.0), Q(aa1, bb1, 2.0), Q(aa1, bb1, top(aa1, bb1)), Q(aa0, bb0, top(aa0, bb0))], cc, D(...out)); continue; }
              if (enVent) {
                cara(solido, [Q(aa0, bb0, 0.1), Q(aa1, bb1, 0.1), Q(aa1, bb1, 1.05), Q(aa0, bb0, 1.05)], cc, D(...out));
                cara(solido, [Q(aa0, bb0, 1.65), Q(aa1, bb1, 1.65), Q(aa1, bb1, top(aa1, bb1)), Q(aa0, bb0, top(aa0, bb0))], cc, D(...out));
                continue;
              }
              cara(solido, [Q(aa0, bb0, 0.1), Q(aa1, bb1, 0.1), Q(aa1, bb1, top(aa1, bb1)), Q(aa0, bb0, top(aa0, bb0))], cc, D(...out));
              if (m % 2 === 1) {      // la tapajunta: una tira angosta delante de la junta
                const w = 0.03 / L, fa = f0 - w, fb = f0 + w, ja = [a0 + (a1 - a0) * fa, b0 + (b1 - b0) * fa], jb = [a0 + (a1 - a0) * fb, b0 + (b1 - b0) * fb];
                const J = (pp, h) => P(pp[0] + out[0] * 0.035, pp[1] + out[1] * 0.035, h);
                cara(solido, [J(ja, 0.1), J(jb, 0.1), J(jb, top(...jb) - 0.03), J(ja, top(...ja) - 0.03)], cJunta, D(...out));
              }
            }
          };
          pared(-ha, -hb, ha, -hb, [0, -1], true, false);
          pared(ha, -hb, ha, hb, [1, 0], false, true);
          pared(ha, hb, -ha, hb, [0, 1], false, false);
          pared(-ha, hb, -ha, -hb, [-1, 0], false, true);
          // la puerta (hueco y hoja entreabierta) y la ventana (hueco, marco y postigo)
          const VQ = (pts, out) => { VENT.push({ q, desde: vent.pos.length / 3 }); cara(vent, pts, cHueco, D(...out)); VENT[VENT.length - 1].hasta = vent.pos.length / 3; };
          VQ([P(puertaA - 0.45, -hb - 0.005, 0.1), P(puertaA + 0.45, -hb - 0.005, 0.1), P(puertaA + 0.45, -hb - 0.005, 2.0), P(puertaA - 0.45, -hb - 0.005, 2.0)], [0, -1]);
          VQ([P(ventA - 0.36, -hb - 0.005, 1.05), P(ventA + 0.36, -hb - 0.005, 1.05), P(ventA + 0.36, -hb - 0.005, 1.65), P(ventA - 0.36, -hb - 0.005, 1.65)], [0, -1]);
          { const ab = 0.55 + 0.6 * hz(k0, 13), ex = [puertaA - 0.45, -hb];      // la hoja de la puerta, abierta hacia afuera
            const fin = [ex[0] + 0.88 * Math.cos(ab), ex[1] - 0.88 * Math.sin(ab)];
            cara(solido, [P(ex[0], ex[1], 0.12), P(fin[0], fin[1], 0.12), P(fin[0], fin[1], 1.98), P(ex[0], ex[1], 1.98)], cTabla.clone().multiplyScalar(0.75), D(-Math.sin(ab), -Math.cos(ab))); }
          for (const [a0, a1, b0, b1, h0, h1] of [[ventA - 0.42, ventA + 0.42, -hb - 0.06, -hb, 1.0, 1.05], [ventA - 0.42, ventA + 0.42, -hb - 0.06, -hb, 1.65, 1.7], [ventA - 0.42, ventA - 0.37, -hb - 0.06, -hb, 1.0, 1.7], [ventA + 0.37, ventA + 0.42, -hb - 0.06, -hb, 1.0, 1.7]])
            cara(solido, [P(a0, b0, h0), P(a1, b0, h0), P(a1, b0, h1), P(a0, b0, h1)], cJunta, D(0, -1));
          cara(solido, [P(ventA + 0.38, -hb - 0.02, 1.05), P(ventA + 0.38 + 0.36 * 0.5, -hb - 0.33, 1.05), P(ventA + 0.38 + 0.36 * 0.5, -hb - 0.33, 1.65), P(ventA + 0.38, -hb - 0.02, 1.65)], cTabla.clone().multiplyScalar(0.7), D(0.7, -0.7));
          // los horcones de las esquinas
          for (const [a, b] of [[-ha, -hb], [ha, -hb], [ha, hb], [-ha, hb]]) tubo(solido, P(a, b, 0), P(a, b, Hw + 0.05), 0.08 * M, 6, cTronco);
          // el techo: lámina acanalada en tiras (claras y oscuras), hojas con óxido, alero y caballete
          const ov = 0.42, oa = 0.32, Hr2 = Hr + 0.04;
          for (const s of [-1, 1]) {
            const nt = Math.round((la + 2 * oa) / 0.11), hoja = Math.max(1, Math.round(0.86 / 0.11));
            for (let m = 0; m < nt; m++) {
              const a0 = -ha - oa + (la + 2 * oa) * m / nt, a1 = -ha - oa + (la + 2 * oa) * (m + 1) / nt, sh = Math.floor(m / hoja);
              const ox = hz(k0 * 31 + sh * 2 + (s > 0 ? 1 : 0), 14) < (q.lejos ? 0.4 : 0.22);
              const cc = (ox ? cOxido : cLamina).clone().multiplyScalar((m % 2 ? 0.86 : 1.04) * (0.94 + 0.1 * hz(k0 * 31 + sh, 15)));
              const lev = m % 2 ? 0 : 0.025, bE = s * (hb + ov), hE = Hw - ov * (Hr - Hw) / hb;
              cara(lamina, [P(a0, bE, hE + lev), P(a1, bE, hE + lev), P(a1, 0, Hr2 + lev), P(a0, 0, Hr2 + lev)], cc, null);
            }
            for (let m = 1; m < Math.round((la + 2 * oa) / 0.86); m++) {       // los traslapes entre hojas
              const a = -ha - oa + 0.86 * m, bE = s * (hb + ov), hE = Hw - ov * (Hr - Hw) / hb;
              cara(lamina, [P(a - 0.03, bE, hE + 0.04), P(a + 0.03, bE, hE + 0.04), P(a + 0.03, 0, Hr2 + 0.04), P(a - 0.03, 0, Hr2 + 0.04)], cLamina.clone().multiplyScalar(0.7), null);
            }
          }
          tubo(lamina, P(-ha - oa, 0, Hr2 + 0.05), P(ha + oa, 0, Hr2 + 0.05), 0.09 * M, 6, cLamina.clone().multiplyScalar(0.9));
          if (q.lejos) for (let m = 0; m < 4; m++) {   // piedras sobre la lámina
            const a = -ha + la * (m + 0.5) / 4, s = m % 2 ? 1 : -1, f = 0.5 + 0.3 * hz(k0 + m, 16), b = s * hb * f, h = Hr2 - (Hr2 - Hw) * f + 0.1;
            gema(lamina, ico, P(a, b, h), 0.16 * M, 0.1 * M, 0.14 * M, hz(m, 17) * 3, cPiedra, 0.2);
          }
          // la leña apilada contra la pared de un lado
          { const s = hz(k0, 18) < 0.5 ? 1 : -1, a = s * (ha + 0.35);
            for (let f = 0; f < 4; f++) for (let m = 0; m < 5 - f; m++) {
              const b = -hb * 0.6 + (m + f * 0.5) * 0.22, h = 0.12 + f * 0.19;
              tubo(solido, P(a - 0.4, b, h), P(a + 0.4, b + 0.04 * (hz(m + f * 7, 19) - 0.5), h), 0.09 * M, 6, cTronco.clone().multiplyScalar(0.85 + 0.3 * hz(k0 + m * 3 + f, 20)));
            } }
          // las luces: el foco bajo el alero (conectadas) o la vela adentro (sin red); el humo de la leña
          if (!q.lejos) {
            tubo(solido, P(ha - 0.25, -hb + 0.15, Hw - 0.2), P(ha - 0.25, -hb + 0.15, Hw + 1.4), 0.035 * M, 6, cMetal);      // el mástil de la acometida
            q.mastil = P(ha - 0.25, -hb + 0.15, Hw + 1.35);
            const F = P(puertaA + 0.75, -hb - 0.3, Hw - 0.12);
            gema(solido, ico1, F, 0.07 * M, 0.08 * M, 0.07 * M, 0, cCera, 0.6);
            brillos.push({ P: F, casa: q, f: hz(k0, 21) });
            brillos.push({ P: P(puertaA, -hb + 0.6, 1.4), casa: q, f: hz(k0, 22), adentro: true });
            if (q.i % 3 === 0) humos.push({ x: q.UV(-ha * 0.5, hb * 0.3), lev: Hr + 0.2, f: hz(k0, 23), k: 0.6 });
          } else {
            velas.push({ P: P(ventA - 0.1, -hb + 0.45, 1.2), f: hz(k0, 24), casa: q });
            humos.push({ x: q.UV(-ha * 0.45, hb * 0.35), lev: Hr + 0.2, f: hz(k0, 25), k: 1 });
          }
        });

        // ================= la galera de la casa lejana: el fogón, la banca con la vela
        let VELA = null, BRASA = null;
        {
          const q = PROT, { P, D, la, lb, wall: Hw } = q, ha = la / 2, hb = lb / 2;
          const g0 = -ha - 3.4, g1 = -ha, b0 = -hb - 0.4, b1 = hb + 0.2;     // la galera, pegada al costado (−a)
          for (const [a, b] of [[g0 + 0.15, b0 + 0.15], [g0 + 0.15, b1 - 0.15], [(g0 + g1) / 2, b0 + 0.15]]) tubo(solido, P(a, b, 0), P(a, b, 2.25), 0.07 * M, 6, cTronco);
          const nt = Math.round((b1 - b0 + 0.6) / 0.11);
          for (let m = 0; m < nt; m++) {            // su agua de lámina: alta contra la casa, baja hacia afuera
            const bb0 = b0 - 0.3 + (b1 - b0 + 0.6) * m / nt, bb1 = b0 - 0.3 + (b1 - b0 + 0.6) * (m + 1) / nt;
            const cc = (hz(m >> 3, 26) < 0.35 ? cOxido : cLamina).clone().multiplyScalar(m % 2 ? 0.86 : 1.04), lev = m % 2 ? 0 : 0.025;
            cara(lamina, [P(g0 - 0.35, bb0, 2.2 + lev), P(g0 - 0.35, bb1, 2.2 + lev), P(g1, bb1, Hw - 0.05 + lev), P(g1, bb0, Hw - 0.05 + lev)], cc, null);
          }
          tubo(solido, P(g0 + 0.15, b0 + 0.15, 2.22), P(g0 + 0.15, b1 - 0.15, 2.22), 0.06 * M, 6, cTronco);
          // el fogón: tres piedras, la leña que entra, las brasas, el comal y la olla
          const fa = g0 + 1.2, fb = 0.2, FP = (a, b, h) => P(fa + a, fb + b, h);
          for (let m = 0; m < 3; m++) { const an = m * TAU / 3 + 0.4; gema(solido, ico, FP(0.32 * Math.cos(an), 0.32 * Math.sin(an), 0.13), 0.17 * M, 0.15 * M, 0.15 * M, an, cPiedra.clone().multiplyScalar(0.6 + 0.2 * m), 0.15); }
          for (let m = 0; m < 4; m++) { const an = 0.3 + m * 0.5; tubo(solido, FP(0.75 * Math.cos(an), 0.75 * Math.sin(an), 0.06), FP(0.1 * Math.cos(an), 0.1 * Math.sin(an), 0.1), 0.045 * M, 6, cTronco); }
          for (let m = 0; m < 7; m++) gema(fuego, ico, FP((hz(m, 27) - 0.5) * 0.3, (hz(m, 28) - 0.5) * 0.3, 0.06), 0.07 * M, 0.05 * M, 0.07 * M, m, cBrasa.clone().multiplyScalar(0.8 + 0.4 * hz(m, 29)), 0.9);
          tubo(solido, FP(0, 0, 0.3), FP(0, 0, 0.33), 0.36 * M, 16, cMetal.clone().multiplyScalar(0.55));
          gema(solido, ico1, FP(0.25, 0.42, 0.28), 0.22 * M, 0.2 * M, 0.22 * M, 0, cBarro, 0.3);
          BRASA = FP(0, 0, 0.18);
          humos.push({ x: q.UV(fa, fb), lev: 2.1, f: 0.31, k: 1.1, galera: true });
          // la banca de tabla con la vela: al frente de la galera, fuera de su alero (la cámara del fogón la ve sin techo encima)
          const ba = g1 - 0.85, bb = -hb - 1.25;
          cara(solido, [P(ba - 0.5, bb - 0.15, 0.45), P(ba + 0.5, bb - 0.15, 0.45), P(ba + 0.5, bb + 0.15, 0.45), P(ba - 0.5, bb + 0.15, 0.45)], cTabla, UP);
          for (const s of [-1, 1]) cara(solido, [P(ba + s * 0.4, bb - 0.14, 0), P(ba + s * 0.4, bb + 0.14, 0), P(ba + s * 0.4, bb + 0.14, 0.45), P(ba + s * 0.4, bb - 0.14, 0.45)], cTronco, D(s, 0));
          tubo(solido, P(ba + 0.1, bb, 0.45), P(ba + 0.1, bb, 0.62), 0.032 * M, 14, cCera);
          tubo(solido, P(ba + 0.1, bb, 0.45), P(ba + 0.1, bb, 0.47), 0.07 * M, 14, cBarro);      // el platito de barro
          // la llama: una gota alargada (núcleo claro, borde de brasa), que se ve a tamaño de teléfono
          gema(llama, ico1, P(ba + 0.1, bb, 0.71), 0.045 * M, 0.1 * M, 0.045 * M, 0, cLuz.clone().lerp(cBrasa, 0.25), 0.95);
          gema(llama, ico1, P(ba + 0.1, bb, 0.69), 0.026 * M, 0.06 * M, 0.026 * M, 0, cLuz.clone().multiplyScalar(1.3), 1);
          VELA = P(ba + 0.1, bb, 0.72);
          q.galera = { ba, bb, fa, fb };
        }

        // ================= LA LÍNEA: postes, crucetas, aisladores, el transformador, el último poste con su retenida
        const PT = [[-112, -7.6]].concat(PU);               // el primero viene de fuera de la ladera (de donde llega la red)
        const tang = (j) => { const a = PT[Math.max(0, j - 1)], b = PT[Math.min(PT.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
        const H_POSTE = 9.6, H_MEDIA = 9.25, H_BAJA = [7.4, 6.95];
        const svDe = (j) => (j === 0 ? -0.02 : svP[j - 1]);
        const pos = [], hitos = [];
        const cable = (A, B, sag, rr, svA, svB, fijo) => {
          const L = Math.hypot(B[0] - A[0], B[2] - A[2]) / M, n = Math.max(3, Math.min(14, Math.round(L / 2.2))), pts = [];
          for (let i = 0; i <= n; i++) { const f = i / n; pts.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f - sag * M * 4 * f * (1 - f), A[2] + (B[2] - A[2]) * f]); }
          for (let i = 0; i < n; i++) {
            if (fijo) { tubo(cables, pts[i], pts[i + 1], rr * M, 4, cCable); continue; }
            const i0 = flB.pos.length / 3;
            tubo(flB, pts[i], pts[i + 1], rr * M, 5, cCable); tubo(flA, pts[i], pts[i + 1], rr * M, 5, cAcento);
            SEG.push([i0, flB.pos.length / 3, svA + (svB - svA) * (i + 0.5) / n]);
          }
        };
        PT.forEach(([u, v], j) => {
          const [tu, tv] = tang(j), [cu, cv] = [-tv, tu];        // c: la cruceta, de través
          const Yb = gy(u, v), Q = (du, dv, h) => { const [x, y] = W2(u + du, v + dv); return [x, Yb + h * M, -y]; };
          const ult = j === PT.length - 1;
          tubo(solido, Q(0, 0, -0.4), Q(0, 0, H_POSTE), 0.17 * M, 14, cPoste, 0.11 * M);
          tubo(solido, Q(0, 0, -0.2), Q(0, 0, 0.5), 0.22 * M, 14, cPosteO, 0.19 * M);
          // la cruceta con sus dos aisladores de media (y sus pie de amigo)
          const cr = (s, h) => Q(cu * s, cv * s, h);
          tubo(solido, cr(-0.85, H_MEDIA - 0.45), cr(0.85, H_MEDIA - 0.45), 0.065 * M, 4, cPosteO);
          for (const s of [-1, 1]) tubo(solido, Q(0, 0, H_MEDIA - 1.2), cr(s * 0.6, H_MEDIA - 0.47), 0.02 * M, 4, cMetal);
          const ais = [];
          for (const s of [-0.65, 0.65]) {
            if (ult) {         // el remate: la cadena de aisladores tendida hacia la línea que llega
              const A0 = Q(cu * s, cv * s, H_MEDIA - 0.4), A1 = Q(cu * s - tu * 0.55, cv * s - tv * 0.55, H_MEDIA - 0.4);
              for (let m = 0; m < 4; m++) { const f0 = m / 4, f1 = (m + 0.6) / 4;
                tubo(solido, [A0[0] + (A1[0] - A0[0]) * f0, A0[1], A0[2] + (A1[2] - A0[2]) * f0], [A0[0] + (A1[0] - A0[0]) * f1, A0[1], A0[2] + (A1[2] - A0[2]) * f1], 0.08 * M, 10, cPorcel); }
              ais.push(A1);
            } else {
              tubo(solido, cr(s, H_MEDIA - 0.42), cr(s, H_MEDIA - 0.05), 0.035 * M, 6, cMetal);
              for (let h = H_MEDIA - 0.36; h < H_MEDIA - 0.02; h += 0.09) tubo(solido, cr(s, h), cr(s, h + 0.06), 0.1 * M, 10, cPorcel, 0.07 * M);
              ais.push(cr(s, H_MEDIA));
            }
          }
          // el bastidor de baja (dos carretes) del lado de las casas
          const bs = 0.24;
          tubo(solido, Q(cu * bs, cv * bs, H_BAJA[1] - 0.25), Q(cu * bs, cv * bs, H_BAJA[0] + 0.25), 0.03 * M, 4, cMetal);
          const baj = H_BAJA.map((h) => { tubo(solido, Q(cu * bs - tu * 0.06, cv * bs - tv * 0.06, h), Q(cu * bs + tu * 0.06, cv * bs + tv * 0.06, h), 0.07 * M, 8, cPorcel); return Q(cu * bs, cv * bs, h); });
          if (ult) {           // la retenida: el cable de acero tenso del tope al ancla, ladera arriba, con su bloque
            const an = [u + tu * 6.5, v + tv * 6.5];
            const T = Q(0, 0, H_POSTE - 0.4), G = E(an[0], an[1], 0.15);
            tubo(solido, T, G, 0.018 * M, 4, cMetal);
            gema(solido, ico, E(an[0], an[1], 0.1), 0.35 * M, 0.22 * M, 0.35 * M, 0.5, cPiedra.clone().multiplyScalar(1.1), 0.3);
            tubo(solido, Q(0, 0, H_POSTE - 0.15), Q(0, 0, H_POSTE + 0.05), 0.12 * M, 12, cPosteO);         // el capuchón
          }
          pos.push({ u, v, Yb, ais, baj, Q, tu, tv, cu, cv });
          if (j > 0) hitos.push({ P: Q(0, 0, H_POSTE + 0.25), sv: svP[j - 1], fin: ult, f: 0 });
        });
        // los conductores: media (dos) y baja (dos), poste a poste; el tramo que llega de fuera ya trae la energía
        for (let j = 0; j + 1 < pos.length; j++) {
          const a = pos[j], b = pos[j + 1], sa = svDe(j), sb = svDe(j + 1);
          for (let m = 0; m < 2; m++) cable(a.ais[m], b.ais[m], 0.55, 0.09, sa, sb);
          for (let m = 0; m < 2; m++) cable(a.baj[m], b.baj[m], 0.7, 0.075, sa, sb);
        }
        // el transformador del poste jT (+1 por el poste de fuera): tanque con costillas, bujes, cortacircuitos y bajantes
        {
          const o = pos[jT + 1], s = -0.5, Q = (du, dv, h) => o.Q(o.cu * du + o.tu * dv, o.cv * du + o.tv * dv, h);
          const h0 = 7.65, h1 = 8.55;
          for (const hh of [h0 + 0.2, h1 - 0.2]) tubo(solido, Q(0, 0, hh), Q(s * 0.75, 0, hh), 0.04 * M, 4, cMetal);
          tubo(solido, Q(s * 0.75, 0, h0), Q(s * 0.75, 0, h1), 0.3 * M, 18, cMetal);
          for (let hh = h0 + 0.12; hh < h1 - 0.08; hh += 0.16) tubo(solido, Q(s * 0.75, 0, hh), Q(s * 0.75, 0, hh + 0.04), 0.325 * M, 18, cMetal.clone().multiplyScalar(0.8));
          tubo(solido, Q(s * 0.75, 0, h1), Q(s * 0.75, 0, h1 + 0.06), 0.32 * M, 18, cMetal.clone().multiplyScalar(0.9), 0.24 * M);
          for (const dv of [-0.12, 0.12]) tubo(solido, Q(s * 0.75, dv, h1 + 0.05), Q(s * 0.75, dv, h1 + 0.32), 0.045 * M, 8, cPorcel, 0.03 * M);
          tubo(solido, Q(s * 0.62, 0.3, H_MEDIA - 1.0), Q(s * 0.62, 0.3, H_MEDIA - 0.6), 0.04 * M, 8, cPorcel);       // el cortacircuitos
          const sv = svP[jT];
          cable(o.ais[0], Q(s * 0.62, 0.3, H_MEDIA - 0.6), 0.03, 0.018, sv, sv + 0.004);
          cable(Q(s * 0.62, 0.3, H_MEDIA - 1.0), Q(s * 0.75, 0.12, h1 + 0.32), 0.03, 0.018, sv + 0.004, sv + 0.008);
          cable(Q(s * 0.75 - 0.3, 0, h0 + 0.4), o.baj[0], 0.05, 0.022, sv + 0.008, sv + 0.012);
          hitos.push({ P: Q(s * 0.75, 0, (h0 + h1) / 2), sv: sv + 0.006, f: 0, trafo: true });
        }
        // las acometidas: del bastidor de baja del poste más cercano al mástil de cada casa conectada
        CASAS.forEach((q) => { if (q.lejos) return; const o = pos[q.jP + 1]; cable(o.baj[1], q.mastil, 0.6, 0.05, q.sv, q.sv + 0.03); });

        // ================= las mallas fijas
        poner(suelo, { desfase: 1, textura: 0.6 }, 2);
        poner(vereda, { desfase: 3 }, 3);
        poner(monte, {}, 3); poner(solido, {}, 3); poner(lamina, {}, 3); poner(milpa, {}, 3); poner(cables, {}, 4);
        const matFuego = malla.material({ luz: true }); malla.marcarLuz(fuego, 0, 1); malla.poner(fuego, matFuego, 4);
        const matLlama = malla.material({ luz: true }); malla.marcarLuz(llama, 0, 1); const mLlama = malla.poner(llama, matLlama, 5);
        malla.marcarLuz(vent, 0, 1);
        const matVent = malla.material({ luz: true, desfase: 2 }); const mVent = malla.poner(vent, matVent, 4);
        const colV = mVent.geometry.attributes.color;
        const matCab = malla.material({}); mats.push(matCab);
        const mCab = flB.idx.length ? malla.poner(flB, matCab, 4) : null;
        const colB = new Float32Array(flB.col), colA = new Float32Array(flA.col);

        // ================= lo que brilla
        const uPx = { value: 1 };
        const mFoc = puntos(cLuz, 2.0 * M, 0.0, 60), mVel = puntos(cLuz.clone().lerp(cBrasa, 0.35), 1.1 * M, 1.0, 40), mHit = puntos(cAcento, 2.6 * M, 0.0, 70);
        const mMano = puntos(cLuz, 1.1 * M, 0.3, 40), mCharco = puntos(cLuz, 4.5 * M, 0.0, 240);
        // el halo de la vela de la banca: cálido, alumbra la cara de la mujer y las tablas de la pared
        const VB = clamp(p.vela_brillo === undefined || p.vela_brillo === null ? 0.8 : +p.vela_brillo, 0, 1);
        const mHalo = puntos(cLuz.clone().lerp(cBrasa, 0.4), (4.0 + 4.5 * VB) * M, 0.7, 900);
        const ptF = nubePts(brillos, mFoc, 9);
        const ptV = nubePts(velas.concat([{ P: VELA, f: 0.37 }, { P: BRASA, f: 0.71 }]), mVel, 9);
        const ptH = nubePts(hitos, mHit, 9);
        const ptHa = nubePts([{ P: VELA, f: 0.37 }], mHalo, 8);
        const ptM = nubePts([{ P: [0, 0, 0] }], mMano, 9), ptC = nubePts([{ P: [0, 0, 0] }], mCharco, 8);
        const nubeH = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, humos.length * 3 * 9, "humo") : null;

        // ================= la gente: la mujer de la vela, el hombre que sube con la luz de mano, los vecinos en sus puertas
        const NPe = clamp(p.personas | 0, 0, 8), usaP = p.personajes !== false && !!MAQ.GENTE;
        const ROL = [];
        if (NPe >= 1) { const g = PROT.galera; ROL.push({ tipo: usaP ? "campesina" : "mujer", fijo: PROT.UV(g.ba - 0.62, g.bb + 0.05), mira: [PROT.A[0] - PROT.B[0] * 0.45, PROT.A[1] - PROT.B[1] * 0.45], pose: () => "cuclillas" }); }
        const S0 = Math.max(0, VER.L - 46), VELH = 0.95;
        if (NPe >= 2) ROL.push({ tipo: usaP ? "campesino" : "persona", sube: true, pose: (t) => (S0 + VELH * t < VER.L - 0.05 ? "caminar" : "de_pie") });
        const REPV = ["campesina", "campesino", "anciana", "nino", "anciano", "nina"], conec = CASAS.filter((q) => !q.lejos);
        for (let j = 2; j < NPe && conec.length; j++) {
          const q = conec[(j - 2) % conec.length], seg = Math.floor((j - 2) / conec.length), pa = -q.la * 0.18 + (seg ? 1.0 : 0);
          const fu = -q.B[0], fv = -q.B[1], [u, v] = q.UV(pa, -q.lb / 2 - 1.1 - 0.3 * seg);
          ROL.push({ tipo: usaP ? REPV[(j - 2 + p.semilla) % REPV.length] : (j % 2 ? "mujer" : "persona"), fijo: [u, v], mira: seg ? [q.A[0] * -1, q.A[1] * -1] : [fu + 0.3 * q.A[0], fv + 0.3 * q.A[1]],
            pose: () => ((j % 2 === 0) ? "hablar" : "de_pie") });
        }
        const TG = clamp(+p.tamano_gente || 1, 1, 2);
        const opP = { tamano: K * PG * TG, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id, pose: (i, t) => ROL[i].pose(t) };
        const flP = !ROL.length ? null : usaP ? MAQ.GENTE.flota(ctx, (j) => ROL[j].tipo, ROL.length, opP)
          : MAQ.GENTE ? MAQ.GENTE.flota(ctx, (j) => ROL[j].tipo, ROL.length, opP) : ctx.flota("persona", ROL.length, opP);

        // ================= lo que publica: sus casas, y su estado para un evento del mismo tema
        if (ctx.publicarCasas) ctx.publicarCasas(p.id, CASAS.map((q) => { const [x, y] = W2(q.cu, q.cv); return { x, y, la: q.la * M, lb: q.lb * M, rumbo: r + q.a + Math.PI, alto: (q.wall + 0.95) * M, grupo: q.lejos ? "sin_red" : "con_red", conectada: !q.lejos }; }));
        const S = { id: p.id, p, M, mats, matCab, mCab, colB, colA, SEG, colV, CASAS, VENT, ptF, ptV, ptH, ptM, ptC, mFoc, mVel, mHit, mMano, mCharco, matFuego, ptHa, mHalo, matLlama, mLlama, VB,
          brillos, velas, hitos, humos, nubeH, flP, ROL, VER, S0, VELH, W2, D2, hz, noche, vela_s: p.vela_s, red: clamp(+p.red, 0, 1), ux, uy, gy };
        S.estado = () => ({ red: S.k, frente: S.f, casas: CASAS.map((q) => ({ u: q.cu, v: q.cv, conectada: !q.lejos, poste: q.lejos ? null : q.jP })) });
        PIEZAS[p.id] = S;
        return S;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const px = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.1 * kb;
        // ---- la fase «red» manda (el evento `fase`); si nadie la escribe, el parámetro
        const k = ctx.faseEscrita && ctx.faseEscrita(s.id, "red") ? clamp(ctx.fase(s.id, "red"), 0, 1) : s.red;
        const f = clamp(k / 0.9, 0, 1), alto = ctx.suave(0.9, 1.0, k);
        s.k = k; s.f = f;
        // los conductores: el frente sube por la línea y deja pulsos detrás que corren ladera arriba hasta el último poste
        if (s.mCab) {
          const col = s.mCab.geometry.attributes.color;
          for (const [i0, i1, sv] of s.SEG) {
            let a = 0;
            if (k > 0 && f >= sv) { const ph = sv * 7 - t * 0.9, pul = Math.pow(0.5 + 0.5 * Math.cos(TAU * ph), 4), d = (f - sv) / 0.025;
              a = Math.max(0.35 + 0.55 * pul, Math.exp(-d * d)); }
            a *= 1 + 0.3 * kb;
            for (let v = i0 * 3, e = i1 * 3; v < e; v++) col.array[v] = s.colB[v] + (s.colA[v] - s.colB[v]) * Math.min(1, a);
          }
          col.needsUpdate = true;
        }
        // los postes y el transformador destellan al pasar el frente; el último queda marcado: ahí se detiene
        s.hitos.forEach((h, j) => {
          let a = 0;
          if (k > 0 && f >= h.sv - 0.005) { const d = (f - h.sv) / 0.05; a = 0.25 + 0.85 * Math.exp(-d * d); if (h.trafo) a += 0.2; }
          if (h.fin) a = Math.max(a, alto * (0.75 + 0.25 * Math.sin(t * 3.1)));
          s.ptH.aK[j * 2] = a * (s.noche ? 1 : 0.75);
        });
        s.ptH.g.attributes.aK.needsUpdate = true;
        // las casas conectadas encienden cuando les llega; las lejanas, la vela que tiembla
        const lit = new Map();
        s.CASAS.forEach((q) => { if (!q.lejos) lit.set(q, k > 0 ? ctx.suave(q.sv + 0.015, q.sv + 0.045, f) : 0); });
        const kVela = s.vela_s === null || s.vela_s === undefined ? 1 : ctx.suave(s.vela_s, s.vela_s + 0.7, t);
        const tVela = (q, sd) => 0.8 + 0.12 * Math.sin(t * 7.3 + sd * 40) + 0.08 * Math.sin(t * 13.1 + sd * 17);
        const cL = s.mFoc.uniforms.cA.value, arr = s.colV.array;
        s.VENT.forEach((w, i) => {
          let rr, gg, bb;
          if (!w.q.lejos) { const L = lit.get(w.q) * (s.noche ? 0.95 : 0.55); rr = cL.r * L; gg = cL.g * L; bb = cL.b * L; }
          else { const L = (s.noche ? 0.5 : 0.1) * tVela(w.q, w.q.i * 0.13) * (w.q.i === 0 ? Math.max(0.35, kVela) : 1); rr = cL.r * L; gg = cL.g * L * 0.8; bb = cL.b * L * 0.55; }
          const base = 0.04;
          for (let v = w.desde; v < w.hasta; v++) { arr[v * 3] = Math.max(base * 0.6, rr); arr[v * 3 + 1] = Math.max(base * 0.6, gg); arr[v * 3 + 2] = Math.max(base * 0.7, bb); }
        });
        s.colV.needsUpdate = true;
        s.brillos.forEach((bq, j) => { s.ptF.aK[j * 2] = lit.get(bq.casa) * (bq.adentro ? (s.noche ? 0.5 : 0.15) : (s.noche ? 1.25 : 0.4)); });
        s.ptF.g.attributes.aK.needsUpdate = true;
        s.velas.forEach((v, j) => { s.ptV.aK[j * 2] = (s.noche ? 1.0 : 0.25) * (v.casa.i === 0 ? 0.6 : 0.85); });
        const nv = s.velas.length;
        s.ptV.aK[nv * 2] = kVela * (s.noche ? 1.3 : 0.55) * (0.6 + 0.5 * s.VB);    // la vela de la banca
        s.ptHa.aK[0] = kVela * s.VB * (s.noche ? 0.95 : 0.35);                     // su halo
        s.ptHa.g.attributes.aK.needsUpdate = true;
        if (s.mLlama) {
          s.mLlama.visible = kVela > 0.02;
          ctx.malla.encender(s.matLlama, kVela);
          s.matLlama.uniforms.uBrillo.value = (1.3 + 0.6 * s.VB) * (0.85 + 0.15 * kVela) * tVela(null, 0.37);
        }
        s.ptV.aK[(nv + 1) * 2] = s.noche ? 1.1 : 0.6;                            // las brasas del fogón
        s.ptV.g.attributes.aK.needsUpdate = true;
        ctx.malla.encender(s.matFuego, 1);
        s.matFuego.uniforms.uBrillo.value = 1.4 + 0.3 * Math.sin(t * 9.1) + 0.2 * Math.sin(t * 23.7 + 1.3);
        // ---- la gente
        let mano = null;
        if (s.flP) {
          s.ROL.forEach((g, i) => {
            if (g.sube) {
              const d = Math.min(s.VER.L, s.S0 + s.VELH * t), mov = d < s.VER.L - 0.05;
              const [u, v, du, dv] = enPol(s.VER, d), [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
              s.flP.poner(i, x, y, dx, dy, 1, 0, mov ? s.VELH : 0);
              mano = { u, v, du, dv, mov };
              return;
            }
            const [x, y] = s.W2(g.fijo[0], g.fijo[1]), [dx, dy] = s.D2(g.mira[0], g.mira[1]);
            s.flP.poner(i, x, y, dx, dy, 1, 0, 0);
          });
          s.flP.listo();
        }
        // la luz de mano: un punto en la mano y su charco en la vereda, delante
        if (mano) {
          const cu = mano.u + mano.du * 0.35 + mano.dv * 0.22, cv = mano.v + mano.dv * 0.35 - mano.du * 0.22;
          const [x, y] = s.W2(cu, cv); s.ptM.pos.set([x, s.gy(cu, cv) + 1.0 * s.M, -y]); s.ptM.g.attributes.position.needsUpdate = true;
          s.ptM.aK[0] = s.noche ? 1.2 : 0.5;
          const pu = mano.u + mano.du * 2.6, pv = mano.v + mano.dv * 2.6, [x2, y2] = s.W2(pu, pv);
          s.ptC.pos.set([x2, s.gy(pu, pv) + 0.25 * s.M, -y2]); s.ptC.g.attributes.position.needsUpdate = true;
          s.ptC.aK[0] = s.noche ? 0.45 : 0.0;
        } else { s.ptM.aK[0] = 0; s.ptC.aK[0] = 0; }
        s.ptM.g.attributes.aK.needsUpdate = true; s.ptC.g.attributes.aK.needsUpdate = true;
        // ---- el humo de la leña (tres ráfagas que se relevan por chimenea)
        if (s.nubeH) {
          s.nubeH.limpiar();
          s.humos.forEach((h, i) => {
            const [x, y] = s.W2(h.x[0], h.x[1]);
            for (let q = 0; q < 3; q++) { const dur = 6.5, tr = ((t + h.f * dur + q * dur / 3) % dur + dur) % dur;
              s.nubeH.rafaga(tr, { x, y, lev: h.lev * s.p.tamano, radio_m: 1.1 * s.p.tamano, alto_m: 7 * s.p.tamano, dur, cuantas: 9, semilla: i * 7 + q + 1, k: (s.noche ? 0.45 : 0.8) * h.k }); }
          });
          s.nubeH.listo();
        }
        for (const m of [s.mFoc, s.mVel, s.mHit, s.mMano, s.mCharco, s.mHalo]) { m.uniforms.uPx.value = px; m.uniforms.uT.value = t; }
      }
    },
  };
  // lo que publica para un evento del mismo tema: dónde va la energía y qué casa está encendida
  MAQ.ALDEASINRED = {
    H, VEREDA, LINEA, postesUV, casasRed, casasLejos,
    piezas: PIEZAS,
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
