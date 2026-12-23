"""Pieza «flancocrater»: un volcán grande y dormido (genérico, «Esquema») cuyo flanco revienta y deja un cráter abierto
hacia un lado, con la pared de capas al descubierto; después brotan domos dentro del cráter, en fila de este a oeste.
Centrada en `lugar` (la cumbre) y orientada por `rumbo_flanco` (u: hacia el flanco que revienta). METROS locales × `tamano`.

- EL CONO (`cono`): punta aguda, HS = 1300 m y RB = 3200 m de radio de base (maqueta, no a escala), costillas y diez cárcavas.
- EL CRÁTER (`corte`): una olla de `ancho_crater_m` centrada a XC·RB de la cumbre sobre +u, de paredes empinadas atrás y a
  los lados, abierta pendiente abajo.
- LOS DOMOS (`domos`): el primero en el centro del hueco y los siguientes hacia el oeste del mundo, 0.27 del semiancho entre uno
  y otro.
- PUBLICA su relieve (`_alturas`: el cono ya reventado, sin domos) y sus lugares (`_lugares`): cumbre, flanco (la falda bajo la
  boca del cráter), crater, pared (la pared de atrás) y domo-1…domo-N.
La misma cuenta vive en video/maqueta/piezas/flancocrater.js (funciones `cono`, `corte`, `domos`).
Resuelta: {x, y, rumbo_flanco, tamano, ancho_crater_m, reventar, brotar, domos, activo, bosque, semilla}."""
import math

from maqueta_tipos import _relieve as RL

HS, RB, XC, NG = 1300.0, 3200.0, 0.42, 10
TAU = 2 * math.pi


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * TAU


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def envolver(a):
    return (a + math.pi) % TAU - math.pi


def perfil(x):
    return 0.0 if x >= 1 else HS * (1.0 - max(0.0, x)) ** 1.15


def cono(u, v, ph):
    r = math.hypot(u, v)
    x = r / RB
    if x >= 1:
        return 0.0
    th = math.atan2(v, u)
    h = perfil(x)
    h += 14.0 * math.sin(th * 23 + ph + 2 * math.sin(x * 11 + ph)) * 4 * x * (1 - x) * min(1.0, x / 0.05)
    for k in range(NG):
        f = min(1.0, max(0.0, (x - 0.06) / 0.9))
        d = (22 + 10 * math.sin(k * 2.3 + ph)) * math.sin(math.pi * f) ** 0.7
        if d <= 0:
            continue
        eje = k * TAU / NG + 0.3 * math.sin(k * 1.7 + ph) + 0.08 * math.sin(x * 7 + k)
        m = envolver(th - eje) * r / (18 + 60 * x)
        if abs(m) < 3.5:
            h -= d * math.exp(-m * m)
    return h


def corte(u, v, ph, ru):
    uc = XC * RB
    du, dv = u - uc, v
    rua = ru if du < 0 else 1.6 * ru
    q = math.hypot(du / rua, dv / ru)
    if q >= 1:
        return 0.0
    mask = 1 - liso(0.84, 1.0, q)
    D = 0.35 * ru
    fl = perfil(uc / RB) - D + 0.22 * (-du) if du <= 0 else perfil((uc + du) / RB) - D * (1 - liso(0, 1.2 * ru, du))
    fl += 0.12 * D * (dv / ru) ** 2 + 6 * math.sin(u / 57 + ph) * math.sin(v / 43 - ph)
    return mask * max(0.0, cono(u, v, ph) - fl)


def alto(u, v, ph, ru):
    return cono(u, v, ph) - corte(u, v, ph, ru)


def domos(n, rumbo, ru):
    a = math.radians(180 - rumbo)
    c0 = XC * RB + 0.08 * ru
    return [(c0 + i * 0.27 * ru * math.cos(a), i * 0.27 * ru * math.sin(a)) for i in range(n)]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo_flanco": float(p["rumbo_flanco"]), "tamano": float(p["tamano"]),
         "ancho_crater_m": float(p["ancho_crater_m"]), "reventar": float(p["reventar"]), "brotar": float(p["brotar"]),
         "domos": int(p["domos"]), "activo": int(p["activo"]), "bosque": float(p["bosque"]), "semilla": int(p["semilla"])}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo_flanco"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    ru = min(2000.0, max(500.0, r["ancho_crater_m"])) / 2

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    R = RB * 1.01 * k

    def f(x, y):
        u, v = local(x, y)
        return max(0.0, alto(u, v, ph, ru) - 0.6) * k

    pol = []
    for i in range(72):
        t = TAU * i / 72
        pol += mundo(RB * 1.01 * math.cos(t), RB * 1.01 * math.sin(t))
    r["_alturas"] = [RL.malla([r["x"] - R, r["y"] - R, r["x"] + R, r["y"] + R], 101, 101, f, pol)]
    uc = XC * RB
    lug = {"cumbre": ("Cumbre", (0.0, 0.0), 0.8), "flanco": ("Flanco", (uc + 1.45 * ru, 0.0), 0.6),
           "crater": ("Cráter", (uc + 0.08 * ru, 0.0), 0.9), "pared": ("Pared del cráter", (uc - 0.9 * ru, 0.0), 0.6)}
    for i, (u, v) in enumerate(domos(max(1, min(4, r["domos"])), r["rumbo_flanco"], ru)):
        lug["domo-%d" % (i + 1)] = ("Domo %d" % (i + 1), (u, v), 0.5)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    k = pz.get("tamano", 1)
    return RB * k, RB * k, math.radians(pz.get("rumbo_flanco", 0))
