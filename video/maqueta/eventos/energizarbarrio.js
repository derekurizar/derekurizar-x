// Evento «energizarbarrio» (ficha: energizarbarrio.json; reglas: scripts/maqueta_tipos/energizarbarrio.py): sobre una pieza
// `redbarrio`, la electricidad llega a la cuadra por TRAMOS que siguen la voz: «subestacion» (el transformador alta/media
// zumba y se enciende), «media» (un pulso corre por la línea de media sobre los postes y la deja viva), «poste» (llega al
// transformador del poste: destello y onda), «baja» (baja por el conductor de baja y la acometida hasta el contador),
// «casa» (la ventana de la casa protagonista se enciende) y «cuadra» (las demás ventanas, una tras otra, de la más cercana
// al poste a la más lejana o en orden fijo de azar); «todo» las seis seguidas en `dur`.
// Usa SOLO los lugares que la pieza publica («<pieza>.subestacion», «.transformador-at», «.linea-media», «.poste-N»,
// «.poste-transformador», «.linea-baja», «.acometida», «.casa», «.casa-N»; con su `lev`) y le dice a la pieza en qué tramo
// va por el canal oficial ctx.fase(pieza, …): los seis tramos (0–1) y «casa-N» (0–1, cada ventana de la cuadra), para que
// encienda sus propias ventanas y mueva a la gente de adentro. Lo cumplido se queda (la línea viva, las ventanas encendidas).
// Ilustrativo: ni la cantidad de pulsos ni la de ventanas cuentan usuarios. Seek puro: todo sale de t.
(function (MAQ) {
  const TRAMOS = ["subestacion", "media", "poste", "baja", "casa", "cuadra"];
  const PESOS = [0.10, 0.31, 0.06, 0.18, 0.12, 0.23];   // «todo»: reparto del 85 % de dur (casa en el 65 %: cuadra con el viaje_s de redbarrio = 0.65·dur)
  const PRE = 0.3;          // con el evento en t ≤ 0.1 (gancho): lo que ya lleva en el cuadro cero (fracción de dur)
  const V_LUZ = 34;         // m de maqueta por segundo de los pulsos (didáctico)
  // alturas por defecto (m sobre el suelo) si la pieza no publica `lev`
  const LEV = { "transformador-at": 4.5, subestacion: 4.5, "linea-media": 8.6, poste: 8.6, "poste-transformador": 7.2,
    "linea-baja": 6.2, acometida: 4.6, casa: 1.7 };
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const clave = (e) => e.pieza;

  function ventanas(e) {
    const t0 = e.t - (e.t <= 0.1 ? PRE * e.dur : 0), d = Math.max(0.3, e.dur || 0), out = {};
    const i = e.tramo === "todo" ? -1 : TRAMOS.indexOf(e.tramo);
    if (i < 0) {
      let a = t0;
      TRAMOS.forEach((f, k) => { const b = a + d * 0.85 * PESOS[k]; out[f] = [a, b]; a = b; });
      return out;
    }
    if (e.previas !== false) TRAMOS.slice(0, i).forEach((f) => { out[f] = [t0, t0 + Math.min(0.4, d * 0.12)]; });
    out[TRAMOS[i]] = [t0, t0 + d];
    return out;
  }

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

  MAQ.EVENTOS.energizarbarrio = {
    orden: 67,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, scene, metros } = ctx;
      const noche = !!ES.noche;
      const cLuz = tonos.acento.clone().multiplyScalar(noche ? 1.45 : 1.15);
      const cBlanco = cLuz.clone().lerp(lin(COL.luz || COL.luces || COL.acento), 0.6).multiplyScalar(1.2);
      const cCalida = lin(COL.luces || COL.luz || COL.acento).multiplyScalar(noche ? 1.3 : 1.1);
      const items = {};
      lista.forEach((e) => {
        const k = clave(e);
        if (!items[k]) items[k] = { e, eventos: [], W: {} };
        const it = items[k];
        it.eventos.push(e);
        const w = ventanas(e);
        for (const f in w) if (!it.W[f] || w[f][0] < it.W[f][0]) it.W[f] = w[f];
        if (e.orden === "azar") it.azar = true;
      });
      for (const k in items) {
        const it = items[k], e = it.e, M = metros(1);
        const L = e.lugares || {};
        const base = (x, y) => (ctx.suelo ? ctx.suelo(x, y) : ctx.altura(x, y));
        const P = (n, q) => {
          q = q || L[n];
          if (!q) return null;
          const lv = q.lev != null ? q.lev : (LEV[n] != null ? LEV[n] : (/^poste-\d+$/.test(n) ? LEV.poste : LEV.casa));
          return [q.x, base(q.x, q.y) + lv * M, -q.y];
        };
        // ---- la media: subestación → postes en orden (los que la pieza publica) → poste del transformador
        const pAT = P("transformador-at") || P("subestacion"), pPT = P("poste-transformador");
        const postes = Object.keys(L).filter((n) => /^poste-\d+$/.test(n)).map((n) => ({ n, q: L[n] }));
        const ref = L["transformador-at"] || L.subestacion, fin = L["poste-transformador"];
        let viaMedia = [];
        if (ref && fin) {
          const dFin = Math.hypot(fin.x - ref.x, fin.y - ref.y);
          viaMedia = postes.map((p) => ({ p, d: Math.hypot(p.q.x - ref.x, p.q.y - ref.y), df: Math.hypot(p.q.x - fin.x, p.q.y - fin.y) }))
            .filter((o) => o.d < dFin && o.df < dFin).sort((a, b) => a.d - b.d).map((o) => P(o.p.n));
        }
        if (!viaMedia.length && L["linea-media"]) viaMedia = [P("linea-media")];
        const sube = pAT ? [pAT[0], pAT[1] + 2.2 * M, pAT[2]] : null;
        const rutas = {
          media: [pAT, sube, ...viaMedia, pPT].filter(Boolean),
          baja: [pPT, P("linea-baja"), P("acometida"), P("casa")].filter(Boolean),
        };
        it.C = {}; it.cables = [];
        for (const n in rutas) {
          if (rutas[n].length < 2) continue;
          const c = cadena(rutas[n]);
          it.C[n] = c;
          // el cable vivo: un tubo fino que se enciende desde su origen hasta el frente (uHead) con bandas que corren
          const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal", 0.05),
            Math.max(24, Math.min(240, Math.round(c.L / (0.8 * M)))), (n === "media" ? 0.16 : 0.12) * M, 8, false);
          const mat = new THREE.ShaderMaterial({
            uniforms: { cA: { value: cLuz.clone() }, cB: { value: cBlanco.clone() }, uHead: { value: 0 }, uAlfa: { value: 0 }, uFase: { value: 0 }, uLm: { value: c.L / M } },
            transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: SRGB + "uniform vec3 cA, cB; uniform float uHead, uAlfa, uFase, uLm; varying vec2 vUv; void main(){" +
              " if (vUv.x > uHead || uAlfa < 0.01) discard; float s = vUv.x * uLm;" +
              " float banda = smoothstep(0.6, 1.0, sin((s / 6.0 - uFase) * 6.2832) * 0.5 + 0.5);" +
              " float fr = smoothstep(uHead - 6.0 / uLm, uHead, vUv.x) * step(uHead, 0.999);" +
              " gl_FragColor = vec4(srgb(mix(cA, cB, 0.4 * banda + 0.7 * fr)), uAlfa * (0.55 + 0.3 * banda + 0.15 * fr)); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 30; scene.add(m);
          it.cables.push({ n, mat });
        }
        // ---- la onda del destello (subestación y poste): un aro horizontal que se abre y se apaga
        const gA = new THREE.RingGeometry(0.82, 1, 40); gA.rotateX(-Math.PI / 2);
        it.aros = [pAT, pPT].map((p) => {
          if (!p) return null;
          const mA = new THREE.MeshBasicMaterial({ color: cBlanco.clone(), transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
          const a = new THREE.Mesh(gA, mA); a.position.set(p[0], p[1], p[2]); a.renderOrder = 31; a.frustumCulled = false; scene.add(a);
          return { a, mA, p };
        });
        // ---- las ventanas de la cuadra: las «casa-N» que publica la pieza, en orden (cerca → lejos del poste, o azar fijo)
        const o = fin || L.casa || ref || { x: 0, y: 0 };
        let casas = Object.keys(L).filter((n) => /^casa-\d+$/.test(n)).map((n, i) => ({ n, p: P(n), d: Math.hypot(L[n].x - o.x, L[n].y - o.y), h: ctx.hash(i + 1, 77) }));
        casas.sort((a, b) => (it.azar ? a.h - b.h : a.d - b.d));
        it.casas = casas;
        Object.assign(it, { pAT, pPT, pCasa: P("casa"), pCont: P("acometida"), M });
        // ---- los puntos de luz (pulsos, halos, chispas)
        const NP = 260;
        const pos = new Float32Array(NP * 3), aA = new Float32Array(NP), aC = new Float32Array(NP), aS = new Float32Array(NP);
        const gP = new THREE.BufferGeometry();
        gP.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        gP.setAttribute("aA", new THREE.BufferAttribute(aA, 1));
        gP.setAttribute("aC", new THREE.BufferAttribute(aC, 1));
        gP.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
        const matP = new THREE.ShaderMaterial({
          uniforms: { c0: { value: cLuz.clone() }, c1: { value: cBlanco.clone() }, c2: { value: cCalida.clone() }, uPx: { value: 1 }, uM: { value: M } },
          transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "uniform float uPx, uM; attribute float aA, aC, aS; varying float vA, vC; void main(){ vA = aA; vC = aC; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.01 ? clamp(aS * uM * uPx / max(1e-3, -mv.z), 3.0, 90.0) : 0.0; }",
          fragmentShader: SRGB + "uniform vec3 c0, c1, c2; varying float vA, vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = vC < 0.5 ? c0 : (vC < 1.5 ? c1 : c2); float nucleo = 1.0 - smoothstep(0.0, 0.35, r);" +
            " float a = vA * pow(1.0 - r, 1.6); if (a < 0.01) discard; gl_FragColor = vec4(srgb(c * (1.0 + 0.8 * nucleo)), a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 32; scene.add(mP);
        Object.assign(it, { NP, pos, aA, aC, aS, gP, matP });
      }
      return { items };
    },
    inicio(t, st) {
      if (!st) return;
      for (const k in st.items) {
        const it = st.items[k];
        it.aA.fill(0); it.n = 0;
        it.cables.forEach((q) => { q.mat.uniforms.uAlfa.value = 0; });
        it.aros.forEach((a) => { if (a) a.mA.opacity = 0; });
      }
    },
    aplicar(t, e, ctx, st) {
      if (!st) return;
      const it = st.items[clave(e)];
      if (!it || it.eventos[0] !== e) return;   // una pieza se dibuja una vez por cuadro (con las ventanas de todos sus eventos)
      const { clamp, suave, hash } = ctx, M = it.M;
      const p = {};
      TRAMOS.forEach((f) => { const w = it.W[f]; p[f] = w ? clamp((t - w[0]) / Math.max(1e-3, w[1] - w[0]), 0, 1) : 0; });
      const empezo = (f) => it.W[f] && t >= it.W[f][0];
      const fase = (n, x) => { if (ctx.fase) ctx.fase(e.pieza, n, x); };
      const punto = (xyz, a, c, s) => {
        if (!xyz || it.n >= it.NP || a < 0.01) return;
        const i = it.n++;
        it.pos[i * 3] = xyz[0]; it.pos[i * 3 + 1] = xyz[1]; it.pos[i * 3 + 2] = xyz[2];
        it.aA[i] = Math.min(1, a); it.aC[i] = c; it.aS[i] = s;
      };
      const cable = (n, head, a) => {
        const q = it.cables.find((c) => c.n === n);
        if (!q) return;
        const u = q.mat.uniforms;
        u.uHead.value = head; u.uAlfa.value = a; u.uFase.value = t * V_LUZ / 6;
      };
      const pulsos = (c, head, gap, a, s) => {
        if (!c || head <= 0) return;
        const Lh = c.L * head, g = gap * M, n = Math.min(30, Math.ceil(c.L / g));
        for (let j = 0; j < n; j++) {
          const sj = ((t * V_LUZ * M - j * g) % (n * g) + n * g) % (n * g);
          if (sj > Lh) continue;
          punto(c.en(sj), a * Math.min(1, sj / (3 * M), (Lh - sj) / (3 * M) + 0.3), 0, s);
        }
        if (head < 0.999) punto(c.en(Lh), a, 1, s * 2.2);   // el frente
      };
      const destello = (q, x, s) => {              // halo + aro que se abre (x: 0–1 desde que llega)
        if (!q) return;
        const fl = Math.exp(-5 * x);
        punto(q.p, 0.25 + 0.6 * fl, 1, s * (0.8 + 1.4 * fl));
        q.a.scale.setScalar((0.6 + 7 * suave(0, 1, x)) * M);
        q.mA.opacity = 0.85 * (1 - suave(0, 1, x));
      };
      // ---- subestacion: el transformador alta/media zumba (halo que late y chispas cortas) y queda encendido
      if (empezo("subestacion") && it.pAT) {
        const x = p.subestacion, on = suave(0, 0.5, x);
        const zumbido = 0.12 * Math.sin(t * 2 * Math.PI * 6) * (1 - suave(0.6, 1, x));
        const queda = 1 - 0.55 * suave(0.6, 1, x);      // fuerte mientras arranca; después, un brillo tenue que no tapa el equipo
        punto(it.pAT, on * (0.5 + zumbido) * queda, 0, 2.6 + 1.4 * on * queda);
        for (let j = 0; j < 6; j++) {               // chispas fijas por cada 1/10 s mientras arranca
          if (x >= 1) break;
          const z = Math.floor(t * 10), hx = hash(j, z) - 0.5, hy = hash(j, z + 313) - 0.5, hz = hash(j, z + 571);
          punto([it.pAT[0] + hx * 3.2 * M, it.pAT[1] + hz * 2 * M, it.pAT[2] + hy * 3.2 * M], 0.8 * on * (1 - x), 1, 1.1);
        }
        if (it.aros[0]) destello(it.aros[0], clamp((t - it.W.subestacion[0]) / Math.max(0.6, (it.W.subestacion[1] - it.W.subestacion[0])), 0, 1), 2.4);
        fase("subestacion", x);
      }
      // ---- media: el pulso corre por los postes y deja la línea viva
      if (empezo("media")) {
        const h = suave(0, 1, p.media);
        cable("media", h, Math.min(1, (t - it.W.media[0]) / 0.25));
        pulsos(it.C.media, h, 9, 0.9, 1.6);
        fase("media", p.media);
      }
      // ---- poste: llega al transformador del poste, destella y queda con un brillo tenue
      if (empezo("poste") && it.pPT) {
        const w = it.W.poste, x = clamp((t - w[0]) / Math.max(0.5, w[1] - w[0]), 0, 1);
        if (it.aros[1]) destello(it.aros[1], x, 4.5);
        punto(it.pPT, 0.3 + 0.08 * Math.sin(t * 3.1), 0, 2.2);
        fase("poste", p.poste);
      }
      // ---- baja: por el conductor de baja y la acometida hasta el contador de la casa
      if (empezo("baja")) {
        const h = suave(0, 1, p.baja);
        cable("baja", h, Math.min(1, (t - it.W.baja[0]) / 0.25));
        pulsos(it.C.baja, h, 5, 0.85, 1.1);
        if (it.pCont && h > 0.7) punto(it.pCont, 0.55 * suave(0.7, 1, h), 1, 1.6);
        fase("baja", p.baja);
      }
      // ---- casa: la ventana protagonista se enciende (cálida) y la pieza mueve a la gente de adentro
      if (empezo("casa")) {
        const x = p.casa, on = suave(0, 0.35, x);
        if (it.pCasa) {
          punto(it.pCasa, on * 0.75, 2, 4.2);
          punto(it.pCasa, Math.exp(-6 * x) * 0.9, 1, 3.5);
        }
        fase("casa", x);
      }
      // ---- cuadra: las demás ventanas, una tras otra (lo cumplido se queda)
      if (empezo("cuadra")) {
        const x = p.cuadra, n = it.casas.length;
        it.casas.forEach((c, i) => {
          const a = n > 1 ? 0.8 * i / (n - 1) : 0, k = suave(a, a + 0.2, x);
          if (c.p && k > 0) { punto(c.p, k * 0.7, 2, 4.2); punto(c.p, Math.max(0, 1 - Math.abs((x - a - 0.05) / 0.08)) * 0.6, 1, 2.6); }
          fase(c.n, k);
        });
        fase("cuadra", x);
      }
      it.gP.attributes.position.needsUpdate = true; it.gP.attributes.aA.needsUpdate = true;
      it.gP.attributes.aC.needsUpdate = true; it.gP.attributes.aS.needsUpdate = true;
      it.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
