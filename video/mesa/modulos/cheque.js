// video/mesa/modulos/cheque.js — módulo de la mesa (clase objeto): un cheque de papel (ilustración: sin banco, sin firma,
// sin cuenta) se desliza sobre la mesa; el monto se escribe a mano en su casilla, la fecha se teclea y cae un sello de origen.
// Con `escrito: true` (callback) entra ya lleno, sin repetir la escritura. Contrato: referencias/roles/mesa-constructor.md.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["cheque"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0, T = A.t || {};
  function mk(padre, css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    padre.appendChild(d);
    return d;
  }
  // el cheque: papel con trama de seguridad, talón perforado a la izquierda
  var ch = mk(el, "position:absolute;left:14px;top:22px;width:730px;height:330px;border-radius:6px;overflow:hidden;" +
    "background:repeating-linear-gradient(135deg,rgba(0,0,0,0) 0 9px,rgba(0,0,0,.035) 9px 10px)," +
    "repeating-linear-gradient(45deg,rgba(0,0,0,0) 0 9px,rgba(0,0,0,.035) 9px 10px),var(--papel);" +
    "box-shadow:0 22px 40px rgba(0,0,0,.6),0 2px 0 rgba(0,0,0,.2);transform-origin:50% 50%");
  // talón
  var talon = mk(ch, "position:absolute;left:0;top:0;width:120px;height:100%;background:var(--papel2);" +
    "border-right:3px dashed var(--sepia2)");
  mk(talon, "position:absolute;left:18px;top:30px;width:84px;height:2px;background:var(--sepia2)");
  mk(talon, "position:absolute;left:18px;top:62px;width:84px;height:2px;background:var(--sepia2)");
  mk(talon, "position:absolute;left:18px;top:94px;width:60px;height:2px;background:var(--sepia2)");
  mk(talon, "position:absolute;left:20px;bottom:24px;font:600 18px/1 'JetBrains Mono',monospace;letter-spacing:.12em;" +
    "color:var(--sepia);writing-mode:vertical-rl;transform:rotate(180deg);text-transform:uppercase", "Cheque");
  // franja superior y rótulo
  mk(ch, "position:absolute;left:120px;top:0;right:0;height:14px;background:var(--sepia2)");
  mk(ch, "position:absolute;left:146px;top:36px;font:800 38px/1 'Archivo',sans-serif;font-stretch:62%;letter-spacing:.06em;" +
    "text-transform:uppercase;color:var(--tinta)", "Cheque");
  var marca = datos.marca ? String(datos.marca) : "Ilustración";
  mk(ch, "position:absolute;left:146px;top:80px;font:600 18px/1 'JetBrains Mono',monospace;letter-spacing:.12em;" +
    "text-transform:uppercase;color:var(--sepia)", marca);
  // casilla del monto
  var caja = mk(ch, "position:absolute;right:26px;top:34px;width:370px;height:104px;border:3px solid var(--tinta);" +
    "border-radius:4px;background:var(--papel2);box-shadow:inset 0 2px 6px rgba(0,0,0,.15)");
  mk(caja, "position:absolute;left:10px;top:-14px;padding:0 6px;background:var(--papel);font:600 18px/1 'JetBrains Mono',monospace;" +
    "letter-spacing:.12em;color:var(--sepia)", "MONTO");
  var monto = mk(caja, "position:absolute;left:0;right:0;top:16px;text-align:center;white-space:nowrap;" +
    "font:italic 400 76px/1 'Instrument Serif',serif;color:var(--acento)", String(datos.monto || ""));
  // renglones: páguese a (vacío), la fecha
  mk(ch, "position:absolute;left:146px;top:176px;font:600 18px/1 'JetBrains Mono',monospace;letter-spacing:.12em;color:var(--sepia)", "PÁGUESE A");
  mk(ch, "position:absolute;left:290px;top:192px;right:26px;height:2px;background:var(--sepia2)");
  mk(ch, "position:absolute;left:146px;top:250px;font:600 18px/1 'JetBrains Mono',monospace;letter-spacing:.12em;color:var(--sepia)", "FECHA");
  mk(ch, "position:absolute;left:230px;top:292px;width:420px;height:2px;background:var(--sepia2)");
  var fecha = datos.fecha ? mk(ch, "position:absolute;left:232px;top:248px;white-space:nowrap;" +
    "font:500 36px/1 'JetBrains Mono',monospace;color:var(--tinta)", String(datos.fecha)) : null;
  // banda magnética en blanco (sin números)
  mk(ch, "position:absolute;left:146px;bottom:12px;width:300px;height:10px;background:repeating-linear-gradient(90deg,var(--gris) 0 6px,rgba(0,0,0,0) 6px 11px);opacity:.5");
  // sello de origen (fuera del overflow del cheque, para que pueda salirse un poco)
  var sello = datos.origen ? mk(el, "position:absolute;left:440px;top:162px;padding:10px 18px;border:4px double var(--sepia);" +
    "border-radius:8px;white-space:nowrap;font:800 40px/1 'Archivo',sans-serif;font-stretch:62%;letter-spacing:.06em;" +
    "text-transform:uppercase;color:var(--sepia);background:rgba(0,0,0,.02);transform:rotate(-6deg);opacity:.9",
    String(datos.origen)) : null;

  var escrito = datos.escrito === true;
  if (A.ya) {
    tl.set(ch, {x: 0, y: 0, rotation: -2}, 0);
    return;
  }
  // el cheque se desliza y se asienta
  tl.fromTo(ch, {x: -120, y: -260, rotation: -14, opacity: 0},
    {x: 0, y: 0, rotation: -2, opacity: 1, duration: 0.7, ease: "power3.out"}, t0);
  if (sello) tl.fromTo(sello, {opacity: 0}, {opacity: escrito ? 0.9 : 0, duration: 0.01}, t0);
  if (escrito) {
    if (sello) tl.fromTo(sello, {x: -120, y: -260}, {x: 0, y: 0, duration: 0.7, ease: "power3.out"}, t0);
    return;
  }
  var tm = T.monto !== undefined ? Math.max(T.monto, t0 + 0.6) : t0 + 0.8;
  var tf = T.fecha !== undefined ? Math.max(T.fecha, tm + 0.5) : t0 + 1.7;
  var to = T.origen !== undefined ? Math.max(T.origen, t0 + 0.7) : t0 + 2.5;
  // el monto se escribe de izquierda a derecha (la tinta avanza)
  tl.fromTo(monto, {clipPath: "inset(0 100% 0 0)"}, {clipPath: "inset(0 0% 0 0)", duration: 0.9, ease: "power1.inOut"}, tm);
  if (fecha) {
    var n = String(datos.fecha).length;
    tl.fromTo(fecha, {clipPath: "inset(0 100% 0 0)"}, {clipPath: "inset(0 0% 0 0)", duration: Math.min(0.9, 0.045 * n), ease: "steps(" + n + ")"}, tf);
  }
  if (sello) tl.fromTo(sello, {opacity: 0, scale: 1.35}, {opacity: 0.9, scale: 1, duration: 0.18, ease: "power2.in"}, to);
};
