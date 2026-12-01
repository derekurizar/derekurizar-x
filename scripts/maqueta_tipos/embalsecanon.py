"""Pieza «embalsecanon»: el ESCENARIO COMPLETO de un embalse largo y sinuoso en un cañón encajonado (esquema genérico,
no a escala, sin lugar real): hasta tres brazos donde confluyen ríos, laderas empinadas y áridas, la cortina de
enrocamiento en la garganta, compuertas con su rápida (desfogue), la torre de la bocatoma en el agua, el río que sigue
aguas abajo y, bajo el agua, el valle viejo con su cauce de meandros. Sin bloque-diagrama: el relieve se funde con el
suelo del mundo a ~2.6 km del centro.

Centrada en `lugar` (la confluencia de los brazos, en medio del lago) y orientada por `rumbo` (u: hacia donde corre el
agua, de los brazos a la cortina y río abajo; v: a su izquierda). METROS locales × `tamano`; z = metros sobre el suelo
del mundo. La misma cuenta vive en video/maqueta/piezas/embalsecanon.js (`red`, `alto`, `sitios`).

- LA RED: el tronco del lago (de la confluencia a la cortina, u = DC), los brazos a, b, c (`brazos`) y el río de abajo;
  cada uno es un trazo sinuoso con su `s` (metros desde la cortina; negativo río abajo). Su FONDO sube despacio y, al
  final de cada brazo, sale del agua: ahí el río entra al lago.
- EL RELIEVE `alto(u, v)`: el fondo del valle con su cauce de meandros, paredes empinadas (más en la garganta) hasta
  cumbres de ~250 m; la cortina (prisma de enrocamiento con cresta a ZD) llena la garganta; las compuertas y su rápida
  se excavan en el estribo izquierdo.
- PUBLICA `_alturas` (el relieve; el lago a su nivel inicial, para que una marca en el agua quede en el agua),
  `_lugares` (agua, cortina, compuertas, bocatoma, brazo-a/b/c, valle, garganta, rio-abajo; con `lev`) y `_recorte`.
Resuelta: {x, y, rumbo, tamano, nivel, nivel_final, nivel_desde, nivel_s, brazos, bosque, desfogue, desfogue_desde,
claro, aclara_desde, aclara_hasta, aclara_s, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

DC = 420.0                       # u de la cresta de la cortina
JU, JV = -120.0, 30.0            # la confluencia (el centro de la pieza queda en (0, 0), cerca)
UCEN, RU, RV = -150.0, 2850.0, 2600.0     # el dominio: superelipse que se funde con el suelo
ZD = 128.0                       # la cresta de la cortina
ZW0, ZW1 = 40.0, 115.0           # el agua con nivel 0 y con nivel 1
ZS = 84.0                        # el umbral de las compuertas
HRID = 250.0                     # las cumbres
CRESTA, TALUD_A, TALUD_B = 6.0, 1.6, 1.5
FIN = {"a": 1250.0, "b": 1150.0, "c": 1100.0}     # donde el fondo de cada brazo empieza a salir del agua (s)
CELDA, RADIO = 250.0, 320.0
CH_W, CH_U1, ZEND = 17.0, 330.0, 7.0              # la rápida: medio ancho, largo en u, cota al pie


def liso(a, b, x):
    if b <= a:
        return 1.0 if x >= b else 0.0
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def zw(n):
    return ZW0 + (ZW1 - ZW0) * max(0.0, min(1.0, n))


def nz(u, v, ph):
    """Ruido suave determinista (0–1 aprox.), igual en el .js."""
    return (0.5 + 0.25 * math.sin(u / 410.0 + ph) * math.cos(v / 530.0 - ph) + 0.15 * math.sin((u + v) / 233.0 + 2 * ph)
            + 0.1 * math.sin((u - 1.3 * v) / 97.0 + 3 * ph))


def _densa(wps, paso=12.0):
    pts = [list(wps[0])]
    for a, b in zip(wps, wps[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        n = max(1, int(math.ceil(L / paso)))
        for i in range(1, n + 1):
            f = i / n
            pts.append([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f])
    return pts


def _ruta(wps, amp, lam, fz):
    P = _densa(wps)
    n = len(P)
    S = [0.0]
    for i in range(1, n):
        S.append(S[-1] + math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]))
    Lt = S[-1]
    out = []
    for i in range(n):
        a, b = P[max(0, i - 1)], P[min(n - 1, i + 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        tl = math.hypot(tx, ty) or 1.0
        nx, ny = -ty / tl, tx / tl
        w = amp * math.sin(S[i] / lam + fz) * liso(0.0, 150.0, S[i]) * liso(0.0, 150.0, Lt - S[i])
        out.append([P[i][0] + nx * w, P[i][1] + ny * w])
    s = 0.0
    res = []
    for i, q in enumerate(out):
        if i:
            s += math.hypot(q[0] - out[i - 1][0], q[1] - out[i - 1][1])
        res.append([q[0], q[1], s])
    return res


def red(ph, brazos):
    """Los trazos: [{tipo, pts: [[u, v, s_cortina], …]}] (s desde la cortina; negativo río abajo)."""
    R = []
    rio = _ruta([(DC, 0.0), (DC + 500, 40.0), (DC + 1200, -30.0), (DC + 2700, 20.0)], 45.0, 140.0, ph)
    R.append({"tipo": "rio", "pts": [[u, v, -s] for u, v, s in rio]})
    tr = _ruta([(JU, JV), (150.0, 60.0), (DC, 0.0)], 30.0, 120.0, ph + 1)
    Lt = tr[-1][2]
    R.append({"tipo": "tronco", "pts": [[u, v, Lt - s] for u, v, s in tr]})
    defs = [("a", [(JU, JV), (-700.0, -40.0), (-1300.0, 60.0), (-3100.0, -100.0)], 40.0, 160.0, 2),
            ("b", [(JU, JV), (-300.0, 450.0), (-650.0, 1100.0), (-900.0, 2900.0)], 35.0, 150.0, 3),
            ("c", [(JU, JV), (-250.0, -420.0), (-600.0, -1100.0), (-700.0, -2900.0)], 35.0, 150.0, 4)]
    for tipo, wps, amp, lam, k in defs[:max(1, min(3, int(brazos)))]:
        r = _ruta(wps, amp, lam, ph + k)
        R.append({"tipo": tipo, "pts": [[u, v, Lt + s] for u, v, s in r]})
    return R


def indice(R):
    """Los segmentos de la red en celdas de CELDA m: {(i, j): [(a, b, tipo), …]}."""
    idx = {}
    for t in R:
        P = t["pts"]
        for k in range(len(P) - 1):
            a, b = P[k], P[k + 1]
            i0, i1 = int(math.floor(min(a[0], b[0]) / CELDA)), int(math.floor(max(a[0], b[0]) / CELDA))
            j0, j1 = int(math.floor(min(a[1], b[1]) / CELDA)), int(math.floor(max(a[1], b[1]) / CELDA))
            for i in range(i0, i1 + 1):
                for j in range(j0, j1 + 1):
                    idx.setdefault((i, j), []).append((a, b, t["tipo"]))
    return idx


def cerca(idx, u, v):
    """El punto de la red más cercano a (u, v) dentro de RADIO → (d, lat, s, tipo) o None."""
    ci, cj = int(math.floor(u / CELDA)), int(math.floor(v / CELDA))
    best = None
    for i in range(ci - 2, ci + 3):
        for j in range(cj - 2, cj + 3):
            for a, b, tipo in idx.get((i, j), ()):
                du, dv = b[0] - a[0], b[1] - a[1]
                L2 = du * du + dv * dv or 1e-9
                f = max(0.0, min(1.0, ((u - a[0]) * du + (v - a[1]) * dv) / L2))
                pu, pv = a[0] + du * f, a[1] + dv * f
                d = math.hypot(u - pu, v - pv)
                if best is None or d < best[0]:
                    L = math.sqrt(L2)
                    lat = (du * (v - a[1]) - dv * (u - a[0])) / L
                    best = (d, lat, a[2] + (b[2] - a[2]) * f, tipo)
    if best is None or best[0] > RADIO:
        return None
    return best


def fondo(s, tipo):
    if s < 0:
        return 3.0
    fin = FIN.get(tipo, 1e9)
    return 6.0 + 0.02 * s + 150.0 * liso(fin, fin + 700.0, s)


def ancho_fondo(s, tipo):
    if s < 0:
        return 20.0 + 8.0 * liso(0.0, 400.0, -s)
    fin = FIN.get(tipo, 1e9)
    return (20.0 + 26.0 * liso(120.0, 520.0, s)) * (1.0 - 0.45 * liso(fin + 200.0, fin + 900.0, s))


def ancho_pared(s):
    return 120.0 + 110.0 * liso(60.0, 420.0, abs(s))


def cumbre(u, v, ph):
    return HRID * (0.82 + 0.36 * nz(u, v, ph)) + 40.0 * (nz(v * 1.7, u * 1.7, ph + 1.3) - 0.5)


def meandro(s, w, ph):
    return max(0.0, w - 9.0) * 0.7 * math.sin(s / 55.0 + 2 * ph)


def base(idx, u, v, ph):
    """→ (h, g): la altura sin cortina ni compuertas y g (0–1) = en el cauce viejo."""
    c = cerca(idx, u, v)
    hr = cumbre(u, v, ph)
    g = 0.0
    if c is None:
        h = hr
    else:
        d, lat, s, tipo = c
        f, w, cw = fondo(s, tipo), ancho_fondo(s, tipo), ancho_pared(s)
        x = max(0.0, d - w) / cw
        if x >= 1:
            h = hr
        else:
            h = f + (hr - f) * (1 - (1 - x) ** 2.2) + 5.0 * (nz(u * 4.1, v * 4.1, ph + 2.1) - 0.5) * min(1.0, x * 4)
            h += 1.5 * min(1.0, d / w) ** 2
            dc = abs(lat - meandro(s, w, ph))
            g = math.exp(-(dc / 5.5) ** 2) * (1 - liso(w - 6.0, w + 2.0, d))
            h -= 2.8 * g
    e = (((u - UCEN) / RU) ** 4 + (v / RV) ** 4) ** 0.25
    h = h * (1 - liso(0.72, 1.0, e)) - 2.0 * liso(0.97, 1.0, e)
    return h, g


def cortina(u):
    if abs(u - DC) > 220:
        return -1e9
    return ZD - max(0.0, abs(u - DC) - CRESTA) / (TALUD_A if u < DC else TALUD_B)


def sitios(idx, R, ph):
    """Lo que se busca una vez: el estribo de las compuertas (vA), la rápida (A → B), la bocatoma y la cresta."""
    v = 0.0
    while v < 300 and base(idx, DC, v, ph)[0] < ZD - 3:
        v += 1.0
    vA = v + 14.0
    rio = R[0]["pts"]
    ub = DC + CH_U1
    q = min(rio, key=lambda p: abs(p[0] - ub))
    vB = q[1] + 45.0
    # la bocatoma: en el tronco, 330 m antes de la cortina, sobre la ladera derecha donde el fondo está a 45 m
    tr = R[1]["pts"]
    t = min(tr, key=lambda p: abs(p[0] - (DC - 330.0)))
    vb = t[1]
    while vb > t[1] - 300 and base(idx, t[0], vb, ph)[0] < 45.0:
        vb -= 1.0
    # la cresta: de dónde a dónde cruza la garganta
    c0 = 0.0
    while c0 > -300 and base(idx, DC, c0, ph)[0] < ZD:
        c0 -= 1.0
    c1 = 0.0
    while c1 < 300 and base(idx, DC, c1, ph)[0] < ZD:
        c1 += 1.0
    return {"vA": vA, "A": (DC + 4.0, vA), "B": (ub, vB), "UB": t[0], "VB": vb + 5.0, "c0": c0, "c1": min(c1, vA - 17.0)}


def zrapida(f):
    return ZS + (ZEND - ZS) * f


def alto(idx, S, u, v, ph):
    """La altura visible (m): relieve + cortina + compuertas y rápida excavadas."""
    h, _ = base(idx, u, v, ph)
    hd = cortina(u)
    if hd > h:
        h = hd
    vA = S["vA"]
    if DC - 260 <= u <= DC + 4 and abs(v - vA) < 120:
        h = min(h, ZS - 1 + max(0.0, abs(v - vA) - 18.0) * 1.4)
    (au, av), (bu, bv) = S["A"], S["B"]
    du, dv = bu - au, bv - av
    L = math.hypot(du, dv)
    f = ((u - au) * du + (v - av) * dv) / (L * L)
    if -0.02 < f < 1.0:
        lat = (du * (v - av) - dv * (u - au)) / L
        if abs(lat) < 80:
            h = min(h, zrapida(max(0.0, f)) - 0.6 + max(0.0, abs(lat) - CH_W - 1.5) * 1.5)
    return h


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    g = p.get
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "nivel": max(0.0, min(1.0, float(p["nivel"]))), "brazos": max(1, min(3, int(p["brazos"]))),
         "bosque": max(0.0, min(1.0, float(p["bosque"]))), "desfogue": bool(p["desfogue"]),
         "claro": max(0.0, min(1.0, float(g("claro", 0) or 0))), "semilla": int(p["semilla"]),
         "nivel_s": float(g("nivel_s", 6) or 6), "aclara_s": float(g("aclara_s", 3) or 3)}
    for k in ("nivel_final", "nivel_desde", "desfogue_desde", "aclara_desde", "aclara_hasta"):
        r[k] = None if g(k) is None else float(g(k))
    r["usa"] = []
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    R = red(ph, r["brazos"])
    idx = indice(R)
    S = sitios(idx, R, ph)
    z0 = zw(r["nivel"])

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    def f(x, y):
        u, v = local(x, y)
        h = alto(idx, S, u, v, ph)
        if u < DC and h < z0:
            h = z0
        return max(0.0, h) * k

    pol = []
    for i in range(64):
        t = 2 * math.pi * i / 64
        c, s = math.cos(t), math.sin(t)
        pol += mundo(UCEN + RU * math.copysign(abs(c) ** 0.5, c), RV * math.copysign(abs(s) ** 0.5, s))
    esq = [mundo(UCEN - RU, -RV), mundo(UCEN + RU, -RV), mundo(UCEN + RU, RV), mundo(UCEN - RU, RV)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 150, 140, f, pol)]

    def en_ruta(tipo, s_obj):
        for t in R:
            if t["tipo"] == tipo:
                return min(t["pts"], key=lambda q: abs(q[2] - s_obj))
        return None

    tr = R[1]["pts"]
    mid = tr[len(tr) // 2]
    rio = R[0]["pts"]
    lug = {"agua": ("Embalse", (mid[0], mid[1]), z0, 0.9),
           "cortina": ("Cortina", (DC, (S["c0"] + S["c1"]) / 2), ZD, 0.9),
           "compuertas": ("Compuertas", (DC, S["vA"]), ZD + 2, 0.7),
           "bocatoma": ("Bocatoma", (S["UB"], S["VB"]), ZW1 + 8, 0.7),
           "valle": ("Valle bajo el agua", (mid[0], mid[1]), fondo(mid[2], "tronco"), 0.6),
           "garganta": ("Garganta", (DC + 240.0, min(rio, key=lambda q: abs(q[0] - DC - 240))[1]), 20.0, 0.6),
           "rio-abajo": ("Río abajo", (DC + 700.0, min(rio, key=lambda q: abs(q[0] - DC - 700))[1]), 3.0, 0.6)}
    for b in ("a", "b", "c")[:r["brazos"]]:
        q = en_ruta(b, FIN[b] - 150.0)
        if q:
            lug["brazo-" + b] = ("Brazo " + b.upper(), (q[0], q[1]), z0, 0.6)
    r["_lugares"] = {}
    for i, (nombre, (u, v), z, peso) in lug.items():
        x, y = mundo(u, v)
        lev = z * k - RL.en(r["_alturas"], x, y)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(max(0.0, lev), 2)}
    c = mundo(0.0, 0.0)
    r["_recorte"] = {"x": round(c[0], 2), "y": round(c[1], 2), "r": round(1500.0 * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) de lo que se ve de cerca (el lago y la cortina) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return 1500 * k, 1100 * k, math.radians(pz.get("rumbo", 0))
