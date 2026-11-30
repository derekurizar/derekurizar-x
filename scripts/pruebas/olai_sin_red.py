#!/usr/bin/env python3
"""Regla 4 (cero dependencias externas en lo que se renderiza) sobre lo que dibuja HyperFrames: ningún `font-family` de
la mesa de archivo, del 16:9 ni de la maqueta 3D nombra una fuente que no esté en design/fonts/. HyperFrames sustituye las
fuentes de sistema por las suyas («Georgia» → EB Garamond) y, si no las tiene, las baja de Google Fonts: 19 renders de la
mesa lo hicieron por un `Georgia` de respaldo (ola I, 2026-11-30). Sin render. Exit 0 ok · 1 falla."""
import glob
import os
import re
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import mesa as MS  # noqa: E402

PROPIAS = {"archivo", "jetbrains mono", "instrument serif"}                      # design/fonts/
GENERICAS = {"serif", "sans-serif", "monospace", "inherit", "initial", "unset", "system-ui", "cursive", "fantasy"}
FUENTES = (["scripts/mesa.py", "scripts/video_hf.py", "scripts/youtube_hf.py", "scripts/maqueta3d.py", "scripts/mesa_modulo.py"]
           + sorted(glob.glob(os.path.join(RAIZ, "video", "maqueta", "*.css")) + glob.glob(os.path.join(RAIZ, "video", "maqueta", "*.js"))
                    + glob.glob(os.path.join(RAIZ, "video", "maqueta", "*", "*.js")) + glob.glob(os.path.join(RAIZ, "video", "mesa", "**", "*.js"), recursive=True)
                    + glob.glob(os.path.join(RAIZ, "video", "mesa", "**", "*.css"), recursive=True)))
RE_FAMILIA = re.compile(r"font-family\s*:\s*([^;}{\n]+)|\bfont\s*:\s*[^;}{\n]*?\d+px(?:/[\d.]+)?\s+([^;}{\n]+)")
F = []
vistos = 0
for ruta in FUENTES:
    p = ruta if os.path.isabs(ruta) else os.path.join(RAIZ, ruta)
    if not os.path.isfile(p) or "/three/" in p or p.endswith(".min.js"):
        continue
    for n, linea in enumerate(open(p, encoding="utf-8", errors="ignore"), 1):
        for m in RE_FAMILIA.finditer(linea):
            valor = (m.group(1) or m.group(2) or "").split("!")[0]
            if "var(" in valor or "${" in valor or "%s" in valor or "+" in valor:
                continue   # sale de una variable o se arma en código: lo decide quien la define
            for fam in valor.split(","):
                fam = fam.strip().strip("'\"\\ ").strip("'\"").lower()
                if not fam or not re.fullmatch(r"[a-z][a-z0-9 -]*", fam):
                    continue
                vistos += 1
                if fam not in PROPIAS and fam not in GENERICAS:
                    F.append("%s:%d usa la familia «%s»: HyperFrames la sustituye o la baja de la red; van solo Archivo, JetBrains Mono e "
                             "Instrument Serif (design/fonts/) con respaldo genérico" % (os.path.relpath(p, RAIZ), n, fam))
if vistos < 20:
    F.append("la prueba leyó solo %d familias: el patrón dejó de encontrar los `font-family`" % vistos)
# el aviso del render: reconoce la descarga en el registro
with tempfile.NamedTemporaryFile("w", suffix=".log", delete=False) as fh:
    fh.write('[INFO] [Compiler] Fetched 7 font face(s) for "EB Garamond" from Google Fonts (cached to ~/.cache)\n')
if MS.descargas_del_render(fh.name) != ["EB Garamond"]:
    F.append("descargas_del_render no reconoce la descarga de una fuente en el registro del render")
os.remove(fh.name)
for x in F:
    print("FALLA", x)
print("[ola I · lo que renderiza HyperFrames no toca la red] %s (%d familias leídas)" % ("ok" if not F else "%d fallas" % len(F), vistos))
sys.exit(1 if F else 0)
