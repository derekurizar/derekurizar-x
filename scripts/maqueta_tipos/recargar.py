"""Evento «recargar»: la lluvia que cae sobre unos cerros entra al suelo y baja por dentro de la roca hasta las capas del
valle (la recarga de un acuífero, sin caudal).

Resuelto: {cerros: [[x, y, id]] (km), hacia: [x, y] (km: el centro del valle, debajo del cual se juntan las gotas),
pieza (la fosavalle, si la hay), prof_km, radio_km, intensidad, queda, corte (bool: el telón de capas genéricas que hace
ver la roca), semilla}.

`hacia` sale del evento, o de la pieza: su lugar publicado «<pieza>.centro» / «<pieza>.valle» / «<pieza>.fondo», o su
`lugar`/`centro`; sin ninguno, el centro de los cerros."""
import math


def _xy(v, X, que):
    l = X.lugar(v, que)
    return float(l["x"]), float(l["y"])


def resolver(e, X, que):
    pid = e.get("pieza")
    pz = X.por_id.get(pid) if pid else None
    if pid and not pz:
        raise X.m3.Falla("M3D2", "%s: `pieza` «%s» no es una pieza de esta maqueta" % (que, pid))
    cerros = []
    for ref in e.get("lugares") or []:
        x, y = _xy(ref, X, que + " → lugares")
        cerros.append([x, y, ref if isinstance(ref, str) else ""])
    if not cerros:
        raise X.m3.Falla("M3D2", "%s: recargar necesita al menos un cerro en `lugares`" % que)
    H = None
    if e.get("hacia") is not None:
        H = _xy(e["hacia"], X, que + " → hacia")
    if H is None and pid:
        for nombre in ("centro", "valle", "fondo"):
            try:
                H = _xy("%s.%s" % (pid, nombre), X, que)
                break
            except Exception:   # la pieza no publica ese lugar
                continue
        if H is None:
            for k in ("lugar", "centro"):
                if pz.get(k) is not None:
                    try:
                        H = _xy(pz[k], X, que + " → pieza")
                        break
                    except Exception:
                        continue
    if H is None:
        H = (sum(c[0] for c in cerros) / len(cerros), sum(c[1] for c in cerros) / len(cerros))
        X.avisos.append("%s: recargar sin `hacia` ni pieza que lo publique: las gotas se juntan bajo el centro de los cerros" % que)
    for c in cerros:
        if math.hypot(c[0] - H[0], c[1] - H[1]) < 0.3:
            X.avisos.append("%s: el cerro «%s» está encima del valle: su agua baja casi en vertical" % (que, c[2] or "sin id"))
    return {"cerros": cerros, "hacia": [H[0], H[1]], "pieza": pid or "",
            "prof_km": float(e.get("profundidad_km", 1.2)), "radio_km": float(e.get("radio_km", 2.5)),
            "intensidad": float(e.get("intensidad", 0.7)), "queda": e.get("queda", True) is not False,
            "corte": bool(e.get("corte", not pid)), "semilla": int(e.get("semilla", 1))}


def puntos(e, u, G):
    """Los cerros y el valle: la recarga se lee si se ven dónde llueve y adónde baja el agua."""
    return [(c[0], c[1]) for c in e["cerros"]] + [(e["hacia"][0], e["hacia"][1])]


def origen(e, G):
    c = e["cerros"][0]
    return c[0], c[1]
