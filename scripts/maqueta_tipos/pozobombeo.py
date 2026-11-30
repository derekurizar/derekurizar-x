"""Pieza «pozobombeo»: un pozo mecánico de agua de ciudad, genérico, de cerca. Centrada en `lugar` (el centro del predio) y
orientada por `rumbo` (u: del pozo hacia el tanque y las casas; v: a su izquierda). METROS × `tamano`.

La pieza PUBLICA:
- `_alturas`: el predio (un plano a HL m) para que la gente quede encima;
- `_lugares` (también «<id>.<lugar>»): pozo, motor, caseta, transformador, tanque, casas, camino;
- `_caminos`: «<id>.calle» (la calle de las casas, a lo largo de u);
- `_recorte`: la huella del predio (calles no dibuja dentro).
La misma geometría vive en video/maqueta/piezas/pozobombeo.js (constantes con el mismo nombre).
Resuelta: {x, y, rumbo, tamano, personas, para_desde, vuelve_desde, vaciado_s, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HL = 0.3
PAD = (-36.0, 92.0, -38.0, 38.0)      # u0, u1, v0, v1
TQ_H = 22.0
UC = 28.0          # el centro del predio (el `lugar`) en u


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "personas": int(p["personas"]), "vaciado_s": float(p["vaciado_s"]), "semilla": int(p["semilla"]),
         "para_desde": None, "vuelve_desde": None}
    if p.get("para_desde") is not None:
        r["para_desde"] = float(p["para_desde"])
    if p.get("vuelve_desde") is not None:
        if r["para_desde"] is None or float(p["vuelve_desde"]) <= r["para_desde"]:
            X.avisos.append("%s: vuelve_desde sin un para_desde anterior: se ignora" % que)
        else:
            r["vuelve_desde"] = float(p["vuelve_desde"])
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
    lug = {"pozo": ("Pozo", (-3.0, 0.0), 0.9), "motor": ("Motor y bomba", (-3.0, 0.0), 0.6),
           "caseta": ("Caseta", (-17.0, 0.0), 0.7), "transformador": ("Transformador", (-9.0, 11.0), 0.6),
           "tanque": ("Tanque elevado", (26.0, 0.0), 0.8), "casas": ("Casas", (66.0, 0.0), 0.7),
           "camino": ("Camino", (-24.0, -22.0), 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    r["_lugares"]["tanque"]["lev"] = round(18.0 * k, 2)
    r["_caminos"] = {p["id"] + ".calle": cadena([mundo(u, 0.0) for u in range(40, 93, 4)])}
    c = mundo((u0 + u1) / 2, 0.0)
    r["_recorte"] = {"x": round(c[0], 2), "y": round(c[1], 2), "r": round(0.5 * math.hypot(u1 - u0, v1 - v0) * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u) y medio ancho (m), y el rumbo en radianes (centrada en el predio)."""
    k = pz.get("tamano", 1)
    return 64 * k, 38 * k, math.radians(pz.get("rumbo", 0))
