"""LA ESCENA VIVA de la maqueta 3D (usuario, 2026-11-16: «cada escena debe tener bastantes detalles… se vea real… con
animaciones»): los gates que miden, SOBRE LOS DATOS (nunca sobre píxeles), si un tramo de cerca está lleno, es variado y
tiene vida. Aplica a los mundos de cerca (escala `esquema` o `ciudad`) de un video (no al modo pieza ni a los mapas).

    cosas(R, t)      lo que hay en el mundo en t: cajas con su tipo, su ficha y si se mueven
    medir(m, R)      por muestra: cuánto cuadro ocupan, cuántas cosas distintas se ven, si algo se mueve → resumen del tramo
    gates(m, R)      M3D15 cuadro lleno · M3D16 variedad · M3D17 vida · M3D18 a su distancia · M3D19 nada flota

Cada tipo del catálogo dice en su ficha (video/maqueta/<clase>/<tipo>.json) lo que hace falta para medir:
    nivel        «objeto» (una cosa suelta), «escenario» (un lugar completo: finca, beneficio, tostaduría) o «fondo» (el
                 tejido del mundo: calles, edificios genéricos, agua; no llena la escena)
    contiene     lo que muestra, en palabras («sacos», «tostadora», «gente que cata»): cuenta para la variedad
    animado      qué se mueve solo (texto), o false
    gente        true si es o incluye personas que hacen algo
    distancia_m  [mín, máx] a la que se lee
    caja_m       [largo, ancho, alto] (por defecto, sus `medidas`): cuánto cuadro ocupa

Los umbrales (UMBRAL) son la vara: se ajustan UNA vez con el video de referencia aprobado (referencias/diseno/vara3d.json).
Lo llama scripts/maqueta3d.py (gates_formato) y `maqueta3d.py escena` (la medida y la hoja de un mundo).
"""
import json
import math
import os

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VARA = os.path.join(RAIZ, "referencias", "diseno", "vara3d.json")
ESCALAS_CERCA = ("esquema", "ciudad")
UMBRAL = {
    "ocupacion": 0.35,        # M3D15: parte de la zona libre cubierta por cosas con volumen
    "muestras_ok": 0.70,      # M3D15–M3D17: parte de las muestras del tramo que cumple
    "variedad": 4,            # M3D16: cosas distintas en cuadro
    "objetos_sin_escenario": 6,
    "lejos_x": 2.0,           # M3D18: falla si lo que mira la cámara queda a más de esto × su distancia máxima
    "apoyo_m": 0.6,           # M3D19: holgura entre un actor levantado y lo que lo sostiene
    "borde": 0.35,            # M3D21 (m519): aviso si más de esta parte del cuadro cae fuera del mundo en alguna muestra (los 85 tramos de cerca entregados al 2026-11-30 miden ≤ 0.29)
    "borde_falla": 0.60,      # M3D21: FALLA desde aquí (más de la mitad del cuadro es suelo vacío fuera del mundo)
}
MARGEN_BORDE = 0.12           # el mundo dibuja su suelo algo más allá de su caja (esquema.js: 12 % del lado)
PASO_S = 0.5                  # una muestra cada medio segundo
REJILLA = (18, 28)            # celdas de la zona libre (ancho × alto)
PLANAS = ("calles", "agua", "zona", "carretera", "trazo")   # piezas sin volumen
# `nivel: "fondo"` en la ficha = el tejido del mundo (calles, edificios genéricos, agua): no llena la escena ni cuenta como
# objeto; todo el fondo junto suma UNA cosa a la variedad. Lo que llena es lo que la historia puso ahí.


def ruta_vara():
    """Dónde vive la vara (MAQUETA_VARA la cambia: las pruebas miden con una vara propia o sin ninguna)."""
    return os.environ.get("MAQUETA_VARA") or VARA


def umbrales(base=False):
    """UMBRAL con lo que diga la vara aprobada (referencias/diseno/vara3d.json → umbral), si existe. base: sin la vara."""
    u = dict(UMBRAL)
    if base:
        return u
    try:
        with open(ruta_vara(), encoding="utf-8") as f:
            u.update({k: v for k, v in (json.load(f).get("umbral") or {}).items() if k in u})
    except (OSError, ValueError):
        pass
    return u


def aplica(m, R):
    """¿Este maqueta (resuelto) es un tramo de cerca de un video? (los mapas, el modo pieza y la capa global no)."""
    return R["mundo"]["escala"] in ESCALAS_CERCA and not R["pieza"] and not m.get("_capa_global")


def _ficha(M3, tipo, clase=None):
    return M3.ficha(tipo, clase) or {}


def _caja_de(fi, tam=1.0):
    c = fi.get("caja_m")
    if not c:
        md = fi.get("medidas") or {}
        c = [md.get("largo_m", 2.0), md.get("ancho_m", 2.0), md.get("alto_m", 2.0)]
    return [float(c[0]) * tam, float(c[1]) * tam, float(c[2]) * tam]


def cosas(M3, R, t):
    """Lo que hay en el mundo en t → [{clave, tipo, clase, x, y, lev, l, a, h, dx, dy, mueve, gente, nivel, contiene,
    animado, dist}] en unidades de la escena (l, a, h y lev también). Las piezas planas van con h = 0 (no ocupan)."""
    um = 1.0 / R["mundo"]["unidad_m"]
    mov, out = R.get("_moviles") or {}, []

    def cosa(clave, fi, x, y, l, a, h, dx=1.0, dy=0.0, lev=0.0, mueve=False, base=False):
        # base: la pieza que publica relieve propio (cafetal, caminomontana) se mide desde el suelo del mundo, no desde el suyo
        out.append({"base": base, "clave": clave, "tipo": fi.get("tipo", clave), "clase": fi.get("clase"), "x": x, "y": y, "lev": lev, "l": l, "a": a, "h": h,
                    "dx": dx, "dy": dy, "mueve": bool(mueve or fi.get("animado")), "gente": bool(fi.get("gente")), "nivel": fi.get("nivel") or "objeto",
                    "contiene": list(fi.get("contiene") or []), "animado": bool(fi.get("animado")), "dist": fi.get("distancia_m")})

    def partes(lista, fi, base, desde=None):
        # {clave, x, y (escena), l_m, a_m, h_m, dx, dy, nivel?, contiene?, gente?, desde?, hasta?} (cosas_pieza). m373: cada
        # parte cuenta solo dentro de SU ventana [desde, hasta) (lo viejo que se hunde, lo nuevo que sube); sin ventana, siempre
        # (o, si la publica un evento, desde que empieza)
        for k in lista:
            d0 = k.get("desde", desde)
            if (d0 is not None and t < float(d0) - 1e-6) or (k.get("hasta") is not None and t >= float(k["hasta"]) - 1e-6):
                continue
            # m457: cada parte trae SU distancia de lectura (`distancia_m`: las personas del pueblo se leen a 20–90 m, sus
            # casas hasta 260); la que no la trae hereda la de la ficha de su pieza
            sub = dict(fi, tipo=k["clave"], nivel=k.get("nivel") or fi.get("nivel"), contiene=k.get("contiene") or [],
                       gente=bool(k.get("gente")), animado=k.get("animado", False), distancia_m=k.get("distancia_m") or fi.get("distancia_m"))
            cosa(k["clave"], sub, k["x"], k["y"], k["l_m"] * um, k["a_m"] * um, k["h_m"] * um, k.get("dx", 1.0), k.get("dy", 0.0), base=base)

    for pz in R["piezas"]:
        tipo, fi = pz["tipo"], _ficha(M3, pz["tipo"], "pieza")
        if tipo == "actor":
            M = mov.get(pz["id"])
            if not M:
                continue
            x, y, dx, dy, v, vis = M.en(t, 0)
            if not vis:
                continue
            fo = _ficha(M3, pz["objeto"], "objeto")
            l, a, h = (c * um for c in _caja_de(fo, float(pz.get("tamano", 1))))
            cosa(pz["objeto"], fo, x, y, l, a, h, dx, dy, float(pz.get("lev", 0)) * um, abs(v) * R["mundo"]["unidad_m"] > 0.05)
        elif tipo == "flujo":
            M = mov.get(pz["id"])
            if not M:
                continue
            for n in range(len(M)):
                x, y, dx, dy, v, vis = M.en(t, n)
                if not vis:
                    continue
                obj = pz["tipos"][pz["vehiculos"][n][1]]
                fo = _ficha(M3, obj, "objeto")
                l, a, h = (c * um for c in _caja_de(fo, float(pz.get("tamano", 1))))
                cosa(obj, fo, x, y, l, a, h, dx, dy, 0.0, abs(v) * R["mundo"]["unidad_m"] > 0.05)
        elif tipo == "edificios":
            for e in pz.get("edificios") or []:
                xs, ys = e[1::2], e[2::2]
                cosa("edificios", fi, (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, max(xs) - min(xs), max(ys) - min(ys), float(e[0]) * um)
        elif pz.get("_cosas"):       # una pieza que se arma sobre un trazo (bulevar1890, avenidareforma): sus partes con volumen
            partes(pz["_cosas"], fi, bool(pz.get("relieve")))
        elif pz.get("poligono"):     # una pieza sobre un polígono (el cafetal): su caja y la altura de su ficha
            xs, ys = pz["poligono"][0::2], pz["poligono"][1::2]
            if xs and isinstance(xs[0], (list, tuple)):
                xs, ys = [q[0] for q in pz["poligono"]], [q[1] for q in pz["poligono"]]
            alto = _caja_de(fi)[2] * um + float(pz.get("pendiente_m", 0)) * um
            cosa(tipo, fi, (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, max(xs) - min(xs), max(ys) - min(ys), alto, base=bool(pz.get("relieve")))
        elif "x" in pz and "y" in pz and tipo not in PLANAS:   # una pieza puesta en un lugar (beneficio, tostaduría)
            l, a, h = (c * um for c in _caja_de(fi, float(pz.get("tamano", 1))))
            r = math.radians(float(pz.get("rumbo", 0)))
            # m457: la pieza resuelta puede traer SU distancia de lectura (`_distancia_m`: un pueblo de personas se lee a
            # 20–90 m; la ficha declara la unión con el de casas, hasta 260)
            fi_d = dict(fi, distancia_m=pz["_distancia_m"]) if pz.get("_distancia_m") else fi
            cosa(tipo, fi_d, pz["x"], pz["y"], l, a, h, math.cos(r), math.sin(r), base=bool(pz.get("relieve")))
        elif tipo in PLANAS:
            cosa(tipo, fi, 0.0, 0.0, 0.0, 0.0, 0.0)
    # m373: un evento también puede publicar `_cosas` (lo que dibuja con volumen: la obra de transformar, los escombros de un
    # terremoto), cada parte con su ventana; sin `desde`, cuenta desde que el evento empieza. Se miden como las de una pieza.
    for e in R.get("eventos") or []:
        if e.get("_cosas") and not e.get("ignorar"):
            partes(e["_cosas"], dict(_ficha(M3, e["tipo"], "evento"), nivel=None), False, desde=e.get("t", 0.0))
    return out


def cosas_pieza(clave, x, y, l_m, a_m, h_m, dx=1.0, dy=0.0, **extra):
    """Una parte con volumen que publica una pieza (o un evento) en `_cosas` (la escribe su maqueta_tipos/<tipo>.py; la mide
    cosas()). `desde`/`hasta` (s, en **extra) = su ventana: fuera de ella no cuenta (m373)."""
    return dict({"clave": clave, "x": round(x, 2), "y": round(y, 2), "l_m": round(l_m, 2), "a_m": round(a_m, 2), "h_m": round(h_m, 2),
                 "dx": round(dx, 4), "dy": round(dy, 4)}, **extra)


def agrupar(puntos, celda, clave_de, alto_m, copa_m, um=1.0):
    """Muchos objetos instanciados (árboles) → una parte por celda de `celda` unidades de escena: la caja que los encierra
    con su copa. clave_de(punto) → la clave de cada uno; la celda toma la más frecuente. Así una fila de 400 árboles cuenta
    como lo que se ve (arboledas), sin medir cada copa."""
    grupos = {}
    for q in puntos:
        grupos.setdefault((int(q[0] // celda), int(q[1] // celda)), []).append(q)
    out = []
    for qs in grupos.values():
        xs, ys = [q[0] for q in qs], [q[1] for q in qs]
        claves = [clave_de(q) for q in qs]
        out.append(cosas_pieza(max(set(claves), key=claves.count), (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2,
                               (max(xs) - min(xs)) * um + copa_m, (max(ys) - min(ys)) * um + copa_m, alto_m))
    return out


def _rect(c, pr, S):
    """El rectángulo en pantalla (x0, y0, x1, y1) de la caja de una cosa: el que encierra los puntos de su caja que caen
    delante de la cámara (una rejilla de 3 × 3 × 2: con la cámara dentro o pegada a un escenario, las esquinas de atrás no
    se proyectan y las demás sí). None si ninguno se ve."""
    hx, hy = c["l"] / 2, c["a"] / 2
    z0 = (getattr(S, "suelo_base", S.suelo) if c.get("base") else S.suelo)(c["x"], c["y"]) + c["lev"]
    pts = []
    for sx in (-1, 0, 1):
        for sy in (-1, 0, 1):
            x = c["x"] + c["dx"] * hx * sx - c["dy"] * hy * sy
            y = c["y"] + c["dy"] * hx * sx + c["dx"] * hy * sy
            for z in (z0, z0 + c["h"]):
                p = pr(x, y, z)
                if p is not None:
                    pts.append(p)
    if len(pts) < 3:
        return None
    return min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)


def zona_libre(Z):
    """(x0, y0, x1, y1) de la zona del cuadro donde vive el mundo: entre el titular y la banda de abajo."""
    return Z["corte"], Z["tit_y"] + 60, Z["W"] - Z["corte"], Z["fin_marcas"]


REJILLA_BORDE = (9, 14)


def fuera_del_mundo(M3, R, t):
    """m519 · M3D21: (fracción del cuadro, bajo el horizonte, cuyo suelo cae fuera de la caja del mundo; fracción que es
    suelo) en t. Un rayo por celda de la zona libre hasta el plano del suelo (a la altura de lo que la cámara mira); más
    allá de 12 veces la distancia de la cámara es horizonte y no cuenta. La caja lleva el margen que el mundo dibuja."""
    Z = R["zona"]
    cam = M3.camara_en(R["camara"], t)
    W, H, sube = Z["W"], Z["H"], Z["H"] / 2 - Z["centro_y"]
    ex, ey, ez = M3.ojo_de(cam)
    fx, fy, fz = cam["x"] - ex, cam["y"] - ey, cam["alt"] - ez
    n = math.sqrt(fx * fx + fy * fy + fz * fz) or 1e-9
    fx, fy, fz = fx / n, fy / n, fz / n
    rx, ry = fy, -fx
    n = math.hypot(rx, ry) or 1e-9
    rx, ry = rx / n, ry / n
    ux, uy, uz = ry * fz, -rx * fz, rx * fy - ry * fx
    foco = 1 / math.tan(math.radians(cam["fov"]) / 2)
    cx0, cy0, cx1, cy1 = R["mundo"]["caja"]
    mg = MARGEN_BORDE * (cx1 - cx0)
    x0, y0, x1, y1 = zona_libre(Z)
    nx, ny = REJILLA_BORDE
    suelo = fuera = 0
    for j in range(ny):
        py = y0 + (j + 0.5) * (y1 - y0) / ny
        b = (1 - 2 * (py + sube) / H) / foco
        for i in range(nx):
            px = x0 + (i + 0.5) * (x1 - x0) / nx
            a = (2 * px / W - 1) * (W / float(H)) / foco
            dx, dy, dz = fx + a * rx + b * ux, fy + a * ry + b * uy, fz + b * uz
            if dz >= -1e-6:
                continue                      # cielo
            k = (cam["alt"] - ez) / dz
            if k > 12 * cam["dist"]:
                continue                      # horizonte
            gx, gy = ex + k * dx, ey + k * dy
            suelo += 1
            fuera += not (cx0 - mg <= gx <= cx1 + mg and cy0 - mg <= gy <= cy1 + mg)
    return (fuera / float(nx * ny), suelo / float(nx * ny))


def muestra(M3, R, t, pr=None):
    """Una muestra en t → {ocupacion, claves (cosas distintas en cuadro), escenarios, objetos, gente, mueve, mira_dist}."""
    Z, S = R["zona"], R["_set"]
    cam = M3.camara_en(R["camara"], t)
    pr = pr or M3.proyector(cam, Z["W"], Z["H"], Z["H"] / 2 - Z["centro_y"])
    x0, y0, x1, y1 = zona_libre(Z)
    nx, ny = REJILLA
    cw, ch = (x1 - x0) / nx, (y1 - y0) / ny
    celdas = [[False] * nx for _ in range(ny)]
    claves, escenarios, objetos, gente, mueve = set(), 0, 0, 0, False
    for c in cosas(M3, R, t):
        if c["nivel"] == "fondo" or c["h"] <= 0:   # el tejido del mundo: todo junto, una cosa
            claves.add("(fondo)")
            continue
        r = _rect(c, pr, S)
        if not r or r[2] < x0 or r[0] > x1 or r[3] < y0 or r[1] > y1:
            continue
        if (min(r[2], x1) - max(r[0], x0)) * (min(r[3], y1) - max(r[1], y0)) < 24 * 24:   # un punto en el horizonte no cuenta
            continue
        claves.add(c["clave"]); claves.update(c["contiene"])
        escenarios += c["nivel"] == "escenario"
        objetos += 1
        gente += c["gente"]
        mueve = mueve or c["mueve"]
        for j in range(max(0, int((r[1] - y0) // ch)), min(ny, int((r[3] - y0) // ch) + 1)):
            fila = celdas[j]
            for i in range(max(0, int((r[0] - x0) // cw)), min(nx, int((r[2] - x0) // cw) + 1)):
                fila[i] = True
    if not mueve:   # un evento en curso también es vida (una ruptura, un resaltar, un trazo que se dibuja)
        mueve = any(e["t"] <= t <= e["t"] + e["dur"] for e in R["eventos"])
    return {"t": t, "ocupacion": sum(map(sum, celdas)) / float(nx * ny), "claves": sorted(claves), "escenarios": escenarios, "objetos": objetos,
            "gente": gente, "mueve": mueve, "dist_m": cam["dist"] * R["mundo"]["unidad_m"], "mira": (cam["x"], cam["y"])}


def medir(M3, m, R, U=None):
    """El tramo entero → {muestras, ocupacion (mediana), lleno, variedad (mediana), variado, vida, gente_max}."""
    U, dur = U or umbrales(), R["dur"]
    ts = [min(dur, PASO_S * k) for k in range(int(dur / PASO_S) + 1)] or [0.0]
    M = [muestra(M3, R, t) for t in ts]
    return _medida(M, U)


def _medida(M, U):
    n = float(len(M))
    med = lambda v: sorted(v)[len(v) // 2]
    return {"muestras": M, "n": len(M),
            "ocupacion": round(med([x["ocupacion"] for x in M]), 3),
            "lleno": round(sum(x["ocupacion"] >= U["ocupacion"] for x in M) / n, 3),
            "variedad": med([len(x["claves"]) for x in M]),
            "variado": round(sum(len(x["claves"]) >= U["variedad"] and (x["escenarios"] >= 1 or x["objetos"] >= U["objetos_sin_escenario"]) for x in M) / n, 3),
            "vida": round(sum(x["mueve"] for x in M) / n, 3),
            "gente_max": max(x["gente"] for x in M)}


def gates(M3, m, R):
    """M3D15–M3D19 de un tramo de cerca → [(gate, mensaje)]."""
    if not aplica(m, R):
        return []
    U, out = umbrales(), []
    F = lambda g, msg: out.append((g, msg))
    r = medir(M3, m, R)
    if r["lleno"] < U["muestras_ok"]:
        F("M3D15", "la escena se ve vacía: las cosas con volumen cubren ≥ %d %% del cuadro solo en %d %% del tramo (mínimo %d %%; mediana %d %%): "
          "acerca la cámara a lo que pasa o llena el lugar (un escenario completo, gente, objetos del oficio, el entorno)"
          % (round(100 * U["ocupacion"]), round(100 * r["lleno"]), round(100 * U["muestras_ok"]), round(100 * r["ocupacion"])))
    if r["variado"] < U["muestras_ok"]:
        F("M3D16", "poca variedad: solo en %d %% del tramo se ven ≥ %d cosas distintas con un escenario (o ≥ %d objetos) en cuadro (mínimo %d %%; "
          "mediana %d cosas): un lugar de cerca nunca es una sola cosa sobre el suelo"
          % (round(100 * r["variado"]), U["variedad"], U["objetos_sin_escenario"], round(100 * U["muestras_ok"]), r["variedad"]))
    if r["vida"] < U["muestras_ok"]:
        F("M3D17", "poca vida: algo se mueve en cuadro solo en %d %% del tramo (mínimo %d %%): gente que hace algo, un vehículo que pasa, una "
          "máquina que gira (tipos `animado` del catálogo) o un evento" % (round(100 * r["vida"]), round(100 * U["muestras_ok"])))
    # M3D18 · lo que la cámara mira, a la distancia a la que se lee (la cosa con volumen más cercana al punto que mira)
    lejos, cerca, tot, dist_de = {}, {}, 0, {}
    for x in r["muestras"]:
        cs = [c for c in cosas(M3, R, x["t"]) if c["h"] > 0 and c["dist"]]
        if not cs:
            continue
        c = min(cs, key=lambda c: math.hypot(c["x"] - x["mira"][0], c["y"] - x["mira"][1]) - max(c["l"], c["a"]) / 2)
        if math.hypot(c["x"] - x["mira"][0], c["y"] - x["mira"][1]) > max(c["l"], c["a"]):
            continue
        tot += 1
        dist_de[c["clave"]] = c["dist"]
        if x["dist_m"] > c["dist"][1] * U["lejos_x"]:
            lejos[c["clave"]] = lejos.get(c["clave"], 0) + 1
        elif x["dist_m"] > c["dist"][1] or x["dist_m"] < c["dist"][0]:
            cerca[c["clave"]] = cerca.get(c["clave"], 0) + 1
    for k, n in lejos.items():
        if n / float(max(1, tot)) > 0.5:
            d = dist_de.get(k) or [0, 0]   # (antes se buscaba la ficha por la clave de la PARTE y el mensaje salía «0–0 m»)
            F("M3D18", "la cámara mira «%s» desde demasiado lejos más de la mitad del tramo: se lee a %g–%g m (acerca la cámara)" % (k, d[0], d[1]))
    R.setdefault("_avisos_escena", []).extend("M3D18 «%s» queda fuera de su distancia de lectura (%g–%g m) en %d muestra(s)" % ((k,) + tuple(dist_de.get(k) or (0, 0)) + (n,))
                                              for k, n in cerca.items())
    # M3D21 · el borde del mundo (m519: la cámara terminó mirando un lugar sin suelo y nadie lo vio): la parte del cuadro,
    # bajo el horizonte, que cae FUERA del mundo (más allá de su caja: solo el plano exterior, sin nada)
    peor = max((fuera_del_mundo(M3, R, x["t"]) + (x["t"],) for x in r["muestras"]), default=(0.0, 0.0, 0.0))
    if peor[0] > U["borde"]:
        (F if peor[0] > U["borde_falla"] else lambda g, msg: R.setdefault("_avisos_escena", []).append("%s %s" % (g, msg)))(
            "M3D21", "en el segundo %.1f, %d %% del cuadro (lo que no es cielo) cae fuera del mundo: se ve el borde o un suelo vacío; acerca la cámara, "
                     "bájala o mira hacia dentro del lugar (el último cuadro de cada tramo se mira en el storyboard)" % (peor[2], round(100 * peor[0])))
    # M3D19 · nada flota: un actor levantado del suelo tiene algo debajo que lo sostiene
    todas = cosas(M3, R, 0.0)
    for c in todas:
        if c["clase"] != "objeto" or c["lev"] * R["mundo"]["unidad_m"] <= U["apoyo_m"]:
            continue
        apoyo = False
        for o in todas:
            if o is c or o["h"] <= 0:
                continue
            ux, uy = c["x"] - o["x"], c["y"] - o["y"]
            lx, ly = ux * o["dx"] + uy * o["dy"], -ux * o["dy"] + uy * o["dx"]
            if abs(lx) <= o["l"] / 2 + 0.5 and abs(ly) <= o["a"] / 2 + 0.5 and c["lev"] <= o["lev"] + o["h"] + U["apoyo_m"] / R["mundo"]["unidad_m"]:
                apoyo = True
                break
        if not apoyo:
            F("M3D19", "«%s» está a %.1f m del suelo sin nada debajo que lo sostenga: ponlo sobre algo (una mesa, una tarima, otra pieza) o bájalo"
              % (c["clave"], c["lev"] * R["mundo"]["unidad_m"]))
    return out


def vara_de(medidas):
    """Los umbrales que fija un video de referencia aprobado. medidas: lo que devolvió `medir` para cada tramo de cerca (en
    cada formato). La regla, sobre el tramo MÁS FLOJO de la referencia: ocupación = 70 % de su mediana; variedad = la suya
    menos 1; y, ya con esos dos, la parte del tramo que tiene que cumplir = la suya menos 5 puntos (entre 70 y 90 %). Si con
    esa ocupación algún tramo de la referencia no llegara a cumplir con 5 puntos de holgura, la ocupación baja de punto en
    punto hasta que sí: la referencia SIEMPRE pasa su vara. Nunca por debajo de los umbrales de partida: la vara sube, no baja."""
    u = umbrales(base=True)
    if not medidas:
        return u
    piso, holgura = u["ocupacion"], 0.05
    peor = lambda: min(min(r["lleno"], r["variado"], r["vida"]) for r in (_medida(r["muestras"], u) for r in medidas))
    u["variedad"] = max(u["variedad"], min(r["variedad"] for r in medidas) - 1)
    if peor() < u["muestras_ok"] + holgura:      # ni la variedad de partida le da holgura: se queda la de partida
        u["variedad"] = umbrales(base=True)["variedad"]
    u["ocupacion"] = max(piso, math.floor(70 * min(r["ocupacion"] for r in medidas)) / 100.0)
    while u["ocupacion"] > piso and peor() < u["muestras_ok"] + holgura:
        u["ocupacion"] = max(piso, round(u["ocupacion"] - 0.01, 2))
    u["muestras_ok"] = min(0.9, max(u["muestras_ok"], math.floor(round(100 * (peor() - holgura), 6)) / 100.0))
    return u


def resumen(M3, m, R):
    """Una línea legible de la medida de un tramo (para `maqueta3d.py escena` y la vara)."""
    r = medir(M3, m, R)
    return ("ocupación %d %% (lleno %d %% del tramo) · variedad %d (variado %d %%) · vida %d %% · gente %d"
            % (round(100 * r["ocupacion"]), round(100 * r["lleno"]), r["variedad"], round(100 * r["variado"]), round(100 * r["vida"]), r["gente_max"])), r
