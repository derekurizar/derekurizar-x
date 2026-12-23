"""Pieza «oaklandplace»: el complejo Oakland Place (zona 10 de la capital) como ESCENARIO sobre su lote de OpenStreetMap,
con sus épocas (2008, 2015, 2016, 2023) y fases animables. Todo en METROS reales; la disposición dentro del lote es
ILUSTRATIVA (ninguna fuente da la huella, el norte ni el alto de cada volumen): el mall de 2008 al frente, Rooftop
(estacionamiento de 9 niveles y un bloque comercial de 2 niveles con plaza y techo retráctil) atrás, la ampliación de
5 niveles con sus 4 sótanos al costado y el parque entre la ampliación y la avenida.

DÓNDE: sin `lugar`, el centro sale de las huellas de OSM del set llamadas «Oakland Place» y «Oakland Place Anexo» (el
centro de su caja a lo largo de `rumbo`, corrido 10 m hacia atrás): así el complejo queda sobre su lote. Con `lugar`, ahí.
Ejes: u a lo largo de `rumbo` (de la ampliación hacia el mall); v a su izquierda (−v: la avenida del frente).

Publica:
- `_lugares` (también «<id>.<lugar>»): centro, fachada, acceso, nivel2015, rooftop, ampliacion, sotanos, parque, rampa
  (con `lev` donde la cosa está en alto).
- `_recorte` (con `suelo: true`): la huella del lote; `calles` no dibuja dentro. Con `entorno: zona10`, además el círculo
  del entorno (radio `entorno_radio_m`), donde la pieza dibuja sus propias calles, manzanas y torres (genéricas); y los
  lugares `avenida` y `torres`. Para que los bloques de OSM no se
  atraviesen con la pieza, `edificios` lleva `quitar` con esa zona (ver la ficha).
Resuelta: {x, y, rumbo, epoca, gente, carros, obreros, personajes, semilla, entorno, entorno_radio_m, iluminar_mall, trafico, realce_mall, usa}."""
import math

from maqueta_tipos import _mundo as MU

NOMBRES = ("Oakland Place", "Oakland Place Anexo")
LOTE = (-128.0, 120.0, -122.0, 118.0)       # u0, u1, v0, v1 (m)
# (nombre, u, v, lev m, peso)
LUG = {
    "centro": ("Oakland Place", 0.0, 0.0, 0.0, 0.8),
    "fachada": ("Fachada del mall de 2008", 60.0, -110.0, 10.0, 0.9),
    "acceso": ("Acceso principal", 62.0, -116.0, 1.5, 0.7),
    "nivel2015": ("Nivel de 2015", 12.0, -112.0, 3.0, 0.6),
    "rooftop": ("Rooftop", 86.0, 80.0, 6.0, 0.7),
    "ampliacion": ("Ampliación", -60.0, -72.0, 13.0, 0.8),
    "sotanos": ("Sótanos", -60.0, -72.0, 7.0, 0.6),
    "parque": ("Parque", -76.0, -96.0, 1.0, 0.7),
    "rampa": ("Acceso de carros", -17.0, -118.0, 0.5, 0.4),
}
EPOCAS = ("2008", "2015", "2016", "2023")
ENTORNOS = ("zona10", "ninguno")


def _desde_osm(X, rumbo, que):
    """El centro del lote desde las huellas de OSM con nombre (o None si el set no las tiene)."""
    try:
        E = MU.capa(X, "edificios", que)
    except Exception:
        return None
    nombres = E.get("nombres") or {}
    idx = [int(k) for k, v in nombres.items() if v in NOMBRES]
    pts = []
    for i in idx:
        e = E["edificios"][i]
        pts += [(e[k], e[k + 1]) for k in range(1, len(e) - 1, 2)]
    if len(pts) < 6:
        return None
    a = math.radians(rumbo)
    ux, uy = math.cos(a), math.sin(a)
    us = [x * ux + y * uy for x, y in pts]
    vs = [-x * uy + y * ux for x, y in pts]
    uc, vc = (max(us) + min(us)) / 2 - 10.0, (max(vs) + min(vs)) / 2
    return uc * ux - vc * uy, uc * uy + vc * ux


def resolver(p, X, que):
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    rumbo = float(p.get("rumbo", 306))
    if p.get("lugar") is not None:
        l = X.lugar(p["lugar"], que + " → lugar")
        cx, cy = l["x"], l["y"]
    else:
        c = _desde_osm(X, rumbo, que) if getattr(S, "escala", "") == "ciudad" else None
        if c is None:
            raise X.m3.Falla("M3D2", "%s: el set %s no trae las huellas de OSM «Oakland Place»: pon `lugar` (el centro del lote)" % (que, getattr(S, "id", "?")))
        cx, cy = c[0] / um, c[1] / um
    epoca = str(p.get("epoca") or "2023")
    if epoca not in EPOCAS:
        raise X.m3.Falla("M3D2", "%s: epoca %s: vale 2008, 2015, 2016 o 2023" % (que, epoca))
    r = {"x": round(cx, 2), "y": round(cy, 2), "rumbo": rumbo, "epoca": int(epoca),
         "gente": int(p.get("gente", 32)), "carros": int(p.get("carros", 60)), "obreros": int(p.get("obreros", 8)),
         "personajes": bool(p.get("personajes", True)), "semilla": int(p.get("semilla", 1)),
         "entorno": str(p.get("entorno") or "zona10"), "entorno_radio_m": float(p.get("entorno_radio_m", 450)),
         "iluminar_mall": float(p.get("iluminar_mall", 0.8)), "trafico": int(p.get("trafico", 48)),
         "realce_mall": max(0.0, min(1.0, float(p.get("realce_mall", 0.7))))}
    if r["entorno"] not in ENTORNOS:
        raise X.m3.Falla("M3D2", "%s: entorno %s: vale %s" % (que, r["entorno"], " o ".join(ENTORNOS)))
    usa = ["carro", "arbol"]
    if r["gente"]:
        usa += ["persona", "perro"]
        if r["personajes"]:
            usa += ["vecina_urbana", "vecino_urbano", "joven_urbano", "ejecutiva", "universitaria", "nino", "nina"]
    if r["obreros"]:
        usa += ["volteo", "persona"] + (["albanil"] if r["personajes"] else [])
    r["usa"] = sorted(set(usa))
    a = math.radians(rumbo)
    ux, uy, k = math.cos(a), math.sin(a), 1.0 / um

    def W(u, v):
        return cx + (u * ux - v * uy) * k, cy + (u * uy + v * ux) * k
    r["_lugares"] = {}
    for i, (nom, u, v, lev, peso) in LUG.items():
        x, y = W(u, v)
        r["_lugares"][i] = {"nombre": nom, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    u0, u1, v0, v1 = LOTE
    esq = [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in esq for c in q], "suelo": True}]
    if r["entorno"] == "zona10":
        # el entorno dibuja sus propias calles y edificios dentro del círculo: `calles` y `arboladotraficoosm` no ponen nada ahí
        R = r["entorno_radio_m"]
        circ = [W(R * math.cos(2 * math.pi * i / 32), R * math.sin(2 * math.pi * i / 32)) for i in range(32)]
        r["_recorte"].append({"poligono": [round(c, 2) for q in circ for c in q]})
        x, y = W(0.0, -136.0)
        r["_lugares"]["avenida"] = {"nombre": "Avenida del frente", "x": round(x, 2), "y": round(y, 2), "peso": 0.5, "lev": round(0.5 * k, 2)}
        x, y = W(0.0, -200.0)
        r["_lugares"]["torres"] = {"nombre": "Torres de la zona 10", "x": round(x, 2), "y": round(y, 2), "peso": 0.4, "lev": round(30 * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    return 124.0, 120.0, math.radians(pz.get("rumbo", 306))
