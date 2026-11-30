"""Pieza «taludcorte»: una carretera de varios carriles al pie de un cerro cortado en pared con bermas (esquema genérico,
no a escala). `lugar` es el PIE de la pared (al centro); `rumbo` es hacia dónde mira la pared (de la pared a la vía).
Ejes locales: u entra al cerro (u < 0: la vía y el valle), v a lo largo de la vía (a la izquierda de quien mira la
pared); METROS; la calzada va D = 12 m sobre el suelo del mundo (el bloque baja hasta él).

- LA PARED: `bermas` bancos de alto `alto_m` / (bermas + 1), caras a `angulo` (época «corte») o `angulo_final` (época
  «abatido»), bermas de 6 m; luego la meseta hasta UH = la cresta mayor de las dos épocas + 70 m.
- LA VÍA: del pie hacia afuera, cuneta (2.6 m), la calzada de la pared (hombro 2 m, carriles de 3.6 m, 0.8 m), la mediana
  (≥ 0.8 m), la calzada del valle y 30 m de valle.
- PUBLICA su relieve (`_alturas`: la tapa del bloque en la época elegida), sus caminos «<id>.carril-1…n» (los de la
  calzada de la pared van hacia +v, los del valle hacia −v) y sus lugares: cima, cara, berma-1…n, pie, carriles, muro.
La misma cuenta vive en video/maqueta/piezas/taludcorte.js (`perfil`, `via`, `fondo`).
Resuelta: {x, y, rumbo, alto_m, angulo, angulo_final, epoca, bermas, carriles, mediana_m, concreto, muros, nivel,
corte_lateral, vehiculos, lluvia, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

LW, D, VL, BERMA = 3.6, 12.0, 120.0, 6.0


def perfil(ang, H, N):
    hb = H / (N + 1)
    r = hb / math.tan(math.radians(ang))
    P, u, z = [(0.0, 0.0, "c", 0)], 0.0, 0.0
    for i in range(N + 1):
        u += r
        z += hb
        P.append((u, z, "c", i))
        if i < N:
            u += BERMA
            P.append((u, z, "b", i))
    return P


def cresta(ang, H, N):
    return perfil(ang, H, N)[-1][0]


def via(n, med):
    nA = int(math.ceil(n / 2.0))
    nB = n - nA
    uA0 = -2.6
    uA1 = uA0 - (2 + nA * LW + 0.8)
    mm = max(0.8, med)
    uM1 = uA1 - mm
    uB1 = uM1 - (0.8 + nB * LW + 2)
    lanes = [(uA0 - 2 - LW * (i + 0.5), 1) for i in range(nA)] + [(uM1 - 0.8 - LW * (i + 0.5), -1) for i in range(nB)]
    return {"nA": nA, "nB": nB, "uA0": uA0, "uA1": uA1, "uM1": uM1, "uB1": uB1, "UR": -uB1 + 30, "lanes": lanes, "mm": mm}


def fondo(a0, a1, H, N):
    return max(cresta(a0, H, N), cresta(a1, H, N)) + 70


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "alto_m": float(p["alto_m"]),
         "angulo": float(p["angulo"]), "angulo_final": float(p["angulo_final"]), "epoca": str(p["epoca"]),
         "bermas": int(p["bermas"]), "carriles": int(p["carriles"]), "mediana_m": float(p["mediana_m"]),
         "concreto": bool(p["concreto"]), "muros": bool(p["muros"]), "nivel": float(p["nivel"]),
         "corte_lateral": bool(p["corte_lateral"]), "vehiculos": int(p["vehiculos"]), "lluvia": float(p.get("lluvia") or 0),
         "semilla": int(p["semilla"])}
    if r["angulo_final"] >= r["angulo"]:
        X.avisos.append("%s: angulo_final (%.0f°) no es menor que angulo (%.0f°): abatir no tiende la pared" % (que, r["angulo_final"], r["angulo"]))
    r["usa"] = ["carro", "camion"] if r["vehiculos"] else []
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    fx, fy = math.cos(a), math.sin(a)
    H, N = r["alto_m"], max(0, min(6, r["bermas"]))
    V = via(max(2, min(8, r["carriles"])), r["mediana_m"])
    UH, UR = fondo(r["angulo"], r["angulo_final"], H, N), V["UR"]
    ang = r["angulo_final"] if r["epoca"] == "abatido" else r["angulo"]
    P = perfil(ang, H, N)
    uc = P[-1][0]
    ph = (r["semilla"] * 0.6180339887 % 1.0) * 2 * math.pi

    def mundo(u, v):
        return [r["x"] + (-u * fx - v * fy) * k, r["y"] + (-u * fy + v * fx) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return -(dx * fx + dy * fy), -dx * fy + dy * fx

    def alto(u, v):
        if u <= 0:
            return 0.0
        for i in range(1, len(P)):
            if u <= P[i][0]:
                w = (u - P[i - 1][0]) / max(1e-6, P[i][0] - P[i - 1][0])
                return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * w
        return (H + 1.6 * math.sin(v / 37 + ph) * liso(uc + 2, uc + 25, u)
                + 0.8 * math.sin(v / 13 + 2 * ph) * liso(uc + 4, uc + 30, u) + 7 * liso(UH - 70, UH, u))

    esq = [mundo(-UR, -VL), mundo(UH, -VL), mundo(UH, VL), mundo(-UR, VL)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]

    def f(x, y):
        u, v = local(x, y)
        if u < -UR - 1 or u > UH + 1 or abs(v) > VL + 1:
            return 0.0
        return (D + max(0.0, alto(u, v)) + 0.06) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 121, 81, f, [c for e in esq for c in e])]
    caminos = {}
    for i, (u, s) in enumerate(V["lanes"]):
        pts = [mundo(u, -VL + 2 + (2 * VL - 4) * j / 24) for j in range(25)]
        caminos["%s.carril-%d" % (p["id"], i + 1)] = cadena(pts if s > 0 else pts[::-1])
    r["_caminos"] = caminos
    sitios = {"cima": ("Cima", uc + 15, 0.0, alto(uc + 15, 0.0), 0.7),
              "pie": ("Pie del talud", 0.5, 0.0, 0.0, 0.6),
              "muro": ("Muro", -0.3, 0.0, 1.5, 0.4),
              "carriles": ("Carriles", (V["uA0"] + V["uB1"]) / 2, 0.0, 0.0, 0.7)}
    # la cara: a media altura de la pared
    zc = H / 2
    uC = next((P[i - 1][0] + (P[i][0] - P[i - 1][0]) * (zc - P[i - 1][1]) / max(1e-6, P[i][1] - P[i - 1][1])
               for i in range(1, len(P)) if P[i][2] == "c" and P[i - 1][1] <= zc <= P[i][1]), uc / 2)
    sitios["cara"] = ("Cara del talud", uC, 0.0, zc, 0.8)
    nb = 0
    for i in range(1, len(P)):
        if P[i][2] == "b":
            nb += 1
            sitios["berma-%d" % nb] = ("Berma %d" % nb, (P[i - 1][0] + P[i][0]) / 2, 0.0, P[i][1], 0.4)
    r["_lugares"] = {}
    for i, (nombre, u, v, z, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round((D + z) * k, 2)}
    return r


def centro(pz, G):
    V = via(max(2, min(8, int(pz.get("carriles", 4)))), float(pz.get("mediana_m", 2)))
    UH = fondo(pz.get("angulo", 75), pz.get("angulo_final", 40), pz.get("alto_m", 70), max(0, min(6, int(pz.get("bermas", 3)))))
    um = (UH - V["UR"]) / 2
    a = math.radians(pz.get("rumbo", 0))
    return pz["x"] - um * math.cos(a), pz["y"] - um * math.sin(a)


def huella_m(pz):
    """Medio largo (a lo ancho de la vía, de la vía al cerro), medio ancho (a lo largo de la vía) y el rumbo en radianes."""
    V = via(max(2, min(8, int(pz.get("carriles", 4)))), float(pz.get("mediana_m", 2)))
    UH = fondo(pz.get("angulo", 75), pz.get("angulo_final", 40), pz.get("alto_m", 70), max(0, min(6, int(pz.get("bermas", 3)))))
    return (UH + V["UR"]) / 2, VL, math.radians(pz.get("rumbo", 0))
