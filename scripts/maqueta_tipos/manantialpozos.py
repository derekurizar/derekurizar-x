"""Pieza «manantialpozos»: un campo de pozos genérico de una empresa de agua, en dos épocas (antes: el primer pozo brota
solo; hoy: todos con bomba). Centrada en `lugar` y orientada por `rumbo` (u: de los pozos al tanque, la casa de máquinas y
la tubería que sale a la ciudad; v: a su izquierda). METROS × `tamano`.

La pieza PUBLICA:
- `_alturas`: el campo (un plano a HL m) para que la gente quede encima;
- `_lugares` (también «<id>.<lugar>»): campo, surgente (el pozo que brotaba), pozos, tanque, casa, tuberia, camino;
- `_caminos`: «<id>.camino» (el camino de terracería de afuera, a lo largo de u);
- `_recorte`: la huella del campo (calles no dibuja dentro).
La misma geometría vive en video/maqueta/piezas/manantialpozos.js (constantes con el mismo nombre).
Resuelta: {x, y, rumbo, tamano, pozos, epoca, cambia_desde, personas, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HL = 0.3
PAD = (-80.0, 92.0, -54.0, 48.0)      # u0, u1, v0, v1
UC = 6.0
SLOT0 = (-14.0, -16.0)                 # el pozo surgente
ROAD_OUT = -47.0


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "pozos": max(4, min(13, int(p["pozos"]))), "epoca": p.get("epoca") or "hoy", "personas": int(p["personas"]),
         "semilla": int(p["semilla"]), "cambia_desde": None}
    if p.get("cambia_desde") is not None:
        if r["epoca"] != "antes":
            X.avisos.append("%s: cambia_desde solo vale con epoca «antes» (pasa de antes a hoy): se ignora" % que)
        else:
            r["cambia_desde"] = float(p["cambia_desde"])
    r["usa"] = ["persona"] if r["personas"] else []
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        u = u - UC
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    u0, u1, v0, v1 = PAD
    r["_alturas"] = [RL.plano([mundo(u0, v0), mundo(u1, v0), mundo(u1, v1), mundo(u0, v1)], HL * k)]
    lug = {"campo": ("Campo de pozos", (-36.0, 0.0), 0.9), "surgente": ("Pozo", SLOT0, 0.9),
           "pozos": ("Pozos", (-40.0, 0.0), 0.7), "tanque": ("Tanque", (16.0, 0.0), 0.8),
           "casa": ("Casa de máquinas", (44.0, 0.0), 0.7), "tuberia": ("Tubería a la ciudad", (76.0, 1.5), 0.7),
           "camino": ("Camino", (0.0, ROAD_OUT), 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    r["_caminos"] = {p["id"] + ".camino": cadena([mundo(u, ROAD_OUT) for u in range(-78, 91, 6)])}
    c = mundo((u0 + u1) / 2, (v0 + v1) / 2)
    r["_recorte"] = {"x": round(c[0], 2), "y": round(c[1], 2), "r": round(0.5 * math.hypot(u1 - u0, v1 - v0) * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u) y medio ancho (m), y el rumbo en radianes (centrada en el campo)."""
    k = pz.get("tamano", 1)
    return 86 * k, 51 * k, math.radians(pz.get("rumbo", 0))
