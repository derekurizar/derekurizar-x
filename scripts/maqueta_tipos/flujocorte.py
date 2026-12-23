"""Pieza «flujocorte»: una ladera de volcán genérica cortada de perfil con su cauce (esquema, no a escala, sin lugar real),
para contar cómo nace y cómo corre un flujo piroclástico. Centrada en `lugar` y orientada por `rumbo` (u: de la cumbre al
pie, el sentido en que baja el flujo; v: hacia el fondo del bloque; la cara del corte es v = −WV). METROS × `tamano`; z es
la altura sobre el pie del bloque; el bloque baja D y se apoya en el suelo del mundo.

- EL CONO: la cumbre con su cráter en (UC, VCO), cerca de la cara del corte (el corte pasa a un lado de la cumbre y deja el
  perfil); la ladera cóncava baja hacia +u hasta el pie (r = R0) y sigue un llano.
- LA ESTRUCTURA DE COLAPSO del flanco alto (US): una olla somera donde se acumula material (fase «derrumbe»).
- EL CAUCE: una barranca de fondo plano y paredes empinadas que nace en UH, bajo la olla, y corre hasta el pie PEGADA a la
  cara del corte (VC0 = −WV + 12): el corte la parte a lo largo y deja ver el flujo de perfil, base densa y nube encima.
- La pieza PUBLICA su relieve (`_alturas`: la tapa del bloque) y sus lugares (con `lev` sobre el suelo del mundo): crater,
  columna (sobre el cráter, a media columna), base (la base densa a media ladera, en el cauce), nube (encima de la base),
  cauce (el fondo del cauce a media ladera), pie (donde el cauce sale al llano) y centro.
La misma cuenta vive en video/maqueta/piezas/flujocorte.js (`alto`, `vc`).
Resuelta: {x, y, rumbo, tamano, fase, alto_columna, densidad_nube, contraste, semilla}."""
import math

from maqueta_tipos import _relieve as RL

L, WV, D = 1000.0, 400.0, 120.0
HC, R0, UC, VCO = 700.0, 1350.0, -560.0, -WV + 40.0   # el corte pasa casi por el eje del cono
UH, US, VC0, WC = -330.0, -395.0, -WV + 12.0, 34.0   # el cauce corre pegado a la cara del corte
UBASE, UPIE = 60.0, 860.0
UCEN = -470.0   # «centro»: la cumbre partida, sobre el perfil de la cara (mirado de 1500–1800 m entran la sección, el cráter, la columna y la olla)
FASES = ("columna", "derrumbe", "correr", "cauce")
NOMBRES = {"crater": "Cráter", "columna": "Columna", "base": "Base densa", "nube": "Nube", "cauce": "Cauce",
           "pie": "Pie de la ladera", "centro": "Ladera"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def vc(u, ph):
    return VC0 + 5 * math.sin(u / 230 + ph) + 2 * math.sin(u / 97 + 2 * ph)


def prof(u):
    return 24 * liso(UH - 10, UH + 110, u) * (1 - 0.35 * liso(300, 1000, u))


def cono(u, v):
    r = math.hypot(u - UC, (v - VCO) * 1.1)
    H = HC * (1 - r / R0) ** 1.6 if r < R0 else 0.0
    return H - 46 * math.exp(-(r / 44) ** 2), r


def alto(u, v, ph):
    """La altura (m sobre el pie) en (u, v): la misma cuenta que el módulo."""
    h, r = cono(u, v)
    h += 5 * math.sin(u / 83 + ph) * math.sin(v / 71 + 0.5 * ph) * liso(60, 260, r)
    h += 3 * math.sin(u / 140 + ph) * math.sin(v / 120) * liso(R0 - 200, R0 + 100, r)
    vs = vc(US, ph)
    h -= 30 * math.exp(-((u - US) / 70) ** 2 - ((v - vs) / 80) ** 2)
    if u > UH - 60:
        d = abs(v - vc(u, ph)) / WC
        h -= prof(u) * (1 - liso(0.5, 1.0, d))
    return h


def hmax_col(alto_columna):
    return 130.0 + 300.0 * max(0.0, min(1.0, alto_columna))


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    fz = p.get("fase", "correr")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)),
         "tamano": float(p.get("tamano", 1)), "fase": fz if fz in FASES else "correr",
         "alto_columna": min(1.0, max(0.0, float(p.get("alto_columna", 0.7)))),
         "densidad_nube": min(1.0, max(0.0, float(p.get("densidad_nube", 0.8)))),
         "contraste": min(1.0, max(0.0, float(p.get("contraste", 1)))),
         "semilla": int(p.get("semilla", 1))}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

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
        return (D + alto(u, v, ph) - 0.8) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 141, 61, f, pol)]
    hc = hmax_col(r["alto_columna"])
    sitios = {
        "crater": (UC, VCO, 12.0, 0.9),
        "columna": (UC, VCO, 30.0 + 0.55 * hc, 0.8),
        "base": (UBASE, max(-WV + 4, vc(UBASE, ph)), 10.0, 0.8),
        "nube": (UBASE - 40, max(-WV + 4, vc(UBASE - 40, ph)), 125.0, 0.7),
        "cauce": (UBASE, vc(UBASE, ph), 1.0, 0.7),
        "pie": (UPIE, vc(UPIE, ph), 4.0, 0.6),
        "centro": (UCEN, -WV + 2, 20.0, 0.5),
    }
    r["_lugares"] = {}
    for i, (u, v, sobre, peso) in sitios.items():
        x, y = mundo(u, v)
        # `lev` va SOBRE el suelo que ya incluye el relieve que esta pieza publica (`_alturas`): solo lo que sube sobre la tapa
        lev = sobre + (max(0.0, cono(u, v)[0] - alto(u, v, ph)) if i in ("crater", "columna") else 0.0)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": round(lev * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (de la cumbre al pie)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
