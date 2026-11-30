// video/mesa/modulos/minitiendas.js — MINIATURA 3D de la mesa (3c): tiendas genéricas iguales (fachada, toldo a rayas,
// rótulo sin marca) que brotan una a una en filas sobre una losa cuando la voz dice la cifra (`cantidad_dice`), mientras
// un contador sube hasta la cantidad exacta. La última, la que la voz nombra, cae un instante después, pasa al acento y
// queda con su etiqueta (`destaca_texto`). Más de 48 se dibujan en tandas (cada local = varias); el contador llega exacto.
// Ilustración: no son las tiendas reales. Contrato: referencias/roles/mesa-constructor.md § Miniaturas.
// m398 (2026-11-20): la losa ocupa solo la rejilla y crece con la primera tienda (antes dominaba la pieza vacía), las
// tiendas son más altas (ALTO) y el contador vive en su franja de arriba, fuera de donde caen (FRANJA).
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minitiendas"] = function (el, datos, A) {
  var tt = A.t || {};
  var MAXK = 48;
  var cant = Math.max(1, Math.round(Number(datos.cantidad) || 1));
  var cada = Math.max(1, Math.ceil(cant / MAXK));
  var k = Math.max(1, Math.ceil(cant / cada));
  var cols = Math.min(k, Math.max(3, Math.ceil(Math.sqrt(k * 1.6))));
  var filas = Math.ceil(k / cols);
  var tC = tt.cantidad !== undefined ? Math.max(tt.cantidad - A.t0, 0.25) : 0.3;
  var paso = Math.min(0.07, 2.0 / Math.max(1, k - 1));
  var tUlt = tC + Math.max(0, k - 2) * paso + 0.45;             // la última cae aparte, un respiro después
  var tAc = tt.destaca !== undefined ? Math.max(tt.destaca - A.t0, tUlt + 0.35) : tUlt + 0.4;

  function div(css, txt, padre) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    (padre || el).appendChild(d);
    return d;
  }

  // el contador, arriba a la izquierda: el dato es lo más grande
  var caja = div("position:absolute;z-index:3;left:8px;top:4px;opacity:0;white-space:nowrap");
  var cif = div("font:800 96px/.88 'Archivo',sans-serif;font-stretch:62%;color:var(--papel)", "0", caja);
  if (datos.rotulo) div("margin-top:4px;font:600 36px/1 'Archivo',sans-serif;font-stretch:62%;letter-spacing:.05em;text-transform:uppercase;color:var(--papel);opacity:.8", String(datos.rotulo), caja);
  if (cada > 1) div("margin-top:6px;font:500 20px/1 'JetBrains Mono',monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--papel);opacity:.55", "cada local = " + cada, caja);

  // la etiqueta de la última, pegada a su punto 3D
  var etq = null, linea = null;
  if (datos.destaca_texto) {
    var txt = String(datos.destaca_texto);
    var ancho = Math.min(560, Math.round(txt.length * 17.5 + 40));
    etq = div("position:absolute;z-index:3;left:0;top:0;width:" + ancho + "px;box-sizing:border-box;padding:8px 14px 9px;background:var(--papel);color:var(--tinta);font:700 36px/1 'Archivo',sans-serif;font-stretch:62%;letter-spacing:.03em;text-transform:uppercase;white-space:nowrap;text-align:center;border-left:6px solid var(--acento);box-shadow:0 6px 14px rgba(0,0,0,.35);opacity:0", txt);
    etq.dataset.ancho = String(ancho);
    linea = div("position:absolute;z-index:3;left:0;top:0;width:3px;height:0;background:var(--acento);opacity:0");
  }

  div("position:absolute;right:6px;bottom:2px;font:500 20px/1 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--papel);opacity:.55", "Ilustración");

  var PX = 0.92, PZ = 0.9, ALTO = 1.5;   // ALTO: las tiendas, más altas que anchas (se leen como fachadas, no como cajas chatas)
  var ancho3 = cols * PX, hondo3 = filas * PZ;
  var FRANJA = 0.3;                         // la fracción de arriba que queda para el contador: ahí no cae ninguna tienda
  var enc = Math.max(5.4, Math.max(ancho3, hondo3) * 0.86) * 1.18;

  MESA_3D(el, A, {
    encuadre: enc, mira: 0.1 + enc * FRANJA * 0.5, giro: 10,   // la escena baja hasta dejar libre la franja de arriba
    armar: function (u) {
      var C = Math.cos(Math.PI / 4), S = Math.sin(Math.PI / 4);
      var aMundo = function (x, z) { return [x * C + z * S, -x * S + z * C]; };
      var fila = u.grupo();
      fila.rotation.y = Math.PI / 4;    // las fachadas miran a la cámara
      var pared = u.mat("pared"), oscuro = u.mat("oscuro"), madera = u.mat("madera"), piedra = u.mat("piedra");
      var vidrio = u.mat("vidrio", {roughness: 0.2, metalness: 0.3}), teja = u.mat("teja");
      var acToldo = u.mat("teja", {unico: true}), acRot = u.mat("madera", {unico: true}), acPared = u.mat("pared", {unico: true});
      var T = u.THREE;
      function local(mt, mr, mp) {
        var g = new T.Group();
        g.scale.y = ALTO;
        u.add(u.caja(0.72, 0.05, 0.66, piedra), 0, 0, 0, g);              // banqueta
        u.add(u.caja(0.64, 0.56, 0.56, mp), 0, 0.05, 0, g);               // cuerpo
        u.add(u.caja(0.66, 0.03, 0.58, piedra), 0, 0.61, 0, g);           // azotea
        u.add(u.caja(0.7, 0.08, 0.04, oscuro), 0, 0.61, 0.3, g);          // pretil
        u.add(u.caja(0.5, 0.14, 0.05, mr), 0, 0.44, 0.29, g);             // rótulo sin marca
        u.add(u.caja(0.34, 0.22, 0.03, vidrio), -0.1, 0.07, 0.285, g);    // vitrina
        u.add(u.caja(0.13, 0.27, 0.03, oscuro), 0.2, 0.05, 0.285, g);     // puerta
        for (var r = 0; r < 4; r++) {                                     // toldo a rayas
          var s = u.caja(0.16, 0.025, 0.2, r % 2 ? pared : mt);
          s.rotation.x = 0.5;
          u.add(s, -0.24 + r * 0.16, 0.32, 0.36, g);
        }
        return g;
      }
      var b = u.base(ancho3 + 0.08, hondo3 + 0.08);   // solo la rejilla
      b.rotation.y = Math.PI / 4;
      var locs = [];
      for (var j = 0; j < k; j++) {                    // de atrás hacia adelante: la última queda al frente
        var fi = Math.floor(j / cols), co = j % cols;
        var ult = j === k - 1;
        var L = ult ? local(acToldo, acRot, acPared) : local(teja, madera, pared);
        u.add(L, -ancho3 / 2 + PX * (co + 0.5), 0, -hondo3 / 2 + PZ * (fi + 0.5), fila);
        locs.push({L: L, x: -ancho3 / 2 + PX * (co + 0.5), z: -hondo3 / 2 + PZ * (fi + 0.5)});
      }
      var pu = locs[k - 1];
      var mu = aMundo(pu.x, pu.z);
      return function (t) {
        u.crece(b, t, tC - 0.3, 0.3);   // la losa sube con la primera tienda: antes, la mesa sola
        var puestos = 0;
        locs.forEach(function (o, j) {
          var tj = j === k - 1 ? tUlt : tC + j * paso;
          u.cae(o.L, t, tj, j === k - 1 ? 1.6 : 0.9, j === k - 1 ? 0.45 : 0.3);   // caen de poco: no pasan por la franja del contador
          if (t >= tj + 0.2) puestos++;
        });
        var kc = u.eo(u.seg(t, tC - 0.05, tC + 0.25));
        caja.style.opacity = String(kc);
        caja.style.transform = "translateY(" + ((1 - kc) * 10).toFixed(1) + "px)";
        cif.textContent = String(puestos >= k ? cant : Math.min(cant, puestos * cada));
        var ka = u.seg(t, tAc, tAc + 0.35);
        u.enciende(acToldo, "acento", ka, 0.25);
        u.enciende(acRot, "acento", ka, 0.25);
        u.enciende(acPared, "acento", ka * 0.35, 0.1);
        if (etq) {
          var q = u.proy(mu[0], 0.7 * ALTO, mu[1]);
          var w = Number(etq.dataset.ancho);
          var ke = u.eo(u.seg(t, tAc + 0.1, tAc + 0.45));
          var lx = Math.max(4, Math.min(A.w - w - 4, q[0] - w / 2));
          var ty = Math.min(A.h - 60, q[1] + 56);
          etq.style.left = lx.toFixed(1) + "px";
          etq.style.top = (ty + (1 - ke) * 12).toFixed(1) + "px";
          etq.style.opacity = String(ke);
          linea.style.left = (q[0] - 1.5).toFixed(1) + "px";
          linea.style.top = q[1].toFixed(1) + "px";
          linea.style.height = Math.max(0, (ty - q[1]) * ke).toFixed(1) + "px";
          linea.style.opacity = String(ke);
        }
      };
    }
  });
};
