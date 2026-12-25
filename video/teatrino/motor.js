// Motor del TEATRINO (modo de la familia /video-3d): telones 2D de papel + UN objeto 3D + papeles e instrumentos 2D.
// Encima va la capa 2D de /video-3d (capa.js: titulares, cifras, subtítulos, progreso, «Sígueme», cierre), que este
// motor mueve igual que motor.js y placa.js: window.__capa(t, proyectar).
//
// Todo es función pura del tiempo que pide HyperFrames (evento hf-seek): renderAt(t) deja el cuadro entero como es en t.
// Los datos llegan resueltos por scripts/teatrino.py: window.MAQUETA (la capa y la zona) y window.TEATRO (este motor).
//   · el objeto   three.js en el lienzo #gl, transparente: lo único con material, luz y sombra propios;
//   · los telones SVG: solo se trasladan y se escalan con la cámara (paralaje), nunca en perspectiva;
//   · los papeles y los instrumentos   SVG anclado a puntos proyectados del objeto.
// La cámara es libre, pero cada movimiento nace en una frase de la voz: dura lo que su toma y, entre tomas, queda quieta.
// Colores: solo variables CSS (las pone teatrino.py desde design/tokens.json y design/teatrino/catalogo.json).
import * as THREE from "./three/three.module.js";
import USADOS from "./usados.js";

const M = window.MAQUETA, TT = window.TEATRO, Z = M.zona, W = Z.W, H = Z.H, DUR = M.dur;
const DEG = Math.PI / 180, FOV = TT.fov || 30, SUBE = H / 2 - Z.centro_y;   // la composición se centra en centro_y, como en motor.js
const KX = 12, KY = 60;                                     // px que corre un telón por grado de cámara y por unidad de `fondo`
const NS = "http://www.w3.org/2000/svg";

const raiz = getComputedStyle(document.documentElement);
const css = (n) => raiz.getPropertyValue(n).trim();
const color = (n) => new THREE.Color(css(n));
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, u) => a + (b - a) * u;
const entraSale = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const sale = (u) => 1 - Math.pow(1 - u, 3);
const saleRebote = (u) => { const c = 1.70158, v = u - 1; return 1 + (c + 1) * v * v * v + c * v * v; };   // llega, se pasa un poco y vuelve: un resorte
const LADOS = { izq: [-1.7, 0], der: [1.7, 0], arriba: [0, 1.7], abajo: [0, -1.7] };   // de dónde sale un objeto, en radios suyos
function azar(semilla) {                                    // mulberry32: todo lo «al azar» sale de una semilla
  let a = semilla >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const escapar = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ── el lienzo 3D ─────────────────────────────────────────────────────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.setClearColor(new THREE.Color(0, 0, 0), 0);
const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 600);
camara.setViewOffset(W, H, 0, SUBE, W, H);

function textura(lado, pinta) {
  const c = document.createElement("canvas");
  c.width = c.height = lado;
  pinta(c.getContext("2d"), lado);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const kit = { color, css, azar, textura, escapar, formato: TT.formato, W, H, zona: Z };
// los materiales de cada objeto viven en variables propias (--obj-<id>-<material>): dos objetos pueden llamar igual a uno suyo
const propia = (id, n) => (n.startsWith("--obj-") ? "--obj-" + id + "-" + n.slice(6) : n);
const kitDe = (id) => Object.assign({}, kit, { color: (n) => color(propia(id, n)), css: (n) => css(propia(id, n)) });
const SIN_OBJETO = (TT.oculta || []).includes("objeto");

function entorno() {                                        // oscuro, con tiras de luz: de ahí salen los brillos del objeto
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: color("--tt-fondo2"), side: THREE.BackSide })));
  const tira = (nombre, fuerza, ancho, alto, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshBasicMaterial({ color: color(nombre).multiplyScalar(fuerza), side: THREE.DoubleSide }));
    m.position.set(pos[0], pos[1], pos[2]); m.lookAt(0, 0, 0); s.add(m);
  };
  tira("--tt-luz", 7, 14, 5, [-9, 13, 11]);
  tira("--acento", 3.5, 6, 18, [15, 3, -7]);
  tira("--ink", 1.4, 20, 3, [2, -13, 9]);
  tira("--ink", 3.6, 2.6, 24, [-4.2, -3.4, 19]);            // la que el vidrio refleja cuando la cámara sale del objeto
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.04).texture;
  pm.dispose();
  return t;
}

// ── los objetos (uno por escena) y la cámara ─────────────────────────────────────────────────────────────────────────
// Un teatro puede traer varios objetos, pero en cada toma se ve UNO: el de su escena. Cuando cambia el objeto o el mundo
// hay CORTE: la cámara no viaja desde la escena anterior, aparece ya en la pose de la nueva.
const OBJS = {};
let OBJ = null;                                             // el objeto de la toma en curso
const dir = new THREE.Vector3(), mira = new THREE.Vector3(), der = new THREE.Vector3(), arr = new THREE.Vector3(), aux = new THREE.Vector3(), centro = new THREE.Vector3();
function poseDe(x, obj) {
  if (x == null) return null;
  const nombre = typeof x === "string" ? x : x.pose, base = nombre ? obj.poses[nombre] : {};
  if (nombre && !base) throw new Error("teatrino: el objeto «" + obj.id + "» no tiene la pose «" + nombre + "»");
  const p = Object.assign({}, base, typeof x === "string" ? {} : x);
  return { az: p.az || 0, el: p.el || 0, dist: p.dist, giro: p.giro || 0, mira: p.mira || [0, 0, 0], encuadre: p.encuadre || [0, 0] };
}
const mezcla = (a, b, u) => ({
  az: lerp(a.az, b.az, u), el: lerp(a.el, b.el, u), dist: a.dist * Math.pow(b.dist / a.dist, u), giro: lerp(a.giro, b.giro, u),
  mira: a.mira.map((v, i) => lerp(v, b.mira[i], u)), encuadre: a.encuadre.map((v, i) => lerp(v, b.encuadre[i], u)),
});
let TOMAS = [];
function preparaTomas() {
  let antes = null, esc = 0;
  const vistas = new Set();
  TOMAS = TT.tomas.map((o) => {
    const obj = OBJS[o.objeto];
    if (!obj) throw new Error("teatrino: la toma " + o.n + " pide el objeto «" + o.objeto + "», que no se cargó");
    if (o.corte) { antes = null; esc += 1; }
    const b = poseDe(o.a, obj) || antes, a = poseDe(o.de, obj) || antes || b;
    if (!b) throw new Error("teatrino: la toma " + o.n + " abre escena y necesita una pose en `camara.a`");
    antes = b;
    let accion = null;
    // `salir` e `irse` son del motor y valen para cualquier objeto. Con `salir` no se ve desde que abre su escena y sale de
    // un lado (de la caja, del sobre, del cohete que el mundo dibuja ahí) cuando la voz lo dice, con un rebote; con `irse`
    // se achica hacia un lado hasta que ya no está, y no vuelve en lo que queda de su escena
    // una acción empieza con su frase o, si trae su palabra (`t`), cuando la voz la dice; dura lo que quede de la frase o su `dur`
    const ac = o.accion || {}, lado = (x, d) => LADOS[x] || (Array.isArray(x) ? x : d), t0 = ac.t != null ? ac.t : o.t0;
    const mov0 = Math.max(0.3, Math.min(ac.dur || 1e9, ac.t != null ? Math.max(0.45, o.t1 - ac.t) : o.mov));
    const salir = ac.tipo === "salir" ? { t0, de: lado(ac.de, LADOS.izq), escala: ac.escala || 0.3, dur: ac.dur || 0.8 } : null;
    const irse = ac.tipo === "irse" ? { t0, a: lado(ac.a, LADOS.abajo), dur: ac.dur || 0.9 } : null;
    if (o.accion && o.accion.tipo !== "girar" && !salir && !irse) {  // una acción propia del objeto (desplegar, abrir…)
      if (!(obj.acciones && obj.acciones[o.accion.tipo])) throw new Error("teatrino: el objeto «" + obj.id + "» no tiene la acción «" + o.accion.tipo + "»");
      // `por_escena` (de la ficha): lo que hace solo vale en su escena; tras el corte, el objeto vuelve a su reposo
      const suya = (obj.por_escena || []).includes(o.accion.tipo), clave = obj.id + ":" + o.accion.tipo + (suya ? ":" + esc : "");
      accion = { tipo: o.accion.tipo, datos: o.accion, primera: !vistas.has(clave), t0, mov: mov0, suya };
      vistas.add(clave);
    }
    return { desde: o.desde != null ? o.desde : o.t0, t0: o.t0, mov: Math.max(0.001, o.mov), a, b, obj, accion, esc, salir, irse, quieta: !o.a || JSON.stringify(a) === JSON.stringify(b),
             giro: (o.accion && o.accion.tipo === "girar" && o.accion.grados) || 0, giroT0: t0, giroMov: mov0 };
  });
}
function tomaEn(t) {
  let k = 0;
  for (let i = 0; i < TOMAS.length; i++) if (TOMAS[i].desde <= t) k = i;   // desde que empieza su frase, no desde que arranca la cámara (`espera`)
  return TOMAS[k];
}
const poseEn = (o, t) => (o.quieta ? o.b : mezcla(o.a, o.b, entraSale(clamp01((t - o.t0) / o.mov))));
// Las acciones: cada objeto desde su reposo, cada acción ya empezada con su avance; sin estado. Antes de la PRIMERA acción
// de cada clase, el objeto ya está como ella empieza (plegado desde su primer cuadro, no de un salto).
function aplicaAcciones(t, escAhora) {
  for (const id in OBJS) if (OBJS[id].reposo) OBJS[id].reposo();
  for (const o of TOMAS) {
    if (!o.accion || (o.accion.suya && o.esc !== escAhora)) continue;
    if (t >= o.accion.t0) o.obj.acciones[o.accion.tipo](entraSale(clamp01((t - o.accion.t0) / o.accion.mov)), o.accion.datos);
    else if (o.accion.primera) o.obj.acciones[o.accion.tipo](0, o.accion.datos);
  }
}
const giroEn = (obj, t) => TOMAS.reduce((s, o) => s + (o.obj === obj && o.giro ? o.giro * entraSale(clamp01((t - o.giroT0) / o.giroMov)) : 0), 0);
function ponCamara(p) {
  const az = p.az * DEG, el = p.el * DEG, medio = Math.tan(FOV * DEG / 2);
  dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  camara.position.copy(dir).multiplyScalar(p.dist);
  mira.fromArray(p.mira).applyMatrix4(OBJ.grupo.matrixWorld);
  camara.up.set(0, 1, 0); camara.lookAt(mira); camara.updateMatrixWorld();
  const altoVisto = 2 * camara.position.distanceTo(mira) * medio;         // el encuadre: dónde cae el objeto en pantalla
  der.setFromMatrixColumn(camara.matrixWorld, 0); arr.setFromMatrixColumn(camara.matrixWorld, 1);
  mira.addScaledVector(der, -p.encuadre[0] * altoVisto * W / H).addScaledVector(arr, -p.encuadre[1] * altoVisto);
  camara.lookAt(mira); camara.rotateZ(p.giro * DEG); camara.updateMatrixWorld();
}
function aPantalla(p) { aux.copy(p).project(camara); return aux.z > 1 ? null : [(aux.x + 1) / 2 * W, (1 - aux.y) / 2 * H]; }
const anclaDe = (nombre) => { const a = OBJ.anclas[nombre]; return a ? aPantalla(aux.fromArray(a).applyMatrix4(OBJ.grupo.matrixWorld).clone()) : null; };

// ── los 2D: telones por mundo, papeles e instrumentos ────────────────────────────────────────────────────────────────
const svgTelones = document.getElementById("tt-telones"), svgPapel = document.getElementById("tt-papel"), halo = document.getElementById("tt-halo"), velo = document.getElementById("tt-velo");
const TITULARES = (M.capa && M.capa.titulares) || [], PIE_TITULAR = Z.tit_y + 0.16 * H;   // hasta dónde baja un titular de tres renglones
let MUNDOS = [], PAPELES = [], INSTRUMENTOS = [];
function armaDosD() {
  MUNDOS = TT.mundos.map((w) => {
    const mod = USADOS.mundos[w.id], g = document.createElementNS(NS, "g");
    const telones = mod.telones(W, H, kit).map((o) => {
      const n = document.createElementNS(NS, "g");
      if (o.sombra) n.setAttribute("filter", "url(#tt-som)");
      n.innerHTML = o.svg; g.appendChild(n);
      return { n, fondo: o.fondo, entra: o.entra, gira: o.gira };
    });
    svgTelones.appendChild(g);
    return { g, telones, referencia: mod.referencia || "heroe", desde: w.desde, hasta: w.hasta };
  });
  PAPELES = TT.papeles.map((p) => ({ p, v: USADOS.papeles[p.tipo].arma(svgPapel, p.datos || {}, kit) }));
  INSTRUMENTOS = TT.instrumentos.map((p) => ({ p, v: USADOS.instrumentos[p.tipo].arma(svgPapel, p.datos || {}, kit) }));
}

function renderAt(tiempo) {
  const t = Math.min(DUR, Math.max(0, tiempo)), toma = tomaEn(t), p = poseEn(toma, t);
  OBJ = toma.obj;
  aplicaAcciones(t, toma.esc);
  const sal = TOMAS.find((o) => o.salir && o.esc === toma.esc && o.obj === OBJ), va = TOMAS.find((o) => o.irse && o.esc === toma.esc && o.obj === OBJ);
  const dentro = (!!sal && t < sal.salir.t0) || (!!va && t >= va.irse.t0 + va.irse.dur);   // aún no ha salido, o ya se fue
  for (const id in OBJS) OBJS[id].grupo.visible = OBJS[id] === OBJ && !SIN_OBJETO && !dentro;   // en cada toma, un solo objeto
  OBJ.grupo.position.copy(OBJ.posBase); OBJ.grupo.scale.copy(OBJ.escBase);
  OBJ.grupo.rotation.y = OBJ.giroBase + giroEn(OBJ, t) * DEG;
  OBJ.grupo.updateMatrixWorld(true);
  ponCamara(p);
  if (sal && !dentro && t < sal.salir.t0 + sal.salir.dur) {   // saliendo: la cámara ya está puesta; el objeto llega a su sitio desde ese lado
    const k = saleRebote(clamp01((t - sal.salir.t0) / sal.salir.dur)), falta = (1 - k) * OBJ.radio;
    der.setFromMatrixColumn(camara.matrixWorld, 0); arr.setFromMatrixColumn(camara.matrixWorld, 1);
    OBJ.grupo.position.addScaledVector(der, sal.salir.de[0] * falta).addScaledVector(arr, sal.salir.de[1] * falta);
    OBJ.grupo.scale.multiplyScalar(lerp(sal.salir.escala, 1, k));
    OBJ.grupo.updateMatrixWorld(true);
  }
  if (va && !dentro && t >= va.irse.t0) {                     // yéndose: arranca despacio, se achica y ya no está
    const u = clamp01((t - va.irse.t0) / va.irse.dur), k = u * u * OBJ.radio;
    der.setFromMatrixColumn(camara.matrixWorld, 0); arr.setFromMatrixColumn(camara.matrixWorld, 1);
    OBJ.grupo.position.addScaledVector(der, va.irse.a[0] * k).addScaledVector(arr, va.irse.a[1] * k);
    OBJ.grupo.scale.multiplyScalar(lerp(1, 0.03, u * u));
    OBJ.grupo.updateMatrixWorld(true);
  }
  renderer.render(escena, camara);

  // telones del mundo que toca: cuanto más lejos, menos se mueven. Están en su sitio en la pose de referencia del objeto.
  const ref = OBJ.poses[(MUNDOS.find((w) => t >= w.desde && t < w.hasta) || MUNDOS[0]).referencia] || OBJ.poses.heroe || p;
  const zoom = ref.dist / p.dist;
  for (const w of MUNDOS) {
    const visto = t >= w.desde && t < w.hasta;
    w.g.style.visibility = visto ? "visible" : "hidden";
    if (!visto) continue;
    const dx = KX * ((ref.az || 0) - p.az), dy = KY * ((ref.el || 0) - p.el), tau = t - w.desde;
    for (const o of w.telones) {
      // al abrirse su escena un telón puede ENTRAR (se desliza desde `de` hasta su sitio) y GIRAR (unos grados y se queda):
      // el recorte de papel llega con la frase y después queda quieto
      let vivo = "";
      if (o.entra) { const k = 1 - sale(clamp01(tau / (o.entra.dur || 0.7))); vivo += ` translate(${(o.entra.de[0] * k).toFixed(2)} ${(o.entra.de[1] * k).toFixed(2)})`; }
      if (o.gira) vivo += ` rotate(${(o.gira.grados * sale(clamp01(tau / (o.gira.dur || 3)))).toFixed(3)} ${o.gira.cx} ${o.gira.cy})`;
      o.n.setAttribute("transform", `translate(${(o.fondo * dx).toFixed(2)} ${(o.fondo * dy).toFixed(2)}) translate(${W / 2} ${Z.centro_y}) scale(${Math.pow(zoom, o.fondo).toFixed(4)}) translate(${-W / 2} ${-Z.centro_y})` + vivo);
    }
  }
  const c = aPantalla(centro.set(0, 0, 0).applyMatrix4(OBJ.grupo.matrixWorld)) || [W / 2, Z.centro_y];
  const radio = OBJ.radio / (p.dist * Math.tan(FOV * DEG / 2)) * H / 2;
  halo.style.transform = `translate(${c[0].toFixed(1)}px, ${c[1].toFixed(1)}px) scale(${Math.min(2.4, Math.max(0.5, zoom)).toFixed(3)})`;
  halo.style.opacity = dentro ? "0" : clamp01(1 - (zoom - 1) / 3).toFixed(3);
  // autoarreglo: si el objeto cruza por detrás de un titular que se está viendo, un velo oscuro lo deja leer
  const conTitular = TITULARES.some((x) => t >= x.t && t < x.hasta);
  velo.style.opacity = (conTitular ? clamp01((PIE_TITULAR - (c[1] - radio)) / (0.1 * H)) : 0).toFixed(3);

  // `prisa` (del resolvedor): una pieza que no alcanzaba a terminar de entrar corre un poco más rápido
  for (const { p: q, v } of PAPELES) v.upd((t - q.t) * (q.prisa || 1), anclaDe(q.ancla), zoom, t >= q.t && t < q.hasta);
  const m = { ancla: anclaDe, centro: c, radio, zoom };
  for (const { p: q, v } of INSTRUMENTOS) v.upd((t - q.t) * (q.prisa || 1), m, t >= q.t && t < q.hasta);

  if (window.__capa) window.__capa(t, () => null, undefined);
}

// ── arranque: el mismo contrato de HyperFrames que motor.js y placa.js ───────────────────────────────────────────────
window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};
window.__hf.buildReady["maqueta"] = (async () => {
  await Promise.all([...(window.__capaFuentes || []), ...(TT.fuentes || [])].map((f) => document.fonts.load(f)));
  await document.fonts.ready;
  escena.environment = entorno();
  escena.environmentIntensity = 1.05;
  const clave = new THREE.DirectionalLight(color("--tt-luz"), 2.3); clave.position.set(-3, 4.2, 4);
  const contra = new THREE.DirectionalLight(color("--acento"), 2.1); contra.position.set(4.5, 1.6, -2.5);
  escena.add(clave, contra, new THREE.HemisphereLight(color("--ink"), color("--tt-fondo2"), 0.3));
  for (const id of Object.keys(USADOS.objetos)) {          // cada objeto, con los datos de su ficha (poses, anclas, radio, reposo)
    const ficha = TT.objetos[id] || {};
    const obj = Object.assign({ id, poses: {}, anclas: {}, radio: 1 }, USADOS.objetos[id].arma(THREE, kitDe(id), ficha.opciones || {}));
    for (const k of ["poses", "anclas", "radio", "por_escena"]) if (ficha[k]) obj[k] = ficha[k];
    if (ficha.rotacion) obj.grupo.rotation.set(ficha.rotacion[0], ficha.rotacion[1], ficha.rotacion[2]);
    obj.giroBase = obj.grupo.rotation.y; obj.posBase = obj.grupo.position.clone(); obj.escBase = obj.grupo.scale.clone();
    // el banco de pruebas mide el objeto por diferencia: una vez sin él y otra como silueta plana y clara
    if ((TT.oculta || []).includes("silueta")) { const plano = new THREE.MeshBasicMaterial({ color: color("--ink") }); obj.grupo.traverse((o) => { if (o.isMesh) o.material = plano; }); }
    obj.grupo.updateMatrixWorld(true);
    escena.add(obj.grupo);
    OBJS[id] = obj;
  }
  preparaTomas();
  armaDosD();
  OBJ = TOMAS[0].obj;
  ponCamara(poseEn(TOMAS[0], 0));
  await renderer.compileAsync(escena, camara);
  renderAt(0);
  window.__maquetaLista = true;
})();
window.__hf.buildReady["maqueta"].catch((e) => { window.__maqError = "TT_ERROR " + (e && e.stack ? String(e.stack).split("\n").slice(0, 3).join(" | ") : String(e)); console.error(window.__maqError); });
window.addEventListener("hf-seek", (e) => { if (window.__maquetaLista) renderAt(e.detail.time); });
window.__renderAt = renderAt;
