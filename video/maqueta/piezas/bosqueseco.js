// Pieza «bosqueseco» (ficha: bosqueseco.json; reglas: scripts/maqueta_tipos/bosqueseco.py): un cuadro de bosque seco de
// tierras bajas visto de cerca (`tamano` × `tamano` m, plano). Genérico (ninguna especie ni altura es un dato): árboles
// bajos y dispersos de tronco corto y torcido que se abre en ramas, copa rala; muchos sin hoja (la parte con hoja la da
// `hojas`; los que la van perdiendo, más amarillos); arbustos de varios tallos, hojarasca seca sobre suelo claro, piedras y
// matas de zacate seco. Un camino de tierra con sus rodadas lo cruza a lo largo de `rumbo` y, del lado derecho (rumbo − 90),
// un lindero de postes torcidos y tres hilos de alambre separa el bosque de una franja de potrero donde pasta el ganado
// (vaca de la biblioteca; nunca dentro del bosque). La racha (parámetro `racha` o fase «racha», que manda si llega) sacude
// las copas a favor del viento, tira hojas que caen girando y quedan en el suelo, y levanta polvo del camino (kit
// particulas). De noche no hay luces (no hay nada que las tenga). Todo se arma una vez; cada cuadro solo fija uniformes,
// el polvo y el ganado. Seek puro.
(function (MAQ) {
  const LEV_M = 0.06, VC_K = -0.22, A_K = 0.03, ANCHO = 4.0, LIND = 1.6, U_ARBOL = -0.15, D_ARBOL = 6.0;   // los de bosqueseco.py
  MAQ.BOSQUESECO = MAQ.BOSQUESECO || { piezas: {} };
  MAQ.PIEZAS.bosqueseco = {
    orden: 6,
    armar(ctx, piezas) {
      const { THREE, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, uComun, GLSL_COMUN } = ctx;
      const oscura = ES.modo === 1, dia = !!ES.dia, TAU = 2 * Math.PI, M = metros(1);
      const liso = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
      // ---- materiales: color por vértice (luz horneada) que se mece con el viento según aMece (0 en la base); con la
      // racha (uR) el viento empuja a favor (uDir) y la sacudida se hace más rápida
      const VMECE = " vec4 w = modelMatrix * vec4(P, 1.0); float f = aMece * uMece;" +
        " float ola = sin(uT * 0.8 + w.x * 0.07 + w.z * 0.05) + 0.4 * sin(uT * 2.1 + w.z * 0.19);" +
        " float sac = sin(uT * 3.3 + w.x * 0.21 + w.z * 0.13) + 0.5 * sin(uT * 5.7 + w.z * 0.37 + w.x * 0.11);" +
        " float emp = uR * (0.75 + 0.25 * sin(uT * 1.3 + w.x * 0.05));" +
        " w.x += f * (ola * (1.0 + uR) + sac * uR * 0.9) + f * emp * 1.6 * uDir.x;" +
        " w.z += f * 0.6 * (sin(uT * 0.95 + w.x * 0.06 + 1.3) + sac * uR * 0.8) + f * emp * 1.6 * uDir.y;" +
        " vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
      const FRAG = "uniform float uBrillo; varying vec3 vCol, vPos;" +
        "void main(){ vec3 c = vCol * uBrillo; gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }";
      const uViento = () => ({ uR: { value: 0 }, uDir: { value: new THREE.Vector2(1, 0) } });
      const matVeg = (mece, plano) => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), ...uViento(), uBrillo: { value: 1 }, uMece: { value: mece } }, side: THREE.DoubleSide,
        polygonOffset: !!plano, polygonOffsetFactor: plano ? -plano : 0, polygonOffsetUnits: plano ? -2 * plano : 0,
        vertexShader: "attribute vec3 color; attribute float aMece; uniform float uT, uMece, uR; uniform vec2 uDir; varying vec3 vCol, vPos;" +
          "void main(){ vCol = color; vec3 P = position;" + VMECE,
        fragmentShader: GLSL_COMUN + FRAG });
      // las hojas que caen: un cuadrito por hoja; dónde está sale de uT (ciclo propio de cada hoja): cae girando desde su
      // copa, la racha la lleva a favor del viento, queda en el suelo y se apaga. Se ven las que tienen turno < uCae.
      const matCae = () => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), ...uViento(), uBrillo: { value: 1 }, uCae: { value: 0 }, uM: { value: M } }, side: THREE.DoubleSide,
        vertexShader: "attribute vec3 color, aO; attribute vec4 aD; attribute float aK; uniform float uT, uR, uCae, uM; uniform vec2 uDir; varying vec3 vCol, vPos;" +
          "void main(){ vCol = color; float k = clamp((uCae - aK) * 18.0, 0.0, 1.0);" +
          " float u = fract(uT / aD.y + aD.x), fa = clamp(u / 0.7, 0.0, 1.0), h0 = max(0.0, aO.y - aD.w);" +
          " vec3 c = aO; c.y = aO.y - h0 * (0.35 * fa * fa + 0.65 * fa) + 0.02 * uM;" +
          " float vuela = 1.0 - step(0.999, fa), ph = aD.x * 40.0;" +
          " c.xz += uDir * aD.z * uM * fa * (0.35 + 1.4 * uR) + vec2(sin(uT * 2.3 + ph), cos(uT * 1.9 + ph)) * 0.5 * uM * vuela * fa;" +
          " float vida = (1.0 - smoothstep(0.86, 1.0, u)) * min(1.0, u * 25.0) * k;" +
          " float g = aD.x * 20.0 + uT * (2.0 + 3.0 * aD.x) * vuela, cg = cos(g), sg = sin(g);" +
          " vec3 q = vec3(position.x * cg - position.z * sg, 0.0, position.x * sg + position.z * cg);" +
          " float b = vuela * sin(uT * 4.1 + ph) * 1.1, cb = cos(b), sb = sin(b); q = vec3(q.x, q.z * sb, q.z * cb);" +
          " vec4 w = modelMatrix * vec4(c + q * vida, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: GLSL_COMUN + FRAG });
      const nuevo = () => ({ pos: [], col: [], mec: [], idx: [] });
      const poner = (a, mat, orden) => {
        if (!a.idx.length) return null;
        const g = new THREE.BufferGeometry(), n = a.pos.length / 3;
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(a.pos), 3));
        g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(a.col), 3));
        if (a.mec) g.setAttribute("aMece", new THREE.BufferAttribute(new Float32Array(a.mec), 1));
        if (a.O) {
          g.setAttribute("aO", new THREE.BufferAttribute(new Float32Array(a.O), 3));
          g.setAttribute("aD", new THREE.BufferAttribute(new Float32Array(a.D), 4));
          g.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(a.K), 1));
        }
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
          const f = 0.78 + 0.44 * hash(sem, 200 + vIco[k]), x = ico[i] * sx * f, y = ico[i + 1] * sy * f, z = ico[i + 2] * sz * f;
          v.push(cx + x * cr - z * sr, cy + y, cz + x * sr + z * cr, ico[i + 1]);
        }
        for (let i = 0, k = 0; i < v.length; i += 12, k++) {
          const e1 = [v[i + 4] - v[i], v[i + 5] - v[i + 1], v[i + 6] - v[i + 2]], e2 = [v[i + 8] - v[i], v[i + 9] - v[i + 1], v[i + 10] - v[i + 2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          c.copy(col).multiplyScalar(sombra(nx, ny, nz) * (0.8 + 0.4 * hash(sem, 300 + k)) * (1 + (aclara || 0) * Math.max(0, ny)));
          const q = a.pos.length / 3;
          for (let j = 0; j < 12; j += 4) vert(a, v[i + j], v[i + j + 1], v[i + j + 2], c, m0 + (m1 - m0) * (v[i + j + 3] * 0.5 + 0.5));
          a.idx.push(q, q + 1, q + 2);
        }
      };
      // un cilindro (tronco, rama, poste) de P0 a P1 con radios r0 → r1; col0 → col1 a lo largo; m0 → m1 de mecerse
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
      // una hoja de zacate: de (x, y, z) hacia az, sube con a0 y se dobla con `cae`
      const brizna = (a, x, y, z, az, L, w, a0, cae, col, m0, m1) => {
        const ca = Math.cos(az), sa = Math.sin(az), px = -sa, pz = ca; let prev = null;
        for (let s = 0; s <= 3; s++) {
          const t = s / 3, d = L * t * Math.cos(a0) + L * 0.3 * cae * t * t, h = L * (Math.sin(a0) * t - cae * 0.5 * t * t), ww = w * (1 - t * 0.9);
          c.copy(col).multiplyScalar(0.72 + 0.4 * t);
          const i0 = vert(a, x + ca * d + px * ww, y + h, z + sa * d + pz * ww, c, m0 + (m1 - m0) * t), i1 = vert(a, x + ca * d - px * ww, y + h, z + sa * d - pz * ww, c, m0 + (m1 - m0) * t);
          if (prev) a.idx.push(prev[0], prev[1], i1, prev[0], i1, i0);
          prev = [i0, i1];
        }
      };
      // un cuadrito plano en el suelo (una hoja seca de la hojarasca), girado rot
      const hojita = (a, x, y, z, s, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), q = a.pos.length / 3;
        for (const [dx, dz] of [[-1, -0.45], [1, -0.45], [1, 0.45], [-1, 0.45]]) vert(a, x + (dx * cr - dz * sr) * s, y, z + (dx * sr + dz * cr) * s, col, 0);
        a.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };

      // ---- colores (de ctx.tonos y ctx.COL)
      const cSuelo = lin(COL.tierra_alta).lerp(tonos.arena, 0.45).multiplyScalar(oscura ? 0.75 : 1.0);         // tierra clara
      const cSuelo2 = lin(COL.tierra_media).lerp(tonos.arena, 0.35).multiplyScalar(oscura ? 0.7 : 0.92);
      const cHojarasca = lin(COL.tierra_media).lerp(tonos.linea, 0.25).multiplyScalar(oscura ? 0.7 : 0.82);
      const cCamino = tonos.arena.clone().lerp(lin(COL.luz), 0.15).multiplyScalar(oscura ? 0.95 : 1.15);
      const cRodada = lin(COL.tierra_media).lerp(tonos.linea, 0.15).multiplyScalar(oscura ? 0.55 : 0.62);
      const cZacate = tonos.arena.clone().lerp(tonos.medio, 0.25).multiplyScalar(oscura ? 1.0 : 1.02);
      const cZacate2 = tonos.arena.clone().lerp(lin(COL.tierra_media), 0.4).multiplyScalar(oscura ? 0.9 : 0.9);
      const cCorteza = tonos.linea.clone().lerp(tonos.muro, 0.55).lerp(lin(COL.tierra_media), 0.2).multiplyScalar(oscura ? 1.25 : 0.95);   // corteza gris clara
      const cCorteza2 = tonos.linea.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(oscura ? 1.1 : 0.8);
      const cRamita = cCorteza.clone().lerp(lin(COL.tierra_media), 0.35);
      const cVerde = tonos.verde.clone().lerp(tonos.medio, 0.25).multiplyScalar(oscura ? 1.25 : 0.85);          // verde olivo, seco
      const cAmarillo = tonos.medio.clone().lerp(tonos.arena, 0.35).multiplyScalar(oscura ? 1.1 : 0.95);         // la hoja que se va
      const cSeca = lin(COL.tierra_media).lerp(tonos.medio, 0.3).multiplyScalar(oscura ? 0.95 : 0.9);
      const cPiedra = tonos.muro.clone().lerp(tonos.linea, 0.25).lerp(tonos.arena, 0.2).multiplyScalar(oscura ? 1.1 : 0.95);
      const cPoste = cCorteza2.clone().lerp(lin(COL.tierra_media), 0.3);
      const cAlambre = tonos.linea.clone().lerp(tonos.muro, 0.4).multiplyScalar(oscura ? 1.4 : 0.55);
      const cPotrero = tonos.arena.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscura ? 0.8 : 0.98);

      return piezas.map((p, np) => {
        const T = p.tamano_m, half = T / 2, sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), ph = p.semilla * 2.399963;
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const Y = (u, v) => { const [x, y] = W(u, v); return ctx.suelo(x, y) + LEV_M * M; };
        const P3 = (u, v, h) => { const [x, y] = W(u, v); return [x, Y(u, v) + h * M, -y]; };
        const dirT = (du, dv) => { const dx = du * ux - dv * uy, dy = du * uy + dv * ux; return [dx, -dy]; };   // local → three (x, z)
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // ---- la disposición (la misma de bosqueseco.py)
        const eje = (u) => VC_K * T + A_K * T * Math.sin(TAU * 0.8 * u / T + ph);
        const vLin = (u) => eje(u) - (ANCHO / 2 + LIND);
        const enCamino = (u, v, m) => p.camino && Math.abs(v - eje(u)) < ANCHO / 2 + (m || 0);
        const enPotrero = (u, v, m) => v < vLin(u) - (m || 0);
        const enBosque = (u, v, m) => v > (p.camino ? eje(u) + ANCHO / 2 : vLin(u)) + (m || 0);
        const UH = half + 0.25 * T, VH = half + 0.45 * T, V0 = half + 0.15 * T, LU = 2 * UH, LV = VH + V0;   // el cuadro y el monte que sigue a los lados y al fondo
        const dentro = (u, v, m) => Math.abs(u) < UH - m && v > -V0 + m && v < VH - m;
        const azar = (q, m) => [(hash(q + sem, 1) - 0.5) * (LU - 2 * m), -V0 + m + hash(q + sem, 2) * (LV - 2 * m)];
        const AU = U_ARBOL * T, AV = eje(AU) + ANCHO / 2 + D_ARBOL;

        const SUELO = nuevo(), LIT = nuevo(), FIJO = nuevo(), VEG = nuevo();
        const CAE = { pos: [], col: [], mec: null, idx: [], O: [], D: [], K: [] };
        const fuentes = [];                                 // de dónde caen hojas: [x, y, z (three), suelo]
        // ---- los árboles: posiciones (dispersos, fuera del camino, el lindero y el potrero)
        const arboles = [];
        const sp = 6.5, nu = Math.ceil(LU / sp), nv = Math.ceil(LV / sp);
        for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
          const q = a * 2003 + b + 17, u = -UH + (a + 0.05 + 0.9 * hz(q, 90)) * sp, v = -V0 + (b + 0.05 + 0.9 * hz(q, 91)) * sp;
          if (!dentro(u, v, 2.5) || !enBosque(u, v, 2.5) || hz(q, 92) > 0.5 || Math.hypot(u - AU, v - AV) < 6) continue;
          if (arboles.some((B) => Math.hypot(u - B.u, v - B.v) < 6)) continue;
          arboles.push({ u, v, H: 4.5 + 5.5 * hz(q, 93) * (0.5 + 0.5 * hz(q, 94)), q });
        }
        arboles.push({ u: AU, v: AV, H: 10.5, q: 880001, grande: true });
        // ---- el suelo: tierra clara con manchas; más hojarasca bajo los árboles; el potrero con zacate; el camino aparte
        const sombraArb = (u, v) => { let s = 0; for (const A of arboles) { const d = Math.hypot(u - A.u, v - A.v) / (A.H * 0.45); if (d < 1.2) s = Math.max(s, 1 - liso(0.4, 1.2, d)); } return s; };
        const g = Math.max(0.9, T / 110), NGu = Math.ceil(LU / g), NGv = Math.ceil(LV / g), sbS = sombra(0, 1, 0);
        const colSuelo = (um, vm) => {
          const n1 = ruido(um, vm, 7, 11), n2 = ruido(um, vm, 1.8, 12), sa = sombraArb(um, vm);
          c.copy(cSuelo).lerp(cSuelo2, 0.55 * liso(0.4, 0.85, n1)).lerp(cHojarasca, 0.75 * sa + 0.25 * liso(0.65, 0.95, n2));
          if (enPotrero(um, vm, -0.5)) c.lerp(cPotrero, 0.55 + 0.2 * n2);
          c.multiplyScalar(sbS * (0.88 + 0.2 * n2));
          return c;
        };
        for (let b = 0; b <= NGv; b++) for (let a = 0; a <= NGu; a++) {
          const u = -UH + a * LU / NGu, v = -V0 + b * LV / NGv, P = P3(u, v, 0);
          vert(SUELO, P[0], P[1], P[2], colSuelo(u, v), 0);
          if (a && b) { const i = b * (NGu + 1) + a; SUELO.idx.push(i - NGu - 2, i - NGu - 1, i, i - NGu - 2, i, i - 1); }
        }
        // el camino de tierra: una cinta a lo largo de u con bordes, dos rodadas y el lomo del medio con zacate
        if (p.camino) {
          const NU = Math.max(40, Math.round(LU / 1.0)), cortes = [-ANCHO / 2 - 0.5, -ANCHO / 2, -1.15, -0.95, -0.55, -0.35, 0.35, 0.55, 0.95, 1.15, ANCHO / 2, ANCHO / 2 + 0.5];
          const tono = (k) => (k === 0 || k === cortes.length - 2) ? 0.45 : (k === 2 || k === 8) ? -1 : (k === 4) ? 0.25 : 0;   // borde, rodada, lomo
          for (let i = 0; i < NU; i++) {
            const ua = -UH + LU * i / NU, ub = -UH + LU * (i + 1) / NU;
            for (let k = 0; k < cortes.length - 1; k++) {
              const tk = tono(k), n = hz(i * 31 + k, 150);
              if (tk < 0) c.copy(cRodada); else c.copy(cCamino).lerp(cZacate2, tk);
              c.multiplyScalar(sbS * (0.92 + 0.14 * n));
              const qa = LIT.pos.length / 3, A0 = P3(ua, eje(ua) + cortes[k], 0), A1 = P3(ua, eje(ua) + cortes[k + 1], 0), B1 = P3(ub, eje(ub) + cortes[k + 1], 0), B0 = P3(ub, eje(ub) + cortes[k], 0);
              for (const P of [A0, A1, B1, B0]) vert(LIT, P[0], P[1] + 0.015 * M, P[2], c, 0);
              LIT.idx.push(qa, qa + 1, qa + 2, qa, qa + 2, qa + 3);
            }
          }
          // piedritas sueltas en el camino y zacate en el lomo del medio
          for (let k = 0; k < Math.round(LU * 1.2); k++) {
            const q = 860000 + k * 7, u = (hz(q, 1) - 0.5) * (LU - 1), dv = (hz(q, 2) - 0.5) * (ANCHO - 0.6), [x, y, z] = P3(u, eje(u) + dv, 0);
            grumo(FIJO, x, y + 0.03 * M, z, 0.12 * M * (0.6 + hz(q, 3)), 0.06 * M, 0.1 * M, hz(q, 4) * TAU, cPiedra.clone().lerp(cCamino, 0.4), sem + q, 0, 0, 0.1);
          }
          for (let k = 0; k < Math.round(LU * 1.5); k++) {
            const q = 870000 + k * 5, u = (hz(q, 1) - 0.5) * (LU - 1), dv = (hz(q, 2) - 0.5) * 0.6, [x, y, z] = P3(u, eje(u) + dv, 0);
            for (let j = 0; j < 4; j++) brizna(VEG, x, y, z, hz(q, 3 + j) * TAU, 0.25 * M, 0.025 * M, 1.1, 0.8, cZacate2, 0, 0.12);
          }
        }
        // la hojarasca: hojas secas sueltas sobre el suelo, más bajo los árboles
        const NH = Math.round(LU * LV * 0.5);
        for (let k = 0; k < NH; k++) {
          const q = 700000 + k * 3; let u, v;
          if (k % 3 && arboles.length) {
            const A = arboles[Math.floor(hz(q, 1) * arboles.length) % arboles.length], a = hz(q, 2) * TAU, d = A.H * 0.55 * Math.sqrt(hz(q, 3));
            u = A.u + Math.cos(a) * d; v = A.v + Math.sin(a) * d;
          } else { [u, v] = azar(q + 9, 0.3); }
          if (!dentro(u, v, 0.3) || enCamino(u, v, -0.4)) continue;
          const [x, y, z] = P3(u, v, 0.02), m = hz(q, 6);
          c.copy(m < 0.45 ? cSeca : m < 0.8 ? cHojarasca : cAmarillo).multiplyScalar(sbS * (0.8 + 0.4 * hz(q, 7)));
          hojita(LIT, x, y, z, (0.07 + 0.06 * hz(q, 8)) * M, hz(q, 9) * TAU, c);
        }

        // ---- un árbol del bosque seco: tronco corto y torcido que se abre bajo en ramas; ramitas finas; copa rala (pocos
        // manojos chicos de hojas en las puntas); la parte con hoja y el tono los da `hojas`
        const arbol = (A) => {
          const { u, v, H, q } = A, [bx, by, bz] = P3(u, v, -0.15), rt = (0.11 + 0.012 * H) * (A.grande ? 1.5 : 1) * (0.85 + 0.3 * hz(q, 1)) * M;
          const tau = hz(q, 2), lf = clamp((p.hojas - tau * 0.8) / 0.3, 0, 1);         // la parte de su copa con hoja
          const cHoja = cVerde.clone().lerp(cAmarillo, clamp(0.65 - lf * 0.7 + 0.3 * (hz(q, 3) - 0.5), 0, 0.9));
          const cTr = cCorteza.clone().lerp(cCorteza2, 0.5 * hz(q, 4));
          // la forma: paraguas (fuste corto que se abre ancho), de varios tallos (se abre casi desde el suelo) o erguido
          const fo = A.grande ? 0 : hz(q, 15), forma = fo < 0.5 ? 0 : fo < 0.78 ? 1 : 2;
          // el fuste: corto, inclinado, con un codo
          const hT = H * (forma === 1 ? 0.07 + 0.05 * hz(q, 5) : forma === 2 ? 0.38 + 0.12 * hz(q, 5) : 0.22 + 0.14 * hz(q, 5)) * M, la = hz(q, 6) * TAU, inc = (0.1 + 0.18 * hz(q, 7)) * hT;
          const mx = bx + Math.cos(la) * inc * 0.4, my = by + hT * 0.5, mz = bz + Math.sin(la) * inc * 0.4;
          const fx = bx + Math.cos(la) * inc, fy = by + hT, fz = bz + Math.sin(la) * inc;
          tronco(FIJO, bx, by - 0.1 * M, bz, mx, my, mz, rt * 1.25, rt, cTr, cTr, 12, 0, 0);
          tronco(FIJO, mx, my, mz, fx, fy, fz, rt, rt * 0.85, cTr, cTr, 12, 0, 0.03);
          for (let k = 0; k < 3; k++) {                                            // el pie que se abre en raíces
            const az = hz(q, 8 + k) * TAU, ex = Math.cos(az) * rt * 2.6, ez = Math.sin(az) * rt * 2.6;
            tronco(FIJO, bx + ex, by - 0.05 * M, bz + ez, bx, by + 0.5 * M, bz, rt * 0.4, rt * 0.3, cTr, cTr, 6, 0, 0);
          }
          const nb = 3 + Math.floor(3 * hz(q, 12)) + (A.grande ? 1 : 0), Hc = H * M - hT;
          for (let k = 0; k < nb; k++) {
            const az = hz(q, 20 + k) * TAU * 0.35 + k * TAU / nb, el = forma === 0 ? 0.6 + 0.45 * hz(q, 30 + k) : forma === 1 ? 0.95 + 0.3 * hz(q, 30 + k) : 0.85 + 0.35 * hz(q, 30 + k), L = Hc * (0.62 + 0.3 * hz(q, 40 + k)) / Math.sin(el);
            const r0 = rt * (forma === 1 ? 0.8 : 0.55 + 0.15 * hz(q, 50 + k)), dx = Math.cos(el) * Math.cos(az), dy = Math.sin(el), dz = Math.cos(el) * Math.sin(az);
            // la rama madre con un codo a media altura (se tuerce un poco hacia afuera)
            const kx = fx + dx * L * 0.5 + Math.cos(az + 1.2) * L * 0.08, ky = fy + dy * L * 0.48, kz = fz + dz * L * 0.5 + Math.sin(az + 1.2) * L * 0.08;
            const ex = fx + dx * L + Math.cos(az) * L * 0.12, ey = fy + dy * L * 0.9, ez = fz + dz * L + Math.sin(az) * L * 0.12;
            tronco(VEG, fx, fy - 0.1 * M, fz, kx, ky, kz, r0, r0 * 0.7, cTr, cTr, 8, 0.03, 0.2);
            tronco(VEG, kx, ky, kz, ex, ey, ez, r0 * 0.7, r0 * 0.35, cTr, cRamita, 8, 0.2, 0.45);
            // ramitas: de la segunda mitad, abiertas y casi horizontales (la copa ancha y plana del bosque seco)
            const ns = 3 + Math.floor(2 * hz(q, 60 + k));
            for (let j = 0; j < ns; j++) {
              const f = 0.25 + 0.75 * j / Math.max(1, ns - 1), bxs = kx + (ex - kx) * f, bys = ky + (ey - ky) * f, bzs = kz + (ez - kz) * f;
              const az2 = az + (hz(q, 70 + k * 7 + j) - 0.5) * 2.6, el2 = 0.15 + 0.5 * hz(q, 80 + k * 7 + j), L2 = L * (0.32 + 0.25 * hz(q, 90 + k * 7 + j));
              const tx = bxs + Math.cos(el2) * Math.cos(az2) * L2, ty = bys + Math.sin(el2) * L2, tz = bzs + Math.cos(el2) * Math.sin(az2) * L2;
              tronco(VEG, bxs, bys, bzs, tx, ty, tz, r0 * 0.3, r0 * 0.1, cRamita, cRamita, 5, 0.4, 0.8);
              // ramillas de la punta (la silueta de escoba de un árbol pelón)
              for (let i = 0; i < 3; i++) {
                const a3 = az2 + (hz(q, 100 + k * 31 + j * 5 + i) - 0.5) * 2.2, L3 = L2 * (0.25 + 0.25 * hz(q, 110 + k * 31 + j * 5 + i));
                const sx = bxs + (tx - bxs) * (0.55 + 0.15 * i), sy = bys + (ty - bys) * (0.55 + 0.15 * i), sz = bzs + (tz - bzs) * (0.55 + 0.15 * i);
                tronco(VEG, sx, sy, sz, sx + Math.cos(a3) * L3, sy + L3 * (0.35 + 0.4 * hz(q, 120 + k * 31 + j * 5 + i)), sz + Math.sin(a3) * L3, r0 * 0.07, r0 * 0.03, cRamita, cRamita, 4, 0.7, 1);
              }
              // los manojos de hojas: chicos y separados (copa rala); los que faltan dejan la rama pelona
              const nm = 3 + Math.floor(3 * hz(q, 130 + k * 7 + j));
              for (let i = 0; i < nm; i++) {
                const ff = 0.55 + 0.45 * hz(q, 140 + k * 13 + j * 3 + i), mxx = bxs + (tx - bxs) * ff, myy = bys + (ty - bys) * ff + 0.25 * M, mzz = bzs + (tz - bzs) * ff;
                const turno = hz(q, 150 + k * 13 + j * 3 + i);
                fuentes.push([mxx, myy, mzz, by + 0.17 * M]);
                if (turno >= lf) continue;
                const R = (0.38 + 0.4 * hz(q, 160 + k * 13 + j * 3 + i)) * M * (A.grande ? 1.25 : 1);
                grumo(VEG, mxx, myy, mzz, R, R * 0.55, R * 0.9, hz(q, 170 + k * 13 + j) * TAU, cHoja.clone().multiplyScalar(0.85 + 0.3 * hz(q, 180 + k * 13 + j * 3 + i)), sem + q * 17 + k * 31 + j * 5 + i, 0.7, 1, dia ? 0.14 : 0.06);
              }
            }
          }
        };
        arboles.forEach(arbol);

        // ---- los arbustos: varios tallos finos desde el suelo; unos con manojos de hojas, otros pelones
        const NA = Math.round(LU * LV / 55);
        for (let k = 0; k < NA; k++) {
          const q = 600000 + k * 13, [u, v] = azar(q, 1.5);
          if (!enBosque(u, v, 1.2) || arboles.some((A) => Math.hypot(u - A.u, v - A.v) < 1.6)) continue;
          const [x, y, z] = P3(u, v, -0.05), Hs = (1.0 + 1.6 * hz(q, 3)) * M, lfa = clamp((p.hojas + 0.25 - hz(q, 4) * 0.6) / 0.45, 0, 1);
          const cH = cVerde.clone().lerp(cAmarillo, clamp(0.5 - 0.5 * lfa + 0.3 * (hz(q, 5) - 0.5), 0, 0.85)), ns = 4 + Math.floor(3 * hz(q, 6));
          for (let j = 0; j < ns; j++) {
            const a = hz(q, 10 + j) * TAU, s = 0.25 + 0.35 * hz(q, 20 + j), tx = x + Math.cos(a) * Hs * s, ty = y + Hs * (0.75 + 0.25 * hz(q, 30 + j)), tz = z + Math.sin(a) * Hs * s;
            tronco(VEG, x + Math.cos(a) * 0.05 * M, y, z + Math.sin(a) * 0.05 * M, tx, ty, tz, 0.035 * M, 0.012 * M, cRamita, cRamita, 5, 0, 0.6);
            if (hz(q, 40 + j) < lfa) grumo(VEG, tx, ty, tz, 0.35 * M, 0.25 * M, 0.32 * M, a, cH.clone().multiplyScalar(0.85 + 0.3 * hz(q, 50 + j)), sem + q + j, 0.5, 0.75, dia ? 0.12 : 0.05);
            else fuentes.push([tx, ty, tz, y + 0.07 * M]);
          }
        }
        // ---- piedras medio enterradas
        const NP = Math.round(LU * LV / 260);
        for (let k = 0; k < NP; k++) {
          const q = 610000 + k * 11, [u, v] = azar(q, 1);
          if (enCamino(u, v, 0.3) || Math.abs(v - vLin(u)) < 0.6) continue;
          const [x, y, z] = P3(u, v, 0), s = (0.25 + 0.55 * hz(q, 3) * hz(q, 4)) * M, col = cPiedra.clone().multiplyScalar(0.82 + 0.3 * hz(q, 5));
          grumo(FIJO, x, y + s * 0.15, z, s * (1.1 + 0.4 * hz(q, 6)), s * 0.6, s, hz(q, 7) * TAU, col, sem + q, 0, 0, 0.18);
          if (hz(q, 8) < 0.5) grumo(FIJO, x + s * 1.3, y, z + s * 0.5, s * 0.5, s * 0.3, s * 0.45, hz(q, 9) * TAU, col, sem + q + 1, 0, 0, 0.18);
        }
        // ---- matas de zacate seco: espesas en el potrero y a la orilla del camino, sueltas en el bosque
        const NZ = Math.round(LU * LV / 7);
        for (let k = 0; k < NZ; k++) {
          const q = 620000 + k * 7, [u, v] = azar(q, 0.5);
          if (enCamino(u, v, -0.1)) continue;
          const pot = enPotrero(u, v, 0.3), orilla = p.camino && Math.abs(Math.abs(v - eje(u)) - ANCHO / 2 - 0.4) < 0.7;
          if (!pot && !orilla && hz(q, 3) > 0.3) continue;
          const [x, y, z] = P3(u, v, 0), L = (pot ? 0.35 + 0.35 * hz(q, 4) : 0.3 + 0.5 * hz(q, 4)) * M, col = (hz(q, 5) < 0.6 ? cZacate : cZacate2).clone().multiplyScalar(0.85 + 0.3 * hz(q, 6));
          const nb = 5 + Math.floor(4 * hz(q, 7));
          for (let j = 0; j < nb; j++) brizna(VEG, x, y, z, j * TAU / nb + hz(q, 8) * TAU, L, 0.03 * M, 0.95 + 0.4 * hz(q, 9 + j), 0.9, col, 0, 0.35);
        }
        // ---- el lindero: postes torcidos cada ≈ 3 m y tres hilos de alambre con su comba; una grapa de púas cada tanto
        {
          const NUl = Math.ceil((LU - 1) / 3), postes = [];
          for (let i = 0; i <= NUl; i++) {
            const q = 630000 + i * 17, u = -UH + 0.5 + (LU - 1) * i / NUl + (i && i < NUl ? (hz(q, 1) - 0.5) * 0.6 : 0), v = vLin(u) + (hz(q, 2) - 0.5) * 0.25;
            const [x, y, z] = P3(u, v, -0.15), h = (1.35 + 0.25 * hz(q, 3)) * M, la = hz(q, 4) * TAU, inc = 0.06 * M * hz(q, 5);
            const top = [x + Math.cos(la) * inc, y + h, z + Math.sin(la) * inc];
            tronco(FIJO, x, y, z, top[0], top[1], top[2], 0.075 * M, 0.06 * M, cPoste.clone().multiplyScalar(0.85 + 0.3 * hz(q, 6)), cPoste, 7, 0, 0);
            if (hz(q, 7) < 0.4) { const a = hz(q, 8) * TAU; tronco(FIJO, top[0], top[1] - 0.15 * M, top[2], top[0] + Math.cos(a) * 0.25 * M, top[1] + 0.12 * M, top[2] + Math.sin(a) * 0.25 * M, 0.025 * M, 0.012 * M, cPoste, cPoste, 4, 0, 0); }   // un muñón de rama
            postes.push({ x, y, z, top });
          }
          for (let i = 0; i < postes.length - 1; i++) {
            const A = postes[i], B = postes[i + 1];
            for (const hy of [0.45, 0.85, 1.22]) {
              const N = 6, w = 0.022 * M; let prev = null;
              for (let s = 0; s <= N; s++) {
                const t = s / N, comba = 0.07 * M * 4 * t * (1 - t);
                const fa = hy * M / (A.top[1] - A.y), fb = hy * M / (B.top[1] - B.y);
                const ax = A.x + (A.top[0] - A.x) * fa, az = A.z + (A.top[2] - A.z) * fa, bx2 = B.x + (B.top[0] - B.x) * fb, bz2 = B.z + (B.top[2] - B.z) * fb;
                const xx = ax + (bx2 - ax) * t, zz = az + (bz2 - az) * t, yy = A.y + hy * M + (B.y - A.y) * t - comba;
                const i0 = vert(FIJO, xx, yy - w, zz, cAlambre, 0), i1 = vert(FIJO, xx, yy + w, zz, cAlambre, 0);
                if (prev) FIJO.idx.push(prev[0], prev[1], i1, prev[0], i1, i0);
                prev = [i0, i1];
                if (s > 0 && s < N && (s + i) % 2 === 0) grumo(FIJO, xx, yy, zz, 0.035 * M, 0.035 * M, 0.035 * M, s, cAlambre, sem + i * 7 + s, 0, 0, 0);   // la púa
              }
            }
          }
        }

        // ---- las hojas que caen (de las copas y de los arbustos; un ciclo propio cada una)
        const NL = Math.min(1400, Math.max(300, Math.round(LU * LV / 10)));
        for (let k = 0; k < NL && fuentes.length; k++) {
          const q = 640000 + k * 3, F = fuentes[Math.floor(hz(q, 1) * fuentes.length) % fuentes.length];
          const ox = F[0] + (hz(q, 2) - 0.5) * 1.2 * M, oy = F[1] + (hz(q, 3) - 0.3) * 0.6 * M, oz = F[2] + (hz(q, 4) - 0.5) * 1.2 * M, s = (0.1 + 0.06 * hz(q, 5)) * M;
          const m = hz(q, 6); c.copy(m < 0.5 ? cAmarillo : m < 0.8 ? cSeca : cVerde.clone().lerp(cAmarillo, 0.6)).multiplyScalar(0.9 + 0.25 * hz(q, 7));
          const d = [hz(q, 8), 3.5 + 4 * hz(q, 9), 4 + 6 * hz(q, 10), F[3]], kk = hz(q, 11) * 0.999, base = CAE.pos.length / 3;
          for (const [dx, dz] of [[-1, -0.5], [1, -0.5], [1, 0.5], [-1, 0.5]]) {
            CAE.pos.push(dx * s, 0, dz * s); CAE.col.push(c.r, c.g, c.b); CAE.O.push(ox, oy, oz); CAE.D.push(d[0], d[1], d[2], d[3]); CAE.K.push(kk);
          }
          CAE.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }

        const mSuelo = matVeg(0), mLit = matVeg(0, 2), mFijo = matVeg(M * 0.04), mVeg = matVeg(M * 0.32), mCae = matCae();
        poner(SUELO, mSuelo, 2); poner(LIT, mLit, 3); poner(FIJO, mFijo, 3); poner(VEG, mVeg, 3);
        const cae = poner(CAE, mCae, 4);
        const mats = [mSuelo, mLit, mFijo, mVeg, mCae];
        // el viento corre a lo ancho del cuadro, del potrero hacia el bosque y un poco a lo largo (en three: x, z)
        const dv3 = dirT(0.45, 0.89), dl = Math.hypot(dv3[0], dv3[1]) || 1;
        for (const m of mats) m.uniforms.uDir.value.set(dv3[0] / dl, dv3[1] / dl);

        // ---- el polvo que la racha levanta del camino (kit particulas)
        const polvo = p.camino && MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 160, "polvo") : null;
        const nubes = [];
        for (let k = 0; k < 4; k++) {
          const u = (-0.35 + 0.7 * k / 3 + 0.08 * (hz(k, 190) - 0.5)) * T, [x, y] = W(u, eje(u));
          nubes.push({ x, y, per: 3.2 + 1.4 * hz(k, 191), off: hz(k, 192) * 5, sem: k + 1 });
        }
        // ---- el ganado: en la franja de potrero, pasta y a ratos camina un trecho alrededor de su sitio
        const vPotC = (u) => (-half + 1 + vLin(u) - 1) / 2, wPot = (u) => vLin(u) - 1 - (-half + 1);
        const NGa = MAQ.OBJETOS.vaca ? clamp(p.ganado | 0, 0, 6) : 0, VA = [];
        for (let i = 0; i < NGa; i++) {
          const u = (-0.2 + 0.4 * (i + 0.5) / NGa + 0.06 * (hz(i, 200) - 0.5)) * T, rr = clamp(wPot(u) / 2 - 1.8, 0.8, 4.5);
          VA.push({ u, v: vPotC(u) + (hz(i, 201) - 0.5) * Math.max(0, wPot(u) / 2 - rr - 1.4), r: rr, a0: TAU * hz(i, 202), per: 14 + 9 * hz(i, 203), off: hz(i, 204), dur: 3 + 3 * hz(i, 205), dir: hz(i, 206) < 0.5 ? 1 : -1, vel: 0.6 });
        }
        const andando = (C, t) => { const f = ((t / C.per + C.off) % 1 + 1) % 1; return f < C.dur / C.per; };
        const trecho = (C, t) => { const x = t / C.per + C.off, n = Math.floor(x), f = x - n, w = C.dur / C.per; return C.vel * C.per * (n * w + Math.min(f, w)); };
        const flV = NGa ? ctx.flota("vaca", NGa, { tamano: 1, lev: LEV_M, orden: 5, semilla: (p.semilla * 13 + np) % 991, pieza: p.id,
          pose: (i, t) => (andando(VA[i], t) ? "caminar" : "comer") }) : null;

        MAQ.BOSQUESECO.piezas[p.id] = { eje, lindero: vLin, W };
        return { id: p.id, p, mats, mCae, cae, polvo, nubes, VA, flV, andando, trecho, W };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const S of lista) {
        const p = S.p, fr = ctx.fase(S.id, "racha"), R = fr > 0 ? clamp(fr, 0, 1) : clamp(p.racha || 0, 0, 1);
        const br = ctx.cuadro.brillo[S.id], kb = br ? clamp((br - 1) / 0.9, 0, 1.2) : 0;
        for (const m of S.mats) { m.uniforms.uR.value = R; m.uniforms.uBrillo.value = 1 + 0.25 * kb; }
        // las hojas que caen: unas pocas siempre (época seca), muchas con la racha
        S.mCae.uniforms.uCae.value = 0.08 + 0.92 * R;
        if (S.cae) S.cae.visible = true;
        // el polvo del camino: ráfagas que se repiten (tr = función de t), tanto como sople la racha
        if (S.polvo) {
          S.polvo.limpiar();
          if (R > 0.02) for (const N of S.nubes) {
            const tr = ((t + N.off) % N.per + N.per) % N.per;
            S.polvo.rafaga(tr, { x: N.x, y: N.y, lev: 0.1, radio_m: 2.2 + 1.6 * R, alto_m: 1.2 + 1.5 * R, dur: N.per, cuantas: 30, semilla: N.sem, k: R * (ctx.ES.noche ? 0.1 : 0.75) });
          }
          S.polvo.listo();
        }
        // el ganado
        if (S.flV) {
          S.VA.forEach((C, i) => {
            const a = C.a0 + C.dir * S.trecho(C, t) / C.r, u = C.u + C.r * Math.cos(a), v = C.v + C.r * Math.sin(a);
            const du = -Math.sin(a) * C.dir, dv = Math.cos(a) * C.dir, r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
            const [x, y] = S.W(u, v);
            S.flV.poner(i, x, y, du * ux - dv * uy, du * uy + dv * ux, 1, 0, S.andando(C, t) ? C.vel : 0);
          });
          S.flV.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
