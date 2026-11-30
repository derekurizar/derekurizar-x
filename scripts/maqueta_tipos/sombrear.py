"""Evento «sombrear»: la sombra de lluvia por fases (entrar, subir, llover, bajar, secar) entre una entrada y un valle.

Resuelto: {fase, entrada: [x, y], valle: [x, y] (km), sc (fracción del camino entrada → valle donde está la cresta, o
None: la busca el motor en el relieve), cresta: [[x, y], …] (km, si la hay), ancho_km, intensidad, queda, pieza, corte
(la clave que encadena los eventos del mismo corte)}.

La geometría sale de los parámetros del evento o, si no los trae, de la pieza (`sombralluvia`): su `entrada`, su `valle`
(punto, polígono o tramo: su centro), sus `crestas` [{nombre, puntos}] (filtradas por `crestas`) y su `ancho_km`; o de
los lugares que publique («<pieza>.mar», «<pieza>.valle»)."""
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


def _punto(v, X, que):
    if v is None:
        return None
    if isinstance(v, dict):
        if "x" in v and "y" in v:
            return float(v["x"]), float(v["y"])
        v = v.get("puntos") or v.get("centro")
        if v is None:
            return None
    if _par(v):
        return _km([(v[0], v[1])], X)[0]
    if isinstance(v, list) and v and all(_par(q) for q in v):
        pts = _km([(q[0], q[1]) for q in v], X)
        return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    if isinstance(v, str):
        l = X.lugar(v, que)
        return float(l["x"]), float(l["y"])
    return None


def _lugar_pieza(pid, nombre, X, que):
    try:
        l = X.lugar("%s.%s" % (pid, nombre), que)
        return float(l["x"]), float(l["y"])
    except Exception:   # la pieza no publica ese lugar
        return None


def _cruce(a, b, c, d):
    """Fracción u en [0, 1] de a→b donde corta el tramo c→d, o None."""
    r = (b[0] - a[0], b[1] - a[1])
    s = (d[0] - c[0], d[1] - c[1])
    den = r[0] * s[1] - r[1] * s[0]
    if abs(den) < 1e-12:
        return None
    u = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den
    v = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den
    return u if 0 <= u <= 1 and 0 <= v <= 1 else None


def resolver(e, X, que):
    pid = e.get("pieza")
    pz = X.por_id.get(pid) if pid else None
    if pid and not pz:
        raise X.m3.Falla("M3D2", "%s: `pieza` «%s» no es una pieza de esta maqueta" % (que, pid))
    pz = pz or {}
    E = _punto(e.get("entrada"), X, que + " → entrada") or _punto(pz.get("entrada"), X, que) or (pid and _lugar_pieza(pid, "mar", X, que))
    V = _punto(e.get("valle"), X, que + " → valle") or _punto(pz.get("valle"), X, que) or (pid and _lugar_pieza(pid, "valle", X, que))
    if not E or not V:
        raise X.m3.Falla("M3D2", "%s: sombrear necesita la `entrada` (un punto en el mar) y el `valle`: dalos, o una pieza "
                         "sombralluvia que los traiga" % que)
    L = math.hypot(V[0] - E[0], V[1] - E[1])
    if L < 10:
        raise X.m3.Falla("M3D2", "%s: entre la entrada y el valle hay %.1f km: sombrear necesita al menos 10" % (que, L))
    # las crestas: las del evento o las de la pieza (filtradas por nombre)
    crestas = []
    if e.get("cresta"):
        crestas.append(_km([(q[0], q[1]) for q in e["cresta"]], X))
    else:
        quiere = e.get("crestas")
        for c in pz.get("crestas") or []:
            if not isinstance(c, dict):
                continue
            if quiere and c.get("nombre") not in quiere:
                continue
            p = c.get("puntos")
            if isinstance(p, list) and len(p) >= 2 and all(_par(q) for q in p):
                crestas.append(_km([(q[0], q[1]) for q in p], X))
        if quiere and not crestas:
            X.avisos.append("%s: ninguna cresta de la pieza se llama %s: la cresta sale del relieve" % (que, ", ".join(quiere)))
    sc, cresta = None, []
    for c in crestas:
        for a, b in zip(c, c[1:]):
            u = _cruce(E, V, a, b)
            if u is not None and (sc is None or u < sc):
                sc, cresta = u, c
    if crestas and sc is None:
        X.avisos.append("%s: el camino de la entrada al valle no cruza la cresta dada: la cresta sale del relieve" % que)
    ancho = float(e.get("ancho_km") or pz.get("ancho_km") or 50)
    corte = pid or "%.2f|%.2f|%.2f|%.2f" % (E[0], E[1], V[0], V[1])
    return {"fase": e.get("fase", "todo"), "entrada": [round(E[0], 3), round(E[1], 3)], "valle": [round(V[0], 3), round(V[1], 3)],
            "sc": round(sc, 4) if sc is not None else None, "cresta": [[round(x, 3), round(y, 3)] for x, y in cresta],
            "ancho_km": max(10.0, min(200.0, ancho)), "intensidad": float(e.get("intensidad", 0.8)),
            "queda": e.get("queda", True) is not False, "pieza": pid or "", "corte": corte}


def _en(e, s):
    (x0, y0), (x1, y1) = e["entrada"], e["valle"]
    return x0 + (x1 - x0) * s, y0 + (y1 - y0) * s


def puntos(e, u, G):
    """Dónde pasa: la entrada y la cresta al subir; la cresta y el valle al bajar (M3D6)."""
    sc = e.get("sc") or 0.65
    f = e.get("fase")
    if f in ("entrar", "subir") or (f == "todo" and u < 0.4):
        return [_en(e, 0.0), _en(e, sc)]
    if f == "llover" or (f == "todo" and u < 0.6):
        return [_en(e, max(0.0, sc - 0.25)), _en(e, sc)]
    return [_en(e, sc), _en(e, 1.0)]


def origen(e, G):
    """La portada: la entrada, por donde llega el aire."""
    return tuple(e["entrada"])
