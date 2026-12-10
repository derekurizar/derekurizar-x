"""Pieza «terminalpetrolera»: una terminal petrolera GENÉRICA en la costa, en bloque-diagrama (esquema, no a escala; ninguna
forma, número, color ni capacidad de tanques, ni el buque, ni el sistema de carga son datos), centrada en `lugar` (la
orilla) y orientada por `rumbo` (u: tierra → mar; v: a su izquierda). METROS × `tamano`.

- TIERRA (u −230…−14, a 5 m sobre el pie del bloque): el patio de tanques (`tanques`, 2–10, en dos filas dentro de su
  dique), la tubería que llega de tierra adentro (entra por el borde, u = −230), la que sale de los tanques a la casa de
  bombas y a la orilla, la oficina, el camino, el cerco y las palmeras de la playa.
- EL MAR (u −2…400, a 3 m): el puente de tuberías (u −6…128) hasta la plataforma de carga (u 128…166) con sus brazos de
  carga genéricos; el buque tanque genérico amarrado a su derecha (v ≈ −16.5) y, al zarpar, se va mar adentro (+u).
- PUBLICA los lugares `tanques`, `muelle`, `barco` (donde atraca), `tuberia` (donde entra la tubería de tierra adentro),
  `mar` y `orilla` (la playa junto al puente, para encuadrar todo). El centro (M3D6/M3D9) es `lugar`.
- AL REVÉS (`sentido: "descargar"`, 2026-12-09): el barco llega (fase `llegar`) y descarga (fase `descargar`); los tanques
  se llenan uno tras otro (`nivel` = con cuánto empiezan) y el producto sale a una SALIDA DE TIERRA con 0–3 `pipas`
  esperando: publica además el lugar `salida`."""
import math

NOMBRES = {"tanques": "Patio de tanques", "muelle": "Muelle de carga", "barco": "Buque tanque",
           "tuberia": "Tubería de tierra adentro", "mar": "Mar", "orilla": "Orilla", "salida": "Salida de tierra"}
LT, WL, PD = 5.0, 3.0, 8.0
VS = -16.5


def filas(n):
    """Los tanques: [(u, v)] en dos filas (v 30 y 62) de columnas cada 30 m desde u = −205."""
    cols = (n + 1) // 2
    o = []
    for i in range(n):
        c, f = i // 2, i % 2
        o.append((-205.0 + 30.0 * c, 30.0 if f == 0 else 62.0))
    return o, cols


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "tanques": int(p["tanques"]), "barco": bool(p["barco"]), "cargando": bool(p["cargando"]),
         "personas": int(p["personas"]), "semilla": int(p["semilla"]),
         "sentido": p.get("sentido") or "cargar", "pipas": int(p.get("pipas") or 0),
         "llegar": float(1 if p.get("llegar") is None else p["llegar"]), "descargar": float(p.get("descargar") or 0)}
    if p.get("nivel") is not None:
        r["nivel"] = float(p["nivel"])
    usa = []
    if r["personas"]:
        usa.append("persona")
    if r["sentido"] == "descargar" and r["pipas"]:
        usa.append("pipa")
    if usa:
        r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    tq, cols = filas(max(2, min(10, r["tanques"])))
    uc = (tq[0][0] + tq[-1][0]) / 2
    sitios = {"tanques": (uc, 46.0, LT + 9.0, 0.8), "muelle": (147.0, 1.0, PD + 2.0, 0.8),
              "barco": (146.0, VS, WL + 9.0, 0.7), "tuberia": (-222.0, 6.0, LT + 2.0, 0.5), "mar": (300.0, -60.0, WL, 0.4), "orilla": (-20.0, 20.0, LT, 0.5)}
    if r["sentido"] == "descargar":
        sitios["salida"] = (-202.0, -24.0, LT + 2.0, 0.6)
    r["_lugares"] = {}
    for i, (u, v, h, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(h * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (tierra → mar)."""
    k = pz.get("tamano", 1)
    return 315 * k, 150 * k, math.radians(pz.get("rumbo", 0))
