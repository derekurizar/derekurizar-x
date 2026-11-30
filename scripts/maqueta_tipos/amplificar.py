"""Evento «amplificar»: sobre una `suelocorte`, la MISMA sacudida sube desde el fondo del corte; en la roca llegan ondas
cortas y chicas, en el suelo blando las capas se ondulan cada vez más hacia arriba (ondas más largas y grandes) y ese
lado pasa a acento. El vaivén de los edificios gemelos lo dibuja la pieza (su fase «sacudir», que este evento escribe
con la intensidad pedida). Fase «estudio»: el sondeo de la perforadora se recorre de arriba abajo (las muestras se
encienden una a una); no sacude. Ilustrativo: sin cifras de amplificación, periodos, espesores ni profundidades.

Resuelto: {pieza, x, y, rumbo, tamano, k, np, esp, ph, techo [[u, z]…], fase, intensidad, contraste, queda, semilla,
perforadora, z_sondeo}. La geometría es la de scripts/maqueta_tipos/suelocorte.py (L, WV, D, techo_roca)."""
import math

from maqueta_tipos import suelocorte as SC


def _num(v, d):
    try:
        return float(v)
    except (TypeError, ValueError):
        return d


def resolver(e, X, que):
    pid = e.get("pieza")
    pz = X.por_id.get(pid)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (amplificar sacude esa suelocorte)" % (que, pid))
    if pz.get("tipo") not in (None, "suelocorte"):
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; amplificar necesita una suelocorte" % (que, pid, pz.get("tipo")))
    np_ = 0
    for p in getattr(X, "piezas", []) or []:
        if p.get("id") == pid:
            break
        if p.get("tipo") == "suelocorte":
            np_ += 1
    fase = (e.get("fase") or "sacudida").strip().lower()
    if fase not in ("estudio", "sacudida"):
        raise X.m3.Falla("M3D2", "%s: fase = «%s»: va estudio o sacudida" % (que, fase))
    if fase == "sacudida" and pz.get("sacude_desde") is not None:
        X.avisos.append("%s: la suelocorte «%s» ya sacude sola (sacude_desde): quítaselo; la sacudida la pone amplificar" % (que, pid))
    if fase == "estudio" and pz.get("perforadora") is False:
        X.avisos.append("%s: fase estudio sobre «%s» sin perforadora: no hay sondeo que recorrer" % (que, pid))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = _num(pz.get("tamano"), 1.0)
    esp = max(0.2, min(0.8, _num(pz.get("espesor_blando"), 0.5)))
    sem = int(pz.get("semilla", 1) or 1)
    ph = SC.fase(sem)
    techo = []
    u = -SC.L
    while u <= SC.L + 1e-6:
        techo.append([round(u, 2), round(SC.techo_roca(u, esp, ph), 3)])
        u += 2.0
    z_sondeo = max(-SC.D + 4, SC.techo_roca(SC.U_PERF, esp, ph) - 7)
    return {"pieza": pid, "x": float(pz["x"]), "y": float(pz["y"]), "rumbo": float(pz.get("rumbo", 0) or 0),
            "tamano": tam, "k": tam / um, "np": np_, "esp": esp, "ph": ph, "techo": techo, "fase": fase,
            "intensidad": max(0.0, min(1.0, _num(e.get("intensidad"), 0.8))),
            "contraste": max(1.0, min(4.0, _num(e.get("contraste"), 2.5))),
            "queda": e.get("queda", True) is not False, "semilla": int(_num(e.get("semilla"), sem)),
            "perforadora": pz.get("perforadora", True) is not False, "z_sondeo": round(z_sondeo, 3),
            "L": SC.L, "WV": SC.WV, "D": SC.D, "UB": SC.UB, "u_perf": SC.U_PERF}


def _mundo(e, u, v):
    r = math.radians(e["rumbo"])
    ux, uy, k = math.cos(r), math.sin(r), e["k"]
    return (e["x"] + (u * ux - v * uy) * k, e["y"] + (u * uy + v * ux) * k)


def puntos(e, u, G):
    """Dónde pasa: la roca y el blando en la cara del corte (y el sondeo en la fase estudio)."""
    if e.get("fase") == "estudio":
        return [_mundo(e, SC.U_PERF, -SC.WV)]
    return [_mundo(e, -46.0, -SC.WV), _mundo(e, 46.0, -SC.WV), _mundo(e, SC.UB, -SC.WV)]


def origen(e, G):
    if e.get("fase") == "estudio":
        return _mundo(e, SC.U_PERF, -SC.WV)
    return _mundo(e, SC.UB, -SC.WV)
