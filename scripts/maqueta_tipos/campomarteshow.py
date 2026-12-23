"""Pieza «campomarteshow»: el ESCENARIO de un show gratuito al aire libre dentro de un campo deportivo abierto (pensada para
el Campo de Marte, zona 5, pero GENÉRICA: ni forma, ni tamaño, ni rumbo del campo o del escenario son datos). En metros
reales, centrada en `lugar` y orientada por `rumbo` (u: hacia donde mira el escenario, donde queda el público; v: a su
izquierda). El piso de la pieza mide 160 × 130 m (u −80…80, v −65…65):

- el escenario genérico sin logos en u −50…−38 (tarima, techo de truss, pantalla sin texto, altavoces colgados y bajos);
  atrás, la trastienda (remolques y una planta);
- el público de pie entre la valla de contención (u −34) y u 28, encerrado por vallas, con la mesa de sonido al centro y
  cuatro torres de luz genéricas;
- la zona de despegue cercada (ilustrativa: «Esquema») a la izquierda del público, u −10…22, v 40…58, con su carpa;
- las canchas del campo (una de fútbol detrás del público y dos de baloncesto) y la calzada principal en v −58…−62.

Publica sus LUGARES (escenario, pantalla, publico, frente, foh, torres, entrada, despegue, carpa, calzada, canchas) —siempre
también «<id>.<lugar>»— y su huella (`_recorte`). Resuelta: {x, y, rumbo, gente, llenar, escenario, despegar, drones,
alto_m, operadores, agentes, personajes, semilla, usa}. La misma traza vive en video/maqueta/piezas/campomarteshow.js."""
import math

PISO = (-80.0, -65.0, 80.0, 65.0)          # u0, v0, u1, v1
ADULTOS = ["vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "universitario", "anciana", "anciano"]
NINOS = ["nino", "nina"]
# id: (nombre, u, v, lev_m, peso)
LUGARES = {
    "escenario": ("Escenario", -44.0, 0.0, 8.0, 1.0),
    "pantalla": ("Pantalla", -49.0, 0.0, 7.0, 0.6),
    "publico": ("Público", -4.0, 0.0, 0.0, 0.9),
    "frente": ("Frente del escenario", -28.0, 0.0, 0.0, 0.6),
    "foh": ("Mesa de sonido", 11.0, 0.0, 2.0, 0.5),
    "torres": ("Torres de luz", 5.0, 24.0, 8.0, 0.5),
    "entrada": ("Entrada", 12.0, -34.0, 0.0, 0.6),
    "despegue": ("Zona de despegue", 6.0, 49.0, 0.0, 0.8),
    "carpa": ("Carpa de control", 27.0, 47.0, 1.5, 0.5),
    "calzada": ("Calzada", 0.0, -60.0, 0.0, 0.5),
    "canchas": ("Canchas", 59.0, 0.0, 0.0, 0.5),
}


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0) or 0),
         "gente": int(p.get("gente", 360)), "llenar": float(p.get("llenar", 1)), "escenario": float(p.get("escenario", 1)),
         "despegar": float(p.get("despegar", 0)), "drones": int(p.get("drones", 24)), "alto_m": float(p.get("alto_m", 40)),
         "operadores": int(p.get("operadores", 2)), "agentes": int(p.get("agentes", 4)),
         "personajes": bool(p.get("personajes", True)), "semilla": int(p.get("semilla", 1))}
    usa = {"persona"}
    if r["personajes"]:
        usa.update(ADULTOS)
        usa.update(NINOS)
        if r["agentes"]:
            usa.add("policia")
    r["usa"] = sorted(usa)
    a = math.radians(r["rumbo"])
    ux, uy, k = math.cos(a), math.sin(a), 1.0 / um

    def W(u, v):
        return [round(r["x"] + (u * ux - v * uy) * k, 3), round(r["y"] + (u * uy + v * ux) * k, 3)]

    r["_lugares"] = {}
    for kk, (nom, u, v, lev, peso) in LUGARES.items():
        x, y = W(u, v)
        d = {"nombre": nom, "x": x, "y": y, "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][kk] = d
    u0, v0, u1, v1 = PISO
    r["_recorte"] = [{"poligono": [c for q in ((u0, v0), (u1, v0), (u1, v1), (u0, v1)) for c in W(*q)]}]
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    return 80.0, 65.0, math.radians(pz.get("rumbo", 0))
