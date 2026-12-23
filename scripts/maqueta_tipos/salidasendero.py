"""Pieza «salidasendero»: el punto donde empieza el sendero a un volcán GENÉRICO. Un parqueo de tierra con 0–4 furgones
sin logos, un toldo con la mesa de registro y su lista, un letrero en blanco, guías y grupos con mochila que esperan;
alrededor, milpas y bosque, y el sendero que sube entre ellos hacia el cono quieto del fondo.
Centrada en `lugar` (el medio del parqueo) y orientada por `rumbo` (u: del parqueo hacia el volcán; v: a su izquierda).
METROS (sin escala propia).

El relieve (`h_suelo`): plano hasta u = 40; de ahí sube suave (la falda, +34 m en u = 640) y, en u ≈ CU, el cono.
La pieza PUBLICA:
- `_alturas`: ese relieve (una malla), para que la gente y los vehículos de otros queden encima;
- `_lugares` (también «<id>.<lugar>»): parqueo, toldo, mesa (con lev), letrero, inicio, grupos, milpa, bosque, cono;
- `_caminos`: «<id>.sendero» (del inicio, junto al letrero, hacia el cono) y «<id>.entrada» (del parqueo al inicio).
La misma geometría vive en video/maqueta/piezas/salidasendero.js (constantes con el mismo nombre)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

U0, U1, VV = -90.0, 2200.0, 700.0       # la huella: u de U0 a U1, v de −VV a VV
CU, RC, HC = 1500.0, 640.0, 620.0      # el cono: centro en u, radio de la base, alto sobre la falda
RCR = 46.0                              # el radio del cráter
# el sendero (u, v): del inicio, junto al letrero, entre las milpas, el bosque y en zigzag por la falda del cono
SENDERO = [(12, 0), (24, 2.5), (40, -1.5), (58, 3), (80, -3), (104, 2), (132, -5), (170, 4), (215, -6), (270, 5),
           (330, -8), (400, 6), (480, -10), (560, 8), (650, -12), (760, 10), (860, -40), (900, 30), (960, -50),
           (1010, 40), (1060, -44), (1100, 30)]
ENTRADA = [(-6, 0), (2, 0.5), (8, 0.2), (12, 0)]


def h_falda(u):
    if u <= 40:
        return 0.0
    if u >= 640:
        return 34.0 + (u - 640) * 0.03
    s = (u - 40) / 600.0
    return 34.0 * s * s * (3 - 2 * s)


def h_cono(u, v):
    d = math.hypot(u - CU, v)
    if d >= RC:
        return 0.0
    q = 1 - d / RC
    h = HC * (q ** 1.25)
    if d < RCR:                          # el cráter: una taza poco honda
        h -= 34.0 * (1 - (d / RCR) ** 2)
    return h


def h_suelo(u, v):
    return h_falda(u) + h_cono(u, v)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)),
         "furgones": int(p.get("furgones", 3)), "sin_furgones": bool(p.get("sin_furgones", False)),
         "grupos": int(p.get("grupos", 3)), "caminantes": int(p.get("caminantes", 5)),
         "registro": float(p.get("registro", 1)), "personajes": bool(p.get("personajes", True)),
         "semilla": int(p.get("semilla", 1))}
    r["usa"] = ["furgon", "persona"]
    if r["personajes"]:
        r["usa"] = ["furgon", "universitario", "universitaria", "migrante_joven", "joven_urbano", "vecino_urbano",
                    "vecina_urbana", "persona"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def W(u, v):
        return [round(r["x"] + (u * ux - v * uy) * k, 2), round(r["y"] + (u * uy + v * ux) * k, 2)]

    # el relieve: una malla en la caja de la huella (fuera del polígono, nada)
    esq = [W(U0, -VV), W(U1, -VV), W(U1, VV), W(U0, VV)]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        u, v = dx * ux + dy * uy, -dx * uy + dy * ux
        return h_suelo(u, v) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 150, 90, f, poligono=[c for q in esq for c in q])]

    def lugar(u, v, nombre, peso, lev=None):
        x, y = W(u, v)
        d = {"x": x, "y": y, "nombre": nombre, "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        return d

    r["_lugares"] = {
        "parqueo": lugar(-12, 0, "Parqueo", 0.6),
        "toldo": lugar(3, -10, "Toldo de registro", 0.8, 2.2),
        "mesa": lugar(3, -9.5, "Mesa de registro", 0.9, 0.9),
        "letrero": lugar(14, 4.5, "Letrero", 0.6, 1.8),
        "inicio": lugar(12, 0, "Inicio del sendero", 0.8),
        "grupos": lugar(4, 3, "Grupos que esperan", 0.6, 1.0),
        "milpa": lugar(40, 50, "Milpas", 0.4),
        "bosque": lugar(300, 0, "Bosque", 0.4, h_falda(300) + 8),
        "cono": lugar(CU, 0, "Volcán", 0.5, h_falda(CU) + HC * 0.6),
    }
    r["_caminos"] = {p["id"] + ".sendero": cadena([W(u, v) for u, v in SENDERO]),
                     p["id"] + ".entrada": cadena([W(u, v) for u, v in ENTRADA])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u, sin el cono), medio ancho y el rumbo en radianes."""
    return 140.0, 140.0, math.radians(pz.get("rumbo", 0))
