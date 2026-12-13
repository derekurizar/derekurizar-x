"""maqueta_paralelo.py — el render de la maqueta 3D EN PARALELO (m578): 2 a la vez por defecto (usuario, 2026-12-12).

La regla del usuario es «render con un solo proceso y uno a la vez» (CLAUDE.md, la mesa de archivo): con varios procesos
de Chrome en UN render el video tiembla. Esto no la cambia: cada render de HyperFrames sigue con `--workers 1` (un solo
Chrome, el que da cuadros quietos); lo que se abre es que VARIOS de esos renders corran a la vez (los tramos de un video
con varios mundos y los dos formatos) en vez de en fila. Nació apagado (2026-12-01); desde el 2026-12-12 el usuario lo
dejó en 2 por defecto: el piloto dio la mitad del tiempo con los dos mp4 idénticos cuadro a cuadro.

    maqueta3d.py render MAQUETA --dir D --paralelo 3      (o MAQUETA_PARALELO=3; video3d.py render TRABAJO --paralelo 3)

- Sin nada = `DEFECTO` (2). `--paralelo 1` (o `MAQUETA_PARALELO=1`) = en fila, exactamente como antes: ni un cuadro, ni
  un orden, ni un candado cambian. Más de 2 solo si se pide (con 3, un tramo de mapa no sale idéntico: m633).
- Con N > 1 el lote toma UNA vez el turno de HyperFrames (el mismo `render.lock` que usa `hyperframes render`: otra sesión
  que quiera renderizar espera a que el lote termine, como esperaba a un render suelto) y sus hijos corren con
  `HYPERFRAMES_RENDER_LOCK=off` (si no, se esperarían entre ellos). A lo más N renders de HyperFrames a la vez en todo el
  lote (`hueco`); los dos formatos a la vez y, dentro de cada uno, los tramos que falten.
- La placa de Blender NO es HyperFrames: no cuenta en N (m580 la adelanta siempre; maqueta_tramos.renderizar).
- El vigía (m370) sigue en cada render; su registro dice el mayor hueco sin un cuadro nuevo (`hueco_max_s`), para ver si
  la carga de los demás lo acerca a su umbral.
Las medidas del piloto (tiempo en fila frente a paralelo, cuadros idénticos) y la decisión: referencias/flujo-video3d.md
«Un render a la vez». Solo biblioteca estándar.
"""
import contextlib
import json
import os
import threading
import time

ENV = "MAQUETA_PARALELO"
DEFECTO = 2                # usuario, 2026-12-12: 2 a la vez sin pedirlo; 1 = en fila
MAXIMO = 4                 # más de 4 Chrome con WebGL a la vez no rinde más en la Mac de 14 núcleos (y aprieta la memoria)
ENV_CANDADO = "HYPERFRAMES_RENDER_LOCK"
_SEM = {"s": None, "n": 1}


def cuantos(valor=None):
    """Cuántos renders de HyperFrames a la vez: `valor` (--paralelo) o $MAQUETA_PARALELO; sin ninguno (o con algo que no
    es un número), DEFECTO; 1 (o menos) = en fila."""
    if valor is None:
        valor = os.environ.get(ENV)
    if valor is None or str(valor).strip() == "":
        return DEFECTO
    try:
        n = int(valor)
    except (TypeError, ValueError):
        return DEFECTO
    return max(1, min(MAXIMO, n))


def activo():
    return _SEM["n"] > 1


def n_activo():
    """Los renders a la vez del lote en curso (1 fuera de un lote)."""
    return _SEM["n"]


@contextlib.contextmanager
def hueco():
    """Alrededor de cada render de HyperFrames: con el paralelo encendido espera un hueco (a lo más N a la vez); apagado, nada."""
    s = _SEM["s"]
    if s is None:
        yield
        return
    with s:
        yield


def ruta_candado():
    """El candado de HyperFrames (su renderLockPath): $HYPERFRAMES_CACHE_DIR/locks/render.lock o ~/.cache/hyperframes/locks/render.lock."""
    base = os.environ.get("HYPERFRAMES_CACHE_DIR")
    base = os.path.abspath(base) if base else os.path.join(os.path.expanduser("~"), ".cache", "hyperframes")
    return os.path.join(base, "locks", "render.lock")


def _vivo(pid):
    try:
        os.kill(int(pid), 0)
        return True
    except PermissionError:
        return True
    except (OSError, ValueError, TypeError):
        return False


def _leer(ruta):
    try:
        with open(ruta, encoding="utf-8") as f:
            d = json.load(f)
        return d if isinstance(d, dict) else None
    except (OSError, ValueError):
        return None


def _crear(ruta, contenido):
    """Crea `ruta` solo si no existe, de un golpe (un temporal enlazado: quien lo lea nunca lo ve a medias). → bool."""
    tmp = "%s.%d.%d.tmp" % (ruta, os.getpid(), threading.get_ident())
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(contenido)
    try:
        os.link(tmp, ruta)
        return True
    except FileExistsError:
        return False
    finally:
        try:
            os.remove(tmp)
        except OSError:
            pass


def tomar_turno(proyecto, ruta=None, avisar=print, espera=1.0, limite=None):
    """Toma el turno de HyperFrames con el formato de su candado ({pid, command, startedAt, project}; sin `identity`:
    HyperFrames entonces solo mira que el pid siga vivo). Si lo tiene otro proceso vivo, espera (lo dice una vez); si el
    dueño ya murió, lo retira como hace HyperFrames (con un `.break` para no pisarse con otro que también lo retire).
    → el registro escrito (para soltarlo), o None si pasó `limite` segundos esperando."""
    ruta = ruta or ruta_candado()
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    yo = {"pid": os.getpid(), "command": "render", "startedAt": int(time.time() * 1000), "project": proyecto}
    t0, dicho = time.time(), None
    while True:
        if _crear(ruta, json.dumps(yo)):
            return yo
        h = _leer(ruta)
        if h and _vivo(h.get("pid")):
            if dicho != h.get("pid"):
                avisar("paralelo: esperando el render de otra sesión (pid %s, %s) para tomar el turno de HyperFrames" % (h.get("pid"), h.get("project")))
                dicho = h.get("pid")
            if limite is not None and time.time() - t0 > limite:
                return None
            time.sleep(espera)
            continue
        rompe = ruta + ".break"
        if _crear(rompe, json.dumps(yo)):
            try:
                if _leer(ruta) == h:       # sigue siendo el mismo dueño muerto (o el mismo archivo ilegible)
                    try:
                        os.remove(ruta)
                    except OSError:
                        pass
            finally:
                try:
                    os.remove(rompe)
                except OSError:
                    pass
        else:
            time.sleep(espera)


def soltar_turno(yo, ruta=None):
    ruta = ruta or ruta_candado()
    if yo and _leer(ruta) == yo:
        try:
            os.remove(ruta)
        except OSError:
            pass


@contextlib.contextmanager
def lote(n, proyecto, avisar=print):
    """Todo el render en paralelo: con n > 1 toma el turno de HyperFrames, apaga el candado en los hijos y abre n huecos;
    con n ≤ 1 no hace nada (en fila, como siempre)."""
    if n <= 1 or _SEM["s"] is not None:
        yield
        return
    yo = tomar_turno(proyecto, avisar=avisar)
    antes = os.environ.get(ENV_CANDADO)
    os.environ[ENV_CANDADO] = "off"
    _SEM["s"], _SEM["n"] = threading.BoundedSemaphore(n), n
    try:
        yield
    finally:
        _SEM["s"], _SEM["n"] = None, 1
        if antes is None:
            os.environ.pop(ENV_CANDADO, None)
        else:
            os.environ[ENV_CANDADO] = antes
        soltar_turno(yo)


def en_lote(fn, items, n):
    """fn(item) → código (0 ok) para cada item. n ≤ 1: en fila y se detiene en la primera falla (como siempre); n > 1: a la
    vez (a lo más n), y una falla cancela lo que no empezó. → [código por item, en el orden de items; None = no corrió]."""
    if n <= 1 or len(items) <= 1:
        out = []
        for x in items:
            out.append(fn(x))
            if out[-1]:
                break
        return out + [None] * (len(items) - len(out))
    import concurrent.futures as CF
    out = [None] * len(items)
    with CF.ThreadPoolExecutor(max_workers=min(n, len(items))) as pool:
        fut = {pool.submit(fn, x): i for i, x in enumerate(items)}
        for f in CF.as_completed(fut):
            try:
                out[fut[f]] = f.result()
            except Exception as ex:   # noqa: BLE001  (un hilo que revienta es una falla de su tramo, no del lote entero)
                print("FALLA paralelo: %s" % ex)
                out[fut[f]] = 1
            if out[fut[f]]:
                for g in fut:
                    g.cancel()
    return out
