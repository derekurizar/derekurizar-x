"""Pieza «ingeniocorte»: un ingenio azucarero GENÉRICO que se abre como juguete (esquema), centrado en `lugar` y orientado
por `rumbo` (hacia dónde mira el frente). Huella ≈ 24 × 40 m de patio de fábrica por `tamano`, más el patio de caña (v−)
y el camino con la báscula (u+): caja ≈ 43 × 60 m. Resuelta: {x, y, rumbo, tamano, abierto, abrir_desde, abrir_s, personas,
humo, lamparas, lamparas_desde, patio_cana, semilla, usa}.

Publica las ESTACIONES como lugares con nombre (`_lugares`: «<id>» y «<pieza>.<id>»; uno de mundo.lugares con el mismo id
manda) y el camino «entrada» (`_caminos`: de la punta del camino a la báscula y al volteo, también «<pieza>.entrada»). El
centro (M3D6/M3D9) es `lugar`."""
import math

from maqueta_tipos.esquema import cadena

# (u, v) en metros: u hacia el frente, v a su izquierda. La línea va de la báscula (u+, v−) por la nave de molienda hacia
# v+, cruza a las calderas y la turbina y vuelve por la nave del fondo hacia v− hasta el ensacado.
ESTACIONES = {
    "bascula": ("Báscula", 19.0, -28.0),
    "descarga": ("Descarga", 6.0, -21.5),
    "picado": ("Picado", 6.0, -12.0),
    "molinos": ("Molinos", 6.0, -3.5),
    "calderas": ("Calderas", 6.0, 8.2),
    "turbina": ("Turbina", 6.0, 14.8),
    "chimenea": ("Chimenea", 0.0, 10.5),
    "clarificador": ("Clarificador", -6.0, 14.0),
    "evaporadores": ("Evaporadores", -6.0, 4.6),
    "tachos": ("Tachos", -6.0, -2.0),
    "centrifugas": ("Centrífugas", -6.0, -7.75),
    "secadora": ("Secadora", -6.0, -13.0),
    "ensacado": ("Ensacado", -6.4, -16.8),
    "patio": ("Patio de caña", -4.0, -30.0),
}
ALTURA = {"chimenea": 14.0, "molinos": 2.0, "calderas": 3.5, "evaporadores": 3.0, "tachos": 3.5}
ENTRADA = [(31.0, -28.0), (20.0, -28.0), (13.0, -28.0), (10.5, -27.2), (8.5, -25.6), (5.5, -25.4)]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "abierto": float(p["abierto"]), "abrir_desde": None, "abrir_s": float(p["abrir_s"]),
         "personas": int(p["personas"]), "humo": float(p["humo"]), "lamparas": bool(p["lamparas"]),
         "lamparas_desde": float(p["lamparas_desde"]), "patio_cana": float(p["patio_cana"]), "semilla": int(p["semilla"])}
    if p.get("abrir_desde") is not None:
        r["abrir_desde"] = float(p["abrir_desde"])
        if r["abierto"] >= 1:
            X.avisos.append("%s: abrir_desde con abierto = 1: ya está abierto, no se ve abrir" % que)
    r["usa"] = ["persona"] if r["personas"] else []
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k, a = r["tamano"] / um, math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    lug = {}
    for i, (nombre, u, v) in ESTACIONES.items():
        x, y = mundo(u, v)
        lug[i] = {"nombre": nombre, "x": x, "y": y, "peso": 0.5}
        if i in ALTURA:
            lug[i]["lev"] = ALTURA[i] * k
    r["_lugares"] = lug
    cam = cadena([mundo(u, v) for u, v in ENTRADA])
    r["_caminos"] = {"entrada": cam, p["id"] + ".entrada": cam}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
