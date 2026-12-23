"""Pieza «laderacafe»: una montaña genérica de café cortada como bloque-diagrama (esquema, no a escala, sin lugar real),
centrada en `lugar` y orientada por `rumbo` (u: del pie a la cumbre; v: a lo ancho). Todo en METROS de maqueta × `tamano`;
z es la altura de maqueta sobre el pie del bloque.

- LA ALTITUD: cada punto tiene su altitud en msnm (`altitud(u, v)`: del pie, ALT0 = 300, a la cumbre, `alto_m`) y su
  altura de maqueta z = (altitud − ALT0) × KZ (una exageración de esquema, la misma en toda la montaña: las marcas 400,
  1000, 1100 y 1400 quedan donde dice la escala).
- EL BLOQUE: u de −L (el pie) a +L (la espalda de la montaña), v de −WV (la CARA del frente, el corte) a +WV, D de hondo
  bajo el pie. Se apoya en el suelo del mundo.
- PUBLICA su relieve (`_alturas`) y sus lugares: pie, m400, m1000, m1100, m1400 (las marcas de la escala vertical, con
  `lev`), limite (la franja 1000–1100 en la ladera), cumbre, banda-noche, banda-dia y hueco (entre las dos bandas, con
  `lev`; en la fase «antes»).
La misma cuenta vive en video/maqueta/piezas/laderacafe.js (`altitud`, `zAlt`, `uDe`)."""
import math

from maqueta_tipos import _relieve as RL

L, WV, D = 560.0, 300.0, 70.0
ALT0, KZ, UC = 300.0, 0.42, 290.0
UREGLA = -L - 40.0                     # la escala vertical, delante del pie
MARCAS = (400, 1000, 1100, 1400)
ON0, OD0 = 34.0, 122.0                 # las bandas sobre la ladera (m de maqueta) en la fase «antes»
NOMBRES = {"pie": "Pie de la montaña", "m400": "400 msnm", "m1000": "1,000 msnm", "m1100": "1,100 msnm",
           "m1400": "1,400 msnm", "limite": "Franja 1,000–1,100", "cumbre": "Cumbre", "banda-noche": "Banda de la noche",
           "banda-dia": "Banda del día", "hueco": "Entre las bandas"}


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def alt_u(u, A):
    """La altitud (msnm) del perfil a lo largo de u, sin el relieve fino."""
    if u <= UC:
        f = min(1.0, max(0.0, (u + L) / (UC + L)))
        g = 0.5 * f + 0.5 * (0.5 - 0.5 * math.cos(math.pi * f))
        return ALT0 + (A - ALT0) * g
    f = min(1.0, (u - UC) / (L - UC))
    return A - 240.0 * (0.5 - 0.5 * math.cos(math.pi * f))


def altitud(u, v, A, ph):
    """La altitud (msnm) en (u, v): la misma cuenta que el módulo."""
    f = min(1.0, max(0.0, (u + L) / (2 * L)))
    s = math.sin(math.pi * f)
    q = (0.5 + 0.5 * math.cos(v / 46 + 0.5 * math.sin(u / 90) + ph)) ** 6
    return alt_u(u, A) + 22 * math.sin(v / 95 + ph) * math.sin(u / 160 + 2 * ph) * s - 38 * q * s


def z_alt(a):
    return (a - ALT0) * KZ


def u_de(a, A):
    """Dónde (u) el perfil llega a la altitud a, del pie a la cumbre."""
    lo, hi = -L, UC
    for _ in range(40):
        m = (lo + hi) / 2
        if alt_u(m, A) < a:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "alto_m": float(p["alto_m"]), "sombra": float(p["sombra"]), "casas": int(p["casas"]),
         "bandas": bool(p["bandas"]), "antes": float(p["antes"]), "clima2012": float(p["clima2012"]),
         "roya": float(p["roya"]), "perdida": float(p.get("perdida", 0) or 0),
         "gente_fincas": float(p.get("gente_fincas", 0) or 0), "semilla": int(p["semilla"])}
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    A = r["alto_m"]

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
        return (D + z_alt(altitud(u, v, A, ph))) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 141, 61, f, pol)]
    lug = {}

    def poner(i, u, v, peso, lev=None):
        x, y = mundo(u, v)
        g = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev is not None:
            g["lev"] = round(lev * k, 2)
        lug[i] = g

    poner("pie", -L + 50, 0.0, 0.6)
    for m in MARCAS:
        poner("m%d" % m, UREGLA, -WV, 0.7, D + z_alt(m))
    ul = u_de(1050, A)
    poner("limite", ul, 0.0, 0.7)
    poner("cumbre", UC, 0.0, 0.8)
    ub = u_de(850, A)
    zb = z_alt(alt_u(ub, A))
    poner("banda-noche", ub, -WV, 0.6, D + zb + ON0)
    poner("banda-dia", ub, -WV, 0.6, D + zb + OD0)
    poner("hueco", ub, -WV, 0.7, D + zb + (ON0 + OD0) / 2)
    r["_lugares"] = lug
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del pie a la cumbre)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
