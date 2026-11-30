"""Pieza «salonmorgue»: un trozo GENÉRICO de ladera de barrio con una vereda empinada de gradas entre casas de block y
lámina que sube a un salón comunal sencillo (galera de block con techo de lámina a dos aguas) cuya puerta se abre; ahí se
dejan, en hilera y cubiertos, los bultos que suben en camillas. Sin lugar real: el trazo, el salón y las casas son
ilustrativos. Centrada en `lugar` (la puerta del salón) y orientada por `rumbo` (u: de la puerta del salón hacia abajo
por la vereda; v: a su izquierda). METROS × tamano; la misma cuenta vive en video/maqueta/piezas/salonmorgue.js.

- EL TERRENO (`_alturas`, una malla): la explanada del salón, plana a H0 = 10 m sobre el suelo del mundo, hasta u = UA;
  de ahí la ladera baja en línea recta hasta u = UB, donde llega a 0. El bloque termina en paredes de tierra (corte).
- LA VEREDA (`_caminos` «<id>.vereda», con altura por punto): de abajo (u = UB + 2) a la puerta del salón, por el eje
  vc(u) = 0.9·sen((u − UA)/6), y entra al salón.
- PUBLICA (`_lugares`; también «<id>.<lugar>»): salon (dentro, la hilera), puerta (el umbral), vereda (a media cuesta),
  explanada y abajo (el pie de la vereda).
Resuelta: {x, y, rumbo, tamano, bomberos, vecinos, camillas, bajan_s, suben_s, puerta_s, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

BASE = 0.1
H0, UA, UB = 10.0, -2.0, 28.0
U0, U1, V0, V1 = -16.0, 31.0, -17.0, 17.0
UPUERTA = -4.5


def zg(u):
    """La altura del terreno (m sobre el suelo del mundo, sin BASE) a la distancia u de la puerta, ladera abajo."""
    if u <= UA:
        return H0
    if u >= UB:
        return 0.0
    return H0 * (UB - u) / (UB - UA)


def vc(u):
    """El eje de la vereda (v) en u."""
    return 0.9 * math.sin((u - UA) / 6.0) if u > UA else 0.0


def ruta():
    """La vereda de abajo hacia arriba y hasta dentro del salón: [(u, v, z)]."""
    pts = []
    u = UB + 2.5
    while u > UA:
        pts.append((u, vc(u), zg(u)))
        u -= 1.5
    pts += [(UA, 0.0, H0), (-3.4, 0.0, H0), (UPUERTA, 0.0, H0), (-6.0, 0.0, H0)]
    return pts


def _num(p, k):
    v = p.get(k)
    return None if v is None else float(v)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "bomberos": int(p["bomberos"]), "vecinos": int(p["vecinos"]), "camillas": int(p["camillas"]),
         "bajan_s": _num(p, "bajan_s"), "suben_s": _num(p, "suben_s"), "puerta_s": _num(p, "puerta_s"),
         "semilla": int(p["semilla"]), "usa": ["persona"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    esq = [mundo(U0, V0), mundo(U1, V0), mundo(U1, V1), mundo(U0, V1)]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        uu, vv = dx * ux + dy * uy, -dx * uy + dy * ux
        if uu < U0 or uu > U1 or vv < V0 or vv > V1:
            return 0.0
        return (zg(uu) + BASE) * k

    poligono = [round(c, 2) for q in esq for c in q]
    n = 60 if abs(math.sin(2 * a)) < 0.05 else 80
    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], n, n, f, poligono)]
    r["_recorte"] = [{"poligono": poligono, "suelo": True}]
    cad = cadena([mundo(u, v) for u, v, _ in ruta()])
    for q, (_, _, z) in zip(cad, ruta()):
        q.append(round((z + BASE) * k, 2))
    r["_caminos"] = {p["id"] + ".vereda": cad}
    um_ = (UA + UB) / 2
    lug = {"salon": ("Salón", (-7.0, 0.0), 1.0, 0.3),
           "puerta": ("Puerta del salón", (UPUERTA + 0.3, 0.0), 0.9, 0.0),
           "explanada": ("Explanada", (-3.0, 4.5), 0.5, 0.0),
           "vereda": ("Vereda", (um_, vc(um_)), 0.7, 0.0),
           "abajo": ("Pie de la vereda", (UB, vc(UB)), 0.5, 0.0)}
    r["_lugares"] = {}
    for i, (nombre, (uu, vv), peso, lev) in lug.items():
        x, y = mundo(uu, vv)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 3)
        r["_lugares"][i] = d
    return r


def centro(pz, G):
    """El centro de la huella (la puerta queda a 7.5 m de él, ladera arriba)."""
    k, a = pz.get("tamano", 1), math.radians(pz.get("rumbo", 0))
    d = (U0 + U1) / 2 * k
    return pz["x"] + d * math.cos(a), pz["y"] + d * math.sin(a)


def huella_m(pz):
    """Medio largo (ladera abajo), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (U1 - U0) / 2 * k, (V1 - V0) / 2 * k, math.radians(pz.get("rumbo", 0))
