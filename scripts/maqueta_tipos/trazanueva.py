"""Pieza «trazanueva»: una ciudad colonial NUEVA en su fundación, sobre un valle abierto de pasto y potreros, con una barranca
en un borde. Genérica: sin lugar real. Centrada en `lugar` (el centro de la plaza mayor) y orientada por `rumbo` (u: hacia
el ORIENTE de la traza; v: hacia su NORTE). Todo en METROS locales (u, v) × `tamano`.

- La TRAZA: `calles` calles de norte a sur y otras tantas de oriente a poniente (calles − 1 manzanas por lado, de
  `manzana_m` y calles de 12 m); la plaza mayor es la manzana del centro (con un número impar de calles, la traza tiene una
  manzana más hacia el poniente y el sur). Cuatro frentes: palacio (poniente), ayuntamiento (norte), catedral con el
  palacio arzobispal (oriente) y portal de comercio (sur). Las plazas de barrio, en molinete (una por cuadrante, a la misma
  distancia del centro): norte, oriente, sur y poniente.
- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): plaza, palacio, ayuntamiento, catedral, portal, plaza-norte,
  plaza-oriente, plaza-sur, plaza-poniente (las que haya), borde (el medio del borde de la traza por donde entra el primer
  camino), manzana (una manzana común, para la medida), entrada (donde el primer camino toca la traza) y, con `barranca`,
  barranca.
- Sus CAMINOS «<id>.camino-1» y «<id>.camino-2»: de la orilla del valle hasta la traza (por donde entra la gente) y
  «<id>.ronda»: la vuelta a la plaza mayor por las cuatro calles que la rodean.
- Su RELIEVE (`_alturas`): el piso del valle, un plano a 0.12 m (sin la franja de la barranca).
La misma cuenta de la traza vive en video/maqueta/piezas/trazanueva.js (la recibe resuelta: `caminos_uv`, `barranca_uv`).
Resuelta: {x, y, rumbo, tamano, calles, manzana_m, plazas_barrio, barranca, lado_barranca, personas, medidores, mulas,
carretas, trazado, plazas_marcadas, edificado, poblado, semilla, tamano_gente, caminos_uv, barranca_uv, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

CW = 12.0                 # ancho de calle (m; genérico)
MG = 300.0                # el valle se extiende esto más allá del borde de la traza
DB, WB = 95.0, 34.0       # la barranca: su eje a DB m del borde de la traza y su medio ancho
BASE = 0.12
LADOS = ("oriente", "norte", "poniente", "sur")
ORDEN_PLAZAS = ("norte", "sur", "oriente", "poniente")


def _r(x):
    return int(math.floor(x + 0.5))


def malla_traza(calles, mz):
    """→ (B, c, PASO, lo, hi, o, a): manzanas por lado, índice de la central, paso, extremos de la traza (m) y el molinete."""
    B = int(calles) - 1
    c = B // 2
    paso = mz + CW
    lo = (-c - 0.5) * paso - CW / 2
    hi = (B - c - 0.5) * paso + CW / 2
    o = max(1, _r(B / 4.0))
    a = max(1, _r(o / 2.0))
    return B, c, paso, lo, hi, o, a


def plazas_barrio(n, o, a):
    """Las plazas de barrio (nombre, di, dj en manzanas desde la plaza mayor), en molinete; las primeras `n` del orden."""
    todas = {"norte": (a, o), "oriente": (o, -a), "sur": (-a, -o), "poniente": (-o, a)}
    return [(k, todas[k][0], todas[k][1]) for k in ORDEN_PLAZAS[:max(0, min(4, int(n)))]]


def _borde(lado, coord, lo, hi):
    """El punto del borde de la traza del lado `lado` (índice de LADOS) en la coordenada `coord` a lo largo de ese borde."""
    if lado == 0:
        return (hi, coord)
    if lado == 1:
        return (coord, hi)
    if lado == 2:
        return (lo, coord)
    return (coord, lo)


def _afuera(lado):
    return ((1, 0), (0, 1), (-1, 0), (0, -1))[lado]


def caminos(lado_b, c, paso, lo, hi, semilla):
    """Los dos caminos de afuera (local u, v): del lado opuesto a la barranca y del siguiente, de la orilla del valle al borde."""
    out = []
    for n, (lado, k) in enumerate((((lado_b + 2) % 4, 0.5), ((lado_b + 1) % 4, -0.5))):
        coord = k * paso
        ox, oy = _afuera(lado)
        tx, ty = (0, 1) if lado in (0, 2) else (1, 0)        # a lo largo del borde
        h = lambda i: ((semilla * 7919 + n * 104729 + i * 37) % 1000) / 1000.0 - 0.5
        pts = []
        for d, w in ((MG - 6, 70 * h(1) + 40), (MG * 0.62, 34 * h(2) + 18), (MG * 0.3, 14 * h(3) + 6), (22.0, 2.0), (0.0, 0.0)):
            bx, by = _borde(lado, coord, lo, hi)
            pts.append((round(bx + ox * d + tx * w, 2), round(by + oy * d + ty * w, 2)))
        out.append(pts)
    return out


def barranca(lado_b, lo, hi, semilla):
    """El eje de la barranca (local u, v): a DB m del borde del lado `lado_b`, a lo largo de todo el valle, serpenteando."""
    ox, oy = _afuera(lado_b)
    f1 = (semilla * 0.61) % (2 * math.pi)
    f2 = (semilla * 1.37) % (2 * math.pi)
    pts = []
    n = int((hi - lo + 2 * MG) / 20.0)
    for i in range(n + 1):
        x = lo - MG + (hi - lo + 2 * MG) * i / n
        off = 18 * math.sin(2 * math.pi * x / 520 + f1) + 9 * math.sin(2 * math.pi * x / 190 + f2)
        bx, by = _borde(lado_b, x, lo, hi)
        pts.append((round(bx + ox * (DB + off), 2), round(by + oy * (DB + off), 2)))
    return pts


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    lado_b = LADOS.index(p.get("lado_barranca") or "norte")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "calles": int(p["calles"]), "manzana_m": float(p["manzana_m"]), "plazas_barrio": int(p["plazas_barrio"]),
         "barranca": bool(p["barranca"]), "lado_barranca": LADOS[lado_b], "personas": int(p["personas"]),
         "medidores": int(p["medidores"]), "mulas": int(p["mulas"]), "carretas": int(p["carretas"]),
         "trazado": float(p["trazado"]), "plazas_marcadas": float(p["plazas_marcadas"]), "edificado": float(p["edificado"]),
         "poblado": float(p["poblado"]), "semilla": int(p["semilla"]),
         "tamano_gente": float(p.get("tamano_gente", 1) or 1)}
    r["usa"] = ["persona"] if (r["personas"] or r["medidores"] or r["mulas"] or r["carretas"]) else []
    B, c, paso, lo, hi, o, a = malla_traza(r["calles"], r["manzana_m"])
    cam = caminos(lado_b, c, paso, lo, hi, r["semilla"])
    bar = barranca(lado_b, lo, hi, r["semilla"]) if r["barranca"] else []
    r["caminos_uv"] = [[list(q) for q in cm] for cm in cam]
    r["barranca_uv"] = [list(q) for q in bar]

    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    ang = math.radians(r["rumbo"])
    ux, uy = math.cos(ang), math.sin(ang)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    # el piso del valle (sin la franja de la barranca)
    v0, v1 = lo - MG, hi + MG
    caja = {"u0": v0, "u1": v1, "v0": v0, "v1": v1}
    if r["barranca"]:
        corte = DB - WB - 30.0
        if lado_b == 0:
            caja["u1"] = hi + corte
        elif lado_b == 1:
            caja["v1"] = hi + corte
        elif lado_b == 2:
            caja["u0"] = lo - corte
        else:
            caja["v0"] = lo - corte
    pol = [mundo(caja["u0"], caja["v0"]), mundo(caja["u1"], caja["v0"]), mundo(caja["u1"], caja["v1"]), mundo(caja["u0"], caja["v1"])]
    r["_alturas"] = [RL.plano(pol, BASE * k)]

    h2 = r["manzana_m"] / 2
    ron = h2 + CW / 2
    r["_caminos"] = {p["id"] + ".camino-1": cadena([mundo(u, v) for u, v in cam[0]]),
                     p["id"] + ".camino-2": cadena([mundo(u, v) for u, v in cam[1]]),
                     p["id"] + ".ronda": cadena([mundo(u, v) for u, v in ((ron, -ron), (ron, ron), (-ron, ron), (-ron, -ron), (ron, -ron))])}
    lug = {"plaza": ("Plaza mayor", (0.0, 0.0), 0.8),
           "palacio": ("Palacio", (-paso + h2 - 16.0, 0.0), 0.6),
           "ayuntamiento": ("Ayuntamiento", (0.0, paso - h2 + 10.0), 0.6),
           "catedral": ("Catedral", (paso - h2 + 34.0, -12.0), 0.7),
           "portal": ("Portal", (0.0, -paso + h2 - 8.0), 0.6)}
    usadas = {(0, 0), (-1, 0), (1, 0), (0, 1), (0, -1)}
    for nombre, di, dj in plazas_barrio(r["plazas_barrio"], o, a):
        lug["plaza-" + nombre] = ("Plaza de barrio", (di * paso, dj * paso), 0.5)
        usadas.add((di, dj))
    lim = (-c, B - 1 - c)
    cand = [(-1, -1), (1, 1), (-1, 1), (1, -1), (-2, -1), (2, 1), (-1, -2), (1, 2)]
    mz = next((q for q in cand if q not in usadas and lim[0] <= q[0] <= lim[1] and lim[0] <= q[1] <= lim[1]), (-1, -1))
    lug["manzana"] = ("Manzana", (mz[0] * paso, mz[1] * paso), 0.5)
    e0 = cam[0][-1]
    lug["entrada"] = ("Entrada", e0, 0.5)
    lado_e = (lado_b + 2) % 4
    lug["borde"] = ("Borde de la traza", _borde(lado_e, 0.0, lo, hi), 0.5)
    if r["barranca"]:
        m = bar[len(bar) // 2]
        lug["barranca"] = ("Barranca", m, 0.5)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes: el valle entero (la traza y su margen)."""
    B, c, paso, lo, hi, o, a = malla_traza(pz.get("calles", 12), pz.get("manzana_m", 84))
    k = pz.get("tamano", 1)
    h = (hi - lo) / 2 + MG
    return h * k, h * k, math.radians(pz.get("rumbo", 0))
