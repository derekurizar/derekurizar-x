// Evento «recargar» (ficha: recargar.json; reglas: scripts/maqueta_tipos/recargar.py): la recarga de un acuífero.
// Sobre cada cerro nombrado se forma una nube y llueve; la tierra del cerro se moja; el agua entra al suelo y baja por
// dentro de la roca, en curva, hasta juntarse en una lente quieta bajo el valle (`hacia`). Lo de bajo tierra se ve «a
// través» del relieve (sin prueba de profundidad), sobre un telón translúcido de capas genéricas (`corte`) o sobre las
// capas de una fosavalle (`pieza`, que recibe ctx.fase(pieza, «llover» | «entrar» | «recarga»)). Si esa fosavalle va con
// el frente HUNDIDO (MAQ.FOSAVALLE.piezas[id].modo, m472), el agua se dibuja SOBRE LA CARA del corte y con profundidad
// real: entra por arriba, del lado de su cerro, baja por el bloque y se junta en la franja saturada de la fosa.
// Sin caudal: ni flechas, ni cifras, ni texto en el 3D. Las gotas son un dibujo, no un conteo.
// Seek puro: todo sale de t − e.t y de ctx.hash. Al terminar la lluvia para y lo juntado queda quieto (A1).
(function (MAQ) {
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));";
  const NNUB = 34, NLLU = 190, NGOT = 46, COLA = 4, NLEN = 220, NS = 64, NV = 18;

  const claveDe = (e) => [e.t, e.hacia[0], e.hacia[1], e.cerros.length].map((v) => Number(v).toFixed(3)).join("|");

  function armarUno(ctx, e) {
    const { THREE, lin, COL, ES, scene } = ctx, S = ctx.superficieVista(ctx.altura);
    const sem = (e.semilla || 1) * 7.13, hash = (i, k) => ctx.hash(i + 977 * Math.floor(sem), k);
    const EX = ctx.EXAG || 1, R = Math.max(0.5, e.radio_km || 2.5), I = ctx.clamp(e.intensidad == null ? 0.7 : e.intensidad);
    const C = e.cerros.map((c) => ({ x: c[0], y: c[1], h: S(c[0], c[1]) }));
    const nC = C.length, hx = e.hacia[0], hy = e.hacia[1], hB = S(hx, hy);
    const dep = Math.max(0.2, e.prof_km || 1.2) * EX, Hd = hB - dep;
    let dMed = 0; for (const c of C) dMed += Math.hypot(c.x - hx, c.y - hy); dMed = Math.max(1, dMed / nC);
    const RL = Math.min(0.42 * dMed, 6), noche = !!ES.noche;
    const cAgua = lin(COL.costa).lerp(lin(COL.luz), 0.4), cAgua2 = lin(COL.costa).lerp(lin(COL.acento), 0.25);
    // la cara de la fosavalle con frente hundido (m472): lo de bajo tierra va sobre ella, con prueba de profundidad
    const FP = e.pieza && MAQ.FOSAVALLE && MAQ.FOSAVALLE.piezas ? MAQ.FOSAVALLE.piezas[e.pieza] : null, CARA = FP && FP.modo === "hundido" ? FP : null;
    // ---- lo de arriba (con prueba de profundidad): nubes (0) y lluvia (1)
    const NA = nC * (NNUB + NLLU);
    const gA = new THREE.BufferGeometry(), FA = (k) => new THREE.BufferAttribute(new Float32Array(NA * k), k);
    gA.setAttribute("position", FA(3)); for (const a of ["aTam", "aAlfa", "aTono", "aForma"]) gA.setAttribute(a, FA(1));
    const A = gA.attributes, infA = new Float32Array(NA * 5);   // x, y, base de la nube, suelo, arranque
    let i = 0;
    for (let c = 0; c < nC; c++) {
      const P = C[c];
      let hMax = P.h; for (let k = 0; k < 8; k++) { const a = 6.283 * k / 8; hMax = Math.max(hMax, S(P.x + R * Math.cos(a), P.y + R * Math.sin(a))); }
      const base = hMax + 0.55 * EX + 0.35 * R;
      for (let j = 0; j < NNUB; j++, i++) {
        const a = 6.283 * hash(c * 100 + j, 1), r = R * 0.85 * Math.sqrt(hash(c * 100 + j, 2));
        const x = P.x + r * Math.cos(a), y = P.y + r * Math.sin(a), z = base + (0.15 + 0.5 * hash(c * 100 + j, 3)) * R * 0.45;
        A.position.setXYZ(i, x, z, -y); A.aForma.setX(i, 0); A.aTono.setX(i, hash(c * 100 + j, 4));
        A.aTam.setX(i, R * (0.75 + 0.55 * hash(c * 100 + j, 5)));
        infA[5 * i + 4] = 0.12 * hash(c * 100 + j, 6) + 0.05 * c;
      }
      for (let j = 0; j < NLLU; j++, i++) {
        const a = 6.283 * hash(c * 1000 + j, 11), r = R * 0.8 * Math.sqrt(hash(c * 1000 + j, 12));
        const x = P.x + r * Math.cos(a), y = P.y + r * Math.sin(a);
        infA[5 * i] = x; infA[5 * i + 1] = y; infA[5 * i + 2] = base; infA[5 * i + 3] = S(x, y);
        infA[5 * i + 4] = hash(c * 1000 + j, 13);
        A.position.setXYZ(i, x, base, -y); A.aForma.setX(i, 1); A.aTono.setX(i, hash(c * 1000 + j, 14));
        A.aTam.setX(i, 0.16 * R * (0.8 + 0.4 * hash(c * 1000 + j, 15)));
      }
    }
    const matA = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 1 }, uNoche: { value: noche ? 1 : 0 }, cNube: { value: lin(COL.luz) },
        cSombra: { value: lin(COL.luz).lerp(lin(COL.linea), 0.5) }, cGota: { value: cAgua } },
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.NormalBlending,
      vertexShader: `attribute float aTam, aAlfa, aTono, aForma; uniform float uPx; varying float vAlfa, vTono, vForma;
        void main(){ vAlfa = aAlfa; vTono = aTono; vForma = aForma;
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          float px = aTam * uPx / max(0.001, -mv.z);
          gl_PointSize = aAlfa > 0.003 ? clamp(px, aForma < 0.5 ? 12.0 : 7.0, aForma < 0.5 ? 190.0 : 30.0) : 0.0; }`,
      fragmentShader: `uniform vec3 cNube, cSombra, cGota; uniform float uNoche; varying float vAlfa, vTono, vForma;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; vec3 c; float a;
          if (vForma < 0.5) {
            float rz = r * (1.0 + 0.12 * sin(atan(d.y, d.x) * 5.0 + vTono * 6.283));
            if (rz > 1.0) discard; a = (exp(-rz * rz * 2.4) - 0.09) * 0.95;
            c = mix(cSombra, cNube, smoothstep(-0.35, 0.3, -d.y)) * (0.88 + 0.16 * vTono) * (uNoche > 0.5 ? 0.42 : 1.0);
          } else {
            float q = abs(d.x) * 10.0; a = exp(-q * q) * (1.0 - smoothstep(0.32, 0.5, abs(d.y))) * (0.5 + 0.5 * (0.5 - d.y));
            c = cGota * (uNoche > 0.5 ? 0.75 : 1.0);
          }
          a *= vAlfa; if (a < 0.004) discard;
          ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
    const ptsA = new THREE.Points(gA, matA); ptsA.frustumCulled = false; ptsA.renderOrder = 10; ptsA.visible = false; scene.add(ptsA);
    // ---- la mancha de suelo mojado de cada cerro, pegada al relieve
    const nr = 12, na = 32, pos = new Float32Array(nC * (nr * na + 1) * 3), aw = new Float32Array(nC * (nr * na + 1)), idx = [];
    let v = 0;
    for (let c = 0; c < nC; c++) {
      const P = C[c], v0 = v;
      pos[3 * v] = P.x; pos[3 * v + 1] = P.h + 0.012 * EX; pos[3 * v + 2] = -P.y; aw[v] = 1; v++;
      for (let a = 0; a < nr; a++) for (let b = 0; b < na; b++, v++) {
        const ang = 6.283 * b / na, ondula = 1 + 0.16 * Math.sin(ang * 3 + 6.283 * hash(c, 21)) + 0.08 * Math.sin(ang * 7 + 2);
        const r = R * 1.05 * ondula * (a + 1) / nr, x = P.x + r * Math.cos(ang), y = P.y + r * Math.sin(ang);
        pos[3 * v] = x; pos[3 * v + 1] = S(x, y) + 0.012 * EX; pos[3 * v + 2] = -y;
        aw[v] = Math.pow(1 - (a + 1) / nr, 0.7) * (0.8 + 0.2 * hash(v, 22));
      }
      for (let b = 0; b < na; b++) idx.push(v0, v0 + 1 + b, v0 + 1 + (b + 1) % na);
      for (let a = 0; a < nr - 1; a++) for (let b = 0; b < na; b++) {
        const p = v0 + 1 + a * na + b, q = v0 + 1 + a * na + (b + 1) % na;
        idx.push(p, p + na, q, q, p + na, q + na);
      }
    }
    const gM = new THREE.BufferGeometry(); gM.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    gM.setAttribute("aW", new THREE.BufferAttribute(aw, 1)); gM.setIndex(idx);
    const matM = new THREE.ShaderMaterial({
      uniforms: { cT: { value: lin(COL.costa).lerp(lin(COL.tierra_media), 0.45).lerp(lin(COL.linea), 0.2) }, uAlfa: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: `attribute float aW; varying float vW; varying vec3 vP;
        void main(){ vW = aW; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 cT; uniform float uAlfa; varying float vW; varying vec3 vP;
        void main(){ float n = 0.5 + 0.25 * sin(vP.x * 2.1 + sin(vP.z * 1.7)) + 0.25 * sin(vP.z * 2.6 - vP.x * 0.9);
          float a = uAlfa * vW * (0.6 + 0.4 * n); if (a < 0.004) discard;
          vec3 c = cT * (0.85 + 0.3 * n); ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
    const moja = new THREE.Mesh(gM, matM); moja.frustumCulled = false; moja.renderOrder = 8; moja.visible = false; scene.add(moja);
    // ---- el telón de capas: bajo el camino de cada cerro al valle, del suelo a un poco más hondo que la lente
    let telon = null;
    if (e.corte) {
      const vp = new Float32Array(nC * NS * NV * 3), vu = new Float32Array(nC * NS * NV * 2), ti = [];
      let q = 0;
      for (let c = 0; c < nC; c++) {
        const P = C[c], q0 = q;
        for (let s = 0; s < NS; s++) {
          const u = -0.08 + 1.16 * s / (NS - 1), x = P.x + (hx - P.x) * u, y = P.y + (hy - P.y) * u, top = S(x, y);
          const bot = Hd - 0.45 * dep;
          for (let k = 0; k < NV; k++, q++) {
            const f = k / (NV - 1);
            vp[3 * q] = x; vp[3 * q + 1] = top + (bot - top) * f; vp[3 * q + 2] = -y;
            vu[2 * q] = u; vu[2 * q + 1] = (top - (top + (bot - top) * f)) / dep;   // hondura relativa bajo el suelo
          }
        }
        for (let s = 0; s < NS - 1; s++) for (let k = 0; k < NV - 1; k++) {
          const p = q0 + s * NV + k; ti.push(p, p + NV, p + 1, p + 1, p + NV, p + NV + 1);
        }
      }
      const gT = new THREE.BufferGeometry(); gT.setAttribute("position", new THREE.BufferAttribute(vp, 3));
      gT.setAttribute("aUV", new THREE.BufferAttribute(vu, 2)); gT.setIndex(ti);
      const matT = new THREE.ShaderMaterial({
        uniforms: { c1: { value: lin(COL.tierra_alta || COL.tierra_media) }, c2: { value: lin(COL.tierra_media).lerp(lin(COL.linea), 0.35) },
          c3: { value: lin(COL.tierra_media).lerp(lin(COL.luz), 0.25) }, cB: { value: lin(COL.linea) }, uAlfa: { value: 0 },
          uFase: { value: 6.283 * ctx.hash(e.semilla || 1, 31) }, uNoche: { value: noche ? 1 : 0 } },
        transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
        vertexShader: `attribute vec2 aUV; varying vec2 vUV; void main(){ vUV = aUV; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 c1, c2, c3, cB; uniform float uAlfa, uFase, uNoche; varying vec2 vUV;
          void main(){ float u = vUV.x, z = vUV.y;
            float b = z + 0.07 * sin(u * 9.0 + uFase) + 0.035 * sin(u * 23.0 - uFase * 1.7);   // capas onduladas genéricas
            float k = fract(b * 3.2), capa = floor(b * 3.2);
            vec3 c = mod(capa, 3.0) < 1.0 ? c1 : mod(capa, 3.0) < 2.0 ? c2 : c3;
            c = mix(c, cB, (1.0 - smoothstep(0.0, 0.06, k)) * 0.55);                         // la junta entre capas
            float bordeU = smoothstep(-0.08, 0.02, u) * (1.0 - smoothstep(0.98, 1.08, u));
            float bordeZ = smoothstep(0.0, 0.04, z) * (1.0 - smoothstep(1.2, 1.45, z));
            float a = uAlfa * bordeU * bordeZ; if (a < 0.004) discard;
            c = mix(c, cB, 0.35) * (uNoche > 0.5 ? 0.6 : 0.9);
            ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
      telon = new THREE.Mesh(gT, matT); telon.frustumCulled = false; telon.renderOrder = 12; telon.visible = false; scene.add(telon);
    }
    // ---- lo de bajo tierra (sin prueba de profundidad: se ve por dentro de la roca): gotas con estela (0) y lente (1)
    const NG = nC * NGOT, NB = NG * COLA + NLEN;
    const gB = new THREE.BufferGeometry(), FB = (k) => new THREE.BufferAttribute(new Float32Array(NB * k), k);
    gB.setAttribute("position", FB(3)); for (const a of ["aTam", "aAlfa", "aTono", "aForma"]) gB.setAttribute(a, FB(1));
    const B = gB.attributes, G = [];
    for (let c = 0; c < nC; c++) {
      const P = C[c];
      for (let j = 0; j < NGOT; j++) {
        const n = c * NGOT + j, h1 = hash(n, 41), h2 = hash(n, 42), h3 = hash(n, 43), h4 = hash(n, 44);
        const a0 = 6.283 * h1, r0 = 0.55 * R * Math.sqrt(h2);                      // entra donde llovió
        const x0 = P.x + r0 * Math.cos(a0), y0 = P.y + r0 * Math.sin(a0), z0 = S(x0, y0) - 0.02 * dep;
        const dx = P.x - hx, dy = P.y - hy, dl = Math.hypot(dx, dy) || 1;            // llega a la lente, del lado de su cerro
        const ra = RL * (0.25 + 0.75 * Math.sqrt(h3)), aa = Math.atan2(dy, dx) + (h4 - 0.5) * 1.6;
        const tx = hx + ra * Math.cos(aa), ty = hy + ra * Math.sin(aa), tz = Hd + (hash(n, 45) - 0.5) * 0.16 * dep;
        const cx = x0 + (tx - x0) * 0.18, cy = y0 + (ty - y0) * 0.18, cz = Math.min(z0, tz) - 0.05 * dep;   // baja y luego corre
        if (CARA) {   // sobre la cara: entra arriba, del lado de su cerro; baja por el bloque; llega a la franja saturada de la fosa
          const f0 = CARA.fosa[0], f1 = CARA.fosa[1], rw = CARA.rw(), F = CARA.relleno;
          const sA = ctx.clamp(CARA.sDe(P.x, P.y) + (h1 - 0.5) * 0.14, 0.03, 0.97), sB = f0 + (f1 - f0) * (0.12 + 0.76 * h3), rB = rw + (F - rw) * (0.15 + 0.75 * hash(n, 45));
          const A1 = CARA.cara(sA, 0.02, 0.03), B1 = CARA.cara(sA + (sB - sA) * 0.2, rB * (0.75 + 0.2 * h4), 0.03), C1 = CARA.cara(sB, rB, 0.03);
          G.push({ x0: A1.x, y0: A1.y, z0: A1.z, cx: B1.x, cy: B1.y, cz: B1.z, tx: C1.x, ty: C1.y, tz: C1.z,
            ts: 0.1 + 0.5 * hash(n, 46), tv: 0.28 + 0.1 * hash(n, 47), vive: hash(n, 48) < 0.45 + 0.55 * I });
        } else
        G.push({ x0, y0, z0, cx, cy, cz, tx, ty, tz, ts: 0.1 + 0.5 * hash(n, 46), tv: 0.28 + 0.1 * hash(n, 47), vive: hash(n, 48) < 0.45 + 0.55 * I });
        for (let q = 0; q < COLA; q++) {
          const k = n * COLA + q; B.aForma.setX(k, 0); B.aTono.setX(k, hash(n, 49)); B.aTam.setX(k, (0.2 + 0.08 * hash(n, 50)) * (1 - 0.18 * q) * Math.max(0.8, R / 2.5));
        }
      }
    }
    const oL = NG * COLA;
    for (let j = 0; j < NLEN; j++) {
      const k = oL + j, a = 6.283 * hash(j, 61), r = RL * Math.sqrt(hash(j, 62));
      if (CARA) { const f0 = CARA.fosa[0], f1 = CARA.fosa[1], rw = CARA.rw(), F = CARA.relleno;   // la lente: la franja saturada de la fosa
        const q = CARA.cara(f0 + (f1 - f0) * (0.06 + 0.88 * hash(j, 61)), rw + (F - rw) * (0.1 + 0.85 * hash(j, 62)), 0.03); B.position.setXYZ(k, q.x, q.z, -q.y); }
      else
      B.position.setXYZ(k, hx + r * Math.cos(a), Hd + (hash(j, 63) - 0.5) * 0.12 * dep * (1 - r / RL), -(hy + r * Math.sin(a)));
      B.aForma.setX(k, 1); B.aTono.setX(k, hash(j, 64)); B.aTam.setX(k, CARA ? Math.max(0.12, (CARA.relleno - CARA.rw()) * CARA.H * (0.6 + 0.4 * hash(j, 65))) : RL * (0.16 + 0.12 * hash(j, 65)));
    }
    const matB = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 1 }, cG: { value: cAgua }, cL: { value: cAgua2 }, cB: { value: lin(COL.linea) }, uAd: { value: ES.aditivo ? 1 : 0 } },
      transparent: true, depthWrite: false, depthTest: !!CARA, blending: THREE.NormalBlending,
      vertexShader: `attribute float aTam, aAlfa, aTono, aForma; uniform float uPx; varying float vAlfa, vTono, vForma;
        void main(){ vAlfa = aAlfa; vTono = aTono; vForma = aForma;
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          float px = aTam * uPx / max(0.001, -mv.z);
          gl_PointSize = aAlfa > 0.003 ? clamp(px, aForma < 0.5 ? 4.0 : 8.0, aForma < 0.5 ? 18.0 : 90.0) : 0.0; }`,
      fragmentShader: `uniform vec3 cG, cL, cB; uniform float uAd; varying float vAlfa, vTono, vForma;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; vec3 c; float a;
          if (vForma < 0.5) { a = 1.0 - smoothstep(0.55, 1.0, r); c = mix(cG, cB, smoothstep(0.55, 0.95, r) * (uAd > 0.5 ? 0.0 : 0.5)); }
          else { a = (exp(-r * r * 2.8) - 0.06) * 0.55; c = mix(cL, cG, 0.35 + 0.3 * vTono); }
          a *= vAlfa; if (a < 0.004) discard;
          ${SRGB} gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` });
    const ptsB = new THREE.Points(gB, matB); ptsB.frustumCulled = false; ptsB.renderOrder = 13; ptsB.visible = false; scene.add(ptsB);
    return { C, nC, infA, A, ptsA, matA, moja, matM, telon, B, ptsB, matB, G, NG, oL, clave: claveDe(e) };
  }

  MAQ.EVENTOS.recargar = {
    orden: 46,
    armar(ctx, lista) { return { lista, uno: lista.map((e) => armarUno(ctx, e)) }; },
    inicio(t, st) {
      if (!st) return;
      for (const U of st.uno) { U.ptsA.visible = false; U.moja.visible = false; U.ptsB.visible = false; if (U.telon) U.telon.visible = false; }
    },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      let n = st.lista.indexOf(e); if (n < 0) { const c = claveDe(e); n = st.uno.findIndex((u) => u.clave === c); }
      const U = st.uno[n]; if (!U) return;
      const { suave, clamp, hash } = ctx, D = Math.max(1, e.dur), tr = t - e.t, I = clamp(e.intensidad == null ? 0.7 : e.intensidad);
      const fin = e.queda !== false ? 1 : 1 - suave(D, D + 0.8, tr);
      if (fin <= 0) return;
      const px = ctx.cuadro ? ctx.cuadro.pxKm : 1;
      // 1) nubes y lluvia: se forman, llueve y, al acabar la lluvia, la nube se va (nada se mueve después: A1)
      const nube = suave(0, 0.16 * D, tr) * (1 - suave(0.62 * D, 0.82 * D, tr));
      const llueve = suave(0.06 * D, 0.16 * D, tr) * (1 - suave(0.56 * D, 0.7 * D, tr));
      const A = U.A, inf = U.infA;
      let i = 0;
      for (let c = 0; c < U.nC; c++) {
        for (let j = 0; j < NNUB; j++, i++) A.aAlfa.setX(i, 0.85 * (0.6 + 0.4 * I) * suave(inf[5 * i + 4] * D, inf[5 * i + 4] * D + 0.14 * D, tr) * nube);
        for (let j = 0; j < NLLU; j++, i++) {
          const x = inf[5 * i], y = inf[5 * i + 1], top = inf[5 * i + 2], base = inf[5 * i + 3];
          const f = (inf[5 * i + 4] + tr * (1.5 + 0.6 * hash(i, 71))) % 1;
          A.position.setXYZ(i, x, top - (top - base) * f, -y);
          A.aAlfa.setX(i, (hash(i, 72) < 0.35 + 0.65 * I ? 0.8 : 0) * llueve * (1 - suave(0.86, 1, f)) * suave(0, 0.06, f));
        }
      }
      if (nube > 0.002 || llueve > 0.002) {
        U.ptsA.visible = true; U.matA.uniforms.uPx.value = px;
        A.position.needsUpdate = true; A.aAlfa.needsUpdate = true;
      }
      // 2) el suelo se moja y se queda mojado
      const moja = suave(0.12 * D, 0.55 * D, tr);
      if (moja > 0) { U.moja.visible = true; U.matM.uniforms.uAlfa.value = (0.36 + 0.2 * I) * moja * (1 - 0.3 * suave(0.7 * D, D, tr)) * fin; }
      // 3) el telón de la roca se abre cuando el agua empieza a entrar
      const abre = suave(0.1 * D, 0.28 * D, tr);
      if (U.telon && abre > 0) { U.telon.visible = true; U.telon.material.uniforms.uAlfa.value = 0.34 * abre * fin; }
      // 4) las gotas bajan por la roca (escalonadas) y se juntan bajo el valle; la lente se llena y queda quieta
      const B = U.B;
      let llegadas = 0, vivas = 0;
      for (let n2 = 0; n2 < U.NG; n2++) {
        const g = U.G[n2]; if (g.vive) vivas++;
        const u0 = clamp((tr - g.ts * D) / (g.tv * D));
        if (g.vive && u0 >= 1) llegadas++;
        for (let q = 0; q < COLA; q++) {
          const k = n2 * COLA + q, u = clamp(u0 - q * 0.03), w = 1 - u, uu = u * u * (3 - 2 * u);
          const p = (a, b, c) => w * w * a + 2 * w * u * b + u * u * c;
          const x = p(g.x0, g.cx, g.tx), y = p(g.y0, g.cy, g.ty), z = p(g.z0, g.cz, g.tz);
          B.position.setXYZ(k, x, z, -y);
          let a = 0;
          if (g.vive && u0 > 0) a = u0 < 1 ? (0.95 - 0.2 * q) * suave(0, 0.05, u0) : (q === 0 ? 0.55 : 0);
          B.aAlfa.setX(k, a * fin * (uu >= 0 ? 1 : 0));
        }
      }
      const lleno = vivas ? llegadas / vivas : 0;
      for (let j = 0; j < NLEN; j++) B.aAlfa.setX(U.oL + j, (0.22 + 0.14 * I) * suave(hash(j, 66) * 0.6, hash(j, 66) * 0.6 + 0.4, lleno) * fin);
      if (tr > 0.1 * D) {
        U.ptsB.visible = true; U.matB.uniforms.uPx.value = px;
        B.position.needsUpdate = true; B.aAlfa.needsUpdate = true;
      }
      // 5) la pieza (fosavalle) sabe en qué va
      if (e.pieza) {
        if (ctx.fase) { ctx.fase(e.pieza, "llover", suave(0.06 * D, 0.6 * D, tr)); ctx.fase(e.pieza, "entrar", abre); ctx.fase(e.pieza, "recarga", lleno); }
        if (ctx.cuadro && ctx.cuadro.brillo) ctx.cuadro.brillo[e.pieza] = Math.max(ctx.cuadro.brillo[e.pieza] || 0, 1 + 0.2 * abre * (1 - suave(D, D + 1, tr)));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
