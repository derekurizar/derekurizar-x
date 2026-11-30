"""Evento «llover»: lluvia que cae durante días sobre un polígono del mapa; el suelo se tiñe a medida que se acumula y una
sub-área (el máximo) se tiñe más. Ilustrativo: los milímetros van en la capa 2D.
Resuelto: {anillo: [x0, y0, …] (km, el área), anillo_max: [x0, y0, …] (km, o []), caja: [x0, y0, x1, y1] (km, del área),
intensidad, tinte, nubes, bruma, queda, semilla, espesar}.

El ÁREA (m533), una de tres: `area` (el polígono), `frontera: true` (todo el país del set: sus anillos de frontera) o
`departamentos` (una lista de ids GT01–GT22 o de nombres: la unión de esos departamentos, de la capa `divisiones` del
set). Con frontera o departamentos el área son VARIOS anillos y el resuelto trae además: `anillos` [[x0, y0, …], …] (todos,
para saber qué cae dentro; `anillo` es el mayor), `borde` [x0, y0, x1, y1, …] (los lados que dan AFUERA: de ahí sale la
distancia al borde y su filo) y `costura` (los lados que comparten dos departamentos: no son borde, y lo que cae en la
rendija entre los dos cuenta como dentro). `espesar` (0–1): la lluvia empieza rala y se espesa con el tiempo."""
import math
import unicodedata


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


def _simple(pts, tol):
    """Douglas-Peucker sobre un anillo (sin repetir el primero): menos lados para la cuenta de distancias del motor."""
    if len(pts) <= 8:
        return pts
    i0 = max(range(len(pts)), key=lambda i: math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]))
    if i0 == 0:
        return pts

    def dp(a, b, seg):
        if len(seg) <= 2:
            return seg[:1]
        (ax, ay), (bx, by) = seg[0], seg[-1]
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy or 1e-12
        im, dm = 0, -1.0
        for i in range(1, len(seg) - 1):
            u = max(0.0, min(1.0, ((seg[i][0] - ax) * dx + (seg[i][1] - ay) * dy) / L2))
            d = math.hypot(seg[i][0] - ax - u * dx, seg[i][1] - ay - u * dy)
            if d > dm:
                im, dm = i, d
        if dm <= tol:
            return seg[:1]
        return dp(a, a + im, seg[:im + 1]) + dp(a + im, b, seg[im:])
    import sys
    sys.setrecursionlimit(max(sys.getrecursionlimit(), 10000))
    out = dp(0, i0, pts[:i0 + 1]) + dp(i0, len(pts), pts[i0:] + pts[:1])
    return out if len(out) >= 3 else pts


def _norma(t):
    t = unicodedata.normalize("NFD", str(t).strip().lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


def _anillos_del_area(e, X, que):
    """Los anillos (km) del área según cómo se pidió: [`area`], la frontera del set o los departamentos nombrados."""
    formas = [k for k in ("area", "frontera", "departamentos") if e.get(k)]
    if len(formas) != 1:
        raise X.m3.Falla("M3D2", "%s: llover lleva UNA forma de área: `area` (un polígono), `frontera: true` (todo el país del set) o "
                                 "`departamentos` (una lista); trae: %s" % (que, ", ".join(formas) or "ninguna"))
    if e.get("area"):
        return [_poligono(e["area"], X, que, "area")], False
    if e.get("frontera"):
        fr = getattr(X.S, "frontera", None) or []
        R = [[(float(x), float(y)) for x, y in (X.S.xy(q[0], q[1]) for q in an)] for an in fr if len(an) >= 3]
        if not R:
            raise X.m3.Falla("M3D2", "%s: el set «%s» no trae frontera: usa `area`" % (que, X.S.id))
        mayor = max(_area(r) for r in R)
        return [_simple(r, 0.8) for r in R if _area(r) >= max(4.0, 0.002 * mayor)], False
    D = X.m3.reglas("mapadato").capa(X, que)["departamentos"]
    por = {}
    for d in D:
        por[_norma(d["id"])] = d
        por[_norma(d.get("nombre", d["id"]))] = d
    R, vistos = [], set()
    for n in e["departamentos"]:
        d = por.get(_norma(n))
        if not d:
            raise X.m3.Falla("M3D2", "%s: `departamentos`: «%s» no es un departamento del set (ids GT01–GT22 o su nombre: %s…)" % (
                que, n, ", ".join(x["nombre"] for x in D[:6])))
        if d["id"] in vistos:
            continue
        vistos.add(d["id"])
        for an in d.get("anillos") or []:
            r = [(float(x), float(y)) for x, y in (X.S.xy(q[0], q[1]) for q in an)]
            if len(r) >= 3 and _area(r) >= 1.0:
                R.append(r)
    return R, len(vistos) > 1


def _bordes(R, hay_costuras):
    """Los lados de los anillos partidos en borde (dan afuera) y costura (los comparten dos anillos vecinos: a 0.4 km por
    fuera de su mitad se cae dentro de OTRO anillo)."""
    borde, costura = [], []
    for i, r in enumerate(R):
        hor = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1])) > 0      # antihorario: afuera a la derecha
        for a, b in zip(r, r[1:] + r[:1]):
            dx, dy = b[0] - a[0], b[1] - a[1]
            L = math.hypot(dx, dy)
            if L < 1e-9:
                continue
            seg = [round(a[0], 3), round(a[1], 3), round(b[0], 3), round(b[1], 3)]
            if hay_costuras:
                nx, ny = (dy / L, -dx / L) if hor else (-dy / L, dx / L)
                mx, my = (a[0] + b[0]) / 2 + nx * 0.4, (a[1] + b[1]) / 2 + ny * 0.4
                if any(j != i and _dentro(mx, my, q) for j, q in enumerate(R)):
                    costura += seg
                    continue
            borde += seg
    return borde, costura


def resolver(e, X, que):
    R, varios = _anillos_del_area(e, X, que)
    R.sort(key=_area, reverse=True)
    A = R[0]
    if sum(_area(r) for r in R) < 4:
        raise X.m3.Falla("M3D2", "%s: el área de llover mide %.1f km²: necesita al menos 4" % (que, sum(_area(r) for r in R)))
    M = []
    if e.get("area_max"):
        M = _poligono(e["area_max"], X, que, "area_max")
        fuera = sum(1 for p in M if not any(_dentro(p[0], p[1], r) for r in R))
        if fuera:
            X.avisos.append("%s: %d vértices de `area_max` caen fuera de `area` (el máximo debería ir dentro)" % (que, fuera))
    xs, ys = [p[0] for r in R for p in r], [p[1] for r in R for p in r]
    tinte = e.get("tinte", "agua")
    if tinte not in ("agua", "acento"):
        raise X.m3.Falla("M3D2", "%s: `tinte` es «agua» o «acento» (llegó «%s»)" % (que, tinte))
    cl = lambda v, d: max(0.0, min(1.0, float(d if v is None else v)))
    r = {"anillo": [round(v, 3) for p in A for v in p], "anillo_max": [round(v, 3) for p in M for v in p],
         "caja": [round(min(xs), 3), round(min(ys), 3), round(max(xs), 3), round(max(ys), 3)],
         "intensidad": cl(e.get("intensidad"), 0.7), "tinte": tinte, "nubes": cl(e.get("nubes"), 0.6), "bruma": cl(e.get("bruma"), 1.0),
         "queda": e.get("queda", True) is not False, "semilla": int(e.get("semilla", 1) or 1), "espesar": cl(e.get("espesar"), 0.0)}
    if len(R) > 1 or not e.get("area"):       # m533: frontera o departamentos: varios anillos, su borde de afuera y sus costuras
        r["anillos"] = [[round(v, 3) for p in q for v in p] for q in R]
        r["borde"], r["costura"] = _bordes(R, varios)
    return r


def _pts(an):
    return [(an[i], an[i + 1]) for i in range(0, len(an), 2)]


def puntos(e, u, G):
    """Dónde pasa: el área entera (sus vértices y su centro); desde la mitad, también el máximo (M3D6)."""
    A = _pts(e["anillo"])
    out = A + [_centro(A)]
    if len(out) > 60:                     # la frontera entera: basta una muestra de sus vértices
        out = out[::max(1, len(out) // 40)] + [_centro(A)]
    if e.get("anillo_max") and u > 0.4:
        M = _pts(e["anillo_max"])
        out += [_centro(M)]
    return out


def origen(e, G):
    """La portada: el centro del máximo si lo hay; si no, el del área."""
    return _centro(_pts(e["anillo_max"])) if e.get("anillo_max") else _centro(_pts(e["anillo"]))
