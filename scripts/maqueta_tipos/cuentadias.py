"""Pieza «cuentadias»: el año en cubos. `columnas` columnas de `por_columna` cubos (18 × 20 = 360) sobre un zócalo de piedra
clara con un asiento por columna, y `sueltos` cubos aparte (5) en el acento sobre su propio estrado. Es una representación
del video (no un artefacto maya): sin glifos, sin números en el 3D; la cifra va en la capa 2D.

Centrada en `lugar` y orientada por `rumbo` (hacia dónde mira el frente: 270 = al sur, la cámara de azimut 0 la ve de
frente). La fila corre a la izquierda del rumbo: vista de frente, la columna 1 queda a la izquierda y los sueltos a la
derecha. Todo en METROS × `tamano_cubo_m` (un cubo = 1).

Fases (las mueve el evento `fase`; la fase manda: si un evento la escribió en el cuadro, vale lo escrito):
  llenar   0–1: los cubos caen con su peso, columna por columna (los sueltos al final)
  encender 0–1: las columnas se encienden de una en una, la luz sube de abajo arriba en cada una

PUBLICA `_lugares` (también «<id>.<lugar>»): columna-1 … columna-N (el tope de cada columna, con su lev), sueltos (el tope
de la pila suelta), centro (a media altura, para encuadrar todo) y base (el frente del zócalo).
La misma cuenta vive en video/maqueta/piezas/cuentadias.js (`sitio`).
Resuelta: {x, y, rumbo, columnas, por_columna, sueltos, tamano_cubo_m, llenar, encender, semilla}."""
import math

PU, PZ, ZOC, HUECO = 1.5, 1.04, 0.66, 2.6     # paso entre columnas, paso entre cubos, alto del zócalo, hueco a los sueltos


def sitio(columnas, sueltos):
    """u (a lo largo de la fila) de cada columna y de la pila suelta, en cubos, con todo centrado. La misma cuenta que el JS."""
    span = (columnas - 1) * PU + (HUECO if sueltos > 0 else 0.0)
    u0 = -span / 2
    cols = [u0 + c * PU for c in range(columnas)]
    us = u0 + (columnas - 1) * PU + HUECO if sueltos > 0 else None
    return cols, us


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "columnas": int(p["columnas"]),
         "por_columna": int(p["por_columna"]), "sueltos": int(p["sueltos"]), "tamano_cubo_m": float(p["tamano_cubo_m"]),
         "llenar": max(0.0, min(1.0, float(p["llenar"]))), "encender": max(0.0, min(1.0, float(p["encender"]))),
         "semilla": int(p["semilla"])}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano_cubo_m"] / um
    a = math.radians(r["rumbo"])
    fx, fy = math.cos(a), math.sin(a)          # hacia donde mira el frente
    ax, ay = -fy, fx                           # la fila: vista de frente, de izquierda a derecha

    def mundo(u, v):
        return [r["x"] + (u * ax + v * fx) * k, r["y"] + (u * ay + v * fy) * k]

    cols, us = sitio(r["columnas"], r["sueltos"])
    n = r["por_columna"]
    alto = ZOC + n * PZ
    lug = {}
    for c, u in enumerate(cols):
        x, y = mundo(u, 0.0)
        lug["columna-%d" % (c + 1)] = {"nombre": "Columna %d" % (c + 1), "x": round(x, 2), "y": round(y, 2),
                                       "lev": round(alto * k, 2), "peso": 0.5}
    if us is not None:
        x, y = mundo(us, 0.0)
        lug["sueltos"] = {"nombre": "Los sueltos", "x": round(x, 2), "y": round(y, 2),
                          "lev": round((ZOC * 0.8 + r["sueltos"] * PZ) * k, 2), "peso": 0.8}
    x, y = mundo(0.0, 0.0)
    lug["centro"] = {"nombre": "La cuenta", "x": round(x, 2), "y": round(y, 2), "lev": round(alto / 2 * k, 2), "peso": 0.6}
    x, y = mundo(0.0, 2.6)
    lug["base"] = {"nombre": "Zócalo", "x": round(x, 2), "y": round(y, 2), "lev": round(ZOC * k, 2), "peso": 0.3}
    r["_lugares"] = lug
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
