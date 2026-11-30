"""Evento «abatir»: los pozos de una `acuiferocorte` bombean y el nivel del agua se hunde: primero en un CONO alrededor
de cada pozo que bombea (el embudo se ahonda) y luego ENTERO (el nivel de la capa porosa baja de `de` a `a`). Con
`alargar`, el tubo de ese pozo baja persiguiendo el agua (con su bomba al fondo). Ilustrativo: sin metros ni radios.

El nivel entero lo mueve la pieza por su fase «bajar» (este evento la escribe): con `nivel_final` en la pieza,
n = nivel + (nivel_final − nivel)·fase; sin él, n = nivel·(1 − 0.7·fase). Por eso `de` y `a` se acotan a lo que la
pieza puede dibujar. El cono que se ahonda y el tubo que se alarga los dibuja el evento sobre la cara del frente
(la misma cuenta que video/maqueta/piezas/acuiferocorte.js).

Resuelto: {pieza, x, y, rumbo, tamano, k, np, pozos, hondos, cerro, semilla, nivel, nivel_final, de, a, conos, alargar
(índice 0.. o None), queda}. `cerrar`: los abatir de una pieza se encadenan por t (sin `de`, sigue donde quedó el
anterior)."""
import math
import re

from maqueta_tipos import acuiferocorte as AC


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _rango(pz):
    """Los niveles que la pieza puede dibujar con su fase «bajar» (de su `nivel` hacia abajo)."""
    n0 = float(pz.get("nivel", 0.75))
    nf = pz.get("nivel_final")
    if nf is None:
        return 0.3 * n0, n0
    nf = float(nf)
    return min(n0, nf), max(n0, nf)


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (abatir hunde el nivel de esa acuiferocorte)" % (que, pid))
    if pz.get("tipo") not in (None, "acuiferocorte"):
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; abatir necesita una acuiferocorte" % (que, pid, pz.get("tipo")))
    np_ = 0
    for p in getattr(X, "piezas", []) or []:
        if p.get("id") == pid:
            break
        if p.get("tipo") == "acuiferocorte":
            np_ += 1
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = _num(pz.get("tamano")) or 1.0
    n0 = float(pz.get("nivel", 0.75))
    if pz.get("baja_desde") is not None:
        X.avisos.append("%s: la acuiferocorte «%s» ya baja sola (baja_desde): quítale baja_desde; el nivel lo mueve abatir" % (que, pid))
    if pz.get("nivel_final") is not None and float(pz["nivel_final"]) > n0:
        X.avisos.append("%s: «%s» tiene nivel_final > nivel: el agua solo baja" % (que, pid))
    lo, hi = _rango(pz)
    a = _num(e.get("a"))
    if a is None:
        a = lo
    if a < lo - 1e-6 or a > hi + 1e-6:
        X.avisos.append("%s: a = %.2f fuera de lo que «%s» puede dibujar (%.2f–%.2f; sin nivel_final la pieza baja hasta 0.3 × nivel): queda en %.2f"
                        % (que, a, pid, lo, hi, min(hi, max(lo, a))))
    a = min(hi, max(lo, a))
    de = _num(e.get("de"))
    if de is not None and (de < lo - 1e-6 or de > hi + 1e-6):
        X.avisos.append("%s: de = %.2f fuera de %.2f–%.2f: queda en %.2f" % (que, de, lo, hi, min(hi, max(lo, de))))
        de = min(hi, max(lo, de))
    n = max(1, min(6, int(pz.get("pozos", 4))))
    hondos = max(0, min(3, int(pz.get("hondos", 1))))
    us, hondo = AC.pozos_u(n, hondos, bool(pz.get("cerro", True)))
    alargar = None
    al = e.get("alargar")
    if al is not None and al is not False and al != "":
        m = re.search(r"(\d+)\s*$", str(al))
        if not m:
            raise X.m3.Falla("M3D2", "%s: alargar = «%s»: va el id de un pozo de la pieza (pozo-1 … pozo-%d)" % (que, al, n))
        i = int(m.group(1)) - 1
        if i < 0 or i >= n:
            raise X.m3.Falla("M3D2", "%s: alargar = «%s»: «%s» tiene pozo-1 … pozo-%d" % (que, al, pid, n))
        if hondo[i]:
            X.avisos.append("%s: pozo-%d de «%s» es hondo (cruza la capa sellante): ya no persigue el agua de la capa porosa; elige un pozo somero (%s)"
                            % (que, i + 1, pid, ", ".join("pozo-%d" % (j + 1) for j in range(n) if not hondo[j]) or "ninguno"))
        alargar = i
    return {"pieza": pid, "x": float(pz["x"]), "y": float(pz["y"]), "rumbo": float(pz.get("rumbo", 0) or 0), "tamano": tam,
            "k": tam / um, "np": np_, "pozos": n, "hondos": hondos, "cerro": bool(pz.get("cerro", True)),
            "semilla": int(pz.get("semilla", 1) or 1), "nivel": n0,
            "nivel_final": None if pz.get("nivel_final") is None else float(pz["nivel_final"]),
            "de": de, "a": a, "conos": e.get("conos", True) is not False, "alargar": alargar,
            "queda": e.get("queda", True) is not False}


def cerrar(lista, X):
    por = {}
    for e in lista:
        por.setdefault(e["pieza"], []).append(e)
    for pid, evs in por.items():
        evs.sort(key=lambda e: float(e["t"]))
        prev = None
        for e in evs:
            if e["de"] is None:
                e["de"] = prev["a"] if prev else e["nivel"]
            if prev and abs(e["de"] - prev["a"]) > 1e-3:
                X.avisos.append("abatir en t=%.2f sobre «%s»: empieza en %.2f y el anterior dejó %.2f (sin `de`, sigue donde quedó)"
                                % (float(e["t"]), pid, e["de"], prev["a"]))
            if e["a"] > e["de"]:
                X.avisos.append("abatir en t=%.2f sobre «%s»: a (%.2f) > de (%.2f): el agua solo baja, se queda en %.2f"
                                % (float(e["t"]), pid, e["a"], e["de"], e["de"]))
                e["a"] = e["de"]
            prev = e


def _mundo(e, u, v):
    r = math.radians(e["rumbo"])
    ux, uy, k = math.cos(r), math.sin(r), e["k"]
    return (e["x"] + (u * ux - v * uy) * k, e["y"] + (u * uy + v * ux) * k)


def puntos(e, u, G):
    """Los pozos en la cara del frente (donde se ve el cono) y, con alargar, ese pozo."""
    us, _ = AC.pozos_u(e["pozos"], e["hondos"], e["cerro"])
    pts = [_mundo(e, x, -AC.WV) for x in us]
    if e.get("alargar") is not None:
        pts.append(_mundo(e, us[e["alargar"]], -AC.WV))
    return pts


def origen(e, G):
    us, _ = AC.pozos_u(e["pozos"], e["hondos"], e["cerro"])
    i = e["alargar"] if e.get("alargar") is not None else len(us) // 2
    return _mundo(e, us[i], -AC.WV)
