"""Pieza «flechaprometida»: lo prometido que nunca llegó. Una flecha punteada sale de `desde` hacia un rumbo
(`rumbo_grados`: 0 = este, 90 = norte; o `hacia`, que solo da la dirección y el largo del trayecto) y se traza hasta la
fracción `avance` (< 1: nunca toca el destino). No es una ruta ni lleva km.

Resuelta: {x0, y0, rumbo (radianes), largo (unidades de la escena: el trayecto entero), avance, raya (unidades), grosor,
lev, traza_desde, traza_dur, desvanece_desde, desvanece_dur, periodo_s}. Publica `_lugares`: «origen» y «punta» (donde
se detiene la flecha), también como «<id>.punta»."""
import math


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    a = X.lugar(p["desde"], que + " → desde")
    if p.get("hacia") is not None:
        b = X.lugar(p["hacia"], que + " → hacia")
        dx, dy = b["x"] - a["x"], b["y"] - a["y"]
        largo = math.hypot(dx, dy)
        if largo < 1e-6:
            raise X.m3.Falla("M3D2", "%s: `desde` y `hacia` son el mismo lugar: la flecha necesita un rumbo" % que)
        rumbo = math.atan2(dy, dx)
        if p.get("rumbo_grados") is not None:
            X.avisos.append("%s: con `hacia`, `rumbo_grados` se ignora" % que)
    elif p.get("rumbo_grados") is not None:
        rumbo = math.radians(float(p["rumbo_grados"]))
        largo = float(p.get("largo_km", 150)) * 1000.0 / um
    else:
        raise X.m3.Falla("M3D2", "%s: falta el rumbo: `rumbo_grados` (0 = este, 90 = norte) o `hacia` (un lugar)" % que)
    avance = float(p.get("avance", 0.4))
    if avance >= 0.95:
        raise X.m3.Falla("M3D2", "%s: avance %.2f: la flecha prometida nunca llega (≤ 0.9)" % (que, avance))
    raya_m = float(p.get("raya_m", 0) or 0)
    raya = raya_m / um if raya_m > 0 else largo * avance / 14.0
    tdes = p.get("desvanece_desde")
    t0, td = float(p.get("traza_desde", 0.4)), float(p.get("traza_dur", 2.4))
    tdes = float(tdes) if tdes is not None else 1e6
    if tdes < t0 + td:
        X.avisos.append("%s: se desvanece (%.2f s) antes de terminar de trazarse (%.2f s)" % (que, tdes, t0 + td))
    hx, hy = a["x"] + math.cos(rumbo) * largo * avance, a["y"] + math.sin(rumbo) * largo * avance
    return {"x0": round(a["x"], 4), "y0": round(a["y"], 4), "rumbo": round(rumbo, 6), "largo": round(largo, 4),
            "avance": avance, "raya": round(raya, 4), "grosor": float(p.get("grosor", 3.0)),
            "lev": round(float(p.get("lev_m", 0)) / um, 4), "traza_desde": t0, "traza_dur": td,
            "desvanece_desde": tdes, "desvanece_dur": float(p.get("desvanece_dur", 1.6)),
            "periodo_s": float(p.get("periodo_s", 0.9)),
            "_lugares": {"origen": {"x": a["x"], "y": a["y"], "nombre": a.get("nombre", "origen"), "peso": 1},
                         "punta": {"x": round(hx, 4), "y": round(hy, 4), "nombre": "punta", "peso": 1}}}


def _punta(pz):
    s = pz["largo"] * pz["avance"]
    return pz["x0"] + math.cos(pz["rumbo"]) * s, pz["y0"] + math.sin(pz["rumbo"]) * s


def tramos(pz):
    hx, hy = _punta(pz)
    return [[(pz["x0"], pz["y0"], False), (hx, hy, False)]]


def centro(pz, G):
    hx, hy = _punta(pz)
    return (pz["x0"] + hx) / 2.0, (pz["y0"] + hy) / 2.0
