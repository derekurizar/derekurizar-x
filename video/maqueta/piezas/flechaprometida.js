// Pieza «flechaprometida» (ficha: flechaprometida.json; reglas: scripts/maqueta_tipos/flechaprometida.py): lo PROMETIDO
// que nunca llegó (un camino de un tratado, una obra anunciada). Una flecha punteada en el acento sale de `desde` hacia un
// rumbo y se traza sola, de `traza_desde` en `traza_dur` segundos, hasta una fracción (`avance` < 1) del trayecto: nunca
// toca el destino. Ya trazada, su punta (un chevrón plano sobre el suelo y un núcleo de luz) parpadea; desde
// `desvanece_desde` la punta se apaga y el último tramo de rayas se deshace hacia ella: el estado «nunca». No es una ruta
// (no sigue valles ni carreteras) ni lleva km. «resaltar» la sube (ctx.linea). Seek puro: todo sale de t.
(function (MAQ) {
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));";
  // la cinta: discontinua (uRaya), dibujada hasta uDib; el tramo final se deshace hacia la punta con uDes (0 → 1)
  const FRAG = `uniform vec3 cColor, cClaro; uniform float uAlfa, uDib, uRaya, uDes, uLargo, uHalo; varying float vLado, vS;
    void main(){ if (vS > uDib) discard;
      float e = 1.0 - abs(vLado), a = uHalo > 0.5 ? pow(e, 2.2) * uAlfa : smoothstep(0.0, 0.45, e) * uAlfa;
      float f = fract(vS / uRaya), lleno = 0.58 - 0.3 * uDes * smoothstep(0.55, 1.0, vS / max(uDib, 1e-4));
      a *= smoothstep(0.0, 0.04, f) * (1.0 - smoothstep(lleno - 0.04, lleno, f));          // las rayas (se adelgazan al deshacerse)
      a *= 1.0 - uDes * 0.92 * smoothstep(0.45, 1.0, vS / max(uDib, 1e-4));                 // el tramo final se deshace
      a *= smoothstep(0.0, uLargo * 0.02, vS);                                              // nace limpio del origen
      if (a < 0.004) discard;
      float cerca = (1.0 - uDes) * (1.0 - smoothstep(0.0, uLargo * 0.08, uDib - vS));
      vec3 c = mix(cColor, cClaro, 0.5 * cerca); ${SRGB} gl_FragColor = vec4(c, a); }`;

  MAQ.PIEZAS.flechaprometida = {
    orden: 12,
    armar(ctx, piezas) {
      const { THREE, COL, ES, lin, scene } = ctx;
      const cAc = lin(COL.acento), cClaro = lin(COL.acento).lerp(lin(COL.luces || COL.acento), 0.6);
      const piso = (x, y, lev) => ctx.sueloVisto(x, y) + lev;
      return piezas.map((p, ip) => {
        const lev = p.lev + (ctx.escala === "pais" ? 0.3 : ctx.metros(0.6));
        const L = p.largo, ux = Math.cos(p.rumbo), uy = Math.sin(p.rumbo);
        const paso = Math.max(1e-3, Math.min(L / 160, ctx.escala === "pais" ? 1.2 : ctx.metros(5)));
        const pts = ctx.pegar([[p.x0, p.y0, 0], [p.x0 + ux * L, p.y0 + uy * L, L]], paso, 0);
        for (const q of pts) { const x = q.v.x, y = -q.v.z; q.v.y = piso(x, y, lev); }
        const geo = ctx.geoCinta(pts), capas = [];
        for (const halo of [true, false]) {
          const mat = new THREE.ShaderMaterial({
            uniforms: { ...ctx.uComun(), uAncho: { value: 1 }, cColor: { value: cAc }, cClaro: { value: cClaro },
              uAlfa: { value: halo ? (ES.aditivo ? 0.45 : 0.18) : 1 }, uDib: { value: -1 }, uRaya: { value: Math.max(1e-3, p.raya) },
              uDes: { value: 0 }, uLargo: { value: L }, uHalo: { value: halo ? 1 : 0 } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG, transparent: true, depthWrite: false,
            blending: halo && ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
          const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = halo ? 8 : 9; scene.add(m);
          const cn = ctx.registrarCinta(mat, p.grosor * (halo ? 3.6 : 1), mat.uniforms.uAlfa.value);
          if (!halo) ctx.linea(p.id, cn);
          capas.push(mat);
        }
        // la punta: un chevrón plano (dos brazos y un borde claro) sobre el suelo, del tamaño que pide la pantalla
        const tri = new THREE.BufferGeometry();
        tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
          1, 0, 0, -0.75, 0, -0.62, -0.38, 0, 0,   1, 0, 0, -0.38, 0, 0, -0.75, 0, 0.62]), 3));
        tri.setAttribute("aBorde", new THREE.BufferAttribute(new Float32Array([1, 0, 0.35, 1, 0.35, 0]), 1));
        const mTri = new THREE.ShaderMaterial({
          uniforms: { cColor: { value: cAc }, cClaro: { value: cClaro }, uAlfa: { value: 0 }, uLuz: { value: 0 } },
          transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
          vertexShader: `attribute float aBorde; varying float vB; void main(){ vB = aBorde; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `uniform vec3 cColor, cClaro; uniform float uAlfa, uLuz; varying float vB;
            void main(){ vec3 c = mix(cColor, cClaro, uLuz * vB); ${SRGB} gl_FragColor = vec4(c, uAlfa); }` });
        const punta = new THREE.Mesh(tri, mTri); punta.frustumCulled = false; punta.renderOrder = 11; punta.visible = false;
        punta.rotation.y = p.rumbo; scene.add(punta);
        // el núcleo de luz que parpadea en la punta (en píxeles)
        const gp = new THREE.BufferGeometry(); gp.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3));
        const mp = new THREE.ShaderMaterial({
          uniforms: { cColor: { value: cAc }, cClaro: { value: cClaro }, uTam: { value: 0 }, uAlfa: { value: 0 } },
          transparent: true, depthWrite: false, depthTest: false, blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: `uniform float uTam; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uTam; }`,
          fragmentShader: `uniform vec3 cColor, cClaro; uniform float uAlfa; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
            float n = exp(-r * r * 26.0), h = exp(-r * r * 4.5) * 0.45, a = uAlfa * (n + h) * (1.0 - smoothstep(0.85, 1.0, r)); if (a < 0.003) discard;
            vec3 c = mix(cColor, cClaro, n); ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
        const nucleo = new THREE.Points(gp, mp); nucleo.frustumCulled = false; nucleo.renderOrder = 12; nucleo.visible = false; scene.add(nucleo);
        return { p, ip, capas, punta, mTri, nucleo, mp, ux, uy, lev, piso };
      });
    },
    en(t, lista, ctx) {
      const { suave, clamp } = ctx, uKm = 1000 / (ctx.unidad_m || 1000);
      for (const s of lista) {
        const p = s.p, L = p.largo, meta = p.avance * L;
        const x = clamp((t - p.traza_desde) / Math.max(0.05, p.traza_dur));
        const dib = x <= 0 ? -1 : meta * (1 - Math.pow(1 - x, 2.2));       // se traza y frena al acercarse a su fracción
        const des = suave(p.desvanece_desde, p.desvanece_desde + p.desvanece_dur, t);
        for (const m of s.capas) { m.uniforms.uDib.value = dib; m.uniforms.uDes.value = des; }
        const vis = dib > 0 && des < 0.999;
        s.punta.visible = vis; s.nucleo.visible = vis;
        if (!vis) continue;
        const hx = p.x0 + s.ux * dib, hy = p.y0 + s.uy * dib, z = s.piso(hx, hy, s.lev) + 0.05 * uKm;
        // el chevrón mide lo mismo en pantalla a cualquier distancia (≈ 9 grosores de la línea)
        const cam = ctx.camera, dC = Math.hypot(cam.position.x - hx, cam.position.y - z, cam.position.z + hy);
        const uPx = 2 * dC * Math.tan((cam.fov || 30) * Math.PI / 360) / Math.max(1, ctx.H);   // unidades por píxel en la punta
        const tam = p.grosor * 9 * uPx;
        s.punta.position.set(hx + s.ux * tam * 0.55, z, -(hy + s.uy * tam * 0.55)); s.punta.scale.setScalar(tam);
        const llego = suave(0.85, 1.0, x), tl = Math.max(0, t - (p.traza_desde + p.traza_dur));
        const parp = llego * (0.5 + 0.5 * Math.cos(tl * 6.283 / p.periodo_s));   // la punta parpadea cuando se detiene
        const nace = suave(0, 0.08, x);
        s.mTri.uniforms.uAlfa.value = nace * (1 - des) * (0.95 - 0.4 * llego * (1 - parp));
        s.mTri.uniforms.uLuz.value = (1 - llego) * 0.6 + parp;
        s.nucleo.geometry.attributes.position.setXYZ(0, hx, z, -hy); s.nucleo.geometry.attributes.position.needsUpdate = true;
        s.mp.uniforms.uTam.value = p.grosor * (10 + 9 * parp);
        s.mp.uniforms.uAlfa.value = nace * (1 - des) * (0.35 + 0.65 * parp);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
