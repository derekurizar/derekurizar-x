"""Pieza «faldacanton»: la misma cuenta que «faldalago» (copiada) más `parcelas` (tono de las milpas) y `casa_m` (largo
medio de cada casa), que solo tocan el dibujo. La falda de un volcán genérico que baja hasta la orilla de un lago de montaña, con un cantón de casas
pequeñas entre la ladera y el agua. Centrada en `lugar` (el centro del cantón) y orientada por `rumbo` (hacia dónde queda
el volcán visto desde el cantón: u; v a su izquierda). Todo en METROS locales (u, v) × `tamano`. Sin lugar real.

- EL VOLCÁN: un cono con la cumbre en u = US (760 m), alto HS (460 m; maqueta, no a escala), radio de base RB (640 m),
  cráter poco hondo y BARRANCOS radiales; el primero (k = 0) es el CAUCE, que baja hacia el cantón.
- EL FALDÓN: del pie del cono al agua el suelo baja suave (AP = 10 m en 220 m) hasta la ORILLA, una línea que ondula
  alrededor de u = U_OR (−70 m). Más allá, el lago (`lago_m` de agua).
- EL LODO PROPIO (`lodo_desde`, `despues`): el evento `alud` solo baja por una `faldavolcan`, así que esta pieza trae su
  propio flujo por el mismo cauce (ladera alta → pie → el cantón, y con `alcance` 1 hasta el agua).
- Publica su relieve (`_alturas`, una malla), sus LUGARES (cumbre, ladera-alta, cauce, pueblo, parte-alta, parte-baja,
  orilla, lago) y el camino «<id>.cauce» (de la ladera alta al borde de arriba del cantón).
La misma cuenta vive en video/maqueta/piezas/faldacanton.js (`alto`, `orilla`, `cauceLocal`).
Resuelta: {x, y, rumbo, tamano, casas, lluvia, ventanas, personas, lago_m, cayucos, despues, lodo_desde, lodo_tono, lodo_s, alcance,
ancho_m, semilla, parcelas, casa_m, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

US, HS, RB, RC = 760.0, 460.0, 640.0, 0.075
U_OR, AP, HV, XMAX = -70.0, 10.0, 0.4, 1.45
X_ALTA, X_CAUCE = 0.22, 0.62
FIN_U = 105.0                    # donde el cauce llega al borde de arriba del cantón
BARRANCOS = ((0.08, 26.0, 1.0), (-0.62, 20.0, 0.85), (0.7, 22.0, 0.9), (-1.25, 18.0, 0.8), (1.32, 18.0, 0.85),
             (-2.0, 16.0, 0.8), (2.1, 16.0, 0.8), (2.8, 14.0, 0.75))


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def _liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def orilla(v, ph):
    return U_OR + 7.0 * math.sin(v / 41.0 + ph) + 3.0 * math.sin(v / 13.0 + 2 * ph)


def eje_barranco(k, x, ph):
    return BARRANCOS[k][0] + 0.045 * math.sin(x * 9.0 + k * 1.7 + ph)


def hondo(k, x):
    f = min(1.0, max(0.0, (x - 0.1) / 0.86))
    return BARRANCOS[k][1] * math.sin(math.pi * f) ** 0.8


def ancho(k, x):
    return (9.0 + 24.0 * x) * BARRANCOS[k][2]


def alto(u, v, ph):
    """Altura del terreno (m sobre el suelo del mundo) en (u, v) locales: faldón + cono con cráter y barrancos."""
    f = min(1.0, max(0.0, (u - orilla(v, ph) + 3.0) / 220.0))
    h = AP * (1 - (1 - f) * (1 - f)) * (1 - _liso(280.0, 460.0, abs(v))) * (1 - _liso(US + 0.4 * RB, US + RB, u))
    du = u - US
    r = math.hypot(du, v)
    x = r / RB
    if x < 1.0:
        th = math.atan2(v, -du)
        c = HS * (1.0 - x) ** 1.45
        c *= 1.0 + 0.035 * math.sin(7.0 * th + ph) * 4.0 * x * (1.0 - x)
        c += 5.0 * math.exp(-((x - RC) / 0.025) ** 2)
        if x < RC:
            c -= 38.0 * (1.0 - (x / RC) ** 2)
        for k in range(len(BARRANCOS)):
            d = hondo(k, x)
            if d <= 0:
                continue
            dt = (th - eje_barranco(k, x, ph) + math.pi) % (2 * math.pi) - math.pi
            m = dt * r / ancho(k, x)
            if abs(m) < 3.5:
                c -= d * math.exp(-m * m)
        h += c
    return h


def visible(h):
    return max(0.0, h - HV)


def cauce_local(ph):
    """El fondo del cauce en (u, v) locales: de la ladera alta al pie y del pie al borde de arriba del cantón."""
    pts = []
    x = X_ALTA
    while x < 0.995:
        th = eje_barranco(0, x, ph)
        pts.append((US - x * RB * math.cos(th), x * RB * math.sin(th)))
        x += 0.01
    th = eje_barranco(0, 1.0, ph)
    pie = (US - RB * math.cos(th), RB * math.sin(th))
    pts.append(pie)
    fin = (FIN_U, pie[1] * 0.3)
    for i in range(1, 7):
        f = i / 6.0
        pts.append((pie[0] + (fin[0] - pie[0]) * f, pie[1] + (fin[1] - pie[1]) * f))
    return pts


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "casas": int(p["casas"]), "lluvia": float(p["lluvia"]), "ventanas": bool(p["ventanas"]),
         "personas": int(p["personas"]), "lago_m": float(p["lago_m"]), "cayucos": int(p["cayucos"]),
         "despues": bool(p.get("despues", False)), "alcance": float(p["alcance"]), "ancho_m": float(p["ancho_m"]),
         "lodo_s": float(p["lodo_s"]), "semilla": int(p["semilla"]),
         "parcelas": float(p.get("parcelas", 1.0)), "casa_m": float(p.get("casa_m", 5.6))}
    ld = p.get("lodo_desde")
    r["lodo_desde"] = None if ld is None else float(ld)
    lt = p.get("lodo_tono")
    r["lodo_tono"] = lt if lt in ("oscuro", "claro") else None
    usa = []
    if r["personas"]:
        usa.append("persona")
    if r["cayucos"]:
        usa.append("cayuco")
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    cl = cauce_local(ph)
    r["_caminos"] = {p["id"] + ".cauce": cadena([mundo(u, v) for u, v in cl])}

    # el relieve: una malla que cubre el cono y el faldón (fuera del círculo de XMAX × RB no vale)
    R = XMAX * RB
    n = 72
    pol = []
    for i in range(n):
        t = 2 * math.pi * i / n
        pol += mundo(US + R * math.cos(t), R * math.sin(t))
    cx, cy = mundo(US, 0)
    Rk = R * k

    def f(x, y):
        u, v = local(x, y)
        return visible(alto(u, v, ph)) * k

    r["_alturas"] = [RL.malla([cx - Rk, cy - Rk, cx + Rk, cy + Rk], 96, 96, f, pol)]

    def en_cauce(x):
        th = eje_barranco(0, x, ph)
        return US - x * RB * math.cos(th), x * RB * math.sin(th)

    u_or = orilla(0.0, ph)
    lug = {"cumbre": ("Cumbre", (US, 0.0), 0.8), "ladera-alta": ("Ladera alta", en_cauce(X_ALTA), 0.6),
           "cauce": ("Cauce", en_cauce(X_CAUCE), 0.6), "pueblo": ("Cantón", (25.0, 0.0), 0.8),
           "parte-alta": ("Parte alta del cantón", (75.0, 0.0), 0.6), "parte-baja": ("Parte baja del cantón", (-30.0, 0.0), 0.5),
           "orilla": ("Orilla", (u_or + 4.0, 0.0), 0.6), "lago": ("Lago", (u_or - min(0.4 * r["lago_m"], 220.0), 0.0), 0.6)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del lago a la espalda del volcán)."""
    k = pz.get("tamano", 1)
    return 900 * k, 640 * k, math.radians(pz.get("rumbo", 0))
