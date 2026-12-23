// Pieza «manglarmapa» (ficha: manglarmapa.json; reglas: scripts/maqueta_tipos/manglarmapa.py): la cobertura de manglar del
// país desde un geodato VERIFICADO (Global Mangrove Watch o el mapa forestal del INAB 2012), sobre el relieve: las franjas
// del Pacífico y las manchas de Izabal. Tres capas:
//  - el RELLENO de cada polígono, pegado a la superficie que se ve, con un grano de copas fijo en el mundo (no es textura
//    de especie: solo que se lea como bosque) y un tono que varía por mancha;
//  - el ENGROSADO: cada anillo exterior lleva una cinta de ancho en píxeles (tinta debajo, línea del color y halo), para
//    que una mancha de 1 km se lea a 300–1000 km;
//  - el DIBUJO de oeste a este: un frente (la coordenada este) que avanza con la fase «dibujar» (0–1; el evento genérico
//    `fase`, «la fase manda») o con `dibujar`/`dibujar_dur`; lo que queda al este del frente no se ve, y el frente lleva
//    una punta clara. Ya dibujado, una luz lenta recorre la costa de oeste a este (vida, pura de t).
// «resaltar» por su id: el relleno se aviva y la línea se engruesa. De noche la línea y el halo emiten.
// Sin texto en el 3D: la fuente y la cifra van en la capa 2D. Publica MAQ.MANGLARMAPA.piezas[id] = {caja, avance(t)}.
// Seek puro: todo sale de t (el frente, la punta, la luz) y de la fase del cuadro.
(function (MAQ) {
  MAQ.MANGLARMAPA = MAQ.MANGLARMAPA || { piezas: {} };
  const PER_LUZ = 8.0;        // segundos que tarda la luz en recorrer la costa ya dibujada (ilustrativo)

  const VERT_R = `attribute float aVar; varying float vVar; varying vec3 vPos;
    void main(){ vVar = aVar; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FRAG_R = `uniform vec3 cTono, cOsc, cLuz; uniform float uAlfa, uFrente, uPunta, uCabeza, uBr, uL, uLuz, uCopaKm, uNoche;
    varying float vVar; varying vec3 vPos;
    void main(){
      if (vPos.x > uFrente || uAlfa <= 0.0) discard;
      vec2 q = vec2(vPos.x, -vPos.z) / uCopaKm;                             // copas: un grano de puntos fijo en el mundo
      vec2 f = fract(q + 0.5 * sin(floor(q.yx) * 1.7)) - 0.5;
      float copa = 1.0 - smoothstep(0.18, 0.42, length(f));
      vec3 c = mix(cOsc, cTono, 0.55 + 0.35 * copa) * (0.86 + 0.28 * vVar) * uBr;
      float cab = uCabeza * exp(-pow((uFrente - vPos.x) / uPunta, 2.0));
      float luz = uLuz * exp(-pow((vPos.x - uL) / (uPunta * 4.0), 2.0));
      c = mix(c, cLuz, clamp(0.7 * cab + 0.3 * luz + 0.08 * uNoche, 0.0, 1.0));
      float a = uAlfa * (0.8 + 0.2 * copa) + 0.3 * cab;
      gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), clamp(a, 0.0, 0.97));
    }`;
  // la cinta del engrosado: vS es la coordenada este (las reglas ponen s = x), así el frente la corta igual que al relleno
  const FRAG_B = `uniform vec3 cColor, cLuz; uniform float uAlfa, uFrente, uPunta, uCabeza, uHalo, uL, uLuz;
    varying float vLado, vS;
    void main(){
      if (vS > uFrente || uAlfa <= 0.0) discard;
      float e = 1.0 - abs(vLado);
      float cab = uCabeza * exp(-pow((uFrente - vS) / uPunta, 2.0));
      float luz = uLuz * exp(-pow((vS - uL) / (uPunta * 4.0), 2.0));
      float a = uHalo > 0.5 ? pow(e, 2.0) * uAlfa * (1.0 + 2.0 * cab + 0.8 * luz) : smoothstep(0.0, 0.5, e) * uAlfa;
      vec3 c = mix(cColor, cLuz, clamp(0.8 * cab + 0.4 * luz, 0.0, 1.0));
      if (a < 0.003) discard;
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
    }`;

  // cuánto va dibujado en t (0–1): la fase manda; si un evento `fase` la mueve más tarde, antes de él nada (A2);
  // si no, la ventana dibujar … dibujar + dibujar_dur; sin nada de eso, entero
  function avance(p, t, ctx) {
    if (ctx.faseEscrita(p.id, "dibujar")) return ctx.clamp(ctx.fase(p.id, "dibujar"), 0, 1);
    if (p.fase_t !== null && p.fase_t !== undefined) return t < p.fase_t ? 0 : 1;
    if (p.dibujar !== null && p.dibujar !== undefined) {
      const d = Math.max(0.2, p.dibujar_dur || 3.5);
      return ctx.clamp((t - p.dibujar) / d, 0, 1);
    }
    return 1;
  }

  MAQ.PIEZAS.manglarmapa = {
    orden: 9,
    armar(ctx, piezas) {
      const { THREE, CFG, COL, ES, lin, scene, clamp } = ctx;
      const S = ctx.superficieVista(ctx.altura);
      const noche = ES.noche || ctx.noche ? 1 : 0, lev = ES.cubos ? 0.3 : 0.14;
      const anchoF = (CFG.frontera && CFG.frontera.ancho) || 1.6;
      return piezas.map((p, ip) => {
        const tono = p.color === "verde" ? ctx.tonos.bien.clone() : lin(COL[p.color] || COL.acento);
        const luz = lin(COL.luz || COL.secundario), tinta = lin(COL.linea);
        const osc = tono.clone().multiplyScalar(0.55).lerp(lin(COL.tierra_baja || COL.linea), 0.25);
        const [x0, , x1] = p.caja, ancho = Math.max(1, x1 - x0);
        // ---- el relleno: cada polígono triangulado (con sus huecos), pegado a lo que se ve
        const pos = [], vr = [], idx = [];
        p.poligonos.forEach((pol, k) => {
          const aV = (f) => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push(new THREE.Vector2(f[i], f[i + 1])); return o; };
          const ext = aV(pol[1]), huecos = pol.slice(2).map(aV);
          if (ext.length < 3) return;
          const tris = THREE.ShapeUtils.triangulateShape(ext, huecos), todos = ext.concat(...huecos), v0 = pos.length / 3;
          const var_ = ctx.hash(k + 31 * ip, 5);
          for (const q of todos) { pos.push(q.x, S(q.x, q.y) + lev * 0.6, -q.y); vr.push(var_); }
          for (const t of tris) idx.push(v0 + t[0], v0 + t[1], v0 + t[2]);
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute("aVar", new THREE.BufferAttribute(new Float32Array(vr), 1));
        g.setIndex(pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
        const punta = clamp(ancho * 0.03, 1.5, 12);
        const matR = new THREE.ShaderMaterial({
          uniforms: { ...ctx.uComun(), cTono: { value: tono.clone() }, cOsc: { value: osc }, cLuz: { value: luz.clone() },
            uAlfa: { value: 0.9 }, uFrente: { value: 1e9 }, uPunta: { value: punta }, uCabeza: { value: 0 }, uBr: { value: 1 },
            uL: { value: -1e9 }, uLuz: { value: 0 }, uCopaKm: { value: 0.45 }, uNoche: { value: noche } },
          vertexShader: VERT_R, fragmentShader: ctx.GLSL_COMUN + FRAG_R, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
        const mR = new THREE.Mesh(g, matR); mR.frustumCulled = false; mR.renderOrder = 4; scene.add(mR);
        // ---- el engrosado: tinta debajo, línea del color y halo, sobre los anillos exteriores
        const pts = ctx.pegar(p.lineas, 0.5, lev);
        for (const q of pts) q.v.y = S(q.v.x, -q.v.z) + lev;
        const geo = ctx.geoCinta(pts), capas = [];
        let principal = null;
        for (const cual of ["tinta", "halo", "linea"]) {
          const halo = cual === "halo", tin = cual === "tinta";
          const base = p.engrosar * (halo ? 3.2 : tin ? 1.55 : 1) * anchoF / 1.6;
          const alfa = halo ? (ES.aditivo || noche ? 0.55 : 0.3) : tin ? (noche ? 0.45 : 0.6) : 1;
          const col = tin ? tinta : noche ? tono.clone().lerp(luz, 0.18) : tono;
          const mat = new THREE.ShaderMaterial({
            uniforms: { ...ctx.uComun(), uAncho: { value: base }, cColor: { value: col.clone() }, cLuz: { value: luz.clone() },
              uAlfa: { value: alfa }, uFrente: { value: 1e9 }, uPunta: { value: punta }, uCabeza: { value: 0 },
              uHalo: { value: halo ? 1 : 0 }, uL: { value: -1e9 }, uLuz: { value: 0 } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG_B, transparent: true, depthWrite: false,
            blending: halo && (ES.aditivo || noche) ? THREE.AdditiveBlending : THREE.NormalBlending });
          const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = halo ? 6 : tin ? 5 : 7; scene.add(m);
          const cn = ctx.registrarCinta(mat, base, alfa);
          if (cual === "linea") principal = cn;
          capas.push({ mat, cn, base, alfa, cual });
        }
        ctx.linea(p.id, principal);
        const o = { p, matR, capas, x0, x1, ancho, punta, noche };
        MAQ.MANGLARMAPA.piezas[p.id] = { caja: p.caja, avance: (t) => avance(p, t, ctx) };
        return o;
      });
    },
    en(t, lista, ctx) {
      const { clamp, suave } = ctx;
      for (const o of lista) {
        const p = o.p, f = avance(p, t, ctx), b = ctx.cuadro.brillo[p.id] || 1;
        const listo = f >= 0.999, dibujando = f > 0 && !listo;
        // el frente: de un poco al oeste de la primera mancha a un poco al este de la última
        const frente = f <= 0 ? -1e9 : listo ? 1e9 : o.x0 - o.punta + f * (o.ancho + 2 * o.punta);
        // la luz lenta, ya dibujado: recorre la costa de oeste a este cada PER_LUZ segundos (y entra suave)
        const u = ((t % PER_LUZ) + PER_LUZ) % PER_LUZ / PER_LUZ;
        const L = o.x0 - o.ancho * 0.1 + u * o.ancho * 1.2;
        const kLuz = listo ? 0.9 * suave(0.0, 0.12, u) * (1 - suave(0.88, 1.0, u)) : 0;
        const R = o.matR.uniforms;
        R.uFrente.value = frente; R.uCabeza.value = dibujando ? 1 : 0; R.uBr.value = 1 + 0.3 * (b - 1);
        R.uL.value = L; R.uLuz.value = kLuz; R.uAlfa.value = clamp(0.9 * (1 + 0.1 * (b - 1)), 0, 0.97);
        for (const c of o.capas) {
          const V = c.mat.uniforms;
          V.uFrente.value = frente; V.uL.value = L;
          V.uCabeza.value = dibujando && c.cual !== "tinta" ? 1 : 0;
          V.uLuz.value = c.cual === "tinta" ? 0 : kLuz * (1 + 0.4 * o.noche);
          V.uAlfa.value = c.cual === "tinta" ? c.alfa : clamp(c.alfa * (1 + 0.6 * (b - 1)), 0, 1);
          c.cn.base = c.base * (1 + 0.8 * (b - 1));
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
