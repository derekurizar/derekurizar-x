"""Pieza «areaprotegida»: el polígono REAL de un área protegida (WDPA, CONAP u otra fuente verificada) sobre el relieve del
país, con relleno tenue y borde en tinta. El borde se traza con la voz (fase «dibujar», o `traza_desde`/`traza_hasta`)
desde el punto del borde más cercano a `desde`; «resaltar» por su id la tiñe.

`area`: un GeoJSON (Feature, FeatureCollection o geometría; Polygon o MultiPolygon) con ruta desde la raíz del proyecto
(sesiones/<slug>/geodatos/…) o absoluta. Es un geodato: se verifica como una cifra y el pie nombra su fuente (WDPA,
CONAP). `elegir`: en una FeatureCollection, solo los features cuyo nombre (NAME, ORIG_NAME, name, nombre, NOMBRE)
contiene ese texto (sin mayúsculas ni tildes). «_ejemplo» = un polígono ILUSTRATIVO del catálogo (nunca en un video).

Resuelta (km): {anillos: [[[x, y], …], …] (todos, con huecos: el relleno usa par-impar), contorno: [[x, y, s, salto]]
(el anillo más grande primero, empezando junto a `desde`), largo, caja, color, relleno, borde_px, dibujar, traza_desde,
traza_hasta}. Publica los lugares «centro» (el punto interior más lejos del borde: ahí va una marca) y «borde» (donde
empieza el trazo)."""
import json
import math
import os
import unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOL_KM = 0.15          # simplificación del borde (Douglas-Peucker)
TOPE_PUNTOS = 4000
CLAVES_NOMBRE = ("NAME", "ORIG_NAME", "name", "nombre", "NOMBRE", "Nombre")


def _sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", str(s)) if unicodedata.category(c) != "Mn").lower()


def _leer(ruta, que, M3):
    for r in ([ruta] if os.path.isabs(ruta) else [os.path.join(RAIZ, ruta), os.path.abspath(ruta)]):
        if os.path.isfile(r):
            try:
                with open(r, encoding="utf-8") as f:
                    return json.load(f)
            except (OSError, ValueError) as e:
                raise M3.Falla("M3D2", "%s: no se pudo leer `area` (%s): %s" % (que, ruta, e))
    raise M3.Falla("M3D2", "%s: `area` no existe: %s (ruta desde la raíz del proyecto, p. ej. sesiones/<slug>/geodatos/…)" % (que, ruta))


def _ejemplo():
    """Un contorno ILUSTRATIVO en el noroeste de Petén (no es el límite de ningún área: solo para la ficha del catálogo)."""
    an = [[-90.98, 17.27], [-90.80, 17.25], [-90.62, 17.29], [-90.44, 17.27], [-90.30, 17.33], [-90.27, 17.47],
          [-90.33, 17.60], [-90.30, 17.72], [-90.45, 17.80], [-90.66, 17.79], [-90.86, 17.81], [-90.99, 17.74],
          [-91.06, 17.60], [-91.02, 17.47], [-91.05, 17.36], [-90.98, 17.27]]
    return {"type": "Polygon", "coordinates": [an]}


def _anillos(gj, elegir=None):
    t = (gj or {}).get("type")
    if t == "FeatureCollection":
        return [a for f in gj.get("features") or [] for a in _anillos(f, elegir)]
    if t == "Feature":
        if elegir:
            pr = gj.get("properties") or {}
            if not any(_sin_tildes(elegir) in _sin_tildes(pr.get(k, "")) for k in CLAVES_NOMBRE):
                return []
        return _anillos(gj.get("geometry"))
    if t == "Polygon":
        return [r for r in gj.get("coordinates") or []]
    if t == "MultiPolygon":
        return [r for pol in gj.get("coordinates") or [] for r in pol]
    if t == "GeometryCollection":
        return [a for g in gj.get("geometries") or [] for a in _anillos(g)]
    return []


def _area(pts):
    return 0.5 * sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))


def _dentro(x, y, anillos):
    c = False
    for an in anillos:
        n = len(an)
        for i in range(n):
            ax, ay = an[i]
            bx, by = an[i - 1]
            if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
                c = not c
    return c


def _dist(x, y, anillos):
    d = 1e18
    for an in anillos:
        for i in range(len(an)):
            ax, ay = an[i - 1]
            bx, by = an[i]
            dx, dy = bx - ax, by - ay
            h = min(1, max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1e-12)))
            d = min(d, math.hypot(x - ax - dx * h, y - ay - dy * h))
    return d


def resolver(p, X, que):
    M3, S = X.m3, X.S
    if getattr(S, "escala", "pais") != "pais":
        raise M3.Falla("M3D2", "%s: areaprotegida es de escala pais (un polígono lon/lat sobre el relieve del país)" % que)
    ref = p.get("area")
    if not ref:
        raise M3.Falla("M3D2", "%s: falta `area` (el GeoJSON verificado del área protegida)" % que)
    if ref == "_ejemplo":
        G = _ejemplo()
        X.avisos.append("%s: `area` «_ejemplo» = polígono ILUSTRATIVO del catálogo; un video usa el GeoJSON verificado (WDPA, CONAP)" % que)
    else:
        G = _leer(ref, que, M3)
    crudos = _anillos(G, p.get("elegir"))
    if not crudos:
        raise M3.Falla("M3D2", "%s: `area` no trae ningún Polygon ni MultiPolygon%s" % (
            que, " con «%s» en su nombre" % p["elegir"] if p.get("elegir") else ""))
    anillos, fuera = [], 0
    for an in crudos:
        pts = [S.xy(float(q[0]), float(q[1])) for q in an if len(q) >= 2]
        if len(pts) >= 2 and pts[0] == pts[-1]:
            pts = pts[:-1]
        if len(pts) < 3:
            continue
        if not all(S.dentro(x, y) for x, y in pts):
            fuera += 1
            continue
        # simplificar (Douglas-Peucker del núcleo, sobre el anillo cerrado)
        cad = [[x, y, 0, 0] for x, y in pts] + [[pts[0][0], pts[0][1], 0, 1]]
        sim = [(q[0], q[1]) for q in M3.simplificar(cad, TOL_KM)][:-1]
        if len(sim) >= 3 and abs(_area(sim)) > 0.05:
            anillos.append(sim)
    if fuera:
        X.avisos.append("%s: %d anillos fuera de la caja del set (no se dibujan)" % (que, fuera))
    if not anillos:
        raise M3.Falla("M3D2", "%s: ningún anillo del área cae dentro de la caja del set %s" % (que, S.id))
    if sum(len(a) for a in anillos) > TOPE_PUNTOS:
        raise M3.Falla("M3D2", "%s: %d puntos en el borde tras simplificar (tope %d): recorta el GeoJSON al área que se cuenta"
                       % (que, sum(len(a) for a in anillos), TOPE_PUNTOS))
    # el contorno que se traza: el anillo más grande primero; arranca en el vértice más cercano a `desde`
    orden = sorted(range(len(anillos)), key=lambda i: -abs(_area(anillos[i])))
    mayor = anillos[orden[0]]
    if p.get("desde") is not None:
        l = X.lugar(p["desde"], que + " → desde")
        k = min(range(len(mayor)), key=lambda i: math.hypot(mayor[i][0] - l["x"], mayor[i][1] - l["y"]))
        mayor = mayor[k:] + mayor[:k]
        anillos[orden[0]] = mayor
    sentido = p.get("sentido", "horario")
    cad, s = [], 0.0
    for j, i in enumerate(orden):
        an = list(anillos[i])
        horario = _area(an) < 0
        if (sentido == "horario") != horario:
            an = an[:1] + an[1:][::-1]
        an = an + an[:1]
        for k, (x, y) in enumerate(an):
            if k:
                s += math.hypot(x - an[k - 1][0], y - an[k - 1][1])
            cad.append([round(x, 3), round(y, 3), round(s, 3), 1 if k == len(an) - 1 else 0])
        s += 0.5
    largo = cad[-1][2]
    xs = [q[0] for an in anillos for q in an]
    ys = [q[1] for an in anillos for q in an]
    caja = [min(xs), min(ys), max(xs), max(ys)]
    # el centro: el punto interior más lejos del borde (en una rejilla de 36 × 36 y luego afinado)
    mejor, md = None, -1.0
    paso = max(caja[2] - caja[0], caja[3] - caja[1]) / 36.0
    for gi in range(37):
        for gj in range(37):
            x, y = caja[0] + gi * paso, caja[1] + gj * paso
            if x > caja[2] or y > caja[3] or not _dentro(x, y, anillos):
                continue
            d = _dist(x, y, anillos)
            if d > md:
                mejor, md = (x, y), d
    if mejor is None:
        mejor = ((caja[0] + caja[2]) / 2, (caja[1] + caja[3]) / 2)
    nombre = p.get("nombre") or "Área protegida"
    rel = p.get("relleno", 0.28)
    return {"anillos": [[[round(x, 3), round(y, 3)] for x, y in an] for an in anillos], "contorno": cad,
            "largo": round(largo, 3), "caja": [round(v, 3) for v in caja], "nombre": nombre,
            "color": p.get("color", "acento"), "relleno": rel, "borde_px": p.get("borde_px", 2.2),
            "dibujar": p.get("dibujar"), "traza_desde": p.get("traza_desde"), "traza_hasta": p.get("traza_hasta"),
            "_lugares": {"centro": {"x": round(mejor[0], 3), "y": round(mejor[1], 3), "nombre": "%s · centro" % nombre, "peso": 0.7},
                         "borde": {"x": cad[0][0], "y": cad[0][1], "nombre": "%s · borde" % nombre, "peso": 0.4}}}


def tramos(pz):
    return [[(q[0], q[1], bool(q[3])) for q in pz["contorno"]]]


def centro(pz, G):
    c = pz["caja"]
    return ((c[0] + c[2]) / 2, (c[1] + c[3]) / 2)
