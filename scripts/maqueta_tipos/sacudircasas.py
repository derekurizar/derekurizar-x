"""Evento «sacudircasas»: la sacudida sobre una `casaconfinada` (el lote con la casa de block confinado y la vecina de
adobe). Resuelve, en unidades de la escena, DÓNDE está cada casa por los lugares que publica la pieza: las de adobe
(«<pieza>.adobe», «<pieza>.adobe-N»… todo lugar suyo cuyo id empieza por «adobe») se agrietan en las esquinas, se abren
y pierden el techo; las de block confinado («<pieza>.confinada…») se mecen y quedan en pie con el refuerzo en acento; la
CALLE a la que sale la gente («<pieza>.calle»; si no, un punto al frente del lote). Las otras casas del alrededor que la
pieza no publica como adobe quedan en pie (se mecen con el suelo): el evento no adivina de qué son.

LOS VECINOS DE LA PIEZA (brief b1, 2026-12-06): durante la sacudida nadie se queda junto a un muro. El evento retira la
gente de la pieza (ctx.ocultar) y dibuja en su lugar a SUS vecinos, que arrancan donde la pieza los tenía en `t` del evento
y se apartan a la calle. Como casaconfinada no publica dónde pone a su gente (ni MAQ.CASACONFINADA ni ctx.moviles),
VECINOS es el espejo de la tabla VE de video/maqueta/piezas/casaconfinada.js (mismo orden, pose, mujer, andar y color):
si la pieza cambia esa tabla, cambia esta. Lo que haría falta en el núcleo: que la pieza publique su gente (como
MAQ.VIDACALLESOSM.piezas[id].donde) y este espejo se va. Los albañiles del evento solo salen en obra y de día (la pieza
no los dibuja de noche ni terminada).

LA CUADRA (brief b2, 2026-12-06): sobre una casaconfinada con `disposicion: "cuadra"` el evento rompe todas las casas de
adobe de las dos filas que la pieza publica («adobe», «adobe-2…»; la principal cae con danos ≥ 0.25, las otras con
probabilidad 0.6·danos y si no se agrietan): la fachada se abre poco hacia la calle (lo que cae queda en la banqueta), las
medianeras caen hacia adentro y la de atrás al patio; la gente sale por las puertas de hasta 6 casas a la banqueta y en
≤ 2 s llega al medio de la calle, a ≥ 6 m de cualquier muro (también lo firme: block, tapias, postes) y a ≥ 4 m de lo que
cae. Resuelve `cuadra` (bool) para el módulo.

Resuelto: {pieza, x, y, rumbo, k, adobes [{x, y, r, cae}], confinadas [{x, y, r}], calle {x, y}, intensidad, danos,
polvo, personas, albaniles, obra, cuadra, vecinos_pieza [{m, pose, queda, x, y, mx, my | ax, ay, bx, by, per, f0, vel}],
gpieza {p: [gi, semilla], m: [gi, semilla]}, acento, semilla, usa}."""
import math

# Espejo de VE en casaconfinada.js: (u, v, mira u, mira v) o andar ((u0, v0), (u1, v1), vel, f0); pose; mujer; queda de noche
VECINOS = [
    {"anda": ((-36, -6.6), (36, -6.6)), "vel": 1.2, "f0": 0.1, "pose": "caminar", "m": 0},
    {"anda": ((34, -8.6), (-34, -8.6)), "vel": 1.0, "f0": 0.55, "pose": "caminar", "m": 1},
    {"u": 5.4, "v": -0.9, "mira": (3.8, -1.7), "pose": "hablar", "m": 1, "queda": True},
    {"u": 3.8, "v": -1.7, "mira": (5.4, -0.9), "pose": "gesticular", "m": 0, "queda": True},
    {"u": 2, "v": -14.6, "mira": (2, -9), "pose": "de_pie", "m": 1},
    {"anda": ((28, -5.2), (-28, -5.2)), "vel": 0.9, "f0": 0.25, "pose": "caminar", "m": 0},
    {"anda": ((-22, -9.3), (24, -9.3)), "vel": 0.8, "f0": 0.7, "pose": "cargar", "m": 1},
    {"u": 17.2, "v": -2.4, "mira": (17.2, -6), "pose": "de_pie", "m": 0},
    {"u": -21.2, "v": -2.6, "mira": (-20, -2.2), "pose": "hablar", "m": 1},
    {"u": -20, "v": -2.2, "mira": (-21.2, -2.6), "pose": "hablar", "m": 0},
]


def vecinos_de(pz, k, obra):
    """La gente de la pieza como la dibuja casaconfinada.js, en unidades de la escena, y cómo arma sus flotas (gi y semilla
    de cada grupo: el color y el desfase de la pose salen de ahí)."""
    n = int(max(0, min(10, _num(pz.get("vecinos"), 4))))
    if n <= 0:
        return [], {}
    a = math.radians(_num(pz.get("rumbo"), 0.0))
    ux, uy = math.cos(a), math.sin(a)
    x0, y0 = _num(pz.get("x"), 0.0), _num(pz.get("y"), 0.0)

    def W(u, v):
        return [round(x0 + (u * ux - v * uy) * k, 3), round(y0 + (u * uy + v * ux) * k, 3)]
    out = []
    for o in VECINOS[:n]:
        q = {"m": o["m"], "pose": o["pose"], "queda": bool(o.get("queda"))}
        if "anda" in o:
            (au, av), (bu, bv) = o["anda"]
            q["ax"], q["ay"] = W(au, av)
            q["bx"], q["by"] = W(bu, bv)
            q["per"] = round(2 * math.hypot(bu - au, bv - av) / o["vel"] + 5, 6)
            q["f0"], q["vel"] = o["f0"], o["vel"]
        else:
            q["x"], q["y"] = W(o["u"], o["v"])
            q["mx"], q["my"] = W(*o["mira"])
        out.append(q)
    nal = int(max(0, min(6, _num(pz.get("albaniles"), 2)))) if obra else 0
    sem = int(_num(pz.get("semilla"), 1))
    grupos, gi = {}, 0
    for nombre, hay in (("a", nal > 0), ("p", any(not q["m"] for q in out)), ("m", any(q["m"] for q in out))):
        if not hay:
            continue
        if nombre != "a":
            grupos[nombre] = [gi, (sem + gi * 17) % 991]
        gi += 1
    return out, grupos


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
    cuadra = (pz.get("disposicion") or "lote") == "cuadra"
    hs = [(math.sin((i + 1) * 12.9898 + sem * 78.233) * 43758.5453) % 1.0 for i in range(len(adobes))]
    if cuadra and len(adobes) > 1:
        # en la cuadra caen round(0.6·danos) de las otras casas de adobe, las de la semilla y antes las cercanas a la principal
        # (el daño se junta: un derrumbe parcial que se ve en el cuadro, nunca la cuadra entera)
        n = int(round(0.6 * danos * (len(adobes) - 1)))
        a0 = adobes[0]
        orden = sorted(range(1, len(adobes)), key=lambda i: hs[i] * (0.45 + math.hypot(adobes[i]["x"] - a0["x"], adobes[i]["y"] - a0["y"]) * um / 30.0))
        caen = set(orden[:n])
    else:
        caen = {i for i in range(1, len(adobes)) if hs[i] < 0.6 * danos}
    for i, q in enumerate(adobes):
        # la principal cae siempre que haya daño; las del alrededor, según `danos` y la semilla
        ad.append({"x": q["x"], "y": q["y"], "r": radio(q), "cae": bool(danos >= 0.25 if i == 0 else i in caen)})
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
    obra = (pz.get("obra") or "en_obra") != "terminada"
    alb = int(max(0, min(6, _num(pz.get("albaniles"), 2)))) if obra else 0
    vec, gpz = vecinos_de(pz, k, obra)
    x0 = _num(pz.get("x"), sum(q["x"] for q in casas) / len(casas))
    y0 = _num(pz.get("y"), sum(q["y"] for q in casas) / len(casas))
    return {"pieza": pid, "x": round(x0, 3), "y": round(y0, 3), "rumbo": rumbo, "k": round(k, 4), "adobes": ad, "confinadas": cf,
            "calle": {"x": round(c["x"], 3), "y": round(c["y"], 3)},
            "intensidad": max(0.0, min(1.0, _num(e.get("intensidad"), 0.8))), "danos": danos,
            "polvo": e.get("polvo", True) is not False, "personas": personas, "albaniles": alb if cf else 0,
            "obra": "en_obra" if obra else "terminada", "cuadra": (pz.get("disposicion") or "lote") == "cuadra",
            "vecinos_pieza": vec, "gpieza": gpz,
            "acento": e.get("acento", True) is not False, "semilla": sem,
            "usa": (["persona"] if (personas or alb or vec) else []) + (["mujer"] if (personas >= 2 or any(q["m"] for q in vec)) else [])}


def puntos(e, u, G):
    """La casa de adobe que cae, la confinada que queda y la calle: el evento se lee si se ven las dos casas."""
    return [(a["x"], a["y"]) for a in e.get("adobes", [])[:1]] + [(c["x"], c["y"]) for c in e.get("confinadas", [])[:1]]


def origen(e, G):
    a = (e.get("adobes") or [{"x": e["x"], "y": e["y"]}])[0]
    return a["x"], a["y"]
