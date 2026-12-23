"""Pieza «manglarmapa»: la cobertura de manglar del país desde un geodato VERIFICADO (Global Mangrove Watch o el mapa
forestal del INAB 2012), dibujada sobre el relieve de oeste a este: las franjas del Pacífico y las manchas de Izabal.

`fuente`: un GeoJSON (Feature, FeatureCollection o geometría; Polygon o MultiPolygon) con ruta desde la raíz del proyecto
(sesiones/<slug>/geodatos/…) o absoluta. Es un geodato: se verifica como una cifra y el pie nombra su fuente (GMW, INAB).
«_ejemplo» = manchas ILUSTRATIVAS del catálogo (nunca en un video).

Cada polígono se clasifica por costa con su centro: al norte de 15° N, «caribe»; al sur, «pacifico». `costa` deja solo
una (o `ambas`). Los anillos se simplifican (Douglas-Peucker del núcleo, 80 m) y los de menos de 0.5 ha se quedan como
puntos engrosados (la cinta los hace legibles a 300–1000 km).

Resuelta (km): {poligonos: [[g, ext [x0, y0, …], hueco…]], lineas: [[x, y, s = x, salto]] (los anillos exteriores, con s =
la coordenada este: el trazo avanza de oeste a este), caja, x0, x1, color, engrosar, dibujar, dibujar_dur, fase_t}.
Publica los lugares «pacifico» y «caribe» (en la mancha más cercana al centro de cada costa) y «oeste»/«este» (donde
empieza y termina el dibujo)."""
import json
import math
import os

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOL_KM = 0.08
TOPE_PUNTOS = 60000
LAT_CARIBE = 15.0
NOMBRES = {"pacifico": "Manglar del Pacífico", "caribe": "Manglar de Izabal"}


def _h(i, k):
    v = math.sin(i * 127.1 + k * 311.7) * 43758.5453
    return v - math.floor(v)


def _leer(ruta, que, M3):
    for r in ([ruta] if os.path.isabs(ruta) else [os.path.join(RAIZ, ruta), os.path.abspath(ruta)]):
        if os.path.isfile(r):
            try:
                with open(r, encoding="utf-8") as f:
                    return json.load(f)
            except (OSError, ValueError) as e:
                raise M3.Falla("M3D2", "%s: no se pudo leer `fuente` (%s): %s" % (que, ruta, e))
    raise M3.Falla("M3D2", "%s: `fuente` no existe: %s (ruta desde la raíz del proyecto, p. ej. sesiones/<slug>/geodatos/…)" % (que, ruta))


# la costa (Natural Earth 1:50m, la frontera del set) por donde van las manchas del ejemplo: [lon, lat], de oeste a este
_PACIFICO = [[-92.2347, 14.5449], [-91.8207, 14.2289], [-91.6407, 14.1143], [-91.3779, 13.9893], [-91.1475, 13.9251],
             [-90.6075, 13.9286], [-90.4779, 13.9008], [-90.1071, 13.7828]]
_CARIBE = [[-88.93, 15.862], [-88.86, 15.85], [-88.80, 15.835], [-88.72, 15.79], [-88.64, 15.755], [-88.55, 15.80],
           [-88.47, 15.82], [-88.40, 15.79], [-88.33, 15.74]]


def _ejemplo():
    """Manchas ILUSTRATIVAS (no son datos): tramos densos con huecos 1–3 km tierra adentro de la costa del Pacífico y
    manchas sueltas en Izabal. Solo para la ficha del catálogo."""
    feats, n = [], 0
    for costa, linea, adentro, cada in (("pacifico", _PACIFICO, (0.0, 1.0), 0.05), ("caribe", _CARIBE, (0.0, -1.0), 0.035)):
        for a, b in zip(linea, linea[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            k = max(1, int(L / cada))
            ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
            for j in range(k):
                n += 1
                if _h(n, 1) < 0.18:                          # un hueco: el borde no es una pared continua
                    continue
                u = (j + 0.5 + 0.4 * (_h(n, 2) - 0.5)) / k
                cx = a[0] + (b[0] - a[0]) * u + adentro[0] * 0.016
                cy = a[1] + (b[1] - a[1]) * u + adentro[1] * (0.012 + 0.014 * _h(n, 3))
                la = cada * (0.5 + 0.3 * _h(n, 4))            # a lo largo de la costa (grados): una franja
                an = 0.005 + 0.009 * _h(n, 5)                  # hacia adentro
                anillo = []
                for q in range(20):
                    ang = q / 20 * 2 * math.pi
                    r = 0.75 + 0.4 * _h(n * 13 + q, 6)
                    ca = math.cos(ang)
                    px = math.copysign(abs(ca) ** 0.45, ca) * la * r          # franja de puntas romas, borde irregular
                    py = math.sin(ang) * an * r
                    anillo.append([round(cx + px * ux - py * uy, 5), round(cy + px * uy + py * ux, 5)])
                anillo.append(anillo[0])
                feats.append({"type": "Feature", "properties": {"costa": costa},
                              "geometry": {"type": "Polygon", "coordinates": [anillo]}})
    return {"type": "FeatureCollection", "features": feats}


def _poligonos(gj):
    t = (gj or {}).get("type")
    if t == "FeatureCollection":
        return [p for f in gj.get("features") or [] for p in _poligonos(f)]
    if t == "Feature":
        return _poligonos(gj.get("geometry"))
    if t == "Polygon":
        return [gj.get("coordinates") or []]
    if t == "MultiPolygon":
        return list(gj.get("coordinates") or [])
    if t == "GeometryCollection":
        return [p for g in gj.get("geometries") or [] for p in _poligonos(g)]
    return []


def _area(pts):
    return 0.5 * sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))


def _anillo(an, S, M3):
    pts = [S.xy(float(q[0]), float(q[1])) for q in an if len(q) >= 2]
    if len(pts) >= 2 and pts[0] == pts[-1]:
        pts = pts[:-1]
    if len(pts) < 3:
        return None
    cad = [[x, y, 0, 0] for x, y in pts] + [[pts[0][0], pts[0][1], 0, 1]]
    sim = [(q[0], q[1]) for q in M3.simplificar(cad, TOL_KM)][:-1]
    return sim if len(sim) >= 3 else pts


def resolver(p, X, que):
    M3, S = X.m3, X.S
    if getattr(S, "escala", "pais") != "pais":
        raise M3.Falla("M3D2", "%s: manglarmapa es de escala pais (polígonos lon/lat sobre el relieve del país)" % que)
    ref = p.get("fuente")
    if not ref:
        raise M3.Falla("M3D2", "%s: falta `fuente` (el GeoJSON verificado del manglar: GMW o INAB 2012)" % que)
    if ref == "_ejemplo":
        G = _ejemplo()
        X.avisos.append("%s: `fuente` «_ejemplo» = manchas ILUSTRATIVAS del catálogo; un video usa el geodato verificado (GMW, INAB 2012)" % que)
    else:
        G = _leer(ref, que, M3)
    costa = p.get("costa", "ambas")
    crudos = _poligonos(G)
    if not crudos:
        raise M3.Falla("M3D2", "%s: `fuente` no trae ningún Polygon ni MultiPolygon" % que)
    polis, fuera, area_km2, npts = [], 0, 0.0, 0
    for pol in crudos:
        if not pol or len(pol[0]) < 3:
            continue
        ext0 = pol[0]
        lat = sum(float(q[1]) for q in ext0) / len(ext0)
        g = "caribe" if lat >= LAT_CARIBE else "pacifico"
        if costa != "ambas" and g != costa:
            continue
        ext = _anillo(ext0, S, M3)
        if not ext:
            continue
        if not all(S.dentro(x, y) for x, y in ext):
            fuera += 1
            continue
        if _area(ext) < 0:
            ext = ext[::-1]
        huecos = []
        for an in pol[1:]:
            h = _anillo(an, S, M3)
            if h and abs(_area(h)) > 0.02:
                huecos.append(h if _area(h) < 0 else h[::-1])
        area_km2 += abs(_area(ext)) - sum(abs(_area(h)) for h in huecos)
        npts += len(ext) + sum(len(h) for h in huecos)
        polis.append((g, ext, huecos))
    if fuera:
        X.avisos.append("%s: %d polígonos fuera de la caja del set (no se dibujan)" % (que, fuera))
    if not polis:
        raise M3.Falla("M3D2", "%s: ningún polígono de manglar cae en la caja del set%s" % (
            que, "" if costa == "ambas" else " en la costa «%s»" % costa))
    if npts > TOPE_PUNTOS:
        raise M3.Falla("M3D2", "%s: %d puntos tras simplificar (tope %d): disuelve o simplifica el GeoJSON antes" % (que, npts, TOPE_PUNTOS))
    if ref != "_ejemplo":
        X.avisos.append("%s: el geodato suma ≈ %.0f ha de manglar dibujado (contrástalo con la cifra verificada que dice la voz)"
                        % (que, area_km2 * 100))
    # las líneas: los anillos exteriores con s = x (el trazo avanza de oeste a este)
    lineas = []
    for g, ext, _ in polis:
        an = ext + ext[:1]
        for k, (x, y) in enumerate(an):
            lineas.append([round(x, 3), round(y, 3), round(x, 3), 1 if k == len(an) - 1 else 0])
    xs = [q[0] for _, e, _ in polis for q in e]
    ys = [q[1] for _, e, _ in polis for q in e]
    caja = [min(xs), min(ys), max(xs), max(ys)]
    lugares = {}
    for g in ("pacifico", "caribe"):
        mias = [e for gg, e, _ in polis if gg == g]
        if not mias:
            continue
        cs = [(sum(q[0] for q in e) / len(e), sum(q[1] for q in e) / len(e), abs(_area(e))) for e in mias]
        w = sum(c[2] for c in cs) or 1.0
        mx, my = sum(c[0] * c[2] for c in cs) / w, sum(c[1] * c[2] for c in cs) / w
        bx, by, _ = min(cs, key=lambda c: math.hypot(c[0] - mx, c[1] - my))
        lugares[g] = {"x": round(bx, 3), "y": round(by, 3), "nombre": NOMBRES[g], "peso": 0.6}
    oeste = min((q for _, e, _ in polis for q in e), key=lambda q: q[0])
    este = max((q for _, e, _ in polis for q in e), key=lambda q: q[0])
    lugares["oeste"] = {"x": round(oeste[0], 3), "y": round(oeste[1], 3), "nombre": "Manglar · oeste", "peso": 0.4}
    lugares["este"] = {"x": round(este[0], 3), "y": round(este[1], 3), "nombre": "Manglar · este", "peso": 0.4}
    rd = lambda an: [v for q in an for v in (round(q[0], 3), round(q[1], 3))]
    return {"poligonos": [[0 if g == "pacifico" else 1, rd(e)] + [rd(h) for h in hs] for g, e, hs in polis],
            "lineas": lineas, "caja": [round(v, 3) for v in caja], "costa": costa,
            "color": p.get("color", "acento"), "engrosar": p.get("engrosar_px", 3.0),
            "dibujar": p.get("dibujar"), "dibujar_dur": p.get("dibujar_dur", 3.5), "fase_t": None,
            "_lugares": lugares}


def con_eventos(lista, eventos, X):
    """El primer evento `fase` «dibujar» de la pieza: antes de él, nada se ve (A2), sin leer los eventos en el motor."""
    for pz in lista:
        ts = [float(e.get("t", 0)) for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == pz["id"]
              and e.get("nombre") == "dibujar"]
        pz["fase_t"] = min(ts) if ts else None
    return {}


def tramos(pz):
    return [[(q[0], q[1], bool(q[3])) for q in pz["lineas"]]]


def centro(pz, G):
    c = pz["caja"]
    return ((c[0] + c[2]) / 2, (c[1] + c[3]) / 2)
