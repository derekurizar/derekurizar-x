"""Pieza «plataformacaliza»: un bloque-diagrama genérico (esquema, no a escala, sin lugar real) cortado de sur a norte con
el canto a la vista: capas de caliza hechas en el fondo de un mar, que emergen, una falla de rumbo al sur cuyos lados
corren en sentidos opuestos, un bloque al norte de ella que sube como meseta y una llanura baja más al norte.
Centrado en `lugar` y orientado por `rumbo` (u: del sur al norte; v: a lo largo de la falla; la cara del frente es v = −WV).
Todo en METROS de maqueta × `tamano`; z es la altura sobre el piso de la pila (el basamento va de ZB a 0).

- ZONAS: el sur (u < UF), el bloque (UF < u < UB) y la llanura (u > UB). La pila tiene PILA m; el mar, MARH m sobre ella.
- La pieza PUBLICA el relieve de HOY (`_alturas`: la tapa de cada zona, con el bloque alzado) y sus lugares, con su lev
  en el estado de hoy: falla, bloque, escalon, llanura, mar (el nivel del mar sobre el centro, para la fase «mar»),
  caverna (el corte de la caverna en la cara del frente) y centro (a media altura, para encuadrar todo).
La misma cuenta vive en video/maqueta/piezas/plataformacaliza.js (`relieve`).
Resuelta: {x, y, rumbo, tamano, capas, alto_bloque, selva, vegetacion_meseta, semilla}."""
import math

from maqueta_tipos import _relieve as RL

L, WV, UF, UB, ZB, PILA, MARH, LIFTM = 950.0, 380.0, -470.0, 290.0, -260.0, 220.0, 80.0, 620.0
DOL = [(640.0, -WV, 64.0, 32.0), (835.0, 150.0, 46.0, 20.0), (470.0, 120.0, 36.0, 14.0)]
ZC = PILA - 104
NOMBRES = {"falla": "Falla", "bloque": "Bloque", "escalon": "Escalón", "llanura": "Llanura", "mar": "Mar",
           "caverna": "Caverna", "centro": "Centro"}


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def lomas(u, v, ph, a):
    return a * (0.65 * math.sin(u / 97 + ph) * math.sin(v / 83 + 0.7 * ph) + 0.35 * math.sin(u / 41 + v / 57 + 2 * ph))


def dolina(u, v):
    h = 0.0
    for cu, cv, r, d in DOL:
        q = math.hypot(u - cu, v - cv) / r
        if q < 1:
            h -= d * (1 - q * q) ** 2
    return h


def relieve(z, u, v, ph):
    """El relieve de hoy (m sobre el techo de la pila): 0 sur, 1 bloque, 2 llanura. La misma cuenta que el módulo."""
    if z == 2:
        return lomas(u, v, ph, 5) + dolina(u, v)
    return lomas(u, v, ph + z, 10 if z == 1 else 6)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "capas": int(p["capas"]), "alto_bloque": float(p["alto_bloque"]), "selva": float(p["selva"]),
         "vegetacion_meseta": float(p["vegetacion_meseta"]), "semilla": int(p["semilla"])}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    lift = LIFTM * min(1.0, max(0.3, r["alto_bloque"]))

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
        z = 0 if u < UF else 1 if u < UB else 2
        return (PILA + relieve(z, u, v, ph) + (lift if z == 1 else 0.0) - ZB) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 121, 61, f, pol)]
    sitios = {"falla": (UF, 0.0, PILA + 20, 0.8), "bloque": ((UF + UB) / 2, 0.0, PILA + lift + 10, 0.9),
              "escalon": (UB, -WV, PILA + lift / 2, 0.6), "llanura": (640.0, 0.0, PILA + 10, 0.7),
              "mar": (0.0, 0.0, PILA + MARH, 0.6), "caverna": (640.0, -WV, ZC, 0.5),
              "centro": (0.0, 0.0, (ZB + PILA + lift) / 2, 0.4)}
    r["_lugares"] = {}
    for i, (u, v, z, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "lev": round((z - ZB) * k, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del sur al norte)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 90))
