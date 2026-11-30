// video/mesa/modulos/minicementera.js — MINIATURA 3D de la mesa (3c): de horno de cal a fábrica de cemento. Cae una finca
// (casa de teja, árboles, piedras de cal) con su horno chico de piedra que humea; cuando la voz dice la fábrica
// (`despues_dice`) se levantan al lado el horno rotatorio inclinado sobre sus pilares, la torre, dos silos y la chimenea,
// y la fábrica entera pasa al acento con su etiqueta. Ilustración genérica, nunca la réplica de una planta real.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas 3D.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minicementera"] = function (el, datos, A) {
  var W = A.w, H = A.h, T = A.t || {};
  var F = 9.6, MIRA = 1.0;
  var tD = T.despues !== undefined ? Math.max(T.despues - A.t0, 2.2) : 3.0;   // segundos desde que aterriza

  function P(x, y, z) {   // punto del mundo (quieto, sin giro) → píxel de la pieza (cámara isométrica del runtime)
    var k = H / F;
    return [W / 2 + (x - z) / Math.SQRT2 * k, H / 2 - ((-x + 2 * (y - MIRA) - z) / Math.sqrt(6)) * k];
  }

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: 12,
    armar: function (u) {
      var mF = u.mat("metal", {unico: true});   // la fábrica: lo único que pasa al acento
      u.base(8.4, 7);

      // ── la finca (a la izquierda): potrero, casa, árboles, piedras y el horno de cal ──
      var finca = u.grupo();
      u.add(u.caja(3.6, 0.05, 3.2, "verde"), -2.1, 0, 1.6, finca);
      u.add(u.caja(0.08, 0.3, 3.0, "madera"), -3.9, 0, 1.6, finca);
      u.add(u.caja(3.4, 0.3, 0.08, "madera"), -2.15, 0, 3.2, finca);
      var casa = u.add(u.casa(1.3, 1.0, 0.85, "pared", 3), -3.0, 0.05, 2.35);
      var arbs = [[-3.5, 0.5], [-1.0, 2.8], [-3.6, 1.2], [-0.5, 1.9]].map(function (p, i) {
        return u.add(u.arbol(i + 5), p[0], 0.05, p[1]);
      });
      var piedras = u.grupo();
      [[0, 0, 0.2], [0.3, 0.1, 0.16], [-0.25, 0.2, 0.15], [0.1, -0.25, 0.13]].forEach(function (s) {
        u.add(u.esfera(s[2], "piedra"), s[0], s[2] * 0.6, s[1], piedras);
      });
      u.add(piedras, -0.6, 0.05, 0.6);
      // el horno de cal: cono truncado de piedra, boca oscura, aro de remate y su humo
      var hc = u.grupo();
      u.add(u.cil(0.62, 1.15, 8, "piedra", 0.42), 0, 0, 0, hc);
      u.add(u.cil(0.47, 0.12, 8, "canto"), 0, 1.15, 0, hc);
      u.add(u.caja(0.36, 0.42, 0.1, "oscuro"), 0.0, 0.0, 0.58, hc);
      u.add(u.caja(0.5, 0.08, 0.14, "canto"), 0.0, 0.42, 0.6, hc);
      u.add(u.caja(0.6, 0.18, 0.4, "madera"), 0.75, 0, 0.3, hc);   // la leña
      u.add(hc, -1.5, 0.05, 0.9);
      var humo1 = [[0, 1.55, 0, 0.26], [0.18, 1.95, -0.12, 0.22], [0.42, 2.3, -0.3, 0.18]].map(function (s) {
        return u.add(u.esfera(s[3], "gris"), -1.5 + s[0], s[1], 0.9 + s[2]);
      });

      // ── la fábrica (a la derecha): horno rotatorio inclinado, torre, dos silos y la chimenea ──
      var kiln = u.grupo();
      [[-1.2, 0.95], [0, 0.82], [1.2, 0.69]].forEach(function (s) {
        u.add(u.caja(0.32, s[1] - 0.25, 0.5, "piedra"), s[0], 0, 0, kiln);
        u.add(u.caja(0.5, 0.08, 0.6, "canto"), s[0], s[1] - 0.3, 0, kiln);
      });
      var tubo = u.grupo(kiln);
      tubo.position.set(0, 0.82, 0); tubo.rotation.z = -0.11;
      var cuerpo = u.cil(0.34, 3.4, 10, mF); cuerpo.geometry.translate(0, -1.7, 0); cuerpo.rotation.z = Math.PI / 2;
      tubo.add(cuerpo);
      [-1.2, 0, 1.2].forEach(function (x) {
        var aro = u.cil(0.41, 0.13, 10, "oscuro"); aro.geometry.translate(0, -0.065, 0); aro.rotation.z = Math.PI / 2;
        aro.position.x = x; tubo.add(aro);
      });
      var boca = u.cil(0.26, 0.06, 10, "oscuro"); boca.geometry.translate(0, -0.03, 0); boca.rotation.z = Math.PI / 2;
      boca.position.x = 1.72; tubo.add(boca);
      u.add(kiln, 1.8, 0, 0.6);
      var torre = u.grupo();
      u.add(u.caja(0.8, 2.1, 0.8, mF), 0, 0, 0, torre);
      u.add(u.caja(0.9, 0.08, 0.9, "oscuro"), 0, 0.7, 0, torre);
      u.add(u.caja(0.9, 0.08, 0.9, "oscuro"), 0, 1.4, 0, torre);
      u.add(u.caja(0.9, 0.12, 0.9, "gris"), 0, 2.1, 0, torre);
      u.add(torre, 0.0, 0, 0.6);
      var silos = [[1.6, -1.6], [2.65, -1.6]].map(function (s) {
        var g = u.grupo();
        u.add(u.cil(0.45, 1.9, 10, mF), 0, 0.5, 0, g);
        u.add(u.cono(0.47, 0.35, 10, "gris"), 0, 2.4, 0, g);
        u.add(u.cono(0.45, 0.5, 10, "gris"), 0, 0.5, 0, g).rotation.x = Math.PI;
        [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]].forEach(function (p) {
          u.add(u.caja(0.07, 0.5, 0.07, "oscuro"), p[0], 0, p[1], g);
        });
        return u.add(g, s[0], 0, s[1]);
      });
      var chim = u.grupo();
      u.add(u.cil(0.24, 3.2, 8, mF, 0.17), 0, 0, 0, chim);
      u.add(u.cil(0.21, 0.14, 8, "oscuro"), 0, 2.75, 0, chim);
      u.add(u.cil(0.3, 0.2, 8, "canto"), 0, 0, 0, chim);
      u.add(chim, 3.45, 0, -0.55);
      var humo2 = [[0, 3.5, 0, 0.3], [0.25, 3.95, -0.2, 0.26], [0.55, 4.3, -0.42, 0.21]].map(function (s) {
        return u.add(u.esfera(s[3], "gris"), 3.45 + s[0], s[1], -0.55 + s[2]);
      });

      return function (t) {
        u.cae(finca, t, 0.1, 1.6, 0.4);
        u.cae(casa, t, 0.3, 2.4, 0.45);
        arbs.forEach(function (a, i) { u.cae(a, t, 0.5 + i * 0.1, 1.8, 0.4); });
        u.cae(piedras, t, 0.85, 1.6, 0.35);
        u.cae(hc, t, 0.7, 2.8, 0.5);
        humo1.forEach(function (h, i) { var k = u.eo(u.seg(t, 1.25 + i * 0.15, 1.6 + i * 0.15)); h.visible = k > 0; h.scale.setScalar(Math.max(0.001, k)); });
        // la fábrica se levanta con la voz
        u.crece(kiln, t, tD, 0.5);
        u.crece(torre, t, tD + 0.08, 0.55);
        silos.forEach(function (s, i) { u.crece(s, t, tD + 0.18 + i * 0.12, 0.55); });
        u.crece(chim, t, tD + 0.4, 0.55);
        humo2.forEach(function (h, i) { var k = u.eo(u.seg(t, tD + 0.9 + i * 0.12, tD + 1.25 + i * 0.12)); h.visible = k > 0; h.scale.setScalar(Math.max(0.001, k)); });
        u.enciende(mF, "acento", u.eo(u.seg(t, tD + 0.75, tD + 1.1)), 0.22);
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
  function etiqueta(txt, p, color, borde, cuando, abajo) {
    var xy = P(p[0], p[1], p[2]);
    if (abajo) xy[1] += 62;
    var ancho = Math.round(txt.length * 34 * 0.42) + 24;
    var x = Math.max(4, Math.min(W - ancho - 4, xy[0] - ancho / 2)), y = Math.max(46, Math.min(H - 80, xy[1] - 48));
    var d = div("left:" + Math.round(x) + "px;top:" + Math.round(y) + "px;padding:4px 10px;white-space:nowrap;background:var(--mesa);" +
      "border-left:4px solid var(" + borde + ");font:800 34px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;" +
      "color:var(" + color + ");box-shadow:0 6px 14px rgba(0,0,0,.45)", txt);
    piezas.push([d, cuando]);
  }
  var piezas = [];
  if (datos.rotulo) {
    var r = div("left:6px;top:4px;max-width:" + Math.round(W * 0.5) + "px;font:800 34px/1 'Archivo',sans-serif;font-stretch:62%;" +
      "text-transform:uppercase;color:var(--papel);text-shadow:0 2px 6px rgba(0,0,0,.6)", datos.rotulo);
    piezas.push([r, 0.5]);
  }
  piezas.push([div("left:" + (W - 150) + "px;top:" + (H - 26) + "px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración"), 0.5]);
  etiqueta(datos.antes || "Horno de cal", [-1.1, 0, 2.2], "--papel", "--sepia", 1.3, true);
  etiqueta(datos.despues || "Fábrica de cemento", [2.4, 3.6, -1.6], "--acento", "--acento", tD + 0.85);
  piezas.forEach(function (pz) {
    if (A.ya) { A.tl.set(pz[0], {opacity: 1}, 0); return; }
    A.tl.fromTo(pz[0], {opacity: 0, y: 10}, {opacity: 1, y: 0, duration: 0.3, ease: "power3.out", immediateRender: true}, A.t0 + pz[1]);
  });
};
