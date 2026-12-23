"""Pieza «faldacultivo»: el MANTO de la falda de un volcán a escala de kilómetros (esquema), genérico: parches de milpa
con surcos, potreros, bosque que se espesa hacia la cumbre, caminos de tierra y algún rancho; dentro de la línea del
bosque, solo zacate y escoria. Va debajo de otras piezas (la aldea, la cumbre): sus huellas llegan en `evitar`.

Todo lo que se coloca por parcelas se decide AQUÍ, una vez y determinista por `semilla` (los gates y el motor ven lo
mismo); motor.js (video/maqueta/piezas/faldacultivo.js) solo lo dibuja y siembra los árboles con la misma regla de
densidad (`densidad` abajo, la misma cuenta en el módulo).

Resuelta: {x, y, R (radio en unidades), um, evitar [[x, y, r]], cumbre [x, y] | None, linea (unidades), milpas, bosque,
semilla, parcelas [[x, y, la, lb, giro_rad, tipo (0 milpa · 1 potrero), tono 0–1]], caminos [[x0, y0, x1, y1, …]],
ranchos [[x, y, giro_rad]], vacas [[x, y, radio]], _lugares}."""
import math

TOPE_PARCELAS = 170
TOPE_RANCHOS = 30


class Azar:
    def __init__(self, semilla):
        self.s = (int(semilla) * 2654435761 + 97531) & 0xFFFFFFFF or 1

    def u(self):
        x = self.s
        x ^= (x << 13) & 0xFFFFFFFF
        x ^= x >> 17
        x ^= (x << 5) & 0xFFFFFFFF
        self.s = x & 0xFFFFFFFF
        return self.s / 4294967296.0

    def entre(self, a, b):
        return a + (b - a) * self.u()


def gradiente(d, linea, lejos):
    """0–1: cuánto se espesa el bosque a la distancia d de la cumbre (1 junto a la línea del bosque, 0 lejos).
    La misma cuenta en el módulo (`grad`)."""
    if lejos <= 0:
        return 0.0
    g = 1.0 - (d - linea) / lejos
    return max(0.0, min(1.0, g)) ** 0.9


def _dist_seg(x, y, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    h = min(1.0, max(0.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1e-9)))
    return math.hypot(x - ax - dx * h, y - ay - dy * h)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    cx, cy = float(l["x"]), float(l["y"])
    R = float(p.get("radio_m", 3000)) / um
    evitar = [[float(a), float(b), float(c)] for a, b, c in (p.get("evitar") or [])]
    cumbre = None
    if p.get("cumbre") is not None:
        lc = X.lugar(p["cumbre"], que + " → cumbre")
        cumbre = [float(lc["x"]), float(lc["y"])]
    elif evitar:
        e = max(evitar, key=lambda z: z[2])
        cumbre = [e[0], e[1]]
    linea = float(p.get("linea_bosque_m", 900)) / um
    milpas = max(0.0, min(1.0, float(p.get("milpas", 0.6))))
    bosque = max(0.0, min(1.0, float(p.get("bosque", 0.8))))
    ncam = max(0, min(6, int(p.get("caminos", 3))))
    nran = max(0, min(TOPE_RANCHOS, int(p.get("ranchos", 10))))
    nvac = max(0, min(30, int(p.get("vacas", 12))))
    semilla = int(p.get("semilla", 1))
    A = Azar(semilla)
    lejos = 0.0
    if cumbre:
        dcc = math.hypot(cx - cumbre[0], cy - cumbre[1])
        lejos = max(400.0 / um, 0.8 * (dcc + R - linea))

    def dcum(x, y):
        return math.hypot(x - cumbre[0], y - cumbre[1]) if cumbre else 1e9

    def libre(x, y, margen):
        if math.hypot(x - cx, y - cy) > R - margen:
            return False
        for ex, ey, er in evitar:
            if math.hypot(x - ex, y - ey) < er + margen:
                return False
        return True

    # ---- los caminos de tierra: salen de las huellas que no son la cumbre (las aldeas) o del borde, y suben serpenteando
    # hacia la cumbre hasta poco antes de la línea del bosque (nadie sube más: sin gente ni vehículos ahí)
    aldeas = [e for e in evitar if not (cumbre and abs(e[0] - cumbre[0]) < 1e-6 and abs(e[1] - cumbre[1]) < 1e-6)]
    caminos = []
    paso = max(25.0, R / 70.0)
    for i in range(ncam):
        rama = i >= 3 and caminos
        if rama:   # una rama que corre a lo largo de la falda desde la mitad de un camino
            base = caminos[(i - 3) % len(caminos)]
            k = max(1, (len(base) // 2) // 2) * 2
            x, y = base[k], base[k + 1]
            h0 = math.atan2(cumbre[1] - y, cumbre[0] - x) if cumbre else A.entre(0, 2 * math.pi)
            h0 += (math.pi / 2) * (1 if i % 2 else -1)
            sube = False
        elif aldeas:
            e = aldeas[i % len(aldeas)]
            a0 = math.atan2(cumbre[1] - e[1], cumbre[0] - e[0]) if cumbre else math.atan2(cy - e[1], cx - e[0])
            a0 += (i // len(aldeas)) * 0.55 * (1 if i % 2 == 0 else -1) + A.entre(-0.2, 0.2)
            x, y = e[0] + math.cos(a0) * (e[2] + 8), e[1] + math.sin(a0) * (e[2] + 8)
            h0, sube = a0, True
        else:
            ac = math.atan2(cumbre[1] - cy, cumbre[0] - cx) if cumbre else 0.0
            a0 = ac + math.pi + (i - (ncam - 1) / 2) * 0.7
            x, y = cx + math.cos(a0) * R * 0.96, cy + math.sin(a0) * R * 0.96
            h0, sube = a0 + math.pi, True
        pts = [x, y]
        fase = A.entre(0, 6.3)
        largo = (0.45 if rama else 1.6) * R
        s = 0.0
        while s < largo:
            if sube and cumbre:
                h = math.atan2(cumbre[1] - y, cumbre[0] - x)
            else:
                h = h0
            h += 0.6 * math.sin(s / (9 * paso) + fase) + 0.25 * math.sin(s / (3.1 * paso) + 2 * fase)
            nx, ny = x + math.cos(h) * paso, y + math.sin(h) * paso
            if math.hypot(nx - cx, ny - cy) > R * 0.985:
                break
            if cumbre and dcum(nx, ny) < linea + 160 / um:
                break
            if any(math.hypot(nx - ex, ny - ey) < er + 4 for ex, ey, er in evitar):
                break
            x, y = nx, ny
            pts += [round(x, 1), round(y, 1)]
            s += paso
        if len(pts) >= 6:
            pts[0], pts[1] = round(pts[0], 1), round(pts[1], 1)
            caminos.append(pts)

    def cerca_camino(x, y, r):
        for c in caminos:
            for j in range(0, len(c) - 3, 2):
                if _dist_seg(x, y, c[j], c[j + 1], c[j + 2], c[j + 3]) < r:
                    return True
        return False

    # ---- las parcelas: una rejilla movida; cada celda es milpa, potrero o queda de monte (bosque o rastrojo)
    cel = max(150.0, min(320.0, R / 13.0 * um)) / um
    parcelas = []
    n = int(R / cel) + 1
    celdas = [(i, j) for i in range(-n, n + 1) for j in range(-n, n + 1)]
    celdas.sort(key=lambda q: q[0] * q[0] + q[1] * q[1])
    for i, j in celdas:
        if len(parcelas) >= TOPE_PARCELAS:
            break
        x = cx + (i + A.entre(-0.3, 0.3)) * cel
        y = cy + (j + A.entre(-0.3, 0.3)) * cel
        r1, r2, r3, r4, r5 = A.u(), A.u(), A.u(), A.u(), A.u()
        if not libre(x, y, cel * 0.5):
            continue
        d = dcum(x, y)
        if cumbre and d < linea + cel * 0.7:
            continue
        g = gradiente(d, linea, lejos) if cumbre else 0.3
        p_bos = bosque * (0.12 + 0.88 * g)
        if r1 < p_bos:
            continue
        p_mil = milpas * (1 - 0.6 * g)
        p_pot = 0.45 * (1 - 0.5 * g)
        tot = p_mil + p_pot + 0.25
        if r2 * tot < p_mil:
            tipo = 0
        elif r2 * tot < p_mil + p_pot:
            tipo = 1
        else:
            continue
        giro = (math.atan2(cumbre[1] - y, cumbre[0] - x) + math.pi / 2 if cumbre else 0.0) + (r3 - 0.5) * 0.7
        la, lb = cel * (0.55 + 0.3 * r4), cel * (0.45 + 0.3 * r5)
        for _ in range(2):
            if cerca_camino(x, y, max(la, lb) * 0.55 + 7 / um):
                la, lb = la * 0.7, lb * 0.7
        if cerca_camino(x, y, max(la, lb) * 0.55 + 7 / um):
            continue
        parcelas.append([round(x, 1), round(y, 1), round(la, 1), round(lb, 1), round(giro, 3), tipo, round(A.u(), 3)])

    # ---- ranchos (junto a una parcela, del lado del camino si hay) y vacas (en los potreros)
    ranchos, vacas = [], []
    orden = sorted(range(len(parcelas)), key=lambda k: A.u())
    for k in orden:
        if len(ranchos) >= nran:
            break
        x, y, la, lb, gr = parcelas[k][:5]
        rx, ry = x + math.cos(gr) * (la / 2 + 9 / um), y + math.sin(gr) * (la / 2 + 9 / um)
        if libre(rx, ry, 8 / um) and not cerca_camino(rx, ry, 6 / um) and (not cumbre or dcum(rx, ry) > linea + 300 / um):
            ranchos.append([round(rx, 1), round(ry, 1), round(gr + A.entre(-0.2, 0.2), 3)])
    pot = [q for q in parcelas if q[5] == 1]
    for k in range(min(nvac, 3 * len(pot))):
        q = pot[k % len(pot)] if pot else None
        if not q:
            break
        rr = min(q[2], q[3]) * 0.3
        vacas.append([round(q[0] + A.entre(-rr, rr), 1), round(q[1] + A.entre(-rr, rr), 1), round(rr * 0.5, 1)])

    # ---- los lugares que se nombran
    lug = {}

    def pon(i, nombre, x, y, peso):
        lug[i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}

    mil = [q for q in parcelas if q[5] == 0]
    if mil:
        q = min(mil, key=lambda z: math.hypot(z[0] - cx, z[1] - cy))
        pon("milpa", "Milpas", q[0], q[1], 0.6)
    if pot:
        q = min(pot, key=lambda z: math.hypot(z[0] - cx, z[1] - cy))
        pon("potrero", "Potrero", q[0], q[1], 0.4)
    if cumbre:
        a = math.atan2(cy - cumbre[1], cx - cumbre[0])
        for i, nombre, dd, peso in (("linea-bosque", "Línea del bosque", linea, 0.5),
                                    ("bosque", "Bosque de la falda", linea + 260 / um, 0.6)):
            x, y = cumbre[0] + math.cos(a) * dd, cumbre[1] + math.sin(a) * dd
            if math.hypot(x - cx, y - cy) <= R:
                pon(i, nombre, x, y, peso)
    if caminos:
        c = caminos[0]
        m = (len(c) // 4) * 2
        pon("camino", "Camino de tierra", c[m], c[m + 1], 0.4)
    pon("falda", "Falda", cx, cy, 0.5)

    return {"x": round(cx, 2), "y": round(cy, 2), "R": round(R, 2), "um": um, "evitar": evitar, "cumbre": cumbre,
            "linea": round(linea, 2), "lejos": round(lejos, 2), "milpas": milpas, "bosque": bosque, "semilla": semilla,
            "parcelas": parcelas, "caminos": caminos, "ranchos": ranchos, "vacas": vacas, "usa": ["vaca"],
            "_lugares": lug}


def centro(pz, G):
    return pz["x"], pz["y"]

