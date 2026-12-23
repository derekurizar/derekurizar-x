"""Pieza «golfeteorilla»: la orilla de un ensanche de río tropical de tierras bajas junto al mar (genérico, esquema, no a
escala), con su muelle chico, el rancho de palma, la lancha que llega y, con `corte`, la ventana bajo el agua con el manatí
y la capa dulce de arriba sobre el agua salobre. Centrada en `lugar` (la línea del agua donde nace el muelle) y orientada
por `rumbo` (u: de la tierra al agua abierta; v: a su izquierda). METROS × `tamano`; z = altura sobre el espejo del agua.

- EL BLOQUE: u de −UL (la selva) a UC (la CARA DEL CORTE del agua, la que se ve de frente con azimut = rumbo + 90), v de
  −VB a VB, y DB de hondo bajo el espejo (el agua llega a DW en la cara; profundidad exagerada, sin número). El espejo queda
  DB sobre el suelo del mundo.
- SIN CORTE (o con la fase «corte» en 0): la tierra, la selva y el agua siguen alrededor hasta perderse (la otra orilla,
  baja, a lo lejos); la fase «corte» las hunde y deja el bloque.
La pieza PUBLICA `_alturas` (la tierra a HT, el agua a ras y la cubierta del muelle a HM) y sus lugares: agua, fondo,
capa-dulce, manati, orilla, manglar, selva, muelle, mirador, lancha (donde se detiene), lancha-entrada y otra-orilla (sin
corte). La misma geometría vive en video/maqueta/piezas/golfeteorilla.js (constantes con el mismo nombre).
Resuelta: {x, y, rumbo, tamano, corte, capa_dulce, lanchas, visitantes, llegada, cayucos, manglar, jacinto, manatis, aves,
muelle, en_muelle, personajes, semilla, muelle_v, fondo, limite_capas, usa}. Con `fondo` «sedimento» y corte, publica además
`lecho` (delante de la cara, sobre el suelo del mundo); siempre `limite` (la línea entre las capas en la cara) y, con gente
en el muelle, `visitantes` (la punta del rancho).
- `fondo_alto` (0.3–1; 1 = el de siempre): el sedimento de la cara se adelgaza (SED × f) y el agua de la ventana se hace más
  honda (DW × (1 + 1.8 (1 − f))): el espejo sube sobre el suelo del mundo (`_alturas`) y los lugares bajo el agua bajan con
  el fondo; el manatí sigue a la altura de siempre (a media agua). `manati_escala` (1–1.6) lo agranda.
- El lugar «manati» SIGUE al manatí (m443: `tramos` cada 0.5 s de 0 a `duracion_s`): el paso de motor.js (`MANATI`, `w` y
  `f0` del azar fijo de la pieza, el mismo ctx.hash) en Python. Su `lev` es la altura donde pace (un tramo no lleva lev)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos._movimiento import hash_

UL, UC, VB = 45.0, 40.0, 30.0
HT, DW, SED = 0.5, 7.5, 2.5
DB = DW + SED
HM = 1.15
VM, MU0, MU1, MW = 12.0, -6.0, 16.0, 1.0
RU0, RU1, RV = 16.0, 22.0, 3.2
UX, VX, UBK = UC + 650.0, VB + 350.0, UL + 260.0
ZH = -0.42 * DW
MANATI = [(UC - 3.0, -11.0, 8.0), (UC - 9.5, -15.0, 6.0)]   # (u, vc, Av): el mismo de golfeteorilla.js
PASO_T, DUR_SIN = 0.5, 90.0   # el lugar «manati»: un tramo cada PASO_T s; sin `duracion_s`, hasta DUR_SIN


def hondo(fa):
    """(f, dw, db) de `fondo_alto`: lo mismo que hondo() de golfeteorilla.js."""
    f = min(1.0, max(0.3, float(fa)))
    dw = DW * (1 + 1.8 * (1 - f))
    return f, dw, dw + SED * f


def paso_manati(semilla, np_, t, i=0):
    """(u, v) del manatí i en t: manatiEn de golfeteorilla.js (sem = semilla·7919 + np·104729; hz(i, k) = hash(i + sem, k))."""
    sem = int(semilla) * 7919 + int(np_) * 104729
    w = 2 * math.pi / (52 + 14 * hash_(i + sem, 410))
    f0 = hash_(i + sem, 411) * 2 * math.pi
    u, vc, av = MANATI[i]
    return u, vc + av * math.sin(w * t + f0)
NOMBRES = {"agua": "El agua", "fondo": "El fondo", "capa-dulce": "La capa dulce", "manati": "El manatí",
           "orilla": "La orilla", "manglar": "El manglar", "selva": "La selva baja", "muelle": "El muelle",
           "mirador": "El mirador", "lancha": "La lancha", "lancha-entrada": "Lancha (entrada)",
           "otra-orilla": "La otra orilla", "salobre": "El agua salobre", "limite": "El límite de las capas",
           "lecho": "El fondo de sedimento", "visitantes": "Los visitantes"}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "corte": bool(p["corte"]), "capa_dulce": min(1.0, max(0.0, float(p["capa_dulce"]))),
         "lanchas": int(p["lanchas"]), "visitantes": int(p["visitantes"]),
         "llegada": min(1.0, max(0.0, float(p["llegada"]))), "cayucos": int(p["cayucos"]),
         "manglar": min(1.0, max(0.0, float(p["manglar"]))), "jacinto": min(1.0, max(0.0, float(p["jacinto"]))),
         "manatis": int(p["manatis"]), "aves": int(p["aves"]), "muelle": bool(p["muelle"]),
         "en_muelle": int(p["en_muelle"]) if p["muelle"] else 0, "personajes": bool(p["personajes"]),
         "semilla": int(p["semilla"]),
         "muelle_v": min(24.0, max(-8.0, float(p.get("muelle_v", VM)))),
         "fondo": p.get("fondo", "sedimento") if p.get("fondo", "sedimento") in ("sedimento", "pradera") else "sedimento",
         "limite_capas": min(1.0, max(0.0, float(p.get("limite_capas", 0.7)))),
         "fondo_alto": min(1.0, max(0.3, float(p.get("fondo_alto", 1.0)))),
         "manati_escala": min(1.6, max(1.0, float(p.get("manati_escala", 1.0))))}
    _, dw, db = hondo(r["fondo_alto"])
    esc = r["manati_escala"]
    usa = []
    if r["lanchas"] > 0:
        usa.append("lancha")
    if r["cayucos"] > 0:
        usa.append("cayuco")
    if r["en_muelle"] > 0:
        usa += ["vecino_urbano", "vecina_urbana", "joven_urbano", "universitaria"] if r["personajes"] else []
        usa.append("persona")
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def rect(u0, u1, v0, v1):
        return [mundo(u0, v0), mundo(u1, v0), mundo(u1, v1), mundo(u0, v1)]

    # el relieve: el agua a ras (todo el bloque o, sin corte, hasta la otra orilla), la tierra a HT y el muelle a HM
    if r["corte"]:
        agua, tierra = rect(-UL, UC, -VB, VB), rect(-UL, -5.0, -VB, VB)
    else:
        agua, tierra = rect(-UBK, UX, -VX, VX), rect(-UBK, -5.0, -VX, VX)
    campos = [RL.plano(agua, db * k), RL.plano(tierra, (db + HT) * k)]
    vm = r["muelle_v"]
    if r["muelle"]:
        campos.append(RL.plano(rect(MU0, MU1, vm - MW, vm + MW), (db + HM) * k))
        campos.append(RL.plano(rect(RU0, RU1, vm - RV, vm + RV), (db + HM) * k))
    r["_alturas"] = campos

    # el manatí pace a la altura del fondo de siempre (DW), más alto si es más grande: con `fondo_alto` < 1, a media agua
    sitios = {"agua": (UC - 12.0, -6.0, 0.0, 0.6), "fondo": (UC - 1.0, -10.0, -(dw - 0.6), 0.7),
              "capa-dulce": (UC - 1.0, -10.0, ZH * 0.45, 0.7), "salobre": (UC - 1.0, -10.0, (ZH - dw) / 2.0, 0.6),
              "manati": (UC - 3.0, -11.0, -(DW - 0.78 * esc - 0.82), 0.8), "orilla": (-2.0, -8.0, 0.4, 0.6),
              "manglar": (-3.0, -14.0, 4.0, 0.6), "selva": (-26.0, 0.0, 8.0, 0.5),
              "lancha": (10.0, vm + 2.6, 0.6, 0.7), "limite": (UC - 1.0, -10.0, ZH, 0.7),
              "lancha-entrada": ((UC - 5.0, VB - 3.0, 0.6, 0.4) if r["corte"] else (110.0, 60.0, 0.6, 0.4))}
    if r["muelle"]:
        sitios["muelle"] = (6.0, vm, HM, 0.6)
        sitios["mirador"] = ((RU0 + RU1) / 2.0, vm, HM + 1.4, 0.7)
        if r["en_muelle"] > 0:
            sitios["visitantes"] = (RU1 - 0.8, vm, HM + 1.1, 0.7)
    if r["fondo"] == "sedimento" and r["corte"]:
        # el lecho delante de la cara del corte: fuera del bloque el suelo es el del mundo (lev sobre él, no sobre el agua)
        sitios["lecho"] = (UC + 12.0, -10.0, 0.3, 0.5)
    if not r["corte"]:
        sitios["otra-orilla"] = (UX - 30.0, 0.0, 6.0, 0.4)
    r["_lugares"] = {}
    for i, (u, v, lev, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    # el lugar «manati» sigue al manatí mientras nada (m443): un tramo cada PASO_T s (np = cuántas de este tipo van antes:
    # el mismo orden que la lista de motor.js)
    if r["manatis"] > 0:
        np_ = sum(1 for q in (getattr(X, "piezas", None) or []) if q.get("tipo") == "golfeteorilla")
        dur = float(getattr(X, "dur", 0) or 0) or DUR_SIN
        tramos = []
        for j in range(int(math.ceil(dur / PASO_T)) + 1):
            t = j * PASO_T
            u, v = paso_manati(r["semilla"], np_, t)
            x, y = mundo(u, v)
            tramos.append({"desde_t": round(t, 2), "x": round(x, 2), "y": round(y, 2)})
        r["_lugares"]["manati"] = dict(r["_lugares"]["manati"], x=tramos[0]["x"], y=tramos[0]["y"], tramos=tramos)
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (UL + UC) / 2 * k, VB * k, math.radians(pz.get("rumbo", 0))
