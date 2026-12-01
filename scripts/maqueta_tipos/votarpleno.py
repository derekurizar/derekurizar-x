"""Evento «votarpleno»: una votación en el pleno sobre una pieza `congresopleno`, por fases (sesionar, votar, umbral,
aprobar, enviar) que siguen la voz; lo cumplido queda. Los números son parámetros crudos: enciende exactamente `a_favor`,
`en_contra` y `ausentes` curules (su suma ≤ las curules de la pieza; las que sobran quedan neutras), repartidas al azar con
la semilla (sin bancadas). Usa la MISMA semilla y los mismos números en todas las fases de una votación.

Resuelto: {pieza, fase, a_favor, en_contra, ausentes, umbral, vel, semilla, vacias, marca, curules, lugares}."""

FASES = ("sesionar", "votar", "umbral", "aprobar", "enviar")
DONDE = {"sesionar": ["hemiciclo"], "votar": ["curules", "pantalla"], "umbral": ["pantalla"], "aprobar": ["presidencia", "curules"],
         "enviar": ["junta", "puerta", "entrada", "banqueta"]}
NOMBRES = ["hemiciclo", "curules", "pantalla", "junta", "presidencia", "puerta", "entrada", "banqueta"]


def _publicado(X, pid, nombre, que):
    try:
        l = X.lugar("%s.%s" % (pid, nombre), que)
    except X.m3.Falla:
        return None
    return {"x": l["x"], "y": l["y"]}


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "congresopleno":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una congresopleno (las curules, la pantalla y la Junta son suyas)" % que)
    n = int(pz.get("curules", 160))
    fase = e["fase"]
    af, ec, au = int(e.get("a_favor") or 0), int(e.get("en_contra") or 0), int(e.get("ausentes") or 0)
    if fase in ("votar", "umbral", "aprobar") and e.get("a_favor") is None:
        raise X.m3.Falla("M3D2", "%s: la fase «%s» necesita `a_favor` (y `en_contra`, `ausentes`): los votos son parámetros crudos" % (que, fase))
    if af + ec + au > n:
        raise X.m3.Falla("M3D2", "%s: a_favor + en_contra + ausentes = %d pasa de las %d curules de «%s»" % (que, af + ec + au, n, pid))
    um = int(e.get("umbral", 81))
    if um > n:
        raise X.m3.Falla("M3D2", "%s: el umbral (%d) pasa de las %d curules de «%s»" % (que, um, n, pid))
    if fase == "aprobar" and af < um:
        X.avisos.append("%s: «aprobar» con %d a favor y un umbral de %d: la ley no alcanzó los votos" % (que, af, um))
    L = {}
    for nm in NOMBRES:
        q = _publicado(X, pid, nm, que)
        if q:
            L[nm] = q
    return {"pieza": pid, "fase": fase, "a_favor": af, "en_contra": ec, "ausentes": au, "umbral": um,
            "vel": float(e.get("vel", 1.0)), "semilla": int(e.get("semilla", 1)), "vacias": bool(e.get("vacias", True)),
            "marca": bool(e.get("marca", True)), "curules": n, "lugares": L}


def puntos(e, u, G):
    L = e.get("lugares") or {}
    ns = [n for n in DONDE.get(e.get("fase"), ["hemiciclo"]) if n in L]
    if e.get("fase") == "enviar" and ns:
        k = min(len(ns) - 1, int(u * len(ns)))
        return [(L[ns[k]]["x"], L[ns[k]]["y"])]
    return [(L[n]["x"], L[n]["y"]) for n in ns]


def origen(e, G):
    L = e.get("lugares") or {}
    for n in DONDE.get(e.get("fase"), ["hemiciclo"]):
        if n in L:
            return (L[n]["x"], L[n]["y"])
    return None
