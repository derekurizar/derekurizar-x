#!/usr/bin/env python3
"""m593 · Pruebas de la huella de los módulos de una maqueta 3D (scripts/maqueta_huella.py). Sin render, ≈ 10 s.

En una carpeta de prueba `sesiones/_piloto_huella_<pid>/` (se borra al final; nunca toca `videos3d/` ni una sesión real):
  1. Los tipos: la huella del fixture `trafico` trae todo lo que `maqueta3d.modulos_de` copia al proyecto salvo los
     objetos que `actor`/`flujo` no piden (su `usa` es el catálogo entero), y el núcleo (motor.js, capa.js).
  2. `guardar` + `avisos`: recién guardada, ningún aviso (positivo); con un hash que no casa, AVISO con esa ruta y su tipo;
     con un archivo que ya no existe, «ya no existe» (negativos). Sin registro, ninguno (lo entregado antes del 2026-12-01).
  3. `video3d.huella_modulos` (lo que corre `guion --check` al pasar): sin voz rehace la huella; con voz (audio/voz_1_r.mp3)
     NO pisa el hash guardado (el cambio sigue avisando) y solo suma un tipo nuevo.
  4. El registro de la entrega: un TRABAJO sin modulos.json usa el de su entrega (video3d.json → ruta).
  5. `producir` (con un ejecutor de mentira) avisa con la huella cambiada y calla sin ella; `video3d.py render` (sin
     grabar: su subprocess se sustituye) avisa, y no repite lo que `producir` ya dijo (HUELLA_DICHA).
  6. Los entregados de hoy no tienen huella: `maqueta_huella.py check videos3d/<uno>` dice «sin huella» y sale 0.

Uso: python3 scripts/pruebas/maqueta_huella.py   · exit 0 ok · 1 falla
"""
import argparse
import contextlib
import glob
import io
import json
import os
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_huella as HU  # noqa: E402

FALLAS = []
FIXTURE = os.path.join(M3.MOTOR, "fixture", "trafico.json")


def ok(cond, msg):
    if not cond:
        FALLAS.append(msg)
    return cond


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def trabajo(base, nombre):
    t = os.path.join(base, nombre)
    os.makedirs(os.path.join(t, "audio"))
    shutil.copyfile(FIXTURE, os.path.join(t, "maqueta.json"))
    json.dump({"tipo": "video3d", "slug": nombre}, open(os.path.join(t, "video3d.json"), "w"))
    return t


def tipos():
    V = M3.vocabulario()
    m = leer(FIXTURE)
    mios = set(HU.tipos_resueltos(m))
    por_modulo = {f["modulo"]: t for t, f in V.items() if f.get("modulo")}
    copia = {por_modulo[x] for x in M3.modulos_de(M3.resolver(m, "9:16", [])) if not x.startswith("kits/")}   # los kits no son tipos: van con el que los pide
    sobran_objetos = {t for t in copia - mios if V[t]["clase"] == "objeto"}
    ok(copia - mios == sobran_objetos, "huella: faltan tipos que entran al proyecto: %s" % sorted(copia - mios - sobran_objetos))
    ok({"flujo", "frenar", "carro", "ambiente"} <= mios, "huella de trafico: faltan flujo/frenar/carro/ambiente: %s" % sorted(mios))
    ok("tostadora" not in mios, "huella (negativo): un objeto que nadie pide (tostadora) no entra por el `usa` de actor/flujo")
    h = HU.huella(m)
    ok(set(h["nucleo"]) == {"video/maqueta/motor.js", "video/maqueta/capa.js"} and all(h["nucleo"].values()), "huella: el núcleo %s" % h["nucleo"])
    ok(all(any(r.endswith(".js") for r in a) and any(r.endswith(".json") for r in a) for a in h["tipos"].values()),
       "huella: cada tipo con su .js y su ficha")
    ok("scripts/maqueta_tipos/flujo.py" in h["tipos"]["flujo"], "huella: las reglas .py del tipo entran")


def guardar_y_avisar(base):
    t = trabajo(base, "t1")
    ok(HU.avisos(t) == [], "sin registro no avisa")
    HU.guardar(t, "antes_de_la_voz")
    reg = leer(os.path.join(t, HU.ARCHIVO))
    ok(reg["momento"] == "antes_de_la_voz" and reg["tipos"], "guardar: %s" % reg.get("momento"))
    ok(HU.avisos(t) == [], "recién guardada no avisa: %s" % HU.avisos(t))
    reg["tipos"]["frenar"]["video/maqueta/eventos/frenar.js"] = "0" * 40
    reg["nucleo"]["video/maqueta/motor.js"] = "1" * 40
    reg["tipos"]["inventado"] = {"video/maqueta/eventos/inventado.js": "2" * 40}
    json.dump(reg, open(os.path.join(t, HU.ARCHIVO), "w"))
    av = HU.avisos(t)
    ok(len(av) == 1 and "video/maqueta/eventos/frenar.js (frenar): cambió" in av[0] and "motor.js (núcleo): cambió" in av[0]
       and "inventado.js (inventado): ya no existe" in av[0] and "maqueta_huella.py guardar" in av[0], "avisos: %s" % av)
    return t


def con_voz(base):
    import video3d as V3
    t = trabajo(base, "t2")
    V3.huella_modulos(t)
    reg = leer(os.path.join(t, HU.ARCHIVO))
    ok(reg["momento"] == "antes_de_la_voz", "huella_modulos sin voz: momento %s" % reg["momento"])
    reg["tipos"]["frenar"]["video/maqueta/eventos/frenar.js"] = "0" * 40   # un módulo que «cambió» después de la voz
    quitado = reg["tipos"].pop("pintar")
    json.dump(reg, open(os.path.join(t, HU.ARCHIVO), "w"))
    open(os.path.join(t, "audio", "voz_1_r.mp3"), "wb").write(b"voz")
    V3.huella_modulos(t)
    reg2 = leer(os.path.join(t, HU.ARCHIVO))
    ok(reg2["tipos"]["frenar"]["video/maqueta/eventos/frenar.js"] == "0" * 40, "con voz, guion --check no puede pisar la huella guardada")
    ok(quitado and reg2["tipos"].get("pintar") == quitado and reg2.get("sumados") == ["pintar"], "con voz, un tipo nuevo se suma: %s" % reg2.get("sumados"))
    ok(any("frenar.js" in x for x in HU.avisos(t)), "con voz, el cambio sigue avisando")


def entrega(base):
    t = trabajo(base, "t3")
    ent = os.path.join(base, "entrega-t3")
    os.makedirs(ent)
    h = HU.huella(leer(os.path.join(t, "maqueta.json")), "entrega")
    h["tipos"]["carro"]["video/maqueta/objetos/carro.js"] = "3" * 40
    HU.escribir(os.path.join(ent, HU.ARCHIVO), h)
    json.dump({"tipo": "video3d", "slug": "t3", "ruta": os.path.relpath(ent, RAIZ)}, open(os.path.join(t, "video3d.json"), "w"))
    av = HU.avisos(t)
    ok(len(av) == 1 and "carro.js (carro): cambió" in av[0] and "(entrega," in av[0], "sin modulos.json, el TRABAJO usa el de su entrega: %s" % av)


def producir_y_render(t_cambiado, base):
    import producir as P
    dichos = []
    os.environ.pop("HUELLA_DICHA", None)
    P.correr(t_cambiado, P.argumentos([t_cambiado, "--pasos"]), ejecutar=lambda c: 0, decir=dichos.append)
    ok(not any("AVISO m593" in d for d in dichos), "producir --pasos no corre nada: no avisa")
    dichos = []
    P.correr(t_cambiado, P.argumentos([t_cambiado]), ejecutar=lambda c: 0, decir=dichos.append)
    ok(any("AVISO m593" in d and "frenar.js" in d for d in dichos), "producir avisa con la huella cambiada: %s" % dichos[:3])
    ok(os.environ.get("HUELLA_DICHA") == "1", "producir deja HUELLA_DICHA para render y entregar")
    limpio = trabajo(base, "t4")
    dichos = []
    P.correr(limpio, P.argumentos([limpio]), ejecutar=lambda c: 0, decir=dichos.append)
    ok(not any("AVISO m593" in d for d in dichos), "producir (negativo): sin huella no avisa")
    import video3d as V3
    json.dump({"real": True, "total_s": 10}, open(os.path.join(t_cambiado, "tiempos.json"), "w"))
    real = V3.subprocess
    V3.subprocess = argparse.Namespace(call=lambda *a, **k: 0)
    try:
        for dicha, espera in ((None, True), ("1", False)):
            if dicha:
                os.environ["HUELLA_DICHA"] = dicha
            else:
                os.environ.pop("HUELLA_DICHA", None)
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                rc = V3.cmd_render(argparse.Namespace(trabajo=t_cambiado, formato="9:16", estimado=False))
            ok(rc == 0 and ("AVISO m593" in out.getvalue()) == espera, "render (HUELLA_DICHA=%s): %s" % (dicha, out.getvalue()[:200]))
    finally:
        V3.subprocess = real
        os.environ.pop("HUELLA_DICHA", None)


def entregados():
    for d in sorted(glob.glob(os.path.join(RAIZ, "videos3d", "*")))[-2:]:
        if os.path.exists(os.path.join(d, HU.ARCHIVO)):
            continue
        p = subprocess.run([sys.executable, "scripts/maqueta_huella.py", "check", d], cwd=RAIZ, capture_output=True, text=True)
        ok(p.returncode == 0 and "sin huella" in p.stdout, "un entregado sin huella no avisa: %s" % p.stdout)


def main():
    base = os.path.join(RAIZ, "sesiones", "_piloto_huella_%d" % os.getpid())
    os.makedirs(base)
    try:
        tipos()
        t1 = guardar_y_avisar(base)
        con_voz(base)
        entrega(base)
        producir_y_render(t1, base)
        entregados()
    finally:
        shutil.rmtree(base, ignore_errors=True)
    for f in FALLAS:
        print("FALLA", f)
    print("[maqueta_huella] %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
