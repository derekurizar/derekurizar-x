"""Pieza «centrovotacion»: un centro de votación genérico en el patio de una escuela, centrado en `lugar` (el centro del
patio) y orientado por `rumbo` (u: del edificio hacia la reja de la calle; v: a su izquierda). Todo en METROS locales
(u, v) × `tamano`; la misma traza vive en video/maqueta/piezas/centrovotacion.js (MU, mesasV, el portón).

- Su RELIEVE (`_alturas`): el piso del patio, un plano a 0.12 m sobre el suelo del mundo (la gente de otros lo pisa).
- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): mesa (la mesa del medio), urna (su urna), mampara,
  fila (a media fila), porton (la entrada de la reja), corredor (el corredor del edificio) y patio (el centro).
Resuelta: {x, y, rumbo, tamano, votantes, mesas, urna, llenado, llenado_desde, llenado_dur, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.12
MU = -7.0


def _mesas_v(n):
    return [-1.0] if n <= 1 else [-5.0, 4.0] if n == 2 else [-9.0, -1.0, 7.0]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "votantes": int(p["votantes"]), "mesas": int(p["mesas"]), "urna": str(p["urna"]),
         "llenado": float(p["llenado"]), "llenado_desde": float(p["llenado_desde"]),
         "llenado_dur": float(p["llenado_dur"]), "semilla": int(p["semilla"]), "usa": ["persona"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    r["_alturas"] = [RL.plano([mundo(u, v) for u, v in ((-18.5, -16), (14.2, -16), (14.2, 16), (-18.5, 16))], BASE * k)]
    mv = _mesas_v(r["mesas"])
    m0 = mv[len(mv) // 2]
    lug = {"mesa": ("Mesa", (MU, m0), 0.8), "urna": ("Urna", (MU + 0.05, m0 - 0.6), 0.7),
           "mampara": ("Mampara", (MU + 0.15, m0 + 2.3), 0.6), "fila": ("Fila", (MU + 2.4 + 2.4, m0 - 0.2), 0.6),
           "porton": ("Portón", (12.0, 0.0), 0.5), "corredor": ("Corredor", (-13.7, 0.0), 0.5), "patio": ("Patio", (0.0, 0.0), 0.5)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del edificio hacia la reja)."""
    k = pz.get("tamano", 1)
    return 16.5 * k, 16 * k, math.radians(pz.get("rumbo", 0))
