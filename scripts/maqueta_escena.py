"""LA ESCENA VIVA de la maqueta 3D (usuario, 2026-11-16: «cada escena debe tener bastantes detalles… se vea real… con
animaciones»): los gates que miden, SOBRE LOS DATOS (nunca sobre píxeles), si un tramo de cerca está lleno, es variado y
tiene vida. Aplica a los mundos de cerca (escala `esquema` o `ciudad`) de un video (no al modo pieza ni a los mapas).

    cosas(R, t)      lo que hay en el mundo en t: cajas con su tipo, su ficha y si se mueven
    medir(m, R)      por muestra: cuánto cuadro ocupan, cuántas cosas distintas se ven, si algo se mueve → resumen del tramo
    gates(m, R)      M3D15 cuadro lleno · M3D16 variedad · M3D17 vida · M3D18 a su distancia y a la vista · M3D19 nada flota
    tapan, tapa, se_ve, anclas   m610 · lo que se mira, se ve: un mismo rayo de la cámara al sujeto (M3D18: tapado, primer
                     plano y tamaño; M3D20: el ancla de una marca; lo usan también `encuadre` y la capa con oficio 2)
    planos_quietos   m612 · las ventanas en que la cámara da el mismo plano (video3d.pistas_plano)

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


def lejos_x(R, U=None):
    """M3D18: cuántas veces su distancia máxima de lectura puede alejarse la cámara de lo que mira. Con el oficio 2
    (m610), ni una más (VER.lejos_x); en una maqueta anterior, el doble de siempre (UMBRAL.lejos_x, o lo que diga la vara)."""
    u = (U or umbrales())["lejos_x"]
    return min(u, VER["lejos_x"]) if int(R.get("oficio") or 1) >= 2 else u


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

    def cosa(clave, fi, x, y, l, a, h, dx=1.0, dy=0.0, lev=0.0, mueve=False, base=False, de=None, gruesa=False, parte=False):
        # base: la pieza que publica relieve propio (cafetal, caminomontana) se mide desde el suelo del mundo, no desde el suyo
        # de: el id de la pieza que la puso · gruesa: la caja es la de la ficha de una pieza entera (un lugar con huecos), no
        # un cuerpo: llena el cuadro, pero no se toma por algo que tapa (m610: se_ve) · parte: una de las `_cosas` de su pieza
        out.append({"de": de, "gruesa": gruesa, "parte": parte, "base": base, "clave": clave, "tipo": fi.get("tipo", clave), "clase": fi.get("clase"), "x": x, "y": y, "lev": lev, "l": l, "a": a, "h": h,
                    "dx": dx, "dy": dy, "mueve": bool(mueve or fi.get("animado")), "gente": bool(fi.get("gente")), "nivel": fi.get("nivel") or "objeto",
                    "contiene": list(fi.get("contiene") or []), "animado": bool(fi.get("animado")), "dist": fi.get("distancia_m")})

    def partes(lista, fi, base, desde=None, de=None):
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
            cosa(k["clave"], sub, k["x"], k["y"], k["l_m"] * um, k["a_m"] * um, k["h_m"] * um, k.get("dx", 1.0), k.get("dy", 0.0), base=base, de=de, parte=True)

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
            cosa(pz["objeto"], fo, x, y, l, a, h, dx, dy, float(pz.get("lev", 0)) * um, abs(v) * R["mundo"]["unidad_m"] > 0.05, de=pz["id"])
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
                cosa(obj, fo, x, y, l, a, h, dx, dy, 0.0, abs(v) * R["mundo"]["unidad_m"] > 0.05, de=pz["id"])
        elif tipo == "edificios":
            for e in pz.get("edificios") or []:
                xs, ys = e[1::2], e[2::2]
                cosa("edificios", fi, (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, max(xs) - min(xs), max(ys) - min(ys), float(e[0]) * um, de=pz["id"])
        elif pz.get("_cosas"):       # una pieza que se arma sobre un trazo (bulevar1890, avenidareforma): sus partes con volumen
            partes(pz["_cosas"], fi, bool(pz.get("relieve")), de=pz["id"])
        elif pz.get("poligono"):     # una pieza sobre un polígono (el cafetal): su caja y la altura de su ficha
            xs, ys = pz["poligono"][0::2], pz["poligono"][1::2]
            if xs and isinstance(xs[0], (list, tuple)):
                xs, ys = [q[0] for q in pz["poligono"]], [q[1] for q in pz["poligono"]]
            alto = _caja_de(fi)[2] * um + float(pz.get("pendiente_m", 0)) * um
            cosa(tipo, fi, (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, max(xs) - min(xs), max(ys) - min(ys), alto, base=bool(pz.get("relieve")), de=pz["id"], gruesa=True)
        elif "x" in pz and "y" in pz and tipo not in PLANAS:   # una pieza puesta en un lugar (beneficio, tostaduría)
            l, a, h = (c * um for c in _caja_de(fi, float(pz.get("tamano", 1))))
            r = math.radians(float(pz.get("rumbo", 0)))
            # m457: la pieza resuelta puede traer SU distancia de lectura (`_distancia_m`: un pueblo de personas se lee a
            # 20–90 m; la ficha declara la unión con el de casas, hasta 260)
            fi_d = dict(fi, distancia_m=pz["_distancia_m"]) if pz.get("_distancia_m") else fi
            cosa(tipo, fi_d, pz["x"], pz["y"], l, a, h, math.cos(r), math.sin(r), base=bool(pz.get("relieve")), de=pz["id"], gruesa=True)
        elif tipo in PLANAS:
            cosa(tipo, fi, 0.0, 0.0, 0.0, 0.0, 0.0)
    # m373: un evento también puede publicar `_cosas` (lo que dibuja con volumen: la obra de transformar, los escombros de un
    # terremoto), cada parte con su ventana; sin `desde`, cuenta desde que el evento empieza. Se miden como las de una pieza.
    for e in R.get("eventos") or []:
        if e.get("_cosas") and not e.get("ignorar"):
            partes(e["_cosas"], dict(_ficha(M3, e["tipo"], "evento"), nivel=None), False, desde=e.get("t", 0.0), de=e.get("pieza") if isinstance(e.get("pieza"), str) else None)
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


def _suelo_de(S, c):
    """El suelo desde el que se mide la caja de una cosa. La pieza que publica relieve propio (`base`) no se mide desde el
    suyo, pero sí desde el de las DEMÁS: posada sobre la loma de otra, su caja sube con ella (antes se medía en el suelo del
    mundo, metros más abajo de donde se dibuja)."""
    if not c.get("base"):
        return S.suelo
    base = getattr(S, "suelo_base", S.suelo)
    otros = [k for k in getattr(S, "alturas", None) or [] if k.get("de") is not None and k.get("de") != c.get("de")]
    if not otros or c.get("de") is None:
        return base
    from maqueta_tipos import _relieve as RL
    return lambda x, y: base(x, y) + RL.en(otros, x, y)


def _rect(c, pr, S):
    """El rectángulo en pantalla (x0, y0, x1, y1) de la caja de una cosa: el que encierra los puntos de su caja que caen
    delante de la cámara (una rejilla de 3 × 3 × 2: con la cámara dentro o pegada a un escenario, las esquinas de atrás no
    se proyectan y las demás sí). None si ninguno se ve."""
    hx, hy = c["l"] / 2, c["a"] / 2
    z0 = _suelo_de(S, c)(c["x"], c["y"]) + c["lev"]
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


PORTADA_VACIA = {"desde": 0.6, "aviso": 0.6, "rejilla": (12, 10)}   # m599: la franja de abajo de la portada (de 0.6·H al borde) y desde cuánto se avisa


def portada_vacia(M3, R, t):
    """m599 · la portada con media pantalla vacía: la parte de la franja de abajo del cuadro (de PORTADA_VACIA["desde"]·H al
    borde: lo que en el video tapan los subtítulos y la interfaz, y en la portada se ve entero) que cae en SUELO SIN NADA.
    Un rayo por celda hasta el plano del suelo (como fuera_del_mundo); el cielo y el horizonte no cuentan como vacío. En un
    mundo de cerca, vacío = suelo que no tapa ninguna cosa con volumen (su rectángulo en pantalla); en un mapa, el mar, lo
    que queda fuera de la caja del mundo o fuera del país. → fracción 0–1 de las celdas de la franja."""
    Z, S = R["zona"], R["_set"]
    cam = M3.camara_en(R["camara"], t)
    W, H, sube = Z["W"], Z["H"], Z["H"] / 2 - Z["centro_y"]
    pr = M3.proyector(cam, W, H, sube)
    cerca = R["mundo"]["escala"] in ESCALAS_CERCA
    rects = []
    if cerca:
        for c in cosas(M3, R, t):
            if c["h"] > 0 and c["nivel"] != "fondo":
                r = _rect(c, pr, S)
                if r:
                    rects.append(r)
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
    frontera = R.get("frontera") or []
    nx, ny = PORTADA_VACIA["rejilla"]
    y0 = PORTADA_VACIA["desde"] * H
    vacio = 0
    for j in range(ny):
        py = y0 + (j + 0.5) * (H - y0) / ny
        b = (1 - 2 * (py + sube) / H) / foco
        for i in range(nx):
            px = (i + 0.5) * W / nx
            if any(r[0] <= px <= r[2] and r[1] <= py <= r[3] for r in rects):
                continue                      # una cosa
            a = (2 * px / W - 1) * (W / float(H)) / foco
            dx, dy, dz = fx + a * rx + b * ux, fy + a * ry + b * uy, fz + b * uz
            if dz >= -1e-6:
                continue                      # cielo
            k = (cam["alt"] - ez) / dz
            if k > 12 * cam["dist"]:
                continue                      # horizonte
            gx, gy = ex + k * dx, ey + k * dy
            if cerca or not (cx0 <= gx <= cx1 and cy0 <= gy <= cy1):
                vacio += 1                    # suelo sin nada (o fuera del mapa)
            elif hasattr(S, "metros") and S.metros(gx, gy) <= 0.5:
                vacio += 1                    # el mar
            elif frontera and not any(_en_poligono(gx, gy, [q[0] for q in an], [q[1] for q in an]) for an in frontera):
                vacio += 1                    # fuera del país
    return vacio / float(nx * ny)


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


MARGEN_LLENO = 0.03   # m661: a esta distancia del mínimo de M3D15 se avisa
ESCENA_DESDE = "2026-11-17"   # m552: M3D15–M3D17 fallan en los TRABAJOS preparados desde ese día


def gates(M3, m, R):
    """M3D15–M3D19 de un tramo de cerca → [(gate, mensaje)]."""
    if not aplica(m, R):
        return []
    U, out = umbrales(), []
    F = lambda g, msg: out.append((g, msg))
    # m610: lo que estos gates miden de nuevo va FECHADO: falla con el oficio 2 (los trabajos preparados desde
    # video3d.OFICIO_DESDE); en una maqueta anterior es un aviso y un video ya entregado pasa como pasaba
    of2 = M3.oficio(m) >= 2
    aviso = lambda g, msg: R.setdefault("_avisos_escena", []).append("%s %s%s" % (g, msg, "" if of2 else " (aviso en esta maqueta; con `oficio` 2 es falla)"))   # noqa: E731
    r = medir(M3, m, R)
    # m552: la vara de la escena viva (M3D15–M3D17) nació el 2026-11-17 (el-trebol). Una maqueta de un TRABAJO anterior
    # (`maqueta.fecha`, que pone video3d.construir) se retoca con la vara de su día: ahí son avisos
    if str(m.get("fecha") or ESCENA_DESDE) < ESCENA_DESDE:
        F = lambda g, msg: R.setdefault("_avisos_escena", []).append("%s %s (aviso: el TRABAJO es anterior al %s, cuando nació esta vara)" % (g, msg, ESCENA_DESDE))   # noqa: E731
    if r["lleno"] < U["muestras_ok"]:
        F("M3D15", "la escena se ve vacía: las cosas con volumen cubren ≥ %d %% del cuadro solo en %d %% del tramo (mínimo %d %%; mediana %d %%): "
          "acerca la cámara a lo que pasa o llena el lugar (un escenario completo, gente, objetos del oficio, el entorno)"
          % (round(100 * U["ocupacion"]), round(100 * r["lleno"]), round(100 * U["muestras_ok"]), round(100 * r["ocupacion"])))
    elif r["lleno"] < U["muestras_ok"] + MARGEN_LLENO:   # m661: pasó justo y con la voz real falló en 4:5
        aviso("M3D15", "el cuadro pasa JUSTO: las cosas con volumen cubren lo pedido en %d %% del tramo y el mínimo es %d %%. Con otro ritmo de "
              "voz puede fallar: acerca la cámara o llena el lugar" % (round(100 * r["lleno"]), round(100 * U["muestras_ok"])))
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
        if x["dist_m"] > c["dist"][1] * lejos_x(R, U):
            lejos[c["clave"]] = lejos.get(c["clave"], 0) + 1
        elif x["dist_m"] > c["dist"][1] or x["dist_m"] < c["dist"][0]:
            cerca[c["clave"]] = cerca.get(c["clave"], 0) + 1
    for k, n in lejos.items():
        if n / float(max(1, tot)) > 0.5:
            d = dist_de.get(k) or [0, 0]   # (antes se buscaba la ficha por la clave de la PARTE y el mensaje salía «0–0 m»)
            F("M3D18", "la cámara mira «%s» desde demasiado lejos más de la mitad del tramo: se lee a %g–%g m (acerca la cámara)" % (k, d[0], d[1]))
    # M3D18 (m610) · … y se VE: nada ajeno delante, ningún primer plano que no sea el sujeto, y lo que la cámara sigue no es un punto
    f_ver, a_ver = gates_ver(M3, m, R)
    for g, msg in f_ver:
        (F if of2 else aviso)(g, msg)
    R.setdefault("_avisos_escena", []).extend(a_ver)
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

# ---------- m610 · LO QUE SE MIRA, SE VE: un mismo rayo de la cámara al sujeto ----------
# La falta que más repetía el crítico 3D (3C11) y ningún gate medía: algo ajeno delante de lo que se mira, el sujeto hecho
# un punto, un rótulo cuyo pin quedó detrás de un cerro o de un edificio. Tres medidas con un mismo rayo, sobre los datos:
#   tapado        lo que la cámara mira (el punto de `mira`, o lo que sigue) queda detrás de otra cosa         → M3D18
#   primer plano  una sola cosa ajena, delante de lo que se mira, llena buena parte de la zona libre           → M3D18
#   tamaño        lo que la cámara sigue (o una persona puesta en el mundo) no llega a leerse en pantalla      → M3D18
#   ancla         el punto de una marca queda detrás de algo: el pin se dibujaría sobre lo que lo tapa         → M3D20
# Solo tapa lo que tiene un CUERPO que los datos conocen: actores y flotas, los edificios del set (su prisma), las partes
# que publica una pieza (`_cosas`), lo que publica la regla `tapan` de un tipo (las copas del ambiente) y, en pais y
# ciudad, el relieve. La caja de la ficha de una pieza entera (`gruesa`) no: es un lugar con huecos. Los umbrales (VER) se
# calibraron con los 31 videos entregados al 2026-12-01 (referencias/diseno/maqueta3d.md → «Lo que se mira, se ve»).
VER = {
    "tapa_s": 1.5,       # tapado: más de estos segundos SEGUIDOS con lo que se mira detrás de algo ajeno (ningún entregado pasa de 0.5 s)
    "plano": 0.15,       # primer plano: parte del cuadro (o de su zona libre) que cubre UNA cosa ajena delante de lo que se mira…
    "plano_s": 2.0,      # … durante más de estos segundos seguidos (el prisma de el-trébol: 21 % 4.5 s; el techo de acuífero: 27 % 4.5 s)
    "ancla": 0.30,       # ancla: parte de la ventana de una marca con su punto tapado
    "tam_sigue": 80,     # tamaño: px (en 9:16, 1920 de alto; en otro formato, en proporción) del lado mayor de lo que la cámara sigue o del actor protagonista…
    "tam_gente": 40,     # … si es una persona, estos
    "tam_s": 2.0,        # … por debajo, más de estos segundos seguidos mientras está en cuadro
    "tam_punto": 30,     # una persona puesta en el mundo (un actor con `gente`) que nunca llega a estos px de alto es un punto (aviso)
    "gente_en_cuadro": 0.30,   # … si pasa en cuadro esta parte del tramo
    "lejos_x": 1.0,      # M3D18 con el oficio 2: lo que se mira, a no más de su distancia de lectura (antes, al doble: UMBRAL.lejos_x)
    "junto": 0.15,       # un actor a menos de esta parte de la distancia de la cámara de lo que se mira (o de un ancla) es el sujeto, no lo que tapa (como M3D20)
}
PASO_ANCLA = 0.25
REJILLA_PLANO = (12, 18)


def rayo_caja(e, p, c, hasta=0.97):
    """¿El segmento del ojo `e` al punto `p` atraviesa la caja de la cosa `c` (con `z0` puesto)? Sin el último tramo
    (`hasta`): el punto está SOBRE su propia cosa."""
    dx, dy = c["dx"], c["dy"]
    loc = lambda q: ((q[0] - c["x"]) * dx + (q[1] - c["y"]) * dy, -(q[0] - c["x"]) * dy + (q[1] - c["y"]) * dx, q[2] - c["z0"])   # noqa: E731
    a, b = loc(e), loc(p)
    t0, t1 = 0.0, hasta
    for i, (lo, hi) in enumerate(((-c["l"] / 2.0, c["l"] / 2.0), (-c["a"] / 2.0, c["a"] / 2.0), (0.0, c["h"]))):
        d = b[i] - a[i]
        if abs(d) < 1e-12:
            if a[i] < lo or a[i] > hi:
                return False
            continue
        u0, u1 = (lo - a[i]) / d, (hi - a[i]) / d
        t0, t1 = max(t0, min(u0, u1)), min(t1, max(u0, u1))
        if t0 > t1:
            return False
    return True


def _caja_minima(xs, ys):
    """La caja girada más chica que encierra un polígono (un edificio largo en diagonal no es su caja alineada a los ejes)
    → (x, y, largo, ancho, dx, dy)."""
    mejor, n = None, len(xs)
    for i in range(n):
        ex, ey = xs[(i + 1) % n] - xs[i], ys[(i + 1) % n] - ys[i]
        L = math.hypot(ex, ey)
        if L < 1e-9:
            continue
        dx, dy = ex / L, ey / L
        us, vs = [x * dx + y * dy for x, y in zip(xs, ys)], [-x * dy + y * dx for x, y in zip(xs, ys)]
        area = (max(us) - min(us)) * (max(vs) - min(vs))
        if mejor is None or area < mejor[0]:
            mejor = (area, (min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2, max(us) - min(us), max(vs) - min(vs), dx, dy)
    if mejor is None:
        return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, max(xs) - min(xs), max(ys) - min(ys), 1.0, 0.0
    _, cu, cv, l, a, dx, dy = mejor
    return cu * dx - cv * dy, cu * dy + cv * dx, l, a, dx, dy


def _en_poligono(x, y, xs, ys):
    dentro, n = False, len(xs)
    for i in range(n):
        j = (i - 1) % n
        if (ys[i] > y) != (ys[j] > y) and x < (xs[j] - xs[i]) * (y - ys[i]) / ((ys[j] - ys[i]) or 1e-12) + xs[i]:
            dentro = not dentro
    return dentro


def _dentro(k, p, margen=0.0):
    """¿El punto p cae (en planta) dentro de la cosa k? Un edificio, por su polígono; lo demás, por su caja (con `margen`)."""
    if k.get("pol"):
        return _en_poligono(p[0], p[1], k["pol"][0], k["pol"][1])
    lx, ly = (p[0] - k["x"]) * k["dx"] + (p[1] - k["y"]) * k["dy"], -(p[0] - k["x"]) * k["dy"] + (p[1] - k["y"]) * k["dx"]
    return abs(lx) <= k["l"] / 2.0 + margen and abs(ly) <= k["a"] / 2.0 + margen


def tapan(M3, R, t, gruesas=False):
    """Lo que puede TAPAR en t → cajas {clave, de, x, y, z0, l, a, h, dx, dy, r, nivel, …}: actores y flotas, las partes
    que publican las piezas (`_cosas`), los edificios del set (la caja girada de su polígono, no la alineada a los ejes que
    usa `cosas`) y lo que publica la regla `tapan(pz, um)` de un tipo (scripts/maqueta_tipos/ambiente.py: copas, pinos y
    ranchos). `gruesas`: también la caja de la ficha de una pieza entera (solo para estimar, en `encuadre`)."""
    S, um = R["_set"], 1.0 / R["mundo"]["unidad_m"]
    fijo = R.get("_tapan")
    if fijo is None:
        fijo, edif = [], set()
        for pz in R["piezas"]:
            if pz["tipo"] == "edificios":
                edif.add(pz["id"])
                for e in pz.get("edificios") or []:
                    xs, ys = e[1::2], e[2::2]
                    x, y, l, a, dx, dy = _caja_minima(xs, ys)
                    fijo.append({"clave": "un edificio", "tipo": "edificios", "de": pz["id"], "x": x, "y": y, "l": l, "a": a, "h": float(e[0]) * um, "dx": dx, "dy": dy,
                                 "lev": 0.0, "nivel": "fondo", "pol": (xs, ys)})
            rg = M3.reglas(pz["tipo"])
            if rg and hasattr(rg, "tapan"):
                fijo += [dict(k, de=pz["id"], tipo=pz["tipo"], nivel="ambiente") for k in rg.tapan(pz, um)]
        for k in fijo:
            k["z0"], k["r"] = S.suelo(k["x"], k["y"]) + k["lev"], math.hypot(k["l"], k["a"]) / 2.0
        R["_tapan"], R["_tapan_edif"] = fijo, edif
    out = list(fijo)
    for k in cosas(M3, R, t):
        if k["h"] <= 0 or (k["gruesa"] and not gruesas) or k["de"] in R["_tapan_edif"] or (gruesas and k["gruesa"] and k["nivel"] == "fondo"):
            continue
        k["z0"] = _suelo_de(S, k)(k["x"], k["y"]) + k["lev"]
        k["r"] = math.hypot(k["l"], k["a"]) / 2.0
        out.append(k)
    return out


def _medio_cuerpo(M3, R, ref, x, y, z):
    """A qué altura se apunta el rayo: si el punto es un lugar de una pieza entera (su caja es la de su ficha: una estación,
    un beneficio), a media altura de su cuerpo; lo que la tapa tiene que tapar eso, no solo su pie."""
    altos = R.get("_altos")
    if altos is None:
        altos = R["_altos"] = {c["de"]: c["h"] for c in cosas(M3, R, 0.0) if c["gruesa"] and c["de"] is not None}
    h = altos.get(dueno(R, ref))
    return max(z, R["_set"].suelo(x, y) + h / 2.0) if h else z


def dueno(R, ref):
    """La pieza de la que es un lugar («pieza.lugar»), una pieza o lo que se sigue ({actor: id}) → su id, o None."""
    ids = R.get("_ids")
    if ids is None:
        ids = R["_ids"] = {p["id"] for p in R["piezas"]}
    if isinstance(ref, dict):
        ref = ref.get("actor") or ref.get("flujo")
    if isinstance(ref, str):
        return ref if ref in ids else (ref.split(".")[0] if ref.split(".")[0] in ids else None)
    return None


def _propias(cajas, p, de=()):
    """Las piezas que SON lo que hay en p: las que se nombran (`de`), aquellas entre cuyas partes cae el punto (la caja que
    encierra todas las `_cosas` de una pieza: un pueblo, un nudo vial) y la de la cosa que está en el punto."""
    por = {}
    for k in cajas:
        if k.get("parte") and k.get("de") is not None:
            b = por.setdefault(k["de"], [1e18, 1e18, -1e18, -1e18])
            b[0], b[1], b[2], b[3] = min(b[0], k["x"] - k["r"]), min(b[1], k["y"] - k["r"]), max(b[2], k["x"] + k["r"]), max(b[3], k["y"] + k["r"])
    out = {d for d in de if d} | {d for d, b in por.items() if b[0] <= p[0] <= b[2] and b[1] <= p[1] <= b[3]}
    # … y la pieza de la cosa de la historia (no el tejido del mundo) que está en el punto, como elige M3D18 lo que se mira:
    # la fila de volteos que la cámara recorre es el sujeto, no un primer plano
    cs = [k for k in cajas if k.get("nivel") not in ("fondo", "ambiente") and k.get("de") is not None]
    if cs:
        k = min(cs, key=lambda k: math.hypot(k["x"] - p[0], k["y"] - p[1]) - max(k["l"], k["a"]) / 2)
        if math.hypot(k["x"] - p[0], k["y"] - p[1]) <= max(k["l"], k["a"]):
            out.add(k["de"])
    return out


def tapa(R, ojo, p, cajas, dist, propias=(), junto=0.0, sin_gente=False):
    """LO PRIMERO que tapa el segmento del ojo al punto p → la caja (o {"clave": "el relieve"}), o None si se ve.
    No tapan: lo de las piezas `propias` (el punto es de ellas), la cosa en la que el punto está, un actor a menos de `junto`
    del punto (es lo que se mira) ni, en un esquema, el suelo (su relieve lo pone cada pieza y no se conoce entero).
    `sin_gente`: una persona tampoco (el pin de una marca dibujado sobre quien está parado delante de su puerta se lee bien)."""
    S = R["_set"]
    ex, ey, px, py = ojo[0], ojo[1], p[0], p[1]
    L2 = (px - ex) ** 2 + (py - ey) ** 2 or 1e-12
    for k in cajas:
        if (k.get("de") is not None and k["de"] in propias) or (sin_gente and k.get("gente")):
            continue
        u = min(1.0, max(0.0, ((k["x"] - ex) * (px - ex) + (k["y"] - ey) * (py - ey)) / L2))
        if math.hypot(ex + (px - ex) * u - k["x"], ey + (py - ey) * u - k["y"]) > k["r"]:
            continue      # en planta, la caja queda lejos del rayo
        if _dentro(k, p, 0.02 * dist) or (junto and k.get("clase") == "objeto" and math.hypot(k["x"] - px, k["y"] - py) <= junto):
            continue
        if rayo_caja(ojo, p, k):
            return k
    if S.escala != "esquema":
        for i in range(1, 16):
            u = i / 16.0 * 0.96
            x, y, z = (ojo[j] + (p[j] - ojo[j]) * u for j in range(3))
            if S.dentro(x, y) and S.suelo(x, y) > z + 0.02 * dist:
                return {"clave": "el relieve", "nivel": "relieve", "de": None}
    return None


def cubre(cam, Z, k, M3, caja=None):
    """Parte del cuadro (o de `caja` = (x0, y0, x1, y1) en px: la zona libre) cuyos rayos atraviesan la caja k, con una
    rejilla de REJILLA_PLANO rayos: lo que esa cosa llena, girada como esté (el rectángulo que la encierra en pantalla la
    exagera)."""
    ex, ey, ez = ojo = M3.ojo_de(cam)
    fx, fy, fz = cam["x"] - ex, cam["y"] - ey, cam["alt"] - ez
    n = math.sqrt(fx * fx + fy * fy + fz * fz) or 1e-9
    fx, fy, fz = fx / n, fy / n, fz / n
    rx, ry = fy, -fx
    n = math.hypot(rx, ry) or 1e-9
    rx, ry = rx / n, ry / n
    ux, uy, uz = ry * fz, -rx * fz, rx * fy - ry * fx
    foco, W, H, sube = 1 / math.tan(math.radians(cam["fov"]) / 2), Z["W"], Z["H"], Z["H"] / 2 - Z["centro_y"]
    x0, y0, x1, y1 = caja or (0.0, 0.0, float(W), float(H))
    nx, ny = REJILLA_PLANO
    lejos, cuenta = 60.0 * max(cam["dist"], 1e-6), 0
    for j in range(ny):
        b = (1 - 2 * (y0 + (j + 0.5) * (y1 - y0) / ny + sube) / H) / foco
        for i in range(nx):
            a = (2 * (x0 + (i + 0.5) * (x1 - x0) / nx) / W - 1) * (W / float(H)) / foco
            cuenta += rayo_caja(ojo, (ex + (fx + a * rx + b * ux) * lejos, ey + (fy + a * ry + b * uy) * lejos, ez + (fz + b * uz) * lejos), k, 1.0)
    return cuenta / float(nx * ny)


def _clave_en(R, t):
    cam, i = R["camara"], 0
    while i < len(cam) - 2 and t > cam[i + 1]["t"]:
        i += 1
    return i


def _texto_ref(ref):
    """Cómo se escribe en `--ver` lo que una clave mira (un lugar, una pieza, un actor o [x, y])."""
    if isinstance(ref, dict):
        return str(ref.get("actor") or ref.get("flujo") or "")
    return ref if isinstance(ref, str) else ("'[%g, %g]'" % (ref[0], ref[1]) if isinstance(ref, (list, tuple)) and len(ref) == 2 else "")


def _lado(c, pr, S):
    """El lado mayor (px) del rectángulo en pantalla de una cosa, o None si no se proyecta."""
    r = _rect(c, pr, S)
    return (max(r[2] - r[0], r[3] - r[1]), r) if r else (None, None)


def se_ve(M3, m, R, ts=None):
    """Las medidas de «lo que se mira, se ve» en las muestras `ts` del tramo (por defecto, una cada PASO_S) →
    {mira: [(t, quién tapa | None, ref)], plano: [(t, parte del cuadro, quién, ref)], sigue: {id: [(t, px, es gente, la sigue)]},
     gente: {id: (muestras en cuadro, px máximo, objeto)}, n}. `m`: la maqueta del tramo (de ahí salen los `mira` como se
    escribieron: de qué pieza es cada lugar)."""
    Z, S, dur, U = R["zona"], R["_set"], R["dur"], VER
    um = 1.0 / R["mundo"]["unidad_m"]
    ts = ts if ts is not None else ([min(dur, PASO_S * k) for k in range(int(dur / PASO_S) + 1)] or [0.0])
    x0, y0, x1, y1 = zona_libre(Z)
    area = float(Z["W"] * Z["H"])
    crudas = (m or {}).get("camara") or []
    ref_de = lambda i: (crudas[i].get("mira") if i < len(crudas) else None)   # noqa: E731
    actores = [pz for pz in R["piezas"] if pz["tipo"] == "actor" and pz["id"] in (R.get("_moviles") or {})]
    out = {"mira": [], "plano": [], "sigue": {}, "gente": {}, "n": len(ts)}
    prota = R.get("protagonista")
    for t in ts:
        cam = M3.camara_en(R["camara"], t)
        ojo, pr = M3.ojo_de(cam), M3.proyector(cam, Z["W"], Z["H"], Z["H"] / 2 - Z["centro_y"])
        cajas = tapan(M3, R, t)
        i = _clave_en(R, t)
        j = min(i + 1, len(R["camara"]) - 1)
        ref = ref_de(j if t > (R["camara"][i]["t"] + R["camara"][j]["t"]) / 2.0 else i)
        p = (cam["x"], cam["y"], _medio_cuerpo(M3, R, ref, cam["x"], cam["y"], cam["alt"]))
        sig = (R["camara"][i].get("sigue") or {}).get("movil")
        if sig != (R["camara"][j].get("sigue") or {}).get("movil"):
            sig = None      # la cámara lo está soltando (o tomando): en ese vuelo no lo sigue
        propias = _propias(cajas, p, (dueno(R, ref_de(i)), dueno(R, ref_de(j)), sig))
        junto = U["junto"] * cam["dist"]
        k = tapa(R, ojo, p, cajas, cam["dist"], propias, junto)
        out["mira"].append((t, k["clave"] if k else None, ref))
        # primer plano: UNA cosa ajena, delante de lo que se mira, que llena la zona libre
        fx, fy, fz = ((p[n] - ojo[n]) / max(cam["dist"], 1e-9) for n in range(3))
        peor = (0.0, None)
        for o in cajas:
            if (o.get("de") is not None and o["de"] in propias) or (o.get("clase") == "objeto" and math.hypot(o["x"] - p[0], o["y"] - p[1]) <= junto):
                continue
            en = _dentro(o, p, 0.02 * cam["dist"])
            if (en and o.get("nivel") not in ("fondo", "ambiente")) or (
                    not en and (o["x"] - ojo[0]) * fx + (o["y"] - ojo[1]) * fy + (o["z0"] + o["h"] / 2.0 - ojo[2]) * fz >= cam["dist"]):
                continue      # es la cosa de la historia en la que está lo que se mira, o queda detrás (el fondo de la escena)
            r = _rect(o, pr, S)
            if not r or max(0.0, min(r[2], Z["W"]) - max(r[0], 0.0)) * max(0.0, min(r[3], Z["H"]) - max(r[1], 0.0)) < 0.5 * U["plano"] * area:
                continue
            c = max(cubre(cam, Z, o, M3), cubre(cam, Z, o, M3, (x0, y0, x1, y1)))   # del cuadro entero, o de la zona libre (sin la banda de los subtítulos)
            if c > peor[0]:
                peor = (c, o["clave"])
        out["plano"].append((t, peor[0], peor[1], ref))
        # tamaño: lo que la cámara sigue, y las personas puestas en el mundo
        for pz in actores:
            x, y, dx, dy, _, vis = R["_moviles"][pz["id"]].en(t, 0)
            fo = M3.ficha(pz["objeto"], "objeto") or {}
            if not vis or not (pz["id"] in (sig, prota) or fo.get("gente")):
                continue
            l, a, h = (d * um for d in _caja_de(fo, float(pz.get("tamano", 1))))
            lado, r = _lado({"x": x, "y": y, "l": l, "a": a, "h": h, "dx": dx, "dy": dy, "lev": float(pz.get("lev", 0)) * um}, pr, S)
            en_zona = bool(r) and not (r[2] < x0 or r[0] > x1 or r[3] < y0 or r[1] > y1)
            if en_zona and pz["id"] in (sig, prota):   # lo que la cámara sigue, y el actor protagonista mientras está en cuadro
                out["sigue"].setdefault(pz["id"], []).append((t, lado, bool(fo.get("gente")), pz["id"] == sig))
            if fo.get("gente") and en_zona:
                g = out["gente"].setdefault(pz["id"], [0, 0.0, pz["objeto"]])
                g[0], g[1] = g[0] + 1, max(g[1], r[3] - r[1])
    return out


def anclas(M3, m, R):
    """El ancla de cada marca frente a lo que la tapa (cada PASO_ANCLA s de su ventana) →
    [{n, texto, ref, tapada (parte de la ventana), quien, tramos: [[a, b], …] (segundos del tramo en que está tapada)}]."""
    dur, crudas, out = R["dur"], (m or {}).get("marcas") or [], []
    for n, k in enumerate(R["marcas"]):
        if not (0 <= k["t"] < k["hasta"] <= dur + 1e-6):
            continue
        ref = crudas[n].get("lugar") if n < len(crudas) else None
        pm, quien, tramos, tot, tap, t = (k["x"], k["y"], _medio_cuerpo(M3, R, ref, k["x"], k["y"], k["z"])), {}, [], 0, 0, k["t"]
        while t < k["hasta"] - 1e-9:
            cam = M3.camara_en(R["camara"], t)
            cajas = tapan(M3, R, t)
            o = tapa(R, M3.ojo_de(cam), pm, cajas, cam["dist"], _propias(cajas, pm, (dueno(R, ref),)), VER["junto"] * cam["dist"], True)
            tot += 1
            if o:
                tap += 1
                quien[o["clave"]] = quien.get(o["clave"], 0) + 1
                if tramos and abs(tramos[-1][1] - t) < 1e-6:
                    tramos[-1][1] = round(t + PASO_ANCLA, 3)
                else:
                    tramos.append([round(t, 3), round(t + PASO_ANCLA, 3)])
            t += PASO_ANCLA
        for tr in tramos:
            tr[1] = min(tr[1], round(k["hasta"], 3))
        out.append({"n": n, "texto": k["texto"], "ref": ref, "tapada": tap / float(tot) if tot else 0.0, "quien": max(quien, key=quien.get) if quien else "", "tramos": tramos})
    return out


def _racha(marcas_t, paso=PASO_S):
    """La racha más larga de muestras seguidas que cumplen → (segundos, desde, lo que más se repite en ella). marcas_t:
    [(t, cumple, quién)]."""
    mejor, ini, quien = (0.0, 0.0, None), None, {}
    for t, si, q in list(marcas_t) + [(None, False, None)]:
        if si:
            if ini is None:
                ini, quien = t, {}
            quien[q] = quien.get(q, 0) + 1
            fin = t
        elif ini is not None:
            if fin - ini + paso > mejor[0]:
                mejor = (fin - ini + paso, ini, max(quien, key=quien.get))
            ini = None
    return mejor


def gates_ver(M3, m, R):
    """M3D18 (m610) de un tramo de cerca: lo que se mira se ve → ([(gate, mensaje)] que fallan, [avisos «M3D18 …»]).
    Gate fechado: lo llama `gates`, que lo deja en aviso en una maqueta anterior al oficio 2."""
    U, Z, F, A = VER, R["zona"], [], []
    v = se_ve(M3, m, R)
    k_px = Z["H"] / 1920.0
    ver = lambda ref: (" · pruébalo: `video3d.py encuadre <TRABAJO> --escena <N> --ver %s`" % _texto_ref(ref)) if _texto_ref(ref) else ""   # noqa: E731
    s, t0, q = _racha([(t, bool(k), k) for t, k, _ in v["mira"]])
    if s > U["tapa_s"] + 1e-6:
        ref = next((r for t, k, r in v["mira"] if abs(t - t0) < 1e-6), None)
        F.append(("M3D18", "lo que la cámara mira%s queda detrás de «%s» %.1f s seguidos, desde el segundo %.1f (tope %.1f s): no se ve lo que la voz nombra. "
                  "Gira la cámara, súbela o mira a un lado de lo que tapa%s" % (" (%s)" % _texto_ref(ref) if _texto_ref(ref) else "", q, s, t0, U["tapa_s"], ver(ref))))
    s, t0, q = _racha([(t, c >= U["plano"], k) for t, c, k, _ in v["plano"]])
    if s > U["plano_s"] + 1e-6:
        ref = next((r for t, c, k, r in v["plano"] if abs(t - t0) < 1e-6), None)
        peor = max(c for t, c, k, _ in v["plano"] if t0 - 1e-6 <= t <= t0 + s)
        F.append(("M3D18", "«%s» llena hasta %d %% del cuadro delante de lo que se mira%s durante %.1f s, desde el segundo %.1f (tope %d %% por %.1f s): un primer "
                  "plano que no es el sujeto. Gira la cámara o súbela hasta dejarlo al borde%s"
                  % (q, round(100 * peor), " (%s)" % _texto_ref(ref) if _texto_ref(ref) else "", s, t0, round(100 * U["plano"]), U["plano_s"], ver(ref))))
    for pid, serie in v["sigue"].items():
        minimo = (U["tam_gente"] if serie[0][2] else U["tam_sigue"]) * k_px
        s, t0, _ = _racha([(t, px < minimo, None) for t, px, _, _ in serie])
        if s > U["tam_s"] + 1e-6:
            chico = min(px for t, px, _, _ in serie if t0 - 1e-6 <= t <= t0 + s)
            F.append(("M3D18", "«%s» (%s) mide %d px en pantalla durante %.1f s, desde el segundo %.1f (mínimo %d px; tope %.1f s por debajo): es un punto a tamaño "
                      "de teléfono. Acerca esas claves de cámara (≈ %d %% de su distancia) o súbele `tamano`%s"
                      % (pid, "lo que la cámara sigue" if any(x[3] for x in serie if t0 - 1e-6 <= x[0] <= t0 + s) else "el protagonista de este mundo", round(chico), s, t0, round(minimo), U["tam_s"],
                         round(100 * max(0.2, chico / minimo)), ver({"actor": pid}))))
    for pid, (n, px, obj) in sorted(v["gente"].items()):
        if pid in v["sigue"]:
            continue
        if n / float(v["n"]) >= U["gente_en_cuadro"] and px < U["tam_punto"] * k_px:
            A.append("M3D18 «%s» (%s) está en cuadro %d %% del tramo y nunca pasa de %d px de alto (se lee desde %d): es un punto. Acerca una clave de cámara "
                     "a esa persona, súbele `tamano` o quítala" % (pid, obj, round(100 * n / float(v["n"])), round(px), round(U["tam_punto"] * k_px)))
    return F, A


def gates_ancla(M3, m, R):
    """M3D20 (m610): el ancla de una marca no queda detrás de un cerro, un edificio u otra cosa → [mensajes] (sin el gate)."""
    out = []
    for a in anclas(M3, m, R):
        if a["tapada"] > VER["ancla"] + 1e-9:
            out.append("el ancla de la marca «%s» queda detrás de «%s» %d %% de su ventana (tope %d %%), desde el segundo %.1f: el punto se dibuja sobre lo que "
                       "la tapa. Mueve la clave de cámara, ancla la marca a un lugar que se vea o súbela con `lev`%s"
                       % (a["texto"], a["quien"], round(100 * a["tapada"]), round(100 * VER["ancla"]), a["tramos"][0][0],
                          (" · pruébalo: `video3d.py encuadre <TRABAJO> --escena <N> --ver %s`" % _texto_ref(a["ref"])) if _texto_ref(a["ref"]) else ""))
    return out


# ---------- m612 · EL MISMO PLANO: la cámara casi no cambia ----------
# C3D7 (video3d.py) cuenta cada clave de cámara como «algo nuevo»; aquí se mide, con la cámara de verdad, cuándo el plano
# es el mismo: respecto al primer cuadro de la ventana, la distancia cambia menos de `dist`, el azimut menos de `azimut`
# grados, la elevación menos de `elevacion` y lo que mira se corre menos de `dist` × la distancia. Calibrado con los 31
# videos entregados (referencias/diseno/maqueta3d.md → «El mismo plano»); lo usa video3d.pistas_plano, que le resta lo que
# entra (eventos, marcas, anotaciones, cifras, titulares) y avisa desde `segundos`.
PLANO = {"dist": 0.15, "azimut": 10.0, "elevacion": 5.0, "segundos": 5.0}


def planos_quietos(M3, R, paso=PASO_S):
    """Las ventanas del tramo en que la cámara da el MISMO PLANO → [(desde, hasta)] en segundos del tramo (una muestra
    cada `paso`; lo que la cámara sigue se mueve con ella: cuenta lo que cambia el encuadre, no el lugar)."""
    dur, cam, U = R["dur"], R["camara"], PLANO
    if not cam:
        return []
    out, ini, c0, prev = [], None, None, 0.0
    for t in [min(dur, paso * k) for k in range(int(dur / paso) + 1)] + [None]:
        c = M3.camara_en(cam, t) if t is not None else None
        sigue = c is not None and bool(cam[_clave_en(R, t)].get("sigue"))
        igual = (c is not None and c0 is not None and abs(math.log(max(c["dist"], 1e-9) / max(c0["dist"], 1e-9))) < math.log(1 + U["dist"])
                 and abs(c["azimut"] - c0["azimut"]) < U["azimut"] and abs(c["elevacion"] - c0["elevacion"]) < U["elevacion"]
                 and (sigue or math.hypot(c["x"] - c0["x"], c["y"] - c0["y"]) < U["dist"] * c0["dist"]))
        if not igual:
            if ini is not None and prev > ini:
                out.append((ini, prev))
            ini, c0 = t, c
        prev = t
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
