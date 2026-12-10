"""Pieza «radiobase»: un pueblo cualquiera bajo una radiobase genérica, centrado en `lugar` (el centro de la plaza) y
orientado por `rumbo` (u: de la torre hacia la plaza; v: a su izquierda). Todo en METROS locales (u, v) × `tamano`; la
misma traza vive en video/maqueta/piezas/radiobase.js (TORRE, CASETA, la plaza, el que tiene el celular a la mano).

- Su RELIEVE (`_alturas`): el piso del pueblo, un plano a 0.05 m sobre el suelo del mundo, y la plaza 0.18 m
  más arriba (la gente de otros los pisa).
- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): plaza (el centro), torre (a media torre), antenas
  (las antenas sectoriales, arriba), caseta (la caseta de equipos), mano (el celular de la persona del cierre, a la
  altura de las manos: para una cámara a 0.3–5 m) y barrio (las casas del otro lado de la plaza).
Resuelta: {x, y, rumbo, tamano, personas, torres_lejos, senal, cubrir, pantallas, apagadas, alcance, mano_pantalla,
semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.05
EXT = 64.0                      # medio lado del piso del pueblo (m)
TORRE = (-32.0, 2.0)            # la torre de celosía
CASETA = (-27.5, -3.6)          # la caseta de equipos
H_ANT = 27.0                    # la altura de las antenas
MANO = (6.0, -1.5)              # dónde está parada la persona del cierre (mira al norte local: +v)
PH = 0.18                       # la plaza, sobre la calle
PL = 13.4                       # medio lado de la plaza
PG = 1.12                       # la gente va un poco más grande para leerse


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "personas": int(p["personas"]), "torres_lejos": int(p["torres_lejos"]), "senal": float(p["senal"]),
         "cubrir": float(p["cubrir"]), "pantallas": float(p["pantallas"]), "apagadas": float(p["apagadas"]),
         "alcance": float(p["alcance"]), "mano_pantalla": str(p["mano_pantalla"]), "semilla": int(p["semilla"]),
         "usa": ["persona"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    r["_alturas"] = [RL.plano([mundo(u, v) for u, v in ((-EXT, -EXT), (EXT, -EXT), (EXT, EXT), (-EXT, EXT))], BASE * k),
                     RL.plano([mundo(u, v) for u, v in ((-PL, -PL), (PL, -PL), (PL, PL), (-PL, PL))], (BASE + PH) * k)]
    mu, mv = MANO
    lug = {"plaza": ("Plaza", (0.0, 0.0), 0.6, 0.0),
           "torre": ("Torre", TORRE, 0.7, 14.0),
           "antenas": ("Antenas", TORRE, 0.7, H_ANT),
           "caseta": ("Caseta", CASETA, 0.5, 1.3),
           "mano": ("Celular", (mu, mv + 0.42 * PG), 0.6, PH + 1.02 * PG),
           "barrio": ("Casas", (28.0, 0.0), 0.5, 2.0)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][i] = d
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (de la torre hacia la plaza)."""
    k = pz.get("tamano", 1)
    return EXT * k, EXT * k, math.radians(pz.get("rumbo", 0))
