// video/mesa/modulos/miniexpedientes.js — MINIATURA 3D de la mesa (3c): carpetas de expediente que caen una sobre otra
// hasta formar la pila (cantidad / cada, redondeado, entre 1 y 40) cuando la voz dice la cifra (`cantidad_dice`); al lado,
// un contador DOM sube con cada carpeta hasta la cifra exacta, con su rótulo y cuántos van en cada carpeta.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["miniexpedientes"] = function (el, datos, A) {
  var ENC = 8.4, MIRA = 1.3;
  var cant = Number(datos.cantidad);
  if (!isFinite(cant) || cant < 0) cant = 0;
  var cada = Number(datos.cada);
  var N = isFinite(cada) && cada > 0 ? Math.round(cant / cada) : Math.round(cant);
  N = Math.max(1, Math.min(40, N));
  var GROSOR = Math.min(0.22, 4.4 / N);
  var tC = (A.t && A.t.cantidad !== undefined) ? Math.max(A.t.cantidad - A.t0, 0.25) : 0.4;
  var paso = Math.min(0.2, 2.0 / N);
  var fin = tC + (N - 1) * paso + 0.3;

  var fmt = function (v) {
    var s = String(Math.round(v));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  };
  function div(css, txt, padre) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    (padre || el).appendChild(d);
    return d;
  }
  var col = div("position:absolute;left:" + Math.round(A.w * 0.58) + "px;top:" + Math.round(A.h * 0.2) + "px;width:" + Math.round(A.w * 0.42) + "px;opacity:0");
  var num = div("font:800 96px/.88 'Archivo',sans-serif;font-stretch:62%;color:var(--acento);white-space:nowrap", fmt(0), col);
  var rot = datos.rotulo ? div("margin-top:8px;font:800 36px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--papel)", String(datos.rotulo), col) : null;
  var sub = (isFinite(cada) && cada > 0) ? div("margin-top:12px;font:600 20px/1.25 'JetBrains Mono',monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--papel);opacity:.72",
    N + (N === 1 ? " carpeta" : " carpetas") + (Math.abs(N * cada - cant) < 1e-9 ? " de " : " de ~") + fmt(cada), col) : null;
  if (sub) sub.style.opacity = "0";

  MESA_3D(el, A, {
    encuadre: ENC, mira: MIRA, giro: 12,
    armar: function (u) {
      var T = u.THREE;
      u.add(u.base(4.6, 3.8), -1.5, 0, 1.5);
      var pila = u.grupo();
      pila.position.set(-1.5, 0, 1.5);
      var kraft = u.mat("kraft"), kraft2 = u.mat("ocre"), hojas = u.mat("papel"), cinta = u.mat("canto");
      var C = [];
      for (var i = 0; i < N; i++) {
        var g = new T.Group();
        var gh = GROSOR;
        u.add(u.caja(2.6, gh * 0.28, 1.9, kraft), 0, 0, 0, g);                       // la tapa de abajo
        u.add(u.caja(2.48, gh * 0.5, 1.8, hojas), 0.05, gh * 0.26, 0.02, g);          // los papeles
        u.add(u.caja(2.6, gh * 0.24, 1.9, kraft2), 0, gh * 0.74, 0, g);               // la tapa de arriba
        u.add(u.caja(0.72, gh * 0.24, 0.22, kraft2), -0.6, gh * 0.74, -1.04, g);      // la pestaña
        u.add(u.caja(0.08, gh * 0.04, 1.92, cinta), 0.75, gh * 0.98, 0, g);           // la cinta
        g.rotation.y = (u.rnd(i * 3.1) - 0.5) * 0.3;
        u.add(g, (u.rnd(i) - 0.5) * 0.16, i * GROSOR, (u.rnd(i + 5) - 0.5) * 0.16, pila);
        C.push(g);
      }
      return function (t) {
        var caidas = 0;
        C.forEach(function (c, i) {
          var ti = tC + i * paso;
          u.cae(c, t, ti, 2.2, 0.3);
          if (t >= ti + 0.25) caidas++;
        });
        col.style.opacity = String(u.seg(t, tC, tC + 0.25));
        num.textContent = fmt(t >= fin ? cant : cant * caidas / N);
        if (sub) sub.style.opacity = String(0.72 * u.seg(t, fin, fin + 0.3));
      };
    }
  });
};
