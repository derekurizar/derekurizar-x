"""Pieza «palovolador»: la plaza de un pueblo del altiplano en feria (piso de tierra y losas, casas bajas de teja, un templo
genérico al fondo, puestos de feria, árboles) con UN palo volador en el centro: el tronco asentado en una excavación con
estacas, la escalera de madera (`escalera`; sin ella suben por el tronco), el carrete que gira con el mecate enrollado y el marco cuadrado de cuatro maderas; los
voladores, la marimba con sus marimbistas y el público. Genérica: sin lugar real. Centrada en `lugar` (el pie del palo) y
orientada por `rumbo` (u: hacia la marimba y el frente; el templo en −u; v: a su izquierda). Todo en METROS locales (u, v).

- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): base (el pie del palo), punta (lev H), marco (lev HM),
  carrete, lazo (donde baja el mecate), marimba, publico, templo, plaza (el centro visto a media altura, para la cámara) y
  volador-N (de donde se lanza cada uno, junto a la punta).
- Su RELIEVE (`_alturas`): el piso de la plaza, la calle y las casas, un plano a 0.06 m sobre el suelo del mundo.
La misma traza vive en video/maqueta/piezas/palovolador.js (BASE, H, HM, PISO, TEMPLO, MARIMBA, ESC)."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.06
H = 24.0                      # largo de dibujo del palo (sin medida ni rótulo: la altura real está en disputa)
HM = H - 1.4                  # el marco
PISO = (-64.0, -64.0, 64.0, 64.0)   # u0, v0, u1, v1
TEMPLO_U = -36.0
MARIMBA = (10.0, -15.0)
ESC_TOP = H - 2.0


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "vista": p["vista"],
         "voladores": int(p["voladores"]), "vueltas": float(p["vueltas"]), "publico": int(p["publico"]),
         "marimba": bool(p["marimba"]), "templo": bool(p["templo"]), "escalera": bool(p.get("escalera", True)), "descenso": float(p["descenso"]),
         "semilla": int(p["semilla"]), "usa": ["persona"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    u0, v0, u1, v1 = PISO
    r["_alturas"] = [RL.plano([mundo(u0, v0), mundo(u1, v0), mundo(u1, v1), mundo(u0, v1)], BASE * k)]
    lug = {
        "base": ("Palo", (0.0, 0.0), 0.9, 0.0),
        "punta": ("Punta", (0.0, 0.0), 0.8, H),
        "marco": ("Marco", (0.0, 0.0), 0.7, HM),
        "carrete": ("Carrete", (0.0, 0.0), 0.7, H - 0.35),
        "lazo": ("Lazo", (3.0, 0.0), 0.6, H - 6.0),
        "marimba": ("Marimba", MARIMBA, 0.6, 1.0),
        "publico": ("Público", (16.0, 6.0), 0.5, 0.0),
        "plaza": ("Plaza", (0.0, 0.0), 0.5, 9.0),
    }
    if r["templo"]:
        lug["templo"] = ("Templo", (TEMPLO_U, 0.0), 0.5, 7.0)
    n = max(1, min(4, r["voladores"]))
    for i in range(n):
        at = math.pi / 2 + (i - (n - 1) / 2) * 0.75
        lug["volador-%d" % (i + 1)] = ("Volador", (0.62 * math.cos(at), 0.62 * math.sin(at)), 0.6, ESC_TOP + 0.35)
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
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    return 64.0, 64.0, math.radians(pz.get("rumbo", 0))
