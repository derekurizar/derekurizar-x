"""Pieza «rooftopplaza»: el escenario de una plaza GENÉRICA al aire libre en lo alto de un edificio (en metros reales ×
tamano), centrada en `lugar` y orientada por `rumbo` (u: hacia el rumbo; v: a su izquierda). La losa queda `alto_m` sobre el
suelo del mundo y mide 88 × 74 m (u −44…44, v −36…38); la plaza abierta, 56 × 44 m (u ±28, v ±22); los restaurantes en L al
norte (v ≥ 24) y al oeste (u ≤ −30); los accesos al este (elevadores en u 34.6, gradas desde abajo en v 16–19, gradas al
segundo nivel en v −15…−18); el mirador al sur (v −27…−36).
Publica su RELIEVE (`_alturas`: la losa como un plano a alto_m, para que la gente y lo que traigan otros queden encima), su
huella (`_recorte`) y sus LUGARES: plaza, terrazas, terrazas_oeste, elevadores, gradas, gradas_segundo, segundo_nivel,
techo y mirador.
Resuelta: {x, y, rumbo, tamano, alto_m, cerrar, opacidad_techo, mesas, meseros, gente, personajes, entorno, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

LUGARES = {"plaza": ("Plaza", 0.0, 0.0, 1.0), "terrazas": ("Terrazas", 0.0, 17.5, 0.8),
           "terrazas_oeste": ("Terrazas del oeste", -23.8, -4.0, 0.6), "elevadores": ("Elevadores", 34.6, 0.0, 0.7),
           "gradas": ("Gradas eléctricas", 36.0, 17.5, 0.7), "gradas_segundo": ("Gradas al segundo nivel", 36.0, -16.5, 0.5),
           "segundo_nivel": ("Segundo nivel", 0.0, 25.0, 0.6), "techo": ("Techo retráctil", 0.0, 0.0, 0.6),
           "mirador": ("Mirador", 0.0, -30.0, 0.5)}
LOSA = [(-44.0, -36.0), (44.0, -36.0), (44.0, 38.0), (-44.0, 38.0)]
COMENSALES = ["ejecutiva", "ejecutivo", "vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "oficinista", "anciana"]
MESEROS = ["comerciante", "vecino_urbano"]
LLEGAN = ["vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "universitario", "ejecutiva", "ejecutivo", "nina",
          "anciano", "nino"]


def _geom(p, l, um):
    r = math.radians(float(p["rumbo"]))
    ux, uy, K = math.cos(r), math.sin(r), float(p["tamano"]) / um

    def W(u, v):
        return [round(l["x"] + (u * ux - v * uy) * K, 3), round(l["y"] + (u * uy + v * ux) * K, 3)]
    return W


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)), "tamano": float(p.get("tamano", 1)),
         "alto_m": float(p.get("alto_m", 26)), "cerrar": float(p.get("cerrar", 0)),
         "opacidad_techo": min(1.0, max(0.0, float(p.get("opacidad_techo", 0.15)))), "mesas": int(p.get("mesas", 22)),
         "meseros": int(p.get("meseros", 3)), "gente": int(p.get("gente", 12)),
         "personajes": bool(p.get("personajes", True)), "entorno": bool(p.get("entorno", True)), "semilla": int(p.get("semilla", 1))}
    usa = set()
    if r["mesas"] or r["gente"]:
        usa.add("persona")
    if r["personajes"]:
        if r["mesas"]:
            usa.update(COMENSALES)
            if r["meseros"]:
                usa.update(MESEROS)
        if r["gente"]:
            usa.update(LLEGAN)
    if usa:
        r["usa"] = sorted(usa)
    if r["meseros"] and not r["mesas"]:
        X.avisos.append("%s: hay meseros pero ninguna mesa: no salen" % que)
    W = _geom(r, l, um)
    esq = [W(u, v) for u, v in LOSA]
    k = r["tamano"] / um
    r["_alturas"] = [RL.plano(esq, r["alto_m"] * k)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in esq for c in q]}]
    r["_lugares"] = {}
    for kk, (nom, u, v, peso) in LUGARES.items():
        x, y = W(u, v)
        r["_lugares"][kk] = {"nombre": nom, "x": x, "y": y, "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return 44 * k, 37 * k, math.radians(pz.get("rumbo", 0))
