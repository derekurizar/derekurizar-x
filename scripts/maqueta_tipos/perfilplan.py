"""Evento «perfilplan»: el PLAN dibujado sobre un `taludcorte`, no la obra hecha. En el corte lateral aparece una línea
discontinua del pie a la cima con el ángulo anunciado (`angulo`; por defecto el angulo_final de la pieza) y, con `cuna`,
una cuña tenue marca la tierra entre la pared de hoy y esa línea (la que habría que sacar); arriba, la nueva cresta.
En el cerro no se mueve nada. La línea es recta (sin bermas). La cifra del ángulo o del volumen va en la capa 2D con su
respaldo.

La geometría es la de la pieza (scripts/maqueta_tipos/taludcorte.py y video/maqueta/piezas/taludcorte.js): el módulo
(video/maqueta/eventos/perfilplan.js) usa MAQ.TALUDCORTE con el lugar, rumbo, alto, ángulos, bermas y semilla de la pieza.
Resuelto: {pieza, x, y, rumbo, alto_m, angulo_pieza, angulo_final, epoca, bermas, corte_lateral, semilla, angulo, cuna,
e_semilla, pie_xy, cima_xy}."""
import math

from maqueta_tipos import taludcorte as TC

COPIA = ("x", "y", "rumbo", "alto_m", "angulo_final", "epoca", "bermas", "corte_lateral", "semilla")


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "taludcorte":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser un taludcorte (el plan se dibuja sobre su corte lateral)" % que)
    out = {"pieza": pid}
    out.update({k: pz.get(k) for k in COPIA})
    out["angulo_pieza"] = float(pz.get("angulo", 75) or 75)
    ang = float(e.get("angulo", pz.get("angulo_final", 40)) or 40)
    hoy = float(pz.get("angulo_final", 40)) if pz.get("epoca") == "abatido" else out["angulo_pieza"]
    if pz.get("epoca") == "abatido":
        X.avisos.append("%s: el taludcorte «%s» ya está en epoca abatido: el plan se dibuja sobre una obra hecha; "
                        "para contar un anuncio, deja la pieza en epoca corte" % (que, pid))
    if ang >= hoy:
        X.avisos.append("%s: angulo (%.0f) no acuesta la pared de hoy (%.0f): no hay cuña que sacar" % (que, ang, hoy))
    if not pz.get("corte_lateral", True):
        X.avisos.append("%s: el taludcorte «%s» va con corte_lateral: false: la línea del plan y la cuña no se ven, "
                        "solo la nueva cresta" % (que, pid))
    out.update({"angulo": ang, "cuna": bool(e.get("cuna", True)), "e_semilla": int(e.get("semilla", 1))})
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(float(pz.get("rumbo", 0) or 0))
    fx, fy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [round(pz["x"] + (-u * fx - v * fy) * k, 2), round(pz["y"] + (-u * fy + v * fx) * k, 2)]

    H, N = float(pz.get("alto_m", 70)), max(0, min(6, int(pz.get("bermas", 3))))
    u1 = H / math.tan(math.radians(max(15.0, min(85.0, ang))))
    out["pie_xy"] = mundo(0.0, 0.0)
    out["cima_xy"] = mundo(max(u1, TC.cresta(hoy, H, N)), 0.0)
    return out


def puntos(e, u, G):
    """Del pie a la nueva cresta (M3D6)."""
    return [tuple(e["pie_xy"]), tuple(e["cima_xy"])]


def origen(e, G):
    return tuple(e["pie_xy"])
