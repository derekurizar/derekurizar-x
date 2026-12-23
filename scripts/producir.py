#!/usr/bin/env python3
"""producir.py — la cadena de producción de un video que ya tiene voz, de punta a punta y reanudable.

Antes cada comando tecleaba 6–9 pasos por pieza (y /youtube-long, 9); `producir` existía solo en /historia. Ahora es
uno para todos: cada script lo reenvía aquí (`<flujo>.py producir <TRABAJO>`).

  python3 scripts/<flujo>.py producir <TRABAJO> [--desde PASO] [--hasta PASO] [--todo] [--sin-escucha]
                                                [--borrador] [--solo N] [--render] [--pasos] [--entregar]

Cadenas (según el TRABAJO: `video.json → tipo` y `realizacion`, o `youtube.json`):
  mesa      tiempos → escuchar → plano → grabar → montar → revisar → grabar-4x5 → montar-4x5 → revisar-4x5
  propio    lo mismo sin `plano` (el motor propio: trabajos viejos)
  3d        tiempos → escuchar → render → montar → revisar                        (/video-3d; revisar: las tiras de movimiento)
  largo     armar → plano → grabar → proyecto → revisar                            (/youtube-long)
            y con --render: audio → render → montar   (entre los dos se miran las hojas)

El paso «Plano» lo escribe un Workflow (el realizador), no un script: si el trabajo va en mesa y todavía no tiene
`plano.json`, `producir` **se detiene con código 3**; la sesión lanza el Workflow `plano` (en el largo, `youtube` con
`desde: "plano"`) y repite `producir`, que reanuda ahí. Con `--borrador` (maquetas y `sin-voz`) usa el borrador del
plano y no se detiene.

Reanudación: `<TRABAJO>/producir.json` guarda por paso si terminó bien y la huella de lo que usó (voz, guion, plano).
Al repetir, se salta lo que ya está hecho y sigue igual; si cambió la voz, el guion o el plano, rehace desde el primer
paso que dependía de eso. `--todo` rehace todo; `--desde` y `--hasta` acotan; `--pasos` solo lista la cadena.

El `render` de /video-3d (m576) depende de lo que de verdad entra al render: `maqueta.json`. Si `tiempos` se repite (un
caption retocado cambia guion.json) y deja la misma maqueta, el render ya hecho VALE y no se repite (≈ 15 min menos);
`--desde render` o `--todo` lo fuerzan, y aun así cada tramo y cada formato ya grabados con lo mismo salen de la caché
(scripts/maqueta_cache.py): si falló el 4:5, repetir no rehace el 9:16.

`--entregar` (m592; solo /video-3d): con la cadena completa sigue con lo que antes eran cuatro comandos a mano:
`video3d.py entregar` → `memoria.py --video3d <entrega>` → `costo.py --registrar --pieza video3d-<slug> --flujo video3d
--trabajo <TRABAJO> --entrega <entrega>` → `validate.py`. Se detiene en el primero que falle; repetirlo vuelve a correr
los cuatro (cada uno reemplaza lo suyo). Nunca en una maqueta, en smoke ni con voz falsa (regla de oro 7): ahí no
entrega ni registra nada y sale 1.

`<TRABAJO>/producir.log` (m590): una línea JSON por paso corrido de verdad ({paso, inicio, fin, segundos, codigo}), sin
borrar las de corridas anteriores; `costo.py --registrar` las suma a los minutos activos de la pieza.

Suelto (m1045): el render de los dos formatos pasa de 10 minutos, y una herramienta que lanza `producir` con tope lo
mata a medias (el 4:5 de una historia se cortó al 40 %). `--suelto` lanza la misma cadena desprendida del proceso que la
pide: escribe su salida en `<TRABAJO>/producir.salida.txt`, su pid en `producir.pid` y, al terminar, su código en
`producir.fin`. `--esperar [SEG]` (por defecto 540 s, bajo el tope de la herramienta) espera a que termine e imprime
el final de la salida con el código de la cadena; si sigue corriendo al acabar la espera, dice en qué va y sale 4:
se repite `--esperar`. Con una cadena suelta ya corriendo, otro `--suelto` no lanza una segunda (un render a la vez).

Códigos: 0 hecho · 1 un paso falló (dice cuál) · 2 uso incorrecto · 3 pausa: falta el plano · 4 sigue corriendo (--esperar).
"""
import argparse
import datetime
import hashlib
import json
import os
import subprocess
import sys
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS = os.path.join(RAIZ, "scripts")
PAUSA = 3
SCRIPT_DE = {"historia": "historia.py", "explica": "explica.py", "sabias": "sabias.py", "congreso": "congreso.py", "video3d": "video3d.py",
             "express_historia": "express_historia.py"}
ESTADO = "producir.json"
BITACORA = "producir.log"   # m590: una línea JSON por paso corrido (lo lee scripts/costo.py: los minutos activos de la pieza)


def leer(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def rel(p):
    return os.path.relpath(os.path.abspath(p), RAIZ)


def clase_de(trabajo):
    """(clase, estado): «largo» si es un TRABAJO de /youtube-long; si no, «3d», «mesa» o «propio» según su video.json."""
    if os.path.exists(os.path.join(trabajo, "youtube.json")):
        return "largo", leer(os.path.join(trabajo, "youtube.json"))
    if os.path.exists(os.path.join(trabajo, "video3d.json")):   # /video-3d guarda su estado aparte
        return "3d", dict(leer(os.path.join(trabajo, "video3d.json")), tipo="video3d")
    vj = os.path.join(trabajo, "video.json")
    if not os.path.exists(vj):
        return None, {}
    st = leer(vj)
    if st.get("tipo") == "video3d":
        return "3d", st
    return ("mesa" if st.get("realizacion") == "mesa" else "propio"), st


def script_de(clase, st):
    """El script del flujo: sus `tiempos` son propios; lo demás lo reenvía a video.py."""
    if clase == "largo":
        return "youtube.py"
    return SCRIPT_DE.get(st.get("tipo"), "video.py")


def paso(pid, script, args, depende, etiqueta=None, vale=False):
    """`vale`: el paso no se repite solo porque uno anterior se repitió: si terminó bien y lo que usa (`depende`) no
    cambió, lo hecho vale (m576: el render 3D, que depende de maqueta.json)."""
    return {"id": pid, "cmd": [script] + list(args), "depende": tuple(depende), "etiqueta": etiqueta or pid, "vale": bool(vale)}


def cadena(clase, st, trabajo, a):
    """Los pasos, en orden: [{id, cmd: [script, subcomando, …], depende: (voz|guion|plano, …)}]."""
    T, s = rel(trabajo), script_de(clase, st)
    if clase == "largo":
        if a.render:
            return [paso("audio", s, ["audio", T], ("guion", "plano")), paso("render", s, ["render", T], ("guion", "plano")),
                    paso("montar", s, ["montar", T], ("guion", "plano"))]
        return [paso("armar", s, ["armar", T], ("voz", "guion")),
                paso("plano", s, ["plano", T, "--check", "--hoja"] + (["--borrador"] if a.borrador else []), ("voz", "guion", "plano")),
                paso("grabar", s, ["grabar", T], ("voz", "guion", "plano")), paso("proyecto", s, ["proyecto", T], ("voz", "guion", "plano")),
                paso("revisar", s, ["revisar", T], ("voz", "guion", "plano"))]
    c = [paso("tiempos", s, ["tiempos", T], ("voz", "guion"))]
    if not a.sin_escucha:
        c.append(paso("escuchar", s, ["escuchar", T], ("voz", "guion")))
    if clase == "3d":
        # revisar (el estándar de lo 3D, 2026-12-12): las tiras de movimiento del mp4 ya montado, que se MIRAN antes de entregar
        return c + [paso("render", s, ["render", T], ("maqueta",), vale=True), paso("montar", s, ["montar", T], ("voz", "guion", "maqueta")),
                    paso("revisar", s, ["revisar", T], ("voz", "guion", "maqueta"))]
    dep = ("voz", "guion", "plano") if clase == "mesa" else ("voz", "guion")
    if clase == "mesa":
        c.append(paso("plano", s, ["plano", T, "--check", "--hoja"] + (["--borrador"] if a.borrador else []), dep))
    solo = ["--solo", str(a.solo)] if a.solo else []
    for sufijo, fmt in (("", []), ("-4x5", ["--formato", "4:5"])):
        c += [paso("grabar" + sufijo, s, ["grabar", T] + fmt + solo, dep), paso("montar" + sufijo, s, ["montar", T] + fmt, dep),
              paso("revisar" + sufijo, s, ["revisar", T] + fmt, dep)]
    return c


def _sha(rutas):
    h = hashlib.sha1()
    for r in rutas:
        if os.path.isfile(r):
            h.update(os.path.basename(r).encode())
            with open(r, "rb") as f:
                for bloque in iter(lambda: f.read(1 << 20), b""):
                    h.update(bloque)
    return h.hexdigest()[:16]


def huellas(clase, trabajo):
    """Lo que cada paso usa: si cambia, lo hecho con la versión anterior ya no vale."""
    j = lambda *x: os.path.join(trabajo, *x)   # noqa: E731
    audio = j("nuevas", "audio") if clase == "largo" else j("audio")
    # la voz de la pausa de anuncio (voz_900_r.mp3, scripts/anuncio.py) no es voz del guion: inyectar un anuncio no rehace `tiempos`
    voces = sorted(os.path.join(audio, f) for f in (os.listdir(audio) if os.path.isdir(audio) else []) if f.endswith(".mp3") and f != "voz_900_r.mp3")
    guion = [j("montaje.json")] if clase == "largo" else [j("guion.json"), j("locucion.json")]
    return {"voz": _sha(voces), "guion": _sha(guion), "plano": _sha([j("plano.json")]),
            "maqueta": _sha([j("maqueta.json")])}   # m576: lo que entra al render de /video-3d (lo escribe `tiempos`)


def falta_plano(clase, st, trabajo, a):
    """¿Hay que parar a que el realizador escriba el plano? Solo en mesa o en el largo, sin plano.json, y no en una
    maqueta ni con --borrador (ahí el script usa el borrador)."""
    if clase not in ("mesa", "largo") or a.borrador or st.get("fixture"):
        return False
    if os.path.exists(os.path.join(trabajo, "plano.json")):
        return False
    # el largo trae un plano por capítulo (plano_<N>.json), que `youtube.py plano` une en plano.json
    return not (clase == "largo" and any(f.startswith("plano_") and f.endswith(".json") for f in os.listdir(trabajo)))


def desde_donde(pasos, estado, H, a):
    """Índice del primer paso que hay que correr: el de --desde; con --todo, el primero; si no, el primero que no
    terminó bien o cuya huella guardada ya no es la de ahora."""
    ids = [p["id"] for p in pasos]
    if a.desde:
        return ids.index(a.desde)
    if a.todo:
        return 0
    hechos = estado.get("pasos") or {}
    for k, p in enumerate(pasos):
        e = hechos.get(p["id"]) or {}
        if not e.get("ok") or any((e.get("huellas") or {}).get(d) != H[d] for d in p["depende"]):
            return k
    return len(pasos)


def ejecutar(cmd):
    """Un paso en su propio proceso. → código de salida."""
    return subprocess.run([sys.executable, os.path.join(SCRIPTS, cmd[0])] + cmd[1:], cwd=RAIZ).returncode


def reponer_anuncio(trabajo, decir):
    """`tiempos` vuelve a escribir escenas.json sin la pausa de anuncio: si el usuario la pidió (video.json → anuncio), se
    repone en el mismo sitio (scripts/anuncio.py). → código de salida."""
    vj = os.path.join(trabajo, "video.json")
    an = (leer(vj).get("anuncio") if os.path.exists(vj) else None) or {}
    if not an.get("marca") or leer(vj).get("tipo") == "video3d":   # en /video-3d el anuncio vive en el estado: `tiempos` no lo borra
        return 0
    import anuncio as AN
    c, m = AN.inyectar(trabajo, an["marca"], an.get("plantilla"), None, bool(an.get("sin_aprobar")))
    decir(("FALLA  " if c else "anuncio: ") + m)
    return c


def guardar(trabajo, estado):
    with open(os.path.join(trabajo, ESTADO), "w", encoding="utf-8") as f:
        json.dump(estado, f, ensure_ascii=False, indent=1)


def cronometrar(trabajo, pid, cmd, ejecutar):
    """Corre un paso y deja su línea en <TRABAJO>/producir.log (m590): cuánto tardó de verdad, aunque después se rehaga.
    → código de salida."""
    inicio, t0 = datetime.datetime.now().astimezone(), time.time()
    rc = ejecutar(cmd)
    fin = datetime.datetime.now().astimezone()
    try:
        with open(os.path.join(trabajo, BITACORA), "a", encoding="utf-8") as f:
            f.write(json.dumps({"paso": pid, "inicio": inicio.isoformat(timespec="seconds"), "fin": fin.isoformat(timespec="seconds"),
                                "segundos": round(time.time() - t0, 1), "codigo": rc}, ensure_ascii=False) + "\n")
    except OSError:
        pass   # la bitácora es una medida: que no se pueda escribir no detiene la producción
    return rc


def voz_real(trabajo):
    """¿La voz del TRABAJO es la de ElevenLabs? (audio/creditos.json con un total > 0; la voz falsa no lo deja)."""
    cred = os.path.join(trabajo, "audio", "creditos.json")
    try:
        return bool(os.path.exists(cred) and (leer(cred).get("total") or 0) > 0)
    except (ValueError, OSError):
        return False


def no_se_entrega(clase, st, trabajo):
    """m592 · por qué `--entregar` no puede correr en este TRABAJO (None si puede). Regla de oro 7: una maqueta, una
    corrida smoke o un video con voz falsa no se entregan ni se registran en memoria/."""
    if clase != "3d":
        return "--entregar es de /video-3d (video3d.json); los demás flujos entregan con el paso de su comando"
    if st.get("modo") == "encargo":
        return "es un video de cliente (/videos-comprados): se entrega con encargo.py revision y final, y nunca entra a memoria/"
    partes = os.path.abspath(trabajo).split(os.sep)
    if st.get("fixture") or st.get("smoke") or any(x.startswith("_fixture") for x in partes):
        return "este TRABAJO es una maqueta de prueba (fixture o smoke): no se entrega ni se registra en memoria/ (regla de oro 7)"
    if not voz_real(trabajo):
        return "este TRABAJO lleva voz falsa (sin audio/creditos.json): no se entrega ni se registra en memoria/ (regla de oro 7)"
    return None


def entregar_3d(trabajo, ejecutar, decir):
    """m592 · la entrega de /video-3d encadenada: entregar → memoria → costo → validate. → código de salida."""
    T = rel(trabajo)
    pasos = [("entregar", lambda st: ["video3d.py", "entregar", T]),
             ("memoria", lambda st: ["memoria.py", "--video3d", st["ruta"]]),
             ("costo", lambda st: ["costo.py", "--registrar", "--pieza", "video3d-" + st["slug"], "--flujo", "video3d", "--trabajo", T, "--entrega", st["ruta"]]),
             ("validate", lambda st: ["validate.py"])]
    for k, (pid, armar) in enumerate(pasos):
        st = leer(os.path.join(trabajo, "video3d.json"))
        if pid != "entregar" and not st.get("ruta"):
            decir("FALLA  producir --entregar: `entregar` no dejó la carpeta de entrega en video3d.json → ruta")
            return 1
        cmd = armar(st)
        decir("── entrega %d/%d · %s" % (k + 1, len(pasos), " ".join([cmd[0]] + cmd[1:])))
        rc = cronometrar(trabajo, "entrega-" + pid, cmd, ejecutar)
        if rc:
            decir("FALLA  producir --entregar se detuvo en «%s» (exit %d): corrige y repite `producir --entregar` (vuelve a correr "
                  "la entrega; cada paso reemplaza lo suyo)" % (pid, rc))
            return 1
    decir("entregado y registrado: %s · falta el reporte (y publicar, que es del usuario)" % leer(os.path.join(trabajo, "video3d.json")).get("ruta"))
    return 0


def _decir(m):
    print(m, flush=True)   # en orden con la salida de cada paso, también redirigido


def correr(trabajo, a, ejecutar=ejecutar, decir=_decir):
    trabajo = os.path.abspath(trabajo)
    clase, st = clase_de(trabajo)
    if not clase:
        decir("ERROR: %s no tiene video.json, video3d.json ni youtube.json: no es un TRABAJO de video" % rel(trabajo))
        return 2
    pasos = cadena(clase, st, trabajo, a)
    ids = [p["id"] for p in pasos]
    for bandera, valor in (("--desde", a.desde), ("--hasta", a.hasta)):
        if valor and valor not in ids:
            decir("ERROR: %s %s no es un paso de esta cadena (%s)" % (bandera, valor, " → ".join(ids)))
            return 2
    if a.pasos:
        decir("%s · %s: %s%s" % (rel(trabajo), clase, " → ".join(ids), " → entregar → memoria → costo → validate" if getattr(a, "entregar", False) and clase == "3d" else ""))
        return 0
    if clase == "3d":   # m593: si el motor o un módulo de la maqueta cambió desde su huella (modulos.json), se dice (no falla)
        import maqueta_huella as HU
        cambios_huella = HU.avisos(trabajo)
        for x in cambios_huella:
            decir(x)
        os.environ["HUELLA_DICHA"] = "1"   # `render` y `entregar` no lo repiten
        # m821: un video YA ENTREGADO no se vuelve a producir a ciegas con un motor, un módulo, un estilo o un set distinto
        # del que tenía al entregarse (usuario, 2026-12-01: «no hay que cambiar ningún video existente»)
        if cambios_huella and st.get("estado") == "listo" and st.get("ruta") and not getattr(a, "aceptar", False):
            decir("FALLA m821 · este TRABAJO ya está entregado (%s) y lo que lo dibuja cambió desde entonces. Mira si la imagen cambió: "
                  "`python3 scripts/pruebas/entregados_estables.py mp4 --solo %s`; si sale igual o el cambio vale, repite con --aceptar"
                  % (st["ruta"], os.path.basename(st["ruta"])))
            return 1
    if getattr(a, "entregar", False):
        if a.hasta:
            decir("ERROR: --entregar no va con --hasta: la entrega necesita la cadena completa")
            return 2
        motivo = no_se_entrega(clase, st, trabajo)
        if motivo:   # antes de correr nada: una maqueta se produce sin --entregar
            decir("%s --entregar: %s" % ("ERROR:" if clase != "3d" else "FALLA ", motivo))
            return 2 if clase != "3d" else 1
    ep = os.path.join(trabajo, ESTADO)
    estado = leer(ep) if os.path.exists(ep) else {}
    if estado.get("clase") != clase or estado.get("render") != bool(a.render):
        estado = {"clase": clase, "render": bool(a.render), "pasos": {}}
    k0 = desde_donde(pasos, estado, huellas(clase, trabajo), a)
    antes = dict(estado.get("pasos") or {})   # lo hecho al empezar: un paso que `vale` se conserva aunque uno anterior se repita
    fin = ids.index(a.hasta) if a.hasta else len(pasos) - 1
    if k0 > fin:
        decir("producir: nada que hacer en %s (%s ya está hecho con esta voz, este guion y este plano; --todo lo rehace)"
              % (rel(trabajo), " → ".join(ids[:fin + 1])))
        return entregar_3d(trabajo, ejecutar, decir) if getattr(a, "entregar", False) else 0
    if k0:
        decir("producir: ya hecho %s · reanuda en «%s»" % (" → ".join(ids[:k0]), ids[k0]))
    for k in range(k0, fin + 1):
        p = pasos[k]
        if p["id"] == "plano" and falta_plano(clase, st, trabajo, a):
            guardar(trabajo, estado)
            wf = ('Workflow({ name: "youtube", args: { trabajo: "%s", desde: "plano", capitulos: N } })' if clase == "largo"
                  else 'Workflow({ name: "plano", args: { trabajo: "%s" } })') % rel(trabajo)
            decir("PAUSA (código 3): falta el paso «Plano». Lanza %s y repite `producir`: reanuda aquí. "
                  "(En una maqueta o con sin-voz: --borrador.)" % wf)
            return PAUSA
        if p["vale"] and k > k0 and not a.todo:
            e, H = antes.get(p["id"]) or {}, huellas(clase, trabajo)
            if e.get("ok") and all((e.get("huellas") or {}).get(d) == H[d] for d in p["depende"]):
                decir("── %d/%d · %s: ya hecho con %s y no cambió · no se repite (--desde %s lo fuerza)"
                      % (k + 1, len(pasos), p["id"], " y ".join("esta " + d if d != "guion" else "este guion" for d in p["depende"]), p["id"]))
                estado["pasos"][p["id"]] = e
                guardar(trabajo, estado)
                continue
        decir("── %d/%d · %s" % (k + 1, len(pasos), " ".join(p["cmd"][1:2] + p["cmd"][3:])))
        rc = cronometrar(trabajo, p["id"], p["cmd"], ejecutar)
        if rc == 0 and p["id"] == "tiempos":
            rc = reponer_anuncio(trabajo, decir)
        H = huellas(clase, trabajo)   # después de correr: `tiempos` y `armar` no cambian la voz ni el guion, pero el plano puede nacer en su paso
        estado["pasos"][p["id"]] = {"ok": rc == 0, "codigo": rc, "huellas": {d: H[d] for d in p["depende"]},
                                    "cuando": datetime.datetime.now().isoformat(timespec="seconds")}
        for q in pasos[k + 1:]:   # lo que viene después se hizo con lo de antes: ya no vale
            estado["pasos"].pop(q["id"], None)
        guardar(trabajo, estado)
        if rc:
            decir("FALLA  producir se detuvo en «%s» (exit %d): corrige y repite `producir` (reanuda en ese paso)" % (p["id"], rc))
            return 1
    if fin < len(pasos) - 1:
        decir("producir: hecho hasta «%s»; falta %s" % (ids[fin], " → ".join(ids[fin + 1:])))
    elif clase == "largo" and not a.render:
        decir("producir: armado y revisado; mira las hojas y sigue con `producir --render` (audio → render → montar)")
    elif getattr(a, "entregar", False):
        decir("producido: %s/salida · sigue la entrega" % rel(trabajo))
        return entregar_3d(trabajo, ejecutar, decir)
    else:
        decir("producido: %s/salida · falta entregar%s" % (rel(trabajo), " (`producir --entregar` encadena entregar, memoria, costo y validate)" if clase == "3d" else ""))
    return 0


def argumentos(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("trabajo")
    ap.add_argument("--desde", help="empieza en este paso (aunque los anteriores no consten)")
    ap.add_argument("--hasta", help="se detiene tras este paso")
    ap.add_argument("--todo", action="store_true", help="rehace toda la cadena")
    ap.add_argument("--sin-escucha", dest="sin_escucha", action="store_true", help="salta `escuchar` (V11)")
    ap.add_argument("--borrador", action="store_true", help="usa el borrador del plano (maquetas y sin-voz): no se detiene a esperar al realizador")
    ap.add_argument("--solo", help="pasa --solo N a `grabar`")
    ap.add_argument("--render", action="store_true", help="/youtube-long: la segunda mitad (audio → render → montar)")
    ap.add_argument("--pasos", action="store_true", help="lista la cadena de este TRABAJO y sale")
    ap.add_argument("--suelto", action="store_true", help="lanza la cadena desprendida de quien la pide (el render pasa de 10 min): salida en "
                    "producir.salida.txt; se espera con --esperar")
    ap.add_argument("--esperar", nargs="?", type=int, const=540, metavar="SEG", help="espera a la cadena suelta (por defecto 540 s): imprime el final "
                    "de su salida y sale con su código; 4 si sigue corriendo")
    ap.add_argument("--aceptar", action="store_true", help="/video-3d (m821): produce un TRABAJO ya entregado aunque el motor, un módulo, "
                    "un estilo o un set haya cambiado desde su entrega")
    ap.add_argument("--entregar", action="store_true", help="/video-3d: con la cadena completa, entregar → memoria.py --video3d → costo.py --registrar → "
                    "validate.py (m592); nunca en una maqueta, en smoke ni con voz falsa")
    return ap.parse_args(argv)


SALIDA, PID, FIN = "producir.salida.txt", "producir.pid", "producir.fin"


def _vivo(pid):
    try:
        os.kill(pid, 0)
    except (OSError, ValueError, TypeError):
        return False
    return True


def suelta(trabajo):
    """El pid de la cadena suelta que sigue corriendo en este TRABAJO, o None."""
    try:
        pid = int(open(os.path.join(trabajo, PID)).read().split()[0])
    except (OSError, ValueError, IndexError):
        return None
    return pid if _vivo(pid) else None


def soltar(trabajo, argv):
    """--suelto: la misma cadena, desprendida (sesión propia), con su salida en producir.salida.txt."""
    pid = suelta(trabajo)
    if pid:
        print("ya hay una cadena suelta corriendo en %s (pid %d): espera con `producir %s --esperar`" % (rel(trabajo), pid, rel(trabajo)))
        return 0
    for f in (FIN,):
        if os.path.exists(os.path.join(trabajo, f)):
            os.remove(os.path.join(trabajo, f))
    resto = [x for x in argv if x != "--suelto"]
    salida = open(os.path.join(trabajo, SALIDA), "w", encoding="utf-8")
    p = subprocess.Popen([sys.executable, os.path.abspath(__file__)] + resto, stdout=salida, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                         cwd=RAIZ, start_new_session=True, env=dict(os.environ, PRODUCIR_SUELTO=os.path.abspath(trabajo)))
    with open(os.path.join(trabajo, PID), "w") as f:
        f.write("%d\n" % p.pid)
    print("suelto: pid %d · salida en %s/%s · espera con `producir %s --esperar` (se repite mientras salga 4)" % (p.pid, rel(trabajo), SALIDA, rel(trabajo)))
    return 0


def esperar(trabajo, segundos, dormir=time.sleep):
    """--esperar: hasta que la cadena suelta termine (su código) o pasen `segundos` (4: sigue corriendo)."""
    fin, salida = os.path.join(trabajo, FIN), os.path.join(trabajo, SALIDA)
    if not os.path.exists(os.path.join(trabajo, PID)) and not os.path.exists(fin):
        print("ERROR: no hay una cadena suelta en %s (lánzala con `producir %s --suelto`)" % (rel(trabajo), rel(trabajo)), file=sys.stderr)
        return 2
    limite = time.time() + max(0, segundos)
    while not os.path.exists(fin) and suelta(trabajo) and time.time() < limite:
        dormir(5)
    cola = []
    if os.path.exists(salida):
        with open(salida, encoding="utf-8", errors="replace") as f:
            cola = f.read().split("\n")
    if os.path.exists(fin):
        print("\n".join(cola[-18:]))
        try:
            return int(open(fin).read().strip() or 1)
        except ValueError:
            return 1
    if suelta(trabajo):
        ultimo = next((l for l in reversed(cola) if l.startswith("── ")), cola[-1] if cola else "")
        print("sigue corriendo (pid %d) · va en: %s · repite `producir %s --esperar`" % (suelta(trabajo), ultimo.strip()[:120], rel(trabajo)))
        return 4
    print("\n".join(cola[-18:]))
    print("ERROR: la cadena suelta terminó sin dejar su código (¿la mataron?): repite `producir %s --suelto`, reanuda donde quedó" % rel(trabajo), file=sys.stderr)
    return 1


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    a = argumentos(argv)
    if not os.path.isdir(a.trabajo):
        print("ERROR: no existe %s" % a.trabajo, file=sys.stderr)
        return 2
    trabajo = os.path.abspath(a.trabajo)
    if a.esperar is not None:
        return esperar(trabajo, a.esperar)
    if a.suelto:
        return soltar(trabajo, argv)
    rc = correr(a.trabajo, a)
    if os.environ.get("PRODUCIR_SUELTO") == trabajo:   # la cadena suelta deja su código y suelta el pid
        with open(os.path.join(trabajo, FIN), "w") as f:
            f.write("%d\n" % rc)
        try:
            os.remove(os.path.join(trabajo, PID))
        except OSError:
            pass
    return rc


if __name__ == "__main__":
    sys.exit(main())
