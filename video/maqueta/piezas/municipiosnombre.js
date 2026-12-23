// Pieza «municipiosnombre» (ficha: municipiosnombre.json; reglas: scripts/maqueta_tipos/municipiosnombre.py): los 340
// municipios como puntos de luz tenues, uno por cabecera. Tres fases (la fase manda; sin evento, sus parámetros):
//   encender        — los del `grupo` (por defecto los de nombre de santo) suben al acento, cada uno en su turno fijo;
//   separar_prefijo — los Santa pasan a un segundo tono; los Santo y Santiago bajan (la voz cuenta San y Santa);
//   pares           — cada nombre repetido en dos departamentos se une con un arco que crece y late; los de santo en el
//                     acento, los demás tenues; lo que no es par se atenúa. Con `pares_solo` (nombres), solo esos pares
//                     se dibujan: su arco más alto, grueso y claro, sus dos puntos en el acento; los otros ni arco ni luz.
// Lo que se lee (cuántos, cuáles) va en la capa 2D: aquí no hay texto. Publica MAQ.MUNICIPIOSNOMBRE.piezas[id].estado(t).
(function (MAQ) {
  const FRAG_ARCO = `uniform vec3 cColor; uniform float uAlfa, uHasta, uLate; varying float vLado, vS;
    void main(){ if (vS > uHasta) discard;
      float a = uAlfa * smoothstep(0.0, 0.6, 1.0 - abs(vLado));
      float pulso = exp(-pow((fract(vS - uLate) - 0.5) * 7.0, 2.0));
      a *= 0.65 + 0.55 * pulso; a *= smoothstep(0.0, 0.04, uHasta - vS + 0.04);
      vec3 c = cColor * (1.0 + 0.35 * pulso); c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, a); }`;

  MAQ.MUNICIPIOSNOMBRE = MAQ.MUNICIPIOSNOMBRE || { piezas: {} };

  MAQ.PIEZAS.municipiosnombre = {
    orden: 52,
    armar(ctx, piezas) {
      const { THREE, lin, COL, CFG, ES, scene, hash } = ctx, S = ctx.superficieVista(ctx.altura);
      const cLuz = lin(COL.luces), cAc = lin(COL.acento), cDos = lin(COL.secundario), cBorde = lin(COL.linea || COL.fondo);
      const LC = CFG.luces || { km: 900, min_px: 3, max_px: 14, fuerza: 1 };
      return piezas.map((p, ip) => {
        const P = p.puntos, n = P.length, lev = 0.45;
        const pos = new Float32Array(n * 3), peso = new Float32Array(n), col = new Float32Array(n * 3);
        P.forEach((q, i) => { pos.set([q[0], S(q[0], q[1]) + lev, -q[1]], 3 * i); peso[i] = 0.25; });
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aPeso", new THREE.BufferAttribute(peso, 1));
        g.setAttribute("aInt", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
        const m = new THREE.ShaderMaterial({
          uniforms: { cBorde: { value: cBorde }, uEsc: { value: 1 }, uKm: { value: LC.km * p.tamano_punto }, uMin: { value: Math.max(3, LC.min_px) * p.tamano_punto },
            uMax: { value: LC.max_px * p.tamano_punto }, uAditivo: { value: ES.aditivo ? 1 : 0 }, uFuerza: { value: LC.fuerza } },
          transparent: true, depthWrite: false, depthTest: true, blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: `attribute float aPeso, aInt; attribute vec3 aCol; uniform float uEsc, uKm, uMin, uMax; varying float vInt; varying vec3 vCol;
            void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vInt = aInt; vCol = aCol;
              gl_PointSize = aInt <= 0.001 ? 0.0 : clamp(uKm * (0.45 + 0.75 * aPeso) * uEsc / max(-mv.z, 1.0), uMin * max(1.0, aPeso), uMax * max(1.0, aPeso)) * (0.75 + 0.35 * min(aInt, 1.4)); }`,
          fragmentShader: `uniform vec3 cBorde; uniform float uAditivo, uFuerza; varying float vInt; varying vec3 vCol;
            vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); }
            void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
              if (uAditivo > 0.5) { float a = (exp(-r * r * 4.0) * 0.45 + exp(-r * r * 30.0)) * min(vInt, 2.4) * uFuerza * (1.0 - smoothstep(0.8, 1.0, r)); gl_FragColor = vec4(srgb(vCol), a); }
              else { float a = (1.0 - smoothstep(0.42, 0.5, r)) * clamp(vInt * 1.2, 0.0, 1.0); vec3 c = mix(vCol, cBorde, smoothstep(0.27, 0.34, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(c), a); } }` });
        const puntos = new THREE.Points(g, m); puntos.frustumCulled = false; puntos.renderOrder = 9; scene.add(puntos);
        // los arcos: uno por par (dos municipios con el mismo nombre en dos departamentos), alto según lo que separa
        const solo = Array.isArray(p.pares_solo), elegido = (pr) => !solo || pr[3] === 1;
        const arcos = p.pares.map((pr, k) => [pr, k]).filter(([pr]) => elegido(pr)).map(([pr, k]) => {
          const a = P[pr[0]], b = P[pr[1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), N = 64, pts = [];
          const h = solo ? 2.5 + Math.min(16, 0.08 * L) : 1.2 + Math.min(9, 0.045 * L);
          for (let j = 0; j <= N; j++) { const u = j / N, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
            const z = S(a[0], a[1]) * (1 - u) + S(b[0], b[1]) * u + lev + h * Math.sin(Math.PI * u);
            pts.push({ v: new THREE.Vector3(x, Math.max(z, S(x, y) + lev), -y), s: u, salto: j === N }); }
          const santo = !!pr[2], ancho = solo ? 6.5 : santo ? 2.6 : 1.6;
          const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: ancho }, cColor: { value: solo || santo ? cAc.clone() : cDos.clone() },
            uAlfa: { value: 0 }, uHasta: { value: 0 }, uLate: { value: 0 } }, vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG_ARCO,
            transparent: true, depthWrite: false, blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
          const me = new THREE.Mesh(ctx.geoCinta(pts), mat); me.frustumCulled = false; me.renderOrder = 8; scene.add(me);
          ctx.registrarCinta(mat, ancho, 1);
          return { mat, santo, solo, h: solo ? 0.15 * hash(ip * 31 + k, 7) : hash(ip * 31 + k, 7) };
        });
        // turno fijo de cada punto al encenderse (seek puro: sale del índice, no de un reloj)
        const turno = P.map((q, i) => 0.55 * hash(i + 17 * ip, 3)), fase = P.map((q, i) => 6.283 * hash(i, 5));
        const santoPar = new Map(), parVivo = new Set();
        p.pares.forEach((pr) => { santoPar.set(P[pr[0]][3], !!pr[2]); if (elegido(pr)) parVivo.add(P[pr[0]][3]); });
        const est = { p, P, puntos, arcos, turno, fase, santoPar, parVivo, solo, cLuz, cAc, cDos, ultimo: null };
        // lo que publica para un evento o para la capa: en qué va cada fase y qué municipios están encendidos
        MAQ.MUNICIPIOSNOMBRE.piezas[p.id] = { cuentas: p.cuentas, estado: () => est.ultimo };
        return est;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx, sv = (a, b, x) => ctx.suave(a, b, x);
      for (const L of lista) {
        const { p, P, puntos, arcos, turno, fase, santoPar, parVivo, solo, cLuz, cAc, cDos } = L;
        const lee = (nombre, par) => (ctx.faseEscrita && ctx.faseEscrita(p.id, nombre) ? clamp(ctx.fase(p.id, nombre), 0, 1) : clamp(par || 0, 0, 1));
        const E = lee("encender", p.encender), Sp = lee("separar_prefijo", p.separar_prefijo), Pk = lee("pares", p.pares_k);
        const br = (ctx.cuadro.brillo && ctx.cuadro.brillo[p.id]) || 1;
        const A = puntos.geometry.attributes.aInt, C = puntos.geometry.attributes.aCol, W = puntos.geometry.attributes.aPeso;
        const c = new ctx.THREE.Color(); let on = 0;
        P.forEach((q, i) => {
          const clase = q[2], par = q[3], mb = q[4];
          // tenue: todos, con un titilar leve y fijo por punto
          let v = 0.42 + 0.06 * Math.sin(t * 1.1 + fase[i]), w = 0.45;
          c.copy(cLuz);
          const e = mb ? sv(0, 1, (E - turno[i]) / 0.45) : 0;
          if (e > 0) { c.lerp(cAc, e); v += (1.15 - v) * e; w += 0.45 * e; }
          if (mb && Sp > 0) {
            if (clase === 2) c.lerp(cDos, Sp);
            else if (clase >= 3) { v *= 1 - 0.5 * Sp; c.lerp(cLuz, 0.6 * Sp); w -= 0.2 * Sp; }
          }
          if (Pk > 0) {
            if (par >= 0 && parVivo.has(par)) {
              const santo = solo || !!santoPar.get(par);
              const late = 1 + 0.28 * Math.sin(t * 5.2 + par * 1.7);
              const meta = solo ? 1.9 : santo ? 1.25 : 0.8, ww = solo ? 2.2 : 0.6;
              c.lerp(santo ? cAc : cDos, Pk * (santo ? 1 : 0.7)); v += (meta * late - v) * Pk; w += (ww - w) * Pk;
            } else { v *= 1 - 0.55 * Pk; w *= 1 - 0.4 * Pk; }
          }
          if (e > 0.5) on++;
          A.array[i] = v * br; W.array[i] = w; C.array[3 * i] = c.r; C.array[3 * i + 1] = c.g; C.array[3 * i + 2] = c.b;
        });
        A.needsUpdate = true; C.needsUpdate = true; W.needsUpdate = true;
        puntos.material.uniforms.uEsc.value = ctx.cuadro.pxKm;
        arcos.forEach((a) => {
          const k = sv(0, 1, (Pk - 0.35 * a.h) / 0.6);
          a.mat.uniforms.uHasta.value = k * 1.02;
          a.mat.uniforms.uAlfa.value = (a.solo ? 1 : a.santo ? 0.9 : 0.42) * Math.min(1, k * 3) * br;
          a.mat.uniforms.uLate.value = t * 0.45 + a.h;
        });
        L.ultimo = { encender: E, separar_prefijo: Sp, pares: Pk, encendidos: on };
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
