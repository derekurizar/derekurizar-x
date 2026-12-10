"""Pieza «palaciokmcero»: el Palacio Nacional (el mismo volumen de `palacionacional`, 127 × 70 × 30 m) con la PLAZA entera
al frente de su entrada, la gente que la cruza caminando, la placa del kilómetro cero en el ingreso (sin texto) y, si se
pide, las calles que salen de la plaza encendiéndose desde la placa hacia fuera («de ahí parten los caminos»).

Todo en METROS locales (u, v) × `tamano`: u va de la planta hacia la fachada que da a la plaza (`rumbo`), v a su izquierda.
- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): centro (el palacio), fachada (el pie de la entrada), km0 (la
  placa), acera (la acera de enfrente) y plaza (el centro de la plaza entera).
- `_recorte`: la huella (palacio, sus calles y la plaza): `calles` no dibuja dentro (la pieza trae las suyas).
- `salidas`: los tramos de las calles del mundo (capa «calles», por `salidas_clases`) que quedan FUERA de la huella y a
  menos de `salidas_largo_m` de la placa, cada punto con su distancia en metros a la placa (s): el encendido avanza en
  círculo desde la placa y las enciende de adentro hacia fuera, sin elegir rutas ni un lado cardinal. Sin calles en el
  mundo (un esquema sin receta de calles), un damero genérico alineado con la plaza (`salidas_genericas`: las dibuja).
- Ningún lado es un dato de brújula: `rumbo` lo pone quien arma la maqueta (del plano, no de una fuente).
La misma geometría vive en video/maqueta/piezas/palaciokmcero.js (constantes DU, DV, UA, UC, UE, UP, VX, CR, AR, PLACA_U).
Resuelta: {x, y, rumbo, tamano, plaza_m, plaza_ancho_m, plaza_desvio_m, personas, gente_tamano, placa_km0, estrella, salidas_desde, salidas_dur,
salidas_largo_m, salidas, salidas_genericas, semilla, usa}."""
import math

from maqueta_tipos import _mundo as MU
from maqueta_tipos import _relieve as RL

DU, DV = 35.0, 63.5
AC, CA, AE, PZ, AR, CR, VX = 6.0, 10.0, 6.0, 30.0, 4.0, 10.0, 80.0
UA = DU + AC
UC = UA + CA
UE = UC + AE
UP = UE + PZ
PLACA_U = DU + 2.9
CLASES = ("autopista", "primaria", "secundaria", "terciaria", "residencial", "peatonal")


def _huella_uv(plaza_m, ancho=160.0, desvio=0.0):
    """Los dos rectángulos (u0, u1, v0, v1) en metros locales que ocupa la pieza: el palacio con sus calles, la acera de
    enfrente y la franja de plaza (±VX), y la explanada (de `ancho` corrida `desvio` por v) con sus calles y su acera."""
    uq = UP + plaza_m
    vl, vr = desvio - ancho / 2.0, desvio + ancho / 2.0
    return [(-DU - AR - CR, UP, -VX, VX), (UP, uq + CR + 4.0, vl - CR - 4.0, vr + CR + 4.0)]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "plaza_m": float(p["plaza_m"]),
         "plaza_ancho_m": float(p["plaza_ancho_m"]), "plaza_desvio_m": float(p["plaza_desvio_m"]), "personas": int(p["personas"]), "gente_tamano": float(p["gente_tamano"]),
         "placa_km0": bool(p["placa_km0"]), "estrella": bool(p["estrella"]), "semilla": int(p["semilla"]),
         "salidas_desde": (float(p["salidas_desde"]) if p.get("salidas_desde") is not None else None),
         "salidas_dur": float(p["salidas_dur"]), "salidas_largo_m": float(p["salidas_largo_m"]),
         "podio": "terreno" if p.get("podio") == "terreno" else "muro",
         # m(b3): la gente camina DENTRO de lo que cubre el piso (una `pila` sobre la plaza): los pies se hunden hasta
         # `hundir_m` bajo su cara de arriba; `paso` «caminar_alto» = el paso lento de quien camina en algo suelto
         "suelo_pieza": p.get("suelo_pieza") or None, "hundir_m": float(p.get("hundir_m", 0.5)),
         "paso": "caminar_alto" if p.get("paso") == "caminar_alto" else "caminar"}
    malas = [c for c in p["salidas_clases"] if c not in CLASES]
    if malas:
        raise X.m3.Falla("M3D2", "%s: `salidas_clases` lleva %s, y van: %s" % (que, ", ".join("«%s»" % c for c in malas), ", ".join(CLASES)))
    # la pieza dibuja el palacio con el módulo de `palacionacional` (y a la gente con `persona`)
    r["usa"] = ["palacionacional"] + (["persona"] if r["personas"] else [])
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um                     # metros locales → unidades de la escena
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    W = lambda u, v: (r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k)
    uq = UP + r["plaza_m"]
    lug = {"centro": ("Palacio", (0.0, 0.0), 0.8), "fachada": ("Entrada", (DU, 0.0), 0.6),
           "km0": ("Kilómetro cero", (PLACA_U, 0.0), 0.7), "acera": ("Acera de enfrente", ((UC + UE) / 2, 0.0), 0.4),
           "plaza": ("Plaza", ((UE + uq) / 2, r["plaza_desvio_m"] * (uq - UP) / (uq - UE)), 0.6)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = W(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    hus = [[W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)] for (u0, u1, v0, v1) in _huella_uv(r["plaza_m"], r["plaza_ancho_m"], r["plaza_desvio_m"])]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in hu for c in q]} for hu in hus]

    # ---- el piso: la pieza es una explanada a nivel (el palacio y la plaza se arman sobre una cota). En un suelo con
    # pendiente publica su relieve (`_alturas`): la cota más alta de la huella menos el suelo de cada punto, para que
    # ctx.altura quede a nivel adentro (la gente, las marcas y la cámara pisan la plaza, no el cerro de abajo); el muro
    # de contención de los bordes lo dibuja el módulo desde ctx.suelo.
    suelo = getattr(X.S, "suelo_base", None) or getattr(X.S, "suelo", None)
    r["cota_dif"] = 0.0
    if suelo:
        paso = 4.0 / um
        cajas = []
        for hu in hus:
            xs, ys = [q[0] for q in hu], [q[1] for q in hu]
            x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
            nx, ny = int(math.ceil((x1 - x0) / paso)) + 1, int(math.ceil((y1 - y0) / paso)) + 1
            cajas.append((hu, (x0, y0, x1, y1), nx, ny))
        hs = []
        for hu, (x0, y0, x1, y1), nx, ny in cajas:
            for j in range(ny):
                for i in range(nx):
                    x, y = x0 + (x1 - x0) * i / (nx - 1), y0 + (y1 - y0) * j / (ny - 1)
                    if MU.dentro_pol(x, y, hu):
                        hs.append(suelo(x, y))
        if hs and max(hs) - min(hs) > 0.05:
            cota = max(hs) + 0.02
            r["cota_dif"] = round(cota - min(hs), 2)
            r["_alturas"] = [RL.malla(list(cj), nx, ny, lambda x, y: max(0.0, cota - suelo(x, y)), [c for q in hu for c in q])
                             for hu, cj, nx, ny in cajas]
            # m475: con `podio: "terreno"` el suelo de la ciudad sube hasta la explanada (lo dibuja el mundo: RL.dibujar) y el
            # módulo no levanta su muro de contención; por defecto («muro»), lo de siempre
            if r["podio"] == "terreno":
                r["_alturas"] = [RL.dibujar(c) for c in r["_alturas"]]

    # ---- las salidas: tramos de calle fuera de la huella, con su distancia a la placa (en metros)
    px, py = W(PLACA_U, 0.0)
    R1 = r["salidas_largo_m"] / um
    dentro = lambda x, y: any(MU.dentro_pol(x, y, hu) for hu in hus)
    salidas, genericas = [], False
    if r["salidas_desde"] is not None:
        calles = []
        try:
            calles = [q["puntos"] for q in MU.capa(X, "calles", que)["calles"] if q["clase"] in p["salidas_clases"]]
        except Exception:   # un mundo sin capa de calles: el damero genérico
            calles = []
        paso = 6.0 / um
        for pts in calles:
            run = []
            for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                L = math.hypot(bx - ax, by - ay)
                n = max(1, int(math.ceil(L / paso)))
                for j in range(n + 1 if (bx, by) == tuple(pts[-1]) else n):
                    t = j / n
                    x, y = ax + (bx - ax) * t, ay + (by - ay) * t
                    d = math.hypot(x - px, y - py)
                    if d <= R1 * 1.04 and not dentro(x, y):
                        run.append([round(x, 1), round(y, 1), round(d * um, 1)])
                    else:
                        if len(run) > 1:
                            salidas.append(run)
                        run = []
            if len(run) > 1:
                salidas.append(run)
        # sin calles de verdad: un damero genérico alineado con la plaza (cuadras de 100 m), fuera de la huella
        if len(salidas) < 3:
            genericas, salidas = True, []
            ext = r["salidas_largo_m"] + 40.0
            lineas = []
            for c in range(-6, 7):
                o = 100.0 * c
                lineas.append([(PLACA_U - ext, o), (PLACA_U + ext, o)])          # las paralelas a u
                lineas.append([(PLACA_U + o, -ext), (PLACA_U + o, ext)])         # las paralelas a v
            for (pa, pb) in lineas:
                run = []
                n = int(math.ceil(math.hypot(pb[0] - pa[0], pb[1] - pa[1]) / 6.0))
                for j in range(n + 1):
                    t = j / n
                    x, y = W(pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t)
                    d = math.hypot(x - px, y - py)
                    if d <= R1 * 1.04 and not dentro(x, y):
                        run.append([round(x, 1), round(y, 1), round(d * um, 1)])
                    else:
                        if len(run) > 1:
                            salidas.append(run)
                        run = []
                if len(run) > 1:
                    salidas.append(run)
    r["salidas"] = salidas
    r["salidas_genericas"] = genericas
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (por u), medio ancho (por v) en metros y el rumbo en radianes: del fondo del palacio al otro lado de la plaza."""
    k = pz.get("tamano", 1)
    R = _huella_uv(pz.get("plaza_m", 70.0), pz.get("plaza_ancho_m", 160.0), pz.get("plaza_desvio_m", 0.0))
    u0, u1 = min(q[0] for q in R), max(q[1] for q in R)
    v0, v1 = min(q[2] for q in R), max(q[3] for q in R)
    return (u1 - u0) / 2 * k, (v1 - v0) / 2 * k, math.radians(pz.get("rumbo", 0))
