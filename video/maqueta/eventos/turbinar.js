// Evento «turbinar» (ficha: turbinar.json; reglas: scripts/maqueta_tipos/turbinar.py): sobre una pieza `hidroelectrica`,
// el recorrido del agua por FASES que siguen la voz: «entrar» (el agua pasa la bocatoma y un frente avanza por el túnel,
// que se llena), «equilibrio» (el nivel sube y baja amortiguado en la chimenea), «caer» (baja por la tubería a la casa de
// máquinas), «girar» (los rodetes arrancan uno tras otro o juntos), «generar» (los generadores brillan, el agua sale por
// la descarga al río y pulsos de energía salen por la subestación y la línea) y «todo» (las cinco seguidas en `dur`).
// Es una capa en «rayos X» sobre la pieza (se ve aunque el túnel vaya por dentro de la montaña) que usa SOLO los lugares que
// la pieza publica («<pieza>.bocatoma», «.tunel», «.chimenea», «.tuberia», «.casa-maquinas», «.unidad-N», «.descarga»,
// «.rio», «.subestacion», «.salida-linea»), y le dice a la pieza en qué fase va por el canal oficial ctx.fase(pieza, …)
// (las cinco fases, «unidad-N»: 0–1 el régimen de cada unidad, y «giro-N»: la fracción de vuelta que lleva su eje), y la
// pieza gira con eso SUS excitatrices, quietas hasta su turno (m489). El aro con álabes que dibuja este evento se queda: es la
// lectura en acento del rodete (la excitatriz mide 2 m y no se lee a la distancia de la escena) y va solidario con ella.
// Las fases ya cumplidas se quedan.
// Ilustrativo: ni la rapidez de los pulsos ni la del giro son un caudal ni una potencia. Seek puro: todo sale de t.
(function (MAQ) {
  const FASES = ["entrar", "equilibrio", "caer", "girar", "generar"];
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const V_AGUA = 42;        // m de maqueta por segundo con vel = 1 (didáctico)
  const V_LUZ = 120;        // los pulsos de energía (m/s de maqueta, didáctico)
  const W_ROT = 2.6;        // vueltas por segundo del rodete a régimen con vel = 1 (didáctico)
  const PRE = 0.3;          // con el evento en t ≤ 0.1 (gancho): avance que ya lleva en el cuadro cero (fracción de dur)
  const R_TUBO = 1.5, R_ROT = 2.6, R_CHIM = 2.2;   // m × tamano
  const clave = (e) => e.pieza;

  // ventana [a, b] de cada fase que pide un evento (y de las previas, ya cumplidas al empezar)
  function ventanas(e) {
    const t0 = e.t - (e.t <= 0.1 ? PRE * e.dur : 0), d = Math.max(0.3, e.dur || 0), out = {};
    const i = e.fase === "todo" ? -1 : FASES.indexOf(e.fase);
    if (i < 0) {
      // «todo»: las cinco seguidas en el 80 % de dur (equilibrio corto), el resto en régimen
      const pesos = [0.22, 0.14, 0.16, 0.26, 0.22], D = d * 0.8;
      let a = t0;
      FASES.forEach((f, k) => { const b = a + D * pesos[k]; out[f] = [a, b]; a = b; });
      return out;
    }
    if (e.previas !== false) FASES.slice(0, i).forEach((f) => { out[f] = [t0, t0 + Math.min(0.5, d * 0.15)]; });
    out[FASES[i]] = [t0, t0 + d];
    return out;
  }

  // una polilínea 3D con largo acumulado → dónde está lo andado s
  function cadena(pts) {
    const S = [0];
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; S.push(S[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
    const L = S[S.length - 1] || 1e-6;
    const en = (s) => {
      s = Math.max(0, Math.min(L, s));
      let k = 1; while (k < S.length - 1 && S[k] < s) k++;
      const a = pts[k - 1], b = pts[k] || a, f = (s - S[k - 1]) / ((S[k] - S[k - 1]) || 1);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };
    return { L, en, pts };
  }

  MAQ.EVENTOS.turbinar = {
    orden: 66,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, scene, metros, clamp } = ctx;
      const noche = !!ES.noche;
      const cAgua = tonos.agua.clone().lerp(lin(COL.costa || COL.agua || COL.acento), 0.25).multiplyScalar(noche ? 1.35 : 1.05);
      const cEspuma = cAgua.clone().lerp(tonos.arena || cAgua, 0.55).multiplyScalar(1.15);
      const cLuz = tonos.acento.clone().multiplyScalar(noche ? 1.4 : 1.1);
      const items = {};
      // un juego de capas por pieza: sus ventanas son las de todos los eventos que la nombran (manda la que empieza antes)
      lista.forEach((e) => {
        const k = clave(e);
        if (!items[k]) items[k] = { e, eventos: [], W: {} };
        const it = items[k];
        it.eventos.push(e);
        const w = ventanas(e);
        for (const f in w) if (!it.W[f] || w[f][0] < it.W[f][0]) it.W[f] = w[f];
        it.N = Math.max(it.N || 0, e.unidades || 0);
        if (e.orden === "juntas") it.juntas = true;
        it.vel = Math.max(it.vel || 0, e.vel || 1);
      });
      for (const k in items) {
        const it = items[k], e = it.e, K = (e.tamano || 1), M = metros(1) * K;
        const base = (x, y) => (ctx.suelo ? ctx.suelo(x, y) : ctx.altura(x, y));
        const P = (q, dz) => q ? [q.x, base(q.x, q.y) + ((q.lev || 0) + (dz || 0)) * metros(1), -q.y] : null;
        const L = e.lugares || {};
        // ---- los caminos del agua y de la energía (de los lugares que la pieza publica)
        const pChimTop = P(L.chimenea, 0), pTun = P(L.tunel, 0), pBoca = P(L.bocatoma, -12 * K), pCasa = P(L["casa-maquinas"], -8 * K);
        let chimBot = null;
        if (pChimTop) {
          const hb = pTun && pTun[1] < pChimTop[1] - 3 * M ? pTun[1] : pChimTop[1] - 22 * M;
          chimBot = [pChimTop[0], hb, pChimTop[2]];
        }
        const camino = (lst) => lst.filter(Boolean);
        const caminos = {
          entrar: camino([pBoca, pTun, chimBot]),
          caer: camino([chimBot || pTun || pBoca, P(L.tuberia, 0.6), pCasa]),
          descarga: camino([pCasa, P(L.descarga, 0.4), P(L.rio, 0.3)]),
          linea: camino([pCasa, P(L.subestacion, 2), P(L["salida-linea"], 0)]),
        };
        it.C = {};
        const tubos = [];
        for (const nombre in caminos) {
          const pts = caminos[nombre];
          if (pts.length < 2) continue;
          const c = cadena(pts);
          it.C[nombre] = c;
          if (nombre === "linea") continue;          // la energía va sin tubo: solo pulsos
          // un tubo de agua que se llena desde su origen (uHead) con bandas que corren (rayos X: sin prueba de profundidad)
          const curva = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal", 0.2);
          const nseg = Math.max(24, Math.min(200, Math.round(c.L / (2.5 * M))));
          const g = new THREE.TubeGeometry(curva, nseg, R_TUBO * M * (nombre === "descarga" ? 1.2 : 1), 14, false);
          const mat = new THREE.ShaderMaterial({
            uniforms: { cA: { value: cAgua.clone() }, cB: { value: cEspuma.clone() }, uHead: { value: 0 }, uAlfa: { value: 0 }, uFase: { value: 0 }, uLm: { value: c.L / M } },
            transparent: true, depthTest: false, depthWrite: false,
            vertexShader: "varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: SRGB + "uniform vec3 cA, cB; uniform float uHead, uAlfa, uFase, uLm; varying vec2 vUv; varying vec3 vN; void main(){" +
              " if (vUv.x > uHead || uAlfa < 0.01) discard;" +
              " float s = vUv.x * uLm; float banda = smoothstep(0.55, 1.0, sin((s / 9.0 - uFase) * 6.2832) * 0.5 + 0.5);" +
              " float fr = smoothstep(uHead - 10.0 / uLm, uHead, vUv.x) * step(uHead, 0.999);" +
              " float lado = 0.65 + 0.35 * abs(vN.z);" +
              " vec3 c = mix(cA, cB, 0.35 * banda + 0.6 * fr) * lado;" +
              " gl_FragColor = vec4(srgb(c), uAlfa * (0.62 + 0.25 * banda + 0.13 * fr)); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 20; scene.add(m);
          tubos.push({ nombre, mat, c });
        }
        it.tubos = tubos;
        // ---- la chimenea: una columna de agua cuyo nivel oscila (amortiguado) y su espejo con borde claro
        if (pChimTop) {
          const alto = Math.max(4 * M, pChimTop[1] - chimBot[1]);
          const gC = new THREE.CylinderGeometry(R_CHIM * M, R_CHIM * M, 1, 20, 1, true); gC.translate(0, 0.5, 0);
          const mC = new THREE.MeshBasicMaterial({ color: cAgua.clone(), transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
          const col = new THREE.Mesh(gC, mC); col.position.set(chimBot[0], chimBot[1], chimBot[2]); col.renderOrder = 21; col.frustumCulled = false; scene.add(col);
          const gT = new THREE.CircleGeometry(R_CHIM * M * 1.05, 24); gT.rotateX(-Math.PI / 2);
          const mT = new THREE.MeshBasicMaterial({ color: cEspuma.clone(), transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
          const tapa = new THREE.Mesh(gT, mT); tapa.renderOrder = 22; tapa.frustumCulled = false; scene.add(tapa);
          // el tubo vacío de la chimenea (la guía): un aro arriba y otro abajo
          const gR = new THREE.TorusGeometry(R_CHIM * M * 1.25, 0.18 * M, 6, 28); gR.rotateX(Math.PI / 2);
          const mR = new THREE.MeshBasicMaterial({ color: cAgua.clone(), transparent: true, opacity: 0, depthTest: false, depthWrite: false });
          const aros = [chimBot, pChimTop].map((p) => { const a = new THREE.Mesh(gR, mR); a.position.set(p[0], p[1], p[2]); a.renderOrder = 21; a.frustumCulled = false; scene.add(a); return a; });
          it.chim = { col, mC, tapa, mT, mR, aros, bot: chimBot, alto };
        }
        // ---- los rodetes: un aro con álabes en cada unidad (giran sobre su eje; el brillo es el del generador)
        const nPub = Object.keys(L).filter((q) => /^unidad-\d+$/.test(q)).length;
        const N = Math.max(1, Math.min(8, it.N || nPub || 1));
        const ruedas = [];
        const mRot = new THREE.MeshBasicMaterial({ color: cLuz.clone(), transparent: true, opacity: 0, depthTest: false, depthWrite: false });
        for (let u = 1; u <= N; u++) {
          let q = L["unidad-" + u];
          if (!q && L["casa-maquinas"]) {      // sin la unidad publicada: en fila junto a la casa de máquinas
            const c0 = L["casa-maquinas"], paso = 7 * M;
            q = { x: c0.x + (u - (N + 1) / 2) * paso, y: c0.y, lev: (c0.lev || 0) };
          }
          if (!q) continue;
          const p = P(q, 1.2), gr = new THREE.Group();
          gr.position.set(p[0], p[1], p[2]);
          const aro = new THREE.Mesh(new THREE.TorusGeometry(R_ROT * M, 0.28 * M, 8, 32), mRot); aro.rotation.x = Math.PI / 2; gr.add(aro);
          const cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * M, 0.55 * M, 0.9 * M, 14), mRot); gr.add(cubo);
          for (let b = 0; b < 9; b++) {
            const al = new THREE.Mesh(new THREE.BoxGeometry(R_ROT * M * 0.92, 0.35 * M, 0.5 * M), mRot);
            const a = (b / 9) * Math.PI * 2;
            al.position.set(Math.cos(a) * R_ROT * M * 0.5, 0, Math.sin(a) * R_ROT * M * 0.5);
            al.rotation.y = -a; al.rotation.x = 0.45; gr.add(al);
          }
          gr.children.forEach((m) => { m.renderOrder = 23; m.frustumCulled = false; });
          scene.add(gr);
          ruedas.push({ gr, p, u });
        }
        it.ruedas = ruedas; it.mRot = mRot;
        // arranque de cada rodete: uno tras otro en el 75 % de la ventana de girar (o juntos); rampa suave
        const wg = it.W.girar;
        it.arranque = ruedas.map((r, i) => {
          if (!wg) return Infinity;
          const D = wg[1] - wg[0], f = it.juntas || ruedas.length < 2 ? 0 : 0.75 * i / (ruedas.length - 1);
          return wg[0] + D * f;
        });
        it.rampa = wg ? Math.max(0.5, (wg[1] - wg[0]) * (it.juntas ? 0.6 : 0.3)) : 1;
        // ---- los pulsos (agua por los tubos, espuma en la descarga, energía por la línea, halo de los generadores)
        const NP = 220;
        const pos = new Float32Array(NP * 3), aA = new Float32Array(NP), aC = new Float32Array(NP), aS = new Float32Array(NP);
        const gP = new THREE.BufferGeometry();
        gP.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        gP.setAttribute("aA", new THREE.BufferAttribute(aA, 1));
        gP.setAttribute("aC", new THREE.BufferAttribute(aC, 1));
        gP.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
        const matP = new THREE.ShaderMaterial({
          uniforms: { c0: { value: cAgua.clone().multiplyScalar(1.25) }, c1: { value: cEspuma.clone() }, c2: { value: cLuz.clone() }, uPx: { value: 1 }, uM: { value: M }, uNoche: { value: noche ? 1 : 0 } },
          transparent: true, depthTest: false, depthWrite: false,
          vertexShader: "uniform float uPx, uM; attribute float aA, aC, aS; varying float vA, vC; void main(){ vA = aA; vC = aC; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.01 ? clamp(aS * uM * uPx / max(1e-3, -mv.z), 3.0, 40.0) : 0.0; }",
          fragmentShader: SRGB + "uniform vec3 c0, c1, c2; uniform float uNoche; varying float vA, vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = vC < 0.5 ? c0 : (vC < 1.5 ? c1 : c2); float nucleo = 1.0 - smoothstep(0.0, 0.45, r);" +
            " float a = vA * (1.0 - smoothstep(0.4, 1.0, r)) * (0.85 + 0.15 * uNoche); if (a < 0.01) discard;" +
            " gl_FragColor = vec4(srgb(c * (1.0 + 0.7 * nucleo)), a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 24; scene.add(mP);
        Object.assign(it, { NP, pos, aA, aC, aS, gP, matP, M });
      }
      return { items };
    },
    inicio(t, st) {
      if (!st) return;
      for (const k in st.items) {
        const it = st.items[k];
        it.aA.fill(0); it.n = 0;
        it.tubos.forEach((q) => { q.mat.uniforms.uAlfa.value = 0; });
        if (it.chim) { it.chim.mC.opacity = 0; it.chim.mT.opacity = 0; it.chim.mR.opacity = 0; }
        it.mRot.opacity = 0;
      }
    },
    aplicar(t, e, ctx, st) {
      if (!st) return;
      const it = st.items[clave(e)];
      if (!it || it.eventos[0] !== e) return;   // una pieza se dibuja una vez por cuadro (con las ventanas de todos sus eventos)
      const { clamp, suave } = ctx, M = it.M, vel = it.vel;
      const p = {};
      FASES.forEach((f) => { const w = it.W[f]; p[f] = w ? clamp((t - w[0]) / Math.max(1e-3, w[1] - w[0]), 0, 1) : 0; });
      const empezo = (f) => it.W[f] && t >= it.W[f][0];
      const punto = (xyz, a, c, s) => {
        if (it.n >= it.NP || a < 0.01) return;
        const i = it.n++;
        it.pos[i * 3] = xyz[0]; it.pos[i * 3 + 1] = xyz[1]; it.pos[i * 3 + 2] = xyz[2];
        it.aA[i] = a; it.aC[i] = c; it.aS[i] = s;
      };
      // pulsos que recorren un camino hasta su frente `head` (0–1), cada `gap` m, a v m/s
      const pulsos = (c, head, v, gap, a, col, s) => {
        if (!c || head <= 0) return;
        const Lh = c.L * head, g = gap * M, n = Math.min(40, Math.ceil(c.L / g));
        for (let j = 0; j < n; j++) {
          const sj = ((t * v * M * vel - j * g) % (n * g) + n * g) % (n * g);
          if (sj > Lh) continue;
          const borde = Math.min(1, sj / (6 * M), (Lh - sj) / (6 * M) + 0.25);
          punto(c.en(sj), a * borde, col, s);
        }
        if (head < 0.999) punto(c.en(Lh), a, 1, s * 1.5);   // el frente
      };
      // ---- entrar: el túnel se llena desde la bocatoma; pulsos por dentro
      const T = (n) => it.tubos.find((q) => q.nombre === n);
      const fase = (n, x) => { if (ctx.fase) ctx.fase(e.pieza, n, x); };
      const llenar = (n, head, a) => {
        const q = T(n);
        if (!q) return;
        const u = q.mat.uniforms;
        u.uHead.value = head; u.uAlfa.value = a; u.uFase.value = t * V_AGUA * vel / 9;
      };
      if (empezo("entrar")) {
        const h = suave(0, 1, p.entrar);
        llenar("entrar", h, Math.min(1, (t - it.W.entrar[0]) / 0.3));
        pulsos(it.C.entrar, h, V_AGUA, 16, 0.85, 0, 2.6);
      }
      // ---- equilibrio: el nivel sube y baja en la chimenea (amortiguado; en régimen, apenas)
      if (it.chim && empezo("entrar") && p.entrar >= 0.98) {
        const ch = it.chim, w = it.W.equilibrio;
        let nivel = 0.55;
        if (w && t >= w[0]) {
          const tau = t - w[0], D = Math.max(0.6, w[1] - w[0]);
          nivel += 0.32 * Math.exp(-2.2 * tau / D) * Math.sin(2 * Math.PI * tau / (D / 2.2)) + 0.03 * Math.sin(t * 1.7);
        }
        const hNiv = ch.alto * clamp(nivel, 0.08, 0.98);
        ch.col.scale.set(1, Math.max(0.01, hNiv), 1);
        ch.mC.opacity = 0.72; ch.mR.opacity = 0.55;
        ch.tapa.position.set(ch.bot[0], ch.bot[1] + hNiv, ch.bot[2]); ch.mT.opacity = 0.9;
      }
      // ---- caer: la tubería se llena hacia la casa de máquinas
      if (empezo("caer")) {
        const h = suave(0, 1, p.caer);
        llenar("caer", h, Math.min(1, (t - it.W.caer[0]) / 0.3));
        pulsos(it.C.caer, h, V_AGUA * 1.5, 12, 0.9, 0, 2.6);
      }
      // ---- girar: cada rodete arranca en su turno (rampa) y gira a régimen; el ángulo sale de t (sin acumular)
      let algun = 0;
      it.ruedas.forEach((r, i) => {
        const t0 = it.arranque[i], R = it.rampa, tau = t - t0;
        let ang = 0, k = 0;
        if (tau > 0) {
          k = Math.min(1, tau / R);
          ang = 2 * Math.PI * W_ROT * vel * (tau < R ? tau * tau / (2 * R) : tau - R / 2);
        }
        r.gr.rotation.y = -ang;
        r.gr.visible = empezo("girar") || empezo("generar");
        algun = Math.max(algun, k);
        fase("unidad-" + r.u, k);
        fase("giro-" + r.u, (ang / (2 * Math.PI)) % 1);   // la fracción de vuelta del eje: la pieza gira su excitatriz con ella (m489)
        // generar: el halo del generador late encima del rodete
        if (empezo("generar") && k > 0) {
          const g = suave(0, 1, p.generar) * k;
          punto([r.p[0], r.p[1] + 1.2 * M, r.p[2]], g * (0.55 + 0.2 * Math.sin(t * 5 + i)), 2, 10);
        }
      });
      if (empezo("girar") || empezo("generar")) it.mRot.opacity = 0.55 + 0.4 * Math.max(algun, p.generar);
      // ---- generar: el agua sale a la descarga y al río (espuma) y la energía sale por la subestación y la línea
      if (empezo("generar")) {
        const g = p.generar;
        llenar("descarga", suave(0, 0.6, g), Math.min(1, (t - it.W.generar[0]) / 0.3));
        pulsos(it.C.descarga, suave(0, 0.6, g), V_AGUA * 0.8, 10, 0.9, 1, 2.4);
        const cd = it.C.descarga;
        if (cd && g > 0.3) for (let j = 0; j < 10; j++) {   // espuma en la boca de la descarga (fija por cuadro de 1/8 s)
          const z = Math.floor(t * 8), hx = ctx.hash(j, z) - 0.5, hy = ctx.hash(j, z + 991) - 0.5, q = cd.pts[cd.pts.length - 1];
          punto([q[0] + hx * 6 * M, q[1] + 0.4 * M, q[2] + hy * 6 * M], 0.7 * suave(0.3, 0.6, g), 1, 1.6);
        }
        pulsos(it.C.linea, suave(0.25, 1, g), V_LUZ, 22, 0.95, 2, 3.2);
      }
      // ---- el canal oficial a la pieza
      FASES.forEach((f) => fase(f, p[f]));
      it.gP.attributes.position.needsUpdate = true; it.gP.attributes.aA.needsUpdate = true;
      it.gP.attributes.aC.needsUpdate = true; it.gP.attributes.aS.needsUpdate = true;
      it.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
