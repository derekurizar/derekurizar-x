#!/usr/bin/env python3
"""El render y los cuadros de la maqueta 3D sin esperas de más (m578, m580, m581), sin navegador ni Blender (≈ 20 s):

  paralelo    m578 · maqueta_paralelo: DEFECTO (2) sin nada y con basura, 1 con 0 o 1, $MAQUETA_PARALELO, tope MAXIMO; en_lote en fila se
              detiene en la primera falla y a la vez corre de verdad junto (y una falla cancela lo que no empezó); `hueco`
              no deja más de N; el turno de HyperFrames: libre se toma, con un dueño vivo espera (negativo: con límite,
              None), con un dueño muerto se retira, y se suelta; el lote apaga el candado en los hijos y lo devuelve
  render      `maqueta3d.py render --paralelo 2` (con un grabador de mentira) graba los 3 tramos de los dos formatos y
              deja los mismos archivos que en fila; con --paralelo 1 el orden es el de siempre; sin nada, 2 a la vez
  placa       m580 · la placa de un tramo de Blender se adelanta (un Blender de mentira): ya está en la caché cuando le toca a
              su tramo, que va al final; con MAQUETA_PLACA_ANTES=0, no (negativo). (El «tramo que es su placa» se probó y
              se descartó: en dos pasadas el pase del tramo también dibuja los titulares; referencias/flujo-video3d.md)
  cuadros     m581 · storyboard + hojas de escenas (cuadro --escenas --cache) con un snapshot de mentira: un snapshot por
              tramo y uno de la capa por hoja (antes ≈ 3 por tramo); con la caché, la vuelta siguiente no abre ninguno de
              tramo; con una marca de un tramo retocada, solo ese; los nombres de siempre; un mundo solo, UN snapshot

Uso: python3 scripts/pruebas/maqueta_paralelo.py   · exit 0 ok · 1 falla
"""
import argparse
import contextlib
import copy
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_cache as CA  # noqa: E402
import maqueta_paralelo as PAR  # noqa: E402
import maqueta_tramos as TR  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="paralelo_", dir=os.path.join(RAIZ, "sesiones") if os.path.isdir(os.path.join(RAIZ, "sesiones")) else None)
LADOS = {"9:16": "108x192", "4:5": "108x136"}


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def callado(fn, *args, **kw):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        r = fn(*args, **kw)
    return r, buf.getvalue()


@contextlib.contextmanager
def entorno(**kw):
    viejo = {k: os.environ.get(k) for k in kw}
    for k, v in kw.items():
        os.environ.pop(k, None) if v is None else os.environ.__setitem__(k, v)
    try:
        yield
    finally:
        for k, v in viejo.items():
            os.environ.pop(k, None) if v is None else os.environ.__setitem__(k, v)


def clip_mp4(ruta, cuadros, f="9:16", fps=30):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=gray:s=%s:r=%d" % (LADOS.get(f, "108x192"), fps), "-frames:v", str(cuadros), "-an",
                    "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-video_track_timescale", "90000", ruta], check=True)
    return ruta


def guardar(m, nombre):
    ruta = os.path.join(TMP, nombre, "maqueta.json")
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as fh:
        json.dump(m, fh, ensure_ascii=False)
    return ruta


class Grabador:
    """En lugar de maqueta3d.renderizar (un tramo o la capa): escribe el proyecto y deja un mp4 de mentira; apunta qué y
    cuándo, y cuántos a la vez. `antes(m, f)` corre al empezar cada uno (para mirar la caché en ese momento)."""

    def __init__(self, espera=0.0, antes=None):
        self.vistos, self.real, self.espera, self.antes = [], M3.renderizar, espera, antes
        self.vivos = self.max_vivos = 0
        self.cerrojo = threading.Lock()

    def __call__(self, m, f, proy, final, registro, placa=None, crf=M3.CRF_FINAL, cache=None, anota_final=True):
        if TR.es_tramos(m):
            return self.real(m, f, proy, final, registro, placa, crf=crf, cache=cache, anota_final=anota_final)
        que = "capa" if placa else "tramo %d" % (m["_tramo"]["n"] + 1) if m.get("_tramo") else "mundo"
        with self.cerrojo:
            self.vivos += 1
            self.max_vivos = max(self.max_vivos, self.vivos)
            self.vistos.append({"f": f, "que": que, "dato": self.antes(m, f, cache) if self.antes else None})
        try:
            R = M3.escribir_proyecto(m, f, proy, placa_externa=bool(placa))
            time.sleep(self.espera)
            clip_mp4(final, M3.cuadros_hf(R["dur"], R["fps"]), f)
        finally:
            with self.cerrojo:
                self.vivos -= 1
        return 0

    def lista(self, f=None):
        return [v["que"] for v in self.vistos if f is None or v["f"] == f]


@contextlib.contextmanager
def grabando(**kw):
    g = Grabador(**kw)
    M3.renderizar = g
    try:
        yield g
    finally:
        M3.renderizar = g.real


@contextlib.contextmanager
def blender_falso(espera=0.0):
    """maqueta3d.placa_blender de mentira: PNG grises (sin Blender). → la lista de llamadas (total de cuadros)."""
    llamadas, real = [], M3.placa_blender

    def falso(ruta, formato, destino, registro, cuadros=None, total=0):
        llamadas.append((formato, total, time.time()))
        time.sleep(espera)
        os.makedirs(destino, exist_ok=True)
        n = len(cuadros) if cuadros else total
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=gray:s=%s:r=30" % LADOS.get(formato, "108x192"), "-frames:v", str(n),
                        os.path.join(destino, "c_%05d.png")], check=True)
        return 0, espera, n
    M3.placa_blender = falso
    try:
        yield llamadas
    finally:
        M3.placa_blender = real


def render(ruta, carpeta, f="9:16", paralelo=None):
    return callado(M3.cmd_render, argparse.Namespace(maqueta=ruta, dir=carpeta, formato=f, borrador=True, pieza=False, lienzo=None, cmd="render", paralelo=paralelo))


def estilo_blender():
    return next((k for k, e in M3.catalogo_estilos().items() if e.get("motor") == "blender"), None)


def con_blender(m, n=1, sin_marcas=False):
    """El fixture de tramos con el mundo del tramo n en un estilo de Blender (y, si se pide, sin marcas ni anotaciones)."""
    m = copy.deepcopy(m)
    m["mundos"][m["tramos"][n]["mundo"]]["estilo"] = estilo_blender()
    if sin_marcas:
        m["tramos"][n]["marcas"], m["tramos"][n]["anotaciones"] = [], []
    return m


# ---------------------------------------------------------------- m578
def prueba_paralelo():
    with entorno(MAQUETA_PARALELO=None):
        ok(PAR.DEFECTO == 2 and PAR.cuantos() == 2 and PAR.cuantos("basura") == 2 and PAR.cuantos("") == 2,
           "paralelo: sin nada (y con basura) debía ser DEFECTO = 2 (usuario, 2026-12-12)")
        ok(PAR.cuantos(0) == 1 and PAR.cuantos(1) == 1 and PAR.cuantos("1") == 1, "paralelo: con 0 o 1 debía ser 1, en fila")
    with entorno(MAQUETA_PARALELO="1"):
        ok(PAR.cuantos() == 1, "paralelo: $MAQUETA_PARALELO=1 debía dejarlo en fila")
    with entorno(MAQUETA_PARALELO="3"):
        ok(PAR.cuantos() == 3 and PAR.cuantos(2) == 2, "paralelo: $MAQUETA_PARALELO=3 debía dar 3 y --paralelo 2 mandar sobre él")
    ok(PAR.cuantos(99) == PAR.MAXIMO, "paralelo: el tope es MAXIMO (%d)" % PAR.MAXIMO)
    hechos = []
    r = PAR.en_lote(lambda x: hechos.append(x) or (1 if x == 2 else 0), [1, 2, 3], 1)
    ok(r == [0, 1, None] and hechos == [1, 2], "paralelo (negativo): en fila, la primera falla detiene lo que sigue: %s %s" % (r, hechos))
    t0 = time.time()
    r = PAR.en_lote(lambda x: time.sleep(0.4) or 0, [1, 2, 3], 3)
    ok(r == [0, 0, 0] and time.time() - t0 < 1.0, "paralelo: tres de 0.4 s a la vez debían tardar < 1 s (%.2f)" % (time.time() - t0))
    vivos, tope, c = [0], [0], threading.Lock()

    def uno(_):
        with PAR.hueco():
            with c:
                vivos[0] += 1
                tope[0] = max(tope[0], vivos[0])
            time.sleep(0.15)
            with c:
                vivos[0] -= 1
        return 0
    lock = os.path.join(TMP, "locks", "render.lock")
    with entorno(HYPERFRAMES_CACHE_DIR=os.path.join(TMP), HYPERFRAMES_RENDER_LOCK=None):
        ok(PAR.ruta_candado() == lock, "turno: el candado es el de HyperFrames ($HYPERFRAMES_CACHE_DIR/locks/render.lock): %s" % PAR.ruta_candado())
        with PAR.lote(2, "prueba"):
            dueno = json.load(open(lock))
            ok(os.environ.get("HYPERFRAMES_RENDER_LOCK") == "off" and dueno.get("pid") == os.getpid() and dueno.get("command") == "render",
               "turno: el lote debía tomar el candado de HyperFrames ({pid, command: render}) y apagarlo en los hijos: %s" % dueno)
            PAR.en_lote(uno, list(range(6)), 6)
        ok(tope[0] == 2, "paralelo: con --paralelo 2, `hueco` no debía dejar más de 2 a la vez (hubo %d)" % tope[0])
        ok("HYPERFRAMES_RENDER_LOCK" not in os.environ and not os.path.exists(lock) and not PAR.activo(),
           "turno: al terminar el lote, el candado se suelta y el entorno vuelve a como estaba")
        tope[0] = 0
        with PAR.lote(1, "prueba"):
            ok(not os.path.exists(lock) and "HYPERFRAMES_RENDER_LOCK" not in os.environ, "turno: con 1 (en fila) no se toca el candado: cada render toma el suyo como siempre")
        # un dueño vivo: se espera (con límite → None); uno muerto: se retira
        vivo = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(30)"])
        try:
            with open(lock, "w") as fh:
                json.dump({"pid": vivo.pid, "command": "render", "startedAt": 1, "project": "otra"}, fh)
            r, dicho = callado(PAR.tomar_turno, "prueba", limite=1.2, espera=0.2)
            ok(r is None and "esperando el render de otra sesión" in dicho and json.load(open(lock))["pid"] == vivo.pid,
               "turno (negativo): con el candado de un render vivo debía esperar y no quitárselo: %s · %s" % (r, dicho))
        finally:
            vivo.kill()
            vivo.wait()
        r, _ = callado(PAR.tomar_turno, "prueba", limite=3, espera=0.1)
        ok(r and json.load(open(lock))["pid"] == os.getpid(), "turno: el candado de un proceso muerto se retira y se toma")
        PAR.soltar_turno(r)
        ok(not os.path.exists(lock), "turno: soltar_turno borra el candado propio")


def prueba_render():
    m = M3.cargar_json(M3.FIXTURE_TRAMOS)
    with entorno(HYPERFRAMES_CACHE_DIR=TMP, MAQUETA_PARALELO=None):
        ruta = guardar(m, "fila")
        with grabando() as g:
            rc, dicho = render(ruta, os.path.join(TMP, "fila", "render3d"), "ambos", paralelo=1)
        ok(rc == 0 and g.lista("9:16") == ["tramo 1", "tramo 2", "tramo 3", "capa"] and g.lista("4:5") == ["tramo 1", "tramo 2", "tramo 3", "capa"]
           and g.max_vivos == 1 and "paralelo (m578)" not in dicho, "render: con --paralelo 1, en fila y en el orden de siempre: %s · a la vez %d" % (g.lista(), g.max_vivos))
        ruta = guardar(m, "defecto")
        with grabando(espera=0.3) as g:
            rc, dicho = render(ruta, os.path.join(TMP, "defecto", "render3d"), "ambos")
        ok(rc == 0 and g.max_vivos >= 2 and "hasta 2 renders" in dicho, "render: sin --paralelo debían ir 2 a la vez (el defecto): a la vez %d · %s" % (g.max_vivos, dicho[-200:]))
        ruta = guardar(m, "par")
        with grabando(espera=0.3) as g:
            rc, dicho = render(ruta, os.path.join(TMP, "par", "render3d"), "ambos", paralelo=2)
        ok(rc == 0 and sorted(g.lista("9:16")) == ["capa", "tramo 1", "tramo 2", "tramo 3"] and sorted(g.lista("4:5")) == ["capa", "tramo 1", "tramo 2", "tramo 3"]
           and g.max_vivos >= 2 and "paralelo (m578)" in dicho, "render: con --paralelo 2, los 3 tramos de los dos formatos y a la vez (%d): %s · %s" % (g.max_vivos, g.lista(), dicho[-300:]))
        for f in ("9x16", "4x5"):
            a, b = (sorted(os.listdir(os.path.join(TMP, x, "render3d", f, "tramos"))) for x in ("fila", "par"))
            ok(a == b and a, "render: en fila y en paralelo debían dejar los mismos tramos guardados (%s): %s · %s" % (f, a, b))


# ---------------------------------------------------------------- m580
def prueba_placa():
    if not ok(estilo_blender(), "placa: no hay ningún estilo de Blender en el catálogo"):
        return
    m = con_blender(M3.cargar_json(M3.FIXTURE_TRAMOS), 1)   # el tramo del país (el 2) en Blender: va al final y su placa, adelantada
    for env, nombre in (({}, "antes"), ({"MAQUETA_PLACA_ANTES": "0"}, "sin-antes")):
        ruta = guardar(m, nombre)
        hp = {}

        def mirar(sub, f, cache):
            if M3.motor_de(sub) == "blender":
                h = M3.huella_placa(sub, f)
                hp[f] = h
                return bool(CA.vigente(cache, h, "placas"))
            return None
        with entorno(**dict({"MAQUETA_PLACA_ANTES": None}, **env)), blender_falso(espera=0.3) as llamadas, grabando(antes=mirar) as g:
            rc, dicho = render(ruta, os.path.join(TMP, nombre, "render3d"))
        lista = g.lista()
        en_cache = next((v["dato"] for v in g.vistos if v["que"] == "tramo 2"), None)
        if nombre == "antes":
            ok(rc == 0 and lista[:3] == ["tramo 1", "tramo 3", "tramo 2"] and en_cache is True and len(llamadas) == 1 and "adelantada" in dicho,
               "placa: la placa de Blender debía adelantarse (ya en la caché al llegar a su tramo, que va al final): %s · en caché %s · %d Blender · %s"
               % (lista, en_cache, len(llamadas), dicho[-300:]))
        else:
            ok(rc == 0 and en_cache is False and "adelantada" not in dicho,
               "placa (negativo): con MAQUETA_PLACA_ANTES=0 la placa no se adelanta: %s · en caché %s" % (lista, en_cache))


# ---------------------------------------------------------------- m581
@contextlib.contextmanager
def snapshot_falso():
    """`hyperframes snapshot` de mentira (maqueta3d.correr): un PNG gris por segundo pedido, con el nombre de HyperFrames;
    apunta cada snapshot (la carpeta del proyecto y cuántos segundos)."""
    llamadas, real = [], M3.correr

    def falso(cmd, cwd, registro=None, limite=None):
        if "snapshot" not in cmd:
            return real(cmd, cwd, registro, limite)
        ts = cmd[cmd.index("--at") + 1].split(",")
        llamadas.append((cwd, len(ts)))
        out = cmd[cmd.index("-o") + 1]
        os.makedirs(out, exist_ok=True)
        for i, t in enumerate(ts):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=gray:s=54x96", "-frames:v", "1", os.path.join(out, "frame-%02d-at-%.1fs.png" % (i, float(t)))], check=True)
        return subprocess.CompletedProcess(cmd, 0, "", ""), 0.1
    M3.correr = falso
    try:
        yield llamadas
    finally:
        M3.correr = real


def storyboard(ruta, carpeta, ts, f="9:16", cache=True):
    return callado(M3.cmd_cuadro, argparse.Namespace(maqueta=ruta, t=ts, salida=os.path.join(carpeta, "storyboard"), formato=f, hoja=True, cmd="cuadro", pieza=False,
                                                     lienzo=None, escenas=os.path.join(carpeta, "escenas"), cache=os.path.join(carpeta, "cache") if cache else None))


def prueba_cuadros():
    m = M3.cargar_json(M3.FIXTURE_TRAMOS)
    carpeta = os.path.join(TMP, "cuadros")
    ruta = guardar(m, "cuadros")
    ts = [0.5, 3.0, 5.0, 7.5, 12.0, 14.5]   # 5.0: el fundido del tramo 2 (dos mundos)
    n = len(TR.partir(m))
    with snapshot_falso() as snaps:
        rc, dicho = storyboard(ruta, carpeta, ts)
    tramos = [c for c, _ in snaps if "tramo-" in c]
    capa = [c for c, _ in snaps if os.sep + "capa" + os.sep in c]
    ok(rc == 0 and len(tramos) == n and len(capa) == n + 1, "cuadros: storyboard + hojas debían abrir UN snapshot por tramo (%d) y uno de la capa por hoja (%d): %d y %d · %s"
       % (n, n + 1, len(tramos), len(capa), dicho[-300:]))
    sb = sorted(os.listdir(os.path.join(carpeta, "storyboard")))
    ok([x for x in sb if x.endswith(".png")] == ["9x16_t%07.3f.png" % t for t in ts] and "hoja_9x16.jpg" in sb, "cuadros: el storyboard con los nombres de siempre: %s" % sb)
    for info, _ in TR.partir(m):
        d = os.path.join(carpeta, "escenas", info["id"])
        pngs = sorted(x for x in os.listdir(d) if x.endswith(".png")) if os.path.isdir(d) else []
        ok(len(pngs) == 6 and os.path.isfile(os.path.join(d, "hoja_9x16.jpg")), "cuadros: la hoja del mundo «%s» con sus 6 cuadros: %s" % (info["id"], pngs))
    ok("tramos" in dicho and re.search(r"\d+ muestras|ocupaci|mapa \(escala", dicho), "cuadros: --escenas también imprime la medida de cada mundo: %s" % dicho[-300:])
    with snapshot_falso() as snaps:
        rc, dicho = storyboard(ruta, carpeta, ts)
    ok(rc == 0 and not [c for c, _ in snaps if "tramo-" in c] and len(snaps) == n + 1 and dicho.count("caché") >= n,
       "cuadros: con la caché, la vuelta siguiente no abre ningún snapshot de tramo (solo los de la capa): %s" % [c for c, _ in snaps])
    m2 = copy.deepcopy(m)
    m2["tramos"][1]["marcas"][0]["texto"] = "Otra marca"
    guardar(m2, "cuadros")
    with snapshot_falso() as snaps:
        rc, _ = storyboard(ruta, carpeta, ts)
    abiertos = sorted(os.path.basename(os.path.dirname(os.path.dirname(c))) for c, _ in snaps if "tramo-" in c)
    ok(rc == 0 and abiertos == ["tramo-02"], "cuadros (negativo de la caché): con una marca del tramo 2 retocada, solo su snapshot se abre: %s" % abiertos)
    viejos = [x for x in os.listdir(os.path.join(carpeta, "cache")) if x.endswith(".png")]
    ok(len({x.split("_", 1)[0] for x in viejos}) == n, "cuadros: la caché poda los cuadros de la versión anterior del tramo retocado: %d llaves" % len({x.split("_", 1)[0] for x in viejos}))
    with snapshot_falso() as snaps:
        rc, _ = storyboard(ruta, os.path.join(TMP, "sin-cache"), ts, cache=False)
    ok(rc == 0 and len([c for c, _ in snaps if "tramo-" in c]) == n, "cuadros: sin --cache, un snapshot por tramo igual (nada guardado)")
    # un mundo solo: UN snapshot para el storyboard y su hoja (escenas/único/)
    uno = M3.cargar_json(M3.FIXTURE)
    ruta = guardar(uno, "uno")
    with snapshot_falso() as snaps:
        rc, dicho = storyboard(ruta, os.path.join(TMP, "uno"), [0.5, 2.0])
    ok(rc == 0 and len(snaps) == 1 and os.path.isfile(os.path.join(TMP, "uno", "escenas", "único", "hoja_9x16.jpg"))
       and sorted(x for x in os.listdir(os.path.join(TMP, "uno", "storyboard")) if x.endswith(".png")) == ["9x16_t000.500.png", "9x16_t002.000.png"],
       "cuadros: con un solo mundo, UN snapshot para el storyboard y la hoja de escenas/único: %d · %s" % (len(snaps), sorted(os.listdir(os.path.join(TMP, "uno", "storyboard")))))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.parse_args()
    try:
        prueba_paralelo()
        prueba_render()
        prueba_placa()
        prueba_cuadros()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("maqueta_paralelo: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
