"""Pieza «coberturaceldas»: una serie anual de cobertura por celdas (p. ej. la pérdida de bosque de Hansen agregada a una
malla de celdas) dentro del contorno de un área (GeoJSON).

`datos`: un JSON {celda_grados, celdas: [{lon, lat, area_ha, bosque2000_ha, perdida_ha: {"AAAA": ha}}]} (lon, lat = el
CENTRO de la celda). `contorno`: un GeoJSON (Feature, FeatureCollection o geometría; Polygon o MultiPolygon). Las rutas
van desde la raíz del proyecto (sesiones/<slug>/geodatos/…) o absolutas: el resolver no conoce la carpeta del
maqueta.json. «_ejemplo» en los dos arma una malla y un contorno ILUSTRATIVOS (solo para la ficha del catálogo: avisa).

Resuelta (km): {celdas: [[x, y, f0, [[k, frac], …]]], anios: [AAAA…], medio: [hx, hy], anio_base, anio, anio_fin,
corre_desde, corre_hasta, tono, apagado, destello, grosor, contorno: [[x, y, s, salto]]}. f0 = bosque del año base / área;
frac = la pérdida de ese año / área (la suma nunca pasa de f0: lo que sobra se recorta y se avisa).
Publica el lugar «centro» (el centro de las celdas).

En un mundo de escala ciudad (2026-12-04: la cobertura de Hansen de un set de ciudad, vista de cerca sobre su relieve) las
unidades son metros y, con `arboles` (por defecto), cada celda con copa lleva árboles: más o menos según su cobertura
del año base (`arboles_por_celda` en una celda llena), repartidos en la celda por semilla fija; a cada árbol le toca, por
orden fijo, el año en que su celda perdió esa parte (la fracción de árboles que cae cada año es la fracción de la celda que
se perdió). Con `evitar_edificios`, ningún árbol pisa un edificio ni una calle del set. Resuelta, además: {arboles: [x, y,
anio (0 = no la pierde), escala, forma] × n, ciudad: true, evitar: bool}; publica `_cosas` (una arboleda por celda
viva, nivel «escenario», animada, a 300–1600 m: la miden M3D15–M3D18) y `_distancia_m`."""
import json
import math
import os

import maqueta_escena as ME
from maqueta_tipos import _mundo as MU

TOPE_CELDAS = 30000
TOPE_ARBOLES = 16000
ANCHOS = {"autopista": 20.0, "primaria": 14.0, "secundaria": 11.0, "terciaria": 9.0, "residencial": 7.0, "peatonal": 4.0}
# 2026-12-04: en ciudad la pieza es un lugar (las copas por celda sobre el relieve), no el tejido del mundo: sus `_cosas` lo dicen
DIST_CIUDAD = (300, 1600)
ALTO_COPA = 9.0
CONTIENE_CIUDAD = ("copas de árboles por celda", "tierra de celdas perdidas", "contorno de la caja",
                   "celdas que destellan el año de la pérdida")
ANIMADO_CIUDAD = "las copas se mecen todo el tramo; entre corre_desde y corre_hasta los árboles caen el año de su celda"
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def _leer(ruta, que, M3, cual):
    for r in ([ruta] if os.path.isabs(ruta) else [os.path.join(RAIZ, ruta), os.path.abspath(ruta)]):
        if os.path.isfile(r):
            try:
                with open(r, encoding="utf-8") as f:
                    return json.load(f)
            except (OSError, ValueError) as e:
                raise M3.Falla("M3D2", "%s: no se pudo leer `%s` (%s): %s" % (que, cual, ruta, e))
    raise M3.Falla("M3D2", "%s: `%s` no existe: %s (ruta desde la raíz del proyecto, p. ej. sesiones/<slug>/geodatos/…)" % (que, cual, ruta))


def _h(i, k):
    v = math.sin(i * 127.1 + k * 311.7) * 43758.5453
    return v - math.floor(v)


def _ejemplo():
    """Una malla ILUSTRATIVA en Petén (no son datos): 12 × 9 celdas de 0.04°, con un frente de pérdida desde el suroeste."""
    g, celdas = 0.04, []
    for j in range(9):
        for i in range(12):
            n = j * 12 + i
            lon, lat = -90.62 + (i + 0.5) * g, 17.30 + (j + 0.5) * g
            area = 1900.0
            b0 = area * (0.55 + 0.43 * _h(n, 1))
            fr = max(0.0, 1.0 - (i * 0.11 + j * 0.13))            # el frente: más cerca del suroeste, más pérdida
            per, resto = {}, b0
            for a in range(2001, 2024):
                p = b0 * fr * 0.09 * _h(n, a) * (0.4 + (a - 2000) / 23.0)
                if p > 1 and resto > p:
                    per[str(a)] = round(p, 1); resto -= p
            celdas.append({"lon": lon, "lat": lat, "area_ha": area, "bosque2000_ha": round(b0, 1), "perdida_ha": per})
    anillo = [[-90.64, 17.29], [-90.40, 17.27], [-90.15, 17.30], [-90.13, 17.47], [-90.15, 17.67],
              [-90.38, 17.68], [-90.63, 17.65], [-90.645, 17.47], [-90.64, 17.29]]
    return {"celda_grados": g, "celdas": celdas}, {"type": "Polygon", "coordinates": [anillo]}


def _anillos(gj):
    t = (gj or {}).get("type")
    if t == "FeatureCollection":
        return [a for f in gj.get("features") or [] for a in _anillos(f)]
    if t == "Feature":
        return _anillos(gj.get("geometry"))
    if t == "Polygon":
        return [r for r in gj.get("coordinates") or []]
    if t == "MultiPolygon":
        return [r for pol in gj.get("coordinates") or [] for r in pol]
    if t == "GeometryCollection":
        return [a for g in gj.get("geometries") or [] for a in _anillos(g)]
    return []


def resolver(p, X, que):
    M3, S = X.m3, X.S
    esc = getattr(S, "escala", "pais")
    if esc not in ("pais", "ciudad"):
        raise M3.Falla("M3D2", "%s: coberturaceldas es de escala pais o ciudad (lon/lat sobre el relieve)" % que)
    ciudad = esc == "ciudad"
    if p["datos"] == "_ejemplo" or p["contorno"] == "_ejemplo":
        D, G = _ejemplo()
        X.avisos.append("%s: datos «_ejemplo» = malla ILUSTRATIVA del catálogo; un video usa sus datos verificados" % que)
    if p["datos"] != "_ejemplo":
        D = _leer(p["datos"], que, M3, "datos")
    if p["contorno"] != "_ejemplo":
        G = _leer(p["contorno"], que, M3, "contorno")
    g = D.get("celda_grados")
    lista = D.get("celdas")
    if not isinstance(g, (int, float)) or g <= 0 or not isinstance(lista, list) or not lista:
        raise M3.Falla("M3D2", "%s: `datos` necesita `celda_grados` (> 0) y `celdas` [{lon, lat, area_ha, bosque2000_ha, perdida_ha}]" % que)
    if len(lista) > TOPE_CELDAS:
        raise M3.Falla("M3D2", "%s: %d celdas (tope %d): agrega a celdas más grandes" % (que, len(lista), TOPE_CELDAS))
    base = int(p.get("anio_base", 2000))
    anio = int(p.get("anio", base))
    fin = p.get("anio_fin")
    cd, ch = p.get("corre_desde"), p.get("corre_hasta")
    if fin is not None:
        fin = int(fin)
        if fin <= anio:
            raise M3.Falla("M3D2", "%s: `anio_fin` (%d) tiene que ser mayor que `anio` (%d)" % (que, fin, anio))
        if cd is None or ch is None or ch <= cd:
            raise M3.Falla("M3D2", "%s: con `anio_fin`, `corre_desde` < `corre_hasta` (segundos en que el año corre)" % que)
    anios = sorted({int(a) for c in lista for a in (c.get("perdida_ha") or {}) if str(a).isdigit() and int(a) > base})
    kx = {a: k for k, a in enumerate(anios)}
    celdas, recortes, sx, sy, fuera = [], 0, 0.0, 0.0, 0
    # en ciudad, de cerca, las celdas van juntas: su centro se ajusta a la rejilla de `celda_grados` (los archivos traen el
    # centro redondeado a 4 decimales y entre celda y celda quedaría una raya de suelo)
    lon0 = min(float(c.get("lon", 0) or 0) for c in lista) if ciudad else 0.0
    lat0 = min(float(c.get("lat", 0) or 0) for c in lista) if ciudad else 0.0
    rejilla = (lambda v, v0: v0 + round((v - v0) / g) * g) if ciudad else (lambda v, v0: v)
    for c in lista:
        try:
            x, y = S.xy(rejilla(float(c["lon"]), lon0), rejilla(float(c["lat"]), lat0))
            area = float(c["area_ha"]); b0 = float(c.get("bosque2000_ha", 0) or 0)
        except (KeyError, TypeError, ValueError):
            raise M3.Falla("M3D2", "%s: una celda sin lon, lat o area_ha: %r" % (que, c))
        if not S.dentro(x, y):
            fuera += 1
            continue
        if area <= 0:
            continue
        f0 = min(1.0, max(0.0, b0 / area)); resto, per = f0, []
        for a, ha in sorted((c.get("perdida_ha") or {}).items()):
            if not str(a).isdigit() or int(a) <= base or not ha:
                continue
            fr = float(ha) / area
            if fr > resto + 1e-6:
                recortes += 1; fr = resto
            if fr > 0:
                per.append([kx[int(a)], round(fr, 5)]); resto -= fr
        celdas.append([round(x, 3), round(y, 3), round(f0, 4), per])
        sx += x; sy += y
    if not celdas:
        raise M3.Falla("M3D2", "%s: ninguna celda cae dentro de la caja del set %s" % (que, S.id))
    if fuera:
        X.avisos.append("%s: %d celdas fuera de la caja del set (no se dibujan)" % (que, fuera))
    if recortes:
        X.avisos.append("%s: %d pérdidas pasaban del bosque que quedaba en su celda (recortadas)" % (que, recortes))
    cad, s = [], 0.0
    for an in _anillos(G):
        pts = [S.xy(float(q[0]), float(q[1])) for q in an if len(q) >= 2]
        if len(pts) < 3:
            continue
        for i, (x, y) in enumerate(pts):
            if cad and i:
                s += math.hypot(x - cad[-1][0], y - cad[-1][1])
            cad.append([x, y, s, 1 if i == len(pts) - 1 else 0])
        s += 1.0
    if not cad:
        raise M3.Falla("M3D2", "%s: `contorno` no trae ningún Polygon ni MultiPolygon" % que)
    cad = [[round(q[0], 3), round(q[1], 3), round(q[2], 3), q[3]] for q in M3.simplificar(cad, 2.0 if ciudad else 0.12)]
    if ciudad:
        hx, hy = g * S.P["m_lon"] / 2, g * S.P["m_lat"] / 2
    else:
        hx, hy = g * S.P["km_lon"] / 2, g * S.P["km_lat"] / 2
    n = len(celdas)
    out = {"celdas": celdas, "anios": anios, "medio": [round(hx, 4), round(hy, 4)], "anio_base": base, "anio": anio,
           "anio_fin": fin, "corre_desde": cd, "corre_hasta": ch, "tono": p.get("tono", "acento"),
           "apagado": p.get("apagado", 0.15), "destello": p.get("destello", True), "grosor": p.get("contorno_grosor", 1.5),
           "contorno": cad,
           "_lugares": {"centro": {"x": round(sx / n, 3), "y": round(sy / n, 3), "nombre": "Celdas · centro", "peso": 0.6}}}
    if ciudad:
        evitar = bool(p.get("evitar_edificios", False))
        out.update(ciudad=True, evitar=evitar, arboles=[])
        out["_distancia_m"] = list(DIST_CIUDAD)
        if p.get("arboles", True) is not False:
            por_celda = {}
            arb = _arboles(celdas, anios, hx, hy, int(p.get("arboles_por_celda", 16)), evitar, X, que, por_celda)
            out["arboles"] = arb
            cosas = _cosas_ciudad(celdas, por_celda, hx, hy, anio, fin, cd, ch)
            if cosas:
                out["_cosas"] = cosas
    return out


def _cosas_ciudad(celdas, por_celda, hx, hy, anio, fin, cd, ch):
    """En ciudad, con árboles: una parte por celda VIVA (≥ 1 árbol en pie al empezar), del tamaño de la celda y del alto de
    su copa, nivel «escenario» y animada (las copas se mecen, los árboles caen). Con `anio_fin`, la celda que lo pierde todo
    deja de contar cuando cae su último árbol (`hasta`). Con evitar_edificios, solo las celdas a las que les quedó un árbol
    fuera de edificios y calles (los quitados no llegan a `por_celda`)."""
    out = []
    for i, anios_c in sorted(por_celda.items()):
        vivos = [a for a in anios_c if a == 0 or a > anio]
        if not vivos:
            continue
        x, y = celdas[i][0], celdas[i][1]
        extra = {"nivel": "escenario", "contiene": list(CONTIENE_CIUDAD), "animado": ANIMADO_CIUDAD,
                 "distancia_m": list(DIST_CIUDAD)}
        if fin is not None and 0 not in vivos and max(vivos) <= fin:
            extra["hasta"] = round(cd + (max(vivos) - anio) / float(fin - anio) * (ch - cd) + 0.6, 3)
        out.append(ME.cosas_pieza("arboleda", x, y, 2 * hx, 2 * hy, ALTO_COPA, **extra))
    return out


class _Libre:
    """Lo que un árbol no pisa (calles con su ancho y edificios), en una rejilla de 24 m."""
    CEL = 24.0

    def __init__(self):
        self.seg, self.cajas = {}, {}

    def _celdas(self, x0, y0, x1, y1):
        C = self.CEL
        for i in range(int(math.floor(x0 / C)), int(math.floor(x1 / C)) + 1):
            for j in range(int(math.floor(y0 / C)), int(math.floor(y1 / C)) + 1):
                yield (i, j)

    def linea(self, pts, hw):
        for a, b in zip(pts, pts[1:]):
            o = (a[0], a[1], b[0], b[1], hw)
            for c in self._celdas(min(a[0], b[0]) - hw - 6, min(a[1], b[1]) - hw - 6, max(a[0], b[0]) + hw + 6, max(a[1], b[1]) + hw + 6):
                self.seg.setdefault(c, []).append(o)

    def poligono(self, pts):
        xs, ys = [q[0] for q in pts], [q[1] for q in pts]
        o = (min(xs), min(ys), max(xs), max(ys), pts)
        for c in self._celdas(o[0] - 6, o[1] - 6, o[2] + 6, o[3] + 6):
            self.cajas.setdefault(c, []).append(o)

    def libre(self, x, y, r):
        c = (int(math.floor(x / self.CEL)), int(math.floor(y / self.CEL)))
        for (ax, ay, bx, by, hw) in self.seg.get(c, ()):
            dx, dy = bx - ax, by - ay
            h = min(1, max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1e-9)))
            if math.hypot(x - ax - dx * h, y - ay - dy * h) < hw + r:
                return False
        for (x0, y0, x1, y1, pts) in self.cajas.get(c, ()):
            if x0 - r <= x <= x1 + r and y0 - r <= y <= y1 + r:
                if MU.dentro_pol(x, y, pts) or MU.dist_linea(x, y, pts + pts[:1]) < r:
                    return False
        return True


def _arboles(celdas, anios, hx, hy, N, evitar, X, que, por_celda=None):
    """Los árboles de cada celda con copa: [x, y, anio, escala, forma] × n (plano). Determinista (sin azar del sistema)."""
    N = max(1, min(40, N))
    L = None
    if evitar:
        L = _Libre()
        for q in MU.capa(X, "calles", que).get("calles") or []:
            L.linea([tuple(v[:2]) for v in q["puntos"]], ANCHOS.get(q.get("clase"), 7.0) / 2)
        for e in MU.capa(X, "edificios", que).get("edificios") or []:
            pts = MU.pares(e, 1)
            if len(pts) >= 3:
                L.poligono(pts)
    G = max(1, int(math.ceil(math.sqrt(N * 1.6))))          # la rejilla de huecos de la celda (más huecos que árboles)
    out, quitados = [], 0
    for i, c in enumerate(celdas):
        x0, y0, f0, per = c
        if f0 <= 0:
            continue
        nf = f0 * N
        n = int(nf) + (1 if _h(i, 3) < nf - int(nf) else 0)
        if n <= 0:
            continue
        # los huecos de la rejilla, en un orden fijo por celda; los primeros n llevan árbol
        huecos = sorted(range(G * G), key=lambda k: _h(i * 131 + k, 5))[:n]
        # qué árbol cae qué año: los primeros (por orden fijo) caen primero, en proporción a lo perdido cada año
        orden = sorted(range(n), key=lambda j: _h(i * 71 + j, 9))
        anio_de, acum, j0 = [0] * n, 0.0, 0
        for k, fr in sorted(per):
            acum += fr
            j1 = min(n, int(round(acum / f0 * n))) if f0 > 0 else 0
            for j in orden[j0:j1]:
                anio_de[j] = anios[k]
            j0 = max(j0, j1)
        for j, hk in enumerate(huecos):
            gx, gy = hk % G, hk // G
            e = 1.15 + 0.55 * _h(i * 17 + j, 11)
            r = 2.3 * e
            puesto = None
            for intento in range(3 if L else 1):
                u = (gx + 0.5 + 0.7 * (_h(i * 29 + j, 13 + intento) - 0.5)) / G * 2 - 1
                v = (gy + 0.5 + 0.7 * (_h(i * 37 + j, 17 + intento) - 0.5)) / G * 2 - 1
                x, y = x0 + u * hx * 0.94, y0 + v * hy * 0.94
                if L is None or L.libre(x, y, r * 0.8):
                    puesto = (x, y)
                    break
            if puesto is None:
                quitados += 1
                continue
            fu = _h(i * 43 + j, 19)
            forma = 0 if fu < 0.55 else 1 if fu < 0.8 else 2
            out += [round(puesto[0], 1), round(puesto[1], 1), anio_de[j], round(e, 3), forma]
            if por_celda is not None:
                por_celda.setdefault(i, []).append(anio_de[j])
            if len(out) >= TOPE_ARBOLES * 5:
                X.avisos.append("%s: tope de %d árboles (baja `arboles_por_celda`)" % (que, TOPE_ARBOLES))
                return out
    if quitados:
        X.avisos.append("%s: %d árboles no se pusieron por caer sobre un edificio o una calle del set (evitar_edificios)" % (que, quitados))
    return out


def tramos(pz):
    return [[(q[0], q[1], bool(q[3])) for q in pz["contorno"]]]


def centro(pz, G):
    c = pz["celdas"]
    return (sum(q[0] for q in c) / len(c), sum(q[1] for q in c) / len(c))
