"""Pieza «domobloques»: un DOMO DE LAVA genérico de cerca (dacita en bloques, sin lugar real ni la forma de un domo
concreto: el esquema lleva «Esquema»), sobre la falda de su volcán. Centrada en `lugar` (el respiradero) y orientada por
`rumbo` (u: hacia donde mira el FRENTE del domo, por donde se derrumba; v: a su izquierda). Todo en METROS locales × `tamano`.

- LA FALDA: un cono ancho y cóncavo (alto HF, radio RF) con barrancos suaves; uno por cada rumbo de `flancos` (por ahí
  bajan los flujos largos) y cinco decorativos.
- EL DOMO: un montículo achatado de bordes empinados (alto HD), corrido hacia el frente (`DU`), con su frente más
  empinado; un cráter chico en el respiradero (RU, 0) con la lava rebosando.
- PUBLICA su relieve (`_alturas`: una malla), sus caminos (`_caminos`: «<id>.sendero», «<id>.avalancha», «<id>.flujo-N») y
  sus lugares (`_lugares`): respiradero, cumbre, frente, pie, flanco-sur, flanco-suroeste, sendero, mirador, fin-sendero
  (= mirador: el final del sendero), fin-flujo. `sendero_fin_m` acerca ese final al respiradero; «<id>.sendero-bajada» es
  el mismo camino al revés (un actor que baja corre con `vel_kmh`).
  Con `corte`, el relieve se limita al bloque-diagrama (|u| ≤ LC, 0 ≤ v ≤ WC).
La misma cuenta vive en video/maqueta/piezas/domobloques.js (`alto`, `caminoFlujo`, `rumboSendero`, `sendero`).
"""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HF, RF = 520.0, 2400.0                       # la falda: alto y radio (m)
HD, DU, RDF, RDB = 170.0, 60.0, 330.0, 230.0  # el domo: alto, corrimiento al frente, radio del frente y de atrás
RU, RCR = -20.0, 48.0                         # el respiradero (u) y el radio de su cráter
LC, WC = 760.0, 620.0                         # el bloque del corte (medio largo y fondo)
DECO = (0.9, 1.7, 2.6, 3.5, 4.6)              # barrancos decorativos (rad, más la fase)
TAU = 2 * math.pi


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * TAU


def envolver(a):
    return (a + math.pi) % TAU - math.pi


def locales(flancos, rumbo):
    """Los rumbos del mundo de `flancos` → ángulos locales (rad, desde +u)."""
    return [math.radians(float(f) - rumbo) for f in flancos]


def eje(a, k, x):
    return a + 0.05 * math.sin(x * 8.0 + k * 1.3)


def domo(u, v, ph):
    """(h, xd): el alto del domo sobre la falda y su distancia normalizada."""
    du, dv = u - DU, v
    th = math.atan2(dv, du)
    fr = 0.5 + 0.5 * math.cos(th)
    rd = RDB + (RDF - RDB) * fr
    rd *= 1.0 + 0.06 * math.sin(3.0 * th + ph) + 0.03 * math.sin(7.0 * th + 2.0 * ph)
    xd = math.hypot(du, dv) / rd
    if xd >= 1.0:
        return 0.0, xd
    pe = 2.4 + 2.2 * fr * fr
    h = HD * (1.0 - xd ** pe) ** 0.55
    h *= 1.0 + 0.05 * math.sin(5.0 * th + ph) * xd
    h += 5.0 * math.sin(u / 23.0 + ph) * math.sin(v / 19.0 + 0.7 * ph) * (1.0 - xd)
    return h, xd


def rampa(aS, xf, ph):
    """Con `sendero_fin_m` el final del sendero puede quedar sobre el flanco empinado del domo: un talud de bloques
    (≈ 37°) a lo largo del sendero lo une con la falda. None si el final queda fuera del domo (el de siempre)."""
    c, s = math.cos(aS), math.sin(aS)
    d0 = xf * RF
    he, _ = domo(d0 * c, d0 * s, ph)
    if he <= 0:
        return None
    return (c, s, d0, he)


def alto(u, v, ph, FL, R=None):
    """La altura (m sobre el suelo del mundo) en (u, v) locales; FL = ángulos locales de los flancos; R = la rampa del
    sendero corto (`rampa`) o None."""
    r = math.hypot(u, v)
    x = math.hypot(r, 80.0) / RF
    if x >= 1.0:
        return 0.0
    th = math.atan2(v, u)
    h = HF * (1.0 - x) ** 1.5
    h += 6.0 * math.sin(th * 11.0 + ph + 2.0 * math.sin(x * 9.0)) * 4.0 * x * (1.0 - x)
    f = min(1.0, max(0.0, (x - 0.13) / 0.85))
    for k, a in enumerate(FL):
        d = 14.0 * math.sin(math.pi * f) ** 0.7
        if d > 0:
            m = envolver(th - eje(a, k, x)) * r / (22.0 + 40.0 * x)
            if abs(m) < 3.5:
                h -= d * math.exp(-m * m)
    for k, a in enumerate(DECO):
        d = 9.0 * math.sin(math.pi * f) ** 0.8
        if d > 0:
            m = envolver(th - eje(a + ph, k + 7, x)) * r / (16.0 + 30.0 * x)
            if abs(m) < 3.5:
                h -= d * math.exp(-m * m)
    hd, _ = domo(u, v, ph)
    if R:
        c, s, d0, he = R
        pr, pe = u * c + v * s, abs(-u * s + v * c)
        if pr > d0 - 5 and pe < 110:
            w = 1.0 - _liso(40.0, 110.0, pe)
            hd = max(hd, (he - (pr - d0) * 0.75 - 0.45 * max(0.0, pe - 14.0)) * w)
    h += hd
    dc = math.hypot(u - RU, v) / RCR
    if dc < 1.6:
        h += 5.0 * math.exp(-((dc - 1.0) / 0.25) ** 2)
        if dc < 1.0:
            h -= 16.0 * (1.0 - dc * dc)
    return h


def _liso(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def camino_flujo(a, k, largo):
    """[[u, v], …] cada ≈ 20 m: el eje del flujo por el barranco del flanco (desde el borde del domo, `largo` m)."""
    r0 = 300.0
    pts = []
    n = max(2, int(largo / 20.0))
    for i in range(n + 1):
        r = r0 + largo * i / n
        x = min(1.0, math.hypot(r, 80.0) / RF)
        th = eje(a, k, x)
        pts.append((r * math.cos(th), r * math.sin(th)))
    return pts


def rumbo_sendero(FL):
    """El ángulo local del sendero: lo más lejos posible del frente (0) y de los flancos."""
    malos = [0.0] + list(FL)
    mejor, ang = -1.0, math.pi
    for i in range(36):
        a = -math.pi + TAU * i / 36
        d = min(abs(envolver(a - b)) for b in malos)
        if d > mejor + 1e-9:
            mejor, ang = d, a
    return ang


X_FIN = 0.16                                  # el final del sendero de siempre (r / RF: el mirador a ≈ 384 m)


def x_fin(aS, fin_m):
    """r / RF del final del sendero: el de siempre sin `sendero_fin_m`; con él, a esa distancia del respiradero (RU, 0)."""
    if not fin_m:
        return X_FIN
    d = max(60.0, float(fin_m))
    c, sn = math.cos(aS), math.sin(aS)
    r = RU * c + math.sqrt(max(0.0, d * d - (RU * sn) ** 2))
    return max(0.03, min(0.6, r / RF))


def sendero(aS, xf=X_FIN):
    """[[u, v], …]: el camino de tierra (sin marcar) de la falda baja al mirador (o a `xf`), con vueltas."""
    pts = []
    for i in range(41):
        x = 0.92 - (0.92 - xf) * i / 40
        th = aS + 0.11 * math.sin(x * 34.0) * min(1.0, (x - xf) / 0.1)
        r = x * RF
        pts.append((r * math.cos(th), r * math.sin(th)))
    return pts


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    fl = p.get("flancos")
    if not fl:
        fl = [270, 225]
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)), "tamano": float(p.get("tamano", 1)),
         "corte": bool(p.get("corte", False)), "flancos": [float(f) for f in fl][:3],
         "flujo_km": float(p.get("flujo_km", 2)), "sendero": bool(p.get("sendero", False)),
         "sendero_fin_m": float(p["sendero_fin_m"]) if p.get("sendero_fin_m") else 0.0,
         "bosque": float(p.get("bosque", 0.7)), "semilla": int(p.get("semilla", 1)),
         "viento_rumbo": float(p.get("viento_rumbo", 250)), "bocanadas": float(p.get("bocanadas", 1.5)),
         "caidas": float(p.get("caidas", 2))}
    for f in ("extruir", "apilar", "derrumbar", "solidificar", "flujo"):
        r[f] = float(p.get(f, {"extruir": 0.35, "apilar": 0.3}.get(f, 0)))
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    FL = locales(r["flancos"], r["rumbo"])

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    aS = rumbo_sendero(FL)
    xf = x_fin(aS, r["sendero_fin_m"])
    R = rampa(aS, xf, ph) if (r["sendero"] and r["sendero_fin_m"] and not r["corte"]) else None

    def f(x, y):
        u, v = local(x, y)
        if r["corte"] and (abs(u) > LC or v < 0 or v > WC):
            return 0.0
        return max(0.0, alto(u, v, ph, FL, R) - 0.6) * k

    if r["corte"]:
        pol = [c for q in ((-LC, 0), (LC, 0), (LC, WC), (-LC, WC)) for c in mundo(*q)]
        xs, ys = pol[0::2], pol[1::2]
        r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 77, 77, f, pol)]
    else:
        RR = RF * 1.01 * k
        pol = []
        for i in range(72):
            t = TAU * i / 72
            pol += mundo(RF * 1.01 * math.cos(t), RF * 1.01 * math.sin(t))
        nm = 241 if r["sendero"] and r["sendero_fin_m"] else 121   # el sendero corto pisa el domo: el relieve más fino
        r["_alturas"] = [RL.malla([r["x"] - RR, r["y"] - RR, r["x"] + RR, r["y"] + RR], nm, nm, f, pol)]

    sen = sendero(aS, xf)
    lf = max(500.0, min(4000.0, r["flujo_km"] * 1000.0))
    flu = [camino_flujo(a_, i, lf) for i, a_ in enumerate(FL)]
    ava = [(DU + RDF * 0.9 + 600.0 * i / 30, 0.0) for i in range(31)]
    r["_caminos"] = {p["id"] + ".sendero": cadena([mundo(u, v) for u, v in sen]),
                     p["id"] + ".sendero-bajada": cadena([mundo(u, v) for u, v in reversed(sen)]),
                     p["id"] + ".avalancha": cadena([mundo(u, v) for u, v in ava])}
    for i, c in enumerate(flu):
        r["_caminos"]["%s.flujo-%d" % (p["id"], i + 1)] = cadena([mundo(u, v) for u, v in c])

    def flanco(rumbo_mundo, x):
        th = math.radians(rumbo_mundo - r["rumbo"])
        return x * RF * math.cos(th), x * RF * math.sin(th)

    lug = {"respiradero": ("Respiradero", (RU, 0.0), 0.9), "cumbre": ("Cumbre del domo", (DU * 0.4 + 30.0, 40.0), 0.7),
           "frente": ("Frente del domo", (DU + RDF * 0.88, 0.0), 0.7), "pie": ("Pie del frente", (DU + RDF + 180.0, 0.0), 0.5),
           "flanco-sur": ("Flanco sur", flanco(270.0, 0.3), 0.5), "flanco-suroeste": ("Flanco suroeste", flanco(225.0, 0.3), 0.5),
           "sendero": ("Sendero", sen[20], 0.4), "mirador": ("Mirador", sen[-1], 0.5),
           "fin-sendero": ("Fin del sendero", sen[-1], 0.5),
           "fin-flujo": ("Fin del flujo", flu[0][-1] if flu else (DU + RDF + 600.0, 0.0), 0.5)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    k = pz.get("tamano", 1)
    if pz.get("corte"):
        return LC * k, WC * k, math.radians(pz.get("rumbo", 0))
    return RF * k, RF * k, math.radians(pz.get("rumbo", 0))
