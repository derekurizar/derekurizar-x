"""Pieza «patiocriaderos»: el patio trasero genérico de una casa de barrio (escenario, sin gente) con los recipientes que
juntan agua: la pila y los toneles bajo la galera (el agua guardada), y al aire las llantas, los floreros, los botes, dos
cubetas y los charcos. Centrada en `lugar` (el centro del patio) y orientada por `rumbo` (u: hacia `rumbo`; v: a su
izquierda). Todo en METROS × `tamano`; el patio va de u −5.5 a 5.5 y de v −4 a 4, la casa queda a −u.

Las fases (la fase manda; el evento genérico `fase` las mueve): llover, secar, guardar, tapar.
Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): patio, pila, tonel (el primero), llanta (la primera), florero
(el primero), botes (el primero), huevos-llanta (el borde interior de la primera llanta, con lev), tendedero, galera (lev).
`_recorte` (con `suelo: true`): la huella del patio con la casa.
La misma traza vive en video/maqueta/piezas/patiocriaderos.js (PILA, TONEL, LLANTAS, FLOREROS, BOTES, TEND).
Resuelta: {x, y, rumbo, tamano, toneles, llantas, floreros, botes, tendedero, llover, secar, guardar, tapar, semilla}."""
import math

PU, PV = 5.5, 4.0
PILA = (-4.55, 3.0)
TONEL0 = (-2.25, 3.3)
LLANTAS = [(3.4, -2.2), (4.55, -1.2), (2.3, -1.25), (4.6, -3.15), (3.15, -3.35)]
FLOREROS = [(-5.0, -3.45), (-5.0, -2.9), (-5.0, -2.35), (-5.0, -0.45), (-5.0, 0.0), (-4.55, -3.45)]
BOTES = [(0.7, -3.45), (1.35, -3.6), (1.95, -3.35), (5.05, 0.6), (4.95, 1.3), (-0.55, -2.75)]
TEND = ((-2.3, -3.2), (3.9, 2.35))
CU0 = -9.3


def _ent(p, k, d, a, b):
    v = p.get(k)
    v = d if v is None else int(v)
    return max(a, min(b, v))


def _num(p, k, d, a=0.0, b=1.0):
    v = p.get(k)
    v = d if v is None else float(v)
    return max(a, min(b, v))


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": _num(p, "rumbo", 0.0, 0, 360),
         "tamano": _num(p, "tamano", 1.0, 0.6, 2.0), "toneles": _ent(p, "toneles", 2, 1, 3),
         "llantas": _ent(p, "llantas", 3, 1, 5), "floreros": _ent(p, "floreros", 3, 0, 6),
         "botes": _ent(p, "botes", 4, 0, 6), "tendedero": bool(p.get("tendedero", True)),
         "llover": _num(p, "llover", 0.0), "secar": _num(p, "secar", 0.0), "guardar": _num(p, "guardar", 1.0),
         "tapar": _num(p, "tapar", 0.0), "semilla": _ent(p, "semilla", 1, 0, 100000)}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    esq = [mundo(CU0 - 0.4, -PV - 0.5), mundo(PU + 0.5, -PV - 0.5), mundo(PU + 0.5, PV + 0.5), mundo(CU0 - 0.4, PV + 0.5)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in esq for c in q], "suelo": True}]
    ll0 = LLANTAS[0]
    lug = {"patio": ("Patio", (0.0, 0.0), 0.9, 0), "pila": ("Pila", PILA, 0.8, 0.85),
           "tonel": ("Tonel", TONEL0, 0.8, 0.9), "llanta": ("Llanta", ll0, 0.7, 0.2),
           "florero": ("Florero", FLOREROS[0], 0.6, 0.35), "botes": ("Botes", BOTES[0], 0.5, 0.15),
           "huevos-llanta": ("Borde de la llanta", (ll0[0], ll0[1] + 0.17), 0.6, 0.13),
           "tendedero": ("Tendedero", ((TEND[0][0] + TEND[1][0]) / 2, (TEND[0][1] + TEND[1][1]) / 2), 0.4, 1.6),
           "galera": ("Galera", (-2.5, 2.5), 0.5, 2.4)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][i] = d
    return r


def centro(pz, G):
    """El centro del conjunto (patio y casa)."""
    a = math.radians(pz.get("rumbo", 0))
    um = float(getattr(getattr(G, "S", None), "unidad_m", 1.0) or 1.0) if G is not None else 1.0
    d = (CU0 + PU) / 2 * pz.get("tamano", 1) / um
    return pz["x"] + d * math.cos(a), pz["y"] + d * math.sin(a)


def huella_m(pz):
    """Medio largo (a lo largo de u), medio ancho (m) y el rumbo en radianes."""
    kk = pz.get("tamano", 1)
    return (PU - CU0 + 1.0) / 2 * kk, (PV + 0.5) * kk, math.radians(pz.get("rumbo", 0))
