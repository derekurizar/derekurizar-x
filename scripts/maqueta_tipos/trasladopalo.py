"""Pieza «trasladopalo»: un escenario GENÉRICO de monte del altiplano, de noche o de día: una loma con árboles altos, un
claro arriba con un árbol grande y, al pie de él, un fuego ceremonial con bailadores alrededor; desde el claro, una
vereda de tierra baja por la ladera hasta un pueblo lejano de pocas casas. Un tronco largo, sin ramas, queda tendido al
arranque de la vereda y luego va en hombros de una fila de hombres que lo llevan vereda abajo. Sin lugar real: el trazo,
el árbol, el fuego y el pueblo son ilustrativos (no se afirma la especie, la ruta, la distancia ni cómo se carga).
Centrada en `lugar` (el arranque de la vereda) y orientada por `rumbo` (u: del árbol hacia el pueblo; v: a su
izquierda). METROS × tamano; la misma cuenta vive en video/maqueta/piezas/trasladopalo.js.

- EL TERRENO (`_alturas`, una malla): el claro a H0 = 14 m; detrás, la loma sube; delante, la ladera baja suave hasta
  el valle (0 m) en u = UL; a los lados el monte sube. El pueblo queda en el valle.
- LA VEREDA (`_caminos` «<id>.vereda», con altura por punto): del claro (u = US) al pueblo (u = UF).
- PUBLICA (`_lugares`; también «<id>.<lugar>»): arbol, fuego, vereda (a media cuesta), fila (donde va el tronco con el
  `cargar` de la ficha) y pueblo.
- CENTRO (M3D6, M3D9, resaltar): el claro, entre el fuego y el arranque de la fila (no el medio del bloque, que cae en
  la ladera). Un evento `fase` de esta pieza se mide donde pasa: «fuego» en el fuego y «cargar» donde va el tronco en
  ese momento (fase.py solo pregunta `centro(pz, G)`: se lee el evento que pregunta en la pila; sin él, el claro).
- Con `cargar_s`, el lugar «fila» sigue al tronco (`tramos` cada 1/8 de cargar_dur).
Resuelta: {x, y, rumbo, tamano, cargadores, largo_tronco_m, bailadores, fuego, pueblo_lejos, cargar, cargar_s,
cargar_dur, semilla, escala_gente, borde, usa}."""
import math
import sys

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

BASE = 0.1
H0 = 14.0
U0, U1, V0, V1 = -62.0, 132.0, -42.0, 42.0
UC0, UC1, UL = -44.0, -20.0, 52.0       # el claro (plano) y dónde la ladera llega al valle
US, UF = -26.0, 100.0                   # la vereda: del claro al pueblo
ARBOL = (-39.0, -9.0)
FUEGO = (-33.0, -5.5)
PUEBLO = (110.0, 0.0)
PASO = 1.5


def s3(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def zg(u, v):
    """La altura del terreno (m sobre el suelo del mundo, sin BASE)."""
    if u <= UC0:
        z = H0 + 12.0 * s3((UC0 - u) / (UC0 - U0))
    elif u <= UC1:
        z = H0
    elif u < UL:
        z = H0 * (1 - s3((u - UC1) / (UL - UC1)))
    else:
        z = 0.0
    lado = max(0.0, abs(v) - 20.0)
    fade = 1.0 if u < 64 else max(0.0, 1 - (u - 64) / 24.0)
    return z + 0.016 * lado * lado * fade


def vc(u):
    """El eje de la vereda (v) en u."""
    return 5.0 * math.sin((u - US) / 22.0) if u > US else 0.0


def ruta():
    pts, u = [], US
    while u <= UF + 1e-6:
        v = vc(u)
        pts.append((u, v, zg(u, v)))
        u += PASO
    return pts


def largo_ruta():
    p = ruta()
    return sum(math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) for i in range(1, len(p)))


def punto_en(s):
    p = ruta()
    acc = 0.0
    for i in range(1, len(p)):
        d = math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
        if acc + d >= s:
            f = (s - acc) / (d or 1)
            return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f
        acc += d
    return p[-1][0], p[-1][1]


def centro_fila(largo, cargar):
    """Dónde va el centro del tronco con `cargar` (0 tendido al arranque · 1 a la entrada del pueblo)."""
    L = largo_ruta()
    s0, s1 = largo / 2 + 1.0, L - largo / 2 - 4.0
    k = max(0.0, (cargar - 0.08) / 0.92)
    return punto_en(s0 + (s1 - s0) * k)


def _num(p, k):
    v = p.get(k)
    return None if v is None else float(v)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "cargadores": int(p["cargadores"]), "largo_tronco_m": float(p["largo_tronco_m"]),
         "bailadores": int(p["bailadores"]), "fuego": bool(p["fuego"]), "pueblo_lejos": bool(p["pueblo_lejos"]),
         "cargar": float(p["cargar"]), "cargar_s": _num(p, "cargar_s"), "cargar_dur": float(p["cargar_dur"]),
         "semilla": int(p["semilla"]), "escala_gente": float(p.get("escala_gente") or 1.0),
         "borde": str(p.get("borde") or "bloque"), "usa": ["persona"]}
    if r["borde"] not in ("bloque", "laderas", "bosque"):
        raise X.m3.Falla("M3D2", "%s: `borde` «%s»: bloque, laderas o bosque" % (que, r["borde"]))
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
        return (zg(uu, vv) + BASE) * k

    poligono = [round(c, 2) for q in esq for c in q]
    n = 110 if abs(math.sin(2 * a)) < 0.05 else 140
    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], n, n, f, poligono)]
    r["_recorte"] = [{"poligono": poligono, "suelo": True}]
    pts = ruta()
    cad = cadena([mundo(u, v) for u, v, _ in pts])
    for q, (_, _, z) in zip(cad, pts):
        q.append(round((z + BASE) * k, 2))
    r["_caminos"] = {p["id"] + ".vereda": cad}
    um_ = (UC1 + UL) / 2
    fu, fv = centro_fila(r["largo_tronco_m"], r["cargar"] if r["cargar_s"] is None else 0.0)
    lug = {"arbol": ("Árbol", ARBOL, 0.8),
           "fuego": ("Fuego", FUEGO, 1.0),
           "vereda": ("Vereda", (um_, vc(um_)), 0.6),
           "fila": ("Fila", (fu, fv), 1.0),
           "pueblo": ("Pueblo", PUEBLO, 0.6)}
    r["_lugares"] = {}
    for i, (nombre, (uu, vv), peso) in lug.items():
        x, y = mundo(uu, vv)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    cx, cy = mundo(*CLARO)
    r["_lugares"]["claro"] = {"nombre": "Claro", "x": round(cx, 2), "y": round(cy, 2), "peso": 0.8}
    if r["cargar_s"] is not None:      # la fila sigue al tronco
        tr = []
        for i in range(9):
            q = i / 8.0
            tt = r["cargar_s"] + r["cargar_dur"] * q
            uu, vv = centro_fila(r["largo_tronco_m"], _kc_s(q))
            x, y = mundo(uu, vv)
            tr.append({"desde_t": round(tt if i else 0.0, 2), "x": round(x, 2), "y": round(y, 2)})
        r["_lugares"]["fila"] = {"nombre": "Fila", "tramos": tr, "x": tr[0]["x"], "y": tr[0]["y"], "peso": 1.0}
    return r


CLARO = ((FUEGO[0] + US) / 2 + 3.0, -2.0)   # entre el fuego y el arranque de la fila


def _kc_s(q):
    """El avance del tronco (cargar) a la fracción q de cargar_dur con cargar_s (la cuenta de trasladopalo.js)."""
    if q <= 0:
        return 0.0
    if q < 0.04:
        return 0.08 * s3(q / 0.04)
    return min(1.0, 0.08 + 0.92 * (q - 0.04) / 0.96)


def _evento_que_pregunta(pz):
    """El evento `fase` de esta pieza que está midiendo (fase.py llama centro(pz, G) desde _donde(e, G), y este desde
    puntos(e, u, G) u origen(e, G)): → (evento, u) o (None, None)."""
    try:
        f = sys._getframe(2)
    except ValueError:
        return None, None
    e, u = None, None
    for _ in range(2):          # _donde(e, G) y puntos(e, u, G) | origen(e, G): no más arriba (otra `u` no es la suya)
        if f is None:
            break
        lo = f.f_locals
        if e is None and isinstance(lo.get("e"), dict) and lo["e"].get("pieza") == pz.get("id") and "nombre" in lo["e"]:
            e = lo["e"]
        if e is not None and isinstance(lo.get("u"), (int, float)):
            u = float(lo["u"])
            break
        f = f.f_back
    return e, u


def _en(pz, uu, vv):
    k, a = pz.get("tamano", 1), math.radians(pz.get("rumbo", 0))
    ux, uy = math.cos(a), math.sin(a)
    return pz["x"] + (uu * ux - vv * uy) * k, pz["y"] + (uu * uy + vv * ux) * k


def centro(pz, G):
    e, u = _evento_que_pregunta(pz)
    if e is not None and e.get("nombre") == "fuego":
        return _en(pz, *FUEGO)
    if e is not None and e.get("nombre") == "cargar":
        de, a = float(e.get("de", 0)), float(e.get("a", 1))
        q = 0.0 if u is None else (s3(u) if e.get("curva", "suave") == "suave" else u)
        return _en(pz, *centro_fila(pz.get("largo_tronco_m", 24), de + (a - de) * q))
    return _en(pz, *CLARO)


def huella_m(pz):
    k = pz.get("tamano", 1)
    return (U1 - U0) / 2 * k, (V1 - V0) / 2 * k, math.radians(pz.get("rumbo", 0))
