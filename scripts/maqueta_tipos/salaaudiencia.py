"""Pieza «salaaudiencia»: la sala de audiencias genérica de un tribunal internacional, centrada en `lugar` (el centro de la
sala) y orientada por `rumbo` (u: del estrado hacia el público; v: a su izquierda). Todo en METROS locales (u, v) ×
`tamano`; la misma traza vive en video/maqueta/piezas/salaaudiencia.js (U0, U1, VH, la tarima, el atril, las mesas).

- Su RELIEVE (`_alturas`): el piso de la sala, un plano a 0.12 m sobre el suelo del mundo, y la tarima del estrado, otro
  plano 0.75 m más arriba (la gente de otras piezas pisa los dos).
- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): estrado (los jueces, con su `lev`), atril,
  delegacion-a (la mesa del lado +v), delegacion-b (la del lado −v),
  publico (las bancas) y sala (el centro).
Resuelta: {x, y, rumbo, tamano, jueces, por_delegacion, publico, orador, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.12
TAR = 0.75
U0, U1, VH = -9.5, 9.5, 9.7
UT0, UT1 = -9.5, -5.6


def _vt(jueces):
    return max(6.0, jueces * 1.05 + 1.0) / 2 + 0.6


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "jueces": int(p["jueces"]), "por_delegacion": int(p["por_delegacion"]), "publico": int(p["publico"]),
         "orador": bool(p["orador"]), "semilla": int(p["semilla"]), "usa": ["persona"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    vt = _vt(r["jueces"])
    r["_alturas"] = [
        RL.plano([mundo(u, v) for u, v in ((U0 - 0.3, -VH - 0.3), (U1, -VH - 0.3), (U1, VH + 0.3), (U0 - 0.3, VH + 0.3))], BASE * k),
        RL.plano([mundo(u, v) for u, v in ((UT0, -vt), (UT1, -vt), (UT1, vt), (UT0, vt))], (BASE + TAR) * k),
    ]
    lug = {"estrado": ("Estrado", (-7.0, 0.0), 0.9, (BASE + TAR) * k), "atril": ("Atril", (-1.55, 0.0), 0.8, BASE * k),
           "delegacion-a": ("Delegación A", (-1.6, 4.6), 0.7, BASE * k), "delegacion-b": ("Delegación B", (-1.6, -4.6), 0.7, BASE * k),
           "publico": ("Público", (6.5, 0.0), 0.5, BASE * k), "sala": ("Sala", (0.0, 0.0), 0.5, BASE * k)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del estrado hacia el público)."""
    k = pz.get("tamano", 1)
    return 9.8 * k, 10.0 * k, math.radians(pz.get("rumbo", 0))
