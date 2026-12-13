"""Arcos compartidos de un mapa de unidades (pieza «mapadato», oficio ≥ 5; usuario, 2026-12-13: «se ve que tiene mucho ruido»).

El límite oficial (geoBoundaries) trae zigzags de cientos de metros, y cada frontera entre dos unidades viene DOS veces,
una en el anillo de cada lado. Suavizar cada anillo por su cuenta abre huecos y encimados entre vecinos; dibujar el borde
de cada unidad pinta cada frontera dos veces, con dos temblores distintos. Aquí cada anillo se parte en ARCOS (de un nudo
al siguiente: donde se tocan tres unidades o donde la frontera deja de ser compartida), cada arco se suaviza UNA vez
(Douglas–Peucker + densificar + Chaikin con los extremos fijos) y los anillos se rearman con esos mismos arcos: los vecinos
siguen encajando punto por punto y cada línea se dibuja una sola vez.

Entrada: anillos ya proyectados ([(x, y), …], sin repetir el primero) por unidad. Puro, stdlib.
"""
import math


def _dp(pts, eps):
    """Douglas–Peucker de una polilínea abierta (conserva los extremos)."""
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
        L = dx * dx + dy * dy or 1e-12
        m, k = -1.0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L))
            d = math.hypot(px - ax - t * dx, py - ay - t * dy)
            if d > m:
                m, k = d, i
        if m > eps and k > 0:
            keep[k] = True
            pila.append((a, k))
            pila.append((k, b))
    return [p for p, s in zip(pts, keep) if s]


def _densificar(pts, maximo):
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / maximo)))
        for j in range(1, n + 1):
            out.append((a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n))
    return out


def _chaikin(pts, vueltas=2, cerrado=False):
    """Chaikin: corta cada esquina un cuarto del tramo. Abierto: los extremos quedan fijos (los nudos no se mueven)."""
    for _ in range(vueltas):
        if len(pts) < 3:
            return pts
        z = []
        n = len(pts)
        for i in range(n if cerrado else n - 1):
            a, b = pts[i], pts[(i + 1) % n]
            z.append((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]))
            z.append((0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))
        if not cerrado:
            z[0], z[-1] = pts[0], pts[-1]
        pts = z
    return pts


def suavizar(pts, eps, cerrado=False):
    """La misma receta que `anilloSuave` de mapadato.js, por arco: DP a `eps`, tramos de ≤ 4·eps (un lado largo y recto no
    pierde su esquina) y dos pasadas de Chaikin."""
    if cerrado:
        if len(pts) < 4:
            return list(pts)
        h = len(pts) // 2
        a = _dp(pts[:h + 1], eps)
        b = _dp(pts[h:] + [pts[0]], eps)
        base = a[:-1] + b[:-1]
        if len(base) < 4:
            base = list(pts)
        q = _chaikin(_densificar(base + [base[0]], 4 * eps)[:-1], 2, cerrado=True)
        # lo que Chaikin dejó casi en línea recta sobra (el mapa pesa menos y la curva no cambia: 30 m a 0.45 km)
        h = len(q) // 2
        return _dp(q[:h + 1], eps * 0.07)[:-1] + _dp(q[h:] + [q[0]], eps * 0.07)[:-1]
    if len(pts) < 3:
        return list(pts)
    q = _densificar(_dp(pts, eps), 4 * eps)
    return _dp(_chaikin(q, 2, cerrado=False), eps * 0.07)


def arcos(unidades, eps, glitch=8):
    """unidades: [[anillo, …], …] con anillo = [(x, y), …] sin repetir el primero.
    → (anillos_suaves, lista_de_arcos). anillos_suaves tiene la misma forma que `unidades`; cada arco es
    {"pts": [(x, y), …], "lados": [i] o [i, j]} (índices de unidad), suavizado una sola vez.

    Un tramo entre dos puntos que ambos vecinos comparten puede venir con vértices distintos en cada lado (uno trae un
    punto intermedio que el otro no): ese tramo se toma como compartido (hasta `glitch` vértices) y los dos lados usan la
    misma versión, la del primero que lo encuentra."""
    # el mismo vértice puede llegar con una diferencia de 1e-13 en un lado y no en el otro (la proyección de dos
    # lon/lat que difieren en el último decimal): se juntan a la micra y se quitan los repetidos seguidos
    limpias = []
    for anillos in unidades:
        ls = []
        for an in anillos:
            r = []
            for p in an:
                q = (round(p[0], 6), round(p[1], 6))
                if not r or r[-1] != q:
                    r.append(q)
            while len(r) > 1 and r[0] == r[-1]:
                r.pop()
            ls.append(r)
        limpias.append(ls)
    unidades = limpias
    duenos = {}
    for i, anillos in enumerate(unidades):
        for an in anillos:
            for p in an:
                duenos.setdefault(p, set()).add(i)
    # posición de cada punto en cada anillo, para ver si dos puntos están cerca en el anillo del vecino
    donde = {}
    for i, anillos in enumerate(unidades):
        for r, an in enumerate(anillos):
            for k, p in enumerate(an):
                donde.setdefault((p, i), (r, k))

    def cerca(j, a, b):
        if (a, j) not in donde or (b, j) not in donde:
            return False
        ra, ka = donde[(a, j)]
        rb, kb = donde[(b, j)]
        if ra != rb:
            return False
        n = len(unidades[j][ra])
        d = abs(ka - kb)
        return min(d, n - d) <= glitch + 1

    hechos = {}
    lista = []
    nuevos = []
    for i, anillos in enumerate(unidades):
        suaves = []
        for an in anillos:
            n = len(an)
            if n < 3:
                suaves.append(list(an))
                continue
            lbl = [frozenset(duenos[p]) for p in an]
            # tramos sueltos: una corrida corta de puntos solo míos entre dos que comparto con j (y que en j están juntos)
            k = 0
            while k < n:
                if lbl[k] == {i}:
                    e = k
                    while e - k < n and lbl[e % n] == {i}:
                        e += 1
                    largo = e - k
                    if largo <= glitch:
                        a, b = an[(k - 1) % n], an[e % n]
                        comun = (lbl[(k - 1) % n] & lbl[e % n]) - {i}
                        for j in sorted(comun):
                            if cerca(j, a, b):
                                for q in range(k, e):
                                    lbl[q % n] = frozenset({i, j})
                                break
                    k = e
                else:
                    k += 1
            seg = [lbl[k] & lbl[(k + 1) % n] or frozenset({i}) for k in range(n)]
            nudo = [len(lbl[k]) >= 3 or seg[k - 1] != seg[k] for k in range(n)]
            if not any(nudo):
                k0 = min(range(n), key=lambda q: an[q])
                rot = an[k0:] + an[:k0]
                clave = ("c", seg[0], rot[0])
                if clave not in hechos:
                    hechos[clave] = len(lista)
                    lista.append({"pts": suavizar(rot, eps, cerrado=True), "lados": sorted(seg[0]), "cerrado": True, "_ini": rot[0], "_seg": rot[1]})
                A = lista[hechos[clave]]
                misma = A["_seg"] == rot[1] or A["_seg"] not in set(rot[-3:])
                suaves.append(list(A["pts"] if misma else [A["pts"][0]] + A["pts"][1:][::-1]))
                continue
            k0 = nudo.index(True)
            orden = an[k0:] + an[:k0]
            sg = seg[k0:] + seg[:k0]
            nn = nudo[k0:] + nudo[:k0]
            anillo = []
            k = 0
            while k < n:
                j = k + 1
                while j < n and not nn[j]:
                    j += 1
                tramo = orden[k:j + 1] if j < n else orden[k:] + orden[:1]
                lados = sg[k]
                ini, fin = tramo[0], tramo[-1]
                # dos arcos con los mismos lados y extremos (raro): los separa un punto del medio redondeado
                mid = tramo[len(tramo) // 2]
                clave = ("a", lados, frozenset((ini, fin)), len(lados) == 1 and mid)
                if clave not in hechos:
                    hechos[clave] = len(lista)
                    lista.append({"pts": suavizar(tramo, eps), "lados": sorted(lados), "cerrado": False, "_ini": ini})
                A = lista[hechos[clave]]
                pts = A["pts"] if A["_ini"] == ini else A["pts"][::-1]
                anillo.extend(pts[:-1])
                k = j
            suaves.append(anillo)
        nuevos.append(suaves)
    for a in lista:
        a.pop("_ini", None)
        a.pop("_seg", None)
    return nuevos, lista


def area(an):
    s = 0.0
    for k in range(len(an)):
        x0, y0 = an[k]
        x1, y1 = an[(k + 1) % len(an)]
        s += x0 * y1 - x1 * y0
    return abs(s) / 2
