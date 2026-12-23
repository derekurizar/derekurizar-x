// Evento «pirodrones» (ficha: pirodrones.json): UN ENJAMBRE DE DRONES CON LUZ despega del suelo, sube en `subida_s`
// segundos hasta su altura, forma una figura GENÉRICA en el cielo (estrella, árbol, pollito de puntos, corazón, mundo;
// nunca un logo) y cada dron suelta chispas de su módulo de fuegos (kit «particulas»).
// - De dónde sale: sin `pieza`, de un disco alrededor de `desde` (sueltos, sin filas); con una pieza `campomarteshow`, de
//   su zona de despegue (pon `drones: 0` en la pieza: sus drones posados son otros); con una `plataformapirodrones`, de SUS
//   drones: el evento escribe su fase «despegar» (cada uno sale con el retardo que publica la pieza) y «ceder» (la pieza
//   deja de dibujar los que ya están en el aire y aquí se dibujan).
// - Lo genérico (sin afirmar): la forma del dron, el lugar del módulo (un cartucho bajo el cuerpo), su color de luz, cómo
//   salen (cada uno a su tiempo, nunca en bloque) y la figura, que es solo ilustrativa.
// Seek puro: cada dron sale de su base, de su retardo (ctx.hash) y de cuánto lleva el evento; nada se acumula.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const c01 = (x) => Math.min(1, Math.max(0, x));
  const fr = (x) => x - Math.floor(x);
  const entraSale = (u) => { u = c01(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  const RET = 0.35;                                   // sin plataforma: cuánto de la subida se reparte en retardos

  // ---------- las figuras: partes {pts [[a, b]…] (a −0.5…0.5 a lo ancho, b 0…1 hacia arriba), cerrada, tono L|A|S}
  const circ = (cx, cy, r, a0 = 0, a1 = TAU, n = 40) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; };
  const estrellaPts = (cx, cy, R, r) => { const o = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; o.push([cx + q * Math.cos(a), cy + q * Math.sin(a)]); } return o; };
  const FIGURAS = {
    estrella: () => [{ pts: estrellaPts(0, 0.5, 0.5, 0.2), cerrada: true, tono: "L" }, { pts: estrellaPts(0, 0.5, 0.26, 0.1), cerrada: true, tono: "A" }],
    arbol: () => {
      const der = [[0, 0.9], [0.17, 0.68], [0.09, 0.68], [0.3, 0.43], [0.19, 0.43], [0.42, 0.17]];
      const copa = der.concat(der.slice(1).reverse().map(([a, b]) => [-a, b]));
      return [{ pts: copa, cerrada: true, tono: "S" },
        { pts: [[-0.06, 0.17], [-0.06, 0.03], [0.06, 0.03], [0.06, 0.17]], cerrada: false, tono: "A" },
        { pts: estrellaPts(0, 0.95, 0.06, 0.025), cerrada: true, tono: "L" },
        { pts: [[-0.2, 0.3], [0.27, 0.4]], cerrada: false, tono: "L" }, { pts: [[-0.12, 0.55], [0.16, 0.62]], cerrada: false, tono: "L" }];
    },
    pollito: () => [
      { pts: circ(-0.05, 0.4, 0.29), cerrada: true, tono: "L" },
      { pts: circ(0.19, 0.72, 0.16, -2.2, 3.6, 34), cerrada: false, tono: "L" },
      { pts: [[0.34, 0.75], [0.47, 0.71], [0.34, 0.66]], cerrada: true, tono: "A" },
      { pts: circ(0.23, 0.77, 0.03, 0, TAU, 8), cerrada: true, tono: "A" },
      { pts: circ(-0.08, 0.42, 0.15, 3.5, 5.9, 18), cerrada: false, tono: "L" },
      { pts: [[-0.12, 0.11], [-0.12, 0.02], [-0.19, 0.0]], cerrada: false, tono: "A" }, { pts: [[-0.12, 0.02], [-0.05, 0.0]], cerrada: false, tono: "A" },
      { pts: [[0.04, 0.11], [0.04, 0.02], [-0.03, 0.0]], cerrada: false, tono: "A" }, { pts: [[0.04, 0.02], [0.11, 0.0]], cerrada: false, tono: "A" }],
    corazon: () => {
      const f = (k) => { const o = []; for (let i = 0; i <= 60; i++) { const t = TAU * i / 60, x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); o.push([x / 34 * k, 0.55 + y / 34 * k]); } return o; };
      return [{ pts: f(1), cerrada: true, tono: "A" }, { pts: f(0.55), cerrada: true, tono: "L" }];
    },
    // el mundo es un GLOBO de verdad (3D: [a, b, c], c hacia el frente): el contorno de frente (fijo: no gira), el ecuador
    // y los paralelos de ±40° y cuatro medios meridianos (cada 90°, a 45° del frente); así se lee como esfera también con
    // la cámara baja (los paralelos, elipses) y con `girar` los meridianos pasan por delante del contorno
    mundo: () => {
      const R = 0.48, o = [{ pts: circ(0, 0.5, R, 0, TAU, 48).slice(0, 48), cerrada: true, tono: "S", fijo: true }];
      const P = (lat, lon) => [R * Math.cos(lat) * Math.cos(lon), 0.5 + R * Math.sin(lat), R * Math.cos(lat) * Math.sin(lon)];
      for (const g of [0, 40, -40]) { const la = g * Math.PI / 180, e = []; for (let i = 0; i < 48; i++) e.push(P(la, TAU * i / 48)); o.push({ pts: e, cerrada: true, tono: g === 0 ? "A" : "L" }); }
      for (let k = 0; k < 4; k++) { const lo = Math.PI / 4 + k * Math.PI / 2, e = []; for (let i = 0; i <= 24; i++) e.push(P(-1.3 + 2.6 * i / 24, lo)); o.push({ pts: e, cerrada: false, tono: "L" }); }
      return o;
    },
  };
  // N puntos repartidos por largo sobre las partes (≥ 3 por parte)
  function muestrear(partes, N) {
    const dist = (u, w) => Math.hypot(w[0] - u[0], w[1] - u[1], (w[2] || 0) - (u[2] || 0));
    const largo = (p) => { let L = 0; const q = p.cerrada ? p.pts.concat([p.pts[0]]) : p.pts; for (let i = 1; i < q.length; i++) L += dist(q[i - 1], q[i]); return L; };
    const Ls = partes.map(largo), LT = Ls.reduce((a, b) => a + b, 0) || 1;
    const n = Ls.map((L, k) => partes[k].pts.length === 1 ? 1 : Math.max(3, Math.round(N * L / LT)));
    let sobra = n.reduce((a, b) => a + b, 0) - N;
    while (sobra !== 0) { let j = 0; for (let i = 1; i < n.length; i++) if (n[i] > n[j]) j = i; if (sobra > 0 && n[j] <= 3) break; n[j] -= Math.sign(sobra); sobra -= Math.sign(sobra); }
    const out = [];
    partes.forEach((p, k) => {
      const q = p.cerrada ? p.pts.concat([p.pts[0]]) : p.pts, L = Ls[k], m = n[k];
      for (let j = 0; j < m; j++) {
        if (p.pts.length === 1) { out.push({ a: p.pts[0][0], b: p.pts[0][1], c: p.pts[0][2] || 0, tono: p.tono, fijo: !!p.fijo }); continue; }
        let s = p.cerrada ? L * (j + 0.5) / m : (m > 1 ? L * j / (m - 1) : 0);
        for (let i = 1; i < q.length; i++) {
          const d = dist(q[i - 1], q[i]), c0 = q[i - 1][2] || 0, c1 = q[i][2] || 0;
          if (s <= d + 1e-9 || i === q.length - 1) { const a = d ? Math.min(1, s / d) : 0; out.push({ a: q[i - 1][0] + (q[i][0] - q[i - 1][0]) * a, b: q[i - 1][1] + (q[i][1] - q[i - 1][1]) * a, c: c0 + (c1 - c0) * a, tono: p.tono, fijo: !!p.fijo }); break; }
          s -= d;
        }
      }
    });
    while (out.length < N) out.push(out[out.length % Math.max(1, out.length)] || { a: 0, b: 0.5, c: 0, tono: "L" });
    return out.slice(0, N);
  }

  MAQ.PIRODRONES = { FIGURAS, muestrear, piezas: {} };

  MAQ.EVENTOS.pirodrones = {
    orden: 47,
    armar(ctx, lista) {
      const { THREE, malla, tonos, lin, COL, ES, scene, sombra, hash, clamp } = ctx;
      const M = ctx.metros(1), noche = !!ES.noche, oscuro = ES.modo === 1;
      const cCuerpo = tonos.linea.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(oscuro ? 1.25 : 0.85);
      const cBrazo = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.2 : 0.8);
      const cAspa = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.8);
      const cModulo = tonos.mal.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscuro ? 1.1 : 0.85);
      const cLed = lin(COL.luces);
      const TONO = { L: lin(COL.luces), A: tonos.acento.clone(), S: tonos.secundario.clone() };

      return lista.map((e, ie) => {
        const N0 = clamp(e.cuantos | 0 || 300, 1, 400), td = +e.tamano_dron || 1;
        const semilla = (e.semilla | 0) || 1, hz = (i, k) => hash(i + semilla * 977, k);
        // ---- las bases en el suelo (x, y en unidades de la escena)
        const pid = e.pieza, PP = pid && MAQ.PLATAFORMAPIRODRONES && MAQ.PLATAFORMAPIRODRONES.piezas[pid];
        const PC = pid && !PP && MAQ.CAMPOMARTESHOW && MAQ.CAMPOMARTESHOW.piezas[pid];
        const N = PP ? PP.n : N0;
        const cx = e.desde ? e.desde[0] : 0, cy = e.desde ? e.desde[1] : 0;
        const base = [];
        if (PP) for (let i = 0; i < N; i++) base.push(PP.base(i));
        else if (PC) {
          const D = MAQ.CAMPOMARTESHOW.DESP, uc = (D.u0 + D.u1) / 2, vc = (D.v0 + D.v1) / 2, ru = (D.u1 - D.u0) / 2 - 1.5, rv = (D.v1 - D.v0) / 2 - 1.5;
          for (let i = 0; i < N; i++) { const r = Math.sqrt((i + 0.5) / N), a = i * 2.39996 + 0.5 * (hz(i, 1) - 0.5); base.push(PC.W2(uc + ru * r * Math.cos(a), vc + rv * r * Math.sin(a))); }
        } else {
          const R = (+e.radio_m > 0 ? +e.radio_m : Math.sqrt(N * 2.6 * td * td / Math.PI)) * M;
          for (let i = 0; i < N; i++) { const r = R * Math.sqrt((i + 0.5) / N), a = i * 2.39996 + 0.5 * (hz(i, 1) - 0.5); base.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
        }
        let gx = 0, gy = 0, RG = 0;
        for (const [x, y] of base) { gx += x / N; gy += y / N; }
        for (const [x, y] of base) RG = Math.max(RG, Math.hypot(x - gx, y - gy));
        // ---- hacia dónde mira la figura: el parámetro; si no, al público de la pieza; si no, al sur
        let rumbo = 270;
        if (e.rumbo !== undefined && e.rumbo !== null) rumbo = +e.rumbo;
        else if (PC) { const [px, py] = PC.W2(-4, 0); rumbo = Math.atan2(py - cy, px - cx) * 180 / Math.PI; }
        else if (PP) { const pz = (ctx.M.piezas || []).find((q) => q.id === pid); rumbo = (pz ? +pz.rumbo || 0 : 0) + 180; }   // hacia la mesa: la cámara de la pieza (azimut = rumbo − 90) la ve de frente
        const R0 = rumbo * Math.PI / 180, der = [-Math.sin(R0), Math.cos(R0)], fren = [Math.cos(R0), Math.sin(R0)];
        // ---- la figura: arriba en alto_m, del ancho ancho_m
        const alto = Math.max(15, +e.alto_m || 190);
        let ancho = Math.max(10, +e.ancho_m || 110);
        if (alto - ancho < 18) ancho = Math.max(8, alto - 18);
        const fondo = alto - ancho;
        const fig = e.figura && e.figura !== "ninguna" && FIGURAS[e.figura] ? muestrear(FIGURAS[e.figura](), N) : null;
        // la nube (donde terminan de subir): la base abierta a lo ancho, entre el fondo y la cima de la figura
        const abre = Math.max(1, 0.32 * ancho * M / Math.max(1e-3, RG));
        const nube = base.map(([x, y], i) => ({ x: cx + (x - gx) * abre, y: cy + (y - gy) * abre, h: fondo + (0.2 + 0.6 * hz(i, 2)) * ancho }));
        // emparejar: el k-ésimo por la izquierda en el suelo va al k-ésimo por la izquierda de la figura
        const dest = new Array(N);
        if (fig) {
          const oG = base.map((p, i) => i).sort((a, b) => ((base[a][0] - gx) * der[0] + (base[a][1] - gy) * der[1]) - ((base[b][0] - gx) * der[0] + (base[b][1] - gy) * der[1]));
          const oF = fig.map((p, i) => i).sort((a, b) => fig[a].a - fig[b].a || fig[a].b - fig[b].b);
          for (let k = 0; k < N; k++) { const f = fig[oF[k]]; dest[oG[k]] = { fa: f.fijo ? undefined : f.a, fc: f.c || 0, x: cx + (f.a * der[0] + (f.c || 0) * fren[0]) * ancho * M, y: cy + (f.a * der[1] + (f.c || 0) * fren[1]) * ancho * M, h: fondo + f.b * ancho, tono: f.tono }; }
        } else for (let i = 0; i < N; i++) dest[i] = { x: nube[i].x, y: nube[i].y, h: nube[i].h, tono: "L" };
        const suelo = base.map(([x, y]) => (ctx.suelo || ((a, b) => ctx.V3(a, b, 0).y))(x, y));

        // ---- la plantilla del dron (metros × td; x adelante, y arriba, z a un lado): cuerpo octagonal con tapa, brazos en X,
        //      motores, dos aspas por motor que giran, patas, el cartucho de fuegos (genérico) y la luz de abajo
        const acc = malla.nueva(), hub = [], HUBS = [];
        const cara = (P, col, ref) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0] * td, v[1] * td, v[2] * td); acc.col.push(col.r * l, col.g * l, col.b * l); hub.push(0); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const prisma = (x, z, y0, y1, r, seg, col, rot = 0) => {
          for (let i = 0; i < seg; i++) {
            const a0 = rot + TAU * i / seg, a1 = rot + TAU * (i + 1) / seg, am = (a0 + a1) / 2;
            const P0 = [x + r * Math.cos(a0), z + r * Math.sin(a0)], P1 = [x + r * Math.cos(a1), z + r * Math.sin(a1)];
            cara([[P0[0], y0, P0[1]], [P1[0], y0, P1[1]], [P1[0], y1, P1[1]], [P0[0], y1, P0[1]]], col, [Math.cos(am), 0, Math.sin(am)]);
            cara([[x, y1, z], [P0[0], y1, P0[1]], [P1[0], y1, P1[1]], [x, y1, z]], col.clone().multiplyScalar(1.08), [0, 1, 0]);
            cara([[x, y0, z], [P0[0], y0, P0[1]], [P1[0], y0, P1[1]], [x, y0, z]], col.clone().multiplyScalar(0.8), [0, -1, 0]);
          }
        };
        const caja = (x0, x1, y0, y1, z0, z1, col) => {
          cara([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], col, [0, 1, 0]);
          cara([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], col, [0, -1, 0]);
          cara([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], col, [1, 0, 0]);
          cara([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], col, [-1, 0, 0]);
          cara([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], col, [0, 0, 1]);
          cara([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], col, [0, 0, -1]);
        };
        prisma(0, 0, 0.1, 0.17, 0.12, 8, cCuerpo, Math.PI / 8);
        prisma(0, 0, 0.17, 0.2, 0.08, 8, cCuerpo.clone().lerp(tonos.muro, 0.3), Math.PI / 8);
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const hx = 0.26 * sx, hzz = 0.26 * sz;
          // el brazo: una barra de la tapa al motor
          const L = Math.hypot(hx, hzz), ux = hx / L, uz = hzz / L, w = 0.018;
          cara([[ux * 0.08 - uz * w, 0.16, uz * 0.08 + ux * w], [hx - uz * w, 0.16, hzz + ux * w], [hx + uz * w, 0.16, hzz - ux * w], [ux * 0.08 + uz * w, 0.16, uz * 0.08 - ux * w]], cBrazo, [0, 1, 0]);
          cara([[ux * 0.08 - uz * w, 0.13, uz * 0.08 + ux * w], [hx - uz * w, 0.13, hzz + ux * w], [hx - uz * w, 0.16, hzz + ux * w], [ux * 0.08 - uz * w, 0.16, uz * 0.08 + ux * w]], cBrazo, [-uz, 0, ux]);
          cara([[ux * 0.08 + uz * w, 0.13, uz * 0.08 - ux * w], [hx + uz * w, 0.13, hzz - ux * w], [hx + uz * w, 0.16, hzz - ux * w], [ux * 0.08 + uz * w, 0.16, uz * 0.08 - ux * w]], cBrazo, [uz, 0, -ux]);
          prisma(hx, hzz, 0.12, 0.2, 0.028, 12, cBrazo);
          prisma(hx, hzz, 0.0, 0.13, 0.008, 6, cBrazo);           // la pata
          // las aspas (giran alrededor del motor)
          HUBS.push([hx, hzz, sx * sz > 0 ? 1 : -1]);
          const q = acc.pos.length / 3;
          cara([[hx - 0.12, 0.215, hzz - 0.012], [hx + 0.12, 0.215, hzz - 0.012], [hx + 0.12, 0.215, hzz + 0.012], [hx - 0.12, 0.215, hzz + 0.012]], cAspa, [0, 1, 0]);
          for (let k = q; k < acc.pos.length / 3; k++) hub[k] = HUBS.length;
        }
        // el módulo de fuegos (genérico): un cartucho con su boquilla bajo el cuerpo
        prisma(0.04, 0, 0.02, 0.1, 0.035, 12, cModulo);
        prisma(0.04, 0, -0.01, 0.02, 0.02, 12, cModulo.clone().multiplyScalar(0.6));
        // la luz de abajo
        const qL = acc.pos.length / 3;
        caja(-0.05, 0.05, 0.075, 0.1, -0.05, 0.05, cLed);
        malla.marcarLuz(acc, qL, 1);
        const NV = acc.pos.length / 3, tpl = Float32Array.from(acc.pos), tHub = Uint8Array.from(hub), tCol = Float32Array.from(acc.col), tLuz = Float32Array.from(acc.luz);
        // todos los drones en una malla (posiciones escritas cada cuadro)
        const todos = { pos: new Array(NV * N * 3).fill(0), col: [], idx: [], luz: [] };
        for (let i = 0; i < N; i++) {
          for (let k = 0; k < NV; k++) { todos.col.push(tCol[k * 3], tCol[k * 3 + 1], tCol[k * 3 + 2]); todos.luz.push(tLuz[k]); }
          for (const j of acc.idx) todos.idx.push(i * NV + j);
        }
        const matD = malla.material({ luz: true });
        const mD = malla.poner(todos, matD, 5);
        const gD = mD.geometry, posA = gD.attributes.position.array, colA = gD.attributes.color.array, luzA = gD.attributes.aLuz.array;
        // el resplandor de cada luz (lo que se lee desde lejos): un punto por dron
        const gG = new THREE.BufferGeometry();
        gG.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
        gG.setAttribute("aC", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
        gG.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(N), 1));
        // un PUNTO DE LUZ, no una bola: núcleo chico casi blanco + halo ancho del color que se apaga en campana (aditivo de
        // noche: los halos vecinos se suman y la figura se lee como trazo de luz); de día, un punto suave del color
        const matG = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: (noche ? 10 : 4.5) * td * M }, uMin: { value: noche ? 7.0 : 5.0 }, uDia: { value: noche ? 0 : 1 } },
          transparent: true, depthWrite: false, blending: noche ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: "attribute vec3 aC; attribute float aK; uniform float uPx, uTam, uMin; varying vec3 vC; varying float vK; void main(){ vC = aC; vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK > 0.0 ? max(uMin, uTam * uPx / max(1e-3, -mv.z)) : 0.0; }",
          fragmentShader: `uniform float uDia; varying vec3 vC; varying float vK;
            void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
              float nucleo = exp(-r * r * 60.0), halo = exp(-r * r * 6.5) * (1.0 - r * r);
              float a = vK * mix(nucleo + 0.42 * halo, 1.1 * exp(-r * r * 9.0), uDia); if (a < 0.004) discard;
              vec3 c = mix(mix(vC * 1.15, vec3(1.0), 0.75 * nucleo), mix(vC, vec3(1.0), 0.35 * nucleo), uDia);
              c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, min(1.0, a)); }` });
        const glow = new THREE.Points(gG, matG); glow.frustumCulled = false; glow.renderOrder = 8; scene.add(glow);
        const chispas = e.chispas !== "no" && MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, N * 4, "chispas") : null;
        const polvo = !PP && MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, Math.min(400, N * 2), "polvo") : null;
        const d = base.map((b, i) => ({ s: PP ? PP.retardo(i) : RET * hz(i, 3), giro: hz(i, 4) * TAU, f: hz(i, 5) * TAU, m: 0.3 * hz(i, 6), ch: hz(i, 7) }));
        const s = { e, N, PP, PC, pid, base, suelo, nube, dest, d, td, tpl, tHub, NV, HUBS, posA, colA, luzA, gD, gG, matD, matG, mD, glow, chispas, polvo, TONO, cLed, noche, fig: !!fig, alto, ancho, cx, cy, der, fren, M,
          // el centro de la figura (para encuadrarla entera: mira = `desde`, mira_lev_m = centro.lev)
          centro: { x: cx, y: cy, lev: fondo + 0.5 * ancho, alto_m: ancho } };
        MAQ.PIRODRONES.piezas[ie] = s;
        return s;
      });
    },
    inicio(t, lista) { for (const s of lista) { if (s.chispas) s.chispas.limpiar(); if (s.polvo) s.polvo.limpiar(); } },
    aplicar(t, e, ctx, lista) {
      const s = lista.find((x) => x.e === e) || lista.find((x) => x.e.t === e.t && x.e.dur === e.dur && x.e.desde + "" === e.desde + "");
      if (!s) return;
      const { clamp } = ctx, M = ctx.metros(1);
      const D = Math.max(0.5, +e.dur || 1), tr = t - e.t;
      const F = s.fig ? clamp(+e.forma_s || 4, 0.5, 30) : 0;
      const bajar = clamp(+e.bajar_s || 0, 0, D * 0.5);
      const S = Math.max(0.5, Math.min(+e.subida_s || 45, D - F - bajar));
      const g = c01(tr / S);
      const tb = bajar > 0 ? c01((tr - (D - bajar)) / bajar) : 0;      // 0–1: el regreso
      // la plataforma: la fase manda (su «despegar» va con la subida; «ceder» la deja de dibujar lo que vuela)
      if (s.PP && tr > 0) { ctx.fase(s.pid, "despegar", tb > 0 ? 1 : g); ctx.fase(s.pid, "ceder", 1); }
      const mChisp = e.chispas === "subida" ? "subida" : e.chispas === "no" ? "no" : "figura";
      const { posA, colA, luzA, tpl, tHub, NV, HUBS } = s;
      const gP = s.gG.attributes.position.array, gC = s.gG.attributes.aC.array, gK = s.gG.attributes.aK.array;
      const tonoUni = e.color && e.color !== "figura" ? (e.color === "acento" ? s.TONO.A : e.color === "secundario" ? s.TONO.S : s.TONO.L) : null;
      const kNoche = s.noche ? 1 : 1;
      // girar (°/s): la figura gira despacio sobre su eje vertical (puro de t; con el globo se lee la esfera)
      const gw = +e.girar ? (+e.girar) * Math.max(0, tr - S) * Math.PI / 180 : 0, gc = Math.cos(gw), gs = Math.sin(gw), kA = s.ancho * s.M;
      for (let i = 0; i < s.N; i++) {
        const dd = s.d[i], b = s.base[i], nu = s.nube[i];
        let de = s.dest[i];
        if (gw && de.fa !== undefined) { const ra = de.fa * gc - de.fc * gs, rc = de.fa * gs + de.fc * gc; de = { x: s.cx + (ra * s.der[0] + rc * s.fren[0]) * kA, y: s.cy + (ra * s.der[1] + rc * s.fren[1]) * kA, h: de.h, tono: de.tono }; }
        // la subida de este dron (0–1): con plataforma, la misma que la pieza publica
        const q = s.PP ? s.PP.subida(i, g) : c01((g - dd.s) / (1 - RET));
        const qe = entraSale(q);
        // la figura: cada uno llega con su retardo
        const mf = F ? entraSale(c01((tr - S - dd.m * F) / (F * 0.7))) : 0;
        let x, y, h;                                                   // h en metros sobre el suelo
        const hq = qe * nu.h, ab = entraSale(c01((q - 0.25) / 0.75));
        x = b[0] + (nu.x - b[0]) * ab; y = b[1] + (nu.y - b[1]) * ab; h = hq;
        if (mf > 0) { x += (de.x - nu.x) * mf; y += (de.y - nu.y) * mf; h += (de.h - nu.h) * mf; }
        if (tb > 0) {                                                  // el regreso: de la figura a la nube y de la nube al suelo
          const u1 = entraSale(c01(tb * 2)), u2 = entraSale(c01(tb * 2 - 1));
          const fx = nu.x + (de.x - nu.x) * (1 - u1), fy = nu.y + (de.y - nu.y) * (1 - u1), fh = nu.h + (de.h - nu.h) * (1 - u1);
          x = fx + (b[0] - fx) * u2; y = fy + (b[1] - fy) * u2; h = fh * (1 - u2);
        }
        const enAire = h > 0.15;
        // con plataforma, lo que no ha salido lo dibuja la pieza
        const oculto = s.PP && (tr <= 0 || (q <= 0.02 && tb <= 0));
        const aire = c01(h / 3);
        const mx = 0.25 * aire * Math.sin(t * 0.9 + dd.f) * M, my = 0.25 * aire * Math.cos(t * 0.7 + dd.f * 1.3) * M;
        const X = x + mx, Z = -(y + my), Y = s.suelo[i] + (h + 0.03) * M + 0.15 * aire * Math.sin(t * 1.1 + dd.f) * M;
        const yaw = dd.giro, cy = Math.cos(yaw), sy = Math.sin(yaw);
        const tx = 0.05 * aire * Math.sin(t * 1.5 + dd.f), tz = 0.05 * aire * Math.cos(t * 1.2 + dd.f);
        const gira = tr > 0 && (q > 0 || tb > 0) && tb < 1 ? 1 : 0, th = 70 * t * gira + dd.f;
        const o = i * NV;
        for (let k = 0; k < NV; k++) {
          const a = (o + k) * 3;
          if (oculto) { posA[a] = X; posA[a + 1] = Y - 500 * M; posA[a + 2] = Z; continue; }
          let lx = tpl[k * 3], ly = tpl[k * 3 + 1], lz = tpl[k * 3 + 2];
          const hb = tHub[k];
          if (hb) { const [hx, hzz, dir] = HUBS[hb - 1], c = Math.cos(th * dir), sn = Math.sin(th * dir), rx = lx - hx * s.td, rz = lz - hzz * s.td; lx = hx * s.td + rx * c - rz * sn; lz = hzz * s.td + rx * sn + rz * c; }
          const wx = lx * cy - lz * sy, wz = lx * sy + lz * cy;
          posA[a] = X + wx * M; posA[a + 1] = Y + (ly + wx * tx + wz * tz) * M; posA[a + 2] = Z + wz * M;
        }
        // la luz: encendida desde que despega; en la figura toma su tono
        const tono = tonoUni || (s.fig ? s.TONO[de.tono] || s.TONO.L : s.TONO.L);
        const kf = tb > 0 ? 1 - c01(tb * 2) : mf;
        const cr = s.cLed.r + (tono.r - s.cLed.r) * kf, cg = s.cLed.g + (tono.g - s.cLed.g) * kf, cb = s.cLed.b + (tono.b - s.cLed.b) * kf;
        const brilla = (tr > 0 ? 0.55 + 0.45 * c01(q * 4) : 0.3) * (0.88 + 0.12 * Math.sin(t * 2.3 + dd.f * 3));
        for (let k = 0; k < NV; k++) if (luzA[o + k] > 0) { const a = (o + k) * 3; colA[a] = cr; colA[a + 1] = cg; colA[a + 2] = cb; }
        gP[i * 3] = X; gP[i * 3 + 1] = Y + 0.08 * s.td * M; gP[i * 3 + 2] = Z;
        gC[i * 3] = cr; gC[i * 3 + 1] = cg; gC[i * 3 + 2] = cb;
        gK[i] = oculto ? 0 : brilla * kNoche * (enAire ? 1 : 0.45);
        // el polvo del despegue y las chispas del módulo
        if (s.polvo && q > 0 && q < 0.12 && tb <= 0) s.polvo.rafaga(q * 12, { x: b[0], y: b[1], lev: 0.05, radio_m: 1.2 * s.td, alto_m: 0.5, dur: 1.4, cuantas: 2, semilla: i, k: 0.45 });
        const quiere = mChisp === "subida" ? q > 0.08 && tb <= 0 : mChisp === "figura" ? (s.fig ? mf > 0.98 : q >= 1) && tb <= 0 : false;
        if (s.chispas && quiere && enAire && !oculto) {
          const kI = mChisp === "figura" ? c01((tr - S - F) / 0.8) : c01((q - 0.08) * 6);
          const per = 1.1 + 0.7 * dd.ch, trr = fr(t / per + dd.f) * per;
          s.chispas.rafaga(trr, { x: x + mx, y: y + my, lev: h - 0.4, radio_m: 3.2 * s.td, alto_m: 2.2, dur: per, cuantas: 4, semilla: i * 7 + Math.floor(t / per + dd.f), k: Math.max(0.15, kI) });
        }
      }
    },
    en(t, lista, ctx) {
      for (const s of lista) {
        ctx.malla.encender(s.matD, s.noche ? 1 : 0.35);
        s.matG.uniforms.uPx.value = ctx.cuadro ? ctx.cuadro.pxKm : 1;
        s.gD.attributes.position.needsUpdate = true; s.gD.attributes.color.needsUpdate = true;
        s.gG.attributes.position.needsUpdate = true; s.gG.attributes.aC.needsUpdate = true; s.gG.attributes.aK.needsUpdate = true;
        if (s.chispas) s.chispas.listo();
        if (s.polvo) s.polvo.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
