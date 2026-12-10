"""Pieza «mesetaalta»: una altiplanicie genérica casi plana (pasto bajo, rocas claras entre el pasto, manchones de pino y
junípero, parcelas con cerco de piedra y agaves, casas chicas con su corral, ovejas con su pastora, una carretera con
carros) cuyo borde cae a un barranco hondo con un río abajo; del otro lado del barranco, la meseta sigue. Sin lugar real.
Centrada en `lugar` y orientada por `rumbo` (u: hacia el barranco; v: a su izquierda, a lo largo del borde). Todo en
METROS locales (u, v) × `tamano`.

- EL TERRENO (la misma cuenta que mesetaalta.js → geo): la meseta a HF + P sobre el suelo del mundo (P =
  `profundidad_barranco`), con ondas de pocos metros; el borde en u = UE(v) (≈ 200 m del centro); el barranco con su
  río en u = UC(v) = UE(v) + WT, paredes empinadas (no verticales) y fondo a HF; del otro lado la meseta sigue un poco
  más baja. Fuera del recuadro baja a cero en FD.
- La pieza PUBLICA su relieve (`_alturas`): una malla del terreno y el perfil de la carretera.
- Sus LUGARES: meseta, borde, barranco, rio, roca, carretera, aldea, rebano.
- Sus CAMINOS: «<id>.carretera» (a lo largo de v, sobre la meseta) y «<id>.rio» (por el fondo del barranco).
Resuelta: {x, y, rumbo, tamano, profundidad_barranco, afloramientos, arboles, casas, ovejas, vehiculos, nubes, parcelas,
semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HF, WF, UA, VA, VB, FD = 6.0, 16.0, -650.0, -560.0, 560.0, 260.0
AX = (-250.0, 140.0)


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


class Geo:
    """La cuenta del terreno (la misma de mesetaalta.js → geo)."""

    def __init__(self, P, ph):
        self.P, self.ph = P, ph
        self.HP = HF + P
        self.WT = WF + 0.8 * P + 40
        self.UB = 200 + 2 * self.WT + 260

    def ue(self, v):
        return 200 + 24 * math.sin(v / 170 + self.ph) + 9 * math.sin(v / 63 + 2 * self.ph)

    def uc(self, v):
        return self.ue(v) + self.WT

    def ur(self, v):
        return -70 + 28 * math.sin(v / 230 + self.ph)

    def top(self, u, v):
        ond = 4 * math.sin(u / 140 + self.ph) * math.sin(v / 190 + 0.7 * self.ph) + 2.5 * math.sin((u + v) / 90 + 2 * self.ph)
        return self.HP + ond - 0.1 * self.P * liso(-1, 1, u - self.uc(v))

    def floor(self, v):
        return HF + 1.5 * math.sin(v / 80 + self.ph)

    def corte(self, u, v):
        d = abs(u - self.uc(v))
        x = min(1.0, max(0.0, (d - WF) / (self.WT - WF)))
        s = x ** 1.5 + 0.035 * math.sin(6 * math.pi * x) * 4 * x * (1 - x)
        return min(1.0, max(0.0, s))

    def fade(self, u, v):
        return liso(UA - FD, UA, u) * liso(self.UB + FD, self.UB, u) * liso(VA - FD, VA, v) * liso(VB + FD, VB, v)

    def alto(self, u, v):
        fl = self.floor(v)
        return self.fade(u, v) * (fl + (self.top(u, v) - fl) * self.corte(u, v))

    def vis(self, u, v):
        return max(0.0, self.alto(u, v) - 0.6)

    def hroad(self, v):
        return self.vis(self.ur(v), v) + 0.12


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "profundidad_barranco": float(p["profundidad_barranco"]), "afloramientos": int(p["afloramientos"]),
         "arboles": int(p["arboles"]), "casas": int(p["casas"]), "ovejas": int(p["ovejas"]),
         "vehiculos": int(p["vehiculos"]), "nubes": int(p["nubes"]), "parcelas": int(p["parcelas"]),
         "semilla": int(p["semilla"])}
    usa = []
    if r["ovejas"]:
        usa.append("mujer")
    if r["casas"]:
        usa.append("persona")
    if r["vehiculos"]:
        usa.append("carro")
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    G = Geo(r["profundidad_barranco"], fase(r["semilla"]))

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    # los caminos
    road, rio = [], []
    v = VA - FD * 0.5
    while v <= VB + FD * 0.5 + 1e-6:
        road.append((G.ur(v), v))
        rio.append((G.uc(v), v))
        v += 10
    r["_caminos"] = {p["id"] + ".carretera": cadena([mundo(*q) for q in road]),
                     p["id"] + ".rio": cadena([mundo(*q) for q in rio])}

    # el relieve: la malla del terreno y el perfil de la carretera
    E0, E1, F0, F1 = UA - FD, G.UB + FD, VA - FD, VB + FD
    caja_loc = [(E0, F0), (E1, F0), (E1, F1), (E0, F1)]
    poligono = [c for q in caja_loc for c in mundo(*q)]
    xs = [mundo(*q)[0] for q in caja_loc]
    ys = [mundo(*q)[1] for q in caja_loc]

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        uu, vv = dx * ux + dy * uy, -dx * uy + dy * ux
        return G.vis(uu, vv) * k

    campos = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 140, 120, f, poligono)]
    campos.append(RL.perfil([mundo(uu, vv) + [G.hroad(vv) * k] for uu, vv in road], 4.2 * k))
    r["_alturas"] = campos

    # los lugares
    lug = {"meseta": ("Meseta", (-120.0, -120.0), 0.8),
           "borde": ("Borde", (G.ue(0.0) - 8, 0.0), 0.7),
           "barranco": ("Barranco", (G.uc(0.0) - G.WT * 0.45, 0.0), 0.7),
           "rio": ("Río", (G.uc(0.0), 0.0), 0.6),
           "roca": ("Roca", (60.0, -40.0), 0.5),
           "carretera": ("Carretera", (G.ur(-150.0), -150.0), 0.5),
           "aldea": ("Aldea", AX, 0.6),
           "rebano": ("Rebaño", (40.0, -190.0), 0.5)}
    r["_lugares"] = {}
    for i, (nombre, (uu, vv), peso) in lug.items():
        x, y = mundo(uu, vv)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
