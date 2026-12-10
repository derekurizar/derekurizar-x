"""Pieza «cablesubmarino»: un cable submarino de fibra óptica en un bloque-diagrama (esquema, no a escala), centrado en
`lugar` y orientado por `rumbo` (u: a lo largo del cable, de tierra hacia mar adentro; v: a su izquierda; la CARA DEL
CORTE, la que se ve de frente, es v = −WV). METROS de maqueta × `tamano`; z = altura sobre el nivel del agua.

- tramo «fondo»: el lecho del mar profundo a −HW, el cable apoyado encima (sin enterrar) y, a su lado, el corte
  transversal agrandado (unidad óptica con las fibras, alambres de acero, tubo de cobre, vaina de polietileno).
- tramo «costa»: el lecho sube hasta la playa (orilla en u = US); el cable, con doble armadura, va en la cara del corte:
  sobre el lecho o enterrado (fase «enterrar»), siempre bajo la arena en la playa, hasta la cámara de playa (UCAM) y de
  ahí, ya en tierra, hasta la caseta (UCAS).
Publica los lugares corte (el corte agrandado, con su altura), lejos (donde el cable se va mar adentro), cable y, en costa,
playa, camara y caseta. La misma cuenta del relieve vive en video/maqueta/piezas/cablesubmarino.js.
Resuelta: {x, y, rumbo, tamano, tramo, fibras, luz, corte, capas, enterrar, semilla}."""
import math

SUB = 0.2
HW = 7.0                       # fondo: el lecho bajo el agua
US, UCAM, UCAS, DZ = 1.0, -7.2, -12.5, 0.8
G = {"fondo": {"UL": 16.0, "WV": 7.0, "DB": 10.0, "R": 0.75, "LS": 5.0, "U0": 0.5, "rc": 0.075},
     "costa": {"UL": 16.0, "WV": 7.0, "DB": 6.0, "R": 0.95, "LS": 6.0, "U0": 3.0, "rc": 0.11}}
NOMBRES = {"corte": "El corte del cable", "lejos": "Mar adentro", "cable": "El cable", "playa": "La playa",
           "camara": "La cámara de playa", "caseta": "La caseta"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def vc_fondo(u, ph):
    return -1.0 + 0.9 * math.sin(u / 7.0 + ph)


def alto(tramo, u, v, ph):
    if tramo == "fondo":
        return (-HW + 0.25 * math.sin(u / 3.3 + ph) * math.sin(v / 2.9 + 0.5 * ph)
                + 0.6 * math.exp(-((u + 9) ** 2 + (v - 3) ** 2) / 8.0))
    return 1.8 * (1 - liso(-5.5, US, u)) - 3.6 * liso(US, 14.0, u) + 0.25 * liso(2.0, 7.0, v) * (1 - liso(-5.5, US, u))


def seccion(tramo, ph):
    """El corte agrandado: (u de su centro, v, z del eje) y el punto del cable de donde sale (u, v)."""
    g = G[tramo]
    if tramo == "fondo":
        u0 = 3.0
        v0 = vc_fondo(u0, ph)
        return (g["U0"] + g["LS"] / 2.0, v0 - 2.2, alto(tramo, u0, v0, ph) + 2.6), (u0, v0)
    return (g["U0"] + g["LS"] / 2.0, -g["WV"] + 2.4, 2.4), (6.0, -g["WV"])


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "tramo": p["tramo"], "fibras": int(p["fibras"]), "luz": float(p["luz"]), "corte": float(p["corte"]),
         "capas": float(p["capas"]), "enterrar": float(p["enterrar"]), "semilla": int(p["semilla"])}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    tr = r["tramo"]
    g = G[tr]

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def lev(z):
        return round(max(0.0, g["DB"] - SUB + z) * k, 2)

    (us, vs, zs), _ = seccion(tr, ph)
    sitios = {"corte": (us, vs, zs, 0.9)}
    if tr == "fondo":
        sitios["lejos"] = (g["UL"] - 1.5, vc_fondo(g["UL"] - 1.5, ph), alto(tr, g["UL"] - 1.5, 0, ph), 0.5)
        sitios["cable"] = (-4.0, vc_fondo(-4.0, ph), alto(tr, -4.0, 0, ph), 0.7)
    else:
        w = g["WV"]
        sitios["lejos"] = (g["UL"] - 1.5, -w + 0.5, alto(tr, g["UL"] - 1.5, -w, ph), 0.5)
        sitios["cable"] = (9.0, -w + 0.3, alto(tr, 9.0, -w, ph), 0.7)
        sitios["playa"] = (-2.5, -w + 3.0, alto(tr, -2.5, -w + 3.0, ph), 0.6)
        sitios["camara"] = (UCAM, -w + 0.6, alto(tr, UCAM, -w, ph), 0.6)
        sitios["caseta"] = (UCAS, -w + 1.9, alto(tr, UCAS, -w, ph) + 1.5, 0.8)
    r["_lugares"] = {}
    for i, (u, v, z, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": lev(z)}
    return r


def centro(pz, G_):
    return pz["x"], pz["y"]
