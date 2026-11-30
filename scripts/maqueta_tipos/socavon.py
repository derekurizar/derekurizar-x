"""Pieza «socavon»: una cuadra de ciudad GENÉRICA en corte lateral sobre un colector hondo (esquema, sin escala ni
profundidades reales). Centrada en `lugar` y orientada por `rumbo` (u: a lo largo de la calle; v: a su izquierda; la CARA
DEL CORTE es v = VC = 0, por el eje de la calle y del colector: se ve de frente con azimut = rumbo). METROS × `tamano`;
z = altura sobre la calzada (0); el bloque baja D = H + 5 y se apoya en el suelo del mundo.

Etapas (`etapa` → `hasta` desde `socava_desde` en `socava_s`, o la fase «socavar» 0–1 que escriba un evento):
intacta (0) · caverna (0.95: el hueco crece desde la grieta del colector bajo la calle intacta) · crater (2: la calle se
parte, cae y queda un cráter de paredes empinadas con las casas al borde; con `casas_caen`, la casa del centro cae).
La BOCA (`etapa` o `hasta` = "boca", 2026-11-29) es otra lectura, SIN CORTE: la calle entera a ras del suelo del mundo
(espejo por la raya del centro VM, casas a los dos lados) con una abertura oscura en la calzada, sin fondo ni medida. No
publica `_alturas` (el suelo es el del mundo); el cráter y sus bordes quedan en la abertura (centro VH, radio medio RB).

La geometría (VC, VAB, VFA, VB, R, H, D, RO, las casas) vive también en video/maqueta/piezas/socavon.js (`geo`).

La pieza PUBLICA:
- `_alturas`: la tapa del bloque (un plano a D) para que la gente y los vehículos de otros queden encima;
- `_lugares` (también «<id>.<lugar>»): calle, acera, colector, grieta, caverna, crater (centro), crater-borde-izq,
  crater-borde-der, crater-borde-fondo, crater-fondo, fuera-izq, fuera-der, casa-1…n y casa-borde (con su `lev` SOBRE LA CALZADA: el núcleo ya suma la tapa del bloque, D);
- `_caminos`: «<id>.acera», «<id>.fuera» (de junto al hueco hacia la izquierda), «<id>.fuera-der», «<id>.carril-1»
  (sentido +u) y «<id>.carril-2» (sentido −u);
- `_recorte`: la huella (calles no dibuja dentro).
`elementos` (viaja al motor): [x, y, i] por cada elemento que `resaltar` puede avivar con `elemento`: 0 colector,
1 grieta, 2 hueco (caverna o cráter), 3 casas.
Resuelta: {x, y, rumbo, tamano, casas, personas, proporcion_hondo_ancho, casas_caen, etapa, hasta, socava_desde,
socava_s, semilla, boca, elementos, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

VC = 0.0       # la cara del corte (eje de la calle y del colector)
VAB = 7.5      # el bordillo del fondo
VFA = 10.0     # la línea de fachadas
VB = 24.0      # el fondo del bloque
R = 6.5        # el radio del cráter en planta
RO = 1.7       # el radio exterior del colector
W_LOTE = 7.0   # el frente de cada lote
LOBULO = 1.6   # cuánto se alarga el cráter hacia la casa que cae (casas_caen)
V_ACERA = (VAB + VFA) / 2
V_CARRIL = (1.8, 5.4)
V_DENTRO = 0.4  # lo que se publica en la cara del corte, así de adentro (dentro del plano de `_alturas`)
ETAPAS = {"intacta": 0.0, "caverna": 0.95, "crater": 2.0}
VM = 3.6       # la boca: la raya del centro (eje del espejo)
VH = 3.6       # la boca: el centro de la abertura
RB = 2.5       # la boca: su radio medio (ilustrativo; la silueta sale de la semilla)
VN = 2 * VM - VB
ELEM = ["colector", "grieta", "hueco", "casas"]


def geo(casas, prop):
    """Lo que el módulo y las reglas calculan igual (metros del marco de la pieza, sin `tamano`)."""
    n = max(4, min(14, int(casas)))
    iC = n // 2
    cu = [(i - iC) * W_LOTE for i in range(n)]
    L = max(26.0, (max(iC, n - 1 - iC) + 0.5) * W_LOTE + 3.0)
    H = max(0.5, min(3.0, float(prop))) * 2 * R
    D = H + 5.0
    zc = -(H - RO)
    return {"n": n, "iC": iC, "cu": cu, "L": L, "H": H, "D": D, "zc": zc}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "casas": int(p["casas"]), "personas": int(p["personas"]),
         "proporcion_hondo_ancho": float(p["proporcion_hondo_ancho"]), "casas_caen": bool(p["casas_caen"]),
         "etapa": str(p["etapa"]), "hasta": str(p["hasta"]), "socava_desde": None,
         "socava_s": float(p["socava_s"]), "semilla": int(p["semilla"])}
    boca = r["etapa"] == "boca" or r["hasta"] == "boca"
    r["boca"] = boca
    if boca and r["etapa"] not in ("boca", "intacta"):
        X.avisos.append("%s: hasta «boca» desde «%s»: la boca no sigue a la caverna ni al cráter; queda abierta" % (que, r["etapa"]))
    if p.get("socava_desde") is not None:
        r["socava_desde"] = float(p["socava_desde"])
        if boca:
            if r["etapa"] != "intacta" or r["hasta"] != "boca":
                X.avisos.append("%s: socava_desde con etapa «%s» y hasta «%s»: la boca solo se abre de intacta a boca; queda abierta"
                                % (que, r["etapa"], r["hasta"]))
        elif ETAPAS[r["hasta"]] <= ETAPAS[r["etapa"]]:
            X.avisos.append("%s: socava_desde con hasta «%s» que no va más allá de etapa «%s»: nada cambia"
                            % (que, r["hasta"], r["etapa"]))
    if r["casas_caen"] and boca:
        X.avisos.append("%s: casas_caen con la boca: ninguna casa cae" % que)
    elif r["casas_caen"] and r["hasta"] != "crater" and r["etapa"] != "crater":
        X.avisos.append("%s: casas_caen sin llegar a crater: la casa no cae" % que)
    r["usa"] = (["persona"] if r["personas"] else []) + ["carro"]
    G = geo(r["casas"], r["proporcion_hondo_ancho"])
    L, H, D, zc = G["L"], G["H"], G["D"], G["zc"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    if not boca:
        esq = [mundo(-L, VC), mundo(L, VC), mundo(L, VB), mundo(-L, VB)]
        r["_alturas"] = [RL.plano(esq, D * k)]
    rf = R * (1 + LOBULO) if r["casas_caen"] else R
    cu, iC = G["cu"], G["iC"]
    lug = {
        "calle": ("Calle", (-0.6 * L, (V_CARRIL[0] + V_CARRIL[1]) / 2), 0.7, 0.0),
        "acera": ("Acera", (-0.6 * L, V_ACERA), 0.5, 0.18),
        "colector": ("Colector", (0.55 * L, VC), 1.0, zc),
        "grieta": ("Grieta", (0.0, VC), 0.9, zc + RO),
        "caverna": ("Caverna", (0.0, VC + 1.0), 0.9, zc + RO + 0.35 * H),
        "crater": ("Cráter", (0.0, VC + 0.5 * R), 1.0, 0.0),
        "crater-borde-izq": ("Borde", (-R, VC), 0.5, 0.0),
        "crater-borde-der": ("Borde", (R, VC), 0.5, 0.0),
        "crater-borde-fondo": ("Borde", (0.0, VC + rf), 0.5, 0.0),
        "crater-fondo": ("Fondo", (0.0, VC + 1.5), 0.7, -H + 2 * RO),
        "fuera-izq": ("Fuera", (-(R + 12.0), V_ACERA), 0.4, 0.18),
        "fuera-der": ("Fuera", (R + 12.0, V_ACERA), 0.4, 0.18),
        "casa-borde": ("Casa al borde", (cu[iC], VFA + 4.0), 0.8, 2.0),
    }
    if boca:    # sin corte: lo de abajo no se publica hondo; el cráter y sus bordes, en la abertura (sin medida)
        rb = RB * 1.18
        lug.update({
            "colector": ("Boca", (0.0, VH), 0.6, 0.0), "grieta": ("Boca", (0.0, VH), 0.6, 0.0),
            "caverna": ("Boca", (0.0, VH), 0.6, 0.0), "crater": ("Boca", (0.0, VH), 1.0, 0.0),
            "crater-borde-izq": ("Borde", (-(rb + 1.0), VH), 0.5, 0.0), "crater-borde-der": ("Borde", (rb + 1.0, VH), 0.5, 0.0),
            "crater-borde-fondo": ("Borde", (0.0, VH + RB + 1.0), 0.5, 0.0), "crater-fondo": ("Boca", (0.0, VH), 0.7, 0.0),
        })
    for i, u in enumerate(cu):
        lug["casa-%d" % (i + 1)] = ("Casa %d" % (i + 1), (u, VFA + 4.0), 0.4, 2.0)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, z) in lug.items():
        # `lev` sobre la TAPA del bloque (la calzada): el núcleo ya suma el relieve que publica `_alturas` (D);
        # lo que está en la cara del corte se publica un poco adentro, para caer siempre dentro del plano
        x, y = mundo(u, v if boca else max(v, VC + V_DENTRO))
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(z * k, 2)}
    el = [("colector", 0), ("grieta", 1), ("caverna", 2), ("crater", 2), ("crater-fondo", 2), ("crater-borde-fondo", 2),
          ("casa-borde", 3)] + [("casa-%d" % (i + 1), 3) for i in range(len(cu))]
    r["elementos"] = [[r["_lugares"][n]["x"], r["_lugares"][n]["y"], i] for n, i in el]
    paso = lambda u0, u1, v, n=24: cadena([mundo(u0 + (u1 - u0) * i / n, v) for i in range(n + 1)])
    r["_caminos"] = {p["id"] + ".acera": paso(-L + 2, L - 2, V_ACERA),
                     p["id"] + ".fuera": paso(-1.0, -L + 3, V_ACERA, 12),
                     p["id"] + ".fuera-der": paso(1.0, L - 3, V_ACERA, 12),
                     p["id"] + ".carril-1": paso(-L, L, V_CARRIL[0]),
                     p["id"] + ".carril-2": paso(L, -L, V_CARRIL[1])}
    v0 = VN if boca else VC
    c = mundo(0.0, (v0 + VB) / 2)
    r["_recorte"] = {"x": round(c[0], 2), "y": round(c[1], 2), "r": round(math.hypot(L, (VB - v0) / 2) * k, 2)}
    if boca:
        # m522: la boca es un HUECO real del suelo del mundo (zona `hueco`): el mundo descarta su suelo dentro y lo oscuro
        # de adentro se ve con su profundidad. El módulo le da su silueta de cada cuadro (ctx.hueco); esta es la más ancha.
        h = mundo(0.0, VH)
        r["_recorte"] = [r["_recorte"], {"x": round(h[0], 2), "y": round(h[1], 2), "r": round(RB * 1.5 * k, 2), "hueco": True}]
    return r


def elemento(pz, x, y):
    """El elemento (0 colector · 1 grieta · 2 hueco · 3 casas) del lugar nombrado: el más cercano."""
    mejor, dm = -1, 1e18
    for ex, ey, i in pz.get("elementos", []):
        d = math.hypot(ex - x, ey - y)
        if d < dm:
            mejor, dm = i, d
    return mejor


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de la calle) y medio ancho (m), y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    g = geo(int(pz.get("casas", 8)), float(pz.get("proporcion_hondo_ancho", 1.5)))
    v0 = VN if pz.get("boca") else VC
    return g["L"] * k, (VB - v0) / 2 * k, math.radians(pz.get("rumbo", 0))
