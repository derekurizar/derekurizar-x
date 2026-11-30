"""Evento «contornear»: el modo contorno de un resalte sobre una pieza `socavon`: pulsa solo la línea del borde del hueco
(el borde del cráter sobre la calle y el del hueco en la cara del corte) y deja el interior como está, oscuro; así el
hueco no se lee como algo que lo llena (video/maqueta/eventos/contornear.js).

Resuelto: {pieza, x, y, cara, calle, foco [x, y]}. Dónde pasa: el centro del socavón.
"""


def resolver(e, X, que):
    pid = e.get("pieza")
    if not pid:
        raise X.m3.Falla("M3D2", "%s: contornear va sobre una `pieza` socavon (el id de la pieza)" % que)
    pz = X.por_id.get(pid) or next((p for p in X.piezas if p.get("id") == pid), None)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas" % (que, pid))
    if pz.get("tipo") != "socavon":
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; contornear sabe el borde de una pieza socavon (para lo demás, resaltar)" % (que, pid, pz.get("tipo")))
    x, y = pz.get("x"), pz.get("y")
    if x is None or y is None:
        l = pz.get("lugar")
        if isinstance(l, (list, tuple)) and len(l) >= 2:
            x, y = l[0], l[1]
    if x is None or y is None:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no dice dónde está (x, y)" % (que, pid))
    cara, calle = e.get("cara", True) is not False, e.get("calle", True) is not False
    if not cara and not calle:
        raise X.m3.Falla("M3D2", "%s: con cara y calle en false no queda borde que contornear" % que)
    if e.get("lugar") is not None:
        X.avisos.append("%s: contornear toma el borde de su pieza; `lugar` no se usa" % que)
    return {"pieza": pid, "x": round(float(x), 3), "y": round(float(y), 3), "cara": cara, "calle": calle,
            "foco": [round(float(x), 2), round(float(y), 2)]}


def puntos(e, u, G):
    """Donde pasa: el centro del socavón."""
    return [tuple(e["foco"])]


def origen(e, G):
    return tuple(e["foco"])
