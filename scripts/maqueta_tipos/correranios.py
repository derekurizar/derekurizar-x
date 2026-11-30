"""Evento «correranios»: sobre una pieza coberturaceldas, el año corre de `de` a `a` durante `dur`; cada año que llega
apaga las celdas que perdieron cobertura ese año (lo dibuja la pieza) y un contador de año, en la capa 2D, lo dice.
Varios eventos sobre la misma pieza siguen donde quedó el anterior (el siguiente empieza en un año mayor).

Resuelto: {pieza, de, a, contador, pos, rotulo, queda, cifra_por_anio}. Los años mostrados (de..a) son cifras en
pantalla: `cifra_por_anio` es el prefijo del id verificado de cada uno («anio-» → anio-2001, anio-2002…; C3D5)."""


def resolver(e, X, que):
    pz = X.por_id.get(e["pieza"])
    if not pz or pz.get("tipo") != "coberturaceldas":
        raise X.m3.Falla("M3D2", "%s: `pieza` «%s» no es una pieza coberturaceldas de esta maqueta" % (que, e["pieza"]))
    de, a = int(e["de"]), int(e["a"])
    if a < de:
        raise X.m3.Falla("M3D2", "%s: el año corre hacia adelante (`a` %d ≥ `de` %d)" % (que, a, de))
    base = int(pz.get("anio_base", 2000))
    if de <= base:
        raise X.m3.Falla("M3D2", "%s: `de` (%d) va después del año base de «%s» (%d): ese año no tiene pérdida" % (que, de, e["pieza"], base))
    anios = pz.get("anios") or []
    if anios and a > max(anios) + 1:
        X.avisos.append("%s: «%s» no trae pérdidas después de %d; el contador llega a %d sin que se apague nada" % (que, e["pieza"], max(anios), a))
    return {"pieza": e["pieza"], "de": de, "a": a, "contador": e.get("contador", True) is not False,
            "pos": e.get("pos", "arriba"), "rotulo": e.get("rotulo") or "", "queda": e.get("queda", True) is not False,
            "cifra_por_anio": e.get("cifra_por_anio") or ""}


def cerrar(lista, X):
    """Los eventos de una misma pieza, en orden de t, no vuelven atrás en el año ni se pisan."""
    por = {}
    for e in sorted(lista, key=lambda e: e["t"]):
        por.setdefault(e["pieza"], []).append(e)
    for pid, evs in por.items():
        for p, q in zip(evs, evs[1:]):
            if q["de"] < p["a"]:
                raise X.m3.Falla("M3D2", "correranios sobre «%s»: el de t = %.2f empieza en %d, antes de %d, donde quedó el de t = %.2f"
                                 % (pid, q["t"], q["de"], p["a"], p["t"]))
            if q["t"] < p["t"] + p["dur"] - 1e-6:
                raise X.m3.Falla("M3D2", "correranios sobre «%s»: el de t = %.2f empieza antes de que termine el de t = %.2f (%.2f)"
                                 % (pid, q["t"], p["t"], p["t"] + p["dur"]))


def _celdas(e, G):
    pz = G["por_id"].get(e["pieza"]) or {}
    anios = pz.get("anios") or []
    ks = {k for k, a in enumerate(anios) if e["de"] <= a <= e["a"]}
    cs = [(c[0], c[1]) for c in pz.get("celdas") or [] if any(k in ks for k, _ in c[3])]
    if not cs:
        cs = [(c[0], c[1]) for c in pz.get("celdas") or []]
    paso = max(1, len(cs) // 60)
    return cs[::paso]


def puntos(e, u, G):
    """Las celdas que se apagan en el tramo de años (o todas): ≥ la mitad en cámara (M3D6)."""
    return _celdas(e, G)


def origen(e, G):
    cs = _celdas(e, G)
    if not cs:
        return None
    return sum(c[0] for c in cs) / len(cs), sum(c[1] for c in cs) / len(cs)


def textos(e):
    """m354: lo que el contador pone en la capa 2D (el rótulo y el último año); nada si no lleva contador."""
    if e.get("contador") is False:
        return []
    return [x for x in (e.get("rotulo"), str(e.get("a", ""))) if x]


def tarjeta(e):
    """m354: los eventos de una misma pieza comparten UN contador (correranios.js): una sola tarjeta para M3D4."""
    return e["pieza"]


def caja(e, Z):
    """m354: la tarjeta del contador en px (x0, y0, x1, y1), con las medidas de correranios.js: letra = 0.62 × cifra_px,
    padding 14/22/12, alineada a la derecha en Z["der"]; arriba (bajo el titular) o abajo (sobre la banda). M3D4 la cuenta
    como una tarjeta: no pisa las marcas."""
    if e.get("contador") is False:
        return None
    fs = round(Z.get("cifra_px", 150) * 0.62)
    rot = e.get("rotulo") or ""
    ancho = max(0.58 * fs * len(str(e.get("a", "2000"))), 15.0 * len(rot)) + 44   # el rótulo: capa.css .anot-reloj small (20 px mono, .12em)
    alto = fs * 1.0 + 26 + (28 if rot else 0)   # medido en el video de la biosfera (9:16: 494–666 px)
    der = Z.get("der", 876)
    y0 = (Z.get("fin_marcas", 1282) - alto - 10) if e.get("pos") == "abajo" else Z.get("tit_y", 256) + Z.get("tit_px", 84) * 2 + 70
    return der - ancho, y0, der, y0 + alto
