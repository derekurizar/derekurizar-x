"""Evento «semaforosups»: sobre una pieza `circuitosciudad` con `semaforos`, los semáforos de la red conectada siguen
ciclando con su respaldo (UPS) mientras la ciudad queda a oscuras, al MISMO brillo (la referencia no respalda una luz de
batería ni un brillo menor) y, si `semaforos: apagan`, se apagan en `semaforos_hasta_s`. Con `atasco`, en cada cruce
apagado los carros llegan, se detienen, dudan, avanzan de a poco y se amontonan junto al carril, SIN chocar (ningún
carro cruza el cruce: solo se arriman); `agentes` (0–2) llegan caminando a una esquina del cruce y se quedan.

Genérico: ni qué cruces tienen respaldo ni cuánto dura cada uno (eso lo dice la voz con su respaldo). El colapso que deja
la ciudad a oscuras lo pone un `cortarcarga` con `todo` sobre la misma pieza: si existe (antes o en el mismo t), los
semáforos de este evento entran justo cuando el colapso apaga los de la pieza (`colapso`); si no, desde `t`.

Resuelto: {pieza, x, y, rumbo, tamano, k, sect: [[u, v, a, g]], semaforos, apaga (el segundo en que se apagan o null),
atasco, carros, agentes, colapso, semilla}."""
import math


def _mundo(e, u, v):
    a = math.radians(e["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    return e["x"] + (u * ux - v * uy) * e["k"], e["y"] + (u * uy + v * ux) * e["k"]


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo", "circuitosciudad") != "circuitosciudad" or "sectores" not in pz:
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una circuitosciudad (sus cruces con semáforo)" % que)
    if not pz.get("semaforos"):
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no tiene semáforos (`semaforos: false`): ponle `semaforos: true`" % (que, pid))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    sect = pz["sectores"]
    n = len(sect)
    sel = e.get("sectores", "todos")
    if sel == "todos" or not sel:
        gs = list(range(1, n + 1))
    else:
        gs = []
        for s in sel:
            nom = str(s).split(".")[-1]
            try:
                g = int(nom.replace("circuito-", ""))
            except ValueError:
                g = 0
            if not 1 <= g <= n:
                raise X.m3.Falla("M3D2", "%s: sector «%s» no existe (vale circuito-1 … circuito-%d o «todos»)" % (que, s, n))
            gs.append(g)
        gs = sorted(set(gs))
    t0, dur = float(e["t"]), float(e["dur"])
    modo = e.get("semaforos", "apagan")
    hasta = e.get("semaforos_hasta_s")
    if modo == "quedan":
        apaga = None
        if hasta is not None:
            X.avisos.append("%s: `semaforos: quedan` ignora `semaforos_hasta_s`" % que)
    else:
        apaga = float(hasta) if hasta is not None else t0 + dur
        if apaga < t0:
            X.avisos.append("%s: `semaforos_hasta_s` (%.2f) es antes de `t` (%.2f): se apagan en t" % (que, apaga, t0))
            apaga = t0
    if e.get("atasco", True) and apaga is None:
        X.avisos.append("%s: `atasco` sin apagón de semáforos (`semaforos: quedan`): no se forma ningún atasco" % que)
    return {"pieza": pid, "x": pz["x"], "y": pz["y"], "rumbo": float(pz["rumbo"]), "tamano": float(pz["tamano"]),
            "k": float(pz["tamano"]) / um,
            "sect": [[sect[g - 1]["u"], sect[g - 1]["v"], sect[g - 1]["a"], g] for g in gs],
            "semaforos": modo, "apaga": apaga, "atasco": bool(e.get("atasco", True)),
            "carros": int(e.get("carros", 4)), "agentes": int(e.get("agentes", 2)), "colapso": None,
            "semilla": int(e.get("semilla", pz.get("semilla", 1)))}


def cerrar(lista, X):
    """El colapso que apaga los semáforos de la pieza: el `cortarcarga` con `todo` más reciente sobre ella hasta t + 0.5."""
    cortes = [c for c in X.eventos if c.get("tipo") == "cortarcarga" and c.get("modo", "cortar") == "cortar" and c.get("todo")]
    for e in lista:
        cand = [float(c["t"]) for c in cortes if c.get("pieza") == e["pieza"] and float(c["t"]) <= float(e["t"]) + 0.5]
        e["colapso"] = max(cand) if cand else None
        if e["colapso"] is None:
            X.avisos.append("semaforosups en t=%.2f: no hay un cortarcarga con `todo` sobre «%s»: la ciudad sigue encendida y "
                            "los semáforos de respaldo se suman a los de la pieza hasta que se apagan" % (float(e["t"]), e["pieza"]))


def puntos(e, u, G):
    """Dónde pasa: los cruces de sus sectores."""
    return [_mundo(e, s[0], s[1]) for s in e["sect"]] or [_mundo(e, 0, 0)]


def origen(e, G):
    s = e["sect"][0] if e["sect"] else [0, 0]
    return _mundo(e, s[0], s[1])
