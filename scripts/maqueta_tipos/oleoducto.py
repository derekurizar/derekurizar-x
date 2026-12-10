"""Pieza «oleoducto»: un TRAMO GENÉRICO de oleoducto (esquema, no a escala de ningún trazo real) centrado en `lugar` y
orientado por `rumbo` (u: a lo largo del tubo; v: a su izquierda). METROS × 1 (la escena en metros); z = altura sobre el
suelo del mundo. El corredor (el tubo, su derecho de vía y, con `carretera`, la vía) queda a nivel; las lomas (`relieve`)
suben solo en la selva, lejos del corredor, así que un actor sobre los carriles va sobre el suelo del mundo.

- EL TUBO: acero sobre apoyos (no enterrado), por v = 0, con sus juntas; VÁLVULAS DE LÍNEA de compuerta con volante, cada
  una en su predio cercado; el derecho de vía chapeado (v ∈ ±derecho_m/2; 18 m por defecto) con un camino de tierra y
  maleza que lo va cerrando. `realce` (0–1) aclara el chapeo, oscurece el tubo y pone su huella: para tomas de 200–400 m.
- `estacion`: una estación de bombeo genérica del lado derecho (v < 0): patio cercado, tanques, bombas bajo un techo,
  caseta, el múltiple que toma el tubo y lo devuelve. Ilustrativa: ni tanques ni bombas son datos.
- `carretera`: una vía de dos carriles a la izquierda (v > 0) con guardarraíl del lado del tubo.
PUBLICA `_lugares`: valvula (la principal: la de la fase fuga), valvula-N, tubo, camino y, si los hay, estacion y carretera;
`_caminos`: «<id>.tubo» (el eje del tubo), «<id>.camino» (el de tierra) y, con carretera, «<id>.carril-1» (en el sentido de
`rumbo`) y «<id>.carril-2» (el contrario). La misma geometría vive en video/maqueta/piezas/oleoducto.js (`disposicion`)."""
import math

from maqueta_tipos.esquema import cadena

WV = 90.0          # medio ancho del escenario (m)
DV = 9.0           # medio ancho del derecho de vía chapeado
VCAM = 5.2         # el eje del camino de tierra
VC = 18.5          # el eje de la carretera
ANCHO_CARRIL = 3.5
ZT = 0.78          # el eje del tubo sobre el suelo (m)


def disposicion(largo, estacion):
    """Dónde va cada cosa (u en metros): la válvula principal, las demás y el centro de la estación."""
    h = largo / 2.0
    us = min(150.0, largo * 0.24) if estacion else None
    principal = -min(70.0, largo * 0.12)
    otras = []
    if largo >= 650:
        for u in (-h * 0.78, h * 0.8):
            if us is None or abs(u - us) > 70:
                otras.append(u)
    return {"principal": principal, "otras": otras, "estacion": us}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    largo = float(p.get("largo_m") or 600)
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo") or 0), "largo_m": largo,
         "estacion": bool(p.get("estacion", False)),
         "tanques": bool(p.get("tanques", True)), "carretera": bool(p.get("carretera", False)),
         "personas": int(p.get("personas") if p.get("personas") is not None else 3),
         "relieve": float(p.get("relieve") if p.get("relieve") is not None else 0.5),
         "grosor": float(p.get("grosor") or 1.0), "semilla": int(p.get("semilla") or 1),
         "derecho_m": float(p.get("derecho_m") or 2 * DV), "realce": float(p.get("realce") or 0.0)}
    r["usa"] = ["persona"] if r["personas"] else []
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [round(r["x"] + (u * ux - v * uy) * k, 2), round(r["y"] + (u * uy + v * ux) * k, 2)]

    d = disposicion(largo, r["estacion"])
    h = largo / 2.0
    lg = {}
    x, y = mundo(d["principal"], 0.0)
    lg["valvula"] = {"nombre": "Válvula", "x": x, "y": y, "peso": 0.8, "lev": round(1.4 / um, 2)}
    for i, u in enumerate([d["principal"]] + d["otras"]):
        x, y = mundo(u, 0.0)
        lg["valvula-%d" % (i + 1)] = {"nombre": "Válvula %d" % (i + 1), "x": x, "y": y, "peso": 0.5, "lev": round(1.4 / um, 2)}
    x, y = mundo(0.0, 0.0)
    zt = max(ZT, 0.14 * min(6.0, max(1.0, r["grosor"])) + 0.36)     # con grosor > 3 el tubo sube sobre sus apoyos
    lg["tubo"] = {"nombre": "Oleoducto", "x": x, "y": y, "peso": 0.7, "lev": round(zt / um, 2)}
    x, y = mundo(d["principal"] + 40.0, VCAM)
    lg["camino"] = {"nombre": "Derecho de vía", "x": x, "y": y, "peso": 0.4, "lev": 0.5}
    if r["estacion"]:
        x, y = mundo(d["estacion"], -36.0 if r["tanques"] else -26.0)
        lg["estacion"] = {"nombre": "Estación de bombeo", "x": x, "y": y, "peso": 0.8, "lev": round(4.0 / um, 2)}
    cam = {p["id"] + ".tubo": cadena([mundo(-h + i * largo / 40.0, 0.0) for i in range(41)]),
           p["id"] + ".camino": cadena([mundo(-h + i * largo / 40.0, VCAM - 0.9) for i in range(41)])}
    if r["carretera"]:
        x, y = mundo(d["principal"], VC)
        lg["carretera"] = {"nombre": "Carretera", "x": x, "y": y, "peso": 0.5, "lev": 0.5}
        ida = [mundo(-h + i * largo / 40.0, VC - ANCHO_CARRIL / 2) for i in range(41)]
        vuelta = [mundo(-h + i * largo / 40.0, VC + ANCHO_CARRIL / 2) for i in range(41)][::-1]
        cam[p["id"] + ".carril-1"] = cadena(ida)
        cam[p["id"] + ".carril-2"] = cadena(vuelta)
    r["_lugares"] = lg
    r["_caminos"] = cam
    esq = [mundo(-h, -WV), mundo(h, -WV), mundo(h, WV), mundo(-h, WV)]
    r["_recorte"] = {"poligono": [c for q in esq for c in q]}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    return pz.get("largo_m", 600) / 2.0, WV, math.radians(pz.get("rumbo", 0))
