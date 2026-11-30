"""Evento «cocinas»: con qué cocina cada casa de un pueblo de 100 hogares (pieza pueblo con `objeto: casa`), visto desde
fuera. Un GRUPO de casas lleva una señal genérica mientras la voz lo nombra y se queda:

  humo      una columna suave de humo gris claro que sube del techo (señal genérica de leña: no dice cuánto humo ni qué tan
            dañino es); de noche, un resplandor tenue de fogón en las ventanas
  cilindro  un cilindro de gas propano genérico (25 libras, sin marca ni color propio) junto a la casa, sin humo
  nada      sin señal (electricidad): solo aviva el pueblo mientras dura

El grupo: un tono («acento», «crema», «gris», «tenue»: las casas que tienen ese tono en `t`, tras los `gente` marcar o
repartir) o un barrio del reparto («barrio-N»: el grupo N del último repartir/ordenar antes de `t`; «K.barrio-N»: el del
K-ésimo, como los lugares que publica la pieza pueblo).

Dónde está cada casa en `t` lo dice la pieza pueblo (m455): en el motor, `MAQ.PUEBLO.piezas[id].estado(t)` (la cuenta con
que pueblo.js se dibuja; cocinas.js la lee en cada cuadro y la señal va SOBRE la casa, también cuando se mueve); aquí,
`maqueta_tipos/pueblo.py` (`estado_en`, `_aplicar`: la única copia en Python, con los `gente` ya resueltos, en `cerrar`).
Este archivo ya no copia la cuenta ni el azar de motor.js: solo elige QUÉ casas son del grupo en `t` (`indices`).

Cuándo se apaga: sin `seguir` (lo de siempre), con el primer `gente` posterior que mueve o retira alguna de sus casas (un
volver, otro reparto): `hasta`, `salida`. Con `seguir: true` no se apaga: la señal la lleva, en cada momento, la casa que
ES del grupo (el tono o el barrio pedido) y va con ella cuando se muda; una casa que deja el grupo (cambia de tono, un
`volver`, se va) la pierde y una que entra la gana (`hasta` = null, `seguir` = {clase, valor, reparto}).

Resuelto: {pieza, grupo, senal, intensidad, tamano, casas: [[x, y], …] (unidades de la escena, en el orden de oeste a
este: dónde están en `t`), indices: [i, …] (el índice de cada una en el pueblo, mismo orden: con él cocinas.js la sigue),
hasta (s o null), salida (s), seguir (null o {clase: "tono"|"barrio", valor, reparto})}.

El ancla (M3D6 y M3D9: `puntos` y `origen`) es el centro de las casas del grupo en `t` (un tono: el promedio de las
casas que lo llevan; «barrio-N»: el mismo centro que la pieza pueblo publica como «<pieza>.barrio-N»), nunca el centro
del pueblo: una toma de cerca sobre la calle de leña o la de gas puede quedarse lo que dure la frase."""

TONOS = ("acento", "crema", "gris", "tenue")
SENALES = ("humo", "cilindro", "nada")
MUEVEN = ("marcar", "repartir", "ordenar", "salen", "entran", "filas", "tu", "volver")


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
    return {"pieza": e["pieza"], "grupo": e["grupo"], "senal": e["senal"], "intensidad": e["intensidad"], "tamano": e["tamano"],
            "seguir": bool(e.get("seguir"))}


# ---------- qué casas son del grupo en `t` (la cuenta es la de la pieza: maqueta_tipos/pueblo.py) ----------
def _casas(e, pz, gentes, X, que, D):
    """Las casas del grupo de e en su `t`: (casas [[x, y]], indices, hasta, salida, seguir). Sin `seguir`, la señal se apaga
    con el primer `gente` posterior que las mueve."""
    np_ = D.indice_pueblo(pz, X)
    clase, val, k_pedido = _grupo(e["grupo"], X, que)
    P, ultimo, a_medias = D.estado_en(pz, gentes, np_, e["t"])
    for g in a_medias:
        X.avisos.append("%s: entra en t = %.2f s, cuando el `gente` %s (t = %.2f s, dur %.2f s) todavía mueve las casas: la señal "
                        "aparece en las casas que quedan en el grupo al terminar; pon cocinas después" % (que, e["t"], g["accion"], g["t"], g["dur"]))
    kk = None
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
    if e.get("seguir"):
        return casas, idx, None, 0.6, {"clase": clase, "valor": val, "reparto": kk}
    hasta, salida = None, 0.6
    base, perm, k_rep = D._estado(pz)[1], D.permutacion(pz, np_), ultimo
    for g in sorted((g for g in gentes if g["t"] > e["t"] + 1e-6), key=lambda g: g["t"]):
        antes = {i: (P[i]["x"], P[i]["y"], P[i]["k"]) for i in idx}
        k_rep += 1 if g["accion"] in ("repartir", "ordenar") else 0
        D._aplicar(pz, P, base, perm, g, k_rep)
        if any(abs(P[i]["x"] - antes[i][0]) > 1e-3 or abs(P[i]["y"] - antes[i][1]) > 1e-3 or (P[i]["k"] > 0.5) != (antes[i][2] > 0.5) for i in idx):
            hasta, salida = g["t"], max(0.3, min(0.8, 0.35 * g["dur"]))
            break
    return casas, idx, hasta, salida, None


def cerrar(lista, X):
    D = X.m3.reglas("pueblo")
    for n, e in enumerate(lista):
        que = "evento cocinas %d (t = %.2f s)" % (n, e["t"])
        pz = X.por_id.get(e["pieza"]) or next((p for p in X.piezas if p["id"] == e["pieza"]), None)
        gentes = sorted((g for g in X.eventos if g.get("tipo") == "gente" and g.get("pieza") == e["pieza"]), key=lambda g: g["t"])
        e["casas"], e["indices"], e["hasta"], e["salida"], e["seguir"] = _casas(e, pz, gentes, X, que, D)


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
