// Evento «focos» (ficha: focos.json; reglas: scripts/maqueta_tipos/focos.py): focos de sismo dentro del corte de una pieza
// `cortecorteza` o `subduccion` (esquema, no a escala). La CANTIDAD es el dato (n = valor / cada, la resuelve focos.py); la
// POSICIÓN es al azar dentro de la zona, con semilla: ningún punto es un sismo real.
// - ENCENDER: los n puntos se reparten en `tandas` a lo largo de `dur`; cada uno nace con un destello corto (núcleo claro,
//   anillo que se abre) y queda brillando en el acento, latiendo apenas (seek puro: todo de t − e.t). Cada tanda escribe
//   un pulso en ctx.fase(pieza, "titilar") (las ventanas del pueblo de la pieza titilan si la pieza lo lee) y, si la pieza
//   publica MAQ.CORTECORTEZA.piezas[id].titilar(k), la llama.
// - ATENUAR: no dibuja; los focos que un `encender` anterior de la misma pieza y zona dejó brillando bajan a un rescoldo
//   gris a lo largo de su `dur` (para pasar la vista a la otra zona).
// - LA ZONA: si la pieza publica MAQ.CORTECORTEZA.piezas[id].zona(nombre, a, b) → [x, y, z] (coordenadas de three, a lo
//   largo y b hacia abajo, 0–1), manda esa. Si no: en una `cortecorteza`, la cuenta de SU bloque (MAQ.CORTECORTEZA: L1, L2,
//   WV, D, TC, TP, techo, tierra; ph y graben de la pieza): corteza = la capa de roca bajo la tierra, del suelo (menos el
//   suelo vegetal) hasta la placa o TC, más ancha bajo el valle y el pueblo; placa = dentro de la losa que se hunde, de la
//   fosa hasta donde sale por el fondo del bloque. En una `subduccion`, la cuenta de subduccion.js. Siempre en la cara
//   del corte (v = −WV), un pelo delante de ella.
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números en el 3D.
(function (MAQ) {
  const L1 = 600, L2 = 1300, WV = 450, D = 600, W0 = 45, DIP = 55, FW = 110, UCOSTA = 170, TC = 150, TP = 90, BEND = 150;
  const UC = (L2 - L1) / 2;
  const techo = (u, ta) => u <= 0 ? W0 + DIP * Math.exp(-(u / FW) * (u / FW)) : W0 + DIP + ta * (u - BEND * (1 - Math.exp(-u / BEND)));
  const liso = (a, b, x) => { if (b <= a) return x >= b ? 1 : 0; const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  // el muestreo de la zona en la cuenta de subduccion: (a, b) 0–1 → [u, z] en la cara del corte
  function zonaPropia(e) {
    const ta = e.ta;
    if (e.zona === "corteza") {
      const u0 = UCOSTA + 40, u1 = L2 - 40;
      return (a, b) => {
        const u = u0 + (u1 - u0) * a, zt = -10, zb = Math.min(zt - 14, -Math.min(0.62 * TC, techo(u, ta) - 16));
        return [u, zt + (zb - zt) * b];
      };
    }
    let u1 = 40; while (u1 < L2 - 30 && techo(u1 + 5, ta) + TP < D - 25) u1 += 5;
    const u0 = 40;
    return (a, b) => { const u = u0 + (u1 - u0) * a; return [u, -techo(u, ta) - 10 - (TP - 20) * b]; };
  }

  // la misma cuenta en el bloque de una cortecorteza (sus constantes y su relieve, publicados en MAQ.CORTECORTEZA)
  function zonaCorteza(e, CC) {
    const ta = e.ta, g = !!e.graben, ph = ((((e.semilla_pieza | 0) || 1) * 0.6180339887) % 1) * 2 * Math.PI, v = -CC.WV;
    const pendC = (u) => (CC.techo(u + 0.5, ta) - CC.techo(u - 0.5, ta));
    const grosor = (u) => CC.TP * Math.hypot(1, pendC(u));
    if (e.zona === "corteza") {
      // bajo la tierra (pasada la costa) y, si hay valle, sobre todo bajo el valle y el pueblo
      const u0 = g ? Math.max(CC.UCOSTA + 12, CC.UG0 - 80) : CC.UCOSTA + 12, u1 = CC.L2 - 14;
      return (a, b) => {
        const u = u0 + (u1 - u0) * a, zt = CC.tierra(u, v, ph, g) - 8;
        const zb = Math.min(zt - 12, -Math.min(CC.techo(u, ta), CC.TC) + 9);
        return [u, zt + (zb - zt) * b];
      };
    }
    let u1 = 0; while (u1 < CC.L2 - 20 && CC.techo(u1 + 4, ta) + grosor(u1 + 4) < CC.D - 14) u1 += 4;
    const u0 = -60;
    return (a, b) => { const u = u0 + (u1 - u0) * a; return [u, -(CC.techo(u, ta) + grosor(u) * (0.2 + 0.6 * b))]; };
  }

  function preparar(ctx, e, ie) {
    const { THREE, tonos, lin, COL, ES, hash, scene, metros } = ctx;
    const noche = !!ES.noche;
    const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
    const K = e.tamano || 1, M = metros(1) * K;
    const r = (e.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
    const y0 = ctx.suelo(e.x, e.y) - 0.8 * M;
    const CC = e.tipo_pieza === "cortecorteza" && MAQ.CORTECORTEZA && typeof MAQ.CORTECORTEZA.techo === "function" ? MAQ.CORTECORTEZA : null;
    const uc = CC ? CC.UC : UC, dd = CC ? CC.D : D, wv = CC ? CC.WV : WV;
    const E = (u, v, z) => { const x = e.x + ((u - uc) * ux - v * uy) * M, y = e.y + ((u - uc) * uy + v * ux) * M; return [x, y0 + (dd + z) * M, -y]; };
    const hz = (i, k) => hash(i + 7919 * (ie + 1) + (e.semilla || 1) * 211, k);
    const pub = MAQ.CORTECORTEZA && MAQ.CORTECORTEZA.piezas && MAQ.CORTECORTEZA.piezas[e.pieza];
    const zonaPub = pub && typeof pub.zona === "function" ? pub.zona : null;
    const muestra = CC ? zonaCorteza(e, CC) : zonaPropia(e);
    const n = Math.max(0, e.n | 0), NT = Math.max(1, Math.min(10, e.tandas | 0 || 4)), dur = Math.max(0.3, e.dur || 3);
    const paso = dur * 0.9 / NT, tandas = [];
    for (let j = 0; j < NT; j++) tandas.push(j * paso);
    const pos = new Float32Array(n * 3), aF = new Float32Array(n * 3);
    const cols = Math.max(1, Math.ceil(Math.sqrt(n * 3))), rows = Math.max(1, Math.ceil(n / cols)), tot = cols * rows;
    const mcd = (a, b) => b ? mcd(b, a % b) : a, salto = [7, 11, 13, 17, 19, 23, 29].find((q) => mcd(q, tot) === 1) || 1;
    for (let i = 0; i < n; i++) {
      // repartidos en celdas (no se amontonan ni dejan un rincón vacío): una celda salteada y un salto al azar dentro de ella
      const cel = (i * salto) % tot, ci = cel % cols, ri = Math.floor(cel / cols);
      const a = Math.min(0.98, Math.max(0.02, (ci + 0.15 + 0.7 * hz(i, 1)) / cols)), b = Math.min(0.95, Math.max(0.05, (ri + 0.15 + 0.7 * hz(i, 2)) / rows));
      let p;
      if (zonaPub) { const q = zonaPub(e.zona, a, b); p = q && q.length === 3 ? q : null; }
      if (!p) { const [u, z] = muestra(a, b); p = E(u, -wv - 1.6 - 0.8 * hz(i, 3), z); }
      pos.set(p, i * 3);
      const j = i % NT;
      aF[i * 3] = tandas[j] + Math.min(0.45, paso * 0.55) * hz(i, 5);   // cuándo nace (s desde e.t)
      aF[i * 3 + 1] = hz(i, 6);                                           // su fase para latir
      aF[i * 3 + 2] = 0.8 + 0.45 * hz(i, 7);                              // su tamaño
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aF", new THREE.BufferAttribute(aF, 3));
    const cFoco = tonos.acento.clone().lerp(C("luces", "acento"), 0.15), cFlash = C("luces", "acento").lerp(C("texto", "luces"), 0.45);
    const cRes = C("secundario", "texto").lerp(cFoco, 0.25);
    const U = { uT: { value: 0 }, uPx: { value: 1 }, uM: { value: M }, uDim: { value: 0 }, uNoche: { value: noche ? 1 : 0 },
      cA: { value: cFoco }, cB: { value: cFlash }, cR: { value: cRes } };
    const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: true,
      vertexShader: "uniform float uT, uPx, uM; attribute vec3 aF; varying float vF, vE, vS; void main(){ float age = uT - aF.x; vE = age; vS = aF.y;" +
        " float f = age < 0.0 ? 0.0 : exp(-age * 4.2); vF = f; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
        " float s = age < 0.0 ? 0.0 : (17.0 * aF.z) * (1.0 + 2.6 * f) * smoothstep(0.0, 0.05, age); gl_PointSize = age < 0.0 ? 0.0 : clamp(s * uM * uPx / max(1e-3, -mv.z), 4.0, 140.0); }",
      fragmentShader: sRGB + "uniform vec3 cA, cB, cR; uniform float uT, uDim, uNoche; varying float vF, vE, vS; void main(){ if (vE < 0.0) discard;" +
        " float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
        " float k = 1.0 + 2.6 * vF; float rc = r * k;" +
        " float nucleo = exp(-rc * rc * 5.0); float halo = exp(-rc * rc * 1.4) * 0.6;" +
        " float anillo = vF * exp(-pow((r - (1.0 - vF) * 0.9 - 0.08) / 0.07, 2.0)) * 0.9;" +
        " float late = 0.86 + 0.14 * sin(uT * 2.1 + vS * 6.2832);" +
        " float a = (nucleo + halo) * late * (1.0 - 0.6 * uDim) + anillo * (1.0 - uDim); if (a < 0.01) discard;" +
        " vec3 c = mix(cA, cB, clamp(vF * 1.2 + nucleo * 0.35, 0.0, 1.0)); c = mix(c, cR, uDim * 0.85) * (1.0 + 0.3 * uNoche * (1.0 - uDim));" +
        " gl_FragColor = vec4(srgb(c), min(1.0, a)); }" });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false; pts.renderOrder = 16; pts.visible = false; scene.add(pts);
    return { e, pts, U, tandas, pub };
  }

  const clave = (e) => [e.t, e.pieza, e.zona, e.accion, e.dur, e.valor].map(String).join("|");

  MAQ.EVENTOS.focos = {
    orden: 70,
    armar(ctx, lista) {
      const P = lista.map((e, i) => (e.accion || "encender") === "encender" ? preparar(ctx, e, i) : null);
      return { lista, P, atenuar: lista.filter((e) => e.accion === "atenuar") };
    },
    inicio(t, st) { if (!st) return; for (const P of st.P) if (P) P.pts.visible = false; },
    aplicar(t, e, ctx, st) {
      if (!st || t < e.t) return;
      let i = st.lista.indexOf(e); if (i < 0) { const k = clave(e); i = st.lista.findIndex((x) => clave(x) === k); }
      const P = i >= 0 ? st.P[i] : null;
      if (!P) return;                                   // atenuar: lo lee el encender de su pieza y zona
      const tr = t - e.t;
      let dim = 0;
      for (const A of st.atenuar) if (A.pieza === e.pieza && A.zona === e.zona && A.t > e.t) dim = Math.max(dim, liso(A.t, A.t + Math.max(0.2, A.dur || 1), t));
      P.U.uT.value = tr; P.U.uDim.value = dim;
      P.U.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      P.pts.visible = true;
      // el pueblo titila con cada tanda (un pulso corto que se apaga solo)
      if (e.titilar_pueblo !== false) {
        let k = 0;
        for (const s of P.tandas) if (tr >= s) k = Math.max(k, Math.exp(-(tr - s) * 3.2) * liso(0, 0.06, tr - s));
        ctx.fase(e.pieza, "titilar", k);
        if (P.pub && typeof P.pub.titilar === "function") P.pub.titilar(k, t);
      }
      ctx.fase(e.pieza, "focos-" + e.zona, liso(0, Math.max(0.3, e.dur || 3), tr) * (1 - dim));
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
