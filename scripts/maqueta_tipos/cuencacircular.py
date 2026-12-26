"""Pieza «cuencacircular»: la maqueta REDONDA de una cuenca (esquema, no a escala) sobre una base con canto: cerros con
bosque atrás, el río que baja y la cruza, una finca con riego, una planta industrial, un hotel con piscina y un pueblo con
su edificio municipal y su chorro público; en el centro, un pedestal de piedra vacío. El frente queda plano y despejado.

Centrada en `lugar`; `rumbo` = hacia dónde MIRA el frente. METROS locales × k (k = tamano / 60): x a la derecha de quien la
ve de frente, y hacia el fondo, z sobre el valle (el valle está a ZB sobre el suelo del mundo). La misma cuenta del relieve
vive en video/maqueta/piezas/cuencacircular.js (`relieve`).

- PUBLICA `_alturas` (el relieve y, con `pedestal`, su tapa: lo que se pone ahí queda encima), `_lugares` (pedestal, finca,
  planta, hotel, pueblo, chorro, rio, borde-frente, con su `lev`) y `_recorte`.
Resuelta: {x, y, rumbo, tamano, pedestal, personas, personajes, semilla}."""
import math

from maqueta_tipos import _relieve as RL

RB, ZB, ZPED, RPED = 30.0, 2.2, 2.6, 2.2            # radio y grueso de la base; altura y radio de la tapa del pedestal
# el río: x, y, nivel del agua, medio ancho
RIO = [(-1, 27.5, 8.2, 0.7), (-2.5, 23, 7.2, 0.8), (-4, 20, 6.4, 0.9), (-4.9, 18.2, 3.6, 1.0), (-7, 14, 2.6, 1.1),
       (-9.3, 9, 1.9, 1.25), (-9.6, 5, 1.7, 1.3), (-9.3, 2.5, 0.1, 1.45), (-8.8, -1, -0.3, 1.5), (-6.3, -5.2, -0.3, 1.55),
       (-1, -8.2, -0.35, 1.65), (7, -9.2, -0.4, 1.7), (15, -8.8, -0.45, 1.75), (22, -10.4, -0.5, 1.8), (28.6, -13.6, -0.55, 1.9)]
ZONAS = {"finca": (-26.5, -12.0, -12.8, 1.6), "pueblo": (-25.5, 5.6, -12.2, 12.8), "planta": (8.5, 5.8, 24.5, 13.0),
         "hotel": (9.5, -6.6, 26.0, 1.8)}
CERROS = [(-14, 21, 12.5, 12), (2, 27, 11, 12), (14, 20.5, 14.5, 13), (-24, 15.5, 6, 7.5), (25, 14.5, 7, 8)]


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def curva(n):
    """El río muestreado: Catmull-Rom en planta, el nivel y el ancho suaves entre puntos."""
    out = []
    for i in range(len(RIO) - 1):
        a, b, c, d = RIO[max(0, i - 1)], RIO[i], RIO[i + 1], RIO[min(len(RIO) - 1, i + 2)]
        for j in range(n + (1 if i == len(RIO) - 2 else 0)):
            t = j / n
            q = [0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t
                        + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)]
            s = liso(0, 1, t)
            out.append((q[0], q[1], b[2] + (c[2] - b[2]) * s, b[3] + (c[3] - b[3]) * s))
    return out


class Forma:
    def __init__(self, semilla):
        self.ph = (semilla * 0.6180339887 % 1.0) * 2 * math.pi
        self.C = curva(5)

    def rio(self, x, y):
        """(distancia al eje, nivel del agua, medio ancho) del punto más cercano del río."""
        m = (1e18, 0.0, 1.0)
        C = self.C
        for i in range(len(C) - 1):
            a, b = C[i], C[i + 1]
            dx, dy = b[0] - a[0], b[1] - a[1]
            u = min(1.0, max(0.0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
            d = (x - a[0] - dx * u) ** 2 + (y - a[1] - dy * u) ** 2
            if d < m[0]:
                m = (d, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u)
        return math.sqrt(m[0]), m[1], m[2]

    def alto(self, x, y):
        ph, r0 = self.ph, math.hypot(x, y)
        h = 2.2 * liso(2.2, 5.2, y) * liso(6.5, 9.5, r0)
        f = 1.0
        for x0, y0, x1, y1 in ZONAS.values():
            f *= liso(0.2, 4.6, math.hypot(max(x0 - x, 0, x - x1), max(y0 - y, 0, y - y1)))
        c = 0.0
        for cx, cy, H, R in CERROS:
            c += (H * max(0.0, 1 - math.hypot(x - cx, y - cy) / R) ** 1.12) ** 3
        c = c ** (1 / 3.0)
        c *= 1 + 0.10 * math.sin(x * 0.9 + 1.7 * math.sin(y * 0.55 + ph)) + 0.07 * math.sin(y * 1.5 - x * 1.1 + 2 * ph)
        h += f * (c + 0.22 * liso(7, 11, r0) * liso(-13, -10, y) * (1 + math.sin(x * 0.6 + ph) * math.sin(y * 0.5 + 2 * ph)))
        d, z, w = self.rio(x, y)
        if d < w + 3.6:
            o = z - 0.65 * (1 - (d / w) ** 2) if d < w else z + 0.35 * min(1.0, (d - w) / 0.6)
            h = o + (h - o) * liso(w + 0.5, w + 3.6, d)
        return h


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "pedestal": bool(p["pedestal"]), "personas": int(p["personas"]), "personajes": bool(p["personajes"]),
         "semilla": int(p["semilla"])}
    k = r["tamano"] / 60.0 / float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    a = math.radians(r["rumbo"] + 90)
    ca, sa = math.cos(a), math.sin(a)
    F = Forma(r["semilla"])

    def mundo(x, y):
        return r["x"] + (x * ca - y * sa) * k, r["y"] + (x * sa + y * ca) * k

    def f(X_, Y_):
        dx, dy = (X_ - r["x"]) / k, (Y_ - r["y"]) / k
        return (ZB + F.alto(dx * ca + dy * sa, -dx * sa + dy * ca)) * k

    def ronda(rad, n):
        return [c for i in range(n) for c in mundo(rad * math.cos(2 * math.pi * i / n), rad * math.sin(2 * math.pi * i / n))]

    R = RB * k
    r["_alturas"] = [RL.malla([r["x"] - R, r["y"] - R, r["x"] + R, r["y"] + R], 100, 100, f, ronda(RB, 72))]
    if r["pedestal"]:
        r["_alturas"].append(RL.plano(ronda(RPED, 24), (ZB + ZPED) * k))
    lug = {"pedestal": ("Pedestal", 0.0, 0.0, ZPED if r["pedestal"] else 0.0, 1.0), "finca": ("Finca", -19.5, -6.0, 1.0, 0.8),
           "planta": ("Planta industrial", 16.0, 9.6, 6.6, 0.8), "hotel": ("Hotel", 18.5, -1.6, 3.4, 0.8),
           "pueblo": ("Pueblo", -18.6, 9.6, 6.0, 0.9), "chorro": ("Chorro público", -14.4, 6.6, 3.5, 0.7),
           "rio": ("Río", 2.5, -8.8, -0.2, 0.7), "borde-frente": ("Borde del frente", 0.0, -20.5, 0.0, 0.5)}
    r["_lugares"] = {}
    for i, (nombre, x, y, z, peso) in lug.items():
        mx, my = mundo(x, y)
        r["_lugares"][i] = {"nombre": nombre, "x": round(mx, 2), "y": round(my, 2), "peso": peso,
                            "lev": round(max(0.0, (ZB + z) * k - RL.en(r["_alturas"], mx, my)), 2)}
    r["_recorte"] = {"x": r["x"], "y": r["y"], "r": round(32.5 * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    m = pz.get("tamano", 60) / 2.0
    return m, m, math.radians(pz.get("rumbo", 270))
