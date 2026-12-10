// Pieza «coberturaceldas» (ficha: coberturaceldas.json; reglas: scripts/maqueta_tipos/coberturaceldas.py): una serie anual
// de cobertura por celdas dentro del contorno de un área. El contorno va como línea fina sobre el relieve; dentro, una celda
// plana pegada al suelo que se ve por cada celda del archivo, que brilla en el tono (acento o verde) según su cobertura del
// año base. El año corre de `anio` a `anio_fin` entre `corre_desde` y `corre_hasta` (en escalones de un año): al llegar el
// año de una pérdida, esa parte de la celda se apaga hasta un tono oscuro tenue, con un destello breve.
// «resaltar» por su id: las celdas brillan más y el contorno se engruesa. Sin texto: el año va en la capa 2D.
// Seek puro: el año, lo apagado y el destello salen de t (cada cuadro se recalcula entero, nada se acumula).
// ESCALA CIUDAD (2026-12-04): la misma cobertura vista de cerca sobre el relieve de un set de ciudad, en metros. Las celdas
// van juntas (el suelo de cada cuadro: copa, tierra donde se perdió, pasto donde no había) y, con `arboles`, cada celda con
// copa lleva sus árboles 3D (las reglas los reparten; tres siluetas: redonda, extendida y cónica, sin especie). El año en
// que su celda pierde la copa, el árbol cae hacia un lado con un destello y se encoge hasta no estar: queda la tierra. Todo
// en un shader: cada vértice sabe su árbol y su año, y el cuadro solo pasa el año y los segundos (seek puro). Con
// `evitar_edificios` (la ciudad de hoy) los árboles no pisan edificios ni calles y el suelo sin copa no tapa la ciudad.
// Publica MAQ.COBERTURACELDAS.piezas[id] = {arboles, anioEn(t)} para quien lo lea.
(function (MAQ) {
  const FRAG = `uniform vec3 cTono, cOsc, cNada, cLuz; uniform float uBr, uAlfa; uniform vec3 uMarco;
    varying vec3 vPos; varying vec3 vEst; varying vec2 vUV; varying float vVar;
    void main(){
      float q = max(abs(vUV.x), abs(vUV.y));
      float v = vEst.x, w = vEst.y, d = vEst.z;               // bosque que queda · lo perdido · destello
      vec3 c = cTono * v * (0.88 + 0.24 * vVar) * uBr + cOsc * w + cNada * max(0.0, 1.0 - v - w);
      c /= max(1e-3, v * (0.88 + 0.24 * vVar) * uBr + w + max(0.0, 1.0 - v - w)) ;
      c = mix(c, cTono * 1.15, 0.25 * smoothstep(0.55, 0.95, v) * (1.0 - q));   // un núcleo más vivo en las celdas llenas
      c *= 1.0 - uMarco.x * smoothstep(uMarco.y, uMarco.z, q);                            // el marco de cada celda
      c = mix(c, cLuz, clamp(d, 0.0, 1.0) * 0.7);
      float a = uAlfa * (0.3 + 0.62 * clamp(v * uBr, 0.0, 1.2) + 0.45 * w) + 0.4 * d;
      if (a < 0.003) discard;
      gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), clamp(a, 0.0, 1.0));
    }`;
  const VERT = `attribute vec3 aEst; attribute vec2 aUV; attribute float aVar;
    varying vec3 vPos; varying vec3 vEst; varying vec2 vUV; varying float vVar;
    void main(){ vEst = aEst; vUV = aUV; vVar = aVar; vPos = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

  // el año (continuo) en t, y el segundo en que llegó el año entero Y
  function anioEn(p, t) {
    if (p.anio_fin == null) return p.anio;
    const u = Math.min(1, Math.max(0, (t - p.corre_desde) / (p.corre_hasta - p.corre_desde)));
    return p.anio + (p.anio_fin - p.anio) * u;
  }
  const llegada = (p, Y) => p.anio_fin == null ? -1e9 : p.corre_desde + (Y - p.anio) / (p.anio_fin - p.anio) * (p.corre_hasta - p.corre_desde);

  // ---- los árboles (escala ciudad): un vértice = su árbol (base, año, rumbo de caída) + su lugar en el árbol
  const VERT_A = `attribute vec3 aBase, aEst; attribute vec3 color;
    uniform float uSeg, uC0, uPaso, uA0, uY, uFijo, uFade, uTau, uDest, uPlano;
    varying vec3 vCol, vPos; varying float vD;
    void main(){
      float A = aEst.x, ang = aEst.y, pr = 0.0, d = 0.0;
      if (A > 0.5) {
        if (uFijo > 0.5) { pr = A <= uY + 0.01 ? 1.0 : 0.0; }
        else if (A <= uA0 + 0.01) { pr = 1.0; }
        else if (A <= uY + 0.01) { float dt = uSeg - (uC0 + (A - uA0) * uPaso); pr = clamp(dt / uFade, 0.0, 1.0);
          d = uDest * exp(-max(dt, 0.0) / uTau) * smoothstep(-0.01, 0.04, dt); }
      }
      float s = 1.0 - smoothstep(0.5, 1.0, pr);                     // se encoge al final de la caída
      float th = 1.45 * smoothstep(0.0, 0.62, pr) * (1.0 - uPlano);  // cae hacia su rumbo
      vec3 v = position;
      // la copa se mece (pura de t): más arriba, más; cada árbol con su fase
      float fm = aBase.x * 0.13 + aBase.z * 0.17;
      v.xz += vec2(0.8, 0.6) * sin(uSeg * 1.15 + fm) * 0.03 * max(v.y - 1.4, 0.0) * (1.0 - uPlano);
      vec2 dir = vec2(cos(ang), sin(ang));
      float h = dot(v.xz, dir), y = v.y; vec2 per = v.xz - dir * h;
      float y2 = y * cos(th) - h * sin(th), h2 = h * cos(th) + y * sin(th);
      v = vec3(per.x + dir.x * h2, y2, per.y + dir.y * h2) * s;
      vCol = color; vD = d;
      vec4 w = modelMatrix * vec4(aBase + v, 1.0); vPos = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FRAG_A = `uniform vec3 cLuz; uniform float uBr, uAlfa; varying vec3 vCol, vPos; varying float vD;
    void main(){ vec3 c = vCol * uBr; c = mix(c, cLuz, clamp(vD, 0.0, 1.0) * 0.75);
      gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), uAlfa); }`;

  // las siluetas (metros; y arriba): [geometría, color k, ¿copa?]
  function siluetas(T) {
    const tr = (g) => g.toNonIndexed().attributes.position.array;
    const C = (r0, r1, h, n, y) => tr(new T.CylinderGeometry(r0, r1, h, n, 1, true).translate(0, y + h / 2, 0));
    const I = (r, sx, sy, sz, x, y, z) => tr(new T.IcosahedronGeometry(r, 0).scale(sx, sy, sz).translate(x, y, z));
    const K = (r, h, n, y, rot) => tr(new T.ConeGeometry(r, h, n, 1, true).rotateY(rot).translate(0, y + h / 2, 0));
    return [
      [[C(0.2, 0.3, 3.4, 6, 0), 0, false], [I(2.0, 1, 0.9, 1, 0, 4.9, 0), 1.0, true], [I(1.35, 1, 0.85, 1, 1.05, 4.2, 0.55), 0.9, true],
        [I(1.3, 1, 0.85, 1, -1.0, 4.35, -0.6), 0.86, true], [I(1.05, 1, 0.9, 1, 0.25, 6.0, -0.35), 1.12, true]],
      [[C(0.22, 0.34, 3.2, 6, 0), 0, false], [I(2.5, 1, 0.4, 1, 0, 4.4, 0), 1.0, true], [I(1.5, 1, 0.5, 1, 0.9, 4.95, 0.45), 1.1, true],
        [I(1.4, 1, 0.48, 1, -1.0, 4.8, -0.55), 0.9, true]],
      [[C(0.16, 0.26, 1.8, 6, 0), 0, false], [K(1.9, 2.9, 8, 1.4, 0), 0.78, true], [K(1.45, 2.6, 8, 3.0, 0.4), 0.84, true],
        [K(0.95, 2.3, 8, 4.6, 0.8), 0.93, true]],
    ];
  }

  // los árboles de una pieza: dos mallas (los árboles y su sombra de contacto) con el mismo shader
  function arboles(ctx, p, ip, noche) {
    const { THREE, tonos, sombra, hash, lin, COL, scene } = ctx, H = ctx.sueloVisto;
    const SIL = siluetas(THREE), dia = !!ctx.ES.dia;
    const kv = noche ? 2.3 : dia ? 0.62 : 0.78;
    const verde = p.tono === "verde" || !p.protagonista ? tonos.bien.clone().lerp(tonos.verde, 0.3) : tonos.bien.clone().lerp(lin(COL.acento), 0.35);
    const copas = [verde.clone().multiplyScalar(kv), verde.clone().multiplyScalar(kv * 0.86).lerp(tonos.techo, 0.12), verde.clone().multiplyScalar(kv * 1.12).lerp(tonos.bien, 0.14)];
    const tronco = tonos.linea.clone().lerp(tonos.muro, 0.55).lerp(tonos.techo, 0.2), cS = tonos.linea.clone().multiplyScalar(0.3);
    const A = p.arboles, NA = A.length / 5;
    let nT = 0; for (let i = 0; i < NA; i++) for (const q of SIL[A[5 * i + 4]]) nT += q[0].length / 3;
    const pos = new Float32Array(nT * 3), bas = new Float32Array(nT * 3), est = new Float32Array(nT * 3), col = new Float32Array(nT * 3);
    const SD = 10, ps = new Float32Array(NA * SD * 9), bs = new Float32Array(NA * SD * 9), es = new Float32Array(NA * SD * 9), cs = new Float32Array(NA * SD * 9);
    const c = new THREE.Color();
    let v = 0, w = 0;
    for (let i = 0; i < NA; i++) {
      const x = A[5 * i], y = A[5 * i + 1], an = A[5 * i + 2], e = A[5 * i + 3], f = A[5 * i + 4];
      const h = H(x, y) - 0.15, rot = hash(i + 977 * ip, 3) * 2 * Math.PI, cr = Math.cos(rot), sr = Math.sin(rot);
      const cae = hash(i + 977 * ip, 4) * 2 * Math.PI, cc = copas[Math.floor(hash(i, 5) * 3) % 3], ton = 0.9 + 0.2 * hash(i, 6);
      for (const [T, k, copa] of SIL[f]) {
        for (let j = 0; j < T.length; j += 9) {
          const P = [];
          for (let q = 0; q < 9; q += 3) { const a = T[j + q] * e, b = T[j + q + 1] * e, z = T[j + q + 2] * e; P.push(a * cr + z * sr, b, -a * sr + z * cr); }
          const e1 = [P[3] - P[0], P[4] - P[1], P[5] - P[2]], e2 = [P[6] - P[0], P[7] - P[1], P[8] - P[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const nn = Math.hypot(nx, ny, nz) || 1; nx /= nn; ny /= nn; nz /= nn;
          if (!copa && ny < -0.2) { nx = -nx; ny = -ny; nz = -nz; }
          c.copy(copa ? cc : tronco).multiplyScalar((copa ? k * ton * (0.9 + 0.2 * hash(i * 31 + j, 7)) : 1) * sombra(Math.abs(nx), Math.abs(ny), Math.abs(nz)));
          for (let q = 0; q < 9; q += 3) {
            pos.set([P[q], P[q + 1], P[q + 2]], 3 * v); bas.set([x, h, -y], 3 * v); est.set([an, cae, 0], 3 * v); col.set([c.r, c.g, c.b], 3 * v); v++;
          }
        }
      }
      const R = 2.6 * e * (f === 1 ? 1.15 : 1);              // la sombra de contacto: un disco bajo la copa
      for (let k = 0; k < SD; k++) {
        const a0 = k / SD * 2 * Math.PI, a1 = (k + 1) / SD * 2 * Math.PI;
        for (const [px, pz] of [[0, 0], [Math.cos(a1) * R, Math.sin(a1) * R], [Math.cos(a0) * R, Math.sin(a0) * R]]) {
          ps.set([px, 0.25, pz], 3 * w); bs.set([x, h + 0.15, -y], 3 * w); es.set([an, cae, 0], 3 * w); cs.set([cS.r, cS.g, cS.b], 3 * w); w++;
        }
      }
    }
    const malla = (P, B, E, C, alfa, orden, plano) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aBase", new THREE.BufferAttribute(B, 3));
      g.setAttribute("aEst", new THREE.BufferAttribute(E, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3));
      const U = { ...ctx.uComun(), uSeg: { value: 0 }, uC0: { value: 0 }, uPaso: { value: 1 }, uA0: { value: p.anio }, uY: { value: p.anio },
        uFijo: { value: 1 }, uFade: { value: 0.5 }, uTau: { value: 0.2 }, uDest: { value: p.destello ? 1 : 0 }, uPlano: { value: plano },
        cLuz: { value: lin(COL.luz || COL.secundario) }, uBr: { value: 1 }, uAlfa: { value: alfa } };
      const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT_A, fragmentShader: ctx.GLSL_COMUN + FRAG_A,
        transparent: alfa < 1, depthWrite: alfa >= 1, side: THREE.DoubleSide,
        polygonOffset: alfa < 1, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
      return mat;
    };
    return [malla(pos, bas, est, col, 1, 3, 0), malla(ps, bs, es, cs, noche ? 0.3 : 0.38, 2, 1)];
  }

  MAQ.COBERTURACELDAS = MAQ.COBERTURACELDAS || { piezas: {} };
  MAQ.PIEZAS.coberturaceldas = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, CFG, COL, ES, lin, clamp, scene } = ctx;
      const S = ctx.sueloVisto, claro = ES.modo === 1 || ES.modo === 4;
      return piezas.map((p, ip) => {
        const ciu = !!p.ciudad, lev = ciu ? 0.35 : ES.cubos ? 0.32 : 0.09;
        const [hx, hy] = p.medio, gap = ciu ? 1.0 : 0.9;   // pais: la celda ocupa el 90 % (entre celdas, el suelo); ciudad: juntas
        const n = ciu ? clamp(Math.ceil(Math.max(hx, hy) * 2 / 9), 2, 8) : clamp(Math.ceil(Math.max(hx, hy) * 2 / 1.2), 1, 4), nv = (n + 1) * (n + 1);
        const N = p.celdas.length;
        const pos = new Float32Array(N * nv * 3), uv = new Float32Array(N * nv * 2), est = new Float32Array(N * nv * 3), va = new Float32Array(N * nv);
        const idx = [];
        p.celdas.forEach((c, i) => {
          const o = i * nv, vr = ctx.hash(i, 7 + ip);
          for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
            const k = o + b * (n + 1) + a, u = -1 + 2 * a / n, v = -1 + 2 * b / n;
            const x = c[0] + u * hx * gap, y = c[1] + v * hy * gap;
            pos[3 * k] = x; pos[3 * k + 1] = S(x, y) + lev; pos[3 * k + 2] = -y;
            uv[2 * k] = u; uv[2 * k + 1] = v; va[k] = vr; est[3 * k] = c[2];
          }
          for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
            const k = o + b * (n + 1) + a;
            idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
          }
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        g.setAttribute("aUV", new THREE.BufferAttribute(uv, 2));
        g.setAttribute("aVar", new THREE.BufferAttribute(va, 1));
        const aEst = new THREE.BufferAttribute(est, 3); aEst.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aEst", aEst);
        g.setIndex(N * nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
        let tono = p.protagonista || p.tono !== "verde" ? lin(COL.acento) : ctx.tonos.bien.clone();
        const suelo = claro ? lin(COL.exterior) : lin(COL.tierra_baja);
        let osc = suelo.clone().multiplyScalar(0.35).lerp(tono, p.apagado);   // lo perdido: oscuro tenue con un dejo del tono
        let nada = suelo.clone().multiplyScalar(0.5);
        const T = ctx.tonos, noche = !!(ES.noche || ctx.noche);
        if (ciu) {                                            // de cerca: el suelo de la copa, la tierra que queda, el pasto
          const vivo = p.protagonista && p.tono !== "verde" ? lin(COL.acento).lerp(T.bien, 0.35) : T.bien.clone().lerp(T.verde, 0.25);
          tono = vivo.multiplyScalar(noche ? 1.3 : 0.72);
          osc = T.arena.clone().lerp(T.techo, 0.35).multiplyScalar(noche ? 1.1 : 0.78).lerp(tono, p.apagado * 0.5);
          nada = T.campo2.clone().lerp(T.arena, 0.3).multiplyScalar(noche ? 1.2 : 0.95);
        }
        const mat = new THREE.ShaderMaterial({
          uniforms: { ...ctx.uComun(), cTono: { value: tono }, cOsc: { value: osc }, cNada: { value: nada },
            cLuz: { value: lin(COL.luz || COL.secundario) }, uBr: { value: 1 }, uMarco: { value: ciu ? new THREE.Vector3(0.16, 0.9, 0.995) : new THREE.Vector3(0.38, 0.8, 0.97) },
            uAlfa: { value: ciu ? (p.evitar ? 0.62 : 0.97) : ES.aditivo ? 0.95 : 0.9 } },
          vertexShader: VERT, fragmentShader: ctx.GLSL_COMUN + FRAG, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
          blending: THREE.NormalBlending });
        const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
        // el contorno: una cinta fina pegada al suelo que se ve (resaltar la aviva y la engruesa)
        if (ciu && p.evitar) mat.fragmentShader = mat.fragmentShader.replace("float a = uAlfa * (0.3 + 0.62 * clamp(v * uBr, 0.0, 1.2) + 0.45 * w) + 0.4 * d;",
          "float a = uAlfa * (0.85 * clamp(v * uBr, 0.0, 1.2) + 0.35 * w) + 0.4 * d;");   // la ciudad de hoy: el suelo sin copa no tapa calles
        else if (ciu) mat.fragmentShader = mat.fragmentShader.replace("float a = uAlfa * (0.3 + 0.62 * clamp(v * uBr, 0.0, 1.2) + 0.45 * w) + 0.4 * d;",
          "float a = uAlfa;");
        const pts = ctx.pegar(p.contorno, ciu ? 4 : 0.4, lev);
        for (const q of pts) q.v.y = S(q.v.x, -q.v.z) + lev + 0.06;
        const anchoF = (CFG.frontera && CFG.frontera.ancho) || 1.6, base = anchoF * 0.55 * p.grosor;
        const cn = ctx.cinta(pts, claro ? lin(COL.costa).lerp(lin(COL.luz || COL.costa), 0.3) : lin(COL.linea), base, 1, 3);
        ctx.linea(p.id, cn);
        // para cada celda, lo perdido acumulado año por año (índice k → fracción)
        const K = p.anios.length;
        const cel = p.celdas.map((c) => { const fr = new Float32Array(K); for (const [k, f] of c[3]) fr[k] = f; return { f0: c[2], fr }; });
        const arb = ciu && p.arboles && p.arboles.length ? arboles(ctx, p, ip, noche) : null;
        MAQ.COBERTURACELDAS.piezas[p.id] = { arboles: p.arboles || [], anioEn: (t) => anioEn(p, t) };
        return { p, mat, aEst, cel, nv, cn, base, K, arb };
      });
    },
    en(t, lista, ctx) {
      const { clamp, suave } = ctx;
      for (const o of lista) {
        const p = o.p, b = ctx.cuadro.brillo[p.id] || 1;
        o.mat.uniforms.uBr.value = 1 + 0.55 * (b - 1);
        o.cn.base = o.base * (1 + 1.1 * (b - 1));
        const y = anioEn(p, t), Y = Math.floor(y + 1e-6);
        const paso = p.anio_fin == null ? 1 : (p.corre_hasta - p.corre_desde) / (p.anio_fin - p.anio);
        const fade = clamp(paso * 0.6, 0.12, 0.45), tau = clamp(paso * 0.35, 0.05, 0.28);
        // por año k: cuánto pesa ya (0 → 1 al llegar) y su destello
        const peso = new Float32Array(o.K), dest = new Float32Array(o.K);
        for (let k = 0; k < o.K; k++) {
          const A = p.anios[k];
          if (A > Y) continue;
          const tl = llegada(p, A), dt = t - tl;
          if (A <= p.anio || dt >= fade + 1.2) { peso[k] = 1; continue; }   // ya estaba perdido al empezar, o hace rato
          peso[k] = suave(0, fade, dt);
          dest[k] = p.destello ? Math.exp(-dt / tau) * suave(-0.01, 0.04, dt) : 0;
        }
        const E = o.aEst.array, nv = o.nv;
        for (let i = 0; i < o.cel.length; i++) {
          const c = o.cel[i]; let w = 0, d = 0;
          for (let k = 0; k < o.K; k++) { const f = c.fr[k]; if (f && peso[k]) { w += f * peso[k]; d = Math.max(d, dest[k] * clamp(f * 10, 0.15, 1)); } }
          const v = Math.max(0, c.f0 - w), j0 = i * nv * 3;
          for (let j = 0; j < nv; j++) { E[j0 + 3 * j] = v; E[j0 + 3 * j + 1] = w; E[j0 + 3 * j + 2] = d; }
        }
        o.aEst.needsUpdate = true;
        if (o.arb) for (const m of o.arb) {
          const U = m.uniforms;
          U.uSeg.value = t; U.uY.value = Y; U.uBr.value = m.uniforms.uAlfa.value < 1 ? 1 : 1 + 0.35 * (b - 1);
          U.uFijo.value = p.anio_fin == null ? 1 : 0; U.uA0.value = p.anio;
          U.uC0.value = p.anio_fin == null ? 0 : p.corre_desde; U.uPaso.value = paso;
          U.uFade.value = clamp(paso * 0.9, 0.35, 0.9); U.uTau.value = clamp(paso * 0.4, 0.08, 0.3);
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
