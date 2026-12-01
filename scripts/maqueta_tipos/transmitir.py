"""Evento «transmitir»: sobre una pieza `lineatransmision`, la energía por FASES que siguen la voz: salir (pulsos de luz
salen de las barras de la subestación y corren por los tres conductores de torre en torre; cada torre destella al pasar y
la línea queda encendida), juntar (por las llegadas corren pulsos desde las otras centrales y se juntan en las barras del
nodo, que se encienden con un anillo de acento) y despachar (las otras centrales se encienden una tras otra en un orden
fijo por semilla; ilustrativo: ninguna lleva nombre ni potencia). Lo encendido queda encendido.

La geometría la arma el módulo (video/maqueta/eventos/transmitir.js) con lo que la pieza publica en MAQ.LINEATRANSMISION
(alto, estaciones, nudos, plantas, terrazas) y los parámetros resueltos de la pieza (`geo`); este archivo valida y
traduce `desde`/`hasta` (nombres de los lugares que la pieza publica) a `u`: metros a lo largo de la línea × tamano.
Resuelto: {pieza, fase, desde, hasta, u_desde, u_hasta, centrales, pulsos, vel, geo, lugares}."""
from maqueta_tipos import lineatransmision as LT

FASES = ("salir", "juntar", "despachar")
LETRAS = "abcd"
DONDE = {"salir": ["salida", "nodo"], "juntar": ["nodo"], "despachar": ["nodo"]}


def _publicado(X, pid, nombre, que):
    try:
        l = X.lugar("%s.%s" % (pid, nombre), que)
    except X.m3.Falla:
        return None
    r = {"x": l["x"], "y": l["y"]}
    if l.get("lev"):
        r["lev"] = float(l["lev"])
    return r


def _nombre(v, pid):
    if v is None:
        return None
    v = str(v).strip()
    if v.startswith(pid + "."):
        v = v[len(pid) + 1:]
    return v


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "lineatransmision":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una lineatransmision (la energía corre por sus conductores)" % que)
    fase = e["fase"]
    n, lle, s = int(pz["torres"]), int(pz["llegadas"]), int(pz["semilla"])
    est, S, kn = LT.estaciones(n, s)
    un = est[kn - 1][0]
    U = {"salida": 0.0, "nodo": un, "barras": un, "horizonte": 1e9}
    k = 0
    for (u, z, nodo) in est:
        if nodo is False:
            k += 1
            U["torre-%d" % k] = u
    cima = max(((u, z) for (u, z, nodo) in est if nodo is False), key=lambda q: q[1], default=None)
    if cima:
        U["cerro"] = cima[0]
    L = {}
    for nm in ["salida", "nodo", "barras", "cerro"] + ["torre-%d" % i for i in range(1, k + 1)] + \
            ["central-" + c for c in LETRAS[:lle]] + ["llegada-" + c for c in LETRAS[:lle]]:
        q = _publicado(X, pid, nm, que)
        if q:
            L[nm] = q
    desde, hasta = _nombre(e.get("desde"), pid), _nombre(e.get("hasta"), pid)
    r = {"pieza": pid, "fase": fase, "pulsos": int(e.get("pulsos", 3)), "vel": float(e.get("vel", 1.0)),
         "geo": {c: pz[c] for c in ("x", "y", "rumbo", "tamano", "torres", "llegadas", "plantas", "semilla")},
         "lugares": L, "centrales": []}
    if fase == "salir":
        desde = desde or "salida"
        hasta = hasta or "horizonte"
        for q, nm in (("desde", desde), ("hasta", hasta)):
            if nm not in U or (q == "desde" and nm == "horizonte"):
                raise X.m3.Falla("M3D2", "%s: %s «%s» no es un lugar de la línea «%s» (salida, torre-1…%d, cerro, nodo, barras%s)"
                                 % (que, q, nm, pid, k, ", horizonte" if q == "hasta" else ""))
        if U[desde] >= U[hasta]:
            raise X.m3.Falla("M3D2", "%s: salir va de la salida hacia el horizonte: «%s» tiene que quedar antes que «%s»" % (que, desde, hasta))
        r.update({"desde": desde, "hasta": hasta, "u_desde": U[desde], "u_hasta": min(U[hasta], 1e6)})
    else:
        if lle < 1:
            raise X.m3.Falla("M3D2", "%s: %s necesita centrales: la lineatransmision «%s» va con `llegadas` 0" % (que, fase, pid))
        quien = e.get("desde")
        lista = quien if isinstance(quien, list) else ([quien] if quien else [])
        cs = []
        for q in lista:
            nm = _nombre(q, pid)
            c = nm.split("-")[-1] if nm else ""
            if not (nm.startswith("central-") or nm.startswith("llegada-")) or c not in LETRAS[:lle]:
                raise X.m3.Falla("M3D2", "%s: desde «%s»: en %s van las centrales de «%s» (central-%s)" % (que, q, fase, pid, "|".join(LETRAS[:lle])))
            if c not in cs:
                cs.append(c)
        r["centrales"] = cs or list(LETRAS[:lle])
        if hasta:
            X.avisos.append("%s: `hasta` no aplica en %s (todo llega al nodo)" % (que, fase))
        r.update({"desde": None, "hasta": None})
    return r


def puntos(e, u, G):
    L = e.get("lugares") or {}
    if e.get("fase") == "salir":
        nombres = [e.get("desde") or "salida", e.get("hasta") if e.get("hasta") in L else "nodo"]
    else:
        nombres = ["central-" + c for c in (e.get("centrales") or [])] + ["nodo"]
    return [(L[n]["x"], L[n]["y"]) for n in nombres if n in L]


def origen(e, G):
    L = e.get("lugares") or {}
    if e.get("fase") == "salir":
        a, b = L.get(e.get("desde") or "salida"), L.get(e.get("hasta")) or L.get("nodo")
        if a and b:
            return ((a["x"] + b["x"]) / 2.0, (a["y"] + b["y"]) / 2.0)
    for n in DONDE.get(e.get("fase"), ["nodo"]):
        if n in L:
            return (L[n]["x"], L[n]["y"])
    return None
