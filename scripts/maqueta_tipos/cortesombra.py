"""Pieza «cortesombra»: un bloque-diagrama genérico de una sierra cortada (la sombra de lluvia; esquema, no a escala, sin
lugar real), centrado en `lugar` y orientado por `rumbo` (u: del mar al valle, el sentido en que va el aire; v: a lo largo
de la sierra). Todo en METROS de maqueta × `tamano`; z es la altura sobre el nivel del mar del bloque.

- EL BLOQUE: u de −L (el canto del mar) a +L (el canto del valle), v de −WV (la CARA del frente) a +WV, D de hondo bajo el
  mar. Se apoya en el suelo del mundo: el nivel del mar queda D más arriba.
- El perfil: el MAR (u < UMAR), la playa, la LADERA HÚMEDA que sube hasta la CUMBRE (u = UCR, `alto_cumbre` × 520 m), la
  LADERA SECA que baja hasta el VALLE (u > ULEE, a HV) con su RÍO chico (`rio`) que corre a lo largo de v.
- La pieza PUBLICA su relieve (`_alturas`: la tapa del bloque, con el mar a ras) y sus lugares: mar, ladera-humeda,
  cumbre, ladera-seca, valle (y rio, si lo hay).
La misma cuenta vive en video/maqueta/piezas/cortesombra.js (`alto`, `urio`).
Resuelta: {x, y, rumbo, tamano, alto_cumbre, bosque, casas_valle, rio, lluvia, nubes, aire, semilla}."""
import math

from maqueta_tipos import _relieve as RL

L, WV, D = 900.0, 380.0, 140.0
UMAR, UPLAYA, UCR, ULEE, HV = -620.0, -560.0, -30.0, 400.0, 30.0
NOMBRES = {"mar": "Mar", "ladera-humeda": "Ladera húmeda", "cumbre": "Cumbre", "ladera-seca": "Ladera seca",
           "valle": "Valle", "rio": "Río"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def cresta(v, hc, ph):
    return hc * (1 + 0.08 * math.sin(v / 120 + ph) + 0.05 * math.sin(v / 53 + 2 * ph))


def quebrada(u, v, ph):
    return (0.5 + 0.5 * math.cos(v / 38 + 0.4 * math.sin(u / 70) + ph)) ** 6


def urio(v, ph):
    return 620 + 34 * math.sin(v / 110 + ph) + 12 * math.sin(v / 41 + 2.3 * ph)


def alto(u, v, hc, ph, rio):
    """La altura (m sobre el mar) en (u, v): la misma cuenta que el módulo."""
    H = cresta(v, hc, ph)
    if u < UMAR:
        h = -16 + 2 * math.sin(u / 60 + ph) * math.sin(v / 70)
    elif u < UPLAYA:
        h = -16 + 22 * liso(UMAR, UPLAYA, u)
    elif u < UCR:
        f = (u - UPLAYA) / (UCR - UPLAYA)
        s = math.sin(math.pi * f)
        h = 6 + (H - 6) * math.sin(math.pi / 2 * f) ** 1.7 - quebrada(u, v, ph) * 0.07 * H * s \
            + 0.02 * H * math.sin(u / 47 + v / 63 + ph) * s
    elif u < ULEE:
        f = (u - UCR) / (ULEE - UCR)
        s = math.sin(math.pi * f)
        h = HV + (H - HV) * (1 - liso(0, 1, f)) ** 1.15 - quebrada(u + 300, v + 90, ph) * 0.04 * H * s
    else:
        h = HV + 3 * math.sin(u / 57 + ph) * math.sin(v / 49) + 55 * liso(790, 900, u) * (0.6 + 0.4 * math.sin(v / 90 + ph))
    if rio and u > ULEE - 40:
        d = (u - urio(v, ph)) / 10
        h -= 7 * math.exp(-d * d)
    return h


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "alto_cumbre": float(p["alto_cumbre"]), "bosque": float(p["bosque"]), "casas_valle": int(p["casas_valle"]),
         "rio": bool(p["rio"]), "lluvia": float(p["lluvia"]), "nubes": bool(p["nubes"]), "aire": bool(p["aire"]),
         "semilla": int(p["semilla"])}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    hc = 520.0 * r["alto_cumbre"]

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
        return (D + max(0.0, alto(u, v, hc, ph, r["rio"]))) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 121, 61, f, pol)]
    sitios = {"mar": (-760.0, 0.0, 0.6), "ladera-humeda": (-300.0, 0.0, 0.7), "cumbre": (UCR, 0.0, 0.8),
              "ladera-seca": (190.0, 0.0, 0.7), "valle": (520.0, 0.0, 0.7)}
    if r["rio"]:
        sitios["rio"] = (urio(0.0, ph), 0.0, 0.5)
    r["_lugares"] = {}
    for i, (u, v, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del mar al valle)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
