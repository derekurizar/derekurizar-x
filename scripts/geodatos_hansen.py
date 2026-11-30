#!/usr/bin/env python3
"""Pérdida de bosque de Hansen (Global Forest Change 2000–2024 v1.12, 30 m) dentro de uno o varios polígonos (m357).

Lee los mosaicos GeoTIFF `lossyear` y `treecover2000` (LZW, una fila por tira) en Python puro, sin GDAL: el lector salió
de la sesión video3d-biosfera-maya-satelite (geodatos/hansen.py + tiff.py + lzwmod.py) y vive aquí para «Antes y ahora»
(la Laguna del Tigre, la Sierra del Lacandón, el bosque de Petén…). Por polígono da el área, el bosque del año 2000
(cobertura ≥ --umbral %) y la pérdida por año (con y sin umbral); para el PRIMER polígono, además, las celdas de
--celda grados que dibuja la pieza `coberturaceldas` de la maqueta 3D. El área de cada píxel se corrige por latitud.

Los mosaicos se guardan en la caché sesiones/_descargas/hansen-v1.12/ (≈ 400 MB por mosaico de cobertura). Si faltan,
--descargar los baja de storage.googleapis.com/earthenginepartners-hansen/GFC-2024-v1.12/ (sin él, el script dice cuáles
faltan y sale 1). Lento a propósito (Python puro): ≈ 25 min para la Reserva de la Biosfera Maya + Petén.

Uso:
  python3 scripts/geodatos_hansen.py <poligono.geojson | nombre=ruta> [más polígonos] [--celda 0.02] [--umbral 30]
         [--salida perdida_hansen.json] [--cache DIR] [--descargar]
  El polígono es un GeoJSON (Feature, FeatureCollection o geometría; Polygon o MultiPolygon: cuentan los anillos de
  afuera). Salida: JSON {fuente, umbral_cobertura_2000, poligonos{nombre: {area_ha, bosque2000_ha, perdida_ha{año},
  perdida_sin_umbral_ha{año}}}, celda_grados, celdas[{lon, lat, area_ha, bosque2000_ha, perdida_ha{año}}]}.
  La fuente para el pie: «Hansen/UMD/Google/USGS/NASA (CC BY 4.0)».

Exit: 0 ok · 1 falla (faltan mosaicos, polígono ilegible, TIFF que no se sabe leer) · 2 uso incorrecto.
"""
import argparse
import collections
import json
import math
import os
import struct
import sys
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(RAIZ, "sesiones", "_descargas", "hansen-v1.12")
URL = "https://storage.googleapis.com/earthenginepartners-hansen/GFC-2024-v1.12/Hansen_GFC-2024-v1.12_%s_%s.tif"
RES = 0.00025            # grados por píxel (1/4000: mosaicos de 10° × 10° de 40,000 píxeles)
FUENTE = "Hansen/UMD/Google/USGS/NASA, Global Forest Change 2000-2024 v1.12 (lossyear, treecover2000), 30 m"
TAGS = {256: "w", 257: "h", 258: "bits", 259: "comp", 273: "stripoff", 278: "rps", 279: "stripcnt", 317: "pred"}


class Falla(Exception):
    pass


# ---------- TIFF ----------
def ifd(path):
    """Las etiquetas que hacen falta del primer IFD de un TIFF (orden de bytes, ancho, alto, tiras…)."""
    with open(path, "rb") as f:
        bo = f.read(2)
        e = "<" if bo == b"II" else ">"
        magic, = struct.unpack(e + "H", f.read(2))
        if magic != 42:
            raise Falla("%s: no es un TIFF clásico (¿BigTIFF?)" % path)
        off, = struct.unpack(e + "I", f.read(4))
        f.seek(off)
        n, = struct.unpack(e + "H", f.read(2))
        r = {}
        sz = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 11: 4, 12: 8, 16: 8}
        fm = {1: "B", 2: "c", 3: "H", 4: "I", 12: "d", 16: "Q"}
        for _ in range(n):
            tag, typ, cnt, val = struct.unpack(e + "HHI4s", f.read(12))
            if tag not in TAGS or typ not in fm:
                continue
            nb = sz[typ] * cnt
            if nb <= 4:
                data = val[:nb]
            else:
                p = f.tell()
                f.seek(struct.unpack(e + "I", val)[0])
                data = f.read(nb)
                f.seek(p)
            v = struct.unpack(e + "%d%s" % (cnt, fm[typ]), data)
            r[TAGS[tag]] = v if cnt > 1 else v[0]
    if r.get("comp") != 5 or r.get("rps", 1) != 1 or r.get("bits", 8) != 8 or r.get("pred", 1) != 1:
        raise Falla("%s: se esperaba LZW, 8 bits, una fila por tira y sin predictor (comp %s, rps %s, bits %s, pred %s)"
                    % (path, r.get("comp"), r.get("rps"), r.get("bits"), r.get("pred")))
    return r


def lzw(data, n):
    """Descomprime una tira LZW de TIFF hasta `n` bytes (con el «early change» de TIFF)."""
    out = bytearray()
    tab = [bytes([i]) for i in range(256)] + [b"", b""]
    bits, buf, nb, prev, i, L = 9, 0, 0, None, 0, len(data)
    while len(out) < n:
        while nb < bits:
            if i >= L:
                return bytes(out)
            buf = (buf << 8) | data[i]
            i += 1
            nb += 8
        code = (buf >> (nb - bits)) & ((1 << bits) - 1)
        nb -= bits
        if code == 256:
            tab = tab[:258]
            bits = 9
            prev = None
            continue
        if code == 257:
            break
        if prev is None:
            e = tab[code]
        else:
            if code < len(tab):
                e = tab[code]
                tab.append(prev + e[:1])
            else:
                e = prev + prev[:1]
                tab.append(e)
            if len(tab) + 1 >= (1 << bits) and bits < 12:
                bits += 1
        out += e
        prev = e
    return bytes(out[:n])


# ---------- polígonos y mosaicos ----------
def anillos(ruta):
    """Los anillos de afuera de un GeoJSON (Feature, FeatureCollection o geometría; Polygon o MultiPolygon)."""
    try:
        with open(ruta, encoding="utf-8") as f:
            g = json.load(f)
    except (OSError, ValueError) as e:
        raise Falla("%s: no se pudo leer el GeoJSON (%s)" % (ruta, e))
    geos = [x.get("geometry") for x in g["features"]] if g.get("type") == "FeatureCollection" else [g.get("geometry", g)]
    out = []
    for geo in geos:
        if not geo:
            continue
        if geo["type"] == "Polygon":
            out.append(geo["coordinates"][0])
        elif geo["type"] == "MultiPolygon":
            out += [p[0] for p in geo["coordinates"]]
    if not out:
        raise Falla("%s: no trae un Polygon ni un MultiPolygon" % ruta)
    return out


def intervalos(rings, lat):
    """Los tramos [lon_a, lon_b] de la fila de latitud `lat` que caen dentro de los anillos (par-impar)."""
    xs = []
    for ring in rings:
        for k in range(len(ring) - 1):
            (x1, y1), (x2, y2) = ring[k][:2], ring[k + 1][:2]
            if (y1 > lat) != (y2 > lat):
                xs.append(x1 + (lat - y1) * (x2 - x1) / (y2 - y1))
    xs.sort()
    return list(zip(xs[0::2], xs[1::2]))


def nombre_mosaico(lat_top, lon_left):
    """El nombre de Hansen de un mosaico por su esquina de arriba a la izquierda («20N_090W»)."""
    return "%02d%s_%03d%s" % (abs(lat_top), "N" if lat_top >= 0 else "S", abs(lon_left), "E" if lon_left >= 0 else "W")


def mosaicos(caja):
    """[(nombre, lat_top, lon_left)] de los mosaicos de 10° que toca la caja (lon0, lat0, lon1, lat1)."""
    lon0, lat0, lon1, lat1 = caja
    out = []
    for top in range(int(math.ceil(lat1 / 10.0)) * 10, int(math.ceil(lat0 / 10.0)) * 10 - 1, -10):
        for left in range(int(math.floor(lon0 / 10.0)) * 10, int(math.floor(lon1 / 10.0)) * 10 + 1, 10):
            out.append((nombre_mosaico(top, left), top, left))
    return out


def asegurar(cache, nombres, descargar):
    """Los mosaicos en la caché; con `descargar`, baja los que falten. → {(capa, nombre): ruta}."""
    os.makedirs(cache, exist_ok=True)
    rutas, faltan = {}, []
    for nom in nombres:
        for capa in ("lossyear", "treecover2000"):
            ruta = os.path.join(cache, "%s_%s.tif" % (capa, nom))
            rutas[(capa, nom)] = ruta
            if not os.path.isfile(ruta) or os.path.getsize(ruta) < 1000:
                faltan.append((capa, nom, ruta))
    if faltan and not descargar:
        raise Falla("faltan mosaicos en %s: %s (pasa --descargar para bajarlos de Google Storage)"
                    % (os.path.relpath(cache, RAIZ), ", ".join("%s_%s" % (c, n) for c, n, _ in faltan)))
    for capa, nom, ruta in faltan:
        url = URL % (capa, nom)
        print("bajando %s …" % url, file=sys.stderr, flush=True)
        tmp = ruta + ".parcial"
        req = urllib.request.Request(url, headers={"User-Agent": "geodatos_hansen/1.0"})
        with urllib.request.urlopen(req, timeout=120) as r, open(tmp, "wb") as f:
            while True:
                b = r.read(1 << 20)
                if not b:
                    break
                f.write(b)
        os.replace(tmp, ruta)
    return rutas


# ---------- el cálculo ----------
def calcular(polis, celda=0.02, umbral=30, cache=CACHE, descargar=False, avance=True):
    """polis: {nombre: anillos}. → el dict de salida (ver --help)."""
    todos = [q for r in polis.values() for ring in r for q in ring]
    caja = (min(q[0] for q in todos), min(q[1] for q in todos), max(q[0] for q in todos), max(q[1] for q in todos))
    mos = mosaicos(caja)
    rutas = asegurar(cache, [m[0] for m in mos], descargar)
    res = {n: {"area": 0.0, "bosque": 0.0, "perdida": collections.Counter(), "todo": collections.Counter()} for n in polis}
    celdas = collections.defaultdict(lambda: [0.0, 0.0, collections.Counter()])
    prim = next(iter(polis))
    for nom, top, left in mos:
        fl, ft = open(rutas[("lossyear", nom)], "rb"), open(rutas[("treecover2000", nom)], "rb")
        rl, rt = ifd(fl.name), ifd(ft.name)
        ancho = rl["w"]
        c0 = max(0, int((caja[0] - left) / RES))
        c1 = min(ancho, int(math.ceil((caja[2] - left) / RES)) + 1)
        r0 = max(0, int((top - caja[3]) / RES))
        r1 = min(rl["h"], int(math.ceil((top - caja[1]) / RES)) + 1)
        if c1 <= c0 or r1 <= r0:
            continue
        for row in range(r0, r1):
            lat = top - (row + 0.5) * RES
            ha = (RES * 111.32) ** 2 * math.cos(math.radians(lat)) * 100    # km² → ha
            segs = {}
            for n, r in polis.items():
                s = [(max(c0, int(math.ceil((a - left) / RES - 0.5))), min(c1, int((b - left) / RES - 0.5) + 1)) for a, b in intervalos(r, lat)]
                s = [(a, b) for a, b in s if b > a]
                if s:
                    segs[n] = s
            if not segs:
                continue
            hasta = max(b for s in segs.values() for _, b in s)
            fl.seek(rl["stripoff"][row]); L = lzw(fl.read(rl["stripcnt"][row]), hasta)
            ft.seek(rt["stripoff"][row]); T = lzw(ft.read(rt["stripcnt"][row]), hasta)
            for n, s in segs.items():
                R = res[n]
                for a, b in s:
                    for c in range(a, b):
                        R["area"] += ha
                        tc, ly = T[c], L[c]
                        if ly:
                            R["todo"][ly] += ha
                        if tc >= umbral:
                            R["bosque"] += ha
                            if ly:
                                R["perdida"][ly] += ha
                        if n == prim:
                            lon = left + (c + 0.5) * RES
                            ce = celdas[(math.floor(lon / celda), math.floor(lat / celda))]
                            ce[0] += ha
                            if tc >= umbral:
                                ce[1] += ha
                                if ly:
                                    ce[2][ly] += ha
            if avance and row % 500 == 0:
                print("%s: fila %d de %d" % (nom, row, r1), file=sys.stderr, flush=True)
        fl.close(); ft.close()
    out = {"fuente": FUENTE, "umbral_cobertura_2000": umbral, "poligonos": {}, "celda_grados": celda, "celdas": []}
    for n, R in res.items():
        out["poligonos"][n] = {"area_ha": round(R["area"]), "bosque2000_ha": round(R["bosque"]),
                               "perdida_ha": {str(2000 + k): round(v) for k, v in sorted(R["perdida"].items())},
                               "perdida_sin_umbral_ha": {str(2000 + k): round(v) for k, v in sorted(R["todo"].items())}}
    for (a, b), (ar, bo, pe) in sorted(celdas.items()):
        out["celdas"].append({"lon": round((a + 0.5) * celda, 4), "lat": round((b + 0.5) * celda, 4), "area_ha": round(ar, 1),
                              "bosque2000_ha": round(bo, 1), "perdida_ha": {str(2000 + k): round(v, 1) for k, v in sorted(pe.items())}})
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("poligono", nargs="+", help="GeoJSON del polígono (o nombre=ruta); el primero da las celdas")
    ap.add_argument("--celda", type=float, default=0.02, help="lado de la celda del mapa, en grados (0.02 ≈ 2.2 km)")
    ap.add_argument("--umbral", type=int, default=30, help="cobertura de copa del año 2000 que cuenta como bosque (%%)")
    ap.add_argument("--salida", help="JSON de salida (por defecto, perdida_hansen.json junto al primer polígono)")
    ap.add_argument("--cache", default=CACHE, help="carpeta de los mosaicos (por defecto sesiones/_descargas/hansen-v1.12)")
    ap.add_argument("--descargar", action="store_true", help="baja de Google Storage los mosaicos que falten")
    a = ap.parse_args()
    if not (0.0005 <= a.celda <= 1.0) or not (0 <= a.umbral <= 100):
        print("ERROR --celda va de 0.0005 a 1 grado y --umbral de 0 a 100", file=sys.stderr)
        return 2
    polis = {}
    try:
        for x in a.poligono:
            nom, ruta = x.split("=", 1) if "=" in x and not os.path.exists(x) else (os.path.splitext(os.path.basename(x))[0], x)
            polis[nom] = anillos(ruta)
        out = calcular(polis, a.celda, a.umbral, os.path.abspath(a.cache), a.descargar)
    except Falla as e:
        print("FALLA %s" % e, file=sys.stderr)
        return 1
    salida = a.salida or os.path.join(os.path.dirname(os.path.abspath(a.poligono[0].split("=", 1)[-1])), "perdida_hansen.json")
    with open(salida, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False)
    for n, R in out["poligonos"].items():
        tot = sum(R["perdida_ha"].values())
        print("%s: área %d ha · bosque 2000 %d ha · pérdida 2001–2024 %d ha (%.1f %%)"
              % (n, R["area_ha"], R["bosque2000_ha"], tot, 100.0 * tot / max(1, R["bosque2000_ha"])))
    print("salida: %s (%d celdas de %g°)" % (salida, len(out["celdas"]), a.celda))
    return 0


if __name__ == "__main__":
    sys.exit(main())
