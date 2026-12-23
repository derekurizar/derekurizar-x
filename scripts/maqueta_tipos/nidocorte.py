"""Pieza «nidocorte»: un bloque de arena de playa cortado de frente con el nido de una tortuga marina al centro del corte
(esquema, METROS reales × `tamano`): la superficie con el rastro arriba; abajo, el hoyo simple con el cuello relleno y la
cámara con los huevos; una regla sin números (rayas cada 10 cm, la de 30 cm en el acento).

Centrada en `lugar` (el pie del corte, al centro de la cara cortada) y orientada por `rumbo` (f: del fondo hacia el CORTE,
que queda en f = 0; l: a su izquierda, a lo largo de la cara). El bloque mide 2·LU de frente, VB de fondo y H de alto; su
superficie (la arena) queda H sobre el suelo del mundo. Fases «abrir», «calentar» y «sombra» (la fase manda).

La pieza PUBLICA `_lugares` (también «<id>.<lugar>», con `lev`): superficie (sobre el nido), a-30cm (en la regla, a 30 cm
bajo la superficie), camara (el centro de la cámara de huevos), regla (su tope) y rastro; los del ENTORNO, en el suelo del
mundo y fuera del bloque y del pasillo de la cámara (2026-12-11): mar (lado l+, de donde llega el rastro), duna, fondo-izq
y fondo-der (detrás del bloque: una casa, un árbol); y `_alturas` (la superficie del bloque). `cerrar` FALLA si un actor
quieto cae sobre el bloque o delante del corte (la casa de 8 m encima del nido dejaba el cuadro vacío: la cámara
quedaba dentro de ella). La misma cuenta vive en video/maqueta/piezas/nidocorte.js (`nido`).
Resuelta: {x, y, rumbo, tamano, profundidad_cm, ancho_cm, huevos, abierto, calor, sombra, calentar_desde, calentar_s,
sombra_desde, sombra_s, rastro, vegetacion, semilla, capas, sol, sensor, umbrales, escala, umbral_29, umbral_35}.
Con `sensor` publica también «sensor» (la sonda a la altura de los huevos); con `umbrales`, «umbral-29» y «umbral-35» (la
punta de cada muesca del medidor: ahí ancla la capa 29 °C y 35 °C) y «medidor» (su tope)."""
import math

from maqueta_tipos import _relieve as RL

LU, VB, H = 1.8, 2.4, 1.0
SL, GL, GF, ZB, ZT, MUESCA = 0.075, 1.3, -0.22, 0.12, 0.86, 0.17   # sensor y medidor (la misma cuenta en nidocorte.js)


def nido(pcm, acm):
    P = min(0.6, max(0.3, pcm / 100.0))
    A = min(0.45, max(0.25, acm / 100.0))
    hc = min(0.26, 0.5 * P)
    return {"P": P, "A": A, "hc": hc, "zc": -P + hc / 2, "regla": -(A / 2 + 0.24)}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "profundidad_cm": float(p["profundidad_cm"]), "ancho_cm": float(p["ancho_cm"]), "huevos": int(p["huevos"]),
         "abierto": max(0.0, min(1.0, float(p["abierto"]))), "calor": max(0.0, min(1.0, float(p["calor"]))),
         "sombra": max(0.0, min(1.0, float(p["sombra"]))), "calentar_desde": None, "calentar_s": float(p["calentar_s"]),
         "sombra_desde": None, "sombra_s": float(p["sombra_s"]), "rastro": bool(p["rastro"]),
         "vegetacion": bool(p["vegetacion"]), "semilla": int(p["semilla"]),
         "capas": bool(p.get("capas", False)), "sol": bool(p.get("sol", False)), "sensor": bool(p.get("sensor", False)),
         "umbrales": bool(p.get("umbrales", False)), "escala": bool(p.get("escala", False)),
         "umbral_29": float(p.get("umbral_29", 0.45)), "umbral_35": float(p.get("umbral_35", 0.75)),
         "nido_l": max(-0.6, min(0.6, float(p.get("nido_l", 0.0) or 0.0)))}
    if r["umbral_35"] <= r["umbral_29"] + 0.05:
        raise X.m3.Falla("M3D2", "%s: umbral_35 (%.2f) tiene que quedar por encima de umbral_29 (%.2f) en el medidor"
                         % (que, r["umbral_35"], r["umbral_29"]))
    for k in ("calentar_desde", "sombra_desde"):
        if p.get(k) is not None:
            r[k] = float(p[k])
    if r["calentar_desde"] is not None and r["sombra_desde"] is not None and r["sombra_desde"] < r["calentar_desde"]:
        X.avisos.append("%s: sombra_desde (%.1f) antes de calentar_desde (%.1f): la sombra enfría un nido que aún no se "
                        "calienta" % (que, r["sombra_desde"], r["calentar_desde"]))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(lv, f):
        return [r["x"] + (f * ux - lv * uy) * k, r["y"] + (f * uy + lv * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return -dx * uy + dy * ux, dx * ux + dy * uy

    esq = [mundo(-LU, -VB), mundo(LU, -VB), mundo(LU, 0.0), mundo(-LU, 0.0)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        lv, ff = local(x, y)
        if abs(lv) > LU + 0.01 or ff > 0.01 or ff < -VB - 0.01:
            return 0.0
        return H * k

    campo = RL.malla([min(xs), min(ys), max(xs), max(ys)], 41, 31, f, pol)
    r["_alturas"] = [campo]
    N = nido(r["profundidad_cm"], r["ancho_cm"])
    L0 = r["nido_l"]
    # lo que está EN LA CARA del corte se publica FC m delante de ella (fuera del bloque, donde el suelo es el del mundo), y
    # el `lev` de cada lugar se mide desde el suelo que lo sostiene (con el relieve del bloque): antes, la cámara y la marca
    # de 30 cm quedaban un metro en el aire, sobre la superficie del bloque (2026-12-11)
    FC = 0.03
    sitios = {
        "superficie": ("Superficie", L0, -0.05, H, 0.8),
        "a-30cm": ("A 30 cm", L0 + N["regla"], FC, H - 0.30, 0.7),
        "camara": ("Cámara de huevos", L0, FC, H + N["zc"], 0.9),
        "regla": ("Regla", L0 + N["regla"], FC, H + 0.07, 0.3),
        # el encuadre: mirar aquí deja el nido arriba y a la derecha del centro (la capa pone la cifra grande abajo a la izq.)
        "vista": ("Vista del nido", L0 - 0.45, FC, H + N["zc"] - 0.22, 0.2),
        "rastro": ("Rastro", 0.6, -1.4, H, 0.4),
        # el entorno (en el suelo del mundo, lev 0): donde van los actores de fondo sin tapar el corte
        "mar": ("Hacia el mar", LU + 6.0, -1.0, 0.0, 0.3),
        "duna": ("Duna", 0.0, -VB - 3.0, 0.0, 0.3),
        "fondo-izq": ("Fondo, a la izquierda", -(LU + 5.5), -VB - 7.0, 0.0, 0.2),
        "fondo-der": ("Fondo, a la derecha", LU + 2.6, -VB - 3.2, 0.0, 0.2),
    }
    if r["sensor"]:
        sitios["sensor"] = ("Sensor junto a los huevos", L0 + N["A"] / 2 + SL, FC, H + N["zc"], 0.6)
    if r["umbrales"]:
        for u, clave in ((r["umbral_29"], "umbral-29"), (r["umbral_35"], "umbral-35")):
            sitios[clave] = ("Medidor, muesca " + clave[-2:], GL - MUESCA, GF, H + ZB + (ZT - ZB) * u, 0.6)
        sitios["medidor"] = ("Medidor de calor", GL, GF, H + ZT, 0.4)
    r["_lugares"] = {}
    for i, (nombre, lv, ff, lev, peso) in sitios.items():
        x, y = mundo(lv, ff)
        base = RL.campo_en(campo, x, y) or 0.0
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 3), "y": round(y, 3), "peso": peso,
                            "lev": round(max(0.0, lev * k - base), 3)}
    return r


PASILLO_M = 7.0      # delante del corte (hacia la cámara) nada alto: la cámara mira de frente a 6–8 m


def _medio(obj, X):
    f = X.m3.ficha(obj, "objeto") or {}
    med = f.get("medidas") or {}
    caja = f.get("caja_m") or []
    la = float(med.get("largo_m") or (caja[0] if caja else 1.0))
    an = float(med.get("ancho_m") or (caja[2] if len(caja) > 2 else la))
    return max(la, an) / 2


def cerrar(lista, X):
    """Un actor quieto (con `lugar`) encima del bloque o en el pasillo delante del corte lo tapa entero: FALLA."""
    actores = getattr(X, "actores", None) or {}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    for r in lista:
        k = r["tamano"] / um
        a = math.radians(r["rumbo"])
        ux, uy = math.cos(a), math.sin(a)
        for aid, info in actores.items():
            if not info.get("quieto") or not info.get("cad"):
                continue
            cad = info["cad"]
            x, y = (cad[0][0] + cad[-1][0]) / 2, (cad[0][1] + cad[-1][1]) / 2
            dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
            lv, ff = -dx * uy + dy * ux, dx * ux + dy * uy
            rad = _medio(info["p"].get("objeto"), X) * float(info["p"].get("tamano", 1) or 1) / r["tamano"]
            el = max(0.0, abs(lv) - (LU + 0.3))
            ef = max(0.0, (-VB - 0.3) - ff, ff - PASILLO_M / r["tamano"])
            if math.hypot(el, ef) < rad:
                raise X.m3.Falla("M3D2", "pieza «%s» (nidocorte): el actor «%s» (%s, ≈ %.1f m de ancho) cae sobre el bloque o "
                                 "delante del corte y lo tapa (la cámara puede quedar dentro de él). `lado_m` solo vale con "
                                 "`junto_a`: pon su `lugar` en «%s.mar», «%s.duna», «%s.fondo-izq» o «%s.fondo-der»"
                                 % ((r.get("id"), aid, info["p"].get("objeto"), 2 * rad * r["tamano"]) + (r.get("id"),) * 4))


def centro(pz, G):
    """El centro del bloque (el corte queda en f = 0; el bloque va VB hacia atrás)."""
    a = math.radians(pz.get("rumbo", 270))
    um = float(getattr(getattr(G, "S", None), "unidad_m", 1.0) or 1.0) if G is not None else 1.0
    d = -VB / 2 * pz.get("tamano", 1) / um
    return pz["x"] + d * math.cos(a), pz["y"] + d * math.sin(a)


def huella_m(pz):
    """Medio largo (a lo largo del corte), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return LU * k, VB / 2 * k, math.radians(pz.get("rumbo", 270))
