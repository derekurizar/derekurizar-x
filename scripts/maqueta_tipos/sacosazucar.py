"""Pieza «sacosazucar»: un patio genérico con sacos claros de 50 kg estibados en bloques de tarimas que suben con el
evento `crecer` (el módulo declara `crece: true`: el evento no dibuja su pila, la pieza lee el nivel). Centrada en `lugar`
(el centro de la estiba), orientada por `rumbo`; el andén con el camión y los estibadores queda hacia v− (a la derecha del
rumbo). Resuelta: {x, y, rumbo, largo_m, ancho_m, alto_m, inicio, acento, camion, personas, semilla, usa}. Ilustrativa: el
alto no respalda ninguna cifra (la medida va en la capa). El centro (M3D6/M3D9) es `lugar`."""
import math


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    camion = bool(p.get("camion", True))
    r = {"x": round(l["x"], 3), "y": round(l["y"], 3), "rumbo": float(p["rumbo"]),
         "largo_m": float(p["largo_m"]), "ancho_m": float(p["ancho_m"]), "alto_m": float(p["alto_m"]),
         "inicio": float(p["inicio"]), "acento": bool(p["acento"]), "camion": camion,
         "personas": int(p["personas"]) if camion else 0, "semilla": int(p["semilla"])}
    r["usa"] = ["persona"] if r["personas"] else []
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo y medio ancho del patio, en metros, y el rumbo en radianes."""
    return pz.get("largo_m", 14) / 2 + 4.25, pz.get("ancho_m", 7) / 2 + 5.3, math.radians(pz.get("rumbo", 0))
