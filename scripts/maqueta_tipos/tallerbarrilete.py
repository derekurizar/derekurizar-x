"""Pieza «tallerbarrilete»: el taller de un barrilete gigante (patio techado con focos, el lienzo redondo en el suelo que se
colorea con pliegos de papel de china, la mesa de la goma, el haz de cañas contra el muro). Genérica: sin lugar real ni
grupo. Centrada en `lugar` (el centro del lienzo) y orientada por `rumbo` (u: hacia el muro de la casa; v: a su izquierda).
Todo en METROS locales (u, v).

- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): lienzo (su centro), borde (donde empieza el forro, el
  borde del frente), canas (el haz de cañas), mesa-goma (la mesa de la goma) y entrada (por donde entra quien trae cañas).
- Su RELIEVE (`_alturas`): el piso del patio, un plano a 0.1 m sobre el suelo del mundo (la gente lo pisa).
- Su CAMINO «<id>.canas»: de la entrada a la pila de cañas.
La misma cuenta vive en video/maqueta/piezas/tallerbarrilete.js (`medidas`).
Resuelta: {x, y, rumbo, diametro_m, gente, mujeres, colorear, forro, canas, techo, noche, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

BASE = 0.1


def medidas(D):
    R = D / 2.0
    return {"R": R, "uB": R + 4.2, "uF": -(R + 6), "vS": R + 4.4, "vHaz": -0.3 * R, "mesa": (0.3, R + 2.3)}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    D = min(22.0, max(4.0, float(p["diametro_m"])))
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "diametro_m": D,
         "gente": int(p["gente"]), "mujeres": int(p["mujeres"]), "colorear": float(p["colorear"]), "forro": float(p["forro"]),
         "canas": float(p["canas"]), "techo": float(p["techo"]), "noche": float(p.get("noche", 0) or 0), "semilla": int(p["semilla"]),
         "usa": ["persona", "mujer"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    G = medidas(D)
    R, uB, uF, vS = G["R"], G["uB"], G["uF"], G["vS"]
    r["_alturas"] = [RL.plano([mundo(uF, -vS), mundo(uB, -vS), mundo(uB, vS), mundo(uF, vS)], BASE * k)]
    hazU, LH = uB - 0.95, min(7.5, vS - 0.8)
    entrada = (uF - 6.5, -(vS - 1.7))
    ruta = [entrada, (uF + 1, -(vS - 1.7)), (hazU - 1.3, -(vS - 1.7)), (hazU - 1.0, G["vHaz"] - LH / 2 - 0.4)]
    r["_caminos"] = {p["id"] + ".canas": cadena([mundo(u, v) for u, v in ruta])}
    lug = {"lienzo": ("Lienzo", (0.0, 0.0), 0.9), "borde": ("Borde", (-R, 0.0), 0.6), "canas": ("Cañas", (hazU, G["vHaz"]), 0.6),
           "mesa-goma": ("Mesa de la goma", G["mesa"], 0.5), "entrada": ("Entrada", entrada, 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del lienzo hacia el muro del fondo)."""
    m = medidas(pz.get("diametro_m", 16))
    return (m["uB"] - m["uF"]) / 2 + 3, m["vS"] + 2, math.radians(pz.get("rumbo", 90))
