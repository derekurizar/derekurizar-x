"""Pieza «hidroelectrica»: el corte genérico de una central de embalse con túnel largo (esquema, no a escala, sin lugar
real). Centrada en `lugar` y orientada por `rumbo` (u: el camino del agua, del embalse a la sierra y a la casa de máquinas
junto al río; v: a su izquierda; la CARA DEL CORTE es v = V0, la del frente). METROS de maqueta × `tamano`; z = altura
sobre el suelo del mundo.

- El bloque va de U0 a U1 en u y de V0 a V1 en v. Su relieve `alto(u, v, ph)` (la misma cuenta en hidroelectrica.js):
  la cuenca del embalse (con sus bordes atrás y a un lado), la presa de enrocamiento en la garganta de atrás, la sierra
  que el túnel cruza, el valle con la casa de máquinas, el canal de descarga y el río.
- PUBLICA `_alturas` (la malla del bloque: gente y vehículos de otros quedan encima), `_lugares` (embalse, presa, bocatoma,
  tunel, chimenea, tuberia, casa-maquinas, unidad-1…N, descarga, rio, subestacion, salida-linea, camino; con `lev`),
  `_caminos` («<id>.camino»: el camino del valle; «<id>.acceso»: el de la bocatoma) y `_recorte` (su huella).
Resuelta: {x, y, rumbo, tamano, unidades, corte, subestacion, personas, vehiculos, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

U0, U1, V0, V1 = -220.0, 240.0, -80.0, 110.0
UC, VC = 10.0, 15.0
ZW, ZV, ZB, PEAK, ZD = 66.0, 10.0, 34.0, 140.0, 71.0
DAM_U0, DAM_U1, DAM_V, DAM_CW, DAM_S = -182.0, -108.0, 52.0, 4.0, 0.9
RU, RW = 214.0, 9.0                    # el río del valle (centro y medio ancho)
CMU0 = 138.0                           # la casa de máquinas empieza aquí
UB, VBK = -96.0, -70.0                 # la bocatoma (torre en el agua)
UCH = 80.0                             # la chimenea de equilibrio
VP = -72.0                             # la tubería por la ladera
UPB = 132.0                            # donde la tubería llega al valle y dobla
ZR = 74.0                              # la cota del camino de la bocatoma
RD_U, RD_V = 126.0, -44.0              # el camino del valle


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def largo_casa(n):
    return 8.0 + 6.5 * n


def alto(u, v, ph):
    low = ZB + (ZV - ZB) * liso(45, 125, u)
    s = liso(-112, -30, u) * (1 - liso(45, 125, u))
    mod = 0.88 + 0.08 * math.sin(v / 29 + ph) + 0.04 * math.sin(v / 11 + 2 * ph) + 0.03 * math.sin(u / 13 + ph)
    h = low + (PEAK - low) * s * mod
    gap = liso(-184, -170, u) * (1 - liso(-118, -104, u))
    rim_u = liso(10, -20, u)
    h = max(h, low + 70 * liso(24, 66, v) * rim_u * (1 - gap), low + 58 * liso(-186, -214, u))
    h -= 14 * gap * liso(66, 96, v) * (1 - s)
    if DAM_U0 <= u <= DAM_U1:
        d = max(0.0, abs(v - DAM_V) - DAM_CW)
        hd = ZD - d / DAM_S - 1.2 * max(0.0, DAM_U0 + 10 - u, u - (DAM_U1 - 10))
        h = max(h, hd)
    rv = 1 - ((u - RU) / RW) ** 2
    if rv > 0:
        h = min(h, ZV - 5 * rv)
    if v < -76.5 and CMU0 - 1 < u < RU - RW + 2:
        h = min(h, ZV - 3)
    return h


def u_acceso(v, ph):
    """La u del camino de la bocatoma (cota ZR en la falda de la sierra que mira al embalse)."""
    a, b = -112.0, -30.0
    for _ in range(40):
        m = (a + b) / 2
        if alto(m, v, ph) < ZR:
            a = m
        else:
            b = m
    return (a + b) / 2


def portal(ph):
    u = UCH + 4
    while u < UPB - 6 and alto(u, VP, ph) > 41:
        u += 0.5
    return u


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "unidades": max(1, min(8, int(p["unidades"]))), "corte": bool(p["corte"]),
         "subestacion": bool(p["subestacion"]), "personas": int(p["personas"]), "vehiculos": int(p["vehiculos"]),
         "semilla": int(p["semilla"])}
    usa = []
    if r["personas"]:
        usa.append("persona")
    if r["vehiculos"]:
        usa += ["carro", "camion"]
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

    def mundo(u, v):
        u, v = u - UC, v - VC
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy + UC, -dx * uy + dy * ux + VC

    esq = [mundo(U0, V0), mundo(U1, V0), mundo(U1, V1), mundo(U0, V1)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        u, v = local(x, y)
        if u < U0 - 0.5 or u > U1 + 0.5 or v < V0 - 0.5 or v > V1 + 0.5:
            return 0.0
        return max(0.0, alto(min(U1, max(U0, u)), min(V1, max(V0, v)), ph)) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 154, 64, f, pol)]
    n = r["unidades"]
    L = largo_casa(n)
    up = portal(ph)
    hc = alto(UCH, V0 + 7, ph)
    sitios = {
        "embalse": ("Embalse", -150.0, -10.0, ZW, 0.9),
        "presa": ("Presa", -145.0, DAM_V, ZD, 0.8),
        "bocatoma": ("Bocatoma", UB, VBK, ZR + 3.4, 0.8),          # el techo de la caseta de la torre
        "tunel": ("Túnel", (UB + UCH) / 2, V0, 42.0, 0.9),
        "chimenea": ("Chimenea de equilibrio", UCH, V0 + 7, hc + 10.7, 0.7),   # la cúpula del tanque
        "tuberia": ("Tubería", (up + UPB) / 2, VP, alto((up + UPB) / 2, VP, ph) + 2, 0.7),
        "casa-maquinas": ("Casa de máquinas", CMU0 + L / 2, -66.0, ZV + 16.0, 0.9),   # el techo (HCM = 16)
        "descarga": ("Descarga", (CMU0 + L + RU - RW) / 2, -78.0, ZV - 1, 0.6),
        "rio": ("Río", RU, -20.0, ZV - 2, 0.6),
        "camino": ("Camino", RD_U, 40.0, ZV, 0.3),
    }
    if r["subestacion"]:
        sitios["subestacion"] = ("Subestación", 172.0, -12.0, 16.0, 0.7)
        sitios["salida-linea"] = ("Línea", 170.0, 76.0, 34.0, 0.6)
    for i in range(n):
        sitios["unidad-%d" % (i + 1)] = ("Unidad %d" % (i + 1), CMU0 + 4 + 3.25 + 6.5 * i, -66.0, ZV + 5, 0.5)
    r["_lugares"] = {}
    # `lev` va SOBRE el suelo (que ya incluye el relieve de esta pieza): a estos tres se les resta el relieve publicado
    # para que la marca caiga en el objeto dibujado (torre, tanque, techo) y no el doble de alto
    sobre_relieve = ("bocatoma", "chimenea", "casa-maquinas")
    for i, (nombre, u, v, z, peso) in sitios.items():
        x, y = mundo(u, v)
        lev = z * k - (RL.en(r["_alturas"], x, y) if i in sobre_relieve else 0.0)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(max(0.0, lev), 2)}
    valle = [mundo(RD_U, V1 - 1)] + [mundo(RD_U, v) for v in range(100, int(RD_V), -6)] + \
        [mundo(RD_U, RD_V)] + [mundo(u, RD_V) for u in range(int(RD_U) + 6, int(RU - RW - 6), 6)]
    acceso = [mundo(u_acceso(v, ph) + 2.5, v) for v in range(40, -67, -4)]
    r["_caminos"] = {p["id"] + ".camino": cadena(valle), p["id"] + ".acceso": cadena(acceso)}
    c = mundo((U0 + U1) / 2, (V0 + V1) / 2)
    r["_recorte"] = {"x": round(c[0], 2), "y": round(c[1], 2),
                     "r": round(0.5 * math.hypot(U1 - U0, V1 - V0) * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u), medio ancho (m) y el rumbo en radianes (centrada en el bloque)."""
    k = pz.get("tamano", 1)
    return 0.5 * (U1 - U0) * k, 0.5 * (V1 - V0) * k, math.radians(pz.get("rumbo", 0))
