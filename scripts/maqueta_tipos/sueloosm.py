"""Pieza «sueloosm»: el MATERIAL del suelo de un lugar real, montado sobre las capas de OpenStreetMap del set (zonas,
calles, edificios y agua). No pone edificios, calles ni árboles (los pone cada pieza, como están): cambia el verde plano
del mundo por lo que hay en el suelo:

- el césped que queda entre manzanas (dentro del radio), con variación de tono por manchas (`cesped_variacion`), que se
  funde en la orilla con el suelo del mundo;
- las zonas de `zonas.json` de las clases pedidas, cada una con su textura: park y garden con césped cuidado en franjas
  de corte, sus caminos (si OSM no trae vías peatonales dentro: un anillo y un eje genéricos, sin afirmar su trazo) y
  arbustos; garden además con arriates; grass con césped; recreation_ground con césped gastado; pitch rectangular como
  cancha con sus líneas (fútbol, fútbol 5 o cancha dura, por su tamaño; genéricas) y sus porterías; cemetery con hileras
  de tumbas genéricas y sus andadores;
- setos al borde de los jardines y parques y a lo largo de las calles residenciales donde el borde es verde (nunca
  dentro de un edificio ni sobre otra calle);
- matas sueltas en el verde entre manzanas cerca del centro;
- con `losa_nucleo_radio_m` > 0, el núcleo en losa/adoquín: lo que no es edificio, zona verde, agua ni calle de
  tránsito (primaria, secundaria, autopista) dentro de ese radio, incluidas las calles compartidas (peatonal,
  residencial, terciaria), sin marcar carriles. Genérico: el material no se afirma (va sin rótulo).

Publica `_lugares` (centro, cancha-1…3, parque-1…3, cementerio) y `_cosas` (setos, arbustos, canchas, tumbas, losa)."""
import math
import random

import maqueta_escena as ME
from maqueta_tipos import _mundo as MU

CLASES = ("park", "garden", "grass", "pitch", "recreation_ground", "cemetery")
ANCHO = {"peatonal": 5.0, "residencial": 7.0, "terciaria": 8.0, "secundaria": 10.0, "primaria": 12.0, "autopista": 14.0}
TRANSITO = ("primaria", "secundaria", "autopista")
HC = 40.0          # m: celda del índice espacial


def _area(p):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2


def _hull(pts):
    P = sorted(set((round(a, 2), round(b, 2)) for a, b in pts))
    if len(P) < 3:
        return P

    def cr(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in P:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(P):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


def _obb(pts):
    """El rectángulo de área mínima: (cx, cy, ang del lado largo, largo, ancho)."""
    H = _hull(pts)
    mejor = None
    for a, b in zip(H, H[1:] + H[:1]):
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        c, s = math.cos(ang), math.sin(ang)
        us = [q[0] * c + q[1] * s for q in H]
        vs = [-q[0] * s + q[1] * c for q in H]
        A = (max(us) - min(us)) * (max(vs) - min(vs))
        if mejor is None or A < mejor[0]:
            mejor = (A, ang, min(us), max(us), min(vs), max(vs))
    _, ang, u0, u1, v0, v1 = mejor
    L, W = u1 - u0, v1 - v0
    if W > L:
        L, W, ang = W, L, ang + math.pi / 2
        u0, u1, v0, v1 = v0, v1, -u1, -u0
    um, vm = (u0 + u1) / 2, (v0 + v1) / 2
    c, s = math.cos(ang), math.sin(ang)
    return um * c - vm * s, um * s + vm * c, ang, L, W


def _filas(pts, ang, h):
    """Las franjas de un polígono en el marco girado `ang` (u a lo largo): [[v, u0, u1], …] cada `h` m."""
    c, s = math.cos(ang), math.sin(ang)
    R = [(q[0] * c + q[1] * s, -q[0] * s + q[1] * c) for q in pts]
    v0, v1 = min(q[1] for q in R), max(q[1] for q in R)
    out = []
    v = v0 + h / 2
    while v < v1:
        xs = []
        for (ax, ay), (bx, by) in zip(R, R[1:] + R[:1]):
            if (ay > v) != (by > v):
                xs.append(ax + (bx - ax) * (v - ay) / (by - ay))
        xs.sort()
        for i in range(0, len(xs) - 1, 2):
            if xs[i + 1] - xs[i] > 0.4:
                out.append([round(v, 2), round(xs[i], 2), round(xs[i + 1], 2)])
        v += h
    return out


def _idx(items, caja):
    G = {}
    for n, it in enumerate(items):
        x0, x1, y0, y1 = caja(it)
        for i in range(int(math.floor(x0 / HC)), int(math.floor(x1 / HC)) + 1):
            for j in range(int(math.floor(y0 / HC)), int(math.floor(y1 / HC)) + 1):
                G.setdefault((i, j), []).append(n)
    return G


def _cerca(G, x, y, r):
    out = set()
    for i in range(int(math.floor((x - r) / HC)), int(math.floor((x + r) / HC)) + 1):
        for j in range(int(math.floor((y - r) / HC)), int(math.floor((y + r) / HC)) + 1):
            out.update(G.get((i, j), ()))
    return out


def resolver(p, X, que):
    S = X.S
    if S.escala != "ciudad":
        raise X.m3.Falla("M3D2", "%s: el suelo sale de las zonas de OpenStreetMap de un set de ciudad (este mundo es %s)" % (que, S.escala))
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p.get("lugar") or "ciudad-cayala", que + " → lugar")
    cx, cy = l["x"] * um, l["y"] * um
    R = float(p.get("radio_m") or 1200)
    cl = p.get("clases") or "todas"
    clases = list(CLASES) if cl == "todas" or cl == ["todas"] else list(cl)
    for c in clases:
        if c not in CLASES:
            raise X.m3.Falla("M3D2", "%s: clase de zona «%s» desconocida (valen: %s o «todas»)" % (que, c, ", ".join(CLASES)))
    sem = int(p.get("semilla") or 1)
    rnd = random.Random(sem * 7919 + 17)
    var = float(p.get("cesped_variacion") if p.get("cesped_variacion") is not None else 0.5)
    setos_on = bool(p.get("setos", True))
    Rl = float(p.get("losa_nucleo_radio_m") or 0)
    zonas = MU.capa(X, "zonas", que)["zonas"]
    calles = MU.capa(X, "calles", que)["calles"]
    eds = MU.capa(X, "edificios", que)["edificios"]
    try:
        aguas = [q["puntos"] for q in MU.capa(X, "agua", que).get("poligonos") or []]
    except Exception:
        aguas = []
    dentro = lambda x, y, r=0: math.hypot(x - cx, y - cy) <= R + r

    # ---- índices: edificios, calles, agua
    pols = []
    for e in eds:
        pts = [(e[k], e[k + 1]) for k in range(1, len(e) - 1, 2)]
        if len(pts) >= 3 and min(math.hypot(q[0] - cx, q[1] - cy) for q in pts) <= R + 60:
            pols.append(pts)
    Gp = _idx(pols, lambda q: (min(a[0] for a in q), max(a[0] for a in q), min(a[1] for a in q), max(a[1] for a in q)))
    segs = []
    for c in calles:
        pts = c["puntos"]
        if len(pts) < 2 or min(math.hypot(q[0] - cx, q[1] - cy) for q in pts) > R + 60:
            continue
        for a, b in zip(pts, pts[1:]):
            segs.append((a, b, ANCHO.get(c["clase"], 7.0) / 2, c["clase"]))
    Gs = _idx(segs, lambda s: (min(s[0][0], s[1][0]) - s[2], max(s[0][0], s[1][0]) + s[2], min(s[0][1], s[1][1]) - s[2], max(s[0][1], s[1][1]) + s[2]))
    aguas = [a for a in aguas if len(a) >= 3 and min(math.hypot(q[0] - cx, q[1] - cy) for q in a) <= R + 60]

    def en_edificio(x, y, m=0.0):
        for n in _cerca(Gp, x, y, m + 1):
            q = pols[n]
            if MU.dentro_pol(x, y, q) or (m > 0 and MU.dist_linea(x, y, q + q[:1]) < m):
                return True
        return False

    def en_calle(x, y, m=0.0, clases_=None):
        for n in _cerca(Gs, x, y, 8 + m):
            a, b, hw, c = segs[n]
            if clases_ is not None and c not in clases_:
                continue
            if MU.dist_linea(x, y, [a, b]) <= hw + m:
                return True
        return False

    def en_agua(x, y):
        return any(MU.dentro_pol(x, y, a) for a in aguas)

    # ---- las zonas de las clases pedidas dentro del radio
    Z = []
    for z in zonas:
        pts = [tuple(q) for q in z["puntos"]]
        if z.get("clase") not in clases or len(pts) < 3:
            continue
        zx, zy = MU.centroide(pts)
        if not dentro(zx, zy):
            continue
        A = _area(pts)
        ocx, ocy, ang, L, W = _obb(pts)
        Z.append({"z": z, "pts": pts, "A": A, "c": (zx, zy), "obb": (ocx, ocy, ang, L, W), "clase": z["clase"]})
    todas_verdes = [[tuple(q) for q in z["puntos"]] for z in zonas if len(z["puntos"]) >= 3]
    Gz = _idx(todas_verdes, lambda q: (min(a[0] for a in q), max(a[0] for a in q), min(a[1] for a in q), max(a[1] for a in q)))

    def en_zona(x, y):
        return any(MU.dentro_pol(x, y, todas_verdes[n]) for n in _cerca(Gz, x, y, 1))

    zonas_out, canchas, tumbas, caminos, arbustos, arriates, aspersores = [], [], [], [], [], [], []
    setos = []
    for k, it in enumerate(Z):
        pts, A, clase = it["pts"], it["A"], it["clase"]
        ocx, ocy, ang, L, W = it["obb"]
        rect = A / max(1.0, L * W)
        h = 1.5 if A < 8000 else 2.5 if A < 40000 else 4.0
        zo = {"clase": clase, "ang": round(ang, 4), "h": h, "filas": [[round(v / um, 2), round(a / um, 2), round(b / um, 2)] for v, a, b in _filas(pts, ang, h)],
              "franja": 0}
        if clase == "pitch" and rect >= 0.8 and W >= 8:
            tipo = "futbol" if L >= 70 else "f5" if L >= 32 else "dura"
            canchas.append({"x": round(ocx / um, 2), "y": round(ocy / um, 2), "ang": round(ang, 4), "L": round(L, 1), "W": round(W, 1), "tipo": tipo})
            zo["cancha"] = tipo
        elif clase in ("park", "garden", "recreation_ground"):
            zo["franja"] = 6.0 if clase != "garden" else 3.5
        elif clase == "grass":
            zo["franja"] = 5.0
        zonas_out.append(zo)
        poly = pts + pts[:1]
        # peatonales de OSM dentro: entonces no se inventa camino
        peat_dentro = any(segs[n][3] == "peatonal" and MU.dentro_pol((segs[n][0][0] + segs[n][1][0]) / 2, (segs[n][0][1] + segs[n][1][1]) / 2, pts)
                          for n in _cerca(Gs, it["c"][0], it["c"][1], max(L, W) / 2 + 5))
        if clase in ("park", "garden", "recreation_ground", "cemetery") and A >= 900 and not peat_dentro:
            zx, zy = it["c"]
            # un anillo (el contorno escalado hacia el centro) y el eje largo: solo lo que cae dentro del polígono y fuera de edificios
            fr = 0.62
            anillo = [(zx + (q[0] - zx) * fr, zy + (q[1] - zy) * fr) for q in pts] + [(zx + (pts[0][0] - zx) * fr, zy + (pts[0][1] - zy) * fr)]
            c_, s_ = math.cos(ang), math.sin(ang)
            eje = [(zx - c_ * L * 0.48, zy - s_ * L * 0.48), (zx + c_ * L * 0.48, zy + s_ * L * 0.48)]
            for tr in (anillo, eje):
                cur = []
                for q in _dens(tr, 2.0) + [None]:
                    ok = q is not None and MU.dentro_pol(q[0], q[1], pts) and MU.dist_linea(q[0], q[1], poly) > 1.6 and not en_edificio(q[0], q[1], 0.8)
                    if ok:
                        cur.append(q)
                    elif cur:
                        if len(cur) >= 4:
                            caminos.append({"w": 2.4 if clase != "garden" else 1.6, "pts": [round(v / um, 2) for q2 in cur for v in q2]})
                        cur = []
        # arbustos dentro (jardín denso, parque ralo), lejos de caminos, calles y edificios
        dens = {"garden": 90.0, "park": 260.0, "recreation_ground": 700.0, "cemetery": 400.0}.get(clase)
        if dens and "cancha" not in zo:
            n_a = min(160, int(A / dens))
            x0, x1 = min(q[0] for q in pts), max(q[0] for q in pts)
            y0, y1 = min(q[1] for q in pts), max(q[1] for q in pts)
            puestos = 0
            for _ in range(n_a * 6):
                if puestos >= n_a:
                    break
                x, y = x0 + rnd.random() * (x1 - x0), y0 + rnd.random() * (y1 - y0)
                if not MU.dentro_pol(x, y, pts) or en_calle(x, y, 1.0) or en_edificio(x, y, 1.2):
                    continue
                # pegados al borde (los macizos) más a menudo que en medio
                db = MU.dist_linea(x, y, poly)
                if db > 6 and rnd.random() < 0.6:
                    continue
                if any(MU.dist_linea(x, y, _pares(cm["pts"], um)) < cm["w"] / 2 + 1.0 for cm in caminos[-2:]):
                    continue
                arbustos.append([round(x / um, 2), round(y / um, 2), round(0.6 + 0.9 * rnd.random(), 2), k])
                puestos += 1
        if clase == "garden" and A >= 150:
            zx, zy = it["c"]
            for j in range(min(4, int(A / 250) + 1)):
                x, y = zx + (rnd.random() - 0.5) * L * 0.5, zy + (rnd.random() - 0.5) * W * 0.5
                if MU.dentro_pol(x, y, pts) and MU.dist_linea(x, y, poly) > 2.5 and not en_edificio(x, y, 1.5) and not en_calle(x, y, 1.5):
                    arriates.append([round(x / um, 2), round(y / um, 2), round(min(3.2, 1.2 + 0.25 * math.sqrt(A) / 6), 2), j])
        if clase in ("park", "recreation_ground") and A >= 1500 and len(aspersores) < 10:
            zx, zy = it["c"]
            for j in range(min(3, int(A / 4000) + 1)):
                x, y = zx + (rnd.random() - 0.5) * L * 0.4, zy + (rnd.random() - 0.5) * W * 0.4
                if MU.dentro_pol(x, y, pts) and not en_edificio(x, y, 4) and not en_calle(x, y, 4):
                    aspersores.append([round(x / um, 2), round(y / um, 2), round(rnd.random() * 6.283, 3)])
        if clase == "cemetery":
            c_, s_ = math.cos(ang), math.sin(ang)
            nu, nv = int(L / 2.6), int(W / 3.6)
            for i in range(nu):
                if i % 7 == 3:
                    continue                       # el andador
                for j in range(nv):
                    if j % 5 == 2:
                        continue
                    u, v = -L / 2 + (i + 0.5) * 2.6, -W / 2 + (j + 0.5) * 3.6
                    x, y = ocx + u * c_ - v * s_, ocy + u * s_ + v * c_
                    if MU.dentro_pol(x, y, pts) and MU.dist_linea(x, y, poly) > 2.0 and not en_edificio(x, y, 1.0) and len(tumbas) < 1400:
                        tumbas.append([round(x / um, 2), round(y / um, 2), round(rnd.random(), 2), round(ang, 3)])
        # setos al borde de jardines, parques y cementerio (con entradas cada 18–28 m)
        if setos_on and clase in ("garden", "park", "cemetery"):
            _setos_borde(poly, setos, rnd, en_edificio, en_calle, um, 1.0 if clase == "garden" else 1.2)

    # ---- setos a lo largo de las calles residenciales donde el borde es verde (≤ 900 m del centro, ≤ 14 km)
    if setos_on:
        Rs, total = min(R, 900.0), sum(len(s["pts"]) / 2 * 2.0 for s in setos)
        cand = []
        for c in calles:
            if c["clase"] not in ("residencial", "terciaria") or len(c["puntos"]) < 2:
                continue
            d = min(math.hypot(q[0] - cx, q[1] - cy) for q in c["puntos"])
            if d <= Rs:
                cand.append((d, c))
        cand.sort(key=lambda a: a[0])
        for d, c in cand:
            if total > 14000:
                break
            hw = ANCHO[c["clase"]] / 2
            for lado in (1, -1):
                cur = []
                pts = _dens([tuple(q) for q in c["puntos"]], 2.0)
                for i, q in enumerate(pts + [None]):
                    ok = False
                    if q is not None:
                        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
                        Lq = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
                        nx, ny = -(b[1] - a[1]) / Lq, (b[0] - a[0]) / Lq
                        x, y = q[0] + nx * (hw + 1.6) * lado, q[1] + ny * (hw + 1.6) * lado
                        ok = math.hypot(x - cx, y - cy) <= Rs and not en_edificio(x, y, 1.4) and not en_calle(x, y, 0.8) and not en_agua(x, y) \
                            and not en_zona(x, y)
                    if ok:
                        cur.append((x, y))
                    elif cur:
                        _cortar(cur, setos, rnd, um, 1.1, 9.0)
                        total += len(cur) * 2.0
                        cur = []

    # ---- matas sueltas en el verde entre manzanas, cerca del centro
    matas = []
    Rm = min(R, 650.0)
    for _ in range(3000):
        if len(matas) >= 260:
            break
        a, r = rnd.random() * 2 * math.pi, Rm * math.sqrt(rnd.random())
        x, y = cx + r * math.cos(a), cy + r * math.sin(a)
        if en_calle(x, y, 1.2) or en_edificio(x, y, 1.5) or en_agua(x, y) or en_zona(x, y):
            continue
        n = 1 + int(rnd.random() * 3)
        for j in range(n):
            matas.append([round((x + (rnd.random() - 0.5) * 2.4) / um, 2), round((y + (rnd.random() - 0.5) * 2.4) / um, 2), round(0.45 + 0.6 * rnd.random(), 2), -1])

    # ---- el núcleo en losa (rejilla de 2 m): lo que no es edificio, zona verde, agua ni calle de tránsito
    losa = []
    if Rl > 0:
        G = 2.0
        n = int(math.ceil(2 * Rl / G))
        x0, y0 = cx - Rl, cy - Rl
        for j in range(n):
            y = y0 + (j + 0.5) * G
            a = None
            for i in range(n + 1):
                x = x0 + (i + 0.5) * G
                ok = i < n and math.hypot(x - cx, y - cy) <= Rl and not en_edificio(x, y) and not en_zona(x, y) \
                    and not en_calle(x, y, 0.0, TRANSITO) and not en_agua(x, y)
                if ok and a is None:
                    a = i
                elif not ok and a is not None:
                    losa.append([round((y - G / 2) / um, 2), round((x0 + a * G) / um, 2), round((x0 + i * G) / um, 2)])
                    a = None

    # ---- lo publicado
    lug = {"centro": ("Centro", cx, cy, 0.6)}
    for k, cc in enumerate(sorted(canchas, key=lambda q: -q["L"] * q["W"])[:3]):
        lug["cancha-%d" % (k + 1)] = ("Cancha", cc["x"] * um, cc["y"] * um, 0.5)
    parques = sorted([it for it in Z if it["clase"] in ("park", "garden", "recreation_ground")], key=lambda it: -it["A"])
    for k, it in enumerate(parques[:3]):
        lug["parque-%d" % (k + 1)] = ("Parque", it["c"][0], it["c"][1], 0.5)
    for it in Z:
        if it["clase"] == "cemetery":
            lug["cementerio"] = ("Cementerio", it["c"][0], it["c"][1], 0.5)
            break
    r = {"centro": [round(cx / um, 2), round(cy / um, 2)], "radio": round(R / um, 2), "radio_m": R, "variacion": var,
         "semilla": sem, "losa_radio": round(Rl / um, 2), "losa_celda": round(2.0 / um, 3),
         "zonas": zonas_out, "canchas": canchas, "tumbas": tumbas, "caminos": caminos, "arbustos": arbustos + matas,
         "arriates": arriates, "aspersores": aspersores, "setos": setos, "losa": losa,
         "aguas": [[round(v / um, 1) for q in a for v in q] for a in aguas]}
    r["_lugares"] = {k: {"nombre": a[0], "x": round(a[1] / um, 2), "y": round(a[2] / um, 2), "peso": a[3]} for k, a in lug.items()}
    r["_cosas"] = _cosas(r, um)
    return r


def _pares(flat, um):
    return [(flat[i] * um, flat[i + 1] * um) for i in range(0, len(flat) - 1, 2)]


def _dens(pts, paso):
    out = []
    for a, b in zip(pts, pts[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(math.ceil(L / paso)))
        for j in range(k):
            out.append((a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k))
    out.append(tuple(pts[-1]))
    return out


def _cortar(cur, setos, rnd, um, alto, minimo):
    """Un tramo de seto → piezas de 18–28 m con entradas de 2–3 m entre ellas."""
    i = 0
    while i < len(cur):
        n = int((18 + 10 * rnd.random()) / 2.0)
        tr = cur[i:i + n]
        if len(tr) * 2.0 >= minimo:
            setos.append({"alto": round(alto * (0.85 + 0.35 * rnd.random()), 2), "pts": [round(v / um, 2) for q in tr for v in q]})
        i += n + 1 + int(rnd.random() * 1.5)


def _setos_borde(poly, setos, rnd, en_edificio, en_calle, um, alto):
    # el seto va 0.8 m adentro del borde (hacia el centroide), solo donde no pisa calle ni edificio
    zx, zy = MU.centroide(poly[:-1])
    cur = []
    for q in _dens(poly, 2.0) + [None]:
        ok = False
        if q is not None:
            d = math.hypot(zx - q[0], zy - q[1]) or 1
            x, y = q[0] + (zx - q[0]) / d * 0.8, q[1] + (zy - q[1]) / d * 0.8
            ok = not en_edificio(x, y, 0.8) and not en_calle(x, y, 0.5)
        if ok:
            cur.append((x, y))
        elif cur:
            _cortar(cur, setos, rnd, um, alto, 5.0)
            cur = []


def _cosas(r, um):
    co = []
    for cc in r["canchas"]:
        co.append(ME.cosas_pieza("cancha con sus líneas", cc["x"], cc["y"], cc["L"], cc["W"], 2.4 if cc["tipo"] != "dura" else 0.3,
                                 math.cos(cc["ang"]), math.sin(cc["ang"])))
    pts = [(s["pts"][i], s["pts"][i + 1]) for s in r["setos"] for i in range(0, len(s["pts"]) - 1, 2)]
    co += ME.agrupar(pts, 25.0 / um, lambda q: "seto", 1.1, 1.0, um)
    co += ME.agrupar([(a[0], a[1]) for a in r["arbustos"]], 25.0 / um, lambda q: "arbustos", 1.2, 2.0, um)
    if r["tumbas"]:
        co += ME.agrupar([(a[0], a[1]) for a in r["tumbas"]], 20.0 / um, lambda q: "tumbas", 0.8, 2.2, um)
    if r["losa"]:
        co += ME.agrupar([((a + b) / 2, y) for y, a, b in r["losa"]], 25.0 / um, lambda q: "losa", 0.3, 2.0, um)
    for z in r["zonas"]:
        if z["filas"] and "cancha" not in z:
            c_, s_ = math.cos(z["ang"]), math.sin(z["ang"])
            pts = [((a + b) / 2 * c_ - v * s_, (a + b) / 2 * s_ + v * c_) for v, a, b in z["filas"]][::3]
            co += ME.agrupar(pts, 40.0 / um, lambda q, c=z["clase"]: "césped (%s)" % c, 0.1, 4.0, um)
    return co


def centro(pz, G):
    return pz["centro"][0], pz["centro"][1]
