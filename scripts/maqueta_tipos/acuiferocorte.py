"""Pieza «acuiferocorte»: un bloque-diagrama genérico de una ciudad sobre un valle y su acuífero (esquema, no a escala, sin
lugar real), centrado en `lugar` y orientado por `rumbo` (u: de la ciudad al cerro; v: a su izquierda; la cara del frente es
v = −WV). METROS de maqueta × `tamano`; z = altura sobre el piso de la ciudad.

- EL BLOQUE: u de −L a +L, v de −WV a +WV, D de hondo bajo la ciudad; se apoya en el suelo del mundo (la ciudad queda D
  más arriba). Con `cerro`, desde u = UCIT sube un cerro de bosque.
- Los POZOS van al borde del frente (v = −WV), repartidos en la ciudad y lejos de las calles.
- La pieza PUBLICA su relieve (`_alturas`: la tapa del bloque) y sus lugares: ciudad, cerro (si lo hay), pozo-1…n (en la
  boca del tubo), capa-porosa, capa-sellante, roca (en la cara del frente, con `lev`).
La misma cuenta vive en video/maqueta/piezas/acuiferocorte.js (`alto`, `pozosU`).
Resuelta: {x, y, rumbo, tamano, pozos, hondos, nivel, nivel_final, baja_desde, baja_s, cerro, lluvia, carros, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

L, WV, D = 250.0, 150.0, 220.0
UCIT, UCUM, HC = 80.0, 185.0, 78.0
P_MZ = 56.0
NOMBRES = {"ciudad": "Ciudad", "cerro": "Cerro", "capa-porosa": "Capa porosa", "capa-sellante": "Capa sellante",
           "roca": "Roca fracturada"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def alto(u, v, ph, cerro):
    if not cerro or u <= UCIT:
        return 0.0
    f = liso(UCIT, UCUM, u) * (1 - 0.3 * liso(UCUM + 20, L, u))
    return HC * f * (0.82 + 0.12 * math.sin(v / 55 + ph) + 0.06 * math.sin(v / 23 + 2 * ph)) \
        + 3 * math.sin(u / 31 + ph) * math.sin(v / 27) * liso(UCIT, UCIT + 40, u)


def ucit(cerro):
    return UCIT if cerro else L


def calles_u(cerro):
    a, u = [], -L + 30
    while u < ucit(cerro) - 8:
        a.append(u)
        u += P_MZ
    return a


def pozos_u(n, hondos, cerro):
    a, b, cu, out = -L + 36, ucit(cerro) - 26, calles_u(cerro), []
    for i in range(n):
        u = a + (b - a) * (i + 0.5) / n
        for c in cu:
            if abs(u - c) < 20:
                u = c + (20 if u >= c else -20)
        out.append(u)
    hondo = [False] * n
    m = min(hondos, n)
    for k in range(m):
        # Math.round de JS (mitades hacia arriba)
        hondo[min(n - 1, int(math.floor((k + 0.5) * n / m - 0.5 + 0.5)))] = True
    return out, hondo


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "pozos": int(p["pozos"]), "hondos": int(p["hondos"]), "nivel": float(p["nivel"]),
         "nivel_final": None, "baja_desde": None, "baja_s": float(p["baja_s"]), "cerro": bool(p["cerro"]),
         "lluvia": float(p["lluvia"]), "carros": int(p["carros"]), "semilla": int(p["semilla"])}
    if p.get("nivel_final") is not None:
        r["nivel_final"] = float(p["nivel_final"])
    if p.get("baja_desde") is not None:
        if r["nivel_final"] is None:
            X.avisos.append("%s: baja_desde sin nivel_final: el nivel no se mueve" % que)
        r["baja_desde"] = float(p["baja_desde"])
    if r["hondos"] > r["pozos"]:
        X.avisos.append("%s: hondos (%d) > pozos (%d): todos van hondos" % (que, r["hondos"], r["pozos"]))
    r["usa"] = ["carro"] if r["carros"] else []
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    esq = [mundo(-L, -WV), mundo(L, -WV), mundo(L, WV), mundo(-L, WV)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        u, v = local(x, y)
        if u < -L - 1 or u > L + 1 or abs(v) > WV + 1:
            return 0.0
        return (D + max(0.0, alto(u, v, ph, r["cerro"]))) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 101, 61, f, pol)]
    r["_lugares"] = {}
    uc = ucit(r["cerro"])
    sitios = {"ciudad": ((-L + uc) / 2, 0.0, D, 0.8)}
    if r["cerro"]:
        sitios["cerro"] = (UCUM, 0.0, D + alto(UCUM, 0.0, ph, True), 0.7)
    sitios["capa-porosa"] = (-60.0, -WV, D - 70, 0.6)
    sitios["capa-sellante"] = (-60.0, -WV, D - 136, 0.4)
    sitios["roca"] = (-60.0, -WV, D - 185, 0.4)
    for i, (u, v, lev, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    us, _ = pozos_u(max(1, min(6, r["pozos"])), max(0, min(3, r["hondos"])), r["cerro"])
    for i, u in enumerate(us):
        x, y = mundo(u, -WV)
        r["_lugares"]["pozo-%d" % (i + 1)] = {"nombre": "Pozo %d" % (i + 1), "x": round(x, 2), "y": round(y, 2),
                                              "peso": 0.6, "lev": round(D * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (de la ciudad al cerro)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
