// video/mesa/modulos/miniavion.js — MINIATURA 3D de la mesa (3c): unas cuadras de ciudad se levantan; un avión monomotor
// genérico low poly (ilustración: sin insignias, bandera ni matrícula) entra con la voz (`avion_dice`), cruza en diagonal
// y suelta panfletos de papel (`panfletos_dice`) que caen meciéndose y se quedan sobre techos y calles, en el acento. El
// avión frena y queda quieto en su sitio, con su rótulo. Contrato: referencias/roles/mesa-constructor.md § Miniaturas 3D.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["miniavion"] = function (el, datos, A) {
  var W = A.w, H = A.h, T = A.t || {};
  var F = 10.4, MIRA = 1.0, r6 = Math.sqrt(6);
  var n = Math.round(Number(datos.cantidad) || 18);
  n = Math.max(8, Math.min(28, n));
  var tAv = T.avion !== undefined ? Math.max(T.avion - A.t0, 0.9) : 0.9;
  var tPa = T.panfletos !== undefined ? Math.max(T.panfletos - A.t0, tAv + 0.7) : tAv + 0.9;
  var tFin = Math.max(tAv + 2.4, tPa + 1.5);
  var YV = 2.5;                       // altura del vuelo
  var S0 = -5.4, S1 = 1.7, OFF = -0.45;   // el vuelo va por la diagonal (s, YV, -s) + OFF
  function P(x, y, z) {
    var k = H / F;
    return [W / 2 + (x - z) / Math.SQRT2 * k, H / 2 - ((-x + 2 * (y - MIRA) - z) / r6) * k];
  }
  function sDe(t) {                   // dónde va el avión en el segundo t (frena al final y queda quieto)
    var k = t <= tAv ? 0 : t >= tFin ? 1 : (t - tAv) / (tFin - tAv);
    var e = 1 - Math.pow(1 - k, 2.2);
    return S0 + (S1 - S0) * e;
  }
  function pos(s) { return [s + OFF, YV, -s + OFF]; }

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: 9,
    armar: function (u) {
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
      // las manzanas: casas de teja, edificios bajos con azotea y árboles
      var eds = [], lotes = [], s = 3, colores = ["pared", "pared", "ocre", "rosa", "azul", "piedra", "pared", "amarillo"];
      [-4, -1.35, 1.35, 4].forEach(function (bx) {
        [-4, -1.35, 1.35, 4].forEach(function (bz) {
          if (Math.abs(bx) === 4 && Math.abs(bz) === 4) return;
          [[-0.45, -0.45], [0.45, 0.45], [0.45, -0.45], [-0.45, 0.45]].forEach(function (dd) {
            var ex = Math.abs(bx) === 4, ez = Math.abs(bz) === 4;
            if ((ex && dd[0] > 0) || (ez && dd[1] > 0)) return;
            var x = ex ? bx * 0.88 : bx + dd[0], z = ez ? bz * 0.88 : bz + dd[1];
            if (Math.abs(x) > 3.75 || Math.abs(z) > 3.75) return;
            var g = u.grupo(), r = u.rnd(s++), h;
            if (r > 0.84) {
              u.add(u.cil(0.06, 0.3, 6, "madera"), 0, 0, 0, g);
              u.add(u.esfera(0.3, "verde"), 0, 0.5, 0, g);
              h = 0.8;
            } else if (r > 2) {
              h = 0.42;
              var cs = u.casa(0.72, 0.72, h, colores[Math.floor(u.rnd(s++) * colores.length)], s++);
              cs.rotation.y = 0;
              u.add(cs, 0, 0, 0, g);
              h = 0.42 + 0.23;
            } else {
              h = 0.4 + u.rnd(s++) * 0.75;
              u.add(u.caja(0.72, h, 0.72, colores[Math.floor(u.rnd(s++) * colores.length)]), 0, 0, 0, g);
              u.add(u.caja(0.76, 0.05, 0.76, "canto"), 0, h, 0, g);
              if (h > 0.8) u.add(u.caja(0.22, 0.16, 0.22, "metal"), 0.12, h + 0.05, -0.1, g);
              u.add(u.caja(0.5, 0.1, 0.02, "vidrio"), 0, h * 0.62, 0.37, g);
              u.add(u.caja(0.02, 0.1, 0.5, "vidrio"), 0.37, h * 0.62, 0, g);
              h += 0.05;
            }
            eds.push(u.add(g, x, 0, z));
            lotes.push({x: x, z: z, h: h});
          });
        });
      });
      function suelo(x, z) {             // la altura donde se posa un panfleto (techo, copa o calle)
        for (var i = 0; i < lotes.length; i++) {
          var L = lotes[i];
          if (Math.abs(x - L.x) < 0.36 && Math.abs(z - L.z) < 0.36) return L.h + 0.02;
        }
        return 0.04;
      }

      // el avión: monomotor genérico, mirando a +x; sin insignias, bandera ni matrícula
      var av = u.grupo();
      var fus = u.add(u.cil(0.15, 1.3, 8, "gris", 0.06), -0.72, 0, 0, av); fus.rotation.z = -Math.PI / 2;
      var mot = u.add(u.cil(0.17, 0.2, 8, "metal", 0.15), 0.58, 0, 0, av); mot.rotation.z = -Math.PI / 2;
      var nar = u.add(u.cono(0.09, 0.14, 8, "oscuro"), 0.78, 0, 0, av); nar.rotation.z = -Math.PI / 2;
      u.add(u.caja(0.025, 0.62, 0.07, "oscuro"), 0.86, -0.31, 0, av);
      var hel = u.add(u.caja(0.025, 0.62, 0.07, "oscuro"), 0.86, 0, 0, av);
      hel.geometry.translate(0, -0.31, 0); hel.rotation.x = Math.PI / 2;
      u.add(u.caja(0.42, 0.045, 2.0, "gris"), 0.12, -0.07, 0, av);         // ala baja
      u.add(u.caja(0.44, 0.02, 0.12, "oscuro"), 0.12, -0.03, 0.94, av);   // puntas de ala
      u.add(u.caja(0.44, 0.02, 0.12, "oscuro"), 0.12, -0.03, -0.94, av);
      u.add(u.caja(0.36, 0.12, 0.2, "vidrio"), 0.22, 0.1, 0, av);          // cabina
      u.add(u.caja(0.24, 0.03, 0.72, "gris"), -0.66, 0.0, 0, av);          // estabilizador
      u.add(u.caja(0.26, 0.3, 0.03, "gris"), -0.66, 0.02, 0, av);          // deriva, lisa: sin bandera
      [0.27, -0.27].forEach(function (z) {                                 // tren fijo
        u.add(u.caja(0.03, 0.16, 0.03, "oscuro"), 0.22, -0.26, z, av);
        var w = u.add(u.cil(0.06, 0.04, 8, "oscuro"), 0.22, -0.26, z - 0.02, av); w.rotation.x = Math.PI / 2;
      });
      av.rotation.y = Math.atan2(1, 1);   // rumbo de la diagonal (+x, -z)
      av.scale.set(1.6, 1.6, 1.6);

      // los panfletos: hojas que salen del avión, caen meciéndose y se posan; son lo que la voz nombra (acento)
      var mP = u.mat("acento", {unico: true});
      mP.emissive.copy(u.c("acento")); mP.emissiveIntensity = 0.25;
      var panf = [];
      for (var i = 0; i < n; i++) {
        var tr = tPa + (i / Math.max(1, n - 1)) * 1.3;
        var r0 = pos(sDe(tr));
        var dx = 0.35 + u.rnd(100 + i) * 0.5, lat = (u.rnd(200 + i) - 0.5) * 2.2;
        var lx = r0[0] + dx * 0.7 + lat * 0.7, lz = r0[2] - dx * 0.7 + lat * 0.7;
        lx = Math.max(-3.8, Math.min(3.8, lx)); lz = Math.max(-3.8, Math.min(3.8, lz));
        var hoja = u.caja(0.36, 0.015, 0.26, mP);
        var p = u.add(hoja, r0[0], r0[1] - 0.2, r0[2]);
        panf.push({o: p, tr: tr, dur: 1.0 + u.rnd(300 + i) * 0.35, a: r0, b: [lx, suelo(lx, lz), lz],
                   ry: u.rnd(400 + i) * 3, f: 6 + u.rnd(500 + i) * 4, ph: u.rnd(600 + i) * 6});
      }

      return function (t) {
        eds.forEach(function (e, i) { u.crece(e, t, 0.12 + (i % 7) * 0.05 + Math.floor(i / 7) * 0.06, 0.35); });
        var q = pos(sDe(t));
        av.visible = t >= tAv;
        av.position.set(q[0], q[1], q[2]);
        // un balanceo leve que muere al frenar (nada se mueve después de tFin)
        var vivo = 1 - u.seg(t, tFin - 0.8, tFin);
        av.rotation.x = Math.sin((t - tAv) * 2.4) * 0.06 * vivo * (t >= tAv ? 1 : 0);
        panf.forEach(function (pf) {
          var k = u.seg(t, pf.tr, pf.tr + pf.dur);
          pf.o.visible = t >= pf.tr;
          var m = 1 - k, kk = 1 - Math.pow(1 - k, 1.6), ts = t - pf.tr;
          var sway = Math.sin(ts * pf.f + pf.ph) * 0.18 * m;
          pf.o.position.set(pf.a[0] + (pf.b[0] - pf.a[0]) * kk + sway,
                            (pf.a[1] - 0.2) + (pf.b[1] - (pf.a[1] - 0.2)) * k,
                            pf.a[2] + (pf.b[2] - pf.a[2]) * kk - sway);
          pf.o.rotation.set(Math.sin(ts * pf.f + pf.ph) * 0.7 * m, pf.ry + ts * 2 * m, Math.cos(ts * pf.f * 0.8 + pf.ph) * 0.6 * m);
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
  var piezas = [];
  if (datos.rotulo) {
    var fin = pos(S1), xy = P(fin[0], fin[1] + 0.9, fin[2]);
    var txt = String(datos.rotulo), ancho = Math.round(txt.length * 38 * 0.43) + 24;
    var x = Math.max(4, Math.min(W - ancho - 4, xy[0] - ancho / 2));
    piezas.push([div("left:" + Math.round(x) + "px;top:" + Math.round(Math.max(4, xy[1] - 58)) + "px;padding:5px 12px;" +
      "white-space:nowrap;background:var(--papel);color:var(--tinta);font:800 38px/1 'Archivo',sans-serif;font-stretch:62%;" +
      "text-transform:uppercase;box-shadow:0 6px 14px rgba(0,0,0,.45);transform:rotate(-2deg)", txt), tFin - 0.5]);
  }
  if (datos.texto) piezas.push([div("right:6px;bottom:6px;max-width:" + Math.round(W * 0.55) + "px;text-align:right;" +
    "font:800 40px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--papel);" +
    "border-bottom:4px solid var(--acento);padding-bottom:4px", datos.texto), tPa + 1.4]);
  piezas.push([div("left:8px;bottom:8px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración · no a escala"), 0.4]);
  piezas.forEach(function (pz) {
    if (A.ya) { A.tl.set(pz[0], {opacity: 1}, 0); return; }
    A.tl.fromTo(pz[0], {opacity: 0, y: 10}, {opacity: 1, y: 0, duration: 0.3, ease: "power3.out", immediateRender: true}, A.t0 + pz[1]);
  });
};
