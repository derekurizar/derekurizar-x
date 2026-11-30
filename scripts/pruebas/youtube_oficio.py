#!/usr/bin/env python3
"""La mesa con oficio en el 16:9 de /youtube-long (2026-11-20): sobre una copia de la maqueta de /youtube-long
(sesiones/_fixture_youtube, `make youtube-fixture`) con un plano que usa las opciones de pieza, los tipos nuevos, las
piezas para explicar, un módulo y una miniatura 3D, arma los proyectos de HyperFrames y revisa los datos: el CSS de cada
clase, las entradas que no se repiten, la superficie y la carpeta por acto, three.js solo donde hay miniatura, los sonidos
por tipo, la Portada A en el cuadro 0 del capítulo 1 (YT26) y el digesto del realizador. Sin render."""
import contextlib
import copy
import io
import json
import os
import re
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
import mesa as MS          # noqa: E402
import youtube_hf as YH    # noqa: E402

RAIZ = MS.RAIZ
FIX = os.path.join(RAIZ, "sesiones", "_fixture_youtube", "trabajo")
if not os.path.exists(os.path.join(FIX, "plano.json")):
    print("youtube_oficio: falta la maqueta (make youtube-fixture); se salta")
    sys.exit(0)

tmp = tempfile.mkdtemp(prefix="yt_oficio_")
T = os.path.join(tmp, "trabajo")
shutil.copytree(FIX, T, ignore=shutil.ignore_patterns("hf", "segs_16x9", "salida", "*.mp4", "*.wav"), symlinks=False)
P0 = json.load(open(os.path.join(FIX, "plano.json"), encoding="utf-8"))

# el plano de la maqueta con la mesa con oficio encima (las mismas mesas, las mismas oraciones de la voz)
P = copy.deepcopy(P0)
M = {tuple(m["escenas"]): m for m in P["mesas"]}
m2 = M[("P1.e2",)]
m2["golpes"][0]["revela"] = True
m3 = M[("P1.e3",)]
m3["golpes"][0].update(voltea=True, voltea_dice="la fundadora")
m3["golpes"][1]["tapa"] = True
m4 = M[("P1.e4",)]
m4["golpes"][0]["lupa"] = {"x": 0.5, "y": 0.45, "zoom": 2, "dice": "primera sucursal"}
m4["golpes"][1] = {"tipo": "regla", "dice": "1958,", "desde": 1952, "hasta": 1971,
                   "marcas": [{"anio": 1958, "texto": "primera sucursal", "dice": "primera sucursal"}]}
m5 = M[("puente-1", "P2.e5", "P2.e6")]
m5["golpes"][1]["puntos"] = {"cada": 100, "rotulo": "cada punto, cien panes"}
m5["golpes"][2] = {"tipo": "termino", "escena": "P2.e6", "dice": "Así que", "texto": "Un horno pequeño", "tacha": {"es": "4,500 panes al día", "dice": "4,500 panes cada día"}}
m5["golpes"][3]["crema"] = True
m6 = M[("P2.e7",)]
m6["golpes"][2] = {"tipo": "trayectoria", "dice": "Marta seguía", "persona": "Marta Pérez", "kicker": "La fundadora",
                   "cargos": [{"anio": 1952, "cargo": "Un horno", "dice": "Entonces llegó"}, {"anio": 1971, "cargo": "Cinco sucursales", "dice": "cinco sucursales"}]}
m6["golpes"].insert(2, {"tipo": "modulo", "dice": "ya tenía", "modulo": "minisucursales",
                        "datos": {"grupos": [{"rotulo": "1958", "cantidad": 1}, {"rotulo": "1971", "cantidad": 5}], "destaca": "1971"}})
m6["golpes"].append({"tipo": "luz", "dice": "el corazón", "a": 1})
json.dump(P, open(os.path.join(T, "plano.json"), "w", encoding="utf-8"), ensure_ascii=False)


def correr(fn, **kw):
    import argparse
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        r = fn(argparse.Namespace(**dict({"trabajo": T, "capitulo": None}, **kw)))
    return r, out.getvalue()


r, txt = correr(YH.cmd_proyecto)
assert r == 0, txt
H = os.path.join(T, "hf")
comps = {}
for cap in sorted(os.listdir(H)):
    if cap.startswith("cap-"):
        for f in sorted(os.listdir(os.path.join(H, cap, "compositions"))):
            comps[(cap, f[:-5])] = open(os.path.join(H, cap, "compositions", f), encoding="utf-8").read()
idx = {cap: open(os.path.join(H, cap, "index.html"), encoding="utf-8").read() for cap in os.listdir(H) if cap.startswith("cap-")}

# 1. cada clase que dibuja la mesa tiene su CSS en el 16:9 (antes, las piezas de la mesa con oficio salían sin estilo)
LIBRES = {"clip", "cond", "mono", "pz", "mov", "pila", "velo", "w", "k", "n", "r", "f", "t", "x", "q", "a", "c", "v", "l", "s", "b", "m", "d", "p",
          "im", "pie", "cab", "in", "top", "mes", "sub", "ac", "cr", "osc", "hoy", "fut", "an", "eje", "tk", "ln", "cur", "pt", "et", "mk", "tr",
          "ret", "cg", "base", "sg", "nt", "tc", "mod", "papel", "per", "pol", "leche", "cara", "dorso", "mano2", "og", "grab", "tapa",
          "lente-mango", "pie-mod", "hilo-tag", "superficie", "carpeta", "pest", "etq"}
usadas = {c for h in comps.values() for cl in re.findall(r'class="([^"]+)"', h) for c in cl.split()}
css = YH.CSS
sin = sorted(c for c in usadas - LIBRES if not re.search(r"\." + re.escape(c) + r"(?![\w-])", css))
assert not sin, "clases sin CSS en el 16:9: %s" % sin
for c in ("lente", "regla", "pts", "tray", "flip", "cree", "es", "superficie", "sup-expediente", "carpeta", "modulo"):
    assert re.search(r"\." + re.escape(c) + r"(?![\w-])", css), c
todo = "\n".join(comps.values())
for c in ('class="lente"', 'class="regla', 'class="pts"', 'class="tray"', 'class="flip"', 'class="cree"', "sup-expediente", 'class="carpeta"'):
    assert c in todo, "falta %s en las composiciones" % c
assert "--mini-teja" in todo and "--papel:" in todo, "las variables de la mesa (las que leen los módulos) van en #root"

# 2. dos entradas iguales seguidas nunca, dentro de cada mesa
def entrada(js):
    return "desliza" if re.search(r"\{x:-?760,y:0,", js) else "reparte" if "y:560" in js else "asienta" if "scale:1.3" in js else "cae"


for (cap, mid), h in comps.items():
    ents = [entrada(js) for js in re.findall(r'tl\.fromTo\("#%s-p\d+-mov",\{[^}]*\},\{[^}]*\}' % re.escape(mid), h) if "x:-2400" not in js]   # sin el barrido
    assert all(a != b for a, b in zip(ents, ents[1:])), (cap, mid, ents)

# 3. la carpeta al empezar un acto (con su título) y su sonido; la superficie del acto 3
efe = json.load(open(os.path.join(H, "efectos.json"), encoding="utf-8"))
ids = {i for _, i in efe}
assert "carpeta" in ids and "obturador" in ids and "polaroid" in ids, sorted(ids)
assert sum(1 for h in comps.values() if 'class="carpeta"' in h) == 2, "una carpeta por rótulo de acto (P1.e4 y P2.e7), nunca en la primera mesa"
assert 'class="carpeta"' not in comps[("cap-1", "m1")]

# 4. three.js solo en el capítulo que lleva la miniatura
assert "three.module.js" in idx["cap-2"] and os.path.exists(os.path.join(H, "cap-2", "assets", "vendor", "miniatura.js"))
assert "three.module.js" not in idx["cap-1"], "sin miniatura no se carga three.js"

# 5. Portada A: en el cuadro 0 del capítulo 1, con el título del video, y se encoge hasta la primera pieza
assert 'id="sangre"' in idx["cap-1"] and 'id="sangre"' not in idx["cap-2"]
assert "sg-tit" in idx["cap-1"] and "La Espiga" in idx["cap-1"]
assert re.search(r'tl\.fromTo\("#sangre-foto",\{x:0,y:0,width:1920,height:1080', idx["cap-1"]), "la transición de la portada a la mesa"
r, txt = correr(YH.cmd_plano, check=False, hoja=True, borrador=False)
assert "Portada A" in open(os.path.join(T, "plano.md"), encoding="utf-8").read()
assert "YT26" not in txt, txt
P2 = copy.deepcopy(P)
P2["mesas"][0]["golpes"][0]["dice"] = "grande llegó"   # la foto de la primera escena ya no entra en el cuadro 0 → aviso YT26
json.dump(P2, open(os.path.join(T, "plano.json"), "w", encoding="utf-8"), ensure_ascii=False)
r, txt = correr(YH.cmd_plano, check=False, hoja=False, borrador=False)
assert "AVISO YT26" in txt, txt
P2 = dict(copy.deepcopy(P), portada=False)
json.dump(P2, open(os.path.join(T, "plano.json"), "w", encoding="utf-8"), ensure_ascii=False)
r, txt = correr(YH.cmd_proyecto)
assert 'id="sangre"' not in open(os.path.join(H, "cap-1", "index.html"), encoding="utf-8").read(), "`portada: false` la quita"
json.dump(P, open(os.path.join(T, "plano.json"), "w", encoding="utf-8"), ensure_ascii=False)

# 6. el digesto del realizador trae la mesa con oficio, el catálogo de módulos y la Portada A
r, txt = correr(YH.cmd_digesto, para="realizador", capitulo=1)
assert "## La mesa con oficio" in txt and "módulo minisucursales" in txt and "Portada A" in txt, txt[-1500:]

# 7. el 16:9 mide las piezas nuevas (antes caían en 400×200)
ctx = YH.contexto(T)
for g in (m4["golpes"][1], m5["golpes"][2], m6["golpes"][3], {"tipo": "etapas", "hoy": "Juicio"}, {"tipo": "termino", "texto": "CICIG", "sigla": ["Comisión", "Internacional", "Contra", "Impunidad"]}):
    w, h, _ = YH.medida(ctx, g, {}, 1150, [])
    assert (w, h) != (400, 200), g

shutil.rmtree(tmp, ignore_errors=True)
print("16:9 con oficio: CSS de cada pieza, entradas que alternan, superficie y carpeta por acto, miniatura con three.js, sonidos, Portada A (YT26) y digesto · ok")
