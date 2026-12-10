"""Pieza «monticuloarrasado»: un potrero GENÉRICO en el borde de una ciudad (esquema) con un montículo de tierra (loma
neutra de barro, sin la parte de arriba), los lotes trazados con estacas alrededor y las calles de tierra de la lotificación;
tractores con cuchilla que lo rebajan, volteos que se llevan la tierra y obreros. Fases: «arrasar» (el montículo baja, la
pila crece y se va en los volteos) y «poblar» (suben las casas de una planta en los lotes). Un bloque de `tamano_m` de lado
centrado en `lugar` y girado por `rumbo` (u: hacia `rumbo`; v: a su izquierda). Nada afirma un sitio, una colonia, una
máquina ni un número: todo es ilustrativo (Esquema).

Disposición (metros; la misma vive en video/maqueta/piezas/monticuloarrasado.js): el montículo en (0, 0), de semiejes
RU = min(3·alto, 38) y RV = 0.82·RU; la calle central (u = 0) que aparece al final de «arrasar»; las calles de la
lotificación en u = ±UC (UC = 44); la pila de tierra en (0, −RV − 12).
Publica sus LUGARES («<id>.<lugar>» y, si nadie más lo usa, «<lugar>»): monticulo (la cima, con `lev`), calle (la calle de
la lotificación del lado oeste), pila, colonia (los lotes al este) y potrero (el centro del bloque); y el CAMINO
«<id>.calle» (esa calle, a lo largo de v).
Resuelta: {x, y, rumbo, L, H, alto, RU, RV, tractores, volteos, obreros, lotes, estado, arrasar_s, arrasar_dur, poblar_s,
poblar_dur, semilla, usa}."""
import math

from maqueta_tipos.esquema import cadena

UC = 44.0


def radios(alto):
    ru = min(3.0 * float(alto), 38.0)
    return ru, 0.82 * ru


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    L = float(p["tamano_m"])
    alto = float(p["alto_monticulo_m"])
    ru, rv = radios(alto)
    r = {"x": round(l["x"], 3), "y": round(l["y"], 3), "rumbo": float(p.get("rumbo", 0) or 0), "L": L, "H": L / 2.0,
         "alto": alto, "RU": ru, "RV": rv, "tractores": int(p["tractores"]), "volteos": int(p["volteos"]),
         "obreros": int(p["obreros"]), "lotes": int(p["lotes"]), "estado": str(p.get("estado") or "intacto"),
         "arrasar_s": None if p.get("arrasar_s") is None else float(p["arrasar_s"]),
         "arrasar_dur": float(p.get("arrasar_dur", 8.0)),
         "poblar_s": None if p.get("poblar_s") is None else float(p["poblar_s"]),
         "poblar_dur": float(p.get("poblar_dur", 6.0)), "semilla": int(p.get("semilla", 1))}
    if r["estado"] not in ("intacto", "arrasado", "poblado"):
        raise ValueError("%s: estado «%s»: intacto, arrasado o poblado" % (que, r["estado"]))
    if r["estado"] != "intacto" and r["arrasar_s"] is not None:
        X.avisos.append("%s: estado %s: `arrasar_s` no hace nada (el montículo ya empieza arrasado)" % (que, r["estado"]))
    if r["estado"] == "poblado" and r["poblar_s"] is not None:
        X.avisos.append("%s: estado poblado: `poblar_s` no hace nada (las casas ya están)" % que)
    usa = ["arbol"]
    if r["obreros"]:
        usa.append("persona")
    r["usa"] = usa
    ang = math.radians(r["rumbo"])
    ux, uy = math.cos(ang), math.sin(ang)

    def W(u, v):
        return round(r["x"] + (u * ux - v * uy) / um, 3), round(r["y"] + (u * uy + v * ux) / um, 3)
    lug = {"monticulo": ("Montículo", 0.0, 0.0, 1.0, alto),
           "calle": ("Calle", -UC, 0.0, 0.6, 0.0),
           "pila": ("Tierra", 0.0, -rv - 12.0, 0.5, 0.0),
           "colonia": ("Lotes", 31.0, rv * 0.5, 0.6, 0.0),
           "potrero": ("Potrero", 0.0, 0.0, 0.4, 0.0)}
    r["_lugares"] = {}
    for k, (nom, u, v, peso, lev) in lug.items():
        x, y = W(u, v)
        r["_lugares"][k] = {"nombre": nom, "x": x, "y": y, "peso": peso, "lev": round(lev / um, 3)}
    h = L / 2.0 - 2.0
    r["_caminos"] = {p["id"] + ".calle": cadena([list(W(-UC, v)) for v in (-h, -h / 2, 0.0, h / 2, h)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo y medio ancho del bloque (m) y el rumbo en radianes."""
    return pz.get("H", 120), pz.get("H", 120), math.radians(pz.get("rumbo", 0))
