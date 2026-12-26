"""Pieza «tablerofichas»: de 2 a 6 fichas gruesas con su objeto encima, sobre un tablero de trabajo, conectadas en orden.
Un esquema genérico (pasos de un proceso, partes de un sistema), no un lugar real.

El centro del tablero queda en `lugar` y quien lee, hacia `rumbo`. Medidas locales en METROS × `tamano` (x: a la derecha
de quien lee; z: hacia quien lee). Aquí se decide DÓNDE va cada ficha (`puestos`) y cuánto mide el tablero (`medio`); el
módulo video/maqueta/piezas/tablerofichas.js solo los dibuja (TH, BASE y HW son los mismos allá).

- PUBLICA (`_lugares`, también «<id>.<lugar>»): `ficha-1` … `ficha-N` (sobre su objeto; su nombre es el rótulo), `pie-1` …
  `pie-N` (el borde de adelante, a ras del tablero), `paso-1` … (a media conexión) y `tablero` (el centro).
- `_alturas`: la mesa, un plano a TH (con `mesa`: false todo queda en el suelo). `_recorte`: la huella del cuarto."""
import math

from maqueta_tipos import _relieve as RL

TH = 3.4        # el alto de la mesa
HW = 1.3        # medio lado de una ficha
PASO = 4.5      # de centro a centro
BORDE = 0.95    # del borde de la ficha al del tablero


def puestos(n, disp):
    """Los centros de las n fichas, en orden, con la caja centrada en (0, 0)."""
    if disp == "arco" and n > 2:
        paso = math.radians(130.0 / (n - 1))
        r = PASO / (2 * math.sin(paso / 2))
        P = [(r * math.sin(a), r * (1 - math.cos(a))) for a in (paso * (i - (n - 1) / 2.0) for i in range(n))]
    elif disp == "circulo" and n > 2:
        r = max(PASO / (2 * math.sin(math.pi / n)), 3.1)
        P = [(r * math.sin(2 * math.pi * i / n), -r * math.cos(2 * math.pi * i / n)) for i in range(n)]
    elif disp == "zigzag" and n > 2:
        P = [((-1 if i % 2 == 0 else 1) * 2.05, 3.55 * i) for i in range(n)]
    else:
        P = [(PASO * i, 0.0) for i in range(n)]
    cx = (min(p[0] for p in P) + max(p[0] for p in P)) / 2
    cz = (min(p[1] for p in P) + max(p[1] for p in P)) / 2
    return [[round(x - cx, 3), round(z - cz, 3)] for x, z in P]


def resolver(p, X, que):
    fichas = []
    for i, f in enumerate(p["fichas"]):
        rot = str(f.get("rotulo") or "").strip()
        if not rot or len(rot) > 28:
            raise X.m3.Falla("M3D2", "%s → fichas[%d]: `rotulo` va corto (1–28 caracteres): es el nombre de su lugar" % (que, i))
        fichas.append({"rotulo": rot, "objeto": f.get("objeto") or "hoja", "vacia": bool(f.get("vacia"))})
    n = len(fichas)
    if not 2 <= n <= 6:
        raise X.m3.Falla("M3D2", "%s: `fichas` lleva de 2 a 6 (hay %d): parte el proceso o une pasos" % (que, n))
    activa = int(p["activa"])
    if activa > n:
        raise X.m3.Falla("M3D2", "%s: `activa` es %d y solo hay %d fichas (0 = ninguna)" % (que, activa, n))
    l = X.lugar(p["lugar"], que + " → lugar")
    P = puestos(n, p["disposicion"])
    mx = max(abs(q[0]) for q in P) + HW + BORDE
    mz = max(abs(q[1]) for q in P) + HW + BORDE
    mesa = bool(p["mesa"])
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "fichas": fichas, "disposicion": p["disposicion"], "cerrar": bool(p["cerrar"]) and n > 2, "activa": activa,
         "aparecer": float(p["aparecer"]), "conectar": float(p["conectar"]), "mesa": mesa,
         "utiles": bool(p["utiles"]) and mesa, "cuarto": bool(p["cuarto"]) and mesa, "pulso": bool(p["pulso"]),
         "semilla": int(p["semilla"]), "puestos": P, "medio": [round(mx, 3), round(mz, 3)]}
    k = r["tamano"] / float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    a = math.radians(r["rumbo"])
    c, s = math.cos(a), math.sin(a)

    def w(x, z):      # derecha de quien lee = (−sen, cos); hacia quien lee = (cos, sen)
        return round(r["x"] + (-s * x + c * z) * k, 2), round(r["y"] + (c * x + s * z) * k, 2)

    def rect(x0, x1, z0, z1):
        return [w(x, z) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]

    if mesa:
        r["_alturas"] = [RL.plano(rect(-mx - 3.9, mx + 3.9, -mz - 3.2, mz + 3.0), TH * k)]
    borde = (44.0, 7.0, 30.0) if r["cuarto"] else (4.0, 3.4, 3.2) if mesa else (0.2, 0.2, 0.2)
    r["_recorte"] = [{"poligono": [v for q in rect(-mx - borde[0], mx + borde[0], -mz - borde[1], mz + borde[2]) for v in q], "suelo": True}]

    # la misma huella como `poligono`: el ambiente del esquema (bancas, farolas) no pone nada dentro del cuarto
    r["poligono"] = r["_recorte"][0]["poligono"]
    L = {}

    def pub(i, nombre, x, z, lev, peso):
        px, py = w(x, z)
        L[i] = {"nombre": nombre, "x": px, "y": py, "peso": peso, "lev": round(lev * k, 2)}

    pub("tablero", "Tablero", 0.0, 0.0, 0.6, 1.0)
    for i, (x, z) in enumerate(P):
        pub("ficha-%d" % (i + 1), fichas[i]["rotulo"], x, z, 0.7 if fichas[i]["vacia"] else 2.9, 0.9)
        pub("pie-%d" % (i + 1), fichas[i]["rotulo"], x, z + HW, 0.3, 0.5)
    for i in range(n if r["cerrar"] else n - 1):
        q0, q1 = P[i], P[(i + 1) % n]
        pub("paso-%d" % (i + 1), "Paso %d" % (i + 1), (q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2, 0.4, 0.4)
    r["_lugares"] = L
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
