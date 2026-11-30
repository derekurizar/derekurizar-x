// Pieza «limite1859» (ficha: limite1859.json; reglas: scripts/maqueta_tipos/limite1859.py): la línea Guatemala–Belice del
// tratado de 1859, tomada del contorno del set, en tres tramos con nombre (sarstun, recta, norte) que se trazan en orden,
// cada uno con su punta clara que avanza; en cada vértice (boca del Sarstún, Gracias a Dios, Garbutt's Falls, México) un
// disco que nace cuando el trazo llega y late suave. Desde `rayada_desde` la línea pasa a rayas (la línea cuestionada).
// Sin texto en el 3D: los vértices salen como lugares (`<id>.gracias-a-dios`…) para las marcas de la capa 2D.
// «resaltar» la sube por su id (ctx.linea). Seek puro: todo sale de t.
(function (MAQ) {
  const TR = ["sarstun", "recta", "norte"];
  const FRAG = `uniform vec3 cColor; uniform float uAlfa, uRaya, uRayK, uPunta, uHalo; uniform vec3 uA, uB, uF;
    varying float vLado, vS;
    void main(){
      vec3 dentro = step(uA, vec3(vS)) * step(vec3(vS), uB) * step(uA + 1e-4, uB);
      if (dot(dentro, vec3(1.0)) < 0.5) discard;
      vec3 pu = dentro * uF * (vec3(1.0) - smoothstep(vec3(0.0), vec3(uPunta), uB - vec3(vS)));
      float tip = max(pu.x, max(pu.y, pu.z));
      float e = 1.0 - abs(vLado), a = uHalo > 0.5 ? pow(e, 2.2) * uAlfa : smoothstep(0.0, 0.5, e) * uAlfa;
      float r = step(fract(vS / max(uRaya, 1e-3)), 0.55);
      a *= mix(1.0, r, uRayK) * mix(1.0, 0.82, uRayK);
      vec3 c = mix(cColor, vec3(1.0), 0.5 * tip);
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, a); }`;
  const VDISCO = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FDISCO = `uniform vec3 cColor, cCentro; uniform float uK, uLat; varying vec2 vUv;
    void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard;
      float anillo = smoothstep(0.62, 0.72, d) * (1.0 - smoothstep(0.9, 1.0, d));
      float centro = 1.0 - smoothstep(0.38, 0.46, d);
      float halo = (1.0 - smoothstep(0.46, 1.0, d)) * 0.25 * uLat;
      vec3 c = centro > 0.5 ? cCentro : cColor; float a = max(max(anillo, centro), halo) * uK;
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, a); }`;

  const liso = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  // hasta qué fracción va cada tramo en t (0–1) y si su punta sigue avanzando
  function progreso(p, t) {
    const out = {};
    for (const n of TR) {
      if (p.tramos.indexOf(n) < 0) { out[n] = 0; continue; }
      const w = p.ventanas && p.ventanas[n];
      if (!w) { out[n] = 1; continue; }
      const u = Math.max(0, Math.min(1, (t - w[0]) / Math.max(1e-3, w[1] - w[0])));
      out[n] = u * u * (3 - 2 * u);
    }
    return out;
  }

  MAQ.PIEZAS.limite1859 = {
    orden: 12,
    armar(ctx, piezas) {
      const { THREE, COL, ES, lin } = ctx;
      return piezas.map((p) => {
        const col = COL[p.color] || COL.frontera;
        const lev = 0.3;
        const pts = ctx.pegar(p.puntos.map((q) => [q[0], q[1], q[2]]), Math.max(0.2, Math.min(p.largo / 300, 1.0)), 0);
        for (const q of pts) { const x = q.v.x, y = -q.v.z; q.v.y = ctx.sueloVisto(x, y) + lev; }
        const geo = ctx.geoCinta(pts), capas = [];
        // el borde oscuro debajo (se lee sobre cualquier relieve), el halo (brillo) y la línea
        const pasadas = [["borde", COL.linea], ...(p.brillo ? [["halo", col]] : []), ["linea", col]];
        for (const [cual, c] of pasadas) {
          const halo = cual === "halo", borde = cual === "borde";
          const mat = new THREE.ShaderMaterial({
            uniforms: { ...ctx.uComun(), uAncho: { value: 1 }, cColor: { value: lin(c) },
              uAlfa: { value: halo ? (ES.aditivo ? 0.55 : 0.28) : borde ? 0.55 : 1 },
              uRaya: { value: p.raya }, uRayK: { value: 0 }, uPunta: { value: Math.max(0.5, p.largo * 0.05) },
              uHalo: { value: halo ? 1 : 0 }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() },
              uF: { value: new THREE.Vector3() } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG, transparent: true, depthWrite: false,
            blending: halo && ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
          const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = halo ? 6 : borde ? 5 : 7; ctx.scene.add(m);
          const base = p.ancho * (halo ? 4.2 : borde ? 1.7 : 1);
          const cn = ctx.registrarCinta(mat, base, mat.uniforms.uAlfa.value);
          if (cual === "linea") ctx.linea(p.id, cn);
          capas.push({ mat, borde });
        }
        // los discos de los cuatro vértices (nacen cuando el trazo llega)
        const discos = p.vertices.map((v, i) => {
          const mat = new THREE.ShaderMaterial({
            uniforms: { cColor: { value: lin(col) }, cCentro: { value: lin(COL.fondo || COL.linea) }, uK: { value: 0 }, uLat: { value: 0 } },
            vertexShader: VDISCO, fragmentShader: FDISCO, transparent: true, depthWrite: false });
          const m = new THREE.Mesh(new THREE.CircleGeometry(1, 32), mat);
          m.rotation.x = -Math.PI / 2; m.frustumCulled = false; m.renderOrder = 8;
          m.position.set(v[0], ctx.sueloVisto(v[0], v[1]) + lev + 0.4, -v[1]); ctx.scene.add(m);
          return { m, mat, s: v[2], i };
        });
        return { p, capas, discos };
      });
    },
    en(t, lista, ctx) {
      const px = (ctx.cuadro && ctx.cuadro.pxKm) || 1, dist = (ctx.cuadro && ctx.cuadro.dist) || 300;
      for (const S of lista) {
        const p = S.p, pr = progreso(p, t);
        const A = [], B = [], F = [];
        for (const n of TR) {
          const c = p.cortes[n], u = pr[n];
          A.push(c[0]); B.push(u > 0 ? c[0] + (c[1] - c[0]) * u : c[0]); F.push(u > 0 && u < 0.999 ? 1 : 0);
        }
        // la rayada entra en 0.6 s
        const rk = p.rayada_desde === null ? 0 : liso((t - p.rayada_desde) / 0.6);
        for (const { mat } of S.capas) {
          mat.uniforms.uA.value.set(A[0], A[1], A[2]); mat.uniforms.uB.value.set(B[0], B[1], B[2]);
          mat.uniforms.uF.value.set(F[0], F[1], F[2]); mat.uniforms.uRayK.value = rk;
        }
        // disco: ≈ 7 px de radio a la distancia de la cámara; nace al llegar el trazo y late lento
        const r = 7 * dist / px;
        const dibujado = (s) => TR.some((n, k) => s >= A[k] - 1e-3 && s <= B[k] + 1e-3 && B[k] > A[k]);
        for (const d of S.discos) {
          let k = 0;
          for (let j = 0; j < 3; j++) {
            if (B[j] <= A[j]) continue;
            if (Math.abs(d.s - A[j]) < 1e-3 || d.s <= B[j] + 1e-3 && d.s >= A[j]) k = Math.max(k, ctx.clamp((B[j] - d.s + 0.02 * p.largo) / (0.04 * p.largo), 0, 1));
          }
          if (!dibujado(d.s)) k = 0;
          const late = 0.5 + 0.5 * Math.sin(t * 2.4 + d.i * 1.3);
          d.mat.uniforms.uK.value = k; d.mat.uniforms.uLat.value = late * (1 - rk * 0.5);
          d.m.visible = k > 0.001;
          const e = r * (0.6 + 0.4 * liso(k));
          d.m.scale.set(e, e, e);
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
