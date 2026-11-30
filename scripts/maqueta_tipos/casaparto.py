"""Pieza «casaparto»: una casa rural genérica de una aldea de montaña (tablas de madera, techo de lámina, piso de tierra, dos
ambientes) donde una mujer va a dar a luz con la comadrona a su lado; patio, vereda angosta entre la milpa, vecinos lejos y
cerros. Centrada en `lugar` (el centro de la casa) y orientada por `rumbo` (u: hacia donde mira el frente; v: a su
izquierda). Todo en METROS locales × `tamano`.

- Su RELIEVE (`_alturas`): el piso del lugar, un plano a 0.12 m en un círculo de 75 m (sobre las parcelas de la receta).
- `_recorte` (con `suelo: true`): la huella del lugar; las calles y los suelos de la receta no se dibujan dentro.
- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): corredor, cocina (donde está la embarazada), patio, vereda (el
  arranque de la vereda) y salida (donde la vereda se pierde).
- Su CAMINO «<id>.vereda»: de la puerta de la cocina, por el patio y la vereda, hasta la orilla del lugar.
La misma traza vive en video/maqueta/piezas/casaparto.js (VEREDA, R_PATIO).
Resuelta: {x, y, rumbo, tamano, familiares, vecinos, sale_s, embarazada, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

VEREDA = ((1.7, 4.0), (1.7, 5.3), (4.6, 6.4), (8.2, 3.6), (13.0, 1.0), (20.0, -1.2), (28.0, 1.2), (37.0, -0.6),
          (47.0, 1.8), (58.0, -0.8), (69.0, 1.0), (77.0, -1.6))
BASE, R_PATIO = 0.12, 75.0


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    sale = p.get("sale_s")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0) or 0),
         "tamano": float(p.get("tamano", 1) or 1), "familiares": int(p.get("familiares", 2)),
         "vecinos": int(p.get("vecinos", 2)), "sale_s": None if sale is None else float(sale),
         "embarazada": p.get("embarazada", "sentada") or "sentada", "semilla": int(p.get("semilla", 1)), "usa": ["persona"]}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    r["_alturas"] = [RL.plano([mundo(R_PATIO * math.cos(2 * math.pi * i / 48), R_PATIO * math.sin(2 * math.pi * i / 48))
                               for i in range(48)], BASE * k)]
    r["_recorte"] = {"x": r["x"], "y": r["y"], "r": round(R_PATIO * k, 2), "suelo": True}
    r["_caminos"] = {p["id"] + ".vereda": cadena([mundo(u, v) for u, v in VEREDA])}
    lug = {"corredor": ("Corredor", (3.3, -2.0), 0.6), "cocina": ("Cocina", (-0.6, 2.0), 0.8),
           "patio": ("Patio", (5.5, 4.5), 0.5), "vereda": ("Vereda", (13.0, 1.0), 0.6),
           "salida": ("Salida", (69.0, 1.0), 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (hacia donde mira el frente de la casa)."""
    k = pz.get("tamano", 1)
    return R_PATIO * k, R_PATIO * k, math.radians(pz.get("rumbo", 0))
