#!/usr/bin/env python3
"""Pruebas de m590: los minutos que de verdad se trabajaron (sin red, sin créditos, sin tocar memoria/; < 5 s).

Todo corre sobre una raíz y un proyecto fabricados en un temporal; `memoria.py --costo` se sustituye por un script que
solo guarda lo que recibiría, así que memoria/costos.json no se lee ni se escribe.

  tramos           tramos_activos parte donde pasan más de 30 min sin marcas; unir_tramos no cuenta dos veces lo que se pisa
  reloj            reloj_sin_huecos: cuenta el trabajo y las pausas de hasta 30 min; una noche no cuenta; negativo: una
                   entrega anterior al primer tramo no mide nada
  corrida          analizar_run: dos agentes en paralelo cuentan una vez (activos 30, no 40) y la espera de un agente (55
                   min sin marcas) no es trabajo; `minutos` (el reloj de la corrida) sigue igual
  sesión           agentes_de_sesion: el investigador suelto que nombra el TRABAJO de la pieza entra; el de otra pieza y un
                   Explore, no (negativos)
  producir         pasos_producir lee <TRABAJO>/producir.log (y una línea rota no lo tumba)
  registrar        costo.registrar: cada corrida lleva minutos_activos; la sesión es una entrada propia (workflow «sesion»);
                   minutos_producir va en todas; minutos_pieza no cuenta la noche; sin TRABAJO no suma sesión ni producir
  agenda           minutos_medidos: con todas las entradas medidas planifica con los activos (+ producir); si una es de
                   antes, con lo de siempre (negativo); sin producir es «solo agentes»
  m22              validate.py: minutos_activos negativo y minutos_producir 0 fallan (negativos); los buenos pasan

Uso: python3 scripts/pruebas/costos_activos.py   · exit 0 ok · 1 falla
"""
import contextlib
import datetime
import io
import json
import os
import shutil
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import agenda as AG  # noqa: E402
import costo as CO  # noqa: E402
import memoria as MM  # noqa: E402
import validate as VL  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="costos_activos_")
T0 = datetime.datetime(2026, 12, 1, 15, 0, tzinfo=datetime.timezone.utc)
TRABAJO = "sesiones/video3d-prueba-activos"
USO = {"input_tokens": 10, "output_tokens": 100, "cache_read_input_tokens": 1000, "cache_creation_input_tokens": 50}


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def hora(m):
    return (T0 + datetime.timedelta(minutes=m)).isoformat().replace("+00:00", "Z")


def poner(ruta, datos):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as fh:
        json.dump(datos, fh, ensure_ascii=False)
    return ruta


def agente(carpeta, aid, tipo, label, minutos, texto="", **meta):
    """Un transcript de agente con una marca en cada minuto de `minutos` (la primera, del usuario; las demás, del modelo)."""
    poner(os.path.join(carpeta, "agent-%s.meta.json" % aid), dict({"agentType": tipo, "description": label}, **meta))
    with open(os.path.join(carpeta, "agent-%s.jsonl" % aid), "w", encoding="utf-8") as fh:
        fh.write(json.dumps({"type": "user", "timestamp": hora(minutos[0]), "message": {"content": texto}}) + "\n")
        for k, m in enumerate(minutos[1:]):
            fh.write(json.dumps({"type": "assistant", "timestamp": hora(m),
                                 "message": {"id": "msg_%s_%d" % (aid, k), "model": "claude-opus-5-5", "usage": USO, "content": [{"type": "text", "text": "sigo"}]}}) + "\n")


def proyecto(nombre):
    """<proyecto>/<sesión>/ con una corrida (dos agentes en paralelo y uno que espera 55 min), tres agentes sueltos y el
    transcript principal de la sesión. → (carpeta de la corrida, carpeta de la sesión)."""
    ses = os.path.join(TMP, nombre, "sesion-abcdef12")
    run = os.path.join(ses, "subagents", "workflows", "wf_activos-001")
    os.makedirs(run)
    agente(run, "a1", "video3d-director", "direccion", list(range(0, 21, 5)))            # 0–20
    agente(run, "a2", "video-critico", "critica-1", list(range(10, 31, 5)))              # 10–30 (se pisa con a1)
    agente(run, "a3", "video3d-director", "guion", [40, 45, 100, 105])                   # 40–45, espera 55 min, 100–105
    with open(os.path.join(run, "journal.jsonl"), "w", encoding="utf-8") as fh:
        for aid, label in (("a1", "direccion"), ("a2", "critica-1"), ("a3", "guion")):
            fh.write(json.dumps({"type": "started", "agentId": aid, "label": label, "phase": "x"}) + "\n")
            fh.write(json.dumps({"type": "result", "agentId": aid, "result": {"archivo": TRABAJO + "/guion.json"}}) + "\n")
    poner(os.path.join(ses, "workflows", "wf_activos-001.json"), {"status": "completed", "workflowName": "video3d", "args": {"trabajo": TRABAJO}})
    sub = os.path.join(ses, "subagents")
    agente(sub, "s1", "historia-investigador", "Investigar la pieza", [-60, -55, -50], texto="TRABAJO = %s, eje hidro. Escribe %s/hallazgos_hidro.json" % (TRABAJO, TRABAJO), finished=True)
    agente(sub, "s2", "historia-investigador", "Investigar otra", [-40, -30], texto="TRABAJO = sesiones/video3d-otra-pieza, eje x", finished=True)
    agente(sub, "s3", "Explore", "buscar algo", [-20, -10], texto="mira %s/guion.json" % TRABAJO, finished=True)
    with open(ses + ".jsonl", "w", encoding="utf-8") as fh:   # la sesión: la voz entre el minuto 110 y el 130, y la mañana siguiente
        for m in (108, 115, 122, 130, 900, 905):
            fh.write(json.dumps({"type": "assistant", "timestamp": hora(m), "message": {"content": "x" * 50}}) + "\n")
    return run, ses


def raiz_falsa(nombre, pasos=True):
    """Una raíz con el TRABAJO (su producir.log), la entrega y un memoria.py de mentira que guarda lo que recibe."""
    raiz = os.path.join(TMP, nombre)
    os.makedirs(os.path.join(raiz, TRABAJO))
    if pasos:
        with open(os.path.join(raiz, TRABAJO, "producir.log"), "w", encoding="utf-8") as fh:
            fh.write(json.dumps({"paso": "tiempos", "inicio": hora(132), "fin": hora(133), "segundos": 60.0, "codigo": 0}) + "\n")
            fh.write("esto no es JSON\n")
            fh.write(json.dumps({"paso": "render", "inicio": hora(133), "fin": hora(153), "segundos": 1200.0, "codigo": 0}) + "\n")
            fh.write(json.dumps({"paso": "montar", "inicio": hora(153), "fin": hora(155), "segundos": 120.0, "codigo": 0}) + "\n")
    ent = os.path.join(raiz, "videos3d", "2026-12-01-prueba-activos")
    g = poner(os.path.join(ent, "guion.json"), {})
    falso = os.path.join(raiz, "memoria_falsa.py")
    with open(falso, "w", encoding="utf-8") as fh:
        fh.write("import shutil, sys\nshutil.copyfile(sys.argv[2], %r)\n" % os.path.join(raiz, "recibido.json"))
    return raiz, ent, g, falso


def registrar(raiz, run, ent, falso, **kw):
    CO.RAIZ = raiz
    try:
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            rc = CO.registrar([run], "video3d-prueba-activos", "video3d", ent, memoria_py=falso, **kw)
        recibido = os.path.join(raiz, "recibido.json")
        regs = json.load(open(recibido, encoding="utf-8"))["costos"] if os.path.exists(recibido) else []
        return rc, regs, buf.getvalue()
    finally:
        CO.RAIZ = RAIZ


def t_tramos():
    m = lambda *xs: [T0 + datetime.timedelta(minutes=x) for x in xs]   # noqa: E731
    tr = CO.tramos_activos(m(0, 10, 25, 60, 70))
    ok([(int((a - T0).total_seconds() // 60), int((b - T0).total_seconds() // 60)) for a, b in tr] == [(0, 25), (60, 70)],
       "tramos_activos parte en el hueco de 35 min (y no en los de 10 y 15): %s" % tr)
    ok(CO.tramos_activos([]) == [] and len(CO.tramos_activos(m(5))) == 1, "sin marcas no hay tramos; una marca sola es un tramo de 0 s")
    a, b = m(0, 20), m(10, 30)
    ok(CO.minutos_de([(a[0], a[1]), (b[0], b[1])]) == 30.0, "dos tramos que se pisan cuentan una vez (0–20 y 10–30 = 30 min): %s" % CO.minutos_de([(a[0], a[1]), (b[0], b[1])]))
    ok(CO.minutos_de([(a[0], a[1]), (m(40)[0], m(50)[0])]) == 30.0, "dos tramos separados se suman (20 + 10)")


def t_reloj():
    m = lambda x: T0 + datetime.timedelta(minutes=x)   # noqa: E731
    tramos = [(m(0), m(30)), (m(45), m(60))]
    ok(CO.reloj_sin_huecos(tramos, m(80)) == 80.0, "pausas de 15 y 20 min cuentan (reloj 80): %s" % CO.reloj_sin_huecos(tramos, m(80)))
    ok(CO.reloj_sin_huecos(tramos, m(700)) == 60.0, "la espera de 640 min hasta la entrega no cuenta (reloj 60): %s" % CO.reloj_sin_huecos(tramos, m(700)))
    ok(CO.reloj_sin_huecos([(m(0), m(30)), (m(600), m(620))], m(630)) == 60.0, "una noche entre dos tramos no cuenta (30 + 20 + 10 = 60): %s"
       % CO.reloj_sin_huecos([(m(0), m(30)), (m(600), m(620))], m(630)))
    ok(CO.reloj_sin_huecos(tramos, m(-5)) is None, "negativo: una entrega anterior al primer tramo no mide nada")
    ok(CO.reloj_sin_huecos([(m(0), m(30)), (m(45), m(60))], m(50)) == 50.0, "lo que pasa después de la entrega no cuenta: %s" % CO.reloj_sin_huecos(tramos, m(50)))


def t_corrida():
    run, _ = proyecto("proy-corrida")
    r = CO.analizar_run(run)
    c = CO.resumen_costo(r, "p", "video3d")
    ok(c["minutos"] == 105.0, "el reloj de la corrida sigue siendo del primer al último mensaje (105 min): %s" % c["minutos"])
    ok(c["minutos_activos"] == 40.0, "activos: 0–30 (dos agentes en paralelo, una vez) + 40–45 + 100–105 = 40 min, sin la espera de 55: %s" % c["minutos_activos"])
    suma = sum(x["minutos"] for x in c["por_rol"].values())
    ok(suma > c["minutos_activos"], "la suma por rol (%s) cuenta el paralelo y la espera; los activos (%s), no" % (suma, c["minutos_activos"]))
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        json.dump(r, sys.stdout, default=lambda o: o.isoformat() if hasattr(o, "isoformat") else str(o))
    ok('"minutos_activos": 40.0' in buf.getvalue(), "el resumen de la corrida se puede volcar a JSON con sus tramos")


def t_sesion():
    _, ses = proyecto("proy-sesion")
    rs = CO.agentes_de_sesion(ses, "video3d-prueba-activos", TRABAJO)
    ok(rs and [a["id"] for a in rs["agentes"]] == ["s1"], "solo el agente suelto que nombra el TRABAJO de la pieza: %s" % (rs and [a["id"] for a in rs["agentes"]]))
    ok(rs and rs["run"] == "sesion-sesion-a-prueba-activos" and rs["runner"]["workflowName"] == "sesion" and rs["minutos_activos"] == 10.0,
       "su entrada: run «sesion-<sesión>-<pieza>», workflow «sesion», 10 min activos: %s" % ((rs["run"], rs["minutos_activos"]) if rs else None,))
    ok(CO.agentes_de_sesion(ses, "video3d-no-existe", "sesiones/video3d-no-existe") is None, "negativo: una pieza sin agentes sueltos no tiene entrada de sesión")
    por_slug = CO.agentes_de_sesion(ses, "video3d-prueba-activos")
    ok(por_slug and [a["id"] for a in por_slug["agentes"]] == ["s1"], "sin --trabajo casa por el slug de la pieza (y el Explore sigue fuera)")


def t_producir():
    raiz, _, _, _ = raiz_falsa("raiz-producir")
    pasos = CO.pasos_producir(os.path.join(raiz, TRABAJO))
    ok(len(pasos) == 3 and round(sum(s for _, _, s in pasos) / 60, 1) == 23.0, "producir.log: tres pasos, 23 min (la línea rota se salta): %s" % [s for _, _, s in pasos])
    ok(CO.pasos_producir(os.path.join(raiz, "no-existe")) == [] and CO.pasos_producir(None) == [], "negativo: sin producir.log no hay pasos")


def t_registrar():
    run, _ = proyecto("proy-registrar")
    raiz, ent, g, falso = raiz_falsa("raiz-registrar")
    t_ent = (T0 + datetime.timedelta(minutes=910)).timestamp()   # se entrega a la mañana siguiente
    os.utime(g, (t_ent, t_ent))
    rc, regs, salida = registrar(raiz, run, ent, falso, trabajo=TRABAJO)
    ok(rc == 0 and len(regs) == 2, "registrar: la corrida y la sesión, dos entradas: rc %d · %s\n%s" % (rc, [x.get("run") for x in regs], salida))
    if len(regs) != 2:
        return
    wf, ses = (regs[0], regs[1]) if regs[0]["run"].startswith("wf_") else (regs[1], regs[0])
    ok(wf["minutos_activos"] == 40.0 and wf["minutos"] == 105.0 and wf["workflow"] == "video3d", "la corrida lleva sus activos (40) y su reloj (105): %s" % {k: wf.get(k) for k in ("minutos", "minutos_activos")})
    ok(ses["workflow"] == "sesion" and ses["minutos_activos"] == 10.0 and ses["minutos"] == 10.0 and ses["agentes"] == 1 and "historia-investigador" in ses["por_rol"],
       "la investigación de la sesión es una entrada propia con su rol: %s" % {k: ses.get(k) for k in ("run", "workflow", "minutos", "minutos_activos", "agentes")})
    ok(all(x.get("minutos_producir") == 23.0 for x in regs), "minutos_producir (23) va en todas las entradas de la pieza: %s" % [x.get("minutos_producir") for x in regs])
    # reloj: investigación −60…−50 (10) + pausa de 50 (no) + corrida 0–30, 40–45 (+pausa 10), 100–105 (pausa 55: no) + sesión 108–130 (pausa 3) +
    # producir 132–155 (pausa 2) + la noche (no) + la mañana 900–905 + 5 hasta la entrega = 10 + 45 + 5 + 3 + 22 + 2 + 23 + 5 + 5 = 120
    ok(all(x.get("minutos_pieza") == 120.0 for x in regs), "minutos_pieza no cuenta la noche ni las esperas de más de 30 min (120, no 970): %s" % [x.get("minutos_pieza") for x in regs])
    ok("activos: corridas 40.0 min + sesión 10.0 min (1 agente(s) sueltos) + producir 23.0 min (3 paso(s)) = 73.0 min" in salida, "registrar imprime de qué se componen los activos:\n%s" % salida)
    ok(all(x.get("entrega") == "videos3d/2026-12-01-prueba-activos" for x in regs), "la entrega va relativa a la raíz")
    # sin TRABAJO conocido (la corrida no lo nombra y no se pasa): ni sesión ni producir, pero sí los activos de la corrida
    os.remove(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(run))), "workflows", "wf_activos-001.json"))
    open(os.path.join(run, "journal.jsonl"), "w").write(json.dumps({"type": "launched"}) + "\n")
    os.remove(os.path.join(raiz, "recibido.json"))
    rc, regs, salida = registrar(raiz, run, ent, falso)
    ok(rc == 0 and len(regs) == 1 and regs[0]["minutos_activos"] == 40.0 and "minutos_producir" not in regs[0], "negativo: sin TRABAJO no se suman la sesión ni producir.log: %s" % regs)
    # una entrega de hace 10 días no mide el reloj
    t_viejo = (T0 + datetime.timedelta(days=10)).timestamp()
    os.utime(g, (t_viejo, t_viejo))
    os.remove(os.path.join(raiz, "recibido.json"))
    rc, regs, salida = registrar(raiz, run, ent, falso)
    ok(rc == 0 and "minutos_pieza" not in regs[0] and "AVISO: no mido el reloj" in salida, "negativo: una entrega 10 días después no mide minutos_pieza: %s" % regs[0].get("minutos_pieza"))


def entrada(run, pieza, minutos=30.0, **kw):
    return dict({"pieza": pieza, "flujo": "video3d", "run": run, "workflow": "video3d", "fecha": "2026-12-01", "minutos": minutos, "agentes": 2,
                 "tokens": {"total": 10}}, **kw)


def t_agenda():
    mem = os.path.join(TMP, "memoria-agenda")
    os.makedirs(mem)
    costos = [
        entrada("wf_a1", "video3d-a", 200.0, minutos_activos=40.0, minutos_producir=23.0, minutos_pieza=120.0),
        entrada("wf_a2", "video3d-a", 300.0, minutos_activos=20.0, minutos_producir=23.0, minutos_pieza=120.0),
        entrada("sesion-x-a", "video3d-a", 10.0, minutos_activos=10.0, minutos_producir=23.0, minutos_pieza=120.0, workflow="sesion"),
        entrada("wf_b1", "video3d-b", 90.0, minutos_activos=35.0),                                   # medida, sin producir.log: solo agentes
        entrada("wf_c1", "video3d-c", 60.0, minutos_pieza=500.0),                                    # de antes: su reloj con la noche
        entrada("wf_d1", "video3d-d", 70.0, minutos_activos=30.0, minutos_pieza=400.0),
        entrada("wf_d2", "video3d-d", 80.0, minutos_pieza=400.0),                                    # una entrada de antes: toda la pieza va por lo de siempre
        entrada("wf_e1", "video3d-e", 45.0),                                                         # de antes y sin reloj
    ]
    poner(os.path.join(mem, "costos.json"), {"costos": costos})
    med = dict((round(m, 1), reloj) for m, reloj in AG.minutos_medidos(mem)["video3d"])
    ok(med.get(93.0) is True, "con todas las entradas medidas: activos de sus corridas y de la sesión + producir (40 + 20 + 10 + 23 = 93), no el reloj de 120 ni la suma de 510: %s" % med)
    ok(med.get(35.0) is False, "medida pero sin producir.log: sus activos, y cuenta como «solo agentes»: %s" % med)
    ok(med.get(500.0) is True and med.get(400.0) is True and med.get(45.0) is False,
       "negativo: un registro de antes (o una pieza con una entrada de antes) se planifica con lo de siempre (reloj, o la suma): %s" % med)
    ok(len(med) == 5, "una medición por pieza: %s" % med)


def t_m22():
    raiz = os.path.join(TMP, "raiz-m22")
    os.makedirs(os.path.join(raiz, "memoria"))
    viejo = VL.RAIZ, MM.RAIZ
    VL.RAIZ = raiz

    def fallas(costos):
        VL.ERRORES[:], VL.AVISOS[:] = [], []
        poner(os.path.join(raiz, "memoria", "costos.json"), {"costos": costos})
        VL.validar_costos()
        return [e for e in VL.ERRORES if e.startswith("M22")]
    try:
        ok(fallas([entrada("wf_1", "p", minutos_activos=0.0), entrada("wf_2", "p", minutos_activos=12.5, minutos_producir=3.0)]) == [], "M22: los campos nuevos bien puestos pasan: %s" % VL.ERRORES)
        ok(any("minutos_activos" in e for e in fallas([entrada("wf_1", "p", minutos_activos=-1)])), "negativo: minutos_activos negativo falla M22")
        ok(any("minutos_activos" in e for e in fallas([entrada("wf_1", "p", minutos_activos="40")])), "negativo: minutos_activos como texto falla M22")
        ok(any("minutos_producir" in e for e in fallas([entrada("wf_1", "p", minutos_producir=0)])), "negativo: minutos_producir 0 falla M22")
    finally:
        VL.RAIZ, MM.RAIZ = viejo
        VL.ERRORES[:], VL.AVISOS[:] = [], []


def main():
    for t in (t_tramos, t_reloj, t_corrida, t_sesion, t_producir, t_registrar, t_agenda, t_m22):
        try:
            t()
        except Exception as e:  # noqa: BLE001
            import traceback
            F.append("%s reventó: %s\n%s" % (t.__name__, e, traceback.format_exc()[-900:]))
    shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("costos_activos: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
