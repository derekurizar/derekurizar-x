"""Evento «xocomil»: sobre una pieza `calderacorte` (la caldera con su lago, en corte), el viento de la tarde por fases:
CALENTAR (las laderas y el aire sobre ellas se tiñen de cálido y el aire caliente sube; sobre el lago queda una capa de
aire frío, azul pálido), ATRAER (el aire frío sale del lago hacia la tierra cálida, sube por la ladera y vuelve por
arriba: los dos flujos opuestos), SOPLAR (corre rápido rozando el agua, con estelas y rayas sobre el agua) y OLAS (el
agua se pica y las olas crecen, también en la cara del corte). Esquema genérico: sin rumbo geográfico (el aire sale del
lago hacia todas las orillas), sin velocidad, sin alturas y sin texto; el color es convención de dibujo.

La geometría es la de la pieza (scripts/maqueta_tipos/calderacorte.py: terr_r, rho_en, z_b): el módulo
(video/maqueta/eventos/xocomil.js) la lee de MAQ.CALDERACORTE (su estado publicado), no la copia.

PUBLICA (para la cámara, las marcas y las anotaciones; en unidades de la escena, con `lev`): «<pieza>.ladera-calida»
(media pared de la olla, sobre el agua), «<pieza>.aire-lago» (la capa de aire frío sobre el lago) y «<pieza>.agua» (la
superficie del lago, donde se levantan las olas). Un evento no tiene la vía formal de las piezas (con_eventos): escribe
en X.publicados con la misma forma que publicar_lugares (como lahar y caidabus).
Resuelto: {pieza, fase, paquetes, vel, queda, foco [x, y], ladera [x, y], agua [x, y]}."""
import math

from maqueta_tipos import calderacorte as CC

FASES = ("calentar", "atraer", "soplar", "olas", "todo")
TH_LADERA = math.radians(38.0)      # dónde se publica la ladera cálida (ángulo en la olla; cerca de la cara del corte)
V_AIRE = 0.30                       # el aire del lago y el agua: a 0.30 · RV hacia el fondo del bloque, sobre el eje
AIRE_Z = 40.0                       # la capa de aire frío: m de maqueta sobre el agua (dibujado)


def _marco(pz, X):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = float(pz["tamano"]) / um
    a = math.radians(float(pz["rumbo"]))
    ux, uy = math.cos(a), math.sin(a)
    ph = CC.fase(int(pz["semilla"]))
    rel = max(0.0, min(1.0, float(pz["relleno"])))
    ex = max(1.0, min(4.0, float(pz["exageracion_vertical"]))) * 0.5
    zb = CC.z_b(rel) * ex

    def mundo(u, v):
        return [pz["x"] + (u * ux - v * uy) * k, pz["y"] + (u * uy + v * ux) * k]

    def lugar(nombre, u, v, z_dib, peso):
        x, y = mundo(u, v)
        return {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round((z_dib - zb) * k, 2)}

    return ph, rel, ex, mundo, lugar


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "calderacorte":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una calderacorte (el viento corre sobre su lago)" % que)
    fase = str(e.get("fase", "todo"))
    if fase not in FASES:
        raise X.m3.Falla("M3D2", "%s: `fase` es una de %s" % (que, ", ".join(FASES)))
    ph, rel, ex, mundo, lugar = _marco(pz, X)
    # la ladera cálida: a media pared de la olla, entre la orilla de hoy y el borde
    rw = CC.rho_en(0.0, TH_LADERA, ph, rel)
    rl = 0.5 * (rw + 1.0)
    ul, vl = CC.RU * rl * math.cos(TH_LADERA), CC.RV * rl * math.sin(TH_LADERA)
    zl = CC.terr_r(ul, vl, ph, rel) * ex
    va = CC.RV * V_AIRE
    lugs = {"ladera-calida": lugar("Ladera cálida", ul, vl, zl + 30.0, 0.6),
            "aire-lago": lugar("Aire del lago", 0.0, va, 0.3 * ex + AIRE_Z, 0.7),
            "agua": lugar("El agua", 0.0, va, 0.3 * ex, 0.7)}
    r = {"pieza": pid, "fase": fase, "paquetes": int(e.get("paquetes", 12)), "vel": float(e.get("vel", 1.0)),
         "queda": bool(e.get("queda", True)),
         "foco": [lugs["agua"]["x"], lugs["agua"]["y"]], "ladera": [lugs["ladera-calida"]["x"], lugs["ladera-calida"]["y"]],
         "agua": [lugs["agua"]["x"], lugs["agua"]["y"]]}
    pub = getattr(X, "publicados", None)
    if pub is not None:
        for i, l in lugs.items():
            if not X.S.dentro(l["x"], l["y"]):
                continue
            pub["%s.%s" % (pid, i)] = l
            pub.setdefault(i, l)
    return r


def puntos(e, u, G=None):
    """Calentar mira la ladera; las demás, el lago (y la ladera, adonde va el aire, desde la mitad)."""
    if e.get("fase") == "calentar":
        return [tuple(e["ladera"])]
    p = [tuple(e["agua"])]
    if u > 0.5 and e.get("fase") in ("atraer", "todo"):
        p.append(tuple(e["ladera"]))
    return p


def origen(e, G=None):
    return tuple(e["agua"])
