"""Evento «restablecer»: el regreso de una pieza `islasred` por FASES (arranque en negro por islas). Cada fase enciende
partes de la red escribiendo MAQ.ISLASRED.poner(...) y lo que enciende queda encendido:

  arrancar     la central chica de la isla arranca sola (núcleo que late, anillo en el suelo, ventanas y ventiladores).
  energizar    un frente de luz recorre su línea, de la central a la subestación del pueblo; el pueblo se enciende.
  sincronizar  dos islas encendidas laten a destiempo, se acompasan, y el enlace entre ellas se ilumina desde las dos
               puntas; un anillo marca la unión.
  recerrar     en el pueblo, primero lo esencial (el centro de salud) y después los circuitos, de a uno.
  auxiliar     una línea lleva energía de la central a hasta la central grande, que arranca.

Todo es un esquema GENÉRICO (licencia gráfica): ni qué plantas arrancan en negro, ni cuántas islas, ni cuánto tarda.
Las posiciones salen del plano de la pieza (maqueta_tipos/islasred.plano: el mismo de islasred.js), sin copiarlo.
Resuelto: {pieza, fase, islas: [orden], pares: [[a, b]], sitios: {lugar: [x, y]}, k, semilla}."""
import math

from maqueta_tipos import islasred as ISL

VECINA = {"a": "b", "b": "c", "c": "b"}


def _sitios(pz, um):
    a = math.radians(float(pz.get("rumbo", 0)))
    ux, uy = math.cos(a), math.sin(a)
    K = float(pz.get("tamano", 1)) / um
    lug = ISL.plano(int(pz.get("islas", 3)), bool(pz.get("central_grande", True)))
    return {k: [round(pz["x"] + (u * ux - v * uy) * K, 3), round(pz["y"] + (u * uy + v * ux) * K, 3)]
            for k, (_n, u, v, _p) in lug.items()}


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo", "islasred") != "islasred" or "islas" not in pz:
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una islasred (el regreso enciende sus partes)" % que)
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    fase = e["fase"]
    ids = "abc"[:int(pz["islas"])]
    isla = e.get("isla", "a")
    sem = int(e.get("semilla", pz.get("semilla", 1)))
    if isla != "todas" and isla not in ids:
        raise X.m3.Falla("M3D2", "%s: la isla «%s» no existe en «%s» (islas = %d)" % (que, isla, pid, len(ids)))
    islas = list(ids) if isla == "todas" else [isla]
    if e.get("orden", "lista") == "azar" and len(islas) > 1:
        islas = sorted(islas, key=lambda i: ((sem * 0.6180339887 + "abc".index(i) * 0.7548776662) % 1.0, i))
    pares = []
    if fase == "sincronizar":
        if isla == "todas":
            pares = [["a", "b"]] + ([["b", "c"]] if "c" in ids else [])
            if e.get("orden", "lista") == "azar" and len(pares) > 1 and sem % 2:
                pares.reverse()
        else:
            con = e.get("con") or VECINA[isla]
            if con not in ids or con == isla:
                raise X.m3.Falla("M3D2", "%s: sincronizar la isla «%s» con «%s»: no hay esa isla vecina" % (que, isla, con))
            par = sorted([isla, con])
            if par == ["a", "c"]:
                raise X.m3.Falla("M3D2", "%s: las islas a y c no tienen enlace directo (solo a–b y b–c)" % que)
            if not e.get("con"):
                X.avisos.append("%s: sincronizar sin `con`: se une con la vecina «%s»" % (que, con))
            pares = [par]
    elif e.get("con"):
        X.avisos.append("%s: `con` solo vale en sincronizar: se ignora" % que)
    if fase == "auxiliar":
        if not pz.get("central_grande", True):
            raise X.m3.Falla("M3D2", "%s: auxiliar necesita la central grande de «%s» (`central_grande: true`)" % (que, pid))
        if isla not in ("a", "todas"):
            X.avisos.append("%s: auxiliar va siempre de la central a a la central grande: `isla` se ignora" % que)
        islas = ["a"]
    return {"pieza": pid, "fase": fase, "islas": islas, "pares": pares, "sitios": _sitios(pz, um),
            "k": float(pz.get("tamano", 1)) / um, "semilla": sem}


def _ventanas(e):
    """[(lista de lugares que mira, u0, u1)]: dónde pasa cada tramo de la fase, en fracción de `dur`."""
    f, S = e["fase"], e["sitios"]
    if f == "sincronizar":
        grupos = [[S["central-" + a], S["central-" + b], S["enlace-" + a + b]] for a, b in e["pares"]]
    elif f == "auxiliar":
        grupos = [[S["central-a"], S["linea-grande"], S["central-grande"]]]
    elif f == "arrancar":
        grupos = [[S["central-" + i]] for i in e["islas"]]
    elif f == "energizar":
        grupos = [[S["central-" + i], S["linea-" + i], S["pueblo-" + i]] for i in e["islas"]]
    else:
        grupos = [[S["pueblo-" + i], S["salud-" + i]] for i in e["islas"]]
    n = len(grupos)
    D = 1.0 if n == 1 else 0.6
    return [(g, j * (1 - D) / max(1, n - 1), j * (1 - D) / max(1, n - 1) + D) for j, g in enumerate(grupos)]


def puntos(e, u, G):
    """Dónde pasa: lo de la isla (o el par) cuya ventana contiene u; si ninguna, la última empezada."""
    act = None
    for g, u0, u1 in _ventanas(e):
        if u0 <= u + 1e-9:
            act = g
            if u <= u1:
                break
    return [tuple(p) for p in (act or [])]


def origen(e, G):
    v = _ventanas(e)
    return tuple(v[0][0][0]) if v else None
