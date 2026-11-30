// Pieza «deslizamientos» (ficha: deslizamientos.json; reglas: scripts/maqueta_tipos/deslizamientos.py): cicatrices de
// deslizamiento sobre las laderas más empinadas de un área, cerca de unos ríos con nombre. Cada cicatriz es una cinta
// pegada al suelo que se ve, de la corona (arriba, un borde algo más ancho y oscuro) al pie (un abanico de material más
// pardo): suelo desnudo claro con surcos cuesta abajo. Aparecen en oleadas: cada una se ABRE de arriba abajo en su
// segundo (un frente más claro, el polvo del suelo recién roto) y queda quieta. La cantidad es ilustrativa.
// «resaltar» por su id aviva las cicatrices. Sin texto: el número, si se dice, va en la capa 2D con su respaldo.
// Seek puro: lo abierto y el frente de cada cicatriz salen de t (uTiempo); nada se acumula entre cuadros.
(function (MAQ) {
  const VERT = `attribute vec2 aUV; attribute vec4 aT; varying vec2 vUV; varying vec4 vT; varying vec3 vPos;
    void main(){ vUV = aUV; vT = aT; vPos = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FRAG = `uniform vec3 cSuelo, cBorde, cPie, cPolvo; uniform float uTiempo, uBr, uAlfa;
    varying vec2 vUV; varying vec4 vT; varying vec3 vPos;
    void main(){
      float u = vUV.x, v = vUV.y;                              // u: 0 corona → 1 pie · v: −1 → 1 de lado a lado
      float p = clamp((uTiempo - vT.x) / vT.y, 0.0, 1.0);      // cuánto de la cicatriz ya se abrió
      if (p <= 0.0 || u > p + 0.02) discard;
      float q = abs(v);
      // la silueta: corona redondeada, bordes irregulares, pie que se abre
      float borde = 0.86 + 0.14 * sin(u * 23.0 + vT.w * 40.0) * sin(u * 9.0 + vT.w * 17.0);
      float cor = smoothstep(0.0, 0.07, u) + (1.0 - smoothstep(0.0, 0.07, u)) * (1.0 - q * q) ;
      if (q > borde || cor < 0.35) discard;
      float surco = ruido2(vec2(v * 3.2 + vT.w * 7.0, u * 2.2)) * 0.55 + ruido2(vec2(v * 9.0, u * 5.0 + vT.w * 11.0)) * 0.45;
      vec3 c = mix(cSuelo, cPie, smoothstep(0.55, 1.0, u));                  // el material se junta abajo
      c *= 0.84 + 0.3 * surco;                                              // surcos cuesta abajo
      c = mix(c, cBorde, smoothstep(0.62, 0.95, q / borde) * 0.75);         // el labio de la ladera rota
      c = mix(c, cBorde, (1.0 - smoothstep(0.0, 0.09, u)) * 0.6);           // la corona (el escarpe)
      float frente = (1.0 - step(1.0, p)) * exp(-pow((p - u) / 0.09, 2.0));
      c = mix(c * uBr, cPolvo, 0.55 * frente);
      float a = uAlfa * (1.0 - smoothstep(0.85, 1.0, q / borde)) * smoothstep(-0.02, 0.02, p - u + 0.02);
      if (a < 0.004) discard;
      gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), clamp(a, 0.0, 1.0));
    }`;

  // el ancho relativo a lo largo (u 0 → 1): corona, cuello, abanico del pie
  const perfil = (u) => (0.62 + 0.38 * Math.sin(Math.min(1, u * 3) * Math.PI / 2)) * (1 - 0.18 * Math.sin(Math.PI * u))
    * (1 + 0.6 * Math.max(0, Math.min(1, (u - 0.62) / 0.38)) ** 2);

  MAQ.PIEZAS.deslizamientos = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, COL, ES, lin, scene } = ctx;
      const S = ctx.sueloVisto, claro = ES.modo === 1 || ES.modo === 4, noche = !!ES.noche;
      const lev = ES.cubos ? 0.34 : 0.1;
      return piezas.map((p) => {
        const luz = lin(COL.luz || COL.costa);
        let suelo = lin(COL.tierra_media).lerp(luz, claro ? 0.25 : 0.5).lerp(ctx.tonos.medio, 0.15);
        if (p.tono === "acento") suelo = lin(COL.acento);
        if (noche) suelo.multiplyScalar(0.78).lerp(lin(COL.costa), 0.12);      // de noche: suelo claro bajo poca luz
        const borde = lin(COL.tierra_baja).multiplyScalar(claro ? 0.7 : 0.55);
        const pie = suelo.clone().lerp(lin(COL.tierra_baja), 0.42).lerp(ctx.tonos.mal, 0.08);
        const polvo = suelo.clone().lerp(luz, 0.6);
        const pos = [], uv = [], at = [], idx = [];
        p.cicatrices.forEach((f) => {
          const [t0, dur, ancho, va] = f, pts = [];
          for (let i = 4; i + 1 < f.length; i += 2) pts.push([f[i], f[i + 1]]);
          const n = pts.length, L = [0];
          for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
          const tot = L[n - 1] || 1, base = pos.length / 3, C = 5;              // 5 columnas: el suelo se pliega a lo ancho
          for (let i = 0; i < n; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
            let dx = b[0] - a[0], dy = b[1] - a[1]; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
            const u = L[i] / tot, w = ancho * 0.5 * perfil(u);
            for (let c = 0; c < C; c++) {
              const v = -1 + 2 * c / (C - 1), x = pts[i][0] - dy * w * v, y = pts[i][1] + dx * w * v;
              pos.push(x, S(x, y) + lev, -y); uv.push(u, v); at.push(t0, dur, 0, va);
            }
          }
          for (let i = 0; i + 1 < n; i++) for (let c = 0; c + 1 < C; c++) {
            const k = base + i * C + c;
            idx.push(k, k + C, k + 1, k + 1, k + C, k + C + 1);
          }
        });
        const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
        g.setAttribute("position", F(pos, 3)); g.setAttribute("aUV", F(uv, 2)); g.setAttribute("aT", F(at, 4));
        g.setIndex(pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
        const mat = new THREE.ShaderMaterial({
          uniforms: { ...ctx.uComun(), cSuelo: { value: suelo }, cBorde: { value: borde }, cPie: { value: pie }, cPolvo: { value: polvo },
            uTiempo: { value: -1e9 }, uBr: { value: 1 }, uAlfa: { value: ES.aditivo ? 0.9 : 0.96 } },
          vertexShader: VERT, fragmentShader: ctx.GLSL_COMUN + FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.NormalBlending });
        const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
        return { p, mat };
      });
    },
    en(t, lista, ctx) {
      for (const o of lista) {
        const b = ctx.cuadro.brillo[o.p.id] || 1;
        o.mat.uniforms.uTiempo.value = t;
        o.mat.uniforms.uBr.value = 1 + 0.35 * (b - 1);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
