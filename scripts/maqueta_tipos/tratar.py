"""Evento «tratar»: el agua residual recorre una `plantatratamiento` por FASES, cada una cuando la voz la nombra y quieta
entre pasos: `entrada` (pulsos café que se agolpan en la llegada, sin desbordes), `pre` (las rejas retienen lo grueso, la
arena se asienta en el desarenador y la grasa queda arriba), `primario` (los sólidos van al fondo del sedimentador),
`aireacion` (suben burbujas de los difusores y el agua se vuelve lodo pardo con espuma), `secundario` (el lodo baja y un
pulso regresa por la recirculación a la aireación) y `salida` (el agua más clara cae al río; nunca «limpia»). Cada fase
pone su unidad en el acento. Esquema genérico: `carga` es ilustrativa, nada mide.

Las unidades salen de los lugares que PUBLICA la pieza (`_lugares`); el dibujo usa la geometría de `MAQ.PLANTATRATAMIENTO`.
Resuelto: {pieza, x, y, rumbo, tamano, efluente, fase, carga, vel, previas, resalta, foco [x, y]}."""

import math

FASES = ("entrada", "pre", "primario", "aireacion", "secundario", "salida")
# el lugar publicado de la pieza que es el foco de cada fase, y su posición (u, v) por defecto
FOCO = {"entrada": ("entrada", (-60.0, -56.0)), "pre": ("desarenador", (-52.0, -36.0)),
        "primario": ("primario", (-52.0, -10.0)), "aireacion": ("aireacion-1", (-51.0, 13.5)),
        "secundario": ("secundario", (-26.0, 16.0)), "salida": ("salida", (-4.0, -2.0))}


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (tratar corre sobre esa plantatratamiento)" % (que, pid))
    if pz.get("tipo") not in (None, "plantatratamiento"):
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; tratar necesita una plantatratamiento" % (que, pid, pz.get("tipo")))
    fase = str(e.get("fase", ""))
    if fase not in FASES:
        raise X.m3.Falla("M3D2", "%s: `fase` es una de %s" % (que, ", ".join(FASES)))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = float(pz.get("tamano", 1) or 1)
    k = tam / um
    rumbo = float(pz.get("rumbo", 0) or 0)
    a = math.radians(rumbo)
    ux, uy = math.cos(a), math.sin(a)
    lug = pz.get("_lugares") or {}
    nombre, (u, v) = FOCO[fase]
    L = lug.get(nombre)
    if isinstance(L, dict) and "x" in L and "y" in L:
        foco = [round(float(L["x"]), 3), round(float(L["y"]), 3)]
    else:
        foco = [round(pz["x"] + (u * ux - v * uy) * k, 3), round(pz["y"] + (u * uy + v * ux) * k, 3)]
    carga = e.get("carga")
    carga = 0.6 if carga is None else max(0.0, min(1.0, float(carga)))
    vel = e.get("vel")
    vel = 1.0 if vel is None else max(0.3, min(3.0, float(vel)))
    return {"pieza": pid, "x": pz["x"], "y": pz["y"], "rumbo": rumbo, "tamano": tam,
            "efluente": max(0.0, min(1.0, float(pz.get("efluente", 0.6) if pz.get("efluente") is not None else 0.6))),
            "fase": fase, "carga": carga, "vel": vel, "previas": bool(e.get("previas", True)),
            "resalta": bool(e.get("resalta", True)), "foco": foco}


def puntos(e, u, G):
    """Donde pasa: la unidad de la fase."""
    return [tuple(e["foco"])]


def origen(e, G):
    return tuple(e["foco"])
