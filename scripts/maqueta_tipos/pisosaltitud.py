"""Pieza «pisosaltitud»: un bloque-diagrama genérico de una ladera volcánica cortada de lado (esquema, no a escala), del
mar (izquierda) a una cima (derecha), con los pisos de vegetación apilados por altitud. Centrado en `lugar` y orientado
por `rumbo` (u: del mar a la cima; v: a lo largo de la costa). Todo en METROS de maqueta × `tamano`; z es la altura sobre
el nivel del mar del bloque, con la altitud real (m) × EV0 × `exageracion`.

- EL BLOQUE: u de −L (el canto del mar) a +L (detrás de la cima), v de −WV (la CARA del frente) a +WV, D de hondo bajo el
  mar. Se apoya en el suelo del mundo: el nivel del mar queda D más arriba.
- El perfil: el MAR (u < UMAR), la orilla de marea, la llanura costera con el ESTERO paralelo a la costa (u = ue(v)) y la
  BOCABARRA que lo abre al mar (v ≈ VB); la ladera cóncava que sube hasta la CUMBRE (u = UCI, la altitud del piso más
  alto); detrás, la caída corta del otro lado. Una barra de arena chica (v > 80) lleva la aldea genérica.
- Los pisos: cada vértice cae en uno por su altitud (con ruido: los bordes en degradé, nunca una cifra visible).
- PUBLICA su relieve (`_alturas`: la tapa del bloque, con el agua a ras) y sus lugares: mar, pie, cumbre y uno por piso
  (manglar, seco, cafetal, nuboso, pinar, cima: los que traiga `pisos`).
La misma cuenta vive en video/maqueta/piezas/pisosaltitud.js (`areal`, `alto`, `ue`).
Resuelta: {x, y, rumbo, tamano, exageracion, pisos, niebla, encendido, termica, aldea, semilla}."""
import math

from maqueta_tipos import _relieve as RL

L, WV, D = 1500.0, 450.0, 120.0
UMAR, USH, UCI = -1250.0, -1190.0, 1280.0
EV0, LIFT, VB, POT = 0.22, 1.4, -170.0, 2.3
IDS = ("manglar", "seco", "cafetal", "nuboso", "pinar", "cima")
NOMBRES = {"mar": "Mar", "pie": "Pie de la ladera", "cumbre": "Cumbre", "manglar": "Manglar",
           "seco": "Tierras cálidas", "cafetal": "Cafetal", "nuboso": "Bosque nuboso", "pinar": "Pinar",
           "cima": "Cima"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def hv(v, hs, ph):
    return hs * (1 - 0.05 * (v / WV) ** 2 + 0.025 * math.sin(v / 130 + ph))


def ue(v, ph):
    """El eje del estero (su u a lo largo de v)."""
    return USH + 75 + 14 * math.sin(v / 120 + ph) + 6 * math.sin(v / 47 + 2 * ph)


def areal(u, v, hs, ph):
    """La altitud «real» (m) de la ladera en (u, v): la que decide el piso."""
    f = (u - USH) / (UCI - USH)
    H = hv(v, hs, ph)
    if f <= 1:
        fc = max(0.0, f)
        a = H * fc ** POT
        s = math.sin(math.pi * min(1.0, fc))
        a += H * s * (0.025 * math.sin(v / 95 + 0.6 * math.sin(u / 210) + ph) + 0.012 * math.sin(u / 70 + v / 55 + 2 * ph))
        q = (0.5 + 0.5 * math.cos(v / 70 + 0.5 * math.sin(u / 150) + ph)) ** 8
        a -= q * H * 0.035 * s
    else:
        g = (u - UCI) / (L - UCI)
        a = H * (1 - 0.14 * g ** 1.5)
    return max(0.0, a)


def alto(u, v, hs, ph, ev):
    """La altura de maqueta (m sobre el mar del bloque) en (u, v): la misma cuenta que el módulo."""
    if u < UMAR:
        z = -12 + 1.5 * math.sin(u / 60 + ph) * math.sin(v / 70)
    elif u < USH:
        z = -12 + (12 + LIFT) * liso(UMAR, USH, u)
    else:
        z = LIFT + areal(u, v, hs, ph) * ev + 2.5 * liso(80, 160, v) * (1 - liso(USH + 20, USH + 55, u))
    if u > UMAR - 30:
        d = (u - ue(v, ph)) / 12
        z += (-2.5 - z) * math.exp(-d * d)
        if u < ue(v, ph) and z > -2.5:
            w = math.exp(-((v - VB) / 16) ** 2) * liso(UMAR - 40, UMAR + 10, u)
            z += (-2.5 - z) * w
    return z


def u_de(a, hs):
    """Dónde (u) se llega a la altitud `a` en la ladera, sin el ruido."""
    return USH + (max(0.0, a) / hs) ** (1 / POT) * (UCI - USH)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    pisos = []
    vistos = set()
    for i, q in enumerate(p["pisos"]):
        pid = str(q["id"])
        if pid not in IDS:
            raise X.m3.Falla("M3D2", "%s → pisos[%d]: «%s» no es un piso que la pieza sepa dibujar (%s)" % (que, i, pid, ", ".join(IDS)))
        if pid in vistos:
            raise X.m3.Falla("M3D2", "%s → pisos: «%s» va dos veces" % (que, pid))
        vistos.add(pid)
        d, h = float(q["desde_m"]), float(q["hasta_m"])
        if h <= d:
            raise X.m3.Falla("M3D2", "%s → pisos[%d] (%s): hasta_m tiene que ser mayor que desde_m" % (que, i, pid))
        if pisos and (d < pisos[-1]["desde_m"] or h < pisos[-1]["hasta_m"]):
            raise X.m3.Falla("M3D2", "%s → pisos: van de abajo arriba (%s empieza o acaba antes que %s)" % (que, pid, pisos[-1]["id"]))
        pisos.append({"id": pid, "desde_m": d, "hasta_m": h})
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "exageracion": float(p["exageracion"]), "pisos": pisos, "niebla": float(p["niebla"]),
         "encendido": float(p["encendido"]), "termica": float(p["termica"]), "aldea": bool(p["aldea"]),
         "semilla": int(p["semilla"])}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    hs = max(q["hasta_m"] for q in pisos)
    ev = EV0 * r["exageracion"]

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    esq = [mundo(-L, -WV), mundo(L, -WV), mundo(L, WV), mundo(-L, WV)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        u, v = local(x, y)
        if u < -L - 1 or u > L + 1 or abs(v) > WV + 1:
            return 0.0
        return (D + max(0.0, alto(u, v, hs, ph, ev))) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 161, 61, f, pol)]
    sitios = {"mar": (-1380.0, 0.0, 0.6), "pie": (USH + 20, 0.0, 0.6), "cumbre": (UCI, 0.0, 0.8)}
    for q in pisos:
        mid = 0.5 * (q["desde_m"] + q["hasta_m"])
        u = u_de(mid, hs)
        if q["id"] == "manglar":
            u = ue(0.0, ph) + 40
        elif q["id"] == "cima":
            u = min(u, UCI - 25)
        sitios[q["id"]] = (u, 0.0, 0.7)
    r["_lugares"] = {}
    for i, (u, v, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del mar a la cima)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
