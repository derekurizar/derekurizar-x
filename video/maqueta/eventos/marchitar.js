// Evento «marchitar» (ficha: marchitar.json; reglas: scripts/maqueta_tipos/marchitar.py): la canícula sobre una milpa.
// Nubes que pasan sin llover (su sombra cruza la parcela), matas de maíz con su frijol que van del verde al amarillo y se
// doblan, suelo de surcos que se seca y se agrieta, y gente que recorre los surcos y se detiene a revisar. Ilustrativo:
// no cuenta matas ni afirma un porcentaje; sin texto ni cifras en el 3D; sin espiga (no afirma floración).
// - `de` → `a`: cuánto va de seco (0 = verde y húmedo, 1 = la milpa perdida) al empezar y al terminar. Se llama varias
//   veces sobre la misma parcela (de 0 a 0.5, luego de 0.5 a 0.9) y, con `queda`, entre llamadas se queda QUIETA en su `a`:
//   la gente se detiene, las nubes ya pasaron. La gente sigue su recorrido donde lo dejó (su reloj suma las llamadas).
// - Sobre una pieza (`pieza`: su centro y su rumbo) o en un `lugar`. Con `matas: false` no dibuja matas propias (la pieza
//   ya las tiene): publica cuánto va de seco en ctx.cuadro.marchitar[<pieza>] = {k, grietas} para que la pieza las mueva.
// Seek puro: todo sale de t (lo fijo se arma en `armar`); el azar es ctx.hash.
(function (MAQ) {
  const cl01 = (x) => Math.min(1, Math.max(0, x));
  const liso = (a, b, x) => { const v = cl01((x - a) / (b - a)); return v * v * (3 - 2 * v); };
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const HS = 1.9;                 // m: la altura de una mata (antes de su escala por instancia)
  const DV = 1.1, DU = 1.0;       // m: entre surcos y entre matas de un surco
  const clave = (e) => e.pieza ? "p:" + e.pieza : "l:" + e.x.toFixed(2) + "," + e.y.toFixed(2);

  // ================= la mata (metros; x adelante, y arriba, z a la derecha): tallo, cinco hojas y dos manojos de frijol
  function geoMata(THREE, sombra) {
    const P = [], Hh = [], S = [], D = [], O = [], LT = [], TI = [], L = [], idx = [];
    const v = (p, h, s, drop, out, lat, tipo, luz) => { P.push(p[0], p[1], p[2]); Hh.push(h); S.push(s); D.push(drop); O.push(out[0], out[1]); LT.push(lat[0], lat[1], lat[2]); TI.push(tipo); L.push(luz); return P.length / 3 - 1; };
    // el tallo: un prisma de 5 caras que se adelgaza, 3 tramos
    const NL = 5, NT = 3, R0 = 0.028, R1 = 0.012;
    for (let j = 0; j <= NT; j++) {
      const y = HS * 0.92 * j / NT, r = R0 + (R1 - R0) * j / NT;
      for (let i = 0; i < NL; i++) { const a = 2 * Math.PI * i / NL; v([r * Math.cos(a), y, r * Math.sin(a)], y / HS, 0, 0, [0, 0], [0, 0, 0], 0, sombra(Math.cos(a), 0.15, Math.sin(a))); }
    }
    for (let j = 0; j < NT; j++) for (let i = 0; i < NL; i++) { const a = j * NL + i, b = j * NL + (i + 1) % NL, c = a + NL, d = b + NL; idx.push(a, c, b, b, c, d); }
    // las hojas: cinta que sube y se arquea, más angosta en la punta; alternan de lado
    const HJ = [[0.2, 0.8, 0.0], [0.36, 0.98, Math.PI + 0.25], [0.52, 1.0, 0.3], [0.68, 0.84, Math.PI + 0.5], [0.84, 0.6, 0.75], [0.95, 0.4, Math.PI + 1.1]];
    const NS = 4, W = 0.16;
    for (const [hf, Lh, ang] of HJ) {
      const ox = Math.cos(ang), oz = Math.sin(ang), lx = -oz, lz = ox, y0 = hf * HS * 0.92, base = P.length / 3;
      for (let k = 0; k < NS; k++) {
        const s = k / (NS - 1), cx = ox * (0.02 + s * Lh * 0.86), cz = oz * (0.02 + s * Lh * 0.86), cy = y0 + Lh * (0.5 * s - 0.62 * s * s);
        const w = W * (1 - 0.88 * s) * (0.7 + 0.3 * Math.sin(Math.PI * Math.min(1, 0.3 + s)));
        const dy = Lh * (0.5 - 1.24 * s), nn = Math.hypot(dy, Lh * 0.86) || 1;   // la normal: perpendicular al eje de la hoja
        const ny = Lh * 0.86 / nn, nh = -dy / nn, luz = sombra(ox * nh, ny, oz * nh);
        for (const sg of [-1, 1]) v([cx + lx * w * sg, cy, cz + lz * w * sg], hf, s, Lh, [ox, oz], [lx * w * sg, 0, lz * w * sg], 1, luz);
      }
      for (let k = 0; k + 1 < NS; k++) { const a = base + 2 * k, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
    }
    // el frijol: dos manojos de tres hojitas pegados al tallo (se enreda en el maíz)
    for (const [hf, ang] of [[0.16, 1.9], [0.4, 4.4]]) {
      const y0 = hf * HS;
      for (let f = 0; f < 3; f++) {
        const a = ang + (f - 1) * 1.1, ox = Math.cos(a), oz = Math.sin(a), lx = -oz, lz = ox, r = 0.04, l = 0.13, w = 0.05, base = P.length / 3;
        const yy = y0 + (f === 1 ? 0.05 : 0), luz = sombra(0.25 * ox, 0.9, 0.25 * oz);
        v([ox * r, yy, oz * r], hf, 0, 0.12, [ox, oz], [0, 0, 0], 3, luz);
        v([ox * (r + l * 0.5) + lx * w, yy + 0.02, oz * (r + l * 0.5) + lz * w], hf, 0.5, 0.12, [ox, oz], [lx * w, 0, lz * w], 3, luz);
        v([ox * (r + l * 0.5) - lx * w, yy + 0.02, oz * (r + l * 0.5) - lz * w], hf, 0.5, 0.12, [ox, oz], [-lx * w, 0, -lz * w], 3, luz);
        v([ox * (r + l), yy - 0.01, oz * (r + l)], hf, 1, 0.12, [ox, oz], [0, 0, 0], 3, luz);
        idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    const F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute("position", F(P, 3)); g.setAttribute("aH", F(Hh, 1)); g.setAttribute("aS", F(S, 1)); g.setAttribute("aDrop", F(D, 1));
    g.setAttribute("aOut", F(O, 2)); g.setAttribute("aLat", F(LT, 3)); g.setAttribute("aTipo", F(TI, 1)); g.setAttribute("aL", F(L, 1));
    g.setIndex(idx);
    return { g, tri: idx.length / 3 };
  }

  const VERT_MATA = `attribute float aH, aS, aDrop, aTipo, aL; attribute vec2 aOut; attribute vec3 aLat; attribute float aR;
    uniform float uK; uniform vec3 cVerde, cVerde2, cAmar, cSeco, cTallo, cFrijol; varying vec3 vCol, vPos;
    void main(){
      float kk = clamp(uK * 1.4 - aR * 0.4, 0.0, 1.0);
      vec3 p = position;
      // la hoja se enrolla (se angosta) y cuelga; el frijol se arruga
      p -= aLat * 0.62 * kk;
      float s15 = pow(aS, 1.5);
      p.y -= kk * aDrop * (aTipo > 2.5 ? 0.5 : 0.62) * s15;
      p.xz -= aOut * kk * aDrop * 0.22 * aS * aS;
      // el tallo se dobla hacia su x (la instancia lo gira) y se acorta un poco
      float h = clamp(p.y / ${HS.toFixed(2)}, 0.0, 1.2);
      p.x += kk * 0.42 * h * h * ${HS.toFixed(2)} * (0.6 + 0.4 * aR);
      p.y -= kk * 0.1 * h * h * ${HS.toFixed(2)};
      // el color: del verde al amarillo y a la paja; las puntas primero, el tallo después
      float kt = clamp(kk * 1.25 + (aS - 0.55) * 0.45 - (aTipo < 0.5 ? 0.25 : 0.0), 0.0, 1.0);
      vec3 v0 = aTipo < 0.5 ? cTallo : (aTipo > 2.5 ? cFrijol : mix(cVerde, cVerde2, aR));
      vec3 c = mix(v0, cAmar, smoothstep(0.05, 0.6, kt));
      c = mix(c, cSeco, smoothstep(0.5, 1.0, kt));
      vCol = c * aL * (0.92 + 0.16 * aR);
      mat4 im = mat4(1.0);
      #ifdef USE_INSTANCING
        im = instanceMatrix;
      #endif
      vec4 wp = modelMatrix * im * vec4(p, 1.0); vPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;

  const VERT_SUELO = `attribute vec2 aUV; attribute float aL, aB; varying vec2 vUV; varying float vL, vB; varying vec3 vPos;
    void main(){ vUV = aUV; vL = aL; vB = aB; vec4 wp = modelMatrix * vec4(position, 1.0); vPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
  const FRAG_SUELO = `uniform float uSeco, uGr, uCel; uniform vec4 uNube[4]; uniform vec3 cHum, cHum2, cSecoS, cGrieta; uniform float uSem;
    varying vec2 vUV; varying float vL, vB; varying vec3 vPos;
    vec2 hh2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))) + uSem; return fract(sin(p) * 43758.5453); }
    // Voronoi: distancia al borde de la placa y el azar de la placa
    vec2 placas(vec2 x){ vec2 n = floor(x), f = fract(x), mg, mr; float md = 8.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), o = 0.15 + 0.7 * hh2(n + g), r = g + o - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
      md = 8.0;
      for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)), o = 0.15 + 0.7 * hh2(n + g), r = g + o - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); }
      return vec2(md, hh2(n + mg).x); }
    void main(){
      float nb = ruido2(vUV * 0.55 + uSem);
      if (vB + 1.1 * (nb - 0.5) < 0.0) discard;                   // la orilla de la parcela, irregular
      float n1 = ruido2(vUV * 0.35), n2 = ruido2(vUV * 1.7 + 3.0);
      float sec = smoothstep(0.12, 0.9, uSeco + 0.25 * (n1 - 0.5));
      vec3 c = mix(mix(cHum, cHum2, n2), cSecoS * (0.9 + 0.18 * n2), sec);
      // las grietas: placas que se abren una tras otra (más seco = más placas y más anchas); una red fina encima
      vec2 v1 = placas(vUV / uCel), v2 = placas(vUV / (uCel * 0.45) + 7.3);
      float on1 = step(v1.y, uGr * 1.15), on2 = step(v2.y, (uGr - 0.45) * 1.6);
      float w1 = 0.035 + 0.07 * uGr, w2 = 0.04 + 0.05 * uGr;
      float g1 = on1 * (1.0 - smoothstep(w1 * 0.5, w1, v1.x)), g2 = on2 * (1.0 - smoothstep(w2 * 0.5, w2, v2.x)) * 0.8;
      c = mix(c, cGrieta, clamp(max(g1, g2), 0.0, 1.0) * smoothstep(0.0, 0.08, uGr));
      // la sombra de las nubes que pasan
      float sn = 0.0;
      for (int i = 0; i < 4; i++) { vec4 N = uNube[i]; if (N.w > 0.0) { float d = length(vUV - N.xy) + 3.0 * (ruido2(vUV * 0.2 + float(i) * 5.0) - 0.5); sn += N.w * (1.0 - smoothstep(0.45 * N.z, N.z, d)); } }
      c *= 1.0 - 0.38 * clamp(sn, 0.0, 1.0);
      gl_FragColor = vec4(salida(niebla(c * vL, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }`;

  function armarGrupo(ctx, evs) {
    const { THREE, ES, hash, lin, COL, tonos, scene, metros, sombra } = ctx;
    const e = evs[0], noche = !!ES.noche, oscuro = ES.modo === 1;
    const M = metros(1), sem = (e.semilla | 0) * 7919 + 31;
    const hz = (i, k) => hash(i + sem, k);
    const r = e.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
    const W2 = (u, v) => [e.x + (u * ux - v * uy) * M, e.y + (u * uy + v * ux) * M];
    const alt = (x, y) => ctx.altura(x, y);
    const LA = e.largo_m, AN = e.ancho_m, MAR = 1.6;
    const surco = (v) => 0.11 * (0.5 + 0.5 * Math.cos(2 * Math.PI * v / DV));   // m: el lomo del surco
    const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
    const verde = (tonos.verde || tonos.campo || tonos.bien).clone();

    // ---- los tonos (del estilo y la paleta)
    const cVerde = verde.clone().multiplyScalar(oscuro ? 1.05 : 0.95);
    const cVerde2 = verde.clone().lerp(tonos.asfalto, 0.18).multiplyScalar(0.8);
    const cAmar = tonos.medio.clone().lerp(tonos.arena, 0.4).lerp(verde, 0.12);
    const cSeco = C("tierra_alta", "secundario").lerp(tonos.arena, 0.55).multiplyScalar(oscuro ? 1.0 : 0.92);
    const cTallo = verde.clone().lerp(tonos.arena, 0.28).multiplyScalar(0.92);
    const cFrijol = verde.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.72);
    const cHum = C("tierra_media", "secundario").lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 0.85 : 0.7);
    const cHum2 = cHum.clone().lerp(C("tierra_alta", "secundario"), 0.25).multiplyScalar(1.05);
    const cSecoS = C("tierra_alta", "secundario").lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 1.0 : 0.95);
    const cGrieta = tonos.asfalto.clone().lerp(cHum, 0.25).multiplyScalar(oscuro ? 0.45 : 0.32);
    const cNube = tonos.muro.clone().lerp(C("costa", "secundario"), 0.45).lerp(C("luz", "costa"), 0.45).multiplyScalar(noche ? 0.5 : 1.0);
    const cLuz = C("luces", "acento");

    const out = { e, evs, M, hz, W2, mats: [] };

    // ================= el suelo: surcos, de húmedo a seco, con grietas y la sombra de las nubes
    {
      const su = 0.5, sv = DV / 4, U0 = -LA / 2 - MAR, V0 = -AN / 2 - MAR;
      const NA = Math.ceil((LA + 2 * MAR) / su) + 1, NB = Math.ceil((AN + 2 * MAR) / sv) + 1, N = NA * NB;
      const pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), aL = new Float32Array(N), aB = new Float32Array(N), idx = [];
      for (let a = 0; a < NA; a++) for (let b = 0; b < NB; b++) {
        const q = a * NB + b, u = U0 + a * su, v = V0 + b * sv, [x, y] = W2(u, v);
        const borde = Math.min(LA / 2 + MAR - Math.abs(u), AN / 2 + MAR - Math.abs(v));
        const z = alt(x, y) + (surco(v) * liso(0, 1.2, borde) + 0.05) * M;
        pos[q * 3] = x; pos[q * 3 + 1] = z; pos[q * 3 + 2] = -y; uv[q * 2] = u; uv[q * 2 + 1] = v;
        const dz = -0.11 * Math.PI * 2 / DV * 0.5 * Math.sin(2 * Math.PI * v / DV);    // la pendiente del lomo (m/m) a lo ancho
        const nx = -dz * -uy, ny = 1, nz = -dz * ux, nn = Math.hypot(nx, ny, nz);
        aL[q] = sombra(nx / nn, ny / nn, -nz / nn); aB[q] = borde;
      }
      for (let a = 0; a + 1 < NA; a++) for (let b = 0; b + 1 < NB; b++) { const p0 = a * NB + b, p1 = p0 + 1, p2 = p0 + NB, p3 = p2 + 1; idx.push(p0, p2, p1, p1, p2, p3); }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aUV", new THREE.BufferAttribute(uv, 2));
      g.setAttribute("aL", new THREE.BufferAttribute(aL, 1)); g.setAttribute("aB", new THREE.BufferAttribute(aB, 1));
      g.setIndex(N > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
      const nubes = []; for (let i = 0; i < 4; i++) nubes.push(new THREE.Vector4(0, 0, 1, 0));
      const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uSeco: { value: 0 }, uGr: { value: 0 }, uCel: { value: 1.5 }, uNube: { value: nubes }, uSem: { value: hz(1, 1) * 50 },
        cHum: { value: cHum }, cHum2: { value: cHum2 }, cSecoS: { value: cSecoS }, cGrieta: { value: cGrieta } },
        vertexShader: VERT_SUELO, fragmentShader: ctx.GLSL_COMUN + FRAG_SUELO, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m);
      out.suelo = { m, mat, nubes };
    }

    // ================= las matas (una InstancedMesh; se marchitan en el shader con uK y el azar de cada una)
    if (e.matas) {
      const { g, tri } = geoMata(THREE, sombra);
      const pl = [];
      const NV = Math.max(1, Math.floor(AN / DV)), NU = Math.max(1, Math.floor(LA / DU));
      let du = DU; const tope = Math.floor(60000 / tri);
      if (NV * NU > tope) du = DU * NV * NU / tope;
      const NU2 = Math.max(1, Math.floor(LA / du));
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU2; i++) {
        const id = j * 4099 + i;
        if (hz(id, 2) < 0.05) continue;                                    // un hueco aquí y allá
        const u = -LA / 2 + (i + 0.5) * du + (hz(id, 3) - 0.5) * 0.3 * du, v = -AN / 2 + (j + 0.5) * DV + (hz(id, 4) - 0.5) * 0.12;
        pl.push([u, v, id]);
      }
      const N = pl.length, im = new THREE.InstancedMesh(g, null, N);
      const aR = new Float32Array(N);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
      const parche = (u, v) => { const a = u / 9, b = v / 9, ix = Math.floor(a), iy = Math.floor(b), tx = a - ix, ty = b - iy, h = (i, j) => hz((i & 255) * 263 + (j & 255), 7);
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy; };
      pl.forEach(([u, v, id], k) => {
        const [x, y] = W2(u, v), s = (1.0 + 0.35 * hz(id, 5)) * M;
        p.set(x, alt(x, y) + (surco(v) + 0.04) * M, -y); q.setFromAxisAngle(Y, 2 * Math.PI * hz(id, 6)); sc.set(s, s, s);
        im.setMatrixAt(k, m4.compose(p, q, sc));
        aR[k] = cl01(0.6 * parche(u, v) + 0.4 * hz(id, 8));                // se secan por manchas, no parejo
      });
      g.setAttribute("aR", new THREE.InstancedBufferAttribute(aR, 1));
      const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uK: { value: 0 }, cVerde: { value: cVerde }, cVerde2: { value: cVerde2 }, cAmar: { value: cAmar },
        cSeco: { value: cSeco }, cTallo: { value: cTallo }, cFrijol: { value: cFrijol } }, side: THREE.DoubleSide,
        vertexShader: VERT_MATA, fragmentShader: ctx.GLSL_COMUN + "varying vec3 vCol, vPos; void main(){ gl_FragColor = vec4(salida(niebla(vCol, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
      im.material = mat; im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.renderOrder = 4; im.visible = false; scene.add(im);
      out.matas = { m: im, mat };
    }

    // ================= las nubes que pasan sin llover (bocanadas: puntos suaves); su sombra la pinta el suelo
    if (e.nubes_sin_lluvia) {
      const NC = 4, NP = 11, n = NC * NP, ang = 2 * Math.PI * hz(3, 9);
      const nubes = [];
      for (let c = 0; c < NC; c++) nubes.push({ f0: c / NC + 0.12 * (hz(c, 10) - 0.5), off: (hz(c, 11) - 0.5) * AN * 0.9, z: 13 + 7 * hz(c, 12), R: 10 + 5 * hz(c, 13),
        p: Array.from({ length: NP }, (_, b) => ({ du: (hz(c * 37 + b, 14) - 0.5) * 18, dv: (hz(c * 37 + b, 15) - 0.5) * 12, dz: (hz(c * 37 + b, 16) - 0.35) * 5, s: 11 + 8 * hz(c * 37 + b, 17) })) });
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
      g.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(n), 1));
      const uPx = { value: 1 };
      const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: cNube }, uK: { value: noche ? 0.38 : 0.8 } }, transparent: true, depthWrite: false,
        vertexShader: "uniform float uPx; attribute float aS, aA, aT; varying float vA, vT; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 2.0, 420.0) : 0.0; vA = aA; vT = aT; }",
        fragmentShader: SRGB + "uniform vec3 cA; uniform float uK; varying float vA, vT; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; float sh = 0.82 + 0.22 * vT - 0.14 * d.y * 2.0; gl_FragColor = vec4(srgb(cA * sh * (1.04 - 0.1 * r)), a); }" });
      const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 11; m.visible = false; scene.add(m);
      out.nubes = { m, g, uPx, nubes, NP, dir: [Math.cos(ang), Math.sin(ang)] };
    }

    // ================= la gente: recorre los surcos, se detiene a revisar las matas y mira; de noche, con su lámpara
    const NG = Math.max(0, e.gente | 0);
    if (NG && MAQ.OBJETOS.persona) {
      const gente = [];
      const NV = Math.max(1, Math.floor(AN / DV));
      for (let i = 0; i < NG; i++) {
        const j = Math.min(NV - 2, Math.floor((0.15 + 0.7 * ((i + 0.5) / NG + 0.15 * (hz(i, 20) - 0.5))) * NV));
        const tramo = Math.min(LA * 0.7, 6 + 8 * hz(i, 21)), u0 = -LA / 2 + 2 + (LA - 4 - tramo) * hz(i, 22);
        gente.push({ v: -AN / 2 + (j + 1) * DV, u0, tramo, vel: 0.55 + 0.25 * hz(i, 23), pausa: 3.5 + 3 * hz(i, 24), fase: 40 * hz(i, 25) });
      }
      const fl = ctx.flota("persona", NG, { tamano: 1, orden: 6, semilla: ((e.semilla | 0) * 17) % 991 });
      let luz = null;
      if (noche) {
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NG * 3), 3));
        const uPx = { value: 1 };
        const pm = new THREE.ShaderMaterial({ uniforms: { cA: { value: cLuz }, uTam: { value: 0.5 * M }, uPx, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "uniform float uTam, uPx; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * uPx / max(1e-3, -mv.z) * 3.0, 3.0, 22.0); }",
          fragmentShader: SRGB + "uniform vec3 cA; uniform float uA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uA * (exp(-r * r * 7.0) + exp(-r * r * 45.0)); vec3 c = srgb(cA); gl_FragColor = vec4(c * a, a); }" });
        const pts = new THREE.Points(g, pm); pts.frustumCulled = false; pts.renderOrder = 9; pts.visible = false; scene.add(pts);
        luz = { pts, pm, uPx };
      }
      out.gente = { gente, fl, luz };
    }
    return out;
  }

  // dónde va la persona tras τ segundos de recorrido: camina su tramo, se detiene, vuelve, se detiene
  function andar(P, tau) {
    const T1 = P.tramo / P.vel, per = 2 * (T1 + P.pausa), q = ((tau + P.fase) % per + per) % per;
    if (q < T1) return { u: P.u0 + P.vel * q, d: 1, vel: P.vel };
    if (q < T1 + P.pausa) return { u: P.u0 + P.tramo, d: 1, vel: 0 };
    if (q < 2 * T1 + P.pausa) return { u: P.u0 + P.tramo - P.vel * (q - T1 - P.pausa), d: -1, vel: P.vel };
    return { u: P.u0, d: -1, vel: 0 };
  }

  function dibujar(t, G, a, ctx) {
    const e = a.e, D = Math.max(0.4, e.dur), x = cl01((t - e.t) / D), fin = t >= e.t + D;
    const k = e.de + (e.a - e.de) * ctx.suave(0, 1, x);
    const gr = e.grietas * liso(0.28, 1, k);
    G.suelo.mat.uniforms.uSeco.value = k; G.suelo.mat.uniforms.uGr.value = gr; G.suelo.m.visible = true;
    if (G.matas) { G.matas.mat.uniforms.uK.value = k; G.matas.m.visible = true; }
    if (e.pieza && ctx.cuadro) { const C = ctx.cuadro.marchitar = ctx.cuadro.marchitar || {}; C[e.pieza] = { k, grietas: gr }; }
    const uPx = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
    // ---- las nubes: cruzan la parcela una tras otra mientras dura la llamada y se van; ni gota
    for (const N of G.suelo.nubes) N.w = 0;
    if (G.nubes) G.nubes.m.visible = false;
    if (G.nubes && !fin && e.nubes_sin_lluvia) {
      const { g, nubes, NP, dir } = G.nubes, P = g.attributes.position.array, S = g.attributes.aS.array, A = g.attributes.aA.array, T = g.attributes.aT.array;
      const SPAN = Math.max(G.e.largo_m, G.e.ancho_m) + 90, M = G.M, ent = liso(0, 0.08, x) * (1 - liso(0.9, 1, x));
      nubes.forEach((c, i) => {
        const q = c.f0 + x * 0.85, s = (q % 1) * SPAN - SPAN / 2, vis = Math.sin(Math.PI * (q % 1)) ** 0.6 * ent;
        const cu = dir[0] * s - dir[1] * c.off, cv = dir[1] * s + dir[0] * c.off;
        if (i < 4) G.suelo.nubes[i].set(cu, cv, c.R * 1.4, vis * 0.9);
        c.p.forEach((pf, b) => {
          const u = cu + dir[0] * pf.du - dir[1] * pf.dv, v = cv + dir[1] * pf.du + dir[0] * pf.dv, [X, Y] = G.W2(u, v), j = i * NP + b;
          P[j * 3] = X; P[j * 3 + 1] = ctx.altura(G.e.x, G.e.y) + (c.z + pf.dz) * M; P[j * 3 + 2] = -Y;
          S[j] = pf.s * M; A[j] = vis; T[j] = cl01(0.5 + pf.dz / 5);
        });
      });
      g.attributes.position.needsUpdate = true; g.attributes.aS.needsUpdate = true; g.attributes.aA.needsUpdate = true; g.attributes.aT.needsUpdate = true;
      G.nubes.uPx.value = uPx; G.nubes.m.visible = ent > 0.002;
    }
    // ---- la gente: su reloj suma las llamadas anteriores; quieta (de pie) cuando la llamada termina
    if (G.gente) {
      const { gente, fl, luz } = G.gente, tau = a.tau0 + Math.min(t, e.t + D) - e.t, M = G.M;
      const LP = luz ? luz.pts.geometry.attributes.position.array : null;
      gente.forEach((P, i) => {
        const w = andar(P, tau), [X, Y] = G.W2(w.u, P.v), [X2, Y2] = G.W2(w.u + w.d, P.v);
        fl.poner(i, X, Y, X2 - X, Y2 - Y, 1, 0, fin ? 0 : w.vel);
        if (LP) { const [Xl, Yl] = G.W2(w.u + 0.3 * w.d, P.v + 0.25); LP[i * 3] = Xl; LP[i * 3 + 1] = ctx.altura(Xl, Yl) + 0.95 * M; LP[i * 3 + 2] = -Yl; }
      });
      fl.listo();
      if (luz) { luz.pts.geometry.attributes.position.needsUpdate = true; luz.pm.uniforms.uPx.value = uPx; luz.pm.uniforms.uA.value = 0.85; luz.pts.visible = true; }
    }
  }

  function ocultar(G) {
    G.suelo.m.visible = false;
    if (G.matas) G.matas.m.visible = false;
    if (G.nubes) G.nubes.m.visible = false;
    if (G.gente) { const { gente, fl, luz } = G.gente; gente.forEach((P, i) => fl.poner(i, 0, 0, 1, 0, 0)); fl.listo(); if (luz) luz.pts.visible = false; }
  }

  MAQ.EVENTOS.marchitar = {
    orden: 46,
    armar(ctx, lista) {
      const grupos = new Map();
      for (const e of lista) { const c = clave(e); if (!grupos.has(c)) grupos.set(c, []); grupos.get(c).push(e); }
      const G = [], de = new Map();
      for (const [, evs] of grupos) {
        const g = armarGrupo(ctx, evs);
        const ord = evs.slice().sort((p, q) => p.t - q.t); let tau = 0;
        g.act = ord.map((e) => { const a = { e, tau0: tau }; tau += Math.max(0.4, e.dur); return a; });
        for (const a of g.act) de.set(a.e, [g, a]);
        G.push(g);
      }
      return { G, de, lista };
    },
    inicio(t, st) { if (st) for (const g of st.G) g.activo = null; },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      let ga = st.de.get(e);
      if (!ga) { const i = st.lista.findIndex((x) => x.t === e.t && clave(x) === clave(e)); if (i >= 0) ga = st.de.get(st.lista[i]); }
      if (!ga) return;
      const [g, a] = ga;
      if (g.activo && g.activo.e.t > a.e.t) return;               // manda la última llamada que ya empezó
      g.activo = (!e.queda && t > e.t + Math.max(0.4, e.dur)) ? { e, fuera: true } : a;
    },
    en(t, st, ctx) {
      if (!st) return;
      for (const g of st.G) { if (g.activo && !g.activo.fuera) dibujar(t, g, g.activo, ctx); else ocultar(g); }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
