// video/mesa/modulos/miniedificio.js — MINIATURA 3D de la mesa (3c): un edificio público genérico (nunca la réplica de
// uno real) que sube piso por piso sobre su zócalo; cuando la voz nombra el piso (`piso` + `piso_dice`), sus ventanas
// pasan al acento y una etiqueta lo señala. Arriba, lo que es (`rotulo`) y la marca «Ilustración».
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas 3D.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["miniedificio"] = function (el, datos, A) {
  var W = A.w, H = A.h, T = A.t || {};
  var n = Math.max(2, Math.min(8, Math.round(Number(datos.pisos) || 4)));
  var piso = Math.round(Number(datos.piso) || 0);
  if (piso < 1 || piso > n) piso = 0;
  var BW = 4.4, BD = 2.6, FH = 0.95, Y0 = 0.36;
  var top = Y0 + n * FH;
  var tRoof = 0.4 + n * 0.22 + 0.1;
  var tPiso = T.piso !== undefined ? Math.max(T.piso - A.t0, tRoof + 0.3) : Math.max(2.4, tRoof + 0.8);

  // el rótulo arriba: cuántas líneas ocupa (estimado por caracteres) → cuánto espacio se le deja al encuadre
  var rot = datos.rotulo ? String(datos.rotulo) : "";
  var lineas = rot ? Math.min(2, Math.ceil(rot.length * 34 * 0.43 / (W - 16))) : 0;
  var cabeza = (lineas ? lineas * 36 + 34 : 30);   // px arriba: rótulo + «Ilustración»

  // encuadre: cabe la losa entera de ancho y el edificio de alto, debajo del rótulo
  var r6 = Math.sqrt(6);
  var bajo = -(3.4 + 0.9 + 2.5) / r6, alto = (2.2 + 2 * (top + 0.7) + 1.3) / r6;
  var Fv = (alto - bajo) * 1.06, Fh = 8.9 * H / W;
  var F = Math.max(Fh, Fv / (1 - (cabeza + 12) / H));
  var k = H / F;
  // el centro del contenido baja lo que ocupa la cabeza
  var centro = (bajo + alto) / 2 + (cabeza / k) / 2;
  var MIRA = centro * r6 / 2;
  function P(x, y, z) {
    return [W / 2 + (x - z) / Math.SQRT2 * k, H / 2 - ((-x + 2 * (y - MIRA) - z) / r6) * k];
  }

  MESA_3D(el, A, {
    encuadre: F, mira: MIRA, giro: 11,
    armar: function (u) {
      u.base(6.8, 5.0);
      // la acera y el zócalo con sus escalones
      var zocalo = u.grupo();
      u.add(u.caja(BW + 1.2, 0.18, BD + 1.0, "piedra"), 0, 0, 0.15, zocalo);
      u.add(u.caja(BW + 0.6, 0.18, BD + 0.5, "canto"), 0, 0.18, 0.1, zocalo);
      for (var e = 0; e < 3; e++) u.add(u.caja(1.4, 0.06 * (e + 1), 0.22, "piedra"), 0, 0, BD / 2 + 0.75 - e * 0.2, zocalo);

      var pisos = [], vidrios = [];
      for (var i = 0; i < n; i++) {
        var p = new u.THREE.Group();
        var vm = u.mat("vidrio", {unico: true});
        vidrios.push(vm);
        if (i === 0) {
          // planta baja: vestíbulo de vidrio, puerta y columnas al frente
          u.add(u.caja(BW, 0.88, BD, "pared"), 0, 0, 0, p);
          u.add(u.caja(BW * 0.72, 0.62, 0.04, vm), 0, 0.06, BD / 2 + 0.01, p);
          u.add(u.caja(0.5, 0.56, 0.05, "oscuro"), 0, 0.06, BD / 2 + 0.03, p);
          for (var s = 0; s < 3; s++) u.add(u.caja(0.4, 0.5, 0.04, vm), BW / 2 + 0.01, 0.2, -0.8 + s * 0.8, p).rotation.y = Math.PI / 2;
        } else {
          u.add(u.caja(BW, 0.88, BD, "pared"), 0, 0, 0, p);
          for (var j = 0; j < 7; j++) u.add(u.caja(0.4, 0.46, 0.04, vm), -1.8 + j * 0.6, 0.22, BD / 2 + 0.01, p);
          for (var jj = 0; jj < 4; jj++) u.add(u.caja(0.04, 0.46, 0.38, vm), BW / 2 + 0.01, 0.22, -0.9 + jj * 0.6, p);
          // pilastras entre ventanas
          for (var q = 0; q < 2; q++) u.add(u.caja(0.16, 0.88, 0.08, "piedra"), (q ? 1 : -1) * (BW / 2 - 0.08), 0, BD / 2 + 0.03, p);
        }
        u.add(u.caja(BW + 0.12, 0.07, BD + 0.12, "piedra"), 0, 0.88, 0, p);
        pisos.push(u.add(p, 0, Y0 + i * FH, 0));
      }

      // la azotea: pretil, tanque, máquinas y una antena
      var az = u.grupo();
      u.add(u.caja(BW + 0.12, 0.22, 0.1, "piedra"), 0, 0, BD / 2 + 0.01, az);
      u.add(u.caja(BW + 0.12, 0.22, 0.1, "piedra"), 0, 0, -BD / 2 - 0.01, az);
      u.add(u.caja(0.1, 0.22, BD, "piedra"), BW / 2 + 0.01, 0, 0, az);
      u.add(u.caja(0.1, 0.22, BD, "piedra"), -BW / 2 - 0.01, 0, 0, az);
      u.add(u.cil(0.3, 0.55, 8, "metal"), -1.3, 0, -0.4, az);
      u.add(u.cil(0.32, 0.06, 8, "gris"), -1.3, 0.55, -0.4, az);
      u.add(u.caja(0.7, 0.3, 0.5, "metal"), 0.9, 0, -0.5, az);
      u.add(u.caja(0.45, 0.22, 0.45, "metal"), 1.6, 0, 0.5, az);
      u.add(u.cil(0.03, 0.9, 4, "oscuro"), 0.1, 0, 0.3, az);
      u.add(az, 0, top - 0.01, 0);

      // la marquesina de la entrada sobre dos columnas
      var mq = u.grupo();
      u.add(u.caja(1.8, 0.1, 0.8, "piedra"), 0, 0.82, 0, mq);
      u.add(u.cil(0.07, 0.82, 6, "papel"), -0.75, 0, 0.3, mq);
      u.add(u.cil(0.07, 0.82, 6, "papel"), 0.75, 0, 0.3, mq);
      u.add(mq, 0, Y0, BD / 2 + 0.35);

      // dos árboles y unas jardineras delante
      var verdes = [[-2.85, 1.9], [2.85, 1.9]].map(function (pp, i) {
        var g = u.grupo();
        u.add(u.caja(0.6, 0.16, 0.6, "piedra"), 0, 0, 0, g);
        u.add(u.cil(0.06, 0.35, 6, "madera"), 0, 0.16, 0, g);
        u.add(u.esfera(0.34, "verde"), 0, 0.72, 0, g);
        return u.add(g, pp[0], 0, pp[1]);
      });

      return function (t) {
        u.cae(zocalo, t, 0.15, 1.6, 0.4);
        pisos.forEach(function (p, i) { u.cae(p, t, 0.4 + i * 0.22, 1.1, 0.32); });
        u.cae(az, t, tRoof, 1.0, 0.35);
        u.crece(mq, t, tRoof + 0.15, 0.35);
        verdes.forEach(function (g, i) { u.crece(g, t, tRoof + 0.3 + i * 0.12, 0.35); });
        var kk = piso ? u.eo(u.seg(t, tPiso, tPiso + 0.3)) : 0;
        if (piso) u.enciende(vidrios[piso - 1], "acento", kk, 0.5);
      };
    }
  });

  // ── rótulos (DOM, encima del lienzo) ──
  function div(css, txt) {
    var d = document.createElement("div");
    d.style.cssText = "position:absolute;z-index:2;" + css;
    if (txt != null) d.textContent = txt;
    el.appendChild(d);
    return d;
  }
  var piezas = [];
  if (rot) piezas.push([div("left:8px;top:4px;width:" + (W - 16) + "px;font:800 34px/36px 'Archivo',sans-serif;font-stretch:62%;" +
    "text-transform:uppercase;color:var(--papel);text-shadow:0 2px 6px rgba(0,0,0,.6)", rot), 0.3]);
  piezas.push([div("left:9px;top:" + (lineas ? lineas * 36 + 10 : 6) + "px;font:600 16px/1 'JetBrains Mono',monospace;" +
    "letter-spacing:.1em;text-transform:uppercase;color:var(--sepia)", "Ilustración"), 0.4]);
  if (piso) {
    var txt = datos.piso_texto || ("Piso " + piso);
    var ym = Y0 + (piso - 1) * FH + 0.45;
    var xy = P(BW / 2, ym, -BD / 2);
    var ancho = Math.round(txt.length * 34 * 0.43) + 50;
    var x = Math.min(W - ancho - 4, xy[0] + 10);
    piezas.push([div("left:" + Math.round(x) + "px;top:" + Math.round(xy[1] - 22) + "px;padding:4px 10px;white-space:nowrap;" +
      "background:var(--mesa);border-left:4px solid var(--acento);font:800 34px/1 'Archivo',sans-serif;font-stretch:62%;" +
      "text-transform:uppercase;color:var(--acento);box-shadow:0 6px 14px rgba(0,0,0,.45)", "← " + txt), tPiso + 0.1]);
  }
  piezas.forEach(function (pz) {
    if (A.ya) { A.tl.set(pz[0], {opacity: 1}, 0); return; }
    A.tl.fromTo(pz[0], {opacity: 0, y: 10}, {opacity: 1, y: 0, duration: 0.3, ease: "power3.out", immediateRender: true}, A.t0 + pz[1]);
  });
};
