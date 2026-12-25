// Objeto del teatrino: «billete1q», una MAQUETA del billete de un quetzal que circulaba en 1998 (1 unidad = medio largo;
// la proporción, 2.35 a 1, se midió en el catálogo del Banco de Guatemala). No es una reproducción: solo dibuja los rasgos
// de su ficha (billete1q.json → rasgos), simplificados, sin serie, sin firmas y con la palabra «MAQUETA» donde iría la serie.
// El frente mira a +z; el reverso, liso, a −z. Es una hoja de verdad: una malla fina con su grueso, que se curva y se dobla.
//   · gastar (0 … 1) lo lleva de nuevo a muy usado: pierde color, salen los dobleces en cruz, se le doblan y redondean las
//     esquinas, se arruga y se le abre una rotura corta en el borde de arriba. Sigue entero.
// Contrato de un objeto: arma(T, kit, opciones) → { grupo, reposo?, acciones? }  (ver objetos/moneda1q.js).
// Colores solo por variables (kit.color / kit.css): las pone scripts/teatrino.py desde la ficha del catálogo.

const W = 731, H = 311, X0 = 188, Y0 = 75;                  // el grabado se dibuja en las coordenadas de la lámina del catálogo
const MH = H / W;                                           // medio alto de la hoja, en unidades (el medio largo es 1)
const GRUESO = 0.005;                                       // el canto del papel (exagerado: si no, de lado desaparece)
const NX = 320, NY = 136;                                   // la malla
const ROTURA = { x: 0.2, hondo: 0.15 };                     // la rotura: en el borde de arriba, entre el nombre del banco y el retrato
const RASGA = 0.5;                                          // desde qué tanto uso se abre
const TAU = Math.PI * 2;
const tope = (x, a, b) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { const t = tope((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gris = (v) => { const h = Math.round(tope(v, 0, 1) * 255).toString(16).padStart(2, "0"); return "#" + h + h + h; };
const zigzag = (y) => { const d = MH - y; return (Math.sin(d * 61) * 0.0075 + Math.sin(d * 143 + 1) * 0.004) * suave(0, 0.02, d) * suave(ROTURA.hondo * 1.5, ROTURA.hondo * 0.8, d); };   // por dónde corre la rotura

// ── dibujar en la lámina ─────────────────────────────────────────────────────────────────────────────────────────────
function camino(g, q, cierra = true) { g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (cierra) g.closePath(); }
function curva(pts, paso) {                                 // Catmull-Rom por [x, y, ancho]
  const s = [], n = pts.length, p = (i) => pts[tope(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < paso; k++) {
    const t = k / paso, a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
    s.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  s.push(pts[n - 1].slice());
  return s;
}
function buril(g, pts, paso = 10) {                         // un trazo de grabador: engorda y adelgaza
  const s = curva(pts, paso), izq = [], der = [], n = s.length;
  for (let i = 0; i < n; i++) {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = Math.max(0.05, s[i][2]) / 2;
    izq.push([s[i][0] - (b[1] - a[1]) / l * w, s[i][1] + (b[0] - a[0]) / l * w]); der.push([s[i][0] + (b[1] - a[1]) / l * w, s[i][1] - (b[0] - a[0]) / l * w]);
  }
  camino(g, izq.concat(der.reverse())); g.fill();
}
const UNO = [[-0.23, -0.25], [-0.03, -0.5], [0.11, -0.5], [0.11, 0.37], [0.24, 0.37], [0.24, 0.5], [-0.24, 0.5], [-0.24, 0.37], [-0.1, 0.37], [-0.1, -0.24]];
const uno = (cx, cy, h) => UNO.map(([x, y]) => [cx + x * h, cy + y * h]);
function grecas(g, x0, y0, x1, y1, s, ancho) {              // una franja de grecas: el tejido de fondo de los marcos
  g.lineWidth = ancho; g.lineJoin = "miter"; g.beginPath();
  s = (x1 - x0) / Math.max(1, Math.round((x1 - x0) / s));                  // que la última cierre justo en la orilla
  const filas = Math.max(1, Math.round((y1 - y0) / s)), alto = (y1 - y0) / filas, m = s * 0.13;
  for (let f = 0; f < filas; f++) for (let i = 0, x = x0; x < x1 - 0.01; x += s, i++) {
    const v = (i + f) % 2, px = (u) => x + m + u * (s - 2 * m), py = (u) => y0 + f * alto + m + (v ? 1 - u : u) * (alto - 2 * m);
    [[0, 1], [0, 0], [1, 0], [1, 0.8], [0.32, 0.8], [0.32, 0.38], [0.68, 0.38]].forEach((p, k) => (k ? g.lineTo(px(p[0]), py(p[1])) : g.moveTo(px(p[0]), py(p[1]))));
  }
  g.stroke();
}
function dentro(g, q, pinta) { g.save(); camino(g, q); g.clip(); pinta(); g.restore(); }
function letrero(g, texto, x, y, ancho, letra, aire) {      // centrado en x, con el pie en y, del ancho pedido
  g.save(); g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fontKerning = "normal"; g.fontStretch = letra.ancho || "normal"; g.letterSpacing = "0px";
  g.font = letra.peso + " 100px " + letra.fuente;
  const px = (ancho - aire * (texto.length - 1)) / g.measureText(texto).width * 100;
  g.font = letra.peso + " " + px + "px " + letra.fuente; g.letterSpacing = aire + "px";
  if (letra.halo) { g.save(); g.globalAlpha = letra.fuerza || 1; g.strokeStyle = letra.halo; g.lineWidth = letra.grueso; g.lineJoin = "round"; g.strokeText(texto, x - ancho / 2, y); g.restore(); }
  g.fillText(texto, x - ancho / 2, y);
  g.restore();
}

// ── el frente ────────────────────────────────────────────────────────────────────────────────────────────────────────
const izqTrapecio = (y) => 649 - Math.floor((y - 90) / 23.6) * 4.8, derTrapecio = (y) => 801 + Math.floor((y - 90) / 23.6) * 4.6;
function trapecio(m) {                                      // sus lados bajan en escalones
  const q = [];
  for (let i = 0; i < 12; i++) { const y = 90 + i * 23.6; q.push([derTrapecio(y + 1) - m, y + (i ? 0 : m)], [derTrapecio(y + 1) - m, y + 23.6 - (i === 11 ? m : 0)]); }
  for (let i = 11; i >= 0; i--) { const y = 90 + i * 23.6; q.push([izqTrapecio(y + 1) + m, y + 23.6 - (i === 11 ? m : 0)], [izqTrapecio(y + 1) + m, y + (i ? 0 : m)]); }
  return q;
}
function frente(g, c, kit, sin) {
  const r = kit.azar(1998);
  g.fillStyle = c("papel"); g.fillRect(X0 - 5, Y0 - 5, W + 10, H + 10);
  // el campo: de crema a verde, con líneas finas y la roseta detrás del valor
  const campo = [[205, 146], [900, 146], [900, 373], [205, 373]], d = g.createLinearGradient(205, 0, 900, 0);
  d.addColorStop(0, c("crema")); d.addColorStop(0.1, c("crema")); d.addColorStop(0.3, c("verde")); d.addColorStop(0.55, c("verde")); d.addColorStop(0.8, c("claro")); d.addColorStop(1, c("claro"));
  g.fillStyle = d; camino(g, campo); g.fill();
  dentro(g, campo, () => {
    g.strokeStyle = c("tenue"); g.lineWidth = 0.55; g.globalAlpha = 0.42;
    for (let y = 140; y < 384; y += 3.6) { g.beginPath(); for (let x = 200; x <= 905; x += 5) { const v = y + Math.sin(x * 0.045 + y * 0.09) * 4.2 + Math.sin(x * 0.013) * 6; if (x === 200) g.moveTo(x, v); else g.lineTo(x, v); } g.stroke(); }
    g.globalAlpha = 0.5; g.fillStyle = c("claro"); g.beginPath(); g.arc(491, 254, 100, 0, TAU); g.fill();
    g.globalAlpha = 0.75; g.lineWidth = 0.7;
    for (const [r0, a, n] of [[94, 5, 30], [84, 7, 24], [72, 7, 20], [59, 7, 16], [46, 6, 12]]) for (let f = 0; f < 4; f++) {
      g.beginPath(); for (let i = 0; i <= 480; i++) { const t = i / 480 * TAU, q = r0 + Math.sin(t * n + f / 4 * TAU) * a; g.lineTo(491 + Math.cos(t) * q, 254 + Math.sin(t) * q); } g.stroke();
    }
    g.globalAlpha = 1;
  });
  // la franja oscura de arriba, con el nombre del banco
  const franja = [[229, 93], [641, 93], [636, 118], [631, 146], [229, 146]];
  g.fillStyle = c("tinta"); camino(g, franja); g.fill();
  dentro(g, franja, () => { g.strokeStyle = c("verde"); g.globalAlpha = 0.42; grecas(g, 232, 95.5, 648, 143.5, 16, 1.25); });
  g.strokeStyle = c("papel"); g.lineWidth = 1; g.globalAlpha = 0.75; camino(g, [[231.5, 95.5], [638, 95.5], [633.5, 118], [628.8, 143.5], [231.5, 143.5]]); g.stroke(); g.globalAlpha = 1;
  g.fillStyle = c("papel"); letrero(g, "BANCO DE GUATEMALA", 431, 130.5, 352, { peso: 800, ancho: "semi-expanded", fuente: "Archivo", halo: c("tinta"), grueso: 7 }, 1.6);
  // el 1 de tres esquinas y el recuadro de la cuarta
  const esquina = (cx, cy, h) => { g.lineJoin = "miter"; g.strokeStyle = c("papel"); g.lineWidth = 4; camino(g, uno(cx, cy, h)); g.stroke(); g.fillStyle = c("tinta"); g.fill(); g.strokeStyle = c("verde"); g.lineWidth = h * 0.018; camino(g, uno(cx, cy, h).map(([x, y]) => [cx + (x - cx) * 0.82, cy + (y - cy) * 0.93])); g.globalAlpha = 0.7; g.stroke(); g.globalAlpha = 1; };
  g.fillStyle = c("tinta"); g.fillRect(819, 93, 81, 52);
  g.strokeStyle = c("claro"); g.globalAlpha = 0.8; grecas(g, 822, 96, 897, 142, 19, 1.9); g.globalAlpha = 1;
  g.strokeStyle = c("tenue"); g.globalAlpha = 0.7; g.lineWidth = 1.1; for (let i = 0; i < 4; i++) g.strokeRect(868 + i * 4, 154 + i * 4, 26 - i * 8, 140 - i * 8); g.globalAlpha = 1;
  // el marco de abajo
  for (const q of [[[284, 359], [594, 359], [591, 374], [284, 374]], [[203, 360], [280, 360], [280, 374], [203, 374]], [[862, 359], [900, 359], [900, 374], [862, 374]]]) {
    g.fillStyle = c("tinta"); camino(g, q); g.fill(); dentro(g, q, () => { g.strokeStyle = c("verde"); g.globalAlpha = 0.7; grecas(g, q[0][0] + 1, q[0][1] + 1, q[1][0], q[2][1] - 1, 12.6, 1.1); });
  }
  g.fillStyle = c("tinta");
  for (const s of [-1, 1]) for (const [x, y, w, h] of [[21, 344, 17, 17], [24, 331, 11, 14], [20, 325, 9, 7], [29, 318, 8, 10]]) g.fillRect(241 + s * x - (s < 0 ? w : 0), y, w, h);
  g.fillStyle = c("verde"); for (const s of [-1, 1]) for (const [x, y, w, h] of [[26, 348, 7, 2], [26, 353, 7, 2], [28, 335, 3, 7]]) g.fillRect(241 + s * x - (s < 0 ? w : 0), y, w, h);
  esquina(212, 119.5, 53); esquina(241, 337, 44); esquina(880, 333, 42);
  quetzal(g, c);
  // el valor: el 1 grande y «UN QUETZAL»
  g.lineJoin = "miter"; camino(g, uno(491, 256, 118)); g.strokeStyle = c("papel"); g.lineWidth = 8; g.stroke(); g.strokeStyle = c("rosa"); g.lineWidth = 3.4; g.stroke(); g.fillStyle = c("papel"); g.fill(); g.globalAlpha = 0.62; g.fillStyle = c("rosa"); g.fill(); g.globalAlpha = 1;
  dentro(g, uno(491, 256, 118), () => { g.strokeStyle = c("papel"); g.globalAlpha = 0.7; g.lineWidth = 0.8; g.beginPath(); for (let y = 190; y < 322; y += 3.2) { g.moveTo(455, y); g.lineTo(530, y); } g.stroke(); });
  g.fillStyle = c("tinta"); letrero(g, "UN QUETZAL", 491, 267, 196, { peso: 800, ancho: "expanded", fuente: "Archivo", halo: c("claro"), grueso: 5, fuerza: 0.9 }, 2.6);
  letrero(g, "MAQUETA", 352, 220, 84, { peso: 700, fuente: '"JetBrains Mono"' }, 4.4);     // donde el de verdad lleva la serie
  // el retrato, dentro de su trapecio
  g.fillStyle = c("papel"); camino(g, trapecio(-2.5)); g.fill(); g.fillStyle = c("oliva"); camino(g, trapecio(0)); g.fill();
  dentro(g, trapecio(0), () => { g.strokeStyle = c("musgo"); g.globalAlpha = 0.85; grecas(g, 588, 90, 860, 373, 23.6, 2.1); g.strokeStyle = c("claro"); g.globalAlpha = 0.3; g.translate(1.6, 1.6); grecas(g, 588, 90, 860, 373, 23.6, 0.8); });
  g.strokeStyle = c("musgo"); g.lineWidth = 1.6; camino(g, trapecio(2.4)); g.stroke();
  if (!sin.has("retrato")) dentro(g, trapecio(2.4), () => retrato(g, c));
  // las fibras del papel: hebras sueltas de color
  g.lineWidth = 0.55; g.lineCap = "round";
  for (let i = 0; i < 70; i++) {
    const x = X0 + r() * W, y = Y0 + r() * H, a = r() * TAU, l = 5 + r() * 9, b = (r() - 0.5) * 7;
    g.strokeStyle = c(r() < 0.5 ? "rojo" : "tenue"); g.globalAlpha = 0.25 + r() * 0.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 - Math.sin(a) * b, y + Math.sin(a) * l / 2 + Math.cos(a) * b, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  g.globalAlpha = 1;
}
function quetzal(g, c) {                                    // en vuelo hacia la izquierda, con la cola larga tendida detrás
  const pluma = (pts, tono, claro) => {
    g.fillStyle = c("papel"); g.globalAlpha = 0.55; buril(g, pts.map(([x, y, w]) => [x, y, w + 2.4]), 24); g.globalAlpha = 1;
    g.fillStyle = c(tono); buril(g, pts, 24);
    const eje = curva(pts, 24); g.strokeStyle = c(claro); g.lineWidth = 0.7; g.globalAlpha = 0.75; g.beginPath();
    for (let i = 2; i < eje.length - 3; i += 1) { const [x, y, w] = eje[i], [u, v] = eje[i + 1], l = Math.hypot(u - x, v - y) || 1, tx = (u - x) / l, ty = (v - y) / l; for (const s of [-1, 1]) { g.moveTo(x, y); g.lineTo(x + (tx * 1.3 - s * ty) * w * 0.36, y + (ty * 1.3 + s * tx) * w * 0.36); } }
    g.stroke(); g.lineWidth = 0.9; camino(g, eje, false); g.stroke(); g.globalAlpha = 1;
  };
  pluma([[352, 181, 8], [400, 189, 9], [456, 183, 9], [512, 177, 8], [562, 182, 5], [596, 188, 0.4]], "monte", "pluma");
  pluma([[348, 172, 9], [404, 165, 11], [470, 172, 11], [536, 166, 9], [590, 157, 6], [628, 157, 0.4]], "pluma", "claro");
  pluma([[350, 177, 9], [410, 178, 10], [470, 171, 10], [528, 170, 9], [580, 171, 6], [617, 172, 0.4]], "monte", "pluma");
  pluma([[340, 185, 8], [372, 194, 7], [404, 198, 0.6]], "tinta", "verde");
  const cuerpo = new Path2D("M249 166 C250 155 262 150 273 152 C285 154 291 160 304 160 C326 160 348 166 366 176 C356 187 334 195 312 195 C290 195 276 188 268 180 C260 178 249 175 249 166 Z");
  g.lineJoin = "round"; g.strokeStyle = c("papel"); g.lineWidth = 3; g.stroke(cuerpo); g.fillStyle = c("pluma"); g.fill(cuerpo);
  g.save(); g.clip(cuerpo);
  g.fillStyle = c("rojo"); g.fill(new Path2D("M271 181 C284 177 300 181 318 182 C336 183 352 180 368 177 L360 202 L276 202 Z"));
  g.strokeStyle = c("monte"); g.lineWidth = 0.8; g.globalAlpha = 0.6; g.beginPath(); for (let i = 0; i < 26; i++) for (let j = 0; j < 5; j++) { const x = 256 + i * 4.4 + (j % 2) * 2.2, y = 154 + j * 6; g.moveTo(x, y); g.quadraticCurveTo(x + 2.4, y + 2.6, x + 4.6, y + 0.6); } g.stroke();
  g.restore();
  g.strokeStyle = c("monte"); g.lineWidth = 1; g.stroke(cuerpo);
  // el ala, recogida hacia atrás
  const ala = new Path2D("M286 163 C304 150 336 149 366 156 C388 161 404 167 420 169 C396 176 366 180 338 180 C314 180 292 177 286 163 Z");
  g.strokeStyle = c("papel"); g.lineWidth = 2.6; g.stroke(ala); g.fillStyle = c("monte"); g.fill(ala);
  g.save(); g.clip(ala); g.fillStyle = c("pluma"); g.fill(new Path2D("M282 164 C304 148 334 148 356 156 C340 168 312 172 288 170 Z"));
  g.strokeStyle = c("claro"); g.lineWidth = 0.9; g.globalAlpha = 0.8; g.beginPath(); for (let i = 0; i < 7; i++) { g.moveTo(312 + i * 6, 176 - i * 2.6); g.quadraticCurveTo(360 + i * 5, 176 - i * 2.2, 416 + i, 169); } g.stroke(); g.restore();
  g.strokeStyle = c("tinta"); g.lineWidth = 0.9; g.stroke(ala);
  g.fillStyle = c("pluma"); g.strokeStyle = c("monte"); g.lineWidth = 0.7; { const copete = new Path2D("M251 160 C247 153 250 147 256 148 C258 145 264 145 266 148 C271 147 277 150 279 154 C270 153 260 156 251 160 Z"); g.fill(copete); g.stroke(copete); g.stroke(new Path2D("M255 150 L259 157 M261 148 L264 155 M267 148.6 L270 154")); }   // el copete, corto y redondo
  g.fillStyle = c("pico"); g.fill(new Path2D("M250 161 C242 162 234 166 230 172 C238 173 246 173 251 171 Z")); g.strokeStyle = c("tinta"); g.lineWidth = 0.7; g.stroke(new Path2D("M250 161 C242 162 234 166 230 172 C238 173 246 173 251 171 M232 171.4 L250 167.4"));
  g.fillStyle = c("tinta"); g.beginPath(); g.arc(261, 162.5, 2.5, 0, TAU); g.fill(); g.fillStyle = c("papel"); g.beginPath(); g.arc(260.3, 161.8, 0.8, 0, TAU); g.fill();
}
function retrato(g, c) {                                    // un busto de grabado muy simple: la forma, no el parecido
  const rayas = (forma, desde, hasta, paso, ancho, comba, tono) => {
    g.save(); g.clip(forma); g.fillStyle = c(tono); for (let y = desde[1]; y < hasta[1]; y += paso) buril(g, [[desde[0], y, 0.1], [(desde[0] + hasta[0]) / 2, y + comba, ancho * 0.6], [hasta[0], y + comba * 0.4, ancho]], 8); g.restore();
  };
  const busto = new Path2D("M630 376 C634 344 652 326 684 314 L700 296 L770 262 C782 284 812 296 832 308 C848 318 852 344 856 376 Z");
  g.strokeStyle = c("papel"); g.lineWidth = 3.4; g.stroke(busto); g.fillStyle = c("tinta"); g.fill(busto);
  g.save(); g.clip(busto); g.strokeStyle = c("tenue"); g.lineWidth = 0.85; g.globalAlpha = 0.75; g.beginPath(); for (let i = -10; i < 60; i++) { g.moveTo(620 + i * 5, 380); g.quadraticCurveTo(646 + i * 5, 330, 700 + i * 5, 256); } g.stroke(); g.globalAlpha = 1;
  g.fillStyle = c("tinta"); g.fill(new Path2D("M684 312 L700 294 L772 258 L788 284 C764 300 730 318 706 336 Z")); g.strokeStyle = c("verde"); g.lineWidth = 1.5; g.stroke(new Path2D("M684 314 L706 335 C730 318 764 300 788 284 M706 335 C704 350 702 362 702 378")); g.restore();
  const cuello = new Path2D("M700 270 L772 226 L774 262 C756 284 730 298 706 312 L694 298 Z"); g.fillStyle = c("cara"); g.fill(cuello); rayas(cuello, [690, 262], [782, 316], 2.7, 2.5, 3, "tinta");
  const cara = new Path2D("M664 146 C657 166 660 182 657 196 C654 208 650 216 653 222 C658 228 657 236 658 244 C661 260 668 276 682 286 C694 293 708 292 720 284 C740 272 762 254 771 238 C779 220 784 190 782 160 C776 118 680 112 664 146 Z");
  const oreja = new Path2D("M776 194 C784 186 794 190 794 204 C794 220 786 236 776 234 Z");
  g.strokeStyle = c("papel"); g.lineWidth = 3; g.stroke(cara); g.stroke(oreja); g.fillStyle = c("cara"); g.fill(oreja); g.strokeStyle = c("tinta"); g.lineWidth = 1.3; g.stroke(oreja); g.stroke(new Path2D("M781 200 C788 198 789 210 783 222"));
  g.fillStyle = c("cara"); g.fill(cara);
  rayas(cara, [722, 150], [786, 292], 3.5, 2.3, 4, "tinta"); rayas(cara, [752, 152], [788, 292], 3.5, 2.6, 2, "tinta");      // la sombra del lado lejano
  g.save(); g.clip(cara); g.fillStyle = c("tinta"); for (let i = 0; i < 9; i++) buril(g, [[676 + i * 4, 276 + i * 0.5, 0.2], [694 + i * 4, 285, 1.5], [716 + i * 4, 279 - i, 0.2]], 8); for (let i = 0; i < 6; i++) buril(g, [[656, 176 + i * 4, 1.4], [664, 178 + i * 4, 0.7], [672, 177 + i * 4, 0.1]], 6); g.restore();
  g.strokeStyle = c("tinta"); g.lineWidth = 1.3; g.stroke(cara);
  // cejas, ojos, nariz, bigote y boca, en pocos trazos
  g.fillStyle = c("tinta");
  buril(g, [[666, 178, 2], [678, 173, 5], [696, 177, 2.4]]); buril(g, [[716, 177, 2.4], [736, 172, 5.4], [758, 180, 1.4]]);
  buril(g, [[668, 190, 0.8], [680, 186.5, 2.4], [694, 191, 0.8]]); buril(g, [[718, 191, 0.8], [734, 186.5, 2.6], [750, 192, 0.8]]);
  for (const [x, y] of [[681, 190.4], [734, 190.8]]) { g.beginPath(); g.arc(x, y, 3.5, 0, TAU); g.fill(); }
  buril(g, [[706, 182, 0.6], [702, 200, 1.4], [692, 216, 1.8], [690, 223, 2.6], [698, 226, 1.6], [712, 225, 2.6], [718, 219, 0.5]]);
  for (let i = 0; i < 7; i++) buril(g, [[706 - i * 0.6, 192 + i * 4, 0.3], [712, 193 + i * 4, 1.3], [718 + i * 0.7, 191 + i * 4, 0.1]], 6);
  g.fill(new Path2D("M668 249 C674 238 686 231 700 233 C716 230 734 238 744 250 C730 250 716 247 701 244 C690 247 678 251 668 249 Z"));
  buril(g, [[684, 256, 0.6], [701, 257.5, 2.6], [722, 256, 0.6]]); buril(g, [[690, 266, 0.4], [702, 268, 1.8], [716, 266, 0.4]]);
  // el pelo: corto, peinado de lado, con la frente y las entradas despejadas (si baja a la frente, parece gorra)
  const pelo = new Path2D("M665 184 C658 170 654 148 663 130 C672 114 690 105 712 102 C746 98 776 113 786 142 C791 160 790 182 787 200 L779 198 C782 182 780 168 775 157 C770 148 762 143 757 133 C748 125 734 123 720 122 C706 121 694 123 685 129 C676 136 672 148 670 158 C668 168 668 176 665 184 Z");
  g.strokeStyle = c("papel"); g.lineWidth = 2.2; g.globalAlpha = 0.85; g.stroke(pelo); g.globalAlpha = 1; g.fill(pelo);
  for (let i = 0; i < 17; i++) { const u = i / 16, x = 688 + u * 68, y = 125.5 - Math.sin(u * 3) * 3 + u * u * 8; buril(g, [[x + 3, y - 3, 1.8], [x, y + 1.5, 1.3], [x - 4.5, y + 5 + (i % 3), 0.1]], 6); }     // el nacimiento, en rayitas finas
  for (let i = 0; i < 9; i++) buril(g, [[777 - i * 0.2, 160 + i * 4, 2], [773, 163 + i * 4.2, 1], [768, 168 + i * 4.2, 0.1]], 6);
  g.save(); g.clip(pelo); g.fillStyle = c("cara"); g.globalAlpha = 0.85;
  buril(g, [[683, 104, 0.4], [685, 116, 2.2], [689, 128, 0.5]], 10);                                      // la raya
  for (let i = 0; i < 10; i++) buril(g, [[689 + i * 0.7, 109 + i * 1.7, 0.2], [718 + i * 2, 104 + i * 2.6, 1.3], [752 + i * 1.8, 112 + i * 3.4, 1.2], [778 + i * 0.9, 138 + i * 7, 0.2]], 12);
  for (let i = 0; i < 5; i++) buril(g, [[682 - i * 1.6, 112 + i * 4, 0.2], [670 - i * 1.2, 120 + i * 6, 1.1], [660 + i * 0.9, 144 + i * 8, 0.2]], 12);
  g.restore();
}
function reverso(g, c) {                                    // liso, con su tono verde y un marco simple
  g.fillStyle = c("papel"); g.fillRect(X0 - 5, Y0 - 5, W + 10, H + 10);
  g.fillStyle = c("verde"); g.fillRect(204, 91, 699, 279);
  g.strokeStyle = c("tenue"); g.lineWidth = 0.6; g.globalAlpha = 0.5;
  for (let y = 88; y < 380; y += 4) { g.beginPath(); for (let x = 204; x <= 903; x += 6) g.lineTo(x, y + Math.sin(x * 0.04 + y * 0.08) * 4); g.stroke(); }
  g.globalAlpha = 1; g.strokeStyle = c("tinta"); g.lineWidth = 13; g.strokeRect(210.5, 97.5, 686, 266); g.strokeStyle = c("claro"); g.lineWidth = 1.4; g.strokeRect(210.5, 97.5, 686, 266); g.strokeStyle = c("tinta"); g.lineWidth = 1.6; g.strokeRect(224, 111, 659, 239);
}

// ── texturas ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function lienzo(n, m, pinta, lee) {                         // n × m puntos, en las coordenadas de la lámina
  const c = document.createElement("canvas"); c.width = n; c.height = m;
  const g = c.getContext("2d", lee ? { willReadFrequently: true } : undefined); g.setTransform(n / W, 0, 0, m / H, -X0 * n / W, -Y0 * m / H);
  pinta(g);
  return { c, g };
}
function tela(T, c, color) { const t = new T.CanvasTexture(c); t.anisotropy = 12; t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace; return t; }
function gradosDe(n, m, pinta) { const { c, g } = lienzo(n, m, pinta, true), d = g.getImageData(0, 0, n, m).data, a = new Float32Array(n * m); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255; c.width = c.height = 1; return a; }
function ruido(kit, semilla, n, m, celdas) {                // ruido suave: una rejilla al azar, interpolada
  const r = kit.azar(semilla), cx = celdas, cy = Math.max(2, Math.round(celdas * MH)), q = Float32Array.from({ length: (cx + 1) * (cy + 1) }, () => r()), a = new Float32Array(n * m);
  for (let y = 0; y < m; y++) { const v = y / m * cy, j = v | 0, t = suave(0, 1, v - j); for (let x = 0; x < n; x++) { const u = x / n * cx, i = u | 0, s = suave(0, 1, u - i), f = j * (cx + 1) + i; a[y * n + x] = (q[f] * (1 - s) + q[f + 1] * s) * (1 - t) + (q[f + cx + 1] * (1 - s) + q[f + cx + 2] * s) * t; } }
  return a;
}
function normalDe(T, n, m, alt, fuerza) {                   // de alturas (en unidades) a un mapa de normales
  const c = document.createElement("canvas"); c.width = n; c.height = m;
  const g = c.getContext("2d"), im = g.createImageData(n, m), d = im.data, px = n / 4 * fuerza, py = m / (4 * MH) * fuerza;
  for (let y = 0, i = 0; y < m; y++) { const a = Math.max(0, y - 1) * n, b = Math.min(m - 1, y + 1) * n; for (let x = 0; x < n; x++, i += 4) {
    const nx = -(alt[y * n + Math.min(n - 1, x + 1)] - alt[y * n + Math.max(0, x - 1)]) * px, ny = (alt[b + x] - alt[a + x]) * py, l = 1 / Math.sqrt(nx * nx + ny * ny + 1);
    d[i] = 127.5 + 127.5 * nx * l; d[i + 1] = 127.5 + 127.5 * ny * l; d[i + 2] = 127.5 + 127.5 * l; d[i + 3] = 255;
  } }
  g.putImageData(im, 0, 0);
  return tela(T, c, false);
}
// las arrugas: pliegues cortos al azar, cada uno una loma de dos aguas que se apaga hacia sus puntas
function pliegues(kit, semilla, n, largo, ancho) {
  const r = kit.azar(semilla), q = [];
  for (let i = 0; i < n; i++) { const a = r() * TAU; q.push({ x: r() * 2 - 1, y: (r() * 2 - 1) * MH, c: Math.cos(a), s: Math.sin(a), l: largo * (0.5 + r()), w: ancho * (0.5 + r()), h: (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5) }); }
  return q;
}
function loma(q, x, y) {
  let h = 0;
  for (const p of q) { const dx = x - p.x, dy = y - p.y, u = Math.abs(dx * p.c + dy * p.s) / p.l; if (u >= 1) continue; const v = Math.abs(dy * p.c - dx * p.s) / p.w; if (v < 1) h += p.h * p.w * (1 - v) * (1 - u * u); }
  return h;
}

// las cuatro esquinas: cuánto se redondean, dónde se doblan (a qué distancia de la punta, hacia dónde) y cuánto giran
const ESQUINAS = [
  { sx: 1, sy: 1, r: 0.05, d: 0.17, a: [0.76, 0.65], gira: 2.92 },          // arriba a la derecha: doblada sobre el frente
  { sx: -1, sy: 1, r: 0.085, d: 0.075, a: [0.62, 0.78], gira: -0.75 },
  { sx: -1, sy: -1, r: 0.07, d: 0.115, a: [0.66, 0.75], gira: 0.95 },
  { sx: 1, sy: -1, r: 0.1, d: 0.09, a: [0.75, 0.66], gira: -0.6 },
];
const aLamina = (x, y) => [X0 + (x + 1) / 2 * W, Y0 + (MH - y) / (2 * MH) * H];
function marcasDeUso(g, kit, blanda) {                      // dónde se quebró la tinta: la raya fina o (blanda) lo que la rodea, que el ruido desmorona
  const r = kit.azar(77);
  g.fillStyle = "black"; g.fillRect(X0, Y0, W, H); g.globalCompositeOperation = "lighten"; g.lineCap = g.lineJoin = "round";
  const halo = (q, ancho, fuerza) => { for (let i = 0; i < 12; i++) { const f = 1 - i / 12; g.strokeStyle = gris(fuerza * Math.pow(1 - f * 0.96, 1.4)); g.lineWidth = ancho * f; camino(g, q, false); g.stroke(); } };
  const linea = (x0, y0, x1, y1, ancho, fuerza, roto) => {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / 1.6), nx = -(y1 - y0) / L, ny = (x1 - x0) / L, f1 = r() * 9, f2 = r() * 9, q = [];
    for (let i = 0; i <= n; i++) { const u = i / n, k = Math.sin(u * L * 0.05 + f1) * 0.8 + Math.sin(u * L * 0.19 + f2) * 0.4 + Math.sin(u * L * 0.6 + f1) * 0.18; q.push([x0 + (x1 - x0) * u + nx * k, y0 + (y1 - y0) * u + ny * k]); }
    if (blanda) { if (roto) halo(q, ancho * 7, roto); return; }
    for (let i = 0; i < n; i++) { const v = 0.55 + 0.45 * Math.sin(i * 0.23 + f1) * Math.sin(i * 0.071 + f2); g.strokeStyle = gris(fuerza * (0.5 + v * 0.5)); g.lineWidth = ancho * (0.4 + v * 0.6); camino(g, [q[i], q[i + 1]], false); g.stroke(); }
  };
  const mx = X0 + W / 2, my = Y0 + H / 2;
  linea(mx, Y0 - 2, mx, Y0 + H + 2, 2.1, 1, 0.8); linea(X0 - 2, my, X0 + W + 2, my, 1.8, 0.95, 0.74);         // la cruz
  linea(X0 + W / 4, Y0 - 2, X0 + W / 4, Y0 + H + 2, 1.1, 0.6, 0.5); linea(X0 + W * 0.75, Y0 - 2, X0 + W * 0.75, Y0 + H + 2, 0.9, 0.4, 0.34);
  for (const e of ESQUINAS) {
    const l = Math.hypot(...e.a), dx = -e.sx * e.a[0] / l, dy = -e.sy * e.a[1] / l, p = [e.sx + dx * e.d, e.sy * MH + dy * e.d], a = aLamina(p[0] - dy * 0.5, p[1] + dx * 0.5), b = aLamina(p[0] + dy * 0.5, p[1] - dx * 0.5); linea(...a, ...b, 1.5, 0.9, 0.62);
  }
  for (const p of pliegues(kit, 5, 46, 0.2, 0.1)) { const a = aLamina(p.x - p.c * p.l * 0.8, p.y - p.s * p.l * 0.8), b = aLamina(p.x + p.c * p.l * 0.8, p.y + p.s * p.l * 0.8); linea(...a, ...b, 0.5, 0.28 + 0.2 * Math.abs(p.h), 0.3); }
  const corre = []; for (let i = 0; i <= 40; i++) { const y = MH - ROTURA.hondo * i / 40; corre.push(aLamina(ROTURA.x + zigzag(y), y)); }
  if (!blanda) { g.strokeStyle = gris(0.95); g.lineWidth = 3.4; camino(g, corre, false); g.stroke(); return; }   // la orilla de la rotura: papel vivo
  halo(corre, 13, 0.8); halo([[X0, Y0], [X0 + W, Y0], [X0 + W, Y0 + H], [X0, Y0 + H], [X0, Y0]], 26, 0.72);
  for (let i = 0; i < 14; i++) { const d = 1 - i / 14; g.fillStyle = gris(0.92 * (1 - d * 0.9)); g.beginPath(); g.ellipse(mx, my, 24 * d, 19 * d, 0, 0, TAU); g.fill(); }   // donde se cruzan se gasta más
}

// ── el papel: el material del motor, más lo que el uso le hace ───────────────────────────────────────────────────────
function papel(T, op, u, lado) {
  const mat = new T.MeshStandardMaterial(Object.assign({ metalness: 0, roughness: 0.86 }, op));
  mat.customProgramCacheKey = () => "billete1q-hoja";
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uLado: { value: lado } });
    const cambia = (de, a) => { s.fragmentShader = s.fragmentShader.replace(de, () => a); };
    cambia("#include <common>", "#include <common>\nuniform sampler2D tUso, tArruga; uniform float uUso, uLado; uniform vec3 cViejo, cFibra, cMugre;");
    cambia("#include <map_fragment>", `#include <map_fragment>
      vec4 dUso = texture2D( tUso, vMapUv );
      { float k = uUso * ( 1.3 - 0.3 * uUso ), ido = k * ( 0.46 + 0.42 * dUso.b );
        vec3 q = diffuseColor.rgb; float l = dot( q, vec3( 0.2126, 0.7152, 0.0722 ) );
        q = mix( q, vec3( l ), 0.62 * ido );
        q = mix( q, cViejo, 0.52 * ido );
        q *= mix( vec3( 1.0 ), cMugre, k * dUso.g );
        float blanco = clamp( dUso.r * ( 0.55 + 0.9 * dUso.b ), 0.0, 1.0 );
        float junto = smoothstep( 0.03, 0.018, abs( vMapUv.x - ${((ROTURA.x + 1) / 2).toFixed(4)} ) ) * smoothstep( ${(1 - ROTURA.hondo / (2 * MH) - 0.05).toFixed(4)}, ${(1 - ROTURA.hondo / (2 * MH) - 0.02).toFixed(4)}, vMapUv.y );
        blanco *= 1.0 - junto * ( 1.0 - smoothstep( ${RASGA.toFixed(2)}, 0.8, uUso ) );            // la orilla de la rotura no se ve antes de rasgarse
        diffuseColor.rgb = mix( q, cFibra, smoothstep( 0.0, 0.62, k ) * blanco * 0.9 ); }`);
    cambia("#include <normal_fragment_maps>", `{ vec3 fibra = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0, pliegue = texture2D( tArruga, vNormalMapUv ).xyz * 2.0 - 1.0;
        fibra.xy *= normalScale; fibra.xy += pliegue.xy / max( pliegue.z, 0.2 ) * uUso * uLado; normal = normalize( tbn * fibra ); }`);
  };
  return mat;
}

// ── la hoja: una malla cuyo lugar es función de cuánto se usó ────────────────────────────────────────────────────────
function hojaDe(T, kit) {
  const xs = [], ys = [], iS = Math.round((ROTURA.x + 1) / 2 * NX), jS = Math.round(ROTURA.hondo / (2 * MH) * NY), F = NX + 1;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const y = MH - 2 * MH * j / NY; xs.push(i / NX * 2 - 1 + zigzag(y) * Math.max(0, 1 - Math.abs(i - iS) / 10)); ys.push(y); }
  const doble = xs.length; for (let j = 0; j < jS; j++) { xs.push(xs[j * F + iS]); ys.push(ys[j * F + iS]); }              // la columna de la rotura va dos veces
  const n = xs.length, der = (i, j) => (i === iS && j < jS ? doble + j : j * F + i), izq = (i, j) => j * F + i;
  const ix = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = der(i, j), b = izq(i + 1, j), c = der(i, j + 1), d = izq(i + 1, j + 1); ix.push(a, c, d, a, d, b); }
  const vecinos = new Int32Array(n * 4);                    // izquierda, derecha, arriba, abajo (sin cruzar la rotura)
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const v = j * F + i, corta = i === iS && j < jS; vecinos.set([i ? der(i - 1, j) : v, corta || i === NX ? v : izq(i + 1, j), j ? v - F : v, j < NY ? v + F : v], v * 4); if (corta) { const w = doble + j; vecinos.set([w, izq(i + 1, j), j ? w - 1 : w, j + 1 < jS ? w + 1 : v + F], w * 4); } }
  const grandes = pliegues(kit, 5, 46, 0.2, 0.1), arruga = new Float32Array(n), onda = new Float32Array(n), mella = new Float32Array(n * 2), r = kit.azar(31), f = [r() * 6, r() * 6, r() * 6, r() * 6];
  const mellas = [0, 1, 2, 3].map((o) => Array.from({ length: o < 2 ? 7 : 15 }, () => ({ p: (r() * 2 - 1) * (o < 2 ? MH : 1), w: 0.012 + r() * r() * 0.05, h: 0.25 + r() * r() })));   // mordidas de la orilla: pocas y desiguales
  const muerde = (o, t) => mellas[o].reduce((h, e) => Math.max(h, e.h * Math.max(0, 1 - Math.abs(t - e.p) / e.w)), 0.1 + 0.1 * Math.sin(t * 57 + o) * Math.sin(t * 23 + o * 2));
  for (let v = 0; v < n; v++) {
    const x = xs[v], y = ys[v]; arruga[v] = loma(grandes, x, y);
    onda[v] = Math.pow(Math.abs(y) / MH, 3) * (Math.sin(x * 8.3 + f[0] + Math.sign(y)) * 0.5 + Math.sin(x * 17 + f[1] - Math.sign(y) * 2) * 0.28) + Math.pow(Math.abs(x), 8) * Math.sin(y * 14 + f[2]) * 0.6;
    mella[v * 2] = -Math.sign(x) * muerde(x < 0 ? 0 : 1, y) * suave(0.95, 1, Math.abs(x)); mella[v * 2 + 1] = -Math.sign(y) * muerde(y < 0 ? 2 : 3, x) * suave(0.9, 1, Math.abs(y) / MH);
  }
  const P = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), A = new Float32Array(n * 3), Z = new Float32Array(n * 3), norZ = new Float32Array(n * 3);
  const orilla = []; for (let i = 0; i <= NX; i++) orilla.push(izq(i, NY)); for (let j = NY - 1; j >= 0; j--) orilla.push(izq(NX, j)); for (let i = NX - 1; i > iS; i--) orilla.push(izq(i, 0)); for (let j = 0; j < jS; j++) orilla.push(doble + j); for (let j = jS; j >= 0; j--) orilla.push(j * F + iS); for (let i = iS - 1; i >= 0; i--) orilla.push(izq(i, 0)); for (let j = 1; j < NY; j++) orilla.push(izq(0, j));
  const m = orilla.length, C = new Float32Array(m * 6), norC = new Float32Array(m * 6), ixC = []; for (let e = 0; e < m; e++) { const a = e * 2, b = (e + 1) % m * 2; ixC.push(a, a + 1, b + 1, a, b + 1, b); }

  const geo = (p, q, t, indice) => { const o = new T.BufferGeometry(); o.setAttribute("position", new T.BufferAttribute(p, 3)); o.setAttribute("normal", new T.BufferAttribute(q, 3)); if (t) o.setAttribute("uv", t); o.setIndex(indice); return o; };
  const at = new T.BufferAttribute(uv, 2), alReves = []; for (let i = 0; i < ix.length; i += 3) alReves.push(ix[i], ix[i + 2], ix[i + 1]);
  const frenteG = geo(A, nor, at, ix), reversoG = geo(Z, norZ, at, alReves), cantoG = geo(C, norC, null, ixC);
  const dobla = ESQUINAS.map((e) => { const l = Math.hypot(...e.a); return Object.assign({ ox: e.sx * e.a[0] / l, oy: e.sy * e.a[1] / l }, e); });

  let puesto = null;
  function pon(k) {
    if (k === puesto) return;
    puesto = k;
    const pl = suave(0.03, 0.75, k), es = suave(0.06, 0.95, k), ro = suave(RASGA, 1, k), raya = (t) => Math.sqrt(t * t + 0.0003) - 0.0173;
    for (let v = 0; v < n; v++) {
      let x = xs[v], y = ys[v];
      for (const e of dobla) {                              // la punta se redondea: la orilla se mete, el dibujo no se estira
        const a = (x * e.sx - 1 + e.r) / e.r, b = (y * e.sy - MH + e.r) / e.r;
        if (a > 0 && b > 0) { const q = 1 + (Math.max(a, b) / Math.hypot(a, b) - 1) * es; x = e.sx * (1 - e.r + a * q * e.r); y = e.sy * (MH - e.r + b * q * e.r); }
      }
      x += mella[v * 2] * 0.011 * k; y += mella[v * 2 + 1] * 0.012 * k;
      uv[v * 2] = (x + 1) / 2; uv[v * 2 + 1] = (y + MH) / (2 * MH);
      // la hoja nueva ya viene apenas curva; los dobleces la quiebran en cruz
      let z = 0.085 * Math.cos(1.75 * x + 0.4) - 0.052 + 0.035 * x * y / MH;
      z += pl * (0.045 - 0.15 * raya(x) + 0.2 * raya(y) * Math.tanh(x / 0.09) + 0.07 * raya(x + 0.5) - 0.05 * raya(x - 0.5));
      z += k * (arruga[v] * 0.2 + onda[v] * 0.02);
      const hondo = (y - MH + ROTURA.hondo) / ROTURA.hondo;
      if (hondo > 0 && ro > 0) {                            // la rotura: los dos labios se separan y uno se levanta
        const s = v >= doble ? 1 : (x > ROTURA.x + zigzag(ys[v]) + 1e-6 ? 1 : -1), cae = Math.exp(-Math.abs(x - ROTURA.x) / 0.13), q = Math.pow(hondo, 1.25) * cae * ro;
        x += s * 0.02 * q; z += (s > 0 ? 0.06 : -0.022) * q;
      }
      for (const e of dobla) {                              // la oreja: gira alrededor de su doblez
        const s = (x - e.sx) * e.ox + (y - e.sy * MH) * e.oy + e.d; if (s <= 0) continue;
        const t = Math.abs(e.gira) * es; if (t < 1e-4) continue;
        const w = 0.03, R = w / t, va = s < w ? R * Math.sin(s / R) : R * Math.sin(t) + (s - w) * Math.cos(t), sube = s < w ? R * (1 - Math.cos(s / R)) : R * (1 - Math.cos(t)) + (s - w) * Math.sin(t);
        x += e.ox * (va - s); y += e.oy * (va - s); z += Math.sign(e.gira) * sube;
      }
      P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
    }
    for (let v = 0; v < n; v++) {
      const a = vecinos[v * 4] * 3, b = vecinos[v * 4 + 1] * 3, c = vecinos[v * 4 + 2] * 3, d = vecinos[v * 4 + 3] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[d], wy = P[c + 1] - P[d + 1], wz = P[c + 2] - P[d + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = 1 / (Math.hypot(nx, ny, nz) || 1), i = v * 3, g = GRUESO / 2;
      nor[i] = nx * l; nor[i + 1] = ny * l; nor[i + 2] = nz * l; for (let q = 0; q < 3; q++) { norZ[i + q] = -nor[i + q]; A[i + q] = P[i + q] + nor[i + q] * g; Z[i + q] = P[i + q] - nor[i + q] * g; }
    }
    for (let e = 0; e < m; e++) {
      const v = orilla[e] * 3, a = orilla[(e + m - 1) % m] * 3, b = orilla[(e + 1) % m] * 3, tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2], ox = ty * nor[v + 2] - tz * nor[v + 1], oy = tz * nor[v] - tx * nor[v + 2], oz = tx * nor[v + 1] - ty * nor[v], l = 1 / (Math.hypot(ox, oy, oz) || 1);
      for (let q = 0; q < 3; q++) { C[e * 6 + q] = A[v + q]; C[e * 6 + 3 + q] = Z[v + q]; } for (const q of [0, 3]) { norC[e * 6 + q] = ox * l; norC[e * 6 + q + 1] = oy * l; norC[e * 6 + q + 2] = oz * l; }
    }
    for (const o of [frenteG, reversoG, cantoG]) { o.attributes.position.needsUpdate = true; o.attributes.normal.needsUpdate = true; }
    at.needsUpdate = true;
  }
  return { frenteG, reversoG, cantoG, pon };
}

export default {
  id: "billete1q",
  arma(T, kit, opciones) {
    const sin = new Set((opciones && opciones.sin) || []), c = (id) => kit.css("--obj-" + id);
    const grupo = new T.Group(), uUso = { value: 0 };
    // el grabado y su relieve: la tinta queda apenas alzada sobre las fibras
    const cara = tela(T, lienzo(6144, 2614, (g) => frente(g, c, kit, sin)).c, true), dorso = tela(T, lienzo(2048, 872, (g) => reverso(g, c)).c, true);
    const oscuros = new Set(["tinta", "monte", "musgo"]), n = 4096, m = 1744, r = kit.azar(12);
    const tinta = gradosDe(n, m, (g) => frente(g, (id) => (oscuros.has(id) ? "black" : "white"), kit, sin)), grano = Float32Array.from({ length: 1 << 18 }, () => r()), nube = ruido(kit, 9, n, m, 620);
    const alto = new Float32Array(n * m); for (let y = 0, i = 0; y < m; y++) for (let x = 0; x < n; x++, i++) { const a = y ? tinta[i - n] : tinta[i], b = x ? tinta[i - 1] : tinta[i]; alto[i] = (1 - (tinta[i] * 2 + a + b) / 4) * 0.00042 + nube[i] * 0.00055 + grano[(x >> 1 & 511) * 512 + (y >> 1 & 511)] * 0.00013; }
    const relieve = normalDe(T, n, m, alto, 1);
    const n2 = 1024, m2 = 436, nube2 = ruido(kit, 9, n2, m2, 300); for (let i = 0; i < nube2.length; i++) nube2[i] *= 0.0016;
    const fibras = normalDe(T, n2, m2, nube2, 1);
    // las arrugas chicas van en la luz; las grandes, en la malla
    const chicas = pliegues(kit, 8, 150, 0.13, 0.05), h = new Float32Array(n2 * m2); for (let y = 0; y < m2; y++) for (let x = 0; x < n2; x++) h[y * n2 + x] = loma(chicas, x / n2 * 2 - 1, MH - y / m2 * 2 * MH) * 0.17;
    const arrugas = normalDe(T, n2, m2, h, 1);
    // rojo: lo quebrado · verde: la mugre · azul: el desgaste disparejo
    const nu = 2048, mu = 872, raya = gradosDe(nu, mu, (g) => marcasDeUso(g, kit, false)), blanda = gradosDe(nu, mu, (g) => marcasDeUso(g, kit, true)), poro = ruido(kit, 23, nu, mu, 640), copo = ruido(kit, 24, nu, mu, 230), gorda = ruido(kit, 21, nu, mu, 9), fina = ruido(kit, 22, nu, mu, 70), cu = document.createElement("canvas"); cu.width = nu; cu.height = mu;
    const gu = cu.getContext("2d"), im = gu.createImageData(nu, mu);
    for (let y = 0, i = 0; y < mu; y++) for (let x = 0; x < nu; x++, i++) {
      const X = x / nu * 2 - 1, Y = MH - y / mu * 2 * MH, orla = suave(0.13, 0, Math.min(1 - Math.abs(X), MH - Math.abs(Y))), junto = suave(0.05, 0, Math.min(Math.abs(X), Math.abs(Y))), bajo = suave(0.27, 0.14, Math.hypot(X - 0.86, Y - MH + 0.12));
      im.data[i * 4] = Math.max(raya[i], suave(0.5, 0.62, blanda[i] * 0.78 + (poro[i] * 0.45 + copo[i] * 0.55 - 0.5) * 1.05 + 0.02) * (blanda[i] > 0.02 ? 0.92 : 0)) * 255; im.data[i * 4 + 1] = tope(gorda[i] * gorda[i] * 0.5 + orla * 0.42 + junto * 0.3 + bajo * 0.4, 0, 1) * 255; im.data[i * 4 + 2] = (gorda[i] * 0.45 + fina[i] * 0.55) * 255; im.data[i * 4 + 3] = 255;
    }
    gu.putImageData(im, 0, 0);
    const u = { uUso, tUso: { value: tela(T, cu, false) }, tArruga: { value: arrugas }, cViejo: { value: kit.color("--obj-viejo") }, cFibra: { value: kit.color("--obj-fibra") }, cMugre: { value: kit.color("--obj-mugre") } };

    const hoja = hojaDe(T, kit);
    grupo.add(new T.Mesh(hoja.frenteG, papel(T, { map: cara, normalMap: relieve }, u, 1)), new T.Mesh(hoja.reversoG, papel(T, { map: dorso, normalMap: fibras }, u, -1)), new T.Mesh(hoja.cantoG, new T.MeshStandardMaterial({ color: kit.color("--obj-fibra"), roughness: 0.9, metalness: 0, side: T.DoubleSide })));
    for (const o of grupo.children) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; }

    const usa = (k) => { uUso.value = k; hoja.pon(k); };
    usa(0);
    return {
      grupo,
      reposo() { usa(0); },
      acciones: { gastar(t, d) { const de = d.de == null ? 0 : d.de, a = d.a == null ? 1 : d.a; usa(tope(de + (a - de) * t, 0, 1)); } },
    };
  },
};
