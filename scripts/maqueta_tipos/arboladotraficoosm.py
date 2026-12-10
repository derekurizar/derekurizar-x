"""Pieza «arboladotraficoosm»: el arbolado de calle y el tráfico de un lugar real, montados SOLO sobre el trazo de
OpenStreetMap del set (capas `calles` y `edificios`). No dibuja calles ni edificios (los ponen `calles` y `edificios`):
pone lo que vive A LO LARGO de ellas:

- árboles de calle en hilera a cada lado de las vías de las clases pedidas: doble hilera en primarias y secundarias, una
  en terciarias, espaciados en residenciales (más chicos y de otro tono que los árboles de una cobertura por celdas);
  cada uno con su alcorque;
- jardineras con arbustos al borde de las vías peatonales;
- luminarias en primarias y secundarias (encendidas de noche);
- carros que circulan en ambos sentidos por las clases pedidas (nunca por peatonales), ilustrativos y sin cifra; con
  tope, el tope se reparte entre todos los tramos (no se lo come el bulevar más largo). Con `tamano` ≥ 3 (el mapa de
  lejos), por defecto carros claros y árboles de un verde claro propio, más bajos (`carros_color`, `arboles_tono`).

LA REGLA DEL LUGAR: nada pisa un edificio de OSM (holgura ≥ 1.5 m al polígono) ni otra calle (≥ su media calzada + un
margen), y los carros quedan fuera de `evitar_nucleo_radio_m` alrededor de `lugar`. Nada va dentro de la huella
(`_recorte`) de una pieza que va ANTES en la lista del mundo (el trébol con `recorte_vias`): ahí la calle de OSM no se
dibuja y la pieza trae sus propias vías y su tráfico.

Publica `_lugares` (centro, bulevar y bulevar-1…3: los tramos de tráfico más largos), `_caminos`
(trafico-<id>-1…3) y `_cosas` (arboledas por celda, jardineras, luminarias y carros)."""
import math
import random

import maqueta_escena as ME
from maqueta_tipos import _mundo as MU

CLASES = ("autopista", "primaria", "secundaria", "terciaria", "residencial", "peatonal")
ANCHO = {"autopista": 20.0, "primaria": 14.0, "secundaria": 11.0, "terciaria": 9.0, "residencial": 7.0, "peatonal": 4.0}
CEL = 25.0


def _muestrear(pts, paso, s0=0.0):
    """Puntos cada `paso` m a lo largo de la polilínea: (x, y, dx, dy)."""
    out, s, sig = [], 0.0, s0
    for a, b in zip(pts, pts[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L < 1e-6:
            continue
        dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        while sig <= s + L:
            f = sig - s
            out.append((a[0] + dx * f, a[1] + dy * f, dx, dy))
            sig += paso
        s += L
    return out


class _Rejilla:
    def __init__(self):
        self.c = {}

    def meter(self, x0, y0, x1, y1, obj):
        for i in range(int(math.floor(x0 / CEL)), int(math.floor(x1 / CEL)) + 1):
            for j in range(int(math.floor(y0 / CEL)), int(math.floor(y1 / CEL)) + 1):
                self.c.setdefault((i, j), []).append(obj)

    def cerca(self, x, y):
        return self.c.get((int(math.floor(x / CEL)), int(math.floor(y / CEL))), ())


def resolver(p, X, que):
    S = X.S
    if S.escala != "ciudad":
        raise X.m3.Falla("M3D2", "%s: el arbolado y el tráfico salen de la traza de OpenStreetMap de un set de ciudad (este mundo es %s)" % (que, S.escala))
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p.get("lugar") or "ciudad-cayala", que + " → lugar")
    cx, cy = l["x"] * um, l["y"] * um
    R = float(p.get("radio_m") or 900)
    a_cl = list(p.get("arboles_clases") or ["primaria", "secundaria", "terciaria", "residencial"])
    c_cl = list(p.get("carros_clases") if p.get("carros_clases") is not None else ["primaria", "secundaria"])
    for c in a_cl + c_cl:
        if c not in CLASES:
            raise X.m3.Falla("M3D2", "%s: clase de calle «%s» desconocida (valen: %s)" % (que, c, ", ".join(CLASES)))
    if "peatonal" in c_cl:
        raise X.m3.Falla("M3D2", "%s: los carros no van por las vías peatonales (quita «peatonal» de carros_clases)" % que)
    sep = float(p.get("arboles_sep_m") or 14)
    amax = int(p.get("arboles_max") if p.get("arboles_max") is not None else 1500)
    dens = float(p.get("carros_densidad") if p.get("carros_densidad") is not None else 0.5)
    cmax = int(p.get("carros_max") if p.get("carros_max") is not None else 120)
    nucleo = float(p.get("evitar_nucleo_radio_m") or 0)
    tam = float(p.get("tamano") or 1)
    sem = int(p.get("semilla") or 1)
    # el aspecto (sin cifra): «auto» deja lo de siempre de cerca y, con tamano ≥ 3 (el mapa desde lejos), carros claros
    # que se leen sobre el asfalto y árboles de calle de un verde claro propio, más bajos que la copa de una cobertura
    ccol = str(p.get("carros_color") or "auto")
    aton = str(p.get("arboles_tono") or "auto")
    if ccol not in ("auto", "estilo", "claro", "variado"):
        raise X.m3.Falla("M3D2", "%s: carros_color «%s» desconocido (valen: auto, estilo, claro, variado)" % (que, ccol))
    if aton not in ("auto", "oliva", "claro"):
        raise X.m3.Falla("M3D2", "%s: arboles_tono «%s» desconocido (valen: auto, oliva, claro)" % (que, aton))
    if ccol == "auto":
        ccol = "claro" if tam >= 3 else "estilo"
    if aton == "auto":
        aton = "claro" if tam >= 3 else "oliva"
    rnd = random.Random(sem * 6151 + 17)
    calles = MU.capa(X, "calles", que)["calles"]
    eds = MU.capa(X, "edificios", que)["edificios"]
    # LA HUELLA DE OTRAS PIEZAS (2026-12-08): donde una pieza que va antes trae sus propias vías y publica su `_recorte` (el
    # trébol con `recorte_vias`, un nudo con `recortar_calles`), `calles` no dibuja la calle de OSM: aquí tampoco va nada
    # sobre ella (ni carros sobre el pasto, ni árboles, ni luminarias)
    rec = MU.recortes(X, p.get("id"))
    libre_rec = (lambda x, y: not MU.en_zona(rec, x / um, y / um)) if rec else (lambda x, y: True)
    dentro = lambda x, y, m=0.0: math.hypot(x - cx, y - cy) <= R - m and libre_rec(x, y)

    # ---- índices: los edificios y las calles cerca
    rE, rC = _Rejilla(), _Rejilla()
    for e in eds:
        pts = [(e[k], e[k + 1]) for k in range(1, len(e) - 1, 2)]
        if len(pts) < 3:
            continue
        xs, ys = [q[0] for q in pts], [q[1] for q in pts]
        if math.hypot(max(abs(min(xs) - cx), abs(max(xs) - cx)), max(abs(min(ys) - cy), abs(max(ys) - cy))) > R * 1.5 + 200:
            continue
        rE.meter(min(xs) - 4, min(ys) - 4, max(xs) + 4, max(ys) + 4, (pts, min(xs), max(xs), min(ys), max(ys)))
    cerca = []
    for c in calles:
        pts = c["puntos"]
        if len(pts) < 2 or min(math.hypot(q[0] - cx, q[1] - cy) for q in pts) > R + 40:
            continue
        cerca.append(c)
        h = ANCHO.get(c["clase"], 7.0) / 2
        for a, b in zip(pts, pts[1:]):
            rC.meter(min(a[0], b[0]) - h - 3, min(a[1], b[1]) - h - 3, max(a[0], b[0]) + h + 3, max(a[1], b[1]) + h + 3, (a, b, h))

    def libre_ed(x, y, m):
        for pts, x0, x1, y0, y1 in rE.cerca(x, y):
            if x < x0 - m or x > x1 + m or y < y0 - m or y > y1 + m:
                continue
            if MU.dentro_pol(x, y, pts) or MU.dist_linea(x, y, pts + pts[:1]) < m:
                return False
        return True

    def libre_calle(x, y, m):
        for a, b, h in rC.cerca(x, y):
            if MU.dist_linea(x, y, [a, b]) < h + m:
                return False
        return True

    ocup = _Rejilla()

    def libre_cosa(x, y, d):
        return all(math.hypot(x - q[0], y - q[1]) >= d for q in ocup.cerca(x, y))

    def ocupar(x, y):
        ocup.meter(x, y, x, y, (x, y))

    # ---- los árboles de calle: hileras a cada lado (doble en primarias y secundarias)
    reglas = {"autopista": (1.0, [2.2]), "primaria": (0.85, [2.0, 5.2]), "secundaria": (0.9, [1.9, 5.0]),
              "terciaria": (1.0, [1.8]), "residencial": (1.8, [1.6]), "peatonal": (1.2, [1.4])}
    orden_cl = ["primaria", "secundaria", "autopista", "terciaria", "peatonal", "residencial"]
    arboles = []
    for cl in orden_cl:
        if cl not in a_cl:
            continue
        f, filas = reglas[cl]
        paso = sep * f
        w = ANCHO[cl]
        cand = []
        for c in cerca:
            if c["clase"] != cl:
                continue
            for x, y, dx, dy in _muestrear(c["puntos"], paso, paso * (0.3 + 0.4 * rnd.random())):
                for n, o in enumerate(filas):
                    for lado in (-1, 1):
                        sh = (paso / 2) if n == 1 else 0.0      # la segunda hilera, a tresbolillo
                        ox, oy = x + dx * sh - dy * (w / 2 + o) * lado, y + dy * sh + dx * (w / 2 + o) * lado
                        cand.append((ox, oy, n))
        rnd.shuffle(cand) if cl == "residencial" else None
        for ox, oy, n in cand:
            if len(arboles) >= amax:
                break
            if not dentro(ox, oy) or not libre_cosa(ox, oy, 4.0) or not libre_calle(ox, oy, 0.9) or not libre_ed(ox, oy, 2.2):
                continue
            ocupar(ox, oy)
            forma = 1 if (cl in ("primaria", "secundaria") and n == 1) else 0
            arboles.append([round(ox / um, 2), round(oy / um, 2), round(rnd.random() * 6.283, 2), round(0.82 + 0.3 * rnd.random(), 2),
                            forma, orden_cl.index(cl)])
    # ---- jardineras al borde de las vías peatonales
    jard = []
    if p.get("jardineras", True):
        for c in cerca:
            if c["clase"] != "peatonal":
                continue
            lado = 1
            for x, y, dx, dy in _muestrear(c["puntos"], 11.0, 4.0 + 4 * rnd.random()):
                o = ANCHO["peatonal"] / 2 + 0.9
                jx, jy = x - dy * o * lado, y + dx * o * lado
                lado = -lado
                if len(jard) >= 160 or not dentro(jx, jy) or not libre_cosa(jx, jy, 3.0) or not libre_calle(jx, jy, 0.5) or not libre_ed(jx, jy, 1.4):
                    continue
                ocupar(jx, jy)
                jard.append([round(jx / um, 2), round(jy / um, 2), round(math.atan2(dy, dx), 3)])
    # ---- luminarias a lo largo de primarias y secundarias
    lum = []
    if p.get("luminarias", True):
        for c in cerca:
            if c["clase"] not in ("primaria", "secundaria"):
                continue
            w, lado = ANCHO[c["clase"]], 1
            for x, y, dx, dy in _muestrear(c["puntos"], 32.0, 8.0 + 10 * rnd.random()):
                o = w / 2 + 0.5
                lx, ly = x - dy * o * lado, y + dx * o * lado
                ang = math.atan2(dx * lado, -dy * lado) + math.pi   # el brazo mira a la calzada
                lado = -lado
                if len(lum) >= 260 or not dentro(lx, ly) or not libre_cosa(lx, ly, 2.0) or not libre_calle(lx, ly, 0.3) or not libre_ed(lx, ly, 1.0):
                    continue
                ocupar(lx, ly)
                lum.append([round(lx / um, 2), round(ly / um, 2), round(ang, 3)])

    # ---- el tráfico: tramos de las clases pedidas dentro del radio y fuera del núcleo
    tramos = []
    for c in cerca:
        if c["clase"] not in c_cl:
            continue
        cur = []
        for q in _muestrear(c["puntos"], 4.0) + [None]:
            ok = q is not None and dentro(q[0], q[1], 2) and (nucleo <= 0 or math.hypot(q[0] - cx, q[1] - cy) > nucleo)
            if ok:
                cur.append((q[0], q[1]))
            else:
                if len(cur) >= 10:
                    tramos.append({"clase": c["clase"], "nombre": c.get("nombre") or "", "m": cur})
                cur = []
    for t_ in tramos:
        t_["L"] = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(t_["m"], t_["m"][1:]))
    tramos.sort(key=lambda t_: -t_["L"])
    carros = []
    # cuántos pide cada tramo (en seco, con una copia del azar: si caben todos, el reparto es el de siempre)
    seco, pide = random.Random(), []
    seco.setstate(rnd.getstate())
    for t_ in tramos:
        n = int(round(dens * t_["L"] / 40.0 * (1.0 if t_["clase"] in ("primaria", "autopista") else 0.7)))
        if dens > 0 and n == 0 and t_["L"] > 60 and seco.random() < dens:
            n = 1
        pide.append(n)
    if sum(pide) <= cmax:
        for k, t_ in enumerate(tramos):
            n = int(round(dens * t_["L"] / 40.0 * (1.0 if t_["clase"] in ("primaria", "autopista") else 0.7)))
            if dens > 0 and n == 0 and t_["L"] > 60 and rnd.random() < dens:
                n = 1
            for j in range(n):
                carros.append([k, 1 if j % 2 == 0 else -1, round(rnd.random() * t_["L"], 1), round(0.85 + 0.3 * rnd.random(), 3)])
    else:
        # con tope: el tope se reparte entre TODOS los tramos (uno a cada uno que lo pidió, el resto en proporción), así
        # el tráfico llena cada primaria y secundaria del cuadro y no se lo come el bulevar más largo
        cuota = [0] * len(tramos)
        for k in range(len(tramos)):
            if pide[k] > 0 and sum(cuota) < cmax:
                cuota[k] = 1
        resto = cmax - sum(cuota)
        falta = [max(0, pide[k] - cuota[k]) for k in range(len(tramos))]
        tf = sum(falta)
        if resto > 0 and tf > 0:
            frac = []
            for k in range(len(tramos)):
                q = falta[k] * resto / tf
                cuota[k] += int(q)
                frac.append((q - int(q), -k))
            for _, mk in sorted(frac, reverse=True)[:cmax - sum(cuota)]:
                cuota[-mk] += 1
        for k, t_ in enumerate(tramos):
            for j in range(cuota[k]):
                carros.append([k, 1 if j % 2 == 0 else -1, round(rnd.random() * t_["L"], 1), round(0.85 + 0.3 * rnd.random(), 3)])
    vel = float(p.get("vel_kmh") or 35) / 3.6

    lug = {"centro": ("Centro", cx, cy, 0.6)}
    caminos = {}
    for k, t_ in enumerate(tramos[:3]):
        m = t_["m"][len(t_["m"]) // 2]
        lug["bulevar-%d" % (k + 1)] = (t_["nombre"] or "Bulevar", m[0], m[1], 0.5)
        if k == 0:
            lug["bulevar"] = (t_["nombre"] or "Bulevar", m[0], m[1], 0.5)
        caminos["trafico-%s-%d" % (p.get("id") or "arbolado", k + 1)] = [[round(q[0] / um, 2), round(q[1] / um, 2)] for q in t_["m"][::2]]

    r = {"centro": [round(cx / um, 2), round(cy / um, 2)], "x": round(cx / um, 2), "y": round(cy / um, 2), "radio_m": R,
         "tamano": tam, "semilla": sem, "carros_color": ccol, "arboles_tono": aton, "vel": round(vel, 3), "arboles": arboles, "jardineras": jard, "luminarias": lum,
         "tramos": [{"clase": t_["clase"], "pts": [round(v / um, 2) for q in t_["m"] for v in q], "L": round(t_["L"], 1),
                     "carril": round(ANCHO[t_["clase"]] / 4, 2)} for t_ in tramos],
         "carros": carros}
    r["_lugares"] = {k: {"nombre": a[0], "x": round(a[1] / um, 2), "y": round(a[2] / um, 2), "peso": a[3]} for k, a in lug.items()}
    if caminos:
        r["_caminos"] = caminos
    r["_cosas"] = _cosas(r, um)
    return r


def _cosas(r, um):
    tam = r["tamano"]
    co = ME.agrupar([(a[0], a[1]) for a in r["arboles"]], 40.0 / um, lambda q: "árboles de calle", 4.6 * tam, 3.0 * tam, um)
    for x, y, a in r["jardineras"]:
        co.append(ME.cosas_pieza("jardinera", x, y, 2.6, 1.1, 1.2, math.cos(a), math.sin(a)))
    for x, y, a in r["luminarias"]:
        co.append(ME.cosas_pieza("luminaria", x, y, 0.5, 1.6, 8.0))
    for i, (k, sg, s0, v) in enumerate(r["carros"]):
        t_ = r["tramos"][k]
        j = (int(s0) // 4) % max(1, len(t_["pts"]) // 2)
        co.append(ME.cosas_pieza("carro", t_["pts"][2 * j], t_["pts"][2 * j + 1], 4.4 * tam, 1.8 * tam, 1.5 * tam, animado=True))
    return co


def centro(pz, G):
    return pz["centro"][0], pz["centro"][1]
