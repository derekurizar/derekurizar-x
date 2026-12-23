"""Pieza «pinaraltura»: la ladera alta de un volcán vista de cerca (`tamano` × `tamano` m, centrada en `lugar`) que sube
hacia `rumbo` (0 = este, 90 = norte) hasta una cumbre redondeada y pelada (cima genérica: no afirma qué crece en la del
Tajumulco). Un pinar abierto de pino de las alturas (fuste alto, corteza parda rojiza, copa en penachos), pinabetes de
copa piramidal en grupos o parches (más abajo, en lo húmedo), juníperos de copa irregular (más arriba, en lo seco), zacate
en macollas entre rocas, escoria hacia la cima y nubes bajas que pasan bajo la cumbre. Sin gente, sin rótulos.

- La ladera es ilustrativa: el desnivel es del esquema, no una medida (sin cifras de altitud).
- PUBLICA su relieve (`_alturas`: la misma ladera que dibuja pinaraltura.js, `alto_m`) y sus lugares (`_lugares`; también
  «<id>.<lugar>»): «pino» (la copa del pino de las alturas que va al frente), «pinabete» (la copa del pinabete del grupo
  de abajo), «cedro» (el junípero de arriba: en la voz, «junípero»), «zacate» (las macollas del claro de rocas) y
  «cumbre» (la cima). El `lev` es la altura sobre la ladera bajo el lugar.
Resuelta: {x, y, rumbo, tamano_m, pinos, pinabetes, cedros, zacate, cumbre_cerca, nubes_bajas, viento, semilla, lev_m}."""
import math

from maqueta_tipos import _relieve as RL

LEV_M = 0.3
# la forma (fracciones de T): desnivel de la ladera, cumbre (centro en u, radio, altura extra con cumbre_cerca = 1)
K_D, K_UC, K_RC, K_HC = 0.26, 0.27, 0.21, 0.16
# los árboles con nombre: (u, v) en fracciones de T y su altura (m)
HEROE = {"pinabete": (-0.30, -0.16, 31.0), "pino": (-0.06, 0.13, 27.0), "cedro": (0.07, -0.22, 9.5)}
CLARO = (0.0, -0.03, 0.055)          # el claro de rocas y zacate (u, v, radio en fracciones de T)
LEV = {"pinabete": 0.55, "pino": 0.82, "cedro": 0.62}


def alto_m(u, v, T, D, cc, semilla):
    """La altura de la ladera (m) sobre su base en (u, v) metros locales (u: sube hacia `rumbo`; v: a su izquierda).
    La MISMA cuenta que `alto` de pinaraltura.js."""
    half = T / 2.0
    s = min(1.0, max(0.0, (u + half) / T))
    ph = semilla * 2.399963
    h = D * (0.7 * s + 0.3 * s * s)
    h += 0.04 * D * math.sin(math.pi * s) * math.sin(math.pi * v / half * 0.9 + ph)
    h += 0.025 * D * math.sin(2.3 * math.pi * s + ph * 0.7) * math.cos(math.pi * v / half * 1.7)
    d = math.hypot(u - K_UC * T, v) / (K_RC * T)
    q = max(0.0, 1.0 - d * d)
    return h + K_HC * T * cc * q ** 1.6


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    T, sem, cc = float(p["tamano"]), int(p["semilla"]), float(p["cumbre_cerca"])
    D = K_D * T
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano_m": T,
         "pinos": int(p["pinos"]), "pinabetes": int(p["pinabetes"]), "cedros": int(p["cedros"]),
         "zacate": float(p["zacate"]), "cumbre_cerca": cc, "nubes_bajas": float(p["nubes_bajas"]),
         "viento": float(p["viento"]), "semilla": sem, "lev_m": LEV_M}
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return r["x"] + (u * ux - v * uy) / um, r["y"] + (u * uy + v * ux) / um

    suelo = getattr(X.S, "suelo_base", X.S.suelo)
    base0 = suelo(r["x"], r["y"])
    half = T / 2.0
    esq = [mundo(su * half, sv * half) for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]
    caja = [min(xs), min(ys), max(xs), max(ys)]
    paso = max(1.5, T / 80.0) / um
    nx, ny = int(math.ceil((caja[2] - caja[0]) / paso)) + 1, int(math.ceil((caja[3] - caja[1]) / paso)) + 1

    def f(x, y):
        dx, dy = (x - r["x"]) * um, (y - r["y"]) * um
        u, v = dx * ux + dy * uy, -dx * uy + dy * ux
        return base0 - suelo(x, y) + (alto_m(u, v, T, D, cc, sem) + LEV_M) / um

    r["_alturas"] = [RL.malla(caja, min(160, nx), min(160, ny), f, [c for q in esq for c in q])]

    r["_lugares"] = {}
    for i, nombre, peso in (("pino", "Pino de las alturas", 0.7), ("pinabete", "Pinabete", 0.7),
                            ("cedro", "Junípero", 0.6)):
        fu, fv, H = HEROE[i]
        x, y = mundo(fu * T, fv * T)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": round(H * LEV[i] / um, 2)}
    x, y = mundo(CLARO[0] * T, CLARO[1] * T)
    r["_lugares"]["zacate"] = {"nombre": "Zacate", "x": round(x, 2), "y": round(y, 2), "peso": 0.4, "lev": round(0.5 / um, 2)}
    x, y = mundo(K_UC * T, 0.0)
    r["_lugares"]["cumbre"] = {"nombre": "Cumbre", "x": round(x, 2), "y": round(y, 2), "peso": 0.8, "lev": round(2.0 / um, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
