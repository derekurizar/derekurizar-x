// Motor de la maqueta 3D (/video-3d): three.js dibujado cuadro a cuadro por HyperFrames.
// Entrada única: window.MAQUETA, el maqueta.json ya RESUELTO por scripts/maqueta3d.py (lugares en unidades de la escena,
// cadenas de falla, caminos, cámara con su altura, colores del estilo y de la paleta, zona del formato). Aquí no hay red,
// reloj ni azar: cada cuadro es una función pura de t (el mismo t da el mismo cuadro).
//   1) mundo:   un MÓDULO de video/maqueta/mundos/<escala>.js (MAQ.MUNDOS: pais · ciudad · esquema; M.mundo.escala) que
//               construye el suelo y le da a las piezas ctx.altura(x, y), ctx.geo(lon, lat), la escala (ctx.unidad_m:
//               metros por unidad) y sus caminos y lugares con nombre (ctx.caminos, ctx.lugares). El núcleo no sabe de relieves
//   2) estilo:  un registro ESTILOS (modo del shader del suelo, cubos, brillos aditivos); cada mundo lo pinta a su modo
//   3) vocabulario: las piezas, los eventos, los objetos y los mundos son MÓDULOS (video/maqueta/<clase>/<tipo>.js, con su
//      ficha <tipo>.json; catálogo: design/sets3d/vocabulario.json) que se registran solos en window.MAQ antes de este
//      archivo. Aquí no hay ningún `tipo ===`: el núcleo los arma por su `orden` y en cada cuadro corre inicio → aplicar
//      (cada evento, en el orden del maqueta.json) → en. Contrato: referencias/diseno/maqueta3d.md («Añadir vocabulario»)
//   4) cuadro:  cámara por claves → vocabulario → render → capa 2D (capa.js)
// La escena: x = este, y = norte, altura hacia arriba → three (x, altura, −y), en la unidad del mundo (pais: km; ciudad y
// esquema: metros). Ningún color escrito aquí: todos llegan en MAQUETA.col (design/sets3d/estilos.json + design/tokens.json).
import * as THREE from "./three/three.module.js";

const M = window.MAQUETA;
const W = M.W, H = M.H, EXAG = M.exageracion, MU = M.mundo;
const COL = M.col, CFG = M.estilo_cfg;
const lin = (hex) => new THREE.Color(hex);                       // sRGB → lineal (ColorManagement)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// suave(a, b, x): smoothstep de x entre los BORDES a y b (0 antes de a, 1 después de b). Ojo con el orden: el valor va
// TERCERO (suave(x) o suave(x, a, b) dan NaN o una rampa al revés sin aviso; m418)
const suave = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const hash = (i, k = 0) => { let h = Math.imul((i | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((k | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };

// ---------- estilos: lo que cambia de uno a otro (el resto es el mismo código) ----------
// modo: rama del shader del relieve · cubos: relieve en columnas · aditivo: brillos que suman luz (de noche)
const ESTILOS = {
  color:    { modo: 0, cubos: false, aditivo: false },
  noche:    { modo: 1, cubos: false, aditivo: true },
  contorno: { modo: 2, cubos: false, aditivo: false },
  voxel:    { modo: 3, cubos: true,  aditivo: false },
  plano:    { modo: 4, cubos: false, aditivo: true },
  dia:      { modo: 0, cubos: false, aditivo: false, dia: true },   // escena de cerca de día: cielo, sol y sombra de contacto
};
if (!ESTILOS[M.estilo]) throw new Error("estilo sin motor three: " + M.estilo);
// LA HORA (mundo.hora: amanecer | dia | atardecer | noche, sobre un estilo con `horas`; scripts/maqueta3d.py la resuelve en
// CFG): el cielo, de dónde viene la luz, el tinte de todo lo que no emite luz, las luces encendidas y las estrellas.
// ES.noche = «es de noche: las luces están encendidas» (el estilo noche, o la hora noche de un estilo de día). Un módulo
// pregunta ES.noche para encender ventanas y faros, y ES.modo === 1 solo para elegir la paleta del estilo noche.
const ES = Object.assign({}, ESTILOS[M.estilo], { noche: ESTILOS[M.estilo].modo === 1 || !!CFG.noche, hora: CFG.hora || (ESTILOS[M.estilo].modo === 1 ? "noche" : "dia") });

const MUNDO = window.MAQ && window.MAQ.MUNDOS && window.MAQ.MUNDOS[MU.escala];
if (!MUNDO) throw new Error("mundo sin módulo: " + MU.escala + " (video/maqueta/mundos/" + MU.escala + ".js)");
const altura = (x, y) => ctx.altura(x, y);                       // la pone el mundo (unidades de la escena, ya exagerada)
const V3 = (x, y, lev = 0) => new THREE.Vector3(x, altura(x, y) + lev, -y);

// ---------- render ----------
const canvas = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(lin(COL.fondo), 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / H, 1, 4000);
camera.setViewOffset(W, H, 0, H / 2 - M.zona.centro_y, W, H);
const RES = new THREE.Vector2(W, H);

// GLSL común: ruido fijo por píxel (grano y tramado), fondo y niebla (la «encendida» de las fallas es del mundo pais)
// m603: el código de la luz de cielo entra al shader SOLO si el estilo la trae (cfg.hemi, que solo existe con oficio ≥ 2):
// compilarlo apagado ya movía el redondeo de la GPU un nivel en algunos píxeles de lo entregado
const HEMI_GLSL = !!(CFG.hemi && CFG.hemi.k > 0);
const GLSL_COMUN = `
  uniform vec3 cFondo, cFondo2; uniform vec2 uRes; uniform float uGrano;
  float ruido(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
  vec3 fondoEn(vec2 frag) { float v = frag.y / uRes.y; return mix(cFondo2, cFondo, smoothstep(0.0, 1.0, v)); }
  uniform vec2 uNiebla;                                  // unidades desde la cámara: dónde empieza y dónde termina de fundirse con el fondo
  uniform float uT;                                      // el segundo del cuadro
  float ruido2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);   // ruido suave (valor) de 2D
    float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453), b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
    float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453), d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
  uniform vec3 uHora;                                    // la hora: el color de la luz sobre todo lo que no emite (blanco de día)
  uniform sampler2D tSombra; uniform mat4 uSombraM; uniform float uSombraK, uSombraTx, uSombraTxW, uVolumen; uniform vec3 uLuzW;
  ${HEMI_GLSL ? "uniform float uHemi; uniform vec3 cHemiA, cHemiB;" : ""}   // m603: luz de cielo (solo en el shader si el estilo la trae)
  // la normal de la cara en pos, sacada de las derivadas (sin atributos) y vuelta hacia la cámara; cero en un punto sin cara
  vec3 caraN(vec3 pos) {
    vec3 dn = cross(dFdx(pos), dFdy(pos)); float ln = length(dn);
    if (ln < 1e-12) return vec3(0.0);
    vec3 n = dn / ln; return dot(n, cameraPosition - pos) < 0.0 ? -n : n;
  }
  // cuánta sombra cae en pos (0–1): la normal de la cara sale de las derivadas (sin atributos), así solo se oscurecen
  // las caras que miran a la luz (las otras ya vienen oscuras de su sombreado) y se corre el punto para no sombrearse sola
  float enSombra(vec3 pos, vec3 n) {
    if (uSombraK <= 0.0 || dot(n, n) < 0.5) return 0.0;          // un punto (un halo, una luz): sin cara, sin sombra
    float lam = dot(n, uLuzW);
    // el punto se corre por su normal (más cuanto más rasante le da la luz) y un poco hacia la luz: sin rayas en las caras
    vec4 q = uSombraM * vec4(pos + n * uSombraTxW * (1.5 + 3.0 * (1.0 - clamp(lam, 0.0, 1.0))) + uLuzW * uSombraTxW * 1.0, 1.0);
    vec3 p = q.xyz / q.w * 0.5 + 0.5;
    if (p.x < 0.002 || p.x > 0.998 || p.y < 0.002 || p.y > 0.998 || p.z > 1.0) return 0.0;
    float bias = 0.0006, s = 0.0;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
      s += step(texture2D(tSombra, p.xy + vec2(float(i), float(j)) * uSombraTx * 1.3).r, p.z - bias);
    float borde = smoothstep(0.0, 0.06, min(min(p.x, 1.0 - p.x), min(p.y, 1.0 - p.y)));   // se desvanece en la orilla del mapa
    return s / 9.0 * smoothstep(0.08, 0.35, lam) * borde;
  }
  // LUZ CON VOLUMEN (uVolumen): el cielo alumbra lo que mira hacia arriba y lo que mira al suelo queda más oscuro
  vec3 niebla(vec3 c, vec3 pos, vec2 frag) {
    float luz = 1.0;
    if (uSombraK > 0.0 || uVolumen > 0.0) { vec3 n = caraN(pos);
      luz = (1.0 - uSombraK * enSombra(pos, n)) * (1.0 + uVolumen * (n.y * 0.5 - 0.16) * step(0.5, dot(n, n))); }
    // m603 (cfg.hemi, oficio ≥ 2): LUZ DE CIELO. Lo que mira arriba toma el tinte cálido del estilo y lo que mira al suelo el
    // frío, con la luminancia normalizada (volumen, no otra paleta); un punto sin cara (un halo) no cambia
    ${HEMI_GLSL ? `if (uHemi > 0.0) { vec3 n = caraN(pos);
      if (dot(n, n) > 0.5) { vec3 h = mix(cHemiB, cHemiA, n.y * 0.5 + 0.5); c *= mix(vec3(1.0), h / max(dot(h, vec3(0.2126, 0.7152, 0.0722)), 1e-4), uHemi); } }` : ""}
    return mix(c * uHora * luz, fondoEn(frag), smoothstep(uNiebla.x, uNiebla.y, distance(pos, cameraPosition)));
  }
  vec3 salida(vec3 c, vec2 frag) {   // lineal → sRGB + grano fijo
    c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));
    return c + (ruido(frag) - 0.5) * uGrano;   // m602 (medido): el grano sigue fijo; atado al cuadro costaba ×3.7 y perdía el tramado al recomprimir
  }`;
const NIEBLA = new THREE.Vector2(3000, 9000);
// SOMBRAS REALES (estilos con cfg.sombras, en mundos de cerca): un mapa de profundidad desde la luz, que TODAS las
// superficies leen en niebla() (GLSL_COMUN), sin tocar los módulos. Estos uniformes se comparten (la misma referencia en
// cada material) y se llenan más abajo, cuando existen la luz y la cámara.
const U_SOMBRA = { tSombra: { value: null }, uSombraM: { value: new THREE.Matrix4() }, uSombraK: { value: 0 }, uLuzW: { value: new THREE.Vector3(0, 1, 0) }, uSombraTx: { value: 1 / 2048 }, uSombraTxW: { value: 0.1 }, uVolumen: { value: 0 },
  uHemi: { value: 0 }, cHemiA: { value: new THREE.Color(1, 1, 1) }, cHemiB: { value: new THREE.Color(1, 1, 1) } };
const UT = { value: 0 };   // el segundo del cuadro, para lo que se mueve solo en un shader (las nubes, el brillo del agua): función pura de t
const TINTE = (() => { const t = CFG.tinte || [1, 1, 1]; return new THREE.Vector3(t[0], t[1], t[2]); })();
const uComun = () => ({ cFondo: { value: lin(COL.fondo) }, cFondo2: { value: lin(COL.fondo2) }, uRes: { value: RES }, uGrano: { value: CFG.grano }, uNiebla: { value: NIEBLA }, uHora: { value: TINTE }, uT: UT, ...U_SOMBRA });

// fondo: un triángulo a pantalla completa (degradado del estilo + grano)
{
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  // de noche (CFG.estrellas): estrellas fijas en la mitad alta del cielo (un punto por celda, por su hash; sin parpadeo)
  // de día (CFG.nubes, 0–1): nubes que derivan despacio en la parte alta del cielo (ruido suave; puras de t)
  const m = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uEstrellas: { value: CFG.estrellas ? 1 : 0 }, uNubes: { value: CFG.nubes || 0 }, cNube: { value: lin(COL.costa || COL.secundario) } }, depthTest: false, depthWrite: false,
    vertexShader: "void main(){ gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: GLSL_COMUN + `uniform float uEstrellas, uNubes; uniform vec3 cNube;
      void main(){ vec3 c = fondoEn(gl_FragCoord.xy);
        if (uNubes > 0.0) { vec2 q = gl_FragCoord.xy / uRes.x; q.x += uT * 0.004;
          float n = ruido2(q * vec2(3.0, 7.0)) * 0.6 + ruido2(q * vec2(7.0, 15.0) + 9.0) * 0.3 + ruido2(q * vec2(15.0, 31.0) + 4.0) * 0.1;
          float alto = smoothstep(0.52, 0.8, gl_FragCoord.y / uRes.y);
          c = mix(c, cNube * uHora + c * (vec3(1.0) - uHora) * 0.4, smoothstep(0.52, 0.74, n) * alto * uNubes); }
        if (uEstrellas > 0.5) { vec2 g = gl_FragCoord.xy / 9.0; vec2 id = floor(g); float h = ruido(id * 9.0 + 3.0);
          vec2 o = vec2(ruido(id * 9.0 + 17.0), ruido(id * 9.0 + 41.0)) * 0.7 + 0.15;
          float d = length(fract(g) - o), alto = smoothstep(0.45, 0.95, gl_FragCoord.y / uRes.y);
          c += vec3(0.9, 0.92, 1.0) * step(0.965, h) * (1.0 - smoothstep(0.04, 0.16, d)) * alto * (0.35 + 0.65 * ruido(id * 9.0 + 71.0)); }
        gl_FragColor = vec4(salida(c, gl_FragCoord.xy), 1.0); }` });
  const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = -10; q.userData.cielo = true; scene.add(q);
  // el plano exterior: el mundo sigue más allá de la caja del relieve (mar hondo) hasta fundirse con el fondo a lo lejos,
  // para que el 3D llegue a los bordes del lienzo
  const gp = new THREE.PlaneGeometry(MU.plano.lado, MU.plano.lado); gp.rotateX(-Math.PI / 2);
  const mp = new THREE.ShaderMaterial({ uniforms: { ...uComun(), cExterior: { value: lin(COL.exterior) } }, depthTest: false, depthWrite: false,
    vertexShader: "varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: GLSL_COMUN + "uniform vec3 cExterior; varying vec3 vPos; void main(){ gl_FragColor = vec4(salida(niebla(cExterior, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
  const plano = new THREE.Mesh(gp, mp); plano.position.y = MU.plano.y; plano.frustumCulled = false; plano.renderOrder = -9; scene.add(plano);
}

// ---------- geometría de polilíneas (la usan los módulos) ----------
function puntoEnS(cad, s) {                                      // [x, y] en la cadena a s (unidades) de su inicio
  if (s <= cad[0][2]) return [cad[0][0], cad[0][1]];
  for (let i = 0; i < cad.length - 1; i++) { const a = cad[i], b = cad[i + 1];
    if (s <= b[2]) { const u = (s - a[2]) / Math.max(1e-6, b[2] - a[2]); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; } }
  const z = cad[cad.length - 1]; return [z[0], z[1]];
}
function distCadena(cad, x, y) {                                 // distancia (unidades) de un punto a la cadena (sin los saltos)
  let m = 1e9;
  for (let i = 0; i < cad.length - 1; i++) { const a = cad[i], b = cad[i + 1]; if (a[3]) continue;
    const dx = b[0] - a[0], dy = b[1] - a[1], h = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / Math.max(1e-9, dx * dx + dy * dy));
    m = Math.min(m, Math.hypot(x - a[0] - dx * h, y - a[1] - dy * h)); }
  return m;
}
// LA ALTURA POR PUNTO DE UN CAMINO (m372/m378): una cadena puede traer un quinto valor por punto, [x, y, s, salto, z]: la
// altura del camino SOBRE EL SUELO DEL MUNDO (ctx.suelo, sin relieve de pieza), en unidades de la escena (un tablero, una
// rampa). El cuarto sigue siendo el salto. La leen flujo y actor (vía flota.poner {z}), pegar (las cintas) y la cámara
// que sigue a un móvil. Sin él (null), lo de siempre: la altura del suelo con el relieve de pieza.
function zEnS(cad, s) {
  if (!cad || cad.length < 2 || !cad.some((q) => q[4] !== undefined && q[4] !== null)) return null;
  const z = (q) => +q[4] || 0;
  if (s <= cad[0][2]) return z(cad[0]);
  for (let i = 0; i < cad.length - 1; i++) { const a = cad[i], b = cad[i + 1];
    if (s <= b[2]) { const u = (s - a[2]) / Math.max(1e-6, b[2] - a[2]); return z(a) + (z(b) - z(a)) * u; } }
  return z(cad[cad.length - 1]);
}
function enCadena(cad, s) {                                      // {x, y, dx, dy, z}: punto a s, su dirección (unitaria) y su altura propia (null: sin ella); null sin cadena
  if (!cad || cad.length < 2) return null;
  const L = cad[cad.length - 1][2], sc = clamp(s, 0, L);
  let i = 0; while (i < cad.length - 2 && sc > cad[i + 1][2]) i++;
  const a = cad[i], b = cad[i + 1], d = Math.max(1e-9, Math.hypot(b[0] - a[0], b[1] - a[1])), [x, y] = puntoEnS(cad, sc);
  return { x, y, dx: (b[0] - a[0]) / d, dy: (b[1] - a[1]) / d, z: zEnS(cad, sc) };
}

// ---------- cintas: líneas con ancho en píxeles, pegadas al relieve (las usan falla, frontera, ruta…) ----------
const VERT_CINTA = `
  attribute vec3 aPrev, aNext; attribute float aLado, aS;
  uniform vec2 uRes; uniform float uAncho;
  varying float vLado, vS;
  void main() {
    mat4 pv = projectionMatrix * modelViewMatrix;
    vec4 c = pv * vec4(position, 1.0), a = pv * vec4(aPrev, 1.0), b = pv * vec4(aNext, 1.0);
    vec2 d = b.xy / max(b.w, 1e-3) * uRes - a.xy / max(a.w, 1e-3) * uRes;
    float l = length(d); d = l > 1e-5 ? d / l : vec2(1.0, 0.0);
    c.xy += vec2(-d.y, d.x) * aLado * uAncho * 2.0 / uRes * c.w;
    gl_Position = c; vLado = aLado; vS = aS;
  }`;
function geoCinta(pts) {   // pts: [{v: Vector3, s, salto}] (salto: después de este punto no hay tramo)
  const n = pts.length, pos = [], prev = [], next = [], lado = [], ss = [], idx = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i].v;
    const a = i > 0 && !pts[i - 1].salto ? pts[i - 1].v : null, b = i < n - 1 && !pts[i].salto ? pts[i + 1].v : null;
    const pa = a || p.clone().multiplyScalar(2).sub(b || p), pb = b || p.clone().multiplyScalar(2).sub(a || p);
    for (const l of [1, -1]) { pos.push(p.x, p.y, p.z); prev.push(pa.x, pa.y, pa.z); next.push(pb.x, pb.y, pb.z); lado.push(l); ss.push(pts[i].s); }
    if (b) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
  g.setAttribute("position", F(pos, 3)); g.setAttribute("aPrev", F(prev, 3)); g.setAttribute("aNext", F(next, 3));
  g.setAttribute("aLado", F(lado, 1)); g.setAttribute("aS", F(ss, 1)); g.setIndex(idx);
  return g;
}
// densifica una polilínea [[x, y, s?, salto?, z?]] a pasos de ≤ `paso` (unidades de la escena) y la pega al suelo; con
// `z` (el quinto valor, m372) va a esa altura sobre el suelo del mundo (ctx.suelo) en vez de sobre el relieve
function pegar(cad, paso, lev) {
  const out = []; let s = 0;
  const conZ = cad.some((q) => q[4] !== undefined && q[4] !== null);
  const P = (x, y, z) => conZ ? new THREE.Vector3(x, (ctx.suelo || altura)(x, y) + z + lev, -y) : V3(x, y, lev);
  for (let i = 0; i < cad.length; i++) {
    const a = cad[i], b = cad[i + 1], za = +a[4] || 0;
    out.push({ v: P(a[0], a[1], za), s: a[2] !== undefined ? a[2] : s, salto: !!a[3] || !b });
    if (!b) break;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), zb = +b[4] || 0;
    if (!a[3]) { const k = Math.ceil(L / paso);
      for (let j = 1; j < k; j++) { const u = j / k, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
        out.push({ v: P(x, y, za + (zb - za) * u), s: a[2] !== undefined ? a[2] + (b[2] - a[2]) * u : s + L * u, salto: false }); } }
    s += L;
  }
  return out;
}
const cintas = [];   // {mat, base, alfa}: el núcleo les ajusta el ancho a la distancia en cada cuadro
function cintaSimple(pts, color, ancho, alfa, orden, extra = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uComun(), uAncho: { value: ancho }, cColor: { value: lin(color) }, uAlfa: { value: alfa }, uRaya: { value: extra.raya || 0 } },
    vertexShader: VERT_CINTA, transparent: true, depthWrite: false, depthTest: extra.oculta !== false,
    fragmentShader: `uniform vec3 cColor; uniform float uAlfa, uRaya; varying float vLado, vS;
      void main(){ float a = uAlfa * smoothstep(0.0, 0.5, 1.0 - abs(vLado)); if (uRaya > 0.0) a *= step(fract(vS / uRaya), 0.55);
        vec3 c = cColor; c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, a); }` });
  const m = new THREE.Mesh(geoCinta(pts), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
  const c = { mat, base: ancho, alfa }; cintas.push(c); return c;
}

// m305: la cinta de un módulo con su propio shader (VERT_CINTA + su fragmentShader) entra a la misma lista: el núcleo le
// ajusta el ancho a la distancia como a las suyas, sin que el módulo copie la fórmula
function registrarCinta(mat, base, alfa = 1) { const c = { mat, base, alfa }; cintas.push(c); return c; }

// LAS ARISTAS (m352): segmentos sueltos [x0, y0, z0, x1, y1, z1, …] (ya en three: y arriba, z = −norte) como líneas de
// ANCHO EN PÍXELES (una LineSegments de WebGL siempre mide 1 px: de lejos el grabado de `contorno` no se nota). El núcleo
// les ajusta el ancho a la distancia como a las cintas; se tapan con lo que tienen delante y no proyectan sombra. Con
// px ≤ 0 devuelve la LineSegments de 1 px de siempre (lo de antes no cambia).
function aristas(pos, { color, px = 0, alfa = 1, orden = 3 } = {}) {
  if (!(px > 0)) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: lin(color), transparent: true, opacity: alfa }));
    l.frustumCulled = false; l.renderOrder = orden; scene.add(l); return l;
  }
  const pts = [];
  for (let i = 0; i + 5 < pos.length; i += 6) {
    pts.push({ v: new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2]), s: 0, salto: false });
    pts.push({ v: new THREE.Vector3(pos[i + 3], pos[i + 4], pos[i + 5]), s: 0, salto: true });
  }
  const c = cintaSimple(pts, color, px, alfa, orden);
  c.mat.polygonOffset = true; c.mat.polygonOffsetFactor = -1; c.mat.polygonOffsetUnits = -4;
  return c;
}

const LINEAS = {};    // id de pieza → cinta: «resaltar» la pieza sube su alfa (ctx.linea(id, cinta))

// [estilo:voxel] el LADO del bloque depende de qué tan cerca pasa la cámara (m390). El relieve se parte en bloques de
// VOXEL_B × VOXEL_B celdas (≈ 4.3 km en el set de Guatemala: el país entero se lee en cubos); donde la cámara baja, cada
// bloque se subdivide en columnas de 3, 2 o 1 celdas, para que un lago o un cauce chico no queden partidos por dos
// escalones del tamaño del cuadro. voxelLado(bi, bj, rejilla) → 6 | 3 | 2 | 1 para el bloque (bi, bj): el más fino que pide
// algún instante de la cámara (muestreada cada 0.5 s) que mira a menos de 2.5 distancias de él. Lo usan mundos/pais.js (las
// columnas) y superficieVista (donde se posan las piezas): la misma función, la misma superficie. Puro: sale de la cámara.
const VOXEL_B = 6;
let VOXEL_CAM = null;
function voxelLado(bi, bj, G) {
  if (!VOXEL_CAM) { VOXEL_CAM = [];
    for (let t = 0; t <= M.dur + 0.01; t += 0.5) { const c = camaraEn(Math.min(t, M.dur)), d = c.dist * MU.km;
      const b = d < 30 ? 1 : d < 60 ? 2 : d < 120 ? 3 : 6; if (b < VOXEL_B) VOXEL_CAM.push([c.x, c.y, 2.5 * c.dist, b]); } }
  if (!VOXEL_CAM.length) return VOXEL_B;
  const x = G.X0 + (bi + 0.5) * VOXEL_B * G.CX, y = G.Y1 - (bj + 0.5) * VOXEL_B * G.CY; let b = VOXEL_B;
  for (const q of VOXEL_CAM) if (q[3] < b && Math.hypot(x - q[0], y - q[1]) <= q[2]) b = q[3];
  return b;
}
// [/estilo:voxel]
// ---------- el suelo que se VE (m305) ----------
// mundos/pais.js arma la malla del relieve con una celda de cada dos (en voxel, columnas de 6 × 6 celdas): un punto entre
// dos vértices queda debajo o encima de lo que se ve si se posa con ctx.altura. superficieVista(base) da esa misma
// superficie (exacta en los centros de celda) sobre `base`; ctx.sueloVisto(x, y) es la del suelo del mundo SIN el relieve de
// pieza (lo que necesitan los conos y los lagos). Solo en un mundo con relieve (pais); en los demás, la altura misma.
// m353: un mundo cuya malla de suelo es otra rejilla (ciudad: una celda por vértice) la publica en ctx.rejillaSuelo
// {X0, Y1, CX, CY, ancho, alto, paso} y sueloVisto la sigue igual (triángulo a triángulo).
function superficieVista(base) {
  const G = ctx.rejillaSuelo, R = M.relieve;
  let X0, Y1, CX, CY, ANCHO, ALTO, PASO = 2, cubos = ES.cubos;
  if (G) { ({ X0, Y1, CX, CY } = G); ANCHO = G.ancho; ALTO = G.alto; PASO = G.paso || 1; cubos = false; }
  else {
    if (!R || !R.proyeccion || !R.caja) return base;
    const P = R.proyeccion, C = R.caja;
    X0 = (C.lon_min - P.lon0) * P.km_lon; const X1 = (C.lon_max - P.lon0) * P.km_lon; Y1 = (C.lat_max - P.lat0) * P.km_lat; const Y0 = (C.lat_min - P.lat0) * P.km_lat;
    CX = (X1 - X0) / R.ancho; CY = (Y1 - Y0) / R.alto; ANCHO = R.ancho; ALTO = R.alto;
  }
  const celda = (ci, cj) => base(X0 + (ci + 0.5) * CX, Y1 - (cj + 0.5) * CY);
  const R2 = { ancho: ANCHO, alto: ALTO };
  if (cubos) {   // voxel: el tope de la columna (la media del bloque en escalones de 300 m); el lado del bloque, voxelLado
    const R = R2;
    const B = VOXEL_B, paso = 0.3 * EXAG, memo = new Map(), nbx = Math.floor(R.ancho / B), nby = Math.floor(R.alto / B);
    return (x, y) => {
      const fx = (x - X0) / CX, fy = (Y1 - y) / CY;
      const bi = clamp(Math.floor(fx / B), 0, nbx - 1), bj = clamp(Math.floor(fy / B), 0, nby - 1), b = voxelLado(bi, bj, { X0, Y1, CX, CY });
      const si = clamp(Math.floor((fx - bi * B) / b), 0, B / b - 1), sj = clamp(Math.floor((fy - bj * B) / b), 0, B / b - 1);
      const k = (bj * nbx + bi) * 36 + sj * 6 + si;
      if (!memo.has(k)) { let s = 0, n = 0;
        for (let q = 0; q < b; q++) for (let a = 0; a < b; a++) { const h = celda(bi * B + si * b + a, bj * B + sj * b + q); s += h; if (h > 0) n++; }
        memo.set(k, n > b * b / 2 ? Math.max(1, Math.round(s / (b * b) / paso)) * paso : paso * 0.35); }
      return memo.get(k);
    };
  }
  const nx = Math.floor((ANCHO - 1) / PASO) + 1, ny = Math.floor((ALTO - 1) / PASO) + 1;
  return (x, y) => {   // el triángulo de la malla que pisa (x, y): a–b arriba, c–d abajo, diagonal b–c
    const fi = clamp(((x - X0) / CX - 0.5) / PASO, 0, nx - 1.0001), fj = clamp(((Y1 - y) / CY - 0.5) / PASO, 0, ny - 1.0001);
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    const a = celda(i * PASO, j * PASO), b = celda((i + 1) * PASO, j * PASO), c = celda(i * PASO, (j + 1) * PASO), d = celda((i + 1) * PASO, (j + 1) * PASO);
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  };
}
let SUELO_VISTO = null, SUELO_MUNDO = null;

// ---------- superficies de mundo (las usan los mundos ciudad y esquema y sus piezas: calles, edificios, agua, zona,
// carretera): geometría en unidades de la escena posada sobre el suelo, con color por vértice. Nada de esto se crea en
// un mundo «pais» si sus piezas no lo piden.
// TONOS: los colores de una ciudad en cada estilo, mezclados de los del estilo (ningún color nuevo)
const TONOS = (() => {
  const C = (k) => lin(COL[k]), T = {};
  if (ES.modo === 1) {                 // noche: suelo casi negro, calles que apenas brillan, techos claros
    T.suelo = C("exterior").lerp(C("tierra_baja"), 0.16); T.verde = T.suelo.clone().lerp(C("tierra_media"), 0.2);
    T.calle = T.suelo.clone().lerp(C("costa"), 0.22); T.calle_mayor = T.suelo.clone().lerp(C("costa"), 0.5);
    T.muro = C("exterior").lerp(C("tierra_baja"), 0.32); T.techo = C("tierra_baja").lerp(C("tierra_media"), 0.45);
    T.asfalto = C("exterior").lerp(C("linea"), 0.6); T.raya = C("costa"); T.central = C("luces"); T.borde = C("costa");
    T.agua = C("mar").lerp(C("costa"), 0.1); T.arena = C("tierra_media").lerp(C("exterior"), 0.55); T.pavimento = T.suelo.clone().lerp(C("costa"), 0.08);
    T.campo = T.suelo.clone().lerp(C("tierra_baja"), 0.25); T.campo2 = T.suelo.clone().lerp(C("tierra_media"), 0.3);
  } else if (ES.modo === 4) {          // plano: caras del color del fondo y todo en línea clara
    T.suelo = C("tierra_baja"); T.verde = T.suelo.clone().lerp(C("linea"), 0.1);
    T.calle = T.suelo.clone().lerp(C("linea"), 0.22); T.calle_mayor = T.suelo.clone().lerp(C("linea"), 0.45);
    T.muro = C("tierra_baja").lerp(C("linea"), 0.05); T.techo = C("tierra_baja").lerp(C("linea"), 0.12);
    T.asfalto = C("tierra_baja").lerp(C("linea"), 0.08); T.raya = C("linea"); T.central = C("linea"); T.borde = C("linea");
    T.agua = C("mar_hondo"); T.arena = T.suelo.clone().lerp(C("linea"), 0.06); T.pavimento = T.suelo.clone().lerp(C("linea"), 0.04);
    T.campo = T.suelo.clone().lerp(C("linea"), 0.05); T.campo2 = T.suelo.clone().lerp(C("linea"), 0.1);
  } else if (ES.dia) {                 // dia: la escena de cerca con luz de sol: pasto y tierra, caminos de tierra, muros claros, teja
    T.suelo = C("tierra_baja").lerp(C("tierra_media"), 0.22); T.verde = C("tierra_baja");
    T.calle = C("tierra_media").lerp(C("costa"), 0.3); T.calle_mayor = C("linea").lerp(C("costa"), 0.55);
    T.muro = C("costa").lerp(C("tierra_alta"), 0.18); T.techo = C("mal").lerp(C("tierra_media"), 0.45);
    T.asfalto = C("linea").lerp(C("costa"), 0.35); T.raya = C("costa"); T.central = C("luces"); T.borde = C("costa");
    T.agua = C("mar"); T.arena = C("tierra_alta").lerp(C("costa"), 0.4); T.pavimento = C("costa").lerp(C("linea"), 0.25);
    T.campo = C("tierra_baja"); T.campo2 = C("tierra_baja").lerp(C("tierra_media"), 0.4);
  } else {                             // color, contorno, voxel: suelo claro, calles más claras, edificios de papel
    T.suelo = C("tierra_media").lerp(C("fondo"), 0.62); T.verde = C("tierra_baja");
    T.calle = C("fondo").lerp(C("costa"), 0.6); T.calle_mayor = C("costa");
    T.muro = C("fondo").lerp(C("linea"), 0.1); T.techo = C("fondo").lerp(C("costa"), 0.6);
    T.asfalto = C("linea").lerp(C("fondo"), 0.3); T.raya = C("costa"); T.central = C("luces"); T.borde = C("costa");
    T.agua = C("mar"); T.arena = C("tierra_media").lerp(C("costa"), 0.45); T.pavimento = T.suelo.clone().lerp(C("costa"), 0.4);
    T.campo = C("tierra_baja"); T.campo2 = C("tierra_baja").lerp(C("tierra_media"), 0.55);
  }
  T.acento = C("acento"); T.secundario = C("secundario"); T.linea = C("linea");
  // el estado de una vía (trazo: bien · medio · mal): colores del estilo (estilos.json); sin ellos, del acento y el texto
  T.bien = COL.bien ? C("bien") : C("secundario"); T.medio = COL.medio ? C("medio") : C("luces"); T.mal = COL.mal ? C("mal") : C("acento");
  // carrocerías de los objetos que se mueven (variantes por semilla): claras sobre la noche, de tinta sobre los fondos claros
  T.vehiculos = ES.modo === 1 || ES.modo === 4
    ? [T.secundario.clone().multiplyScalar(0.8), T.techo.clone().multiplyScalar(1.25), C("costa"), C("tierra_alta").multiplyScalar(0.8), T.secundario.clone().multiplyScalar(0.5)]
    : [T.linea.clone().lerp(C("fondo"), 0.25), C("costa").multiplyScalar(0.8), C("tierra_baja"), T.linea.clone().lerp(C("costa"), 0.5), C("fondo").multiplyScalar(0.9)];
  return T;
})();
// la luz de las superficies de mundo: la del estilo (CFG.luz), estilizada para que las caras de un edificio se separen
const LUZ_DIR = (() => { const az = CFG.luz.azimut * Math.PI / 180, el = CFG.luz.elevacion * Math.PI / 180;
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); })();
function sombra(nx, ny, nz) {        // factor de luz de una cara con normal (nx, ny, nz) en three (y arriba)
  const lam = Math.max(0, nx * LUZ_DIR.x + ny * LUZ_DIR.y + nz * LUZ_DIR.z);
  if (ES.modo === 2) return lam < 0.22 ? 0.62 : lam < 0.62 ? 0.82 : 1.0;      // contorno: tres tonos
  return 0.5 + 0.62 * lam;
}
// m597 · EL PIE (cfg.pie, 0–1, solo en el `cfg.oficio` de los estilos de cerca): una cara VERTICAL de malla.pared o
// malla.caja que nace en su suelo se parte a PIE_M metros y su borde de abajo se oscurece (contacto con el suelo sin pase
// extra, por color de vértice). P: las cuatro esquinas de la cara (columnas 0–3 y 1–2); sin `pie`, la cara de siempre
const PIE = MU.escala !== "pais" ? clamp(CFG.pie || 0) : 0, PIE_M = 0.6;
function caraPie(acc, P, k, col, apoyada) {
  const q = acc.pos.length / 3, H = Math.abs(P[3][1] - P[0][1]);
  if (!(PIE > 0) || !apoyada || !(H > 1e-6)) {
    for (const p of P) { acc.pos.push(p[0], p[1], p[2]); acc.col.push(col.r * k, col.g * k, col.b * k); }
    acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); return;
  }
  const abajo = P[0][1] <= P[3][1], hp = Math.min(PIE_M / MU.unidad_m, H * 0.5), f = abajo ? hp / H : 1 - hp / H;
  const L = (a, b) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], m03 = L(P[0], P[3]), m12 = L(P[1], P[2]);
  [P[0], P[1], m12, m03, m03, m12, P[2], P[3]].forEach((p, i) => { const kk = k * ((abajo ? i < 2 : i > 5) ? 1 - PIE : 1);
    acc.pos.push(p[0], p[1], p[2]); acc.col.push(col.r * kk, col.g * kk, col.b * kk); });
  acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3, q + 4, q + 5, q + 6, q + 4, q + 6, q + 7);
}
const malla = {
  // un acumulador: posiciones, colores e índices; `geometria(acc)` lo vuelve BufferGeometry
  nueva: () => ({ pos: [], col: [], idx: [] }),
  // una banda de `ancho` (unidades) a lo largo de pts [[x, y], …], densificada cada ≤ `paso` y posada sobre el suelo + lev
  banda(acc, pts, ancho, lev, paso, color) {
    const d = [];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / paso));
      for (let j = 0; j < k; j++) d.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
    d.push(pts[pts.length - 1]);
    if (d.length < 2) return;
    const base = acc.pos.length / 3, h = ancho / 2;
    for (let i = 0; i < d.length; i++) {
      const a = d[Math.max(0, i - 1)], b = d[Math.min(d.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / L * h, ny = (b[0] - a[0]) / L * h, [x, y] = d[i];
      for (const s of [1, -1]) { const px = x + nx * s, py = y + ny * s; acc.pos.push(px, ctx.suelo(px, py) + lev, -py); acc.col.push(color.r, color.g, color.b); }
      if (i) { const q = base + 2 * i; acc.idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
    }
  },
  // un polígono [x0, y0, x1, y1, …] relleno, posado sobre el suelo DEL MUNDO + lev (cada vértice a su altura). Las superficies
  // (banda y polígono: suelos, calles, zonas, agua) no siguen el relieve de una pieza: son triángulos grandes y saldrían como losas
  poligono(acc, flat, lev, color) {
    const pts = []; for (let i = 0; i + 1 < flat.length; i += 2) pts.push(new THREE.Vector2(flat[i], flat[i + 1]));
    if (pts.length < 3) return;
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const base = acc.pos.length / 3;
    for (const p of pts) { acc.pos.push(p.x, ctx.suelo(p.x, p.y) + lev, -p.y); acc.col.push(color.r, color.g, color.b); }
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) acc.idx.push(base + t[0], base + t[1], base + t[2]);
  },
  // m377: una PARED vertical a lo largo de pts [[x, y, z?], …] (bordillos, separadores, barandas, muros): de lev0 a lev1
  // (unidades) sobre el suelo del mundo + el z del punto (si lo trae: un tablero), sombreada por la luz del estilo. Con
  // `grosor` (unidades) es un muro con sus dos caras, su canto arriba y sus dos cabos; sin él, una cara (la de la
  // izquierda del sentido de pts; `lado: -1`, la otra). `paso`: densifica (la base sigue el suelo).
  pared(acc, pts, lev0, lev1, color, { grosor = 0, lado = 1, paso = 0 } = {}) {
    let d = pts;
    if (paso > 0) { d = [];
      for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / paso)), za = +a[2] || 0, zb = +b[2] || 0;
        for (let j = 0; j < k; j++) d.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k, za + (zb - za) * j / k]); }
      d.push(pts[pts.length - 1]); }
    if (d.length < 2) return;
    const n = d.length, h = grosor / 2;
    const nor = (i) => { const a = d[Math.max(0, i - 1)], b = d[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; };
    const cara = (P, nx, ny, nz) => { const k = sombra(nx, ny, nz), q = acc.pos.length / 3;
      if (PIE > 0 && ny === 0) return caraPie(acc, P, k, color, lev0 <= 0.3 / MU.unidad_m);   // m597: el pie de la cara vertical
      for (const p of P) { acc.pos.push(p[0], p[1], p[2]); acc.col.push(color.r * k, color.g * k, color.b * k); }
      acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
    const pie = (x, y, z, lev) => [x, ctx.suelo(x, y) + z + lev, -y];
    // un costado: corrido o (lado ±1) a la mitad del grosor
    const costado = (s) => {
      for (let i = 0; i < n - 1; i++) {
        const a = d[i], b = d[i + 1], na = nor(i), nb = nor(i + 1), ax = a[0] + na[0] * h * s, ay = a[1] + na[1] * h * s, bx = b[0] + nb[0] * h * s, by = b[1] + nb[1] * h * s;
        const za = +a[2] || 0, zb = +b[2] || 0, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        const P = [pie(ax, ay, za, lev0), pie(bx, by, zb, lev0), pie(bx, by, zb, lev1), pie(ax, ay, za, lev1)];
        if (s < 0) P.reverse();
        cara(P, -dy / L * s, 0, -dx / L * s);                      // normal hacia ese lado (en three: x, y arriba, z = −norte)
      }
    };
    if (!(grosor > 0)) { costado(lado); return; }
    costado(1); costado(-1);
    for (let i = 0; i < n - 1; i++) {                               // el canto de arriba
      const a = d[i], b = d[i + 1], na = nor(i), nb = nor(i + 1), za = +a[2] || 0, zb = +b[2] || 0;
      cara([pie(a[0] + na[0] * h, a[1] + na[1] * h, za, lev1), pie(a[0] - na[0] * h, a[1] - na[1] * h, za, lev1), pie(b[0] - nb[0] * h, b[1] - nb[1] * h, zb, lev1), pie(b[0] + nb[0] * h, b[1] + nb[1] * h, zb, lev1)], 0, 1, 0);
    }
    for (const i of [0, n - 1]) {                                   // los dos cabos
      const p = d[i], q = d[i === 0 ? 1 : n - 2], L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, nn = nor(i), z = +p[2] || 0;
      cara([pie(p[0] + nn[0] * h, p[1] + nn[1] * h, z, lev0), pie(p[0] - nn[0] * h, p[1] - nn[1] * h, z, lev0), pie(p[0] - nn[0] * h, p[1] - nn[1] * h, z, lev1), pie(p[0] + nn[0] * h, p[1] + nn[1] * h, z, lev1)],
        (p[0] - q[0]) / L, 0, -(p[1] - q[1]) / L);
    }
  },
  // m377: una CAJA (un bloque, un pilar, una caseta) centrada en (x, y), `largo` a lo largo de `rumbo` (radianes; 0 = este),
  // `ancho` a lo ancho, de lev0 a lev1 (unidades) sobre el suelo del mundo en su centro (+ `z`: sobre un tablero); cinco caras
  // sombreadas (sin fondo). `colorTapa`: otro color para la de arriba.
  caja(acc, x, y, largo, ancho, lev0, lev1, rumbo, color, { z = 0, colorTapa = null } = {}) {
    const ux = Math.cos(rumbo), uy = Math.sin(rumbo), vx = -uy, vy = ux, l = largo / 2, w = ancho / 2, g = ctx.suelo(x, y) + z;
    const P = (s, t, lev) => [x + ux * s + vx * t, g + lev, -(y + uy * s + vy * t)];
    const cara = (Q, nx, ny, nz, col) => { const k = sombra(nx, ny, nz), q = acc.pos.length / 3;
      if (PIE > 0 && ny === 0) return caraPie(acc, Q, k, col, lev0 <= 0.3 / MU.unidad_m);   // m597: el pie de la cara vertical
      for (const p of Q) { acc.pos.push(p[0], p[1], p[2]); acc.col.push(col.r * k, col.g * k, col.b * k); }
      acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
    cara([P(l, -w, lev0), P(l, w, lev0), P(l, w, lev1), P(l, -w, lev1)], ux, 0, -uy, color);
    cara([P(-l, w, lev0), P(-l, -w, lev0), P(-l, -w, lev1), P(-l, w, lev1)], -ux, 0, uy, color);
    cara([P(l, w, lev0), P(-l, w, lev0), P(-l, w, lev1), P(l, w, lev1)], vx, 0, -vy, color);
    cara([P(-l, -w, lev0), P(l, -w, lev0), P(l, -w, lev1), P(-l, -w, lev1)], -vx, 0, vy, color);
    cara([P(-l, -w, lev1), P(l, -w, lev1), P(l, w, lev1), P(-l, w, lev1)], 0, 1, 0, colorTapa || color);
  },
  // m306: GRUPOS por vértice (una casa, un vehículo armado a mano): lo que se añade al acumulador desde `desde` (un índice
  // de vértice, acc.pos.length / 3 tomado antes) es del grupo g (1, 2, …; 0 = ninguno). Un material con `grupos: N` lo
  // hunde (`hundir(mat, g, unidades)`) y apaga lo que emite luz (`apagar(mat, g, 0–1)`) por grupo, sin rehacer la malla.
  marcarGrupo(acc, desde, g) {
    acc.grp = acc.grp || [];
    const n = acc.pos.length / 3;
    while (acc.grp.length < desde) acc.grp.push(0);
    while (acc.grp.length < n) acc.grp.push(g);
  },
  // m526: LO QUE EMITE LUZ en una malla compartida (ventanas encendidas, un rótulo, una lámpara): lo que se añade al
  // acumulador desde `desde` emite `v` (0–1). Un material con `luz: true` no lo tiñe con la hora ni lo deja en la sombra de la
  // noche (como las partes `luz` de un objeto): brilla; `malla.encender(mat, k)` lo gradúa (1 = encendido, 0 = apagado).
  marcarLuz(acc, desde, v = 1) {
    acc.luz = acc.luz || [];
    const n = acc.pos.length / 3;
    while (acc.luz.length < desde) acc.luz.push(0);
    while (acc.luz.length < n) acc.luz.push(v);
  },
  geometria(acc) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(acc.pos), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(acc.col), 3));
    if (acc.grp) { const n = acc.pos.length / 3, a = new Float32Array(n); a.set(acc.grp.slice(0, n)); g.setAttribute("aGrupo", new THREE.BufferAttribute(a, 1)); }
    if (acc.luz) { const n = acc.pos.length / 3, a = new Float32Array(n); a.set(acc.luz.slice(0, n)); g.setAttribute("aLuz", new THREE.BufferAttribute(a, 1)); }
    g.setIndex(acc.pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(acc.idx), 1) : new THREE.BufferAttribute(new Uint16Array(acc.idx), 1));
    return g;
  },
  // material de superficie: color por vértice × uBrillo, con niebla y el grano del estilo; alfa < 1 = transparente.
  // desfase: polygonOffset (lo de encima del suelo gana sin subirlo de más). Opcionales (lo de antes no cambia sin ellos):
  //   sombra:  cuánto oscurece la sombra real lo que cae sobre esta superficie (0–1; m379: los tableros sobre su asfalto);
  //            solo donde el estilo trae sombras reales
  //   textura: manchas y grano fijos en el mundo (0–1; m265: el asfalto y las aceras de día no son un color plano)
  //   juntas:  cada cuántas unidades una junta (losas de acera, plazas); 0 = sin juntas
  //   lejos:   más contraste a lo lejos (0–1; m265: los muros del fondo no se lavan con la bruma)
  //   grupos:  N grupos por vértice (malla.marcarGrupo): hundir / apagar por grupo
  //   luz:     true = sus vértices con `aLuz` (malla.marcarLuz) emiten luz (m526); sin ella, el shader y los atributos de siempre
  material({ alfa = 1, orden = 0, desfase = 0, aditivo = false, sombra: kSombra, textura = 0, juntas = 0, lejos = 0, grupos = 0, luz = false } = {}) {
    const U = { ...uComun(), uBrillo: { value: 1 }, uAlfa: { value: alfa }, cTinte: { value: new THREE.Color(0, 0, 0) }, uTinte: { value: 0 },
      uTex: { value: textura }, uJuntas: { value: juntas }, uLejos: { value: lejos } };
    if (kSombra !== undefined && kSombra !== null && U_SOMBRA.uSombraK.value > 0) U.uSombraK = { value: clamp(kSombra) };
    const NG = Math.max(0, Math.min(128, grupos | 0));
    if (NG) { U.uHund = { value: new Array(NG + 1).fill(0) }; U.uApaga = { value: new Array(NG + 1).fill(0) }; }
    if (luz) U.uLuz = { value: 1 };
    // m526: con `luz`, el vértice pasa su aLuz (apagado con su grupo, si lo tiene) y el fragmento no tiñe con la hora lo que emite
    const LV = luz ? "attribute float aLuz; varying float vLuz; " : "", LF = luz ? "uniform float uLuz; varying float vLuz; " : "";
    const LC = luz ? " c *= mix(vec3(1.0), vec3(1.0) / max(uHora, vec3(0.05)), clamp(vLuz * uLuz, 0.0, 1.0));" : "";
    const vs = NG
      ? `${LV}attribute vec3 color; attribute float aGrupo; uniform float uHund[${NG + 1}]; uniform float uApaga[${NG + 1}]; varying vec3 vCol, vPos;
         void main(){ int g = int(aGrupo + 0.5); float h = 0.0, ap = 0.0;
           for (int i = 1; i <= ${NG}; i++) if (i == g) { h = uHund[i]; ap = uApaga[i]; }
           vec3 p = position - vec3(0.0, h, 0.0);
           float lum = max(color.r, max(color.g, color.b)); vCol = color * mix(1.0, 0.35, ap * smoothstep(0.55, 0.9, lum));${luz ? " vLuz = aLuz * (1.0 - ap);" : ""}
           vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`
      : LV + "attribute vec3 color; varying vec3 vCol, vPos; void main(){ vCol = color;" + (luz ? " vLuz = aLuz;" : "") + " vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
    return new THREE.ShaderMaterial({ uniforms: U,
      transparent: alfa < 1 || aditivo, depthWrite: alfa >= 1 && !aditivo, side: THREE.DoubleSide, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
      polygonOffset: desfase !== 0, polygonOffsetFactor: -desfase, polygonOffsetUnits: -desfase * 2,
      vertexShader: vs,
      fragmentShader: GLSL_COMUN + LF + "uniform float uBrillo, uAlfa, uTinte, uTex, uJuntas, uLejos; uniform vec3 cTinte; varying vec3 vCol, vPos;" +
        "void main(){ vec3 c = mix(vCol, cTinte, uTinte) * uBrillo;" + LC +
        // la textura: manchas grandes, manchas chicas y grano fino, fijos en el mundo (un metro de la escena = 1 unidad en ciudad y esquema)
        " if (uTex > 0.0) { vec2 q = vPos.xz; float tx = (ruido2(q * 0.06) - 0.5) * 0.22 + (ruido2(q * 0.45 + 7.0) - 0.5) * 0.12 + (ruido(q * 3.0) - 0.5) * 0.07; c *= 1.0 + tx * uTex; }" +
        " if (uJuntas > 0.0) { vec2 g = vPos.xz / uJuntas; vec2 f = abs(fract(g - 0.5) - 0.5) / max(fwidth(g), vec2(1e-5)); c *= 1.0 - 0.22 * (1.0 - smoothstep(0.4, 1.4, min(f.x, f.y))); }" +
        // a lo lejos: un poco más oscuro y menos bruma (la bruma de la cámara lava los muros del fondo)
        " if (uLejos > 0.0) { float f = smoothstep(uNiebla.x * 0.25, uNiebla.y * 0.7, distance(vPos, cameraPosition)); c *= 1.0 - 0.3 * uLejos * f; }" +
        " vec3 n = niebla(c, vPos, gl_FragCoord.xy); if (uLejos > 0.0) { float f2 = smoothstep(uNiebla.x, uNiebla.y, distance(vPos, cameraPosition)); n = mix(n, c * uHora, 0.4 * uLejos * f2 * (1.0 - f2)); }" +
        " gl_FragColor = vec4(salida(n, gl_FragCoord.xy), uAlfa); }" });
  },
  // un grupo de un material con `grupos`: hundirlo (unidades de la escena) o apagar lo que emite (0–1)
  hundir(mat, g, v) { if (mat.uniforms.uHund && g > 0 && g < mat.uniforms.uHund.value.length) mat.uniforms.uHund.value[g] = v; },
  apagar(mat, g, v) { if (mat.uniforms.uApaga && g > 0 && g < mat.uniforms.uApaga.value.length) mat.uniforms.uApaga.value[g] = v; },
  // m526: cuánto emite lo marcado con malla.marcarLuz en un material con `luz` (1 = encendido · 0 = como si no emitiera)
  encender(mat, k) { if (mat.uniforms.uLuz) mat.uniforms.uLuz.value = k; },
  // una malla lista en la escena
  poner(acc, mat, orden = 0) { const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; },
};

// ---------- el RELIEVE DE PIEZA (MAQUETA.mundo.alturas; el mismo cálculo que scripts/maqueta_tipos/_relieve.py) ----------
// Lo que una pieza le suma al suelo del mundo (un camino que sube, una ladera sembrada, una plataforma): desde que el mundo
// carga, ctx.altura = el suelo del mundo (ctx.suelo) + el campo más alto que cubre el punto. Lo pisan la flota (que además
// inclina con la pendiente los objetos que `cabecea`n: los vehículos), la cámara que mira o sigue, las marcas y las anotaciones.
// m472: un campo `hundir` con `fase` es un CORTE ANIMADO: solo visual (lo dibuja el mundo pais, que lo baja con la fase de
// su pieza); no se pisa: ni relieve(), ni hundido(), ni ctx.altura, ni los caminos lo cuentan. Va aparte (CAMPOS_ANIM).
const CAMPOS = (MU.alturas || []).filter((c) => !c.fase), CAMPOS_ANIM = (MU.alturas || []).filter((c) => c.fase && c.hundir);
const dentroPol = (pol, x, y) => { let c = false; const n = pol.length >> 1;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = pol[2 * i], ay = pol[2 * i + 1], bx = pol[2 * j], by = pol[2 * j + 1];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / ((by - ay) || 1e-9) + ax) c = !c; }
  return c; };
function campoEn(c, x, y) {                                       // la altura del campo en (x, y); null si no lo cubre
  const [x0, y0, x1, y1] = c.caja; if (x < x0 || x > x1 || y < y0 || y > y1) return null;
  if (c.tipo === "plano") return dentroPol(c.poligono, x, y) ? c.z : null;
  if (c.tipo === "malla") { if (c.poligono && !dentroPol(c.poligono, x, y)) return null;
    const fx = (x - x0) / ((x1 - x0) || 1e-9) * (c.nx - 1), fy = (y - y0) / ((y1 - y0) || 1e-9) * (c.ny - 1);
    const i = Math.min(c.nx - 2, Math.max(0, Math.floor(fx))), j = Math.min(c.ny - 2, Math.max(0, Math.floor(fy))), u = fx - i, v = fy - j, z = c.z, k = j * c.nx + i;
    return (z[k] * (1 - u) + z[k + 1] * u) * (1 - v) + (z[k + c.nx] * (1 - u) + z[k + c.nx + 1] * u) * v; }
  if (c.tipo === "perfil") { let mejor = Infinity, zm = null; const P = c.puntos;
    for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1];
      const h = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / ((dx * dx + dy * dy) || 1e-9))), d = Math.hypot(x - a[0] - dx * h, y - a[1] - dy * h);
      if (d < mejor) { mejor = d; zm = a[2] + (b[2] - a[2]) * h; } }
    return mejor <= c.ancho ? zm : null; }
  return null;
}
// m365: dos marcas opcionales por campo (el mismo cálculo que _relieve.en):
//   hundir: true        el campo RESTA (una barranca, una fosa): manda el más hondo de ellos y se suma al más alto de los
//                       demás; la malla del mundo pais lo dibuja (mundos/pais.js: ctx.hundido)
//   solo_caminos: [n…]  el campo solo vale para lo que sigue esos caminos (un tablero: el flujo de abajo no salta a él);
//                       ctx.altura no lo cuenta
function relieve(x, y, camino = null) {
  let h = null, b = null;
  for (const c of CAMPOS) {
    if (c.solo_caminos && (camino === null || c.solo_caminos.indexOf(camino) < 0)) continue;
    const v = campoEn(c, x, y); if (v === null) continue;
    if (c.hundir) { if (b === null || v < b) b = v; } else if (h === null || v > h) h = v;
  }
  return (h || 0) + (b || 0);
}
const HAY_HUNDIR = CAMPOS.some((c) => c.hundir), HAY_SOLO = CAMPOS.some((c) => c.solo_caminos);
function hundido(x, y) {   // solo lo que restan los campos `hundir` (sin solo_caminos): lo que la malla del mundo baja
  if (!HAY_HUNDIR) return 0;
  let b = 0; for (const c of CAMPOS) if (c.hundir && !c.solo_caminos) { const v = campoEn(c, x, y); if (v !== null && v < b) b = v; }
  return b;
}
// m472: lo que los cortes animados bajan en (x, y) EN ESTE CUADRO (≤ 0; 0 si el mundo no los dibuja: ctx.corteRelieve()):
// el campo × la fase de su pieza. Para la pieza que quiere posar algo en el fondo del corte; nada del núcleo lo usa.
function hundidoEn(x, y) {
  if (!CAMPOS_ANIM.length || !ctx.cuadro || !ctx.corteRelieve()) return 0;
  let b = 0;
  for (const c of CAMPOS_ANIM) { const k = ctx.fase(c.pieza, c.fase); if (k <= 0) continue;
    const v = campoEn(c, x, y); if (v !== null && v * k < b) b = v * k; }
  return b;
}
// la altura de lo que va por un camino en s: su z propia (sobre el suelo del mundo) o, con campos solo_caminos, el suelo
// más el relieve que vale para ese camino; null = la altura del suelo de siempre (ctx.altura)
function alturaEnCamino(nombre, s) {
  const cad = ctx.camino(nombre); if (!cad) return null;
  const q = enCadena(cad, s); if (!q) return null;
  if (q.z !== null) return ctx.suelo(q.x, q.y) + q.z;
  if (HAY_SOLO) return ctx.suelo(q.x, q.y) + relieve(q.x, q.y, nombre);
  return null;
}
// {z, sub} para flota.poner: la altura en s y la pendiente (lo que sube por unidad hacia adelante), o null
function posarEnCamino(nombre, s, h) {
  const z = alturaEnCamino(nombre, s); if (z === null) return null;
  const za = alturaEnCamino(nombre, s + h), zb = alturaEnCamino(nombre, s - h);
  return { z, sub: (za - zb) / (2 * h) };
}

// ---------- lo que se mueve (piezas actor y flujo): trayectorias, móviles y la flota de objetos ----------
// Una trayectoria es s(t) lineal por tramos (T, S: la calcula scripts/maqueta_tipos/_movimiento.py, que también la usan
// los gates); aquí solo se EVALÚA, suavizada con una ventana de ±h s: s̄(t) = (F(t+h) − F(t−h)) / 2h con F = ∫ s dt (forma
// cerrada, seek puro). Fuera de [T0, Tn] sigue con la pendiente del extremo. El mismo cálculo que _movimiento.suave.
const tray = {
  nueva(T, S) { const F = [0]; for (let k = 0; k + 1 < T.length; k++) F.push(F[k] + (S[k] + S[k + 1]) / 2 * (T[k + 1] - T[k])); return { T, S, F }; },
  _k(T, t) { let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; } return lo; },
  _v(r, k) { const { T, S } = r; return T[k + 1] > T[k] ? (S[k + 1] - S[k]) / (T[k + 1] - T[k]) : 0; },
  pos(r, t) { const { T, S } = r, n = T.length; if (n === 1) return S[0];
    if (t <= T[0]) return S[0] + tray._v(r, 0) * (t - T[0]);
    if (t >= T[n - 1]) return S[n - 1] + tray._v(r, n - 2) * (t - T[n - 1]);
    const k = Math.min(n - 2, tray._k(T, t)); return S[k] + tray._v(r, k) * (t - T[k]); },
  _F(r, t) { const { T, S, F } = r, n = T.length; if (n === 1) return S[0] * (t - T[0]);
    let d; if (t <= T[0]) { d = t - T[0]; const v = tray._v(r, 0); return S[0] * d + v * d * d / 2; }
    if (t >= T[n - 1]) { d = t - T[n - 1]; const v = tray._v(r, n - 2); return F[n - 1] + S[n - 1] * d + v * d * d / 2; }
    const k = Math.min(n - 2, tray._k(T, t)); d = t - T[k]; const v = tray._v(r, k); return F[k] + S[k] * d + v * d * d / 2; },
  // [s̄, v̄] en t (h: media ventana en s; 0 = sin suavizar)
  suave(r, h, t) { if (h <= 0) { const n = r.T.length, k = n > 1 ? Math.max(0, Math.min(n - 2, tray._k(r.T, t))) : 0; return [tray.pos(r, t), n > 1 ? tray._v(r, k) : 0]; }
    return [(tray._F(r, t + h) - tray._F(r, t - h)) / (2 * h), (tray.pos(r, t + h) - tray.pos(r, t - h)) / (2 * h)]; },
};
// los móviles: id de pieza → (t, n) → {x, y, dx, dy, v, vis, tipo} (los registran actor y flujo en su armar; los leen la cámara
// que sigue y las anotaciones; `tipo`, m502: el objeto que es —lo pone quien registra el móvil—, para quien pregunta qué cruza). Un ancla resuelta es {x, y} (fija) o {movil, n, desfase: [adelante, izquierda], lev}
const MOVILES = {};
function anclaEn(A, t) {
  if (A.movil === undefined) return { x: A.x, y: A.y, dx: 1, dy: 0, v: 0, vis: true, lev: A.lev || 0 };   // lev: un lugar publicado a una altura (m298)
  const m = MOVILES[A.movil]; if (!m) throw new Error("ancla sin móvil: " + A.movil);
  const q = m(t, A.n || 0), d = A.desfase || [0, 0], x = q.x + q.dx * d[0] - q.dy * d[1], y = q.y + q.dy * d[0] + q.dx * d[1];
  // un móvil sobre un camino con altura propia (q.z, m372): el ancla sube con él (lev ya cuenta lo que sube sobre el suelo)
  const sobre = q.z !== undefined && q.z !== null ? q.z - altura(x, y) : 0;
  return { x, y, dx: q.dx, dy: q.dy, v: q.v, vis: q.vis, lev: (A.lev || 0) + sobre };
}

// ---------- ZONAS (m331, m365, m379): un círculo {x, y, r} o un polígono {poligono: [x0, y0, x1, y1, …]} en unidades de la
// escena (o una lista de ellos). Las usan los recortes de calles, ctx.ocultar y quien las necesite (ctx.enZona).
// Una FRANJA {franja: [x0, y0, x1, y1, …], r, caja?: [x0, y0, x1, y1]}: lo que queda a ≤ r de la polilínea (la huella de una
// vía: trebol.py con `recorte_vias`); `caja` (opcional) descarta de un vistazo lo que cae lejos.
function enZona(z, x, y) {
  if (!z) return false;
  if (Array.isArray(z)) return z.some((q) => enZona(q, x, y));
  if (z.franja) return enFranja(z, x, y);
  if (z.poligono) return dentroPol(z.poligono, x, y);
  if (z.r !== undefined) return Math.hypot(x - z.x, y - z.y) <= z.r;
  return false;
}
function enFranja(z, x, y) {
  const c = z.caja, r = z.r, P = z.franja;
  if (c && (x < c[0] - r || x > c[2] + r || y < c[1] - r || y > c[3] + r)) return false;
  for (let i = 0; i + 3 < P.length; i += 2) {
    const ax = P[i], ay = P[i + 1], dx = P[i + 2] - ax, dy = P[i + 3] - ay;
    const h = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / ((dx * dx + dy * dy) || 1e-9)));
    if (Math.hypot(x - ax - dx * h, y - ay - dy * h) <= r) return true;
  }
  return false;
}
// LO QUE UN EVENTO RETIRA (m365): ctx.ocultar(pieza, zona, k) en su aplicar (k 0–1: cuánto se encoge); la flota de esa pieza
// (op.pieza: actor, flujo y las piezas que lo pasen) encoge lo que cae en la zona. Se rehace en cada cuadro (seek puro).
function ocultoEn(pieza, x, y) {
  const L = ctx.cuadro && ctx.cuadro.ocultos && ctx.cuadro.ocultos[pieza]; if (!L) return 0;
  let k = 0; for (const o of L) if (o.zona === null || enZona(o.zona, x, y)) k = Math.max(k, o.k);
  return clamp(k);
}
// LOS RECORTES (m379): la huella que una pieza publica (`_recorte` en su resolver: zona o lista de zonas): calles no dibuja
// dentro. Se juntan de todas las piezas al cargar (el orden de armado no importa).
const RECORTES = [];
for (const p of M.piezas) if (p._recorte) for (const z of [].concat(p._recorte)) RECORTES.push(Object.assign({ pieza: p.id }, z));

// LOS HUECOS (m522): el recorte REAL del suelo del mundo. Una zona de `_recorte` con `hueco: true` (círculo o polígono) abre
// el suelo de un esquema o de una ciudad: su shader descarta lo que cae dentro, y lo que la pieza dibuja debajo (una boca,
// un pozo) se ve con su profundidad de verdad, sin tapones de profundidad propios. La forma es un perfil radial de NHR radios
// alrededor de su centro (un hueco «estrellado»: de un círculo, su radio; de un polígono, el rayo desde su centroide), así
// que puede cambiar en cada cuadro: ctx.hueco(pieza, {x, y, r} | {x, y, radios: [NHR, desde el este, hacia el norte]} |
// null) en un `aplicar` o un `en` (null = cerrado; sin llamarlo, la zona declarada, abierta). Hasta NH por mundo. El mundo
// pide ctx.huecoSuelo() → null (sin zonas `hueco`: ningún shader cambia) o {U, DECL, CORTE, en()} y lo suma a su material.
const NH = 4, NHR = 48;
const HUECOS = RECORTES.filter((z) => z.hueco).slice(0, NH);
function radiosDe(z) {                 // el perfil radial de una zona: {x, y, radios}
  if (z.radios) return { x: z.x, y: z.y, radios: z.radios };
  if (!z.poligono) return { x: z.x, y: z.y, radios: new Array(NHR).fill(z.r || 0) };
  const P = z.poligono, n = P.length >> 1; let cx = 0, cy = 0;
  for (let i = 0; i < n; i++) { cx += P[2 * i] / n; cy += P[2 * i + 1] / n; }
  const radios = [];
  for (let k = 0; k < NHR; k++) { const a = 2 * Math.PI * k / NHR, dx = Math.cos(a), dy = Math.sin(a); let r = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = P[2 * i] - cx, ay = P[2 * i + 1] - cy, ex = P[2 * j] - P[2 * i], ey = P[2 * j + 1] - P[2 * i + 1];
      const den = dx * ey - dy * ex; if (Math.abs(den) < 1e-12) continue;
      const tr = (ax * ey - ay * ex) / den, te = (ax * dy - ay * dx) / den; if (tr > 0 && te >= 0 && te <= 1) r = Math.max(r, tr); }
    radios.push(r); }
  return { x: cx, y: cy, radios };
}
function huecoSuelo() {
  if (!HUECOS.length) return null;
  const n = HUECOS.length, fijos = HUECOS.map(radiosDe);
  const U = { uHueco: { value: fijos.map(() => new THREE.Vector3()) }, uHuecoR: { value: new Array(n * NHR).fill(0) } };
  const DECL = `uniform vec3 uHueco[${n}]; uniform float uHuecoR[${n * NHR}];\n`;
  const CORTE = ` for (int hi = 0; hi < ${n}; hi++) { if (uHueco[hi].z < 0.5) continue; vec2 hd = vPos.xz - uHueco[hi].xy;
      float hf = fract(atan(-hd.y, hd.x) / 6.28318530718) * ${NHR}.0; int hk = int(floor(hf)); int hk2 = hk + 1 >= ${NHR} ? 0 : hk + 1;
      if (length(hd) < mix(uHuecoR[hi * ${NHR} + hk], uHuecoR[hi * ${NHR} + hk2], hf - float(hk))) discard; }\n`;
  const en = () => {
    const D = (ctx.cuadro && ctx.cuadro.huecos) || {};
    HUECOS.forEach((z, i) => {
      const q = z.pieza in D ? (D[z.pieza] ? radiosDe(D[z.pieza]) : null) : fijos[i];
      U.uHueco.value[i].set(q ? q.x : 0, q ? -q.y : 0, q ? 1 : 0);
      for (let k = 0; k < NHR; k++) U.uHuecoR.value[i * NHR + k] = q ? +q.radios[k % q.radios.length] || 0 : 0;
    });
  };
  en();
  return { U, DECL, CORTE, en };
}

// LAS CASAS (m502): lo que una pieza con casas PUBLICA para los eventos que las tocan (una grieta que las esquiva, una
// crecida que las moja): ctx.publicarCasas(id, [{x, y, la, lb, rumbo, alto, grupo, …}]) en su armar → ctx.casas[id]. En
// unidades de la escena: (x, y) el centro de la huella, `la` × `lb` su caja (largo a lo largo de `rumbo`, en radianes, 0 =
// este), `alto` sobre su suelo y `grupo` el de sus vértices (malla.marcarGrupo; 0 = sin grupo). Lo demás que la pieza
// ponga pasa tal cual (p. ej. `partes: [{malla, desde, hasta}]`: sus vértices en cada malla, para quien las repinta).
// Nadie adivina casas buscando vértices: el evento lee esta lista (vacía si la pieza no publica).
const CASAS = {};
function publicarCasas(id, lista) {
  CASAS[id] = (lista || []).map((c) => Object.assign({ la: 0, lb: 0, rumbo: 0, alto: 0, grupo: 0 }, c));
  return CASAS[id];
}

// la FLOTA: n objetos de un tipo (video/maqueta/objetos/<tipo>.js) en una InstancedMesh (una malla para todos), con la luz
// del estilo calculada en el shader (el objeto gira), su color por instancia (las partes con `tinte`) y, de noche, sus luces:
// faros (puntos cálidos y un cono tenue en el suelo) y pilotos (que se avivan al frenar). Cada cuadro: poner(i, …) → listo().
// El objeto da sus partes en METROS (x adelante, y arriba, z a su derecha); aquí se escalan a la unidad de la escena.
const VERT_OBJ = `attribute vec3 color; attribute float aTinte, aLuz, aTinte2, aTinte3; attribute float aBr; attribute vec3 aColor2, aColor3; uniform vec3 uLuz; uniform float uModo; varying vec3 vCol, vPos; varying float vLuz;
  void main(){ mat4 im = mat4(1.0);
    #ifdef USE_INSTANCING
      im = instanceMatrix;
    #endif
    vec3 n = normalize(mat3(modelMatrix * im) * normal); float lam = max(0.0, dot(n, uLuz));
    float s = (uModo > 1.5 && uModo < 2.5) ? (lam < 0.22 ? 0.62 : (lam < 0.62 ? 0.82 : 1.0)) : 0.5 + 0.62 * lam;
    vec3 c = color;
    #ifdef USE_INSTANCING_COLOR
      c = mix(c, c * instanceColor, aTinte);
      c = mix(c, c * aColor2, aTinte2);          // el segundo color de la instancia (partes con tinte2: el toldo aparte de la fachada)
      c = mix(c, c * aColor3, aTinte3);          // el tercero (partes con tinte3: la piel de un personaje, design/personajes/)
    #endif
    vCol = mix(c * s, c * 1.25 * aBr, aLuz); vLuz = aLuz;   // aBr: el brillo de lo que emite, por instancia y grupo (una vitrina que titila)
    vec4 wp = modelMatrix * im * vec4(position, 1.0); vPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
// lo que emite luz (aLuz: ventanas, faros, pantallas) no se tiñe con la hora: de noche es lo que brilla
const FRAG_OBJ = GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos; varying float vLuz; void main(){ vec3 c = vCol * uBrillo; c *= mix(vec3(1.0), vec3(1.0) / max(uHora, vec3(0.05)), clamp(vLuz, 0.0, 1.0)); gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }";
const SRGB = "c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));";
function geoObjeto(partes) {           // las partes [{geo, color, tinte, luz}] → una geometría no indexada con color, aTinte y aLuz
  // `suave: true` conserva las normales que trae la parte (un cuerpo torneado, no facetado) y `porVertice: true` toma el
  // color de cada vértice de su atributo `color` (una tela tejida celda a celda); `tinte3`: el tercer color de la instancia
  const pos = [], nor = [], col = [], tin = [], luz = [], tin2 = [], tin3 = [];
  for (const p of partes) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo; if (!(p.suave && g.attributes.normal)) g.computeVertexNormals();
    const P = g.attributes.position.array, N = g.attributes.normal.array, K = p.porVertice && g.attributes.color ? g.attributes.color.array : null;
    for (let i = 0; i < P.length; i += 3) { pos.push(P[i], P[i + 1], P[i + 2]); nor.push(N[i], N[i + 1], N[i + 2]);
      if (K) col.push(K[i], K[i + 1], K[i + 2]); else col.push(p.color.r, p.color.g, p.color.b);
      tin.push(p.tinte ? 1 : 0); luz.push(p.luz || 0); tin2.push(p.tinte2 ? 1 : 0); tin3.push(p.tinte3 ? 1 : 0); }
  }
  const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
  g.setAttribute("position", F(pos, 3)); g.setAttribute("normal", F(nor, 3)); g.setAttribute("color", F(col, 3));
  g.setAttribute("aTinte", F(tin, 1)); g.setAttribute("aLuz", F(luz, 1)); g.setAttribute("aTinte2", F(tin2, 1)); g.setAttribute("aTinte3", F(tin3, 1));
  return g;
}
function flota(tipo, n, op = {}) {
  const O = MAQ.OBJETOS[tipo];
  if (!O) throw new Error("objeto sin módulo: " + tipo + " (video/maqueta/objetos/" + tipo + ".js)");
  const um = 1 / MU.unidad_m, tam = op.tamano || 1, k0 = tam * um, N1 = Math.max(1, n);
  const mat = new THREE.ShaderMaterial({ uniforms: { ...uComun(), uLuz: { value: LUZ_DIR.clone().normalize() }, uModo: { value: ES.modo }, uBrillo: { value: 1 } },
    vertexShader: VERT_OBJ, fragmentShader: FRAG_OBJ });
  // OBJETO ARTICULADO (2026-11-16): las partes con `grupo` forman piezas que se mueven solas con el tiempo (un brazo que
  // cosecha, una pierna que camina, el brazo de una grúa, el tambor de una tostadora). El objeto declara
  // `grupos: {nombre: {pivote: [x, y, z]}}` (metros, ejes del objeto) y `pose(t, i, ctx)` → {nombre: [rx, ry, rz, dx?, dy?, dz?]}
  // (radianes alrededor de su pivote y metros), función pura de t: cada grupo es otra InstancedMesh con la misma instancia.
  // `op.adjuntos`: partes de más que la pieza le pone al objeto, atadas a uno de sus grupos (la herramienta en la mano: un
  // rastrillo en `brazo_d`): [{geo, color, grupo, luz?}] en metros, en los ejes del objeto. `op.pose`: el nombre de la pose
  // que la pieza pide, un objeto con sus parámetros ({nombre, periodo, fase, mochila…}: el actor lo arma con `pose_param`)
  // o una función (i, t) → nombre u objeto (m404: t = el segundo del cuadro; la pose de una instancia puede cambiar con
  // el tiempo: camina, se detiene y habla): el objeto la recibe en pose(t, i, ctx, {vel, pose}).
  const todas = O.partes(ctx).concat(op.adjuntos || []), GR = O.grupos || {};
  const mallas = [["", todas.filter((p) => !p.grupo || !GR[p.grupo])]].concat(Object.keys(GR).map((g) => [g, todas.filter((p) => p.grupo === g)]))
    .filter(([, ps]) => ps.length).map(([g, ps]) => {
      const geo = geoObjeto(ps);
      geo.setAttribute("aBr", new THREE.InstancedBufferAttribute(new Float32Array(N1).fill(1), 1));
      geo.setAttribute("aColor2", new THREE.InstancedBufferAttribute(new Float32Array(N1 * 3).fill(1), 3));
      geo.setAttribute("aColor3", new THREE.InstancedBufferAttribute(new Float32Array(N1 * 3).fill(1), 3));
      const m = new THREE.InstancedMesh(geo, mat, N1); m.frustumCulled = false; m.renderOrder = op.orden || 3; return [g, m]; });
  const im = mallas[0][1];
  const variantes = O.variantes ? O.variantes(ctx) : [TONOS.secundario];
  const variantes2 = O.variantes2 ? O.variantes2(ctx) : null;     // el segundo color (partes con `tinte2`), por instancia
  // el tercero (partes con `tinte3`: la piel de un personaje): `op.color3(i, vs)` o, sin él, uno fijo por instancia y semilla
  const variantes3 = O.variantes3 ? O.variantes3(ctx) : null;
  const cero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const [, m] of mallas) {
    for (let i = 0; i < N1; i++) { m.setColorAt(i, op.color ? op.color(i, variantes) : variantes[0]); m.setMatrixAt(i, cero);
      if (variantes2) { const c2 = op.color2 ? op.color2(i, variantes2) : variantes2[(i + (op.semilla || 0)) % variantes2.length]; m.geometry.attributes.aColor2.setXYZ(i, c2.r, c2.g, c2.b); }
      if (variantes3) { const c3 = op.color3 ? op.color3(i, variantes3) : variantes3[Math.floor(hash(i + (op.semilla || 0), 733) * variantes3.length) % variantes3.length]; m.geometry.attributes.aColor3.setXYZ(i, c3.r, c3.g, c3.b); } }
    m.instanceColor.needsUpdate = true; scene.add(m);
  }
  const mG = new THREE.Matrix4(), mP = new THREE.Matrix4(), mR = new THREE.Matrix4(), mS = new THREE.Matrix4(), eu = new THREE.Euler(), qS = new THREE.Quaternion();
  // la sombra de contacto (estilos con `sombra_contacto`): un disco suave bajo cada objeto, que lo asienta en el suelo
  let sombra = null, matSombra = null;
  const ADJ = [];                                                 // m456: los adjuntos de UNA instancia (flota.adjunto)
  if ((CFG.sombra_contacto || 0) > 0) {
    const md = O.medidas || { largo_m: 2, ancho_m: 2 }, gs = new THREE.PlaneGeometry(1, 1); gs.rotateX(-Math.PI / 2);
    const sm = new THREE.ShaderMaterial({ uniforms: { uK: { value: CFG.sombra_contacto } }, transparent: true, depthWrite: false,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; mat4 im = mat4(1.0);\n#ifdef USE_INSTANCING\n im = instanceMatrix;\n#endif\n gl_Position = projectionMatrix * viewMatrix * modelMatrix * im * vec4(position, 1.0); }",
      fragmentShader: "uniform float uK; varying vec2 vUv; void main(){ float r = length((vUv - 0.5) * 2.0); float a = uK * (1.0 - smoothstep(0.35, 1.0, r)); gl_FragColor = vec4(0.0, 0.0, 0.0, a); }" });
    matSombra = sm;
    const sh = new THREE.InstancedMesh(gs, sm, N1); sh.frustumCulled = false; sh.renderOrder = 2;
    for (let i = 0; i < N1; i++) sh.setMatrixAt(i, cero);
    scene.add(sh);
    // con el sol bajo (amanecer, atardecer) la sombra se alarga hacia donde no da la luz, según la altura del objeto
    const el = Math.max(8, Math.min(89, CFG.luz.elevacion)) * Math.PI / 180, largo = Math.min(3.2, 1 / Math.tan(el)) * (md.alto_m || 2) * 0.55;
    const hx = -LUZ_DIR.x, hz = -LUZ_DIR.z, hn = Math.hypot(hx, hz) || 1;
    sombra = { mesh: sh, l: (md.largo_m || 2) * 1.25, w: (md.ancho_m || 2) * 1.35, largo, dx: hx / hn, dz: hz / hn };
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), k2 = new THREE.Vector3();
  // EL CABECEO: sobre el relieve de una pieza, un objeto que `cabecea` (los vehículos: su módulo lo dice) va posado en sus
  // dos ejes y se inclina con la pendiente. `op.cabeceo: false` lo quita (la pieza que ya lo inclina ella misma).
  const cabecea = CAMPOS.length > 0 && O.cabecea === true && op.cabeceo !== false, ejes = 0.35 * ((O.medidas || {}).largo_m || 2) * k0;
  const qC = new THREE.Quaternion(), Zd = new THREE.Vector3(0, 0, 1);
  // de noche: faros (cálidos) y pilotos (en el tono «mal», más vivos al frenar) como puntos, y el cono de los faros en el suelo
  let luces = null;
  if (ES.noche && op.luces !== false && (O.faros || []).length) {
    const NF = O.faros.length, NP = (O.pilotos || []).length, N = N1 * (NF + NP);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute("aK", new THREE.BufferAttribute(new Float32Array(N), 1));
    g.setAttribute("aCol", new THREE.BufferAttribute(new Float32Array(N), 1));
    const pm = new THREE.ShaderMaterial({ uniforms: { cA: { value: lin(COL.luces) }, cB: { value: TONOS.mal }, uTam: { value: 0.9 * k0 }, uPx: { value: 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute float aK, aCol; uniform float uTam, uPx; varying float vK, vC; void main(){ vK = aK; vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK > 0.0 ? clamp(uTam * uPx / max(1e-3, -mv.z) * 3.0, 3.5, 16.0) : 0.0; }",
      fragmentShader: "uniform vec3 cA, cB; varying float vK, vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = (exp(-r * r * 9.0) + exp(-r * r * 60.0)) * vK; vec3 c = mix(cA, cB, vC); " + SRGB + " gl_FragColor = vec4(c * a, a); }" });
    const pts = new THREE.Points(g, pm); pts.frustumCulled = false; pts.renderOrder = 9; scene.add(pts);
    const gc = new THREE.PlaneGeometry(1, 1); gc.rotateX(-Math.PI / 2); gc.translate(0.5, 0, 0);   // de 0 a 1 hacia adelante
    const cm = new THREE.ShaderMaterial({ uniforms: { cA: { value: lin(COL.luces) }, uK: { value: 0.18 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; mat4 im = mat4(1.0);\n#ifdef USE_INSTANCING\n im = instanceMatrix;\n#endif\n gl_Position = projectionMatrix * viewMatrix * modelMatrix * im * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 cA; uniform float uK; varying vec2 vUv; void main(){ float x = vUv.x, y = (vUv.y - 0.5) * 2.0, w = 0.2 + 0.8 * x; float a = uK * (1.0 - x) * smoothstep(0.0, 0.06, x) * exp(-pow(y / w, 2.0) * 2.5); vec3 c = cA; " + SRGB + " gl_FragColor = vec4(c * a, a); }" });
    const cono = new THREE.InstancedMesh(gc, cm, N1); cono.frustumCulled = false; cono.renderOrder = 4;
    for (let i = 0; i < N1; i++) cono.setMatrixAt(i, cero);
    scene.add(cono);
    luces = { pts, cono, NF, NP };
  }
  return {
    n: N1, mesh: im,
    // el objeto i en (x, y) mirando hacia (dx, dy), con escala k (0 = no se ve) y freno 0–1 (aviva los pilotos)
    // o (opcional, m372): {z: la altura (unidades de la escena) donde va en vez de la del suelo, sub: su pendiente (lo que
    // sube por unidad hacia adelante), lev: metros de más para ESTE objeto, atras: (m) → el rumbo (radianes) del camino m
    // metros atrás, m528}. Lo usan flujo y actor sobre un camino con z.
    poner(i, x, y, dx, dy, k = 1, freno = 0, vel = null, o = null) {   // vel: m/s de quien la lleva (la pose de un objeto articulado la puede usar)
      const lev = ((op.lev || 0) + ((o && o.lev) || 0)) * um;
      if (op.pieza !== undefined && k > 0) k *= 1 - ocultoEn(op.pieza, x, y);   // m365: lo que un evento retira (ctx.ocultar)
      let z = altura(x, y) + lev, sub = 0;                        // sub: lo que sube por metro hacia adelante (la pendiente)
      q.setFromAxisAngle(Y, Math.atan2(dy, dx));
      if (o && o.z !== undefined && o.z !== null) {
        z = o.z + lev; sub = o.sub || 0;
        if (O.cabecea === true && op.cabeceo !== false && k > 0 && sub) q.multiply(qC.setFromAxisAngle(Zd, Math.atan(sub)));
      } else if (cabecea && k > 0) { const h = ejes * k, za = altura(x + dx * h, y + dy * h), zb = altura(x - dx * h, y - dy * h);
        z = (za + zb) / 2 + lev; sub = (za - zb) / (2 * h); q.multiply(qC.setFromAxisAngle(Zd, Math.atan(sub))); }
      e.set(x, z, -y); sc.setScalar(k0 * k);
      m4.compose(e, q, sc);
      // `op.semilla` (el actor la pasa desde su id): cada instancia de cada pieza con su propio desfase en la pose
      // `op.pose_desde` (m331): la pose pedida empieza en ese segundo (su reloj corre desde ahí); antes, la pose de reposo
      const tc = (ctx.cuadro || {}).t || 0, pd = op.pose_desde, antes = pd !== undefined && pd !== null && tc < pd;
      // m528: est.rumbo_atras(m) → cuánto gira el camino `m` metros ATRÁS de donde va el objeto (radianes, respecto de su
      // rumbo de hoy; 0 si quien lo lleva no lo dice: `o.atras(m)` → el rumbo del camino ahí): un remolque dobla con él.
      // Con dos distancias, rumbo_atras(m, m2): el de la CUERDA entre esos dos puntos del camino (del enganche al eje)
      const pose = mallas.length > 1 && O.pose ? (O.pose(antes || pd === undefined || pd === null ? tc : tc - pd, i + (op.semilla || 0), ctx,
        { vel, dist: o && o.dist !== undefined ? o.dist : null,   // dist: los metros recorridos por quien la lleva (los pies no resbalan con una fase)
          pose: antes ? null : typeof op.pose === "function" ? op.pose(i, tc) : op.pose || null,
          rumbo_atras: (m, m2) => { const a = o && o.atras ? o.atras(m, m2) : null; if (a === null || a === undefined) return 0;
            let d = a - Math.atan2(dy, dx); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; } }) || {}) : {};
      // cada grupo gira en su pivote; con `padre`, encima del giro de su padre (el brazo sigue al torso, el codo al brazo)
      const loc = {};
      const local = (g) => {
        if (loc[g]) return loc[g];
        const r = pose[g] || [0, 0, 0], pv = GR[g].pivote || [0, 0, 0], L = new THREE.Matrix4();
        mP.makeTranslation(pv[0] + (r[3] || 0), pv[1] + (r[4] || 0), pv[2] + (r[5] || 0));
        mR.makeRotationFromEuler(eu.set(r[0] || 0, r[1] || 0, r[2] || 0));
        if (r[6] !== undefined && r[6] !== null) mR.multiply(mS.makeScale(Math.max(0, r[6]), Math.max(0, r[6]), Math.max(0, r[6])));   // 7.º valor: escala (0 = no se ve)
        L.copy(mP).multiply(mR).multiply(mP.makeTranslation(-pv[0], -pv[1], -pv[2]));
        const pa = GR[g].padre;
        return (loc[g] = pa && GR[pa] && pa !== g ? local(pa).clone().multiply(L) : L);
      };
      for (const [g, m] of mallas) {
        if (k <= 0) { m.setMatrixAt(i, cero); continue; }
        const br = g && pose[g] && pose[g][7] !== undefined && pose[g][7] !== null ? pose[g][7] : (pose._brillo !== undefined ? pose._brillo : 1);
        if (m.geometry.attributes.aBr.getX(i) !== br) { m.geometry.attributes.aBr.setX(i, br); m.geometry.attributes.aBr.needsUpdate = true; }
        if (!g || (!pose[g] && !GR[g].padre)) { m.setMatrixAt(i, m4); continue; }
        m.setMatrixAt(i, mG.copy(m4).multiply(local(g)));
      }
      if (ADJ.length) for (const A of ADJ) if (A.i === i) { A.host.copy(m4); A.hk = k; ponerAdjunto(A); }   // m456: lo que cuelga de esta instancia la sigue
      if (sombra) { const L = sombra.largo * k0 * k;   // el disco, corrido medio largo hacia la sombra y estirado en esa dirección
        k2.set(x + sombra.dx * L * 0.5, z + 0.04 * um, -y + sombra.dz * L * 0.5);
        const base = Math.max(sombra.l, sombra.w) * k0 * k; sc.set(base + L, 1, base * 0.9);
        qS.setFromAxisAngle(Y, Math.atan2(-sombra.dz, sombra.dx));
        sombra.mesh.setMatrixAt(i, k > 0 ? mS.compose(k2, L > base * 0.15 ? qS : q, sc) : cero); sc.setScalar(k0 * k); }
      if (!luces) return;
      const A = luces.pts.geometry.attributes, base = i * (luces.NF + luces.NP);
      const pon = (j, l, kk, cc) => { const lx = l[0] * k0, ly = l[1] * k0, lz = l[2] * k0;   // local (adelante, arriba, derecha) → escena
        A.position.setXYZ(base + j, x + dx * lx + dy * lz, z + ly + lx * sub, -(y + dy * lx - dx * lz)); A.aK.setX(base + j, kk); A.aCol.setX(base + j, cc); };
      O.faros.forEach((l, j) => pon(j, l, k > 0 ? 0.85 : 0, 0));
      (O.pilotos || []).forEach((l, j) => pon(luces.NF + j, l, k > 0 ? 0.22 + 0.78 * freno : 0, 1));
      const f = O.faros[0][0] * k0;
      k2.set(x + dx * f, z + f * sub + 0.08 * um, -(y + dy * f)); sc.set(18 * k0, 1, 7 * k0);
      luces.cono.setMatrixAt(i, k > 0 ? m4.compose(k2, q, sc) : cero);
    },
    listo() {
      for (const [, m] of mallas) m.instanceMatrix.needsUpdate = true;
      if (sombra) sombra.mesh.instanceMatrix.needsUpdate = true;
      if (luces) { const A = luces.pts.geometry.attributes; A.position.needsUpdate = A.aK.needsUpdate = A.aCol.needsUpdate = true;
        luces.pts.material.uniforms.uPx.value = ctx.cuadro ? ctx.cuadro.pxKm : 1; luces.cono.instanceMatrix.needsUpdate = true; }
    },
    brillo(b) { mat.uniforms.uBrillo.value = b; },
    // m510: EL TINTE DE UNA INSTANCIA. tinte(i, color, k) lleva el color de la instancia i (el de sus partes con `tinte`)
    // hacia `color` (THREE.Color) en k (0–1; 0 = su color de siempre). No acumula: quien lo usa lo llama en cada cuadro.
    tinte(i, color, k = 1) {
      const base = op.color ? op.color(i, variantes) : variantes[0], c = TINTE_TMP.copy(base).lerp(color, clamp(k));
      for (const [, m] of mallas) { m.setColorAt(i, c); m.instanceColor.needsUpdate = true; }
    },
    // m456: PARTES COLGADAS DE UNA INSTANCIA. adjunto(i, partes, {desfase, giro, radio_m, sombra}) → {mesh, poner(k, desfase,
    // giro)}: `partes` como las de un objeto ([{geo, color, luz?}], en METROS, ejes del objeto: x adelante, y arriba, z a su
    // derecha) van pegadas a la instancia i (su lugar, su giro, su escala y su altura en cada cuadro; si ella no se ve, tampoco),
    // corridas `desfase` [adelante, arriba, derecha] metros, giradas `giro` y a escala k (0 = no se ve; lo que un evento anima).
    // El núcleo les pone la sombra de contacto del estilo (`radio_m`: el de su huella; `sombra: false` la quita). Vale llamar
    // poner() antes o después de que la pieza ponga la instancia: en el cuadro queda lo último de las dos. Un mismo arreglo
    // `partes` comparte geometría entre adjuntos.
    adjunto(i, partes, o = {}) {
      let geo = GEO_ADJ.get(partes);
      if (!geo) { geo = geoObjeto(partes); geo.setAttribute("aBr", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1), 1)); GEO_ADJ.set(partes, geo); }
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = op.orden || 3; m.matrixAutoUpdate = false; m.visible = false; scene.add(m);
      let sh = null;
      if (matSombra && o.sombra !== false) { sh = new THREE.Mesh(GEO_SOMBRA_ADJ, matSombra); sh.frustumCulled = false; sh.renderOrder = 2; sh.matrixAutoUpdate = false; sh.visible = false; scene.add(sh); }
      const A = { i, m, sh, k: 0, d: o.desfase || [0, 0, 0], giro: o.giro || 0, r: o.radio_m || 0.5, host: new THREE.Matrix4().makeScale(0, 0, 0), hk: 0 };
      ADJ.push(A);
      return { mesh: m, poner(k = 1, desfase, giro) { A.k = k; if (desfase) A.d = desfase; if (giro !== undefined) A.giro = giro; ponerAdjunto(A); } };
    },
  };
  function ponerAdjunto(A) {
    const ve = A.hk > 0 && A.k > 0.01;
    A.m.visible = ve; if (A.sh) A.sh.visible = ve;
    if (!ve) return;
    mG.copy(A.host).multiply(mP.makeTranslation(A.d[0], A.d[1], A.d[2])).multiply(mR.makeRotationY(A.giro)).multiply(mS.makeScale(A.k, A.k, A.k));
    A.m.matrix.copy(mG); A.m.matrixWorldNeedsUpdate = true;
    if (A.sh) { const e2 = mG.elements, d = 2.7 * A.r * k0 * A.hk * Math.min(1, A.k);
      A.sh.matrix.makeScale(d, 1, d).setPosition(e2[12], e2[13] - A.d[1] * k0 * A.hk + 0.04 * um, e2[14]); A.sh.matrixWorldNeedsUpdate = true; }
  }
}
const TINTE_TMP = new THREE.Color();
const GEO_ADJ = new Map();                                        // partes → geometría (los adjuntos de un mismo arreglo la comparten)
const GEO_SOMBRA_ADJ = (() => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; })();

// ---------- cámara: la función del contrato (cada parámetro con e = −(cos(πu) − 1)/2 entre claves) ----------
// `dist` en unidades de la escena (pais: dist_km; ciudad y esquema: dist_m); cerca, lejos y niebla, por mundo (MU.camara)
const CL = M.camara;
// una clave con `sigue` (un actor o un vehículo de un flujo) mira donde está ese móvil en t (el mismo cálculo que
// maqueta3d.camara_en con la `_pos` de la clave); las demás, su punto fijo
function miraDe(k, t) {
  if (!k.sigue) return [k.x, k.y, k.alt];
  const q = anclaEn(k.sigue, t); return [q.x, q.y, altura(q.x, q.y) + (q.lev - (k.sigue.lev || 0)) + (k.lev || 0)];   // lev: `mira_lev_m` de la clave (q.lev: lo que sube un camino con z)
}
// LA CÁMARA CONTINUA (m596, oficio ≥ 2): las claves llevan `curva: 2` (las pone maqueta3d.resolver) y cada parámetro —lo
// que mira, azimut, elevación, fov y el LOGARITMO de la distancia— es una Hermite cúbica monótona por las claves: una
// clave intermedia es un punto de paso (velocidad = media armónica de los dos vuelos, tope 1.5 veces el menor: sin
// sobrepaso) y la velocidad es cero en la primera, la última, la que lleva `para`, la que sigue a un móvil (o es vecina de una que lo sigue) y donde el
// parámetro cambia de sentido o no se mueve. Es la MISMA cuenta que maqueta3d.py (curva_tg, _camara_continua): los gates
// la repiten y scripts/pruebas/maqueta_camara.py exige el mismo número. Sin `curva`, la cámara de siempre (abajo)
const CURVA_TOPE = 1.5, CURVA_PARAMS = ["x", "y", "alt", "azimut", "elevacion", "fov", "ldist"];
const curvaV = (k, p) => p === "ldist" ? Math.log(Math.max(k.dist, 1e-9)) : k[p];
function curvaTg(i, p) {
  if (i <= 0 || i >= CL.length - 1) return 0;
  const a = CL[i - 1], b = CL[i], c = CL[i + 1];
  if (b.para || ((p === "x" || p === "y" || p === "alt") && (a.sigue || b.sigue || c.sigue))) return 0;   // junto a un móvil: lo interpolado es el móvil en t
  const h0 = b.t - a.t, h1 = c.t - b.t;
  if (h0 <= 0 || h1 <= 0) return 0;
  const vb = curvaV(b, p), d0 = (vb - curvaV(a, p)) / h0, d1 = (curvaV(c, p) - vb) / h1;
  if (d0 * d1 <= 0) return 0;
  const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0, m = (w0 + w1) / (w0 / d0 + w1 / d1), tope = CURVA_TOPE * Math.min(Math.abs(d0), Math.abs(d1));
  return Math.max(-tope, Math.min(tope, m));
}
function camaraContinua(i, t) {
  const j = Math.min(i + 1, CL.length - 1), a = CL[i], b = CL[j], h = b.t - a.t;
  const u = h > 0 ? clamp((t - a.t) / h) : 0, h01 = u * u * (3 - 2 * u), h10 = u * (1 - u) * (1 - u), h11 = u * u * (u - 1);
  const mueve = !!(a.sigue || b.sigue), pa = miraDe(a, t), pb = miraDe(b, t), c = {};
  for (const p of CURVA_PARAMS) {
    const n = p === "x" ? 0 : p === "y" ? 1 : p === "alt" ? 2 : -1;
    const va = n >= 0 ? pa[n] : curvaV(a, p), vb = n >= 0 ? pb[n] : curvaV(b, p);
    let v = va + (vb - va) * h01 + h * (h10 * curvaTg(i, p) + h11 * curvaTg(j, p));
    if (!(mueve && n >= 0)) v = Math.min(Math.max(va, vb), Math.max(Math.min(va, vb), v));   // sin sobrepaso, tampoco por redondeo
    c[p] = v;
  }
  const d = Math.min(Math.max(a.dist, b.dist), Math.max(Math.min(a.dist, b.dist), Math.exp(c.ldist)));
  return { x: c.x, y: c.y, alt: c.alt, dist: d, az: c.azimut, el: c.elevacion, fov: c.fov };
}
function camaraEn(t) {
  let i = 0; while (i < CL.length - 2 && t > CL[i + 1].t) i++;
  if (CL[0].curva === 2) return camaraContinua(i, t);
  const a = CL[i], b = CL[Math.min(i + 1, CL.length - 1)];
  const u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t)) : 0, e = -(Math.cos(Math.PI * u) - 1) / 2;
  const L = (k) => a[k] + (b[k] - a[k]) * e;
  const pa = miraDe(a, t), pb = miraDe(b, t), P = (j) => pa[j] + (pb[j] - pa[j]) * e;
  return { x: P(0), y: P(1), alt: P(2), dist: L("dist"), az: L("azimut"), el: L("elevacion"), fov: L("fov") };
}
let CAM = null;
function ponerCamara(t) {
  const c = CAM = camaraEn(t), az = c.az * Math.PI / 180, el = c.el * Math.PI / 180, hd = c.dist * Math.cos(el);
  const CN = MU.camara;
  camera.fov = c.fov; camera.near = Math.max(CN.cerca, c.dist * 0.02); camera.far = CN.lejos; camera.updateProjectionMatrix();
  NIEBLA.set(Math.max(CN.niebla[0], c.dist * CN.niebla[1]), Math.max(CN.niebla[2], c.dist * CN.niebla[3]));
  camera.position.set(c.x + Math.sin(az) * hd, c.alt + c.dist * Math.sin(el), -(c.y - Math.cos(az) * hd));
  camera.up.set(0, 1, 0); camera.lookAt(c.x, c.alt, -c.y); camera.updateMatrixWorld(true);
}

// ---------- el vocabulario: registro de módulos ----------
// Cada módulo (video/maqueta/<clase>/<tipo>.js) se registra solo en window.MAQ.<PIEZAS|EVENTOS|OBJETOS|MUNDOS>[tipo]:
//   pieza:  { orden, armar(ctx, lista) → estado, inicio(t, estado, ctx), en(t, estado, ctx) }                  (todo opcional)
//   evento: { orden, armar(ctx, lista) → estado, inicio(t, estado, ctx), aplicar(t, e, ctx, estado), en(t, estado, ctx) }
//   mundo:  { async cargar(ctx) → estado, armar(ctx, estado), en(t, estado, ctx) }   (UNO por maqueta: MU.escala; un video con varios mundos se graba por tramos, scripts/maqueta_tramos.py)
// `lista`: las piezas (o los eventos) de ese tipo, en el orden del maqueta.json. Los OBJETOS los usan las piezas
// (ctx.MAQ.OBJETOS[id]); el núcleo no los recorre.
const MAQ = window.MAQ = window.MAQ || {};
for (const k of ["PIEZAS", "EVENTOS", "OBJETOS", "ANOTACIONES", "MUNDOS"]) MAQ[k] = MAQ[k] || {};
const EV = M.eventos;
for (const e of EV) if (e.adelanto) { e.t -= e.adelanto; e.dur += e.adelanto; }   // como si ya llevara ese avance
for (const p of M.piezas) if (!MAQ.PIEZAS[p.tipo]) throw new Error("pieza sin módulo: " + p.tipo + " (video/maqueta/piezas/" + p.tipo + ".js)");
for (const e of EV) if (!MAQ.EVENTOS[e.tipo] || !MAQ.EVENTOS[e.tipo].aplicar) throw new Error("evento sin módulo: " + e.tipo + " (video/maqueta/eventos/" + e.tipo + ".js)");
// los módulos que usa esta maqueta, en su orden de armado (empate: piezas antes que eventos, luego por tipo)
const MODS = [];
for (const [clase, reg, lista] of [["pieza", MAQ.PIEZAS, M.piezas], ["evento", MAQ.EVENTOS, EV]]) {
  for (const tipo of [...new Set(lista.map((o) => o.tipo))]) MODS.push({ clase, tipo, def: reg[tipo], lista: lista.filter((o) => o.tipo === tipo), estado: null });
}
MODS.sort((a, b) => (a.def.orden || 0) - (b.def.orden || 0) || (a.clase === b.clase ? 0 : a.clase === "pieza" ? -1 : 1) || (a.tipo < b.tipo ? -1 : a.tipo > b.tipo ? 1 : 0));
const ESTADO_EV = {};

// lo que el núcleo comparte con los módulos (lo de un cuadro va en ctx.cuadro)
const ctx = {
  THREE, M, MAQ, W, H, COL, CFG, ES, EXAG,
  hora: ES.hora, noche: ES.noche, luzDir: LUZ_DIR,                  // la hora del mundo; noche = luces encendidas; luzDir: de dónde viene la luz (Vector3, y arriba)
  lin, clamp, suave, hash,
  scene, renderer, camera,
  // el MUNDO (lo pone su módulo en cargar): altura(x, y) → unidades de la escena (ya exagerada) · geo(lon, lat) → [x, y]
  // (pais y ciudad; null en esquema) · km = geo (nombre de antes). Lo que el resolver ya trae: unidad_m (metros por
  // unidad), caja [x0, y0, x1, y1], caminos {nombre: [[x, y, s, 0], …]} y lugares {id: {x, y, nombre}}
  altura: null, geo: null, km: null, V3,                         // V3(x, y, lev) → Vector3 sobre el suelo
  suelo: null, relieve,                                          // suelo(x, y): el del mundo SIN el relieve de pieza (altura = suelo + relieve)
  campoEn,                                                       // campoEn(campo, x, y): la altura de UN campo de MAQUETA.mundo.alturas (null si no lo cubre; m475)
  escala: MU.escala, unidad_m: MU.unidad_m, metros: (v) => v / MU.unidad_m,   // metros reales → unidades de la escena
  caja: MU.caja, caminos: MU.caminos || {}, lugares: MU.lugares || {},
  camino: (nombre) => (MU.caminos || {})[nombre] || null,
  enCamino: (nombre, s) => enCadena(ctx.camino(nombre), s),      // {x, y, dx, dy, z}: el punto a s de su inicio, hacia dónde va y su altura propia (null: sin ella)
  puntoEnS, distCadena, zEnS,                                    // zEnS(cad, s): la altura propia de una cadena [x, y, s, salto, z] (m372)
  alturaEnCamino, posarEnCamino,                                 // la altura (y la pendiente) de lo que va por un camino con z o con campos solo_caminos; null = la del suelo
  enZona, recortes: RECORTES,                                    // enZona(zona, x, y): círculo {x, y, r} o {poligono}; recortes: las huellas `_recorte` de las piezas (m379)
  ocultar: (pieza, zona, k = 1) => { const O = ctx.cuadro.ocultos; (O[pieza] = O[pieza] || []).push({ zona: zona || null, k }); },   // m365: un evento retira lo que se mueve de una pieza (su flota con op.pieza)
  firme: (o) => { o.userData.firme = true; return o; },          // m353: una malla que el terremoto no rompe (una pieza la marca)
  sombraK: (mat, k) => { if (U_SOMBRA.uSombraK.value > 0 && mat.uniforms) mat.uniforms.uSombraK = { value: clamp(k) }; return mat; },   // m379: cuánto oscurece la sombra real sobre ese material
  aristas,                                                       // aristas(pos, {color, px, alfa, orden}): segmentos con ancho en px (m352)
  hundido,                                                       // hundido(x, y): lo que restan los campos `hundir` (m365; la malla pais lo dibuja)
  // m472: los cortes animados (hundir con fase): camposAnimados (los de MAQUETA.mundo.alturas), hundidoEn(x, y) (lo que bajan
  // en este cuadro) y corteRelieve() → ¿este mundo los dibuja? (falso por defecto: lo pone en verdadero el mundo pais; con
  // falso, la pieza conserva su dibujo de antes)
  camposAnimados: CAMPOS_ANIM, hundidoEn, corteRelieve: () => false,
  GLSL_COMUN, VERT_CINTA, uComun,                                // (el mundo pais añade NR, NC, NO, GLSL_RUPTURA, uRuptura, superficie)
  geoCinta, pegar, cinta: cintaSimple, registrarCinta,           // registrarCinta(mat, base): una cinta con shader propio que el núcleo ensancha con la distancia
  superficieVista,                                               // superficieVista(base) → (x, y): la superficie de la malla sobre `base` (pais)
  // el suelo que se ve, sin relieve de pieza (con lo que hunden los campos `hundir`: la malla pais lo dibuja)
  sueloVisto: (x, y) => (SUELO_VISTO || (SUELO_VISTO = superficieVista(HAY_HUNDIR && MU.escala === "pais" ? (a, b) => (ctx.suelo || ctx.altura)(a, b) + hundido(a, b) : ctx.suelo || ctx.altura)))(x, y),
  // m533: LA SUPERFICIE REAL con el relieve de pieza. superficieVista(ctx.altura) muestrea el relieve de una pieza donde la
  // malla del mundo tiene vértices (en pais, uno cada ≈ 1.4 km: un cono queda achatado). relieveVisto(x, y) = el suelo del
  // mundo que se ve + el relieve de pieza EXACTO en el punto (donde la pieza dibuja su ladera), y rejillaRelieve dice dónde
  // lo hay ([{caja, nx, ny, hundir}] por campo; vacía = sin relieve: lo de siempre). Para lo que se posa sobre lo que se ve.
  rejillaRelieve: CAMPOS.filter((c) => !c.solo_caminos).map((c) => ({ caja: c.caja, nx: c.nx || 0, ny: c.ny || 0, hundir: !!c.hundir })),
  relieveVisto: (x, y) => (SUELO_MUNDO || (SUELO_MUNDO = superficieVista(ctx.suelo || ctx.altura)))(x, y) + relieve(x, y),
  tonos: TONOS, sombra, malla,                                   // superficies de mundo (ciudad, esquema): colores, luz y geometría
  // lo que se mueve: tray (evaluar una trayectoria T/S suavizada), moviles (id → (t, n) → {x, y, dx, dy, v, vis}: lo registran
  // actor y flujo; lo siguen la cámara y las anotaciones), ancla(A, t) y flota(tipo, n, {tamano, lev, luces, color, orden, cabeceo})
  tray, moviles: MOVILES, ancla: (A, t) => anclaEn(A, t), flota,
  // m522: los huecos del suelo (zonas `_recorte` con `hueco: true`): hueco(pieza, forma) lo escribe la pieza en cada cuadro
  // (su forma de hoy; null = cerrado) y huecoSuelo() lo pide el mundo para su material (null si no hay ninguno)
  huecos: HUECOS, huecoSuelo, hueco: (pieza, forma) => { (ctx.cuadro.huecos || (ctx.cuadro.huecos = {}))[pieza] = forma || null; },
  casas: CASAS, publicarCasas,                                   // m502: las casas que publican las piezas (id → [{x, y, la, lb, rumbo, alto, grupo}])
  voxelLado, VOXEL_B,                                           // [estilo:voxel] el lado del bloque (bi, bj) según la cámara (m390)
  linea: (id, cn) => { LINEAS[id] = cn; },                       // una cinta que «resaltar» sube por el id de su pieza
  fallas: [], idxFalla: () => -1,                                // los pone piezas/falla.js (la superficie y voxel los leen)
  luces: [],                                                     // los pone piezas/luces.js: [{x, y, peso, id, pieza (índice), pieza_id, on, ac, v}]
  proyectar: null,                                               // (x, y, z) → [px, py] | null (la misma que recibe la capa 2D)
  // {t, k, pxKm, dist, dist_km, brillo, elementos, ondas, rupturas, ocultos, fases, relojes}: se rehace en cada cuadro. pxKm = píxeles
  // que mide UNA unidad de la escena vista a UNA unidad de distancia (H / (2·tan(fov/2))): algo de tamaño s a distancia d
  // mide s·pxKm/d px (en un mundo pais la unidad es el km; en ciudad y esquema, el metro). fases: ctx.fase (m412)
  cuadro: null,
  // m412: fase(pieza, nombre, avance) la escribe un evento (guarda el mayor avance de ese cuadro); fase(pieza, nombre) la lee
  // la pieza (0 si nadie la escribió). Todo en ctx.cuadro.fases[pieza][nombre] (0–1)
  fase: (pieza, nombre, v) => { const F = ctx.cuadro.fases, f = F[pieza] || (F[pieza] = {});
    if (v === undefined) return f[nombre] || 0; f[nombre] = Math.max(f[nombre] || 0, clamp(v)); return f[nombre]; },
  // faseEscrita(pieza, nombre) → ¿alguien escribió esa fase en este cuadro? (sin `nombre`: alguna). Para «la fase manda»: una
  // fase escrita en 0 no es lo mismo que una que nadie escribió (la pieza sigue con su animación propia)
  faseEscrita: (pieza, nombre) => { const f = ctx.cuadro.fases[pieza]; return !!f && (nombre === undefined ? Object.keys(f).length > 0 : nombre in f); },
  // EL RELOJ de una pieza (m525/m539): reloj(pieza, nombre, s) lo escribe un evento (SEGUNDOS que lleva en marcha algo de
  // SU pieza: un tramo, un circuito; guarda el mayor del cuadro) y reloj(pieza, nombre) lo lee la pieza (0 si nadie lo
  // escribió); relojEscrito(pieza, nombre) → ¿lo escribió alguien? (sin `nombre`: alguno: «manda el evento»). Todo en
  // ctx.cuadro.relojes[pieza][nombre]: se rehace en cada cuadro, como las fases
  reloj: (pieza, nombre, s) => { const R = ctx.cuadro.relojes, r = R[pieza] || (R[pieza] = {});
    if (s === undefined) return r[nombre] || 0; r[nombre] = nombre in r ? Math.max(r[nombre], +s || 0) : +s || 0; return r[nombre]; },
  relojEscrito: (pieza, nombre) => { const r = ctx.cuadro.relojes[pieza]; return !!r && (nombre === undefined ? Object.keys(r).length > 0 : nombre in r); },
};
let MUNDO_EST = null;
function armarVocabulario() {
  for (const m of MODS) {
    m.estado = m.def.armar ? m.def.armar(ctx, m.lista) : null;
    if (m.clase === "evento") ESTADO_EV[m.tipo] = m.estado;
  }
}

// ---------- el estado del mundo en t ----------
function mundoEn(t) {
  const c = CAM, pxKm = H / (2 * Math.tan(c.fov * Math.PI / 360));   // px por unidad a 1 unidad de distancia
  const dk = c.dist * MU.km;                                         // la distancia en km (pais: la misma)
  const k = clamp(1 + 70 / dk, 1, 2.4);                              // las líneas engordan al acercarse
  // brillo: id de pieza → factor (resaltar) · elementos: id de pieza → [{x, y, k}] (resaltar con `elemento`: un edificio,
  // una calle) · ondas: [{x, y, pieza, r, k}] · rupturas: las que ya empezaron (voxel)
  // fases (m412): pieza → {fase: avance 0–1}; el canal oficial por el que un evento le dice a SU pieza en qué fase va (lo
  // escribe el evento en `aplicar` o en su `en`; la pieza lo lee en su `en`, que corre después si su `orden` es mayor)
  ctx.cuadro = { t, k, pxKm, dist: c.dist, dist_km: dk, brillo: {}, elementos: {}, ondas: [], rupturas: [], ocultos: {}, fases: {}, relojes: {} };
  for (const m of MODS) if (m.def.inicio) m.def.inicio(t, m.estado, ctx);
  for (const e of EV) MAQ.EVENTOS[e.tipo].aplicar(t, e, ctx, ESTADO_EV[e.tipo]);
  for (const m of MODS) if (m.def.en) m.def.en(t, m.estado, ctx);
  const brillo = ctx.cuadro.brillo;
  for (const cn of cintas) cn.mat.uniforms.uAncho.value = cn.base * clamp(1 + 30 / dk, 1, 1.8);
  for (const id in LINEAS) LINEAS[id].mat.uniforms.uAlfa.value = Math.min(1, LINEAS[id].alfa * (brillo[id] || 1) * (brillo[id] ? 1.3 : 1));
  if (MUNDO.en) MUNDO.en(t, MUNDO_EST, ctx);                       // el mundo, al final (voxel: la falla y las ondas tiñen los cubos)
}

// ---------- cuadro ----------
const _v = new THREE.Vector3();
// proyección de un punto del mundo (unidades de la escena, con su altura ya exagerada) → píxeles; null si queda detrás de la cámara
function proyectar(x, y, z) {
  _v.set(x, z, -y).applyMatrix4(camera.matrixWorldInverse);
  if (_v.z > -camera.near) return null;
  _v.set(x, z, -y).project(camera);
  return [(_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H];
}
ctx.proyectar = proyectar;
// lo que la capa 2D (y sus anotaciones) necesita del mundo: dónde está un ancla en t y la altura del suelo (unidades de la escena)
const CAPA_MUNDO = { ancla: (A, t) => anclaEn(A, t), altura: (x, y) => altura(x, y), metros: (v) => v / MU.unidad_m };
// ---------- sombras reales: el pase de profundidad desde la luz (función pura del cuadro) ----------
const SOMBRAS = (() => {
  const k = MU.escala !== "pais" ? (CFG.sombras || 0) : 0;      // solo en mundos de cerca (en el mapa, el relieve ya trae su sombreado)
  if (!(k > 0)) return null;
  const tam = 2048, rt = new THREE.WebGLRenderTarget(tam, tam, { depthBuffer: true });
  rt.depthTexture = new THREE.DepthTexture(tam, tam); rt.depthTexture.type = THREE.UnsignedIntType;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10), mat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  mat.polygonOffset = true; mat.polygonOffsetFactor = 2; mat.polygonOffsetUnits = 4;
  U_SOMBRA.uSombraK.value = k; U_SOMBRA.uLuzW.value.copy(LUZ_DIR).normalize(); U_SOMBRA.uSombraTx.value = 1 / tam;
  U_SOMBRA.uVolumen.value = CFG.volumen || 0;
  return { rt, cam, mat, tam, ocultos: [] };
})();
// m603 · LUZ DE CIELO (cfg.hemi = {k, arriba, abajo}: dos colores DEL ESTILO por su nombre; solo en el `cfg.oficio` de los
// estilos de cerca, así que una maqueta anterior no la ve): en mundos de cerca, nunca en el mapa (el relieve ya trae su luz)
if (MU.escala !== "pais" && CFG.hemi && CFG.hemi.k > 0 && COL[CFG.hemi.arriba] && COL[CFG.hemi.abajo]) {
  U_SOMBRA.uHemi.value = CFG.hemi.k; U_SOMBRA.cHemiA.value.copy(lin(COL[CFG.hemi.arriba])); U_SOMBRA.cHemiB.value.copy(lin(COL[CFG.hemi.abajo]));
}
function proyectaSombra(o) {   // ¿este objeto tapa la luz? mallas opacas con volumen (ni líneas, ni puntos, ni lo transparente, ni el fondo)
  const m = o.material;
  return o.isMesh && m && !m.transparent && m.depthWrite !== false && m.depthTest !== false && !(m.uniforms && m.uniforms.uAncho) && !o.userData.sinSombra;
}
// m659, m772, m713 (OFICIO ≥ 3) · lo que una malla HUNDE (malla.hundir: uHund por grupo) también se hunde en el pase de sombras.
// Con `scene.overrideMaterial` el pase dibujaba la malla con un MeshDepthMaterial, que no corre su vertex shader: lo hundido
// seguía proyectando la sombra entera (los constructores ponían cada casa en su propia malla o la marcaban `sinSombra`). Con
// oficio 3 cada malla con grupos lleva un GEMELO de profundidad con el mismo desplazamiento y los MISMOS uniformes (sigue el
// cuadro, sin copiar nada); las demás usan el material de profundidad de siempre.
const GEMELOS_SOMBRA = new WeakMap();
function gemeloSombra(mat) {
  let g = GEMELOS_SOMBRA.get(mat);
  if (g) return g;
  const NG = mat.uniforms.uHund.value.length - 1;
  g = new THREE.ShaderMaterial({ uniforms: { uHund: mat.uniforms.uHund }, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4,
    vertexShader: `attribute float aGrupo; uniform float uHund[${NG + 1}];
      void main(){ int g = int(aGrupo + 0.5); float h = 0.0;
        for (int i = 1; i <= ${NG}; i++) if (i == g) { h = uHund[i]; }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position - vec3(0.0, h, 0.0), 1.0); }`,
    fragmentShader: "void main(){ gl_FragColor = vec4(1.0); }" });
  GEMELOS_SOMBRA.set(mat, g);
  return g;
}
function pasarSombras() {
  if (!SOMBRAS) return;
  const S = SOMBRAS, c = CAM, R = Math.max(c.dist * 1.7, 45 / MU.unidad_m), L = U_SOMBRA.uLuzW.value;
  // la luz, ortográfica y centrada en lo que mira la cámara (alineada a su rejilla de texeles: sin temblor al mover la cámara)
  const up = Math.abs(L.y) > 0.98 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const ejeX = new THREE.Vector3().crossVectors(up, L).normalize(), ejeY = new THREE.Vector3().crossVectors(L, ejeX).normalize();
  const obj = new THREE.Vector3(c.x, c.alt, -c.y), tex = 2 * R / S.tam;
  U_SOMBRA.uSombraTxW.value = tex;
  const ux = Math.round(obj.dot(ejeX) / tex) * tex, uy = Math.round(obj.dot(ejeY) / tex) * tex, uz = obj.dot(L);
  obj.copy(ejeX).multiplyScalar(ux).addScaledVector(ejeY, uy).addScaledVector(L, uz);
  S.cam.left = -R; S.cam.right = R; S.cam.top = R; S.cam.bottom = -R; S.cam.near = R * 0.05; S.cam.far = R * 8;
  S.cam.position.copy(obj).addScaledVector(L, R * 4); S.cam.up.copy(up); S.cam.lookAt(obj); S.cam.updateProjectionMatrix(); S.cam.updateMatrixWorld(true);
  S.ocultos.length = 0;
  scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine) && o.visible && !proyectaSombra(o)) { o.visible = false; S.ocultos.push(o); } });
  const fondo0 = scene.background;
  const cambiados = [];
  if ((M.oficio || 1) >= 3) {   // cada malla con su material de profundidad: el gemelo si hunde grupos, el común si no
    scene.traverse((o) => { if (o.isMesh && o.visible) { cambiados.push([o, o.material]); o.material = (o.material.uniforms && o.material.uniforms.uHund) ? gemeloSombra(o.material) : S.mat; } });
  } else scene.overrideMaterial = S.mat;
  renderer.setRenderTarget(S.rt); renderer.clear(); renderer.render(scene, S.cam); renderer.setRenderTarget(null);
  for (const [o, mat0] of cambiados) o.material = mat0;
  scene.overrideMaterial = null; scene.background = fondo0;
  for (const o of S.ocultos) o.visible = true;
  U_SOMBRA.tSombra.value = S.rt.depthTexture;
  U_SOMBRA.uSombraM.value.multiplyMatrices(S.cam.projectionMatrix, S.cam.matrixWorldInverse);
}

// ---------- resplandor (CFG.resplandor, de noche en mundos de cerca): lo que brilla deja un halo suave ----------
// La imagen NO cambia: sobre ella se SUMA la escena a un cuarto de tamaño, cortada a lo más brillante y desenfocada
// (cuatro pasadas). Función pura del cuadro; el cielo queda fuera (sus estrellas se dibujan por píxel).
const RESPLANDOR = (() => {
  const k = MU.escala !== "pais" ? (CFG.resplandor || 0) : 0;
  if (!(k > 0)) return null;
  const w = Math.round(W / 4), h = Math.round(H / 4);
  // m598: con oficio ≥ 2 la escena del halo se pinta con MSAA ×4 (sus bordes brillantes ya no titilan al moverse la cámara)
  const a = new THREE.WebGLRenderTarget(w, h, M.oficio >= 2 ? { depthBuffer: true, samples: 4 } : { depthBuffer: true }), b =new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }), c = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  const vs = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const blur = new THREE.ShaderMaterial({ uniforms: { tex: { value: null }, dir: { value: new THREE.Vector2() }, umbral: { value: 2 } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tex; uniform vec2 dir; uniform float umbral; varying vec2 vUv;
      vec3 toma(vec2 uv) { vec3 x = texture2D(tex, uv).rgb; return x * smoothstep(umbral, umbral + 0.22, max(x.r, max(x.g, x.b))); }
      void main(){ vec3 s = toma(vUv) * 0.227 + (toma(vUv + dir * 1.385) + toma(vUv - dir * 1.385)) * 0.316 + (toma(vUv + dir * 3.231) + toma(vUv - dir * 3.231)) * 0.070;
        gl_FragColor = vec4(s, 1.0); }` });
  const suma = new THREE.ShaderMaterial({ uniforms: { tex: { value: null }, k: { value: k } }, vertexShader: vs, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    fragmentShader: "uniform sampler2D tex; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tex, vUv).rgb * k, 1.0); }" });
  const escena = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur); quad.frustumCulled = false; escena.add(quad);
  return { a, b, c, w, h, blur, suma, escena, quad, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cielo: scene.children.find((o) => o.userData.cielo) };
})();
function pasarResplandor() {
  if (!RESPLANDOR) return;
  const R = RESPLANDOR, u = R.blur.uniforms, negro = renderer.getClearColor(new THREE.Color()).clone();
  if (R.cielo) R.cielo.visible = false;
  RES.set(R.w, R.h); renderer.setClearColor(0x000000, 1);
  renderer.setRenderTarget(R.a); renderer.clear(); renderer.render(scene, camera);
  RES.set(W, H); renderer.setClearColor(negro, 1);
  if (R.cielo) R.cielo.visible = true;
  R.quad.material = R.blur;
  const paso = (de, a, dx, dy, umbral) => { u.tex.value = de.texture; u.dir.value.set(dx / R.w, dy / R.h); u.umbral.value = umbral; renderer.setRenderTarget(a); renderer.render(R.escena, R.cam); };
  paso(R.a, R.b, 1, 0, 0.6); paso(R.b, R.c, 0, 1, -1); paso(R.c, R.b, 2.4, 0, -1); paso(R.b, R.c, 0, 2.4, -1);
  renderer.setRenderTarget(null);
  const ac = renderer.autoClear; renderer.autoClear = false;
  R.quad.material = R.suma; R.suma.uniforms.tex.value = R.c.texture; renderer.render(R.escena, R.cam);
  renderer.autoClear = ac;
}

// ---------- tinta (CFG.tinta, estilo contorno en mundos de cerca; m391): la línea de la ilustración ----------
// Sobre la imagen ya pintada se dibuja, en el color de `linea`, la silueta y las aristas de TODO lo que hay en la escena
// (edificios, objetos, vehículos, árboles, puentes), sin que cada pieza traiga sus líneas: la escena se pinta otra vez solo
// a un mapa de profundidad y un filtro busca dónde se quiebra. En una cara plana 1/z es lineal en pantalla (su segunda
// diferencia es cero): lo que queda son los saltos (siluetas) y los quiebres (aristas). Lo que no escribe profundidad
// (sombras de contacto, halos, humo) no lleva línea. Función pura del cuadro. cfg.tinta: {px: grosor, fuerza, arista: umbral}.
const TINTA = (() => {
  const o = MU.escala !== "pais" ? CFG.tinta : null;
  if (!o || !(o.fuerza > 0)) return null;
  // m598 (tinta.ss = 2, oficio ≥ 2): la profundidad se pinta al doble de lado y la línea de cada píxel es el promedio de sus
  // cuatro submuestras (supermuestreo SOLO de la tinta: el lienzo, los puntos y los anchos en píxeles no cambian). Sin `ss`,
  // la línea de siempre (una muestra por píxel: escalonada en árboles y barandas)
  // El grosor: con una muestra por píxel el vecino a `px` cae en el texel más cercano (1.7 → 2 px: una línea de ≈ 4 px);
  // al doble de lado caería a 1.5 px y el promedio la suaviza: salía de la MITAD de grosor y los contornos de los objetos se
  // perdían. Con `ss` el vecino va a round(px) + ¼ de píxel (el mismo grosor de siempre, con el borde suave)
  const SS = o.ss === 2 ? 2 : 1, PX = SS === 2 ? Math.max(1, Math.round(o.px || 1.3)) + 0.25 : (o.px || 1.3);
  const rt = new THREE.WebGLRenderTarget(W * SS, H * SS, { depthBuffer: true }); rt.depthTexture = new THREE.DepthTexture(W * SS, H * SS);
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true,
    uniforms: { tD: { value: rt.depthTexture }, uPx: { value: new THREE.Vector2(PX / W, PX / H) }, uNF: { value: new THREE.Vector2(1, 1000) },
      cTinta: { value: lin(COL.linea).clone().convertLinearToSRGB() }, uK: { value: o.fuerza }, uUmbral: { value: o.arista || 0.004 }, uDist: { value: 1 },
      uSub: { value: new THREE.Vector2(0.25 / W, 0.25 / H) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D tD; uniform vec2 uPx, uNF, uSub; uniform vec3 cTinta; uniform float uK, uUmbral, uDist; varying vec2 vUv;
      float w(vec2 uv) { float d = texture2D(tD, uv).x * 2.0 - 1.0; return (uNF.y + uNF.x - d * (uNF.y - uNF.x)) / (2.0 * uNF.x * uNF.y); }   // 1/z
      float linea(vec2 p) {
        float c = w(p), l = w(p - vec2(uPx.x, 0.0)), r = w(p + vec2(uPx.x, 0.0)), u = w(p + vec2(0.0, uPx.y)), d = w(p - vec2(0.0, uPx.y));
        float m = max(c, max(max(l, r), max(u, d)));
        float e = (abs(l + r - 2.0 * c) + abs(u + d - 2.0 * c)) / m;
        return smoothstep(uUmbral, uUmbral * 3.0, e) * uK * (1.0 - smoothstep(1.3, 3.0, 1.0 / (m * uDist)));   // lejos (más de ~2 distancias de lo que mira la cámara) la línea se apaga: allá todo es quiebre
      }
      void main(){
        ${SS === 2 ? "float a = 0.25 * (linea(vUv + vec2(-uSub.x, -uSub.y)) + linea(vUv + vec2(uSub.x, -uSub.y)) + linea(vUv + vec2(-uSub.x, uSub.y)) + linea(vUv + uSub));" : "float a = linea(vUv);"}
        if (a < 0.004) discard;
        gl_FragColor = vec4(cTinta, a); }` });
  const escena = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; escena.add(quad);
  return { rt, mat, escena, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cielo: scene.children.find((x) => x.userData.cielo) };
})();
function pasarTinta() {
  if (!TINTA) return;
  const T = TINTA;
  if (T.cielo) T.cielo.visible = false;
  renderer.setRenderTarget(T.rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
  if (T.cielo) T.cielo.visible = true;
  T.mat.uniforms.uNF.value.set(camera.near, camera.far); T.mat.uniforms.uDist.value = CAM.dist;
  const ac = renderer.autoClear; renderer.autoClear = false;
  renderer.render(T.escena, T.cam);
  renderer.autoClear = ac;
}

function renderAt(t) {
  UT.value = t;
  ponerCamara(t);
  mundoEn(t);
  pasarSombras();
  renderer.render(scene, camera);
  pasarResplandor();
  pasarTinta();
  if (window.__capa) window.__capa(t, proyectar, CAPA_MUNDO);
}

// ---------- contrato HyperFrames ----------
window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};
window.__hf.buildReady["maqueta"] = (async () => {
  const [est] = await Promise.all([MUNDO.cargar ? MUNDO.cargar(ctx) : null, ...(window.__capaFuentes || []).map((f) => document.fonts.load(f))]);
  MUNDO_EST = est;
  ctx.suelo = ctx.altura;                                         // el suelo del mundo, sin el relieve de pieza
  if (CAMPOS.length) ctx.altura = (x, y) => ctx.suelo(x, y) + relieve(x, y);
  // ctx.sueloBajo(id) → (x, y): el suelo del mundo + el relieve de las DEMÁS piezas (sin el de `id`): donde se posa una pieza
  // que publica relieve propio y va sobre la loma de otra (con ctx.suelo se entierra; con ctx.altura se sube a sí misma)
  ctx.sueloBajo = (id) => { const otros = CAMPOS.filter((c) => c.de !== id && !c.solo_caminos);
    return (x, y) => { let h = null, b = null;
      for (const c of otros) { const v = campoEn(c, x, y); if (v === null) continue; if (c.hundir) { if (b === null || v < b) b = v; } else if (h === null || v > h) h = v; }
      return ctx.suelo(x, y) + (h || 0) + (b || 0); }; };
  await document.fonts.ready;
  if (MUNDO.armar) MUNDO.armar(ctx, MUNDO_EST);
  armarVocabulario();
  ponerCamara(0);
  await renderer.compileAsync(scene, camera);
  // m512: un módulo que lanza al dibujar (un ReferenceError en su `en`) no tumbaba nada: el error se quedaba en la consola,
  // el cuadro salía sin él y `maqueta_modulo.py check` decía ok. En la maqueta de PRUEBA (MAQUETA._prueba, solo la del
  // check) se ensaya aquí cada cuadro de la hoja: si uno lanza, queda escrito con su segundo (MAQ_ERROR) y la carga falla.
  // Un video no trae `_prueba`: nada cambia.
  if (M._prueba) {
    for (const t of M._prueba.tiempos || []) {
      try { renderAt(t); } catch (e) {
        window.__maqError = "MAQ_ERROR t=" + t + " " + (e && e.stack ? String(e.stack).split("\n").slice(0, 3).join(" | ") : String(e));
        console.error(window.__maqError);
        throw new Error(window.__maqError);
      }
    }
    // MEDIR (2026-12-12; `maqueta3d.py medir`, `maqueta_modulo.py check`): con `_prueba.medir` la página no entrega cuadros.
    // Dibuja cada segundo pedido tres veces y mide lo que tarda EL DIBUJO (sin arrancar el navegador ni capturar: lo que
    // casi no cambia con la carga de la máquina), cuenta lo que hay en la escena (triángulos de las mallas con sus
    // instancias, instancias, llamadas de dibujo de todas las pasadas) y lo devuelve por el camino de MAQ_ERROR: la
    // carga «falla» con MAQ_INFO {json}. Un video no trae `_prueba`: nada cambia.
    if (M._prueba.medir) {
      const ts = (M._prueba.tiempos || []).length ? M._prueba.tiempos : [0], gl = renderer.getContext(), px = new Uint8Array(4), ms = [];
      const fin = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // espera a que el cuadro esté dibujado de verdad
      renderAt(ts[0]); fin();
      for (let v = 0; v < 3; v++) for (const t of ts) { const a = performance.now(); renderAt(t); fin(); ms.push(performance.now() - a); }
      ms.sort((a, b) => a - b);
      renderer.info.autoReset = false; renderer.info.reset(); renderAt(ts[ts.length - 1]); fin();
      let tri = 0, inst = 0, mallas = 0;
      scene.traverse((o) => {
        if (!o.visible || !o.geometry || !(o.isMesh || o.isPoints || o.isLine)) return;
        const g = o.geometry, n = o.isInstancedMesh ? o.count : 1, c = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
        mallas++; if (o.isInstancedMesh) inst += n; if (o.isMesh) tri += (c / 3) * n;
      });
      window.__maqError = "MAQ_INFO " + JSON.stringify({ ms_dibujo: +ms[Math.floor(ms.length / 2)].toFixed(2), ms_max: +ms[ms.length - 1].toFixed(2),
        triangulos: Math.round(tri), instancias: inst, mallas, llamadas: renderer.info.render.calls, triangulos_pasadas: renderer.info.render.triangles,
        geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures });
      console.error(window.__maqError);
      throw new Error(window.__maqError);
    }
  }
  renderAt(0);
  const px = new Uint8Array(4), gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // termina el primer cuadro
  window.__maquetaLista = true;
})();
if (M._prueba) window.__hf.buildReady["maqueta"].catch((e) => { if (!window.__maqError) { window.__maqError = "MAQ_ERROR carga " + (e && e.stack ? String(e.stack).split("\n").slice(0, 3).join(" | ") : String(e)); console.error(window.__maqError); } });
window.addEventListener("hf-seek", (e) => { if (window.__maquetaLista) renderAt(e.detail.time); });
window.__renderAt = renderAt;
