"""Pieza «pueblovecino»: un pueblo GENÉRICO (sin nombre) vecino de una capital, visto de cerca: su traza alrededor de la
plaza de tierra, la iglesia de fachada blanca, el cabildo con portal y de 4 a 12 manzanas de casas; alrededor, milpas
(o nopales en 1763) en surcos y potreros cercados; un camino de tierra hacia la ciudad, cuyo borde de techos bajos se ve en
el horizonte de ese lado. Fases (ctx.fase): «traza», «llegan» y «colonias» (las colonias suben en los potreros del lado de
la ciudad, de su borde hasta tocar las manzanas, y el camino pasa a calzada).

Todo en METROS locales (u, v) × `tamano`, en un marco donde +u apunta a la CIUDAD: el ángulo del marco en la escena es
`rumbo` (dónde queda el oriente de la traza; 0 = este) más el lado de la ciudad (oriente 0, norte 90, poniente 180,
sur 270). La plaza es la manzana (0, 0); la iglesia, la manzana (1, 0), mirando a la plaza (al poniente del marco); el
cabildo, la (0, 1), con su portal a la plaza. Manzanas de MZ = 64 m y calles de CW = 10 m (paso 74; genéricos).
El camino sale por la calle v = −37 (entre las filas 0 y −1) y corre derecho hasta la ciudad.

Sus LUGARES («<id>.<lugar>»): plaza, iglesia, cabildo, camino (el medio del camino entre el pueblo y la ciudad), entrada
(donde el camino toca la traza), potreros (los del lado de la ciudad), colonias (la franja donde suben), ciudad (su borde)
y milpas (una milpa del otro lado). Su CAMINO «<id>.camino»: del borde de la ciudad a la plaza (por donde llegan).
Con `recua` > 0 o `meson`: el CAMINO REAL cruza el camino del pueblo a UR = lim_u + 60 m, de −v a +v (una curva suave), y
publica el camino «<id>.camino-real» (por donde pasa la recua, de largo) y el lugar «<id>.camino-real»; con `meson`, el
mesón queda en esa esquina, del lado del pueblo y a la izquierda del camino mirando a la ciudad (+v), y publica «<id>.meson»
(su corredor).
Su RELIEVE (`_alturas`): el piso de todo el lugar, un plano a 0.12 m; `_recorte` (suelo): esa huella.
La misma disposición vive en video/maqueta/piezas/pueblovecino.js (la recibe resuelta: `bloques`, `lim`, `U0`, `UC`).
Resuelta: {x, y, ang, rumbo, lado_ciudad, tamano, manzanas, epoca, ciudad, personas, mulas, carreta, familias, lotes,
orden, buses, carros, trazado, llegado, colonizado, tamano_gente, semilla, meson, recua, recua_s, cultivo, bloques, lim, vC,
U0, UC, UE, R0, UR, MES, real, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

MZ, CW = 64.0, 10.0
PASO = MZ + CW
BASE = 0.12
R0 = 340.0                     # hasta dónde llegan las milpas y los potreros del lado opuesto a la ciudad
LADOS = {"oriente": 0.0, "norte": 90.0, "poniente": 180.0, "sur": 270.0}
# el orden en que se toman las manzanas de casas alrededor de la plaza (la (1, 0) es la iglesia y la (0, 1) el cabildo)
# el camino real y el mesón (metros del marco, desde el borde de la traza del lado de la ciudad)
D_REAL, D_MESON, MESON_V = 60.0, 22.0, 7.0
ORDEN_MZ = [(-1, 0), (0, -1), (-1, -1), (-1, 1), (1, -1), (1, 1), (-2, 0), (0, -2), (0, 2), (-2, -1), (-2, 1), (2, 1)]


def disposicion(manzanas):
    """→ (bloques [[i, j, clase]], lim [lo_u, hi_u, lo_v, hi_v], vC, U0, UC, UE): la traza y las franjas del lado de la
    ciudad (U0: donde empiezan los potreros de las colonias; UC: el borde de la ciudad; UE: el fin del lugar)."""
    n = max(4, min(12, int(manzanas)))
    bl = [[0, 0, "plaza"], [1, 0, "iglesia"], [0, 1, "cabildo"]] + [[i, j, "casas"] for i, j in ORDEN_MZ[:n]]
    i0, i1 = min(b[0] for b in bl), max(b[0] for b in bl)
    j0, j1 = min(b[1] for b in bl), max(b[1] for b in bl)
    lim = [(i0 - 0.5) * PASO - CW / 2, (i1 + 0.5) * PASO + CW / 2, (j0 - 0.5) * PASO - CW / 2, (j1 + 0.5) * PASO + CW / 2]
    vC = -PASO / 2
    U0 = lim[1] + 14.0
    UC = max(U0 + 250.0, 480.0)
    UE = UC + 210.0
    return bl, [round(v, 2) for v in lim], vC, round(U0, 2), round(UC, 2), round(UE, 2)


def ondula(v, vC):
    """El camino real no es una regla: se mece ±3 m alrededor de UR (0 en el cruce con el camino del pueblo)."""
    return 3.0 * math.sin((v - vC) / 70.0)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    lado = p.get("lado_ciudad") or "oriente"
    epoca = int(p.get("epoca") or 1950)
    ciudad = p.get("ciudad")
    if ciudad is None:
        ciudad = epoca >= 1900
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo") or 0), "lado_ciudad": lado,
         "tamano": float(p.get("tamano") or 1), "manzanas": int(p.get("manzanas") or 8), "epoca": epoca,
         "ciudad": bool(ciudad), "personas": int(p.get("personas", 14)), "mulas": int(p.get("mulas", 2)),
         "carreta": bool(p.get("carreta", True)), "familias": int(p.get("familias", 6)), "lotes": int(p.get("lotes", 120)),
         "orden": p.get("orden") or "desde_ciudad", "buses": int(p.get("buses", 3)), "carros": int(p.get("carros", 8)),
         "trazado": float(p.get("trazado", 1)), "llegado": float(p.get("llegado", 0)),
         "colonizado": float(p.get("colonizado", 0)), "tamano_gente": float(p.get("tamano_gente") or 1),
         "semilla": int(p.get("semilla", 1)), "meson": bool(p.get("meson", False)), "recua": int(p.get("recua", 0) or 0),
         "recua_s": float(p.get("recua_s", 8) if p.get("recua_s") is not None else 8), "cultivo": p.get("cultivo") or "nopal"}
    real = r["meson"] or r["recua"] > 0
    if real and r["colonizado"] > 0:
        X.avisos.append("%s: el camino real y el mesón quedan donde suben las colonias: son de otro tiempo (revisa `colonizado`)" % que)
    if r["cultivo"] == "milpa" and epoca >= 1900:
        X.avisos.append("%s: `cultivo` solo cambia la época 1763 (en 1950 ya es milpa)" % que)
    if epoca < 1900 and (r["buses"] or r["carros"]) and r["colonizado"] > 0:
        X.avisos.append("%s: época 1763 con colonias: la calzada, los buses y los carros son de otro tiempo (revisa la época)" % que)
    if epoca < 1900 and p.get("ciudad"):
        X.avisos.append("%s: época 1763 con `ciudad`: el borde de techos en el horizonte no se afirma para ese año" % que)
    r["ang"] = (r["rumbo"] + LADOS.get(lado, 0.0)) % 360.0
    usa = ["arbol"]
    if r["personas"] or r["familias"] or r["mulas"] or r["carreta"] or real:
        usa += ["persona", "mujer"]
    if r["buses"]:
        usa.append("bus")
    if r["carros"]:
        usa.append("carro")
    r["usa"] = usa
    bl, lim, vC, U0, UC, UE = disposicion(r["manzanas"])
    r.update({"bloques": bl, "lim": lim, "vC": vC, "U0": U0, "UC": UC, "UE": UE, "R0": R0})
    UR = round(lim[1] + D_REAL, 2)
    r.update({"UR": UR, "MES": [round(lim[1] + D_MESON, 2), round(vC + MESON_V, 2)], "real": real})

    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["ang"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [round(r["x"] + (u * ux - v * uy) * k, 2), round(r["y"] + (u * uy + v * ux) * k, 2)]

    caja = [(-R0, -R0), (UE, -R0), (UE, R0), (-R0, R0)]
    pol = [mundo(u, v) for u, v in caja]
    r["_alturas"] = [RL.plano(pol, BASE * k)]
    r["_recorte"] = {"poligono": [c for q in pol for c in q], "suelo": True}
    cam = [(UE - 10.0, vC), (UC, vC), (U0, vC), (lim[1], vC), (PASO / 2, vC), (0.0, 0.0)]
    r["_caminos"] = {p["id"] + ".camino": cadena([mundo(u, v) for u, v in cam])}
    if real:                     # de −v a +v: por donde pasa la recua
        vs = sorted(set([vC] + [-R0 + 12.0 + 10.0 * i for i in range(int((2 * R0 - 24) / 10) + 1)]))
        r["_caminos"][p["id"] + ".camino-real"] = cadena([mundo(UR + ondula(v, vC), v) for v in vs])
    um0 = (U0 + UC) / 2.0
    lug = {"plaza": ("Plaza", (0.0, 0.0), 0.8, 0.0),
           "iglesia": ("Iglesia", (PASO - MZ / 2 + 26.0, 0.0), 0.8, 5.0),
           "cabildo": ("Cabildo", (0.0, PASO - MZ / 2 + 9.0), 0.6, 2.5),
           "camino": ("Camino", (um0, vC), 0.6, 0.0),
           "entrada": ("Entrada", (lim[1], vC), 0.5, 0.0),
           "potreros": ("Potreros", (um0, vC + 70.0), 0.6, 0.0),
           "colonias": ("Colonias", (um0, vC + 28.0), 0.7, 0.0),
           "ciudad": ("Ciudad", (UC + 70.0, vC), 0.6, 3.0),
           "milpas": ("Milpas", (lim[0] - 90.0, 60.0), 0.5, 0.0)}
    if real:
        lug["camino-real"] = ("Camino real", (UR + ondula(vC + 12.0, vC), vC + 12.0), 0.6, 0.0)
    if r["meson"]:
        lug["meson"] = ("Mesón", (lim[1] + D_MESON, vC + MESON_V + 1.6), 0.7, 1.5)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": x, "y": y, "peso": peso, "lev": round(lev * k, 3)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes: el lugar entero (de las milpas al borde de la ciudad)."""
    bl, lim, vC, U0, UC, UE = disposicion(pz.get("manzanas", 8))
    k = pz.get("tamano", 1)
    return (UE + R0) / 2 * k, R0 * k, math.radians(pz.get("ang", pz.get("rumbo", 0)))
