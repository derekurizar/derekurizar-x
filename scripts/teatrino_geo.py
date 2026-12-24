#!/usr/bin/env python3
"""teatrino_geo.py — la geometría del teatrino en datos: dónde cae en pantalla el objeto, sus anclas y lo que cuelga
de ellas, en una pose y con un giro dados.

Es la misma cuenta que hace el motor (video/teatrino/motor.js: ponCamara y aPantalla) escrita en Python, para que los
gates midan datos y no píxeles: TT3 (el cuadro 0 a sangre), TT7 (papeles e instrumentos en la zona segura, el aro
cuando el objeto queda diminuto) y TT9 (el bucle). El banco de pruebas (scripts/teatrino_objeto.py check) compara esta
cuenta con lo que el motor dibuja de verdad: si dejan de coincidir, falla ahí.

Uso:
  teatrino_geo.py OBJETO [--pose P] [--giro GRADOS] [--formato 9:16|4:5]    imprime el centro, el radio y las anclas en px

Salidas: 0 bien · 1 falla · 2 uso incorrecto.
"""
import argparse, json, math, os, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
CATALOGO = os.path.join(RAIZ, "design", "teatrino", "catalogo.json")
FOV = 30.0                      # el de motor.js
MEDIO = math.tan(math.radians(FOV) / 2)


def _mul(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(3)) for j in range(3)] for i in range(3)]


def _vec(M, v):
    return [sum(M[i][k] * v[k] for k in range(3)) for i in range(3)]


def _dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def _cruz(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def _uni(a):
    n = math.sqrt(_dot(a, a)) or 1.0
    return [x / n for x in a]


def matriz_objeto(rotacion, giro):
    """La rotación del objeto: su reposo (Euler XYZ de la ficha, radianes) más el giro (grados) sobre su eje vertical."""
    rx, ry, rz = (list(rotacion or []) + [0, 0, 0])[:3]
    ry += math.radians(giro)
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]]
    Y = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]
    Zm = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]
    return _mul(_mul(X, Y), Zm)


def _base(ojo, a):
    z = _uni([o - t for o, t in zip(ojo, a)])
    x = _uni(_cruz([0.0, 1.0, 0.0], z))
    return x, _cruz(z, x), z


def camara(pose, R, zona):
    """La cámara de una pose: (posición, eje x, eje y, eje z)."""
    az, el, dist = math.radians(pose.get("az") or 0), math.radians(pose.get("el") or 0), float(pose["dist"])
    ojo = [dist * math.sin(az) * math.cos(el), dist * math.sin(el), dist * math.cos(az) * math.cos(el)]
    mira = _vec(R, list(pose.get("mira") or [0, 0, 0]))
    x, y, z = _base(ojo, mira)
    alto = 2 * math.sqrt(sum((o - m) ** 2 for o, m in zip(ojo, mira))) * MEDIO
    ex, ey = pose.get("encuadre") or [0, 0]
    mira = [m - ex * alto * zona["W"] / zona["H"] * a - ey * alto * b for m, a, b in zip(mira, x, y)]
    x, y, z = _base(ojo, mira)
    g = math.radians(pose.get("giro") or 0)
    x2 = [math.cos(g) * a + math.sin(g) * b for a, b in zip(x, y)]
    y2 = [-math.sin(g) * a + math.cos(g) * b for a, b in zip(x, y)]
    return ojo, x2, y2, z


def a_pantalla(p, cam, zona):
    """Un punto del mundo en píxeles del cuadro, o None si queda detrás de la cámara."""
    ojo, x, y, z = cam
    v = [a - b for a, b in zip(p, ojo)]
    hondo = -_dot(v, z)
    if hondo <= 1e-6:
        return None
    nx, ny = _dot(v, x) / hondo / (MEDIO * zona["W"] / zona["H"]), _dot(v, y) / hondo / MEDIO
    return [(nx + 1) / 2 * zona["W"], (1 - ny) / 2 * zona["H"] - (zona["H"] / 2 - zona["centro_y"])]


def escena(ficha, pose, giro, zona, referencia="heroe"):
    """El objeto en una pose (su nombre en la ficha) con un giro acumulado (grados): el centro y las anclas en px, el
    radio en px y el zoom (cuánto más grande se ve que en la pose de referencia del mundo)."""
    P = ficha["poses"][pose]
    R = matriz_objeto(ficha.get("rotacion"), giro)
    cam = camara(P, R, zona)
    ref = ficha["poses"].get(referencia) or P
    return {"centro": a_pantalla([0.0, 0.0, 0.0], cam, zona),
            "radio": float(ficha.get("radio") or 1.0) / (float(P["dist"]) * MEDIO) * zona["H"] / 2,
            "zoom": float(ref["dist"]) / float(P["dist"]),
            "anclas": {k: a_pantalla(_vec(R, list(v)), cam, zona) for k, v in (ficha.get("anclas") or {}).items()}}


def caja(fichas, que, clase, E, zona):
    """La caja en px [x0, y0, x1, y1] de un papel o un instrumento puesto en la escena E (None si no se puede medir o no
    depende del objeto: casillas y sello se acomodan solos dentro de la zona)."""
    f, tipo = fichas.get(que.get("tipo")) or {}, que.get("tipo")
    k = min(1.6, max(0.7, E["zoom"]))
    if clase == "papel" and f.get("caja"):
        a = E["anclas"].get(que.get("ancla", "centro"))
        if not a:
            return None
        c, z = f["caja"], E["zoom"]
        hilo = float(que.get("hilo") or c.get("cuelga") or 0) * z
        return [a[0] - c["ancho"] * z / 2 - 14, a[1], a[0] + c["ancho"] * z / 2 + 14, a[1] + hilo + c["alto"] * z]
    if tipo == "regla":
        a, b = E["anclas"].get(que.get("de")), E["anclas"].get(que.get("a"))
        if not a or not b:
            return None
        sep, texto = float(que.get("separa") or 34) * k, 18 + 20 * len(str(que.get("texto") or ""))
        xs, ys = [a[0], b[0], max(a[0], b[0]) + (texto if que.get("texto") else 0)], [a[1], b[1]]
        return [min(xs), min(ys), max(xs), max(ys) + sep + 26 * k + 6]
    if tipo == "aro":
        r = max(46.0, E["radio"] + float(que.get("margen") or 18))
        largo = 96 + 14 + 15.5 * len(str(que.get("texto") or ""))
        izq = (que.get("lado") or "izq") == "izq"
        c = E["centro"]
        return [c[0] - r - (largo if izq else 0), c[1] - r, c[0] + r + (0 if izq else largo), c[1] + r + 12]
    return None


def fuera(c, zona, alto_titular=0.0):
    """Por dónde se sale una caja de la zona segura: lista de lados (vacía si cabe). Arriba, el límite es el pie del
    titular (alto_titular = cuánto baja desde tit_y) o, sin titular, el borde seguro."""
    if not c:
        return []
    arriba = (zona["tit_y"] + alto_titular) if alto_titular else max(zona.get("sup") or 0, zona.get("barra_y") or 0)
    return [n for n, mal in (("izquierda", c[0] < zona["izq"] - 1), ("derecha", c[2] > zona["der"] + 1),
                             ("arriba", c[1] < arriba - 1), ("abajo", c[3] > zona["fin_marcas"] + 1)) if mal]


def main():
    ap = argparse.ArgumentParser(description="La geometría del teatrino en datos: dónde cae el objeto en una pose.")
    ap.add_argument("objeto", help="el id del objeto en design/teatrino/catalogo.json")
    ap.add_argument("--pose", help="solo esta pose (por defecto, todas)")
    ap.add_argument("--giro", type=float, default=0.0, help="grados girados sobre su eje vertical")
    ap.add_argument("--formato", default="9:16", help="9:16 (por defecto) | 4:5")
    a = ap.parse_args()
    sys.path.insert(0, AQUI)
    import maqueta3d as M3
    if a.formato not in ("9:16", "4:5"):
        print("--formato: 9:16 | 4:5")
        return 2
    with open(CATALOGO, encoding="utf-8") as f:
        ficha = json.load(f)["objetos"].get(a.objeto)
    if not ficha:
        print("FALLA el objeto «%s» no está en %s" % (a.objeto, os.path.relpath(CATALOGO, RAIZ)))
        return 1
    if a.pose and a.pose not in ficha["poses"]:
        print("FALLA «%s» no tiene la pose «%s» (%s)" % (a.objeto, a.pose, ", ".join(ficha["poses"])))
        return 1
    zona = M3.zona_de(a.formato)
    for p in ([a.pose] if a.pose else list(ficha["poses"])):
        E = escena(ficha, p, a.giro, zona)
        print("%s · centro %s · radio %.0f px · zoom %.2f" % (p, [round(v) for v in E["centro"]] if E["centro"] else "—", E["radio"], E["zoom"]))
        for k, v in E["anclas"].items():
            print("    %-20s %s" % (k, [round(x) for x in v] if v else "detrás de la cámara"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
