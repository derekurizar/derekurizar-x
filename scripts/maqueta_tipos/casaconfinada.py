"""Pieza «casaconfinada»: un lote GENÉRICO de pueblo del altiplano (esquema, no a escala, sin lugar real) con dos casas
vecinas de una planta: una de BLOCK CONFINADO (mochetas en esquinas e intersecciones, cada ≤ 2.5 m, y soleras al pie, a
media altura y en el remate; en obra, con la formaleta y las varillas con estribos a la vista) y otra de ADOBE con techo
pesado de teja sobre madera y sin elementos de borde. Alrededor: otras casas genéricas, la calle de tierra, carretilla,
block apilado, albañiles y vecinos. Centrada en `lugar` (el medio entre las dos casas, sobre la línea de sus frentes) y
orientada por `rumbo` (u: de la confinada a la de adobe; v: a su izquierda, hacia el fondo del lote; la calle queda en
−v y los frentes miran a la calle: se ven de frente con azimut = rumbo). METROS locales × `tamano`.

- Su RELIEVE (`_alturas`): el piso del lote, un plano a BASE en un círculo de R; `_recorte` con `suelo: true`.
- Sus LUGARES (`_lugares`, con `lev`): confinada, adobe, mochetas (la esquina del frente), soleras (la intermedia del
  frente), solera-remate (sobre la ventana del frente) y calle.
- Elementos para «resaltar» con `elemento` (el lugar exacto): 1 confinada (la casa entera, el refuerzo más), 2 mochetas,
  3 soleras (al pie, intermedia y dinteles), 4 solera-remate, 5 adobe; otro lugar o la pieza sola: 0, todo el refuerzo.
La misma traza vive en video/maqueta/piezas/casaconfinada.js (constantes y LUGARES)."""
import math

from maqueta_tipos import _relieve as RL

BASE, R = 0.1, 42.0
OBRAS = ("en_obra", "terminada")
# (u, v, lev en m, peso, nombre, índice de elemento)
LUGARES = {
    "confinada": (-6.5, 3.5, 3.2, 0.8, "Casa de block confinado", 1),
    "adobe": (6.0, 3.5, 3.8, 0.8, "Casa de adobe", 5),
    "mochetas": (-11.0, 0.0, 1.4, 0.6, "Mochetas", 2),
    "soleras": (-5.4, 0.0, 1.3, 0.6, "Soleras", 3),
    "solera-remate": (-7.6, 0.0, 2.6, 0.5, "Solera de remate", 4),
    "calle": (0.0, -7.5, 0.2, 0.4, "Calle", 0),
}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    obra = p.get("obra", "en_obra") or "en_obra"
    if obra not in OBRAS:
        raise X.m3.Falla("M3D2", "%s: `obra` es «en_obra» o «terminada» (trae %s)" % (que, obra))
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0) or 0),
         "tamano": float(p.get("tamano", 1) or 1), "obra": obra,
         "refuerzo_visible": bool(p.get("refuerzo_visible", True)),
         "casas_alrededor": int(p.get("casas_alrededor", 8)), "albaniles": int(p.get("albaniles", 2)),
         "vecinos": int(p.get("vecinos", 4)), "semilla": int(p.get("semilla", 1))}
    usa = []
    if r["albaniles"] or r["vecinos"]:
        usa.append("persona")
    if r["vecinos"] >= 2:
        usa.append("mujer")
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    r["_alturas"] = [RL.plano([mundo(R * math.cos(2 * math.pi * i / 64), R * math.sin(2 * math.pi * i / 64))
                               for i in range(64)], BASE * k)]
    r["_recorte"] = {"x": r["x"], "y": r["y"], "r": round(R * k, 2), "suelo": True}
    r["_lugares"], el = {}, []
    for i, (u, v, lev, peso, nom, idx) in LUGARES.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nom, "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": round((BASE + lev) * k, 2)}
        el.append([round(x, 2), round(y, 2), idx])
    r["elementos"] = el
    return r


def elemento(pz, x, y):
    """El lugar exacto de la pieza que se nombra (ver arriba); otro lugar: 0 (todo el refuerzo)."""
    tol = 0.6 * float(pz.get("tamano", 1) or 1)
    for ex, ey, i in pz.get("elementos", []):
        if math.hypot(ex - x, ey - y) < tol:
            return i
    return 0


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (u: de la confinada a la de adobe)."""
    k = pz.get("tamano", 1)
    return R * k, R * k, math.radians(pz.get("rumbo", 0))
