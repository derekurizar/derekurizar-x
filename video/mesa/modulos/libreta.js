// video/mesa/modulos/libreta.js — módulo de la mesa (clase objeto): una libreta de campo pequeña (ilustración: la letra
// es un trazo a mano ilegible, sin texto real) cae cerrada sobre la mesa, la tapa se abre con la voz y, mientras la voz
// habla, el bolígrafo llena renglón por renglón la página derecha; la izquierda ya trae notas viejas en sepia. Con
// `escrita: true` (callback) entra abierta y llena. Contrato: referencias/roles/mesa-constructor.md.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["libreta"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0, T = A.t || {};
  var SVG = "http://www.w3.org/2000/svg";
  function mk(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    padre.appendChild(d);
    return d;
  }
  function sv(padre, tag, at) {
    var n = document.createElementNS(SVG, tag);
    for (var k in at) n.setAttribute(k, at[k]);
    padre.appendChild(n);
    return n;
  }
  // azar con semilla (puro: el mismo trazo en cada cuadro)
  function azar(s) {
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var r = Math.imul(s ^ (s >>> 15), 1 | s);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  // un renglón de letra chiquita a mano: palabras de jorobas, alguna alta, alguna con cola
  function renglon(x0, y, w, semilla) {
    var r = azar(semilla), d = "", x = x0, fin = x0 + w;
    while (x < fin - 10) {
      var fp = Math.min(x + 16 + r() * 42, fin);
      d += "M" + x.toFixed(1) + " " + y;
      while (x < fp) {
        var s = 3.6 + r() * 3.4, h = 3 + r() * 4, q = r();
        if (q < 0.13) h = 10 + r() * 3;          // letra alta (l, d, t)
        else if (q < 0.22) h = -(7 + r() * 3);   // letra con cola (g, p, y)
        d += " q" + (s / 2).toFixed(1) + " " + (-h).toFixed(1) + " " + s.toFixed(1) + " 0";
        x += s;
      }
      x += 7 + r() * 5;
    }
    return d;
  }

  var N = Math.max(4, Math.min(12, Math.round(Number(datos.renglones) || 9)));
  var escrita = datos.escrita === true;
  var PW = 290, PH = 430, Y0 = 74, DY = 29;   // página, primer renglón y paso

  // la libreta: dos mitades sobre su tapa de cartón; la tapa delantera cubre la derecha mientras está cerrada
  var lib = mk(el, "position:absolute;left:44px;top:26px;width:" + (2 * PW + 20) + "px;height:" + (PH + 16) + "px;" +
    "transform-origin:50% 50%");
  // mitad izquierda (se despliega al abrir)
  var izq = mk(lib, "position:absolute;left:0;top:0;width:" + (PW + 10) + "px;height:" + (PH + 16) + "px;" +
    "transform-origin:100% 50%");
  mk(izq, "position:absolute;inset:0;border-radius:12px 2px 2px 12px;background:linear-gradient(90deg,var(--cafe),var(--sepia));" +
    "box-shadow:0 22px 40px rgba(0,0,0,.55)");
  var pi = mk(izq, "position:absolute;left:10px;top:8px;width:" + PW + "px;height:" + PH + "px;border-radius:4px 0 0 4px;" +
    "background:linear-gradient(90deg,var(--papel2) 0,var(--papel) 70%,rgba(0,0,0,.14) 100%),var(--papel);overflow:hidden");
  // mitad derecha (fija)
  var der = mk(lib, "position:absolute;left:" + (PW + 10) + "px;top:0;width:" + (PW + 10) + "px;height:" + (PH + 16) + "px");
  mk(der, "position:absolute;inset:0;border-radius:2px 12px 12px 2px;background:linear-gradient(90deg,var(--sepia),var(--cafe));" +
    "box-shadow:0 22px 40px rgba(0,0,0,.55)");
  var pd = mk(der, "position:absolute;left:0;top:8px;width:" + PW + "px;height:" + PH + "px;border-radius:0 4px 4px 0;" +
    "background:linear-gradient(90deg,rgba(0,0,0,.16) 0,var(--papel) 12%,var(--papel) 100%);overflow:hidden");
  // canto de hojas abajo (grosor)
  mk(der, "position:absolute;left:0;bottom:3px;width:" + (PW - 4) + "px;height:4px;background:repeating-linear-gradient(0deg,var(--papel2) 0 1px,var(--sepia2) 1px 2px)");
  mk(izq, "position:absolute;right:0;bottom:3px;width:" + (PW - 4) + "px;height:4px;background:repeating-linear-gradient(0deg,var(--papel2) 0 1px,var(--sepia2) 1px 2px)");

  // renglones impresos y margen en las dos páginas; las notas viejas a la izquierda (sepia)
  function pauta(pag, izqda) {
    var s = sv(pag, "svg", {width: PW, height: PH, viewBox: "0 0 " + PW + " " + PH,
      style: "position:absolute;left:0;top:0;overflow:visible"});
    for (var i = 0; i < 13; i++) {
      var y = Y0 + i * DY;
      sv(s, "line", {x1: 14, y1: y + 3, x2: PW - 14, y2: y + 3, stroke: "var(--sepia2)", "stroke-width": 1, opacity: 0.55});
    }
    var mx = izqda ? PW - 34 : 34;
    sv(s, "line", {x1: mx, y1: 20, x2: mx, y2: PH - 16, stroke: "var(--sepia)", "stroke-width": 1.2, opacity: 0.45});
    return s;
  }
  var sIzq = pauta(pi, true), sDer = pauta(pd, false);
  var viejas = [];
  for (var v = 0; v < 12; v++) {
    var wv = v === 0 ? 120 : (v === 6 ? 150 : 200 + (v * 37) % 46);
    viejas.push(sv(sIzq, "path", {d: renglon(v === 0 ? 40 : 22, Y0 + v * DY, wv, 101 + v), fill: "none",
      stroke: "var(--sepia)", "stroke-width": 1.5, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0.85}));
  }
  // una marca vieja en el margen: un círculo a mano
  sv(sIzq, "ellipse", {cx: PW - 18, cy: Y0 + 6 * DY - 3, rx: 11, ry: 8, fill: "none", stroke: "var(--sepia)",
    "stroke-width": 1.4, opacity: 0.8, transform: "rotate(-12 " + (PW - 18) + " " + (Y0 + 6 * DY - 3) + ")"});
  // los renglones nuevos de la derecha (tinta)
  var filas = [];
  for (var i = 0; i < N; i++) {
    var x0 = i === 0 ? 70 : 46, w = i === 0 ? 120 : (i === N - 1 ? 110 : 196 + (i * 29) % 34);
    var p = sv(sDer, "path", {d: renglon(x0, Y0 + i * DY, w, 7 + i * 13), fill: "none", stroke: "var(--tinta)",
      "stroke-width": 1.7, "stroke-linecap": "round", "stroke-linejoin": "round", pathLength: 1,
      style: "stroke-dasharray:1 1;stroke-dashoffset:" + (escrita || A.ya ? 0 : 1)});
    filas.push({p: p, x0: x0, w: w, y: Y0 + i * DY});
  }
  // cinta separadora que asoma abajo
  mk(der, "position:absolute;left:" + (PW - 70) + "px;bottom:-30px;width:12px;height:42px;background:var(--sepia2);" +
    "clip-path:polygon(0 0,100% 0,100% 100%,50% 78%,0 100%);z-index:-1");

  // la tapa delantera (cartón con elástico) sobre la mitad derecha
  var tapa = mk(lib, "position:absolute;left:" + (PW + 10) + "px;top:0;width:" + (PW + 10) + "px;height:" + (PH + 16) + "px;" +
    "border-radius:2px 12px 12px 2px;transform-origin:0 50%;" +
    "background:repeating-linear-gradient(115deg,rgba(0,0,0,0) 0 5px,rgba(0,0,0,.05) 5px 6px),linear-gradient(90deg,var(--sepia),var(--cafe) 18%,var(--cafe));" +
    "box-shadow:0 22px 40px rgba(0,0,0,.6),inset 0 0 0 2px rgba(0,0,0,.18)");
  mk(tapa, "position:absolute;left:8px;top:0;width:3px;height:100%;background:rgba(0,0,0,.25)");
  var et = mk(tapa, "position:absolute;left:60px;top:110px;width:170px;height:96px;border-radius:4px;background:var(--papel2);" +
    "box-shadow:0 2px 4px rgba(0,0,0,.3)");
  mk(et, "position:absolute;left:16px;right:16px;top:36px;height:2px;background:var(--sepia2)");
  mk(et, "position:absolute;left:16px;right:16px;top:64px;height:2px;background:var(--sepia2)");
  mk(tapa, "position:absolute;right:36px;top:-2px;width:12px;height:" + (PH + 20) + "px;background:linear-gradient(90deg,var(--tinta),var(--mesa2),var(--tinta));" +
    "box-shadow:2px 0 3px rgba(0,0,0,.35)");

  // el bolígrafo: la punta en (bx, by) de la libreta; el cuerpo sube a la derecha
  var REPx = 2 * PW + 6, REPy = 392;
  var boli = mk(lib, "position:absolute;left:0;top:0;width:0;height:0");
  var cuerpo = mk(boli, "position:absolute;left:0;top:-9px;width:250px;height:18px;transform-origin:0 50%;transform:rotate(-68deg)");
  mk(cuerpo, "position:absolute;left:0;top:6px;width:0;height:0;border-top:3px solid rgba(0,0,0,0);border-bottom:3px solid rgba(0,0,0,0);" +
    "border-right:14px solid var(--gris)");
  mk(cuerpo, "position:absolute;left:12px;top:2px;width:26px;height:14px;border-radius:3px 0 0 3px;" +
    "background:linear-gradient(180deg,var(--mesa2),var(--tinta))");
  mk(cuerpo, "position:absolute;left:38px;top:0;width:200px;height:18px;border-radius:2px 8px 8px 2px;" +
    "background:linear-gradient(180deg,var(--papel) 0,var(--papel2) 45%,var(--gris) 100%);box-shadow:0 10px 14px rgba(0,0,0,.45)");
  mk(cuerpo, "position:absolute;left:180px;top:-5px;width:58px;height:7px;border-radius:3px;background:var(--acento);" +
    "box-shadow:0 2px 3px rgba(0,0,0,.35)");
  mk(cuerpo, "position:absolute;left:176px;top:0;width:62px;height:18px;border-radius:2px 8px 8px 2px;background:var(--acento)");

  // la etiqueta de papel con el rótulo y la marca de ilustración
  var rot = datos.rotulo ? String(datos.rotulo) : "";
  var marca = datos.marca ? String(datos.marca) : "Ilustración";
  var lab = mk(el, "position:absolute;left:" + (rot ? 60 : 440) + "px;top:512px;padding:12px 20px 12px;background:var(--papel);" +
    "border-radius:3px;box-shadow:0 10px 22px rgba(0,0,0,.5);transform:rotate(-1.5deg);white-space:nowrap");
  if (rot) mk(lab, "font:800 42px/1 'Archivo',sans-serif;font-stretch:62%;letter-spacing:.04em;text-transform:uppercase;" +
    "color:var(--tinta)", rot);
  mk(lab, "margin-top:" + (rot ? 8 : 0) + "px;font:600 17px/1 'JetBrains Mono',monospace;letter-spacing:.14em;" +
    "text-transform:uppercase;color:var(--sepia)", marca);

  if (A.ya || escrita) {
    tl.set(tapa, {scaleX: 0, opacity: 0}, 0);
    tl.set(izq, {scaleX: 1}, 0);
    tl.set(boli, {x: REPx, y: REPy}, 0);
    if (A.ya) { tl.set(lib, {rotation: -1.5}, 0); return; }
    tl.fromTo(lib, {x: 140, y: -240, rotation: 10, opacity: 0},
      {x: 0, y: 0, rotation: -1.5, opacity: 1, duration: 0.6, ease: "power3.out"}, t0);
    tl.fromTo(lab, {opacity: 0, y: 30}, {opacity: 1, y: 0, duration: 0.4, ease: "power2.out"}, t0 + 0.3);
    return;
  }
  // cae cerrada, desde arriba a la derecha, y se asienta
  tl.fromTo(lib, {x: 120, y: -260, rotation: 12, opacity: 0},
    {x: 0, y: 0, rotation: -1.5, opacity: 1, duration: 0.6, ease: "power3.out"}, t0);
  tl.fromTo(lab, {opacity: 0, y: 30}, {opacity: 1, y: 0, duration: 0.4, ease: "power2.out"}, t0 + 0.3);
  tl.fromTo(boli, {x: REPx, y: REPy}, {x: REPx, y: REPy, duration: 0.01}, t0);
  // se abre: la tapa se pliega hacia el lomo y la mitad izquierda se despliega
  var ta = T.abre !== undefined ? Math.max(T.abre, t0 + 0.6) : t0 + 0.7;
  tl.fromTo(tapa, {scaleX: 1, opacity: 1}, {scaleX: 0, duration: 0.28, ease: "power2.in"}, ta);
  tl.set(tapa, {opacity: 0}, ta + 0.28);
  tl.fromTo(izq, {scaleX: 0}, {scaleX: 1, duration: 0.32, ease: "power2.out"}, ta + 0.28);
  // escribe: el bolígrafo recorre cada renglón mientras la tinta avanza
  var te = T.escribe !== undefined ? Math.max(T.escribe, ta + 0.7) : ta + 0.8;
  var tf = T.fin !== undefined ? Math.max(T.fin, te + 1.2) : te + 3.2;
  var paso = (tf - te) / N, lleva = Math.min(0.12, paso * 0.2);
  var ox = PW + 10, oy = 8;   // de la página derecha a la libreta
  for (var k = 0; k < N; k++) {
    var f = filas[k], tk = te + k * paso;
    tl.to(boli, {x: ox + f.x0, y: oy + f.y, duration: lleva, ease: "power1.inOut"}, tk);
    tl.fromTo(f.p, {strokeDashoffset: 1}, {strokeDashoffset: 0, duration: paso - lleva, ease: "none"}, tk + lleva);
    tl.to(boli, {x: ox + f.x0 + f.w, duration: paso - lleva, ease: "none"}, tk + lleva);
  }
  // el bolígrafo vuelve a su sitio y todo queda quieto
  tl.to(boli, {x: REPx, y: REPy, duration: 0.4, ease: "power2.out"}, tf);
};
