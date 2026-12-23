"""Pieza «aldeainstituto»: la secundaria lejos. Una ALDEA de montaña (casas de block y alguna de adobe, milpas, cercos,
vecinos) con su ESCUELA PRIMARIA chica de techo de lámina, de donde salen jóvenes con mochila por una VEREDA hasta la
PARADA junto al camino; un CAMINO de tierra que sube una LOMA en curvas entre pinos y baja a una CABECERA más grande
(calles en cuadrícula, plaza, iglesia, mercado) donde está el INSTITUTO de nivel medio (aulas en fila, corredor y patio
con estudiantes). Un bus de pasajeros genérico se detiene en la parada, suben unos y sigue a la cabecera.

Centrada en el punto medio entre la aldea y la cabecera (`lugar`, la cima de la loma) y orientada por `rumbo` (u: de la
aldea hacia la cabecera; v: a su izquierda). METROS × `tamano`. La aldea queda en u = −D/2 y la cabecera en u = +D/2
(D = `distancia_m`). Ninguna distancia, tiempo ni costo se afirma: es un esquema.

La pieza PUBLICA:
- `_alturas`: el relieve (la loma entre las dos, plana en los pueblos), una malla;
- `_lugares` (también «<id>.<lugar>»): aldea, escuela, parada, loma, cabecera, instituto (y plaza, iglesia, mercado);
- `_caminos`: «<id>.camino» (de la aldea a la cabecera, por la parada y la loma) y «<id>.vereda» (de la escuela a la
  parada).
Viajan al motor `eje` y `vereda` (en metros locales, sin `tamano`), `D`, `w` y `Hl`: la misma geometría en
video/maqueta/piezas/aldeainstituto.js."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

ALDEA_R = (82.0, 68.0)      # semiejes de la aldea (u, v)
CAB_H = 88.0                # media cuadrícula de la cabecera (4 × 4 manzanas de 36 m con calles de 8 m)
U_PARADA = 62.0             # la parada, desde el centro de la aldea (u)
V_PARADA = -7.5             # y a la derecha del camino (v)
# la vereda (relativa al centro de la aldea): de la puerta de la escuela, por el portón, a la parada
U_TIENDA, V_TIENDA = 73.0, -14.5   # la tienda junto a la parada (igual que en el .js)
VEREDA = [(40.0, -29.0), (46.0, -21.0), (50.0, -16.5), (55.5, -11.5), (61.0, -8.2)]


def forma(D):
    """El ancho de la loma (medio, w) y su alto (Hl), en metros locales."""
    w = max(45.0, D / 2 - 110.0)
    return w, max(10.0, 0.2 * w)


def eje_local(D, curvas):
    """El camino (u, v): entra por el oeste de la aldea, pasa junto a la parada, sube la loma en `curvas` medias ondas y
    entra a la cabecera por su calle principal (v = 0) hasta el costado de la plaza."""
    w, _ = forma(D)
    n = max(1, min(3, int(curvas)))
    A = max(12.0, min(80.0, 0.3 * w)) * (1.0 if n > 1 else 1.25)
    u0, u1 = -D / 2 - 90.0, D / 2 + 40.0
    pts, u = [], u0
    while u < u1:
        if abs(u) < w:
            v = A * math.sin(math.pi * n * (u + w) / (2 * w))
        else:
            v = 0.0
        if u < -D / 2 + 70:                     # por dentro de la aldea, una curva suave
            v += 2.5 * math.sin((u + D / 2) / 30.0)
        pts.append((round(u, 2), round(v, 2)))
        u += 4.0 if abs(u) < w + 10 else 8.0
    pts.append((u1, 0.0))
    return pts


def h_local(u, v, D, sem=1):
    """El relieve (m sobre el suelo del mundo): la loma entre las dos, plana en los pueblos, y un ondulado suave."""
    w, Hl = forma(D)
    VV = vv(D)
    h = 0.0
    if abs(u) < w:
        h = Hl * 0.5 * (1 + math.cos(math.pi * u / w))
    av = abs(v)
    h *= 1.0 - 0.35 * _liso(0.0, VV, av)
    # ondulado suave fuera de los pueblos
    f1, f2, f3 = (sem * 0.37) % 6.28, (sem * 0.71) % 6.28, (sem * 1.13) % 6.28
    ond = 1.6 * math.sin(u / 41.0 + f1) * math.sin(v / 33.0 + f2) + 1.0 * math.sin(u / 23.0 + v / 29.0 + f3)
    da = math.hypot((u + D / 2) / ALDEA_R[0], v / ALDEA_R[1])
    dc = max(abs(u - D / 2), abs(v)) / CAB_H
    plano = min(_liso(1.0, 1.6, da), _liso(1.05, 1.5, dc))
    h += max(0.0, ond + 1.6) * plano
    # cerca de la orilla, al suelo del mundo
    h *= 1.0 - _liso(VV - 70.0, VV - 5.0, av)
    h *= 1.0 - _liso(D / 2 + CAB_H + 90.0, D / 2 + CAB_H + 135.0, u) if u > 0 else 1.0 - _liso(D / 2 + 150.0, D / 2 + 195.0, -u)
    return max(0.0, h)


def vv(D):
    return max(230.0, 0.42 * D)


def _liso(a, b, x):
    t = min(1.0, max(0.0, (x - a) / ((b - a) or 1e-9)))
    return t * t * (3 - 2 * t)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    D = float(p.get("distancia_m", 600))
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)), "tamano": float(p.get("tamano", 1)),
         "distancia_m": D, "curvas": int(p.get("curvas", 2)), "casas": int(p.get("casas", 24)),
         "estudiantes_salen": int(p.get("estudiantes_salen", 6)), "salen_s": float(p.get("salen_s", 0.5)),
         "estudiantes_instituto": int(p.get("estudiantes_instituto", 16)), "vecinos": int(p.get("vecinos", 6)),
         "personajes": bool(p.get("personajes", True)), "bus": bool(p.get("bus", True)),
         "suben": int(p.get("suben", 4)), "semilla": int(p.get("semilla", 1)),
         "milpas": float(p.get("milpas", 0.6)), "cercos": bool(p.get("cercos", True)),
         "ropa_tendida": bool(p.get("ropa_tendida", True)), "tienda": bool(p.get("tienda", True)),
         "bus_tamano": float(p.get("bus_tamano", 1.3)), "bus_color": str(p.get("bus_color", "acento"))}
    r["arranca_s"] = float(p["arranca_s"]) if p.get("arranca_s") is not None else -1.0
    r["bus_s"] = float(p["bus_s"]) if p.get("bus_s") is not None else -1.0
    r["usa"] = (["buspasajeros"] if r["bus"] else []) + ["persona", "gallina"]
    if r["personajes"]:
        r["usa"] += ["estudiante", "universitario", "nino", "nina", "maestra", "campesino", "campesina", "anciana",
                     "vendedora_mercado", "anciano", "comerciante"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    sem = r["semilla"]

    def W(u, v):
        return [round(r["x"] + (u * ux - v * uy) * k, 2), round(r["y"] + (u * uy + v * ux) * k, 2)]

    w, Hl = forma(D)
    eje = eje_local(D, r["curvas"])
    ca = -D / 2
    ver = [(ca + u, v) for u, v in VEREDA]
    r["eje"] = [[u, v] for u, v in eje]
    r["vereda"] = [[round(u, 2), round(v, 2)] for u, v in ver]
    r["D"], r["w"], r["Hl"] = round(D, 2), round(w, 2), round(Hl, 2)

    # el relieve: una malla en la caja de la huella (fuera del polígono, nada)
    U0, U1, VV = -D / 2 - 200.0, D / 2 + CAB_H + 140.0, vv(D)
    esq = [W(U0, -VV), W(U1, -VV), W(U1, VV), W(U0, VV)]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        u, v = dx * ux + dy * uy, -dx * uy + dy * ux
        return h_local(u, v, D, sem) * k

    nx = int(min(160, max(60, (U1 - U0) / 8.0)))
    ny = int(min(110, max(40, 2 * VV / 8.0)))
    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], nx, ny, f, poligono=[c for q in esq for c in q])]

    def lugar(u, v, nombre, peso, lev=None):
        x, y = W(u, v)
        d = {"x": x, "y": y, "nombre": nombre, "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        return d

    # la cima del camino: el punto del eje más alto
    ucima, vcima = max(eje, key=lambda q: h_local(q[0], q[1], D, sem))
    cc = D / 2
    r["_lugares"] = {
        "aldea": lugar(ca - 10, 12, "Aldea", 0.7, 3),
        "escuela": lugar(ca + 40, -33, "Escuela primaria", 0.8, 3),
        "parada": lugar(ca + U_PARADA + 2, V_PARADA, "Parada", 0.8, 1.6),
        "loma": lugar(ucima, vcima, "Loma", 0.5, 4),
        "cabecera": lugar(cc, 0, "Cabecera", 0.7, 6),
        "instituto": lugar(cc + 22, -24, "Instituto", 0.9, 3),
        "plaza": lugar(cc + 22, 22, "Plaza", 0.4, 1),
        "iglesia": lugar(cc + 22, 64, "Iglesia", 0.4, 8),
        "mercado": lugar(cc + 66, 22, "Mercado", 0.4, 3),
    }
    if r["tienda"]:
        r["_lugares"]["tienda"] = lugar(ca + U_TIENDA, V_TIENDA, "Tienda", 0.6, 1.6)
    r["_caminos"] = {p["id"] + ".camino": cadena([W(u, v) for u, v in eje]),
                     p["id"] + ".vereda": cadena([W(u, v) for u, v in ver])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (de la orilla oeste de la aldea a la este de la cabecera), medio ancho y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    D = pz.get("distancia_m", 600)
    return (D / 2 + CAB_H + 60) * k, (ALDEA_R[1] + 70) * k, math.radians(pz.get("rumbo", 0))
