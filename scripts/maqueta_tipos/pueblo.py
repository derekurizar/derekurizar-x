"""Pieza «pueblo»: «Si Guatemala fuera un pueblo de 100» (/pueblo-100). `n` personas (100, o 1,000 cuando el dato es
menor que 1 %) de pie en una plaza, en una cuadrícula; o `n` casas (el dato es de hogares). Lo que hacen en el tiempo lo
dicen los eventos `gente` de esta pieza (marcar, repartir, salir, entrar, ordenar, filas, tú): la pieza recalcula a cada
una desde cero en cada cuadro.

Resuelta: {x, y (el centro, en metros), n, cols, filas, sep (metros entre una y otra), objeto, capacidad (n + las que
pueden entrar), _lugares}. Publica lugares para la cámara y la capa: «<pieza>.centro», «.frente» (la primera fila, la
que da a la cámara), «.fondo», «.oeste», «.este», «.tu» (la persona que el evento `tu` señala) y «.afuera» (adonde se
van las que salen). Con los eventos ya leídos (con_eventos), publica además el centro de cada grupo de CADA `gente` repartir
u ordenar de la pieza (el promedio de los destinos que pueblo.js le da): «<pieza>.<k>.barrio-N» (el k-ésimo reparto, en
orden de t) y «<pieza>.barrio-N» (con tramos por tiempo: el del reparto vigente en el t de quien lo nombra, m443), para
que la marca, la etiqueta y la cámara apunten a cada barrio del reparto vigente y no a los bordes.

Con casas (b3, 2026-11-20) publica también `_cosas` (M3D15–M3D18 miden lo que se ve, no la caja de la ficha, que es la de
cien personas): una parte por casa (8 × 7 m, 6 m de alto) en cada tramo de tiempo entre los `gente` que las mueven, y, con
los `cocinas` ya resueltos, el humo de cada casa (`animado`: sube sin parar mientras la señal sigue) y su cilindro de gas
(quieto: solo es vida mientras brota, que ya cuenta como evento en curso). La plaza va como su losa (0.12 m)."""
import math

import maqueta_escena as ME

SEP_M = {"persona": 1.5, "casa": 11.0}
COLS = {100: 10, 1000: 40}
CASA_M = (8.0, 7.0, 6.0)          # lo que mide una casa con su cubierta (largo, ancho, alto hasta la cumbrera)
MUEVEN = ("marcar", "repartir", "ordenar", "salen", "entran", "filas", "volver")


# el azar fijo de motor.js (ctx.hash), bit a bit: el orden en que pueblo.js elige a quién marca y quién sale
def _i32(x):
    x &= 0xFFFFFFFF
    return x - 0x100000000 if x >= 0x80000000 else x


def _imul(a, b):
    return _i32((a & 0xFFFFFFFF) * (b & 0xFFFFFFFF))


def hash_js(i, k=0):
    h = _imul(int(i) + 0x9E3779B9, 0x85EBCA6B) ^ _imul(int(k) + 0x7F4A7C15, 0xC2B2AE35)
    h = _i32(h ^ ((h & 0xFFFFFFFF) >> 15))
    h = _imul(h, 0x2C1B3C6D)
    h = _i32(h ^ ((h & 0xFFFFFFFF) >> 12))
    return (h & 0xFFFFFFFF) / 4294967296.0


def disposicion(n):
    cols = COLS.get(n, int(math.ceil(math.sqrt(n))))
    return cols, int(math.ceil(n / float(cols)))


def indice_tu(cols, filas):
    """La persona «tú»: en la segunda fila, a la derecha del centro (no la del borde: la cámara la busca entre las demás)."""
    return 1 * cols + cols // 2 + 1


def resolver(p, X, que):
    c = X.lugar(p["lugar"], que)
    n = p["n"]
    cols, filas = disposicion(n)
    sep = p.get("separacion_m") or SEP_M[p["objeto"]]
    um = getattr(X.S, "unidad_m", 1.0) or 1.0
    s = sep / um
    ancho, fondo = (cols - 1) * s, (filas - 1) * s
    it = indice_tu(cols, filas)
    tu = (c["x"] - ancho / 2 + (it % cols) * s, c["y"] - fondo / 2 + (it // cols) * s)
    L = lambda x, y, nom: {"x": round(x, 2), "y": round(y, 2), "nombre": nom, "peso": 0.5}
    lug = {
        "centro": L(c["x"], c["y"], "El pueblo"),
        "frente": L(c["x"], c["y"] - fondo / 2, "Frente del pueblo"),
        "fondo": L(c["x"], c["y"] + fondo / 2, "Fondo del pueblo"),
        "oeste": L(c["x"] - ancho / 2, c["y"], "Lado oeste"),
        "este": L(c["x"] + ancho / 2, c["y"], "Lado este"),
        "tu": L(tu[0], tu[1], "Tú"),
        "afuera": L(c["x"] + ancho / 2 + 6 * s, c["y"] - fondo / 2, "Afuera"),
    }
    r = {"x": round(c["x"], 2), "y": round(c["y"], 2), "n": n, "cols": cols, "filas": filas, "sep": round(s, 3), "objeto": p["objeto"],
         "capacidad": n + p["entran_max"], "tu": it, "plaza": p["plaza"], "_lugares": lug}
    if p.get("personajes") is True:     # 2026-12-13: la gente con personajes de la biblioteca (C3D22); sin él, muñecos
        r["personajes"] = True
    if p.get("vida") is True:           # 2026-12-13: gestos de espera desfasados (balanceo, voltear, hablar con el de al lado)
        r["vida"] = True
    if p.get("separar") is True:        # 2026-12-13: `marcar` separa los grupos en bloques (el ancho es la cantidad)
        r["separar"] = True
    # m457: la distancia a la que se lee depende de lo que el pueblo dibuja (M3D18): personas, 20–90 m; casas, hasta 260
    r["_distancia_m"] = list(DISTANCIA_M["casa" if r["objeto"] == "casa" else "persona"])
    if r["objeto"] == "casa":
        r["_cosas"] = _cosas_casas(r, [(0.0, None, [(q["x"], q["y"]) for q in _estado(r)[0] if q["k"] > 0.5])], um)
    return r


# ---------- la cuenta de pueblo.js (el estado de cada casa o persona), con cada `gente` terminado ----------
# m455: esta es la ÚNICA copia en Python de la cuenta de video/maqueta/piezas/pueblo.js (que la publica en el motor como
# MAQ.PUEBLO.piezas[id].estado(t)). La usan esta pieza (lo que se ve con volumen, tramo por tramo: M3D15–M3D18) y el
# evento cocinas (qué casas llevan la señal). Nadie más la copia: `X.m3.reglas("pueblo")` y `estado_en`.
def _estado(pz):
    s, cols, N, C = pz["sep"], pz["cols"], pz["n"], pz["capacidad"]
    x0, y0 = pz["x"] - (cols - 1) * s / 2, pz["y"] - (pz["filas"] - 1) * s / 2
    base = lambda i: (x0 + (i % cols) * s, y0 + (i // cols) * s)
    P = []
    for i in range(C):
        b = base(i) if i < N else (x0 - 8 * s, y0)       # las que aún no entran esperan fuera, como en pueblo.js
        P.append({"x": b[0], "y": b[1], "tono": "gris", "k": 1 if i < N else 0, "marca": 0, "barrio": None})
    return P, base


def _aplicar(pz, P, base, perm, e, k_rep=0):
    """El estado al terminar el `gente` e (u = 1), con la cuenta de pueblo.js: dónde queda cada una, su tono, si está y su
    `barrio` ((k, N): el grupo N del k-ésimo reparto; k_rep = el número de ESTE reparto). Con casas, marcar no las mueve
    (solo cambia el tono) salvo `paso`; las personas dan medio paso al frente (0.35 con `dentro`)."""
    s, N, a = pz["sep"], pz["n"], e["accion"]
    presentes = [i for i in range(len(P)) if P[i]["k"] > 0.5]
    if a == "marcar" and pz.get("separar"):
        dentro = bool(e.get("dentro"))
        cand = [i for i in perm if P[i]["k"] > 0.5 and P[i]["marca"] == (1 if dentro else 0)][:int(e.get("cuantos") or 0)]
        es, m2 = set(cand), (2 if dentro else 1)
        for i, (x, y, _j) in bloques(pz, presentes, lambda i: m2 if i in es else P[i]["marca"]).items():
            P[i].update(x=x, y=y)
        for i in cand:
            if e.get("tono"):
                P[i]["tono"] = e["tono"]
            P[i]["marca"] = m2
    elif a == "marcar":
        dentro = bool(e.get("dentro"))
        cand = [i for i in perm if P[i]["k"] > 0.5 and P[i]["marca"] == (1 if dentro else 0)][:int(e.get("cuantos") or 0)]
        paso = float(e["paso"]) if e.get("paso") is not None else (0.0 if pz.get("objeto") == "casa" else (0.35 * s if dentro else 0.5 * s))
        for i in cand:
            P[i]["y"] -= paso
            if e.get("tono"):
                P[i]["tono"] = e["tono"]
            P[i]["marca"] = 2 if dentro else 1
    elif a in ("repartir", "ordenar"):
        dest = destinos(pz, e)
        quien = sorted(presentes, key=lambda i: (P[i]["x"], P[i]["y"]))
        orden = sorted(range(len(dest)), key=lambda j: (dest[j][0], dest[j][1]))
        for j, i in enumerate(quien):
            if j < len(orden):
                x, y, g = dest[orden[j]]
                P[i].update(x=x, y=y, tono=e["grupos"][g][1], barrio=(k_rep, g + 1))
            P[i]["marca"] = 0
    elif a == "salen":
        for i in [i for i in reversed(perm) if P[i]["k"] > 0.5][:max(0, len(presentes) - int(e.get("quedan") or 0))]:
            P[i]["k"] = 0
    elif a == "entran":
        for j in range(int(e.get("cuantos") or 0)):
            if N + j < len(P):
                b = base(N + j)
                P[N + j].update(x=b[0], y=b[1], k=1, tono=e.get("tono") or "acento", barrio=None)
    elif a == "filas":
        fondo = (pz["filas"] - 1) * s
        for j, i in enumerate(sorted(presentes, key=lambda i: (P[i]["x"], P[i]["y"]))[:100]):
            P[i].update(x=pz["x"] + (j // 10 - 4.5) * 1.6 * s, y=pz["y"] - fondo / 2 + (j % 10) * s * 0.8, tono="acento" if j // 10 == 9 else "gris")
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


CALLE = {2: 1.0, 1: 2.5}   # `separar`: la calle (en separaciones, además de la de siempre) antes de los marcados y antes del resto


def bloques(pz, presentes, marca):
    """`separar` (usuario, 2026-12-13): el lugar de cada presente en los bloques, la MISMA cuenta que pueblo.js (`bloques`).
    De izquierda a derecha: marca 2 (`dentro`), marca 1 y, tras la calle, los sin marca; cada bloque llena columnas de
    `filas` de frente a fondo (el ancho de un bloque es su cantidad) en el orden del lugar de partida (columna, fila).
    → {i: (x, y, j)}"""
    s, R, cols = pz["sep"], pz["filas"], pz["cols"]
    clave = lambda i: ((i % cols), i // cols)
    grupos = [g for g in (sorted((i for i in presentes if marca(i) == m), key=clave) for m in (2, 1, 0)) if g]
    ncol = [int(math.ceil(len(g) / float(R))) for g in grupos]
    gap = lambda k: (1 + (CALLE[1] if marca(grupos[k][0]) == 0 else CALLE[2])) * s
    total = sum((n - 1) * s for n in ncol) + sum(gap(k) for k in range(1, len(grupos)))
    x, y0, out = pz["x"] - total / 2.0, pz["y"] - (R - 1) * s / 2.0, {}
    for k, g in enumerate(grupos):
        if k:
            x += gap(k)
        for j, i in enumerate(g):
            out[i] = (x + (j // R) * s, y0 + (j % R) * s, j)
        x += (ncol[k] - 1) * s
    return out


def indice_pueblo(pz, X):
    """El número de este pueblo entre los del mundo (0, 1…): la semilla del orden fijo con que pueblo.js elige a quién marca."""
    ids = [p["id"] for p in getattr(X, "piezas", []) if p.get("tipo") == "pueblo"]
    return ids.index(pz["id"]) if pz["id"] in ids else 0


def permutacion(pz, np_):
    """El orden fijo en que se eligen las personas o casas (el `perm` de pueblo.js: ctx.hash(i, 3 + np))."""
    return sorted(range(pz["n"]), key=lambda i: hash_js(i, 3 + np_))


def estado_en(pz, gentes, np_, t):
    """El estado [{x, y, tono, k, marca, barrio}] con todos los `gente` que empezaron hasta `t` ya terminados (el espejo de
    MAQ.PUEBLO.piezas[id].estado(t) cuando ningún `gente` está a medias), el número del último reparto y los `gente` que
    seguían moviéndose en `t`."""
    P, base = _estado(pz)
    perm = permutacion(pz, np_)
    k_rep, a_medias = 0, []
    for g in sorted(gentes, key=lambda g: g.get("t", 0)):
        if g.get("t", 0) > t + 1e-6:
            break
        if g["accion"] in ("repartir", "ordenar"):
            k_rep += 1
        _aplicar(pz, P, base, perm, g, k_rep)
        if g.get("t", 0) + g.get("dur", 0) > t + 0.05:
            a_medias.append(g)
    return P, k_rep, a_medias


def _tramos(pz, gentes, np_):
    """[(desde, hasta, [(x, y)…])]: dónde están las casas entre un `gente` que las mueve y el siguiente (el cambio, a media
    duración del evento)."""
    P, base = _estado(pz)
    perm = permutacion(pz, np_)
    out, desde = [], 0.0
    pos = lambda: [(q["x"], q["y"]) for q in P if q["k"] > 0.5]
    for e in gentes:
        if e.get("accion") not in MUEVEN:
            continue
        antes = pos()
        _aplicar(pz, P, base, perm, e)
        if pos() == antes:
            continue
        cambio = float(e.get("t", 0)) + 0.5 * float(e.get("dur", 0))
        out.append((desde, cambio, antes))
        desde = cambio
    out.append((desde, None, pos()))
    return out


DISTANCIA_M = {"persona": (20, 90), "casa": (20, 260)}   # m457: a qué distancia se lee cada cosa que el pueblo dibuja


def _cosas_casas(pz, tramos, um):
    l, a, h = CASA_M
    out = []
    for desde, hasta, pts in tramos:
        for x, y in pts:
            out.append(ME.cosas_pieza("casa", x, y, l, a, h, 0.0, -1.0, contiene=["casa de dos aguas (techo, cumbrera, aleros, zócalo y puerta)"],
                                      distancia_m=list(DISTANCIA_M["casa"]),
                                      desde=round(desde, 3), **({"hasta": round(hasta, 3)} if hasta is not None else {})))
    if pz.get("plaza"):
        s = pz["sep"]
        ancho, fondo = (pz["cols"] - 1) * s, (pz["filas"] - 1) * s
        out.append(ME.cosas_pieza("plaza de losas", pz["x"], pz["y"] + 0.6 * s, (ancho * 1.7 + 4 * s) * um, (fondo * 1.5 + 5 * s) * um, 0.12))
    return out


PERSONA_ALTO_M = 1.7


def _cosas_bloques(pz, tramos, um):
    """`separar` con personas: M3D15–M3D18 miden los bloques que se ven (la caja de la ficha es la del pueblo junto, 16 ×
    16 m, y el separado es más ancho). En cada tramo, la gente se corta en bloques donde hay una calle (un hueco de más de
    1.6 separaciones en x) y cada bloque es una parte de su ancho × su fondo × 1.7 m. Más la losa de la plaza."""
    s = pz["sep"]
    out = []
    for desde, hasta, pts in tramos:
        ven = dict(desde=round(desde, 3), **({"hasta": round(hasta, 3)} if hasta is not None else {}))
        pts = sorted(pts)
        grupos, g = [], []
        for q in pts:
            if g and q[0] - g[-1][0] > 1.6 * s:
                grupos.append(g)
                g = []
            g.append(q)
        if g:
            grupos.append(g)
        for g in grupos:
            xs, ys = [q[0] for q in g], [q[1] for q in g]
            out.append(ME.cosas_pieza("gente de pie", (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (max(xs) - min(xs) + 0.6 * s) * um,
                                      (max(ys) - min(ys) + 0.6 * s) * um, PERSONA_ALTO_M, contiene=["personas de pie"],
                                      distancia_m=list(DISTANCIA_M["persona"]), **ven))
    if pz.get("plaza"):
        ancho, fondo = (pz["cols"] - 1) * s, (pz["filas"] - 1) * s
        out.append(ME.cosas_pieza("plaza de losas", pz["x"], pz["y"] + 0.6 * s, (ancho * 1.7 + 4 * s) * um, (fondo * 1.5 + 5 * s) * um, 0.12))
    return out


def _cosas_cocinas(e, um):
    """Las señales de un `cocinas` ya resuelto (cocinas.py deja `casas`, `hasta`): el humo de cada casa, animado, y el
    cilindro de gas al costado este, quieto. Cuentan desde que el evento empieza hasta que se apaga."""
    ven = {"desde": round(float(e["t"]), 3)}
    if e.get("hasta") is not None:
        ven["hasta"] = round(float(e["hasta"]), 3)
    out = []
    for x, y in e.get("casas") or []:
        if e.get("senal") == "humo":
            alto = CASA_M[2] + 4.0 + 8.0 * float(e.get("intensidad") or 0.7)
            out.append(ME.cosas_pieza("humo de fogón", x, y, 4.0, 4.0, alto, animado=True, **ven))
        elif e.get("senal") == "cilindro":
            t = float(e.get("tamano") or 2.2)
            out.append(ME.cosas_pieza("cilindro de gas", x + 4.6 / um, y, 0.31 * t, 0.31 * t, 0.62 * t, **ven))
    return out


def centro(pz, G):
    return (pz["x"], pz["y"])


def destinos(pz, e):
    """Los destinos [(x, y, g)] de un `gente` repartir u ordenar: la MISMA cuenta que pueblo.js (repartir: bloques lado a
    lado de ancho ceil(√n·0.85) con 1.2 de calle, cada bloque centrado en y por sus filas; ordenar: filas de ≤ 36
    centradas a 0.62 de paso, de atrás —el primer grupo— al frente, a 0.95 entre filas)."""
    s, x, y = pz["sep"], pz["x"], pz["y"]
    grupos = [int(g[0]) for g in e["grupos"]]
    out = []
    if e["accion"] == "repartir":
        anchos = [max(1, int(math.ceil(math.sqrt(n) * 0.85))) for n in grupos]
        total = sum(anchos) + 1.2 * (len(anchos) - 1)
        cx = x - total * s / 2
        for g, (n, w) in enumerate(zip(grupos, anchos)):
            h = int(math.ceil(n / float(w)))
            for k in range(n):
                out.append((cx + (k % w) * s, y - (h - 1) * s / 2 + (k // w) * s, g))
            cx += (w + 1.2) * s
    else:
        filas = []
        for g, n in enumerate(grupos):
            for k in range(0, n, 36):
                filas.append((min(36, n - k), g))
        F = len(filas)
        for r, (n, g) in enumerate(filas):
            yy = y + ((F - 1) / 2.0 - r) * s * 0.95
            for k in range(n):
                out.append((x + (k - (n - 1) / 2.0) * s * 0.62, yy, g))
    return out


def barrios(pz, e):
    """El centro (x, y) de cada grupo de un `gente` repartir u ordenar, en el orden de `grupos`: el promedio de los
    destinos que pueblo.js da a ese grupo (un grupo vacío queda en el centro del pueblo)."""
    D = destinos(pz, e)
    out = []
    for g in range(len(e["grupos"])):
        pts = [(a, b) for a, b, gg in D if gg == g]
        out.append((sum(a for a, _ in pts) / len(pts), sum(b for _, b in pts) / len(pts)) if pts else (pz["x"], pz["y"]))
    return out


def con_eventos(lista, eventos, X):
    """Publica los barrios de CADA repartir u ordenar de cada pueblo, en el orden en que pasan (k = 1, 2…), por la vía
    formal (m442: devuelve {pieza: {lugar: …}} y maqueta3d los publica): «<pieza>.<k>.barrio-N» siempre (el barrio N del
    k-ésimo reparto) y «<pieza>.barrio-N» (y «barrio-N» si nadie más lo usa) con TRAMOS por tiempo (m443): el barrio N
    del reparto vigente en el t de quien lo nombra (antes del primero, el del primero que tiene N grupos)."""
    out = {}
    um = getattr(X.S, "unidad_m", 1.0) or 1.0
    for np_, pz in enumerate(lista):
        if pz.get("objeto") == "casa":
            gentes = sorted((q for q in eventos if q.get("tipo") == "gente" and q.get("pieza") == pz["id"]), key=lambda q: q.get("t", 0))
            idx = [p["id"] for p in X.piezas if p.get("tipo") == "pueblo"].index(pz["id"]) if hasattr(X, "piezas") else np_
            pz["_cosas"] = _cosas_casas(pz, _tramos(pz, gentes, idx), um) + [
                c for q in eventos if q.get("tipo") == "cocinas" and q.get("pieza") == pz["id"] for c in _cosas_cocinas(q, um)]
        if pz.get("separar"):
            _lugares_separar(pz, eventos, X, out.setdefault(pz["id"], {}), np_)
            if pz.get("objeto") != "casa":   # lo que se ve: un bloque de gente por grupo, tramo por tramo (no la caja de la ficha)
                gentes = sorted((q for q in eventos if q.get("tipo") == "gente" and q.get("pieza") == pz["id"]), key=lambda q: q.get("t", 0))
                idx = [p["id"] for p in X.piezas if p.get("tipo") == "pueblo"].index(pz["id"]) if hasattr(X, "piezas") else np_
                pz["_cosas"] = _cosas_bloques(pz, _tramos(pz, gentes, idx), um)
        reps = sorted((q for q in eventos if q.get("tipo") == "gente" and q.get("pieza") == pz["id"]
                       and q.get("accion") in ("repartir", "ordenar") and q.get("grupos")), key=lambda q: q.get("t", 0))
        if not reps:
            continue
        lug = out.setdefault(pz["id"], {})
        for k, e in enumerate(reps, 1):
            for g, (bx, by) in enumerate(barrios(pz, e), 1):
                l = {"x": round(bx, 3), "y": round(by, 3), "nombre": "Grupo %d" % g, "peso": 0.5}
                if not X.S.dentro(l["x"], l["y"]):
                    continue
                lug["%d.barrio-%d" % (k, g)] = l
                vig = lug.setdefault("barrio-%d" % g, {"nombre": "Grupo %d" % g, "peso": 0.5, "tramos": []})
                vig["tramos"].append({"desde_t": float(e.get("t", 0)), "x": l["x"], "y": l["y"]})
    return out


def _lugares_separar(pz, eventos, X, lug, np_):
    """Con `separar`, el pueblo cambia de forma con cada `gente`: publica con TRAMOS por tiempo (como los barrios, m443)
    «<pieza>.marcados» (el centro del bloque de los marcados, la marca 1 y 2), «<pieza>.resto» (el de los sin marca) y
    «<pieza>.tu» (la persona «tú», donde esté), para que la marca, la cifra y la cámara apunten al bloque y no al centro
    de antes."""
    gentes = sorted((q for q in eventos if q.get("tipo") == "gente" and q.get("pieza") == pz["id"]), key=lambda q: q.get("t", 0))
    idx = [p["id"] for p in X.piezas if p.get("tipo") == "pueblo"].index(pz["id"]) if hasattr(X, "piezas") else np_
    P, base = _estado(pz)
    perm = permutacion(pz, idx)
    nombres = {"marcados": "Los marcados", "resto": "Los demás", "tu": "Tú"}
    tramos = {k: [] for k in nombres}
    def poner(t):
        vivos = [q for q in P if q["k"] > 0.5]
        for k, sel in (("marcados", [q for q in vivos if q["marca"] > 0]), ("resto", [q for q in vivos if q["marca"] == 0])):
            if sel:
                tramos[k].append({"desde_t": t, "x": round(sum(q["x"] for q in sel) / len(sel), 3), "y": round(sum(q["y"] for q in sel) / len(sel), 3)})
        q = P[pz["tu"]] if pz.get("tu") is not None and pz["tu"] < len(P) else None
        if q:
            tramos["tu"].append({"desde_t": t, "x": round(q["x"], 3), "y": round(q["y"], 3)})
    poner(0.0)
    k_rep = 0
    for e in gentes:
        if e.get("accion") in ("repartir", "ordenar"):
            k_rep += 1
        _aplicar(pz, P, base, perm, e, k_rep)
        poner(float(e.get("t", 0)) + 0.5 * float(e.get("dur", 0)))
    for k, tr in tramos.items():
        if tr:
            lug[k] = {"nombre": nombres[k], "peso": 0.5, "tramos": tr}
