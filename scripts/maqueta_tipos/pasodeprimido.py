"""Pieza «pasodeprimido»: un paso deprimido (falso túnel) bajo unas canchas de fútbol junto a una autopista, como ESCENARIO
en corte (esquema: METROS, sin lugar real; las medidas del cajón son las que se le pasan: largo, ancho, hondo). Centrada en
`lugar` (el centro del cajón) y orientada por `rumbo` (u: a lo largo del cajón; v: a su izquierda). Todo se apoya en un
BLOQUE de tierra de DB = hondo + 3 m sobre el suelo del mundo (la grama queda DB más arriba): la cara del bloque se lee
en corte.

- La AUTOPISTA corre a lo largo de u del lado −v (sus carriles, su mediana, su carril auxiliar pegado a las canchas).
- El CAJÓN corre bajo las canchas (v = 0) de u = −largo/2 a +largo/2: muros, losa de fondo, separador central, la losa de
  arriba (60–70 cm) con su membrana y la tierra y la grama encima; la BOCA está en el extremo −u (u = UR) y sale en
  RAMPA hasta la superficie en u = U0, donde un trazo del PLAN (discontinuo) la une al carril auxiliar.
- La SECCIÓN está en u = UC: con la fase «corte», lo que queda en +u de UC (del lado de las canchas) baja bajo el suelo y
  deja ver la cara del corte (ancho y hondo).

La geometría (geo, carriles_cajon, enlace) vive también en video/maqueta/piezas/pasodeprimido.js con los mismos nombres.

Publica:
- `_alturas`: la tapa del bloque (un plano a DB) para que la gente y los vehículos de otros queden encima;
- `_lugares` (también «<id>.<lugar>», con su `lev` sobre la grama: negativo bajo tierra): canchas, cajon, fondo, boca,
  rampa, auxiliar, autopista, union, muro-a, muro-b, seccion, ancho-a, ancho-b, hondo-arriba, hondo-abajo, losa,
  separador, carriles, monton, cancha-1…n, carril-1…n y motos (cada carril del plan en el fondo; el de motos si va);
- `_caminos`: «<id>.autopista-1…n» (cada carril en su sentido: los del lado de las canchas hacia −u) y «<id>.auxiliar»;
- `_recorte`: la huella del bloque (calles no dibuja dentro).
Resuelta: {x, y, rumbo, largo_m, ancho_m, hondo_m, carriles, carril_motos, canchas, carriles_autopista, auxiliar,
vehiculos, jugadores, personajes, cubierta, excavado, seccion, trazo, interior, semilla, tamano_gente, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

TW = 0.8        # grueso de los muros
TF = 0.8        # grueso de la losa de fondo
Z_LS = -0.85    # cara de arriba de la losa superior (bajo 0.85 m de tierra y grama)
Z_LI = -1.5     # cara de abajo de la losa superior (se quitan ~1.5 m de tierra y grama)
NS = 10         # sectores de la losa (ilustrativo: no es el número de sectores de ninguna obra)
IC = 6          # el sector donde va la sección (UC = su borde de −u)
VC = 50.0       # media cancha a lo largo de v (canchas de 100 m con el largo atravesado al cajón)
VB = 68.0       # el fondo del bloque (lado de las canchas)
VSPLIT = -60.0  # donde empieza la franja de la autopista
VFENCE = -57.0  # la malla entre las canchas y la autopista
CARRIL = 3.6
TIPOS_GENTE = ["joven_urbano", "estudiante", "universitario", "nino"]


def geo(largo, ancho, hondo, canchas, na, aux):
    """Lo que el módulo y las reglas calculan igual (metros del marco de la pieza)."""
    L = max(200.0, min(600.0, float(largo)))
    W = max(10.0, min(40.0, float(ancho)))
    H = max(4.0, min(12.0, float(hondo)))
    U0, U1 = -L / 2, L / 2
    LR = max(45.0, min(0.3 * L, H / 0.085))
    UR = U0 + LR
    W2 = W / 2
    ZF = -H
    DB = H + 3.0
    US = [UR + (U1 - UR) * i / NS for i in range(NS + 1)]
    UC = US[IC]
    lcov = U1 - UR
    n = max(1, min(int(canchas), int((lcov - 12) // 58)))
    paso = (lcov - 12) / n
    wc = min(68.0, paso - 10)
    cu = [UR + 6 + paso * (i + 0.5) for i in range(n)]
    na = max(4, min(8, int(na)))
    near, far = na // 2, na - na // 2
    v = VSPLIT - 4.0
    vaux = None
    if aux:
        vaux = (v - CARRIL, v)
        v -= CARRIL
        isla = (v - 1.5, v)
        v -= 1.5
    else:
        isla = None
    cerca = []
    for j in range(near):
        cerca.append((v - CARRIL * (j + 1), v - CARRIL * j))
    v -= CARRIL * near
    mediana = (v - 3.2, v)
    v -= 3.2
    lejos = []
    for j in range(far):
        lejos.append((v - CARRIL * (j + 1), v - CARRIL * j))
    v -= CARRIL * far
    VF = v - 8.5
    return {"L": L, "W": W, "H": H, "U0": U0, "U1": U1, "LR": LR, "UR": UR, "W2": W2, "ZF": ZF, "DB": DB, "US": US,
            "UC": UC, "n": n, "wc": wc, "cu": cu, "cerca": cerca, "lejos": lejos, "mediana": mediana, "vaux": vaux,
            "isla": isla, "VF": VF, "UP0": U0 - 120.0, "UP1": U1 + 25.0}


def enlace(G, s):
    """El trazo del plan de la rampa al carril auxiliar (o al carril de la orilla): s 0–1 → (u, v, medio ancho)."""
    U0 = G["U0"]
    dest = G["vaux"] or G["cerca"][0]
    vd = (dest[0] + dest[1]) / 2
    P = [(U0, 0.0), (U0 - 45.0, 0.0), (U0 - 50.0, vd), (U0 - 95.0, vd)]
    a = 1 - s
    u = a ** 3 * P[0][0] + 3 * a * a * s * P[1][0] + 3 * a * s * s * P[2][0] + s ** 3 * P[3][0]
    v = a ** 3 * P[0][1] + 3 * a * a * s * P[1][1] + 3 * a * s * s * P[2][1] + s ** 3 * P[3][1]
    w = (G["W2"] - TW) * (1 - s) + 1.8 * s
    return u, v, w


def carriles_cajon(G, n, motos):
    """Los carriles del plan dentro del cajón (de −v a +v), como carrilesCajon del .js: la mitad (redondeada hacia arriba)
    en −v del separador, el resto en +v y, si va, el de motos al final del lado +v (más angosto; ilustrativo)."""
    WI = G["W2"] - TW
    nA = (int(n) + 1) // 2
    nB = int(n) - nA
    out = []

    def lado(sg, cuantos, moto):
        a, b = 0.6, WI - 0.5
        pesos = [1.0] * cuantos + ([0.55] if moto else [])
        tot = sum(pesos) or 1.0
        v = a
        for i, w in enumerate(pesos):
            v1 = v + (b - a) * w / tot
            out.append({"v0": sg * v, "v1": sg * v1, "moto": bool(moto and i == len(pesos) - 1)})
            v = v1

    lado(-1, nA, False)
    lado(1, nB, bool(motos))
    return out


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]),
         "largo_m": float(p["largo_m"]), "ancho_m": float(p["ancho_m"]), "hondo_m": float(p["hondo_m"]),
         "carriles": int(p["carriles"]), "carril_motos": bool(p["carril_motos"]), "canchas": int(p["canchas"]),
         "carriles_autopista": int(p["carriles_autopista"]), "auxiliar": bool(p["auxiliar"]),
         "vehiculos": int(p["vehiculos"]), "jugadores": int(p["jugadores"]), "personajes": bool(p["personajes"]),
         "cubierta": str(p["cubierta"]), "excavado": float(p["excavado"]), "seccion": float(p["seccion"]),
         "trazo": float(p["trazo"]), "interior": float(p.get("interior", 0) or 0), "semilla": int(p["semilla"]),
         "tamano_gente": max(1.0, min(2.0, float(p.get("tamano_gente", 1) or 1)))}
    G = geo(r["largo_m"], r["ancho_m"], r["hondo_m"], r["canchas"], r["carriles_autopista"], r["auxiliar"])
    if G["n"] < r["canchas"]:
        X.avisos.append("%s: caben %d canchas sobre %.0f m de cajón cubierto (se pidieron %d)" % (que, G["n"], G["U1"] - G["UR"], r["canchas"]))
    usa = ["carro", "arbol", "persona"]
    if r["jugadores"] and r["personajes"]:
        usa += TIPOS_GENTE
    r["usa"] = sorted(set(usa))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    UP0, UP1, VF, W2, ZF, UC = G["UP0"], G["UP1"], G["VF"], G["W2"], G["ZF"], G["UC"]
    esq = [mundo(UP0, VF), mundo(UP1, VF), mundo(UP1, VB), mundo(UP0, VB)]
    r["_alturas"] = [RL.plano(esq, G["DB"] * k)]
    ucen = (G["UR"] + G["U1"]) / 2
    va = (G["cerca"][0][0] + G["lejos"][-1][0]) / 2
    vaux = G["vaux"] or G["cerca"][0]
    eu, ev, _ = enlace(G, 0.55)
    WI = W2 - TW
    lug = {
        "canchas": ("Canchas", ucen, 30.0, 0.0, 0.8),
        "cajon": ("Paso deprimido", ucen, 0.0, ZF / 2, 1.0),
        "fondo": ("Fondo del cajón", UC - 6.0, WI / 2, ZF, 0.7),
        "boca": ("Boca", G["UR"] - 2.0, 0.0, ZF / 2, 0.9),
        "rampa": ("Rampa", G["U0"] + G["LR"] / 2, 0.0, ZF / 4, 0.6),
        "auxiliar": ("Carril auxiliar", G["U0"] - 60.0, (vaux[0] + vaux[1]) / 2, 0.0, 0.7),
        "autopista": ("Autopista", 0.0, va, 0.0, 0.7),
        "union": ("Unión (plan)", eu, ev, 0.0, 0.5),
        "muro-a": ("Muro", UC, -W2 + TW / 2, ZF / 2, 0.6),
        "muro-b": ("Muro", UC, W2 - TW / 2, ZF / 2, 0.6),
        "seccion": ("Sección", UC, 0.0, ZF / 2, 0.9),
        "ancho-a": ("Ancho", UC, -W2, 0.0, 0.5),
        "ancho-b": ("Ancho", UC, W2, 0.0, 0.5),
        "hondo-arriba": ("Hondo", UC, W2 + 1.5, 0.0, 0.5),
        "hondo-abajo": ("Hondo", UC, W2 + 1.5, ZF, 0.5),
        "losa": ("Losa", UC, 0.0, (Z_LS + Z_LI) / 2, 0.6),
        "separador": ("Separador central", UC - 4.0, 0.0, ZF / 2, 0.6),
        "carriles": ("Carriles (plan)", UC - 10.0, -WI / 2, ZF, 0.6),
        "monton": ("Tierra excavada", G["U0"] + G["LR"] * 0.5, W2 + 18.0, 2.0, 0.4),
    }
    for i, u in enumerate(G["cu"]):
        lug["cancha-%d" % (i + 1)] = ("Cancha %d" % (i + 1), u, 30.0, 0.0, 0.5)
    # cada carril del plan en el fondo del cajón (carril-1…n de −v a +v; el de motos, «motos»): para que `partes` los nombre
    j = 0
    for c in sorted(carriles_cajon(G, r["carriles"], r["carril_motos"]), key=lambda c: c["v0"] + c["v1"]):
        vm = (c["v0"] + c["v1"]) / 2
        if c["moto"]:
            lug["motos"] = ("Carril de motos (plan)", UC - 10.0, vm, ZF, 0.5)
        else:
            j += 1
            lug["carril-%d" % j] = ("Carril %d (plan)" % j, UC - 10.0, vm, ZF, 0.5)
    r["_lugares"] = {}
    for i, (nombre, u, v, z, peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(z * k, 2)}
    # los caminos de la autopista: lejos (+u), cerca (−u) y el auxiliar (−u)
    N = 30
    ida = lambda v: cadena([mundo(UP0 + 2 + (UP1 - UP0 - 4) * i / N, v) for i in range(N + 1)])
    vuelta = lambda v: cadena([mundo(UP1 - 2 - (UP1 - UP0 - 4) * i / N, v) for i in range(N + 1)])
    cam = {}
    j = 0
    for a0, a1 in G["lejos"][::-1]:
        j += 1
        cam["%s.autopista-%d" % (p["id"], j)] = ida((a0 + a1) / 2)
    for a0, a1 in G["cerca"][::-1]:
        j += 1
        cam["%s.autopista-%d" % (p["id"], j)] = vuelta((a0 + a1) / 2)
    if G["vaux"]:
        cam["%s.auxiliar" % p["id"]] = vuelta((G["vaux"][0] + G["vaux"][1]) / 2)
    r["_caminos"] = cam
    pol = [c for q in esq for c in q]
    r["_recorte"] = [{"poligono": [round(c, 2) for c in pol]}]
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo del cajón) y medio ancho (m) desde el centro del cajón, y el rumbo en radianes."""
    g = geo(pz.get("largo_m", 460), pz.get("ancho_m", 26), pz.get("hondo_m", 7.5), pz.get("canchas", 4),
            pz.get("carriles_autopista", 6), pz.get("auxiliar", True))
    return max(-g["UP0"], g["UP1"]), max(-g["VF"], VB), math.radians(pz.get("rumbo", 0))
