"""Evento «cargar»: sobre una `estructuraobra`, la TRAYECTORIA DE CARGA. Una flecha horizontal entra en cada losa (mayor
arriba), la viga de esa losa se enciende y pulsos de luz bajan losa por losa por las columnas (marcos) o por los machones
del muro (muros) hasta el cimiento, que se enciende y se queda. Mientras la fuerza actúa, cada estructura se inclina apenas (la pieza
misma, por sus fases «inclinar_marcos» e «inclinar_muros»: m517; ya no hay contorno fantasma). Ilustrativo: sin números, sin coeficientes, sin porcentajes de reparto.

Resuelto: {pieza, x, y, rumbo, tamano, k, pisos, sistemas (los que se dibujan), orden, intensidad, queda, semilla,
centros {sistema: u}, L, WV, VB0, VB1, PISO, HU}. La geometría es la de scripts/maqueta_tipos/estructuraobra.py."""
import math

from maqueta_tipos import estructuraobra as EO


def _num(v, d):
    try:
        return float(v)
    except (TypeError, ValueError):
        return d


def resolver(e, X, que):
    pid = e.get("pieza")
    pz = X.por_id.get(pid)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (cargar recorre esa estructuraobra)" % (que, pid))
    if pz.get("tipo") not in (None, "estructuraobra"):
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; cargar necesita una estructuraobra" % (que, pid, pz.get("tipo")))
    sis_p = [s for s in EO.SISTEMAS if s in (pz.get("sistemas") or list(EO.SISTEMAS))]
    pedido = (e.get("sistema") or "ambos").strip().lower()
    if pedido not in ("marcos", "muros", "ambos"):
        raise X.m3.Falla("M3D2", "%s: sistema = «%s»: va marcos, muros o ambos" % (que, pedido))
    sis = sis_p if pedido == "ambos" else [s for s in sis_p if s == pedido]
    if not sis:
        raise X.m3.Falla("M3D2", "%s: la estructuraobra «%s» no dibuja %s (tiene %s)" % (que, pid, pedido, ", ".join(sis_p)))
    orden = (e.get("orden") or "uno-tras-otro").strip().lower()
    if orden not in ("simultaneo", "uno-tras-otro"):
        raise X.m3.Falla("M3D2", "%s: orden = «%s»: va simultaneo o uno-tras-otro" % (que, orden))
    dur = _num(e.get("dur"), 8.0)
    if orden == "uno-tras-otro" and len(sis) == 2 and dur < 5:
        X.avisos.append("%s: uno tras otro en %.1f s deja menos de 2.5 s a cada estructura: dale ≥ 6 s" % (que, dur))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = _num(pz.get("tamano"), 1.0)
    C = EO.centros(sis_p)
    return {"pieza": pid, "x": float(pz["x"]), "y": float(pz["y"]), "rumbo": float(pz.get("rumbo", 0) or 0),
            "tamano": tam, "k": tam / um, "pisos": int(pz.get("pisos", 6) or 6), "sistemas": sis, "orden": orden,
            "intensidad": max(0.0, min(1.0, _num(e.get("intensidad"), 0.6))),
            "queda": e.get("queda", True) is not False, "semilla": int(_num(e.get("semilla"), pz.get("semilla", 1) or 1)),
            "centros": {s: C[s] for s in sis}, "L": EO.L, "WV": EO.WV, "VB0": EO.VB0, "VB1": EO.VB1,
            "PISO": EO.PISO, "HU": EO.HU}


def _mundo(e, u, v):
    r = math.radians(e["rumbo"])
    ux, uy, k = math.cos(r), math.sin(r), e["k"]
    return (e["x"] + (u * ux - v * uy) * k, e["y"] + (u * uy + v * ux) * k)


def puntos(e, u, G):
    """Dónde pasa: la losa de arriba y el cimiento de cada estructura, en la cara del corte."""
    out = []
    for s, uc in e["centros"].items():
        out.append(_mundo(e, uc, e["VB0"]))
        out.append(_mundo(e, uc, -e["WV"]))
    return out


def origen(e, G):
    s0 = e["sistemas"][0]
    return _mundo(e, e["centros"][s0] - e["HU"], e["VB0"])
