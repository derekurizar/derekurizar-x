"""Pieza «plantatratamiento»: una planta municipal de lodos activados, GENÉRICA (esquema), completa y de cerca, junto a un
río y al pie de un pueblo. Centrada en `lugar` (la línea del agua de la orilla) y orientada por `rumbo` (u: hacia el río;
v: a su izquierda, río abajo). METROS × `tamano`.

Franjas (u): el río (0…34) con la otra orilla (38…60), la orilla en rampa (−6…0), la planta cercada (−66…−10, v −62…50),
la calle del pueblo con el colector (u = U_CALLE) y las casas del pueblo detrás (u −80…−112).
`estado` lista = la planta; terreno = la misma orilla sin la planta (el lote ilustrativo de 20 × 30 m y el tubo municipal
que descarga crudo al río). `fase_lote` (0 terreno … 1 lista) lo fija a mano; un evento `fase` con nombre «lote» manda.
La pieza PUBLICA:
- `_alturas`: la tierra (planos a HL m) y las orillas en rampa (perfiles), para que la gente quede encima;
- `_lugares` (también «<id>.<lugar>»): entrada, rejas, desarenador, grasas, primario, aireacion-1, aireacion-2,
  compresores, secundario, cloro, lodos, digestor, secado, salida, lote, tubo, planta, rio, pueblo;
- `_caminos`: «<id>.calle» (la calle del pueblo, a lo largo de v) y «<id>.agua» (el recorrido del agua por la planta).
La misma geometría vive en video/maqueta/piezas/plantatratamiento.js (constantes con el mismo nombre).
Resuelta: {x, y, rumbo, tamano, estado, fase_lote, personas, efluente, estacas, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HL = 0.6             # la tierra sobre el suelo del mundo (m)
HA = 0.1             # el agua del río
U_ORILLA = -6.0      # donde empieza la rampa de la orilla
U_RIO1, U_RIO2 = 34.0, 38.0   # la otra orilla (rampa)
U_LEJOS = 60.0
U_TIERRA = -120.0
U_CALLE = -74.0
LV = 80.0

LUGARES = {
    "entrada": ("Llegada del colector", -60.0, -56.0, 1.0),
    "rejas": ("Rejas", -52.0, -50.0, 1.2),
    "desarenador": ("Desarenador", -52.0, -36.0, 1.0),
    "grasas": ("Trampa de grasas", -52.0, -25.0, 1.2),
    "primario": ("Sedimentador primario", -52.0, -10.0, 2.2),
    "aireacion-2": ("Aireación 2", -51.0, 8.0, 2.4),
    "aireacion-1": ("Aireación 1", -51.0, 19.0, 2.4),
    "compresores": ("Compresores", -56.0, 30.5, 2.0),
    "secundario": ("Sedimentador secundario", -26.0, 16.0, 2.2),
    "cloro": ("Tanque de cloro", -24.0, -2.0, 1.2),
    "lodos": ("Lodos", -24.0, -36.0, 2.0),
    "digestor": ("Digestor", -22.0, -22.0, 5.0),
    "secado": ("Patio de secado", -24.0, -47.0, 0.4),
    "salida": ("Salida al río", -4.0, -2.0, 0.6),
    "lote": ("Lote", -38.0, -8.0, 0.6),
    "tubo": ("Tubo municipal", -5.0, -68.0, 0.6),
    "planta": ("Planta", -38.0, -6.0, 1.0),
    "rio": ("Río", 17.0, 0.0, 0.1),
    "pueblo": ("Pueblo", -92.0, 0.0, 2.0),
}
AGUA = [(-60.0, -56.0), (-52.0, -56.0), (-52.0, -10.0), (-52.0, 2.0), (-42.0, 13.0), (-26.0, 16.0), (-24.0, -2.0),
        (-18.0, -2.0), (-4.0, -2.0)]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "estado": str(p["estado"]), "fase_lote": None, "personas": int(p["personas"]), "efluente": float(p["efluente"]),
         "estacas": bool(p["estacas"]), "semilla": int(p["semilla"])}
    if r["estado"] not in ("lista", "terreno"):
        raise ValueError("%s: estado «%s»: lista o terreno" % (que, r["estado"]))
    if p.get("fase_lote") is not None:
        r["fase_lote"] = max(0.0, min(1.0, float(p["fase_lote"])))
    r["usa"] = ["persona"] if r["personas"] else []
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    campos = [RL.plano([mundo(u, v) for u, v in ((U_ORILLA, -LV), (U_ORILLA, LV), (U_TIERRA, LV), (U_TIERRA, -LV))], HL * k),
              RL.plano([mundo(u, v) for u, v in ((U_RIO2, -LV), (U_RIO2, LV), (U_LEJOS, LV), (U_LEJOS, -LV))], HL * k)]
    for i in range(3):
        u = U_ORILLA + 1.0 + 2.0 * i
        z = HL + (HA + 0.04 - HL) * (u - U_ORILLA) / (-U_ORILLA)
        campos.append(RL.perfil([mundo(u, -LV) + [z * k], mundo(u, LV) + [z * k]], 1.1 * k))
    r["_alturas"] = campos

    r["_lugares"] = {}
    for i, (nombre, u, v, lev) in LUGARES.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": 0.5, "lev": round(lev * k, 2)}
    r["_caminos"] = {p["id"] + ".calle": cadena([mundo(U_CALLE + 1.4, v) for v in range(-75, 76, 15)]),
                     p["id"] + ".agua": cadena([mundo(u, v) for u, v in AGUA])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u) y medio ancho (m), y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return 120 * k, 80 * k, math.radians(pz.get("rumbo", 0))
