"""Pieza «lineatransmision»: un escenario GENÉRICO de cerros con bosque (esquema, no a escala, sin trazo real) donde una
subestación de salida manda UNA línea de un circuito en torres de celosía que sube y baja los cerros hasta el horizonte;
a media distancia, un nodo con barras adonde llegan las líneas de `llegadas` plantas genéricas sin nombre.

Plano (u, v) en METROS × `tamano`: u a lo largo de la línea (hacia `rumbo`), v a su izquierda; la subestación de salida en
`lugar` (u = 0). La misma cuenta del relieve vive en video/maqueta/piezas/lineatransmision.js (`alto`, `estaciones`,
`plantas`): si allá cambia, cambia aquí.
- La línea: estaciones k = 1…N+1 cada S = LL / (N+1) m; la del medio es el NODO y las demás, las N torres, cada una en la
  cresta de un cerro (el perfil sube a la cresta en cada estación y baja a un valle a medio vano: el conductor nunca
  toca el cerro). Una torre más, sin nombre, detrás del último cerro: la línea sigue.
- Fuera del corredor, cerros genéricos; terrazas planas para la salida, el nodo y cada central; el relieve se apaga en
  los bordes del bloque hasta el suelo del mundo.
- PUBLICA su relieve (`_alturas`, una malla) y sus lugares: salida, torre-1…N, nodo, barras, llegada-a…d, central-a…d,
  cerro (el cerro más alto del trazo).
Resuelta: {x, y, rumbo, tamano, torres, llegadas, plantas, bosque, pulsos, semilla, patio}."""
import math

from maqueta_tipos import _relieve as RL

LL, U0, U1, VV, FADE = 1500.0, -320.0, 1820.0, 560.0, 200.0
HS = 30.0
TIPOS = ("hidro", "termica", "solar")
DEF_PLANTAS = ["hidro", "termica", "solar", "hidro"]
# las centrales desde el nodo (du, dv) y su terraza (medio largo, medio ancho)
PLANTA_UV = [(-250.0, 395.0), (130.0, -405.0), (420.0, 380.0), (-120.0, -420.0)]
LETRAS = "abcd"


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fr(i, k, s):
    """El azar fijo (el mismo en el módulo)."""
    x = math.sin(i * 127.1 + k * 311.7 + s * 74.7) * 43758.5453
    return x - math.floor(x)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def estaciones(n, s):
    """[(u, z_cresta, es_nodo)] de k = 1…N+1, más la torre de detrás (u, z, None) y el índice del nodo."""
    S = LL / (n + 1)
    kn = int(math.ceil((n + 1) / 2.0))
    out = []
    for k in range(1, n + 2):
        if k == kn:
            out.append((k * S, 60.0 + 20.0 * fr(k, 2, s), True))
        else:
            z = 70.0 + 120.0 * fr(k, 3, s)
            if k == n + 1:
                z = max(z, 170.0)
            out.append((k * S, z, False))
    out.append(((n + 2) * S, 110.0 + 30.0 * fr(n + 2, 3, s), None))
    return out, S, kn


def nudos(n, s):
    """Los nudos del perfil a lo largo de la línea: (u, z), crestas y valles alternados."""
    est, S, kn = estaciones(n, s)
    pts = [(0.0, HS)]
    prev = HS
    for k, (u, z, _) in enumerate(est):
        val = max(4.0, min(prev, z) - (30.0 + 45.0 * fr(k + 1, 4, s)))
        pts.append((u - S / 2.0, val))
        pts.append((u, z))
        prev = z
    return pts


def perfil(u, P):
    if u <= 0:
        return HS + 90.0 * liso(70.0, 260.0, -u)
    if u >= P[-1][0]:
        return P[-1][1]
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]
        if a[0] <= u <= b[0]:
            q = (u - a[0]) / ((b[0] - a[0]) or 1.0)
            return a[1] + (b[1] - a[1]) * (0.5 - 0.5 * math.cos(math.pi * q))
    return P[-1][1]


def cerros(u, v, ph):
    g = 80 + 55 * math.sin(u / 190 + ph) * math.cos(v / 160 + 2 * ph) + 35 * math.sin(u / 87 - v / 121 + 3 * ph) \
        + 18 * math.sin(u / 43 + v / 59 + ph) + 60 * liso(150, 520, abs(v))
    return max(2.0, g)


def apaga(u, v):
    return liso(U0, U0 + FADE, u) * (1 - liso(U1 - FADE, U1, u)) * (1 - liso(VV - FADE, VV, abs(v)))


def plantas(n, llegadas, s, tipos, ph):
    """[(letra, tipo, cu, cv, zc)] de cada central, a lo lejos del nodo."""
    est, S, kn = estaciones(n, s)
    un = kn * S
    out = []
    for i in range(llegadas):
        du, dv = PLANTA_UV[i]
        cu, cv = un + du, dv
        zc = min(140.0, max(18.0, cerros(cu, cv, ph) * apaga(cu, cv)))
        out.append((LETRAS[i], tipos[i % len(tipos)], cu, cv, zc))
    return out


def terrazas(n, llegadas, s, tipos, ph):
    est, S, kn = estaciones(n, s)
    un, zn = est[kn - 1][0], est[kn - 1][1]
    T = [(0.0, 0.0, 62.0, 48.0, HS), (un, 0.0, 50.0, 62.0, zn)]
    for (_, _, cu, cv, zc) in plantas(n, llegadas, s, tipos, ph):
        T.append((cu, cv, 60.0, 60.0, zc))
    return T


def alto(u, v, n, s, ph, P, T):
    """La altura (m sobre el suelo del mundo) en (u, v): la misma cuenta que el módulo."""
    w = math.exp(-(v / 130.0) ** 2)
    lp = perfil(u + 0.25 * v * math.sin(u / 210 + ph), P) + 3 * math.sin(u / 37 + v / 29 + ph) * (1 - w)
    h = (w * lp + (1 - w) * cerros(u, v, ph)) * apaga(u, v)
    for (cu, cv, hu, hv, z) in T:
        dx, dy = max(0.0, abs(u - cu) - hu), max(0.0, abs(v - cv) - hv)
        k = 1 - liso(0.0, 70.0, math.hypot(dx, dy))
        if k > 0:
            h = h * (1 - k) + z * k
    return max(0.0, h)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    n, lle = int(p["torres"]), int(p["llegadas"])
    tipos = [t for t in (p.get("plantas") or DEF_PLANTAS) if t in TIPOS] or list(DEF_PLANTAS)
    if p.get("plantas") and len(tipos) < len(p["plantas"]):
        X.avisos.append("%s: plantas: solo valen %s (las demás se ignoran)" % (que, ", ".join(TIPOS)))
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "torres": n, "llegadas": lle, "plantas": tipos, "bosque": float(p["bosque"]), "pulsos": float(p["pulsos"]),
         "semilla": int(p["semilla"]), "patio": max(0.0, min(1.0, float(p.get("patio", 1.0))))}
    s = r["semilla"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(s)
    P = nudos(n, s)
    T = terrazas(n, lle, s, tipos, ph)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    esq = [mundo(U0, -VV), mundo(U1, -VV), mundo(U1, VV), mundo(U0, VV)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        u, v = local(x, y)
        if u < U0 - 1 or u > U1 + 1 or abs(v) > VV + 1:
            return 0.0
        return alto(u, v, n, s, ph, P, T) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 140, 84, f, pol)]
    est, S, kn = estaciones(n, s)
    sitios = {"salida": ("Subestación de salida", 0.0, 0.0, 0.0, 0.9)}
    it = 0
    cima = None
    for kk, (u, z, nodo) in enumerate(est):
        if nodo is None:
            continue
        if nodo:
            sitios["nodo"] = ("Nodo", u, 0.0, 0.0, 0.9)
            sitios["barras"] = ("Barras", u, 0.0, 9.0, 0.6)
            continue
        it += 1
        sitios["torre-%d" % it] = ("Torre %d" % it, u, 0.0, 30.0, 0.5)
        if cima is None or z > cima[1]:
            cima = (u, z)
    if cima:
        sitios["cerro"] = ("Cerro", cima[0], 0.0, 0.0, 0.6)
    un = est[kn - 1][0]
    for (le, tipo, cu, cv, zc) in plantas(n, lle, s, tipos, ph):
        sitios["central-" + le] = ("Central %s" % le.upper(), cu, cv, 0.0, 0.7)
        sitios["llegada-" + le] = ("Llegada %s" % le.upper(), (cu + un) / 2.0, cv / 2.0, 20.0, 0.5)
    r["_lugares"] = {}
    for i, (nom, u, v, lev, peso) in sitios.items():
        x, y = mundo(u, v)
        d = {"nombre": nom, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][i] = d
    return r


def centro(pz, G):
    """El medio del trazo (entre la salida y el nodo): lo que se mira al resaltarla."""
    k = pz.get("tamano", 1)
    a = math.radians(pz.get("rumbo", 0))
    d = LL * 0.4 * k
    return pz["x"] + d * math.cos(a), pz["y"] + d * math.sin(a)


def huella_m(pz):
    """Medio largo (a lo largo de `rumbo`), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (U1 - U0) / 2 * k, VV * k, math.radians(pz.get("rumbo", 0))
