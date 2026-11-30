// video/mesa/modulos/minihemiciclo.js — MINIATURA 3D de la mesa (3c): el pleno del Congreso, 160 curules low poly en un
// semicírculo de seis filas escalonadas, de frente a la cámara. Los votos se encienden con la voz, de izquierda a derecha
// como en el hemiciclo del flujo /congreso: a favor (en el acento, por tandas, desde la izquierda), los ausentes en gris,
// los que quedan sin voto en piedra y en contra en tinta (desde el extremo derecho). El umbral es una línea radial oscura
// en la curul que hace falta (81 o 107) con su rótulo; arriba, el contador DOM «92 a favor · necesitaba 81» y, si viene
// `resultado`, el sello al final. Contrato: referencias/roles/mesa-constructor.md § Miniaturas 3D.
//   datos: total (160) · a_favor* · en_contra · ausentes · umbral (81) · resultado · a_favor_dice · en_contra_dice ·
//          ausentes_dice · umbral_dice · resultado_dice
//   sin *_dice: umbral 0.4 s · a favor 1.0–2.6 s · en contra y ausentes 2.9–3.7 s · sello ≈ 4.0 s (desde que aterriza).
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minihemiciclo"] = function (el, datos, A) {
  var W = A.w || 600, H = A.h || 480;
  var F = 9.0, MIRA = 1.25;
  var num = function (v, d) { v = Number(v); return isFinite(v) && v >= 0 ? Math.round(v) : d; };
  var TOT = Math.max(20, Math.min(400, num(datos.total, 160)));
  var AF = Math.min(TOT, num(datos.a_favor, 0));
  var EC = Math.min(TOT - AF, num(datos.en_contra, 0));
  var AU = Math.min(TOT - AF - EC, num(datos.ausentes, 0));
  var UM = Math.max(1, Math.min(TOT, num(datos.umbral, 81)));
  var RES = datos.resultado ? String(datos.resultado) : "";

  // ---- los tiempos (segundos desde que la pieza aterriza)
  var tk = function (k, d) {   // A.t trae la clave con o sin «_dice»
    if (!A.t) return d;
    var v = typeof A.t[k] === "number" ? A.t[k] : A.t[k + "_dice"];
    return typeof v === "number" ? v - A.t0 : d;
  };
  var tUm = tk("umbral", 0.4);
  var tAf = tk("a_favor", 1.0), dAf = Math.min(1.6, 0.25 + AF * 0.016);
  var tEc = tk("en_contra", 2.9), dEc = Math.min(0.8, 0.2 + EC * 0.02);
  var tAu = tk("ausentes", tEc), dAu = Math.min(0.6, 0.2 + AU * 0.02);
  var tRes = tk("resultado", Math.max(3.9, tAf + dAf + 0.5, (EC ? tEc + dEc : 0) + 0.5, (AU ? tAu + dAu : 0) + 0.5));

  // ---- el DOM: contador, rótulo del umbral y sello
  function mk(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = String(txt);
    padre.appendChild(d);
    return d;
  }
  var COND = "font-family:'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;";
  var capa = mk(el, "position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px;pointer-events:none;z-index:2");
  var fila1 = mk(capa, "position:absolute;left:6px;top:0;height:96px;opacity:0;white-space:nowrap");
  var nAf = mk(fila1, "position:absolute;left:0;top:-6px;" + COND + "font-weight:800;font-size:104px;line-height:104px;" +
    "color:var(--acento);text-shadow:0 3px 10px rgba(0,0,0,.45)", "0");
  var digs = String(AF).length, anchoN = Math.round(digs * 104 * 0.42) + 16;
  var txt1 = mk(fila1, "position:absolute;left:" + anchoN + "px;top:12px;" + COND + "font-weight:700;font-size:38px;line-height:40px;" +
    "color:var(--papel);text-shadow:0 2px 6px rgba(0,0,0,.5)", "a favor · necesitaba " + UM);
  var fila2 = mk(capa, "position:absolute;left:" + (anchoN + 6) + "px;top:54px;opacity:0;" + COND + "font-weight:600;font-size:34px;" +
    "line-height:36px;color:var(--gris);white-space:nowrap;text-shadow:0 2px 6px rgba(0,0,0,.5)", "");
  var chip = mk(capa, "position:absolute;left:0;top:0;opacity:0;padding:2px 10px 0;background:var(--tinta);color:var(--papel);" +
    "font:700 34px/38px 'JetBrains Mono',monospace;border:2px solid var(--papel);box-shadow:0 4px 10px rgba(0,0,0,.4)", String(UM));
  var sello = null;
  if (RES) {
    var fs = RES.length > 12 ? 44 : 54;
    sello = mk(capa, "position:absolute;right:18px;bottom:22px;opacity:0;padding:6px 18px 2px;" + COND + "font-weight:800;" +
      "font-size:" + fs + "px;line-height:" + Math.round(fs * 1.05) + "px;letter-spacing:.03em;color:var(--papel);" +
      "background:var(--tinta);border:5px solid var(--papel);outline:2px solid var(--tinta);" +
      "box-shadow:0 8px 20px rgba(0,0,0,.5);white-space:nowrap", RES);
  }
  var linea2 = function (ec, au) {
    var p = [];
    if (EC) p.push(ec + " en contra");
    if (AU) p.push(au + " ausentes");
    return p.join(" · ");
  };

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: 12,
    armar: function (u) {
      var T = u.THREE;
      // el hemiciclo de frente: su eje mira a la cámara (local +z hacia ella, +x a la derecha de la pantalla)
      var G = u.grupo();
      G.rotation.y = Math.PI / 4;
      var CZ = -1.75;   // el centro del conjunto queda en el origen (el giro lo hace sobre sí mismo)
      G.position.set(-Math.sin(Math.PI / 4) * CZ, 0, -Math.cos(Math.PI / 4) * CZ);
      var losa = u.base(10.6, 5.9);
      G.add(losa);
      losa.position.z = -1.95;

      // las gradas: seis medias coronas escalonadas
      var radios = [1.75, 2.27, 2.79, 3.31, 3.83, 4.35], PASO = 0.13;
      radios.forEach(function (r, j) {
        var s = new T.Shape();
        var r1 = r - 0.28, r2 = r + 0.26;
        s.absarc(0, 0, r2, 0, Math.PI, false);
        s.absarc(0, 0, r1, Math.PI, 0, true);
        var g = new T.ExtrudeGeometry(s, { depth: PASO * (j + 1), bevelEnabled: false, curveSegments: 18 });
        g.rotateX(-Math.PI / 2);
        u.add(u.malla(g, u.mat("canto")), 0, 0, 0, G);
      });
      // la mesa directiva y la tribuna, al frente
      u.add(u.caja(2.0, 0.42, 0.62, "madera"), 0, 0, 0.55, G);
      u.add(u.caja(2.12, 0.06, 0.74, "oscuro"), 0, 0.42, 0.55, G);
      u.add(u.caja(0.5, 0.5, 0.36, "madera"), 0, 0, -0.45, G);
      u.add(u.caja(0.58, 0.05, 0.44, "oscuro"), 0, 0.5, -0.45, G);

      // las curules: asiento + respaldo, de cara al centro
      var M = {
        sin: u.mat("pared"), favor: u.mat("acento", { unico: true, emissiveIntensity: 0.12 }),
        contra: u.mat("oscuro"), ausente: u.mat("metal")
      };
      M.favor.emissive.copy(u.c("acento"));
      var tot = radios.reduce(function (a, r) { return a + r; }, 0), falta = TOT, cur = [];
      radios.forEach(function (r, j) {
        var n = j === radios.length - 1 ? falta : Math.round(TOT * r / tot);
        falta -= n;
        for (var i = 0; i < n; i++) {
          var a = Math.PI * (i + 0.5) / n;
          var g = new T.Group();
          var asiento = u.caja(0.24, 0.14, 0.22, M.sin);
          var respaldo = u.caja(0.24, 0.2, 0.06, M.sin);
          u.add(asiento, 0, 0, 0, g);
          u.add(respaldo, 0, 0.14, -0.1, g);
          g.rotation.y = a - Math.PI / 2;
          u.add(g, Math.cos(a) * r, PASO * (j + 1), -Math.sin(a) * r, G);
          cur.push({ g: g, piezas: [asiento, respaldo], a: a, r: r, y0: PASO * (j + 1) });
        }
      });
      // de izquierda a derecha (ángulo de π a 0), y en cada cuña de adentro hacia afuera
      cur.sort(function (p, q) { return (q.a - p.a) || (p.r - q.r); });
      // a favor desde la izquierda; luego los ausentes; en contra desde el extremo derecho; lo demás, sin voto
      cur.forEach(function (c, i) {
        if (i < AF) { c.tipo = "favor"; c.on = tAf + dAf * Math.floor(i / Math.max(1, Math.ceil(AF / 12))) / 12; }
        else if (i < AF + AU) { var k = i - AF; c.tipo = "ausente"; c.on = tAu + dAu * k / Math.max(1, AU); }
        else if (i >= TOT - EC) { var q = TOT - 1 - i; c.tipo = "contra"; c.on = tEc + dEc * Math.floor(q / Math.max(1, Math.ceil(EC / 6))) / 6; }
        else { c.tipo = "sin"; c.on = 1e9; }
      });

      // el umbral: una línea radial oscura entre la curul que hace falta y la siguiente, con su poste
      var aU = UM >= TOT ? 0.02 : (cur[UM - 1].a + cur[UM].a) / 2;
      var marca = u.grupo(G);
      marca.rotation.y = aU;
      u.add(u.caja(3.3, 0.06, 0.07, "oscuro"), 3.2, 0.92, 0, marca);
      u.add(u.caja(0.08, 0.98, 0.08, "oscuro"), 4.86, 0, 0, marca);
      u.add(u.caja(0.08, 0.98, 0.08, "oscuro"), 1.4, 0, 0, marca);
      var punta = new T.Object3D();
      u.add(punta, 4.86, 1.0, 0, marca);

      // proyección isométrica (la de la cámara del runtime) para poner el rótulo del umbral sobre su poste
      var R = new T.Vector3(1, 0, -1).normalize(), U = new T.Vector3(-1, 2, -1).normalize(), L = new T.Vector3(0, MIRA, 0);
      var v = new T.Vector3();
      var ve = function (x, a, b) { var k = u.eo(u.seg(x, a, b)); return k; };

      return function (t) {
        // curules
        var nAfOn = 0, nEc = 0, nAu = 0;
        cur.forEach(function (c) {
          var on = t >= c.on;
          var m = on ? M[c.tipo] : M.sin;
          if (c.piezas[0].material !== m) { c.piezas[0].material = m; c.piezas[1].material = m; }
          var k = t - c.on;
          c.g.position.y = c.y0 + (on && k < 0.28 ? 0.16 * Math.sin(Math.PI * k / 0.28) : 0);
          if (on && c.tipo === "favor") nAfOn++;
          if (on && c.tipo === "contra") nEc++;
          if (on && c.tipo === "ausente") nAu++;
        });
        // la marca del umbral crece desde la grada
        var km = u.eob(u.seg(t, tUm, tUm + 0.5));
        marca.visible = t >= tUm;
        marca.scale.set(1, Math.max(0.001, km), 1);

        // DOM
        var vis = t >= 0;
        capa.style.visibility = vis ? "visible" : "hidden";
        var k1 = ve(t, Math.min(tUm, tAf) - 0.05, Math.min(tUm, tAf) + 0.3);
        fila1.style.opacity = k1.toFixed(3);
        fila1.style.transform = "translateY(" + (10 * (1 - k1)).toFixed(1) + "px)";
        nAf.textContent = String(nAfOn);
        var t2 = Math.min(EC ? tEc : 1e9, AU ? tAu : 1e9);
        var k2 = (EC || AU) ? ve(t, t2, t2 + 0.3) : 0;
        fila2.style.opacity = k2.toFixed(3);
        fila2.textContent = linea2(nEc, nAu);

        u.mundo.updateMatrixWorld(true);
        punta.getWorldPosition(v);
        v.sub(L);
        var px = W / 2 + v.dot(R) * H / F, py = H / 2 - v.dot(U) * H / F;
        var cw = String(UM).length * 21 + 24;
        chip.style.left = Math.max(0, Math.min(W - cw, px - cw / 2)).toFixed(1) + "px";
        chip.style.top = (py - 46).toFixed(1) + "px";
        var kc = ve(t, tUm + 0.2, tUm + 0.5);
        chip.style.opacity = kc.toFixed(3);

        if (sello) {
          var ks = u.seg(t, tRes, tRes + 0.22);
          sello.style.opacity = (t >= tRes ? Math.min(1, ks * 2) : 0).toFixed(3);
          sello.style.transform = "rotate(-7deg) scale(" + (1.35 - 0.35 * u.eo(ks)).toFixed(3) + ")";
        }
      };
    }
  });
};
