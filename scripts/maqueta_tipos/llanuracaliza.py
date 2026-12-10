"""Pieza «llanuracaliza»: un bloque-diagrama genérico de una llanura de caliza bajo la selva (esquema, no a escala, sin
lugar real), centrado en `lugar` y girado por `rumbo` (u: hacia `rumbo`; v: a su izquierda; la cara del corte que se mira
es v = −WV). METROS de maqueta × K (K = tamano_m / 400); z = altura sobre el piso medio de la llanura.

- EL BLOQUE: u de −L a +L, v de −WV a +WV, D de hondo; se apoya en el suelo del mundo (la llanura queda D más arriba).
- EL SUMIDERO va al borde del corte (u = US, v = −WV), para verse en sección; LA VEREDA cruza el bloque a lo largo de u.
- La pieza PUBLICA su relieve (`_alturas`: la tapa del bloque), sus lugares (sumidero, corte, dosel, vereda, con `lev`) y
  el camino «<id>.vereda» (para un actor o un flujo).
La misma cuenta vive en video/maqueta/piezas/llanuracaliza.js (`alto`, `vereda`, `radio`).
Resuelta: {x, y, rumbo, tamano_m, densidad_dosel, emergentes, sumidero, corte, personas, lluvia, lluvia_desde, lluvia_s,
semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

L, WV, D, SUELO = 200.0, 120.0, 52.0, 2.6
US, ZW0 = -64.0, -27.0
NOMBRES = {"sumidero": "Sumidero", "corte": "Corte", "dosel": "Dosel", "vereda": "Vereda"}


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def alto(u, v, ph, sumidero):
    b = 2.6 * math.sin(u / 47 + ph) * math.cos(v / 39 - 0.6 * ph) + 1.6 * math.sin(u / 23 + v / 31 + 2 * ph) \
        + 1.2 * math.cos(v / 57 + ph)
    if not sumidero:
        return b
    d2 = ((u - US) ** 2 + (v + WV) ** 2) / (42.0 * 42.0)
    return b * (1 - 0.9 * math.exp(-d2)) - 2 * math.exp(-d2 * 1.6)


def vereda(u, ph):
    return -38 + 16 * math.sin(u / 62 + 0.5 * ph)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0) or 0),
         "tamano_m": float(p.get("tamano_m", 400) or 400), "densidad_dosel": float(p.get("densidad_dosel", 0.92)),
         "emergentes": float(p.get("emergentes", 0.12)), "sumidero": bool(p.get("sumidero", True)),
         "corte": bool(p.get("corte", True)), "personas": int(p.get("personas", 0) or 0),
         "lluvia": float(p.get("lluvia", 0) or 0), "lluvia_desde": None, "lluvia_s": float(p.get("lluvia_s", 4) or 4),
         "semilla": int(p.get("semilla", 1))}
    if p.get("lluvia_desde") is not None:
        r["lluvia_desde"] = float(p["lluvia_desde"])
    r["usa"] = ["persona"] if r["personas"] else []
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano_m"] / 400.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    S = r["sumidero"]

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    esq = [mundo(-L, -WV), mundo(L, -WV), mundo(L, WV), mundo(-L, WV)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        u, v = local(x, y)
        if u < -L - 1 or u > L + 1 or abs(v) > WV + 1:
            return 0.0
        return (D + alto(u, v, ph, S)) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 101, 61, f, pol)]
    sitios = {"corte": (0.0, -WV, D - 24, 0.7), "dosel": (60.0, 30.0, D + alto(60, 30, ph, S) + 26, 0.6)}
    uv = 40.0
    sitios["vereda"] = (uv, vereda(uv, ph), D + alto(uv, vereda(uv, ph), ph, S), 0.5)
    if S:
        sitios["sumidero"] = (US, -WV + 6, D + ZW0, 0.9)
    r["_lugares"] = {}
    for i, (u, v, lev, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    pts = [mundo(u, vereda(u, ph)) for u in [-L + 6 + (2 * L - 12) * i / 40.0 for i in range(41)]]
    r["_caminos"] = {p["id"] + ".vereda": cadena(pts)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano_m", 400) / 400.0
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
