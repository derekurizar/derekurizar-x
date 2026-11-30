"""Pieza «selvaruinas»: un parche genérico de selva baja de tierras bajas (dosel cerrado con emergentes) sobre ruinas mayas
cubiertas, como un bloque de maqueta de `tamano_m` de lado centrado en `lugar` y girado por `rumbo` (u: hacia `rumbo`, por
donde la calzada sale del cuadro; v: a su izquierda). Dos estados: `cubierta` (solo la selva; las ruinas son lomas bajo las
copas) y `desnuda` (el terreno sin árboles, gris sombreado como un modelo de terreno, con las estructuras en el acento).
`desnudar_s` hace el paso de cubierta a desnuda con un barrido a lo largo de `rumbo` que dura `barrido_s`; un evento puede
llevarlo también con `ctx.fase(<id>, "desnudar", 0–1)`.

Genérico: ni el plano, ni el polígono, ni el trazado de ningún sitio real; ni el número de montículos ni sus alturas.

Las estructuras (en metros locales, × `S` = tamano_m / 600 acotado a 0.5–1.5 en planta): una plataforma basal con una
pirámide grande y dos menores a sus lados, la plaza con plataformas largas alrededor, la calzada elevada recta que sale de la
plaza hacia +u hasta el borde, la aguada (una hondonada) y `viviendas` montículos chicos.
Publica sus LUGARES («<id>.<lugar>» y, si nadie más lo usa, «<lugar>»): piramide (la cima, con `lev`), plaza, calzada (a
media calzada) y aguada.
Resuelta: {x, y, rumbo, L (lado en unidades), M (unidades por metro), S, estado, desnudar_s, barrido_s, densidad_dosel,
emergentes, calzada, aguada, viviendas, semilla, disp: {...}}."""
import math

# disposición en metros locales ANTES de multiplicar por S (u hacia `rumbo`, v a su izquierda)
PIRAMIDE = (-150.0, 30.0)      # centro de la plataforma basal
PLAZA = (-10.0, 0.0)           # centro de la plaza
AGUADA = (60.0, -170.0)        # centro de la hondonada
ALTO_PIRAMIDE = 9.0 + 38.0     # plataforma + pirámide (m): solo para subir la marca de la cima


def _escala(tamano_m):
    return min(1.5, max(0.5, float(tamano_m) / 600.0))


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    L_m = float(p["tamano_m"])
    S = _escala(L_m)
    estado = p.get("estado") or "cubierta"
    r = {"x": round(l["x"], 3), "y": round(l["y"], 3), "rumbo": float(p.get("rumbo", 0) or 0), "L": L_m / um,
         "M": 1.0 / um, "S": S, "estado": estado,
         "desnudar_s": (None if p.get("desnudar_s") is None else float(p["desnudar_s"])),
         "barrido_s": float(p.get("barrido_s", 3.0)), "densidad_dosel": float(p.get("densidad_dosel", 0.95)),
         "emergentes": float(p.get("emergentes", 0.15)), "calzada": bool(p.get("calzada", True)),
         "aguada": bool(p.get("aguada", True)), "viviendas": int(p.get("viviendas", 20)),
         "semilla": int(p.get("semilla", 1))}
    if estado == "desnuda" and r["desnudar_s"] is not None:
        X.avisos.append("%s: estado desnuda: `desnudar_s` no hace nada (ya empieza sin árboles)" % que)
    # la disposición: lo que sale del borde del bloque se mete
    h = L_m / 2.0 * 0.86

    def cab(u, v):
        return max(-h, min(h, u * S)), max(-h, min(h, v * S))
    pu, pv = cab(*PIRAMIDE)
    zu, zv = cab(*PLAZA)
    au, av = cab(*AGUADA)
    r["disp"] = {"piramide": [pu, pv], "plaza": [zu, zv], "aguada": [au, av]}
    ang = math.radians(r["rumbo"])
    ux, uy = math.cos(ang), math.sin(ang)

    def W(u, v):
        return round(r["x"] + (u * ux - v * uy) / um, 3), round(r["y"] + (u * uy + v * ux) / um, 3)
    lug = {"piramide": ("Pirámide", pu, pv, 0.9, ALTO_PIRAMIDE / um),
           "plaza": ("Plaza", zu, zv, 0.7, 0.0)}
    if r["calzada"]:
        cu = (zu + 60.0 * S + L_m / 2.0) / 2.0
        lug["calzada"] = ("Calzada", cu, zv, 0.6, 0.0)
    if r["aguada"]:
        lug["aguada"] = ("Aguada", au, av, 0.5, 0.0)
    r["_lugares"] = {}
    for k, (nom, u, v, peso, lev) in lug.items():
        x, y = W(u, v)
        d = {"nombre": nom, "x": x, "y": y, "peso": peso}
        if lev:
            d["lev"] = round(lev, 3)
        r["_lugares"][k] = d
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio lado (m) del bloque en las dos direcciones y el rumbo en radianes."""
    h = pz.get("L", 600) / max(1e-9, pz.get("M", 1)) / 2.0
    return h, h, math.radians(pz.get("rumbo", 0))
