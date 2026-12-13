"""Pieza «mapadato»: el mapa de un dato (/relieve). Los 22 departamentos del país (`nivel: departamento`) o los municipios de
UN departamento (`nivel: municipio` + `departamento`; nunca los 340 a la vez: usuario, 2026-11-19), pintados sobre el
relieve en un gradiente por su valor, con su borde. Lo que pasa en el tiempo (pintarse, encenderse, levantarse) lo dicen
los eventos `mapear` de esta pieza.

Geodatos: design/sets3d/<set>/divisiones.json (geoBoundaries, CC BY 3.0 IGO: el pie nombra «geoBoundaries», M3D7).

Resuelta: {nivel, departamento, sentido, inicio, unidades: [{id, nombre, anillos: [[x0, y0, …]], rx, ry, valor, t, puesto,
cambio}], _lugares}. `t` (0–1) es dónde cae en el gradiente: 1 = el peor (con `sentido: mas_es_peor`, el de valor más
alto). `puesto`: 1 = el peor. `cambio` (+1 empeoró · −1 mejoró · 0 igual) solo si viene `antes`.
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
        if antes:
            d = (v - antes[_clave(u["id"])]) / rango
            cambio = 0 if abs(d) < TOL_IGUAL else (1 if (d > 0) == peor_alto else -1)
        rx, ry = X.S.xy(u["rotulo"][0], u["rotulo"][1])
        out.append({"id": _clave(u["id"]), "nombre": u["nombre"], "valor": v, "t": round(t, 4), "puesto": puesto, "cambio": cambio,
                    "rx": round(rx, 2), "ry": round(ry, 2),
                    "anillos": ([[round(c, 2) for q in an for c in q] for an in suaves[iu]] if suaves is not None else
                                [[round(c, 2) for q in an for c in X.S.xy(q[0], q[1])] for an in u["anillos"]])})
    lug = {u["id"]: {"x": u["rx"], "y": u["ry"], "nombre": u["nombre"], "peso": 1} for u in out}
    r = {"nivel": nivel, "departamento": depto or None, "sentido": p["sentido"], "inicio": p["inicio"], "unidades": out,
         "_lugares": lug}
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
