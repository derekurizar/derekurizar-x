"""Pieza «hospitalemergencia»: un hospital público GENÉRICO de cabecera visto desde su entrada de emergencia, centrado en
`lugar` (el pie de la rampa, bajo el alero) y orientado por `rumbo` (u: del edificio hacia la calle; v: a su izquierda).
Todo en METROS locales (u, v) × `tamano`; la misma traza vive en video/maqueta/piezas/hospitalemergencia.js.

- Su RELIEVE (`_alturas`): el piso del predio, un plano a 0.1 m sobre el suelo del mundo (el vehículo que llega lo pisa).
- `_recorte` (con `suelo: true`): la huella del predio; `calles` y los suelos de la receta no se dibujan dentro.
- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): entrada (la puerta de emergencia), bancas (la espera
  de las familias), llegada (donde se detiene el vehículo que llega: bajo el alero, paralelo a la fachada, frente a la
  rampa), ambulancia (la estacionada) y rampa.
Resuelta: {x, y, rumbo, tamano, esperan, personal, ambulancia, camilla_s, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.1
U0, U1, V0, V1 = -22.0, 14.5, -22.0, 22.0
LUGARES = {"entrada": ("Entrada de emergencia", (-3.4, 1.0), 0.8, 0.3),
           "rampa": ("Rampa", (-0.2, 1.0), 0.5, 0.15),
           "llegada": ("Llegada", (4.1, 1.0), 0.8, 0.0),
           "bancas": ("Espera", (-4.8, 13.4), 0.6, 0.0),
           "ambulancia": ("Ambulancia", (4.6, -11.0), 0.5, 0.0)}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    cs = p.get("camilla_s")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "esperan": int(p["esperan"]), "personal": int(p["personal"]), "ambulancia": bool(p["ambulancia"]),
         "camilla_s": None if cs is None else float(cs), "semilla": int(p["semilla"]), "usa": ["persona"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    hu = [mundo(u, v) for u, v in ((U0, V0), (U1, V0), (U1, V1), (U0, V1))]
    r["_alturas"] = [RL.plano(hu, BASE * k)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in hu for c in q], "suelo": True}]
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in LUGARES.items():
        if i == "ambulancia" and not r["ambulancia"]:
            continue
        x, y = mundo(u, v)
        lu = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            lu["lev"] = round(lev * k, 3)
        r["_lugares"][i] = lu
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del edificio hacia la calle)."""
    k = pz.get("tamano", 1)
    return 18.25 * k, 22.0 * k, math.radians(pz.get("rumbo", 0))
