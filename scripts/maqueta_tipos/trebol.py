"""Pieza «trebol»: el nudo de El Trébol sobre su traza REAL de OpenStreetMap (capa `calles` del set de ciudad), con volumen:
las vías del nudo (clase autopista y primaria dentro de RADIO m del centro), sus cruces a desnivel y la altura de cada
tramo. QUÉ VÍA PASA ARRIBA en cada cruce sale de la fuente cuando la trae (m454: las marcas `puente` y `nivel` de
calles.json, el bridge y el layer de OpenStreetMap, m375); donde no, se deduce de la traza. La altura en metros sigue siendo
ILUSTRATIVA (no se afirma cuántos tableros tiene el nudo ni cuál es Pamplona, Bolívar o Roosevelt):

1. El CENTRO: cerca de `lugar` (hasta 900 m), el punto de las autopistas donde más vías con nombre distinto se juntan a
   menos de 90 m (ahí convergen las calzadas); luego el promedio de los puntos de autopista a menos de 140 m.
2. Las VÍAS: cada vía de la capa con algún punto a menos de RADIO m, recortada al círculo y remuestreada cada ≤ 6 m. Un
   LAZO es una vía corta que gira más de 200° (las hojas del trébol).
3. Los CRUCES: dos vías que se cortan lejos de sus extremos (no es una incorporación). Si en el cruce una de las dos lleva
   en la fuente un nivel más alto que la otra (`nivel`, o `puente` = 1; sin marca, 0), ESA va arriba (y si la de abajo ya
   va en un nivel ≥ 1, la de arriba sube dos). Si la fuente no las distingue, el respaldo: se colorean por BFS desde la vía
   más larga (abajo) y la otra va ARRIBA; si las dos ya están del mismo lado, sube la más corta.
4. La ALTURA de cada muestra: el máximo de H − pendiente·(d − meseta) desde cada cruce donde la vía va arriba (d por el
   grafo de las vías: sigue por las incorporaciones, así una rampa que se une a un tablero llega a su altura) y nunca más
   que pendiente·(d − meseta) desde cada cruce donde va abajo (el techo: la de abajo pasa a ras).
5. Los TABLEROS: los tramos con altura ≥ H_TABLERO (van sobre pilas); los PUENTES se numeran por su cruce (sin nombre).

Épocas (`epoca`): callecitas (sin nudo: callecitas genéricas por las calzadas que convergen, casas bajas y una nave
industrial genérica), obra (tierra removida, pilas a medio hacer, cimbras genéricas, tableros por tramos, obreros), 1959
(tableros nuevos sin los lazos: «construidos después», pocos carros) y hoy (asfalto con rayas, barandas, postes de luz).

Publica:
- `_caminos`: «<id>.carril-1…N» (cada vía del nudo, en el sentido de OSM; en 1959 sin los lazos; en callecitas, las
  callecitas) y los RAMALES «<id>.a-<arteria>» (-2, -3… si hay más de uno): la vía en su sentido seguida por las vías en
  que se incorpora hasta salir del nudo, con el nombre de la arteria del set junto a su salida (roosevelt, bolivar…). Cada punto
  lleva su altura (m372: [x, y, s, 0, z], la del asfalto del trébol): un `flujo` o un `actor` sobre ellos sube a los tableros.
- `_lugares`: centro, puentes (el medio de los tableros) y fabrica (la nave industrial; en callecitas y obra se dibuja).
- `_cosas` (M3D15–M3D16, maqueta_escena): lo que la pieza dibuja con volumen EN SU ÉPOCA, con las medidas de trebol.js:
  callecitas → casas, nave, chimenea y gente; obra → pilas (a medio hacer), tableros por tramos, cimbras, rampas de tierra,
  montículos, obreros y la nave; 1959 y hoy → tableros, pilas, rampas, lazos (hoy), postes de luz y carros. El asfalto a ras
  no cuenta (no tiene volumen). Un `transformar` sobre la pieza añade lo suyo y marca con `hasta` lo viejo que hunde.
`ceder_arterias`: las arterias que dibuja otra pieza (una `carretera`): a menos de CEDE_M m de ellas y a ras, el trébol no
pone asfalto, bordes, rayas ni flechas (no hay dos calzadas encimadas); sus tableros sí.
Elementos para «resaltar» con `elemento`: «<id>.puentes» → 1 (enciende todos los tableros, sin decir cuál es cuál);
«<id>.fabrica» → 2; otro lugar → 0 (el nudo entero)."""
import heapq
import math
import random

import maqueta_escena as ME
from maqueta_tipos import _mundo as MU

RADIO = 240.0             # m: el nudo que se dibuja (desde el centro)
H1, H2 = 7.2, 13.0        # m: un nivel y dos (cruce sobre un tablero)
PEND, MESETA = 0.06, 14.0  # rampa (6 %) y meseta a cada lado del cruce
H_TABLERO = 4.2           # m: desde aquí, el tramo va sobre pilas
PASO = 6.0
EPOCAS = ("callecitas", "obra", "1959", "hoy")
EL = {"puentes": 1, "fabrica": 2}
CEDE_M = 9.5              # m: una muestra a ras a menos de esto de una arteria cedida no lleva asfalto del trébol


def _remuestrear(pts, paso=PASO):
    out = [tuple(pts[0])]
    for a, b in zip(pts, pts[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(math.ceil(L / paso)))
        for j in range(1, k + 1):
            out.append((a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k))
    return out


def _recortar(pts, cx, cy, R):
    """Las partes de la polilínea dentro del círculo (cada una con ≥ 2 puntos)."""
    d = _remuestrear(pts, 3.0)
    partes, cur = [], []
    for q in d:
        if math.hypot(q[0] - cx, q[1] - cy) <= R:
            cur.append(q)
        elif cur:
            partes.append(cur)
            cur = []
    if cur:
        partes.append(cur)
    return [_remuestrear([p[0]] + p[::2][1:] + [p[-1]] if len(p) > 4 else p) for p in partes if len(p) >= 3]


def _largo(c):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(c, c[1:]))


def _giro(c):
    g = 0.0
    for a, b, d in zip(c, c[1:], c[2:]):
        a1, a2 = math.atan2(b[1] - a[1], b[0] - a[0]), math.atan2(d[1] - b[1], d[0] - b[0])
        g += (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
    return abs(math.degrees(g))


def _corte(p, q, r, s):
    d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0])
    if abs(d) < 1e-9:
        return None
    u = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d
    v = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d
    if 0 <= u <= 1 and 0 <= v <= 1:
        return u, v
    return None


def _centro(calles, lx, ly):
    nombradas = [q for q in calles if q["clase"] in ("autopista", "primaria") and q.get("nombre")
                 and min(math.hypot(a[0] - lx, a[1] - ly) for a in q["puntos"]) < 1100]
    mejor = None
    for q in calles:
        if q["clase"] != "autopista":
            continue
        for a in q["puntos"]:
            d0 = math.hypot(a[0] - lx, a[1] - ly)
            if d0 > 900:
                continue
            nom = {r["nombre"] for r in nombradas if min(math.hypot(b[0] - a[0], b[1] - a[1]) for b in r["puntos"]) < 90}
            k = (len(nom), -d0)
            if mejor is None or k > mejor[0]:
                mejor = (k, a)
    if mejor is None:
        return None
    bx, by = mejor[1]
    cerca = [a for q in calles if q["clase"] == "autopista" for a in q["puntos"] if math.hypot(a[0] - bx, a[1] - by) < 140]
    return sum(a[0] for a in cerca) / len(cerca), sum(a[1] for a in cerca) / len(cerca)


def _coser(ways):
    """Las vías de OSM [(clase, puntos)] cosidas extremo con extremo donde solo se juntan dos (un nodo de grado 2)."""
    key = lambda q: (round(q[0]), round(q[1]))
    grado = {}
    for _, c in ways:
        for q in (c[0], c[-1]):
            grado[key(q)] = grado.get(key(q), 0) + 1
    ini = {}
    for i, (_, c) in enumerate(ways):
        ini.setdefault(key(c[0]), []).append(i)
    usados, out = set(), []
    orden = sorted(range(len(ways)), key=lambda i: grado.get(key(ways[i][1][0]), 0) == 2)
    for i in orden:
        if i in usados:
            continue
        usados.add(i)
        cl, c = ways[i][0], [tuple(q) for q in ways[i][1]]
        while grado.get(key(c[-1]), 0) == 2:
            nx = [j for j in ini.get(key(c[-1]), []) if j not in usados]
            if not nx:
                break
            usados.add(nx[0])
            c += [tuple(q) for q in ways[nx[0]][1][1:]]
            if key(c[-1]) == key(c[0]):
                break
        out.append((cl, c))
    return out


def _alturas(vias, cruces):
    """La altura de cada muestra de cada vía (lista de listas), por el grafo de las vías."""
    nodos, idx = [], {}
    for w, c in enumerate(vias):
        for i, q in enumerate(c):
            idx[(w, i)] = len(nodos)
            nodos.append(q)
    ady = [[] for _ in nodos]

    def une(a, b):
        d = math.hypot(nodos[a][0] - nodos[b][0], nodos[a][1] - nodos[b][1])
        ady[a].append((b, d))
        ady[b].append((a, d))
    for w, c in enumerate(vias):
        for i in range(len(c) - 1):
            une(idx[(w, i)], idx[(w, i + 1)])
    # las incorporaciones: el extremo de una vía con la muestra más cercana de otra (≤ 4.5 m)
    for w, c in enumerate(vias):
        for i in (0, len(c) - 1):
            a = idx[(w, i)]
            mejor = None
            for w2, c2 in enumerate(vias):
                if w2 == w:
                    continue
                for j, q in enumerate(c2):
                    d = math.hypot(q[0] - c[i][0], q[1] - c[i][1])
                    if d < 4.5 and (mejor is None or d < mejor[0]):
                        mejor = (d, idx[(w2, j)])
            if mejor:
                une(a, mejor[1])

    def dist(desde):
        D = [math.inf] * len(nodos)
        D[desde] = 0.0
        h = [(0.0, desde)]
        while h:
            d, a = heapq.heappop(h)
            if d > D[a] or d > 260:
                continue
            for b, l in ady[a]:
                if d + l < D[b]:
                    D[b] = d + l
                    heapq.heappush(h, (d + l, b))
        return D
    alto = [0.0] * len(nodos)
    techo = [math.inf] * len(nodos)
    for cr in cruces:
        Ds = dist(idx[(cr["arriba"], cr["i_arriba"])])
        for n, d in enumerate(Ds):
            if d < math.inf:
                alto[n] = max(alto[n], cr["h"] - PEND * max(0.0, d - MESETA))
        Dt = dist(idx[(cr["abajo"], cr["i_abajo"])])
        for n, d in enumerate(Dt):
            if d < math.inf:
                techo[n] = min(techo[n], cr["h_abajo"] + PEND * max(0.0, d - MESETA))
    out = []
    for w, c in enumerate(vias):
        z = [max(0.0, min(alto[idx[(w, i)]], techo[idx[(w, i)]])) for i in range(len(c))]
        # suavizado (media de 3, dos pasadas): sin escalones entre muestras
        for _ in range(2):
            z = [z[0]] + [(z[i - 1] + z[i] + z[i + 1]) / 3 for i in range(1, len(z) - 1)] + [z[-1]] if len(z) > 2 else z
        out.append([round(v, 2) for v in z])
    return out


def _nivel_fuente(marcas, x, y, dx, dy):
    """m454 · El nivel que la fuente da a la vía que pasa por (x, y) en la dirección (dx, dy): el de la marca (`nivel`, o 1 si
    solo dice `puente`) del tramo de calles.json que pasa a ≤ 4 m y corre a lo largo de ella; 0 si ninguna (a ras)."""
    L = math.hypot(dx, dy) or 1.0
    dx, dy = dx / L, dy / L
    mejor = None
    for pts, nivel in marcas or ():
        for a, b in zip(pts, pts[1:]):
            ex, ey = b[0] - a[0], b[1] - a[1]
            l2 = ex * ex + ey * ey
            if l2 <= 0:
                continue
            h = min(1.0, max(0.0, ((x - a[0]) * ex + (y - a[1]) * ey) / l2))
            if math.hypot(x - a[0] - ex * h, y - a[1] - ey * h) <= 4.0 and abs(ex * dx + ey * dy) / math.sqrt(l2) >= 0.8:
                if mejor is None or abs(nivel) > abs(mejor):
                    mejor = nivel
    return mejor or 0


def _nudo(cosidas, cx, cy, marcas=None):
    # ---- las vías del nudo
    vias, clases = [], []
    for cl, pts in cosidas:
        if min(math.hypot(a[0] - cx, a[1] - cy) for a in pts) > RADIO:
            continue
        for c in _recortar(pts, cx, cy, RADIO):
            if _largo(c) >= 12:
                vias.append(c)
                clases.append(cl)
    lazo = [_largo(c) < 260 and _giro(c) > 200 for c in vias]
    largo = [_largo(c) for c in vias]

    # ---- los cruces a desnivel
    pares = []
    for a in range(len(vias)):
        for b in range(a + 1, len(vias)):
            ca, cb = vias[a], vias[b]
            for i in range(len(ca) - 1):
                for j in range(len(cb) - 1):
                    r = _corte(ca[i], ca[i + 1], cb[j], cb[j + 1])
                    if not r:
                        continue
                    x = ca[i][0] + (ca[i + 1][0] - ca[i][0]) * r[0]
                    y = ca[i][1] + (ca[i + 1][1] - ca[i][1]) * r[0]
                    # lejos de los extremos de las dos (si no, es una incorporación)
                    if min(math.hypot(x - e[0], y - e[1]) for e in (ca[0], ca[-1], cb[0], cb[-1])) < 10:
                        continue
                    if all(math.hypot(x - o[2], y - o[3]) > 6 for o in pares):
                        pares.append([a, b, x, y, i + (1 if r[0] > 0.5 else 0), j + (1 if r[1] > 0.5 else 0)])
    # colorear: BFS desde la vía más larga (abajo = 0)
    lado = {}
    vec = {}
    for a, b, *_ in pares:
        vec.setdefault(a, []).append(b)
        vec.setdefault(b, []).append(a)
    for raiz in sorted(vec, key=lambda w: -largo[w]):
        if raiz in lado:
            continue
        lado[raiz] = 0
        cola = [raiz]
        while cola:
            w = cola.pop(0)
            for v in vec[w]:
                if v not in lado:
                    lado[v] = 1 - lado[w]
                    cola.append(v)
    cruces = []
    rumbo = lambda c, i: (c[min(len(c) - 1, i + 1)][0] - c[max(0, i - 1)][0], c[min(len(c) - 1, i + 1)][1] - c[max(0, i - 1)][1])
    for a, b, x, y, ia, ib in pares:
        # m454: primero la fuente. Si las marcas de OSM ponen a una de las dos en un nivel más alto, esa va arriba
        na, nb = (_nivel_fuente(marcas, x, y, *rumbo(vias[w], i)) for w, i in ((a, ia), (b, ib))) if marcas else (0, 0)
        if na != nb:
            up, dn, iu, idn = (a, b, ia, ib) if na > nb else (b, a, ib, ia)
            h, hd = (H2, H1) if min(na, nb) >= 1 else (H1, 0.0)
            cruces.append({"arriba": up, "abajo": dn, "i_arriba": iu, "i_abajo": idn, "h": h, "h_abajo": hd, "x": x, "y": y, "fuente": True})
            continue
        if lado[a] != lado[b]:
            up, dn, iu, idn, h, hd = (a, b, ia, ib, H1, 0.0) if lado[a] == 1 else (b, a, ib, ia, H1, 0.0)
        else:                                       # del mismo lado: sube la más corta, un nivel más
            up, dn, iu, idn = (a, b, ia, ib) if largo[a] < largo[b] else (b, a, ib, ia)
            h, hd = (H2, H1) if lado[a] == 1 else (H1, 0.0)
        cruces.append({"arriba": up, "abajo": dn, "i_arriba": iu, "i_abajo": idn, "h": h, "h_abajo": hd, "x": x, "y": y})
    return vias, clases, lazo, largo, cruces


def resolver(p, X, que):
    S = X.S
    if S.escala != "ciudad":
        raise X.m3.Falla("M3D2", "%s: El Trébol sale de la traza de OpenStreetMap de un set de ciudad (este mundo es %s)" % (que, S.escala))
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    lx, ly = l["x"] * um, l["y"] * um          # en metros
    capa = MU.capa(X, "calles", que)
    calles = capa["calles"]
    c0 = _centro(calles, lx, ly)
    if c0 is None:
        raise X.m3.Falla("M3D2", "%s: no hay autopistas a menos de 900 m de `lugar` en el set %s: esta pieza va sobre un nudo vial" % (que, S.id))
    cx, cy = c0
    epoca = p["epoca"]
    R = random.Random(int(p["semilla"]) * 7919 + 31)

    cosidas = _coser([(q["clase"], q["puntos"]) for q in calles if q["clase"] in ("autopista", "primaria")
                      and min(math.hypot(a[0] - cx, a[1] - cy) for a in q["puntos"]) < RADIO + 300])
    # m454: lo que la fuente dice de cada tramo (bridge y layer de OSM, ya en calles.json): [(puntos, nivel)]
    marcas = [(q["puntos"], int(q.get("nivel") or 1)) for q in calles if (q.get("puente") or q.get("nivel")) and len(q["puntos"]) >= 2
              and min(math.hypot(a[0] - cx, a[1] - cy) for a in q["puntos"]) < RADIO + 300]
    vias, clases, lazo, largo, cruces = _nudo(cosidas, cx, cy, marcas)
    if len(cruces) >= 2:                          # el centro de verdad: el medio de los cruces
        cx = sum(c["x"] for c in cruces) / len(cruces)
        cy = sum(c["y"] for c in cruces) / len(cruces)
        vias, clases, lazo, largo, cruces = _nudo(cosidas, cx, cy, marcas)
    if len(vias) < 2:
        raise X.m3.Falla("M3D2", "%s: el nudo cerca de `lugar` no tiene vías en el set %s" % (que, S.id))
    z = _alturas(vias, cruces)

    # ---- los puentes: un tablero por cruce (el tramo ≥ H_TABLERO alrededor del cruce sobre la vía de arriba)
    puentes = []
    for k, cr in enumerate(cruces):
        w, i = cr["arriba"], cr["i_arriba"]
        if z[w][i] < H_TABLERO:
            continue
        i0, i1 = i, i
        while i0 > 0 and z[w][i0 - 1] >= H_TABLERO:
            i0 -= 1
        while i1 < len(z[w]) - 1 and z[w][i1 + 1] >= H_TABLERO:
            i1 += 1
        if not any(pt[0] == w and not (i1 < pt[1] or i0 > pt[2]) for pt in puentes):
            puentes.append([w, i0, i1, round(cr["x"], 1), round(cr["y"], 1)])

    # ---- las callecitas (época callecitas): las calzadas que convergen, angostas (genéricas)
    callecitas = []
    for k, art in (capa.get("arterias") or {}).items():
        for c in _recortar(art["puntos"], cx, cy, RADIO + 40):
            if _largo(c) > 60:
                callecitas.append(c)
    if not callecitas:
        callecitas = [c for c, lz in zip(vias, lazo) if not lz][:4]
    # las direcciones de las callecitas desde el centro: la nave va en el hueco más grande entre dos
    angs = sorted({round(math.atan2(q[1] - cy, q[0] - cx), 2) for c in callecitas for q in (c[0], c[-1]) if math.hypot(q[0] - cx, q[1] - cy) > 80})
    if len(angs) >= 2:
        gaps = [((angs[(i + 1) % len(angs)] - angs[i]) % (2 * math.pi), angs[i]) for i in range(len(angs))]
        g, a0 = max(gaps)
        af = a0 + g / 2
    else:
        af = 0.6
    fx, fy = cx + math.cos(af) * 110, cy + math.sin(af) * 110

    def lejos_de(x, y, cs, d):
        return all(MU.dist_linea(x, y, c) > d for c in cs)
    # que la nave no pise una callecita: se acerca al centro o se aleja hasta que quepa
    for r_f in (110, 130, 150, 90, 170):
        fx, fy = cx + math.cos(af) * r_f, cy + math.sin(af) * r_f
        if lejos_de(fx, fy, callecitas, 34):
            break
    rumbo_f = af + math.pi / 2
    # casas bajas a los lados de las callecitas (genéricas), lejos de la nave
    casas = []
    for c in callecitas:
        L = _largo(c)
        s = 14.0
        while s < L - 8:
            # el punto a s y la dirección
            acc = 0.0
            for a, b in zip(c, c[1:]):
                lg = math.hypot(b[0] - a[0], b[1] - a[1])
                if acc + lg >= s:
                    u = (s - acc) / (lg or 1)
                    x, y = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u
                    dx, dy = (b[0] - a[0]) / (lg or 1), (b[1] - a[1]) / (lg or 1)
                    break
                acc += lg
            for sg in (1, -1):
                if R.random() < 0.3:
                    continue
                off = 9.5 + 3 * R.random()
                hx, hy = x - dy * off * sg, y + dx * off * sg
                if math.hypot(hx - cx, hy - cy) > RADIO + 30 or not lejos_de(hx, hy, callecitas, 7.5):
                    continue
                if math.hypot(hx - fx, hy - fy) < 42 or any(math.hypot(hx - o[0], hy - o[1]) < 10.5 for o in casas):
                    continue
                casas.append([round(hx, 1), round(hy, 1), round(math.atan2(-dx * sg, dy * sg), 3)])
            s += 11 + 7 * R.random()
    casas = casas[:70]

    # ---- las arterias que dibuja otra pieza (una `carretera` sobre la misma calzada): el trébol cede su asfalto a ras ahí
    arts = capa.get("arterias") or {}
    ceder = list(p.get("ceder_arterias") or [])
    for k in ceder:
        if k not in arts:
            raise X.m3.Falla("M3D2", "%s: `ceder_arterias` «%s» no es una arteria con nombre del set %s (hay: %s)" % (que, k, S.id, ", ".join(sorted(arts)) or "ninguna"))
    cede = [[1 if z[w][i] < 1.0 and any(MU.dist_linea(q[0], q[1], arts[k]["puntos"]) < CEDE_M for k in ceder) else 0
             for i, q in enumerate(c)] for w, c in enumerate(vias)]

    # ---- 3C11 (2026-12-06) · las ISLAS del nudo y su TRÁFICO (1959 y hoy; con los defectos, 0, nada de esto: la pieza de antes)
    islas = max(0.0, min(1.0, float(p.get("islas") or 0)))
    trafico = max(0, min(60, int(p.get("trafico") or 0)))
    extra = {}
    if epoca in ("1959", "hoy") and (islas > 0 or trafico > 0):
        usar_b = [not (epoca == "1959" and lazo[w]) for w in range(len(vias))]
        anchos = [ancho_via(c, lazo[w], clases[w]) for w, c in enumerate(vias)]
        cxr, cyr = round(cx, 1), round(cy, 1)
        R2 = random.Random(int(p["semilla"]) * 104729 + 17)   # su propio azar: el de las casas y la nave no cambia
        if islas > 0:
            enc = _encerradas(vias, usar_b, anchos, cxr, cyr)
            tal = _taludes(vias, usar_b, anchos, z, cede, cxr, cyr)
            arb, matas = _arboleda(enc, vias, usar_b, anchos, z, tal, cxr, cyr, islas, R2)
            runs = []
            for j in sorted({q[1] for q in enc}):
                fila = sorted(i for i, jj in enc if jj == j)
                i0 = prev = fila[0]
                for i in fila[1:] + [None]:
                    if i is None or i != prev + 1:
                        runs += [j, i0, prev]
                        if i is not None:
                            i0 = i
                    if i is not None:
                        prev = i
            extra.update({"islas": round(islas, 2), "isla_runs": runs, "isla_cel": CEL,
                          "talud": [0 if not any(a or b for a, b in t) else t for t in tal], "arboles": arb, "matas": matas})
        if trafico > 0:
            extra["rutas"] = _rutas(vias, usar_b, anchos, clases, z, cede, cxr, cyr, trafico, R2)

    # ---- los caminos que publica
    usar = [w for w in range(len(vias)) if not (epoca == "1959" and lazo[w])]
    caminos = {}
    fuente = callecitas if epoca == "callecitas" else [vias[w] for w in usar]
    # m372: cada punto lleva su altura (el quinto valor: z sobre el suelo del mundo, en unidades de la escena; la del asfalto
    # del trébol, LEV_VIA sobre la vía): un flujo o un actor sobre ellos sube a los tableros
    for k, c in enumerate(fuente):
        caminos["%s.carril-%d" % (p["id"], k + 1)] = _cadena(c, um, None if epoca == "callecitas" else z[usar[k]])
    # los RAMALES con el nombre de la calzada a la que salen («<id>.a-roosevelt»): cada vía en su sentido de OSM, seguida
    # por las vías en que se incorpora hasta salir del nudo; se nombra por la arteria del set junto a esa salida
    ramales = {}
    if epoca != "callecitas":
        for w in usar:
            r_ = _ramal(w, vias, usar, arts, cx, cy, z)
            if not r_:
                continue
            dest, pts, zs = r_
            nom, n = "%s.a-%s" % (p["id"], dest), 2
            while nom in caminos:
                nom, n = "%s.a-%s-%d" % (p["id"], dest, n), n + 1
            caminos[nom] = _cadena(pts, um, zs)
            ramales[nom[len(p["id"]) + 1:]] = w

    # ---- los lugares
    if puentes:
        pxm = sum(q[3] for q in puentes) / len(puentes)
        pym = sum(q[4] for q in puentes) / len(puentes)
    else:
        pxm, pym = cx, cy
    lug = {"centro": ("El Trébol", cx, cy, 0.9), "puentes": ("Puentes", pxm + 0.5, pym + 0.5, 0.7),
           "fabrica": ("Fábrica", fx, fy, 0.5)}
    elementos = [[round(lug[k][1] / um, 2), round(lug[k][2] / um, 2), EL[k]] for k in EL]

    r = {"epoca": epoca, "fabrica": bool(p["fabrica"]), "obreros": int(p["obreros"]), "carros": int(p["carros"]),
         "semilla": int(p["semilla"]),
         "carros_tamano": round(float(p.get("carros_tamano") or 1), 2), "carros_color": p.get("carros_color") or "estilo",
         "detalle_ramales": p.get("detalle_ramales", True) is not False, "ocultar_areas_osm": p.get("ocultar_areas_osm", True) is not False,
         "centro": [round(cx, 1), round(cy, 1)], "radio": RADIO,
         "vias": [[[round(q[0], 1), round(q[1], 1)] for q in c] for c in vias], "z": z, "clases": clases,
         "lazo": lazo, "puentes": puentes, "cruces": [[c["arriba"], c["abajo"], round(c["x"], 1), round(c["y"], 1)] for c in cruces],
         "callecitas": [[[round(q[0], 1), round(q[1], 1)] for q in c] for c in callecitas], "casas": casas,
         "nave": [round(fx, 1), round(fy, 1), round(rumbo_f, 3)], "elementos": elementos, "cede": cede, "ramales": ramales}
    r.update(extra)
    usa = []
    if epoca == "callecitas" and casas:
        usa.append("casa")
    if int(p["obreros"]) and epoca == "obra":
        usa.append("persona")
    if (int(p["carros"]) or extra.get("rutas")) and epoca in ("1959", "hoy"):
        usa.append("carro")
    if extra.get("arboles"):
        usa.append("arbol")
    r["usa"] = usa
    r["_caminos"] = caminos
    r["_lugares"] = {k: {"nombre": v[0], "x": round(v[1] / um, 2), "y": round(v[2] / um, 2), "peso": v[3]} for k, v in lug.items()}
    r["_cosas"] = _cosas(r, um)
    if p.get("recortar_calles") is True:   # m379: su huella: `calles` no dibuja dentro (el nudo trae sus vías)
        r["_recorte"] = {"x": round(cx / um, 2), "y": round(cy / um, 2), "r": round((RADIO - 6) / um, 2)}
    elif p.get("recorte_vias") is True and epoca in ("1959", "hoy"):
        # la huella EXACTA de cada vía (una franja a lo ancho de su asfalto + RECORTE_M): `calles` no dibuja bajo el nudo
        # las calles de OSM que el trébol ya trae (ni sus orillas asoman entre los ramales) y `arboladotraficoosm` no pone
        # ahí carros ni árboles. Lo demás de OSM (las calles que no son del nudo, los edificios) sigue. Sin manto ni berma:
        # no queda nada que tapar (trebol.js)
        r["recorte_vias"] = True
        r["_recorte"] = _franjas(vias, usar, clases, lazo, cx, cy, um)
    return r


RECORTE_M = 3.0           # m: lo que la huella de una vía (recorte_vias) pasa de la orilla de su asfalto
RECORTE_ORILLA = 3.0      # m: lo que la huella se queda corta en la salida del radio (la calle de OSM entra bajo el asfalto)


def _franjas(vias, usar, clases, lazo, cx, cy, um):
    """Una zona `franja` por vía (motor.js enZona): la polilínea de la vía, su medio ancho + RECORTE_M y su caja. En la
    salida del radio la franja se queda RECORTE_ORILLA m corta, para que la calle de OSM que sigue nazca bajo el asfalto del
    trébol (sin hueco entre los dos)."""
    out = []
    for w in usar:
        c = [tuple(q) for q in vias[w]]
        if len(c) < 2:
            continue
        for fin in (0, -1):
            q = c[fin]
            if math.hypot(q[0] - cx, q[1] - cy) > RADIO - 10:
                c = _acortar(c if fin == -1 else c[::-1], RECORTE_ORILLA)
                c = c if fin == -1 else c[::-1]
        if len(c) < 2:
            continue
        r = ancho_via(vias[w], lazo[w], clases[w]) / 2 + RECORTE_M
        xs, ys = [q[0] for q in c], [q[1] for q in c]
        out.append({"franja": [round(v / um, 2) for q in c for v in q], "r": round(r / um, 2),
                    "caja": [round(min(xs) / um, 2), round(min(ys) / um, 2), round(max(xs) / um, 2), round(max(ys) / um, 2)]})
    return out


def _acortar(c, d):
    """La polilínea sin sus últimos d m."""
    out = list(c)
    while len(out) >= 2 and d > 0:
        a, b = out[-2], out[-1]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L > d:
            out[-1] = (b[0] + (a[0] - b[0]) * d / L, b[1] + (a[1] - b[1]) * d / L)
            return out
        d -= L
        out.pop()
    return out


LEV_VIA = 0.57            # m: el asfalto del trébol sobre la altura de su vía (LEV0 + capa de trebol.js)


def _cadena(c, um, zs=None):
    """[[x, y, s, 0]] en unidades de la escena; con zs (m sobre el suelo, uno por punto) [[x, y, s, 0, z]] (m372)."""
    cad, s = [], 0.0
    for i, q in enumerate(c):
        if i:
            s += math.hypot(q[0] - c[i - 1][0], q[1] - c[i - 1][1])
        cad.append([round(q[0] / um, 2), round(q[1] / um, 2), round(s / um, 2), 0])
        if zs is not None:
            cad[-1].append(round((zs[i] + LEV_VIA) / um, 2))
    return cad


def _ramal(w, vias, usar, arts, cx, cy, z):
    """(arteria, puntos) del ramal que empieza en la vía w: la sigue en su sentido y, si termina dentro del nudo, se pasa a la
    vía en que se incorpora (una sola: si al final se abren dos, el destino es ambiguo y no se nombra) hasta salir del radio."""
    pts, vistos, zs = [tuple(q) for q in vias[w]], {w}, list(z[w])
    for _ in range(5):
        ex, ey = pts[-1]
        if math.hypot(ex - cx, ey - cy) > RADIO - 25:
            break
        cand = []
        for w2 in usar:
            if w2 in vistos:
                continue
            c2 = vias[w2]
            d, j = min((math.hypot(q[0] - ex, q[1] - ey), j) for j, q in enumerate(c2))
            if d < 10 and j < len(c2) - 2:
                cand.append((d, w2, j))
        if len(cand) != 1:
            return None
        _, w2, j = cand[0]
        vistos.add(w2)
        pts += [tuple(q) for q in vias[w2][j + 1:]]
        zs += list(z[w2][j + 1:])
    ex, ey = pts[-1]
    if math.hypot(ex - cx, ey - cy) <= RADIO - 25:
        return None
    mejor = min(((MU.dist_linea(ex, ey, a["puntos"]), k) for k, a in arts.items()), default=None)
    if not mejor or mejor[0] > 45:
        return None
    return mejor[1], pts, zs


def ancho_via(c, lazo, clase):
    """El ancho (m) de una vía, como trebol.js."""
    L = _largo(c)
    return 6.0 if lazo else 8.5 if clase == "primaria" else 10.5 if L > 300 else 8.0 if L > 160 else 6.8


# ---------------------------------------------------------------- 3C11 · las islas, los taludes y el tráfico del nudo
CEL = 4.0                 # m: la malla del manto de pasto (la misma de trebol.js)
TALUD_K = 1.6             # m de talud por metro de rampa (≈ 1:1.6) y su pie mínimo
ISLA_MARGEN = 5.5         # m: de la orilla de una vía (o del pie de su talud) al tronco de un árbol
CIERRE = 10.0             # m: la boca de cuña (entre dos ramales) que se cierra al buscar las islas


def _indice(vias, usar, paso=3.0):
    """Las muestras de las vías (densificadas a ≤ paso m) en celdas de 12 m: {(gx, gy): [(w, x, y)]} (para buscar cerca)."""
    idx = {}
    for w, c in enumerate(vias):
        if not usar[w]:
            continue
        for x, y in _remuestrear(c, paso):
            idx.setdefault((int(x // 12), int(y // 12)), []).append((w, x, y))
    return idx


def _cerca(idx, x, y, r):
    gx, gy, k = int(x // 12), int(y // 12), int(r // 12) + 1
    for a in range(gx - k, gx + k + 1):
        for b in range(gy - k, gy + k + 1):
            for q in idx.get((a, b), ()):
                yield q


def _encerradas(vias, usar, anchos, cx, cy, R=RADIO):
    """Los vértices (i, j) de la malla del manto (x = cx − R + i·CEL, y = cy − R + j·CEL) que quedan DENTRO del nudo: ni bajo
    una vía (su ancho + 1.5 m) ni alcanzables desde la orilla del radio sin cruzar una. Es un CIERRE: la inundación desde la
    orilla corre con las vías engordadas CIERRE m (así no se cuela por la boca angosta de una cuña entre dos ramales que se
    juntan en la orilla, donde el radio las corta) y lo que alcanza se vuelve a engordar CIERRE m. Son las islas."""
    NG = int(math.ceil(2 * R / CEL))
    pared, pared2 = set(), set()
    for w, c in enumerate(vias):
        if not usar[w]:
            continue
        rr = anchos[w] / 2 + 1.5
        for x, y in _remuestrear(c, 2.5):
            i0, j0 = (x - cx + R) / CEL, (y - cy + R) / CEL
            k = int((rr + CIERRE) / CEL) + 1
            for i in range(int(i0) - k, int(i0) + k + 2):
                for j in range(int(j0) - k, int(j0) + k + 2):
                    d = math.hypot(cx - R + i * CEL - x, cy - R + j * CEL - y)
                    if d <= rr:
                        pared.add((i, j))
                    if d <= rr + CIERRE:
                        pared2.add((i, j))
    dentro = lambda i, j: math.hypot(i * CEL - R, j * CEL - R) <= R - 6
    vistos = set()
    cola = [(i, j) for i in range(NG + 1) for j in range(NG + 1)
            if dentro(i, j) and math.hypot(i * CEL - R, j * CEL - R) > R - 6 - 1.5 * CEL and (i, j) not in pared2]
    vistos.update(cola)
    while cola:
        i, j = cola.pop()
        for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
            if (a, b) not in vistos and (a, b) not in pared2 and dentro(a, b):
                vistos.add((a, b))
                cola.append((a, b))
    fuera = set(vistos)
    k = int(CIERRE / CEL) + 1
    for i, j in vistos:
        if all(q in vistos for q in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1))):
            continue
        for a in range(i - k, i + k + 1):
            for b in range(j - k, j + k + 1):
                if math.hypot(a - i, b - j) * CEL <= CIERRE + 0.5 * CEL:
                    fuera.add((a, b))
    return {(i, j) for i in range(NG + 1) for j in range(NG + 1) if dentro(i, j) and (i, j) not in pared and (i, j) not in fuera}


def _normal(c, i):
    a, b = c[max(0, i - 1)], c[min(len(c) - 1, i + 1)]
    L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
    return -(b[1] - a[1]) / L, (b[0] - a[0]) / L


def _taludes(vias, usar, anchos, z, cede, cx, cy):
    """El TALUD de cada muestra de rampa (0.3 m < altura < H_TABLERO): [lado +, lado −] = cuántos metros baja hacia afuera
    desde la orilla (TALUD_K por metro de altura), sin llegar a otra vía ni salir del radio; 0 en tableros y a ras."""
    idx = _indice(vias, usar)
    out = []
    for w, c in enumerate(vias):
        fila = []
        for i, q in enumerate(c):
            h = z[w][i]
            if not usar[w] or h <= 0.3 or h >= H_TABLERO or cede[w][i]:
                fila.append([0, 0])
                continue
            nx, ny = _normal(c, i)
            e0, par = TALUD_K * h + 0.6, []
            for s in (1, -1):
                e, d = e0, 0.0
                while d <= e0:
                    x, y = q[0] + nx * s * (anchos[w] / 2 + d), q[1] + ny * s * (anchos[w] / 2 + d)
                    if math.hypot(x - cx, y - cy) > RADIO - 4 or any(
                            w2 != w and math.hypot(x2 - x, y2 - y) < anchos[w2] / 2 + 0.8 for w2, x2, y2 in _cerca(idx, x, y, 12)):
                        e = max(0.0, d - 0.6)
                        break
                    d += 0.75
                par.append(e)
            fila.append(par)
        # sin dientes: cada muestra a lo más 1.2 m más que sus vecinas
        for _ in range(2):
            for k in range(2):
                for i in range(len(fila)):
                    v = [fila[j][k] for j in (i - 1, i + 1) if 0 <= j < len(fila)]
                    fila[i][k] = min(fila[i][k], min(v) + 1.2) if v else fila[i][k]
        out.append([[round(a, 2), round(b, 2)] for a, b in fila])
    return out


def _arboleda(enc, vias, usar, anchos, z, tal, cx, cy, islas, R2):
    """Árboles y matas en las islas del nudo (genéricos, ilustrativos): una rejilla de 11 m con su sacudida, en los vértices
    encerrados, a ISLA_MARGEN m de la orilla de cada vía y a 2.5 m del pie de su talud; en arboledas (un ruido grueso de 45 m
    decide dónde se juntan). → ([[x, y, escala]], [[x, y, radio]])."""
    idx = {}
    for w, c in enumerate(vias):
        if not usar[w]:
            continue
        for i in range(len(c) - 1):
            a, b = c[i], c[i + 1]
            t = max(max(tal[w][i]), max(tal[w][i + 1]))
            k = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5)))
            for j in range(k + 1):
                x, y = a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k
                idx.setdefault((int(x // 12), int(y // 12)), []).append((w, x, y, t))

    def libre(x, y, m, mt):
        for w2, x2, y2, t in _cerca(idx, x, y, 24):
            if math.hypot(x2 - x, y2 - y) < anchos[w2] / 2 + max(m, t + mt):
                return False
        return True
    grueso = {}
    arb, matas = [], []
    G = 11.0
    n = int(2 * RADIO / G)
    for a in range(n):
        for b in range(n):
            x = cx - RADIO + (a + 0.5 + 0.7 * (R2.random() - 0.5)) * G
            y = cy - RADIO + (b + 0.5 + 0.7 * (R2.random() - 0.5)) * G
            u, kk = R2.random(), R2.random()
            i, j = int(round((x - cx + RADIO) / CEL)), int(round((y - cy + RADIO) / CEL))
            if (i, j) not in enc or math.hypot(x - cx, y - cy) > RADIO - 14:
                continue
            g = grueso.setdefault((int(x // 45), int(y // 45)), R2.random())
            if u < islas * (0.36 + 0.6 * g) and libre(x, y, ISLA_MARGEN, 2.5) and all(math.hypot(x - o[0], y - o[1]) > 8.5 for o in arb):
                arb.append([round(x, 1), round(y, 1), round(1.0 + 0.45 * kk, 2)])
            elif u > 1 - islas * 0.4 and libre(x, y, 3.0, 1.2):
                matas.append([round(x, 1), round(y, 1), round(0.9 + 0.8 * kk, 2)])
    return arb[:110], matas[:90]


def _rutas(vias, usar, anchos, clases, z, cede, cx, cy, trafico, R2):
    """Los RECORRIDOS del tráfico del nudo: cada vía en su sentido de OSM, alargada hacia atrás por la vía de la que se abre y
    hacia adelante por la vía en que se incorpora (la mejor alineada) hasta salir del radio; las primarias, también al revés.
    → [{"p": [[x, y, z, vis]], "n": carros, "v": m/s}] con z = la altura del asfalto (m) y vis 0–1 (0 donde otra pieza
    dibuja la calzada: `ceder_arterias`). Los carros se reparten por largo; ilustrativos."""
    U = [w for w in range(len(vias)) if usar[w]]

    def tan(c, i):
        a, b = c[max(0, i - 1)], c[min(len(c) - 1, i + 1)]
        L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
        return (b[0] - a[0]) / L, (b[1] - a[1]) / L

    def busca(px, py, t, vistos, adelante):
        mejor = None
        for w2 in U:
            if w2 in vistos:
                continue
            c2 = vias[w2]
            d, j = min((math.hypot(q[0] - px, q[1] - py), j) for j, q in enumerate(c2))
            if d >= 10 or (adelante and j >= len(c2) - 2) or (not adelante and j < 2):
                continue
            t2 = tan(c2, j)
            al = t[0] * t2[0] + t[1] * t2[1]
            if al > 0.3 and (mejor is None or al > mejor[0]):
                mejor = (al, w2, j)
        return mejor
    fuera = lambda q: math.hypot(q[0] - cx, q[1] - cy) > RADIO - 25
    vistas, rutas = set(), []
    for w in U:
        seg = [(w, 0, len(vias[w]) - 1)]
        vistos = {w}
        for _ in range(6):                                   # hacia adelante
            w0, _, i1 = seg[-1]
            q = vias[w0][i1]
            if fuera(q):
                break
            m = busca(q[0], q[1], tan(vias[w0], i1), vistos, True)
            if not m:
                break
            vistos.add(m[1])
            seg.append((m[1], m[2] + 1, len(vias[m[1]]) - 1))
        for _ in range(6):                                   # hacia atrás
            w0, i0, _ = seg[0]
            q = vias[w0][i0]
            if fuera(q):
                break
            m = busca(q[0], q[1], tan(vias[w0], i0), vistos, False)
            if not m:
                break
            vistos.add(m[1])
            seg.insert(0, (m[1], 0, m[2] - 1))
        clave = tuple(seg)
        if clave in vistas:
            continue
        vistas.add(clave)
        rutas.append(seg)
        if clases[w] == "primaria":                         # de doble sentido: también al revés (sola)
            rutas.append([(w, len(vias[w]) - 1, 0)])
    out = []
    for k, seg in enumerate(rutas):
        pts = []
        for w, i0, i1 in seg:
            rng = range(i0, i1 + 1) if i1 >= i0 else range(i0, i1 - 1, -1)
            for i in rng:
                q = vias[w][i]
                if pts and math.hypot(q[0] - pts[-1][0], q[1] - pts[-1][1]) < 0.5:
                    continue
                pts.append([q[0], q[1], z[w][i] + LEV_VIA, 0.0 if cede[w][i] else 1.0, anchos[w], 1 if clases[w] == "primaria" else 0])
        L = _largo([(q[0], q[1]) for q in pts]) if len(pts) > 1 else 0
        if L < 40:
            continue
        # el carril: en una vía ancha (≥ 8 m), a la derecha de la marcha si es de doble sentido (primaria) y, si es de un solo
        # sentido, del lado de la ruta (alternado); suave al pasar de una vía a otra
        lado = 1 if (k + int(R2.random() * 2)) % 2 else -1
        off = [(0.22 * q[4] if q[4] >= 8 else 0.0) * (lado if not q[5] else 1) for q in pts]
        off = [sum(off[max(0, i - 3):i + 4]) / len(off[max(0, i - 3):i + 4]) for i in range(len(off))]
        vis = [q[3] for q in pts]
        s = [0.0]
        for a, b in zip(pts, pts[1:]):
            s.append(s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        cer = [s[i] for i, v in enumerate(vis) if v == 0]
        vis = [min(1.0, max(0.0, (min(abs(si - c) for c in cer) - 2.0) / 10.0)) if cer else 1.0 for si in s]
        P = []
        for i, q in enumerate(pts):
            a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
            ll = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
            nx, ny = -(b[1] - a[1]) / ll, (b[0] - a[0]) / ll
            # del lado derecho del sentido de marcha (en Guatemala se maneja por la derecha): la normal izquierda, negada
            P.append([round(q[0] - nx * off[i], 2), round(q[1] - ny * off[i], 2), round(q[2], 2), round(vis[i], 2)])
        out.append({"p": P, "L": round(L, 1), "v": round(8.0 + 5.0 * R2.random(), 2)})
    tot = sum(o["L"] for o in out) or 1.0
    cuota = [trafico * o["L"] / tot for o in out]
    n = [int(c) for c in cuota]
    for k in sorted(range(len(out)), key=lambda k: -(cuota[k] - n[k]))[:max(0, trafico - sum(n))]:
        n[k] += 1
    for o, nk in zip(out, n):
        o["n"] = nk
    return [o for o in out if o["n"] > 0]


def _cosas(r, um):
    """Las partes con volumen de la época (en unidades de la escena; medidas en metros, como trebol.js)."""
    ep, co = r["epoca"], []
    CALLE, OBRA, N59, HOY = ep == "callecitas", ep == "obra", ep == "1959", ep == "hoy"
    P = lambda x, y: (x / um, y / um)
    LEV, HT = 0.55, 4.2
    gente = int(r["obreros"])
    if r["fabrica"] and (CALLE or OBRA):
        fx, fy, ang = r["nave"]
        ca, sa = math.cos(ang), math.sin(ang)
        co.append(ME.cosas_pieza("nave industrial", *P(fx, fy), 56.5, 24.5, 13.15, ca, sa, contiene=["techo de dientes de sierra"]))
        chx, chy = fx + (-28 + 6) * ca - (12 + 5) * sa, fy + (-28 + 6) * sa + (12 + 5) * ca
        co.append(ME.cosas_pieza("chimenea", *P(chx, chy), 6.0, 6.4, 26.8, ca, sa, animado=True))
        co.append(ME.cosas_pieza("cajas y tambos", *P(fx + 31 * ca + 5 * sa, fy + 31 * sa - 5 * ca), 1.6, 13.0, 2.0, ca, sa))
    if CALLE:
        for i, (x, y, a) in enumerate(r["casas"]):
            co.append(ME.cosas_pieza("casa", *P(x, y), 8.0 * 1.1, 7.0 * 1.1, 5.4 * 1.1, math.cos(a), math.sin(a), casa=i))
        cs = r["callecitas"]
        for i in range(min(12, gente)):
            c = cs[i % len(cs)] if cs else None
            if not c:
                break
            q = c[int(len(c) * (0.2 + 0.6 * ((i * 0.618) % 1)))]
            co.append(ME.cosas_pieza("gente", *P(q[0], q[1]), 0.5 * 1.6, 0.5 * 1.6, 1.75 * 1.6, gente=True, animado=True, persona=i))
        return co
    vias, z, lazo, clases = r["vias"], r["z"], r["lazo"], r["clases"]
    usar = [not (N59 and lazo[w]) for w in range(len(vias))]
    ancho = [ancho_via(c, lazo[w], clases[w]) for w, c in enumerate(vias)]
    pu = {q[0]: q for q in r["puentes"]}

    def sin_tablero(w, i):   # en obra, la mitad lejana de cada puente aún sin tablero (trebol.js lo sortea por puente)
        q = pu.get(w)
        return OBRA and q is not None and q[1] <= i <= q[2] and i - q[1] > (q[2] - q[1]) * 0.55

    def trozos(w, f, paso=24.0):
        """Los trozos (≤ paso m) de la vía w donde f(i) es cierto → [(i0, i1)]."""
        c, out, i0, acc = vias[w], [], None, 0.0
        for i in range(len(c)):
            if f(i):
                if i0 is None:
                    i0, acc = i, 0.0
                elif acc >= paso:
                    out.append((i0, i))
                    i0, acc = i, 0.0
                if i + 1 < len(c):
                    acc += math.hypot(c[i + 1][0] - c[i][0], c[i + 1][1] - c[i][1])
            elif i0 is not None:
                if i - 1 > i0:
                    out.append((i0, i - 1))
                i0 = None
        if i0 is not None and len(c) - 1 > i0:
            out.append((i0, len(c) - 1))
        return out

    def trozo(clave, w, i0, i1, extra_h, **ex):
        c = vias[w]
        a, b = c[i0], c[i1]
        L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
        h = max(z[w][i0:i1 + 1]) + LEV + extra_h
        co.append(ME.cosas_pieza(clave, *P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), L + 2, ancho[w] + 0.6, h, (b[0] - a[0]) / L, (b[1] - a[1]) / L, **ex))

    pret = 0.0 if OBRA else 0.8 if N59 else 1.35
    for w, c in enumerate(vias):
        if not usar[w]:
            continue
        for i0, i1 in trozos(w, lambda i: z[w][i] >= HT and not sin_tablero(w, i)):
            trozo("lazo" if lazo[w] else "tablero", w, i0, i1, pret, contiene=["viga cabezal"] if not OBRA else [])
        for i0, i1 in trozos(w, lambda i: 0.3 < z[w][i] < HT):
            trozo("rampa de tierra" if OBRA else "lazo" if lazo[w] else "rampa", w, i0, i1, pret)
        if OBRA:
            for i0, i1 in trozos(w, lambda i: sin_tablero(w, i)):
                trozo("cimbra", w, i0, i1, -0.2)
    # las pilas: cada ≈ 22 m bajo los tableros (no sobre el asfalto de otra vía)
    pilas = []
    for w, c in enumerate(vias):
        if not usar[w]:
            continue
        s, sig = 0.0, 8.0
        for i, q in enumerate(c):
            if i:
                s += math.hypot(q[0] - c[i - 1][0], q[1] - c[i - 1][1])
            if s < sig or z[w][i] < HT:
                continue
            sig = s + 22
            if any(w2 != w and usar[w2] and any(z[w2][j] < 2 and math.hypot(c2[j][0] - q[0], c2[j][1] - q[1]) < ancho[w2] / 2 + 3 for j in range(len(c2)))
                   for w2, c2 in enumerate(vias)):
                continue
            a, b = c[max(0, i - 1)], c[min(len(c) - 1, i + 1)]
            L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
            st = sin_tablero(w, i)
            top = z[w][i] + LEV - 1.3
            pilas.append((q[0], q[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L))
            co.append(ME.cosas_pieza("pila a medio hacer" if st else "pila", *P(q[0], q[1]), 2.0, min(ancho[w] * 0.6, 5.2) + 1.9,
                                     top * 0.65 + 1.6 if st else top, (b[0] - a[0]) / L, (b[1] - a[1]) / L, contiene=["varillas"] if st else []))
    if OBRA:
        for k, (x, y, dx, dy) in enumerate(pilas):
            nx, ny = -dy, dx
            if k % 2 == 0:
                co.append(ME.cosas_pieza("montículo", *P(x + 9 * nx, y + 9 * ny), 8.0, 8.0, 2.4))
            else:
                co.append(ME.cosas_pieza("tablones", *P(x - 7 * nx, y - 7 * ny), 4.4, 1.0, 0.8, dx, dy))
        for i in range(min(12, gente) if pilas else 0):
            x, y, dx, dy = pilas[(i * 7) % len(pilas)]
            co.append(ME.cosas_pieza("obrero", *P(x - dy * 5, y + dx * 5), 0.8, 0.8, 1.75 * 1.6, gente=True, animado=True, persona=i))
        return co
    # los postes de luz (no en los lazos) y los carros (las vías largas, primero las que tienen puente)
    ejes = []
    ISL = bool(r.get("islas"))
    for w, c in enumerate(vias):
        if not usar[w] or (lazo[w] and not ISL):     # 3C11: con `islas`, los lazos también llevan postes (cada 48 m)
            continue
        L = _largo(c)
        s, sl = 0.0, 15.0
        for i, q in enumerate(c):
            if i:
                s += math.hypot(q[0] - c[i - 1][0], q[1] - c[i - 1][1])
            if s >= sl:
                sl = s + (48 if lazo[w] else 62)
                co.append(ME.cosas_pieza("poste de luz", *P(q[0], q[1]), 0.6, 3.6, z[w][i] + LEV + (8 if N59 else 10)))
        if L > 70 and not lazo[w]:
            ejes.append(w)
    ejes.sort(key=lambda w: (-(w in pu), -_largo(vias[w])))
    NC = max(0, min(12, int(r["carros"]))) if ejes else 0
    for i in range(NC):
        w = ejes[i % len(ejes)]
        c = vias[w]
        n_en = (NC - 1 - i % len(ejes)) // len(ejes) + 1
        j = int((len(c) - 1) * ((i // len(ejes)) + 0.5) / n_en)
        a, b = c[max(0, j - 1)], c[min(len(c) - 1, j + 1)]
        L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
        co.append(ME.cosas_pieza("carro", *P(c[j][0], c[j][1]), 4.5, 1.8, z[w][j] + LEV + 1.5, (b[0] - a[0]) / L, (b[1] - a[1]) / L, animado=True))
    # 3C11 · las islas: arboledas (por celda de 30 m), matas y los taludes de las rampas; el tráfico de los recorridos
    if r.get("arboles"):
        co += ME.agrupar([(x / um, y / um) for x, y, _ in r["arboles"]], 30.0 / um, lambda q: "árbol", 9.0, 5.6, um)
    if r.get("matas"):
        co += ME.agrupar([(x / um, y / um) for x, y, _ in r["matas"]], 30.0 / um, lambda q: "mata", 1.2, 2.4, um)
    for w, t in enumerate(r.get("talud") or []):
        if not t or not usar[w]:
            continue
        for i0, i1 in trozos(w, lambda i: max(t[i]) > 0.3):
            c = vias[w]
            a, b = c[i0], c[i1]
            L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
            e = max(max(q) for q in t[i0:i1 + 1])
            co.append(ME.cosas_pieza("talud", *P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), L + 2, ancho[w] + 2 * e, max(z[w][i0:i1 + 1]) + LEV,
                                     (b[0] - a[0]) / L, (b[1] - a[1]) / L, contiene=["pasto"]))
    for ru in r.get("rutas") or []:
        pts, n = ru["p"], ru["n"]
        s = [0.0]
        for a, b in zip(pts, pts[1:]):
            s.append(s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        for k in range(n):
            sk = (k + 0.5) / n * s[-1]
            j = min(len(pts) - 2, max(0, next((m for m in range(len(s) - 1) if s[m + 1] >= sk), len(s) - 2)))
            a, b = pts[j], pts[j + 1]
            if min(a[3], b[3]) <= 0:
                continue
            L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
            co.append(ME.cosas_pieza("carro", *P(a[0], a[1]), 4.5, 1.8, a[2] + 1.5, (b[0] - a[0]) / L, (b[1] - a[1]) / L, animado=True))
    return co


def centro(pz, G):
    return pz["centro"][0], pz["centro"][1]


def tramos(pz):
    return [[(q[0], q[1], False) for q in c] for c in pz["vias"]]


def elemento(pz, x, y):
    """El lugar exacto de la pieza que se nombra: puentes 1, fábrica 2; otro lugar: el nudo entero 0."""
    for ex, ey, i in pz.get("elementos", []):
        if math.hypot(ex - x, ey - y) < 1.5:
            return i
    return 0
