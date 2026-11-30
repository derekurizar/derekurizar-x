// video/mesa/modulos/minitanque.js — MINIATURA 3D de la mesa (3c): un tanque de vidrio low poly cuyo nivel baja o sube
// de `desde` % a `hasta` % cuando la voz lo dice (`hasta_dice`); la cifra cuenta en DOM y viaja con el nivel.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas. MESA_3D (video/mesa/miniatura.js) pone el lienzo, la
// cámara, la luz, el giro único y el tiempo; aquí se arma la escena y se mueve con t (segundos desde que aterriza).
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minitanque"] = function (el, datos, A) {
  var W = A.w, H = A.h, F = 6.6, MIRA = 1.2, GIRO = 12;
  var TW = 2.6, TH = 3.4, TD = 2.0, OF = 0.72;            // el tanque (ancho, alto, fondo) y su corrimiento a la derecha
  var num = function (v, d) { v = Number(v); return isFinite(v) ? Math.max(0, Math.min(100, v)) : d; };
  var desde = num(datos.desde, 100), hasta = num(datos.hasta, 50);
  var dec = function (v) { var s = String(v); return s.indexOf(".") < 0 ? 0 : Math.min(2, s.split(".")[1].length); };
  var nd = Math.max(dec(datos.desde), dec(datos.hasta));
  var fmt = function (v) { return v.toFixed(nd) + " %"; };
  var acento = datos.acento === true;
  var te = (A.t && A.t.hasta !== undefined) ? Math.max(0.7, A.t.hasta - A.t0) : 1.1;   // segundos desde que aterriza
  var DUR = 1.6;

  // ---- el DOM: la cifra (lo más grande) y el rótulo viajan juntos con el nivel ----
  function div(css, txt) { var d = document.createElement("div"); d.style.cssText = css; if (txt != null) d.textContent = txt; el.appendChild(d); return d; }
  var bloque = div("position:absolute;left:8px;top:0;width:220px;visibility:hidden;z-index:2");
  var cifra = document.createElement("div");
  cifra.style.cssText = "font:800 92px/.9 'Archivo',sans-serif;font-stretch:62%;color:var(--acento);white-space:nowrap;letter-spacing:-.01em";
  bloque.appendChild(cifra);
  var rot = document.createElement("div");
  rot.style.cssText = "margin-top:8px;font:800 34px/1.02 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--papel)";
  rot.textContent = datos.rotulo || "";
  bloque.appendChild(rot);
  var antes = div("position:absolute;left:8px;top:0;font:600 18px/1 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--gris);visibility:hidden;white-space:nowrap", "antes " + fmt(desde));
  var lineasRot = Math.max(1, Math.ceil(String(datos.rotulo || "").length * 34 * 0.42 / 220));
  var altoBloque = 84 + 8 + lineasRot * 35;

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: GIRO,
    armar: function (u) {
      var T = u.THREE;
      // la proyección de la cámara (la misma de MESA_3D) para pegar el DOM a un punto del mundo
      var cam = new T.Vector3(18.6, 18.6, 18.6), d = new T.Vector3(0, MIRA, 0).sub(cam).normalize();
      var R = new T.Vector3().crossVectors(d, new T.Vector3(0, 1, 0)).normalize(), U = new T.Vector3().crossVectors(R, d);
      var s = H / F;
      var proy = function (x, y, z, t) {
        var th = u.deg(-GIRO + GIRO * u.eio(u.seg(t, 0.15, 1.7))), c = Math.cos(th), sn = Math.sin(th);
        var p = new T.Vector3(x * c + z * sn, y - MIRA, -x * sn + z * c);
        return [W / 2 + s * p.dot(R), H / 2 - s * p.dot(U)];
      };

      var G = u.grupo();
      G.add(u.base(TW + 1.0, TD + 0.8));
      G.position.set(OF, 0, -OF);
      // el zócalo de metal y sus patas
      u.add(u.caja(TW + 0.3, 0.16, TD + 0.3, "metal"), 0, 0, 0, G);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        u.add(u.caja(0.22, 0.12, 0.22, "oscuro"), q[0] * (TW / 2 + 0.02), 0.16, q[1] * (TD / 2 + 0.02), G);
      });
      var Y0 = 0.16, IN = 0.1;                                // el fondo interior y el grosor del vidrio
      // el agua (se escala en alto)
      var mAgua = u.mat(acento ? "acento" : "agua", { unico: true, roughness: 0.35, transparent: true, opacity: 0.9 });
      if (acento) mAgua.emissive = u.c("acento"), mAgua.emissiveIntensity = 0.18;
      var agua = u.add(u.caja(TW - 2 * IN, 1, TD - 2 * IN, mAgua), 0, Y0 + 0.02, 0, G);
      var mSup = u.mat(acento ? "acento" : "agua", { unico: true, roughness: 0.2, transparent: true, opacity: 0.55 });
      var sup = u.add(u.caja(TW - 2 * IN, 0.03, TD - 2 * IN, mSup), 0, 0, 0, G);
      sup.castShadow = false;
      // el vidrio: paredes casi transparentes, aristas en papel, borde de arriba y esquinas de metal
      var mV = new T.MeshStandardMaterial({ color: u.c("vidrio"), transparent: true, opacity: 0.14, roughness: 0.08, depthWrite: false, flatShading: true });
      var vid = new T.Mesh(new T.BoxGeometry(TW, TH, TD), mV); vid.geometry.translate(0, TH / 2, 0); vid.renderOrder = 2;
      u.add(vid, 0, Y0, 0, G);
      var ar = new T.LineSegments(new T.EdgesGeometry(vid.geometry), new T.LineBasicMaterial({ color: u.c("papel"), transparent: true, opacity: 0.85 }));
      ar.renderOrder = 3; u.add(ar, 0, Y0, 0, G);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        u.add(u.caja(0.09, TH, 0.09, "metal"), q[0] * TW / 2, Y0, q[1] * TD / 2, G);
      });
      u.add(u.caja(TW + 0.12, 0.08, 0.12, "metal"), 0, Y0 + TH, TD / 2, G);
      u.add(u.caja(TW + 0.12, 0.08, 0.12, "metal"), 0, Y0 + TH, -TD / 2, G);
      u.add(u.caja(0.12, 0.08, TD + 0.12, "metal"), TW / 2, Y0 + TH, 0, G);
      u.add(u.caja(0.12, 0.08, TD + 0.12, "metal"), -TW / 2, Y0 + TH, 0, G);
      // la regla: marcas cada 25 % en la cara de enfrente
      var alto = function (p) { return Y0 + IN + (TH - IN - 0.12) * p / 100; };
      [25, 50, 75, 100].forEach(function (p) {
        u.add(u.caja(p % 50 ? 0.22 : 0.4, 0.04, 0.03, "papel"), -TW / 2 + 0.28, alto(p), TD / 2 + 0.02, G);
      });
      // la huella del nivel de antes: un anillo fino que se queda donde estaba el agua
      var huella = u.grupo(G);
      var mH = u.mat("gris", { unico: true });
      u.add(u.caja(TW + 0.04, 0.035, 0.04, mH), 0, 0, TD / 2 + 0.02, huella);
      u.add(u.caja(0.04, 0.035, TD + 0.04, mH), TW / 2 + 0.02, 0, 0, huella);
      huella.position.y = alto(desde);
      // la llave de paso: un tubo en la base y su volante, que gira mientras el nivel cambia
      var tubo = u.add(u.cil(0.11, 0.7, 8, "metal"), TW / 2, Y0 + 0.32, 0.35, G);
      tubo.rotation.z = -Math.PI / 2;
      var vol = new T.Group(); u.add(vol, TW / 2 + 0.42, Y0 + 0.32, 0.35, G);
      var rueda = new T.Mesh(new T.TorusGeometry(0.2, 0.045, 4, 8), u.mat("oscuro")); rueda.rotation.y = Math.PI / 2; rueda.castShadow = true;
      vol.add(rueda);
      var eje = u.caja(0.04, 0.4, 0.04, "oscuro"); eje.geometry.translate(0, -0.2, 0); vol.add(eje);
      var eje2 = u.caja(0.04, 0.04, 0.4, "oscuro"); eje2.geometry.translate(0, 0, 0); eje2.position.y = -0.02; vol.add(eje2);

      return function (t) {
        u.cae(G, t, 0, 2.6, 0.55);
        var k = u.eio(u.seg(t, te, te + DUR));
        var p = desde + (hasta - desde) * k;
        var h = Math.max(0.001, alto(p) - Y0 - 0.02);
        agua.scale.y = h;
        sup.position.y = Y0 + 0.02 + h - 0.015;
        sup.visible = agua.visible = p > 0.2;
        huella.visible = t >= te && Math.abs(hasta - desde) > 3;
        vol.rotation.x = (hasta < desde ? 1 : -1) * Math.PI * 1.5 * k;
        // el DOM: pegado a la arista izquierda del tanque, a la altura del agua
        var ya = t >= 999;
        var vis = t >= 0.35 ? "visible" : "hidden";
        var q = proy(-TW / 2 + OF, alto(p) + G.position.y, TD / 2 - OF, t);
        var top = Math.max(6, Math.min(H - altoBloque - 6, q[1] - 46));
        bloque.style.visibility = vis;
        bloque.style.opacity = String(u.seg(t, 0.35, 0.65));
        bloque.style.top = top.toFixed(1) + "px";
        cifra.textContent = fmt(k >= 1 || ya ? hasta : p);
        var qa = proy(-TW / 2 + OF, alto(desde), TD / 2 - OF, t);
        antes.style.visibility = huella.visible ? "visible" : "hidden";
        antes.style.opacity = String(u.seg(t, te + 0.4, te + 0.8));
        var ta = qa[1] - 9, choca = ta > top - 26 && ta < top + altoBloque + 4;
        antes.style.top = (choca ? top - 28 : ta).toFixed(1) + "px";
        antes.style.left = "8px";
      };
    }
  });
};
