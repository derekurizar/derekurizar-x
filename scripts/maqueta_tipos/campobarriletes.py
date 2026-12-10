"""Pieza «campobarriletes»: una cancha de pueblo (pasto, líneas, porterías, gradas bajas, un muro genérico al fondo) con UN
barrilete gigante redondo de papel de china de pie sobre parales, 0–4 barriletes menores detrás y el público a distancia.
Genérica: sin lugar real, sin diseños ni grupos reales. Centrada en `lugar` (el centro de la cancha) y orientada por `rumbo`
(u: hacia donde mira la cara del barrilete —y donde queda el público—; v: a su izquierda). Todo en METROS locales (u, v).

- La pieza PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): barrilete (el centro del lienzo de pie, con su
  `lev`), parales (al pie de los parales), borde (junto al borde del lienzo tendido, donde se ata), cana-rota (la caña que
  se parte, con su `lev`), publico (el centro del público) y cancha (el centro de la cancha).
- Su RELIEVE (`_alturas`): el piso de la cancha y su orilla, un plano a 0.08 m sobre el suelo del mundo.
La misma traza vive en video/maqueta/piezas/campobarriletes.js (UK, BASE, CANCHA, PISO)."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.08                      # el piso de la cancha: un plano a 0.08 m
UK = -20.0                       # el pie del barrilete grande (u)
PIE = 1.2                        # el borde de abajo del lienzo queda a 1.2 m del suelo
PISO = (-48.0, -68.0, 50.0, 68.0)  # u0, v0, u1, v1 del piso que la pieza publica
ANG_ROTA = math.radians(58)      # la caña que se parte: un rayo de la estructura, arriba a la izquierda (vista de frente)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "diametro_m": float(p["diametro_m"]),
         "fondo": int(p["fondo"]), "publico": float(p["publico"]), "levantado": float(p["levantado"]),
         "viento": float(p["viento"]), "semilla": int(p["semilla"]), "usa": ["persona"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    u0, v0, u1, v1 = PISO
    r["_alturas"] = [RL.plano([mundo(u0, v0), mundo(u1, v0), mundo(u1, v1), mundo(u0, v1)], BASE * k)]
    R = r["diametro_m"] / 2
    lug = {
        "barrilete": ("Barrilete", (UK, 0.0), 0.9, PIE + R),
        "parales": ("Parales", (UK - 0.7, 0.0), 0.6, 0.0),
        "borde": ("Borde", (UK + PIE + R, R + 1.2), 0.6, 0.0),
        "cana-rota": ("Caña", (UK - 0.35, -0.55 * R * math.cos(ANG_ROTA)), 0.6, PIE + R + 0.55 * R * math.sin(ANG_ROTA)),
        "publico": ("Público", (24.0, 0.0), 0.6, 0.0),
        "cancha": ("Cancha", (0.0, 0.0), 0.5, 0.0),
    }
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][i] = d
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (hacia donde mira el barrilete)."""
    return 49.0, 68.0, math.radians(pz.get("rumbo", 0))
