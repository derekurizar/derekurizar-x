// video/mesa/modulos/ticket.js — módulo de la mesa (clase cifra): «El ticket». Un ticket de caja (papel blanco, letra
// JetBrains Mono, borde de abajo dentado) que se imprime renglón por renglón: el papel crece y deja ver cada renglón; al
// final el total en grande (letra doble, como la imprime la caja) y un marcador de acento que crece de izquierda a
// derecha sobre el renglón que importa. El módulo NO suma: los montos y el total vienen del plano, con respaldo.
//
// Contrato (referencias/roles/mesa-constructor.md): MESA_MODULOS["<id>"] = function (el, datos, A) { … }
//   datos  {titulo, renglones: [{texto, monto}] (2–8), total, destaca: {texto, monto}, destaca_dice}
//   A.t    {destaca}: el segundo en que la voz dice el renglón que importa; si no viene, al terminar de imprimir
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["ticket"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0, W = A.w, H = A.h, T0 = A.t || {};
  function div(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    padre.appendChild(d);
    return d;
  }
  function span(padre, css, txt) {
    var d = document.createElement("span");
    d.style.cssText = css;
    d.textContent = txt;
    padre.appendChild(d);
    return d;
  }
  function texto(v) { return v == null ? "" : String(v).trim(); }
  function igual(a, b) { return texto(a).toLowerCase() === texto(b).toLowerCase(); }

  var TW = Math.min(W, 440), PAD = 24, CW = TW - 2 * PAD, FS = 34;
  var CPL = Math.floor(CW / (0.6 * FS));          // JetBrains Mono: cada letra mide 0.6 em
  var titulo = texto(datos.titulo) || "TICKET";
  var reng = (datos.renglones || []).slice(0, 8);
  var total = texto(datos.total);
  var des = (datos.destaca && typeof datos.destaca === "object") ? datos.destaca : null;
  var desT = des ? texto(des.texto) : "", desM = des ? texto(des.monto) : "";
  // ¿el renglón que importa ya está impreso? (un renglón con ese texto, o el total); si no, va bajo el total
  var enRenglon = -1, enTotal = false;
  if (desT) {
    for (var i = 0; i < reng.length; i++) if (igual((reng[i] || {}).texto, desT)) { enRenglon = i; break; }
    if (enRenglon < 0 && total && igual(desT, "total")) enTotal = true;
  }
  var extra = (desT || desM) && enRenglon < 0 && !enTotal;

  // ---- el plan del papel: cada paso de impresión, hasta dónde llega el papel y sus filas ----
  function plan(lh, codigo) {
    var y = 22, P = [], f;
    P.push({hasta: y + 42 + 26, filas: [{tipo: "titulo", top: y, h: 42}, {tipo: "linea", top: y + 42, h: 22}]});
    y += 42 + 26;
    for (var r = 0; r < reng.length; r++) {
      var t = texto((reng[r] || {}).texto), m = texto((reng[r] || {}).monto);
      var dos = t.length + 1 + m.length > CPL, h = dos ? 2 * lh : lh;
      f = {tipo: "renglon", top: y, h: h, texto: t, monto: m, dos: dos, lh: lh, marca: r === enRenglon};
      P.push({hasta: y + h, filas: [f]});
      y += h;
    }
    if (total) {
      f = {tipo: "total", top: y + 22, h: 66, monto: total, marca: enTotal};
      P.push({hasta: y + 22 + 66, filas: [{tipo: "linea", top: y, h: 22}, f]});
      y += 22 + 66;
    }
    if (extra) {
      var dos2 = desT.length + 1 + desM.length > CPL, h2 = dos2 ? 2 * lh : lh;
      y += 6;
      f = {tipo: "renglon", top: y, h: h2, texto: desT, monto: desM, dos: dos2, lh: lh, marca: true, fuerte: true};
      P.push({hasta: y + h2, filas: [f]});
      y += h2;
    }
    var pie = [];
    y += 14;
    if (codigo) { pie.push({tipo: "codigo", top: y, h: 44}); y += 44 + 8; }
    pie.push({tipo: "marca", top: y, h: 22});
    y += 22 + 14;
    P.push({hasta: y, filas: pie});
    return {pasos: P, alto: y};
  }
  var DIENTE = 13;
  var L = plan(42, true);
  if (L.alto + DIENTE > H) L = plan(42, false);
  if (L.alto + DIENTE > H) L = plan(38, false);
  var HF = L.alto, P = L.pasos;

  // ---- el papel: una tira que crece y su borde dentado, que baja con ella ----
  var FONDO = "linear-gradient(90deg,rgba(0,0,0,.07),rgba(0,0,0,0) 7%,rgba(0,0,0,0) 93%,rgba(0,0,0,.07)),var(--papel)";
  var x0 = Math.round((W - TW) / 2), y0 = Math.max(0, Math.round((H - HF - DIENTE) / 2));
  var tk = div(el, "position:absolute;left:" + x0 + "px;top:" + y0 + "px;width:" + TW + "px;height:" + (HF + DIENTE) + "px;" +
    "filter:drop-shadow(0 14px 16px rgba(0,0,0,.5));transform-origin:50% 0;transform:rotate(-1.2deg)");
  var tira = div(tk, "position:absolute;left:0;top:0;width:" + TW + "px;height:" + HF + "px;overflow:hidden;background:" + FONDO);
  var N = Math.round(TW / 22), S = TW / N, pts = ["0px 0px", TW + "px 0px"];
  for (var z = N; z >= 1; z--) {
    pts.push((z * S - S / 2).toFixed(1) + "px " + (DIENTE + 1) + "px");
    pts.push(((z - 1) * S).toFixed(1) + "px 1px");
  }
  var dientes = div(tk, "position:absolute;left:0;top:" + (HF - 1) + "px;width:" + TW + "px;height:" + (DIENTE + 1) + "px;" +
    "background:" + FONDO + ";clip-path:polygon(" + pts.join(",") + ")");

  // el marcador va antes que las letras (debajo de ellas)
  var marcada = null, pasoMarca = -1;
  for (var p = 0; p < P.length; p++) for (var q = 0; q < P[p].filas.length; q++) {
    if (P[p].filas[q].marca) { marcada = P[p].filas[q]; pasoMarca = p; }
  }
  var mk = null;
  if (marcada) {
    mk = div(tira, "position:absolute;left:" + (PAD - 10) + "px;top:" + (marcada.top + 3) + "px;width:" + (CW + 20) + "px;" +
      "height:" + (marcada.h - 6) + "px;background:var(--acento);opacity:.92;" +
      "clip-path:polygon(0 12%,100% 0,99% 90%,1% 100%);transform-origin:0 50%;transform:rotate(-0.6deg)");
  }

  var LETRA = "'JetBrains Mono',monospace;color:var(--tinta);white-space:nowrap";
  for (p = 0; p < P.length; p++) for (q = 0; q < P[p].filas.length; q++) {
    var f = P[p].filas[q], caja = "position:absolute;left:" + PAD + "px;top:" + f.top + "px;width:" + CW + "px;";
    if (f.tipo === "titulo") {
      div(tira, caja + "height:" + f.h + "px;text-align:center;letter-spacing:-.02em;font:800 " + FS + "px/" + f.h + "px " + LETRA, titulo);
    } else if (f.tipo === "linea") {
      div(tira, "position:absolute;left:" + PAD + "px;top:" + (f.top + f.h / 2 - 1) + "px;width:" + CW + "px;height:0;" +
        "border-top:3px dashed var(--gris)");
    } else if (f.tipo === "renglon") {
      var peso = f.fuerte ? 700 : 500;
      if (!f.dos) {
        var fila = div(tira, caja + "height:" + f.h + "px;display:flex;justify-content:space-between;align-items:center;" +
          "font:" + peso + " " + FS + "px/" + f.lh + "px " + LETRA);
        span(fila, "", f.texto);
        span(fila, "margin-left:14px", f.monto);
      } else {   // no cabe en una línea: el texto arriba y el monto abajo, a la derecha (como lo imprime la caja)
        div(tira, caja + "height:" + f.lh + "px;font:" + peso + " " + FS + "px/" + f.lh + "px " + LETRA, f.texto);
        div(tira, "position:absolute;left:" + PAD + "px;top:" + (f.top + f.lh) + "px;width:" + CW + "px;height:" + f.lh + "px;" +
          "text-align:right;font:" + peso + " " + FS + "px/" + f.lh + "px " + LETRA, f.monto);
      }
    } else if (f.tipo === "total") {
      var fsT = Math.max(FS, Math.min(56, Math.floor((CW - 5 * 0.6 * FS - 14) / (0.6 * Math.max(1, f.monto.length)))));
      var ft = div(tira, caja + "height:" + f.h + "px;display:flex;justify-content:space-between;align-items:baseline;" +
        "font:800 " + FS + "px/" + f.h + "px " + LETRA);
      span(ft, "", "TOTAL");
      span(ft, "font-size:" + fsT + "px;letter-spacing:-.03em", f.monto);
    } else if (f.tipo === "codigo") {
      div(tira, "position:absolute;left:" + Math.round(PAD + CW * 0.14) + "px;top:" + f.top + "px;width:" + Math.round(CW * 0.72) +
        "px;height:" + f.h + "px;background:repeating-linear-gradient(90deg,var(--tinta) 0 3px,rgba(0,0,0,0) 3px 5px," +
        "var(--tinta) 5px 6px,rgba(0,0,0,0) 6px 9px,var(--tinta) 9px 13px,rgba(0,0,0,0) 13px 14px,var(--tinta) 14px 15px," +
        "rgba(0,0,0,0) 15px 19px)");
    } else if (f.tipo === "marca") {
      div(tira, caja + "height:" + f.h + "px;text-align:center;font:600 18px/" + f.h + "px 'JetBrains Mono',monospace;" +
        "letter-spacing:.14em;text-transform:uppercase;color:var(--gris)", "Ilustración");
    }
  }

  if (A.ya) return;   // el ticket ya impreso y marcado

  // ---- la impresión: el ticket cae en la mesa con su encabezado y el papel crece renglón por renglón ----
  tl.fromTo(tk, {opacity: 0, y: -26, rotation: -3}, {opacity: 1, y: 0, rotation: -1.2, duration: 0.4, ease: "power3.out"}, t0);
  var tp = t0 + 0.55, cuando = [t0];
  for (p = 1; p < P.length; p++) {
    var h0 = P[p - 1].hasta, h1 = P[p].hasta;
    if (P[p].filas[0].tipo === "linea" || p === P.length - 1) tp += 0.1;   // el total y el pie, un respiro antes
    tl.fromTo(tira, {height: h0}, {height: h1, duration: 0.16, ease: "power2.out", immediateRender: p === 1}, tp);
    tl.fromTo(dientes, {y: h0 - HF}, {y: h1 - HF, duration: 0.16, ease: "power2.out", immediateRender: p === 1}, tp);
    cuando[p] = tp;
    tp += 0.28;
  }
  // ---- el marcador cae con la voz (destaca_dice), nunca antes de que su renglón esté impreso ----
  if (mk) {
    var d = T0.destaca;
    var tm = (typeof d === "number") ? d : cuando[P.length - 1] + 0.5;
    tm = Math.max(tm, cuando[pasoMarca] + 0.3);
    tl.fromTo(mk, {scaleX: 0, rotation: -0.6}, {scaleX: 1, rotation: -0.6, duration: 0.45, ease: "power2.inOut"}, tm);
  }
};
