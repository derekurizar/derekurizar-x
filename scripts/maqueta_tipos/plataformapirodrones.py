"""Pieza «plataformapirodrones»: el sitio de lanzamiento GENÉRICO de un show de pirodrones (escenario, en esquema).
Centrada en `lugar` (el centro de la plataforma) y orientada por `rumbo` (u: de la mesa de control hacia la plataforma;
v: a su izquierda). Todo en METROS × `tamano`.

- La plataforma: `filas` filas (a lo largo de u) de `por_fila` drones (a lo largo de v), cada `paso_m` m. Esquema: ninguna
  fuente describe filas, número por fila ni plataforma.
- La mesa de control bajo su carpa, a MESA_DU m detrás del borde de la plataforma (u negativo); la cuadrilla descansa en
  una línea entre las dos (U_DESCANSO m antes del borde).
- Su RELIEVE (`_alturas`): un plano a BASE m en un círculo de radio `radio` (el pasto, la plataforma y la carpa los dibuja
  el módulo encima). `_recorte` (con `suelo: true`): esa huella.
- Sus LUGARES (`_lugares`; también «<id>.<lugar>»): filas, mesa (con lev), pantalla (lev), operadores (lev: sus caras, de
  frente a una cámara con azimut = rumbo − 90), carpa (lev), cuadrilla, dron (el
  del centro de la fila más cercana a la mesa, lev), modulo (su módulo de fuegos, lev), cielo (sobre la plataforma, a
  `alto_m`).
La misma traza vive en video/maqueta/piezas/plataformapirodrones.js (MESA_DU, U_DESCANSO, MESA_OFF, OP_DU, el radio).
Resuelta: {x, y, rumbo, tamano, filas, por_fila, paso_m, tamano_dron, cuadrilla, operadores, colocar, despegar, ceder,
fuegos, alto_m, entorno, pantalla_encendida, brillo_pantalla, operadores_lado, volver, personajes, semilla, usa}.
`operadores_lado` mueve mesa, pantalla y operadores (los lugares también): «camara» = los operadores entre la cámara típica y
la mesa, sus monitores encendidos de cara a ellos (y a la cámara); «plataforma» = de cara a la cámara, la pantalla de espaldas."""
import math

from maqueta_tipos import _relieve as RL

BASE = 0.1
MESA_DU = 8.0        # del borde de la plataforma (u = −LU) al centro de la carpa
U_DESCANSO = 2.4     # la línea donde espera la cuadrilla, antes del borde
MESA_OFF = -0.75     # la mesa, hacia afuera del centro de la carpa (lejos de la plataforma)
OP_DU = 0.07         # los operadores, del lado de la plataforma, sentados de cara hacia afuera
# operadores_lado «camara» (defecto): la mesa hacia el centro de la carpa y los operadores de afuera, de espaldas a la cámara
# típica (azimut = rumbo − 90), cada uno frente a su monitor encendido (a MON_DU de la mesa, del lado de la plataforma)
MESA_OFF_C = -0.1
OP_DU_C = -0.92
MON_DU = 0.17
LADOS = ("camara", "plataforma")


def medidas(r):
    """(LU, LV, R): medio largo y medio ancho de la plataforma y el radio del suelo propio (m, sin `tamano`)."""
    p = r["paso_m"] * max(1.0, r["tamano_dron"] / 1.4)
    lu = (r["filas"] - 1) / 2 * p + 1.4
    lv = (r["por_fila"] - 1) / 2 * p + 1.4
    rad = max(lu + MESA_DU + 9.0, lv + 10.0, math.hypot(lu, lv) + 5.0, 30.0)
    return lu, lv, rad, p


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")

    def num(k, d):
        v = p.get(k)
        return float(d if v is None else v)

    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": num("rumbo", 0), "tamano": num("tamano", 1),
         "filas": int(num("filas", 10)), "por_fila": int(num("por_fila", 15)), "paso_m": num("paso_m", 2.0),
         "tamano_dron": num("tamano_dron", 1.4), "cuadrilla": int(num("cuadrilla", 12)),
         "operadores": int(num("operadores", 2)), "colocar": num("colocar", 1), "despegar": num("despegar", 0),
         "ceder": num("ceder", 0), "fuegos": num("fuegos", 0), "alto_m": num("alto_m", 24),
         "entorno": bool(p.get("entorno", True)), "semilla": int(num("semilla", 1)),
         "pantalla_encendida": bool(p.get("pantalla_encendida", True)), "volver": bool(p.get("volver", True)),
         "brillo_pantalla": max(0.0, min(1.0, num("brillo_pantalla", 1))),
         "operadores_lado": p.get("operadores_lado") if p.get("operadores_lado") in LADOS else "camara"}
    r["filas"] = max(2, min(20, r["filas"]))
    r["por_fila"] = max(2, min(30, r["por_fila"]))
    r["cuadrilla"] = max(0, min(30, r["cuadrilla"]))
    r["operadores"] = max(1, min(2, r["operadores"]))
    r["personajes"] = bool(p.get("personajes", True))
    r["usa"] = (["joven_urbano", "vecino_urbano", "vecina_urbana", "universitario", "persona"]
                if r["personajes"] else ["persona"])
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    lu, lv, rad, paso = medidas(r)
    r["_alturas"] = [RL.plano([mundo(rad * math.cos(2 * math.pi * i / 48), rad * math.sin(2 * math.pi * i / 48))
                               for i in range(48)], BASE * k)]
    r["_recorte"] = {"x": r["x"], "y": r["y"], "r": round(rad * k, 2), "suelo": True}
    td = r["tamano_dron"]
    u_dron = -(r["filas"] - 1) / 2 * paso
    v_dron = ((r["por_fila"] - 1) // 2 - (r["por_fila"] - 1) / 2) * paso
    uc = -lu - MESA_DU
    if r["operadores_lado"] == "camara":
        mesa, pant, oper = (uc + MESA_OFF_C, 0.85), (uc + MESA_OFF_C + MON_DU, 1.0), (uc + OP_DU_C, 0.95)
    else:
        mesa, pant, oper = (uc + MESA_OFF, 0.85), (uc + MESA_OFF - 0.1, 0.9), (uc + OP_DU, 1.05)
    lug = {"filas": ("Plataforma de drones", (0.0, 0.0), 0.9, 0),
           "mesa": ("Mesa de control", (mesa[0], 0.0), 0.8, mesa[1]),
           "pantalla": ("Computadora", (pant[0], 0.0), 0.6, pant[1]),
           "operadores": ("Operadores", (oper[0], 0.0), 0.8, oper[1]),
           "carpa": ("Carpa", (uc, 0.0), 0.5, 3.0),
           "cuadrilla": ("Cuadrilla", (-lu - U_DESCANSO, 0.0), 0.6, 0),
           "dron": ("Pirodron", (u_dron, v_dron), 0.7, 0.2 * td),
           "modulo": ("Módulo de fuegos", (u_dron, v_dron), 0.5, 0.06 * td),
           "cielo": ("Sobre la plataforma", (0.0, 0.0), 0.4, r["alto_m"])}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][i] = d
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    _, _, rad, _ = medidas({"paso_m": pz.get("paso_m", 2.0), "tamano_dron": pz.get("tamano_dron", 1.4),
                            "filas": pz.get("filas", 10), "por_fila": pz.get("por_fila", 15)})
    return rad * k, rad * k, math.radians(pz.get("rumbo", 0))
