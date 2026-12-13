#!/usr/bin/env python3
"""LUZ, SOMBRAS Y NITIDEZ del motor three con oficio 2 (auditoría 2026-12-01, m597, m598, m602, m603; sin render).

  cfg_de     `cfg.oficio.2` de design/sets3d/estilos.json rige solo con `maqueta.oficio` ≥ 2 (`maqueta3d.cfg_de`): sin la
             clave, el cfg de siempre (ni una clave nueva); un objeto se FUNDE (`tinta: {ss: 2}` conserva px, fuerza, arista).
  estilos    color, contorno y voxel ganan sombras reales 0.25–0.45, sombra de contacto, pie y luz de cielo (`hemi` con dos
             colores DEL ESTILO por su nombre, nunca un hex); plano, sombras leves (≤ 0.25); contorno, la tinta supersampleada
             (ss 2); noche y los estilos de Blender no cambian; día no duplica sus sombras (las mismas que con oficio 1).
  resolver   el `estilo_cfg` que llega al motor: con oficio 1 el de siempre; con oficio 2 el fundido, y la hora del día
             (`mundo.hora`) sigue mandando sobre él.
  motor.js   cada cosa nueva está detrás de su clave o de M.oficio (luz de cielo: uHemi solo fuera del mapa; la tinta: solo
             con `ss === 2`, con el grosor de siempre; el pie: solo con `pie`; el MSAA del halo: solo con oficio ≥ 2); el grano
             sigue fijo (m602, medido: se descartó atarlo al cuadro).
Exit 0 ok · 1 falla."""
import copy
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)


E = M3.catalogo_estilos()
DE_CERCA = ("color", "contorno", "voxel")

# ---------- cfg_de: el bloque oficio rige solo desde su oficio ----------
for k, e in E.items():
    base = {a: b for a, b in (e.get("cfg") or {}).items() if a != "oficio"}
    ok(M3.cfg_de(e, 1) == base, "cfg_de(%s, 1): el cfg de siempre, sin el bloque oficio" % k)
    ok("oficio" not in M3.cfg_de(e, 2), "cfg_de(%s, 2): no devuelve el bloque `oficio`" % k)
    for a in base:
        if a not in ((e["cfg"].get("oficio") or {}).get("2") or {}):
            ok(M3.cfg_de(e, 2)[a] == base[a], "cfg_de(%s, 2): «%s» no está en el bloque y no cambia" % (k, a))
for k in DE_CERCA:
    c1, c2 = M3.cfg_de(E[k], 1), M3.cfg_de(E[k], 2)
    ok(not c1.get("sombras") and not c1.get("hemi") and not c1.get("pie"), "%s con oficio 1: sin sombras, sin luz de cielo, sin pie (como se veía)" % k)
    ok(0.25 <= c2.get("sombras", 0) <= 0.45, "%s con oficio 2: sombras reales 0.25–0.45 (hay %s)" % (k, c2.get("sombras")))
    ok(0 < c2.get("sombra_contacto", 0) <= 0.25 and 0 < c2.get("pie", 0) <= 0.4, "%s con oficio 2: sombra de contacto y pie suaves" % k)
    h = c2.get("hemi") or {}
    ok(0 < h.get("k", 0) <= 0.15, "%s: la luz de cielo es sutil (k ≤ 0.15; hay %s)" % (k, h.get("k")))
    ok(h.get("arriba") in E[k]["colores"] and h.get("abajo") in E[k]["colores"], "%s: hemi nombra dos colores DEL ESTILO (%s, %s)" % (k, h.get("arriba"), h.get("abajo")))
    ok(not any(str(v).startswith("#") for v in h.values()), "%s: hemi sin hex" % k)
ct = M3.cfg_de(E["contorno"], 2)["tinta"]
ok(ct.get("ss") == 2 and ct.get("px") == E["contorno"]["cfg"]["tinta"]["px"] and ct.get("fuerza") == E["contorno"]["cfg"]["tinta"]["fuerza"],
   "contorno con oficio 2: tinta.ss = 2 y conserva px y fuerza (fundido, no reemplazo): %s" % ct)
ok("ss" not in M3.cfg_de(E["contorno"], 1)["tinta"], "contorno con oficio 1: la tinta de siempre (sin ss)")
ok(0 < M3.cfg_de(E["plano"], 2).get("sombras", 0) <= 0.25, "plano con oficio 2: sombras leves (≤ 0.25)")
ok(M3.cfg_de(E["noche"], 2) == M3.cfg_de(E["noche"], 1), "noche no cambia con el oficio")
for k in ("dia",):
    ok(M3.cfg_de(E[k], 2).get("sombras") == M3.cfg_de(E[k], 1).get("sombras") and M3.cfg_de(E[k], 2).get("sombra_contacto") == M3.cfg_de(E[k], 1).get("sombra_contacto"),
       "día: las sombras de siempre (no se duplican con el oficio)")
for k, e in E.items():
    if e.get("motor") == "blender":
        ok(M3.cfg_de(e, 2) == M3.cfg_de(e, 1), "%s (Blender): no cambia con el oficio" % k)
# un objeto del bloque se FUNDE; un valor suelto lo pisa
falso = {"cfg": {"a": 1, "t": {"px": 2, "f": 1}, "oficio": {"2": {"a": 3, "t": {"ss": 2}}, "3": {"a": 9}}}}
ok(M3.cfg_de(falso, 2) == {"a": 3, "t": {"px": 2, "f": 1, "ss": 2}}, "cfg_de: funde objetos y pisa valores: %s" % M3.cfg_de(falso, 2))
ok(M3.cfg_de(falso, 1) == {"a": 1, "t": {"px": 2, "f": 1}}, "cfg_de(…, 1): sin el bloque")
ok(M3.cfg_de(falso, 3)["a"] == 9, "cfg_de(…, 3): rigen los bloques hasta su oficio, en orden")
ok(falso["cfg"]["t"] == {"px": 2, "f": 1}, "cfg_de no muta el estilo del catálogo")

# ---------- resolver: el estilo_cfg que llega al motor ----------
with open(os.path.join(RAIZ, "video", "maqueta", "fixture", "maqueta.json"), encoding="utf-8") as fh:
    uno = json.load(fh)
try:
    for k in DE_CERCA:
        r1 = M3.resolver(dict(copy.deepcopy(uno), estilo=k), "9:16")["estilo_cfg"]
        r2 = M3.resolver(dict(copy.deepcopy(uno), estilo=k, oficio=2), "9:16")["estilo_cfg"]
        ok("hemi" not in r1 and "pie" not in r1 and not r1.get("sombras") and "oficio" not in r1, "resolver(%s) sin oficio: el cfg de siempre" % k)
        ok(r2.get("hemi") and r2.get("pie") and r2.get("sombras") and "oficio" not in r2, "resolver(%s) con oficio 2: hemi, pie y sombras" % k)
    rn = M3.resolver(dict(copy.deepcopy(uno), oficio=2), "9:16")["estilo_cfg"]
    r0 = M3.resolver(copy.deepcopy(uno), "9:16")["estilo_cfg"]
    ok(rn == r0, "fixture (noche) con oficio 2: el mismo estilo_cfg")
except M3.Falla as e:
    F.append("resolver: %s %s" % e.args)

# ---------- motor.js: cada cosa nueva detrás de su clave ----------
with open(os.path.join(RAIZ, "video", "maqueta", "motor.js"), encoding="utf-8") as fh:
    js = fh.read()
ok(re.search(r'if \(MU\.escala !== "pais" && CFG\.hemi && CFG\.hemi\.k > 0', js), "motor.js: la luz de cielo solo con cfg.hemi y fuera del mapa")
ok("if (uHemi > 0.0)" in js, "motor.js: el shader no toca el color sin uHemi (fixtures idénticos)")
ok("return c + (ruido(frag) - 0.5) * uGrano;" in js and "grano_cuadro" not in js, "motor.js: el grano sigue FIJO (m602 medido: atado al cuadro costaba ×3.7 en noche y perdía el tramado al recomprimir)")
ok(all("grano_cuadro" not in json.dumps(e.get("cfg") or {}) for e in E.values()), "estilos: nadie pide el grano atado al cuadro")
ok("const SS = o.ss === 2 ? 2 : 1, PX = SS === 2 ? Math.max(1, Math.round(o.px || 1.3)) + 0.25 : (o.px || 1.3);" in js, "motor.js: la tinta supersampleada solo con tinta.ss = 2, y con el grosor de siempre (round(px) + ¼: sin eso salía a la mitad y los objetos perdían su contorno)")
ok("uPx: { value: new THREE.Vector2(PX / W, PX / H) }" in js, "motor.js: la tinta usa PX (sin ss, el px de siempre)")
ok(re.search(r"M\.oficio >= 2 \? \{ depthBuffer: true, samples: 4 \} : \{ depthBuffer: true \}", js), "motor.js: el MSAA del halo solo con oficio ≥ 2")
ok(re.search(r'const PIE = MU\.escala !== "pais" \? clamp\(CFG\.pie \|\| 0\) : 0', js) and js.count("if (PIE > 0 && ny === 0) return caraPie(") == 2,
   "motor.js: el pie de malla.pared y malla.caja solo con cfg.pie y fuera del mapa")
nuevo = js[js.index("// m603 · LUZ DE CIELO"):js.index("function proyectaSombra")] + js[js.index("// m597 · EL PIE"):js.index("const malla = {")]
ok(not re.search(r"#[0-9A-Fa-f]{6}\b|0x[0-9A-Fa-f]{6}\b", nuevo), "motor.js: lo nuevo no escribe ningún color (todo llega del estilo)")
# 2026-12-12: el único reloj de motor.js es el de `_prueba.medir` (maqueta3d.py medir: la página mide su dibujo y no entrega
# cuadros; un video no trae `_prueba`). Fuera de ese bloque, nada: ningún cuadro depende del reloj
_medir = js[js.index("if (M._prueba.medir) {"):js.index("  renderAt(0);", js.index("if (M._prueba.medir) {"))] if "if (M._prueba.medir) {" in js else ""
ok("Date.now" not in js and "performance.now" not in js.replace(_medir, "") and "throw new Error(window.__maqError)" in _medir,
   "motor.js: nada depende del reloj (salvo la medida de `_prueba.medir`, que no entrega cuadros)")

if F:
    print("FALLA maqueta_luz_oficio (%d):" % len(F))
    for x in F:
        print("  -", x)
    sys.exit(1)
print("ok maqueta_luz_oficio: cfg.oficio fundido solo con oficio 2 (sombras, contacto, pie y luz de cielo en color/contorno/voxel, sombras leves en plano, tinta ss 2 en contorno; noche, día y Blender igual), grano fijo, resolver y motor.js detrás de su clave")
