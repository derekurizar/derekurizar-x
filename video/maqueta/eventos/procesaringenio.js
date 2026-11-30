// Evento «procesaringenio» (ficha: procesaringenio.json; reglas: scripts/maqueta_tipos/procesaringenio.py): el ingenio de
// azúcar por ETAPAS sobre una pieza `ingeniocorte`, cada una cuando la voz la nombra. Lo que se ve lo dibuja este evento
// sobre las estaciones que la pieza publica (`_lugares`, resueltas en el .py): lo que corre entre estaciones (partículas
// que avanzan, con el color del hilo: caña verde → fibra → jugo turbio → claro → miel ámbar → cristal blanco; el bagazo
// pajizo a las calderas y el vapor blanco a la turbina y de vuelta), y en cada estación su gesto: la caña que cae en la
// descarga, la fibra que sale del picado, el jugo que cae bajo los molinos y el AGUA sobre los que siguen al primero (sin
// numerar), el fuego que se aviva y el humo de la chimenea, las lámparas que se encienden en el orden de la línea, la cal que entra y el lodo que baja en el clarificador, el vapor que pasa de un evaporador al otro,
// los cristales que aparecen en el tacho, la miel que botan las canastas, el cristal que da vueltas en la secadora con su
// aire a contracorriente y el cristal que cae al saco. Lo que gira (masas, cuchillas, canastas, tambor) y el saco que se
// llena los dibuja la pieza. Un anillo en el acento marca la estación activa (`resalta`).
// A la pieza le dice en qué fase va por el canal oficial (m412): ctx.fase(pieza, "abrir", 0–1) — la carcasa —,
// ctx.fase(pieza, "lamparas", 0–1) y ctx.fase(pieza, <tramo>, intensidad) (1 activa, 0.4 en marcha suave con `previas`).
// Y le publica en ctx.cuadro.ingenio[pieza] = {marcha: {tramo: s}} el RELOJ de cada tramo (m525): los segundos que lleva en
// marcha (la integral de su intensidad desde 0, sobre una rejilla fija: pura de t), para que la pieza mueva con él lo suyo
// (masas, cuchillas, canastas, bandas, humo, camión) sin saltos y lo deje quieto mientras el tramo está en 0.
// Esquema: nada mide (ni número de molinos, ni temperaturas, ni velocidades). Seek puro: cada partícula es la m-ésima que
// salió de su emisor, y dónde va sale de t; el azar fijo es ctx.hash. Sin colores escritos (ctx.tonos, ctx.COL). Sin texto.
(function (MAQ) {
  const TRAMOS = ["descarga", "picado", "molinos", "bagazo", "vapor", "clarificar", "evaporar", "tachos", "centrifugar", "secar", "ensacar"];
  const SUAVE = 0.4, RAMPA = 0.4, BAJA = 0.6;      // intensidad en marcha suave; s de subida y de bajada
  const V = 6.5;                                   // m/s de lo que corre por los tubos (didáctico)
  const N1 = 6000, N2 = 900;
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const clave = (e) => String(e.pieza);
  const liso = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  // las líneas entre estaciones: [tramo dueño, de, a, color, clase (0 grano/líquido · 1 vapor), alto m, tamaño m, paso m, v lateral m, sube]
  const LINEAS = [
    ["descarga", "descarga", "picado", "cana", 0, 2.6, 0.95, 1.5, 0, 0],
    ["picado", "picado", "molinos", "fibra", 0, 2.6, 0.62, 0.9, 0, 0],
    ["molinos", "molinos", "clarificador", "turbio", 0, 1.3, 0.62, 0.75, -1.2, 0],
    ["bagazo", "molinos", "calderas", "bagazo", 0, 2.2, 0.62, 0.9, 0, 0],
    ["vapor", "calderas", "turbina", "vapor", 1, 8.5, 2.1, 3.2, 0, 1],
    ["vapor", "turbina", "evaporadores", "vapor", 1, 10, 1.9, 3.4, 0, 1],
    ["clarificar", "clarificador", "evaporadores", "claro", 0, 1.3, 0.62, 0.75, -1.2, 0],
    ["evaporar", "evaporadores", "tachos", "miel", 0, 1.3, 0.66, 0.75, -1.2, 0],
    ["tachos", "tachos", "centrifugas", "masa", 0, 1.3, 0.66, 0.75, -1.2, 0],
    ["centrifugar", "centrifugas", "secadora", "cristal", 0, 1.7, 0.5, 0.6, 1.2, 0],
    ["secar", "secadora", "ensacado", "cristal", 0, 1.7, 0.5, 0.6, 1.2, 0],
  ];
  const LINEA = ["descarga", "picado", "molinos", "calderas", "turbina", "clarificador", "evaporadores", "tachos", "centrifugas", "secadora", "ensacado"];
  const DUENO = { descarga: "descarga", picado: "picado", molinos: "molinos", bagazo: "calderas", vapor: "turbina",
    clarificar: "clarificador", evaporar: "evaporadores", tachos: "tachos", centrifugar: "centrifugas", secar: "secadora", ensacar: "ensacado" };

  function preparar(ctx, lista) {
    const { THREE, tonos, lin, COL, ES, scene, metros } = ctx;
    const noche = !!ES.noche, oscuro = ES.modo === 1;
    const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
    const cLuz = C("luz", "luces"), cLuces = C("luces", "luz");
    const col = {
      cana: tonos.verde.clone().multiplyScalar(oscuro ? 1.35 : 1.0),
      fibra: tonos.verde.clone().lerp(tonos.arena, 0.42),
      turbio: tonos.verde.clone().lerp(C("tierra_media", "costa"), 0.6).multiplyScalar(0.9),
      bagazo: tonos.arena.clone().lerp(C("tierra_alta", "costa"), 0.35),
      vapor: tonos.pavimento.clone().lerp(cLuz, 0.65),
      humo: tonos.asfalto.clone().lerp(tonos.pavimento, 0.55),
      agua: tonos.agua.clone().lerp(cLuz, 0.15).multiplyScalar(oscuro ? 1.4 : 1.1),
      claro: C("tierra_alta", "costa").lerp(cLuz, 0.45),
      miel: cLuces.clone().lerp(C("tierra_media", "costa"), 0.5),
      masa: cLuces.clone().lerp(C("tierra_media", "costa"), 0.42),
      cristal: cLuz.clone().lerp(tonos.pavimento, 0.12).multiplyScalar(oscuro ? 1.1 : 1.0),
      cal: tonos.pavimento.clone().lerp(cLuz, 0.7),
      lodo: C("tierra_media", "costa").multiplyScalar(0.5),
      metal: tonos.pavimento.clone().lerp(cLuz, 0.35),
      fuego: tonos.mal.clone().lerp(cLuces, 0.45),
      caliente: tonos.mal.clone().lerp(cLuces, 0.7),
      lampara: cLuces.clone().lerp(cLuz, 0.3),
      acento: tonos.acento.clone(),
      saco: tonos.pavimento.clone().lerp(cLuz, 0.55),
    };
    // ---- las piezas (una por ingeniocorte): su cadena de eventos, sus estaciones y su geometría
    const grupos = {};
    lista.forEach((e) => { (grupos[clave(e)] = grupos[clave(e)] || []).push(e); });
    const G = [];
    for (const k in grupos) {
      const evs = grupos[k].slice().sort((a, b) => a.t - b.t), e0 = evs[0];
      const M = metros(1) * (e0.tamano || 1), r = (e0.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
      const suelo = (x, y) => (ctx.suelo ? ctx.suelo(x, y) : ctx.altura(x, y));
      const est = {};
      for (const n in e0.est) { const [x, y] = e0.est[n]; est[n] = { x, y, g: suelo(x, y), ux, uy }; }
      // cada estación mira hacia donde sigue la línea (de la anterior a la siguiente): sus gestos van a lo largo de ella
      LINEA.forEach((n, i) => {
        const a = est[LINEA[Math.max(0, i - 1)]], b = est[LINEA[Math.min(LINEA.length - 1, i + 1)]], d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d > 1e-6) { est[n].ux = (b.x - a.x) / d; est[n].uy = (b.y - a.y) / d; }
      });
      // P(estación, u, v, h): u a lo largo de la línea en esa estación, v a lo ancho, h arriba (m)
      const P = (S, u, v, h) => [S.x + (u * S.ux - v * S.uy) * M, S.g + h * M, -(S.y + (u * S.uy + v * S.ux) * M)];
      // intervalos de cada tramo
      const iv = {}, ivR = {};
      TRAMOS.forEach((s) => { iv[s] = []; ivR[s] = []; });
      const tapa = [];
      for (const e of evs) {
        const t0 = e.t, t1 = e.t + Math.max(0.5, e.dur || 0);
        if (e.tramo === "abrir" || e.tramo === "cerrar") { tapa.push({ t0, d: Math.max(0.3, e.dur || 0), a: e.a }); continue; }
        const que = e.tramo === "todo" ? TRAMOS : [e.tramo];
        for (const s of que) { iv[s].push({ t0, t1, prev: e.previas !== false }); if (e.resalta !== false && e.tramo !== "todo") ivR[s].push({ t0, t1 }); }
      }
      const tS = {};
      TRAMOS.forEach((s) => { tS[s] = iv[s].length ? Math.min(...iv[s].map((q) => q.t0)) : Infinity; });
      // las líneas: su polilínea en la escena y su largo (m)
      const lineas = LINEAS.map((L, il) => {
        const A = est[L[1]], B = est[L[2]];
        const dx = B.x - A.x, dy = B.y - A.y, dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl;
        const off = L[8] * M, h = L[5];
        const a = { x: A.x + nx * off, y: A.y + ny * off, g: A.g }, b = { x: B.x + nx * off, y: B.y + ny * off, g: B.g };
        const Q = (S, hh) => [S.x, S.g + hh * M, -S.y];
        const pts = L[9] ? [Q(a, 4), Q(a, h), Q(b, h), Q(b, 4)] : [Q(a, h), Q(b, h)];
        const S = [0];
        for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
        return { L, il, pts, S, largo: S[S.length - 1] / M };
      });
      const sacos = [];
      // el anillo de la estación activa (en el suelo)
      const anillos = {};
      for (const s of TRAMOS) {
        if (!ivR[s].length) continue;
        const S = est[DUENO[s]], R = 4.2 * M;
        const g = new THREE.RingGeometry(R * 0.86, R, 64, 1);
        const mat = new THREE.ShaderMaterial({ uniforms: { c: { value: col.acento.clone() }, uA: { value: 0 } }, transparent: true, depthWrite: false,
          side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
          vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "uniform vec3 c; uniform float uA; void main(){ if (uA < 0.01) discard; gl_FragColor = vec4(srgb(c * 1.15), uA); }" });
        const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.position.set(S.x, S.g + 0.18 * M, -S.y);
        m.renderOrder = 5; m.frustumCulled = false; m.visible = false; scene.add(m);
        anillos[s] = { m, mat };
      }
      G.push({ pid: k, evs, M, ux, uy, r, est, P, iv, ivR, tS, tapa, abierto0: e0.abierto0 || 0, lineas, sacos, anillos, rl: {}, sem: (e0.semilla || 1) * 131 });
    }
    // ---- las partículas: una nube normal (granos, líquido, vapor, humo) y una aditiva (fuego, lámparas, brillo)
    const nube = (N, aditivo) => {
      const pos = new Float32Array(N * 3), aC = new Float32Array(N * 3), aD = new Float32Array(N * 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("aC", new THREE.BufferAttribute(aC, 3));
      g.setAttribute("aD", new THREE.BufferAttribute(aD, 3));
      g.setDrawRange(0, 0);
      const uPx = { value: 1 };
      const mat = new THREE.ShaderMaterial({
        uniforms: { uPx, uN: { value: noche ? 1 : 0 } }, transparent: true, depthWrite: false,
        blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: "uniform float uPx; attribute vec3 aC, aD; varying vec3 vC; varying float vA, vK;" +
          " void main(){ vC = aC; vA = aD.y; vK = aD.z; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
          " gl_PointSize = aD.y > 0.005 ? clamp(aD.x * uPx / max(1e-3, -mv.z), 1.6, 160.0) : 0.0; }",
        fragmentShader: SRGB + "uniform float uN; varying vec3 vC; varying float vA, vK; void main(){" +
          " vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; float a; vec3 c = vC;" +
          (aditivo
            ? " a = vA * exp(-r * r * 3.2); c *= 1.0 + 0.6 * exp(-r * r * 14.0);"
            : " if (vK < 0.5) { a = vA * (1.0 - smoothstep(0.72, 1.0, r)); c *= 1.08 - 0.32 * r + 0.18 * (-d.y); }" +
              " else { a = vA * exp(-r * r * 2.6) * 0.95; c *= 1.02 - 0.12 * r; }") +
          " if (a < 0.01) discard; gl_FragColor = vec4(srgb(c), min(1.0, a)); }",
      });
      const p = new THREE.Points(g, mat); p.frustumCulled = false; p.renderOrder = aditivo ? 9 : 8; scene.add(p);
      return { N, pos, aC, aD, g, uPx, n: 0 };
    };
    return { G, col, noche, A: nube(N1, false), B: nube(N2, true) };
  }

  // ---- lo que se ve en t
  function intensidad(Q, s, t) {
    let k = 0;
    for (const q of Q.iv[s]) {
      if (t < q.t0) continue;
      const sube = liso((t - q.t0) / RAMPA);
      if (t <= q.t1) k = Math.max(k, sube);
      else { const fin = q.prev ? SUAVE : 0; k = Math.max(k, fin + (1 - fin) * (1 - liso((t - q.t1) / BAJA))); }
    }
    return k;
  }
  // el reloj de un tramo: ∫ intensidad de 0 a t, por pasos de 1/30 s (una tabla que se alarga: la misma para cualquier orden
  // de cuadros, así que es pura de t)
  const HR = 1 / 30;
  function reloj(Q, s, t) {
    if (!(t > 0)) return 0;
    const T = Q.rl[s] || (Q.rl[s] = [0]), n = Math.floor(t / HR);
    while (T.length <= n) { const k = T.length; T.push(T[k - 1] + HR * intensidad(Q, s, (k - 0.5) * HR)); }
    return T[n] + (t - n * HR) * intensidad(Q, s, t);
  }
  function resalte(Q, s, t) {
    let a = 0;
    for (const q of Q.ivR[s]) if (t >= q.t0 - 0.05 && t <= q.t1 + 0.4) a = Math.max(a, liso((t - q.t0) / 0.3) * (1 - liso((t - q.t1) / 0.4)));
    return a;
  }
  function tapa(Q, t) {
    let cur = Q.abierto0;
    for (const c of Q.tapa) {
      if (t < c.t0) break;
      if (t < c.t0 + c.d) return cur + (c.a - cur) * liso((t - c.t0) / c.d);
      cur = c.a;
    }
    return cur;
  }

  function pintar(t, st, ctx) {
    const { hash } = ctx, col = st.col, A = st.A, B = st.B;
    A.n = 0; B.n = 0;
    const px = (ctx.cuadro && ctx.cuadro.pxKm) || ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
    A.uPx.value = px; B.uPx.value = px;
    const pon = (N, p, c, tam, a, k, f) => {
      if (N.n >= N.N || a < 0.01) return;
      const i = N.n++;
      N.pos[3 * i] = p[0]; N.pos[3 * i + 1] = p[1]; N.pos[3 * i + 2] = p[2];
      const m = f || 1;
      N.aC[3 * i] = c.r * m; N.aC[3 * i + 1] = c.g * m; N.aC[3 * i + 2] = c.b * m;
      N.aD[3 * i] = tam; N.aD[3 * i + 1] = a; N.aD[3 * i + 2] = k;
    };
    for (const Q of st.G) {
      const { M, P, est, sem } = Q;
      const hz = (i, k) => hash(i + sem, k);
      const K = {}, T = {};
      for (const s of TRAMOS) { K[s] = intensidad(Q, s, t); T[s] = t - Q.tS[s]; }
      const kEm = (s, te) => intensidad(Q, s, Q.tS[s] + te);     // la intensidad cuando salió la partícula
      // emisor: la m-ésima partícula salió en m·per (desde que arrancó el tramo) y vive `vida`; f(m, u ∈ [0, 1), edad)
      const emitir = (s, per, vida, id, f) => {
        const tau = T[s];
        if (!(tau >= 0)) return;
        const m1 = Math.floor(tau / per), m0 = Math.max(0, Math.ceil((tau - vida) / per));
        for (let m = m0; m <= m1; m++) {
          const edad = tau - m * per;
          if (edad < 0 || edad >= vida) continue;
          if (hz(m * 31 + id, 5) >= kEm(s, m * per)) continue;
          f(m, edad / vida, edad);
        }
      };
      // ---- la carcasa y las lámparas: a la pieza, por el canal de fases
      const fase = typeof ctx.fase === "function" ? ctx.fase : null;
      if (fase) {
        if (Q.tapa.length) fase(Q.pid, "abrir", tapa(Q, t));
        for (const s of TRAMOS) if (K[s] > 0) fase(Q.pid, s, K[s]);
      }
      const lamp = T.vapor >= 0 ? liso((T.vapor - 0.6) / 1.2) : 0;
      if (fase && lamp > 0) fase(Q.pid, "lamparas", lamp);
      // ---- el reloj de cada tramo, para lo que la pieza mueve (m525)
      if (ctx.cuadro) { const marcha = {}; for (const s of TRAMOS) marcha[s] = reloj(Q, s, t);
        (ctx.cuadro.ingenio = ctx.cuadro.ingenio || {})[Q.pid] = { marcha }; }
      // ---- lo que corre entre estaciones
      for (const Lq of Q.lineas) {
        const [s, , , cn, clase, , tam, paso] = Lq.L;
        const tau = T[s];
        if (!(tau >= 0)) continue;
        const largo = Lq.largo, avance = tau * V;
        const m0 = Math.max(0, Math.ceil((avance - largo) / paso)), m1 = Math.floor(avance / paso);
        for (let m = m0; m <= m1; m++) {
          const sm = avance - m * paso;
          if (sm < 0 || sm > largo) continue;
          if (hz(m * 17 + Lq.il * 7919, 3) >= kEm(s, m * paso / V)) continue;
          const sv = sm * M, S = Lq.S, pts = Lq.pts;
          let j = 1; while (j < S.length - 1 && S[j] < sv) j++;
          const f = (sv - S[j - 1]) / ((S[j] - S[j - 1]) || 1), a = pts[j - 1], b = pts[j];
          const jit = clase ? 0.35 : 0.18, w = (hz(m, 11 + Lq.il) - 0.5) * jit * M, w2 = (hz(m, 23 + Lq.il) - 0.5) * jit * M;
          const p = [a[0] + (b[0] - a[0]) * f + w, a[1] + (b[1] - a[1]) * f + w2 + (clase ? Math.sin(sm * 0.9) * 0.3 * M : 0), a[2] + (b[2] - a[2]) * f - w];
          // la masa cocida: miel ámbar con puntos claros
          let c = col[cn];
          if (cn === "masa" && hz(m, 41) < 0.4) c = col.cristal;
          const borde = Math.min(1, sm / 1.2, (largo - sm) / 1.2);
          const tm = (clase ? tam * (0.8 + 0.5 * hz(m, 9)) : tam * (0.85 + 0.3 * hz(m, 9))) * M;
          pon(A, p, c, tm, (clase ? 0.55 : 0.95) * Math.max(0.15, borde), clase, 0.9 + 0.2 * hz(m, 13));
        }
      }
      // ---- descarga: la caña cae del volteo al conductor
      const SD = est.descarga;
      emitir("descarga", 0.07, 0.9, 1, (m, u) => {
        const a = (hz(m, 1) - 0.5) * 4, h = 7.5 - 5 * u * u;
        pon(A, P(SD, -2.5 + 2.5 * u + 0.3 * a, a, h), col.cana, (0.7 + 0.4 * hz(m, 2)) * M, 0.95, 0, 0.85 + 0.3 * hz(m, 3));
      });
      // ---- picado: las cuchillas giran; sale la fibra
      const SP = est.picado;
      emitir("picado", 0.04, 0.6, 2, (m, u) => {
        const a = (hz(m, 4) - 0.5) * 3.2, b = hz(m, 5);
        pon(A, P(SP, 1.2 + 3 * u, a * u, 3.4 + (1.5 * b - 0.5) * u - 1.5 * u * u), col.fibra, 0.45 * M, 0.9, 0);
      });
      // ---- molinos: las masas giran, cae el jugo; agua sobre los que siguen al primero; el bagazo sale por el último
      const SM = est.molinos;
      const mol = [-2.6, 0, 2.6];
      mol.forEach((u0, im) => {
        emitir("molinos", 0.09, 0.6, 10 + im, (m, u) => {
          pon(A, P(SM, u0 + (hz(m, 6) - 0.5) * 1.6, (hz(m, 7) - 0.5) * 1.6, 1.3 - 1.1 * u * u), col.turbio, 0.5 * M, 0.95, 0);
        });
        if (im > 0) emitir("molinos", 0.035, 0.55, 20 + im, (m, u) => {
          pon(A, P(SM, u0 + (hz(m, 8) - 0.5) * 0.6, (hz(m, 9) - 0.5) * 1.4, 7.2 - 3.0 * u * u), col.agua, 0.42 * M, 0.95, 0);
        });
      });
      // ---- calderas: el fuego se aviva, chispas; humo de la chimenea
      const SC = est.calderas, SH = est.chimenea;
      const kF = Math.max(K.bagazo, 0.35 * K.vapor, 0.25 * K.molinos);
      if (kF > 0) {
        const fl = 0.75 + 0.25 * Math.sin(t * 13 + 1.3) * Math.sin(t * 7.1);
        pon(B, P(SC, 0, 0, 2.2), col.fuego, (4 + 3 * kF) * M, (st.noche ? 0.85 : 0.6) * kF * fl, 0);
        pon(B, P(SC, 0.8, 0.5, 1.5), col.caliente, 2.2 * M, (st.noche ? 0.9 : 0.7) * kF, 0);
      }
      emitir("bagazo", 0.12, 1.2, 30, (m, u) => {
        pon(B, P(SC, (hz(m, 1) - 0.5) * 2.5, (hz(m, 2) - 0.5) * 2.5, 2.4 + 4 * u), col.caliente, 0.5 * M, 0.9 * (1 - u), 0);
      });
      const humo = (s, id, per) => emitir(s, per, 6.5, id, (m, u, edad) => {
        const dr = 2 + 10 * u;
        pon(A, P(SH, dr * 0.6 + (hz(m, 3) - 0.5) * 2, dr * 0.5 + (hz(m, 4) - 0.5) * 2, 29 + 18 * u + 0.4 * edad), col.humo,
          (3 + 9 * u) * M, 0.5 * (1 - u) * liso(u / 0.08), 1);
      });
      humo("bagazo", 31, 0.4);
      // ---- vapor: la turbina gira; las lámparas se encienden
      const ST = est.turbina;
      if (lamp > 0) LINEA.forEach((n, j) => {
        const on = liso(lamp * (LINEA.length + 2) - j * 0.9);
        if (on <= 0) return;
        pon(B, P(est[n], 0, 0, 7.5), col.lampara, (st.noche ? 3.6 : 2.2) * M, (st.noche ? 0.8 : 0.18) * on, 0);
        pon(A, P(est[n], 0, 0, 7.5), col.lampara, 0.6 * M, on, 0, 1.25);
      });
      // ---- clarificar: la cal entra, el lodo baja
      const SL = est.clarificador;
      emitir("clarificar", 0.08, 0.8, 40, (m, u) => {
        pon(A, P(SL, -1 + (hz(m, 1) - 0.5) * 1.2, (hz(m, 2) - 0.5) * 1.2, 9.5 - 5 * u * u), col.cal, 0.42 * M, 0.95, 0);
      });
      emitir("clarificar", 0.12, 1.8, 41, (m, u) => {
        const a = hz(m, 3) * 6.283, rr = 1.6 * Math.sqrt(hz(m, 4));
        pon(A, P(SL, rr * Math.cos(a), rr * Math.sin(a), 3.4 - 2.8 * u), col.lodo, 0.48 * M, 0.9, 0);
      });
      // ---- evaporar: el vapor pasa de un cuerpo al siguiente y sube
      const SE = est.evaporadores, cuerpos = [-2.4, -0.8, 0.8, 2.4];
      emitir("evaporar", 0.3, 1.4, 50, (m, u) => {
        pon(A, P(SE, -2.4 + 4.8 * u, 0, 7.4 + 0.8 * Math.sin(u * Math.PI * 3)), col.vapor, 1.4 * M, 0.6, 1);
      });
      cuerpos.forEach((u0, ic) => emitir("evaporar", 0.55, 2.2, 51 + ic, (m, u) => {
        pon(A, P(SE, u0 + (hz(m, 1) - 0.5), (hz(m, 2) - 0.5), 7.8 + 5 * u), col.vapor, (1.2 + 2.2 * u) * M, 0.5 * (1 - u), 1);
      }));
      // ---- tachos: aparecen los cristales en la miel
      const SX = est.tachos;
      if (T.tachos >= 0 && K.tachos > 0) {
        const nv = Math.floor(48 * liso(T.tachos / 3));
        for (let j = 0; j < nv; j++) {
          const a = hz(j, 61) * 6.283, rr = 1.4 * Math.sqrt(hz(j, 62)), h = 2.6 + 3.2 * hz(j, 63);
          const tw = 0.55 + 0.45 * Math.sin(t * 5 + j * 1.7);
          pon(A, P(SX, rr * Math.cos(a), rr * Math.sin(a), h), col.cristal, 0.36 * M, tw * Math.max(0.5, K.tachos), 0, 1.15);
        }
        pon(B, P(SX, 0, 0, 4.2), col.miel, 5.5 * M, (st.noche ? 0.45 : 0.25) * K.tachos, 0);
      }
      // ---- centrifugar: las canastas giran, la miel sale por los lados, quedan los cristales
      const SF = est.centrifugas, canas = [-1.6, 0, 1.6];
      canas.forEach((u0, ic) => {
        if (T.centrifugar >= 0 && K.centrifugar > 0) {
          for (let j = 0; j < 7; j++) {
            const a = hz(j + ic * 9, 71) * 6.283, rr = 0.5 * Math.sqrt(hz(j + ic * 9, 72));
            pon(A, P(SF, u0 + rr * Math.cos(a), rr * Math.sin(a), 2.3), col.cristal, 0.42 * M, K.centrifugar, 0, 1.1);
          }
        }
        emitir("centrifugar", 0.05, 0.5, 80 + ic, (m, u) => {
          const a = hz(m, 1) * 6.283 + 14 * (T.centrifugar - u * 0.5), rr = 0.7 + 1.3 * u;
          pon(A, P(SF, u0 + rr * Math.cos(a), rr * Math.sin(a), 2.6 - 1.4 * u * u), col.miel, 0.4 * M, 0.95, 0);
        });
      });
      // ---- secar: el tambor gira con el cristal dentro; el aire caliente va a contracorriente
      const SS = est.secadora;
      if (T.secar >= 0 && K.secar > 0) for (const u0 of [-1.5, 0, 1.5]) for (let j = 0; j < 7; j++) {
        const th = j * Math.PI * 2 / 7 + 2.6 * T.secar + u0;
        pon(A, P(SS, u0, 1.1 * Math.cos(th), 2.6 + 1.1 * Math.sin(th)), col.cristal, 0.36 * M, 0.9 * K.secar, 0);
      }
      emitir("secar", 0.18, 1.5, 90, (m, u) => {
        pon(B, P(SS, 2.5 - 5 * u, (hz(m, 1) - 0.5) * 1.2, 2.6 + (hz(m, 2) - 0.5) * 1.2), col.caliente, 1.6 * M, (st.noche ? 0.4 : 0.25) * Math.sin(Math.PI * u), 0);
      });
      // ---- ensacar: el cristal cae en el saco, el saco se llena, se cierra y va a la estiba
      const SN = est.ensacado;
      emitir("ensacar", 0.03, 0.4, 100, (m, u) => {
        pon(A, P(SN, (hz(m, 1) - 0.5) * 0.4, (hz(m, 2) - 0.5) * 0.4, 6 - 3.4 * u), col.cristal, 0.36 * M, 0.95, 0);
      });
      // ---- la estación activa, en el acento
      for (const s in Q.anillos) {
        const a = resalte(Q, s, t), R = Q.anillos[s];
        R.m.visible = a > 0.01; R.mat.uniforms.uA.value = a * (0.75 + 0.25 * Math.sin(t * 4));
      }
    }
    for (const N of [A, B]) {
      N.g.setDrawRange(0, N.n);
      N.g.attributes.position.needsUpdate = true; N.g.attributes.aC.needsUpdate = true; N.g.attributes.aD.needsUpdate = true;
    }
  }

  MAQ.EVENTOS.procesaringenio = {
    orden: 6,
    armar(ctx, lista) { return preparar(ctx, lista); },
    aplicar() {},
    en(t, st, ctx) { if (st) pintar(t, st, ctx); },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
