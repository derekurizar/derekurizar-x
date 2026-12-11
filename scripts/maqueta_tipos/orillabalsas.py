"""Pieza «orillabalsas»: las dos orillas de un río fronterizo genérico (ancho, café, sin puente) y las balsas de tablas
sobre cámaras de llanta que lo cruzan. Centrada en `lugar` (el medio del río, frente a los embarcaderos) y orientada por
`rumbo` (u: de la orilla de salida a la de llegada; v: a su izquierda, aguas abajo hacia +v). METROS × `tamano`.

Franjas (u): el río (|u| < W/2, W = `ancho_rio_m`), el lodo de la orilla en rampa (W/2 … W/2 + SL) y la tierra (más allá,
a HB m), con el matorral y el monte. Los embarcaderos van en v_j = (j − (balsas − 1)/2)·10 m.
La pieza PUBLICA:
- `_alturas`: las dos tierras (planos a HB m) y las rampas de lodo (perfiles), para que lo de otros quede encima;
- `_lugares` (también «<id>.<lugar>»): salida, llegada, ribera, rio, toldo, monte (donde el camino entra al monte del otro
  lado), espera (donde la gente espera en la orilla de salida);
- `_caminos`: «<id>.subida» (de la llegada tierra adentro), «<id>.bajada» (de tierra adentro a la salida), «<id>.cruce»
  (de la salida a la llegada por el agua) y «<id>.ribera» (por lo alto de la orilla de llegada).
La misma geometría vive en video/maqueta/piezas/orillabalsas.js (constantes con el mismo nombre)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HA = 0.1        # el agua
HB = 1.4        # la tierra sobre el suelo del mundo
SL = 7.0        # el ancho de la rampa de lodo
LV = 320.0      # medio largo de la pieza a lo largo de v
UT = 180.0      # cuánto entra la tierra desde la orilla


def h_orilla(d):
    """La altura (m) a d metros de la línea del agua (d > 0: tierra adentro)."""
    if d <= -1.5:
        return HA - 0.3
    if d <= 0:
        return HA - 0.3 + 0.33 * (d + 1.5) / 1.5
    if d <= 2.5:
        return HA + 0.03 + 0.19 * d / 2.5
    if d <= SL:
        s = (d - 2.5) / (SL - 2.5)
        return HA + 0.22 + (HB - HA - 0.22) * s * s * (3 - 2 * s)
    return HB


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "ancho_rio_m": float(p["ancho_rio_m"]), "balsas": int(p["balsas"]), "por_balsa": int(p["por_balsa"]),
         "balseros": bool(p["balseros"]), "impulso": p.get("impulso") or "vara", "gente_orilla": int(p["gente_orilla"]),
         "vendedores": int(p["vendedores"]), "ciclo_s": float(p["ciclo_s"]), "semilla": int(p["semilla"]),
         "usa": ["persona"], "personajes": bool(p.get("personajes", True))}
    if r["personajes"]:   # m849: la gente de la biblioteca (design/personajes/)
        r["usa"] = ["migrante_joven", "migrante_mujer", "migrante_mayor", "pescador", "campesino", "vendedor_ambulante", "vendedora_mercado", "persona"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    W2 = r["ancho_rio_m"] / 2
    VL = 5.0 * (r["balsas"] - 1)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    campos = []
    for s in (-1, 1):
        u0, u1 = s * (W2 + SL), s * (W2 + UT)
        campos.append(RL.plano([mundo(u0, -LV), mundo(u0, LV), mundo(u1, LV), mundo(u1, -LV)], HB * k))
        for d in (0.4, 1.4, 2.4, 3.4, 4.4, 5.4, 6.4):
            z = h_orilla(d) * k
            campos.append(RL.perfil([mundo(s * (W2 + d), -LV) + [z], mundo(s * (W2 + d), LV) + [z]], 0.6 * k))
    r["_alturas"] = campos

    lug = {"salida": ("Salida", (-W2 - 1.0, 0.0), 0.7), "llegada": ("Llegada", (W2 + 1.0, 0.0), 0.8),
           "ribera": ("Ribera", (W2 + 10.0, -(VL + 6.0)), 0.6), "rio": ("Río", (0.0, 0.0), 0.6),
           "toldo": ("Toldo", (W2 + 13.0, -(VL + 13.0)), 0.5), "monte": ("Monte", (W2 + 31.0, 1.0), 0.5),
           "espera": ("Espera", (-W2 - 9.0, 0.0), 0.5)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    sub = [(W2 + 0.5, 0), (W2 + 9, 0), (W2 + 18, 3), (W2 + 31, 1), (W2 + 60, -6), (W2 + 100, 4), (W2 + UT - 5, 0)]
    baj = [(-W2 - UT + 5, 0), (-W2 - 70, 5), (-W2 - 34, 0), (-W2 - 22, -2), (-W2 - 12, 0), (-W2 - 0.5, 0)]
    r["_caminos"] = {p["id"] + ".subida": cadena([mundo(u, v) for u, v in sub]),
                     p["id"] + ".bajada": cadena([mundo(u, v) for u, v in baj]),
                     p["id"] + ".cruce": cadena([mundo(u, 0) for u in range(int(-W2), int(W2) + 1, 5)]),
                     p["id"] + ".ribera": cadena([mundo(W2 + 10, v) for v in range(-200, 201, 20)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u, de orilla a orilla con su tierra) y medio ancho (m), y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (pz.get("ancho_rio_m", 80) / 2 + 60) * k, 200 * k, math.radians(pz.get("rumbo", 0))
