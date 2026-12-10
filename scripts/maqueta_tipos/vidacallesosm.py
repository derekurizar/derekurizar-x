"""Pieza «vidacallesosm»: la vida de las calles y plazas peatonales de un lugar, montada SOLO sobre el trazo real de
OpenStreetMap del set (capas `calles` y `edificios`). No inventa edificios ni posiciones con nombre: los edificios de OSM
los dibuja la pieza `edificios` tal como están; esta pieza pone encima lo que vive en las calles:

- la piedra (losa y adoquín, sin rótulo) a lo largo de las vías peatonales de OSM dentro del radio;
- faroles y bancas al borde de esas vías;
- gente que camina por las vías de las clases pedidas (por defecto peatonal y residencial), grupos de 2 o 3 que
  conversan en los tramos peatonales más holgados y gente sentada en las bancas.

LA REGLA DEL LUGAR (decisión del usuario 2026-12-04: lo exacto manda sobre lo bonito): cada vía se muestrea cada 1.5 m y
se mide su holgura (la distancia al polígono de edificio de OSM más cercano, 0 si cae dentro). Solo los tramos con
holgura ≥ 1 m quedan como caminos; el desvío lateral de quien camina y lo que se pone al borde (faroles, bancas, grupos)
nunca pasa de esa holgura menos un margen: nada queda dentro de un edificio.

Publica:
- `_lugares`: centro, peatonal (el punto medio del tramo peatonal más largo) y peatonal-1…3 (los tres más largos).
- `_caminos`: vida-<id>-peatonal-1…3 (esos tramos, para un actor o la cámara).
- `_cosas`: piedra, faroles, bancas y gente (con volumen, para M3D15–M3D16).

LAS PLAZAS (`plazas: true`, 2026-12-04; por defecto false: los videos hechos no cambian): dentro del radio, una rejilla
de 2 m marca como barrera las vías de OSM (con su media calzada) y los polígonos de edificio; cada claro libre que queda
encerrado (no toca el borde del círculo), cuyo contorno de calles es sobre todo peatonal y cuya área cae entre 30 m² y
`plazas_area_max_m2`, se empiedra con la misma losa de las vías. Sin nombre ni rótulo, y sin ubicar ningún edificio: lo
que no encierra la red peatonal sigue en verde. Publica `plaza-1…3` (los tres claros más grandes) en `_lugares`."""
import math
import random

import maqueta_escena as ME
from maqueta_tipos import _mundo as MU

CLASES = ("autopista", "primaria", "secundaria", "terciaria", "residencial", "peatonal")
PASO = 1.5        # m: muestreo de holgura a lo largo de una vía
ANCHO = {"peatonal": 5.0, "residencial": 7.0, "terciaria": 8.0, "secundaria": 10.0, "primaria": 12.0, "autopista": 14.0}


def _area(p):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2


def _muestrear(pts, paso):
    out = []
    for a, b in zip(pts, pts[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(math.ceil(L / paso)))
        for j in range(k):
            out.append((a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k))
    out.append(tuple(pts[-1]))
    return out


def resolver(p, X, que):
    S = X.S
    if S.escala != "ciudad":
        raise X.m3.Falla("M3D2", "%s: la vida de las calles sale de la traza de OpenStreetMap de un set de ciudad (este mundo es %s)" % (que, S.escala))
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p.get("lugar") or "ciudad-cayala", que + " → lugar")
    cx, cy = l["x"] * um, l["y"] * um
    R = float(p.get("radio_m") or 200)
    clases = list(p.get("clases") or ["peatonal", "residencial"])
    for c in clases:
        if c not in CLASES:
            raise X.m3.Falla("M3D2", "%s: clase de calle «%s» desconocida (valen: %s)" % (que, c, ", ".join(CLASES)))
    calles = MU.capa(X, "calles", que)["calles"]
    eds = MU.capa(X, "edificios", que)["edificios"]
    sem = int(p.get("semilla") or 1)
    rnd = random.Random(sem * 7919 + 31)

    # ---- las huellas de OSM cerca (solo para no entrar en ellas: no se dibujan aquí)
    pols = []
    for e in eds:
        pts = [(e[k], e[k + 1]) for k in range(1, len(e) - 1, 2)]
        if len(pts) < 3:
            continue
        if min(math.hypot(q[0] - cx, q[1] - cy) for q in pts) <= R + 30:
            pols.append((pts, min(q[0] for q in pts), max(q[0] for q in pts), min(q[1] for q in pts), max(q[1] for q in pts)))

    def holgura(x, y):
        m = 99.0
        for pts, x0, x1, y0, y1 in pols:
            if x < x0 - m or x > x1 + m or y < y0 - m or y > y1 + m:
                continue
            if MU.dentro_pol(x, y, pts):
                return 0.0
            m = min(m, MU.dist_linea(x, y, pts + pts[:1]))
        return m

    # ---- las vías: recortadas al círculo y a lo que no pisa un edificio (holgura ≥ 1 m)
    vias = []
    for c in calles:
        if c["clase"] not in clases or len(c["puntos"]) < 2:
            continue
        if min(math.hypot(q[0] - cx, q[1] - cy) for q in c["puntos"]) > R:
            continue
        cur = []
        for q in _muestrear(c["puntos"], PASO) + [None]:
            ok = q is not None and math.hypot(q[0] - cx, q[1] - cy) <= R
            h = holgura(*q) if ok else 0.0
            if ok and h >= 1.0:
                cur.append((q[0], q[1], h))
            elif cur:
                if len(cur) >= 5:
                    vias.append({"clase": c["clase"], "m": cur})
                cur = []
    if not vias:
        raise X.m3.Falla("M3D2", "%s: no hay vías de clase %s de OSM libres de edificios a menos de %g m de «%s» en el set %s" % (que, "/".join(clases), R, p.get("lugar") or "ciudad-cayala", S.id))
    for v in vias:
        m = v["m"]
        s = [0.0]
        for a, b in zip(m, m[1:]):
            s.append(s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        v["L"] = s[-1]
        v["s"] = s
        w = ANCHO[v["clase"]]
        v["w"] = w
        # el desvío lateral de quien camina: dentro de media calzada y de la holgura más corta del tramo
        v["lat"] = round(max(0.0, min(w / 2 - 0.6, min(q[2] for q in m) - 0.8)), 2)

    peat = sorted([v for v in vias if v["clase"] == "peatonal"], key=lambda v: -v["L"])

    def punto(v, s):
        m, S_ = v["m"], v["s"]
        j = 0
        while j < len(S_) - 2 and S_[j + 1] < s:
            j += 1
        a, b = m[j], m[j + 1]
        L = max(1e-6, S_[j + 1] - S_[j])
        f = min(1.0, max(0.0, (s - S_[j]) / L))
        dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        return a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, dx, dy, min(a[2], b[2])

    # ---- faroles y bancas al borde de las vías peatonales
    faroles, bancas = [], []
    if p.get("faroles", True) or p.get("bancas", True):
        for n, v in enumerate(peat):
            s, lado = 5.0 + 4 * rnd.random(), 1 if n % 2 else -1
            while s < v["L"] - 3:
                x, y, dx, dy, h = punto(v, s)
                if p.get("faroles", True):
                    o = min(v["w"] / 2 - 0.2, h - 0.9)
                    fx, fy = x - dy * o * lado, y + dx * o * lado
                    if o >= 1.2 and holgura(fx, fy) >= 0.7 and all(math.hypot(fx - a[0], fy - a[1]) > 10 for a in faroles) and len(faroles) < 90:
                        faroles.append([round(fx / um, 2), round(fy / um, 2), round(math.atan2(-dx * lado, dy * lado), 3)])
                if p.get("bancas", True) and len(bancas) < 36:
                    o = min(v["w"] / 2 - 0.3, h - 1.3)
                    bx, by = x + dy * o * lado, y - dx * o * lado
                    if o >= 1.3 and holgura(bx, by) >= 1.0 and all(math.hypot(bx - a[0] * um, by - a[1] * um) > 12 for a in bancas):
                        # el asiento mira a la vía: su frente (v local +) apunta al eje
                        bancas.append([round(bx / um, 2), round(by / um, 2), round(math.atan2(dy * lado, dx * lado), 3)])
                s += 14.0
                lado = -lado

    # ---- los grupos que conversan: los puntos más holgados de las vías peatonales, separados ≥ 22 m
    ngr = int(p.get("grupos") if p.get("grupos") is not None else 4)
    gente_n = int(p.get("gente") if p.get("gente") is not None else 40)
    cand = []
    for v in peat:
        for i in range(2, len(v["m"]) - 2, 3):
            x, y, h = v["m"][i]
            if h >= 3.2 and math.hypot(x - cx, y - cy) < R - 5:
                cand.append((h + 0.6 * rnd.random(), x, y))
    cand.sort(reverse=True)
    grupos = []
    for h, x, y in cand:
        if len(grupos) >= ngr:
            break
        if all(math.hypot(x - g[0] * um, y - g[1] * um) > 22 for g in grupos) and \
                all(math.hypot(x - b[0] * um, y - b[1] * um) > 4 for b in bancas) and all(math.hypot(x - f[0] * um, y - f[1] * um) > 3 for f in faroles):
            grupos.append([round(x / um, 2), round(y / um, 2), 2 + (len(grupos) % 2), round(rnd.random() * 2 * math.pi, 3)])
    # que la gente de los grupos no pase del total
    tot = 0
    for g in grupos:
        g[2] = max(0, min(g[2], gente_n - tot))
        tot += g[2]
    grupos = [g for g in grupos if g[2] >= 2]

    # ---- las plazas: los claros que encierra la red peatonal (rejilla de 2 m)
    plazas = _plazas(p, calles, pols, cx, cy, R, um) if p.get("plazas") else []

    # ---- los lugares y caminos publicados
    lug = {"centro": ("Centro", cx, cy, 0.6)}
    caminos = {}
    for k, v in enumerate(peat[:3]):
        x, y, _, _, _ = punto(v, v["L"] / 2)
        lug["peatonal-%d" % (k + 1)] = ("Calle peatonal", x, y, 0.5)
        if k == 0:
            lug["peatonal"] = ("Calle peatonal", x, y, 0.5)
        caminos["vida-%s-peatonal-%d" % (p.get("id") or "vida", k + 1)] = [[round(q[0] / um, 2), round(q[1] / um, 2)] for q in v["m"][::2]]

    for k, pz in enumerate(sorted(plazas, key=lambda q: -q["area"])[:3]):
        lug["plaza-%d" % (k + 1)] = ("Plaza", pz["c"][0] * um, pz["c"][1] * um, 0.5)

    r = {"centro": [round(cx / um, 2), round(cy / um, 2)], "x": round(cx / um, 2), "y": round(cy / um, 2), "radio_m": R,
         "clases": clases, "gente": gente_n, "grupos_n": ngr, "bancas_on": bool(p.get("bancas", True)),
         "faroles_on": bool(p.get("faroles", True)), "pavimento": bool(p.get("pavimento", True)),
         "tamano_gente": float(p.get("tamano_gente") or 1.6), "semilla": sem,
         "vias": [{"clase": v["clase"], "pts": [round(c / um, 2) for q in v["m"] for c in q[:2]], "L": round(v["L"], 1),
                   "lat": v["lat"], "w": v["w"]} for v in vias],
         "faroles": faroles if p.get("faroles", True) else [], "bancas": bancas if p.get("bancas", True) else [], "grupos": grupos,
         "plazas": plazas, "plaza_celda": round(CELDA / um, 3)}
    r["_lugares"] = {k: {"nombre": a[0], "x": round(a[1] / um, 2), "y": round(a[2] / um, 2), "peso": a[3]} for k, a in lug.items()}
    if caminos:
        r["_caminos"] = caminos
    r["_cosas"] = _cosas(r, um)
    return r


CELDA = 2.0      # m: la rejilla de las plazas


def _plazas(p, calles, pols, cx, cy, R, um):
    amax = float(p.get("plazas_area_max_m2") or 2500)
    G = CELDA
    n = int(math.ceil(2 * R / G)) + 1
    x0, y0 = cx - R, cy - R
    # 0 libre · 1 vía peatonal · 2 otra vía · 3 edificio · 4 fuera del círculo
    est = bytearray(n * n)
    for j in range(n):
        for i in range(n):
            if math.hypot(x0 + (i + 0.5) * G - cx, y0 + (j + 0.5) * G - cy) > R:
                est[j * n + i] = 4
    for pts, bx0, bx1, by0, by1 in pols:
        i0, i1 = max(0, int((bx0 - x0) / G)), min(n - 1, int((bx1 - x0) / G))
        j0, j1 = max(0, int((by0 - y0) / G)), min(n - 1, int((by1 - y0) / G))
        for j in range(j0, j1 + 1):
            for i in range(i0, i1 + 1):
                if est[j * n + i] == 0 and MU.dentro_pol(x0 + (i + 0.5) * G, y0 + (j + 0.5) * G, pts):
                    est[j * n + i] = 3
    for c in calles:
        pts = c["puntos"]
        if len(pts) < 2 or min(math.hypot(q[0] - cx, q[1] - cy) for q in pts) > R + 60:
            continue
        cl = c["clase"]
        h = ANCHO.get(cl, 7.0) / 2
        v = 1 if cl == "peatonal" else 2
        for a, b in zip(pts, pts[1:]):
            i0, i1 = max(0, int((min(a[0], b[0]) - h - x0) / G)), min(n - 1, int((max(a[0], b[0]) + h - x0) / G))
            j0, j1 = max(0, int((min(a[1], b[1]) - h - y0) / G)), min(n - 1, int((max(a[1], b[1]) + h - y0) / G))
            for j in range(j0, j1 + 1):
                for i in range(i0, i1 + 1):
                    e = est[j * n + i]
                    if e in (0, 3) or (e == 2 and v == 1):
                        if MU.dist_linea(x0 + (i + 0.5) * G, y0 + (j + 0.5) * G, [a, b]) <= h:
                            est[j * n + i] = v if e != 3 else (v if v == 1 else 3)
    vis = bytearray(n * n)
    out = []
    for j0 in range(n):
        for i0 in range(n):
            k0 = j0 * n + i0
            if est[k0] or vis[k0]:
                continue
            pila, celdas, borde, peat, otra = [k0], [], False, 0, 0
            vis[k0] = 1
            while pila:
                k = pila.pop()
                celdas.append(k)
                i, j = k % n, k // n
                for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    a, b = i + di, j + dj
                    if a < 0 or b < 0 or a >= n or b >= n:
                        borde = True
                        continue
                    q = b * n + a
                    e = est[q]
                    if e == 0:
                        if not vis[q]:
                            vis[q] = 1
                            pila.append(q)
                    elif e == 4:
                        borde = True
                    elif e == 1:
                        peat += 1
                    elif e == 2:
                        otra += 1
            area = len(celdas) * G * G
            if borde or area < 30 or area > amax or peat == 0 or peat < 2 * otra:
                continue
            filas = {}
            for k in celdas:
                filas.setdefault(k // n, []).append(k % n)
            runs = []
            for j, iis in sorted(filas.items()):
                iis.sort()
                a = b = iis[0]
                for i in iis[1:] + [None]:
                    if i is not None and i == b + 1:
                        b = i
                        continue
                    runs.append([round((y0 + j * G) / um, 2), round((x0 + a * G) / um, 2), round((x0 + (b + 1) * G) / um, 2)])
                    if i is not None:
                        a = b = i
            sx = sum(k % n for k in celdas) / len(celdas)
            sy = sum(k // n for k in celdas) / len(celdas)
            out.append({"area": round(area), "c": [round((x0 + (sx + 0.5) * G) / um, 2), round((y0 + (sy + 0.5) * G) / um, 2)], "filas": runs})
    return out


def _cosas(r, um):
    co = []
    for pz in r.get("plazas") or []:
        pts = [((a + b) / 2, y) for y, a, b in pz["filas"]]
        co += ME.agrupar(pts, 20.0 / um, lambda q: "plaza de piedra", 0.3, 2.0, um)
    if r["pavimento"]:
        pts = [(v["pts"][i], v["pts"][i + 1]) for v in r["vias"] if v["clase"] == "peatonal" for i in range(0, len(v["pts"]) - 1, 2)]
        co += ME.agrupar(pts, 20.0 / um, lambda q: "losa de piedra", 0.3, 5.0, um)
    for x, y, a in r["faroles"]:
        co.append(ME.cosas_pieza("farol", x, y, 0.6, 1.2, 4.6))
    for x, y, a in r["bancas"]:
        co.append(ME.cosas_pieza("banca", x, y, 1.9, 0.7, 0.9, math.cos(a), math.sin(a)))
    tg = r["tamano_gente"]
    n = 0
    for x, y, k, _ in r["grupos"]:
        co.append(ME.cosas_pieza("gente que conversa", x, y, 2.0 * tg, 2.0 * tg, 1.75 * tg, gente=True, animado=True, persona=n))
        n += k
    walk = [v for v in r["vias"] if v["L"] > 10]
    for i in range(max(0, r["gente"] - n)):
        if not walk:
            break
        v = walk[i % len(walk)]
        j = (i * 7) % max(1, len(v["pts"]) // 2)
        co.append(ME.cosas_pieza("gente", v["pts"][2 * j], v["pts"][2 * j + 1], 0.5 * tg, 0.5 * tg, 1.75 * tg, gente=True, animado=True, persona=n + i))
    return co


def centro(pz, G):
    return pz["centro"][0], pz["centro"][1]
