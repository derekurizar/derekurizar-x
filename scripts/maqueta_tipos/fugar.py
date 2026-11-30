"""Evento «fugar»: sobre una pieza `callecorte`, el agua potable corre en pulsos azules por el tubo del corte y sube a
cada casa por su acometida; una parte se escapa: por la toma clandestina (un chorro mayor y seguido por la manguera) y
por la fuga (salpica, gotea y moja la tierra con una mancha que crece y, con `queda`, se queda). Ilustrativo: ni los
pulsos ni la mancha miden nada.

La geometría es la de la pieza (scripts/maqueta_tipos/callecorte.py y MAQ.CALLECORTE en video/maqueta/piezas/callecorte.js):
el módulo (video/maqueta/eventos/fugar.js) la rehace con el mismo centro, `rumbo`, `tamano`, `largo_m`, `postes` y `casas`.
Resuelto: {pieza, x, y, rumbo, tamano, largo_m, postes, casas, abierto, semilla, donde, intensidad, vel, queda, tubo, toma,
fuga, centro}."""
import math

from maqueta_tipos import callecorte as CC

DONDE = ("clandestina", "fuga", "ambas")


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "callecorte":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una callecorte (el agua corre por su tubo)" % que)
    donde = str(e.get("donde", "ambas"))
    if donde not in DONDE:
        raise X.m3.Falla("M3D2", "%s: `donde` es clandestina, fuga o ambas (no «%s»)" % (que, donde))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = float(pz.get("tamano", 1) or 1)
    k = tam / um
    a = math.radians(float(pz.get("rumbo", 0) or 0))
    ux, uy = math.cos(a), math.sin(a)
    largo, postes, casas = float(pz.get("largo_m", 120)), int(pz.get("postes", 4)), int(pz.get("casas", 8))
    G = CC.geo(largo, postes, casas)

    def mundo(u, v):
        return [round(pz["x"] + (u * ux - v * uy) * k, 2), round(pz["y"] + (u * uy + v * ux) * k, 2)]

    abierto = float(pz.get("abierto", 1) if pz.get("abierto") is not None else 1)
    # con un abrircapa sobre la pieza el corte lo abren sus láminas (fases por capa, m510): ya no es un corte cerrado
    con_capas = any(q.get("tipo") == "abrircapa" and q.get("pieza") == pid for q in (getattr(X, "eventos", None) or []))
    if abierto < 0.05 and not con_capas:
        X.avisos.append("%s: la callecorte «%s» tiene el corte cerrado (abierto ≈ 0): el agua no se ve hasta que una "
                        "fase «abrir» lo abra" % (que, pid))
    ancla = G["ut"] if donde != "fuga" else G["uf"]
    return {"pieza": pid, "x": pz["x"], "y": pz["y"], "rumbo": float(pz.get("rumbo", 0) or 0), "tamano": tam,
            "largo_m": largo, "postes": postes, "casas": casas, "abierto": abierto, "semilla": int(pz.get("semilla", 1)),
            "donde": donde, "intensidad": max(0.0, min(1.0, float(e.get("intensidad", 0.7)))),
            "vel": float(e.get("vel", 1.0)), "queda": bool(e.get("queda", True)),
            "tubo": mundo(-0.55 * G["L"], CC.VC), "toma": mundo(G["ut"], CC.VC), "fuga": mundo(G["uf"], CC.VC),
            "centro": mundo((G["ut"] + G["uf"]) / 2 if donde == "ambas" else ancla, CC.VC)}


def puntos(e, u, G):
    """Primero el tubo por donde corre el agua; desde la mitad, la toma y la fuga por donde se escapa."""
    p = [tuple(e["tubo"])]
    if u > 0.3:
        if e["donde"] != "fuga":
            p.append(tuple(e["toma"]))
        if e["donde"] != "clandestina":
            p.append(tuple(e["fuga"]))
    return p


def origen(e, G):
    return tuple(e["centro"])
