"""Evento «infiltrar»: llueve sobre una pieza `acuiferocorte` y el agua hace dos cosas según dónde cae (`donde`): en el
CERRO entra al suelo (un frente mojado baja por las caras del corte hasta el nivel freático) y en la CIUDAD no entra (el
asfalto y las azoteas se mojan, el agua corre por las cunetas a los tragantes y se va por un colector bajo la calle).
Ilustrativo: no mide recarga, caudal ni tiempo.

La geometría es la de la pieza (scripts/maqueta_tipos/acuiferocorte.py y video/maqueta/piezas/acuiferocorte.js): el módulo
(video/maqueta/eventos/infiltrar.js) rehace sus calles, edificios y nivel con el mismo centro, `rumbo`, `tamano`, `semilla`
e índice entre las acuiferocorte (`np`, que fija su azar).
Resuelto: {pieza, x, y, rumbo, tamano, semilla, np, cerro, pozos, hondos, nivel, nivel_final, baja_desde, baja_s,
lluvia, donde, queda, e_semilla, cerro_xy, ciudad_xy, tragante_xy}."""
import math

from maqueta_tipos import acuiferocorte as AC

COPIA = ("x", "y", "rumbo", "tamano", "semilla", "cerro", "pozos", "hondos", "nivel", "nivel_final", "baja_desde", "baja_s")


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "acuiferocorte":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una acuiferocorte (la lluvia cae sobre su cerro y su ciudad)" % que)
    np_ = 0
    for p in X.piezas:
        if p.get("id") == pid:
            break
        if p.get("tipo") == "acuiferocorte":
            np_ += 1
    donde = e.get("donde", "ambos")
    cerro = bool(pz.get("cerro", True))
    if donde == "cerro" and not cerro:
        raise X.m3.Falla("M3D2", "%s: donde = cerro, pero la acuiferocorte «%s» va con cerro: false (no hay por dónde entre)" % (que, pid))
    if donde == "ambos" and not cerro:
        X.avisos.append("%s: la acuiferocorte «%s» no tiene cerro: solo llueve sobre la ciudad" % (que, pid))
        donde = "ciudad"
    if float(pz.get("lluvia", 0) or 0) > 0:
        X.avisos.append("%s: la acuiferocorte «%s» ya trae su propia lluvia (lluvia %.2f, siempre): ponle lluvia: 0 para que "
                        "llueva solo cuando lo dice la voz" % (que, pid, float(pz.get("lluvia", 0))))
    out = {"pieza": pid, "np": np_}
    out.update({k: pz.get(k) for k in COPIA})
    out["cerro"] = cerro
    out.update({"lluvia": float(e.get("lluvia", 0.8)), "donde": donde, "queda": bool(e.get("queda", True)),
                "e_semilla": int(e.get("semilla", 1))})
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = float(pz.get("tamano", 1) or 1) / um
    a = math.radians(float(pz.get("rumbo", 0) or 0))
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [round(pz["x"] + (u * ux - v * uy) * k, 2), round(pz["y"] + (u * uy + v * ux) * k, 2)]

    uc = AC.ucit(cerro)
    out["cerro_xy"] = mundo((AC.UCIT + AC.L) / 2, -AC.WV) if cerro else None
    out["ciudad_xy"] = mundo((-AC.L + uc) / 2, -AC.WV)
    cu = AC.calles_u(cerro)
    out["tragante_xy"] = mundo(cu[len(cu) // 2] + 4.7 if cu else 0.0, -AC.WV)
    return out


def puntos(e, u, G):
    """Donde cae y lo que hace: el frente del cerro y la ciudad con su tragante (M3D6)."""
    p = []
    if e["donde"] in ("cerro", "ambos") and e.get("cerro_xy"):
        p.append(tuple(e["cerro_xy"]))
    if e["donde"] in ("ciudad", "ambos"):
        p += [tuple(e["ciudad_xy"]), tuple(e["tragante_xy"])]
    return p


def origen(e, G):
    if e["donde"] == "ciudad" or not e.get("cerro_xy"):
        return tuple(e["ciudad_xy"])
    return tuple(e["cerro_xy"])
