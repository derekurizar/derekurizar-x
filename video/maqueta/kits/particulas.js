// Kit «particulas» (video/maqueta/kits/): POLVO, HUMO, CHISPAS Y SALPICADURAS en un solo sitio (el estándar de lo 3D,
// 2026-12-12). Antes cada módulo armaba sus propios puntos con su shader (≈ 150 lo hacen); un módulo nuevo pide
// `"kits": ["particulas"]` y usa MAQ.PARTICULAS. Puro: dónde está cada partícula sale de cuánto lleva su ráfaga (tr) y de
// ctx.hash; nada se acumula entre cuadros. Sin colores escritos: salen del estilo.
//
// MAQ.PARTICULAS.nube(ctx, n, tipo) → { limpiar(), rafaga(tr, b), listo() }: hasta n partículas de un tipo
//   («polvo»: se abre a ras del suelo y sube poco; «humo»: sube y se ensancha; «chispas»: saltan en arco y caen, chicas y
//   con luz; «salpica»: gotas que suben y caen).
//   limpiar()      al empezar el cuadro: ninguna partícula viva
//   rafaga(tr, b)  una ráfaga que lleva tr segundos: b = {x, y, lev, radio_m, alto_m, dur, cuantas, semilla, k}
//                  (x, y en unidades de la escena; lev en metros sobre el suelo; k = cuánto se ve, 0–1). Fuera de [0, dur], nada
//   listo()        al terminar el cuadro: sube lo escrito y ajusta el tamaño en pantalla
(function (MAQ) {
  const TIPOS = {
    polvo: { sube: 0.35, abre: 1.0, cae: 0.0, tam: 0.5, crece: 1.4, op: 0.5 },
    humo: { sube: 1.0, abre: 0.4, cae: 0.0, tam: 0.45, crece: 1.8, op: 0.45 },
    chispas: { sube: 1.0, abre: 1.2, cae: 1.0, tam: 0.07, crece: 0.0, op: 1.0, luz: true },
    salpica: { sube: 1.0, abre: 0.7, cae: 1.0, tam: 0.09, crece: 0.0, op: 0.85 },
  };
  function nube(ctx, n, tipo) {
    const { THREE, lin, COL, tonos, scene } = ctx, T = TIPOS[tipo] || TIPOS.polvo, N = Math.max(1, n | 0), M = ctx.metros(1);
    const c = T.luz ? lin(COL.luces) : tipo === "salpica" ? lin(COL.costa).lerp(lin(COL.luces), 0.35) : lin(COL.costa).lerp(tonos.linea, 0.42);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(N), 1)); g.setAttribute("aTam", new THREE.BufferAttribute(new Float32Array(N), 1));
    const mat = new THREE.ShaderMaterial({ uniforms: { cP: { value: c }, uPx: { value: 1 }, uDuro: { value: T.luz || tipo === "salpica" ? 1 : 0 } },
      transparent: true, depthWrite: false,
      vertexShader: "attribute float aK, aTam; uniform float uPx; varying float vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK > 0.0 ? max(1.5, aTam * uPx / max(1e-3, -mv.z)) : 0.0; }",
      fragmentShader: `uniform vec3 cP; uniform float uDuro; varying float vK;
        void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
          float a = vK * mix(1.0 - smoothstep(0.15, 1.0, r), 1.0 - smoothstep(0.6, 1.0, r), uDuro); if (a < 0.004) discard;
          vec3 c = mix(cP * 12.92, 1.055 * pow(max(cP, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, cP)); gl_FragColor = vec4(c, a); }` });
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 9; scene.add(pts);
    const A = g.attributes;
    let usadas = 0;                                               // cuántas se escribieron EN ESTE cuadro (limpiar la pone en 0)
    return {
      n: N,
      limpiar() { A.aK.array.fill(0); usadas = 0; },
      rafaga(tr, b) {
        const dur = Math.max(1e-3, b.dur);
        if (!(tr > 0 && tr < dur)) return;
        const R = (b.radio_m || 10) * M, H = (b.alto_m || 5) * M, sm = b.semilla || 0, k = b.k === undefined ? 1 : b.k;
        for (let j = 0; j < (b.cuantas || 30) && usadas < N; j++, usadas++) {
          const h1 = ctx.hash(j + sm * 131, 3), h2 = ctx.hash(j + sm * 131, 7), h3 = ctx.hash(j + sm * 131, 11), h4 = ctx.hash(j + sm * 131, 17);
          const u = Math.min(1, Math.max(0, (tr / dur - h3 * 0.18) / (1 - h3 * 0.18)));
          if (u <= 0) { A.aK.setX(usadas, 0); continue; }
          const sale = 1 - Math.pow(1 - u, 2.2), ang = h1 * Math.PI * 2, r = R * T.abre * (0.25 + 0.75 * h2) * sale;
          // la altura: lo que sube frenando y, en lo que cae, el arco de algo lanzado (nunca bajo el suelo)
          const alto = Math.max(0, T.cae > 0 ? H * (0.4 + 0.6 * h4) * 4 * u * (1 - u) : H * T.sube * (0.4 + 0.6 * h4) * sale);
          const p = ctx.V3(b.x + Math.cos(ang) * r, b.y + Math.sin(ang) * r, 0);
          A.position.setXYZ(usadas, p.x, p.y + (b.lev || 0) * M + 0.15 * M + alto, p.z);
          A.aTam.setX(usadas, (b.radio_m || 10) * M * T.tam * (0.6 + 0.8 * h4) * (1 + T.crece * u));
          A.aK.setX(usadas, k * T.op * Math.min(1, u * 9) * Math.pow(1 - u, T.cae > 0 ? 0.6 : 1.3));
        }
      },
      listo() { mat.uniforms.uPx.value = ctx.cuadro ? ctx.cuadro.pxKm : 1; A.position.needsUpdate = A.aK.needsUpdate = A.aTam.needsUpdate = true; },
    };
  }
  MAQ.PARTICULAS = { nube, TIPOS };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
