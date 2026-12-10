// Pieza «bosquenuboso» (ficha: bosquenuboso.json; reglas: scripts/maqueta_tipos/bosquenuboso.py): un cuadro de bosque
// nuboso de cerca sobre una ladera que sube hacia `rumbo` (`tamano` × `tamano` m, `desnivel_m` de subida, ilustrativo).
// Lo que se ve: el suelo de humus, musgo y hojarasca, con su talud de tierra en los bordes; árboles altos de tronco con
// contrafuertes y musgo (más abajo, más verde), ramas con matas de musgo, rosetas de epífitas (tipo bromelia, sin color de
// flor) y musgo colgante que se mece; copas en capas (grumos planos en la punta de cada rama); helechos arborescentes
// (tronco delgado y corona de frondas arqueadas) y helechos del sotobosque; árboles caídos con musgo y tocones; un claro
// con helechos bajos; tres aguacatillos (lauráceas genéricas) de copa redonda y oscura con frutos pequeños y oscuros
// SUELTOS entre las hojas (nunca en racimo ni de color: la fuente no lo da), y el árbol grande de arriba con su rama alta
// despejada (la percha). Bancos de niebla cruzan la ladera entre las copas (puntos blandos; posición = función de t).
// Lugares publicados (bosquenuboso.py): percha, comedero (cerca de la punta de la rama con musgo que sale de la copa del
// primer aguacatillo hacia el claro, con frutos colgando) y claro; el `lev` de percha y comedero es el lomo de su rama
// sobre el suelo bajo el lugar (un actor con ese `lev_m` queda con las patas sobre la madera).
// Fases (evento `fase`): «apagar» (0–1) quita los frutos de uno en uno (frutos × (1 − apagar)); «niebla» (0–1), si
// llega, manda sobre el parámetro. «resaltar» la pieza aviva los frutos. De noche no hay luces (no hay nada que las
// tenga): la niebla queda clara sobre el bosque oscuro. Todo se arma una vez; cada cuadro solo mueve la niebla y fija
// los uniformes. Seek puro.
(function (MAQ) {
  const LEV_M = 0.3, H_PERCHA = 27, K_RAMA = 0.70, H_AGUA = 17, K_COPA = 0.72;    // los mismos de bosquenuboso.py
  const P_SUBE = 0.5, P_R0 = 0.26, P_R1 = 0.11;                                   // la rama de la percha
  const C_H0 = 9.0, C_LARGO = 8.5, C_SUBE = 0.6, C_R0 = 0.24, C_R1 = 0.10, F_COMEDERO = 0.82;   // la rama del comedero
  MAQ.BOSQUENUBOSO = MAQ.BOSQUENUBOSO || { piezas: {} };
  MAQ.PIEZAS.bosquenuboso = {
    orden: 6,
    armar(ctx, piezas) {
      const { THREE, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, uComun, GLSL_COMUN } = ctx;
      const noche = !!ES.noche, oscura = ES.modo === 1, dia = !!ES.dia, TAU = 2 * Math.PI, M = metros(1);
      const liso = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
      const sRGB = "c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));";
      // ---- materiales: color por vértice (luz horneada) que se mece con el viento según aMece (0 en la base)
      const VMECE = " vec4 w = modelMatrix * vec4(P, 1.0); float f = aMece * uMece;" +
        " w.x += f * (sin(uT * 0.7 + w.x * 0.08 + w.z * 0.05) + 0.4 * sin(uT * 1.9 + w.z * 0.21));" +
        " w.z += f * 0.6 * sin(uT * 0.95 + w.x * 0.06 + 1.3); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
      const FRAG = "uniform float uBrillo; varying vec3 vCol, vPos;" +
        "void main(){ vec3 c = vCol * uBrillo; gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }";
      const matVeg = (mece) => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), uBrillo: { value: 1 }, uMece: { value: mece } }, side: THREE.DoubleSide,
        vertexShader: "attribute vec3 color; attribute float aMece; uniform float uT, uMece; varying vec3 vCol, vPos;" +
          "void main(){ vCol = color; vec3 P = position;" + VMECE,
        fragmentShader: GLSL_COMUN + FRAG });
      // los frutos: cada uno con su centro (aC) y su turno (aK): se encoge hacia su centro cuando uVis baja de aK
      const matFruto = (mece) => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), uBrillo: { value: 1 }, uMece: { value: mece }, uVis: { value: 1 }, uEsc: { value: 1 } },
        vertexShader: "attribute vec3 color, aC; attribute float aMece, aK; uniform float uT, uMece, uVis, uEsc; varying vec3 vCol, vPos;" +
          "void main(){ vCol = color; float k = clamp((uVis - aK) * 25.0, 0.0, 1.0); vec3 P = aC + (position - aC) * k * uEsc;" + VMECE,
        fragmentShader: GLSL_COMUN + FRAG });
      const nuevo = (fruto) => ({ pos: [], col: [], mec: [], idx: [], C: fruto ? [] : null, K: fruto ? [] : null });
      const poner = (a, mat, orden) => {
        const g = new THREE.BufferGeometry(), n = a.pos.length / 3;
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(a.pos), 3));
        g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(a.col), 3));
        g.setAttribute("aMece", new THREE.BufferAttribute(new Float32Array(a.mec), 1));
        if (a.C) { g.setAttribute("aC", new THREE.BufferAttribute(new Float32Array(a.C), 3)); g.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(a.K), 1)); }
        g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(a.idx), 1) : new THREE.BufferAttribute(new Uint16Array(a.idx), 1));
        const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m;
      };
      const c = new THREE.Color();
      const vert = (a, x, y, z, col, m) => { a.pos.push(x, y, z); a.col.push(col.r, col.g, col.b); a.mec.push(m); return a.pos.length / 3 - 1; };
      // ---- sólidos de caras planas (icosaedro con los vértices movidos por semilla; cada cara con su luz y su tono)
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const vIco = [], uni = [];
      for (let i = 0; i < ico.length; i += 3) {
        let u = uni.findIndex((q) => Math.abs(q[0] - ico[i]) + Math.abs(q[1] - ico[i + 1]) + Math.abs(q[2] - ico[i + 2]) < 1e-4);
        if (u < 0) { u = uni.length; uni.push([ico[i], ico[i + 1], ico[i + 2]]); } vIco.push(u);
      }
      const grumo = (a, cx, cy, cz, sx, sy, sz, rot, col, sem, m0, m1, aclara) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
        for (let i = 0, k = 0; i < ico.length; i += 3, k++) {
          const f = 0.82 + 0.36 * hash(sem, 200 + vIco[k]), x = ico[i] * sx * f, y = ico[i + 1] * sy * f, z = ico[i + 2] * sz * f;
          v.push(cx + x * cr - z * sr, cy + y, cz + x * sr + z * cr, ico[i + 1]);
        }
        for (let i = 0, k = 0; i < v.length; i += 12, k++) {
          const e1 = [v[i + 4] - v[i], v[i + 5] - v[i + 1], v[i + 6] - v[i + 2]], e2 = [v[i + 8] - v[i], v[i + 9] - v[i + 1], v[i + 10] - v[i + 2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          c.copy(col).multiplyScalar(sombra(nx, ny, nz) * (0.82 + 0.36 * hash(sem, 300 + k)) * (1 + (aclara || 0) * Math.max(0, ny)));
          const q = a.pos.length / 3;
          for (let j = 0; j < 12; j += 4) vert(a, v[i + j], v[i + j + 1], v[i + j + 2], c, m0 + (m1 - m0) * (v[i + j + 3] * 0.5 + 0.5));
          a.idx.push(q, q + 1, q + 2);
        }
      };
      // un cilindro (tronco, rama, tocón) de P0 a P1 con radios r0 → r1; col0 → col1 a lo largo; m0 → m1 de mecerse
      const tronco = (a, x0, y0, z0, x1, y1, z1, r0, r1, col0, col1, lados, m0, m1) => {
        const d = [x1 - x0, y1 - y0, z1 - z0], l = Math.hypot(...d) || 1, ax = [d[0] / l, d[1] / l, d[2] / l];
        let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
        const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]];
        const o = (t, r) => [(Math.cos(t) * p1[0] + Math.sin(t) * p2[0]) * r, (Math.cos(t) * p1[1] + Math.sin(t) * p2[1]) * r, (Math.cos(t) * p1[2] + Math.sin(t) * p2[2]) * r];
        for (let i = 0; i < lados; i++) {
          const t0 = TAU * i / lados, t1 = TAU * (i + 1) / lados, nm = o((t0 + t1) / 2, 1), sb = sombra(nm[0], nm[1], nm[2]), q = a.pos.length / 3;
          const va = o(t0, r0), vb = o(t1, r0), vc = o(t1, r1), vd = o(t0, r1);
          c.copy(col0).multiplyScalar(sb); vert(a, x0 + va[0], y0 + va[1], z0 + va[2], c, m0); vert(a, x0 + vb[0], y0 + vb[1], z0 + vb[2], c, m0);
          c.copy(col1).multiplyScalar(sb); vert(a, x1 + vc[0], y1 + vc[1], z1 + vc[2], c, m1); vert(a, x1 + vd[0], y1 + vd[1], z1 + vd[2], c, m1);
          a.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }
      };
      // una fronda arqueada (helecho) o una hoja de roseta: de (x, y, z) hacia az, sube con a0 y cae con `cae`; ancho w,
      // con el nervio un poco alto (pliegue en V) y la punta que se mece
      const fronda = (a, x, y, z, az, L, w, a0, cae, col, m0, m1, nseg, plana) => {
        const ca = Math.cos(az), sa = Math.sin(az), px = -sa, pz = ca;            // three: dirección (ca, ·, sa)
        let prev = null;
        for (let s = 0; s <= nseg; s++) {
          const t = s / nseg, d = L * t * (1 - 0.25 * t * cae), h = L * (Math.sin(a0) * t - cae * 0.5 * t * t);
          const ww = w * Math.pow(Math.max(0, 1 - t), plana ? 1 : 0.55) * Math.min(1, 0.25 + t * 3.5);
          const cx = x + ca * d, cy = y + h, cz = z + sa * d, mm = m0 + (m1 - m0) * t;
          c.copy(col).multiplyScalar((0.78 + 0.3 * t) * (dia ? 1.04 : 1));
          const iL = vert(a, cx + px * ww, cy - ww * 0.18, cz + pz * ww, c, mm), iM = vert(a, cx, cy + ww * 0.12, cz, c.multiplyScalar(1.08), mm);
          c.copy(col).multiplyScalar(0.7 + 0.25 * t);
          const iR = vert(a, cx - px * ww, cy - ww * 0.18, cz - pz * ww, c, mm);
          if (prev) a.idx.push(prev[0], iL, iM, prev[0], iM, prev[1], prev[1], iM, iR, prev[1], iR, prev[2]);
          prev = [iL, iM, iR];
        }
      };
      // una cinta que cuelga (musgo, liana) de (x, y, z) hacia abajo, ancha w, larga L
      const colgante = (a, x, y, z, L, w, rot, col, m0, m1) => {
        const dx = Math.cos(rot) * w / 2, dz = Math.sin(rot) * w / 2, N = 4;
        let prev = null;
        for (let s = 0; s <= N; s++) {
          const t = s / N, ww = 1 - 0.7 * t, yy = y - L * t, mm = m0 + (m1 - m0) * t;
          c.copy(col).multiplyScalar(0.95 - 0.25 * t);
          const i0 = vert(a, x - dx * ww, yy, z - dz * ww, c, mm), i1 = vert(a, x + dx * ww, yy, z + dz * ww, c, mm);
          if (prev) a.idx.push(prev[0], prev[1], i1, prev[0], i1, i0);
          prev = [i0, i1];
        }
      };
      // un fruto: octaedro chico con su centro y su turno (se encoge hacia el centro cuando le toca irse)
      const fruto = (a, x, y, z, r, col, m, k) => {
        const P = [[r, 0, 0], [-r, 0, 0], [0, r * 1.15, 0], [0, -r * 1.15, 0], [0, 0, r], [0, 0, -r]];
        const F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
        for (const f of F) {
          const A = P[f[0]], B = P[f[1]], C2 = P[f[2]], nx = (A[0] + B[0] + C2[0]), ny = (A[1] + B[1] + C2[1]), nz = (A[2] + B[2] + C2[2]), nn = Math.hypot(nx, ny, nz) || 1;
          c.copy(col).multiplyScalar(sombra(nx / nn, ny / nn, nz / nn) * (1 + (dia ? 0.35 : 0.2) * Math.max(0, ny / nn)));
          const q = a.pos.length / 3;
          for (const V of [A, B, C2]) { vert(a, x + V[0], y + V[1], z + V[2], c, m); a.C.push(x, y, z); a.K.push(k); }
          a.idx.push(q, q + 1, q + 2);
        }
      };
      // ---- colores (de ctx.tonos y ctx.COL)
      const verdes = [
        tonos.verde.clone().multiplyScalar(oscura ? 1.25 : 0.78),
        tonos.verde.clone().lerp(tonos.bien, 0.3).multiplyScalar(oscura ? 1.05 : 0.66),
        tonos.campo2.clone().lerp(tonos.verde, 0.6).multiplyScalar(oscura ? 1.3 : 0.8),
        tonos.verde.clone().lerp(tonos.linea, 0.2).multiplyScalar(oscura ? 1.4 : 0.86),
      ];
      const cAgua = tonos.verde.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscura ? 1.15 : 0.62);              // lauráceas: copa más oscura
      const cCorteza = tonos.linea.clone().lerp(lin(COL.tierra_media), oscura ? 0.55 : 0.5);
      const cMusgo = tonos.verde.clone().lerp(tonos.bien, 0.25).lerp(lin(COL.luces), 0.1).multiplyScalar(oscura ? 1.3 : 0.95);
      const cMusgoCol = tonos.verde.clone().lerp(lin(COL.costa), 0.35).multiplyScalar(oscura ? 1.1 : 0.85);       // musgo colgante, más gris
      const cHelecho = tonos.verde.clone().lerp(tonos.bien, 0.4).multiplyScalar(oscura ? 1.35 : 0.92);
      const cHelecho2 = tonos.verde.clone().lerp(tonos.campo2, 0.4).multiplyScalar(oscura ? 1.2 : 0.8);
      const cEpifita = tonos.verde.clone().lerp(tonos.medio, 0.22).lerp(lin(COL.luces), 0.08).multiplyScalar(oscura ? 1.3 : 0.98);
      const cTroncoHel = tonos.linea.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(oscura ? 1.1 : 0.9);
      const cHumus = tonos.verde.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscura ? 1.0 : 0.6);
      const cHojarasca = lin(COL.tierra_media).lerp(tonos.linea, 0.4).multiplyScalar(oscura ? 0.6 : 0.78);
      const cMusgoSuelo = tonos.verde.clone().lerp(tonos.bien, 0.2).multiplyScalar(oscura ? 1.05 : 0.72);
      const cClaro = tonos.campo2.clone().lerp(tonos.bien, 0.25).multiplyScalar(oscura ? 1.1 : 0.95);
      const cTierra = lin(COL.tierra_media).lerp(tonos.linea, 0.25).multiplyScalar(oscura ? 0.7 : 0.85);
      const cTierra2 = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.5).multiplyScalar(oscura ? 0.6 : 0.82);
      const cFruto = (oscura ? lin(COL.exterior).lerp(tonos.verde, 0.5) : tonos.linea.clone().lerp(tonos.verde, 0.3)).multiplyScalar(oscura ? 1.0 : 0.9);
      const cMadera = cCorteza.clone().lerp(lin(COL.tierra_alta), 0.3);
      const cNiebla = oscura ? lin(COL.costa).lerp(lin(COL.exterior), 0.45) : (noche ? lin(COL.costa).multiplyScalar(0.75) : lin(COL.costa).lerp(lin(COL.luz), 0.45));

      return piezas.map((p, np) => {
        const T = p.tamano_m, D = p.desnivel_m, half = T / 2, sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const base0 = ctx.suelo(p.x, p.y), ph = p.semilla * 2.399963;
        const alto = (u, v) => { const s = clamp((u + half) / (2 * half), 0, 1); return D * s + 0.05 * D * Math.sin(Math.PI * s) * Math.sin(Math.PI * v / half * 0.9 + ph); };
        const Y = (u, v) => base0 + (alto(u, v) + LEV_M) * M;               // la ladera (three y) en (u, v) metros locales
        const P3 = (u, v, h) => { const [x, y] = W(u, v); return [x, Y(u, v) + h * M, -y]; };
        const azT = (a) => { const dx = Math.cos(a) * ux - Math.sin(a) * uy, dy = Math.cos(a) * uy + Math.sin(a) * ux; return Math.atan2(-dy, dx); };   // ángulo local → three
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // ---- la disposición (la misma de bosquenuboso.py)
        const CL = [0.02 * T, 0, 0.11 * T], AP = [0.28 * T, -0.20 * T];
        const rdn = Math.hypot(CL[0] - AP[0], CL[1] - AP[1]) || 1, RD = [(CL[0] - AP[0]) / rdn, (CL[1] - AP[1]) / rdn], RL = Math.max(4, 0.08 * T);
        const AG = [[-0.24 * T, 0.22 * T, H_AGUA], [-0.34 * T, 0.05 * T, H_AGUA * 0.86], [-0.12 * T, 0.34 * T, H_AGUA * 0.8]];
        const cdn = Math.hypot(CL[0] - AG[0][0], CL[1] - AG[0][1]) || 1, CD = [(CL[0] - AG[0][0]) / cdn, (CL[1] - AG[0][1]) / cdn];
        const aRama = (u, v) => {                                          // distancia (m) a la rama del comedero (y un poco más allá)
          const L = C_LARGO + 3, du = u - AG[0][0], dv = v - AG[0][1], s = clamp(du * CD[0] + dv * CD[1], 0, L);
          return Math.hypot(du - CD[0] * s, dv - CD[1] * s);
        };
        const enClaro = (u, v, extra) => Math.hypot(u - CL[0], v - CL[1]) < CL[2] + (extra || 0);
        const libre = (u, v, sep) => !enClaro(u, v, sep * 0.5) && Math.hypot(u - AP[0], v - AP[1]) > sep + 3 && AG.every((g) => Math.hypot(u - g[0], v - g[1]) > sep + 2.5);
        const dentro = (u, v, m) => Math.abs(u) < half - m && Math.abs(v) < half - m;

        const SUELO = nuevo(), FIJO = nuevo(), VEG = nuevo(), FRU = nuevo(true);
        // ---- el suelo de la ladera: caras con humus, musgo y hojarasca; el claro más claro
        const NG = Math.min(72, Math.max(32, Math.round(T / 1.4))), g = T / NG;
        const gs = D / T, nl = Math.hypot(gs, 1), nT = [-gs * ux / nl, 1 / nl, gs * uy / nl], sbS = sombra(nT[0], nT[1], nT[2]);
        for (let a = 0; a < NG; a++) for (let b = 0; b < NG; b++) {
          const u0 = -half + a * g, v0 = -half + b * g, um = u0 + g / 2, vm = v0 + g / 2;
          const n1 = ruido(um, vm, 9, 11), n2 = ruido(um, vm, 2.5, 12), dc = Math.hypot(um - CL[0], vm - CL[1]) / CL[2];
          c.copy(cHumus).lerp(cMusgoSuelo, 0.6 * liso(0.45, 0.8, n1)).lerp(cHojarasca, 0.5 * liso(0.6, 0.9, 1 - n1 * 0.7 + n2 * 0.3));
          c.lerp(cClaro, 0.85 * (1 - liso(0.7, 1.15, dc)));
          c.multiplyScalar(sbS * (0.86 + 0.22 * n2 + 0.08 * hz(a * 977 + b, 13)));
          const q = SUELO.pos.length / 3;
          for (const [du, dv] of [[0, 0], [g, 0], [g, g], [0, g]]) { const P = P3(u0 + du, v0 + dv, 0); vert(SUELO, P[0], P[1], P[2], c, 0); }
          SUELO.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }
        // el talud de tierra en los cuatro bordes: del borde de la ladera al suelo del mundo, con vetas
        const NB = Math.max(24, Math.round(T / 2));
        for (const [eu, ev, du, dv] of [[-half, -half, 1, 0], [half, -half, 0, 1], [half, half, -1, 0], [-half, half, 0, -1]]) {
          const nx = dv, ny = -du, nTh = [nx * ux - ny * uy, 0, -(nx * uy + ny * ux)], sb = sombra(nTh[0], 0, nTh[2]);
          for (let i = 0; i < NB; i++) {
            const ua = eu + du * T * i / NB, va = ev + dv * T * i / NB, ub = eu + du * T * (i + 1) / NB, vb = ev + dv * T * (i + 1) / NB;
            const [xa, ya] = W(ua, va), [xb, yb] = W(ub, vb), ta = Y(ua, va), tb = Y(ub, vb), ba = ctx.suelo(xa, ya) - M * 0.6, bb = ctx.suelo(xb, yb) - M * 0.6;
            const capas = 3;
            for (let k = 0; k < capas; k++) {
              const fa0 = k / capas, fa1 = (k + 1) / capas, q = FIJO.pos.length / 3;
              c.copy(k === 0 ? cHumus : (k % 2 ? cTierra : cTierra2)).multiplyScalar(sb * (0.85 + 0.25 * hz(i * 31 + k, 140)));
              vert(FIJO, xa, ta + (ba - ta) * fa0, -ya, c, 0); vert(FIJO, xb, tb + (bb - tb) * fa0, -yb, c, 0);
              vert(FIJO, xb, tb + (bb - tb) * fa1, -yb, c, 0); vert(FIJO, xa, ta + (ba - ta) * fa1, -ya, c, 0);
              FIJO.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
          }
        }

        // ---- un árbol del bosque nuboso: tronco con contrafuertes y musgo, ramas con musgo y epífitas, copa en capas
        const arbol = (u, v, H, R, q, op) => {
          const [bx, by, bz] = P3(u, v, -0.2), rt = R, hT = H * 0.62, col = op.copa;
          const mus = (h) => cCorteza.clone().lerp(cMusgo, clamp(0.75 - 0.5 * h / H + 0.2 * (hz(q, 1) - 0.5), 0.1, 0.85));
          // contrafuertes: tres aletas bajas
          for (let k = 0; k < 3; k++) {
            const az = hz(q, 2) * TAU + k * TAU / 3, ex = Math.cos(az) * rt * 2.4, ez = Math.sin(az) * rt * 2.4;
            tronco(FIJO, bx + ex, by, bz + ez, bx + ex * 0.2, by + 2.2, bz + ez * 0.2, rt * 0.35, rt * 0.2, mus(0), mus(1.5), 6, 0, 0);
          }
          tronco(FIJO, bx, by, bz, bx, by + 1.8, bz, rt * 1.5, rt, mus(0), mus(1.8), 12, 0, 0);
          tronco(FIJO, bx, by + 1.8, bz, bx, by + hT * 0.55, bz, rt, rt * 0.8, mus(1.8), mus(hT * 0.55), 12, 0, 0.05);
          tronco(VEG, bx, by + hT * 0.55, bz, bx, by + hT, bz, rt * 0.8, rt * 0.6, mus(hT * 0.55), mus(hT), 10, 0.05, 0.12);
          // matas de musgo pegadas al tronco
          for (let k = 0; k < 3; k++) {
            const hh = 2 + (hT - 3) * hz(q, 10 + k), az = hz(q, 14 + k) * TAU, rr = rt * (0.95 - 0.3 * hh / hT);
            grumo(FIJO, bx + Math.cos(az) * rr, by + hh, bz + Math.sin(az) * rr, 0.45 + 0.3 * hz(q, 18 + k), 0.6, 0.45, az, cMusgo, sem + q * 5 + k, 0, 0, 0.1);
          }
          // las ramas y la copa en capas
          const nb = op.ramas || (3 + Math.floor(2 * hz(q, 20)));
          for (let k = 0; k < nb; k++) {
            const hb = hT * (0.72 + 0.28 * k / Math.max(1, nb - 1)), az = hz(q, 21 + k) * TAU + k * 1.7, Lb = (op.largo || 4) + 3.5 * hz(q, 26 + k);
            const tip = [bx + Math.cos(az) * Lb, by + hb + 2 + 2 * hz(q, 31 + k), bz + Math.sin(az) * Lb];
            tronco(VEG, bx, by + hb, bz, tip[0], tip[1], tip[2], rt * 0.42, rt * 0.16, mus(hb), mus(hb + 3), 6, 0.1, 0.5);
            const mx = (bx + tip[0]) / 2, my = (by + hb + tip[1]) / 2, mz = (bz + tip[2]) / 2;
            grumo(VEG, mx, my + rt * 0.25, mz, 0.5, 0.28, 0.5, az, cMusgo, sem + q * 7 + k, 0.3, 0.35, 0.15);
            if (hz(q, 36 + k) < 0.6) {                                  // una roseta de epífita en la rama
              const f = 0.35 + 0.3 * hz(q, 40 + k), ex = bx + (tip[0] - bx) * f, ey = by + hb + (tip[1] - by - hb) * f + rt * 0.2, ez = bz + (tip[2] - bz) * f;
              const nh = 6, rr = 0.55 + 0.35 * hz(q, 44 + k);
              for (let j = 0; j < nh; j++) fronda(VEG, ex, ey, ez, j * TAU / nh + hz(q, 48 + k), rr, 0.09, 0.95, 0.7, cEpifita, 0.3, 0.45, 2, true);
            }
            if (hz(q, 52 + k) < 0.55) {                                 // musgo colgante
              const f = 0.5 + 0.35 * hz(q, 56 + k), hx = bx + (tip[0] - bx) * f, hy = by + hb + (tip[1] - by - hb) * f, hzz = bz + (tip[2] - bz) * f;
              for (let j = 0; j < 2; j++) colgante(VEG, hx + 0.3 * j, hy, hzz + 0.2 * j, 1.4 + 2.2 * hz(q, 60 + k + j), 0.3, az + 1.2 * j, cMusgoCol, 0.4, 1.3);
            }
            const Rc = (op.copaR || 2.7) + 1.5 * hz(q, 64 + k);
            grumo(VEG, tip[0], tip[1] + Rc * 0.15, tip[2], Rc, Rc * 0.42, Rc * (0.85 + 0.3 * hz(q, 68 + k)), hz(q, 72 + k) * TAU,
              col.clone().multiplyScalar(0.9 + 0.2 * hz(q, 76 + k)), sem + q * 11 + k, 0.55, 1, dia ? 0.12 : 0.05);
          }
          const Rt = (op.copaR || 2.7) + 1.0;
          grumo(VEG, bx, by + hT + Rt * 0.35, bz, Rt, Rt * 0.5, Rt, hz(q, 80) * TAU, col, sem + q * 13, 0.55, 1, dia ? 0.12 : 0.05);
          return { bx, by, bz, hT };
        };

        // los árboles del bosque (cuadrícula con azar fijo, fuera del claro y de los árboles con nombre)
        const sp = 8.5, nt = Math.ceil(T / sp);
        for (let a = 0; a < nt; a++) for (let b = 0; b < nt; b++) {
          const q = a * 2003 + b + 17, u = -half + (a + 0.2 + 0.6 * hz(q, 90)) * sp, v = -half + (b + 0.2 + 0.6 * hz(q, 91)) * sp;
          if (!dentro(u, v, 2) || !libre(u, v, 3.5) || aRama(u, v) < 7.5 || hz(q, 92) > 0.8) continue;
          arbol(u, v, 18 + 9 * hz(q, 93), 0.32 + 0.22 * hz(q, 94), q, { copa: verdes[Math.floor(hz(q, 95) * verdes.length) % verdes.length].clone().multiplyScalar(0.9 + 0.2 * hz(q, 96)) });
        }
        // el árbol de la percha: grande, arriba, con su rama alta despejada que apunta al claro
        {
          const q = 900001, A = arbol(AP[0], AP[1], H_PERCHA, 0.85, q, { copa: verdes[0].clone().multiplyScalar(0.95), ramas: 4, largo: 5, copaR: 4 });
          const hR = H_PERCHA * K_RAMA, [ex, , ez] = P3(AP[0] + RD[0] * RL, AP[1] + RD[1] * RL, 0);
          const y0 = A.by + hR - 0.2;
          tronco(VEG, A.bx, y0, A.bz, ex, y0 + P_SUBE, ez, P_R0, P_R1, cCorteza.clone().lerp(cMusgo, 0.4), cCorteza.clone().lerp(cMusgo, 0.15), 8, 0.05, 0.12);
          grumo(VEG, A.bx + (ex - A.bx) * 0.25, y0 + 0.28, A.bz + (ez - A.bz) * 0.25, 0.45, 0.22, 0.45, 0, cMusgo, sem + 77, 0.06, 0.07, 0.15);
          // un ramito corto con hojas en la punta, para que la rama no termine en seco
          const fx = (ex - A.bx) / (Math.hypot(ex - A.bx, ez - A.bz) || 1), fz = (ez - A.bz) / (Math.hypot(ex - A.bx, ez - A.bz) || 1);
          grumo(VEG, ex + fx * 0.5, y0 + 0.9, ez + fz * 0.5, 1.2, 0.6, 1.1, 0.4, verdes[1], sem + 78, 0.12, 0.3, 0.1);
        }
        // los aguacatillos: copa redonda y oscura; los frutos sueltos en su superficie (el primero es el comedero)
        let nF = 0;
        AG.forEach(([u, v, H], ia) => {
          const q = 910000 + ia * 97, [bx, by, bz] = P3(u, v, -0.2), rt = 0.42 + 0.06 * (2 - ia);
          tronco(FIJO, bx, by, bz, bx, by + 1.6, bz, rt * 1.4, rt, cCorteza.clone().lerp(cMusgo, 0.5), cCorteza.clone().lerp(cMusgo, 0.4), 12, 0, 0);
          tronco(FIJO, bx, by + 1.6, bz, bx, by + H * 0.55, bz, rt, rt * 0.7, cCorteza.clone().lerp(cMusgo, 0.4), cCorteza.clone().lerp(cMusgo, 0.2), 12, 0, 0.05);
          const R = 0.3 * H, yc = by + 0.2 + H * K_COPA, Ry = R * 0.75;
          for (let k = 0; k < 3; k++) {
            const az = hz(q, k) * TAU + k * 2.1;
            tronco(VEG, bx, by + H * 0.5, bz, bx + Math.cos(az) * R * 0.6, yc - Ry * 0.2, bz + Math.sin(az) * R * 0.6, rt * 0.45, rt * 0.2, cCorteza, cCorteza, 6, 0.05, 0.5);
          }
          grumo(VEG, bx, yc, bz, R, Ry, R, hz(q, 5) * TAU, cAgua, sem + q, 0.6, 0.85, dia ? 0.1 : 0.04);
          for (let k = 0; k < 4; k++) {
            const az = hz(q, 6 + k) * TAU, d = R * 0.55;
            grumo(VEG, bx + Math.cos(az) * d, yc + Ry * (0.1 + 0.3 * hz(q, 10 + k)), bz + Math.sin(az) * d, R * 0.55, Ry * 0.55, R * 0.55, az,
              cAgua.clone().multiplyScalar(0.92 + 0.16 * hz(q, 14 + k)), sem + q + k + 1, 0.65, 0.95, dia ? 0.1 : 0.04);
          }
          if (ia === 0) {
            // la rama del comedero: sale del tronco bajo la copa hacia el claro, casi horizontal, con musgo y sin hojas
            // donde se posa el ave; un ramito de hojas en la punta y frutos que cuelgan cerca de ella
            const [tx, , tz] = P3(u + CD[0] * C_LARGO, v + CD[1] * C_LARGO, 0), y0 = by + C_H0, y1 = y0 + C_SUBE;
            const en = (f) => [bx + (tx - bx) * f, y0 + (y1 - y0) * f, bz + (tz - bz) * f], rr = (f) => C_R0 + (C_R1 - C_R0) * f, me = (f) => 0.02 + 0.04 * f;
            const hx = (tx - bx) / C_LARGO, hzz = (tz - bz) / C_LARGO, lx = -hzz, lz = hx;   // a lo largo y de lado (three)
            const cR0 = cCorteza.clone().lerp(cMusgo, 0.5), cR1 = cCorteza.clone().lerp(cMusgo, 0.2);
            tronco(VEG, bx, y0, bz, tx, y1, tz, C_R0, C_R1, cR0, cR1, 12, me(0), me(1));
            const az = Math.atan2(hzz, hx);
            for (const [f, s] of [[0.12, 1.0], [0.3, 0.85], [0.5, 0.7]]) {               // musgo en el lomo (lejos del lugar)
              const P = en(f);
              grumo(VEG, P[0], P[1] + rr(f) * 0.8, P[2], 0.55 * s, 0.22 * s, 0.32 * s, az, cMusgo, sem + q + 600 + f * 100, me(f), me(f), 0.15);
            }
            for (const f of [0.28, 0.45]) {                                             // musgo colgante bajo la rama
              const P = en(f);
              colgante(VEG, P[0], P[1] - rr(f) * 0.6, P[2], 0.9 + 0.8 * hz(q, 620 + f * 100), 0.24, az + 1.3, cMusgoCol, me(f), me(f) + 0.6);
            }
            {                                                                           // una roseta de epífita cerca del tronco
              const P = en(0.2);
              for (let j = 0; j < 6; j++) fronda(VEG, P[0], P[1] + rr(0.2) * 0.7, P[2], j * TAU / 6 + hz(q, 630), 0.6, 0.09, 0.95, 0.7, cEpifita, me(0.2), me(0.2) + 0.1, 2, true);
            }
            {                                                                           // un ramito de lado con hojas, a media rama
              const P = en(0.58), lado = hz(q, 640) < 0.5 ? 1 : -1, Q = [P[0] + lx * lado * 1.6 + hx * 0.6, P[1] + 1.1, P[2] + lz * lado * 1.6 + hzz * 0.6];
              tronco(VEG, P[0], P[1], P[2], Q[0], Q[1], Q[2], 0.07, 0.035, cR1, cR1, 6, me(0.58), me(0.58) + 0.06);
              grumo(VEG, Q[0], Q[1] + 0.25, Q[2], 0.9, 0.45, 0.8, az, cAgua.clone().multiplyScalar(1.05), sem + q + 641, me(0.58) + 0.06, me(0.58) + 0.12, dia ? 0.1 : 0.04);
            }
            {                                                                           // el ramito de hojas de la punta (más allá del lugar)
              const P = en(1), Q = [P[0] + hx * 0.9, P[1] + 0.35, P[2] + hzz * 0.9];
              tronco(VEG, P[0], P[1], P[2], Q[0], Q[1], Q[2], C_R1, 0.04, cR1, cR1, 8, me(1), me(1) + 0.04);
              grumo(VEG, Q[0] + hx * 0.5, Q[1] + 0.2, Q[2] + hzz * 0.5, 1.0, 0.5, 0.85, az, cAgua.clone().multiplyScalar(1.1), sem + q + 650, me(1), me(1) + 0.1, dia ? 0.1 : 0.04);
            }
            for (let k = 0; k < 18; k++) {                                              // los frutos que cuelgan cerca de la punta
              const f = 0.6 + 0.48 * hz(q, 700 + k), P = f <= 1 ? en(f) : [en(1)[0] + hx * (f - 1) * C_LARGO, y1 + 0.35 * (f - 1) / 0.1, en(1)[2] + hzz * (f - 1) * C_LARGO];
              const lado = (hz(q, 720 + k) - 0.5) * 0.55, cae = 0.22 + 0.35 * hz(q, 740 + k), mm = me(Math.min(1, f));
              const top = [P[0] + lx * lado, P[1] - rr(Math.min(1, f)) * 0.7, P[2] + lz * lado], bot = [top[0], top[1] - cae, top[2]];
              tronco(VEG, top[0], top[1], top[2], bot[0], bot[1], bot[2], 0.018, 0.014, cCorteza, cCorteza, 4, mm, mm);
              fruto(FRU, bot[0], bot[1] - 0.12, bot[2], 0.12, cFruto.clone().multiplyScalar(0.85 + 0.3 * hz(q, 760 + k)), mm, hz(q, 780 + k) * 0.999);
              nF++;
            }
            MAQ.BOSQUENUBOSO.comedero = MAQ.BOSQUENUBOSO.comedero || {};
            MAQ.BOSQUENUBOSO.comedero[p.id] = { base: [bx, y0, bz], punta: [tx, y1, tz], f: F_COMEDERO };
          }
          const nf = 70;
          for (let k = 0; k < nf; k++) {
            const az = hz(q, 100 + k) * TAU, el = -0.35 + 1.15 * hz(q, 200 + k), rr = 1.0 + 0.05 * hz(q, 300 + k);
            fruto(FRU, bx + Math.cos(el) * Math.cos(az) * R * rr, yc + Math.sin(el) * Ry * rr, bz + Math.cos(el) * Math.sin(az) * R * rr,
              0.13, cFruto.clone().multiplyScalar(0.85 + 0.3 * hz(q, 400 + k)), 0.8, hz(q, 500 + k) * 0.999);
            nF++;
          }
        });
        // helechos arborescentes (chipe): tronco delgado y una corona de frondas arqueadas
        const nHA = Math.round(T * T / 260);
        for (let k = 0; k < nHA; k++) {
          const q = 920000 + k * 13, u = (hz(q, 1) - 0.5) * (T - 4), v = (hz(q, 2) - 0.5) * (T - 4);
          if (enClaro(u, v, -2) || !libre(u, v, 1) || aRama(u, v) < 3) continue;
          const [x, y, z] = P3(u, v, -0.1), hh = 2.5 + 3 * hz(q, 3), rt = 0.12 + 0.06 * hz(q, 4);
          tronco(FIJO, x, y, z, x, y + hh * 0.6, z, rt * 1.4, rt * 1.1, cTroncoHel, cTroncoHel, 8, 0, 0.02);
          tronco(VEG, x, y + hh * 0.6, z, x, y + hh, z, rt * 1.1, rt, cTroncoHel, cTroncoHel, 8, 0.02, 0.06);
          const nf = 9 + Math.floor(3 * hz(q, 5)), L = 2.2 + 1.1 * hz(q, 6), col = (hz(q, 7) < 0.5 ? cHelecho : cHelecho2).clone().multiplyScalar(0.9 + 0.2 * hz(q, 8));
          for (let j = 0; j < nf; j++) fronda(VEG, x, y + hh, z, j * TAU / nf + hz(q, 9) * TAU, L, 0.42, 0.75 + 0.35 * hz(q, 10 + j), 1.3, col, 0.1, 0.7, 6);
          for (let j = 0; j < 3; j++) fronda(VEG, x, y + hh, z, hz(q, 30 + j) * TAU, L * 0.5, 0.2, 1.35, 0.2, col.clone().lerp(tonos.bien, 0.25), 0.1, 0.3, 3);   // las nuevas, enrolladas arriba
        }
        // helechos del sotobosque (más en el claro y su borde)
        const nHS = Math.round(T * T / 32);
        for (let k = 0; k < nHS; k++) {
          const q = 930000 + k * 7;
          let u = (hz(q, 1) - 0.5) * (T - 1.5), v = (hz(q, 2) - 0.5) * (T - 1.5);
          if (k % 5 === 0) { const a = hz(q, 3) * TAU, d = CL[2] * (0.3 + 0.9 * Math.sqrt(hz(q, 4))); u = CL[0] + Math.cos(a) * d; v = CL[1] + Math.sin(a) * d; }
          if (!dentro(u, v, 0.8)) continue;
          const [x, y, z] = P3(u, v, -0.05), nf = 5 + Math.floor(3 * hz(q, 5)), L = 0.6 + 0.7 * hz(q, 6);
          const col = (hz(q, 7) < 0.5 ? cHelecho : cHelecho2).clone().multiplyScalar(0.85 + 0.25 * hz(q, 8));
          for (let j = 0; j < nf; j++) fronda(VEG, x, y, z, j * TAU / nf + hz(q, 9) * TAU, L, 0.16, 0.95, 1.1, col, 0, 0.18, 3);
        }
        // árboles caídos con musgo y tocones
        for (let k = 0; k < 4; k++) {
          const q = 940000 + k * 31, u = (hz(q, 1) - 0.5) * (T - 16), v = (hz(q, 2) - 0.5) * (T - 16);
          if (enClaro(u, v, 4)) continue;
          const az = Math.PI / 2 + (hz(q, 3) - 0.5) * 1.2, L = 7 + 5 * hz(q, 4), rr = 0.35 + 0.2 * hz(q, 5);
          const u1 = u + Math.cos(az) * L, v1 = v + Math.sin(az) * L;
          if (!dentro(u1, v1, 1.5)) continue;
          const A = P3(u, v, rr * 0.8), B = P3(u1, v1, rr * 0.7);
          tronco(FIJO, A[0], A[1], A[2], B[0], B[1], B[2], rr, rr * 0.75, cMadera.clone().lerp(cMusgo, 0.45), cMadera.clone().lerp(cMusgo, 0.3), 12, 0, 0);
          for (let j = 0; j < 4; j++) {
            const f = 0.1 + 0.8 * j / 3;
            grumo(FIJO, A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f + rr * 0.75, A[2] + (B[2] - A[2]) * f, rr * 1.1, rr * 0.4, rr * 0.9, az, cMusgo, sem + q + j, 0, 0, 0.15);
          }
          const [rx, ry, rz] = P3(u, v, 0);                               // la raíz levantada en un extremo
          grumo(FIJO, rx, ry + rr, rz, rr * 2.2, rr * 2.0, rr * 0.6, azT(az), cTierra, sem + q + 9, 0, 0, 0);
        }
        for (let k = 0; k < 3; k++) {
          const q = 950000 + k * 29, u = (hz(q, 1) - 0.5) * (T - 8), v = (hz(q, 2) - 0.5) * (T - 8);
          if (enClaro(u, v, 1) || !libre(u, v, 1)) continue;
          const [x, y, z] = P3(u, v, -0.1), hh = 0.8 + 0.8 * hz(q, 3), rr = 0.45 + 0.25 * hz(q, 4);
          tronco(FIJO, x, y, z, x, y + hh, z, rr * 1.25, rr, cMadera.clone().lerp(cMusgo, 0.4), cMadera, 12, 0, 0);
          grumo(FIJO, x, y + hh + 0.05, z, rr * 0.95, rr * 0.25, rr * 0.95, 0, cMusgo, sem + q, 0, 0, 0.2);
          for (let j = 0; j < 3; j++) fronda(FIJO, x, y + hh, z, j * 2.1 + hz(q, 5), 0.6, 0.14, 0.9, 1, cHelecho, 0, 0, 3);
        }

        const mSuelo = matVeg(0), mFijo = matVeg(M * 0.05), mVeg = matVeg(M * 0.3), mFru = matFruto(M * 0.3);
        poner(SUELO, mSuelo, 2); poner(FIJO, mFijo, 3); poner(VEG, mVeg, 3);
        const fru = nF ? poner(FRU, mFru, 4) : null;

        // ---- los bancos de niebla: puntos blandos que cruzan la ladera (a lo largo de v) entre las copas
        const NN = 60, gn = new THREE.BufferGeometry();
        gn.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NN * 3), 3));
        gn.setAttribute("aTam", new THREE.BufferAttribute(new Float32Array(NN), 1));
        gn.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NN), 1));
        const mn = new THREE.ShaderMaterial({ uniforms: { cA: { value: cNiebla }, uPx: { value: ctx.H * 0.5 } },
          transparent: true, depthWrite: false,
          vertexShader: "attribute float aTam, aA; uniform float uPx; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.0 ? clamp(aTam * uPx * projectionMatrix[1][1] / max(-mv.z, 0.001), 1.0, 420.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 3.2) * (1.0 - r * r); if (a < 0.003) discard; vec3 c = cA; " + sRGB + " gl_FragColor = vec4(c, a); }" });
        const pn = new THREE.Points(gn, mn); pn.frustumCulled = false; pn.renderOrder = 9; scene.add(pn);
        const bancos = [];
        for (let k = 0; k < NN; k++) {
          const q = 960000 + k * 11, alto2 = hz(q, 3) < 0.75 ? 6 + 16 * hz(q, 4) : 22 + 10 * hz(q, 4);
          bancos.push({ u: (hz(q, 1) - 0.5) * T * 0.95, v0: hz(q, 2) * T, h: alto2, tam: 12 + 14 * hz(q, 5), vel: 0.5 + 0.8 * hz(q, 6), ph: hz(q, 7) * TAU, k: hz(q, 8) });
        }
        const est = { id: p.id, p, half, T, W, Y, M, fru, mFru, bancos, gn, NN };
        MAQ.BOSQUENUBOSO.piezas[p.id] = { alto: (u, v) => alto(u, v) + LEV_M, W, nFrutos: nF };
        return est;
      });
    },
    en(t, lista, ctx) {
      const { clamp, ES } = ctx, noche = !!ES.noche;
      for (const P of lista) {
        const p = P.p, br = ctx.cuadro.brillo[P.id], kb = br ? clamp((br - 1) / 0.9, 0, 1.2) : 0;
        // los frutos: la fase «apagar» los quita de uno en uno; «resaltar» los aviva
        const ap = clamp(ctx.fase(P.id, "apagar") || 0, 0, 1);
        if (P.fru) {
          P.mFru.uniforms.uVis.value = p.frutos * (1 - ap);
          P.mFru.uniforms.uBrillo.value = 1 + 0.9 * kb;
          P.mFru.uniforms.uEsc.value = 1 + 0.6 * kb;
          P.fru.visible = p.frutos * (1 - ap) > 0.001;
        }
        // la niebla: la fase «niebla» manda si llega
        const fn = ctx.fase(P.id, "niebla"), ni = fn > 0 ? clamp(fn, 0, 1) : p.niebla;
        const A = P.gn.attributes, half = P.half, T = P.T;
        for (let k = 0; k < P.NN; k++) {
          const b = P.bancos[k], s = ((b.v0 + b.vel * t) % T + T) % T, v = -half + s;
          const borde = Math.sin(Math.PI * s / T), [x, y] = P.W(b.u, v);
          const vis = b.k < 0.25 + 0.75 * ni ? 1 : 0;
          A.position.setXYZ(k, x, P.Y(b.u, v) + b.h * P.M, -y);
          A.aTam.setX(k, b.tam * P.M);
          A.aA.setX(k, vis * ni * (noche ? 0.42 : 0.48) * Math.pow(borde, 0.7) * (0.75 + 0.25 * Math.sin(t * 0.3 + b.ph)));
        }
        A.position.needsUpdate = A.aTam.needsUpdate = A.aA.needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
