"""Evento «marchitar»: la canícula sobre una milpa. Nubes que pasan sin llover, matas de maíz con frijol que van del verde
al amarillo y se doblan, suelo que se seca y se agrieta, gente que recorre los surcos. Ilustrativo: no cuenta matas.

Dónde: sobre una pieza (`pieza`: su centro `x`/`y` o el de su `poligono`, y su `rumbo`) o en un `lugar`. Se llama varias
veces sobre la misma parcela (la misma pieza o el mismo lugar): cada llamada empieza donde quedó la anterior (`de` = el
`a` de la anterior; si no, aviso) y, con `queda`, entre llamadas la parcela se queda quieta en su `a`.
Resuelto: {pieza, x, y (unidades de la escena), rumbo, ancho_m, largo_m, de, a, grietas, nubes_sin_lluvia, gente, matas,
queda, semilla}."""


def _centro(pz):
    if pz.get("x") is not None and pz.get("y") is not None:
        return float(pz["x"]), float(pz["y"])
    pol = pz.get("poligono")
    if isinstance(pol, list) and pol and all(isinstance(q, (list, tuple)) and len(q) >= 2 for q in pol):
        return sum(float(q[0]) for q in pol) / len(pol), sum(float(q[1]) for q in pol) / len(pol)
    return None


def resolver(e, X, que):
    pid = e.get("pieza")
    x = y = None
    rumbo = float(e.get("rumbo", 0) or 0)
    if pid:
        pz = X.por_id.get(pid)
        if not pz:
            raise X.m3.Falla("M3D2", "%s: `pieza` «%s» no está en mundo.piezas" % (que, pid))
        c = _centro(pz)
        if c is None and e.get("lugar") is None:
            raise X.m3.Falla("M3D2", "%s: la pieza «%s» no tiene centro (`x`/`y` ni `poligono`): pasa también `lugar`" % (que, pid))
        if c is not None:
            x, y = c
            if e.get("rumbo") is None and pz.get("rumbo") is not None:
                rumbo = float(pz["rumbo"])
    if x is None:
        if e.get("lugar") is None:
            raise X.m3.Falla("M3D2", "%s: falta dónde: `pieza` (la milpa) o `lugar`" % que)
        l = X.lugar(e["lugar"], que + " → lugar")
        x, y = float(l["x"]), float(l["y"])
    de, a = float(e.get("de", 0)), float(e["a"])
    if a < de:
        X.avisos.append("%s: `a` (%.2f) es menor que `de` (%.2f): la milpa reverdece; marchitar va de verde a seco" % (que, a, de))
    return {"pieza": pid, "x": round(x, 3), "y": round(y, 3), "rumbo": rumbo,
            "ancho_m": float(e.get("ancho_m", 28)), "largo_m": float(e.get("largo_m", 36)),
            "de": de, "a": a, "grietas": float(e.get("grietas", 0.6)),
            "nubes_sin_lluvia": bool(e.get("nubes_sin_lluvia", True)), "gente": int(e.get("gente", 3)),
            "matas": bool(e.get("matas", True)), "queda": bool(e.get("queda", True)), "semilla": int(e.get("semilla", 1))}


def cerrar(lista, X):
    """Las llamadas sobre la misma parcela: cada una empieza donde quedó la anterior y no se pisan."""
    grupos = {}
    for e in lista:
        k = ("p", e["pieza"]) if e.get("pieza") else ("l", round(e["x"], 2), round(e["y"], 2))
        grupos.setdefault(k, []).append(e)
    for evs in grupos.values():
        evs = sorted(evs, key=lambda e: float(e.get("t", 0)))
        for p, q in zip(evs, evs[1:]):
            fin = float(p.get("t", 0)) + float(p.get("dur", 0))
            if float(q.get("t", 0)) < fin - 0.05:
                X.avisos.append("marchitar: la llamada de t = %.2f empieza antes de que termine la de t = %.2f (%.2f s): "
                                "la segunda manda desde que empieza" % (float(q["t"]), float(p["t"]), fin))
            if abs(float(q["de"]) - float(p["a"])) > 0.02:
                X.avisos.append("marchitar: la llamada de t = %.2f empieza en de = %.2f y la anterior quedó en a = %.2f: "
                                "la milpa salta; pon de = %.2f" % (float(q["t"]), float(q["de"]), float(p["a"]), float(p["a"])))
            if not p.get("queda", True):
                X.avisos.append("marchitar: la llamada de t = %.2f va con queda: false; entre llamadas la milpa desaparece"
                                % float(p["t"]))
            for c in ("ancho_m", "largo_m", "rumbo", "semilla", "matas"):
                if p.get(c) != q.get(c):
                    X.avisos.append("marchitar: las llamadas sobre la misma parcela usan `%s` de la primera (%s)" % (c, p.get(c)))
                    break


def centro(e, G):
    return e["x"], e["y"]


def puntos(e, u, G):
    """La parcela: su centro (M3D6)."""
    return [(e["x"], e["y"])]
