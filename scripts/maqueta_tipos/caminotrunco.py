"""Pieza «caminotrunco»: un camino de tierra para carretas (genérico, siglo XIX) que pasa una loma con pinos, baja a tierra
baja y se ACABA contra la selva: la maleza lo cierra. Anclada en `lugar` (40 m antes del fin, donde pasa la escena) y orientada por `rumbo`
(u: hacia donde baja y se acaba; v: a su izquierda). En metros locales × `tamano`: el eje va de u = 40 − largo (el inicio, al
pie de la loma) a u = 40 (el fin, contra la selva) con `curvas` medias ondas de un seno (amplitud ≤ 14 m); la selva
ocupa de ahí 50 + 50·selva m más. La altura del camino es solo función de u (la misma de caminotrunco.js): 1 m al inicio,
sube la loma (14 m más) y baja a tierra baja (1 m).

Publica sus CAMINOS («<id>» y «<id>.camino»: del inicio al fin, para un actor), SU RELIEVE (`_alturas`: el lecho del camino
a su altura, así un actor o un flujo en él sube la loma) y sus LUGARES: inicio, loma (lo alto del camino), fin (donde se
acaba) y selva (el monte cerrado detrás del fin).
Resuelta: {x, y, rumbo, tamano, largo_m, curvas, arrieros, mulas, carreta, llegada_s, desde, selva, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HL = 14.0     # lo que sube la loma sobre la tierra baja (m)
H0 = 1.0      # el lecho del camino sobre el suelo en tierra baja (m)
ANCHO = 2.4   # medio ancho del lecho (m)


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def geom(largo, curvas):
    """(uA, uF, A, kk): el inicio, el fin, la amplitud y el número de onda del eje."""
    uA, uF = 40.0 - largo, 40.0
    n = int(curvas)
    kk = math.pi * n / largo if n else 0.0
    A = min(14.0, 1.0 / (40.0 * kk * kk)) if n else 0.0
    return uA, uF, A, kk


def hr(u, uA, Lr):
    return H0 + HL * liso(uA, uA + 0.25 * Lr, u) * (1 - liso(uA + 0.32 * Lr, uA + 0.8 * Lr, u))


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "largo_m": float(p["largo_m"]), "curvas": int(p["curvas"]), "arrieros": int(p["arrieros"]), "mulas": int(p["mulas"]),
         "carreta": bool(p.get("carreta", True)), "llegada_s": float(p["llegada_s"]), "desde": float(p["desde"]),
         "selva": float(p["selva"]), "semilla": int(p["semilla"])}
    if r["carreta"] and r["mulas"] == 0:
        X.avisos.append("%s: carreta sin mulas: la carreta queda quieta al final del camino" % que)
    r["usa"] = ["persona"] if r["arrieros"] else []
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    uA, uF, A, kk = geom(r["largo_m"], r["curvas"])
    Lr = uF - uA
    vc = lambda u: A * math.sin(kk * (u - uA))
    m = int(Lr / 4)
    us = [uA + Lr * i / m for i in range(m + 1)]
    eje = [mundo(u, vc(u)) for u in us]
    cad = cadena(eje)
    r["_caminos"] = {p["id"]: cad, p["id"] + ".camino": cad}
    suelo = getattr(S, "suelo_base", S.suelo)
    base0 = suelo(r["x"], r["y"])
    r["_alturas"] = [RL.perfil([[q[0], q[1], base0 - suelo(q[0], q[1]) + (hr(u, uA, Lr) + 0.05) * r["tamano"] / um]
                                for q, u in zip(cad, us)], (ANCHO + 0.3) * k)]
    # lo alto del camino (la cresta de la loma)
    uL = max(us, key=lambda u: hr(u, uA, Lr))
    SD = 50 + 50 * r["selva"]
    r["_lugares"] = {}
    for i, nombre, u, v, lev, peso in (("inicio", "Inicio del camino", uA + 0.04 * Lr, None, None, 0.5),
                                       ("loma", "Loma", uL, None, None, 0.5),
                                       ("fin", "Fin del camino", uF, None, None, 0.9),
                                       ("selva", "Selva", uF + SD * 0.5, vc(uF), 8.0, 0.6)):
        vv = vc(u) if v is None else v
        x, y = mundo(u, vv)
        r["_lugares"][i] = {"nombre": nombre, "x": x, "y": y, "peso": peso,
                            "lev": round(((hr(min(u, uF), uA, Lr) if lev is None else lev)) * r["tamano"] / um, 3)}
    return r


def tramos(pz):
    k, a = pz.get("tamano", 1), math.radians(pz.get("rumbo", 0))
    ux, uy = math.cos(a), math.sin(a)
    uA, uF, A, kk = geom(pz["largo_m"], pz["curvas"])
    out = []
    u = uA
    while u <= uF + 1e-6:
        v = A * math.sin(kk * (u - uA))
        out.append((pz["x"] + (u * ux - v * uy) * k, pz["y"] + (u * uy + v * ux) * k, False))
        u += 10.0
    return [out]


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return max(pz.get("largo_m", 320) - 40, 90 + 50 * pz.get("selva", 0.8)) * k, 100 * k, math.radians(pz.get("rumbo", 0))
