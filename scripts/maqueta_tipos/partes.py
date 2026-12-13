"""Anotación «partes»: los nombres de las partes de un mecanismo o de un lugar (≤ 5), cada uno junto a su parte y unido a
ella por una línea guía; entran uno a uno, cuando la voz los nombra (`t` de cada parte, o cada `cada_s`). Cada rótulo va
FIJO a su parte (`hacia`): nada se decide en cada cuadro (usuario, 2026-12-12: los rótulos que cambiaban de lado con la
cámara rebotaban)."""
MAXIMO = 5
PALABRAS = 3


def resolver(a, X, que):
    from maqueta_tipos import _movimiento as MV
    de = a["de"]
    if len(de) > MAXIMO:
        raise X.m3.Falla("M3D2", "%s: %d partes y caben %d: nombra las que la voz dice (o reparte en dos anotaciones)" % (que, len(de), MAXIMO))
    for i, it in enumerate(de):
        if len(str(it["texto"]).split()) > PALABRAS:
            raise X.m3.Falla("M3D2", "%s → de[%d]: «%s» pasa de %d palabras: es un nombre, no una frase" % (que, i, it["texto"], PALABRAS))
        if it.get("t") is not None and not (a["t"] - 1e-6 <= float(it["t"]) < a["hasta"]):
            raise X.m3.Falla("M3D2", "%s → de[%d]: su `t` (%.2f) cae fuera de la ventana de la anotación (%.2f → %.2f)" % (que, i, float(it["t"]), a["t"], a["hasta"]))
    return {"de": [dict(en=MV.resolver_ancla(it["en"], X, "%s → de[%d].en" % (que, i))[0], texto=it["texto"], **({"t": float(it["t"])} if it.get("t") is not None else {}),
                        **({"hacia": it["hacia"]} if it.get("hacia") else {}))
                   for i, it in enumerate(de)],
            "cada_s": float(a["cada_s"]), "hacia": a["hacia"], "largo_px": float(a["largo_px"]), "atenua": bool(a["atenua"])}


def anclas(a):
    return [it["en"] for it in a["de"]]


def textos(a, escala=None):
    return [it["texto"] for it in a["de"]]
