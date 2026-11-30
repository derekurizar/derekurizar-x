"""Evento «saturar»: llueve sobre la cima de una pieza `taludcorte` y el agua entra al cerro: en el corte lateral un frente
mojado baja desde la superficie y el agua subterránea sube de `nivel` (el de la pieza) a `nivel_final`; las bermas y la
cara se oscurecen de humedad y, con `brota`, salen hilos de agua por la cara desde donde la corta el nivel nuevo. Con
`queda`, el cerro se queda mojado. Ilustrativo: no mide lluvia, presión ni tiempo (una cifra, si la hay, va en la capa
2D con su respaldo).

La geometría es la de la pieza (scripts/maqueta_tipos/taludcorte.py y video/maqueta/piezas/taludcorte.js): el módulo
(video/maqueta/eventos/saturar.js) usa MAQ.TALUDCORTE (perfil, via, fondo) con el mismo lugar, rumbo, alto, ángulos,
bermas, carriles y semilla de la pieza.
Resuelto: {pieza, x, y, rumbo, alto_m, angulo, angulo_final, epoca, bermas, carriles, mediana_m, concreto, nivel,
corte_lateral, semilla, lluvia, nivel_final, brota, queda, e_semilla, cima_xy, cara_xy}."""
import math

from maqueta_tipos import taludcorte as TC

COPIA = ("x", "y", "rumbo", "alto_m", "angulo", "angulo_final", "epoca", "bermas", "carriles", "mediana_m", "concreto",
         "nivel", "corte_lateral", "semilla")


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "taludcorte":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser un taludcorte (el agua entra por su cima y brota por su cara)" % que)
    out = {"pieza": pid}
    out.update({k: pz.get(k) for k in COPIA})
    n0 = float(pz.get("nivel", 0.4) or 0)
    nf = float(e.get("nivel_final", 0.85))
    if nf <= n0:
        X.avisos.append("%s: nivel_final (%.2f) no sube sobre el nivel del taludcorte «%s» (%.2f): el agua no se ve subir"
                        % (que, nf, pid, n0))
    if float(pz.get("lluvia", 0) or 0) > 0:
        X.avisos.append("%s: el taludcorte «%s» ya trae su propia lluvia (lluvia %.2f, siempre): ponle lluvia: 0 para que "
                        "llueva solo cuando lo dice la voz" % (que, pid, float(pz.get("lluvia", 0))))
    if not pz.get("corte_lateral", True):
        X.avisos.append("%s: el taludcorte «%s» va con corte_lateral: false: el nivel que sube dentro del cerro no se ve "
                        "(solo la cara mojada y los hilos)" % (que, pid))
    out.update({"lluvia": float(e.get("lluvia", 0.8)), "nivel_final": nf, "brota": bool(e.get("brota", True)),
                "queda": bool(e.get("queda", True)), "e_semilla": int(e.get("semilla", 1))})
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(float(pz.get("rumbo", 0) or 0))
    fx, fy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [round(pz["x"] + (-u * fx - v * fy) * k, 2), round(pz["y"] + (-u * fy + v * fx) * k, 2)]

    H, N = float(pz.get("alto_m", 70)), max(0, min(6, int(pz.get("bermas", 3))))
    ang = float(pz.get("angulo_final", 40)) if pz.get("epoca") == "abatido" else float(pz.get("angulo", 75))
    uc = TC.cresta(ang, H, N)
    out["cima_xy"] = mundo(uc + 15, 0.0)
    out["cara_xy"] = mundo(uc * 0.5, 0.0)
    return out


def puntos(e, u, G):
    """Donde llueve (la cima) y donde brota (la cara) (M3D6)."""
    return [tuple(e["cima_xy"]), tuple(e["cara_xy"])]


def origen(e, G):
    return tuple(e["cima_xy"])
