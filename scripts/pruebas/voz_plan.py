#!/usr/bin/env python3
"""Pruebas de m595: qué hacer si el MCP de voz se cae a mitad (sin MCP, sin créditos, sin render; ≈ 5 s).

Sobre una copia de la maqueta de /video-3d en un temporal (guion --check → locucion.json; la voz, siempre falsa).

  plan            `voz TRABAJO --plan` imprime las llamadas lote por lote: los nodos y los créditos de cada lote, dónde se
                  guarda su estado (audio/estado/lote_<k>.json) y el `descargar` de ese lote antes del siguiente; sin
                  --plan, `voz` sigue imprimiendo su JSON de siempre
  pendientes      con la voz completa, `voz --pendientes --plan` dice «nada por generar»; si falta una escena, solo ella
  guarda          negativo: `voz-falsa` sobre un audio/ con voz real (creditos.json) falla y no toca ni un archivo
  previa          `voz-falsa --previa` aparta la voz real en audio.real/ (intacta) y graba la falsa; negativo: una segunda
                  previa con otra voz real ya apartada falla
  restaurar       `voz-falsa --restaurar` devuelve la real a audio/ y deja la falsa en audio.falsa/; negativo: sin nada
                  que restaurar (audio/ ya es la real) falla; sin voz real apartada, deja audio/ vacía para grabarla
  guía            referencias/fragmentos/voz-mcp.md dice qué hacer si el MCP se cae y cita los comandos

Uso: python3 scripts/pruebas/voz_plan.py   · exit 0 ok · 1 falla
"""
import argparse
import contextlib
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video as VD  # noqa: E402

F = []
FIX = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
TMP = tempfile.mkdtemp(prefix="voz_plan_")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def v3(*args):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py")] + list(args), cwd=RAIZ, capture_output=True, text=True)
    return r.returncode, r.stdout, r.stderr


def trabajo(nombre):
    t = os.path.join(TMP, nombre)
    os.makedirs(os.path.join(t, "base"))
    os.makedirs(os.path.join(t, "audio"))
    shutil.copyfile(os.path.join(FIX, "guion.json"), os.path.join(t, "guion.json"))
    shutil.copyfile(os.path.join(FIX, "video3d.json"), os.path.join(t, "video3d.json"))
    shutil.copyfile(os.path.join(FIX, "datos.json"), os.path.join(t, "base", "datos.json"))
    rc, out, err = v3("guion", t, "--check")
    if rc or not os.path.exists(os.path.join(t, "locucion.json")):
        raise RuntimeError("la maqueta de /video-3d no pasa guion --check: %s" % (out + err)[-400:])
    return t


def huella(carpeta):
    h = hashlib.sha1()
    for f in sorted(os.listdir(carpeta)):
        p = os.path.join(carpeta, f)
        if os.path.isfile(p):
            h.update(f.encode() + open(p, "rb").read())
    return h.hexdigest()


def plan(t, lote=None, **kw):
    """`voz --plan` en proceso (para probar varios lotes cambiando LOTE_VOZ). → (rc, salida)."""
    viejo = VD.LOTE_VOZ
    if lote:
        VD.LOTE_VOZ = lote
    try:
        buf, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(err):
            rc = VD.cmd_voz(argparse.Namespace(**dict(dict(trabajo=t, plan=True, pendientes=False, sueltas=False, solo=None), **kw)))
        return rc, buf.getvalue()
    finally:
        VD.LOTE_VOZ = viejo


def main():
    t = trabajo("plan")
    rel = os.path.relpath(t, RAIZ)
    loc = json.load(open(os.path.join(t, "locucion.json"), encoding="utf-8"))

    # ── plan
    rc, out, err = v3("voz", t)
    j = json.loads(out)
    ok(rc == 0 and set(j) == {"voz", "model_parameters", "caracteres", "nodos", "lotes"}, "sin --plan, `voz` imprime su JSON de siempre: %s" % sorted(j))
    n_nodos = len(j["nodos"])
    rc, out, err = v3("voz", t, "--plan")
    ok(rc == 0 and out.startswith("plan de voz · %s · %d nodo(s)" % (rel, n_nodos)) and "≈ %d créditos" % j["caracteres"] in out,
       "voz --plan abre con el trabajo, los nodos y los créditos:\n%s" % out[:300])
    ok(j["voz"]["voice_id"] in out and "generations_count: 1" in out and "nunca se relanza un nodo" in out, "el plan trae la voz, generations_count: 1 y la regla de no relanzar")
    ok("python3 scripts/video3d.py descargar %s --estado %s/audio/estado/lote_1.json" % (rel, rel) in out, "cada lote termina con su `descargar` (y el script del flujo es video3d.py):\n%s" % out)
    ok("voz-falsa %s --previa" % rel in out and "voz %s --pendientes --plan" % rel in out, "el plan dice qué hacer si el MCP se cae")
    rc, out = plan(t, lote=1)
    lotes = [l for l in out.splitlines() if l.startswith("lote ")]
    ok(rc == 0 and len(lotes) == n_nodos and all("lote %d de %d" % (k, n_nodos) in l for k, l in enumerate(lotes, 1)), "con lotes de 1 nodo, un bloque por nodo: %s" % lotes)
    ok(all("%s/audio/estado/lote_%d.json" % (rel, k) in out for k in range(1, n_nodos + 1)), "cada lote guarda su estado en su archivo (lote_<k>.json)")
    ok(out.count("descargar %s --estado" % rel) == n_nodos, "y cada lote se descarga antes de empezar el siguiente: %d de %d" % (out.count("descargar %s --estado" % rel), n_nodos))

    # ── pendientes: con la voz (falsa) completa no queda nada; si falta una escena, solo su nodo
    rc, out, err = v3("voz-falsa", t)
    ok(rc == 0 and os.path.exists(os.path.join(t, "audio", "voz_1.mp3")), "voz-falsa graba en un trabajo sin voz: rc %d %s" % (rc, (out + err)[-200:]))
    rc, out = plan(t, pendientes=True)
    ok(rc == 0 and "nada por generar" in out, "con la voz completa, voz --pendientes --plan dice «nada por generar»:\n%s" % out)
    ultima = loc["escenas"][-1]["n"]
    os.remove(os.path.join(t, "audio", "palabras_%d.json" % ultima))
    rc, out = plan(t, pendientes=True)
    ok(rc == 0 and "plan de voz" in out and "lote 1 de 1" in out and "--pendientes" in out.splitlines()[1], "si falta una escena, el plan trae solo lo pendiente:\n%s" % out[:400])
    rc, out, err = v3("voz-falsa", t)   # vuelve a quedar completa

    # ── guarda: la voz falsa no pisa una voz real ya pagada
    audio = os.path.join(t, "audio")
    json.dump({"total": 732, "generaciones": {"g1": 732}}, open(os.path.join(audio, "creditos.json"), "w"))
    antes = huella(audio)
    rc, out, err = v3("voz-falsa", t)
    ok(rc == 1 and "voz real ya pagada (732 créditos)" in out + err and "--previa" in out + err, "negativo: voz-falsa sobre una voz real falla y dice cómo hacer la previa: rc %d · %s" % (rc, (out + err)[-300:]))
    ok(huella(audio) == antes and not os.path.exists(os.path.join(t, "audio.real")), "y no tocó ni un archivo de audio/")

    # ── previa
    rc, out, err = v3("voz-falsa", t, "--previa")
    real = os.path.join(t, "audio.real")
    ok(rc == 0 and os.path.isdir(real) and huella(real) == antes, "--previa aparta la voz real en audio.real/, intacta: rc %d · %s" % (rc, (out + err)[-300:]))
    ok(os.path.exists(os.path.join(audio, "voz_1.mp3")) and not os.path.exists(os.path.join(audio, "creditos.json")), "y deja en audio/ una voz falsa (sin creditos.json: no se puede entregar)")
    ok("voz real apartada" in out and "732 créditos" in out and "--restaurar" in out, "--previa dice dónde quedó la real y cómo volver:\n%s" % out)
    json.dump({"total": 90}, open(os.path.join(audio, "creditos.json"), "w"))   # otra voz real aparece en audio/ con una ya apartada
    rc, out, err = v3("voz-falsa", t, "--previa")
    ok(rc == 1 and "ya hay una voz real apartada" in out + err and huella(real) == antes, "negativo: una segunda previa con otra voz real ya apartada falla y no pisa audio.real/")
    os.remove(os.path.join(audio, "creditos.json"))
    rc, out, err = v3("voz-falsa", t, "--previa", "--restaurar")
    ok(rc == 2, "negativo: --previa y --restaurar juntas son uso incorrecto (2): rc %d" % rc)

    # ── restaurar
    rc, out, err = v3("voz-falsa", t, "--restaurar")
    ok(rc == 0 and huella(audio) == antes and not os.path.exists(real) and os.path.exists(os.path.join(t, "audio.falsa", "voz_1.mp3")),
       "--restaurar devuelve la real a audio/ (intacta) y deja la falsa en audio.falsa/: rc %d · %s" % (rc, (out + err)[-300:]))
    rc, out, err = v3("voz-falsa", t, "--restaurar")
    ok(rc == 1 and "no hay nada que restaurar" in out + err and huella(audio) == antes, "negativo: restaurar dos veces falla y no toca la voz real: rc %d" % rc)
    t2 = trabajo("previa-sin-real")
    v3("voz-falsa", t2)
    rc, out, err = v3("voz-falsa", t2, "--restaurar")
    ok(rc == 0 and os.path.isdir(os.path.join(t2, "audio")) and not os.listdir(os.path.join(t2, "audio")) and os.path.exists(os.path.join(t2, "audio.falsa", "voz_1.mp3")),
       "sin voz real apartada, --restaurar guarda la previa en audio.falsa/ y deja audio/ vacía para la voz real: rc %d · %s" % (rc, (out + err)[-200:]))

    # ── guía
    g = open(os.path.join(RAIZ, "referencias", "fragmentos", "voz-mcp.md"), encoding="utf-8").read()
    ok("## Si el MCP se cae a mitad" in g, "voz-mcp.md tiene la sección «Si el MCP se cae a mitad»")
    seccion = g[g.index("## Si el MCP se cae a mitad"):g.index("## Grafías para la voz")]
    for trozo in ("listo_para_voz", "Nunca relances un nodo", "--pendientes --plan", "voz-falsa <TRABAJO> --previa", "voz-falsa <TRABAJO> --restaurar", "audio.real/"):
        ok(trozo in seccion.replace("\n  ", " "), "la sección dice «%s»" % trozo)
    ok("**`voz <TRABAJO> --plan`**" in g and "lote_<k>.json" in g, "voz-mcp.md presenta `voz --plan` y el estado por lote")

    shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("voz_plan: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
