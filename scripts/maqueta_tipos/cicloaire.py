"""Evento «cicloaire»: sobre una pieza `cortesombra`, paquetes de aire recorren el bloque por fases: SUBIR (del mar por la
ladera húmeda, azules, se enfrían), LLOVER (en lo alto de la ladera húmeda: nube y lluvia solo de ese lado), BAJAR
(cruzan la cumbre sin nube y viran a naranja) y SECAR (el valle despejado y pardo). Esquema genérico: el color es
convención de dibujo, no una temperatura; ni la rapidez ni el número de paquetes son datos.

La geometría es la de la pieza (scripts/maqueta_tipos/cortesombra.py): el módulo (video/maqueta/eventos/cicloaire.js)
la lleva al mundo con el mismo centro, `rumbo` y `tamano`.
Resuelto: {pieza, fx, fy, rumbo, tamano, alto_cumbre, rio, semilla, fase, paquetes, vel, queda, tramo [u0, u1],
foco [x, y], boca [x, y]}."""
import math

from maqueta_tipos import cortesombra as CS

FASES = ("subir", "llover", "bajar", "secar", "todo")
# el tramo del bloque (u, m de maqueta) que recorre cada fase; la misma tabla vive en el módulo
TRAMOS = {"subir": (-720.0, -300.0), "llover": (-400.0, CS.UCR + 20.0), "bajar": (CS.UCR - 20.0, CS.ULEE + 60.0),
          "secar": (CS.ULEE - 40.0, CS.L - 80.0), "todo": (-CS.L + 60.0, CS.L - 80.0)}


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "cortesombra":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una cortesombra (el aire cruza su sierra)" % que)
    fase = str(e.get("fase", "todo"))
    if fase not in FASES:
        raise X.m3.Falla("M3D2", "%s: `fase` es una de %s" % (que, ", ".join(FASES)))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = float(pz["tamano"]) / um
    a = math.radians(float(pz["rumbo"]))
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [round(pz["x"] + (u * ux - v * uy) * k, 2), round(pz["y"] + (u * uy + v * ux) * k, 2)]

    u0, u1 = TRAMOS[fase]
    return {"pieza": pid, "fx": pz["x"], "fy": pz["y"], "rumbo": float(pz["rumbo"]), "tamano": float(pz["tamano"]),
            "alto_cumbre": float(pz["alto_cumbre"]), "rio": bool(pz["rio"]), "semilla": int(pz["semilla"]),
            "fase": fase, "paquetes": int(e.get("paquetes", 12)), "vel": float(e.get("vel", 1.0)),
            "queda": bool(e.get("queda", True)), "tramo": [u0, u1],
            "boca": mundo(u0, 0.0), "foco": mundo(0.5 * (u0 + u1), 0.0)}


def puntos(e, u, G):
    """Donde entra el aire de su fase y, desde la mitad, el centro del tramo."""
    p = [tuple(e["boca"])]
    if u > 0.5:
        p.append(tuple(e["foco"]))
    return p


def origen(e, G):
    return tuple(e["boca"])
