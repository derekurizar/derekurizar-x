// Evento «restablecer» (ficha: restablecer.json; reglas: scripts/maqueta_tipos/restablecer.py): el regreso de una pieza
// `islasred` por FASES, en un esquema genérico (licencia gráfica). Cada fase sube el estado de las partes de la pieza con
// MAQ.ISLASRED.poner(id, clave, v) (lo publica piezas/islasred.js) y lo que enciende queda encendido:
// - ARRANCAR: el núcleo de la central chica late tres veces cada vez más fuerte, un anillo se abre en el suelo y la central
//   se enciende (ventanas por tandas, ventiladores que giran).
// - ENERGIZAR: un frente de luz (cabeza, halo y estela) recorre las tres fases de su línea hasta la subestación del pueblo;
//   la línea queda encendida, un anillo se abre en el pueblo y el pueblo se prende por tandas.
// - SINCRONIZAR: dos balizas sobre las dos centrales laten a destiempo y se acompasan; dos frentes salen de las puntas del
//   enlace y se encuentran al medio: el enlace se ilumina y un anillo de acento marca la unión.
// - RECERRAR: primero lo esencial (anillo y halo sobre el centro de salud, sus ventanas) y después los circuitos del
//   pueblo de a uno: un destello en la subestación chica y una tanda de casas más.
// - AUXILIAR: un frente va por la línea de la central a hasta la central grande, que late y arranca.
// Con `isla: todas`, las islas en fila (orden lista o azar, ya resuelto en el .py). Los caminos de las fases salen del
// estado que publica la pieza (MAQ.ISLASRED.piezas[id].pulsos: el mismo trazo de sus conductores). Seek puro: todo es
// función de t; sin azar; sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números.
(function (MAQ) {
  const NMAX = 1600;
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  function preparar(ctx, e) {
    const { THREE, tonos, lin, COL, ES, scene } = ctx;
    const noche = !!ES.noche;
    const cLuz = lin(COL.luces || COL.acento), cArco = lin(COL.costa || COL.secundario).lerp(cLuz, 0.5), cAc = tonos.acento.clone();
    const pos = new Float32Array(NMAX * 3), dat = new Float32Array(NMAX * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aDat", new THREE.BufferAttribute(dat, 4));
    const uPx = { value: 1 }, uM = { value: 1 }, uT = { value: 0 };
    // aDat = (alfa, tamaño m, clase, f): clase 0 núcleo · 1 halo · 2 estela · 3 anillo de luz · 4 anillo de acento
    const mat = new THREE.ShaderMaterial({
      uniforms: { uPx, uM, uT, uNoche: { value: noche ? 1 : 0 }, cLuz: { value: cLuz }, cArco: { value: cArco }, cAc: { value: cAc } },
      transparent: true, depthWrite: false, blending: noche ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: "uniform float uPx, uM; attribute vec4 aDat; varying vec4 vD;" +
        " void main(){ vD = aDat; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
        " float px = aDat.y * uM * uPx / max(1e-3, -mv.z); float lo = aDat.z < 0.5 ? 9.0 : aDat.z < 1.5 ? 22.0 : aDat.z < 2.5 ? 2.6 : 12.0;" +
        " gl_PointSize = aDat.x > 0.004 ? clamp(px, lo, 1100.0) : 0.0; }",
      fragmentShader: sRGB + "uniform vec3 cLuz, cArco, cAc; uniform float uNoche, uT; varying vec4 vD;" +
        " void main(){ if (vD.x < 0.004) discard; float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a; vec3 c;" +
        " if (vD.z < 0.5) { a = exp(-r * r * 7.0) * 1.5; c = mix(cArco, cLuz * 1.6, 0.6 * exp(-r * r * 22.0)); }" +
        " else if (vD.z < 1.5) { a = exp(-r * r * 3.2) * 0.6; c = mix(cArco, cLuz, 0.45); }" +
        " else if (vD.z < 2.5) { a = 1.0 - smoothstep(0.35, 1.0, r); c = cLuz * 1.1; }" +
        " else { float rr = 0.1 + 0.86 * vD.w, q = (r - rr) / 0.055; a = exp(-q * q) + 0.14 * (1.0 - smoothstep(0.0, rr, r)); c = vD.z < 3.5 ? mix(cArco, cLuz, 0.6) : cAc; }" +
        " a *= vD.x * (0.8 + 0.2 * uNoche); if (a < 0.01) discard; gl_FragColor = vec4(srgb(c * (1.0 + 0.35 * uNoche)), min(1.0, a)); }",
    });
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 16; pts.visible = false; scene.add(pts);
    return { e, pts, g, pos, dat, uPx, uM, uT };
  }

  function pintar(t, S, ctx) {
    const { e } = S, { clamp, suave } = ctx, R = MAQ.ISLASRED, s = R && R.piezas[e.pieza];
    if (!s) return;
    const M = s.M, dur = Math.max(0.1, e.dur), tl = t - e.t, sit = e.sitios;
    const prender = (k, v) => { if (v > 0) R.poner(e.pieza, k, v); };
    const P3 = (k, h) => { const q = sit[k]; if (!q) return null; return [q[0], ctx.altura(q[0], q[1]) + h * M, -q[1]]; };
    const fases = (key) => s.pulsos.filter((q) => q.key === key);
    const enS = (q, sd) => {
      sd = clamp(sd, 0, q.Lt); let k = 1; while (k < q.S.length - 1 && q.S[k] < sd) k++;
      const A = q.cam[k - 1], B = q.cam[k], w = clamp((sd - q.S[k - 1]) / Math.max(1e-6, q.S[k] - q.S[k - 1]), 0, 1);
      return [A[0] + (B[0] - A[0]) * w, A[1] + (B[1] - A[1]) * w, A[2] + (B[2] - A[2]) * w];
    };
    let n = 0;
    const add = (P, a, tam, clase, f) => {
      if (!P || a <= 0.004 || n >= NMAX) return;
      S.pos[n * 3] = P[0]; S.pos[n * 3 + 1] = P[1]; S.pos[n * 3 + 2] = P[2];
      S.dat[n * 4] = Math.min(1.4, a); S.dat[n * 4 + 1] = tam; S.dat[n * 4 + 2] = clase; S.dat[n * 4 + 3] = f || 0; n++;
    };
    // un anillo que se abre en `vida` segundos desde ts (a la altura del suelo del lugar)
    const anillo = (P, ts, vida, diam, acento, a0) => {
      const x = (tl - ts) / vida; if (x < 0 || x >= 1) return;
      add(P, (a0 || 1) * Math.pow(1 - x, 1.1), diam, acento ? 4 : 3, x);
    };
    const destello = (P, ts, vida, tam) => {
      const x = (tl - ts) / vida; if (x < 0 || x >= 1) return;
      const fl = 0.8 + 0.2 * Math.sin((tl - ts) * 61);
      add(P, fl * Math.pow(1 - x, 1.3), tam, 0, 0); add(P, 0.8 * Math.pow(1 - x, 2), tam * 3.2, 1, 0);
    };
    // un frente de luz por las tres fases de una línea: de sd0 a sd1 (fracciones de largo, 0 = la central de origen)
    const frente = (qs, p, desde, hasta, apaga) => {
      if (p <= 0) return;
      const vis = p < 1 ? 1 : 0;
      qs.forEach((q, iq) => {
        const L = q.Lt, a = desde * L, b = a + (hasta - desde) * L * clamp(p, 0, 1), dir = hasta >= desde ? 1 : -1;
        if (vis) {
          const H = enS(q, b); add(H, 1.0, 6, 0, 0); if (iq === 1) add(H, 0.6, 26, 1, 0);
          for (let j = 1; j <= 12; j++) add(enS(q, b - dir * j * L * 0.007), 0.85 * (1 - j / 13), 3.2, 2, 0);
        }
        // la estela que deja encendido el tramo recorrido, hasta que la línea entera toma la luz
        const nw = 40, wa = 0.5 * (1 - apaga);
        if (wa > 0.01) for (let j = 0; j <= nw; j++) {
          const sd = desde * L + (hasta - desde) * L * j / nw;
          if ((sd - b) * dir > 0) break;
          add(enS(q, sd), wa * (0.6 + 0.4 * Math.sin(j * 1.7 - tl * 9) ** 2), 2.4, 2, 0);
        }
      });
    };
    // el arranque de una central: tres latidos crecientes, el anillo, y la central que toma luz
    const arranque = (key, lugar, h, diam, f0, f1, T0) => {
      const P = P3(lugar, h), G = P3(lugar, 0.6);
      const ft = (x) => T0 + (f0 + (f1 - f0) * x) * TW;
      const latidos = [0.0, 0.2, 0.4];
      latidos.forEach((x, k) => destello(P, ft(x), 0.55, 4 + 3 * k));
      anillo(G, ft(0.0), 1.4, diam * 0.7, false, 0.6);
      anillo(G, ft(0.55), 1.8, diam, false, 0.9);
      const fl = clamp((tl - ft(0.55)) / 0.6, 0, 1), fo = clamp((tl - ft(0.55)) / Math.max(1.2, (f1 - f0) * TW * 0.8), 0, 1);
      if (fl > 0) add(P, 0.7 * suave(0, 1, fl) * (1 - fo), 34, 1, 0);
      prender(key, suave(0.3, 0.85, ((tl - T0) / TW - f0) / (f1 - f0)));
    };

    // las ventanas: una por isla (o por par); igual que restablecer.py
    const grupos = e.fase === "sincronizar" ? e.pares : e.islas;
    const ng = grupos.length, D = ng === 1 ? 1 : 0.6;
    let TW = D * dur;
    grupos.forEach((g, j) => {
      const T0 = (ng > 1 ? j * (1 - D) / (ng - 1) : 0) * dur, f = (tl - T0) / TW;
      if (f < 0) return;
      if (e.fase === "arrancar") {
        arranque("central-" + g, "central-" + g, 15, 200, 0.0, 1.0, T0);
      } else if (e.fase === "energizar") {
        prender("central-" + g, 1);
        const qs = fases("linea-" + g), p = clamp((f - 0.05) / 0.5, 0, 1);
        frente(qs, p, 0, 1, suave(0.55, 0.7, f));
        prender("linea-" + g, suave(0.52, 0.62, f));
        if (qs[1]) destello(qs[1].cam[qs[1].cam.length - 1], T0 + 0.55 * TW, 0.7, 7);
        anillo(P3("pueblo-" + g, 0.6), T0 + 0.57 * TW, 1.8, 280, false, 0.9);
        prender("pueblo-" + g, suave(0.6, 0.97, f));
      } else if (e.fase === "sincronizar") {
        const [a, b] = g, kE = "enlace-" + a + b;
        for (const i of [a, b]) { prender("central-" + i, 1); prender("linea-" + i, 1); prender("pueblo-" + i, 1); }
        // dos balizas que laten a destiempo y se acompasan (la misma frecuencia al final)
        const del = 2.6 * (1 - suave(0.05, 0.45, f)), env = suave(0, 0.06, f) * (1 - suave(0.9, 1.15, f)), w = 2 * Math.PI * 1.5 * (tl - T0);
        const bA = 0.5 + 0.5 * Math.cos(w), bB = 0.5 + 0.5 * Math.cos(w + del);
        const PA = P3("central-" + a, 22), PB = P3("central-" + b, 22);
        add(PA, env * (0.25 + 0.75 * bA * bA), 7, 0, 0); add(PA, env * 0.6 * bA, 30, 1, 0);
        add(PB, env * (0.25 + 0.75 * bB * bB), 7, 0, 0); add(PB, env * 0.6 * bB, 30, 1, 0);
        anillo(P3("central-" + a, 0.6), T0 + 0.45 * TW, 1.4, 150, false, 0.7);
        anillo(P3("central-" + b, 0.6), T0 + 0.45 * TW, 1.4, 150, false, 0.7);
        // el enlace: dos frentes desde las puntas que se encuentran al medio
        const qs = fases(kE), p = clamp((f - 0.45) / 0.3, 0, 1), ap = suave(0.74, 0.86, f);
        frente(qs, p, 0, 0.5, ap); frente(qs, p, 1, 0.5, ap);
        prender(kE, suave(0.73, 0.83, f));
        const PM = qs[1] ? enS(qs[1], qs[1].Lt / 2) : P3(kE, 20), GM = P3(kE, 0.6);
        destello(PM, T0 + 0.75 * TW, 0.9, 9);
        anillo(GM, T0 + 0.75 * TW, 2.0, 380, true, 1.0);
        anillo(GM, T0 + 0.86 * TW, 2.0, 260, true, 0.7);
      } else if (e.fase === "recerrar") {
        prender("central-" + g, 1); prender("linea-" + g, 1);
        const PS = P3("salud-" + g, 9), GS = P3("salud-" + g, 0.6), kP = "pueblo-" + g;
        // lo esencial primero: el halo y el anillo sobre el centro de salud (y sus ventanas: la primera tanda)
        anillo(GS, T0 + 0.04 * TW, 1.6, 120, true, 1.0);
        const h = suave(0.04, 0.16, f) * (1 - 0.6 * suave(0.3, 1.0, f)) * (1 - suave(1.0, 1.0 + 2.0 / TW, f));
        add(PS, 0.55 * h, 30, 1, 0); add(PS, 0.5 * h, 5, 0, 0);
        // después los circuitos, de a uno: un destello en la subestación chica y una tanda más
        const qs = fases("linea-" + g), PZ = qs[1] ? qs[1].cam[qs[1].cam.length - 1] : null, GP = P3(kP, 0.6);
        const pasos = [[0.38, 0.38], [0.58, 0.56], [0.78, 1.0]];
        let v = 0.2 * suave(0.05, 0.2, f), prev = 0.2;
        for (const [fk, vk] of pasos) {
          v += (vk - prev) * suave(fk, fk + 0.06, f); prev = vk;
          destello(PZ, T0 + fk * TW, 0.5, 5);
          anillo(GP, T0 + fk * TW + 0.05, 1.2, 190, false, 0.7);
        }
        prender(kP, v);
      } else if (e.fase === "auxiliar") {
        prender("central-a", 1);
        const qs = fases("linea-grande"), p = clamp((f - 0.05) / 0.42, 0, 1);
        frente(qs, p, 0, 1, suave(0.47, 0.6, f));
        prender("linea-grande", suave(0.45, 0.55, f));
        arranque("central-grande", "central-grande", 26, 340, 0.5, 1.0, T0);
      }
    });
    for (let j = n; j < NMAX; j++) S.dat[j * 4] = 0;
    S.g.attributes.position.needsUpdate = true; S.g.attributes.aDat.needsUpdate = true;
    S.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); S.uM.value = M; S.uT.value = t;
    S.pts.visible = n > 0;
  }
  const clave = (e) => [e.t, e.pieza, e.dur, e.fase, (e.islas || []).join(""), JSON.stringify(e.pares || [])].join("|");

  MAQ.EVENTOS.restablecer = {
    orden: 49,
    armar(ctx, lista) { return { lista, S: lista.map((e) => preparar(ctx, e)) }; },
    inicio(t, st) { if (!st) return; for (const S of st.S) S.pts.visible = false; },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      let i = st.lista.indexOf(e); if (i < 0) { const k = clave(e); i = st.S.findIndex((S) => clave(S.e) === k); }
      if (i >= 0) pintar(t, st.S[i], ctx);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
