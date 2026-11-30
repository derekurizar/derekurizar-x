"""Pieza «carretera»: una vía de N carriles con su línea central y sus rayas, en metros. En un esquema, la de su receta
(`camino`: «eje», el de la receta carretera) o cualquier camino con nombre de la receta; en una ciudad, una arteria con
nombre del set (calles.json → arterias: «roosevelt», «bolivar»…).

Publica sus CAMINOS (ctx.caminos, para que otras piezas los sigan): «<id>» (el eje) y «<id>.carril-k», k = 1…N: los
carriles 1…N/2 van en el sentido del eje, a su derecha; los demás en sentido contrario, y sus puntos ya van en el sentido
de la marcha. Con `carril_exclusivo` publica también «<id>.exclusivo-1» (el exclusivo en el sentido del eje) y
«<id>.exclusivo-2» (el del sentido contrario; con un carril k, solo -1): el camino del actor bus. Resuelta: {eje: [[x, y], …],
carriles, ancho_carril, mediana, bordillo, flechas, flechas_m, flechas_cada_m, exclusivo: [k…], tono_exclusivo,
libre: [[x, y, r], …]}.

m503 · PUENTES: donde la arteria pasa por un puente tendido del set (un tramo `puente` de la capa calles que cruza un
barranco: maqueta_tipos/_tablero.py), la vía va por su TABLERO y no por el fondo. Resuelta, además: `puentes` (los planos
por los que pasa el eje) y `usa: ["calles"]` (el oficio del tablero, MAQ.TABLERO, vive en calles.js). Sus caminos llevan
entonces la altura por punto ([x, y, s, 0, z], m372): un `actor`, un `flujo` o un `trazo` sobre ellos cruzan por el tablero.
Publica en `_lugares` los lugares del mundo que caen sobre el tablero, con su `lev`."""
import math

from maqueta_tipos import _mundo as MU
from maqueta_tipos import _tablero as TB
from maqueta_tipos.esquema import cadena, desplazar


def resolver(p, X, que):
    S, nombre = X.S, p["camino"]
    rec = getattr(S, "carretera", None)
    if S.escala == "esquema":
        if nombre == "eje" and rec:
            eje = rec["eje"]
        elif nombre in S.caminos:
            eje = [[q[0], q[1]] for q in S.caminos[nombre]]
        else:
            raise X.m3.Falla("M3D2", "%s: «%s» no es un camino de la receta %s (hay: %s)" % (que, nombre, S.receta, ", ".join(sorted(S.caminos)) or "ninguno"))
        n = p.get("carriles") or (rec["carriles"] if rec and nombre == "eje" else 2)
        med = p["mediana_m"] if p.get("mediana_m") is not None else (rec["mediana"] if rec and nombre == "eje" else 0.0)
    else:
        art = MU.capa(X, "calles", que).get("arterias") or {}
        if nombre not in art:
            raise X.m3.Falla("M3D2", "%s: «%s» no es una arteria con nombre del set %s (hay: %s)" % (que, nombre, S.id, ", ".join(sorted(art)) or "ninguna"))
        eje, n = art[nombre]["puntos"], p.get("carriles") or 4
        med = p["mediana_m"] if p.get("mediana_m") is not None else 2.0
    n = int(n) + int(n) % 2
    w = p["ancho_carril_m"]
    eje = [[round(x, 1), round(y, 1)] for x, y in eje]
    # m503: los puentes tendidos del set por los que pasa este eje: sus caminos llevan la altura del tablero por punto
    pus = TB.del_eje(TB.de_mundo(X, que), eje) if S.escala != "esquema" else []
    if pus:
        suelo = getattr(S, "suelo_base", S.suelo)
        cadena_de = lambda pts: TB.cadena_z(pts, pus, suelo)
    else:
        cadena_de = cadena
    caminos = {p["id"]: cadena_de(eje)}
    for k in range(1, n + 1):
        if k <= n // 2:
            caminos["%s.carril-%d" % (p["id"], k)] = cadena_de(desplazar(eje, -(med / 2 + (k - 0.5) * w)))
        else:
            caminos["%s.carril-%d" % (p["id"], k)] = cadena_de(desplazar(eje, med / 2 + (k - n // 2 - 0.5) * w)[::-1])
    exc = []
    ce = p.get("carril_exclusivo")
    if ce in ("izq", "der"):
        exc = [1, n // 2 + 1] if ce == "izq" else [n // 2, n]
    elif ce:
        k = int(ce)
        if not 1 <= k <= n:
            raise X.m3.Falla("M3D2", "%s: carril_exclusivo %d no existe (la vía tiene %d carriles)" % (que, k, n))
        exc = [k]
    for i, k in enumerate(exc):
        caminos["%s.exclusivo-%d" % (p["id"], i + 1)] = caminos["%s.carril-%d" % (p["id"], k)]
    libre = []
    for j, ref in enumerate(p.get("libre") or []):
        l = X.lugar(ref, "%s → libre %d" % (que, j + 1))
        libre.append([round(l["x"], 1), round(l["y"], 1), float(p.get("libre_m", 120))])
    r = {"eje": eje, "carriles": n, "ancho_carril": w, "mediana": med, "largo_m": round(caminos[p["id"]][-1][2], 1),
         "bordillo": p.get("bordillo", True) is not False, "flechas": bool(p.get("flechas", False)),
         "flechas_m": float(p.get("flechas_m", 6.0)), "flechas_cada_m": float(p.get("flechas_cada_m", 60.0)),
         "exclusivo": exc, "tono_exclusivo": p.get("tono_exclusivo") or "secundario", "libre": libre,
         "exclusivo_en_libre": bool(p.get("exclusivo_en_libre", False)), "_caminos": caminos}
    if pus:
        r["puentes"] = [{k: v for k, v in pu.items() if k not in ("tramos", "miembros")} for pu in pus]
        r["usa"] = ["calles"]
        lg = TB.lugares_en(pus, S.lugares, S.lugar_xy, suelo, (n * w + med + 2.4) / 2 + TB.GEMELOS / 2, S.dentro)
        if lg:
            r["_lugares"] = lg
    return r


def tramos(pz):
    return [[(x, y, False) for x, y in pz["eje"]]]


def centro(pz, G):
    eje = pz["eje"]
    L = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(eje, eje[1:]))
    s = 0.0
    for a, b in zip(eje, eje[1:]):
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        if s + d >= L / 2:
            u = (L / 2 - s) / (d or 1)
            return a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u
        s += d
    return eje[0][0], eje[0][1]


def elemento(pz, x, y):
    return 0
