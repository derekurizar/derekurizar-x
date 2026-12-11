"""Pieza «trailerhacinado»: un tractocamión genérico (sin marca, color ni rótulo) con su remolque cerrado tipo caja seca,
sobre su tramo de carretera de montaña tropical o en un llano seco junto a un patio de autos amontonados. Con `corte`, el
costado izquierdo del remolque se abate hacia afuera y deja ver a la gente de pie, apretada (cantidad ilustrativa).

Marco local (METROS × `tamano`): f hacia `rumbo` (hacia donde mira la cabina), l a su izquierda (el costado que se abre),
h sobre el suelo. El centro del camión completo (de la defensa a la puerta trasera) queda en `lugar`.
La pieza PUBLICA:
- `_lugares` (también «<id>.<lugar>», con `lev` en unidades sobre el suelo): cabina, remolque (el centro del costado que se
  abre), puerta (las puertas traseras), carretera (el carril de enfrente, por donde pasa un actor).
- `_caminos`: «<id>.carril» (el carril contrario de la carretera, o la calle del patio) para un actor que pase.
La misma geometría vive en video/maqueta/piezas/trailerhacinado.js (constantes con el mismo nombre)."""
import math

from maqueta_tipos.esquema import cadena

SH = 2.75          # del origen de la geometría al centro del camión completo (f)
F_CAB = 5.6        # la cabina
F_REM = -5.9       # el centro del remolque
F_PUE = -14.1      # las puertas traseras
RC = {"carretera_montana": 1.9, "patio_autos": 13.0}     # el eje de la carretera (l)
LANE = {"carretera_montana": 3.65, "patio_autos": 15.0}   # el carril de enfrente (l), por donde pasa un actor


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    ent = p.get("entorno") or "carretera_montana"
    det = p.get("detener_t")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "entorno": ent, "corte": float(p["corte"]), "gente": int(p["gente"]), "fase": float(p["fase"]),
         "detener_t": None if det is None else float(det), "intermitentes": bool(p["intermitentes"]),
         "calor": bool(p["calor"]), "frio": bool(p["frio"]), "respiraderos": bool(p["respiraderos"]),
         "semilla": int(p["semilla"]), "usa": ["persona"],
         "personajes": bool(p.get("personajes", True))}
    if r["personajes"]:   # m849: la gente de la biblioteca (design/personajes/)
        r["usa"] = ["migrante_joven", "migrante_mujer", "migrante_mayor", "joven_urbano", "vecino_urbano", "vecina_urbana", "campesino", "persona"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(f, ll):
        f = f + SH
        return [r["x"] + (f * ux - ll * uy) * k, r["y"] + (f * uy + ll * ux) * k]

    lug = {"cabina": ("Cabina", (F_CAB, 0.0), 2.4, 0.6), "remolque": ("Remolque", (F_REM, 1.3), 2.6, 0.8),
           "puerta": ("Puerta", (F_PUE - 0.3, 0.0), 2.6, 0.5), "carretera": ("Carretera", (F_REM, LANE[ent]), 0.0, 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (f, ll), lev, peso) in lug.items():
        x, y = mundo(f, ll)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 3)}
    r["_caminos"] = {p["id"] + ".carril": cadena([mundo(f, LANE[ent]) for f in range(190, -191, -10)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de f) y medio ancho (m) del camión, y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return 11.5 * k, 1.4 * k, math.radians(pz.get("rumbo", 0))
