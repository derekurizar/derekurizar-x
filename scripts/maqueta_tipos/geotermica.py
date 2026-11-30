"""Pieza «geotermica»: un campo geotérmico GENÉRICO de ciclo binario en la falda de un volcán, en bloque-diagrama (esquema,
no a escala, sin lugar real), centrado en `lugar` y orientado por `rumbo` (u: de la reinyección a la plataforma de pozos y
al volcán; v: a su izquierda; la CARA del frente, la del corte, es v = −WV). METROS de maqueta × `tamano`; z = altura sobre
el suelo del mundo: el bloque baja D (con `corte`, D = 150 + 80·hondo; sin él, una tarima de DS) y arriba queda la ladera.

- ARRIBA: la plataforma de pozos productores (cabezales, colector, separador), las tuberías elevadas a la planta binaria
  baja (intercambiadores, turbina con generador, tanques, caseta), la línea de reinyección a su plataforma, parcelas sin
  especie, un camino de terracería y, si `volcan`, el cono con dos domos al fondo.
- EN EL CORTE: suelo, roca volcánica, la capa sello, el YACIMIENTO líquido y el basamento; los pozos productores y los de
  reinyección bajan al mismo yacimiento por lados distintos.
- PUBLICA su relieve (`_alturas`: la tapa del bloque) y los lugares plataforma, separador, intercambiadores, turbina,
  reinyeccion y yacimiento, con `lev` medido SOBRE esa tapa (el yacimiento, negativo: bajo ella).
La misma cuenta vive en video/maqueta/piezas/geotermica.js (`alto`, `zYm`, `profundo`)."""
import math

from maqueta_tipos import _relieve as RL

L, WV, DS = 260.0, 130.0, 36.0
UV, VV, RV, HV, RC = 225.0, 40.0, 130.0, 170.0, 14.0
DOMOS = ((150.0, 92.0, 30.0, 26.0), (118.0, 120.0, 22.0, 16.0))
PADS = ((60.0, 134.0, -127.0, -82.0, 1.5), (-82.0, 12.0, -124.0, -42.0, 0.0), (-218.0, -158.0, -127.0, -90.0, 0.0))
NOMBRES = {"plataforma": "Plataforma de pozos", "separador": "Separador", "intercambiadores": "Intercambiadores",
           "turbina": "Turbina", "reinyeccion": "Reinyección", "yacimiento": "Yacimiento"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def profundo(corte, hondo):
    return 150.0 + 80.0 * hondo if corte else DS


def alto(u, v, ph, volcan):
    h = 2.2 * math.sin(u / 37 + ph) * math.sin(v / 29 + 0.7 * ph) + 1.5 * math.sin((u + v) / 53 + 2 * ph)
    h += 22 * liso(90, 260, u)
    if volcan:
        d = math.hypot(u - UV, v - VV)
        if d < RV:
            h += HV * (1 - d / RV) ** 1.5
        if d < RC:
            h -= 16 * (1 - d / RC) ** 2
        for du, dv, r, hd in DOMOS:
            q = math.hypot(u - du, v - dv) / r
            if q < 1:
                h += hd * (1 - q * q) ** 0.9
    for u0, u1, v0, v1, hp in PADS:
        dx, dy = max(u0 - u, 0.0, u - u1), max(v0 - v, 0.0, v - v1)
        m = 1 - liso(0, 10, math.hypot(dx, dy))
        if m > 0:
            h = h * (1 - m) + hp * m
    return h


def zym(u, v, D, ph):
    y0 = D * 0.13 + 3 * math.sin(u / 41 + ph)
    y1 = D * 0.47 + 6 * math.sin(u / 63 + ph) + 3 * math.sin(u / 23 + 2 * ph) + 2 * math.sin(v / 37)
    return (y0 + y1) / 2


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "pozos_prod": int(p["pozos_prod"]), "pozos_rein": int(p["pozos_rein"]), "corte": bool(p["corte"]),
         "hondo": float(p["hondo"]), "volcan": bool(p["volcan"]), "personas": int(p["personas"]),
         "semilla": int(p["semilla"])}
    r["usa"] = ["persona"] if r["personas"] else []
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    D = profundo(r["corte"], r["hondo"])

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
        return (D + alto(max(-L, min(L, u)), max(-WV, min(WV, v)), ph, r["volcan"])) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 105, 53, f, pol)]
    sitios = {"plataforma": (97.0, -108.0, 0.0, 0.8), "separador": (97.0, -100.0, 9.0, 0.6),
              "intercambiadores": (-17.0, -108.0, 4.0, 0.7), "turbina": (-50.0, -80.0, 3.5, 0.7),
              "reinyeccion": (-188.0, -112.0, 0.0, 0.6)}
    # `lev` va SOBRE EL SUELO QUE SE VE (m298): el suelo del mundo + este relieve (`_alturas`), que ya sube la tapa del
    # bloque (D + alto). Por eso cada lugar publica solo lo que queda por encima (o por debajo) de esa tapa, medido con el
    # mismo campo que leen la cámara y las marcas: así una marca o una `mira` anclada a «<id>.separador» cae en el equipo.
    r["_lugares"] = {}

    def sobre(x, y, z):
        return round(z * k - RL.en(r["_alturas"], x, y), 2)

    for i, (u, v, dz, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": sobre(x, y, D + alto(u, v, ph, r["volcan"]) + dz)}
    # el yacimiento, en la cara del corte (un poco adentro del borde para leer la tapa): queda BAJO la tapa (lev < 0)
    x, y = mundo(-20.0, -WV)
    xi, yi = mundo(-20.0, -WV + 1.0)
    z = zym(-20.0, -WV, D, ph) if r["corte"] else D * 0.5
    r["_lugares"]["yacimiento"] = {"nombre": NOMBRES["yacimiento"], "x": round(x, 2), "y": round(y, 2), "peso": 0.7,
                                   "lev": sobre(xi, yi, z)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (de la reinyección al volcán)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
