"""Pieza «cuadracomercio»: una cuadra GENÉRICA de colonia urbana densa en un día cualquiera, centrada en `lugar` y orientada
por `rumbo` (u: a lo largo de la calle; v: a su izquierda). Todo en METROS locales (u, v) × `tamano`; la misma traza vive
en video/maqueta/piezas/cuadracomercio.js.

La fila: `casas` lotes de ≈ 6.6 m al lado +v y, en la esquina (+u), el lote de 8 m de la tienda; la calle que cruza
después. Enfrente (lado −v), la parada de bus y otra fila de casas de un nivel (con `enfrente: false`, en su lugar un solar
con tapia baja de block y arbustos: nada más alto que ≈ 1 m tapa la calle). El largo de la fila depende de `casas`:
LROW = casas · 6.6 + 8, de u = −LROW/2 a +LROW/2.

- Su RELIEVE (`_alturas`): el piso de la pieza, un plano a 0.05 m sobre el suelo del mundo (lo pisan los que se mueven).
- `_recorte` (con `suelo: true`): la huella de la cuadra; `calles` y los suelos de la receta no se dibujan dentro.
- PUBLICA sus lugares (`_lugares`; siempre también «<id>.<lugar>»): centro, casas, tienda, mostrador, parada, bus,
  puerta (del bus), calle, esquina y calle_ojo (el punto que mira una cámara a la altura de la calle: con dist_m 7–10 y
  elevación 8–12°, el ojo queda a 2–4 m sobre el asfalto del carril de la parada, entre el bus y la tienda).
Resuelta: {x, y, rumbo, tamano, casas, plantas_max, enfrente, tienda, parada, bus, bus_llega_desde, bus_espera_s, personas, motos,
carros, personajes, semilla, usa}. Nunca dibuja un cobro, una amenaza, un arma, un teléfono ni a nadie señalado: solo la
vida diaria de la cuadra."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.05
CA, BQ = 4.0, 5.8
V0, V1 = -17.0, 17.0
LOTE, LOTE_T = 6.6, 8.0
USA = ["persona", "carro", "moto", "comerciante", "piloto_bus", "vecina_urbana", "vecino_urbano", "joven_urbano",
       "anciana", "anciano", "nino", "nina", "estudiante", "oficinista"]


def traza(casas):
    """Las medidas que dependen del número de casas (las mismas que en el .js)."""
    lrow = casas * LOTE + LOTE_T
    u0, xb0 = -lrow / 2.0, lrow / 2.0
    xu0 = xb0 + 1.8
    xu1 = xu0 + 8.0
    xb1 = xu1 + 1.8
    u1 = xb1 + 8.0
    up = u0 + 0.42 * lrow                       # el centro de la parada (lado −v)
    ub = up + 3.5 - 4.45                        # el centro del bus detenido (su puerta junto a la parada)
    return {"lrow": lrow, "u0": u0, "xb0": xb0, "xu0": xu0, "xu1": xu1, "xb1": xb1, "u1": u1, "up": up, "ub": ub}


def calle_ojo_u(T):
    """Dónde mira la cámara a la altura de la calle (u): entre la cola del bus detenido y la tienda (la misma cuenta en el .js)."""
    return (T["ub"] + 5.5 + T["xb0"] - LOTE_T) / 2.0


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "casas": int(p["casas"]), "plantas_max": int(p["plantas_max"]),
         "enfrente": bool(p.get("enfrente", True)), "tienda": bool(p["tienda"]),
         "parada": bool(p["parada"]), "bus": bool(p["bus"]),
         "bus_llega_desde": (float(p["bus_llega_desde"]) if p.get("bus_llega_desde") is not None else None),
         "bus_espera_s": float(p["bus_espera_s"]), "personas": int(p["personas"]), "motos": int(p["motos"]),
         "carros": int(p["carros"]), "personajes": bool(p["personajes"]), "semilla": int(p["semilla"]), "usa": list(USA)}
    T = traza(r["casas"])
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    hu = [mundo(u, v) for u, v in ((T["u0"], V0), (T["u1"], V0), (T["u1"], V1), (T["u0"], V1))]
    r["_alturas"] = [RL.plano(hu, BASE * k)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in hu for c in q], "suelo": True}]
    ut = T["xb0"] - LOTE_T / 2.0
    lug = {"centro": ("Centro de la cuadra", (0.0, 0.0), 0.8, 0.0),
           "casas": ("Las casas", (T["u0"] + (T["lrow"] - LOTE_T) / 2.0, BQ + 0.4), 0.7, 3.0),
           "tienda": ("La tienda", (ut, BQ + 0.6), 0.8, 1.7),
           "mostrador": ("El mostrador", (ut, BQ + 1.9), 0.5, 1.2),
           "parada": ("La parada", (T["up"], -(BQ - 1.0)), 0.7, 1.4),
           "bus": ("El bus", (T["ub"], -2.15), 0.8, 1.9),
           "puerta": ("La puerta del bus", (T["ub"] + 4.45, -3.5), 0.4, 1.2),
           "calle": ("La calle", (T["u0"] + 8.0, 0.0), 0.4, 0.0),
           "esquina": ("La esquina", ((T["xu0"] + T["xu1"]) / 2.0, 0.0), 0.5, 0.0),
           "calle_ojo": ("A la altura de la calle", (calle_ojo_u(T), BQ - 0.9), 0.5, 1.5)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        if i in ("tienda", "mostrador") and not r["tienda"]:
            continue
        if i == "parada" and not r["parada"]:
            continue
        if i in ("bus", "puerta") and not r["bus"]:
            continue
        x, y = mundo(u, v)
        lu = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            lu["lev"] = round(lev * k, 3)
        r["_lugares"][i] = lu
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (a lo largo de la calle)."""
    k = pz.get("tamano", 1)
    T = traza(int(pz.get("casas", 10)))
    return (T["u1"] - T["u0"]) / 2.0 * k, 17.0 * k, math.radians(pz.get("rumbo", 0))
