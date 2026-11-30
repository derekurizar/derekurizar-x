"""Pieza «callecorte»: una cuadra de calle de ciudad GENÉRICA cortada de frente (esquema, sin escala ni profundidades
reales). Centrada en `lugar` y orientada por `rumbo` (u: a lo largo de la calle; v: a su izquierda; la CARA DEL CORTE es
v = VC, del lado −v: se ve de frente con azimut = rumbo). METROS × `tamano`; z = altura sobre la calzada (0); el bloque
de tierra baja D y se apoya en el suelo del mundo (la calle queda D más arriba).

La geometría (VC, VAF, VAB, VFA, VB, D, los postes, las casas, los tragantes, la cuadrilla, la toma) vive también en
video/maqueta/piezas/callecorte.js con los mismos nombres (`geo`).

La pieza PUBLICA:
- `_alturas`: la tapa del bloque (un plano a D) para que la gente y los vehículos de otros queden encima;
- `_lugares` (también «<id>.<lugar>»): calle, acera-frente, acera-fondo, cables, cuadrilla, tubo-agua, toma, fuga,
  colector, acometidas, acometida-subterranea, poste-1…n, tragante-1…m, casa-1…n (con su `lev` SOBRE LA CALZADA: el núcleo ya suma la tapa del bloque, D);
- `_caminos`: «<id>.carril-1» (sentido +u), «<id>.carril-2» (sentido −u), «<id>.acera-frente», «<id>.acera-fondo»;
- `_recorte`: la huella (calles no dibuja dentro).
`elementos` (viaja al motor): [x, y, i] por cada elemento que `resaltar` puede avivar con `elemento`: 0 cables,
1 agua, 2 colector, 3 acometidas, 4 cuadrilla.
Resuelta: {x, y, rumbo, tamano, largo_m, cables, postes, cuadrilla, retiro_desde, personas, casas, acometida_subterranea,
abierto, colector_agua, lluvia, semilla, elementos, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

VC = -11.0     # la cara del corte (borde de la acera del frente)
VAF = -8.5     # el bordillo del frente
VAB = 3.5      # el bordillo del fondo
VFA = 7.0      # la línea de fachadas
VB = 23.0      # el fondo del bloque
D = 12.0       # el hondo del bloque bajo la calzada
V_POSTE = -9.0
V_CARRIL = (-5.5, 0.5)
Z_AGUA, Z_COL = -1.7, -7.6
V_DENTRO = 0.4  # lo que se publica en la cara del corte, así de adentro (dentro del plano de `_alturas`)
ELEM = ["cables", "agua", "colector", "acometidas", "cuadrilla"]


def geo(largo_m, postes, casas):
    """Lo que el módulo y las reglas calculan igual (metros del marco de la pieza, sin `tamano`)."""
    L = max(30.0, min(100.0, largo_m / 2.0))
    P = max(2, min(8, postes))
    pu = [-L + 6 + (2 * L - 12) * j / (P - 1) for j in range(P)]
    n = max(4, min(16, casas))
    w = (2 * L - 8) / n
    cu = [-L + 4 + w * (i + 0.5) for i in range(n)]
    nt = max(2, int(round(2 * L / 30)))
    tu = []
    for k in range(nt):
        u = -L + 2 * L * (k + 0.5) / nt
        for p in pu:
            if abs(u - p) < 3:
                u = p + (3 if u >= p else -3)
        tu.append(u)
    jA = (P - 1) // 2
    jB = min(P - 1, jA + 1)
    uc = (pu[jA] + pu[jB]) / 2
    iT = max(0, n // 4 - 1)
    ut = cu[iT] + 1.5
    iS = max(0, n - 2)
    return {"L": L, "pu": pu, "cu": cu, "w": w, "tu": tu, "jA": jA, "jB": jB, "uc": uc, "iT": iT, "ut": ut,
            "uf": ut + 3.0, "iS": iS}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "largo_m": float(p["largo_m"]), "cables": float(p["cables"]), "postes": int(p["postes"]),
         "cuadrilla": bool(p["cuadrilla"]), "retiro_desde": None, "personas": int(p["personas"]),
         "casas": int(p["casas"]), "acometida_subterranea": bool(p["acometida_subterranea"]),
         "abierto": float(p["abierto"]), "colector_agua": str(p["colector_agua"]), "lluvia": float(p["lluvia"]),
         "semilla": int(p["semilla"])}
    if p.get("retiro_desde") is not None:
        if not r["cuadrilla"]:
            X.avisos.append("%s: retiro_desde sin cuadrilla: nadie baja el cable" % que)
        r["retiro_desde"] = float(p["retiro_desde"])
    usa = ["carro"]
    if r["personas"] or r["cuadrilla"]:
        usa.insert(0, "persona")
    r["usa"] = usa
    G = geo(r["largo_m"], r["postes"], r["casas"])
    L = G["L"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    esq = [mundo(-L, VC), mundo(L, VC), mundo(L, VB), mundo(-L, VB)]
    r["_alturas"] = [RL.plano(esq, D * k)]
    pu, cu, tu = G["pu"], G["cu"], G["tu"]
    jA, jB = G["jA"], G["jB"]
    iS = G["iS"]
    lug = {
        "calle": ("Calle", (0.0, (V_CARRIL[0] + V_CARRIL[1]) / 2), 0.8, 0.0),
        "acera-frente": ("Acera", (0.0, (VC + VAF) / 2), 0.5, 0.2),
        "acera-fondo": ("Acera", (0.0, (VAB + VFA) / 2), 0.5, 0.2),
        "cables": ("Cables aéreos", ((pu[0] + pu[1]) / 2, V_POSTE), 0.9, 6.6),
        "cuadrilla": ("Cuadrilla", (G["uc"], V_CARRIL[0]), 0.8, 4.0),
        "tubo-agua": ("Tubo de agua potable", (-0.55 * L, VC), 0.9, Z_AGUA),
        "toma": ("Toma clandestina", (G["ut"], VC), 0.8, Z_AGUA + 0.6),
        "fuga": ("Fuga", (G["uf"], VC), 0.8, Z_AGUA),
        "colector": ("Colector", (0.35 * L, VC), 1.0, Z_COL),
        "acometidas": ("Acometidas", (cu[min(len(cu) - 1, 1)], (V_POSTE + VFA) / 2), 0.7, 5.6),
        "acometida-subterranea": ("Acometida subterránea", (min(pu, key=lambda q: abs(q - cu[iS])), VC), 0.7, -0.9),
    }
    for j, u in enumerate(pu):
        lug["poste-%d" % (j + 1)] = ("Poste %d" % (j + 1), (u, V_POSTE), 0.5, 8.0)
    for j, u in enumerate(tu):
        lug["tragante-%d" % (j + 1)] = ("Tragante %d" % (j + 1), (u, VAF + 0.45), 0.5, 0.0)
    for i, u in enumerate(cu):
        lug["casa-%d" % (i + 1)] = ("Casa %d" % (i + 1), (u, VFA + 4.0), 0.4, 2.0)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, z) in lug.items():
        # `lev` sobre la TAPA del bloque (la calzada): el núcleo ya suma el relieve que publica `_alturas` (D);
        # lo que está en la cara del corte se publica un poco adentro, para caer siempre dentro del plano
        x, y = mundo(u, max(v, VC + V_DENTRO))
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(z * k, 2)}
    # lo que `resaltar` aviva con `elemento`: el punto más cercano decide
    el = [("cables", 0)] + [("poste-%d" % (j + 1), 0) for j in range(len(pu))]
    el += [("tubo-agua", 1), ("toma", 1), ("fuga", 1), ("colector", 2)]
    el += [("tragante-%d" % (j + 1), 2) for j in range(len(tu))]
    el += [("acometidas", 3), ("acometida-subterranea", 3), ("cuadrilla", 4)]
    r["elementos"] = [[r["_lugares"][n]["x"], r["_lugares"][n]["y"], i] for n, i in el]
    paso = lambda v: cadena([mundo(-L + 2 * L * i / 24, v) for i in range(25)])
    r["_caminos"] = {p["id"] + ".carril-1": paso(V_CARRIL[0]),
                     p["id"] + ".carril-2": cadena([mundo(L - 2 * L * i / 24, V_CARRIL[1]) for i in range(25)]),
                     p["id"] + ".acera-frente": paso((VC + VAF) / 2),
                     p["id"] + ".acera-fondo": paso((VAB + VFA) / 2)}
    c = mundo(0.0, (VC + VB) / 2)
    r["_recorte"] = {"x": round(c[0], 2), "y": round(c[1], 2), "r": round(math.hypot(L, (VB - VC) / 2) * k, 2)}
    return r


def elemento(pz, x, y):
    """El elemento (0 cables · 1 agua · 2 colector · 3 acometidas · 4 cuadrilla) del lugar nombrado: el más cercano."""
    mejor, dm = -1, 1e18
    for ex, ey, i in pz.get("elementos", []):
        d = math.hypot(ex - x, ey - y)
        if d < dm:
            mejor, dm = i, d
    return mejor


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de la calle) y medio ancho (m), y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    g = geo(float(pz.get("largo_m", 120)), int(pz.get("postes", 5)), int(pz.get("casas", 10)))
    return g["L"] * k, (VB - VC) / 2 * k, math.radians(pz.get("rumbo", 0))
