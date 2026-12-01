"""Pieza «escenaacordonada»: una cuadra GENÉRICA de colonia con un tramo de calle acordonado, centrada en `lugar` (el
centro del cordón) y orientada por `rumbo` (u: a lo largo de la calle; v: a su izquierda). Todo en METROS locales (u, v)
× `tamano`; la misma traza vive en video/maqueta/piezas/escenaacordonada.js.

- Su RELIEVE (`_alturas`): el piso de la pieza, un plano a 0.05 m sobre el suelo del mundo (lo pisan los que se mueven).
- `_recorte` (con `suelo: true`): la huella de la cuadra; `calles` y los suelos de la receta no se dibujan dentro.
- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): cinta, centro, patrulla, tecnicos, mando, vecinos,
  prensa, esquina, calle y, con `ambulancia`, ambulancia.
Resuelta: {x, y, rumbo, tamano, agentes, tecnicos, vecinos, prensa, patrullas, moto, ambulancia, transito, marcadores,
semilla, usa}. Nunca dibuja el hecho, un cuerpo, un bulto, sangre ni un arma: solo el lugar acordonado."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.05
U0, U1, V0, V1 = -46.0, 62.0, -17.0, 17.0
LUGARES = {"centro": ("Centro del cordón", (0.0, 0.0), 0.8, 0.0),
           "cinta": ("La cinta", (-9.3, 0.0), 0.7, 1.0),
           "patrulla": ("Patrulla", (-14.5, -1.0), 0.6, 0.0),
           "tecnicos": ("Técnicos", (0.0, 0.3), 0.7, 0.0),
           "mando": ("Puesto de mando", (5.0, -2.8), 0.5, 0.0),
           "vecinos": ("Vecinos", (-16.0, 4.9), 0.5, 0.0),
           "prensa": ("Prensa", (-11.8, -1.1), 0.4, 0.0),
           "esquina": ("Esquina", (45.0, 0.0), 0.5, 0.0),
           "calle": ("La calle", (-30.0, 0.0), 0.4, 0.0),
           "ambulancia": ("Ambulancia", (-28.0, 2.6), 0.4, 0.0)}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "agentes": int(p["agentes"]), "tecnicos": int(p["tecnicos"]), "vecinos": int(p["vecinos"]),
         "prensa": int(p["prensa"]), "patrullas": int(p["patrullas"]), "moto": bool(p["moto"]),
         "ambulancia": bool(p["ambulancia"]), "transito": bool(p["transito"]), "marcadores": int(p["marcadores"]),
         "semilla": int(p["semilla"]), "usa": ["persona", "carro", "moto"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    hu = [mundo(u, v) for u, v in ((U0, V0), (U1, V0), (U1, V1), (U0, V1))]
    r["_alturas"] = [RL.plano(hu, BASE * k)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in hu for c in q], "suelo": True}]
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in LUGARES.items():
        if i == "ambulancia" and not r["ambulancia"]:
            continue
        x, y = mundo(u, v)
        lu = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            lu["lev"] = round(lev * k, 3)
        r["_lugares"][i] = lu
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (a lo largo de la calle)."""
    k = pz.get("tamano", 1)
    return 54.0 * k, 17.0 * k, math.radians(pz.get("rumbo", 0))
