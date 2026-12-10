"""Pieza «colectortunel»: un colector de concreto GENÉRICO visto por dentro (esquema: sin escala, forma, material ni
medidas reales). Un bloque de tierra centrado en `lugar` y orientado por `rumbo` (u: a lo largo del colector, sentido del
agua; v: a su izquierda; el CORTE es v = VC, del lado −v: se ve de frente con azimut = rumbo). METROS × `tamano`;
z = altura sobre el fondo del colector (0); el bloque baja hasta ZB y se apoya en el suelo del mundo; arriba, en ZT, la
calle con el tragante y las casas.

La geometría (B, ZW, VC, ZB, ZT, VS, VB, la posición del tragante, de las descargas, de la basura y del robot) vive también
en video/maqueta/piezas/colectortunel.js con los mismos nombres (`geo`).

La pieza PUBLICA:
- `_alturas`: la tapa del bloque (la calle, un plano a ZT − ZB) para que la gente y los carros de otros queden encima;
- `_lugares` (también «<id>.<lugar>», con su `lev` SOBRE LA CALLE: el núcleo ya suma la tapa del bloque, ZT − ZB): colector, tragante, chorro, descarga-1…n, basura, robot (donde
  termina), robot-inicio, grietas, calle, casas;
- `_caminos`: «<id>.fondo» (el camino del robot por el fondo, en el sentido del agua, con su altura) y «<id>.acera»;
- `_recorte`: la huella (calles no dibuja dentro).
Con `vista: "dentro"` el colector va cerrado (sin corte, calle ni casas): no publica `_alturas` ni la acera, los `lev`
van sobre el suelo del mundo y el pozo del tragante pasa a v = −0.7. Con `represa: false` la basura se arrima a la pared
del fondo (el recodo de una boca lateral) y el robot va por v = 0.15.
Resuelta: {x, y, rumbo, tamano, largo_m, descargas, lluvia, basura, represa, vista, robot, robot_aspecto, robot_desde,
robot_hasta, robot_vel, grietas, personas, carros, semilla, usa, corriente, pozo_luz, descargas_t}. `descargas_t`: el
segundo en que empieza cada boca (None: desde siempre); el lugar «pozo» es el pozo del tragante visto como pozo de visita."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

B = 2.5        # medio ancho por dentro
ZW = 2.0       # alto de la pared antes de la bóveda (bóveda: semicírculo de radio B)
T = 0.45       # grueso del concreto
VC = -1.7      # el plano del corte (dentro del colector)
ZB = -1.3      # el fondo del bloque
ZT = 8.0       # la calle
VS = VC + 0.45 # el eje del pozo del tragante (partido por el corte)
VR = 5.0       # el bordillo del fondo de la calle
VA = 7.2       # la línea de fachadas
VB = 15.0      # el fondo del bloque
V_ROBOT = 0.5  # por dónde va el robot


def geo(largo_m, descargas, basura, robot_hasta=1.0, den=False):
    L = max(10.0, min(60.0, largo_m / 2.0))
    ut = -0.15 * L if den else -0.5 * L
    ub = 0.35 * L
    n = max(0, min(4, int(descargas)))
    du = []
    for k in range(n):
        u = (-0.3 * L + 0.5 * L * (k + 0.5) / n) if den else (-0.85 * L + 1.05 * L * (k + 0.5) / n)
        if abs(u - ut) < 1.8:
            u = ut + (1.8 if u >= ut else -1.8)
        du.append(round(u, 3))
    u0 = -L + 1.6
    lim = ub - 2.3 if basura > 0.05 else L - 2.0
    u1 = u0 + (lim - u0) * max(0.0, min(1.0, robot_hasta))
    return {"L": L, "ut": ut, "ub": ub, "du": du, "u0": u0, "u1": u1}


def zbov(v):
    """Alto del techo por dentro en v (pared hasta ZW; bóveda arriba)."""
    v = max(-B, min(B, v))
    return ZW + math.sqrt(max(0.0, B * B - v * v))


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "largo_m": float(p["largo_m"]), "descargas": int(p["descargas"]), "lluvia": float(p["lluvia"]),
         "basura": float(p["basura"]), "robot": bool(p["robot"]), "robot_desde": None,
         "robot_hasta": float(p["robot_hasta"]), "robot_vel": float(p["robot_vel"]), "grietas": float(p["grietas"]),
         "personas": int(p["personas"]), "carros": int(p["carros"]), "semilla": int(p["semilla"]),
         "vista": p.get("vista") or "corte", "represa": p.get("represa") is not False,
         "robot_aspecto": p.get("robot_aspecto") or "inspeccion",
         "corriente": max(0.0, min(1.0, float(p.get("corriente") or 0))), "pozo_luz": p.get("pozo_luz") is True}
    dts = []
    for i, x in enumerate(p.get("descargas_t") or []):
        tt = x.get("t") if isinstance(x, dict) else x
        dts.append(None if tt is None else round(float(tt), 3))
    if len(dts) > r["descargas"]:
        X.avisos.append("%s: descargas_t trae %d segundos y hay %d descargas: sobran" % (que, len(dts), r["descargas"]))
        dts = dts[:r["descargas"]]
    r["descargas_t"] = dts
    den, rep_ = r["vista"] == "dentro", r["represa"]
    if den and (r["personas"] or r["carros"]):
        X.avisos.append("%s: vista «dentro» no dibuja la calle: personas y carros no se ven" % que)
        r["personas"], r["carros"] = 0, 0
    if p.get("robot_desde") is not None:
        if not r["robot"]:
            X.avisos.append("%s: robot_desde sin robot: nada avanza" % que)
        r["robot_desde"] = float(p["robot_desde"])
    usa = []
    if r["personas"]:
        usa.append("persona")
    if r["carros"]:
        usa.append("carro")
    r["usa"] = usa
    G = geo(r["largo_m"], r["descargas"], r["basura"], r["robot_hasta"], r["vista"] == "dentro")
    L = G["L"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def lev(z):            # sobre el suelo del mundo (el camino del fondo, que se pega por debajo del relieve)
        return round((z - ZB) * k, 2)

    def lev_tapa(z):       # sobre la TAPA del bloque (la calle, ZT): el núcleo ya suma el relieve de `_alturas`
        return round((z - ZT) * k, 2)

    vs = -0.7 if den else VS
    vr = 0.15 if (den or not rep_) else V_ROBOT
    if not den:
        esq = [mundo(-L, VC), mundo(L, VC), mundo(L, VB), mundo(-L, VB)]
        r["_alturas"] = [RL.plano(esq, (ZT - ZB) * k)]
    lug = {
        "colector": ("Colector", (0.0, 0.0 if den else 0.6), 1.0, 2.0),
        "tragante": ("Tragante", (G["ut"], vs), 0.9, ZT),
        "chorro": ("Chorro del tragante", (G["ut"], vs), 0.8, 2.2),
        "pozo": ("Pozo de visita", (G["ut"], vs), 0.9, 0.6 if den else ZT),
        "basura": ("Basura atorada", (G["ub"] - 0.7, B - 0.8) if not rep_ else (G["ub"], 0.4), 0.9, 0.7),
        "robot": ("Robot", (G["u1"], vr), 0.9, 0.7),
        "robot-inicio": ("Robot", (G["u0"], vr), 0.5, 0.7),
        "grietas": ("Grietas", (-0.15 * L, B - 0.1), 0.6, 2.4),
    }
    if not den:
        lug["calle"] = ("Calle", (0.0, (VC + VR) / 2), 0.6, ZT)
        lug["casas"] = ("Casas", (0.0, (VA + VB) / 2), 0.5, ZT + 3.0)
    if not rep_ and r["basura"] > 0.05:
        lug["prenda"] = ("Prenda colgando", (G["ub"] - 0.55, B - 0.5), 0.6, 1.4)
        lug["recodo"] = ("Recodo", (G["ub"] + 1.75, B - 0.1), 0.5, 1.0)
    for i, u in enumerate(G["du"]):
        lug["descarga-%d" % (i + 1)] = ("Descarga %d" % (i + 1), (u, B - 0.1), 0.7, 1.6)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, z) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": lev(z) if den else lev_tapa(z)}
    fondo = cadena([mundo(-L + 1 + (2 * L - 2) * i / 24, vr) for i in range(25)])
    for q in fondo:
        q.append(lev(0.05))
    r["_caminos"] = {p["id"] + ".fondo": fondo}
    if not den:
        r["_caminos"][p["id"] + ".acera"] = cadena([mundo(-L + 2 * L * i / 24, (VR + VA) / 2) for i in range(25)])
    c = mundo(0.0, 0.0) if den else mundo(0.0, (VC + VB) / 2)
    r["_recorte"] = {"x": round(c[0], 2), "y": round(c[1], 2), "r": round(math.hypot(L, (B + T + 1) if den else (VB - VC) / 2) * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo del colector) y medio ancho (m), y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    g = geo(float(pz.get("largo_m", 60)), int(pz.get("descargas", 3)), float(pz.get("basura", 0.7)))
    ancho = (B + T + 0.6) if pz.get("vista") == "dentro" else (VB - VC) / 2
    return g["L"] * k, ancho * k, math.radians(pz.get("rumbo", 0))
