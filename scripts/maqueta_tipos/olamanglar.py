"""Evento «olamanglar»: UNA ola chica (≤ 70 cm, nunca un tsunami) sobre una pieza `manglarcosta`. Entra por el estero,
mece los cayucos al pasar, choca con la primera fila de raíces zancudas del borde y, fila por fila, rompe en espuma y
salpica mientras pierde altura PAREJA, tramo a tramo (exp(−κ·d): de 13 % a 66 % en 100 m, mecanismo-h01); se acaba
donde se acaba el agua entre las raíces. Repetible (gancho y cierre).

Geometría: la de video/maqueta/piezas/manglarcosta.js (MAQ.MANGLARCOSTA / maqueta_tipos/manglarcosta.py): u del mar
hacia tierra con 0 en el borde del manglar (el estero de −ancho_estero_m a 0; el bosque de 0 a ancho_franja_m), v a su
izquierda; METROS × `tamano`.

Resuelto: {pieza, x, y, rumbo, tamano, k, We, F, dens, boca, marea0, oleaje0, alto_inicial_m, reduccion, desde, hasta,
crestas, abrir, mecer}. `reduccion` None = la de la pieza (densidad_raices)."""
import math

from maqueta_tipos import manglarcosta as MC


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (olamanglar corre sobre una manglarcosta)" % (que, pid))
    if pz.get("tipo") not in (None, "manglarcosta"):
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; olamanglar necesita una manglarcosta" % (que, pid, pz.get("tipo")))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = _num(pz.get("tamano")) or 1.0
    We = max(25.0, min(100.0, _num(pz.get("ancho_estero_m")) or 45.0))
    F = max(30.0, min(200.0, _num(pz.get("ancho_franja_m")) or 90.0))
    alto = max(0.1, min(0.7, _num(e.get("alto_inicial_m")) or 0.5))
    red = _num(e.get("reduccion"))
    if red is not None:
        red = max(0.0, min(0.66, red))
    desde = _num(e.get("desde"))
    desde = -We + 4.0 if desde is None else max(-We + 2.0, min(F - 5.0, desde))
    hasta = _num(e.get("hasta"))
    hasta = None if hasta is None else max(desde + 5.0, min(F, hasta))
    r = {"pieza": pid, "x": float(pz["x"]), "y": float(pz["y"]), "rumbo": float(pz.get("rumbo", 90) or 0), "tamano": tam,
         "k": tam / um, "We": We, "F": F, "dens": max(0.0, min(1.0, _num(pz.get("densidad_raices")) or 0.7)),
         "boca": pz.get("boca", True) is not False, "marea0": max(0.0, min(1.0, _num(pz.get("marea")) or 0.0)),
         "oleaje0": max(0.0, min(1.0, _num(pz.get("oleaje")) or 0.0)), "alto_inicial_m": alto, "reduccion": red,
         "desde": desde, "hasta": hasta, "crestas": int(max(1, min(3, int(_num(e.get("crestas")) or 1)))),
         "abrir": max(0.0, min(1.0, _num(e.get("abrir")) or 0.0)), "mecer": e.get("mecer", True) is not False}
    if r["marea0"] < 0.15:
        X.avisos.append("%s: la manglarcosta «%s» tiene marea %.2f: casi no hay agua entre las raíces y la ola se acaba en el "
                        "borde; sube la marea (≥ 0.4) o mueve la fase «marea» antes de la ola" % (que, pid, r["marea0"]))
    return r


def _mundo(e, u, v):
    a = math.radians(e["rumbo"])
    ux, uy, k = math.cos(a), math.sin(a), e["k"]
    return (e["x"] + (u * ux - v * uy) * k, e["y"] + (u * uy + v * ux) * k)


def _fin(e):
    """Donde se acaba el agua entre las raíces con la marea de la pieza (la ola llega hasta ahí, o hasta `hasta`)."""
    lev = MC.nivel(e["marea0"])
    u = 0.0
    while u < e["F"] and MC.suelo(u, 0.0, e["We"], e["F"], e["boca"]) < lev - 0.03:
        u += 1.0
    u = max(6.0, u)
    return min(u, e["hasta"]) if e.get("hasta") is not None else u


def puntos(e, u, G):
    """La cresta a lo largo del frente (tres puntos) en la fracción u de su duración."""
    a, b = e["desde"], _fin(e) + 4.0
    uc = a + (b - a) * max(0.0, min(1.0, u / 0.85))
    return [_mundo(e, uc, v) for v in (-40.0, 0.0, 40.0)]


def origen(e, G):
    return _mundo(e, min(0.0, e["desde"] + 10.0), 0.0)
