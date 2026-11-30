"""Evento «agrietar»: una fuga de tubería enterrada moja la tierra y abre una grieta que corre entre las casas de una pieza
con casas (pensado para `barrancopuente`; sirve sobre cualquier pieza con casas). Resuelve, en unidades de la escena, el
ORIGEN de la grieta (la fuga) y su RUMBO; el trazo fino (que esquiva las casas) lo arma el módulo sobre lo que la pieza
dibujó, porque depende de dónde quedaron sus casas.

El origen: `lugar` si viene; si no, el lugar «<pieza>.sector-<sector>» (o «<pieza>.sector<sector>», «sector-<sector>»)
que publique la pieza; si no, el centro de la pieza. El rumbo: `rumbo` si viene; si no, el de la pieza + 70°.

- `frente(x)` (la MISMA cuenta en agrietar.js): qué fracción del largo lleva abierta la grieta en la fracción x de `dur`.
Resuelto: {pieza, fx, fy, rumbo, largo, ancho_cm, fuga, marcadas, vacias, salen, queda, muro, semilla, usa}."""
import math


def frente(x):
    """La fracción del largo abierta en la fracción x de dur: arranca tras el goteo (0.15) y llega al final en 0.65."""
    a, b = 0.15, 0.65
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def _intenta(X, ref, que):
    try:
        return X.lugar(ref, que)
    except Exception:
        return None


def _um(X):
    return float(getattr(X.S, "unidad_m", 1.0) or 1.0)


def _centro_pieza(pz):
    if not pz:
        return None
    if isinstance(pz.get("x"), (int, float)) and isinstance(pz.get("y"), (int, float)):
        return float(pz["x"]), float(pz["y"])
    lu = pz.get("lugar")
    if isinstance(lu, (list, tuple)) and len(lu) >= 2 and all(isinstance(v, (int, float)) for v in lu[:2]):
        return float(lu[0]), float(lu[1])
    return None


def resolver(e, X, que):
    um = _um(X)
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if pz is None:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (la grieta corre entre las casas de una pieza)" % (que, pid))
    sector = int(e.get("sector", 3))
    o = None
    if e.get("lugar") is not None:
        o = X.lugar(e["lugar"], que + " → lugar")
    else:
        for ref in ("%s.sector-%d" % (pid, sector), "%s.sector%d" % (pid, sector), "sector-%d" % sector):
            o = _intenta(X, ref, que)
            if o:
                break
        if not o:
            cp = _centro_pieza(pz)
            if cp:
                o = {"x": cp[0], "y": cp[1]}
                X.avisos.append("%s: la pieza «%s» no publica «sector-%d»: la grieta nace en su centro; pasa `lugar`" % (que, pid, sector))
            else:
                o = {"x": 0.0, "y": 0.0}
                X.avisos.append("%s: la pieza «%s» no dice dónde está: la grieta nace en (0, 0); pasa `lugar`" % (que, pid))
    rumbo = float(e["rumbo"]) if e.get("rumbo") is not None else (float(pz.get("rumbo", 0) or 0) + 70.0) % 360
    largo_m = float(e.get("largo_m", 50))
    salen = int(e.get("salen", 3))
    return {"pieza": pid, "fx": round(float(o["x"]), 3), "fy": round(float(o["y"]), 3), "rumbo": round(rumbo, 2),
            "largo": round(largo_m / um, 4), "largo_m": largo_m, "ancho_cm": float(e.get("ancho_cm", 10)),
            "fuga": e.get("fuga", True) is not False, "marcadas": int(e.get("marcadas", 10)),
            "vacias": int(e.get("vacias", 4)), "salen": salen, "queda": e.get("queda", True) is not False,
            "muro": e.get("muro", True) is not False, "semilla": int(e.get("semilla", 1)),
            "usa": ["migrante"] if salen else []}


def _punto(e, f):
    a = math.radians(e["rumbo"])
    return e["fx"] + math.cos(a) * e["largo"] * f, e["fy"] + math.sin(a) * e["largo"] * f


def puntos(e, u, G):
    """La fuga y la punta de la grieta en la fracción u (el eje: el trazo real se aparta poco de él)."""
    p = [(e["fx"], e["fy"])]
    f = frente(u)
    if f > 0.02:
        p.append(_punto(e, f))
    return p


def origen(e, G):
    return e["fx"], e["fy"]
