// Evento «cortarcarga» (ficha: cortarcarga.json; reglas: scripts/maqueta_tipos/cortarcarga.py): sobre una pieza
// `circuitosciudad`, la protección abre circuitos por ETAPAS sin que nadie apriete un botón. El plan (qué grupo cae en qué
// paso, lo que ya está a oscuras, cuándo un reconectar toma el mando) viene resuelto del .py; aquí solo se pinta, de t.
// - CADA PASO: un chispazo en el interruptor de cada circuito del paso (en la fila del patio: u = 14, la MISMA cuenta que
//   circuitosciudad.js), con su núcleo, su halo y chispas que caen; en el sector, un anillo que se abre en el suelo; luego
//   el sector parpadea y se apaga (ctx.circuitos[pieza].apagar(g, k): ventanas, farolas y semáforos).
// - EL COLAPSO (`todo`): un fogonazo en los transformadores y en toda la fila, todo lo que queda titila un instante
//   (la frecuencia que cae) y se apaga en cascada, la subestación incluida; los esenciales, según `esenciales`.
// - RECONECTAR: el inverso con chispas más chicas al cerrar: la subestación, los esenciales y luego los circuitos.
// - LAS VENTANAS: malla.apagar del núcleo solo atenúa lo que emite (≈ 0.35, y de noche uBrillo 1.6 lo deja leyéndose
//   prendido); por eso el corte también oscurece de verdad las ventanas de cada grupo apagado: toma la malla de focos de la
//   pieza (la de `aGrupo` con 15 grupos más cerca de su centro), guarda sus colores de origen una vez y en cada cuadro
//   los reescribe como origen × (1 − 0.94 k) del grupo (`inicio` deja todo en 0: lo que se ve sale de t, no del cuadro previo).
// Licencia gráfica (no es el aspecto real de un interruptor). Seek puro: todo sale de t y del plan; el azar es ctx.hash.
// Sin colores escritos (ctx.tonos, ctx.COL). Sin texto ni números.
(function (MAQ) {
  const DUR_PASO = 0.85, FL = 0.55;             // s: un paso entero (lo mismo que cortarcarga.py) y el parpadeo
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  function preparar(ctx, e, ie) {
    const { THREE, tonos, lin, COL, ES, hash, scene, metros } = ctx;
    const noche = !!ES.noche;
    const M = metros(1) * e.tamano, r = e.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
    const hz = (i, k) => hash(i + 7411 * (ie + 1) + e.semilla * 131, k);
    const P3 = (u, v, h) => { const x = e.x + (u * ux - v * uy) * M, y = e.y + (u * uy + v * ux) * M; return [x, ctx.suelo(x, y) + h * M, -y]; };
    const n = e.n, ni = Math.max(1, e.nint);
    const vInt = (i) => -20 + 40 * (ni > 1 ? i / (ni - 1) : 0.5);
    const interruptor = (g) => g === 0 ? null : P3(14, vInt(g <= n ? g - 1 : n + (g - n - 1)), 4.6);
    const centro = (g) => { if (g >= 1 && g <= n) { const s = e.sect[g - 1]; return P3(s[0], s[1], 0.4); } const q = e.ess[g - n - 1]; return q ? P3(q[0], q[1], 0.4) : null; };
    const cLuz = lin(COL.luces || COL.acento), cArco = lin(COL.costa || COL.secundario).lerp(cLuz, 0.45), cAc = tonos.acento.clone();
    // ---- las partículas de todos los pasos: aDat = (t0 absoluto, vida, clase, tamaño m); clase 0 núcleo · 1 halo · 2 chispa · 3 anillo
    const pos = [], vel = [], dat = [];
    const punto = (P, V, t0, vida, clase, tam) => { pos.push(...P); vel.push(...V); dat.push(t0, vida, clase, tam); };
    const chispazo = (P, t0, fuerza, i) => {
      punto(P, [0, 0, 0], t0, 0.42 * fuerza + 0.08, 0, 6.5 * fuerza);
      punto(P, [0, 0, 0], t0, 0.6 * fuerza + 0.1, 1, 26 * fuerza);
      const nc = Math.round(18 * fuerza);
      for (let j = 0; j < nc; j++) {
        const a = 2 * Math.PI * hz(i * 40 + j, 1), up = 0.3 + 0.9 * hz(i * 40 + j, 2), v = (5 + 9 * hz(i * 40 + j, 3)) * fuerza;
        punto(P, [Math.cos(a) * v * M, up * v * M, Math.sin(a) * v * M], t0 + 0.04 * hz(i * 40 + j, 4), 0.35 + 0.4 * hz(i * 40 + j, 5), 2, 0.55);
      }
    };
    let ic = 0;
    for (const p of e.pasos) {
      const ts = e.t + p.f * e.dur, cierra = p.k === "cierra", col = p.k === "colapso", F = cierra ? 0.55 : col ? 1.25 : 1;
      if (col || p.g.includes(0)) {
        for (const [u, v] of [[-10, -7], [-10, 7]]) chispazo(P3(u, v, 7.5), ts, col ? 1.6 : 0.8, ic++);
        if (col) for (let i = 0; i < ni; i++) chispazo(P3(14, vInt(i), 4.6), ts + 0.05 + 0.25 * hz(i, 9), 0.9, ic++);
      }
      for (const g of p.g) {
        const P = interruptor(g), C = centro(g), dl = col ? 0.35 + 0.5 * hz(g, 6) : 0;
        if (P && !col) chispazo(P, ts, F, ic++);
        if (C) punto(C, [0, 0, 0], ts + 0.2 + dl, cierra ? 1.4 : 1.2, 3, g > n ? 70 : 110);
      }
    }
    const N = dat.length / 4, uPx = { value: 1 }, uT = { value: 0 }, uK = { value: 0 };
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("aVel", new THREE.BufferAttribute(new Float32Array(vel), 3));
    g.setAttribute("aDat", new THREE.BufferAttribute(new Float32Array(dat), 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uPx, uT, uK, uM: { value: M }, uNoche: { value: noche ? 1 : 0 }, cLuz: { value: cLuz }, cArco: { value: cArco }, cAc: { value: cAc } },
      transparent: true, depthWrite: false, blending: noche ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: "uniform float uPx, uT, uM; attribute vec3 aVel; attribute vec4 aDat; varying float vC, vF, vA;" +
        " void main(){ float tau = uT - aDat.x, f = tau / aDat.y; vC = aDat.z; vF = f; vA = (tau >= 0.0 && f < 1.0) ? 1.0 : 0.0;" +
        " vec3 p = position + aVel * tau + vec3(0.0, -4.9 * uM * tau * tau, 0.0) * step(1.5, aDat.z) * (1.0 - step(2.5, aDat.z));" +
        " vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;" +
        " float px = aDat.w * uM * uPx / max(1e-3, -mv.z); float lo = aDat.z < 0.5 ? 13.0 : aDat.z < 1.5 ? 34.0 : aDat.z < 2.5 ? 2.2 : 10.0;" +
        " gl_PointSize = vA > 0.0 ? clamp(px * (aDat.z > 2.5 ? 2.0 : 1.0), lo, 900.0) : 0.0; }",
      fragmentShader: sRGB + "uniform vec3 cLuz, cArco, cAc; uniform float uNoche, uT; varying float vC, vF, vA;" +
        " void main(){ if (vA < 0.5) discard; float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a; vec3 c;" +
        " if (vC < 0.5) { float fl = 0.75 + 0.25 * sin(uT * 97.0 + vF * 31.0); a = exp(-r * r * 6.0) * pow(1.0 - vF, 1.4) * fl * 1.6; c = mix(cArco, cLuz * 1.5, 0.55 * exp(-r * r * 20.0)); }" +
        " else if (vC < 1.5) { a = exp(-r * r * 3.5) * pow(1.0 - vF, 2.0) * 0.55; c = mix(cArco, cLuz, 0.4); }" +
        " else if (vC < 2.5) { a = (1.0 - smoothstep(0.4, 1.0, r)) * (1.0 - vF); c = cLuz * (1.0 + 0.3 * (1.0 - vF)); }" +
        " else { float rr = 0.12 + 0.82 * vF, q = (r - rr) / 0.06; a = (exp(-q * q) + 0.18 * (1.0 - smoothstep(0.0, rr, r))) * pow(1.0 - vF, 1.1); c = cAc; }" +
        " a *= (0.85 + 0.15 * uNoche); if (a < 0.01) discard; gl_FragColor = vec4(srgb(c * (1.0 + 0.4 * uNoche)), min(1.0, a)); }",
    });
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 16; pts.visible = false; scene.add(pts);
    return { e, pts, uPx, uT, N, base: new Set(e.base) };
  }

  // cuánto apagado (0–1) lleva un grupo tau segundos después de su paso: parpadea y queda (fijo por hash)
  const parpadeo = (tau, g, hash, clamp) => {
    if (tau <= 0) return 0;
    if (tau >= FL) return 1;
    const x = tau / FL, h = hash(g * 53 + Math.floor(tau * 18), 11);
    return clamp(x * x + (h < 0.45 ? 0.75 : -0.25) * (1 - x) * 0.9, 0, 1);
  };

  function pintar(t, S, ctx) {
    const { e } = S, { hash, clamp } = ctx, C = ctx.circuitos && ctx.circuitos[e.pieza];
    S.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); S.uT.value = t;
    S.pts.visible = S.N > 0 && t >= e.t - 0.05 && t <= e.t + e.dur + 2.5;
    if (!C) return;
    if (e.hasta !== null && e.hasta !== undefined && t >= e.hasta) return;   // un reconectar posterior manda
    const k = {};
    if (e.modo === "reconectar") {
      for (const g of S.base) k[g] = 1;
      for (const p of e.pasos) {
        const ts = e.t + p.f * e.dur;
        for (const g of p.g) k[g] = Math.min(k[g] === undefined ? 1 : k[g], 1 - parpadeo(t - ts - 0.15 - 0.12 * hash(g, 7), g, hash, clamp));
      }
    } else {
      for (const g of S.base) k[g] = 1;
      for (const p of e.pasos) {
        const ts = e.t + p.f * e.dur, col = p.k === "colapso";
        for (const g of p.g) {
          const dl = col ? (g === 0 ? 0.25 : 0.35 + 0.5 * hash(g, 6)) : 0.15 + 0.12 * hash(g, 7);
          let v = parpadeo(t - ts - dl, g, hash, clamp);
          // en el colapso, antes de caer, todo lo que queda titila (la frecuencia que baja)
          if (col && t > ts && t < ts + dl) v = Math.max(v, 0.35 * (0.5 + 0.5 * Math.sin((t - ts) * 38 + g)));
          k[g] = Math.max(k[g] || 0, v);
        }
      }
    }
    const V = S.ven;
    for (const g in k) if (k[g] > 0) { C.apagar(+g, k[g]); if (V && +g < V.k.length) V.k[+g] = Math.max(V.k[+g], k[g]); }
  }

  // la malla de focos (ventanas encendidas) de una circuitosciudad: material con 15 grupos y atributo aGrupo, la más cercana
  function focosDe(ctx, e) {
    const cx = e.x, cz = -e.y;
    let mejor = null, dmin = Infinity;
    ctx.scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.material || !o.material.uniforms) return;
      const A = o.geometry.attributes, U = o.material.uniforms;
      if (!A.aGrupo || !A.color || !U.uApaga || U.uApaga.value.length !== 16) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const c = o.geometry.boundingSphere.center, d = Math.hypot(c.x - cx, c.z - cz);
      if (d < dmin) { dmin = d; mejor = o; }
    });
    if (!mejor) return null;
    const col = mejor.geometry.attributes.color, grp = mejor.geometry.attributes.aGrupo;
    return { col, orig: Float32Array.from(col.array), grp: grp.array, k: new Array(16).fill(0), ult: new Array(16).fill(-1) };
  }
  function oscurecer(V) {
    let cambio = false;
    for (let g = 0; g < V.k.length; g++) if (Math.abs(V.k[g] - V.ult[g]) > 1e-4) { cambio = true; break; }
    if (!cambio) return;
    const a = V.col.array, o = V.orig, gr = V.grp;
    for (let i = 0; i < gr.length; i++) {
      const g = Math.round(gr[i]), f = g > 0 && g < V.k.length ? 1 - 0.94 * V.k[g] : 1;
      a[3 * i] = o[3 * i] * f; a[3 * i + 1] = o[3 * i + 1] * f; a[3 * i + 2] = o[3 * i + 2] * f;
    }
    V.col.needsUpdate = true;
    for (let g = 0; g < V.k.length; g++) V.ult[g] = V.k[g];
  }
  const clave = (e) => [e.t, e.pieza, e.dur, e.modo, e.desde_etapa, e.etapas, e.todo].map(String).join("|");

  MAQ.EVENTOS.cortarcarga = {
    orden: 48,
    armar(ctx, lista) {
      const S = lista.map((e, i) => preparar(ctx, e, i)), ven = {};
      for (const s of S) { const id = s.e.pieza; if (!(id in ven)) ven[id] = focosDe(ctx, s.e); s.ven = ven[id]; }
      return { lista, S, ven };
    },
    inicio(t, st) {
      if (!st) return;
      for (const S of st.S) S.pts.visible = false;
      for (const id in st.ven) if (st.ven[id]) st.ven[id].k.fill(0);
    },
    en(t, st) { if (!st) return; for (const id in st.ven) if (st.ven[id]) oscurecer(st.ven[id]); },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t - 0.05) return;
      let i = st.lista.indexOf(e); if (i < 0) { const k = clave(e); i = st.S.findIndex((S) => clave(S.e) === k); }
      if (i >= 0) pintar(t, st.S[i], ctx);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
