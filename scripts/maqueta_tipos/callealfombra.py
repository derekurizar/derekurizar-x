"""Pieza «callealfombra»: una calle GENÉRICA con su alfombra de aserrín de principio a fin (marcar, base, rociar, moldes,
terminada, deshecha). Dos fondos: `colonial` (empedrado, banquetas, fachadas bajas de colores con rejas de hierro, sacos en
la banqueta y una familia que trabaja) y `avenida` (una avenida ancha cerrada a los carros, una franja larguísima y
muchos grupos, cada uno en su tramo). Sin lugar real ni nombre: lo que la fuente no describe queda genérico.
Arranca en `lugar` (el INICIO de la alfombra, al centro de la calle) y corre `largo_m` hacia `rumbo`
(u: a lo largo de la alfombra; v: a su izquierda). Todo en METROS locales (u, v); la misma traza vive en
video/maqueta/piezas/callealfombra.js (MAQ.CALLEALFOMBRA.traza).

- `_recorte` (con `suelo: true`): la huella de la calle (calzada y banquetas); `calles` y los suelos de la receta no se
  dibujan dentro.
- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): inicio, fin, centro (el tramo de los moldes, el que
  se ve de cerca), guarda (la guarda de ese tramo), esquinera (una de sus esquinas) y sacos (los sacos de la banqueta).
Resuelta: {x, y, rumbo, fondo, largo_m, ancho_m, personas, mujeres, agentes, limpieza, faroles, colores, fase_inicial,
avance, semilla, usa}."""
import math

FASES = ["marcar", "base", "rociar", "moldes", "terminada", "deshecha"]


def traza(fondo, L, W):
    """La misma cuenta que el .js: ancho de la calzada, de la banqueta, largo de un tramo y el tramo central."""
    colonial = fondo != "avenida"
    Wc = max(W + 3.5, 7.5) if colonial else max(W + 12.0, 18.0)
    bw = 1.3 if colonial else 3.2
    Lt = min(6.0, max(1.5, 0.9 * W))
    NT = max(1, int(round(L / Lt)))
    Lt = L / NT
    jC = min(NT - 1, int((min(L / 2.0, 16.0)) / Lt))
    return {"Wc": Wc, "bw": bw, "Lt": Lt, "NT": NT, "jC": jC, "uC": (jC + 0.5) * Lt}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    L = min(4000.0, max(4.0, float(p["largo_m"])))
    W = min(8.0, max(1.0, float(p["ancho_m"])))
    fondo = str(p.get("fondo", "colonial"))
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "fondo": fondo, "largo_m": L,
         "ancho_m": W, "personas": int(p["personas"]), "mujeres": float(p["mujeres"]), "agentes": int(p["agentes"]),
         "limpieza": bool(p["limpieza"]), "faroles": bool(p["faroles"]), "colores": int(p["colores"]),
         "fase_inicial": str(p["fase_inicial"]), "avance": float(p["avance"]), "semilla": int(p["semilla"]),
         "usa": ["persona", "mujer"]}
    if r["fase_inicial"] not in FASES:
        raise X.m3.Falla("M3D2", f"{que}: fase_inicial «{r['fase_inicial']}» no es una de {', '.join(FASES)}")
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    T = traza(fondo, L, W)
    va = T["Wc"] / 2 + T["bw"]
    hu = [mundo(u, v) for u, v in ((-15, -va), (L + 15, -va), (L + 15, va), (-15, va))]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in hu for c in q], "suelo": True}]
    uC, Lt = T["uC"], T["Lt"]
    g = min(0.6, max(0.2, 0.14 * W))
    lug = {"inicio": ("Inicio de la alfombra", (0.0, 0.0), 0.6),
           "fin": ("Fin de la alfombra", (L, 0.0), 0.5),
           "centro": ("La alfombra", (uC, 0.0), 0.9),
           "guarda": ("Guarda", (uC, W / 2 - g / 2), 0.5),
           "esquinera": ("Esquinera", (uC - Lt / 2 + g, W / 2 - g * 1.5), 0.4),
           "sacos": ("Sacos", (uC + 1.5, T["Wc"] / 2 + T["bw"] * 0.5), 0.5)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    T = traza(pz.get("fondo", "colonial"), pz.get("largo_m", 32), pz.get("ancho_m", 4))
    a = math.radians(pz.get("rumbo", 0))
    return pz["x"] + T["uC"] * math.cos(a), pz["y"] + T["uC"] * math.sin(a)


def huella_m(pz):
    """Medio largo (a lo largo de la calle), medio ancho (m) y el rumbo en radianes."""
    T = traza(pz.get("fondo", "colonial"), pz.get("largo_m", 32), pz.get("ancho_m", 4))
    return pz.get("largo_m", 32) / 2 + 15, T["Wc"] / 2 + T["bw"] + 8, math.radians(pz.get("rumbo", 0))
