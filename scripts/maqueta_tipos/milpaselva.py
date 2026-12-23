"""Pieza «milpaselva»: una parcela de milpa de hoy en tierras bajas (plana, recién quemada, con tocones y algunos árboles
en pie), su ronda de tierra limpia, un lindero de selva baja alrededor, el rancho y agricultores que esperan la lluvia y
luego siembran a lo largo del surco. Centrada en `lugar` (el centro de la parcela) y orientada por `rumbo` (u: a lo largo
de los surcos; v: a su izquierda). Todo en METROS locales × `tamano`. Plana: no publica relieve.

- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): milpa (el centro), rancho, surco (el primer surco que se
  siembra, cerca de la cabecera), lindero (el borde de la selva al fondo) y ronda (la franja limpia del costado).
La misma traza vive en video/maqueta/piezas/milpaselva.js (SR, PL, RONDA, traza, filaDe).
Resuelta: {x, y, rumbo, tamano, surcos, personas, rancho, selva, personajes, lluvia, lluvia_desde, lluvia_s, siembra,
siembra_desde, siembra_s, tramo_m, semilla, usa}."""
import math

SR, PL, RONDA = 1.3, 20.0, 3.2


def traza(n):
    pw = n * SR
    return {"PW": pw, "RCH": (-PL - 4.6, -pw / 2 + 1.2)}


def fila(n, j):
    return -n * SR / 2 + SR * (j + 0.5)


def fila_de(i, np_, n):
    return min(n - 1, int(math.floor((i + 0.5) * n / max(1, np_))))


def _num(p, k, d):
    v = p.get(k)
    return d if v is None else float(v)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    n = max(6, min(24, int(p.get("surcos", 12) or 12)))
    personas = max(0, min(6, int(p.get("personas", 4) if p.get("personas") is not None else 4)))
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": _num(p, "rumbo", 0.0), "tamano": _num(p, "tamano", 1.0),
         "surcos": n, "personas": personas, "rancho": bool(p.get("rancho", True)), "selva": _num(p, "selva", 0.85),
         "personajes": bool(p.get("personajes", True)),
         "lluvia": _num(p, "lluvia", 0.0), "lluvia_desde": p.get("lluvia_desde"), "lluvia_s": _num(p, "lluvia_s", 4.0),
         "siembra": _num(p, "siembra", 0.0), "siembra_desde": p.get("siembra_desde"), "siembra_s": _num(p, "siembra_s", 14.0),
         "tramo_m": _num(p, "tramo_m", 10.0), "semilla": int(p.get("semilla", 1) or 1),
         "usa": ["campesino", "campesina", "persona", "mujer"]}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    T = traza(n)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    ns = min(personas, n)
    j0 = fila_de(0, max(1, ns), n)
    lug = {"milpa": ("Milpa", (0.0, 0.0), 0.8),
           "rancho": ("Rancho", T["RCH"], 0.6),
           "surco": ("Surco", (-PL + 4.0, fila(n, j0)), 0.6),
           "lindero": ("Lindero", (0.0, T["PW"] / 2 + RONDA + 6.0), 0.5),
           "ronda": ("Ronda", (PL + RONDA / 2, 0.0), 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
