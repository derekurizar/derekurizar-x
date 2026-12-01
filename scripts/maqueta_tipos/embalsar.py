"""Evento «embalsar»: sobre la pieza de un embalse (`embalsecanon`, o el embalse de una `hidroelectrica`), el agua por
FASES que siguen la voz: captar (vetas que corren hacia la bocatoma y se hunden por ella), valle (el agua se aclara y deja
ver el fondo: el valle viejo con su río y sus meandros, y se vuelve a cerrar), brillo (la superficie se enciende en el
acento) y desfogar (las compuertas sueltan un chorro genérico al río de abajo; solo con el embalse lleno).

La geometría sale de los lugares que la pieza PUBLICA (con su `lev`): en una embalsecanon «agua», «cortina»,
«compuertas», «bocatoma», «valle», «brazo-a|b|c», «garganta», «rio-abajo»; en una hidroelectrica «embalse» (→ agua),
«presa» (→ cortina, compuertas y garganta) y «bocatoma». El nivel del agua es el `lev` de «agua» sobre el suelo del mundo.
Resuelto: {pieza, fase, vel, tamano, nivel_pieza, lugares: {nombre: {x, y, lev}}}. Ilustrativo: no mide caudal ni nivel."""

PIEZAS = ("embalsecanon", "hidroelectrica")
NOMBRES = ["agua", "cortina", "compuertas", "bocatoma", "valle", "brazo-a", "brazo-b", "brazo-c", "garganta", "rio-abajo"]
ALIAS = {"hidroelectrica": {"agua": "embalse", "cortina": "presa", "compuertas": "presa", "garganta": "presa"}}
DONDE = {"captar": ["bocatoma"], "valle": ["valle", "agua"], "brillo": ["agua"], "desfogar": ["compuertas", "rio-abajo"]}


def _publicado(X, pid, nombre, que):
    try:
        l = X.lugar("%s.%s" % (pid, nombre), que)
    except X.m3.Falla:
        return None
    r = {"x": l["x"], "y": l["y"]}
    if l.get("lev"):
        r["lev"] = float(l["lev"])
    return r


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") not in PIEZAS:
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una embalsecanon (o una hidroelectrica): el agua corre por sus lugares publicados" % que)
    alias = ALIAS.get(pz.get("tipo"), {})
    L = {}
    for n in NOMBRES:
        q = _publicado(X, pid, alias.get(n, n), que)
        if q:
            L[n] = q
    for falta in ("agua", "bocatoma"):
        if falta not in L:
            raise X.m3.Falla("M3D2", "%s: la pieza «%s» no publica el lugar «%s» (el agua no tiene dónde estar o adónde ir)" % (que, pid, alias.get(falta, falta)))
    if "lev" not in L["agua"]:
        X.avisos.append("%s: «%s.agua» no trae `lev`: el nivel del agua se estima sobre el suelo" % (que, pid))
    nivel = float(pz.get("nivel", 1.0) if pz.get("nivel") is not None else 1.0)
    if e["fase"] == "desfogar":
        if "cortina" not in L and "compuertas" not in L:
            raise X.m3.Falla("M3D2", "%s: desfogar necesita las compuertas o la cortina de «%s»" % (que, pid))
        if nivel < 0.75:
            X.avisos.append("%s: desfogar con el embalse a nivel %.2f: el desfogue solo se ve con el embalse lleno (nivel ≥ 0.75)" % (que, nivel))
    canon = pz.get("tipo") == "embalsecanon"
    if canon:
        # la embalsecanon ya dibuja el valle bajo el agua (claro, aclara_desde) y el desfogue (desfogue_desde) con sus
        # parámetros: el evento no los repite; avisa si el segundo de la pieza no cae en la ventana del evento
        t0, t1 = float(e.get("t", 0)), float(e.get("t", 0)) + float(e.get("dur", 0))
        if e["fase"] == "valle":
            d = pz.get("aclara_desde")
            if d is None or not (t0 - 0.5 <= float(d) <= t1):
                X.avisos.append("%s: con una embalsecanon el valle lo aclara la pieza: pon `aclara_desde` ≈ %.1f en «%s» (y `claro` 0)" % (que, t0, pid))
        if e["fase"] == "desfogar":
            d = pz.get("desfogue_desde")
            if d is None or not (t0 - 0.5 <= float(d) <= t1):
                X.avisos.append("%s: con una embalsecanon el desfogue lo abre la pieza: pon `desfogue_desde` ≈ %.1f en «%s»" % (que, t0, pid))
    return {"pieza": pid, "fase": e["fase"], "vel": float(e.get("vel", 1.0)), "tamano": float(pz.get("tamano", 1) or 1),
            "nivel_pieza": nivel, "lugares": L,
            # embalsecanon publica `lev` sobre el relieve (ctx.altura); la hidroelectrica, el del embalse sobre el suelo
            "lev_sobre": "altura" if canon else "suelo",
            "propias": ["valle", "desfogar"] if canon else []}


def puntos(e, u, G):
    L = e.get("lugares") or {}
    return [(L[n]["x"], L[n]["y"]) for n in DONDE.get(e.get("fase"), ["agua"]) if n in L]


def origen(e, G):
    L = e.get("lugares") or {}
    for n in DONDE.get(e.get("fase"), ["agua"]):
        if n in L:
            return (L[n]["x"], L[n]["y"])
    return None
