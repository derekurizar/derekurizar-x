"""Pieza «vallafrontera»: el escenario de una frontera GENÉRICA en un llano (en metros reales × tamano), centrado en `lugar` (el
punto de la valla junto al grupo) y orientado por `rumbo` (u: a lo largo de la valla; v: a su izquierda). La valla corre de
u −largo/2 a u +largo/2 sobre v 0; del lado v < 0 van la franja raspada, los postes de luz (v −6.2), las torres de cámara
(v −10.6) y el camino de patrulla (v −15); el grupo espera en (0, −3.4); las patrullas se detienen en u +9, −9 y +27 sobre el
camino; el furgón, aparte, en (62, −30).
Publica sus CAMINOS: «<id>.patrulla» (el camino de patrulla, de u −largo/2 a u +largo/2) y «<id>.valla» (a lo largo de la
valla, por la franja raspada). Sus LUGARES: valla, grupo, patrulla (donde se detiene la primera camioneta), camino, otro_lado
y, con bus, bus.
Resuelta: {x, y, rumbo, tamano, largo_m, alto_m, patrullas, agentes, grupo, llegada_s, suelo, bus, semilla, usa}."""
import math

from maqueta_tipos.esquema import cadena

LUGARES = {"valla": ("Valla", 0.0, 0.0, 0.9), "grupo": ("Grupo", 0.0, -3.4, 0.8), "patrulla": ("Patrulla", 9.0, -15.9, 0.7),
           "camino": ("Camino de patrulla", -40.0, -15.0, 0.5), "otro_lado": ("El otro lado", 0.0, 40.0, 0.4)}
BUS = ("Furgón", 62.0, -30.0, 0.5)


def _geom(p, l, um):
    r = math.radians(float(p["rumbo"]))
    ux, uy, K = math.cos(r), math.sin(r), float(p["tamano"]) / um

    def W(u, v):
        return [round(l["x"] + (u * ux - v * uy) * K, 3), round(l["y"] + (u * uy + v * ux) * K, 3)]
    return W


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "largo_m": float(p["largo_m"]), "alto_m": float(p["alto_m"]), "patrullas": int(p["patrullas"]), "agentes": int(p["agentes"]),
         "grupo": int(p["grupo"]), "llegada_s": float(p["llegada_s"]), "suelo": p.get("suelo") or "arido",
         "bus": bool(p.get("bus", True)), "semilla": int(p["semilla"])}
    r["personajes"] = bool(p.get("personajes", False))
    if r["agentes"] + r["grupo"]:
        r["usa"] = ["persona"]
    if r["grupo"] and r["personajes"]:   # m849: el grupo con migrantes de la biblioteca (design/personajes/)
        r["usa"] = ["migrante_joven", "migrante_mujer", "migrante_mayor", "persona"]
    if r["agentes"] and not r["patrullas"]:
        X.avisos.append("%s: hay agentes pero ninguna patrulla: los agentes ya están de pie frente al grupo desde el principio" % que)
    W = _geom(p, l, um)
    pid = p["id"]
    h = r["largo_m"] / 2
    n = max(2, int(h * 2 / 20))
    pat = cadena([W(-h + 2 * h * k / n, -15.0) for k in range(n + 1)])
    val = cadena([W(-h + 2 * h * k / n, -4.6) for k in range(n + 1)])
    r["_caminos"] = {pid + ".patrulla": pat, pid + ".valla": val}
    lug = dict(LUGARES)
    if r["bus"]:
        lug["bus"] = BUS
    r["_lugares"] = {}
    for k, (nom, u, v, peso) in lug.items():
        x, y = W(u, v)
        r["_lugares"][k] = {"nombre": nom, "x": x, "y": y, "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de la valla), medio ancho y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (pz.get("largo_m", 600) / 2 + 70) * k, 160 * k, math.radians(pz.get("rumbo", 0))
