"""Evento «turbinar»: sobre una pieza `hidroelectrica`, el recorrido del agua por fases (entrar, equilibrio, caer, girar,
generar, todo). Ilustrativo: ni la rapidez de los pulsos ni la del giro son un caudal ni una potencia.

La geometría sale de los lugares que la pieza PUBLICA («<pieza>.bocatoma», «.tunel», «.chimenea», «.tuberia»,
«.casa-maquinas», «.unidad-N», «.descarga», «.rio», «.subestacion», «.salida-linea»; con su `lev` si lo trae): el módulo
(video/maqueta/eventos/turbinar.js) dibuja encima, en rayos X, y le pasa la fase a la pieza con ctx.fase.
Resuelto: {pieza, fase, unidades, orden, vel, previas, tamano, lugares: {nombre: {x, y, lev}}}."""

NOMBRES = ["bocatoma", "tunel", "chimenea", "tuberia", "casa-maquinas", "descarga", "rio", "subestacion", "salida-linea"]
# dónde pasa cada fase (para M3D6): los lugares que la cámara tiene que ver
DONDE = {"entrar": ["bocatoma", "tunel", "chimenea"], "equilibrio": ["chimenea"], "caer": ["chimenea", "tuberia", "casa-maquinas"],
         "girar": ["casa-maquinas"], "generar": ["casa-maquinas", "descarga", "subestacion"],
         "todo": ["bocatoma", "chimenea", "casa-maquinas", "descarga"]}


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
    if not pz or pz.get("tipo") != "hidroelectrica":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una hidroelectrica (el agua corre por sus lugares publicados)" % que)
    L = {}
    for n in NOMBRES:
        q = _publicado(X, pid, n, que)
        if q:
            L[n] = q
    n_pz = int(pz.get("unidades", 0) or 0)
    for u in range(1, 9):
        q = _publicado(X, pid, "unidad-%d" % u, que)
        if q:
            L["unidad-%d" % u] = q
    for falta in ("bocatoma", "casa-maquinas"):
        if falta not in L:
            raise X.m3.Falla("M3D2", "%s: la hidroelectrica «%s» no publica el lugar «%s.%s» (el agua no tiene de dónde salir o adónde llegar)" % (que, pid, pid, falta))
    sin = [n for n in NOMBRES if n not in L]
    if sin:
        X.avisos.append("%s: la hidroelectrica «%s» no publica %s: el camino del agua los salta" % (que, pid, ", ".join(sin)))
    unidades = int(e.get("unidades") or n_pz or sum(1 for k in L if k.startswith("unidad-")) or 1)
    if n_pz and unidades > n_pz:
        X.avisos.append("%s: pide %d unidades y la hidroelectrica «%s» dibuja %d: giran solo las suyas" % (que, unidades, pid, n_pz))
        unidades = n_pz
    return {"pieza": pid, "fase": e["fase"], "unidades": unidades, "orden": e.get("orden", "uno-a-uno"),
            "vel": float(e.get("vel", 1.0)), "previas": bool(e.get("previas", True)),
            "tamano": float(pz.get("tamano", 1) or 1), "lugares": L}


def puntos(e, u, G):
    L = e.get("lugares") or {}
    nombres = DONDE.get(e.get("fase"), ["casa-maquinas"])
    if e.get("fase") == "todo":   # recorre: primero la toma, luego la casa de máquinas
        nombres = nombres[:2] if u < 0.4 else nombres[2:]
    return [(L[n]["x"], L[n]["y"]) for n in nombres if n in L]


def origen(e, G):
    L = e.get("lugares") or {}
    n = DONDE.get(e.get("fase"), ["casa-maquinas"])[0]
    return (L[n]["x"], L[n]["y"]) if n in L else None
