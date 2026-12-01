"""Evento «acordonar»: las fases de una `escenaacordonada` (llegar, acordonar, procesar, desviar, retirar), cada una cuando
la voz la nombra; el evento escribe la fase de su pieza (ctx.fase) y la pieza la dibuja. Lo cumplido se queda.
Dónde pasa (M3D6/M3D9) sale de los lugares que la pieza PUBLICA: llegar → patrulla, acordonar → cinta, procesar →
tecnicos, desviar → esquina, retirar → ambulancia. Resuelto: {pieza, fase, vel, lugar: {x, y}}."""

DONDE = {"llegar": "patrulla", "acordonar": "cinta", "procesar": "tecnicos", "desviar": "esquina", "retirar": "ambulancia"}


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "escenaacordonada":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una escenaacordonada (el evento le dice su fase)" % que)
    fase = e["fase"]
    if fase == "retirar" and not pz.get("ambulancia"):
        raise X.m3.Falla("M3D2", "%s: retirar se lleva la ambulancia, y «%s» no la tiene (pon `ambulancia: true` en la pieza)" % (que, pid))
    if fase == "desviar" and pz.get("transito") is False:
        raise X.m3.Falla("M3D2", "%s: desviar mueve al agente de tránsito y sus conos, y «%s» va con `transito: false`" % (que, pid))
    try:
        l = X.lugar("%s.%s" % (pid, DONDE[fase]), que)
        lugar = {"x": l["x"], "y": l["y"]}
    except X.m3.Falla:
        lugar = None
    return {"pieza": pid, "fase": fase, "vel": float(e.get("vel", 1.0)), "lugar": lugar}


def puntos(e, u, G):
    l = e.get("lugar")
    return [(l["x"], l["y"])] if l else []


def origen(e, G):
    l = e.get("lugar")
    return (l["x"], l["y"]) if l else None
