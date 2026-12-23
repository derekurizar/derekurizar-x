#!/usr/bin/env python3
"""m614 · el 4:5 se mira igual que el 9:16: storyboard, hojas de escena y portada en los dos formatos (y m582: las hojas
del check de un módulo, a la vez). Sin navegador (el dibujante se sustituye; ≈ 3 s). Con --render, además el check real de
un módulo en paralelo frente al de uno en uno (≈ 40 s).

  storyboard  sin --formato salen los DOS a la vez, cada uno en su carpeta (storyboard/ y storyboard_4x5/), y se limpian las
              cuatro carpetas; las hojas de escena salen SIEMPRE (escenas/ y escenas_4x5/; también con un solo mundo:
              nadie corre aparte `maqueta3d.py escena --hoja`); --sin-escenas no las dibuja;
              --formato 9:16 (o 4:5) rehace solo ese y no toca las hojas del otro (negativo)
  paralelo    en_paralelo corre las órdenes a la vez, imprime la salida de cada una entera y en su orden, y devuelve el
              peor código (negativo: una que falla)
  portada     salida/portada.png y salida/portada_4x5.png; con un formato, solo la suya; si el dibujo falla, falla
  montar      la portada que dibuja `montar` es la de los formatos que monta
  entregar    un trabajo ANTERIOR sin portada_4x5.png entrega igual (aviso); uno preparado desde OFICIO_DESDE sin ella
              no entrega (falla y dice el comando); con ella, la entrega la lleva
  guia        la guía del crítico 3D y los dos workflows dicen dónde está la hoja 4:5 y que se revisa igual
  tanda       maqueta_modulo.tanda: varias hojas a la vez (un proceso por hoja) o, con MAQUETA_MODULO_EN_FILA=1, de una
              en una; el proceso de una hoja que revienta devuelve una falla, no una excepción (negativo)
  limpiar     maqueta_modulo.limpiar borra todo lo que el check escribe (también claro/, maqueta_claro.json y
              maqueta_directo.json) y deja lo que guardó el constructor y la --maqueta

Uso: python3 scripts/pruebas/video3d_formatos.py [--render]   · exit 0 ok · 1 falla
"""
import argparse
import contextlib
import io
import json
import os
import re
import shutil
import sys
import tempfile
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_modulo as MM  # noqa: E402
import video as VD  # noqa: E402
import video3d as V3  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="v3d_formatos_")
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


def trabajo(nombre, maqueta):
    t = os.path.join(TMP, nombre)
    os.makedirs(t)
    V3.escribir(os.path.join(t, "maqueta.json"), maqueta)
    for d in ("storyboard", "escenas", "storyboard_4x5", "escenas_4x5"):
        os.makedirs(os.path.join(t, d))
        open(os.path.join(t, d, "vieja.jpg"), "w").write("x")
    return t


def viejas(t):
    return sorted(d for d in ("storyboard", "escenas", "storyboard_4x5", "escenas_4x5") if os.path.exists(os.path.join(t, d, "vieja.jpg")))


def valor(orden, bandera):
    return orden[orden.index(bandera) + 1]


def prueba_storyboard():
    # m581: el storyboard y las hojas de escena son UNA tanda (una orden `cuadro … --escenas DIR --cache DIR` por formato,
    # a la vez): los mismos snapshots dibujan los dos (scripts/maqueta_cuadros.py)
    tandas = []
    real_par = V3.en_paralelo
    V3.en_paralelo = lambda ordenes, rotulos=None: (tandas.append(([list(o) for o in ordenes], rotulos)), 0)[-1]
    lado = lambda o, k: os.path.basename(valor(o, k)) if k in o else None   # noqa: E731
    try:
        # un mundo, los dos formatos (por defecto)
        t = trabajo("un-mundo", M3.cargar_json(M3.FIXTURE))
        rc, _ = callado(V3.cmd_storyboard, argparse.Namespace(trabajo=t, formato="ambos", sin_escenas=False))
        ords = tandas[0][0] if tandas else []
        ok(rc == 0 and len(tandas) == 1, "storyboard: con un mundo y los dos formatos, UNA tanda (storyboard y hoja de escena juntos, m581): %s" % len(tandas))
        ok([(o[2], valor(o, "--formato"), lado(o, "--salida"), "--hoja" in o, lado(o, "--escenas")) for o in ords] ==
           [("cuadro", "9:16", "storyboard", True, "escenas"), ("cuadro", "4:5", "storyboard_4x5", True, "escenas_4x5")],
           "storyboard: cada formato en su carpeta y la hoja de escena SIEMPRE, también con un solo mundo: %s" % [o[2:] for o in ords])
        ok(all(valor(o, "--cache").endswith(os.path.join("render3d", M3.CARPETA[valor(o, "--formato")], "cuadros")) for o in ords),
           "storyboard: la caché de cuadros de cada formato en render3d/<formato>/cuadros (m581)")
        ok(len(ords) == 2 and [x for x in ords[0] if x not in ("9:16", valor(ords[0], "--salida"), valor(ords[0], "--escenas"), valor(ords[0], "--cache"))]
           == [x for x in ords[1] if x not in ("4:5", valor(ords[1], "--salida"), valor(ords[1], "--escenas"), valor(ords[1], "--cache"))],
           "storyboard: los dos formatos dibujan los MISMOS segundos")
        ok(viejas(t) == [], "storyboard: sin --formato se limpian las cuatro carpetas: quedan %s" % viejas(t))
        # varios mundos: el rótulo de cada formato
        tandas[:] = []
        t = trabajo("tramos", M3.cargar_json(M3.FIXTURE_TRAMOS))
        rc, _ = callado(V3.cmd_storyboard, argparse.Namespace(trabajo=t, formato="ambos", sin_escenas=False))
        ok(rc == 0 and len(tandas) == 1 and [lado(o, "--escenas") for o in tandas[0][0]] == ["escenas", "escenas_4x5"],
           "storyboard: con varios mundos, las hojas de escena en escenas/ y escenas_4x5/")
        ok(tandas and tandas[0][1] and "4:5" in tandas[0][1][1] and "igual que el 9:16" in tandas[0][1][1], "storyboard: la salida de cada formato lleva su rótulo")
        tandas[:] = []
        rc, _ = callado(V3.cmd_storyboard, argparse.Namespace(trabajo=t, formato="ambos", sin_escenas=True))
        ok(rc == 0 and len(tandas) == 1 and not any("--escenas" in o for o in tandas[0][0]), "storyboard --sin-escenas (negativo): no dibuja las hojas de escena")
        # un solo formato: no toca las hojas del otro
        for fmt, nombre, quedan in (("9:16", "solo-9x16", ["escenas_4x5", "storyboard_4x5"]), ("4:5", "solo-4x5", ["escenas", "storyboard"])):
            tandas[:] = []
            t = trabajo(nombre, M3.cargar_json(M3.FIXTURE_TRAMOS if fmt == "9:16" else M3.FIXTURE))
            rc, _ = callado(V3.cmd_storyboard, argparse.Namespace(trabajo=t, formato=fmt, sin_escenas=False))
            ords = tandas[0][0] if tandas else []
            ok(rc == 0 and [(valor(o, "--formato"), lado(o, "--salida"), lado(o, "--escenas")) for o in ords]
               == [(fmt, "storyboard" + V3.SUFIJO_FORMATO[fmt], "escenas" + V3.SUFIJO_FORMATO[fmt])] and viejas(t) == quedan,
               "storyboard --formato %s (negativo): rehace solo ese formato y deja las hojas del otro: %s · quedan %s" % (fmt, [o[2:] for o in ords], viejas(t)))
        # si el dibujo falla, el comando falla
        V3.en_paralelo = lambda ordenes, rotulos=None: (tandas.append(1), 1)[-1]
        tandas[:] = []
        rc, _ = callado(V3.cmd_storyboard, argparse.Namespace(trabajo=trabajo("falla", M3.cargar_json(M3.FIXTURE_TRAMOS)), formato="ambos", sin_escenas=False))
        ok(rc == 1 and len(tandas) == 1, "storyboard (negativo): si el dibujo falla, devuelve 1")
    finally:
        V3.en_paralelo = real_par
    ok(callado(V3.cmd_storyboard, argparse.Namespace(trabajo=os.path.join(TMP, "no-hay"), formato="ambos", sin_escenas=False))[0] == 1,
       "storyboard (negativo): sin maqueta.json falla")
    import subprocess
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "storyboard", "--help"], capture_output=True, text=True)
    ok("{9:16,4:5,16:9,1:1,ambos}" in r.stdout and "storyboard_4x5" in r.stdout, "storyboard --help: los valores de --formato y dónde queda el 4:5")


def prueba_paralelo():
    py = [sys.executable, "-c"]
    t0 = time.time()
    rc, salida = callado(V3.en_paralelo, [py + ["import time; time.sleep(1.2); print('uno a'); print('uno b')"], py + ["import time; time.sleep(1.0); print('dos')"]], ["── A ──", "── B ──"])
    seg = time.time() - t0
    # las órdenes son procesos: su salida entra por el sys.stdout redirigido solo si en_paralelo la reimprime
    ok(rc == 0 and salida.splitlines() == ["── A ──", "uno a", "uno b", "── B ──", "dos"], "paralelo: la salida de cada orden, entera y en su orden: %r" % salida)
    ok(seg < 2.0, "paralelo: dos órdenes de ≈ 1 s a la vez tardan ≈ 1.2 s, no 2.2 (tardó %.1f s)" % seg)
    rc, salida = callado(V3.en_paralelo, [py + ["print('bien')"], py + ["import sys; print('mal'); sys.exit(3)"]])
    ok(rc == 3 and salida.splitlines() == ["bien", "mal"], "paralelo (negativo): si una falla, devuelve su código (3): %s · %r" % (rc, salida))


def prueba_portada():
    real = V3.en_paralelo
    pedidos = []

    def dibuja(ordenes, rotulos=None):
        for o in ordenes:
            pedidos.append((valor(o, "--formato"), os.path.basename(valor(o, "--salida")), "--hoja" in o, valor(o, "--t")))
            pref = {"9:16": "9x16", "4:5": "4x5"}[valor(o, "--formato")]
            os.makedirs(valor(o, "--salida"), exist_ok=True)
            open(os.path.join(valor(o, "--salida"), "%s_t%07.3f.png" % (pref, float(valor(o, "--t")))), "wb").write(b"\x89PNG " + pref.encode())
        return 0
    V3.en_paralelo = dibuja
    try:
        t = os.path.join(TMP, "portada")
        m = M3.cargar_json(M3.FIXTURE)
        m["capa"]["palabras"] = [{"text": "hola", "start": 0.0, "end": 0.4}]
        V3.escribir(os.path.join(t, "maqueta.json"), m)
        rc, salida = callado(V3.portada, t)
        ok(rc == 0 and pedidos == [("9:16", "portada", False, "0.00"), ("4:5", "portada_4x5", False, "0.00")], "portada: los dos formatos, cada uno en su carpeta: %s" % pedidos)
        ok(open(os.path.join(t, "salida", "portada.png"), "rb").read().endswith(b"9x16") and open(os.path.join(t, "salida", "portada_4x5.png"), "rb").read().endswith(b"4x5"),
           "portada: salida/portada.png es la 9:16 y salida/portada_4x5.png la 4:5")
        ok(json.load(open(os.path.join(t, "portada_4x5", "maqueta.json"), encoding="utf-8"))["capa"]["palabras"] == [], "portada: la 4:5 también va sin subtítulos")
        ok("9:16" in salida and "4:5" in salida and "portada_4x5.png" in salida, "portada: dice las dos rutas: %s" % salida)
        # un solo formato
        pedidos[:] = []
        shutil.rmtree(os.path.join(t, "salida"))
        rc, _ = callado(V3.cmd_portada, argparse.Namespace(trabajo=t, formato="4:5"))
        ok(rc == 0 and pedidos == [("4:5", "portada_4x5", False, "0.00")] and os.listdir(os.path.join(t, "salida")) == ["portada_4x5.png"],
           "portada --formato 4:5 (negativo): solo la del 4:5: %s" % pedidos)
        rc, _ = callado(V3.cmd_portada, argparse.Namespace(trabajo=t))   # como la llamaban antes: sin --formato
        ok(rc == 0 and sorted(os.listdir(os.path.join(t, "salida"))) == ["portada.png", "portada_4x5.png"], "portada: sin --formato, las dos")
        V3.en_paralelo = lambda ordenes, rotulos=None: 1
        ok(callado(V3.portada, t)[0] == 1, "portada (negativo): si el dibujo falla, falla")
    finally:
        V3.en_paralelo = real
    src = fuente("scripts/video3d.py")
    ok("portada(trabajo, formatos(a))" in src and '"9:16" in formatos(a) and not a.sin_portada' not in src, "montar: dibuja la portada de los formatos que monta (antes, solo con el 9:16)")


def trabajo_entrega(nombre, fecha):
    t = os.path.join(TMP, nombre)
    os.makedirs(os.path.join(t, "base"))
    os.makedirs(os.path.join(t, "audio"))
    g, st = json.load(open(os.path.join(FIX, "guion.json"), encoding="utf-8")), json.load(open(os.path.join(FIX, "video3d.json"), encoding="utf-8"))
    st = dict(st, fecha=fecha)
    V3.escribir(os.path.join(t, "guion.json"), g)
    V3.escribir(os.path.join(t, "video3d.json"), st)
    shutil.copyfile(os.path.join(FIX, "datos.json"), os.path.join(t, "base", "datos.json"))
    _, _, loc = V3.revisar_guion(g, st, t)
    maqueta, tiempos, _ = V3.construir(t, g, loc, real=False)
    V3.escribir(os.path.join(t, "tiempos.json"), dict(tiempos, real=True))
    V3.escribir(os.path.join(t, "maqueta.json"), maqueta)
    sal = os.path.join(t, "salida")
    os.makedirs(sal)
    VD.ff("-f", "lavfi", "-i", "color=c=black:s=108x192:r=10:d=1", "-an", "-pix_fmt", "yuv420p", os.path.join(sal, "video.mp4"))
    shutil.copyfile(os.path.join(sal, "video.mp4"), os.path.join(sal, "video_4x5.mp4"))
    open(os.path.join(sal, "subtitulos.srt"), "w", encoding="utf-8").write("1\n00:00:00,000 --> 00:00:01,000\nhola\n")
    open(os.path.join(sal, "portada.png"), "wb").write(b"\x89PNG\r\n\x1a\n")
    return t, maqueta


def prueba_entregar():
    entregar = lambda t, dest, **kw: callado(V3.cmd_entregar, argparse.Namespace(trabajo=t, salida=dest, sin_4x5=kw.get("sin_4x5", False)))   # noqa: E731
    viejo, mq = trabajo_entrega("viejo", "2026-11-14")
    ok("oficio" not in mq, "entregar: un trabajo anterior a OFICIO_DESDE no lleva `oficio`")
    d1 = os.path.join(TMP, "entregado-viejo")
    rc, salida = entregar(viejo, d1)
    ok(rc == 0 and "AVISO falta salida/portada_4x5.png" in salida and os.path.exists(os.path.join(d1, "portada.png")) and not os.path.exists(os.path.join(d1, "portada_4x5.png")),
       "entregar: un trabajo viejo sin portada 4:5 debía entregar con un aviso: rc %s · %s" % (rc, salida[-300:]))
    nuevo, mq = trabajo_entrega("nuevo", V3.OFICIO_DESDE)
    ok(mq.get("oficio") == 2, "entregar: un trabajo preparado desde OFICIO_DESDE lleva `oficio` 2 (m819: el de su fecha, no el máximo)")
    d2 = os.path.join(TMP, "entregado-nuevo")
    rc, salida = entregar(nuevo, d2)
    ok(rc == 1 and not os.path.exists(d2) and "FALLA falta salida/portada_4x5.png" in salida and "video3d.py portada" in salida and "--formato 4:5" in salida,
       "entregar (negativo): un trabajo nuevo sin portada 4:5 no entrega y dice el comando: rc %s · %s" % (rc, salida[-300:]))
    rc, salida = entregar(nuevo, d2, sin_4x5=True)
    ok(rc == 1, "entregar: --sin-4x5 no quita la falta si el 4:5 está montado (la portada va con el video que se entrega)")
    os.remove(os.path.join(nuevo, "salida", "video_4x5.mp4"))
    rc, salida = entregar(nuevo, d2, sin_4x5=True)
    ok(rc == 0 and "portada_4x5" not in salida, "entregar --sin-4x5 sin el video 4:5: no pide su portada: rc %s · %s" % (rc, salida[-200:]))
    shutil.copyfile(os.path.join(nuevo, "salida", "video.mp4"), os.path.join(nuevo, "salida", "video_4x5.mp4"))
    open(os.path.join(nuevo, "salida", "portada_4x5.png"), "wb").write(b"\x89PNG 4x5")
    rc, salida = entregar(nuevo, d2)
    ok(rc == 0 and open(os.path.join(d2, "portada_4x5.png"), "rb").read() == b"\x89PNG 4x5" and "AVISO falta" not in salida,
       "entregar: con las dos portadas, la entrega lleva portada_4x5.png: rc %s · %s" % (rc, salida[-200:]))


def prueba_autocontenida():
    """m823: lo que la maqueta nombre en sesiones/ se copia a <entrega>/archivos/ (y, dentro del repo, la ruta se reescribe)."""
    origen = "sesiones/_m823_prueba/geo dato.json"
    abs_o = os.path.join(RAIZ, origen)
    os.makedirs(os.path.dirname(abs_o), exist_ok=True)
    dest = os.path.join(RAIZ, "sesiones", "_m823_prueba", "entrega")
    try:
        open(abs_o, "w", encoding="utf-8").write("{}")
        origen_ok = "sesiones/_m823_prueba/geo.json"
        shutil.copyfile(abs_o, os.path.join(RAIZ, origen_ok))
        m = {"mundos": {"a": {"piezas": [{"limites": origen_ok}, {"x": "sesiones/_fixture_video3d/guion.json"},
                                         {"y": "design/sets3d/capital/zonas.json"}, {"z": "sesiones/no-existe/a.json"}]}}, "t": "sesiones/ es una carpeta"}
        r, copiados = V3.entrega_autocontenida(m, dest)
        nueva = r["mundos"]["a"]["piezas"][0]["limites"]
        ok(copiados == [nueva] and nueva.startswith("sesiones/_m823_prueba/entrega/archivos/") and os.path.isfile(os.path.join(RAIZ, nueva)),
           "entrega autocontenida: el archivo de sesiones/ se copia a archivos/ y la ruta se reescribe: %s" % copiados)
        ok(r["mundos"]["a"]["piezas"][1:] == m["mundos"]["a"]["piezas"][1:] and r["t"] == m["t"],
           "entrega autocontenida (negativo): una maqueta de prueba, un archivo de design/, uno que no existe y un texto no se tocan")
        ok(V3.entrega_autocontenida({"a": [1, "design/x.json"]}, dest) == ({"a": [1, "design/x.json"]}, []), "entrega autocontenida: sin rutas de sesiones/, nada")
    finally:
        shutil.rmtree(os.path.join(RAIZ, "sesiones", "_m823_prueba"), ignore_errors=True)


def prueba_guia():
    guia = fuente("referencias/roles/video-critico/3d.md")
    ok("storyboard_4x5/hoja_4x5.jpg" in guia and "escenas_4x5/" in guia and "igual que" in guia, "guia: el crítico 3D sabe dónde están las hojas 4:5 y que se revisan igual que las 9:16")
    for wf in (".claude/workflows/video3d.js", ".claude/workflows/express.js"):
        js = fuente(wf)
        ok("storyboard_4x5/hoja_4x5.jpg" in js and "escenas_4x5/" in js, "guia: %s le da al crítico la hoja 4:5 del storyboard y las de cada mundo" % wf)
        ok("storyboard ${trabajo} --formato 4:5 (deja" not in js, "guia: %s ya no manda al crítico a dibujar la hoja 4:5 (la deja `storyboard`)" % wf)
        # las hojas de escena las deja `storyboard`: ninguna directiva manda dibujarlas otra vez con maqueta3d.py escena --hoja
        ok(not re.search(r"maqueta3d\.py escena [^`'.;)]*--hoja", js.replace("no corras aparte maqueta3d.py escena --hoja", "").replace("`maqueta3d.py escena --hoja`", "")),
           "guia (negativo): %s todavía manda `maqueta3d.py escena … --hoja` después del storyboard (se dibujaba dos veces)" % wf)
        ok("const STORYBOARD = `python3 scripts/video3d.py storyboard ${trabajo} (" in js and js.count("${STORYBOARD}") >= 1 and "escenas_4x5/<tramo>/hoja_4x5.jpg" in js
           and "storyboard_4x5/hoja_4x5.jpg" in js, "guia: %s dice en la directiva dónde quedan las hojas de 9:16 y de 4:5" % wf)
    for rel in ("referencias/roles/video3d-director/express.md", "referencias/roles/video-critico/3d.md", ".claude/commands/video-3d.md"):
        ok(not re.search(r"maqueta3d\.py escena [^`]*--hoja", fuente(rel).replace("`maqueta3d.py escena --hoja`", "")) and "escenas_4x5/" in fuente(rel),
           "guia: %s ya no manda dibujar las hojas de escena aparte y dice dónde queda el 4:5" % rel)
    flujo = fuente("referencias/flujo-video3d.md")
    ok("portada_4x5.png" in flujo and "escenas_4x5/" in flujo, "guia: flujo-video3d.md documenta la portada 4:5 y las hojas de escena 4:5")


def prueba_tanda(render):
    hechos, real_c, real_a = [], MM.cuadros, MM.cuadros_aparte
    MM.cuadros = lambda *a: (hechos.append(("fila", a[2])), (0, 0.1, {}, ""))[-1]
    MM.cuadros_aparte = lambda *a: (hechos.append(("aparte", a[2])), time.sleep(0.6), (0, 0.6, {}, ""))[-1]
    pedidos = {"uno": ("m.json", [1.0], "d1", "9:16", False), "dos": ("m.json", [1.0], "d2", "4:5", True), "tres": ("m.json", [2.0], "d3", "9:16", True)}
    antes = os.environ.pop("MAQUETA_MODULO_EN_FILA", None)
    try:
        t0 = time.time()
        r = MM.tanda(pedidos)
        seg = time.time() - t0
        ok(sorted(hechos) == [("aparte", "d1"), ("aparte", "d2"), ("aparte", "d3")] and list(r) == ["uno", "dos", "tres"] and seg < 1.5,
           "tanda: tres hojas, cada una en su proceso y a la vez (0.6 s cada una: tardó %.1f s): %s" % (seg, hechos))
        hechos[:] = []
        os.environ["MAQUETA_MODULO_EN_FILA"] = "1"
        r = MM.tanda(pedidos)
        ok(hechos == [("fila", "d1"), ("fila", "d2"), ("fila", "d3")] and list(r) == ["uno", "dos", "tres"], "tanda (negativo): con MAQUETA_MODULO_EN_FILA=1, de una en una y en este proceso: %s" % hechos)
        os.environ.pop("MAQUETA_MODULO_EN_FILA")
        hechos[:] = []
        MM.tanda({"uno": pedidos["uno"]})
        ok(hechos == [("fila", "d1")], "tanda: una sola hoja no abre otro proceso: %s" % hechos)
    finally:
        MM.cuadros, MM.cuadros_aparte = real_c, real_a
        if antes is not None:
            os.environ["MAQUETA_MODULO_EN_FILA"] = antes
    # limpiar: de la carpeta del check se borra TODO lo que el check escribe (también claro/ y las maquetas del seek directo y
    # del estilo claro, que antes se quedaban de un check a otro) y nada de lo que guardó el constructor
    dest = os.path.join(TMP, "limpiar")
    for n in MM.ESCRIBE + ("mi_maqueta.json", "notas"):
        if n.endswith(".json"):
            os.makedirs(dest, exist_ok=True)
            open(os.path.join(dest, n), "w").write("{}")
        else:
            os.makedirs(os.path.join(dest, n))
            open(os.path.join(dest, n, "hoja_9x16.jpg"), "w").write("x")
    ok({"claro", "maqueta_claro.json", "maqueta_directo.json"} <= set(MM.ESCRIBE), "limpiar: ESCRIBE incluye claro/, maqueta_claro.json y maqueta_directo.json")
    MM.limpiar(dest, os.path.join(dest, "maqueta_check.json"))
    ok(sorted(os.listdir(dest)) == ["maqueta_check.json", "mi_maqueta.json", "notas"], "limpiar: debía quedar solo lo del constructor y la --maqueta que se conserva: %s" % sorted(os.listdir(dest)))
    # el proceso de una hoja que revienta (una maqueta que no existe): una falla con texto, no una excepción
    rc, seg, pngs, out = MM.cuadros_aparte(os.path.join(TMP, "no-existe.json"), [1.0], os.path.join(TMP, "hoja"), "9:16", False)
    ok(rc == 1 and "FALLA el proceso de la hoja no devolvió su resultado" in out and list(pngs) == [1.0], "tanda (negativo): un proceso que revienta debía dar rc 1 con su mensaje: %s · %s" % (rc, out[:200]))
    src = fuente("scripts/maqueta_modulo.py")
    ok(src.count("= tanda(") == 2 and 'B["4x5"]' in src and 'A["recorrido"]' in src, "tanda: el check dibuja sus hojas en dos tandas (directo + recorrido; sin, 4:5, otra hora y claro)")
    if not render:
        return
    # con navegador: el check de un módulo real, en paralelo y de uno en uno, da el mismo resultado
    def check(nombre, en_fila):
        if en_fila:
            os.environ["MAQUETA_MODULO_EN_FILA"] = "1"
        else:
            os.environ.pop("MAQUETA_MODULO_EN_FILA", None)
        t0 = time.time()
        rc, R = MM.check("eventos/onda", salida=os.path.join(TMP, nombre))
        os.environ.pop("MAQUETA_MODULO_EN_FILA", None)
        R = json.loads(json.dumps(R).replace(nombre, "X"))
        R.pop("s_por_cuadro", None)
        # el peso trae tiempo de reloj (`ms_dibujo` y lo que termine en _ms): lo del módulo (triángulos, instancias, llamadas) sí se compara
        if isinstance(R.get("peso"), dict):
            R["peso"] = {k: v for k, v in R["peso"].items() if not (k.startswith("ms") or k.endswith("_ms"))}
        R["avisos"] = [a for a in R.get("avisos") or [] if " ms" not in a and "por cuadro" not in a]
        return rc, R, time.time() - t0
    rc_p, R_p, s_p = check("paralelo", False)
    rc_f, R_f, s_f = check("en-fila", True)
    ok(rc_p == rc_f == 0 and R_p == R_f, "tanda (render): el check de eventos/onda en paralelo y de uno en uno debía dar lo mismo:\n%s\n%s" % (R_p, R_f))
    ok(R_p.get("pureza", {}).get("psnr_db") == "inf" and len(R_p.get("hojas") or []) >= 2, "tanda (render): pureza inf y sus hojas: %s" % R_p)
    print("tanda (render): eventos/onda en paralelo %.1f s · de uno en uno %.1f s" % (s_p, s_f))


def main():
    render = "--render" in sys.argv[1:]
    try:
        prueba_storyboard()
        prueba_paralelo()
        prueba_portada()
        prueba_entregar()
        prueba_autocontenida()
        prueba_guia()
        prueba_tanda(render)
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("video3d_formatos: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
