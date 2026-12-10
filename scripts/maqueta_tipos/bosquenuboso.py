"""Pieza «bosquenuboso»: un cuadro de bosque nuboso de cerca sobre una ladera (`tamano` × `tamano` m, centrado en `lugar`)
que sube hacia `rumbo` (0 = este, 90 = norte) `desnivel_m` metros. Genérico: troncos con musgo y epífitas, helechos
arborescentes y del sotobosque, árboles caídos y tocones, unos aguacatillos (lauráceas genéricas) con frutos pequeños y
oscuros sueltos entre las hojas, un claro y bancos de niebla que corren entre las copas. Sin gente, sin rótulos.

- La ladera es ilustrativa: el desnivel es del esquema, no una medida.
- PUBLICA su relieve (`_alturas`: la misma ladera que dibuja bosquenuboso.js, `alto`) y sus lugares (`_lugares`; también
  «<id>.<lugar>»): «percha» (cerca de la punta de la rama alta del árbol grande de arriba), «comedero» (cerca de la punta
  de la rama con musgo que sale de la copa del primer aguacatillo hacia el claro, con frutos colgando) y «claro» (el suelo
  del claro). El `lev` de percha y comedero es la altura de la MADERA donde se posa el ave, medida sobre el suelo de la
  ladera bajo el lugar (no bajo el tronco): un actor con `lev_m` = ese `lev` queda con las patas sobre la rama.
Resuelta: {x, y, rumbo, tamano_m, desnivel_m, niebla, frutos, semilla, lev_m, percha, comedero, claro}."""
import math

from maqueta_tipos import _relieve as RL

LEV_M = 0.3                 # el piso de la pieza va así sobre su ladera (contra el suelo del mundo en el borde bajo)
H_PERCHA = 27.0             # el árbol de la percha (m) y la altura de su rama (fracción)
K_RAMA = 0.70
H_AGUA = 17.0               # el aguacatillo grande (m) y el centro de su copa (fracción)
K_COPA = 0.72
# la rama de la percha (bosquenuboso.js): sale a H_PERCHA·K_RAMA − 0.4 sobre el suelo del tronco, sube 0.5 m en su largo,
# radio 0.26 → 0.11; el lugar va a F_PERCHA de su largo (antes del ramito de hojas de la punta)
P_SUBE, P_R0, P_R1, F_PERCHA = 0.5, 0.26, 0.11, 0.8
# la rama del comedero: sale del tronco del primer aguacatillo a C_H0 sobre su suelo, hacia el claro, C_LARGO m, sube
# C_SUBE, radio C_R0 → C_R1; el lugar va a F_COMEDERO de su largo (los frutos cuelgan alrededor, el ramito en la punta)
C_H0, C_LARGO, C_SUBE, C_R0, C_R1, F_COMEDERO = 9.0, 8.5, 0.6, 0.24, 0.10, 0.82


def alto_m(u, v, T, D, semilla):
    """La altura de la ladera (m) sobre su base en (u, v) metros locales (u: sube hacia `rumbo`; v: a su izquierda).
    La MISMA cuenta que `alto` de bosquenuboso.js."""
    half = T / 2.0
    s = min(1.0, max(0.0, (u + half) / (2 * half)))
    ph = semilla * 2.399963
    return D * s + 0.05 * D * math.sin(math.pi * s) * math.sin(math.pi * v / half * 0.9 + ph)


def disposicion(T):
    """Dónde va cada cosa con nombre, en metros locales (u, v): el claro (centro y radio), el árbol de la percha y la
    punta de su rama, y los aguacatillos (el primero es el comedero). La misma de bosquenuboso.js."""
    claro = (0.02 * T, 0.0, 0.11 * T)
    arbol_p = (0.28 * T, -0.20 * T)
    dx, dy = claro[0] - arbol_p[0], claro[1] - arbol_p[1]
    n = math.hypot(dx, dy) or 1.0
    largo = max(4.0, 0.08 * T)
    punta = (arbol_p[0] + dx / n * largo * 0.8, arbol_p[1] + dy / n * largo * 0.8)
    agua = [(-0.24 * T, 0.22 * T), (-0.34 * T, 0.05 * T), (-0.12 * T, 0.34 * T)]
    cx, cy = claro[0] - agua[0][0], claro[1] - agua[0][1]
    cn = math.hypot(cx, cy) or 1.0
    cdir = (cx / cn, cy / cn)
    comedero = (agua[0][0] + cdir[0] * C_LARGO * F_COMEDERO, agua[0][1] + cdir[1] * C_LARGO * F_COMEDERO)
    return {"claro": claro, "arbol_percha": arbol_p, "rama_dir": (dx / n, dy / n), "rama_largo": largo, "percha": punta,
            "aguacatillos": agua, "comedero_dir": cdir, "comedero": comedero}


def lev_madera(T, D, semilla):
    """La altura (m) del lomo de la rama donde se posa el ave, sobre el suelo de la ladera BAJO el lugar: percha y
    comedero. La misma cuenta que las ramas de bosquenuboso.js."""
    G = disposicion(T)
    ap, pu = G["arbol_percha"], G["percha"]
    f = F_PERCHA
    sobre_tronco = H_PERCHA * K_RAMA - 0.4 + P_SUBE * f + (P_R0 + (P_R1 - P_R0) * f)
    percha = sobre_tronco + alto_m(ap[0], ap[1], T, D, semilla) - alto_m(pu[0], pu[1], T, D, semilla)
    ag, cu = G["aguacatillos"][0], G["comedero"]
    f = F_COMEDERO
    sobre_tronco = C_H0 - 0.2 + C_SUBE * f + (C_R0 + (C_R1 - C_R0) * f)
    comedero = sobre_tronco + alto_m(ag[0], ag[1], T, D, semilla) - alto_m(cu[0], cu[1], T, D, semilla)
    return percha, comedero


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    T, D, sem = float(p["tamano"]), float(p["desnivel_m"]), int(p["semilla"])
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano_m": T, "desnivel_m": D,
         "niebla": float(p["niebla"]), "frutos": float(p["frutos"]), "semilla": sem, "lev_m": LEV_M}
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):                    # metros locales → unidades de la escena
        return r["x"] + (u * ux - v * uy) / um, r["y"] + (u * uy + v * ux) / um

    # el relieve: la ladera muestreada sobre la caja del cuadro, sobre el suelo del mundo bajo su centro
    suelo = getattr(X.S, "suelo_base", X.S.suelo)
    base0 = suelo(r["x"], r["y"])
    half = T / 2.0
    esq = [mundo(su * half, sv * half) for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]
    caja = [min(xs), min(ys), max(xs), max(ys)]
    paso = max(1.5, T / 60.0) / um
    nx, ny = int(math.ceil((caja[2] - caja[0]) / paso)) + 1, int(math.ceil((caja[3] - caja[1]) / paso)) + 1

    def f(x, y):
        dx, dy = (x - r["x"]) * um, (y - r["y"]) * um
        u, v = dx * ux + dy * uy, -dx * uy + dy * ux
        return base0 - suelo(x, y) + (alto_m(u, v, T, D, sem) + LEV_M) / um

    r["_alturas"] = [RL.malla(caja, min(160, nx), min(160, ny), f, [c for q in esq for c in q])]

    # los lugares (lev sobre la ladera, en unidades de la escena)
    G = disposicion(T)
    cu, cv, _ = G["claro"]
    lp, lc = lev_madera(T, D, sem)
    r["_lugares"] = {}
    for i, nombre, (u, v), lev, peso in (
            ("percha", "Percha", G["percha"], lp, 0.7),
            ("comedero", "Comedero", G["comedero"], lc, 0.7),
            ("claro", "Claro", (cu, cv), 0.0, 0.5)):
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev / um, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
