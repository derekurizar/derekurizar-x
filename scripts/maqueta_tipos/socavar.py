"""Evento «socavar»: un socavón por fases en corte (grieta, caverna, colapso o todo). Sobre una pieza `socavon` toma su
centro, `rumbo` y `tamano` (y su lugar «crater» o «crater-centro» si lo publica); sin pieza, `lugar`, `rumbo` y `tamano`
sueltos, y el evento dibuja su propio bloque de calle en corte (video/maqueta/eventos/socavar.js).

Resuelto: {pieza, bloque, x, y, rumbo, tamano, fase, polvo, gente_huye, gente, casa_cae, queda, semilla, foco [x, y]}.
Dónde pasa: el centro del socavón. Esquema: las capas, la hondura del colector y el tamaño del cráter son convención del
dibujo; las medidas que se citan van en la capa 2D.
"""

FASES = ("grieta", "caverna", "colapso", "todo")


def resolver(e, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    pid = e.get("pieza")
    pz = X.por_id.get(pid) if pid else None
    if pid and not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (socavar pasa sobre esa pieza socavon)" % (que, pid))
    if pz and pz.get("tipo") not in (None, "socavon"):
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; socavar necesita una pieza socavon o un `lugar`" % (que, pid, pz.get("tipo")))
    fase = str(e.get("fase", ""))
    if fase not in FASES:
        raise X.m3.Falla("M3D2", "%s: `fase` es una de %s" % (que, ", ".join(FASES)))
    if pz:
        x, y = pz.get("x"), pz.get("y")
        if x is None or y is None:
            l = pz.get("lugar")
            if isinstance(l, (list, tuple)) and len(l) >= 2:
                x, y = l[0], l[1]
        lug = pz.get("_lugares") or {}
        c = lug.get("crater") or lug.get("crater-centro") or lug.get("socavon")
        if c and "x" in c and "y" in c:
            x, y = c["x"], c["y"]
        if x is None or y is None:
            raise X.m3.Falla("M3D2", "%s: la pieza «%s» no dice dónde está (x, y)" % (que, pid))
        rumbo, tamano, bloque = float(pz.get("rumbo", 0) or 0), float(pz.get("tamano", 1) or 1), False
        if e.get("lugar") is not None:
            X.avisos.append("%s: con `pieza` manda la pieza; `lugar` no se usa" % que)
    else:
        if e.get("lugar") is None:
            raise X.m3.Falla("M3D2", "%s: socavar va sobre una `pieza` socavon o en un `lugar`" % que)
        l = X.lugar(e["lugar"], que)
        x, y = l["x"], l["y"]
        rumbo, tamano, bloque = float(e.get("rumbo", 0) or 0), float(e.get("tamano", 1) or 1), True
    if e.get("casa_cae") and not bloque:
        X.avisos.append("%s: con `pieza`, casa_cae no se usa: la casa que cae es la de la pieza (`casas_caen: true`)" % que)
    if pz and pz.get("socava_desde") is not None:
        X.avisos.append("%s: la pieza «%s» trae socava_desde; con eventos socavar manda la cadena de fases (quítalo)" % (que, pid))
    return {"pieza": pid, "bloque": bloque, "x": round(float(x), 3), "y": round(float(y), 3), "rumbo": rumbo,
            "tamano": max(0.6, min(2.0, tamano)), "fase": fase, "polvo": bool(e.get("polvo", True)),
            "gente_huye": bool(e.get("gente_huye", True)), "gente": int(e.get("gente", 6) if e.get("gente") is not None else 6),
            "casa_cae": bool(e.get("casa_cae", False)), "queda": bool(e.get("queda", True)),
            "semilla": int(e.get("semilla", 1) or 0), "unidad_m": um,
            "foco": [round(float(x), 2), round(float(y), 2)]}


def puntos(e, u, G):
    """Donde pasa: el centro del socavón."""
    return [tuple(e["foco"])]


def origen(e, G):
    return tuple(e["foco"])
