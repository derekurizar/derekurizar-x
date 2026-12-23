#!/usr/bin/env python3
"""Copia el código común (scripts/workflow_comun.js) en cada workflow, entre «// <comun>» y «// </comun>».

El sandbox de Workflow no importa módulos: agentRol, conReparacion, avisar, la verificación mecánica
(FORMA_ITEM, cierreVer, conMecanico) y el rechequeo viven una sola vez en workflow_comun.js y este script los
replica en hilo.js, dato.js, investigacion.js, video.js, historia.js, explica.js, youtube.js, plano.js, video3d.js, express.js y encargo3d.js. check_workflows.py (W9) falla si una copia difiere de la fuente.

Solo núcleo (m594): los workflows de SOLO_NUCLEO (video3d.js, express.js) no verifican cifras con verificacion.py ni
rechequean, así que reciben el bloque SIN lo que workflow_comun.js marca entre «// <verificacion>» y «// </verificacion>»
(FORMA_ITEM, cierreVer, conMecanico, rechequear) y no necesitan un esquema `S.rechequeo` de relleno. Los demás reciben el
bloque entero (sin las líneas de los marcadores): `bloque_de(workflow)` dice cuál le toca a cada uno.

Uso:
  python3 scripts/armar_workflows.py            reescribe los bloques de los workflows
  python3 scripts/armar_workflows.py --check    solo comprueba (exit 1 si alguno difiere)
Salida: 0 ok · 1 difiere o falta el marcador · 2 uso incorrecto
"""
import argparse
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FUENTE = os.path.join(RAIZ, "scripts", "workflow_comun.js")
WORKFLOWS = ["hilo.js", "dato.js", "investigacion.js", "video.js", "historia.js", "explica.js", "youtube.js", "plano.js", "video3d.js", "express.js", "express_historia.js", "encargo3d.js"]
INI, FIN = "// <comun>", "// </comun>"
SOLO_NUCLEO = ("video3d.js", "express.js", "express_historia.js", "encargo3d.js")   # m594: sin la verificación mecánica ni el rechequeo, que no usan
VER_INI, VER_FIN = "// <verificacion>", "// </verificacion>"
NOTA_NUCLEO = "// Solo núcleo (armar_workflows.SOLO_NUCLEO): sin la verificación mecánica ni el rechequeo. Requiere antes del bloque: `A` (args) y `meta`.\n"


def bloque_fuente(nucleo=False):
    """El bloque que se copia. Entero: workflow_comun.js sin las líneas de los marcadores de verificación. Solo núcleo:
    sin lo que va entre esos marcadores, y con una nota en su lugar la primera vez."""
    with open(FUENTE, encoding="utf-8") as fh:
        lineas = fh.read().rstrip("\n").split("\n")
    out, dentro, nota = [], False, False
    for l in lineas:
        if l.startswith(VER_INI):
            if dentro:
                raise ValueError("workflow_comun.js: «%s» anidado" % VER_INI)
            dentro = True
            if nucleo and not nota:
                out.append(NOTA_NUCLEO.rstrip("\n"))
                nota = True
            continue
        if l.startswith(VER_FIN):
            if not dentro:
                raise ValueError("workflow_comun.js: «%s» sin abrir" % VER_FIN)
            dentro = False
            continue
        if not (nucleo and dentro):
            out.append(l)
    if dentro:
        raise ValueError("workflow_comun.js: «%s» sin cerrar" % VER_INI)
    return "\n".join(out) + "\n"


def bloque_de(workflow):
    """El bloque común que le toca a ese workflow: solo el núcleo si está en SOLO_NUCLEO; si no, entero."""
    return bloque_fuente(os.path.basename(workflow) in SOLO_NUCLEO)


def partes(texto):
    """(antes, bloque, después) o None si faltan los marcadores."""
    import re
    ma = re.search(r"^" + re.escape(INI) + r"(?: .*)?$", texto, re.M)
    mb = re.search(r"^" + re.escape(FIN) + r"\s*$", texto, re.M)
    if not ma or not mb or mb.start() < ma.end():
        return None
    a_fin = ma.end() + 1
    return texto[:a_fin], texto[a_fin:mb.start()], texto[mb.start():]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="solo comprueba")
    a = ap.parse_args()
    fallos = 0
    for w in WORKFLOWS:
        src = bloque_de(w)
        ruta = os.path.join(RAIZ, ".claude", "workflows", w)
        with open(ruta, encoding="utf-8") as fh:
            t = fh.read()
        p = partes(t)
        if not p:
            print("FALLA %s: faltan los marcadores %s … %s" % (w, INI, FIN))
            fallos += 1
            continue
        if p[1] == src:
            print("OK     %s" % w)
            continue
        if a.check:
            print("FALLA %s: el bloque común difiere de scripts/workflow_comun.js (corre python3 scripts/armar_workflows.py)" % w)
            fallos += 1
            continue
        with open(ruta, "w", encoding="utf-8") as fh:
            fh.write(p[0] + src + p[2])
        print("ESCRITO %s" % w)
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main())
