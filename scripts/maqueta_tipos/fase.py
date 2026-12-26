"""Evento «fase» (m463): el evento genérico que mueve con la voz la FASE de una pieza: escribe
ctx.fase(pieza, nombre, v) con v de `de` a `a` durante `dur` (y, con `sostener`, se queda en `a`).

No dibuja nada: lo dibuja la pieza que lee esa fase. El canal (motor.js, m412) guarda el MÁXIMO del cuadro: entre eventos
`fase` de la misma (pieza, nombre) manda el último que empezó; contra otro tipo de evento que escriba la misma fase gana
el mayor; para BAJAR una fase que la pieza sube sola, la pieza tiene que leerla con «la fase manda».

Resuelto: {pieza, nombre, de, a, sostener, curva} y, con `lugar`, {lugar, x, y}. Para los gates (M3D6, M3D9) pasa en su
`lugar` si lo trae; si no, donde está la pieza (su `centro`, o su x, y)."""
import re


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid) or next((p for p in getattr(X, "piezas", []) or [] if p.get("id") == pid), None)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (fase mueve una fase de esa pieza)" % (que, pid))
    nombre = str(e.get("nombre") or "").strip()
    if not re.match(r"^[a-z][a-z0-9_-]*$", nombre):
        raise X.m3.Falla("M3D2", "%s: `nombre` «%s»: el nombre de la fase tal como lo lee la pieza (minúsculas, sin espacios: "
                                 "desnudar, bajar, abrir…)" % (que, e.get("nombre")))
    de, a = float(e["de"]), float(e["a"])
    if abs(de - a) < 1e-9:
        X.avisos.append("%s: `de` y `a` son iguales (%.2f): la fase «%s» de «%s» queda fija en ese valor" % (que, a, nombre, pid))
    r = {"pieza": pid, "nombre": nombre, "de": de, "a": a, "sostener": bool(e["sostener"]), "curva": e["curva"]}
    if e.get("lugar") is not None:   # dónde se ve esa fase, si no es en el centro de la pieza (una pieza larga: el cauce lejos del libro)
        l = X.lugar(e["lugar"], que + " → lugar")
        r.update(lugar=e["lugar"] if isinstance(e["lugar"], str) else "", x=l["x"], y=l["y"])
    return r


def _donde(e, G):
    if e.get("x") is not None and e.get("y") is not None:   # el evento dijo su `lugar`: M3D6 y M3D9 miden ahí
        return (e["x"], e["y"])
    pz = G["por_id"].get(e["pieza"])
    if not pz:
        return None
    c = G["m3"].reglas(pz.get("tipo"))
    if c and hasattr(c, "centro"):
        return c.centro(pz, G)
    if pz.get("x") is not None and pz.get("y") is not None:
        return (pz["x"], pz["y"])
    return None


def puntos(e, u, G):
    p = _donde(e, G)
    return [p] if p else []


def origen(e, G):
    return _donde(e, G)
