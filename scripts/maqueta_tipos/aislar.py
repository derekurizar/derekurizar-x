"""Evento «aislar»: la sacudida sobre una `aisladorbase`. El suelo, el muro y el cimiento van y vienen rápido; los
aisladores se tuercen de lado (cortante) y el edificio de arriba se mueve lento y entero, como bloque (lo dibuja la
pieza: este evento le escribe su fase «sacudir» con la intensidad pedida). Encima, dos flechas de ida y vuelta en el
acento: una ancha en el corte del suelo y una corta sobre la azotea. Con `comparar`, un GEMELO sin aisladores al lado
(su propio bloque de tierra, zapatas sobre el suelo, los mismos pisos) que sí se mece, piso por piso, con su flecha
ancha arriba. Ilustrativo: sin cifras de reducción, periodos ni amplitudes; el gemelo no es un edificio real.

Resuelto: {pieza, x, y, rumbo, tamano, k, np, pisos, aisladores, semilla, sismo_desde, intensidad, comparar, lado,
flechas}. La geometría es la de scripts/maqueta_tipos/aisladorbase.py."""
import math

from maqueta_tipos import aisladorbase as AB


def _num(v, d):
    try:
        return float(v)
    except (TypeError, ValueError):
        return d


def resolver(e, X, que):
    pid = e.get("pieza")
    pz = X.por_id.get(pid)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (aislar sacude esa aisladorbase)" % (que, pid))
    if pz.get("tipo") not in (None, "aisladorbase"):
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; aislar necesita una aisladorbase" % (que, pid, pz.get("tipo")))
    np_ = 0
    for p in getattr(X, "piezas", []) or []:
        if p.get("id") == pid:
            break
        if p.get("tipo") == "aisladorbase":
            np_ += 1
    if pz.get("sismo_desde") is not None:
        X.avisos.append("%s: la aisladorbase «%s» ya sacude sola (sismo_desde): quítaselo; la sacudida la pone aislar" % (que, pid))
    lado = (e.get("lado") or "derecha").strip().lower()
    if lado not in ("derecha", "izquierda"):
        raise X.m3.Falla("M3D2", "%s: lado = «%s»: va derecha o izquierda" % (que, lado))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = _num(pz.get("tamano"), 1.0)
    return {"pieza": pid, "x": float(pz["x"]), "y": float(pz["y"]), "rumbo": float(pz.get("rumbo", 0) or 0),
            "tamano": tam, "k": tam / um, "np": np_, "pisos": int(pz.get("pisos", 6) or 6),
            "aisladores": int(pz.get("aisladores", 6) or 6), "semilla": int(pz.get("semilla", 1) or 1),
            "sismo_desde": pz.get("sismo_desde"),
            "intensidad": max(0.0, min(1.0, _num(e.get("intensidad"), 0.8))),
            "comparar": e.get("comparar", False) is True, "lado": lado,
            "flechas": e.get("flechas", True) is not False}


def _mundo(e, u, v):
    r = math.radians(e["rumbo"])
    ux, uy, k = math.cos(r), math.sin(r), e["k"]
    return (e["x"] + (u * ux - v * uy) * k, e["y"] + (u * uy + v * ux) * k)


def _gemelo_v(e):
    """El centro del gemelo a lo largo de la fachada (m, con su signo)."""
    wb, _, vh = AB.medidas(e["aisladores"])
    s = 1 if e.get("lado", "derecha") == "derecha" else -1
    return s * (vh + 2.0 + wb / 2 + 6.0)


def puntos(e, u, G):
    """Dónde pasa: los aisladores (la fila del corte), la azotea y, con comparar, el gemelo."""
    p = [_mundo(e, -0.3, 0.0), _mundo(e, -2.0, 0.0)]
    if e.get("comparar"):
        p.append(_mundo(e, -7.0, _gemelo_v(e)))
    return p


def origen(e, G):
    return _mundo(e, -0.3, 0.0)
