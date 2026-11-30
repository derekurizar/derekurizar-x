// video/mesa/modulos/miniplaza.js — MINIATURA 3D de la mesa (3c): la plaza de un pueblo que se arma. Caen las casas de
// teja una a una alrededor, luego la iglesia con sus cúpulas, la municipalidad con sus portales, la fuente, el kiosco y
// los árboles; cuando la voz nombra uno (`enciende` + `enciende_dice`), solo ese pasa al acento. Ilustración, nunca la
// réplica de una plaza real. Contrato: referencias/roles/mesa-constructor.md § Miniaturas 3D.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["miniplaza"] = function (el, datos, A) {
  var W = A.w, H = A.h, T = A.t || {};
  var QUE = {iglesia: 1, fuente: 1, casa: 1, kiosco: 1, municipalidad: 1};
  var cual = QUE[datos.enciende] ? datos.enciende : "";
  var F = 10.6, MIRA = 0.9;
  var tEnc = T.enciende !== undefined ? Math.max(T.enciende - A.t0, 2.9) : 3.0;   // segundos desde que aterriza

  // proyección de un punto del mundo (ya quieto, sin giro) al píxel de la pieza: la cámara isométrica del runtime
  function P(x, y, z) {
    var k = H / F;
    return [W / 2 + (x - z) / Math.SQRT2 * k, H / 2 - ((-x + 2 * (y - MIRA) - z) / Math.sqrt(6)) * k];
  }

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: 12,
    armar: function (u) {
      var acc = function (nombre, si) { return si ? u.mat(nombre, {unico: true}) : u.mat(nombre); };
      var luz = [];   // los materiales que se encienden
      u.base(8, 8);
      // la plaza: losa de piedra con su bordillo
      var plaza = u.grupo();
      u.add(u.caja(4.6, 0.06, 4.6, "canto"), 0.3, 0, 0.3, plaza);
      u.add(u.caja(4.3, 0.08, 4.3, "piedra"), 0.3, 0, 0.3, plaza);
      // caminos en cruz
      u.add(u.caja(4.3, 0.09, 0.5, "base"), 0.3, 0, 0.3, plaza);
      u.add(u.caja(0.5, 0.09, 4.3, "base"), 0.3, 0, 0.3, plaza);

      // las casas de teja alrededor (izquierda, frente, derecha); la del frente al centro es «la casa»
      var colores = ["pared", "azul", "amarillo", "pared", "rosa", "ocre", "pared", "azul", "rosa", "amarillo", "pared", "ocre"];
      var sitios = [[-3.3, -0.9], [-3.3, 0.5], [-3.3, 1.9], [-3.25, 3.3], [-1.85, 3.3], [-0.45, 3.3], [0.95, 3.3], [2.35, 3.3],
                    [3.3, 1.9], [3.3, 0.5], [3.3, -0.9], [3.3, -2.3]];
      var casas = sitios.map(function (s, i) {
        var esa = i === 5;
        var pared = esa ? u.mat(colores[i], {unico: true}) : colores[i];
        if (esa && cual === "casa") luz.push(pared);
        var w = 1.15 + u.rnd(i + 3) * 0.2, h = 0.85 + u.rnd(i + 9) * 0.25;
        var c = u.casa(w, 1.15, h, pared, i + 1);
        c.rotation.y = (s[0] === -3.3 || s[0] === -3.25) ? Math.PI / 2 + c.rotation.y : (s[0] === 3.3 ? -Math.PI / 2 + c.rotation.y : c.rotation.y + Math.PI);
        return u.add(c, s[0], 0, s[1]);
      });

      // la iglesia, al fondo: nave, dos torres con cúpula, cúpula mayor con linterna, puerta y rosetón
      var ig = u.grupo();
      var mIg = acc("amarillo", true);
      if (cual === "iglesia") luz.push(mIg);
      u.add(u.caja(1.7, 1.7, 2.1, mIg), 0, 0, 0, ig);
      u.add(u.caja(1.8, 0.12, 2.2, "pared"), 0, 1.7, 0, ig);
      [-1, 1].forEach(function (s) {
        u.add(u.caja(0.55, 2.6, 0.55, mIg), s * 0.7, 0, 0.85, ig);
        u.add(u.caja(0.62, 0.1, 0.62, "pared"), s * 0.7, 2.0, 0.85, ig);
        u.add(u.caja(0.14, 0.32, 0.04, "oscuro"), s * 0.7, 2.15, 1.13, ig);
        u.add(u.esfera(0.3, "teja", true), s * 0.7, 2.6, 0.85, ig);
        u.add(u.cil(0.03, 0.3, 4, "oscuro"), s * 0.7, 2.86, 0.85, ig);
      });
      u.add(u.cil(0.5, 0.35, 8, "pared"), 0, 1.82, -0.35, ig);
      u.add(u.esfera(0.55, "teja", true), 0, 2.17, -0.35, ig);
      u.add(u.cil(0.12, 0.3, 6, "pared"), 0, 2.68, -0.35, ig);
      u.add(u.cono(0.15, 0.2, 6, "teja"), 0, 2.98, -0.35, ig);
      u.add(u.caja(0.42, 0.8, 0.05, "madera"), 0, 0, 1.06, ig);
      var ros = u.add(u.cil(0.16, 0.05, 10, "oscuro"), 0, 1.25, 1.06, ig); ros.rotation.x = Math.PI / 2;
      u.add(ig, -2.25, 0, -2.75);

      // la municipalidad: dos niveles, portales abajo, ventanas arriba y su torre del reloj
      var mu = u.grupo();
      var mMu = acc("pared", true);
      if (cual === "municipalidad") luz.push(mMu);
      u.add(u.caja(3.3, 1.5, 1.2, mMu), 0, 0, 0, mu);
      u.add(u.caja(3.4, 0.12, 1.3, "ocre"), 0, 1.5, 0, mu);
      u.add(u.caja(3.3, 0.06, 0.08, "ocre"), 0, 0.72, 0.62, mu);
      for (var j = 0; j < 6; j++) {
        u.add(u.caja(0.32, 0.5, 0.04, "oscuro"), -1.35 + j * 0.54, 0.0, 0.61, mu);
        u.add(u.caja(0.22, 0.3, 0.04, "vidrio"), -1.35 + j * 0.54, 0.95, 0.61, mu);
      }
      u.add(u.caja(0.7, 0.75, 0.7, mMu), 0, 1.62, 0, mu);
      u.add(u.techo(0.7, 0.7, 0.45, "teja"), 0, 2.37, 0, mu);
      var reloj = u.add(u.cil(0.18, 0.04, 12, "papel"), 0, 2.0, 0.36, mu); reloj.rotation.x = Math.PI / 2;
      u.add(mu, 1.65, 0, -3.25);

      // la fuente: taza octogonal con agua, columna y platillo
      var fu = u.grupo();
      var mFu = acc("piedra", true);
      if (cual === "fuente") luz.push(mFu);
      u.add(u.cil(0.72, 0.3, 8, mFu), 0, 0, 0, fu);
      u.add(u.cil(0.6, 0.31, 8, "agua"), 0, 0.01, 0, fu);
      u.add(u.cil(0.11, 0.75, 6, mFu), 0, 0, 0, fu);
      u.add(u.cil(0.32, 0.08, 8, mFu, 0.2), 0, 0.68, 0, fu);
      u.add(u.cil(0.26, 0.05, 8, "agua"), 0, 0.74, 0, fu);
      u.add(fu, -0.55, 0, 1.15);

      // el kiosco: plataforma de ocho lados, columnas y techo de teja
      var ki = u.grupo();
      var mKi = acc("pared", true);
      if (cual === "kiosco") luz.push(mKi);
      u.add(u.cil(0.85, 0.22, 8, "piedra"), 0, 0, 0, ki);
      for (var q = 0; q < 8; q++) {
        var an = q / 8 * Math.PI * 2 + Math.PI / 8;
        u.add(u.cil(0.05, 0.85, 5, mKi), Math.cos(an) * 0.68, 0.22, Math.sin(an) * 0.68, ki);
      }
      u.add(u.cil(0.8, 0.08, 8, mKi), 0, 1.07, 0, ki);
      u.add(u.cono(0.98, 0.55, 8, "teja"), 0, 1.15, 0, ki);
      u.add(u.esfera(0.08, "oscuro"), 0, 1.72, 0, ki);
      u.add(ki, 1.2, 0, -0.4);

      // los árboles de la plaza (conos y copas redondas), uno a uno
      var arbs = [[-1.45, -1.3], [1.95, 1.75], [-1.5, 1.9], [2.0, -1.55], [0.4, 2.1]].map(function (p, i) {
        var a;
        if (i % 2) {
          a = u.grupo();
          u.add(u.cil(0.07, 0.4, 6, "madera"), 0, 0, 0, a);
          u.add(u.esfera(0.38, "verde"), 0, 0.68, 0, a);
        } else a = u.arbol(i + 4);
        return u.add(a, p[0], 0, p[1]);
      });

      return function (t) {
        casas.forEach(function (c, i) { u.cae(c, t, 0.2 + i * 0.075, 2.6, 0.42); });
        u.cae(ig, t, 1.2, 3.2, 0.55);
        u.cae(mu, t, 1.45, 3.0, 0.5);
        u.cae(fu, t, 1.7, 2.4, 0.45);
        u.cae(ki, t, 1.88, 2.4, 0.45);
        arbs.forEach(function (a, i) { u.cae(a, t, 2.05 + i * 0.12, 1.8, 0.4); });
        var k = u.eo(u.seg(t, tEnc, tEnc + 0.35));
        luz.forEach(function (m) { u.enciende(m, "acento", k, 0.22); });
      };
    }
  });

  // ── rótulos (DOM, encima del lienzo) ──
  function div(css, txt) {
    var d = document.createElement("div");
    d.style.cssText = "position:absolute;z-index:2;" + css;
    if (txt != null) d.textContent = txt;
    el.appendChild(d);
    return d;
  }
  var pos = {iglesia: [-2.25, 3.1, -2.75], municipalidad: [1.65, 2.7, -3.25], fuente: [-0.55, 1.0, 1.15],
             kiosco: [1.2, 1.9, -0.4], casa: [-0.45, 1.6, 3.3]};
  var nombres = {iglesia: "La iglesia", municipalidad: "La municipalidad", fuente: "La fuente", kiosco: "El kiosco", casa: "La casa"};
  var piezas = [];
  if (datos.rotulo) {
    var r = div("left:6px;top:4px;max-width:" + Math.round(W * 0.42) + "px;font:800 34px/1 'Archivo',sans-serif;font-stretch:62%;" +
      "text-transform:uppercase;color:var(--papel);text-shadow:0 2px 6px rgba(0,0,0,.6)", datos.rotulo);
    piezas.push([r, 0.5]);
  }
  var ilu = div("left:" + (W - 150) + "px;top:" + (H - 26) + "px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración");
  piezas.push([ilu, 0.5]);
  if (cual) {
    var txt = datos.etiqueta || nombres[cual];
    var p = pos[cual], xy = P(p[0], p[1], p[2]);
    var ancho = Math.round(txt.length * 34 * 0.42) + 24;
    var x = Math.max(4, Math.min(W - ancho - 4, xy[0] - ancho / 2)), y = Math.max(4, xy[1] - 48);
    var et = div("left:" + Math.round(x) + "px;top:" + Math.round(y) + "px;padding:4px 10px;white-space:nowrap;background:var(--mesa);" +
      "border-left:4px solid var(--acento);font:800 34px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;" +
      "color:var(--acento);box-shadow:0 6px 14px rgba(0,0,0,.45)", txt);
    piezas.push([et, tEnc + 0.1]);
  }
  piezas.forEach(function (pz) {
    if (A.ya) { A.tl.set(pz[0], {opacity: 1}, 0); return; }
    A.tl.fromTo(pz[0], {opacity: 0, y: 10}, {opacity: 1, y: 0, duration: 0.3, ease: "power3.out", immediateRender: true}, A.t0 + pz[1]);
  });
};
