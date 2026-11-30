// video/mesa/modulos/minilocales.js — MINIATURA 3D de la mesa (3c): locales low poly que brotan, uno por unidad, en 1 a 3
// hileras sobre su acera cuando la voz nombra cada grupo (`grupo1_dice`…); al lado de cada hilera, su contador sube hasta
// la cantidad exacta con su rótulo. La hilera que la voz dice lleva el toldo y la cifra en el acento. Ilustración sin marca.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minilocales"] = function (el, datos, A) {
  var ENC = 9.6, MIRA = 0.2, TH = Math.PI / 4, CS = Math.cos(TH), SN = Math.sin(TH);
  var G = (Array.isArray(datos.grupos) ? datos.grupos : []).slice(0, 3).map(function (g, i) {
    g = g || {};
    var n = Number(g.cantidad);
    if (!isFinite(n) || n < 0) n = 0;
    var r = String(g.rotulo || "");
    var f = String(g.forma || "").toLowerCase();
    if (f !== "bistro" && f !== "cafe" && f !== "quiosco") {
      var rl = r.toLowerCase();
      f = /quiosc|kiosc|carr|stand/.test(rl) ? "quiosco" : /bistr|restaur/.test(rl) ? "bistro" : /caf/.test(rl) ? "cafe" : ["bistro", "cafe", "quiosco"][i % 3];
    }
    return { n: n, dib: Math.max(n > 0 ? 1 : 0, Math.min(12, Math.round(n))), rotulo: r, forma: f };
  });
  var NG = G.length;
  var maxDib = 1;
  G.forEach(function (g) { maxDib = Math.max(maxDib, g.dib); });
  var S = Math.min(0.98, 6.4 / maxDib);            // paso entre locales a lo largo de la hilera
  var K = Math.min(1, S / 0.98);                    // escala de cada local si la hilera es larga
  var FILA = 3.0;                                  // separación entre hileras (local z → pantalla abajo)
  var X0 = -6.1;                                    // dónde empieza cada hilera (local x → pantalla derecha)
  var Z0 = -FILA * (NG - 1) / 2;

  // cuándo brota cada hilera: su _dice o un escalonado desde la llegada
  var tg = [];
  for (var i = 0; i < NG; i++) {
    var k = "grupo" + (i + 1);
    var v = (A.t && A.t[k] !== undefined) ? Math.max(A.t[k] - A.t0, 0.25) : 0.4 + i * 1.6;
    if (i > 0) v = Math.max(v, tg[i - 1] + 0.3);
    tg.push(v);
  }
  var paso = G.map(function (g) { return g.dib > 1 ? Math.min(0.16, 1.1 / (g.dib - 1)) : 0; });
  var fin = G.map(function (g, i) { return tg[i] + Math.max(0, g.dib - 1) * paso[i] + 0.35; });

  var fmt = function (x) { return String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); };
  function div(css, txt, padre) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    (padre || el).appendChild(d);
    return d;
  }
  // los contadores (DOM, pegados al final de cada hilera con u.proy)
  var R = G.map(function (g) {
    var c = div("position:absolute;left:0;top:0;display:flex;align-items:center;gap:14px;opacity:0;white-space:nowrap");
    var num = div("font:800 84px/.86 'Archivo',sans-serif;font-stretch:62%;color:var(--papel);min-width:44px;text-align:right", "0", c);
    var rot = div("font:800 34px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--papel);white-space:normal;width:210px", g.rotulo, c);
    return { c: c, num: num, rot: rot };
  });
  div("position:absolute;left:6px;bottom:4px;font:600 15px/1 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--papel);opacity:.55", "Ilustración");
  if (datos.fuente) div("position:absolute;right:6px;bottom:4px;max-width:" + Math.round(A.w * 0.7) + "px;text-align:right;font:500 15px/1.2 'JetBrains Mono',monospace;letter-spacing:.04em;color:var(--papel);opacity:.55", "Fuente: " + String(datos.fuente));

  // local (de la hilera) → mundo: el conjunto está girado 45° para que las hileras corran de izquierda a derecha
  var mundoDe = function (x, y, z) { return [x * CS + z * SN, y, -x * SN + z * CS]; };

  MESA_3D(el, A, {
    encuadre: ENC, mira: MIRA, giro: 12,
    armar: function (u) {
      var T = u.THREE;
      var raiz = u.grupo();
      raiz.rotation.y = TH;
      var pared = u.mat("pared"), oscuro = u.mat("oscuro"), vidrio = u.mat("vidrio"), madera = u.mat("madera"),
          teja = u.mat("teja"), metal = u.mat("metal"), papel = u.mat("papel"), piedra = u.mat("piedra");
      var colToldo = ["rosa", "ocre", "azul"];
      var filas = [];

      function bistro(g, toldo, s) {
        u.add(u.caja(0.82, 0.62, 0.7, pared), 0, 0, 0, g);
        u.add(u.caja(0.9, 0.08, 0.78, oscuro), 0, 0.62, 0, g);                         // la cornisa
        u.add(u.caja(0.24, 0.4, 0.03, madera), -0.2, 0, 0.36, g);                      // la puerta
        u.add(u.caja(0.32, 0.26, 0.03, vidrio), 0.17, 0.14, 0.36, g);                  // la vitrina
        var t = u.add(u.caja(0.86, 0.04, 0.32, toldo), 0, 0.5, 0.48, g);               // el toldo
        t.rotation.x = 0.42;
        u.add(u.cil(0.1, 0.03, 7, papel), 0.24, 0.24, 0.66, g);                        // la mesita de afuera
        u.add(u.cil(0.02, 0.24, 5, metal), 0.24, 0, 0.66, g);
        g.rotation.y = (u.rnd(s) - 0.5) * 0.12;
      }
      function cafe(g, toldo, s) {
        u.add(u.caja(0.8, 0.82, 0.68, pared), 0, 0, 0, g);
        u.add(u.techo(0.8, 0.68, 0.42, teja), 0, 0.82, 0, g);                         // el techo de teja
        u.add(u.caja(0.56, 0.36, 0.03, vidrio), 0, 0.1, 0.35, g);                      // el ventanal
        u.add(u.caja(0.18, 0.5, 0.03, madera), 0.27, 0, 0.352, g);                     // la puerta
        var t = u.add(u.caja(0.84, 0.04, 0.28, toldo), 0, 0.58, 0.45, g);
        t.rotation.x = 0.38;
        u.add(u.caja(0.3, 0.12, 0.03, papel), -0.18, 0.66, 0.36, g);                   // el letrero, sin texto
        g.rotation.y = (u.rnd(s) - 0.5) * 0.12;
      }
      function quiosco(g, toldo, s) {
        u.add(u.caja(0.64, 0.4, 0.48, pared), 0, 0, 0, g);                            // el mostrador
        u.add(u.caja(0.7, 0.05, 0.54, madera), 0, 0.4, 0, g);
        u.add(u.caja(0.16, 0.14, 0.12, metal), -0.12, 0.45, -0.05, g);                 // la máquina de café
        u.add(u.cil(0.035, 0.06, 6, papel), 0.12, 0.45, 0.08, g);                      // la tacita
        [-0.3, 0.3].forEach(function (x) { [-0.22, 0.22].forEach(function (z) {
          u.add(u.cil(0.025, 0.42, 5, oscuro), x, 0.45, z, g);                         // los postes
        }); });
        u.add(u.techo(0.7, 0.56, 0.32, toldo), 0, 0.86, 0, g);                // el techito
        u.add(u.caja(0.66, 0.04, 0.03, toldo), 0, 0.2, 0.25, g);                       // la franja del mostrador
        g.rotation.y = (u.rnd(s) - 0.5) * 0.12;
      }
      var dibuja = { bistro: bistro, cafe: cafe, quiosco: quiosco };

      G.forEach(function (gr, i) {
        var z = Z0 + i * FILA;
        var largo = Math.max(1, gr.dib) * S + 0.5;
        var acera = new T.Group();
        u.add(u.caja(largo, 0.12, 1.5, piedra), 0, 0, 0, acera);
        u.add(u.caja(largo, 0.05, 0.12, u.mat("canto")), 0, 0.12, 0.69, acera);        // el bordillo
        u.add(acera, X0 + largo / 2 - 0.25, -0.12, z, raiz);
        var toldo = u.mat(colToldo[i % 3], { unico: true });
        var L = [];
        for (var j = 0; j < gr.dib; j++) {
          var g = new T.Group();
          dibuja[gr.forma](g, toldo, i * 13 + j + 1);
          g.scale.set(K, K, K);
          u.add(g, X0 + 0.25 + j * S, 0, z - 0.1, raiz);
          L.push(g);
        }
        filas.push({ acera: acera, L: L, toldo: toldo, z: z, xFin: X0 + gr.dib * S + 0.15 });
      });

      return function (t) {
        // la hilera que la voz está diciendo: la última que ya brotó
        var activa = -1;
        for (var i = 0; i < NG; i++) if (t >= tg[i]) activa = i;
        filas.forEach(function (f, i) {
          var gr = G[i];
          f.acera.visible = t >= tg[i] - 0.2;
          f.acera.scale.x = Math.max(0.001, u.eo(u.seg(t, tg[i] - 0.2, tg[i] + 0.1)));
          var brotados = 0;
          f.L.forEach(function (o, j) {
            var tj = tg[i] + j * paso[i];
            var k = u.eob(u.seg(t, tj, tj + 0.32));
            o.visible = t >= tj;
            o.scale.set(K * Math.max(0.001, k), K * Math.max(0.001, k), K * Math.max(0.001, k));
            if (t >= tj + 0.2) brotados++;
          });
          var luz = (i === activa) ? u.seg(t, tg[i], tg[i] + 0.25) : (i < activa ? 1 - u.seg(t, tg[i + 1], tg[i + 1] + 0.25) : 0);
          u.enciende(f.toldo, null, luz, 0.25);
          var r = R[i];
          var w = mundoDe(f.xFin + 0.2, 0.3, f.z + 0.1);
          var p = u.proy(w[0], w[1], w[2]);
          var izq = A.w - 300;   // la columna fija de los contadores, a la derecha de las hileras
          r.c.style.left = Math.round(izq) + "px";
          r.c.style.top = Math.round(p[1] - 52) + "px";
          r.c.style.opacity = String(u.seg(t, tg[i], tg[i] + 0.2));
          var listo = t >= fin[i];
          r.num.textContent = fmt(listo ? gr.n : (gr.dib ? gr.n * brotados / gr.dib : 0));
          r.num.style.color = luz > 0.5 ? "var(--acento)" : "var(--papel)";
        });
      };
    }
  });
};
