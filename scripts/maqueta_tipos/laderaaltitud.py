"""Pieza «laderaaltitud»: un bloque-diagrama genérico de una ladera larga en corte (esquema, no a escala), centrado en
`lugar` y orientado por `rumbo` (u: de lo alto a lo bajo, ladera abajo; v: a lo largo del contorno). Todo en METROS de
maqueta × `tamano`; s = u + L es la distancia desde lo alto (0 → 6000 m), z la altura sobre la base del bloque.

- EL BLOQUE: s de 0 (la cresta, arriba) a S (el pie, abajo), v de −WV (la CARA del frente) a +WV, D de hondo bajo z = 0.
  Se apoya en el suelo del mundo. El desnivel dibujado (700 m × EXV) es de esquema, no una medida.
- Las franjas, de arriba abajo: el BOSQUE NUBOSO dentro del LINDERO (s < LIN), la CARRETERA por el borde (s ≈ SCAR), la
  FINCA DE HELECHO con bosque ralo y degradado (s de 1700 a 2750) y la ZONA BAJA (parcelas, parches de bosque, un camino,
  casas); el parche del barranco (s ≈ SB, v ≈ VB) es denso y rocoso.
- PUBLICA su relieve (`_alturas`: la tapa del bloque) y sus lugares: percha, comedero, lindero, finca-helecho, zona-baja.
La misma cuenta vive en video/maqueta/piezas/laderaaltitud.js (`alto`, `scar`, `vcam`).
Resuelta: {x, y, rumbo, tamano, frutos_arriba, nubes, casas_abajo, semilla}."""
import math

from maqueta_tipos import _relieve as RL

S, L, WV, D = 6000.0, 3000.0, 900.0, 160.0
EXV, Z0 = 2.0, 40.0
DZ = 700.0 * EXV
LIN, SCAR, SB, VB = 1600.0, 1680.0, 5700.0, 300.0
# (s, v, peso, lev en m sobre la tapa): la percha y el comedero en el dosel; la zona baja en el parche del barranco
SITIOS = {"percha": (260.0, -60.0, 0.8, 26.0), "comedero": (1450.0, 120.0, 0.7, 22.0), "lindero": (LIN, 0.0, 0.6, 0.0),
          "finca-helecho": (2200.0, 200.0, 0.7, 0.0), "zona-baja": (SB, VB - 60.0, 0.8, 18.0)}
NOMBRES = {"percha": "Percha", "comedero": "Comedero", "lindero": "Lindero", "finca-helecho": "Finca de helecho",
           "zona-baja": "Zona baja"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def scar(v, ph):
    """La carretera por el borde de la reserva: su s a lo largo de v."""
    return SCAR + 35 * math.sin(v / 260 + ph)


def vcam(s, ph):
    """El camino de la zona baja: su v a lo largo de s."""
    return -430 + 170 * math.sin(s / 650 + ph)


def alto(s, v, ph):
    """La altura (m sobre la base del bloque) en (s, v): la misma cuenta que el módulo."""
    f = min(1.0, max(0.0, s / S))
    h = Z0 + DZ * (1 - f) ** 1.6
    b = math.sin(math.pi * min(1.0, f * 1.15))
    h += 30 * math.sin(v / 310 + ph) * b + 14 * math.sin(v / 127 + s / 530 + 2 * ph) * b
    q = (0.5 + 0.5 * math.cos(v / 240 + 0.35 * math.sin(s / 420) + ph)) ** 8
    h -= q * 50 * math.sin(math.pi * min(1.0, f * 1.25))
    # la cresta redondeada arriba
    h -= 18 * (1 - liso(0, 260, s))
    # el escarpe rocoso y el barranco del parche de abajo
    e = liso(4900, 5400, s)
    dv = (v - VB) / 280
    h += 55 * math.exp(-dv * dv) * e
    dr = (v - (VB + 25 * math.sin(s / 160))) / 38
    h -= 62 * math.exp(-dr * dr) * e
    # la carretera: una banca casi plana a lo ancho
    dc = (s - scar(v, ph)) / 22
    h += (alto0(scar(v, ph), v, ph) - h) * 0.85 * math.exp(-dc * dc) if abs(dc) < 4 else 0.0
    return h


def alto0(s, v, ph):
    """La ladera sin la banca de la carretera (para nivelarla)."""
    f = min(1.0, max(0.0, s / S))
    h = Z0 + DZ * (1 - f) ** 1.6
    b = math.sin(math.pi * min(1.0, f * 1.15))
    h += 30 * math.sin(v / 310 + ph) * b + 14 * math.sin(v / 127 + s / 530 + 2 * ph) * b
    q = (0.5 + 0.5 * math.cos(v / 240 + 0.35 * math.sin(s / 420) + ph)) ** 8
    h -= q * 50 * math.sin(math.pi * min(1.0, f * 1.25))
    return h


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "frutos_arriba": float(p["frutos_arriba"]), "nubes": bool(p["nubes"]), "casas_abajo": int(p["casas_abajo"]),
         "semilla": int(p["semilla"])}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

    def mundo(s, v):
        u = s - L
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy + L, -dx * uy + dy * ux

    esq = [mundo(0, -WV), mundo(S, -WV), mundo(S, WV), mundo(0, WV)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        s, v = local(x, y)
        if s < -1 or s > S + 1 or abs(v) > WV + 1:
            return 0.0
        return (D + alto(s, v, ph)) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 181, 181, f, pol)]
    r["_lugares"] = {}
    for i, (s, v, peso, lev) in SITIOS.items():
        x, y = mundo(s, v)
        lg = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            lg["lev"] = round(lev * k, 2)
        r["_lugares"][i] = lg
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (ladera abajo)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
