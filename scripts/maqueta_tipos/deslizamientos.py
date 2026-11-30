"""Pieza «deslizamientos»: cicatrices de deslizamiento (manchas claras de suelo desnudo, alargadas cuesta abajo) que
aparecen en oleadas sobre las laderas más empinadas de un polígono, cerca de unos ríos con nombre del set. La CANTIDAD
dibujada es ILUSTRATIVA (no cuenta deslizamientos: el número, si se dice, va en la capa 2D con su respaldo) y el tamaño de
cada cicatriz está exagerado para que se lea a escala de país.

Entrada: `area` (polígono [[lon, lat], …]), `rios` (ids o nombres de design/sets3d/<set>/rios.json), `pendiente_min`
(grados, medidos sobre el relieve del set: celdas de ≈ 0.7 km, que suavizan la ladera real), `densidad` (0–1: cuántas),
`largo_km`, `cerca_km`, `oleadas`, `aparecer_desde`, `aparecer_s`, `tono`, `semilla`.

Resuelta (km de la escena): {cicatrices: [[t0, dur, ancho, var, x0, y0, x1, y1, …]] (la traza cuesta abajo, de la corona
al pie), contorno: [[x, y, s, salto]], aparecer_desde, aparecer_s, tono, n, pendiente_usada}. Publica SUS LUGARES
(`_lugares`): «centro» y «rio-<id>» (el punto del río más cercano al centro del área) y sus partes en `_cosas`.

Si menos de 12 lugares pasan la pendiente pedida, se completan con los más empinados del polígono (aviso)."""
import math

import maqueta_escena as ME

PASO = 0.75        # km entre candidatos (≈ una celda del relieve)
PASO_TRAZA = 0.22  # km por paso de la traza cuesta abajo
TOPE = 600


def _h(i, k, sem):
    v = math.sin(i * 127.1 + k * 311.7 + sem * 74.7) * 43758.5453
    return v - math.floor(v)


def _dentro(x, y, pol):
    c, n = False, len(pol)
    for i in range(n):
        (x1, y1), (x2, y2) = pol[i], pol[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def _dseg(x, y, a, b):
    vx, vy = b[0] - a[0], b[1] - a[1]
    L = vx * vx + vy * vy or 1e-9
    u = max(0.0, min(1.0, ((x - a[0]) * vx + (y - a[1]) * vy) / L))
    return math.hypot(a[0] + vx * u - x, a[1] + vy * u - y)


def _rios(p, X, que):
    nombres = p.get("rios") or []
    if not nombres:
        return []
    try:
        from maqueta_tipos import rios as R
    except ImportError:                       # cargado por ruta: el módulo hermano por su nombre
        import rios as R
    elegidos = R._elegir(R._capa(X, que), nombres, X, que)
    out = []
    for r in elegidos:
        lineas = [[X.S.xy(q[0], q[1]) for q in ln] for ln in r["lineas"]]
        out.append({"id": r["id"], "nombre": r["nombre"], "lineas": lineas})
    return out


def resolver(p, X, que):
    M3, S = X.m3, X.S
    if getattr(S, "escala", "pais") != "pais":
        raise M3.Falla("M3D2", "%s: «deslizamientos» es de escala pais (lon/lat sobre el relieve del set)" % que)
    area = [S.xy(float(q[0]), float(q[1])) for q in p["area"]]
    if len(area) < 3:
        raise M3.Falla("M3D2", "%s: `area` necesita ≥ 3 puntos [[lon, lat], …]" % que)
    if not all(S.dentro(x, y) for x, y in area):
        raise M3.Falla("M3D2", "%s: el `area` tiene puntos fuera de la caja del set %s" % (que, S.id))
    sem = int(p.get("semilla", 1))
    pmin = float(p.get("pendiente_min", 20))
    dens = float(p.get("densidad", 0.6))
    largo = float(p.get("largo_km", 2.2))
    cerca = float(p.get("cerca_km", 10))
    olas = int(p.get("oleadas", 3))
    t0 = float(p.get("aparecer_desde", 0.6))
    ts = float(p.get("aparecer_s", 4))
    rios = _rios(p, X, que)
    segs = [(a, b) for r in rios for ln in r["lineas"] for a, b in zip(ln, ln[1:])]
    xs, ys = [x for x, _ in area], [y for _, y in area]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    segs = [s for s in segs if min(s[0][0], s[1][0]) < x1 + cerca and max(s[0][0], s[1][0]) > x0 - cerca
            and min(s[0][1], s[1][1]) < y1 + cerca and max(s[0][1], s[1][1]) > y0 - cerca]
    if rios and not segs:
        raise M3.Falla("M3D2", "%s: ninguno de los `rios` (%s) pasa a menos de %g km del área" % (que, ", ".join(r["id"] for r in rios), cerca))
    d = 0.45

    def grad(x, y):
        gx = (S.metros(x + d, y) - S.metros(x - d, y)) / (2 * d * 1000)
        gy = (S.metros(x, y + d) - S.metros(x, y - d)) / (2 * d * 1000)
        return gx, gy

    cand, k = [], 0
    ny, nx = int((y1 - y0) / PASO) + 1, int((x1 - x0) / PASO) + 1
    for j in range(ny):
        for i in range(nx):
            k += 1
            x = x0 + (i + _h(k, 1, sem)) * PASO
            y = y0 + (j + _h(k, 2, sem)) * PASO
            if not _dentro(x, y, area) or S.metros(x, y) <= 5:
                continue
            gx, gy = grad(x, y)
            pend = math.degrees(math.atan(math.hypot(gx, gy)))
            dr = min((_dseg(x, y, a, b) for a, b in segs), default=0.0)
            if segs and dr > cerca:
                continue
            cand.append((x, y, pend, dr, k))
    if not cand:
        raise M3.Falla("M3D2", "%s: ningún punto del área sobre tierra%s" % (que, " a menos de %g km de los ríos" % cerca if segs else ""))
    n = min(TOPE, int(round(24 + 300 * dens)))
    pasan = [c for c in cand if c[2] >= pmin]
    usada = pmin
    if len(pasan) < min(12, len(cand)):
        orden = sorted(cand, key=lambda c: -c[2])
        pasan = orden[:max(12, len(orden) // 6)]
        usada = round(min(c[2] for c in pasan), 1)
        X.avisos.append("%s: solo %d lugares del área pasan %g° sobre el relieve del set (celdas de ≈ 0.7 km); se usan los más "
                        "empinados (≥ %.1f°)" % (que, len([c for c in cand if c[2] >= pmin]), pmin, usada))
    # peso: más empinado y más cerca del río → antes en la fila (orden fijo por semilla)
    def peso(c):
        fp = (c[2] - usada + 2) / 20.0
        fr = 1.0 if not segs else math.exp(-c[3] / max(0.5, cerca * 0.5))
        return -(fp * fr) * (0.35 + _h(c[4], 3, sem))
    pasan.sort(key=peso)
    elegidos, sep = [], largo * 0.45
    for c in pasan:
        if len(elegidos) >= n:
            break
        if all(math.hypot(c[0] - e[0], c[1] - e[1]) > sep for e in elegidos):
            elegidos.append(c)
    cic = []
    for q, (x, y, pend, dr, kk) in enumerate(elegidos):
        L = largo * (0.6 + 0.8 * _h(kk, 4, sem))
        pts, s, px, py = [(x, y)], 0.0, x, y
        while s < L:
            gx, gy = grad(px, py)
            g = math.hypot(gx, gy)
            if g < 0.01:
                break
            nx_, ny_ = px - gx / g * PASO_TRAZA, py - gy / g * PASO_TRAZA
            if S.metros(nx_, ny_) >= S.metros(px, py) - 0.5 or not S.dentro(nx_, ny_):
                break
            px, py = nx_, ny_
            s += PASO_TRAZA
            pts.append((px, py))
        if len(pts) < 3:
            continue
        ola = int(_h(kk, 5, sem) * olas) % olas
        ancho = largo * (0.3 + 0.16 * _h(kk, 6, sem))
        tini = t0 + ts * (ola + 0.85 * _h(kk, 7, sem)) / olas
        dur = max(0.25, min(1.4, ts / olas * 0.55))
        fila = [round(tini, 3), round(dur, 3), round(ancho, 3), round(_h(kk, 8, sem), 3)]
        for a, b in pts:
            fila += [round(a, 3), round(b, 3)]
        cic.append(fila)
    if not cic:
        raise M3.Falla("M3D2", "%s: ninguna ladera del área baja lo bastante para dibujar una cicatriz" % que)
    cad, s = [], 0.0
    for i, (x, y) in enumerate(area + [area[0]]):
        if i:
            s += math.hypot(x - cad[-1][0], y - cad[-1][1])
        cad.append([round(x, 3), round(y, 3), round(s, 3), 1 if i == len(area) else 0])
    cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
    lug = {"centro": {"x": round(cx, 3), "y": round(cy, 3), "nombre": "Laderas", "peso": 0.6}}
    for r in rios:
        best = None
        for ln in r["lineas"]:
            for qx, qy in ln:
                if _dentro(qx, qy, area) or min(_dseg(qx, qy, a, b) for a, b in zip(area, area[1:] + area[:1])) < cerca:
                    dd = math.hypot(qx - cx, qy - cy)
                    if best is None or dd < best[0]:
                        best = (dd, qx, qy)
        if best:
            lug["rio-" + r["id"]] = {"x": round(best[1], 3), "y": round(best[2], 3), "nombre": r["nombre"], "peso": 0.5}
    puntos = [(f[4], f[5]) for f in cic]
    cosas = ME.agrupar(puntos, 8.0, lambda q: "deslizamientos", 120, largo * 1000)
    return {"cicatrices": cic, "contorno": cad, "aparecer_desde": t0, "aparecer_s": ts, "tono": p.get("tono", "tierra"),
            "n": len(cic), "pendiente_usada": usada, "rios": [r["id"] for r in rios],
            "_lugares": lug, "_cosas": cosas}


def tramos(pz):
    return [[(q[0], q[1], bool(q[3])) for q in pz["contorno"]]]


def centro(pz, G):
    c = pz["cicatrices"]
    return (sum(q[4] for q in c) / len(c), sum(q[5] for q in c) / len(c))
