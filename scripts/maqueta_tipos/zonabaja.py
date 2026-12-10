"""Pieza «zonabaja»: un escenario de zona baja de cerca (`tamano` × `tamano` m, centrado en `lugar`), orientado por
`rumbo` (u: hacia donde sube la ladera; v: a lo largo). Una ladera empinada y rocosa con su barranco cubierta por un parche
de bosque denso y bien conservado; al pie, el árbol de la rama; parcelas genéricas con setos, la finca de helecho
(`helecho`), un camino genérico con pocos vehículos y casas genéricas. Sin rótulos ni lindero.

- El desnivel es ilustrativo (`desnivel_m`), no una medida.
- PUBLICA su relieve (`_alturas`: la misma cuenta que `alto` de zonabaja.js), su camino («<id>.camino», por el eje) y sus
  lugares (`_lugares`; también «<id>.<lugar>»): «rama» (el punto de la rama despejada donde se posa un ave, con su `lev`),
  «parche» (el bosque de la ladera), «camino» y, con `helecho`, «finca-helecho».
Resuelta: {x, y, rumbo, tamano, desnivel_m, parcelas, casas, vehiculos, helecho, semilla}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

TAU = 2 * math.pi
H_RAMA, L_RAMA, SUBE_RAMA, F_RAMA, R_RAMA = 6.5, 4.6, 0.4, 0.72, 0.13     # los mismos de zonabaja.js


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def plano(T, D, semilla):
    """La disposición y el relieve en metros locales (u, v): la MISMA cuenta que `plano` de zonabaja.js."""
    half = T / 2.0
    ph = ((semilla * 0.6180339887) % 1.0) * TAU
    U0, U1 = 0.06 * T, 0.47 * T

    def uc(v):
        return -0.30 * T + 0.035 * T * math.sin(v / (0.22 * T) + ph)

    def vb(u):
        return 0.14 * T + 4 * math.sin(u / 15 + ph)

    def alto(u, v):
        h = 0.6 * math.sin(u / 23 + ph) * math.sin(v / 31 + 2 * ph) + 0.35 * math.sin(u / 9.7 + v / 13.1 + ph)
        h *= liso(4, 10, abs(u - uc(v)))
        h += D * liso(U0, U1, u)
        h += (1.6 * math.sin(v / 7.3 + u / 11 + ph) + 1.1 * math.sin(v / 3.1 - u / 5.3 + 2 * ph)) * liso(U0, U0 + 12, u) * (1 - 0.5 * liso(U1 - 6, U1, u))
        w = max(0.0, 1 - abs(v - vb(u)) / 14)
        h -= 10 * liso(U0, U0 + 30, u) * w ** 1.6
        return h

    rn = math.hypot(0.92, 0.38)
    return {"half": half, "ph": ph, "U0": U0, "U1": U1, "uc": uc, "vb": vb, "alto": alto,
            "AR": (U0 + 4, -0.05 * T), "RD": (-0.92 / rn, -0.38 / rn)}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "desnivel_m": float(p["desnivel_m"]), "parcelas": float(p["parcelas"]), "casas": int(p["casas"]),
         "vehiculos": int(p["vehiculos"]), "helecho": bool(p["helecho"]), "semilla": int(p["semilla"])}
    T, D = r["tamano"], r["desnivel_m"]
    G = plano(T, D, r["semilla"])
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):                    # metros locales → unidades de la escena
        return r["x"] + (u * ux - v * uy) / um, r["y"] + (u * uy + v * ux) / um

    half = G["half"]
    esq = [mundo(su * half, sv * half) for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]
    caja = [min(xs), min(ys), max(xs), max(ys)]
    paso = max(1.5, T / 100.0) / um
    nx, ny = int(math.ceil((caja[2] - caja[0]) / paso)) + 1, int(math.ceil((caja[3] - caja[1]) / paso)) + 1

    def f(x, y):
        dx, dy = (x - r["x"]) * um, (y - r["y"]) * um
        u, v = dx * ux + dy * uy, -dx * uy + dy * ux
        return G["alto"](u, v) / um

    r["_alturas"] = [RL.malla(caja, min(170, nx), min(170, ny), f, [c for q in esq for c in q])]

    # el camino (su eje), de un borde al otro
    n = max(20, int(T / 4))
    eje = [mundo(G["uc"](-half + 1 + (T - 2) * i / n), -half + 1 + (T - 2) * i / n) for i in range(n + 1)]
    r["_caminos"] = {p["id"] + ".camino": cadena([list(q) for q in eje])}

    # los lugares
    au, av = G["AR"]
    du, dv = G["RD"]
    pu, pv = au + du * L_RAMA * F_RAMA, av + dv * L_RAMA * F_RAMA
    lev_rama = G["alto"](au, av) + H_RAMA + SUBE_RAMA * F_RAMA + R_RAMA * 1.2 - G["alto"](pu, pv)
    vfin = -0.27 * T
    ufin = (G["uc"](vfin) + 7 + G["U0"] - 6) / 2
    sitios = [("rama", "Rama", (pu, pv), lev_rama, 0.8),
              ("parche", "Parche de bosque", (0.26 * T, 0.05 * T), 0.0, 0.7),
              ("camino", "Camino", (G["uc"](0.12 * T), 0.12 * T), 0.0, 0.5)]
    if r["helecho"]:
        sitios.append(("finca-helecho", "Finca de helecho", (ufin, vfin), 0.0, 0.6))
    r["_lugares"] = {}
    for i, nombre, (u, v), lev, peso in sitios:
        x, y = mundo(u, v)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev / um, 2)
        r["_lugares"][i] = d
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
