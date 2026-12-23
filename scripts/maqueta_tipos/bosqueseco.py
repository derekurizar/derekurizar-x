"""Pieza «bosqueseco»: un cuadro de bosque seco de tierras bajas visto de cerca (`tamano` × `tamano` m, centrado en
`lugar`), plano. Genérico (ninguna especie, ninguna altura es un dato): árboles bajos y dispersos de copa rala, muchos
sin hoja (`hojas`), arbustos, hojarasca seca sobre suelo claro, piedras y zacate seco; un camino de tierra que lo cruza a
lo largo de `rumbo` (0 = este, 90 = norte) y, del lado derecho del camino (rumbo − 90), un lindero de alambre de púas que
separa el bosque de una franja de potrero donde pasta el ganado (`ganado`: nunca dentro del bosque). La racha (parámetro
o fase «racha») sacude las copas, tira hojas y levanta polvo del camino.

- PUBLICA sus lugares (`_lugares`; también «<id>.<lugar>»): «camino» (el centro del camino), «lindero» (el cerco),
  «potrero» (la franja del ganado) y «arbol» (el árbol grande junto al camino, del lado del bosque). No publica relieve:
  el piso es el del mundo, `LEV_M` más arriba (el ganado y quien se pose va con ese `lev`).
Resuelta: {x, y, rumbo, tamano_m, hojas, racha, camino, ganado, semilla, lev_m}."""
import math

LEV_M = 0.06                # el piso de la pieza sobre el suelo del mundo (m)
VC_K = -0.22                # el eje del camino: v = VC_K·T + A_K·T·sen(2π·0.8·u/T + ph)
A_K = 0.03
ANCHO = 4.0                 # el ancho del camino (m)
LIND = 1.6                  # el lindero va a ANCHO/2 + LIND del eje del camino, del lado de v negativo
U_ARBOL = -0.15             # el árbol grande: u = U_ARBOL·T, v = eje + ANCHO/2 + D_ARBOL
D_ARBOL = 6.0


def eje(u, T, semilla):
    """El eje del camino (v, en m locales) en u. La MISMA cuenta que `eje` de bosqueseco.js."""
    ph = semilla * 2.399963
    return VC_K * T + A_K * T * math.sin(2 * math.pi * 0.8 * u / T + ph)


def lindero(u, T, semilla):
    return eje(u, T, semilla) - (ANCHO / 2 + LIND)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    T, sem = float(p["tamano"]), int(p["semilla"])
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano_m": T,
         "hojas": float(p["hojas"]), "racha": float(p["racha"]), "camino": bool(p["camino"]),
         "ganado": int(p["ganado"]), "semilla": sem, "lev_m": LEV_M}
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):                    # metros locales → unidades de la escena
        return r["x"] + (u * ux - v * uy) / um, r["y"] + (u * uy + v * ux) / um

    half = T / 2.0
    vl = lindero(0.0, T, sem)
    ua = U_ARBOL * T
    r["_lugares"] = {}
    for i, nombre, (u, v), peso in (
            ("camino", "Camino", (0.0, eje(0.0, T, sem)), 0.6),
            ("lindero", "Lindero", (0.15 * T, lindero(0.15 * T, T, sem)), 0.5),
            ("potrero", "Potrero", (0.0, (-half + 1 + vl - 1) / 2), 0.5),
            ("arbol", "Árbol", (ua, eje(ua, T, sem) + ANCHO / 2 + D_ARBOL), 0.6)):
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
