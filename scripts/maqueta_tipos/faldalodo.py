"""Pieza «faldalodo»: la falda de un volcán genérico que baja hasta la orilla de un lago, con su cantón entre la ladera y el
agua, DÍAS DESPUÉS de un flujo de lodo: el depósito seco cubre parte del cantón hasta la orilla (techos y muros asoman),
la ladera queda con su cicatriz a lo largo del cauce y nadie trabaja. Centrada en `lugar` (el cantón) y orientada por
`rumbo` (u: hacia el volcán; v: a su izquierda; el lago queda a la espalda, u < UO). Todo en METROS × `tamano`.

- EL VOLCÁN: cono cóncavo (cumbre a US = 880 m, HS = 430 m de alto, RB = 720 m de radio de base; maqueta, no a escala),
  cráter poco hondo y BARRANCOS radiales; el 0 es el CAUCE, que baja hacia el cantón y sigue por el llano hasta el lago.
- EL LLANO: sube suave desde la orilla (uo(v), ondulada) hasta el pie del volcán; bajo el agua, el fondo baja 2.2 m.
- EL DEPÓSITO: una lengua a lo largo del cauce, angosta en la ladera y abierta en abanico en el cantón (`cubre`), que
  entra al lago y se hunde en su frente. Bordes ondulados (senos: la misma cuenta en el motor) y bordos laterales.
La pieza PUBLICA su relieve (`_alturas`: el suelo más el depósito), sus lugares (cumbre, ladera-alta, cicatriz, pie,
canton, deposito, orilla, lago, barrio), el camino «<id>.cauce» (de la ladera alta al agua) y su huella (`_recorte` con
`suelo: true`). La misma cuenta vive en video/maqueta/piezas/faldalodo.js.
Resuelta: {x, y, rumbo, tamano, cubre, cicatriz, vegetacion, casas, cauce, herramientas, aves, ventanas, semilla}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

US, HS, RB, RC, UO = 880.0, 430.0, 720.0, 0.07, -95.0
HA = 0.12                                   # el espejo del lago sobre el suelo del mundo (m)
X_ALTA, X_CIC = 0.22, 0.5
BARR = ((0.06, 26.0, 1.0), (-0.62, 18.0, 0.85), (0.7, 20.0, 0.9), (-1.25, 16.0, 0.8), (1.32, 17.0, 0.85),
        (-1.95, 14.0, 0.8), (2.05, 15.0, 0.8), (2.75, 13.0, 0.75), (-2.65, 14.0, 0.75))


def fase(s):
    return (s * 0.6180339887 % 1.0) * 2 * math.pi


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def eje_b(k, x, ph):
    return BARR[k][0] + 0.045 * math.sin(x * 9.0 + k * 1.7 + ph)


def hondo(k, x):
    f = min(1.0, max(0.0, (x - 0.1) / 0.86))
    return BARR[k][1] * math.sin(math.pi * f) ** 0.8


def ancho_b(k, x):
    return (9.0 + 24.0 * x) * BARR[k][2]


def cono(u, v, ph):
    du = u - US
    r = math.hypot(du, v)
    x = r / RB
    if x >= 1.0:
        return 0.0
    th = math.atan2(v, -du)
    h = HS * (1.0 - x) ** 1.45
    h *= 1.0 + 0.035 * math.sin(7.0 * th + ph) * 4.0 * x * (1.0 - x)
    h += 5.0 * math.exp(-((x - RC) / 0.025) ** 2)
    if x < RC:
        h -= 34.0 * (1.0 - (x / RC) ** 2)
    for k in range(len(BARR)):
        d = hondo(k, x)
        if d <= 0:
            continue
        dt = (th - eje_b(k, x, ph) + math.pi) % (2 * math.pi) - math.pi
        m = dt * r / ancho_b(k, x)
        if abs(m) < 3.5:
            h -= d * math.exp(-m * m)
    return h


def polar(x, th):
    return US - x * RB * math.cos(th), x * RB * math.sin(th)


def pie(ph):
    return polar(1.0, eje_b(0, 1.0, ph))


def uo(v, ph):
    return UO + 9.0 * math.sin(v / 63.0 + ph) + 5.0 * math.sin(v / 21.0 + 2.1 * ph)


def vc(u, ph):
    """El eje del cauce en el llano (del pie al lago)."""
    uf, vf = pie(ph)
    return vf * liso(UO, uf, u) + 6.0 * math.sin(u / 47.0 + ph) * (1.0 - liso(uf - 30.0, uf, u))


def vd(u, ph):
    """El eje del depósito: el cauce en el llano y, sobre la ladera, el fondo del barranco 0."""
    uf, _ = pie(ph)
    if u <= uf:
        return vc(u, ph)
    x = (US - u) / RB
    for _ in range(3):
        th = eje_b(0, x, ph)
        x = (US - u) / (RB * math.cos(th))
    return x * RB * math.sin(eje_b(0, x, ph))


def suelo(u, v, ph):
    d = u - uo(v, ph)
    h = 11.0 * (1.0 - math.exp(-d / 240.0)) if d >= 0 else -2.2 * liso(0.0, 26.0, -d)
    h += cono(u, v, ph)
    uf, _ = pie(ph)
    if UO - 10 < u < uf + 10:
        h -= 2.0 * math.exp(-((v - vc(u, ph)) / 7.0) ** 2) * liso(UO - 10, UO + 20, u) * (1.0 - liso(uf - 10, uf + 10, u))
    return h


def medio_ancho(u, cubre, ph):
    uf, _ = pie(ph)
    hw = 24.0 + 72.0 * cubre
    return 11.0 + (hw - 11.0) * liso(uf + 20.0, uf - 130.0, u)


def borde(u, sg, cubre, ph):
    return medio_ancho(u, cubre, ph) * (1.0 + 0.13 * math.sin(u / 23.0 + sg * 1.9 + ph) + 0.07 * math.sin(u / 9.5 + sg * 4.1 + 2 * ph))


def grosor(u, v, cubre, ph):
    """El espesor del depósito (m) en (u, v): 0 fuera de la lengua."""
    uf, _ = pie(ph)
    u1, ut = uf + 45.0, UO - 34.0
    if u > u1 or u < ut - 2:
        return 0.0
    dv = v - vd(u, ph)
    e = borde(u, 1.0 if dv >= 0 else -1.0, cubre, ph)
    q = abs(dv) / max(1.0, e)
    if q >= 1.06:
        return 0.0
    th = (1.2 + 2.0 * liso(uf + 30.0, uf - 60.0, u)) * liso(u1, u1 - 35.0, u) * (0.35 + 0.65 * liso(ut, ut + 30.0, u))
    g = th * (1.0 - min(1.0, q) ** 3) + 0.18 * th * math.exp(-((q - 0.86) / 0.09) ** 2)
    g += 0.12 * th * math.sin(u / 5.3 + ph) * math.sin(v / 4.7 + 2 * ph)
    return max(0.0, g * (1.0 - liso(0.94, 1.06, q)))


def tope(u, v, cubre, ph):
    return suelo(u, v, ph) + grosor(u, v, cubre, ph)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "cubre": float(p["cubre"]), "cicatriz": float(p["cicatriz"]), "vegetacion": float(p["vegetacion"]),
         "casas": int(p["casas"]), "cauce": float(p["cauce"]), "herramientas": int(p["herramientas"]),
         "aves": int(p["aves"]), "ventanas": bool(p["ventanas"]), "semilla": int(p["semilla"])}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    cb = r["cubre"]

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    # el camino del cauce: de la ladera alta por el fondo del barranco, el llano y el depósito hasta el agua
    uf, vf = pie(ph)
    cl = []
    x = X_ALTA
    while x < 0.995:
        cl.append(polar(x, eje_b(0, x, ph)))
        x += 0.02
    u = uf
    while u > UO - 20:
        cl.append((u, vc(u, ph)))
        u -= 8.0
    r["_caminos"] = {p["id"] + ".cauce": cadena([mundo(a_, b_) for a_, b_ in cl])}

    # el relieve: el cono entero y, más fino, el llano con el depósito (manda el más alto)
    def f(xx, yy):
        uu, vv = local(xx, yy)
        return max(HA, tope(uu, vv, cb, ph)) * k

    cx, cy = mundo(US, 0)
    R = RB * 1.02 * k
    circ = []
    for i in range(48):
        t = 2 * math.pi * i / 48
        circ += mundo(US + RB * 1.01 * math.cos(t), RB * 1.01 * math.sin(t))
    llano = [mundo(UO - 45, -330), mundo(uf + 70, -330), mundo(uf + 70, 330), mundo(UO - 45, 330)]
    xs, ys = [q[0] for q in llano], [q[1] for q in llano]
    r["_alturas"] = [RL.malla([cx - R, cy - R, cx + R, cy + R], 61, 61, f, circ),
                     RL.malla([min(xs), min(ys), max(xs), max(ys)], 86, 86, f, [c for q in llano for c in q])]
    # la huella: el llano y el cono (los suelos de la receta no se dibujan dentro)
    huella = [mundo(UO - 60, -380), mundo(US, -RB - 20), mundo(US + RB + 20, 0), mundo(US, RB + 20), mundo(UO - 60, 380)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in huella for c in q], "suelo": True}]

    # los lugares
    ud = UO + 60.0
    hw = medio_ancho(40.0, cb, ph)
    lug = {"cumbre": ("Cumbre", (US, 0.0), 0.8), "ladera-alta": ("Ladera alta", polar(X_ALTA, eje_b(0, X_ALTA, ph)), 0.6),
           "cicatriz": ("Cicatriz", polar(X_CIC, eje_b(0, X_CIC, ph)), 0.6), "pie": ("Pie del volcán", (uf, vf), 0.5),
           "canton": ("Cantón", (30.0, vd(30.0, ph)), 0.7), "deposito": ("Depósito", (ud, vd(ud, ph)), 0.7),
           "orilla": ("Orilla", (UO, vd(UO, ph)), 0.6), "lago": ("Lago", (UO - 200.0, 0.0), 0.5),
           "barrio": ("Casas en pie", (50.0, vd(50.0, ph) + hw + 45.0), 0.5)}
    r["_lugares"] = {}
    for i, (nombre, (uu, vv), peso) in lug.items():
        xx, yy = mundo(uu, vv)
        r["_lugares"][i] = {"nombre": nombre, "x": round(xx, 2), "y": round(yy, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    k = pz.get("tamano", 1)
    return 900 * k, 760 * k, math.radians(pz.get("rumbo", 0))
