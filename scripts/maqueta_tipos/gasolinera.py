"""Pieza «gasolinera»: una gasolinera GENÉRICA sin marca en una esquina de ciudad, en bloque-diagrama (esquema, no a escala;
ni el número de islas, bombas, carros o personas, ni la forma de los tanques, ni el orden de la descarga son datos),
centrada en `lugar` y orientada por `rumbo` (u: hacia la calle del frente; v: a su izquierda, hacia la calle del costado).
METROS × `tamano`. El bloque va de u −38…38 y v −36…34; el suelo del lote a 4 m sobre su pie (debajo, los tanques).

- PUBLICA los lugares `isla-1`…`isla-N` (el centro de cada isla de bombas), `marquesina` (bajo el techo), `pipa` (la pipa
  estacionada), `tanques` (la boca del tanque de en medio; con `corte`, el tanque se ve en el costado v = −36), `tienda`,
  `entrada`, `salida` y `centro` (para encuadrar todo). El centro (M3D6/M3D9) es `lugar`."""
import math

LT = 4.0
ESP, UI0 = 9.0, 3.0
NOMBRES = {"marquesina": "Marquesina", "pipa": "Pipa", "tanques": "Tanques", "tienda": "Tienda",
           "entrada": "Entrada", "salida": "Salida", "centro": "Gasolinera"}


def islas_u(n):
    return [UI0 + (i - (n - 1) / 2) * ESP for i in range(n)]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "islas": int(p["islas"]), "carros": int(p["carros"]), "personas": int(p["personas"]), "corte": bool(p["corte"]),
         "pipa": bool(p["pipa"]), "ciclo": bool(p["ciclo"]), "semilla": int(p["semilla"])}
    usa = []
    if r["carros"]:
        usa.append("carro")
    if r["pipa"]:
        usa.append("pipa")
    if r["personas"]:
        usa.append("persona")
    if usa:
        r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    n = max(1, min(4, r["islas"]))
    sitios = {"marquesina": (UI0, -6.0, LT + 4.0, 0.8), "pipa": (-21.5, -29.2, LT + 2.0, 0.7),
              "tanques": (-23.0, -35.0, 2.0, 0.7), "tienda": (-31.0, 7.0, LT + 2.5, 0.6),
              "entrada": (25.0, 15.0, LT, 0.4), "salida": (25.0, -27.0, LT, 0.4), "centro": (-6.0, -4.0, LT, 0.5)}
    for i, u in enumerate(islas_u(n)):
        sitios["isla-%d" % (i + 1)] = (u, -6.0, LT + 1.2, 0.7)
    r["_lugares"] = {}
    for i, (u, v, h, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES.get(i, "Isla %s" % i.split("-")[-1]), "x": round(x, 2), "y": round(y, 2),
                            "peso": peso, "lev": round(h * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return 38 * k, 36 * k, math.radians(pz.get("rumbo", 0))
