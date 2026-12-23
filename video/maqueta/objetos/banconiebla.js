// Objeto «banconiebla» (ficha: banconiebla.json): un BANCO DE NIEBLA BAJA, blanco y translúcido, que cruza despacio entre
// los troncos y las copas a la altura que pida el actor (`lev_m`) y se deshace en jirones. Lo verificado: en el bosque
// nuboso la vegetación intercepta la neblina (las nubes bajan y lo cubren todo de neblina) y el pinabete vive de bancos
// de neblina o lluvia horizontal (INAB). La forma de cada jirón es ilustrativa.
//
// CÓMO SE DIBUJA. La flota del núcleo pinta partes opacas; la niebla no puede serlo. Así que el objeto da dos partes
// diminutas y enterradas (la «base», sin grupo, que lleva la matriz de la instancia; y «datos», un grupo de escala 0 cuyo
// desplazamiento lleva la pose: densidad, modo y velocidad) y arma, una vez por flota, su propia malla translúcida de
// jirones: cuadros que miran a la cámara, con un borde deshilachado por ruido. En onBeforeRender (antes de subir los
// uniformes de ESTE cuadro) lee la matriz de cada instancia que la flota ya puso, la altura del suelo bajo el banco (5×5)
// y el segundo `ctx.cuadro.t`: todo lo demás lo calcula el sombreador. Seek puro: nada se acumula entre cuadros; cada
// jirón nace, se estira y se deshace en un ciclo propio (8–18 s) y en cada ciclo renace en otro lugar del banco (hash).
// Poses: «cruzar» (el banco avanza hacia +x del objeto —el rumbo del actor— a `velocidad` m/s y entra y sale por sus
// puntas sin trabarse) y «quieto» (respira y se deshilacha en su sitio; también `pose_param.quieto: 1`). `variante` del
// actor = densidad (0 rala, 1 media, 2 densa). `pose_param.periodo` = segundos en que el banco avanza su propio largo
// (defecto 50 s ≈ 1.4 m/s a tamano 1); `pose_param.fase` (0–1) desfasa sus jirones de los de otro banco.
// Pose «cerca» (las demás quedan como siempre): la niebla que se lee DE CERCA (15–60 m) y cruza como «cruzar». Los jirones
// dejan de medirse por el banco y pasan a hebras de 4–16 m de largo y 1–2 m de alto, a la altura de los troncos
// (`pose_param.sobre`–`alto`, defecto 2–10 m sobre la base del actor: pon `lev_m` 0), más densas y que se desvanecen a
// menos de 4 m del ojo (no tapan la cámara); con `quieto: 1` respiran en su sitio. Viaja en el desplazamiento «y» del grupo
// datos junto con quieto.
// En METROS (x adelante, y arriba, z a su derecha). Sin colores escritos.
(function (MAQ) {
  const NI = 6;            // instancias por flota que se dibujan (el actor pone 1)
  const NP = 190;          // jirones por instancia
  const DIM = [70, 36, 9]; // largo (a lo largo del avance), ancho y espesor del banco a tamano 1, en metros
  const DENS = [0.42, 0.72, 1.0];
  let nFlota = 0;          // cada flota (cada llamada a partes) lleva su marca para encontrar sus mallas

  const tonoNiebla = (ctx) => {
    const { lin, COL, ES } = ctx, noche = !!ES.noche, oscura = ES.modo === 1;
    return oscura ? lin(COL.costa).lerp(lin(COL.exterior), 0.4).lerp(lin(COL.luz), 0.25)
      : noche ? lin(COL.costa).lerp(lin(COL.luz), 0.25).multiplyScalar(0.62)
        : lin(COL.costa).lerp(lin(COL.luz), 0.62);
  };

  const VERT = `attribute vec4 aH; attribute vec3 aE;
    uniform mat4 uB[${NI}]; uniform vec4 uDat[${NI}]; uniform vec3 uCer[${NI}]; uniform float uG[${NI * 25}]; uniform float uT; uniform vec3 uDim;
    varying vec2 vUv; varying float vA, vLuz, vC; varying vec3 vS;
    float hs(float n){ return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
    float suelo(int ii, vec2 q){
      vec2 g = clamp(q, 0.0, 1.0) * 4.0; vec2 f = fract(g); int x0 = int(min(floor(g.x), 3.0)), y0 = int(min(floor(g.y), 3.0));
      if (g.x >= 4.0) f.x = 1.0; if (g.y >= 4.0) f.y = 1.0;
      int b = ii * 25 + y0 * 5 + x0;
      return mix(mix(uG[b], uG[b + 1], f.x), mix(uG[b + 5], uG[b + 6], f.x), f.y);
    }
    void main(){
      int ii = int(aE.z + 0.5);
      mat4 B = uB[ii]; vec4 D = uDat[ii];
      float s = length(B[0].xyz);
      vec3 C = uCer[ii]; float c = C.x;
      vA = 0.0; vUv = aE.xy; vLuz = 1.0; vS = vec3(0.0, 0.0, 1.0); vC = c;
      if (s < 1e-7 || aH.w > mix(0.28 + 0.72 * D.x, 0.5 + 0.5 * D.x, c)) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
      float L = uDim.x, W = uDim.y, HH = uDim.z, quieto = D.y, vel = D.z;
      float P = 8.0 + 10.0 * aH.x, tt = uT + 97.0 * D.w;
      float cic = tt / P + aH.y, n = floor(cic), u = cic - n;
      float r1 = hs(n * 7.13 + aH.z * 91.7), r2 = hs(n * 3.71 + aH.y * 57.3 + 1.7), r3 = hs(n * 5.17 + aH.x * 33.9 + 2.9);
      // a lo largo del banco: cruzar = avanza y da la vuelta por las puntas (donde no se ve); quieto = se mece
      float xn = fract(r1 + (1.0 - quieto) * (vel * tt + 0.08 * L * u) / L);
      float lente = 0.35 + 0.65 * sin(3.14159 * xn);
      float x = (xn - 0.5) * L + quieto * (0.05 * L * sin(0.09 * uT + 6.283 * r2) + 0.05 * L * u);
      float z = (r2 - 0.5) * W * lente + 0.06 * W * sin(0.07 * uT + 6.283 * r3);
      float yy = pow(r3, 1.6);
      float sz = W * (0.17 + 0.15 * aH.z) * (0.7 + 0.6 * u) * (0.65 + 0.35 * lente);
      float elong = 1.6 + 2.6 * u * u + 0.8 * aH.y;
      float flat_ = 0.62 - 0.22 * u;
      float y = max(HH * (0.1 + 0.85 * yy * lente) + 0.08 * HH * u, sz * flat_ * 0.36);
      // de cerca: hebras en metros reales (no a la medida del banco), entre los troncos
      float szC = (1.5 + 1.6 * aH.z) * (0.75 + 0.5 * u) / s;
      float yC = (C.y + (C.z - C.y) * hs(n * 9.31 + aH.w * 17.3) + 0.4 * u) / s;
      sz = mix(sz, szC, c); elong = mix(elong, 2.2 + 2.4 * u + 1.2 * aH.y, c); flat_ = mix(flat_, 0.42 - 0.1 * u, c);
      y = mix(y, yC, c);
      // el suelo bajo ESTE jirón: el banco se pega al relieve
      float g = suelo(ii, vec2(x / (1.3 * L) + 0.5, z / (1.3 * W) + 0.5));
      vec4 w = B * vec4(x, y, z, 1.0); w.y += g;
      vec4 mv = viewMatrix * w;
      float lejos = -mv.z;
      float ang = (aH.z - 0.5) * 0.22 + 0.06 * sin(0.2 * uT + 6.0 * aH.x);
      vec2 e = aE.xy * vec2(sz * elong, sz * flat_) * 0.5 * s;
      mv.xy += vec2(e.x * cos(ang) - e.y * sin(ang), e.x * sin(ang) + e.y * cos(ang));
      gl_Position = projectionMatrix * mv;
      float env = smoothstep(0.0, 0.24, u) * (1.0 - smoothstep(0.48, 1.0, u));
      float borde = quieto > 0.5 ? lente : pow(sin(3.14159 * xn), 0.55);
      vA = mix((0.12 + 0.2 * D.x) * env * borde, (0.34 + 0.3 * D.x) * env * mix(1.0, borde, 0.6) * smoothstep(3.5, 9.0, lejos), c);
      vLuz = mix(mix(0.8, 1.06, clamp(y / HH, 0.0, 1.0)), mix(0.88, 1.05, clamp((y * s - C.y) / max(1.0, C.z - C.y), 0.0, 1.0)), c);
      vS = vec3(aH.x * 17.0 + n * 3.3, aH.y * 11.0 + n * 1.9, elong);
    }`;
  const FRAG = `uniform vec3 cA; uniform float uT;
    varying vec2 vUv; varying float vA, vLuz, vC; varying vec3 vS;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
    void main(){
      if (vA <= 0.0) discard;
      float r2 = dot(vUv, vUv); if (r2 > 1.0) discard;
      vec2 p = vec2(vUv.x * 1.4 + uT * 0.04, vUv.y * 1.1 * vS.z) + vS.xy;
      float n = vn(p) * 0.52 + vn(p * 2.3 + 3.7) * 0.3 + vn(p * 5.1 + 9.1) * 0.18;
      float base = exp(-r2 * 2.6) * (1.0 - r2);
      float a = vA * base * smoothstep(mix(0.22, 0.12, vC), mix(0.8, 0.62, vC), n + 0.5 * base - 0.08);
      if (a < 0.002) discard;
      vec3 c = cA * (vLuz + (n - 0.5) * 0.14);
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, a);
    }`;

  // la malla de jirones de UNA flota y su búsqueda de las mallas de la flota (por la marca en aLuz)
  function armarNiebla(ctx, MK) {
    const { THREE } = ctx, N = NI * NP;
    const pos = new Float32Array(N * 4 * 3), aH = new Float32Array(N * 4 * 4), aE = new Float32Array(N * 4 * 3), idx = [];
    const ESQ = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < NI; i++) for (let j = 0; j < NP; j++) {
      const q = i * NP + j, h = [ctx.hash(j + 7001, 1), ctx.hash(j + 7001, 2), ctx.hash(j + 7001, 3), ctx.hash(j + 7001, 4)];
      for (let c = 0; c < 4; c++) {
        const v = q * 4 + c;
        for (let k = 0; k < 4; k++) aH[v * 4 + k] = h[k];
        aE[v * 3] = ESQ[c][0]; aE[v * 3 + 1] = ESQ[c][1]; aE[v * 3 + 2] = i;
      }
      idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aH", new THREE.BufferAttribute(aH, 4));
    g.setAttribute("aE", new THREE.BufferAttribute(aE, 3));
    g.setIndex(idx);
    const U = { uB: { value: Array.from({ length: NI }, () => new THREE.Matrix4().makeScale(0, 0, 0)) },
      uDat: { value: Array.from({ length: NI }, () => new THREE.Vector4()) }, uCer: { value: Array.from({ length: NI }, () => new THREE.Vector3(0, 2, 10)) }, uG: { value: new Array(NI * 25).fill(0) },
      uT: { value: 0 }, uDim: { value: new THREE.Vector3(...DIM) }, cA: { value: tonoNiebla(ctx) } };
    const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const malla = new THREE.Mesh(g, mat);
    malla.frustumCulled = false; malla.renderOrder = 9; malla.userData.sinSombra = true;
    const vs = variantesDe(ctx);
    let base = null, dat = null;
    const mB = new THREE.Matrix4(), mD = new THREE.Matrix4(), m3 = new THREE.Matrix3(), pB = new THREE.Vector3(), pD = new THREE.Vector3(),
      d = new THREE.Vector3(), w = new THREE.Vector3(), col = new THREE.Color();
    const cerca = (v, x) => Math.abs(v - x) < 2e-5;
    malla.onBeforeRender = function () {
      if (!base || !dat) {
        ctx.scene.traverse((o) => {
          if (!o.isInstancedMesh || !o.geometry.attributes.aLuz) return;
          const v = o.geometry.attributes.aLuz.array[0];
          if (cerca(v, MK)) base = o; else if (cerca(v, MK + 0.0005)) dat = o;
        });
        if (!base || !dat) { for (let i = 0; i < NI; i++) U.uB.value[i].makeScale(0, 0, 0); return; }
      }
      U.uT.value = ctx.cuadro ? ctx.cuadro.t : 0;
      const n = Math.min(NI, base.count);
      for (let i = 0; i < NI; i++) {
        const B = U.uB.value[i];
        if (i >= n) { B.makeScale(0, 0, 0); continue; }
        base.getMatrixAt(i, mB); dat.getMatrixAt(i, mD);
        const s = new THREE.Vector3().setFromMatrixColumn(mB, 0).length();
        if (s < 1e-9) { B.makeScale(0, 0, 0); continue; }
        B.copy(mB);
        // la pose viaja en el desplazamiento del grupo «datos»: d = B⁻¹ (pD − pB)
        pB.setFromMatrixPosition(mB); pD.setFromMatrixPosition(mD);
        m3.setFromMatrix4(mB).invert(); d.copy(pD).sub(pB).applyMatrix3(m3);
        // la densidad: la variante del actor (el color de la instancia); el protagonista (acento), la media
        let mejor = 1, dm = 1e9;
        if (base.instanceColor) { base.getColorAt(i, col);
          vs.forEach((c, k) => { const dd = Math.abs(c.r - col.r) + Math.abs(c.g - col.g) + Math.abs(c.b - col.b); if (dd < dm) { dm = dd; mejor = k; } }); }
        const dens = dm < 1e-3 ? DENS[mejor] : DENS[1];
        // d.y = quieto + 2·k (k = cerca en décimas) + 40·(alto_min) + 1000·(alto_max), todo entero salvo quieto
        const dy = Math.round(d.y), amax = Math.floor(dy / 1000), r1 = dy - 1000 * amax, amin = Math.floor(r1 / 40), r2 = r1 - 40 * amin;
        const kc = Math.floor(r2 / 2), qu = r2 - 2 * kc;
        U.uDat.value[i].set(dens, qu > 0 ? 1 : 0, Math.max(0, Math.min(8, d.z)), Math.max(0, Math.min(1, d.x)));
        U.uCer.value[i].set(Math.min(1, kc / 10), amin, Math.max(amin + 1, amax));
        // el suelo bajo el banco (5 × 5), relativo al de su centro, en unidades de la escena
        const g0 = ctx.altura(pB.x, -pB.z);
        for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) {
          w.set((b / 4 - 0.5) * 1.3 * DIM[0], 0, (a / 4 - 0.5) * 1.3 * DIM[1]).applyMatrix4(mB);
          U.uG.value[i * 25 + a * 5 + b] = ctx.altura(w.x, -w.z) - g0;
        }
      }
    };
    ctx.scene.add(malla);
  }

  // tres tonos casi iguales (la flota pinta la instancia con uno): por ellos se lee la variante = la densidad
  function variantesDe(ctx) {
    const c = tonoNiebla(ctx);
    return [c.clone().multiplyScalar(0.97), c.clone(), c.clone().multiplyScalar(1.03)];
  }

  MAQ.OBJETOS.banconiebla = {
    // la huella de la flota: diminuta (la sombra de contacto no pinta un disco bajo la niebla); el banco real mide DIM
    medidas: { largo_m: 0.05, ancho_m: 0.05, alto_m: 0.05 },
    grupos: { datos: { pivote: [0, 0, 0] } },
    variantes(ctx) { return variantesDe(ctx); },
    pose(t, i, ctx, est) {
      const P = est && est.pose, pp = P && typeof P === "object" ? P : {};
      const nombre = (pp.nombre || (typeof P === "string" ? P : "cruzar")) || "cruzar";
      const quieto = nombre === "quieto" || (pp.quieto !== undefined && +pp.quieto > 0) ? 1 : 0;
      const per = pp.periodo !== undefined && pp.periodo !== null ? Math.max(10, Math.min(600, +pp.periodo)) : 50;
      const fase = ((+pp.fase || 0) + ctx.hash(i, 919) * 0.5) % 1;
      const cerca = nombre === "cerca" ? 1 : 0;
      const amin = Math.max(0, Math.min(24, Math.round(pp.sobre !== undefined ? +pp.sobre : 2)));
      const amax = Math.max(amin + 1, Math.min(60, Math.round(pp.alto !== undefined ? +pp.alto : 10)));
      const cod = cerca > 0 ? quieto + 2 * Math.round(cerca * 10) + 40 * amin + 1000 * amax : quieto;
      // escala 0: el grupo no se ve; su desplazamiento lleva la pose a la malla de la niebla
      return { datos: [0, 0, 0, fase, cod, DIM[0] / per, 0] };
    },
    partes(ctx) {
      const { THREE: T } = ctx, MK = 0.0137 + 0.0011 * (nFlota++ % 400);
      if (ctx.scene) armarNiebla(ctx, MK);
      const c = tonoNiebla(ctx);
      const b = new T.TetrahedronGeometry(0.01).translate(0, -0.6, 0), q = new T.TetrahedronGeometry(0.01).translate(0, -0.6, 0);
      return [{ geo: b, color: c.clone(), tinte: true, luz: MK }, { geo: q, color: c.clone(), grupo: "datos", luz: MK + 0.0005 }];
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
