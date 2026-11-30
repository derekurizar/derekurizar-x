// video/mesa/modulos/disco.js — módulo de la mesa (clase objeto): un disco compacto sale de su sobre girando y se detiene;
// al lado, cuántos (opcional, como odómetro). Semilla de la biblioteca (propuesta «Mesa dinámica», 2026-11-18).
//
// Contrato (referencias/roles/mesa-constructor.md): MESA_MODULOS["<id>"] = function (el, datos, A) { … }
//   el     el contenedor del módulo (A.w × A.h px, posición relativa): todo se dibuja dentro
//   datos  los del golpe del plano (`datos`), ya validados contra la ficha
//   A      {tl: el timeline GSAP de la mesa (pausado: el motor lo mueve, seek puro), t0: el segundo local en que la pieza
//          aterriza, t: {clave: segundo local} de cada `<clave>_dice` de datos, w, h, ya: la pieza ya está puesta (bucle)}
// Reglas: nada de Math.random, Date, temporizadores ni red; colores solo var(--papel|--papel2|--tinta|--acento|--gris|
// --mesa|--mesa2|--cafe|--sepia|--sepia2|--filo); el texto de datos entra con textContent.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["disco"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0;
  function div(css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    el.appendChild(d);
    return d;
  }
  // el disco va primero (debajo del sobre): sale de él
  var disco = div("position:absolute;left:250px;top:58px;width:300px;height:300px;border-radius:50%;" +
    "background:radial-gradient(circle,var(--mesa) 0 24px,var(--gris) 25px 42px,rgba(0,0,0,.2) 43px 45px,rgba(0,0,0,0) 46px)," +
    "conic-gradient(from 20deg,var(--papel),var(--gris),var(--papel2),var(--gris),var(--papel),var(--gris),var(--papel));" +
    "box-shadow:0 18px 36px rgba(0,0,0,.6)");
  var sobre = div("position:absolute;left:20px;top:44px;width:330px;height:330px;background:var(--papel2);" +
    "box-shadow:0 16px 34px rgba(0,0,0,.55);transform:rotate(-3deg)");
  var ventana = document.createElement("div");
  ventana.style.cssText = "position:absolute;left:70px;top:70px;width:190px;height:190px;border-radius:50%;border:3px solid var(--sepia)";
  sobre.appendChild(ventana);
  var marca = document.createElement("div");
  marca.style.cssText = "position:absolute;left:18px;bottom:12px;font:600 18px/1 'JetBrains Mono',monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--sepia)";
  marca.textContent = "Ilustración";
  sobre.appendChild(marca);
  var n = (datos.cantidad !== undefined && datos.cantidad !== null) ? String(datos.cantidad) : "";
  var num = n ? div("position:absolute;left:566px;top:118px;font:800 118px/.9 'Archivo',sans-serif;font-stretch:62%;color:var(--acento);white-space:nowrap", "×" + n) : null;
  var txt = datos.texto ? div("position:absolute;left:570px;top:232px;width:210px;font:800 40px/1 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase;color:var(--papel)", datos.texto) : null;
  if (A.ya) {
    tl.set(disco, {x: 0, rotation: 540}, 0);
    return;
  }
  tl.fromTo(disco, {x: -190, rotation: 0}, {x: 0, rotation: 540, duration: 1.25, ease: "power3.out"}, t0 + 0.15);
  var tn = (A.t && A.t.cantidad !== undefined) ? Math.max(A.t.cantidad, t0 + 0.6) : t0 + 0.95;
  if (num) tl.fromTo(num, {opacity: 0, y: 18}, {opacity: 1, y: 0, duration: 0.3, ease: "power3.out"}, tn);
  if (txt) tl.fromTo(txt, {opacity: 0}, {opacity: 1, duration: 0.25, ease: "none"}, tn + 0.15);
};
