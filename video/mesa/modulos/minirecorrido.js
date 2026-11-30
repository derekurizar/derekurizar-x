// video/mesa/modulos/minirecorrido.js — MINIATURA 3D de la mesa (3c): unas cuadras en miniatura (calles con su raya,
// manzanas de casas y árboles) que se levantan; un bus, un carro o una moto low poly sale de A cuando la voz lo dice
// (`sale_dice`) y llega a B (`llega_dice`) dejando la ruta trazada en el acento. Ilustración: la traza es un esquema,
// nunca el trazado real de las calles. Contrato: referencias/roles/mesa-constructor.md § Miniaturas 3D.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minirecorrido"] = function (el, datos, A) {
  var W = A.w, H = A.h, T = A.t || {};
  var veh = {bus: 1, carro: 1, moto: 1}[datos.vehiculo] ? datos.vehiculo : "bus";
  var F = 9.8, MIRA = 0.62, r6 = Math.sqrt(6);
  var tSale = T.sale !== undefined ? Math.max(T.sale - A.t0, 1.3) : 1.6;
  var tLlega = T.llega !== undefined ? Math.max(T.llega - A.t0, tSale + 1.2) : tSale + 2.6;
  function P(x, y, z) {
    var k = H / F;
    return [W / 2 + (x - z) / Math.SQRT2 * k, H / 2 - ((-x + 2 * (y - MIRA) - z) / r6) * k];
  }
  var RUTA = [[-3.6, 2.7], [-2.7, 2.7], [-2.7, 0], [0, 0], [0, -2.7], [2.7, -2.7], [2.7, -3.6]];

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: 10,
    armar: function (u) {
      var V = u.THREE.Vector3;
      u.base(8, 8);
      // las calles (asfalto con su raya discontinua)
      var C = [-2.7, 0, 2.7];
      C.forEach(function (c) {
        u.add(u.caja(8, 0.02, 0.7, "oscuro"), 0, 0, c);
        u.add(u.caja(0.7, 0.021, 8, "oscuro"), c, 0, 0);
        for (var d = -3.7; d < 3.8; d += 0.62) {
          if (C.some(function (o) { return Math.abs(d - o) < 0.45; })) continue;
          u.add(u.caja(0.26, 0.025, 0.04, "papel"), d, 0, c);
          u.add(u.caja(0.04, 0.025, 0.26, "papel"), c, 0, d);
        }
      });
      // las manzanas: casas y edificios bajos con su azotea, y árboles en algunos lotes
      var eds = [], s = 1, colores = ["pared", "pared", "ocre", "rosa", "azul", "piedra", "pared", "amarillo"];
      [-4, -1.35, 1.35, 4].forEach(function (bx) {
        [-4, -1.35, 1.35, 4].forEach(function (bz) {
          if (Math.abs(bx) === 4 && Math.abs(bz) === 4) return;
          [[-0.45, -0.45], [0.45, 0.45], [0.45, -0.45], [-0.45, 0.45]].forEach(function (dd) {
            var ex = Math.abs(bx) === 4, ez = Math.abs(bz) === 4;   // la franja del borde (3.05–4) cabe un solo lote
            if ((ex && dd[0] > 0) || (ez && dd[1] > 0)) return;
            var x = ex ? bx * 0.88 : bx + dd[0], z = ez ? bz * 0.88 : bz + dd[1];
            if (Math.abs(x) > 3.75 || Math.abs(z) > 3.75) return;
            var g = u.grupo();
            if (u.rnd(s++) > 0.82) {
              u.add(u.cil(0.06, 0.3, 6, "madera"), 0, 0, 0, g);
              u.add(u.esfera(0.3, "verde"), 0, 0.5, 0, g);
            } else {
              var h = 0.35 + u.rnd(s++) * 1.25;
              u.add(u.caja(0.72, h, 0.72, colores[Math.floor(u.rnd(s++) * colores.length)]), 0, 0, 0, g);
              u.add(u.caja(0.76, 0.05, 0.76, "canto"), 0, h, 0, g);
              if (h > 0.9) u.add(u.caja(0.22, 0.16, 0.22, "metal"), 0.12, h + 0.05, -0.1, g);
              u.add(u.caja(0.5, 0.1, 0.02, "vidrio"), 0, h * 0.62, 0.37, g);
              u.add(u.caja(0.02, 0.1, 0.5, "vidrio"), 0.37, h * 0.62, 0, g);
            }
            eds.push(u.add(g, x, 0, z));
          });
        });
      });

      // la ruta: tramos en el acento que se estiran detrás del vehículo
      var ruta = RUTA.map(function (p) { return new V(p[0], 0.05, p[1]); });
      var mRuta = u.mat("acento", {unico: true});
      mRuta.emissive.copy(u.c("acento")); mRuta.emissiveIntensity = 0.3;
      var tramos = [], L = 0;
      for (var i = 0; i < ruta.length - 1; i++) {
        var a = ruta[i], b = ruta[i + 1], l = a.distanceTo(b);
        var ang = Math.atan2(-(b.z - a.z), b.x - a.x);
        var m = u.caja(1, 0.05, 0.16, mRuta);
        m.geometry.translate(0.5, 0, 0);
        m.rotation.y = ang;
        u.add(m, a.x, 0.025, a.z);
        tramos.push({a: a, b: b, l: l, d: L, ang: ang, m: m});
        L += l;
      }

      // el vehículo, mirando a +x
      var v = u.grupo();
      var rueda = function (x, z, r) { var w = u.add(u.cil(r, 0.06, 8, "oscuro"), x, r, z - 0.03, v); w.rotation.x = Math.PI / 2; return w; };
      if (veh === "bus") {
        u.add(u.caja(1.0, 0.4, 0.42, "azul"), 0, 0.08, 0, v);
        u.add(u.caja(0.92, 0.13, 0.44, "vidrio"), -0.02, 0.27, 0, v);
        u.add(u.caja(0.06, 0.2, 0.36, "vidrio"), 0.49, 0.24, 0, v);
        u.add(u.caja(1.02, 0.05, 0.44, "papel"), 0, 0.48, 0, v);
        u.add(u.caja(0.3, 0.08, 0.22, "metal"), -0.2, 0.53, 0, v);
        [-0.32, 0.3].forEach(function (x) { rueda(x, 0.22, 0.09); rueda(x, -0.16, 0.09); });
      } else if (veh === "carro") {
        u.add(u.caja(0.7, 0.18, 0.34, "rosa"), 0, 0.07, 0, v);
        u.add(u.caja(0.38, 0.15, 0.3, "vidrio"), -0.05, 0.25, 0, v);
        u.add(u.caja(0.3, 0.03, 0.31, "rosa"), -0.05, 0.4, 0, v);
        [-0.22, 0.22].forEach(function (x) { rueda(x, 0.18, 0.07); rueda(x, -0.12, 0.07); });
      } else {
        u.add(u.caja(0.42, 0.1, 0.1, "oscuro"), 0, 0.12, 0, v);
        u.add(u.caja(0.16, 0.1, 0.12, "rosa"), 0.08, 0.2, 0, v);
        rueda(0.18, 0.06, 0.08); rueda(-0.18, 0.06, 0.08);
        u.add(u.cil(0.07, 0.24, 6, "ocre"), -0.05, 0.24, 0, v);
        u.add(u.esfera(0.08, "oscuro"), -0.04, 0.55, 0, v);
      }

      // los alfileres de A y B
      var pin = function (x, z) {
        var g = u.grupo();
        u.add(u.cil(0.035, 0.85, 6, "oscuro"), 0, 0, 0, g);
        u.add(u.esfera(0.19, "papel"), 0, 0.95, 0, g);
        return u.add(g, x, 0, z);
      };
      var pA = pin(RUTA[0][0], RUTA[0][1]), pB = pin(RUTA[RUTA.length - 1][0], RUTA[RUTA.length - 1][1]);

      return function (t) {
        eds.forEach(function (e, i) { u.crece(e, t, 0.15 + (i % 7) * 0.05 + Math.floor(i / 7) * 0.07, 0.35); });
        u.cae(pA, t, 0.9, 1.8, 0.4);
        u.cae(pB, t, 1.05, 1.8, 0.4);
        var kk = u.eio(u.seg(t, tSale, tLlega)), d = kk * L;
        var pos = ruta[0], ang = tramos[0].ang;
        tramos.forEach(function (tr, i) {
          var f = u.clamp((d - tr.d) / tr.l);
          tr.m.visible = f > 0;
          tr.m.scale.x = Math.max(0.001, f * tr.l);
          if (d >= tr.d && (d <= tr.d + tr.l || i === tramos.length - 1)) { pos = tr.a.clone().lerp(tr.b, f); ang = tr.ang; }
        });
        v.position.set(pos.x, 0.02, pos.z);
        v.rotation.y = ang;
        v.visible = t >= 1.0;
        if (t < 1.4) v.position.y = 0.02 + 1.2 * (1 - u.eob(u.seg(t, 1.0, 1.4)));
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
    "text-transform:uppercase;box-shadow:0 6px 14px rgba(0,0,0,.45);";
  function chip(txt, p, extra) {
    var xy = P(p[0], 1.35, p[1]), ancho = Math.round(String(txt).length * 34 * 0.43) + 22;
    var x = Math.max(4, Math.min(W - ancho - 4, xy[0] - ancho / 2));
    return div("left:" + Math.round(x) + "px;top:" + Math.round(Math.max(4, xy[1] - 50)) + "px;" + CHIP + extra, txt);
  }
  var piezas = [];
  if (datos.desde) piezas.push([chip(datos.desde, RUTA[0], "color:var(--papel)"), 1.1]);
  if (datos.hasta) piezas.push([chip(datos.hasta, RUTA[RUTA.length - 1], "color:var(--papel);border-bottom:4px solid var(--acento)"), tLlega - 0.05]);
  if (datos.texto) piezas.push([div("right:6px;bottom:6px;max-width:" + Math.round(W * 0.4) + "px;text-align:right;" +
    "font:800 38px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--papel)", datos.texto), tLlega + 0.25]);
  piezas.push([div("left:8px;bottom:8px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración · no a escala"), 0.4]);
  piezas.forEach(function (pz) {
    if (A.ya) { A.tl.set(pz[0], {opacity: 1}, 0); return; }
    A.tl.fromTo(pz[0], {opacity: 0, y: 10}, {opacity: 1, y: 0, duration: 0.3, ease: "power3.out", immediateRender: true}, A.t0 + pz[1]);
  });
};
