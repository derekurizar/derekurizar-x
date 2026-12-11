"""Pieza «cocinacomal»: la cocina de una casa rural genérica abierta como maqueta (corte de frente), con el fogón de
barro, el comal y el humo, la mesa con la masa en un guacal, las mujeres que tortean, voltean y juntan las tortillas en un
canasto con servilleta; afuera, el patio y la aldea con techos que echan humo. Centrada en `lugar` (el centro de la
cocina) y orientada por `rumbo` (u: hacia donde mira el frente abierto; v: a su izquierda). Todo en METROS × `tamano`.

- Su RELIEVE (`_alturas`): el piso del lugar, un plano a 0.12 m en un círculo de R_LUGAR m.
- `_recorte` (con `suelo: true`): la huella del lugar; las calles y los suelos de la receta no se dibujan dentro.
- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): cocina, comal, mesa, canasto, fogon, patio y aldea.
La misma traza vive en video/maqueta/piezas/cocinacomal.js (COMAL, MESA, CANASTO, R_LUGAR).
Resuelta: {x, y, rumbo, tamano, canasto_n, inflar, personas, aldea, semilla, usa, personajes}."""
import math

from maqueta_tipos import _relieve as RL

BASE, R_LUGAR = 0.12, 70.0


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0) or 0),
         "tamano": float(p.get("tamano", 1) or 1), "canasto_n": float(p.get("canasto_n", 0) or 0),
         "inflar": float(p.get("inflar", 0) or 0), "personas": int(p.get("personas", 2) or 2),
         "aldea": bool(p.get("aldea", True)), "semilla": int(p.get("semilla", 1) or 1), "usa": ["mujer", "persona"]}
    r["personajes"] = bool(p.get("personajes", False))   # C3D22 (2026-12-11): opt-in, el video de las tortillas no cambia
    if r["personajes"]:
        r["usa"] = ["tortillera", "campesina", "campesino", "mujer", "persona"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    r["_alturas"] = [RL.plano([mundo(R_LUGAR * math.cos(2 * math.pi * i / 48), R_LUGAR * math.sin(2 * math.pi * i / 48))
                               for i in range(48)], BASE * k)]
    r["_recorte"] = {"x": r["x"], "y": r["y"], "r": round(R_LUGAR * k, 2), "suelo": True}
    lug = {"cocina": ("Cocina", (-0.9, 0.2), 0.8), "comal": ("Comal", (-2.0, 0.9), 0.7),
           "mesa": ("Mesa", (-1.75, -1.55), 0.6), "canasto": ("Canasto", (-0.75, 0.75), 0.7),
           "fogon": ("Fogón", (-2.0, 1.6), 0.5), "patio": ("Patio", (6.0, -2.0), 0.4), "aldea": ("Aldea", (-34.0, 4.0), 0.5)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (hacia donde mira el frente abierto de la cocina)."""
    k = pz.get("tamano", 1)
    return R_LUGAR * k, R_LUGAR * k, math.radians(pz.get("rumbo", 0))
