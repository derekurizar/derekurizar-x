#!/usr/bin/env python3
"""El render de /video-3d sin tiempo ni disco de más (m577, m579, m582), sin navegador ni créditos (≈ 5 s):

  cuadros     m577: los cuadros de un mp4 se cuentan por paquetes (ffprobe -count_packets): el mismo número que decodificando
              (-count_frames); un archivo que no existe → -1; ni maqueta3d.py ni maqueta_tramos.py decodifican para contar
  union       m579: `encadenar` une tres tramos (corte y fundido) con el preset PRESET_UNION (ultrafast) a crf 8 y da los
              cuadros que tocan; el fundido se come su duración
  enlace      m579: `maqueta3d.enlazar` deja la placa como enlace duro (el mismo archivo, sin copiarla), reemplaza lo que
              hubiera y, si el sistema no deja enlazar, copia (negativo: os.link que falla)
  intermedios m579: podar_intermedios.intermedios_3d lista render3d/<formato>/proyecto solo si el render terminó (su
              video.mp4 está al lado) y nunca un enlace simbólico; `tamano` cuenta una vez un archivo con dos nombres;
              video3d.podar_render borra proyecto/ y deja video.mp4 y render.log; `entregar` lo hace en una entrega de
              verdad y NO con --salida ni con --conservar-intermedios
  binario     m582: versiones.hf_directo toma el binario de la caché de npx solo si es ESA versión y se puede ejecutar
              (negativos: otra versión, sin binario, HF_POR_NPX=1); orden_hf solo cambia el prefijo `HF`; `HF` sigue
              siendo el comando de npx y la versión sale de un solo sitio
  test.sh     m582: paso() cronometra, tiempos_resumen lista los más lentos y la última línea sigue siendo
              «[test] N pruebas · M fallos»; un FALLO dice el código real de su comando (antes, siempre «exit 0»)

Uso: python3 scripts/pruebas/maqueta_render_rapido.py   · exit 0 ok · 1 falla
"""
import argparse
import contextlib
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_tramos as TR  # noqa: E402
import podar_intermedios as PI  # noqa: E402
import versiones as VS  # noqa: E402
import video as VD  # noqa: E402
import video3d as V3  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="render_rapido_")
FIX = os.path.join(RAIZ, "sesiones", "_fixture_video3d")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def fuente(rel):
    with open(os.path.join(RAIZ, rel), encoding="utf-8") as fh:
        return fh.read()


def callado(fn, *args):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        r = fn(*args)
    return r, buf.getvalue()


def clip(nombre, color, dur, fps=10):
    ruta = os.path.join(TMP, nombre)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=%s:s=108x192:r=%d:d=%s" % (color, fps, dur), "-an", "-pix_fmt", "yuv420p",
                    "-c:v", "libx264", "-g", "5", ruta], check=True)
    return ruta


def escribir(ruta, texto="x"):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as fh:
        fh.write(texto)


def prueba_cuadros():
    a = clip("a.mp4", "red", 2.5)
    por_cuadros = int(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", a],
                                     capture_output=True, text=True).stdout.strip().split(",")[0])
    ok(TR._cuadros(a) == por_cuadros == 25, "cuadros: por paquetes salen %d y decodificando %d (se esperaban 25)" % (TR._cuadros(a), por_cuadros))
    ok(TR._cuadros(os.path.join(TMP, "no-existe.mp4")) == -1, "cuadros: un mp4 que no existe debía dar -1")
    for rel in ("scripts/maqueta3d.py", "scripts/maqueta_tramos.py"):
        ok(not re.search(r'"-count_frames"|nb_read_frames"', fuente(rel)), "cuadros: %s todavía cuenta decodificando (-count_frames)" % rel)
    ok('"-count_packets"' in fuente("scripts/maqueta3d.py") and "codec_name,pix_fmt,width,height,nb_read_packets" in fuente("scripts/maqueta3d.py"),
       "cuadros: el render debe pedir codec, pix_fmt, ancho y alto junto con nb_read_packets")


def prueba_union():
    fps = 10
    # tres tramos: 2 s · (fundido 0.6) 3 s · (corte) 2 s → cada uno trae medio fundido de más donde se cruza
    infos = [{"dur": 2.3, "transicion": None, "fundido": 0.0}, {"dur": 3.3, "transicion": "fundido", "fundido": 0.6}, {"dur": 2.0, "transicion": "corte", "fundido": 0.0}]
    partes = [(clip("t%d.mp4" % i, c, x["dur"], fps), x) for i, (c, x) in enumerate(zip(("red", "green", "blue"), infos))]
    vistos, real = [], TR.subprocess.run

    def espia(cmd, **k):
        vistos.append(list(cmd))
        return real(cmd, **k)
    TR.subprocess.run = espia
    try:
        placa = os.path.join(TMP, "placa.mp4")
        rc, err = TR.encadenar(partes, fps, placa)
    finally:
        TR.subprocess.run = real
    ok(rc == 0, "union: encadenar falló (%s): %s" % (rc, err))
    orden = next((c for c in vistos if c and c[0] == "ffmpeg"), [])
    ok(TR.PRESET_UNION == "ultrafast" and orden[orden.index("-preset") + 1] == "ultrafast" if "-preset" in orden else False,
       "union: la placa se une con el preset %s y debía ser ultrafast" % (orden[orden.index("-preset") + 1] if "-preset" in orden else "—"))
    ok("-crf" in orden and orden[orden.index("-crf") + 1] == "8" and orden[orden.index("-g") + 1] == "10", "union: la placa sigue a crf 8 y con una clave cada 10 cuadros")
    ok(abs(TR._cuadros(placa) - 70) <= 1, "union: 2.3 + 3.3 − 0.6 + 2.0 = 7.0 s a 10 fps son 70 cuadros y salen %d" % TR._cuadros(placa))
    ok('"-preset", "medium"' not in fuente("scripts/maqueta_tramos.py"), "union: maqueta_tramos.py todavía une con el preset medium (negativo)")


def prueba_enlace():
    origen = os.path.join(TMP, "enlace", "placa.mp4")
    escribir(origen, "placa" * 100)
    d1 = os.path.join(TMP, "enlace", "assets", "placa.mp4")
    os.makedirs(os.path.dirname(d1))
    ok(M3.enlazar(origen, d1) == "enlace" and os.path.samefile(origen, d1) and os.stat(origen).st_nlink == 2, "enlace: debía quedar como enlace duro al mismo archivo")
    escribir(origen + ".nueva", "otra placa")
    ok(M3.enlazar(origen + ".nueva", d1) == "enlace" and os.path.samefile(origen + ".nueva", d1) and open(origen).read().startswith("placa"),
       "enlace: debía reemplazar el destino sin tocar el archivo que tenía enlazado")
    real = os.link

    def sin_enlaces(*a, **k):
        raise OSError(18, "Cross-device link")
    os.link = sin_enlaces
    try:
        d2 = os.path.join(TMP, "enlace", "assets", "copia.mp4")
        como = M3.enlazar(origen, d2)
    finally:
        os.link = real
    ok(como == "copia" and not os.path.samefile(origen, d2) and open(d2).read() == open(origen).read(),
       "enlace (negativo): si el sistema no deja enlazar, debía copiar (dio «%s»)" % como)
    ok("enlazar(placa, " in fuente("scripts/maqueta3d.py") and "shutil.copyfile(placa, " not in fuente("scripts/maqueta3d.py"),
       "enlace: el render todavía copia la placa a capa/assets")


def trabajo_3d(nombre, **st):
    """Un TRABAJO de /video-3d listo para `entregar` (como scripts/pruebas/ola1_video3d.py), con un render3d fabricado."""
    t = os.path.join(TMP, "sesiones", nombre)
    os.makedirs(os.path.join(t, "base"))
    os.makedirs(os.path.join(t, "audio"))
    g, estado = json.load(open(os.path.join(FIX, "guion.json"), encoding="utf-8")), json.load(open(os.path.join(FIX, "video3d.json"), encoding="utf-8"))
    estado = dict(estado, slug=nombre, **st)
    estado.pop("fixture", None)
    V3.escribir(os.path.join(t, "guion.json"), g)
    V3.escribir(os.path.join(t, "video3d.json"), estado)
    shutil.copyfile(os.path.join(FIX, "datos.json"), os.path.join(t, "base", "datos.json"))
    _, _, loc = V3.revisar_guion(g, estado, t)
    maqueta, tiempos, _ = V3.construir(t, g, loc, real=False)
    V3.escribir(os.path.join(t, "tiempos.json"), dict(tiempos, real=True))
    V3.escribir(os.path.join(t, "maqueta.json"), maqueta)
    V3.escribir(os.path.join(t, "audio", "creditos.json"), {"total": 100})
    sal = os.path.join(t, "salida")
    os.makedirs(sal)
    VD.ff("-f", "lavfi", "-i", "color=c=black:s=108x192:r=10:d=1", "-an", "-pix_fmt", "yuv420p", os.path.join(sal, "video.mp4"))
    shutil.copyfile(os.path.join(sal, "video.mp4"), os.path.join(sal, "video_4x5.mp4"))
    escribir(os.path.join(sal, "subtitulos.srt"), "1\n00:00:00,000 --> 00:00:01,000\nhola\n")
    for p in ("portada.png", "portada_4x5.png"):
        open(os.path.join(sal, p), "wb").write(b"\x89PNG\r\n\x1a\n")
    for f in ("9x16", "4x5"):
        base = os.path.join(t, "render3d", f)
        escribir(os.path.join(base, "video.mp4"), "mudo")
        escribir(os.path.join(base, "render.log"), "log")
        escribir(os.path.join(base, "proyecto", "placa.mp4"), "p" * 5000)
        os.makedirs(os.path.join(base, "proyecto", "capa", "assets"))
        os.link(os.path.join(base, "proyecto", "placa.mp4"), os.path.join(base, "proyecto", "capa", "assets", "placa.mp4"))
        escribir(os.path.join(base, "proyecto", "tramo-01-a", "video.mp4"), "t" * 3000)
    escribir(os.path.join(t, "render3d", "efectos.json"), "[]")
    return t


def queda(t):
    return sorted(os.path.relpath(os.path.join(b, n), os.path.join(t, "render3d")) for b, _, ns in os.walk(os.path.join(t, "render3d")) for n in ns)


QUEDA_PODADO = ["4x5/render.log", "4x5/video.mp4", "9x16/render.log", "9x16/video.mp4", "efectos.json"]


def prueba_intermedios():
    t = trabajo_3d("intermedios")
    lista = [os.path.relpath(p, t) for p in PI.intermedios_3d(t)]
    ok(lista == ["render3d/4x5/proyecto", "render3d/9x16/proyecto"], "intermedios: debía listar los dos proyecto/: %s" % lista)
    ok([os.path.relpath(p, t) for p in PI.intermedios(t)] == lista, "intermedios: podar_intermedios.intermedios (make podar-intermedios) debe incluirlos: %s"
       % [os.path.relpath(p, t) for p in PI.intermedios(t)])
    ok(PI.tamano(os.path.join(t, "render3d", "9x16", "proyecto")) == 8000, "intermedios: la placa enlazada dos veces cuenta una (5000 + 3000 = 8000) y dio %d"
       % PI.tamano(os.path.join(t, "render3d", "9x16", "proyecto")))
    # negativos: un render sin terminar (sin video.mp4) y un proyecto/ que es un enlace simbólico no se tocan
    os.remove(os.path.join(t, "render3d", "4x5", "video.mp4"))
    fuera = os.path.join(TMP, "fuera")
    escribir(os.path.join(fuera, "no-tocar.txt"))
    os.makedirs(os.path.join(t, "render3d", "950x1040"))
    escribir(os.path.join(t, "render3d", "950x1040", "video.mp4"))
    os.symlink(fuera, os.path.join(t, "render3d", "950x1040", "proyecto"))
    lista = [os.path.relpath(p, t) for p in PI.intermedios_3d(t)]
    ok(lista == ["render3d/9x16/proyecto"], "intermedios (negativo): sin video.mp4 o con un enlace simbólico no se lista: %s" % lista)
    libres, salida = callado(V3.podar_render, t)
    ok(libres == 8000 and "borrados" in salida and not os.path.exists(os.path.join(t, "render3d", "9x16", "proyecto")),
       "intermedios: podar_render debía borrar 9x16/proyecto (8000 bytes): %s · %s" % (libres, salida))
    ok(os.path.exists(os.path.join(t, "render3d", "4x5", "proyecto", "placa.mp4")) and os.path.exists(os.path.join(fuera, "no-tocar.txt"))
       and os.path.exists(os.path.join(t, "render3d", "9x16", "video.mp4")) and os.path.exists(os.path.join(t, "render3d", "9x16", "render.log")),
       "intermedios: podar_render tocó un render sin terminar, siguió un enlace o borró video.mp4 / render.log")
    ok(callado(V3.podar_render, t)[0] == 0, "intermedios: la segunda pasada no tiene nada que borrar")
    ok(callado(V3.podar_render, os.path.join(TMP, "sesiones", "no-existe"))[0] == 0, "intermedios: un trabajo sin render3d no falla")

    # entregar: con --salida (una prueba) no borra; con --conservar-intermedios tampoco; una entrega de verdad, sí
    raiz_real, reg_real = V3.RAIZ, V3.REGISTRO
    V3.RAIZ = TMP   # la entrega de verdad va a <RAIZ>/videos3d/: aquí, a la carpeta temporal
    try:
        t1 = trabajo_3d("con-salida")
        rc, salida = callado(V3.cmd_entregar, argparse.Namespace(trabajo=t1, salida=os.path.join(TMP, "prueba-salida"), sin_4x5=False))
        ok(rc == 0 and os.path.exists(os.path.join(t1, "render3d", "9x16", "proyecto", "placa.mp4")) and "intermedios" not in salida,
           "entregar --salida (negativo): es una prueba y no debía borrar proyecto/: rc %s · %s" % (rc, salida[-300:]))
        t2 = trabajo_3d("conservar")
        rc, salida = callado(V3.cmd_entregar, argparse.Namespace(trabajo=t2, salida=None, sin_4x5=False, conservar_intermedios=True))
        ok(rc == 0 and os.path.exists(os.path.join(t2, "render3d", "4x5", "proyecto", "placa.mp4")),
           "entregar --conservar-intermedios (negativo) no debía borrar proyecto/: rc %s · %s" % (rc, salida[-300:]))
        t3 = trabajo_3d("de-verdad")
        rc, salida = callado(V3.cmd_entregar, argparse.Namespace(trabajo=t3, salida=None, sin_4x5=False))
        ok(rc == 0 and queda(t3) == QUEDA_PODADO and "intermedios del render borrados" in salida,
           "entregar: una entrega de verdad debía borrar los dos proyecto/ y dejar video.mp4, render.log y efectos.json: rc %s · queda %s · %s"
           % (rc, queda(t3), salida[-300:]))
        destino = os.path.join(TMP, "videos3d")
        ok(os.path.isdir(destino) and any(d.endswith("-de-verdad") and os.path.exists(os.path.join(destino, d, "video.mp4")) for d in os.listdir(destino)),
           "entregar: la entrega de verdad debía quedar en <raíz>/videos3d/<fecha>-de-verdad")
    finally:
        V3.RAIZ, V3.REGISTRO = raiz_real, reg_real


def prueba_binario():
    v = VS.HF_VERSION
    ok(VS.HF == ["npx", "--yes", "hyperframes@" + v] and M3.HF == VS.HF, "binario: `HF` sigue siendo el comando de npx con la versión de versiones.py")
    cache = os.path.join(TMP, "npm")
    base = os.path.join(cache, "_npx", hashlib.sha512(("hyperframes@" + v).encode()).hexdigest()[:16], "node_modules")
    binario = os.path.join(base, ".bin", "hyperframes")
    escribir(os.path.join(base, "hyperframes", "package.json"), json.dumps({"name": "hyperframes", "version": v}, indent=2))
    escribir(binario, "#!/bin/sh\necho falso\n")
    os.chmod(binario, 0o755)

    def directo(**env):
        r = subprocess.run([sys.executable, "-c", "import sys, json; sys.path.insert(0, %r); import versiones as V; print(json.dumps([V.hf_directo(), "
                            "V.orden_hf(V.HF + ['snapshot', '--at', '1']), V.orden_hf(['ffmpeg', '-v', 'error'])]))" % os.path.join(RAIZ, "scripts")],
                           capture_output=True, text=True, env=dict({k: x for k, x in os.environ.items() if k != "HF_POR_NPX"}, npm_config_cache=cache, **env))
        return json.loads(r.stdout)
    d, orden, otro = directo()
    ok(d == [binario] and orden == [binario, "snapshot", "--at", "1"] and otro == ["ffmpeg", "-v", "error"],
       "binario: con la versión en la caché de npx debía usar su binario y solo cambiar el prefijo HF: %s · %s · %s" % (d, orden, otro))
    d, orden, _ = directo(HF_POR_NPX="1")
    ok(d is None and orden == VS.HF + ["snapshot", "--at", "1"], "binario (negativo): con HF_POR_NPX=1 debía quedar npx: %s" % orden)
    escribir(os.path.join(base, "hyperframes", "package.json"), json.dumps({"name": "hyperframes", "version": "0.0.1"}, indent=2))
    d, orden, _ = directo()
    ok(d is None and orden[:3] == VS.HF, "binario (negativo): otra versión en esa carpeta → npx como siempre: %s" % orden)
    escribir(os.path.join(base, "hyperframes", "package.json"), json.dumps({"name": "hyperframes", "version": v}, indent=2))
    os.remove(binario)
    d, orden, _ = directo()
    ok(d is None and orden[:3] == VS.HF, "binario (negativo): sin el binario → npx como siempre: %s" % orden)
    src = fuente("scripts/maqueta3d.py")
    ok(src.count("cmd = versiones.orden_hf(cmd)") == 2, "binario: correr y correr_vigilado deben pasar su comando por versiones.orden_hf")
    ok(not re.search(r"hyperframes@\d", src + fuente("scripts/maqueta_tramos.py")), "binario: la versión de HyperFrames va solo en scripts/versiones.py")


def prueba_test_sh():
    sh = fuente("scripts/test.sh")
    ok(sh.rstrip().endswith('echo "[test] $N pruebas · $FALLOS fallos"\n[[ $FALLOS -eq 0 ]] || exit 1\nexit 0') and "tiempos_resumen\necho\necho \"[test]" in sh,
       "test.sh: el resumen de tiempos va antes de la línea final, que no cambia")
    mini = os.path.join(TMP, "mini.sh")
    escribir(mini, """#!/bin/bash
set -u
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT; N=0; FALLOS=0
eval "$(sed -n '/^# m582: cada paso() se cronometra/,/^# negativo "nombre"/p' "$1" | sed '$d')"
paso "corto" true
paso "maqueta 3D: el lento" sleep 2
paso "falla a propósito" bash -c 'echo el detalle; exit 3'
for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16; do paso "relleno $i" true; done
tiempos_resumen
echo
echo "[test] $N pruebas · $FALLOS fallos"
""")
    r = subprocess.run(["bash", mini, os.path.join(RAIZ, "scripts", "test.sh")], capture_output=True, text=True)
    lineas = r.stdout.splitlines()
    ok(lineas and lineas[-1] == "[test] 19 pruebas · 1 fallos", "test.sh: la última línea debía ser «[test] 19 pruebas · 1 fallos»: %s" % lineas[-1:])
    ok("OK     corto" in lineas and "FALLO  falla a propósito (exit 3)" in lineas and "       el detalle" in lineas,
       "test.sh: un FALLO dice el código con que salió su comando (antes, siempre «exit 0») y enseña su salida: %s" % [l for l in lineas if "FALLO" in l])
    cab = next((l for l in lineas if l.startswith("[tiempos] ")), "")
    ok("19 pasos cronometrados" in cab and "en 1 pasos" in cab and "los 15 más lentos" in cab, "test.sh: falta el resumen de tiempos (con lo de 3D aparte): %s" % cab)
    lentos = lineas[lineas.index(cab) + 1:lineas.index(cab) + 16] if cab else []
    ok(len(lentos) == 15 and "maqueta 3D: el lento" in lentos[0] and re.match(r"\s+[12]\.\d s  ", lentos[0]) and all(re.match(r"\s+\d+\.\d s  ", l) for l in lentos),
       "test.sh: debía listar 15 pasos con el de 2 s primero: %s" % lentos[:3])


def main():
    try:
        prueba_cuadros()
        prueba_union()
        prueba_enlace()
        prueba_intermedios()
        prueba_binario()
        prueba_test_sh()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("maqueta_render_rapido: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
