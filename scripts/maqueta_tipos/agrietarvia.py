"""Evento «agrietarvia»: en un TRAMO de una pieza `carretera` el asfalto se raja. Fisuras oscuras nacen en un punto (el
centro del tramo) y corren de borde a borde por los carriles elegidos; luego nacen las demás del tramo, hacia afuera, cada
una con ramales cortos de largo variado. Sin hundimiento ni grada (salvo `grada: true`, ilustrativo). No afirma una
causa, una orientación ni un ancho: el trazo es genérico y el ancho, exagerado para que se lea.

El TRAMO (unidades de la escena, sobre el eje de la carretera): su centro en la fracción `en` del eje; su largo,
`largo_m`. Los CARRILES: «todos» o una lista de números (los de la carretera: 1…N/2 a la derecha del eje, en su
sentido; los demás a la izquierda). Se dibujan en bandas laterales contiguas (una por calzada si hay mediana): las
fisuras cruzan cada banda de borde a borde y no pisan la mediana.

Resuelto: {pieza, s0, s1, sc, eje (los vértices del eje que cubren el tramo), cs (s de cada vértice), bandas: [[o0, o1]]
(metros a la izquierda del eje), fisuras, grada, semilla, cx, cy, largo_m}."""
import math


def _num(v, d=None):
    try:
        return float(v)
    except (TypeError, ValueError):
        return d


def _bandas(n, w, med, sel):
    """Los carriles elegidos → bandas laterales [o0, o1] (metros a la izquierda del eje), unidas si se tocan."""
    iv = []
    for k in sel:
        if k <= n // 2:
            iv.append((-(med / 2 + k * w), -(med / 2 + (k - 1) * w)))
        else:
            j = k - n // 2
            iv.append((med / 2 + (j - 1) * w, med / 2 + j * w))
    iv.sort()
    out = []
    for a, b in iv:
        if out and a <= out[-1][1] + 1e-6:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return [[round(a, 3), round(b, 3)] for a, b in out]


def resolver(e, X, que):
    pid = e.get("pieza")
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "carretera":
        raise X.m3.Falla("M3D2", "%s: «%s» no es una pieza carretera de mundo.piezas (agrietarvia raja el asfalto de esa vía)" % (que, pid))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    eje = pz["eje"]
    n = int(pz.get("carriles") or 2)
    w = float(pz.get("ancho_carril") or 3.5)
    med = float(pz.get("mediana") or 0.0)
    cs = [0.0]
    for a, b in zip(eje, eje[1:]):
        cs.append(cs[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    L = cs[-1]
    en = max(0.0, min(1.0, _num(e.get("en"), 0.5)))
    largo_m = max(5.0, min(80.0, _num(e.get("largo_m"), 25.0)))
    largo = min(largo_m * k, max(1.0, L - 2.0))
    sc = max(largo / 2 + 1.0 * k, min(L - largo / 2 - 1.0 * k, en * L))
    s0, s1 = sc - largo / 2, sc + largo / 2
    car = e.get("carriles", "todos")
    if car in (None, "todos"):
        sel = list(range(1, n + 1))
    else:
        sel = car if isinstance(car, list) else [car]
        try:
            sel = sorted({int(c) for c in sel})
        except (TypeError, ValueError):
            raise X.m3.Falla("M3D2", "%s: `carriles` es «todos» o una lista de números de carril (1…%d)" % (que, n))
        malos = [c for c in sel if not 1 <= c <= n]
        if malos:
            raise X.m3.Falla("M3D2", "%s: los carriles %s no existen (la carretera «%s» tiene %d)" % (que, malos, pid, n))
    bandas = _bandas(n, w, med, sel)
    # los vértices del eje que cubren el tramo, con margen
    i0 = max(0, next((i for i, s in enumerate(cs) if s >= s0 - 6 * k), 0) - 1)
    i1 = min(len(eje), next((i for i, s in enumerate(cs) if s > s1 + 6 * k), len(eje) - 1) + 2)
    cx, cy = _en({"eje": eje, "cs": cs, "cx": eje[0][0], "cy": eje[0][1]}, sc)
    return {"pieza": pid, "s0": round(s0, 3), "s1": round(s1, 3), "sc": round(sc, 3),
            "eje": [[float(p[0]), float(p[1])] for p in eje[i0:i1]], "cs": [round(s, 3) for s in cs[i0:i1]],
            "bandas": bandas, "fisuras": int(max(1, min(8, _num(e.get("fisuras"), 4)))),
            "grada": bool(e.get("grada", False)), "semilla": int(_num(e.get("semilla"), 1)),
            "cx": round(cx, 3), "cy": round(cy, 3), "largo_m": largo_m, "k": k}


def _en(e, s):
    cs, eje = e["cs"], e["eje"]
    for i in range(len(cs) - 1):
        if cs[i] <= s <= cs[i + 1]:
            u = (s - cs[i]) / ((cs[i + 1] - cs[i]) or 1)
            return eje[i][0] + (eje[i + 1][0] - eje[i][0]) * u, eje[i][1] + (eje[i + 1][1] - eje[i][1]) * u
    return e["cx"], e["cy"]


def puntos(e, u, G):
    """El punto donde nace (el centro del tramo) y, luego, los dos extremos del tramo agrietado."""
    if u < 0.25:
        return [(e["cx"], e["cy"])]
    return [_en(e, e["s0"]), (e["cx"], e["cy"]), _en(e, e["s1"])]


def origen(e, G):
    return e["cx"], e["cy"]
