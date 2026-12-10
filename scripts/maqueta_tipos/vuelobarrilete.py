"""Pieza «vuelobarrilete»: un campo abierto (una cancha genérica) donde un grupo eleva un barrilete MEDIANO: el lienzo
redondo de papel de china con sus flecos y su forro, la cola larga de retazos trenzados con pita, el lazo de los que corren
y los frenos de pita que llegan a las manos del grupo; el público mira de lejos y, al fondo, gigantes de pie sobre parales.
Centrada en `lugar` (donde el barrilete descansa sostenido) y orientada por `rumbo` (u: hacia donde corren con el lazo;
v: a su izquierda). Todo en METROS (una maqueta, no a escala).

- `_recorte` (con `suelo: true` y `hueco: true`, radio `radio_suelo_m`): la huella del campo; las calles y los suelos de la
  receta no se dibujan dentro y el suelo del mundo se descarta ahí (si no, el disco liso del recorte tapaba el piso propio
  de tierra pisada: el pavimento gris de la receta `campo`).
- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): barrilete, aire, vuelo, cola, lazo, corredores, grupo,
  publico, gigantes. La misma traza vive en video/maqueta/piezas/vuelobarrilete.js (U_R0, CARRERA, EL1, PUBLICO).
Resuelta: {x, y, rumbo, suelo, radio_suelo_m, diametro_m, sostienen, corren, largo_cola_m, gigantes, publico, correr, elevar, frenos, caer,
semilla, usa}."""
import math

R_CAMPO = 125.0
SUELOS = ("tierra", "pasto")
U_R0, CARRERA, EL1 = 4.0, 20.0, math.radians(40)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    g = lambda k, d: p.get(k, d) if p.get(k) is not None else d
    suelo = g("suelo", "tierra")
    if suelo not in SUELOS:
        raise X.m3.Falla("M3D2", "%s → suelo «%s»: uno de %s" % (que, suelo, ", ".join(SUELOS)))
    rs = float(g("radio_suelo_m", R_CAMPO))
    if not 80 <= rs <= R_CAMPO:
        raise X.m3.Falla("M3D2", "%s → radio_suelo_m %.0f fuera de [80, %.0f]" % (que, rs, R_CAMPO))
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(g("rumbo", 0)), "suelo": suelo, "radio_suelo_m": rs,
         "diametro_m": float(g("diametro_m", 4.5)), "sostienen": int(g("sostienen", 13)), "corren": int(g("corren", 4)),
         "largo_cola_m": float(g("largo_cola_m", 12)), "gigantes": int(g("gigantes", 2)), "publico": int(g("publico", 90)),
         "correr": float(g("correr", 0)), "elevar": float(g("elevar", 0)), "frenos": float(g("frenos", 0)),
         "caer": float(g("caer", 0)), "semilla": int(g("semilla", 1)), "usa": ["persona", "mujer"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    R = r["diametro_m"] / 2
    h0 = R + 0.5
    u_fin = U_R0 + CARRERA
    lz = math.hypot(u_fin, h0 - 1.0)
    u_aire, h_aire = u_fin - lz * math.cos(EL1), 1.0 + lz * math.sin(EL1)
    r["_recorte"] = {"x": r["x"], "y": r["y"], "r": round(rs * k, 2), "suelo": True, "hueco": True}
    lug = {"barrilete": ("Barrilete", (0.0, 0.0), h0, 0.9), "aire": ("Barrilete en el aire", (u_aire, 0.0), h_aire, 0.9),
           "vuelo": ("Vuelo", (9.0, 0.0), 7.0, 0.6), "cola": ("Cola", (-6.0, 0.0), 0.3, 0.5),
           "lazo": ("Lazo", (u_fin / 2, 0.0), 1.0, 0.4), "corredores": ("Los que corren", (u_fin + 2.0, 0.0), 1.0, 0.6),
           "grupo": ("Grupo", (-1.5, 0.0), 1.0, 0.6), "publico": ("Público", (12.0, 40.0), 1.0, 0.5),
           "gigantes": ("Gigantes", (18.0, 54.0), 7.0, 0.4)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), lev, peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (hacia donde corren con el lazo)."""
    return R_CAMPO, R_CAMPO, math.radians(pz.get("rumbo", 0))
