// Pieza «areaprotegida» (ficha: areaprotegida.json; reglas: scripts/maqueta_tipos/areaprotegida.py): el polígono REAL de
// un área protegida (GeoJSON verificado: WDPA, CONAP) sobre el relieve del país. Tres capas:
//  - el RELLENO: una malla en rejilla pegada a la superficie que se ve, recortada al polígono por la distancia firmada al
//    borde (cada vértice la lleva: el filo sale limpio aunque la rejilla sea gruesa). Tenue, con un rayado fino fijo en el
//    mundo (el de un mapa de áreas), un resplandor hacia adentro junto al borde y, ya cerrado el trazo, una luz lenta que
//    lo cruza (vida, pura de t);
//  - el BORDE en tinta: una cinta oscura debajo, el halo y la línea del color (acento o secundario), con una punta clara
//    que avanza mientras se TRAZA y, ya cerrado, un destello que lo recorre despacio;
//  - el trazo: la fase «dibujar» (0–1; el evento genérico `fase` con la voz; «la fase manda») o `traza_desde`/`traza_hasta`
//    o el parámetro `dibujar`. Empieza en el punto del borde más cercano a `desde` (el lugar «<id>.borde») y da la vuelta.
// «resaltar» por su id la tiñe: el relleno sube y se aviva, el borde se engruesa. De noche el borde y el halo emiten.
// Sin texto en el 3D: el nombre va en la capa 2D («<id>.centro»). Publica MAQ.AREAPROTEGIDA.piezas[id] = {centro, caja,
// largo, dibujado(t)}. Seek puro: todo sale de t y de los eventos del maqueta.json.
(function (MAQ) {
  MAQ.AREAPROTEGIDA = MAQ.AREAPROTEGIDA || { piezas: {} };
  const VEL_LUZ = 0.07;      // vueltas del destello del borde por segundo (ilustrativo)
  const VERT_R = `attribute float aD; varying float vD; varying vec3 vPos;
    void main(){ vD = aD; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FRAG_R = `uniform vec3 cTono, cLuz; uniform float uAlfa, uFilo, uGlow, uRaya, uBr, uBarre, uL, uNoche; uniform vec2 uDir;
    varying float vD; varying vec3 vPos;
    void main(){
      if (vD <= 0.0 || uAlfa <= 0.0) discard;
      float filo = smoothstep(0.0, uFilo, vD);
      float glow = exp(-vD / uGlow);                                       // más vivo junto al borde
      float q = (vPos.x - vPos.z) / uRaya;                                 // rayado diagonal fijo en el mundo
      float r = smoothstep(0.32, 0.5, abs(fract(q) - 0.5));
      float b = dot(vec2(vPos.x, -vPos.z), uDir);                          // la luz lenta que cruza el área
      float barre = uBarre * exp(-pow((b - uL) / (uGlow * 2.5), 2.0));
      vec3 c = cTono * (0.85 + 0.35 * glow + 0.25 * (uBr - 1.0)) + cLuz * (0.18 * barre + 0.05 * uNoche);
      float a = uAlfa * filo * (0.55 + 0.25 * r + 0.75 * glow + 0.35 * barre);
      if (a < 0.003) discard;
      gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), clamp(a, 0.0, 0.92));
    }`;
  const FRAG_B = `uniform vec3 cColor, cLuz; uniform float uAlfa, uDib, uPunta, uCabeza, uHalo, uL, uGiro, uDest;
    varying float vLado, vS;
    void main(){
      if (vS > uDib || uAlfa <= 0.0) discard;
      float e = 1.0 - abs(vLado);
      float cab = uCabeza * exp(-pow((uDib - vS) / uPunta, 2.0));
      float g = fract((vS - uGiro) / max(uL, 1e-3));
      float dest = uDest * exp(-pow(min(g, 1.0 - g) * uL / (uPunta * 3.0), 2.0));
      float a = uHalo > 0.5 ? pow(e, 2.2) * uAlfa * (1.0 + 1.8 * cab + dest) : smoothstep(0.0, 0.5, e) * uAlfa;
      vec3 c = mix(cColor, cLuz, clamp(0.75 * cab + 0.45 * dest, 0.0, 1.0));
      if (a < 0.003) discard;
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
    }`;

  // distancia firmada (km) de (x, y) al borde: + dentro, − fuera (par-impar: los huecos quedan fuera)
  function firmada(x, y, A) {
    let d = 1e18, dentro = false;
    for (const an of A) {
      for (let i = 0, n = an.length, j = n - 1; i < n; j = i++) {
        const ax = an[j][0], ay = an[j][1], bx = an[i][0], by = an[i][1];
        if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) dentro = !dentro;
        const dx = bx - ax, dy = by - ay, h = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-12)));
        const ex = x - ax - dx * h, ey = y - ay - dy * h, q = ex * ex + ey * ey;
        if (q < d) d = q;
      }
    }
    d = Math.sqrt(d);
    return dentro ? d : -d;
  }

  MAQ.PIEZAS.areaprotegida = {
    orden: 9,
    armar(ctx, piezas) {
      const { THREE, CFG, COL, ES, lin, clamp, scene } = ctx;
      const S = ctx.superficieVista(ctx.altura);
      const noche = ES.noche ? 1 : 0, lev = ES.cubos ? 0.3 : 0.2;
      const anchoF = (CFG.frontera && CFG.frontera.ancho) || 1.6;
      return piezas.map((p, ip) => {
        const tono = lin(COL[p.color] || COL.acento), luz = lin(COL.luz || COL.secundario), tinta = lin(COL.linea);
        const [x0, y0, x1, y1] = p.caja, W = x1 - x0, Hh = y1 - y0, L = Math.sqrt(Math.max(1, W * Hh));
        // ---- el relleno: rejilla sobre la caja, cada vértice con su distancia firmada al borde
        const h = clamp(L / 120, 0.2, 3), nx = Math.ceil(W / h) + 2, ny = Math.ceil(Hh / h) + 2;
        const gx0 = x0 - h, gy0 = y0 - h, D = new Float32Array((nx + 1) * (ny + 1));
        const pos = new Float32Array((nx + 1) * (ny + 1) * 3);
        for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
          const k = j * (nx + 1) + i, x = gx0 + i * h, y = gy0 + j * h;
          D[k] = firmada(x, y, p.anillos);
          pos[3 * k] = x; pos[3 * k + 1] = S(x, y) + lev * 0.6; pos[3 * k + 2] = -y;
        }
        const idx = [];
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
          if (Math.max(D[a], D[b], D[c], D[d]) <= 0) continue;
          idx.push(a, b, c, b, d, c);          // de frente hacia arriba
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        g.setAttribute("aD", new THREE.BufferAttribute(D, 1));
        g.setIndex(pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
        const ang = 0.6 + 0.4 * ctx.hash(ip, 7);
        const matR = new THREE.ShaderMaterial({
          uniforms: { ...ctx.uComun(), cTono: { value: tono.clone() }, cLuz: { value: luz.clone() }, uAlfa: { value: 0 },
            uFilo: { value: h * 0.35 }, uGlow: { value: L / 22 }, uRaya: { value: L / 34 }, uBr: { value: 1 }, uBarre: { value: 0 },
            uL: { value: 0 }, uNoche: { value: noche }, uDir: { value: new THREE.Vector2(Math.cos(ang), Math.sin(ang)) } },
          vertexShader: VERT_R, fragmentShader: ctx.GLSL_COMUN + FRAG_R, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
        const mR = new THREE.Mesh(g, matR); mR.frustumCulled = false; mR.renderOrder = 4; scene.add(mR);
        // proyección de la caja sobre la dirección de la luz que cruza (de dónde a dónde barre)
        const proy = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => x * Math.cos(ang) + y * Math.sin(ang));
        const bMin = Math.min(...proy), bMax = Math.max(...proy);
        // ---- el borde: tinta debajo, halo y línea
        const paso = clamp(p.largo / 400, 0.1, 0.8);
        const pts = ctx.pegar(p.contorno, paso, lev);
        for (const q of pts) q.v.y = S(q.v.x, -q.v.z) + lev;
        const geo = ctx.geoCinta(pts), capas = [];
        for (const cual of ["tinta", "halo", "linea"]) {
          const halo = cual === "halo", tin = cual === "tinta";
          const base = p.borde_px * (halo ? 4.2 : tin ? 1.9 : 1) * anchoF / 1.6;
          const alfa = halo ? (ES.aditivo || noche ? 0.5 : 0.26) : tin ? 0.7 : 1;
          const mat = new THREE.ShaderMaterial({
            uniforms: { ...ctx.uComun(), uAncho: { value: base }, cColor: { value: (tin ? tinta : tono).clone() }, cLuz: { value: luz.clone() },
              uAlfa: { value: alfa }, uDib: { value: 1e9 }, uPunta: { value: Math.max(0.4, p.largo * 0.012) }, uCabeza: { value: 0 },
              uHalo: { value: halo ? 1 : 0 }, uL: { value: p.largo }, uGiro: { value: 0 }, uDest: { value: 0 } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG_B, transparent: true, depthWrite: false,
            blending: halo && (ES.aditivo || noche) ? THREE.AdditiveBlending : THREE.NormalBlending });
          const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = halo ? 6 : tin ? 5 : 7; scene.add(m);
          const cn = ctx.registrarCinta(mat, base, alfa);
          capas.push({ mat, cn, base, alfa, cual });
        }
        // ¿la mueve un evento `fase` («dibujar»)? Entonces, antes de él, no se ve (A2)
        const conFase = (ctx.M.eventos || []).some((e) => e.tipo === "fase" && e.pieza === p.id && e.nombre === "dibujar");
        const S0 = { p, matR, capas, L, bMin, bMax, conFase, noche, tono, luz };
        MAQ.AREAPROTEGIDA.piezas[p.id] = { centro: ctx.lugares && ctx.lugares[p.id + ".centro"], caja: p.caja, largo: p.largo,
          dibujado: (t) => avance(S0, t, ctx) };
        return S0;
      });
    },
    en(t, lista, ctx) {
      const { clamp, suave } = ctx;
      for (const o of lista) {
        const p = o.p, f = avance(o, t, ctx), b = ctx.cuadro.brillo[p.id] || 1;
        const cerrado = f >= 0.999, trazando = f > 0 && !cerrado;
        // el relleno entra cuando el trazo se cierra (y si no hay trazo, ya está)
        const kR = suave(0.6, 1.0, f);
        const U = o.matR.uniforms;
        U.uAlfa.value = clamp(p.relleno * kR * (1 + 1.3 * (b - 1)) * (1 + 0.25 * o.noche), 0, 0.9);
        U.uBr.value = b;
        // la luz lenta cruza el área cada ~9 s, solo ya cerrada
        const per = 9, u = ((t % per) + per) % per / per, span = o.bMax - o.bMin;
        U.uL.value = o.bMin - span * 0.2 + u * span * 1.4;
        U.uBarre.value = cerrado ? 0.6 * suave(0.0, 0.15, u) * (1 - suave(0.85, 1.0, u)) : 0;
        const dib = f <= 0 ? -1 : cerrado ? 1e9 : f * p.largo;
        for (const c of o.capas) {
          const V = c.mat.uniforms;
          V.uDib.value = dib;
          V.uCabeza.value = trazando && c.cual !== "tinta" ? 1 : 0;
          V.uGiro.value = t * VEL_LUZ * p.largo;
          V.uDest.value = cerrado && c.cual !== "tinta" ? 0.6 + 0.4 * o.noche : 0;
          V.uAlfa.value = c.cual === "tinta" ? c.alfa : clamp(c.alfa * (1 + 0.6 * (b - 1)), 0, 1);
          c.cn.base = c.base * (1 + 0.8 * (b - 1));
        }
      }
    },
  };

  // cuánto del borde va trazado en t (0–1): la fase manda; si no, la ventana traza_desde/traza_hasta; si no, `dibujar`
  function avance(o, t, ctx) {
    const p = o.p, F = ctx.cuadro && ctx.cuadro.fases && ctx.cuadro.fases[p.id];
    if (F && F.dibujar !== undefined) return ctx.clamp(F.dibujar, 0, 1);
    if (p.traza_desde !== null && p.traza_desde !== undefined) {
      const t1 = p.traza_hasta !== null && p.traza_hasta !== undefined ? p.traza_hasta : p.traza_desde + 3;
      return ctx.suave(p.traza_desde, Math.max(p.traza_desde + 0.05, t1), t);
    }
    if (p.dibujar !== null && p.dibujar !== undefined) return ctx.clamp(p.dibujar, 0, 1);
    return o.conFase ? 0 : 1;
  }
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
