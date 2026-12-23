"""Pieza «volcanescorte»: dos estratovolcanes genéricos vecinos cortados por la mitad en un mismo bloque-diagrama (esquema,
no a escala), centrado en `lugar` y orientado por `rumbo` (u: del ACTIVO al DORMIDO; v: hacia el fondo del bloque; la cara
del corte es v = 0 y pasa por los dos cráteres). METROS de maqueta × `tamano`; z = altura sobre el llano del bloque
(negativa hacia abajo); el bloque baja hasta −D y se apoya en el suelo del mundo (la tapa queda D más arriba).

- El ACTIVO (u = UA): conducto abierto desde una cámara somera (una lente inclinada) hasta el cráter; gas que sube.
- El DORMIDO (u = UD): roca de otro tono, conductos viejos rellenos de bloques y cavidades, sin cámara.
- La pieza PUBLICA su relieve (`_alturas`: la tapa de la mitad de atrás, con los dos conos) y sus lugares (con `lev`):
  activo-crater, activo-conducto, activo-camara, dormido-crater, dormido-conductos y suelo (los del corte, 4 m delante de
  la cara). La misma cuenta vive en video/maqueta/piezas/volcanescorte.js (perfil de los conos, conducto, cámara).
Con `pueblos`, `milpas` y `bosque` (defecto 0: como era) las faldas viven: pueblos en la falda norte del dormido, milpas y
bosque; publica además dormido-falda, activo-falda, dormido-pueblos y pueblo-1…pueblo-N.
Resuelta: {x, y, rumbo, tamano, viento, gas, magma, abrir, conductos, semilla, fondo, pueblos, milpas, bosque, contraste}.
Con `contraste` (defecto 0: como era) los estratos, los conductos viejos, las cavidades y las faldas se separan con trazo claro."""
import math

from maqueta_tipos import _relieve as RL

L, WV, D = 1050.0, 650.0, 720.0                  # el bloque (m de maqueta): u de −L a L, v de 0 a WV, D de hondo
UA, RA, HA, RCA = -470.0, 450.0, 560.0, 0.085    # el activo: centro, radio, alto, cráter (fracción del radio)
UD, RD, HD, RCD = 500.0, 470.0, 520.0, 0.07      # el dormido
UCAM, ZCAM = UA + 70.0, -430.0                   # la cámara somera del activo (centro de la lente)
# los pueblos de la falda norte del dormido (x: fracción del radio, th: ángulo desde +u hacia +v, f: tamaño); la misma tabla
# vive en video/maqueta/piezas/volcanescorte.js (PUEBLOS)
PUEBLOS = [(0.70, 1.20, 1.0), (0.80, 0.55, 0.8), (0.78, 1.95, 0.85), (0.90, 2.45, 0.7)]


def polar_d(x, th):
    return UD + x * RD * math.cos(th), x * RD * math.sin(th)


def polar_a(x, th):
    return UA + x * RA * math.cos(th), x * RA * math.sin(th)


def perfil_a(x):
    if x >= 1:
        return 0.0
    if x < RCA:
        return (1 - RCA) ** 1.5 - 0.10 * (1 - (x / RCA) ** 2)
    return (1 - x) ** 1.5


def perfil_d(x):
    if x >= 1:
        return 0.0
    if x < RCD:
        return (1 - RCD) ** 1.35 - 0.05 * (1 - (x / RCD) ** 2)
    return (1 - x) ** 1.35


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def llano(u, v, ph):
    return 10.0 * math.sin(u / 170.0 + ph) * math.sin(v / 130.0 + 1.3 * ph)


def alto(u, v, ph):
    """La tapa (m sobre el llano): el llano y los dos conos (sin las costillas, que el motor añade)."""
    h = llano(u, v, ph)
    xa = math.hypot(u - UA, v) / RA
    xd = math.hypot(u - UD, v) / RD
    return max(h, h + HA * perfil_a(xa), h + HD * perfil_d(xd))


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)), "tamano": float(p.get("tamano", 1)),
         "viento": float(p.get("viento", 30)), "gas": float(p.get("gas", 1)), "magma": float(p.get("magma", 1)),
         "abrir": bool(p.get("abrir", False)), "conductos": int(p.get("conductos", 4)), "semilla": int(p.get("semilla", 1)),
         "fondo": str(p.get("fondo") or "liso"), "pueblos": max(0, min(4, int(p.get("pueblos", 0)))),
         "milpas": max(0.0, min(1.0, float(p.get("milpas", 0)))), "bosque": max(0.0, min(1.0, float(p.get("bosque", 0)))),
         "contraste": max(0.0, min(1.0, float(p.get("contraste", 0))))}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    esq = [mundo(-L, 0), mundo(L, 0), mundo(L, WV), mundo(-L, WV)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        u, v = local(x, y)
        if u < -L - 1 or u > L + 1 or v < -1 or v > WV + 1:
            return 0.0
        return (D + alto(u, max(0.0, v), ph)) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 97, 61, f, pol)]
    borde_a = HA * perfil_a(RCA) + 15
    borde_d = HD * perfil_d(RCD) + 15
    sitios = {
        "activo-crater": (UA, 2.0, borde_a, "Cráter del activo", 0.8),
        "activo-conducto": (UA + 20, -4.0, 0.30 * HA, "Conducto abierto", 0.7),
        "activo-camara": (UCAM, -4.0, ZCAM, "Cámara somera", 0.7),
        "dormido-crater": (UD, 2.0, borde_d, "Cráter del dormido", 0.8),
        "dormido-conductos": (UD, -4.0, -170.0, "Conductos viejos", 0.7),
        "suelo": (0.0, -4.0, 0.0, "El llano entre los dos", 0.5),
    }
    # las faldas: la del dormido (norte, media), la baja del activo y los pueblos (el centro de los que hay; sin pueblos, el
    # sitio del primero)
    fu, fv = polar_d(0.62, 1.57)
    au, av = polar_a(0.84, 2.2)
    n = r["pueblos"]
    sitios["dormido-falda"] = (fu, fv, alto(fu, fv, ph) + 8, "La falda del dormido", 0.7)
    sitios["activo-falda"] = (au, av, alto(au, av, ph) + 8, "La falda baja del activo", 0.6)
    pts = [polar_d(x, th) for x, th, _ in PUEBLOS[:max(1, n)]]
    pu, pv = sum(q[0] for q in pts) / len(pts), sum(q[1] for q in pts) / len(pts)
    sitios["dormido-pueblos"] = (pu, pv, alto(pu, pv, ph) + 20, "Los pueblos de la falda", 0.9)
    for i, (x, th, _) in enumerate(PUEBLOS[:n]):
        u, v = polar_d(x, th)
        sitios["pueblo-%d" % (i + 1)] = (u, v, alto(u, v, ph) + 20, "Pueblo %d de la falda" % (i + 1), 0.6)
    r["_lugares"] = {}
    for i, (u, v, z, nombre, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round((D + z) * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del activo al dormido)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
