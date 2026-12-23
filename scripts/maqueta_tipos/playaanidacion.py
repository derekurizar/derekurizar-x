"""Pieza «playaanidacion»: una playa GENÉRICA de arena negra volcánica del Pacífico (oleaje, zona de mareas, berma de la
marea alta, franja de arena seca, duna baja con vegetación de playa escasa y, más atrás, bosque seco, cultivos y casas),
con la anidación de UNA parlama ilustrativa (llegar, cavar, poner, volver) y la liberación de crías (liberar, al_mar).
Centrada en `lugar` (el nido) y orientada por `rumbo` (u: del mar hacia tierra; v: a su izquierda). METROS × `tamano`.

Franjas (u, con A = `ancho_playa_m`): el mar (u < UO = −0.55·A), la zona de mareas en pendiente ≤ 5 % (UO … UB = −0.2·A),
la berma (UB … UB + 3), la arena seca (… UD = 0.45·A), la duna (UD … UD + 22) y la tierra de atrás. El nido en (0, 0); la
liberación en v = VL0, con la línea de salida en u = UL = UO + 0.2·A (`salida`).
La pieza PUBLICA:
- `_alturas`: el perfil de la playa y la duna (perfiles a lo largo de v) y la tierra de atrás (plano);
- `_lugares` (también «<id>.<lugar>»): orilla, rompiente, marea-alta, nido, duna, liberacion, publico y crias (el centro del grupo
  de crías que corre: con eventos `fase` «liberar»/«al_mar» de esta pieza, por TRAMOS cada medio segundo, para que la
  cámara lo siga; m-b5);
- `_caminos`: «<id>.subida» (del agua al nido: la que sigue la parlama) y «<id>.regreso» (del nido al agua).
La misma geometría vive en video/maqueta/piezas/playaanidacion.js (las mismas fórmulas y constantes)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

TAU = 2 * math.pi
HS = 0.04           # la playa sobre el suelo del mundo (lo mismo en el .js)
LV = 220.0          # medio largo de la pieza a lo largo de v
VL0 = -16.0         # dónde se hace la liberación (v)
UT = 140.0          # cuánto entra la tierra detrás de la duna


def franjas(A):
    """UO (la orilla), UB (la berma), UD (el pie de la duna)."""
    return -0.55 * A, -0.2 * A, 0.45 * A


def salida(A):
    """UL, la línea de salida de la liberación: a 0.2·A del agua (2026-12-11: la rompiente a pocos metros delante de las
    crías; antes, UB + 2.5). Lo mismo en el .js."""
    return -0.55 * A + 0.2 * A


def perfil(u, A):
    """La altura (m) de la playa a u metros del nido (negativa bajo el agua)."""
    UO, UB, UD = franjas(A)
    if u <= UO:
        return max(-1.2, (u - UO) * 0.05)
    if u <= UB:
        return (u - UO) * 0.045
    hb0 = (UB - UO) * 0.045
    if u <= UB + 3:
        s = (u - UB) / 3
        return hb0 + 0.3 * s * s * (3 - 2 * s)
    hb = hb0 + 0.3
    if u <= UD:
        return hb + (u - UB - 3) * 0.012
    hd = hb + (UD - UB - 3) * 0.012
    if u <= UD + 10:
        s = (u - UD) / 10
        return hd + 2.4 * s * s * (3 - 2 * s)
    if u <= UD + 22:
        s = (u - UD - 10) / 12
        return hd + 2.4 - 0.9 * s * s * (3 - 2 * s)
    return hd + 1.5


def subida(q, A, sem):
    """El camino de la parlama (q 0–1): del agua (u = UO − 3) al nido (0, 0), buscando sitio."""
    UO = franjas(A)[0]
    u0 = UO - 3
    f = (sem * 0.913) % TAU
    return u0 * (1 - q), 2.6 * (1 - q) + 1.5 * math.sin(q * math.pi * 2 + f) * math.sin(q * math.pi)


def regreso(q, A, sem):
    """Del nido de vuelta al agua (q 0–1)."""
    UO = franjas(A)[0]
    u0 = UO - 3
    f = (sem * 1.37) % TAU
    return u0 * q, -3.2 * q - 1.1 * math.sin(q * math.pi * 1.5 + f) * math.sin(q * math.pi)


def centro_crias(lib, mar, A):
    """(u, v) del grupo de crías con las fases liberar y al_mar (lo mismo que el .js: las que siguen en la arena)."""
    UO, UB, _ = franjas(A)
    UL = salida(A)
    LU, U1 = UL - 0.15, UO - 0.6
    if mar <= 0:
        return (LU + 0.5 if lib > 0 else UL + 0.6), VL0
    su, n = 0.0, 0
    for i in range(48):                     # la misma reparticion que el .js (d0 0–0.5, llegan al agua con al_mar 0.92–1), muestras fijas
        d0 = 0.5 * ((i * 0.618034) % 1.0)
        dur = max(0.3, 0.92 + 0.08 * ((i * 0.754878) % 1.0) - d0)
        q = max(0.0, min(1.0, (mar - d0) / dur))
        if 0 < q < 1:
            su += LU + (UO + 3.6 - LU) * q / 0.9 if q < 0.9 else UO + 3.6 + (U1 - UO - 3.6) * (q - 0.9) / 0.1
            n += 1
    return (su / n if n else U1), VL0


def _valor_fase(evs, t):
    """El valor de una fase en t con sus eventos `fase` (el máximo del cuadro, como ctx.fase), o None si nadie escribe."""
    val = None
    for e in evs:
        t0, dur = float(e.get("t", 0)), max(0.05, float(e.get("dur", 1)))
        if t < t0:
            continue
        u = min(1.0, (t - t0) / dur)
        if u >= 1 and e.get("sostener") is False:
            continue
        w = u if e.get("curva") == "lineal" else u * u * (3 - 2 * u)
        v = float(e.get("de", 0)) + (float(e.get("a", 1)) - float(e.get("de", 0))) * w
        val = v if val is None else max(val, v)
    return val


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "ancho_playa_m": float(p["ancho_playa_m"]), "escena": p.get("escena") or "anidacion",
         "llegar": float(p["llegar"]), "cavar": float(p["cavar"]), "poner": float(p["poner"]),
         "volver": float(p["volver"]), "liberar": float(p["liberar"]), "al_mar": float(p["al_mar"]),
         "crias": int(p["crias"]), "personajes": bool(p.get("personajes", True)), "publico": bool(p.get("publico", True)),
         "barrera": bool(p.get("barrera", True)), "semilla": int(p["semilla"]), "usa": ["persona"],
         "cria_escala": float(p.get("cria_escala", 3)), "oleaje": float(p.get("oleaje", 0.6))}
    if r["personajes"]:
        r["usa"] = ["vecino_urbano", "vecina_urbana", "joven_urbano", "nina", "nino", "persona"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    A, sem = r["ancho_playa_m"], r["semilla"]
    UO, UB, UD = franjas(A)
    UL = salida(A)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    campos = []
    u = UO
    while u < UD + 22:
        z = (HS + max(0.0, perfil(u, A))) * k
        campos.append(RL.perfil([mundo(u, -LV) + [z], mundo(u, LV) + [z]], 0.55 * k))
        u += 1.0
    u1 = UD + 22
    campos.append(RL.plano([mundo(u1, -LV), mundo(u1, LV), mundo(u1 + UT, LV), mundo(u1 + UT, -LV)],
                           (HS + perfil(u1 + 1, A)) * k))
    r["_alturas"] = campos

    lug = {"orilla": ("Orilla", (UO + 1.0, 0.0), 0.6), "marea-alta": ("Marea alta", (UB + 0.5, 0.0), 0.6),
           "nido": ("Nido", (0.0, 0.0), 0.9), "duna": ("Duna", (UD + 6.0, 0.0), 0.5),
           "liberacion": ("Liberación", (UL, VL0), 0.8), "publico": ("Público", (UL + 6.0, VL0), 0.5),
           "crias": ("Crías", centro_crias(r["liberar"], r["al_mar"], A), 0.8),
           # (2026-12-11) donde rompen las olas cercanas (7–15 m del agua), frente a la liberación o al nido
           "rompiente": ("Rompiente", (UO - 9.0, VL0 if r["escena"] == "liberacion" else 0.0), 0.5)}
    r["_lugares"] = {}
    for i, (nombre, (uu, vv), peso) in lug.items():
        x, y = mundo(uu, vv)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    if r["escena"] == "liberacion" or r["liberar"] > 0 or r["al_mar"] > 0:
        r["_centro"] = [round(c, 2) for c in mundo((UL + UO) / 2, VL0)]
    n = 24
    r["_caminos"] = {p["id"] + ".subida": cadena([mundo(*subida(j / n, A, sem)) for j in range(n + 1)]),
                     p["id"] + ".regreso": cadena([mundo(*regreso(j / n, A, sem)) for j in range(n + 1)])}
    return r


def con_eventos(lista, eventos, X):
    """El lugar «crias» sigue al grupo que corre: TRAMOS cada medio segundo de los eventos `fase` «liberar»/«al_mar»."""
    out = {}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    for pz in lista:
        evs = {n: [e for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == pz["id"] and e.get("nombre") == n]
               for n in ("liberar", "al_mar")}
        todos = evs["liberar"] + evs["al_mar"]
        if not todos:
            continue
        A, k = pz["ancho_playa_m"], pz["tamano"] / um
        a = math.radians(pz["rumbo"])
        ux, uy = math.cos(a), math.sin(a)
        t0 = min(float(e.get("t", 0)) for e in todos)
        t1 = max(float(e.get("t", 0)) + float(e.get("dur", 1)) for e in todos)
        tramos, t = [], t0
        while t <= t1 + 0.26:
            lib = _valor_fase(evs["liberar"], t)
            mar = _valor_fase(evs["al_mar"], t)
            lib = pz["liberar"] if not lib else lib
            mar = pz["al_mar"] if not mar else mar
            u, v = centro_crias(lib, mar, A)
            tramos.append({"desde_t": round(t, 2), "x": round(pz["x"] + (u * ux - v * uy) * k, 2),
                           "y": round(pz["y"] + (u * uy + v * ux) * k, 2)})
            t += 0.5
        out[pz["id"]] = {"crias": {"nombre": "Crías", "peso": 0.8, "tramos": tramos}}
        # para los gates (M3D6, M3D9): lo que mueven esos eventos pasa en la liberación, no en el nido
        if not any(e.get("tipo") == "fase" and e.get("pieza") == pz["id"] and e.get("nombre") in ("llegar", "cavar", "poner", "volver")
                   for e in eventos):
            UO, UB, _ = franjas(A)
            u, v = (salida(A) + UO) / 2, VL0
            pz["_centro"] = [round(pz["x"] + (u * ux - v * uy) * k, 2), round(pz["y"] + (u * uy + v * ux) * k, 2)]
    return out


def centro(pz, G):
    """Donde pasa lo que cuenta la pieza: la liberación (si es su escena, o si solo la mueven sus fases) o el nido."""
    if pz.get("_centro"):
        return tuple(pz["_centro"])
    return pz["x"], pz["y"]
