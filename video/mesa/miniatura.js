// miniatura.js — el runtime de las MINIATURAS 3D de la mesa (3c, usuario 2026-11-18: «agrega lo de 3d para los videos
// que no son 3d, que tenga una librería pero que si puede hacer una nueva tenga la libertad»).
//
// Una miniatura es un módulo de la mesa (video/mesa/modulos/<id>.js, ficha con "motor": "three") que dibuja una pieza
// 3D low poly de 300–600 px entre los papeles. Su función llama a MESA_3D(el, A, def) y este runtime pone todo lo demás:
//   · el lienzo WebGL dentro de la pieza (fondo transparente: se asienta sobre la mesa con su sombra de contacto);
//   · three.js, cargado una vez por proyecto (window.THREE; assets/vendor/three/); si aún no llegó, el cuadro espera;
//   · la cámara isométrica ortográfica, fija; el MUNDO gira ≤ 15° una sola vez al entrar y queda quieto (la excepción de
//     cámara que ya vale dentro de una maqueta: dentro de su marco);
//   · el tiempo: un proxy en el timeline de la mesa que cubre toda la mesa → cada cuadro llama upd(t) con t = segundos
//     desde que la pieza aterriza (negativo antes: la escena aún vacía). Todo es función pura de t (A1, A2).
//   · los colores: SOLO de variables CSS de la mesa (--acento, --papel… y la paleta de la miniatura --mini-*): u.c("teja").
//
// def = {
//   encuadre: 12,          // cuánto mundo cabe en el alto de la pieza (unidades de three)
//   mira: 0.6,             // la altura a la que mira la cámara
//   giro: 13,              // grados del giro único al entrar (0–15)
//   foco: {x, z, ancho},   // opcional (m399): encuadra una zona del mundo (centro x, z y su ancho en unidades) en vez de
//                          // todo: la cámara sigue fija e isométrica, mira a la zona, y el giro único es alrededor de ella
//   armar(u) → upd,        // arma la escena con u (abajo) y devuelve upd(t, u): mueve las cosas según t
// }
(function () {
  "use strict";
  var clamp = function (x, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return Math.max(a, Math.min(b, x)); };
  var seg = function (t, a, b) { return clamp((t - a) / (b - a)); };
  var eo = function (x) { return 1 - Math.pow(1 - x, 3); };
  var eob = function (x) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  var eio = function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  var rnd = function (s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };   // con semilla
  var deg = function (d) { return d * Math.PI / 180; };

  function utiles(T, el, mundo) {
    var css = getComputedStyle(el);
    var c = function (nombre) {   // un color de la mesa por su variable: "acento", "papel", "teja" (→ --mini-teja)…
      var v = (css.getPropertyValue("--mini-" + nombre) || css.getPropertyValue("--" + nombre) || "").trim();   // la paleta de la miniatura primero
      return new T.Color(v || "#888888");
    };
    var mats = {};
    var mat = function (nombre, o) {   // material low poly (flat) de un color de la mesa; o.unico: uno propio (para encenderlo)
      o = o || {};
      var k = nombre + JSON.stringify(o);
      if (!o.unico && mats[k]) return mats[k];
      var p = { color: c(nombre), roughness: 0.88, metalness: 0, flatShading: true };
      for (var q in o) if (q !== "unico") p[q] = o[q];
      var m = new T.MeshStandardMaterial(p);
      if (!o.unico) mats[k] = m;
      return m;
    };
    var malla = function (g, m) { var x = new T.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x; };
    var M = function (m) { return typeof m === "string" ? mat(m) : m; };
    var caja = function (w, h, d, m) { var x = malla(new T.BoxGeometry(w, h, d), M(m)); x.geometry.translate(0, h / 2, 0); return x; };
    var cil = function (r, h, n, m, r2) { var x = malla(new T.CylinderGeometry(r, r2 === undefined ? r : r2, h, n), M(m)); x.geometry.translate(0, h / 2, 0); return x; };
    var cono = function (r, h, n, m) { var x = malla(new T.ConeGeometry(r, h, n), M(m)); x.geometry.translate(0, h / 2, 0); return x; };
    var prisma = function (r, h, lados, m) { var x = malla(new T.CylinderGeometry(r, r, h, lados || 6), M(m)); x.geometry.translate(0, h / 2, 0); return x; };
    var esfera = function (r, m, media) { return malla(new T.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, media ? Math.PI / 2 : Math.PI), M(m)); };
    var add = function (o, x, y, z, p) { o.position.set(x || 0, y || 0, z || 0); (p || mundo).add(o); return o; };
    var grupo = function (p) { var g = new T.Group(); (p || mundo).add(g); return g; };
    var base = function (w, d, nombre) {   // la losa de la maqueta, con su canto y su sombra de contacto sobre la mesa
      var g = grupo();
      add(caja(w, 0.35, d, nombre || "mini-base"), 0, -0.35, 0, g);
      add(caja(w + 0.12, 0.08, d + 0.12, "mini-canto"), 0, -0.43, 0, g);
      var cv = document.createElement("canvas"); cv.width = cv.height = 128;
      var x = cv.getContext("2d"), gr = x.createRadialGradient(64, 64, 10, 64, 64, 64);
      gr.addColorStop(0, "rgba(0,0,0,.55)"); gr.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      var sh = new T.Mesh(new T.PlaneGeometry(w * 1.5, d * 1.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.y = -0.5; g.add(sh);
      return g;
    };
    var techo = function (w, d, h, m) {   // techo a cuatro aguas
      var x = malla(new T.ConeGeometry(0.7071, 1, 4), M(m || "mini-teja"));
      x.geometry.rotateY(Math.PI / 4); x.geometry.translate(0, 0.5, 0); x.scale.set(w * 1.12, h, d * 1.12);
      return x;
    };
    var casa = function (w, d, h, pared, s) {
      var g = new T.Group();
      add(caja(w, h, d, pared || "mini-pared"), 0, 0, 0, g);
      add(techo(w, d, h * 0.55), 0, h, 0, g);
      add(caja(w * 0.22, h * 0.55, 0.04, "mini-madera"), -w * 0.18, 0, d / 2 + 0.01, g);
      add(caja(w * 0.16, h * 0.22, 0.04, "mini-oscuro"), w * 0.22, h * 0.45, d / 2 + 0.01, g);
      g.rotation.y = (rnd(s || 1) - 0.5) * 0.25;
      return g;
    };
    var arbol = function (s) {
      var g = new T.Group();
      add(cil(0.07, 0.3, 6, "mini-madera"), 0, 0, 0, g);
      add(cono(0.35, 0.9, 7, "mini-verde"), 0, 0.3, 0, g);
      g.rotation.y = rnd(s || 2) * 3;
      return g;
    };
    var cae = function (o, t, t0, alto, dur) {   // cae desde arriba y se asienta; nada antes de su tiempo
      alto = alto === undefined ? 3.2 : alto; dur = dur || 0.5;
      var k = seg(t, t0, t0 + dur);
      o.visible = t >= t0;
      if (o.userData.y0 === undefined) o.userData.y0 = o.position.y;
      o.position.y = o.userData.y0 + alto * (1 - eob(k));
    };
    var crece = function (o, t, t0, dur) { var k = eob(seg(t, t0, t0 + (dur || 0.55))); o.visible = t >= t0; o.scale.y = Math.max(0.001, k); };
    var enciende = function (m, nombre, k, fuerza) {   // un material pasa a su color de acento (k 0→1)
      if (m.userData.c0 === undefined) m.userData.c0 = m.color.clone();
      m.color.copy(m.userData.c0).lerp(c("acento"), k);
      m.emissive.copy(c("acento")); m.emissiveIntensity = (fuerza === undefined ? 0.2 : fuerza) * k;
    };
    return { THREE: T, mundo: mundo, c: c, mat: mat, malla: malla, caja: caja, cil: cil, cono: cono, prisma: prisma, esfera: esfera, add: add, grupo: grupo,
             base: base, techo: techo, casa: casa, arbol: arbol, cae: cae, crece: crece, enciende: enciende,
             seg: seg, eo: eo, eob: eob, eio: eio, rnd: rnd, deg: deg, clamp: clamp };
  }

  window.MESA_3D = function (el, A, def) {
    def = def || {};
    var W = A.w, H = A.h, cv = document.createElement("canvas");
    cv.width = W * 2; cv.height = H * 2;
    cv.style.cssText = "position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px";
    el.style.position = "relative";
    el.insertBefore(cv, el.firstChild);   // el lienzo, debajo: los rótulos DOM del módulo (antes o después) quedan siempre encima
    var listo = null;   // {ren, scene, cam, mundo, u, upd}
    function armar() {
      var T = window.THREE;
      if (!T) return null;
      var ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
      ren.setPixelRatio(1); ren.setSize(W * 2, H * 2, false);
      ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.outputColorSpace = T.SRGBColorSpace;
      ren.setClearColor(0x000000, 0);
      var scene = new T.Scene(), eje = new T.Group(), mundo = new T.Group();
      var fo = def.foco && isFinite(def.foco.x) && isFinite(def.foco.z) ? def.foco : null;
      if (fo) { eje.position.set(fo.x, 0, fo.z); mundo.position.set(-fo.x, 0, -fo.z); }   // el giro único pivota en el foco
      scene.add(eje); eje.add(mundo);
      scene.add(new T.HemisphereLight(0xffffff, 0x6b6660, 1.9));
      var sol = new T.DirectionalLight(0xfff4e2, 2.6);
      sol.position.set(-6, 14, 8); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
      sol.shadow.camera.left = -12; sol.shadow.camera.right = 12; sol.shadow.camera.top = 12; sol.shadow.camera.bottom = -12;
      sol.shadow.camera.near = 1; sol.shadow.camera.far = 40; sol.shadow.bias = -0.0008;
      scene.add(sol);
      // con foco, la zona de `ancho` cabe en el lado corto de la pieza
      var F = fo && fo.ancho > 0 ? fo.ancho * Math.max(1, H / W) : (def.encuadre || 12), d = 30;
      var cx = fo ? fo.x : 0, cz = fo ? fo.z : 0;
      var cam = new T.OrthographicCamera(-F * W / H / 2, F * W / H / 2, F / 2, -F / 2, 0.1, 200);
      cam.position.set(cx + d * 0.62, d * 0.62, cz + d * 0.62); cam.lookAt(cx, def.mira === undefined ? 0.6 : def.mira, cz); cam.updateProjectionMatrix();
      var u = utiles(T, el, mundo);
      // dónde cae en la pieza (px, desde su esquina) un punto del mundo, con el giro de ese cuadro: para pegar rótulos DOM
      u.proy = function (x, y, z) {
        scene.updateMatrixWorld(true);
        var v = new T.Vector3(x, y, z).applyMatrix4(mundo.matrixWorld).project(cam);
        return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H];
      };
      // un suelo invisible que solo recibe la sombra (un objeto suelto, sin losa)
      u.sombra = function (w, d, fuerza) {
        var m = new T.Mesh(new T.PlaneGeometry(w, d), new T.ShadowMaterial({ opacity: fuerza === undefined ? 0.35 : fuerza }));
        m.rotation.x = -Math.PI / 2; m.position.y = 0.001; m.receiveShadow = true; mundo.add(m);
        return m;
      };
      var upd = def.armar(u) || function () {};
      return { ren: ren, scene: scene, cam: cam, mundo: mundo, eje: eje, u: u, upd: upd };
    }
    var giro = Math.min(15, Math.abs(def.giro === undefined ? 13 : def.giro));
    function cuadro(tl_local) {
      if (!listo) listo = armar();
      if (!listo) return;   // three.js aún no llegó: este cuadro espera
      var t = A.ya ? 999 : tl_local - A.t0;
      el.style.visibility = t < -0.35 ? "hidden" : "visible";   // visible desde que la pieza empieza a caer (LEAD 0.3 s)   // nada antes de que la voz la nombre (A2): ni el 3D ni sus rótulos
      listo.eje.rotation.y = deg(-giro + giro * eio(seg(t, 0.15, 1.7)));   // gira ≤ 15° una vez (alrededor del foco, si hay) y queda quieta
      listo.upd(t, listo.u);
      listo.ren.render(listo.scene, listo.cam);
    }
    var L = Math.max(0.1, A.dur || (A.t0 + 30));
    var px = { v: 0 };
    A.tl.fromTo(px, { v: 0 }, { v: L, duration: L, ease: "none", immediateRender: false, onUpdate: function () { cuadro(px.v); } }, 0);
  };
})();
