#!/usr/bin/env python3
"""El banco de pruebas de un módulo del vocabulario de la maqueta 3D (lo usa el agente maqueta-constructor).

Un módulo es `video/maqueta/<clase>/<tipo>.js` + su ficha `<tipo>.json` (+ `scripts/maqueta_tipos/<tipo>.py` si hace
falta); contrato en referencias/diseno/maqueta3d.md («Añadir vocabulario»). Antes de entrar al catálogo
(design/sets3d/vocabulario.json, que escribe SOLO `maqueta3d.py catalogo --registrar`) pasa por aquí:

  1. Lint del módulo: se registra en MAQ.<CLASE> con su nombre; sin red (`https?://`, fetch, import()); sin colores
     escritos (`#hex`, `0xRRGGBB`, `rgb(`, `hsl(`: llegan en ctx.COL y ctx.lin); sin azar ni reloj (`Math.random`,
     `Date.now`, `performance.now`, `new Date`, `setTimeout`, `setInterval`, `requestAnimationFrame`: seek puro, el
     azar fijo es ctx.hash). Sus reglas en Python, si las hay, compilan.
  2. La ficha: completa y su `ejemplo` pasa el validador genérico (maqueta3d.revisar_ficha / validar_campos).
  3. Una maqueta mínima armada con el `ejemplo` (sobre la maqueta base de su escala: la de prueba del motor para
     `pais`; para otra escala, un `video/maqueta/fixture/*.json` cuyo `mundo.escala` sea esa; o la que pases con
     --maqueta) → `maqueta3d.py cuadro` con el módulo inyectado en el catálogo (sin registrarlo todavía):
       · PUREZA: el mismo segundo dibujado por dos caminos (seek directo, en una página nueva; y tras recorrer otros
         segundos antes) da el mismo cuadro (PSNR ≥ 45 dB; idénticos = inf). Un módulo que acumula estado entre
         cuadros, o que usa azar, falla aquí.
       · tiempo por cuadro (aviso por encima de 3 s);
       · hoja de contacto 9:16 y 4:5 (para mirarla UNA vez).
     Las hojas se dibujan en dos tandas, a la vez (m582: un proceso por hoja; ≈ 12 s en vez de ≈ 23): primero el seek
     directo y el recorrido; luego la hoja sin el módulo, el 4:5, la otra hora y el estilo claro. El resultado y los
     mensajes son los de siempre; MAQUETA_MODULO_EN_FILA=1 las dibuja de una en una.
     Un `objeto` se prueba con la primera pieza del catálogo que lo `usa` (si la pieza lleva `objeto`, dibujando ESE
     objeto); una `anotacion`, con su ejemplo en `anotaciones` (de t = 0.6 a t + lo que dure su ejemplo); un `mundo` se prueba con --maqueta (una
     maqueta que lo use); sin ella, solo lint y ficha (aviso).

     La maqueta mínima (m279): su cámara mira el CENTRO del ejemplo a media distancia de lectura (`distancia_m` de la
     ficha, o la de la pieza que el evento mueve); un mundo de cerca se dibuja de día en el estilo con `horas` y la hoja
     de la OTRA HORA, de noche (también con --maqueta si su estilo declara `horas`). La pieza que nombra el ejemplo de un
     evento se respeta (m380): la de la base si ya la trae, el tipo de `piezas` del parámetro, el de `necesita`, o el tipo
     que se llama como el id; `necesita` (m280) suma el ejemplo de esos tipos (las `luces` de encender). Una pieza sin
     x/y ni polígono que no publica `_cosas` da un aviso (M3D15–M3D16 la medirían en 0 %; m347).

Subcomandos:
  check <clase>/<tipo> [--maqueta M] [--sin-render] [--salida DIR] [--estilo E] [--hora H] [--mira LON,LAT]
        <clase>: piezas | eventos | objetos | anotaciones | mundos (o pieza, evento, objeto, anotacion, mundo). Salida por defecto:
        sesiones/_modulos/<tipo>/ (cuadros, hojas, maqueta de prueba, check.json). De esa carpeta se borra SOLO lo que el
        check escribe (m299, m374): las maquetas de prueba que guardaste ahí se quedan. Última línea: RETORNO {json}.
  registrar <clase>/<tipo> [--maqueta M] [--sin-render] [--redibujar]
        corre el check y, si pasa, `maqueta3d.py catalogo --registrar` (el único escritor del catálogo). Si el último check
        pasó con estos mismos archivos (check.json), no vuelve a dibujar ni pisa sus hojas; sin --maqueta usa la de ese
        check (m353).

No edita motor.js, maqueta3d.py ni otro módulo. Exit: 0 ok · 1 falla · 2 uso incorrecto.
"""
import argparse
import tempfile
import contextlib
import copy
import io
import json
import os
import py_compile
import re
import shutil
import subprocess
import sys
import time
import types

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import maqueta3d as M3  # noqa: E402  (solo se importa: este script no lo edita)
import maqueta_escena as ESC  # noqa: E402

SALIDA = os.path.join(RAIZ, "sesiones", "_modulos")
PSNR_MIN = 45.0          # dB: por encima, el mismo cuadro (el rasterizado de la GPU puede mover ±1 nivel algún píxel)
S_POR_CUADRO_AVISO = 3.0
S_POR_CUADRO_TOPE = 0.6   # m830: el tope del constructor (referencias/roles/maqueta-constructor.md) vivía solo en la prosa: se avisa y queda en check.json
# EL PESO DE VERDAD (2026-12-12): `s_por_cuadro` es tiempo de reloj de un snapshot (arrancar Chrome, capturar un PNG): sube
# con la carga de la máquina (otros constructores, un render) y casi no con lo que el módulo dibuja. Medido en entregados
# (`maqueta3d.py medir`): un mundo de 7.6 millones de triángulos y 31,725 instancias se dibuja en 7 ms, y un render gasta
# ≈ 55–70 ms por cuadro en capturar. Por eso el aviso de aligerar sale del DIBUJO medido en la página (`ms_dibujo`), y
# el tiempo de reloj solo cuenta si la página no pudo medirse. Ningún tope de triángulos: el detalle no es lo que cuesta.
MS_DIBUJO_AVISO = 25.0    # desde aquí el dibujo le suma más de un tercio a cada cuadro del render
MS_DIBUJO_LENTO = 60.0    # el dibujo ya tarda lo que la captura: el render de ese mundo va al doble
SINGULAR = {v: k for k, v in M3.CLASES.items()}   # piezas → pieza
# lo que el lint añade a maqueta3d.revisar_ficha (que ya mira #hex, red, Math.random, Date.now, performance.now, new Date)
LINT = [
    (re.compile(r"\b0x[0-9a-fA-F]{6}\b"), "un color escrito a mano (0xRRGGBB): los colores llegan del estilo (ctx.COL, ctx.lin)"),
    (re.compile(r"\b(?:rgba?|hsla?)\s*\(\s*\d"), "un color escrito a mano (rgb()/hsl()): los colores llegan del estilo (ctx.COL, ctx.lin)"),
    (re.compile(r"\b(?:setTimeout|setInterval|requestAnimationFrame)\s*\("), "nada de temporizadores: el motor pide cada cuadro con su t (seek puro)"),
    (re.compile(r"\b(?:localStorage|sessionStorage|indexedDB)\b"), "nada de estado guardado en el navegador: cada cuadro es función pura de t"),
    (re.compile(r"\bdocument\.(?:createElement\s*\(\s*['\"]script|write)\b"), "el módulo no carga scripts: todo llega en ctx"),
]


def reservados():
    """m305: los uniformes que trae ctx.uComun() (el fondo, la resolución, el grano, la niebla, la hora, el segundo y la
    sombra), leídos de motor.js: un módulo que los esparce (`...ctx.uComun()`) y declara uno con el mismo nombre lo pisa
    sin aviso (un uRes propio rompe el ancho de las cintas)."""
    src = M3.cargar_texto(os.path.join(M3.MOTOR, "motor.js"))
    out = set()
    for nombre in ("uComun", "U_SOMBRA"):
        m = re.search(r"const %s = (?:\(\) => )?\(?\{(.*?)\}\)?;\s*$" % nombre, src, re.M)
        if m:
            out |= set(claves_de_primer_nivel(m.group(1))) - {"value"}
    return out


def claves_de_primer_nivel(cuerpo):
    """Las claves `k:` del primer nivel de un objeto literal (sin las de los objetos anidados)."""
    plano, prof = [], 0
    for c in cuerpo:
        prof += c in "{(["
        prof -= c in "})]"
        plano.append(c if prof == 0 else " ")
    return re.findall(r"(?:^|,)\s*(?:\.\.\.[\w.()]+\s*,\s*)?([A-Za-z_]\w*)\s*:", "".join(plano))


def pisa_reservados(src):
    """[(uniforme, contexto)] de los objetos `{ ...ctx.uComun(), … }` que declaran un uniforme reservado."""
    res, out = reservados(), []
    for m in re.finditer(r"\.\.\.\s*(?:ctx\.)?uComun\(\)", src):
        i, prof, fin = m.end(), 0, None
        while i < len(src):
            c = src[i]
            if c in "{([":
                prof += 1
            elif c in "})]":
                if prof == 0:
                    fin = i
                    break
                prof -= 1
            i += 1
        for k in claves_de_primer_nivel(src[m.end():fin]):
            if k in res:
                out.append((k, src[m.start():m.start() + 60]))
    return out


def sin_comentarios(js):
    js = re.sub(r"/\*.*?\*/", "", js, flags=re.S)
    return re.sub(r"(^|[^:\\])//[^\n]*", r"\1", js)


def partir(spec):
    """«piezas/onda» o «evento/onda» → (clase singular, carpeta, tipo) o None."""
    m = re.fullmatch(r"([a-z]+)/([a-z][a-z0-9_]*)", spec or "")
    if not m:
        return None
    c = m.group(1)
    clase = c if c in M3.CLASES else SINGULAR.get(c)
    return (clase, M3.CLASES[clase], m.group(2)) if clase else None


def sintaxis(js, nombre):
    """El módulo tiene que ser JavaScript válido: con un error de sintaxis la página no carga, la hoja sale vacía y el
    check daba «ok» (visto el 2026-11-16). Se revisa con `node --check` sobre una copia .mjs; sin node no se revisa."""
    node = shutil.which("node")
    if not node:
        return []
    with tempfile.TemporaryDirectory() as d:
        copia = os.path.join(d, "modulo.mjs")
        shutil.copyfile(js, copia)
        r = subprocess.run([node, "--check", copia], capture_output=True, text=True)
    if r.returncode == 0:
        return []
    lineas = [l for l in r.stderr.splitlines() if l.strip()]
    donde = next((l.rsplit(":", 1)[-1] for l in lineas if "modulo.mjs:" in l), "?")
    que = next((l for l in lineas if "Error" in l), "error de sintaxis")
    return ["%s: no es JavaScript válido (línea %s: %s)" % (nombre, donde, que.strip())]


RE_PUBLICA = re.compile(r"\bMAQ\.[A-Z_]+\s*=|\bMAQ\[|publicar[A-Z]\w*\(")
RE_LEE_FASE = re.compile(r"\bctx\.(?:fase|faseEscrita|reloj|relojEscrito)\(")


def avisos_nucleo(clase, carpeta, tipo):
    """m636, m831 · lo que el contrato pide (referencias/diseno/maqueta3d.md) y el lint no hacía cumplir. Son AVISOS (hay
    módulos entregados que lo hacen así): una PIEZA que no publica su estado (MAQ.<TIPO>) ni lee una fase (el evento que la
    gobierne tendrá que copiar sus cuentas: el aviso NÚCLEO más repetido); leer `ctx.cuadro.fases[...]` con `in` (es
    ctx.faseEscrita) y leer `ctx.M.eventos` directamente («la fase manda»)."""
    try:
        src = sin_comentarios(M3.cargar_texto(os.path.join(M3.MOTOR, carpeta, tipo + ".js")))
    except OSError:
        return []
    out = []
    # solo las piezas que ALGÚN evento del catálogo gobierna (su ficha la `necesita`): una ruta o una frontera no tienen fase
    gobernadas = {t for f_ in M3.vocabulario().values() if f_.get("clase") == "evento" for t, _ in necesita_de(f_)}
    if clase == "pieza" and tipo in gobernadas and not RE_PUBLICA.search(src) and not RE_LEE_FASE.search(src):
        out.append("NÚCLEO: la pieza no publica su estado (MAQ.%s = {…}) ni lee ctx.fase: un evento que la gobierne tendrá que copiar sus cuentas "
                   "(m636). Publica lo que otro necesita (alturas, rutas, casas con ctx.publicarCasas) o lee su fase" % tipo.upper())
    if re.search(r"\bin\s+(?:ctx\.)?cuadro\.fases\b|\bcuadro\.fases\[[^\]]+\]", src):
        out.append("NÚCLEO: lee ctx.cuadro.fases directamente: usa ctx.fase(id, nombre) y ctx.faseEscrita(id, nombre) (m831)")
    if re.search(r"\bctx\.M\.eventos\b", src) and clase != "evento":
        out.append("NÚCLEO: lee ctx.M.eventos: una pieza obedece a su fase (ctx.fase / ctx.faseEscrita), no busca su evento en la maqueta (m831)")
    return out


def lint(clase, carpeta, tipo):
    """→ (ficha o None, fallas). Usa maqueta3d.revisar_ficha (ficha + lint base) y añade lo de LINT."""
    js, fj = os.path.join(M3.MOTOR, carpeta, tipo + ".js"), os.path.join(M3.MOTOR, carpeta, tipo + ".json")
    f = []
    if not os.path.isfile(js):
        f.append("%s/%s.js no existe (el módulo)" % (carpeta, tipo))
    if not os.path.isfile(fj):
        f.append("%s/%s.json no existe (la ficha)" % (carpeta, tipo))
    if f:
        return None, f
    try:
        fi = M3.cargar_json(fj)
    except ValueError as e:
        return None, ["%s/%s.json: no es JSON válido (%s)" % (carpeta, tipo, e)]
    f += M3.revisar_ficha(fi, clase, tipo, js)
    f += sintaxis(js, "%s/%s.js" % (carpeta, tipo))
    src = sin_comentarios(M3.cargar_texto(js))
    for rx, motivo in LINT:
        m = rx.search(src)
        if m:
            f.append("%s/%s.js: %s («%s»)" % (carpeta, tipo, motivo, m.group(0)))
    for k, donde in pisa_reservados(src):
        f.append("%s/%s.js: el uniforme «%s» es de ctx.uComun() y lo pisa (cámbiale el nombre; reservados en "
                 "referencias/diseno/maqueta3d.md «Uniformes reservados») («%s…»)" % (carpeta, tipo, k, donde))
    for u in (fi.get("usa") or []) if isinstance(fi, dict) else []:
        if u not in M3.vocabulario():
            f.append("%s/%s.json: `usa` «%s», que no está en el catálogo (regístralo antes)" % (carpeta, tipo, u))
    # m280: `necesita` (opcional) = los tipos de pieza cuyo ejemplo entra en la maqueta mínima (un evento sobre las luces)
    nec = fi.get("necesita") if isinstance(fi, dict) else None
    if nec is not None:
        if not (isinstance(nec, list) and all(isinstance(t, str) or (isinstance(t, dict) and isinstance(t.get("tipo"), str)) for t in nec)):
            f.append("%s/%s.json: `necesita` es una lista de tipos de pieza del catálogo (o {tipo, …}: ese tipo con parámetros propios para la prueba)" % (carpeta, tipo))
        else:
            for t, _ in necesita_de(fi):
                if (M3.vocabulario().get(t) or {}).get("clase") != "pieza":
                    f.append("%s/%s.json: `necesita` «%s», que no es una pieza del catálogo" % (carpeta, tipo, t))
    prep = fi.get("prepara") if isinstance(fi, dict) else None
    if prep is not None and not (clase == "evento" and isinstance(prep, list) and prep
                                 and all(isinstance(e, dict) and (M3.vocabulario().get(e.get("tipo")) or {}).get("clase") == "evento" for e in prep)):
        f.append("%s/%s.json: `prepara` (solo eventos) es la lista de eventos del catálogo que van ANTES del ejemplo en su prueba ({tipo, t, dur, …})" % (carpeta, tipo))
    rg = os.path.join(M3.REGLAS_DIR, tipo + ".py")
    if os.path.isfile(rg):
        try:
            py_compile.compile(rg, doraise=True)
        except py_compile.PyCompileError as e:
            f.append("scripts/maqueta_tipos/%s.py no compila: %s" % (tipo, str(e).strip().splitlines()[-1]))
    return fi, f


def inyectar(fi, carpeta, tipo):
    """El módulo entra en el catálogo EN MEMORIA (sin escribir vocabulario.json) para poder dibujarlo antes de registrarlo."""
    v = dict(M3.vocabulario())
    e = dict(fi)
    e["modulo"] = "%s/%s.js" % (carpeta, tipo)
    e["reglas"] = "scripts/maqueta_tipos/%s.py" % tipo if os.path.isfile(os.path.join(M3.REGLAS_DIR, tipo + ".py")) else None
    v[tipo] = e
    import copy
    v = {k: copy.deepcopy(x) for k, x in v.items()}
    M3.expandir_objetos(list(v.values()))   # actor y flujo aceptan el objeto nuevo antes de registrarlo
    M3._VOCAB["v"] = v
    M3._REGLAS.pop(tipo, None)


def necesita_de(fi):
    """`necesita` de una ficha → [(tipo de pieza, parámetros propios)]. Cada entrada es un tipo («luces»: entra su ejemplo) o
    {tipo, …}: su ejemplo con esos parámetros encima, para que el ejemplo del módulo SE VEA en su prueba (las luces
    apagadas que `encender` prende; el flujo sobre los carriles de la avenida que `cerrarcalle` cierra)."""
    out = []
    for x in (fi.get("necesita") or []) if isinstance(fi, dict) else []:
        if isinstance(x, str):
            out.append((x, {}))
        elif isinstance(x, dict) and isinstance(x.get("tipo"), str):
            out.append((x["tipo"], {k: v for k, v in x.items() if k != "tipo"}))
    return out


def bases_de(escala):
    """Las maquetas base de una escala → [(maqueta, ruta)]: la de prueba del motor (pais) y los fixtures de UN mundo cuyo
    mundo.escala sea esa (en orden de nombre)."""
    cand = [M3.FIXTURE] + sorted(os.path.join(os.path.dirname(M3.FIXTURE), n) for n in os.listdir(os.path.dirname(M3.FIXTURE))
                                 if n.endswith(".json") and os.path.join(os.path.dirname(M3.FIXTURE), n) != M3.FIXTURE)
    out = []
    for ruta in cand:
        try:
            m = M3.cargar_json(ruta)
        except (OSError, ValueError):
            continue
        if isinstance(m.get("mundo"), dict) and (m["mundo"].get("escala") or "pais") == escala:
            out.append((m, ruta))
    return out


def base_de(escala):
    """La primera maqueta base de una escala (o None, None)."""
    return (bases_de(escala) or [(None, None)])[0]


def maqueta_minima(clase, tipo, fi, mira=None):
    """→ (maqueta, t_foco, tiempos de la hoja, nota) o (None, …, motivo). El ejemplo de la ficha sobre la base de su escala,
    con la cámara quieta que lo encuadra (m279): mira su centro a media distancia de lectura (`distancia_m` de la ficha);
    `mira` ([lon, lat] o [x, y] en un esquema; m380) la fuerza."""
    V = M3.vocabulario()
    if clase == "objeto":
        duenas = sorted(t for t, f in V.items() if f["clase"] == "pieza" and tipo in (f.get("usa") or []))
        if not duenas:
            return None, 0, [], "objeto sin pieza que lo `usa` en el catálogo: pasa --maqueta con una maqueta que lo dibuje"
        fd = copy.deepcopy(V[duenas[0]])
        if "objeto" in (fd.get("parametros") or {}):   # la pieza dibuja ESTE objeto (actor: `objeto`)
            fd["ejemplo"]["objeto"] = tipo
        r = maqueta_minima("pieza", duenas[0], fd, mira)
        return r[:3] + (("objeto probado con la pieza «%s» · %s" % (duenas[0], r[3])) if r[0] is not None else r[3],)
    if clase == "mundo":
        return None, 0, [], "un mundo se prueba con --maqueta (una maqueta que lo use)"
    # la base: la primera, entre las de sus escalas, sobre la que el ejemplo SE RESUELVE (un ejemplo de esquema —un camino
    # «eje», una receta— no existe en el set de una ciudad): si ninguna lo resuelve, la primera (el check dirá por qué)
    bases = [b for esc in fi["escalas"] for b in bases_de(esc)]
    # m510, m513: la ficha puede decir sobre qué base se prueba (`base_prueba`: el nombre de un fixture, p. ej.
    # «esquema_liso» para una pieza en corte que la autopista de esquema_carretera tapaba)
    if fi.get("base_prueba"):
        bases.sort(key=lambda b: os.path.splitext(os.path.basename(b[1]))[0] != fi["base_prueba"])
    if not bases:
        return None, 0, [], "no hay maqueta base de escala %s (video/maqueta/fixture/*.json con mundo.escala): pasa --maqueta" % "/".join(fi["escalas"])
    primera = None
    for base, ruta in bases:
        r = _minima_sobre(base, ruta, clase, tipo, fi, V)
        if r[0] is None:
            return r
        primera = primera or r
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                R = M3.resolver(copy.deepcopy(r[0]), "9:16", [])
        except Exception:
            continue
        return encuadrar(r, R, clase, fi, V, mira)
    if primera and primera[0] is not None and mira is not None:
        primera[0]["camara"][0]["mira"] = list(mira)
    return primera


def _minima_sobre(m, ruta, clase, tipo, fi, V):
    """El ejemplo de la ficha sobre UNA maqueta base → (maqueta, t_foco, tiempos de la hoja, nota)."""
    m = copy.deepcopy(m)
    ej = copy.deepcopy(fi["ejemplo"])
    piezas = []
    if clase == "pieza":
        piezas.append(ej)
        prota, t0, dur = ej.get("id"), 0.0, 4.0
    else:
        dur = float(ej.get("dur", ej.get("hasta", 2.6) - ej.get("t", 0.6)) if clase == "anotacion" else ej.get("dur", 2.0))
        t0 = 0.6
        ej["t"] = t0
        if clase == "anotacion":
            ej["hasta"] = round(t0 + dur, 2)
        base_ids = {p.get("id"): p for p in (m["mundo"].get("piezas") or [])}
        necesita = [t for t, _ in necesita_de(fi) if t in V and V[t]["clase"] == "pieza"]
        propias = {ov["id"]: (t, ov) for t, ov in necesita_de(fi) if ov.get("id") and t in V and V[t]["clase"] == "pieza"}
        for nombre, d in (fi.get("parametros") or {}).items():   # las piezas a las que apunta el evento
            if d["tipo"] == "pieza" and ej.get(nombre):
                pid = ej[nombre]
                if any(x["id"] == pid for x in piezas):
                    continue
                if pid in base_ids:              # m380: la base ya trae esa pieza (el trébol de una ciudad): se respeta
                    piezas.append(copy.deepcopy(base_ids[pid]))
                    continue
                # m380: la pieza del ejemplo se RESPETA: su tipo es el que la ficha dice (`piezas` del parámetro o
                # `necesita`), o el tipo que se llama como el id («pieza»: «trebol» → la pieza trebol); nunca un actor
                # cualquiera (antes se tomaba el primer tipo en orden alfabético y la maqueta no resolvía, M3D2)
                if pid in propias:   # la ficha dice cómo es ESA pieza en la prueba ({tipo, id, …} en `necesita`)
                    p = copy.deepcopy(V[propias[pid][0]]["ejemplo"]); p.update(copy.deepcopy(propias[pid][1]))
                    piezas.append(p)
                    continue
                tipos_ok = [t for t in (d.get("piezas") or []) if t in V] or [t for t in necesita if t in V] or \
                           ([pid] if pid in V and V[pid]["clase"] == "pieza" else [])
                if not tipos_ok:
                    return None, 0, [], ("el ejemplo apunta a la pieza «%s» y la ficha no dice de qué tipo es: pon `piezas` en el "
                                         "parámetro «%s», o `necesita` en la ficha, o pasa --maqueta" % (pid, nombre))
                p = copy.deepcopy(V[tipos_ok[0]]["ejemplo"]); p["id"] = pid
                piezas.append(p)
        prota = piezas[0]["id"] if piezas else None
        # m374: un evento que se ubica por `lugar` (transformar: dónde pasa la obra) y no lo trae en su ejemplo toma el de
        # la pieza sobre la que actúa (el trébol del ejemplo de trebol), en vez de no resolver
        par = fi.get("parametros") or {}
        if (par.get("lugar") or {}).get("tipo") == "lugar" and ej.get("lugar") is None and piezas and piezas[0].get("lugar") is not None:
            ej["lugar"] = copy.deepcopy(piezas[0]["lugar"])
    # m280: `necesita` (ficha) = los tipos de pieza cuyo ejemplo entra en la maqueta mínima aunque ningún parámetro los nombre
    # (encender y parpadear prenden las luces de una pieza `luces`)
    for t_n, ov in necesita_de(fi):
        if not (t_n in V and V[t_n]["clase"] == "pieza" and t_n != tipo):
            continue
        ya = next((x for x in piezas if (x.get("id") == ov["id"] if ov.get("id") else x.get("tipo") == t_n)), None)
        if ya is not None:
            ya.update(copy.deepcopy(ov))   # ya entró por un parámetro: lleva los parámetros propios de la prueba
            continue
        p = copy.deepcopy(V[t_n]["ejemplo"])
        p.update(copy.deepcopy(ov))
        if any(x["id"] == p.get("id") for x in piezas):
            p["id"] = "%s-%s" % (p.get("id") or t_n, len(piezas))
        piezas.append(p)
    total = round(max(4.0, t0 + dur + 1.5), 2)
    m["mundo"]["piezas"] = piezas
    # `prepara` (ficha de un evento): lo que tiene que pasar ANTES para que su ejemplo exista (cocinas marca las casas de un
    # barrio: sin un `gente` repartir antes no hay barrios). Entran en la prueba con y sin el módulo
    prepara = [dict(copy.deepcopy(e), t=float(e.get("t", 0.0)), dur=float(e.get("dur", 0.3))) for e in (fi.get("prepara") or []) if isinstance(e, dict)]
    m["eventos"] = (prepara + [ej]) if clase == "evento" else []
    m["anotaciones"] = [ej] if clase == "anotacion" else []
    m["marcas"] = []
    m["camara"] = [dict(m["camara"][0], t=0.0)]          # cámara quieta: la prueba mira el módulo, no el vuelo
    if prota:
        m["protagonista"] = prota
    else:
        m.pop("protagonista", None)
    m["duracion_s"] = total
    C = m["capa"]
    C["titulares"] = [{"t": 0.0, "hasta": total, "kicker": "Prueba de módulo", "texto": "%s/%s" % (M3.CLASES[clase], tipo)}]
    C["cifras"] = []
    C["palabras"] = []
    for k in ("seguir", "cierre", "aviso"):
        C.pop(k, None)
    if "progreso" in C:
        C["progreso"] = {"actos": [0.0]}
    m["_comentario"] = "Maqueta mínima de maqueta_modulo.py para %s/%s (no es un video)." % (M3.CLASES[clase], tipo)
    foco = round(t0 + dur * 0.6, 2) if clase != "pieza" else round(total * 0.5, 2)
    hoja = sorted({0.0, round(t0 + dur * 0.25, 2), foco, round(min(total - 0.1, t0 + dur + 0.3), 2)} if clase != "pieza"
                  else {0.0, round(total * 0.25, 2), foco, round(total - 0.2, 2)})
    return m, foco, hoja, "sobre %s" % os.path.relpath(ruta, RAIZ)



# ---------- m279 · la cámara de la maqueta mínima encuadra el ejemplo ----------
def a_mira(S, x, y):
    """(x, y) de la escena → la referencia que entiende `camara[].mira`: [x, y] en un esquema, [lon, lat] en pais y ciudad."""
    if S.escala == "esquema":
        return [round(x, 2), round(y, 2)]
    P = S.P
    k_lon, k_lat = (P["m_lon"], P["m_lat"]) if "m_lon" in P else (P["km_lon"], P["km_lat"])
    return [round(P["lon0"] + x / k_lon, 6), round(P["lat0"] + y / k_lat, 6)]


def caja_xy(pts):
    xs, ys = [q[0] for q in pts], [q[1] for q in pts]
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


def caja_pieza(R, pid, t):
    """La caja (x0, y0, x1, y1) en unidades de la escena de lo que dibuja una pieza resuelta: su punto, su polígono, sus
    `_cosas`, el actor donde va en t o sus `tramos` (las líneas). None si no se sabe dónde está."""
    pz = next((p for p in R["piezas"] if p["id"] == pid), None)
    if not pz:
        return None
    M = (R.get("_moviles") or {}).get(pid)
    if pz["tipo"] in ("actor", "flujo") and M:
        pts = [M.en(t, n)[:2] for n in range(len(M) if pz["tipo"] == "flujo" else 1) if M.en(t, n)[5]]
        if pts:
            c = caja_xy(pts)
            return c if pz["tipo"] == "flujo" else (c[0] - 4 / R["mundo"]["unidad_m"], c[1] - 4 / R["mundo"]["unidad_m"],
                                                     c[2] + 4 / R["mundo"]["unidad_m"], c[3] + 4 / R["mundo"]["unidad_m"])
    if pz.get("_cosas"):
        pts = []
        for k in pz["_cosas"]:
            hx, hy = max(k["l_m"], k["a_m"]) / 2 / R["mundo"]["unidad_m"], max(k["l_m"], k["a_m"]) / 2 / R["mundo"]["unidad_m"]
            pts += [(k["x"] - hx, k["y"] - hy), (k["x"] + hx, k["y"] + hy)]
        return caja_xy(pts)
    if pz.get("poligono"):
        q = pz["poligono"]
        pts = [tuple(v[:2]) for v in q] if q and isinstance(q[0], (list, tuple)) else list(zip(q[0::2], q[1::2]))
        return caja_xy(pts)
    if "x" in pz and "y" in pz:
        l, a, _ = ESC._caja_de(M3.ficha(pz["tipo"], "pieza") or {}, float(pz.get("tamano", 1)))
        h = max(l, a) / 2 / R["mundo"]["unidad_m"]
        return pz["x"] - h, pz["y"] - h, pz["x"] + h, pz["y"] + h
    rg = M3.reglas(pz["tipo"])
    if rg and hasattr(rg, "tramos"):
        try:
            return caja_xy([(a, b) for tr in rg.tramos(pz) for (a, b, _s) in tr])
        except Exception:
            return None
    return None


def centro_ejemplo(R, clase, m, t):
    """→ (x, y, tamaño en metros, id de la pieza que lo sostiene) de lo que prueba la maqueta mínima, o None."""
    um = R["mundo"]["unidad_m"]
    G = {"R": R, "por_id": {p["id"]: p for p in R["piezas"]}, "m3": M3}
    if clase == "evento" and R["eventos"]:
        e = R["eventos"][0]
        rg = M3.reglas(e["tipo"])
        o = None
        try:
            if rg and hasattr(rg, "origen"):
                o = rg.origen(e, G)
            if o is None and rg and hasattr(rg, "puntos"):
                o = caja_xy(rg.puntos(e, 0.6, G) or [])
                o = o and ((o[0] + o[2]) / 2, (o[1] + o[3]) / 2)
        except Exception:
            o = None
        pid = e.get("pieza") if isinstance(e.get("pieza"), str) else m.get("protagonista")
        c = caja_pieza(R, pid, t) if pid else None
        if o is not None:
            return o[0], o[1], (max(c[2] - c[0], c[3] - c[1]) * um if c else None), pid
        if c:
            return (c[0] + c[2]) / 2, (c[1] + c[3]) / 2, max(c[2] - c[0], c[3] - c[1]) * um, pid
        return None
    if clase == "anotacion" and R.get("anotaciones"):
        o = R["anotaciones"][0]
        rg = M3.reglas(o["tipo"])
        anc = rg.anclas(o) if rg and hasattr(rg, "anclas") else []
        pts = [M3.MV.ancla_en(A, t, R["_moviles"])[:2] for A in anc]
        c = caja_xy(pts)
        return c and ((c[0] + c[2]) / 2, (c[1] + c[3]) / 2, max(c[2] - c[0], c[3] - c[1]) * um, None)
    pid = m.get("protagonista")
    c = caja_pieza(R, pid, t) if pid else None
    return c and ((c[0] + c[2]) / 2, (c[1] + c[3]) / 2, max(c[2] - c[0], c[3] - c[1]) * um, pid)


def encuadrar(r, R, clase, fi, V, mira=None):
    """La maqueta mínima con la cámara que mira el ejemplo (m279): el centro de lo que se prueba y, de distancia, la mitad
    del rango de lectura de la ficha (`distancia_m`, o la de la pieza que el evento mueve), dentro del rango de la cámara
    de la escala; sin `distancia_m`, 1.6 veces lo que mide el ejemplo. `mira` (m380) fuerza el punto."""
    m, foco, hoja, nota = r
    S = R["_set"]
    CF = S.ficha["camara"]
    k0 = dict(m["camara"][0], t=0.0)
    c = centro_ejemplo(R, clase, m, foco)
    cp_mira = (fi.get("camara_prueba") or {}).get("mira") if isinstance(fi.get("camara_prueba"), dict) else None
    if mira is None and cp_mira is not None:   # la ficha dice adónde mirar (una pieza sin x/y de la que no se sabe el centro: volcanes)
        mira = cp_mira
    if mira is not None:
        # m561: `camara_prueba.mira` puede ser un LUGAR (del set o de los que publica la pieza: «presa», «<id>.presa»), para
        # que la hoja de un escenario grande muestre lo que pide el brief; una lista son coordenadas
        k0["mira"] = mira if isinstance(mira, str) else list(mira)
        que = "mira %s (%s)" % (json.dumps(k0["mira"], ensure_ascii=False), "`camara_prueba` de la ficha" if mira is cp_mira else "--mira")
    elif c:
        cx, cy = c[0], c[1]
        if S.escala != "pais":   # un mundo de cerca: la cámara no puede mirar fuera de su caja (M3D2)
            x0, y0, x1, y1 = S.caja
            cx, cy = min(max(cx, x0 + 1.0), x1 - 1.0), min(max(cy, y0 + 1.0), y1 - 1.0)
        k0["mira"] = a_mira(S, cx, cy)
        que = "mira el ejemplo en %s" % json.dumps(k0["mira"])
    else:
        return m, foco, hoja, nota + " · cámara de la base (no se supo dónde está el ejemplo)"
    dist = fi.get("distancia_m")
    if not dist and c and c[3]:
        dist = (V.get((next((p for p in R["piezas"] if p["id"] == c[3]), {}) or {}).get("tipo")) or {}).get("distancia_m")
    if isinstance(dist, (int, float)) and not isinstance(dist, bool):
        dist = [dist, dist]
    if dist:
        d_m, de = (float(dist[0]) + float(dist[1])) / 2.0, "media distancia de lectura (%g–%g m)" % (dist[0], dist[1])
    elif c and c[2]:
        d_m, de = 1.6 * c[2], "1.6 × lo que mide el ejemplo (%.0f m; la ficha no trae `distancia_m`)" % c[2]
    else:
        d_m, de = None, "distancia de la base"
    if d_m:
        v = d_m / 1000.0 if CF["campo"] == "dist_km" else d_m
        v = min(max(v, CF["rango"][0]), CF["rango"][1])
        for campo in ("dist_m", "dist_km"):
            k0.pop(campo, None)
        k0[CF["campo"]] = round(v, 3)
        if S.escala != "pais":
            k0["elevacion"] = 40
    # m513, m510: la cámara de prueba que declara la ficha (`camara_prueba: {azimut, elevacion, dist}`; dist en la unidad
    # de la escala) manda sobre la calculada: una pieza en corte o de frente salía ilegible con azimut 0 y elevación 40
    cp = fi.get("camara_prueba") if isinstance(fi.get("camara_prueba"), dict) else {}
    for k in ("azimut", "elevacion"):
        if isinstance(cp.get(k), (int, float)) and not isinstance(cp.get(k), bool):
            k0[k] = cp[k]
    if isinstance(cp.get("dist"), (int, float)) and not isinstance(cp.get("dist"), bool):
        for campo in ("dist_m", "dist_km"):
            k0.pop(campo, None)
        k0[CF["campo"]] = round(min(max(float(cp["dist"]), CF["rango"][0]), CF["rango"][1]), 3)
        de = "`camara_prueba` de la ficha"
    if cp:
        que += " · azimut %s, elevación %s (camara_prueba)" % (k0.get("azimut"), k0.get("elevacion"))
    m["camara"] = [k0]
    return m, foco, hoja, nota + " · cámara: %s a %s %s (%s)" % (que, k0.get(CF["campo"]), CF["unidad"], de)


# ---------- m279 / m299 / m380 · la hora de la hoja y la otra hora ----------
ESTILO_CLARO = "color"   # m411: el estilo claro en que también se dibuja la hoja pais


def estilo_oscuro(estilo):
    """¿El fondo del estilo es oscuro? (luminancia de colores.fondo < 0.5; sin dato, se toma por oscuro, como noche)"""
    fondo = str(((M3.catalogo_estilos().get(estilo) or {}).get("colores") or {}).get("fondo") or "")
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", fondo):
        return True
    r, g, b = (int(fondo[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5


def estilo_con_horas():
    return next((k for k, e in M3.catalogo_estilos().items() if e.get("horas")), None)


def poner_hora(m, estilo=None, hora=None):
    """Fuerza el estilo y la hora de una maqueta de UN mundo (--estilo / --hora, m380). → texto de lo que quedó."""
    if estilo:
        m["estilo"] = estilo
    if hora:
        m.setdefault("mundo", {})["hora"] = hora
    elif estilo and not (M3.catalogo_estilos().get(estilo) or {}).get("horas"):
        (m.get("mundo") or {}).pop("hora", None)
    return "%s%s" % (m.get("estilo"), " · %s" % m["mundo"]["hora"] if (m.get("mundo") or {}).get("hora") else "")


def otra_hora(m):
    """La misma maqueta a la otra hora DE VERDAD (m279): sobre un estilo con `horas`, de día ↔ de noche (o la hora que el
    estilo tenga más lejos de la actual); sobre uno sin horas, el estilo con horas de NOCHE. → (maqueta, nombre) o (None, motivo)."""
    est = M3.catalogo_estilos()
    otra = json.loads(json.dumps(m))
    horas = list(((est.get(m.get("estilo")) or {}).get("horas") or {}))
    if not horas:
        eh = estilo_con_horas()
        if not eh:
            return None, "ningún estilo declara `horas`"
        otra["estilo"] = eh
        horas = list(est[eh]["horas"])
        actual = None
    else:
        actual = (m.get("mundo") or {}).get("hora") or "dia"
    quiero = "noche" if actual != "noche" else "dia"
    if quiero not in horas:
        quiero = next((h for h in reversed(horas) if h != actual), None)
    if not quiero:
        return None, "el estilo «%s» solo tiene la hora «%s»" % (otra["estilo"], actual)
    otra["mundo"]["hora"] = quiero
    return otra, "%s · %s" % (otra["estilo"], quiero)


# ---------- m347 · una pieza que no publica dónde está con volumen ----------
def sin_cosas(R, tipo):
    """Las piezas de este tipo que la escena viva no puede medir (ni x/y, ni polígono, ni `_cosas`): M3D15–M3D16 las
    cuentan en 0 % aunque la hoja se vea llena (m347)."""
    fi = M3.ficha(tipo, "pieza") or {}
    if fi.get("nivel") == "fondo" or tipo in ESC.PLANAS or tipo in ("actor", "flujo", "edificios"):
        return []
    return [p["id"] for p in R["piezas"] if p["tipo"] == tipo and not p.get("_cosas") and not p.get("poligono") and not ("x" in p and "y" in p)]


# ---------- m299 / m374 · la carpeta del check: solo se borra lo que escribe el check ----------
ESCRIBE = ("directo", "9x16", "4x5", "otra_hora", "claro", "sin", "_medir", "maqueta.json", "maqueta_check.json", "maqueta_directo.json", "maqueta_otra_hora.json",
           "maqueta_claro.json", "maqueta_sin.json", "check.json")


def limpiar(dest, conservar=None):
    """Borra de `dest` SOLO lo que el check escribe (ESCRIBE): las maquetas de prueba y lo demás que un constructor guardó
    ahí se quedan (m299, m374; antes se vaciaba la carpeta entera). `conservar`: una ruta que no se toca (la --maqueta)."""
    os.makedirs(dest, exist_ok=True)
    for n in ESCRIBE:
        x = os.path.join(dest, n)
        if conservar and os.path.abspath(x) == conservar:
            continue
        if os.path.isdir(x):
            shutil.rmtree(x, ignore_errors=True)
        elif os.path.exists(x):
            os.remove(x)


def firma(carpeta, tipo):
    """sha1 del módulo, su ficha y sus reglas: registrar reusa el check que pasó con ESTOS archivos (m353)."""
    import hashlib
    h = hashlib.sha1()
    for ruta in (os.path.join(M3.MOTOR, carpeta, tipo + ".js"), os.path.join(M3.MOTOR, carpeta, tipo + ".json"), os.path.join(M3.REGLAS_DIR, tipo + ".py")):
        if os.path.isfile(ruta):
            with open(ruta, "rb") as fh:
                h.update(fh.read())
    return h.hexdigest()

def cuadros(ruta, tiempos, salida, formato, hoja):
    """maqueta3d.py cuadro en el mismo proceso (con el módulo inyectado) → (rc, segundos, {t: png}, salida de texto)."""
    a = types.SimpleNamespace(maqueta=ruta, t=[str(t) for t in tiempos], salida=salida, formato=formato, hoja=hoja,
                              pieza=False, lienzo=None, cmd="cuadro")
    buf = io.StringIO()
    t0 = time.time()
    with contextlib.redirect_stdout(buf):
        try:
            rc = M3.cmd_cuadro(a)
        except M3.Falla as e:
            print("FALLA %s %s" % e.args); rc = 1
    seg = time.time() - t0
    pref = M3.carpeta_de(formato)
    pngs = {round(float(t), 3): os.path.join(salida, "%s_t%07.3f.png" % (pref, round(float(t), 3))) for t in tiempos}
    return rc, seg, pngs, buf.getvalue()


MARCA_HIJO = "@@cuadros "   # m582: la línea con que el proceso de una hoja devuelve su resultado


def cuadros_aparte(ruta, tiempos, salida, formato, hoja):
    """m582 · lo mismo que `cuadros`, en OTRO proceso de Python: recibe el catálogo en memoria de este (con el módulo ya
    inyectado) y el motor (--motor), dibuja y devuelve lo mismo. Así varias hojas del check se dibujan a la vez sin
    compartir nada (ni el catálogo ni la salida capturada). → (rc, segundos, {t: png}, salida de texto)."""
    pedido = {"vocab": M3.vocabulario(), "motor": M3.MOTOR, "ruta": ruta, "tiempos": list(tiempos), "salida": salida, "formato": formato, "hoja": hoja}
    p = subprocess.run([sys.executable, os.path.abspath(__file__), "_cuadros"], input=json.dumps(pedido), capture_output=True, text=True)
    linea = next((l for l in reversed((p.stdout or "").splitlines()) if l.startswith(MARCA_HIJO)), None)
    try:
        r = json.loads(linea[len(MARCA_HIJO):])
    except (TypeError, ValueError):
        r = {"rc": 1, "seg": 0.0, "out": "FALLA el proceso de la hoja no devolvió su resultado (código %d): %s" % (p.returncode, ((p.stderr or "") + (p.stdout or "")).strip()[-300:])}
    pref = M3.carpeta_de(formato)
    pngs = {round(float(t), 3): os.path.join(salida, "%s_t%07.3f.png" % (pref, round(float(t), 3))) for t in tiempos}
    return r["rc"], r["seg"], pngs, r["out"]


def _hijo():
    """El otro lado de `cuadros_aparte` (`maqueta_modulo.py _cuadros`, con el pedido en JSON por la entrada)."""
    d = json.load(sys.stdin)
    M3.MOTOR = d["motor"]
    M3._VOCAB["v"] = d["vocab"]
    rc, seg, _, out = cuadros(d["ruta"], d["tiempos"], d["salida"], d["formato"], d["hoja"])
    sys.stdout.write("\n" + MARCA_HIJO + json.dumps({"rc": rc, "seg": seg, "out": out}) + "\n")
    return 0


def tanda(pedidos):
    """m582 · varias hojas A LA VEZ: pedidos = {nombre: (ruta, tiempos, salida, formato, hoja)} → {nombre: (rc, segundos,
    {t: png}, salida)}. Un hilo y un proceso por hoja (cada una en su carpeta). MAQUETA_MODULO_EN_FILA=1: de una en una y
    en este proceso, como antes de m582 (para comparar, o en una máquina que no aguanta varios navegadores)."""
    if os.environ.get("MAQUETA_MODULO_EN_FILA") or len(pedidos) < 2:
        return {k: cuadros(*v) for k, v in pedidos.items()}
    import concurrent.futures
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(pedidos)) as pool:
        futuros = {k: pool.submit(cuadros_aparte, *v) for k, v in pedidos.items()}
        return {k: f.result() for k, f in futuros.items()}


PSNR_APENAS = 48.0   # m453: con y sin el módulo, por encima de esto la diferencia es de unos pocos píxeles


def sin_modulo(m, clase, tipo):
    """La maqueta de prueba SIN lo que se prueba (m453) → copia, o None si no hay qué quitar: sin los eventos o las
    anotaciones de ese tipo; sin las piezas de ese tipo (un objeto: sin la pieza que lo dibuja)."""
    if m.get("tramos"):
        return None
    v = json.loads(json.dumps(m))
    v.pop("_prueba", None)
    if clase in ("evento", "anotacion"):
        k = "eventos" if clase == "evento" else "anotaciones"
        if not any(e.get("tipo") == tipo for e in v.get(k) or []):
            return None
        v[k] = [e for e in v.get(k) or [] if e.get("tipo") != tipo]
        return v
    piezas = (v.get("mundo") or {}).get("piezas") or []
    if clase == "pieza":
        fuera = [p for p in piezas if p.get("tipo") == tipo]
    else:   # objeto: la pieza que lo nombra en algún parámetro
        fuera = [p for p in piezas if any(x == tipo or (isinstance(x, list) and tipo in x) for x in p.values())]
    if not fuera:
        return None
    ids = {p.get("id") for p in fuera}
    v["mundo"]["piezas"] = [p for p in piezas if p.get("id") not in ids]
    if v.get("protagonista") in ids:
        v.pop("protagonista", None)
    v["eventos"] = [e for e in v.get("eventos") or [] if e.get("pieza") not in ids]
    return v


def psnr(a, b):
    """PSNR (dB) entre dos PNG con ffmpeg; inf si son idénticos; None si no se pudo medir."""
    p = subprocess.run(["ffmpeg", "-v", "info", "-nostats", "-i", a, "-i", b, "-lavfi", "psnr", "-f", "null", "-"],
                       capture_output=True, text=True)
    m = re.search(r"average:(inf|[\d.]+)", p.stderr)
    return None if not m else (float("inf") if m.group(1) == "inf" else float(m.group(1)))


def check(spec, maqueta=None, sin_render=False, salida=None, estilo=None, hora=None, mira=None, oficio=None):
    """→ (rc, retorno dict). estilo / hora / mira: m380 (fuerzan la hoja; mira solo en la maqueta mínima). oficio: m601 (la
    maqueta de prueba con ese `oficio`: un módulo que cambia con oficio ≥ 2 se mira con las dos hojas, la de 1 y la de 2)."""
    p = partir(spec)
    if not p:
        return 2, {"fallas": ["uso: <clase>/<tipo> con clase piezas|eventos|objetos|mundos y tipo en minúsculas (p. ej. eventos/onda)"]}
    clase, carpeta, tipo = p
    R = {"modulo": "%s/%s" % (carpeta, tipo), "clase": clase, "check": "falla", "fallas": [], "avisos": [], "pureza": None,
         "s_por_cuadro": None, "peso": None, "hojas": [], "maqueta": None}
    if estilo and estilo not in M3.catalogo_estilos():
        return 2, {"fallas": ["--estilo «%s» no existe (hay: %s)" % (estilo, ", ".join(M3.catalogo_estilos()))]}
    fi, f = lint(clase, carpeta, tipo)
    R["fallas"] += f
    R["avisos"] += avisos_nucleo(clase, carpeta, tipo)   # m636, m831
    if f or sin_render:
        if sin_render and not f:
            R["avisos"].append("--sin-render: no se probó la pureza ni se dibujó la hoja")
            R["check"] = "ok"
        return (1 if f else 0), R
    inyectar(fi, carpeta, tipo)
    dest = os.path.abspath(salida or os.path.join(SALIDA, tipo))
    # m299 / m374: de la carpeta se borra SOLO lo que escribe el check; las maquetas de prueba de un constructor (la suya,
    # la de otro) se quedan. La --maqueta, si vive ahí, tampoco se toca (m252).
    propia = os.path.abspath(maqueta) if maqueta else None
    limpiar(dest, propia)
    forzada = bool(estilo or hora)
    if maqueta:
        m = M3.cargar_json(maqueta)
        if mira is not None:
            R["avisos"].append("--mira solo mueve la cámara de la maqueta mínima: con --maqueta manda su cámara")
        if forzada:
            if m.get("tramos"):
                R["avisos"].append("--estilo/--hora no se aplican a una maqueta con tramos (pásalos en su mundo)")
            else:
                R["avisos"].append("hoja forzada: %s" % poner_hora(m, estilo, hora))
        total = float(m.get("duracion_s", 4.0))
        foco = round(total * 0.5, 2)
        hoja = sorted({0.0, round(total * 0.25, 2), foco, round(total * 0.75, 2)})
        # m771: si la maqueta propia dice qué segundos mirar (`_prueba.tiempos`), la hoja es esa (las fases tardías de
        # una pieza no salían: pedía 5.3 s y el último cuadro era el de 4.12)
        propios_t = (m.get("_prueba") or {}).get("tiempos") if isinstance(m.get("_prueba"), dict) else None
        if isinstance(propios_t, list) and propios_t and all(isinstance(x, (int, float)) and not isinstance(x, bool) and 0 <= x < total for x in propios_t):
            hoja = sorted({round(float(x), 2) for x in propios_t})
            foco = hoja[len(hoja) // 2]
        nota = "sobre %s" % maqueta
    else:
        m, foco, hoja, nota = maqueta_minima(clase, tipo, fi, mira)
        if m is None:
            R["avisos"].append("sin render: %s" % nota)
            R["check"] = "ok"
            return 0, R
        # m279: un mundo de cerca se prueba de día en el estilo con horas (como los videos), y la otra hora es de noche
        escala_m = (m.get("mundo") or {}).get("escala") or "pais"
        if forzada:
            nota += " · hoja forzada: %s" % poner_hora(m, estilo, hora)
        elif escala_m in ("esquema", "ciudad") and not (M3.catalogo_estilos().get(m.get("estilo")) or {}).get("horas") and estilo_con_horas():
            nota += " · %s" % poner_hora(m, estilo_con_horas(), "dia")
    if oficio:                  # m601: la hoja del oficio pedido (la maqueta de prueba lo lleva; sin él, como la maqueta lo traiga)
        m["oficio"] = int(oficio)
        R["avisos"].append("maqueta de prueba con oficio %d" % int(oficio))
    ruta = os.path.join(dest, "maqueta.json")
    if propia == ruta:          # la --maqueta del constructor se llama así: no se pisa
        ruta = os.path.join(dest, "maqueta_check.json")
    antes = round(max(0.0, foco - 1.1), 2)
    despues = round(min(float(m["duracion_s"]) - 0.1, foco + 0.9), 2)
    # m512: la maqueta de prueba dice qué cuadros se van a mirar; el motor los ensaya al cargar y un error del módulo al
    # dibujar (que antes se quedaba en la consola, con la hoja vacía y el check en ok) hace fallar la carga
    if not m.get("tramos"):
        m["_prueba"] = {"tiempos": sorted(set(hoja) | {antes, foco, despues})}
    with open(ruta, "w", encoding="utf-8") as fh:
        json.dump(m, fh, ensure_ascii=False, indent=1)
    R["maqueta"] = os.path.relpath(ruta, RAIZ)
    R["avisos"].append("maqueta mínima %s" % nota if not maqueta else "maqueta %s" % nota)
    # el validador genérico sobre la maqueta entera (lo que vería `maqueta3d.py check`, sin los gates de tiempos de lectura)
    try:
        for f_ in ("9:16", "4:5"):
            Rr = M3.resolver(m, f_, R["avisos"])
    except M3.Falla as e:
        R["fallas"].append("la maqueta de prueba no resuelve: %s %s" % e.args)
        return 1, R
    # m347: una pieza armada sobre un trazo (sin x/y ni polígono) que no publica `_cosas` mide 0 % en M3D15–M3D16
    if clase == "pieza" and not m.get("tramos"):
        for pid in sin_cosas(Rr, tipo):
            R["avisos"].append("la pieza «%s» (%s) no tiene x/y ni polígono y no publica `_cosas`: la escena viva (M3D15–M3D16) la mide "
                               "en 0 %% aunque la hoja se vea llena; publica sus partes con volumen en `_cosas` desde "
                               "scripts/maqueta_tipos/%s.py (maqueta_escena.cosas_pieza / agrupar)" % (pid, tipo, tipo))
    # 1) seek directo: una página nueva que solo dibuja `foco`. Va SIN el ensayo de m512 (`_prueba.tiempos` vacío): el
    # ensayo dibuja antes todos los cuadros de la hoja, y un módulo que acumula estado hasta un tope (un contador que se
    # satura) llegaría a `foco` igual de gastado en las dos páginas: la pureza no lo vería y la hoja saldría «vacía»
    ruta_d = ruta
    if isinstance(m.get("_prueba"), dict):
        ruta_d = os.path.join(dest, "maqueta_directo.json")
        with open(ruta_d, "w", encoding="utf-8") as fh:
            json.dump(dict(m, _prueba={"tiempos": []}), fh, ensure_ascii=False, indent=1)
    # 2) recorrido: la misma página dibuja antes, foco y después (más los de la hoja): foco llega tras otro seek
    # m582: las dos a la vez (cada una en su proceso y su carpeta); antes iban en fila
    ts2 = sorted(set(hoja) | {antes, foco, despues})
    # el peso (2026-12-12): la página mide su propio dibujo y cuenta la escena, a la vez que las hojas (un hilo aparte)
    peso = {}
    def _pesar():
        try:
            peso["r"], peso["por"] = M3.medir(dict(m, _prueba={"tiempos": []}), "9:16", [antes, foco, despues], dest)
        except Exception as ex:   # noqa: BLE001  (la medida nunca tumba el check)
            peso["r"], peso["por"] = None, str(ex)
    hilo_peso = None
    if not os.environ.get("MAQUETA_MODULO_SIN_PESO"):
        import threading
        hilo_peso = threading.Thread(target=_pesar, daemon=True)
        hilo_peso.start()
    A = tanda({"directo": (ruta_d, [foco], os.path.join(dest, "directo"), "9:16", False),
               "recorrido": (ruta, ts2, os.path.join(dest, "9x16"), "9:16", True)})
    rc1, s1, png1, out1 = A["directo"]
    rc2, s2, png2, out2 = A["recorrido"]
    for rc, out, que in ((rc1, out1, "seek directo"), (rc2, out2, "recorrido 9:16")):
        if rc:
            R["fallas"].append("%s: maqueta3d.py cuadro falló: %s" % (que, " | ".join(x for x in out.splitlines() if "FALLA" in x or "fuera" in x) or out.strip()[-300:]))
    if rc1 or rc2:
        return 1, R
    db = psnr(png1[foco], png2[foco])
    R["pureza"] = {"t": foco, "psnr_db": "inf" if db == float("inf") else db, "antes": antes}
    if db is None:
        R["fallas"].append("pureza: no se pudo medir (ffmpeg)")
    elif db < PSNR_MIN:
        R["fallas"].append("pureza: el segundo %.2f dibujado directo y tras recorrer %.2f no es el mismo cuadro (PSNR %.1f dB < %.0f): "
                           "el módulo acumula estado entre cuadros o usa azar; lo que se ve en t se calcula de t (ctx.hash para el azar)"
                           % (foco, antes, db, PSNR_MIN))
    # m582 · LA SEGUNDA TANDA: las hojas que quedan (sin el módulo, 4:5, la otra hora, el estilo claro) no dependen una de
    # otra y se dibujan a la vez; abajo se LEEN en el orden de siempre, con los mismos mensajes. La otra hora y el estilo
    # claro solo se dibujaban si nada había fallado: se lanzan si hasta aquí no hay fallas y, si la hoja sin el módulo o
    # el 4:5 fallan después, se descartan (su carpeta se borra) como si no se hubieran dibujado.
    B, vacia, t_v, otra, nombre_h, ruta_c = {}, None, [], None, None, None
    escala = (m.get("mundo") or {}).get("escala") or "pais"
    con_horas = bool((M3.catalogo_estilos().get(m.get("estilo")) or {}).get("horas"))
    quiere_otra = (escala in ("esquema", "ciudad") or con_horas) and not m.get("tramos")
    quiere_claro = escala == "pais" and not con_horas and not m.get("tramos") and estilo_oscuro(m.get("estilo")) and ESTILO_CLARO in M3.catalogo_estilos()
    if not maqueta:
        vacia = sin_modulo(m, clase, tipo)
        if vacia is not None:
            ruta_v = os.path.join(dest, "maqueta_sin.json")
            with open(ruta_v, "w", encoding="utf-8") as fh:
                json.dump(vacia, fh, ensure_ascii=False, indent=1)
            t_v = [foco] + ([t_ for t_ in (hoja[1], hoja[-1]) if t_ != foco and t_ in png2] if clase != "pieza" and len(hoja) > 1 else [])
            B["sin"] = (ruta_v, t_v, os.path.join(dest, "sin"), "9:16", False)
    B["4x5"] = (ruta, hoja, os.path.join(dest, "4x5"), "4:5", True)
    if not R["fallas"] and quiere_otra:
        otra, nombre_h = otra_hora(m)
        if otra is not None:
            ruta_o = os.path.join(dest, "maqueta_otra_hora.json")
            with open(ruta_o, "w", encoding="utf-8") as fh:
                json.dump(otra, fh, ensure_ascii=False, indent=1)
            B["otra_hora"] = (ruta_o, hoja, os.path.join(dest, "otra_hora"), "9:16", True)
    if not R["fallas"] and quiere_claro:
        clara = json.loads(json.dumps(m))
        clara["estilo"] = ESTILO_CLARO
        ruta_c = os.path.join(dest, "maqueta_claro.json")
        with open(ruta_c, "w", encoding="utf-8") as fh:
            json.dump(clara, fh, ensure_ascii=False, indent=1)
        B["claro"] = (ruta_c, hoja, os.path.join(dest, "claro"), "9:16", True)
    B = tanda(B)
    # m453: ¿el módulo DIBUJA algo? El cuadro `foco` de la misma maqueta sin él: si sale idéntico, la hoja está vacía (una
    # pieza fuera de cuadro, un evento que no hace nada en su ejemplo) aunque todo lo demás pase. Solo en la maqueta mínima
    if not maqueta:
        if vacia is not None:
            # un evento puede no verse justo en `foco`: `acelerar` se nota en dónde queda el carro después, y `trazar` ya
            # terminó de pintar lo que cabe en cuadro (sin el evento el trazo sale entero): se mira también al 25 % y al final,
            # y cuenta el momento que MÁS difiere
            rcv, _, pngv, outv = B["sin"]
            dvs = [] if rcv else [psnr(png2[t_], pngv[t_]) for t_ in t_v]
            dv = None if (rcv or any(x is None for x in dvs)) else min(dvs)
            if rcv or dv is None:
                R["avisos"].append("no se pudo comparar con la maqueta sin el módulo (no resuelve sin él): mira la hoja")
            elif dv == float("inf"):
                R["fallas"].append("hoja vacía: el segundo %.2f sale IDÉNTICO con y sin %s/%s: el ejemplo de la ficha no dibuja nada en cuadro (fuera de "
                                   "la cámara, apagado en ese segundo o sin efecto); corrige el `ejemplo`, o su `camara_prueba` / `base_prueba`" % (foco, carpeta, tipo))
            elif dv >= PSNR_APENAS:
                R["avisos"].append("casi no se ve: el segundo %.2f con y sin %s/%s difiere muy poco (PSNR %.1f dB ≥ %.0f): a tamaño de teléfono no "
                                   "se va a leer; acerca la `camara_prueba` o agranda el ejemplo" % (foco, carpeta, tipo, dv, PSNR_APENAS))
            R["presencia"] = {"t": foco, "psnr_db": "inf" if dv == float("inf") else dv}
    por = (s2 - s1) / max(1, len(ts2) - 1)
    R["s_por_cuadro"] = round(max(por, 0.0), 2)
    if hilo_peso is not None:
        hilo_peso.join(timeout=150)
    R["peso"] = peso.get("r")
    R["avisos"].extend(avisos_peso(R["peso"], por, peso.get("por")))
    rc3, s3, _, out3 = B["4x5"]
    if rc3:
        R["fallas"].append("4:5: maqueta3d.py cuadro falló: %s" % (" | ".join(x for x in out3.splitlines() if "FALLA" in x) or out3.strip()[-300:]))
    for sub, fmt in (("9x16", "9x16"), ("4x5", "4x5")):
        h = os.path.join(dest, sub, "hoja_%s.jpg" % fmt)
        if os.path.isfile(h):
            R["hojas"].append(os.path.relpath(h, RAIZ))
    # LA OTRA HORA (un mundo de cerca se ve de día y de noche: la vara pide que el módulo se lea en las dos): la misma maqueta
    # a la otra hora DE VERDAD (m279: de día ↔ de noche en el estilo con horas; antes salía «dia · dia»). Corre en los
    # mundos de cerca y siempre que el estilo declare `horas` (m299). Un aviso si no resuelve; la hoja, en hojas[]
    # (`…/otra_hora/hoja_9x16.jpg`): se mira junto con la primera.
    if R["fallas"]:   # m582: lo que se dibujó por adelantado y ya no toca (la hoja sin el módulo o el 4:5 fallaron)
        for nombre, json_ in (("otra_hora", "maqueta_otra_hora.json"), ("claro", "maqueta_claro.json")):
            if nombre in B:
                shutil.rmtree(os.path.join(dest, nombre), ignore_errors=True)
                if os.path.isfile(os.path.join(dest, json_)):
                    os.remove(os.path.join(dest, json_))
    if not R["fallas"] and quiere_otra:
        if otra is None:
            R["avisos"].append("sin la otra hora: %s" % nombre_h)
        else:
            rc4, s4, _, out4 = B["otra_hora"]
            h = os.path.join(dest, "otra_hora", "hoja_9x16.jpg")
            if rc4 or not os.path.isfile(h):
                R["avisos"].append("la otra hora (%s) no se pudo dibujar: %s" % (nombre_h, (" | ".join(x for x in out4.splitlines() if "FALLA" in x) or out4.strip()[-200:])))
            else:
                R["hojas"].append(os.path.relpath(h, RAIZ))
                R["avisos"].append("otra hora dibujada (%s; la primera: %s): mira las dos hojas" % (nombre_h, poner_hora(json.loads(json.dumps(m)))))
    # m411: a escala pais la hoja sale en el estilo de la maqueta (de ordinario noche); una pieza para un estilo claro no se
    # podía revisar de día. Si el fondo del estilo es oscuro, la misma maqueta también en ESTILO_CLARO (`…/claro/hoja_9x16.jpg`)
    if not R["fallas"] and quiere_claro:
        rc5, _, _, out5 = B["claro"]
        h = os.path.join(dest, "claro", "hoja_9x16.jpg")
        if rc5 or not os.path.isfile(h):
            R["avisos"].append("la hoja en estilo %s no se pudo dibujar: %s" % (ESTILO_CLARO, (" | ".join(x for x in out5.splitlines() if "FALLA" in x) or out5.strip()[-200:])))
        else:
            R["hojas"].append(os.path.relpath(h, RAIZ))
            R["avisos"].append("hoja también en estilo %s (la primera: %s): mira las dos" % (ESTILO_CLARO, m.get("estilo")))
    if not R["fallas"]:
        R["check"] = "ok"
    # m353: lo que pasó, con qué archivos y sobre qué maqueta: registrar lo reusa en vez de volver a dibujar (y pisar) las hojas
    with open(os.path.join(dest, "check.json"), "w", encoding="utf-8") as fh:
        json.dump({"modulo": R["modulo"], "check": R["check"], "firma": firma(carpeta, tipo), "maqueta": propia, "estilo": estilo, "hora": hora,
                   "mira": list(mira) if mira is not None else None, "hojas": R["hojas"], "fecha": time.strftime("%Y-%m-%d %H:%M"),
                   "s_por_cuadro": R["s_por_cuadro"], "peso": R["peso"]},
                  fh, ensure_ascii=False, indent=1)
    return (1 if R["fallas"] else 0), R


def avisos_peso(peso, por, por_que=None):
    """Los avisos del costo de un módulo. Con la medida de la página (`peso`), manda el DIBUJO: avisa desde MS_DIBUJO_AVISO
    y no pide aligerar por el reloj (que sube con la carga de la máquina). Sin ella, los topes de reloj de siempre (m830)."""
    if isinstance(peso, dict) and isinstance(peso.get("ms_dibujo"), (int, float)):
        ms = float(peso["ms_dibujo"])
        if ms > MS_DIBUJO_LENTO:
            return ["lento al dibujar: ≈ %.0f ms por cuadro (el dibujo ya tarda lo que la captura; aviso desde %.0f ms): el render de este mundo iría "
                    "al doble. Mira qué se calcula en cada cuadro (un bucle por instancia, geometría que se rehace) y aligéralo, o dilo en la nota NÚCLEO"
                    % (ms, MS_DIBUJO_AVISO)]
        if ms > MS_DIBUJO_AVISO:
            return ["pesado al dibujar: ≈ %.0f ms por cuadro (aviso desde %.0f ms: le suma más de un tercio a cada cuadro del render). Lo que cuesta "
                    "es lo que se recalcula por cuadro y las llamadas de dibujo (%s), no los triángulos (%s): funde geometría o instancia lo repetido"
                    % (ms, MS_DIBUJO_AVISO, format(int(peso.get("llamadas") or 0), ","), format(int(peso.get("triangulos") or 0), ","))]
        if por > S_POR_CUADRO_AVISO:
            return ["las hojas tardaron ≈ %.1f s por cuadro de reloj, pero el dibujo va en %.1f ms: es la máquina (otros constructores o un render a "
                    "la vez), no el módulo. No aligeres por esto" % (por, ms)]
        return []
    out = ["sin la medida del dibujo (%s): el costo se juzga por el reloj" % (por_que or "la página no la devolvió")[:160]] if por_que else []
    if por > S_POR_CUADRO_AVISO:
        out.append("lento: ≈ %.1f s por cuadro (aviso desde %.0f s): un video de 45 s son 1,350 cuadros" % (por, S_POR_CUADRO_AVISO))
    elif por > S_POR_CUADRO_TOPE:
        out.append("pasa el tope del constructor: ≈ %.2f s por cuadro (tope %.1f s; medido sobre su maqueta de prueba): aligera la pieza "
                   "(menos instancias a lo lejos, geometría fundida) o dilo en la nota NÚCLEO" % (por, S_POR_CUADRO_TOPE))
    return out


def check_previo(spec, salida=None):
    """El check.json que dejó el último check de este módulo (o None)."""
    p = partir(spec)
    if not p:
        return None
    ruta = os.path.join(os.path.abspath(salida or os.path.join(SALIDA, p[2])), "check.json")
    try:
        return M3.cargar_json(ruta)
    except (OSError, ValueError):
        return None


def imprimir(rc, R):
    for x in R.get("avisos", []):
        print("AVISO", x)
    for x in R.get("fallas", []):
        print("FALLA", x)
    if R.get("pureza"):
        print("pureza t=%s · PSNR %s dB (directo vs tras %s s)" % (R["pureza"]["t"], R["pureza"]["psnr_db"] if R["pureza"]["psnr_db"] == "inf" else "%.1f" % R["pureza"]["psnr_db"], R["pureza"]["antes"]))
    if R.get("s_por_cuadro") is not None:
        print("tiempo ≈ %.2f s por cuadro de reloj" % R["s_por_cuadro"])
    if isinstance(R.get("peso"), dict):
        P = R["peso"]
        print("peso: %s triángulos · %s instancias · %d llamadas · %.1f ms de dibujo por cuadro" % (format(int(P.get("triangulos") or 0), ","),
              format(int(P.get("instancias") or 0), ","), int(P.get("llamadas") or 0), float(P.get("ms_dibujo") or 0)))
    for h in R.get("hojas", []):
        print("hoja:", h)
    print("RETORNO " + json.dumps(R, ensure_ascii=False))
    return rc


# ── m587 · `similares` y `contrato`: lo que el director y el constructor leen ANTES de escribir un módulo ─────────────
# De 145 encargos al constructor medidos al 2026-12-01, 134 fueron módulos nuevos y 6 reutilizaron uno: el director pide
# sin mirar lo que ya hay. `similares` le da los 3 más parecidos del catálogo (stdlib, TF-IDF sobre la ficha; sin
# modelos) y él los cita en el brief (`similares: [{tipo, por_que_no}]`). `contrato` es la hoja del constructor: lo de
# referencias/diseno/maqueta3d.md que necesita para su clase, sacado de la guía (no copiado: si la guía cambia, cambia).
VACIAS = set("""a al algo ante antes asi aun bajo cada como con contra cual cuando de del desde donde dos el ella ellas
ellos en entre era es esa ese eso esta este esto estos estas fue ha hace hacia hasta hay la las le les lo los mas me mi
mismo muy ni no nos o otra otro otros para pero poco por porque que se sea segun ser si sin sobre solo son su sus tal
tambien tan te tiene todo todos tras tu un una uno unos unas va van ver ya y vez veces dos tres sea cuanto cuantos
donde mientras luego entonces aqui ahi alli bien mal tipo tipos pieza piezas evento eventos objeto objetos escala
numero texto lugar lugares id requerido descripcion defecto rango segundos segundo metros grados semilla""".split())


def _sin_tildes(s):
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFD", str(s).lower()) if unicodedata.category(c) != "Mn")


def _raiz(w):
    """Una raíz tosca en español (sin modelos): sin el plural y cortada a 6 letras («frenan», «frenar», «frena» → «frena»)."""
    for suf in ("aciones", "acion", "mente", "ando", "iendo", "ados", "idas", "ido", "ada", "ado", "ar", "er", "ir", "es", "an", "en", "s"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            w = w[: -len(suf)]
            break
    return w[:6]


def palabras(texto):
    """El texto → raíces de sus palabras con significado (≥ 3 letras, sin las vacías)."""
    return [_raiz(w) for w in re.findall(r"[a-zñ]{3,}", _sin_tildes(texto)) if w not in VACIAS]


def texto_ficha(fi):
    """Lo que dice una ficha, con su peso: el nombre y el `cuando` ×3, lo que `contiene` ×2, lo demás ×1."""
    par = fi.get("parametros") or {}
    partes = [(fi.get("tipo", ""), 3), (fi.get("cuando", ""), 3), (" ".join(map(str, fi.get("contiene") or [])), 2),
              (fi.get("animado") if isinstance(fi.get("animado"), str) else "", 1), (" ".join(map(str, fi.get("poses") or [])), 1),
              (" ".join("%s %s" % (k, (v or {}).get("descripcion", "")) for k, v in par.items() if isinstance(v, dict)), 1)]
    return partes


def similares(brief, clase=None, escala=None, n=3, V=None):
    """m587 · los `n` módulos del catálogo más parecidos a un brief → [{tipo, clase, escalas, cuando, modulo, puntaje,
    comunes}] (TF-IDF con coseno sobre la ficha; `clase` y `escala` filtran). Stdlib: palabras con su raíz tosca."""
    import math
    V = V if V is not None else M3.vocabulario()
    cl = SINGULAR.get(clase, clase) if clase else None
    docs = []
    for t, fi in sorted(V.items()):
        if cl and fi.get("clase") != cl:
            continue
        if escala and fi.get("escalas") and escala not in fi["escalas"]:
            continue
        tf = {}
        for txt, peso in texto_ficha(fi):
            for w in palabras(txt):
                tf[w] = tf.get(w, 0) + peso
        docs.append((t, fi, tf))
    if not docs:
        return []
    df = {}
    for _, _, tf in docs:
        for w in tf:
            df[w] = df.get(w, 0) + 1
    N = len(docs)
    idf = {w: math.log((N + 1) / (d + 0.5)) for w, d in df.items()}
    q = {}
    for w in palabras(brief):
        q[w] = q.get(w, 0) + 1
    qv = {w: c * idf.get(w, math.log(N + 1)) for w, c in q.items()}
    qn = math.sqrt(sum(x * x for x in qv.values())) or 1.0
    nombre = re.sub(r"[^a-z]", "", _sin_tildes(brief))
    out = []
    for t, fi, tf in docs:
        dv = {w: (1 + math.log(c)) * idf[w] for w, c in tf.items()}
        dn = math.sqrt(sum(x * x for x in dv.values())) or 1.0
        comun = sorted((w for w in qv if w in dv), key=lambda w: -qv[w] * dv[w])
        s = sum(qv[w] * dv[w] for w in comun) / (qn * dn)
        if len(t) >= 4 and t in nombre:   # el brief nombra el tipo («una cola de carros» → `cola`)
            s += 0.15
        out.append({"tipo": t, "clase": fi.get("clase"), "escalas": fi.get("escalas") or [], "cuando": fi.get("cuando", ""),
                    "modulo": fi.get("modulo"), "puntaje": round(s, 3), "comunes": comun[:6]})
    out.sort(key=lambda x: (-x["puntaje"], x["tipo"]))
    return out[:n]


GUIA = os.path.join(RAIZ, "referencias", "diseno", "maqueta3d.md")
# (sección de la guía, comienzo del bloque, [comienzos de los incisos que entran] o None = el bloque entero)
_AV = "Añadir vocabulario"
CONTRATO = {
    "comun": [(_AV, "**Una entrada son", None), (_AV, "| Archivo", None), (_AV, "**El módulo** se registra", None),
              (_AV, "```js", None), (_AV, "Todo es opcional salvo", None), (_AV, "`ctx` (lo que comparte", None),
              (_AV, "**Lo que el núcleo suma (2026-11-20", ["*Firmas que no avisan"]),
              (_AV, "**Lo que un módulo publica para otro", None),
              (_AV, "**La ficha**", None), (_AV, "```json", None), (_AV, "- `clase`:", None),
              (_AV, "**Cómo se prueba un módulo**", None),
              (_AV, "Ninguna entrada nueva toca", None)],
    "pieza": [(_AV, "**Las reglas**", None), (_AV, "**Lo que una pieza publica para sus eventos**", None),
              (_AV, "**Lo que el núcleo suma (2026-11-20", ["*Fases de una pieza*"]),
              (_AV, "**Lo que el núcleo suma para los constructores", ["*Geometría*", "*Material*", "*Zonas*", "*Lugares publicados"]),
              (_AV, "**Lo que el núcleo suma (2026-11-30", ["`ctx.publicarCasas", "`malla.marcarLuz", "`flota.adjunto"])],
    "evento": [(_AV, "**Las reglas**", None), (_AV, "**Lo que una pieza publica para sus eventos**", None),
               (_AV, "**Lo que el núcleo suma (2026-11-20", ["*Fases de una pieza*"]),
               (_AV, "**Lo que el núcleo suma (2026-11-30", ["`ctx.faseEscrita", "`ctx.reloj("]),
               ("Lo que se mueve", "**Eventos de lo que se mueve**", None)],
    "objeto": [("Lo que se mueve", "**Objetos**", None), ("Objetos articulados", "- **Objeto articulado**", ["**Objeto articulado**"]),
               (_AV, "**Lo que el núcleo suma (2026-11-20", ["*La pose de una flota*", "*Persona*"]),
               (_AV, "**Lo que el núcleo suma (2026-11-30", ["`flota.adjunto", "`flota.tinte", "`est.rumbo_atras"]),
               ("Los objetos más usados con oficio", "Carro, bus, moto", None),
               ("Los objetos más usados con oficio", "- **Formas por instancia", ["**Probar:**"])],
}


def secciones_guia(ruta=GUIA):
    """maqueta3d.md → [(título de la sección, [bloques])]; un bloque = líneas separadas por una en blanco (un bloque de
    código va entero)."""
    with open(ruta, encoding="utf-8") as fh:
        lineas = fh.read().split("\n")
    out, bloque, codigo = [], [], False
    for l in lineas:
        if not codigo and re.match(r"#{1,6} ", l):
            if bloque and out:
                out[-1][1].append(bloque)
            out.append((re.sub(r"^#+\s*", "", l).strip(), []))
            bloque = []
            continue
        if l.startswith("```"):
            codigo = not codigo
        if not codigo and not l.strip():
            if bloque and out:
                out[-1][1].append(bloque)
            bloque = []
            continue
        bloque.append(l)
    if bloque and out:
        out[-1][1].append(bloque)
    return out


def _incisos(bloque, prefijos):
    """Del bloque, las líneas antes del primer inciso y los incisos («- …» con sus líneas de continuación) que empiezan
    con alguno de los prefijos."""
    cab, incisos = [], []
    for l in bloque:
        if l.startswith("- "):
            incisos.append([l])
        elif incisos and l.startswith("  "):
            incisos[-1].append(l)
        elif not incisos:
            cab.append(l)
    elegidos = [i for i in incisos if any(i[0][2:].startswith(p) for p in prefijos)]
    return (cab if not bloque[0].startswith("- ") else []) + [l for i in elegidos for l in i], len(elegidos)


def contrato(clase, ruta=GUIA):
    """m587 · la hoja del constructor para una clase → (texto, faltan: los selectores que la guía ya no tiene)."""
    cl = SINGULAR.get(clase, clase)
    S = secciones_guia(ruta)
    elegidos, faltan = {}, []   # (sección, bloque) → None (entero) o los prefijos de sus incisos
    for sec, inicio, prefijos in CONTRATO["comun"] + CONTRATO.get(cl, []):
        hallado = next(((i, j) for i, (titulo, bloques) in enumerate(S) if titulo.startswith(sec)
                        for j, b in enumerate(bloques) if b[0].lstrip().startswith(inicio)), None)
        if not hallado:
            faltan.append("%s → %s" % (sec, inicio))
        elif prefijos is None or elegidos.get(hallado, ()) is None:
            elegidos[hallado] = None
        else:
            elegidos[hallado] = list(elegidos.get(hallado) or []) + list(prefijos)
    trozos, sec_prev = [], None
    for (i, j) in sorted(elegidos):   # en el orden de la guía, cada sección una vez
        titulo, b = S[i][0], S[i][1][j]
        prefijos = elegidos[(i, j)]
        if prefijos:
            b, k = _incisos(b, prefijos)
            if k < len(prefijos):
                faltan.append("%s → %s" % (titulo, " | ".join(prefijos)))
        if i != sec_prev:
            trozos.append("## %s" % titulo)
            sec_prev = i
        trozos.append("\n".join(b))
    cab = ("# Contrato del módulo · clase %s (m587)\n\nSacado de `referencias/diseno/maqueta3d.md` por `maqueta_modulo.py contrato "
           "--clase %s`: lo que el constructor necesita, no la guía entera. Si te falta un detalle, búscalo con `grep -n "
           "'<palabra>' referencias/diseno/maqueta3d.md` y lee solo esas líneas." % (cl, cl))
    return cab + "\n\n" + "\n\n".join(trozos) + "\n", faltan


def cmd_similares(a):
    r = similares(a.brief, a.clase, a.escala, a.n)
    if not r:
        print("ERROR ningún módulo del catálogo con clase=%s escala=%s" % (a.clase, a.escala), file=sys.stderr)
        return 2
    print("Los %d módulos del catálogo más parecidos a «%s»%s:" % (len(r), a.brief[:90], "".join(
        " · %s" % x for x in (a.clase and "clase " + a.clase, a.escala and "escala " + a.escala) if x)))
    for i, x in enumerate(r, 1):
        print("%d. %-18s %.2f  %s (%s) — %s" % (i, x["tipo"], x["puntaje"], x["clase"], ", ".join(x["escalas"]) or "—", x["cuando"]))
        print("   coincide: %s · ficha completa: python3 scripts/video3d.py digesto <TRABAJO> --ficha %s" % (", ".join(x["comunes"]) or "—", x["tipo"]))
    print("En el brief: \"similares\": [{\"tipo\": …, \"por_que_no\": \"lo que el brief pide y ese módulo no hace\"}] "
          "(si uno sirve con sus parámetros, no pidas un brief: úsalo)")
    print("RETORNO " + json.dumps({"brief": a.brief, "clase": a.clase, "escala": a.escala, "similares": r}, ensure_ascii=False))
    return 0


def cmd_contrato(a):
    txt, faltan = contrato(a.clase)
    if faltan:   # la guía cambió y un trozo ya no está: la hoja sale igual, pero dilo (la prueba lo exige en 0)
        for f in faltan:
            print("AVISO contrato: la guía ya no tiene «%s» (actualiza CONTRATO en scripts/maqueta_modulo.py)" % f, file=sys.stderr)
    sys.stdout.write(txt)
    return 1 if faltan and a.check else 0


def parse_mira(txt):
    """«lon,lat» (o «x,y» en un esquema) → [a, b]; None si no viene. ValueError si está mal."""
    if txt is None:
        return None
    a = [float(v) for v in str(txt).replace(" ", "").split(",")]
    if len(a) != 2:
        raise ValueError(txt)
    return a


def main():
    if sys.argv[1:2] == ["_cuadros"]:   # m582: el proceso de una hoja (lo lanza `cuadros_aparte`)
        return _hijo()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")
    for nombre in ("check", "registrar"):
        s = sub.add_parser(nombre, help="lint + ficha + pureza + hoja" + (" y, si pasa, catalogo --registrar" if nombre == "registrar" else ""))
        s.add_argument("modulo", help="<clase>/<tipo>, p. ej. eventos/onda o piezas/ruta")
        s.add_argument("--maqueta", help="una maqueta de prueba propia (en vez de la mínima armada del ejemplo)" +
                       ("; sin ella, registrar reusa la del último check (check.json)" if nombre == "registrar" else ""))
        s.add_argument("--sin-render", dest="sin_render", action="store_true", help="solo lint y ficha")
        s.add_argument("--salida", help="carpeta de los cuadros (por defecto sesiones/_modulos/<tipo>/)")
        s.add_argument("--estilo", help="fuerza el estilo de la hoja (m380; p. ej. dia, noche, contorno)")
        s.add_argument("--hora", help="fuerza la hora de la hoja en un estilo con horas (m380; amanecer, dia, atardecer, noche)")
        s.add_argument("--mira", help="«lon,lat» (o «x,y» en un esquema): adónde mira la cámara de la maqueta mínima (m380)")
        if nombre == "check":
            s.add_argument("--oficio", type=int, choices=range(1, M3.OFICIO_MAX + 1), help="la maqueta de prueba con ese `oficio` (m601: un módulo que cambia con un oficio se mira con las dos hojas; mapadato cambia con 5)")
        if nombre == "registrar":
            s.add_argument("--redibujar", action="store_true", help="vuelve a dibujar aunque el último check haya pasado con estos mismos archivos")
        s.add_argument("--motor", help=argparse.SUPPRESS)   # pruebas: una copia de video/maqueta/ con módulos rotos a propósito
    s = sub.add_parser("similares", help="m587: los 3 módulos del catálogo más parecidos a un brief (el director los cita en el brief)")
    s.add_argument("brief", help="el texto del brief (que_se_ve y parametros)")
    s.add_argument("--clase", choices=sorted(set(M3.CLASES) | set(M3.CLASES.values())))
    s.add_argument("--escala", choices=("pais", "ciudad", "esquema"))
    s.add_argument("--n", type=int, default=3, help="cuántos (3 por defecto)")
    s = sub.add_parser("contrato", help="m587: la hoja del constructor (≈ 2,000 palabras de maqueta3d.md) para una clase")
    s.add_argument("--clase", required=True, choices=("pieza", "evento", "objeto", "piezas", "eventos", "objetos"))
    s.add_argument("--check", action="store_true", help="exit 1 si un trozo de la hoja ya no está en la guía")
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    if a.cmd == "similares":
        return cmd_similares(a)
    if a.cmd == "contrato":
        return cmd_contrato(a)
    try:
        mira = parse_mira(a.mira)
    except ValueError:
        print("ERROR --mira va como «lon,lat» (dos números separados por coma)", file=sys.stderr)
        return 2
    if a.motor:
        if a.cmd == "registrar":
            print("ERROR --motor es solo para check (registrar escribe el catálogo real)", file=sys.stderr)
            return 2
        M3.MOTOR = os.path.abspath(a.motor)
    maqueta = a.maqueta
    if a.cmd == "registrar" and not a.sin_render:
        # m353: registrar no vuelve a dibujar (ni pisa las hojas buenas) si el último check pasó con ESTOS archivos y la
        # misma maqueta; sin --maqueta, usa la de ese check
        prev = check_previo(a.modulo, a.salida)
        p = partir(a.modulo)
        if prev and p and not maqueta and prev.get("maqueta") and os.path.isfile(prev["maqueta"]):
            maqueta = prev["maqueta"]
            print("AVISO registrar: sin --maqueta, uso la del último check (%s)" % os.path.relpath(maqueta, RAIZ))
        mismo = (prev and p and prev.get("check") == "ok" and prev.get("firma") == firma(p[1], p[2])
                 and (prev.get("maqueta") or None) == (os.path.abspath(maqueta) if maqueta else None)
                 and not (a.estilo or a.hora or mira is not None) and not a.redibujar)
        if mismo:
            fi, f = lint(p[0], p[1], p[2])
            if f:
                rc, R = 1, {"modulo": prev["modulo"], "check": "falla", "fallas": f, "avisos": [], "hojas": []}
                return imprimir(rc, R)
            rc, R = 0, {"modulo": prev["modulo"], "clase": p[0], "check": "ok", "fallas": [], "hojas": prev.get("hojas") or [],
                        "avisos": ["registrar reusa el check del %s (los mismos archivos%s): las hojas no se vuelven a dibujar (--redibujar lo fuerza)"
                                   % (prev.get("fecha"), ", sobre %s" % os.path.relpath(maqueta, RAIZ) if maqueta else "")]}
        else:
            rc, R = check(a.modulo, maqueta, a.sin_render, a.salida, a.estilo, a.hora, mira)
    else:
        rc, R = check(a.modulo, maqueta, a.sin_render, a.salida, a.estilo, a.hora, mira, getattr(a, "oficio", None))
    if rc == 2:
        print("ERROR " + R["fallas"][0], file=sys.stderr)
        return 2
    if a.cmd == "check" or rc:
        return imprimir(rc, R)
    # m305: lo que otra sesión dejó a medio hacer (un módulo sin ficha) no bloquea el registro de ESTE módulo; m466, m480,
    # m511, m527: tampoco la ficha inválida de otro constructor ni un `usa` ajeno a medio hacer (--propio)
    p = subprocess.run([sys.executable, os.path.join(AQUI, "maqueta3d.py"), "catalogo", "--registrar", "--propio", partir(a.modulo)[2]], capture_output=True, text=True)
    print(p.stdout.strip())
    if p.returncode:
        R["check"] = "falla"
        R["fallas"].append("catalogo --registrar: " + (p.stdout + p.stderr).strip().splitlines()[-1])
        return imprimir(1, R)
    R["registrado"] = True
    return imprimir(0, R)


if __name__ == "__main__":
    sys.exit(main())
