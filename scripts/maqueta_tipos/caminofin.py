"""Pieza «caminofin»: el FINAL de un camino de tierra para carretas (genérico, siglo XIX) visto de cerca, en un claro: el
lecho llega, se borra y lo cierra una pared de maleza con troncos caídos atravesados; detrás, la selva. La carreta con sus
mulas y las mulas cargadas llegan de frente a esa pared y se detienen en el claro; un arriero se da vuelta (`vuelta_s`) y
otro descarga una mula (`descarga_s`). Anclada en `lugar` = el fin del camino (el pie de la pared) y orientada por `rumbo`
(u: hacia donde va el camino; v: a su izquierda). En metros locales × `tamano`: el camino viene de u = −largo_m a u = 0;
la maleza y los troncos van de u ≈ −2 a u ≈ 8 y la selva de ahí 45 + 55·selva m más.

Publica sus CAMINOS («<id>» y «<id>.camino»: del inicio al fin, para un actor), su RELIEVE (`_alturas`: el lecho a su
altura) y sus LUGARES: inicio, claro (donde queda la recua), recua (la carreta detenida), fin (la pared) y selva.
Resuelta: {x, y, rumbo, tamano, largo_m, curva, arrieros, mulas, carreta, llegada_s, desde, troncos, selva, vuelta_s,
descarga_s, enfasis, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

H0 = 0.35     # el lecho del camino sobre el suelo del mundo (m)
ANCHO = 2.4   # medio ancho del lecho (m)


def vc(u, largo, curva):
    """v(u) del eje (la misma de caminofin.js): media onda (amplitud ≤ 6 m) que se endereza al llegar al fin."""
    A = 6.0 * max(0.0, min(1.0, curva))
    if u >= 0:
        return 0.0
    x = (u + largo) / largo          # 0 al inicio, 1 en el fin
    return A * math.sin(math.pi * x) * (1 - x) ** 0.5


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "largo_m": float(p["largo_m"]), "curva": float(p["curva"]), "arrieros": int(p["arrieros"]), "mulas": int(p["mulas"]),
         "carreta": bool(p.get("carreta", True)), "llegada_s": float(p["llegada_s"]), "desde": float(p["desde"]),
         "troncos": int(p["troncos"]), "selva": float(p["selva"]), "enfasis": float(p["enfasis"]), "semilla": int(p["semilla"]),
         "vuelta_s": float(p["vuelta_s"]) if p.get("vuelta_s") is not None else None,
         "descarga_s": float(p["descarga_s"]) if p.get("descarga_s") is not None else None}
    if r["carreta"] and r["mulas"] == 0:
        X.avisos.append("%s: carreta sin mulas: la carreta queda quieta frente a la pared" % que)
    if r["vuelta_s"] is not None and r["arrieros"] < 1:
        X.avisos.append("%s: vuelta_s sin arrieros: nadie se da vuelta" % que)
    if r["descarga_s"] is not None:
        cargadas = r["mulas"] - (min(2, r["mulas"]) if r["carreta"] else 0)
        if r["arrieros"] < 2 or cargadas < 1:
            X.avisos.append("%s: descarga_s pide 2 arrieros y una mula cargada (sin carreta o con más de 2 mulas): no se descarga" % que)
        elif r["descarga_s"] < r["llegada_s"] + 0.8:
            X.avisos.append("%s: descarga_s antes de que la recua se detenga (llegada_s + 0.8): empieza a descargar al llegar" % que)
    for c in ("vuelta_s", "descarga_s"):
        if r[c] is not None and r[c] < r["llegada_s"]:
            r[c] = r["llegada_s"] + (0.8 if c == "descarga_s" else 0.0)
    r["usa"] = ["persona"] if r["arrieros"] else []
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    L = r["largo_m"]
    m = max(8, int(L / 4))
    us = [-L + L * i / m for i in range(m + 1)]
    cad = cadena([mundo(u, vc(u, L, r["curva"])) for u in us])
    r["_caminos"] = {p["id"]: cad, p["id"] + ".camino": cad}
    suelo = getattr(S, "suelo_base", S.suelo)
    base0 = suelo(r["x"], r["y"])
    r["_alturas"] = [RL.perfil([[q[0], q[1], base0 - suelo(q[0], q[1]) + (H0 + 0.05) * r["tamano"] / um] for q in cad],
                               (ANCHO + 0.3) * k)]
    SD = 45 + 55 * r["selva"]
    E = r["enfasis"]
    r["_lugares"] = {}
    for i, nombre, u, lev, peso in (("inicio", "Inicio del camino", -0.92 * L, H0, 0.4),
                                    ("claro", "Claro", -14.0, H0, 0.6),
                                    ("recua", "Recua detenida", -3.0 - 4.5 * E, H0 + 1.2 * E, 0.8),
                                    ("fin", "Fin del camino", 0.0, H0 + 1.0, 0.9),
                                    ("selva", "Selva", 10 + SD * 0.45, 10.0, 0.6)):
        x, y = mundo(u, vc(u, L, r["curva"]))
        r["_lugares"][i] = {"nombre": nombre, "x": x, "y": y, "peso": peso, "lev": round(lev * r["tamano"] / um, 3)}
    return r


def tramos(pz):
    k, a = pz.get("tamano", 1), math.radians(pz.get("rumbo", 0))
    ux, uy = math.cos(a), math.sin(a)
    L, cv = pz["largo_m"], pz.get("curva", 0.4)
    out, u = [], -L
    while u <= 1e-6:
        v = vc(u, L, cv)
        out.append((pz["x"] + (u * ux - v * uy) * k, pz["y"] + (u * uy + v * ux) * k, False))
        u += 5.0
    return [out]


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (pz.get("largo_m", 110) + 55 + 55 * pz.get("selva", 0.8)) / 2 * k, 80 * k, math.radians(pz.get("rumbo", 0))
