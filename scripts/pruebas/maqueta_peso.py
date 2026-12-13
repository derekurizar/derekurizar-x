#!/usr/bin/env python3
"""El peso de verdad de un módulo y de un mundo (2026-12-12), sin navegador (≈ 1 s); con --render, con él (≈ 15 s):

  avisos      maqueta_modulo.avisos_peso: con la medida de la página manda el dibujo (nada bajo 25 ms, «pesado» sobre 25,
              «lento» sobre 60) y el reloj de las hojas no pide aligerar (negativo: con 2 ms de dibujo y 4 s de reloj dice
              que es la máquina); sin la medida, los topes de reloj de siempre (m830: 0.6 s y 3 s)
  lectura     maqueta3d.RE_INFO saca el JSON de MAQ_INFO de la salida de HyperFrames; motor.js mide solo con `_prueba.medir`
  guía        la guía del constructor ya no trae un tope de triángulos y nombra `ms_dibujo`
  --render    `maqueta3d.py medir` sobre el fixture de tráfico: triángulos, instancias y llamadas > 0 y un dibujo de menos
              de 60 ms; `maqueta_modulo.py check` deja `peso` en su retorno y en check.json
"""
import json
import os
import re
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_modulo as MM  # noqa: E402

FALLAS = []


def ok(cond, msg):
    if not cond:
        FALLAS.append(msg)
        print("FALLA", msg)


def leer(rel):
    with open(os.path.join(RAIZ, rel), encoding="utf-8") as fh:
        return fh.read()


def main():
    P = {"ms_dibujo": 2.0, "triangulos": 7626141, "instancias": 31725, "llamadas": 47}
    ok(MM.avisos_peso(P, 0.4) == [], "avisos: 2 ms de dibujo y 0.4 s de reloj no avisan: %s" % MM.avisos_peso(P, 0.4))
    ok(MM.avisos_peso(P, 0.9) == [], "avisos: con la medida del dibujo, 0.9 s de reloj (sobre el tope de 0.6) ya no pide aligerar")
    a = MM.avisos_peso(P, 4.0)
    ok(len(a) == 1 and "es la máquina" in a[0] and "No aligeres" in a[0], "avisos (negativo): 4 s de reloj con 2 ms de dibujo es la máquina: %s" % a)
    a = MM.avisos_peso(dict(P, ms_dibujo=31.0), 0.4)
    ok(len(a) == 1 and a[0].startswith("pesado al dibujar") and "llamadas de dibujo" in a[0], "avisos: sobre %s ms, pesado: %s" % (MM.MS_DIBUJO_AVISO, a))
    a = MM.avisos_peso(dict(P, ms_dibujo=75.0), 0.4)
    ok(len(a) == 1 and a[0].startswith("lento al dibujar"), "avisos: sobre %s ms, lento: %s" % (MM.MS_DIBUJO_LENTO, a))
    a = MM.avisos_peso(None, 0.9, "la página no devolvió su medida")
    ok(len(a) == 2 and "sin la medida del dibujo" in a[0] and "pasa el tope del constructor" in a[1], "avisos: sin la medida rigen los topes de reloj (m830): %s" % a)
    a = MM.avisos_peso(None, 3.5)
    ok(len(a) == 1 and a[0].startswith("lento:"), "avisos: sin la medida y sobre 3 s, lento: %s" % a)
    ok(MM.MS_DIBUJO_AVISO < MM.MS_DIBUJO_LENTO and "_medir" in MM.ESCRIBE, "los umbrales en orden y `_medir` entre lo que el check limpia")

    sal = "ruido\n[Browser:ERROR] MAQ_INFO {\"ms_dibujo\":7.1,\"ms_max\":10.9,\"triangulos\":7626141,\"instancias\":31725,\"llamadas\":47}\nSnapshot failed"
    mm = M3.RE_INFO.search(sal)
    ok(mm and json.loads(mm.group(1))["instancias"] == 31725, "lectura: RE_INFO saca el JSON de MAQ_INFO")
    motor = leer("video/maqueta/motor.js")
    ok("if (M._prueba.medir)" in motor and motor.index("if (M._prueba.medir)") > motor.index("if (M._prueba) {") and "MAQ_INFO" in motor,
       "motor.js: la medida va dentro de `_prueba` (un video no la trae)")
    guia = leer("referencias/roles/maqueta-constructor.md")
    ok("60 mil triángulos" not in guia and "ms_dibujo" in guia and "no hay tope de triángulos" in guia, "guía del constructor: sin tope de triángulos y con `ms_dibujo`")

    if "--render" in sys.argv:
        with tempfile.TemporaryDirectory(prefix="peso_", dir=os.path.join(RAIZ, "sesiones")) as tmp:
            p = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta3d.py"), "medir", os.path.join(RAIZ, "video", "maqueta", "fixture", "trafico.json"),
                                "--salida", tmp, "--json"], capture_output=True, text=True)
            try:
                r = json.loads(p.stdout.strip().splitlines()[-1])[0]
            except (ValueError, IndexError):
                r = {}
            ok(p.returncode == 0 and r.get("triangulos", 0) > 1000 and r.get("instancias", 0) > 0 and r.get("llamadas", 0) > 0 and 0 < r.get("ms_dibujo", 0) < MM.MS_DIBUJO_LENTO,
               "render: medir sobre el tráfico debía dar triángulos, instancias, llamadas y un dibujo de menos de %s ms: %s · %s" % (MM.MS_DIBUJO_LENTO, r, (p.stdout + p.stderr)[-300:]))
            rc, R = MM.check("eventos/resaltar", salida=os.path.join(tmp, "resaltar"))
            cj = json.load(open(os.path.join(tmp, "resaltar", "check.json"), encoding="utf-8")) if os.path.isfile(os.path.join(tmp, "resaltar", "check.json")) else {}
            ok(rc == 0 and isinstance(R.get("peso"), dict) and R["peso"].get("triangulos", 0) > 0 and isinstance(cj.get("peso"), dict) and "s_por_cuadro" in cj,
               "render: el check deja `peso` en su retorno y en check.json: rc %s · %s · %s" % (rc, R.get("peso"), sorted(cj)))
    print("maqueta_peso: %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
