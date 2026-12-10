// Pieza «monticulosparque» (ficha: monticulosparque.json; reglas: scripts/maqueta_tipos/monticulosparque.py): un parque
// arqueológico de lomas prehispánicas de tierra dentro de la ciudad, centrado en `lugar` y girado por `rumbo` (u: hacia `rumbo`;
// v: a su izquierda; el portón queda del lado −u). Todo en METROS (ctx.metros) sobre el suelo de la ciudad (ctx.altura).
// - El PREDIO: un rectángulo de `area_ha` (genérico, no el contorno real) con su suelo de parque moteado, su canto, dos PLAZAS
//   niveladas de tierra apisonada y las LOMAS: tierra redondeada y truncada (sin la parte de arriba), planta de plataforma
//   gastada, un solo tono de tierra neutro con su sombreado y su erosión (sin pasto ni árboles encima: ninguna fuente lo dice).
// - SENDEROS (`senderos`): el perimetral junto a la cerca, el central desde el portón y los ramales a las plazas, de piedras de
//   varios tonos con su orilla; bancas y faroles a su lado. CERCA (`cerca`): postes y tres largueros, el portón abierto con sus
//   pilares y una caseta junto a la entrada. ÁRBOLES genéricos (`arboles`) en el suelo del parque, nunca sobre las lomas.
// - VIDA: los visitantes (`visitantes`, ilustrativo) caminan por los senderos y uno mira la loma mayor desde la plaza; de noche
//   (ES.noche) el parque está cerrado: sin gente, con los faroles encendidos y su charco de luz.
// - ENCENDER: la fase «encender» (ctx.fase, la escribe un evento `fase`), o `encender_s` + `encender_dur`, o `encendido` fijo:
//   las lomas pasan al acento UNA POR UNA desde la entrada (el orden de «<id>.monticulo-N»), cada una con un anillo de luz en su
//   pie que late al encenderse. «resaltar» la pieza enciende todas; con `elemento` en un montículo, solo ese.
// Publica MAQ.MONTICULOSPARQUE.piezas[id] = {mont, W, P3, k(t)}: dónde está cada loma y cuánto lleva encendida.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. Seek puro.
(function (MAQ) {
  MAQ.MONTICULOSPARQUE = MAQ.MONTICULOSPARQUE || { piezas: {} };
  const NMAX = 24;
  MAQ.PIEZAS.monticulosparque = {
    orden: 74,                         // después de los eventos: lee la fase «encender» que escriban en este cuadro
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, uComun, GLSL_COMUN } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, TAU = 2 * Math.PI;
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
      // ---- colores (todos del estilo)
      const kN = oscuro ? 1.3 : 1.0;
      const cTierra = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.5).multiplyScalar(0.92 * kN);
      const cTierraO = cTierra.clone().lerp(tonos.linea, 0.12).multiplyScalar(0.8);
      const cCesped = tonos.verde.clone().lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 1.15 : 0.9);
      const cCesped2 = tonos.verde.clone().lerp(tonos.bien, 0.18).multiplyScalar(oscuro ? 1.0 : 0.78);
      const cPlaza = cTierra.clone().lerp(tonos.pavimento, 0.35).multiplyScalar(0.95);
      const cCanto = cTierraO.clone().multiplyScalar(0.8);
      const cPiedra = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 1.25 : 1.0);
      const cOrilla = cPiedra.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.7);
      const cPoste = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 1.3 : 0.75);
      const cPilar = tonos.muro.clone().lerp(cTierra, 0.25);
      const cMuro = tonos.muro.clone().multiplyScalar(oscuro ? 1.1 : 1.0);
      const cTecho = tonos.techo.clone().lerp(tonos.asfalto, 0.25);
      const cMadera = lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(oscuro ? 0.85 : 0.9);
      const cVidrio = noche ? lin(COL.luces).lerp(lin(COL.luz), 0.3) : tonos.agua.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.7);
      const cAcento = lin(COL.acento), cLuz = lin(COL.luces);
      const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.secundario.clone()];
      const c = new THREE.Color();

      // ---- el material de las lomas y del suelo: dos colores por vértice (tierra y acento) y el índice de su loma (aI; −1 =
      // suelo). uKM[i] = cuánto lleva encendida la loma i; uPM[i] = su latido. El índice se lee en el vertex shader.
      const matLomas = () => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), uBrillo: { value: 1 }, uKM: { value: new Array(NMAX).fill(0) }, uPM: { value: new Array(NMAX).fill(0) }, cGlow: { value: cAcento.clone() } },
        vertexShader: "attribute vec3 color; attribute vec3 aDes; attribute float aI; uniform float uKM[" + NMAX + "], uPM[" + NMAX + "];" +
          " varying vec3 vCol, vDes, vPos; varying vec2 vK;" +
          "void main(){ vCol = color; vDes = aDes; int i = int(aI + 0.5); vK = vec2(0.0); if (aI > -0.5) vK = vec2(uKM[i], uPM[i]);" +
          " vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: GLSL_COMUN + "uniform float uBrillo; uniform vec3 cGlow; varying vec3 vCol, vDes, vPos; varying vec2 vK;" +
          "void main(){ vec3 c = mix(vCol, vDes, vK.x) * uBrillo + cGlow * 0.35 * vK.y;" +
          " gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
      // el anillo de luz al pie de cada loma (aditivo): late al encenderse y queda tenue
      const matAnillo = () => new THREE.ShaderMaterial({
        uniforms: { uKM: { value: new Array(NMAX).fill(0) }, uPM: { value: new Array(NMAX).fill(0) }, cA: { value: cAcento.clone() } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: "attribute float aI; attribute float aR; uniform float uKM[" + NMAX + "], uPM[" + NMAX + "]; varying float vA;" +
          "void main(){ int i = int(aI + 0.5); vA = (0.9 * uPM[i] + 0.22 * uKM[i]) * (1.0 - aR);" +
          " gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform vec3 cA; varying float vA; void main(){ vec3 c = cA * vA;" +
          " vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(s, vA); }" });
      const geoDe = (a, extra) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(a.pos), 3));
        if (a.col) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(a.col), 3));
        for (const [n, arr, k] of extra) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(arr), k));
        g.setIndex(a.pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(a.idx), 1) : new THREE.BufferAttribute(new Uint16Array(a.idx), 1));
        return g;
      };

      return piezas.map((p, np) => {
        const M = metros(1), Lu = p.Lu, Lv = p.Lv, HU = Lu / 2, HV = Lv / 2;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const suelo = (u, v) => { const [x, y] = W(u, v); return ctx.altura(x, y); };
        const P3 = (u, v, h, b) => { const [x, y] = W(u, v); return [x, (b === undefined ? ctx.altura(x, y) : b) + h * M, -y]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const MONT = p.mont.slice(0, NMAX), NM = MONT.length, PLZ = p.plazas || [];
        const LEV = 0.3;                                         // el suelo del parque: 30 cm sobre la ciudad
        // la distancia normalizada a una loma (0 en el centro, 1 en su pie), con su planta de plataforma gastada
        const pie = (q, ang) => {
          const pe = 2.7, ca = Math.abs(Math.cos(ang)), sa = Math.abs(Math.sin(ang));
          return Math.pow(Math.pow(ca, pe) + Math.pow(sa, pe), -1 / pe) * (0.94 + 0.12 * ruido(Math.cos(ang) * 2 + 5, Math.sin(ang) * 2 + 5, 1.1, 40 + q));
        };
        const dLoma = (q, u, v) => {
          const m = MONT[q], cr = Math.cos(m[4]), sr = Math.sin(m[4]);
          const lu = ((u - m[0]) * cr + (v - m[1]) * sr) / m[2], lv = (-(u - m[0]) * sr + (v - m[1]) * cr) / m[3];
          const a = Math.atan2(lv, lu); return Math.hypot(lu, lv) / pie(q, a);
        };
        const perfil = (q, d, a) => {           // alto (m) de la loma q a la distancia normalizada d y el ángulo a
          const m = MONT[q], H = m[5], ci = m[6];
          if (d < ci) return H * (1 - 0.05 * (d / ci) * (d / ci));
          const s = clamp((d - ci) / (1 - ci), 0, 1);
          const ero = 1 + 0.07 * (ruido(Math.cos(a) * 6 + 11, Math.sin(a) * 6 + d * 3, 1, 50 + q) - 0.5) * s;
          return H * 0.95 * (1 - s * s * (3 - 2 * s)) * ero;
        };

        // ================= el suelo del parque (rejilla) y las plazas: aI = −1
        const G = { pos: [], col: [], idx: [], des: [], ai: [] };
        const vtx = (P, col, des, i) => { G.pos.push(P[0], P[1], P[2]); G.col.push(col.r, col.g, col.b); G.des.push(des.r, des.g, des.b); G.ai.push(i); };
        const NU = 96, NV = Math.max(8, Math.round(NU * Lv / Lu)), gu = Lu / NU, gv = Lv / NV, sh0 = sombra(0, 1, 0);
        const enPlaza = (u, v) => { let k = 0; for (const z of PLZ) { const d = Math.hypot((u - z[0]) / z[2], (v - z[1]) / z[3]); k = Math.max(k, 1 - s3((d - 0.92) / 0.16)); } return k; };
        const cerca = (u, v) => { let k = 0; for (let q = 0; q < NM; q++) { const d = dLoma(q, u, v); k = Math.max(k, 1 - s3((d - 1.0) / 0.35)); } return k; };
        const g0 = G.pos.length / 3;
        for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
          const u = -HU + i * gu, v = -HV + j * gv, kp = enPlaza(u, v), kc = cerca(u, v);
          const n1 = ruido(u, v, 14, 1), n2 = ruido(u, v, 4, 2);
          c.copy(cCesped).lerp(cCesped2, 0.45 * s3((n1 - 0.3) / 0.5)).multiplyScalar(0.95 + 0.08 * n2);
          c.lerp(cTierraO, 0.45 * kc);                            // el pie de las lomas, gastado
          c.lerp(cPlaza.clone().multiplyScalar(0.92 + 0.1 * n2), kp).multiplyScalar(sh0);
          vtx(P3(u, v, LEV + 0.32 * kp), c, c, -1);
        }
        for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
          const a = g0 + j * (NU + 1) + i, b = a + 1, d = a + NU + 1, e = d + 1; G.idx.push(a, b, e, a, e, d);
        }
        // el canto del predio, del suelo del parque al de la ciudad (sin hueco en el borde)
        const canto = (pts, out) => {
          const sh = sombra(out[0], 0, out[1]);
          for (let k = 0; k < pts.length - 1; k++) {
            const q = G.pos.length / 3; c.copy(cCanto).multiplyScalar(sh);
            for (const [uu, vv, hh] of [[pts[k][0], pts[k][1], LEV], [pts[k + 1][0], pts[k + 1][1], LEV], [pts[k + 1][0], pts[k + 1][1], -0.6], [pts[k][0], pts[k][1], -0.6]]) vtx(P3(uu, vv, hh), c, c, -1);
            G.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const dirE = (du, dv) => [du * ux - dv * uy, -(du * uy + dv * ux)];
        const lado = (n, f) => { const a = []; for (let k = 0; k <= n; k++) a.push(f(k)); return a; };
        canto(lado(NU, (k) => [-HU + k * gu, -HV]), dirE(0, -1)); canto(lado(NU, (k) => [-HU + k * gu, HV]), dirE(0, 1));
        canto(lado(NV, (k) => [-HU, -HV + k * gv]), dirE(-1, 0)); canto(lado(NV, (k) => [HU, -HV + k * gv]), dirE(1, 0));

        // ================= las lomas: anillos × segmentos, con la normal de sus vecinos y su sombreado horneado
        const NA = 56, NR = 16, AN = { pos: [], idx: [], ai: [], ar: [] };
        MONT.forEach((m, q) => {
          const cr = Math.cos(m[4]), sr = Math.sin(m[4]), vm = 0.9 + 0.16 * hz(q, 60);
          const ds = []; for (let j = 0; j <= NR; j++) ds.push(j / NR); ds.push(1.07);
          const PT = [];                                          // [j][i] → [x, y, z, h]
          for (let j = 0; j < ds.length; j++) {
            const fila = [];
            for (let i = 0; i < NA; i++) {
              const a = TAU * i / NA, R = ds[j] * pie(q, a), lu = Math.cos(a) * R * m[2], lv = Math.sin(a) * R * m[3];
              const u = m[0] + lu * cr - lv * sr, v = m[1] + lu * sr + lv * cr;
              const h = j < ds.length - 1 ? LEV + perfil(q, ds[j], a) : -0.6;
              const P = P3(u, v, h); fila.push([P[0], P[1], P[2], h, u, v, a]);
            }
            PT.push(fila);
          }
          const base = G.pos.length / 3, NJ = PT.length;
          for (let j = 0; j < NJ; j++) for (let i = 0; i < NA; i++) {
            const A = PT[j][(i + 1) % NA], B = PT[j][(i + NA - 1) % NA], C = PT[Math.min(NJ - 1, j + 1)][i], D = PT[Math.max(0, j - 1)][i];
            const e1 = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], e2 = [C[0] - D[0], C[1] - D[1], C[2] - D[2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            let nl = Math.hypot(nx, ny, nz); if (j === 0 || nl < 1e-9) { nx = 0; ny = 1; nz = 0; nl = 1; }
            if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const sh = sombra(nx / nl, ny / nl, nz / nl), P = PT[j][i], d = ds[j];
            const n1 = ruido(P[4], P[5], 6, 3), n2 = ruido(P[4] * 2.3, P[5] * 2.3, 3, 4);
            // la tierra: más clara arriba (gastada), más oscura en el pie, con vetas de erosión que bajan
            c.copy(cTierra).multiplyScalar(vm * (0.9 + 0.14 * n1) * (1.04 - 0.12 * s3((d - 0.55) / 0.45)) * (0.95 + 0.08 * Math.sin(P[6] * 9 + n2 * 4) * s3((d - m[6]) / 0.3)));
            const col = c.clone().multiplyScalar(sh);
            const des = cAcento.clone().multiplyScalar((0.62 + 0.5 * sh) * (0.94 + 0.08 * n1) * (noche ? 1.35 : 1));
            vtx(P, col, des, q);
          }
          for (let j = 0; j < NJ - 1; j++) for (let i = 0; i < NA; i++) {
            const a = base + j * NA + i, b = base + j * NA + (i + 1) % NA, d2 = base + (j + 1) * NA + i, e = base + (j + 1) * NA + (i + 1) % NA;
            G.idx.push(a, d2, e, a, e, b);
          }
          // el anillo de luz en el pie (de 1.0 a 1.45 del pie, a 0.25 m del suelo)
          const qa = AN.pos.length / 3;
          for (let i = 0; i < NA; i++) for (const [R, rr] of [[1.0, 0], [1.45, 1]]) {
            const a = TAU * i / NA, RR = R * pie(q, a), lu = Math.cos(a) * RR * m[2] + Math.cos(a) * rr * 2, lv = Math.sin(a) * RR * m[3] + Math.sin(a) * rr * 2;
            const P = P3(m[0] + lu * cr - lv * sr, m[1] + lu * sr + lv * cr, LEV + 0.25);
            AN.pos.push(P[0], P[1], P[2]); AN.ai.push(q); AN.ar.push(rr);
          }
          for (let i = 0; i < NA; i++) { const a = qa + i * 2, b = qa + ((i + 1) % NA) * 2; AN.idx.push(a, a + 1, b + 1, a, b + 1, b); }
        });
        const mLom = matLomas();
        const lomas = new THREE.Mesh(geoDe(G, [["aDes", G.des, 3], ["aI", G.ai, 1]]), mLom);
        lomas.frustumCulled = false; lomas.renderOrder = 2; scene.add(lomas);
        const mAn = matAnillo();
        const anillo = new THREE.Mesh(geoDe(AN, [["aI", AN.ai, 1], ["aR", AN.ar, 1]]), mAn);
        anillo.frustumCulled = false; anillo.renderOrder = 7; scene.add(anillo);

        // ================= senderos de piedras, bancas, faroles, cerca, portón y caseta
        const piso = malla.nueva(), solido = malla.nueva(), vid = malla.nueva();
        const LUCES = [], CHARCOS = [];
        const cara = (acc, P, col, ref) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        // una caja en (u, v), de lu × lv, girada `ro` (rad, en el plano local), de h0 a h1 sobre el suelo en su centro
        const caja = (acc, u, v, lu, lv, h0, h1, ro, col, tope) => {
          const b = suelo(u, v), cr = Math.cos(ro), sr = Math.sin(ro), K = [];
          for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const du = a * lu / 2, dv = d * lv / 2; K.push([u + du * cr - dv * sr, v + du * sr + dv * cr]); }
          const E = (k, h) => P3(K[k][0], K[k][1], h, b), C = P3(u, v, (h0 + h1) / 2, b);
          for (let k = 0; k < 4; k++) {
            const k2 = (k + 1) % 4, F = [E(k, h0), E(k2, h0), E(k2, h1), E(k, h1)];
            cara(acc, F, col, [0, 1, 2].map((j) => (F[0][j] + F[1][j] + F[2][j] + F[3][j]) / 4 - C[j]));
          }
          cara(acc, [E(0, h1), E(1, h1), E(2, h1), E(3, h1)], tope || col, [0, 1, 0]);
        };
        // una cinta a lo largo de una polilínea (u, v) densa: piedras de varios tonos y su orilla
        const cinta = (pts, ancho, k0) => {
          for (let k = 0; k < pts.length - 1; k++) {
            const [u0, v0] = pts[k], [u1, v1] = pts[k + 1], L = Math.hypot(u1 - u0, v1 - v0) || 1, nu = -(v1 - v0) / L, nv = (u1 - u0) / L;
            const tone = cPiedra.clone().multiplyScalar(0.84 + 0.24 * hz(k0 + k, 70)), sh = sombra(0, 1, 0);
            for (const [w0, w1, col, h] of [[-ancho / 2, ancho / 2, tone, LEV + 0.12], [-ancho / 2 - 0.35, -ancho / 2, cOrilla, LEV + 0.16], [ancho / 2, ancho / 2 + 0.35, cOrilla, LEV + 0.16]]) {
              const q = piso.pos.length / 3;
              for (const [uu, vv] of [[u0 + nu * w0, v0 + nv * w0], [u1 + nu * w0, v1 + nv * w0], [u1 + nu * w1, v1 + nv * w1], [u0 + nu * w1, v0 + nv * w1]]) {
                const P = P3(uu, vv, h + 0.32 * enPlaza(uu, vv)); piso.pos.push(P[0], P[1], P[2]); piso.col.push(col.r * sh, col.g * sh, col.b * sh);
              }
              piso.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
          }
        };
        const densa = (A, paso) => { const o = []; for (let k = 0; k < A.length - 1; k++) { const [a, b] = [A[k], A[k + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / paso)); for (let i = 0; i < n; i++) o.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); } o.push(A[A.length - 1]); return o; };
        // el perimetral (esquinas redondeadas) y el central
        const IN = 8, RC = 12, LOOP = [];
        { const cu = HU - IN - RC, cv = HV - IN - RC;
          for (const [ox, oy, a0] of [[cu, -cv, -Math.PI / 2], [cu, cv, 0], [-cu, cv, Math.PI / 2], [-cu, -cv, Math.PI]])
            for (let k = 0; k <= 8; k++) { const a = a0 + (Math.PI / 2) * k / 8; LOOP.push([ox + RC * Math.cos(a), oy + RC * Math.sin(a)]); }
          LOOP.push(LOOP[0]); }
        const LOOPD = densa(LOOP, 1.6), CENT = densa([[-HU, 0], [HU - IN, 0]], 1.6);
        const RAMAS = PLZ.map((z) => densa([[z[0], 0], [z[0], z[1] - Math.sign(z[1]) * z[3] * 0.5]], 1.6));
        const acum = (A) => { const s = [0]; for (let k = 1; k < A.length; k++) s.push(s[k - 1] + Math.hypot(A[k][0] - A[k - 1][0], A[k][1] - A[k - 1][1])); return s; };
        const SL = acum(LOOPD), SC = acum(CENT);
        if (p.senderos) {
          cinta(LOOPD, 2.6, 0); cinta(CENT, 3.6, 5000); RAMAS.forEach((R, i) => cinta(R, 2.4, 9000 + i * 500));
          // bancas a lo largo del central (asiento, respaldo y patas) y faroles del otro lado
          for (let u = -HU + 22, k = 0; u < HU - 20; u += 30, k++) {
            const s = k % 2 ? 1 : -1, vb = s * 3.3;
            caja(solido, u, vb, 1.9, 0.5, 0.42, 0.5, 0, cMadera); caja(solido, u, vb + s * 0.25, 1.9, 0.08, 0.5, 0.95, 0, cMadera.clone().multiplyScalar(0.9));
            for (const du of [-0.8, 0.8]) caja(solido, u + du, vb, 0.1, 0.45, 0, 0.42, 0, cPoste);
          }
          const farol = (u, v) => {
            caja(solido, u, v, 0.4, 0.4, 0, 0.35, 0, cPilar); caja(solido, u, v, 0.14, 0.14, 0.35, 4.2, 0, cPoste);
            caja(solido, u, v, 0.55, 0.55, 4.2, 4.45, 0, cPoste, noche ? cLuz : cPoste);
            const P = P3(u, v, 4.1); LUCES.push(P); CHARCOS.push([u, v, 7]);
          };
          for (let u = -HU + 14, k = 0; u < HU - 12; u += 34, k++) farol(u, k % 2 ? -2.7 : 2.7);
          for (let k = 0; k < LOOPD.length - 1; k += 26) { const [u, v] = LOOPD[k], [u2, v2] = LOOPD[k + 1], L = Math.hypot(u2 - u, v2 - v) || 1; farol(u - (v2 - v) / L * 2.1, v + (u2 - u) / L * 2.1); }
        }
        if (p.cerca) {
          // postes cada 3 m, tres largueros; el portón (−u, |v| < 4.5) abierto hacia adentro, con sus pilares
          const tramo = (u0, v0, u1, v1) => {
            const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 3)), ro = Math.atan2(v1 - v0, u1 - u0);
            for (let k = 0; k <= n; k++) caja(solido, u0 + (u1 - u0) * k / n, v0 + (v1 - v0) * k / n, 0.12, 0.12, 0, 2.1, 0, cPoste);
            for (let k = 0; k < n; k++) {
              const um = u0 + (u1 - u0) * (k + 0.5) / n, vm = v0 + (v1 - v0) * (k + 0.5) / n;
              for (const h of [0.25, 1.15, 2.0]) caja(solido, um, vm, L / n, 0.05, h, h + 0.07, ro, cPoste);
            }
          };
          tramo(-HU, -HV, HU, -HV); tramo(HU, -HV, HU, HV); tramo(HU, HV, -HU, HV);
          tramo(-HU, HV, -HU, 4.6); tramo(-HU, -4.6, -HU, -HV);
          for (const s of [-1, 1]) {
            caja(solido, -HU, s * 4.6, 0.9, 0.9, 0, 2.7, 0, cPilar, cPilar.clone().multiplyScalar(1.08));
            caja(solido, -HU, s * 4.6, 1.1, 1.1, 2.7, 2.9, 0, cPilar.clone().multiplyScalar(0.9));
            const a = s * 1.2, lu = 4.1;                            // la hoja abierta hacia adentro
            caja(solido, -HU + Math.sin(Math.abs(a)) * lu / 2, s * (4.15 - Math.cos(a) * lu / 2), 0.07, lu, 0.12, 2.0, -a, cPoste);
          }
          // la caseta de la entrada (adentro, a la derecha del portón)
          const cu = -HU + 6, cv = -9.5;
          caja(solido, cu, cv, 3.6, 3.0, 0, 0.2, 0, cPilar); caja(solido, cu, cv, 3.2, 2.6, 0.2, 2.7, 0, cMuro);
          caja(solido, cu, cv, 4.0, 3.4, 2.7, 2.92, 0, cTecho, cTecho.clone().multiplyScalar(1.05));
          caja(vid, cu - 1.62, cv, 0.04, 1.4, 1.0, 1.9, 0, cVidrio); caja(vid, cu, cv + 1.32, 1.3, 0.04, 1.0, 1.9, 0, cVidrio);
          if (noche) { LUCES.push(P3(cu - 1.9, cv, 2.4)); CHARCOS.push([cu - 3, cv, 5]); }
        }
        malla.poner(piso, malla.material({ desfase: 2 }), 3);
        const mSol = malla.poner(solido, malla.material({ desfase: 1 }), 4);
        const mVid = vid.pos.length ? malla.poner(vid, malla.material({ desfase: 1 }), 4) : null;
        // de noche: el charco de luz de cada farol y los puntos de luz
        if (noche && CHARCOS.length) {
          const ch = malla.nueva();
          for (const [u, v, R] of CHARCOS) {
            const n = 22, q = ch.pos.length / 3, nuc = cLuz.clone().multiplyScalar(0.2), C = P3(u, v, LEV + 0.2);
            ch.pos.push(C[0], C[1], C[2]); ch.col.push(nuc.r, nuc.g, nuc.b);
            for (let i = 0; i < n; i++) { const a = TAU * i / n, P = P3(u + R * Math.cos(a), v + R * Math.sin(a), LEV + 0.2); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
          }
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 6; scene.add(mC);
        }
        let matP = null;
        if (noche && LUCES.length) {
          const gP = new THREE.BufferGeometry(); gP.setAttribute("position", new THREE.BufferAttribute(new Float32Array(LUCES.flat()), 3));
          matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(2.4 * uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0); }",
            fragmentShader: "uniform vec3 cA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
              " vec3 s = mix(cA * 12.92, 1.055 * pow(max(cA, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, cA)); float a = exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0); gl_FragColor = vec4(s * a, a); }" });
          const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        }

        // ================= árboles genéricos en el suelo del parque (nunca sobre las lomas, los senderos ni las plazas)
        const ARB = [];
        { const nT = Math.round(clamp(p.arboles, 0, 1) * 44);
          for (let k = 0; k < 900 && ARB.length < nT; k++) {
            const orilla = hz(k, 80) < 0.55;
            let u = (hz(k, 81) * 2 - 1) * (HU - 4), v = (hz(k, 82) * 2 - 1) * (HV - 4);
            if (orilla) { if (hz(k, 83) < 0.5) v = Math.sign(v || 1) * (HV - 3.5 - 2 * hz(k, 84)); else u = Math.sign(u || 1) * (HU - 3.5 - 2 * hz(k, 84)); }
            if (Math.abs(v) < 6 || enPlaza(u, v) > 0.05) continue;
            if (u < -HU + 14 && Math.abs(v) < 14) continue;                          // la entrada despejada
            let ok = true; for (let q = 0; q < NM && ok; q++) if (dLoma(q, u, v) < 1.3) ok = false;
            for (const [a, b] of ARB) if (Math.hypot(a - u, b - v) < 7) ok = false;
            if (ok && p.senderos) for (let i = 0; i < LOOPD.length; i += 2) if (Math.hypot(LOOPD[i][0] - u, LOOPD[i][1] - v) < 4) { ok = false; break; }
            if (ok) ARB.push([u, v, 0.85 + 0.4 * hz(k, 85), hz(k, 86) * TAU]);
          }
        }
        const flA = ARB.length ? ctx.flota("arbol", ARB.length, { tamano: 1, lev: LEV, orden: 5, semilla: p.semilla % 97 }) : null;

        // ================= los visitantes: caminan por el perimetral (en los dos sentidos) y el central; uno mira la loma mayor
        const NVis = clamp(p.visitantes | 0, 0, 12), VIS = [];
        for (let i = 0; i < NVis; i++) {
          const modo = !p.senderos ? "quieto" : i === 3 ? "mira" : i % 3 === 2 ? "central" : "loop";
          VIS.push({ modo, s0: hz(i, 90), sen: i % 2 ? -1 : 1, vel: 1.0 + 0.3 * hz(i, 91), lado: (hz(i, 92) - 0.5) * 1.4 });
        }
        const flP = NVis ? ctx.flota("persona", NVis, { tamano: 1.4, lev: LEV + 0.12, orden: 6, semilla: p.semilla % 991,
          color: (i) => camisas[(i + p.semilla) % camisas.length], pose: (i) => VIS[i].modo === "mira" || VIS[i].modo === "quieto" ? "de_pie" : "caminar" }) : null;
        const sobre = (A, S, s) => {           // (u, v, du, dv) en la polilínea A a la distancia s
          const L = S[S.length - 1]; s = ((s % L) + L) % L; let k = 1; while (k < S.length - 1 && S[k] < s) k++;
          const f = (s - S[k - 1]) / Math.max(1e-6, S[k] - S[k - 1]), a = A[k - 1], b = A[k], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / dl, (b[1] - a[1]) / dl];
        };
        const mayor = MONT.reduce((b, m, q) => (m[5] > MONT[b][5] ? q : b), 0);
        const est = { id: p.id, p, NM, MONT, mLom, mAn, mSol, mVid, matP, M, ux, uy, W, P3, flA, ARB, flP, VIS, LOOPD, SL, CENT, SC, sobre, noche, mayor, PLZ };
        MAQ.MONTICULOSPARQUE.piezas[p.id] = { mont: MONT, W, P3, Lu, Lv, k: () => est.K ? est.K.slice() : new Array(NM).fill(0) };
        return est;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
      for (const s of lista) {
        const p = s.p, b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        // el avance del encendido: la fase manda; si nadie la escribe, `encender_s` o `encendido`
        const escrita = typeof ctx.faseEscrita === "function" ? ctx.faseEscrita(s.id, "encender") : false;
        let f = clamp(+p.encendido || 0, 0, 1);
        if (escrita) f = clamp(+ctx.fase(s.id, "encender") || 0, 0, 1);
        else if (p.encender_s !== null && p.encender_s !== undefined) f = Math.max(f, clamp((t - p.encender_s) / Math.max(0.1, p.encender_dur), 0, 1));
        const kE = new Array(s.NM).fill(0);
        for (const e of ctx.cuadro.elementos[s.id] || []) {
          const k = clamp(e.k, 0, 1);
          if (e.i >= 0 && e.i < s.NM) kE[e.i] = Math.max(kE[e.i], k); else for (let q = 0; q < s.NM; q++) kE[q] = Math.max(kE[q], k);
        }
        const SP = 1.6, span = Math.max(1, s.NM - 1 + SP), K = [], uK = s.mLom.uniforms.uKM.value, uP = s.mLom.uniforms.uPM.value;
        for (let q = 0; q < s.NM; q++) {
          const kq = s3((f * span - q) / SP), k = Math.max(kq, kE[q], clamp(kb, 0, 1));
          K.push(k); uK[q] = k; uP[q] = Math.sin(Math.PI * s3((f * span - q) / SP)) * (kq > 0 && kq < 1 ? 1 : 0) + 0.5 * Math.sin(Math.PI * kE[q]);
        }
        s.K = K;
        const aK = s.mAn.uniforms.uKM.value, aP = s.mAn.uniforms.uPM.value;
        for (let q = 0; q < s.NM; q++) { aK[q] = uK[q]; aP[q] = uP[q]; }
        s.mLom.uniforms.uBrillo.value = 1 + 0.3 * kb;
        if (s.mSol.material.uniforms && s.mSol.material.uniforms.uBrillo) s.mSol.material.uniforms.uBrillo.value = 1 + 0.2 * kb;
        if (s.matP) s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // los árboles (quietos)
        if (s.flA) { s.ARB.forEach(([u, v, k, a], i) => { const [x, y] = s.W(u, v); s.flA.poner(i, x, y, Math.cos(a), Math.sin(a), k, 0, 0); }); s.flA.listo(); }
        // los visitantes: de día caminan; de noche el parque está cerrado
        if (s.flP) {
          s.VIS.forEach((o, i) => {
            let u, v, du = 1, dv = 0, vel = 0, k = s.noche ? 0 : 1;
            if (o.modo === "loop") {
              const L = s.SL[s.SL.length - 1], q = s.sobre(s.LOOPD, s.SL, o.s0 * L + o.sen * o.vel * t);
              u = q[0] - q[3] * o.lado * 0.6; v = q[1] + q[2] * o.lado * 0.6; du = q[2] * o.sen; dv = q[3] * o.sen; vel = o.vel;
            } else if (o.modo === "central") {
              const L = s.SC[s.SC.length - 1], ss = ((o.s0 * 2 * L + o.vel * t) % (2 * L) + 2 * L) % (2 * L), ida = ss < L;
              const q = s.sobre(s.CENT, s.SC, ida ? ss : 2 * L - ss);
              u = q[0]; v = q[1] + o.lado; du = ida ? 1 : -1; dv = 0; vel = o.vel;
            } else {
              const m = s.MONT[s.mayor], z = s.PLZ[0] || [m[0] - 30, m[1]];
              u = o.modo === "mira" ? z[0] + 4 : -p.Lu / 2 + 10; v = o.modo === "mira" ? z[1] + 2 : 3;
              const L = Math.hypot(m[0] - u, m[1] - v) || 1; du = (m[0] - u) / L; dv = (m[1] - v) / L;
            }
            const [x, y] = s.W(u, v);
            s.flP.poner(i, x, y, du * s.ux - dv * s.uy, du * s.uy + dv * s.ux, k, 0, vel);
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
