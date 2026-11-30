// video/mesa/modulos/minideptos.js — MINIATURA 3D de la mesa (3c): los 22 departamentos de Guatemala como un mosaico de
// prismas hexagonales (uno por departamento, en su lugar aproximado: Petén arriba, la costa del Pacífico abajo) que suben
// según su valor. No es un mapa a escala: lo dice el rótulo «Mosaico · no a escala». El que la voz nombra (`destaca`) pasa
// al acento cuando lo dice (`destaca_dice`) y su cifra aparece en DOM sobre su prisma.
// Contrato: referencias/roles/mesa-constructor.md § Miniaturas. MESA_3D pone lienzo, cámara, luz, giro y tiempo.
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["minideptos"] = function (el, datos, A) {
  var ENC = 10.4, MIRA = 1.1;
  // el mosaico: [nombre, fila, columna] (filas impares corridas media celda al este); norte arriba en pantalla
  var MOS = [
    ["Petén", 0, 3],
    ["Huehuetenango", 1, 1], ["Quiché", 1, 2], ["Alta Verapaz", 1, 3], ["Izabal", 1, 4],
    ["San Marcos", 2, 0], ["Quetzaltenango", 2, 1], ["Totonicapán", 2, 2], ["Baja Verapaz", 2, 3], ["Zacapa", 2, 4],
    ["Retalhuleu", 3, 0], ["Sololá", 3, 1], ["Chimaltenango", 3, 2], ["Guatemala", 3, 3], ["El Progreso", 3, 4], ["Chiquimula", 3, 5],
    ["Suchitepéquez", 4, 1], ["Sacatepéquez", 4, 2], ["Jalapa", 4, 4],
    ["Escuintla", 5, 2], ["Santa Rosa", 5, 3], ["Jutiapa", 5, 4]
  ];
  var norm = function (s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); };
  var vals = {};
  var src = datos.valores || {};
  for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) vals[norm(k)] = Number(src[k]);
  var vmax = 0;
  MOS.forEach(function (m) { var v = vals[norm(m[0])]; if (isFinite(v) && v > vmax) vmax = v; });
  if (!(vmax > 0)) vmax = 1;
  var dest = norm(datos.destaca);
  var iDest = -1;
  MOS.forEach(function (m, i) { if (norm(m[0]) === dest) iDest = i; });

  // el tiempo de la voz (local de la pieza: segundos desde que aterriza)
  var tD = (A.t && A.t.destaca !== undefined) ? Math.max(A.t.destaca - A.t0, 1.9) : 2.3;

  // ---- DOM: la cifra del destacado y el rótulo de no-escala ----
  function div(css, txt) {
    var d = document.createElement("div");
    d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    el.appendChild(d);
    return d;
  }
  var fmt = function (v) {
    if (!isFinite(v)) return "";
    var p = String(Math.abs(v)).split(".");
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (v < 0 ? "-" : "") + p.join(".");
  };
  var tarj = null, cifra = null;
  if (iDest >= 0) {
    var vd = vals[dest];
    var cifTxt = datos.destaca_texto ? String(datos.destaca_texto) : fmt(vd) + (datos.unidad ? " " + datos.unidad : "");
    tarj = div("position:absolute;left:0;top:0;padding:10px 16px 12px;background:var(--acento);color:var(--mesa);" +
      "box-shadow:0 10px 22px rgba(0,0,0,.45);white-space:nowrap;opacity:0;z-index:2");
    var nom = document.createElement("div");
    nom.style.cssText = "font:700 22px/1 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase";
    nom.textContent = MOS[iDest][0];
    tarj.appendChild(nom);
    cifra = document.createElement("div");
    cifra.style.cssText = "margin-top:6px;font:800 44px/.95 'Archivo',sans-serif;font-stretch:62%;text-transform:uppercase";
    cifra.textContent = cifTxt;
    tarj.appendChild(cifra);
    var anchoT = Math.max(MOS[iDest][0].length * 14, cifTxt.length * 20) + 34;
  }
  var marca = div("position:absolute;right:6px;bottom:4px;font:600 16px/1 'JetBrains Mono',monospace;letter-spacing:.1em;" +
    "text-transform:uppercase;color:var(--sepia);opacity:0", "Mosaico · no a escala");

  MESA_3D(el, A, {
    encuadre: ENC, mira: MIRA, giro: 12,
    armar: function (u) {
      var T = u.THREE;
      var R = 0.62, DX = R * 1.75, DZ = R * 1.52;
      var b = u.base(8.0, 6.9);
      b.rotation.y = Math.PI / 4;
      var mapa = u.grupo();
      mapa.rotation.y = Math.PI / 4;   // este del mapa = derecha en pantalla; sur = abajo
      var hexG = function () {
        var g = new T.CylinderGeometry(R * 0.96, R * 0.96, 1, 6);
        g.rotateY(Math.PI / 6); g.translate(0, 0.5, 0);
        return g;
      };
      var tapaG = new T.CylinderGeometry(R * 0.78, R * 0.96, 0.08, 6);
      tapaG.rotateY(Math.PI / 6); tapaG.translate(0, 0.04, 0);
      var filo = u.mat("canto");
      var acMat = u.mat("pared", {unico: true}), acTapa = u.mat("canto", {unico: true});
      var ps = [];
      MOS.forEach(function (m, i) {
        var v = vals[norm(m[0])];
        var hay = isFinite(v);
        var x = (m[2] - 2.5) * DX + (m[1] % 2) * DX * 0.5, z = (m[1] - 2.6) * DZ;
        var g = new T.Group();
        var mp = i === iDest ? acMat : u.mat(hay ? "pared" : "gris", {unico: true, transparent: true});
        var pr = u.malla(hexG(), mp);
        g.add(pr);
        var tapa = u.malla(tapaG, i === iDest ? acTapa : filo);
        g.add(tapa);
        // el zócalo: un hexágono bajo y oscuro donde nace el prisma (se lee el mosaico aun antes de subir)
        var zo = u.malla(new T.CylinderGeometry(R * 0.99, R * 0.99, 0.06, 6), u.mat("canto"));
        zo.geometry.rotateY(Math.PI / 6);
        u.add(zo, x, 0.03, z, mapa);
        u.add(g, x, 0.06, z, mapa);
        ps.push({g: g, pr: pr, m: mp, hay: hay, tapa: tapa, h: hay ? 0.3 + Math.max(0, v) / vmax * 3.3 : 0.12, t: 0.25 + m[1] * 0.16 + m[2] * 0.05});
      });
      var V = new T.Vector3(), EYE = new T.Vector3(18.6, 18.6, 18.6), TG = new T.Vector3(0, MIRA, 0);
      var ZA = EYE.clone().sub(TG).normalize(), XA = new T.Vector3(0, 1, 0).cross(ZA).normalize(), YA = ZA.clone().cross(XA);
      var proy = function (obj, y) {   // un punto de la escena → px dentro de la pieza (misma cámara que MESA_3D)
        V.set(0, y, 0);
        obj.updateMatrixWorld(true);
        obj.localToWorld(V);
        V.sub(TG);
        return [A.w / 2 + V.dot(XA) * A.h / ENC, A.h / 2 - V.dot(YA) * A.h / ENC];
      };
      return function (t) {
        ps.forEach(function (p) {
          var k = u.eob(u.seg(t, p.t, p.t + 0.6));
          p.g.visible = t >= p.t;
          p.pr.scale.y = Math.max(0.001, p.h * k);
          p.tapa.position.y = p.h * k;
        });
        var kd = u.seg(t, tD, tD + 0.35);
        u.enciende(acMat, "acento", kd, 0.22);
        u.enciende(acTapa, "acento", kd, 0.3);
        // lo que tapa al destacado (más cerca de la cámara y encima de él en pantalla) se vuelve vidrio cuando se enciende
        if (iDest >= 0) {
          var d = ps[iDest], qb = proy(d.g, 0), qt = proy(d.g, d.h);
          ps.forEach(function (p, j) {
            if (j === iDest || !p.hay) return;
            var a = proy(p.g, 0), b2 = proy(p.g, p.h);
            var tapa2 = a[1] > qb[1] && Math.abs(a[0] - qb[0]) < R * 2.1 * A.h / ENC && b2[1] < qb[1];
            var op = tapa2 ? 1 - 0.68 * kd : 1;
            p.m.opacity = op; p.m.depthWrite = op >= 0.999;
            p.tapa.visible = op > 0.6;
          });
        }
        marca.style.opacity = String(u.seg(t, 1.2, 1.6));
        if (tarj) {
          var p = ps[iDest], q = proy(p.g, p.h + 0.15);
          var kt = u.eo(u.seg(t, tD + 0.1, tD + 0.45));
          var left = Math.max(4, Math.min(A.w - anchoT - 4, q[0] - anchoT / 2));
          tarj.style.left = left.toFixed(1) + "px";
          tarj.style.top = Math.max(2, q[1] - 108 + (1 - kt) * 14).toFixed(1) + "px";
          tarj.style.opacity = String(kt);
        }
      };
    }
  });
};
