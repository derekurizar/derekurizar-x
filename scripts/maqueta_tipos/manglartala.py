"""Pieza «manglartala»: el BORDE de un manglar genérico de la costa sur visto desde su estero (esquema, no un lugar real):
el estero turbio y poco hondo, el lodo, la franja de mangle rojo con raíces zancudas al borde del agua (en tramos con
huecos), mangle blanco y negro (neumatóforos) en medio, botoncillo hacia tierra firme, la cerca con su tranquera y el
potrero detrás, con casas aisladas al fondo. Tres fases: «talar» (un claro en el borde: los árboles caen y quedan los
tocones y los troncos), «sembrar» (vecinos en cuclillas clavan propágulos parados en MANCHONES de 10–15, separados 5 m:
nucleación, no hilera) y «comer» (el ganado entra por la tranquera, se come y pisotea lo sembrado); y una cuarta,
«resembrar»: otra zona del borde (un hueco del manglar abierto al estero, a `resiembra_lado` del claro, con el bosque entre
ella y el potrero: el ganado no llega) donde otros vecinos siembran manchones iguales; la primera siembra no cambia.

Centrada en `lugar` (el centro del claro, a la altura de la siembra) y orientada por `rumbo` = hacia dónde queda tierra
adentro, del estero al potrero (v); u corre a lo largo de la orilla (rumbo − 90). Todo en METROS locales × `tamano`.
Plana (el lodo apenas sube hacia tierra): no publica relieve.

Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>», con `lev`): bosque, borde, tocones, siembra, potrero, tranquera,
estero y resiembra. La misma traza vive en video/maqueta/piezas/manglartala.js (VF, VS, PASO, manchones).
Resuelta: {x, y, rumbo, tamano, ancho_claro, manchones, propagulos, gente, ganado, talar, talar_desde, talar_s, sembrar,
sembrar_desde, sembrar_s, comer, comer_desde, comer_s, resembrar, resembrar_desde, resembrar_s, resiembra_lado, personajes,
casas, semilla, usa}."""
import math

VF = 15.5      # la cerca (v)
VS = 1.0       # el centro de la siembra (v)
PASO = 5.0     # entre manchones (m): nucleación, grupos separados 5 m
DR = 21.0      # la resiembra: su centro a lado · (ancho_claro / 2 + DR) a lo largo de la orilla
VR = -1.5      # … y a VR (v) del claro: en el borde, junto al agua


def manchones(nm):
    """Los centros (u, v) de los manchones: una fila si son < 4, dos si no; 5 m entre centros."""
    nm = max(2, min(8, int(nm)))
    filas = 2 if nm >= 4 else 1
    nc = int(math.ceil(nm / filas))
    out = []
    for j in range(nm):
        r, c = j // nc, j % nc
        ncr = nm - nc * (filas - 1) if r == filas - 1 else nc
        u = (c - (ncr - 1) / 2.0) * PASO
        v = VS + ((-PASO / 2 if r == 0 else PASO / 2) if filas > 1 else 0.0)
        out.append((u, v))
    return out


def _num(p, k, d):
    v = p.get(k)
    return d if v is None else float(v)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    personajes = bool(p.get("personajes", True))
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": _num(p, "rumbo", 90.0), "tamano": _num(p, "tamano", 1.0),
         "ancho_claro": max(18.0, min(44.0, _num(p, "ancho_claro", 20.0))),
         "manchones": max(2, min(8, int(p.get("manchones", 6) or 6))),
         "propagulos": max(10, min(15, int(p.get("propagulos", 12) or 12))),
         "gente": max(0, min(6, int(p.get("gente", 4) if p.get("gente") is not None else 4))),
         "ganado": max(0, min(8, int(p.get("ganado", 4) if p.get("ganado") is not None else 4))),
         "talar": _num(p, "talar", 0.0), "talar_desde": p.get("talar_desde"), "talar_s": _num(p, "talar_s", 6.0),
         "sembrar": _num(p, "sembrar", 0.0), "sembrar_desde": p.get("sembrar_desde"), "sembrar_s": _num(p, "sembrar_s", 14.0),
         "comer": _num(p, "comer", 0.0), "comer_desde": p.get("comer_desde"), "comer_s": _num(p, "comer_s", 10.0),
         "resembrar": _num(p, "resembrar", 0.0), "resembrar_desde": p.get("resembrar_desde"),
         "resembrar_s": _num(p, "resembrar_s", 14.0), "resiembra_lado": -1 if _num(p, "resiembra_lado", 1) < 0 else 1,
         "personajes": personajes, "casas": bool(p.get("casas", True)), "semilla": int(p.get("semilla", 1) or 1),
         "usa": ["campesino", "persona", "vaca"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    wx, wy = math.cos(a), math.sin(a)          # v: tierra adentro
    ax, ay = wy, -wx                           # u: a lo largo de la orilla

    def mundo(u, v):
        return [r["x"] + (u * ax + v * wx) * k, r["y"] + (u * ay + v * wy) * k]

    CL = r["ancho_claro"] / 2
    lug = {"bosque": ("Manglar", (-CL - 9.0, 1.0), 0.6, 4.0),
           "borde": ("Borde del manglar", (CL + 8.0, -6.5), 0.6, 1.2),
           "tocones": ("Claro talado", (0.0, -4.0), 0.7, 0.5),
           "siembra": ("Siembra", (0.0, VS), 0.8, 0.3),
           "potrero": ("Potrero", (0.0, VF + 12.0), 0.6, 1.0),
           "tranquera": ("Tranquera", (0.0, VF), 0.4, 1.0),
           "estero": ("Estero", (0.0, -22.0), 0.5, 0.1),
           "resiembra": ("Resiembra", (r["resiembra_lado"] * (CL + DR), VR), 0.8, 0.3)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
