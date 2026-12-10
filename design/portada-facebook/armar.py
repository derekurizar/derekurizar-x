#!/usr/bin/env python3
"""Portada de Facebook en 3D: la maqueta de Guatemala con miniaturas de lo contado y las redes.

Lee el set `design/sets3d/guatemala` y la paleta Noche de `design/tokens.json`, escribe `datos.js` (lo único que
lee `portada.html`) y, con --render, saca con Chrome sin cabeza:

  portada.png            1640×624 (la que se sube a Facebook; con --estilo color, portada-color.png y así cada vista)
  portada@2x.png         3280×1248
  vista_movil.png        el centro que muestra el teléfono (≈ 1110×624)
  vista_escritorio.png   la portada con el círculo de la foto de perfil encima, abajo a la izquierda

Dos estilos: noche (la maqueta oscura de los videos) y color (la maqueta de día: mar azul, tierra verde y ocre por
altura, sobre azul hondo; colores del estilo «diorama» de design/sets3d/estilos.json).

Uso: python3 design/portada-facebook/armar.py [--paleta obsidiana] [--estilo noche|color|ambos] [--render]
"""
import argparse
import http.server
import json
import os
import shutil
import socketserver
import subprocess
import sys
import threading

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
SET = os.path.join(RAIZ, "design", "sets3d", "guatemala")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

REDES = [  # el mismo orden y los mismos handles que scripts/video.py → REDES
    {"red": "tiktok", "nombre": "TikTok", "handle": "@derekurizargt"},
    {"red": "instagram", "nombre": "Instagram", "handle": "@derekurizargt"},
    {"red": "facebook", "nombre": "Facebook", "handle": "Derek Urizar"},
]


def leer(nombre):
    with open(os.path.join(SET, nombre), encoding="utf-8") as f:
        return json.load(f)


def redondear(anillo, paso=1):
    return [[round(p[0], 4), round(p[1], 4)] for p in anillo[::paso]]


def hexa(c):
    return [int(c[i:i + 2], 16) for i in (1, 3, 5)]


def mezclar(a, b, t):
    return "#%02X%02X%02X" % tuple(round(x + (y - x) * t) for x, y in zip(hexa(a), hexa(b)))


def vivos(pal, noche):
    """La paleta de la opción a color: del estilo diorama (tierra, mar, canto) y de color (verde, amarillo, rojo)."""
    est = {e["id"]: e["colores"] for e in json.load(open(os.path.join(RAIZ, "design", "sets3d", "estilos.json"), encoding="utf-8"))["estilos"]}
    d, c = est["diorama"], est["color"]
    return {"fondo": mezclar(d["mar_hondo"], d["canto_zocalo"], .55), "fondo2": mezclar(d["mar_hondo"], d["canto_zocalo"], .82),
            "acento": pal["acento"], "acento2": pal["serie"][3], "texto": noche["texto"], "tinta": noche["tinta_sobre_acento"],
            "gris": d["canto"], "mar": d["mar"], "mar_hondo": d["mar_hondo"], "baja": d["tierra_baja"], "media": d["tierra_media"],
            "alta": d["tierra_alta"], "fuera": d["fuera"], "ruta": d["ruta"], "luz": d["luz"], "ambiente": d["ambiente"],
            "blanco": d["secundario"], "verde": c["bien"], "amarillo": c["medio"], "rojo": c["mal"],
            "selva": mezclar(d["tierra_baja"], d["canto_zocalo"], .5), "piedra": mezclar(d["canto"], d["secundario"], .35),
            "oscuro": d["canto_zocalo"]}


def datos(paleta):
    tokens = json.load(open(os.path.join(RAIZ, "design", "tokens.json"), encoding="utf-8"))
    noche = tokens["noche"]
    pal = noche["paletas"][paleta]
    rel = leer("relieve.json")
    fallas = leer("fallas.json")
    lugares = leer("lugares.json")["lugares"]
    motagua = [redondear(t["puntos"]) for t in fallas["trazos"] if t["nombre"] in ("Motagua Fault", "Western Motagua Fault")]
    rutas = [redondear(l, 2) for c in leer("carreteras.json")["carreteras"] if c["ref"] in ("CA-1", "CA-9", "CA-2", "CA-13")
             for l in c["lineas"]]
    lagos = [redondear(a) for l in leer("lagos.json")["lagos"] if l["id"] in ("izabal", "atitlan", "peten-itza", "amatitlan")
             for a in l["anillos"]]
    def lugar(i):
        p = lugares[i]
        return [p["lon"], p["lat"]]
    return {
        "vivos": vivos(pal, noche),
        "colores": {"fondo": pal["fondo"], "fondo2": pal["fondo_golpe"], "acento": pal["acento"], "acento2": pal["serie"][3],
                    "texto": noche["texto"], "gris": pal["serie"][2], "tinta": noche["tinta_sobre_acento"]},
        "relieve": {k: rel[k] for k in ("ancho", "alto", "caja", "desfase_m", "proyeccion")},
        "frontera": [redondear(a) for a in leer("frontera.json")["anillos"]],
        "departamentos": [{"id": d["id"], "anillos": [redondear(a) for a in d["anillos"]]}
                          for d in leer("divisiones.json")["departamentos"]],
        "lagos": lagos, "motagua": motagua, "rutas": rutas,
        "lugares": {i: lugar(i) for i in ("guatemala", "antigua-guatemala", "sumpango", "joyabaj", "flores", "puerto-san-jose",
                                          "zacapa", "puerto-barrios", "livingston", "coban")},
        "redes": REDES,
    }


class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def sacar(url, salida, ancho, alto, escala):
    args = [CHROME, "--headless=new", "--hide-scrollbars", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
            "--window-size=%d,%d" % (ancho, alto), "--force-device-scale-factor=%s" % escala,
            "--virtual-time-budget=20000", "--screenshot=%s" % salida, url]
    p = subprocess.run(args, capture_output=True, text=True, timeout=180)
    if not os.path.exists(salida):
        sys.stderr.write(p.stderr[-2000:])
        raise SystemExit("FALLA: Chrome no escribió %s" % salida)


def render(estilo):
    sufijo = "" if estilo == "noche" else "-" + estilo
    os.chdir(RAIZ)
    srv = socketserver.TCPServer(("127.0.0.1", 0), Silencioso)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/design/portada-facebook/portada.html?estilo=%s" % (srv.server_address[1], estilo)
    try:
        sacar(base, os.path.join(AQUI, "portada%s@2x.png" % sufijo), 1640, 624, 2)
        sacar(base + "&vista=escritorio", os.path.join(AQUI, "vista_escritorio%s.png" % sufijo), 1640, 624, 1)
    finally:
        srv.shutdown()
    sips = shutil.which("sips")
    dos = os.path.join(AQUI, "portada%s@2x.png" % sufijo)
    uno = os.path.join(AQUI, "portada%s.png" % sufijo)
    subprocess.run([sips, "-z", "624", "1640", dos, "--out", uno], capture_output=True, check=True)
    movil = os.path.join(AQUI, "vista_movil%s.png" % sufijo)
    # el teléfono muestra 16:9 de alto completo: 624 × 16/9 ≈ 1110 px al centro
    subprocess.run([sips, "-c", "624", "1110", uno, "--out", movil], capture_output=True, check=True)
    for f in (uno, dos, movil, os.path.join(AQUI, "vista_escritorio%s.png" % sufijo)):
        print("ok", os.path.relpath(f, RAIZ))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--paleta", default="obsidiana", help="una paleta Noche de design/tokens.json")
    ap.add_argument("--estilo", default="ambos", choices=["noche", "color", "ambos"], help="qué opción renderizar")
    ap.add_argument("--render", action="store_true", help="también saca los PNG con Chrome")
    a = ap.parse_args()
    d = datos(a.paleta)
    with open(os.path.join(AQUI, "datos.js"), "w", encoding="utf-8") as f:
        f.write("// generado por armar.py: no editar a mano\nexport const DATOS = %s;\n" % json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    print("ok design/portada-facebook/datos.js")
    if a.render:
        if not os.path.exists(CHROME):
            print("FALLA: no encuentro Google Chrome"); return 1
        for e in (["noche", "color"] if a.estilo == "ambos" else [a.estilo]):
            render(e)
    return 0


if __name__ == "__main__":
    sys.exit(main())
