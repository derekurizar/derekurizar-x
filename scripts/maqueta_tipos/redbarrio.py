"""Pieza «redbarrio»: la red de distribución de un barrio genérico, de cerca. Centrada en `lugar` (el centro del predio) y
orientada por `rumbo` (u: de la subestación hacia la esquina, a lo largo de la calle; v: a su izquierda). METROS × `tamano`.

La geometría depende de `casas` (el largo de la calle) y de `postes`; vive también en video/maqueta/piezas/redbarrio.js
(constantes con el mismo nombre: LW, SUB_U0, U_CALLE0, V_POSTE, H_MEDIA, H_BAJA, V_FACHADA).

La pieza PUBLICA:
- `_alturas`: el predio (un plano a HL m) para que la gente y los carros de otros queden encima;
- `_lugares` (también «<id>.<lugar>»): subestacion, transformador-at, linea-media, poste-transformador, linea-baja,
  acometida, casa, acera, esquina, tienda;
- `_caminos`: «<id>.calle» (el eje de la calle, de la subestación a la esquina) y «<id>.acera» (la acera de la casa);
- `_recorte`: la huella del predio (calles no dibuja dentro).
Resuelta: {x, y, rumbo, tamano, casas, postes, personas, encendidas, encendidas_final, viaje_desde, viaje_s, semilla,
porche, despejar, familia_tamano, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HL = 0.3
LW = 9.0              # el frente de cada lote (m)
SUB_U0 = -46.0        # el fondo del predio (detrás de la subestación)
U_CALLE0 = 0.0        # donde empieza la calle (frente al portón de la subestación)
V_POSTE = 4.0         # la fila de postes (acera de la casa, lado +v)
H_MEDIA = 10.45       # la altura de los conductores de media
H_BAJA = 7.8          # la de los de baja
V_FACHADA = 6.5       # las fachadas (|v|)
V_PAD = 24.0


def geometria(casas, postes):
    """Lo que el módulo y las reglas calculan igual: el largo de la calle, los postes, la casa protagonista, el poste
    del transformador. → dict en metros (u, v del marco de la pieza, sin `tamano`)."""
    nA = (casas + 1) // 2
    nB = casas - nA
    U1 = U_CALLE0 + 4 + max(nA, nB) * LW + 2          # el fin de la calle: ahí la esquina con la calle transversal
    pu0, pu1 = U_CALLE0 + 2, U1 - 2
    P = max(2, postes)
    pu = [pu0 + (pu1 - pu0) * j / (P - 1) for j in range(P)]
    iP = nA // 2
    uP = U_CALLE0 + 4 + LW * (iP + 0.5)
    jH = min(range(P), key=lambda j: abs(pu[j] - uP))
    jT = jH - 1 if jH > 0 else min(1, P - 1)
    return {"nA": nA, "nB": nB, "U1": U1, "pu": pu, "iP": iP, "uP": uP, "jH": jH, "jT": jT,
            "PAD": (SUB_U0, U1 + 13, -V_PAD, V_PAD)}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "casas": int(p["casas"]), "postes": int(p["postes"]), "personas": int(p["personas"]),
         "encendidas": float(p["encendidas"]), "encendidas_final": float(p["encendidas_final"]),
         "viaje_s": float(p["viaje_s"]), "semilla": int(p["semilla"]), "viaje_desde": None,
         "porche": bool(p.get("porche", True)), "despejar": bool(p.get("despejar", True)),
         "familia_tamano": max(1.0, min(1.5, float(p.get("familia_tamano", 1.35))))}
    if p.get("viaje_desde") is not None:
        r["viaje_desde"] = float(p["viaje_desde"])
    usa = ["carro"]
    if r["personas"]:
        usa.insert(0, "persona")
    r["usa"] = usa
    G = geometria(r["casas"], r["postes"])
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    u0, u1, v0, v1 = G["PAD"]
    UC = (u0 + u1) / 2

    def mundo(u, v):
        u = u - UC
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    r["_alturas"] = [RL.plano([mundo(u0, v0), mundo(u1, v0), mundo(u1, v1), mundo(u0, v1)], HL * k)]
    pu, jT, jH, uP, U1 = G["pu"], G["jT"], G["jH"], G["uP"], G["U1"]
    uAc = pu[jH] + max(-3.0, min(3.0, uP - pu[jH]))
    lug = {
        "subestacion": ("Subestación", (-24.0, 0.0), 0.9, 2.0),
        "transformador-at": ("Transformador de alta a media", (-24.0, -2.5), 0.8, 3.5),
        "linea-media": ("Línea de media tensión", ((pu[0] + pu[jT]) / 2, V_POSTE), 0.8, H_MEDIA),
        "poste-transformador": ("Transformador de poste", (pu[jT], V_POSTE + 0.6), 0.9, 9.0),
        "linea-baja": ("Línea de baja tensión", ((pu[jT] + pu[jH]) / 2 if jT != jH else pu[jT] + 3, V_POSTE - 0.3), 0.8, H_BAJA),
        "acometida": ("Acometida", ((pu[jH] + uAc) / 2, (V_POSTE + V_FACHADA) / 2), 0.8, 6.0),
        "casa": ("Tu casa", (uP, V_FACHADA + 4.0), 1.0, 1.5),
        "acera": ("Acera", (uP, 4.6), 0.5, 0.0),
        "esquina": ("Esquina", (U1 + 1.0, -5.0), 0.5, 0.0),
        "tienda": ("Tienda", (U_CALLE0 + 4 + LW * (G["nB"] - 0.5) if G["nB"] else U1 - 6, -(V_FACHADA + 2.5)), 0.5, 1.5),
    }
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][i] = d
    r["_caminos"] = {p["id"] + ".calle": cadena([mundo(u, 0.0) for u in _paso(U_CALLE0, U1, 4)]),
                     p["id"] + ".acera": cadena([mundo(u, 4.6) for u in _paso(U_CALLE0, U1, 4)])}
    c = mundo((u0 + u1) / 2, 0.0)
    r["_recorte"] = {"x": round(c[0], 2), "y": round(c[1], 2), "r": round(0.5 * math.hypot(u1 - u0, v1 - v0) * k, 2)}
    return r


def _paso(a, b, d):
    n = max(1, int(round((b - a) / d)))
    return [a + (b - a) * i / n for i in range(n + 1)]


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u) y medio ancho (m), y el rumbo en radianes (centrada en el predio)."""
    k = pz.get("tamano", 1)
    g = geometria(int(pz.get("casas", 14)), int(pz.get("postes", 8)))
    u0, u1, v0, v1 = g["PAD"]
    return (u1 - u0) / 2 * k, (v1 - v0) / 2 * k, math.radians(pz.get("rumbo", 0))
