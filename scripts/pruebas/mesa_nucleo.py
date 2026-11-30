#!/usr/bin/env python3
"""El núcleo que comparten la mesa de archivo y /youtube-long (scripts/mesa_nucleo.py, m216): la mesa ya no importa a
youtube ni youtube a la mesa. Sin render, sin red y sin tocar ningún TRABAJO. Exit 0 ok · 1 falla (con el detalle).

  imports     por AST, en cualquier nivel (también dentro de una función): mesa.py y mesa_nucleo.py no importan `youtube`,
              `youtube_hf` ni `historia`; mesa_nucleo.py tampoco importa `mesa`; youtube.py no importa `mesa`; y mezcla.py
              (la mezcla de audio que usan el 16:9, el vertical y /video-3d) no importa ninguno de ellos
  limpio      en un proceso limpio, `import mesa_nucleo` no carga youtube, youtube_hf, historia ni mesa, e `import mesa`
              no carga youtube, youtube_hf ni historia; y siguen sin cargarse después de USAR el núcleo desde la mesa
              (tramos de voz, elenco, hechos y respaldo de una serie fabricada en un temporal)
  reexporta   youtube.py, historia.py y mesa.py reexportan con el mismo nombre LA MISMA función (`youtube.segmentos is
              mesa_nucleo.segmentos`, `youtube.pista_final is mezcla.pista_final`); `youtube.aviso_datos` y
              `mesa.aviso_datos` conservan cada una su firma

Uso: python3 scripts/pruebas/mesa_nucleo.py [imports|limpio|reexporta …]
"""
import ast
import inspect
import os
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCRIPTS = os.path.join(RAIZ, "scripts")

# archivo → módulos que no puede importar en ningún nivel
PROHIBIDOS = {"mesa_nucleo.py": ("youtube", "youtube_hf", "historia", "mesa", "video_hf"),
              "mezcla.py": ("youtube", "youtube_hf", "historia", "mesa", "video_hf", "video3d"),
              "mesa.py": ("youtube", "youtube_hf", "historia"),
              "youtube.py": ("mesa",)}
# módulo → lo que reexporta (el mismo objeto), del núcleo y de la mezcla
DE_MEZCLA = ("pistas_paleta", "musica_por_capitulo", "mezclar_voz", "pista_final")
REEXPORTA = {"youtube": ("DATOS_ILEGIBLES", "es_nombre", "hechos_serie", "fotos_serie", "valores_de", "elenco_serie", "nombradas",
                         "SEGMENTO_OBJETIVO_S", "SEGMENTO_MIN_S", "CLAUSULA_MIN_S", "CLAUSULA", "TRAS_NO_PARTIR", "NO_ABRE",
                         "RE_FIN_ORACION", "FOTO_ID", "foto_id", "segmentos", "claves_visuales"),
             "historia": ("INSTITUCION", "es_persona", "claves_personaje", "retrato_de_personaje"),
             "mesa": ("DATOS_ILEGIBLES", "_AVISADOS", "avisar", "aviso_datos", "segmentos")}


def importados(ruta):
    """[(línea, módulo)] de todo lo que un archivo importa, en cualquier nivel, también por nombre (`__import__("x")`,
    `importlib.import_module("x")`)."""
    out = []
    for n in ast.walk(ast.parse(open(ruta, encoding="utf-8").read(), ruta)):
        if isinstance(n, ast.Import):
            out += [(n.lineno, a.name.split(".")[0]) for a in n.names]
        elif isinstance(n, ast.ImportFrom) and n.module and not n.level:
            out.append((n.lineno, n.module.split(".")[0]))
        elif isinstance(n, ast.Call) and n.args and isinstance(n.args[0], ast.Constant) and isinstance(n.args[0].value, str):
            f = n.func
            if (isinstance(f, ast.Name) and f.id == "__import__") or (isinstance(f, ast.Attribute) and f.attr == "import_module"):
                out.append((n.lineno, n.args[0].value.split(".")[0]))
    return out


def p_imports():
    f = []
    for nombre, prohibidos in sorted(PROHIBIDOS.items()):
        for linea, mod in importados(os.path.join(SCRIPTS, nombre)):
            if mod in prohibidos:
                f.append("imports · scripts/%s:%d importa `%s`: lo común va en scripts/mesa_nucleo.py" % (nombre, linea, mod))
    return f


CODIGO_LIMPIO = r"""
import json, os, sys, tempfile
sys.path.insert(0, %r)
F = []
def cargados(*mods):
    return [m for m in mods if m in sys.modules]
import mesa_nucleo as NU
x = cargados("youtube", "youtube_hf", "historia", "mesa", "video_hf")
if x:
    F.append("`import mesa_nucleo` cargó %%s" %% ", ".join(x))
import mesa as MS
x = cargados("youtube", "youtube_hf", "historia", "video_hf")
if x:
    F.append("`import mesa` cargó %%s" %% ", ".join(x))
import mezcla
x = cargados("youtube", "youtube_hf", "historia", "video_hf", "video3d")
if x:
    F.append("`import mezcla` cargó %%s" %% ", ".join(x))
# usar el núcleo desde la mesa: una serie fabricada (rutas absolutas: os.path.join(RAIZ, absoluta) = absoluta)
t = tempfile.mkdtemp(prefix="mesa_nucleo_")
def escribir(rel, obj):
    p = os.path.join(t, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False)
escribir("encuadre.json", {"personajes": [{"nombre": "Ana Lucía Ruiz", "alias": ["Ruiz", "la jueza"], "cargo": "jueza"},
                                          {"nombre": "Ministerio Público"}, {"nombre": "CICIG"}]})
escribir("fotos/ori-f01.json", {"id": "ori-f01", "archivo": "fotos/ori-f01.jpg", "retrato_de": "Ana Lucía Ruiz", "focos": [{"x": 0.5, "y": 0.4}]})
escribir("fotos/ori-f02.json", {"id": "ori-f02", "archivo": "fotos/ori-f02.jpg", "retrato_de": "Pedro Gómez"})
escribir("historia.json", {"hechos": [{"id": "h1", "texto": "uno"}]})
Y = {"base": t, "partes": [{"n": 1, "trabajo": t}]}
el = NU.elenco_serie(Y)
if [p["nombre"] for p in el] != ["Ana Lucía Ruiz", "Pedro Gómez"] or el[0]["foto"] != "fotos/ori-f01.jpg" or el[0]["corto"] != "Ruiz" \
        or el[0]["claves"] != ["ana lucia ruiz", "ruiz"] or el[0]["foco"] != {"x": 0.5, "y": 0.4}:
    F.append("elenco_serie no da el elenco esperado: %%r" %% (el,))
if NU.hechos_serie(Y) != {"h1": {"id": "h1", "texto": "uno"}} or NU.hechos_serie({"base": None}) != {}:
    F.append("hechos_serie no lee los hechos de la base")
malas = []
if NU.valores_de(Y, malas) != [] or len(malas) != 1 or not isinstance(malas[0][1], OSError):   # sin video.json: queda dicho
    F.append("valores_de no devuelve la parte que no pudo leer: %%r" %% (malas,))
S = {"dur": 8.0, "palabras": [{"text": w, "start": round(i * 0.9, 3), "end": round(i * 0.9 + 0.7, 3)} for i, w in enumerate(
    "La jueza Ruiz firmó. Después vino el Ministerio Público.".split())]}
sg = MS.segmentos(S)
if [x["texto"] for x in sg] != ["La jueza Ruiz firmó.", "Después vino el Ministerio Público."] or sg[0]["t"] != 0.0 or sg[1]["hasta"] != 8.0:
    F.append("segmentos no parte por oraciones: %%r" %% (sg,))
if NU.nombradas(S, el) != {0: [1.8]}:
    F.append("nombradas no encuentra a la persona en la voz: %%r" %% (NU.nombradas(S, el),))
if NU.foto_id("x/fotos/ori-f01.jpg") != "ori-f01" or NU.foto_id("x/portada.jpg") is not None:
    F.append("foto_id no saca el id de la foto")
avisos = []
import contextlib, io
with contextlib.redirect_stderr(io.StringIO()) as err:
    MS.aviso_datos(avisos, "YT16", "prueba", ValueError("x"))
    MS.aviso_datos(avisos, "YT16", "prueba", ValueError("x"))
if avisos != ["YT16 sin datos: prueba (ValueError: x)"] or err.getvalue().count("AVISO YT16 sin datos") != 1:
    F.append("aviso_datos no avisa una sola vez: %%r · %%r" %% (avisos, err.getvalue()))
x = cargados("youtube", "youtube_hf", "historia", "video_hf")
if x:
    F.append("usar el núcleo desde la mesa cargó %%s" %% ", ".join(x))
import shutil
shutil.rmtree(t, ignore_errors=True)
print("\n".join(F))
sys.exit(1 if F else 0)
"""


def p_limpio():
    r = subprocess.run([sys.executable, "-c", CODIGO_LIMPIO % SCRIPTS], cwd=RAIZ, capture_output=True, text=True)
    if r.returncode == 0:
        return []
    return ["limpio · %s" % x for x in ((r.stdout.strip() or r.stderr.strip()[-800:]).splitlines() or ["exit %s" % r.returncode])]


def p_reexporta():
    sys.path.insert(0, SCRIPTS)
    import mesa_nucleo as NU
    import mezcla as MZ
    import importlib
    f = []
    for mod, nombres in sorted(REEXPORTA.items()):
        M = importlib.import_module(mod)
        for n in nombres:
            if not hasattr(NU, n):
                f.append("reexporta · mesa_nucleo no tiene `%s`" % n)
            elif getattr(M, n, None) is not getattr(NU, n):
                f.append("reexporta · %s.%s no es mesa_nucleo.%s (tiene que ser el mismo objeto, no una copia)" % (mod, n, n))
    for n in DE_MEZCLA:
        if getattr(sys.modules["youtube"], n, None) is not getattr(MZ, n, 0):
            f.append("reexporta · youtube.%s no es mezcla.%s" % (n, n))
    YT, MS = sys.modules["youtube"], sys.modules["mesa"]
    if list(inspect.signature(YT.aviso_datos).parameters) != ["gate", "que", "ex"]:
        f.append("reexporta · youtube.aviso_datos cambió de firma: %s" % inspect.signature(YT.aviso_datos))
    if list(inspect.signature(MS.aviso_datos).parameters) != ["avisos", "gate", "que", "ex"]:
        f.append("reexporta · mesa.aviso_datos cambió de firma: %s" % inspect.signature(MS.aviso_datos))
    if list(inspect.signature(NU.segmentos).parameters) != ["S", "cambio", "minimo"]:
        f.append("reexporta · segmentos cambió de firma: %s" % inspect.signature(NU.segmentos))
    return f


PRUEBAS = {"imports": p_imports, "limpio": p_limpio, "reexporta": p_reexporta}


def main():
    args = sys.argv[1:]
    if any(x not in PRUEBAS for x in args):
        print(__doc__)
        return 2
    fallas = []
    for nombre in (args or list(PRUEBAS)):
        f = PRUEBAS[nombre]()
        print("%-6s %s" % ("FALLA" if f else "ok", nombre))
        fallas += f
    for x in fallas:
        print("FALLA " + x)
    print("mesa_nucleo: %d falla(s)" % len(fallas))
    return 1 if fallas else 0


if __name__ == "__main__":
    sys.exit(main())
