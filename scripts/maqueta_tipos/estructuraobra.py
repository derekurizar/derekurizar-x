"""Pieza «estructuraobra»: una obra GENÉRICA (esquema, no a escala, sin lugar real) con dos estructuras en obra gris y
sin fachada, una al lado de la otra: un sistema de MARCOS (columnas, vigas y losas, abierto) y un sistema de MUROS de
concreto (un cajón con sus losas). El bloque de terreno está cortado de frente para que se vea el CIMIENTO de cada una:
zapatas aisladas con pedestal y viga de amarre bajo la de marcos; una placa (losa corrida con vigas de borde) bajo la de
muros. En la obra: grúa torre, andamio, mezcladora, formaletas, varillas y obreros. Centrada en `lugar` y orientada por
`rumbo` (u: de los marcos a los muros; v: a su izquierda; la CARA del corte es v = −WV y se ve de frente con
azimut = rumbo). METROS × `tamano`; z = altura sobre el piso de la obra.

- EL BLOQUE: u de −L a +L, v de −WV a +WV, D de hondo; se apoya en el suelo del mundo (la obra queda D más arriba).
- Publica su relieve (`_alturas`: la tapa plana del bloque) y sus lugares: marcos y muros (en la azotea de cada una),
  cimiento-marcos y cimiento-muros (en la cara del corte, bajo cada una), losa-1 … losa-N (el borde de cada losa de la
  de marcos, o de la de muros si no hay marcos), grua (lo alto del mástil) y mezcladora.
La misma cuenta vive en video/maqueta/piezas/estructuraobra.js (constantes y `centros`)."""
import math

from maqueta_tipos import _relieve as RL

L, WV, D = 48.0, 26.0, 8.0
HU = 7.0                        # medio largo (u) de cada estructura
VB0, VB1 = -WV + 0.6, -WV + 12.6
PISO = 3.2
GU, GV = 0.0, -6.0              # el mástil de la grúa
MEZ = (7.0, 1.0)
SISTEMAS = ("marcos", "muros")
NOMBRES = {"marcos": "Marcos", "muros": "Muros", "cimiento-marcos": "Cimiento de los marcos",
           "cimiento-muros": "Cimiento de los muros", "grua": "Grúa", "mezcladora": "Mezcladora"}


def centros(sistemas):
    """u del centro de cada estructura: las dos a ±21; una sola, a ±12 (la grúa queda en el medio)."""
    d = 21.0 if len(sistemas) == 2 else 12.0
    return {s: (-d if s == "marcos" else d) for s in sistemas}


def alto(pisos, sistema):
    """z de la azotea: los marcos con sus N losas; los muros con N−1 losas y el último piso en formaleta."""
    return pisos * PISO + 0.25 if sistema == "marcos" else pisos * PISO


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    sis = p.get("sistemas") or list(SISTEMAS)
    malos = [s for s in sis if s not in SISTEMAS]
    if malos or not sis:
        raise X.m3.Falla("M3D2", "%s: `sistemas` lleva «marcos», «muros» o los dos (trae %s)" % (que, ", ".join(map(str, malos)) or "nada"))
    sis = [s for s in SISTEMAS if s in sis]
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p.get("tamano", 1)),
         "pisos": int(p["pisos"]), "sistemas": sis, "obreros": int(p["obreros"]), "grua": bool(p["grua"]),
         "semilla": int(p["semilla"])}
    usa = []
    if r["obreros"]:
        usa.append("persona")
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    esq = [mundo(-L, -WV), mundo(L, -WV), mundo(L, WV), mundo(-L, WV)]
    r["_alturas"] = [RL.plano(esq, D * k)]
    C = centros(sis)
    vm = (VB0 + VB1) / 2
    sitios = {}
    for s in sis:
        sitios[s] = (C[s], vm, D + alto(r["pisos"], s) + 1.0, 0.8, NOMBRES[s])
        sitios["cimiento-" + s] = (C[s], -WV, D - (1.8 if s == "marcos" else 1.0), 0.5, NOMBRES["cimiento-" + s])
    sl = "marcos" if "marcos" in sis else "muros"
    nl = r["pisos"] if sl == "marcos" else r["pisos"] - 1
    for i in range(1, nl + 1):
        sitios["losa-%d" % i] = (C[sl], VB0, D + i * PISO, 0.4, "Losa %d" % i)
    if r["grua"]:
        sitios["grua"] = (GU, GV, D + r["pisos"] * PISO + 9.0, 0.4, NOMBRES["grua"])
    sitios["mezcladora"] = (MEZ[0], MEZ[1], D + 1.5, 0.3, NOMBRES["mezcladora"])
    r["_lugares"] = {}
    for i, (u, v, lev, peso, nom) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nom, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (de los marcos a los muros), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
