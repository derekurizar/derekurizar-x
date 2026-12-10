"""Evento «procesion»: un cortejo genérico que avanza sobre una `callealfombra` y la deshace bajo sus pies. Delante, dos
filas de figuras con túnica por las orillas; luego las andas (dos varas sobre los hombros de dos filas de cargadores, la
tarima con su faldón, la peana y una imagen en silueta sin rostro, con sus lámparas) que se mecen; detrás, una cuadrilla
que barre con escobas y la calle que queda gris. Público quieto en las dos banquetas. De noche, las lámparas de las andas
se encienden. Nada es de una procesión real: túnica, andas, número de cargadores e imagen son genéricos.

El recorrido va a lo largo de la alfombra (u, metros desde su inicio) de `desde` a `hacia` (lugares de la pieza o del
mundo, proyectados sobre su eje; por defecto «<pieza>.inicio» → «<pieza>.fin»). La pieza deshace su alfombra desde el
INICIO (fase «deshacer» = u / largo): por eso el cortejo va siempre del inicio hacia el fin (`hacia` más lejos que `desde`).

Resuelto: {pieza, u0, u1, L, W, x, y, rumbo, cargadores, acompanantes, publico, mujeres, con_limpieza, velocidad,
semilla, cx, cy}."""
import math


def _u(pz, l, k):
    a = math.radians(pz.get("rumbo", 0))
    return ((l["x"] - pz["x"]) * math.cos(a) + (l["y"] - pz["y"]) * math.sin(a)) / k


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "callealfombra":
        raise X.m3.Falla("M3D2", "%s: «%s» no es una pieza callealfombra de mundo.piezas (la procesión pisa la alfombra de esa pieza)" % (que, pid))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    L = float(pz.get("largo_m", 32))
    W = float(pz.get("ancho_m", 4))
    d = e.get("desde") if e.get("desde") is not None else pid + ".inicio"
    h = e.get("hacia") if e.get("hacia") is not None else pid + ".fin"
    u0 = max(0.0, min(L, _u(pz, X.lugar(d, que + " → desde"), k)))
    u1 = max(0.0, min(L, _u(pz, X.lugar(h, que + " → hacia"), k)))
    if u1 - u0 < 2.0:
        raise X.m3.Falla("M3D2", "%s: `hacia` tiene que quedar al menos 2 m más allá de `desde` hacia el fin de la alfombra "
                                 "(la alfombra se deshace desde su inicio: desde %.1f m, hacia %.1f m)" % (que, u0, u1))
    if u0 > 0.5:
        X.avisos.append("%s: `desde` está a %.1f m del inicio: la pieza deshace desde su inicio, así que lo de antes de `desde` "
                        "se ve deshecho en cuanto el cortejo entra" % (que, u0))
    if pz.get("limpieza") and e.get("con_limpieza", True):
        X.avisos.append("%s: la callealfombra «%s» ya trae `limpieza`: su cuadrilla barre pegada al frente y queda bajo las andas; "
                        "ponle limpieza: false y deja que barra la de la procesión" % (que, pid))
    vel = e.get("velocidad")
    a = math.radians(pz.get("rumbo", 0))
    um_ = (u0 + u1) / 2
    return {"pieza": pid, "u0": round(u0, 2), "u1": round(u1, 2), "L": L, "W": W,
            "x": pz["x"], "y": pz["y"], "rumbo": float(pz.get("rumbo", 0)), "k": k,
            "cargadores": int(e.get("cargadores", 20)), "acompanantes": int(e.get("acompanantes", 10)),
            "publico": int(e.get("publico", 24)), "mujeres": float(e.get("mujeres", 0.4)),
            "con_limpieza": bool(e.get("con_limpieza", True)),
            "velocidad": float(vel) if vel is not None else None, "semilla": int(e.get("semilla", 1)),
            "cx": round(pz["x"] + um_ * k * math.cos(a), 2), "cy": round(pz["y"] + um_ * k * math.sin(a), 2)}


def _en(e, u):
    a = math.radians(e["rumbo"])
    return e["x"] + u * e["k"] * math.cos(a), e["y"] + u * e["k"] * math.sin(a)


def puntos(e, u, G):
    """Las andas en la fracción u de su recorrido (y el tramo ya barrido detrás)."""
    f = e["u0"] + (e["u1"] - e["u0"]) * max(0.0, min(1.0, u / 0.8))
    return [_en(e, max(0.0, f - 4)), _en(e, f)]


def origen(e, G):
    return _en(e, e["u0"])
