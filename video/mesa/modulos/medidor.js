// video/mesa/modulos/medidor.js — módulo de la mesa (clase cifra): el medidor con su límite.
// Un instrumento de carátula semicircular: el arco gris de la escala, la franja de la meta (o del límite) en papel, y
// una aguja que sube de `min` al `valor` con un leve rebote y queda quieta. Lo que se pasa de `meta_hasta` se pinta en
// el acento a la vez que la aguja lo recorre; la aguja cruza la meta justo cuando la voz dice el valor (`valor_dice`).
// Debajo, el valor en grande y la meta en JetBrains Mono, con su muestra de color.
//
// Contrato (referencias/roles/mesa-constructor.md): MESA_MODULOS["medidor"] = function (el, datos, A) { … }
//   datos: valor · texto_valor · min · max · meta_desde · meta_hasta · meta_texto · valor_dice (A.t.valor)
// Todo es CSS (conic-gradient + máscara radial): sin imágenes ni red.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["medidor"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0, T = A.t || {};
  var W = A.w || 600, H = A.h || 560;

  function caja(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = "position:absolute;" + css;
    if (txt != null) d.textContent = txt;
    padre.appendChild(d);
    return d;
  }
  function num(v, porDefecto) {
    if (v === null || v === undefined || v === "" || typeof v === "boolean") return porDefecto;
    var n = Number(v);
    return isFinite(n) ? n : porDefecto;
  }

  // ---- la escala ----
  var mn = num(datos.min, 0), mx = num(datos.max, null), v = num(datos.valor, mn);
  if (mx === null || mx <= mn) mx = Math.max(mn + 1, v);
  var md = num(datos.meta_desde, null), mh = num(datos.meta_hasta, null);
  if (md !== null && mh !== null && md > mh) { var tmp = md; md = mh; mh = tmp; }
  // ángulo de la carátula: -90 (izquierda, min) · 0 (arriba) · 90 (derecha, max)
  function ang(x) { var f = (x - mn) / (mx - mn); return -90 + 180 * Math.max(0, Math.min(1, f)); }
  var cx = W / 2, cy = Math.round(W / 2), S = 2 * 280;   // centro de la carátula y caja de los anillos
  var aMin = -90, aV = ang(v);

  function anillo(r1, r2) {
    return "radial-gradient(circle at 50% 50%,rgba(0,0,0,0) " + (r1 - 0.6) + "px,rgba(0,0,0,1) " + (r1 + 0.6) + "px," +
      "rgba(0,0,0,1) " + (r2 - 0.6) + "px,rgba(0,0,0,0) " + (r2 + 0.6) + "px)";
  }
  function arco(padre, desde, abarca, color, r1, r2) {
    var d = caja(padre, "left:" + (cx - S / 2) + "px;top:" + (cy - S / 2) + "px;width:" + S + "px;height:" + S + "px;" +
      "background:conic-gradient(from " + desde.toFixed(3) + "deg," + color + " 0deg " + abarca.toFixed(3) + "deg," +
      "rgba(0,0,0,0) " + abarca.toFixed(3) + "deg 360deg)");
    d.style.webkitMaskImage = anillo(r1, r2);
    d.style.maskImage = anillo(r1, r2);
    return d;
  }
  function raya(desde, largo, grados, ancho, color) {
    var r = desde + largo;
    return caja(el, "left:" + (cx - ancho / 2) + "px;top:" + (cy - r) + "px;width:" + ancho + "px;height:" + largo + "px;" +
      "background:" + color + ";border-radius:" + (ancho / 2) + "px;transform-origin:50% " + r + "px;" +
      "transform:rotate(" + grados.toFixed(3) + "deg)");
  }

  // ---- el cuerpo del instrumento: carátula en arco, bisel y sombra ----
  caja(el, "left:0;top:0;width:" + W + "px;height:" + H + "px;box-sizing:border-box;background:var(--mesa2);" +
    "border:3px solid var(--filo);border-radius:" + (W / 2) + "px " + (W / 2) + "px 30px 30px / " + (W / 2) + "px " + (W / 2) + "px 30px 30px;" +
    "box-shadow:0 26px 52px rgba(0,0,0,.55),0 4px 10px rgba(0,0,0,.35),inset 0 -14px 30px rgba(0,0,0,.28)");
  // bisel: un anillo fino por dentro del borde
  arco(el, -90, 180, "var(--filo)", 291, 294);

  // ---- la escala: arco gris con sus filos, la franja de la meta ----
  arco(el, -90, 180, "rgba(0,0,0,.45)", 202, 258);
  arco(el, -90, 180, "var(--gris)", 206, 254);
  for (var k = 0; k <= 20; k++) {
    var mayor = k % 5 === 0;
    raya(mayor ? 262 : 266, mayor ? 22 : 12, -90 + 9 * k, mayor ? 4 : 3, "var(--gris)");
  }
  if (mh !== null || md !== null) {
    var aD = ang(md !== null ? md : mh), aH = ang(mh !== null ? mh : md);
    if (aH - aD < 2) { aD = (aD + aH) / 2 - 1; aH = aD + 2; }   // un límite solo: una franja fina
    arco(el, aD, aH - aD, "var(--papel)", 200, 260);
    raya(262, 30, aD, 4, "var(--papel)");
    raya(262, 30, aH, 4, "var(--papel)");
  }

  // ---- lo que se pasa del límite: un medio anillo en el acento que gira con la aguja, recortado desde la meta ----
  var excede = mh !== null && v > mh, giro = null;
  if (excede) {
    var aMh = ang(mh);
    var ventana = caja(el, "left:" + (cx - S / 2) + "px;top:" + (cy - S / 2) + "px;width:" + S + "px;height:" + S + "px");
    var vm = "conic-gradient(from " + aMh.toFixed(3) + "deg,rgba(0,0,0,1) 0deg " + (90 - aMh).toFixed(3) + "deg," +
      "rgba(0,0,0,0) " + (90 - aMh).toFixed(3) + "deg 360deg)";
    ventana.style.webkitMaskImage = vm;
    ventana.style.maskImage = vm;
    giro = caja(ventana, "left:0;top:0;width:" + S + "px;height:" + S + "px;" +
      "background:conic-gradient(from 0deg,var(--acento) 0deg 180deg,rgba(0,0,0,0) 180deg 360deg);" +
      "transform:rotate(" + (aV - 180).toFixed(3) + "deg)");
    giro.style.webkitMaskImage = anillo(200, 260);
    giro.style.maskImage = anillo(200, 260);
  }

  // ---- extremos de la escala ----
  function extremo(x, txt) {
    caja(el, "left:" + (x - 70) + "px;top:" + (cy + 14) + "px;width:140px;text-align:center;" +
      "font:600 34px/1 'JetBrains Mono',monospace;color:var(--gris)", txt);
  }
  extremo(cx - 230, datos.min != null ? String(datos.min) : String(mn));
  extremo(cx + 230, datos.max != null ? String(datos.max) : String(mx));

  // ---- la aguja (con su contrapeso) y el eje ----
  var LA = 196, LC = 40;
  var sombra = caja(el, "left:0;top:0;width:" + W + "px;height:" + H + "px;filter:drop-shadow(0 5px 6px rgba(0,0,0,.6))");
  var aguja = caja(sombra, "left:" + (cx - 13) + "px;top:" + (cy - LA) + "px;width:26px;height:" + (LA + LC) + "px;" +
    "transform-origin:50% " + LA + "px;transform:rotate(" + aV.toFixed(3) + "deg)");
  var cuerpo = caja(aguja, "left:0;top:0;width:26px;height:" + (LA + LC) + "px;background:var(--papel);" +
    "clip-path:polygon(46% 0%,54% 0%,100% " + (100 * LA / (LA + LC)).toFixed(2) + "%,68% 100%,32% 100%,0% " + (100 * LA / (LA + LC)).toFixed(2) + "%)");
  caja(cuerpo, "left:11px;top:0;width:4px;height:" + (LA - 30) + "px;background:rgba(0,0,0,.12)");
  var eje = caja(el, "left:" + (cx - 30) + "px;top:" + (cy - 30) + "px;width:60px;height:60px;box-sizing:border-box;" +
    "border-radius:50%;background:var(--papel2);border:4px solid var(--filo);box-shadow:0 4px 12px rgba(0,0,0,.5)");
  caja(eje, "left:15px;top:15px;width:22px;height:22px;border-radius:50%;background:var(--mesa);" +
    "box-shadow:inset 0 2px 3px rgba(0,0,0,.6)");
  caja(eje, "left:19px;top:24px;width:14px;height:4px;background:var(--gris);transform:rotate(-30deg)");

  // ---- el valor y la meta ----
  var valor = caja(el, "left:0;top:" + (cy + 34) + "px;width:" + W + "px;text-align:center;white-space:nowrap;" +
    "font:800 124px/.9 'Archivo',sans-serif;font-stretch:62%;color:" + (excede ? "var(--acento)" : "var(--papel)") + ";" +
    "text-shadow:0 6px 18px rgba(0,0,0,.45)", datos.texto_valor != null ? String(datos.texto_valor) : String(v));
  if (datos.meta_texto) {
    var meta = caja(el, "left:24px;top:" + (cy + 160) + "px;width:" + (W - 48) + "px;text-align:center;" +
      "font:500 34px/1.14 'JetBrains Mono',monospace;letter-spacing:-.02em;color:var(--papel2)");
    var muestra = document.createElement("span");
    muestra.style.cssText = "display:inline-block;width:26px;height:26px;margin-right:12px;vertical-align:-3px;" +
      "border-radius:4px;background:var(--papel);box-shadow:0 2px 4px rgba(0,0,0,.4)";
    meta.appendChild(muestra);
    meta.appendChild(document.createTextNode(String(datos.meta_texto)));
  }

  if (A.ya) return;

  // ---- tiempos: la aguja cruza la meta cuando la voz dice el valor ----
  // rebote leve (back.out); se achica si el valor está cerca del tope, para que la aguja no pase del final
  function vuelta(s) { return function (p) { p = p - 1; return p * p * ((s + 1) * p + s) + 1; }; }
  var s = 1.6, rebote = vuelta(s);
  while (s > 0) {
    var pico = 0;
    for (var i = 0; i <= 100; i++) pico = Math.max(pico, rebote(i / 100));
    if (aMin + pico * (aV - aMin) <= 92) break;
    s = Math.max(0, s - 0.2);
    rebote = vuelta(s);
  }
  var DUR = 1.3;
  var tv = T.valor != null ? Math.max(T.valor, t0 + 0.45) : null;
  var sN, tTexto;
  if (excede && aV > aMin) {
    var frac = (ang(mh) - aMin) / (aV - aMin), pc = 1;
    for (var j = 0; j <= 400; j++) { if (rebote(j / 400) >= frac) { pc = j / 400; break; } }
    var cruce = tv !== null ? tv : t0 + 0.9;
    sN = Math.max(t0 + 0.25, cruce - pc * DUR);
    tTexto = sN + pc * DUR;
  } else {
    sN = tv !== null ? Math.max(t0 + 0.25, tv - 0.35) : t0 + 0.35;
    tTexto = sN + 0.45;
  }
  tl.fromTo(aguja, {rotation: aMin}, {rotation: aV, duration: DUR, ease: rebote}, sN);
  if (giro) tl.fromTo(giro, {rotation: aMin - 180}, {rotation: aV - 180, duration: DUR, ease: rebote}, sN);
  tl.fromTo(valor, {opacity: 0, y: 22, scale: 0.92}, {opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(1.8)"}, tTexto);
};
