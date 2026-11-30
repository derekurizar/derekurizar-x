// Pieza «ciclon» (ficha: ciclon.json; reglas: scripts/maqueta_tipos/ciclon.py): un ciclón tropical visto desde arriba sobre
// el relieve del país. Un disco de nubes cuya densidad la calcula el shader en coordenadas polares del ciclón: tres bandas
// en espiral logarítmica (θ + b·ln r), el escudo central denso y, con 64 kt o más, el ojo y su pared; las nubes se alzan en
// el vértice por su densidad (bandas con volumen que toman la luz del estilo). Gira en sentido antihorario (hemisferio
// norte) a una vuelta cada `giro_s` y su centro sigue las `claves` (Catmull-Rom en t). El viento de cada clave decide la
// forma: huracán (apretado, con ojo), tormenta (más chico, sin ojo nítido), depresión (bandas sueltas que se deshilachan).
// De algunas bandas cuelgan cortinas de lluvia (gotas que bajan con t) donde la nube es densa. De noche, relámpagos breves
// dentro de las bandas (por hash del segundo: seek puro). «resaltar» lo aviva. Se registra como móvil (ctx.moviles[id]).
(function (MAQ) {
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));";
  // la densidad de la nube en q (unidades del radio; r = 1 en el borde): la misma cuenta en el vértice y en el fragmento
  const GLSL_D = `
    float hzC(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float rzC(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hzC(i), hzC(i + vec2(1.0, 0.0)), f.x), mix(hzC(i + vec2(0.0, 1.0)), hzC(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbmC(vec2 p) { return 0.5 * rzC(p) + 0.3 * rzC(p * 2.03 + 7.1) + 0.2 * rzC(p * 4.1 + 3.3); }
    float densidadC(vec2 q, float org, float ojo, float sem, float det) {
      float r = length(q), th = atan(q.y, q.x);
      float n = fbmC(q * 3.0 + sem), nf = det > 0.5 ? fbmC(q * 11.0 + sem * 1.7) : 0.5;
      float b = mix(1.1, 2.1, org);
      float arm = 0.5 + 0.5 * cos(3.0 * (th + b * log(r + 0.03)) + (n - 0.5) * mix(4.0, 1.3, org));
      float band = pow(arm, mix(1.4, 2.4, org));
      float env = 1.0 - smoothstep(mix(0.45, 0.72, org), 1.02, r + (n - 0.5) * 0.3);
      float core = exp(-pow(r / mix(0.16, 0.33, org), 2.0)) * mix(0.3, 1.2, org);
      float d = max(core, band * env * mix(0.85, 1.05, org));
      float thr = 0.6 * (1.0 - org);                                         // depresión: se deshilacha
      d *= smoothstep(thr - 0.12, thr + 0.22, n * 0.7 + nf * 0.3 + 0.12 * org);
      d *= 0.72 + 0.56 * nf;
      float re = mix(0.05, 0.07, ojo);                                       // el ojo y su pared
      d *= 1.0 - ojo * (1.0 - smoothstep(re * 0.55, re * 1.3, r));
      d += ojo * 0.4 * exp(-pow((r - re * 1.55) / (re * 0.85), 2.0));
      return clamp(d, 0.0, 1.3);
    }`;
  const VERT_NUBE = `uniform float uT, uOrg, uOjo, uSem, uGrosor, uLev; varying vec2 vQ; varying vec3 vPos; varying float vD;
    ${GLSL_D}
    void main(){
      vec2 q = vec2(position.x, -position.z);
      float d = densidadC(q, uOrg, uOjo, uSem + uT * 0.015, 0.0);
      vec3 p = vec3(position.x, uLev + uGrosor * (smoothstep(0.12, 1.1, d) - 0.25 * (1.0 - smoothstep(0.0, 0.3, d))), position.z);
      vQ = q; vD = d; vPos = (modelMatrix * vec4(p, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
  const FRAG_NUBE = (G) => G + GLSL_D + `uniform float uOrg, uOjo, uSem, uAlfa, uBrillo, uNoche; uniform vec3 cNube, cSombra, cRayo, uRayo;
    varying vec2 vQ; varying vec3 vPos; varying float vD;
    void main(){
      float d = densidadC(vQ, uOrg, uOjo, uSem + uT * 0.015, 1.0);
      float a = smoothstep(0.16, 0.62, d) * uAlfa; if (a < 0.004) discard;
      vec3 n = caraN(vPos); float lam = dot(n, n) > 0.5 ? clamp(dot(n, uLuzW), 0.0, 1.0) : 0.6;
      vec3 c = mix(cSombra, cNube, clamp(0.45 + 0.4 * lam + 0.25 * smoothstep(0.35, 1.1, d), 0.0, 1.0)) * uBrillo;
      vec2 dq = vQ - uRayo.xy;
      c += cRayo * uRayo.z * exp(-dot(dq, dq) / 0.012) * smoothstep(0.3, 0.9, d);
      gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), a);
    }`;
  const VERT_LLUVIA = `uniform float uT, uOrg, uOjo, uSem; attribute vec2 aUv, aQ; attribute float aF; varying vec2 vUv; varying float vF, vD; varying vec3 vPos;
    ${GLSL_D}
    void main(){ vUv = aUv; vF = aF; vD = densidadC(aQ, uOrg, uOjo, uSem + uT * 0.015, 0.0);
      vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FRAG_LLUVIA = (G) => G + `uniform float uAlfa; uniform vec3 cLluvia; varying vec2 vUv; varying float vF, vD; varying vec3 vPos;
    void main(){
      float k = smoothstep(0.4, 0.85, vD); if (k <= 0.0) discard;
      float col = floor(vUv.x * 7.0), h = fract(sin(col * 12.9898 + vF * 78.233) * 43758.5453);
      float y = fract(vUv.y * 3.0 + uT * (1.2 + 0.9 * h) + h);                    // las gotas bajan con t
      float raya = (1.0 - smoothstep(0.1, 0.3, abs(fract(vUv.x * 7.0) - 0.5))) * smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.2, 0.42, y)) * step(0.25, h);
      float borde = sin(3.14159 * clamp(vUv.x, 0.0, 1.0)) * smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
      float a = (0.18 + 0.8 * raya) * borde * k * uAlfa; if (a < 0.004) discard;
      vec3 c = cLluvia; ${SRGB} gl_FragColor = vec4(c, a);
    }`;
  const NR = 52, NA = 168, RMAX = 1.12;

  // la forma por el viento: organización 0 (depresión) … 1 (huracán), el ojo y el tamaño relativo
  function forma(kt, clamp, suave) {
    const org = kt < 64 ? 0.78 * clamp((kt - 18) / 46, 0, 1) : 0.8 + 0.2 * clamp((kt - 64) / 50, 0, 1);
    return { org, ojo: suave(60, 82, kt), k: 0.6 + 0.4 * suave(28, 72, kt) };
  }

  MAQ.PIEZAS.ciclon = {
    orden: 66,
    armar(ctx, piezas) {
      const { THREE, COL, ES, lin, scene } = ctx;
      const oscuro = ES.modo === 1 || ES.modo === 4, noche = !!ES.noche;
      const cNube = lin(COL.costa).lerp(lin(COL.luz), 0.6).multiplyScalar(oscuro ? (noche ? 0.7 : 0.86) : 1.0);
      const cSombra = cNube.clone().lerp(lin(COL.mar), 0.35).multiplyScalar(0.62);
      const cLluvia = lin(COL.costa).lerp(lin(COL.mar), 0.3);
      const cRayo = lin(COL.luz).lerp(lin(COL.luces || COL.luz), 0.3);
      const exag = ctx.EXAG || 5, lev = exag * 4.3 + 3.5, grosor = 1.6 + 0.5 * exag;
      // el disco: anillos polares en unidades del radio (más finos en el centro)
      const pos = [0, 0, 0], idx = [];
      for (let i = 1; i <= NR; i++) {
        const r = RMAX * Math.pow(i / NR, 1.25);
        for (let j = 0; j < NA; j++) { const a = (j / NA) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, -Math.sin(a) * r); }
      }
      for (let j = 0; j < NA; j++) idx.push(0, 1 + j, 1 + ((j + 1) % NA));
      for (let i = 1; i < NR; i++) for (let j = 0; j < NA; j++) {
        const a = 1 + (i - 1) * NA + j, b = 1 + (i - 1) * NA + ((j + 1) % NA), c = a + NA, d = b + NA;
        idx.push(a, c, b, b, c, d);
      }
      const gDisco = new THREE.BufferGeometry();
      gDisco.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
      gDisco.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
      return piezas.map((p, pi) => {
        const sem = 3.7 + 11.3 * ctx.hash(p.semilla || 1, 7);
        const grupo = new THREE.Group(); scene.add(grupo);
        const uNube = { ...ctx.uComun(), uOrg: { value: 1 }, uOjo: { value: 1 }, uSem: { value: sem }, uGrosor: { value: grosor },
          uLev: { value: lev }, uAlfa: { value: p.nubes }, uBrillo: { value: 1 }, uNoche: { value: noche ? 1 : 0 },
          cNube: { value: cNube }, cSombra: { value: cSombra }, cRayo: { value: cRayo }, uRayo: { value: new THREE.Vector3(0, 0, 0) } };
        const mNube = new THREE.ShaderMaterial({ uniforms: uNube, vertexShader: VERT_NUBE, fragmentShader: FRAG_NUBE(ctx.GLSL_COMUN),
          transparent: true, depthWrite: false, side: THREE.DoubleSide });
        const disco = new THREE.Mesh(gDisco, mNube); disco.frustumCulled = false; disco.renderOrder = 15; grupo.add(disco);
        // la lluvia: cortinas cruzadas a lo largo de las tres bandas (se ven donde la nube es densa)
        let mLluvia = null;
        if (p.lluvia > 0) {
          const L = { pos: [], uv: [], q: [], f: [], idx: [] }, nC = Math.round(30 + 70 * p.lluvia);
          for (let k = 0; k < nC; k++) {
            const arm = k % 3, r = 0.16 + 0.78 * Math.sqrt(ctx.hash(pi * 977 + k, 1));
            const th = (2 * Math.PI * arm) / 3 - 1.7 * Math.log(r + 0.03) + 0.25 * (ctx.hash(k, 2) - 0.5);
            const qx = Math.cos(th) * r, qy = Math.sin(th) * r, w = 0.035 + 0.035 * ctx.hash(k, 3), f = ctx.hash(k, 4);
            for (const [ax, ay] of [[-Math.sin(th), Math.cos(th)], [Math.cos(th), Math.sin(th)]]) {
              const b0 = L.pos.length / 3;
              for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
                const x = qx + ax * w * (2 * u - 1), y = qy + ay * w * (2 * u - 1);
                L.pos.push(x, v ? lev - 0.4 : -0.6, -y); L.uv.push(u, v); L.q.push(qx, qy); L.f.push(f + (ax > 0 ? 0.5 : 0));
              }
              L.idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
            }
          }
          const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
          g.setAttribute("position", F(L.pos, 3)); g.setAttribute("aUv", F(L.uv, 2)); g.setAttribute("aQ", F(L.q, 2));
          g.setAttribute("aF", F(L.f, 1)); g.setIndex(L.idx);
          mLluvia = new THREE.ShaderMaterial({
            uniforms: { ...ctx.uComun(), uOrg: uNube.uOrg, uOjo: uNube.uOjo, uSem: uNube.uSem, uAlfa: { value: 0.8 * p.lluvia }, cLluvia: { value: cLluvia } },
            vertexShader: VERT_LLUVIA, fragmentShader: FRAG_LLUVIA(ctx.GLSL_COMUN), transparent: true, depthWrite: false, side: THREE.DoubleSide });
          const m = new THREE.Mesh(g, mLluvia); m.frustumCulled = false; m.renderOrder = 13; grupo.add(m);
        }
        // el centro en t: Catmull-Rom por las claves; el viento, lineal y suave entre claves
        const C = p.claves;
        const en = (t) => {
          if (C.length === 1 || t <= C[0][0]) return { x: C[0][1], y: C[0][2], kt: C[0][3] };
          const n = C.length; if (t >= C[n - 1][0]) return { x: C[n - 1][1], y: C[n - 1][2], kt: C[n - 1][3] };
          let i = 0; while (i < n - 2 && t > C[i + 1][0]) i++;
          const a = C[Math.max(0, i - 1)], b = C[i], c = C[i + 1], d = C[Math.min(n - 1, i + 2)];
          const u = (t - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u;
          const cr = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
          const s = u * u * (3 - 2 * u);
          return { x: cr(a[1], b[1], c[1], d[1]), y: cr(a[2], b[2], c[2], d[2]), kt: b[3] + (c[3] - b[3]) * s };
        };
        const movil = (t) => {
          const q = en(t), q2 = en(t + 0.2), dx = q2.x - q.x, dy = q2.y - q.y, L = Math.hypot(dx, dy);
          return { x: q.x, y: q.y, dx: L > 1e-9 ? dx / L : 1, dy: L > 1e-9 ? dy / L : 0, v: L / 0.2, vis: true };
        };
        ctx.moviles[p.id] = movil;
        return { p, grupo, uNube, mLluvia, en, sem };
      });
    },
    en(t, lista, ctx) {
      const { clamp, suave, ES } = ctx, noche = !!ES.noche;
      for (const o of lista) {
        const p = o.p, q = o.en(t), F = forma(q.kt, clamp, suave);
        const ida = suave(p.desvanecer_desde, p.desvanecer_desde + Math.max(0.1, p.desvanecer_s), t), f = 1 - ida;
        const b = (ctx.cuadro.brillo || {})[p.id] || 1;
        const org = F.org * (1 - 0.5 * ida);
        o.grupo.visible = f > 0.002;
        o.grupo.position.set(q.x, 0, -q.y);
        const R = p.radio * F.k * (1 + 0.15 * ida);
        o.grupo.scale.set(R, 1, R);
        o.grupo.rotation.y = (2 * Math.PI * t) / Math.max(1, p.giro_s);          // antihorario visto desde arriba
        const U = o.uNube;
        U.uOrg.value = org; U.uOjo.value = F.ojo * f;
        U.uAlfa.value = clamp(p.nubes * f * (0.75 + 0.25 * F.org), 0, 1);
        U.uBrillo.value = 1 + 0.18 * (b - 1);
        if (o.mLluvia) o.mLluvia.uniforms.uAlfa.value = 0.8 * p.lluvia * f;
        // relámpagos de noche: un destello breve por ranura de tiempo, en una banda (hash del segundo)
        let rx = 0, ry = 0, rk = 0;
        if (noche) {
          const per = 0.55, slot = Math.floor(t / per), ph = t / per - slot;
          if (ctx.hash(slot + o.sem * 13, 21) < 0.5 + 0.3 * F.org) {
            const r = 0.12 + 0.55 * ctx.hash(slot, 22), th = 2 * Math.PI * ctx.hash(slot, 23);
            rx = Math.cos(th) * r; ry = Math.sin(th) * r;
            rk = (Math.exp(-ph * 10) + 0.5 * Math.exp(-Math.abs(ph - 0.22) * 25)) * (0.6 + 0.6 * F.org) * f;
          }
        }
        U.uRayo.value.set(rx, ry, rk);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
