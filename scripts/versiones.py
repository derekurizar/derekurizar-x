#!/usr/bin/env python3
"""versiones.py — las versiones fijadas de lo que el render trae de fuera, en UN solo sitio.

Lo importan scripts/mesa.py (la mesa de archivo: vertical y 16:9) y scripts/maqueta3d.py (la maqueta 3D); scripts/doctor.sh
lo lee con `python3 scripts/versiones.py`. Solo `os` (y `hashlib`, de la biblioteca estándar): no importa nada del
proyecto, así nadie carga un módulo grande (ni cierra un ciclo de imports) por una constante.

  HF_VERSION     HyperFrames, por npx (`HF` es el comando ya armado). Pide Node >= NODE_MIN.
  orden_hf(cmd)  m582: el mismo comando con `npx --yes hyperframes@<versión>` cambiado por el binario que npx ya tiene
                 instalado en su caché (lo que npx tarda en resolverlo, ≈ 0.7–2 s, en cada llamada); si no está ahí, o
                 con HF_POR_NPX=1, el comando queda como estaba y npx lo instala y lo corre como siempre
  GSAP_JS        GSAP vendorizado en design/vendor/: los proyectos lo copian a assets/ (el render no llama a la red)
  THREE_DIR      three.js vendorizado en design/vendor/ (la maqueta 3D)

Cambiar una versión es cambiarla AQUÍ (y, para GSAP y three, traer el archivo nuevo a design/vendor/).

Uso: versiones.py [hf|gsap|three|node]   imprime una versión (sin argumento, todas)
Exit 0 ok · 2 uso incorrecto.
"""
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VENDOR = os.path.join(RAIZ, "design", "vendor")

HF_VERSION = "0.9.28"
HF = ["npx", "--yes", "hyperframes@" + HF_VERSION]
NODE_MIN = 22            # lo que pide HyperFrames: sin él la mesa de archivo no dibuja ni renderiza
_DIRECTO = {}            # el binario ya resuelto (una vez por proceso)


def hf_directo():
    """m582 · el binario de HyperFrames que `npx --yes hyperframes@<versión>` correría, SIN pasar por npx → [ruta] o None.
    npx guarda cada paquete en <caché de npm>/_npx/<los 16 primeros hex del sha512 de «hyperframes@<versión>»>/: se toma de
    ahí solo si esa carpeta tiene ESA versión y su binario se puede ejecutar. Si no (nunca se instaló, otra caché, otro
    npm) o con HF_POR_NPX=1 → None, y el que llama usa `HF` (npx) como siempre. La versión sigue saliendo solo de HF_VERSION."""
    if "v" not in _DIRECTO:
        _DIRECTO["v"] = None
        if not os.environ.get("HF_POR_NPX"):
            import hashlib
            cache = os.environ.get("npm_config_cache") or os.path.join(os.path.expanduser("~"), ".npm")
            base = os.path.join(cache, "_npx", hashlib.sha512(HF[-1].encode("utf-8")).hexdigest()[:16], "node_modules")
            binario = os.path.join(base, ".bin", "hyperframes")
            try:
                with open(os.path.join(base, "hyperframes", "package.json"), encoding="utf-8") as f:
                    paquete = "".join(f.read().split())
            except OSError:
                paquete = ""
            if '"version":"%s"' % HF_VERSION in paquete and os.path.isfile(binario) and os.access(binario, os.X_OK):
                _DIRECTO["v"] = [binario]
    return _DIRECTO["v"]


def orden_hf(cmd):
    """Un comando que empieza por `HF` (npx --yes hyperframes@<versión> …) → el mismo con el binario ya resuelto delante
    (hf_directo); cualquier otro comando, o si el binario no está en la caché de npx, tal cual."""
    cmd = list(cmd)
    directo = hf_directo()
    return directo + cmd[len(HF):] if directo and cmd[:len(HF)] == HF else cmd


GSAP_VERSION = "3.15.0"
GSAP_JS = os.path.join(VENDOR, "gsap-%s.min.js" % GSAP_VERSION)

THREE_VERSION = "0.187.0"
THREE_DIR = os.path.join(VENDOR, "three-%s" % THREE_VERSION)

VERSIONES = {"hf": HF_VERSION, "gsap": GSAP_VERSION, "three": THREE_VERSION, "node": str(NODE_MIN)}

if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cual", nargs="?", choices=sorted(VERSIONES), help="la versión que se imprime (sin argumento, todas)")
    a = ap.parse_args()
    if a.cual:
        print(VERSIONES[a.cual])
    else:
        for k, v in VERSIONES.items():
            print("%s %s" % (k, v))
    sys.exit(0)
