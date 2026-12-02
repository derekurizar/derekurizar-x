"""maqueta_cache.py — la CACHÉ del render de la maqueta 3D (m576): lo que ya se grabó con lo mismo no se vuelve a grabar.

Un render de /video-3d con varios mundos graba cada tramo por separado (scripts/maqueta_tramos.py). Antes cada `render`
los rehacía todos: retocar una marca de un tramo, o repetir el 4:5 que falló, costaba el video entero (≈ 15 min). Ahora
cada tramo se guarda por su HUELLA:

    render3d/<formato>/tramos/<huella>.mp4     un tramo ya grabado (o `placa-<huella>.mp4`: la placa de Blender de un tramo)
    render3d/<formato>/tramos/indice.json      {tramos: {huella: {id, cuadros, …}}, placas: {…}, final: {huella, cuadros, bytes}}

La huella es el sha1 de TODO lo que llega al renderizador para ese tramo y ese formato (la receta de mesa_tramos.huella):
el proyecto de HyperFrames recién escrito por maqueta3d.escribir_proyecto (index.html lleva dentro plantilla.html, capa.css
y los clips; assets/ lleva datos.js = la sub-maqueta de `partir()` ya resuelta para ese formato —con lo que estilos.json y
el set le dan—, motor.js o placa.js, capa.js, los módulos y el set que ESE tramo usa, three.js, GSAP y las fuentes), más
la versión de HyperFrames, los parámetros del render (fps, crf, calidad) y, en un tramo de Blender, lo que entra a la
placa (`huella_placa`). Cambiar una marca de un tramo cambia solo su huella; cambiar motor.js las cambia todas; un caption
(que vive en guion.json) no cambia ninguna.

`final` anota con qué huella se hizo render3d/<formato>/video.mp4: si es la misma y el archivo sigue ahí con sus cuadros,
el formato entero ya está hecho (repetir `render` tras fallar el 4:5 no rehace el 9:16).

Solo biblioteca estándar; lo usan scripts/maqueta3d.py y scripts/maqueta_tramos.py. Ningún píxel cambia por la caché.
"""
import contextlib
import hashlib
import json
import os
import subprocess
import threading

import versiones as VS

ESQUEMA = 1                 # sube si cambia QUÉ se guarda o cómo se graba un tramo sin que cambie nada de lo que entra a la huella
INDICE = "indice.json"
CALIDAD = "delivery"        # --quality de HyperFrames en todo render de la maqueta (lo que decide el preset de x264)
FUERA = ("placa.mp4", "placa")   # de assets/: la placa llega después de escribir el proyecto; entra a la huella por `extra`
_CERROJO = threading.RLock()     # m578, m580: con tramos en paralelo (o la placa de Blender adelantada) varios hilos anotan a la vez


@contextlib.contextmanager
def cerrojo():
    """Leer, cambiar y guardar el índice sin que otro hilo del mismo render lo pise (cada formato tiene su caché)."""
    with _CERROJO:
        yield


def sha_archivo(ruta, h=None):
    h = h or hashlib.sha1()
    with open(ruta, "rb") as f:
        for bloque in iter(lambda: f.read(1 << 20), b""):
            h.update(bloque)
    return h


def sha_de(*xs):
    """sha1 (hex) de una lista de valores: cada uno como texto (los dict y las listas, como JSON con las claves en orden)."""
    h = hashlib.sha1()
    for x in xs:
        if isinstance(x, (dict, list, tuple)):
            x = json.dumps(x, ensure_ascii=False, sort_keys=True, separators=(",", ":"), default=str)
        h.update(str(x).encode("utf-8"))
        h.update(b"\0")
    return h.hexdigest()


def archivos_proyecto(proy):
    """Lo que HyperFrames lee de un proyecto de la maqueta: index.html y assets/ entero (menos la placa) → rutas relativas, en orden."""
    out = ["index.html"] if os.path.isfile(os.path.join(proy, "index.html")) else []
    A = os.path.join(proy, "assets")
    for base, dirs, nombres in os.walk(A):
        if base == A:
            dirs[:] = [d for d in dirs if d not in FUERA]
            nombres = [n for n in nombres if n not in FUERA]
        dirs.sort()
        out += [os.path.relpath(os.path.join(base, n), proy) for n in sorted(nombres)]
    return out


def huella_proyecto(proy, *extra):
    """La huella de un render: el proyecto recién escrito (`archivos_proyecto`, nombre y contenido), la versión de
    HyperFrames, el esquema de esta caché y `extra` (formato, fps, crf, calidad, la huella de la placa…)."""
    h = hashlib.sha1()

    def mas(*xs):
        for x in xs:
            h.update(str(x).encode("utf-8"))
            h.update(b"\0")
    mas("maqueta_cache", ESQUEMA, VS.HF_VERSION, CALIDAD, *extra)
    for rel in archivos_proyecto(proy):
        mas(rel.replace(os.sep, "/"))
        sha_archivo(os.path.join(proy, rel), h)
        h.update(b"\0")
    return h.hexdigest()


def cuadros(ruta):
    """Los cuadros de un mp4, por paquetes (sin decodificar); -1 si no existe o no se puede leer."""
    if not os.path.isfile(ruta):
        return -1
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", ruta],
                       capture_output=True, text=True)
    try:
        return int(r.stdout.strip().split(",")[0])
    except ValueError:
        return -1


def carpeta(proy):
    """Dónde va la caché de un proyecto: render3d/<formato>/proyecto → render3d/<formato>/tramos (al lado: `entregar` borra
    las dos); cualquier otro proyecto (una pieza, una prueba) → <proyecto>/tramos."""
    proy = os.path.abspath(proy)
    return os.path.join(os.path.dirname(proy), "tramos") if os.path.basename(proy) == "proyecto" else os.path.join(proy, "tramos")


def leer(cache):
    try:
        with open(os.path.join(cache, INDICE), encoding="utf-8") as f:
            idx = json.load(f)
    except (OSError, ValueError):
        idx = {}
    if not isinstance(idx, dict) or idx.get("esquema") != ESQUEMA:
        idx = {"esquema": ESQUEMA}
    for k in ("tramos", "placas"):
        if not isinstance(idx.get(k), dict):
            idx[k] = {}
    return idx


def guardar(cache, idx):
    os.makedirs(cache, exist_ok=True)
    tmp = os.path.join(cache, INDICE + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(idx, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")
    os.replace(tmp, os.path.join(cache, INDICE))


def ruta(cache, huella, clase="tramos"):
    return os.path.join(cache, ("placa-%s.mp4" if clase == "placas" else "%s.mp4") % huella)


def vigente(cache, huella, clase="tramos"):
    """¿Está guardado y entero lo de esa huella? (el archivo existe y tiene los cuadros que se anotaron al grabarlo) → su
    entrada del índice, o None."""
    e = leer(cache)[clase].get(huella)
    if not isinstance(e, dict) or int(e.get("cuadros") or 0) <= 0:
        return None
    return e if cuadros(ruta(cache, huella, clase)) == int(e["cuadros"]) else None


def anotar(cache, huella, clase="tramos", **datos):
    """Deja en el índice lo recién grabado (su archivo ya está en `ruta`). → la entrada."""
    n = cuadros(ruta(cache, huella, clase))
    with cerrojo():
        idx = leer(cache)
        idx[clase][huella] = dict(datos, cuadros=n)
        guardar(cache, idx)
        return idx[clase][huella]


def final_vigente(cache, huella, final):
    """¿`final` es el video que se hizo con esa huella? (anotado, el archivo sigue ahí, pesa lo mismo y tiene sus cuadros)"""
    e = leer(cache).get("final")
    if not isinstance(e, dict) or e.get("huella") != huella or not os.path.isfile(final):
        return False
    return os.path.getsize(final) == e.get("bytes") and cuadros(final) == e.get("cuadros")


def anotar_final(cache, huella, final):
    e = {"huella": huella, "bytes": os.path.getsize(final), "cuadros": cuadros(final)}
    with cerrojo():
        idx = leer(cache)
        idx["final"] = e
        guardar(cache, idx)


def olvidar_final(cache):
    """Antes de rehacer `final`: lo anotado deja de valer (si el render se corta, no queda una nota vieja sobre un archivo nuevo)."""
    with cerrojo():
        if os.path.isfile(os.path.join(cache, INDICE)):
            idx = leer(cache)
            if idx.pop("final", None) is not None:
                guardar(cache, idx)


def podar(cache, vivas):
    """Tras un render que salió bien: lo guardado que este video ya no usa se borra (un tramo retocado deja atrás su versión
    anterior). `vivas` = {"tramos": {huellas}, "placas": {huellas}}. → cuántos archivos borró."""
    if not os.path.isdir(cache):
        return 0
    with cerrojo():
        return _podar(cache, vivas)


def _podar(cache, vivas):
    idx, n = leer(cache), 0
    for clase in ("tramos", "placas"):
        for h in [h for h in idx[clase] if h not in vivas.get(clase, ())]:
            del idx[clase][h]
    guardados = {os.path.basename(ruta(cache, h, c)) for c in ("tramos", "placas") for h in idx[c]}
    for nombre in os.listdir(cache):
        if nombre.endswith(".mp4") and nombre not in guardados:
            try:
                os.remove(os.path.join(cache, nombre))
                n += 1
            except OSError:
                pass
    guardar(cache, idx)
    return n
