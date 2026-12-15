#!/usr/bin/env python3
"""/noticia-express · la fase de Verificación (nunca corrió: las tres corridas usaron sin_verificar) y el paralelo de
ganchos, cierres y crítico (m588). Sin agentes, sin red, sin créditos (< 10 s). El hecho y sus fuentes son SINTÉTICOS
(los de scripts/pruebas/express.py).

  1. Workflow (express.js con agentes simulados, SIN sin_verificar): dos investigadores en paralelo (oficial · prensa) con
     su digesto y `express.py leer`; el verificador recibe los dos hallazgos, cierra con `historia.py hechos --check --eje nx`
     y `express.py evento --check` y suma con `video3d.py datos --sumar`; luego el guion y, EN PARALELO, ganchos, cierres y
     crítico → la única parada. Negativos: el hecho central no llega al mínimo (NX2) → no_verificado sin guion; ningún
     investigador termina → no_verificado; uno solo termina → el verificador trabaja con ese; un verificador que no pasa
     su gate sin ser NX2 se repara y, si no, falla con su `reanudar`; ganchos o cierres que no salen no tumban la corrida.
  2. Los comandos del verificador, de verdad, sobre un TRABAJO de prueba: hechos --check, evento --check y datos --sumar
     (solo entra lo verificado); negativos: el central sin fuente oficial ni dos grupos falla NX2, y una cifra en disputa
     no entra a base/datos.json.

Uso: python3 scripts/pruebas/express_verificacion.py   · exit 0 ok · 1 falla
"""
import copy
import importlib.util
import json
import os
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ["EXPRESS_AHORA"] = "2026-03-10T15:30"


def _modulo(nombre, ruta):
    sp = importlib.util.spec_from_file_location(nombre, os.path.join(RAIZ, ruta))
    m = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(m)
    return m


VW = _modulo("vw", "scripts/pruebas/video3d_workflow.py")
PX = _modulo("px", "scripts/pruebas/express.py")   # el hecho sintético y sus fuentes
FALLAS = []
TX = VW.TX


def ok(cond, msg):
    if not cond:
        FALLAS.append(msg)
    return bool(cond)


HALL = {"investigador-oficial": {"archivo": TX + "/hallazgos_oficial.json", "hechos": 2, "cifras": 2},
        "investigador-prensa": {"archivo": TX + "/hallazgos_prensa.json", "hechos": 2, "cifras": 0}}
VERIF = {"archivo": TX + "/verificacion_nx.json", "gate": "ok", "fallas": [], "central": "nx-h01", "publicables": 5, "preliminares": ["nx-c02", "nx-c03"], "corte": "2026-03-10T15:00"}
GUION_SOLO = {k: v for k, v in VW.GUION_NX.items() if k not in ("ganchos", "cierres", "recomendado")}
RV = dict(VW.RNX, **HALL, verificador=VERIF, **{"guion-express": GUION_SOLO})
AV = {k: v for k, v in VW.ANX.items() if k != "sin_verificar"}
labels = lambda x: [c["label"] for c in x["llamadas"]]  # noqa: E731
prompt = lambda x, l: next((c["prompt"] for c in x["llamadas"] if c["label"] == l), "")  # noqa: E731


def workflow():
    R = VW.correr([
        {"nombre": "verifica", "archivo": "express.js", "args": AV, "respuestas": RV},
        {"nombre": "nx2", "archivo": "express.js", "args": AV, "respuestas": dict(RV, verificador=dict(VERIF, gate="falla", fallas=["NX2 el hecho central nx-h01 tiene 1 medio y ninguna fuente oficial"]))},
        {"nombre": "nadie", "archivo": "express.js", "args": AV, "respuestas": dict(RV, **{"investigador-oficial": None, "investigador-prensa": None})},
        {"nombre": "uno", "archivo": "express.js", "args": AV, "respuestas": dict(RV, **{"investigador-oficial": None})},
        {"nombre": "verif-mal", "archivo": "express.js", "args": AV, "respuestas": dict(RV, verificador=dict(VERIF, gate="falla", fallas=["NX3 nx-c03 preliminar sin corte"]))},
        {"nombre": "sin-ganchos", "archivo": "express.js", "args": AV, "respuestas": dict(RV, **{"ganchos-express": dict(RV["ganchos-express"], gate="falla", fallas=["G3D1 3 candidatos"])})},
        {"nombre": "sin-cierres", "archivo": "express.js", "args": AV, "respuestas": dict(RV, **{"cierres-express": None})},
        {"nombre": "sin-verificar", "archivo": "express.js", "args": VW.ANX, "respuestas": RV},
        # A MEDIDA (usuario, 2026-12-14): sin plantilla, este Workflow corre SOLO la Verificación; el guion va por video3d.js
        {"nombre": "solo-verificar", "archivo": "express.js", "args": {"trabajo": TX, "tema": AV["tema"], "solo_verificar": True}, "respuestas": RV},
        {"nombre": "solo-nx2", "archivo": "express.js", "args": {"trabajo": TX, "tema": AV["tema"], "solo_verificar": True},
         "respuestas": dict(RV, verificador=dict(VERIF, gate="falla", fallas=["NX2 el hecho central nx-h01 tiene 1 medio y ninguna fuente oficial"]))},
        {"nombre": "solo-y-sin", "archivo": "express.js", "args": {"trabajo": TX, "tema": AV["tema"], "solo_verificar": True, "sin_verificar": True}, "respuestas": RV},
        {"nombre": "sin-plantilla", "archivo": "express.js", "args": {"trabajo": TX, "tema": AV["tema"]}, "respuestas": RV},
    ])
    v = R["verifica"]
    rv = v.get("retorno") or {}
    ok(rv.get("veredicto") == "elegir_gancho_y_cierre" and labels(v) == ["investigador-oficial", "investigador-prensa", "verificador", "guion-express", "ganchos-express", "cierres-express", "critica-express"],
       "m588: sin sin_verificar corre la Verificación (dos investigadores y el verificador), el guion y luego ganchos, cierres y crítico: %s · %s" % (rv.get("veredicto") or v.get("error"), labels(v)))
    ok(rv.get("verificacion") == {"central": "nx-h01", "preliminares": ["nx-c02", "nx-c03"], "corte": "2026-03-10T15:00"}, "la parada trae lo verificado: central, preliminares y corte: %s" % rv.get("verificacion"))
    for eje in ("oficial", "prensa"):
        p = prompt(v, "investigador-" + eje)
        ok("express.py digesto %s --para investigador --eje %s" % (TX, eje) in p and "express.py leer <url> --trabajo " + TX in p and "hallazgos_%s.json" % eje in p
           and "historia-investigador" == next(c["agentType"] for c in v["llamadas"] if c["label"] == "investigador-" + eje),
           "Verificación: el investigador %s recibe su digesto, `express.py leer` y su archivo" % eje)
    pv = prompt(v, "verificador")
    ok(all(x in pv for x in ("hallazgos_oficial.json", "hallazgos_prensa.json", "historia.py hechos %s --check --eje nx --sin-fotos" % TX,
                             "express.py evento %s --check" % TX, "video3d.py datos %s --sumar %s/verificacion_nx.json" % (TX, TX), "NO lo fuerces")),
       "Verificación: el verificador parte de los dos hallazgos, cierra con hechos --check y evento --check y suma con datos --sumar")
    ok(all(VW.prefijo_igual(R[n]["llamadas"], v["llamadas"], 2) for n in ("nx2", "verif-mal")), "los investigadores reciben la misma directiva en todas las corridas (caché)")
    n2 = R["nx2"].get("retorno") or {}
    ok(n2.get("veredicto") == "no_verificado" and "NX2" in " ".join(n2.get("fallas") or []) and labels(R["nx2"]) == ["investigador-oficial", "investigador-prensa", "verificador"],
       "negativo: el hecho central sin el mínimo (NX2) → no_verificado, sin reparar ni guion: %s" % (n2.get("veredicto") or R["nx2"].get("error")))
    nd = R["nadie"].get("retorno") or {}
    ok(nd.get("veredicto") == "no_verificado" and "verificador" not in labels(R["nadie"]), "negativo: si ningún investigador termina, no_verificado sin verificador")
    un = R["uno"]
    ok((un.get("retorno") or {}).get("veredicto") == "elegir_gancho_y_cierre" and "hallazgos_prensa.json" in prompt(un, "verificador") and "hallazgos_oficial.json" not in prompt(un, "verificador"),
       "con un solo investigador, el verificador trabaja con ese y la corrida sigue")
    vm = R["verif-mal"]
    args_r = VW.args_del_error(vm.get("error"))
    ok(labels(vm).count("verificador") == 2 and args_r and args_r.get("reintento") == {"verificador": 1} and "sin_verificar" not in args_r,
       "negativo: un verificador que falla su gate sin ser NX2 se repara una vez y falla con su `reanudar` (reintento del verificador): %s" % (args_r or (vm.get("error") or "")[:200]))
    ok(prompt(v, "guion-express") and "NO escribas ganchos.json ni cierres.json" in prompt(v, "guion-express") and "ganchos.json" in prompt(v, "ganchos-express")
       and "NO toques guion.json" in prompt(v, "ganchos-express") and "NO toques guion.json" in prompt(v, "cierres-express") and "cierres %s --probar" % TX in prompt(v, "cierres-express"),
       "m588: el guion ya no escribe ganchos ni cierres; los dos directores en paralelo no tocan guion.json")
    ok("--para director --modo ganchos " in prompt(v, "ganchos-express") and "--para director --modo cierres " in prompt(v, "cierres-express") and "SOLO express.md" in prompt(v, "cierres-express"),
       "m585/m588: cada director paralelo lee solo express.md y el digesto de su modo")
    ok(len(rv.get("ganchos") or []) == 5 and len(rv.get("cierres") or []) == 5 and rv.get("recomendado"), "la parada trae los 5 ganchos y los 5 cierres de los directores paralelos")
    sg = R["sin-ganchos"].get("retorno") or {}
    ok(sg.get("veredicto") == "elegir_gancho_y_cierre" and sg.get("ganchos") == [] and any("ganchos no salieron" in a for a in sg.get("avisos") or []),
       "negativo: si los ganchos no salen, la corrida no se cae: la parada ofrece g1 y que el usuario dicte el suyo")
    sc = R["sin-cierres"].get("retorno") or {}
    ok(sc.get("veredicto") == "elegir_gancho_y_cierre" and sc.get("cierres") == [] and any("cierres no salieron" in a for a in sc.get("avisos") or []),
       "negativo: si los cierres no salen, la parada ofrece c1 y que el usuario dicte el suyo")
    ok(labels(R["sin-verificar"])[0] == "guion-express", "con sin_verificar (solo plantillas en obra) se salta la Verificación, como antes")
    sv = R["solo-verificar"].get("retorno") or {}
    ok(sv.get("veredicto") == "verificado" and sv.get("a_medida") is True and labels(R["solo-verificar"]) == ["investigador-oficial", "investigador-prensa", "verificador"]
       and sv.get("central") == "nx-h01" and sv.get("corte") == "2026-03-10T15:00" and 'modo: "express"' in (sv.get("sigue") or ""),
       "a medida: solo_verificar corre la Verificación sin plantilla y devuelve `verificado` con lo que sigue: %s · %s" % (sv.get("veredicto") or R["solo-verificar"].get("error"), labels(R["solo-verificar"])))
    ok(VW.prefijo_igual(R["solo-verificar"]["llamadas"], v["llamadas"], 3), "a medida: la Verificación es la MISMA (mismas directivas que con plantilla)")
    ok((R["solo-nx2"].get("retorno") or {}).get("veredicto") == "no_verificado", "a medida, negativo: sin el mínimo (NX2) no hay video tampoco")
    ok("solo_verificar" in (R["solo-y-sin"].get("error") or "") and not R["solo-y-sin"]["llamadas"], "negativo: solo_verificar con sin_verificar falla antes de lanzar un agente")
    ok("args.plantilla" in (R["sin-plantilla"].get("error") or ""), "negativo: sin plantilla y sin solo_verificar, el Workflow sigue pidiendo la plantilla")


def correr(*args):
    r = subprocess.run([sys.executable] + list(args), capture_output=True, text=True, cwd=RAIZ, env=dict(os.environ))
    return r.returncode, r.stdout + r.stderr


def comandos():
    PX.BASE = os.path.join(RAIZ, "sesiones", "_prueba_express_verif")
    shutil.rmtree(PX.BASE, ignore_errors=True)
    try:
        t, v, E = PX.trabajo("sismo")
        os.makedirs(os.path.join(t, "base"))
        json.dump({"cifras": []}, open(os.path.join(t, "base", "datos.json"), "w"))
        json.dump({"slug": "sismo", "fecha": "2026-03-10", "modo": "express"}, open(os.path.join(t, "video3d.json"), "w"))
        rc, out = correr("scripts/historia.py", "hechos", t, "--check", "--eje", "nx", "--sin-fotos")
        ok(rc == 0, "verificador: historia.py hechos --check --eje nx --sin-fotos pasa con el hecho de prueba: %s" % out[-300:])
        rc, out = correr("scripts/express.py", "evento", t, "--check")
        ok(rc == 0 and "NX1–NX6 ok" in out, "verificador: express.py evento --check pasa (NX1–NX6): %s" % out[-300:])
        v2 = copy.deepcopy(v)
        v2["cifras"].append({"id": "nx-c04", "texto": "personas afectadas", "valor": 300, "unidad": "personas", "anio": 2026, "estado": "en_disputa", "fuentes": v["cifras"][0]["fuentes"]})
        PX.guardar(t, v=v2)
        rc, out = correr("scripts/video3d.py", "datos", t, "--sumar", os.path.join(t, "verificacion_nx.json"))
        ids = [c["id"] for c in json.load(open(os.path.join(t, "base", "datos.json"), encoding="utf-8"))["cifras"]]
        ok(rc == 0 and {"nx-c01", "nx-c02", "nx-c03"} <= set(ids), "verificador: datos --sumar suma las cifras verificadas: %s" % ids)
        ok("nx-c04" not in ids and "nx-c04 no entra" in out, "negativo: una cifra en disputa no entra a base/datos.json: %s" % out[-200:])
        v3 = copy.deepcopy(v)
        v3["hechos"][0]["fuentes"] = [v["hechos"][2]["fuentes"][0]]   # el central, con un solo medio y sin fuente oficial
        PX.guardar(t, v=v3)
        rc, out = correr("scripts/express.py", "evento", t, "--check")
        ok(rc == 1 and "NX2" in out, "negativo: el hecho central sin fuente oficial ni dos grupos falla NX2 (el Workflow para con no_verificado): %s" % out[-300:])
    finally:
        shutil.rmtree(PX.BASE, ignore_errors=True)


def main():
    workflow()
    comandos()
    for x in FALLAS:
        print("FALLA", x)
    print("express_verificacion: %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
