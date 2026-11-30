"""Evento «energizar»: pulsos de luz corren por una pieza `ruta` o `linea` entre dos de sus lugares (`desde`, `hasta`) y la
dejan encendida; cada nodo de la pieza (sus lugares, sus vértices) destella cuando un pulso lo cruza. La cantidad de pulsos
es dibujo, no un dato (ni se rotula). Sin `desde`/`hasta`, de un extremo de la pieza al otro.

Cómo se arma: la polilínea de la pieza (los lugares de una ruta; los puntos de una línea), `desde` y `hasta` proyectados
sobre ella (el punto más cercano) y el tramo entre los dos, en el sentido de desde → hasta (puede ir contra el orden de la
pieza). Resuelto: {pieza, pts: [[x, y, s], …] (s en unidades desde `desde`), largo, nodos: [[x, y, s], …] (los extremos y
los vértices de la pieza dentro del tramo), pulsos, queda}."""
import math

LEJOS_FRAC = 0.08   # desde/hasta a más de esta fracción del largo de la pieza: aviso (se proyecta igual)


def _polilinea(pz, X, que):
    """Los puntos de la pieza ya resuelta (ruta: sus lugares; linea: sus puntos), en unidades de la escena."""
    pts = []
    for q in pz.get("puntos") or []:
        p = (float(q[0]), float(q[1]))
        if not pts or math.hypot(p[0] - pts[-1][0], p[1] - pts[-1][1]) > 1e-6:
            pts.append(p)
    return pts


def _acum(pts):
    s = [0.0]
    for a, b in zip(pts, pts[1:]):
        s.append(s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    return s


def _proyectar(pts, S, x, y):
    """(s sobre la polilínea, distancia) del punto más cercano a (x, y)."""
    mejor = (math.inf, 0.0)
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        dx, dy = b[0] - a[0], b[1] - a[1]
        L2 = dx * dx + dy * dy or 1e-12
        u = max(0.0, min(1.0, ((x - a[0]) * dx + (y - a[1]) * dy) / L2))
        px, py = a[0] + u * dx, a[1] + u * dy
        d = math.hypot(x - px, y - py)
        if d < mejor[0]:
            mejor = (d, S[i] + u * (S[i + 1] - S[i]))
    return mejor[1], mejor[0]


def _en(pts, S, s):
    for i in range(len(pts) - 1):
        if s <= S[i + 1] or i == len(pts) - 2:
            L = (S[i + 1] - S[i]) or 1e-12
            u = max(0.0, min(1.0, (s - S[i]) / L))
            return (pts[i][0] + u * (pts[i + 1][0] - pts[i][0]), pts[i][1] + u * (pts[i + 1][1] - pts[i][1]))
    return pts[-1]


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") not in ("ruta", "linea"):
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una pieza ruta o linea de esta maqueta" % que)
    pts = _polilinea(pz, X, que)
    if len(pts) < 2:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no tiene largo" % (que, pid))
    S = _acum(pts)
    total = S[-1]
    if total <= 0:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no tiene largo" % (que, pid))

    def pos(clave, defecto):
        if e.get(clave) is None:
            return defecto
        l = X.lugar(e[clave], "%s → %s" % (que, clave))
        s, d = _proyectar(pts, S, l["x"], l["y"])
        if d > LEJOS_FRAC * total:
            X.avisos.append("%s: `%s` queda a %.1f unidades de la pieza «%s»: se toma su punto más cercano" % (que, clave, d, pid))
        return s

    s0, s1 = pos("desde", 0.0), pos("hasta", total)
    if abs(s1 - s0) < 1e-3 * max(total, 1e-6):
        raise X.m3.Falla("M3D2", "%s: `desde` y `hasta` caen en el mismo punto de la pieza «%s»" % (que, pid))
    sentido = 1.0 if s1 > s0 else -1.0
    # el tramo: el extremo, los vértices de dentro y el otro extremo, en el sentido desde → hasta
    dentro = [i for i in range(len(pts)) if min(s0, s1) + 1e-6 < S[i] < max(s0, s1) - 1e-6]
    if sentido < 0:
        dentro.reverse()
    xy = [_en(pts, S, s0)] + [pts[i] for i in dentro] + [_en(pts, S, s1)]
    out, acc = [], 0.0
    for i, (x, y) in enumerate(xy):
        if i:
            acc += math.hypot(x - xy[i - 1][0], y - xy[i - 1][1])
        out.append([round(x, 4), round(y, 4), round(acc, 4)])
    pulsos = int(e.get("pulsos", 3))
    return {"pieza": pid, "pts": out, "largo": round(acc, 4), "nodos": out[:], "pulsos": max(1, min(8, pulsos)),
            "queda": e.get("queda", True) is not False}


def puntos(e, u, G):
    """Los dos extremos y, mientras corre, el frente: se lee de dónde sale y adónde llega."""
    P = e["pts"]
    return [(P[0][0], P[0][1]), (P[-1][0], P[-1][1])]


def origen(e, G):
    return e["pts"][0][0], e["pts"][0][1]
