#!/usr/bin/env python3
"""El OFICIO visual de la maqueta 3D (auditoría 2026-12-01; sin render): `maqueta.oficio` (ausente = 1) es la marca tras la
que vive todo cambio que altera cómo se ve un video. Aquí: el valor por defecto, el gate M3D1 de la clave, que viaja a cada
tramo, a la capa global y a window.MAQUETA, que `video3d.construir` la pone solo en los TRABAJOS preparados desde
OFICIO_DESDE, y que ninguna maqueta ENTREGADA la lleva (un entregado no cambia si se vuelve a renderizar).
Exit 0 ok · 1 falla."""
import copy
import glob
import json
import os
import shutil
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_tramos as TR  # noqa: E402
import video3d as V3  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


FIX = os.path.join(RAIZ, "video", "maqueta", "fixture")
uno = leer(os.path.join(FIX, "maqueta.json"))
varios = leer(os.path.join(FIX, "tramos.json"))

# por defecto 1; el valor que trae; lo que no es un entero cae a 1
ok(M3.oficio({}) == 1 and M3.oficio(None) == 1 and M3.oficio({"oficio": 2}) == 2 and M3.oficio({"oficio": "x"}) == 1, "oficio(): 1 por defecto")
ok("oficio" not in uno and "oficio" not in varios, "los fixtures del motor no llevan `oficio` (son la referencia de «como se veía»)")

# el gate de la clave (M3D1): 1…OFICIO_MAX pasa; lo demás falla
for m0 in (uno, varios):
    base, _ = M3.revisar_m(copy.deepcopy(m0), ["9:16"])
    for v in (1, M3.OFICIO_MAX):
        f, _ = M3.revisar_m(dict(copy.deepcopy(m0), oficio=v), ["9:16"])
        ok(not any("`oficio`" in x for x in f), "oficio %r debía pasar: %s" % (v, [x[:80] for x in f if "oficio" in x]))
    for v in (0, M3.OFICIO_MAX + 1, "2", True, 1.5):
        f, _ = M3.revisar_m(dict(copy.deepcopy(m0), oficio=v), ["9:16"])
        ok(any("M3D1" in x and "`oficio`" in x for x in f), "oficio %r debía fallar M3D1 (%s)" % (v, "tramos" if "tramos" in m0 else "un mundo"))
    f1, _ = M3.revisar_m(dict(copy.deepcopy(m0), oficio=1), ["9:16"])
    ok(sorted(f1) == sorted(base), "oficio 1 explícito = sin la clave: las mismas fallas")

# viaja a cada tramo y a la capa global; sin la clave, no aparece
con = dict(copy.deepcopy(varios), oficio=2)
ok(all(sub.get("oficio") == 2 for _, sub in TR.partir(con)), "partir(): cada tramo lleva el oficio del video")
ok(TR.capa_global(con).get("oficio") == 2, "capa_global(): la capa lleva el oficio del video")
ok(all("oficio" not in sub for _, sub in TR.partir(varios)) and "oficio" not in TR.capa_global(varios), "sin la clave, ni los tramos ni la capa la llevan")

# llega resuelta al navegador (window.MAQUETA.oficio), siempre presente
ok(M3.resolver(copy.deepcopy(uno), "9:16")["oficio"] == 1, "resolver(): oficio 1 si la maqueta no lo trae")
ok(M3.resolver(dict(copy.deepcopy(uno), oficio=2), "9:16")["oficio"] == 2, "resolver(): el oficio de la maqueta")
info, sub = TR.partir(con)[0]
ok(M3.resolver(sub, "9:16")["oficio"] == 2, "resolver() de un tramo: el oficio del video")

# construir: solo los TRABAJOS preparados desde OFICIO_DESDE
FIXV = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
if os.path.exists(os.path.join(FIXV, "guion.json")):
    for fecha, espera in (("2026-11-29", None), (V3.OFICIO_DESDE, M3.OFICIO_MAX), ("2027-01-15", M3.OFICIO_MAX)):
        T = tempfile.mkdtemp(prefix="oficio-")
        try:
            os.makedirs(os.path.join(T, "base"))
            os.makedirs(os.path.join(T, "audio"))
            st = dict(leer(os.path.join(FIXV, "video3d.json")), fecha=fecha)
            with open(os.path.join(T, "video3d.json"), "w", encoding="utf-8") as fh:
                json.dump(st, fh, ensure_ascii=False)
            shutil.copyfile(os.path.join(FIXV, "datos.json"), os.path.join(T, "base", "datos.json"))
            g = M3.cargar_json(os.path.join(FIXV, "guion.json"))
            _, _, loc = V3.revisar_guion(g, st, T)
            m, _, _ = V3.construir(T, g, loc, real=False)
            ok(m.get("oficio") == espera, "construir: un TRABAJO del %s debía dar oficio %r y dio %r" % (fecha, espera, m.get("oficio")))
        finally:
            shutil.rmtree(T, ignore_errors=True)
else:
    F.append("falta sesiones/_fixture_video3d/guion.json")

# ninguna maqueta entregada lleva la clave: si se vuelve a renderizar, sale como se entregó
con_clave = [os.path.relpath(p, RAIZ) for p in glob.glob(os.path.join(RAIZ, "videos3d", "*", "maqueta.json"))
             if "oficio" in leer(p) and str(os.path.basename(os.path.dirname(p)))[:10] < V3.OFICIO_DESDE]
ok(not con_clave, "maquetas entregadas antes de %s con `oficio`: %s" % (V3.OFICIO_DESDE, con_clave))

if F:
    print("oficio: %d falla(s)" % len(F))
    for x in F:
        print("  FALLA " + x)
    sys.exit(1)
print("oficio: ok")
