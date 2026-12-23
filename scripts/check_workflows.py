#!/usr/bin/env python3
"""Comprueba que los workflows no se desincronicen entre sí ni con el framework. Solo stdlib.

El sandbox del Workflow no importa módulos, así que hilo.js, dato.js e ideas.js duplican constantes
(PALETAS, PLANTILLAS, HOOKS, REQ, RE_*) y la función pesoX. Este script las extrae por regex y falla si:
  W1 PALETAS difiere entre workflows o de design/tokens.json; AREAS, FORMATOS y ACCESOS de ideas.js ≠ ideas.py
  W2 PLANTILLAS difiere entre hilo.js y dato.js o del catálogo templates/graficos/*.html
  W3 HOOKS difiere entre workflows o de ensamblar.HOOKS; BEATS (hilo.js) difiere de ensamblar.BEATS
  W4 REQ, RE_LINK, RE_BAIT, RE_SUPER o pesoX difieren entre hilo.js y dato.js
  W5 las claves de MODOS de dato.js no coinciden con ensamblar.MODOS["dato"]; las de hilo.js ∪ investigacion.js
     no coinciden con ensamblar.MODOS["hilo"] o se repiten entre ambos (aviso si aún no existen); PERFIL_DEPARTAMENTO
     de hilo.js (desglose de los 22 y mínimo de tuits con canon, /departamento) ≠ ensamblar.PERFIL_DEPARTAMENTO
  W6 investigacion.js: TIPOS_PAGINA igual a informe.TIPOS_PAGINA y MARCADOR_INFORME igual al de ensamblar.py
  W7 gráficos del informe: todo G.<tipo> de investigacion/graficos/*.js tiene plantilla de tarjeta (o está en
     informe.SOLO_DOCUMENTO), campos en informe.CAMPOS_GRAFICO y extractor en ensamblar.CLAVES_DATO; ningún
     G.<tipo> se define dos veces; toda plantilla de tarjeta tiene su G.* (informe.plantillas_sin_g vacío)
  W8 ningún gráfico del informe (salvo el adaptador _comun.js) usa helpers de la tarjeta que leen su DOM o sus variables CSS
     (H.color, H.rampa, H.rampaColor, H.halo, H.periodos, H.textoSobre, H.espacio, H.lienzo, H.leyenda,
     H.anotar, H.cabecera, H.verificar, document.getElementById)
  W9 el bloque común (agentRol, conReparacion, avisar, verificación mecánica, rechequeo) de hilo.js, dato.js,
     investigacion.js y video.js es copia exacta de scripts/workflow_comun.js (lo copia scripts/armar_workflows.py)
  W10 video.js: DURACIONES, TIPOS, FAMILIAS, VISUALES, MECANISMOS_EXPLICA, CIERRE_TIPOS, ENLACES y PUNTAJES son espejos literales de scripts/video.py, y el
     workflow no redefine las constantes del gate (CPS, COLA, RITMO_MAX_S, CARACTERES, DURACION_DEFECTO, VISUALES_DE,
     APERTURAS_PROHIBIDAS), que
     viven solo en video.py
  W11 (retirado el 2026-11-14 con /noticias y /semana: era el espejo del workflow de noticias; los demás conservan su número)
  W12 historia.js: TIPOS (los de video.py más foto, cita y capitulo), FAMILIAS, VISUALES y PUNTAJES (y los escalares de la
     narración, también EJES_MAX_SERIE y PALABRAS_SERIE de /serie) son espejos literales de
      scripts/historia.py; PARTE_SERIE_MAX_S y PALABRAS_POR_MIN (las partes largas del 2026-12-05), de scripts/video.py
  W13 explica.js: TIPOS (los de video.py más cuenta), FAMILIAS, VISUALES, PUNTAJES y MODELOS son espejos literales de
      scripts/explica.py, SEGUN_MAX es su SEGUN_MAX_VIDEO y PARTE_SERIE_MAX_S el de video.py; la tabla MODOS de explica.js (hoy solo explica) tiene las claves
      de explica.MODOS y, por modo, las mismas familias, visuales, puntajes y ejes_obligatorios
  W14 youtube.js: PUNTAJES y los límites del montaje (PUENTE_ORACIONES, PUENTE_CARACTERES, REPRISE_MAX, REVOZAR_MAX,
      DURACION_MIN/MAX) son espejos literales de scripts/youtube.py
  W15 video3d.js: ESCENAS_MIN/MAX, GANCHO_VOZ_S, DURACION_MIN_S/MAX_S y DURACION_MAX_PARTE_S son espejos de scripts/video3d.py; y ni video3d.js ni
      plano.js listan a mano tipos del vocabulario de la maqueta (design/sets3d/vocabulario.json): los agentes leen
      `maqueta3d.py catalogo` y el gate valida. Los rangos completos de gates que nombran los workflows, los comandos y las
      guías de /video-3d (C3D1–C3D<N>, M3D1–M3D<N>) son los del código (video3d.C3D_ULTIMO, maqueta3d.M3D_ULTIMO), y las
      reglas del crítico 3D (3C1–3C<N>) son las de referencias/roles/video-critico/3d.md: el esquema de la crítica de
      video3d.js admite exactamente esas (m594, m615)
  W18 cada workflow pasa `node --check` y no escribe un backtick dentro de una cadena dentro de ${…} (m726: el runtime no
      cargó video3d.js por la línea de la directiva de serie)
  W16 express.js (/noticia-express): DURACION_MIN_S/MAX_S y TECHO_REAL_S son espejos de scripts/express.py, y tampoco lista a
      mano tipos del vocabulario de la maqueta (el director rellena la plantilla); en video3d.js, MUNDOS_EXPRESS (el express
      a medida) es espejo de express.MUNDOS_A_MEDIDA
  W19 encargo3d.js (/videos-comprados): sus topes de briefs son los de video3d.js y las carpetas de cada formato, las de
      video3d.SUFIJO_FORMATO y maqueta3d.CARPETA; admite justo los formatos de encargo3d.FORMATOS

Uso: python3 scripts/check_workflows.py [--quiet]   · salida 0 ok · 1 diferencias
"""
import glob
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
from ensamblar import BEATS, HOOKS, MODOS, CLAVES_DATO, MARCADOR_INFORME, PERFIL_DEPARTAMENTO  # noqa: E402
import informe  # noqa: E402  (TIPOS_GRAFICO, CAMPOS_GRAFICO, SOLO_DOCUMENTO, plantillas_sin_g, snake)

RE_PROHIBIDO = re.compile(r"\bH\.(color|rampa|rampaColor|halo|periodos|textoSobre|espacio|lienzo|leyenda|anotar|cabecera|verificar)\b|document\.getElementById\(")

WF = os.path.join(RAIZ, ".claude", "workflows")
ERRORES, AVISOS = [], []


def err(m): ERRORES.append(m)
def warn(m): AVISOS.append(m)


def fuente(nombre, opcional=False):
    ruta = os.path.join(WF, nombre)
    if not os.path.exists(ruta):
        (warn if opcional else err)("falta %s%s" % (os.path.relpath(ruta, RAIZ), " (aún no existe: /%s no estará disponible)" % nombre[:-3] if opcional else "")); return ""
    return open(ruta, encoding="utf-8").read()


def lista(src, nombre):
    """const NOMBRE = ['a', 'b'] → ['a', 'b'] (None si no está)."""
    m = re.search(r"^const %s = \[(.*?)\]\s*(//.*)?$" % nombre, src, re.M)
    return re.findall(r"'([^']*)'", m.group(1)) if m else None


def bloque(src, inicio, fin=r"^\}"):
    """Texto desde la línea que empieza por `inicio` hasta la primera línea que casa con `fin` (ambas incluidas)."""
    m = re.search(r"^%s.*$" % re.escape(inicio), src, re.M)
    if not m:
        return None
    resto = src[m.start():]
    f = re.search(fin, resto[m.end() - m.start():], re.M)
    if not f:
        return resto
    return resto[: (m.end() - m.start()) + f.end()]


def linea(src, inicio):
    m = re.search(r"^%s.*$" % re.escape(inicio), src, re.M)
    return m.group(0) if m else None


def norm(t):
    return re.sub(r"[ \t]+", " ", t or "").strip()


def claves_modos(src):
    b = bloque(src, "const MODOS = {")
    if not b:
        return None
    return re.findall(r"^\s+(\w+):\s*\{", b, re.M)


def tics_en_cadenas(src):
    """W18 · [(línea, columna)] de cada backtick escrito DENTRO de una cadena '…' o "…" que a su vez está dentro de una
    expresión ${…} de una plantilla. node lo acepta; el parser con que el runtime registra los workflows falló con la
    línea de la directiva de serie de video3d.js («Unexpected token (63:560)», m726), que traía tres. En un prompt, el
    backtick va fuera de la expresión o como TIC (String.fromCharCode(96))."""
    out, i, n, pila, q = [], 0, len(src), [], None

    def pos(k):
        return (src.count("\n", 0, k) + 1, k - (src.rfind("\n", 0, k) + 1) + 1)
    previo = ""   # el último carácter de código que no es espacio: decide si «/» abre una expresión regular
    while i < n:
        c = src[i]
        arriba = pila[-1][0] if pila else None
        if arriba == "T":
            if c == "\\":
                i += 2
            elif c == "`":
                pila.pop()
                previo = "`"
                i += 1
            elif c == "$" and i + 1 < n and src[i + 1] == "{":
                pila.append(["E", 1])
                previo = "{"
                i += 2
            else:
                i += 1
            continue
        if q:
            if c == "\\":
                i += 2
                continue
            if c == q:
                q, previo = None, c
            elif c == "`" and arriba == "E":
                out.append(pos(i))
            elif c == "\n":
                q = None
            i += 1
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "/":
            j = src.find("\n", i)
            i = n if j < 0 else j
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "*":
            j = src.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if c == "/" and (not previo or previo in "(,=:[!&|?{};+-*%<>~^" or previo == "\n"):   # una expresión regular
            j, clase = i + 1, False
            while j < n and src[j] != "\n" and (clase or src[j] != "/"):
                if src[j] == "\\":
                    j += 1
                elif src[j] == "[":
                    clase = True
                elif src[j] == "]":
                    clase = False
                j += 1
            i, previo = j + 1, "/"
            continue
        if c in "'\"":
            q = c
        elif c == "`":
            pila.append(["T"])
        elif arriba == "E" and c == "{":
            pila[-1][1] += 1
        elif arriba == "E" and c == "}":
            pila[-1][1] -= 1
            if pila[-1][1] == 0:
                pila.pop()
        if not c.isspace():
            previo = c
        i += 1
    return out


def revisar_sintaxis():
    """W18: cada workflow pasa `node --check` (si hay node) y no trae backticks dentro de cadenas dentro de ${…}."""
    import shutil
    import subprocess
    node = shutil.which("node")
    if not node:
        warn("W18 no hay node: no se comprobó la sintaxis de los workflows")
    for ruta in sorted(glob.glob(os.path.join(RAIZ, ".claude", "workflows", "*.js"))):
        nombre = os.path.basename(ruta)
        if node:
            r = subprocess.run([node, "--check", ruta], capture_output=True, text=True)
            if r.returncode:
                err("W18 %s no pasa `node --check`: %s" % (nombre, (r.stderr or r.stdout).strip().splitlines()[-1][:160] if (r.stderr or r.stdout).strip() else "?"))
        malos = tics_en_cadenas(open(ruta, encoding="utf-8").read())
        if malos:
            err("W18 %s: backtick dentro de una cadena dentro de ${…} en %s: el runtime puede no cargar el workflow (m726); sácalo a "
                "una constante o usa TIC" % (nombre, ", ".join("%d:%d" % x for x in malos[:6])))


def main():
    quiet = "--quiet" in sys.argv
    hilo, dato, ideas, inv = fuente("hilo.js"), fuente("dato.js"), fuente("ideas.js"), fuente("investigacion.js", opcional=True)
    if not (hilo and dato):
        return fin(quiet)
    tokens = json.load(open(os.path.join(RAIZ, "design", "tokens.json"), encoding="utf-8"))
    paletas = list(tokens.get("paletas", {}).keys())
    catalogo = sorted(os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(RAIZ, "templates", "graficos", "*.html")))

    # W1 paletas
    for nombre, src in (("hilo.js", hilo), ("dato.js", dato), ("ideas.js", ideas), ("investigacion.js", inv)):
        if not src:
            continue
        p = lista(src, "PALETAS")
        if p is None:
            err("W1 %s: no se encontró `const PALETAS = [...]`" % nombre)
        elif sorted(p) != sorted(paletas):
            err("W1 %s PALETAS %s ≠ design/tokens.json %s" % (nombre, p, paletas))
    if ideas:  # W1 también: las enumeraciones de ideas.js frente a ideas.py
        import ideas as _ideas
        for const in ("AREAS", "FORMATOS", "ACCESOS"):
            v = lista(ideas, const)
            if v is None:
                err("W1 ideas.js: no se encontró `const %s = [...]`" % const)
            elif v != getattr(_ideas, const):
                err("W1 ideas.js %s %s ≠ ideas.%s %s" % (const, v, const, getattr(_ideas, const)))
    # W2 plantillas
    for nombre, src in (("hilo.js", hilo), ("dato.js", dato), ("investigacion.js", inv)):
        if not src:
            continue
        p = lista(src, "PLANTILLAS")
        if p is None:
            err("W2 %s: no se encontró `const PLANTILLAS = [...]`" % nombre)
        elif sorted(p) != catalogo:
            err("W2 %s PLANTILLAS ≠ templates/graficos/: sobran %s, faltan %s" % (nombre, sorted(set(p) - set(catalogo)), sorted(set(catalogo) - set(p))))
    # W3 hooks y beats
    for nombre, src in (("hilo.js", hilo), ("dato.js", dato), ("ideas.js", ideas), ("investigacion.js", inv)):
        if not src:
            continue
        h = lista(src, "HOOKS")
        if h is None:
            err("W3 %s: no se encontró `const HOOKS = [...]`" % nombre)
        elif h != HOOKS:
            err("W3 %s HOOKS %s ≠ ensamblar.HOOKS %s" % (nombre, h, HOOKS))
    for nombre, src in (("hilo.js", hilo), ("investigacion.js", inv)):
        if not src:
            continue
        b = lista(src, "BEATS")
        if b is None:
            err("W3 %s: no se encontró `const BEATS = [...]`" % nombre)
        elif b != BEATS:
            err("W3 %s BEATS %s ≠ ensamblar.BEATS %s" % (nombre, b, BEATS))
    # W4 bloques que deben ser idénticos en hilo.js y dato.js
    for etiqueta, extraer in (
        ("REQ", lambda s: bloque(s, "const REQ = {")),
        ("RE_LINK", lambda s: linea(s, "const RE_LINK")),
        ("RE_BAIT", lambda s: linea(s, "const RE_BAIT")),
        ("RE_SUPER", lambda s: linea(s, "const RE_SUPER")),
        ("pesoX", lambda s: bloque(s, "function pesoX(texto) {")),
    ):
        a = extraer(hilo)
        for otro, src in (("dato.js", dato), ("investigacion.js", inv)):
            if not src:
                continue
            c = extraer(src)
            if a is None or c is None:
                err("W4 %s: no se encontró en %s" % (etiqueta, "hilo.js" if a is None else otro))
            elif norm(a) != norm(c):
                err("W4 %s difiere entre hilo.js y %s (copia el bloque de uno al otro)" % (etiqueta, otro))
    # W5 modos: dato.js solo; hilo.js ∪ investigacion.js (cada workflow declara los modos que sirve)
    k = claves_modos(dato)
    if k is None:
        warn("W5 dato.js: aún no tiene `const MODOS = {…}` (modos de ensamblar.MODOS['dato']: %s)" % MODOS["dato"])
    elif sorted(k) != sorted(MODOS["dato"]):
        err("W5 dato.js MODOS %s ≠ ensamblar.MODOS['dato'] %s" % (k, MODOS["dato"]))
    kh, ki = claves_modos(hilo), (claves_modos(inv) if inv else [])
    if kh is None:
        warn("W5 hilo.js: aún no tiene `const MODOS = {…}`")
    else:
        if inv and ki is None:
            err("W5 investigacion.js: no se encontró `const MODOS = {…}`")
        ki = ki or []
        esperado = MODOS["hilo"] if inv else [m for m in MODOS["hilo"] if m != "investigacion"]
        if set(kh) & set(ki):
            err("W5 modos repetidos entre hilo.js e investigacion.js: %s" % sorted(set(kh) & set(ki)))
        if sorted(kh + ki) != sorted(esperado):
            err("W5 hilo.js ∪ investigacion.js MODOS %s ≠ ensamblar.MODOS['hilo'] %s" % (sorted(kh + ki), sorted(esperado)))
    m = re.search(r"^const PERFIL_DEPARTAMENTO = \{\s*desglose:\s*(\d+),\s*minTuitsCanon:\s*(\d+)\s*\}", hilo, re.M)
    if not m:
        err("W5 hilo.js: no se encontró `const PERFIL_DEPARTAMENTO = { desglose: N, minTuitsCanon: N }`")
    elif {"desglose": int(m.group(1)), "minTuitsCanon": int(m.group(2))} != PERFIL_DEPARTAMENTO:
        err("W5 hilo.js PERFIL_DEPARTAMENTO {desglose: %s, minTuitsCanon: %s} ≠ ensamblar.PERFIL_DEPARTAMENTO %s"
            % (m.group(1), m.group(2), PERFIL_DEPARTAMENTO))
    # W6 espejos de investigacion.js
    if inv:
        tp = lista(inv, "TIPOS_PAGINA")
        if tp is None:
            err("W6 investigacion.js: no se encontró `const TIPOS_PAGINA = [...]`")
        elif sorted(tp) != sorted(informe.TIPOS_PAGINA):
            err("W6 investigacion.js TIPOS_PAGINA %s ≠ informe.TIPOS_PAGINA %s" % (sorted(tp), sorted(informe.TIPOS_PAGINA)))
        m = re.search(r"^const MARCADOR_INFORME = '([^']*)'", inv, re.M)
        if not m:
            err("W6 investigacion.js: no se encontró `const MARCADOR_INFORME = '…'`")
        elif m.group(1) != MARCADOR_INFORME:
            err("W6 investigacion.js MARCADOR_INFORME %r ≠ ensamblar.MARCADOR_INFORME %r" % (m.group(1), MARCADOR_INFORME))
    graficos_informe(catalogo)
    video_workflow()
    historia_workflow()
    explica_workflow()
    youtube_workflow()
    video3d_workflow()
    express_workflow()
    encargo_workflow()
    express_historia_workflow()
    revisar_sintaxis()   # W18
    return fin(quiet)


# Espejos de scripts/video.py en video.js y constantes que el workflow NO debe duplicar.
W10_LISTAS = ("DURACIONES", "TIPOS", "FAMILIAS", "VISUALES", "MECANISMOS_EXPLICA", "CIERRE_TIPOS", "ENLACES", "PUNTAJES")
W10_PROHIBIDAS = ("CPS", "COLA", "RITMO_MAX_S", "CARACTERES", "DURACION_DEFECTO", "VISUALES_DE", "APERTURAS_PROHIBIDAS")


def video_workflow():
    """W10: video.js refleja las listas de scripts/video.py y no redefine las constantes del gate."""
    vid = fuente("video.js", opcional=True)
    if not vid:
        return
    try:
        import video as VID
    except Exception as ex:  # video.py importa numeros_es y verificacion; si está a medias, se avisa como error
        err("W10 no se pudo importar scripts/video.py: %s" % ex)
        return
    for nombre in W10_LISTAS:
        js = lista(vid, nombre)
        if js is None:
            err("W10 video.js: no se encontró `const %s = [...]`" % nombre)
            continue
        if not hasattr(VID, nombre):
            err("W10 scripts/video.py no define %s (video.js lo espera)" % nombre)
            continue
        py = list(getattr(VID, nombre))
        if js != py:
            err("W10 video.js %s %s ≠ video.%s %s" % (nombre, js, nombre, py))
    for nombre in W10_PROHIBIDAS:
        if re.search(r"^const %s\b" % nombre, vid, re.M):
            err("W10 video.js define `const %s`: las constantes del gate viven solo en scripts/video.py" % nombre)


def historia_workflow():
    """W12: historia.js refleja las listas de scripts/historia.py."""
    src = fuente("historia.js", opcional=True)
    if not src:
        return
    try:
        import historia as HI
    except Exception as ex:  # noqa: BLE001
        err("W12 no se pudo importar scripts/historia.py: %s" % ex)
        return
    esperado = {"TIPOS": list(HI.VD.TIPOS) + [t for t in HI.TIPOS_PROPIOS if t not in HI.VD.TIPOS],
                "FAMILIAS": list(HI.FAMILIAS), "VISUALES": list(HI.VISUALES), "PUNTAJES": list(HI.PUNTAJES)}
    for nombre, py in esperado.items():
        js = lista(src, nombre)
        if js is None:
            err("W12 historia.js: no se encontró `const %s = [...]`" % nombre)
        elif js != py:
            err("W12 historia.js %s %s ≠ historia.py %s" % (nombre, js, py))
    # escalares de la narración (v3): el workflow valida el RETORNO del guionista con los mismos números que el gate
    escalares = {"PALABRAS_MIN": HI.PALABRAS[0], "PALABRAS_MAX": HI.PALABRAS[1], "SEGUN_MAX": HI.SEGUN_MAX_VIDEO,
                 "ACTOS": len(HI.ACTOS), "HILOS_MIN": HI.HILOS[0], "HILOS_MAX": HI.HILOS[1], "PERSONAJES_MAX": HI.PERSONAJES_MAX,
                 # /serie: la investigación compartida (EJES_MAX_SERIE) y la parte de ≈ 90 s (PALABRAS_SERIE)
                 "EJES_MAX_SERIE": HI.EJES_MAX_SERIE, "PALABRAS_SERIE_MIN": HI.PALABRAS_SERIE[0], "PALABRAS_SERIE_MAX": HI.PALABRAS_SERIE[1],
                 "PALABRAS_CASO_MIN": HI.FORMATOS["historia-caso"]["PALABRAS"][0], "PALABRAS_CASO_MAX": HI.FORMATOS["historia-caso"]["PALABRAS"][1],
                 # SE14 (m132): la última parte suma el resumen; el workflow topa con los mismos números
                 "RESUMEN_EXTRA_S": HI.RESUMEN_EXTRA_S, "RESUMEN_EXTRA_PAL": round(HI.RESUMEN_EXTRA_S * 145 / 60),
                 # 2026-12-05: las partes largas (2–3 partes de hasta 3 min) sacan sus palabras de su objetivo
                 "PARTE_SERIE_MAX_S": HI.VD.PARTE_SERIE_MAX_S, "PALABRAS_POR_MIN": HI.VD.PALABRAS_POR_MIN}
    for nombre, py in escalares.items():
        m = re.search(r"\b%s = (\d+)" % nombre, src)
        if not m:
            err("W12 historia.js: no se encontró `%s = N`" % nombre)
        elif int(m.group(1)) != py:
            err("W12 historia.js %s = %s ≠ historia.py %s" % (nombre, m.group(1), py))


def video3d_workflow():
    """W15: video3d.js frente a scripts/video3d.py, y ningún workflow de la maqueta con tipos del catálogo escritos a mano."""
    src = fuente("video3d.js", opcional=True)
    if not src:
        return
    try:
        import video3d as V3
        import maqueta3d as M3
    except Exception as ex:  # noqa: BLE001
        err("W15 no se pudo importar scripts/video3d.py: %s" % ex)
        return
    escalares = {"ESCENAS_MIN": V3.ESCENAS[0], "ESCENAS_MAX": V3.ESCENAS[1], "GANCHO_VOZ_S": V3.GANCHO_VOZ_S,
                 "DURACION_MIN_S": V3.DURACION_MIN_S, "DURACION_MAX_S": V3.DURACION_MAX_S,
                 "DURACION_MAX_PARTE_S": V3.DURACION_MAX_PARTE_S}   # 2026-12-08: una parte de serie 3D llega a 3 min
    for nombre, py in escalares.items():
        m = re.search(r"\b%s = ([\d.]+)" % nombre, src)
        if not m:
            err("W15 video3d.js: no se encontró `%s = N`" % nombre)
        elif float(m.group(1)) != float(py):
            err("W15 video3d.js %s = %s ≠ video3d.py %s" % (nombre, m.group(1), py))
    tipos = set(M3.vocabulario())
    for nombre in ("video3d.js", "plano.js"):
        for m in re.finditer(r"\[([^\[\]]*)\]", fuente(nombre, opcional=True)):
            a_mano = sorted(set(re.findall(r"'([a-z_]+)'", m.group(1))) & tipos)
            if len(a_mano) >= 2:
                err("W15 %s lista tipos del vocabulario a mano (%s): que los agentes lean `maqueta3d.py catalogo`" % (nombre, ", ".join(a_mano)))
    rangos_video3d(V3, M3, src)


# W15 (m594, m615) · dónde se escriben los rangos completos de gates de /video-3d: workflows, comandos y guías
RANGOS_3D = (".claude/workflows/video3d.js", ".claude/workflows/express.js", ".claude/commands/video-3d.md",
             ".claude/commands/noticia-express.md", "referencias/flujo-video3d.md", "referencias/flujo-express.md",
             "referencias/roles/video3d-director.md", "referencias/roles/video3d-director/*.md", "referencias/roles/video-critico/3d.md",
             "referencias/roles/maqueta-constructor.md", ".claude/agents/video3d-director.md", ".claude/agents/maqueta-constructor.md")
GUIA_CRITICO_3D = "referencias/roles/video-critico/3d.md"


def rangos_mal(texto, ultimos):
    """Los rangos completos «X1–X<n>» de `texto` (también con comilla invertida: `3C1`–`3C13`) cuyo <n> no es el de
    `ultimos` {familia: último}. → [(familia, n escrito, n real)]. Un rango parcial (M3D15–M3D19) no empieza en 1: no cuenta."""
    mal = []
    for fam, real in ultimos.items():
        for m in re.finditer(r"(?<![A-Za-z0-9])`?%s1`?\s*[–-]\s*`?%s(\d+)`?" % (re.escape(fam), re.escape(fam)), texto):
            if int(m.group(1)) != int(real):
                mal.append((fam, int(m.group(1)), int(real)))
    return mal


def reglas_critico_3d(guia):
    """El número de la última regla 3C que define la guía del crítico 3D (sus viñetas «- **3C<n> …»). 0 si no hay."""
    return max([int(n) for n in re.findall(r"^- \*\*3C(\d+)\b", guia, re.M)] or [0])


def patron_regla(src):
    """La expresión regular con que el esquema de la crítica de video3d.js valida `regla` (None si no está)."""
    m = re.search(r"regla: \{ type: 'string', pattern: '([^']+)' \}", src)
    return m.group(1) if m else None


def rangos_video3d(V3, M3, src):
    ruta_guia = os.path.join(RAIZ, GUIA_CRITICO_3D)
    guia = open(ruta_guia, encoding="utf-8").read() if os.path.exists(ruta_guia) else ""
    n3c = reglas_critico_3d(guia)
    if not n3c:
        err("W15 %s no define ninguna regla 3C (viñetas «- **3C<n> …»)" % GUIA_CRITICO_3D)
    ultimos = {"C3D": V3.C3D_ULTIMO, "M3D": M3.M3D_ULTIMO}
    if n3c:
        ultimos["3C"] = n3c
    rutas = []
    for patron in RANGOS_3D:
        rutas += sorted(glob.glob(os.path.join(RAIZ, patron)))
    for ruta in rutas:
        for fam, escrito, real in rangos_mal(open(ruta, encoding="utf-8").read(), ultimos):
            err("W15 %s escribe %s1–%s%d y el último que existe es %s%d (video3d.C3D_ULTIMO, maqueta3d.M3D_ULTIMO o la guía del crítico 3D)"
                % (os.path.relpath(ruta, RAIZ), fam, fam, escrito, fam, real))
    pat = patron_regla(src)
    if not pat:
        err("W15 video3d.js: el esquema de la crítica no valida `regla` con un patrón")
    elif n3c:
        fuera = [n for n in range(1, n3c + 1) if not re.match(pat, "3C%d" % n)]
        if fuera:
            err("W15 video3d.js: el patrón de `regla` no admite %s (la guía del crítico 3D las define)" % ", ".join("3C%d" % n for n in fuera))
        if re.match(pat, "3C%d" % (n3c + 1)):
            err("W15 video3d.js: el patrón de `regla` admite 3C%d, que la guía del crítico 3D no define" % (n3c + 1))


def encargo_workflow():
    """W19: encargo3d.js frente a video3d.js, video3d.py, maqueta3d.py y encargo3d.py."""
    src, base = fuente("encargo3d.js", opcional=True), fuente("video3d.js", opcional=True) or ""
    if not src:
        return
    try:
        import encargo3d as EN3
        import maqueta3d as M3
        import video3d as V3
    except Exception as ex:  # noqa: BLE001
        err("W19 no se pudo importar el motor de /video-3d: %s" % ex)
        return
    for k in ("BRIEFS_MAX", "BRIEFS_POR_MUNDO", "CONSTRUCTORES_MAX"):
        a, b = (re.search(r"\b%s = (\d+)" % k, x) for x in (src, base))
        if not a or not b or a.group(1) != b.group(1):
            err("W19 encargo3d.js: %s no es el de video3d.js" % k)
    m = re.search(r"^const CARPETA = \{(.*?)\}", src, re.M)
    hay = {f: (s, c) for f, s, c in re.findall(r"'([\d:]+)': \['(\w*)', '(\w+)'\]", m.group(1) if m else "")}
    va = {f: (V3.SUFIJO_FORMATO[f], M3.CARPETA[f]) for f in EN3.FORMATOS}
    if hay != va:
        err("W19 encargo3d.js: CARPETA = %s ≠ %s (video3d.SUFIJO_FORMATO, maqueta3d.CARPETA)" % (hay, va))


def express_workflow():
    """W16: express.js frente a scripts/express.py, sin tipos del catálogo escritos a mano."""
    src = fuente("express.js", opcional=True)
    if not src:
        return
    try:
        import express as NX
        import maqueta3d as M3
    except Exception as ex:  # noqa: BLE001
        err("W16 no se pudo importar scripts/express.py: %s" % ex)
        return
    for nombre, py in {"DURACION_MIN_S": NX.DURACION_S[0], "DURACION_MAX_S": NX.DURACION_S[1], "TECHO_REAL_S": NX.TECHO_REAL_S}.items():
        m = re.search(r"\b%s = ([\d.]+)" % nombre, src)
        if not m:
            err("W16 express.js: no se encontró `%s = N`" % nombre)
        elif float(m.group(1)) != float(py):
            err("W16 express.js %s = %s ≠ express.py %s" % (nombre, m.group(1), py))
    tipos = set(M3.vocabulario())
    for m in re.finditer(r"\[([^\[\]]*)\]", src):
        a_mano = sorted(set(re.findall(r"'([a-z_]+)'", m.group(1))) & tipos)
        if len(a_mano) >= 2:
            err("W16 express.js lista tipos del vocabulario a mano (%s): el director lee la plantilla y el digesto" % ", ".join(a_mano))
    # el express A MEDIDA (sin plantilla) se dirige en video3d.js: su tope de mundos es el de NX8
    m = re.search(r"\bMUNDOS_EXPRESS = (\d+)", fuente("video3d.js", opcional=True) or "")
    if not m:
        err("W16 video3d.js: no se encontró `MUNDOS_EXPRESS = N` (el tope de mundos de un express a medida)")
    elif int(m.group(1)) != NX.MUNDOS_A_MEDIDA:
        err("W16 video3d.js MUNDOS_EXPRESS = %s ≠ express.py MUNDOS_A_MEDIDA %s" % (m.group(1), NX.MUNDOS_A_MEDIDA))


def express_historia_workflow():
    """W17: express_historia.js frente a scripts/express.py (la duración) y scripts/express_historia.py (las escenas)."""
    src = fuente("express_historia.js", opcional=True)
    if not src:
        return
    try:
        import express as NX
        import express_historia as XH
    except Exception as ex:  # noqa: BLE001
        err("W17 no se pudo importar scripts/express_historia.py: %s" % ex)
        return
    for nombre, py in {"DURACION_MIN_S": NX.DURACION_S[0], "DURACION_MAX_S": NX.DURACION_S[1], "TECHO_REAL_S": NX.TECHO_REAL_S,
                       "ESCENAS_MIN": XH.ESCENAS[0], "ESCENAS_MAX": XH.ESCENAS[1]}.items():
        m = re.search(r"\b%s = ([\d.]+)" % nombre, src)
        if not m:
            err("W17 express_historia.js: no se encontró `%s = N`" % nombre)
        elif float(m.group(1)) != float(py):
            err("W17 express_historia.js %s = %s ≠ %s en los scripts" % (nombre, m.group(1), py))
    if re.search(r"video3d\.py|plantilla", src):
        err("W17 express_historia.js menciona video3d.py o una plantilla: la noticia en mesa no tiene mundo 3D")


def youtube_workflow():
    """W14: youtube.js refleja las constantes de scripts/youtube.py."""
    src = fuente("youtube.js", opcional=True)
    if not src:
        return
    try:
        import youtube as YT
    except Exception as ex:  # noqa: BLE001
        err("W14 no se pudo importar scripts/youtube.py: %s" % ex)
        return
    js = lista(src, "PUNTAJES")
    if js != list(YT.PUNTAJES):
        err("W14 youtube.js PUNTAJES %s ≠ youtube.py %s" % (js, list(YT.PUNTAJES)))
    escalares = {"PUENTE_ORACIONES": YT.PUENTE_ORACIONES, "PUENTE_CARACTERES": YT.PUENTE_CARACTERES, "REPRISE_MAX": YT.REPRISE_MAX,
                 "REVOZAR_MAX": YT.REVOZAR_MAX, "DURACION_MIN": YT.DURACION_S[0], "DURACION_MAX": YT.DURACION_S[1]}
    for nombre, py in escalares.items():
        m = re.search(r"\b%s = (\d+)" % nombre, src)
        if not m:
            err("W14 youtube.js: no se encontró `%s = N`" % nombre)
        elif int(m.group(1)) != py:
            err("W14 youtube.js %s = %s ≠ youtube.py %s" % (nombre, m.group(1), py))


def explica_workflow():
    """W13: explica.js refleja las listas de scripts/explica.py."""
    src = fuente("explica.js", opcional=True)
    if not src:
        return
    try:
        import explica as EX
    except Exception as ex:  # noqa: BLE001
        err("W13 no se pudo importar scripts/explica.py: %s" % ex)
        return
    esperado = {"TIPOS": list(EX.TIPOS), "FAMILIAS": list(EX.FAMILIAS), "VISUALES": list(EX.VISUALES),
                "PUNTAJES": list(EX.PUNTAJES), "MODELOS": list(EX.MODELOS)}
    for nombre, py in esperado.items():
        js = lista(src, nombre)
        if js is None:
            err("W13 explica.js: no se encontró `const %s = [...]`" % nombre)
        elif js != py:
            err("W13 explica.js %s %s ≠ explica.py %s" % (nombre, js, py))
    m = re.search(r"\bSEGUN_MAX = (\d+)", src)
    if not m or int(m.group(1)) != EX.SEGUN_MAX_VIDEO:
        err("W13 explica.js SEGUN_MAX = %s ≠ explica.py SEGUN_MAX_VIDEO %s" % (m.group(1) if m else "?", EX.SEGUN_MAX_VIDEO))
    m = re.search(r"\bPARTE_SERIE_MAX_S = (\d+)", src)
    if not m or int(m.group(1)) != EX.VD.PARTE_SERIE_MAX_S:
        err("W13 explica.js PARTE_SERIE_MAX_S = %s ≠ video.py %s" % (m.group(1) if m else "?", EX.VD.PARTE_SERIE_MAX_S))
    # la tabla MODOS: mismas claves y, por modo, las mismas familias, visuales, puntajes y ejes
    js_modos = modos_explica(src)
    if js_modos is None:
        err("W13 explica.js: no se encontró `const MODOS = {...}`")
        return
    if list(js_modos) != list(EX.MODOS):
        err("W13 explica.js MODOS %s ≠ explica.py MODOS %s" % (list(js_modos), list(EX.MODOS)))
    for modo, campos in EX.MODOS.items():
        for campo in ("familias", "visuales", "puntajes", "ejes_obligatorios"):
            js, py = (js_modos.get(modo) or {}).get(campo), list(campos[campo])
            if js is None:
                err("W13 explica.js MODOS.%s sin «%s: [...]»" % (modo, campo))
            elif js != py:
                err("W13 explica.js MODOS.%s.%s %s ≠ explica.py %s" % (modo, campo, js, py))


def modos_explica(src):
    """const MODOS = { modo: { campo: ['a', 'b'], … }, … } de explica.js → {modo: {campo: [...]}} (None si no está)."""
    b = bloque(src, "const MODOS = {")
    if not b:
        return None
    out, actual = {}, None
    for ln in b.splitlines()[1:]:
        m = re.match(r"^  (\w+): \{\s*$", ln)
        if m:
            actual = out.setdefault(m.group(1), {})
            continue
        m = re.match(r"^\s+(\w+): \[(.*?)\],?\s*$", ln)
        if m and actual is not None:
            actual[m.group(1)] = re.findall(r"'([^']*)'", m.group(2))
    return out


def graficos_informe(catalogo):
    """W7 y W8: el motor de gráficos del informe frente al catálogo de tarjetas."""
    tipos, cat = informe.TIPOS_GRAFICO, {informe.snake(c) for c in catalogo}
    sobran = sorted(tipos - cat - informe.SOLO_DOCUMENTO)
    if sobran:
        err("W7 G.* sin plantilla de tarjeta ni en informe.SOLO_DOCUMENTO: %s" % ", ".join(sobran))
    faltan = sorted(informe.plantillas_sin_g())
    if faltan:
        err("W7 plantillas de tarjeta sin G.* en investigacion/graficos/ (el informe debe poder dibujar todo el catálogo): %s" % ", ".join(faltan))
    sin_campos = sorted(tipos - set(informe.CAMPOS_GRAFICO))
    if sin_campos:
        err("W7 G.* sin entrada en informe.CAMPOS_GRAFICO: %s" % ", ".join(sin_campos))
    sin_claves = sorted(t for t in tipos - informe.SOLO_DOCUMENTO if informe.kebab(t) not in CLAVES_DATO)
    if sin_claves:
        err("W7 G.* sin extractor en ensamblar.CLAVES_DATO: %s" % ", ".join(sin_claves))
    vistos = {}
    for ruta in sorted(glob.glob(os.path.join(RAIZ, "investigacion", "graficos", "*.js"))):
        src = open(ruta, encoding="utf-8").read()
        for t in informe.RE_G.findall(src):
            if t in vistos:
                err("W7 G.%s definido dos veces: %s y %s" % (t, vistos[t], os.path.basename(ruta)))
            vistos[t] = os.path.basename(ruta)
        if os.path.basename(ruta) == "_comun.js":
            continue  # GX es el adaptador: envuelve H.rampa (solo en panel) y H.* puros; los G.* solo usan GX.*
        for k, linea_src in enumerate(src.split("\n"), 1):
            m = RE_PROHIBIDO.search(linea_src)
            if m and not linea_src.lstrip().startswith("//"):
                err("W8 %s:%d usa %s (helper de la tarjeta; en el informe se pinta con col.* y GX.*)" % (os.path.relpath(ruta, RAIZ), k, m.group(0)))

    # W9 el bloque común de hilo.js, dato.js e investigacion.js es copia exacta de scripts/workflow_comun.js
    import armar_workflows as AW
    for w in AW.WORKFLOWS:
        src = AW.bloque_de(w)   # entero, o solo el núcleo en los de AW.SOLO_NUCLEO (m594)
        with open(os.path.join(RAIZ, ".claude", "workflows", w), encoding="utf-8") as fh:
            p = AW.partes(fh.read())
        if not p:
            err("W9 %s: faltan los marcadores del bloque común (%s … %s)" % (w, AW.INI, AW.FIN))
        elif p[1] != src:
            err("W9 %s: el bloque común difiere de scripts/workflow_comun.js (edita ese archivo y corre python3 scripts/armar_workflows.py)" % w)


def fin(quiet):
    for a in AVISOS:
        print("AVISO  " + a)
    for e in ERRORES:
        print("ERROR  " + e, file=sys.stderr)
    if not quiet or ERRORES:
        print("[check_workflows] %d error(es) · %d aviso(s)" % (len(ERRORES), len(AVISOS)))
    return 1 if ERRORES else 0


if __name__ == "__main__":
    sys.exit(main())
