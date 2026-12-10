// Evento «tratar» (ficha: tratar.json; reglas: scripts/maqueta_tipos/tratar.py): el agua residual recorre una pieza
// `plantatratamiento` por FASES, cada una cuando la voz la nombra, y queda en marcha suave entre pasos (`previas`).
// - entrada: los pulsos café llegan por la calle y se agolpan en la caja de llegada (la cola crece hacia atrás; nada se
//   desborda: entran a su ritmo).
// - pre: lo grueso queda pegado en la reja, la arena se asienta en los dos canales del desarenador y la grasa sube y se
//   junta en una orilla de la trampa.
// - primario: los sólidos se van al fondo (bajan girando al centro y se apagan) mientras el puente de la pieza gira; el
//   agua de la orilla del vertedero sale más clara.
// - aireacion: el aire corre por los cabezales, suben burbujas finas de los difusores y el agua se vuelve lodo pardo con
//   espuma en los dos tanques.
// - secundario: el lodo baja al centro, el agua de la orilla sale más clara y un pulso de lodo regresa por el tubo de la
//   recirculación a los tanques de aireación.
// - salida: el agua más clara (según el `efluente` de la pieza: nunca limpia) corre por el tubo, cae al río y abre un
//   anillo pálido.
// Cada fase pone su unidad en el acento (un anillo en el suelo). A la pieza le dice en qué fase va por el canal oficial
// ctx.fase(pieza, <fase>, intensidad) (m412). La geometría sale de MAQ.PLANTATRATAMIENTO (lo que la pieza publica); las
// alturas del agua de cada unidad no las publica: van aquí como constantes (m sobre la base de la pieza).
// Seek puro: cada partícula es la m-ésima de su emisor y dónde va sale de t; azar fijo con ctx.hash. Sin colores escritos.
// Sin texto. Esquema: `carga` es ilustrativa.
(function (MAQ) {
  const FASES = ["entrada", "pre", "primario", "aireacion", "secundario", "salida"];
  const SUAVE = 0.35, RAMPA = 0.4, BAJA = 0.7;
  const N1 = 7000, N2 = 600;
  const TAU = 2 * Math.PI;
  // alturas del agua en cada unidad (m sobre la base de la pieza; la tierra de la planta está a 0.6)
  const H = { calle: 0.85, llegada: 1.5, rejas: 1.45, desar: 1.64, grasas: 1.74, sed: 2.57, aire: 2.95, recirc: 3.78, salida: 2.2, rio: 0.16 };
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const liso = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const fr = (x) => ((x % 1) + 1) % 1;

  // una polilínea en (u, v, h): largo y punto a la distancia s
  function poli(pts) {
    const S = [0];
    for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    const L = S[S.length - 1];
    const en = (s) => {
      s = Math.max(0, Math.min(L, s));
      let j = 1; while (j < S.length - 1 && S[j] < s) j++;
      const f = (s - S[j - 1]) / ((S[j] - S[j - 1]) || 1), a = pts[j - 1], b = pts[j];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };
    return { L, en };
  }

  function preparar(ctx, lista) {
    const { THREE, tonos, lin, COL, ES, scene, metros } = ctx;
    const noche = !!ES.noche, oscuro = ES.modo === 1;
    const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
    const PT = MAQ.PLANTATRATAMIENTO || {};
    const PRIM = PT.PRIM || [-52, -10, 6.5], SEC = PT.SEC || [-26, 16, 7];
    const TQ = PT.TQ || [{ v0: 4, v1: 12 }, { v0: 15, v1: 23 }], TQU = PT.TQU || [-60, -42];
    const CL = PT.CL || { u0: -30, u1: -18, v0: -6, v1: 2 }, SAL_V = PT.SAL_V != null ? PT.SAL_V : -2;
    const cCafe = C("tierra_media", "costa").lerp(tonos.arena, 0.2).lerp(tonos.asfalto, 0.25).multiplyScalar(oscuro ? 1.25 : 0.85);
    const col = {
      cafe: cCafe,
      cafeOsc: cCafe.clone().lerp(tonos.asfalto, 0.35),
      grueso: tonos.asfalto.clone().lerp(C("tierra_alta", "costa"), 0.3).multiplyScalar(oscuro ? 1.4 : 0.8),
      arena: tonos.arena.clone().multiplyScalar(oscuro ? 1.15 : 0.95),
      grasa: tonos.arena.clone().lerp(C("luces", "luz"), 0.45).lerp(tonos.pavimento, 0.2),
      solido: cCafe.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.85),
      pardo: cCafe.clone().lerp(tonos.arena, 0.3).lerp(C("tierra_alta", "costa"), 0.15).multiplyScalar(noche ? 0.5 : oscuro ? 0.9 : 0.82),
      espuma: tonos.agua.clone().lerp(C("costa", "tierra_alta"), 0.85).lerp(tonos.arena, 0.12),
      burbuja: tonos.agua.clone().lerp(C("costa", "tierra_alta"), 0.9).multiplyScalar(1.1),
      aire: tonos.pavimento.clone().lerp(C("luz", "luces"), 0.55),
      agua: tonos.agua.clone().lerp(C("costa", "tierra_alta"), 0.3),
      acento: tonos.acento.clone(),
    };
    const grupos = {};
    lista.forEach((e) => { (grupos[e.pieza] = grupos[e.pieza] || []).push(e); });
    const G = [];
    for (const pid in grupos) {
      const evs = grupos[pid].slice().sort((a, b) => a.t - b.t), e0 = evs[0];
      const M = metros(1) * (e0.tamano || 1), r = (e0.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
      const base0 = ctx.suelo ? ctx.suelo(e0.x, e0.y) : ctx.altura(e0.x, e0.y);
      const E = (u, v, h) => [e0.x + (u * ux - v * uy) * M, base0 + h * M, -(e0.y + (u * uy + v * ux) * M)];
      const ef = e0.efluente == null ? 0.6 : e0.efluente;
      const cClara = col.cafe.clone().lerp(col.agua, 0.35 + 0.5 * ef);
      // intervalos de cada fase
      const iv = {}, ivR = {};
      FASES.forEach((f) => { iv[f] = []; ivR[f] = []; });
      for (const e of evs) {
        const t0 = e.t, t1 = e.t + Math.max(0.5, e.dur || 0);
        iv[e.fase].push({ t0, t1, prev: e.previas !== false, carga: e.carga == null ? 0.6 : e.carga, vel: e.vel || 1 });
        if (e.resalta !== false) ivR[e.fase].push({ t0, t1 });
      }
      const tS = {}, carga = {}, vel = {};
      FASES.forEach((f) => {
        tS[f] = iv[f].length ? Math.min(...iv[f].map((q) => q.t0)) : Infinity;
        carga[f] = iv[f].length ? Math.max(...iv[f].map((q) => q.carga)) : 0.6;
        vel[f] = iv[f].length ? iv[f][0].vel : 1;
      });
      // los recorridos (u, v, h)
      const rutas = {
        calle: poli([[-74, -14, H.calle], [-74, -56, H.calle], [-66, -56, H.calle], [-61.2, -56, H.llegada]]),
        rejas: poli([[-60, -56, H.rejas], [-52, -56.5, H.rejas], [-52, -44.2, H.rejas]]),
        recirc: poli([[-30, 8.2, H.recirc], [-38.8, 3.4, H.recirc], [-38.8, -1.2, H.recirc], [-50, -1.2, H.recirc], [-50, 1.3, H.recirc], [-50, 2.25, H.aire - 0.6]]),
        reparto: poli([[-50, 2.25, H.aire - 0.65], [-60.5, 2.25, H.aire - 0.65]]),
        salida: poli([[CL.u1 + 0.3, SAL_V, H.salida], [-11, SAL_V, H.salida], [-10, SAL_V, 1.65], [-4.2, SAL_V, 1.2]]),
      };
      // los anillos del acento: centro (u, v) y radio (m) de la unidad de cada fase
      const ANI = { entrada: [-60.5, -56, 4.2], pre: [-52, -38, 13], primario: [PRIM[0], PRIM[1], PRIM[2] + 1.8],
        aireacion: [(TQU[0] + TQU[1]) / 2, (TQ[0].v0 + TQ[1].v1) / 2, 13.5], secundario: [SEC[0], SEC[1], SEC[2] + 1.8], salida: [-5, SAL_V, 4.5] };
      const anillos = {};
      for (const f of FASES) {
        if (!ivR[f].length) continue;
        const [cu, cv, R] = ANI[f], Rm = R * M;
        const g = new THREE.RingGeometry(Rm * 0.9, Rm, 72, 1);
        const mat = new THREE.ShaderMaterial({ uniforms: { c: { value: col.acento.clone() }, uA: { value: 0 } }, transparent: true, depthWrite: false,
          side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
          vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "uniform vec3 c; uniform float uA; void main(){ if (uA < 0.01) discard; gl_FragColor = vec4(srgb(c * 1.15), uA); }" });
        const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2;
        const P = E(cu, cv, f === "salida" ? 0.75 : 0.68); m.position.set(P[0], P[1], P[2]);
        m.renderOrder = 5; m.frustumCulled = false; m.visible = false; scene.add(m);
        anillos[f] = { m, mat };
      }
      G.push({ pid, M, E, iv, ivR, tS, carga, vel, rutas, anillos, cClara, PRIM, SEC, TQ, TQU, CL, SAL_V, sem: 977 + G.length * 131 });
    }
    const nube = (N, aditivo) => {
      const pos = new Float32Array(N * 3), aC = new Float32Array(N * 3), aD = new Float32Array(N * 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("aC", new THREE.BufferAttribute(aC, 3));
      g.setAttribute("aD", new THREE.BufferAttribute(aD, 3));
      g.setDrawRange(0, 0);
      const uPx = { value: 1 };
      const mat = new THREE.ShaderMaterial({
        uniforms: { uPx }, transparent: true, depthWrite: false,
        blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: "uniform float uPx; attribute vec3 aC, aD; varying vec3 vC; varying float vA, vK;" +
          " void main(){ vC = aC; vA = aD.y; vK = aD.z; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
          " gl_PointSize = aD.y > 0.005 ? clamp(aD.x * uPx / max(1e-3, -mv.z), 1.6, 200.0) : 0.0; }",
        fragmentShader: SRGB + "varying vec3 vC; varying float vA, vK; void main(){" +
          " vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; float a; vec3 c = vC;" +
          (aditivo
            ? " a = vA * exp(-r * r * 3.2);"
            : " if (vK < 0.5) { a = vA * (1.0 - smoothstep(0.72, 1.0, r)); c *= 1.08 - 0.3 * r + 0.18 * (-d.y); }" +
              " else if (vK < 1.5) { a = vA * exp(-r * r * 2.4); }" +
              " else { a = vA * smoothstep(0.55, 0.75, r) * (1.0 - smoothstep(0.85, 1.0, r)); c *= 1.15; }") +
          " if (a < 0.01) discard; gl_FragColor = vec4(srgb(c), min(1.0, a)); }",
      });
      const p = new THREE.Points(g, mat); p.frustumCulled = false; p.renderOrder = aditivo ? 9 : 8; scene.add(p);
      return { N, pos, aC, aD, g, uPx, n: 0 };
    };
    return { G, col, noche, A: nube(N1, false), B: nube(N2, true) };
  }

  function intensidad(Q, f, t) {
    let k = 0;
    for (const q of Q.iv[f]) {
      if (t < q.t0) continue;
      const sube = liso((t - q.t0) / RAMPA);
      if (t <= q.t1) k = Math.max(k, sube);
      else { const fin = q.prev ? SUAVE : 0; k = Math.max(k, fin + (1 - fin) * (1 - liso((t - q.t1) / BAJA))); }
    }
    return k;
  }
  function resalte(Q, f, t) {
    let a = 0;
    for (const q of Q.ivR[f]) if (t >= q.t0 - 0.05 && t <= q.t1 + 0.5) a = Math.max(a, liso((t - q.t0) / 0.35) * (1 - liso((t - q.t1) / 0.5)));
    return a;
  }
  // ¿la fase estaba de lleno (durante un evento) en el instante te (segundos desde que empezó)?
  function lleno(Q, f, te) { const t = Q.tS[f] + te; return Q.iv[f].some((q) => t >= q.t0 && t <= q.t1); }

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
      const { M, E, sem, rutas, PRIM, SEC, TQ, TQU, SAL_V } = Q;
      const hz = (i, k) => hash(i + sem, k);
      const K = {}, T = {};
      for (const f of FASES) { K[f] = intensidad(Q, f, t); T[f] = t - Q.tS[f]; }
      const kEm = (f, te) => intensidad(Q, f, Q.tS[f] + te);
      const dens = (f) => 0.35 + 0.65 * Q.carga[f];
      // emisor: la m-ésima salió en m·per desde que arrancó la fase y vive `vida`
      const emitir = (f, per, vida, id, fn) => {
        const tau = T[f];
        if (!(tau >= 0)) return;
        const m1 = Math.floor(tau / per), m0 = Math.max(0, Math.ceil((tau - vida) / per));
        for (let m = m0; m <= m1; m++) {
          const edad = tau - m * per;
          if (edad < 0 || edad >= vida) continue;
          if (hz(m * 31 + id, 5) >= kEm(f, m * per) * dens(f)) continue;
          fn(m, edad / vida, edad);
        }
      };
      // lo que corre por una ruta: un tren de partículas que avanza a `v` m/s, separadas `paso` m, en pulsos de `pulso` s
      const correr = (f, ruta, v, paso, tam, c, id, a0, pulso, k = 0) => {
        const tau = T[f];
        if (!(tau >= 0)) return;
        const R = rutas[ruta], av = tau * v;
        const m0 = Math.max(0, Math.ceil((av - R.L) / paso)), m1 = Math.floor(av / paso);
        for (let m = m0; m <= m1; m++) {
          const s = av - m * paso, te = m * paso / v;
          if (s < 0 || s > R.L) continue;
          if (pulso && fr(te / pulso) > 0.45) continue;
          if (hz(m * 13 + id, 3) >= kEm(f, te) * dens(f)) continue;
          const p = R.en(s), w = (hz(m, 11 + id) - 0.5) * 0.5;
          const borde = Math.min(1, s / 1.0, (R.L - s) / 1.0);
          pon(A, E(p[0] + w, p[1] + w * 0.6, p[2] + 0.05 * Math.sin(s * 2 + m)), c, tam * (0.85 + 0.3 * hz(m, 9)) * M, a0 * Math.max(0.2, borde), k, 0.9 + 0.2 * hz(m, 13));
        }
      };
      if (typeof ctx.fase === "function") for (const f of FASES) if (K[f] > 0) ctx.fase(Q.pid, f, K[f]);

      // ---- entrada: los pulsos café llegan por la calle y se agolpan en la caja de llegada (sin desborde: entran a su ritmo)
      if (T.entrada >= 0 && K.entrada > 0) {
        const R = rutas.calle, v = 4.2 * Q.vel.entrada, gap = 1.05, perIn = 0.34 / (0.5 + Q.carga.entrada), perOut = perIn * 1.9;
        const llega = R.L / v, tau = T.entrada;
        const mS = Math.floor((tau - llega) / perOut);          // la que está entrando a la caja ahora
        const m1 = Math.floor(tau / perIn);
        for (let m = Math.max(0, mS - 1); m <= m1; m++) {
          if (!lleno(Q, "entrada", m * perIn)) continue;
          const libre = v * (tau - m * perIn), cola = R.L - gap * (m - mS - 1);
          let s = Math.min(libre, cola), a = 1;
          if (m <= mS) {                                         // ya entró: se hunde en la caja y se apaga
            const q = Math.min(1, (tau - llega - m * perOut) / perOut);
            s = R.L; a = 1 - q;
          }
          if (s < 0) continue;
          const p = R.en(s), w = (hz(m, 71) - 0.5) * 0.7, apre = s > R.L - 14 ? 1.15 : 1;
          pon(A, E(p[0] + w, p[1] + (hz(m, 72) - 0.5) * 0.5, p[2] + 0.12 * (apre - 1) * 4), m % 3 ? col.cafe : col.cafeOsc, 0.95 * apre * M, 0.95 * a * Math.min(1, s / 2), 0, 0.9 + 0.2 * hz(m, 73));
        }
        // la caja respira (más llena cuanto más larga la cola)
        const llenoC = Math.min(1, Math.max(0, (m1 - mS) * gap / 18));
        pon(A, E(-60.5, -56, H.llegada + 0.1), col.cafeOsc, (2.2 + 0.8 * llenoC) * M, 0.55 * K.entrada * (0.85 + 0.15 * Math.sin(t * 3)), 1);
      }

      // ---- pre: rejas, arena y grasa
      correr("pre", "rejas", 2.6 * Q.vel.pre, 0.55, 0.55, col.cafe, 1, 0.95, 0);
      if (T.pre >= 0 && K.pre > 0) {
        const tp = T.pre;
        // lo grueso que llega y se queda pegado a la reja (v ≈ −50), cada vez más
        const ng = Math.floor(26 * liso(tp / 4) * dens("pre"));
        for (let j = 0; j < ng; j++) {
          const lleg = j * 4 / 26, q = liso((tp - lleg) / 0.8);
          const vv = -55 + 5 * q, uu = -52.9 + 1.8 * hz(j, 41), hh = H.rejas + 0.06 + 0.55 * hz(j, 42) * q;
          pon(A, E(uu, vv - 0.15 * hz(j, 43), hh), col.grueso, (0.28 + 0.22 * hz(j, 44)) * M, 0.98 * Math.max(0.5, K.pre), 0, 0.85 + 0.3 * hz(j, 45));
        }
        // la arena: granos que avanzan con el agua, frenan y se asientan a lo largo de los dos canales
        [-53.8, -50.2].forEach((u0, ic) => {
          emitir("pre", 0.05, 3.2, 10 + ic, (m, u) => {
            const s = Math.min(1, u * 1.6), vv = -42.4 + 11.5 * (1 - Math.pow(1 - s, 2)) * (0.35 + 0.65 * hz(m, 1));
            pon(A, E(u0 + (hz(m, 2) - 0.5) * 1.6, vv, H.desar + 0.04 - 0.04 * s), col.arena, 0.34 * M, 0.95 * Math.min(1, (1 - u) * 6), 0);
          });
          // el lecho de arena que queda
          const nl = Math.floor(40 * liso(tp / 5) * dens("pre"));
          for (let j = 0; j < nl; j++) pon(A, E(u0 + (hz(j + ic * 97, 51) - 0.5) * 1.7, -42 + 11.2 * hz(j + ic * 97, 52), H.desar + 0.02), col.arena, 0.3 * M, 0.8 * Math.max(0.5, K.pre), 0, 0.8 + 0.25 * hz(j, 53));
        });
        // la grasa: sube y se junta en la orilla de la trampa
        emitir("pre", 0.09, 3.6, 20, (m, u) => {
          const v0 = -28 + 6 * hz(m, 3), u0 = -53.2 + 1.6 * hz(m, 4), q = liso(u * 1.3);
          pon(A, E(u0 + (-53.6 - u0) * q, v0, H.grasas + 0.03 + 0.04 * Math.sin(t * 2 + m)), col.grasa, (0.45 + 0.3 * hz(m, 5)) * M, 0.92 * Math.min(1, u * 8), 1);
        });
        const ngr = Math.floor(18 * liso(tp / 4));
        for (let j = 0; j < ngr; j++) pon(A, E(-53.6 + 0.4 * hz(j, 61), -28 + 6.2 * hz(j, 62), H.grasas + 0.04), col.grasa, (0.6 + 0.4 * hz(j, 63)) * M, 0.85 * Math.max(0.5, K.pre), 1);
      }

      // ---- los sedimentadores: los sólidos bajan girando al centro y se apagan; la orilla sale más clara
      const sedimentar = (f, [cu, cv, R], cSol, id) => {
        if (!(T[f] >= 0) || K[f] <= 0) return;
        emitir(f, 0.035, 3.4, id, (m, u) => {
          const a0 = hz(m, 1) * TAU, r0 = R * (0.35 + 0.6 * Math.sqrt(hz(m, 2))), a = a0 + 1.1 * u, rr = r0 * (1 - 0.8 * liso(u));
          pon(A, E(cu + rr * Math.cos(a), cv + rr * Math.sin(a), H.sed + 0.05 - 0.04 * u), cSol, (0.42 - 0.2 * u) * M, 0.95 * (1 - liso((u - 0.55) / 0.45)) * Math.min(1, u * 8), 0);
        });
        // el lodo del fondo, que se adivina bajo el agua en el centro
        pon(A, E(cu, cv, H.sed + 0.03), cSol, R * 0.9 * M, 0.45 * K[f] * liso(T[f] / 3), 1);
        // el agua clara en la canaleta del borde: puntos que dan la vuelta
        const nb = 48;
        for (let j = 0; j < nb; j++) {
          const a = TAU * j / nb + 0.25 * T[f];
          pon(A, E(cu + (R - 0.45) * Math.cos(a), cv + (R - 0.45) * Math.sin(a), H.sed + 0.08), Q.cClara, 0.42 * M, 0.85 * K[f] * liso(T[f] / 1.5) * (0.6 + 0.4 * Math.sin(a * 3 - t * 2)), 0);
        }
      };
      sedimentar("primario", PRIM, col.solido, 30);
      sedimentar("secundario", SEC, col.pardo, 40);

      // ---- aireación: aire por el cabezal, burbujas que suben, el agua se vuelve lodo pardo con espuma
      if (T.aireacion >= 0 && K.aireacion > 0) {
        const ta = T.aireacion, kp = liso(ta / 2.5) * Math.max(0.55, K.aireacion);
        TQ.forEach((Tq, k) => {
          const u0 = TQU[0] + 0.6, u1 = TQU[1] - 0.6, v0 = Tq.v0 + 0.5, v1 = Tq.v1 - 0.5;
          // el tinte pardo: una rejilla de manchas suaves que cubre el tanque
          for (let u = u0 + 0.8; u < u1; u += 1.8) for (let v = v0 + 0.8; v < v1; v += 1.8) {
            const j = Math.round(u * 7 + v * 13);
            pon(A, E(u + (hz(j, 21) - 0.5) * 0.6, v + (hz(j, 22) - 0.5) * 0.6, H.aire + 0.02), col.pardo, 3.0 * M, 0.85 * kp, 1, 0.9 + 0.2 * hz(j, 23));
          }
          // las burbujas finas: suben, crecen y revientan arriba
          emitir("aireacion", 0.006, 0.9, 50 + k, (m, u) => {
            const uu = u0 + (u1 - u0) * hz(m, 1), vv = v0 + (v1 - v0) * hz(m, 2);
            pon(A, E(uu, vv, H.aire + 0.05 + 0.7 * u), col.burbuja, (0.16 + 0.22 * u) * M, (st.noche ? 0.6 : 0.95) * Math.sin(Math.PI * Math.min(1, u * 1.1)), 2);
          });
          // la espuma: se forma y deriva despacio
          const ne = Math.floor(22 * liso((ta - 0.8) / 3) * (0.5 + 0.5 * Q.carga.aireacion));
          for (let j = 0; j < ne; j++) {
            const jj = j + k * 50, w = 0.2 + 0.25 * hz(jj, 33);
            const uu = u0 + 1 + (u1 - u0 - 2) * fr(hz(jj, 31) + 0.012 * t * w), vv = v0 + 1 + (v1 - v0 - 2) * hz(jj, 32) + 0.5 * Math.sin(t * w + jj);
            pon(A, E(uu, vv, H.aire + 0.1), col.espuma, (0.9 + 0.8 * hz(jj, 34)) * M, (st.noche ? 0.55 : 0.9) * kp, 1, st.noche ? 0.7 : 1);
          }
          // el aire que corre por el cabezal de cada tanque
          const tau = ta, va = 9, paso = 0.9, Lc = TQU[1] - TQU[0] + 1;
          for (let m = Math.max(0, Math.ceil((tau * va - Lc) / paso)); m <= Math.floor(tau * va / paso); m++) {
            const s = tau * va - m * paso;
            if (s < 0 || s > Lc) continue;
            pon(B, E(TQU[0] - 0.5 + s, Tq.v1 + 0.1, H.aire + 0.32 + 0.4), col.aire, 0.5 * M, (st.noche ? 0.25 : 0.4) * Math.max(0.4, K.aireacion), 0);
          }
        });
      }

      // ---- secundario: el pulso de lodo que regresa por la recirculación (sale ≈ 1.5 s después de que empieza)
      if (T.secundario >= 1.5 && K.secundario > 0) {
        const tau = T.secundario - 1.5, R = rutas.recirc, v = 5 * Q.vel.secundario, paso = 0.45, per = 3.2;
        const av = tau * v;
        for (let m = Math.max(0, Math.ceil((av - R.L - 6) / paso)); m <= Math.floor(av / paso); m++) {
          const te = m * paso / v;
          if (fr(te / per) > 0.4) continue;
          if (hz(m, 81) >= intensidad(Q, "secundario", Q.tS.secundario + 1.5 + te) * dens("secundario") + 0.15) continue;
          const s = av - m * paso;
          if (s < 0) continue;
          if (s <= R.L) {
            const p = R.en(s);
            pon(A, E(p[0] + (hz(m, 82) - 0.5) * 0.25, p[1] + (hz(m, 83) - 0.5) * 0.25, p[2]), col.pardo, 0.55 * M, 0.98 * Math.min(1, s / 0.8), 0, 1.1);
          } else {                                              // cae al canal de reparto y se reparte hacia los tanques
            const q = (s - R.L) / 6, p = rutas.reparto.en(q * rutas.reparto.L);
            pon(A, E(p[0], p[1] + (hz(m, 84) - 0.5) * 0.8, p[2]), col.pardo, 0.55 * M, 0.9 * (1 - q), 0);
          }
        }
      }

      // ---- salida: el agua más clara corre por el tubo, cae al río y abre un anillo pálido
      correr("salida", "salida", 3.2 * Q.vel.salida, 0.45, 0.42, Q.cClara, 90, 0.95, 0);
      emitir("salida", 0.025, 0.7, 91, (m, u) => {
        pon(A, E(-4 + 3.2 * u + (hz(m, 1) - 0.5) * 0.3, SAL_V + (hz(m, 2) - 0.5) * 0.7, 1.2 - (1.2 - H.rio) * u * u), Q.cClara, 0.36 * M, 0.95, 0, 1.05);
      });
      emitir("salida", 0.7, 3.2, 92, (m, u) => {
        const rr = 0.8 + 6.5 * u;
        pon(A, E(0.6, SAL_V, H.rio), Q.cClara, 2 * rr * M, 0.6 * (1 - u), 3);
      });

      // ---- la unidad de la fase, en el acento
      for (const f in Q.anillos) {
        const a = resalte(Q, f, t), R = Q.anillos[f];
        R.m.visible = a > 0.01; R.mat.uniforms.uA.value = a * (0.72 + 0.28 * Math.sin(t * 4));
      }
    }
    for (const N of [A, B]) {
      N.g.setDrawRange(0, N.n);
      N.g.attributes.position.needsUpdate = true; N.g.attributes.aC.needsUpdate = true; N.g.attributes.aD.needsUpdate = true;
    }
  }

  MAQ.EVENTOS.tratar = {
    orden: 6,
    armar(ctx, lista) { return preparar(ctx, lista); },
    aplicar() {},
    en(t, st, ctx) { if (st) pintar(t, st, ctx); },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
