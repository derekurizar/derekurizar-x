// video/mesa/modulos/minisucursales.js — MINIATURA 3D de la mesa (3c): dos o tres grupos de locales genéricos (fachada,
// toldo a rayas, rótulo sin marca) que se levantan uno por uno, contando, hasta su cantidad cuando la voz dice la cifra de
// cada grupo (`grupo1_dice`…); encima de cada grupo su contador y su rótulo (país, ciudad, año). El grupo `destaca` pasa al
// acento (toldos y cifra) al completarse. Ilustración: no son los locales reales.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minisucursales"] = function (el, datos, A) {
  var grupos = (datos.grupos || []).slice(0, 3);
  var n = grupos.length;
  var tt = A.t || {};
  var MAXK = 30;
  var destaca = datos.destaca != null ? String(datos.destaca) : null;
  var tD = tt.destaca !== undefined ? tt.destaca - A.t0 : null;

  function div(css, txt, padre) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    (padre || el).appendChild(d);
    return d;
  }

  var PX = 0.92, PZ = 0.86, GAP = 1.5;
  var info = grupos.map(function (g, i) {
    var cant = Math.max(0, Math.round(Number(g.cantidad) || 0));
    var cada = Math.max(1, Math.ceil(cant / MAXK));
    var k = Math.max(1, Math.ceil(cant / cada));
    var cols = Math.min(k, Math.ceil(Math.sqrt(k * 1.25)));
    var filas = Math.ceil(k / cols);
    var c = "grupo" + (i + 1);
    var t = tt[c] !== undefined ? Math.max(tt[c] - A.t0, 0.25) : 0.3 + i * 1.9;
    var caja = div("position:absolute;left:0;top:0;width:260px;text-align:center;opacity:0;white-space:nowrap");
    var cif = div("font:800 64px/.9 'Archivo',sans-serif;font-stretch:62%;color:var(--papel)", "0", caja);
    var rot = g.rotulo ? div("margin-top:6px;font:600 34px/1 'Archivo',sans-serif;font-stretch:62%;letter-spacing:.04em;text-transform:uppercase;color:var(--papel);opacity:.8", String(g.rotulo), caja) : null;
    return {cant: cant, cada: cada, k: k, cols: cols, filas: filas, t: t, caja: caja, cif: cif, rot: rot,
            ancho: cols * PX, hondo: filas * PZ, acento: destaca !== null && String(g.rotulo) === destaca};
  });
  var total = 0;
  info.forEach(function (o) { total += o.ancho; });
  total += GAP * Math.max(0, n - 1);
  var hondoMax = 0;
  info.forEach(function (o) { if (o.hondo > hondoMax) hondoMax = o.hondo; });

  div("position:absolute;right:6px;bottom:2px;font:500 20px/1 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--papel);opacity:.55", "Ilustración");

  MESA_3D(el, A, {
    encuadre: Math.max(6.6, total * 0.86), mira: 0.2, giro: 10,
    armar: function (u) {
      var C = Math.cos(Math.PI / 4), S = Math.sin(Math.PI / 4);
      var aMundo = function (x, z) { return [x * C + z * S, -x * S + z * C]; };   // de la fila (giro π/4) al mundo
      var fila = u.grupo();
      fila.rotation.y = Math.PI / 4;   // los grupos de izquierda a derecha en pantalla; las fachadas miran a la cámara
      var pared = u.mat("pared"), oscuro = u.mat("oscuro"), madera = u.mat("madera"), vidrio = u.mat("vidrio", {roughness: 0.2, metalness: 0.3});
      var piedra = u.mat("piedra"), teja = u.mat("teja");
      var acToldo = u.mat("teja", {unico: true}), acRot = u.mat("madera", {unico: true});
      var T = u.THREE;
      function local(mt, mr) {
        var g = new T.Group();
        u.add(u.caja(0.7, 0.05, 0.62, piedra), 0, 0, 0, g);                 // zócalo
        u.add(u.caja(0.64, 0.58, 0.54, pared), 0, 0.05, 0, g);              // cuerpo
        u.add(u.caja(0.66, 0.03, 0.56, piedra), 0, 0.63, 0, g);             // azotea clara
        u.add(u.caja(0.7, 0.07, 0.04, oscuro), 0, 0.63, 0.29, g);           // pretil del frente
        u.add(u.caja(0.52, 0.15, 0.05, mr), 0, 0.46, 0.28, g);              // rótulo sin marca
        u.add(u.caja(0.36, 0.22, 0.03, vidrio), -0.1, 0.07, 0.275, g);      // vitrina
        u.add(u.caja(0.13, 0.27, 0.03, oscuro), 0.2, 0.05, 0.275, g);       // puerta
        for (var r = 0; r < 4; r++) {                                       // toldo a rayas, inclinado
          var s = u.caja(0.16, 0.025, 0.2, r % 2 ? pared : mt);
          s.rotation.x = 0.5;
          u.add(s, -0.24 + r * 0.16, 0.33, 0.34, g);
        }
        return g;
      }
      var x0 = -total / 2;
      var pilas = info.map(function (o) {
        var cx = x0 + o.ancho / 2;
        x0 += o.ancho + GAP;
        var m = aMundo(cx, 0);
        var b = u.base(o.ancho + 0.3, hondoMax + 0.3);
        b.position.set(m[0], 0, m[1]);
        b.rotation.y = Math.PI / 4;
        var locs = [];
        for (var j = 0; j < o.k; j++) {
          var fi = Math.floor(j / o.cols), co = j % o.cols;
          var lx = cx - o.ancho / 2 + PX * (co + 0.5);
          var lz = -hondoMax / 2 + PZ * (fi + 0.5) + (hondoMax - o.hondo);
          var L = local(o.acento ? acToldo : teja, o.acento ? acRot : madera);
          u.add(L, lx, 0, lz, fila);
          locs.push(L);
        }
        var top = aMundo(cx, -hondoMax / 2);
        return {locs: locs, cx: cx, top: top};
      });
      return function (t) {
        var kAc = 0, oAc = null;
        pilas.forEach(function (p, i) {
          var o = info[i];
          var paso = Math.min(0.09, 1.4 / o.k);
          var puestos = 0;
          p.locs.forEach(function (L, j) {
            var tj = o.t + j * paso;
            u.cae(L, t, tj, 1.4, 0.3);
            if (t >= tj + 0.22) puestos++;
          });
          var fin = o.t + (o.k - 1) * paso + 0.3;
          var kc = u.eo(u.seg(t, o.t, o.t + 0.3));
          var cuenta = puestos >= o.k ? o.cant : Math.min(o.cant, puestos * o.cada);
          o.cif.textContent = String(cuenta);
          var q = u.proy(p.top[0], 1.15, p.top[1]);
          var alto = o.rot ? 104 : 62;
          o.caja.style.left = (q[0] - 130).toFixed(1) + "px";
          o.caja.style.top = (q[1] - alto + (1 - kc) * 12).toFixed(1) + "px";
          o.caja.style.opacity = String(kc);
          if (o.acento) {
            var ini = tD !== null ? Math.max(tD, fin) : fin + 0.1;
            kAc = u.seg(t, ini, ini + 0.35);
            oAc = o;
          }
        });
        u.enciende(acToldo, "acento", kAc, 0.25);
        u.enciende(acRot, "acento", kAc, 0.25);
        if (oAc) {
          var col = kAc > 0.5 ? "var(--acento)" : "var(--papel)";
          oAc.cif.style.color = col;
          if (oAc.rot) oAc.rot.style.color = col;
        }
      };
    }
  });
};
