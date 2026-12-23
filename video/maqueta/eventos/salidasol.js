// Evento «salidasol» (ficha: salidasol.json): el SOL AL AMANECER sobre un Grupo E (pieza `grupoe`), visto como esquema.
// El disco sale por el horizonte oriental en la dirección que la pieza publica desde su cima: `horizonte-norte` (la línea
// cima → esquina norte de la plataforma), `horizonte-centro` (cima → templo central) o `horizonte-sur` (cima → esquina
// sur). Está lejos, más allá de la selva (`lejania` × la distancia cima → horizonte), así que se ve en la misma dirección
// desde cualquier punto de la plaza, y lo tapan de verdad la plataforma, los templos y el dosel que tiene delante.
//   asomar   el disco sube desde detrás del horizonte en `punto`, achatado y rojizo, y se queda recién salido
//   recorrer asoma en `punto` y su punto de salida se DESLIZA por el arco del horizonte: al norte, pausa (el solsticio),
//            al sur, pausa, y vuelve a `punto`; frena al llegar a cada extremo (como el sol de verdad) y deja un RASTRO
//            tenue del arco recorrido, con un brillo en cada extremo donde se detuvo
//   subir    asoma en `punto` y sigue subiendo: se aclara, se redondea y el resplandor del horizonte se apaga
// Lleva su resplandor: un halo, rayos tenues que giran despacio y una franja de luz sobre el horizonte a su lado. Sin
// fechas, ángulos, marcas ni texto dentro del 3D (el arco es esquemático: los extremos son los de las líneas de la pieza).
// Si varios eventos van sobre la misma pieza, manda el último que ya empezó (el sol no se duplica). Seek puro: el estado
// sale de t (la ruta de `recorrer` es una lista fija de tramos; el rastro, lo recorrido hasta t, se calcula de ella).
// La luz de la escena (de dónde vienen las sombras) es la del mundo: con `hora: "amanecer"` la luz llega rasante del este.
// Sin colores escritos: el disco en `luz`/`luces`, el borde y el resplandor hacia el acento (es el protagonista).
// `horizonte: "plataforma"` (opcional; el defecto "selva" deja el sol de siempre): el sol asoma por el horizonte
// ARTIFICIAL de la lectura clásica (el borde de la plataforma, atribuido a Kováč), justo detrás de ella y delante de la
// selva, así que con la cámara baja del gancho sale ENTRE los templos y la línea lejana del dosel (en 9:16, en el tercio
// medio y no detrás del titular); su tamaño aparente se calcula de la distancia a la cámara de cada cuadro (el mismo
// disco desde lejos o de cerca). `alto_asoma` (0–1, defecto 0) lo deja más alto al terminar de asomar (hasta 3 radios).
// SIN `pieza` (2026-12-18, brief b3 del xocomil; con pieza todo queda como estaba): el sol de la primera luz sobre el
// HORIZONTE DEL MUNDO de cualquier esquema. Va lejos (casi en el plano lejano de la cámara, como un sol de verdad: no se
// corre con lo cercano) en el rumbo de la luz del mundo (ctx.luzDir; con `hora: "amanecer"`, el este), en `rumbo` o
// detrás de un lugar (`detras_de`, visto desde la cámara); `punto` lo corre ±14° hacia el norte o el sur. Para asomar
// DETRÁS de lo que hay (montañas, volcanes, el horizonte del esquema, techos), el módulo levanta una vez, en `armar`, un
// mapa de alturas de la escena (la cota más alta de lo dibujado en cada celda, triángulos rasterizados) y en cada cuadro
// mide el perfil del horizonte desde la cámara en el rumbo del sol: el disco sube desde detrás de ese perfil y lo que
// tiene delante lo tapa de verdad (prueba de profundidad). La franja de luz se abre a lo ancho del horizonte y baja hasta
// las siluetas (el cielo del amanecer, detrás de los cerros). Con `reflejo` (defecto true) y agua a la vista (`agua`, o
// el primer lugar «agua…»/«lago…» que publique una pieza: la altura del agua es la de ese punto), su REFLEJO sobre el
// agua quieta: una columna de destellos bajo el sol que titilan (pura de t), donde la ley del espejo lo pone (el mismo
// ángulo bajo el horizonte), más un brillo cálido ancho; lo tapa lo que está sobre el agua y se apaga si el sol se esconde.
(function (MAQ) {
  const cl01 = (x) => Math.min(1, Math.max(0, x));
  const SRGB = "vec3 srgb(vec3 c){ c = max(c, vec3(0.0)); return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const ANG = 2.4 * Math.PI / 180;     // el radio aparente del disco (esquemático: ~9 veces el real, para que se lea en un teléfono)
  const NRAYOS = 14;
  const PUNTO = { norte: 1, centro: 0, sur: -1 };
  const cos01 = (u) => (1 - Math.cos(Math.PI * cl01(u))) / 2;   // frena al llegar a cada extremo, como el sol de verdad

  // la ruta de `recorrer`: [{de, a, t0, t1, pausa}] en segundos desde e.t, con s = 1 (norte) … −1 (sur)
  function ruta(e, trise) {
    const s0 = PUNTO[e.punto || "centro"], n = Math.max(1, Math.min(4, Math.round(e.vueltas || 1)));
    const pasos = [];
    let s = s0;
    for (let v = 0; v < n; v++) { pasos.push({ de: s, a: 1, pausa: true }); s = 1; pasos.push({ de: s, a: -1, pausa: true }); s = -1; }
    pasos.push({ de: s, a: s0, pausa: false });
    const largo = pasos.reduce((q, p) => q + Math.abs(p.a - p.de), 0), np = pasos.filter((p) => p.pausa).length;
    const libre = Math.max(0.5, e.dur - trise);
    const pausa = Math.min(e.pausa_s === undefined ? 0.8 : e.pausa_s, 0.45 * libre / np);
    const porU = (libre - np * pausa) / Math.max(1e-6, largo);
    let t = trise;
    for (const p of pasos) { p.t0 = t; t += Math.abs(p.a - p.de) * porU; p.t1 = t; p.p1 = t + (p.pausa ? pausa : 0); t = p.p1; }
    return { pasos, s0 };
  }

  // el estado del sol a los `tr` segundos del evento: {s (−1 sur … 1 norte), el (la altura del centro en radios sobre el
  // horizonte), lo (0–1: qué tan bajo y rojizo), pausa (0–1), smin, smax (el arco recorrido), extN, extS (los extremos)}
  function estado(e, tr) {
    const dur = Math.max(0.3, e.dur || 4), acc = e.accion || "asomar", s0 = PUNTO[e.punto || "centro"];
    const out = { s: s0, el: -1.2, pausa: 0, smin: s0, smax: s0, extN: 0, extS: 0, rastro: 0 };
    const alto = 3.0 * cl01(+e.alto_asoma || 0);          // lo que sube de más al asomar (radios)
    if (acc === "asomar") {
      out.el = -1.2 + (1.95 + alto) * MAQ.ANIMAR.sale(tr / dur);
    } else if (acc === "subir") {
      const u = cl01(tr / dur), sube = MAQ.ANIMAR.entraSale(u);
      out.el = -1.2 + 1.95 * MAQ.ANIMAR.sale(u / 0.35) + 5.0 * cl01((sube - 0.12) / 0.88);
    } else {   // recorrer
      const trise = Math.min(1.6, 0.2 * dur), R = ruta(e, trise);
      out.el = -1.2 + (1.6 + alto) * MAQ.ANIMAR.sale(tr / trise);
      out.rastro = cl01((tr - trise * 0.6) / (trise * 0.6));
      for (const p of R.pasos) {
        if (tr < p.t0) break;
        const u = p.t1 > p.t0 ? cos01((tr - p.t0) / (p.t1 - p.t0)) : 1;
        out.s = p.de + (p.a - p.de) * u;
        out.smin = Math.min(out.smin, out.s); out.smax = Math.max(out.smax, out.s);
        if (p.pausa && tr >= p.t1) {
          const q = cl01((tr - p.t1) / 0.35);
          if (p.a > 0) out.extN = Math.max(out.extN, q); else out.extS = Math.max(out.extS, q);
          if (tr < p.p1) out.pausa = Math.min(cl01((tr - p.t1) / 0.25), cl01((p.p1 - tr) / 0.25));
        }
      }
    }
    out.lo = 1 - cl01((out.el - 0.8) / 4.5);
    return out;
  }

  // ======================= SIN PIEZA: el horizonte del mundo =======================
  const DELTA = 14 * Math.PI / 180;      // cuánto corre `punto` (norte/sur) el sol a lo largo del horizonte
  const BETA = 0.06;                     // el ancho (rad) de la columna de destellos sobre el agua quieta (ilustrativo)

  // el mapa de alturas de lo dibujado (una vez, en armar): la cota más alta de cada celda de lo que ya está en la escena
  // (triángulos rasterizados en planta: los pequeños por su caja, los grandes por baricéntricas y sus aristas). Sin lo
  // instanciado (gente, botes, árboles de flota), sin el cielo ni lo que se dibuja sin profundidad.
  function mapaAlturas(ctx) {
    const { THREE, scene } = ctx, I = new THREE.Matrix4(), mallas = [];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || (o.userData && o.userData.cielo)) return;
      const m = o.material;
      if (!m || Array.isArray(m) || m.depthTest === false) return;
      const pa = o.geometry && o.geometry.attributes && o.geometry.attributes.position;
      if (!pa || pa.isInterleavedBufferAttribute || pa.itemSize !== 3 || pa.count < 3) return;
      let P = pa.array;
      if (!o.matrixWorld.equals(I)) {
        const me = o.matrixWorld.elements, Q = new Float32Array(pa.count * 3);
        for (let i = 0; i < pa.count; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
          Q[i * 3] = me[0] * x + me[4] * y + me[8] * z + me[12]; Q[i * 3 + 1] = me[1] * x + me[5] * y + me[9] * z + me[13]; Q[i * 3 + 2] = me[2] * x + me[6] * y + me[10] * z + me[14]; }
        P = Q;
      }
      mallas.push({ P, n: pa.count, idx: o.geometry.index ? o.geometry.index.array : null });
    });
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const g of mallas) for (let i = 0; i < g.n; i++) { const x = g.P[i * 3], z = g.P[i * 3 + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if (!(x1 > x0) || !(z1 > z0)) return null;
    const N = 512, cel = Math.max(x1 - x0, z1 - z0) / N, nx = Math.ceil((x1 - x0) / cel) + 1, nz = Math.ceil((z1 - z0) / cel) + 1;
    const hm = new Float32Array(nx * nz).fill(-1e9), ok = new Uint8Array(nx * nz);
    const pon = (i, j, y) => { if (i < 0 || j < 0 || i >= nx || j >= nz) return; const c = j * nx + i; ok[c] = 1; if (y > hm[c]) hm[c] = y; };
    const ponXZ = (x, z, y) => pon(Math.floor((x - x0) / cel), Math.floor((z - z0) / cel), y);
    const arista = (ax, ay, az, bx, by, bz) => {
      const k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (cel * 0.5)));
      for (let q = 0; q <= k; q++) { const u = q / k; ponXZ(ax + (bx - ax) * u, az + (bz - az) * u, ay + (by - ay) * u); }
    };
    for (const g of mallas) {
      const P = g.P, cnt = g.idx ? g.idx.length : g.n;
      for (let k = 0; k + 2 < cnt; k += 3) {
        const a = g.idx ? g.idx[k] : k, b = g.idx ? g.idx[k + 1] : k + 1, c = g.idx ? g.idx[k + 2] : k + 2;
        const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2], cx = P[c * 3], cy = P[c * 3 + 1], cz = P[c * 3 + 2];
        const i0 = Math.floor((Math.min(ax, bx, cx) - x0) / cel), i1 = Math.floor((Math.max(ax, bx, cx) - x0) / cel);
        const j0 = Math.floor((Math.min(az, bz, cz) - z0) / cel), j1 = Math.floor((Math.max(az, bz, cz) - z0) / cel);
        if (i1 - i0 <= 1 && j1 - j0 <= 1) { const ym = Math.max(ay, by, cy); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) pon(i, j, ym); continue; }
        arista(ax, ay, az, bx, by, bz); arista(bx, by, bz, cx, cy, cz); arista(cx, cy, cz, ax, ay, az);
        const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(den) < 1e-9) continue;          // de canto (un muro): ya van sus aristas
        for (let i = Math.max(0, i0); i <= Math.min(nx - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(nz - 1, j1); j++) {
          const px = x0 + (i + 0.5) * cel, pz = z0 + (j + 0.5) * cel;
          const l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / den, l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / den, l3 = 1 - l1 - l2;
          if (l1 >= -1e-4 && l2 >= -1e-4 && l3 >= -1e-4) pon(i, j, l1 * ay + l2 * by + l3 * cy);
        }
      }
    }
    return { x0, z0, cel, nx, nz, hm, ok, diag: Math.hypot(x1 - x0, z1 - z0) };
  }

  // el perfil del horizonte desde la cámara en el rumbo `th` (rad; 0 = este, 90° = norte): el ángulo (rad) más alto de lo
  // dibujado hasta `D` (sin lo que está a menos de `d0` de la cámara). −0.02 si no hay nada.
  function perfil(M, cp, th, D, d0) {
    if (!M) return -0.02;
    const dx = Math.cos(th), dz = -Math.sin(th), dMax = Math.min(D, M.diag * 1.05), dMin = Math.max(M.cel * 1.5, d0);
    const paso = Math.max(M.cel * 0.6, (dMax - dMin) / 1400);
    let mejor = -0.02;
    for (let d = dMin; d <= dMax; d += paso) {
      const i = Math.floor((cp.x + dx * d - M.x0) / M.cel), j = Math.floor((cp.z + dz * d - M.z0) / M.cel);
      if (i < 0 || j < 0 || i >= M.nx || j >= M.nz) continue;
      const c = j * M.nx + i;
      if (M.ok[c]) { const a = Math.atan2(M.hm[c] - cp.y, d); if (a > mejor) mejor = a; }
    }
    return mejor;
  }

  // hasta dónde sigue el agua desde la cámara en el rumbo `th`, entre d0 y d1: se corta donde ya no hay nada dibujado
  // (más allá del mundo) o donde lo más alto queda bajo el agua (un suelo sin lago)
  function aguaHasta(M, cp, th, d0, d1, Yw, tol) {
    if (!M) return d1;
    const dx = Math.cos(th), dz = -Math.sin(th), paso = Math.max(M.cel * 0.6, (d1 - d0) / 800);
    let vacio = 0;
    for (let d = d0; d <= d1; d += paso) {
      const i = Math.floor((cp.x + dx * d - M.x0) / M.cel), j = Math.floor((cp.z + dz * d - M.z0) / M.cel);
      if (i < 0 || j < 0 || i >= M.nx || j >= M.nz) return Math.max(d0, d - paso);
      const c = j * M.nx + i;
      if (!M.ok[c]) { if (++vacio >= 3) return Math.max(d0, d - 3 * paso); continue; }
      vacio = 0;
      if (M.hm[c] < Yw - tol) return Math.max(d0, d - paso);
    }
    return d1;
  }

  // el agua del reflejo: `agua` del evento o el primer lugar «agua…» / «lago…» que publique una pieza
  function buscarAgua(ctx, e) {
    if (Array.isArray(e.agua)) return { x: e.agua[0], y: e.agua[1] };
    const L = ctx.lugares || {}, ids = Object.keys(L).sort();
    const ult = (k) => k.split(".").pop();
    const k = ids.find((k) => ult(k) === "agua-lejos") || ids.find((k) => /^agua/.test(ult(k))) || ids.find((k) => /^lago/.test(ult(k)));
    return k ? { x: L[k].x, y: L[k].y } : null;
  }

  function armarMundo(ctx, evs, nuevoSol, col) {
    const { THREE, scene, uComun, GLSL_COMUN } = ctx;
    const e0 = evs[0], M = mapaAlturas(ctx);
    const { sol, mat } = nuevoSol(1, 0, false);
    const U = mat.uniforms;
    // el cielo del amanecer: la franja se abre a lo ancho del horizonte y baja hasta las siluetas
    U.uMargen.value = 0.3; U.uFrAncho.value = 26; U.uBajo.value = 1; U.uFrDec.value = 0.8; U.uAnchoX.value = 70; U.uAltoY.value = 16; U.uModoG.value = 1;
    U.uFranja.value = e0.resplandor === undefined ? 1 : +e0.resplandor;
    const it = { mundo: true, id: "~mundo", plat: false, evs, sol, mat, M, disco: e0.disco || 1, st: null, refl: null };
    const ag = e0.reflejo === false ? null : buscarAgua(ctx, e0);
    if (ag) {
      it.Yw = ctx.altura ? ctx.altura(ag.x, ag.y) : 0;
      const gR = new THREE.PlaneGeometry(2, 2, 16, 72);
      const mR = new THREE.ShaderMaterial({
        uniforms: { ...uComun(), uCam: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector2(1, 0) }, uYw: { value: it.Yw }, uD0: { value: 1 }, uD1: { value: 2 },
          uTan: { value: Math.tan(0.85) }, uAlt: { value: 0.1 }, uBeta: { value: BETA }, uGam: { value: 0.05 }, uVis: { value: 0 }, uGlow: { value: 0 }, uLo: { value: 1 },
          uNoche: { value: col.noche ? 1 : 0 }, cCore: { value: col.cNucleo.clone().lerp(col.cHalo, 0.2) }, cWarm: { value: col.cBajo.clone().lerp(col.cHalo, 0.3) } },
        transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
        // la tira sobre el agua, en abanico desde la cámara hacia el sol (distancias en progresión geométrica)
        vertexShader: `uniform vec3 uCam; uniform vec2 uDir; uniform float uYw, uD0, uD1, uTan; varying vec3 vW;
          void main(){ float s = position.y * 0.5 + 0.5, d = uD0 * pow(uD1 / uD0, s); vec2 pp = vec2(-uDir.y, uDir.x);
            vec2 p = uCam.xz + uDir * d + pp * position.x * d * uTan; vW = vec3(p.x, uYw, p.y);
            gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
        fragmentShader: GLSL_COMUN + SRGB + `uniform vec3 uCam, cCore, cWarm; uniform vec2 uDir; uniform float uAlt, uBeta, uGam, uVis, uGlow, uLo, uNoche; varying vec3 vW;
          void main(){
            vec2 r = vW.xz - uCam.xz; float d = max(1e-3, length(r));
            float phi = atan(dot(r, vec2(-uDir.y, uDir.x)), dot(r, uDir));     // a un lado de la columna
            float del = atan(uCam.y - vW.y, d);                                // cuánto bajo el horizonte se ve este punto
            float x = (del - uAlt) / uBeta;
            // la columna: donde el espejo pone al sol (el mismo ángulo bajo el horizonte), rota en destellos horizontales
            float core = exp(-x * x) * exp(-pow(phi / uGam, 2.0));
            float s1 = smoothstep(0.42, 0.86, ruido2(vec2(phi * 60.0 + uT * 0.25, del * 520.0 + uT * 1.1)));
            float s2 = smoothstep(0.5, 0.95, ruido2(vec2(phi * 150.0 - uT * 0.4, del * 1500.0 - uT * 1.9)));
            float glint = core * (0.08 + 0.95 * s1 + 0.9 * s2 * s1) * uVis;
            // el brillo cálido y ancho del cielo del amanecer sobre el agua (está aunque el disco aún no asome)
            float sheen = exp(-pow((del - uAlt) / (uBeta * 3.0), 2.0)) * exp(-pow(phi / 0.2, 2.0)) * uGlow * (0.1 + 0.08 * s1);
            // sumado ya en pantalla (en lineal, las colas tenues se volvían un velo gris sobre todo el lago)
            vec3 c = srgb(mix(cCore, cWarm, 0.55 * uLo)) * glint + srgb(cWarm) * sheen;
            c *= mix(1.0, 0.7, uNoche);
            if (max(c.r, max(c.g, c.b)) < 0.004) discard;
            gl_FragColor = vec4(c, 0.0); }` });
      const refl = new THREE.Mesh(gR, mR); refl.frustumCulled = false; refl.renderOrder = 10; refl.visible = false; scene.add(refl);
      it.refl = refl; it.mR = mR;
    }
    return it;
  }

  // un cuadro del sol sin pieza: el rumbo, el perfil del horizonte medido desde la cámara, el disco y su reflejo
  function enMundo(t, it, ctx) {
    const st = it.st;
    if (!st || !ctx.camera) { it.sol.visible = false; if (it.refl) it.refl.visible = false; return; }
    const e = st.ev, cam = ctx.camera, cp = cam.position;
    let th0;
    if (Array.isArray(e.detras_de)) th0 = Math.atan2(e.detras_de[1] - (-cp.z), e.detras_de[0] - cp.x);
    else if (e.rumbo !== undefined && e.rumbo !== null) th0 = (+e.rumbo) * Math.PI / 180;
    else { const L = ctx.luzDir; th0 = L && Math.hypot(L.x, L.z) > 1e-3 ? Math.atan2(-L.z, L.x) : 0; }
    const th = th0 + (Math.cos(th0) >= 0 ? 1 : -1) * DELTA * st.s;
    const D = 0.96 * cam.far, Ra = ANG * it.disco, d0 = ctx.metros ? ctx.metros(25) : 25;
    let sky = -0.02;
    for (const k of [-1.1, 0, 1.1]) sky = Math.max(sky, perfil(it.M, cp, th + k * Ra, D, d0));
    const altC = sky + st.el * Ra, dx = Math.cos(th), dz = -Math.sin(th);
    const R = D / Math.cos(altC) * Math.tan(Ra);
    const U = it.mat.uniforms;
    U.uR.value = R;
    U.uC.value.set(cp.x + D * dx, cp.y + D * Math.tan(altC), cp.z + D * dz);
    U.uYh.value = cp.y + D * Math.tan(sky);
    U.uVis.value = cl01((st.el + 1.2) / 0.25);
    U.uGv.value = cl01(st.tr / 0.8);
    U.uLo.value = st.lo;
    U.uAch.value = 1 - 0.12 * st.lo * cl01(1.6 - st.el);
    U.uPausa.value = st.pausa * MAQ.ANIMAR.latir(t, 1.4, 0.12);
    U.uGiro.value = 0.035 * t;
    it.sol.visible = true;
    if (!it.refl) return;
    const h = cp.y - it.Yw, unM = ctx.metros ? ctx.metros(1) : 1;
    const vis = cl01((st.el + 1) / 2) * cl01(altC / 0.01), glow = cl01((st.el + 1.6) / 0.8) * st.lo * U.uFranja.value;
    if (h < 0.3 * unM || (vis <= 0 && glow <= 0)) { it.refl.visible = false; return; }
    const k = BETA * 3.0 * 2.6, aT = Math.min(Math.max(altC, 0) + k, 1.45), aB = altC - k;
    const dN = Math.max(0.5 * unM, h / Math.tan(aT));
    let dF = aB > 0.003 ? h / Math.tan(aB) : D;
    dF = aguaHasta(it.M, cp, th, dN, Math.min(dF, D), it.Yw, 0.3 * unM);
    if (dF <= dN * 1.05) { it.refl.visible = false; return; }
    const UR = it.mR.uniforms;
    UR.uCam.value.copy(cp); UR.uDir.value.set(dx, dz); UR.uYw.value = it.Yw + 0.03 * unM;
    UR.uD0.value = dN; UR.uD1.value = dF; UR.uAlt.value = Math.max(altC, 0.004); UR.uGam.value = Ra * 1.0;
    UR.uVis.value = vis; UR.uGlow.value = glow; UR.uLo.value = st.lo;
    it.refl.visible = true;
  }

  MAQ.EVENTOS.salidasol = {
    orden: 64,
    armar(ctx, lista) {
      const { THREE, lin, COL, ES, scene, uComun, GLSL_COMUN } = ctx;
      const noche = !!ES.noche;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const cNucleo = C("luz", "luces").lerp(C("luces", "luz"), 0.15).multiplyScalar(1.2);
      const cBordeD = C("luces", "luz").lerp(C("acento"), 0.35).multiplyScalar(1.1);
      const cBajo = C("acento").lerp(C("caliente", "acento"), 0.35);
      const cHalo = C("luces", "luz").lerp(C("acento"), 0.3);
      const L = ctx.lugares || {};
      // ---- el sol (con pieza o sin ella): R = su radio, Yh = la altura de su horizonte, plat = horizonte plataforma
      const nuevoSol = (R, Yh, plat) => {
        // ---- el sol: un solo cuadro que mira a la cámara (disco, borde, halo, rayos y la franja del horizonte),
        // mezclado premultiplicado: el disco tapa el cielo y el resplandor suma luz
        const g = new THREE.PlaneGeometry(2, 2);
        const uC = { value: new THREE.Vector3() };
        const mat = new THREE.ShaderMaterial({
          uniforms: { ...uComun(), uC, uR: { value: R }, uYh: { value: Yh }, uVis: { value: 0 }, uLo: { value: 1 }, uPausa: { value: 0 }, uGiro: { value: 0 },
            uAch: { value: 1 }, cNuc: { value: cNucleo }, cBor: { value: cBordeD }, cBajo: { value: cBajo }, cHalo: { value: cHalo },
            uNoche: { value: noche ? 1 : 0 }, uFranja: { value: plat ? 0.6 : 1 }, uAnchoX: { value: 22 }, uAltoY: { value: 9 },
            uMargen: { value: 0 }, uFrAncho: { value: 9.5 }, uBajo: { value: 0 }, uFrDec: { value: 1 }, uModoG: { value: 0 }, uGv: { value: 0 } },
          transparent: true, depthWrite: false, depthTest: true,
          blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
          vertexShader: `uniform vec3 uC; uniform float uR, uAnchoX, uAltoY; varying vec2 vP; varying float vY;
            void main(){ vec3 der = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
              vec3 arr = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
              vec2 p = position.xy * vec2(uAnchoX, uAltoY); vP = p;
              vec3 w = uC + der * p.x * uR + arr * p.y * uR; vY = w.y;
              gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
          fragmentShader: GLSL_COMUN + SRGB + `
            uniform vec3 uC, cNuc, cBor, cBajo, cHalo; uniform float uR, uYh, uVis, uLo, uPausa, uGiro, uAch, uNoche, uFranja, uMargen, uFrAncho, uBajo, uFrDec, uModoG, uGv;
            varying vec2 vP; varying float vY;
            void main(){
              if (uVis <= 0.001 && (uModoG < 0.5 || uGv <= 0.001)) discard;
              float sobre = (vY - uYh) / uR;                          // radios sobre el horizonte
              float hor = smoothstep(-0.02 - uMargen, 0.04 - uMargen, sobre);   // lo que queda bajo el horizonte no se ve
              vec2 q = vec2(vP.x, vP.y / uAch); float r = length(q);
              // el disco: borde nítido, más oscuro y cálido hacia el limbo; bajo, achatado y rojizo
              float disco = (1.0 - smoothstep(0.965, 1.02, r)) * hor;
              float limbo = sqrt(max(0.0, 1.0 - r * r));
              vec3 cd = mix(cBor, cNuc, 0.35 + 0.65 * limbo);
              cd = mix(cd, mix(cBajo, cBor, 0.35 + 0.5 * limbo), 0.65 * uLo);
              cd *= 1.0 + 0.04 * sin(vP.y * 22.0 - uT * 1.3) * uLo * limbo;   // el temblor del aire cerca del horizonte
              // el halo, los rayos y la franja de luz sobre el horizonte (lo que suma)
              float rv = length(vP);
              float halo = exp(-max(0.0, rv - 0.9) * 0.7) * 0.5 + exp(-max(0.0, rv - 0.95) * 3.0) * 0.8;
              float ang = atan(vP.y, vP.x) + uGiro;
              float rayos = pow(abs(sin(ang * ${NRAYOS / 2}.0)), 10.0) * exp(-max(0.0, rv - 1.1) * 0.9) * smoothstep(1.05, 1.5, rv) * 0.3;
              // (sin pieza, uBajo = 1: la franja sigue bajo el perfil medido hasta las siluetas, que la tapan donde las hay)
              float franja = exp(-max(0.0, sobre) * 0.75 * uFrDec) * exp(-pow(vP.x / uFrAncho, 2.0))
                * mix(smoothstep(-0.05, 0.12, sobre), exp(-max(0.0, -sobre) * 0.22), uBajo) * uLo * uFranja;
              float brillo = (halo * (0.55 + 0.45 * uLo) + rayos * (0.45 + 0.55 * uLo)) * hor + franja * (0.9 + 0.5 * uNoche);
              brillo *= (1.0 + 0.35 * uPausa) * mix(1.0, 0.8, uNoche);
              vec3 cg = mix(cHalo, cBajo, 0.5 * uLo + 0.25 * uNoche);
              vec3 suma = cg * brillo * (1.0 - disco) * 0.85;
              float a = disco * uVis;
              vec3 c = cd * disco + suma;
              // sin pieza (uModoG = 1): el resplandor se suma ya en pantalla (sumado en lineal, sus colas grises velaban todo
              // el cielo) y llega antes que el disco (uGv: el cielo se aclara antes de que el sol asome)
              // De día el cielo es claro y un disco claro se pierde en él: una corona cálida que CUBRE el cielo alrededor del
              // disco y la franja baja (alfa premultiplicado) le dan el contraste del amanecer
              if (uModoG > 0.5) {
                float dia = 1.0 - uNoche;
                float cubre = clamp((exp(-max(0.0, rv - 1.0) * 1.1) * 0.6 * hor + franja * 0.3) * dia * uGv, 0.0, 0.85) * (1.0 - a);
                vec3 o = srgb(mix(cd, cNuc, 0.2 + 0.25 * uNoche) * (1.12 + 0.06 * uNoche)) * disco * uVis
                  + srgb(mix(cBajo, cBor, 0.3)) * cubre + srgb(cg) * brillo * (1.0 - a) * (0.55 - 0.1 * dia) * uGv;
                gl_FragColor = vec4(o, a + cubre);
              } else gl_FragColor = vec4(srgb(c) * uVis, a); }` });
        const sol = new THREE.Mesh(g, mat); sol.frustumCulled = false; sol.renderOrder = 11; sol.visible = false; scene.add(sol);
        return { sol, mat };
      };
      const grupos = {};
      const delMundo = [];   // los que van sin pieza: el horizonte del mundo
      for (const e of lista) {
        if (!e.pieza) { delMundo.push(e); continue; }
        (grupos[e.pieza + "|" + (e.horizonte === "plataforma" ? "p" : "s")] = grupos[e.pieza + "|" + (e.horizonte === "plataforma" ? "p" : "s")] || []).push(e);
      }
      const items = [];
      for (const clave of Object.keys(grupos)) {
        const id = clave.split("|")[0], plat = clave.endsWith("|p");
        const lg = (n) => L[id + "." + n] || null;
        const cima = lg("cima"), hN = lg("horizonte-norte"), hC = lg("horizonte-centro"), hS = lg("horizonte-sur");
        if (!cima || !hN || !hC || !hS) continue;
        const tC = lg("templo-central") || lg("plataforma");
        if (plat && !tC) continue;
        const pz = (MAQ.GRUPOE && MAQ.GRUPOE.piezas && MAQ.GRUPOE.piezas[id]) || null;
        const base = pz ? pz.E(0, 0, 0)[1] : (ctx.suelo ? ctx.suelo(cima.x, cima.y) : 0);
        const e0 = grupos[clave][0];
        const dH = Math.hypot(hC.x - cima.x, hC.y - cima.y), D = dH * (e0.lejania || 4.5);
        const az = (q) => Math.atan2(q.y - cima.y, q.x - cima.x);
        const aC = az(hC), dif = (a) => { let d = a - aC; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
        const dN = dif(az(hN)), dS = dif(az(hS));
        const angDe = (s) => aC + (s >= 0 ? dN * s : -dS * s);
        // horizonte "plataforma": el sol va justo tras el borde trasero de la plataforma (u = 50 de la pieza, que tiene su
        // centro en 36 y su medio ancho abajo en 11; la cima en −40), antes de la selva; su horizonte es el borde de arriba
        const dP = tC ? Math.hypot(tC.x - cima.x, tC.y - cima.y) * (90 / 76) : 0;
        const Yh = plat ? base + (tC.lev || 0) : base + (hC.lev || 0);   // el borde de la plataforma o el dosel que publica la pieza
        const R = (plat ? dP : D) * Math.tan(ANG) * (e0.disco || 1);
        const dondeXY = (s) => { const a = angDe(s), d = plat ? dP / Math.max(0.3, Math.cos(a - aC)) : D; return [cima.x + d * Math.cos(a), cima.y + d * Math.sin(a)]; };

        const { sol, mat } = nuevoSol(R, Yh, plat);

        // ---- el rastro: el arco del horizonte de sur (vS = 0) a norte (vS = 1), un poco sobre el horizonte; solo se ve
        // lo ya recorrido, con un brillo en cada extremo donde el sol se detuvo
        const NA = 64, pts = [];
        for (let i = 0; i <= NA; i++) { const s = -1 + 2 * i / NA, [x, y] = dondeXY(s); pts.push({ v: new THREE.Vector3(x, Yh + R * 0.25, -y), s: i / NA, salto: i === NA }); }
        const ANCHO = 1.7;
        const matR = new THREE.ShaderMaterial({
          uniforms: { ...uComun(), uAncho: { value: ANCHO }, cCol: { value: cHalo.clone().lerp(cNucleo, 0.3) }, cExt: { value: cBordeD.clone() },
            uA: { value: 0.5 }, uB: { value: 0.5 }, uAlfa: { value: 0 }, uExtN: { value: 0 }, uExtS: { value: 0 } },
          vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false, depthTest: true,
          fragmentShader: SRGB + `uniform vec3 cCol, cExt; uniform float uA, uB, uAlfa, uExtN, uExtS; varying float vLado, vS;
            void main(){ float l = abs(vLado);
              float dentro = smoothstep(uA - 0.012, uA, vS) * (1.0 - smoothstep(uB, uB + 0.012, vS));
              float punt = 0.55 + 0.45 * step(fract(vS * 46.0), 0.6);
              float ext = uExtS * exp(-pow(vS / 0.022, 2.0)) + uExtN * exp(-pow((1.0 - vS) / 0.022, 2.0));
              float a = uAlfa * (dentro * 0.42 * punt + ext * 0.9) * (1.0 - smoothstep(0.45, 1.0, l));
              if (a < 0.004) discard;
              gl_FragColor = vec4(srgb(mix(cCol, cExt, clamp(ext, 0.0, 1.0))), clamp(a, 0.0, 1.0)); }` });
        const rastro = new THREE.Mesh(ctx.geoCinta(pts), matR); rastro.frustumCulled = false; rastro.renderOrder = 10; rastro.visible = false; scene.add(rastro);
        if (ctx.registrarCinta) ctx.registrarCinta(matR, ANCHO);

        items.push({ id, plat, disco: e0.disco || 1, evs: grupos[clave], sol, mat, rastro, matR, dondeXY, Yh, R, st: null });
      }
      if (delMundo.length) items.push(armarMundo(ctx, delMundo, nuevoSol, { cNucleo, cBajo, cHalo, noche }));
      return { items };
    },
    inicio(t, E) { for (const it of E.items) it.st = null; },
    aplicar(t, e, ctx, E) {
      const it = e.pieza ? E.items.find((x) => x.id === e.pieza && x.plat === (e.horizonte === "plataforma")) : E.items.find((x) => x.mundo);
      if (!it) return;
      const adel = e.t <= 0.1 ? 0.6 : 0, tr = t - e.t + adel;
      if (tr < 0) return;
      for (const o of E.items) if (o.id === (e.pieza || "~mundo")) o.st = null;   // manda el último que ya empezó (el sol no se duplica)
      it.st = estado(e, tr); it.st.ev = e; it.st.tr = tr;
    },
    en(t, E, ctx) {
      for (const it of E.items) {
        if (it.mundo) { enMundo(t, it, ctx); continue; }
        const st = it.st;
        if (!st) { it.sol.visible = false; it.rastro.visible = false; continue; }
        const [x, y] = it.dondeXY(st.s);
        let R = it.R;
        if (it.plat && ctx.camera) {     // cerca: el tamaño aparente sale de la distancia a la cámara de este cuadro
          const cp = ctx.camera.position, dc = Math.hypot(cp.x - x, cp.y - it.Yh, cp.z + y);
          R = Math.max(it.R, dc * Math.tan(ANG) * it.disco * 0.85);
        }
        const U = it.mat.uniforms;
        U.uR.value = R;
        U.uC.value.set(x, it.Yh + st.el * R, -y);
        U.uVis.value = cl01((st.el + 1.2) / 0.25);
        U.uLo.value = st.lo;
        U.uAch.value = 1 - 0.12 * st.lo * cl01(1.6 - st.el);   // cerca del horizonte, el disco se ve achatado
        U.uPausa.value = st.pausa * MAQ.ANIMAR.latir(t, 1.4, 0.12);
        U.uGiro.value = 0.035 * t;
        it.sol.visible = true;
        const UR = it.matR.uniforms;
        const conRastro = (st.ev.accion === "recorrer") && st.ev.rastro !== false;
        it.rastro.visible = conRastro && st.rastro > 0;
        UR.uAlfa.value = st.rastro;
        UR.uA.value = (st.smin + 1) / 2; UR.uB.value = (st.smax + 1) / 2;
        UR.uExtN.value = st.extN; UR.uExtS.value = st.extS;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
