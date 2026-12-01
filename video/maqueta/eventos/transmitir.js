// Evento «transmitir» (ficha: transmitir.json; reglas: scripts/maqueta_tipos/transmitir.py): sobre una pieza
// `lineatransmision`, la energía por FASES que siguen la voz:
// - salir: pulsos de luz salen de las barras de la subestación y corren por los TRES conductores de torre en torre
//   (`desde` → `hasta`, lugares de la pieza); cada torre destella al pasar la cabeza y queda como brasa; la línea queda
//   encendida detrás de la cabeza.
// - juntar: por las llegadas corren pulsos desde las otras centrales (todas o las de `desde`) y se juntan en las barras del
//   nodo, que se encienden con un anillo de acento.
// - despachar: las otras centrales se encienden una tras otra en un orden fijo por la semilla de la pieza (ilustrativo:
//   ninguna lleva nombre ni potencia) y su línea se enciende hasta el nodo.
// Lo encendido queda encendido. La geometría de los conductores sale de lo que la pieza PUBLICA en MAQ.LINEATRANSMISION
// (alto, estaciones, nudos, plantas, terrazas) y de sus parámetros resueltos (`geo`): las mismas torres, flechas y
// pórticos que dibuja la pieza. Nada de texto ni números en el 3D; la cantidad de pulsos es dibujo, no un dato.
// Seek puro: todo sale de t − e.t.
(function (MAQ) {
  const TAU = 2 * Math.PI, HS = 30, HW = 30, NMAX = 8, NS = 14;
  const XS = [-7, 0, 7], BS = [5, 8, 11], BN = [3, 6, 9];
  const DEF = ["hidro", "termica", "solar", "hidro"];
  const ANCHO = 2.6;   // px (medio ancho) de cada conductor encendido; el núcleo lo ajusta a la distancia (registrarCinta)
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));";
  const fase0 = (s) => ((s * 0.6180339887) % 1) * TAU;
  const lerp3 = (A, B, q) => [A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q, A[2] + (B[2] - A[2]) * q];

  // los tiempos de una carrera (segundos desde su arranque): la cabeza tarda Tv; los demás pulsos salen detrás cada `gap`
  function plan(D, N, vel, parte) {
    const Tv = Math.max(0.25, Math.min(0.85 * D, parte * D / Math.max(0.2, vel || 1)));
    const gap = N > 1 ? Math.max(0.05, Math.min(0.4 * Tv, (0.92 * D - Tv) / (N - 1))) : 0;
    return { Tv, gap };
  }

  // ---- los conductores de la pieza (en three), con la misma cuenta que lineatransmision.js
  function geometria(ctx, g) {
    const LT = MAQ.LINEATRANSMISION;
    if (!LT || !LT.alto || !g) return null;
    const { clamp } = ctx;
    const K = g.tamano || 1, M = ctx.metros(1) * K, sm = g.semilla | 0, ph = fase0(sm);
    const N = clamp(g.torres | 0, 4, 14), LLE = clamp(g.llegadas | 0, 0, 4);
    let TIP = (g.plantas && g.plantas.length ? g.plantas : DEF).filter((x) => x === "hidro" || x === "termica" || x === "solar");
    if (!TIP.length) TIP = DEF;
    const r = (g.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
    const P = LT.nudos(N, sm), T = LT.terrazas(N, LLE, sm, TIP, ph), PL = LT.plantas(N, LLE, sm, TIP, ph);
    const { est, kn } = LT.estaciones(N, sm), UN = est[kn - 1][0], ZN = est[kn - 1][1];
    const y0 = (ctx.suelo ? ctx.suelo(g.x, g.y) : ctx.altura(g.x, g.y)) - 0.3 * M;
    const E = (u, v, z) => [g.x + (u * ux - v * uy) * M, y0 + z * M, -(g.y + (u * uy + v * ux) * M)];
    const h = (u, v) => LT.alto(u, v, ph, P, T);
    const marco = (au, av, a, z0) => { const c = Math.cos(a), s = Math.sin(a); return (x, y, z) => E(au + x * c - y * s, av + x * s + y * c, z0 + z); };
    const aUV = (au, av, a) => { const c = Math.cos(a), s = Math.sin(a); return (x, y) => [au + x * c - y * s, av + x * s + y * c]; };
    const fijo = (F, loc, u, v, z0) => ({ tipo: "fijo", u, v, fases: loc.map((q) => F(q[0], q[1], q[2])), zf: loc.map((q) => z0 + q[2]) });
    const zFase = (sp, j) => sp.tipo === "torre" ? h(sp.u, sp.v) + HW + sp.ext - 3.5 : sp.zf[j];
    // una línea: el despeje de la pieza (alarga la torre si un vano raspa) y los tres conductores con su flecha
    const linea = (sops) => {
      for (let it = 0; it < 3; it++) for (let i = 0; i + 1 < sops.length; i++) {
        const A = sops[i], B = sops[i + 1], span = Math.hypot(B.u - A.u, B.v - A.v), f = 0.03 * span + 1;
        let falta = 0;
        for (let q = 0.08; q < 0.95; q += 0.07) { const z = zFase(A, 1) + (zFase(B, 1) - zFase(A, 1)) * q - 4 * f * q * (1 - q);
          falta = Math.max(falta, h(A.u + (B.u - A.u) * q, A.v + (B.v - A.v) * q) + 11 - z); }
        if (falta > 0.2) for (const X of [A, B]) if (X.tipo === "torre") X.ext = Math.min(24, X.ext + falta * 1.1);
      }
      const W = sops.map((sp) => { if (sp.tipo !== "torre") return { fases: sp.fases, cruz: null };
        const F = marco(sp.u, sp.v, sp.a, h(sp.u, sp.v)), zw = HW + sp.ext;
        return { fases: [-8.6, 0, 8.6].map((y) => F(0, y, zw - 3.5)), cruz: F(0, 0, zw + 0.7) }; });
      const cams = [[], [], []], us = [];
      for (let i = 0; i + 1 < sops.length; i++) {
        const span = Math.hypot(sops[i + 1].u - sops[i].u, sops[i + 1].v - sops[i].v), sag = (0.03 * span + 1) * M;
        for (let j = 0; j < NS; j++) { const q = j / NS; us.push(sops[i].u + (sops[i + 1].u - sops[i].u) * q);
          for (let fz = 0; fz < 3; fz++) { const a = lerp3(W[i].fases[fz], W[i + 1].fases[fz], q); a[1] -= sag * 4 * q * (1 - q); cams[fz].push(a); } }
      }
      us.push(sops[sops.length - 1].u);
      for (let fz = 0; fz < 3; fz++) cams[fz].push(W[W.length - 1].fases[fz].slice());
      return { cams, us, W };
    };
    const FS = marco(0, 0, 0, HS), FN = marco(UN, 0, 0, ZN);
    // ---- la línea principal: barras de la salida → torres → barras del nodo → torres → la torre de detrás
    const t1 = [fijo(FS, XS.map((y) => [46.8, y, 13.4]), 46.8, 0, HS)], t2 = [fijo(FN, XS.map((y) => [48.8, y, 13.4]), UN + 48.8, 0, ZN)];
    const torres = [];
    est.forEach(([u, , nodo], k) => { if (nodo === true) return; const sp = { tipo: "torre", u, v: 0, a: 0, ext: 0 };
      (k < kn - 1 ? t1 : t2).push(sp); if (nodo === false) torres.push(sp); });
    t1.push(fijo(FN, XS.map((y) => [-48.8, y, 13.4]), UN - 48.8, 0, ZN));
    const L1 = linea(t1), L2 = linea(t2);
    const principal = [0, 1, 2].map((j) => [FS(BS[j], XS[j], 9.5), ...L1.cams[j], FN(-36, BN[j], 9.5), FN(36, BN[j], 9.5), ...L2.cams[j]]);
    const usP = [8, ...L1.us, UN - 36, UN + 36, ...L2.us];
    const cruces = [];   // las torres (con nombre y la de detrás): dónde destellan y su u
    t1.concat(t2).forEach((sp) => { if (sp.tipo === "torre") { const W = (t1.includes(sp) ? L1 : L2).W[(t1.includes(sp) ? t1 : t2).indexOf(sp)]; cruces.push({ u: sp.u, p: W.cruz }); } });
    // ---- las llegadas: de cada central a sus barras del nodo
    const llegadas = PL.map(([le, , cu, cv, zc]) => {
      const sd = cv > 0 ? 1 : -1, xb = cu < UN ? -20 : 20, bb = BN.map((y) => sd * y);
      const dest = fijo(FN, XS.map((s) => [xb - sd * s, sd * 58 + sd * 2.8, 12.4]).reverse(), UN + xb, sd * 58, ZN);
      const a = Math.atan2(dest.v - cv, dest.u - cu), F = marco(cu, cv, a, zc), U = aUV(cu, cv, a);
      const [au, av] = U(48.8, 0), A = fijo(F, XS.map((s) => [48.8, s, 12.4]), au, av, zc);
      const L = Math.hypot(dest.u - A.u, dest.v - A.v), n = Math.max(1, Math.round(L / 140)), sops = [A];
      for (let k = 1; k < n; k++) { const q = k / n; sops.push({ tipo: "torre", u: A.u + (dest.u - A.u) * q, v: A.v + (dest.v - A.v) * q, a: Math.atan2(dest.v - A.v, dest.u - A.u), ext: 0 }); }
      sops.push(dest);
      const Lx = linea(sops);
      const fases = [0, 1, 2].map((i) => [F(38, XS[i] * 0.7, 6.5), ...Lx.cams[i], FN(xb + XS[2 - i] * 0.8, bb[2 - i], 9.5)]);
      const tor = sops.map((sp, i) => sp.tipo === "torre" ? { i, p: Lx.W[i].cruz } : null).filter(Boolean);
      return { le, fases, central: F(-14, 0, 14), tor, nseg: sops.length - 1 };
    });
    const barras = [...BN, ...BN.map((y) => -y)].map((y) => [FN(-36, y, 9.5), FN(36, y, 9.5)]);
    return { M, principal, usP, cruces, llegadas, barras, nodo: FN(0, 0, 9.5), salida: FS(8, 0, 9.5), UN };
  }

  // una polilínea → {pts (para la cinta), S (acumulado), L}
  function cadena(THREE, pts) {
    const S = [0];
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; S.push(S[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
    const L = Math.max(1e-6, S[S.length - 1]);
    const cp = pts.map((p, i) => ({ v: new THREE.Vector3(p[0], p[1], p[2]), s: S[i] / L, salto: i === pts.length - 1 }));
    const en = (f) => { const s = Math.max(0, Math.min(1, f)) * L; let k = 1; while (k < S.length - 1 && S[k] < s) k++;
      const a = pts[k - 1], b = pts[k] || a, w = (s - S[k - 1]) / ((S[k] - S[k - 1]) || 1); return lerp3(a, b, Math.max(0, Math.min(1, w))); };
    return { cp, S, L, en };
  }

  MAQ.EVENTOS.transmitir = {
    orden: 46,
    armar(ctx, lista) {
      const { THREE, lin, COL, CFG, ES, scene } = ctx;
      const cAc = lin(COL.acento);
      const cNuc = ES.aditivo ? lin(COL.luces || COL.acento).lerp(lin(COL.acento), 0.3) : lin(COL.acento).lerp(lin(COL.luces || COL.acento), 0.35);
      const cBorde = lin(COL.linea);
      const geos = {};
      const cinta = (pts, ancho) => {
        const c = cadena(THREE, pts);
        const mat = new THREE.ShaderMaterial({
          uniforms: { ...ctx.uComun(), uAncho: { value: ancho }, cAc: { value: cAc }, cNuc: { value: cNuc }, cBorde: { value: cBorde },
            uIni: { value: 0 }, uCab: { value: 0 }, uAlfa: { value: 0 }, uResp: { value: 1 }, uL: { value: c.L },
            uSig: { value: Math.max(1.5, 0.03 * c.L) }, uP: { value: new Array(NMAX).fill(-9) },
            uAditivo: { value: ES.aditivo ? 1 : 0 }, uNoche: { value: ES.noche ? 1 : 0 } },
          vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false, depthTest: true,
          blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
          fragmentShader: `uniform vec3 cAc, cNuc, cBorde; uniform float uIni, uCab, uAlfa, uResp, uL, uSig, uAditivo, uNoche; uniform float uP[${NMAX}];
            varying float vLado, vS;
            void main(){ if (vS > uCab + 0.0005 || vS < uIni - 0.0005) discard;
              float l = abs(vLado);
              float perfil = exp(-l * l * 4.0) * (1.0 - smoothstep(0.84, 1.0, l));
              float pul = 0.0;
              for (int k = 0; k < ${NMAX}; k++) { float d = (vS - uP[k]) * uL; if (uP[k] > -1.0) {
                float q = d / uSig; pul += exp(-q * q) * (d < 0.0 ? 1.0 : 0.0) + exp(-q * q * 9.0) * (d >= 0.0 ? 1.0 : 0.0); } }
              pul = clamp(pul, 0.0, 1.6);
              float b = (uAditivo > 0.5 ? 0.5 + 0.12 * uNoche : 0.85) * uResp + 1.1 * pul;
              float a = uAlfa * perfil * clamp(b, 0.0, 1.0); if (a < 0.004) discard;
              vec3 c = mix(cAc, cNuc, clamp(pul, 0.0, 1.0) * exp(-l * l * 10.0));
              if (uAditivo < 0.5) c = mix(cBorde, c, smoothstep(0.55, 0.85, 1.0 - l * 0.9 + 0.35));
              ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
        const m = new THREE.Mesh(ctx.geoCinta(c.cp), mat); m.frustumCulled = false; m.renderOrder = 12; m.visible = false; scene.add(m);
        if (ctx.registrarCinta) ctx.registrarCinta(mat, ancho);
        return { m, mat, c };
      };
      const W0 = ES.aditivo ? ANCHO : ANCHO * 1.3;
      let NP = 1;
      const evs = lista.map((e, iv) => {
        const k = e.pieza;
        if (!(k in geos)) geos[k] = geometria(ctx, e.geo);
        const G = geos[k];
        const V = { e, G, cintas: [], ok: !!G };
        if (!G) return V;
        if (e.fase === "salir") {
          V.cintas = G.principal.map((pts) => cinta(pts, W0));
          // u → fracción del conductor del medio (las tres fases van parejas)
          const c = V.cintas[1].c, us = G.usP;
          const fu = (u) => { if (u <= us[0]) return 0; for (let i = 1; i < us.length; i++) if (us[i] >= u) {
            const w = (u - us[i - 1]) / ((us[i] - us[i - 1]) || 1); return (c.S[i - 1] + (c.S[i] - c.S[i - 1]) * w) / c.L; } return 1; };
          V.f0 = fu(e.u_desde || 0); V.f1 = e.u_hasta >= 1e5 ? 1 : fu(e.u_hasta);
          V.cruces = G.cruces.map((q) => ({ p: q.p, f: fu(q.u) })).filter((q) => q.f > V.f0 + 1e-3 && q.f < V.f1 + 1e-3);
          V.ini = e.u_desde > 1 ? (G.cruces.find((q) => Math.abs(q.u - e.u_desde) < 1) || {}).p || V.cintas[1].c.en(V.f0) : G.salida;
          V.fin = e.hasta === "nodo" || e.hasta === "barras" ? G.nodo : V.cintas[1].c.en(V.f1);
          NP += NMAX * 3 + V.cruces.length + 3;
        } else {
          const sel = G.llegadas.filter((q) => (e.centrales || []).includes(q.le));
          V.ramas = sel.map((q) => {
            const cintas = q.fases.map((pts) => cinta(pts, W0 * 0.9)), c = cintas[1].c;
            // la torre i de la rama está en el punto 1 + i·NS del conductor (el 0 es el patio de la central)
            return { q, cintas, tor: q.tor.map((x) => ({ p: x.p, f: c.S[Math.min(c.S.length - 1, 1 + x.i * NS)] / c.L })) };
          });
          if (e.fase === "juntar") V.barras = G.barras.map((pts) => cinta(pts, W0 * 1.15));
          // despachar: un orden fijo por la semilla de la pieza (ilustrativo)
          const sm = (e.geo && e.geo.semilla) | 0;
          V.orden = V.ramas.map((R, i) => ({ i, k: ctx.hash(sm + 11, i * 7 + 3) })).sort((a, b) => a.k - b.k).map((o) => o.i);
          NP += V.ramas.length * (NMAX * 3 + 8) + 4;
        }
        V.clave = [e.t, e.pieza, e.fase].join("|");
        V.iv = iv;
        return V;
      });
      const g = new THREE.BufferGeometry(), F = (k) => new THREE.BufferAttribute(new Float32Array(NP * k), k);
      g.setAttribute("position", F(3)); for (const a of ["aNuc", "aBrasa", "aAn", "aFase", "aTam"]) g.setAttribute(a, F(1));
      const mp = new THREE.ShaderMaterial({
        uniforms: { cAc: { value: cAc }, cNuc: { value: cNuc }, cBrasa: { value: lin(COL.acento).lerp(lin(COL.luces || COL.acento), 0.25) }, cBorde: { value: cBorde },
          uTam: { value: CFG.resalte_px || 320 }, uAditivo: { value: ES.aditivo ? 1 : 0 } },
        transparent: true, depthWrite: false, depthTest: false, blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: `attribute float aNuc, aBrasa, aAn, aFase, aTam; uniform float uTam; varying float vNuc, vBrasa, vAn, vFase;
          void main(){ vNuc = aNuc; vBrasa = aBrasa; vAn = aAn; vFase = aFase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = (aNuc + aBrasa + aAn) > 0.001 ? uTam * aTam : 0.0; }`,
        fragmentShader: `uniform vec3 cAc, cNuc, cBrasa, cBorde; uniform float uAditivo; varying float vNuc, vBrasa, vAn, vFase;
          float anillo(float r, float ph) { float rr = 0.14 + 0.8 * ph, q = (r - rr) / 0.03; return exp(-q * q) * pow(1.0 - ph, 1.3); }
          void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
            float nuc = (exp(-r * r * 300.0) * 1.25 + exp(-r * r * 42.0) * 0.7 + exp(-r * r * 9.0) * 0.2) * vNuc;
            float br = (exp(-r * r * 160.0) * 0.85 + exp(-r * r * 26.0) * 0.3) * vBrasa;
            float an = (anillo(r, clamp(vFase, 0.0, 1.0)) + anillo(r, clamp(vFase - 0.35, 0.0, 1.0)) * step(0.35, vFase)) * vAn;
            float w = nuc / max(nuc + br, 1e-4);
            vec3 c = uAditivo > 0.5 ? mix(mix(cBrasa, cAc, w), cNuc, clamp(nuc - 0.6, 0.0, 1.0)) : mix(cBorde, mix(cBrasa, cAc, w), clamp((nuc + br + an) * 1.6, 0.0, 1.0));
            float a = clamp(nuc + br + an * 0.9, 0.0, 1.0) * (1.0 - smoothstep(0.92, 1.0, r)); if (a < 0.003) discard;
            ${SRGB} gl_FragColor = vec4(c, a); }` });
      const puntos = new THREE.Points(g, mp); puntos.frustumCulled = false; puntos.renderOrder = 13; scene.add(puntos);
      return { lista, evs, puntos, NP, marcas: [] };
    },
    inicio(t, st) {
      if (!st) return;
      for (const V of st.evs) { for (const c of V.cintas || []) c.m.visible = false;
        for (const R of V.ramas || []) for (const c of R.cintas) c.m.visible = false;
        for (const c of V.barras || []) c.m.visible = false; }
      st.marcas = [];
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      let iv = st.lista.indexOf(e);
      if (iv < 0) { const k = [e.t, e.pieza, e.fase].join("|"); iv = st.evs.findIndex((v) => v.clave === k); }
      const V = st.evs[iv]; if (!V || !V.ok) return;
      const { suave, clamp, hash } = ctx, tr = t - e.t, D = Math.max(0.8, e.dur || 3);
      const N = Math.max(1, Math.min(NMAX, e.pulsos || 3)), vel = e.vel || 1;
      const ad = ctx.ES.aditivo ? 1 : 1.25;
      const marca = (p, nuc, br, an, fase, tam) => { if (p) st.marcas.push({ p, nuc, br, an, fase, tam: tam * ad }); };
      // una carrera por una cinta: la cabeza va de f0 a f1 desde ts en Tv; enciende detrás de ella; N pulsos la siguen
      const correr = (C, f0, f1, ts, Tv, gap, alfa) => {
        const U = C.mat.uniforms, x = (tr - ts) / Tv;
        if (tr < ts) return -1;
        for (let k = 0; k < NMAX; k++) { const u = k < N ? (tr - ts - k * gap) / Tv : -1; U.uP.value[k] = u > 0 && u < 1 ? f0 + (f1 - f0) * u : -9; }
        const cab = f0 + (f1 - f0) * clamp(x);
        U.uIni.value = f0; U.uCab.value = cab;
        U.uAlfa.value = alfa * suave(0, 0.12, tr - ts);
        U.uResp.value = 1 + 0.16 * suave(1, 1.4, x) * (0.5 + 0.5 * Math.sin(tr * 2.1 + 6.283 * hash(iv, 3)));
        C.m.visible = true;
        return x;
      };
      const cabezas = (C, f0, f1, ts, Tv, gap, tam) => { for (let k = 0; k < N; k++) { const u = (tr - ts - k * gap) / Tv;
        if (u > 0 && u < 1) marca(C.c.en(f0 + (f1 - f0) * u), k === 0 ? 0.95 : 0.6, 0, 0, 0, k === 0 ? tam : tam * 0.7); } };
      // un sitio que destella cuando la cabeza llega en tk y queda como brasa
      const destella = (p, tk, j, big, brasa, ani) => {
        if (tr < tk - 0.04) return;
        let fl = 0; for (let k = 0; k < N; k++) { const dt = tr - tk - k * (V.gap || 0); if (dt > -0.04) fl += (k === 0 ? 1 : 0.5) * Math.exp(-Math.max(0, dt) * 4.2) * suave(-0.04, 0.02, dt); }
        const br = suave(tk - 0.02, tk + 0.25, tr) * brasa * (0.9 + 0.1 * Math.sin(tr * 2.3 + 6.283 * hash(iv * 17 + j, 7)));
        const dA = tr - tk, an = ani && dA > 0 ? 1 - suave(1.3, 2.1, dA) : 0;
        marca(p, Math.min(1.6, fl) * big, br, an, Math.max(0, dA) / 1.6, big * (ani ? 0.62 : 0.4));
      };

      if (e.fase === "salir") {
        const ts = 0.06 * D, { Tv, gap } = plan(D, N, vel, 0.62); V.gap = gap;
        const span = Math.max(1e-3, V.f1 - V.f0);
        for (const C of V.cintas) { correr(C, V.f0, V.f1, ts, Tv, gap, 0.95); }
        cabezas(V.cintas[1], V.f0, V.f1, ts, Tv, gap, 0.22);
        // las barras de salida: un destello al arrancar y brasa
        destella(V.ini, ts, 0, 1.0, 0.55, false);
        V.cruces.forEach((q, j) => destella(q.p, ts + (q.f - V.f0) / span * Tv, j + 1, 0.85, 0.45, false));
        destella(V.fin, ts + Tv, 99, 1.2, 0.6, true);
        return;
      }
      if (e.fase === "juntar") {
        const ts = 0.05 * D, { Tv, gap } = plan(D, N, vel, 0.55); V.gap = gap;
        let llega = 0;
        V.ramas.forEach((R, r) => {
          const tR = ts + 0.08 * D * hash(iv * 5 + r, 19);
          R.cintas.forEach((C) => correr(C, 0, 1, tR, Tv, gap, 0.9));
          cabezas(R.cintas[1], 0, 1, tR, Tv, gap, 0.2);
          destella(R.q.central, tR, 40 + r, 0.8, 0.35, false);
          R.tor.forEach((q, j) => destella(q.p, tR + q.f * Tv, 50 + r * 10 + j, 0.7, 0.35, false));
          llega = Math.max(llega, tR + Tv);
        });
        // las barras del nodo se encienden cuando llega la última cabeza, con un anillo de acento
        const ab = suave(llega - 0.1, llega + 0.35, tr);
        if (ab > 0) for (const C of V.barras) { const U = C.mat.uniforms; U.uIni.value = 0; U.uCab.value = 1; U.uAlfa.value = 0.95 * ab;
          for (let k = 0; k < NMAX; k++) U.uP.value[k] = -9; U.uResp.value = 1.1 + 0.15 * Math.sin(tr * 2.6); C.m.visible = true; }
        destella(V.G.nodo, llega, 98, 1.35, 0.7, true);
        return;
      }
      // despachar: una tras otra, en el orden fijo de la semilla
      const n = V.ramas.length, paso = (0.82 * D) / Math.max(1, n), Tl = Math.max(0.25, Math.min(0.9 * paso, 0.6 / vel));
      V.gap = Math.min(0.2, Tl * 0.3);
      V.orden.forEach((r, i) => {
        const R = V.ramas[r], tR = 0.06 * D + i * paso;
        destella(R.q.central, tR, 40 + r, 1.25, 0.65, true);
        R.cintas.forEach((C) => correr(C, 0, 1, tR + 0.1, Tl, V.gap, 0.9));
        cabezas(R.cintas[1], 0, 1, tR + 0.1, Tl, V.gap, 0.18);
        destella(V.G.nodo, tR + 0.1 + Tl, 90 + r, 0.7, 0.3, false);
      });
    },
    en(t, st) {
      if (!st) return;
      const G = st.puntos.geometry.attributes;
      for (const k of ["aNuc", "aBrasa", "aAn"]) G[k].array.fill(0);
      let n = 0;
      for (const m of st.marcas) {
        if (n >= st.NP) break;
        G.position.setXYZ(n, m.p[0], m.p[1], m.p[2]); G.aNuc.setX(n, m.nuc); G.aBrasa.setX(n, m.br); G.aAn.setX(n, m.an); G.aFase.setX(n, m.fase); G.aTam.setX(n, m.tam); n++;
      }
      for (const k of ["position", "aNuc", "aBrasa", "aAn", "aFase", "aTam"]) G[k].needsUpdate = true;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
