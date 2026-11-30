// video/mesa/modulos/minigaraje.js — MINIATURA 3D de la mesa (3c): una casa de ciudad cuyo garaje se volvió tienda. Cae la
// casa con su banqueta y su calle; la cortina del garaje se enrolla hacia arriba y adentro aparecen los estantes con rollos
// de tela, el mostrador y una tijera de sastre; cuando la voz dice «garaje» (`enciende_dice`), solo el garaje pasa al
// acento con su etiqueta. Ilustración genérica: sin marca ni rótulos en el 3D. Contrato: referencias/roles/mesa-constructor.md.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minigaraje"] = function (el, datos, A) {
  var W = A.w, H = A.h, T = A.t || {};
  var F = 9.8, MIRA = 1.25;
  var tEnc = T.enciende !== undefined ? Math.max(T.enciende - A.t0, 2.8) : 3.0;   // segundos desde que aterriza

  // proyección de un punto del mundo (ya quieto, sin giro) al píxel de la pieza: la cámara isométrica del runtime
  function P(x, y, z) {
    var k = H / F;
    return [W / 2 + (x - z) / Math.SQRT2 * k, H / 2 - ((-x + 2 * (y - MIRA) - z) / Math.sqrt(6)) * k];
  }

  var FZ = 0.6;   // la fachada (cara que mira al frente)
  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: 12,
    armar: function (u) {
      var T3 = u.THREE;
      u.base(7, 6);
      // la banqueta y la calle, al frente
      u.add(u.caja(7, 0.1, 1.0, "piedra"), 0, 0, 1.15);
      u.add(u.caja(7, 0.12, 0.08, "canto"), 0, 0, 1.66);
      u.add(u.caja(7, 0.04, 1.3, "oscuro"), 0, 0, 2.35);
      for (var r = 0; r < 4; r++) u.add(u.caja(0.6, 0.05, 0.08, "amarillo"), -2.7 + r * 1.8, 0, 2.35);

      // ── la casa ──
      var casa = u.grupo();
      var mPared = u.mat("pared");
      u.add(u.caja(2.6, 2.8, 2.8, mPared), -1.3, 0, FZ - 1.4, casa);          // el cuerpo de la izquierda
      u.add(u.caja(2.4, 2.8, 1.7, mPared), 1.2, 0, FZ - 1.1 - 0.85, casa);    // detrás del garaje
      u.add(u.caja(0.2, 2.8, 1.1, mPared), 2.3, 0, FZ - 0.55, casa);          // la jamba derecha
      u.add(u.caja(2.2, 1.1, 1.1, mPared), 1.1, 1.7, FZ - 0.55, casa);        // el dintel y el cuarto de arriba
      // zócalo y cornisa
      u.add(u.caja(5.0, 0.3, 0.06, "ocre"), -0.1, 0, FZ + 0.01, casa);
      u.add(u.caja(5.1, 0.12, 2.9, "ocre"), -0.1, 2.8, FZ - 1.4, casa);
      // el pretil del techo plano
      u.add(u.caja(5.1, 0.25, 0.1, mPared), -0.1, 2.92, FZ + 0.0, casa);
      u.add(u.caja(0.1, 0.25, 2.9, mPared), 2.4, 2.92, FZ - 1.4, casa);
      u.add(u.caja(0.1, 0.25, 2.9, mPared), -2.6, 2.92, FZ - 1.4, casa);
      u.add(u.caja(0.5, 0.35, 0.5, "gris"), -1.6, 2.92, FZ - 1.6, casa);       // tinaco
      // la puerta de la casa con su gradita
      u.add(u.caja(0.6, 1.25, 0.05, "madera"), -1.95, 0.1, FZ + 0.02, casa);
      u.add(u.caja(0.8, 0.1, 0.3, "piedra"), -1.95, 0, FZ + 0.15, casa);
      u.add(u.esfera(0.04, "metal"), -1.75, 0.7, FZ + 0.06, casa);
      // ventanas con su marco: una abajo, tres arriba
      [[-0.8, 0.55, 0.7, 0.7], [-1.95, 1.75, 0.6, 0.65], [-0.8, 1.75, 0.6, 0.65], [1.1, 1.85, 0.9, 0.55]].forEach(function (v) {
        u.add(u.caja(v[2] + 0.12, v[3] + 0.12, 0.04, "ocre"), v[0], v[1] - 0.06, FZ + 0.01, casa);
        u.add(u.caja(v[2], v[3], 0.05, "vidrio"), v[0], v[1], FZ + 0.02, casa);
        u.add(u.caja(0.04, v[3], 0.06, "ocre"), v[0], v[1], FZ + 0.03, casa);
        u.add(u.caja(v[2] + 0.2, 0.06, 0.14, "piedra"), v[0], v[1] - 0.08, FZ + 0.06, casa);
      });

      // ── el garaje: lo que se enciende (fondo y costado de adentro) ──
      var mGar = u.mat("papel", {unico: true});
      u.add(u.caja(2.2, 1.7, 0.04, mGar), 1.1, 0, FZ - 1.08, casa);
      u.add(u.caja(0.04, 1.7, 1.1, mGar), 0.02, 0, FZ - 0.55, casa);
      u.add(u.caja(2.2, 0.03, 1.1, "piedra"), 1.1, 0, FZ - 0.55, casa);
      // el marco del vano
      u.add(u.caja(2.3, 0.1, 0.06, "oscuro"), 1.1, 1.66, FZ + 0.01, casa);

      // los estantes del fondo con sus rollos de casimir (vistos de canto)
      var est = u.grupo(casa);
      [0.45, 0.95].forEach(function (y) { u.add(u.caja(1.9, 0.05, 0.3, "madera"), 1.05, y, FZ - 0.9, est); });
      u.add(u.caja(0.06, 1.35, 0.3, "madera"), 0.12, 0, FZ - 0.9, est);
      u.add(u.caja(0.06, 1.35, 0.3, "madera"), 1.98, 0, FZ - 0.9, est);
      var telas = ["azul", "gris", "oscuro", "ocre", "piedra", "azul", "madera"];
      var rollos = [];
      [0.5, 1.0].forEach(function (y, f) {
        for (var i = 0; i < 7; i++) {
          var c = u.cil(0.11, 0.28, 8, telas[(i + f * 3) % 7]);
          c.rotation.x = Math.PI / 2;
          var g = u.grupo(est);
          u.add(c, 0, 0.11, -0.14, g);
          rollos.push(u.add(g, 0.27 + i * 0.25, y, FZ - 0.9, est));
        }
      });
      // el mostrador: cuerpo de madera, tablero claro, un corte de tela extendido y la tijera de sastre
      var mos = u.grupo(casa);
      u.add(u.caja(1.55, 0.62, 0.38, "madera"), 0, 0, 0, mos);
      u.add(u.caja(1.65, 0.05, 0.46, "ocre"), 0, 0.62, 0, mos);
      u.add(u.caja(1.45, 0.04, 0.03, "oscuro"), 0, 0.3, 0.2, mos);
      u.add(u.caja(0.7, 0.02, 0.36, "azul"), -0.35, 0.67, 0, mos);
      u.add(mos, 0.95, 0, FZ - 0.25, casa);
      var tij = u.grupo();
      [-1, 1].forEach(function (s) {
        var hoja = u.grupo(tij);
        u.add(u.caja(0.62, 0.025, 0.05, "metal"), 0.2, 0, 0, hoja);
        var aro = u.malla(new T3.TorusGeometry(0.075, 0.022, 5, 10), u.mat("oscuro"));
        aro.rotation.x = Math.PI / 2;
        u.add(aro, -0.2, 0.02, 0, hoja);
        hoja.rotation.y = s * 0.2;
      });
      u.add(u.cil(0.025, 0.05, 6, "metal"), 0, 0, 0, tij);
      u.add(tij, 0.4, 0.68, 0.0, mos);

      // el toldo sobre la entrada del garaje
      var toldo = u.grupo(casa);
      u.add(u.caja(2.3, 0.05, 0.55, "verde"), 0, 0, 0.27, toldo);
      for (var b = 0; b < 5; b++) u.add(u.caja(0.22, 0.06, 0.56, "papel"), -0.9 + b * 0.45, 0.005, 0.27, toldo);
      toldo.rotation.x = 0.38;
      u.add(toldo, 1.1, 2.05, FZ + 0.02, casa);

      // la cortina metálica: baja cubriendo el vano y se enrolla hacia arriba
      var cort = u.grupo(casa);
      u.add(u.caja(2.18, 1.66, 0.04, "metal"), 0, -1.66, 0, cort);
      for (var q = 0; q < 8; q++) u.add(u.caja(2.18, 0.03, 0.06, "gris"), 0, -1.6 + q * 0.2, 0, cort);
      u.add(u.caja(0.3, 0.06, 0.07, "oscuro"), 0, -1.6, 0.02, cort);
      u.add(cort, 1.1, 1.66, FZ + 0.03, casa);
      var rollo = u.cil(0.11, 2.22, 8, "metal");
      rollo.rotation.z = Math.PI / 2;
      u.add(rollo, 2.21, 1.62, FZ + 0.1, casa);

      // un árbol y un poste de luz en la banqueta
      var arb = u.add(u.arbol(5), -3.0, 0.1, 1.15);
      var poste = u.grupo();
      u.add(u.cil(0.04, 1.9, 6, "oscuro"), 0, 0, 0, poste);
      u.add(u.caja(0.4, 0.05, 0.06, "oscuro"), -0.18, 1.85, 0, poste);
      u.add(u.cono(0.1, 0.12, 6, "gris"), -0.36, 1.72, 0, poste);
      u.add(poste, 3.0, 0.1, 1.2);

      return function (t) {
        u.cae(casa, t, 0.1, 3.2, 0.55);
        u.cae(arb, t, 0.55, 1.8, 0.4);
        u.cae(poste, t, 0.65, 1.8, 0.4);
        // la cortina se enrolla: de cerrada a abierta, y queda quieta
        var k = u.eio(u.seg(t, 0.95, 1.75));
        cort.scale.y = Math.max(0.001, 1 - k);
        cort.visible = k < 0.999;
        rollos.forEach(function (g, i) { u.crece(g, t, 1.45 + i * 0.045, 0.3); });
        u.cae(tij, t, 2.25, 0.9, 0.35);
        var e = u.eo(u.seg(t, tEnc, tEnc + 0.35));
        u.enciende(mGar, "acento", e, 0.25);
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
  var piezas = [];
  if (datos.rotulo) {
    var r = div("left:6px;top:4px;max-width:" + Math.round(W * 0.62) + "px;font:800 36px/1.05 'Archivo',sans-serif;font-stretch:62%;" +
      "text-transform:uppercase;color:var(--papel);text-shadow:0 2px 6px rgba(0,0,0,.6)", datos.rotulo);
    piezas.push([r, 0.5]);
  }
  var ilu = div("left:" + (W - 150) + "px;top:" + (H - 24) + "px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración");
  piezas.push([ilu, 0.5]);
  var txt = datos.etiqueta || "El garaje";
  var xy = P(2.4, 2.3, FZ);
  var ancho = Math.round(txt.length * 36 * 0.42) + 24;
  var x = Math.max(4, Math.min(W - ancho - 4, xy[0] + 10)), y = Math.max(4, xy[1] - 30);
  var et = div("left:" + Math.round(x) + "px;top:" + Math.round(y) + "px;padding:4px 10px;white-space:nowrap;background:var(--mesa);" +
    "border-left:4px solid var(--acento);font:800 36px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;" +
    "color:var(--acento);box-shadow:0 6px 14px rgba(0,0,0,.45)", txt);
  piezas.push([et, tEnc + 0.1]);
  piezas.forEach(function (pz) {
    if (A.ya) { A.tl.set(pz[0], {opacity: 1}, 0); return; }
    A.tl.fromTo(pz[0], {opacity: 0, y: 10}, {opacity: 1, y: 0, duration: 0.3, ease: "power3.out", immediateRender: true}, A.t0 + pz[1]);
  });
};
