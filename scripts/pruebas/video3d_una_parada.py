#!/usr/bin/env python3
"""/video-3d · la parada única (m584) y lo que el usuario ve antes de la voz (m591). Sin agentes, sin red, sin créditos.

  una parada (m584)  con args.una_parada el guion se escribe con el gancho recomendado y el Workflow para UNA vez, tras los
                     cierres, con los 5 ganchos, los 5 cierres, las mejoras, la línea C3D20 y las hojas; al reanudar con el
                     MISMO gancho no corre `ganchos --usar` (borraría los ajustes de la escena 1); con OTRO, «Antes de la
                     voz» lo pone con `ganchos --usar <id> --por usuario` y repite el gate; en los dos casos las directivas
                     anteriores no cambian (caché) y solo corre «antes-de-la-voz». Negativos: sin la opción, la parada
                     doble de siempre; con el estilo plano (las capas se preguntan antes del guion) vuelve la parada doble y
                     `reanudar` la apaga; un gancho que no es candidato falla; `reanudar` sin llenar falla.
  ver (m591)         la parada del cierre (y la única) trae el `ver` del director (storyboard, una hoja por mundo, la línea
                     C3D20) y la `previa`; args.previa no cambia ninguna directiva y la previa vuelve en listo_para_voz con
                     sus comandos; sin `ver`, la ruta del storyboard y el comando para sacar las hojas.
  antes de la voz    los comandos que la directiva le da al director, de verdad, sobre una copia del fixture: `ganchos --usar g2
  (real, m584)       --por usuario` cambia la escena 1 y también la narración de corrido (solo su primera aparición), el gate
                     queda en 0, `aplicar --sugerir bucle` y `cierres --usar` siguen; negativo: un id que no existe falla y
                     el guion queda como estaba.
  video3d.py ver     sobre copias del fixture y de un piloto de varios mundos: no escribe nada, una hoja por mundo (no por
                     tramo), la línea C3D20, la previa recomendada en un tema nuevo o con --previa (y no en lo ya visto),
                     sus comandos sobre una copia; negativo: sin maqueta.json sale 1.

Uso: python3 scripts/pruebas/video3d_una_parada.py [-v]   · exit 0 ok · 1 falla
"""
import copy
import importlib.util
import json
import os
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_sp = importlib.util.spec_from_file_location("vw", os.path.join(RAIZ, "scripts", "pruebas", "video3d_workflow.py"))
VW = importlib.util.module_from_spec(_sp)
_sp.loader.exec_module(VW)

FALLAS = []
T = VW.T
BASE = os.path.join(RAIZ, "sesiones", "_prueba_ver")


def ok(cond, msg):
    if not cond:
        FALLAS.append(msg)
    return bool(cond)


VER = {"storyboard": {"9:16": T + "/storyboard/hoja_9x16.jpg", "4:5": T + "/storyboard_4x5/hoja_4x5.jpg"},
       "hojas": [{"mundo": "finca", "escala": "esquema", "tramos": ["finca-1"], "hoja_9x16": T + "/escenas/finca-1/hoja_9x16.jpg",
                  "hoja_4x5": T + "/escenas_4x5/finca-1/hoja_4x5.jpg", "existe": True}],
       "mapa": {"linea": "mapa del país: 6.0 s (12 % del video) en 1 momento(s); el más largo, 6.0 s", "avisos": [], "fallas": []},
       "previa": {"recomendada": False, "por_que": "nada nuevo", "comandos": ["cp -R a b", "python3 scripts/video3d.py voz-falsa b"]}, "faltan": []}
R = dict(VW.R3D, cierres=dict(VW.R3D["cierres"], ver=VER))
R_NUEVO = dict(R, cierres=dict(R["cierres"], ver=dict(VER, previa=dict(VER["previa"], recomendada=True, por_que="tema nuevo: laderax"))))
A = dict(VW.A3D, una_parada=True)
labels = lambda x: [c["label"] for c in x["llamadas"]]  # noqa: E731
prompt = lambda x, l: next((c["prompt"] for c in x["llamadas"] if c["label"] == l), "")  # noqa: E731


def workflow():
    R1 = VW.correr([
        {"nombre": "una", "archivo": "video3d.js", "args": A, "respuestas": R},
        {"nombre": "doble", "archivo": "video3d.js", "args": VW.A3D, "respuestas": R},
        {"nombre": "doble-cierre", "archivo": "video3d.js", "args": dict(VW.A3D, gancho="g2"), "respuestas": R},
        {"nombre": "plano", "archivo": "video3d.js", "args": A, "respuestas": dict(R, direccion=VW.direccion("plano"))},
        {"nombre": "sin-ver", "archivo": "video3d.js", "args": A, "respuestas": VW.R3D},
        {"nombre": "nuevo", "archivo": "video3d.js", "args": A, "respuestas": R_NUEVO},
    ])
    u = R1["una"]
    ru = u.get("retorno") or {}
    ok(ru.get("veredicto") == "elegir_gancho_y_cierre" and labels(u) == ["direccion", "ganchos", "seleccion-1", "guion", "critica-1", "cierres"],
       "m584: con una_parada no para en el gancho: guion, crítica y cierres, y UNA parada: %s · %s" % (ru.get("veredicto") or u.get("error"), labels(u)))
    rea = ru.get("reanudar") or {}
    ok(VW.marcador(rea.get("gancho")) and VW.marcador(rea.get("cierre")) and rea.get("una_parada") is True,
       "m584: `reanudar` trae los dos marcadores (gancho y cierre) y la opción: %s" % rea)
    ok(len(ru.get("candidatos") or []) == 5 and len(ru.get("cierres") or []) == 5 and ru.get("recomendado") == "g1" and ru.get("gancho_del_guion") == "g1"
       and [m.get("regla") for m in ru.get("mejoras") or []] == ["3C14"], "m584: la parada trae los 5 ganchos, los 5 cierres, el recomendado (con el que va el guion) y las mejoras")
    ok((ru.get("mapa") or {}).get("linea", "").startswith("mapa del país") and (ru.get("ver") or {}).get("hojas") and (ru.get("ver") or {}).get("storyboard", {}).get("4:5"),
       "m584/m591: la parada trae la línea C3D20 y las hojas de cada mundo (9:16 y 4:5): %s" % ru.get("ver"))
    ok("--usar g1 --por critico" in prompt(u, "guion"), "m584: el guion se escribe con el gancho recomendado (--usar g1 --por critico)")
    ok("video3d.py ver %s --generar" % T in prompt(u, "cierres") and "`ver`" in prompt(u, "cierres"), "m591: la directiva de los cierres pide `video3d.py ver --generar` y su RETORNO")
    ok("previa" in (ru.get("reanudar_opcional") or {}) and "previa" not in rea, "m591: la previa es opcional (reanudar_opcional), no un marcador")

    d = R1["doble"].get("retorno") or {}
    ok(d.get("veredicto") == "elegir_gancho", "m584 negativo: sin args.una_parada la parada doble sigue siendo el defecto: %s" % d.get("veredicto"))
    ok(VW.prefijo_igual(R1["doble"]["llamadas"], u["llamadas"], 3), "m584: dirección, ganchos y selección son las mismas con o sin una_parada")
    dc = R1["doble-cierre"].get("retorno") or {}
    ok(dc.get("veredicto") == "elegir_cierre" and (dc.get("ver") or {}).get("hojas") and (dc.get("mapa") or {}).get("linea") and dc.get("previa") is not None,
       "m591: la parada del cierre de siempre también trae ver, mapa y previa: %s" % {k: dc.get(k) for k in ("veredicto", "mapa")})

    pl = R1["plano"].get("retorno") or {}
    ok(pl.get("veredicto") == "elegir_gancho" and (pl.get("reanudar") or {}).get("una_parada") is False and any("una_parada" in a for a in pl.get("avisos") or []),
       "m584 negativo: con el estilo plano (capas antes del guion) vuelve la parada doble y `reanudar` lleva una_parada: false: %s" % pl.get("reanudar"))
    sv = R1["sin-ver"].get("retorno") or {}
    ok(sv.get("veredicto") == "elegir_gancho_y_cierre" and (sv.get("ver") or {}).get("hojas") is None and "ver " + T in (sv.get("ver") or {}).get("nota", "")
       and sv.get("mapa") is None, "m591: si el director no devolvió `ver`, la parada da el storyboard y el comando para sacar las hojas: %s" % sv.get("ver"))
    nv = R1["nuevo"].get("retorno") or {}
    ok((nv.get("previa") or {}).get("recomendada") is True, "m591: en un tema nuevo la parada recomienda la previa")

    # ── segunda pasada: reanudar ──
    n0 = len(u["llamadas"])
    R2 = VW.correr([
        {"nombre": "mismo", "archivo": "video3d.js", "args": dict(rea, gancho="g1", cierre="c2"), "respuestas": R},
        {"nombre": "otro", "archivo": "video3d.js", "args": dict(rea, gancho="g3", cierre="c2", mejoras_aprobadas=True), "respuestas": R},
        {"nombre": "previa", "archivo": "video3d.js", "args": dict(rea, gancho="g1", cierre="c2", previa=True), "respuestas": R},
        {"nombre": "nuevo-voz", "archivo": "video3d.js", "args": dict(rea, gancho="g1", cierre="c2"), "respuestas": R_NUEVO},
        {"nombre": "sin-llenar", "archivo": "video3d.js", "args": rea, "respuestas": R},
        {"nombre": "gancho-malo", "archivo": "video3d.js", "args": dict(rea, gancho="g9", cierre="c2"), "respuestas": R},
        {"nombre": "solo-gancho", "archivo": "video3d.js", "args": dict(rea, gancho="g3", cierre=None), "respuestas": R},
        {"nombre": "plano-reanuda", "archivo": "video3d.js", "args": dict(pl.get("reanudar") or {}, gancho="g2", pistas="capas de plano: todas"),
         "respuestas": dict(R, direccion=VW.direccion("plano"))},
    ])
    for nombre in ("mismo", "otro", "previa"):
        x = R2[nombre]
        ok((x.get("retorno") or {}).get("veredicto") == "listo_para_voz" and VW.prefijo_igual(u["llamadas"], x["llamadas"], n0) and labels(x)[n0:] == ["antes-de-la-voz"],
           "m584 · %s: al reanudar, las %d directivas anteriores no cambian (caché) y solo corre «antes-de-la-voz»: %s" % (nombre, n0, (x.get("retorno") or {}).get("veredicto") or x.get("error") or labels(x)))
    pm, po = prompt(R2["mismo"], "antes-de-la-voz"), prompt(R2["otro"], "antes-de-la-voz")
    rm, ro = R2["mismo"].get("retorno") or {}, R2["otro"].get("retorno") or {}
    ok("NO corras ganchos --usar" in pm and "--usar g1" not in pm and "candidato c2" in pm and rm.get("gancho_elegido_por") == "usuario" and rm.get("gancho_cambiado") is False,
       "m584: el MISMO gancho no se vuelve a poner (solo se anota elegido_por usuario) y el cierre sí")
    ok("ganchos %s --usar g3 --por usuario" % T in po and "REPITE EL GATE" in po and "--sugerir bucle" in po and "candidato c2" in po and '"regla":"3C14"' in po
       and ro.get("gancho") == "g3" and ro.get("gancho_cambiado") is True and ro.get("gancho_del_guion") == "g1",
       "m584: OTRO gancho → ganchos --usar g3 --por usuario, la narración y el bucle al gancho nuevo, y el gate otra vez (con el cierre y las mejoras)")
    ok("No toques el gancho" not in po and "No toques el gancho que eligió el usuario" in prompt(VW.correr([{"nombre": "x", "archivo": "video3d.js", "args": dict(VW.A3D, gancho="g2", cierre="c3"), "respuestas": R}])["x"], "antes-de-la-voz"),
       "m584: sin la parada única la directiva de antes de la voz es la de siempre («No toques el gancho…»)")
    rp = R2["previa"].get("retorno") or {}
    ok((rp.get("previa") or {}).get("recomendada") is True and (rp.get("previa") or {}).get("comandos") and "PRIMERO la previa" in rp.get("nota", ""),
       "m591: args.previa al reanudar → listo_para_voz trae la previa con sus comandos y la nota la pone antes de la voz")
    ok(rm.get("previa") is None and "PRIMERO la previa" not in rm.get("nota", ""), "m591 negativo: sin pedirla ni tema nuevo, listo_para_voz no trae previa")
    ok(((R2["nuevo-voz"].get("retorno") or {}).get("previa") or {}).get("recomendada") is True, "m591: en un tema nuevo listo_para_voz trae la previa sin pedirla")
    ok("marcador" in (R2["sin-llenar"].get("error") or "") and not R2["sin-llenar"]["llamadas"], "m584 negativo: `reanudar` sin llenar falla antes de lanzar un agente")
    ok("g9" in (R2["gancho-malo"].get("error") or "") and "no es un candidato" in R2["gancho-malo"]["error"], "m584 negativo: un gancho que no es candidato falla: %s" % (R2["gancho-malo"].get("error") or "")[:120])
    sg = R2["solo-gancho"].get("retorno") or {}
    ok(sg.get("veredicto") == "elegir_gancho_y_cierre" and "antes-de-la-voz" not in labels(R2["solo-gancho"]), "m584 negativo: con el gancho y sin el cierre, vuelve la parada (no se graba sin cierre)")
    pr = R2["plano-reanuda"]
    ok((pr.get("retorno") or {}).get("veredicto") == "elegir_cierre" and "--usar g2 --por usuario" in prompt(pr, "guion"),
       "m584: tras volver a la parada doble (plano), el guion va con el gancho del usuario y sigue a elegir_cierre: %s" % ((pr.get("retorno") or {}).get("veredicto") or pr.get("error")))


def correr_ver(t, *extra):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "ver", t] + list(extra), capture_output=True, text=True, cwd=RAIZ)
    ret = next((json.loads(l[8:]) for l in r.stdout.splitlines() if l.startswith("RETORNO ")), None)
    return r.returncode, ret, r.stdout + r.stderr


def foto(d):
    return sorted((os.path.relpath(os.path.join(a, f), d), os.path.getmtime(os.path.join(a, f))) for a, _, fs in os.walk(d) for f in fs)


def script_ver():
    shutil.rmtree(BASE, ignore_errors=True)
    os.makedirs(BASE)
    try:
        t = os.path.join(BASE, "video3d-fixture")
        shutil.copytree(os.path.join(RAIZ, "sesiones", "_fixture_video3d", "trabajo"), t,
                        ignore=shutil.ignore_patterns("audio", "render3d", "salida", "segs", "portada", "storyboard*", "escenas*"))
        antes = foto(t)
        rc, R0, out = correr_ver(os.path.relpath(t, RAIZ))
        ok(rc == 0 and R0 and foto(t) == antes, "ver: sale 0 y no escribe nada en el TRABAJO: %s" % out[-300:])
        ok(R0 and len(R0["hojas"]) == 1 and R0["hojas"][0]["tramos"] == ["único"] and not R0["hojas"][0]["existe"] and R0["faltan"],
           "ver: un mundo = el tramo «único»; las hojas que faltan van en `faltan` (sin dibujarlas)")
        ok(R0 and (R0["mapa"]["linea"] or "").startswith("mapa del país: 22.0 s"), "ver: la línea C3D20 es la de guion --check: %s" % (R0 or {}).get("mapa"))
        ok(R0 and R0["previa"]["recomendada"] is False, "ver negativo: lo que ya salió en un video entregado no pide previa: %s" % (R0 or {}).get("previa", {}).get("por_que"))
        rc, R1, _ = correr_ver(os.path.relpath(t, RAIZ), "--previa")
        p = (R1 or {}).get("previa") or {}
        ok(p.get("recomendada") and "la pidió el usuario" in p.get("por_que", "") and p.get("copia") == "sesiones/_previa_fixture"
           and any("voz-falsa sesiones/_previa_fixture" in c for c in p.get("comandos") or []) and p["comandos"][0].startswith("rm -rf sesiones/_previa_fixture && cp -R ")
           and not any(os.path.relpath(t, RAIZ) + " " in c and "cp -R" not in c for c in p["comandos"]),
           "ver --previa: recomendada, con sus comandos sobre una COPIA (ninguno toca el TRABAJO salvo el cp): %s" % p.get("comandos"))
        m = json.load(open(os.path.join(t, "maqueta.json"), encoding="utf-8"))
        m["mundo"]["piezas"] = (m["mundo"].get("piezas") or []) + [{"id": "zz", "tipo": "tiponuevoprueba"}]
        json.dump(m, open(os.path.join(t, "maqueta.json"), "w", encoding="utf-8"), ensure_ascii=False)
        rc, R2, _ = correr_ver(os.path.relpath(t, RAIZ))
        ok(((R2 or {}).get("previa") or {}).get("recomendada") and "tiponuevoprueba" in R2["previa"]["por_que"], "ver: una pieza que ningún video entregado usó → tema nuevo, previa recomendada")

        # varios mundos: una hoja por MUNDO (la del primer tramo), no por tramo
        tm = os.path.join(BASE, "video3d-trebol")
        os.makedirs(tm)
        shutil.copy(os.path.join(RAIZ, "sesiones", "_piloto_oficio", "el-trebol", "maqueta.json"), tm)
        json.dump({"slug": "trebol", "fecha": "2026-12-02"}, open(os.path.join(tm, "video3d.json"), "w"))
        os.makedirs(os.path.join(tm, "escenas", "obra-5"))
        open(os.path.join(tm, "escenas", "obra-5", "hoja_9x16.jpg"), "w").close()
        rc, R3, out = correr_ver(os.path.relpath(tm, RAIZ))
        mundos = [h["mundo"] for h in (R3 or {}).get("hojas") or []]
        obra = next((h for h in (R3 or {}).get("hojas") or [] if h["mundo"] == "obra"), {})
        ok(rc == 0 and mundos == ["obra", "garita", "nudo", "desnivel"] and obra.get("tramos") == ["obra-1", "obra-5"],
           "ver: con varios mundos, una hoja por mundo y sus tramos: %s" % (mundos or out[-300:]))
        ok(obra.get("existe") and obra.get("hoja_9x16", "").endswith("escenas/obra-5/hoja_9x16.jpg"), "ver: si el primer tramo no tiene hoja, la del siguiente tramo de ese mundo")
        rc, _, out = correr_ver(os.path.relpath(os.path.join(BASE, "no-existe"), RAIZ))
        ok(rc == 1 and "maqueta.json" in out, "ver negativo: sin maqueta.json sale 1")
    finally:
        shutil.rmtree(BASE, ignore_errors=True)


def v3(*args):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py")] + list(args), capture_output=True, text=True, cwd=RAIZ)
    return r.returncode, r.stdout + r.stderr


def cadena_real():
    """Lo que «Antes de la voz» le pide al director cuando el usuario elige OTRO gancho, con los comandos de verdad."""
    fix = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
    t = os.path.join(BASE, "video3d-gancho")
    shutil.rmtree(t, ignore_errors=True)
    os.makedirs(os.path.join(t, "base"))
    os.makedirs(os.path.join(t, "audio"))
    for n in ("guion.json", "video3d.json"):
        shutil.copy(os.path.join(fix, n), t)
    shutil.copy(os.path.join(fix, "datos.json"), os.path.join(t, "base", "datos.json"))
    try:
        g = json.load(open(os.path.join(t, "guion.json"), encoding="utf-8"))
        e1 = {k: v for k, v in g["escenas"][0].items() if k not in ("n", "tipo")}
        e2 = dict(copy.deepcopy(e1), texto="De madrugada, una falla partió a Guatemala de lado a lado.")
        e2["titular"] = dict(e1["titular"], texto="La falla que partió al país")
        json.dump({"candidatos": [{"id": "g1", "familia": "ruptura", "escena": e1}, {"id": "g2", "familia": "revelacion", "escena": e2}]},
                  open(os.path.join(t, "ganchos.json"), "w", encoding="utf-8"), ensure_ascii=False)
        ok(v3("guion", t, "--check")[0] == 0, "cadena real: el guion del fixture (con el gancho recomendado) pasa")
        rc, out = v3("ganchos", t, "--usar", "g9", "--por", "usuario")
        ok(rc != 0 and json.load(open(os.path.join(t, "guion.json"), encoding="utf-8")) == g, "cadena real negativo: --usar de un gancho que no existe falla y no toca el guion")
        rc, out = v3("ganchos", t, "--usar", "g2", "--por", "usuario")
        g2 = json.load(open(os.path.join(t, "guion.json"), encoding="utf-8"))
        ok(rc == 0 and g2["gancho"] == {"id": "g2", "familia": "revelacion", "elegido_por": "usuario"} and g2["escenas"][0]["texto"] == e2["texto"]
           and g2["narracion"].startswith(e2["texto"]) and e1["texto"] not in g2["narracion"] and g2["narracion"].count(e2["texto"]) == 1,
           "m584 cadena real: ganchos --usar g2 cambia la escena 1 y la narración de corrido: %s" % out[-200:])
        rc, out = v3("aplicar", t, "--sugerir", "bucle")
        ok(rc == 0, "cadena real: aplicar --sugerir bucle tras cambiar el gancho: %s" % out[-200:])
        rc, out = v3("guion", t, "--check")
        ok(rc == 0, "m584 cadena real: con el gancho nuevo el gate vuelve a quedar en 0: %s" % out[-300:])
        rc, out = v3("ganchos", t, "--usar", "g2", "--por", "usuario")
        ok(rc == 0 and json.load(open(os.path.join(t, "guion.json"), encoding="utf-8"))["narracion"] == json.load(open(os.path.join(t, "guion.json"), encoding="utf-8"))["narracion"]
           and json.load(open(os.path.join(t, "guion.json"), encoding="utf-8"))["narracion"].count(e2["texto"]) == 1, "cadena real: repetir --usar con el mismo gancho no duplica la frase")
    finally:
        shutil.rmtree(t, ignore_errors=True)


def main():
    workflow()
    os.makedirs(BASE, exist_ok=True)
    cadena_real()
    script_ver()
    for x in FALLAS:
        print("FALLA", x)
    print("video3d_una_parada: %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
