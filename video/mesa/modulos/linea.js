// video/mesa/modulos/linea.js — módulo de la mesa (clase grafica): la línea que se dibuja con la voz.
// Una tarjeta oscura con sus ejes y líneas guía; la línea avanza de izquierda a derecha (con la punta del trazo), se
// detiene en el año de la marca hasta que la voz la nombra (línea punteada + etiqueta de papel) y llega al final cuando
// la voz dice la cifra que resume: ahí queda el punto y la cifra en grande.
//
// Contrato (referencias/roles/mesa-constructor.md): MESA_MODULOS["linea"] = function (el, datos, A) { … }
//   datos.serie [{anio, valor}] en orden · unidad · marca_anio · marca_texto · final · desde_cero
//   A.t.marca / A.t.final: los segundos de `marca_dice` / `final_dice` (si el plano los trae)
// La escala sale de los datos: de 0 (o del mínimo, con el corte del eje marcado) al máximo. Sin cifras inventadas: en
// el eje solo van los años de la serie; la única cifra es `final`, que trae el plano con su respaldo.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["linea"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0, T = A.t || {};
  var W = A.w || 760, H = A.h || 520;

  function caja(css, txt) {
    var d = document.createElement("div");
    d.style.cssText = "position:absolute;" + css;
    if (txt != null) d.textContent = txt;
    el.appendChild(d);
    return d;
  }
  function num(v) {
    if (v === null || v === undefined || v === "" || typeof v === "boolean") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function px(n) { return Math.round(n * 10) / 10 + "px"; }

  // ---- la tarjeta (propia: fondo «ninguno») ----
  caja("left:0;top:0;width:" + W + "px;height:" + H + "px;box-sizing:border-box;background:var(--mesa2);" +
    "border:2px solid var(--filo);border-radius:16px;box-shadow:0 26px 52px rgba(0,0,0,.55),0 4px 10px rgba(0,0,0,.35)");
  if (datos.unidad) {
    caja("left:36px;top:30px;max-width:" + px(W * 0.5) + ";font:700 34px/1.04 'Archivo',sans-serif;font-stretch:62%;" +
      "text-transform:uppercase;letter-spacing:.03em;color:var(--papel2)", String(datos.unidad));
  }

  // ---- los datos ----
  var serie = [];
  (Array.isArray(datos.serie) ? datos.serie : []).forEach(function (p) {
    if (!p) return;
    var a = num(p.anio), v = num(p.valor);
    if (a !== null && v !== null) serie.push({a: a, v: v, etiqueta: String(p.anio)});
  });
  if (serie.length < 2) return;
  var n = serie.length, a0 = serie[0].a, a1 = serie[n - 1].a;
  var vmin = serie[0].v, vmax = serie[0].v;
  serie.forEach(function (p) { vmin = Math.min(vmin, p.v); vmax = Math.max(vmax, p.v); });
  var desdeCero = datos.desde_cero !== false;
  var lo = desdeCero ? Math.min(0, vmin) : vmin, hi = vmax;
  if (!desdeCero) lo -= (hi - lo) * 0.1;
  if (hi <= lo) hi = lo + 1;

  // el área de la gráfica
  var PL = 72, PR = W - 64, PT = 170, PB = H - 100;
  function X(a) { return a1 === a0 ? (PL + PR) / 2 : PL + (a - a0) / (a1 - a0) * (PR - PL); }
  function Y(v) { return PB - (v - lo) / (hi - lo) * (PB - PT); }

  // líneas guía (sin cifras: solo la proporción)
  [0.25, 0.5, 0.75, 1].forEach(function (f) {
    caja("left:" + PL + "px;top:" + px(PB - f * (PB - PT)) + ";width:" + (PR - PL + 26) + "px;height:0;" +
      "border-top:2px dashed var(--filo)");
  });
  // ejes
  caja("left:" + (PL - 2) + "px;top:" + (PT - 22) + "px;width:0;height:" + (PB - PT + 22) + "px;border-left:3px solid var(--gris)");
  caja("left:" + (PL - 2) + "px;top:" + (PB - 1) + "px;width:" + (PR - PL + 30) + "px;height:0;border-top:3px solid var(--gris)");
  if (!desdeCero) {
    // el eje no empieza en cero: su corte, a la vista
    caja("left:" + (PL - 9) + "px;top:" + (PB - 30) + "px;width:18px;height:10px;background:var(--mesa2)");
    caja("left:" + (PL - 12) + "px;top:" + (PB - 31) + "px;width:22px;height:0;border-top:3px solid var(--gris);transform:rotate(-24deg)");
    caja("left:" + (PL - 12) + "px;top:" + (PB - 21) + "px;width:22px;height:0;border-top:3px solid var(--gris);transform:rotate(-24deg)");
  }
  // marcas de cada año en el eje
  serie.forEach(function (p) {
    caja("left:" + px(X(p.a) - 1.5) + ";top:" + (PB + 2) + "px;width:3px;height:10px;background:var(--gris)");
  });
  function anio(x, txt, color) {
    return caja("left:" + px(x - 70) + ";top:" + (PB + 18) + "px;width:140px;text-align:center;" +
      "font:600 34px/1 'JetBrains Mono',monospace;color:" + color, txt);
  }
  anio(X(a0), serie[0].etiqueta, "var(--papel2)");
  anio(X(a1), serie[n - 1].etiqueta, "var(--papel2)");

  // ---- el trazo: puntos, con el de la marca intercalado ----
  var pts = serie.map(function (p) { return {x: X(p.a), y: Y(p.v)}; });
  var mA = num(datos.marca_anio);
  var hayMarca = mA !== null && a1 > a0 && mA >= a0 && mA <= a1;
  var w = pts.slice(), iM = -1, pm = null;
  if (hayMarca) {
    for (var i = 0; i < n - 1; i++) {
      if (mA >= serie[i].a && mA <= serie[i + 1].a) {
        var f = (mA - serie[i].a) / (serie[i + 1].a - serie[i].a || 1);
        pm = {x: X(mA), y: pts[i].y + f * (pts[i + 1].y - pts[i].y)};
        if (f <= 0.001) iM = i;
        else if (f >= 0.999) iM = i + 1;
        else { w.splice(i + 1, 0, pm); iM = i + 1; }
        break;
      }
    }
    if (iM < 0) hayMarca = false;
  }
  var SW = 10, segs = [], L1 = 0, L2 = 0;
  for (var j = 0; j < w.length - 1; j++) {
    var p = w[j], q = w[j + 1], dx = q.x - p.x, dy = q.y - p.y, len = Math.sqrt(dx * dx + dy * dy);
    var fase = (hayMarca && j >= iM) ? 2 : 1;
    if (fase === 1) L1 += len; else L2 += len;
    var s = caja("left:" + px(p.x - SW / 2) + ";top:" + px(p.y - SW / 2) + ";width:" + px(len + SW) + ";height:" + SW + "px;" +
      "border-radius:" + (SW / 2) + "px;background:var(--acento);box-shadow:0 3px 8px rgba(0,0,0,.35);" +
      "transform-origin:" + (SW / 2) + "px " + (SW / 2) + "px;transform:rotate(" + (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(3) + "deg)");
    segs.push({el: s, p: p, q: q, len: len, fase: fase});
  }

  // ---- la marca: punteada, sombra de «desde aquí», etiqueta de papel ----
  var mLinea = null, mSombra = null, mTag = null, mAnio = null;
  if (hayMarca) {
    var xm = pm.x;
    mSombra = caja("left:" + px(xm) + ";top:" + (PT - 22) + "px;width:" + px(PR + 28 - xm) + ";height:" + (PB - PT + 22) + "px;" +
      "background:var(--papel);opacity:.06");
    mLinea = caja("left:" + px(xm - 1.5) + ";top:" + (PT - 22) + "px;width:0;height:" + (PB - PT + 22) + "px;" +
      "border-left:3px dashed var(--papel)");
    if (Math.abs(xm - X(a0)) >= 120 && Math.abs(X(a1) - xm) >= 120) mAnio = anio(xm, String(datos.marca_anio), "var(--papel)");
    if (datos.marca_texto) {
      // la etiqueta va del lado donde la línea queda más baja (más aire arriba)
      var topIzq = PB, topDer = PB;
      w.forEach(function (pt, k) { if (k <= iM) topIzq = Math.min(topIzq, pt.y); if (k >= iM) topDer = Math.min(topDer, pt.y); });
      var aireIzq = xm - PL - 34, aireDer = PR + 20 - xm - 34;
      var izq = topIzq >= topDer;
      if (izq && aireIzq < 150 && aireDer > aireIzq) izq = false;
      if (!izq && aireDer < 150 && aireIzq > aireDer) izq = true;
      mTag = caja((izq ? "right:" + px(W - xm + 18) : "left:" + px(xm + 18)) + ";top:" + (PT - 12) + "px;" +
        "max-width:" + px(Math.max(140, izq ? aireIzq : aireDer)) + ";box-sizing:border-box;padding:9px 16px 7px;" +
        "background:var(--papel);color:var(--tinta);border-radius:3px;box-shadow:0 10px 18px rgba(0,0,0,.45);" +
        "font:800 38px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;letter-spacing:.02em;" +
        "transform:rotate(-2deg);transform-origin:" + (izq ? "100% 50%" : "0 50%"), String(datos.marca_texto));
      // la cinta que la sostiene y la punta hacia la línea
      var cinta = document.createElement("div");
      cinta.style.cssText = "position:absolute;left:50%;top:-11px;width:58px;height:20px;margin-left:-29px;" +
        "background:var(--papel2);opacity:.85;transform:rotate(5deg);box-shadow:0 2px 4px rgba(0,0,0,.25)";
      mTag.appendChild(cinta);
      var punta = document.createElement("div");
      punta.style.cssText = "position:absolute;top:50%;width:14px;height:14px;margin-top:-7px;background:var(--papel);" +
        "transform:rotate(45deg);" + (izq ? "right:-6px" : "left:-6px");
      mTag.appendChild(punta);
    }
  }

  // ---- el final: el punto (punta del trazo) y la cifra ----
  var ini = w[0], fin = w[w.length - 1];
  var D = 22;
  var punto = caja("left:" + px((A.ya ? fin.x : ini.x) - D / 2) + ";top:" + px((A.ya ? fin.y : ini.y) - D / 2) + ";" +
    "width:" + D + "px;height:" + D + "px;box-sizing:border-box;border-radius:50%;background:var(--acento);" +
    "border:4px solid var(--mesa2);box-shadow:0 4px 10px rgba(0,0,0,.5)" + (A.ya ? ";transform:scale(1.4)" : ""));
  var onda = caja("left:" + px(fin.x - 16) + ";top:" + px(fin.y - 16) + ";width:32px;height:32px;box-sizing:border-box;" +
    "border-radius:50%;border:3px solid var(--acento);opacity:0");
  var cifra = datos.final ? caja("right:36px;top:16px;font:800 124px/.86 'Archivo',sans-serif;font-stretch:62%;" +
    "white-space:nowrap;color:var(--acento);text-shadow:0 6px 18px rgba(0,0,0,.45)", String(datos.final)) : null;

  if (A.ya) return;

  // ---- tiempos: la voz manda; si no los trae, escalonados desde t0 ----
  var s1 = t0 + 0.2, DUR = 2.5, L = L1 + L2 || 1;
  var tM = T.marca != null ? Math.max(T.marca, t0 + 0.3) : null;
  var tF = T.final != null ? Math.max(T.final, t0 + 0.6) : null;
  var f1s, f1e, f2s, f2e, tm = null;
  if (hayMarca) {
    var d1 = DUR * L1 / L, d2 = DUR * L2 / L;
    f1s = s1; f1e = s1 + d1;
    if (tM !== null) { tm = tM; if (tm < f1e) f1e = Math.max(s1 + Math.min(d1, 0.5), tm); }
    else tm = f1e;
    f2s = Math.max(f1e, tm + 0.35);
    if (tF !== null) { f2e = Math.max(tF, f2s + Math.min(d2, 0.6)); f2s = Math.max(f2s, f2e - Math.max(d2, 0.6)); }
    else f2e = f2s + d2;
  } else {
    if (tF !== null) { f1e = Math.max(tF, s1 + 0.8); f1s = Math.max(s1, f1e - DUR); }
    else { f1s = s1; f1e = s1 + DUR; }
  }
  var tFin = hayMarca ? f2e : f1e;

  // el trazo: cada tramo se alarga a velocidad constante; la punta lo acompaña
  tl.fromTo(punto, {opacity: 0}, {opacity: 1, duration: 0.15, ease: "none"}, f1s);
  var cuenta = {1: 0, 2: 0}, primero = true;
  segs.forEach(function (sg) {
    var Lf = sg.fase === 1 ? L1 : L2;
    var fs = sg.fase === 1 ? f1s : f2s, fe = sg.fase === 1 ? f1e : f2e;
    var dur = Lf > 0 ? (fe - fs) * sg.len / Lf : 0;
    var en = fs + (Lf > 0 ? (fe - fs) * cuenta[sg.fase] / Lf : 0);
    cuenta[sg.fase] += sg.len;
    tl.fromTo(sg.el, {width: 0}, {width: sg.len + SW, duration: dur, ease: "none"}, en);
    tl.fromTo(punto, {x: sg.p.x - ini.x, y: sg.p.y - ini.y},
      {x: sg.q.x - ini.x, y: sg.q.y - ini.y, duration: dur, ease: "none", immediateRender: primero}, en);
    primero = false;
  });

  // la marca: la punteada sube, la sombra de «desde aquí», la etiqueta se pega
  if (hayMarca) {
    tl.fromTo(mLinea, {clipPath: "inset(100% 0% 0% 0%)"}, {clipPath: "inset(0% 0% 0% 0%)", duration: 0.4, ease: "power2.out"}, tm);
    tl.fromTo(mSombra, {opacity: 0}, {opacity: 0.06, duration: 0.4, ease: "none"}, tm + 0.1);
    if (mAnio) tl.fromTo(mAnio, {opacity: 0}, {opacity: 1, duration: 0.25, ease: "none"}, tm);
    if (mTag) tl.fromTo(mTag, {opacity: 0, y: -18, rotation: -8}, {opacity: 1, y: 0, rotation: -2, duration: 0.4, ease: "back.out(1.7)"}, tm + 0.12);
  }

  // el final: el punto crece, una sola onda que se apaga, la cifra entra
  tl.fromTo(punto, {scale: 1}, {scale: 1.4, duration: 0.3, ease: "back.out(2)"}, tFin);
  tl.fromTo(onda, {opacity: 0, scale: 0.6}, {opacity: 0.9, scale: 1, duration: 0.08, ease: "none"}, tFin);
  tl.fromTo(onda, {opacity: 0.9, scale: 1}, {opacity: 0, scale: 2.6, duration: 0.65, ease: "power2.out", immediateRender: false}, tFin + 0.08);
  if (cifra) tl.fromTo(cifra, {opacity: 0, y: 20}, {opacity: 1, y: 0, duration: 0.35, ease: "power3.out"}, tFin - 0.05);
};
