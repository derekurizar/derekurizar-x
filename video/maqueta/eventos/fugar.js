// Evento «fugar» (ficha: fugar.json; reglas: scripts/maqueta_tipos/fugar.py): sobre una pieza `callecorte`, el agua
// potable corre por el tubo del corte en PULSOS azules (de un cabo al otro); en cada casa un pulso chico sube por su
// acometida y su contador destella; y una parte SE ESCAPA: por la TOMA clandestina un chorro mayor y seguido (en el acento)
// se va por la manguera, y por la FUGA el agua salpica, gotea por la cara del corte y MOJA la tierra (una mancha que crece
// hacia abajo y, con `queda`, se queda). Después de la toma y de la fuga los pulsos del tubo siguen más chicos: no toda llega.
// Ilustrativo: ni el tamaño de los pulsos ni la mancha miden nada (la cifra va en la capa 2D con su respaldo).
// La geometría es la de la pieza (MAQ.CALLECORTE, que publica piezas/callecorte.js: geo, VC, D, Z_AGUA y, desde m510, el
// radio del tubo R_AGUA, la subida de la acometida Z_SUBE y la manguera de la toma: ya no se copian aquí). Lo que se ve del
// agua sigue a la capa: con un `abrircapa` sobre la pieza, la fase «abrir_agua» (lo que su lámina lleva destapado); sin él,
// la fase «abrir» o el `abierto` de la pieza.
// Solo se ve donde el corte está abierto (`abierto` de la pieza o su fase «abrir»). Seek puro: todo sale de t; el azar fijo
// es ctx.hash. Sin colores escritos.
(function (MAQ) {
  let R_AGUA, Z_SUBE;                     // el radio del tubo y la subida de la acometida: los de la pieza (MAQ.CALLECORTE, al armar; m510)
  const VEL = 12;                         // m/s del pulso en el tubo con vel = 1 (didáctico: no es la velocidad del agua)
  const SP = 5.5;                         // separación entre pulsos del tubo (m)
  const LS = 2.6;                         // largo de un pulso (m)
  const NPP = 7;                          // puntos por pulso
  const VH = 3.2, SPH = 0.32;             // la manguera: rapidez (m/s con vel = 1) y separación de sus gotas (m)
  const NCH = 70, NGO = 26;               // la fuga: salpicadura y gotas que bajan por la cara
  const PRE = 4.5;                        // con el evento en t ≤ 0.1 (gancho): cuánto lleva corriendo en el cuadro cero
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const NOISE = "float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }" +
    "float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }" +
    "float fbm(vec2 p){ return 0.5 * vn(p) + 0.25 * vn(p * 2.03 + 3.1) + 0.125 * vn(p * 4.1 + 7.7); }";
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const clave = (e) => e.pieza + "|" + e.t + "|" + e.dur;

  // una polilínea (u, v, z) con su largo acumulado → el punto a lo andado s
  function cadenaDe(pts) {
    const S = [0];
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; S.push(S[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
    const L = S[S.length - 1];
    const en = (s) => {
      s = Math.max(0, Math.min(L, s));
      let k = 1; while (k < S.length - 1 && S[k] < s) k++;
      const a = pts[k - 1], b = pts[k], f = (s - S[k - 1]) / ((S[k] - S[k - 1]) || 1);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };
    return { L, en };
  }

  MAQ.EVENTOS.fugar = {
    orden: 48,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, hash, scene, metros } = ctx;
      const CC = MAQ.CALLECORTE;
      if (!CC) return null;
      R_AGUA = CC.R_AGUA; Z_SUBE = CC.Z_SUBE;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const cPulso = tonos.agua.clone().lerp(lin(COL.costa), 0.35).multiplyScalar(oscuro ? 1.7 : 1.15);
      const cPerd = cPulso.clone().lerp(tonos.acento, 0.6).multiplyScalar(oscuro ? 1.1 : 1.05);
      const cHumedo = lin(COL.tierra_media).lerp(tonos.agua, 0.4).multiplyScalar(oscuro ? 0.75 : 0.5);
      const cBorde = cHumedo.clone().lerp(tonos.agua, 0.3).multiplyScalar(1.15);
      const uPx = { value: 1 };
      const items = [];
      lista.forEach((e, ie) => {
        const G = CC.geo(e.largo_m, e.postes, e.casas), L = G.L, VC = CC.VC, D = CC.D, ZA = CC.Z_AGUA;
        const K = e.tamano || 1, M = metros(1) * K;
        const r = e.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const y0 = ctx.suelo ? ctx.suelo(e.x, e.y) : ctx.altura(e.x, e.y);
        const W2 = (u, v) => [e.x + (u * ux - v * uy) * M, e.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const hz = (i, k) => hash(i + (e.semilla || 1) * 7919 + ie * 104729, k);
        const donde = e.donde || "ambas", I = Math.max(0, Math.min(1, e.intensidad == null ? 0.7 : e.intensidad));
        const conToma = donde !== "fuga", conFuga = donde !== "clandestina";
        const vel = e.vel || 1, V = VEL * vel, gancho = e.t <= 0.1;
        const t0 = e.t - (gancho ? PRE : 0), tE = e.t + Math.max(0.3, e.dur || 0), queda = e.queda !== false;
        const P = SP / V;                                   // cada cuánto sale un pulso del cabo −L
        const llegaA = (u) => t0 + (u + L) / V;             // cuándo el primer pulso pasa por u
        // lo que pierde el pulso al pasar la toma y la fuga (ilustrativo)
        const kToma = conToma ? 0.32 * (0.4 + 0.6 * I) : 0, kFuga = conFuga ? 0.2 * (0.4 + 0.6 * I) : 0;
        const escala = (u) => 1 - kToma * liso(G.ut - 0.5, G.ut + 1.5, u) - kFuga * liso(G.uf - 0.5, G.uf + 1.5, u);
        // la manguera de la toma (la de la pieza: CC.manguera), desde un poco más abajo, por delante de su tubo
        const mang = cadenaDe([[G.ut, VC - 0.2, ZA + 0.2]].concat(CC.manguera(G.ut)));
        // ---- los puntos: tubo, acometidas, contadores, manguera, salpicadura y gotas
        const KT = Math.ceil((2 * L + LS) / SP) + 2;
        const n = G.cu.length, KA = 3;
        const KM = Math.ceil(mang.L / SPH) + 2;
        const N = KT * NPP + n * KA * 2 + n + KM + NCH + NGO;
        const pos = new Float32Array(N * 3), aS = new Float32Array(N), aA = new Float32Array(N), aK = new Float32Array(N);
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        g.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
        g.setAttribute("aA", new THREE.BufferAttribute(aA, 1));
        g.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
        const VERT = "uniform float uPx, uEsc; attribute float aS, aA, aK; varying float vA, vK; void main(){ vA = aA; vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(uEsc * aS * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }";
        const matN = new THREE.ShaderMaterial({ uniforms: { uPx, uEsc: { value: 1 }, cA: { value: cPulso.clone() }, cB: { value: cPerd.clone() } },
          transparent: true, depthWrite: false, vertexShader: VERT,
          fragmentShader: SRGB + "uniform vec3 cA, cB; varying float vA, vK; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.6, 1.0, r)); if (a < 0.01) discard; vec3 c = mix(cA, cB, vK) * (1.12 - 0.3 * r + 0.25 * step(r, 0.35) * step(d.y, 0.0)); gl_FragColor = vec4(srgb(c), a); }" });
        const mN = new THREE.Points(g, matN); mN.frustumCulled = false; mN.renderOrder = 9; scene.add(mN);
        // el halo (aditivo): de noche ilumina; de día apenas
        const matH = new THREE.ShaderMaterial({ uniforms: { uPx, uEsc: { value: 2.3 }, cA: { value: cPulso.clone() }, cB: { value: cPerd.clone() }, uK: { value: noche ? 0.55 : 0.18 } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VERT,
          fragmentShader: SRGB + "uniform vec3 cA, cB; uniform float uK; varying float vA, vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 3.5); gl_FragColor = vec4(srgb(mix(cA, cB, vK)) * a, a); }" });
        const mH = new THREE.Points(g, matH); mH.frustumCulled = false; mH.renderOrder = 8; scene.add(mH);
        // ---- la mancha húmeda de la fuga: un plano sobre la cara del corte, de la fuga hacia abajo (shader, función de t)
        let mancha = null;
        if (conFuga) {
          const u0 = G.uf - 4.5, u1 = G.uf + 4.5, z0 = -5.0, z1 = ZA + 1.2, vF = VC - 0.025;
          const Q = [];
          for (const [u, z] of [[u0, z0], [u1, z0], [u1, z1], [u0, z1]]) Q.push(...E(u, vF, z));
          const gM = new THREE.BufferGeometry();
          gM.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Q), 3));
          gM.setAttribute("aP", new THREE.BufferAttribute(new Float32Array([u0, z0, u1, z0, u1, z1, u0, z1]), 2));
          gM.setIndex([0, 1, 2, 0, 2, 3]);
          const mat = new THREE.ShaderMaterial({
            uniforms: { cT: { value: cHumedo.clone() }, cE: { value: cBorde.clone() }, uR: { value: 0 }, uA: { value: 0 }, uSeg: { value: 0 },
              uF: { value: new THREE.Vector2(G.uf, ZA) }, uCorte: { value: L }, uSem: { value: 3.7 + 1.3 * (e.semilla || 1) } },
            transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
            vertexShader: "attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: SRGB + NOISE + "uniform vec3 cT, cE; uniform vec2 uF; uniform float uR, uA, uSeg, uCorte, uSem; varying vec2 vP; void main(){" +
              " if (uR < 0.05 || vP.x > uCorte) discard;" +
              " vec2 q = vP - uF; q.y += 0.55 * uR;" +                                  // el centro baja: el agua escurre
              " q = vec2(q.x / (0.75 * uR + 0.3), q.y / (1.15 * uR + 0.3));" +
              " float n = fbm(vP * 0.9 + vec2(uSem, -uSem)), n2 = fbm(vP * 2.6 - vec2(uSem, uSeg * 0.15));" +
              " float d = length(q) + 0.38 * (n - 0.5) + 0.12 * (n2 - 0.5);" +
              " float a = 1.0 - smoothstep(0.78, 1.0, d); if (a < 0.01) discard;" +
              " vec3 c = mix(cT * 0.85, cE, smoothstep(0.2, 0.95, d)) * (0.88 + 0.22 * n2);" +
              " gl_FragColor = vec4(srgb(c), uA * a * (0.55 + 0.35 * (1.0 - smoothstep(0.0, 0.85, d)))); }" });
          const m = new THREE.Mesh(gM, mat); m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
          mancha = { mat, ta: llegaA(G.uf), Rmax: 1.4 + 2.6 * I };
        }
        // las semillas de la salpicadura y las gotas
        const CH = [], GO = [];
        for (let i = 0; i < NCH; i++) CH.push({ a: 0.4 + 1.6 * hz(i, 10), b: 0.5 + 1.8 * hz(i, 11), c: -0.9 + 1.8 * hz(i, 12), T: 0.6 + 0.5 * hz(i, 13), f0: hz(i, 14), on: hz(i, 15) });
        for (let i = 0; i < NGO; i++) GO.push({ u: -1.4 + 2.8 * hz(i, 20), T: 0.9 + 0.8 * hz(i, 21), f0: hz(i, 22), h: 1.2 + 2.6 * hz(i, 23), on: hz(i, 24) });
        items.push({ e, G, L, VC, ZA, E, M, V, P, t0, tE, queda, I, conToma, conFuga, escala, llegaA, mang, KT, KA, KM, n, N,
          g, pos, aS, aA, aK, matN, matH, mancha, CH, GO, abierto: e.abierto == null ? 1 : e.abierto, vel, VFA: CC.VFA == null ? 7 : CC.VFA });
      });
      return { items, uPx };
    },
    inicio(t, st) {
      if (!st) return;
      for (const it of st.items) {
        it.aA.fill(0); it.g.attributes.aA.needsUpdate = true;
        if (it.mancha) { it.mancha.mat.uniforms.uA.value = 0; it.mancha.mat.uniforms.uR.value = 0; }
      }
    },
    aplicar() {},
    en(t, st, ctx) {
      if (!st) return;
      st.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      for (const it of st.items) {
        const { e, G, L, VC, ZA, E, M, V, P, t0, tE, queda, I } = it;
        if (t < e.t && e.t > 0.1) continue;                 // nada antes de la voz
        const fA = typeof ctx.fase === "function" ? ctx.fase(e.pieza, "abrir") : 0, F = ctx.cuadro.fases && ctx.cuadro.fases[e.pieza];
        // la capa del agua: por su fase propia si un abrircapa la escribe (m510); si no, la tapa de la pieza
        const kA = F && "abrir_agua" in F ? F.abrir_agua : fA > 0 ? fA : it.abierto, uA = -L + 2 * L * kA;
        const visto = (u) => (u < uA ? 1 : 0);
        const tEmit = queda ? Infinity : tE;                 // sin `queda`, el agua deja de salir al terminar
        const { pos, aS, aA, aK } = it;
        let i = 0;
        const pon = (u, v, z, s, a, k) => { const p = E(u, v, z); pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; aS[i] = s * M; aA[i] = a; aK[i] = k; i++; };
        // ---- 1 · los pulsos del tubo: el pulso m sale del cabo −L en t0 + m·P; su cabeza va en −L + (t − te)·V
        { const vP = VC - R_AGUA - 0.18, mMax = Math.floor((Math.min(t, tEmit) - t0) / P), mMin = Math.ceil((t - t0 - (2 * L + LS) / V) / P);
          let used = 0;
          for (let m = Math.max(0, mMin); m <= mMax && used < it.KT; m++, used++) {
            const te = t0 + m * P, uh = -L + (t - te) * V;
            for (let k = 0; k < NPP; k++) {
              const f = k / (NPP - 1), u = uh - LS * f;
              if (u < -L || u > L) { pon(0, 0, 0, 0, 0, 0); continue; }
              const sc = it.escala(u), w = Math.sin(Math.PI * (0.15 + 0.85 * (1 - f))) * 0.6 + 0.4;
              pon(u, vP, ZA + 0.05, 0.62 * sc * w, visto(u) * (0.55 + 0.4 * sc) * (1 - 0.35 * f), 0);
            }
          }
          for (; used < it.KT; used++) for (let k = 0; k < NPP; k++) pon(0, 0, 0, 0, 0, 0); }
        // ---- 2 · las acometidas: por cada pulso que pasa, uno chico sube por cada una (y su contador destella)
        G.cu.forEach((cu, ic) => {
          const uu = cu - 0.8, z0 = ZA + R_AGUA, z1 = Z_SUBE, Tsub = 0.55 / it.vel;
          const sc = it.escala(uu), mMax = Math.floor((Math.min(t, tEmit) - t0) / P);
          let ult = -1;
          for (let j = 0; j < it.KA; j++) {
            const m = mMax - j, ta = t0 + m * P + (uu + L) / V, q = (t - ta) / Tsub;
            if (m < 0 || q < 0 || q > 1.6) { pon(0, 0, 0, 0, 0, 0); pon(0, 0, 0, 0, 0, 0); continue; }
            if (ult < 0 || ta > ult) ult = ta;
            const z = z0 + (z1 - z0) * Math.min(1, q), a = visto(uu) * (1 - liso(1.0, 1.6, q)) * 0.95;
            pon(uu, VC - 0.12 - 0.16, z, 0.34 * sc, a, 0);
            pon(uu, VC - 0.12 - 0.16, Math.max(z0, z - 0.18), 0.24 * sc, a * 0.7, 0);
          }
          // el contador frente a la casa (en la acera del fondo): destella cuando le llega el agua
          let b = 0;
          for (let j = 0; j < it.KA; j++) { const m = mMax - j; if (m < 0) continue; const ta = t0 + m * P + (uu + L) / V + Tsub * 1.4, d = t - ta; if (d >= 0) b = Math.max(b, Math.exp(-d * 3.2)); }
          pon(cu - 0.65, it.VFA - 0.32, 0.18 + 0.2, 0.5, b * 0.85 * sc, 0);
        });
        // ---- 3 · la toma clandestina: un chorro seguido y grueso por la manguera (en el acento)
        { const ta = it.llegaA(G.ut), Vh = VH * it.vel * (0.7 + 0.6 * I);
          const avance = (t - ta) * Vh, frac = ((avance % SPH) + SPH) % SPH;
          for (let k = 0; k < it.KM; k++) {
            const sv = frac + k * SPH;                                   // la gota k: salió en t − sv / Vh
            if (!it.conToma || t < ta || sv > Math.min(it.mang.L, avance) || t - sv / Vh > tEmit) { pon(0, 0, 0, 0, 0, 0); continue; }
            const p = it.mang.en(sv), ent = liso(it.mang.L * 0.9, it.mang.L, sv);
            pon(p[0], p[1] - 0.06, p[2], 0.3 * (0.6 + 0.6 * I), visto(p[0]) * (1 - ent) * 0.95, 1);
          } }
        // ---- 4 · la fuga: salpica hacia el frente y gotea por la cara del corte (en el acento)
        { const ta = it.llegaA(G.uf), on = it.conFuga && t >= ta, uf = G.uf, vis = visto(uf);
          const corre = (tq) => tEmit === Infinity || tq <= tEmit;
          for (const c of it.CH) {
            if (!on || c.on > 0.35 + 0.65 * I) { pon(0, 0, 0, 0, 0, 0); continue; }
            const T = c.T / it.vel, ciclo = Math.floor((t - ta) / T + c.f0), q = (t - ta) / T + c.f0 - ciclo, tq = ta + (ciclo - c.f0) * T;
            if (tq < ta - 1e-6 || !corre(tq)) { pon(0, 0, 0, 0, 0, 0); continue; }
            const s = 0.6 + 0.6 * I, dv = -(0.3 + c.b * q) * s, dz = (c.a * q - 2.4 * q * q) * s, du = c.c * q * s * 0.8;
            const z = Math.max(-4.6, ZA + 0.05 + dz);
            pon(uf + du, VC - R_AGUA - 0.08 + dv * 0.7, z, 0.16 * (1 - 0.4 * q), vis * 0.95 * liso(0, 0.06, q) * (1 - liso(0.8, 1, q)), 1);
          }
          for (const d of it.GO) {
            if (!on || d.on > 0.3 + 0.7 * I) { pon(0, 0, 0, 0, 0, 0); continue; }
            const T = d.T / it.vel, ciclo = Math.floor((t - ta) / T + d.f0), q = (t - ta) / T + d.f0 - ciclo, tq = ta + (ciclo - d.f0) * T;
            if (tq < ta - 1e-6 || !corre(tq)) { pon(0, 0, 0, 0, 0, 0); continue; }
            const hmax = d.h * (0.5 + 0.5 * Math.min(1, (t - ta) / 3)), z = ZA - R_AGUA - hmax * q * q;
            pon(uf + d.u * (0.6 + 0.4 * I), VC - 0.12, z, 0.14, vis * 0.9 * (1 - liso(0.85, 1, q)), 1);
          } }
        while (i < it.N) { aA[i] = 0; i++; }
        it.g.attributes.position.needsUpdate = true; it.g.attributes.aA.needsUpdate = true;
        it.g.attributes.aS.needsUpdate = true; it.g.attributes.aK.needsUpdate = true;
        // ---- la mancha húmeda: crece desde que llega el agua a la fuga hasta el final del evento; con `queda` se queda
        if (it.mancha) {
          const m = it.mancha, u = m.mat.uniforms;
          if (t >= m.ta) {
            const tg = Math.max(m.ta + 2.5, tE), x = Math.min(1, (t - m.ta) / (tg - m.ta)), gq = 1 - (1 - x) * (1 - x);
            const seca = queda ? 1 : 1 - liso(tE, tE + 2.0, t);
            u.uR.value = m.Rmax * Math.max(0.05, gq); u.uA.value = Math.min(1, (t - m.ta) / 0.5) * seca; u.uSeg.value = t;
            u.uCorte.value = uA;
          }
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
