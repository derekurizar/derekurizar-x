"""Pieza «pozoplanta»: una planta industrial genérica sobre un bloque de terreno cortado de frente, con un pozo mecánico
abierto por la mitad. Bloque de 260 × 60 m y 56 m de hondo × `tamano`, centrado en `lugar` y girado por `rumbo` (u: hacia
`rumbo`; v: a su izquierda; la cara del corte es v = −WV y el pozo está en u = 0). El patio queda D sobre el suelo del mundo y
la pieza lo publica como relieve. PUBLICA sus partes como lugares, con `lev`; «nivel» y «sonda» son el sitio donde los dejan los
eventos `fase` (o `<fase>_desde`); «nivel-antes» y «sonda-antes», donde empiezan.
La misma cuenta vive en video/maqueta/piezas/pozoplanta.js (zNivel, cono, las fases)."""
import math

from maqueta_tipos import _relieve as RL

L, WV, D, CONO = 130.0, 30.0, 56.0, 3.2
FASES = ("bajar", "medir", "subir")
UN = 4.0            # a qué distancia del pozo se señala el nivel, en la cara del corte
# (u, v, z sobre el patio, peso, nombre)
SITIOS = {"boca": (0.0, -WV, 1.2, 0.9, "Boca del pozo"), "tubo": (0.0, -WV, -13.0, 0.8, "Tubo de revestimiento"),
          "filtro": (0.0, -WV, -24.5, 0.6, "Filtro"), "bomba": (0.0, -WV, -45.5, 1.0, "Bomba sumergible"),
          "medidor": (9.0, -25.5, 3.2, 0.9, "Medidor"), "planta": (-20.0, 0.0, 8.0, 0.8, "Planta"),
          "anden": (-34.0, -3.0, 3.0, 0.5, "Andén"), "tanque": (36.0, -20.7, 6.0, 0.6, "Tanque"),
          "chimenea": (30.0, 17.0, 27.0, 0.5, "Chimenea"), "acuifero": (-24.0, -WV, -27.0, 0.8, "Acuífero"),
          "corte": (0.0, -WV, -20.0, 0.7, "Corte")}


def _su(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def z_nivel(n):
    return -38.0 + 24.0 * n


def _z_cara(z):
    return z + CONO * (1 - math.exp(-UN / 16.0))


def _mundo(r, u, v, um):
    k, a = r["tamano"] / um, math.radians(r["rumbo"])
    return r["x"] + (u * math.cos(a) - v * math.sin(a)) * k, r["y"] + (u * math.sin(a) + v * math.cos(a)) * k


def _sitio(r, um, u, v, z, peso, nombre):
    """Lo de la cara va justo delante de ella (ahí el suelo es el del mundo); lo de arriba, sobre el patio."""
    cara = v <= -WV
    x, y = _mundo(r, u, v - (0.3 if cara else 0.0), um)
    return {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso,
            "lev": round(((D if cara else 0.0) + z) * r["tamano"] / um, 2)}


def _moviles(r, um, bajar, medir):
    z = z_nivel(r["nivel"]) + (z_nivel(r["nivel_final"]) - z_nivel(r["nivel"])) * bajar
    zs = -2.2 + (z - 0.35 + 2.2) * medir
    return {"nivel": _sitio(r, um, UN, -WV, _z_cara(z), 1.0, "Nivel del agua"),
            "sonda": _sitio(r, um, -0.88, -WV, zs + 0.8, 0.8, "Sonda")}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0) or 0), "tamano": float(p.get("tamano", 1) or 1),
         "nivel": float(p.get("nivel", 0.85)), "nivel_final": float(p.get("nivel_final", 0.3)), "personas": int(p.get("personas", 6)),
         "personajes": bool(p.get("personajes", True)), "camion": bool(p.get("camion", True)), "fase_s": float(p.get("fase_s", 3) or 3),
         "semilla": int(p.get("semilla", 1))}
    if r["nivel_final"] > r["nivel"]:
        X.avisos.append("%s: nivel_final (%.2f) > nivel (%.2f): «bajar» hará que el agua suba" % (que, r["nivel_final"], r["nivel"]))
    for f in FASES:
        r[f] = float(p.get(f, 0) or 0)
        d = p.get(f + "_desde")
        r[f + "_desde"] = None if d is None else float(d)
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    esq = [_mundo(r, u, v, um) for u, v in ((-L, -WV), (L, -WV), (L, WV), (-L, WV))]
    r["_alturas"] = [RL.plano(esq, D * r["tamano"] / um)]
    r["_lugares"] = {i: _sitio(r, um, *s) for i, s in SITIOS.items()}
    r["_lugares"]["nivel-antes"] = _sitio(r, um, UN, -WV, _z_cara(z_nivel(r["nivel"])), 0.7, "Nivel de antes")
    r["_lugares"]["sonda-antes"] = dict(_moviles(r, um, 0.0, 0.0)["sonda"], nombre="Sonda al empezar", peso=0.4)
    r["_lugares"].update(_moviles(r, um, r["bajar"], r["medir"]))
    return r


def _fase_en(pz, evs, n, t):
    """El valor de la fase en t: manda el último evento `fase` que ya empezó; si no, `<fase>_desde` o su valor fijo."""
    vig = None
    for e in evs:
        if e.get("nombre") == n and float(e.get("t", 0)) <= t:
            vig = e
    if vig is not None:
        u = (t - float(vig.get("t", 0))) / max(0.05, float(vig.get("dur", 0) or 0))
        if u < 1 or vig.get("sostener") is not False:
            de, a = float(vig.get("de", 0) or 0), float(vig.get("a", 1))
            u = min(1.0, max(0.0, u))
            return de + (a - de) * (u if vig.get("curva") == "lineal" else _su(u))
    d = pz.get(n + "_desde")
    return pz[n] if d is None else max(pz[n], _su((t - d) / pz["fase_s"]))


def con_eventos(lista, eventos, X):
    """«nivel» y «sonda» quedan donde los deja el ÚLTIMO movimiento de «bajar» y «medir» (el núcleo no lleva el `lev` de un
    lugar por tramos). La cámara que baja con el agua: una clave en `nivel-antes` y otra en `nivel` al terminar la fase."""
    um, out = float(getattr(X.S, "unidad_m", 1.0) or 1.0), {}
    for pz in lista:
        evs = sorted((e for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == pz["id"]), key=lambda e: float(e.get("t", 0)))

        def queda(n):
            suyos = [e for e in evs if e.get("nombre") == n]
            return _fase_en(pz, evs, n, float(suyos[-1].get("t", 0)) + float(suyos[-1].get("dur", 0) or 0) if suyos else 1e6)

        out[pz["id"]] = _moviles(pz, um, queda("bajar"), queda("medir"))
    return out


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
