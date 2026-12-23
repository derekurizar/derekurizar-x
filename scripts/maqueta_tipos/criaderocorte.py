"""Pieza «criaderocorte»: un recipiente de agua (tonel, llanta o pila) cortado de frente y agrandado (esquema, no a escala)
con el ciclo del zancudo adentro: el agua y su línea de nivel, la fila de huevos en la pared, larvas, pupas, el adulto que
sale y la hembra que pone; un cepillo que raspa la pared.

Centrada en `lugar` (el pie del corte, al centro de la cara cortada) y orientada por `rumbo` (f: del fondo hacia el CORTE,
que queda en f = 0; l: a su izquierda). La mitad de atrás del recipiente queda en f < 0. La misma cuenta de la geometría
(`geo`) vive en video/maqueta/piezas/criaderocorte.js.

Publica `_lugares` (también «<id>.<lugar>», con `lev` sobre el suelo): huevos (la fila, en la pared del fondo), nivel (la
línea del agua alta en la pared), larvas, pupa (la que flota y de la que sale el adulto), zancudo (donde se posa el
recién salido), hembra (donde se posa la que pone) y vista (el centro del encuadre)."""
import math

ZB = 0.05          # la losa del patio: el recipiente se apoya sobre ella
LOSA = 2.3         # la losa va ± LOSA·R a los lados (R = radio exterior del recipiente)


def geo(rec, alto):
    """Las medidas del recipiente (metros de maqueta, z desde el suelo del mundo)."""
    if rec == "pila":
        g = {"H": 0.55 * alto, "A": 0.75 * alto, "B": 0.5 * alto, "w": 0.08 * alto / 2.4 + 0.04}
        g.update(zF=ZB + 0.1, zT=ZB + g["H"])
        g["Rx"] = g["A"] + g["w"]
    elif rec == "llanta":
        rt = 0.3 * alto
        g = {"rt": rt, "rc": 0.84 * rt, "Rm": 0.6 * alto, "zc": ZB + rt, "slit": 0.45}
        g.update(zF=g["zc"] - g["rc"], zT=g["zc"] - g["rc"] * math.sin(g["slit"]))
        g["Rx"] = g["Rm"] + rt
    else:
        g = {"H": alto, "R": 0.46 * alto, "w": 0.022 * alto}
        g.update(zF=ZB + 0.06, zT=ZB + alto)
        g["Rx"] = g["R"] + g["w"]
    sp = g["zT"] - g["zF"]
    if rec == "llanta":
        g.update(zLow=g["zF"] + 0.42 * sp, zEgg=g["zF"] + 0.52 * sp, zHigh=g["zF"] + 0.8 * sp, zDry=g["zF"] + 0.12 * sp)
    else:
        g.update(zLow=g["zF"] + 0.38 * sp, zEgg=g["zF"] + 0.43 * sp, zHigh=g["zF"] + 0.55 * sp, zDry=g["zF"] + 0.07 * sp)
    g["rec"] = rec
    g["s"] = 0.17 * alto            # largo del zancudo agrandado
    return g


def pared(g, th, z):
    """El radio de la pared interior en el ángulo th (0 = l+, pi/2 = el fondo) y la altura z."""
    if g["rec"] == "pila":
        c, s = abs(math.cos(th)), math.sin(th)
        return 1.0 / max(c / g["A"], s / g["B"], 1e-6)
    if g["rec"] == "llanta":
        d = max(0.0, g["rc"] ** 2 - (z - g["zc"]) ** 2)
        return g["Rm"] + math.sqrt(d)
    return g["R"]


def dentro(g, th, z):
    """El radio interior (la otra orilla del agua): 0 salvo en la llanta."""
    if g["rec"] == "llanta":
        d = max(0.0, g["rc"] ** 2 - (z - g["zc"]) ** 2)
        return g["Rm"] - math.sqrt(d)
    return 0.0


def punto(g, th, frac, z):
    """Un punto del agua: frac 0 = la orilla interior, 1 = la pared."""
    r0, r1 = dentro(g, th, z), pared(g, th, z)
    r = r0 + (r1 - r0) * frac
    return r * math.cos(th), -r * math.sin(th)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2)}
    for k in ("rumbo", "tamano", "alto_m", "nivel", "poner", "eclosionar", "pupar", "emerger", "secar", "cepillar"):
        r[k] = float(p[k])
    for k in ("huevos", "larvas", "semilla"):
        r[k] = int(p[k])
    r["recipiente"] = p["recipiente"]
    r["tapa"] = bool(p["tapa"])
    if r["tapa"] and r["recipiente"] == "llanta":
        X.avisos.append("%s: una llanta no lleva tapa; `tapa` no se dibuja" % que)
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    g = geo(r["recipiente"], r["alto_m"])

    def mundo(lv, f):
        return [r["x"] + (f * ux - lv * uy) * k, r["y"] + (f * uy + lv * ux) * k]

    s = g["s"]
    sitios = {
        "huevos": ("Huevos en la pared", punto(g, math.pi / 2, 0.97, g["zEgg"]), g["zEgg"], 0.9),
        "nivel": ("Nivel del agua", punto(g, 0.72 * math.pi, 0.98, g["zHigh"]), g["zHigh"], 0.6),
        "larvas": ("Larvas", punto(g, 0.5 * math.pi, 0.5, g["zHigh"]), g["zHigh"] - 0.6 * s, 0.8),
        "pupa": ("Pupa", punto(g, 0.32 * math.pi, 0.55, g["zHigh"]), g["zHigh"], 0.7),
        "zancudo": ("Zancudo recién salido", punto(g, 0.27 * math.pi, 0.95, g["zHigh"] + 0.9 * s), g["zHigh"] + 0.9 * s, 0.7),
        "hembra": ("Hembra que pone", punto(g, 0.42 * math.pi, 0.95, g["zEgg"] + 0.6 * s), g["zEgg"] + 0.6 * s, 0.7),
        "vista": ("Vista del corte", (0.0, -0.35 * pared(g, math.pi / 2, g["zHigh"])), g["zHigh"], 0.2),
    }
    r["_lugares"] = {}
    for i, (nombre, (lv, ff), lev, peso) in sitios.items():
        x, y = mundo(lv, ff)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 3), "y": round(y, 3), "peso": peso, "lev": round(lev * k, 3)}
    return r


def centro(pz, G):
    """El centro del recipiente (la mitad de atrás queda en f < 0)."""
    g = geo(pz.get("recipiente", "tonel"), pz.get("alto_m", 2.4))
    a = math.radians(pz.get("rumbo", 270))
    um = float(getattr(getattr(G, "S", None), "unidad_m", 1.0) or 1.0) if G is not None else 1.0
    d = -0.4 * g["Rx"] * pz.get("tamano", 1) / um
    return pz["x"] + d * math.cos(a), pz["y"] + d * math.sin(a)
