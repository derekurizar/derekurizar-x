"""Pieza «asfaltado»: una carretera de dos carriles en obra, GENÉRICA (esquema, sin lugar, nombre ni empresa), centrada en
`lugar` y orientada por `rumbo` (u: el sentido en que avanza la obra; v: a su izquierda). Metros de maqueta. La plancha de
la pavimentadora va de u = −largo/2 a +largo/2 con la fase «asfaltar» (sin evento, `avance`).

PUBLICA los lugares inicio, fin, obra y frente (la plancha con `avance`) y los caminos «<id>.carril-1» (a la derecha, en el
sentido de la obra) y «<id>.carril-2». La misma geometría vive en video/maqueta/piezas/asfaltado.js."""
import math

from maqueta_tipos.esquema import cadena

EXT = 45.0
HG = 0.64
NOMBRES = {"inicio": "Inicio del tramo", "fin": "Fin del tramo", "obra": "Obra", "frente": "Pavimentadora"}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0) or 0),
         "largo_m": float(p.get("largo_m", 160) or 160), "avance": float(p.get("avance", 0.4)),
         "pipa": bool(p.get("pipa", True)), "personas": int(p.get("personas", 5)),
         "rastrillos": bool(p.get("rastrillos", False)), "semilla": int(p.get("semilla", 1))}
    r["usa"] = ["persona"] + (["pipa"] if r["pipa"] else [])
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    LH = r["largo_m"] / 2

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    uP = -LH + 2 * LH * max(0.0, min(1.0, r["avance"]))
    sitios = {"inicio": (-LH, 0.0, 1.0, 0.5), "fin": (LH, 0.0, 1.0, 0.5), "obra": (0.0, 0.0, 1.0, 0.6),
              "frente": (uP + 3.0, 0.0, 2.5, 0.8)}
    r["_lugares"] = {}
    for i, (u, v, lev, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": round((HG + lev) * k, 2)}
    us = [-LH - EXT + 8 * i for i in range(int((2 * LH + 2 * EXT) // 8) + 1)]
    r["_caminos"] = {p["id"] + ".carril-1": cadena([mundo(u, -1.8) for u in us]),
                     p["id"] + ".carril-2": cadena([mundo(u, 1.8) for u in reversed(us)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    return pz.get("largo_m", 160) / 2 + EXT, 44.0, math.radians(pz.get("rumbo", 0))
