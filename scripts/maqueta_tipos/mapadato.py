"""Pieza «mapadato»: el mapa de un dato (/relieve). Los 22 departamentos del país (`nivel: departamento`) o los municipios de
UN departamento (`nivel: municipio` + `departamento`; nunca los 340 a la vez: usuario, 2026-11-19), pintados sobre el
relieve en un gradiente por su valor, con su borde. Lo que pasa en el tiempo (pintarse, encenderse, levantarse) lo dicen
los eventos `mapear` de esta pieza.

Geodatos: design/sets3d/<set>/divisiones.json (geoBoundaries, CC BY 3.0 IGO: el pie nombra «geoBoundaries», M3D7).

Resuelta: {nivel, departamento, sentido, inicio, unidades: [{id, nombre, anillos: [[x0, y0, …]], rx, ry, valor, t, puesto,
cambio}], _lugares}. `t` (0–1) es dónde cae en el gradiente: 1 = el peor (con `sentido: mas_es_peor`, el de valor más
alto). `puesto`: 1 = el peor. `cambio` (+1 empeoró · −1 mejoró · 0 igual) solo si viene `antes`, y con él `ta` (dónde cae el valor de antes en la
misma rampa) y `dir` (+1 subió · −1 bajó · 0 igual).
Publica cada unidad como lugar «<pieza>.<id>» (y «<id>»: gt13, gt13-soloma) en su punto de rótulo: las marcas, las
etiquetas y la cámara la nombran así."""
import os

from maqueta_tipos import _arcos as AR
from maqueta_tipos import _mundo as MU

_CAPA = {}
_ARCOS = {}
TOL_IGUAL = 0.02    # un cambio de menos del 2 % del rango cuenta como «igual»
# oficio 5 (usuario, 2026-12-13: «se ve que tiene mucho ruido»): los límites se suavizan por ARCO compartido (_arcos.py) y
# cada frontera se dibuja una vez. Tolerancia en km: lo que se quita es el zigzag del límite, no la forma
OFICIO_ARCOS = 5
# oficio 6 (usuario, 2026-12-16): la unidad que se levanta o se enciende por nombre antes de que el mapa se pinte toma su
# color del dato (`marca_pinta` en la pieza resuelta; mapadato.js y `tono` lo leen). Con oficio ≤ 5, se queda en gris
OFICIO_MARCA = 6
EPS_KM = {"departamento": 0.45, "municipio": 0.22}


def _suaves(X, U, nivel, depto):
    """→ (anillos proyectados y suavizados por unidad, arcos) con cache por capa, set, nivel y departamento."""
    k = (next(iter(_CAPA), None), getattr(X.S, "id", ""), nivel, depto)
    if k not in _ARCOS:
        _ARCOS.clear()
        un = [[[X.S.xy(q[0], q[1]) for q in an] for an in u["anillos"]] for u in U]
        # el mismo punto en lon/lat da el mismo (x, y): la topología se conserva al proyectar
        _ARCOS[k] = AR.arcos(un, EPS_KM[nivel])
    return _ARCOS[k]


def capa(X, que):
    ruta = os.path.join(getattr(X.S, "dir", ""), "divisiones.json")
    if not os.path.isfile(ruta):
        raise X.m3.Falla("M3D2", "%s: el set «%s» no trae la capa de divisiones (python3 scripts/build_set3d.py %s --capa divisiones)" % (que, X.S.id, X.S.id))
    k = (ruta, os.path.getmtime(ruta))
    if k not in _CAPA:
        _CAPA.clear()
        _CAPA[k] = X.m3.cargar_json(ruta)
    return _CAPA[k]


def unidades_de(D, nivel, depto):
    """Las unidades que dibuja la pieza: los 22, o los municipios de `depto`."""
    if nivel == "departamento":
        return D["departamentos"]
    return [m for m in D["municipios"] if m["depto"] == depto]


def _clave(k):
    return str(k).strip().lower()


def resolver(p, X, que):
    D = capa(X, que)
    nivel = p["nivel"]
    depto = str(p.get("departamento") or "").upper()
    if nivel == "municipio":
        if depto not in {d["id"] for d in D["departamentos"]}:
            raise X.m3.Falla("M3D2", "%s: con `nivel: municipio` va `departamento` (GT01–GT22): el mapa entra a UN departamento, nunca a los 340 municipios" % que)
    elif depto:
        X.avisos.append("%s: `departamento` solo vale con `nivel: municipio`; se ignora" % que)
    U = unidades_de(D, nivel, depto)
    ids = {_clave(u["id"]): u for u in U}
    valores = {_clave(k): float(v) for k, v in (p.get("valores") or {}).items()}
    antes = {_clave(k): float(v) for k, v in (p.get("antes") or {}).items()}
    faltan = [u["id"] for u in U if _clave(u["id"]) not in valores]
    sobran = [k for k in valores if k not in ids]
    if faltan:
        raise X.m3.Falla("M3D2", "%s: `valores` no trae %d de %d unidades (%s%s): el mapa pinta todas o ninguna" % (
            que, len(faltan), len(U), ", ".join(faltan[:8]), "…" if len(faltan) > 8 else ""))
    if sobran:
        raise X.m3.Falla("M3D2", "%s: `valores` trae claves que no son unidades de este mapa: %s (ids: %s)" % (
            que, ", ".join(sobran[:6]), "GT01–GT22" if nivel == "departamento" else "%s-<municipio>, p. ej. %s" % (depto, U[0]["id"])))
    if antes and set(antes) != set(valores):
        raise X.m3.Falla("M3D2", "%s: `antes` trae otras unidades que `valores` (van las mismas)" % que)
    suaves = arcos = None
    if getattr(X, "oficio", 1) >= OFICIO_ARCOS:
        suaves, arcos = _suaves(X, U, nivel, depto)
    vs = list(valores.values())
    lo, hi = min(vs), max(vs)
    rango = (hi - lo) or 1.0
    peor_alto = p["sentido"] == "mas_es_peor"
    out = []
    for iu, u in enumerate(U):
        v = valores[_clave(u["id"])]
        t = (v - lo) / rango
        if not peor_alto:
            t = 1.0 - t
        puesto = 1 + sum(1 for w in vs if (w > v if peor_alto else w < v))
        cambio = None
        extra = {}
        if antes:
            va = antes[_clave(u["id"])]
            d = (v - va) / rango
            cambio = 0 if abs(d) < TOL_IGUAL else (1 if (d > 0) == peor_alto else -1)
            # `accion: cambio` (2026-12-15): el mapa va de `antes` a `valores` por la MISMA rampa del acento. `ta` = dónde cae el
            # valor de antes en esa rampa (la misma escala que `t`, sin recortar: el motor lo acota); `dir` = hacia dónde se
            # movió el valor crudo (+1 subió · −1 bajó · 0 igual), sin la tolerancia de `cambio`: lo que se movió, late
            ta = (va - lo) / rango
            extra = {"ta": round(ta if peor_alto else 1.0 - ta, 4), "dir": (v > va) - (v < va)}
        rx, ry = X.S.xy(u["rotulo"][0], u["rotulo"][1])
        out.append({"id": _clave(u["id"]), "nombre": u["nombre"], "valor": v, "t": round(t, 4), "puesto": puesto, "cambio": cambio,
                    **extra, "rx": round(rx, 2), "ry": round(ry, 2),
                    "anillos": ([[round(c, 2) for q in an for c in q] for an in suaves[iu]] if suaves is not None else
                                [[round(c, 2) for q in an for c in X.S.xy(q[0], q[1])] for an in u["anillos"]])})
    lug = {u["id"]: {"x": u["rx"], "y": u["ry"], "nombre": u["nombre"], "peso": 1} for u in out}
    r = {"nivel": nivel, "departamento": depto or None, "sentido": p["sentido"], "inicio": p["inicio"], "unidades": out,
         "_lugares": lug}
    if getattr(X, "oficio", 1) >= OFICIO_MARCA:
        r["marca_pinta"] = True
    if arcos is not None:
        # cada frontera una vez: sus puntos y las unidades a sus lados (índices en `unidades`; uno solo = borde del mapa)
        # (un tramo que los dos vecinos trazan con vértices distintos llega dos veces: se dibuja uno, _arcos.py)
        r["arcos"] = [{"pts": [round(c, 2) for q in a["pts"] for c in q] + ([round(c, 2) for c in a["pts"][0]] if a["cerrado"] else []),
                       "lados": a["lados"]} for a in arcos if a.get("dibujar", True)]
    return r


def unidad(pz, uid):
    uid = _clave(uid)
    return next((u for u in pz["unidades"] if u["id"] == uid), None)


def tramos(pz):
    out = []
    for u in pz["unidades"]:
        for an in u["anillos"]:
            pts = MU.pares(an)
            out.append([(x, y, False) for x, y in pts + pts[:1]])
    return out


def centro(pz, G):
    xs = [u["rx"] for u in pz["unidades"]]
    ys = [u["ry"] for u in pz["unidades"]]
    return (sum(xs) / len(xs), sum(ys) / len(ys))


# ---------- el tono del relleno, medible (C3D10 a escala país; 2026-12-15) ----------
# maqueta_contraste mide el suelo del estilo bajo el texto del cierre, no el relleno que pinta `mapear`: con un depto
# encendido o levantado bajo el velo, el aviso C3D10 no cambiaba con nada del guion. `tono(pz, eventos, t, colores, x, y)`
# da el color (lineal) que esta pieza pone en (x, y) en el segundo t —el gradiente del oficio 5 en OKLab, el mismo de
# mapadato.js (gradiente5, SEP_FONDO), con su estado final por evento (sin el frente ni el relieve)— o None si (x, y)
# no cae en ninguna unidad. Quien mide lo llama con los colores del estilo: {fondo, acento, secundario} en RGB lineal.
SEP_FONDO = 0.15


def _ok_de(c):
    r, g, b = c
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    L, M, S = (max(v, 0.0) ** (1 / 3.0) for v in (l, m, s))
    return [0.2104542553 * L + 0.793617785 * M - 0.0040720468 * S, 1.9779984951 * L - 2.428592205 * M + 0.4505937099 * S,
            0.0259040371 * L + 0.7827717662 * M - 0.808675766 * S]


def _ok_a(o):
    L = o[0] + 0.3963377774 * o[1] + 0.2158037573 * o[2]
    M = o[0] - 0.1055613458 * o[1] - 0.0638541728 * o[2]
    S = o[0] - 0.0894841775 * o[1] - 1.291485548 * o[2]
    l, m, s = L ** 3, M ** 3, S ** 3
    f = lambda v: max(0.0, min(1.0, v))
    return (f(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), f(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
            f(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s))


def gradiente5(fondo, acento):
    """El gradiente del oficio 5 (espejo de mapadato.js): → (en(t) → color lineal, oscuro)."""
    F, A = _ok_de(fondo), _ok_de(acento)
    oscuro = F[0] < 0.6
    if oscuro:
        Lb = max(F[0] + SEP_FONDO, min(A[0] - 0.22, F[0] + 0.24))
    else:
        Lb = min(F[0] - SEP_FONDO, max(A[0] + 0.22, F[0] - 0.24))
    bajo = [Lb, A[1] * 0.3, A[2] * 0.3]
    alto = [max(A[0] + 0.03, Lb + 0.12) if oscuro else min(A[0], Lb - 0.12), A[1], A[2]]

    def en(t):
        t = max(0.0, min(1.0, t))
        return _ok_a([b + (a - b) * t for b, a in zip(bajo, alto)])
    return en, oscuro


def _dentro(an, x, y):
    pts = MU.pares(an)
    d = False
    for i in range(len(pts)):
        (x0, y0), (x1, y1) = pts[i], pts[i - 1]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / ((y1 - y0) or 1e-12) + x0:
            d = not d
    return d


def tono(pz, eventos, t, colores, x, y):
    """→ (color lineal, «el relleno de <nombre>») de la unidad bajo (x, y) en t, o None (ver arriba)."""
    U = pz.get("unidades") or []
    hit = next((i for i, u in enumerate(U) if any(_dentro(an, x, y) for an in u["anillos"])), None)
    if hit is None:
        return None
    fondo, acento, crema = colores["fondo"], colores["acento"], colores.get("secundario", colores["fondo"])
    en, oscuro = gradiente5(fondo, acento)
    neutro = tuple(f + (c - f) * 0.2 for f, c in zip(fondo, crema))
    u = U[hit]
    col = en(u["t"]) if pz.get("inicio") == "pintado" else neutro
    pint = pz.get("inicio") == "pintado"
    lit, foco, lift = 1.0, 0.0, 0.0
    ids_todos = [v["id"] for v in U]
    for e in sorted((e for e in eventos or [] if e.get("tipo") == "mapear" and e.get("pieza") == pz.get("id")), key=lambda e: e.get("t", 0)):
        if t < e.get("t", 0):
            break
        k = max(0.0, min(1.0, (t - e["t"]) / max(0.05, float(e.get("dur") or 1))))
        ids = e.get("unidades") or ids_todos
        a = e.get("accion")
        if a in ("pintar", "cambio", "neutro") and u["id"] in ids and k > 0:
            if k >= 1 or a != "cambio":
                col = neutro if a == "neutro" else en(u["t"])
            else:
                col = en(u.get("ta", u["t"]))
            pint = a != "neutro"
            continue
        if (pz.get("marca_pinta") and not pint and k > 0 and u["id"] in ids
                and (a == "levantar" or (a == "encender" and e.get("unidades")))):
            col, pint = en(u["t"]), True   # oficio 6: lo marcado antes de pintar ya va a color (mapadato.js)
        if a == "levantar" and u["id"] in ids:
            lift += (float(e.get("km") or 8) - lift) * k
        elif a == "bajar" and u["id"] in ids:
            lift *= 1 - k
        elif a in ("encender", "apagar", "restaurar"):
            on = True if a == "restaurar" else (u["id"] in ids if a == "encender" else u["id"] not in ids)
            lit += ((1.0 if on else 0.0) - lit) * k
            foco += ((1.0 if a == "encender" and on else 0.0) - foco) * k
    if lit < 0.999:
        # atenuada (espejo aproximado de C.atenuar): hacia el piso, sin color
        o, Ff = _ok_de(col), _ok_de(fondo)
        kk = 1 - lit
        piso = Ff[0] + (0.14 if oscuro else -0.1)
        col = _ok_a([o[0] + (piso - o[0]) * 0.7 * kk, o[1] * (1 - 0.55 * kk), o[2] * (1 - 0.55 * kk)])
    luz = max(foco * lit, min(1.0, lift / 4))
    br = 1 + luz * (0.34 if oscuro else 0.08)
    return tuple(min(1.0, c * br) for c in col), "el relleno de %s" % u.get("nombre", u["id"])
