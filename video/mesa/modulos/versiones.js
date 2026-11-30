// video/mesa/modulos/versiones.js — módulo de la mesa (clase otro): «dos versiones». Dos columnas separadas por una línea
// fina, cada una con su encabezado (JetBrains Mono, en el acento las dos por igual); los argumentos, fichas de papel
// levemente giradas, caen en su columna cuando la voz los dice, alternando; abajo, el estado del caso como sello neutro
// en crema. Nada marca quién tiene razón: las dos columnas son simétricas. Contrato: referencias/roles/mesa-constructor.md
//   datos: izquierda {titulo, argumentos [1–3]} · derecha {titulo, argumentos [1–3]} · estado · estado_dice ·
//          izq1_dice… izq3_dice, der1_dice… der3_dice (la voz dice ese argumento: su ficha cae)
//   sin *_dice, las fichas caen alternando (izq1, der1, izq2…) cada 0.38 s desde A.t0 y el sello 0.42 s después.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["versiones"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0;
  var W = A.w || 760, H = A.h || 600;
  function mk(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = String(txt);
    padre.appendChild(d);
    return d;
  }
  function cl(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function cuando(clave) {
    if (!A.t) return null;
    if (typeof A.t[clave] === "number") return A.t[clave];
    if (typeof A.t[clave + "_dice"] === "number") return A.t[clave + "_dice"];
    return null;
  }

  var lados = [
    {id: "izq", d: datos.izquierda || {}, x0: 0, giro: [-2.2, 1.4, -1.3], dx: [-6, 8, -2], cae: -8},
    {id: "der", d: datos.derecha || {}, x0: W / 2, giro: [1.8, -1.6, 1.1], dx: [6, -8, 2], cae: 8}
  ];
  var colW = W / 2;
  var estado = datos.estado ? String(datos.estado) : "";

  // ---- encabezados (las dos columnas, iguales)
  var FH = 34, hw = colW - 28;
  var lineas = 1;
  lados.forEach(function (s) {
    var t = String(s.d.titulo || "");
    lineas = Math.max(lineas, Math.min(2, Math.ceil(t.length * 0.6 * FH / hw)));
  });
  var headH = lineas * 40;
  lados.forEach(function (s) {
    mk(el, "position:absolute;left:" + (s.x0 + 14) + "px;top:12px;width:" + hw + "px;" +
      "font:600 " + FH + "px/40px 'JetBrains Mono',monospace;letter-spacing:-.01em;color:var(--acento)", s.d.titulo || "");
    mk(el, "position:absolute;left:" + (s.x0 + 14) + "px;top:" + (12 + headH + 10) + "px;width:" + hw + "px;height:2px;background:var(--filo)");
  });
  // la línea fina que separa
  var abajo = estado ? H - 124 : H - 6;
  mk(el, "position:absolute;left:" + (colW - 1) + "px;top:4px;width:2px;height:" + (abajo - 4) + "px;background:var(--filo)");

  // ---- las fichas
  var arriba = 12 + headH + 34;
  var fondoCartas = estado ? H - 132 : H - 10;
  var m = 1;
  lados.forEach(function (s) { m = Math.max(m, Math.min(3, (s.d.argumentos || []).length)); });
  var slot = (fondoCartas - arriba) / m;
  var FS = m === 3 ? 38 : 42;
  var cw = colW - 50;
  var orden = [];
  lados.forEach(function (s) {
    var args = (s.d.argumentos || []).slice(0, 3);
    for (var j = 0; j < args.length; j++) {
      var top = Math.round(arriba + slot * j + (s.id === "der" ? 12 : 0));
      var left = Math.round(s.x0 + (colW - cw) / 2 + s.dx[j]);
      var ficha = mk(el, "position:absolute;left:" + left + "px;top:" + top + "px;width:" + cw + "px;box-sizing:border-box;" +
        "padding:22px 22px 18px;background:repeating-linear-gradient(180deg,rgba(0,0,0,0) 0 39px,rgba(0,0,0,.07) 39px 40px)," +
        "linear-gradient(160deg,rgba(0,0,0,0) 60%,rgba(0,0,0,.06)),var(--papel);" +
        "box-shadow:0 14px 26px rgba(0,0,0,.5),0 2px 4px rgba(0,0,0,.3);transform:rotate(" + s.giro[j] + "deg)");
      mk(ficha, "font:800 " + FS + "px/1.04 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;letter-spacing:.01em;" +
        "color:var(--tinta)", args[j]);
      // la cinta que la sujeta a la mesa
      mk(ficha, "position:absolute;left:" + Math.round((cw - 96) / 2 + s.dx[j] * 2) + "px;top:-13px;width:96px;height:28px;" +
        "background:var(--papel2);opacity:.8;box-shadow:0 1px 3px rgba(0,0,0,.25);transform:rotate(" + (-s.giro[j] * 1.6) + "deg);" +
        "clip-path:polygon(0 10%,4% 0,50% 5%,96% 0,100% 12%,98% 50%,100% 90%,95% 100%,50% 94%,4% 100%,0 88%,2% 50%)");
      orden.push({ficha: ficha, clave: s.id + (j + 1), giro: s.giro[j], cae: s.cae, j: j, lado: s.id === "izq" ? 0 : 1});
    }
  });
  // alternando: izq1, der1, izq2, der2…
  orden.sort(function (a, b) { return (a.j - b.j) || (a.lado - b.lado); });

  // ---- el estado del caso: un sello neutro en crema
  var sello = null;
  if (estado) {
    var fe = cl(Math.floor((W - 160) / (estado.length * 0.46)), 34, 44);
    var fila = mk(el, "position:absolute;left:0;top:" + (H - 104) + "px;width:" + W + "px;height:100px;text-align:center");
    sello = mk(fila, "display:inline-block;margin-top:8px;padding:16px 30px 14px;border:4px solid var(--papel);" +
      "outline:2px solid var(--papel);outline-offset:-10px;white-space:nowrap;" +
      "font:800 " + fe + "px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;letter-spacing:.06em;color:var(--papel);" +
      "opacity:.92;transform:rotate(-2.5deg);" +
      "-webkit-mask-image:linear-gradient(100deg,rgba(0,0,0,1) 0 55%,rgba(0,0,0,.72) 70%,rgba(0,0,0,1) 86%);" +
      "mask-image:linear-gradient(100deg,rgba(0,0,0,1) 0 55%,rgba(0,0,0,.72) 70%,rgba(0,0,0,1) 86%)", estado);
  }

  if (A.ya) return;
  var ultimo = t0;
  for (var i = 0; i < orden.length; i++) {
    var o = orden[i];
    var dicho = cuando(o.clave);
    var tc = (dicho !== null) ? dicho : t0 + 0.3 + 0.38 * i;
    tc = Math.max(tc, t0 + 0.1);
    ultimo = Math.max(ultimo, tc);
    tl.fromTo(o.ficha, {opacity: 0, y: -70, rotation: o.giro + o.cae},
      {opacity: 1, y: 0, rotation: o.giro, duration: 0.36, ease: "power3.out"}, tc);
  }
  if (sello) {
    var de = cuando("estado");
    var te = (de !== null) ? de : ultimo + 0.42;
    te = Math.max(te, t0 + 0.2);
    tl.fromTo(sello, {opacity: 0, scale: 1.3, rotation: -7},
      {opacity: 0.92, scale: 1, rotation: -2.5, duration: 0.2, ease: "power4.in"}, te);
  }
};
