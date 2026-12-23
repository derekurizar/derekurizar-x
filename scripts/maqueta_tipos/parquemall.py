"""Pieza «parquemall»: el ESCENARIO de cerca del parque al aire libre de un centro comercial (GENÉRICO: composición no
confirmada), en metros reales × tamano, centrado en `lugar` y orientado por `rumbo` (u: hacia el rumbo; v: a su izquierda,
hacia la fachada). El lote mide 104 × 64 m (u −52…52, v −34…30) y detrás, de v 30 a 50, el edificio con la fachada de
vidrio (23 m). La fuente queda al centro (0, 2), los juegos adelante a la derecha (u 22…44), el pet park adelante a la
izquierda (u −46…−24), los fire pits a los lados (±36, 8), las terrazas de los restaurantes al pie de la fachada.

Publica sus LUGARES (parque, fuente, juegos, petpark, firepits, firepits_este, terrazas, terrazas_este, senderos,
fachada, portal, petpark-puerta, petpark-dentro), los caminos «<id>.sendero» (el sendero en lazo que recorre la gente) y
«<id>.sendero-pet» (de la plaza de la fuente por el lazo hasta la puerta del pet park y adentro: termina en «petpark-dentro»)
y su huella (`_recorte`).
Resuelta: {x, y, rumbo, tamano, bailar, gente, ninos, perros, mesas, personajes, semilla, usa}.
La misma geometría vive en video/maqueta/piezas/parquemall.js."""
import math

from maqueta_tipos.esquema import cadena

LUGARES = {"parque": ("Parque", 0.0, -6.0, 0.0, 1.0), "fuente": ("Fuente", 0.0, 2.0, 1.0, 0.9),
           "juegos": ("Juegos infantiles", 33.0, -17.0, 1.0, 0.8), "petpark": ("Pet park", -35.0, -16.0, 0.8, 0.8),
           "firepits": ("Fire pits", -36.0, 8.0, 0.8, 0.6), "firepits_este": ("Fire pits del este", 36.0, 8.0, 0.8, 0.5),
           "terrazas": ("Terrazas", -30.0, 24.5, 1.2, 0.7), "terrazas_este": ("Terrazas del este", 30.0, 24.5, 1.2, 0.6),
           "senderos": ("Senderos", -20.0, -8.0, 0.5, 0.5), "fachada": ("Fachada", 0.0, 30.0, 12.0, 0.7),
           "portal": ("Acceso", 0.0, 30.0, 4.0, 0.5),
           "petpark-puerta": ("Puerta del pet park", -35.0, -5.0, 0.8, 0.6),
           "petpark-dentro": ("Dentro del pet park", -35.0, -11.0, 0.5, 0.5)}
# el sendero en lazo (la misma lista que LAZO en parquemall.js)
LAZO = [(0, -28), (-11, -26), (-18, -17), (-20, -4), (-28, 1), (-40, 0), (-48, 6), (-45, 14.5), (-30, 16.5), (-14, 16.5),
        (0, 16.5), (14, 16.5), (30, 16.5), (45, 14.5), (48, 6), (40, 0), (28, 1), (20, -4), (18, -17), (11, -26), (0, -28)]
# el camino que entra al pet park: de la plaza de la fuente por el lazo hasta la puerta y adentro (SENDERO_PET en el .js)
SENDERO_PET = [(-9, -2), (-20, -4), (-28, 1), (-35, 0.4), (-35, -5), (-35, -11)]
HUELLA = [(-53.0, -35.0), (53.0, -35.0), (53.0, 50.0), (-53.0, 50.0)]
ADULTOS = ["vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "universitario", "ejecutiva", "ejecutivo",
           "anciana", "anciano", "oficinista"]
NINOS = ["nino", "nina"]
COMENSALES = ["ejecutiva", "ejecutivo", "vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "oficinista",
              "anciana"]


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0) or 0),
         "tamano": float(p.get("tamano", 1) or 1), "bailar": float(p.get("bailar", 1)), "gente": int(p.get("gente", 16)),
         "ninos": int(p.get("ninos", 8)), "perros": int(p.get("perros", 5)), "mesas": int(p.get("mesas", 16)),
         "personajes": bool(p.get("personajes", True)), "semilla": int(p.get("semilla", 1))}
    usa = set()
    if r["gente"] or r["ninos"] or r["mesas"]:
        usa.add("persona")
    if r["perros"]:
        usa.add("perro")
    if r["personajes"]:
        if r["gente"]:
            usa.update(ADULTOS)
            usa.update(NINOS)
        if r["ninos"]:
            usa.update(NINOS)
        if r["mesas"]:
            usa.update(COMENSALES)
    if usa:
        r["usa"] = sorted(usa)
    a = math.radians(r["rumbo"])
    ux, uy, k = math.cos(a), math.sin(a), r["tamano"] / um

    def W(u, v):
        return [round(r["x"] + (u * ux - v * uy) * k, 3), round(r["y"] + (u * uy + v * ux) * k, 3)]

    r["_lugares"] = {}
    for kk, (nom, u, v, lev, peso) in LUGARES.items():
        x, y = W(u, v)
        r["_lugares"][kk] = {"nombre": nom, "x": x, "y": y, "peso": peso, "lev": round(lev * k, 2)}
    r["_caminos"] = {p["id"] + ".sendero": cadena([W(u, v) for u, v in LAZO]),
                     p["id"] + ".sendero-pet": cadena([W(u, v) for u, v in SENDERO_PET])}
    r["_recorte"] = [{"poligono": [c for q in HUELLA for c in W(*q)]}]
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return 53 * k, 42 * k, math.radians(pz.get("rumbo", 0))
