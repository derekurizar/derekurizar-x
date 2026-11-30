"""Evento «sacudircasas»: la sacudida sobre una `casaconfinada` (el lote con la casa de block confinado y la vecina de
adobe). Resuelve, en unidades de la escena, DÓNDE está cada casa por los lugares que publica la pieza: las de adobe
(«<pieza>.adobe», «<pieza>.adobe-N»… todo lugar suyo cuyo id empieza por «adobe») se agrietan en las esquinas, se abren
y pierden el techo; las de block confinado («<pieza>.confinada…») se mecen y quedan en pie con el refuerzo en acento; la
CALLE a la que sale la gente («<pieza>.calle»; si no, un punto al frente del lote). Las otras casas del alrededor que la
pieza no publica como adobe quedan en pie (se mecen con el suelo): el evento no adivina de qué son.

Resuelto: {pieza, x, y, rumbo, k, adobes [{x, y, r, cae}], confinadas [{x, y, r}], calle {x, y}, intensidad, danos,
polvo, personas, albaniles, acento, semilla, usa}."""
import math


def _num(v, d):
    try:
        return float(v)
    except (TypeError, ValueError):
        return d


def _um(X):
    return float(getattr(X.S, "unidad_m", 1.0) or 1.0)


def resolver(e, X, que):
    pid = e.get("pieza")
    pz = X.por_id.get(pid)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (sacudircasas sacude una casaconfinada)" % (que, pid))
    if pz.get("tipo") not in (None, "casaconfinada"):
        X.avisos.append("%s: «%s» es %s; sacudircasas está pensado para una casaconfinada (busca sus lugares adobe*/confinada*)"
                        % (que, pid, pz.get("tipo")))
    um = _um(X)
    tam = max(0.5, min(3.0, _num(pz.get("tamano"), 1.0)))
    k = tam / um
    pre = pid + "."
    adobes, confs = [], []
    for nombre, l in (X.publicados or {}).items():
        if not nombre.startswith(pre):
            continue
        sub = nombre[len(pre):]
        if "." in sub:
            continue
        q = {"x": round(float(l["x"]), 3), "y": round(float(l["y"]), 3)}
        if sub.startswith("adobe"):
            adobes.append((sub, q))
        elif sub.startswith("confinada"):
            confs.append((sub, q))
    # lo principal primero («adobe» antes que «adobe-2»), sin repetidos (dos lugares a < 2 m son la misma casa)
    def limpia(lista):
        out = []
        for sub, q in sorted(lista, key=lambda z: (z[0] != z[0].rstrip("0123456789-_"), len(z[0]), z[0])):
            if all(math.hypot(q["x"] - o["x"], q["y"] - o["y"]) > 2.0 / um for o in out):
                out.append(q)
        return out
    adobes, confs = limpia(adobes), limpia(confs)
    if not adobes:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no publica ningún lugar «adobe…»: sacudircasas no sabe qué casa cae" % (que, pid))
    if not confs:
        X.avisos.append("%s: la pieza «%s» no publica «confinada»: ninguna casa queda en pie con el refuerzo en acento" % (que, pid))
    danos = max(0.0, min(1.0, _num(e.get("danos"), 0.7)))
    sem = int(_num(e.get("semilla"), _num(pz.get("semilla"), 1)))
    casas = adobes + confs
    def radio(q):
        # la mitad de la distancia a la casa más cercana (sin pisar a la vecina), entre 4 y 9 m a escala 1
        d = min([math.hypot(q["x"] - o["x"], q["y"] - o["y"]) for o in casas if o is not q] or [99.0 * k])
        return round(max(4.0 * k, min(9.0 * k, 0.62 * d)), 3)
    ad = []
    for i, q in enumerate(adobes):
        # la principal cae siempre que haya daño; las del alrededor, según `danos` y la semilla
        h = (math.sin((i + 1) * 12.9898 + sem * 78.233) * 43758.5453) % 1.0
        ad.append({"x": q["x"], "y": q["y"], "r": radio(q), "cae": bool(danos >= 0.25 if i == 0 else h < 0.6 * danos)})
    cf = [{"x": q["x"], "y": q["y"], "r": radio(q)} for q in confs]
    rumbo = _num(pz.get("rumbo"), 0.0)
    try:
        c = X.lugar(pre + "calle", que + " → calle") if (pre + "calle") in (X.publicados or {}) else None
    except Exception:
        c = None
    if c is None:
        r = math.radians(rumbo)
        bx = sum(q["x"] for q in casas) / len(casas)
        by = sum(q["y"] for q in casas) / len(casas)
        c = {"x": bx + math.sin(r) * 13.0 * k, "y": by - math.cos(r) * 13.0 * k}
        X.avisos.append("%s: la pieza «%s» no publica «calle»: la gente sale a un punto 13 m al frente del lote" % (que, pid))
    personas = int(max(0, min(20, _num(e.get("personas"), 6))))
    alb = int(max(0, min(6, _num(pz.get("albaniles"), 2))))
    x0 = _num(pz.get("x"), sum(q["x"] for q in casas) / len(casas))
    y0 = _num(pz.get("y"), sum(q["y"] for q in casas) / len(casas))
    return {"pieza": pid, "x": round(x0, 3), "y": round(y0, 3), "rumbo": rumbo, "k": round(k, 4), "adobes": ad, "confinadas": cf,
            "calle": {"x": round(c["x"], 3), "y": round(c["y"], 3)},
            "intensidad": max(0.0, min(1.0, _num(e.get("intensidad"), 0.8))), "danos": danos,
            "polvo": e.get("polvo", True) is not False, "personas": personas, "albaniles": alb if cf else 0,
            "acento": e.get("acento", True) is not False, "semilla": sem,
            "usa": ["persona"] if (personas or alb) else []}


def puntos(e, u, G):
    """La casa de adobe que cae, la confinada que queda y la calle: el evento se lee si se ven las dos casas."""
    return [(a["x"], a["y"]) for a in e.get("adobes", [])[:1]] + [(c["x"], c["y"]) for c in e.get("confinadas", [])[:1]]


def origen(e, G):
    a = (e.get("adobes") or [{"x": e["x"], "y": e["y"]}])[0]
    return a["x"], a["y"]
