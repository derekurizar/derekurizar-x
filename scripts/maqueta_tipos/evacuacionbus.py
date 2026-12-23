"""Pieza «evacuacionbus»: una evacuación preventiva genérica junto a una aldea: `buses` buses de pasajeros detenidos en
la orilla de una carretera con la puerta abierta (de noche, el interior encendido), una fila de familias con sus bultos
que sube por la puerta, rescatistas con linterna que ayudan, el piloto junto a la puerta y pickups de rescate delante.
Centrada en `lugar` (la puerta del primer bus) y orientada por `rumbo` (u: hacia donde miran los buses; v: a su
izquierda). La fila sale de la puerta hacia la DERECHA de los buses (v < 0), donde queda la explanada y las casas.
METROS × `tamano_gente` (la escena entera: gente, buses y pickups juntos, para que se lea de lejos).

La pieza PUBLICA `_lugares` (también «<id>.<lugar>»): puerta (la del primer bus, a la altura de la gente), fila (el medio
de la fila del primer bus), final (donde la fila empieza, junto a las casas), bus-1 … bus-N, pickups (el primero) y
escena (el centro de todo, para la toma de lejos).
La misma geometría vive en video/maqueta/piezas/evacuacionbus.js (constantes con el mismo nombre)."""
import math

L_BUS = 11.6      # largo del bus (m)
X_PUERTA = 4.95   # la puerta, desde el centro del bus hacia el frente
V_BUS = -1.8      # el bus va en el carril derecho (v < 0) de una calzada de 7.2 m centrada en v = 0
SEP_BUS = 5.0     # entre un bus y el de atrás
# la fila de cada bus, desde el escalón de la puerta: (du, v) relativos a la puerta del bus
FILA = [(0.0, -3.75), (-0.8, -5.5), (-2.6, -8.5), (-3.4, -12.5), (-2.4, -17.0), (-3.6, -22.0), (-5.5, -27.0),
        (-6.0, -33.0), (-4.5, -40.0), (-5.5, -48.0), (-7.0, -58.0), (-8.0, -70.0)]


def u_bus(b):
    """u del centro del bus b (0…) con la puerta del primero en u = 0."""
    return -X_PUERTA - b * (L_BUS + SEP_BUS)


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)),
         "buses": int(p.get("buses", 1)), "familias": int(p.get("familias", 6)), "rescatistas": int(p.get("rescatistas", 2)),
         "pickups": int(p.get("pickups", 1)), "luz": float(p.get("luz", 1)), "tamano_gente": float(p.get("tamano_gente", 1.5)),
         "personajes": bool(p.get("personajes", True)), "entorno": bool(p.get("entorno", True)),
         "calle": bool(p.get("calle", True)), "semilla": int(p.get("semilla", 1))}
    r["usa"] = ["buspasajeros", "persona"]
    if r["personajes"]:
        r["usa"] = ["buspasajeros", "rescatista", "piloto_bus", "migrante_mujer", "migrante_joven", "migrante_mayor",
                    "nino", "nina", "anciana", "persona"]
    k = r["tamano_gente"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def W(u, v):
        return [round(r["x"] + (u * ux - v * uy) * k, 2), round(r["y"] + (u * uy + v * ux) * k, 2)]

    nb = r["buses"]
    lug = {"puerta": dict(zip(("x", "y"), W(0.0, -3.4)), nombre="Puerta del bus", peso=0.8, lev=round(1.2 * k, 2)),
           "fila": dict(zip(("x", "y"), W(-3.0, -12.0)), nombre="Fila", peso=0.7, lev=round(0.9 * k, 2)),
           "final": dict(zip(("x", "y"), W(-5.0, -30.0)), nombre="Final de la fila", peso=0.4)}
    for b in range(nb):
        lug["bus-%d" % (b + 1)] = dict(zip(("x", "y"), W(u_bus(b), V_BUS)), nombre="Bus %d" % (b + 1), peso=0.6,
                                       lev=round(1.7 * k, 2))
    lug["pickups"] = dict(zip(("x", "y"), W(9.0, -2.0)), nombre="Pickups de rescate", peso=0.4)
    ucen = (u_bus(nb - 1) - 6.0 + 14.0) / 2
    lug["escena"] = dict(zip(("x", "y"), W(ucen, -14.0)), nombre="Evacuación", peso=0.5)
    r["_lugares"] = lug
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de la carretera), medio ancho (la explanada y la fila) y el rumbo en radianes."""
    k = pz.get("tamano_gente", 1.5)
    nb = pz.get("buses", 1)
    return (30 + 8 * nb) * k, 40 * k, math.radians(pz.get("rumbo", 0))
