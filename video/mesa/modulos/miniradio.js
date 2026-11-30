// video/mesa/modulos/miniradio.js — MINIATURA 3D de la mesa (3c): un radio de onda corta de los años cincuenta,
// genérico y sin marca (caja de madera, rejilla de tela, ventana del dial, dos perillas, asa y antena), cae sobre la mesa
// y se asienta; cuando la voz lo dice (`enciende_dice`) el dial se enciende en el acento, la perilla gira y la aguja corre
// hasta la estación; al llegar, una etiqueta de papel con `rotulo` queda unida al dial por un hilo. Ilustración.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas. MESA_3D (video/mesa/miniatura.js) pone el lienzo, la
// cámara, la luz, el giro único y el tiempo; aquí se arma la escena y se mueve con t (segundos desde que aterriza).
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["miniradio"] = function (el, datos, A) {
  var W = A.w, H = A.h, F = 6.4, MIRA = 0.9, GIRO = 12;
  var RX = -0.55, RZ = 0.75, ROT = 30;                        // dónde se asienta el radio y hacia dónde mira
  var te = (A.t && A.t.enciende !== undefined) ? Math.max(0.9, A.t.enciende - A.t0) : 1.8;
  var TA = 1.25;                                              // lo que tarda la aguja en llegar a la estación

  // ---- el DOM: la etiqueta de papel de la emisora, su hilo y la marca ----
  function div(css, txt) { var d = document.createElement("div"); d.style.cssText = css; if (txt != null) d.textContent = txt; el.appendChild(d); return d; }
  var NS = "http://www.w3.org/2000/svg";
  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", W); svg.setAttribute("height", H);
  svg.style.cssText = "position:absolute;left:0;top:0;overflow:visible;z-index:2;visibility:hidden";
  var hilo = document.createElementNS(NS, "line");
  hilo.setAttribute("stroke", "var(--papel)"); hilo.setAttribute("stroke-width", "3"); hilo.setAttribute("stroke-dasharray", "2 7");
  hilo.setAttribute("stroke-linecap", "round");
  svg.appendChild(hilo);
  var punto = document.createElementNS(NS, "circle"); punto.setAttribute("r", "7"); punto.setAttribute("fill", "var(--papel)");
  svg.appendChild(punto);
  el.appendChild(svg);

  var txt = String(datos.rotulo || "");
  var LW = Math.min(360, Math.max(200, Math.ceil(txt.length * 48 * 0.42 / 2) + 60));   // dos renglones a lo más
  var eti = null;
  if (txt) {
    eti = div("position:absolute;right:16px;top:22px;width:" + LW + "px;box-sizing:border-box;padding:14px 22px 16px;" +
      "background:var(--papel);border-radius:3px;box-shadow:0 12px 26px rgba(0,0,0,.5);z-index:3;visibility:hidden;" +
      "transform-origin:30% 0%");
    var ojal = document.createElement("div");   // el ojal de la etiqueta
    ojal.style.cssText = "position:absolute;left:12px;top:12px;width:12px;height:12px;border-radius:50%;background:var(--mesa);" +
      "box-shadow:inset 0 0 0 2px var(--sepia)";
    eti.appendChild(ojal);
    var et = document.createElement("div");
    et.style.cssText = "font:800 48px/.98 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--tinta);padding-left:10px";
    et.textContent = txt;
    eti.appendChild(et);
  }
  div("position:absolute;left:16px;bottom:12px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración");

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: GIRO,
    armar: function (u) {
      var T = u.THREE;
      u.sombra(10, 8, 0.42).position.set(RX, 0.001, RZ);

      var radio = u.grupo(); radio.position.set(RX, 0, RZ); radio.rotation.y = u.deg(ROT);
      var cuerpo = new T.Group(); radio.add(cuerpo);          // lo que cae, se inclina y rebota
      var BW = 4.0, BH = 2.3, BD = 1.4, Y0 = 0.12, FZ = BD / 2;
      // las patas, la caja de madera y sus molduras
      [[-1.7, -0.48], [1.7, -0.48], [-1.7, 0.48], [1.7, 0.48]].forEach(function (p) {
        u.add(u.caja(0.32, Y0, 0.32, "oscuro"), p[0], 0, p[1], cuerpo);
      });
      u.add(u.caja(BW, BH, BD, "madera"), 0, Y0, 0, cuerpo);
      u.add(u.caja(BW + 0.1, 0.1, BD + 0.1, "oscuro"), 0, Y0, 0, cuerpo);
      u.add(u.caja(BW + 0.12, 0.14, BD + 0.12, "oscuro"), 0, Y0 + BH, 0, cuerpo);
      u.add(u.caja(BW - 0.2, 0.06, BD - 0.2, "madera"), 0, Y0 + BH + 0.14, 0, cuerpo);
      // el frente: un marco oscuro, la rejilla de tela con sus listones y la placa del dial
      u.add(u.caja(BW - 0.24, BH - 0.3, 0.04, "oscuro"), 0, Y0 + 0.15, FZ, cuerpo);
      u.add(u.caja(1.6, 1.66, 0.04, "ocre"), -0.98, Y0 + 0.32, FZ + 0.02, cuerpo);
      for (var i = 0; i < 7; i++) u.add(u.caja(1.66, 0.07, 0.06, "madera"), -0.98, Y0 + 0.42 + i * 0.235, FZ + 0.04, cuerpo);
      u.add(u.caja(0.07, 1.7, 0.06, "madera"), -0.98, Y0 + 0.3, FZ + 0.05, cuerpo);
      u.add(u.caja(1.72, 1.66, 0.04, "pared"), 0.93, Y0 + 0.32, FZ + 0.02, cuerpo);
      // la ventana del dial (lo que se enciende), su bisel de metal, las marcas y la aguja
      var DY = Y0 + 1.12, DX0 = 0.22, DX1 = 1.64;
      u.add(u.caja(1.58, 0.82, 0.05, "metal"), 0.93, DY - 0.06, FZ + 0.04, cuerpo);
      var mDial = u.mat("piedra", { unico: true, roughness: 0.3 });
      var dial = u.add(u.caja(1.44, 0.68, 0.04, mDial), 0.93, DY + 0.01, FZ + 0.07, cuerpo);
      dial.castShadow = false;
      for (var k = 0; k <= 10; k++) {
        var alto = k % 5 === 0 ? 0.2 : (k % 2 === 0 ? 0.13 : 0.08);
        u.add(u.caja(0.022, alto, 0.02, "oscuro"), DX0 + 0.06 + k * (DX1 - DX0 - 0.12) / 10, DY + 0.66 - alto, FZ + 0.1, cuerpo).castShadow = false;
      }
      u.add(u.caja(1.3, 0.018, 0.02, "oscuro"), 0.93, DY + 0.44, FZ + 0.1, cuerpo).castShadow = false;   // la escala
      [0.36, 0.62, 0.9].forEach(function (x) {                                                      // las bandas
        u.add(u.caja(0.16, 0.06, 0.02, "oscuro"), DX0 + x * (DX1 - DX0), DY + 0.12, FZ + 0.1, cuerpo).castShadow = false;
      });
      var aguja = u.add(u.caja(0.035, 0.6, 0.025, "oscuro"), 0, DY + 0.05, FZ + 0.12, cuerpo);
      aguja.castShadow = false;
      var AX0 = DX0 + 0.12, AX1 = DX0 + 0.74 * (DX1 - DX0);   // de dónde sale y dónde queda la estación
      // las dos perillas (volumen y sintonía), con su muesca
      var perilla = function (x) {
        var g = new T.Group(); g.rotation.x = Math.PI / 2; g.position.set(x, Y0 + 0.62, FZ + 0.04); cuerpo.add(g);
        var p = new T.Group(); g.add(p);
        u.add(u.cil(0.24, 0.1, 12, "metal"), 0, 0, 0, p);
        u.add(u.cil(0.19, 0.16, 12, "oscuro", 0.17), 0, 0.1, 0, p);
        u.add(u.caja(0.05, 0.03, 0.14, "papel"), 0, 0.26, 0.08, p);
        return p;
      };
      perilla(0.46);
      var sinto = perilla(1.4);
      // el asa de cuero sobre la tapa y la antena de varilla
      u.add(u.caja(0.16, 0.34, 0.2, "metal"), -1.25, Y0 + BH + 0.14, 0, cuerpo);
      u.add(u.caja(0.16, 0.34, 0.2, "metal"), 1.25, Y0 + BH + 0.14, 0, cuerpo);
      u.add(u.caja(2.72, 0.12, 0.26, "oscuro"), 0, Y0 + BH + 0.46, 0, cuerpo);
      var ant = new T.Group(); ant.position.set(1.72, Y0 + BH + 0.2, -0.45); ant.rotation.z = -0.32; ant.rotation.x = -0.15; cuerpo.add(ant);
      u.add(u.cil(0.07, 0.16, 8, "metal"), 0, -0.06, 0, ant);
      u.add(u.cil(0.04, 1.2, 6, "metal"), 0, 0, 0, ant);
      u.add(u.cil(0.025, 1.1, 6, "metal"), 0, 1.2, 0, ant);
      u.add(u.esfera(0.06, "metal"), 0, 2.3, 0, ant);

      // el punto del dial en el mundo (para el hilo de la etiqueta)
      var pDial = new T.Vector3();

      return function (t) {
        // la caída: acelera, toca, un rebote corto y quieto (la inclinación se endereza)
        var c = u.seg(t, 0, 0.42), hop = u.seg(t, 0.42, 0.68);
        cuerpo.position.y = t < 0.42 ? 3.2 * (1 - c * c) : 0.16 * Math.sin(Math.PI * hop);
        cuerpo.rotation.z = t < 0.42 ? 0.22 * (1 - c) : -0.04 * Math.sin(Math.PI * hop);
        cuerpo.rotation.x = t < 0.42 ? -0.18 * (1 - c) : 0.03 * Math.sin(Math.PI * hop);
        radio.visible = t >= 0;
        // el dial se enciende con la voz; la perilla gira y la aguja corre hasta la estación y queda quieta
        var e = u.eo(u.seg(t, te, te + 0.3));
        u.enciende(mDial, "acento", e, 0.7);
        var a = u.eio(u.seg(t, te + 0.15, te + 0.15 + TA));
        aguja.position.x = AX0 + (AX1 - AX0) * a;
        sinto.rotation.y = -2.6 * a;
        // la etiqueta de la emisora llega cuando la aguja se asienta
        if (eti) {
          var l = u.seg(t, te + 0.15 + TA - 0.2, te + 0.15 + TA + 0.25);
          eti.style.visibility = svg.style.visibility = l > 0 ? "visible" : "hidden";
          eti.style.opacity = String(l);
          eti.style.transform = "translateY(" + (-16 * (1 - u.eo(l))).toFixed(1) + "px) rotate(" + (2.5 - 1.5 * u.eob(l)).toFixed(2) + "deg)";
          pDial.set(aguja.position.x, DY + 0.66, FZ + 0.12);
          cuerpo.localToWorld(pDial);
          var q = u.proy(pDial.x, pDial.y, pDial.z);
          var bx = W - 16 - LW + 18, by = 22 + 18;
          hilo.setAttribute("x1", q[0].toFixed(1)); hilo.setAttribute("y1", q[1].toFixed(1));
          hilo.setAttribute("x2", (q[0] + (bx - q[0]) * l).toFixed(1)); hilo.setAttribute("y2", (q[1] + (by - q[1]) * l).toFixed(1));
          hilo.setAttribute("opacity", String(l));
          punto.setAttribute("cx", q[0].toFixed(1)); punto.setAttribute("cy", q[1].toFixed(1)); punto.setAttribute("opacity", String(l));
        }
      };
    }
  });
};
