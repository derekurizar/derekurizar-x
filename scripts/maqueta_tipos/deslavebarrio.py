"""Evento «deslavebarrio»: un trozo del talud de un barranco poblado se desprende y baja con tierra, piedras, basura del
relleno y polvo hasta tocar unas pocas casas del pie (lodo hasta media pared, techos torcidos, sin derrumbe); la gente de
las casas cercanas sale a mirar y, si se pide, una cuadrilla descombra después.

- Sobre una pieza (`pieza`, una barrancopuente): `desde` (por defecto «ladera») y `hacia` (por defecto «sector-4»: la
  parte baja) son lugares que publica la pieza («<pieza>.<lugar>»); también valen lugares sueltos o [x, y].
- Sin pieza: `desde` y `hacia` van como [x, y] o lugares del mundo; si el suelo no trae la caída, el módulo dibuja su
  propia ladera de `alto_m` (relleno de tierra con basura) con las casas al pie.
- `hacia` es el PIE del talud: donde empiezan las casas. Si queda a más de 60 m (o a menos de 3) de `desde`, solo da el
  rumbo y la cara mide alto / tan 38°.

Todo en UNIDADES DE LA ESCENA. Resuelto: {pieza, x0, y0 (desde), dx, dy (hacia el pie), tx, ty (a lo ancho), sp (de desde
al pie), reach (del pie al frente), hw0 (medio ancho), alto (caída), casas, polvo, salen, cuadrilla, cuadrilla_desde,
queda, semilla, ancho_m}."""
import math

XR = 0.36            # fracción de `dur` en que el frente llega al pie (la MISMA que deslavebarrio.js)
XF = 0.82            # fracción en que el frente se detiene
FONDO_M = 5.5        # fondo de una casa (m)
FILA_M = 8.0         # de una fila de casas a la siguiente (m)
LADO_M = 7.2         # de una casa a la de al lado (m)


def _lugar(X, ref, pid, que):
    if pid and isinstance(ref, str) and (pid + "." + ref) in X.publicados:
        return X.lugar(pid + "." + ref, que)
    return X.lugar(ref, que)


def filas(casas, hw0_m):
    """Cuántas casas van por fila (las que caben en el ancho del deslave) y cuántas filas."""
    if casas <= 0:
        return 0, 0
    por_fila = max(1, min(casas, int((2 * hw0_m * 1.05) // LADO_M) or 1))
    return por_fila, int(math.ceil(casas / float(por_fila)))


def resolver(e, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    pid = e.get("pieza")
    if pid and pid not in X.por_id:
        raise X.m3.Falla("M3D2", "%s: `pieza` «%s» no es una pieza de esta maqueta" % (que, pid))
    desde_ref = e.get("desde") or ("ladera" if pid else None)
    hacia_ref = e.get("hacia") or ("sector-4" if pid else None)
    if desde_ref is None or hacia_ref is None:
        raise X.m3.Falla("M3D2", "%s: sin `pieza`, `desde` y `hacia` van como [x, y] o lugares" % que)
    l0 = _lugar(X, desde_ref, pid, que + " → desde")
    l1 = _lugar(X, hacia_ref, pid, que + " → hacia")
    alto_m = float(e.get("alto_m", 12))
    dx, dy = l1["x"] - l0["x"], l1["y"] - l0["y"]
    L = math.hypot(dx, dy)
    if L < 1e-6:
        r = math.radians(float(e.get("rumbo", 270)))
        dx, dy, L = math.cos(r), math.sin(r), 0.0
    else:
        dx, dy = dx / L, dy / L
    run = (alto_m / um) / math.tan(math.radians(38.0))
    sp = L if 3.0 / um <= L <= 60.0 / um else run
    tx, ty = -dy, dx
    ancho = float(e.get("ancho_m", 25))
    hw0 = ancho / um / 2
    casas = int(e.get("casas", 3))
    pf, nf = filas(casas, ancho / 2)
    # del pie al frente: hasta un poco pasado el frente de la última fila tocada (la segunda fila, menos)
    reach = (1.2 + FONDO_M + 2.5 + (FILA_M * 0.55 if nf > 1 else 0.0)) / um
    cd = e.get("cuadrilla_desde")
    if cd is None:
        cd = float(e["t"]) + float(e.get("dur", 5.0)) + 1.0
    cd = max(float(cd), float(e["t"]) + XF * float(e.get("dur", 5.0)))
    return {"pieza": pid, "x0": round(l0["x"], 3), "y0": round(l0["y"], 3), "dx": round(dx, 5), "dy": round(dy, 5),
            "tx": round(tx, 5), "ty": round(ty, 5), "sp": round(sp, 3), "reach": round(reach, 3), "hw0": round(hw0, 3),
            "alto": round(alto_m / um, 3), "casas": casas, "por_fila": pf, "filas": nf,
            "polvo": bool(e.get("polvo", True)), "salen": int(e.get("salen", 6)), "cuadrilla": int(e.get("cuadrilla", 0)),
            "cuadrilla_desde": round(cd, 3), "queda": bool(e.get("queda", True)), "semilla": int(e.get("semilla", 1)),
            "ancho_m": ancho, "alto_m": alto_m}


def frente(x, sp, s_fin, s0):
    """Dónde va el frente (unidades, desde el desprendimiento) en la fracción x de `dur` (la MISMA cuenta en el .js)."""
    x = min(1.0, max(0.0, x))
    if x <= XR:
        return s0 + (sp - s0) * (x / XR) ** 2
    u = min(1.0, (x - XR) / (XF - XR))
    return sp + (s_fin - sp) * (1 - (1 - u) ** 2)


def _xy(e, s):
    return e["x0"] + e["dx"] * s, e["y0"] + e["dy"] * s


def puntos(e, u, G):
    s0 = min(0.3 * e["sp"], 4.0)
    s = frente(u, e["sp"], e["sp"] + e["reach"], s0)
    p = [_xy(e, s)]
    if s > e["sp"]:
        p.append(_xy(e, e["sp"]))
    return p


def origen(e, G):
    return _xy(e, 0.0)
