// video/mesa/modulos/minipanaderia.js — MINIATURA 3D de la mesa (3c): una panadería de barrio de una planta que se arma
// sobre su losa: la acera, el local (zócalo, rótulo sin letras con un pan, ventana lateral, tanque en la azotea), el toldo
// a rayas, la vitrina con sus panes y, al fondo en el patio, el horno de leña con su chimenea y su leña. Cuando la voz lo
// dice (`enciende` + `enciende_dice`) la parte nombrada pasa al acento: la boca del horno se enciende con su llama, los
// panes o el toldo. Rótulo de papel debajo (lugar · año). Ilustración genérica, nunca la réplica de un local real.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas 3D.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minipanaderia"] = function (el, datos, A) {
  var W = A.w, H = A.h, T = A.t || {};
  var QUE = {horno: "El horno", vitrina: "La vitrina", toldo: "El toldo"};
  var cual = QUE[datos.enciende] ? datos.enciende : "";
  var tEnc = T.enciende !== undefined ? Math.max(T.enciende - A.t0, 2.0) : 2.2;   // segundos desde que aterriza

  function div(css, txt) {
    var d = document.createElement("div");
    d.style.cssText = "position:absolute;z-index:2;" + css;
    if (txt != null) d.textContent = txt;
    el.appendChild(d);
    return d;
  }

  // la etiqueta de la parte encendida: se pega a su punto 3D en cada cuadro
  var POS = {horno: [1.9, 1.35, -0.6], vitrina: [-1.9, 0.95, 1.95], toldo: [-0.9, 1.25, 2.25]};
  var et = null, etAncho = 0;
  if (cual) {
    var txtEt = String(datos.etiqueta || QUE[cual]);
    etAncho = Math.round(txtEt.length * 34 * 0.42) + 26;
    et = div("left:0;top:0;padding:4px 10px;white-space:nowrap;background:var(--mesa);border-left:4px solid var(--acento);" +
      "font:800 34px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--acento);" +
      "box-shadow:0 6px 14px rgba(0,0,0,.45)", txtEt);
  }

  MESA_3D(el, A, {
    encuadre: 9.6, mira: -0.45, giro: 10,
    armar: function (u) {
      var vidrio = u.mat("vidrio", {transparent: true, opacity: 0.32, roughness: 0.15, metalness: 0.2});
      var mPan = u.mat("ocre", {unico: true});
      var mToldo = u.mat("teja", {unico: true});
      var mBoca = u.mat("oscuro", {unico: true});
      var mLlama = u.mat("amarillo", {unico: true});
      var luz = cual === "horno" ? [mBoca, mLlama] : cual === "vitrina" ? [mPan] : cual === "toldo" ? [mToldo] : [];

      u.base(6.8, 5.6);

      // la acera del frente, con su bordillo
      var acera = u.grupo();
      u.add(u.caja(6.6, 0.05, 0.95, "piedra"), 0, 0, 2.25, acera);
      u.add(u.caja(6.6, 0.08, 0.1, "canto"), 0, 0, 2.7, acera);

      // el local: una planta, zócalo, losa con pretil, rótulo, puerta, ventana lateral
      var tienda = u.grupo();
      u.add(u.caja(3.6, 1.5, 2.9, "amarillo"), -1.2, 0, 0.25, tienda);
      u.add(u.caja(3.66, 0.2, 2.96, "ocre"), -1.2, 0, 0.25, tienda);                   // zócalo
      u.add(u.caja(3.8, 0.1, 3.1, "piedra"), -1.2, 1.5, 0.25, tienda);                 // losa
      u.add(u.caja(3.8, 0.22, 0.1, "pared"), -1.2, 1.6, 1.75, tienda);                 // pretil del frente
      u.add(u.caja(0.1, 0.22, 3.1, "pared"), 0.65, 1.6, 0.25, tienda);                 // pretil del lado
      u.add(u.caja(2.3, 0.34, 0.07, "madera"), -1.2, 1.1, 1.72, tienda);               // rótulo (sin letras)
      u.add(u.caja(2.1, 0.24, 0.03, "pared"), -1.2, 1.15, 1.76, tienda);
      var panRot = u.esfera(0.12, "ocre");
      panRot.scale.set(1.9, 0.6, 0.5);
      u.add(panRot, -1.2, 1.27, 1.79, tienda);                                         // un pan pintado en el rótulo
      // puerta con su vidrio y su grada
      u.add(u.caja(0.62, 1.06, 0.06, "oscuro"), 0.05, 0.02, 1.71, tienda);
      u.add(u.caja(0.52, 1.0, 0.05, "madera"), 0.05, 0.02, 1.74, tienda);
      u.add(u.caja(0.3, 0.38, 0.03, "vidrio"), 0.05, 0.52, 1.77, tienda);
      u.add(u.caja(0.8, 0.06, 0.3, "piedra"), 0.05, 0, 1.85, tienda);
      // ventana lateral con su marco y reja
      u.add(u.caja(0.06, 0.62, 0.86, "madera"), 0.63, 0.5, 0.2, tienda);
      u.add(u.caja(0.04, 0.5, 0.74, "oscuro"), 0.66, 0.56, 0.2, tienda);
      for (var r = 0; r < 4; r++) u.add(u.caja(0.03, 0.5, 0.03, "metal"), 0.69, 0.56, -0.08 + r * 0.19, tienda);
      // tanque de agua en la azotea
      var tanque = u.grupo();
      u.add(u.cil(0.34, 0.5, 10, "gris"), -2.3, 1.6, -0.55, tanque);
      u.add(u.cil(0.36, 0.06, 10, "oscuro"), -2.3, 2.1, -0.55, tanque);
      u.add(u.caja(0.8, 0.08, 0.8, "metal"), -2.3, 1.6, -0.55, tanque);

      // la vitrina: marco, repisas con panes y el vidrio delante
      var vitrina = u.grupo();
      u.add(u.caja(1.7, 0.86, 0.12, "madera"), -1.75, 0.2, 1.74, vitrina);
      u.add(u.caja(1.52, 0.7, 0.04, "oscuro"), -1.75, 0.28, 1.8, vitrina);
      u.add(u.caja(1.5, 0.04, 0.2, "pared"), -1.75, 0.3, 1.88, vitrina);
      u.add(u.caja(1.5, 0.04, 0.2, "pared"), -1.75, 0.62, 1.88, vitrina);
      u.add(u.caja(1.6, 0.74, 0.04, vidrio), -1.75, 0.26, 2.0, vitrina);
      var panes = [];
      for (var f = 0; f < 2; f++) {
        for (var i = 0; i < 5; i++) {
          var p = u.esfera(0.11, mPan, true);
          p.scale.set(1.25, 1.1, 0.9);
          panes.push(u.add(p, -2.33 + i * 0.29, 0.34 + f * 0.32, 1.9));
        }
      }

      // el toldo a rayas sobre la vitrina y la puerta, inclinado
      var toldo = [];
      for (var s = 0; s < 8; s++) {
        var st = u.caja(0.4, 0.03, 0.55, s % 2 ? "pared" : mToldo);
        st.rotation.x = 0.45;
        toldo.push(u.add(st, -2.73 + s * 0.4, 0.98, 1.95));
      }
      var faldon = u.caja(3.2, 0.12, 0.03, mToldo);
      toldo.push(u.add(faldon, -1.33, 0.8, 2.2));

      // el patio de atrás con su muro bajo y el horno de leña
      var patio = u.grupo();
      u.add(u.caja(2.5, 0.04, 3.0, "piedra"), 1.95, 0, -0.9, patio);
      u.add(u.caja(2.5, 0.38, 0.12, "pared"), 1.95, 0, -2.4, patio);
      u.add(u.caja(0.12, 0.38, 3.0, "pared"), 3.2, 0, -0.9, patio);
      var horno = u.grupo();
      u.add(u.caja(1.5, 0.46, 1.5, "piedra"), 1.9, 0, -1.25, horno);                 // poyo de piedra
      u.add(u.caja(1.56, 0.06, 1.56, "canto"), 1.9, 0.46, -1.25, horno);
      var cupula = u.esfera(0.68, "teja", true);
      cupula.scale.set(1, 0.82, 1);
      u.add(cupula, 1.9, 0.5, -1.25, horno);                                           // la bóveda de barro
      u.add(u.caja(0.6, 0.5, 0.16, "ocre"), 1.9, 0.5, -0.6, horno);                   // el arco de ladrillo
      u.add(u.caja(0.4, 0.32, 0.05, mBoca), 1.9, 0.53, -0.5, horno);                  // la boca
      var llama = u.cono(0.11, 0.22, 5, mLlama);
      u.add(llama, 1.9, 0.54, -0.5);
      var chimenea = u.cil(0.1, 0.62, 6, "ocre");
      u.add(chimenea, 1.9, 0.82, -1.62);
      var lena = [];
      for (var l = 0; l < 6; l++) {
        var tr = u.cil(0.07, 0.62, 6, "madera");
        tr.geometry.rotateX(Math.PI / 2);
        tr.geometry.translate(0, 0.07, -0.31);
        var fila = l < 3 ? 0 : 1;
        lena.push(u.add(tr, 2.72 + (l % 3) * 0.15 + fila * 0.075, 0.04 + fila * 0.13, -0.4));
      }
      var pala = u.caja(0.06, 0.04, 1.0, "madera");
      pala.rotation.x = -0.9;
      u.add(pala, 1.25, 0.05, -0.45);
      var arbol = u.add(u.arbol(4), 2.75, 0, 1.25);
      arbol.scale.set(1.3, 1.3, 1.3);

      return function (t) {
        u.cae(acera, t, 0.0, 1.2, 0.35);
        u.cae(tienda, t, 0.12, 2.8, 0.5);
        u.cae(tanque, t, 0.5, 1.6, 0.4);
        u.cae(vitrina, t, 0.55, 1.4, 0.4);
        toldo.forEach(function (o, i) { u.cae(o, t, 0.7 + i * 0.04, 1.0, 0.3); });
        panes.forEach(function (o, i) { u.cae(o, t, 1.0 + i * 0.035, 0.5, 0.25); });
        u.cae(patio, t, 0.9, 1.6, 0.4);
        u.cae(horno, t, 1.1, 2.4, 0.5);
        u.cae(pala, t, 1.35, 1.0, 0.3);
        u.crece(chimenea, t, 1.45, 0.4);
        lena.forEach(function (o, i) { u.cae(o, t, 1.5 + i * 0.05, 0.8, 0.25); });
        u.crece(arbol, t, 1.6, 0.45);
        var k = u.eo(u.seg(t, tEnc, tEnc + 0.4));
        luz.forEach(function (m) { u.enciende(m, "acento", k, m === mBoca ? 0.9 : 0.3); });
        llama.visible = cual === "horno" && t >= tEnc;
        if (llama.visible) llama.scale.set(1, Math.max(0.001, u.eob(u.seg(t, tEnc, tEnc + 0.45))), 1);
        if (et) {
          var q = POS[cual], xy = u.proy(q[0], q[1], q[2]);
          var x = Math.max(4, Math.min(W - etAncho - 4, xy[0] - etAncho / 2));
          et.style.left = x.toFixed(1) + "px";
          et.style.top = Math.max(30, xy[1] - 52).toFixed(1) + "px";
        }
      };
    }
  });

  // ── rótulos (DOM, encima del lienzo) ──
  var piezas = [];
  if (datos.rotulo) {
    var txtR = String(datos.rotulo);
    var anchoR = Math.min(W - 20, Math.round(txtR.length * 34 * 0.42) + 40);
    var r0 = div("left:" + Math.round((W - anchoR) / 2) + "px;top:" + (H - 62) + "px;width:" + anchoR + "px;box-sizing:border-box;" +
      "padding:8px 14px;text-align:center;white-space:nowrap;background:var(--papel);color:var(--tinta);" +
      "font:800 34px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;letter-spacing:.02em;" +
      "transform:rotate(-1.2deg);box-shadow:0 8px 16px rgba(0,0,0,.45)", txtR);
    piezas.push([r0, 0.45]);
  }
  var ilu = div("right:8px;top:6px;font:600 18px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia)", "Ilustración");
  piezas.push([ilu, 0.5]);
  if (et) piezas.push([et, tEnc + 0.1]);
  piezas.forEach(function (pz) {
    if (A.ya) { A.tl.set(pz[0], {autoAlpha: 1}, 0); return; }
    A.tl.fromTo(pz[0], {autoAlpha: 0}, {autoAlpha: 1, duration: 0.3, ease: "power3.out", immediateRender: true}, A.t0 + pz[1]);
  });
};
