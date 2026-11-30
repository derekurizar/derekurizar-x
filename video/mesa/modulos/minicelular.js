// video/mesa/modulos/minicelular.js — MINIATURA 3D de la mesa (3c): un teléfono celular genérico (sin marca) cae boca
// arriba sobre la mesa, rebota una vez y se asienta; cuando la voz lo dice (`enciende_dice`) su pantalla se enciende en el
// acento y de ella sale un aviso DOM con el texto corto de `pantalla`. Ilustración.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas. MESA_3D (video/mesa/miniatura.js) pone el lienzo, la
// cámara, la luz, el giro único y el tiempo; aquí se arma la escena y se mueve con t (segundos desde que aterriza).
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minicelular"] = function (el, datos, A) {
  var W = A.w, H = A.h, F = 5.0, MIRA = 0, GIRO = 13;
  var PX = 0.7, PZ = 1.75;                                   // dónde se asienta el teléfono (abajo a la izquierda)
  var te = (A.t && A.t.enciende !== undefined) ? Math.max(0.9, A.t.enciende - A.t0) : 1.8;

  // ---- el DOM: el aviso que sale de la pantalla, el rótulo y la marca ----
  function div(css, txt) { var d = document.createElement("div"); d.style.cssText = css; if (txt != null) d.textContent = txt; el.appendChild(d); return d; }
  var NS = "http://www.w3.org/2000/svg";
  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", W); svg.setAttribute("height", H);
  svg.style.cssText = "position:absolute;left:0;top:0;overflow:visible;z-index:2;visibility:hidden";
  var hilo = document.createElementNS(NS, "line");
  hilo.setAttribute("stroke", "var(--papel)"); hilo.setAttribute("stroke-width", "3"); hilo.setAttribute("stroke-dasharray", "2 7");
  hilo.setAttribute("stroke-linecap", "round");
  svg.appendChild(hilo);
  var punto = document.createElementNS(NS, "circle"); punto.setAttribute("r", "7"); punto.setAttribute("fill", "var(--papel)");
  svg.appendChild(punto);
  el.appendChild(svg);
  var txt = String(datos.pantalla || "");
  var BW = Math.min(300, Math.max(170, Math.ceil(txt.length * 46 * 0.42) + 44));
  var aviso = div("position:absolute;right:18px;top:34px;width:" + BW + "px;box-sizing:border-box;padding:16px 22px 18px;" +
    "background:var(--papel);border-radius:16px;box-shadow:0 14px 30px rgba(0,0,0,.55);z-index:3;visibility:hidden;transform-origin:20% 100%");
  var pt = document.createElement("div");
  pt.style.cssText = "font:800 46px/.98 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--tinta)";
  pt.textContent = txt;
  aviso.appendChild(pt);
  var rot = datos.rotulo ? div("position:absolute;left:14px;top:30px;width:" + (W - BW - 60) + "px;font:800 36px/1.02 'Archivo',sans-serif;" +
    "font-stretch:62%;text-transform:uppercase;color:var(--papel);visibility:hidden", datos.rotulo) : null;
  div("position:absolute;right:18px;bottom:12px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración");

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: GIRO,
    armar: function (u) {
      var T = u.THREE;
      var cam = new T.Vector3(18.6, 18.6, 18.6), d = new T.Vector3(0, MIRA, 0).sub(cam).normalize();
      var R = new T.Vector3().crossVectors(d, new T.Vector3(0, 1, 0)).normalize(), U = new T.Vector3().crossVectors(R, d);
      var s = H / F;
      var proy = function (x, y, z, t) {
        var th = u.deg(-GIRO + GIRO * u.eio(u.seg(t, 0.15, 1.7))), c = Math.cos(th), sn = Math.sin(th);
        var p = new T.Vector3(x * c + z * sn, y - MIRA, -x * sn + z * c);
        return [W / 2 + s * p.dot(R), H / 2 - s * p.dot(U)];
      };

      // la mesa invisible que recibe la sombra, y la sombra de contacto
      var piso = new T.Mesh(new T.PlaneGeometry(9, 9), new T.ShadowMaterial({ opacity: 0.42 }));
      piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; u.add(piso, PX, -0.005, PZ);

      var BW3 = 1.5, BH = 0.15, BD = 3.0;
      var tel = new T.Group(); u.add(tel, PX, 0, PZ);
      tel.rotation.y = u.deg(-22);
      var cuerpo = new T.Group(); tel.add(cuerpo);          // lo que se inclina y rebota
      // el marco de metal (con las esquinas cortadas: ocho lados) y el dorso oscuro
      var ocho = function (w, h, dd, m, y) {
        var sh = new T.Shape(), c = 0.22, x = w / 2, z = dd / 2;
        sh.moveTo(-x + c, -z); sh.lineTo(x - c, -z); sh.lineTo(x, -z + c); sh.lineTo(x, z - c); sh.lineTo(x - c, z);
        sh.lineTo(-x + c, z); sh.lineTo(-x, z - c); sh.lineTo(-x, -z + c); sh.lineTo(-x + c, -z);
        var g = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
        g.rotateX(Math.PI / 2); g.translate(0, h, 0);
        var mm = u.malla(g, typeof m === "string" ? u.mat(m) : m); mm.position.y = y; cuerpo.add(mm); return mm;
      };
      ocho(BW3, 0.05, BD, "oscuro", 0);
      ocho(BW3 + 0.04, BH - 0.06, BD + 0.04, u.mat("metal", { roughness: 0.4 }), 0.04);
      ocho(BW3 - 0.02, 0.03, BD - 0.02, "oscuro", BH - 0.03);
      // la pantalla (se enciende) y sus partes
      var mPan = u.mat("oscuro", { unico: true, roughness: 0.18 });
      var pan = u.add(u.caja(BW3 - 0.16, 0.012, BD - 0.3, mPan), 0, BH, 0.02, cuerpo);
      pan.castShadow = false;
      u.add(u.caja(0.34, 0.016, 0.05, "metal"), 0, BH, -BD / 2 + 0.1, cuerpo);           // el auricular
      u.add(u.cil(0.045, 0.016, 8, "gris"), 0.3, BH, -BD / 2 + 0.1, cuerpo);             // la cámara de enfrente
      // los botones del canto
      u.add(u.caja(0.04, 0.07, 0.42, "metal"), BW3 / 2 + 0.03, 0.05, -0.55, cuerpo);
      u.add(u.caja(0.04, 0.07, 0.26, "metal"), -BW3 / 2 - 0.03, 0.05, -0.75, cuerpo);
      u.add(u.caja(0.04, 0.07, 0.26, "metal"), -BW3 / 2 - 0.03, 0.05, -0.38, cuerpo);
      // lo que aparece en la pantalla encendida: renglones y un botón (formas, sin texto)
      var ui = new T.Group(); ui.position.y = BH + 0.012; cuerpo.add(ui);
      var mUi = u.mat("papel", { unico: true, transparent: true, opacity: 0 });
      u.add(u.caja(0.7, 0.008, 0.12, mUi), 0, 0, -0.6, ui);
      u.add(u.caja(0.46, 0.008, 0.08, mUi), 0, 0, -0.36, ui);
      var boton = u.add(u.cil(0.2, 0.01, 10, mUi), 0, 0, 0.85, ui);
      ui.children.forEach(function (o) { o.castShadow = false; });

      return function (t) {
        // la caída: acelera, toca, un rebote corto y quieto (la inclinación se endereza)
        var k = u.seg(t, 0, 0.42), hop = u.seg(t, 0.42, 0.66);
        var y = t < 0.42 ? 3.2 * (1 - k * k) : 0.2 * Math.sin(Math.PI * hop);
        cuerpo.position.y = y;
        cuerpo.rotation.x = t < 0.42 ? 0.55 * (1 - k) : 0.09 * Math.sin(Math.PI * hop);
        cuerpo.rotation.z = t < 0.42 ? -0.3 * (1 - k) : -0.05 * Math.sin(Math.PI * hop);
        tel.visible = t >= 0;
        // la pantalla se enciende
        var e = u.eo(u.seg(t, te, te + 0.3));
        u.enciende(mPan, "acento", e, 0.55);
        mPan.roughness = 0.18 + 0.5 * e;
        mUi.opacity = 0.9 * u.seg(t, te + 0.1, te + 0.35);
        // el aviso sale de la pantalla
        var a = u.seg(t, te + 0.12, te + 0.45);
        aviso.style.visibility = svg.style.visibility = a > 0 ? "visible" : "hidden";
        aviso.style.opacity = String(a);
        aviso.style.transform = "translateY(" + (18 * (1 - u.eo(a))).toFixed(1) + "px) scale(" + (0.9 + 0.1 * u.eob(a)).toFixed(3) + ")";
        var q = proy(PX, BH, PZ, t);
        var bx = W - 18 - BW + 34, by = 34 + 60;
        hilo.setAttribute("x1", q[0].toFixed(1)); hilo.setAttribute("y1", q[1].toFixed(1));
        hilo.setAttribute("x2", (q[0] + (bx - q[0]) * a).toFixed(1)); hilo.setAttribute("y2", (q[1] + (by - q[1]) * a).toFixed(1));
        hilo.setAttribute("opacity", String(a));
        punto.setAttribute("cx", q[0].toFixed(1)); punto.setAttribute("cy", q[1].toFixed(1)); punto.setAttribute("opacity", String(a));
        if (rot) { rot.style.visibility = t >= 0.5 ? "visible" : "hidden"; rot.style.opacity = String(u.seg(t, 0.5, 0.8)); }
      };
    }
  });
};
