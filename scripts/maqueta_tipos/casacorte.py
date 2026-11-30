"""Pieza «casacorte» (m461): la casa de dos aguas de /pueblo-100 (la del objeto casa con la cubierta de pueblo.js: 7 m de
frente, muros a 3 m, cumbrera a 5.4 m) CORTADA por la mitad, de frente, para ver adentro: el fogón abierto (tres piedras,
leña, brasas, la olla) y el HUMO que sube y se queda bajo el techo. Sin gente y sin material declarado: es la escena «el
humo se queda dentro» (desde fuera, `cocinas` lo dibuja saliendo por encima del techo).

Centrada en `lugar` (el pie del corte, al centro de la fachada cortada) y orientada por `rumbo` (f: del fondo hacia el
CORTE; l: a su izquierda). METROS × `tamano`. El nivel del humo es `humo` (0–1) y un evento lo mueve con la fase «humo»
(la fase manda: casacorte.js lee ctx.cuadro.fases[id].humo).

La pieza PUBLICA `_lugares` (también «<id>.<lugar>»): fogon, humo (bajo la cumbrera, con `lev`), techo (la cumbrera),
corte (el centro de la fachada cortada, a media altura) y `_recorte` (con `suelo: true`: la huella del piso).
Resuelta: {x, y, rumbo, tamano, humo, fogon, muebles, semilla}."""
import math

ANCHO, FONDO, MURO, CUMBRE = 7.0, 4.0, 3.0, 5.4
FOGON = (-2.1, -1.35)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "humo": max(0.0, min(1.0, float(p["humo"]))), "fogon": bool(p["fogon"]), "muebles": bool(p["muebles"]),
         "semilla": int(p["semilla"])}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(f, v):
        return [r["x"] + (f * ux - v * uy) * k, r["y"] + (f * uy + v * ux) * k]

    hw = ANCHO / 2 + 0.9
    esq = [mundo(-FONDO - 0.5, -hw), mundo(0.9, -hw), mundo(0.9, hw), mundo(-FONDO - 0.5, hw)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in esq for c in q], "suelo": True}]
    lug = {"fogon": ("Fogón", FOGON, 0.9, 0.5), "humo": ("Humo bajo el techo", (-0.6, 0.0), 0.9, 4.0),
           "techo": ("Techo", (-0.6, 0.0), 0.6, CUMBRE), "corte": ("Casa en corte", (-0.4, 0.0), 0.7, 2.4)}
    r["_lugares"] = {}
    for i, (nombre, (f, v), peso, z) in lug.items():
        x, y = mundo(f, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(z * k, 2)}
    return r


def centro(pz, G):
    """El centro de la casa (el corte queda en f = 0; la casa va 4 m hacia atrás)."""
    a = math.radians(pz.get("rumbo", 0))
    um = float(getattr(getattr(G, "S", None), "unidad_m", 1.0) or 1.0) if G is not None else 1.0
    d = -FONDO / 2 * pz.get("tamano", 1) / um
    return pz["x"] + d * math.cos(a), pz["y"] + d * math.sin(a)


def huella_m(pz):
    """Medio largo (a lo largo de la fachada), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (ANCHO / 2 + 0.9) * k, (FONDO / 2 + 0.7) * k, math.radians(pz.get("rumbo", 0))
