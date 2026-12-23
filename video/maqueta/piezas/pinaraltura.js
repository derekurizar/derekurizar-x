// Pieza «pinaraltura» (ficha: pinaraltura.json; reglas: scripts/maqueta_tipos/pinaraltura.py): la ladera alta de un
// volcán vista de cerca (`tamano` × `tamano` m) que sube hacia `rumbo` hasta una cumbre redondeada y pelada (cima
// genérica). ESQUEMA: lo verificado es el pinar mixto de pino, pinabete y junípero de la Cadena Volcánica, el pino de las
// alturas grande con corteza parda rojiza y hojas en penachos en la punta de las ramas, el pinabete de copa piramidal
// (más aplanada en los adultos), en grupos o parches y más abajo (lo húmedo), el junípero más arriba (lo seco) y las nubes
// bajas pegadas al pinar. Lo demás (zacate, rocas, escoria, la cima) es genérico. Sin gente, sin rótulos, sin cifras.
// - LA LADERA: `alto(u, v)`, la MISMA cuenta del .py (publica `_alturas`); suelo de pinocha y zacate, escoria y piedra
//   hacia la cumbre, un claro de rocas con macollas; talud de tierra en los bordes.
// - LOS ÁRBOLES: pinos abiertos y dispersos; pinabetes en parches abajo; juníperos sueltos arriba, hasta el borde de la
//   cumbre; los tres «con nombre» (los lugares pino, pinabete, cedro) van fijos y despejados.
// - LAS NUBES: bancos que cruzan la ladera por debajo de la cima (posición = función de t) y jirones pegados al pinar.
// - FASES (evento `fase`): «nubes» (0–1) y «viento» (0–1) mandan sobre sus parámetros si llegan; «resaltar» la pieza
//   aviva los tres árboles con nombre. De noche no hay luces: la niebla queda clara sobre el bosque oscuro. Seek puro.
(function (MAQ) {
  const LEV_M = 0.3, K_D = 0.26, K_UC = 0.27, K_RC = 0.21, K_HC = 0.16;      // los mismos de pinaraltura.py
  const HEROE = { pinabete: [-0.30, -0.16, 31.0], pino: [-0.06, 0.13, 27.0], cedro: [0.07, -0.22, 9.5] };
  const CLARO = [0.0, -0.03, 0.055];
  MAQ.PINARALTURA = MAQ.PINARALTURA || { piezas: {} };
  MAQ.PIEZAS.pinaraltura = {
    orden: 6,
    armar(ctx, piezas) {
      const { THREE, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, uComun, GLSL_COMUN } = ctx;
      const noche = !!ES.noche, oscura = ES.modo === 1, dia = !!ES.dia, TAU = 2 * Math.PI, M = metros(1);
      const liso = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
      const sRGB = "c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));";
      // ---- materiales: color por vértice que se mece con el viento según aMece (0 en la base)
      const VMECE = " vec4 w = modelMatrix * vec4(P, 1.0); float f = aMece * uMece;" +
        " w.x += f * (sin(uT * 0.8 + w.x * 0.05 + w.z * 0.03) + 0.35 * sin(uT * 2.1 + w.z * 0.17));" +
        " w.z += f * 0.6 * sin(uT * 1.05 + w.x * 0.04 + 1.3); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
      const FRAG = "uniform float uBrillo; varying vec3 vCol, vPos;" +
        "void main(){ vec3 c = vCol * uBrillo; gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }";
      const matVeg = (mece) => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), uBrillo: { value: 1 }, uMece: { value: mece } }, side: THREE.DoubleSide,
        vertexShader: "attribute vec3 color; attribute float aMece; uniform float uT, uMece; varying vec3 vCol, vPos;" +
          "void main(){ vCol = color; vec3 P = position;" + VMECE,
        fragmentShader: GLSL_COMUN + FRAG });
      const nuevo = () => ({ pos: [], col: [], mec: [], idx: [] });
      const poner = (a, mat, orden) => {
        const g = new THREE.BufferGeometry(), n = a.pos.length / 3;
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(a.pos), 3));
        g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(a.col), 3));
        g.setAttribute("aMece", new THREE.BufferAttribute(new Float32Array(a.mec), 1));
        g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(a.idx), 1) : new THREE.BufferAttribute(new Uint16Array(a.idx), 1));
        const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m;
      };
      const c = new THREE.Color();
      const vert = (a, x, y, z, col, m) => { a.pos.push(x, y, z); a.col.push(col.r, col.g, col.b); a.mec.push(m); return a.pos.length / 3 - 1; };
      const normal = (A, B, C2) => {
        const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C2[0] - A[0], C2[1] - A[1], C2[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        return ny < 0 ? [-nx, -ny, -nz] : [nx, ny, nz];
      };
      const tri = (a, A, B, C2, col, k, mA, mB, mC) => {
        const n = normal(A, B, C2); c.copy(col).multiplyScalar(sombra(n[0], n[1], n[2]) * k);
        const q = a.pos.length / 3; vert(a, A[0], A[1], A[2], c, mA); vert(a, B[0], B[1], B[2], c, mB); vert(a, C2[0], C2[1], C2[2], c, mC);
        a.idx.push(q, q + 1, q + 2);
      };
      // ---- sólidos de caras planas (icosaedro con los vértices movidos por semilla)
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const vIco = [], uni = [];
      for (let i = 0; i < ico.length; i += 3) {
        let u = uni.findIndex((q) => Math.abs(q[0] - ico[i]) + Math.abs(q[1] - ico[i + 1]) + Math.abs(q[2] - ico[i + 2]) < 1e-4);
        if (u < 0) { u = uni.length; uni.push([ico[i], ico[i + 1], ico[i + 2]]); } vIco.push(u);
      }
      const grumo = (a, cx, cy, cz, sx, sy, sz, rot, col, sem, m0, m1, aclara) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
        for (let i = 0, k = 0; i < ico.length; i += 3, k++) {
          const f = 0.78 + 0.44 * hash(sem, 200 + vIco[k]), x = ico[i] * sx * f, y = ico[i + 1] * sy * f, z = ico[i + 2] * sz * f;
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
      // una falda de cono (un piso del pinabete): punta arriba, borde dentado que cae; su cara de abajo, más oscura
      const falda = (a, cx, cz, yTop, yRim, R, lados, col, sem, m0, m1) => {
        const rim = [];
        for (let i = 0; i < lados; i++) {
          const t = TAU * (i + 0.5 * hash(sem, 10 + i) - 0.25) / lados, rr = R * (0.8 + 0.35 * hash(sem, 40 + i)), cae = (0.35 * hash(sem, 70 + i)) * (yTop - yRim);
          rim.push([cx + Math.cos(t) * rr, yRim - cae, cz + Math.sin(t) * rr]);
        }
        const A = [cx, yTop, cz], B = [cx, yRim + (yTop - yRim) * 0.35, cz];
        for (let i = 0; i < lados; i++) {
          const P = rim[i], Q = rim[(i + 1) % lados], k = 0.86 + 0.28 * hash(sem, 100 + i);
          tri(a, A, P, Q, col, k * (dia ? 1.04 : 1), m0, m1, m1);
          const q = a.pos.length / 3;
          c.copy(col).multiplyScalar(0.42 * k);
          vert(a, B[0], B[1], B[2], c, m0); vert(a, P[0], P[1], P[2], c, m1); vert(a, Q[0], Q[1], Q[2], c, m1);
          a.idx.push(q, q + 2, q + 1);
        }
      };
      // una hoja de zacate (cinta que sube y se arquea)
      const hoja = (a, x, y, z, az, L, w, a0, cae, col, m1) => {
        const ca = Math.cos(az), sa = Math.sin(az), px = -sa, pz = ca, N = 3;
        let prev = null;
        for (let s = 0; s <= N; s++) {
          const t = s / N, d = L * t * 0.6, h = L * (Math.sin(a0) * t - cae * 0.5 * t * t), ww = w * (1 - t * 0.9);
          c.copy(col).multiplyScalar(0.7 + 0.45 * t);
          const i0 = vert(a, x + ca * d + px * ww, y + h, z + sa * d + pz * ww, c, m1 * t), i1 = vert(a, x + ca * d - px * ww, y + h, z + sa * d - pz * ww, c, m1 * t);
          if (prev) a.idx.push(prev[0], prev[1], i1, prev[0], i1, i0);
          prev = [i0, i1];
        }
      };
      // ---- colores (de ctx.tonos y ctx.COL)
      const kO = (o, d) => (oscura ? o : d);
      const cPino = tonos.verde.clone().lerp(tonos.asfalto, 0.22).lerp(tonos.bien, 0.08).multiplyScalar(kO(1.3, 0.7));
      const cPino2 = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(kO(1.25, 0.74));
      const cAbeto = tonos.verde.clone().lerp(tonos.bien, 0.22).lerp(tonos.linea, 0.12).multiplyScalar(kO(1.2, 0.6));    // verde lustroso
      const cJuni = tonos.verde.clone().lerp(lin(COL.costa), 0.32).lerp(tonos.linea, 0.1).multiplyScalar(kO(1.25, 0.72));   // gris azulado
      const cCortezaP = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.25).lerp(tonos.linea, 0.25).multiplyScalar(kO(0.95, 0.82)); // parda rojiza
      const cCortezaA = tonos.linea.clone().lerp(lin(COL.costa), 0.25).multiplyScalar(kO(0.9, 0.7));
      const cCortezaJ = tonos.linea.clone().lerp(lin(COL.tierra_media), 0.5).multiplyScalar(kO(0.95, 0.85));
      const cPinocha = lin(COL.tierra_media).lerp(tonos.campo2, 0.35).multiplyScalar(kO(0.75, 0.8));
      const cPasto = tonos.campo2.clone().lerp(tonos.verde, 0.35).multiplyScalar(kO(1.0, 0.86));
      const cZacate = tonos.campo2.clone().lerp(lin(COL.tierra_alta), 0.45).multiplyScalar(kO(1.15, 1.0));
      const cZacate2 = tonos.campo2.clone().lerp(tonos.verde, 0.3).lerp(lin(COL.tierra_alta), 0.2).multiplyScalar(kO(1.05, 0.9));
      const cEscoria = lin(COL.tierra_media).lerp(tonos.linea, 0.45).multiplyScalar(kO(0.8, 0.72));
      const cEscoria2 = lin(COL.tierra_alta).lerp(tonos.linea, 0.35).multiplyScalar(kO(0.75, 0.8));
      const cRoca = tonos.linea.clone().lerp(lin(COL.costa), 0.35).lerp(lin(COL.tierra_alta), 0.2).multiplyScalar(kO(1.0, 0.85));
      const cTierra = lin(COL.tierra_media).lerp(tonos.linea, 0.25).multiplyScalar(kO(0.7, 0.85));
      const cTierra2 = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.5).multiplyScalar(kO(0.6, 0.82));
      const cNube = oscura ? lin(COL.costa).lerp(lin(COL.exterior), 0.4) : (noche ? lin(COL.costa).multiplyScalar(0.8) : lin(COL.costa).lerp(lin(COL.luz), 0.6));

      return piezas.map((p, np) => {
        const T = p.tamano_m, D = K_D * T, half = T / 2, cc = p.cumbre_cerca, sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const base0 = ctx.suelo(p.x, p.y), ph = p.semilla * 2.399963, UC = K_UC * T, RC = K_RC * T;
        const alto = (u, v) => {
          const s = clamp((u + half) / T, 0, 1);
          let h = D * (0.7 * s + 0.3 * s * s);
          h += 0.04 * D * Math.sin(Math.PI * s) * Math.sin(Math.PI * v / half * 0.9 + ph);
          h += 0.025 * D * Math.sin(2.3 * Math.PI * s + ph * 0.7) * Math.cos(Math.PI * v / half * 1.7);
          const d = Math.hypot(u - UC, v) / RC, q = Math.max(0, 1 - d * d);
          return h + K_HC * T * cc * Math.pow(q, 1.6);
        };
        const Y = (u, v) => base0 + (alto(u, v) + LEV_M) * M;
        const P3 = (u, v, h) => { const [x, y] = W(u, v); return [x, Y(u, v) + h * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const dC = (u, v) => Math.hypot(u - UC, v) / RC;                  // 1 = el borde de la cumbre
        const s01 = (u) => clamp((u + half) / T, 0, 1);
        const dentro = (u, v, m) => Math.abs(u) < half - m && Math.abs(v) < half - m;
        const HP = {};
        for (const k in HEROE) HP[k] = [HEROE[k][0] * T, HEROE[k][1] * T, HEROE[k][2]];
        const CL = [CLARO[0] * T, CLARO[1] * T, CLARO[2] * T];
        const enClaro = (u, v, extra) => Math.hypot(u - CL[0], v - CL[1]) < CL[2] + (extra || 0);
        const lejosHeroe = (u, v, sep) => Object.values(HP).every((h) => Math.hypot(u - h[0], v - h[1]) > sep);
        // los parches de pinabete: el del héroe y otros abajo (lo húmedo)
        const PARCHES = [[HP.pinabete[0], HP.pinabete[1], 0.09 * T]];
        for (let k = 0; k < 5; k++) PARCHES.push([(-0.46 + 0.3 * hz(800 + k, 1)) * T, (hz(800 + k, 2) - 0.5) * 0.85 * T, (0.04 + 0.04 * hz(800 + k, 3)) * T]);
        const enParche = (u, v) => PARCHES.reduce((m, P) => Math.max(m, 1 - Math.hypot(u - P[0], v - P[1]) / P[2]), 0);

        const SUELO = nuevo(), FIJO = nuevo(), VEG = nuevo(), HER = nuevo();
        // ---- el suelo: pinocha y pasto abajo, zacate seco y escoria hacia arriba, escoria y piedra en la cumbre
        const NG = Math.min(110, Math.max(48, Math.round(T / 2.2))), g = T / NG;
        for (let a = 0; a < NG; a++) for (let b = 0; b < NG; b++) {
          const u0 = -half + a * g, v0 = -half + b * g, um = u0 + g / 2, vm = v0 + g / 2;
          const n1 = ruido(um, vm, 14, 11), n2 = ruido(um, vm, 3.5, 12), dc = dC(um, vm), s = s01(um);
          c.copy(cPinocha).lerp(cPasto, 0.55 * liso(0.4, 0.75, n1));
          c.lerp(cPinocha.clone().multiplyScalar(0.78), 0.6 * liso(0.1, 0.6, enParche(um, vm)));
          c.lerp(cZacate2, 0.45 * liso(0.45, 0.8, s) * liso(0.3, 0.7, n1));
          c.lerp(cEscoria2, 0.8 * (1 - liso(0.9, 1.25, dc)) * (0.6 + 0.4 * n2));
          c.lerp(cEscoria, 0.55 * (1 - liso(0.35, 0.85, dc)) * liso(0.2, 0.8, n1));
          c.lerp(cZacate, 0.4 * (1 - liso(0.6, 1.0, Math.hypot(um - CL[0], vm - CL[1]) / (CL[2] * 1.6))));
          const A = P3(u0, v0, 0), B = P3(u0 + g, v0, 0), C2 = P3(u0 + g, v0 + g, 0), Dd = P3(u0, v0 + g, 0), nn = normal(A, B, C2);
          c.multiplyScalar(sombra(nn[0], nn[1], nn[2]) * (0.86 + 0.2 * n2 + 0.08 * hz(a * 977 + b, 13)));
          const q = SUELO.pos.length / 3;
          for (const P of [A, B, C2, Dd]) vert(SUELO, P[0], P[1], P[2], c, 0);
          SUELO.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }
        // el talud de tierra en los cuatro bordes
        const NB = Math.max(32, Math.round(T / 3));
        for (const [eu, ev, du, dv] of [[-half, -half, 1, 0], [half, -half, 0, 1], [half, half, -1, 0], [-half, half, 0, -1]]) {
          const nx = dv, ny = -du, sb = sombra(nx * ux - ny * uy, 0, -(nx * uy + ny * ux));
          for (let i = 0; i < NB; i++) {
            const ua = eu + du * T * i / NB, va = ev + dv * T * i / NB, ub = eu + du * T * (i + 1) / NB, vb = ev + dv * T * (i + 1) / NB;
            const [xa, ya] = W(ua, va), [xb, yb] = W(ub, vb), ta = Y(ua, va), tb = Y(ub, vb), ba = ctx.suelo(xa, ya) - M * 0.6, bb = ctx.suelo(xb, yb) - M * 0.6;
            for (let k = 0; k < 4; k++) {
              const fa0 = k / 4, fa1 = (k + 1) / 4, q = FIJO.pos.length / 3;
              c.copy(k === 0 ? cPinocha : (k % 2 ? cTierra : cTierra2)).multiplyScalar(sb * (0.85 + 0.25 * hz(i * 31 + k, 140)));
              vert(FIJO, xa, ta + (ba - ta) * fa0, -ya, c, 0); vert(FIJO, xb, tb + (bb - tb) * fa0, -yb, c, 0);
              vert(FIJO, xb, tb + (bb - tb) * fa1, -yb, c, 0); vert(FIJO, xa, ta + (ba - ta) * fa1, -ya, c, 0);
              FIJO.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
          }
        }

        // ---- el pino de las alturas: fuste alto pardo rojizo con placas, ramas en el tercio alto y hojas en penachos
        const pino = (a, u, v, H, q, kc) => {
          const [bx, by, bz] = P3(u, v, -0.3), rt = 0.28 + 0.012 * H + 0.08 * hz(q, 1), inc = 0.25 * (hz(q, 2) - 0.5);
          const tx = bx + inc, tz = bz + 0.25 * (hz(q, 3) - 0.5), top = by + H * 0.94;
          const col = (hz(q, 4) < 0.55 ? cPino : cPino2).clone().multiplyScalar((0.9 + 0.2 * hz(q, 5)) * kc);
          const cb = cCortezaP.clone().multiplyScalar(0.9 + 0.2 * hz(q, 6));
          tronco(FIJO, bx, by, bz, bx + inc * 0.15, by + 1.2, bz, rt * 1.45, rt, cb.clone().multiplyScalar(0.8), cb, 12, 0, 0);
          tronco(FIJO, bx + inc * 0.15, by + 1.2, bz, bx + inc * 0.55, by + H * 0.5, bz + (tz - bz) * 0.55, rt, rt * 0.75, cb, cb.clone().multiplyScalar(1.08), 12, 0, 0.03);
          tronco(a, bx + inc * 0.55, by + H * 0.5, bz + (tz - bz) * 0.55, tx, top, tz, rt * 0.75, rt * 0.25, cb.clone().multiplyScalar(1.08), cb.clone().multiplyScalar(1.15), 10, 0.03, 0.12);
          // placas de la corteza (tablillas un poco salidas) en la parte baja del fuste
          for (let k = 0; k < 5; k++) {
            const hh = 0.8 + (H * 0.35) * hz(q, 10 + k), az = hz(q, 20 + k) * TAU, rr = rt * 1.02;
            grumo(FIJO, bx + Math.cos(az) * rr + inc * hh / H, by + hh, bz + Math.sin(az) * rr, rt * 0.35, 0.5, rt * 0.2, az, cb.clone().multiplyScalar(0.75), sem + q * 3 + k, 0, 0, 0);
          }
          const nb = 7 + Math.floor(4 * hz(q, 30));
          for (let k = 0; k < nb; k++) {
            const f = k / Math.max(1, nb - 1), hb = H * (0.5 + 0.42 * f), az = hz(q, 31 + k) * TAU + k * 2.4;
            const Lb = H * (0.2 + 0.1 * hz(q, 50 + k)) * (1 - 0.45 * f), sube = Lb * (0.25 + 0.35 * hz(q, 70 + k));
            const ox = bx + inc * hb / H, oz = bz + (tz - bz) * hb / H, oy = by + hb;
            const tip = [ox + Math.cos(az) * Lb, oy + sube, oz + Math.sin(az) * Lb];
            tronco(a, ox, oy, oz, tip[0], tip[1], tip[2], rt * 0.3, rt * 0.09, cb, cb, 6, 0.08, 0.5);
            // los penachos: dos o tres matas de agujas en la punta, otra a media rama
            const np2 = 2 + (hz(q, 90 + k) < 0.5 ? 1 : 0), R = 1.3 + 0.9 * hz(q, 110 + k);
            for (let j = 0; j < np2; j++) {
              const az2 = az + (j - 0.5) * 0.9, d = R * 0.55 * j;
              grumo(a, tip[0] + Math.cos(az2) * d, tip[1] + 0.3 + 0.4 * j, tip[2] + Math.sin(az2) * d, R, R * 0.5, R * 0.85, az2,
                col.clone().multiplyScalar(0.92 + 0.16 * hz(q, 130 + k * 3 + j)), sem + q * 7 + k * 3 + j, 0.5, 0.95, dia ? 0.14 : 0.06);
            }
            if (Lb > 4) grumo(a, (ox + tip[0]) / 2, (oy + tip[1]) / 2 + 0.4, (oz + tip[2]) / 2, R * 0.7, R * 0.38, R * 0.6, az,
              col.clone().multiplyScalar(0.85), sem + q * 9 + k, 0.3, 0.55, 0.06);
          }
          grumo(a, tx, top + 0.6, tz, 1.6, 1.3, 1.6, hz(q, 150) * TAU, col.clone().multiplyScalar(1.05), sem + q * 13, 0.7, 1, dia ? 0.14 : 0.06);
        };
        // ---- el pinabete: fuste recto y pisos de falda en cono; el adulto, de punta más aplanada
        const pinabete = (a, u, v, H, q, kc) => {
          const [bx, by, bz] = P3(u, v, -0.3), adulto = hz(q, 1) < 0.45, rt = 0.3 + 0.012 * H;
          const col = cAbeto.clone().multiplyScalar((0.88 + 0.22 * hz(q, 2)) * kc);
          tronco(FIJO, bx, by, bz, bx, by + H * 0.3, bz, rt * 1.3, rt, cCortezaA, cCortezaA, 10, 0, 0.01);
          tronco(a, bx, by + H * 0.3, bz, bx, by + H * (adulto ? 0.9 : 0.97), bz, rt, rt * 0.2, cCortezaA, cCortezaA, 8, 0.01, 0.1);
          const n = 9 + Math.floor(3 * hz(q, 3)), h0 = H * (0.14 + 0.06 * hz(q, 4)), Rb = H * (0.2 + 0.04 * hz(q, 5)), alto0 = adulto ? 0.9 : 1.0;
          for (let i = 0; i < n; i++) {
            const f = i / n, yRim = by + h0 + (H * alto0 - h0) * f, paso = (H * alto0 - h0) / n;
            const R = Rb * (adulto ? Math.pow(1 - f, 0.62) * (1 - 0.25 * f) + 0.12 * f : Math.pow(1 - f, 0.95)) + 0.35;
            const yTop = yRim + paso * (adulto && i === n - 1 ? 0.9 : 2.0);
            falda(a, bx, bz, yTop, yRim, R, 12, col.clone().multiplyScalar(0.9 + 0.1 * f + 0.1 * hz(q, 10 + i)), sem + q * 17 + i, 0.15 + 0.6 * f, 0.4 + 0.6 * f);
          }
          if (!adulto) tronco(a, bx, by + H * 0.97, bz, bx, by + H * 1.04, bz, 0.12, 0.02, col, col, 6, 1, 1);
        };
        // ---- el junípero: tronco corto y torcido, copa irregular en matas gris azuladas
        const junipero = (a, u, v, H, q, kc) => {
          const [bx, by, bz] = P3(u, v, -0.2), rt = 0.22 + 0.03 * H;
          const col = cJuni.clone().multiplyScalar((0.88 + 0.24 * hz(q, 1)) * kc);
          let px = bx, py = by, pz = bz, rr = rt * 1.3;
          const segs = 3;
          for (let k = 0; k < segs; k++) {
            const az = hz(q, 10 + k) * TAU, dx = Math.cos(az) * 0.45 * H / segs * hz(q, 20 + k), dz = Math.sin(az) * 0.45 * H / segs * hz(q, 30 + k);
            const ny = py + H * 0.55 / segs;
            tronco(k ? a : FIJO, px, py, pz, px + dx, ny, pz + dz, rr, rr * 0.78, cCortezaJ, cCortezaJ, 10, k ? 0.05 * k : 0, 0.05 * (k + 1));
            px += dx; py = ny; pz += dz; rr *= 0.78;
          }
          const nm = 5 + Math.floor(3 * hz(q, 40));
          for (let k = 0; k < nm; k++) {
            const az = hz(q, 50 + k) * TAU, d = H * (0.08 + 0.22 * hz(q, 60 + k)), hh = H * (0.35 + 0.6 * hz(q, 70 + k)), R = H * (0.12 + 0.1 * hz(q, 80 + k));
            const mx = bx + Math.cos(az) * d, mz = bz + Math.sin(az) * d;
            tronco(a, px, py - 0.3, pz, mx, by + hh, mz, rt * 0.35, rt * 0.12, cCortezaJ, cCortezaJ, 6, 0.15, 0.4);
            grumo(a, mx, by + hh + R * 0.2, mz, R * (1.1 + 0.3 * hz(q, 90 + k)), R * 0.7, R, az, col.clone().multiplyScalar(0.9 + 0.2 * hz(q, 100 + k)), sem + q * 19 + k, 0.35, 0.7, dia ? 0.1 : 0.05);
          }
        };

        // ---- los árboles con nombre (malla propia: «resaltar» los aviva)
        pinabete(HER, HP.pinabete[0], HP.pinabete[1], HP.pinabete[2], 990001, 1.05);
        pino(HER, HP.pino[0], HP.pino[1], HP.pino[2], 990002, 1.05);
        junipero(HER, HP.cedro[0], HP.cedro[1], HP.cedro[2], 990003, 1.05);
        const puestos = Object.values(HP).map((h) => [h[0], h[1], 7]);
        const libre = (u, v, sep) => puestos.every((P) => Math.hypot(u - P[0], v - P[1]) > Math.max(sep, P[2]));
        // pinabetes en parches (más abajo); pinos abiertos y dispersos; juníperos arriba, hasta el borde de la cumbre
        let n = 0;
        for (let k = 0; k < p.pinabetes * 12 && n < Math.max(0, p.pinabetes - 1); k++) {
          const q = 100000 + k * 7, P = PARCHES[k % PARCHES.length], a = hz(q, 1) * TAU, d = P[2] * Math.sqrt(hz(q, 2)) * 1.1;
          const u = P[0] + Math.cos(a) * d, v = P[1] + Math.sin(a) * d;
          if (!dentro(u, v, 4) || enClaro(u, v, 8) || dC(u, v) < 1.3 || !libre(u, v, 6.5)) continue;
          pinabete(VEG, u, v, 22 + 12 * hz(q, 3), q, 1); puestos.push([u, v, 5.5]); n++;
        }
        n = 0;
        for (let k = 0; k < p.pinos * 10 && n < Math.max(0, p.pinos - 1); k++) {
          const q = 200000 + k * 7, u = (hz(q, 1) - 0.5) * (T - 8), v = (hz(q, 2) - 0.5) * (T - 8), s = s01(u);
          if (dC(u, v) < 1.12 || enClaro(u, v, 4) || enParche(u, v) > 0.35) continue;
          if (hz(q, 3) > 0.35 + 0.75 * (1 - liso(0.7, 1.0, s))) continue;            // más ralo hacia arriba
          if (!libre(u, v, 7.5)) continue;
          pino(VEG, u, v, 18 + 12 * hz(q, 4), q, 1); puestos.push([u, v, 6]); n++;
        }
        n = 0;
        for (let k = 0; k < p.cedros * 14 && n < Math.max(0, p.cedros - 1); k++) {
          const q = 300000 + k * 7, u = (hz(q, 1) - 0.5) * (T - 6), v = (hz(q, 2) - 0.5) * (T - 6), s = s01(u), dc = dC(u, v);
          if (dc < 0.9 || enClaro(u, v, 3) || enParche(u, v) > 0) continue;
          if (hz(q, 3) > liso(0.3, 0.6, s) * (dc < 1.6 ? 1 : 0.6)) continue;        // arriba y hacia la cumbre
          if (!libre(u, v, 4.5)) continue;
          junipero(VEG, u, v, 5 + 6 * hz(q, 4) * (dc < 1.1 ? 0.6 : 1), q, 1); puestos.push([u, v, 4]); n++;
        }
        // ---- rocas: en el claro, sueltas en la ladera y más en la cumbre; terrones de escoria arriba
        const nR = Math.round(T * T / 230);
        for (let k = 0; k < nR; k++) {
          const q = 400000 + k * 7;
          let u = (hz(q, 1) - 0.5) * (T - 3), v = (hz(q, 2) - 0.5) * (T - 3);
          if (k % 6 === 0) { const a = hz(q, 3) * TAU, d = CL[2] * 1.2 * Math.sqrt(hz(q, 4)); u = CL[0] + Math.cos(a) * d; v = CL[1] + Math.sin(a) * d; }
          const dc = dC(u, v);
          if (k % 6 !== 0 && dc > 1.3 && hz(q, 5) > 0.35) continue;
          if (!dentro(u, v, 1)) continue;
          const R = (dc < 1 ? 0.5 + 1.3 * hz(q, 6) : 0.4 + 1.6 * hz(q, 6) * hz(q, 7)), [x, y, z] = P3(u, v, -R * 0.25);
          grumo(FIJO, x, y + R * 0.35, z, R * (1 + 0.4 * hz(q, 8)), R * (0.5 + 0.3 * hz(q, 9)), R, hz(q, 10) * TAU,
            (dc < 1 && hz(q, 11) < 0.6 ? cEscoria : cRoca).clone().multiplyScalar(0.85 + 0.3 * hz(q, 12)), sem + q, 0, 0, 0.12);
        }
        // ---- zacate en macollas: entre los árboles y las rocas, más en el claro y hacia arriba; nunca en la cima
        const nZ = Math.round(p.zacate * T * T / 28);
        for (let k = 0; k < nZ; k++) {
          const q = 500000 + k * 7;
          let u = (hz(q, 1) - 0.5) * (T - 2), v = (hz(q, 2) - 0.5) * (T - 2);
          if (k % 7 === 0) { const a = hz(q, 3) * TAU, d = CL[2] * 1.4 * Math.sqrt(hz(q, 4)); u = CL[0] + Math.cos(a) * d; v = CL[1] + Math.sin(a) * d; }
          const dc = dC(u, v);
          if (dc < 0.92 || !dentro(u, v, 0.6) || enParche(u, v) > 0.5) continue;
          if (k % 7 !== 0 && hz(q, 5) > 0.35 + 0.65 * liso(0.25, 0.75, s01(u))) continue;
          const [x, y, z] = P3(u, v, -0.05), nh = 9 + Math.floor(5 * hz(q, 6)), L = 0.6 + 0.6 * hz(q, 7);
          const col = (hz(q, 8) < 0.6 ? cZacate : cZacate2).clone().multiplyScalar(0.85 + 0.3 * hz(q, 9));
          for (let j = 0; j < nh; j++) hoja(VEG, x, y, z, j * TAU / nh + hz(q, 10 + j) * 0.6, L * (0.75 + 0.4 * hz(q, 30 + j)), 0.05, 1.25, 1.2 + 0.6 * hz(q, 50 + j), col, 0.12);
        }

        const mSuelo = matVeg(0), mFijo = matVeg(M * 0.05), mVeg = matVeg(M * 0.3), mHer = matVeg(M * 0.3);
        poner(SUELO, mSuelo, 2); poner(FIJO, mFijo, 3); poner(VEG, mVeg, 3); poner(HER, mHer, 3);

        // ---- las nubes bajas: bancos que cruzan la ladera por debajo de la cima, y jirones pegados al pinar
        const NN = 110, gn = new THREE.BufferGeometry();
        gn.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NN * 3), 3));
        gn.setAttribute("aTam", new THREE.BufferAttribute(new Float32Array(NN), 1));
        gn.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NN), 1));
        const mn = new THREE.ShaderMaterial({ uniforms: { cA: { value: cNube }, uPx: { value: ctx.H * 0.5 } },
          transparent: true, depthWrite: false,
          vertexShader: "attribute float aTam, aA; uniform float uPx; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.0 ? clamp(aTam * uPx * projectionMatrix[1][1] / max(-mv.z, 0.001), 1.0, 520.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 3.0) * (1.0 - r * r); if (a < 0.003) discard; vec3 c = cA; " + sRGB + " gl_FragColor = vec4(c, a); }" });
        const pn = new THREE.Points(gn, mn); pn.frustumCulled = false; pn.renderOrder = 9; scene.add(pn);
        const cima = alto(UC, 0), bancos = [], LV = T * 1.6;
        for (let k = 0; k < NN; k++) {
          const q = 960000 + k * 11, banco = k < NN * 0.62;
          // el banco: a una altura fija entre la mitad y tres cuartos de la cima (siempre debajo de ella)
          const u = banco ? (-0.15 + 0.6 * hz(q, 1)) * T : (-0.48 + 0.55 * hz(q, 1)) * T;
          bancos.push({ banco, u, v0: hz(q, 2) * LV, h: banco ? cima * (0.52 + 0.22 * hz(q, 3)) : 6 + 16 * hz(q, 3),
            tam: banco ? 40 + 40 * hz(q, 4) : 16 + 16 * hz(q, 4), vel: 1.2 + 1.4 * hz(q, 5), ph: hz(q, 6) * TAU, k: hz(q, 7) });
        }
        const est = { id: p.id, p, T, half, W, Y, M, base0, bancos, gn, NN, LV, mVeg, mHer, mFijo };
        MAQ.PINARALTURA.piezas[p.id] = { alto: (u, v) => alto(u, v) + LEV_M, W, cima };
        return est;
      });
    },
    en(t, lista, ctx) {
      const { clamp, ES } = ctx, noche = !!ES.noche;
      for (const P of lista) {
        const p = P.p, br = ctx.cuadro.brillo[P.id], kb = br ? clamp((br - 1) / 0.9, 0, 1.2) : 0;
        P.mHer.uniforms.uBrillo.value = 1 + 0.6 * kb;
        const fv = ctx.fase(P.id, "viento"), vi = fv > 0 ? clamp(fv, 0, 1) : p.viento;
        P.mVeg.uniforms.uMece.value = P.M * (0.08 + 0.42 * vi);
        P.mHer.uniforms.uMece.value = P.M * (0.08 + 0.42 * vi);
        P.mFijo.uniforms.uMece.value = P.M * (0.02 + 0.06 * vi);
        const fn = ctx.fase(P.id, "nubes"), ni = fn > 0 ? clamp(fn, 0, 1) : p.nubes_bajas;
        const A = P.gn.attributes, LV = P.LV, vel = 0.5 + 1.5 * vi;
        for (let k = 0; k < P.NN; k++) {
          const b = P.bancos[k], s = ((b.v0 + b.vel * vel * t) % LV + LV) % LV, v = -LV / 2 + s;
          const borde = Math.sin(Math.PI * s / LV), vv = clamp(v, -P.half, P.half);
          const [x, y] = P.W(b.u, v);
          const yb = b.banco ? P.base0 + (b.h + LEV_M) * P.M : P.Y(b.u, vv) + b.h * P.M;
          const vis = b.k < 0.2 + 0.8 * ni ? 1 : 0;
          A.position.setXYZ(k, x, yb, -y);
          A.aTam.setX(k, b.tam * P.M);
          A.aA.setX(k, vis * ni * (noche ? 0.5 : (b.banco ? 0.75 : 0.45)) * Math.pow(borde, 0.8) * (0.75 + 0.25 * Math.sin(t * 0.25 + b.ph)));
        }
        A.position.needsUpdate = A.aTam.needsUpdate = A.aA.needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
