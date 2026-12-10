"""Pieza «callenocturna»: una cuadra GENÉRICA de vida nocturna de la capital (sin marcas, nombres ni texto), con 4–6 locales
seguidos a lo largo de una acera, centrada en `lugar` (el pie de las fachadas, al medio) y orientada por `rumbo` (u: de las
fachadas hacia la calle; v: a su izquierda). Todo en METROS locales (u, v) × `tamano`; la misma traza vive en
video/maqueta/piezas/callenocturna.js (MAQ.CALLENOCTURNA.plan).

- `_recorte` (con `suelo: true`): la huella de la cuadra (fachadas, acera, calle y la acera de enfrente); `calles` y los
  suelos de la receta no se dibujan dentro.
- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): club (la puerta), fila, terraza, acera, calle (el
  carril por donde pasa la patrulla) y, con `patrulla`, patrulla (donde pasa frente al centro o donde está estacionada).
Resuelta: {x, y, rumbo, tamano, locales, gente, fila, guardias, patrulla, patrulla_modo, patrulla_t, balizas, semilla, usa}.
Nunca dibuja un arma, un herido ni un hecho violento."""
import math

ORDEN = ["bar", "terraza", "club", "bar", "barra", "bar"]
ANCHO = [7.4, 10.0, 9.4, 8.0, 6.6, 7.2]
H0, UA = 0.15, 5.2
UC = UA + 12
PROF = 11


def plan(n):
    n = max(4, min(6, int(n)))
    lt = sum(ANCHO[:n])
    v = -lt / 2
    locales = []
    for i in range(n):
        locales.append({"tipo": ORDEN[i], "v0": v, "v1": v + ANCHO[i]})
        v += ANCHO[i]
    club = next(L for L in locales if L["tipo"] == "club")
    ter = next(L for L in locales if L["tipo"] == "terraza")
    return {"LT": lt, "VA": lt / 2 + 8, "puerta": (club["v0"] + club["v1"]) / 2, "terraza": (ter["v0"] + ter["v1"]) / 2}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "locales": int(p["locales"]), "gente": int(p["gente"]), "fila": int(p["fila"]), "guardias": int(p["guardias"]),
         "patrulla": bool(p["patrulla"]), "patrulla_modo": str(p["patrulla_modo"]), "patrulla_t": float(p["patrulla_t"]),
         "balizas": bool(p["balizas"]), "semilla": int(p["semilla"]), "usa": ["persona", "carro"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    P = plan(r["locales"])
    va = P["VA"]
    hu = [mundo(u, v) for u, v in ((-PROF, -va), (UC + 4.2, -va), (UC + 4.2, va), (-PROF, va))]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in hu for c in q], "suelo": True}]
    lug = {"club": ("Puerta del club", (0.6, P["puerta"]), 0.8, 1.2),
           "fila": ("La fila", (0.95, P["puerta"] + 2.6), 0.6, 1.0),
           "terraza": ("La terraza", (1.6, P["terraza"]), 0.7, 1.2),
           "acera": ("La acera", (2.5, 0.0), 0.6, 1.5),
           "calle": ("La calle", (UA + 4.4, 0.0), 0.5, 0.0)}
    if r["patrulla"]:
        lug["patrulla"] = ("Patrulla", (UA + 1.25, P["puerta"] - 8) if r["patrulla_modo"] == "estacionada" else (UA + 4.4, 0.0), 0.6, 1.0)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        lu = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            lu["lev"] = round(lev * k, 3)
        r["_lugares"][i] = lu
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de la acera), medio ancho (m) y el rumbo en radianes (hacia la calle)."""
    k = pz.get("tamano", 1)
    P = plan(pz.get("locales", 5))
    return P["VA"] * k, (UC + 4.2 + PROF) / 2 * k, math.radians(pz.get("rumbo", 0))
