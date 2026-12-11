#!/usr/bin/env python3
"""Pruebas de la prueba A/B de la cola del cierre (m861; sin red, sobre una raíz temporal): la variante que toca según lo
ENTREGADO (alterna, empieza por la corta, termina con 3 y 3), qué flujos entran, `--cola`, la que ya traía el guion; en
la mesa, `tiempos` con la variante corta («Sígueme en» entra sobre la última oración, la cola baja a 1.0 s y «Sígueme en»
nunca queda menos en pantalla que hoy); en /video-3d, la cola estimada; `metricas.py rendimiento --por cola`.
Exit 0 ok · 1 falla."""
import argparse
import contextlib
import io
import os
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import cierre_ab as CA  # noqa: E402
import metricas as MT  # noqa: E402
import video as VD  # noqa: E402
import video3d as V3  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="cierre_ab_")
MT.RAIZ = TMP
MT.METRICAS = os.path.join(TMP, "memoria", "metricas.json")


def ok(cond, que):
    if not cond:
        F.append(que)


def poner(ruta, datos):
    MT.escribir(os.path.join(TMP, ruta), datos)


def callado(fn, *args):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        r = fn(*args)
    return r, buf.getvalue()


def registros(colas, fecha="2026-12-12"):
    """Entregas de mesa (historias) con la variante `colas[k]` (None = sin anotar) y un /video-3d con la última."""
    hs = []
    for k, c in enumerate(colas[:-1] if len(colas) > 1 else colas):
        ruta = "historias/%s-h%d" % (fecha, k)
        hs.append({"id": "%s-h%d" % (fecha, k), "slug": "h%d" % k, "tema": "historia %d" % k, "fecha": fecha, "ruta": ruta, "duracion_s": 150.0})
        poner(ruta + "/guion.json", {"cierre": dict({"texto": "Fin.", "final": "Fin."}, **({"cola": c} if c else {})),
                                     "escenas": [{"n": 1, "tipo": "gancho", "dur": 5}, {"n": 2, "tipo": "foto", "dur": 5}, {"n": 3, "tipo": "cierre", "dur": 5}]})
    poner("memoria/historias.json", {"historias": hs})
    v3 = []
    if len(colas) > 1:
        c = colas[-1]
        v3.append({"id": "video3d-m", "slug": "m", "tema": "una maqueta", "fecha": fecha, "ruta": "videos3d/%s-m" % fecha, "duracion_s": 90.0})
        poner("videos3d/%s-m/guion.json" % fecha, {"cierre_elegido": dict({"id": "c1", "por": "usuario"}, **({"cola": c} if c else {})), "escenas": []})
    poner("memoria/videos3d.json", {"videos3d": v3})


# ---------- la variante que toca ----------
registros([])
ok(CA.siguiente() == "corta" and CA.entregadas() == {"corta": [], "larga": []}, "sin entregas, empieza la corta: %s" % CA.siguiente())
registros(["corta"])
ok(CA.siguiente() == "larga", "tras una corta, toca la larga: %s" % CA.siguiente())
registros(["corta", "larga", None, "corta"])
E = CA.entregadas()
ok(len(E["corta"]) == 2 and len(E["larga"]) == 1 and "video3d:video3d-m" in E["corta"] and CA.siguiente() == "larga",
   "cuenta mesa y /video-3d, y lo que no trae variante no cuenta: %s → %s" % (E, CA.siguiente()))
registros(["corta", "corta", "corta", "corta", "larga"])
ok(CA.siguiente() == "larga", "con 4 cortas y 1 larga sigue tocando la larga (cada una junta sus %d): %s" % (CA.POR_VARIANTE, CA.siguiente()))
registros(["corta", "larga", "corta", "larga", "corta", "larga", "larga"])
ok(CA.siguiente() is None, "con 3 y 3 (o más) la prueba terminó: %s" % CA.siguiente())
registros(["corta", "corta", "corta"], fecha="2026-12-01")
ok(CA.siguiente() == "corta" and CA.entregadas() == {"corta": [], "larga": []}, "lo entregado antes de %s no cuenta" % CA.AB_DESDE)

# ---------- anotar: quién entra y qué manda ----------
registros(["corta"])
v, nota = CA.anotar({}, {"tipo": "historia"})
ok(v == "larga" and "LARGA" in nota and "m861" in nota, "anotar: la que toca, con su nota: %s · %s" % (v, nota))
ok(CA.anotar({}, {"tipo": "historia"}, pedida="corta")[0] == "corta", "anotar: --cola manda")
ok(CA.anotar({}, {"tipo": "historia"}, previa="corta")[0] == "corta", "anotar: al volver a elegir cierre se conserva la que el guion ya tenía")
for st in ({"tipo": "historia", "fixture": True}, {"tipo": "sabias"}, {"tipo": "congreso"}, {"tipo": "video3d", "modo": "express"}):
    ok(CA.anotar({}, st)[0] is None, "anotar: %s no entra a la prueba" % st)
ok(CA.anotar({}, {"tipo": "video3d"})[0] == "larga" and CA.anotar({}, {})[0] == "larga", "anotar: /video-3d y /video (sin tipo) entran")
registros(["corta", "larga", "corta", "larga", "corta", "larga", "larga"])
v, nota = CA.anotar({}, {"tipo": "historia"})
ok(v is None and "terminó" in nota, "anotar: terminada la prueba, nada que anotar: %s · %s" % (v, nota))
ok(CA.cola_de({"cierre": {"cola": "corta"}}) == "corta" and CA.cola_de({"cierre_elegido": {"cola": "larga"}}) == "larga"
   and CA.cola_de({"cierre": {"cola": "otra"}}) is None and CA.cola_de({}) is None, "cola_de")
ok(CA.segundos_cola({"cierre": {"cola": "corta"}}, 2.8) == 1.0 and CA.segundos_cola({"cierre": {}}, 2.8) == 2.8, "segundos_cola")
rc, sal = callado(lambda: (sys.argv.__setitem__(slice(1, None), ["estado"]), CA.main())[1])
ok(rc == 0 and "corta" in sal and "siguiente" in sal, "cierre_ab.py estado:\n%s" % sal)

# ---------- la mesa: los tiempos del cierre con la variante corta ----------
PS = [{"start": 0.3 + 0.5 * k, "end": 0.7 + 0.5 * k, "text": w} for k, w in enumerate("Empezó con un horno. Hoy son veinticinco tiendas abiertas.".split())]
FIN_VOZ = PS[-1]["end"]   # 4.7
K_PREG = 4                # «Hoy son veinticinco tiendas abiertas.» empieza en 2.3
T, cola = VD.tiempos_cierre_cola({"cierre": {"cola": "corta"}}, PS, K_PREG, len(PS), FIN_VOZ)
ok(T["sigue"] == round(PS[K_PREG]["start"] - 0.1 + CA.SIGUE_TRAS_FINAL_S, 3) and T["sigue"] < FIN_VOZ, "mesa, corta: «Sígueme en» entra sobre la última oración: %s" % T)
ok(cola == round(max(CA.COLA_CORTA_S, VD.COLA_CIERRE - (FIN_VOZ - T["sigue"])), 3) and cola < VD.COLA_CIERRE, "mesa, corta: la cola baja sin quitarle pantalla a «Sígueme en»: %s" % cola)
ok(FIN_VOZ + cola - T["sigue"] >= VD.COLA_CIERRE - 1e-6, "mesa, corta: «Sígueme en» queda en pantalla al menos lo de hoy (%.1f s): %.2f" % (VD.COLA_CIERRE, FIN_VOZ + cola - T["sigue"]))
PS_L = PS + [{"start": 5.0 + 0.5 * k, "end": 5.4 + 0.5 * k, "text": w} for k, w in enumerate("y la gente todavía hace fila cada domingo por la mañana".split())]
T, cola = VD.tiempos_cierre_cola({"cierre": {"cola": "corta"}}, PS_L, K_PREG, len(PS_L), PS_L[-1]["end"])
ok(cola == CA.COLA_CORTA_S, "mesa, corta: con una última oración larga la cola es de %.1f s: %s" % (CA.COLA_CORTA_S, cola))
T, cola = VD.tiempos_cierre_cola({"cierre": {}}, PS, K_PREG, len(PS), FIN_VOZ)
ok(T["sigue"] == round(FIN_VOZ + 0.1, 3) and cola == VD.COLA_CIERRE, "mesa, larga (o sin anotar): como hoy: %s %s" % (T, cola))
K_INV = len(PS) - 3       # /serie: la invitación son las últimas palabras; «Sígueme en» entra con ella en las dos variantes
T, cola = VD.tiempos_cierre_cola({"cierre": {"cola": "corta"}}, PS, 2, K_INV, FIN_VOZ)
ok(T["sigue"] == round(PS[K_INV]["start"] - 0.05, 3) and cola >= CA.COLA_CORTA_S and FIN_VOZ + cola - T["sigue"] >= VD.COLA_CIERRE - 1e-6,
   "mesa, corta en una parte de serie: «Sígueme en» entra con la invitación y solo cambia la cola: %s %s" % (T, cola))

# ---------- /video-3d: la cola estimada del cierre ----------
G3 = lambda cola: {"cierre_elegido": dict({"id": "c1"}, **({"cola": cola} if cola else {})), "escenas": [   # noqa: E731
    {"n": 1, "tipo": "gancho", "secuencia": 1, "texto": "Una ladera de Guatemala guarda agua hirviendo."},
    {"n": 2, "tipo": "cierre", "secuencia": 2, "texto": "Esa agua vuelve a la tierra y la planta sigue encendida cada noche del año.", "final": "La planta sigue encendida."}]}
larga = V3.locucion_de(G3(None))[0][-1]
corta = V3.locucion_de(G3("corta"))[0][-1]
ok(larga["cola"] == V3.COLA_CIERRE and corta["cola"] == CA.COLA_CORTA_S and abs((larga["estimado_s"] - corta["estimado_s"]) - (V3.COLA_CIERRE - CA.COLA_CORTA_S)) < 0.02,
   "3D: la cola del cierre: larga %s · corta %s" % (larga["cola"], corta["cola"]))
G_c = G3("corta")
G_c["escenas"][-1]["texto"] = "La planta sigue."
ok(V3.locucion_de(G_c)[0][-1]["cola"] > CA.COLA_CORTA_S, "3D, corta: un cierre de una frase cortísima conserva cola para que el velo dure 3 s (M3D7)")

# ---------- rendimiento --por cola ----------
registros(["corta", "larga", None, "corta"])
poner("capturas/t.json", {"plataforma": "tiktok", "fecha": "2026-12-20", "publicaciones": [
    {"post_id": "t%d" % k, "titulo": "Historia %d" % k, "fecha_pub": "2026-12-13", "duracion_s": 150, "views": 1000 * (k + 1), "completion": 0.04 + 0.02 * k,
     "follows": 10, "avg_s": 30, "curva": [1.0, 0.8, 0.7, 0.6]} for k in range(3)]})
callado(MT.cmd_importar, argparse.Namespace(capturas=[os.path.join(TMP, "capturas", "t.json")], dry_run=False))
callado(MT.cmd_vincular, argparse.Namespace(fijar=[["tiktok-t%d" % k, "historia:2026-12-12-h%d" % k] for k in range(3)], ajena=None, dry_run=False))
R = MT.rendimiento("cola")
ok({k: v["n"] for k, v in R.items()} == {"corta": 1, "larga": 1}, "rendimiento --por cola: solo lo que trae la variante anotada: %s" % {k: v["n"] for k, v in R.items()})
ok(R["corta"]["completion"] == 0.04 and R["larga"]["completion"] == 0.06 and R["corta"]["follows_1000"] == 10.0,
   "rendimiento --por cola: completado y seguidores por 1,000 vistas: %s" % {k: (v.get("completion"), v.get("follows_1000")) for k, v in R.items()})
rc, sal = callado(MT.cmd_rendimiento, argparse.Namespace(por="cola", md=False))
ok(rc == 0 and "corta" in sal and "completado" in sal and "seg/1000" in sal, "rendimiento --por cola por la línea de comandos:\n%s" % sal)

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("[prueba A/B de la cola del cierre (m861)] %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
