"""Pieza «congresopleno»: un palacio legislativo GENÉRICO de ciudad (un esquema, no el plano real de ningún hemiciclo),
centrado en `lugar` (el centro de la sala del pleno) y orientado por `rumbo` (u: de la sala hacia la avenida; v: a su
izquierda). Todo en METROS locales (u, v) × `tamano`; la misma traza vive en video/maqueta/piezas/congresopleno.js
(la sala, el hemiciclo en gradas, la Junta, la pantalla, el palco, el bloque de la fachada, la banqueta y la avenida).

- Su RELIEVE (`_alturas`): el piso del palacio (la sala y el bloque de la fachada), un plano a FL m sobre el suelo del
  mundo, y la banqueta y la plaza del frente, otro a 0.15 m (quien camina por ahí las pisa).
- `_recorte` (con `suelo: true`): la huella entera (el palacio, su plaza, la banqueta y la avenida que dibuja ella misma);
  `calles` y los suelos de la receta no se dibujan dentro.
- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): fachada, entrada, calle, banqueta, terraza,
  hemiciclo, curules, junta, presidencia, tribuna, pantalla, palco, palco-diplomatico y puerta (con su `lev`).
Resuelta: {x, y, rumbo, tamano, curules, abierto, publico, ujieres, transeuntes, semilla, usa}."""
import json
import math
import os

import maqueta_escena as ME
from maqueta_tipos import _relieve as RL

_FICHA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "video", "maqueta", "piezas", "congresopleno.json")


def _contiene():
    try:
        with open(_FICHA, encoding="utf-8") as f:
            return list(json.load(f).get("contiene") or [])
    except (OSError, ValueError):
        return []

FL = 1.2                       # el piso del palacio sobre la banqueta (m)
U0, U1, V0, V1 = -12.0, 46.5, -27.0, 27.0
UC, R0, DR, H0, DH = -5.5, 6.5, 1.7, 0.2, 0.4


def filas(n):
    return max(3, min(8, int(math.floor(n / 24.0 + 0.5))))


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "curules": int(p["curules"]), "abierto": bool(p["abierto"]), "publico": int(p["publico"]),
         "ujieres": int(p["ujieres"]), "transeuntes": int(p["transeuntes"]), "semilla": int(p["semilla"]),
         "usa": ["persona", "mujer", "carro", "bus"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    nf = filas(r["curules"])
    alto = H0 + DH * (nf - 1)               # la grada de arriba (el pasillo de la puerta)
    hu = [mundo(u, v) for u, v in ((U0, V0), (U1, V0), (U1, V1), (U0, V1))]
    r["_alturas"] = [
        RL.plano([mundo(u, v) for u, v in ((-11.4, -21.4), (23.5, -21.4), (23.5, 21.4), (-11.4, 21.4))], FL * k),
        RL.plano([mundo(u, v) for u, v in ((21.5, -25.0), (31.0, -25.0), (31.0, 25.0), (21.5, 25.0))], 0.15 * k),
    ]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in hu for c in q], "suelo": True}]
    lug = {
        "fachada": ("Fachada", (23.5, 0.0), 0.9, 7.0),
        "entrada": ("Entrada", (25.5, 0.0), 0.7, 0.8),
        "banqueta": ("Banqueta", (29.0, 0.0), 0.5, 0.2),
        "calle": ("Avenida", (37.0, 0.0), 0.5, 0.0),
        "terraza": ("Terraza", (18.5, 0.0), 0.5, 12.6),
        "hemiciclo": ("Hemiciclo", (2.0, 0.0), 0.9, FL + 1.0),
        "curules": ("Curules", (5.0, 0.0), 0.8, FL + alto * 0.6 + 0.8),
        "junta": ("Junta Directiva", (-8.0, 0.0), 0.8, FL + 1.6),
        "presidencia": ("Presidencia", (-8.3, 0.0), 0.6, FL + 2.4),
        "tribuna": ("Tribuna", (-4.9, 0.0), 0.5, FL + 1.0),
        "pantalla": ("Pantalla", (-11.0, 0.0), 0.8, FL + 6.6),
        "palco": ("Palco", (14.3, 0.0), 0.6, FL + 6.9),
        "palco-diplomatico": ("Palco diplomático", (-6.5, 20.3), 0.4, FL + 5.0),
        "puerta": ("Puerta", (15.4, 0.0), 0.6, FL + alto + 1.2),
    }
    # LAS PARTES CON VOLUMEN (`_cosas`, M3D15–M3D16): la huella no está centrada en `lugar` (el centro de la sala), así que
    # se publica como UNA parte con su centro real: el palacio, su plaza, la banqueta y la avenida
    cu, cv = (U0 + U1) / 2, (V0 + V1) / 2
    cx, cy = mundo(cu, cv)
    r["_cosas"] = [ME.cosas_pieza("congresopleno", cx, cy, (U1 - U0) * r["tamano"], (V1 - V0) * r["tamano"], 17.5 * r["tamano"], ux, uy,
                                  nivel="escenario", contiene=_contiene(), gente=True, animado=True, distancia_m=[10, 130])]
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (de la sala hacia la avenida), desde `lugar` (la huella va de
    u = −12 a 46.5: se da la mitad del largo mayor para que la caja la cubra entera)."""
    k = pz.get("tamano", 1)
    return 46.5 * k, 27.0 * k, math.radians(pz.get("rumbo", 0))
