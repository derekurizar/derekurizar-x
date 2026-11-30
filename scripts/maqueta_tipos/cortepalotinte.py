"""Pieza «cortepalotinte»: un campamento genérico de cortadores de palo de tinte en la orilla de un río de la costa
(barracas de paja, troncos rojizos apilados, hacheros, troncos que se ruedan al agua y bajan, un cayuco). Esquema: no
afirma forma, material, río ni cifra. Centrada en `lugar` (el centro del campamento) y orientada por `rumbo` (u: de la
tierra al río; v: a su izquierda, aguas abajo hacia +v). La orilla del agua está a UC m del lugar hacia `rumbo`.
METROS × `tamano`.

La pieza PUBLICA:
- `_alturas`: la tierra del campamento y la de la otra orilla (planos a HB m) y las rampas de lodo (perfiles);
- `_lugares` (también «<id>.<lugar>»): orilla (donde el rodadero llega al agua), rio, pila, campamento (el fogón),
  arbol (el que se tumba), barracas, otra_orilla;
- `_caminos`: «<id>.rio» (por el medio del río, aguas abajo) y «<id>.rodadero» (de la pila al agua).
La misma geometría vive en video/maqueta/piezas/cortepalotinte.js (constantes con el mismo nombre)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HA = 0.1
HB = 1.2
SL = 6.0
UT = 110.0
LV = 120.0
UO = 70.0
UC = 14.0
FUEGO = (-16.0, 3.0)
ARB = (-20.0, -12.0)
PILA = (-8.2, -11.0)
VR = -6.5


def h_orilla(d):
    """La altura (m) a d metros de la línea del agua (d > 0: tierra adentro)."""
    if d <= -1.5:
        return HA - 0.3
    if d <= 0:
        return HA - 0.3 + 0.35 * (d + 1.5) / 1.5
    if d <= 2:
        return HA + 0.05 + 0.15 * d / 2
    if d <= SL:
        s = (d - 2) / (SL - 2)
        return HA + 0.2 + (HB - HA - 0.2) * s * s * (3 - 2 * s)
    return HB


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    t0 = p.get("arbol_cae_s")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "cortadores": int(p["cortadores"]), "troncos_rio": int(p["troncos_rio"]), "barracas": int(p["barracas"]),
         "arbol_cae_s": None if t0 is None else float(t0), "ancho_rio_m": float(p["ancho_rio_m"]),
         "semilla": int(p["semilla"]), "usa": ["persona", "cayuco"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    WR = r["ancho_rio_m"]

    def mundo(u, v):
        return [r["x"] + ((u + UC) * ux - v * uy) * k, r["y"] + ((u + UC) * uy + v * ux) * k]

    campos = [RL.plano([mundo(-UT, -LV), mundo(-SL, -LV), mundo(-SL, LV), mundo(-UT, LV)], HB * k),
              RL.plano([mundo(WR + SL, -LV), mundo(WR + UO, -LV), mundo(WR + UO, LV), mundo(WR + SL, LV)], HB * k)]
    for d in (0.4, 1.4, 2.4, 3.4, 4.4, 5.4):
        z = h_orilla(d) * k
        campos.append(RL.perfil([mundo(-d, -LV) + [z], mundo(-d, LV) + [z]], 0.6 * k))
        campos.append(RL.perfil([mundo(WR + d, -LV) + [z], mundo(WR + d, LV) + [z]], 0.6 * k))
    r["_alturas"] = campos

    lug = {"orilla": ("Orilla", (0.5, VR), 0.8), "rio": ("Río", (WR / 2, 0.0), 0.6), "pila": ("Pila", PILA, 0.8),
           "campamento": ("Campamento", FUEGO, 0.7), "arbol": ("Árbol", ARB, 0.6), "barracas": ("Barracas", (-22.0, 4.0), 0.5),
           "otra_orilla": ("Otra orilla", (WR + 8.0, 0.0), 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    r["_caminos"] = {p["id"] + ".rio": cadena([mundo(WR / 2, v) for v in range(-110, 111, 10)]),
                     p["id"] + ".rodadero": cadena([mundo(u, VR) for u in (-8.0, -6.0, -4.0, -2.0, 0.0, 2.0)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u, de la tierra a la otra orilla) y medio ancho (m), y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (pz.get("ancho_rio_m", 40) / 2 + 45) * k, 120 * k, math.radians(pz.get("rumbo", 0))
