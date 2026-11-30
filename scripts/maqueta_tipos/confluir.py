"""Evento «confluir»: las rutas elegidas de una pieza `carreteras` corren desde sus extremos (fronteras, puertos) hasta un
lugar central, por la red misma (no en línea recta). Resuelto: {pieza, cx, cy, hacia_id, sentido, pulsos, periodo_s, queda,
apaga_resto, caminos: [{ref, km, pts: [[x, y, s], …]}]} con cada camino del extremo al centro (s en km desde el extremo).

Cómo se arma: un grafo con los puntos de TODAS las rutas elegidas (un mismo punto de OSM es un mismo nodo; los cabos sueltos
se unen al punto más cercano de otro tramo a ≤ 4 km), el centro unido al punto más cercano de la red y un Dijkstra desde el
centro. Cada ruta da uno o dos extremos: su punto más lejano por la red y, si existe, el más lejano que sale por OTRO lado
(una ruta que cruza el país, como la CA-1, tiene dos fronteras)."""
import heapq
import math
import re
import unicodedata

MAX_CAMINOS = 12
CABO_KM = 4.0          # un cabo suelto de un tramo se une a otro tramo hasta esta distancia
LEJOS_CENTRO_KM = 25.0  # más que esto entre el centro y la red: aviso


def _slug(s):
    s = unicodedata.normalize("NFD", str(s).lower())
    return re.sub(r"[^a-z0-9]+", "-", "".join(c for c in s if unicodedata.category(c) != "Mn")).strip("-")


def _simplificar(pts, tol):
    """Douglas-Peucker sobre [(x, y)]."""
    if len(pts) < 3:
        return list(pts)
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    pila = [(0, len(pts) - 1)]
    while pila:
        a, b = pila.pop()
        ax, ay = pts[a]
        bx, by = pts[b]
        dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy) or 1e-9
        mejor, im = -1.0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dy * (px - ax) - dx * (py - ay)) / L
            if d > mejor:
                mejor, im = d, i
        if mejor > tol and im > 0:
            keep[im] = True
            pila += [(a, im), (im, b)]
    return [p for p, k in zip(pts, keep) if k]


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "carreteras":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una pieza carreteras de esta maqueta" % que)
    capa = X.m3.reglas("carreteras")._capa(X, que)
    de_pieza = [k for k in capa if k["id"] in set(pz.get("rutas") or [])]
    if e.get("rutas"):
        pedidas = [_slug(r) for r in e["rutas"]]
        elegidas = []
        for r, s in zip(e["rutas"], pedidas):
            hit = [k for k in de_pieza if k["ref"] and s in (_slug(k["ref"]), k["id"])]
            if not hit:
                hay = sorted({k["ref"] for k in de_pieza if k["ref"]})
                raise X.m3.Falla("M3D2", "%s: la pieza «%s» no dibuja la ruta «%s» (dibuja: %s)" % (que, pid, r, ", ".join(hay[:20]) or "ninguna con número"))
            elegidas += [k for k in hit if k not in elegidas]
    else:
        elegidas = [k for k in de_pieza if k["ref"]]
    if not elegidas:
        raise X.m3.Falla("M3D2", "%s: ninguna ruta que encender" % que)

    c = X.lugar(e["hacia"], que + " → hacia")
    cx, cy = c["x"], c["y"]

    # el grafo: nodos = puntos (xy redondeado), aristas = tramos de las líneas
    idx, nodos, ady, de_ruta = {}, [], [], {}
    def nodo(x, y):
        k = (round(x, 2), round(y, 2))
        if k not in idx:
            idx[k] = len(nodos); nodos.append(k); ady.append([])
        return idx[k]
    def unir(a, b):
        if a == b:
            return
        d = math.hypot(nodos[a][0] - nodos[b][0], nodos[a][1] - nodos[b][1])
        ady[a].append((b, d)); ady[b].append((a, d))
    cabos, linea_de = [], []
    for k in elegidas:
        ref = k["ref"] or k["id"]
        for ln in k["lineas"]:
            ids = [nodo(*X.S.xy(q[0], q[1])) for q in ln]
            for a, b in zip(ids, ids[1:]):
                unir(a, b)
            de_ruta.setdefault(ref, set()).update(ids)
            n_l = len(linea_de); linea_de.append(set(ids))
            cabos += [(ids[0], n_l), (ids[-1], n_l)]
    # los cabos sueltos: al punto más cercano de otra línea (OSM corta las rutas en tramos que no siempre comparten punto)
    for a, n_l in cabos:
        if len(ady[a]) > 1:
            continue
        ax, ay = nodos[a]
        mejor, mb = CABO_KM, None
        for b, (bx, by) in enumerate(nodos):
            if b in linea_de[n_l]:
                continue
            d = math.hypot(bx - ax, by - ay)
            if d < mejor:
                mejor, mb = d, b
        if mb is not None:
            unir(a, mb)
    # el centro, al punto más cercano de la red
    centro = len(nodos); nodos.append((cx, cy)); ady.append([])
    cerca = sorted(range(centro), key=lambda b: math.hypot(nodos[b][0] - cx, nodos[b][1] - cy))[:3]
    if math.hypot(nodos[cerca[0]][0] - cx, nodos[cerca[0]][1] - cy) > LEJOS_CENTRO_KM:
        X.avisos.append("%s: el lugar central queda a más de %d km de las rutas elegidas: los caminos terminan con una recta" % (que, LEJOS_CENTRO_KM))
    for b in cerca:
        unir(centro, b)

    # Dijkstra desde el centro
    dist, prev = [math.inf] * len(nodos), [-1] * len(nodos)
    dist[centro] = 0.0
    cola = [(0.0, centro)]
    while cola:
        d, a = heapq.heappop(cola)
        if d > dist[a]:
            continue
        for b, w in ady[a]:
            if d + w < dist[b]:
                dist[b], prev[b] = d + w, a
                heapq.heappush(cola, (d + w, b))

    def camino(a):
        out = []
        while a != -1:
            out.append(a); a = prev[a]
        return out   # del extremo al centro

    caminos, sin_llegar = [], []
    for ref, ids in de_ruta.items():
        alc = sorted((b for b in ids if dist[b] < math.inf), key=lambda b: -dist[b])
        if not alc:
            sin_llegar.append(ref); continue
        if dist[alc[0]] < 5:
            continue  # la ruta solo toca el centro: no corre nada
        primero = camino(alc[0]); en1 = set(primero)
        extremos = [primero]
        for b in alc[1:]:
            if dist[b] < 0.35 * dist[alc[0]]:
                break
            p = camino(b)
            comun = sum(1 for q in p if q in en1)
            if comun / len(p) < 0.3 and math.hypot(nodos[b][0] - nodos[alc[0]][0], nodos[b][1] - nodos[alc[0]][1]) > 40:
                extremos.append(p); break
        for p in extremos:
            xy = _simplificar([nodos[q] for q in p], 0.12)
            pts, s = [], 0.0
            for i, (x, y) in enumerate(xy):
                if i:
                    s += math.hypot(x - xy[i - 1][0], y - xy[i - 1][1])
                pts.append([round(x, 2), round(y, 2), round(s, 2)])
            caminos.append({"ref": ref, "km": round(s, 1), "pts": pts})
    if sin_llegar:
        X.avisos.append("%s: %s no llega(n) al lugar central por las rutas elegidas: no corre(n)" % (que, ", ".join(sin_llegar)))
    if not caminos:
        raise X.m3.Falla("M3D2", "%s: ninguna de las rutas elegidas llega al lugar central (súmale las rutas que las unen)" % que)
    if len(caminos) > MAX_CAMINOS:
        caminos.sort(key=lambda k: -k["km"])
        X.avisos.append("%s: %d extremos; corren los %d más lejanos" % (que, len(caminos), MAX_CAMINOS))
        caminos = caminos[:MAX_CAMINOS]
    return {"pieza": pid, "cx": round(cx, 2), "cy": round(cy, 2), "hacia_id": e["hacia"] if isinstance(e["hacia"], str) else "",
            "sentido": e.get("sentido", "hacia"), "pulsos": int(e.get("pulsos", 4)), "periodo_s": float(e.get("periodo_s", 1.2)),
            "queda": e.get("queda", True) is not False, "apaga_resto": bool(e.get("apaga_resto", False)), "caminos": caminos}


def puntos(e, u, G):
    """Los extremos y el centro: la confluencia se lee si se ven de dónde salen y adónde llegan."""
    return [(k["pts"][0][0], k["pts"][0][1]) for k in e["caminos"]] + [(e["cx"], e["cy"])]


def origen(e, G):
    return e["cx"], e["cy"]
