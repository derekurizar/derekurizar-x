"""Pieza «tallermoldes»: el taller de moldes de una alfombra de aserrín (genérico, sin lugar ni familia real). Un cuarto
pequeño de una casa visto en corte (la mesa de dibujo con el boceto sobre cartón, el banco de calado con la sierra caladora
eléctrica, los moldes de distintos tamaños recostados contra el muro) y, al lado, el patio donde se cierne y se tiñe el
aserrín (un cernidor, recipientes con agua caliente y tinte, una estufa con su olla y los montones de colores).
Centrada en `lugar` y orientada por `rumbo` (u: hacia el frente abierto; v: a su izquierda). Todo en METROS locales (u, v).

- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): mesa (la mesa de dibujo), sierra (la lámina que se
  cala), pared (el muro de los moldes), molde-centro (el molde grande), toneles (los recipientes del tinte), cernidor,
  montones (los montones de colores) y entrada (el frente del patio).
- Su RELIEVE (`_alturas`): el piso del cuarto y del patio, un plano a 0.1 m sobre el suelo del mundo (la gente lo pisa).
La misma cuenta vive en video/maqueta/piezas/tallermoldes.js (`MEDIDAS`).
Resuelta: {x, y, rumbo, boceto, calado, tenido, colores, personas, mujeres, material, moldes, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.1
# el marco local (m): u de -3 (muro del fondo) a 3 (frente cortado); v de -7 (patio) a 7 (muro izquierdo del cuarto)
U0, U1, V0, V1 = -3.2, 3.15, -7.2, 7.2

LUGARES = {
    "mesa": ("Mesa de dibujo", (-0.8, 5.3), 0.7, 0.9),
    "sierra": ("Banco de calado", (-0.45, 2.3), 0.8, 0.9),
    "pared": ("Muro de los moldes", (-2.85, 2.4), 0.5, 0.9),
    "molde-centro": ("Molde de centro", (-2.65, 1.4), 0.6, 0.7),
    "toneles": ("Recipientes del tinte", (-2.2, -3.3), 0.7, 0.5),
    "cernidor": ("Cernidor", (0.3, -1.7), 0.6, 0.8),
    "montones": ("Montones de colores", (1.5, -4.6), 0.7, 0.2),
    "entrada": ("Entrada", (4.0, -3.5), 0.3, 0.0),
}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]),
         "boceto": float(p["boceto"]), "calado": float(p["calado"]), "tenido": float(p["tenido"]),
         "colores": int(p["colores"]), "personas": int(p["personas"]), "mujeres": int(p["mujeres"]),
         "material": str(p["material"]), "moldes": str(p["moldes"]), "semilla": int(p["semilla"]),
         "usa": ["persona", "mujer"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    r["_alturas"] = [RL.plano([mundo(U0, V0), mundo(U1, V0), mundo(U1, V1), mundo(U0, V1)], BASE * k)]
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in LUGARES.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 3)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (hacia el frente abierto)."""
    return (U1 - U0) / 2 + 1, (V1 - V0) / 2 + 1, math.radians(pz.get("rumbo", 270))
