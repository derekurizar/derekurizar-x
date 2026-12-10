"""Pieza «campopetrolero»: un campo petrolero GENÉRICO en la selva baja, en bloque-diagrama (esquema, no a escala, sin
lugar real dibujado de un plano), centrado en `lugar` y orientado por `rumbo` (u: de la estación de tanques, al oeste, a lo
largo del camino principal; v: a su izquierda; la CARA del frente, la del corte, es v = −WV). METROS de maqueta × `tamano`;
z = altura sobre el suelo del mundo: el bloque baja D (con `corte`, D = 110 + 60·hondo; sin él, una tarima de DS) y
arriba queda la selva con sus claros.

- ARRIBA: claros con plataformas de pozo (productores, con o sin balancín, e inyectores), el camino de terracería
  principal y sus ramales, las líneas de flujo a dos troncales, la estación (tanques genéricos con su dique, piletas,
  caseta, torre) y la tubería de salida al borde del bloque; humedales y selva alrededor.
- EN EL CORTE: suelo, arcillas, caliza, la capa sello, el YACIMIENTO y el agua de fondo; los pozos bajan al yacimiento
  (dibujo ilustrativo: ni profundidad, ni capas, ni número de pozos son datos). Antes de «abrir», la tapa enseña el
  contorno de esas capas veladas (`cara_cerrada`: capas | lisa).
- EL FALDÓN (`faldon_m`): selva baja y charcas en un anillo al pie del bloque, sobre el suelo del mundo (no publica nada).
- PUBLICA su relieve (`_alturas`: la tapa del bloque), el camino (`<id>.camino`) y los lugares plataforma-N (de oeste a
  este), estacion, caseta, camino, tuberia-salida y yacimiento (en la cara del corte, bajo la tapa: lev < 0).
La misma cuenta vive en video/maqueta/piezas/campopetrolero.js (`alto`, `capas`, `ranuras`, `profundo`)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

L, WV, DS = 240.0, 150.0, 20.0
PADH, RH, EH = 0.9, 0.7, 0.9
VR = -15.0                                   # el camino principal (v)
EST = (-222.0, -140.0, -2.0, 80.0)           # la estación: u0, u1, v0, v1
HUM = ((-190.0, -110.0, 26.0), (-40.0, -58.0, 16.0), (95.0, 28.0, 17.0), (175.0, -62.0, 15.0),
       (-60.0, 122.0, 20.0), (150.0, 124.0, 17.0), (20.0, 120.0, 12.0))
NOMBRES = {"estacion": "Estación de tanques", "caseta": "Caseta", "camino": "Camino",
           "tuberia-salida": "Tubería de salida", "yacimiento": "Yacimiento"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def profundo(corte, hondo):
    return 110.0 + 60.0 * hondo if corte else DS


def ranuras(npz, niy):
    """Las plataformas, de oeste a este: {u, v (el cabezal), frente, iny}. Los inyectores van en las puntas."""
    nt = npz + niy
    iny = set([0, nt - 1, 1, nt - 2][:niy])
    o = []
    for i in range(nt):
        u = -100.0 + 300.0 * (i + 0.5) / nt
        frente = i % 2 == 0
        j = (i // 2) % 2
        v = (-100.0 + 8.0 * j) if frente else (72.0 - 8.0 * j)
        o.append({"u": u, "v": v, "frente": frente, "iny": i in iny})
    return o


def caja_pad(s):
    """El claro de grava de una plataforma: u0, u1, v0, v1."""
    if s["iny"]:
        return s["u"] - 8.0, s["u"] + 8.5, s["v"] - 8.0, s["v"] + 8.0
    return s["u"] - 15.5, s["u"] + 8.5, s["v"] - 10.0, s["v"] + 10.0


def ramal(s):
    """El ramal de camino: u del eje y el tramo en v (del camino principal al borde de la plataforma)."""
    u0, u1, v0, v1 = caja_pad(s)
    ub = s["u"] + 5.0
    return (ub, v1, VR - 3.0) if s["frente"] else (ub, VR + 3.0, v0)


def caja_dist(u, v, u0, u1, v0, v1):
    return math.hypot(max(u0 - u, 0.0, u - u1), max(v0 - v, 0.0, v - v1))


def alto(u, v, ph, sl):
    h = 0.8 * math.sin(u / 31 + ph) * math.sin(v / 23 + 0.7 * ph) + 0.6 * math.sin((u - v) / 47 + 2 * ph)
    for hu, hv, hr in HUM:
        q = math.hypot(u - hu, v - hv) / hr
        if q < 1.25:
            h -= 1.4 * (1 - liso(0.55, 1.25, q))
    # el camino principal, los ramales, las plataformas y la estación, a nivel
    m = 1 - liso(3.0, 8.0, abs(v - VR)) if -L <= u <= 226 else 0.0
    if m > 0:
        h = h * (1 - m) + RH * m
    for s in sl:
        ub, va, vb = ramal(s)
        d = caja_dist(u, v, ub - 2.5, ub + 2.5, min(va, vb), max(va, vb))
        m = 1 - liso(0.0, 5.0, d)
        if m > 0:
            h = h * (1 - m) + RH * m
        u0, u1, v0, v1 = caja_pad(s)
        m = 1 - liso(0.0, 6.0, caja_dist(u, v, u0, u1, v0, v1))
        if m > 0:
            h = h * (1 - m) + PADH * m
    m = 1 - liso(0.0, 7.0, caja_dist(u, v, *EST))
    if m > 0:
        h = h * (1 - m) + EH * m
    return h


def capas(u, v, D, ph):
    domo = 9 * math.exp(-((u - 40) / 150) ** 2)
    y0 = D * 0.12 + 2 * math.sin(u / 43 + ph)
    y1 = D * 0.30 + domo + 3 * math.sin(u / 61 + ph) + 1.5 * math.sin(v / 37)
    s1 = y1 + D * 0.08 + 2 * math.sin(u / 29 + 2 * ph)
    r1 = D * 0.66 + 3 * math.sin(u / 53 + 0.7 * ph)
    return {"y0": y0, "y1": y1, "s1": s1, "r1": r1}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "pozos": int(p["pozos"]), "inyectores": int(p["inyectores"]), "corte": bool(p["corte"]),
         "hondo": float(p["hondo"]), "bombas": bool(p["bombas"]), "personas": int(p["personas"]),
         "camion": bool(p["camion"]), "semilla": int(p["semilla"]),
         "faldon_m": float(p.get("faldon_m") or 0), "cara_cerrada": p.get("cara_cerrada") or "capas"}
    r["usa"] = ["persona"] if r["personas"] else []
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    D = profundo(r["corte"], r["hondo"])
    sl = ranuras(r["pozos"], r["inyectores"])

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
        return (D + alto(max(-L, min(L, u)), max(-WV, min(WV, v)), ph, sl)) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 121, 77, f, pol)]

    def sobre(x, y, z):
        return round(z * k - RL.en(r["_alturas"], x, y), 2)

    r["_lugares"] = {}
    for i, s in enumerate(sl):
        u0, u1, v0, v1 = caja_pad(s)
        uc, vc = (u0 + u1) / 2, s["v"]
        x, y = mundo(uc, vc)
        nombre = "Plataforma %d" % (i + 1)
        r["_lugares"]["plataforma-%d" % (i + 1)] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": 0.5,
                                                    "lev": sobre(x, y, D + PADH + 3.0)}
    sitios = {"estacion": (-192.0, 24.0, 6.0, 0.8), "caseta": (-157.0, 25.0, 2.0, 0.5),
              "camino": (40.0, VR, 1.0, 0.4), "tuberia-salida": (-L + 4.0, 24.0, 1.5, 0.5)}
    for i, (u, v, dz, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": sobre(x, y, D + alto(u, v, ph, sl) + dz)}
    x, y = mundo(40.0, -WV)
    xi, yi = mundo(40.0, -WV + 1.0)
    if r["corte"]:
        c = capas(40.0, -WV, D, ph)
        z = (c["y0"] + c["y1"]) / 2
    else:
        z = D * 0.5
    r["_lugares"]["yacimiento"] = {"nombre": NOMBRES["yacimiento"], "x": round(x, 2), "y": round(y, 2), "peso": 0.7,
                                   "lev": sobre(xi, yi, z)}
    r["_caminos"] = {p["id"] + ".camino": cadena([mundo(u, VR - 1.6) for u in range(-int(L), 224, 8)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (de la estación hacia el este del camino)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
