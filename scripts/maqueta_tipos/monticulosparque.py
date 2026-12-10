"""Pieza «monticulosparque»: un parque arqueológico de lomas prehispánicas de tierra dentro de la ciudad, centrado en `lugar`
y girado por `rumbo` (u: hacia `rumbo`; v: a su izquierda; la entrada queda del lado −u). El predio es un rectángulo de
`area_ha` con proporción 1.3 : 1 (genérico: no afirma el contorno real de ningún parque).

Dentro: `monticulos` lomas de tierra redondeadas y truncadas (sin la parte de arriba), de alturas que van del 30 % al 100 %
de `alto_max_m`; las primeras se agrupan alrededor de dos plazas niveladas y las demás se reparten con `semilla`, lejos del
sendero central y de la cerca. Todo ilustrativo: ni la disposición, ni el número, ni las alturas son las de un sitio real.

Publica sus LUGARES («<id>.<lugar>»): monticulo-1 … monticulo-N (la cima, con `lev`; numerados desde la entrada hacia
adentro: es el orden en que se encienden), entrada (el portón) y centro.
`_recorte`: el predio (las calles no se dibujan dentro).
Resuelta: {x, y, rumbo, Lu, Lv (m), mont: [[u, v, ra, rb, rot, alto, cima]], plazas: [[u, v, ra, rb, rot]], senderos,
cerca, arboles, visitantes, encendido, encender_s, encender_dur, semilla}."""
import math
import random

ASPECTO = 1.3          # largo / ancho del predio
BORDE_M = 16.0         # franja libre junto a la cerca (el sendero perimetral)
PASILLO_M = 9.0        # medio ancho libre del sendero central (v = 0)


def _tam(p):
    A = float(p.get("area_ha", 10.0)) * 1e4
    Lu = math.sqrt(A * ASPECTO)
    return Lu, A / Lu


def _disposicion(p, Lu, Lv):
    """→ (montículos, plazas) en metros locales: [u, v, ra, rb, rot, alto, cima] y [u, v, ra, rb, rot]."""
    n = int(p.get("monticulos", 9))
    H = float(p.get("alto_max_m", 12.0))
    rnd = random.Random(int(p.get("semilla", 1)) * 7919 + 13)
    k = min(1.6, max(0.55, math.sqrt(Lu * Lv / 1e5)))          # el tamaño de las lomas sigue al del predio (10 ha = 1)
    hu, hv = Lu / 2 - BORDE_M, Lv / 2 - BORDE_M
    plazas = [[0.2 * Lu, 0.25 * Lv, 26 * k, 19 * k, 0.0], [-0.14 * Lu, -0.27 * Lv, 21 * k, 16 * k, 0.0]]
    M = []

    def libre(u, v, ra, rb):
        r = max(ra, rb)
        if abs(u) + 0 > hu - r * 0.9 or abs(v) > hv - r * 0.9:
            return False
        if abs(v) < PASILLO_M + r * 0.95 and u > -Lu / 2 + 6:
            return False
        for q in M:
            if math.hypot(q[0] - u, q[1] - v) < (max(q[2], q[3]) + r) * 0.92:
                return False
        for q in plazas:
            if abs(u - q[0]) < q[2] * 0.75 and abs(v - q[1]) < q[3] * 0.75:
                return False
        return True

    # el conjunto mayor (tipo «acrópolis»): una loma larga y alta al fondo de la plaza 1, otras dos a sus lados
    # y el conjunto menor alrededor de la plaza 2. Si no cabe (predio chico), se salta.
    pl1, pl2 = plazas
    grupo = [
        (pl1[0] + pl1[2] + 15 * k, pl1[1], 26 * k, 15 * k, math.pi / 2, 1.0),
        (pl1[0], pl1[1] + pl1[3] + 11 * k, 20 * k, 11 * k, 0.0, 0.62),
        (pl1[0], pl1[1] - pl1[3] - 11 * k, 18 * k, 11 * k, 0.0, 0.55),
        (pl2[0] - pl2[2] - 12 * k, pl2[1], 17 * k, 12 * k, math.pi / 2, 0.72),
        (pl2[0] + 4 * k, pl2[1] - pl2[3] - 10 * k, 16 * k, 10 * k, 0.15, 0.45),
        (pl1[0] - pl1[2] - 10 * k, pl1[1] + 6 * k, 12 * k, 10 * k, 0.4, 0.38),
    ]
    for (u, v, ra, rb, rot, fh) in grupo:
        if len(M) >= n:
            break
        if libre(u, v, ra, rb):
            M.append([u, v, ra, rb, rot, H * fh, 0.38 + 0.18 * rnd.random()])
    intento = 0
    while len(M) < n and intento < 4000:
        intento += 1
        ra = (10 + 12 * rnd.random()) * k
        rb = ra * (0.6 + 0.4 * rnd.random())
        u = (rnd.random() * 2 - 1) * hu
        v = (rnd.random() * 2 - 1) * hv
        if libre(u, v, ra, rb):
            M.append([u, v, ra, rb, rnd.random() * math.pi, H * (0.3 + 0.5 * rnd.random()), 0.3 + 0.25 * rnd.random()])
    # numerados desde la entrada (−u) hacia adentro: el orden en que se encienden
    M.sort(key=lambda q: math.hypot(q[0] + Lu / 2, q[1]))
    return [[round(x, 3) for x in q] for q in M], [[round(x, 3) for x in q] for q in plazas]


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    Lu, Lv = _tam(p)
    mont, plazas = _disposicion(p, Lu, Lv)
    pedidos = int(p.get("monticulos", 9))
    if len(mont) < pedidos:
        X.avisos.append("%s: caben %d de los %d montículos pedidos en %.1f ha" % (que, len(mont), pedidos, float(p.get("area_ha", 10))))
    r = {"x": round(l["x"], 3), "y": round(l["y"], 3), "rumbo": float(p.get("rumbo", 0) or 0), "Lu": round(Lu, 3),
         "Lv": round(Lv, 3), "M": 1.0 / um, "mont": mont, "plazas": plazas,
         "senderos": bool(p.get("senderos", True)), "cerca": bool(p.get("cerca", True)),
         "arboles": float(p.get("arboles", 0.5)), "visitantes": int(p.get("visitantes", 6)),
         "encendido": float(p.get("encendido", 0.0)),
         "encender_s": (None if p.get("encender_s") is None else float(p["encender_s"])),
         "encender_dur": float(p.get("encender_dur", 3.0)), "semilla": int(p.get("semilla", 1))}
    ang = math.radians(r["rumbo"])
    ux, uy = math.cos(ang), math.sin(ang)

    def W(u, v):
        return round(r["x"] + (u * ux - v * uy) / um, 3), round(r["y"] + (u * uy + v * ux) / um, 3)
    r["_lugares"] = {}
    for i, q in enumerate(mont):
        x, y = W(q[0], q[1])
        r["_lugares"]["monticulo-%d" % (i + 1)] = {"nombre": "Montículo %d" % (i + 1), "x": x, "y": y,
                                                   "peso": round(0.4 + 0.4 * q[5] / max(1e-6, float(p.get("alto_max_m", 12))), 3),
                                                   "lev": round(q[5] / um, 3)}
    x, y = W(-Lu / 2, 0.0)
    r["_lugares"]["entrada"] = {"nombre": "Entrada", "x": x, "y": y, "peso": 0.5}
    r["_lugares"]["centro"] = {"nombre": "Parque", "x": r["x"], "y": r["y"], "peso": 0.8}
    hu, hv = Lu / 2 + 2, Lv / 2 + 2
    pol = []
    for (u, v) in ((-hu, -hv), (hu, -hv), (hu, hv), (-hu, hv)):
        pol.extend(W(u, v))
    r["_recorte"] = [{"poligono": [round(c, 2) for c in pol]}]
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def elemento(pz, x, y):
    """El montículo en ese lugar (0 = el primero, el de la entrada); otro lugar: −1 (el parque entero)."""
    ang = math.radians(pz.get("rumbo", 0))
    ux, uy, M = math.cos(ang), math.sin(ang), pz.get("M", 1.0)
    mejor, dm = -1, 1e18
    for i, q in enumerate(pz.get("mont", [])):
        mx = pz["x"] + (q[0] * ux - q[1] * uy) * M
        my = pz["y"] + (q[0] * uy + q[1] * ux) * M
        d = math.hypot(mx - x, my - y)
        if d < max(q[2], q[3]) * M * 1.3 and d < dm:
            mejor, dm = i, d
    return mejor


def huella_m(pz):
    """Medio largo, medio ancho (m) del predio y el rumbo en radianes."""
    return pz.get("Lu", 365) / 2.0, pz.get("Lv", 277) / 2.0, math.radians(pz.get("rumbo", 0))
