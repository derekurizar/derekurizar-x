"""Evento «cocinas»: con qué cocina cada casa de un pueblo de 100 hogares (pieza pueblo con `objeto: casa`), visto desde
fuera. Un GRUPO de casas lleva una señal genérica mientras la voz lo nombra y se queda:

  humo      una columna suave de humo gris claro que sube del techo (señal genérica de leña: no dice cuánto humo ni qué tan
            dañino es); de noche, un resplandor tenue de fogón en las ventanas
  cilindro  un cilindro de gas propano genérico (25 libras, sin marca ni color propio) junto a la casa, sin humo
  nada      sin señal (electricidad): solo aviva el pueblo mientras dura

El grupo: un tono («acento», «crema», «gris», «tenue»: las casas que tienen ese tono en `t`, tras los `gente` marcar o
repartir) o un barrio del reparto («barrio-N»: el grupo N del último repartir/ordenar antes de `t`; «K.barrio-N»: el del
K-ésimo, como los lugares que publica la pieza pueblo).

Dónde está cada casa en `t` no lo publica pueblo.js (lo recalcula en cada cuadro): aquí se REPRODUCE su cuenta con los
`gente` de la pieza ya resueltos (`cerrar`, cuando todos los eventos están leídos): el orden de marcar es el mismo azar
fijo de motor.js (`hash`, portado bit a bit) y los destinos de repartir/ordenar son los de `maqueta_tipos/pueblo.py`.
La señal se queda hasta el primer `gente` posterior que mueve o retira alguna de sus casas (un volver, otro reparto):
ahí se apaga (`hasta`, `salida`).

Resuelto: {pieza, grupo, senal, intensidad, tamano, casas: [[x, y], …] (unidades de la escena, en el orden de oeste a
este), hasta (s o null), salida (s)}.

El ancla (M3D6 y M3D9: `puntos` y `origen`) es el centro de las casas del grupo en `t` (un tono: el promedio de las
casas que lo llevan; «barrio-N»: el mismo centro que la pieza pueblo publica como «<pieza>.barrio-N»), nunca el centro
del pueblo: una toma de cerca sobre la calle de leña o la de gas puede quedarse lo que dure la frase."""

TONOS = ("acento", "crema", "gris", "tenue")
SENALES = ("humo", "cilindro", "nada")
MUEVEN = ("marcar", "repartir", "ordenar", "salen", "entran", "filas", "tu", "volver")


# ---------- el azar fijo de motor.js (ctx.hash), bit a bit ----------
def _u32(x):
    return x & 0xFFFFFFFF


def _i32(x):
    x &= 0xFFFFFFFF
    return x - 0x100000000 if x >= 0x80000000 else x


def _imul(a, b):
    return _i32(_u32(a) * _u32(b))


def hash_js(i, k=0):
    h = _imul(int(i) + 0x9E3779B9, 0x85EBCA6B) ^ _imul(int(k) + 0x7F4A7C15, 0xC2B2AE35)
    h = _i32(h ^ (_u32(h) >> 15))
    h = _imul(h, 0x2C1B3C6D)
    h = _i32(h ^ (_u32(h) >> 12))
    return _u32(h) / 4294967296.0


def _pieza(e, X, que):
    pz = X.por_id.get(e["pieza"]) or next((p for p in X.piezas if p["id"] == e["pieza"]), None)
    if not pz or pz.get("tipo") != "pueblo":
        raise X.m3.Falla("M3D2", "%s: «%s» no es una pieza pueblo" % (que, e["pieza"]))
    if pz.get("objeto") != "casa":
        raise X.m3.Falla("M3D2", "%s: cocinas va sobre un pueblo de casas (`objeto: casa` en «%s»: el dato es de hogares)" % (que, e["pieza"]))
    return pz


def _grupo(g, X, que):
    g = str(g or "").strip()
    if g in TONOS:
        return ("tono", g, None)
    a, _, b = g.rpartition(".")
    k = None
    if a:
        if not a.isdigit():
            raise X.m3.Falla("M3D2", "%s: `grupo` «%s»: va un tono (%s), «barrio-N» o «K.barrio-N»" % (que, g, ", ".join(TONOS)))
        k, g = int(a), b
    if g.startswith("barrio-") and g[7:].isdigit() and int(g[7:]) >= 1:
        return ("barrio", int(g[7:]), k)
    raise X.m3.Falla("M3D2", "%s: `grupo` «%s»: va un tono (%s), «barrio-N» o «K.barrio-N»" % (que, g, ", ".join(TONOS)))


def resolver(e, X, que):
    _pieza(e, X, que)
    _grupo(e["grupo"], X, que)
    return {"pieza": e["pieza"], "grupo": e["grupo"], "senal": e["senal"], "intensidad": e["intensidad"], "tamano": e["tamano"]}


# ---------- la cuenta de pueblo.js (en), con cada `gente` terminado ----------
def _estado_inicial(pz):
    s, cols, N, C = pz["sep"], pz["cols"], pz["n"], pz["capacidad"]
    x0 = pz["x"] - (cols - 1) * s / 2
    y0 = pz["y"] - (pz["filas"] - 1) * s / 2
    base = lambda i: (x0 + (i % cols) * s, y0 + (i // cols) * s)
    P = []
    for i in range(C):
        b = base(i) if i < N else (x0 - 8 * s, y0)
        P.append({"x": b[0], "y": b[1], "tono": "gris", "k": 1 if i < N else 0, "marca": 0, "barrio": None})
    return P, base


def _aplicar(pz, P, base, perm, e, k_rep, D):
    """El estado al terminar el `gente` e (u = 1), como pueblo.js. k_rep: el número de este reparto (1, 2…)."""
    s, N, a = pz["sep"], pz["n"], e["accion"]
    presentes = [i for i in range(len(P)) if P[i]["k"] > 0.5]
    if a == "marcar":
        dentro = bool(e.get("dentro"))
        cand = [i for i in perm if P[i]["k"] > 0.5 and (P[i]["marca"] == 1 if dentro else P[i]["marca"] == 0)][:int(e.get("cuantos") or 0)]
        paso = e["paso"] if e.get("paso") is not None else (0.35 * s if dentro else 0.5 * s)
        for i in cand:
            P[i]["y"] -= paso
            if e.get("tono"):
                P[i]["tono"] = e["tono"]
            P[i]["marca"] = 2 if dentro else 1
    elif a in ("repartir", "ordenar"):
        dest = D.destinos(pz, e)
        quien = sorted(presentes, key=lambda i: (P[i]["x"], P[i]["y"]))
        orden = sorted(range(len(dest)), key=lambda j: (dest[j][0], dest[j][1]))
        for j, i in enumerate(quien):
            if j < len(orden):
                x, y, g = dest[orden[j]]
                P[i].update(x=x, y=y, tono=e["grupos"][g][1], barrio=(k_rep, g + 1))
            P[i]["marca"] = 0
    elif a == "salen":
        sal = [i for i in reversed(perm) if P[i]["k"] > 0.5][:max(0, len(presentes) - int(e.get("quedan") or 0))]
        for i in sal:
            P[i]["k"] = 0
    elif a == "entran":
        for j in range(int(e.get("cuantos") or 0)):
            i = N + j
            if i < len(P):
                b = base(i)
                P[i].update(x=b[0], y=b[1], k=1, tono=e.get("tono") or "acento", barrio=None)
    elif a == "filas":
        quien = sorted(presentes, key=lambda i: (P[i]["x"], P[i]["y"]))[:100]
        fondo = (pz["filas"] - 1) * s
        for j, i in enumerate(quien):
            d, r = j // 10, j % 10
            P[i].update(x=pz["x"] + (d - 4.5) * 1.6 * s, y=pz["y"] - fondo / 2 + r * s * 0.8, tono="acento" if d == 9 else "gris")
    elif a == "tu":
        for i in presentes:
            P[i]["tono"] = "crema" if i == pz.get("tu") else "tenue"
    elif a == "volver":
        for i in range(len(P)):
            if i < N:
                b = base(i)
                P[i].update(x=b[0], y=b[1], tono="gris", k=1, marca=0, barrio=None)
            else:
                P[i]["k"] = 0


def _casas(e, pz, gentes, X, que, D):
    """Las casas del grupo de e en su `t` (índices) y el estado; la señal se apaga con el primer gente posterior que las mueve."""
    P, base = _estado_inicial(pz)
    np_ = [p["id"] for p in X.piezas if p.get("tipo") == "pueblo"].index(pz["id"])
    perm = sorted(range(pz["n"]), key=lambda i: hash_js(i, 3 + np_))
    clase, val, k_pedido = _grupo(e["grupo"], X, que)
    previos = [g for g in gentes if g["t"] <= e["t"] + 1e-6]
    despues = [g for g in gentes if g["t"] > e["t"] + 1e-6]
    k_rep, ultimo = 0, 0
    for g in previos:
        if g["accion"] in ("repartir", "ordenar"):
            k_rep += 1
        _aplicar(pz, P, base, perm, g, k_rep, D)
        if g["accion"] in ("repartir", "ordenar"):
            ultimo = k_rep
        if g["t"] + g["dur"] > e["t"] + 0.05:
            X.avisos.append("%s: entra en t = %.2f s, cuando el `gente` %s (t = %.2f s, dur %.2f s) todavía mueve las casas: la señal "
                            "aparece donde quedan al terminar; pon cocinas después" % (que, e["t"], g["accion"], g["t"], g["dur"]))
    if clase == "tono":
        idx = [i for i in range(len(P)) if P[i]["k"] > 0.5 and P[i]["tono"] == val]
    else:
        kk = k_pedido if k_pedido is not None else ultimo
        if not kk:
            raise X.m3.Falla("M3D2", "%s: `grupo` «%s» pide un reparto y antes de t = %.2f s no hay `gente` repartir u ordenar en «%s»" % (que, e["grupo"], e["t"], pz["id"]))
        idx = [i for i in range(len(P)) if P[i]["k"] > 0.5 and P[i]["barrio"] == (kk, val)]
    if not idx:
        raise X.m3.Falla("M3D2", "%s: el grupo «%s» no tiene casas en t = %.2f s (¿ese tono o ese barrio existe ya?)" % (que, e["grupo"], e["t"]))
    idx.sort(key=lambda i: (P[i]["x"], P[i]["y"]))
    casas = [[round(P[i]["x"], 3), round(P[i]["y"], 3)] for i in idx]
    hasta, salida = None, 0.6
    for g in despues:
        antes = {i: (P[i]["x"], P[i]["y"], P[i]["k"]) for i in idx}
        k_rep += 1 if g["accion"] in ("repartir", "ordenar") else 0
        _aplicar(pz, P, base, perm, g, k_rep, D)
        if any(abs(P[i]["x"] - antes[i][0]) > 1e-3 or abs(P[i]["y"] - antes[i][1]) > 1e-3 or (P[i]["k"] > 0.5) != (antes[i][2] > 0.5) for i in idx):
            hasta, salida = g["t"], max(0.3, min(0.8, 0.35 * g["dur"]))
            break
    return casas, hasta, salida


def cerrar(lista, X):
    D = X.m3.reglas("pueblo")
    for n, e in enumerate(lista):
        que = "evento cocinas %d (t = %.2f s)" % (n, e["t"])
        pz = X.por_id.get(e["pieza"]) or next((p for p in X.piezas if p["id"] == e["pieza"]), None)
        gentes = sorted((g for g in X.eventos if g.get("tipo") == "gente" and g.get("pieza") == e["pieza"]), key=lambda g: g["t"])
        e["casas"], e["hasta"], e["salida"] = _casas(e, pz, gentes, X, que, D)


def puntos(e, u, G):
    """Dónde pasa para M3D6: el ANCLA del evento, el centro de las casas de SU grupo (el mismo punto que la pieza pueblo
    publica como «<pieza>.barrio-N» y que la cámara mira), no la mitad de sus casas: un grupo ordenado en calles mide
    hasta ≈ 250 m y, de cerca, una cámara que lo mira de frente nunca tiene la mitad en cuadro (b4)."""
    return [origen(e, G)]


def origen(e, G):
    c = e.get("casas") or []
    if not c:
        pz = G["por_id"][e["pieza"]]
        return (pz["x"], pz["y"])
    return (sum(p[0] for p in c) / len(c), sum(p[1] for p in c) / len(c))
