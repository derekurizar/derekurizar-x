"""Pieza «orillalago»: la orilla de un lago de montaña genérico, de cerca. Centrada en `lugar` (la línea del agua con el
lago lleno: donde la playa toca el agua) y orientada por `rumbo` (u: hacia el lago; v: a su izquierda). METROS × `tamano`.

Franjas (u): el lago (u > linea del agua; con `seco` el agua se retira hasta SECO_M y deja un lecho de lodo y el tul en seco),
la playa angosta (−10…0), los lotes de hoteles y casas de campo (−14…−80, en ranuras fijas a lo largo de v; el acceso
público al muelle en v ≈ 0), el camino (u = U_CAMINO), los huertos y el pueblito (detrás del camino).
La pieza PUBLICA:
- `_alturas`: la tierra (un plano a HL m), la playa en rampa (perfiles) y la cubierta del muelle (un plano a H_MUELLE m), para
  que la gente y los vehículos queden encima;
- `_lugares` (también «<id>.<lugar>»): orilla, muelle, tular (la mancha de tul más grande), tul-1…tul-N (cada mancha de
  tul: de 2 con tul bajo a 12 con tul 1), camino, pueblo, huertos, agua-abierta, linea-agua, hotel, casas;
- `_caminos`: «<id>.camino» (el camino, a lo largo de v) y «<id>.orilla» (por la playa).
La misma geometría vive en video/maqueta/piezas/orillalago.js (constantes con el mismo nombre).
Resuelta: {x, y, rumbo, tamano, tul, seco, construcciones, epoca, camino, personas, cargadores, vendedoras (−1 = los de
`personas`), dispersion, gente_escala, cayucos, lanchas, aves, semilla, volcanes_fondo, volcanes_lado, usa, manchas_tul: [[u, v, radio], …]}."""
import math
import random

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HL = 0.6            # la tierra sobre el suelo del mundo (m)
HA = 0.08           # el agua del lago
H_MUELLE = 1.3      # la cubierta del muelle
SECO_M = 24.0       # cuánto se retira el agua con seco = 1 (m; ilustrativo, sin medida)
U_PLAYA = -10.0     # donde empieza la playa (borde de la tierra)
U_CAMINO = -95.0    # el eje del camino
MUELLE_U = (-6.0, 48.0)
MUELLE_V = 1.6
LV_TIERRA = 700.0   # medio largo de la tierra y del lago a lo largo de v
U_OTRA = 1300.0     # la otra orilla del lago cuando hay volcanes_fondo (m; maqueta, no a escala)
TU0 = 5.0           # donde empieza el tular (u, m); termina en 5 + 34·max(0.25, tul)


def manchas_tul(tul, semilla):
    """m341: las manchas de tul [[u, v, radio], …] (m locales): de 2 (tul bajo) a 12 (tul 1), separadas, en el agua baja a los
    dos lados del muelle (más del lado +v). Las dibuja el módulo (llenas: cada una con sus juncos) y se publican como lugares."""
    if tul <= 0.01:
        return []
    rnd = random.Random("tul|%d|%.3f" % (semilla, tul))
    tu1 = 5.0 + 34.0 * max(0.25, tul)
    n = max(2, int(round(2 + 10 * tul)))
    out = []
    for k in range(n):
        for _ in range(40):
            lado = 1 if rnd.random() < 0.62 else -1
            v = 30 + 180 * rnd.random() if lado > 0 else -(58 + 140 * rnd.random())
            R = 5.0 + 6.0 * rnd.random() + 4.0 * tul
            u = TU0 + R * 0.5 + (tu1 - TU0) * 0.6 * rnd.random()
            if all(math.hypot(u - a, v - b) > R + c + 3 for a, b, c in out):
                out.append([round(u, 2), round(v, 2), round(R, 2)])
                break
    return out


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "tul": float(p["tul"]), "seco": float(p["seco"]), "construcciones": float(p["construcciones"]),
         "epoca": p["epoca"], "camino": p["camino"], "personas": int(p["personas"]), "cayucos": int(p["cayucos"]),
         "lanchas": int(p["lanchas"]), "aves": int(p["aves"]), "semilla": int(p["semilla"]),
         "cargadores": int(p["cargadores"]) if p.get("cargadores") is not None else -1,
         "vendedoras": int(p["vendedoras"]) if p.get("vendedoras") is not None else -1,
         "dispersion": float(p.get("dispersion") or 0), "gente_escala": float(p.get("gente_escala") or 1.25),
         "volcanes_fondo": int(p.get("volcanes_fondo") or 0), "volcanes_lado": p.get("volcanes_lado") or "centro"}
    usa = ["persona"]
    usa += ["carro", "bus", "camion"]
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    useco = SECO_M * r["seco"]
    # el relieve: la tierra, la playa en rampa y la cubierta del muelle (alturas en unidades de la escena)
    tierra = [mundo(u, v) for u, v in ((U_PLAYA, -LV_TIERRA), (U_PLAYA, LV_TIERRA), (-380, LV_TIERRA), (-380, -LV_TIERRA))]
    campos = [RL.plano(tierra, HL * k)]
    for i in range(4):
        u = U_PLAYA + 1.25 + 2.5 * i
        z = HL + (HA + 0.04 - HL) * (u - U_PLAYA) / (-U_PLAYA)
        campos.append(RL.perfil([mundo(u, -260) + [z * k], mundo(u, 260) + [z * k]], 1.3 * k))
    deck = [mundo(u, v) for u, v in ((MUELLE_U[0], -MUELLE_V), (MUELLE_U[1], -MUELLE_V), (MUELLE_U[1], MUELLE_V), (MUELLE_U[0], MUELLE_V))]
    campos.append(RL.plano(deck, H_MUELLE * k))
    r["_alturas"] = campos

    lug = {"orilla": ("Orilla", (-4.0, -26.0), 0.7), "muelle": ("Muelle", (MUELLE_U[1] - 2, 0.0), 0.7),
           "tular": ("Tular", (20.0, 110.0), 0.7), "camino": ("Camino", (U_CAMINO, 0.0), 0.6),
           "pueblo": ("Pueblo", (-160.0, 40.0), 0.6), "huertos": ("Huertos", (-120.0, -125.0), 0.5),
           "agua-abierta": ("Agua abierta", (260.0, 0.0), 0.5), "linea-agua": ("Línea del agua", (useco + 1.0, -60.0), 0.6),
           "hotel": ("Hotel", (-46.0, 70.0), 0.6), "casas": ("Casas de campo", (-46.0, -110.0), 0.5)}
    # m341: el tul en manchas (las dibuja el módulo) y cada una como lugar «tul-N»; «tular» = la más grande (donde hay juncos)
    r["manchas_tul"] = manchas_tul(r["tul"], r["semilla"])
    if r["manchas_tul"]:
        g = max(r["manchas_tul"], key=lambda m: m[2])
        lug["tular"] = ("Tular", (g[0], g[1]), 0.7)
    for n, (u, v, R) in enumerate(r["manchas_tul"], 1):
        lug["tul-%d" % n] = ("Tul %d" % n, (u, v), 0.4)
    # los volcanes del otro lado del agua (volcanes_fondo > 0): la otra orilla a U_OTRA y el centro de los conos
    if r["volcanes_fondo"] > 0:
        lado = {"izq": 1, "der": -1}.get(r["volcanes_lado"], 0)
        lug["otra-orilla"] = ("Otra orilla", (U_OTRA, lado * 900.0), 0.5)
        lug["volcanes"] = ("Volcanes", (U_OTRA + 1600.0, lado * 900.0), 0.6)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    r["_caminos"] = {p["id"] + ".camino": cadena([mundo(U_CAMINO + 1.8, v) for v in range(-420, 421, 20)]),
                     p["id"] + ".orilla": cadena([mundo(-4.0, v) for v in range(-220, 221, 20)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u, de la tierra al lago) y medio ancho (m), y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return 300 * k, 260 * k, math.radians(pz.get("rumbo", 0))
