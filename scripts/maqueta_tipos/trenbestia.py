"""Pieza «trenbestia»: un tramo de vía en un patio entre monte bajo tropical con un tren de carga largo (genérico, sin
empresa, marca ni rótulo): locomotora al frente y `vagones` vagones cerrados o de techo corrido (ningún tipo afirmado), con
gente con mochila arriba (ilustrativa, sin cifra). Centrada en `lugar` (el medio del tren en reposo) y orientada por `rumbo`
(u: hacia donde mira la locomotora; v: a su izquierda). METROS × `tamano`.

La vía principal va por v = 0 y la del patio por v = VL (−6 m). El tren en reposo queda centrado en u = 0; en
`fase: avanzar` corre a `vel_kmh` y su medio pasa por u = 0 en `t_centro`; un evento que escriba la fase «avanzar»
(0–1; el evento genérico `fase`) lo corre `trecho_m` hacia adelante desde el reposo (manda sobre el parámetro).

La pieza PUBLICA:
- `_lugares` (también «<id>.<lugar>»): locomotora, vagon-1 … vagon-N (del primero tras la locomotora al último), techo (el
  techo del vagón del medio, a la altura de la gente), via (el medio de la vía), patio (la vía lateral), monte (el borde del
  monte frente al tren). Con `fase: avanzar`, los del tren van por tramos de tiempo (cada 2 s hasta 120 s).
- `_caminos`: «<id>.via» (la vía principal, en el sentido del tren) y «<id>.lateral» (la del patio).
La misma geometría vive en video/maqueta/piezas/trenbestia.js (constantes con el mismo nombre)."""
import math

from maqueta_tipos.esquema import cadena

L_LOCO = 20.5     # largo de la locomotora (m)
L_CAJA = 15.5     # vagón cerrado
L_TOLVA = 13.5    # vagón de techo corrido sobre tolvas
GAP = 1.1         # el enganche entre dos
H_CAJA = 4.6      # dónde se para la gente en el techo
H_TOLVA = 4.3
VL = -6.0         # la vía del patio


def es_caja(i, semilla):
    """El vagón i (1…N) es cerrado (True) o de techo corrido sobre tolvas (False): la misma cuenta que el .js."""
    return ((i * 7 + semilla * 3) % 5) < 3


def largos(n, semilla):
    return [L_CAJA if es_caja(i, semilla) else L_TOLVA for i in range(1, n + 1)]


def centros(n, semilla):
    """u (m, × tamano aparte) del centro de la locomotora y de cada vagón con el tren en reposo; y el largo total."""
    ls = largos(n, semilla)
    total = L_LOCO + sum(ls) + GAP * n
    uf = total / 2
    out = [uf - L_LOCO / 2]
    acc = L_LOCO
    for i, l in enumerate(ls):
        acc += GAP
        out.append(uf - acc - l / 2)
        acc += l
    return out, total


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "vagones": int(p["vagones"]), "gente_techo": int(p["gente_techo"]), "fase": p.get("fase") or "esperar",
         "vel_kmh": float(p["vel_kmh"]), "t_centro": float(p["t_centro"]), "trecho_m": float(p["trecho_m"]),
         "monte": p.get("monte") or "selva_baja", "semilla": int(p["semilla"]), "usa": ["migrante", "persona"],
         "personajes": bool(p.get("personajes", True))}
    if r["personajes"]:   # m849: la gente de la biblioteca (design/personajes/)
        r["usa"] = ["migrante_joven", "migrante_mujer", "migrante_mayor", "migrante", "persona"]
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def W(u, v):
        return [round(r["x"] + (u * ux - v * uy) * k, 2), round(r["y"] + (u * uy + v * ux) * k, 2)]

    n, sem = r["vagones"], r["semilla"]
    cs, total = centros(n, sem)
    r["_largo_m"] = round(total, 1)
    pid = p["id"]
    mueve = r["fase"] == "avanzar" and r["vel_kmh"] > 0
    v_ms = r["vel_kmh"] / 3.6

    def lugar(u, nombre, peso, lev):
        base = {"nombre": nombre, "peso": peso, "lev": round(lev * k, 2)}
        if not mueve:
            x, y = W(u, 0.0)
            base.update({"x": x, "y": y})
            return base
        tr = []
        for ti in range(0, 121, 2):
            x, y = W(u + v_ms * (ti - r["t_centro"]), 0.0)
            tr.append({"desde_t": float(ti), "x": x, "y": y})
        base.update({"x": tr[0]["x"], "y": tr[0]["y"], "tramos": tr})
        return base

    lug = {"locomotora": lugar(cs[0], "Locomotora", 0.8, 3.0)}
    for i in range(1, n + 1):
        lug["vagon-%d" % i] = lugar(cs[i], "Vagón %d" % i, 0.5, 2.5)
    mid = (n + 1) // 2
    lug["techo"] = lugar(cs[mid], "Techo", 0.7, H_CAJA if es_caja(mid, sem) else H_TOLVA)
    for key, (nom, u, v, peso) in {"via": ("Vía", 0.0, 0.0, 0.5), "patio": ("Patio", 0.0, VL, 0.4),
                                   "monte": ("Monte", 0.0, 22.0, 0.4)}.items():
        x, y = W(u, v)
        lug[key] = {"nombre": nom, "x": x, "y": y, "peso": peso}
    r["_lugares"] = lug
    r["_caminos"] = {pid + ".via": cadena([W(u, 0.0) for u in range(-480, 481, 20)]),
                     pid + ".lateral": cadena([W(u, VL) for u in range(-220, 221, 20)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de la vía), medio ancho (el patio y el monte cercano) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return max(240.0, pz.get("_largo_m", 220) / 2 + 40) * k, 40 * k, math.radians(pz.get("rumbo", 0))
