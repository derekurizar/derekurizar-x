"""Pieza «oficinaplanos»: una oficina de planificación GENÉRICA de mediados del siglo XX, abierta como maqueta (sin techo,
muros laterales bajos en corte), centrada en `lugar` (el centro de la oficina) y orientada por `rumbo` (u: del muro del
fondo, con el ventanal y el corcho, hacia el frente abierto; v: a su izquierda). Todo en METROS locales (u, v) ×
`tamano`; la misma traza vive en video/maqueta/piezas/oficinaplanos.js (U0, U1, VH, UT, HT, UE, JT…).

- Su RELIEVE (`_alturas`): el piso de la oficina, un plano a 0.10 m sobre el suelo del mundo; con `ciudad`, las dos
  aceras de la calle de atrás a 0.06 m (la gente de la calle y la de otras piezas pisa encima).
- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): mesa-plano (el plano sobre la mesa grande, con su
  `lev`), jefe (donde se para el jefe frente al plano), pared (donde queda colgado el plano), ventanal (el ventanal de la
  derecha, por donde mira el jefe al empezar), oficina (el centro), dibujantes (la primera mesa de dibujo) y, con
  `ciudad`, ciudad (la calle y los edificios del fondo).
- `_recorte` (con `suelo: true`): la huella de la oficina y de su ciudad de fondo (las calles de una receta no entran).
Resuelta: {x, y, rumbo, tamano, mesas, dibujantes, oficinistas, jefe, ciudad, desenrollar, espiral, colgar, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.10
ACERA = 0.06
U0, U1, VH, WT = -5.2, 5.2, 7.5, 0.25
UT, HT = -0.2, 0.9
UE = -5.15
JT = (-1.52, 0.55)
SLOTS = [(0.3, -3.7), (0.3, 3.7), (-2.6, -3.7), (-2.6, 3.7), (3.05, -3.7), (3.05, 3.7), (0.3, -5.95), (0.3, 5.95)]
# la ciudad de fondo: de la cara de atrás del muro hasta la segunda fila de edificios
UC0, UC1, VC = -42.0, U0 - WT, 34.0


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "mesas": int(p["mesas"]), "dibujantes": int(p["dibujantes"]), "oficinistas": int(p["oficinistas"]),
         "jefe": bool(p["jefe"]), "ciudad": bool(p["ciudad"]), "desenrollar": float(p["desenrollar"]),
         "espiral": float(p["espiral"]), "colgar": float(p["colgar"]), "semilla": int(p["semilla"]), "usa": ["persona"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def rect(u0, u1, v0, v1):
        return [mundo(u, v) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]

    r["_alturas"] = [RL.plano(rect(U0 - WT, U1, -VH - WT, VH + WT), BASE * k)]
    if r["ciudad"]:
        r["_alturas"].append(RL.plano(rect(-8.0, U0 - WT, -VC, VC), ACERA * k))
        r["_alturas"].append(RL.plano(rect(-16.2, -14.8, -VC, VC), ACERA * k))
    huella = rect(UC0 if r["ciudad"] else U0 - WT, U1, -(VC if r["ciudad"] else VH + WT), VC if r["ciudad"] else VH + WT)
    r["_recorte"] = [{"poligono": [round(c, 2) for q in huella for c in q], "suelo": True}]
    s0 = SLOTS[0]
    lug = {"mesa-plano": ("Mesa del plano", (UT, 0.0), 0.9, BASE + HT),
           "jefe": ("Jefe", JT, 0.7, BASE + 1.25),
           "pared": ("Pared", (UE, 0.0), 0.8, BASE + 1.85),
           "ventanal": ("Ventanal", (U0, 4.95), 0.6, BASE + 1.97),
           "oficina": ("Oficina", (0.0, 0.0), 0.5, BASE),
           "dibujantes": ("Mesas de dibujo", s0, 0.5, BASE + 1.0)}
    if r["ciudad"]:
        lug["ciudad"] = ("Ciudad", (-26.0, 0.0), 0.4, 6.0)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
