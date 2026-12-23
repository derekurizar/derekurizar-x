"""Pieza «reunioncomunitaria»: el corredor del salón comunal de un pueblo genérico del altiplano frente a su plaza, con una
reunión de vecinos (ilustrativa, sin lugar real). Bajo el corredor (techo de teja sobre pilares, adobe encalado) la mesa
del comité con tres sentados; delante, en la plaza, los vecinos en sillas en filas que escuchan y una vecina de pie que
habla; en la calle, una patrulla pick-up genérica (sin insignias ni texto) de la que dos agentes caminan hasta la mesa en
la fase «llegada» y se quedan conversando con el comité. Casas de teja, árboles y montañas alrededor.
Centrada en `lugar` (el centro de la escena, en la plaza) y orientada por `rumbo` (u: del salón hacia la plaza; v: a su
izquierda). Todo en METROS locales (u, v); el `lugar` es el origen (0, 0) de esos ejes.

- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): centro, salon, corredor, mesa, comite, oradora,
  asistentes, patrulla, plaza y policias (el centro de los agentes; con un evento `fase` «llegada» sobre esta pieza, por
  TRAMOS de tiempo: el lugar sigue a los agentes).
- Su RELIEVE (`_alturas`): la plaza (plano a BASE), el piso del corredor (plano a BASE + HC) y las gradas (perfiles).
La misma traza vive en video/maqueta/piezas/reunioncomunitaria.js (BASE, HC, PATRULLA, RUTA, FINES, DESF)."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.06
HC = 0.36                                   # el piso del corredor sobre la plaza
PISO = (-20.0, -44.0, 32.0, 44.0)           # u0, v0, u1, v1
COR = (-7.5, -11.6, -0.8, 11.6)             # el corredor (u0, v0, u1, v1)
GRADAS = (0.0, 4.7, -4.7)                   # v de cada grada
MESA = (-4.3, 0.0)
PATRULLA = (18.7, 10.5)
# los agentes: de junto a la patrulla, por la orilla de la plaza, suben la grada de v = 4.7 y quedan junto a la mesa
SALIDAS = [(16.8, 8.5), (16.8, 9.5), (16.9, 11.5), (16.9, 12.5)]
RUTA = [(14.6, 7.4), (8.0, 5.6), (1.0, 4.7), (-1.3, 4.7)]
LADO = [-0.4, 0.4, -0.4, 0.4]
FINES = [(-3.35, 2.45), (-2.55, 1.85), (-3.05, 3.25), (-2.2, 2.85)]
DESF = [0.0, 0.03, 0.1, 0.13]


def _entra_sale(u):
    u = max(0.0, min(1.0, u))
    return 4 * u ** 3 if u < 0.5 else 1 - (-2 * u + 2) ** 3 / 2


def ruta(i):
    lo = LADO[i]
    return [SALIDAS[i]] + [(a, b + lo) for a, b in RUTA] + [FINES[i]]


def en_ruta(R, s):
    L = [0.0]
    for (a, b), (c, d) in zip(R, R[1:]):
        L.append(L[-1] + math.hypot(c - a, d - b))
    s = max(0.0, min(L[-1], s))
    for i in range(len(R) - 1):
        if s <= L[i + 1] or i == len(R) - 2:
            f = (s - L[i]) / ((L[i + 1] - L[i]) or 1.0)
            (a, b), (c, d) = R[i], R[i + 1]
            return a + (c - a) * f, b + (d - b) * f
    return R[-1]


def agente(i, n, fase):
    dmax = DESF[n - 1]
    p = max(0.0, min(1.0, fase * (1 + dmax) - DESF[i]))
    R = ruta(i)
    L = sum(math.hypot(c - a, d - b) for (a, b), (c, d) in zip(R, R[1:]))
    return en_ruta(R, _entra_sale(p) * L)


def centro_agentes(n, fase):
    if n <= 0:
        return PATRULLA[0] - 2.0, PATRULLA[1]
    pts = [agente(i, n, fase) for i in range(n)]
    return sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n


def _mundo(r, k):
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    return lambda u, v: [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]


def filas(n):
    """Cuántas filas de sillas (8 por fila) para n asistentes (los sentados y unas sillas vacías)."""
    sentados = max(1, int(round(n * 0.8)) - 1)
    return max(2, int(math.ceil((sentados + 2) / 8.0)))


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)),
         "asistentes": int(p.get("asistentes", 24)), "policias": int(p.get("policias", 2)),
         "patrulla": bool(p.get("patrulla", True)), "personajes": bool(p.get("personajes", True)),
         "llegada": float(p.get("llegada", 0)), "montanas": bool(p.get("montanas", True)),
         "semilla": int(p.get("semilla", 1))}
    r["asistentes"] = max(10, min(40, r["asistentes"]))
    r["policias"] = max(0, min(4, r["policias"]))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    mundo = _mundo(r, k)
    u0, v0, u1, v1 = PISO
    c0, w0, c1, w1 = COR
    alt = [RL.plano([mundo(u0, v0), mundo(u1, v0), mundo(u1, v1), mundo(u0, v1)], BASE * k),
           RL.plano([mundo(c0, w0), mundo(c1, w0), mundo(c1, w1), mundo(c0, w1)], (BASE + HC) * k)]
    for gv in GRADAS:
        a, b = mundo(0.3, gv), mundo(-0.85, gv)
        alt.append(RL.perfil([[a[0], a[1], BASE * k], [b[0], b[1], (BASE + HC) * k]], 1.3 * k))
    r["_alturas"] = alt
    nf = filas(r["asistentes"])
    pu, pv = centro_agentes(r["policias"], r["llegada"])
    lug = {
        "centro": ("Reunión", (1.0, 1.0), 0.6, 1.0),
        "salon": ("Salón comunal", (-7.4, 0.0), 0.6, 3.2),
        "corredor": ("Corredor", (-4.0, 0.0), 0.5, 1.6),
        "mesa": ("Mesa del comité", MESA, 0.8, HC + 1.0),
        "comite": ("Comité", (-5.1, 0.0), 0.6, HC + 1.0),
        "oradora": ("Vecina que habla", (1.7, -3.5), 0.8, 1.6),
        "asistentes": ("Vecinos", (2.7 + 0.5 * (nf - 1), 0.0), 0.7, 1.0),
        "plaza": ("Plaza", (8.0, 0.0), 0.4, 0.5),
    }
    if r["patrulla"]:
        lug["patrulla"] = ("Patrulla", PATRULLA, 0.6, 1.4)
    if r["policias"]:
        lug["policias"] = ("Agentes", (pu, pv), 0.8, 1.6)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][i] = d
    return r


def con_eventos(lista, eventos, X):
    """El lugar «policias» sigue a los agentes: TRAMOS cada medio segundo de cada evento `fase` «llegada» de esta pieza."""
    out = {}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    for pz in lista:
        n = int(pz.get("policias", 2))
        evs = sorted((e for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == pz["id"]
                      and e.get("nombre") == "llegada"), key=lambda e: e.get("t", 0))
        if not evs or n <= 0:
            continue
        mundo = _mundo(pz, k)
        tramos = []
        for e in evs:
            t0, dur = float(e.get("t", 0)), max(0.1, float(e.get("dur", 1)))
            de, a = float(e.get("de", 0)), float(e.get("a", 1))
            m = max(2, int(dur / 0.5) + 1)
            for j in range(m):
                f = j / (m - 1)
                f = f * f * (3 - 2 * f)
                x, y = mundo(*centro_agentes(n, de + (a - de) * f))
                tramos.append({"desde_t": round(t0 + dur * j / (m - 1), 2), "x": round(x, 2), "y": round(y, 2)})
        out[pz["id"]] = {"policias": {"nombre": "Agentes", "peso": 0.8, "lev": round(1.6 * k, 2), "tramos": tramos}}
    return out


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    return 26.0, 44.0, math.radians(pz.get("rumbo", 0))
