// Evento «embalsar» (ficha: embalsar.json; reglas: scripts/maqueta_tipos/embalsar.py): sobre la pieza de un embalse
// (`embalsecanon`, o el embalse de una `hidroelectrica`), el agua por FASES que siguen la voz:
//  · captar: vetas claras corren por la superficie hacia la bocatoma y se hunden por ella en un remolino;
//  · valle: el agua se aclara y deja ver el fondo (el valle viejo: su relieve, el río con sus meandros, las terrazas) y
//    luego se vuelve a cerrar; sobrio: sin casas, personas ni fuego;
//  · brillo: la superficie se enciende en el acento (gancho y cierre) y queda con un rescoldo;
//  · desfogar: las compuertas sueltan un chorro genérico que cae al río de abajo con espuma (solo con el embalse lleno;
//    nunca como lo que mueve la planta).
// Es una lámina sobre el agua (a la altura del `lev` de «<pieza>.agua»; el relieve que sobresale la tapa) armada con lo que
// la pieza publica, y le dice a la pieza su fase por el canal oficial ctx.fase(pieza, fase, 0–1). Lo cumplido se queda y
// sigue en movimiento (menos el valle, que se cierra). Ilustrativo: no mide caudal ni nivel. Seek puro: todo sale de t.
(function (MAQ) {
  const FASES = ["captar", "valle", "brillo", "desfogar"];
  const PRE = 0.3;           // con el evento en t ≤ 0.1 (gancho): avance que ya lleva en el cuadro cero (fracción de dur)
  const NG = 150;            // la rejilla de la lámina (NG × NG celdas)
  const V_VETA = 16;         // m de maqueta por segundo con vel = 1 (didáctico)
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const HASH = "float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }" +
    "float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }" +
    "float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }";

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

  // distancia de (x, y) a una polilínea 2D
  function distPoli(x, y, P) {
    let d = Infinity;
    for (let k = 1; k < P.length; k++) {
      const ax = P[k - 1][0], ay = P[k - 1][1], bx = P[k][0] - ax, by = P[k][1] - ay;
      const l2 = bx * bx + by * by || 1e-9, f = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / l2));
      const dx = x - ax - bx * f, dy = y - ay - by * f;
      d = Math.min(d, dx * dx + dy * dy);
    }
    return Math.sqrt(d);
  }

  // un río con meandros de A a B (puntos 2D): seno de varios armónicos, fijo por la semilla
  function meandro(A, B, amp, ondas, ph, n) {
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, out = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n, env = Math.sin(Math.PI * s) * 0.85 + 0.15;
      const o = amp * env * (Math.sin(2 * Math.PI * ondas * s + ph) + 0.35 * Math.sin(2 * Math.PI * ondas * 2.1 * s + ph * 1.7));
      out.push([A[0] + dx * s + nx * o, A[1] + dy * s + ny * o]);
    }
    return out;
  }

  MAQ.EVENTOS.embalsar = {
    orden: 64,
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, scene, metros, hash } = ctx;
      const noche = !!ES.noche;
      const C = (k, f) => (COL[k] ? lin(COL[k]) : f.clone());
      const cAgua = tonos.agua.clone().lerp(C("costa", tonos.agua), 0.2);
      const cClaro = cAgua.clone().lerp(tonos.arena || cAgua, 0.5).multiplyScalar(noche ? 1.6 : 1.3);
      const cFondo = (tonos.arena || tonos.suelo).clone().lerp(tonos.suelo, 0.35);
      const cVerde = (tonos.verde || tonos.suelo).clone();
      const cRio = cAgua.clone().lerp(C("costa", cAgua), 0.35).multiplyScalar(noche ? 1.25 : 0.95);
      const cAcento = tonos.acento.clone().multiplyScalar(noche ? 1.35 : 1.1);
      const items = {};
      lista.forEach((e) => {
        const k = e.pieza;
        if (!items[k]) items[k] = { e, eventos: [], W: {} };
        const it = items[k];
        it.eventos.push(e);
        const t0 = e.t - (e.t <= 0.1 ? PRE * e.dur : 0), d = Math.max(0.3, e.dur || 0);
        (it.W[e.fase] = it.W[e.fase] || []).push([t0, t0 + d]);
        it.vel = Math.max(it.vel || 0, e.vel || 1);
      });
      for (const k in items) {
        const it = items[k], e = it.e, K = e.tamano || 1, M = metros(1);
        const L = e.lugares || {};
        const base = (x, y) => (ctx.suelo ? ctx.suelo(x, y) : ctx.altura(x, y));
        const Ag = L.agua;
        const nivel = Ag.lev ? (e.lev_sobre === "altura" ? ctx.altura(Ag.x, Ag.y) : base(Ag.x, Ag.y)) + Ag.lev * M : ctx.altura(Ag.x, Ag.y) + 0.5 * M;
        it.propias = e.propias || [];   // lo que la pieza ya dibuja con sus parámetros (embalsecanon: valle y desfogue)
        const yS = nivel + 0.25 * M;                      // la lámina, apenas sobre el agua
        const cort = L.cortina || L.compuertas || null;
        let dir = null;
        if (cort) { const dx = cort.x - Ag.x, dy = cort.y - Ag.y, l = Math.hypot(dx, dy) || 1; dir = [dx / l, dy / l]; }
        // ---- el radio de la lámina: hasta lo más lejano que publica la pieza (sin el río de abajo)
        let R = 60 * K * M;
        for (const n in L) if (n !== "rio-abajo" && n !== "garganta") R = Math.max(R, 1.35 * Math.hypot(L[n].x - Ag.x, L[n].y - Ag.y));
        R = Math.min(R, 2400 * M);
        const x0 = Ag.x - R, y0 = Ag.y - R, paso = 2 * R / NG, N1 = NG + 1;
        // ---- el agua: celdas con fondo bajo el nivel, conectadas con «agua» y del lado del embalse de la cortina
        const prof = new Float32Array(N1 * N1), pz = new Float32Array(N1 * N1), ok = new Uint8Array(N1 * N1);
        const XY = (i, j) => [x0 + i * paso, y0 + j * paso];
        for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) {
          const [x, y] = XY(i, j), q = j * N1 + i, h = ctx.altura(x, y);
          prof[q] = nivel - h; pz[q] = h - base(x, y);
          let dentro = prof[q] > -0.6 * M && Math.hypot(x - Ag.x, y - Ag.y) < R;
          if (dentro && dir) dentro = (x - cort.x) * dir[0] + (y - cort.y) * dir[1] < 2 * M;
          ok[q] = dentro ? 1 : 0;
        }
        // si el agua está en un relieve de pieza (el fondo sobre el suelo del mundo), no se sale de él
        let si = Math.round((Ag.x - x0) / paso), sj = Math.round((Ag.y - y0) / paso), sq = sj * N1 + si;
        if (!ok[sq]) {   // la semilla: la celda con agua más cercana a «agua»
          let mejor = Infinity;
          for (let q = 0; q < ok.length; q++) if (ok[q]) { const i = q % N1, j = (q / N1) | 0, d2 = (i - si) ** 2 + (j - sj) ** 2; if (d2 < mejor) { mejor = d2; sq = q; } }
        }
        const enPieza = pz[sq] > 0.2 * M;
        if (enPieza) for (let q = 0; q < ok.length; q++) if (pz[q] <= 0.05 * M) ok[q] = 0;
        const lago = new Uint8Array(N1 * N1);
        if (ok[sq]) {
          const pila = [sq]; lago[sq] = 1;
          while (pila.length) {
            const q = pila.pop(), i = q % N1, j = (q / N1) | 0;
            const vec = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]];
            for (const [a, b] of vec) if (a >= 0 && b >= 0 && a < N1 && b < N1) { const r = b * N1 + a; if (ok[r] && !lago[r]) { lago[r] = 1; pila.push(r); } }
          }
        }
        // distancia a la orilla (en celdas): da hondura al fondo aunque la pieza dibuje el agua como una tapa plana
        const dOr = new Float32Array(N1 * N1);
        for (let q = 0; q < dOr.length; q++) dOr[q] = lago[q] ? 1e6 : 0;
        for (let pasada = 0; pasada < 2; pasada++) {
          const ini = pasada ? N1 * N1 - 1 : 0, fin = pasada ? -1 : N1 * N1, d = pasada ? -1 : 1;
          for (let q = ini; q !== fin; q += d) {
            if (!lago[q]) continue;
            const i = q % N1, j = (q / N1) | 0, v = [];
            if (pasada === 0) { if (i > 0) v.push(dOr[q - 1] + 1); if (j > 0) v.push(dOr[q - N1] + 1); if (i > 0 && j > 0) v.push(dOr[q - N1 - 1] + 1.414); if (i < NG && j > 0) v.push(dOr[q - N1 + 1] + 1.414); }
            else { if (i < NG) v.push(dOr[q + 1] + 1); if (j < NG) v.push(dOr[q + N1] + 1); if (i < NG && j < NG) v.push(dOr[q + N1 + 1] + 1.414); if (i > 0 && j < NG) v.push(dOr[q + N1 - 1] + 1.414); }
            if (v.length) dOr[q] = Math.min(dOr[q], ...v);
          }
        }
        // ---- el valle viejo: el río con meandros desde lo más alto del embalse hasta la cortina, y los brazos que llegan
        const Bk = L.cortina ? [L.cortina.x, L.cortina.y] : (L.bocatoma ? [L.bocatoma.x, L.bocatoma.y] : [Ag.x, Ag.y]);
        const brazos = ["brazo-a", "brazo-b", "brazo-c"].filter((n) => L[n]).map((n) => [L[n].x, L[n].y]);
        const conf = L.valle ? [L.valle.x, L.valle.y] : [Ag.x, Ag.y];
        let lejos;
        if (brazos.length) lejos = brazos.reduce((a, b) => (Math.hypot(b[0] - Bk[0], b[1] - Bk[1]) > Math.hypot(a[0] - Bk[0], a[1] - Bk[1]) ? b : a));
        else lejos = [2 * Ag.x - Bk[0] + (Ag.x - Bk[0]) * 0.2, 2 * Ag.y - Bk[1] + (Ag.y - Bk[1]) * 0.2];
        const ph = 6.28 * hash(Math.round(Ag.x), 71);
        const Lr = Math.hypot(Bk[0] - lejos[0], Bk[1] - lejos[1]) || R;
        const rios = [meandro(lejos, conf, 0.07 * Lr, 2.5, ph, 90).concat(meandro(conf, Bk, 0.06 * Lr, 2, ph + 1.3, 70).slice(1))];
        brazos.forEach((b, i) => { if (b !== lejos) rios.push(meandro(b, conf, 0.05 * Math.hypot(b[0] - conf[0], b[1] - conf[1]), 1.5, ph + 2 + i, 50)); });
        const wR = Math.max(2.5 * M, 0.012 * Lr);         // medio ancho del río viejo
        // ---- la lámina: posición a la altura del agua; atributos: máscara, distancia al río, profundidad y sombra del fondo
        const pos = new Float32Array(N1 * N1 * 3), aK = new Float32Array(N1 * N1), aD = new Float32Array(N1 * N1);
        const aH = new Float32Array(N1 * N1), aSh = new Float32Array(N1 * N1);
        const luz = [0.45, 0.8, 0.4], ll = Math.hypot(...luz);
        let hmax = 1e-3;
        for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) {
          const q = j * N1 + i, [x, y] = XY(i, j);
          pos[q * 3] = x; pos[q * 3 + 1] = yS; pos[q * 3 + 2] = -y;
          // la máscara se suaviza con los vecinos (un borde que se funde, no dientes)
          let s = 0, n = 0;
          for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < N1 && jj < N1) { s += lago[jj * N1 + ii]; n++; } }
          const dr = Math.hypot(x - Ag.x, y - Ag.y);
          aK[q] = lago[q] ? (s / n) * Math.min(1, (R - dr) / (0.08 * R)) : 0;
          if (aK[q] <= 0) continue;
          aD[q] = Math.min(...rios.map((P) => distPoli(x, y, P)));
          aH[q] = Math.max(0, prof[q], Math.min(dOr[q], 1e4) * paso * 0.35); hmax = Math.max(hmax, aH[q]);
          const hx = ctx.altura(x + paso, y) - ctx.altura(x - paso, y), hy = ctx.altura(x, y + paso) - ctx.altura(x, y - paso);
          const nx = -hx / (2 * paso), ny = 1, nz = hy / (2 * paso), nl = Math.hypot(nx, ny, nz);
          aSh[q] = 0.55 + 0.6 * Math.max(0, (nx * luz[0] + ny * luz[1] + nz * luz[2]) / (nl * ll));
        }
        const idx = [];
        for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) {
          const a = j * N1 + i, b = a + 1, c = a + N1, d = c + 1;
          if (aK[a] + aK[b] + aK[c] + aK[d] <= 0) continue;
          idx.push(a, b, c, b, d, c);   // hacia arriba (y): de frente desde el cielo
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        g.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
        g.setAttribute("aD", new THREE.BufferAttribute(aD, 1));
        g.setAttribute("aH", new THREE.BufferAttribute(aH, 1));
        g.setAttribute("aSh", new THREE.BufferAttribute(aSh, 1));
        g.setIndex(idx);
        const boca = L.bocatoma || Ag;
        const mat = new THREE.ShaderMaterial({
          uniforms: {
            cA: { value: cAgua }, cC: { value: cClaro }, cF: { value: cFondo }, cV: { value: cVerde }, cR: { value: cRio }, cX: { value: cAcento },
            uCap: { value: 0 }, uVal: { value: 0 }, uBri: { value: 0 }, uTe: { value: 0 }, uVel: { value: it.vel },
            uBoca: { value: new THREE.Vector2(boca.x, boca.y) }, uRc: { value: Math.max(40 * M, 0.75 * R) }, uM: { value: M },
            uWr: { value: wR }, uHm: { value: hmax }, uNoche: { value: noche ? 1 : 0 } },
          transparent: true, depthTest: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
          vertexShader: "attribute float aK, aD, aH, aSh; varying float vK, vD, vH, vSh; varying vec2 vP; void main(){ vK = aK; vD = aD; vH = aH; vSh = aSh; vP = vec2(position.x, -position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + HASH + "uniform vec3 cA, cC, cF, cV, cR, cX; uniform float uCap, uVal, uBri, uTe, uVel, uRc, uM, uWr, uHm, uNoche; uniform vec2 uBoca;" +
            " varying float vK, vD, vH, vSh; varying vec2 vP; void main(){ if (vK < 0.01) discard;" +
            " vec3 col = cA; float a = 0.0;" +
            // valle: el fondo como si el agua se volviera clara (relieve con su luz, el río viejo, sus orillas y terrazas)
            " if (uVal > 0.002) {" +
            "  float hond = smoothstep(0.0, uHm, vH); float gr = vn(vP / (9.0 * uM));" +
            "  vec3 fondo = mix(cF * 0.85, cV, 0.3 + 0.3 * gr * (1.0 - smoothstep(uWr * 3.0, uWr * 9.0, vD))) * vSh;" +
            "  float ter = (1.0 - smoothstep(0.0, uWr * 0.35, abs(vD - uWr * 4.0))) * 0.5 + (1.0 - smoothstep(0.0, uWr * 0.35, abs(vD - uWr * 7.5))) * 0.35;" +
            "  fondo = mix(fondo, fondo * 1.22, ter);" +
            "  float orilla = 1.0 - smoothstep(uWr * 1.0, uWr * 1.7, vD); float rio = 1.0 - smoothstep(uWr * 0.55, uWr * 0.95, vD);" +
            "  fondo = mix(fondo, cF * 1.15, orilla * (1.0 - rio));" +
            "  float corr = 0.5 + 0.5 * sin(vP.x / (5.0 * uM) + vP.y / (7.0 * uM) - uTe * 1.6 * uVel);" +
            "  fondo = mix(fondo, cR * (0.92 + 0.12 * corr), rio);" +
            "  fondo *= 0.82 + 0.3 * smoothstep(uWr * 2.0, uWr * 12.0, vD); fondo = mix(fondo, cA, 0.08 + 0.2 * hond);" +
            "  col = fondo; a = uVal * 0.94; }" +
            // captar: vetas que corren hacia la bocatoma (radiales, con un giro) y el remolino donde se hunden
            " if (uCap > 0.002) {" +
            "  vec2 d = vP - uBoca; float r = length(d); float ang = atan(d.y, d.x) + r / uRc * 1.4;" +
            "  float sec = floor(ang / 6.2832 * 26.0); float fa = fract(ang / 6.2832 * 26.0);" +
            "  float raya = 1.0 - smoothstep(0.08, 0.28, abs(fa - 0.5));" +
            "  float lam = 26.0 * uM; float fase = (r + uTe * " + V_VETA.toFixed(1) + " * uM * uVel) / lam + h1(sec) * 7.0;" +
            "  float pul = smoothstep(0.35, 0.75, fract(fase)) * (1.0 - smoothstep(0.75, 0.98, fract(fase)));" +
            "  float alcance = (1.0 - smoothstep(uRc * 0.55, uRc, r)) * smoothstep(3.0 * uM, 9.0 * uM, r) * step(0.3, h1(sec + 17.0));" +
            "  float veta = raya * pul * alcance * uCap;" +
            "  float rem = (1.0 - smoothstep(6.0 * uM, 22.0 * uM, r)) * uCap;" +
            "  float esp = 0.5 + 0.5 * sin(atan(d.y, d.x) * 3.0 + r / (2.2 * uM) + uTe * 4.0 * uVel);" +
            "  col = mix(col, cA * 0.55, rem * 0.55 * (1.0 - esp)); col = mix(col, cC, veta * 0.9 + rem * esp * 0.5);" +
            "  a = max(a, max(veta * 0.85, rem * 0.6)); }" +
            // brillo: la superficie se enciende en el acento (con un rielar que corre)
            " if (uBri > 0.002) {" +
            "  float sh = 0.5 + 0.5 * sin(vP.x / (19.0 * uM) + uTe * 1.1) * sin(vP.y / (27.0 * uM) - uTe * 0.8);" +
            "  float ch = smoothstep(0.82, 0.98, vn(vP / (6.0 * uM) + vec2(uTe * 0.7, -uTe * 0.5)));" +
            "  col = mix(col, cX * (1.0 + 0.5 * ch), uBri * (0.5 + 0.35 * sh)); a = max(a, uBri * (0.45 + 0.3 * sh + 0.25 * ch)); }" +
            " a *= vK; if (a < 0.005) discard; gl_FragColor = vec4(srgb(col), a); }" });
        const lam = new THREE.Mesh(g, mat); lam.frustumCulled = false; lam.renderOrder = 18; scene.add(lam);
        Object.assign(it, { mat, M, K, R, yS, boca, nivel });
        // ---- el chorro del desfogue: de las compuertas a un punto del río de abajo, en arco, con espuma
        const pC = it.propias.includes("desfogar") ? null : (L.compuertas || L.cortina);
        if (pC) {
          let ab = L["rio-abajo"];
          if (!ab && dir) ab = { x: pC.x + dir[0] * 70 * K * M, y: pC.y + dir[1] * 70 * K * M };
          if (ab) {
            const A = [pC.x, base(pC.x, pC.y) + (pC.lev || 0) * M, -pC.y];
            if (!pC.lev) A[1] = Math.max(A[1], nivel - 4 * K * M);
            const f = 0.4, bx = pC.x + (ab.x - pC.x) * f, by = pC.y + (ab.y - pC.y) * f;
            const B = [bx, ctx.altura(bx, by) + 0.6 * M, -by];
            const Cc = [ab.x, ctx.altura(ab.x, ab.y) + 0.5 * M, -ab.y];
            const h = Math.max(4 * M, 0.22 * Math.hypot(B[0] - A[0], B[2] - A[2]));
            const arco = [];
            for (let s = 0; s <= 24; s++) { const u = s / 24; arco.push([A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u + h * 4 * u * (1 - u) * (1 - 0.6 * u), A[2] + (B[2] - A[2]) * u]); }
            const cArco = cadena(arco), cRioAb = cadena([B, [(B[0] + Cc[0]) / 2, Math.max(B[1], Cc[1]) + 0.2 * M, (B[2] + Cc[2]) / 2], Cc]);
            const curva = new THREE.CatmullRomCurve3(arco.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal", 0.3);
            const rT = Math.max(0.9 * M, 1.5 * K * M);
            const gT = new THREE.TubeGeometry(curva, 60, rT, 14, false);
            const mT = new THREE.ShaderMaterial({
              uniforms: { cA: { value: cAgua.clone().multiplyScalar(1.1) }, cB: { value: cClaro }, uHead: { value: 0 }, uAlfa: { value: 0 }, uFase: { value: 0 }, uLm: { value: cArco.L / M } },
              transparent: true, depthWrite: false,
              vertexShader: "varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
              fragmentShader: SRGB + "uniform vec3 cA, cB; uniform float uHead, uAlfa, uFase, uLm; varying vec2 vUv; varying vec3 vN; void main(){" +
                " if (vUv.x > uHead || uAlfa < 0.01) discard;" +
                " float s = vUv.x * uLm; float banda = smoothstep(0.45, 1.0, sin((s / 6.0 - uFase) * 6.2832 + vUv.y * 12.566) * 0.5 + 0.5);" +
                " float lado = 0.7 + 0.3 * abs(vN.z);" +
                " vec3 c = mix(cA, cB, 0.45 + 0.5 * banda) * lado; gl_FragColor = vec4(srgb(c), uAlfa * (0.7 + 0.25 * banda)); }" });
            const tubo = new THREE.Mesh(gT, mT); tubo.frustumCulled = false; tubo.renderOrder = 21; scene.add(tubo);
            it.chorro = { cArco, cRioAb, mT, B, rT };
          }
        }
        // ---- los puntos (el remolino de la bocatoma, la espuma del chorro y del río de abajo)
        const NP = 360;
        const pp = new Float32Array(NP * 3), pa = new Float32Array(NP), pc = new Float32Array(NP), ps = new Float32Array(NP);
        const gP = new THREE.BufferGeometry();
        gP.setAttribute("position", new THREE.BufferAttribute(pp, 3));
        gP.setAttribute("aA", new THREE.BufferAttribute(pa, 1));
        gP.setAttribute("aC", new THREE.BufferAttribute(pc, 1));
        gP.setAttribute("aS", new THREE.BufferAttribute(ps, 1));
        const matP = new THREE.ShaderMaterial({
          uniforms: { c0: { value: cAgua.clone().multiplyScalar(1.2) }, c1: { value: cClaro.clone() }, c2: { value: cAcento.clone() }, uPx: { value: 1 }, uM: { value: M } },
          transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx, uM; attribute float aA, aC, aS; varying float vA, vC; void main(){ vA = aA; vC = aC; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.01 ? clamp(aS * uM * uPx / max(1e-3, -mv.z), 2.0, 34.0) : 0.0; }",
          fragmentShader: SRGB + "uniform vec3 c0, c1, c2; varying float vA, vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = vC < 0.5 ? c0 : (vC < 1.5 ? c1 : c2); float a = vA * (1.0 - smoothstep(0.35, 1.0, r)); if (a < 0.01) discard;" +
            " gl_FragColor = vec4(srgb(c * (1.0 + 0.4 * (1.0 - smoothstep(0.0, 0.5, r)))), a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 22; scene.add(mP);
        Object.assign(it, { NP, pp, pa, pc, ps, gP, matP });
      }
      return { items };
    },
    inicio(t, st) {
      if (!st) return;
      for (const k in st.items) {
        const it = st.items[k], u = it.mat.uniforms;
        u.uCap.value = 0; u.uVal.value = 0; u.uBri.value = 0;
        if (it.chorro) it.chorro.mT.uniforms.uAlfa.value = 0;
        it.pa.fill(0); it.n = 0;
      }
    },
    aplicar(t, e, ctx, st) {
      if (!st) return;
      const it = st.items[e.pieza];
      if (!it || it.eventos[0] !== e) return;     // una pieza se dibuja una vez por cuadro, con las ventanas de todos sus eventos
      const { clamp, suave, hash } = ctx, M = it.M, K = it.K, vel = it.vel;
      // avance de una fase: la ventana más reciente que ya empezó (0 antes de la primera)
      const av = (f) => {
        const ws = it.W[f]; if (!ws) return { p: 0, w: null };
        let w = null; ws.forEach((q) => { if (t >= q[0] && (!w || q[0] > w[0])) w = q; });
        return w ? { p: clamp((t - w[0]) / Math.max(1e-3, w[1] - w[0]), 0, 1), w } : { p: 0, w: null };
      };
      const punto = (x, y, z, a, c, s) => {
        if (it.n >= it.NP || a < 0.01) return;
        const i = it.n++;
        it.pp[i * 3] = x; it.pp[i * 3 + 1] = y; it.pp[i * 3 + 2] = z; it.pa[i] = a; it.pc[i] = c; it.ps[i] = s;
      };
      const u = it.mat.uniforms;
      u.uTe.value = t;
      // ---- captar: entra en 0.6 s y se queda
      const cap = av("captar");
      let kCap = 0;
      if (cap.w) {
        kCap = suave(0, 1, clamp((t - cap.w[0]) / Math.min(1.2, (cap.w[1] - cap.w[0]) * 0.4), 0, 1));
        u.uCap.value = kCap;
        // el remolino: puntos en espiral que bajan y desaparecen en la bocatoma
        const bx = it.boca.x, by = it.boca.y, r0 = 16 * K * M;
        for (let j = 0; j < 70; j++) {
          const per = 2.6 / vel, f = (((t + hash(j, 5) * per) / per) % 1 + 1) % 1;
          const r = r0 * (1 - f) * (0.6 + 0.4 * hash(j, 6)) + 1.2 * M;
          const ang = 6.2832 * hash(j, 7) + f * 9.0;
          const y = it.yS + 0.2 * M - f * f * 5 * M;
          punto(bx + Math.cos(ang) * r, y, -(by + Math.sin(ang) * r), kCap * 0.85 * Math.min(1, f * 6) * (1 - f * 0.5), 1, 1.6);
        }
      }
      // ---- valle: se aclara, se sostiene y se cierra en su ventana
      const va = av("valle");
      let kVal = 0;
      if (va.w && t <= va.w[1]) kVal = suave(0, 0.3, va.p) * (1 - suave(0.78, 1, va.p));
      u.uVal.value = it.propias.includes("valle") ? 0 : kVal;
      // ---- brillo: se enciende y deja un rescoldo
      const br = av("brillo");
      let kBri = 0;
      if (br.w) kBri = t <= br.w[1] ? suave(0, 0.35, br.p) * (1 - 0.6 * suave(0.6, 1, br.p)) : 0.4;
      u.uBri.value = kBri * (0.9 + 0.1 * Math.sin(t * 2.3));
      // ---- desfogar: el chorro crece desde las compuertas y se queda con su espuma
      const de = av("desfogar");
      let kDes = 0;
      if (de.w && it.chorro) {
        const ch = it.chorro, mu = ch.mT.uniforms;
        const p1 = clamp((t - de.w[0]) / Math.min(1.5, (de.w[1] - de.w[0]) * 0.4), 0, 1);
        kDes = suave(0, 1, p1);
        mu.uHead.value = kDes; mu.uAlfa.value = Math.min(1, p1 * 4); mu.uFase.value = t * 2.2 * vel;
        // gotas por el arco
        for (let j = 0; j < 60; j++) {
          const f = (((t * 0.7 * vel + hash(j, 11)) % 1) + 1) % 1;
          if (f > kDes) continue;
          const q = ch.cArco.en(f * ch.cArco.L), o = ch.rT * 1.4;
          punto(q[0] + (hash(j, 12) - 0.5) * o, q[1] + (hash(j, 13) - 0.5) * o, q[2] + (hash(j, 14) - 0.5) * o, 0.8, 1, 1.4);
        }
        // espuma donde cae (fija por tramos de 1/10 s) y la que baja por el río
        if (kDes > 0.95) {
          const z = Math.floor(t * 10);
          for (let j = 0; j < 40; j++) {
            const hx = hash(j, z) - 0.5, hy = hash(j, z + 331) - 0.5, hz = hash(j, z + 662);
            punto(ch.B[0] + hx * 10 * K * M, ch.B[1] + hz * 3 * M, ch.B[2] + hy * 10 * K * M, 0.75, 1, 1.8);
          }
          for (let j = 0; j < 50; j++) {
            const f = (((t * 0.18 * vel + hash(j, 21)) % 1) + 1) % 1, q = ch.cRioAb.en(f * ch.cRioAb.L);
            punto(q[0] + (hash(j, 22) - 0.5) * 5 * K * M, q[1], q[2] + (hash(j, 23) - 0.5) * 5 * K * M, 0.7 * (1 - f * 0.7), 1, 1.5);
          }
        }
      }
      // ---- el canal oficial a la pieza (valle: cuánto se ve el fondo; las demás: cuánto llevan)
      if (ctx.fase) { ctx.fase(e.pieza, "captar", kCap); ctx.fase(e.pieza, "valle", kVal); ctx.fase(e.pieza, "brillo", kBri); ctx.fase(e.pieza, "desfogar", kDes); }
      it.gP.attributes.position.needsUpdate = true; it.gP.attributes.aA.needsUpdate = true;
      it.gP.attributes.aC.needsUpdate = true; it.gP.attributes.aS.needsUpdate = true;
      it.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
