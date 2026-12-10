"""Pieza «caminoselva»: un camino de terracería genérico (enlodado, sin asfalto) que cruza la selva baja y plana; por fases el
camino se abre, a sus lados caen lotes de selva pegados al camino, suben cercos, ranchos y figuras que miden, luego potreros
con ganado y una quema al fondo, en el límite del monte. Anclada en `lugar` (el centro del camino) y orientada por `rumbo`
(u: a lo largo del camino; v: a su izquierda). Metros locales × `tamano`.

La disposición (la MISMA en caminoselva.js: el azar es `hsh`, no ctx.hash, para que aquí y allá den lo mismo):
- el eje va de u = −largo/2 a +largo/2 con v = A·sen(1.5·π·(u − uA)/largo), A = 6 m;
- los lotes: a cada lado, uno tras otro desde u = uA + 18, de 55–85 m de frente, con su fondo (30 m a ancho − 25 m);
  un lote se desmonta si `hsh` < 0.3 + 0.65·densidad; se fuerzan el del centro (lado izquierdo, u = 0) y los dos de la
  quema (izquierdo en u = 0.3·largo, derecho en u = −0.25·largo); la quema es la franja de 18 m detrás de su fondo.

Publica sus CAMINOS («<id>» y «<id>.camino») y sus LUGARES: inicio, fin, centro (el camino), potreros (el lote del centro),
quema (la franja que arde) y rancho (el primero)."""
import math

from maqueta_tipos.esquema import cadena

DC = 12.0      # medio ancho del corredor que abre el camino (m)
AMP = 6.0      # amplitud del trazo (m)
FQ = 18.0      # fondo de la franja de la quema (m)


def hsh(a, b, sem):
    v = math.sin((a + 1) * 127.1 + b * 311.7 + sem * 0.7183) * 43758.5453
    return abs(v) % 1.0


def eje(L):
    uA = -L / 2
    return uA, (lambda u: AMP * math.sin(1.5 * math.pi * (u - uA) / L))


def lotes(L, W, dens, sem):
    """[{s, u0, u1, dep, limp, quema}] en metros locales (sin × tamano)."""
    uA, uB = -L / 2, L / 2
    out = []
    for s in (1, -1):
        u, j = uA + 18, 0
        while u < uB - 40:
            w = 55 + 30 * hsh(j, s + 1, sem)
            u1 = min(u + w, uB - 12)
            dep = max(30.0, min(W - 25, (W - 30) * (0.45 + 0.4 * dens) * (0.7 + 0.3 * hsh(j, s + 7, sem))))
            limp = hsh(j, s + 3, sem) < 0.3 + 0.65 * dens
            out.append({"s": s, "u0": u, "u1": u1, "dep": dep, "limp": limp, "quema": False, "j": j})
            u = u1 + 3 + 9 * hsh(j, s + 5, sem)
            j += 1
    for s, uq, q in ((1, 0.0, False), (1, 0.3 * L, True), (-1, -0.25 * L, True)):
        for lo in out:
            if lo["s"] == s and lo["u0"] <= uq <= lo["u1"]:
                lo["limp"] = True
                if q:
                    lo["quema"] = True
                    lo["dep"] = min(lo["dep"], W - DC - FQ - 6)
                break
    return out


def ranchos(lts, n):
    """Los lotes con rancho: los desmontados más cerca del centro, hasta n."""
    c = sorted([lo for lo in lts if lo["limp"]], key=lambda lo: abs((lo["u0"] + lo["u1"]) / 2))
    return c[:n]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2)}
    for k in ("rumbo", "tamano", "largo_m", "ancho_selva_m", "densidad", "f_abrir", "f_potreros", "f_ganado", "f_quema"):
        r[k] = float(p[k])
    for k in ("personas", "ganado", "ranchos", "semilla"):
        r[k] = int(p[k])
    r["camion"] = bool(p.get("camion", True))
    r["usa"] = (["persona"] if r["personas"] else []) + (["camion"] if r["camion"] else [])
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    L, W = r["largo_m"], r["ancho_selva_m"]
    uA, vc = eje(L)
    n = int(L / 5)
    us = [uA + L * i / n for i in range(n + 1)]
    cad = cadena([mundo(u, vc(u)) for u in us])
    r["_caminos"] = {p["id"]: cad, p["id"] + ".camino": cad}
    lts = lotes(L, W, r["densidad"], r["semilla"])
    cen = next(lo for lo in lts if lo["s"] == 1 and lo["u0"] <= 0 <= lo["u1"]) if any(
        lo["s"] == 1 and lo["u0"] <= 0 <= lo["u1"] for lo in lts) else lts[0]
    q = next(lo for lo in lts if lo["quema"])
    um_ = lambda u, d, s: mundo(u, vc(u) + s * d)
    L_ = {}
    for i, nombre, (x, y), lev, peso in (
            ("inicio", "Inicio del camino", mundo(uA + 10, vc(uA + 10)), 0.5, 0.5),
            ("fin", "Fin del camino", mundo(-uA - 10, vc(-uA - 10)), 0.5, 0.5),
            ("centro", "Camino", mundo(0, vc(0)), 0.5, 0.8),
            ("potreros", "Potreros", um_((cen["u0"] + cen["u1"]) / 2, DC + cen["dep"] / 2, cen["s"]), 1.0, 0.8),
            ("quema", "Quema", um_((q["u0"] + q["u1"]) / 2, DC + q["dep"] + FQ / 2, q["s"]), 6.0, 0.7)):
        L_[i] = {"nombre": nombre, "x": x, "y": y, "peso": peso, "lev": round(lev * r["tamano"] / um, 3)}
    rr = ranchos(lts, r["ranchos"])
    if rr:
        lo = rr[0]
        x, y = um_(lo["u0"] + 14, DC + 12, lo["s"])
        L_["rancho"] = {"nombre": "Rancho", "x": x, "y": y, "peso": 0.6, "lev": round(2.0 * r["tamano"] / um, 3)}
    r["_lugares"] = L_
    return r


def tramos(pz):
    k, a = pz.get("tamano", 1), math.radians(pz.get("rumbo", 0))
    ux, uy = math.cos(a), math.sin(a)
    uA, vc = eje(pz["largo_m"])
    out, u = [], uA
    while u <= -uA + 1e-6:
        v = vc(u)
        out.append((pz["x"] + (u * ux - v * uy) * k, pz["y"] + (u * uy + v * ux) * k, False))
        u += 10.0
    return [out]


def centro(pz, G):
    return pz["x"], pz["y"]
