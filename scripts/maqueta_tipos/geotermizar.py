"""Evento «geotermizar»: sobre una pieza `geotermica`, el recorrido del calor por fases (abrir, calentar, subir, separar,
binario, reinyectar, todo). Ilustrativo: ni la rapidez de los pulsos ni la del giro son un caudal ni una potencia.

La geometría sale de los lugares que la pieza PUBLICA («<pieza>.plataforma», «.separador», «.intercambiadores»,
«.turbina», «.reinyeccion», «.yacimiento») para los gates, y su MARCO (centro, rumbo, tamaño, corte, semilla, pozos) para
que el módulo (video/maqueta/eventos/geotermizar.js) siga las rutas que la pieza publica (MAQ.GEOTERMICA.rutas(marco):
sus tuberías, pozos y capas; m539) y le pase la fase por ctx.fase. Con «abrir» o «todo», la PIEZA tapa la cara del corte
con la ladera hasta su t (lee la fase «abrir» que este evento le escribe) y enciende sus circuitos con cada fase.
Resuelto: {pieza, fase, pozos, vel, previas, marco: {x, y, rumbo, tamano, corte, hondo, volcan, semilla, pozos_prod,
pozos_rein}, lugares: {nombre: {x, y, lev}}}: el marco es el de la pieza, para seguir sus tuberías, pozos y capas."""

NOMBRES = ["plataforma", "separador", "intercambiadores", "turbina", "reinyeccion", "yacimiento", "salida"]
# dónde pasa cada fase (para M3D6): los lugares que la cámara tiene que ver
DONDE = {"abrir": ["plataforma", "yacimiento"], "calentar": ["yacimiento"], "subir": ["plataforma", "yacimiento"],
         "separar": ["separador", "intercambiadores"], "binario": ["intercambiadores", "turbina"],
         "reinyectar": ["reinyeccion", "yacimiento"], "todo": ["plataforma", "intercambiadores", "reinyeccion"]}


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
    if not pz or pz.get("tipo") != "geotermica":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una geotermica (el fluido corre por sus lugares publicados)" % que)
    L = {}
    for n in NOMBRES:
        q = _publicado(X, pid, n, que)
        if q:
            L[n] = q
    for u in range(1, 9):
        q = _publicado(X, pid, "pozo-%d" % u, que)
        if q:
            L["pozo-%d" % u] = q
    for u in range(1, 5):
        q = _publicado(X, pid, "reinyeccion-%d" % u, que)
        if q:
            L["reinyeccion-%d" % u] = q
    if "plataforma" not in L:
        raise X.m3.Falla("M3D2", "%s: la geotermica «%s» no publica el lugar «%s.plataforma» (el fluido no tiene adónde subir)" % (que, pid, pid))
    sin = [n for n in NOMBRES[:6] if n not in L]
    if sin:
        X.avisos.append("%s: la geotermica «%s» no publica %s: el recorrido los toma de los vecinos" % (que, pid, ", ".join(sin)))
    n_pz = int(pz.get("pozos_prod", 4) or 4)
    pozos = int(e.get("pozos") or n_pz)
    if pozos > n_pz:
        X.avisos.append("%s: pide %d pozos y la geotermica «%s» dibuja %d: se encienden solo los suyos" % (que, pozos, pid, n_pz))
        pozos = n_pz
    if not pz.get("corte") and e["fase"] in ("abrir", "calentar", "subir", "reinyectar", "todo"):
        X.avisos.append("%s: la geotermica «%s» va sin `corte`: el subsuelo es una tarima y los pozos y el yacimiento no tienen "
                        "dónde verse; ponle corte: true (el evento la cubre con la ladera hasta «abrir»)" % (que, pid))
    # la pieza tal como la dibuja su módulo (su marco u, v, h: el evento sigue SUS tuberías, pozos y capas)
    marco = {k: pz.get(k, d) for k, d in (("x", 0.0), ("y", 0.0), ("rumbo", 0.0), ("tamano", 1.0), ("corte", False),
                                          ("hondo", 1.0), ("volcan", True), ("semilla", 1), ("pozos_rein", 2))}
    marco["pozos_prod"] = n_pz
    return {"pieza": pid, "fase": e["fase"], "pozos": pozos, "vel": float(e.get("vel", 1.0)),
            "previas": bool(e.get("previas", True)), "marco": marco, "lugares": L}


def puntos(e, u, G):
    L = e.get("lugares") or {}
    nombres = DONDE.get(e.get("fase"), ["plataforma"])
    if e.get("fase") == "todo":   # recorre: primero la plataforma, luego la planta y la reinyección
        nombres = nombres[:1] if u < 0.4 else nombres[1:]
    return [(L[n]["x"], L[n]["y"]) for n in nombres if n in L]


def origen(e, G):
    L = e.get("lugares") or {}
    n = DONDE.get(e.get("fase"), ["plataforma"])[0]
    return (L[n]["x"], L[n]["y"]) if n in L else None
