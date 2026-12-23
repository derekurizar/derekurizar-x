"""Pieza «laderaaldea»: una ladera del altiplano con una aldea dispersa, como escenario completo y genérico (sin lugar
real ni departamento). Casas chicas de adobe con teja y de block con lámina, sueltas y en grupos pequeños, entre muchas
parcelas chicas de milpa y de hortalizas con su lindero de piedra o de arbustos; pinos en manchas irregulares por la
ladera y en las cumbres; un rebaño de ovejas con quien lo cuida; vereda, camino de tierra y cerros detrás; gente
trabajando (personajes de la biblioteca), perros y gallinas de patio.

Centrada en `lugar` y orientada por `rumbo` (u: ladera arriba; v: a su izquierda, a lo largo de las curvas de nivel).
Todo en METROS locales (u, v) × `tamano`.

- EL TERRENO (la misma cuenta que laderaaldea.js → geo): llano al pie (u < U0), la ladera que sube con la pendiente
  hasta U1, los cerros detrás (cumbres en u ≈ UC) y el desvanecido en los costados y al fondo.
- Publica su relieve (`_alturas`: una malla), sus caminos («<id>.camino», «<id>.vereda») y sus lugares: centro, aldea,
  parcela, rebano, pastor, camino, vereda, pinar, cumbre. «rebano» y «pastor» SIGUEN al rebaño (tramos cada medio
  segundo hasta el final del video: la misma cuenta que laderaaldea.js → centroR), así la cámara y las marcas lo
  encuentran en cualquier segundo; el rebaño empieza a avanzar en `rebano_desde_s`.
Resuelta: {x, y, rumbo, tamano, casas, parcelas, hortalizas, pinos, ovejas, pastor, personas, personajes, perros,
gallinas, pendiente, semilla, rebano_desde_s, personas_patio, terrazas, personas_parcela, usa}.
Con personas_patio > 0 publica además «patio»: el patio de la casa fija donde alguien tiende la ropa y desgrana.
Con vereda_vestida > 0 publica el camino «<id>.bajada» (del patio por su sendero hasta la vereda y vereda abajo; sin
patio, la vereda desde la aldea) y el lugar «vereda» pasa a media ladera, entre las parcelas de la orilla."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

U0, U1, UC, UA, UE, VA, VB, FD = -260.0, 330.0, 560.0, -520.0, 900.0, -420.0, 420.0, 240.0
# los caminos (puntos de control en u, v; el mismo Catmull-Rom que laderaaldea.js → curva)
CAMINO = [(-520, -330), (-300, -250), (-190, -150), (-120, -40), (-60, 40), (0, 120), (60, 190), (120, 230), (170, 200),
          (195, 120), (215, 20), (245, -80), (300, -160), (380, -210)]
VEREDA = [(-460, 110), (-300, 90), (-200, 70), (-140, 30), (-80, -20), (-20, -55), (40, -75), (100, -80),
          (160, -65), (220, -80), (280, -60), (360, -10)]
CENTRO = (-50.0, 20.0)
P0 = (-115.0, 110.0)          # la parcela de milpa que siempre está (el lugar «parcela»)
RB = (165.0, 40.0)            # dónde pasta el rebaño (el lugar «rebano»)
PINAR = (250.0, 140.0)        # la primera mancha de pinos
PASO_T = 0.5                  # cada cuánto se publica dónde va el rebaño (s)
# la casa del patio con gente (solo con personas_patio > 0; espejo de laderaaldea.js): de frente ladera abajo, su patio
# PDP m ladera abajo
PCASA, PWD, PR0 = (-30.0, -10.0), 2.6, 7.0
PDP = PWD + 1 + PR0 * 0.6
# la bajada de la vereda vestida (espejo de laderaaldea.js → bajada)
VU_FIN, VU_LUGAR = -235.0, -110.0
SENDERO = [(PCASA[0] - PDP, PCASA[1]), (-50.0, -12.5), (-64.0, -16.5), (-80.0, -20.0)]


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def centro_rebano(t, ph, desde=0.0):
    """Dónde va el centro del rebaño en t (u, v): la misma cuenta que laderaaldea.js → centroR; quieto hasta `desde`."""
    tt = max(0.0, t - desde)
    return RB[0] + 14 * math.sin(tt / 37 + ph), RB[1] + 18 * math.sin(tt / 51 + 0.5 * ph)


def radio_rebano(ovejas):
    return 2.5 + 2.0 * math.sqrt(max(1, min(30, max(0, ovejas))))


def sp(x, w):
    return (x + math.sqrt(x * x + w * w)) / 2


class Geo:
    """La cuenta del terreno (la misma de laderaaldea.js → geo)."""

    def __init__(self, pend, ph):
        self.g = 0.08 + 0.22 * pend + 1.6 * max(0.0, pend - 0.6) ** 2
        self.ph = ph

    def ucr(self, v):
        return UC + 40 * math.sin(v / 180 + self.ph)

    def alto(self, u, v):
        ph, g = self.ph, self.g
        ramp = g * (sp(u - U0, 50) - sp(u - U1, 70))
        amp = 70 + 45 * math.sin(v / 230 + ph) + 30 * math.sin(v / 97 + 2.1 * ph)
        cer = amp * math.exp(-((u - self.ucr(v)) / 170) ** 2)
        ond = 2.5 * math.sin(u / 47 + ph) * math.sin(v / 61 + 0.6 * ph) + 1.4 * math.sin((u - v) / 37 + 2 * ph)
        spur = 9 * math.sin(v / 115 + ph) * liso(U0, U0 + 160, u) * (1 - liso(U1, U1 + 120, u))
        fade = liso(VA - FD, VA, v) * liso(VB + FD, VB, v) * liso(UE + FD, UE, u)
        return fade * (ramp + cer + spur + ond * liso(U0 - 80, U0 + 40, u))

    def vis(self, u, v):
        return max(0.0, self.alto(u, v) - 0.4)


def curva(P, paso=4.0):
    out, n = [], len(P)
    for i in range(n - 1):
        p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(n - 1, i + 2)]
        m = max(2, int(math.ceil(math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / paso)))
        for j in range(m):
            t = j / m
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                                    + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3) for k in (0, 1)))
    out.append(tuple(float(c) for c in P[-1]))
    return out


def bajada(con_patio):
    """La bajada (u, v): con la casa del patio, su sendero hasta la vereda en (−80, −20) y la vereda abajo; sin ella, la
    vereda desde (−20, −55) abajo. La misma cuenta que laderaaldea.js → bajada."""
    V = curva(VEREDA)
    ref = (-80.0, -20.0) if con_patio else (-20.0, -55.0)
    j = min(range(len(V)), key=lambda i: math.hypot(V[i][0] - ref[0], V[i][1] - ref[1]))
    out = curva(SENDERO, 2.0)[:-1] if con_patio else []
    return out + [V[i] for i in range(j, -1, -1)]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "casas": int(p["casas"]), "parcelas": int(p["parcelas"]), "hortalizas": float(p["hortalizas"]),
         "pinos": float(p["pinos"]), "ovejas": int(p["ovejas"]), "pastor": bool(p["pastor"]),
         "personas": int(p["personas"]), "personajes": bool(p["personajes"]), "perros": int(p["perros"]),
         "gallinas": int(p["gallinas"]), "pendiente": float(p["pendiente"]), "semilla": int(p["semilla"]),
         "rebano_desde_s": float(p.get("rebano_desde_s", 0) or 0),
         "personas_patio": max(0, min(4, int(p.get("personas_patio", 0) or 0))),
         "terrazas": max(0.0, min(1.0, float(p.get("terrazas", 0) or 0))),
         "personas_parcela": max(0, min(4, int(p.get("personas_parcela", 0) or 0))),
         "vereda_vestida": max(0.0, min(1.0, float(p.get("vereda_vestida", 0) or 0)))}
    hay_gente = r["personas"] > 0 or (r["pastor"] and r["ovejas"] > 0) or r["personas_patio"] > 0 or r["personas_parcela"] > 0
    usa = []
    if hay_gente:
        usa += ["campesino", "campesina"] if r["personajes"] else ["persona", "mujer"]
        usa.append("persona")
    if r["perros"] or (r["ovejas"] and r["pastor"]):
        usa.append("perro")
    if r["gallinas"]:
        usa.append("gallina")
    r["usa"] = list(dict.fromkeys(usa))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    G = Geo(r["pendiente"], fase(r["semilla"]))

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    cam, ver = curva(CAMINO), curva(VEREDA)
    r["_caminos"] = {p["id"] + ".camino": cadena([mundo(*q) for q in cam]),
                     p["id"] + ".vereda": cadena([mundo(*q) for q in ver])}

    # el relieve: la malla del terreno
    E0, E1, F0, F1 = UA, UE + FD, VA - FD, VB + FD
    caja_loc = [(E0, F0), (E1, F0), (E1, F1), (E0, F1)]
    poligono = [c for q in caja_loc for c in mundo(*q)]
    xs = [mundo(*q)[0] for q in caja_loc]
    ys = [mundo(*q)[1] for q in caja_loc]

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        uu, vv = dx * ux + dy * uy, -dx * uy + dy * ux
        return G.vis(uu, vv) * k

    vv = r["vereda_vestida"] > 0
    if vv:
        bj = bajada(r["personas_patio"] > 0)
        r["_caminos"][p["id"] + ".bajada"] = cadena([mundo(*q) for q in bj])

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 170, 160, f, poligono)]

    # los lugares
    ic = len(cam) // 2
    iv = len(ver) // 2
    lug = {"centro": ("Aldea", CENTRO, 0.8, 0),
           "aldea": ("Aldea", CENTRO, 0.7, 0),
           "parcela": ("Parcela", P0, 0.6, 1.2),
           "rebano": ("Rebaño", RB, 0.6, 0.8),
           "camino": ("Camino", cam[ic], 0.4, 0),
           "vereda": ("Vereda", ver[iv], 0.4, 0),
           "pinar": ("Pinar", PINAR, 0.5, 6),
           "cumbre": ("Cumbre", (G.ucr(0.0), 0.0), 0.5, 0)}
    if vv:
        # a media ladera, entre las parcelas de la orilla: donde la bajada cruza u = VU_LUGAR
        lug["vereda"] = ("Vereda", next((q for q in bj if q[0] < VU_LUGAR), bj[-1]), 0.5, 0)
    if r["personas_patio"] > 0:
        lug["patio"] = ("Patio", (PCASA[0] - PDP, PCASA[1]), 0.6, 1.0)
    r["_lugares"] = {}
    for i, (nombre, (uu, vv), peso, lev) in lug.items():
        x, y = mundo(uu, vv)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][i] = d
    # el rebaño y quien lo cuida se mueven: sus lugares van por tramos (el último con desde_t ≤ t), hasta el final
    if r["ovejas"] > 0:
        ph, desde = fase(r["semilla"]), r["rebano_desde_s"]
        fin = float(getattr(X, "dur", 0) or 0) or 180.0
        RR = radio_rebano(r["ovejas"])
        quien = {"rebano": ("Rebaño", 0.6, 0.8, lambda c: c)}
        if r["pastor"]:
            quien["pastor"] = ("Pastor", 0.5, 1.0, lambda c: (c[0] - RR - 3, c[1] - 2))
        n = int(math.ceil(fin / PASO_T)) + 1
        for i, (nombre, peso, lev, de) in quien.items():
            tr = []
            for j in range(n + 1):
                t = j * PASO_T
                if desde > 0 and 0 < t < desde:
                    continue                                    # quieto hasta que empieza a avanzar
                x, y = mundo(*de(centro_rebano(t, ph, desde)))
                tr.append({"desde_t": round(t, 2), "x": round(x, 2), "y": round(y, 2)})
            r["_lugares"][i] = {"nombre": nombre, "peso": peso, "lev": round(lev * k, 2), "x": tr[0]["x"], "y": tr[0]["y"],
                                "tramos": tr}
    return r


def centro(pz, G):
    a = math.radians(pz["rumbo"])
    k = pz["tamano"]
    return pz["x"] + (CENTRO[0] * math.cos(a) - CENTRO[1] * math.sin(a)) * k, \
        pz["y"] + (CENTRO[0] * math.sin(a) + CENTRO[1] * math.cos(a)) * k
