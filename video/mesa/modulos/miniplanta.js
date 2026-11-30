// video/mesa/modulos/miniplanta.js — MINIATURA 3D de la mesa (3c): una planta de licores genérica (ilustración, sin
// marcas). Sobre la losa del patio caen la chimenea, los alambiques y las columnas de cobre, los tanques y los barriles;
// la primera nave aterriza al entrar y se enciende cuando la voz la nombra; las otras caen y se encienden con su
// `naveN_dice` («junto a…»). Solo la nave que la voz está diciendo queda en el acento; cada una deja su etiqueta de papel.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas 3D.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["miniplanta"] = function (el, datos, A) {
  var W = A.w, H = A.h, T = A.t || {};
  var naves = (datos.naves || []).slice(0, 3).filter(function (n) { return n && n.texto; });
  var N = naves.length;
  var F = 10.6, MIRA = 0.9, R2 = Math.SQRT2;

  // cuándo se enciende cada nave (segundos desde que aterriza la pieza), en orden y separadas
  var porDefecto = [1.2, 2.6, 3.8], tn = [];
  for (var i = 0; i < N; i++) {
    var v = T["nave" + (i + 1)] !== undefined ? T["nave" + (i + 1)] - A.t0 : porDefecto[i];
    v = Math.max(v, i === 0 ? 0.9 : tn[i - 1] + 0.6);
    tn.push(v);
  }
  // las naves de fondo a frente: la primera que se nombra atrás, la última adelante (sus etiquetas leen de arriba abajo)
  var FONDOS = {1: [0], 2: [-1.4, 1.4], 3: [-2.7, 0, 2.7]};
  var bs = FONDOS[N] || [];
  var L = 4.3;   // largo de una nave (eje x local)

  // local (a, y, b) de la planta (girada 45°: las naves corren de lado en la pantalla) → mundo → píxel de la pieza
  function P(a, y, b) {
    var x = (a + b) / R2, z = (b - a) / R2, k = H / F;
    return [W / 2 + (x - z) / R2 * k, H / 2 - ((-x + 2 * (y - MIRA) - z) / Math.sqrt(6)) * k];
  }

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: 12,
    armar: function (u) {
      var TH = u.THREE;
      var planta = u.grupo();
      planta.rotation.y = Math.PI / 4;
      var losa = u.base(8.2, 9.4);
      planta.add(losa);
      // el patio: piso de concreto con su bordillo y una franja de paso
      u.add(u.caja(7.6, 0.05, 8.8, "canto"), 0, 0, 0, planta);
      u.add(u.caja(7.3, 0.07, 8.5, "piedra"), 0, 0, 0, planta);
      u.add(u.caja(0.7, 0.08, 8.5, "base"), -2.95, 0, 0, planta);

      // techo a dos aguas a lo largo del eje x local: un prisma triangular con la cumbrera arriba
      function dosAguas(largo, ancho, alto, m) {
        var g = new TH.CylinderGeometry(1, 1, largo, 3);
        g.rotateZ(Math.PI / 2);
        g.rotateX(-Math.PI / 2);
        g.translate(0, 0.5, 0);
        g.scale(1, alto / 1.5, ancho / Math.sqrt(3));
        return u.malla(g, typeof m === "string" ? u.mat(m) : m);
      }

      // las naves: muros, techo de lámina, cumbrera con ventila, portón enrollable, ventanas y un andén de carga
      var grupos = [], mats = [];
      naves.forEach(function (n, i) {
        var g = u.grupo(planta);
        var principal = i === 0;
        var hw = principal ? 1.25 : 1.0, D = 2.0;
        var mPared = u.mat("pared", {unico: true}), mTecho = u.mat("metal", {unico: true});
        u.add(u.caja(L, 0.12, D + 0.1, "canto"), 0, 0, 0, g);
        u.add(u.caja(L, hw, D, mPared), 0, 0.06, 0, g);
        u.add(u.caja(L + 0.04, 0.1, D + 0.04, "gris"), 0, 0.06, 0, g);   // zócalo
        u.add(dosAguas(L + 0.2, D + 0.3, 0.7, mTecho), 0, hw + 0.06, 0, g);
        u.add(u.caja(L * 0.7, 0.12, 0.3, "oscuro"), 0, hw + 0.72, 0, g);   // ventila de cumbrera
        u.add(u.caja(L * 0.7, 0.05, 0.4, "metal"), 0, hw + 0.84, 0, g);
        // portón al frente (cara +z local, la que mira a la cámara) con sus listones
        u.add(u.caja(0.9, hw * 0.72, 0.05, "oscuro"), 1.2, 0.06, D / 2 + 0.01, g);
        for (var s = 0; s < 4; s++) u.add(u.caja(0.86, 0.025, 0.06, "gris"), 1.2, 0.15 + s * hw * 0.16, D / 2 + 0.02, g);
        u.add(u.caja(1.1, 0.1, 0.5, "piedra"), 1.2, 0, D / 2 + 0.25, g);   // andén
        // fila de ventanas
        for (var w = 0; w < 4; w++) u.add(u.caja(0.32, 0.22, 0.04, "vidrio"), -1.75 + w * 0.48, hw * 0.62, D / 2 + 0.01, g);
        // la cara del extremo derecho: puerta chica y una lámpara
        u.add(u.caja(0.04, hw * 0.55, 0.42, "madera"), L / 2 + 0.01, 0.06, 0.3, g);
        u.add(u.caja(0.06, 0.06, 0.16, "amarillo"), L / 2 + 0.02, hw * 0.78, 0.3, g);
        g.position.set(0.35, 0, bs[i]);
        grupos.push(g); mats.push([mTecho, mPared]);
      });

      // los alambiques y las columnas de cobre (en ocre), a la izquierda de la primera nave
      var cobre = u.grupo(planta);
      var bc = N ? bs[0] : 0;
      [[0, 2.5], [0.62, 2.0]].forEach(function (c) {
        u.add(u.cil(0.26, 0.12, 8, "oscuro"), c[0], 0, 0, cobre);
        u.add(u.cil(0.2, c[1], 8, "ocre"), c[0], 0.12, 0, cobre);
        for (var r = 1; r < 4; r++) u.add(u.cil(0.23, 0.06, 8, "madera"), c[0], 0.12 + c[1] * r / 4, 0, cobre);
        u.add(u.esfera(0.2, "ocre", true), c[0], 0.12 + c[1], 0, cobre);
      });
      var tubo = u.add(u.cil(0.05, 0.62, 5, "ocre"), 0.0, 2.35, 0, cobre); tubo.rotation.z = -Math.PI / 2;
      // el alambique de olla: caldera, cuello de cisne y su fogón
      u.add(u.caja(0.85, 0.22, 0.85, "piedra"), -0.15, 0, 1.0, cobre);
      u.add(u.cil(0.4, 0.5, 10, "ocre", 0.34), -0.15, 0.22, 1.0, cobre);
      u.add(u.esfera(0.4, "ocre", true), -0.15, 0.72, 1.0, cobre);
      u.add(u.cil(0.08, 0.45, 6, "ocre", 0.12), -0.15, 1.05, 1.0, cobre);
      var cuello = u.add(u.cil(0.05, 0.75, 5, "ocre"), -0.15, 1.48, 1.0, cobre); cuello.rotation.x = -Math.PI / 3;
      cobre.position.set(-3.0, 0, bc - 0.3);

      // la chimenea de ladrillo con sus anillos, atrás
      var chim = u.grupo(planta);
      u.add(u.caja(0.8, 0.35, 0.8, "piedra"), 0, 0, 0, chim);
      u.add(u.cil(0.3, 3.3, 8, "teja", 0.22), 0, 0.35, 0, chim);
      [1.3, 2.4, 3.45].forEach(function (y) { u.add(u.cil(0.29, 0.1, 8, "oscuro"), 0, y, 0, chim); });
      u.add(u.cil(0.26, 0.18, 8, "oscuro"), 0, 3.6, 0, chim);
      chim.position.set(-2.9, 0, -3.7);

      // tanques de acero y barriles en el patio del frente
      var tanques = [[-1.6, 3.85], [-0.75, 3.85], [0.1, 3.85]].map(function (p) {
        var g = u.grupo(planta);
        u.add(u.cil(0.34, 1.0, 10, "metal"), 0, 0, 0, g);
        u.add(u.cono(0.34, 0.22, 10, "metal"), 0, 1.0, 0, g);
        u.add(u.cil(0.36, 0.05, 10, "gris"), 0, 0.55, 0, g);
        g.position.set(p[0], 0, p[1]);
        return g;
      });
      var barriles = [[1.2, 3.7], [1.6, 3.95], [2.0, 3.7], [1.6, 3.45]].map(function (p) {
        var g = u.grupo(planta);
        u.add(u.cil(0.17, 0.42, 8, "madera"), 0, 0, 0, g);
        u.add(u.cil(0.18, 0.04, 8, "oscuro"), 0, 0.1, 0, g);
        u.add(u.cil(0.18, 0.04, 8, "oscuro"), 0, 0.3, 0, g);
        g.position.set(p[0], 0, p[1]);
        return g;
      });
      var arboles = [[-3.4, 4.0], [3.3, -4.0], [3.4, 4.05]].map(function (p, i) {
        var a = u.arbol(i + 3);
        planta.add(a); a.position.set(p[0], 0, p[1]);
        return a;
      });

      return function (t) {
        u.cae(chim, t, 0.1, 3.0, 0.5);
        u.cae(cobre, t, 0.4, 2.8, 0.5);
        tanques.forEach(function (g, i) { u.cae(g, t, 0.55 + i * 0.08, 2.4, 0.4); });
        barriles.forEach(function (g, i) { u.cae(g, t, 0.7 + i * 0.06, 2.0, 0.35); });
        arboles.forEach(function (a, i) { u.cae(a, t, 0.8 + i * 0.1, 1.8, 0.4); });
        grupos.forEach(function (g, i) {
          u.cae(g, t, i === 0 ? 0.2 : tn[i], 3.0, 0.5);
          var on = i === 0 ? tn[0] : tn[i] + 0.35;
          var k = u.eo(u.seg(t, on, on + 0.35));
          if (i < N - 1) {
            var off = tn[i + 1] + 0.35;
            k *= 1 - u.eo(u.seg(t, off, off + 0.35));
          }
          u.enciende(mats[i][0], "acento", k, 0.25);
          u.enciende(mats[i][1], "acento", k * 0.45, 0.1);
        });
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
  function aparece(d, en, dur) {
    if (A.ya) { A.tl.set(d, {opacity: 1}, 0); return; }
    A.tl.fromTo(d, {opacity: 0, y: 10}, {opacity: 1, y: 0, duration: dur || 0.3, ease: "power3.out", immediateRender: true}, A.t0 + en);
  }
  if (datos.rotulo) {
    aparece(div("left:6px;top:" + (H - 44) + "px;max-width:" + Math.round(W * 0.66) + "px;white-space:nowrap;overflow:hidden;" +
      "font:800 34px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--papel);" +
      "text-shadow:0 2px 6px rgba(0,0,0,.6)", datos.rotulo), 0.5);
  }
  aparece(div("left:" + (W - 150) + "px;top:" + (H - 22) + "px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración"), 0.5);

  // una etiqueta de papel por nave, pegada al extremo derecho de su cumbrera: viva (borde en el acento) mientras la voz
  // la nombra, luego de papel quieto (borde sepia)
  var BASE = "position:absolute;z-index:2;opacity:0;padding:5px 12px 4px;white-space:nowrap;font:800 34px/1 'Archivo',sans-serif;" +
    "font-stretch:62%;text-transform:uppercase;box-shadow:0 6px 14px rgba(0,0,0,.45);";
  naves.forEach(function (n, i) {
    var hw = i === 0 ? 1.25 : 1.0;
    var xy = P(0.35 + L / 2 - 0.1, hw + 0.9, bs[i]);
    var ancho = Math.round(String(n.texto).length * 34 * 0.42) + 28;
    var x = Math.max(4, Math.min(W - ancho - 4, xy[0] + 10)), y = Math.max(4, Math.min(H - 96, xy[1] - 24));
    var pos = "left:" + Math.round(x) + "px;top:" + Math.round(y) + "px;";
    var quieta = div(BASE + pos + "background:var(--papel2);color:var(--tinta);border-left:6px solid var(--sepia)", n.texto);
    var viva = div(BASE + pos + "background:var(--papel);color:var(--tinta);border-left:6px solid var(--acento)", n.texto);
    var on = i === 0 ? tn[0] : tn[i] + 0.35;
    var ultima = i === N - 1;
    if (A.ya) {
      A.tl.set(quieta, {opacity: ultima ? 0 : 1}, 0);
      A.tl.set(viva, {opacity: ultima ? 1 : 0}, 0);
      return;
    }
    A.tl.set(quieta, {opacity: 0}, 0);
    A.tl.fromTo(viva, {opacity: 0, y: 10}, {opacity: 1, y: 0, duration: 0.3, ease: "power3.out", immediateRender: true}, A.t0 + on);
    if (!ultima) {
      var off = A.t0 + tn[i + 1] + 0.35;
      A.tl.to(viva, {opacity: 0, duration: 0.3, ease: "power2.out"}, off);
      A.tl.to(quieta, {opacity: 1, duration: 0.3, ease: "power2.out"}, off);
    }
  });
};
