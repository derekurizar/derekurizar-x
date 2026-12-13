#!/usr/bin/env python3
"""La caché del render de /video-3d (m576: scripts/maqueta_cache.py), sin navegador ni créditos (≈ 15 s):

  huellas     la huella de un tramo es estable (dos carpetas, la misma); cambia con el formato y con el crf; mutar una marca
              o la cámara de UN tramo cambia solo la suya; un caption (guion.json) no llega a la maqueta: ninguna cambia;
              un motor.js o un capa.js distintos (simulados en una copia de video/maqueta) las cambian todas; un módulo de
              mundo, solo las de los tramos que lo usan; otra versión de HyperFrames, todas
  placa       la huella de la placa de Blender: no cambia con un titular ni con el texto de una marca; sí con la cámara
  indice      maqueta_cache: vigente solo si el archivo existe y tiene sus cuadros (negativos: falta, está cortado, otro
              esquema); `final` solo si es ese mismo archivo; `podar` deja lo vivo y borra lo demás
  orquesta    maqueta_tramos.renderizar con un grabador de mentira (dos pasadas): la 1.ª vez graba los 3 tramos y la capa;
              la 2.ª, nada; con una marca retocada, solo ese tramo y la capa; sin el video final, solo la capa; con un
              tramo guardado cortado, ese tramo; y si el 4:5 falla a medias, al repetir el 9:16 no se toca y el 4:5 sigue
              donde quedó
  producir    el `render` de /video-3d depende de maqueta.json: un caption retocado repite `tiempos` y `montar`, no el
              render; si `tiempos` deja otra maqueta, sí; --desde render y --todo lo fuerzan; si falló, reanuda ahí
  podar       podar_intermedios.intermedios_3d lista también render3d/<formato>/tramos/ (solo con el video.mp4 al lado y
              nunca un enlace simbólico) y video3d.podar_render la borra

  --render    (fuera de RAPIDO, ≈ 3 min) el fixture de tramos de verdad en 9:16: la 2.ª corrida no graba nada y deja el
              mismo archivo; con una marca retocada vuelve a grabar solo su tramo (y la capa)

Uso: python3 scripts/pruebas/maqueta_render_cache.py [--render]   · exit 0 ok · 1 falla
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
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_cache as CA  # noqa: E402
import maqueta_tramos as TR  # noqa: E402
import podar_intermedios as PI  # noqa: E402
import producir as P  # noqa: E402
import video3d as V3  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="render_cache_", dir=os.path.join(RAIZ, "sesiones") if os.path.isdir(os.path.join(RAIZ, "sesiones")) else None)
FIX3D = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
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


def fixture(oficio=None):
    m = M3.cargar_json(M3.FIXTURE_TRAMOS)
    if oficio:
        m["oficio"] = oficio
    return m


def huellas(m, f="9:16", crf=18, nombre=None):
    """La huella de cada tramo de `m` (escribe sus proyectos en una carpeta nueva)."""
    base = tempfile.mkdtemp(prefix=(nombre or "h") + "_", dir=TMP)
    return [TR.huella_tramo(sub, f, os.path.join(base, "t%d" % info["n"]), crf, M3)[0] for info, sub in TR.partir(m)]


def distintas(a, b):
    return [i for i, (x, y) in enumerate(zip(a, b)) if x != y]


def clip_mp4(ruta, cuadros, f="9:16", fps=30, color="gray"):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=%s:s=%s:r=%d" % (color, LADOS.get(f, "108x192"), fps), "-frames:v", str(cuadros), "-an",
                    "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-video_track_timescale", "90000", ruta], check=True)
    return ruta


class Grabador:
    """En lugar de maqueta3d.renderizar: escribe el proyecto de verdad y deja un mp4 de mentira con los cuadros que tocan.
    Apunta cada render pedido (tramo N o «capa») y falla los que estén en `fallan` ({(formato, que)})."""

    def __init__(self, fallan=(), de_mas=None):
        self.vistos, self.fallan, self.real, self.de_mas = [], set(fallan), M3.renderizar, de_mas or {}

    def __call__(self, m, f, proy, final, registro, placa=None, crf=M3.CRF_FINAL, cache=None, anota_final=True):
        if TR.es_tramos(m):
            return self.real(m, f, proy, final, registro, placa, crf=crf, cache=cache, anota_final=anota_final)
        que = "capa" if placa else "tramo %d" % (m["_tramo"]["n"] + 1) if m.get("_tramo") else "mundo"
        self.vistos.append({"f": f, "que": que, "crf": crf, "capa_video": bool(m.get("_capa_video")), "n0": (m.get("_capa_video") or {}).get("n0")})
        if (f, que) in self.fallan:
            return 1
        R = M3.escribir_proyecto(m, f, proy, placa_externa=bool(placa))
        clip_mp4(final, M3.cuadros_hf(R["dur"], R["fps"]) + self.de_mas.get(que, 0), f)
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


def render(ruta, carpeta, f="9:16", env=None):
    """maqueta3d.py render --borrador (sin gates) de `ruta` en `carpeta`, con el grabador que esté puesto → (rc, salida)."""
    viejo = {k: os.environ.get(k) for k in (env or {})}
    os.environ.update(env or {})
    try:
        return callado(M3.cmd_render, argparse.Namespace(maqueta=ruta, dir=carpeta, formato=f, borrador=True, pieza=False, lienzo=None, cmd="render"))
    finally:
        for k, v in viejo.items():
            os.environ.pop(k, None) if v is None else os.environ.__setitem__(k, v)


def guardar(m, nombre):
    ruta = os.path.join(TMP, nombre, "maqueta.json")
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as fh:
        json.dump(m, fh, ensure_ascii=False)
    return ruta


def prueba_huellas():
    m = fixture()
    h1, h2 = huellas(m, nombre="a"), huellas(m, nombre="b")
    ok(len(h1) == 3 and len(set(h1)) == 3 and h1 == h2, "huellas: la huella de cada tramo debía ser la misma en dos carpetas distintas: %s · %s" % (h1, h2))
    ok(distintas(h1, huellas(m, "4:5")) == [0, 1, 2], "huellas: el 4:5 tiene su propia huella en cada tramo")
    ok(distintas(h1, huellas(m, crf=10)) == [0, 1, 2], "huellas: otro crf es otra huella")
    # una marca de UN tramo (el 2.º) y la cámara de otro (el 1.º): cambia solo la suya
    m2 = copy.deepcopy(m)
    m2["tramos"][1]["marcas"][0]["texto"] = "Huehuetenango (cabecera)"
    ok(distintas(h1, huellas(m2)) == [1], "huellas: mutar una marca del tramo 2 debía cambiar solo la huella del tramo 2: %s" % distintas(h1, huellas(m2)))
    m3 = copy.deepcopy(m)
    m3["tramos"][0]["eventos"][0]["dur"] = 2.2
    ok(distintas(h1, huellas(m3)) == [0], "huellas: mutar un evento del tramo 1 debía cambiar solo la del tramo 1: %s" % distintas(h1, huellas(m3)))
    # con dos pasadas la capa no entra a los tramos: un titular de otro segundo no cambia ninguna (y con oficio 2 los tramos sí la llevan)
    m4 = copy.deepcopy(m)
    m4["capa"]["cierre"]["frase"] = "Esto es otra prueba."
    ok(distintas(h1, huellas(m4)) == [], "huellas: la frase del cierre no entra a ningún tramo (dos pasadas): %s" % distintas(h1, huellas(m4)))
    # un caption vive en guion.json: `construir` da la misma maqueta y, con ella, las mismas huellas
    g, st = M3.cargar_json(os.path.join(FIX3D, "guion.json")), M3.cargar_json(os.path.join(FIX3D, "video3d.json"))
    t = os.path.join(TMP, "caption")
    os.makedirs(os.path.join(t, "base"))
    shutil.copyfile(os.path.join(FIX3D, "datos.json"), os.path.join(t, "base", "datos.json"))
    V3.escribir(os.path.join(t, "video3d.json"), st)
    (_, _, loc), _ = callado(V3.revisar_guion, g, st, t)
    (ma, _, _), _ = callado(V3.construir, t, g, loc, False)
    g2 = copy.deepcopy(g)
    g2["caption"] = {k: (v + " (retocado)" if isinstance(v, str) else v) for k, v in (g.get("caption") or {}).items()} or {"tiktok": "otro"}
    (mb, _, _), _ = callado(V3.construir, t, g2, loc, False)
    una = lambda x: huellas(x, nombre="cap") if TR.es_tramos(x) else [CA.huella_proyecto(_proy(x), "9:16", 30, 18, "")]   # noqa: E731
    ok(g2 != g and ma == mb and una(ma) == una(mb), "huellas: cambiar el caption del guion no debía cambiar la maqueta ni ninguna huella")
    # el motor: una copia de video/maqueta con motor.js (o capa.js, o un módulo de mundo) tocado
    real = M3.MOTOR
    copia = os.path.join(TMP, "motor")
    shutil.copytree(real, copia, ignore=shutil.ignore_patterns("fixture"))

    def tocar(rel):
        with open(os.path.join(copia, rel), "a", encoding="utf-8") as fh:
            fh.write("\n// un cambio\n")
    M3.MOTOR = copia
    try:
        ok(huellas(m) == h1, "huellas: la copia sin tocar de video/maqueta debía dar las mismas huellas")
        tocar(os.path.join("mundos", "pais.js"))
        h_mundo = huellas(m)
        ok(distintas(h1, h_mundo) == [1], "huellas: el módulo del mundo «pais» solo lo usa el tramo 2: %s" % distintas(h1, h_mundo))
        tocar("capa.js")
        ok(distintas(h_mundo, huellas(m)) == [0, 1, 2], "huellas: otro capa.js debía cambiarlas todas")
        h_capa = huellas(m)
        tocar("motor.js")
        ok(distintas(h_capa, huellas(m)) == [0, 1, 2], "huellas: otro motor.js debía cambiarlas todas")
        with open(os.path.join(copia, "capa.css"), "a", encoding="utf-8") as fh:
            fh.write("\n/* un cambio */\n")
        ok(distintas(h_capa, huellas(m)) == [0, 1, 2] and len(set(huellas(m)) & set(h1)) == 0, "huellas: otro capa.css (va dentro de index.html) debía cambiarlas todas")
    finally:
        M3.MOTOR = real
    version = CA.VS.HF_VERSION
    CA.VS.HF_VERSION = "9.9.9"
    try:
        ok(distintas(h1, huellas(m)) == [0, 1, 2], "huellas: otra versión de HyperFrames debía cambiarlas todas")
    finally:
        CA.VS.HF_VERSION = version
    ok(huellas(m) == h1, "huellas: de vuelta a lo de siempre, las de siempre")


def _proy(m):
    d = tempfile.mkdtemp(prefix="p_", dir=TMP)
    M3.escribir_proyecto(m, "9:16", d)
    return d


def prueba_placa():
    estilo = next((k for k, e in M3.catalogo_estilos().items() if e.get("motor") == "blender"), None)
    if not ok(estilo, "placa: no hay ningún estilo de Blender en el catálogo"):
        return
    m = M3.cargar_json(M3.FIXTURE)
    m["estilo"] = estilo
    h = M3.huella_placa(m, "9:16")
    ok(h == M3.huella_placa(copy.deepcopy(m), "9:16") and h != M3.huella_placa(m, "4:5"), "placa: la huella debía ser estable y distinta por formato")
    m2 = copy.deepcopy(m)
    if m2["capa"].get("titulares"):
        m2["capa"]["titulares"][0]["texto"] = "Otro titular"
    if m2.get("marcas"):
        m2["marcas"][0]["texto"] = "Otra marca"
    ok(M3.huella_placa(m2, "9:16") == h, "placa: un titular o el texto de una marca no entran a la placa de Blender (su huella no debía cambiar)")
    m3 = copy.deepcopy(m)
    m3["camara"][-1]["azimut"] = float(m3["camara"][-1].get("azimut", 0)) + 7
    ok(M3.huella_placa(m3, "9:16") != h, "placa (negativo): mover la cámara debía cambiar la huella de la placa")
    # la placa guardada se enlaza y Blender no corre; sin ella, sí (con un Blender de mentira)
    cache, proy = os.path.join(TMP, "placa", "tramos"), os.path.join(TMP, "placa", "proyecto")
    os.makedirs(os.path.join(proy, "assets"))
    R = M3.resolver(m, "9:16")
    llamadas, real = [], M3.placa_blender

    def blender_falso(ruta, formato, destino, registro, cuadros=None, total=0):
        llamadas.append(total)
        os.makedirs(destino, exist_ok=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=gray:s=108x192:r=30", "-frames:v", str(total), os.path.join(destino, "c_%05d.png")], check=True)
        return 0, 0.1, total
    M3.placa_blender = blender_falso
    try:
        (rc, _), _ = callado(M3.placa_video, m, "9:16", proy, os.path.join(proy, "render.log"), R, cache=cache, huella=h)
        ok(rc == 0 and len(llamadas) == 1 and CA.vigente(cache, h, "placas") and os.path.samefile(CA.ruta(cache, h, "placas"), os.path.join(proy, "assets", "placa.mp4")),
           "placa: la primera vez Blender corre y la placa queda guardada (enlazada) por su huella")
        os.remove(os.path.join(proy, "assets", "placa.mp4"))
        (rc, _), dicho = callado(M3.placa_video, m, "9:16", proy, os.path.join(proy, "render.log"), R, cache=cache, huella=h)
        ok(rc == 0 and len(llamadas) == 1 and "caché" in dicho and os.path.isfile(os.path.join(proy, "assets", "placa.mp4")),
           "placa: con la placa guardada Blender no debía volver a correr: %d llamadas · %s" % (len(llamadas), dicho))
        (rc, _), _ = callado(M3.placa_video, m, "9:16", proy, os.path.join(proy, "render.log"), R, cache=cache, huella="otra" + h[4:])
        ok(rc == 0 and len(llamadas) == 2, "placa (negativo): con otra huella Blender debía correr")
    finally:
        M3.placa_blender = real


def prueba_indice():
    cache = os.path.join(TMP, "indice")
    ok(CA.leer(cache) == {"esquema": CA.ESQUEMA, "tramos": {}, "placas": {}} and CA.vigente(cache, "a" * 40) is None, "indice: una carpeta que no existe es una caché vacía")
    clip_mp4(CA.ruta(cache, "a" * 40), 12)
    clip_mp4(CA.ruta(cache, "b" * 40), 9)
    e = CA.anotar(cache, "a" * 40, id="uno", segundos=1.5)
    CA.anotar(cache, "b" * 40, id="dos")
    ok(e["cuadros"] == 12 and (CA.vigente(cache, "a" * 40) or {}).get("id") == "uno", "indice: lo anotado debía quedar vigente con sus 12 cuadros: %s" % e)
    clip_mp4(CA.ruta(cache, "a" * 40), 7)
    ok(CA.vigente(cache, "a" * 40) is None, "indice (negativo): un archivo con otros cuadros que los anotados (cortado) no es vigente")
    os.remove(CA.ruta(cache, "a" * 40))
    ok(CA.vigente(cache, "a" * 40) is None and CA.vigente(cache, "b" * 40), "indice (negativo): sin el archivo no es vigente; el otro tramo sí")
    final = clip_mp4(os.path.join(TMP, "indice_final", "video.mp4"), 20)
    CA.anotar_final(cache, "f1", final)
    ok(CA.final_vigente(cache, "f1", final) and not CA.final_vigente(cache, "f2", final), "indice: el final vale para su huella y no para otra")
    clip_mp4(final, 21)
    ok(not CA.final_vigente(cache, "f1", final), "indice (negativo): si video.mp4 ya no es el que se anotó, no vale")
    CA.anotar_final(cache, "f1", final)
    CA.olvidar_final(cache)
    ok(not CA.final_vigente(cache, "f1", final), "indice: `olvidar_final` quita la nota antes de rehacer el video")
    clip_mp4(CA.ruta(cache, "c" * 40), 5)
    CA.anotar(cache, "c" * 40, id="tres")
    clip_mp4(os.path.join(cache, "suelto.mp4"), 3)
    n = CA.podar(cache, {"tramos": {"c" * 40}})
    ok(n == 2 and sorted(x for x in os.listdir(cache) if x.endswith(".mp4")) == ["c" * 40 + ".mp4"] and list(CA.leer(cache)["tramos"]) == ["c" * 40],
       "indice: `podar` debía dejar solo el tramo vivo (borró %d): %s" % (n, sorted(os.listdir(cache))))
    with open(os.path.join(cache, CA.INDICE), "w", encoding="utf-8") as fh:
        json.dump({"esquema": CA.ESQUEMA + 1, "tramos": {"c" * 40: {"cuadros": 5}}}, fh)
    ok(CA.vigente(cache, "c" * 40) is None, "indice (negativo): un índice de otro esquema no vale")
    ok(CA.carpeta(os.path.join("x", "render3d", "9x16", "proyecto")).endswith(os.path.join("render3d", "9x16", "tramos"))
       and CA.carpeta(os.path.join("x", "clip_proyecto")).endswith(os.path.join("clip_proyecto", "tramos")),
       "indice: la caché va junto a render3d/<formato>/proyecto y, en cualquier otro proyecto, dentro")


def prueba_orquesta():
    m = fixture()
    ruta, carpeta = guardar(m, "orquesta"), os.path.join(TMP, "orquesta", "render3d")
    cache, final = os.path.join(carpeta, "9x16", "tramos"), os.path.join(carpeta, "9x16", "video.mp4")
    with grabando() as g:
        rc, dicho = render(ruta, carpeta)
        ok(rc == 0 and g.lista() == ["tramo 1", "tramo 2", "tramo 3", "capa"] and all(v["crf"] == 18 and not v["capa_video"] for v in g.vistos),
           "orquesta: la primera vez (dos pasadas) debía grabar los 3 tramos a crf 18 y la capa: rc %s · %s · %s" % (rc, g.lista(), dicho[-400:]))
        guardados = sorted(x for x in os.listdir(cache) if x.endswith(".mp4"))
        ok(len(guardados) == 3 and not any(os.path.exists(os.path.join(carpeta, "9x16", "proyecto", d, "video.mp4")) for d in os.listdir(os.path.join(carpeta, "9x16", "proyecto"))),
           "orquesta: los 3 tramos van a render3d/9x16/tramos/<huella>.mp4 (y ya no a proyecto/tramo-NN/video.mp4): %s" % guardados)
        ino = os.stat(final).st_ino
    with grabando() as g:
        rc, dicho = render(ruta, carpeta)
        ok(rc == 0 and g.lista() == [] and "ya está hecho" in dicho and os.stat(final).st_ino == ino, "orquesta: la segunda vez no debía grabar nada: %s · %s" % (g.lista(), dicho[-300:]))
    m2 = copy.deepcopy(m)
    m2["tramos"][1]["marcas"][0]["texto"] = "Huehuetenango (cabecera)"
    guardar(m2, "orquesta")
    with grabando() as g:
        rc, dicho = render(ruta, carpeta)
        ok(rc == 0 and g.lista() == ["tramo 2", "capa"] and dicho.count("ya grabado") == 2, "orquesta: con una marca del tramo 2 retocada debía grabar solo ese tramo y la capa: %s" % g.lista())
        ok(len([x for x in os.listdir(cache) if x.endswith(".mp4")]) == 3 and len(set(os.listdir(cache)) & set(guardados)) == 2,
           "orquesta: la versión anterior del tramo retocado debía borrarse de la caché: %s" % sorted(os.listdir(cache)))
    os.remove(final)
    with grabando() as g:
        rc, _ = render(ruta, carpeta)
        ok(rc == 0 and g.lista() == ["capa"], "orquesta: sin el video final, los tramos salen de la caché y solo se rehace la capa: %s" % g.lista())
    h = sorted(CA.leer(cache)["tramos"])[0]
    n_roto = CA.leer(cache)["tramos"][h]["n"]
    clip_mp4(CA.ruta(cache, h), 4)
    os.remove(final)
    with grabando() as g:
        rc, _ = render(ruta, carpeta)
        ok(rc == 0 and g.lista() == ["tramo %d" % n_roto, "capa"], "orquesta (negativo): un tramo guardado sin sus cuadros se vuelve a grabar: %s" % g.lista())
    # el 4:5 falla a medias: al repetir, el 9:16 no se toca y el 4:5 sigue donde quedó
    ruta, carpeta = guardar(m, "dos-formatos"), os.path.join(TMP, "dos-formatos", "render3d")
    with grabando(fallan={("4:5", "tramo 2")}) as g:
        rc, _ = render(ruta, carpeta, "ambos")
        ok(rc == 1 and g.lista("9:16") == ["tramo 1", "tramo 2", "tramo 3", "capa"] and g.lista("4:5") == ["tramo 1", "tramo 2"], "orquesta: el 4:5 debía fallar en su tramo 2: %s" % g.lista())
    with grabando() as g:
        rc, dicho = render(ruta, carpeta, "ambos")
        ok(rc == 0 and g.lista("9:16") == [] and g.lista("4:5") == ["tramo 2", "tramo 3", "capa"],
           "orquesta: al repetir, el 9:16 ya hecho no se rehace y el 4:5 sigue en su tramo 2: 9:16 %s · 4:5 %s" % (g.lista("9:16"), g.lista("4:5")))
    # un mundo solo (sin tramos): el formato entero por su huella
    uno = M3.cargar_json(M3.FIXTURE)
    ruta, carpeta = guardar(uno, "un-mundo"), os.path.join(TMP, "un-mundo", "render3d")
    hf_real = M3.correr_vigilado, M3.correr

    def hf_falso(cmd, cwd, registro=None, *a, **k):
        llamadas.append(cmd)
        clip_mp4(cmd[cmd.index("-o") + 1], M3.cuadros_hf(uno["duracion_s"], 30))
        with open(os.path.join(cwd, "x.log"), "w") as fh:
            fh.write("")
        return subprocess.CompletedProcess(cmd, 0, "", ""), 1.0
    llamadas = []
    M3.correr_vigilado, M3.correr = hf_falso, hf_falso
    lados = dict(LADOS)
    LADOS["9:16"] = "1080x1920"
    try:
        rc, _ = render(ruta, carpeta)
        rc2, dicho = render(ruta, carpeta)
        ok(rc == 0 and rc2 == 0 and len(llamadas) == 1 and "ya está hecho" in dicho, "orquesta: un video de un mundo ya hecho con esa huella no se vuelve a grabar: %d renders · %s" % (len(llamadas), dicho[-200:]))
        uno2 = copy.deepcopy(uno)
        uno2["camara"][-1]["azimut"] = float(uno2["camara"][-1].get("azimut", 0)) + 5
        guardar(uno2, "un-mundo")
        rc, _ = render(ruta, carpeta)
        ok(rc == 0 and len(llamadas) == 2, "orquesta (negativo): con la cámara movida, el mundo se vuelve a grabar: %d renders" % len(llamadas))
    finally:
        M3.correr_vigilado, M3.correr = hf_real
        LADOS.update(lados)


class Ejecutor:
    def __init__(self, fallan=(), al_correr=None):
        self.vistos, self.fallan, self.al_correr = [], set(fallan), al_correr or {}

    def __call__(self, cmd):
        self.vistos.append(cmd[1])
        if cmd[1] in self.al_correr:
            self.al_correr[cmd[1]]()
        return 1 if cmd[1] in self.fallan else 0


def producir(t, *banderas, **kw):
    e, dicho = Ejecutor(**kw), []
    rc = P.correr(t, P.argumentos([t] + list(banderas)), ejecutar=e, decir=dicho.append)
    return rc, e.vistos, "\n".join(dicho)


def prueba_producir():
    t = os.path.join(TMP, "producir3d")
    os.makedirs(os.path.join(t, "audio"))
    j = lambda n, o: json.dump(o, open(os.path.join(t, n), "w"))   # noqa: E731
    j("video3d.json", {"tipo": "video3d", "slug": "x"})
    j("guion.json", {"caption": {"tiktok": "uno"}})
    j("locucion.json", {"escenas": []})
    j("maqueta.json", {"duracion_s": 10, "marcas": []})
    open(os.path.join(t, "audio", "voz_1.mp3"), "wb").write(b"voz")
    rc, pasos, _ = producir(t)
    ok(rc == 0 and pasos == ["tiempos", "escuchar", "render", "montar", "revisar"], "producir: la cadena 3D (con `revisar` al final desde el 2026-12-12): %s" % pasos)
    ok(P.cadena("3d", {}, t, P.argumentos([t]))[2]["depende"] == ("maqueta",), "producir: `render` depende de maqueta.json (no del guion ni de la voz)")
    j("guion.json", {"caption": {"tiktok": "dos"}})
    rc, pasos, dicho = producir(t)
    ok(rc == 0 and pasos == ["tiempos", "escuchar", "montar", "revisar"] and "no se repite" in dicho, "producir: un caption retocado repite tiempos y montar, NO el render: %s · %s" % (pasos, dicho[-200:]))
    rc, pasos, _ = producir(t)
    ok(rc == 0 and pasos == [], "producir: tras saltarse el render, todo consta hecho: %s" % pasos)
    j("guion.json", {"caption": {"tiktok": "tres"}})
    rc, pasos, _ = producir(t, al_correr={"tiempos": lambda: j("maqueta.json", {"duracion_s": 10, "marcas": [{"t": 1}]})})
    ok(rc == 0 and pasos == ["tiempos", "escuchar", "render", "montar", "revisar"], "producir (negativo): si `tiempos` deja otra maqueta, el render se repite: %s" % pasos)
    j("maqueta.json", {"duracion_s": 11, "marcas": []})
    rc, pasos, _ = producir(t)
    ok(rc == 0 and pasos == ["render", "montar", "revisar"], "producir: con otra maqueta.json (y el mismo guion) rehace desde render: %s" % pasos)
    rc, pasos, _ = producir(t, "--desde", "render")
    ok(rc == 0 and pasos == ["render", "montar", "revisar"], "producir: --desde render lo fuerza: %s" % pasos)
    rc, pasos, _ = producir(t, "--desde", "tiempos")
    ok(rc == 0 and pasos == ["tiempos", "escuchar", "montar", "revisar"], "producir: --desde tiempos con la misma maqueta no repite el render: %s" % pasos)
    rc, pasos, _ = producir(t, "--todo")
    ok(rc == 0 and pasos == ["tiempos", "escuchar", "render", "montar", "revisar"], "producir: --todo rehace también el render: %s" % pasos)
    rc, pasos, _ = producir(t, "--todo", fallan={"render"})
    rc2, pasos2, _ = producir(t)
    ok(rc == 1 and rc2 == 0 and pasos2 == ["render", "montar", "revisar"], "producir: un render que falló (el 4:5) reanuda en render: %s · %s" % (pasos, pasos2))
    # la mesa no cambia: sus pasos no «valen» por adelantado
    ok(not any(p["vale"] for p in P.cadena("mesa", {"tipo": "historia"}, t, P.argumentos([t]))), "producir: solo el render 3D se conserva cuando un paso anterior se repite")


def prueba_podar():
    t = os.path.join(TMP, "podar")
    for f in ("9x16", "4x5", "950x1040"):
        base = os.path.join(t, "render3d", f)
        os.makedirs(os.path.join(base, "proyecto", "tramo-01-a", "proyecto"))
        os.makedirs(os.path.join(base, "tramos"))
        for nombre in ("a" * 40 + ".mp4", "indice.json"):
            with open(os.path.join(base, "tramos", nombre), "w") as fh:
                fh.write("t" * 2000)
        for nombre in ("video.mp4", "render.log"):
            with open(os.path.join(base, nombre), "w") as fh:
                fh.write("v")
    os.remove(os.path.join(t, "render3d", "4x5", "video.mp4"))   # un render sin terminar
    fuera = os.path.join(TMP, "podar_fuera")
    os.makedirs(fuera)
    shutil.rmtree(os.path.join(t, "render3d", "950x1040", "tramos"))
    os.symlink(fuera, os.path.join(t, "render3d", "950x1040", "tramos"))
    lista = [os.path.relpath(p, t) for p in PI.intermedios_3d(t)]
    ok(lista == ["render3d/950x1040/proyecto", "render3d/9x16/proyecto", "render3d/9x16/tramos"],
       "podar: debía listar proyecto/ y tramos/ del render terminado, nada del que no terminó y nunca un enlace simbólico: %s" % lista)
    ok([os.path.relpath(p, t) for p in PI.intermedios(t)] == lista, "podar: `make podar-intermedios` (intermedios) debe incluir la caché de tramos")
    libres, dicho = callado(V3.podar_render, t)
    ok(libres >= 4000 and not os.path.exists(os.path.join(t, "render3d", "9x16", "tramos")) and os.path.isfile(os.path.join(t, "render3d", "9x16", "video.mp4"))
       and os.path.isdir(os.path.join(t, "render3d", "4x5", "tramos")) and os.path.isdir(fuera),
       "podar: `entregar` (podar_render) debía borrar la caché del render terminado y dejar video.mp4, el render sin terminar y lo enlazado: %s · %s" % (libres, dicho))


def prueba_render():
    """De verdad (HyperFrames): el fixture de tramos, dos pasadas, 9:16."""
    m = fixture()
    ruta, carpeta = guardar(m, "de-verdad"), os.path.join(TMP, "de-verdad", "render3d")
    final = os.path.join(carpeta, "9x16", "video.mp4")
    t0 = time.time()
    rc, dicho = render(ruta, carpeta)
    t1 = time.time() - t0
    if not ok(rc == 0 and os.path.isfile(final), "render: el fixture de tramos debía renderizar: %s" % dicho[-500:]):
        return
    sello = (os.stat(final).st_ino, os.path.getmtime(final))
    t0 = time.time()
    rc, dicho = render(ruta, carpeta)
    t2 = time.time() - t0
    ok(rc == 0 and "ya está hecho" in dicho and (os.stat(final).st_ino, os.path.getmtime(final)) == sello and t2 < max(8.0, t1 / 4),
       "render: la segunda corrida no debía grabar nada (%.1f s frente a %.1f s): %s" % (t2, t1, dicho[-300:]))
    m["tramos"][1]["marcas"][0]["texto"] = "Huehuetenango (cabecera)"
    guardar(m, "de-verdad")
    t0 = time.time()
    rc, dicho = render(ruta, carpeta)
    t3 = time.time() - t0
    ok(rc == 0 and dicho.count("ya grabado") == 2 and dicho.count("tramo 2/3") == 1 and "placa 9:16: 3 tramos encadenados · 450 cuadros" in dicho and TR._cuadros(final) == 450,
       "render: con una marca del tramo 2 retocada debía grabar solo ese tramo y la capa (%.1f s): %s" % (t3, dicho[-500:]))
    print("render de verdad: 1.ª %.1f s · 2.ª (caché) %.1f s · con un tramo retocado %.1f s" % (t1, t2, t3))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--render", action="store_true", help="además, el render de verdad del fixture de tramos (≈ 3 min; fuera de RAPIDO)")
    a = ap.parse_args()
    try:
        if a.render:
            prueba_render()
        else:
            prueba_huellas()
            prueba_placa()
            prueba_indice()
            prueba_orquesta()
            prueba_producir()
            prueba_podar()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("maqueta_render_cache%s: %s" % (" --render" if a.render else "", "ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
