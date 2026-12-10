"""Pieza «linea» (m245): una LÍNEA cualquiera por sus puntos (un tramo de frontera, un límite, un trazo que se marca), sin la
semántica de una falla (ni destello de origen ni color de sismo). Los puntos son lugares, [lon, lat] (país y ciudad) o
[x, y] en metros (esquema). Un evento `trazar` (con `trazo: <id de la linea>`) la DIBUJA de `desde` a `hasta` en `dur`
segundos (posiciones sobre la línea: metros desde su inicio —en un país, 12000 = 12 km—, «40%» o un lugar); una línea
con algún trazar no se ve antes del primero. La dibujan los dos motores (three y blender).

Resuelta: {puntos: [[x, y, s], …] (unidades de la escena; s desde el inicio), largo, color, ancho, raya (unidades; 0 =
continua), lev (unidades sobre el suelo), brillo}."""
import math

COLORES = ("frontera", "ruta", "secundario", "linea", "acento")


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    pts = []
    for n, q in enumerate(p["puntos"]):
        if isinstance(q, str):
            l = X.lugar(q, "%s → puntos[%d]" % (que, n))
            pts.append((l["x"], l["y"]))
        else:
            pts.append(tuple(X.S.punto(q[0], q[1])))
    if len(pts) < 2:
        raise X.m3.Falla("M3D2", "%s: una línea lleva al menos dos puntos" % que)
    color = p.get("color", "frontera")
    # el acento se revisa en con_eventos: el `protagonista` del mundo se marca DESPUÉS de resolver las piezas
    loc, acc = [], 0.0
    for i, q in enumerate(pts):
        if i:
            acc += math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1])
        loc.append([round(q[0], 3), round(q[1], 3), round(acc, 3)])
    if acc <= 0:
        raise X.m3.Falla("M3D2", "%s: la línea no tiene largo (sus puntos caen en el mismo lugar)" % que)
    # como un trazo: un `trazar` la recorre (trazo.local resuelve sus posiciones sobre la línea)
    X.__dict__.setdefault("trazos", {})[p["id"]] = {"cad": [q + [0] for q in loc], "a": 0.0, "b": acc, "sentido": 1, "largo": acc, "loc": loc}
    return {"puntos": loc, "largo": round(acc, 3), "color": color, "ancho": float(p.get("ancho_px", 2.4)),
            "raya": round(float(p.get("raya_m", 0)) / um, 4), "lev": round(float(p.get("lev_m", 0)) / um, 4), "brillo": p.get("brillo", False) is True}


def con_eventos(lista, eventos, X):
    """El acento es solo del `protagonista` (el del mundo o el global): aquí ya está marcado en cada pieza."""
    for pz in lista:
        if pz["color"] == "acento" and not (pz.get("protagonista") or pz["id"] == getattr(X, "protagonista", None)):
            raise X.m3.Falla("M3D2", "pieza «%s»: el acento es solo del `protagonista` (esta línea no lo es): usa frontera, ruta, secundario o linea; o pon `protagonista: %s` en el mundo" % (pz["id"], pz["id"]))


def tramos(pz):
    return [[(q[0], q[1], False) for q in pz["puntos"]]]


def centro(pz, G):
    P = pz["puntos"]
    return P[len(P) // 2][0], P[len(P) // 2][1]


def punto_local(pz, s):
    """(x, y) de la línea a s unidades de su inicio (la usa trazar para su frente)."""
    from maqueta_tipos import _movimiento as MV
    return MV.en_cadena([[q[0], q[1], q[2], 0] for q in pz["puntos"]], s)[:2]
