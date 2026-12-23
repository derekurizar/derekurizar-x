// Evento «resaltar» (ficha: resaltar.json): llama la atención sobre una PIEZA (sube su brillo con un pulso:
// ctx.cuadro.brillo[id], que leen la falla y las líneas), sobre UN ELEMENTO de una pieza (con `elemento`: un edificio, una
// calle o la carretera; ctx.cuadro.elementos[id] = [{i, k}], que lee esa pieza) o sobre un LUGAR (un punto con anillos que
// se abren, y si el lugar es una luz, la aviva). Hasta 6 lugares resaltados a la vez.
// Sobre una pieza `mapadato` (brief 2026-12-21, 3C14: el brillo blanqueaba medio país y borraba el gradiente) no sube su
// brillo: TIÑE sus unidades con un velo semitransparente del acento y aviva su contorno en el acento, sin tapar el
// gradiente ni los nombres (la capa 2D). `tinte: "blanco"` deja el brillo de antes.
(function (MAQ) {
  const NRES = 6;
  // un polígono [x0, y0, …] → triángulos de lados ≤ `max`, para que el velo siga el relieve (la misma partición que la
  // cara de la pieza: sin ella, el velo plano se hunde bajo las montañas)
  function teselar(THREE, flat, max) {
    const pts = []; for (let i = 0; i + 1 < flat.length; i += 2) pts.push(new THREE.Vector2(flat[i], flat[i + 1]));
    if (pts.length < 3) return [];
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    let tris = THREE.ShapeUtils.triangulateShape(pts, []).map((t) => t.map((i) => [pts[i].x, pts[i].y]));
    const largo = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) > max, medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let vuelta = 0; vuelta < 10; vuelta++) {
      const out = []; let partio = false;
      for (const [a, b, c] of tris) {
        const ab = largo(a, b), bc = largo(b, c), ca = largo(c, a), n = ab + bc + ca;
        if (!n) { out.push([a, b, c]); continue; }
        partio = true;
        const mab = ab && medio(a, b), mbc = bc && medio(b, c), mca = ca && medio(c, a);
        if (n === 3) out.push([a, mab, mca], [mab, b, mbc], [mca, mbc, c], [mab, mbc, mca]);
        else if (n === 2) { if (!ab) out.push([a, b, mbc], [a, mbc, mca], [mca, mbc, c]); else if (!bc) out.push([a, mab, mca], [mab, b, c], [mab, c, mca]); else out.push([a, mab, c], [mab, mbc, c], [mab, b, mbc]); }
        else if (ab) out.push([a, mab, c], [mab, b, c]); else if (bc) out.push([a, b, mbc], [a, mbc, c]); else out.push([a, b, mca], [mca, b, c]);
      }
      tris = out; if (!partio) break;
    }
    return tris;
  }
  // el velo de una pieza mapadato: una malla con todas sus unidades sobre el relieve y su contorno en el acento
  function velo(ctx, p) {
    const { THREE, COL, lin, CFG } = ctx, S = ctx.superficieVista(ctx.altura);
    const muni = p.nivel === "municipio", max = muni ? 0.9 : 1.5, paso = muni ? 0.6 : 1.0;
    const lev = 0.35 * Math.max(1, ctx.EXAG / 3) + 0.06;
    const pos = [], idx = [], visto = new Map(), bordes = [];
    const vert = (q) => { const k = q[0] + "," + q[1]; let i = visto.get(k);
      if (i === undefined) { i = pos.length / 3; pos.push(q[0], S(q[0], q[1]) + lev, -q[1]); visto.set(k, i); } return i; };
    for (const u of p.unidades || []) for (const an of u.anillos || []) {
      for (const t of teselar(THREE, an, max)) idx.push(vert(t[0]), vert(t[1]), vert(t[2]));
      const n = an.length / 2, pts = [];
      for (let i = 0; i <= n; i++) { const a = [an[2 * (i % n)], an[2 * (i % n) + 1]];
        if (i) { const b = [an[2 * (i - 1)], an[2 * (i - 1) + 1]], k = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / paso);
          for (let j = 1; j < k; j++) { const x = b[0] + (a[0] - b[0]) * j / k, y = b[1] + (a[1] - b[1]) * j / k; pts.push({ v: new THREE.Vector3(x, S(x, y) + lev, -y), s: 0, salto: false }); } }
        pts.push({ v: new THREE.Vector3(a[0], S(a[0], a[1]) + lev, -a[1]), s: 0, salto: false }); }
      if (pts.length) { pts[pts.length - 1].salto = true;
        bordes.push(ctx.cinta(pts, COL.acento, (CFG.frontera ? CFG.frontera.ancho : 1.5) * (muni ? 1.3 : 1.8), 0, 7)); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({ uniforms: { cTinte: { value: lin(COL.acento) }, uAlfa: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
      vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 cTinte; uniform float uAlfa;
        void main(){ if (uAlfa < 0.003) discard; vec3 c = cTinte; c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));
          gl_FragColor = vec4(c, uAlfa); }` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2.5; m.visible = false; ctx.scene.add(m);
    return { m, mat, bordes, k: 0 };
  }
  MAQ.EVENTOS.resaltar = {
    orden: 40,
    armar(ctx, lista) {
      const { THREE, lin, COL, CFG, ES, scene } = ctx;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NRES * 3), 3));
      g.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(NRES), 1)); g.setAttribute("aFase", new THREE.BufferAttribute(new Float32Array(NRES), 1));
      const m = new THREE.ShaderMaterial({ uniforms: { cSec: { value: lin(COL.secundario) }, cLuz: { value: lin(COL.luces) }, cBorde: { value: lin(COL.linea) }, uTam: { value: CFG.resalte_px }, uAditivo: { value: ES.aditivo ? 1 : 0 } },
        transparent: true, depthWrite: false, depthTest: false, blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: "attribute float aK, aFase; uniform float uTam; varying float vK, vFase; void main(){ vK = aK; vFase = aFase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aK > 0.0 ? uTam : 0.0; }",
        fragmentShader: `uniform vec3 cSec, cLuz, cBorde; uniform float uAditivo; varying float vK, vFase;
          float anillo(float r, float ph) { float rr = 0.14 + 0.8 * ph, q = (r - rr) / 0.03; return exp(-q * q) * pow(1.0 - ph, 1.3); }
          void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
            float nucleo = exp(-r * r * 260.0) * 1.2 + exp(-r * r * 38.0) * 0.75 + exp(-r * r * 9.0) * 0.22;
            float an = anillo(r, fract(vFase)) + anillo(r, fract(vFase + 0.5));
            vec3 c = uAditivo > 0.5 ? cSec : mix(cBorde, cLuz, clamp(nucleo, 0.0, 1.0));
            float a = clamp((nucleo + an * 0.95) * vK, 0.0, 1.0) * (1.0 - smoothstep(0.92, 1.0, r)); if (a < 0.003) discard;
            c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, a); }` });
      const resaltes = new THREE.Points(g, m); resaltes.frustumCulled = false; resaltes.renderOrder = 11; scene.add(resaltes);
      // las piezas mapadato que algún resaltar tiñe (no las de tinte blanco): su velo se arma una vez
      const velos = {}, piezas = (ctx.M && ctx.M.piezas) || [];
      for (const e of lista || []) {
        if (!e || !e.pieza || e.tinte === "blanco" || velos[e.pieza]) continue;
        const p = piezas.find((q) => q && q.id === e.pieza);
        if (p && p.tipo === "mapadato" && p.unidades) velos[e.pieza] = velo(ctx, p);
      }
      return { resaltes, n: 0, velos };
    },
    inicio(t, st) { st.resaltes.geometry.attributes.aK.array.fill(0); st.n = 0; for (const id in st.velos) st.velos[id].k = 0; },
    aplicar(t, e, ctx, st) {
      if (!(t >= e.t && t <= e.t + e.dur)) return;
      const tr = t - e.t, { suave } = ctx;
      if (e.pieza && e.indice !== undefined) {   // un elemento de la pieza (un edificio, una calle): lo enciende la pieza
        (ctx.cuadro.elementos[e.pieza] = ctx.cuadro.elementos[e.pieza] || []).push({ i: e.indice, k: suave(0, 0.3, tr) * suave(e.dur, e.dur - 0.4, tr) });
      } else if (e.pieza && st.velos[e.pieza] && e.tinte !== "blanco") {   // mapadato: el velo del acento, no el brillo
        const v = st.velos[e.pieza];
        v.k = Math.max(v.k, suave(0, 0.35, tr) * suave(e.dur, e.dur - 0.4, tr) * (0.9 + 0.1 * Math.cos(tr / 1.2 * Math.PI * 2)));
      } else if (e.pieza) ctx.cuadro.brillo[e.pieza] = 1 + 0.9 * suave(0, 0.3, tr) * suave(e.dur, e.dur - 0.4, tr) * (0.8 + 0.2 * Math.cos(tr / 1.2 * Math.PI * 2));
      if (e.pieza === undefined && st.n < NRES) {
        const A = st.resaltes.geometry.attributes, p = ctx.V3(e.x, e.y, 0.5 + (e.lev || 0));   // e.lev (m503): el lugar va sobre un tablero
        A.position.setXYZ(st.n, p.x, p.y, p.z); A.aFase.setX(st.n, tr / 1.25); A.aK.setX(st.n, suave(0, 0.25, tr) * suave(e.dur, e.dur - 0.4, tr)); st.n++;
      }
      if (e.lugar) for (const l of ctx.luces) if (l.id === e.lugar) l.v = Math.max(l.v, 1) + 1.2;
    },
    en(t, st, ctx) { const A = st.resaltes.geometry.attributes; A.position.needsUpdate = A.aK.needsUpdate = A.aFase.needsUpdate = true;
      const noche = !!(ctx && ctx.ES && ctx.ES.noche);
      for (const id in st.velos) { const v = st.velos[id];
        // semitransparente: el gradiente se sigue leyendo debajo (de noche, un poco más: el mapa es más oscuro)
        v.mat.uniforms.uAlfa.value = v.k * (noche ? 0.4 : 0.32); v.m.visible = v.k > 0.003;
        for (const b of v.bordes) b.mat.uniforms.uAlfa.value = v.k * 0.9; }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
