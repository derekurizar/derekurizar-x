#!/usr/bin/env python3
"""Pruebas de m615: la regla 3C14 «oficio» del crítico 3D y lo que recibe para contestarla (sin render, < 5 s).

  efectos          `video3d.py efectos TRABAJO`: cada efecto con su segundo y qué lo dispara; los que suenan son, uno por
                   uno, los de maqueta3d.efectos_de (lo que `montar` mezcla); un evento sin `sfx` sale en «SIN sonido»;
                   el evento del cuadro cero mudo es un AVISO; negativo: sin maqueta.json, exit 1
  hoja-4x5         `storyboard --formato 4:5` escribe en storyboard_4x5/ y no borra las hojas 9:16 ni las de cada mundo;
                   el 9:16 sigue limpiando las suyas (con el dibujante sustituido: no se renderiza nada)
  guía             referencias/roles/video-critico/3d.md define 3C14 con sus seis preguntas y sus dos comandos; el modo
                   express también la aplica; la guía del flujo la explica

Uso: python3 scripts/pruebas/video3d_oficio.py   · exit 0 ok · 1 falla
"""
import argparse
import contextlib
import copy
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import video3d as V3  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="oficio3d_")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def leer(rel):
    with open(os.path.join(RAIZ, rel), encoding="utf-8") as fh:
        return fh.read()


def trabajo(nombre, maqueta=None):
    t = os.path.join(TMP, nombre)
    os.makedirs(t)
    if maqueta is not None:
        with open(os.path.join(t, "maqueta.json"), "w", encoding="utf-8") as fh:
            json.dump(maqueta, fh, ensure_ascii=False)
    return t


def efectos(t):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "efectos", t], capture_output=True, text=True, cwd=RAIZ)
    return r.returncode, r.stdout + r.stderr


def main():
    # ── efectos: una maqueta con tramos fabricada (dos tramos, capa con cifra y cierre)
    m = {"duracion_s": 40.0, "capa": {"titulares": [{"t": 0.0, "texto": "Dos sismos"}], "cifras": [{"t": 12.0, "valor": "7.1", "rotulo": "de magnitud", "sfx": "tic"}],
                                      "seguir": {"t": 20.0}, "cierre": {"t": 35.0, "frase": "La frase final.", "sfx": "cierre"}},
         "tramos": [{"id": "casas-1", "eventos": [{"t": 0.0, "dur": 3, "tipo": "sacudir", "pieza": "casas", "sfx": "grave"}, {"t": 6.0, "dur": 2, "tipo": "resaltar", "pieza": "casas"}],
                     "marcas": [{"t": 4.0, "texto": "Tiquisate", "sfx": "pin"}], "anotaciones": [{"t": 8.0, "tipo": "pulso"}]},
                    {"id": "pais-2", "eventos": [{"t": 22.0, "dur": 4, "tipo": "onda", "sfx": "pulso"}], "marcas": []}]}
    t = trabajo("con-tramos", m)
    rc, out = efectos(t)
    ok(rc == 0 and "5 efecto(s)" in out, "efectos: cuenta los cinco que suenan: rc %d · %s" % (rc, out[:200]))
    det = V3.sonido_de(m)
    ok(sorted([x["t"], x["sfx"]] for x in det if x["sfx"]) == M3.efectos_de(m), "los que suenan en `efectos` son los de maqueta3d.efectos_de (lo que monta `montar`): %s ≠ %s"
       % (sorted([x["t"], x["sfx"]] for x in det if x["sfx"]), M3.efectos_de(m)))
    ok("0.00 s  grave" in out and "evento sacudir · casas [casas-1]" in out and "cifra 7.1 de magnitud" in out, "cada efecto dice su segundo, su id y qué lo dispara:\n%s" % out)
    ok("eventos SIN sonido (3C14: ¿alguno debería sonar?): 1" in out and "evento resaltar · casas [casas-1]" in out, "el evento sin sfx sale en la lista de los que no suenan:\n%s" % out)
    ok("gancho: el evento del cuadro cero suena (grave)" in out, "dice que el evento del cuadro cero suena")
    ok("silencio de efectos más largo: 13.0 s (del segundo 22.0 al 35.0)" in out, "mide el silencio de efectos más largo:\n%s" % out)
    # un solo mundo (sin tramos) y con el gancho mudo
    m1 = {"duracion_s": 20.0, "capa": {}, "eventos": [{"t": 0.0, "dur": 2, "tipo": "ruptura", "pieza": "falla"}, {"t": 9.0, "dur": 1, "tipo": "onda", "sfx": "pulso"}], "marcas": []}
    rc, out = efectos(trabajo("un-mundo", m1))
    ok(rc == 0 and "AVISO  el evento del cuadro cero NO suena (ruptura · falla)" in out and "1 efecto(s)" in out, "negativo: el gancho mudo es un AVISO (un mundo solo):\n%s" % out)
    ok(sorted([x["t"], x["sfx"]] for x in V3.sonido_de(m1) if x["sfx"]) == M3.efectos_de(m1), "también en un mundo solo coincide con maqueta3d.efectos_de")
    rc, out = efectos(trabajo("sin-maqueta"))
    ok(rc == 1 and "falta maqueta.json" in out, "negativo: sin maqueta.json, exit 1 y lo dice: rc %d · %s" % (rc, out[:160]))
    # las maquetas de prueba del motor (reales, con sus sfx): la lista coincide con la del motor
    for ruta in [M3.FIXTURE, M3.FIXTURE_TRAMOS]:
        mm = json.load(open(ruta, encoding="utf-8"))
        ok(sorted([x["t"], x["sfx"]] for x in V3.sonido_de(mm) if x["sfx"]) == M3.efectos_de(mm), "%s: sonido_de ≠ efectos_de" % os.path.relpath(ruta, RAIZ))

    # ── hoja-4x5: no borra lo de 9:16 (el dibujante se sustituye: aquí no se renderiza)
    t = trabajo("hojas", copy.deepcopy(m1))
    for d in ("storyboard", "escenas", "storyboard_4x5"):
        os.makedirs(os.path.join(t, d))
        open(os.path.join(t, d, "vieja.jpg"), "w").write("x")
    vistos = []
    original, original_par = V3.cuadros, V3.en_paralelo
    # m581: el storyboard ya no llama a `cuadros` por formato, arma una orden por formato y las corre en paralelo
    V3.cuadros = lambda ruta, tiempos, salida, formato="9:16", hoja=True: (vistos.append((os.path.basename(salida), formato)), os.makedirs(salida, exist_ok=True), 0)[-1]

    def _par(ordenes, rotulos=None):
        for o in ordenes:
            sal = o[o.index("--salida") + 1]
            vistos.append((os.path.basename(sal), o[o.index("--formato") + 1]))
            os.makedirs(sal, exist_ok=True)
        return 0
    V3.en_paralelo = _par   # aquí no se renderiza nada
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            rc = V3.cmd_storyboard(argparse.Namespace(trabajo=t, formato="4:5", sin_escenas=False))
        ok(rc == 0 and vistos == [("storyboard_4x5", "4:5")], "storyboard --formato 4:5 dibuja en storyboard_4x5/: %s" % vistos)
        ok(os.path.exists(os.path.join(t, "storyboard", "vieja.jpg")) and os.path.exists(os.path.join(t, "escenas", "vieja.jpg")),
           "la hoja 4:5 no borra las hojas 9:16 ni las de cada mundo (antes las reemplazaba)")
        ok(not os.path.exists(os.path.join(t, "storyboard_4x5", "vieja.jpg")), "y sí limpia su propia carpeta antes de escribir")
        vistos[:] = []
        with contextlib.redirect_stdout(io.StringIO()):
            rc = V3.cmd_storyboard(argparse.Namespace(trabajo=t, formato="9:16", sin_escenas=True))
        ok(rc == 0 and vistos == [("storyboard", "9:16")] and not os.path.exists(os.path.join(t, "storyboard", "vieja.jpg")) and not os.path.exists(os.path.join(t, "escenas", "vieja.jpg")),
           "el storyboard 9:16 sigue limpiando sus hojas viejas: %s" % vistos)
    finally:
        V3.cuadros, V3.en_paralelo = original, original_par

    # ── guía: la regla existe, con sus preguntas y sus comandos
    guia = leer("referencias/roles/video-critico/3d.md")
    ok("- **3C14 Oficio**" in guia, "la guía del crítico 3D define 3C14 «oficio»")
    for pregunta in ("¿El evento suena?", "¿Se lee cada texto sobre su fondo?", "¿Algún rótulo queda a medio apagar?", "¿La cámara fluye o frena a mitad de un movimiento?",
                     "¿Hay media pantalla vacía?", "¿El 4:5 se ve bien?"):
        ok(pregunta in guia, "3C14 pregunta «%s»" % pregunta)
    ok("scripts/video3d.py efectos <TRABAJO>" in guia and "storyboard <TRABAJO> --formato 4:5 --sin-escenas" in guia and "storyboard_4x5/hoja_4x5.jpg" in guia.replace("\n     ", " "),
       "3C14 dice con qué comando se contesta cada pregunta")
    ok("**Gravedad:**" in guia and "3C14 también aplica" in guia, "3C14 dice qué bloquea, y el modo express también la aplica")
    ok("`3C1`–`3C14`" in guia or "`3C1`–`3C15`" in guia, "las reglas de las faltas llegan a 3C14 (o a 3C15, el segundo golpe de la voz: m922)")
    flujo = leer("referencias/flujo-video3d.md")
    ok("**3C14 «oficio»**" in flujo and "video3d.py efectos <TRABAJO>" in flujo, "la guía del flujo explica 3C14 y el subcomando efectos")

    shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("video3d_oficio: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
