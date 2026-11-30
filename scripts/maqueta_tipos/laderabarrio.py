"""Pieza «laderabarrio»: un sector GENÉRICO de ladera de barranco poblado, de cerca: terrazas de casas apiñadas de block,
madera y lámina (alguna covacha), una de dos plantas con su escalera empinada por fuera, la vereda de gradas que baja de
la calle de arriba al fondo, relleno de tierra con basura y el río turbio abajo. Vecinos en sus puertas y unos pocos que
salen con un bulto al hombro y suben por la vereda. Sin lugar real: trazo, terrazas y casas son ilustrativos.
Centrada en `lugar` (el medio de la ladera) y orientada por `rumbo` (u: ladera abajo, hacia el río; v: a su izquierda).
METROS × tamano; la misma cuenta vive en video/maqueta/piezas/laderabarrio.js.

- EL TERRENO (`_alturas`, una malla): la calle de arriba plana a H0 = 24 m hasta u = 0; la ladera baja recta hasta
  2.5 m en u = 54; el cauce a 0 (u 55.5–63) y la otra orilla de relleno sube a 5 m. El bloque termina en paredes de
  tierra (corte).
- LA VEREDA (`_caminos` «<id>.vereda», con altura por punto): del río a la calle de arriba por v = 1.2·sen(u/7).
- PUBLICA (`_lugares`; también «<id>.<lugar>»): sector (el medio; alias sector-3), calle, vereda, rio, dospisos (la casa
  de dos plantas) y salida (donde se paran quienes salen, en la calle).
Resuelta: {x, y, rumbo, tamano, casas, vecinos_puerta, salen_con_bulto, salen_s, casa_dos_pisos, rio_fondo, semilla,
usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

BASE = 0.1
UC = 27.0                               # el lugar (medio de la ladera) está en u = UC
PERFIL = [(-16.0, 24.0), (0.0, 24.0), (54.0, 2.5), (55.5, 0.0), (63.0, 0.0), (67.5, 5.0), (72.0, 5.0)]
U0, U1, V0, V1 = -16.0, 72.0, -30.0, 30.0


def zg(u):
    """La altura del terreno (m sobre el suelo del mundo, sin BASE) en u (u medido desde la orilla de la calle)."""
    if u <= PERFIL[0][0]:
        return PERFIL[0][1]
    for (a, za), (b, zb) in zip(PERFIL, PERFIL[1:]):
        if u <= b:
            return za + (zb - za) * (u - a) / ((b - a) or 1.0)
    return PERFIL[-1][1]


def vc(u):
    """El eje de la vereda (v) en u."""
    return 1.2 * math.sin(u / 7.0)


def _num(p, k):
    v = p.get(k)
    return None if v is None else float(v)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)),
         "tamano": float(p.get("tamano", 1)), "casas": int(p.get("casas", 60)),
         "vecinos_puerta": int(p.get("vecinos_puerta", 10)), "salen_con_bulto": int(p.get("salen_con_bulto", 3)),
         "salen_s": _num(p, "salen_s"), "casa_dos_pisos": bool(p.get("casa_dos_pisos", True)),
         "rio_fondo": bool(p.get("rio_fondo", True)), "semilla": int(p.get("semilla", 1)),
         "usa": ["persona", "migrante"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        uu = u - UC
        return [r["x"] + (uu * ux - v * uy) * k, r["y"] + (uu * uy + v * ux) * k]

    esq = [mundo(U0, V0), mundo(U1, V0), mundo(U1, V1), mundo(U0, V1)]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        uu, vv = dx * ux + dy * uy + UC, -dx * uy + dy * ux
        if uu < U0 or uu > U1 or vv < V0 or vv > V1:
            return 0.0
        return (zg(uu) + BASE) * k

    poligono = [round(c, 2) for q in esq for c in q]
    n = 90 if abs(math.sin(2 * a)) < 0.05 else 120
    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], n, n, f, poligono)]
    r["_recorte"] = [{"poligono": poligono, "suelo": True}]
    ruta = []
    u = 55.0
    while u > 0:
        ruta.append((u, vc(u)))
        u -= 1.5
    ruta += [(0.0, vc(0.0)), (-2.5, vc(0.0))]
    cad = cadena([mundo(uu, vv) for uu, vv in ruta])
    for q, (uu, _) in zip(cad, ruta):
        q.append(round((zg(uu) + BASE) * k, 2))
    r["_caminos"] = {p["id"] + ".vereda": cad}
    lug = {"sector": ("Sector", (UC, 0.0), 1.0),
           "sector-3": ("Sector 3", (UC, 0.0), 0.6),
           "calle": ("Calle de arriba", (-7.0, 0.0), 0.5),
           "vereda": ("Vereda", (UC, vc(UC)), 0.6),
           "rio": ("Río", (59.0, 0.0), 0.6),
           "dospisos": ("Casa de dos plantas", (25.9, -6.6), 0.8),
           "salida": ("Salida", (-2.3, 24.0), 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (uu, vv), peso) in lug.items():
        x, y = mundo(uu, vv)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    """El centro de la huella (el lugar queda en u = UC; la huella va de U0 a U1)."""
    k, a = pz.get("tamano", 1), math.radians(pz.get("rumbo", 0))
    d = ((U0 + U1) / 2 - UC) * k
    return pz["x"] + d * math.cos(a), pz["y"] + d * math.sin(a)


def huella_m(pz):
    """Medio largo (ladera abajo), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (U1 - U0) / 2 * k, (V1 - V0) / 2 * k, math.radians(pz.get("rumbo", 0))
