"""Pieza «paseocayala»: el Paseo Cayalá sobre su traza REAL de OpenStreetMap (capas `calles` y `edificios` de un set de
ciudad, p. ej. `cayala`), como escenario completo y de cerca, en dos épocas:

- hoy: cada huella de edificio de OSM del paseo se vuelve una fila de casas bajas de fachada blanca y techo de teja (pisos,
  techos y portales ILUSTRATIVOS: ninguna fuente cuenta pisos), las calles y plazas peatonales en piedra, el salón cívico
  sobre su pirámide de gradas con seis columnas y frontón, el mercado, la iglesia con cúpula y campanario, faroles, bancas,
  puestos y gente que camina, se sienta y compra.
- obra: la tierra movida en la huella del paseo, zanjas por donde irán las calles, montones, volteos y obreros (genéricos:
  ninguna fuente describe la obra). Sin iglesia.

DÓNDE (ninguna fuente da coordenadas: las posiciones son ilustrativas y se pueden fijar con `salon`, `mercado`, `iglesia`):
1. El CENTRO: el promedio de los puntos de las vías peatonales de OSM a menos de 320 m de `lugar` (el paseo es su red
   peatonal); sin ellas, `lugar`.
2. Los EDIFICIOS: las huellas de OSM con su centro a menos de `radio_m`. Cada una se ajusta a su rectángulo de área mínima:
   si lo llena (≥ 72 %), se parte en casas a lo largo (y en dos filas si es honda); si no, se extruye su polígono.
3. La PLAZA: el punto de la red peatonal más lejos de todo edificio y de toda calle de carros. El SALÓN cívico se pone en
   su fondo, de frente al lado más abierto; la IGLESIA, en el siguiente claro a ≥ 70 m del salón; el MERCADO, la huella
   más grande cerca del centro. Las huellas de OSM que pisan el salón o la iglesia no se dibujan.

Publica:
- `_lugares`: centro, plaza, salon-civico, mercado, iglesia (la iglesia también en obra: el lugar existe, el edificio no).
- `_recorte` (con `ocultar_areas_osm`): el círculo del paseo; `calles` no dibuja dentro (la pieza pone su piedra).
- `_cosas`: lo que dibuja con volumen en su época.
Elementos para «resaltar» con `elemento`: salon-civico 1, mercado 2, iglesia 3, plaza 4; otro lugar: el paseo entero 0."""
import math
import random

import maqueta_escena as ME
from maqueta_tipos import _mundo as MU

PEATON = ("peatonal",)
COMPARTIDA = ("residencial", "terciaria", "servicio")
CARROS = ("autopista", "primaria", "secundaria")
SALON = (30.0, 34.0)      # m: ancho y fondo (gradas + pórtico + sala)
IGLESIA = (20.0, 44.0)    # m: ancho y largo (con el atrio)
EL = {"salon-civico": 1, "mercado": 2, "iglesia": 3, "plaza": 4}


def _area(p):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2


def _rect(p):
    """El rectángulo de área mínima (por los ángulos de sus lados) → (cx, cy, ang, L, W, relleno)."""
    mejor = None
    for a, b in zip(p, p[1:] + p[:1]):
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        ca, sa = math.cos(ang), math.sin(ang)
        us = [q[0] * ca + q[1] * sa for q in p]
        vs = [-q[0] * sa + q[1] * ca for q in p]
        A = (max(us) - min(us)) * (max(vs) - min(vs))
        if mejor is None or A < mejor[0]:
            u0, v0 = (max(us) + min(us)) / 2, (max(vs) + min(vs)) / 2
            mejor = (A, u0 * ca - v0 * sa, u0 * sa + v0 * ca, ang, max(us) - min(us), max(vs) - min(vs))
    A, cx, cy, ang, L, W = mejor
    if W > L:
        ang, L, W = ang + math.pi / 2, W, L
    return cx, cy, ang, L, W, _area(p) / max(A, 1e-6)


def _dist_pol(x, y, p):
    if MU.dentro_pol(x, y, p):
        return 0.0
    return MU.dist_linea(x, y, p + p[:1])


def _caja_pts(cx, cy, ang, L, W, m=0.0):
    ca, sa = math.cos(ang), math.sin(ang)
    out = []
    for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        a, b = u * (L / 2 + m), v * (W / 2 + m)
        out.append((cx + a * ca - b * sa, cy + a * sa + b * ca))
    return out


def _pisa(p, caja):
    """¿El polígono p toca la caja (4 puntos)? (un vértice dentro de la otra o centro dentro)"""
    if any(MU.dentro_pol(q[0], q[1], caja) for q in p) or any(MU.dentro_pol(q[0], q[1], p) for q in caja):
        return True
    cx, cy = MU.centroide(p)
    return MU.dentro_pol(cx, cy, caja)


def _recortar(pts, cx, cy, R, paso=4.0):
    d = []
    for a, b in zip(pts, pts[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(math.ceil(L / paso)))
        for j in range(k):
            d.append((a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k))
    d.append(tuple(pts[-1]))
    partes, cur = [], []
    for q in d:
        if math.hypot(q[0] - cx, q[1] - cy) <= R:
            cur.append(q)
        elif cur:
            partes.append(cur)
            cur = []
    if cur:
        partes.append(cur)
    return [c for c in partes if len(c) >= 2 and math.hypot(c[-1][0] - c[0][0], c[-1][1] - c[0][1]) > 6]


def _rayo(x, y, dx, dy, pols, maxi=70.0):
    s = 2.0
    while s < maxi:
        px, py = x + dx * s, y + dy * s
        if any(MU.dentro_pol(px, py, p) for p in pols):
            return s
        s += 2.0
    return maxi


def _colocar(P, pols, fondo):
    """Un edificio público en el claro P: de frente al lado más abierto, con la espalda hacia el lado más cerrado → (x, y,
    ang del frente, largo del claro al frente)."""
    rays = []
    for k in range(24):
        a = 2 * math.pi * k / 24
        rays.append((_rayo(P[0], P[1], math.cos(a), math.sin(a), pols), a))
    lmax, af = max(rays)
    atras = _rayo(P[0], P[1], -math.cos(af), -math.sin(af), pols)
    back = max(0.0, min(atras - fondo / 2 - 2, 26.0))
    return P[0] - math.cos(af) * back, P[1] - math.sin(af) * back, af, lmax + back


def resolver(p, X, que):
    S = X.S
    if S.escala != "ciudad":
        raise X.m3.Falla("M3D2", "%s: el Paseo Cayalá sale de la traza de OpenStreetMap de un set de ciudad (este mundo es %s)" % (que, S.escala))
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p.get("lugar") or "ciudad-cayala", que + " → lugar")
    lx, ly = l["x"] * um, l["y"] * um
    calles = MU.capa(X, "calles", que)["calles"]
    eds = MU.capa(X, "edificios", que)["edificios"]
    R = float(p.get("radio_m") or 190)
    rnd = random.Random(int(p.get("semilla") or 1) * 7919 + 17)
    epoca = p.get("epoca") or "hoy"

    pe = [q for c in calles if c["clase"] in PEATON for q in c["puntos"] if math.hypot(q[0] - lx, q[1] - ly) < 320]
    if len(pe) >= 8:
        cx, cy = sum(q[0] for q in pe) / len(pe), sum(q[1] for q in pe) / len(pe)
    else:
        cx, cy = lx, ly

    # ---- las huellas de OSM del paseo
    pols = []
    for e in eds:
        pts = [(e[k], e[k + 1]) for k in range(1, len(e) - 1, 2)]
        if len(pts) < 3:
            continue
        mx, my = MU.centroide(pts)
        if math.hypot(mx - cx, my - cy) <= R and _area(pts) >= 30:
            pols.append(pts)
    if len(pols) < 4:
        raise X.m3.Falla("M3D2", "%s: hay %d edificios de OSM a menos de %g m del paseo en el set %s: esta pieza va sobre la traza del Paseo Cayalá (set cayala)" % (que, len(pols), R, S.id))

    # ---- las vías: peatonales y compartidas, recortadas al círculo
    vias = []
    for c in calles:
        if c["clase"] in PEATON + COMPARTIDA and min(math.hypot(q[0] - cx, q[1] - cy) for q in c["puntos"]) < R:
            for parte in _recortar(c["puntos"], cx, cy, R - 4):
                vias.append({"clase": "peatonal" if c["clase"] in PEATON else "compartida", "pts": parte})
    carros = [c["puntos"] for c in calles if c["clase"] in CARROS + COMPARTIDA
              and min(math.hypot(q[0] - cx, q[1] - cy) for q in c["puntos"]) < R + 40]

    # ---- la plaza: el claro más grande, cerca del centro
    def claro(x, y, extra=()):
        d = min([_dist_pol(x, y, q) for q in pols] + [_dist_pol(x, y, q) for q in extra] or [99])
        dc = min([MU.dist_linea(x, y, c) - 5 for c in carros] or [99])
        return min(d, dc)

    def mejor_claro(extra=(), lejos_de=None, dmin=0.0):
        best = None
        for i in range(-int(R * 0.75), int(R * 0.75) + 1, 4):
            for j in range(-int(R * 0.75), int(R * 0.75) + 1, 4):
                x, y = cx + i, cy + j
                if math.hypot(i, j) > R * 0.75:
                    continue
                if lejos_de and math.hypot(x - lejos_de[0], y - lejos_de[1]) < dmin:
                    continue
                c = claro(x, y, extra) - 0.04 * math.hypot(i, j)
                if best is None or c > best[0]:
                    best = (c, x, y)
        return best

    def fijo(nombre):
        v = p.get(nombre)
        if not v:
            return None
        q = X.lugar(v, "%s → %s" % (que, nombre))
        return q["x"] * um, q["y"] * um

    # el salón cívico
    P0 = fijo("salon") or mejor_claro()[1:]
    sx, sy, sang, sfr = _colocar(P0, pols, SALON[1])
    caja_s = _caja_pts(sx, sy, sang, SALON[1], SALON[0], 2.0)
    plaza = (sx + math.cos(sang) * (SALON[1] / 2 + min(30.0, max(12.0, sfr - SALON[1] / 2) / 2)),
             sy + math.sin(sang) * (SALON[1] / 2 + min(30.0, max(12.0, sfr - SALON[1] / 2) / 2)))
    plaza_r = max(12.0, min(30.0, (sfr - SALON[1] / 2) / 2 + 4))
    # la iglesia: el siguiente claro (con el salón ya puesto)
    pols_s = [q for q in pols if not _pisa(q, caja_s)]
    P1 = fijo("iglesia") or mejor_claro(extra=[caja_s], lejos_de=(sx, sy), dmin=70.0)[1:]
    ix, iy, iang, ifr = _colocar(P1, pols_s + [caja_s], IGLESIA[1])
    caja_i = _caja_pts(ix, iy, iang, IGLESIA[1], IGLESIA[0], 2.0)

    # ---- las casas
    casas, poligonos, mercado, ocupados = [], [], None, []
    rects = []
    for q in pols:
        if _pisa(q, caja_s) or _pisa(q, caja_i):
            continue
        rects.append((q, _rect(q)))
    fm = fijo("mercado")
    cand = [(abs(r[3] * r[4]), q, r) for q, r in rects if r[5] >= 0.7 and 350 <= r[3] * r[4] <= 6000
            and math.hypot(r[0] - cx, r[1] - cy) < R * 0.6]
    if fm:
        cand = sorted(cand, key=lambda z: math.hypot(z[2][0] - fm[0], z[2][1] - fm[1]))
    else:
        cand.sort(key=lambda z: -z[0] + 2.5 * math.hypot(z[2][0] - cx, z[2][1] - cy))
    if cand:
        _, mq, mr = cand[0]
        mercado = [round(mr[0], 1), round(mr[1], 1), round(mr[2], 4), round(mr[3] + 1.0, 1), round(mr[4] + 1.0, 1)]
    g = 0
    for q, (rx, ry, ang, L, W, fill) in rects:
        if mercado and abs(rx - mercado[0]) < 0.2 and abs(ry - mercado[1]) < 0.2:
            continue
        g += 1
        grupo = g
        # el lado que da a lo abierto (para los portales): el de más claro a 8 m
        ca, sa = math.cos(ang), math.sin(ang)
        if fill >= 0.72 and W >= 7:
            L2, W2 = L + 0.8, W + 0.8
            filas = 2 if W2 > 22 else 1
            for f in range(filas):
                wv = W2 / filas
                v0 = -W2 / 2 + wv * (f + 0.5)
                lado = (1 if v0 >= 0 else -1) if filas == 2 else (1 if claro(rx - sa * (W2 / 2 + 8), ry + ca * (W2 / 2 + 8)) > claro(rx + sa * (W2 / 2 + 8), ry - ca * (W2 / 2 + 8)) else -1)
                u = -L2 / 2
                while u < L2 / 2 - 0.5:
                    an = min(L2 / 2 - u, rnd.uniform(8.5, 15.0))
                    if L2 / 2 - (u + an) < 6:
                        an = L2 / 2 - u
                    uc = u + an / 2
                    pisos = rnd.choice((2, 2, 3, 3, 3, 4))
                    techo = rnd.choices(("hip", "dos", "plano"), (0.5, 0.35, 0.15))[0]
                    casas.append([round(rx + uc * ca - v0 * sa, 2), round(ry + uc * sa + v0 * ca, 2), round(ang, 4), round(an, 2), round(wv, 2),
                                  pisos, techo, lado if rnd.random() < 0.45 else 0, round(rnd.random(), 3), grupo])
                    u += an
        else:
            mxx, myy = MU.centroide(q)
            pts = [(mxx + (a[0] - mxx) * 1.02, myy + (a[1] - myy) * 1.02) for a in q]
            poligonos.append({"pts": MU.plano(pts), "pisos": rnd.choice((2, 3, 3)), "g": grupo, "k": round(rnd.random(), 3)})
        ocupados.append(q)

    # ---- el mobiliario: faroles por las vías, bancas en las plazas y las vías peatonales, puestos y árboles
    duro = ocupados + [caja_s, caja_i] + ([_caja_pts(*mercado, 1.0)] if mercado else [])

    def libre(x, y, m=1.2):
        return all(_dist_pol(x, y, q) > m for q in duro)

    faroles, bancas, puestos, arboles = [], [], [], []
    for k, v in enumerate(vias):
        c = v["pts"]
        s, lado = 6.0, 1
        acum = [0.0]
        for a, b in zip(c, c[1:]):
            acum.append(acum[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        v["L"] = round(acum[-1], 1)
        while s < acum[-1] - 3 and len(faroles) < 110:
            i = max(0, min(len(c) - 2, next((j for j in range(len(acum) - 1) if acum[j + 1] >= s), len(c) - 2)))
            f = (s - acum[i]) / max(1e-6, acum[i + 1] - acum[i])
            x, y = c[i][0] + (c[i + 1][0] - c[i][0]) * f, c[i][1] + (c[i + 1][1] - c[i][1]) * f
            dx, dy = (c[i + 1][0] - c[i][0]) / max(1e-6, acum[i + 1] - acum[i]), (c[i + 1][1] - c[i][1]) / max(1e-6, acum[i + 1] - acum[i])
            o = (3.6 if v["clase"] == "peatonal" else 4.6) * lado
            fx, fy = x - dy * o, y + dx * o
            if libre(fx, fy) and all(math.hypot(fx - a[0], fy - a[1]) > 9 for a in faroles):
                faroles.append([round(fx, 1), round(fy, 1), round(math.atan2(-dx * lado, dy * lado), 3)])   # el brazo mira a la vía
            if v["clase"] == "peatonal" and int(s) % 3 == 0 and len(bancas) < 40:
                bx, by = x + dy * o * 0.9, y - dx * o * 0.9
                if libre(bx, by, 1.6) and all(math.hypot(bx - a[0], by - a[1]) > 10 for a in bancas):
                    bancas.append([round(bx, 1), round(by, 1), round(math.atan2(dy * lado, dx * lado), 3)])   # de frente a la vía
            s += 15.0
            lado = -lado
    # la plaza del salón: bancas en anillo, árboles en maceta y puestos al borde
    for k in range(10):
        a = sang - math.pi * 0.42 + math.pi * 0.84 * k / 9      # del lado de enfrente del salón, en abanico
        x, y = plaza[0] + math.cos(a) * plaza_r * 0.85, plaza[1] + math.sin(a) * plaza_r * 0.85
        if libre(x, y, 2.0):
            (bancas if k % 2 else arboles).append([round(x, 1), round(y, 1), round(a + math.pi / 2, 3)])
    for k in range(6):
        a = sang + (k - 2.5) * 0.42
        x, y = plaza[0] + math.cos(a) * (plaza_r + 4), plaza[1] + math.sin(a) * (plaza_r + 4)
        if libre(x, y, 2.5):
            puestos.append([round(x, 1), round(y, 1), round(a + math.pi, 3)])
    if mercado:
        mx, my, ma, mL, mW = mercado
        for s in (-1, 1):
            x, y = mx - math.sin(ma) * s * (mW / 2 + 5), my + math.cos(ma) * s * (mW / 2 + 5)
            for d in (-0.25, 0.25):
                px, py = x + math.cos(ma) * mL * d, y + math.sin(ma) * mL * d
                if libre(px, py, 1.5):
                    puestos.append([round(px, 1), round(py, 1), round(ma + (math.pi / 2 if s < 0 else -math.pi / 2), 3)])
    # la plaza de la iglesia (el atrio): árboles a los lados
    for s in (-1, 1):
        for d in (0.55, 0.8):
            x = ix + math.cos(iang) * IGLESIA[1] * d - math.sin(iang) * s * (IGLESIA[0] / 2 + 4)
            y = iy + math.sin(iang) * IGLESIA[1] * d + math.cos(iang) * s * (IGLESIA[0] / 2 + 4)
            if libre(x, y, 2.0):
                arboles.append([round(x, 1), round(y, 1), 0])

    # ---- la piel de piedra (y de tierra en obra): celdas de 6 m a ≤ 22 m de una huella (≤ 14 m de una vía), dentro del círculo:
    #      sin claros de pasto entre las casas del paseo
    celdas = []
    paso = 6.0
    todos = duro
    for i in range(-int(R / paso), int(R / paso) + 1):
        for j in range(-int(R / paso), int(R / paso) + 1):
            x, y = cx + (i + 0.5) * paso, cy + (j + 0.5) * paso
            if math.hypot(x - cx, y - cy) > R:
                continue
            if any(_dist_pol(x, y, q) < 22 for q in todos) or any(MU.dist_linea(x, y, v["pts"]) < 14 for v in vias) \
                    or math.hypot(x - plaza[0], y - plaza[1]) < plaza_r + 8:
                celdas.append([i, j])

    # ---- la obra (genérica): montones, volteos y obreros
    montones = []
    for q in rnd.sample(ocupados, min(len(ocupados), 14)):
        mx, my = MU.centroide(q)
        montones.append([round(mx + rnd.uniform(-4, 4), 1), round(my + rnd.uniform(-4, 4), 1), round(rnd.uniform(3.5, 7.0), 1), round(rnd.uniform(1.6, 3.4), 1)])
    lug = {"centro": ("Paseo Cayalá", cx, cy, 0.7), "plaza": ("Plaza del salón cívico", plaza[0], plaza[1], 0.5),
           "salon-civico": ("Salón cívico", sx, sy, 0.6), "iglesia": ("Iglesia", ix, iy, 0.5)}
    if mercado:
        lug["mercado"] = ("Mercado", mercado[0], mercado[1], 0.4)
    elementos = [[round(lug[k][1] / um, 2), round(lug[k][2] / um, 2), EL[k]] for k in EL if k in lug]

    r = {"lugar": [round(cx, 1), round(cy, 1)], "centro": [round(cx, 1), round(cy, 1)], "x": round(cx / um, 2), "y": round(cy / um, 2), "radio_m": R, "epoca": epoca,
         "gente": int(p.get("gente") if p.get("gente") is not None else 24), "volteos": int(p.get("volteos") if p.get("volteos") is not None else 3),
         "semilla": int(p.get("semilla") or 1), "ocultar_areas_osm": bool(p.get("ocultar_areas_osm", True)),
         "casas": casas, "poligonos": poligonos, "mercado": mercado,
         "salon": [round(sx, 1), round(sy, 1), round(sang, 4)], "iglesia": [round(ix, 1), round(iy, 1), round(iang, 4)],
         "plaza": [round(plaza[0], 1), round(plaza[1], 1), round(plaza_r, 1)],
         "vias": [{"clase": v["clase"], "pts": MU.plano(v["pts"]), "L": v.get("L", 0)} for v in vias],
         "faroles": faroles, "bancas": bancas, "puestos": puestos, "arboles": arboles, "celdas": celdas, "paso": paso,
         "montones": montones, "elementos": elementos, "ngrupos": g}
    r["_lugares"] = {k: {"nombre": v[0], "x": round(v[1] / um, 2), "y": round(v[2] / um, 2), "peso": v[3]} for k, v in lug.items()}
    if r["ocultar_areas_osm"]:
        r["_recorte"] = {"x": round(cx / um, 2), "y": round(cy / um, 2), "r": round((R + 6) / um, 2)}
    r["_cosas"] = _cosas(r, um)
    return r


def _cosas(r, um):
    co = []
    P = lambda x, y: (x / um, y / um)
    if r["epoca"] == "obra":
        for x, y, ru, h in r["montones"]:
            co.append(ME.cosas_pieza("montón de tierra", *P(x, y), ru * 2, ru * 2, h))
        cx, cy = r["centro"]
        for i in range(min(6, r["volteos"])):
            a = 2 * math.pi * i / max(1, r["volteos"])
            co.append(ME.cosas_pieza("volteo", *P(cx + math.cos(a) * 40, cy + math.sin(a) * 40), 7.5, 2.5, 3.2, animado=True))
        for i in range(min(16, r["gente"])):
            x, y, _, _ = r["montones"][i % max(1, len(r["montones"]))] if r["montones"] else (cx, cy, 0, 0)
            co.append(ME.cosas_pieza("obrero", *P(x + 5, y), 0.8, 0.8, 1.75 * 1.5, gente=True, animado=True, persona=i))
        return co
    for c in r["casas"]:
        co.append(ME.cosas_pieza("casa de fachada blanca y teja", *P(c[0], c[1]), c[3], c[4], c[5] * 3.4 + 2.5, math.cos(c[2]), math.sin(c[2])))
    for q in r["poligonos"]:
        pts = MU.pares(q["pts"])
        xs, ys = [a[0] for a in pts], [a[1] for a in pts]
        co.append(ME.cosas_pieza("edificio bajo", *P((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2), max(xs) - min(xs), max(ys) - min(ys), q["pisos"] * 3.4 + 1.2))
    sx, sy, sa = r["salon"]
    co.append(ME.cosas_pieza("salón cívico sobre pirámide de gradas", *P(sx, sy), SALON[1], SALON[0], 22.0, math.cos(sa), math.sin(sa), contiene=["gradas", "seis columnas", "frontón"]))
    ix, iy, ia = r["iglesia"]
    co.append(ME.cosas_pieza("iglesia con cúpula", *P(ix, iy), IGLESIA[1] - 8, IGLESIA[0] - 4, 24.0, math.cos(ia), math.sin(ia), contiene=["cúpula", "columnas", "arcos"]))
    co.append(ME.cosas_pieza("campanario", *P(ix + math.cos(ia) * 10 - math.sin(ia) * 9, iy + math.sin(ia) * 10 + math.cos(ia) * 9), 5.5, 5.5, 30.0))
    if r["mercado"]:
        mx, my, ma, mL, mW = r["mercado"]
        co.append(ME.cosas_pieza("mercado", *P(mx, my), mL, mW, 12.0, math.cos(ma), math.sin(ma)))
    for x, y, a in r["faroles"]:
        co.append(ME.cosas_pieza("farol", *P(x, y), 0.6, 1.4, 4.6))
    for x, y, a in r["bancas"]:
        co.append(ME.cosas_pieza("banca", *P(x, y), 1.9, 0.7, 0.9, math.cos(a), math.sin(a)))
    for x, y, a in r["puestos"]:
        co.append(ME.cosas_pieza("puesto", *P(x, y), 2.6, 1.8, 2.6, math.cos(a), math.sin(a)))
    for x, y, a in r["arboles"]:
        co.append(ME.cosas_pieza("árbol en maceta", *P(x, y), 4.5, 4.5, 6.0))
    for i in range(min(40, r["gente"])):
        b = (r["bancas"] or r["faroles"] or [[r["centro"][0], r["centro"][1], 0]])[i % max(1, len(r["bancas"] or r["faroles"] or [0]))]
        co.append(ME.cosas_pieza("gente", *P(b[0], b[1]), 0.5 * 1.5, 0.5 * 1.5, 1.75 * 1.5, gente=True, animado=True, persona=i))
    return co


def centro(pz, G):
    return pz["centro"][0], pz["centro"][1]


def elemento(pz, x, y):
    """El lugar de la pieza que se nombra: salon-civico 1, mercado 2, iglesia 3, plaza 4; otro: el paseo entero 0."""
    for ex, ey, i in pz.get("elementos", []):
        if math.hypot(ex - x, ey - y) < 1.5:
            return i
    return 0
