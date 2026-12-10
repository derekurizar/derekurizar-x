"""Pieza «refineria»: una refinería GENÉRICA, pequeña y sencilla, tierra adentro, en bloque-diagrama (esquema, no a escala;
ni la altura ni el número de torres o de tanques, ni el color ni la disposición son datos), centrada en `lugar` y orientada
por `rumbo` (u: de la entrada del crudo, al oeste del eje, hacia la antorcha; v: a su izquierda). METROS × `tamano`.

- EL BLOQUE: u −220…220, v −145…145; la cerca en u ±192, v ±122; el suelo a 3 m sobre el pie del bloque.
- PUBLICA los lugares `planta` (el centro del proceso), `torre`, `horno`, `tanques`, `antorcha`, `entrada` (donde entra el
  ducto del crudo, borde oeste), `salida` (donde sale el ducto de producto, borde este), `caseta` y `unidades` (las unidades
  menores). El centro (M3D6/M3D9) es `lugar`."""
import math

NOMBRES = {"planta": "Refinería", "torre": "Torre de destilación", "horno": "Horno", "tanques": "Patio de tanques",
           "antorcha": "Antorcha", "entrada": "Ducto de entrada", "salida": "Ducto de salida", "caseta": "Caseta eléctrica",
           "unidades": "Unidades menores"}
LT = 3.0


def tanques_pos(n):
    nr = 2 if n <= 4 else 3
    return [(-170.0 + 24.0 * (i // nr), 44.0 + 26.0 * (i % nr)) for i in range(n)]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "torres": int(p["torres"]), "tanques": int(p["tanques"]), "personas": int(p["personas"]),
         "operando": bool(p["operando"]), "apagada": bool(p["apagada"]), "semilla": int(p["semilla"])}
    if r["personas"]:
        r["usa"] = ["persona"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    tq = tanques_pos(max(2, min(12, r["tanques"])))
    tu = sum(t[0] for t in tq) / len(tq)
    tv = sum(t[1] for t in tq) / len(tq)
    sitios = {"planta": (10.0, 0.0, LT + 8.0, 0.9), "torre": (8.0, 18.0, LT + 20.0, 0.8), "horno": (-22.0, 18.0, LT + 8.0, 0.7),
              "tanques": (tu, tv, LT + 7.0, 0.7), "antorcha": (165.0, 86.0, LT + 30.0, 0.6), "entrada": (-212.0, 12.0, LT + 1.0, 0.5),
              "salida": (212.0, -40.0, LT + 1.0, 0.5), "caseta": (-75.0, -67.0, LT + 3.0, 0.5), "unidades": (30.0, -22.0, LT + 6.0, 0.5)}
    r["_lugares"] = {}
    for i, (u, v, h, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(h * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return 220 * k, 145 * k, math.radians(pz.get("rumbo", 0))
