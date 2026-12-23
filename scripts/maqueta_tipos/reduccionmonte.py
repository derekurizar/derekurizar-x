"""Pieza «reduccionmonte»: el altiplano disperso de mediados del siglo XVI (genérico, sin lugar real). Laderas y barrancos
que suben detrás de un llano; ranchos sueltos con su milpa y su fogón; veredas que bajan por los lomos hasta el llano.
Centrada en `lugar` (el centro de la escena) y orientada por `rumbo` (u: hacia el llano; v: a su izquierda). METROS × `tamano`.

- La pieza PUBLICA su RELIEVE (`_alturas`): una malla con las laderas, las lomas y los barrancos (todo ≥ 0.12 m: el llano
  queda en un plano a 0.12 m), para que la gente, las marcas y la cámara la pisen.
- Sus LUGARES (`_lugares`; también «<id>.<lugar>»): llano (donde se juntan), ranchos (la ladera de los ranchos), barranco
  (el primero, a media ladera), monte (lo alto), vereda (por donde entran los frailes, al borde del llano) y encuentro
  (donde los frailes se detienen entre los ranchos).
- Sus CAMINOS: «<id>.vereda1»…«<id>.vereda3» (las veredas troncales, de lo alto al llano) y «<id>.frailes» (la de los
  frailes: del borde del llano al encuentro).
La misma traza (alto, barrancos, veredas) vive en video/maqueta/piezas/reduccionmonte.js (ALTO, BARR, TRONCO)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

BASE = 0.12
U0, U1, V0, V1 = -200.0, 125.0, -155.0, 155.0      # la caja local (u hacia el llano, v a su izquierda)
BORDE = 40.0                                         # donde empieza la ladera (u < BORDE: el monte)
HM = 46.0                                            # lo que sube el monte (m)
BARR_V = (-30.0, 32.0, -92.0, 88.0)                  # el eje de cada barranco (v en u = 0)
TRONCO_V = (-60.0, 0.0, 60.0)                        # el eje de cada vereda troncal
LLANO = (76.0, 0.0)
ENTRADA = ((124.0, 10.0), (98.0, 7.0), (72.0, 3.0), (54.0, 0.0))   # la vereda de los frailes, del borde al pie del monte
ENCUENTRO_D = 78.0                                   # a cuántos metros ladera arriba se detienen los frailes


def lisa(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def barr_v(i, u):
    return BARR_V[i] + 7.0 * math.sin(u / 31.0 + 2.0 * i)


def barr_w(d):
    return 5.0 + 0.06 * max(0.0, d)


def tronco_v(i, u):
    return TRONCO_V[i] + 5.0 * math.sin(u / 27.0 + i)


def alto(u, v, nb):
    """La altura local (m, sin `tamano`) del monte en (u, v)."""
    d = BORDE - u
    if d <= 0:
        return BASE
    h = HM * lisa(0.0, 150.0, d)
    h += (7.0 * math.sin(v / 41.0 + 1.3) + 4.0 * math.sin((v + u) / 23.0)) * lisa(10.0, 80.0, d)
    for i in range(nb):
        w = barr_w(d)
        g = math.exp(-((v - barr_v(i, u)) / w) ** 2) * lisa(4.0, 24.0, d)
        h -= g * min(max(h, 0.0) * 0.78, 4.0 + 0.15 * d)
    h *= lisa(U0, U0 + 32.0, u) * (1.0 - lisa(V1 - 30.0, V1, abs(v)))
    return max(BASE, h)


def tronco(i):
    """La vereda troncal i: de lo alto (u = −120) al llano (local, de arriba abajo)."""
    pts = [(u, tronco_v(i, u)) for u in range(-120, 44, 4)]
    pts.append((50.0, TRONCO_V[i] * 0.55))
    pts.append((58.0, TRONCO_V[i] * 0.35))
    return pts


def frailes():
    """La vereda de los frailes: del borde del llano por la troncal del medio hasta el encuentro."""
    uE = BORDE - ENCUENTRO_D
    sube = [(u, tronco_v(1, u)) for u in range(40, int(uE) - 1, -4)]
    return list(ENTRADA) + sube


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2)}
    for c in ("rumbo", "tamano", "llegan", "juntar"):
        r[c] = float(p[c])
    for c in ("ranchos", "familias", "frailes", "barrancos", "semilla"):
        r[c] = int(p[c])
    for c in ("apagar_fogones", "llano", "estacas"):
        r[c] = bool(p[c])
    for c in ("llegan_desde", "llegan_s", "juntar_desde", "juntar_s"):
        if p.get(c) is not None:
            r[c] = float(p[c])
    r["usa"] = ["persona", "mujer"]
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    nb = max(1, min(4, r["barrancos"]))

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    esq = [mundo(U0, V0), mundo(U1, V0), mundo(U1, V1), mundo(U0, V1)]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]

    def f(x, y):
        u, v = local(x, y)
        return alto(u, v, nb) * k

    nx = min(160, int((max(xs) - min(xs)) / (2.0 * k)) + 1)
    ny = min(160, int((max(ys) - min(ys)) / (2.0 * k)) + 1)
    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], nx, ny, f, [c for q in esq for c in q])]
    cam = {}
    for i in range(3):
        cam[p["id"] + ".vereda%d" % (i + 1)] = cadena([mundo(u, v) for u, v in tronco(i)])
    cam[p["id"] + ".frailes"] = cadena([mundo(u, v) for u, v in frailes()])
    r["_caminos"] = cam
    uE = BORDE - ENCUENTRO_D
    uB = BORDE - 80.0
    lug = {"llano": ("Llano", LLANO, 0.8), "ranchos": ("Ranchos", (BORDE - 70.0, 30.0), 0.6),
           "barranco": ("Barranco", (uB, barr_v(0, uB)), 0.6), "monte": ("Monte", (BORDE - 150.0, 0.0), 0.5),
           "vereda": ("Vereda", ENTRADA[1], 0.5), "encuentro": ("Encuentro", (uE, tronco_v(1, uE)), 0.6)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (hacia el llano)."""
    k = pz.get("tamano", 1)
    return 165 * k, 155 * k, math.radians(pz.get("rumbo", 0))
