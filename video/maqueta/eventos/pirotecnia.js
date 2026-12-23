// Evento «pirotecnia» (ficha: pirotecnia.json): FUEGOS ARTIFICIALES desde un lugar. Cohetes con estela que salen del
// frente y de los laterales del lugar (según su `rumbo`: u = hacia donde mira, v = a lo ancho), suben frenando y abren
// entre `alto_min_m` y `alto_max_m`, en `salvas` de `por_salva` cohetes. Cada estallido es una esfera de BRAZOS: estelas
// largas y continuas (cintas en pantalla, gruesas y brillantes en la punta, que se adelgazan y se apagan hacia el centro)
// cuyas estrellas frenan con el aire y caen con la gravedad (el crisantemo se vuelve sauce); las puntas titilan al
// apagarse. Una tinta por estallido (dorado como base, puntas de color de la paleta), núcleo y halo en el primer instante,
// y a veces un estallido chico anidado que abre un poco después (`anidados`). `forma` elige crisantemo, sauce, peonía o la
// mezcla; `estela`, lo largo de los brazos. Cada estallido tiñe el suelo bajo él y suelta humo (kit «particulas»). Con
// `resplandor_radio_m` > 0, un resplandor que late con los estallidos cubre la zona y alrededor (la toma lejana).
// Seek puro: cada brazo sale de cuánto lleva su estallido (t − e.t − su apertura), todo en el sombreador; el azar es
// ctx.hash. Sin colores escritos: los colores son claves de la paleta (ctx.COL). Ilustrativo: ni la cantidad de cohetes
// ni sus colores ni su forma son datos.
// Publica MAQ.PIROTECNIA.luz(t, x, y) → {k, color}: cuánto alumbran los fuegos en ese punto del suelo (para quien quiera
// teñirse); y escribe ctx.fase(pieza, "fuegos", k) si el evento nombra una `pieza`.
(function (MAQ) {
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const NT = 16;                     // puntos de la estela de subida
  const NA = 112, NA2 = 60;          // brazos del estallido y del anidado
  const NSEG = 16;                   // tramos de cada brazo (la cinta)
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  // las formas: arrastre del aire (c), cuánto cae la punta al final en radios (D), su vida (s), su estela (s) y su grosor
  const FORMAS = {
    crisantemo: { c: 2.5, D: 0.6, vida: [2.3, 2.9], L: 1.0, w: 1.0, cabeza: 1.0 },
    sauce: { c: 3.0, D: 1.3, vida: [3.0, 3.8], L: 1.6, w: 0.9, cabeza: 0.8 },
    peonia: { c: 3.2, D: 0.3, vida: [1.6, 2.1], L: 0.06, w: 0.9, cabeza: 2.3 },
    brocado: { c: 4.2, D: 0.28, vida: [3.0, 3.9], L: 0.3, w: 0.7, cabeza: 1.5, brocado: true },
  };
  const NOMBRES = ["crisantemo", "sauce", "peonia", "brocado"];

  // cuánto alumbra un cohete a los `a` segundos de abrir (0–1): destello y caída
  const destello = (a, vida) => a < 0 || a > vida ? 0 : liso(0, 0.07, a) * Math.exp(-a * 1.7) * (1 - liso(vida * 0.7, vida, a));

  // la estrella de un brazo a los `a` segundos: sale a R·(1 − e^(−c·a)) y cae kf·(a − (1 − e^(−c·a))/c)
  const GLSL_ESTRELLA = `
    vec3 estrella(vec3 c0, vec3 d, float a, float R, float cd, float kf){
      float f = 1.0 - exp(-cd * a);
      vec3 p = c0 + d * R * f; p.y -= kf * (a - f / cd); return p; }
    float h1(float x){ return fract(sin(x * 91.17) * 43758.55); }`;

  function preparar(ctx, e, ie) {
    const { THREE, COL, lin, hash, scene, ES } = ctx;
    const M = ctx.metros(1), noche = !!ES.noche, suma = noche || !!ES.aditivo;
    const H = (i, k) => hash(i + 3301 * (ie + 1) + (e.semilla || 1) * 977, k);
    // `rosa` no es clave de toda paleta: si el estilo no la trae, sale del rojo (mal) hacia el acento, aclarada y
    // saturada (un magenta claro en el estilo noche: rojo #FF4A3D + lila jacaranda); en otro estilo, de sus mismos tonos
    const rosaDe = () => {
      const c = lin(COL.mal || COL.acento || COL.luces).lerp(lin(COL.acento || COL.luces), 0.62), hsl = {};
      c.getHSL(hsl);
      return c.setHSL(hsl.h, Math.max(hsl.s, 0.88), Math.min(0.74, Math.max(hsl.l, 0.62)));
    };
    const col = (k) => (k === "rosa" && !COL.rosa ? rosaDe() : lin(COL[k] || COL.acento || COL.luces));
    const claves = (Array.isArray(e.colores) && e.colores.length ? e.colores : ["acento", "luces", "bien", "mal", "costa"]);
    const paleta = claves.map((k) => col(k));
    const blanco = col("luces").lerp(col("texto") || col("luces"), 0.5);
    const calido = col("luces");
    // `punta`: un tinte propio para las puntas de los estallidos dorados (p. ej. "rosa"); sin él, rotan las de `colores`
    const tintaPunta = typeof e.punta === "string" && e.punta ? col(e.punta) : null;
    // el dorado de la base: las luces del estilo, un poco más tibias hacia el «medio» si existe (ámbar)
    const dorado = COL.medio ? col("luces").lerp(col("medio"), 0.5) : calido.clone();
    const r = (e.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), vx = -uy, vy = ux;
    const x0 = e.lugar[0], y0 = e.lugar[1];
    const aMin = Math.max(5, e.alto_min_m || 50), aMax = Math.max(aMin, e.alto_max_m || 250);
    const ancho = e.ancho_m || 60, ori = e.origen || "ambos";
    const forma = FORMAS[e.forma] ? e.forma : "mezcla";
    const estela = e.estela == null ? 0.7 : Math.max(0, Math.min(1, +e.estela));
    const fEst = 0.25 + 1.1 * estela;
    const pAnid = e.anidados == null ? 0.35 : Math.max(0, Math.min(1, +e.anidados));
    // los puntos de salida (en metros, u/v): el frente, a lo ancho; los laterales, a cada lado y un poco atrás
    const salidas = [];
    if (ori !== "laterales") for (let j = 0; j < 5; j++) salidas.push({ u: 0, v: (j / 4 - 0.5) * ancho, lado: 0 });
    if (ori !== "frente") for (const s of [-1, 1]) for (const u of [-4, -16]) salidas.push({ u, v: s * (ancho / 2 + 6), lado: s });
    const P = (u, v) => [x0 + (u * ux + v * vx) * M, y0 + (u * uy + v * vy) * M];
    const nS = Math.max(1, Math.min(12, e.salvas | 0 || 4)), nP = Math.max(1, Math.min(40, e.por_salva | 0 || 8));
    const dur = Math.max(0.5, e.dur || 8);
    // la última salva sale con tiempo para abrir y apagarse dentro de `dur`
    const fin = Math.max(0, dur - (1.0 + 0.006 * aMax + 0.5 + 2.6));
    const cohetes = [];
    for (let j = 0; j < nS; j++) {
      const t0 = nS > 1 ? fin * j / (nS - 1) : 0;
      // la salva tiene su color de puntas y, a veces, su cuerpo de color (no dorado)
      const salvaColor = H(9000 + j, 30) < 0.3;
      for (let i = 0; i < nP; i++) {
        const n = cohetes.length, s = salidas[Math.floor(H(n, 1) * salidas.length) % salidas.length];
        const h = aMin + (aMax - aMin) * H(n, 2);
        const [lx, ly] = P(s.u + (H(n, 3) - 0.5) * 3, s.v + (H(n, 4) - 0.5) * 3);
        // los del frente suben casi derechos, un poco hacia el público; los laterales se abren hacia afuera
        const du = (0.04 + 0.08 * H(n, 5)) * h, dv = s.lado ? s.lado * (0.12 + 0.14 * H(n, 6)) * h : (H(n, 6) - 0.5) * 0.18 * h;
        const [bx, by] = P(s.u + du, s.v + dv);
        const tL = t0 + (nP > 1 ? 0.55 * H(n, 7) + 0.05 * i : 0);
        const tU = 1.0 + 0.006 * h + 0.2 * H(n, 8);
        const R = (0.2 * h + 10) * (0.85 + 0.3 * H(n, 9));
        const ci = (j + Math.floor(H(n, 10) * 2)) % paleta.length, ci2 = (ci + 1 + Math.floor(H(n, 11) * (paleta.length - 1))) % paleta.length;
        const hf = H(n, 16);
        const fn = forma !== "mezcla" ? forma : hf < 0.32 ? "crisantemo" : hf < 0.52 ? "sauce" : hf < 0.85 ? "peonia" : "brocado";
        const F = FORMAS[fn];
        // la vida no pasa mucho del final del evento
        const vida = Math.max(1.4, Math.min(F.vida[0] + (F.vida[1] - F.vida[0]) * H(n, 12), dur + 0.8 - tL - tU));
        const cuerpoColor = fn === "peonia" ? H(n, 17) < 0.7 : (fn === "crisantemo" && salvaColor);
        const cuerpo = fn === "brocado" ? blanco.clone().lerp(dorado, 0.5) : cuerpoColor ? paleta[ci] : dorado;
        const punta = cuerpoColor ? blanco : tintaPunta ? tintaPunta : (paleta[ci].equals(calido) ? paleta[ci2] : paleta[ci]);
        const anid = H(n, 18) < pAnid;
        cohetes.push({ lx, ly, bx, by, h, tL, tU, R, ci, ci2, vida, fn, F, cuerpo, punta, anid });
      }
    }
    const NC = cohetes.length;
    // ---- las fuentes (cascadas doradas desde el suelo, `fuentes` > 0): en cada salva, en algunos puntos de salida
    const pFu = e.fuentes == null ? 0 : Math.max(0, Math.min(1, +e.fuentes)), NFU = 240;
    const fuentes = [];
    if (pFu > 0) {
      const base = salidas.filter((s) => s.lado === 0).length ? salidas.filter((s) => s.lado === 0) : salidas;
      for (let j = 0; j < nS; j++) {
        const t0 = nS > 1 ? fin * j / (nS - 1) : 0, gap = nS > 1 ? fin / (nS - 1) : dur;
        base.forEach((s, m) => {
          if (H(7000 + j * 31 + m, 50) >= pFu) return;
          const [fx, fy] = P(s.u, s.v);
          fuentes.push({ x: fx, y: fy, tS: t0 + 0.1 * H(7000 + j * 31 + m, 51), win: Math.max(1.2, Math.min(3.2, gap + 0.4)),
            v: (21 + 7 * H(7000 + j * 31 + m, 52)), n: 7000 + j * 31 + m });
        });
      }
    }

    // ---- los estallidos: el principal de cada cohete y, si toca, su anidado (más chico, abre después, otra tinta)
    const rafagas = [];
    cohetes.forEach((c, n) => {
      c.ini = [c.lx, ctx.suelo(c.lx, c.ly) + 0.6 * M, -c.ly];
      c.fin = [c.bx, ctx.suelo(c.bx, c.by) + c.h * M, -c.by];
      rafagas.push({ n, c0: c.fin, tA: c.tL + c.tU, vida: c.vida, R: c.R, F: c.F, cuerpo: c.cuerpo, punta: c.punta, NA, w: 1, g0: H(n, 13) * 6.283 });
      if (c.anid) {
        const F2 = FORMAS[H(n, 19) < 0.5 ? "peonia" : "crisantemo"];
        rafagas.push({ n: n + 5000, c0: c.fin, tA: c.tL + c.tU + 0.18 + 0.2 * H(n, 21), vida: Math.max(1.2, c.vida * 0.7), R: c.R * (0.38 + 0.12 * H(n, 22)),
          F: F2, cuerpo: c.punta, punta: c.cuerpo, NA: NA2, w: 0.75, g0: H(n, 23) * 6.283 });
      }
    });

    // ---- los brazos: una cinta de NSEG tramos por brazo (2 vértices por muestra), expandida en pantalla
    let nBr = 0; for (const b of rafagas) nBr += b.NA;
    const nv = nBr * (NSEG + 1) * 2;
    const bC0 = new Float32Array(nv * 3), bDir = new Float32Array(nv * 3), bT = new Float32Array(nv * 4), bF = new Float32Array(nv * 4);
    const bCu = new Float32Array(nv * 3), bPu = new Float32Array(nv * 3), bS = new Float32Array(nv * 2);
    const ind = new Uint32Array(nBr * NSEG * 6);
    // la cabeza de cada brazo: un punto que brilla y titila (en el material de puntos, abajo)
    const cabezas = [];
    let v = 0, ii = 0;
    for (const b of rafagas) {
      // kf: cuánto cae, para que la punta haya bajado D radios al final de su vida
      const cd = b.F.c, fv = 1 - Math.exp(-cd * b.vida), kf = b.F.D * b.R * M / Math.max(0.2, b.vida - fv / cd);
      const L = b.F.L * fEst;
      for (let k = 0; k < b.NA; k++) {
        // espiral de Fibonacci con un giro y un temblor por brazo (no se ve la costura)
        const z0 = 1 - 2 * (k + 0.5) / b.NA, j1 = (H(b.n * 131 + k, 24) - 0.5) * 0.06;
        const z = Math.max(-1, Math.min(1, z0 + j1)), rr = Math.sqrt(1 - z * z), a = k * 2.39996 + b.g0 + (H(b.n * 131 + k, 25) - 0.5) * 0.12;
        const d = [rr * Math.cos(a), z, rr * Math.sin(a)];
        const q = H(b.n * 131 + k, 15), Rk = b.R * M * (0.84 + 0.16 * H(b.n * 131 + k, 26));
        const T = [b.tA, b.vida, Rk, L * (0.8 + 0.4 * q)], Fv = [cd, kf, q + (b.F.brocado ? 2 : 0), b.w * b.F.w];
        const v0 = v;
        for (let sI = 0; sI <= NSEG; sI++) for (const lado of [-1, 1]) {
          bC0.set(b.c0, v * 3); bDir.set(d, v * 3); bT.set(T, v * 4); bF.set(Fv, v * 4);
          bCu.set([b.cuerpo.r, b.cuerpo.g, b.cuerpo.b], v * 3); bPu.set([b.punta.r, b.punta.g, b.punta.b], v * 3);
          bS.set([sI / NSEG, lado], v * 2); v++;
        }
        for (let sI = 0; sI < NSEG; sI++) {
          const o = v0 + sI * 2;
          ind.set([o, o + 1, o + 2, o + 1, o + 3, o + 2], ii); ii += 6;
        }
        cabezas.push({ c0: b.c0, d, T, Fv, punta: b.punta, cab: b.F.cabeza * b.w });
      }
    }
    const gb = new THREE.BufferGeometry();
    gb.setAttribute("position", new THREE.BufferAttribute(bC0, 3));
    gb.setAttribute("aDir", new THREE.BufferAttribute(bDir, 3));
    gb.setAttribute("aT", new THREE.BufferAttribute(bT, 4));
    gb.setAttribute("aF", new THREE.BufferAttribute(bF, 4));
    gb.setAttribute("aCu", new THREE.BufferAttribute(bCu, 3));
    gb.setAttribute("aPu", new THREE.BufferAttribute(bPu, 3));
    gb.setAttribute("aS", new THREE.BufferAttribute(bS, 2));
    gb.setIndex(new THREE.BufferAttribute(ind, 1));
    const UB = { uT: { value: -1 }, uPx: { value: 1 }, uM: { value: M }, uRes: { value: new THREE.Vector2(ctx.W || 1080, ctx.H || 1920) }, uB: { value: blanco }, uSuma: { value: suma ? 1 : 0 }, uNoche: { value: noche ? 1 : 0 } };
    const matB = new THREE.ShaderMaterial({
      uniforms: UB, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      vertexShader: `uniform float uT, uPx, uM, uNoche; uniform vec2 uRes; uniform vec3 uB;
        attribute vec3 aDir, aCu, aPu; attribute vec4 aT, aF; attribute vec2 aS;
        varying vec3 vC; varying float vA, vL;
        ${GLSL_ESTRELLA}
        void main(){
          float tA = aT.x, vida = aT.y, R = aT.z, L = aT.w, cd = aF.x, kf = aF.y, q = fract(aF.z), brc = step(1.5, aF.z), w = aF.w, s = aS.x;
          float a = uT - tA; float A = 0.0;
          vec3 p = position; vec3 p2 = position + aDir * uM;
          vL = aS.y; vC = aCu;
          if (a > 0.0 && a < vida) {
            float as = max(0.0, a - s * L * min(1.0, 0.35 + a * 1.4));
            p = estrella(position, aDir, as, R, cd, kf);
            p2 = estrella(position, aDir, as + 0.02, R, cd, kf);
            float u = a / vida;
            // titileo de las puntas al apagarse
            float tit = mix(1.0, 0.35 + 0.65 * step(0.42, h1(q * 13.0 + floor(a * 22.0))), smoothstep(mix(0.55, 0.15, brc), mix(0.85, 0.35, brc), u));
            A = smoothstep(0.0, 0.05, a) * pow(1.0 - u, 0.9) * tit * mix(0.5, 1.0, uNoche);
            // la estela: brillante en la punta, se apaga hacia atrás; la parte que ya se quemó es más tenue
            A *= mix(0.22, 1.0, smoothstep(0.05, 0.55, 1.0 - exp(-cd * as))) * pow(1.0 - s, 1.25) * (1.0 - 0.35 * smoothstep(0.0, 0.5, u) * s);
            // el color: blanco caliente al abrir, la punta de su color, el cuerpo de la tinta
            vec3 c = mix(aCu, aPu, smoothstep(0.3, 0.04, s) * smoothstep(0.05, 0.35, a));
            vC = mix(uB, c, smoothstep(0.0, 0.18, a));
          }
          vA = A;
          vec4 P1 = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          vec4 P2 = projectionMatrix * modelViewMatrix * vec4(p2, 1.0);
          if (A < 0.004 || P1.w < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec2 d = (P2.xy / max(P2.w, 0.01) - P1.xy / P1.w) * uRes * 0.5;
          d = length(d) > 1e-5 ? normalize(d) : vec2(0.0, 1.0);
          vec2 nrm = vec2(-d.y, d.x);
          float px = clamp(1.0 * uM * w * uPx / P1.w, 1.3, 9.0) * mix(1.0, 0.3, s);
          P1.xy += nrm * aS.y * px / uRes * P1.w;
          gl_Position = P1;
        }`,
      fragmentShader: SRGB + `uniform float uSuma; varying vec3 vC; varying float vA, vL;
        void main(){ float r = abs(vL); float a = vA * (1.0 - r * r * 0.75); if (a < 0.004) discard;
          vec3 c = vC * (uSuma > 0.5 ? 1.35 : 1.1);
          gl_FragColor = uSuma > 0.5 ? vec4(srgb(c) * a, 1.0) : vec4(srgb(c), min(1.0, a)); }`,
    });
    if (suma) { matB.blending = THREE.CustomBlending; matB.blendSrc = THREE.OneFactor; matB.blendDst = THREE.OneFactor; matB.blendEquation = THREE.AddEquation; }
    const brazos = new THREE.Mesh(gb, matB);
    brazos.frustumCulled = false; brazos.renderOrder = 35; brazos.visible = false; scene.add(brazos);

    // ---- los puntos: estela de subida (NT por cohete), fogonazo de salida; por estallido, halo y núcleo; por brazo, su cabeza
    const NPt = NC * (NT + 1) + rafagas.length * 3 + cabezas.length + fuentes.length * NFU;
    const aIni = new Float32Array(NPt * 3), aFin = new Float32Array(NPt * 3), aDir = new Float32Array(NPt * 3);
    const aT = new Float32Array(NPt * 4), aF = new Float32Array(NPt * 4), aC = new Float32Array(NPt * 3), aK = new Float32Array(NPt * 3);
    let p = 0;
    const pon = (ini, finP, dir, T, Fv, cc, kind, k, extra) => {
      aIni.set(ini, p * 3); aFin.set(finP, p * 3); aDir.set(dir, p * 3); aT.set(T, p * 4); aF.set(Fv, p * 4);
      aC.set([cc.r, cc.g, cc.b], p * 3); aK.set([kind, k, extra], p * 3); p++;
    };
    cohetes.forEach((c, n) => {
      for (let k = 0; k < NT; k++) pon(c.ini, c.fin, [0, 0, 0], [c.tL, c.tU, c.vida, c.R * M], [0, 0, 0, 0], calido, 0, k, H(n, 40 + k));
      pon(c.ini, c.fin, [0, 0, 0], [c.tL, c.tU, c.vida, c.R * M], [0, 0, 0, 0], calido, 3, 0, 0);
    });
    for (const b of rafagas) {
      pon(b.c0, b.c0, [0, 0, 0], [b.tA, 0, b.vida, b.R * M], [0, 0, 0, b.w], b.punta.clone().lerp(b.cuerpo, 0.6), 2, 0, 0);
      pon(b.c0, b.c0, [0, 0, 0], [b.tA, 0, b.vida, b.R * M], [0, 0, 0, b.w], blanco, 5, 0, 0);
    }
    for (const h of cabezas) pon(h.c0, h.c0, h.d, h.T, h.Fv, h.punta, 4, h.cab, 0);
    // el humo que queda, encendido por los estallidos que vienen (una luz, no humo: el humo lo pone el kit)
    for (const b of rafagas) if (b.n < 5000) pon([b.c0[0], b.c0[1] - 0.25 * b.R * M, b.c0[2]], b.c0, [0, 0, 0], [b.tA, 0, b.vida, b.R * M], [0, 0, 0, 1], calido, 7, 0, 0);
    // las fuentes: cada chispa sale en su turno del ciclo y vuelve a salir mientras la fuente esté encendida
    for (const f of fuentes) {
      const b0 = [f.x, ctx.suelo(f.x, f.y) + 0.3 * M, -f.y];
      for (let k = 0; k < NFU; k++) {
        const az = H(f.n * 211 + k, 53) * 6.283, ab = 0.2 * Math.sqrt(H(f.n * 211 + k, 54));
        const d = [Math.sin(ab) * Math.cos(az), Math.cos(ab), Math.sin(ab) * Math.sin(az)];
        pon(b0, b0, d, [f.tS, f.win, 0.9 + 0.5 * H(f.n * 211 + k, 55), f.v * (0.8 + 0.25 * H(f.n * 211 + k, 56)) * M], [0, 0, 0, 0], dorado, 6, 0, k / NFU);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(aIni, 3));
    g.setAttribute("aFin", new THREE.BufferAttribute(aFin, 3));
    g.setAttribute("aDir", new THREE.BufferAttribute(aDir, 3));
    g.setAttribute("aT", new THREE.BufferAttribute(aT, 4));
    g.setAttribute("aF", new THREE.BufferAttribute(aF, 4));
    g.setAttribute("aC", new THREE.BufferAttribute(aC, 3));
    g.setAttribute("aK", new THREE.BufferAttribute(aK, 3));
    const U = { uT: { value: -1 }, uPx: { value: 1 }, uM: { value: M }, uB: { value: blanco }, uSuma: { value: suma ? 1 : 0 }, uNoche: { value: noche ? 1 : 0 }, uLuz: { value: 0 }, uLuzC: { value: calido.clone() } };
    const mat = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, depthTest: true,
      vertexShader: `uniform float uT, uPx, uM, uNoche, uLuz; uniform vec3 uB, uLuzC; attribute vec3 aFin, aDir, aC, aK; attribute vec4 aT, aF;
        varying vec3 vC; varying float vA, vKind;
        ${GLSL_ESTRELLA}
        void main(){
          float kind = aK.x, k = aK.y, q = aK.z;
          vec3 p = position; float A = 0.0, S = 0.0; vec3 c = aC; vKind = kind;
          if (kind < 0.5) {                     // la estela de subida: puntos que siguen la cabeza del cohete y se apagan
            float tL = aT.x, tU = aT.y, tc = uT - tL;
            float s = (tc - k * 0.03) / tU;
            if (tc > 0.0 && tc < tU && s > 0.0) {
              float e = 1.0 - pow(1.0 - s, 1.7); p = mix(position, aFin, e);
              p.x += (q - 0.5) * 0.4 * uM * k; p.z += (h1(q + 3.1) - 0.5) * 0.4 * uM * k;
              A = pow(1.0 - k / ${NT}.0, 1.4) * (0.55 + 0.45 * smoothstep(0.0, 0.12, tc)); S = (1.6 - 0.07 * k) * uM; c = mix(uB, aC, k / ${NT}.0);
            }
          } else if (kind < 2.5) {              // el halo del estallido en el aire
            float a = uT - aT.x, vida = aT.z;
            if (a > 0.0 && a < vida) { float d = smoothstep(0.0, 0.06, a) * exp(-a * 1.6) * (1.0 - smoothstep(vida * 0.7, vida, a)); A = mix(0.06, 0.2, uNoche) * d; S = aT.w * 1.9; c = mix(uB, aC, 0.6); }
          } else if (kind < 3.5) {              // el fogonazo de la salida, a ras del suelo
            float tc = uT - aT.x;
            if (tc > 0.0 && tc < 0.45) { A = exp(-tc * 7.0) * 0.9; S = 7.0 * uM; c = uB; }
          } else if (kind < 4.5) {              // la cabeza de un brazo: la estrella que brilla y titila
            float a = uT - aT.x, vida = aT.y;
            if (a > 0.0 && a < vida) {
              p = estrella(position, aDir, a, aT.z, aF.x, aF.y);
              float brc = step(1.5, aF.z), u = a / vida, tit = mix(1.0, 0.2 + 0.8 * step(0.45, h1(aF.z * 17.0 + floor(a * 22.0))), smoothstep(mix(0.5, 0.12, brc), mix(0.82, 0.3, brc), u));
              A = smoothstep(0.0, 0.08, a) * pow(1.0 - u, 0.8) * tit * mix(0.4, 0.85, uNoche);
              S = 2.4 * uM * k * mix(1.0, 0.6, u); c = mix(uB, aC, smoothstep(0.05, 0.3, a));
            }
          } else if (kind > 5.5 && kind < 6.5) { // una chispa de fuente: sube, frena con la gravedad y cae dorada
            float tS = aT.x, win = aT.y, life = aT.z, v = aT.w;
            float age = mod(uT - tS - q * life, life), te = uT - age;
            if (uT > tS && te >= tS && te <= tS + win) {
              float g = 9.8 * uM; p = position + aDir * v * age; p.y -= 0.5 * g * age * age;
              float u = age / life, env = smoothstep(tS, tS + 0.25, te) * (1.0 - smoothstep(tS + win - 0.3, tS + win, te));
              A = pow(1.0 - u, 1.3) * env * mix(0.55, 1.0, uNoche) * mix(1.0, step(0.4, h1(q * 31.0 + floor(uT * 20.0))), smoothstep(0.5, 0.9, u));
              S = 2.1 * uM; c = mix(uB, aC, smoothstep(0.0, 0.35, u));
            }
          } else if (kind > 6.5) {              // el humo encendido: la nube que deja el estallido brilla con los que vienen
            float a = uT - aT.x;
            if (a > 0.3 && a < 8.0) { A = 0.1 * uNoche * uLuz * smoothstep(0.3, 1.2, a) * (1.0 - smoothstep(5.0, 8.0, a)); S = aT.w * 2.0; c = uLuzC; }
          } else {                              // el núcleo: un fogonazo blanco en el centro al abrir
            float a = uT - aT.x;
            if (a > 0.0 && a < 0.5) { A = smoothstep(0.0, 0.02, a) * exp(-a * 8.0) * mix(0.3, 0.8, uNoche); S = aT.w * 0.55 * aF.w; c = uB; }
          }
          vA = A; vC = c;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = A > 0.004 ? clamp(S * uPx / max(1e-3, -mv.z), 1.6, 600.0) : 0.0;
        }`,
      fragmentShader: SRGB + `uniform float uSuma; varying vec3 vC; varying float vA, vKind;
        void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
          float a;
          if ((vKind > 1.5 && vKind < 2.5) || vKind > 6.5) a = vA * pow(1.0 - r, 2.2);
          else if (vKind > 4.5 && vKind < 5.5) a = vA * (exp(-r * r * 6.0) + 0.25 * pow(1.0 - r, 2.0));
          else { float nuc = exp(-r * r * 14.0); a = vA * (nuc + 0.3 * pow(1.0 - r, 2.5)); }
          if (a < 0.004) discard;
          vec3 c = vC * (uSuma > 0.5 ? 1.3 : 1.1);
          gl_FragColor = uSuma > 0.5 ? vec4(srgb(c) * a, 1.0) : vec4(srgb(c), min(1.0, a)); }`,
    });
    if (suma) { mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneFactor; mat.blendEquation = THREE.AddEquation; }
    const chispas = new THREE.Points(g, mat);
    chispas.frustumCulled = false; chispas.renderOrder = 34; chispas.visible = false; scene.add(chispas);

    // ---- la luz en el suelo: un disco por cohete bajo su estallido (tiñe la gente, las fachadas bajas y el pasto)
    const nq = NC + 1, gq = new THREE.BufferGeometry();
    const qPos = new Float32Array(nq * 4 * 3), qEsq = new Float32Array(nq * 4 * 2), qT = new Float32Array(nq * 4 * 4), qC = new Float32Array(nq * 4 * 3), idx = [];
    const esq = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const ponQ = (i, cx, cy, rad, tL, tU, vida, cc) => {
      const y = ctx.suelo(cx, cy) + 0.35 * M;
      for (let v = 0; v < 4; v++) {
        const o = i * 4 + v;
        qPos.set([cx, y, -cy], o * 3); qEsq.set(esq[v], o * 2); qT.set([tL, tU, vida, rad], o * 4); qC.set([cc.r, cc.g, cc.b], o * 3);
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    };
    cohetes.forEach((c, i) => ponQ(i, c.bx, c.by, (0.85 * c.h + c.R) * M, c.tL, c.tU, c.vida, paleta[c.ci]));
    // el resplandor de la zona (el último disco): su tL < 0 lo marca; su intensidad y su color los pone el cuadro
    const RR = Math.max(0, e.resplandor_radio_m || 0) * M;
    ponQ(NC, x0, y0, Math.max(RR, 1e-3), -1e6, 0, 0, calido);
    gq.setAttribute("position", new THREE.BufferAttribute(qPos, 3));
    gq.setAttribute("aEsq", new THREE.BufferAttribute(qEsq, 2));
    gq.setAttribute("aT", new THREE.BufferAttribute(qT, 4));
    gq.setAttribute("aC", new THREE.BufferAttribute(qC, 3));
    gq.setIndex(idx);
    const UQ = { uT: { value: -1 }, uZona: { value: 0 }, uZonaC: { value: calido.clone() }, uSuma: { value: suma ? 1 : 0 }, uK: { value: noche ? 0.55 : 0.28 } };
    const matQ = new THREE.ShaderMaterial({
      uniforms: UQ, transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: `uniform float uT, uZona; uniform vec3 uZonaC; attribute vec2 aEsq; attribute vec4 aT; attribute vec3 aC; varying vec2 vE; varying float vA; varying vec3 vC;
        void main(){ float a = uT - aT.x - aT.y, vida = aT.z; float A = 0.0; vC = aC;
          if (aT.x < -1e5) { A = uZona; vC = uZonaC; }
          else if (a > 0.0 && a < vida) A = smoothstep(0.0, 0.07, a) * exp(-a * 1.7) * (1.0 - smoothstep(vida * 0.7, vida, a));
          vA = A; vE = aEsq; vec3 p = position + vec3(aEsq.x * aT.w, 0.0, aEsq.y * aT.w);
          gl_Position = A > 0.003 ? projectionMatrix * modelViewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: SRGB + `uniform float uSuma, uK; varying vec2 vE; varying float vA; varying vec3 vC;
        void main(){ float r2 = dot(vE, vE); if (r2 > 1.0) discard; float a = vA * uK * pow(1.0 - r2, 2.0); if (a < 0.003) discard;
          gl_FragColor = uSuma > 0.5 ? vec4(srgb(vC) * a, 1.0) : vec4(srgb(vC), a); }`,
    });
    if (suma) { matQ.blending = THREE.CustomBlending; matQ.blendSrc = THREE.OneFactor; matQ.blendDst = THREE.OneFactor; matQ.blendEquation = THREE.AddEquation; }
    const suelo = new THREE.Mesh(gq, matQ);
    suelo.frustumCulled = false; suelo.renderOrder = 12; suelo.visible = false; scene.add(suelo);
    // el resplandor de la zona también en el aire: una nube de luz sobre el lugar, a la altura de los estallidos
    let cielo = null;
    if (RR > 0) {
      const gc = new THREE.BufferGeometry();
      gc.setAttribute("position", new THREE.BufferAttribute(new Float32Array([x0, ctx.suelo(x0, y0) + 0.5 * (aMin + aMax) * M, -y0]), 3));
      const matC = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 }, uC: { value: calido.clone() }, uS: { value: RR * 1.3 }, uPx: { value: 1 }, uSuma: { value: suma ? 1 : 0 } },
        transparent: true, depthWrite: false, depthTest: true,
        vertexShader: "uniform float uA, uS, uPx; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uA > 0.003 ? clamp(uS * uPx / max(1e-3, -mv.z), 2.0, 900.0) : 0.0; }",
        fragmentShader: SRGB + "uniform float uA, uSuma; uniform vec3 uC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uA * pow(1.0 - r, 2.6) * 0.5; if (a < 0.003) discard; gl_FragColor = uSuma > 0.5 ? vec4(srgb(uC) * a, 1.0) : vec4(srgb(uC), a); }" });
      if (suma) { matC.blending = THREE.CustomBlending; matC.blendSrc = THREE.OneFactor; matC.blendDst = THREE.OneFactor; matC.blendEquation = THREE.AddEquation; }
      cielo = new THREE.Points(gc, matC); cielo.frustumCulled = false; cielo.renderOrder = 33; cielo.visible = false; scene.add(cielo);
    }
    return { e, cohetes, fuentes, rafagas, chispas, U, brazos, UB, suelo, UQ, cielo, paleta, calido, M, RR, salidas: salidas.map((s) => P(s.u, s.v)) };
  }

  // la luz de los fuegos de un evento a los `tr` segundos: cuánto y de qué color (suma de los destellos, saturada)
  function luzDe(P, tr, x, y) {
    let k = 0, cr = 0, cg = 0, cb = 0;
    for (const c of P.cohetes) {
      const d = destello(tr - c.tL - c.tU, c.vida);
      if (d <= 0) continue;
      let w = d;
      if (x !== undefined) { const rad = (0.85 * c.h + c.R) * P.M, dd = Math.hypot(x - c.bx, y - c.by) / rad; w = dd >= 1 ? 0 : d * (1 - dd * dd) * (1 - dd * dd); }
      if (w <= 0) continue;
      const pc = P.paleta[c.ci]; k += w; cr += pc.r * w; cg += pc.g * w; cb += pc.b * w;
    }
    const color = k > 0 ? P.calido.clone().setRGB(cr / k, cg / k, cb / k) : P.calido.clone();
    return { k: Math.min(1, 1 - Math.exp(-k * 0.9)), color };
  }

  const vivos = [];   // los de este cuadro (lo llena aplicar; inicio lo vacía): para MAQ.PIROTECNIA.luz
  MAQ.PIROTECNIA = {
    luz(t, x, y) {
      let k = 0; const c = { r: 0, g: 0, b: 0 };
      for (const v of vivos) { const L = luzDe(v.P, t - v.e.t, x, y); if (L.k > 0) { c.r += L.color.r * L.k; c.g += L.color.g * L.k; c.b += L.color.b * L.k; k += L.k; } }
      return { k: Math.min(1, k), color: k > 0 ? { r: c.r / k, g: c.g / k, b: c.b / k } : null };
    },
  };

  MAQ.EVENTOS.pirotecnia = {
    orden: 66,
    armar(ctx, lista) {
      const P = lista.map((e, i) => preparar(ctx, e, i));
      // el humo: el de la salida (por salva y por punto) y el que queda donde abrió cada cohete (kit «particulas»)
      let nh = 0;
      for (const p of P) nh += p.cohetes.length * 18 + p.fuentes.length * 8 + 12;
      const humo = MAQ.PARTICULAS.nube(ctx, Math.max(8, nh), "humo");
      // el humo del kit toma su color del estilo: en un estilo de humo claro, más tenue (de noche taparía los fuegos)
      const ch = ctx.lin(ctx.COL.costa).lerp(ctx.tonos.linea, 0.42), lum = 0.2126 * ch.r + 0.7152 * ch.g + 0.0722 * ch.b;
      const kHumo = Math.min(1, 0.06 / Math.max(0.01, lum));
      return { lista, P, humo, kHumo };
    },
    inicio(t, st) {
      vivos.length = 0;
      for (const p of st.P) { p.chispas.visible = false; p.brazos.visible = false; p.suelo.visible = false; if (p.cielo) p.cielo.visible = false; }
      st.humo.limpiar();
    },
    aplicar(t, e, ctx, st) {
      if (t < e.t) return;
      let i = st.lista.indexOf(e);
      if (i < 0) i = st.lista.findIndex((x) => x.t === e.t && x.dur === e.dur && String(x.lugar) === String(e.lugar));
      const P = i >= 0 ? st.P[i] : null;
      if (!P) return;
      const tr = t - e.t, pxKm = ctx.cuadro ? ctx.cuadro.pxKm : ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      // pasado el último estallido, nada que dibujar
      const ultimo = P.rafagas.reduce((m, b) => Math.max(m, b.tA + b.vida), 0);
      if (tr > ultimo + 5) return;
      P.U.uT.value = tr; P.U.uPx.value = pxKm; P.chispas.visible = true;
      P.UB.uT.value = tr; P.UB.uPx.value = pxKm; P.UB.uRes.value.set(ctx.W || 1080, ctx.H || 1920); P.brazos.visible = true;
      P.UQ.uT.value = tr; P.suelo.visible = true;
      const L = luzDe(P, tr);
      P.U.uLuz.value = L.k; P.U.uLuzC.value.copy(L.color);
      if (P.RR > 0) {
        P.UQ.uZona.value = 0.7 * L.k; P.UQ.uZonaC.value.copy(L.color);
        if (P.cielo) { const u = P.cielo.material.uniforms; u.uA.value = 0.75 * L.k; u.uC.value.copy(L.color); u.uPx.value = pxKm; P.cielo.visible = true; }
      }
      vivos.push({ e, P });
      if (e.pieza) ctx.fase(e.pieza, "fuegos", L.k);
      // el humo: un soplo en la salida de cada cohete y una nube tenue donde abrió, que deriva con el viento
      for (let n = 0; n < P.cohetes.length; n++) {
        const c = P.cohetes[n];
        st.humo.rafaga(tr - c.tL, { x: c.lx, y: c.ly, lev: 0, radio_m: 4, alto_m: 10, dur: 2.6, cuantas: 3, semilla: n * 7 + 1, k: 0.55 * st.kHumo });
        st.humo.rafaga(tr - c.tL - c.tU - 0.2, { x: c.bx, y: c.by, lev: c.h * 0.95, radio_m: c.R * 0.9, alto_m: c.R * 0.3, dur: 6.5, cuantas: 14, semilla: n * 7 + 3, k: 0.26 * st.kHumo });
      }
      // el humo de las fuentes, a ras del suelo
      P.fuentes.forEach((f, m) => st.humo.rafaga(tr - f.tS, { x: f.x, y: f.y, lev: 2, radio_m: 12, alto_m: 26, dur: f.win + 3, cuantas: 8, semilla: 900 + m * 5, k: 0.35 * st.kHumo }));
    },
    en(t, st) { st.humo.listo(); },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
