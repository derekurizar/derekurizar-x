"""Pieza «manglarcorte»: un manglar en corte de perfil, del mar a tierra firme, como bloque-diagrama (esquema, no a
escala), centrado en `lugar` y orientado por `rumbo` (u: del mar hacia tierra adentro, de 0 a `largo_m`; v: a su
izquierda, de −WV, la CARA DEL CORTE que se ve de frente, a +WV). Todo en METROS de maqueta; z es la altura sobre el nivel
medio del agua (negativa hacia abajo). El bloque baja DB bajo ese nivel y se apoya en el suelo del mundo.

LA ZONACIÓN (fracciones s = u / largo, la misma en video/maqueta/piezas/manglarcorte.js): el mar (0–ZR), el mangle rojo
(ZR–ZB), el blanco (ZB–ZN), el negro (ZN–ZT), el botoncillo (ZT–ZF) y la tierra firme (ZF–1). El fondo sube del mar a tierra
(`piso`); el lodo nuevo lo sube `subida` × la fase «lodo» (exagerado: esquema). La ola pierde altura pareja, tramo a tramo,
desde la entrada (s = ZR) hasta quedar en 34 % en «ola-100m» (s = S100): solo dibujo, sin cifra en el 3D.

Publica su relieve (`_alturas`: el fondo, sin el lodo nuevo) y sus lugares, con `lev` sobre ese fondo: mar, rojo, blanco,
negro, botoncillo, tierra, ola-entrada, ola-100m y suelo.
`hondo_m` (opcional) baja el bloque más que DB (más capas del corte); el relieve publicado lo sigue.
Resuelta: {x, y, rumbo, largo_m, alto_m, marea, ola, lodo, peces, semilla, contraste, hondo_m, ola_alto, fondo}."""
import math

from maqueta_tipos import _relieve as RL

DB, SUB = 5.0, 0.2
ZR, ZB, ZN, ZT, ZF, S100 = 0.2, 0.44, 0.6, 0.76, 0.88, 0.5
NOMBRES = {"mar": "El mar", "rojo": "Mangle rojo", "blanco": "Mangle blanco", "negro": "Mangle negro",
           "botoncillo": "Botoncillo", "tierra": "Tierra firme", "ola-entrada": "La ola entra",
           "ola-100m": "La ola adentro", "suelo": "El lodo"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def ancho(largo):
    """Medio ancho del bloque (m)."""
    return min(14.0, max(5.0, 0.18 * largo))


def piso(s, u, v, ph):
    """El fondo (m sobre el nivel medio) a lo largo del corte: el mar hondo, el borde del rojo, el blanco, el negro, el
    botoncillo y la tierra firme; con un rizo chico fijo por semilla."""
    return (-3.0 + 2.55 * liso(0.02, 0.22, s) + 0.45 * liso(0.22, 0.46, s) + 0.35 * liso(0.46, 0.74, s)
            + 0.35 * liso(0.74, 0.88, s) + 0.5 * liso(0.86, 0.95, s)
            + 0.05 * math.sin(u / 1.7 + ph) * math.sin(v / 2.3 + ph))


def subida(s):
    """Cuánto sube el lodo con la fase «lodo» en 1 (m, exagerado): en el rojo y el blanco, donde las raíces lo retienen."""
    return (0.5 - 0.18 * liso(0.4, 0.52, s)) * liso(0.17, 0.25, s) * (1 - liso(0.6, 0.72, s))


def nivel(m):
    """El nivel del agua con la marea m (0 = baja: el rojo queda en seco; 1 = alta: llega al negro). Sin cota real."""
    return -0.6 + 1.1 * m


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "largo_m": float(p["largo_m"]),
         "alto_m": float(p["alto_m"]), "marea": float(p["marea"]), "ola": float(p["ola"]), "lodo": float(p["lodo"]),
         "peces": int(p["peces"]), "semilla": int(p["semilla"]), "contraste": float(p.get("contraste", 1.0)),
         "hondo_m": max(DB, min(40.0, float(p.get("hondo_m", DB)))), "ola_alto": max(1.0, min(3.0, float(p.get("ola_alto", 1.0)))),
         "fondo": bool(p.get("fondo", False))}
    dbp = r["hondo_m"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    L, WV, H = r["largo_m"], ancho(r["largo_m"]), r["alto_m"]
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

    def mundo(u, v):
        uu = u - L / 2.0
        return [r["x"] + (uu * ux - v * uy) * k, r["y"] + (uu * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy + L / 2.0, -dx * uy + dy * ux

    esq = [mundo(0, -WV), mundo(L, -WV), mundo(L, WV), mundo(0, WV)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        u, v = local(x, y)
        u, v = min(L, max(0.0, u)), min(WV, max(-WV, v))
        return (dbp - SUB + piso(u / L, u, v, ph)) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], max(40, int(L * 1.5)), 24, f, pol)]
    vf = -WV + 1.2
    # (s, z del lugar en m sobre el nivel medio, peso): la marca queda a esa altura (lev sobre el fondo publicado)
    sitios = {"mar": (0.09, 0.6, 0.6), "rojo": ((ZR + ZB) / 2, 0.45 * H, 0.9), "blanco": ((ZB + ZN) / 2, 0.42 * H, 0.7),
              "negro": ((ZN + ZT) / 2, 0.36 * H, 0.7), "botoncillo": ((ZT + ZF) / 2, 0.26 * H, 0.6),
              "tierra": ((ZF + 1) / 2, None, 0.4), "ola-entrada": (ZR, 1.0, 0.8), "ola-100m": (S100, 0.9, 0.8),
              "suelo": (0.36, None, 0.7)}
    r["_lugares"] = {}
    for i, (s, z, peso) in sitios.items():
        u = s * L
        x, y = mundo(u, vf)
        zf = piso(s, u, vf, ph)
        lev = 0.05 if i == "suelo" else (0.4 if z is None else max(0.0, z - zf))
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": round(lev * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del mar a tierra)."""
    L = pz.get("largo_m", 40)
    return L / 2.0, ancho(L), math.radians(pz.get("rumbo", 0))
