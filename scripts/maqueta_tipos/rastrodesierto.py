"""Pieza «rastrodesierto»: en un llano árido genérico, el rastro de un grupo que caminó (huellas en fila que se pierden
hacia el horizonte, botellas vacías, bultos tirados) y el grupo en la cabeza del rastro. Centrada en `lugar` (donde está
el grupo) y orientada por `rumbo` (u: hacia donde iba el grupo; v: a su izquierda). METROS × `tamano`.

El rastro va de la cabeza (s = 0, el grupo) hacia atrás (s = largo_m): el punto s está en u = −s, v = vtr(s), una curva
suave fijada por la semilla (la misma fórmula en video/maqueta/piezas/rastrodesierto.js).
La pieza PUBLICA:
- `_lugares` (también «<id>.<lugar>»): grupo (la cabeza), rastro (la mitad del rastro), fin (donde se pierde);
- `_caminos`: «<id>.rastro» (del fin del rastro al grupo: lo que caminaron)."""
import math

from maqueta_tipos.esquema import cadena

TAU = 2 * math.pi


def vtr(s, semilla):
    """El desvío lateral (m) del rastro a s metros detrás del grupo."""
    f1 = (semilla * 0.7311) % TAU
    f2 = (semilla * 1.9133) % TAU
    return 5.0 * math.sin(s / 52.0 + f1) * min(1.0, s / 25.0) + 1.6 * math.sin(s / 16.0 + f2) * min(1.0, s / 12.0)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "largo_m": float(p["largo_m"]), "botellas": int(p["botellas"]), "bultos": int(p["bultos"]),
         "grupo": int(p["grupo"]), "zopilotes": int(p["zopilotes"]), "fase": float(p["fase"]),
         "semilla": int(p["semilla"]), "usa": ["persona"], "personajes": bool(p.get("personajes", True))}
    if r["personajes"]:
        r["usa"] = ["migrante_joven", "migrante_mujer", "migrante_mayor", "persona"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    L, sem = r["largo_m"], r["semilla"]

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    lug = {"grupo": ("Grupo", (1.5, 0.0), 0.8), "rastro": ("Rastro", (-L / 2, vtr(L / 2, sem)), 0.6),
           "fin": ("Fin del rastro", (-L, vtr(L, sem)), 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    n = max(2, int(L // 4))
    pts = [mundo(-L + L * j / n, vtr(L - L * j / n, sem)) for j in range(n + 1)]
    r["_caminos"] = {p["id"] + ".rastro": cadena(pts)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
