"""Pieza «terraceriamonte»: una TERRACERÍA que sube en curvas por una ladera de montaña con pinos, talud, cuneta, charcos y
huellas de rodada, con una aldea dispersa arriba y su vereda; con fases (lluvia, lodo, derrumbe, hundimiento). La misma
geometría del eje que «caminomonte» (U = 170 m, `curvas` medias ondas, sube `pendiente_m` desde 5 m sobre el suelo),
centrada en `lugar` y orientada por `rumbo` (hacia dónde sube: u); el monte y la aldea a la izquierda de quien sube.

Publica «<id>», «<id>.carril-1» (subida) y «<id>.carril-2» (bajada), su relieve (`_alturas`, la calzada) y sus lugares
(derrumbe, lodazal, hundimiento, curva-alta, aldea, vereda, talud), con `lev` (su altura sobre el suelo del mundo) porque el
monte de la pieza no es relieve publicado. Las fracciones del camino (FR) son las mismas de terraceriamonte.js."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena, desplazar

U = 170.0          # medio largo del eje (m)
H0 = 5.0           # altura del camino al pie (m sobre el suelo)
CARRIL = 1.65      # del eje al centro de cada carril (m)
W = 3.7            # medio ancho del firme (m)
C3 = W + 1.25      # la orilla de la cuneta, donde empieza el talud
FR = {"hundimiento": 0.24, "lodazal": 0.44, "derrumbe": 0.64, "vereda": 0.8}   # dónde pasa cada cosa (fracción del camino)


def amplitud(n):
    k = math.pi * n / (2 * U)
    return min(28.0, 1.0 / (50.0 * k * k)), k


def eje_local(n, paso=4.0):
    """El eje en metros locales (u, v): de u = −U a +U."""
    A, k = amplitud(n)
    m = int(2 * U / paso)
    return [(-U + 2 * U * i / m, A * math.sin(k * (2 * U * i / m))) for i in range(m + 1)]


def _geo(n):
    """vc, vcp, s(u) y u(s) del eje (paso de 1 m, como el .js)."""
    A, kk = amplitud(n)
    vc = lambda u: A * math.sin(kk * (u + U))
    vcp = lambda u: A * kk * math.cos(kk * (u + U))
    SS = [0.0]
    for i in range(1, int(2 * U) + 1):
        SS.append(SS[-1] + math.hypot(1.0, vc(-U + i) - vc(-U + i - 1)))
    LT = SS[-1]

    def u_de(s):
        s = max(0.0, min(LT, s))
        for i in range(1, len(SS)):
            if SS[i] >= s:
                return -U + i - 1 + (s - SS[i - 1]) / max(1e-6, SS[i] - SS[i - 1])
        return U
    return vc, vcp, LT, u_de, kk


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    n = int(p["curvas"])
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "curvas": n, "pendiente_m": float(p["pendiente_m"]),
         "lluvia": float(p.get("lluvia") or 0), "lodo": float(p.get("lodo") or 0),
         "derrumbe": float(p.get("derrumbe") or 0), "hundimiento": float(p.get("hundimiento") or 0),
         "casas": int(p["casas"]), "vecinos": int(p["vecinos"]), "caminantes": int(p["caminantes"]),
         "empujan": int(p["empujan"]), "personajes": bool(p.get("personajes", True)), "pickup": bool(p.get("pickup", True)),
         "pickup_s": float(p["pickup_s"]), "semilla": int(p["semilla"]),
         "claro_aldea": float(p["claro_aldea"] if p.get("claro_aldea") is not None else 1.0),
         "entre_lodo": int(p["entre_lodo"] if p.get("entre_lodo") is not None else 3)}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    eje = [mundo(u, v) for u, v in eje_local(n)]
    caminos = {p["id"]: cadena(eje),
               p["id"] + ".carril-1": cadena(desplazar(eje, -CARRIL * k)),
               p["id"] + ".carril-2": cadena(desplazar(eje, CARRIL * k)[::-1])}
    r["_caminos"] = caminos
    # SU RELIEVE: la calzada, a la altura a la que la dibuja terraceriamonte.js (H0 al pie y `pendiente_m` más arriba)
    suelo = getattr(S, "suelo_base", S.suelo)
    cad, base0 = caminos[p["id"]], suelo(r["x"], r["y"])
    L = cad[-1][2] or 1.0
    r["_alturas"] = [RL.perfil([[q[0], q[1], base0 - suelo(q[0], q[1]) + ((H0 + 0.06) * r["tamano"] + r["pendiente_m"] * q[2] / L) / um] for q in cad],
                               (W + 0.3) * k)]
    # SUS LUGARES (con lev: el monte de la pieza no es relieve publicado)
    vc, vcp, LT, u_de, kk = _geo(n)
    PL = r["pendiente_m"] / r["tamano"]
    hr = lambda s: H0 + PL * max(0.0, min(LT, s)) / LT

    def en_s(s, d):
        u = u_de(s)
        th = math.atan(vcp(u))
        return u - d * math.sin(th), vc(u) + d * math.cos(th)

    def lugar(nombre, s, d, h, peso=0.5):
        uu, vv = en_s(s, d)
        x, y = mundo(uu, vv)
        return {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(h * r["tamano"] / um, 2)}

    A, _ = amplitud(n)
    apices = [(j + 0.5) * math.pi / kk - U for j in range(n)]
    ua = max(apices)
    s_alta = min(range(int(2 * U) + 1), key=lambda i: abs(u_de(i * LT / (2 * U)) - ua)) * LT / (2 * U)
    dl = C3 + 3.9                                   # el labio del talud (en promedio)
    # la aldea: arriba del camino, del lado del monte, en la parte alta de la ladera
    ua_ = 112.0
    sa = min(range(int(2 * U) + 1), key=lambda i: abs(u_de(i * LT / (2 * U)) - ua_)) * LT / (2 * U)
    r["_lugares"] = {
        "derrumbe": lugar("Derrumbe", FR["derrumbe"] * LT, 1.6, hr(FR["derrumbe"] * LT) + 1.4),
        "lodazal": lugar("Lodazal", FR["lodazal"] * LT, 0.0, hr(FR["lodazal"] * LT) + 0.2),
        "hundimiento": lugar("Hundimiento", FR["hundimiento"] * LT, -(W + 1.4), hr(FR["hundimiento"] * LT) - 0.6),
        "curva-alta": lugar("Curva alta", s_alta, 0.0, hr(s_alta) + 0.2),
        "vereda": lugar("Vereda", FR["vereda"] * LT + 6, dl + 1.5, hr(FR["vereda"] * LT + 6) + 7.0),
        "aldea": lugar("Aldea", sa, dl + 34, hr(sa) + 7.75 + 0.5 * 34, 0.6),
        "talud": lugar("Talud", FR["derrumbe"] * LT, C3 + 3, hr(FR["derrumbe"] * LT) + 5.0),
    }
    return r


def tramos(pz):
    k, a = pz.get("tamano", 1), math.radians(pz.get("rumbo", 0))
    ux, uy = math.cos(a), math.sin(a)
    return [[(pz["x"] + (u * ux - v * uy) * k, pz["y"] + (u * uy + v * ux) * k, False) for u, v in eje_local(pz["curvas"], 10.0)]]


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return 175 * k, 135 * k, math.radians(pz.get("rumbo", 0))
