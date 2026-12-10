"""Pieza «catedralobra»: la catedral de una ciudad colonial nueva vista de cerca, EN OBRA y por FASES, en el lado oriente de una
plaza de tierra (genérica: no es la Catedral Metropolitana ni ningún templo identificado). Centrada en `lugar` (el centro de
la fachada, al pie) y orientada por `rumbo` (u: hacia donde mira la fachada, donde queda la plaza; v: a su izquierda). Todo
en METROS locales (u, v) × `tamano`.

- La fase «obra» (la escribe el evento `fase`; sin él vale el parámetro `obra`): 0 cimientos y criptas; 0.4 muros a media
  altura con andamios, la cabria con su polea y los obreros; 0.7 estrenada (la nave cerrada, la cúpula, la fachada SIN
  campanarios ni espadaña, sin andamios: los vecinos entran por la puerta lateral); 1 los dos campanarios y la espadaña.
- La pieza PUBLICA sus lugares (`_lugares`, con `lev`; siempre también «<id>.<lugar>»): fachada, puerta (la lateral),
  campanarios, andamio, plaza, arzobispal, cupula, obra (el taller de los canteros) y llegada (donde para la carreta).
- Su RELIEVE (`_alturas`): el piso del lugar, un plano a 0.12 m en un círculo de 112 m (la gente y los vehículos de otros lo
  pisan); `_recorte` (con `suelo: true`): esa huella, para que las calles y los suelos de la receta no se dibujen dentro.
- Sus CAMINOS: «<id>.llegada» (de la orilla de la plaza al taller: por donde entra la carreta) y «<id>.procesion» (de la plaza
  a la puerta lateral: por donde entran los vecinos el día del estreno).
La misma traza vive en video/maqueta/piezas/catedralobra.js (CAMINO, PROCESION, SUELO_C, SUELO_R).
Resuelta: {x, y, rumbo, tamano, obra, obreros, carretas, mulas, vecinos, casas, arzobispal_desde, llegada_s, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

BASE = 0.12
SUELO_C, SUELO_R = (22.0, 0.0), 112.0          # el piso del lugar: un círculo de 112 m con centro 22 m delante de la fachada
CAMINO = ((118.0, -30.0), (92.0, -31.5), (64.0, -30.0), (40.0, -29.0), (22.0, -28.0))
PROCESION = ((78.0, -22.0), (40.0, -20.0), (6.0, -19.5), (-10.0, -18.6), (-12.25, -15.2), (-12.25, -12.6))
SITIOS = {   # id: (nombre, u, v, lev, peso)
    "fachada": ("Fachada", 1.0, 0.0, 8.0, 0.9),
    "puerta": ("Puerta lateral", -12.25, -13.6, 2.5, 0.6),
    "campanarios": ("Campanarios", -4.25, 0.0, 24.0, 0.7),
    "andamio": ("Andamio", 2.5, -6.0, 6.0, 0.6),
    "plaza": ("Plaza", 54.0, 0.0, 0.0, 0.6),
    "arzobispal": ("Palacio arzobispal", -2.0, 34.0, 3.0, 0.5),
    "cupula": ("Cúpula", -39.0, 0.0, 26.0, 0.5),
    "obra": ("Canteros", 15.5, -22.0, 1.5, 0.5),
    "llegada": ("Llegada de la carreta", 24.0, -28.1, 1.0, 0.4),
}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "obra": float(p["obra"]), "obreros": int(p["obreros"]), "carretas": int(p["carretas"]), "mulas": int(p["mulas"]),
         "vecinos": int(p["vecinos"]), "casas": int(p["casas"]), "arzobispal_desde": float(p["arzobispal_desde"]),
         "llegada_s": float(p["llegada_s"]), "semilla": int(p["semilla"]), "usa": ["persona"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    cu, cv = SUELO_C
    circ = [mundo(cu + SUELO_R * math.cos(2 * math.pi * i / 48), cv + SUELO_R * math.sin(2 * math.pi * i / 48)) for i in range(48)]
    r["_alturas"] = [RL.plano(circ, BASE * k)]
    cx, cy = mundo(cu, cv)
    r["_recorte"] = {"x": round(cx, 2), "y": round(cy, 2), "r": round(SUELO_R * k, 2), "suelo": True}
    r["_caminos"] = {p["id"] + ".llegada": cadena([mundo(u, v) for u, v in CAMINO]),
                     p["id"] + ".procesion": cadena([mundo(u, v) for u, v in PROCESION])}
    r["_lugares"] = {}
    for i, (nombre, u, v, lev, peso) in SITIOS.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u), medio ancho (m) y el rumbo en radianes (hacia donde mira la fachada)."""
    k = pz.get("tamano", 1)
    return SUELO_R * k, SUELO_R * k, math.radians(pz.get("rumbo", 0))
