// video/mesa/modulos/reloj.js — módulo de la mesa (clase animacion): «El reloj». Un reloj de pared cuyas agujas corren
// de una hora a la siguiente cuando la voz la dice (el minutero da las vueltas que pasan: 100 minutos = más de una
// vuelta); cada hora deja su renglón debajo («21:30 · se abre la sesión»). Entre horas, quieto.
//
// Contrato (referencias/roles/mesa-constructor.md): MESA_MODULOS["reloj"] = function (el, datos, A) { … }
//   datos  {horas: [{hora: "HH:MM", texto}] (2–4, en orden), hora1_dice … hora4_dice}
//   A.t    {hora1: s, hora2: s, …} (las claves `horaN_dice` de primer nivel); si no vienen, escalonado desde A.t0
// Reglas: nada de Math.random, Date, temporizadores ni red; colores solo por variables; el texto de datos con textContent.
// Dibujo: todo en cajas HTML (marcas, cifras y agujas), sin SVG ni clip-path de polígono ni sombras borrosas sobre lo que
// se mueve: así el mismo segundo rasteriza siempre igual.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["reloj"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0, T = A.t || {};
  var W = A.w || 600;
  function div(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    padre.appendChild(d);
    return d;
  }
  // ── las horas: minutos acumulados (si una pasa de medianoche, el reloj sigue adelante) ──
  var horas = [];
  var lista = datos.horas || [];
  for (var i = 0; i < lista.length && horas.length < 4; i++) {
    if (lista[i] && lista[i].hora != null) horas.push(lista[i]);
  }
  var n = horas.length;
  function minutos(s) {
    var m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(String(s));
    if (!m) return 0;
    return (parseInt(m[1], 10) % 24) * 60 + Math.min(59, parseInt(m[2], 10));
  }
  var M = [];
  for (i = 0; i < n; i++) {
    var mi = minutos(horas[i].hora);
    if (i === 0) M.push(mi);
    else M.push(M[i - 1] + ((mi - (M[i - 1] % 1440)) % 1440 + 1440) % 1440);
  }
  var M0 = n ? M[0] : 0;
  function rotMin(m) { return m * 6 - Math.floor(M0 / 60) * 360; }
  function rotHora(m) { return m * 0.5 - Math.floor(M0 / 720) * 360; }

  // ── el reloj: aro de madera, filo de latón, esfera crema ──
  var S = 400, X = Math.round((W - S) / 2), Y = 4;
  var cx = X + S / 2, cy = Y + S / 2;
  div(el, "position:absolute;left:" + X + "px;top:" + Y + "px;width:" + S + "px;height:" + S + "px;border-radius:50%;" +
    "background:radial-gradient(circle,var(--cafe) 0 84%,var(--mesa2) 85% 87%,var(--cafe) 88% 93%,var(--sepia) 96%,var(--mesa2) 100%);" +
    "box-shadow:0 14px 24px rgba(0,0,0,.55)");
  var F = 344;
  var cara = div(el, "position:absolute;left:" + (cx - F / 2) + "px;top:" + (cy - F / 2) + "px;width:" + F + "px;height:" + F + "px;" +
    "border-radius:50%;background:radial-gradient(circle at 50% 44%,var(--papel) 0 58%,var(--papel2) 86%,var(--gris) 100%);" +
    "box-shadow:0 0 0 4px var(--sepia)");
  var c = F / 2;
  for (var k = 0; k < 60; k++) {
    var hora = (k % 5 === 0), lw = hora ? 7 : 3, ll = hora ? 26 : 10;
    // cada marca: una barra que nace en el centro de la esfera, girada a su minuto y empujada al borde
    div(cara, "position:absolute;left:" + (c - lw / 2) + "px;top:" + (c - 163) + "px;width:" + lw + "px;height:" + ll + "px;" +
      "background:" + (hora ? "var(--tinta)" : "var(--sepia)") + ";transform-origin:" + (lw / 2) + "px 163px;" +
      "transform:rotate(" + (k * 6) + "deg)");
  }
  var cifras = [["12", 0], ["3", 3], ["6", 6], ["9", 9]];
  for (k = 0; k < cifras.length; k++) {
    var ac = cifras[k][1] * Math.PI / 6;
    div(cara, "position:absolute;left:" + (c + 106 * Math.sin(ac) - 40).toFixed(1) + "px;top:" + (c - 106 * Math.cos(ac) - 24).toFixed(1) +
      "px;width:80px;height:48px;text-align:center;font:800 46px/48px 'Archivo',sans-serif;font-stretch:62%;color:var(--tinta)",
      cifras[k][0]);
  }
  div(cara, "position:absolute;left:0;width:" + F + "px;top:" + (c + 52) + "px;text-align:center;" +
    "font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.14em;color:var(--sepia)", "ILUSTRACIÓN");

  // agujas: cada una dentro de un cuadro centrado en el eje (gira sobre su centro); sombra sin desenfoque
  function aguja(L, ancho, largo, cola, color, rot) {
    var w = div(el, "position:absolute;left:" + (cx - L) + "px;top:" + (cy - L) + "px;width:" + (2 * L) + "px;height:" +
      (2 * L) + "px;transform:rotate(" + rot + "deg)");
    div(w, "position:absolute;left:" + (L - ancho / 2) + "px;top:" + (L - largo) + "px;width:" + ancho + "px;height:" +
      (largo + cola) + "px;background:" + color + ";border-radius:" + (ancho / 2) + "px " + (ancho / 2) + "px " + (ancho / 2 - 1) +
      "px " + (ancho / 2 - 1) + "px;box-shadow:3px 4px 0 rgba(0,0,0,.22)");
    return w;
  }
  var mFin = n ? M[n - 1] : 0;
  var agHora = aguja(110, 18, 100, 24, "var(--tinta)", A.ya ? rotHora(mFin) : rotHora(M0));
  var agMin = aguja(160, 10, 150, 32, "var(--acento)", A.ya ? rotMin(mFin) : rotMin(M0));
  div(el, "position:absolute;left:" + (cx - 17) + "px;top:" + (cy - 17) + "px;width:34px;height:34px;border-radius:50%;" +
    "background:radial-gradient(circle,var(--papel2) 0 4px,var(--sepia) 5px 6px,var(--tinta) 7px);box-shadow:2px 3px 0 rgba(0,0,0,.25)");

  // ── los renglones: la hora en mono (acento la que se dice; las anteriores se apagan) · qué pasó ──
  var R0 = Y + S + 40, PASO = 64, IZQ = 24, ANCHO = W - 2 * IZQ, XT = 160;
  var filas = [];
  for (i = 0; i < n; i++) {
    var fila = div(el, "position:absolute;left:" + IZQ + "px;top:" + (R0 + i * PASO) + "px;width:" + ANCHO + "px;height:56px;" +
      "border-bottom:2px solid var(--filo)" + (A.ya ? "" : ";clip-path:inset(0 100% 0 0)"));
    var hs = String(horas[i].hora);
    var css = "position:absolute;left:0;top:6px;font:700 40px/1 'JetBrains Mono',monospace;white-space:nowrap;";
    var apagada = A.ya && i < n - 1;
    var hA = div(fila, css + "color:var(--acento);opacity:" + (apagada ? 0 : 1), hs);
    var hB = div(fila, css + "color:var(--papel2);opacity:" + (apagada ? 1 : 0), hs);
    div(fila, "position:absolute;left:" + (XT - 30) + "px;top:6px;font:700 40px/1 'JetBrains Mono',monospace;color:var(--gris)", "·");
    var txt = String(horas[i].texto || "");
    var f = Math.max(34, Math.min(40, Math.floor((ANCHO - XT) / (Math.max(1, txt.length) * 0.43))));
    div(fila, "position:absolute;left:" + XT + "px;top:" + (6 + Math.round((40 - f) * 0.8)) + "px;width:" + (ANCHO - XT) +
      "px;overflow:hidden;white-space:nowrap;font:800 " + f + "px/1 'Archivo',sans-serif;font-stretch:62%;" +
      "text-transform:uppercase;letter-spacing:.01em;color:var(--papel)", txt);
    filas.push({fila: fila, hA: hA, hB: hB});
  }
  if (A.ya || !n) return;

  // ── tiempos: lo que dice la voz (A.t.horaN) o escalonado desde t0 ──
  var Tt = [];
  for (i = 0; i < n; i++) {
    var ti = (typeof T["hora" + (i + 1)] === "number") ? T["hora" + (i + 1)] : (i === 0 ? t0 + 0.35 : Tt[i - 1] + 2.4);
    Tt.push(i === 0 ? Math.max(ti, t0 + 0.2) : Math.max(ti, Tt[i - 1] + 0.8));
  }
  var base = {lazy: false, force3D: false};
  function con(o, extra) { var r = {}, q; for (q in base) r[q] = base[q]; for (q in extra) r[q] = extra[q]; for (q in o) r[q] = o[q]; return r; }
  // el renglón se escribe de izquierda a derecha (como una tinta), sin transparencias encima de nada
  function escribir(i, en) {
    tl.fromTo(filas[i].fila, {clipPath: "inset(0 100% 0 0)"},
      con({clipPath: "inset(0 0% 0 0)"}, {duration: 0.5, ease: "power1.out"}), en);
  }
  escribir(0, Tt[0]);
  for (i = 1; i < n; i++) {
    var d = M[i] - M[i - 1];
    var dur = Math.min(2.2, 0.7 + d / 90);
    if (i + 1 < n) dur = Math.min(dur, Math.max(0.5, Tt[i + 1] - Tt[i] - 0.25));
    var mov = {duration: dur, ease: "power2.inOut", immediateRender: false};
    tl.fromTo(agMin, {rotation: rotMin(M[i - 1])}, con({rotation: rotMin(M[i])}, mov), Tt[i]);
    tl.fromTo(agHora, {rotation: rotHora(M[i - 1])}, con({rotation: rotHora(M[i])}, mov), Tt[i]);
    // la hora anterior se apaga cuando entra la nueva (un solo acento en los renglones: la que se dice)
    var apaga = {duration: 0.3, ease: "none", immediateRender: false};
    tl.fromTo(filas[i - 1].hA, {opacity: 1}, con({opacity: 0}, apaga), Tt[i] + 0.2);
    tl.fromTo(filas[i - 1].hB, {opacity: 0}, con({opacity: 1}, apaga), Tt[i] + 0.2);
    escribir(i, Tt[i] + 0.2);
  }
};
