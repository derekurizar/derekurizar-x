// video/mesa/modulos/minimonedas.js — MINIATURA 3D de la mesa (3c): dos o tres torres de monedas, una al lado de la otra,
// que se apilan moneda por moneda hasta su monto cuando la voz nombra cada una (`torre1_dice`…); la altura es
// proporcional al valor (la mayor = 16 monedas). Sobre cada torre, su cifra y su rótulo en DOM. Con `gana_dice`, la mayor
// pasa al acento (monedas y cifra). Contrato: referencias/roles/mesa-constructor.md § Miniaturas.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minimonedas"] = function (el, datos, A) {
  var torres = (datos.torres || []).slice(0, 3);
  var n = torres.length;
  var ENC = n >= 3 ? 9.4 : 7.6, MIRA = 1.25;
  var vmax = 0;
  torres.forEach(function (o) { var v = Number(o.valor); if (isFinite(v) && v > vmax) vmax = v; });
  if (!(vmax > 0)) vmax = 1;
  var NMAX = 16, ALTO = 0.17;
  var gana = -1;
  torres.forEach(function (o, i) { if (gana < 0 || Number(o.valor) > Number(torres[gana].valor)) gana = i; });
  var tt = A.t || {};
  var tiempo = function (j) {   // local: segundos desde que la pieza aterriza
    var c = "torre" + (j + 1);
    return tt[c] !== undefined ? Math.max(tt[c] - A.t0, 0.25) : 0.3 + j * 1.0;
  };
  var hayGana = tt.gana !== undefined || datos.gana_dice !== undefined;
  var tG = tt.gana !== undefined ? tt.gana - A.t0 : null;

  function div(css, txt, padre) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    (padre || el).appendChild(d);
    return d;
  }
  var info = torres.map(function (o, i) {
    var v = Number(o.valor);
    var k = isFinite(v) && v > 0 ? Math.max(1, Math.round(v / vmax * NMAX)) : 1;
    var caja = div("position:absolute;left:0;top:0;width:200px;text-align:center;opacity:0;white-space:nowrap");
    var cif = div("font:800 " + (n >= 3 ? 46 : 52) + "px/.92 'Archivo',sans-serif;font-stretch:62%;color:var(--papel)", o.texto != null ? String(o.texto) : String(o.valor), caja);
    var rot = o.rotulo ? div("margin-top:6px;font:600 22px/1 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--papel);opacity:.72", String(o.rotulo), caja) : null;
    return {k: k, t: tiempo(i), caja: caja, cif: cif, rot: rot};
  });

  MESA_3D(el, A, {
    encuadre: ENC, mira: MIRA, giro: 10,
    armar: function (u) {
      var T = u.THREE;
      var PASO = n >= 3 ? 2.6 : 3.0;
      var b = u.base(PASO * n + 1.2, 3.4);
      b.rotation.y = Math.PI / 4;
      var fila = u.grupo();
      fila.rotation.y = Math.PI / 4;   // las torres en fila, de izquierda a derecha en pantalla
      var canto = new T.CylinderGeometry(0.72, 0.72, 0.15, 16); canto.translate(0, 0.075, 0);
      var cara = new T.CylinderGeometry(0.56, 0.6, 0.022, 16); cara.translate(0, 0.15, 0);
      var plata = u.mat("piedra", {roughness: 0.5, metalness: 0.2}), plata2 = u.mat("pared", {roughness: 0.55, metalness: 0.1});
      var acCanto = u.mat("piedra", {unico: true, roughness: 0.5, metalness: 0.2}), acCara = u.mat("pared", {unico: true, roughness: 0.55, metalness: 0.1});
      var pilas = [];
      info.forEach(function (o, i) {
        var g = new T.Group();
        u.add(g, (i - (n - 1) / 2) * PASO, 0, 0, fila);
        var mc = i === gana ? acCanto : plata, mf = i === gana ? acCara : plata2;
        var mon = [];
        for (var j = 0; j < o.k; j++) {
          var m = new T.Group();
          m.add(u.malla(canto, mc));
          m.add(u.malla(cara, mf));
          u.add(m, (u.rnd(i * 31 + j) - 0.5) * 0.08, j * ALTO, (u.rnd(i * 17 + j + 5) - 0.5) * 0.08, g);
          m.rotation.y = u.rnd(j + i) * 2;
          mon.push(m);
        }
        pilas.push({g: g, mon: mon});
      });
      var V = new T.Vector3(), EYE = new T.Vector3(18.6, 18.6, 18.6), TG = new T.Vector3(0, MIRA, 0);
      var ZA = EYE.clone().sub(TG).normalize(), XA = new T.Vector3(0, 1, 0).cross(ZA).normalize(), YA = ZA.clone().cross(XA);
      var proy = function (obj, y) {
        V.set(0, y, 0);
        obj.updateMatrixWorld(true);
        obj.localToWorld(V);
        V.sub(TG);
        return [A.w / 2 + V.dot(XA) * A.h / ENC, A.h / 2 - V.dot(YA) * A.h / ENC];
      };
      return function (t) {
        pilas.forEach(function (p, i) {
          var o = info[i];
          var paso = Math.min(0.09, 1.2 / o.k);
          p.mon.forEach(function (m, j) { u.cae(m, t, o.t + j * paso, 1.6, 0.26); });
          var fin = o.t + (o.k - 1) * paso + 0.26;
          var kc = u.eo(u.seg(t, fin - 0.05, fin + 0.3));
          var q = proy(p.g, o.k * ALTO + 0.25);
          var alto = o.rot ? 82 : 54;
          o.caja.style.left = (q[0] - 100).toFixed(1) + "px";
          o.caja.style.top = (q[1] - alto - 6 + (1 - kc) * 12).toFixed(1) + "px";
          o.caja.style.opacity = String(kc);
        });
        var kg = 0;
        if (hayGana && gana >= 0) {
          var ini = tG !== null ? Math.max(tG, info[gana].t + 0.4) : info[gana].t + 1.6;
          kg = u.seg(t, ini, ini + 0.35);
        }
        u.enciende(acCanto, "acento", kg, 0.18);
        u.enciende(acCara, "acento", kg, 0.25);
        if (gana >= 0) {
          info[gana].cif.style.color = kg > 0.5 ? "var(--acento)" : "var(--papel)";
          if (info[gana].rot) info[gana].rot.style.color = kg > 0.5 ? "var(--acento)" : "var(--papel)";
        }
      };
    }
  });
};
