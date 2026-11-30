// video/mesa/modulos/rutadinero.js — módulo de la mesa (clase grafica): «Siga el dinero». Quién da y quién recibe entran
// como fichas de papel (2 a 4, en zigzag de arriba abajo); entre cada par una flecha se traza, tres billetes con «Q» viajan
// por ella (salen de debajo de una ficha y se meten debajo de la otra) y el monto aterriza junto a la flecha en una
// etiqueta oscura. El borde de acento lo lleva solo la última etiqueta que aterrizó (lo que la voz está diciendo).
//
// Contrato (referencias/roles/mesa-constructor.md): MESA_MODULOS["<id>"] = function (el, datos, A) { … }
//   datos  {nodos: [{nombre, rol}] (2–4), montos: [texto por tramo], tramo1_dice, tramo2_dice, tramo3_dice}
//   A.t    {tramo1, tramo2, tramo3}: el segundo en que la voz dice cada tramo; si no vienen, escalonado desde A.t0
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["rutadinero"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0, W = A.w, H = A.h, T0 = A.t || {};
  var nodos = (datos.nodos || []).slice(0, 4);
  var n = nodos.length;
  if (!n) return;
  var montos = datos.montos || [];
  function div(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    padre.appendChild(d);
    return d;
  }
  function texto(v) { return v == null ? "" : String(v).trim(); }
  // el tamaño de letra para que `txt` quepa en `ancho` (Archivo condensada: ≈ em por letra); nunca menos de 34 px
  function cabe(txt, ancho, base, em) {
    return Math.max(34, Math.min(base, Math.floor(ancho / (em * Math.max(1, txt.length)))));
  }
  function capa() { return div(el, "position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px"); }
  // de abajo arriba: las flechas, los billetes (pasan por debajo de las fichas), las fichas y las etiquetas
  var capaLin = capa(), capaBil = capa(), capaFic = capa(), capaEti = capa();

  // ---- las fichas, en zigzag ----
  var CW = Math.min(340, Math.round(W * 0.45));
  var FSN = n >= 4 ? 46 : 52;
  var CH = 68 + FSN;
  var paso = n > 1 ? (H - CH) / (n - 1) : 0;
  var F = [];
  for (var i = 0; i < n; i++) {
    var izq = i % 2 === 0;
    var x = izq ? 0 : W - CW;
    var y = n > 1 ? Math.round(i * paso) : Math.round((H - CH) / 2);
    var rot = izq ? -1.2 : 1.0;
    var w = div(capaFic, "position:absolute;left:" + x + "px;top:" + y + "px;width:" + CW + "px;height:" + CH + "px;" +
      "filter:drop-shadow(0 12px 14px rgba(0,0,0,.5));transform:rotate(" + rot + "deg)");
    // la hoja con la esquina doblada (recorte) y su oreja
    var hoja = div(w, "position:absolute;left:0;top:0;width:" + CW + "px;height:" + CH + "px;" +
      "background:linear-gradient(180deg,rgba(0,0,0,0) 70%,rgba(0,0,0,.05)),var(--papel);" +
      "clip-path:polygon(0 0," + (CW - 30) + "px 0,100% 30px,100% 100%,0 100%)");
    div(hoja, "position:absolute;left:0;top:0;width:100%;height:8px;background:var(--sepia2)");
    var nodo = nodos[i] || {};
    var rol = texto(nodo.rol), nom = texto(nodo.nombre);
    if (rol) {
      div(hoja, "position:absolute;left:22px;top:16px;width:" + (CW - 52) + "px;font:700 34px/34px 'Archivo',sans-serif;" +
        "font-stretch:62%;letter-spacing:.02em;text-transform:uppercase;color:var(--sepia);white-space:nowrap", rol);
      div(hoja, "position:absolute;left:22px;top:52px;width:" + (CW - 44) + "px;height:2px;background:rgba(0,0,0,.12)");
    }
    var fsn = cabe(nom, CW - 40, FSN, 0.47);
    div(hoja, "position:absolute;left:22px;top:" + (rol ? 58 : Math.round((CH + 8 - FSN) / 2)) + "px;width:" + (CW - 36) +
      "px;font:800 " + fsn + "px/" + FSN + "px 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;" +
      "color:var(--tinta);white-space:nowrap", nom);
    div(w, "position:absolute;right:0;top:0;width:30px;height:30px;" +
      "background:linear-gradient(45deg,var(--papel2) 0 46%,rgba(0,0,0,.22) 46% 50%,rgba(0,0,0,0) 50%)");
    F.push({w: w, x: x, y: y, izq: izq, rot: rot});
  }

  // ---- cuándo se traza cada tramo: con la voz (tramoN_dice) o escalonado desde t0 ----
  var T = [], prev = t0;
  for (var k = 1; k < n; k++) {
    var d = T0["tramo" + k];
    var tk = (typeof d === "number") ? d : t0 + 0.7 + (k - 1) * 1.7;
    tk = Math.max(tk, prev + (k === 1 ? 0.45 : 0.8));
    T[k] = tk;
    prev = tk;
  }
  var conEti = [];
  for (k = 1; k < n; k++) if (texto(montos[k - 1])) conEti.push(k);
  var ultima = conEti.length ? conEti[conEti.length - 1] : 0;

  // ---- las flechas, los billetes y las etiquetas ----
  var ST = 6, PUNTA = 20, ROTB = [-7, 4, -2];
  var R = [];
  for (k = 1; k < n; k++) {
    var a = F[k - 1], b = F[k], der = a.izq;          // der: de la ficha de la izquierda a la de la derecha
    var ym = a.y + CH / 2;                             // la flecha sale del costado de la ficha que da…
    var xs = der ? CW - 12 : W - CW + 12;
    var vx = der ? W - CW + Math.round(CW * 0.72) : Math.round(CW * 0.28);
    var ye = b.y - PUNTA - 3;                          // …y baja a la ficha que recibe
    var hz = div(capaLin, "position:absolute;left:" + (der ? xs : vx - ST / 2) + "px;top:" + (ym - ST / 2) + "px;width:" +
      (Math.abs(vx - xs) + ST / 2) + "px;height:" + ST + "px;background:var(--papel2);border-radius:3px;" +
      "box-shadow:0 3px 6px rgba(0,0,0,.35);transform-origin:" + (der ? "0 50%" : "100% 50%"));
    var vt = div(capaLin, "position:absolute;left:" + (vx - ST / 2) + "px;top:" + (ym + ST / 2 - 1) + "px;width:" + ST +
      "px;height:" + (ye - ym - ST / 2 + 2) + "px;background:var(--papel2);box-shadow:0 3px 6px rgba(0,0,0,.35);transform-origin:50% 0");
    var pt = div(capaLin, "position:absolute;left:" + (vx - 15) + "px;top:" + ye + "px;width:0;height:0;" +
      "border-left:15px solid rgba(0,0,0,0);border-right:15px solid rgba(0,0,0,0);border-top:" + PUNTA +
      "px solid var(--papel2);transform-origin:50% 0");
    // los billetes esperan debajo de la ficha que da (ocultos) y terminan debajo de la que recibe
    var bx0 = der ? CW - 54 : W - CW + 54, by1 = b.y + 46;
    var bills = [];
    for (var m = 0; m < 3; m++) {
      bills.push(div(capaBil, "position:absolute;left:" + (bx0 - 40) + "px;top:" + (ym - 23) + "px;width:80px;height:46px;" +
        "border-radius:4px;background:radial-gradient(circle at 16% 50%,rgba(0,0,0,.2) 0 7px,rgba(0,0,0,0) 8px)," +
        "radial-gradient(circle at 84% 50%,rgba(0,0,0,.2) 0 7px,rgba(0,0,0,0) 8px),var(--acento);" +
        "box-shadow:inset 0 0 0 4px var(--acento),inset 0 0 0 6px rgba(0,0,0,.25),0 6px 12px rgba(0,0,0,.45);" +
        "font:800 34px/46px 'Archivo',sans-serif;font-stretch:62%;text-align:center;color:var(--mesa);opacity:0;" +
        "transform:rotate(" + ROTB[m] + "deg)", "Q"));
    }
    // el monto, en el codo de la flecha (por dentro): nunca encima de una ficha
    var mt = texto(montos[k - 1]), eti = null, aro = null, re = der ? -1.5 : 1.5;
    if (mt) {
      var x1 = der ? CW + 14 : vx + 22, x2 = der ? vx - 22 : W - CW - 14;
      var fsl = cabe(mt.toUpperCase(), x2 - x1 - 38, 46, 0.47), HL = 60;
      var yc = (ym + 20 + b.y - 8) / 2;
      eti = div(capaEti, "position:absolute;top:" + Math.round(yc - HL / 2 - 3) + "px;" +
        (der ? "right:" + (W - x2) : "left:" + x1) + "px;height:" + HL + "px;padding:0 16px;background:var(--tinta);" +
        "border:3px solid var(--gris);border-radius:4px;box-shadow:0 10px 22px rgba(0,0,0,.55);" +
        "font:800 " + fsl + "px/" + HL + "px 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;" +
        "color:var(--papel);white-space:nowrap;transform:rotate(" + re + "deg)", mt);
      aro = div(eti, "position:absolute;left:-3px;top:-3px;right:-3px;bottom:-3px;border:3px solid var(--acento);" +
        "border-radius:4px;opacity:" + (k === ultima ? 1 : 0));
    }
    R[k] = {a: a, b: b, xs: xs, vx: vx, ym: ym, ye: ye, hz: hz, vt: vt, pt: pt, bills: bills, bx0: bx0, by1: by1,
      eti: eti, aro: aro, re: re};
  }

  if (A.ya) return;   // el estado final ya está dibujado: fichas, flechas, montos; los billetes, guardados

  // ---- el movimiento ----
  tl.fromTo(F[0].w, {opacity: 0, x: -50, y: -16, rotation: F[0].rot - 4},
    {opacity: 1, x: 0, y: 0, rotation: F[0].rot, duration: 0.5, ease: "power3.out"}, t0);
  for (k = 1; k < n; k++) {
    var r = R[k], t = T[k], fb = r.b;
    // la ficha que recibe entra cuando la voz dice el tramo
    tl.fromTo(fb.w, {opacity: 0, x: fb.izq ? -50 : 50, y: -16, rotation: fb.rot + (fb.izq ? -4 : 4)},
      {opacity: 1, x: 0, y: 0, rotation: fb.rot, duration: 0.5, ease: "power3.out"}, t);
    // la flecha se traza a velocidad pareja: costado, codo, bajada y punta
    var lh = Math.abs(r.vx - r.xs), lv = r.ye - r.ym, LD = 0.55;
    var dh = LD * lh / (lh + lv), dv = LD - dh;
    tl.fromTo(r.hz, {scaleX: 0}, {scaleX: 1, duration: dh, ease: "none"}, t + 0.15);
    tl.fromTo(r.vt, {scaleY: 0}, {scaleY: 1, duration: dv, ease: "none"}, t + 0.15 + dh);
    tl.fromTo(r.pt, {scale: 0}, {scale: 1, duration: 0.2, ease: "back.out(2)"}, t + 0.13 + LD);
    // los billetes viajan detrás de la punta
    var bh = Math.abs(r.vx - r.bx0), bv = r.by1 - r.ym, BD = 0.62;
    var dbh = BD * bh / (bh + bv), dbv = BD - dbh;
    for (m = 0; m < r.bills.length; m++) {
      var bl = r.bills[m], s = t + 0.38 + m * 0.15;
      tl.fromTo(bl, {opacity: 0}, {opacity: 1, duration: 0.04, ease: "none"}, s);
      tl.fromTo(bl, {x: 0}, {x: r.vx - r.bx0, duration: dbh, ease: "none"}, s);
      tl.fromTo(bl, {y: 0}, {y: r.by1 - r.ym, duration: dbv, ease: "none", immediateRender: false}, s + dbh);
      tl.fromTo(bl, {opacity: 1}, {opacity: 0, duration: 0.06, ease: "none", immediateRender: false}, s + BD);
    }
    // el monto aterriza junto a la flecha cuando pasa el primer billete
    if (r.eti) {
      tl.fromTo(r.eti, {opacity: 0, y: -18, rotation: r.re - 5, scale: 1.12},
        {opacity: 1, y: 0, rotation: r.re, scale: 1, duration: 0.38, ease: "back.out(1.7)"}, t + 1.05);
    }
  }
  // el acento pasa de una etiqueta a la siguiente: la anterior se apaga cuando la voz dice el tramo nuevo
  for (var e = 0; e < conEti.length - 1; e++) {
    tl.fromTo(R[conEti[e]].aro, {opacity: 1}, {opacity: 0, duration: 0.3, ease: "none"}, T[conEti[e + 1]]);
  }
};
