"""Pieza «danta»: el escenario de una gran pirámide preclásica maya en la selva, GENÉRICA (inspirada en La Danta, sin
afirmar su plano): una plataforma basal enorme, dos plataformas encima y, arriba, la pirámide central escalonada
flanqueada por dos menores (triádica; `templos_cima: false` deja solo la central). Centrada en `lugar` (el centro de la
plataforma basal) y orientada por `rumbo` (hacia dónde mira la fachada: u; v a su izquierda). TODO en metros reales (sin
`tamano`): `alto_m` es la altura de la cima sobre el suelo, para que una regla o una cifra coincidan.

La geometría (la misma de video/maqueta/piezas/danta.js, constantes con el mismo nombre):
- CUERPOS: troncos de pirámide {cu, cv, bu, bv (medio lado abajo), tu, tv (medio lado arriba), z0, z1}; la superficie de
  piedra hS(u, v) es el más alto que cubre el punto.
- ESCALINATA de piedra al frente (v = 0) en cada plataforma; arriba, la subida final por una escalera de madera en zigzag
  por la cara del frente de la pirámide central, hasta la cima (pequeña, con su cerca y el mojón).
- La CALZADA elevada sale recta del claro del pie hacia el frente.

Publica:
- `_caminos`: «<id>.escalinata» (de la calzada al pie, por las escalinatas de piedra y la escalera de madera hasta la
  cima; cada punto con su altura z sobre el suelo: un actor que lo siga sube) y «<id>.calzada» (la calzada hasta el pie).
- `_lugares` (también «<id>.<lugar>»): base (el claro al pie de la escalinata), plataforma (lo alto de la tercera
  plataforma, entre las menores), cima (la cumbre de la central) y calzada (sobre la calzada, en el claro).
- `_alturas`: la piedra (malla de hS sobre la huella) y la calzada (perfil): la gente, las marcas y la cámara la pisan.
Resuelta: {x, y, rumbo, alto_m, largo_base_m, ancho_base_m, limpia, personas, templos_cima, horizonte_lomas, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

S_PL = 0.8          # talud de las plataformas (m de avance por m de subida)
NCU = 5             # cuerpos de la pirámide central
ST = 1.15           # escalinata de piedra: avance por m de subida
ZZ = 7.0            # medio ancho del zigzag de la escalera de madera (m)
SEP = 1.4           # la escalera de madera, separada de la cara (m)
HC = 2.2            # alto de la calzada sobre el suelo (m)
WC = 10.0           # medio ancho de la calzada (m)
LC = 230.0          # largo de la calzada desde el borde de la plataforma basal (m)


def clamp(x, a, b):
    return a if x < a else b if x > b else x


def geometria(H, A, L, templos=True):
    """→ dict con los cuerpos, las alturas de las plataformas y lo que usan el camino y los lugares (metros locales)."""
    h1, h2, h3 = 0.10 * H, 0.19 * H, 0.28 * H
    C = []

    def plat(cu, cv, bu, bv, z0, z1):
        r = S_PL * (z1 - z0)
        C.append({"cu": cu, "cv": cv, "bu": bu, "bv": bv, "tu": bu - r, "tv": bv - r, "z0": z0, "z1": z1, "k": "plataforma"})

    plat(0.0, 0.0, A / 2, L / 2, 0.0, h1)
    plat(-0.08 * A, 0.0, 0.34 * A, 0.32 * L, h1, h2)
    plat(-0.10 * A, 0.0, 0.22 * A, 0.17 * L, h2, h3)
    p3 = C[2]
    # la pirámide central: NCU cuerpos escalonados (talud 60 % y terraza 40 % de lo que se encoge cada uno)
    cum = -0.15 * A
    bu0, bv0 = min(0.15 * A, p3["tu"] - 2), min(0.09 * L, p3["tv"] - 2)
    tuT, tvT = clamp(0.025 * A, 5, 10), clamp(0.015 * L, 5, 10)
    dz = (H - h3) / NCU
    su, sv = (bu0 - tuT) / NCU, (bv0 - tvT) / NCU
    for j in range(NCU):
        bu, bv = bu0 - j * su, bv0 - j * sv
        C.append({"cu": cum, "cv": 0.0, "bu": bu, "bv": bv, "tu": bu - 0.6 * su if j < NCU - 1 else tuT,
                  "tv": bv - 0.6 * sv if j < NCU - 1 else tvT, "z0": h3 + j * dz, "z1": h3 + (j + 1) * dz, "k": "central"})
    # las dos menores, al frente de la central y a sus lados (se miran)
    uT3 = p3["cu"] + p3["tu"]                       # el borde del frente de lo alto de la tercera
    bf_u, bf_v = 0.05 * A, 0.035 * L
    cuf = uT3 - bf_u - 3.0
    cvf = min(0.10 * L, p3["tv"] - bf_v - 2)
    if templos:
        hf = 0.22 * H
        for s in (-1, 1):
            for j in range(3):
                f = j / 3.0
                bu, bv = bf_u * (1 - 0.55 * f), bf_v * (1 - 0.55 * f)
                C.append({"cu": cuf, "cv": s * cvf, "bu": bu, "bv": bv, "tu": bu - 0.11 * bf_u if j < 2 else 0.35 * bf_u,
                          "tv": bv - 0.11 * bf_v if j < 2 else 0.35 * bf_v, "z0": h3 + hf * f, "z1": h3 + hf * (j + 1) / 3.0, "k": "menor"})
    We = clamp(0.05 * L, 14, 30) / 2                 # medio ancho de la escalinata
    G = {"h": [0.0, h1, h2, h3], "C": C, "cum": cum, "bu0": bu0, "bv0": bv0, "tuT": tuT, "tvT": tvT, "dz": dz, "We": We,
         "uT": [C[k]["cu"] + C[k]["tu"] for k in range(3)], "cuf": cuf, "cvf": cvf, "H": H, "A": A, "L": L}
    return G


def hS(G, u, v):
    """La piedra (m sobre el suelo) en (u, v): el cuerpo más alto que cubre el punto, y las escalinatas; 0 fuera."""
    z = 0.0
    for c in G["C"]:
        du, dv = abs(u - c["cu"]) - c["tu"], abs(v - c["cv"]) - c["tv"]
        f = max(max(0.0, du) / max(1e-6, c["bu"] - c["tu"]), max(0.0, dv) / max(1e-6, c["bv"] - c["tv"]))
        if f <= 1.0:
            z = max(z, c["z1"] - (c["z1"] - c["z0"]) * f)
    if abs(v) <= G["We"] + 1.0:
        for k in range(3):
            z0, z1, uT = G["h"][k], G["h"][k + 1], G["uT"][k]
            uB = uT + ST * (z1 - z0)
            if uT <= u <= uB:
                z = max(z, z1 - (u - uT) / ST)
    return z


def uEnv(G, z):
    """El borde del frente de la central a la altura z (la línea de las esquinas de sus cuerpos)."""
    h3, H = G["h"][3], G["H"]
    f = clamp((z - h3) / max(1e-6, H - h3), 0, 1)
    return G["cum"] + G["bu0"] + (G["tuT"] - G["bu0"]) * f


def camino_local(G):
    """El camino «escalinata» en metros locales: [(u, v, z), …] de la calzada a la cima."""
    A, H = G["A"], G["H"]
    h, uT = G["h"], G["uT"]
    P = [(A / 2 + LC - 20, 0.0, HC), (A / 2 + 68, 0.0, HC), (A / 2 + 52, 0.0, 0.0), (uT[0] + ST * h[1] + 3, 0.0, 0.0)]
    for k in range(3):
        z0, z1 = h[k], h[k + 1]
        P.append((uT[k] + ST * (z1 - z0), 0.0, z0))
        P.append((uT[k], 0.0, z1))
        if k < 2:
            P.append((uT[k + 1] + ST * (h[k + 2] - z1) + 2.0, 0.0, z1))
    # sobre la tercera, hasta el pie de la central; luego el zigzag de madera por su cara
    z, base = h[3], G["cum"] + G["bu0"]
    P.append((base + SEP + 2.5, 0.0, z))
    n = max(3, int(math.ceil((H - h[3]) / 6.0)))
    lado = -1
    P.append((uEnv(G, z) + SEP, lado * ZZ, z))
    for j in range(1, n + 1):
        z = h[3] + (H - h[3]) * j / n
        lado = -lado
        P.append((uEnv(G, z) + SEP, lado * ZZ if j < n else 0.0, z))
    P.append((G["cum"] + G["tuT"] - 1.0, 0.0, H))
    P.append((G["cum"], 0.0, H))
    return P


def _mundo(r, k):
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    return lambda u, v: (r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "alto_m": float(p["alto_m"]),
         "largo_base_m": float(p["largo_base_m"]), "ancho_base_m": float(p["ancho_base_m"]), "limpia": float(p["limpia"]),
         "personas": int(p["personas"]), "templos_cima": bool(p.get("templos_cima", True)),
         "horizonte_lomas": int(p["horizonte_lomas"]), "semilla": int(p["semilla"])}
    r["usa"] = ["persona"] if r["personas"] else []
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    mundo = _mundo(r, k)
    G = geometria(r["alto_m"], r["ancho_base_m"], r["largo_base_m"], r["templos_cima"])
    suelo = getattr(S, "suelo_base", S.suelo)
    base0 = suelo(r["x"], r["y"])

    # los caminos: la escalinata (con su altura z sobre el suelo del mundo, en unidades de la escena) y la calzada
    def cadena3(pts):
        out, s = [], 0.0
        for i, (u, v, z) in enumerate(pts):
            x, y = mundo(u, v)
            if i:
                u0, v0, z0 = pts[i - 1]
                s += math.sqrt((u - u0) ** 2 + (v - v0) ** 2 + (z - z0) ** 2) * k
            zz = base0 - suelo(x, y) + z / um
            out.append([round(x, 2), round(y, 2), round(s, 2), 0, round(zz, 3)])
        return out

    esc = camino_local(G)
    A = r["ancho_base_m"]
    calz = [(A / 2 + LC - 20 - 10 * i, 0.0, HC) for i in range(int((LC - 88) / 10) + 1)] + [(A / 2 + 52, 0.0, 0.0), (A / 2 + 24, 0.0, 0.0)]
    r["_caminos"] = {p["id"] + ".escalinata": cadena3(esc), p["id"] + ".calzada": cadena3(calz)}

    # el relieve: la piedra (malla sobre la huella girada) y la calzada (perfil)
    L = r["largo_base_m"]
    mU = A / 2 + ST * G["h"][1] + 2
    esq = [mundo(su * mU, sv * (L / 2 + 1)) for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]
    caja = [min(xs), min(ys), max(xs), max(ys)]
    paso = max(3.0, math.sqrt((caja[2] - caja[0]) * (caja[3] - caja[1]) * um * um / 14000.0)) / um
    nx, ny = int(math.ceil((caja[2] - caja[0]) / paso)) + 1, int(math.ceil((caja[3] - caja[1]) / paso)) + 1
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def f(x, y):
        dx, dy = (x - r["x"]) * um, (y - r["y"]) * um
        u, v = dx * ux + dy * uy, -dx * uy + dy * ux
        return base0 - suelo(x, y) + hS(G, u, v) / um

    pol = [c for q in esq for c in q]
    r["_alturas"] = [RL.malla(caja, nx, ny, f, pol),
                     RL.perfil([[q[0], q[1], base0 - suelo(q[0], q[1]) + (HC + 0.05) / um] for q in
                                (mundo(u, 0.0) for u in (A / 2 + 68, A / 2 + LC))], WC * k)]
    # los lugares (a ras de su relieve: sin lev)
    H = r["alto_m"]
    r["_lugares"] = {}
    for i, nombre, u, v, peso in (("base", "Base", A / 2 + 22, 0.0, 0.6),
                                  ("plataforma", "Plataforma", G["uT"][2] - 8, 0.0, 0.5),
                                  ("cima", "Cima", G["cum"], 0.0, 0.9),
                                  ("calzada", "Calzada", A / 2 + 110, 0.0, 0.5)):
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    return pz.get("ancho_base_m", 320) / 2 + 20, pz.get("largo_base_m", 600) / 2, math.radians(pz.get("rumbo", 0))
