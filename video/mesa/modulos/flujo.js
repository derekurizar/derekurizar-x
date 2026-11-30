// video/mesa/modulos/flujo.js — módulo de la mesa (clase grafica): «¿quién elige a quién?». De 2 a 4 fichas de papel en
// vertical, unidas por flechas que bajan y se trazan; junto a cada flecha, cuántos pasan (una fila de puntos que se llena)
// y su rótulo condensado. La última ficha, en el acento: lo que resulta. Contrato: referencias/roles/mesa-constructor.md
//   datos: cajas [{nombre, que}] (2–4) · pasos [{cantidad (1–60, opcional), texto}] (uno por flecha) · fuente ·
//          caja2_dice, caja3_dice, caja4_dice (la voz nombra esa caja: su flecha se traza y la caja aterriza)
//   sin *_dice, cada paso cae 0.8 s después del anterior desde A.t0.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["flujo"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0;
  var W = A.w || 600, H = A.h || 640;
  function mk(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = String(txt);
    padre.appendChild(d);
    return d;
  }
  function cl(v, a, b) { return Math.max(a, Math.min(b, v)); }

  var cajas = (datos.cajas || []).slice(0, 4);
  var n = cajas.length;
  if (n < 1) return;
  var pasos = datos.pasos || [];
  var nn = cl(n, 2, 4);
  // medidas por cuántas cajas
  var BH = {2: 150, 3: 128, 4: 100}[nn], GH = {2: 150, 3: 102, 4: 64}[nn];
  var FN = {2: 56, 3: 52, 4: 46}[nn], FQ = {2: 40, 3: 38, 4: 34}[nn], FL = {2: 44, 3: 40, 4: 34}[nn];
  var fuente = datos.fuente ? String(datos.fuente) : "";
  var pieH = fuente ? 40 : 0;
  var alto = n * BH + (n - 1) * GH;
  var y0 = Math.max(0, Math.round((H - pieH - alto) / 2));
  var bx = 14, bw = W - 28;
  var ax = bx + 64;                 // eje de las flechas
  var lx = ax + 46, lw = W - lx - 8; // rótulos y puntos
  var giro = [-0.8, 0.6, -0.5, 0.4];

  // ---- las cajas (fichas de papel; la última, en el acento)
  var nodos = [];
  for (var i = 0; i < n; i++) {
    var c = cajas[i] || {};
    var ultima = (i === n - 1) && n > 1;
    var top = y0 + i * (BH + GH);
    var fondo = ultima ? "linear-gradient(180deg,rgba(0,0,0,0) 55%,rgba(0,0,0,.10)),var(--acento)"
                       : "linear-gradient(180deg,rgba(0,0,0,0) 55%,rgba(0,0,0,.06)),var(--papel)";
    var caja = mk(el, "position:absolute;left:" + bx + "px;top:" + top + "px;width:" + bw + "px;height:" + BH + "px;" +
      "background:" + fondo + ";box-shadow:0 12px 26px rgba(0,0,0,.55),0 2px 4px rgba(0,0,0,.35);overflow:hidden;" +
      "transform:rotate(" + giro[i] + "deg)");
    // marco interior y lomo, como una ficha de archivo
    mk(caja, "position:absolute;left:8px;top:8px;right:8px;bottom:8px;border:1.5px solid rgba(0,0,0,.14)");
    mk(caja, "position:absolute;left:0;top:0;bottom:0;width:7px;background:" + (ultima ? "rgba(0,0,0,.22)" : "var(--sepia2)"));
    // esquina doblada
    mk(caja, "position:absolute;right:0;bottom:0;width:30px;height:30px;" +
      "background:linear-gradient(to top left,var(--mesa) 50%," + (ultima ? "rgba(0,0,0,.25)" : "var(--papel2)") + " 50%)");
    // número de orden
    mk(caja, "position:absolute;right:20px;top:15px;font:600 22px/1 'JetBrains Mono',monospace;letter-spacing:.08em;" +
      "color:" + (ultima ? "var(--tinta)" : "var(--sepia)") + ";opacity:.75", (i < 9 ? "0" : "") + (i + 1));
    var nom = String(c.nombre || "");
    var que = String(c.que || "");
    var aw = bw - 24 - 70;
    var fn = cl(Math.floor(aw / (Math.max(nom.length, 1) * 0.45)), 34, FN);
    var fq = que ? cl(Math.floor(aw / (Math.max(que.length, 1) * 0.43)), 34, FQ) : 0;
    var th = fn + (que ? 8 + fq : 0);
    var pt = Math.max(6, Math.round((BH - th) / 2));
    mk(caja, "position:absolute;left:26px;top:" + pt + "px;width:" + aw + "px;white-space:nowrap;" +
      "font:800 " + fn + "px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;letter-spacing:.01em;" +
      "color:var(--tinta)", nom);
    if (que) mk(caja, "position:absolute;left:27px;top:" + (pt + fn + 8) + "px;width:" + aw + "px;white-space:nowrap;" +
      "font:italic 400 " + fq + "px/1 'Instrument Serif',serif;color:" + (ultima ? "var(--tinta)" : "var(--sepia)"), que);
    nodos.push({caja: caja, top: top, giro: giro[i]});
  }

  // ---- el pie: la fuente
  if (fuente) {
    var ff = cl(Math.floor(bw / (fuente.length * 0.6)), 18, 22);
    mk(el, "position:absolute;left:" + bx + "px;top:" + (H - 30) + "px;width:" + bw + "px;white-space:nowrap;overflow:hidden;" +
      "font:500 " + ff + "px/1 'JetBrains Mono',monospace;letter-spacing:.04em;color:var(--gris)", fuente);
  }

  // ---- las flechas, con cuántos pasan
  var anterior = t0;
  for (var k = 1; k < n; k++) {
    var p = pasos[k - 1] || {};
    var gTop = nodos[k - 1].top + BH, gBot = nodos[k].top;
    var L = (gBot - gTop) - 30;
    var nodo = mk(el, "position:absolute;left:" + (ax - 7) + "px;top:" + (gTop + 2) + "px;width:14px;height:14px;border-radius:50%;" +
      "background:var(--papel2);box-shadow:0 2px 4px rgba(0,0,0,.5)");
    var linea = mk(el, "position:absolute;left:" + (ax - 3) + "px;top:" + (gTop + 9) + "px;width:6px;height:" + L + "px;" +
      "background:var(--papel2);border-radius:3px;box-shadow:0 2px 4px rgba(0,0,0,.4)");
    var punta = mk(el, "position:absolute;left:" + (ax - 13) + "px;top:" + (gTop + 9 + L - 2) + "px;width:26px;height:18px;" +
      "background:var(--papel2);clip-path:polygon(0 0,100% 0,50% 100%)");
    // rótulo y puntos
    var q = (p.cantidad !== undefined && p.cantidad !== null && !isNaN(Number(p.cantidad))) ? cl(Math.round(Number(p.cantidad)), 1, 60) : 0;
    var rows = q > 34 ? 2 : (q ? 1 : 0);
    var porFila = rows ? Math.ceil(q / rows) : 0;
    var hueco = gBot - gTop;
    var pitch = rows ? Math.min(22, lw / porFila, (hueco - FL - 14) / rows) : 0;
    var dot = Math.max(5, Math.round(pitch * 0.7));
    var contH = (p.texto ? FL : 0) + (rows ? 7 + rows * pitch : 0);
    var cy = gTop + Math.round((hueco - contH) / 2);
    var rot = null;
    if (p.texto) {
      var fl = cl(Math.floor(lw / (String(p.texto).length * 0.45)), 30, FL);
      rot = mk(el, "position:absolute;left:" + lx + "px;top:" + (cy + (FL - fl)) + "px;width:" + lw + "px;white-space:nowrap;" +
        "font:800 " + fl + "px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;letter-spacing:.02em;" +
        "color:var(--papel);text-shadow:0 2px 6px rgba(0,0,0,.5)", p.texto);
    }
    var llenos = [], anillos = [];
    var dy = cy + (p.texto ? FL + 7 : 0);
    for (var j = 0; j < q; j++) {
      var fila = Math.floor(j / porFila), col = j % porFila;
      var anillo = mk(el, "position:absolute;left:" + Math.round(lx + col * pitch) + "px;top:" + Math.round(dy + fila * pitch) + "px;" +
        "width:" + dot + "px;height:" + dot + "px;border-radius:50%;box-sizing:border-box;border:2px solid var(--filo)");
      anillos.push(anillo);
      llenos.push(mk(anillo, "position:absolute;left:-2px;top:-2px;width:" + dot + "px;height:" + dot + "px;border-radius:50%;" +
        "background:var(--papel);box-shadow:0 1px 2px rgba(0,0,0,.4)"));
    }
    if (A.ya) continue;
    var clave = "caja" + (k + 1);
    var dicho = A.t && (typeof A.t[clave] === "number" ? A.t[clave] : (typeof A.t[clave + "_dice"] === "number" ? A.t[clave + "_dice"] : null));
    var tk = (dicho !== null && dicho !== undefined) ? dicho : t0 + 0.5 + 0.8 * (k - 1);
    tk = Math.max(tk, t0 + 0.2, anterior + 0.45);
    anterior = tk;
    tl.fromTo(nodo, {opacity: 0}, {opacity: 1, duration: 0.12, ease: "none"}, tk);
    tl.fromTo(linea, {height: 0}, {height: L, duration: 0.34, ease: "power2.inOut"}, tk);
    tl.fromTo(punta, {opacity: 0, y: -12}, {opacity: 1, y: 0, duration: 0.16, ease: "power2.out"}, tk + 0.26);
    if (rot) tl.fromTo(rot, {opacity: 0, x: -14}, {opacity: 1, x: 0, duration: 0.3, ease: "power3.out"}, tk + 0.08);
    if (q) {
      // los anillos vacíos aparecen con su flecha (nada antes de la voz) y luego se llenan uno a uno
      tl.fromTo(anillos, {opacity: 0}, {opacity: 1, duration: 0.15, ease: "none"}, tk + 0.06);
      var paso = Math.min(0.035, 0.6 / q);
      tl.fromTo(llenos, {opacity: 0, scale: 0.3}, {opacity: 1, scale: 1, duration: 0.12, ease: "power2.out", stagger: paso}, tk + 0.15);
    }
    var b = nodos[k];
    tl.fromTo(b.caja, {opacity: 0, y: -28, rotation: b.giro + 3}, {opacity: 1, y: 0, rotation: b.giro, duration: 0.4, ease: "power3.out"}, tk + 0.3);
  }
};
