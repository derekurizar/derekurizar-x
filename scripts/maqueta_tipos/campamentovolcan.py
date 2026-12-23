"""Pieza «campamentovolcan»: la ladera alta de un volcán dormido genérico (sin humo ni lava) con un campamento informal:
cabañas de palo y tabla con techo de lámina amarrada, tiendas de campaña en rellanos, una fogata, el sendero en zigzag
entre pinos dispersos y zacate, rocas, la cumbre arriba, una barranca a un lado, montañas y niebla al fondo. ESQUEMA:
nada afirma material, número, tamaño, distancias ni altura; las cabañas son «infraestructura informal» genérica.

Centrada en `lugar` (el centro del campamento) y orientada por `rumbo` (u: ladera arriba, hacia la cumbre; v: a su
izquierda). METROS × `tamano`. La ladera es una función de (u, v): `alto` (la MISMA fórmula en
video/maqueta/piezas/campamentovolcan.js; si cambia una, cambia la otra).

La pieza PUBLICA:
- `_alturas`: la ladera entera (malla), para que la gente, las marcas y la cámara queden encima;
- `_lugares` (también «<id>.<lugar>»): campamento, fogata, refugios (el centro del grupo de cabañas; antes «cabanas», que chocaba con
  el municipio Cabañas en M3D12), cabana-1…, ladera, cumbre, barranca, sendero;
- `_caminos`: «<id>.sendero» (del pie de la ladera a la cumbre, pasando junto al campamento)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

TAU = 2 * math.pi
UMIN, UMAX, VMAX = -110.0, 300.0, 160.0
H0, HS, UC, VB = 60.0, 185.0, 245.0, -70.0
FOGATA = (0.0, -3.0)
CABANAS = [(12, 12), (22, 8), (18, 21), (30, 17), (8, 24), (28, 28), (34, 5), (-2, 18)]  # un grupo propio, aparte de la fogata
TIENDAS = [(-6, 6), (-7, -12), (8, -6), (-14, -2), (14, 0), (8, -16), (-16, 10), (-12, 20), (-22, -14), (20, -12), (-26, 0), (26, -4)]
SURCOS = [-112, -44, -20, 2, 24, 48, 74, 104]  # los cauces someros de la ladera de detrás (v a la altura u = 45)
UCN, VCN, DN, AN, BN, RN, CAMP = 150.0, -20.0, 27.0, 40.0, 8.0, 300.0, (18.0, 16.0)  # cumbre_cerca (la MISMA cuenta en el .js)
# cono_alto: el volcán alto detrás del campamento (cima en UCA, VCA; DA metros sobre el campamento; radio RA; flancos que
# se empinan hacia arriba con PA; cima redondeada de radio RCA); la pieza se alarga UEXT ladera arriba (la MISMA cuenta en el .js)
UCA, VCA, DA, RA, PA, RCA, UEXT = 215.0, -15.0, 90.0, 300.0, 1.8, 14.0, 100.0
SENDERO = [(-108, -14), (-84, -42), (-58, -16), (-36, -40), (-14, -32), (10, -36), (34, -30), (52, -14), (74, 22), (96, -20),
           (118, 18), (140, -16), (160, 14), (178, -10), (194, 6), (208, -6), (224, 4), (240, 0)]


def sm(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def fh(i, k, sem):
    """Azar fijo que da lo mismo en Python y en JS (el de las posiciones que el relieve necesita)."""
    x = math.sin(i * 12.9898 + k * 78.233 + sem * 0.1373) * 43758.5453
    return x - math.floor(x)


def chaikin(pts, n=2):
    for _ in range(n):
        out = [pts[0]]
        for a, b in zip(pts[:-1], pts[1:]):
            out.append((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]))
            out.append((0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))
        out.append(pts[-1])
        pts = out
    return pts


def rellanos(nc, nt, sem, sep=1.0):
    """Los rellanos [u, v, r]: la fogata, cada cabaña y cada tienda (con su pequeño desvío por la semilla). `sep`
    (separacion, 0.5–1) junta las cabañas hacia el centro de su grupo; 1 = como siempre (la MISMA cuenta en el .js)."""
    out = [(FOGATA[0], FOGATA[1], 2.6)]
    sp = max(0.5, min(1.0, float(sep or 1.0)))
    gu = sum(CABANAS[i][0] for i in range(nc)) / nc if nc else 0.0
    gv = sum(CABANAS[i][1] for i in range(nc)) / nc if nc else 0.0
    for i in range(nc):
        u, v = CABANAS[i]
        out.append((gu + (u - gu) * sp + 1.6 * sp * (fh(i, 1, sem) - 0.5), gv + (v - gv) * sp + 1.6 * sp * (fh(i, 2, sem) - 0.5), 2.9))
    for i in range(nt):
        u, v = TIENDAS[i]
        out.append((u + 1.4 * (fh(i, 3, sem) - 0.5), v + 1.4 * (fh(i, 4, sem) - 0.5), 1.8))
    return out


def cc_de(c):
    try:
        return min(1.0, max(0.0, float(c or 0)))
    except (TypeError, ValueError):
        return 0.0


def cima_de(c, ca=0.0):
    c, ca = cc_de(c), cc_de(ca)
    u, v = UC + (UCN - UC) * c, VCN * c
    return u + (UCA - u) * ca, v + (VCA - v) * ca


def umax_de(ca):
    return UMAX + UEXT * cc_de(ca)


def sendero_de(c, ca=0.0):
    """El sendero encogido hacia la cima cercana (cumbre_cerca) o hacia la cima del cono alto (cono_alto), del rellano
    de u = 52 para arriba."""
    c, ca = cc_de(c), cc_de(ca)
    if not c and not ca:
        return list(SENDERO)
    us, vs = cima_de(c, ca)
    k = max(c, ca)
    return [(u, v) if u <= 52 else (52 + (u - 52) * (us - 52) / (240 - 52), v * (1 - 0.3 * k) + vs * sm((u - 52) / (240 - 52)))
            for u, v in SENDERO]


def hacer_alto(sem, pads, cc=0.0, ca=0.0):
    cc, ca = cc_de(cc), cc_de(ca)
    s1, s2 = (sem * 0.37) % TAU, (sem * 0.91) % TAU
    ucs, vcs = cima_de(cc, ca)
    umax = umax_de(ca)

    def uq(u):
        return u if u <= 45 else 45 + (u - 45) * (UC - 45) / (ucs - 45)

    def smin(a, b, k):
        h = min(1.0, max(0.0, 0.5 + 0.5 * (b - a) / k))
        return b * (1 - h) + a * h - k * h * (1 - h)

    def rampa(x):
        return 0.0 if x <= 0 else x * x / 80.0 if x < 40 else x - 20.0

    def surco(u0, v):
        u = uq(u0)
        if u < 40 or u > 238:
            return 0.0
        f, env = (UC - u) / (UC - 45), sm((u - 40) / 35) * sm((238 - u) / 45)
        v -= vcs * (1 - f)
        g = 0.0
        for k, v0 in enumerate(SURCOS):
            vk, w = v0 * f + 3 * math.sin(u / 23 + k * 1.7 + s1), 2.5 + 4.5 * f
            d = abs(v - vk) / w
            if d < 2.2:
                g += -(1 - d) ** 1.5 if d < 1 else 0.35 * math.sin(math.pi * (d - 1) / 1.2)
        return g * env

    def viejo(u, v):
        fl = 0.38 * u + 0.52 * rampa(u - 20) - (0.0003 + 0.0035 * sm((u - 80) / 150)) * v * v - 0.02 * max(0.0, abs(v) - 110) ** 2
        cap = HS - 25 * (math.sqrt(1 + ((u - UC) ** 2 + v * v) / 1600) - 1)  # redondo arriba, en cono abajo
        return smin(fl, cap, 10.0)

    def crudo(u, v):
        r = math.hypot(u - UCN, v - VCN)
        q, b = min(1.0, math.sqrt(r * r + 64) / RN), max(0.0, 1 - math.sqrt(r * r + 36) / 50)
        return AN * (1 - q) ** 1.6 + BN * b ** 1.4

    Ho, c0 = viejo(*CAMP), crudo(*CAMP)
    kN = DN / (crudo(UCN, VCN) - c0)

    def nuevo(u, v):
        baja = u + 15 if u < -30 else (-u * u / 60 if u < 0 else 0.0)
        return Ho + kN * (crudo(u, v) - c0) + 0.3 * baja - 0.02 * max(0.0, abs(v) - 110) ** 2

    def crudo_a(u, v):
        r = max(0.0, math.sqrt((u - UCA) ** 2 + (v - VCA) ** 2 + RCA * RCA) - RCA)
        return max(0.0, 1 - r / RA) ** PA

    a0 = crudo_a(*CAMP)
    kA = DA / (crudo_a(UCA, VCA) - a0)

    def alta(u, v):
        baja = u + 15 if u < -30 else (-u * u / 60 if u < 0 else 0.0)
        return Ho + kA * (crudo_a(u, v) - a0) + 0.3 * baja - 0.02 * max(0.0, abs(v) - 110) ** 2

    def base(u, v):
        h = viejo(u, v) * (1 - cc) + nuevo(u, v) * cc if cc else viejo(u, v)
        if ca:
            h = h * (1 - ca) + alta(u, v) * ca
        dc = math.hypot(u / 1.2, v)
        h += (0.9 * math.sin(0.071 * u + 0.4 + s1) * math.sin(0.053 * v + 1.1) + 0.45 * math.sin(0.13 * u - 0.09 * v + s2)) * (0.3 + 0.7 * sm((dc - 30) / 30))
        vb = VB + 6 * math.sin(u / 40 + s1)
        D, w = 20 * sm((260 - u) / 120) * (1 - 0.6 * cc), max(5.0, 8 + 0.04 * (240 - u))
        h -= D * max(0.0, 1 - abs(v - vb) / w) ** 1.4
        return h + 2.6 * (1 - 0.5 * cc) * surco(u, v)

    P = [(u, v, r, base(u, v)) for u, v, r in pads]

    def alto(u, v):
        h = base(u, v)
        for pu, pv, r, hp in P:
            d = math.hypot(u - pu, v - pv)
            if d < r + 3.0:
                w = 1 - sm((d - r) / 3.0)
                h += (hp - h) * w
        e = min(u - UMIN, umax - u, VMAX - abs(v))
        return max(0.0, (H0 + h) * sm(e / 50.0))
    return alto


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "cabanas": int(p["cabanas"]), "tiendas": int(p["tiendas"]), "gente": int(p["gente"]),
         "personajes": bool(p.get("personajes", True)), "niebla": float(p["niebla"]), "viento": float(p["viento"]),
         "fogata_encendida": bool(p.get("fogata_encendida", False)), "fondo": bool(p.get("fondo", True)),
         "semilla": int(p["semilla"]), "usa": ["persona"],
         "separacion": float(p.get("separacion", 1.0)), "tamano_gente": float(p.get("tamano_gente", 1.0)),
         "enseres": bool(p.get("enseres", True)), "cumbre_cerca": cc_de(p.get("cumbre_cerca", 0)),
         "cono_alto": cc_de(p.get("cono_alto", 0))}
    if r["personajes"] and r["gente"]:
        r["usa"] = ["universitario", "universitaria", "joven_urbano", "vecina_urbana", "persona"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    sem, nc, nt = r["semilla"], r["cabanas"], r["tiendas"]
    pads = rellanos(nc, nt, sem, r["separacion"])
    cc, ca = r["cumbre_cerca"], r["cono_alto"]
    alto = hacer_alto(sem, pads, cc, ca)
    umax = umax_de(ca)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    suelo = getattr(X.S, "suelo_base", X.S.suelo)
    base0 = suelo(r["x"], r["y"])
    pol = [c for q in (mundo(UMIN, -VMAX), mundo(umax, -VMAX), mundo(umax, VMAX), mundo(UMIN, VMAX)) for c in q]
    xs, ys = pol[0::2], pol[1::2]
    x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)

    def f(x, y):
        u, v = local(x, y)
        return base0 - suelo(x, y) + alto(u, v) * k
    r["_alturas"] = [RL.malla([x0, y0, x1, y1], 160 if not ca else 200, 160, f, pol)]

    lug = {"campamento": ("Campamento", (0.0, 0.0), 0.9), "fogata": ("Fogata", FOGATA, 0.6),
           "ladera": ("Ladera", (110.0, -8.0) if ca >= 0.5 else (70.0, 0.0) if cc < 0.5 else (75.0, -5.0), 0.5),
           "cumbre": ("Cumbre", (UCA, VCA) if ca >= 0.5 else (UC, 0.0) if cc < 0.5 else (UCN, VCN), 0.7),
           "barranca": ("Barranca", (10.0, VB + 6 * math.sin(10 / 40 + (sem * 0.37) % TAU)), 0.5),
           "sendero": ("Sendero", (-36.0, -40.0), 0.5)}
    if nc:
        cs = pads[1:1 + nc]
        lug["refugios"] = ("Refugios", (sum(c[0] for c in cs) / nc, sum(c[1] for c in cs) / nc), 0.8)
        for i, c in enumerate(cs):
            lug["cabana-%d" % (i + 1)] = ("Cabaña %d" % (i + 1), (c[0], c[1]), 0.4)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    r["_caminos"] = {p["id"] + ".sendero": cadena([mundo(u, v) for u, v in chaikin(sendero_de(cc, ca), 2)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
