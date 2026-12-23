"""Pieza «fiestapatronal»: la plaza genérica de un pueblo del altiplano hoy, de día, en su fiesta patronal. La iglesia al
fondo (−u) con su atrio y su barda, la plaza de tierra y losas con puestos de toldo, casas bajas, árboles, un edificio
municipal con torre y reloj (opcional, sin forma exacta), los vecinos (personajes genéricos, sin traje de un pueblo), los
niños y, en la fase «procesion», la imagen del santo que sale de la iglesia en andas cargadas a hombros y avanza por el
andador central entre la gente, con quien lleva el incienso delante y los devotos detrás. Genérica: sin lugar real.
Centrada en `lugar` (el centro de la plaza) y orientada por `rumbo` (u: de la iglesia hacia el frente; v: a su izquierda).
Todo en METROS locales (u, v).

- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): plaza, iglesia (la fachada), puerta, atrio,
  municipal (si lo hay), salida (donde termina la ruta) y andas (donde va la imagen; con un evento `fase` «procesion»
  sobre esta pieza, por TRAMOS de tiempo: el lugar sigue a la imagen).
- Su RELIEVE (`_alturas`): el piso de la plaza, un plano a 0.06 m sobre el suelo del mundo.
La misma traza vive en video/maqueta/piezas/fiestapatronal.js (BASE, PISO, TEMPLO, RUTA, S0)."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.06
PISO = (-72.0, -62.0, 62.0, 62.0)          # u0, v0, u1, v1
TEMPLO_U = -40.0                            # la fachada
RUTA = [(-58.0, 0.0), (-31.0, 0.0), (16.0, 0.0), (22.0, 6.0), (22.0, 20.0)]
S0 = 14.0                                   # la imagen, dentro de la nave, antes de salir
H_ANDAS = 3.4                               # la imagen sobre las andas (m sobre el piso)


def _largos():
    out, s = [0.0], 0.0
    for (a, b), (c, d) in zip(RUTA, RUTA[1:]):
        s += math.hypot(c - a, d - b)
        out.append(s)
    return out


def en_ruta(s):
    L = _largos()
    s = max(0.0, min(L[-1], s))
    for i in range(len(RUTA) - 1):
        if s <= L[i + 1] or i == len(RUTA) - 2:
            f = (s - L[i]) / ((L[i + 1] - L[i]) or 1.0)
            (a, b), (c, d) = RUTA[i], RUTA[i + 1]
            return a + (c - a) * f, b + (d - b) * f
    return RUTA[-1]


def s_de(pr):
    L = _largos()[-1]
    return S0 + max(0.0, min(1.0, pr)) * (L - S0)


def _mundo(r, k):
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    return lambda u, v: [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)),
         "publico": int(p.get("publico", 90)), "puestos": int(p.get("puestos", 10)),
         "cargadores": int(p.get("cargadores", 8)), "procesion": float(p.get("procesion", 0)),
         "municipal": bool(p.get("municipal", True)), "personajes": bool(p.get("personajes", True)),
         "semilla": int(p.get("semilla", 1))}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    mundo = _mundo(r, k)
    u0, v0, u1, v1 = PISO
    r["_alturas"] = [RL.plano([mundo(u0, v0), mundo(u1, v0), mundo(u1, v1), mundo(u0, v1)], BASE * k)]
    au, av = en_ruta(s_de(r["procesion"]))
    lug = {
        "plaza": ("Plaza", (0.0, 0.0), 0.6, 5.0),
        "iglesia": ("Iglesia", (TEMPLO_U + 1.0, 0.0), 0.7, 8.0),
        "puerta": ("Puerta", (TEMPLO_U + 1.2, 0.0), 0.6, 2.2),
        "atrio": ("Atrio", (TEMPLO_U + 5.0, 0.0), 0.5, 1.0),
        "salida": ("Plaza", RUTA[-1], 0.4, 1.5),
        "andas": ("Andas", (au, av), 0.8, H_ANDAS),
    }
    if r["municipal"]:
        lug["municipal"] = ("Municipalidad", (38.0, 0.0), 0.5, 9.0)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][i] = d
    return r


def con_eventos(lista, eventos, X):
    """El lugar «andas» sigue a la imagen: TRAMOS cada medio segundo de cada evento `fase` «procesion» de esta pieza."""
    out = {}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    for pz in lista:
        evs = sorted((e for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == pz["id"]
                      and e.get("nombre") == "procesion"), key=lambda e: e.get("t", 0))
        if not evs:
            continue
        mundo = _mundo(pz, k)
        tramos = []
        for e in evs:
            t0, dur = float(e.get("t", 0)), max(0.1, float(e.get("dur", 1)))
            de, a = float(e.get("de", 0)), float(e.get("a", 1))
            n = max(2, int(dur / 0.5) + 1)
            for j in range(n):
                f = j / (n - 1)
                f = f * f * (3 - 2 * f)
                x, y = mundo(*en_ruta(s_de(de + (a - de) * f)))
                tramos.append({"desde_t": round(t0 + dur * j / (n - 1), 2), "x": round(x, 2), "y": round(y, 2)})
        out[pz["id"]] = {"andas": {"nombre": "Andas", "peso": 0.8, "lev": round(H_ANDAS * k, 2), "tramos": tramos}}
    return out


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    return 67.0, 62.0, math.radians(pz.get("rumbo", 0))
