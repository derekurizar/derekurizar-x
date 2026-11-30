"""Evento «llover»: lluvia que cae durante días sobre un polígono del mapa; el suelo se tiñe a medida que se acumula y una
sub-área (el máximo) se tiñe más. Ilustrativo: los milímetros van en la capa 2D.
Resuelto: {anillo: [x0, y0, …] (km, el área), anillo_max: [x0, y0, …] (km, o []), caja: [x0, y0, x1, y1] (km, del área),
intensidad, tinte, nubes, bruma, queda, semilla}."""
import math


def _par(v):
    return isinstance(v, (list, tuple)) and len(v) >= 2 and all(isinstance(q, (int, float)) for q in v[:2])


def _km(pts, X):
    """[(lon, lat)] o [(x, y)] km → [(x, y)] km."""
    if all(-180 <= a <= 180 and -90 <= b <= 90 for a, b in pts):
        km = [X.S.xy(a, b) for a, b in pts]
        if all(abs(x) < 3000 and abs(y) < 3000 for x, y in km):
            return [(float(x), float(y)) for x, y in km]
    return [(float(a), float(b)) for a, b in pts]


def _poligono(v, X, que, nombre):
    if not (isinstance(v, list) and len(v) >= 3 and all(_par(q) for q in v)):
        raise X.m3.Falla("M3D2", "%s: `%s` tiene que ser un polígono [[lon, lat], …] de al menos 3 vértices" % (que, nombre))
    pts = _km([(q[0], q[1]) for q in v], X)
    if len(pts) > 3 and math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < 1e-6:
        pts = pts[:-1]
    return pts


def _area(pts):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))) / 2


def _dentro(x, y, pts):
    c, j = False, len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-12) + xi:
            c = not c
        j = i
    return c


def _centro(pts):
    return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)


def resolver(e, X, que):
    A = _poligono(e.get("area"), X, que, "area")
    if _area(A) < 4:
        raise X.m3.Falla("M3D2", "%s: el área de llover mide %.1f km²: necesita al menos 4" % (que, _area(A)))
    M = []
    if e.get("area_max"):
        M = _poligono(e["area_max"], X, que, "area_max")
        fuera = sum(1 for p in M if not _dentro(p[0], p[1], A))
        if fuera:
            X.avisos.append("%s: %d vértices de `area_max` caen fuera de `area` (el máximo debería ir dentro)" % (que, fuera))
    xs, ys = [p[0] for p in A], [p[1] for p in A]
    tinte = e.get("tinte", "agua")
    if tinte not in ("agua", "acento"):
        raise X.m3.Falla("M3D2", "%s: `tinte` es «agua» o «acento» (llegó «%s»)" % (que, tinte))
    cl = lambda v, d: max(0.0, min(1.0, float(d if v is None else v)))
    return {"anillo": [round(v, 3) for p in A for v in p], "anillo_max": [round(v, 3) for p in M for v in p],
            "caja": [round(min(xs), 3), round(min(ys), 3), round(max(xs), 3), round(max(ys), 3)],
            "intensidad": cl(e.get("intensidad"), 0.7), "tinte": tinte, "nubes": cl(e.get("nubes"), 0.6), "bruma": cl(e.get("bruma"), 1.0),
            "queda": e.get("queda", True) is not False, "semilla": int(e.get("semilla", 1) or 1)}


def _pts(an):
    return [(an[i], an[i + 1]) for i in range(0, len(an), 2)]


def puntos(e, u, G):
    """Dónde pasa: el área entera (sus vértices y su centro); desde la mitad, también el máximo (M3D6)."""
    A = _pts(e["anillo"])
    out = A + [_centro(A)]
    if e.get("anillo_max") and u > 0.4:
        M = _pts(e["anillo_max"])
        out += [_centro(M)]
    return out


def origen(e, G):
    """La portada: el centro del máximo si lo hay; si no, el del área."""
    return _centro(_pts(e["anillo_max"])) if e.get("anillo_max") else _centro(_pts(e["anillo"]))
