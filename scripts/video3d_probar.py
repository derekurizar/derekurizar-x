"""/video-3d sin probar a ciegas contra el gate (m586, m568). Lo que aquí vive lo llama scripts/video3d.py:

    encuadre TRABAJO --escena N [--clave I] [--ver …] [--desde LADO] [--medir]     cmd_encuadre
    encuadre TRABAJO --mundo ID --ver …                                           (sin guion: un mundo y a qué mirar)
    guion TRABAJO --check --breve [--avisos]                                      cmd_breve
    probar TRABAJO --cambios JSON|ARCHIVO                                         cmd_probar
    aplicar TRABAJO --lote JSON|ARCHIVO                                           cmd_lote (m568: varias operaciones, un solo ajuste)
    cierres TRABAJO [--probar [ID …]] [--usar ID]                                 cmd_cierres

`probar` y `cierres --probar` trabajan en una COPIA ligera del TRABAJO (sus .json, base/ y, de audio/, las palabras y la
voz de cada escena) que se borra al terminar: guion.json, maqueta.json, locucion.json y tiempos.json del TRABAJO no se
tocan. `encuadre` tampoco escribe nada. Las salidas son cortas, para un agente: el veredicto, las fallas agrupadas (una
vez por regla y por cosa, los dos formatos juntos) y el comando listo. Python stdlib.
"""
import contextlib
import copy
import datetime
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

import maqueta_encuadre as EN

CLASES = ("camara", "eventos", "marcas", "cifras", "anotaciones")
CAMBIOS = """formas de cada cambio (--cambios y --lote son una lista JSON de ellas, o un archivo con la lista):
  {"escena": N, "elemento": "camara:1", "set": {"azimut": -60, "dist_m": 70}, "quitar": ["hasta_dice"]}
        lo mismo que `aplicar --escena N --elemento CLASE:I --set … --quitar …` (CLASE: camara, eventos, marcas, cifras,
        anotaciones; `titular` sin índice)
  {"escena": N, "agregar": "marcas", "set": {"texto": "…", "lugar": "…", "dice": "…"}}     un elemento nuevo
  {"escena": N, "elemento": "marcas:0", "borrar": true}                                     quita ese elemento entero
  {"escena": N, "voz": {"cambia": "frase de hoy", "por": "frase nueva"}}                    la frase, la narración y sus anclas
  {"elemento": "mundos.<mundo>.<pieza>", "set": {"claves:2.t": 31.5}, "quitar": ["claves:3"]}   una pieza de un mundo
  {"elemento": "caption", "set": {"tiktok": "…"}}  ·  {"elemento": "portada_t", "set": {"valor": 1.8}}
  {"cierre": "c3"}  ·  {"cierre": {"texto": "…", "final": "…", "anclas": {"frase de hoy": "frase nueva"}, "escena": {…}}}
        un candidato de cierres.json por su id, o un cierre dado (su forma: `video3d.py cierres --help`)
  {"bucle": true}   el encuadre de la primera clave del gancho en la última del cierre (C3D10; lo de `aplicar --sugerir bucle`)
Los cambios se aplican en orden y los gates corren UNA vez, con todos puestos: dos arreglos que solo pasan juntos van en
el mismo lote."""
CIERRES = """un candidato de cierres.json: {id, forma, texto, final, por_que} y, si el cierre cambia lo que se ve:
  "anclas": {"frase de hoy": "frase nueva"}   cada `dice`, `hasta_dice` o `velo_dice` del cierre que cita la frase de hoy pasa a la nueva
  "escena": {"camara": […], "eventos": […], "marcas": […], "velo_dice": "…"}   claves de la escena de cierre que se reemplazan
                                              enteras (null la quita); `n`, `tipo`, `texto` y `final` no van aquí"""


def _py(V3, *args):
    return subprocess.run([sys.executable, os.path.abspath(V3.__file__)] + list(args), cwd=V3.RAIZ, capture_output=True, text=True,
                          env=dict(os.environ, V3D_SIN_MARGEN="1"))   # probar, --lote y cierres miden con el estimado: el margen (VOZ±) es de `guion --check`


def _rel(V3, trabajo):
    r = V3.rel(trabajo)
    return trabajo if r.startswith("..") else r


def _escena(V3, g, n):
    return next((e for e in V3.escenas_de(g) if e.get("n") == n), None)


# ---------- la copia ligera ----------
COPIA_VIEJA_S = 6 * 3600   # m719: una copia que dejó una corrida cortada se borra sola a las 6 h


def limpiar_copias_viejas(ahora=None):
    """Borra las carpetas temporales `v3d-probar-*` de más de COPIA_VIEJA_S (las deja una corrida interrumpida)."""
    import time
    ahora = ahora if ahora is not None else time.time()
    base = tempfile.gettempdir()
    for n in os.listdir(base):
        p = os.path.join(base, n)
        try:
            if n.startswith("v3d-probar-") and os.path.isdir(p) and ahora - os.path.getmtime(p) > COPIA_VIEJA_S:
                shutil.rmtree(p, ignore_errors=True)
        except OSError:
            pass

def copia(V3, trabajo):
    """→ (carpeta temporal que hay que borrar, la copia del TRABAJO dentro de ella, con su mismo nombre)."""
    limpiar_copias_viejas()
    tmp = tempfile.mkdtemp(prefix="v3d-probar-")
    dst = os.path.join(tmp, os.path.basename(trabajo))
    os.makedirs(os.path.join(dst, "audio"))
    for n in sorted(os.listdir(trabajo)):
        if n.endswith(".json") and os.path.isfile(os.path.join(trabajo, n)):
            shutil.copy2(os.path.join(trabajo, n), os.path.join(dst, n))
    if os.path.isdir(os.path.join(trabajo, "base")):
        shutil.copytree(os.path.join(trabajo, "base"), os.path.join(dst, "base"))
    audio = os.path.join(trabajo, "audio")
    for n in sorted(os.listdir(audio)) if os.path.isdir(audio) else []:
        if n.endswith(".json") or re.fullmatch(r"voz_\d+(_r)?\.mp3", n):   # m791: también voz_N_r.mp3 (la voz apretada: sin ella C3D9 cae al estimado)
            shutil.copy2(os.path.join(audio, n), os.path.join(dst, "audio", n))
    return tmp, dst


def con_voz_real(V3, trabajo):
    ruta = os.path.join(trabajo, "tiempos.json")
    return os.path.exists(ruta) and bool(V3.leer(ruta).get("real"))


def correr_gates(V3, trabajo, decir=None):
    """`guion --check` y, si tras él los tiempos siguen siendo los de la voz real, `tiempos` → (rc, líneas, pasos corridos).
    Las rutas de `trabajo` en los mensajes se cambian por `decir` (la del TRABAJO de verdad cuando se mide una copia)."""
    pasos, lineas, rc = [], [], 0
    for paso in (["guion", trabajo, "--check"], ["tiempos", trabajo]):
        if paso[0] == "tiempos" and (rc or not con_voz_real(V3, trabajo)):
            break
        r = _py(V3, *paso)
        pasos.append(paso[0] + (" --check" if paso[0] == "guion" else ""))
        lineas += (r.stdout + r.stderr).splitlines()
        rc = rc or (1 if r.returncode else 0)
    if decir:
        lineas = [l.replace(V3.rel(trabajo), V3.rel(decir)).replace(trabajo, decir) for l in lineas]
    return rc, lineas, pasos


# ---------- la salida breve ----------
RE_FALLA = re.compile(r"^\s*(?:FALLA|ERROR:)\s+(.*)$")
RE_AVISO = re.compile(r"^\s*(?:AVISO|aviso ·)\s+(.*)$")
RE_REGLA = re.compile(r"^(?:\[[^\]]*\]\s*)*((?:[A-Z]+\d*[A-Z]*\d+|\d[A-Z]\d+))\b")
RE_FORMATO = re.compile(r"\s*\[(9:16|4:5|16:9|1:1)\]")
RE_TRAMO = re.compile(r"\s*\[tramo (\d+) «([^»]*)», [\d.]+–[\d.]+ s del video; tiempos del tramo \+([\d.]+)\]")
RE_COMILLAS = re.compile(r"«([^»]*)»")


def clasificar(lineas):
    """Las líneas de los gates → (fallas, avisos): cada una {regla, msg, formatos, tramo (n, id, off) | None, capa}; la misma
    cosa en 9:16 y en 4:5 es UNA entrada con sus dos formatos. Lo que no es FALLA ni AVISO se va."""
    def entradas(patron):
        por = {}
        for l in lineas:
            mo = patron.match(l)
            if not mo:
                continue
            msg = mo.group(1).strip()
            fm = RE_FORMATO.search(msg)
            tr = RE_TRAMO.search(msg)
            capa = "[capa]" in msg
            limpio = RE_FORMATO.sub("", RE_TRAMO.sub("", msg)).replace(" [capa]", "").strip()
            rg = RE_REGLA.match(limpio)
            regla = rg.group(1) if rg else "otras"
            llave = (regla, tr.group(1) if tr else None, EN.sin_medidas(limpio)[:110])
            e = por.setdefault(llave, {"regla": regla, "msg": limpio[len(regla):].strip() if rg else limpio, "formatos": [],
                                       "tramo": (int(tr.group(1)), tr.group(2), float(tr.group(3))) if tr else None, "capa": capa})
            if fm and fm.group(1) not in e["formatos"]:
                e["formatos"].append(fm.group(1))
        return list(por.values())
    fallas = [x for x in entradas(RE_FALLA) if not re.match(r"`?\w+( --check)?`? falla", x["msg"])]
    return fallas, entradas(RE_AVISO)


def marcar(V3, g, clases=("camara",)):
    """Copia del guion con `_enc: [clase, escena, índice]` en cada elemento de esas clases: viaja a la maqueta y dice de qué
    elemento del guion nació cada cosa (un tramo repite su primera clave al abrir: las dos llevan la misma marca)."""
    g2 = copy.deepcopy(g)
    for e in V3.escenas_de(g2):
        for clase in clases:
            for i, o in enumerate(e.get(clase) or []):
                if isinstance(o, dict):
                    o["_enc"] = [clase, e.get("n"), i]
    return g2


def maqueta_marcada(V3, trabajo, g, clases=("camara",)):
    """La maqueta del guion con sus marcas `_enc` → (maqueta, tiempos, real). Con la voz real (y sin cambios en ella) se
    construye con sus segundos, en una copia ligera: `construir` aprieta el audio y el del TRABAJO no se toca.
    ValueError (C3D2, V3, V6) si el guion aún no se puede construir."""
    loc, f3 = V3.locucion_de(g)
    if f3:
        raise ValueError(f3[0])
    loc = {"escenas": loc}
    ruta_loc = os.path.join(trabajo, "locucion.json")
    real = con_voz_real(V3, trabajo) and os.path.exists(ruta_loc)
    if real:
        antes = {x.get("n"): x.get("voz") for x in V3.leer(ruta_loc).get("escenas") or []}
        real = antes == {x.get("n"): x.get("voz") for x in loc["escenas"]}
    g2 = marcar(V3, g, clases)
    if real:
        tmp, dst = copia(V3, trabajo)
        try:
            V3.VD.V20_FALLAS.clear()
            with contextlib.redirect_stdout(io.StringIO()):   # lo que `construir` cuenta de la voz (V16) ya lo dijo `tiempos`
                m, T, _ = V3.construir(dst, g2, loc, real=True)
            return m, T, True
        except ValueError as ex:
            # m825: antes volvía en silencio a los tiempos estimados y los arreglos propuestos se calculaban con otro reloj
            print("AVISO la voz grabada no casa con el guion (%s): los arreglos propuestos se miden con tiempos ESTIMADOS, no con "
                  "la voz real; corre `tiempos` para ver la falla" % str(ex)[:160], file=sys.stderr)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    m, T, _ = V3.construir(trabajo, g2, loc, real=False)
    return m, T, False


def _clave_en(sub, t):
    """La marca de la clave de cámara que manda en el segundo t del tramo (la más cercana en el tiempo)."""
    cs = [c for c in sub.get("camara") or [] if c.get("_enc")]
    return min(cs, key=lambda c: abs(c.get("t", 0) - t))["_enc"] if cs else None


def _de_texto(lista, texto, campo="texto"):
    return next((o.get("_enc") for o in lista or [] if str(o.get(campo) or "") == texto and o.get("_enc")), None)


def arreglo(V3, trabajo, g, partes, x, pistas):
    """El comando listo para una falla (o None): `encuadre` para lo que arregla la cámara, `aplicar` para una ventana o un
    `alto`. `partes`: los tramos de la maqueta marcada; `pistas`: los AVISO que ya traen su `aplicar` (pistas_lectura,
    pistas_fundido)."""
    T, v3 = _rel(V3, trabajo), "python3 scripts/video3d.py"
    msg, cita = x["msg"], RE_COMILLAS.findall(x["msg"])
    for c in cita:   # una pista medida (la `dura` que cabe) vale más que una genérica
        p = next((p for p in pistas if "«%s»" % c in p and "→ " in p), None)
        if p and x["regla"] in ("M3D5", "M3D13"):
            return p.split("→ ", 1)[1].strip()
    if not x["regla"].startswith("M3D") or not partes:
        return None
    subs = [sub for info, sub in partes if not x["tramo"] or info["n"] == x["tramo"][0] - 1]
    sub = subs[0] if subs else None
    if sub is None:
        return None
    de_guion = lambda marca: (_escena(V3, g, marca[1]) or {}).get(marca[0], [None] * (marca[2] + 1))[marca[2]] if marca else None   # noqa: E731
    enc = lambda marca, extra="": "%s encuadre %s --escena %s --clave %s%s" % (v3, T, marca[1], marca[2], extra)   # noqa: E731
    apl = lambda marca, resto: "%s aplicar %s --escena %s --elemento %s:%s %s" % (v3, T, marca[1], marca[0], marca[2], resto)   # noqa: E731
    mo = re.search(r"de la clave (\d+) a la (\d+)", msg)
    if x["regla"] == "M3D3" and mo:
        cam = sub.get("camara") or []
        marca = cam[int(mo.group(2))].get("_enc") if int(mo.group(2)) < len(cam) else None
        return enc(marca, "   # propone la clave que deja ese vuelo dentro del tope (o dale más segundos: otro `dice`); con --medir, cuánto se pasa") if marca else None
    mo = re.search(r"(?:hacia t = |en el segundo )([\d.]+)", msg)
    if x["regla"] in ("M3D3", "M3D21") and mo:
        marca = _clave_en(sub, float(mo.group(1)))
        return enc(marca) if marca else None
    if x["regla"] == "M3D4" and "se pisan" in msg and cita:
        marca = _de_texto(sub.get("marcas"), cita[-1])
        return apl(marca, "--set alto=190 --sugerir --por \"M3D4 se pisa con «%s»\"" % cita[0]) if marca else None
    if x["regla"] in ("M3D4", "M3D5") and "se lee en" in msg and cita:
        mo = re.search(r"se lee en ([\d.]+) s", msg)
        marca = _de_texto(sub.get("marcas"), cita[0]) or _de_texto(sub.get("anotaciones"), cita[0])
        if "cifra «" in msg:
            marca = next((["cifras", e.get("n"), i] for e in V3.escenas_de(g) for i, o in enumerate(e.get("cifras") or []) if "«%s»" % (o.get("valor") or "") in msg), None)
        if "titular «" in msg:
            n_t = next((e.get("n") for e in V3.escenas_de(g) if (e.get("titular") or {}).get("texto") == cita[0]), None)
            return "%s aplicar %s --escena %s --elemento titular --set hasta=%s --por \"M3D5 lectura\"" % (v3, T, n_t, n_t + 1) if n_t else None
        o = de_guion(marca)
        if marca and mo and isinstance(o, dict):
            quita = "".join(" --quitar %s" % k for k in ("hasta_dice", "hasta") if o.get(k) is not None)
            return apl(marca, "--set dura=%s%s --por \"%s lectura\"" % (mo.group(1), quita, x["regla"]))
        return None
    if x["regla"] == "M3D4" and "solo se ve bien" in msg and cita:
        marca = _de_texto(sub.get("marcas"), cita[0])
        if marca and "titular" in msg.split(":", 2)[-1]:
            return apl(marca, "--set alto=40 --sugerir --por \"M3D4 la tarjeta pisa el titular\"")
        k = next((o for o in sub.get("marcas") or [] if o.get("_enc") == marca), None)
        cam = _clave_en(sub, (k["t"] + k.get("hasta", k["t"])) / 2.0) if k else None
        return enc(cam) + "   # la cámara que deja la marca en cuadro" if cam else None
    if x["regla"] == "M3D5" and "tapa la marca" in msg and len(cita) > 1:
        marca = _de_texto(sub.get("marcas"), cita[1])
        return apl(marca, "--set alto=230 --sugerir --por \"M3D5 la cifra «%s» la tapa\"" % cita[0]) if marca else None
    mo = re.search(r"(evento|anotación) (\d+) \(", msg)
    if x["regla"] in ("M3D4", "M3D6") and mo:
        lista = sub.get("eventos" if mo.group(1) == "evento" else "anotaciones") or []
        o = lista[int(mo.group(2))] if int(mo.group(2)) < len(lista) else None
        if o is None:
            return None
        cam = _clave_en(sub, o.get("t", 0) + (o.get("dur", 0) if mo.group(1) == "evento" else o.get("hasta", o.get("t", 0)) - o.get("t", 0)) / 2.0)
        return enc(cam) + "   # la cámara que deja %s en cuadro" % ("el evento" if mo.group(1) == "evento" else "la anotación") if cam else None
    mo = re.search(r"desde el segundo ([\d.]+)", msg)
    if x["regla"] in ("M3D18", "M3D20") and mo:   # m610: lo que se mira no se ve, es un punto, o el ancla de una marca quedó tapada
        marca, ver = _clave_en(sub, float(mo.group(1))), re.search(r"--ver ('[^']*'|[^\s`]+)", msg)
        return enc(marca, (" --ver %s" % ver.group(1) if ver else "") + "   # la clave que deja eso a la vista y de buen tamaño") if marca else None
    if x["regla"] in ("M3D15", "M3D18") and (sub.get("camara") or [{}])[-1].get("_enc"):
        marca = next(c["_enc"] for c in sub["camara"] if c.get("_enc"))
        return "%s encuadre %s --escena %s --clave %s --ver <pieza o lugar>   # acerca la cámara a lo que pasa (una clave por vez)" % (v3, T, marca[1], marca[2])
    return None


def breve(V3, trabajo, lineas, con_avisos=False, con_arreglos=True, g=None):
    """Las líneas de los gates → (líneas cortas, n fallas, n avisos): cada FALLA una vez (por regla y por cosa, con sus
    formatos), con su comando listo cuando lo hay; los AVISO, contados (y listados con `con_avisos`)."""
    fallas, avisos = clasificar(lineas)
    pistas = [l for l in lineas if RE_AVISO.match(l) and "→ " in l]
    partes = None
    if con_arreglos and any(x["regla"].startswith("M3D") for x in fallas):
        try:
            g = g if g is not None else V3.leer(os.path.join(trabajo, "guion.json"))
            m = maqueta_marcada(V3, trabajo, g, CLASES)[0]
            partes = EN.partes(V3.M3, m)
        except (ValueError, KeyError, TypeError, OSError):
            partes = None
    out = []
    orden = sorted(fallas, key=lambda x: (x["regla"][0] != "C", x["regla"]))
    for x in orden:
        cmd = None
        if con_arreglos:
            try:
                cmd = arreglo(V3, trabajo, g, partes, x, pistas)
            except (KeyError, IndexError, TypeError, ValueError):
                cmd = None
        msg = x["msg"]
        if cmd and len(msg) > 190:
            msg = msg[:190].rsplit(" ", 1)[0] + "…"
        out.append("FALLA %s%s%s %s" % (x["regla"], " [%s]" % ", ".join(x["formatos"]) if x["formatos"] else "",
                                       " tramo %d «%s»" % x["tramo"][:2] if x["tramo"] else (" capa" if x["capa"] else ""), msg))
        if cmd:
            out.append("   → " + cmd)
    if con_avisos:
        for x in sorted(avisos, key=lambda x: x["regla"]):
            out.append("AVISO %s%s %s" % (x["regla"] if x["regla"] != "otras" else "", " [%s]" % ", ".join(x["formatos"]) if x["formatos"] else "", x["msg"][:260]))
    return out, len(fallas), len(avisos), cuenta_por_regla(fallas), cuenta_por_regla(avisos)


def cuenta_por_regla(entradas):
    por = {}
    for x in entradas:
        por[x["regla"]] = por.get(x["regla"], 0) + 1
    return " · ".join("%s%s" % (k, " ×%d" % v if v > 1 else "") for k, v in sorted(por.items()))


def cmd_breve(V3, a):
    """`guion --check --breve`: corre el mismo gate (escribe locucion.json, maqueta.json y tiempos.json como siempre) y
    deja solo las FALLA agrupadas con su arreglo y una línea de totales."""
    trabajo = os.path.abspath(a.trabajo)
    r = _py(V3, "guion", trabajo, "--check")
    lineas = (r.stdout + r.stderr).splitlines()
    out, nf, na, por_f, por_a = breve(V3, trabajo, lineas, con_avisos=getattr(a, "avisos", False))
    print("\n".join(out)) if out else None
    cab = next((l for l in lineas if l.startswith("escenas ")), "")
    real = any("tiempos reales" in l for l in lineas)
    if r.returncode and not nf:   # el gate cayó sin decir FALLA (una excepción): que se vea
        print("\n".join(lineas[-6:]))
    print("guion --check: %d FALLA%s · %d AVISO%s%s%s" % (nf, " (%s)" % por_f if nf else "", na, " (%s%s)" % (por_a, "" if getattr(a, "avisos", False) else "; se listan con --avisos") if na else "",
                                                       " · " + cab if cab else "", " · tiempos %s" % ("reales" if real else "estimados") if not r.returncode else ""))
    return 1 if r.returncode else 0


# ---------- los cambios: mutar el guion sin gates ----------
def leer_cambios(V3, trabajo, texto):
    """--cambios / --lote: JSON en línea o un archivo; un objeto suelto vale como lista de uno. {"cierre": "c3"} se cambia
    por el candidato de cierres.json."""
    if os.path.isfile(texto):
        with open(texto, encoding="utf-8") as f:
            texto = f.read()
    cambios = json.loads(texto)
    cambios = [cambios] if isinstance(cambios, dict) else cambios
    if not isinstance(cambios, list) or not cambios or not all(isinstance(c, dict) for c in cambios):
        raise ValueError("va una lista de cambios (objetos)")
    for c in cambios:
        if isinstance(c.get("cierre"), str):
            cand = candidato(V3, trabajo, c["cierre"])
            if cand is None:
                raise ValueError("el cierre «%s» no está en cierres.json" % c["cierre"])
            c["cierre"] = cand
    return cambios


def candidatos(V3, trabajo):
    ruta = os.path.join(trabajo, "cierres.json")
    return [c for c in (V3.leer(ruta).get("candidatos") or []) if isinstance(c, dict)] if os.path.exists(ruta) else []


def candidato(V3, trabajo, cid):
    return next((c for k, c in enumerate(candidatos(V3, trabajo), 1) if (c.get("id") or "c%d" % k) == cid), None)


def _elemento(esc, nombre):
    clase, _, idx = str(nombre or "").partition(":")
    if clase == "titular":
        o = esc.get("titular")
    elif clase in CLASES:
        try:
            o = (esc.get(clase) or [])[int(idx)]
        except (ValueError, IndexError):
            return None
    else:
        return None
    return o if isinstance(o, dict) else None


def _camino(o, camino):
    """«claves:2.t» → (el contenedor, la última clave), como `aplicar --elemento mundos.…`."""
    pasos = []
    for trozo in camino.split("."):
        nombre, dos, idx = trozo.partition(":")
        pasos.append(nombre)
        if dos:
            pasos.append(int(idx))
    for p in pasos[:-1]:
        o = o[p]
    return o, pasos[-1]


def anclas_de(o, ruta=""):
    """Cada ancla de voz de una escena → [(dónde, el contenedor, la clave)]: `dice`, `hasta_dice`, `velo_dice`, `salto_hora`."""
    out = []
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ("dice", "hasta_dice", "velo_dice", "salto_hora") and isinstance(v, str):
                out.append((ruta + k, o, k))
            else:
                out += anclas_de(v, "%s%s." % (ruta, k))
    elif isinstance(o, list):
        for i, v in enumerate(o):
            out += anclas_de(v, "%s%d." % (ruta[:-1] + ":" if ruta.endswith(".") else ruta, i))
    return out


def poner_cierre(V3, g, c):
    """Pone un cierre (un candidato de cierres.json, o {texto, final, …}) en la escena de cierre de g: la voz, la frase
    final, la narración de corrido, sus `anclas` y lo que traiga en `escena` → None, o el error con su arreglo."""
    ce = next((e for e in reversed(V3.escenas_de(g)) if e.get("tipo") == "cierre"), None)
    if ce is None:
        return "el guion no tiene escena de cierre"
    texto, final = str(c.get("texto") or "").strip(), str(c.get("final") or "").strip()
    if not texto or not final:
        return "el cierre lleva `texto` (lo que dice la voz) y `final` (la frase que queda en pantalla)"
    viejo = ce.get("texto") or ""
    ce["texto"], ce["final"] = texto, final
    if "consecuencia" in c:
        if c["consecuencia"] is None:
            ce.pop("consecuencia", None)
        else:
            ce["consecuencia"] = c["consecuencia"]
    if viejo and viejo != texto and isinstance(g.get("narracion"), (str, dict, list)):
        def narr(o):
            if isinstance(o, str):
                i = o.rfind(viejo)
                return o if i < 0 else o[:i] + texto + o[i + len(viejo):]
            if isinstance(o, dict):
                return {k: narr(v) for k, v in o.items()}
            return [narr(v) for v in o] if isinstance(o, list) else o
        g["narracion"] = narr(g["narracion"])
    extra = c.get("escena")
    if extra is not None:
        if not isinstance(extra, dict) or any(k in ("n", "tipo", "texto", "final") for k in extra) or isinstance(extra.get("dice"), dict):
            return ("`escena` del cierre %s: un objeto con las claves de la escena de cierre que se reemplazan enteras (camara, eventos, "
                    "marcas, cifras, anotaciones, titular, velo_dice…; null la quita); para cambiar solo la frase de un ancla, `anclas`" % (c.get("id") or ""))
        for k, v in extra.items():
            if v is None:
                ce.pop(k, None)
            else:
                ce[k] = copy.deepcopy(v)
    anclas = c.get("anclas")
    lista = anclas_de(ce)
    sobran = []
    if isinstance(anclas, dict):
        for vieja, nueva in anclas.items():
            suyas = [(d, o, k) for d, o, k in lista if isinstance(nueva, str) and V3.VD._norm(o[k]) == V3.VD._norm(str(vieja))]
            if not suyas:      # no es una frase de hoy (los cierres.json de antes anotaban ahí otra cosa): no se aplica
                sobran.append(str(vieja))
            for _, o, k in suyas:
                o[k] = nueva
    elif anclas is not None:
        return "`anclas` del cierre %s: {\"frase de hoy\": \"frase nueva\"}" % (c.get("id") or "")
    voz = V3.VD._norm(texto + " " + str(ce.get("invitacion") or ""))
    mudas = [(d, o[k]) for d, o, k in anclas_de(ce) if V3.VD._norm(o[k]) not in voz]
    if mudas:
        frases = list(dict.fromkeys(v for _, v in mudas))
        return ("el cierre %s ya no dice %s (%s): dale al candidato `anclas` ({%s}) con la frase del texto nuevo en que pasa cada cosa, o `escena` con sus elementos%s"
                % (c.get("id") or "", ", ".join("«%s»" % v for v in frases), ", ".join(dict.fromkeys(d for d, _ in mudas)), ", ".join("\"%s\": \"…\"" % v for v in frases),
                   " · sus `anclas` de hoy (%s) no son frases de la escena: van {\"frase de hoy\": \"frase nueva\"}" % ", ".join("«%s»" % v for v in sobran[:4]) if sobran else ""))
    return None


def mutar(V3, g, c, por=""):
    """Un cambio (CAMBIOS) sobre g, sin gates y con su rastro en g.ajustes → None, o el error."""
    hoy = datetime.date.today().isoformat()
    por = c.get("por") or por or ""
    rastro = lambda **k: g.setdefault("ajustes", []).append(dict({"fecha": hoy, "escena": c.get("escena"), "quita": [], "por": por}, **k))   # noqa: E731
    if "cierre" in c:
        ce = next((e for e in reversed(V3.escenas_de(g)) if e.get("tipo") == "cierre"), {})
        antes = {"texto": ce.get("texto"), "final": ce.get("final")}
        err = poner_cierre(V3, g, c["cierre"])
        if err:
            return err
        cola_previa = (g.get("cierre_elegido") or {}).get("cola") if isinstance(g.get("cierre_elegido"), dict) else None
        g["cierre_elegido"] = {"id": c["cierre"].get("id") or "propio", "por": c.get("elegido_por") or "usuario"}
        cola = c.get("cola") or cola_previa   # m861: la variante de la cola del cierre (la pone `cierres --usar`)
        if cola in V3.VD.CA.VARIANTES:
            g["cierre_elegido"]["cola"] = cola
        rastro(escena=ce.get("n"), elemento="cierre", antes=antes, cambios={"texto": ce.get("texto"), "final": ce.get("final")})
        return None
    if c.get("bucle"):   # C3D10: el encuadre de la primera clave del gancho en la última del cierre (lo de `aplicar --sugerir bucle`)
        esc = V3.escenas_de(g)
        cierre = next((e for e in esc if e.get("tipo") == "cierre"), None)
        if not esc or not cierre or not (esc[0].get("camara") and cierre.get("camara")):
            return "bucle: el gancho y el cierre llevan cada uno su clave de cámara"
        if V3.mundo_de_escena(g, esc[0]) != V3.mundo_de_escena(g, cierre):
            return "bucle: el gancho abre en el mundo «%s» y el cierre está en «%s»: eso es un cambio de guion, no de una clave" % (V3.mundo_de_escena(g, esc[0]), V3.mundo_de_escena(g, cierre))
        c0, cf = esc[0]["camara"][0], cierre["camara"][-1]
        cam = {k: c0[k] for k in V3.CLAVES_ENCUADRE if k in c0 and c0[k] != cf.get(k)}
        fuera = [k for k in V3.CLAVES_ENCUADRE if k in cf and k not in c0]
        rastro(escena=cierre.get("n"), elemento="camara:%d" % (len(cierre["camara"]) - 1), antes={k: cf.get(k) for k in list(cam) + fuera}, cambios=cam, quita=fuera)
        cf.update(cam)
        for k in fuera:
            cf.pop(k, None)
        return None
    el, pone, quita = c.get("elemento"), c.get("set") or {}, list(c.get("quitar") or [])
    if not isinstance(pone, dict):
        return "`set` es un objeto {clave: valor}"
    if el == "caption":
        plataformas = [k for k, _ in V3.VD.PLATAFORMAS]
        if not pone or any(k not in plataformas or not isinstance(v, str) for k, v in pone.items()):
            return "caption: `set` lleva {plataforma: \"texto\"} (%s)" % ", ".join(plataformas)
        cap = g.get("caption") if isinstance(g.get("caption"), dict) else {}
        rastro(escena=None, elemento="caption", antes={k: cap.get(k) for k in pone}, cambios=pone)
        cap.update(pone)
        g["caption"] = cap
        return None
    if el == "portada_t":
        antes = {"portada_t": g.get("portada_t")}
        if "valor" in pone:
            g["portada_t"] = pone["valor"]
        elif quita:
            g.pop("portada_t", None)
        else:
            return "portada_t: `set` {\"valor\": S | \"evento\"} o `quitar` [\"valor\"]"
        rastro(escena=1, elemento="portada_t", antes=antes, cambios={"portada_t": g.get("portada_t")})
        return None
    if isinstance(el, str) and el.split(".")[0] in ("mundo", "mundos"):
        partes, mundos = el.split("."), V3.mundos_de(g)
        mid, pid = (partes[1], partes[2]) if partes[0] == "mundos" and len(partes) == 3 else (("principal" if "principal" in mundos else next(iter(mundos))), partes[-1])
        pz = next((p for p in (mundos.get(mid) or {}).get("piezas") or [] if p.get("id") == pid), None)
        if pz is None:
            return "el mundo «%s» no tiene la pieza «%s»" % (mid, pid)
        antes = {}
        try:
            for camino, val in pone.items():
                o, ult = _camino(pz, camino)
                antes[camino] = o[ult] if (isinstance(o, dict) and ult in o) or (isinstance(o, list) and isinstance(ult, int) and ult < len(o)) else None
                o[ult] = val
            for camino in quita:
                o, ult = _camino(pz, camino)
                antes[camino] = o[ult] if isinstance(o, dict) and ult in o else None
                o.pop(ult, None) if isinstance(o, dict) else o.__delitem__(ult)
        except (KeyError, IndexError, ValueError, TypeError) as ex:
            return "la pieza «%s» no tiene ese camino (%s): va PARAMETRO, LISTA:I o LISTA:I.CAMPO" % (pid, ex)
        rastro(escena=None, elemento=el, antes=antes, cambios=pone, quita=quita)
        return None
    esc = _escena(V3, g, c.get("escena"))
    if esc is None:
        return "el guion no tiene la escena %s (cada cambio de una escena lleva `escena`: N)" % c.get("escena")
    if "voz" in c:
        v = c["voz"] if isinstance(c["voz"], dict) else {}
        viejo, nuevo = str(v.get("cambia") or "").strip(), str(v.get("por") or "").strip()
        if not viejo or not nuevo:
            return "voz: {\"cambia\": \"frase de hoy\", \"por\": \"frase nueva\"}"
        err, tocadas, _ = V3.cambiar_frase(g, esc, viejo, nuevo)
        if err:
            return err
        rastro(elemento="voz", antes={"frase": viejo}, cambios={"frase": nuevo}, anclas=tocadas)
        return None
    if c.get("agregar"):
        clase = c["agregar"]
        if clase not in CLASES or not pone:
            return "agregar: una clase de %s con su `set`" % ", ".join(CLASES)
        esc.setdefault(clase, []).append(dict(pone))
        rastro(elemento="%s:%d" % (clase, len(esc[clase]) - 1), antes=None, cambios=pone)
        return None
    o = _elemento(esc, el)
    if o is None:
        return "la escena %s no tiene %s (va CLASE:I con CLASE en %s, o titular)" % (c.get("escena"), el, ", ".join(CLASES))
    if c.get("borrar"):
        clase, _, idx = el.partition(":")
        if clase == "titular":
            antes = esc.pop("titular")
        else:
            antes = esc[clase].pop(int(idx))
            if not esc[clase]:
                esc.pop(clase)
        rastro(elemento=el, antes=antes, cambios={}, borrado=True)
        return None
    if not pone and not quita:
        return "nada que cambiar en %s: `set` {clave: valor} o `quitar` [claves]" % el
    rastro(elemento=el, antes={k: o.get(k) for k in list(pone) + quita}, cambios=pone, quita=quita)
    o.update(pone)
    for k in quita:
        o.pop(k, None)
    return None


def aplicar_cambios(V3, g, cambios, por=""):
    for k, c in enumerate(cambios, 1):
        err = mutar(V3, g, c, por)
        if err:
            return "cambio %d: %s" % (k, err)
    return None


def _veredicto(V3, trabajo, copia_t, original, con_avisos=False):
    """Los gates sobre la copia ya cambiada y, si fallan, sobre la copia como estaba → (rc, líneas cortas, n fallas, nuevas,
    ya estaban, arregladas, n avisos, pasos)."""
    rc, lineas, pasos = correr_gates(V3, copia_t, decir=trabajo)
    out, nf, na, _, _ = breve(V3, copia_t, lineas, con_avisos, g=V3.leer(os.path.join(copia_t, "guion.json")))
    out = [l.replace(V3.rel(copia_t), V3.rel(trabajo)) for l in out]
    if rc and not nf:
        out += [l for l in lineas if l.strip()][-4:]
    llave = lambda x: (x["regla"], x["tramo"][0] if x["tramo"] else None, EN.sin_medidas(x["msg"])[:110])   # noqa: E731
    ahora = {llave(x) for x in clasificar(lineas)[0]}
    antes = set()
    if rc:
        with open(os.path.join(copia_t, "guion.json"), "w", encoding="utf-8") as f:
            f.write(original)
        antes = {llave(x) for x in clasificar(correr_gates(V3, copia_t, decir=trabajo)[1])[0]}
    return rc, out, nf, len(ahora - antes), len(ahora & antes), len(antes - ahora), na, pasos


def cmd_probar(V3, a):
    """Un lote de cambios contra TODOS los gates en una copia del TRABAJO, que no se toca.
    → 0 pasa · 1 algún gate falla (imprime las fallas y cuáles son nuevas) · 2 un cambio mal dado."""
    trabajo = os.path.abspath(a.trabajo)
    try:
        cambios = leer_cambios(V3, trabajo, a.cambios)
    except (OSError, ValueError) as ex:
        print("FALLA --cambios ilegible: %s" % ex)
        return 2
    tmp, t2 = copia(V3, trabajo)
    try:
        ruta = os.path.join(t2, "guion.json")
        original = open(ruta, encoding="utf-8").read()
        g = json.loads(original)
        err = aplicar_cambios(V3, g, cambios)
        if err:
            print("FALLA " + err)
            return 2
        V3.escribir(ruta, g)
        rc, out, nf, nuevas, estaban, arregla, na, pasos = _veredicto(V3, trabajo, t2, original, getattr(a, "avisos", False))
        if out:
            print("\n".join(out))
        if rc:
            print("probar: NO PASA · %d cambio(s) en una copia · %s · %d FALLA (%d nueva(s), %d que ya estaba(n))%s · el TRABAJO no se tocó"
                  % (len(cambios), " + ".join(pasos), nf, nuevas, estaban, " · arregla %d" % arregla if arregla else ""))
        else:
            print("probar: PASA · %d cambio(s) en una copia · %s · 0 FALLA · %d AVISO · el TRABAJO no se tocó" % (len(cambios), " + ".join(pasos), na))
        return 1 if rc else 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def cmd_lote(V3, a):
    """m568 · `aplicar --lote`: varios cambios en UN ajuste (un `--borrar` con un `--set` de otro elemento, dos fallas que
    dependen una de otra). Se prueban juntos en una copia; solo si pasan (o, con voz real, si no dejan ninguna falla nueva y
    arreglan alguna) se escriben en el TRABAJO, con su rastro, y los gates corren ahí. → 0 aplicado · 1 no pasa · 2 mal dado."""
    trabajo = os.path.abspath(a.trabajo)
    try:
        cambios = leer_cambios(V3, trabajo, a.lote)
    except (OSError, ValueError) as ex:
        print("FALLA --lote ilegible: %s" % ex)
        return 2
    ruta = os.path.join(trabajo, "guion.json")
    g = V3.leer(ruta)
    err = aplicar_cambios(V3, g, cambios, a.por or "")
    if err:
        print("FALLA " + err)
        return 2
    tmp, t2 = copia(V3, trabajo)
    try:
        original = open(os.path.join(t2, "guion.json"), encoding="utf-8").read()
        V3.escribir(os.path.join(t2, "guion.json"), g)
        rc, out, nf, nuevas, estaban, arregla, na, pasos = _veredicto(V3, trabajo, t2, original)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    mejora = rc and con_voz_real(V3, trabajo) and nuevas == 0 and arregla > 0
    if rc and not mejora:
        print("\n".join(out))
        print("ERROR: el lote no pasa los gates (%d FALLA: %d nueva(s), %d que ya estaba(n)): no se aplicó nada (guion.json como estaba)" % (nf, nuevas, estaban), file=sys.stderr)
        return 1
    V3.escribir(ruta, g)
    rc2, lineas, pasos = correr_gates(V3, trabajo)   # deja locucion.json, maqueta.json y tiempos.json con el lote
    if mejora:
        print("\n".join(out))
        print("lote aplicado · %d cambio(s) en un solo ajuste · arregla %d falla(s); quedan %d que ya estaban" % (len(cambios), arregla, estaban))
    else:
        print("lote aplicado · %d cambio(s) en un solo ajuste · %s ok%s" % (len(cambios), " + ".join(pasos), " · %d AVISO" % na if na else ""))
    return 0


# ---------- los cierres ----------
def cmd_cierres(V3, a):
    """cierres.json: sin banderas, la lista; --probar [ID …], cada candidato puesto en una copia contra todos los gates;
    --usar ID, el cierre que eligió el usuario en guion.json (con rastro; si un gate falla, no se escribe)."""
    trabajo = os.path.abspath(a.trabajo)
    cands = candidatos(V3, trabajo)
    if not cands:
        return V3.falla("falta %s (o no tiene `candidatos`)" % V3.rel(os.path.join(trabajo, "cierres.json")))
    ids = [c.get("id") or "c%d" % k for k, c in enumerate(cands, 1)]
    linea = lambda cid, c, marca="": "%s%s · %s · «%s»" % (cid, marca, c.get("forma") or c.get("tipo") or "—", str(c.get("texto") or "").strip())   # noqa: E731
    if a.usar:
        if a.usar not in ids:
            return V3.falla("--usar: «%s» no está en cierres.json (hay: %s)" % (a.usar, ", ".join(ids)))
        # m861: la prueba A/B de la cola del cierre: la variante que toca (o --cola), o la que el guion ya tenía
        st, g0 = V3.estado(trabajo), V3.leer(os.path.join(trabajo, "guion.json"))
        v_cola, nota = V3.VD.CA.anotar({}, {"tipo": "video3d", "fixture": st.get("fixture"), "modo": st.get("modo")},
                                       pedida=getattr(a, "cola", None), previa=V3.VD.CA.cola_de(g0))
        if nota:
            print("→ " + nota)
        cambio = dict({"cierre": a.usar, "elegido_por": a.por or "usuario"}, **({"cola": v_cola} if v_cola else {}))
        return cmd_lote(V3, type("A", (), {"trabajo": trabajo, "lote": json.dumps([cambio]), "por": "el cierre que eligió %s" % (a.por or "el usuario")})())
    if a.probar is None:
        for cid, c in zip(ids, cands):
            print(linea(cid, c))
        print("cierres: %d candidato(s) · pruébalos con `python3 scripts/video3d.py cierres %s --probar` (en una copia; guion.json no se toca)" % (len(cands), V3.rel(trabajo)))
        return 0
    pedir = a.probar or ids
    if any(p not in ids for p in pedir):
        return V3.falla("--probar: %s no está(n) en cierres.json (hay: %s)" % (", ".join(p for p in pedir if p not in ids), ", ".join(ids)))
    finales = [V3.M3.normal(str(c.get("final") or "")) for c in cands]
    tmp, t2 = copia(V3, trabajo)
    elegibles, rechazadas = [], []
    try:
        ruta = os.path.join(t2, "guion.json")
        original = open(ruta, encoding="utf-8").read()
        for cid, c in zip(ids, cands):
            if cid not in pedir:
                continue
            g = json.loads(original)
            err = poner_cierre(V3, g, c)
            if not err and finales.count(V3.M3.normal(str(c.get("final") or ""))) > 1:
                err = "su frase final es la de otro candidato: cada opción termina distinto"
            out = []
            if not err:
                V3.escribir(ruta, g)
                rc, lineas, _ = correr_gates(V3, t2, decir=trabajo)
                out, nf, _, _, _ = breve(V3, t2, lineas, g=g) if rc else ([], 0, 0, "", "")
                out = [l.replace(V3.rel(t2), V3.rel(trabajo)) for l in out]
                if rc and not nf:
                    out = [l for l in lineas if l.strip()][-3:]
                err = (out[0] if out else "el gate falla") if rc else None
            print(linea(cid, c, " ✗" if err else " ✓"))
            if err:
                for l in (out or ["FALLA " + err])[:6]:
                    print("   " + l)
                rechazadas.append({"id": cid, "falla": re.sub(r"^FALLA ", "", err)[:240]})
            else:
                elegibles.append(cid)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print("cierres: %d de %d pasan todos los gates con el cierre puesto (en una copia; el TRABAJO no se tocó)" % (len(elegibles), len(pedir)))
    print("RETORNO " + json.dumps({"elegibles": elegibles, "rechazadas": rechazadas}, ensure_ascii=False))
    return 0 if len(elegibles) == len(pedir) else 1


# ---------- el encuadre ----------
def _lista_ver(ver):
    out = []
    for v in ver or []:
        v = v.strip()
        if v.startswith("["):
            out.append(json.loads(v))
        else:
            out += [x.strip() for x in v.split(",") if x.strip()]
    return out


def _mundo_suelto(V3, trabajo, mid):
    """Una maqueta de 4 s con un solo mundo y una clave marcada, para encuadrar antes de que exista el guion: el mundo sale
    de guion.json o, si aún no lo hay, de direccion.json."""
    st = V3.estado(trabajo)
    for nombre in ("guion.json", "direccion.json"):
        ruta = os.path.join(trabajo, nombre)
        if not os.path.exists(ruta):
            continue
        d = V3.leer(ruta)
        mundos = d.get("mundos") if isinstance(d.get("mundos"), dict) else ({"principal": d["mundo"]} if isinstance(d.get("mundo"), dict) else {})
        if mid in mundos:
            mundo = copy.deepcopy(mundos[mid])
            est = d.get("estilo") or {}
            estilo = mundo.pop("estilo", None) or ((est.get("propuesta_por_mundo") or {}).get(mid) if isinstance(est.get("propuesta_por_mundo"), dict) else None) or est.get("id")
            estilo = estilo.get("estilo") if isinstance(estilo, dict) else estilo
            for k in V3.CLAVES_MUNDO_GUION:
                mundo.pop(k, None)
            for pz in mundo.get("piezas") or []:       # las claves de pieza ancladas a la voz: aquí no hay voz, quedan con su `t`
                for v in pz.values():
                    for k in v if isinstance(v, list) else []:
                        if isinstance(k, dict):
                            for sobra in ("dice", "escena", "vez", "al"):
                                k.pop(sobra, None)
            campo = "dist_km" if (mundo.get("escala") or "pais") == "pais" else "dist_m"
            clave = {"t": 0.0, "mira": None, campo: EN.DEFECTO_DIST[mundo.get("escala") or "pais"], "azimut": 0, "elevacion": 40, "_enc": ["camara", 0, 0]}
            return {"version": 1, "video": True, "estilo": estilo, "paleta": st.get("paleta"), "fps": V3.FPS, "duracion_s": 4.0, "mundo": mundo,
                    "camara": [clave], "eventos": [], "marcas": [], "capa": {}}, nombre
        if mundos:
            raise ValueError("el mundo «%s» no está en %s (hay: %s)" % (mid, nombre, ", ".join(mundos)))
    raise ValueError("no hay guion.json ni direccion.json con mundos en %s" % V3.rel(trabajo))


def _fmt_campos(campos):
    return json.dumps(campos, ensure_ascii=False)


def _sets(campos):
    return " ".join("--set %s=%s" % (k, "'%s'" % json.dumps(v, ensure_ascii=False) if isinstance(v, (list, dict, str)) else ("%g" % v)) for k, v in campos.items())


def _linea_medidas(c, base=None):
    """Lo que miden los gates para una candidata, en una línea: solo lo que falla y lo más justo de lo que pasa."""
    por = {}
    fmts = list(c["medidas"]) or list(EN.FORMATOS)
    for f in fmts:
        for x in c["medidas"].get(f) or []:
            por.setdefault((x["gate"], x["que"]), {})[f] = x
    trozos = []
    for (gate, que), d in por.items():
        if gate in ("M3D15", "M3D17"):
            continue
        celdas = "/".join(("%s%s" % (d[f]["texto"], "" if d[f]["ok"] else " ✗")) if f in d else "—" for f in fmts)
        iguales = len({d[f]["texto"] for f in d}) == 1 and len(d) == 2
        trozos.append("%s %s %s" % (gate, que, ("%s%s" % (d["9:16"]["texto"], "" if all(x["ok"] for x in d.values()) else " ✗")) if iguales else celdas))
    return " · ".join(trozos)


def cmd_encuadre(V3, a):
    """Calcula (o mide) la clave de cámara de una escena. No escribe nada: propone el `aplicar` y el fragmento de la clave."""
    trabajo = os.path.abspath(a.trabajo)
    M3, T = V3.M3, _rel(V3, trabajo)
    try:
        ver = _lista_ver(a.ver)
    except ValueError as ex:
        return V3.falla("--ver: %s (un lugar, el id de una pieza o de un actor, o '[x, y]' como en `mira`)" % ex) or 2
    desde = a.desde
    if desde is not None and desde not in EN.LADOS:
        try:
            desde = float(desde)
        except ValueError:
            return V3.falla("--desde: %s o los grados del azimut (0 = la cámara al sur, mirando al norte; 90 = al este)" % ", ".join(EN.LADOS)) or 2
    tam = a.dist if a.dist is not None else a.tam
    try:
        if a.mundo:
            if not ver:
                return V3.falla("--mundo va con --ver (a qué hay que mirar): un lugar, una pieza o '[x, y]'") or 2
            m, origen = _mundo_suelto(V3, trabajo, a.mundo)
            try:   # la clave provisional mira al primer sujeto (el mundo se resuelve una vez sin cámara para saber dónde está)
                m["camara"][0]["mira"] = EN.sujeto(M3, M3.resolver(dict(m, camara=[]), "9:16", []), ver[0], 0.0)["mira"]
            except M3.Falla as ex:
                return V3.falla("%s %s" % ex.args)
            marca, ventana, n, i, real = ["camara", 0, 0], (0.0, 4.0), None, 0, False
        else:
            if a.escena is None:
                return V3.falla("falta --escena N (o --mundo ID, antes de que exista el guion)") or 2
            g = V3.leer(os.path.join(trabajo, "guion.json"))
            esc = _escena(V3, g, a.escena)
            if esc is None or not esc.get("camara"):
                return V3.falla("la escena %s no existe o no tiene claves de cámara: escribe una (basta `mira`) y vuelve a correr" % a.escena)
            n, i = a.escena, (a.clave if a.clave is not None else 0)
            if not 0 <= i < len(esc["camara"]):
                return V3.falla("la escena %d tiene %d clave(s) de cámara (camara:0…%d)" % (n, len(esc["camara"]), len(esc["camara"]) - 1))
            m, tiempos, real = maqueta_marcada(V3, trabajo, g)
            x = next(t for t in tiempos["escenas"] if t["n"] == n)
            marca, ventana = ["camara", n, i], (x["off"], x["off"] + x["dur"])
    except ValueError as ex:
        return V3.falla("%s · el guion aún no se puede construir: arregla eso primero, o encuadra un mundo suelto con --mundo ID --ver …" % ex)
    try:
        if a.medir:
            info, sub, idx = EN.donde(M3, m, marca)
            Rs, fallas, avisos = EN.revisar_tramo(M3, sub)
            off = info["off"]
            suyas = {q["_enc"][2]: j for j, q in enumerate(sub.get("camara") or []) if q.get("_enc") and q["_enc"][1] == n}   # la última de cada una (un tramo repite la primera al abrir)
            todas = sorted(suyas.values())
            otras = [k for k in range(len(esc["camara"])) if k not in suyas]
            print("escena %s · tramo %d «%s» (%s) · %.1f–%.1f s · tiempos %s · claves: %s%s" % (
                n, info["n"] + 1, info["id"], (sub.get("mundo") or {}).get("escala", "pais"), max(ventana[0], info["desde"]), min(ventana[1], info["hasta"]),
                "reales" if real else "estimados", " · ".join("camara:%s t=%.1f (clave %d del tramo)" % (k, sub["camara"][j].get("t", 0) + off, j) for k, j in sorted(suyas.items())),
                " · en otro tramo: %s (mídela con --clave)" % ", ".join("camara:%d" % k for k in otras) if otras else ""))
            print("\n".join(EN.tabla({f: EN.medir(M3, R, ventana[0] - off, ventana[1] - off, todas) for f, R in Rs.items()})))
            print("gates del tramo: %d FALLA%s" % (len({EN.firma(x) for x in fallas}), "" if fallas else " · %d aviso(s)" % len({EN.firma(x) for x in avisos})))
            if fallas:
                print("\n".join(EN.resumen_fallas(fallas)))
                print("  → python3 scripts/video3d.py encuadre %s --escena %s --clave %s   (propone la clave que los pasa)" % (T, n, i))
            return 1 if fallas else 0
        if not (ver or desde is not None or tam or a.fija or a.mundo):
            # sin nada que pedir: si la clave de hoy ya pasa, no hay nada que calcular
            info, sub, idx = EN.donde(M3, m, marca)
            if not EN.revisar_tramo(M3, sub)[1]:
                print("escena %d · camara:%d · tramo %d «%s»: la clave de hoy pasa los gates del tramo en 9:16 y 4:5 (0 FALLA): nada que arreglar. "
                      "Para acercarte a algo, --ver <lugar|pieza>; para verlo de otro lado, --desde <lado>; cuánto le sobra a cada gate, --medir"
                      % (n, i, info["n"] + 1, info["id"]))
                return 0
        P = EN.proponer(M3, m, marca, ventana, ver=ver or None, desde=desde, tam=tam, fija=tuple(a.fija or ()), maximo=a.max, sin=EN.SUELTO if a.mundo else ())
    except EN.Error as ex:
        return V3.falla(str(ex))
    info = P["info"]
    f0 = {EN.firma(x) for x in P["base"]["fallas"]}
    donde = ("mundo «%s» (suelto, de %s)" % (a.mundo, origen)) if a.mundo else "escena %d · camara:%d (t = %.1f s, tiempos %s) · tramo %d «%s»" % (n, i, P["t"], "reales" if real else "estimados", info["n"] + 1, info["id"])
    print("%s · mira: %s" % (donde, ", ".join("%s (%s)" % (s["nombre"], s["que"]) for s in P["sujetos"])))
    if not a.mundo:
        print("hoy %s · gates del tramo: %d FALLA" % (_fmt_campos(P["hoy"]), len(f0)))
        for l in EN.resumen_fallas(P["base"]["fallas"], tope=3, ancho=120):
            print(l)
    for nota in P["notas"]:
        print("nota: " + nota)
    for k, c in enumerate(P["candidatas"], 1):
        nf = len({EN.firma(x) for x in c["fallas"]})
        suj = "/".join("%d %%" % round(100 * min(9.99, c["sujeto"].get(f, 0))) for f in c["sujeto"]) if c["sujeto"] else ""
        print("#%d %s · %s" % (k, "PASA los gates (0 FALLA%s)" % (", antes %d" % len(f0) if f0 else "") if not nf else "%d FALLA (%d nueva(s)%s)" % (nf, len(c["nuevas"]), ", arregla %d" % len(c["arregla"]) if c["arregla"] else ""), c["por"])
              + (" · lo que se mira ocupa %s de la zona libre (%s)" % (suj, "/".join(c["sujeto"])) if suj else "") + (" · tapado %d %% por «%s» (estimado)" % (round(100 * c["tapado"]), c["tapa"]) if c["tapado"] >= 0.15 else "")
              + (" · %d aviso(s) nuevo(s)" % len(c["avisos_nuevos"]) if c["avisos_nuevos"] else ""))
        med = _linea_medidas(c)
        if med:
            print("   mide: " + med)
        for l in EN.resumen_fallas(c["fallas"], tope=2, ancho=130) if nf else []:
            print("  " + l)
        print("   clave: " + _fmt_campos(c["campos"]))
        if not a.mundo:
            print("   → python3 scripts/video3d.py aplicar %s --escena %d --elemento camara:%d %s --por \"encuadre: %s\""
                  % (T, n, i, _sets(c["campos"]), ", ".join(s["nombre"] for s in P["sujetos"])[:60]))
    pasan = sum(1 for c in P["candidatas"] if not c["fallas"])
    print("encuadre: %d candidata(s), %d pasa(n) los gates del tramo en 9:16 y 4:5 · nada se escribió%s" % (
        len(P["candidatas"]), pasan, "" if a.mundo else " · mira el cuadro antes de aplicar: `maqueta3d.py cuadro` tras `aplicar`, o prueba varias con `probar --cambios`"))
    return 0 if pasan else 1
