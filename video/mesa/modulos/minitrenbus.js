// video/mesa/modulos/minitrenbus.js — MINIATURA 3D de la mesa (3c): una carretera y una vía de tren paralelas que bajan
// hacia una franja de mar; entre las dos, una parada con pasajeros esperando. Un bus (con `bus_dice`) y un tren (con
// `tren_dice`) ruedan rumbo al mar a la par y se detienen junto a la parada; con `pasajeros_dice` los pasajeros pasan al
// acento: son los mismos para los dos. Ilustración genérica: sin marcas ni la ruta real.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas 3D.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minitrenbus"] = function (el, datos, A) {
  var W = A.w, H = A.h, T = A.t || {};
  var F = 7.6, MIRA = 0.4, r6 = Math.sqrt(6);
  var tBus = T.bus !== undefined ? Math.max(T.bus - A.t0, 0.9) : 1.2;
  var tTren = T.tren !== undefined ? Math.max(T.tren - A.t0, 0.9) : tBus + 0.8;
  var VIAJE = 2.2;
  var fin = Math.max(tBus, tTren) + 0.3 + VIAJE;
  var tPas = T.pasajeros !== undefined ? Math.max(T.pasajeros - A.t0, 1.0) : fin + 0.3;
  function P(x, y, z) {
    var k = H / F;
    return [W / 2 + (x - z) / Math.SQRT2 * k, H / 2 - ((-x + 2 * (y - MIRA) - z) / r6) * k];
  }
  var ZB = -1.15, ZT = 1.15;          // la carretera (atrás) y la vía (adelante)
  var MAR = 3.0, X0 = -4.5;           // la playa empieza en x = 2.45; el mar en x = 3.0

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: 10,
    armar: function (u) {
      u.base(9, 4.6);
      // la tierra, la playa y el mar
      u.add(u.caja(6.95, 0.02, 4.6, "verde"), X0 + 6.95 / 2, 0, 0);
      u.add(u.caja(0.6, 0.025, 4.6, "ocre"), 2.75, 0, 0);
      u.add(u.caja(1.5, 0.01, 4.6, "agua"), 3.75, 0, 0);
      for (var o = 0; o < 6; o++) {   // las olas: crestas bajas, quietas
        u.add(u.caja(0.08, 0.02, 0.6 + u.rnd(o + 3) * 0.7, "vidrio"), 3.2 + (o % 3) * 0.42, 0.01, -1.6 + o * 0.62);
      }
      u.add(u.caja(0.1, 0.03, 4.6, "papel"), 3.04, 0, 0);   // la espuma en la orilla

      // la carretera: asfalto con sus bordes y la raya discontinua
      u.add(u.caja(5.0 + 0.05, 0.03, 0.82, "oscuro"), X0 + 2.5, 0, ZB);
      for (var d = -4.3; d < 0.6; d += 0.5) u.add(u.caja(0.24, 0.035, 0.04, "papel"), d + 0.12, 0, ZB);
      // la carretera sigue hasta la playa
      u.add(u.caja(2.0, 0.03, 0.82, "oscuro"), 1.5, 0, ZB);
      for (d = 0.7; d < 2.3; d += 0.5) u.add(u.caja(0.24, 0.035, 0.04, "papel"), d + 0.12, 0, ZB);
      u.add(u.caja(6.95, 0.034, 0.05, "piedra"), X0 + 6.95 / 2, 0, ZB - 0.43);
      u.add(u.caja(6.95, 0.034, 0.05, "piedra"), X0 + 6.95 / 2, 0, ZB + 0.43);

      // la vía: balasto, durmientes y dos rieles, con su tope antes de la playa
      u.add(u.caja(6.8, 0.05, 0.78, "piedra"), X0 + 3.4, 0, ZT);
      for (d = X0 + 0.15; d < 2.2; d += 0.3) u.add(u.caja(0.1, 0.04, 0.66, "madera"), d, 0.05, ZT);
      [-0.19, 0.19].forEach(function (dz) { u.add(u.caja(6.7, 0.05, 0.04, "metal"), X0 + 3.35, 0.09, ZT + dz); });
      var tope = u.grupo();
      u.add(u.caja(0.14, 0.26, 0.66, "oscuro"), 0, 0.05, 0, tope);
      u.add(u.caja(0.16, 0.06, 0.7, "amarillo"), 0, 0.3, 0, tope);
      u.add(tope, 2.2, 0, ZT);

      // la parada entre las dos: andén, techo sobre postes y banca
      u.add(u.caja(3.2, 0.08, 0.95, "pared"), 0.55, 0, 0);
      u.add(u.caja(3.24, 0.03, 0.99, "canto"), 0.55, 0.08, 0);
      [-0.85, 0.55, 1.95].forEach(function (x) { u.add(u.cil(0.04, 0.82, 6, "metal"), x, 0.1, -0.3); });
      u.add(u.caja(3.0, 0.06, 0.7, "teja"), 0.55, 0.92, -0.18);
      u.add(u.caja(1.0, 0.06, 0.2, "madera"), -0.3, 0.3, -0.32);
      u.add(u.caja(1.0, 0.18, 0.04, "madera"), -0.3, 0.3, -0.42);

      // árboles y palmas al borde
      [[-4.0, -1.95], [-2.6, -1.95], [-1.1, -1.95], [-3.4, 1.95], [-1.8, 1.95], [-0.2, 1.95], [2.65, -1.95], [2.65, 1.95]].forEach(function (p, i) {
        var a = u.arbol(i + 4);
        a.scale.setScalar(i >= 6 ? 0.7 : 0.6 + u.rnd(i + 9) * 0.2);
        u.add(a, p[0], 0, p[1]);
      });

      // los pasajeros: cuerpos con dos materiales propios (pasan al acento juntos)
      var mA = u.mat("azul", {unico: true}), mB = u.mat("rosa", {unico: true});
      var gente = [];
      [[-0.95, 0.15], [-0.55, -0.05], [-0.15, 0.2], [0.3, 0.0], [0.7, 0.22], [1.1, -0.02], [1.5, 0.18], [1.9, 0.02]].forEach(function (p, i) {
        var g = u.grupo();
        var alto = 0.24 + u.rnd(i + 21) * 0.08;
        u.add(u.cil(0.03, 0.12, 5, "oscuro"), -0.035, 0, 0, g);
        u.add(u.cil(0.03, 0.12, 5, "oscuro"), 0.035, 0, 0, g);
        u.add(u.cil(0.075, alto, 6, i % 2 ? mA : mB, 0.095), 0, 0.12, 0, g);
        u.add(u.esfera(0.065, "madera"), 0, 0.12 + alto + 0.06, 0, g);
        if (i % 3 === 0) u.add(u.caja(0.1, 0.12, 0.07, "ocre"), 0.1, 0.12, 0.02, g);   // una maleta
        g.rotation.y = (u.rnd(i + 40) - 0.5) * 0.8;
        gente.push(u.add(g, p[0], 0.11, p[1]));
      });

      // el bus (mira a +x)
      var bus = u.grupo();
      var rueda = function (padre, x, z, r) { var w = u.add(u.cil(r, 0.06, 8, "oscuro"), x, r, z - 0.03, padre); w.rotation.x = Math.PI / 2; return w; };
      u.add(u.caja(1.3, 0.38, 0.5, "amarillo"), 0, 0.09, 0, bus);
      u.add(u.caja(1.22, 0.14, 0.52, "vidrio"), -0.03, 0.28, 0, bus);
      u.add(u.caja(0.05, 0.22, 0.42, "vidrio"), 0.65, 0.24, 0, bus);
      u.add(u.caja(1.32, 0.05, 0.52, "papel"), 0, 0.47, 0, bus);
      u.add(u.caja(0.7, 0.1, 0.34, "madera"), -0.15, 0.52, 0, bus);   // la parrilla con bultos
      u.add(u.caja(1.31, 0.04, 0.51, "azul"), 0, 0.17, 0, bus);       // la franja
      [-0.4, 0.42].forEach(function (x) { rueda(bus, x, 0.26, 0.1); rueda(bus, x, -0.2, 0.1); });

      // el tren: locomotora y dos vagones (miran a +x)
      var tren = u.grupo();
      var loco = u.grupo(tren);
      u.add(u.caja(1.1, 0.36, 0.5, "oscuro"), 0, 0.14, 0, loco);
      u.add(u.caja(0.42, 0.26, 0.52, "oscuro"), -0.32, 0.5, 0, loco);
      u.add(u.caja(0.3, 0.1, 0.46, "vidrio"), -0.32, 0.6, 0, loco);
      u.add(u.cil(0.07, 0.24, 6, "metal"), 0.3, 0.5, 0, loco);
      u.add(u.caja(1.12, 0.05, 0.52, "rosa"), 0, 0.3, 0, loco);
      u.add(u.prisma(0.18, 0.06, 4, "amarillo"), 0.56, 0.08, 0, loco).rotation.z = Math.PI / 2;
      [-0.35, 0.05, 0.4].forEach(function (x) { rueda(loco, x, 0.24, 0.08); rueda(loco, x, -0.18, 0.08); });
      [-1.28, -2.55].forEach(function (cx, k) {
        var v = u.grupo(tren);
        u.add(u.caja(1.15, 0.34, 0.48, k ? "piedra" : "pared"), 0, 0.14, 0, v);
        u.add(u.caja(1.0, 0.1, 0.5, "vidrio"), 0, 0.33, 0, v);
        u.add(u.caja(1.2, 0.06, 0.52, "teja"), 0, 0.48, 0, v);
        [-0.38, 0.38].forEach(function (x) { rueda(v, x, 0.22, 0.08); rueda(v, x, -0.18, 0.08); });
        u.add(u.caja(0.14, 0.04, 0.06, "metal"), 0.63, 0.12, 0, v);   // el enganche
        v.position.x = cx;
      });

      var bus0 = -3.7, bus1 = 1.85, tren0 = -1.8, tren1 = 1.55;
      return function (t) {
        gente.forEach(function (g, i) { u.cae(g, t, 0.35 + i * 0.08, 1.4, 0.4); });
        // el bus cae en su carril al fondo y rueda hacia el mar
        bus.visible = t >= tBus;
        var kb = u.eio(u.seg(t, tBus + 0.3, tBus + 0.3 + VIAJE));
        bus.position.set(bus0 + (bus1 - bus0) * kb, 0.03 + 0.9 * (1 - u.eob(u.seg(t, tBus, tBus + 0.3))), ZB + 0.12);
        tren.visible = t >= tTren;
        var kt = u.eio(u.seg(t, tTren + 0.3, tTren + 0.3 + VIAJE));
        tren.position.set(tren0 + (tren1 - tren0) * kt, 0.11 + 0.9 * (1 - u.eob(u.seg(t, tTren, tTren + 0.3))), ZT);
        var k = u.eo(u.seg(t, tPas, tPas + 0.45));
        u.enciende(mA, null, k, 0.25);
        u.enciende(mB, null, k, 0.25);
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
  var CHIP = "padding:4px 10px;white-space:nowrap;background:var(--mesa);font:800 34px/1 'Archivo',sans-serif;font-stretch:62%;" +
    "text-transform:uppercase;color:var(--papel);box-shadow:0 6px 14px rgba(0,0,0,.45);";
  function chip(txt, p, dy) {
    var xy = P(p[0], p[1], p[2]), ancho = Math.round(String(txt).length * 34 * 0.43) + 22;
    var x = Math.max(4, Math.min(W - ancho - 4, xy[0] - ancho / 2));
    return div("left:" + Math.round(x) + "px;top:" + Math.round(Math.max(4, Math.min(H - 46, xy[1] + dy))) + "px;" + CHIP, txt);
  }
  var piezas = [];
  piezas.push([chip(datos.bus || "El bus", [2.0, 0.8, ZB - 0.1], -58), tBus + 0.3 + VIAJE - 0.1]);
  piezas.push([chip(datos.tren || "El tren", [1.2, 0.2, ZT + 0.2], 22), tTren + 0.3 + VIAJE - 0.1]);
  if (datos.texto) piezas.push([div("left:10px;top:10px;max-width:" + Math.round(W * 0.42) + "px;" +
    "font:800 44px/1.02 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--papel);" +
    "padding-bottom:6px;border-bottom:4px solid var(--acento)", datos.texto), tPas]);
  if (datos.destino) {
    var xm = P(3.9, 0, 1.6);
    piezas.push([div("left:" + Math.round(Math.min(W - 150, xm[0])) + "px;top:" + Math.round(Math.min(H - 40, xm[1] + 6)) + "px;" +
      "font:600 22px/1 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--papel)", datos.destino), 0.6]);
  }
  piezas.push([div("left:8px;bottom:8px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración · no a escala"), 0.4]);
  piezas.forEach(function (pz) {
    if (A.ya) { A.tl.set(pz[0], {opacity: 1}, 0); return; }
    A.tl.fromTo(pz[0], {opacity: 0, y: 10}, {opacity: 1, y: 0, duration: 0.3, ease: "power3.out", immediateRender: true}, A.t0 + pz[1]);
  });
};
