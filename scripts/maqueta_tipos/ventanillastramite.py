"""Pieza «ventanillastramite»: una fila de ventanillas de atención genéricas y una persona que llega a cada una con una hoja
en blanco. Marco local en METROS × `tamano`: u hacia el público (el `rumbo`), v a su izquierda; `lugar` es el centro de la
fachada. La misma traza y el mismo reparto de «recorrer» viven en video/maqueta/piezas/ventanillastramite.js.

- `ruta` (local): de `desde` a la primera parada; si sale de atrás o de un lado, rodea la caseta por la plaza.
- Encima de otra pieza que publica relieve (declarada ANTES en `mundo.piezas`) la caseta se posa en él: `base` = lo más alto
  del relieve bajo la plaza y `caida` = lo que baja su canto hasta lo más bajo (los dos solo si hay relieve).
- PUBLICA `_alturas` (la plaza), `_recorte` y `_lugares`: ventanilla-1..n (el tablero del dintel), solicitante y documento; estos
  dos siguen a la persona por tramos cuando un evento `fase` mueve «recorrer» (`con_eventos`)."""
import math

from maqueta_tipos import _relieve as RL

BASE, WM, STOP, VS, UB, UPZ = 0.06, 2.7, 1.12, -0.4, -2.8, 3.6
PASO_S = 0.25
TABLERO, SUBE_2D = 2.76, 0.3      # el centro del tablero liso (m); lo que la capa 2D sube el punto de una marca sobre su lugar


def _marco(r):
    a, k = math.radians(r["rumbo"]), r["tamano"] / r["_um"]
    c, s = math.cos(a), math.sin(a)
    return (k, lambda u, v: (r["x"] + (u * c - v * s) * k, r["y"] + (u * s + v * c) * k),
            lambda x, y: (((x - r["x"]) * c + (y - r["y"]) * s) / k, (-(x - r["x"]) * s + (y - r["y"]) * c) / k))


def _v(n, k):
    return (k - (n - 1) / 2) * WM


def _ruta(u, v, n):
    lado, borde = (1 if v > 0 else -1), n * WM / 2 + 2.9
    pts = [(u, v)]
    if u < 1.9:
        if u < 0.6 and abs(v) < borde:
            pts.append((min(u, UB - 1.2), lado * borde))
        if u < 0.6 or abs(v) > n * WM / 2 + 0.4:
            pts.append((2.1, lado * (borde if u < 0.6 else max(abs(v) - 1.5, n * WM / 2))))
    pts.append((STOP, _v(n, 0) + VS))
    return [[round(a, 3), round(b, 3)] for a, b in pts]


def _viaje(u):
    u, a = min(1.0, max(0.0, u)), 0.18
    v = 1 / (1 - a)
    return v * u * u / (2 * a) if u < a else 1 - v * (1 - u) ** 2 / (2 * a) if u > 1 - a else v * (u - a / 2)


def _donde(r, rec):
    """(u, v) de la persona con «recorrer» = rec."""
    n, ruta = r["ventanillas"], r["ruta"]
    x = rec * n
    k = min(n - 1, int(x + 1e-9))
    i0 = 0.38 if k else 0.0
    w = _viaje((x - k - i0) / (0.9 - i0))
    if k:
        return STOP, _v(n, k - 1) + VS + WM * w
    seg = [math.dist(a, b) for a, b in zip(ruta, ruta[1:])]
    d = sum(seg) * w
    for (a, b), l in zip(zip(ruta, ruta[1:]), seg):
        if d <= l:
            q = d / max(l, 1e-6)
            return a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q
        d -= l
    return tuple(ruta[-1])


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    obj = p["solicitante"]
    fi = X.m3.ficha(obj, "objeto")
    if not fi or "caminar" not in (fi.get("poses") or []):
        raise X.m3.Falla("M3D2", "%s: `solicitante` «%s» no es una persona del catálogo con la pose «caminar» (campesino, campesina, "
                                 "vecina_urbana, anciano…)" % (que, obj))
    n = int(p["ventanillas"])
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]), "ventanillas": n,
         "solicitante": obj, "recorrer": float(p["recorrer"]), "cerrar": float(p["cerrar"]), "personajes": bool(p["personajes"]),
         "semilla": int(p["semilla"]), "_um": float(getattr(X.S, "unidad_m", 1.0) or 1.0),
         "usa": [obj, "persona"] + (["oficinista", "ejecutiva", "ejecutivo"] if p["personajes"] else [])}
    k, mundo, local = _marco(r)
    if p.get("desde") is not None:
        d = X.lugar(p["desde"], que + " → desde")
        u, v = local(d["x"], d["y"])
    else:
        u, v = 3.2, -(n * WM / 2 + 3.6)
    r["ruta"] = _ruta(u, v, n)
    vp = n * WM / 2 + 2.5
    pol = [c for a, b in ((UB - 0.5, -vp), (UPZ, -vp), (UPZ, vp), (UB - 0.5, vp)) for c in mundo(a, b)]
    # el relieve de las piezas de antes bajo la plaza: el motor dibuja desde el suelo del mundo, así que la caseta lo suma
    campos = getattr(X.S, "alturas", None) or []
    zs = [RL.en(campos, *mundo(UB - 0.5 + (UPZ - UB + 0.5) * i / 8, vp * (j / 6 - 1))) for i in range(9) for j in range(13)] if campos else [0.0]
    base = max(zs)
    if base > 0.005 or min(zs) < -0.005:
        r["base"], r["caida"] = round(base, 3), round(base - min(zs), 3)
    r["_alturas"] = [RL.plano(pol, base + BASE * k)]
    r["_recorte"] = [{"poligono": [round(c, 2) for c in pol], "suelo": True}]
    r["_lugares"] = {}
    for i in range(n):
        x, y = mundo(0.1, _v(n, i))
        r["_lugares"]["ventanilla-%d" % (i + 1)] = {"x": round(x, 2), "y": round(y, 2), "nombre": "Ventanilla %d" % (i + 1),
                                                    "peso": 0.8, "lev": round(TABLERO * k - SUBE_2D / r["_um"], 2)}
    x, y = mundo(*_donde(r, r["recorrer"]))
    for i, (nombre, h, peso) in _VIVOS.items():
        r["_lugares"][i] = {"x": round(x, 2), "y": round(y, 2), "nombre": nombre, "peso": peso, "lev": round(h * k, 2)}
    return r


_VIVOS = {"solicitante": ("Solicitante", 1.1, 0.9), "documento": ("Documento", 1.75, 0.7)}


def con_eventos(lista, eventos, X):
    """La persona camina con «recorrer»: sus dos lugares la siguen, un tramo cada cuarto de segundo."""
    out = {}
    for r in lista:
        k, mundo, _ = _marco(r)
        r.pop("_um", None)
        evs = sorted((e for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == r["id"] and e.get("nombre") == "recorrer"),
                     key=lambda e: float(e["t"]))
        if not evs:
            continue
        pts = [(0.0, r["recorrer"])]
        for i, e in enumerate(evs):
            t0, dur = float(e["t"]), max(0.05, float(e.get("dur") or 0))
            tope = float(evs[i + 1]["t"]) if i + 1 < len(evs) else 1e9
            for j in range(int(math.ceil(dur / PASO_S)) + 1):
                q = min(1.0, j * PASO_S / dur)
                if t0 + q * dur >= tope:
                    break
                w = q if e.get("curva") == "lineal" else q * q * (3 - 2 * q)
                pts.append((t0 + q * dur, e["de"] + (e["a"] - e["de"]) * w))
        tramos = []
        for t, rec in pts:
            x, y = mundo(*_donde(r, min(1.0, max(0.0, rec))))
            q = {"desde_t": round(t, 2), "x": round(x, 2), "y": round(y, 2)}
            if not tramos or (tramos[-1]["x"], tramos[-1]["y"]) != (q["x"], q["y"]):
                tramos.append(q)
        out[r["id"]] = {i: {"tramos": tramos, "nombre": nombre, "peso": peso, "lev": round(h * k, 2)} for i, (nombre, h, peso) in _VIVOS.items()}
    return out


def centro(pz, G):
    return pz["x"], pz["y"]
