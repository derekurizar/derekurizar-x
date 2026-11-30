"""Evento «energizarbarrio»: sobre una pieza `redbarrio`, la electricidad llega a la cuadra por tramos (subestacion, media,
poste, baja, casa, cuadra, todo). Ilustrativo: no cuenta usuarios ni dice tensiones.

La geometría sale de los lugares que la pieza PUBLICA («<pieza>.subestacion», «.transformador-at», «.linea-media»,
«.poste-N», «.poste-transformador», «.linea-baja», «.acometida», «.casa», «.casa-N»; con su `lev` si lo trae): el módulo
(video/maqueta/eventos/energizarbarrio.js) dibuja encima y le pasa el tramo a la pieza con ctx.fase.
Además, con la geometría de la pieza (maqueta_tipos/redbarrio.geometria, solo lectura) arma «poste-N» (los postes de la
media, de la subestación al del transformador) y «casa-N» (las ventanas de las demás casas, sin la protagonista ni la
tienda), si la pieza no los publica.
Resuelto: {pieza, tramo, orden, previas, lugares: {nombre: {x, y, lev}}}."""
import math
import re

from maqueta_tipos import redbarrio as RB

NOMBRES = ["subestacion", "transformador-at", "linea-media", "poste-transformador", "linea-baja", "acometida", "casa",
           "acera", "esquina"]
DONDE = {"subestacion": ["transformador-at", "subestacion"], "media": ["linea-media", "poste-transformador"],
         "poste": ["poste-transformador"], "baja": ["poste-transformador", "acometida", "casa"], "casa": ["casa"],
         "cuadra": ["casa", "acera", "esquina"], "todo": ["subestacion", "poste-transformador", "casa"]}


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
    if not pz or pz.get("tipo") != "redbarrio":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una redbarrio (la luz corre por sus lugares publicados)" % que)
    L = {}
    for n in NOMBRES:
        q = _publicado(X, pid, n, que)
        if q:
            L[n] = q
    for pre in ("poste", "casa"):
        for i in range(1, 41):
            q = _publicado(X, pid, "%s-%d" % (pre, i), que)
            if q:
                L["%s-%d" % (pre, i)] = q
    if not any(re.match(r"^(poste|casa)-\d+$", k) for k in L):
        _de_geometria(pz, X, L)
    if "transformador-at" not in L and "subestacion" not in L:
        raise X.m3.Falla("M3D2", "%s: la redbarrio «%s» no publica «%s.subestacion» (la luz no tiene de dónde salir)" % (que, pid, pid))
    for falta in ("poste-transformador", "casa"):
        if falta not in L:
            raise X.m3.Falla("M3D2", "%s: la redbarrio «%s» no publica el lugar «%s.%s»" % (que, pid, pid, falta))
    sin = [n for n in ("linea-media", "linea-baja", "acometida") if n not in L]
    if sin:
        X.avisos.append("%s: la redbarrio «%s» no publica %s: el pulso va derecho" % (que, pid, ", ".join(sin)))
    if e.get("tramo") in ("cuadra", "todo") and not any(re.match(r"^casa-\d+$", k) for k in L):
        X.avisos.append("%s: la redbarrio «%s» no publica «casa-N»: las ventanas de la cuadra las enciende solo la pieza (fase «cuadra»)" % (que, pid))
    return {"pieza": pid, "tramo": e["tramo"], "orden": e.get("orden", "cerca-lejos"),
            "previas": bool(e.get("previas", True)), "lugares": L}


def _de_geometria(pz, X, L):
    """Los postes de la media y las ventanas de la cuadra, con el mismo marco que la pieza (u: de la subestación a la
    esquina; v: a su izquierda)."""
    try:
        G = RB.geometria(int(pz["casas"]), int(pz["postes"]))
        um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
        k = float(pz.get("tamano", 1) or 1) / um
        a = math.radians(float(pz.get("rumbo", 0) or 0))
        ux, uy = math.cos(a), math.sin(a)
        u0, u1, _, _ = G["PAD"]
        UC = (u0 + u1) / 2
    except (KeyError, TypeError, ValueError):
        return

    def mundo(u, v, lev):
        u = u - UC
        return {"x": round(pz["x"] + (u * ux - v * uy) * k, 2), "y": round(pz["y"] + (u * uy + v * ux) * k, 2), "lev": round(lev * k, 2)}

    if not any(re.match(r"^poste-\d+$", q) for q in L):
        for j, u in enumerate(G["pu"][:G["jT"]]):
            L["poste-%d" % (j + 1)] = mundo(u, RB.V_POSTE, RB.H_MEDIA)
    if not any(re.match(r"^casa-\d+$", q) for q in L):
        n = 0
        for lado, cuantas in ((1, G["nA"]), (-1, G["nB"])):
            for i in range(cuantas):
                if lado > 0 and i == G["iP"]:
                    continue                      # la protagonista
                if lado < 0 and i == cuantas - 1:
                    continue                      # la tienda de la esquina
                n += 1
                L["casa-%d" % n] = mundo(RB.U_CALLE0 + 4 + RB.LW * (i + 0.5), lado * (RB.V_FACHADA + 0.5), 1.6)


def puntos(e, u, G):
    L = e.get("lugares") or {}
    nombres = DONDE.get(e.get("tramo"), ["casa"])
    if e.get("tramo") == "todo":
        nombres = nombres[:2] if u < 0.5 else nombres[1:]
    return [(L[n]["x"], L[n]["y"]) for n in nombres if n in L]


def origen(e, G):
    L = e.get("lugares") or {}
    if e.get("tramo") in ("todo", "media") and "linea-media" in L:   # la cadena entera: el centro de la calle
        return (L["linea-media"]["x"], L["linea-media"]["y"])
    for n in DONDE.get(e.get("tramo"), ["casa"]):
        if n in L:
            return (L[n]["x"], L[n]["y"])
    return None
