"""Pieza «actor»: UN objeto (carro, persona, bus…) que sigue un camino con claves en el tiempo, orientado en la dirección
de marcha. El camino: `camino` (un camino con nombre del mundo), `desde` + `hacia` (dos lugares: una recta) o `puntos`
(una polilínea propia); o `lugar` (quieto, mirando a `rumbo`).

Las CLAVES ([{t, s | lugar | vel_kmh}], crecientes en t) fijan el estado en su segundo:
- con posición (`s`: metros desde el inicio del camino o «40%»; o `lugar`: su proyección sobre el camino), el actor está
  ahí en t: entre dos claves va en línea recta en el tiempo (la velocidad que haga falta para llegar);
- con `vel_kmh` (y sin posición), sigue desde donde iba a esa velocidad hasta la siguiente clave;
- después de la última, sigue a su última velocidad (0 si la última fijó posición sin velocidad) y se detiene al final del
  camino. Sin claves: quieto en el inicio. Un evento `mover` añade dos claves (de donde esté a su lugar en `dur`).
La trayectoria que se dibuja va suavizada (`suavizado_s`): arranca y frena sin saltos. Resuelta: {objeto, camino, T, S, h,
tamano, variante, usa}.

`junto_a: <id de otro actor>` (m482) en vez de un camino: va AL LADO de ese actor, a `lado_m` metros (0.5; + = a su
izquierda en la marcha, − = a su derecha), con su mismo camino, sus mismas claves y su misma velocidad (la embarazada y
quien la acompaña: un solo juego de claves). El otro actor va ANTES en mundo.piezas y no puede ir a su vez junto a otro;
los `mover` van sobre el otro. Resuelta además: {junto_a, lado (unidades de la escena)}; el móvil lleva el desfase
(_movimiento.Movil.lado): la cámara y las anotaciones lo siguen donde se dibuja.

A SU ALTURA (m-quetzal): un actor con `lev_m` (el quetzal posado en su rama a 19 m, un pin que flota) no está en el suelo de
abajo. Resuelta además `lev_c`: su centro en altura, en unidades de la escena = lev_m + medio alto del objeto (medidas.alto_m
de su ficha, o caja_m[1], por `tamano`). `centro` (y con él el `origen` de un resaltar sobre el actor) devuelve (x, y) con ese `.lev` (un `Punto`: se desempaca como
siempre en dos; el núcleo que mida en altura lee `getattr(o, "lev", 0)`), y `altura(pz, G)` lo da suelto. Si además está
QUIETO (`lugar`) y alto (lev_c > 0), publica el lugar «<id>.posado» con su `lev` (m298/m503): `mira: "<id>.posado"` en la
cámara y `resaltar {lugar: "<id>.posado"}` van al ave, no a la hojarasca de abajo."""
import math

from maqueta_tipos import _movimiento as MV
from maqueta_tipos.esquema import cadena


class Punto(tuple):
    """(x, y) con la altura sobre el suelo en `.lev` (unidades de la escena): se desempaca en dos como cualquier centro."""

    def __new__(cls, x, y, lev=0.0):
        t = tuple.__new__(cls, (x, y))
        t.lev = float(lev or 0)
        return t


def medio_alto(ficha):
    """El medio alto del objeto (metros, a tamaño 1): medidas.alto_m o caja_m[1]; 0 si la ficha no lo dice."""
    med = (ficha or {}).get("medidas") or {}
    if med.get("alto_m") is not None:
        return float(med["alto_m"]) / 2
    caja = (ficha or {}).get("caja_m") or []
    return float(caja[1]) / 2 if len(caja) > 1 else 0.0


def resolver(p, X, que):
    u = X.S.unidad_m
    publicar = {}
    formas = [k for k in ("camino", "desde", "puntos", "lugar", "junto_a") if p.get(k) is not None]
    if len(formas) != 1:
        raise X.m3.Falla("M3D2", "%s: el actor lleva UNA forma de camino: `camino`, `desde` + `hacia`, `puntos`, `lugar` o `junto_a` (trae: %s)" % (que, ", ".join(formas) or "ninguna"))
    lider = None
    if p.get("junto_a") is not None:
        # m482: junto a otro actor: su camino (el mismo nombre y la misma cadena) y, en con_eventos, su trayectoria
        lider = (getattr(X, "actores", None) or {}).get(p["junto_a"])
        if p["junto_a"] == p["id"] or not lider:
            raise X.m3.Falla("M3D2", "%s: `junto_a` «%s» no es un actor que vaya ANTES en mundo.piezas (el que va al lado se declara después del que sigue)" % (que, p["junto_a"]))
        if lider.get("junto_a"):
            raise X.m3.Falla("M3D2", "%s: `junto_a` «%s» va a su vez junto a «%s»: apunta a ese" % (que, p["junto_a"], lider["junto_a"]))
        if p.get("claves"):
            X.avisos.append("%s: con `junto_a` las `claves` no se leen: va con las de «%s»" % (que, p["junto_a"]))
        nombre, cad = lider["camino"], lider["cad"]
    elif p.get("camino") is not None:
        nombre, cad = p["camino"], MV.camino(X, p["camino"], que)
    else:
        nombre = p["id"]
        if p.get("desde") is not None:
            if p.get("hacia") is None:
                raise X.m3.Falla("M3D2", "%s: con `desde` va `hacia` (el lugar al que llega)" % que)
            a, b = X.lugar(p["desde"], que + " → desde"), X.lugar(p["hacia"], que + " → hacia")
            pts = [[a["x"], a["y"]], [b["x"], b["y"]]]
        elif p.get("puntos") is not None:
            pts = [list(X.S.punto(q[0], q[1])) for q in p["puntos"]]
        else:
            l = X.lugar(p["lugar"], que + " → lugar")
            r = math.radians(float(p.get("rumbo", 0)))
            d = 0.5 / u
            pts = [[l["x"] - math.cos(r) * d, l["y"] - math.sin(r) * d], [l["x"] + math.cos(r) * d, l["y"] + math.sin(r) * d]]
        cad = cadena(pts)
        if cad[-1][2] <= 0:
            raise X.m3.Falla("M3D2", "%s: el camino del actor no tiene largo (desde y hacia son el mismo punto)" % que)
        publicar = {nombre: cad}
    if not X.m3.ficha(p["objeto"], "objeto"):
        raise X.m3.Falla("M3D2", "%s: «%s» no es un objeto del catálogo (hay: %s)" % (que, p["objeto"], ", ".join(X.m3.tipos("objeto"))))
    X.__dict__.setdefault("actores", {})[p["id"]] = {"cad": cad, "p": p, "quieto": p.get("lugar") is not None, "camino": nombre,
                                                     "junto_a": p["junto_a"] if lider else None}
    r = {"objeto": p["objeto"], "camino": nombre, "h": round(p["suavizado_s"] / 2, 3), "tamano": p["tamano"],
         "variante": int(p.get("variante", MV.hash_(len(X.piezas), 41) * 1000)), "lev": p.get("lev_m", 0), "usa": [p["objeto"]]}
    if p.get("piel") is not None:   # un personaje de design/personajes/: su tono de piel a pedido (sin él, el de su id)
        r["piel"] = int(p["piel"])
    if lider:
        r["junto_a"] = p["junto_a"]
        r["lado"] = round(float(p.get("lado_m", 0.5) if p.get("lado_m") is not None else 0.5) / u, 4)
    if p.get("pose"):   # la pose que se le pide al objeto (las suyas van en su ficha: `poses`)
        poses = (X.m3.ficha(p["objeto"], "objeto") or {}).get("poses") or []
        if p["pose"] not in poses:
            raise X.m3.Falla("M3D2", "%s: el objeto «%s» %s" % (que, p["objeto"], "tiene las poses %s (no «%s»)" % (", ".join(poses), p["pose"]) if poses else "no tiene poses con nombre"))
        r["pose"] = p["pose"]
    if p.get("pose_desde") is not None:   # m331: la pose arranca en ese segundo (antes, la de reposo)
        r["pose_desde"] = round(float(p["pose_desde"]), 3)
    if p.get("pose_param"):   # m404: los parámetros de la pose ({periodo, fase, mochila, mesa…}: el objeto los lee de su pose)
        if not (X.m3.ficha(p["objeto"], "objeto") or {}).get("poses"):
            raise X.m3.Falla("M3D2", "%s: el objeto «%s» no tiene poses con nombre: `pose_param` no aplica" % (que, p["objeto"]))
        r["pose_param"] = {k: float(v) for k, v in sorted(p["pose_param"].items())}
    # a su altura: el centro del objeto, no el suelo bajo él (solo si lleva lev_m: lo de siempre queda igual)
    lev_m = float(p.get("lev_m", 0) or 0)
    if lev_m > 0:
        r["lev_c"] = round((lev_m + medio_alto(X.m3.ficha(p["objeto"], "objeto")) * float(p["tamano"])) / u, 4)
        if p.get("lugar") is not None and not lider:
            l = X.lugar(p["lugar"], que + " → lugar")
            r["_lugares"] = {"posado": {"x": l["x"], "y": l["y"], "nombre": str(p.get("nombre") or p["id"]), "peso": 0.6, "lev": r["lev_c"]}}
    if publicar:
        r["_caminos"] = publicar
    return r


def trayectoria(claves, cad, u, t1, X, que):
    """Las claves → (T, S) lineal por tramos (ver la cabecera)."""
    L = cad[-1][2]
    T, S = [], []
    s, v, t = 0.0, 0.0, None
    for k in claves:
        tk = float(k["t"])
        tiene = k.get("s") is not None or k.get("lugar") is not None
        if t is None:
            s = MV.posicion_en(X, k["s"] if k.get("s") is not None else k["lugar"], cad, que) if tiene else 0.0
        elif tiene:
            s = MV.posicion_en(X, k["s"] if k.get("s") is not None else k["lugar"], cad, que)
        else:
            s = S[-1] + v * (tk - t)
        if T and tk - T[-1] < 1e-6:
            S[-1] = s
        else:
            T.append(tk); S.append(s)
        v = float(k["vel_kmh"]) * MV.KMH / u if k.get("vel_kmh") is not None else (0.0 if tiene else v)
        t = tk
    if not T:
        return [0.0], [0.0]
    if t1 > T[-1]:
        T.append(t1); S.append(S[-1] + v * (t1 - T[-2]))
    # el camino se acaba: ahí se queda
    oT, oS = [T[0]], [min(max(S[0], 0.0), L)]
    for a in range(1, len(T)):
        t0, s0, ta, sa = T[a - 1], S[a - 1], T[a], S[a]
        for borde in (L, 0.0):
            if (s0 - borde) * (sa - borde) < 0:
                tc = t0 + (ta - t0) * (borde - s0) / (sa - s0)
                oT.append(tc); oS.append(borde)
        oT.append(ta); oS.append(min(max(sa, 0.0), L))
    return MV.redondear(oT, oS)


def con_eventos(lista, eventos, X):
    u = X.S.unidad_m
    for pz in lista:
        info = X.actores[pz["id"]]
        if info.get("junto_a"):       # m482: los que van junto a otro, después (toman su trayectoria ya hecha)
            continue
        p, cad = info["p"], info["cad"]
        que = "pieza «%s»" % pz["id"]
        claves = [dict(k) for k in p.get("claves") or []]
        if info["quieto"]:
            claves = [{"t": 0, "s": 0.5}]
        for e in eventos:
            if e["tipo"] == "mover" and e.get("actor") == pz["id"]:
                claves.append({"t": e["t"], "_mover": True})
                claves.append({"t": e["t"] + e["dur"], "s": e["s"] * u, "vel_kmh": 0})
        claves.sort(key=lambda k: (float(k["t"]), 0 if k.get("_mover") else 1))
        T, S = trayectoria(claves, cad, u, X.dur + MV.T_DESPUES, X, que)
        pz["T"], pz["S"] = T, S
        X.moviles[pz["id"]] = MV.movil_de([(0, T, S)], [cad], pz["h"], X)
    # m482: el que va `junto_a`: la trayectoria y el suavizado del otro, con su desfase lateral fijo
    por_id = {pz["id"]: pz for pz in lista}
    for pz in lista:
        info = X.actores[pz["id"]]
        if not info.get("junto_a"):
            continue
        otro = por_id[info["junto_a"]]
        pz["T"], pz["S"], pz["h"] = list(otro["T"]), list(otro["S"]), otro["h"]
        if any(e["tipo"] == "mover" and e.get("actor") == pz["id"] for e in eventos):
            X.avisos.append("pieza «%s»: va junto a «%s»: un `mover` sobre ella no hace nada (mueve a «%s»)" % (pz["id"], otro["id"], otro["id"]))
        X.moviles[pz["id"]] = MV.movil_de([(0, pz["T"], pz["S"])], [info["cad"]], pz["h"], X, lado=pz.get("lado", 0.0))


def altura(pz, G=None):
    """Cuánto sobre el suelo está el centro del actor (unidades de la escena; 0 si va en el suelo)."""
    return float(pz.get("lev_c", 0) or 0)


def centro(pz, G):
    M = G["R"]["_moviles"].get(pz["id"])
    if not M:
        return None
    x, y = M.en(G["R"]["dur"] / 2, 0)[:2]
    return Punto(x, y, altura(pz))
