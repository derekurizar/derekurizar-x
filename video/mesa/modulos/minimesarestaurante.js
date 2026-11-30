// video/mesa/modulos/minimesarestaurante.js — MINIATURA 3D de la mesa (3c): una mesa de restaurante low poly (ilustración,
// sin marca). Cae la mesa con su molcajete, dos salsas, un canasto de totopos y un pastel con vela; junto, una silla.
// Con `guacamol_dice` entra la mano del mesero y muele en el molcajete (dos vueltas y queda quieta): el guacamol pasa al
// acento. Con `sombrero_dice` cae un sombrero de charro sobre la silla, girando, y él pasa al acento (el guacamol vuelve).
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas. MESA_3D (video/mesa/miniatura.js) pone el lienzo, la
// cámara, la luz, el giro único y el tiempo; aquí se arma la escena y se mueve con t (segundos desde que aterriza).
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minimesarestaurante"] = function (el, datos, A) {
  var W = A.w, H = A.h, F = 5.0, MIRA = 0.75, GIRO = 12;
  var tg = (A.t && A.t.guacamol !== undefined) ? Math.max(0.7, A.t.guacamol - A.t0) : 1.0;
  var ts = (A.t && A.t.sombrero !== undefined) ? Math.max(tg + 1.4, A.t.sombrero - A.t0) : 3.0;

  // ---- el DOM: rótulo, etiquetas pegadas a lo que la voz nombra, la marca ----
  function div(css, txt) { var d = document.createElement("div"); d.style.cssText = css; if (txt != null) d.textContent = txt; el.appendChild(d); return d; }
  function chip(txt) {
    if (!txt) return null;
    var s = String(txt), w = Math.min(330, Math.ceil(s.length * 36 * 0.43) + 34);
    var c = div("position:absolute;left:0;top:0;width:" + w + "px;box-sizing:border-box;padding:9px 16px 10px;background:var(--papel);" +
      "border-radius:6px;box-shadow:0 10px 22px rgba(0,0,0,.5);font:800 36px/.98 'Archivo',sans-serif;font-stretch:62%;" +
      "text-transform:uppercase;color:var(--tinta);z-index:3;visibility:hidden", s);
    c.dataset.w = w;
    return c;
  }
  var rot = datos.rotulo ? div("position:absolute;left:12px;top:10px;width:" + (W - 40) + "px;font:800 40px/1 'Archivo',sans-serif;" +
    "font-stretch:62%;text-transform:uppercase;color:var(--papel);visibility:hidden", datos.rotulo) : null;
  var chG = chip(datos.guacamol_texto), chS = chip(datos.sombrero_texto);
  div("position:absolute;right:14px;bottom:10px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración");

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: GIRO,
    armar: function (u) {
      var T = u.THREE;
      var g = u.grupo(); g.position.set(-0.4, 0, 0.45);          // todo un poco a la izquierda: la silla queda a la derecha
      var sombra = new T.Mesh(new T.PlaneGeometry(12, 12), new T.ShadowMaterial({ opacity: 0.4 }));
      sombra.rotation.x = -Math.PI / 2; sombra.receiveShadow = true; u.add(sombra, 0, 0.001, 0, g);

      // ---- la mesa redonda: pedestal, pie y cubierta con mantel ----
      var TX = -0.5, TZ = 0.5, TY = 1.3, TR = 1.7;
      var mesa = u.grupo(g); mesa.position.set(TX, 0, TZ);
      u.add(u.cil(0.72, 0.08, 10, "oscuro", 0.8), 0, 0, 0, mesa);
      u.add(u.cil(0.16, TY - 0.2, 8, "oscuro", 0.2), 0, 0.08, 0, mesa);
      u.add(u.cil(0.5, 0.1, 10, "oscuro", 0.2), 0, TY - 0.22, 0, mesa);
      u.add(u.cil(TR, 0.1, 16, "madera"), 0, TY - 0.12, 0, mesa);
      u.add(u.cil(TR + 0.06, 0.24, 16, "rosa", TR + 0.16), 0, TY - 0.3, 0, mesa);   // el faldón del mantel
      u.add(u.cil(TR * 0.62, 0.012, 14, "papel"), 0, TY - 0.02, 0, mesa);          // el camino de mesa
      var sobre = u.grupo(mesa); sobre.position.y = TY;           // lo que va sobre la cubierta

      // el molcajete de piedra con sus tres patas y el guacamol (lo que la voz nombra primero)
      var MX = 0.35, MZ = 0.8;
      var molc = u.grupo(sobre); molc.position.set(MX, 0, MZ);
      for (var i = 0; i < 3; i++) {
        var a = i * Math.PI * 2 / 3 + 0.4;
        u.add(u.cil(0.07, 0.14, 5, "piedra", 0.05), Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24, molc);
      }
      u.add(u.cil(0.5, 0.36, 9, "piedra", 0.3), 0, 0.12, 0, molc);
      u.add(u.cil(0.43, 0.02, 9, "oscuro"), 0, 0.47, 0, molc);
      var mGuac = u.mat("verde", { unico: true });
      var guac = u.add(u.esfera(0.38, mGuac, true), 0, 0.44, 0, molc); guac.scale.y = 0.42;
      var trozos = [[0.12, 0.08, "papel"], [-0.14, 0.1, "teja"], [0.02, -0.16, "papel"], [-0.06, 0.18, "teja"]];
      trozos.forEach(function (q) { u.add(u.caja(0.07, 0.05, 0.07, q[2]), q[0], 0.55, q[1], molc); });
      // el tejolote y la mano del mesero (entran con el guacamol)
      var mano = u.grupo(sobre); mano.position.set(MX, 0, MZ);
      var tej = u.grupo(mano);
      var pestle = u.add(u.cil(0.08, 0.5, 7, "piedra", 0.13), 0, 0.42, 0, tej); pestle.rotation.z = 0.25;
      var brazo = u.grupo(tej); brazo.position.set(-0.05, 0.86, 0);
      u.add(u.esfera(0.16, "ocre"), 0, 0, 0, brazo);                                 // el puño
      var ante = u.add(u.caja(0.26, 0.22, 1.3, "ocre"), 0, -0.09, 0, brazo);
      ante.geometry.translate(0, 0, 0.65);
      var manga = u.add(u.caja(0.36, 0.32, 1.6, "papel"), 0, -0.14, 0, brazo);
      manga.geometry.translate(0, 0, 1.3 + 0.8);
      u.add(u.caja(0.32, 0.3, 0.12, "oscuro"), 0, -0.15, 1.3, brazo);               // el puño de la camisa
      brazo.rotation.set(0.32, -0.55, 0);                                            // viene del lado del cliente, a la izquierda

      // dos salsas (roja y verde) y el canasto de totopos
      var tazon = function (x, z, salsa) {
        var b = u.grupo(sobre); b.position.set(x, 0, z);
        u.add(u.cil(0.28, 0.16, 9, "papel", 0.2), 0, 0, 0, b);
        u.add(u.cil(0.24, 0.02, 9, salsa), 0, 0.15, 0, b);
        u.add(u.caja(0.05, 0.03, 0.34, "metal"), 0.12, 0.17, 0.05, b).rotation.y = 0.6;   // la cuchara
        return b;
      };
      tazon(-0.85, 0.15, "teja"); tazon(-0.55, -0.7, "verde");
      var can = u.grupo(sobre); can.position.set(1.15, 0, 0.0);
      u.add(u.cil(0.4, 0.2, 8, "madera", 0.3), 0, 0, 0, can);
      for (var k = 0; k < 6; k++) {
        var tt = u.add(u.prisma(0.15, 0.03, 3, "amarillo"), Math.cos(k * 1.1) * 0.16, 0.2 + (k % 3) * 0.03, Math.sin(k * 1.1) * 0.16, can);
        tt.rotation.set(0.5 + (k % 2) * 0.4, k * 0.9, 0.3);
      }

      // el pastel con su vela, del lado de la silla
      var pas = u.grupo(sobre); pas.position.set(0.55, 0, -0.75);
      u.add(u.cil(0.52, 0.03, 12, "metal"), 0, 0, 0, pas);
      u.add(u.cil(0.42, 0.26, 12, "papel"), 0, 0.03, 0, pas);
      u.add(u.cil(0.44, 0.05, 12, "rosa"), 0, 0.27, 0, pas);
      for (var j = 0; j < 8; j++) {
        var b2 = j * Math.PI / 4;
        u.add(u.esfera(0.06, "rosa"), Math.cos(b2) * 0.36, 0.33, Math.sin(b2) * 0.36, pas);
      }
      u.add(u.cil(0.035, 0.3, 6, "azul"), 0, 0.32, 0, pas);
      var llama = u.add(u.cono(0.06, 0.14, 6, "amarillo"), 0, 0.64, 0, pas);
      llama.castShadow = false;

      // ---- la silla, mirando a la mesa ----
      var silla = u.grupo(g); silla.position.set(1.35, 0, -1.85); silla.rotation.y = 0.62;
      var SH = 0.85;
      [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]].forEach(function (p) {
        u.add(u.caja(0.08, SH, 0.08, "madera"), p[0], 0, p[1], silla);
      });
      u.add(u.caja(0.82, 0.09, 0.82, "madera"), 0, SH, 0, silla);
      u.add(u.caja(0.7, 0.04, 0.7, "teja"), 0, SH + 0.09, 0, silla);                 // el cojín
      [-0.32, 0.32].forEach(function (x) { u.add(u.caja(0.08, 0.95, 0.08, "madera"), x, SH, -0.36, silla); });
      [0.45, 0.72].forEach(function (y) { u.add(u.caja(0.72, 0.1, 0.05, "madera"), 0, SH + y, -0.36, silla); });

      // ---- el sombrero de charro (cae con la voz) ----
      var mSom = u.mat("ocre", { unico: true });
      var som = u.grupo(silla); som.position.set(0, SH + 0.13, 0.04);
      var sg = u.grupo(som);
      u.add(u.cil(0.72, 0.05, 18, mSom, 0.66), 0, 0, 0, sg);                        // el ala
      var ala = new T.Mesh(new T.TorusGeometry(0.7, 0.06, 4, 18), mSom);
      ala.rotation.x = Math.PI / 2; ala.castShadow = true; u.add(ala, 0, 0.09, 0, sg);   // el borde que se levanta
      u.add(u.cil(0.24, 0.42, 10, mSom, 0.31), 0, 0.04, 0, sg);                     // la copa
      var tapa = u.add(u.esfera(0.24, mSom, true), 0, 0.46, 0, sg); tapa.scale.y = 0.5;
      u.add(u.cil(0.33, 0.08, 10, "oscuro", 0.33), 0, 0.06, 0, sg);                 // la toquilla
      u.add(u.cil(0.6, 0.012, 18, "amarillo"), 0, 0.055, 0, sg);                    // el bordado del ala
      sg.rotation.set(0.05, 0, -0.06);

      return function (t) {
        // la mesa y todo lo de encima caen juntos al aterrizar
        mesa.visible = silla.visible = t >= 0;
        mesa.position.y = 2.6 * (1 - u.eob(u.seg(t, 0, 0.5)));
        silla.position.y = 2.6 * (1 - u.eob(u.seg(t, 0.12, 0.62)));
        // la mano entra desde fuera y muele: dos vueltas que terminan donde empezaron, y quieta
        var e = u.eo(u.seg(t, tg - 0.35, tg));
        mano.visible = t >= tg - 0.35;
        var mov = u.eio(u.seg(t, tg, tg + 1.1)), ang = mov * Math.PI * 4, r = 0.11 * Math.sin(Math.PI * mov);
        mano.position.set(MX - 1.6 * (1 - e) + Math.cos(ang) * r - r, 0.9 * (1 - e), MZ + 1.6 * (1 - e) + Math.sin(ang) * r);
        guac.rotation.y = ang * 0.15;
        // el acento: el guacamol mientras la voz lo dice; luego el sombrero
        var gOn = u.eo(u.seg(t, tg, tg + 0.3)) * (1 - u.eo(u.seg(t, ts, ts + 0.3)));
        u.enciende(mGuac, "acento", gOn, 0.35);
        // el sombrero cae girando sobre el cojín, rebota corto y queda quieto
        var ks = u.seg(t, ts, ts + 0.55), hop = u.seg(t, ts + 0.55, ts + 0.8);
        som.visible = t >= ts;
        som.position.y = SH + 0.13 + (t < ts + 0.55 ? 2.4 * (1 - ks * ks) : 0.12 * Math.sin(Math.PI * hop));
        som.rotation.y = -2.2 * (1 - u.eo(ks));
        som.rotation.x = t < ts + 0.55 ? 0.5 * (1 - ks) : 0.05 * Math.sin(Math.PI * hop);
        u.enciende(mSom, "acento", u.eo(u.seg(t, ts + 0.45, ts + 0.75)), 0.3);
        // DOM
        if (rot) { rot.style.visibility = t >= 0.4 ? "visible" : "hidden"; rot.style.opacity = String(u.seg(t, 0.4, 0.7)); }
        var pega = function (c, p, t1, izq, dy) {
          if (!c) return;
          var a = u.seg(t, t1, t1 + 0.3), w = +c.dataset.w;
          c.style.visibility = a > 0 ? "visible" : "hidden";
          c.style.opacity = String(a);
          var x = izq ? p[0] - w * 0.6 : p[0] - w * 0.4, y = p[1] + dy;
          x = Math.max(6, Math.min(W - w - 6, x)); y = Math.max(60, Math.min(H - 110, y));
          c.style.transform = "translate(" + x.toFixed(1) + "px," + (y + 12 * (1 - u.eo(a))).toFixed(1) + "px)";
        };
        pega(chG, u.proy(-0.4 + TX + MX, TY + 0.5, 0.45 + TZ + MZ), tg + 0.15, true, 95);
        pega(chS, u.proy(-0.4 + 1.35, SH + 0.6, 0.45 - 1.85), ts + 0.6, false, -150);
      };
    }
  });
};
