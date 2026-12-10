"""Pieza «valleanil»: un valle seco GENÉRICO del oriente en la colonia (sin lugar real), con su río al medio y laderas a los
dos lados: al principio ranchos indígenas y milpas en el fondo, con gente que trabaja, y una fila de cargadores con bulto a
la espalda que sale por la vereda; con las fases, el fondo se llena de potreros cercados, corrales con ganado, una casa de
hacienda de teja con corredor y un obraje de añil de tres pilas en grada, y los ranchos aparecen en las laderas altas.

Centrada en `lugar` y orientada por `rumbo` (u: a lo largo del valle, hacia donde corre el río; v: a su izquierda, al otro
lado del río). Todo en METROS locales (u, v) × `tamano`.

- EL TERRENO (la misma cuenta que valleanil.js → geo): el fondo casi plano a ≈ 1.6 m con el cauce del río (vr(u)); a cada
  lado, desde el pie de la ladera (vf(u, lado)), una ladera que sube ≈ 30 m, una banca (las laderas altas, donde aparecen
  los ranchos) y la cresta a ≈ 64–88 m; detrás baja al suelo del mundo. En los extremos de u baja a cero.
- Publica su relieve (`_alturas`: una malla del terreno), su huella (`_recorte`), sus CAMINOS «<id>.vereda» (del caserío
  del fondo a la cresta) y «<id>.rio», y sus LUGARES: valle, rio, ranchos, vereda, potreros, casa-hacienda, obraje,
  corrales, ranchos-ladera.
Resuelta: {x, y, rumbo, tamano, ranchos, cargadores, ganado, peones, vaqueros, vaciado, hacendado, en_laderas,
tamano_gente, rio, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

UA, UB, FDU = -420.0, 420.0, 120.0
HF0, HB, HB2 = 1.6, 30.0, 7.0
D1, D2, D3, D4, D5 = 75.0, 140.0, 220.0, 320.0, 360.0
BAJA = 0.3                                   # lo que el terreno visible queda bajo la cuenta (como mesetaalta)

# la disposición (u, v) — la misma en valleanil.js
CASA = (-70.0, -88.0)
CORRAL = (-128.0, -62.0)
OBRAJE = (24.5, -40.0)                       # la pila del batido
POTREROS = [(55.0, 260.0, -140.0, -26.0), (-330.0, -175.0, -140.0, -26.0), (-270.0, -55.0, 24.0, 134.0), (-35.0, 230.0, 24.0, 132.0)]
# la vereda: (u, v, rel) — rel = 1: v es la distancia desde el pie de la ladera (+v)
VEREDA = [(-60, 70, 0), (-98, 96, 0), (-104, -8, 1), (-128, 26, 1), (-98, 50, 1), (-132, 80, 1), (-165, 98, 1),
          (-188, 150, 1), (-162, 182, 1), (-204, 222, 1), (-232, 270, 1), (-252, 330, 1)]
# los ranchos de la ladera: (u, lado) en la banca (d = 100)
LADERA = [(-70, 1), (-110, 1), (-20, 1), (-215, 1), (30, 1), (-110, -1), (-260, 1), (80, 1), (10, -1), (130, 1), (-230, -1), (130, -1)]


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


class Geo:
    """La cuenta del terreno (la misma de valleanil.js → geo)."""

    def __init__(self, ph, rio=True):
        self.ph, self.rio = ph, rio

    def vf(self, u, s):
        ph = self.ph
        return 150 + 10 * math.sin(u / 130 + ph) if s > 0 else 158 + 12 * math.sin(u / 115 + 1.3 * ph)

    def hc(self, u, s):
        return 76 + 12 * math.sin(u / 170 + self.ph * (1.7 if s > 0 else 2.3))

    def vr(self, u):
        return 10 * math.sin(u / 95 + self.ph) + 5 * math.sin(u / 41 + 2 * self.ph)

    def ladera(self, u, d, s):
        if d <= 0:
            return 0.0
        if d < D1:
            return HB * liso(0, D1, d)
        if d < D2:
            return HB + HB2 * (d - D1) / (D2 - D1)
        hc = self.hc(u, s)
        if d < D3:
            return HB + HB2 + (hc - HB - HB2) * liso(D2, D3, d)
        return hc * (1 - liso(D3, D4, d))

    def alto(self, u, v):
        s = 1 if v >= 0 else -1
        vf = self.vf(u, s)
        av = abs(v)
        d = av - vf
        base = HF0 + 0.008 * min(av, vf)
        ond = 2.2 * math.sin(u / 47 + self.ph) * math.sin(v / 33 + 0.6 * self.ph) * liso(5, 40, d) * (1 - liso(250, D4, d))
        rio = -1.4 * (1 - liso(3.5, 7.5, abs(v - self.vr(u)))) if self.rio else 0.0
        fu = 1 - liso(UB, UB + FDU, abs(u))
        fv = 1 - liso(D4, D5, d)
        return max(0.0, (base + self.ladera(u, d, s) + ond + rio) * fu * fv)

    def vis(self, u, v):
        return max(0.0, self.alto(u, v) - BAJA)

    def vereda(self):
        return [(u, (self.vf(u, 1) + w) if rel else w) for u, w, rel in VEREDA]

    def ladera_pt(self, i):
        u, s = LADERA[i]
        return u, s * (self.vf(u, s) + 100)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    g = lambda k, d: p.get(k) if p.get(k) is not None else d
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(g("rumbo", 0)), "tamano": float(g("tamano", 1)),
         "ranchos": int(g("ranchos", 10)), "cargadores": int(g("cargadores", 6)), "ganado": int(g("ganado", 18)),
         "peones": int(g("peones", 5)), "vaqueros": int(g("vaqueros", 1)), "vaciado": float(g("vaciado", 0)),
         "hacendado": float(g("hacendado", 0)), "en_laderas": p.get("en_laderas"),
         "tamano_gente": float(g("tamano_gente", 1.25)), "rio": bool(g("rio", True)), "semilla": int(g("semilla", 1))}
    if r["en_laderas"] is not None:
        r["en_laderas"] = float(r["en_laderas"])
    r["usa"] = ["persona", "mujer"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    G = Geo(fase(r["semilla"]), r["rio"])

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    # el relieve: la malla del terreno (lo pisan la gente y los animales de esta pieza y de las demás)
    E0, E1 = UA - FDU, UB + FDU
    F0, F1 = -(170 + D5), 160 + D5
    loc = [(E0, F0), (E1, F0), (E1, F1), (E0, F1)]
    esq = [mundo(*q) for q in loc]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]
    caja = [min(xs), min(ys), max(xs), max(ys)]
    paso = 8.0 * k
    nx = max(2, min(170, int(round((caja[2] - caja[0]) / paso)) + 1))
    ny = max(2, min(170, int(round((caja[3] - caja[1]) / paso)) + 1))

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return G.vis(dx * ux + dy * uy, -dx * uy + dy * ux) * k

    pol = [c for q in esq for c in q]
    r["_alturas"] = [RL.malla(caja, nx, ny, f, pol)]
    r["_recorte"] = [{"poligono": [round(c, 2) for c in pol], "suelo": True}]

    # los caminos: la vereda (del caserío del fondo a la cresta) y el río
    ver = G.vereda()
    rio = [(u, G.vr(u)) for u in range(int(UA), int(UB) + 1, 20)]
    r["_caminos"] = {p["id"] + ".vereda": cadena([mundo(u, v) for u, v in ver]),
                     p["id"] + ".rio": cadena([mundo(u, v) for u, v in rio])}

    # los lugares
    nl = max(3, min(12, int(math.ceil(r["ranchos"] * 0.75))))
    arriba = [G.ladera_pt(i) for i in range(nl) if LADERA[i][1] > 0][:4]
    lu = sum(q[0] for q in arriba) / len(arriba)
    lv = sum(q[1] for q in arriba) / len(arriba)
    pm = POTREROS[2]
    lug = {"valle": ("Valle", (0.0, 0.0), 0.8, 2.0),
           "rio": ("Río", (-20.0, G.vr(-20.0)), 0.6, 0.5),
           "ranchos": ("Ranchos", (-60.0, 80.0), 0.7, 2.0),
           "vereda": ("Vereda", ver[5], 0.5, 1.0),
           "potreros": ("Potreros", ((pm[0] + pm[1]) / 2, (pm[2] + pm[3]) / 2), 0.6, 1.0),
           "casa-hacienda": ("Casa de hacienda", CASA, 0.8, 3.0),
           "obraje": ("Obraje", OBRAJE, 0.8, 1.5),
           "corrales": ("Corrales", CORRAL, 0.6, 1.0),
           "ranchos-ladera": ("Ranchos de la ladera", (lu, lv), 0.7, 2.0)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 3)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes: el valle entero, de cresta a cresta."""
    k = pz.get("tamano", 1)
    return (UB + FDU) * k, (165 + D5) * k, math.radians(pz.get("rumbo", 0))
