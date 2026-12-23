"""Pieza «manglarcriadero»: un estero de la costa del Pacífico en corte, como bloque-diagrama (esquema, no a escala), sin
lugar real. Centrado en `lugar` y orientado por `rumbo` (u: del manglar hacia la boca y el mar; v: a su izquierda). Todo
en METROS de maqueta × `tamano`; z es la altura sobre el espejo del agua (negativa hacia abajo).

- EL BLOQUE: u de −UL (el manglar) a UR (el mar), v de −WV (la CARA DEL CORTE, la que se ve de frente, a ras del agua) a VB
  (el mar detrás de la barra), y DB de hondo bajo el espejo. Se apoya en el suelo del mundo: el espejo queda DB − SUB más
  arriba.
- EL MANGLAR (u < −3.6, v < 3.6): un bajo de lodo a MG con el mangle rojo de raíces zancudas al borde del canal; hacia
  tierra (u < −8.6) el lodo sale del agua (el mangle negro con sus neumatóforos).
- EL CANAL del estero (fondo a CH, azolvado) corre hacia la BOCA (u > 5.5), donde se abre al mar; detrás, la BARRA de
  arena oscura con casas dispersas (v de 5.6 a 12.2 en lo alto), que se acaba en una punta redonda junto a la boca.
La pieza PUBLICA su relieve (`_alturas`: la tapa del bloque, con el agua a ras) y sus lugares: vista (la cara del corte a
ras del agua), raices, fondo y peces (delante de la cara del corte, a su altura bajo el agua: con `lev`), boca, mar,
superficie y cayuco (sobre el agua), barra, manglar (en las copas) y lancha. La misma cuenta del relieve vive en
video/maqueta/piezas/manglarcriadero.js (alto).
Con `frente` lodo|agua la orilla sigue delante de la cara del corte (26 m × tamano) y publica también «orilla».
Resuelta: {x, y, rumbo, tamano, peces, camaron, superficie, pescadores, n_peces, n_camarones, lancha, trasmallo, casas,
flecha, personajes, semilla, camaron_escala, frente}."""
import math

from maqueta_tipos import _relieve as RL

UL, UR, WV, VB, DB, SUB = 11.0, 11.0, 6.0, 22.0, 5.2, 0.2
NOMBRES = {"vista": "El estero", "raices": "Las raíces", "fondo": "El fondo", "peces": "Los peces", "boca": "La boca",
           "mar": "El mar", "superficie": "La superficie", "cayuco": "El cayuco", "barra": "La barra",
           "manglar": "El manglar", "lancha": "La lancha", "orilla": "La orilla"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def alto(u, v, ph):
    """El lodo, el fondo y la barra (m sobre el espejo del agua)."""
    ch = -3.6 + 0.22 * math.sin(u / 1.7 + ph) * math.sin(v / 2.3 + 0.6 * ph) + 0.15 * math.sin(u / 0.9 + v / 1.3 + ph)
    mg = -2.0 + 0.12 * math.sin(u / 1.1 + ph) * math.sin(v / 1.4 + ph) + 2.25 * liso(-8.6, -10.6, u)
    wm = liso(-2.0, -3.8, u) * liso(5.0, 3.6, v)
    b = ch + (mg - ch) * wm
    b -= 1.0 * liso(5.5, 10.5, u) * (1 - wm) + 0.6 * liso(14.0, 20.0, v)
    bp = -4.0 + 5.15 * liso(2.4, 5.6, v) - 5.6 * liso(12.2, 16.8, v) + 0.12 * math.sin(u / 2.1 + ph)
    ut = 5.2 - 3.0 * ((v - 9.4) / 5.5) ** 2
    fd = liso(ut + 2.2, ut - 0.6, u)
    bf = -4.6 + (bp + 4.6) * fd
    return max(b, bf)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "peces": float(p["peces"]), "camaron": float(p["camaron"]), "superficie": bool(p["superficie"]),
         "pescadores": int(p["pescadores"]), "n_peces": int(p["n_peces"]), "n_camarones": int(p["n_camarones"]),
         "lancha": bool(p["lancha"]), "trasmallo": bool(p["trasmallo"]), "casas": int(p["casas"]),
         "flecha": bool(p["flecha"]), "personajes": bool(p["personajes"]), "semilla": int(p["semilla"]),
         "camaron_escala": float(p.get("camaron_escala", 1)), "frente": str(p.get("frente", "pasto"))}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    esq = [mundo(-UL, -WV), mundo(UR, -WV), mundo(UR, VB), mundo(-UL, VB)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        u, v = local(x, y)
        if u < -UL - 0.5 or u > UR + 0.5 or v < -WV - 0.5 or v > VB + 0.5:
            return 0.0
        return (DB - SUB + max(0.0, alto(u, v, ph))) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 89, 113, f, pol)]
    tapa = DB - SUB
    # (u, v, z sobre el espejo, peso): los de bajo el agua van delante de la cara del corte (fuera del bloque: su suelo es
    # el del mundo), a su altura con `lev`; los de arriba, sobre la tapa del bloque
    sitios = {"vista": (-2.5, -WV - 1.2, -0.9, 0.8), "raices": (-6.0, -WV - 1.2, -1.0, 0.8),
              "fondo": (1.5, -WV - 1.2, -3.0, 0.6), "peces": (-6.5, -WV - 1.2, -0.9, 0.6),
              "boca": (8.0, 0.0, 0.0, 0.7), "mar": (9.0, 18.0, 0.0, 0.6), "superficie": (1.0, -2.5, 0.0, 0.6),
              "cayuco": (1.2, -1.6, 0.4, 0.6), "barra": (-3.0, 9.5, None, 0.5), "manglar": (-7.0, -1.0, 6.0, 0.6),
              "lancha": (8.6, 16.5, 0.5, 0.5)}
    if r["frente"] in ("lodo", "agua"):
        sitios["orilla"] = (-3.0, -WV - 6.0, -tapa + 0.4, 0.5)   # el lodo de orilla delante del corte, a ras de su suelo
    r["_lugares"] = {}
    for i, (u, v, z, peso) in sitios.items():
        x, y = mundo(u, v)
        d = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso}
        dentro = v >= -WV
        if z is not None:
            lev = (z if dentro else tapa + z) * k
            if dentro:
                lev = max(0.0, z - max(0.0, alto(u, v, ph))) * k
            if lev > 0:
                d["lev"] = round(lev, 2)
        r["_lugares"][i] = d
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del manglar a la boca)."""
    k = pz.get("tamano", 1)
    return (UL + UR) / 2 * k, (WV + VB) / 2 * k, math.radians(pz.get("rumbo", 0))
