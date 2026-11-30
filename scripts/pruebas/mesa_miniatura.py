#!/usr/bin/env python3
"""3c · las miniaturas 3D de la mesa y /congreso en HyperFrames (2026-11-18): el tope de miniaturas por video (YT16), CG11 (el
minihemiciclo con los votos oficiales, con negativos), three.js en el proyecto solo si el video usa una miniatura, y el
borrador de /congreso que arma el pleno 3D con los números de votacion.json. Sin render."""
import copy
import json
import os
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
import mesa as MS        # noqa: E402
import video_hf as VH    # noqa: E402

cat = MS.modulos()
minis = sorted(k for k, f in cat.items() if f.get("motor") == "three")
assert "minihemiciclo" in minis and len(minis) >= 10, minis
assert "hemiciclo" not in VH.TABLEROS_V, "con el minihemiciclo, la escena hemiciclo es una mesa de piezas"

voz = "En el Congreso la ley tuvo 121 votos y bastaban 81. En contra votaron 10. La plaza del pueblo y el edificio y la balanza."
pal = [{"text": w, "start": round(0.4 * k, 2), "end": round(0.4 * k + 0.3, 2)} for k, w in enumerate(voz.split())]
dur = pal[-1]["end"] + 0.6
tmp = tempfile.mkdtemp()
V = {"decisiva": {"favor": 121, "contra": 10, "ausente": 19, "licencia": 10, "umbral": 81, "diputados": []},
     "urgencia": {"favor": 109, "contra": 10, "ausente": 31, "licencia": 10, "umbral": 107, "diputados": []}}
json.dump(V, open(os.path.join(tmp, "votacion.json"), "w"))


def contexto():
    es = [{"n": 1, "clave": "e1", "tipo": "hemiciclo", "fases": ["llenar"], "dur": dur, "fin_voz": dur - 0.3, "palabras": copy.deepcopy(pal), "acto": 1}]
    ctx = {"trabajo": tmp, "E": {"colores": {"bg": "#16181D", "fondo_acto2": "#0B0C0E", "ink": "#F6F2E8", "a1": "#F08A4B", "a2": "#91908D",
                                             "a3": "#975B38", "tinta_acento": "#1A1208"}},
           "es": es, "offs": [0.0], "total": dur, "Y": {}, "st": {}, "por_clave": {"e1": 0},
           "caps": [{"numero": 1, "idx": [0], "titulo": "", "ini": 0.0, "fin": dur}], "elenco": [], "respaldo": [121, 81, 10, 19, 160],
           "hechos": {}, "hechos_de": {}, "reglas": VH.REGLAS}
    ctx["C"] = VH.colores_v(ctx["E"])
    return ctx


def fallas(golpes):
    ctx = contexto()
    P = {"mesas": [{"escenas": ["e1"], "titulo": "El pleno", "golpes": copy.deepcopy(golpes)}]}
    mesas, f0 = MS.resolver(ctx, P)
    f, av, med = MS.revisar(ctx, P, mesas, f0)
    return [x for x in f if x.startswith(("YT16", "CG11"))], mesas


hemi = {"tipo": "modulo", "modulo": "minihemiciclo", "dice": "En el", "datos": VH.hemiciclo_datos(V["decisiva"])}
f, mesas = fallas([hemi])
assert not f, f
assert VH.usa_miniaturas(mesas)
P = os.path.join(tmp, "hf")
assert "three.module.js" in VH.tres_js(P, mesas) and os.path.exists(os.path.join(P, "assets", "vendor", "miniatura.js"))
assert VH.tres_js(P, [{"golpes": [{"tipo": "termino", "texto": "x"}]}]) == "", "sin miniaturas no se carga three.js"
html, sfx, L = VH.mesa_html_v(dict(contexto(), css=""), mesas[0], {}, [], set(), "9:16")
assert "MESA_3D" in html and "dur:" in html, "la miniatura llama al runtime con la duración de la mesa"

# negativos: CG11 (números que no son los oficiales; la escena que llena el pleno sin su hemiciclo) y el tope de miniaturas
mal = copy.deepcopy(hemi)
mal["datos"]["a_favor"] = 120
assert any(x.startswith("CG11") and "oficial" in x for x in fallas([mal])[0])
assert any(x.startswith("CG11") and "llena el pleno" in x for x in fallas([{"tipo": "termino", "dice": "En el", "texto": "La ley"}])[0])
tres = [hemi, {"tipo": "modulo", "modulo": "miniplaza", "dice": "La plaza", "datos": {"enciende": "iglesia"}},
        {"tipo": "modulo", "modulo": "minibalanza", "dice": "la balanza", "datos": {"izquierda": {"rotulo": "A"}, "derecha": {"rotulo": "B"}, "estado": "nivelada"}}]
assert any("miniaturas 3D por video" in x for x in fallas(tres)[0]), fallas(tres)[0]

# el borrador de /congreso: el pleno con los números oficiales y sus `_dice` en la voz
S = {"clave": "e1", "tipo": "hemiciclo", "palabras": pal}
gs = VH.hemiciclo_golpes(tmp, S, {"votacion": "decisiva", "fases": ["llenar"]}, set())
d = gs[0]["datos"]
assert gs[0]["modulo"] == "minihemiciclo" and (d["a_favor"], d["en_contra"], d["umbral"]) == (121, 10, 81), d
assert d.get("a_favor_dice") == "tuvo 121" and d.get("umbral_dice") == "bastaban 81", d
shutil.rmtree(tmp, ignore_errors=True)
print("3c · miniaturas: %d en la biblioteca, tope por video, three.js solo si hace falta · /congreso: el pleno 3D con los votos oficiales (CG11) · ok" % len(minis))
