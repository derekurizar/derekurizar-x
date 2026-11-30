"""Evento «tunelmapa»: un conducto SUBTERRÁNEO esquemático entre dos lugares del relieve (un túnel de aducción, una
conducción de agua bajo un cerro). Una recta punteada y tenue de `desde` a `hacia` que se traza con la voz y, ya trazada,
lleva un pulso de agua que la recorre en el sentido del flujo. Solo une los extremos: NO afirma el trazado real (por eso
es recta y a rayas) ni lleva km en el 3D.

Resuelto: {x0, y0, x1, y1, largo (unidades de la escena), raya (unidades), pulso, pulsos, periodo_s, traza (fracción de
`dur` que tarda en trazarse), queda, ancho_px, lev (unidades sobre el suelo)}."""
import math


def resolver(e, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    a = X.lugar(e["desde"], que + " → desde")
    b = X.lugar(e["hacia"], que + " → hacia")
    largo = math.hypot(b["x"] - a["x"], b["y"] - a["y"])
    if largo < 1e-6:
        raise X.m3.Falla("M3D2", "%s: `desde` y `hacia` son el mismo lugar: el conducto necesita dos extremos" % que)
    raya_m = float(e.get("raya_m", 0) or 0)
    raya = raya_m / um if raya_m > 0 else largo / 18.0
    if raya > largo / 3.0:
        X.avisos.append("%s: raya_m %.0f deja menos de tres rayas en el conducto: no se lee punteado" % (que, raya_m))
    traza = float(e.get("traza", 0.4))
    dur = float(e.get("dur", 4.0))
    per = e.get("periodo_s")
    per = float(per) if per is not None else max(1.2, min(3.0, 0.45 * dur))
    return {"x0": round(a["x"], 4), "y0": round(a["y"], 4), "x1": round(b["x"], 4), "y1": round(b["y"], 4),
            "largo": round(largo, 4), "raya": round(raya, 4), "pulso": e.get("pulso", True) is not False,
            "pulsos": int(e.get("pulsos", 1)), "periodo_s": per, "traza": traza,
            "queda": e.get("queda", True) is not False, "ancho_px": float(e.get("ancho_px", 2.2)),
            "lev": round(float(e.get("lev_m", 0)) / um, 4)}


def puntos(e, u, G):
    """Los dos extremos: el conducto se lee si se ve de dónde sale y adónde llega."""
    return [(e["x0"], e["y0"]), (e["x1"], e["y1"])]


def origen(e, G):
    return e["x0"], e["y0"]
