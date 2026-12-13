"""Anotación «cota»: una línea de medida entre dos anclas (o `alto_m` metros hacia arriba desde una) con el rótulo de lo
que mide. El número del rótulo pasa por el respaldo de las cifras (C3D5 en video3d.py), como el de «medida»."""


def resolver(a, X, que):
    from maqueta_tipos import _movimiento as MV
    if (a.get("a") is None) == (a.get("alto_m") is None):
        raise X.m3.Falla("M3D2", "%s: una cota va hasta otra ancla (`a`) o sube `alto_m` metros: una de las dos, no las dos ni ninguna" % que)
    out = {"de": MV.resolver_ancla(a["de"], X, que + " → de")[0], "rotulo": a["rotulo"]}
    if a.get("a") is not None:
        out["a"] = MV.resolver_ancla(a["a"], X, que + " → a")[0]
    else:
        out["alto_m"] = float(a["alto_m"])
    return out


def anclas(a):
    return [a["de"]] + ([a["a"]] if a.get("a") is not None else [])


def textos(a, escala=None):
    return [a["rotulo"]]
