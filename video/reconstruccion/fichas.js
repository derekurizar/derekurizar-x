// /reconstruccion · «fichas sobre la mesa»: el motor de la placa 3D (three.js sobre HyperFrames).
//
// Lee window.ESCENA, que arma `reconstruccion.py hf` desde tomas.json con los tiempos de la voz ya resueltos: sitios
// sobre una misma mesa de madera, piezas (fichas, carros, tarjetas, fotos con licencia, edificios, rutas…) y pasos que
// ocurren en segundos del video (entra, sale, va, avanza, frena, traza, rotula, nota, cierra, pasa_a). Solo el sitio de
// la toma está a la vista; la cámara se calcula sola: encuadra las piezas de `mira` dentro de la franja segura (entre el
// titular y el subtítulo) y se acerca despacio durante la toma. Nada camina, nada choca, nada se rompe; nadie a la vista
// dentro de un vehículo desde el ataque (`ataque`). render(t) es función pura de t. Colores: design/reconstruccion/fichas.json.
import * as THREE from "./three/three.module.js";

const E = window.ESCENA, COL = E.colores, TON = E.tonos;
window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};
let listo;
window.__hf.buildReady["fichas"] = new Promise((res) => { listo = res; });
await document.fonts.load("800 64px Archivo"); await document.fonts.load("600 30px JetBrains Mono"); await document.fonts.ready;

// ---------------- utilidades puras
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const easeOut = (u) => { u = clamp(u, 0, 1); return 1 - Math.pow(1 - u, 3); };
const lerp = (a, b, u) => a + (b - a) * u;
const seg = (t, a, b) => (b <= a ? (t >= a ? 1 : 0) : clamp((t - a) / (b - a), 0, 1));
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function hash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
const tono = (n) => TON[n] || COL[n] || TON.crema;
function rgba(hex, a) { const h = hex.replace("#", ""); const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
const RAD = Math.PI / 180;

// ---------------- render
const W_ = 1080, H_ = 1920, FOV = 30;
const canvas = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W_, H_, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.background = new THREE.Color(COL.fondo);
const camera = new THREE.PerspectiveCamera(FOV, W_ / H_, 0.5, 2000);
scene.add(new THREE.HemisphereLight(COL.luz_cielo, COL.luz_suelo, 0.6));
const lampara = new THREE.DirectionalLight(COL.lampara, 2.5);
lampara.castShadow = true; lampara.shadow.mapSize.set(4096, 4096); lampara.shadow.bias = -0.0004; lampara.shadow.radius = 4;
scene.add(lampara); scene.add(lampara.target);
const SEGURA = E.segura;            // la franja donde cabe lo que la cámara mira (px del 9:16)
const ROT_PX = E.rotulo_px || 52;   // el alto en pantalla del lienzo del rótulo (la pastilla, 100/128 de él)
const CENTRO = [(SEGURA[0] + SEGURA[2]) / 2, (SEGURA[1] + SEGURA[3]) / 2];

// ---------------- materiales y piezas
const madera = (c, r = 0.62) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
function lienzo(w, h, dibujar, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; dibujar(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); }
  return t;
}
function hoja(w, d, mapa, y = 0.03) {               // un papel sobre la mesa (la textura arriba)
  const lado = madera(COL.papel_lado, 0.9), arriba = new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.9 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), [lado, lado, arriba, lado, lado, lado]);
  m.castShadow = true; m.receiveShadow = true; m.position.y = y;
  const g = new THREE.Group(); g.add(m); return g;
}
const ESTILOS = {   // [peso, fuente, color]
  nota: [0.55, "600 %spx JetBrains Mono", "nota"], texto: [0.78, "600 %spx Archivo", "tinta_media"],
  titulo: [1.0, "800 %spx Archivo", "tinta"], dato: [1.3, "800 %spx Archivo", "tinta"], grande: [2.8, "800 %spx Archivo", "tinta"],
};
function tarjeta(p) {
  const [w, d] = p.tam, px = 128, centrar = p.centrar || p.lineas.some((l) => l.estilo === "grande");
  return hoja(w, d, lienzo(Math.round(w * px), Math.round(d * px), (g, Wc, Hc) => {
    g.fillStyle = COL.papel; g.fillRect(0, 0, Wc, Hc);
    g.strokeStyle = rgba(COL.papel_borde, 0.25); g.lineWidth = 4; g.strokeRect(10, 10, Wc - 20, Hc - 20);
    const ls = p.lineas.map((l) => ESTILOS[l.estilo] || ESTILOS.titulo), suma = ls.reduce((a, s) => a + s[0] * 1.28, 0);
    const u = Math.min((Hc * 0.8) / suma, (Wc * 0.2));
    let y = (Hc - suma * u) / 2;
    p.lineas.forEach((l, i) => {
      const [peso, f, c] = ls[i], alto = peso * 1.28 * u; let size = Math.round(peso * u);
      g.font = f.replace("%s", size); while (g.measureText(l.t).width > Wc - 80 && size > 10) { size -= 2; g.font = f.replace("%s", size); }
      g.fillStyle = COL[c]; g.textBaseline = "middle"; g.textAlign = centrar ? "center" : "left";
      g.fillText(l.t, centrar ? Wc / 2 : 40, y + alto / 2); y += alto;
    });
    if (p.luto) { g.fillStyle = COL.luto; g.beginPath(); g.moveTo(Wc - 170, 0); g.lineTo(Wc - 90, 0); g.lineTo(Wc, 90); g.lineTo(Wc, 170); g.closePath(); g.fill(); }
  }), 0.06);
}
const IMG = {};
for (const [k, f] of Object.entries(E.fotos)) IMG[k] = await new THREE.ImageLoader().loadAsync(f.src);
function foto(p) {                                    // una foto impresa con su borde de papel
  const im = IMG[p.foto], w = p.ancho, d = w * im.height / im.width, b = 0.045;
  return hoja(w * (1 + 2 * b), d + w * 2 * b, lienzo(Math.round(w * 200), Math.round((d + w * 2 * b) * 200 / (1 + 2 * b)), (c, Wc, Hc) => {
    c.fillStyle = COL.papel; c.fillRect(0, 0, Wc, Hc); const m = Wc * b / (1 + 2 * b);
    c.drawImage(im, m, m, Wc - 2 * m, Hc - 2 * m);
  }), 0.08);
}
const ROT = {};
function etiqueta(textoE, fondo) {                    // el rótulo: una pastilla que siempre mira a la cámara
  const clave = textoE + "|" + fondo;
  if (!ROT[clave]) {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 128;
    const g = c.getContext("2d"); let size = 64; g.font = `800 ${size}px Archivo`;
    while (g.measureText(textoE).width > 940 && size > 20) { size -= 2; g.font = `800 ${size}px Archivo`; }
    const w = g.measureText(textoE).width + 60;
    g.fillStyle = COL[fondo] || COL.rotulo_fondo; g.beginPath(); g.roundRect((1024 - w) / 2, 14, w, 100, 14); g.fill();
    g.fillStyle = COL.rotulo_tinta; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(textoE, 512, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    ROT[clave] = { t, w };
  }
  return ROT[clave];
}
function peon(color, k) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.12, 24), madera(color)); base.position.y = 0.06;
  const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.24, 0.62, 24), madera(color)); cuerpo.position.y = 0.43;
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), madera(color)); cabeza.position.y = 0.88;
  for (const o of [base, cuerpo, cabeza]) { o.castShadow = true; g.add(o); }
  g.scale.setScalar(k); return g;
}
function carro(color, k) {                            // el frente mira a +z local
  const g = new THREE.Group(), mat = madera(color);
  const baja = new THREE.Shape();
  baja.moveTo(-1.7, 0); baja.lineTo(1.7, 0); baja.lineTo(1.7, 0.5); baja.quadraticCurveTo(1.68, 0.66, 1.4, 0.68);
  baja.lineTo(-1.55, 0.68); baja.quadraticCurveTo(-1.7, 0.66, -1.7, 0.5); baja.lineTo(-1.7, 0);
  const gb = new THREE.ExtrudeGeometry(baja, { depth: 1.45, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3 });
  gb.translate(0, 0.18, -0.725); gb.rotateY(-Math.PI / 2);
  const cab = new THREE.Shape();
  cab.moveTo(-1.5, 0.68); cab.lineTo(0.85, 0.68); cab.lineTo(0.5, 1.24); cab.lineTo(-1.3, 1.24); cab.quadraticCurveTo(-1.5, 1.22, -1.5, 1.0); cab.lineTo(-1.5, 0.68);
  const gc = new THREE.ExtrudeGeometry(cab, { depth: 1.3, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3 });
  gc.translate(0, 0.18, -0.65); gc.rotateY(-Math.PI / 2);
  const mb = new THREE.Mesh(gb, mat), mc = new THREE.Mesh(gc, mat);
  for (const m of [mb, mc]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
  const rg = new THREE.CylinderGeometry(0.34, 0.34, 0.18, 28); rg.rotateZ(Math.PI / 2);
  for (const [x, z] of [[-0.74, 1.05], [0.74, 1.05], [-0.74, -1.05], [0.74, -1.05]]) {
    const w = new THREE.Mesh(rg, madera(COL.rueda, 0.5)); w.position.set(x, 0.34, z); w.castShadow = true; g.add(w);
  }
  const piso = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.02, 2.4), madera(COL.piso_cabina, 0.9)); piso.position.set(0, 0.935, -0.3); g.add(piso);
  const caja = new THREE.Group(); caja.add(g); caja.scale.setScalar(k);
  return { g: caja, cabina: mc, piso };
}
const texVentanas = (cols, filas, base, sem) => lienzo(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const cw = w / cols, ch = h / filas;
  for (let i = 0; i < cols; i++) for (let j = 0; j < filas; j++) {
    g.fillStyle = hash(i * 31 + j * 7 + sem) > 0.72 ? COL.ventana_luz : rgba(COL.ventana_apagada, 0.55);
    g.fillRect(i * cw + cw * 0.22, j * ch + ch * 0.24, cw * 0.56, ch * 0.5);
  }
});
function bloque(p) {
  const [w, h, d] = p.tam, color = tono(p.color || "cafe"), lado = madera(color);
  let frente = null;
  if (p.ventanas) frente = new THREE.MeshStandardMaterial({ map: texVentanas(p.ventanas[0], p.ventanas[1], color, p.n), roughness: 0.7 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frente ? [lado, lado, lado, lado, frente, lado] : lado);
  m.position.y = h / 2; m.castShadow = true; m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}
function pin(k) {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.0, 16), madera(COL.pin_palo)); p.position.y = 1.0;
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 16), madera(COL.acento, 0.5)); b.position.y = 2.4;
  for (const o of [p, b]) { o.castShadow = true; g.add(o); }
  g.scale.setScalar(k); return g;
}
function aro(r0, r1) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), new THREE.MeshBasicMaterial({ color: COL.acento, transparent: true }));
  m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); g.userData.mat = m.material; return g;
}
function mazo() {
  const g = new THREE.Group();
  const mango = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.6, 12), madera(tono("mazo"))); mango.rotation.z = Math.PI / 2; mango.position.set(0.6, 0.2, 0);
  const cabeza = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.75, 20), madera(tono("mazo"))); cabeza.position.set(-0.3, 0.28, 0);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.12, 24), madera(tono("negra"))); base.position.set(-0.3, 0.06, 0.9);
  for (const o of [mango, cabeza, base]) { o.castShadow = true; g.add(o); }
  return g;
}
function cajas(color) {
  const g = new THREE.Group();
  for (const [x, y, z] of [[-0.5, 0, 0], [0.5, 0, 0.05], [0, 0.72, 0]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.8), madera(color)); b.position.set(x, y + 0.35, z); b.castShadow = true; g.add(b);
  }
  return g;
}
// una cinta de tinta (sólida o punteada) por tramos de puntos [x, z]; se revela con revelar(f) de 0 a 1 sobre todo el largo
function cinta(tramos, ancho, color, opacidad) {
  const g = new THREE.Group(), partes = []; let L = 0;
  for (const tr of tramos) {
    const quads = [], L0 = L;
    for (let i = 1; i < tr.puntos.length; i++) {
      const p = tr.puntos[i - 1], q = tr.puntos[i], dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz) || 1e-6, ux = dx / len, uz = dz / len;
      const paso = tr.punteada ? ancho * 5.6 : len, lleno = tr.punteada ? ancho * 3.1 : len;
      for (let s = 0; s < len - 1e-6; s += paso) quads.push({ a: [p[0] + ux * s, p[1] + uz * s], b: [p[0] + ux * Math.min(len, s + lleno), p[1] + uz * Math.min(len, s + lleno)], L0: L + s });
      L += len;
    }
    const pos = new Float32Array(Math.max(1, quads.length) * 18);
    quads.forEach((k, i) => {
      const dx = k.b[0] - k.a[0], dz = k.b[1] - k.a[1], n = Math.hypot(dx, dz) || 1, nx = -dz / n * ancho, nz = dx / n * ancho, y = 0.1;
      const A = [k.a[0] + nx, y, k.a[1] + nz], B = [k.a[0] - nx, y, k.a[1] - nz], C = [k.b[0] + nx, y, k.b[1] + nz], D = [k.b[0] - nx, y, k.b[1] - nz];
      pos.set([...A, ...B, ...C, ...B, ...D, ...C], i * 18);
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: tr.tenue ? 0.45 * opacidad : opacidad }));
    g.add(mesh); partes.push({ geo, quads, L0 });
  }
  const pts = tramos.flatMap((tr) => tr.puntos);
  function en(f) {                                   // un punto a la fracción f del largo, con su rumbo
    let d = clamp(f, 0, 1) * L;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d <= len || i === pts.length - 1) { const u = len ? clamp(d / len, 0, 1) : 1; return { x: lerp(p[0], q[0], u), z: lerp(p[1], q[1], u), ang: Math.atan2(q[0] - p[0], q[1] - p[1]) }; }
      d -= len;
    }
    return { x: pts[0][0], z: pts[0][1], ang: 0 };
  }
  return { g, en, revelar(f) { for (const p of partes) p.geo.setDrawRange(0, p.quads.filter((q) => q.L0 <= clamp(f, 0, 1) * L + 1e-6).length * 6); } };
}

// ---------------- la mesa
const texMadera = () => lienzo(2048, 2048, (g) => {
  g.fillStyle = COL.madera; g.fillRect(0, 0, 2048, 2048);
  for (let i = 0; i < 420; i++) {
    const y = hash(i) * 2048, a = 0.04 + hash(i + 9) * 0.08;
    g.strokeStyle = hash(i + 5) > 0.5 ? rgba(COL.veta_oscura, a) : rgba(COL.veta_clara, a);
    g.lineWidth = 1 + hash(i + 3) * 5; g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 2048; x += 64) g.lineTo(x, y + Math.sin(x * 0.004 + i) * 10 * hash(i + 1));
    g.stroke();
  }
}, 12);
const mesa = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshStandardMaterial({ map: texMadera(), roughness: 0.78 }));
mesa.rotation.x = -Math.PI / 2; mesa.receiveShadow = true; scene.add(mesa);

// ---------------- los sitios
const SITIOS = {};
function hojaCalle(s) {                               // una hoja impresa con una calle de frente (fondo de un sitio de mesa)
  const [w, d] = s.tam;
  return hoja(w, d, lienzo(1024, Math.round(1024 * d / w), (g, Wc, Hc) => {
    g.fillStyle = COL.hoja_papel; g.fillRect(0, 0, Wc, Hc);
    g.fillStyle = COL.hoja_acera; g.fillRect(0, Hc * 0.31, Wc, Hc * 0.06); g.fillRect(0, Hc * 0.64, Wc, Hc * 0.06);
    g.fillStyle = COL.hoja_asfalto; g.fillRect(0, Hc * 0.37, Wc, Hc * 0.27);
    g.strokeStyle = COL.hoja_linea; g.lineWidth = 6; g.setLineDash([40, 30]);
    g.beginPath(); g.moveTo(0, Hc * 0.505); g.lineTo(Wc, Hc * 0.505); g.stroke();
  }));
}
function hojaVia(s) {                                 // el sitio «calle»: una vía larga impresa, x a lo largo, carril 0 al centro
  const largo = s.largo, n = s.carriles, CAR = s.ancho_carril, alto = n * CAR + (s.contrario ? 2 * CAR + 3.6 : 2.4) + 4;
  const px = 4096 / largo, zpx = (z) => (alto / 2 + z) * px;
  const g0 = hoja(largo, alto, lienzo(4096, Math.round(alto * px), (g, Wc, Hc) => {
    g.fillStyle = COL.hoja_papel; g.fillRect(0, 0, Wc, Hc);
    const z0 = -n * CAR / 2 - 0.2, z1 = n * CAR / 2 + 0.2;
    g.fillStyle = COL.hoja_asfalto; g.fillRect(0, zpx(z0), Wc, zpx(z1) - zpx(z0));
    if (s.contrario) {
      g.fillStyle = COL.hoja_arriate; g.fillRect(0, zpx(z0 - 1.4), Wc, zpx(z0 - 0.2) - zpx(z0 - 1.4));
      g.fillStyle = COL.hoja_contrario; g.fillRect(0, zpx(z0 - 1.6 - 2 * CAR), Wc, zpx(z0 - 1.6) - zpx(z0 - 1.6 - 2 * CAR));
    }
    g.fillStyle = COL.hoja_acera; g.fillRect(0, zpx(z1), Wc, zpx(z1 + 1.2) - zpx(z1));
    g.strokeStyle = COL.hoja_linea; g.lineWidth = 5; g.setLineDash([46, 34]);
    for (let i = 1; i < n; i++) { const z = z0 + 0.2 + i * CAR; g.beginPath(); g.moveTo(0, zpx(z)); g.lineTo(Wc, zpx(z)); g.stroke(); }
    g.setLineDash([]);
    if (s.rotulo) {
      g.fillStyle = COL.hoja_rotulo; g.font = "800 36px Archivo"; g.textBaseline = "middle";
      const zr = s.contrario ? z0 - 0.8 : z1 + 0.6;
      for (let x = 40; x < Wc; x += 820) g.fillText(s.rotulo, x, zpx(zr));
    }
  }));
  return g0;
}
function hojaMapa(s) {
  const M = s.mapa, PX = 4096 / M.W;
  const tex = () => lienzo(4096, Math.round(M.H * PX), (g, w, h) => {
    g.fillStyle = COL.mapa_papel; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { g.fillStyle = rgba(COL.mapa_grano, 0.025 * hash(i + 77)); g.fillRect(hash(i) * w, hash(i + 1) * h, 3, 3); }
    const linea = (wys, color, ancho) => {
      g.strokeStyle = color; g.lineWidth = ancho; g.lineCap = "round"; g.lineJoin = "round";
      for (const wy of wys || []) { g.beginPath(); wy.forEach(([x, y], i) => (i ? g.lineTo(x * PX, y * PX) : g.moveTo(x * PX, y * PX))); g.stroke(); }
    };
    linea(M.capas.terciaria, COL.mapa_via3, 5); linea(M.capas.otra, COL.mapa_via3, 4); linea(M.capas.secundaria, COL.mapa_via2, 9);
    linea(M.capas.primaria, COL.mapa_via1, 13); linea(M.capas.troncal, COL.mapa_troncal, 17); linea(M.resalta, COL.mapa_resalta, 22);
    g.fillStyle = COL.mapa_rotulo; g.textBaseline = "middle";
    if (M.via_rotulo && M.via_ancla) {
      const [a, b] = M.via_ancla, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), dirx = Math.cos(ang) >= 0 ? 1 : -1;
      g.save(); g.font = "700 72px Archivo"; g.translate((a[0] + b[0]) / 2 * PX, (a[1] + b[1]) / 2 * PX); g.rotate(dirx > 0 ? ang : ang + Math.PI);
      g.textAlign = "center"; g.fillText(M.via_rotulo, 0, -70); g.restore();
    }
    g.font = "700 64px Archivo";
    for (const L of Object.values(M.lugares)) if (L.rotulo) {
      g.textAlign = L.rotulo_lado === "izq" ? "right" : "left";
      g.fillText(L.rotulo, L.x * PX + (L.rotulo_lado === "izq" ? -110 : 110), L.y * PX + (L.rotulo_abajo ? 120 : -110));
    }
  });
  const h = hoja(M.W, M.H, null); h.userData.tex = tex; return h;
}
for (const [id, s] of Object.entries(E.sitios)) {
  const g = new THREE.Group(); g.position.set(s.origen[0], 0, s.origen[1]); scene.add(g);
  SITIOS[id] = { g, s };
  if (s.tipo === "calle") { const h = hojaVia(s); h.position.x = s.centro_x || 0; g.add(h); }
  if (s.tipo === "mapa") { const h = hojaMapa(s); g.add(h); SITIOS[id].hojaMapa = h; }
  if (s.suelo) { const h = hojaCalle(s.suelo); h.position.set(s.suelo.en[0], 0, s.suelo.en[1]); g.add(h); }
}

// ---------------- las piezas
const P = {};
for (const [id, p] of Object.entries(E.piezas)) {
  const k = p.escala || 1;
  let obj = null, extra = {};
  switch (p.tipo) {
    case "peon": obj = peon(tono(p.color || "ocre"), k); break;
    case "carro": { const c = carro(tono(p.color || "crema"), k); obj = c.g; extra = c; break; }
    case "tarjeta": obj = tarjeta(p); break;
    case "foto": obj = foto(p); break;
    case "bloque": obj = bloque(p); break;
    case "pin": obj = pin(k); break;
    case "aro": obj = aro(p.radio[0], p.radio[1]); break;
    case "mazo": obj = mazo(); obj.scale.setScalar(k); break;
    case "cajas": obj = cajas(tono(p.color || "cafe")); obj.scale.setScalar(k); break;
    case "linea": case "ruta": { const c = cinta(p.tramos, p.ancho, COL[p.tinta] || COL.acento, 1); obj = c.g; extra = c; break; }
    default: throw new Error("pieza " + id + ": tipo " + p.tipo);
  }
  obj.visible = false;
  const S_ = SITIOS[p.sitio].g;
  S_.add(obj);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
  sprite.renderOrder = 10; sprite.visible = false; S_.add(sprite);
  const nota = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
  nota.renderOrder = 10; nota.visible = false; S_.add(nota);
  const caja = new THREE.Box3().setFromObject(obj, true);
  P[id] = { id, p, obj, extra, sprite, nota, alto: Math.max(0.1, caja.max.y), pasos: [] };
}
// los ocupantes viajan dentro de su vehículo (asiento en coordenadas del carro, frente a +z)
const ASIENTO = { conductor: [0.34, 0.2], copiloto: [-0.34, 0.2], atras_izq: [0.34, -0.6], atras_der: [-0.34, -0.6] };
for (const q of Object.values(P)) if (q.p.dentro) {
  const v = P[q.p.dentro]; q.obj.parent.remove(q.obj); v.obj.children[0].add(q.obj);
  const [x, z] = ASIENTO[q.p.asiento || "conductor"]; q.obj.position.set(x, 0.88, z); q.obj.scale.setScalar(0.62 / (v.p.escala || 1) * (q.p.escala || 1));
}
for (const ps of E.pasos) P[ps.pieza].pasos.push(ps);
for (const q of Object.values(P)) q.pasos.sort((a, b) => a.t - b.t);
const TOMAS = E.tomas;
const tomaEn = (t) => TOMAS.find((tm) => t >= tm.ini && t < tm.fin) || TOMAS[TOMAS.length - 1];

// ---------------- el estado de una pieza en t (función pura: se reproducen sus pasos hasta t)
function posicion(q, t) {
  const p = q.p, dir = (r) => [Math.sin(r * RAD), Math.cos(r * RAD)];
  let x = p.x, z = p.z, y = 0, r = p.rumbo || 0, v = 0, t0 = -1e9, modo = "quieto", ext = {};
  if (p.junto) { const b = posicion(P[p.junto.pieza], p.junto.t); x = b.x + (p.junto.dx || 0); z = b.z + (p.junto.dz || 0); }
  const meta = (a, h) => {                            // el destino de un `va`: fijo, relativo o pegado a otra pieza (en vivo)
    if (a.pieza) { const b = posicion(P[a.pieza], h); return [b.x + (a.dx || 0), a.z ?? b.z + (a.dz || 0)]; }
    return [a.x ?? ext.x0 + (a.dx || 0), a.z ?? ext.z0 + (a.dz || 0)];
  };
  const avanzar = (hasta) => {
    if (modo === "vel") { const [dx, dz] = dir(r), dt = hasta - t0; x += dx * v * dt; z += dz * v * dt; }
    else if (modo === "frena") { const [dx, dz] = dir(r), u = clamp((hasta - t0) / ext.dur, 0, 1), s = v * ext.dur * (u - u * u / 2); x += dx * s; z += dz * s; if (u >= 1) { v = 0; modo = "quieto"; } else v = v * (1 - u); }
    else if (modo === "va") { const u = ext.curva === "frena" ? easeOut(seg(hasta, ext.t0, ext.t1)) : ease(seg(hasta, ext.t0, ext.t1)), [x1, z1] = meta(ext.a, hasta);
      x = lerp(ext.x0, x1, u); z = lerp(ext.z0, z1, u); y = lerp(ext.y0, ext.a.y ?? ext.y0, u) + Math.sin(u * Math.PI) * (ext.arco || 0); r = lerp(ext.r0, ext.r1, u); }
    t0 = hasta;
  };
  for (const ps of q.pasos) {
    if (ps.t > t) break;
    if (!["va", "avanza", "frena", "para"].includes(ps.hace)) continue;
    avanzar(ps.t);
    if (ps.hace === "avanza") { v = ps.vel; modo = "vel"; if (ps.rumbo != null) r = ps.rumbo; }
    else if (ps.hace === "frena") { modo = "frena"; ext = { dur: ps.t1 - ps.t }; }
    else if (ps.hace === "para") { modo = "quieto"; v = 0; }
    else if (ps.hace === "va") { modo = "va"; v = 0; ext = { t0: ps.t, t1: ps.t1, x0: x, z0: z, y0: y, r0: r, r1: ps.rumbo ?? r, a: ps.a, arco: ps.arco, curva: ps.curva }; }
  }
  avanzar(t);
  return { x, z, y, r };
}
function estado(q, t, tm) {
  const p = q.p, ids = tm.piezas;
  let vis = ids.includes(q.id) && t >= tm.ini && t < tm.fin + 1e-6, te = null, ts = null, texto = p.rotulo || "", fondo = p.tono || "rotulo_fondo", nota = "", fnota = "rotulo_oscuro";
  let abierta = !!p.abierta, rodea = p.rodea, rodea0 = null, kRodea = 1, kTraza = p.tipo === "ruta" || p.tipo === "linea" ? 1 : null;
  let tTraza = null;
  for (const ps of q.pasos) {
    if (ps.hace === "entra" && ps.t >= tm.ini - 1e-6 && ps.t < tm.fin) te = ps.t;
    if (ps.hace === "traza" && ps.t < tm.fin && (tTraza === null || ps.t >= tTraza)) { tTraza = ps.t; kTraza = ease(seg(t, ps.t, ps.t1)); }
    if (ps.t > t) continue;
    if (ps.hace === "sale") ts = ps.t;
    if (ps.hace === "entra") ts = null;
    if (ps.hace === "rotula") { texto = ps.texto; if (ps.tono) fondo = ps.tono; }
    if (ps.hace === "nota") { nota = ps.texto; if (ps.tono) fnota = ps.tono; }
    if (ps.hace === "cierra") abierta = false;
    if (ps.hace === "pasa_a") { rodea0 = rodea; rodea = ps.a; kRodea = ease(seg(t, ps.t, ps.t1)); }
  }
  if (te !== null && t < te) vis = false;
  if (ts !== null) vis = false;
  if (E.ataque !== null && t >= E.ataque) abierta = false;   // desde el ataque, nadie a la vista dentro de un vehículo
  return { vis, te, texto, fondo, nota, fnota, abierta, rodea, rodea0, kRodea, kTraza };
}

// ---------------- la cámara: encuadra `mira` en la franja segura; se calcula una vez por toma
const tmpCam = new THREE.PerspectiveCamera(FOV, W_ / H_, 0.5, 4000);
function proyectar(cam, v) { const p = v.clone().project(cam); return [(p.x + 1) / 2 * W_, (1 - p.y) / 2 * H_]; }
function esquinas(b) { const out = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) out.push(V3(x, y, z)); return out; }
function colocarCam(cam, c, dir, d, off) {
  cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c);
  cam.setViewOffset(W_, H_, off[0], off[1], W_, H_); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
function ajustar(caja, el, az) {
  const c = caja.getCenter(V3(0, 0, 0)); c.y = caja.min.y + (caja.max.y - caja.min.y) * 0.25;
  const dir = V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), pts = esquinas(caja);
  let off = [W_ / 2 - CENTRO[0], H_ / 2 - CENTRO[1]], d = 10;
  for (let pasada = 0; pasada < 4; pasada++) {
    let lo = 0.5, hi = 4000;
    for (let i = 0; i < 48; i++) {
      const mid = (lo + hi) / 2; colocarCam(tmpCam, c, dir, mid, off);
      const ok = pts.every((v) => { const [x, y] = proyectar(tmpCam, v); return x >= SEGURA[0] && x <= SEGURA[2] && y >= SEGURA[1] && y <= SEGURA[3]; });
      if (ok) hi = mid; else lo = mid;
    }
    d = hi; colocarCam(tmpCam, c, dir, d, off);
    if (pasada === 3) break;                         // la última pasada ajusta la distancia con el centrado ya hecho
    const xs = [], ys = []; for (const v of pts) { const [x, y] = proyectar(tmpCam, v); xs.push(x); ys.push(y); }
    off = [off[0] + ((Math.min(...xs) + Math.max(...xs)) / 2 - CENTRO[0]), off[1] + ((Math.min(...ys) + Math.max(...ys)) / 2 - CENTRO[1])];
  }
  return { c, dir, d, off };
}
const ANGULO = { alto: 57, medio: 47, bajo: 37, cenital: 76 };

// ---------------- aplicar el estado de todo en t
function sitioPos(q) { return SITIOS[q.p.sitio].g.position; }
function mundo(q, t) {                               // la posición de una pieza en el mundo (los ocupantes, la de su vehículo)
  if (q.p.dentro) return mundo(P[q.p.dentro], t);
  const o = sitioPos(q), s = posicion(q, t);
  return V3(o.x + s.x, s.y, o.z + s.z);
}
const ORDEN = [...Object.values(P).filter((q) => !q.p.dentro), ...Object.values(P).filter((q) => q.p.dentro)];   // el vehículo antes que sus ocupantes
function aplicar(t, tm) {
  for (const [id, S_] of Object.entries(SITIOS)) S_.g.visible = id === tm.sitio;
  for (const q of ORDEN) {
    const st = estado(q, t, tm), p = q.p;
    q.st = st; q.obj.visible = st.vis;
    if (!st.vis) { q.sprite.visible = q.nota.visible = false; continue; }
    if (p.tipo === "ruta" || p.tipo === "linea") q.extra.revelar(st.kTraza);
    if (p.dentro) { q.obj.visible = st.vis && P[p.dentro].st && P[p.dentro].st.vis && P[p.dentro].st.abierta;
      q.obj.position.y = 0.88 + (st.te !== null ? (1 - easeOut(seg(t, st.te - 0.05, st.te + 0.3))) * 1.4 : 0); }
    else if (p.tipo === "aro") {
      const a = mundo(P[st.rodea], t), b = st.rodea0 ? mundo(P[st.rodea0], t) : a, o = sitioPos(q);
      const x = st.rodea0 ? lerp(b.x, a.x, st.kRodea) : a.x, z = st.rodea0 ? lerp(b.z, a.z, st.kRodea) : a.z;
      q.obj.position.set(x - o.x, 0.1, z - o.z);
      const k = easeOut(seg(t, st.te ?? -1, (st.te ?? -1) + 0.35)); q.obj.scale.setScalar(lerp(1.35, 1, k)); q.obj.userData.mat.opacity = lerp(0.15, 0.92, k);
    } else if (p.sigue_ruta) {
      const R = P[p.sigue_ruta], f = R.st && R.st.vis ? R.st.kTraza : estado(R, t, tm).kTraza, e = R.extra.en(f);
      q.obj.position.set(e.x, 0.08, e.z); q.obj.rotation.y = e.ang;
    } else if (p.tipo !== "ruta" && p.tipo !== "linea") {
      const s = posicion(q, t), base = p.sobre ? P[p.sobre].alto : 0;
      const caida = st.te !== null ? (1 - easeOut(seg(t, st.te, st.te + 0.4))) * (p.caida ?? 3) : 0;   // entra: cae a su sitio
      q.obj.position.set(s.x, base + s.y + caida + (p.tipo === "tarjeta" || p.tipo === "foto" ? 0 : 0.06), s.z);
      q.obj.rotation.y = s.r * RAD;
    }
    if (p.tipo === "carro") { q.extra.cabina.visible = !st.abierta; q.extra.piso.visible = st.abierta; }
  }
}
function rotulos(t, d) {                              // pastillas de tamaño fijo en pantalla
  const alto = 2 * d * Math.tan(FOV / 2 * RAD) * ROT_PX / H_;
  for (const q of Object.values(P)) {
    const st = q.st, p = q.p;
    for (const [spr, txt, fondo, nivel] of [[q.sprite, st.texto, st.fondo, 0], [q.nota, st.nota, st.fnota, 1]]) {
      const vis = q.obj.visible && !!txt && (st.te === null || t >= st.te + 0.15);
      spr.visible = vis; if (!vis) continue;
      const r = etiqueta(txt, fondo); if (spr.material.map !== r.t) { spr.material.map = r.t; spr.material.needsUpdate = true; }
      spr.scale.set(alto * 8, alto, 1); spr.userData.w = r.w;
      const w = mundo(q, t), o = sitioPos(q), [dx, dz] = p.rotulo_desfase || [0, 0];
      const arriba = (p.dentro ? 0.88 + 0.62 : q.alto + (p.sobre ? P[p.sobre].alto : 0)) + alto * 0.62;
      spr.position.set(w.x - o.x + dx, arriba + (nivel ? -alto * 1.05 : 0) * (p.rotulo_abajo ? -1 : 1), w.z - o.z + dz + (nivel ? alto * 0.35 : 0));
      if (p.rotulo_abajo && !nivel) spr.position.y = 0.3;
      // en pantalla: si la pieza no está a la vista, su rótulo tampoco; si la pastilla toca un borde, se corre hacia adentro
      const [cx, cy] = proyectar(camera, w.clone().setY(q.alto * 0.5));
      if (cx < 0 || cx > W_ || cy < 0 || cy > H_) { spr.visible = false; continue; }
      const mw = spr.position.clone().add(o), [x, y] = proyectar(camera, mw), hw = r.w * ROT_PX / 256, hh = ROT_PX * 50 / 128;
      const mx = x - hw < 40 ? 40 - (x - hw) : x + hw > W_ - 40 ? (W_ - 40) - (x + hw) : 0, my = y - hh < 450 ? 450 - (y - hh) : 0;
      if (mx || my) {
        const dirc = new THREE.Vector3(); camera.getWorldDirection(dirc);
        const prof = mw.clone().sub(camera.position).dot(dirc), k = 2 * prof * Math.tan(FOV / 2 * RAD) / H_;
        const der = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), arr = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
        spr.position.addScaledVector(der, mx * k).addScaledVector(arr, -my * k);
      }
    }
  }
}
const CAMS = TOMAS.map((tm) => {
  const tf = tm.fin - 0.02; aplicar(tf, tm); scene.updateMatrixWorld(true);
  const caja = new THREE.Box3();
  for (const id of tm.mira) { const q = P[id]; if (!q || !q.obj.visible) continue; caja.union(new THREE.Box3().setFromObject(q.obj, true)); }
  if (caja.isEmpty()) caja.setFromCenterAndSize(V3(SITIOS[tm.sitio].g.position.x, 0, SITIOS[tm.sitio].g.position.z), V3(8, 1, 8));
  if (tm.ancho_min) {                                 // el contexto mínimo: la toma muestra al menos ese ancho de mesa
    const c = caja.getCenter(V3(0, 0, 0)), t2 = caja.getSize(V3(0, 0, 0)), a = Math.max(t2.x, tm.ancho_min), b = Math.max(t2.z, tm.ancho_min * 0.6);
    caja.union(new THREE.Box3(V3(c.x - a / 2, caja.min.y, c.z - b / 2), V3(c.x + a / 2, caja.min.y, c.z + b / 2)));
  }
  const cam = ajustar(caja, (ANGULO[tm.angulo] || ANGULO.alto) * RAD, (tm.rumbo ?? 4) * RAD);
  cam.sigue0 = tm.sigue ? mundo(P[tm.sigue], tf) : null; cam.tam = caja.getSize(V3(0, 0, 0));
  return cam;
});
function camaraEn(t, tm) {
  const i = TOMAS.indexOf(tm), C = CAMS[i], k = ease(seg(t, tm.ini, tm.fin));
  const c = C.c.clone(); if (tm.sigue) c.add(mundo(P[tm.sigue], t).sub(C.sigue0).setY(0));
  const d = C.d * (1 + (tm.acerca ?? 0.06) * (1 - k));
  colocarCam(camera, c, C.dir, d, C.off);
  return { c, d, C };
}

// ---------------- un cuadro
const elPie = document.getElementById("pie");
function renderAt(t, dibujar = true) {
  const tm = tomaEn(t);
  aplicar(t, tm);
  const { c, d, C } = camaraEn(t, tm);
  rotulos(t, d);
  lampara.target.position.copy(c); lampara.position.copy(c).add(V3(-30, 62, -22));
  const sb = Math.max(C.tam.x, C.tam.z) * 0.8 + 8, sc = lampara.shadow.camera;
  if (sc.right !== sb) { Object.assign(sc, { left: -sb, right: sb, top: sb, bottom: -sb, near: 10, far: 260 }); sc.updateProjectionMatrix(); }
  if (dibujar) renderer.render(scene, camera);
  const cr = [];
  if (E.sitios[tm.sitio].tipo === "mapa") cr.push(E.sitios[tm.sitio].mapa.credito);
  for (const q of Object.values(P)) if (q.p.tipo === "foto" && q.obj.visible) cr.push(E.fotos[q.p.foto].credito);
  const pie = [...new Set(cr)].join(" · ");
  if (elPie && elPie.textContent !== pie) elPie.textContent = pie;
  return tm;
}

// el gate de encuadre (reconstruccion_encuadre.js) mide aquí, con la misma cámara: el rectángulo en pantalla (px del 9:16)
// de cada pieza a la vista y de cada rótulo
window.__encuadre = (t) => {
  const tm = renderAt(t, false), out = { toma: tm.id, piezas: [], rotulos: [] };
  scene.updateMatrixWorld(true); camera.updateMatrixWorld();
  for (const q of Object.values(P)) {
    if (!q.obj.visible) continue;
    q.obj.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(q.obj, true); if (b.isEmpty()) continue;
    const xs = [], ys = []; for (const v of esquinas(b)) { const [x, y] = proyectar(camera, v); xs.push(x); ys.push(y); }
    out.piezas.push({ id: q.id, tipo: q.p.tipo, mira: tm.mira.includes(q.id), dentro: !!q.p.dentro, rect: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      suelo: [b.min.x, b.min.z, b.max.x, b.max.z], sobre: q.p.sobre || null, ruta: !!q.p.sigue_ruta, abierta: q.p.tipo === "carro" ? q.st.abierta : undefined });
    for (const [s, txt] of [[q.sprite, q.st.texto], [q.nota, q.st.nota]]) if (s.visible) {
      s.updateMatrixWorld(true);   // el lienzo mide ROT_PX de alto en pantalla por 128 px: la pastilla, w·ROT_PX/128 de ancho
      const w = new THREE.Vector3().setFromMatrixPosition(s.matrixWorld), [x, y] = proyectar(camera, w), hw = s.userData.w * ROT_PX / 256, hh = ROT_PX * 50 / 128;
      out.rotulos.push({ id: q.id, texto: txt, rect: [x - hw, y - hh, x + hw, y + hh] });
    }
  }
  return out;
};

// ---------------- listo
for (const S_ of Object.values(SITIOS)) if (S_.hojaMapa) { const m = S_.hojaMapa.children[0]; m.material[2].map = S_.hojaMapa.userData.tex(); m.material[2].needsUpdate = true; }
await renderer.compileAsync(scene, camera);
renderAt(0);
window.__fichasLista = true;
listo();
window.addEventListener("hf-seek", (e) => { if (window.__fichasLista) renderAt(e.detail.time); });
window.__renderAt = renderAt;
