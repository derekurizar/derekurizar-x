"""Pieza «milpaseca»: una parcela genérica de milpa (maíz y frijol) en un valle seco, con su cerco de palo, el rancho, el
tonel de agua, agricultores que la revisan y los cerros pardos alrededor. Centrada en `lugar` (el centro de la parcela) y
orientada por `rumbo` (u: a lo largo de los surcos; v: a su izquierda, LADERA ARRIBA). Todo en METROS locales × `tamano`.

- Su RELIEVE (`_alturas`): la ladera suave, un plano que sube SL por metro hacia +v sobre el rectángulo de la parcela y el
  patio, con una falda que baja al suelo del mundo (FALL por metro). La gente de esta pieza y la de otras lo pisa.
- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): milpa (el centro), calle (la calle de tierra del medio, donde
  revisan), cabecera (abajo, junto al cerco), rancho, tonel.
La misma traza vive en video/maqueta/piezas/milpaseca.js (traza, SR, PL, CALLE, CABE, SL, FALL).
Resuelta: {x, y, rumbo, tamano, surcos, personas, verdor_inicial, verdor_final, marchita_s, marchita_dur, rancho, tonel,
semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

SR, PL, CALLE, CABE, SL, FALL = 1.5, 24.0, 3.4, 3.6, 0.07, 0.3
MARGEN = 20.0


def traza(n):
    pw = n * SR + CALLE
    n1 = math.ceil(n / 2)
    vc = -pw / 2 + n1 * SR + CALLE / 2
    return {"PW": pw, "n1": n1, "vC": vc, "UA": -PL - 24, "UB": PL + 7, "VA": -pw / 2 - CABE - 8, "VB": pw / 2 + 7}


def altura_local(T, u, v):
    """La ladera (m) en (u, v) locales: el plano inclinado sobre el rectángulo y su falda afuera."""
    vv = min(max(v, T["VA"]), T["VB"])
    h = 0.15 + SL * (vv - T["VA"])
    du = max(T["UA"] - u, u - T["UB"], 0.0)
    dv = max(T["VA"] - v, v - T["VB"], 0.0)
    return max(0.0, h - FALL * math.hypot(du, dv))


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    vi = float(p.get("verdor_inicial", 0.9) if p.get("verdor_inicial") is not None else 0.9)
    vf = p.get("verdor_final")
    vf = vi if vf is None else float(vf)
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)), "tamano": float(p.get("tamano", 1)),
         "surcos": int(p.get("surcos", 16)), "personas": int(p.get("personas", 3)),
         "verdor_inicial": vi, "verdor_final": vf,
         "marchita_s": float(p.get("marchita_s", 0) or 0), "marchita_dur": float(p.get("marchita_dur", 6) or 0),
         "rancho": bool(p.get("rancho", True)), "tonel": bool(p.get("tonel", True)),
         "semilla": int(p.get("semilla", 1)), "usa": ["persona"]}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    T = traza(max(4, min(30, r["surcos"])))

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    u0, u1, v0, v1 = T["UA"] - MARGEN, T["UB"] + MARGEN, T["VA"] - MARGEN, T["VB"] + MARGEN
    esq = [mundo(u, v) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]
    caja = [min(xs), min(ys), max(xs), max(ys)]
    paso = 2.0 * k
    nx = max(2, min(90, int(round((caja[2] - caja[0]) / paso)) + 1))
    ny = max(2, min(90, int(round((caja[3] - caja[1]) / paso)) + 1))

    def f(x, y):
        u, v = local(x, y)
        return altura_local(T, u, v) * k

    r["_alturas"] = [RL.malla(caja, nx, ny, f, [c for q in esq for c in q])]
    fv0 = -T["PW"] / 2 - CABE
    lug = {"milpa": ("Milpa", (0.0, 0.0), 0.8), "calle": ("Calle", (-PL + 9, T["vC"]), 0.6),
           "cabecera": ("Cabecera", (6.0, fv0 + 1.6), 0.5),
           "rancho": ("Rancho", (-PL - 13, fv0 + 7), 0.6), "tonel": ("Tonel", (-PL - 8.4, fv0 + 3.2), 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (a lo largo de los surcos)."""
    k = pz.get("tamano", 1)
    T = traza(max(4, min(30, int(pz.get("surcos", 16)))))
    return (T["UB"] - T["UA"]) / 2 * k, (T["VB"] - T["VA"]) / 2 * k, math.radians(pz.get("rumbo", 0))
