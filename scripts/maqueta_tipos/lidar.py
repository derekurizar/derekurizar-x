"""Evento «lidar»: el barrido de un lidar aéreo sobre un parche de selva con ruinas. Una avioneta genérica cruza a lo largo
de una FRANJA y de su panza baja una cortina de pulsos: casi todos destellan en las copas y solo unos pocos hilos llegan al
suelo. Detrás de la franja los árboles se vuelven nube de puntos y se desvanecen; quedan el terreno desnudo (gris, una
convención de visualización) y las ruinas en el acento (plataformas, pirámides, una calzada elevada, una aguada). Se
encadena franja por franja (`desde` → `hasta`, fracción del barrido entero). `modo: "volver"` hace crecer la selva otra
vez (el cierre). Ilustrativo: ni el número de pulsos, ni la altura de la avioneta, ni la de los árboles son datos; el
parche es genérico (no es el plano de ningún sitio). Sin texto ni cifras en el 3D.

Dónde: sobre una pieza (`pieza`, una `selvaruinas`: su centro, su `rumbo` y su lado) o en un `lugar` (el evento dibuja
su propio parche: `selva_propia`). Con pieza y `selva_propia: false` no dibuja selva ni ruinas: publica el avance en
ctx.fase(<pieza>, "quitar" | "volver") y en ctx.cuadro.lidar[<pieza>] para que la pieza esconda y devuelva sus árboles.
Resuelto: {pieza, x, y, rumbo_vuelo, lado_m, modo, altura_m, franjas, desde, hasta, avion, retornos, selva_propia,
ruinas, semilla, cabo [x, y], avion_min (m465: lo mínimo que mide la avioneta en pantalla, fracción del ancho del cuadro)}.

m464: una `selvaruinas` lee ctx.cuadro.lidar[<pieza>] y apaga sus copas justo detrás de la avioneta, franja por franja
(el mismo retraso `lagDe` de lidar.js), en vez de mover su frente propio."""
import math

MODOS = ("quitar", "volver")


def _centro(pz):
    if pz.get("x") is not None and pz.get("y") is not None:
        return float(pz["x"]), float(pz["y"])
    pol = pz.get("poligono")
    if isinstance(pol, list) and pol and all(isinstance(q, (list, tuple)) and len(q) >= 2 for q in pol):
        return sum(float(q[0]) for q in pol) / len(pol), sum(float(q[1]) for q in pol) / len(pol)
    return None


LADO_DEFECTO = 360.0   # el `defecto` de lado_m en video/maqueta/eventos/lidar.json


def resolver(e, X, que):
    pid = e.get("pieza")
    x = y = None
    lado = e.get("lado_m")
    rumbo = e.get("rumbo_vuelo")
    if pid:
        pz = X.por_id.get(pid)
        if not pz:
            raise X.m3.Falla("M3D2", "%s: `pieza` «%s» no está en mundo.piezas" % (que, pid))
        c = _centro(pz)
        if c is None and e.get("lugar") is None:
            raise X.m3.Falla("M3D2", "%s: la pieza «%s» no tiene centro (`x`/`y` ni `poligono`): pasa también `lugar`" % (que, pid))
        if c is not None:
            x, y = c
        if lado is None:
            for k in ("lado_m", "tamano_m", "ancho_m", "largo_m"):
                if pz.get(k) is not None:
                    lado = float(pz[k])
                    break
        # m548: la pieza RESUELTA no trae `tamano_m` sino L y M (lado y metro en unidades de escena): el parche medía 360 m
        # sobre una selva de 1,200. Arreglarlo re-encuadra el video entregado mirador-lidar, así que rige desde el oficio 3
        # (la ficha ya le puso su defecto, 360: por eso el bucle de arriba nunca corría; un `lado_m` distinto escrito en el
        # guion sigue mandando)
        if (lado is None or abs(float(lado) - LADO_DEFECTO) < 1e-9) and getattr(X, "oficio", 1) >= 3 and pz.get("L") is not None and pz.get("M"):
            lado = float(pz["L"]) / float(pz["M"])
        if rumbo is None and pz.get("rumbo") is not None:
            rumbo = float(pz["rumbo"])
    if x is None:
        if e.get("lugar") is None:
            raise X.m3.Falla("M3D2", "%s: falta dónde: `pieza` (la selva con ruinas) o `lugar`" % que)
        l = X.lugar(e["lugar"], que + " → lugar")
        x, y = float(l["x"]), float(l["y"])
    modo = str(e.get("modo", "quitar"))
    if modo not in MODOS:
        raise X.m3.Falla("M3D2", "%s: `modo` es quitar o volver" % que)
    desde, hasta = float(e.get("desde", 0)), float(e.get("hasta", 1))
    if hasta < desde:
        raise X.m3.Falla("M3D2", "%s: `hasta` (%.2f) es menor que `desde` (%.2f): el barrido avanza; para que la selva "
                         "vuelva, `modo: volver`" % (que, hasta, desde))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    lado = float(lado if lado is not None else 360.0)
    rumbo = float(rumbo if rumbo is not None else 0.0)
    a = math.radians(rumbo)
    # el cabo: donde entra la avioneta en la primera franja (para M3D6: la cámara la tiene que ver)
    d = 0.5 * lado / um
    cabo = [round(x - math.cos(a) * d, 2), round(y - math.sin(a) * d, 2)]
    propia = e.get("selva_propia")
    return {"pieza": pid, "x": round(x, 3), "y": round(y, 3), "rumbo_vuelo": rumbo, "lado_m": lado, "modo": modo,
            "altura_m": float(e.get("altura_m", 180)), "franjas": int(e.get("franjas", 2)),
            "desde": desde, "hasta": hasta, "avion": bool(e.get("avion", True)),
            "retornos": float(e.get("retornos", 0.15)),
            "selva_propia": bool(propia) if propia is not None else not pid,
            "ruinas": bool(e.get("ruinas", True)), "semilla": int(e.get("semilla", 1)), "cabo": cabo,
            "avion_min": float(e.get("avion_min") if e.get("avion_min") is not None else 0.04)}


def cerrar(lista, X):
    """Las llamadas sobre el mismo parche: cada barrido empieza donde quedó el anterior."""
    grupos = {}
    for e in lista:
        k = ("p", e["pieza"]) if e.get("pieza") else ("l", round(e["x"], 2), round(e["y"], 2))
        grupos.setdefault(k, []).append(e)
    for evs in grupos.values():
        evs = sorted(evs, key=lambda e: float(e.get("t", 0)))
        for p, q in zip(evs, evs[1:]):
            fin = float(p.get("t", 0)) + float(p.get("dur", 0))
            if float(q.get("t", 0)) < fin - 0.05:
                X.avisos.append("lidar: la llamada de t = %.2f empieza antes de que termine la de t = %.2f (%.2f s): "
                                "la segunda manda desde que empieza" % (float(q["t"]), float(p["t"]), fin))
            if q["modo"] == "quitar" and p["modo"] == "quitar" and abs(q["desde"] - p["hasta"]) > 0.02:
                X.avisos.append("lidar: la llamada de t = %.2f empieza en desde = %.2f y la anterior quedó en hasta = %.2f: "
                                "el barrido salta; pon desde = %.2f" % (float(q["t"]), q["desde"], p["hasta"], p["hasta"]))
            for c in ("lado_m", "rumbo_vuelo", "franjas", "semilla", "selva_propia", "ruinas"):
                if p.get(c) != q.get(c):
                    X.avisos.append("lidar: las llamadas sobre el mismo parche usan `%s` de la primera (%s)" % (c, p.get(c)))
                    break


def centro(e, G):
    return e["x"], e["y"]


def puntos(e, u, G):
    """El parche (su centro) y, en un barrido, por dónde entra la avioneta (M3D6)."""
    p = [(e["x"], e["y"])]
    if e["modo"] == "quitar" and e["avion"] and u < 0.5:
        p.append(tuple(e["cabo"]))
    return p


def origen(e, G):
    return e["x"], e["y"]
