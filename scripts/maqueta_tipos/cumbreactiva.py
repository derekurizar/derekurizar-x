"""Pieza «cumbreactiva»: la cumbre de un volcán basáltico activo de cerca (genérica, sin lugar real ni forma exacta del
cráter), centrada en `lugar` (el cráter) y orientada por `rumbo` (hacia dónde baja el barranco principal: u). Todo en METROS
locales (u, v) × `tamano`.

- EL CONO: cumbre en (0, 0), alto HS (560 m sobre el suelo del mundo; maqueta, no a escala), radio de base RB (1100 m), perfil
  cóncavo (1 − x)^1.3 con x = r / RB; el cráter (radio RC_M, hondo 34 m) con su labio, ABIERTO hacia +u (el labio baja ahí:
  por esa brecha salen las avalanchas); costillas y BARRANCOS radiales; el 0 es el barranco principal, hacia +u.
- LAS SIERRAS AL FONDO: lomas bajas en un anillo de 1.15 a 2.4 RB (solo se dibujan; no se publican).
- PUBLICA su relieve (`_alturas`: una malla del cono) y sus lugares (`_lugares`; también «<id>.<lugar>»): crater, cumbre (el
  labio de atrás), ladera-alta y barranco (sobre el barranco principal) y pie (donde termina el barranco).
- EL VECINO (`vecino`, opcional): un cono más alto (`vecino_alto` × HS) hacia `vecino_rumbo` (grados del mundo), en cadena
  con el activo; publica su relieve (otra malla: donde dos campos se cruzan manda el más alto) y el lugar «vecino».
- EL BOSQUE (`bosque`): solo se dibuja; publica «falda-bosque» (junto al barranco principal, en la falda media) y
  «avalancha-pie» (donde se detiene el grueso de la avalancha).
La misma cuenta del relieve vive en video/maqueta/piezas/cumbreactiva.js (funciones `alto`, `altoV`, `vecinoDe`).
Resuelta: {x, y, rumbo, tamano, viento_rumbo, explosiones, avalancha, columna, semilla, vecino, vecino_rumbo, vecino_alto,
bosque}."""
import math

from maqueta_tipos import _relieve as RL

HS, RB = 560.0, 1100.0                      # alto y radio de base del cono (m)
RC_M = 62.0                                 # radio del cráter (m)
X_ALTA, X_BARRANCO, X_PIE = 0.16, 0.42, 0.78
BARRANCOS = ((0.0, 30.0, 1.0), (-0.75, 20.0, 0.85), (0.8, 22.0, 0.9), (-1.5, 18.0, 0.8), (1.55, 19.0, 0.8),
             (-2.3, 16.0, 0.75), (2.35, 17.0, 0.75), (3.05, 15.0, 0.7))


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def eje_barranco(k, x, ph):
    return BARRANCOS[k][0] + 0.09 * math.sin(x * 7.0 + k * 1.7 + ph) + 0.04 * math.sin(x * 23.0 + k * 2.9)


def hondo(k, x):
    f = min(1.0, max(0.0, (x - 0.045) / 0.9))
    return BARRANCOS[k][1] * math.sin(math.pi * f) ** 0.7


def ancho(k, x):
    return (10.0 + 30.0 * x) * BARRANCOS[k][2] * (1.0 + 0.3 * math.sin(x * 17.0 + k))


def alto(u, v, ph):
    """La altura del terreno (m sobre el suelo del mundo) en (u, v) locales."""
    r = math.hypot(u, v)
    x = r / RB
    if x >= 1.0:
        return 0.0
    th = math.atan2(v, u)
    rc = RC_M / RB
    h = HS * (1.0 - x) ** 1.3
    h *= 1.0 + 0.03 * math.sin(9.0 * th + ph) * 4.0 * x * (1.0 - x)
    h += 5.0 * math.sin(th * 31.0 + 2.0 * math.sin(x * 14.0 + ph)) * 4.0 * x * (1.0 - x) * min(1.0, x / 0.08)
    abre = math.exp(-(((th + math.pi) % (2 * math.pi) - math.pi) / 0.45) ** 2)   # la brecha del labio, hacia +u
    h += (7.0 - 16.0 * abre) * math.exp(-((x - rc) / (0.35 * rc)) ** 2)
    if x < rc:
        h -= 34.0 * (1.0 - (x / rc) ** 2)
    for k in range(len(BARRANCOS)):
        d = hondo(k, x)
        if d <= 0:
            continue
        dt = (th - eje_barranco(k, x, ph) + math.pi) % (2 * math.pi) - math.pi
        m = dt * r / ancho(k, x)
        if abs(m) < 3.5:
            h -= d * math.exp(-m * m)
    return h


def vecino_de(rumbo, v_rumbo, v_alto):
    """(cu, cv, rbv, hv): el centro del vecino en (u, v) locales del activo, su radio de base y su alto (m)."""
    rbv = RB * 1.1 * v_alto
    d, a = 0.8 * RB + 0.78 * rbv, math.radians(v_rumbo - rumbo)
    return d * math.cos(a), d * math.sin(a), rbv, HS * v_alto


def alto_vecino(u, v, ph, rbv, hv):
    """La altura del vecino (m) en (u, v) relativos a SU centro."""
    r = math.hypot(u, v)
    x = r / rbv
    if x >= 1.0:
        return 0.0
    th = math.atan2(v, u)
    h = hv * (1.0 - x) ** 1.25 * (1.0 - 0.06 * math.exp(-(x / 0.06) ** 2))
    h += 8.0 * math.sin(th * 13.0 + ph * 1.3 + 1.5 * math.sin(x * 9.0)) * 4.0 * x * (1.0 - x) * min(1.0, x / 0.1)
    if x < 0.035:
        h -= 10.0 * (1.0 - (x / 0.035) ** 2)
    for k in range(6):
        f = min(1.0, max(0.0, (x - 0.08) / 0.85))
        d = 14.0 * math.sin(math.pi * f) ** 0.8
        if d <= 0:
            continue
        dt = (th - (k * 2 * math.pi / 6 + ph * 0.5) - 0.06 * math.sin(x * 6.0 + k) + math.pi) % (2 * math.pi) - math.pi
        m = dt * r / (18.0 + 40.0 * x)
        if abs(m) < 3.5:
            h -= d * math.exp(-m * m)
    return h


def visible(h):
    return max(0.0, h - 0.6)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "viento_rumbo": float(p["viento_rumbo"]), "explosiones": float(p["explosiones"]),
         "avalancha": float(p["avalancha"]), "columna": float(p["columna"]), "semilla": int(p["semilla"]),
         "vecino": bool(p.get("vecino", False)), "vecino_rumbo": float(p.get("vecino_rumbo", 90)),
         "vecino_alto": float(p.get("vecino_alto", 1.15)), "bosque": float(p.get("bosque", 0))}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    R = RB * 1.01 * k

    def f(x, y):
        u, v = local(x, y)
        return visible(alto(u, v, ph)) * k

    pol = []
    for i in range(72):
        t = 2 * math.pi * i / 72
        pol += mundo(RB * 1.01 * math.cos(t), RB * 1.01 * math.sin(t))
    r["_alturas"] = [RL.malla([r["x"] - R, r["y"] - R, r["x"] + R, r["y"] + R], 81, 81, f, pol)]
    VE = vecino_de(r["rumbo"], r["vecino_rumbo"], min(1.6, max(0.8, r["vecino_alto"]))) if r["vecino"] else None
    if VE:
        cu, cv, rbv, hv = VE
        cx, cy = mundo(cu, cv)
        Rv = rbv * 1.01 * k

        def fv(x, y):
            u, v = local(x, y)
            return visible(alto_vecino(u - cu, v - cv, ph, rbv, hv)) * k

        polv = []
        for i in range(72):
            t = 2 * math.pi * i / 72
            polv += mundo(cu + rbv * 1.01 * math.cos(t), cv + rbv * 1.01 * math.sin(t))
        r["_alturas"].append(RL.malla([cx - Rv, cy - Rv, cx + Rv, cy + Rv], 81, 81, fv, polv))

    def en_barranco(x):
        th = eje_barranco(0, x, ph)
        return x * RB * math.cos(th), x * RB * math.sin(th)

    lug = {"crater": ("Cráter", (0.0, 0.0), 0.9), "cumbre": ("Cumbre", (-RC_M * 1.05, 0.0), 0.6),
           "ladera-alta": ("Ladera alta", en_barranco(X_ALTA), 0.6), "barranco": ("Barranco", en_barranco(X_BARRANCO), 0.6),
           "pie": ("Pie del barranco", en_barranco(X_PIE), 0.4)}
    xb = 0.62
    ub, vb = en_barranco(xb)
    tb = eje_barranco(0, xb, ph)
    lado = 1.0 if not VE or math.sin(math.atan2(VE[1], VE[0]) - tb) < 0 else -1.0   # el lado lejos del vecino
    o = 110.0 * lado
    lug["falda-bosque"] = ("Bosque de la falda", (ub - math.sin(tb) * o, vb + math.cos(tb) * o), 0.5)
    lug["avalancha-pie"] = ("Donde llega la avalancha", en_barranco(0.06 + (X_PIE - 0.06) * 0.85), 0.5)
    if VE:
        lug["vecino"] = ("Volcán vecino", (VE[0], VE[1]), 0.7)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    k = pz.get("tamano", 1)
    return RB * k, RB * k, math.radians(pz.get("rumbo", 0))
