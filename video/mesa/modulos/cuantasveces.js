// video/mesa/modulos/cuantasveces.js — módulo de la mesa (clase cifra): «¿Cuántas veces cabe?». Un área (rectángulo de
// borde punteado con su rótulo en mono: «Zona afectada · 780 km²») se llena, una por una y contando, con copias de una
// forma conocida (el lago de Atitlán, un estadio, una cuadra); abajo, «×N» en grande y qué es, con su medida en chico.
//
// Contrato (referencias/roles/mesa-constructor.md): MESA_MODULOS["cuantasveces"] = function (el, datos, A) { … }
//   datos  {area_texto, forma: atitlan|estadio|cuadra, veces (2–12), texto, sub, veces_dice}
//   A.t    {veces: s} si el plano trae `veces_dice`; si no, el conteo empieza poco después de A.t0
// Reglas: nada de Math.random, Date, temporizadores ni red; colores solo por variables; el texto de datos con textContent.
// La silueta del lago es APROXIMADA (un pictograma, no un mapa): lo dice la marca «Silueta aproximada».
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["cuantasveces"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0, T = A.t || {};
  var W = A.w || 700;
  var NS = "http://www.w3.org/2000/svg";
  function div(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    padre.appendChild(d);
    return d;
  }
  function sv(padre, tag, attrs, css) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (css) e.setAttribute("style", css);
    padre.appendChild(e);
    return e;
  }
  // contorno suave (Catmull-Rom cerrado → curvas de Bézier) de una lista de puntos
  function suave(P) {
    var m = P.length, d = "M" + P[0][0] + " " + P[0][1];
    for (var i = 0; i < m; i++) {
      var p0 = P[(i - 1 + m) % m], p1 = P[i], p2 = P[(i + 1) % m], p3 = P[(i + 2) % m];
      d += " C" + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(2) + " " + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(2) + " " +
        (p2[0] - (p3[0] - p1[0]) / 6).toFixed(2) + " " + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(2) + " " + p2[0] + " " + p2[1];
    }
    return d + "Z";
  }
  var ACENTO = "fill:var(--acento)";
  // ── las formas (pictogramas en el acento) ──
  var FORMAS = {
    // el lago de Atitlán, silueta APROXIMADA: orilla norte ancha (Panajachel al noreste), el volcán San Pedro que entra
    // por el suroeste, la bahía de Santiago al sur y el brazo de San Lucas Tolimán al sureste
    atitlan: {w: 120, h: 88, dibujar: function (g) {
      var P = [[12, 24], [22, 15], [36, 11], [52, 9], [66, 8], [78, 5], [88, 10], [98, 20], [106, 32], [108, 44], [102, 54],
        [96, 62], [92, 74], [86, 80], [79, 76], [76, 64], [70, 58], [64, 60], [61, 70], [56, 77], [49, 74], [46, 63],
        [42, 55], [34, 51], [26, 55], [18, 57], [11, 50], [8, 38]];
      var d = suave(P);
      sv(g, "path", {d: d}, ACENTO);
      sv(g, "path", {d: d}, "fill:none;stroke:var(--mesa);stroke-opacity:.35;stroke-width:1.5");
      var olas = ["M24 32 q5 -3 10 0 t10 0", "M58 20 q5 -3 10 0 t10 0", "M66 40 q5 -3 10 0 t10 0"];
      for (var i = 0; i < olas.length; i++) {
        sv(g, "path", {d: olas[i]}, "fill:none;stroke:var(--papel);stroke-opacity:.6;stroke-width:1.8;stroke-linecap:round");
      }
    }},
    // un estadio: graderío ovalado, el foso y la cancha con su raya, su círculo y sus áreas
    estadio: {w: 120, h: 84, dibujar: function (g) {
      sv(g, "ellipse", {cx: 60, cy: 42, rx: 58, ry: 40}, ACENTO);
      sv(g, "ellipse", {cx: 60, cy: 42, rx: 50, ry: 33}, "fill:none;stroke:var(--mesa);stroke-opacity:.45;stroke-width:1.5");
      sv(g, "ellipse", {cx: 60, cy: 42, rx: 42, ry: 26}, "fill:var(--mesa)");
      var linea = "fill:none;stroke:var(--acento);stroke-width:2";
      sv(g, "rect", {x: 28, y: 27, width: 64, height: 30, rx: 2}, linea);
      sv(g, "rect", {x: 59, y: 27, width: 2, height: 30}, ACENTO);
      sv(g, "circle", {cx: 60, cy: 42, r: 6.5}, linea);
      sv(g, "rect", {x: 28, y: 35, width: 8, height: 14}, linea);
      sv(g, "rect", {x: 84, y: 35, width: 8, height: 14}, linea);
    }},
    // una cuadra: la manzana con sus lotes, rodeada de calle con su raya al centro
    cuadra: {w: 100, h: 100, dibujar: function (g) {
      sv(g, "rect", {x: 2, y: 2, width: 96, height: 96, rx: 6}, "fill:var(--mesa2)");
      sv(g, "rect", {x: 8.5, y: 8.5, width: 83, height: 83, rx: 3}, "fill:none;stroke:var(--papel);stroke-opacity:.6;stroke-width:1.4;stroke-dasharray:5 4");
      sv(g, "rect", {x: 15, y: 15, width: 70, height: 70, rx: 4}, ACENTO);
      var lote = "fill:var(--mesa);fill-opacity:.45";
      sv(g, "rect", {x: 49, y: 15, width: 2, height: 70}, lote);
      sv(g, "rect", {x: 15, y: 49, width: 70, height: 2}, lote);
      sv(g, "rect", {x: 31.5, y: 15, width: 1.6, height: 34}, lote);
      sv(g, "rect", {x: 67, y: 51, width: 1.6, height: 34}, lote);
      sv(g, "rect", {x: 51, y: 31.5, width: 34, height: 1.6}, lote);
      sv(g, "rect", {x: 15, y: 67, width: 34, height: 1.6}, lote);
    }}
  };
  var forma = FORMAS[datos.forma] ? datos.forma : "cuadra";
  var FO = FORMAS[forma];
  var n = Math.max(1, Math.min(12, Math.round(Number(datos.veces) || 1)));

  // ── el rótulo del área y el área: borde punteado crema, rayado tenue y escuadras en las esquinas ──
  var rot = String(datos.area_texto || "");
  var fr = Math.max(34, Math.min(38, Math.floor(640 / (Math.max(1, rot.length) * 0.6))));
  div(el, "position:absolute;left:20px;top:2px;width:660px;overflow:hidden;white-space:nowrap;" +
    "font:600 " + fr + "px/1.1 'JetBrains Mono',monospace;letter-spacing:.01em;color:var(--papel)", rot);
  var AX = 20, AY = 54, AW = 660, AH = 318;
  var area = div(el, "position:absolute;left:" + AX + "px;top:" + AY + "px;width:" + AW + "px;height:" + AH + "px;box-sizing:border-box;" +
    "border:3px dashed var(--papel);background:repeating-linear-gradient(135deg,var(--filo) 0 2px,rgba(0,0,0,0) 2px 22px)");
  var esq = [["left:-9px;top:-9px", "border-top", "border-left"], ["right:-9px;top:-9px", "border-top", "border-right"],
    ["left:-9px;bottom:-9px", "border-bottom", "border-left"], ["right:-9px;bottom:-9px", "border-bottom", "border-right"]];
  for (var e = 0; e < esq.length; e++) {
    div(area, "position:absolute;" + esq[e][0] + ";width:30px;height:30px;" + esq[e][1] + ":6px solid var(--papel);" +
      esq[e][2] + ":6px solid var(--papel)");
  }
  div(el, "position:absolute;left:" + AX + "px;width:" + AW + "px;top:" + (AY + AH + 8) + "px;text-align:right;" +
    "font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--gris)",
    forma === "atitlan" ? "Silueta aproximada" : "Ilustración");

  // ── la rejilla: las columnas que dejan la forma más grande ──
  var IX = AX + 21, IY = AY + 21, IW = AW - 42, IH = AH - 42;
  var mejor = null;
  for (var cc = 1; cc <= n; cc++) {
    var rr = Math.ceil(n / cc);
    var s = Math.min(IW / cc * 0.84 / FO.w, IH / rr * 0.84 / FO.h);
    if (!mejor || s > mejor.s + 1e-9) mejor = {c: cc, r: rr, s: s};
  }
  var cw = IW / mejor.c, ch = IH / mejor.r, fw = FO.w * mejor.s, fh = FO.h * mejor.s;
  var copias = [];
  for (var k = 0; k < n; k++) {
    var fil = Math.floor(k / mejor.c), col = k % mejor.c;
    var enFila = (fil === mejor.r - 1) ? n - fil * mejor.c : mejor.c;
    var x0 = IX + (IW - enFila * cw) / 2 + col * cw + (cw - fw) / 2;
    var y0 = IY + fil * ch + (ch - fh) / 2;
    var caja = div(el, "position:absolute;left:" + x0.toFixed(1) + "px;top:" + y0.toFixed(1) + "px;width:" + fw.toFixed(1) +
      "px;height:" + fh.toFixed(1) + "px" + (A.ya ? "" : ";opacity:0"));
    var svg = sv(caja, "svg", {width: fw.toFixed(1), height: fh.toFixed(1), viewBox: "0 0 " + FO.w + " " + FO.h}, "display:block;overflow:visible");
    FO.dibujar(svg);
    copias.push(caja);
  }

  // ── abajo: ×N (cuenta mientras se llena) y qué es; la medida en chico ──
  var fila2 = div(el, "position:absolute;left:" + AX + "px;top:" + (AY + AH + 32) + "px;width:" + AW + "px;height:130px;" +
    "display:flex;align-items:center;gap:22px");
  var cuenta = div(fila2, "position:relative;flex:none;font:800 150px/1 'Archivo',sans-serif;font-stretch:62%;color:var(--acento);white-space:nowrap");
  var nums = [];
  for (k = 1; k <= n; k++) {
    var css = (k === n ? "position:relative" : "position:absolute;left:0;top:0") + ";opacity:" + (A.ya && k === n ? 1 : 0);
    nums.push(div(cuenta, css, "×" + k));
  }
  var texto = String(datos.texto || "");
  var ft = texto.length > 22 ? 46 : 54;
  var qe = div(fila2, "flex:1;max-height:" + (ft * 2) + "px;overflow:hidden;font:800 " + ft + "px/1 'Archivo',sans-serif;" +
    "font-stretch:62%;text-transform:uppercase;color:var(--papel)" + (A.ya ? "" : ";clip-path:inset(0 100% 0 0)"), texto);
  var sub = datos.sub ? div(el, "position:absolute;left:" + AX + "px;top:" + (AY + AH + 172) + "px;width:" + AW + "px;" +
    "overflow:hidden;white-space:nowrap;font:500 34px/1.1 'JetBrains Mono',monospace;color:var(--papel2)" +
    (A.ya ? "" : ";clip-path:inset(0 100% 0 0)"), String(datos.sub)) : null;
  if (A.ya) return;

  // ── el conteo: empieza cuando la voz dice las veces (o poco después de aterrizar) y queda quieto ──
  var base = {lazy: false, force3D: false};
  function con(o, extra) { var r = {}, q; for (q in base) r[q] = base[q]; for (q in extra) r[q] = extra[q]; for (q in o) r[q] = o[q]; return r; }
  var T1 = (typeof T.veces === "number") ? Math.max(T.veces, t0 + 0.3) : t0 + 0.6;
  var paso = Math.max(0.16, Math.min(0.32, 1.8 / n));
  tl.fromTo(qe, {clipPath: "inset(0 100% 0 0)"}, con({clipPath: "inset(0 0% 0 0)"}, {duration: 0.45, ease: "power1.out"}), T1);
  for (k = 0; k < n; k++) {
    var tk = T1 + k * paso;
    // cada copia cae como un sello: de un poco más grande a su tamaño, y se queda
    tl.fromTo(copias[k], {opacity: 0, scale: 1.2}, con({opacity: 1, scale: 1}, {duration: 0.2, ease: "power2.out"}), tk);
    tl.set(nums[k], {opacity: 1}, tk);
    if (k > 0) tl.set(nums[k - 1], {opacity: 0}, tk);
  }
  var tf = T1 + (n - 1) * paso;
  if (sub) tl.fromTo(sub, {clipPath: "inset(0 100% 0 0)"}, con({clipPath: "inset(0 0% 0 0)"}, {duration: 0.5, ease: "power1.out"}), tf + 0.35);
};
