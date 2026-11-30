#!/usr/bin/env python3
"""Pruebas de la ola I de las herramientas de la maqueta 3D (2026-11-30; sin render ni red, ≈ 2 s): el tipo
`lista_numeros` y `edificios.quitar` como lista de objetos (m483, m475), `camara_prueba` y `base_prueba` en la ficha
(m513, m510), el ensayo de la maqueta de prueba (`_prueba`, m512) y la maqueta sin el módulo (m453), el ambiente automático
que no cabe (m534), la distancia de lectura por parte (m457), el borde del mundo (M3D21, m519) y `antes_m` en mover (m521).
El registro tolerante (m466, m480, m511, m527) se prueba en maqueta_registro.py. Exit 0 ok · 1 falla."""
import copy
import os
import sys
import types

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_escena as ESC  # noqa: E402
import maqueta_modulo as MM  # noqa: E402
from maqueta_tipos import mover as MOVER  # noqa: E402

F = []
FIXT = os.path.dirname(M3.FIXTURE)


def ok(cond, que):
    if not cond:
        F.append(que)


def falla(fn):
    try:
        fn()
    except M3.Falla as e:
        return "%s %s" % e.args
    return ""


# ---- m483: lista_numeros (con textos numéricos, como llegaron las maquetas entregadas)
fn = {"clase": "pieza", "tipo": "x", "parametros": {"n": {"tipo": "lista_numeros", "requerido": True, "min": 1, "rango": [0, 10], "descripcion": "números"}}}
r = M3.validar_campos({"n": ["3", 4, "2.5"]}, fn, "x")
ok(r["n"] == [3, 4, 2.5], "lista_numeros: textos numéricos y números → números (%s)" % r["n"])
ok("lleva números" in falla(lambda: M3.validar_campos({"n": ["a"]}, fn, "x")), "lista_numeros: un texto que no es número falla")
ok("va de 0 a 10" in falla(lambda: M3.validar_campos({"n": [11]}, fn, "x")), "lista_numeros: fuera de su rango falla")
ok("al menos 1" in falla(lambda: M3.validar_campos({"n": []}, fn, "x")), "lista_numeros: menos elementos que `min` falla")
ok((M3.ficha("demoras", "pieza") or {}).get("parametros", {}).get("conteos", {}).get("tipo") == "lista_numeros", "demoras.conteos es lista_numeros")
# ---- m475: edificios.quitar es una lista de objetos (antes el validador solo aceptaba textos y no se podía usar)
fe = M3.ficha("edificios", "pieza")
r = M3.validar_campos({"id": "e", "tipo": "edificios", "quitar": [{"lugar": [0, 0], "radio_m": 40}]}, fe, "edificios")
ok(r["quitar"][0]["radio_m"] == 40, "edificios.quitar acepta [{lugar, radio_m}]")
ok(falla(lambda: M3.validar_campos({"id": "e", "tipo": "edificios", "quitar": ["zona"]}, fe, "edificios")), "edificios.quitar rechaza una lista de textos")

# ---- m513, m510: camara_prueba y base_prueba en la ficha
fi = copy.deepcopy(M3.cargar_json(os.path.join(M3.MOTOR, "piezas", "ruta.json")))
js = os.path.join(M3.MOTOR, "piezas", "ruta.js")
ok(not M3.revisar_ficha(dict(fi, camara_prueba={"azimut": 130, "elevacion": 12, "dist": 40}, base_prueba="esquema_liso"), "pieza", "ruta", js),
   "ficha: camara_prueba y base_prueba válidas pasan")
ok(any("camara_prueba" in x for x in M3.revisar_ficha(dict(fi, camara_prueba={"elevacion": 95}), "pieza", "ruta", js)), "ficha: camara_prueba con elevación fuera de 5–89 falla")
ok(any("camara_prueba" in x for x in M3.revisar_ficha(dict(fi, camara_prueba={"zoom": 2}), "pieza", "ruta", js)), "ficha: camara_prueba con una clave desconocida falla")
ok(any("base_prueba" in x for x in M3.revisar_ficha(dict(fi, base_prueba="no_existe"), "pieza", "ruta", js)), "ficha: base_prueba que no es un fixture falla")
ok(os.path.isfile(os.path.join(FIXT, "esquema_liso.json")) and not M3.revisar_m(M3.cargar_json(os.path.join(FIXT, "esquema_liso.json")), ["9:16", "4:5"])[0],
   "fixture esquema_liso: existe y pasa M3D")
fb = M3.ficha("barrancopuente", "pieza")
if fb:
    base = MM.maqueta_minima("pieza", "barrancopuente", dict(fb, camara_prueba={"azimut": 135, "elevacion": 12, "dist": 40}))
    cam = (base[0] or {}).get("camara", [{}])[0]
    ok(cam.get("azimut") == 135 and cam.get("elevacion") == 12 and cam.get("dist_m") == 40, "encuadrar usa la camara_prueba de la ficha (%s)" % cam)
    liso = MM.maqueta_minima("pieza", "barrancopuente", dict(fb, base_prueba="esquema_liso"))
    ok("esquema_liso" in (liso[3] or ""), "maqueta_minima prueba sobre la base_prueba de la ficha (%s)" % liso[3][:80])

# ---- m512: la marca _prueba viaja a la página solo si la maqueta la trae; m453: la maqueta sin el módulo
m0 = M3.cargar_json(M3.FIXTURE)
ok("_prueba" not in M3.resolver(copy.deepcopy(m0), "9:16", []), "resolver: un video no lleva `_prueba`")
ok(M3.resolver(dict(copy.deepcopy(m0), _prueba={"tiempos": [0.0, 1.0]}), "9:16", []).get("_prueba") == {"tiempos": [0.0, 1.0]}, "resolver: `_prueba` llega a window.MAQUETA")
motor = open(os.path.join(M3.MOTOR, "motor.js"), encoding="utf-8").read()
ok("M._prueba" in motor and "MAQ_ERROR" in motor, "motor.js ensaya los cuadros de la maqueta de prueba y nombra el error")
ev = (m0.get("eventos") or [{}])[0].get("tipo")
sin = MM.sin_modulo(m0, "evento", ev)
ok(sin is not None and not any(e.get("tipo") == ev for e in sin["eventos"]) and len(sin["eventos"]) < len(m0["eventos"]), "sin_modulo: quita los eventos del tipo que se prueba")
pz = m0["mundo"]["piezas"][0]
sin = MM.sin_modulo(m0, "pieza", pz["tipo"])
ok(sin is not None and not any(p.get("tipo") == pz["tipo"] for p in sin["mundo"]["piezas"]), "sin_modulo: quita las piezas del tipo que se prueba")
ok(MM.sin_modulo(m0, "evento", "no-esta") is None, "sin_modulo: sin nada que quitar, None")

# ---- m534: el ambiente automático de un esquema que no cabe avisa y no tumba la maqueta; el declarado sigue fallando
if M3.ficha("aldeabarranca", "pieza"):
    r = MM.maqueta_minima("pieza", "aldeabarranca", M3.ficha("aldeabarranca", "pieza"))
    av = []
    txt = falla(lambda: M3.resolver(copy.deepcopy(r[0]), "9:16", av))
    ok(not txt and any("ambiente automático" in x for x in av), "m534: el ambiente automático que no cabe solo avisa (%s / %s)" % (txt[:120], [x[:60] for x in av][:2]))
    m_decl = copy.deepcopy(r[0])   # el MISMO ambiente, pero declarado por el guion (con su id): ese sí falla
    amb = {"ciudad": "ciudad", "carretera": "ciudad", "campo": "campo", "costa": "costa", "plaza": "plaza"}.get(m_decl["mundo"].get("receta"), "campo")
    m_decl["mundo"]["piezas"].append({"id": "amb", "tipo": "ambiente", "ambiente": amb, "densidad": 0.5, "semilla": int(m_decl["mundo"].get("semilla", 1) or 1)})
    ok("no cupo nada" in falla(lambda: M3.resolver(m_decl, "9:16", [])), "m534: un ambiente DECLARADO que no cabe sigue fallando")

# ---- m457: el pueblo de personas publica su distancia de lectura (20–90 m), no la unión con el de casas
if M3.ficha("pueblo", "pieza"):
    r = MM.maqueta_minima("pieza", "pueblo", M3.ficha("pueblo", "pieza"))
    R = M3.resolver(copy.deepcopy(r[0]), "9:16", [])
    pp = next(p for p in R["piezas"] if p["tipo"] == "pueblo")
    cs = [c for c in ESC.cosas(M3, R, 1.0) if c["tipo"] == "pueblo"]
    ok(pp.get("_distancia_m") == ([20, 260] if pp.get("objeto") == "casa" else [20, 90]) and (not cs or list(cs[0]["dist"]) == pp["_distancia_m"]),
       "m457: el pueblo trae su distancia de lectura (%s) y M3D18 la usa (%s)" % (pp.get("_distancia_m"), cs and cs[0]["dist"]))

# ---- M3D21 (m519): el borde del mundo
ml = M3.cargar_json(os.path.join(FIXT, "esquema_liso.json"))
R = M3.resolver(copy.deepcopy(ml), "9:16", [])
dentro = ESC.fuera_del_mundo(M3, R, 0.0)
ok(dentro[0] < 0.05 and dentro[1] > 0.3, "M3D21: mirando el centro, casi nada cae fuera del mundo (%s)" % (dentro,))
mb = copy.deepcopy(ml)
mb["camara"] = [dict(k, mira=[780, 780], azimut=-45, elevacion=70, dist_m=2400) for k in mb["camara"]]   # sobre la esquina, de lejos: casi todo lo que se ve es el exterior
Rb = M3.resolver(mb, "9:16", [])
fuera = ESC.fuera_del_mundo(M3, Rb, 0.0)
ok(fuera[0] > ESC.UMBRAL["borde"], "M3D21: sobre la esquina y de lejos, buena parte del cuadro cae fuera del mundo (%s)" % (fuera,))
ESC.gates(M3, dict(mb, video=True), Rb)
ok(any("M3D21" in x for x in Rb.get("_avisos_escena") or []), "M3D21: entre el umbral de aviso y el de falla, avisa (%s)" % (Rb.get("_avisos_escena") or [])[:2])
falla_real = ESC.UMBRAL["borde_falla"]
ESC.UMBRAL["borde_falla"] = fuera[0] - 0.05
g = ESC.gates(M3, dict(mb, video=True), M3.resolver(copy.deepcopy(mb), "9:16", []))
ESC.UMBRAL["borde_falla"] = falla_real
ok(any(x[0] == "M3D21" for x in g), "M3D21: por encima del umbral de falla, el gate falla (%s)" % [x[0] for x in g])
ok(not any(x[0] == "M3D21" for x in ESC.gates(M3, dict(ml, video=True), R)) and not any("M3D21" in x for x in R.get("_avisos_escena") or [])
   and ESC.UMBRAL["borde"] < ESC.UMBRAL["borde_falla"], "M3D21: dentro del mundo ni falla ni avisa")

# ---- m521: mover con antes_m frena antes del lugar
X = types.SimpleNamespace(actores={"carro": {"quieto": False, "cad": [(0.0, 0.0, 0.0), (200.0, 0.0, 200.0)]}}, S=types.SimpleNamespace(unidad_m=1.0), m3=M3)
ok(MOVER.resolver({"actor": "carro", "a": 100}, X, "mover")["s"] == 100.0, "mover: llega al lugar")
ok(MOVER.resolver({"actor": "carro", "a": 100, "antes_m": 30}, X, "mover")["s"] == 70.0, "m521: antes_m frena 30 m antes")
ok(MOVER.resolver({"actor": "carro", "a": 10, "antes_m": 30}, X, "mover")["s"] == 0.0, "m521: antes_m no pasa del inicio del camino")

# ---- pureza y nitidez de la capa: nada de `will-change: transform` (Chrome dibuja la capa a la escala del primer cuadro y la
# estira: tarjetas blandas y un cuadro que depende del recorrido)
css = open(os.path.join(M3.MOTOR, "capa.css"), encoding="utf-8").read()
import re as _re  # noqa: E402
ok(not _re.search(r"will-change\s*:[^;]*transform", _re.sub(r"/\*.*?\*/", "", css, flags=_re.S)), "capa.css: `will-change: transform` vuelve la capa dependiente del recorrido (solo `opacity`)")

for x in F:
    print("FALLA", x)
print("[ola I · herramientas de la maqueta] %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
