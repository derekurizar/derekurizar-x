// Evento «semaforosups» (ficha: semaforosups.json; reglas: scripts/maqueta_tipos/semaforosups.py): sobre una pieza
// `circuitosciudad` con semáforos, la ciudad cae (lo pone un `cortarcarga` con `todo`) y los semáforos de la red
// conectada SIGUEN CICLANDO con su respaldo, al mismo brillo y con el mismo ciclo que dibuja la pieza (rojo, ámbar,
// verde; un eje desfasado medio ciclo del otro), hasta `apaga`: ahí se apagan del todo.
// - EL RESPALDO: seis lámparas por cruce (dos cabezas, tres lámparas) en el MISMO punto que las de la pieza; entran cuando
//   el colapso apaga las de la pieza (`colapso` + 0.35 s) o desde `t`, y salen en 0.25 s en `apaga`.
// - EL ATASCO (`atasco`): en cada uno de los cuatro accesos del cruce, `carros` llegan uno tras otro desde el borde del
//   sector, frenan hasta su lugar en una fila arrimada al bordillo (junto al carril por donde la pieza sigue pasando su
//   carro: dos filas lado a lado), se detienen con los pilotos encendidos, DUDAN y avanzan de a poco (cuatro arrimones de
//   0.45 m que corren hacia atrás por la fila) sin entrar nunca al cruce: se amontonan, no chocan (≥ 1.6 m entre carros).
// - LOS AGENTES (`agentes` 0–2): llegan caminando por la banqueta a una esquina libre del cruce y se quedan de pie,
//   mirando al centro. Muñecos genéricos: ningún uniforme ni insignia.
// Seek puro: todo es función de t y del plan resuelto (llegadas y arrimones fijos por ctx.hash). Sin colores escritos
// (ctx.tonos), sin texto ni números.
(function (MAQ) {
  const PER = 16;                                              // el ciclo del semáforo de la pieza (s)
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const FILA = 5.0, SLOT0 = -9.8, PASO = 6.4, BORDE = -46, V0 = 9;   // m: la fila junto al bordillo, el primer lugar, el paso, el borde del sector, m/s al llegar
  const ARR = 0.45, NARR = 4;                                  // los arrimones: m cada uno y cuántos

  function preparar(ctx, e, ie) {
    const { THREE, tonos, ES, hash, scene, metros, clamp } = ctx;
    const noche = !!ES.noche;
    const K = e.tamano, M = metros(1) * K, r = e.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
    const hz = (i, k) => hash(i + 7411 * (ie + 1) + e.semilla * 131, k);
    const W2 = (u, v) => [e.x + (u * ux - v * uy) * M, e.y + (u * uy + v * ux) * M];
    const marco = (cu, cv, ang) => {
      const a = ang + r, ax = Math.cos(a), ay = Math.sin(a), [cx, cy] = W2(cu, cv), y0 = ctx.suelo(cx, cy);
      const F = (s, t, y) => [cx + (ax * s - ay * t) * M, y0 + y * M, -(cy + (ay * s + ax * t) * M)];
      const P2 = (s, t) => [cx + (ax * s - ay * t) * M, cy + (ay * s + ax * t) * M];
      const D2 = (ds, dt) => [ax * ds - ay * dt, ay * ds + ax * dt];
      return { F, P2, D2 };
    };
    const cruces = e.sect.map(([u, v, a]) => marco(u, v, a));

    // ---- EL RESPALDO: las lámparas (las mismas posiciones y el mismo ciclo que circuitosciudad.js)
    const cRojo = tonos.mal.clone(), cAmbar = tonos.medio.clone(), cVerde = tonos.bien.clone();
    const pos = [], col = [], dat = [];
    for (const B of cruces) for (const eje of ["s", "t"]) for (let l = 0; l < 3; l++) {
      const y = 5.0 - l * 0.42, P = eje === "s" ? B.F(-7.7, -2.9, y) : B.F(2.9, 7.1, y), c = [cRojo, cAmbar, cVerde][l];
      pos.push(...P); col.push(c.r, c.g, c.b); dat.push(2 - l, eje === "s" ? 0 : PER / 2);
    }
    const uPx = { value: 1 }, uT = { value: 0 }, uK = { value: 0 };
    let lamp = null;
    if (pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute("aCol", new THREE.BufferAttribute(new Float32Array(col), 3));
      g.setAttribute("aDat", new THREE.BufferAttribute(new Float32Array(dat), 2));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uPx, uT, uK, uTam: { value: 2.6 * M }, uNoche: { value: noche ? 1 : 0 } }, transparent: true, depthWrite: false,
        blending: noche ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: "uniform float uPx, uTam, uT, uK, uNoche; attribute vec3 aCol; attribute vec2 aDat; varying vec3 vC; varying float vA;" +
          " void main(){ float f = mod(uT + aDat.y, " + PER.toFixed(1) + ");" +
          " float on = aDat.x < 0.5 ? step(f, 6.5) : (aDat.x < 1.5 ? step(6.5, f) * step(f, 8.0) : step(8.0, f));" +
          " float v = mix(0.12, 1.0, on) * uK; vC = aCol; vA = v * mix(0.85, 1.0, uNoche);" +
          " vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
          " gl_PointSize = v > 0.01 ? clamp(uTam * uPx / max(1e-3, -mv.z), 2.0, 22.0) * mix(0.75, 1.0, uNoche) : 0.0; }",
        fragmentShader: sRGB + "uniform float uNoche; varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
          " float a = vA * (uNoche > 0.5 ? 0.55 * exp(-r * r * 4.0) + 0.6 * exp(-r * r * 40.0) : smoothstep(1.0, 0.6, r)); if (a < 0.004) discard;" +
          " vec3 c = srgb(vC); gl_FragColor = uNoche > 0.5 ? vec4(c * a, a) : vec4(c, a); }",
      });
      lamp = new THREE.Points(g, mat); lamp.frustumCulled = false; lamp.renderOrder = 9; lamp.visible = false; scene.add(lamp);
    }

    // ---- EL ATASCO: cuatro accesos por cruce, `carros` por acceso; llegadas y arrimones fijos
    const accesos = [];
    if (e.atasco && e.apaga !== null) cruces.forEach((B, ic) => {
      ["s", "t"].forEach((eje) => [-1, 1].forEach((sg) => {
        const a = accesos.length, J = clamp(e.carros | 0, 0, 5), lleg = [], arr = [];
        let tl = e.apaga + 0.6 + 1.6 * hz(a, 2);
        for (let j = 0; j < J; j++) { lleg.push(tl); tl += 2.0 + 1.6 * hz(a * 10 + j, 1); }
        let ta = e.apaga + 3.4 + 1.2 * hz(a, 4);
        for (let m = 0; m < NARR; m++) { arr.push(ta); ta += 2.6 + 1.8 * hz(a * 10 + m, 3); }
        accesos.push({ B, ic, eje, sg, J, lleg, arr });
      }));
    });
    const NC = accesos.reduce((s, q) => s + q.J, 0);
    const flC = NC ? ctx.flota("carro", NC, { tamano: K, orden: 6, semilla: (e.semilla * 7 + ie * 13) % 997 }) : null;

    // ---- LOS AGENTES: de la banqueta a una esquina libre (las que no tienen poste de semáforo)
    const agentes = [];
    if (e.apaga !== null) cruces.forEach((B, ic) => {
      for (let i = 0; i < clamp(e.agentes | 0, 0, 2); i++) {
        const sg = i === 0 ? 1 : -1;
        agentes.push({ B, s0: sg * 19, s1: sg * 6.8, tt: -sg * 6.8, sg, t0: e.apaga + 1.0 + 1.5 * i + 0.8 * hz(ic * 7 + i, 5) });
      }
    });
    const flP = agentes.length ? ctx.flota("persona", agentes.length, { tamano: K, orden: 6, semilla: (e.semilla * 13 + ie * 7) % 991 }) : null;
    return { e, M, K, lamp, uPx, uT, uK, accesos, flC, agentes, flP };
  }

  function pintar(t, S, ctx) {
    const { e } = S, { clamp, suave } = ctx;
    const sv = (x) => suave(0, 1, x);
    // el respaldo: entra cuando el colapso apaga los de la pieza y sale en `apaga`
    if (S.lamp) {
      const t0 = e.colapso !== null && e.colapso !== undefined ? e.colapso + 0.35 : e.t;
      const k = clamp((t - t0) / 0.15, 0, 1) * (e.apaga === null ? 1 : 1 - clamp((t - e.apaga) / 0.25, 0, 1));
      S.uK.value = k; S.uT.value = t; S.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      S.lamp.visible = k > 0.001;
    }
    // el atasco
    if (S.flC) {
      let i = 0;
      for (const A of S.accesos) {
        let delante = null;
        for (let j = 0; j < A.J; j++, i++) {
          // el lugar de este carro en la fila: el primero junto a la raya, los demás detrás; los arrimones corren hacia atrás
          let arrim = 0, mov = false;
          for (const ta of A.arr) { const x = (t - ta - 0.55 * j) / 1.0; arrim += ARR * sv(x); if (x > 0 && x < 1) mov = true; }
          const meta = SLOT0 - j * PASO + arrim, L0 = SLOT0 - j * PASO - BORDE, Ta = 2 * L0 / V0, u = (t - A.lleg[j]) / Ta;
          let q, v;
          if (u <= 0) { q = BORDE; v = 0; }
          else if (u >= 1) { q = meta; v = 0; }
          else { const L = meta - BORDE; q = BORDE + L * (1 - (1 - u) * (1 - u)); v = 2 * L * (1 - u) / Ta; }
          if (delante !== null && q > delante - 6.1) { q = delante - 6.1; v = 0; }
          delante = q;
          const vis = u > 0 ? clamp((q - BORDE) / 6, 0, 1) : 0;
          const [x, y] = A.eje === "s" ? A.B.P2(A.sg * q, -A.sg * FILA) : A.B.P2(A.sg * FILA, A.sg * q);
          const [dx, dy] = A.eje === "s" ? A.B.D2(A.sg, 0) : A.B.D2(0, A.sg);
          const quieto = v < 0.4 && !mov;
          S.flC.poner(i, x, y, dx, dy, vis, quieto && u > 0 ? 1 : 0, quieto ? 0 : Math.max(v, 0.6));
        }
      }
      S.flC.listo();
    }
    // los agentes
    if (S.flP) {
      S.agentes.forEach((g, i) => {
        const W = 1.35, T = Math.abs(g.s1 - g.s0) / W, u = (t - g.t0) / T;
        const k = clamp((t - g.t0) / 0.4, 0, 1);
        const s = u >= 1 ? g.s1 : g.s0 + (g.s1 - g.s0) * clamp(u, 0, 1), anda = u > 0 && u < 1;
        const [x, y] = g.B.P2(s, g.tt), [dx, dy] = anda ? g.B.D2(-g.sg, 0) : g.B.D2(-g.sg * 0.7, g.sg * 0.7);
        S.flP.poner(i, x, y, dx, dy, k, 0, anda ? W * S.K : 0);
      });
      S.flP.listo();
    }
  }
  const clave = (e) => [e.t, e.pieza, e.dur, e.apaga, e.semaforos].map(String).join("|");

  MAQ.EVENTOS.semaforosups = {
    orden: 49,
    armar(ctx, lista) { return { lista, S: lista.map((e, i) => preparar(ctx, e, i)) }; },
    inicio(t, st) { if (!st) return; for (const S of st.S) if (S.lamp) S.lamp.visible = false; },
    aplicar(t, e, ctx, st) {
      if (!st) return;
      let i = st.lista.indexOf(e); if (i < 0) { const k = clave(e); i = st.S.findIndex((S) => clave(S.e) === k); }
      if (i >= 0) pintar(t, st.S[i], ctx);
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
