// Pieza «mapadato» (ficha: mapadato.json; reglas: scripts/maqueta_tipos/mapadato.py): el mapa de un dato (/relieve). Los
// departamentos (o los municipios de UN departamento) pintados SOBRE EL RELIEVE, cada uno con su borde, en un gradiente
// por su valor: el peor en el acento. Visto desde arriba se lee cada unidad; con la cámara inclinada sigue siendo maqueta
// (el relieve sombrea el color). Lo que pasa en el tiempo lo dicen los eventos «mapear» de esta pieza (pintarse,
// encenderse, levantarse, mostrar el cambio): el estado de cada unidad en `t` se calcula recorriendo esos eventos desde
// cero en cada cuadro (seek puro). Una unidad levantada es un bloque: sube su cara, salen sus paredes y deja su sombra.
(function (MAQ) {
  const suelo = (ctx) => ctx.superficieVista(ctx.altura);
  // el contorno de lo encendido (usuario, 2026-12-07): el límite oficial trae zigzags de cientos de metros; una cinta de
  // ancho en píxeles que los sigue punto a punto se quiebra en esquirlas (ruido en la orilla). Este anillo lo simplifica
  // (Douglas–Peucker, tolerancia `eps`) y lo redondea (Chaikin, 2 pasadas): la misma forma, una orilla limpia
  function anilloSuave(r, eps) {
    const pts = r.slice(0, -1), n = pts.length;
    if (n < 4) return r;
    const dist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1e-9;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
      return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const dp = (a, b, out) => { let m = -1, k = -1; for (let i = a + 1; i < b; i++) { const d = dist(pts[i], pts[a], pts[b % n]); if (d > m) { m = d; k = i; } }
      if (m > eps) { dp(a, k, out); dp(k, b, out); } else out.push(pts[a]); };
    const h = Math.floor(n / 2), out = []; dp(0, h, out); dp(h, n, out);
    // densificar ANTES de redondear: Chaikin corta cada esquina un cuarto del tramo, y en un lado largo y recto (la frontera
    // con México en Petén) eso se comía la esquina entera; con tramos de ≤ eps solo se redondea lo de unos cientos de metros
    let q = []; const base = out.length >= 4 ? out : pts;
    for (let i = 0; i < base.length; i++) { const a = base[i], b = base[(i + 1) % base.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / eps));
      for (let j = 0; j < k; j++) q.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
    for (let it = 0; it < 2; it++) { const z = [];
      for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length];
        z.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); }
      q = z; }
    return [...q, q[0]];
  }
  // un polígono [x0, y0, …] → triángulos de lados ≤ `max` (lo mismo que piezas/lagos.js: cada lado largo se parte por
  // su punto medio, sin costuras), para que la cara siga el relieve
  function teselar(THREE, flat, max) {
    const pts = []; for (let i = 0; i + 1 < flat.length; i += 2) pts.push(new THREE.Vector2(flat[i], flat[i + 1]));
    if (pts.length < 3) return [];
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    let tris = THREE.ShapeUtils.triangulateShape(pts, []).map((t) => t.map((i) => [pts[i].x, pts[i].y]));
    const largo = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) > max, medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let vuelta = 0; vuelta < 10; vuelta++) {
      const out = []; let partio = false;
      for (const [a, b, c] of tris) {
        const ab = largo(a, b), bc = largo(b, c), ca = largo(c, a), n = ab + bc + ca;
        if (!n) { out.push([a, b, c]); continue; }
        partio = true;
        const mab = ab && medio(a, b), mbc = bc && medio(b, c), mca = ca && medio(c, a);
        if (n === 3) out.push([a, mab, mca], [mab, b, mbc], [mca, mbc, c], [mab, mbc, mca]);
        else if (n === 2) { if (!ab) out.push([a, b, mbc], [a, mbc, mca], [mca, mbc, c]); else if (!bc) out.push([a, mab, mca], [mab, b, c], [mab, c, mca]); else out.push([a, mab, c], [mab, mbc, c], [mab, b, mbc]); }
        else if (ab) out.push([a, mab, c], [mab, b, c]); else if (bc) out.push([a, b, mbc], [a, mbc, c]); else out.push([a, b, mca], [mca, b, c]);
      }
      tris = out; if (!partio) break;
    }
    return tris;
  }
  // el color en sRGB (perceptual) y de vuelta a lineal: el gradiente se reparte por cómo se VE, no por la luz física (en
  // lineal, de lo oscuro al acento casi todo el tramo ya se ve pleno y el mapa salía en dos tonos)
  const aS = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  const aL = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const srgb = (c) => [aS(c.r), aS(c.g), aS(c.b)];
  const mezcla = (THREE, a, b, k) => new THREE.Color(aL(a[0] + (b[0] - a[0]) * k), aL(a[1] + (b[1] - a[1]) * k), aL(a[2] + (b[2] - a[2]) * k));
  // aPared: 1 en las paredes (su sombra la da la luz sobre su cara, no el relieve), 0 en la cara de arriba
  const VERT = "attribute float aSh, aTop, aPared; uniform float uLift; varying float vSh, vPared; varying vec3 vPos;" +
    " void main(){ vSh = aSh; vPared = aPared; vec3 p = position + vec3(0.0, aTop * uLift, 0.0); vPos = (modelMatrix * vec4(p, 1.0)).xyz;" +
    " gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }";

  // oficio ≤ 4: el mapa como se entregó hasta el 2026-12-12 (los videos ya publicados se re-renderizan igual)
  const V4 = {
    armar(ctx, piezas) {
      const { THREE, COL, CFG, lin } = ctx, S = suelo(ctx);
      // de dónde viene la luz, en el plano (para sombrear las paredes de un bloque levantado)
      const LZ = (() => { const l = ctx.luzDir || { x: -0.5, z: 0.5 }, n = Math.hypot(l.x, l.z) || 1; return { x: l.x / n, z: l.z / n }; })();
      const fondo = lin(COL.fondo), crema = lin(COL.secundario), acento = lin(COL.acento);
      const C = {
        neutro: fondo.clone().lerp(crema, 0.2),
        bajo: fondo.clone().lerp(crema, 0.3),
        apagado: fondo.clone().lerp(crema, 0.1),
        acento, crema, fondo,
      };
      // el gradiente continuo (perceptual): del extremo bajo —el acento apagado, casi el gris del fondo— al acento pleno.
      // Cada unidad lleva su propio tono según su `t` (0–1 dentro del mínimo y el máximo de `valores`)
      const sF = srgb(fondo), sC = srgb(crema), sA = srgb(acento);
      const sBajo = sF.map((f, i) => f + (sA[i] - f) * 0.2 + (sC[i] - f) * 0.1);
      const sAlto = sA.map((a) => Math.min(1, a * 1.04 + 0.02));
      C.grad = (t) => mezcla(THREE, sBajo, sAlto, Math.max(0, Math.min(1, t)));
      // atenuada (al encender otras): hacia el fondo en sRGB, conservando su claridad relativa (el orden se sigue leyendo)
      C.atenuar = (c, k) => mezcla(THREE, srgb(c), sF, 0.62 * k);
      // lo encendido o levantado EMITE (la hora no lo tiñe, como las ventanas de noche): sigue visible bajo el velo del cierre
      // Un bloque levantado es SÓLIDO: la cara emite (uLuz), pero las paredes no se aclaran con ella (vPared): quedan en su
      // sombra de luz, más oscuras que la tapa, y así se lee el volumen
      const FRAG = ctx.GLSL_COMUN + "uniform vec3 cCol; uniform float uBrillo, uLuz; varying float vSh, vPared; varying vec3 vPos;" +
        " void main(){ vec3 c = cCol * mix(mix(vSh, 0.5 + 0.5 * vSh, uLuz), vSh, vPared) * uBrillo; c *= mix(vec3(1.0), vec3(1.0) / max(uHora, vec3(0.05)), clamp(uLuz, 0.0, 1.0));" +
        " gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }";
      const FRAG_SOMBRA = "uniform float uAlfa; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, uAlfa); }";
      // la luz del relieve sobre la cara: la misma del estilo (ctx.sombra), suavizada para que el color del dato mande
      const sh = (x, y) => { const h = 0.8, sx = (S(x + h, y) - S(x - h, y)) / (2 * h), sy = (S(x, y + h) - S(x, y - h)) / (2 * h), L = Math.hypot(sx, 1, sy);
        return 0.55 + 0.45 * Math.min(1.15, ctx.sombra(-sx / L, 1 / L, sy / L)); };
      return piezas.map((p) => {
        const muni = p.nivel === "municipio", max = muni ? 0.9 : 1.5, lev = 0.35 * Math.max(1, ctx.EXAG / 3), paso = muni ? 0.8 : 1.5;
        const evs = (ctx.M.eventos || []).filter((e) => e && e.tipo === "mapear" && e.pieza === p.id);
        const U = p.unidades.map((u) => {
          // la cara (sobre el relieve) y las paredes (de la cara hacia abajo: salen al levantarse)
          const pos = [], ash = [], atop = [], apar = [], idx = [], visto = new Map();
          const vert = (q) => { const k = q[0] + "," + q[1]; let i = visto.get(k);
            if (i === undefined) { i = pos.length / 3; pos.push(q[0], S(q[0], q[1]) + lev, -q[1]); ash.push(sh(q[0], q[1])); atop.push(1); apar.push(0); visto.set(k, i); } return i; };
          for (const an of u.anillos) for (const t of teselar(THREE, an, max)) idx.push(vert(t[0]), vert(t[1]), vert(t[2]));
          const bordes = [];
          for (const an of u.anillos) {
            const n = an.length / 2, ring = [];
            for (let i = 0; i <= n; i++) { const a = [an[2 * (i % n)], an[2 * (i % n) + 1]]; if (i) { const b = ring[ring.length - 1], L = Math.hypot(a[0] - b[0], a[1] - b[1]), k = Math.ceil(L / paso);
              for (let j = 1; j < k; j++) ring.push([b[0] + (a[0] - b[0]) * j / k, b[1] + (a[1] - b[1]) * j / k]); } ring.push(a); }
            // el sentido del anillo, para saber hacia dónde mira cada pared (afuera)
            let area = 0; for (let i = 0; i + 1 < ring.length; i++) area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
            const fuera = area > 0 ? 1 : -1;
            for (let i = 0; i + 1 < ring.length; i++) {
              const a = ring[i], b = ring[i + 1], q = pos.length / 3, za = S(a[0], a[1]) + lev, zb = S(b[0], b[1]) + lev;
              pos.push(a[0], za, -a[1], b[0], zb, -b[1], b[0], zb, -b[1], a[0], za, -a[1]);
              // la normal de la pared en la escena (x, z = -y): la que da a la luz queda clara, la de atrás en sombra; abajo
              // (aTop 0) un poco más oscura, como la sombra de contacto
              const dx = b[0] - a[0], dy = b[1] - a[1], Ln = Math.hypot(dx, dy) || 1, nx = fuera * dy / Ln, nz = fuera * dx / Ln;
              const d = Math.max(0, nx * LZ.x + nz * LZ.z), w = 0.3 + 0.42 * d;
              ash.push(w * 0.7, w * 0.7, w, w); atop.push(0, 0, 1, 1); apar.push(1, 1, 1, 1);
              idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
            bordes.push(ring);
          }
          const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
          g.setAttribute("position", F(pos, 3)); g.setAttribute("aSh", F(ash, 1)); g.setAttribute("aTop", F(atop, 1)); g.setAttribute("aPared", F(apar, 1));
          g.setIndex(pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), cCol: { value: C.neutro.clone() }, uLift: { value: 0 }, uBrillo: { value: 1 }, uLuz: { value: 0 } },
            side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: VERT, fragmentShader: FRAG });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; ctx.scene.add(m);
          // la sombra del bloque: la misma cara, oscura, en el suelo y corrida hacia donde no da la luz
          const gs = g.clone(); gs.setAttribute("aTop", F(atop.map(() => 0), 1));
          const ms = new THREE.ShaderMaterial({ uniforms: { uLift: { value: 0 }, uAlfa: { value: 0 } }, transparent: true, depthWrite: false,
            polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
            vertexShader: "attribute float aTop; uniform float uLift; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(0.0, aTop * uLift, 0.0), 1.0); }",
            fragmentShader: FRAG_SOMBRA });
          const sm = new THREE.Mesh(gs, ms); sm.frustumCulled = false; sm.renderOrder = 1; sm.visible = false; ctx.scene.add(sm);
          // el borde: una cinta fina en el color del fondo (separa una unidad de la otra); se apaga si la unidad sube
          const cin = bordes.map((r) => { const pts = r.map((q) => ({ v: new THREE.Vector3(q[0], S(q[0], q[1]) + lev, -q[1]), s: 0, salto: false }));
            pts[pts.length - 1].salto = true;
            // con prueba de profundidad: un bloque levantado TAPA los bordes de sus vecinos (sin ella se veían a través de él
            // y el bloque parecía de vidrio); el desfase la deja ganarle a la cara de su propio suelo
            const cn = ctx.cinta(pts, COL.fondo, (CFG.frontera ? CFG.frontera.ancho : 1.5) * (muni ? 1.1 : 1.6), 0.95, 6);
            cn.mat.polygonOffset = true; cn.mat.polygonOffsetFactor = -4; cn.mat.polygonOffsetUnits = -16; return cn; });
          // el contorno claro de lo encendido: su propia cinta, sobre el anillo suavizado, un poco más alta que la cara y
          // dibujada DESPUÉS de los bordes oscuros (orden 8): ya no la tapa a pedazos el borde del vecino, que va en el mismo
          // sitio. Un bloque levantado la sigue tapando (prueba de profundidad); con alfa 0 hasta que la unidad se enciende
          const ilu = bordes.map((r) => { const rs = anilloSuave(r, muni ? 0.25 : 0.45), pts = [];
            for (let i = 0; i < rs.length; i++) { const a = rs[i];
              if (i) { const b = rs[i - 1], L = Math.hypot(a[0] - b[0], a[1] - b[1]), k = Math.ceil(L / (paso * 0.5));
                for (let j = 1; j < k; j++) { const x = b[0] + (a[0] - b[0]) * j / k, y = b[1] + (a[1] - b[1]) * j / k;
                  pts.push({ v: new THREE.Vector3(x, S(x, y) + lev * 1.6, -y), s: 0, salto: false }); } }
              pts.push({ v: new THREE.Vector3(a[0], S(a[0], a[1]) + lev * 1.6, -a[1]), s: 0, salto: false }); }
            pts[pts.length - 1].salto = true;
            const cn = ctx.cinta(pts, COL.secundario, (CFG.frontera ? CFG.frontera.ancho : 1.5) * (muni ? 1.6 : 2.2), 0, 8);
            cn.mat.polygonOffset = true; cn.mat.polygonOffsetFactor = -6; cn.mat.polygonOffsetUnits = -32; return cn; });
          return { u, m, mat, sm, ms, cin, ilu, col: C.neutro.clone(), lit: 1, lift: 0, vis: p.inicio === "oculto" ? 0 : 1 };
        });
        const indice = new Map(U.map((s, i) => [s.u.id, i]));
        const colorDe = (u, modo) => modo === "cambio"
          ? (u.cambio > 0 ? C.acento : u.cambio < 0 ? C.crema.clone().multiplyScalar(0.85) : C.neutro)
          : C.grad(u.t);
        return { p, U, indice, evs, C, colorDe, maxLift: 1, noche: !!(ctx.ES && ctx.ES.noche) };
      });
    },
    en(t, lista, ctx) {
      const { clamp, luzDir } = ctx, suave = (x) => ctx.suave(0, 1, x);
      for (const L of lista) {
        const { p, U, indice, evs, C, colorDe } = L;
        // el estado de partida (sin eventos)
        const est = U.map((s) => ({ col: p.inicio === "pintado" ? colorDe(s.u, "valor").clone() : C.neutro.clone(), lit: 1, lift: 0, foco: 0,
          vis: p.inicio === "oculto" ? 0 : 1 }));
        for (const e of evs) {
          if (t < e.t) break;
          const u0 = clamp((t - e.t) / Math.max(0.05, e.dur));
          const ids = e.unidades && e.unidades.length ? e.unidades : U.map((s) => s.u.id);
          const n = ids.length;
          ids.forEach((id, j) => {
            const i = indice.get(id); if (i === undefined) return;
            const s = est[i], u = U[i].u;
            // escalonado: en pintar, mostrar y cambio cada unidad entra en su turno (el orden lo trae el evento)
            const esc = (e.accion === "pintar" || e.accion === "cambio" || e.accion === "mostrar") && n > 1 && e.orden !== "juntos";
            const k = suave(esc ? clamp((u0 - 0.65 * j / Math.max(1, n - 1)) / 0.35) : u0);
            if (e.accion === "pintar") s.col.lerp(colorDe(u, "valor"), k);
            else if (e.accion === "cambio") s.col.lerp(colorDe(u, "cambio"), k);
            else if (e.accion === "neutro") s.col.lerp(C.neutro, k);
            else if (e.accion === "levantar") s.lift += (e.km - s.lift) * k;
            else if (e.accion === "bajar") s.lift *= 1 - k;
            else if (e.accion === "mostrar") s.vis += (1 - s.vis) * k;
            else if (e.accion === "ocultar") s.vis *= 1 - k;
          });
          // encender: SOLO las nombradas quedan a pleno; las demás se apagan (apagar: al revés); restaurar: todas a pleno
          if (e.accion === "encender" || e.accion === "apagar" || e.accion === "restaurar") {
            const k = suave(u0), set = new Set(ids);
            est.forEach((s, i) => { const on = e.accion === "restaurar" ? true : e.accion === "encender" ? set.has(U[i].u.id) : !set.has(U[i].u.id);
              s.lit += ((on ? 1 : 0) - s.lit) * k;
              // foco: las encendidas (no todas) emiten; restaurar lo apaga
              const fo = e.accion === "encender" && on ? 1 : 0;
              s.foco += (fo - s.foco) * k; });
          }
        }
        const br = ctx.cuadro.brillo[p.id] || 1;
        U.forEach((s, i) => {
          const e = est[i];
          const c = C.atenuar(e.col, 1 - e.lit);
          const luz = Math.max(e.foco * e.lit, Math.min(1, e.lift / 4));
          s.mat.uniforms.cCol.value.copy(c);
          s.mat.uniforms.uLuz.value = luz;
          s.mat.uniforms.uBrillo.value = br * (0.55 + 0.45 * e.vis) * (1 + luz * (L.noche ? 0.3 : 0.08));
          s.m.visible = e.vis > 0.02;
          s.mat.uniforms.uLift.value = e.lift;
          const sube = Math.min(1, e.lift / 4);
          s.sm.visible = e.lift > 0.05 && s.m.visible;
          s.ms.uniforms.uAlfa.value = 0.45 * sube;
          s.sm.position.set(-luzDir.x * e.lift * 0.9, 0, -luzDir.z * e.lift * 0.9);
          // lo encendido lleva su contorno claro (usuario, 2026-12-07): los del extremo bajo se encienden en su tono, casi el
          // del fondo, y sin contorno no se distinguían de los apagados; el color sigue diciendo el valor, el borde dice «estos»
          const marca = e.foco * e.lit;
          const alfaV = (1 - sube) * (e.vis > 0.5 ? 1 : e.vis * 2);
          for (const c2 of s.cin) c2.mat.uniforms.uAlfa.value = 0.95 * alfaV;
          for (const c2 of s.ilu) c2.mat.uniforms.uAlfa.value = 0.92 * marca * alfaV;
        });
      }
    },
  };
  // ---------- oficio 5 (usuario, 2026-12-13: «relieve bajo el color» y «se ve que tiene mucho ruido») ----------
  // · los anillos y los ARCOS llegan suavizados por arco compartido (scripts/maqueta_tipos/_arcos.py): cada frontera se
  //   dibuja una vez, fina y por encima de las caras (sin prueba de profundidad: ya no se hunde en el relieve ni tiembla)
  // · la cara toma la normal del relieve POR PÍXEL (la textura del mundo pais) con la misma luz que los vecinos; la luz
  //   se mide contra la del suelo plano, así que en lo plano el color es el del dato y el gradiente se sigue leyendo
  // · el gradiente va en OKLab, con el extremo bajo separado del fondo (ya no se funde en manchas sucias)
  // · pintar, cambio y neutro llenan cada unidad DESDE SU RÓTULO hacia afuera, unas pocas a la vez (sin parpadeo)
  // · el bloque levantado aplana su tapa al subir, con paredes en degradado, arista clara y sombra en dos tonos
  // · el contorno de lo encendido: una línea nítida de ancho fijo, encima de las caras
  const OK = {
    deLin(c) { const l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b, m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b,
      s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b; const L = Math.cbrt(l), M = Math.cbrt(m), S = Math.cbrt(s);
      return [0.2104542553 * L + 0.793617785 * M - 0.0040720468 * S, 1.9779984951 * L - 2.428592205 * M + 0.4505937099 * S, 0.0259040371 * L + 0.7827717662 * M - 0.808675766 * S]; },
    aLin(THREE, o) { const L = o[0] + 0.3963377774 * o[1] + 0.2158037573 * o[2], M = o[0] - 0.1055613458 * o[1] - 0.0638541728 * o[2], S = o[0] - 0.0894841775 * o[1] - 1.291485548 * o[2];
      const l = L * L * L, m = M * M * M, s = S * S * S, f = (v) => Math.max(0, Math.min(1, v));
      return new THREE.Color(f(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), f(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), f(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)); },
    mezcla(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; },
  };
  const SEP_FONDO = 0.15;
  // una encendida a menos de esto (distancia en OKLab) de alguna apagada se marca con el acento (2026-12-18)
  const CONTRASTE_MIN = 0.12, LATIDO_S = 0.9;
  // el latido: sube rápido (22 %) y se apaga despacio; 0 al empezar y al terminar (puro de t)
  const latido = (k) => { const s = (x) => x * x * (3 - 2 * x); return k < 0.22 ? s(k / 0.22) : 1 - s((k - 0.22) / 0.78); };   // lo mínimo (L de OKLab) entre el extremo bajo del gradiente y el fondo: probado en maqueta_mapadato_oficio.py
  // el gradiente del oficio 5, puro (sin three): también lo usa la prueba de contraste
  function gradiente5(fondo, acento) {
    const F = OK.deLin(fondo), A = OK.deLin(acento), oscuro = F[0] < 0.6;
    const Lb = oscuro ? Math.max(F[0] + SEP_FONDO, Math.min(A[0] - 0.22, F[0] + 0.24)) : Math.min(F[0] - SEP_FONDO, Math.max(A[0] + 0.22, F[0] - 0.24));
    const bajo = [Lb, A[1] * 0.3, A[2] * 0.3];
    // el extremo alto es el acento, pero nunca de la misma claridad que el bajo: con un acento claro sobre un fondo claro
    // (cielo, atitlán en los estilos de día) se oscurece hasta separarse (el tono y el croma son los suyos)
    const alto = [oscuro ? Math.max(A[0] + 0.03, Lb + 0.12) : Math.min(A[0], Lb - 0.12), A[1], A[2]];
    return { F, A: alto, bajo, oscuro, en: (t) => OK.mezcla(bajo, alto, Math.max(0, Math.min(1, t))) };
  }
  MAQ.mapadatoGradiente5 = gradiente5;
  const VERT5 = "attribute float aSh, aTop, aPared; uniform float uLift, uPlano, uTecho; varying float vSh, vPared; varying vec3 vPos;" +
    " void main(){ vSh = aSh; vPared = aPared; vec3 p = position; p.y = mix(p.y, uTecho, uPlano * aTop) + aTop * uLift;" +
    " vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }";
  const V5 = {
    armar(ctx, piezas) {
      const { THREE, COL, CFG, lin } = ctx, S = suelo(ctx), SUP = ctx.superficie || {};
      const LZ = (() => { const l = ctx.luzDir || { x: -0.5, z: 0.5 }, n = Math.hypot(l.x, l.z) || 1; return { x: l.x / n, z: l.z / n }; })();
      const fondo = lin(COL.fondo), crema = lin(COL.secundario), acento = lin(COL.acento);
      const G = gradiente5(fondo, acento);
      const C = {
        neutro: fondo.clone().lerp(crema, 0.2),   // el gris de siempre (el mapa antes de pintarse y el de `ubicacion`)
        grad: (t) => OK.aLin(THREE, G.en(t)),
        // atenuada: hacia el fondo, sin color; conserva su claridad relativa (el orden se sigue leyendo)
        atenuar: (c, k) => { if (k <= 0.001) return c.clone(); const o = OK.deLin(c);
          // en un estilo claro (contorno, día…) lo apagado va hacia el PAPEL, sin color propio (usuario, 2026-12-13: los
          // encendidos del extremo bajo salían en el mismo lavanda claro que los apagados y solo el borde los separaba).
          // El piso queda un poco más oscuro que el fondo: la forma del mapa y sus fronteras se siguen leyendo
          if (!G.oscuro) { const kk = 0.9 * k, pisoL = G.F[0] - 0.055;
            return OK.aLin(THREE, [o[0] + (pisoL - o[0]) * kk, o[1] + (G.F[1] * 0.6 - o[1]) * kk, o[2] + (G.F[2] * 0.6 - o[2]) * kk]); }
          // nunca baja hasta el fondo: el mapa apagado conserva su forma y sus fronteras se siguen leyendo
          const piso = G.F[0] + (G.oscuro ? 0.14 : -0.1), L = o[0] + (piso - o[0]) * 0.7 * k;
          return OK.aLin(THREE, [G.oscuro ? Math.max(L, piso * k + o[0] * (1 - k) - 0.02) : L, o[1] * (1 - 0.55 * k), o[2] * (1 - 0.55 * k)]); },
        acento, crema, fondo,
      };
      C.cambioMejor = OK.aLin(THREE, OK.mezcla(G.bajo, OK.deLin(crema), 0.7));
      const hayRelieve = !!(SUP.tNormal && SUP.tNormal.value);
      const FRAG = ctx.GLSL_COMUN + "uniform sampler2D tNormal; uniform vec4 uCaja; uniform vec3 uLuzDir, cCol, cDe; uniform vec2 uCentro;" +
        " uniform float uRel, uRelK, uBrillo, uLuz, uFrente, uSuave, uPlano; varying float vSh, vPared; varying vec3 vPos;" +
        " void main(){" +
        "  vec2 uv = vec2((vPos.x - uCaja.x) / (uCaja.y - uCaja.x), (vPos.z - uCaja.z) / (uCaja.w - uCaja.z));" +
        "  vec2 nh = texture2D(tNormal, uv).xy * 2.0 - 1.0; vec3 n = normalize(vec3(nh.x * uRel, sqrt(max(1.0 - dot(nh, nh), 0.0)), nh.y * uRel));" +
        "  float sl = smoothstep(-0.35, 1.0, dot(n, uLuzDir)), s0 = smoothstep(-0.35, 1.0, uLuzDir.y);" +
        "  float rel = clamp(1.0 + uRelK * (sl - s0) * 1.5, 0.56, 1.2); rel = mix(rel, 1.0, uPlano * 0.7);" +
        "  float sh = mix(rel, vSh, vPared);" +
        "  float d = distance(vPos.xz, uCentro), w = smoothstep(uFrente - uSuave, uFrente, d);" +
        "  vec3 base = mix(cCol, cDe, w) * (1.0 + 0.22 * smoothstep(0.6 * uSuave, 1.8 * uSuave, uFrente) * exp(-pow((d - uFrente + 0.5 * uSuave) / max(0.3 * uSuave, 1e-3), 2.0)) * (1.0 - vPared));" +
        "  vec3 c = base * mix(sh, 0.62 + 0.38 * sh, uLuz * (1.0 - vPared)) * uBrillo; c *= mix(vec3(1.0), vec3(1.0) / max(uHora, vec3(0.05)), clamp(uLuz, 0.0, 1.0));" +
        // el grano del estilo, a una cuarta parte sobre el color del dato: en manchas grandes y lisas el h264 lo volvía
        // ruido que se mueve (uGrano es de uComun: se descuenta en vez de pisarlo)
        "  vec3 o = salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy) - (ruido(gl_FragCoord.xy) - 0.5) * uGrano * 0.75;" +
        "  gl_FragColor = vec4(o, 1.0); }";
      const FRAG_SOMBRA = "uniform float uAlfa; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, uAlfa); }";
      const ultimo = () => ctx.scene.children[ctx.scene.children.length - 1];
      const anchoF = CFG.frontera ? CFG.frontera.ancho : 1.5;
      return piezas.map((p) => {
        const muni = p.nivel === "municipio", max = muni ? 0.9 : 1.5, lev = 0.35 * Math.max(1, ctx.EXAG / 3), paso = muni ? 0.6 : 1.0;
        const evs = (ctx.M.eventos || []).filter((e) => e && e.tipo === "mapear" && e.pieza === p.id);
        // un tramo denso que sigue el relieve (para las líneas); `alto(x, y)` = dónde va
        const denso = (flat, cerrar, alto) => { const out = [], n = flat.length / 2;
          for (let i = 0; i < n; i++) { const a = [flat[2 * i], flat[2 * i + 1]];
            if (i) { const b = [flat[2 * i - 2], flat[2 * i - 1]], k = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / paso);
              for (let j = 1; j < k; j++) { const x = b[0] + (a[0] - b[0]) * j / k, y = b[1] + (a[1] - b[1]) * j / k; out.push({ v: new THREE.Vector3(x, alto(x, y), -y), s: 0, salto: false }); } }
            out.push({ v: new THREE.Vector3(a[0], alto(a[0], a[1]), -a[1]), s: 0, salto: false }); }
          if (cerrar && n) { const f = out[0].v; out.push({ v: f.clone(), s: 0, salto: false }); }
          if (out.length) out[out.length - 1].salto = true; return out; };
        const U = p.unidades.map((u) => {
          const pos = [], ash = [], atop = [], apar = [], idx = [], visto = new Map();
          let techo = -1e9, rmax = 0;
          const vert = (q) => { const k = q[0] + "," + q[1]; let i = visto.get(k);
            if (i === undefined) { i = pos.length / 3; const h = S(q[0], q[1]) + lev; techo = Math.max(techo, h);
              pos.push(q[0], h, -q[1]); ash.push(1); atop.push(1); apar.push(0); visto.set(k, i); } return i; };
          for (const an of u.anillos) for (const t of teselar(THREE, an, max)) idx.push(vert(t[0]), vert(t[1]), vert(t[2]));
          for (const an of u.anillos) {
            const n = an.length / 2, ring = [];
            for (let i = 0; i <= n; i++) { const a = [an[2 * (i % n)], an[2 * (i % n) + 1]]; rmax = Math.max(rmax, Math.hypot(a[0] - u.rx, a[1] - u.ry));
              if (i) { const b = ring[ring.length - 1], L = Math.hypot(a[0] - b[0], a[1] - b[1]), k = Math.ceil(L / paso);
                for (let j = 1; j < k; j++) ring.push([b[0] + (a[0] - b[0]) * j / k, b[1] + (a[1] - b[1]) * j / k]); } ring.push(a); }
            let area = 0; for (let i = 0; i + 1 < ring.length; i++) area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
            const fuera = area > 0 ? 1 : -1;
            for (let i = 0; i + 1 < ring.length; i++) {
              const a = ring[i], b = ring[i + 1], q = pos.length / 3, za = S(a[0], a[1]) + lev, zb = S(b[0], b[1]) + lev;
              pos.push(a[0], za, -a[1], b[0], zb, -b[1], b[0], zb, -b[1], a[0], za, -a[1]);
              const dx = b[0] - a[0], dy = b[1] - a[1], Ln = Math.hypot(dx, dy) || 1, nx = fuera * dy / Ln, nz = fuera * dx / Ln;
              const d = Math.max(0, nx * LZ.x + nz * LZ.z), w = 0.34 + 0.46 * d;
              // la pared en degradado: abajo, la sombra de contacto; arriba, la luz de su lado
              ash.push(w * 0.42, w * 0.42, w, w); atop.push(0, 0, 1, 1); apar.push(1, 1, 1, 1);
              idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
          }
          const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
          g.setAttribute("position", F(pos, 3)); g.setAttribute("aSh", F(ash, 1)); g.setAttribute("aTop", F(atop, 1)); g.setAttribute("aPared", F(apar, 1));
          g.setIndex(pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
          const uRel = hayRelieve ? SUP.uRel.value : 0;
          const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(),
              tNormal: { value: hayRelieve ? SUP.tNormal.value : null }, uCaja: { value: SUP.uCaja ? SUP.uCaja.value : new THREE.Vector4(0, 1, 0, 1) },
              uLuzDir: { value: SUP.uLuzDir ? SUP.uLuzDir.value : new THREE.Vector3(0, 1, 0) }, uRel: { value: uRel }, uRelK: { value: hayRelieve ? 1 : 0 },
              cCol: { value: C.neutro.clone() }, cDe: { value: C.neutro.clone() }, uCentro: { value: new THREE.Vector2(u.rx, -u.ry) },
              uFrente: { value: 1e5 }, uSuave: { value: Math.max(1.5, rmax * 0.18) }, uLift: { value: 0 }, uPlano: { value: 0 }, uTecho: { value: techo },
              uBrillo: { value: 1 }, uLuz: { value: 0 } },
            side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: VERT5, fragmentShader: FRAG });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; ctx.scene.add(m);
          // la sombra del bloque, en dos tonos (cerca más oscura, la orilla más clara): una penumbra, no un recorte negro
          const sombras = [0.62, 1.0].map((k, i) => {
            const gs = g.clone(); gs.setAttribute("aTop", F(atop.map(() => 0), 1));
            const ms = new THREE.ShaderMaterial({ uniforms: { uLift: { value: 0 }, uPlano: { value: 0 }, uTecho: { value: 0 }, uAlfa: { value: 0 } }, transparent: true, depthWrite: false,
              polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, vertexShader: VERT5, fragmentShader: FRAG_SOMBRA });
            const sm = new THREE.Mesh(gs, ms); sm.frustumCulled = false; sm.renderOrder = 2; sm.visible = false; ctx.scene.add(sm);
            return { sm, ms, k, a: i ? 0.17 : 0.2 }; });
          // el contorno de lo encendido: al ras (sigue el relieve) y en la tapa (plana, a la altura del techo); los dos
          // suben con la unidad (position.y) y se cruzan según se aplana la tapa. Es también la arista clara del bloque
          // el halo (2026-12-18): una cinta ancha y tenue en el acento DEBAJO del contorno; solo se ve en las encendidas que
          // apenas se separan de las apagadas (el extremo bajo del gradiente), con su latido al encenderse
          const ras = [], tapa = [], halo = [];
          for (const an of u.anillos) {
            const hr = ctx.cinta(denso(an, true, (x, y) => S(x, y) + lev), COL.acento, anchoF * (muni ? 3.2 : 4.2), 0, 3.5, { oculta: false });
            halo.push({ c: hr, m: ultimo(), tapa: false });
            const ht = ctx.cinta(denso(an, true, () => techo), COL.acento, anchoF * (muni ? 3.2 : 4.2), 0, 5.5, { oculta: false });
            halo.push({ c: ht, m: ultimo(), tapa: true });
            const cr = ctx.cinta(denso(an, true, (x, y) => S(x, y) + lev), COL.secundario, anchoF * (muni ? 1.15 : 1.5), 0, 4, { oculta: false }); ras.push({ c: cr, m: ultimo() });
            const ct = ctx.cinta(denso(an, true, () => techo), COL.secundario, anchoF * (muni ? 1.15 : 1.5), 0, 6, { oculta: false }); tapa.push({ c: ct, m: ultimo() });
          }
          return { u, m, mat, sombras, ras, tapa, halo, rmax, techo };
        });
        // las fronteras, una vez cada una (arcos de _arcos.py): las de adentro finas; el borde del mapa un poco más
        // En un estilo oscuro las de adentro van CLARAS y tenues (en el color del fondo, sobre caras oscuras, no se veían:
        // usuario, 2026-12-13); en uno claro, en el color del fondo, como siempre. El borde del país o del departamento
        // es el contorno del mapa: en el color de la frontera del estilo, y la pieza `frontera` ya no dibuja el suyo
        // (Natural Earth no coincide con geoBoundaries: salían dos orillas desfasadas en Petén)
        const fronteraAlfa = Math.max(0.75, CFG.frontera ? CFG.frontera.alfa : 0.8);
        const B = (p.arcos || []).map((a) => {
          const borde = a.lados.length < 2;
          const col = borde ? COL.frontera : (G.oscuro ? COL.secundario : COL.fondo);
          const alfa = borde ? fronteraAlfa : (G.oscuro ? 0.46 : 0.85);
          const c = ctx.cinta(denso(a.pts, false, (x, y) => S(x, y) + lev), col, anchoF * (borde ? (muni ? 1.0 : 1.15) : (muni ? 0.75 : 0.95)), alfa, 3, { oculta: false });
          return { c, lados: a.lados, borde, alfa };
        });
        const indice = new Map(U.map((s, i) => [s.u.id, i]));
        // `cambio` (2026-12-15, crítica de la electricidad por departamento: «el mapa se puso gris»): ya no es una gama propia
        // (crema/acento), es la MISMA rampa del resto del video: de donde caía `antes` (ta) a donde cae `valores` (t)
        const colorDe = (u, modo) => modo === "antes" ? C.grad(u.ta === undefined ? u.t : u.ta) : C.grad(u.t);
        return { v5: true, p, U, B, indice, evs, C, colorDe, noche: !!(ctx.ES && ctx.ES.noche) };
      });
    },
    en(t, lista, ctx) {
      const { clamp, luzDir } = ctx, suave = (x) => ctx.suave(0, 1, x);
      // sube con un poco de peso: se pasa apenas y se asienta (lo pesado no rebota)
      const sube = (u) => { u = clamp(u); const v = u - 1, k = 0.55; return 1 + (k + 1) * v * v * v + k * v * v; };
      for (const L of lista) {
        const { p, U, B, indice, evs, C, colorDe } = L;
        const est = U.map((s) => ({ col: p.inicio === "pintado" ? colorDe(s.u, "valor").clone() : C.neutro.clone(), lleno: null, lit: 1, lift: 0, foco: 0,
          vis: p.inicio === "oculto" ? 0 : 1, pulso: 0, pint: p.inicio === "pintado", lat: 0 }));
        for (const e of evs) {
          if (t < e.t) break;
          const u0 = clamp((t - e.t) / Math.max(0.05, e.dur));
          const ids = e.unidades && e.unidades.length ? e.unidades : U.map((s) => s.u.id);
          const n = ids.length;
          // el latido de encender o levantar: corto (LATIDO_S), en segundos desde el evento; pesa solo en las de tono bajo
          const kLat = (t - e.t) / LATIDO_S, lat = kLat > 0 && kLat < 1 ? latido(kLat) : 0;
          // cambio en dos tiempos: todas juntas se asientan en su tono de `antes` (el primer 18 %, sin frente), y luego cada
          // una se llena desde su rótulo hasta su tono de `valores` con un latido de brillo si su valor se movió
          const cam = e.accion === "cambio", FA = 0.18, ua = cam ? clamp(u0 / FA) : 0, ub = cam ? clamp((u0 - FA) / (1 - FA)) : u0;
          ids.forEach((id, j) => {
            const i = indice.get(id); if (i === undefined) return;
            const s = est[i], u = U[i].u;
            // escalonado más angosto que antes (0.22 del evento por unidad): unas pocas se llenan a la vez, no once
            const esc = (e.accion === "pintar" || e.accion === "cambio" || e.accion === "mostrar" || e.accion === "neutro") && n > 1 && e.orden !== "juntos";
            const pos = esc ? 0.78 * j / Math.max(1, n - 1) : 0;
            const kl = clamp(esc ? (ub - pos) / 0.22 : ub);
            if (cam) {
              if (ua > 0) { if (s.lleno) { s.col = s.lleno.a; s.lleno = null; }
                s.col = s.col.clone().lerp(colorDe(u, "antes"), suave(ua)); }
              // el latido: sube rápido con el frente y se apaga despacio (≈ 0.4 del evento por unidad), solo si se movió
              const kp = clamp(esc ? (ub - pos) / 0.4 : ub);
              if (u.dir && kp > 0 && kp < 1) s.pulso = Math.max(s.pulso, kp < 0.25 ? suave(kp / 0.25) : 1 - suave((kp - 0.25) / 0.75));
            }
            if (e.accion === "pintar" || e.accion === "cambio" || e.accion === "neutro") {
              if (kl <= 0) return;
              if (s.lleno) { s.col = s.lleno.a; s.lleno = null; }   // lo que quedaba a medias de antes se asienta
              const a = e.accion === "pintar" ? colorDe(u, "valor") : e.accion === "cambio" ? colorDe(u, "cambio") : C.neutro;
              if (kl >= 1) s.col = a.clone(); else s.lleno = { de: s.col.clone(), a: a.clone(), k: suave(kl) };
              s.pint = e.accion !== "neutro";
              return;
            }
            // oficio 6 (usuario, 2026-12-16: «cuando empieza con un departamento marcado, aunque no se haya pintado el mapa
            // aún, ese departamento debe estar a color»): lo que se levanta o se enciende por nombre y sigue en gris toma su
            // color del dato, lleno desde su rótulo como en `pintar`; el `pintar` de después ya lo encuentra en su tono
            if (p.marca_pinta && !s.pint && u0 > 0 && (e.accion === "levantar" || (e.accion === "encender" && e.unidades && e.unidades.length))) {
              if (s.lleno) { s.col = s.lleno.a; s.lleno = null; }
              const a = colorDe(u, "valor"), km = clamp(u0 / 0.6);
              if (km >= 1) s.col = a.clone(); else s.lleno = { de: s.col.clone(), a: a.clone(), k: suave(km) };
              s.pint = true;
            }
            if (e.accion === "levantar") { s.lift += (e.km - s.lift) * sube(kl); s.lat = Math.max(s.lat, lat); }
            else if (e.accion === "bajar") s.lift *= 1 - suave(kl);
            else if (e.accion === "mostrar") s.vis += (1 - s.vis) * suave(kl);
            else if (e.accion === "ocultar") s.vis *= 1 - suave(kl);
          });
          if (e.accion === "encender" || e.accion === "apagar" || e.accion === "restaurar") {
            const k = suave(u0), set = new Set(ids);
            est.forEach((s, i) => { const on = e.accion === "restaurar" ? true : e.accion === "encender" ? set.has(U[i].u.id) : !set.has(U[i].u.id);
              s.lit += ((on ? 1 : 0) - s.lit) * k;
              const fo = e.accion === "encender" && on ? 1 : 0;
              s.foco += (fo - s.foco) * k;
              if (fo) s.lat = Math.max(s.lat, lat); });
          }
        }
        const br = ctx.cuadro.brillo[p.id] || 1;
        // lo encendido de tono bajo (usuario/brief 2026-12-18, extorsiones por departamento: «los de abajo del gradiente
        // quedan como un mapa marrón parejo que no se distingue de los apagados»): cuánto se separa el tono de cada unidad
        // (el suyo, sin tocar) del de las apagadas (su tono atenuado del todo); una encendida a menos de CONTRASTE_MIN de
        // alguna apagada lleva su contorno en el acento, un halo y su latido. El color sigue diciendo el valor
        const tonoU = est.map((e) => OK.deLin(e.lleno ? e.lleno.a : e.col));
        const apagU = est.map((e, j) => e.lit < 0.999 ? OK.deLin(C.atenuar(e.lleno ? e.lleno.a : e.col, 1)) : null);
        const bajoU = est.map((e, i) => { let d = 1e9;
          for (let j = 0; j < est.length; j++) { if (j === i || !apagU[j]) continue; const a = tonoU[i], b = apagU[j];
            d = Math.min(d, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + 0.6 * est[j].lit); }
          return 1 - ctx.suave(CONTRASTE_MIN * 0.55, CONTRASTE_MIN, d); });
        const alfaU = U.map((s, i) => { const e = est[i]; return (1 - clamp(e.lift / 1.5)) * (e.vis > 0.5 ? 1 : e.vis * 2); });
        U.forEach((s, i) => {
          const e = est[i], uu = s.mat.uniforms;
          const rb = bajoU[i], lb = rb * e.lat;
          const luz = Math.max(e.foco * e.lit, Math.min(1, e.lift / 4), 0.6 * e.pulso, lb);
          if (e.lleno) {
            uu.cCol.value.copy(C.atenuar(e.lleno.a, 1 - e.lit)); uu.cDe.value.copy(C.atenuar(e.lleno.de, 1 - e.lit));
            uu.uFrente.value = e.lleno.k * (s.rmax * 1.08 + uu.uSuave.value);
          } else { const c = C.atenuar(e.col, 1 - e.lit); uu.cCol.value.copy(c); uu.cDe.value.copy(c); uu.uFrente.value = 1e5; }
          uu.uLuz.value = luz;
          // el latido del cambio es brillo DENTRO de la rampa: el mismo tono, más luz (de noche, más)
          uu.uBrillo.value = br * (0.55 + 0.45 * e.vis) * (1 + luz * (L.noche ? 0.34 : 0.08)) * (1 + e.pulso * (L.noche ? 0.45 : 0.22)) * (1 + lb * (L.noche ? 0.5 : 0.28));
          s.m.visible = e.vis > 0.02;
          const plano = ctx.suave(0, 1, clamp(e.lift / 3.5));
          uu.uLift.value = e.lift; uu.uPlano.value = plano;
          const arriba = e.lift > 0.05;
          // three.js dibuja lo transparente DESPUÉS de lo opaco: las líneas (transparentes, sin prueba de profundidad) se
          // pintaban sobre el bloque. Levantado, el bloque pasa a la lista de lo transparente y ahí manda renderOrder
          if (s.mat.transparent !== arriba) s.mat.transparent = arriba;
          s.m.renderOrder = arriba ? 5 : 1;
          const sb = Math.min(1, e.lift / 4);
          for (const o of s.sombras) {
            o.sm.visible = arriba && s.m.visible; o.ms.uniforms.uAlfa.value = o.a * sb;
            o.sm.position.set(-luzDir.x * e.lift * 0.9 * o.k, 0, -luzDir.z * e.lift * 0.9 * o.k);
          }
          // el contorno: «estos» (encendidos) o la arista del bloque (levantado); encima del bloque cuando sube
          const marca = e.foco * e.lit, vis = e.vis > 0.5 ? 1 : e.vis * 2;
          const aRas = 0.95 * Math.max(marca, 0.75 * sb) * vis * (1 - plano), aTapa = 0.95 * Math.max(marca, 0.75 * sb) * vis * plano;
          for (const o of s.ras) { o.c.mat.uniforms.uAlfa.value = aRas; o.m.position.y = e.lift; o.m.renderOrder = arriba ? 6 : 4;
            o.c.mat.uniforms.cColor.value.copy(C.crema).lerp(C.acento, rb); }
          for (const o of s.tapa) { o.c.mat.uniforms.uAlfa.value = aTapa; o.m.position.y = e.lift; o.c.mat.uniforms.cColor.value.copy(C.crema).lerp(C.acento, rb); }
          // el halo: tenue en reposo, sube con el latido; solo en las de tono bajo (rb), donde el contorno es lo que dice «estas»
          const aHalo = rb * Math.max(marca, 0.75 * sb) * vis * (0.26 + 0.5 * e.lat);
          for (const o of s.halo) { o.c.mat.uniforms.uAlfa.value = aHalo * (o.tapa ? plano : 1 - plano); o.m.position.y = e.lift;
            if (!o.tapa) o.m.renderOrder = arriba ? 5.5 : 3.5; }
        });
        for (const b of B) { let a = 1; for (const i of b.lados) a = Math.min(a, alfaU[i]); b.c.mat.uniforms.uAlfa.value = b.alfa * a; }
      }
    },
  };
  MAQ.PIEZAS.mapadato = {
    orden: 7,
    armar(ctx, piezas) { return ((ctx.M && ctx.M.oficio) || 1) >= 5 ? V5.armar(ctx, piezas) : V4.armar(ctx, piezas); },
    en(t, lista, ctx) { if (lista.length && lista[0].v5) V5.en(t, lista, ctx); else V4.en(t, lista, ctx); },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
