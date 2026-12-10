"""Pieza «filaperiferico»: el Anillo Periférico de la capital sobre su trazo de OpenStreetMap (capa `calles` de un set de
ciudad: las vías «Anillo Periférico» de clase autopista), leído como autopista, y sobre él una FILA de motos y carros
QUIETOS, defensa con defensa, que se llena de un extremo del tramo al otro (fase «llenar»).

Del set salen las dos calzadas (OSM las trae como dos vías de un sentido, cosidas extremo con extremo): la más larga es la
calzada A (de «inicio» a «fin») y la que corre junto a ella en sentido contrario, la B. Cada calzada lleva
`carriles_por_sentido` carriles de CARRIL m con su acotamiento; si las dos no caben con su mediana en el hueco que dejan los
ejes de OSM, cada una se corre hacia afuera lo justo (nunca se encima una en la otra). La MEDIANA (franja con bordillo y
barrera) va entre las dos donde corren juntas (menos de JUNTAS m entre bordes); donde se separan (un nudo), cada calzada
lleva su propio bordillo. Donde la vía pasa por un puente tendido del set (m503: `_tablero.py`), sus carriles llevan la
altura del tablero por punto: la fila cruza por arriba, no por el fondo del barranco.

Los vehículos no viajan resueltos: los coloca motor.js de forma determinista (la semilla, el largo de cada uno) sobre los
caminos que esta pieza publica. Aquí solo va el trazo.

Publica:
- `_caminos`: «<id>.carril-1…N» (calzada A, el 1 junto a la mediana) y «<id>.carril-N+1…2N» (calzada B), en el sentido
  de la marcha; con `sentidos: uno`, solo los de A.
- `_lugares`: inicio, fin (los extremos del tramo, en el sentido de A) y centro (la mitad del tramo).
Resuelta: {vias: [{eje, carriles: [nombres], sentido: ±1}], ancho, carril, n, mediana: [[[xa, ya, xb, yb], …], …],
barrera: [[[x, y], …], …], puentes, prop_motos, largo_moto, largo_carro, separacion, llenar, desde, faros, semilla}."""
import math

import maqueta_escena as ME
from maqueta_tipos import _mundo as MU
from maqueta_tipos import _tablero as TB
from maqueta_tipos.esquema import cadena, desplazar

NOMBRE = "Anillo Periférico"
CARRIL = 3.5           # m por carril (genérico: la referencia no confirma cuántos ni de qué ancho)
SH_IN, SH_OUT = 0.6, 1.2   # acotamientos: junto a la mediana y afuera
MEDIANA = 3.0          # m entre las dos calzadas cuando hay que abrirles sitio
JUNTAS = 24.0          # m entre bordes interiores: más que esto, las calzadas van separadas (sin mediana común)
PASO = 6.0             # m entre muestras del trazo


def _largo(c):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(c, c[1:]))


def _cadenas(segs):
    """Segmentos [[x, y], …] (un sentido cada uno) → cadenas cosidas por sus extremos, de la más larga a la más corta."""
    segs = [[tuple(q) for q in s] for s in segs if len(s) >= 2]
    ini, fines = {}, {s[-1] for s in segs}
    for i, s in enumerate(segs):
        ini.setdefault(s[0], []).append(i)
    usados, out = set(), []
    for i in [i for i, s in enumerate(segs) if s[0] not in fines] + list(range(len(segs))):
        if i in usados:
            continue
        usados.add(i)
        c = list(segs[i])
        while True:
            nx = [j for j in ini.get(c[-1], []) if j not in usados]
            if not nx:
                break
            usados.add(nx[0])
            c += segs[nx[0]][1:]
        out.append(c)
    return sorted(out, key=_largo, reverse=True)


def _densa(pts, paso):
    out = []
    for a, b in zip(pts, pts[1:]):
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(math.ceil(d / paso)))
        out += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k)]
    out.append(tuple(pts[-1]))
    return out


def _cerca(c, x, y):
    """El punto de la polilínea c más cercano a (x, y) → (distancia, px, py)."""
    m = (1e18, x, y)
    for a, b in zip(c, c[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        h = min(1.0, max(0.0, ((x - a[0]) * dx + (y - a[1]) * dy) / ((dx * dx + dy * dy) or 1e-9)))
        px, py = a[0] + dx * h, a[1] + dy * h
        d = math.hypot(x - px, y - py)
        if d < m[0]:
            m = (d, px, py)
    return m


def _suavizar(v, r):
    n = len(v)
    return [sum(v[max(0, i - r):min(n, i + r + 1)]) / (min(n, i + r + 1) - max(0, i - r)) for i in range(n)]


def _abrir(c, otra, W, med):
    """La calzada c corrida hacia afuera de `otra` lo justo para que las dos quepan con su mediana (0 donde ya caben)."""
    if otra is None:
        return [list(q) for q in c]
    off, dirs = [], []
    for x, y in c:
        d, px, py = _cerca(otra, x, y)
        o = max(0.0, (med + W - d) / 2) if d < W + med + JUNTAS else 0.0
        off.append(o)
        dirs.append(((x - px) / d, (y - py) / d) if d > 1e-6 else (0.0, 0.0))
    off = _suavizar(off, 4)
    return [[x + ux * o, y + uy * o] for (x, y), (ux, uy), o in zip(c, dirs, off)]


def resolver(p, X, que):
    S = X.S
    if S.escala != "ciudad":
        raise X.m3.Falla("M3D2", "%s: el Anillo Periférico sale del trazo de OpenStreetMap de un set de ciudad (este mundo es %s)" % (que, S.escala))
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    calles = MU.capa(X, "calles", que)["calles"]
    segs = [q["puntos"] for q in calles if q.get("nombre") == NOMBRE and q["clase"] == "autopista"]
    if not segs:
        segs = [q["puntos"] for q in calles if q.get("nombre") == NOMBRE and q["clase"] in ("primaria", "secundaria", "terciaria")]
    cads = [c for c in _cadenas(segs) if _largo(c) > 300 / um]
    if not cads:
        raise X.m3.Falla("M3D2", "%s: el set %s no trae el «%s» (calles.json): esta pieza solo sirve donde está el anillo (set capital)" % (que, S.id, NOMBRE))
    n = int(p["carriles_por_sentido"])
    W = (SH_IN + n * CARRIL + SH_OUT) / um
    med = MEDIANA / um
    A = cads[0]
    # la calzada B: la que corre junto a A en sentido contrario (su eje a menos de 60 m de A en casi todo su largo)
    B = None
    for c in cads[1:]:
        dm = [_cerca(A, x, y)[0] for x, y in _densa(c, 50 / um)]
        cerca = sum(1 for d in dm if d < 60 / um) / len(dm)
        a0, a1 = A[0], A[-1]
        contraria = math.hypot(c[0][0] - a1[0], c[0][1] - a1[1]) < math.hypot(c[0][0] - a0[0], c[0][1] - a0[1])
        if cerca > 0.6 and contraria:
            B = c
            break
    ambos = p["sentidos"] == "ambos"
    if ambos and B is None:      # sin la otra calzada en el set: la de enfrente, genérica, al lado izquierdo de A
        B = desplazar([list(q) for q in A], W + med)[::-1]
    Ad, Bd = _densa(A, PASO / um), (_densa(B, PASO / um) if B is not None else None)
    CA = _abrir(Ad, Bd if ambos else None, W, med)
    CB = _abrir(Bd, Ad, W, med) if ambos else None

    # ---- los carriles: el 1 junto a la mediana (a la izquierda de la marcha: se maneja por la derecha)
    def carriles(C):
        return [desplazar(C, W / 2 - SH_IN / um - (k - 0.5) * CARRIL / um) for k in range(1, n + 1)]
    pus = TB.de_mundo(X, que)
    mios = []
    if pus:
        for C in ([CA] + ([CB] if ambos else [])):
            for pu in TB.del_eje(pus, C):
                if pu not in mios:
                    mios.append(pu)
    suelo = getattr(S, "suelo_base", S.suelo)
    hacer = (lambda pts: TB.cadena_z(pts, mios, suelo)) if mios else cadena
    caminos, vias = {}, []
    k = 0
    for C, sg in ((CA, 1),) + (((CB, -1),) if ambos else ()):
        nombres = []
        for lane in carriles(C):
            k += 1
            nm = "%s.carril-%d" % (p["id"], k)
            caminos[nm] = hacer(lane)
            nombres.append(nm)
        vias.append({"eje": [[round(x, 2), round(y, 2)] for x, y in C], "carriles": nombres, "sentido": sg})

    # ---- la mediana: entre los bordes interiores de las dos calzadas, donde corren juntas
    mediana, barrera = [], []
    if ambos:
        inA = desplazar(CA, W / 2)
        inB = desplazar(CB, W / 2)
        run, brun = [], []
        for x, y in inA:
            d, px, py = _cerca(inB, x, y)
            if d < JUNTAS / um:
                run.append([round(x, 2), round(y, 2), round(px, 2), round(py, 2)])
                brun.append([round((x + px) / 2, 2), round((y + py) / 2, 2)])
            else:
                if len(run) > 2:
                    mediana.append(run)
                    barrera.append(brun)
                run, brun = [], []
        if len(run) > 2:
            mediana.append(run)
            barrera.append(brun)

    # ---- los lugares: los extremos y la mitad del tramo (en el sentido de A; con B, el medio de las dos calzadas)
    def medio(x, y):
        if not ambos:
            return x, y
        _, px, py = _cerca(CB, x, y)
        return (x + px) / 2, (y + py) / 2
    eA = cadena(CA)
    L = eA[-1][2]
    s, cx, cy = 0.0, CA[0][0], CA[0][1]
    for q in eA:
        if q[2] >= L / 2:
            cx, cy = q[0], q[1]
            break
    lug = {"inicio": ("Anillo Periférico", medio(*CA[0])), "fin": ("Anillo Periférico", medio(*CA[-1])),
           "centro": ("Anillo Periférico", medio(cx, cy))}
    lugares = {kk: {"nombre": v[0], "x": round(v[1][0], 2), "y": round(v[1][1], 2), "peso": 0.6} for kk, v in lug.items()}
    if mios:
        lg = TB.lugares_en(mios, {kk: {"x": v["x"], "y": v["y"], "nombre": v["nombre"], "peso": v["peso"]} for kk, v in lugares.items()},
                           lambda l: (l["x"], l["y"]), suelo, W + med, None)
        for kk, v in lg.items():
            lugares[kk]["lev"] = v["lev"]

    r = {"vias": vias, "ancho": round(W, 3), "carril": round(CARRIL / um, 3), "n": n, "sh_in": SH_IN / um,
         "mediana": mediana, "barrera": barrera, "largo_m": round(L * um, 1),
         "prop_motos": float(p["prop_motos"]), "largo_moto": float(p["largo_moto_m"]), "largo_carro": float(p["largo_carro_m"]),
         "separacion": float(p["separacion_m"]), "llenar": float(p["llenar"]), "desde": p["desde"], "faros": bool(p["faros"]),
         "semilla": int(p["semilla"]), "usa": ["moto", "carro"]}
    if mios:
        r["puentes"] = [{kk: v for kk, v in pu.items() if kk not in ("tramos", "miembros")} for pu in mios]
        r["usa"] = ["moto", "carro", "calles"]
    # las partes con volumen (M3D15–M3D16): la vía por trozos y la fila (llena: la caja de lo que se ve al final)
    co = []
    for v in vias:
        e = v["eje"]
        for i in range(0, len(e) - 1, max(1, int(120 / PASO))):
            j = min(len(e) - 1, i + int(120 / PASO))
            a, b = e[i], e[j]
            dl = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
            co.append(ME.cosas_pieza("autopista", (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dl * um, W * um, 0.8,
                                     (b[0] - a[0]) / dl, (b[1] - a[1]) / dl))
            co.append(ME.cosas_pieza("fila de motos y carros", (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dl * um, n * CARRIL, 1.5,
                                     (b[0] - a[0]) / dl, (b[1] - a[1]) / dl))
    r["_cosas"] = co
    r["_caminos"] = caminos
    r["_lugares"] = lugares
    return r


def tramos(pz):
    return [[(x, y, False) for x, y in v["eje"]] for v in pz["vias"]]


def centro(pz, G):
    e = pz["vias"][0]["eje"]
    return e[len(e) // 2][0], e[len(e) // 2][1]
