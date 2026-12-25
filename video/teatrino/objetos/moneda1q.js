// Objeto del teatrino: «moneda1q», la moneda de un quetzal de Guatemala (1 unidad = el radio: 14.5 mm). Es un objeto
// REAL: solo dibuja los rasgos de su ficha (moneda1q.json → rasgos), y cada uno se respalda en el TRABAJO que lo use
// (TT4). El reverso (paloma, «Paz», leyendas y valor) mira a +z; el anverso, a −z, derecho si se gira de lado.
// El relieve es de verdad: cada cara se dibuja en una lámina (en las coordenadas de la foto oficial), de ahí sale un
// mapa de alturas y de él la forma, la luz rasante, la sombra que cada trazo echa sobre el campo y el fondo mate.
//   · acunar     (0 … 1) levanta ese relieve del disco liso;  · adelgazar (0 … 1) lleva el grueso de 2.02 a 1.33 mm;
//   · pegar      (0 … 1) salta hacia un imán y se queda pegada: su borde de arriba llega al ancla `pegada` (instrumento `iman`).
// Contrato de un objeto: arma(T, kit, opciones) → { grupo, reposo?, acciones? }  (ver objetos/cubesat.js).
// Colores solo por variables (kit.color / kit.css): las pone scripts/teatrino.py desde la ficha del catálogo.

const CX = 696, CY = 694, R = 688;                          // el centro y el radio de la moneda en la lámina
const ALTO = 0.054;                                         // lo más alto del relieve, en unidades (exagerado: se lee de lejos)
const BULTO = 0.5;                                          // cuánto de ese alto mueve la malla (el resto lo dan la luz y la sombra)
const MM = 1 / 14.5, GRUESO = [2.02 * MM, 1.33 * MM];       // el grueso de 1999 y el de 2015, en proporción a los 29 mm
const SALTO = 0.45, INCLINA = -0.1;                         // `pegar`: cuánto sube (en radios; el ancla `pegada` está en 1 + SALTO) y cuánto queda inclinada, la cara hacia arriba (radianes)
const TAU = Math.PI * 2;
const tope = (x, a, b) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { const t = tope((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gris = (v) => { const h = Math.round(tope(v, 0, 1) * 255).toString(16).padStart(2, "0"); return "#" + h + h + h; };

// ── dibujar en la lámina: el gris es la altura ───────────────────────────────────────────────────────────────────────
function curva(pts, paso) {                                 // Catmull-Rom por [x, y, ancho]
  const s = [], n = pts.length, p = (i) => pts[tope(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < paso; k++) {
    const t = k / paso, a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
    s.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  s.push(pts[n - 1].slice());
  return s;
}
function borde(s, f) {                                      // el contorno de un trazo de ancho variable, con puntas redondas
  const izq = [], der = [], n = s.length;
  for (let i = 0; i < n; i++) {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = Math.max(1.8, s[i][2] * f) / 2;   // nunca más fino que un par de puntos de la lámina: si no, el lomo sale a cuentas
    const nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w;
    izq.push([s[i][0] + nx, s[i][1] + ny]); der.push([s[i][0] - nx, s[i][1] - ny]);
  }
  return izq.concat(der.reverse());
}
function poligono(g, q) { g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
// un trazo de lomo redondo: varias capas, cada una más angosta y más alta
function cinta(g, pts, o = {}) {
  const s = curva(pts, 18), alto = o.alto == null ? 1 : o.alto, base = o.base || 0, N = o.niveles || 14;
  g.save();
  if (o.corte) { g.fillStyle = "black"; poligono(g, borde(s.map((q) => [q[0], q[1], q[2] + o.corte]), 1)); g.fill(); }   // va por encima: antes corta su surco
  g.globalCompositeOperation = "lighten";
  for (let j = 0; j < N; j++) {
    const f = 1 - j / N;
    g.fillStyle = gris(base + (alto - base) * Math.sqrt(1 - f * f * 0.96));
    poligono(g, borde(s, f)); g.fill();
    for (const e of [s[0], s[s.length - 1]]) { g.beginPath(); g.arc(e[0], e[1], Math.max(1.8, e[2] * f) / 2, 0, TAU); g.fill(); }
  }
  g.restore();
}
// una pluma: hoja de punta redonda de `b` a `t`, más alta del lado `alza` (así cada una monta sobre la que sigue)
function pluma(g, b, t, ancho, o = {}) {
  const dx = t[0] - b[0], dy = t[1] - b[1], L = Math.hypot(dx, dy), comba = (o.comba || 0) * L, m = [b[0] + dx / 2 - dy / L * comba, b[1] + dy / 2 + dx / L * comba];
  const eje = [], K = 60, raiz = o.raiz == null ? 0.5 : o.raiz;
  for (let i = 0; i <= K; i++) {
    const u = 1 - Math.pow(1 - i / K, 1.5), a = (1 - u) * (1 - u), c = 2 * u * (1 - u), d = u * u;
    const w = ancho * (raiz + (1 - raiz) * suave(0, 0.55, u)) * (u > 0.72 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.72) / 0.28, 2.2))) : 1);
    eje.push([a * b[0] + c * m[0] + d * t[0], a * b[1] + c * m[1] + d * t[1], w]);
  }
  const q = borde(eje, 1), nx = -dy / L, ny = dx / L, lado = o.alza || 1;
  g.save(); g.lineJoin = "round";
  poligono(g, q); g.strokeStyle = gris(o.surco == null ? 0.1 : o.surco); g.lineWidth = o.corte || 7; g.stroke();
  const cx = (b[0] + t[0]) / 2, cy = (b[1] + t[1]) / 2, h = ancho / 2, gr = g.createLinearGradient(cx - nx * h * lado, cy - ny * h * lado, cx + nx * h * lado, cy + ny * h * lado);
  gr.addColorStop(0, gris(o.bajo == null ? 0.28 : o.bajo)); gr.addColorStop(0.8, gris(o.alto == null ? 0.7 : o.alto)); gr.addColorStop(1, gris((o.alto == null ? 0.7 : o.alto) * 0.86));
  g.fillStyle = gr; g.fill(); g.clip();
  g.strokeStyle = "black"; g.globalAlpha = o.barbas == null ? 0.16 : o.barbas; g.lineWidth = 1.5;       // las barbas, de la caña al borde
  g.beginPath();
  for (let i = 1, falta = 0; i < K; i++) {                  // parejas: una cada tantos px de caña, siempre al mismo sesgo
    const e = eje[i], a = eje[i - 1], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, tx = (e[0] - a[0]) / l, ty = (e[1] - a[1]) / l;
    for (falta -= l; falta < 0; falta += 7) for (const s of [-1, 1]) {
      const x = e[0] + tx * falta, y = e[1] + ty * falta; g.moveTo(x, y); g.lineTo(x + (tx * 1.1 - s * ty) * ancho * 0.6, y + (ty * 1.1 + s * tx) * ancho * 0.6);
    }
  }
  g.stroke(); g.restore();
  cinta(g, eje.filter((_, i) => i % 12 === 0 && i < K - 1).map((e, i) => [e[0], e[1], Math.max(2.2, ancho * 0.12 * (1 - i * 0.14))]), { alto: Math.min(1, (o.alto || 0.7) + 0.16), base: (o.alto || 0.7) * 0.7, niveles: 6 });
}
// una leyenda en curva: arriba se lee con los pies hacia el centro; abajo, con los pies hacia el borde. `grados` es el arco
// que ocupa. Las del reverso van en cursiva (la ficha la pide en `fuentes`), engrosada para que el relieve la sostenga
function leyenda(g, texto, o) {
  const pon = (px) => { g.font = o.cursiva ? "italic 400 " + px + 'px "Instrument Serif"' : (o.peso || 700) + " " + px + "px Archivo"; g.fontStretch = o.ancho || "normal"; };
  g.save(); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = g.strokeStyle = "white"; g.lineJoin = "round";
  pon(100);
  const aire = o.aire || 0, px = (o.grados * Math.PI / 180 * o.r - aire * (texto.length - 1)) / g.measureText(texto).width * 100;
  pon(px); g.lineWidth = px * 0.042;
  const xs = [...texto].map((c, i) => g.measureText(texto.slice(0, i + 1)).width - g.measureText(c).width / 2 + aire * i), total = g.measureText(texto).width + aire * (texto.length - 1);
  [...texto].forEach((c, i) => {
    const a = (xs[i] - total / 2) / o.r * (o.abajo ? -1 : 1);
    g.save(); g.translate(CX, CY); g.rotate(a); g.translate(0, o.abajo ? o.r : -o.r); g.fillText(c, 0, 0); if (o.cursiva) g.strokeText(c, 0, 0); g.restore();
  });
  g.restore();
}
function graneado(g) {                                      // el listel: una fila de puntos junto al borde
  g.save(); g.globalCompositeOperation = "lighten";
  for (let i = 0; i < 88; i++) {
    const a = (i + 0.5) / 88 * TAU, x = CX + Math.sin(a) * R * 0.912, y = CY - Math.cos(a) * R * 0.912;
    for (let j = 0; j < 24; j++) { const f = 1 - j / 24; g.fillStyle = gris(0.62 * Math.sqrt(1 - f * f * 0.98)); g.beginPath(); g.arc(x, y, 13.5 * f, 0, TAU); g.fill(); }
  }
  g.restore();
}

// ── el reverso: «Paz» que se vuelve paloma, de un solo trazo caligráfico ─────────────────────────────────────────────
const REVERSO = {
  letras(g) {
    leyenda(g, "Paz Firme y Duradera", { r: 532, grados: 80, cursiva: true, aire: 3 });
    leyenda(g, "29 de Diciembre de 1996", { r: 586, grados: 106, cursiva: true, aire: 4, abajo: true });
    g.fillStyle = "white";                                  // el 1, con su bandera y su pie
    poligono(g, [[1092, 846], [1092, 704], [1058, 722], [1058, 692], [1116, 636], [1152, 636], [1152, 846], [1194, 846], [1194, 876], [1050, 876], [1050, 846]]); g.fill();
    g.font = "700 60px Archivo"; g.fontStretch = "condensed"; g.letterSpacing = "7px"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText("QUETZAL", 1112, 950);
  },
  cuerpo(g) {                                               // la masa del ave, lisa: cabeza, cuello, pecho y lomo
    g.fillStyle = "white";
    g.beginPath(); g.arc(680, 319, 47, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(638, 316);
    g.bezierCurveTo(638, 378, 566, 396, 548, 466); g.bezierCurveTo(540, 520, 602, 560, 642, 598); g.bezierCurveTo(664, 622, 684, 648, 702, 668);
    g.bezierCurveTo(734, 632, 778, 570, 778, 500); g.bezierCurveTo(778, 436, 724, 400, 722, 326); g.closePath(); g.fill();
  },
  vela(g) {                                                 // el ala: una lámina lisa en dos paños, alta junto al filo y tendida hacia abajo
    const pano = (q, x0, y0, x1, y1, alto, bajo) => { const d = g.createLinearGradient(x0, y0, x1, y1); d.addColorStop(0, gris(alto)); d.addColorStop(1, gris(bajo)); g.fillStyle = d; poligono(g, q); g.fill(); };
    pano([[1004, 342], [1074, 350], [1148, 378], [1222, 416], [1166, 466], [1122, 512], [1092, 556], [1112, 474]], 890, 346, 950, 632, 0.7, -0.14);
    pano([[722, 424], [800, 374], [884, 346], [968, 336], [1010, 342], [1070, 420], [1114, 470], [1088, 512], [1000, 584], [926, 630], [856, 648], [780, 640], [730, 600]], 890, 346, 950, 632, 1, 0.16);
  },
  formas(g) {
    graneado(g);
    // la cola: dos plumas largas y una corta en medio, lisas
    cinta(g, [[690, 600, 26], [692, 720, 40], [692, 830, 40], [690, 900, 22], [688, 938, 5]], { alto: 0.4, niveles: 60 });
    cinta(g, [[668, 604, 24], [652, 740, 48], [640, 890, 58], [629, 1010, 42], [621, 1088, 5]], { alto: 0.54, niveles: 60, corte: 8 });
    cinta(g, [[708, 612, 22], [732, 740, 62], [766, 870, 100], [792, 980, 112], [808, 1062, 78], [816, 1120, 34], [817, 1152, 5]], { alto: 0.6, niveles: 60, corte: 8 });
  },
  trazos(g) {
    // la P: el lazo amplio y su palo; la a; la z, que baja en lazo, sube y ya es el lomo y la cabeza de la paloma
    cinta(g, [[238, 688, 5], [190, 696, 10], [146, 664, 26], [126, 600, 36], [144, 526, 31], [190, 456, 18], [256, 398, 9], [336, 362, 6], [416, 350, 9], [474, 360, 20], [498, 398, 32], [484, 454, 27], [444, 508, 14], [388, 544, 7], [330, 560, 4]]);
    cinta(g, [[260, 552, 5], [288, 528, 13], [320, 482, 10], [314, 540, 28], [294, 626, 35], [272, 716, 32], [250, 800, 20], [242, 842, 6]]);
    cinta(g, [[462, 590, 14], [424, 570, 7], [376, 590, 14], [340, 638, 28], [334, 680, 24], [358, 692, 12], [400, 664, 6], [444, 612, 7], [466, 580, 13], [452, 630, 28], [447, 666, 22], [464, 680, 10], [486, 656, 6], [500, 620, 6],
      [516, 602, 13], [546, 608, 22], [574, 606, 17], [598, 597, 7]]);
    cinta(g, [[598, 598, 9], [570, 652, 20], [530, 724, 30], [492, 788, 31], [474, 824, 21], [506, 824, 12], [558, 782, 7], [606, 716, 7], [638, 664, 9], [646, 630, 12],
      [620, 588, 18], [572, 546, 25], [536, 498, 29], [534, 448, 28], [566, 402, 22], [604, 366, 16], [624, 330, 12], [634, 292, 11], [664, 268, 13], [698, 276, 13], [718, 298, 8]]);
    cinta(g, [[714, 308, 32], [734, 316, 19], [756, 330, 4]], { alto: 0.86 });                              // el pico, corto
    // el ala: una línea que sube del hombro a la punta y vuelve hacia abajo con un pliegue
    cinta(g, [[728, 426, 5], [762, 402, 12], [820, 372, 22], [892, 346, 28], [972, 336, 27], [1056, 346, 21], [1138, 374, 13], [1226, 418, 4]], { niveles: 26 });
    cinta(g, [[1226, 418, 4], [1196, 440, 12], [1160, 472, 20], [1126, 510, 20], [1102, 542, 12], [1086, 572, 3]]);
    cinta(g, [[1116, 462, 3], [1100, 494, 11], [1060, 536, 17], [1000, 584, 18], [934, 624, 14], [868, 642, 9], [812, 636, 6], [772, 612, 3]]);
    cinta(g, [[640, 740, 3], [622, 860, 13], [613, 970, 18], [613, 1050, 12], [621, 1092, 4]]);              // el canto de las plumas de la cola
    cinta(g, [[716, 640, 4], [768, 736, 13], [820, 852, 21], [850, 990, 25], [848, 1092, 17], [818, 1154, 8], [780, 1096, 13], [744, 1006, 14], [722, 920, 11], [712, 840, 4]]);
  },
  ojo: [682, 304, 7.5],
};

// ── el anverso: el escudo (en las coordenadas de la foto, llevadas a la lámina) ──────────────────────────────────────
const espejo = (pts) => pts.map(([x, y, w]) => [994 - x, y, w]);
const ANVERSO = {
  letras(g) {
    leyenda(g, "REPÚBLICA DE GUATEMALA", { r: 512, grados: 180, ancho: "semi-condensed", aire: 17 });
    leyenda(g, "1999", { r: 590, grados: 31, aire: 14, abajo: true });
  },
  cuerpo() {},
  formas(g) {
    graneado(g);
    g.save(); g.translate(CX, CY); g.scale(R / 491, R / 491); g.translate(-497, -494);
    // el laurel: dos ramas que se cruzan abajo y suben a los lados
    const rama = [];
    for (let i = 0; i <= 26; i++) { const a = (-7 + i * 5.7) * Math.PI / 180; rama.push([497 - 282 * Math.sin(a), 494 + 262 * Math.cos(a), 9 - i * 0.2]); }
    for (const lado of [(p) => p, espejo]) {
      const r = lado(rama);
      for (let i = 2; i < 26; i++) for (const s of [-1, 1]) {
        const p = r[i], q = r[i + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]) + s * 0.62, l = 58 - i * 0.55;
        pluma(g, [p[0], p[1]], [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l], 21, { comba: s * 0.08, alza: s, bajo: 0.24, alto: 0.6, raiz: 0.3, barbas: 0, corte: 4 });
      }
      cinta(g, r.filter((_, i) => i % 2 === 0), { alto: 0.66 });
    }
    // dos rifles con bayoneta y dos espadas, cruzados detrás del pergamino
    const rifle = [[268, 704, 27], [300, 672, 24], [330, 642, 14], [372, 602, 15], [450, 527, 13], [560, 422, 12], [646, 340, 11], [668, 319, 6], [716, 273, 2]];
    const hoja = [[392, 742, 9], [420, 676, 14], [470, 556, 13], [540, 388, 12], [588, 272, 9], [602, 240, 2]];
    for (const lado of [(p) => p, espejo]) {
      cinta(g, lado(hoja), { corte: 8, alto: 0.7 }); cinta(g, lado([[392, 668, 8], [414, 688, 11], [440, 690, 8]]), { corte: 5, alto: 0.8 }); cinta(g, lado([[386, 756, 17], [390, 746, 17]]), { alto: 0.8 });
    }
    for (const lado of [(p) => p, espejo]) { cinta(g, lado(rifle), { corte: 8, alto: 0.8 }); cinta(g, lado([[356, 632, 4], [372, 640, 5], [384, 622, 5], [380, 604, 4]]), { alto: 0.6 }); }
    // el pergamino: la hoja, sus rollos arriba y abajo y unos renglones (sin texto: su leyenda no se dibuja)
    poligono(g, [[398, 330], [596, 330], [588, 440], [602, 566], [392, 566], [406, 440]]);
    g.lineJoin = "round"; g.strokeStyle = "black"; g.lineWidth = 11; g.stroke();
    const gr = g.createLinearGradient(392, 0, 602, 0); gr.addColorStop(0, gris(0.42)); gr.addColorStop(0.35, gris(0.62)); gr.addColorStop(1, gris(0.44)); g.fillStyle = gr; g.fill();
    g.strokeStyle = gris(0.2); g.lineWidth = 5; g.lineCap = "round"; g.beginPath();
    [[388, 0.32], [416, 0.42], [444, 0.38], [472, 0.42], [500, 0.34], [526, 0.24]].forEach(([y, w]) => { g.moveTo(497 - 200 * w, y); g.lineTo(497 + 200 * w, y); }); g.stroke();
    cinta(g, [[378, 338, 34], [497, 334, 36], [616, 338, 34]], { corte: 9, alto: 0.86, niveles: 26 }); cinta(g, [[372, 572, 36], [497, 576, 38], [622, 572, 36]], { corte: 9, alto: 0.86, niveles: 26 });
    for (const [x, y] of [[378, 338], [616, 338], [372, 572], [622, 572]]) { g.strokeStyle = gris(0.35); g.lineWidth = 4; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.stroke(); }
    // el quetzal, posado sobre el pergamino, con la cola larga que cae por delante
    cinta(g, [[520, 292, 16], [566, 336, 17], [598, 410, 17], [604, 494, 16], [588, 580, 14], [556, 664, 8]], { corte: 9, alto: 0.95 });
    cinta(g, [[514, 296, 14], [546, 350, 15], [566, 424, 15], [564, 508, 13], [544, 590, 11], [516, 650, 6]], { corte: 9, alto: 0.95 });
    cinta(g, [[488, 208, 30], [494, 236, 36], [506, 270, 42], [520, 304, 28], [532, 326, 12]], { corte: 9, niveles: 26 });
    cinta(g, [[482, 200, 34], [488, 206, 34]], { niveles: 26 }); cinta(g, [[470, 200, 15], [456, 206, 9], [446, 212, 3]]);
    cinta(g, [[478, 182, 6], [492, 172, 8], [506, 176, 6], [512, 190, 4]]);
    pluma(g, [502, 238], [536, 316], 26, { comba: -0.08, alza: 1, bajo: 0.7, alto: 0.95, raiz: 0.6, surco: 0.55, corte: 4 });
    g.restore();
  },
  trazos() {},
};

// ── de la lámina al relieve ──────────────────────────────────────────────────────────────────────────────────────────
function borron(a, n, r) {                                  // tres pasadas de caja: casi una campana, en coma flotante
  const b = new Float32Array(a.length), k = 1 / (2 * r + 1);
  for (let v = 0; v < 3; v++) {
    for (let y = 0; y < n; y++) {
      const f = y * n; let s = a[f] * (r + 1);
      for (let x = 0; x < r; x++) s += a[f + x];
      for (let x = 0; x < n; x++) { s += a[f + Math.min(n - 1, x + r)] - (x ? a[f + Math.max(0, x - r - 1)] : a[f]); b[f + x] = s * k; }
    }
    const col = new Float32Array(n);
    for (let x = 0; x < n; x++) { let s = b[x] * (r + 1); for (let y = 0; y < r; y++) s += b[y * n + x]; col[x] = s; }
    for (let y = 0; y < n; y++) {
      const m = Math.min(n - 1, y + r) * n, q = Math.max(0, y - r - 1) * n, f = y * n;
      for (let x = 0; x < n; x++) { col[x] += b[m + x] - (y ? b[q + x] : b[x]); a[f + x] = col[x] * k; }
    }
  }
  return a;
}
function lamina(n, pinta) {                                 // dibuja en gris y devuelve alturas 0 … 1
  const c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d", { willReadFrequently: true }), k = n / 2 / R;
  g.fillStyle = "black"; g.fillRect(0, 0, n, n); g.setTransform(k, 0, 0, k, n / 2 - CX * k, n / 2 - CY * k);
  pinta(g);
  const d = g.getImageData(0, 0, n, n).data, a = new Float32Array(n * n);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255;
  c.width = c.height = 1;
  return a;
}
function ampliada(a, m, n) {                                // lee la lámina chica (lado m) en un punto de la grande (lado n)
  const k = m / n;
  return (x, y) => {
    const u = tope((x + 0.5) * k - 0.5, 0, m - 1.001), v = tope((y + 0.5) * k - 0.5, 0, m - 1.001), i = u | 0, j = v | 0, s = u - i, t = v - j, f = j * m + i;
    return (a[f] * (1 - s) + a[f + 1] * s) * (1 - t) + (a[f + m] * (1 - s) + a[f + m + 1] * s) * t;
  };
}
function relieve(T, kit, n, cara) {
  const u = n / 4096, px = (r) => Math.max(1, Math.round(r * u)), m = n / 4;
  const H = lamina(n, (g) => cara.letras(g)); borron(H, n, px(4));
  for (let i = 0; i < H.length; i++) H[i] = suave(0.12, 0.88, H[i]) * 0.021;
  let F = lamina(n, (g) => cara.formas(g)); borron(F, n, px(3));
  for (let i = 0; i < H.length; i++) H[i] = Math.max(H[i], F[i] * 0.028);
  const M = borron(lamina(m, (g) => cara.cuerpo(g)), m, Math.max(2, Math.round(30 * n / 2 / R / 4))), masa = ampliada(M, m, n);
  const tela = cara.vela ? ampliada(borron(lamina(m, (g) => cara.vela(g)), m, Math.max(1, Math.round(5 * n / 2 / R / 4))), m, n) : null;
  F = lamina(n, (g) => cara.trazos(g)); borron(F, n, px(4));
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const b = masa(x, y), r = Math.hypot((x + 0.5) / n * 2 - 1, (y + 0.5) / n * 2 - 1);
    if (tela) H[i] = Math.max(H[i], tela(x, y) * 0.019);
    if (b > 0.42) H[i] = Math.max(H[i] * (1 - suave(0.44, 0.6, b)), Math.pow((b - 0.42) / 0.58, 0.62) * 0.032);   // el cuerpo tapa lo que nace debajo de él
    H[i] = Math.min(ALTO, H[i] + F[i] * 0.022);
    if (r > 0.93) H[i] = Math.max(H[i], suave(0.938, 0.962, r) * 0.034);
  }
  if (cara.ojo) {
    const [ox, oy, or] = cara.ojo, k = n / 2 / R, x0 = n / 2 + (ox - CX) * k, y0 = n / 2 + (oy - CY) * k, w = or * k;
    for (let y = Math.floor(y0 - w * 2); y < y0 + w * 2; y++) for (let x = Math.floor(x0 - w * 2); x < x0 + w * 2; x++) {
      const d = Math.hypot(x - x0, y - y0) / w; H[y * n + x] += -0.004 * suave(1.6, 1.0, d) + 0.008 * Math.sqrt(Math.max(0, 1 - d * d * 1.6));
    }
  }
  F = null; borron(H, n, px(2));
  const A = new Float32Array(m * m);                        // lo hundido: lo que queda por debajo del promedio de su alrededor
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += H[(y * 4 + j) * n + x * 4 + i]; A[y * m + x] = s / 16; }
  const cerca = ampliada(borron(A.slice(), m, Math.max(1, Math.round(5 * m / 1024))), m, n), lejos = ampliada(borron(A, m, Math.max(2, Math.round(16 * m / 1024))), m, n);
  const GR = 512, r = kit.azar(1996), grano = borron(Float32Array.from({ length: GR * GR }, () => r() - 0.5), GR, 1), paso = 2 / n;
  const normal = kit.textura(n, (g) => {
    const im = g.createImageData(n, n), d = im.data, alt = (x, y) => H[tope(y, 0, n - 1) * n + tope(x, 0, n - 1)], gr = (x, y) => grano[(y & 511) * 512 + (x & 511)];
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
      const mate = 0.9 - 0.65 * suave(0.004, 0.014, H[y * n + x]);
      const bx = ((x + 0.5) / n * 2 - 1) * 0.11, by = (1 - (y + 0.5) / n * 2) * 0.11;   // el campo, apenas bombeado: la luz no cae pareja
      const a = bx - (alt(x + 1, y) - alt(x - 1, y)) / (2 * paso) - (gr(x + 1, y) - gr(x - 1, y)) * mate * 0.5, b = by + (alt(x, y + 1) - alt(x, y - 1)) / (2 * paso) + (gr(x, y + 1) - gr(x, y - 1)) * mate * 0.5;
      const l = 1 / Math.sqrt(a * a + b * b + 1);
      d[i] = 127.5 + 127.5 * a * l; d[i + 1] = 127.5 + 127.5 * b * l; d[i + 2] = 127.5 + 127.5 * l; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
  const datos = kit.textura(n, (g) => {                     // rojo: altura · verde: qué tan mate · azul: cuánta luz le llega
    const im = g.createImageData(n, n), d = im.data;
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      const h = H[i], luz = 1 - tope((cerca(x, y) - h) / 0.011, 0, 1) * 0.62 - tope((lejos(x, y) - h) / 0.017, 0, 1) * 0.34, k = i * 4;
      d[k] = h / ALTO * 255; d[k + 1] = (0.6 - 0.2 * suave(0.004, 0.016, h)) * 255; d[k + 2] = Math.max(0.12, luz) * 255; d[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
  normal.colorSpace = datos.colorSpace = T.NoColorSpace;
  return { normal, datos };
}

// ── el metal: el material del motor, más la sombra del relieve y la misma luz para la cara que mira atrás ────────────
// una caja de luz ancha y suave arriba a la izquierda, sobre el entorno del motor: el metal siempre tiene algo claro que reflejar
const CAJA = `vec3 lado = vec3( mix( -0.42, 0.42, uAtras ), 0.55, mix( 0.72, -0.72, uAtras ) );
  float caja = smoothstep( 0.35 - roughness * 0.5, 1.0, dot( reflectVec, normalize( lado ) ) );
  return envMapColor.rgb * envMapIntensity * 1.35 + cCaja * caja;`;
function acunado(T, mat, u, cara) {
  mat.customProgramCacheKey = () => "moneda1q-" + (cara ? "cara" : "canto");
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    const cambia = (de, a) => { s.fragmentShader = s.fragmentShader.replace(de, () => a); };
    const C = T.ShaderChunk;
    cambia("#include <envmap_physical_pars_fragment>", "uniform vec3 cCaja;\nfloat uAtras = 0.0;\n" + C.envmap_physical_pars_fragment.replace(/return envMapColor.rgb \* envMapIntensity;/, CAJA).replace(/envMapRotation \* reflectVec/g, "envMapRotation * normalize( mix( reflectVec, vec3( -reflectVec.x, reflectVec.y, -reflectVec.z ), uAtras ) + vec3( 0.0, 1e-4, 0.0 ) )"));
    let luces = C.lights_fragment_begin.replace("getDirectionalLightInfo( directionalLight, directLight );",
      "getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 1\ndirectLight.color *= mix( 1.0, 0.22, uAtras );\n#endif\n" + (cara ? "directLight.color *= sombraDe( directLight.direction, tbn );" : ""));
    luces = luces.replace("#if ( NUM_RECT_AREA_LIGHTS > 0 )", `#if NUM_DIR_LIGHTS > 0
      directLight.color = directionalLights[ 0 ].color * uAtras; directLight.visible = true;
      directLight.direction = normalize( ( viewMatrix * vec4( 3.0, 4.2, -4.0, 0.0 ) ).xyz );
      ${cara ? "directLight.color *= sombraDe( directLight.direction, tbn );" : ""}
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      #endif
      #if ( NUM_RECT_AREA_LIGHTS > 0 )`);
    cambia("#include <lights_fragment_begin>", luces);
    cambia("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nuAtras = smoothstep( 0.25, -0.25, dot( nonPerturbedNormal, ( viewMatrix * vec4( 0.0, 0.0, 1.0, 0.0 ) ).xyz ) );");
    if (!cara) {
      cambia("#include <common>", "#include <common>\nuniform float uRel;");
      cambia("#include <color_fragment>", "diffuseColor.rgb *= mix( vec3( 1.0 ), vColor.rgb, uRel );");
      return;
    }
    cambia("#include <common>", `#include <common>
      uniform sampler2D tDatos; uniform float uRel; uniform vec3 cHondo, cAlto;`);
    cambia("#include <normalmap_pars_fragment>", `#include <normalmap_pars_fragment>
      float sombraDe( vec3 L, mat3 m ) {
        vec3 l = vec3( dot( L, normalize( m[ 0 ] ) ), dot( L, normalize( m[ 1 ] ) ), dot( L, normalize( m[ 2 ] ) ) );
        vec2 v = l.xy / max( l.z, 0.2 ) * 0.5;
        float alto = ${ALTO.toFixed(4)} * uRel, h0 = texture2D( tDatos, vNormalMapUv ).r * alto, tapa = 0.0;
        for ( int i = 1; i <= 20; i ++ ) {
          float a = alto * float( i ) / 20.0;
          tapa = max( tapa, ( texture2D( tDatos, vNormalMapUv + v * a ).r * alto - h0 - a ) / ( 0.002 + 0.3 * a ) );
        }
        return 1.0 - 0.86 * clamp( tapa, 0.0, 1.0 );
      }`);
    cambia("#include <color_fragment>", `#include <color_fragment>
      vec4 dat = texture2D( tDatos, vNormalMapUv );
      diffuseColor.rgb = mix( diffuseColor.rgb, mix( cHondo, mix( diffuseColor.rgb, cAlto, smoothstep( 0.1, 0.5, dat.r ) ), smoothstep( 0.1, 0.95, dat.b ) ), uRel );`);
    cambia("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { vec3 ojo = normalize( vViewPosition ); float nv = dot( normal, ojo ); if ( nv < 0.06 ) normal = normalize( normal + ojo * ( 0.06 - nv ) ); }`);   // una pared que no se ve no brilla
    cambia("#include <roughnessmap_fragment>", "float roughnessFactor = mix( roughness, dat.g, uRel );");
    cambia("#include <aomap_fragment>", "{ float ao = mix( 1.0, dat.b, uRel ); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; }");
  };
  return mat;
}

function discoDe(T, aros, gajos) {                          // la cara: una malla polar fina, para que el relieve la mueva de verdad
  const n = 1 + aros * gajos, p = new Float32Array(n * 3), uv = new Float32Array(n * 2), no = new Float32Array(n * 3), ix = new Uint32Array(gajos * (aros * 2 - 1) * 3);
  uv[0] = uv[1] = 0.5; no[2] = 1;
  for (let a = 1, i = 1; a <= aros; a++) for (let g = 0; g < gajos; g++, i++) {
    const r = 0.984 * a / aros, t = g / gajos * TAU, x = Math.cos(t) * r, y = Math.sin(t) * r;
    p[i * 3] = x; p[i * 3 + 1] = y; uv[i * 2] = (x + 1) / 2; uv[i * 2 + 1] = (y + 1) / 2; no[i * 3 + 2] = 1;
  }
  const v = (a, g) => (a ? 1 + (a - 1) * gajos + (g % gajos) : 0);
  let k = 0;
  for (let a = 0; a < aros; a++) for (let g = 0; g < gajos; g++) {
    ix[k++] = v(a, g); ix[k++] = v(a + 1, g); ix[k++] = v(a + 1, g + 1);
    if (a) { ix[k++] = v(a, g); ix[k++] = v(a + 1, g + 1); ix[k++] = v(a, g + 1); }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(p, 3)); geo.setAttribute("uv", new T.BufferAttribute(uv, 2)); geo.setAttribute("normal", new T.BufferAttribute(no, 3));
  geo.setIndex(new T.BufferAttribute(ix, 1));
  return geo;
}
function cantoDe(T, estrias, z) {                           // el canto estriado, con su filo redondeado arriba y abajo
  const por = 12, G = estrias * por, medio = [[0.975, z - 0.001, 0], [0.984, z - 0.0002, 0], [0.99, z - 0.0015, 0], [0.9965, z - 0.006, 0.25], [1, z - 0.013, 1]], filas = medio.concat(medio.slice().reverse().map(([r, h, e]) => [r, -h, e]));
  const p = [], c = [], ix = [], liso = [];
  for (const [r, h, e] of filas) for (let g = 0; g < G; g++) {
    const t = g / G * TAU, hondo = Math.pow(0.5 - 0.5 * Math.cos(g / por * TAU), 1.6), q = r - 0.007 * hondo * e, l = 1 - 0.6 * hondo * e;
    p.push(Math.cos(t) * q, Math.sin(t) * q, h); liso.push(Math.cos(t) * r, Math.sin(t) * r, h); c.push(l, l, l);
  }
  for (let f = 0; f < filas.length - 1; f++) for (let g = 0; g < G; g++) {
    const a = f * G + g, b = f * G + (g + 1) % G, d = a + G, e = b + G; ix.push(a, d, b, b, d, e);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(p, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(c, 3)); geo.setIndex(ix); geo.computeVertexNormals();
  const l = new T.BufferGeometry(); l.setAttribute("position", new T.Float32BufferAttribute(liso, 3)); l.setIndex(ix); l.computeVertexNormals();
  geo.morphAttributes.position = [l.attributes.position]; geo.morphAttributes.normal = [l.attributes.normal];   // el disco antes de acuñarse no tiene estrías
  return geo;
}

export default {
  id: "moneda1q",
  arma(T, kit, opciones) {
    const sin = new Set((opciones && opciones.sin) || []);
    const grupo = new T.Group(), cuerpo = new T.Group(), uRel = { value: 1 }, metal = { metalness: 0.86, roughness: 0.4 }, cCaja = { value: kit.color("--tt-luz").multiplyScalar(1.1) };
    grupo.add(cuerpo);                                      // todo cuelga de `cuerpo`: es lo que se mueve; el grupo es del motor
    const disco = discoDe(T, 360, 1200), caras = [];
    const liso = { letras() {}, cuerpo() {}, trazos() {}, formas: graneado };
    for (const [cara, lado, n] of [[REVERSO, 1, 4096], [sin.has("anverso") ? liso : ANVERSO, -1, 2048]]) {
      const { normal, datos } = relieve(T, kit, n, cara);
      const mat = acunado(T, new T.MeshStandardMaterial(Object.assign({ color: kit.color("--obj-laton"), normalMap: normal, displacementMap: datos, displacementScale: ALTO * BULTO }, metal)),
        { tDatos: { value: datos }, uRel, cCaja, cHondo: { value: kit.color("--obj-hondo") }, cAlto: { value: kit.color("--obj-alto") } }, true);
      const malla = new T.Mesh(disco, mat); if (lado < 0) malla.rotation.y = Math.PI;
      cuerpo.add(malla); caras.push({ malla, mat, lado });
    }
    const canto = new T.Mesh(cantoDe(T, 150, GRUESO[0] / 2), acunado(T, new T.MeshStandardMaterial(Object.assign({ color: kit.color("--obj-canto"), vertexColors: true }, metal)), { cCaja, uRel }, false));
    cuerpo.add(canto);

    const ponRelieve = (k) => {
      uRel.value = k; canto.morphTargetInfluences[0] = 1 - k;
      for (const c of caras) { c.mat.normalScale.set(k, k); c.mat.displacementScale = ALTO * BULTO * k; c.mat.displacementBias = -0.034 * BULTO * k; }
    };
    const ponGrueso = (k) => {
      const g = GRUESO[0] + (GRUESO[1] - GRUESO[0]) * k;
      canto.scale.z = g / GRUESO[0];
      for (const c of caras) c.malla.position.z = c.lado * g / 2;
    };
    // va cada vez más rápido y se frena en seco al tocar (k = 0.8); lo que queda es un rebote mínimo. Gira alrededor de su
    // borde de arriba, así que el punto que toca es siempre el mismo
    const filo = new T.Vector3();
    const ponPegar = (k) => {
      const v = tope(k / 0.8, 0, 1), w = tope((k - 0.8) / 0.2, 0, 1);
      const sube = SALTO * (w > 0 ? 1 - 0.06 * Math.sin(Math.PI * w) * (1 - w) : Math.pow(v, 2.2));
      cuerpo.rotation.set(INCLINA * 1.9 * suave(0, 0.75, v) - INCLINA * 0.9 * suave(0, 1, w), 0, 0.07 * Math.sin(Math.PI * v));
      filo.set(0, 1, 0).applyEuler(cuerpo.rotation);
      cuerpo.position.set(-filo.x, 1 + sube - filo.y, -filo.z);
    };
    const tramo = (d, u) => { const de = d.de == null ? 0 : d.de, a = d.a == null ? 1 : d.a; return de + (a - de) * u; };
    ponRelieve(1); ponGrueso(0); ponPegar(0);
    return {
      grupo,
      reposo() { ponRelieve(1); ponGrueso(0); ponPegar(0); },
      acciones: {
        acunar(u, d) { ponRelieve(tramo(d, u)); },
        adelgazar(u, d) { ponGrueso(tramo(d, u)); },
        pegar(u, d) { ponPegar(tramo(d, u)); },
      },
    };
  },
};
