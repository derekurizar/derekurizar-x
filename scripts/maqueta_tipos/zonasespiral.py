"""Pieza «zonasespiral»: la Ciudad de Guatemala ENTERA (el municipio) vista de 1.5 a 9 km, con sus 22 zonas (de la 1 a la 19,
21, 24 y 25) como láminas teñidas con borde de tinta que se encienden por número, el límite del municipio en una línea más
gruesa y una espiral idealizada que nace en la zona 1 y se dibuja hacia afuera contra las agujas del reloj, con una flecha
en la punta. Dos vestidos del mismo lugar: `hoy` (vías principales de OSM, techos bajos genéricos y carros en las vías
primarias; fuera del límite la mancha de calles sigue, apagada) y `lamina` (el plano: sin edificios, relieve claro, solo
límites y espiral). Ningún número ni texto en el 3D.

DE DÓNDE SALE CADA COSA (todo local, sin red):
- los LÍMITES DE LAS ZONAS: `limites` = la ruta (desde la raíz) de un archivo con los polígonos reales: la respuesta de
  Overpass con geometría (`relation["boundary"="administrative"]["admin_level"="8"](área del municipio); out geom;`, los
  «Zona N»; si trae la relación admin_level 6 «Guatemala», también el límite del municipio) o un GeoJSON con
  `properties.name` «Zona N». Con `limites: "centros"` (sin archivo) las zonas son una APROXIMACIÓN por cercanía a los
  centros de las relaciones de OSM (las celdas de Voronoi recortadas al municipio; la 19, isla al poniente, un disco de
  ≈ 0.9 km): NO son los límites reales y el resolver lo avisa;
- el LÍMITE DEL MUNICIPIO: geoBoundaries ADM2 (design/sets3d/guatemala/divisiones.json, «GT01-guatemala»), salvo que el
  archivo de `limites` traiga la relación del municipio;
- las VÍAS (vestido hoy): design/vias/capital.json (OSM: trunk, primary, secondary, tertiary; 26 × 34 km) y la calzada
  Raúl Aguilar Batres de su arteria «aguilar-batres»;
- el SUELO fuera del set del mundo: el relieve de Mapzen de los sets (el del mundo manda; luego los otros sets de ciudad a
  ≈ 15 m; donde ninguno llega, el del país a ≈ 720 m), con la misma base y exageración que el mundo. Se publica como
  `_alturas` (una malla) para que la cámara, las marcas y los carros pisen el mismo suelo que la pieza dibuja.

LOS VECINOS (2026-12-05, opcional: sin `vecinos` la pieza es la de siempre): `vecinos` = municipios de al lado (mixco,
villa-nueva, san-miguel-petapa, santa-catarina-pinula, chinautla, villa-canales) cuyos polígonos (geoBoundaries ADM2,
design/sets3d/guatemala/divisiones.json) agrandan la caja del suelo propio (hasta VENTANA) y parten lo de fuera del
límite: las vías y los techos de cada vecino van apagados como el resto de lo de fuera hasta que la fase «vecinos» (0–1)
los enciende en el orden de la lista, cada uno de golpe y con su borde fino de tinta; `vecinos_encendidos` empiezan
encendidos. Con vecinos, los buses también van por la Calzada Roosevelt (arteria «roosevelt»).
En la LÁMINA (2026-12-06) cada vecino se lee APARTE de la capital: conserva su tono (sin el velo que lo iguala a lo de
adentro), lleva sus vías de OSM (troncal a terciaria) en tinta fina (`vias_vecinos`) y su borde sin el tramo que corre a
menos de LIMITE_COMUN m del límite de la capital (`bordes_l`: lo dibuja la línea gruesa); apagado, borde y calles a medias.
Así la 19 se lee como una isla rodeada de las calles de Mixco. La isla nunca entra en el velo ni en el destello de un vecino.

Publica `_lugares` («<id>.zona-N» = un punto ADENTRO del polígono de cada zona dibujada: el centro OSM si cae adentro, si no
el más alejado del borde; y si ese punto queda fuera de la caja del set, el más adentro de la parte de la zona que sí cae en
ella, a ≥ 150 m de su filo, para que una marca nombre la zona cuando se enciende (2026-12-06); «<id>.numero-N» = dónde va
el número de la zona en la toma de la lámina entera a 6–9 km: bien adentro de su parte en la caja y lo más cerca posible
del centro de lo que la lámina enseña ahí, para que quepan más números en el cuadro; la zona que no tiene parte en la
caja, en su propio punto de adentro, el mismo de «<id>.zona-N» (2026-12-06: la 19 en su isla, la 17, 18, 21, 24 y 25 en
lo suyo); «<id>.centro» = la zona 1, «<id>.limite» = donde la
calzada cruza el límite al sur, «<id>.espiral-fin», «<id>.mixco» y «<id>.villa-nueva» = las cabeceras (Nominatim/OSM,
aproximadas), «<id>.el-mezquital», «<id>.cruce-roosevelt» y «<id>.cruce-aguilar-batres» = donde esas calzadas cruzan el
límite del municipio, y «<id>.municipio-<vecino>» = un punto adentro de cada vecino), `_caminos` («<id>.calzada», del sur
al norte, «<id>.espiral» y, con vecinos, «<id>.roosevelt», de El Trébol a Mixco), `_alturas` y `_cosas`. OJO: la pieza
ENTREGA en `_lugares` todos esos lugares (también los de fuera de la caja del set, que caen dentro de su suelo propio:
`caja` de la pieza y su malla de `_alturas`), pero el núcleo solo publica los que caen dentro de la caja del SET del mundo
(maqueta3d.publicar_lugares, S.dentro): con el set capital, los de Mixco y Villa Nueva y las zonas que no tocan la caja
(17, 18, 19, 21, 24 y 25; el resolver lo avisa) quedan fuera hasta que el núcleo deje publicar dentro del suelo propio de
una pieza; ese día «<id>.zona-19» y «<id>.numero-19» ya están aquí, en la isla. Lee las fases «encender»
(enciende en orden numérico las zonas visibles que no están en `encendidas`), «espiral» (0–1: cuánto se ha dibujado) y
«vecinos». `resaltar` con `elemento: "<id>.zona-N"` aviva esa zona; con «<id>.limite» (o un cruce), la línea gruesa del
límite; con «<id>.calzada» (un punto de la Aguilar Batres dentro de la caja del set), la calzada entera; con
«<id>.municipio-<vecino>» (o cualquier lugar adentro de un vecino), ese municipio. Lo que queda fuera de la caja del set no
se puede nombrar como lugar (el núcleo no lo publica): para avivarlo van las fases-pulso (0 → 1) «zona-N», «calzada»,
«limite» y «municipio-<vecino>».

EL SUELO PROPIO (2026-12-05): dentro de la caja del set (y una celda alrededor) su relieve nunca queda por debajo del
suelo del mundo, y el módulo lo dibuja en UNA sola malla cuyas líneas son las del suelo del mundo dentro de la caja y las
de la pieza fuera: el borde del set (que se funde con el agua del exterior) ya no asoma ni deja una costura de tinta."""
import json
import math
import os

import maqueta_escena as ME
from maqueta_tipos import _relieve as RL

# los centros de las 22 relaciones admin_level 8 de OSM (Overpass, `out center`, 2026-12-05): [lon, lat]
CENTROS = {
    1: (-90.5074969, 14.6355333), 2: (-90.5070321, 14.6658418), 3: (-90.5276362, 14.6365646), 4: (-90.5181134, 14.6197434),
    5: (-90.5003870, 14.6300137), 6: (-90.4910774, 14.6652054), 7: (-90.5448894, 14.6457391), 8: (-90.5276549, 14.6141609),
    9: (-90.5213643, 14.6052027), 10: (-90.5017838, 14.5951139), 11: (-90.5582817, 14.6019647), 12: (-90.5462820, 14.5843069),
    13: (-90.5294369, 14.5787817), 14: (-90.5076481, 14.5778285), 15: (-90.4878500, 14.5991555), 16: (-90.4709812, 14.6124678),
    17: (-90.4553902, 14.6408004), 18: (-90.4396535, 14.6806627), 19: (-90.5785865, 14.6564271), 21: (-90.5437816, 14.5486955),
    24: (-90.4351157, 14.6180033), 25: (-90.4094800, 14.6464960),
}
NUMEROS = tuple(sorted(CENTROS))
ISLA = 19                       # la zona 19: isla de la capital dentro de Mixco (al poniente), fuera del anillo del municipio
CLASES = ("trunk", "primary", "secondary", "tertiary")
MARGEN = 2500.0                 # m alrededor del municipio
DENSIDAD_URBANA = 0.126          # m de vía (troncal a terciaria, ponderada) por m² en la ventana de 5 × 5 nodos que ya es «ciudad llena»
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# los municipios vecinos que la pieza sabe dibujar: id → (id en design/sets3d/guatemala/divisiones.json, nombre)
VECINOS = {
    "mixco": ("GT01-mixco", "Mixco"), "villa-nueva": ("GT01-villa-nueva", "Villa Nueva"),
    "san-miguel-petapa": ("GT01-petapa", "San Miguel Petapa"), "santa-catarina-pinula": ("GT01-santa-catarina-pinula", "Santa Catarina Pinula"),
    "chinautla": ("GT01-chinautla", "Chinautla"), "villa-canales": ("GT01-villa-canales", "Villa Canales"),
}
# lugares fijos que publica (Nominatim/OSM, aproximados): [lon, lat], nombre
FIJOS = {"mixco": ((-90.6062, 14.6307), "Mixco"), "villa-nueva": ((-90.5963, 14.5309), "Villa Nueva"),
         "el-mezquital": ((-90.5664, 14.549), "El Mezquital")}
VENTANA = (-90.71, 14.44, -90.34, 14.775)   # lon0, lat0, lon1, lat1: hasta dónde llega el suelo con vecinos (Chinautla y Villa Canales se recortan)
MARGEN_V = 4000.0               # m alrededor de los vecinos
ELEM_LIMITE, ELEM_VECINO = 900, 1000   # índices de `elemento` que no son zonas: la línea del límite y cada vecino (1000 + i)
ELEM_CALZADA = 950                     # y la calzada Aguilar Batres (su halo y su línea en el acento)
# (2026-12-06) el ancla de «<id>.zona-N» cuando el punto de adentro de la zona cae fuera de la caja del set: la parte de la
# zona que sí cae en la caja, encogida MARGEN_ANCLA m (la marca no queda en el filo), si mide al menos AREA_ANCLA m²
MARGEN_ANCLA = 150.0
AREA_ANCLA = 40000.0
# y «<id>.numero-N»: dónde va el número en la toma de la lámina entera (6–9 km): de los puntos de esa parte a ≥ FONDO_NUMERO
# de su hondura máxima, el más cerca del centro de lo que la lámina enseña en la caja; así caben más números en el cuadro
FONDO_NUMERO = 0.5
# (2026-12-06, lámina) el borde de un vecino a menos de esto del límite de la capital no se dibuja: lo dibuja el límite
LIMITE_COMUN = 220.0
_CACHE = {}


# ---------- geometría plana ----------
def _area(P):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) / 2


def _dentro(x, y, P):
    c = False
    for (ax, ay), (bx, by) in zip(P, P[1:] + P[:1]):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / ((by - ay) or 1e-12) + ax:
            c = not c
    return c


def _dp(P, tol):
    """Douglas-Peucker de un anillo abierto (sin repetir el primero)."""
    if len(P) < 8:
        return P

    def rec(a, b):
        (x1, y1), (x2, y2) = P[a], P[b]
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy) or 1e-9
        im, dm = -1, 0.0
        for i in range(a + 1, b):
            d = abs(dy * (P[i][0] - x1) - dx * (P[i][1] - y1)) / L
            if d > dm:
                im, dm = i, d
        if dm <= tol:
            return [a]
        return rec(a, im) + rec(im, b)
    m = len(P) // 2
    idx = rec(0, m) + rec(m, len(P) - 1) + [len(P) - 1]
    Q = [P[i] for i in sorted(set(idx))]
    return Q if len(Q) >= 3 else P


def _semiplano(P, nx, ny, c):
    """Sutherland-Hodgman: lo de P con nx·x + ny·y ≤ c."""
    out = []
    n = len(P)
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        da, db = nx * a[0] + ny * a[1] - c, nx * b[0] + ny * b[1] - c
        if da <= 0:
            out.append(a)
        if (da < 0) != (db < 0) and da != db:
            u = da / (da - db)
            out.append((a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u))
    return out


def _disco(cx, cy, r, n=14):
    return [(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def _en_caja(P, x0, y0, x1, y1):
    """El polígono recortado a la caja (Sutherland-Hodgman contra sus cuatro lados)."""
    for nx, ny, c in ((-1, 0, -x0), (1, 0, x1), (0, -1, -y0), (0, 1, y1)):
        if len(P) < 3:
            return []
        P = _semiplano(P, nx, ny, c)
    return P if len(P) >= 3 else []


def _bordes(P, x0, y0, x1, y1):
    """El contorno de un polígono ya recortado a la caja SIN los tramos que corren sobre los lados de la caja (el recorte
    no es un límite): una lista de polilíneas abiertas."""
    sobre = lambda a, b: any(abs(a[k] - v) < 0.5 and abs(b[k] - v) < 0.5 for k, v in ((0, x0), (0, x1), (1, y0), (1, y1)))
    n = len(P)
    malos = [sobre(P[i], P[(i + 1) % n]) for i in range(n)]
    if not any(malos):
        return [list(P) + [P[0]]]
    k0 = malos.index(True)
    out, cur = [], []
    for d in range(1, n + 1):
        i = (k0 + d) % n
        if malos[i]:
            if len(cur) >= 2:
                out.append(cur)
            cur = []
        else:
            if not cur:
                cur = [P[i]]
            cur.append(P[(i + 1) % n])
    if len(cur) >= 2:
        out.append(cur)
    return out


def _adentro(P, pref=None):
    """Un punto bien adentro del polígono: `pref` si cae adentro; si no, el de una rejilla de 24 × 24 más lejos del borde."""
    if pref and _dentro(pref[0], pref[1], P):
        return pref
    xs, ys = [q[0] for q in P], [q[1] for q in P]
    mejor, dm = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2), -1.0
    for j in range(24):
        for i in range(24):
            x, y = min(xs) + (i + 0.5) / 24 * (max(xs) - min(xs)), min(ys) + (j + 0.5) / 24 * (max(ys) - min(ys))
            if not _dentro(x, y, P):
                continue
            d = min(_dist_seg(x, y, a, b) for a, b in zip(P, P[1:] + P[:1]))
            if d > dm:
                mejor, dm = (x, y), d
    return mejor


def _hondo(P, n=24):
    """El punto de una rejilla n × n sobre la caja de P más lejos de su borde; None si ninguno cae adentro."""
    xs, ys = [q[0] for q in P], [q[1] for q in P]
    mejor, dm = None, -1.0
    for j in range(n):
        for i in range(n):
            x, y = min(xs) + (i + 0.5) / n * (max(xs) - min(xs)), min(ys) + (j + 0.5) / n * (max(ys) - min(ys))
            if not _dentro(x, y, P):
                continue
            d = min(_dist_seg(x, y, a, b) for a, b in zip(P, P[1:] + P[:1]))
            if d > dm:
                mejor, dm = (x, y), d
    return mejor


def _ancla(c, polis, S):
    """Dónde va el lugar «<id>.zona-N» (2026-12-06): un punto ADENTRO de la zona (el centro de OSM si cae en su polígono; si
    no, el más alejado de su borde) y, si ese punto cae fuera de la caja del set (el núcleo no publica lugares fuera de ella:
    una marca no podría nombrarla), el más adentro de la parte de la zona que sí cae en la caja, encogida MARGEN_ANCLA, si
    mide ≥ AREA_ANCLA. Devuelve ((x, y), publicable). Una zona del todo fuera de la caja devuelve su punto de adentro y False."""
    if not polis:
        return c, S.dentro(c[0], c[1])
    P = next((P for P in polis if _dentro(c[0], c[1], P)), None) or max(polis, key=lambda P: abs(_area(P)))
    q = _adentro(P, c)
    if not _dentro(q[0], q[1], P):
        q = _hondo(P, 48) or q
    if S.dentro(q[0], q[1]):
        return q, True
    trozos = _en_set(polis, S)
    if trozos:
        r = _hondo(trozos[0]) or _hondo(trozos[0], 64)
        if r:
            return r, True
    return q, False


def _en_set(polis, S):
    """Las partes de la zona que caen en la caja del set encogida MARGEN_ANCLA y miden ≥ AREA_ANCLA (la mayor primero)."""
    m = MARGEN_ANCLA
    tro = [Q for Q in (_en_caja(list(P), S.x0 + m, S.y0 + m, S.x1 - m, S.y1 - m) for P in polis) if Q and abs(_area(Q)) >= AREA_ANCLA]
    return sorted(tro, key=lambda Q: -abs(_area(Q)))


def _centroide(P):
    """(cx, cy, área) de un polígono; None si no tiene área."""
    a = cx = cy = 0.0
    for (ax, ay), (bx, by) in zip(P, P[1:] + P[:1]):
        c = ax * by - bx * ay
        a, cx, cy = a + c, cx + (ax + bx) * c, cy + (ay + by) * c
    return (cx / (3 * a), cy / (3 * a), abs(a) / 2) if abs(a) > 1e-6 else None


def _ancla_numero(Q, T, n=28):
    """«<id>.numero-N»: de los puntos de una rejilla n × n dentro de Q a ≥ FONDO_NUMERO de la hondura máxima (bien adentro de
    la zona y lejos del filo de la caja), el más cerca de T. None si ninguno cae adentro."""
    xs, ys = [q[0] for q in Q], [q[1] for q in Q]
    lados = list(zip(Q, Q[1:] + Q[:1]))
    pts = []
    for j in range(n):
        for i in range(n):
            x, y = min(xs) + (i + 0.5) / n * (max(xs) - min(xs)), min(ys) + (j + 0.5) / n * (max(ys) - min(ys))
            if _dentro(x, y, Q):
                pts.append((x, y, min(_dist_seg(x, y, a, b) for a, b in lados)))
    if not pts:
        return None
    dmax = max(q[2] for q in pts)
    return min((q for q in pts if q[2] >= FONDO_NUMERO * dmax), key=lambda q: math.hypot(q[0] - T[0], q[1] - T[1]))[:2]


def _dist_seg(x, y, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L2 = dx * dx + dy * dy or 1e-9
    u = min(1.0, max(0.0, ((x - a[0]) * dx + (y - a[1]) * dy) / L2))
    return math.hypot(x - a[0] - u * dx, y - a[1] - u * dy)


def _lejos_del_limite(lineas, muni, d=LIMITE_COMUN, paso=50.0):
    """(2026-12-06, lámina) Las polilíneas del borde de un vecino SIN los tramos que corren sobre el límite de la capital (a
    menos de `d` m de él, o adentro): ese tramo ya lo dibuja la línea gruesa del límite, y dos líneas casi paralelas (la de
    geoBoundaries y la del límite) se leen como una costura doble."""
    x0, y0 = min(q[0] for q in muni) - d, min(q[1] for q in muni) - d
    x1, y1 = max(q[0] for q in muni) + d, max(q[1] for q in muni) + d
    segs = list(zip(muni, muni[1:] + muni[:1]))

    def comun(q):
        if not (x0 <= q[0] <= x1 and y0 <= q[1] <= y1):
            return False
        return _dentro(q[0], q[1], muni) or any(_dist_seg(q[0], q[1], a, b) <= d for a, b in segs)
    out = []
    for L in lineas:
        cur = []
        for j in range(len(L) - 1):
            a, b = L[j], L[j + 1]
            n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / paso))
            for k in range(n + (1 if j == len(L) - 2 else 0)):
                q = (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)
                if comun(q):
                    if len(cur) >= 2:
                        out.append(cur)
                    cur = []
                else:
                    cur.append(q)
        if len(cur) >= 2:
            out.append(cur)
    return [_dp_abierta(L, 4.0) for L in out]


def _dp_abierta(L, tol):
    """Douglas-Peucker de una polilínea abierta (conserva las puntas)."""
    if len(L) < 3:
        return L
    keep = [0, len(L) - 1]
    pila = [(0, len(L) - 1)]
    while pila:
        a, b = pila.pop()
        im, dm = -1, 0.0
        for i in range(a + 1, b):
            dd = _dist_seg(L[i][0], L[i][1], L[a], L[b])
            if dd > dm:
                im, dm = i, dd
        if dm > tol:
            keep.append(im)
            pila += [(a, im), (im, b)]
    return [L[i] for i in sorted(set(keep))]


def _cruce(a, b, dentro):
    """Dónde cruza el límite el tramo a → b (uno adentro y otro afuera): bisección contra `dentro`."""
    da = dentro(a)
    for _ in range(24):
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if dentro(m) == da:
            a = m
        else:
            b = m
    return ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)


# ---------- lectura de los límites ----------
def _cosido(trozos):
    """Une vías (listas de [lon, lat]) en anillos cerrados."""
    resto = [list(t) for t in trozos if len(t) >= 2]
    anillos = []
    cerca = lambda p, q: abs(p[0] - q[0]) < 1e-7 and abs(p[1] - q[1]) < 1e-7
    while resto:
        a = resto.pop(0)
        cambio = True
        while not cerca(a[0], a[-1]) and cambio:
            cambio = False
            for i, t in enumerate(resto):
                if cerca(a[-1], t[0]):
                    a += t[1:]
                elif cerca(a[-1], t[-1]):
                    a += t[::-1][1:]
                elif cerca(a[0], t[-1]):
                    a = t[:-1] + a
                elif cerca(a[0], t[0]):
                    a = t[::-1][:-1] + a
                else:
                    continue
                resto.pop(i)
                cambio = True
                break
        if len(a) >= 4:
            anillos.append(a[:-1] if cerca(a[0], a[-1]) else a)
    return anillos


def _numero(nombre):
    s = str(nombre or "").strip().lower()
    if not s.startswith("zona "):
        return None
    try:
        return int(s[5:].strip())
    except ValueError:
        return None


def _leer_limites(ruta, que, Falla):
    """→ ({número: [anillo [[lon, lat]…], …]}, anillo del municipio o None) de un Overpass `out geom` o un GeoJSON."""
    abs_ = ruta if os.path.isabs(ruta) else os.path.join(RAIZ, ruta)
    if not os.path.exists(abs_):
        raise Falla("M3D2", "%s: `limites` «%s» no existe (la respuesta de Overpass con `out geom` de las relaciones admin_level 8, "
                            "o un GeoJSON; o «centros» para la aproximación)" % (que, ruta))
    with open(abs_, encoding="utf-8") as f:
        d = json.load(f)
    zonas, muni = {}, None
    if isinstance(d, dict) and d.get("type") == "FeatureCollection":
        for ft in d.get("features") or []:
            pr, g = ft.get("properties") or {}, ft.get("geometry") or {}
            polys = [g["coordinates"]] if g.get("type") == "Polygon" else g.get("coordinates") or [] if g.get("type") == "MultiPolygon" else []
            anillos = [[(q[0], q[1]) for q in poly[0][:-1]] for poly in polys if poly and len(poly[0]) >= 4]
            n = _numero(pr.get("name"))
            if n in CENTROS and anillos:
                zonas.setdefault(n, []).extend(anillos)
            elif str(pr.get("admin_level")) == "6" and pr.get("name") == "Guatemala" and anillos:
                muni = max(anillos, key=lambda a: abs(_area(a)))
    else:
        for e in (d.get("elements") if isinstance(d, dict) else None) or []:
            if e.get("type") != "relation":
                continue
            tg = e.get("tags") or {}
            trozos = [[(g["lon"], g["lat"]) for g in m.get("geometry") or []] for m in e.get("members") or []
                      if m.get("type") == "way" and m.get("role", "outer") in ("outer", "")]
            anillos = _cosido(trozos)
            n = _numero(tg.get("name"))
            if tg.get("admin_level") == "8" and n in CENTROS and anillos:
                zonas.setdefault(n, []).extend(anillos)
            elif tg.get("admin_level") == "6" and tg.get("name") == "Guatemala" and anillos:
                muni = max(anillos, key=lambda a: abs(_area(a)))
    if not zonas:
        raise Falla("M3D2", "%s: `limites` «%s» no trae ninguna «Zona N» con geometría (Overpass: `out geom;` de las relaciones "
                            "admin_level 8; o un GeoJSON con properties.name)" % (que, ruta))
    return zonas, muni


# ---------- relieve ----------
class _Rel:
    """Un relieve de set (relieve.png) muestreado por lon, lat (m sobre el mar, bilineal)."""

    def __init__(self, m3, sid):
        d = os.path.join(m3.SETS, sid)
        R = m3.cargar_json(os.path.join(d, "relieve.json"))
        self.c, self.W, self.H, self.des = R["caja"], R["ancho"], R["alto"], R["desfase_m"]
        self.filas = m3.SET3D.png_leer(os.path.join(d, R["archivo"]))[2]
        P = R["proyeccion"]
        self.mlon = P.get("m_lon") or P["km_lon"] * 1000.0
        self.mlat = P.get("m_lat") or P["km_lat"] * 1000.0

    def dentro_m(self, lon, lat):
        """Cuántos metros adentro de su caja está el punto (negativo: afuera)."""
        c = self.c
        return min((lon - c["lon_min"]) * self.mlon, (c["lon_max"] - lon) * self.mlon, (lat - c["lat_min"]) * self.mlat, (c["lat_max"] - lat) * self.mlat)

    def h(self, lon, lat):
        c = self.c
        fi = min(max((lon - c["lon_min"]) / (c["lon_max"] - c["lon_min"]) * self.W - 0.5, 0), self.W - 1.001)
        fj = min(max((c["lat_max"] - lat) / (c["lat_max"] - c["lat_min"]) * self.H - 0.5, 0), self.H - 1.001)
        i, j = int(fi), int(fj)
        u, v = fi - i, fj - j
        a, b = self.filas[j], self.filas[j + 1]
        hh = lambda f, k: f[3 * k] * 256 + f[3 * k + 1] - self.des
        return (hh(a, i) * (1 - u) + hh(a, i + 1) * u) * (1 - v) + (hh(b, i) * (1 - u) + hh(b, i + 1) * u) * v


def _rel(m3, sid):
    k = ("rel", sid)
    if k not in _CACHE:
        _CACHE[k] = _Rel(m3, sid)
    return _CACHE[k]


def _sets_ciudad(m3):
    out = []
    for sid in sorted(os.listdir(m3.SETS)):
        f = os.path.join(m3.SETS, sid, "fuente.json")
        if os.path.exists(f) and os.path.exists(os.path.join(m3.SETS, sid, "relieve.json")):
            try:
                if m3.cargar_json(f).get("escala") == "ciudad":
                    out.append(sid)
            except Exception:
                continue
    return out


def _suave(a, b, x):
    t = min(1.0, max(0.0, (x - a) / ((b - a) or 1e-9)))
    return t * t * (3 - 2 * t)


# ---------- vías ----------
def _vias(m3):
    k = "vias"
    if k not in _CACHE:
        with open(os.path.join(RAIZ, "design", "vias", "capital.json"), encoding="utf-8") as f:
            _CACHE[k] = json.load(f)
    return _CACHE[k]


def _trazos_svg(dd):
    out, cur = [], None
    tok = dd.replace("M", " M ").replace("L", " L ").split()
    i = 0
    while i < len(tok):
        t = tok[i]
        if t in ("M", "L"):
            x, y = float(tok[i + 1]), float(tok[i + 2])
            if t == "M":
                cur = [(x, y)]
                out.append(cur)
            else:
                cur.append((x, y))
            i += 3
        else:
            i += 1
    return [c for c in out if len(c) >= 2]


def resolver(p, X, que):
    S, Falla = X.S, X.m3.Falla
    if getattr(S, "escala", "") != "ciudad" or not hasattr(S, "punto"):
        raise Falla("M3D2", "%s: zonasespiral es la Ciudad de Guatemala real: va en un mundo de escala ciudad (set capital)" % que)
    xy = lambda lon, lat: tuple(S.punto(lon, lat))
    vestido = p.get("vestido", "hoy")

    # --- zonas visibles y encendidas
    def numeros(lista, nombre):
        if lista in (None, "todas") or lista == ["todas"]:
            return list(NUMEROS)
        out = []
        for v in lista:
            try:
                n = int(str(v).strip())
            except ValueError:
                raise Falla("M3D2", "%s: `%s` lleva números de zona («1», «14», «21»…), no «%s»" % (que, nombre, v))
            if n not in CENTROS:
                raise Falla("M3D2", "%s: `%s`: la zona %s no existe hoy (hay %s; la 20, la 22 y la 23 no se dibujan)"
                            % (que, nombre, v, ", ".join(str(k) for k in NUMEROS)))
            if n not in out:
                out.append(n)
        return sorted(out)
    vis = numeros(p.get("zonas"), "zonas")
    enc = numeros(p.get("encendidas") or [], "encendidas") if p.get("encendidas") else []
    fuera = [n for n in enc if n not in vis]
    if fuera:
        raise Falla("M3D2", "%s: `encendidas` trae zonas que no están en `zonas` (%s)" % (que, ", ".join(map(str, fuera))))

    # --- los municipios vecinos (opcional): en el orden de la lista (el de la fase «vecinos»)
    def vecinos_de(lista, nombre):
        out = []
        for v in lista or []:
            k = str(v).strip().lower()
            if k not in VECINOS:
                raise Falla("M3D2", "%s: `%s`: «%s» no es un vecino que la pieza sepa dibujar (%s)" % (que, nombre, v, ", ".join(VECINOS)))
            if k not in out:
                out.append(k)
        return out
    vec = vecinos_de(p.get("vecinos"), "vecinos")
    vec_enc = vecinos_de(p.get("vecinos_encendidos"), "vecinos_encendidos")
    fuera = [v for v in vec_enc if v not in vec]
    if fuera:
        raise Falla("M3D2", "%s: `vecinos_encendidos` trae municipios que no están en `vecinos` (%s)" % (que, ", ".join(fuera)))

    # --- el municipio y los polígonos de las zonas
    lim = p.get("limites", "centros")
    muni_geo = None
    if lim and lim != "centros":
        zonas_geo, muni_geo = _leer_limites(lim, que, Falla)
        aprox = False
        faltan = [n for n in vis if n not in zonas_geo]
        if faltan:
            raise Falla("M3D2", "%s: `limites` «%s» no trae la geometría de la zona %s" % (que, lim, ", ".join(map(str, faltan))))
    else:
        zonas_geo, aprox = None, True
    D = X.m3.cargar_json(os.path.join(X.m3.SETS, "guatemala", "divisiones.json")) if (muni_geo is None or vec) else None
    if muni_geo is None:
        m = next((q for q in D["municipios"] if q["id"] == "GT01-guatemala"), None)
        if not m:
            raise Falla("M3D2", "%s: falta el municipio GT01-guatemala en design/sets3d/guatemala/divisiones.json" % que)
        muni_geo = max(m["anillos"], key=len)
        fuente_muni = "geoBoundaries"
    else:
        fuente_muni = "OSM"
    muni = [xy(q[0], q[1]) for q in muni_geo]
    if _area(muni) < 0:
        muni.reverse()
    centros = {n: xy(*CENTROS[n]) for n in NUMEROS}
    polis = {}
    if aprox:
        base = [n for n in NUMEROS if n != ISLA]
        for n in base:
            P = list(muni)
            ci = centros[n]
            for k in base:
                if k == n:
                    continue
                cj = centros[k]
                nx, ny = cj[0] - ci[0], cj[1] - ci[1]
                c = nx * (ci[0] + cj[0]) / 2 + ny * (ci[1] + cj[1]) / 2
                P = _semiplano(P, nx, ny, c)
                if len(P) < 3:
                    break
            if len(P) >= 3:
                polis[n] = [P]
        polis[ISLA] = [_disco(centros[ISLA][0], centros[ISLA][1], 900.0)]
        X.avisos.append("%s: los límites de las zonas son una APROXIMACIÓN (celdas por cercanía a los centros de OSM, recortadas al "
                        "municipio de geoBoundaries), no los de OSM: descarga los polígonos admin_level 8 (Overpass, `out geom`) y "
                        "pásalos en `limites`; mientras tanto el pie dice «límites aproximados»" % que)
    else:
        for n, anillos in zonas_geo.items():
            loc = []
            for a in anillos:
                P = _dp([xy(q[0], q[1]) for q in a], 6.0)
                if _area(P) < 0:
                    P.reverse()
                if abs(_area(P)) > 2000:
                    loc.append(P)
            if loc:
                polis[n] = loc

    # --- la caja de la pieza
    xs = [q[0] for q in muni] + [q[0] for n in vis for P in polis.get(n, []) for q in P]
    ys = [q[1] for q in muni] + [q[1] for n in vis for P in polis.get(n, []) for q in P]
    x0, y0, x1, y1 = min(xs) - MARGEN, min(ys) - MARGEN, max(xs) + MARGEN, max(ys) + MARGEN

    # --- los vecinos: sus polígonos (geoBoundaries) agrandan la caja hasta VENTANA y se recortan a ella
    vgeo = []
    for k in vec:
        m = next((q for q in D["municipios"] if q["id"] == VECINOS[k][0]), None)
        if not m:
            raise Falla("M3D2", "%s: falta el municipio %s en design/sets3d/guatemala/divisiones.json" % (que, VECINOS[k][0]))
        P = [xy(q[0], q[1]) for q in max(m["anillos"], key=len)]
        if _area(P) < 0:
            P.reverse()
        vgeo.append((k, P, m.get("rotulo")))
    if vgeo:
        wx0, wy0 = xy(VENTANA[0], VENTANA[1])
        wx1, wy1 = xy(VENTANA[2], VENTANA[3])
        vx = [q[0] for _, P, _ in vgeo for q in P]
        vy = [q[1] for _, P, _ in vgeo for q in P]
        x0, y0 = min(x0, max(wx0, min(vx) - MARGEN_V)), min(y0, max(wy0, min(vy) - MARGEN_V))
        x1, y1 = max(x1, min(wx1, max(vx) + MARGEN_V)), max(y1, min(wy1, max(vy) + MARGEN_V))

    # --- el suelo: relieve combinado en una malla (el del mundo manda; luego los otros sets de ciudad; luego el país)
    paso = max(150.0, max(x1 - x0, y1 - y0) / (200.0 if vgeo else 170.0))
    nx, ny = int(math.ceil((x1 - x0) / paso)) + 1, int(math.ceil((y1 - y0) / paso)) + 1
    x1, y1 = x0 + (nx - 1) * paso, y0 + (ny - 1) * paso
    P0 = S.P
    geo = lambda x, y: (P0["lon0"] + x / P0["m_lon"], P0["lat0"] + y / P0["m_lat"])
    pais = _rel(X.m3, "guatemala")
    otros = [_rel(X.m3, s) for s in _sets_ciudad(X.m3) if s != S.id]
    suelo0 = getattr(S, "suelo_base", None) or S.suelo
    base_m, ex = S.base_m, S.exag

    def objetivo(x, y):
        lon, lat = geo(x, y)
        h = pais.h(lon, lat)
        for R in otros:
            w = _suave(0, 900, R.dentro_m(lon, lat))
            if w > 0:
                h = h * (1 - w) + R.h(lon, lat) * w
        dm = min(x - S.x0, S.x1 - x, y - S.y0, S.y1 - y)
        w = _suave(0, 900, dm)
        if w > 0:
            h = h * (1 - w) + S.metros(x, y) * w
        return max(0.0, h - base_m) * ex
    Z = [[0.0] * nx for _ in range(ny)]
    for j in range(ny):
        for i in range(nx):
            x, y = x0 + i * paso, y0 + j * paso
            z = objetivo(x, y) - suelo0(x, y)
            # (2026-12-05) donde el mundo dibuja su suelo (la caja del set y la celda de al lado), el de la pieza nunca queda
            # por debajo: si no, el borde del set (que se funde con el agua del exterior) asoma en franjas azules
            if z < 0 and min(x - S.x0, S.x1 - x, y - S.y0, S.y1 - y) > -1.5 * paso:
                z = 0.0
            Z[j][i] = z
    campo = RL.malla([x0, y0, x1, y1], nx, ny, lambda x, y: Z[int(round((y - y0) / paso))][int(round((x - x0) / paso))])

    # --- las vías (OSM, design/vias/capital.json): por clase, dentro o fuera del municipio
    V = _vias(X.m3)
    s_, w_, n_, e_ = V["bbox"]
    AW, AH = V["lienzo"]
    px = lambda u, v: xy(w_ + u / AW * (e_ - w_), n_ - v / AH * (n_ - s_))
    enCaja = lambda q: x0 <= q[0] <= x1 and y0 <= q[1] <= y1
    dentro_muni = lambda q: _dentro(q[0], q[1], muni) or any(_dentro(q[0], q[1], P) for P in polis.get(ISLA, []))

    # los vecinos recortados a la caja (el relleno) y su contorno sin los lados de la caja (el borde)
    vecinos = []
    for k, P, rot in vgeo:
        Q = _en_caja(P, x0 + 1, y0 + 1, x1 - 1, y1 - 1)
        if not Q:
            X.avisos.append("%s: el vecino «%s» queda fuera del suelo de la pieza: no se dibuja" % (que, k))
            continue
        qx, qy = [q[0] for q in Q], [q[1] for q in Q]
        ref = xy(*json.loads(rot)) if isinstance(rot, str) else (xy(*rot) if rot else None)
        vecinos.append({"id": k, "P": Q, "bb": (min(qx), min(qy), max(qx), max(qy)), "bordes": _bordes(Q, x0 + 1, y0 + 1, x1 - 1, y1 - 1),
                        "rot": _adentro(Q, ref)})

    def lado(q):
        """-1: dentro del municipio · -2: fuera · i ≥ 0: dentro del vecino i (el municipio manda donde se enciman)."""
        if dentro_muni(q):
            return -1
        for i, v in enumerate(vecinos):
            b = v["bb"]
            if b[0] <= q[0] <= b[2] and b[1] <= q[1] <= b[3] and _dentro(q[0], q[1], v["P"]):
                return i
        return -2
    vias = {}
    densidad = {}
    celda = paso
    for capa in V["capas"]:
        cl = capa["clase"]
        if cl not in CLASES:
            continue
        peso = {"trunk": 1.6, "primary": 1.4, "secondary": 1.2, "tertiary": 1.0}[cl]
        dentro_l, fuera_l, vec_l = [], [], [[] for _ in vecinos]
        cubeta = lambda e: dentro_l if e == -1 else fuera_l if e == -2 else vec_l[e]
        for tr in _trazos_svg(capa["d"]):
            pts = [px(u, v) for u, v in tr]
            cur, est = [], None
            for q in pts:
                if not enCaja(q):
                    if len(cur) >= 2:
                        cubeta(est).append(cur)
                    cur, est = [], None
                    continue
                e = lado(q) if vecinos else (-1 if dentro_muni(q) else -2)
                if est is None or e == est:
                    cur.append(q)
                    est = e
                else:
                    cur.append(q)
                    if len(cur) >= 2:
                        cubeta(est).append(cur)
                    cur, est = [q], e
            if len(cur) >= 2:
                cubeta(est).append(cur)
            for a, b in zip(pts, pts[1:]):           # la densidad de calles (cuánta ciudad hay alrededor)
                L = math.hypot(b[0] - a[0], b[1] - a[1])
                k = max(1, int(L / 40))
                for t in range(k):
                    u = (t + 0.5) / k
                    qx, qy = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u
                    if enCaja((qx, qy)):
                        c = (int((qx - x0) / celda + 0.5), int((qy - y0) / celda + 0.5))
                        densidad[c] = densidad.get(c, 0.0) + peso * L / k
        plano = lambda ls: [[round(v) for q in l for v in q] for l in ls]
        vias[cl] = {"dentro": plano(dentro_l), "fuera": plano(fuera_l)}
        if vecinos:
            vias[cl]["vecinos"] = [plano(l) for l in vec_l]

    # --- cada nodo: cuánta ciudad (0–9) y si está dentro del municipio
    cod = []
    for j in range(ny):
        for i in range(nx):
            s = 0.0
            for dj in (-2, -1, 0, 1, 2):
                for di in (-2, -1, 0, 1, 2):
                    w = 1.0 if abs(di) + abs(dj) <= 2 else 0.5
                    s += w * densidad.get((i + di, j + dj), 0.0)
            urb = min(9, int(9 * min(1.0, s / (paso * paso * DENSIDAD_URBANA))))
            dn = dentro_muni((x0 + i * paso, y0 + j * paso))
            cod.append(chr(48 + urb + (10 if dn else 0)))
    celdas = "".join(cod)

    # --- la calzada Raúl Aguilar Batres (del sur al norte: la entrada desde el sur)
    caminos, lugares = {}, {}
    art = (V.get("arterias") or {}).get("aguilar-batres")
    calz = []
    if art:
        for tr in _trazos_svg(art["d"]):
            calz += [px(u, v) for u, v in tr]
        if calz and calz[0][1] > calz[-1][1]:
            calz.reverse()                       # del sur al norte
        calz = [q for q in calz if enCaja(q)]
    cad_calz = []
    if len(calz) >= 2:
        s = 0.0
        for i, q in enumerate(calz):
            if i:
                s += math.hypot(q[0] - calz[i - 1][0], q[1] - calz[i - 1][1])
            cad_calz.append([round(q[0], 1), round(q[1], 1), round(s, 1), 0])
        caminos["%s.calzada" % p["id"]] = cad_calz
        cruce = next((q for a, q in zip(calz, calz[1:]) if not dentro_muni(a) and dentro_muni(q)), None)
        if cruce:
            lugares["limite"] = {"x": round(cruce[0], 1), "y": round(cruce[1], 1), "nombre": "Límite del municipio (calzada)", "peso": 1}
    if "limite" not in lugares:
        q = min(muni, key=lambda q: q[1])
        lugares["limite"] = {"x": round(q[0], 1), "y": round(q[1], 1), "nombre": "Límite del municipio", "peso": 1}

    # --- donde las calzadas cruzan el límite del municipio (el anillo principal; OSM/geoBoundaries: aproximado) y los
    # lugares fijos (cabeceras de Mixco y Villa Nueva, El Mezquital)
    en_muni = lambda q: _dentro(q[0], q[1], muni)
    especiales = [[lugares["limite"]["x"], lugares["limite"]["y"], ELEM_LIMITE]]
    if len(calz) >= 2:
        k = next((i for i in range(len(calz) - 1) if not en_muni(calz[i]) and en_muni(calz[i + 1])), None)
        if k is not None:
            q = _cruce(calz[k], calz[k + 1], en_muni)
            lugares["cruce-aguilar-batres"] = {"x": round(q[0], 1), "y": round(q[1], 1), "nombre": "Calzada Aguilar Batres en el límite", "peso": 1}
    roos = []
    art_r = (V.get("arterias") or {}).get("roosevelt")
    if art_r:
        for tr in _trazos_svg(art_r["d"]):
            roos += [px(u, v) for u, v in tr]
        if roos and roos[0][0] < roos[-1][0]:
            roos.reverse()                       # de El Trébol (este) hacia Mixco (oeste)
        salidas = [i for i in range(len(roos) - 1) if en_muni(roos[i]) and not en_muni(roos[i + 1])]
        if salidas:                              # la última salida: desde ahí la calzada ya no vuelve a la capital
            q = _cruce(roos[salidas[-1]], roos[salidas[-1] + 1], en_muni)
            lugares["cruce-roosevelt"] = {"x": round(q[0], 1), "y": round(q[1], 1), "nombre": "Calzada Roosevelt en el límite", "peso": 1}
        roos = [q for q in roos if enCaja(q)]
    for k in ("cruce-aguilar-batres", "cruce-roosevelt"):
        if k in lugares:
            especiales.append([lugares[k]["x"], lugares[k]["y"], ELEM_LIMITE])
    # «<id>.calzada» (2026-12-05): un punto de la calzada DENTRO de la caja del set y del municipio (el núcleo solo publica
    # los lugares de la caja): `resaltar` con `elemento` la aviva entera (su halo y su línea en el acento)
    if vestido == "hoy" and len(calz) >= 2:
        enset = [q for q in calz if S.dentro(q[0], q[1], 250.0) and dentro_muni(q)]
        if enset:
            q = enset[len(enset) // 2]
            lugares["calzada"] = {"x": round(q[0], 1), "y": round(q[1], 1), "nombre": "Calzada Aguilar Batres", "peso": 1}
            especiales.append([round(q[0], 1), round(q[1], 1), ELEM_CALZADA])
    for k, ((lon, lat), nombre) in FIJOS.items():
        q = xy(lon, lat)
        lugares[k] = {"x": round(q[0], 1), "y": round(q[1], 1), "nombre": nombre, "peso": 1}
    for i, v in enumerate(vecinos):
        lugares["municipio-%s" % v["id"]] = {"x": round(v["rot"][0], 1), "y": round(v["rot"][1], 1), "nombre": VECINOS[v["id"]][1], "peso": 1}
    cad_roos = []
    if vecinos and len(roos) >= 2:
        s = 0.0
        for i, q in enumerate(roos):
            if i:
                s += math.hypot(q[0] - roos[i - 1][0], q[1] - roos[i - 1][1])
            cad_roos.append([round(q[0], 1), round(q[1], 1), round(s, 1), 0])
        caminos["%s.roosevelt" % p["id"]] = cad_roos

    # --- la espiral idealizada (el eje directriz): nace en la zona 1 y crece contra las agujas del reloj
    c1 = centros[1]
    lejos = max(math.hypot(centros[n][0] - c1[0], centros[n][1] - c1[1]) for n in vis if n != ISLA) if [n for n in vis if n != ISLA and n != 1] else 2500.0
    R = float(p.get("radio_m") or 0) or lejos * 1.02
    vueltas = float(p.get("vueltas", 2.5))
    th0 = math.radians(float(p.get("inicio_rumbo", 90.0)))
    Tt = 2 * math.pi * vueltas
    npt = int(max(120, min(900, vueltas * 200)))
    esp, s = [], 0.0
    for k in range(npt + 1):
        u = k / npt
        th = th0 + Tt * u                         # contra las agujas del reloj: el ángulo crece (este → norte → oeste)
        r = R * u
        q = (c1[0] + r * math.cos(th), c1[1] + r * math.sin(th))
        if esp:
            s += math.hypot(q[0] - esp[-1][0], q[1] - esp[-1][1])
        esp.append([round(q[0], 1), round(q[1], 1), round(s, 1)])
    caminos["%s.espiral" % p["id"]] = [[q[0], q[1], q[2], 0] for q in esp]
    lugares["espiral-fin"] = {"x": esp[-1][0], "y": esp[-1][1], "nombre": "La espiral", "peso": 1}
    lugares["centro"] = {"x": round(c1[0], 1), "y": round(c1[1], 1), "nombre": "Zona 1", "peso": 2}
    # «<id>.zona-N» (2026-12-06): un punto ADENTRO del polígono de cada zona dibujada (en `limites` o en las celdas), y si
    # queda fuera de la caja del set, en la parte de la zona que sí cae en ella: así una marca nombra la zona cuando se
    # enciende. La que no toca la caja (con el set capital: la 17, la 18, la 19, la 21, la 24 y la 25) no se puede nombrar
    fuera_set = []
    for n in vis:
        q, ok = _ancla(centros[n], polis.get(n, []), S)
        lugares["zona-%d" % n] = {"x": round(q[0], 1), "y": round(q[1], 1), "nombre": "Zona %d" % n, "peso": 1}
        if not ok:
            fuera_set.append(n)
    # «<id>.numero-N»: el número en la toma de la lámina entera, más cerca del centro de lo que se ve en la caja del set
    partes = {n: _en_set(polis.get(n, []), S) for n in vis}
    cs = [c for tro in partes.values() for c in (_centroide(Q) for Q in tro) if c]
    if cs:
        A = sum(c[2] for c in cs)
        T = (sum(c[0] * c[2] for c in cs) / A, sum(c[1] * c[2] for c in cs) / A)
        for n in vis:
            q = _ancla_numero(partes[n][0], T) if partes[n] else None
            if q:
                lugares["numero-%d" % n] = {"x": round(q[0], 1), "y": round(q[1], 1), "nombre": "Zona %d" % n, "peso": 1}
    # (2026-12-06) la zona sin parte en la caja del set (la 19, isla dentro de Mixco; la 17, 18, 21, 24 y 25) lleva su
    # «numero-N» en su propio punto de adentro, el de «zona-N»: la pieza lo entrega en `_lugares` sobre su suelo propio y el
    # núcleo lo publicará cuando acepte lugares fuera de la caja del set (hoy los descarta en publicar_lugares)
    for n in vis:
        if "numero-%d" % n not in lugares:
            z = lugares["zona-%d" % n]
            lugares["numero-%d" % n] = {"x": z["x"], "y": z["y"], "nombre": "Zona %d" % n, "peso": 1}
    if fuera_set:
        X.avisos.append("%s: %s fuera de la caja del set %s: la pieza entrega su «%s.zona-N» y su «%s.numero-N» en `_lugares` "
                        "(adentro de su suelo propio), pero el núcleo aún no publica lugares fuera de la caja del set y una marca "
                        "no puede nombrar%s todavía (se aviva con la fase-pulso «zona-N»)"
                        % (que, ("la zona %d queda" % fuera_set[0]) if len(fuera_set) == 1 else
                           "las zonas %s quedan" % ", ".join(map(str, fuera_set)),
                           getattr(S, "id", "del mundo"), p["id"], p["id"], "la" if len(fuera_set) == 1 else "las"))

    cosas = []
    for n in vis:
        for P in polis.get(n, []):
            qx, qy = [q[0] for q in P], [q[1] for q in P]
            cosas.append(ME.cosas_pieza("zona-%d" % n, (min(qx) + max(qx)) / 2, (min(qy) + max(qy)) / 2, max(qx) - min(qx), max(qy) - min(qy), 4.0))
    for v in vecinos:
        b = v["bb"]
        cosas.append(ME.cosas_pieza("municipio-%s" % v["id"], (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, b[2] - b[0], b[3] - b[1], 4.0))
    plano = lambda P: [round(c, 1) for q in P for c in q]

    return {
        "vestido": vestido, "aproximado": aprox, "fuente_muni": fuente_muni,
        "zonas": [{"n": n, "c": [round(centros[n][0], 1), round(centros[n][1], 1)],
                   "polis": [[round(v, 1) for q in P for v in q] for P in polis.get(n, [])]} for n in vis],
        "encendidas": enc,
        "municipio": [round(v, 1) for q in muni for v in q],
        "caja": [round(x0, 1), round(y0, 1), round(x1, 1), round(y1, 1)], "paso": round(paso, 3), "nx": nx, "ny": ny, "celdas": celdas,
        "vias": vias if vestido == "hoy" else {},
        "calzada": [[q[0], q[1], q[2]] for q in cad_calz] if vestido == "hoy" else [],
        "espiral": esp, "espiral_ini": max(0.0, min(1.0, float(p.get("espiral", 0.0)))),
        "color_espiral": p.get("color_espiral", "secundario"),
        "carros": max(0.0, min(1.0, float(p.get("carros", 0.6)))) if vestido == "hoy" else 0.0,
        "techos": max(0.0, min(1.0, float(p.get("techos", 0.7)))) if vestido == "hoy" else 0.0,
        "suelo_propio": p.get("suelo_propio", True) is not False,
        # los vecinos (vacío: la pieza de siempre): relleno recortado, bordes sin los lados de la caja, y los que empiezan encendidos
        "vecinos": [dict({"id": v["id"], "polis": [plano(v["P"])], "bordes": [plano(b) for b in v["bordes"]], "bb": [round(c, 1) for c in v["bb"]],
                          "enc": v["id"] in vec_enc},
                         # (2026-12-06) en la lámina, su borde sin lo que corre sobre el límite de la capital (lo dibuja el límite)
                         **({"bordes_l": [plano(b) for b in _lejos_del_limite(v["bordes"], muni)]} if vestido == "lamina" else {}))
                    for v in vecinos],
        # (2026-12-06) en la lámina, las vías de OSM de cada vecino (troncal a terciaria; las de la capital y la isla de la 19
        # no): las colonias que rodean una zona, en tinta fina. El vestido hoy las lleva en `vias`
        "vias_vecinos": {cl: v["vecinos"] for cl, v in vias.items() if v.get("vecinos")} if vestido == "lamina" and vecinos else {},
        "bordes_vecinos": p.get("bordes_vecinos", True) is not False,
        "zonas_tenue": max(0.0, min(1.0, float(p.get("zonas_tenue", 1.0)))),
        "roosevelt": [[q[0], q[1], q[2]] for q in cad_roos] if vestido == "hoy" else [],
        "especiales": especiales, "elem_limite": ELEM_LIMITE, "elem_vecino": ELEM_VECINO, "elem_calzada": ELEM_CALZADA,
        "_alturas": [campo], "_caminos": caminos, "_lugares": lugares, "_cosas": cosas,
    }


def elemento(pz, x, y):
    """La zona visible en (x, y): la que lo contiene; si ninguna, la del centro más cercano (su índice en `zonas`). Antes, los
    lugares del límite («<id>.limite» y los cruces de las calzadas) → ELEM_LIMITE (la línea gruesa pulsa); y un lugar fuera
    de las zonas pero dentro de un vecino → ELEM_VECINO + su índice (ese municipio se aviva)."""
    for q in pz.get("especiales") or []:
        if abs(q[0] - x) < 1.0 and abs(q[1] - y) < 1.0:
            return q[2]
    pares = lambda P: [(P[k], P[k + 1]) for k in range(0, len(P) - 1, 2)]
    for i, z in enumerate(pz["zonas"]):
        for P in z["polis"]:
            if _dentro(x, y, pares(P)):
                return i
    for i, v in enumerate(pz.get("vecinos") or []):
        if any(_dentro(x, y, pares(P)) for P in v["polis"]):
            return ELEM_VECINO + i
    return min(range(len(pz["zonas"])), key=lambda i: math.hypot(pz["zonas"][i]["c"][0] - x, pz["zonas"][i]["c"][1] - y))


def centro(pz, G):
    z = next((z for z in pz["zonas"] if z["n"] == 1), pz["zonas"][0])
    return z["c"][0], z["c"][1]

