"""Pieza «mapaistmo»: el mapa de mesa de Centroamérica (siete países en bloques de grosor parejo; los contornos, de Natural
Earth, viven en video/maqueta/piezas/mapaistmo.js). Revisa la lista de encendidos y el apagado, y publica los lugares.

Fases (evento `fase`; la fase manda): encender (recorre `encendidos`) y senalar (el contorno del `apagado`).
PUBLICA centro, norte, sur, un lugar por país (su id, sobre su bloque ya arriba) y apagado, si hay uno."""
import math

NOMBRES = {"guatemala": "Guatemala", "belice": "Belice", "el-salvador": "El Salvador", "honduras": "Honduras",
           "nicaragua": "Nicaragua", "costa-rica": "Costa Rica", "panama": "Panamá"}
# el interior de cada país en unidades del mapa (el mismo CENTRO del .js) y las alturas de sus bloques
CENTRO = {"panama": (3.87, -4.39), "nicaragua": (-0.30, -0.19), "honduras": (-2.21, 1.99), "guatemala": (-5.45, 2.25), "el-salvador": (-4.25, 1.15), "costa-rica": (0.84, -2.66), "belice": (-3.72, 4.24)}
ANCHO, TOPE, SUBE = 2 * (8.77 + 0.34), 0.3 + 0.46, 0.2


def resolver(p, X, que):
    Falla = X.m3.Falla
    apagado, lista = p.get("apagado"), p.get("encendidos")
    if lista is None:
        lista = [i for i in NOMBRES if i != apagado]
    malos = [i for i in lista if i not in NOMBRES]
    if malos:
        raise Falla("M3D2", "%s: `encendidos` trae %s; vale: %s" % (que, ", ".join(map(str, malos)), ", ".join(NOMBRES)))
    if not lista or len(set(lista)) != len(lista):
        raise Falla("M3D2", "%s: `encendidos` necesita al menos un país y ninguno repetido" % que)
    if apagado in lista:
        raise Falla("M3D2", "%s: «%s» está en `encendidos` y también es el `apagado`: quítalo de uno" % (que, apagado))
    faltan = [i for i in NOMBRES if i not in lista]
    if not apagado and len(faltan) == 1:
        apagado = faltan[0]
    if not apagado and float(p["senalar"]) > 0:
        raise Falla("M3D2", "%s: `senalar` necesita un `apagado`" % que)
    l = X.lugar(p["lugar"], que + " → lugar")
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k, a = float(p["tamano"]) / ANCHO / um, math.radians(float(p["rumbo"]) - 270)

    def lug(nombre, q, z, peso):
        return {"nombre": nombre, "x": round(l["x"] + (q[0] * math.cos(a) - q[1] * math.sin(a)) * k, 3),
                "y": round(l["y"] + (q[0] * math.sin(a) + q[1] * math.cos(a)) * k, 3), "lev": round(z * k, 3), "peso": peso}

    lugares = {i: lug(n, CENTRO[i], TOPE + (SUBE if i in lista else 0), 0.6) for i, n in NOMBRES.items()}
    lugares["centro"] = lug("Centroamérica", (0, 0), TOPE, 0.6)
    lugares["norte"] = lug("Norte del istmo", (-4.6, 3.2), TOPE, 0.5)
    lugares["sur"] = lug("Sur del istmo", (2.6, -3.6), TOPE, 0.5)
    if apagado:
        lugares["apagado"] = dict(lugares[apagado], peso=0.9)
    r = {"x": round(l["x"], 3), "y": round(l["y"], 3), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "encendidos": list(lista), "apagado": apagado, "color": p["color"], "semilla": int(p["semilla"]), "_lugares": lugares}
    for n in ("islas", "vecinos", "marco", "ondas"):       # lo que la ficha declara en `detalle`: encendido salvo que se quite
        r[n] = bool(p.get(n, True))
    for n in ("encender", "senalar"):
        r[n] = max(0.0, min(1.0, float(p[n])))
    return r


def con_eventos(lista, eventos, X):
    """«senalar» sin un país apagado no dibujaría nada: se dice aquí."""
    for pz in lista:
        if not pz["apagado"] and any(e.get("tipo") == "fase" and e.get("pieza") == pz["id"] and e.get("nombre") == "senalar" for e in eventos):
            raise X.m3.Falla("M3D2", "pieza «%s»: la fase «senalar» necesita un `apagado`" % pz["id"])
    return {}


def centro(pz, G):
    return pz["x"], pz["y"]
