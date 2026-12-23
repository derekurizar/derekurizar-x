"""Pieza «tortugario»: un tortugario genérico del Pacífico junto a la playa (escenario). Centrada en `lugar` (el centro
del vivero) y orientada por `rumbo` (u: del vivero hacia el mar, perpendicular a la costa; v: a su izquierda, a lo largo
de la costa). Todo en METROS × `tamano`.

- El vivero (13 × 9 m) con suelo de arena, paredes de media altura (block calado y malla) y techo de sombra; dentro, las
  hileras de huecos: 6 hileras de 12 (HILERAS_V × columnas desde COL_U0 cada COL_PASO m), sembradas en orden.
- Su RELIEVE (`_alturas`): el piso del lugar, un plano a BASE m en un círculo de R_LUGAR m (la duna y el mar los dibuja
  el módulo encima de ese piso).
- `_recorte` (con `suelo: true`): la huella del lugar.
- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): vivero, entrada, hueco (el que emerge), hilera (la primera),
  techo (con lev), playa, mar, kiosco, duna.
La misma traza vive en video/maqueta/piezas/tortugario.js (HILERAS_V, COL_U0, COL_PASO, NCOL, R_LUGAR).
Resuelta: {x, y, rumbo, tamano, huecos, sembrar, emerger, hueco_emerger, personas, crias, techo, personajes, kiosco,
semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

BASE, R_LUGAR = 0.12, 60.0
HILERAS_V = [0.9, -0.9, 2.0, -2.0, 3.1, -3.1]
COL_U0, COL_PASO, NCOL = -5.4, 0.8, 12
NSLOT = len(HILERAS_V) * NCOL


def slot_uv(i):
    i = max(0, min(NSLOT - 1, int(i)))
    return COL_U0 + COL_PASO * (i % NCOL), HILERAS_V[i // NCOL]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    num = lambda k, d: float(p.get(k, d) if p.get(k) is not None else d)
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": num("rumbo", 0), "tamano": num("tamano", 1),
         "huecos": int(num("huecos", 36)), "sembrar": num("sembrar", 1), "emerger": num("emerger", 0),
         "hueco_emerger": int(num("hueco_emerger", 10)), "personas": int(num("personas", 3)), "crias": int(num("crias", 10)),
         "techo": num("techo", 0.5), "kiosco": bool(p.get("kiosco", True)), "semilla": int(num("semilla", 1))}
    r["huecos"] = max(1, min(NSLOT, r["huecos"]))
    r["hueco_emerger"] = max(0, min(r["huecos"] - 1, r["hueco_emerger"]))
    r["personajes"] = bool(p.get("personajes", True))
    r["usa"] = ["vecino_urbano", "vecina_urbana", "persona"] if r["personajes"] else ["persona"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    r["_alturas"] = [RL.plano([mundo(R_LUGAR * math.cos(2 * math.pi * i / 48), R_LUGAR * math.sin(2 * math.pi * i / 48))
                               for i in range(48)], BASE * k)]
    r["_recorte"] = {"x": r["x"], "y": r["y"], "r": round(R_LUGAR * k, 2), "suelo": True}
    hu, hv = slot_uv(r["hueco_emerger"])
    lug = {"vivero": ("Vivero", (0.0, 0.0), 0.9, 0), "entrada": ("Entrada", (6.8, 0.0), 0.6, 0),
           "hueco": ("Hueco", (hu, hv), 0.7, 0), "hilera": ("Hilera", (COL_U0 + COL_PASO * (NCOL - 1) / 2, HILERAS_V[0]), 0.6, 0),
           "techo": ("Techo de sombra", (-3.2, 0.0), 0.5, 2.4), "playa": ("Playa", (16.0, 0.0), 0.5, 0),
           "mar": ("Mar", (32.0, 0.0), 0.4, 0), "kiosco": ("Kiosco", (11.0, -8.0), 0.4, 0),
           "duna": ("Duna", (-17.0, 0.0), 0.4, 0)}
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
    """Medio largo, medio ancho (m) y el rumbo en radianes (del vivero hacia el mar)."""
    k = pz.get("tamano", 1)
    return R_LUGAR * k, R_LUGAR * k, math.radians(pz.get("rumbo", 0))
