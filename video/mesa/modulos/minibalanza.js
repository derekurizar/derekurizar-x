// video/mesa/modulos/minibalanza.js — MINIATURA 3D de la mesa (3c): una balanza de platillos low poly. El brazo va de
// frente a la cámara isométrica (paralelo a la pantalla), así que nivelada SE VE horizontal. Las carpetas de cada lado
// caen en su platillo cuando la voz nombra ese lado (el brazo cabecea y se calma); con el `estado` el brazo se asienta:
// nivelada (nadie decide) o inclinada hacia el lado que pesa más. El fiel (la aguja) es lo único en el acento.
// Rótulos y sello son DOM. Contrato: referencias/roles/mesa-constructor.md § Miniaturas 3D.
//   datos: izquierda* {rotulo, peso} · derecha* {rotulo, peso} · estado (nivelada|izquierda|derecha) · sello ·
//          izquierda_dice · derecha_dice · estado_dice
//   sin *_dice: izquierda 0.6 s · derecha 1.4 s · estado 2.5 s (desde que aterriza); el sello 0.35 s después del estado.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minibalanza"] = function (el, datos, A) {
  var W = A.w || 540, H = A.h || 500;
  var F = 8.4, MIRA = 2.7;
  var lados = [datos.izquierda || {}, datos.derecha || {}];
  var peso = function (s) { var p = Math.round(Number(s.peso)); return isFinite(p) && p >= 1 ? Math.min(4, p) : 2; };
  var est = String(datos.estado || "nivelada").toLowerCase();
  var ANG = est === "izquierda" ? 0.17 : est === "derecha" ? -0.17 : 0;   // + baja la izquierda
  var SELLO = datos.sello ? String(datos.sello) : "";

  var tk = function (k, d) {   // A.t trae la clave con o sin «_dice»
    if (!A.t) return d;
    var v = typeof A.t[k] === "number" ? A.t[k] : A.t[k + "_dice"];
    return typeof v === "number" ? v - A.t0 : d;
  };
  var tL = [tk("izquierda", 0.6), tk("derecha", 1.4)];
  var tE = tk("estado", Math.max(2.5, tL[0] + 0.9, tL[1] + 0.9));

  function mk(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = String(txt);
    padre.appendChild(d);
    return d;
  }
  var COND = "font-family:'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;";
  var capa = mk(el, "position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px;pointer-events:none;z-index:2");
  var rot = lados.map(function (s) {
    var t = String(s.rotulo || "");
    var fs = t.length > 14 ? 34 : 38;
    var w = Math.min(W / 2 - 12, Math.round(t.length * fs * 0.44) + 26);
    var d = mk(capa, "position:absolute;left:0;top:0;width:" + w + "px;box-sizing:border-box;opacity:0;padding:4px 12px 1px;" +
      "text-align:center;background:var(--tinta);color:var(--papel);" + COND + "font-weight:800;font-size:" + fs + "px;" +
      "line-height:" + Math.round(fs * 1.06) + "px;border-top:4px solid var(--papel);box-shadow:0 6px 14px rgba(0,0,0,.45)", t);
    return { d: d, w: w };
  });
  var sello = null;
  if (SELLO) {
    var fs = SELLO.length > 18 ? 38 : 44;
    sello = mk(capa, "position:absolute;left:50%;top:6px;opacity:0;padding:6px 16px 2px;" + COND + "font-weight:800;" +
      "font-size:" + fs + "px;line-height:" + Math.round(fs * 1.05) + "px;letter-spacing:.03em;color:var(--papel);" +
      "border:4px solid var(--papel);background:var(--tinta);box-shadow:0 8px 20px rgba(0,0,0,.5);white-space:nowrap", SELLO);
  }

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: 12,
    armar: function (u) {
      var T = u.THREE;
      // de frente: el brazo corre por el eje local x, que es la horizontal de la pantalla
      var G = u.grupo();
      G.rotation.y = Math.PI / 4;
      G.add(u.base(6.6, 3.0));
      // el pie: zócalo escalonado, columna, capitel
      u.add(u.cil(0.95, 0.16, 10, "piedra"), 0, 0, 0, G);
      u.add(u.cil(0.65, 0.18, 10, "canto"), 0, 0.16, 0, G);
      u.add(u.cil(0.12, 3.5, 8, u.mat("metal", { metalness: 0.35, roughness: 0.45 }), 0.17), 0, 0.34, 0, G);
      u.add(u.cil(0.26, 0.16, 8, u.mat("metal", { metalness: 0.35, roughness: 0.45 })), 0, 3.82, 0, G);
      // la escala del fiel, detrás del pivote (fija)
      u.add(u.caja(0.9, 0.05, 0.05, "oscuro"), 0, 4.88, -0.16, G);
      [-0.4, -0.2, 0, 0.2, 0.4].forEach(function (x) { u.add(u.caja(0.035, x === 0 ? 0.2 : 0.12, 0.05, "oscuro"), x, 4.93, -0.16, G); });

      var brazo = u.grupo(G);
      brazo.position.set(0, 4.05, 0);
      var met = u.mat("metal", { metalness: 0.4, roughness: 0.4 });
      u.add(u.caja(4.7, 0.14, 0.18, met), 0, -0.07, 0, brazo);
      u.add(u.caja(1.0, 0.28, 0.22, met), 0, -0.14, 0, brazo);
      u.add(u.esfera(0.17, "oscuro"), 0, 0, 0.12, brazo);
      [-2.3, 2.3].forEach(function (x) { u.add(u.esfera(0.11, met), x, 0, 0, brazo); });
      // el fiel: la aguja que dice si hay equilibrio (lo único en el acento)
      var fiel = u.add(u.cono(0.07, 0.95, 4, u.mat("acento", { unico: true, emissiveIntensity: 0.18 })), 0, 0, 0.0, brazo);
      fiel.material.emissive.copy(u.c("acento"));

      // los platillos, colgados de tres hilos
      var hilo = u.mat("oscuro"), CUELGA = 2.0, RP = 0.86;
      var platos = [-2.3, 2.3].map(function (x) {
        var g = u.grupo(brazo);
        g.position.set(x, 0, 0);
        [0, 2.094, 4.189].forEach(function (f) {
          var dir = new T.Vector3(Math.cos(f) * RP * 0.92, -CUELGA, Math.sin(f) * RP * 0.92);
          var Lh = dir.length();
          var c = u.caja(0.025, Lh, 0.025, hilo);
          c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize());
          u.add(c, 0, 0, 0, g);
        });
        u.add(u.cil(RP, 0.1, 14, u.mat("metal", { metalness: 0.4, roughness: 0.45 }), RP * 0.8), 0, -CUELGA - 0.1, 0, g);
        u.add(u.cil(RP * 0.84, 0.03, 14, "piedra"), 0, -CUELGA, 0, g);
        return g;
      });
      // las carpetas de cada lado (el peso: cuántas)
      var carpetas = [];
      lados.forEach(function (s, l) {
        for (var i = 0; i < peso(s); i++) {
          var g = new T.Group();
          u.add(u.caja(0.74, 0.12, 0.54, i % 2 ? "ocre" : "pared"), 0, 0, 0, g);
          u.add(u.caja(0.76, 0.03, 0.12, "teja"), 0, 0.12, -0.12, g);
          g.rotation.y = (u.rnd(i + 3 * l) - 0.5) * 0.6;
          u.add(g, (u.rnd(i + 11 + l) - 0.5) * 0.18, -CUELGA + 0.03 + i * 0.155, (u.rnd(i + 17 + l) - 0.5) * 0.14, platos[l]);
          carpetas.push({ g: g, l: l, t0: tL[l] + i * 0.28 });
        }
      });

      var R = new T.Vector3(1, 0, -1).normalize(), U = new T.Vector3(-1, 2, -1).normalize(), L = new T.Vector3(0, MIRA, 0);
      var v = new T.Vector3();
      var anclas = platos.map(function (g) { var o = new T.Object3D(); u.add(o, 0, -CUELGA - 0.15, 0.95, g); return o; });

      return function (t) {
        var pre = 0;   // el cabeceo de cada carpeta que cae (se apaga solo en 1.4 s)
        carpetas.forEach(function (c) {
          u.cae(c.g, t, c.t0, 2.2, 0.32);
          var k = t - c.t0 - 0.3;
          if (k > 0) pre += (c.l ? -1 : 1) * 0.09 * Math.exp(-k * 3) * Math.cos(k * 8) * (1 - u.seg(k, 0, 1.4));
        });
        // el estado: el brazo va a su ángulo (0 si nivelada) con un vaivén que se apaga en 1.3 s y queda quieto
        var ke = t - tE, ang = pre;
        if (ke > 0) {
          var amort = Math.exp(-ke * 3.2) * Math.sin(ke * 7) * (1 - u.seg(ke, 0, 1.3));
          ang = pre * (1 - u.eo(u.seg(ke, 0, 0.4))) + ANG * u.eo(u.seg(ke, 0, 0.7)) + (ANG ? ANG * 0.3 : 0.04) * amort;
        }
        brazo.rotation.z = ang;
        platos.forEach(function (g) { g.rotation.z = -ang; });

        capa.style.visibility = t >= 0 ? "visible" : "hidden";
        u.mundo.updateMatrixWorld(true);
        rot.forEach(function (r, l) {
          anclas[l].getWorldPosition(v);
          v.sub(L);
          var px = W / 2 + v.dot(R) * H / F, py = H / 2 - v.dot(U) * H / F;
          var k = u.eo(u.seg(t, tL[l], tL[l] + 0.3));
          r.d.style.left = Math.max(0, Math.min(W - r.w, px - r.w / 2)).toFixed(1) + "px";
          r.d.style.top = (py + 10 + 10 * (1 - k)).toFixed(1) + "px";
          r.d.style.opacity = k.toFixed(3);
        });
        if (sello) {
          var ts = tE + 0.35, ks = u.seg(t, ts, ts + 0.22);
          sello.style.opacity = (t >= ts ? Math.min(1, ks * 2) : 0).toFixed(3);
          sello.style.transform = "translateX(-50%) rotate(-5deg) scale(" + (1.35 - 0.35 * u.eo(ks)).toFixed(3) + ")";
        }
      };
    }
  });
};
