// Evento «sombrear» (ficha: sombrear.json; reglas: scripts/maqueta_tipos/sombrear.py): el mecanismo de la sombra de lluvia
// por fases, sobre el relieve real, entre una entrada (el mar) y un valle, cruzando una cresta:
//   entrar  el aire húmedo (frío, azul) llega desde el mar en bandas de flechas que avanzan a ras del suelo;
//   subir   las bandas trepan la ladera de barlovento hasta la cresta (más claras a medida que se enfrían);
//   llover  sobre la ladera se forman nubes, de abajo hacia la cresta, y de ellas cae la lluvia, en celdas (no pareja);
//           la ladera húmeda se tiñe de bosque verde con sus árboles;
//   bajar   del otro lado las bandas bajan cálidas (naranja), sin nube, hasta el valle;
//   secar   el valle se tiñe pardo y aparece el monte bajo, despejado.
// Cada fase queda quieta al terminar (A1): lo que se mueve (las flechas, la lluvia) corre con un reloj que solo avanza
// mientras dura un evento «sombrear» del mismo corte y frena al acabar. Varios eventos del mismo corte (la misma `pieza`, o
// la misma entrada y el mismo valle) se encadenan: una fase deja hechas las anteriores. Con `pieza` (una sombralluvia) la
// geometría sale de ella y deja en ctx.cuadro.fases[pieza] (ctx.fase, m412; y en ctx.cuadro.sombrear, el nombre de antes) el
// avance de cada fase para que la pieza lo lea.
// Seek puro: todo sale de t − e.t y de ctx.hash. Sin colores escritos, sin texto ni números en el 3D.
(function (MAQ) {
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));";
  const FASES = ["entrar", "subir", "llover", "bajar", "secar"];
  const PESO_TODO = [0.17, 0.2, 0.23, 0.2, 0.2];   // cómo reparte `todo` su duración entre las cinco fases
  const NS = 180;                                     // muestras por banda
  const ANCHO = 7;                                    // px (medio ancho) de cada banda
  const NNUB = 190, NLLU = 1100, NARB = 420, NMON = 360;
  const TAU = 0.4;                                    // s: cómo frena lo que se mueve al terminar un evento

  const claveDe = (e) => e.corte || [e.entrada[0], e.entrada[1], e.valle[0], e.valle[1]].map((v) => Number(v).toFixed(2)).join("|");

  // el perfil de una banda: suelo, techo (el suelo «rellenado»: sube hasta la cresta y no baja en las hondonadas) y nivel
  function perfil(S, x0, y0, dx, dy, L, off) {
    const g = new Float32Array(NS), X = new Float32Array(NS), Y = new Float32Array(NS);
    for (let i = 0; i < NS; i++) {
      const s = i / (NS - 1);
      X[i] = x0 + dx * L * s; Y[i] = y0 + dy * L * s; g[i] = S(X[i], Y[i]);
    }
    const fw = new Float32Array(NS), bw = new Float32Array(NS), env = new Float32Array(NS);
    for (let i = 0; i < NS; i++) fw[i] = Math.max(g[i], i ? fw[i - 1] : -1e9);
    for (let i = NS - 1; i >= 0; i--) bw[i] = Math.max(g[i], i < NS - 1 ? bw[i + 1] : -1e9);
    for (let i = 0; i < NS; i++) env[i] = Math.min(fw[i], bw[i]);
    const sm = new Float32Array(NS), R = 6;
    for (let i = 0; i < NS; i++) {
      let a = 0, n = 0;
      for (let j = Math.max(0, i - R); j <= Math.min(NS - 1, i + R); j++) { a += env[j]; n++; }
      sm[i] = Math.max(a / n, g[i] + 0.35 * off);
    }
    return { g, X, Y, env: sm };
  }

  function armarCorte(ctx, e) {
    const { THREE, lin, COL, ES, hash, scene } = ctx, S = ctx.superficieVista(ctx.altura);
    const [x0, y0] = e.entrada, [x1, y1] = e.valle;
    const L = Math.max(1, Math.hypot(x1 - x0, y1 - y0)), dx = (x1 - x0) / L, dy = (y1 - y0) / L, nx = -dy, ny = dx;
    const W = Math.max(4, e.ancho_km || 50), noche = !!ES.noche;
    // el perfil del eje (lo más alto de tres cortes a lo ancho): la cresta y el pie de la ladera
    const ax = [-0.35, 0, 0.35].map((f) => perfil(S, x0 + nx * W * f, y0 + ny * W * f, dx, dy, L, 0));
    const gA = new Float32Array(NS);
    for (let i = 0; i < NS; i++) gA[i] = Math.max(ax[0].g[i], ax[1].g[i], ax[2].g[i]);
    let ic = Math.round((NS - 1) * 0.6);
    if (e.sc != null) ic = Math.round((NS - 1) * Math.max(0.15, Math.min(0.92, e.sc)));
    else { let m = -1e9; for (let i = Math.round(NS * 0.2); i < Math.round(NS * 0.93); i++) if (gA[i] > m) { m = gA[i]; ic = i; } }
    let g0 = 1e9; for (let i = 0; i <= ic; i++) g0 = Math.min(g0, gA[i]);
    const hc = gA[ic], rel = Math.max(hc - g0, 0.02 * L);
    let ip = ic; while (ip > 0 && gA[ip] > g0 + 0.18 * (hc - g0)) ip--;
    const sc = ic / (NS - 1), sp = Math.max(0.12, Math.min(sc - 0.08, ip / (NS - 1)));
    const off = 0.09 * rel + 0.004 * L;                // a qué altura sobre el suelo va el aire
    // ---- las bandas de aire
    const NL = Math.max(5, Math.min(9, Math.round(W / 9)));
    const cFrio = lin(COL.costa).lerp(lin(COL.luz), 0.25), cFrio2 = lin(COL.luz).lerp(lin(COL.costa), 0.35);
    const cCal = lin(COL.medio || COL.luces).lerp(lin(COL.mal || COL.acento), 0.35);
    const matB = new THREE.ShaderMaterial({
      uniforms: { ...ctx.uComun(), uAncho: { value: ANCHO }, cFrio: { value: cFrio }, cFrio2: { value: cFrio2 }, cCal: { value: cCal },
        cBorde: { value: lin(COL.linea) }, uFin: { value: 0 }, uAlfa: { value: 0 }, uFlujo: { value: 0 }, uSc: { value: sc },
        uSp: { value: sp }, uK: { value: 26 }, uAd: { value: ES.aditivo ? 1 : 0 } },
      vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false, depthTest: true,
      blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
      fragmentShader: `uniform vec3 cFrio, cFrio2, cCal, cBorde; uniform float uFin, uAlfa, uFlujo, uSc, uSp, uK, uAd;
        varying float vLado, vS;
        void main(){ if (vS > uFin || uAlfa < 0.002) discard;
          float l = abs(vLado);
          float ch = fract(vS * uK - uFlujo + 0.42 * l);                       // chevrones que apuntan río abajo
          float fl = smoothstep(0.0, 0.06, ch) * (1.0 - smoothstep(0.30, 0.40, ch));
          float cab = smoothstep(uFin - 0.05, uFin, vS);                       // la cabeza que avanza brilla
          float cuerpo = 1.0 - smoothstep(0.7, 1.0, l);
          float a = uAlfa * cuerpo * (0.3 + 0.7 * fl + 0.5 * cab) * smoothstep(0.0, 0.035, vS);
          if (a < 0.004) discard;
          float sube = smoothstep(uSp, uSc, vS), cal = smoothstep(uSc - 0.005, uSc + 0.07, vS);
          vec3 c = mix(mix(cFrio, cFrio2, sube), cCal, cal);
          if (uAd < 0.5) c = mix(cBorde, c, smoothstep(0.55, 0.8, 1.0 - l * 0.6) * 0.25 + 0.75);
          ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
    if (ctx.registrarCinta) ctx.registrarCinta(matB, ANCHO);
    const bandas = [], envs = [];
    for (let k = 0; k < NL; k++) {
      const f = NL > 1 ? k / (NL - 1) - 0.5 : 0, j = (hash(k, 3) - 0.5) * 0.06;
      const bx = x0 + nx * W * (f + j), by = y0 + ny * W * (f + j);
      const P = perfil(S, bx, by, dx, dy, L, off), o = off * (0.85 + 0.35 * hash(k, 4));
      const pts = [];
      for (let i = 0; i < NS; i++) {
        const s = i / (NS - 1), lomo = Math.exp(-Math.pow((s - sc) / 0.08, 2));   // sobre la cresta el aire va un poco más alto
        pts.push({ v: new THREE.Vector3(P.X[i], P.env[i] + o * (1 + 0.5 * lomo), -P.Y[i]), s, salto: false });
      }
      envs.push(P.env);
      const m = new THREE.Mesh(ctx.geoCinta(pts), matB); m.frustumCulled = false; m.renderOrder = 11; m.visible = false; scene.add(m);
      bandas.push(m);
    }
    const envA = new Float32Array(NS);
    for (let i = 0; i < NS; i++) { let m = -1e9; for (const v of envs) m = Math.max(m, v[i]); envA[i] = m; }
    const envEn = (s) => { const u = Math.max(0, Math.min(NS - 1, s * (NS - 1))), a = Math.floor(u), b = Math.min(NS - 1, a + 1); return envA[a] + (envA[b] - envA[a]) * (u - a); };
    const enS = (s, lat) => [x0 + dx * L * s + nx * lat, y0 + dy * L * s + ny * lat];
    // ---- partículas: nubes (0), lluvia (1), árboles (2), monte bajo (3)
    const NP = NNUB + NLLU + NARB + NMON, oN = 0, oL = NNUB, oA = NNUB + NLLU, oM = NNUB + NLLU + NARB;
    const g = new THREE.BufferGeometry(), F = (k) => new THREE.BufferAttribute(new Float32Array(NP * k), k);
    g.setAttribute("position", F(3)); for (const a of ["aTam", "aAlfa", "aTono", "aForma", "aRot"]) g.setAttribute(a, F(1));
    const A = g.attributes, info = new Float32Array(NP * 4);   // por partícula: s (o arranque), x, y, tope/suelo
    const s0n = sp + 0.3 * (sc - sp), s1n = Math.min(0.97, sc + 0.025);
    const celda = (s, lat) => 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(lat / W * 9.0 + s * 31.0 + 1.3) * Math.cos(lat / W * 4.0 - s * 17.0), 1.4);
    for (let j = 0; j < NNUB; j++) {      // nubes: sobre la ladera húmeda y la cresta, nunca del lado seco
      const i = oN + j, s = s0n + (s1n - s0n) * Math.pow(hash(j, 11), 0.7), lat = (hash(j, 12) - 0.5) * W * 1.15;
      const [x, y] = enS(s, lat), h = envEn(s) + off * (1.6 + 2.4 * hash(j, 13)) + 0.3 * rel * Math.max(0, (s - s0n) / (s1n - s0n));
      A.position.setXYZ(i, x, h, -y); A.aForma.setX(i, 0); A.aTono.setX(i, hash(j, 14)); A.aRot.setX(i, 6.283 * hash(j, 15));
      A.aTam.setX(i, (0.07 + 0.07 * hash(j, 16)) * W); info[4 * i] = (s - s0n) / (s1n - s0n);
    }
    for (let j = 0; j < NLLU; j++) {      // gotas: caen de la base de las nubes al suelo, más en unas celdas que en otras
      const i = oL + j, s = s0n + (s1n - 0.01 - s0n) * Math.pow(hash(j, 21), 0.8), lat = (hash(j, 22) - 0.5) * W * 1.05;
      const [x, y] = enS(s, lat);
      info[4 * i] = (s - s0n) / (s1n - s0n); info[4 * i + 1] = x; info[4 * i + 2] = y;
      info[4 * i + 3] = envEn(s) + off * 1.4;                 // la base de la nube
      A.aForma.setX(i, 1); A.aTono.setX(i, hash(j, 23)); A.aRot.setX(i, celda(s, lat));
      A.aTam.setX(i, (0.35 + 0.25 * hash(j, 24)) * off);
      A.position.setXYZ(i, x, S(x, y), -y);
    }
    for (let j = 0; j < NARB; j++) {      // árboles del bosque húmedo: copas oscuras sobre la ladera de barlovento
      const i = oA + j, s = sp - 0.04 + (sc + 0.015 - sp + 0.04) * hash(j, 31), lat = (hash(j, 32) - 0.5) * W * 1.1;
      const [x, y] = enS(s, lat);
      A.position.setXYZ(i, x, S(x, y) + 0.04 * off, -y); A.aForma.setX(i, 2); A.aTono.setX(i, hash(j, 33));
      A.aTam.setX(i, (0.012 + 0.01 * hash(j, 34)) * W); info[4 * i] = (s - sp) / Math.max(0.01, sc - sp);
    }
    for (let j = 0; j < NMON; j++) {      // monte bajo del valle seco: matas pardas sueltas
      const i = oM + j, s = sc + 0.06 + (1.02 - sc - 0.06) * Math.pow(hash(j, 41), 0.8), lat = (hash(j, 42) - 0.5) * W * 1.2;
      const [x, y] = enS(Math.min(1.04, s), lat);
      A.position.setXYZ(i, x, S(x, y) + 0.03 * off, -y); A.aForma.setX(i, 3); A.aTono.setX(i, hash(j, 43));
      A.aTam.setX(i, (0.006 + 0.007 * hash(j, 44)) * W); info[4 * i] = (s - sc) / Math.max(0.01, 1 - sc);
    }
    const cNube = lin(COL.luz), cGota = lin(COL.costa).lerp(lin(COL.luz), 0.45);
    const cVerde = lin(COL.bien || COL.tierra_media).lerp(lin(COL.linea), 0.45), cPardo = lin(COL.medio || COL.tierra_alta).lerp(lin(COL.linea), 0.5);
    const matP = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 1 }, uNoche: { value: noche ? 1 : 0 }, cNube: { value: cNube }, cSombra: { value: cNube.clone().lerp(lin(COL.linea), 0.45) },
        cGota: { value: cGota }, cArbol: { value: cVerde }, cMata: { value: cPardo } },
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.NormalBlending,
      vertexShader: `attribute float aTam, aAlfa, aTono, aForma, aRot; uniform float uPx;
        varying float vAlfa, vTono, vForma, vRot;
        void main(){ vAlfa = aAlfa; vTono = aTono; vForma = aForma; vRot = aRot;
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          float px = aTam * uPx / max(0.001, -mv.z);
          float lo = aForma < 0.5 ? 10.0 : aForma < 1.5 ? 9.0 : 3.0, hi = aForma < 0.5 ? 170.0 : aForma < 1.5 ? 34.0 : 16.0;
          gl_PointSize = aAlfa > 0.003 ? clamp(px, lo, hi) : 0.0; }`,
      fragmentShader: `uniform vec3 cNube, cSombra, cGota, cArbol, cMata; uniform float uNoche;
        varying float vAlfa, vTono, vForma, vRot;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; vec3 c; float a;
          if (vForma < 0.5) {                        // una bocanada de nube: blanda, rizada, con la panza en sombra
            float rz = r * (1.0 + 0.13 * sin(atan(d.y, d.x) * 5.0 + vRot));
            if (rz > 1.0) discard; a = (exp(-rz * rz * 2.3) - 0.1) * 0.95;
            c = mix(cSombra, cNube, smoothstep(-0.35, 0.3, -d.y)) * (0.9 + 0.15 * vTono) * (uNoche > 0.5 ? 0.38 : 1.0);
          } else if (vForma < 1.5) {                 // una gota: un trazo vertical fino
            float q = abs(d.x) * 9.0; a = exp(-q * q) * (1.0 - smoothstep(0.3, 0.5, abs(d.y))) * (0.55 + 0.45 * (0.5 - d.y));
            c = cGota * (uNoche > 0.5 ? 0.6 : 1.0);
          } else if (vForma < 2.5) {                 // una copa de árbol
            if (r > 1.0) discard; a = 1.0 - smoothstep(0.6, 1.0, r);
            c = cArbol * (0.75 + 0.45 * vTono) * (0.85 + 0.3 * (0.5 - d.y)) * (uNoche > 0.5 ? 0.5 : 1.0);
          } else {                                   // una mata de monte bajo
            float rz = r * (1.0 + 0.25 * sin(atan(d.y, d.x) * 3.0 + vTono * 6.0));
            if (rz > 1.0) discard; a = 1.0 - smoothstep(0.55, 1.0, rz);
            c = cMata * (0.75 + 0.4 * vTono) * (uNoche > 0.5 ? 0.5 : 1.0);
          }
          a *= vAlfa; if (a < 0.004) discard;
          ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
    const pts = new THREE.Points(g, matP); pts.frustumCulled = false; pts.renderOrder = 10; pts.visible = false; scene.add(pts);
    // ---- los tintes del suelo: la ladera húmeda (verde) y el valle seco (pardo), pegados al relieve
    function tinte(sa, sb, latf, color, orden, sem) {
      const nu = 48, nv = 26, pos = new Float32Array(nu * nv * 3), aw = new Float32Array(nu * nv), idx = [];
      for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
        const u = a / (nu - 1), v = b / (nv - 1), s = sa + (sb - sa) * u, lat = (v - 0.5) * W * latf;
        const [x, y] = enS(s, lat), k = a * nv + b;
        pos[3 * k] = x; pos[3 * k + 1] = S(x, y) + 0.02 * off; pos[3 * k + 2] = -y;
        const borde = Math.min(1, u / 0.18, (1 - u) / 0.18) * Math.min(1, v / 0.2, (1 - v) / 0.2);
        aw[k] = Math.max(0, borde) * (0.75 + 0.25 * hash(k, sem));
      }
      for (let a = 0; a < nu - 1; a++) for (let b = 0; b < nv - 1; b++) {
        const p = a * nv + b; idx.push(p, p + 1, p + nv, p + 1, p + nv + 1, p + nv);
      }
      const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      gg.setAttribute("aW", new THREE.BufferAttribute(aw, 1)); gg.setIndex(idx);
      const mt = new THREE.ShaderMaterial({ uniforms: { cT: { value: color }, uAlfa: { value: 0 }, uFrente: { value: 0 } },
        transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        vertexShader: `attribute float aW; varying float vW; varying vec3 vP;
          void main(){ vW = aW; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 cT; uniform float uAlfa, uFrente; varying float vW; varying vec3 vP;
          void main(){ float n = 0.5 + 0.25 * sin(vP.x * 0.9 + sin(vP.z * 0.7)) + 0.25 * sin(vP.z * 1.3 - vP.x * 0.4);
            float a = uAlfa * vW * (0.55 + 0.35 * n); if (a < 0.004) discard;
            vec3 c = cT * (0.85 + 0.3 * n); ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
      const m = new THREE.Mesh(gg, mt); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; scene.add(m);
      return { m, mt };
    }
    const verde = tinte(Math.max(0.02, sp - 0.06), Math.min(0.98, sc + 0.02), 1.15, lin(COL.bien || COL.tierra_media).lerp(lin(COL.tierra_media), 0.35), 8, 51);
    const pardo = tinte(Math.min(0.97, sc + 0.04), 1.06, 1.25, lin(COL.medio || COL.tierra_alta).lerp(lin(COL.linea), 0.3), 8, 52);
    return { bandas, matB, pts, matP, A, info, verde, pardo, sc, sp, oN, oL, oA, oM, NP, off, S, clave: claveDe(e) };
  }

  // el avance de cada fase que pide un evento en tr (las anteriores a la suya quedan hechas pronto)
  function avance(e, tr, D, suave) {
    const P = [0, 0, 0, 0, 0];
    if (e.fase === "todo") {
      let a = 0;
      for (let k = 0; k < 5; k++) { const b = a + PESO_TODO[k] * D; P[k] = suave(a, b, tr); a = b; }
      return P;
    }
    const f = Math.max(0, FASES.indexOf(e.fase)), pre = Math.min(0.6, 0.15 * D);
    for (let k = 0; k < f; k++) P[k] = suave(0, pre, tr);
    P[f] = suave(f > 0 ? 0.05 * D : 0, 0.92 * D, tr);
    return P;
  }

  MAQ.EVENTOS.sombrear = {
    orden: 44,
    armar(ctx, lista) {
      const cortes = new Map();
      for (const e of lista) { const k = claveDe(e); if (!cortes.has(k)) cortes.set(k, armarCorte(ctx, e)); }
      return { lista, cortes, est: new Map() };
    },
    inicio(t, st, ctx) {
      if (!st) return;
      st.est = new Map();
      for (const [k, C] of st.cortes) {
        st.est.set(k, { P: [0, 0, 0, 0, 0], reloj: 0, vis: 0, vivo: 0 });
        for (const b of C.bandas) b.visible = false;
        C.pts.visible = false; C.verde.m.visible = false; C.pardo.m.visible = false;
      }
      if (ctx.cuadro) ctx.cuadro.sombrear = {};
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      const E = st.est.get(claveDe(e)); if (!E) return;
      const { suave } = ctx, D = Math.max(0.5, e.dur), tr = t - e.t;
      const P = avance(e, tr, D, suave);
      for (let k = 0; k < 5; k++) E.P[k] = Math.max(E.P[k], P[k]);
      E.vis = Math.max(E.vis, e.queda !== false ? 1 : 1 - suave(D, D + 0.8, tr));
      E.reloj += Math.min(tr, D) + TAU * (1 - Math.exp(-Math.max(0, tr - D) / TAU));   // corre durante el evento y frena al acabar
      E.vivo = Math.max(E.vivo, 1 - suave(D, D + 0.6, tr));
      E.int = Math.max(E.int || 0, e.intensidad == null ? 0.8 : e.intensidad);
      E.pieza = e.pieza || E.pieza;
    },
    en(t, st, ctx) {
      if (!st) return;
      const { suave, clamp } = ctx;
      for (const [k, C] of st.cortes) {
        const E = st.est.get(k); if (!E || E.vis <= 0) continue;
        const [pe, ps, pl, pb, pz] = E.P, vis = E.vis, I = 0.45 + 0.55 * (E.int == null ? 0.8 : E.int);
        if (E.pieza && ctx.cuadro) {
          ctx.cuadro.sombrear[E.pieza] = { entrar: pe, subir: ps, llover: pl, bajar: pb, secar: pz };   // (el nombre de antes)
          if (ctx.fase) { ctx.fase(E.pieza, "entrar", pe); ctx.fase(E.pieza, "subir", ps); ctx.fase(E.pieza, "llover", pl); ctx.fase(E.pieza, "bajar", pb); ctx.fase(E.pieza, "secar", pz); }   // m412: el canal oficial
          if (ctx.cuadro.brillo && (ps > 0 && pb < 1)) ctx.cuadro.brillo[E.pieza] = Math.max(ctx.cuadro.brillo[E.pieza] || 0, 1 + 0.25 * ps * (1 - pb));
        }
        // las bandas: hasta dónde llegó el aire y cuánto corren las flechas
        const fin = C.sp * pe + (C.sc - C.sp) * ps + (1 - C.sc) * pb;
        if (fin > 0.002) {
          for (const b of C.bandas) b.visible = true;
          const U = C.matB.uniforms;
          U.uFin.value = fin; U.uAlfa.value = 0.92 * vis * (1 - 0.35 * pz); U.uFlujo.value = 0.55 * E.reloj;
        }
        // las partículas
        const A = C.A, inf = C.info, rl = E.reloj;
        let alguna = false;
        for (let j = 0; j < NNUB; j++) {                 // nubes: se forman del pie hacia la cresta
          const i = C.oN + j, u = inf[4 * i], a = suave(0.5 * u, 0.5 * u + 0.35, pl);
          A.aAlfa.setX(i, 0.85 * a * vis * (0.7 + 0.3 * I)); if (a > 0) alguna = true;
        }
        for (let j = 0; j < NLLU; j++) {                 // gotas: caen (con el reloj) desde la base de la nube
          const i = C.oL + j, u = inf[4 * i], x = inf[4 * i + 1], y = inf[4 * i + 2], top = inf[4 * i + 3];
          const a = suave(0.5 * u + 0.22, 0.5 * u + 0.5, pl) * A.aRot.getX(i) * (ctx.hash(j, 25) < 0.4 + 0.6 * I ? 1 : 0);
          const base = C.S(x, y), f = (ctx.hash(j, 26) + rl * (1.6 + 0.8 * ctx.hash(j, 27))) % 1;
          A.position.setXYZ(i, x, top - (top - base) * f, -y);
          A.aAlfa.setX(i, 0.75 * a * vis * (1 - suave(0.88, 1, f)));
        }
        for (let j = 0; j < NARB; j++) {                 // el bosque de la ladera húmeda se aviva con la lluvia
          const i = C.oA + j, u = inf[4 * i];
          A.aAlfa.setX(i, 0.9 * suave(0.35 + 0.4 * clamp(1 - u), 0.6 + 0.4 * clamp(1 - u), pl) * vis);
        }
        for (let j = 0; j < NMON; j++) {                 // el monte bajo del valle seco
          const i = C.oM + j, u = inf[4 * i];
          A.aAlfa.setX(i, 0.85 * suave(0.15 * u, 0.15 * u + 0.6, pz) * vis);
        }
        if (alguna || pl > 0 || pz > 0) {
          C.pts.visible = true; C.matP.uniforms.uPx.value = ctx.cuadro ? ctx.cuadro.pxKm : 1;
          for (const nm of ["position", "aAlfa"]) A[nm].needsUpdate = true;
        }
        if (pl > 0) { C.verde.m.visible = true; C.verde.mt.uniforms.uAlfa.value = 0.5 * suave(0.2, 0.9, pl) * vis; }
        if (pz > 0) { C.pardo.m.visible = true; C.pardo.mt.uniforms.uAlfa.value = 0.62 * suave(0, 0.85, pz) * vis; }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
