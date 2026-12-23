#!/usr/bin/env python3
"""La biblioteca de módulos de la mesa de archivo (video/mesa/modulos/): lo que el constructor de la mesa
(`mesa-constructor`) escribe cuando una historia necesita en pantalla algo que el motor no sabe dibujar —un objeto, una
animación, una cifra o una gráfica— y queda para el siguiente video (usuario, 2026-11-18: «los agentes tienen la libertad
de crear nuevas animaciones o cifras u objetos o charts»). El plano lo usa con un golpe `{"tipo": "modulo", "modulo": <id>,
"datos": {...}, "dice": …}`; el motor (scripts/mesa.py, `dibujar`) carga su JS en la composición de la mesa.

  mesa_modulo.py catalogo [--para realizador|constructor]   lo que hay (para el digesto del realizador o el constructor)
  mesa_modulo.py nuevo <id> --clase objeto|animacion|cifra|grafica|otro   el esqueleto (js + ficha) para empezar
  mesa_modulo.py check <id> [--sin-render]   ficha, lint, pureza y la hoja de contacto (sesiones/_modulos_mesa/<id>/hoja.png)
  mesa_modulo.py registrar <id>              lo pone en catalogo.json (solo con un check en 0 sobre estos mismos archivos)
  mesa_modulo.py --check                     K5: el catálogo coincide con sus archivos (lo corre validate.py)

El contrato del módulo y sus reglas: referencias/roles/mesa-constructor.md. Exit: 0 ok · 1 falla · 2 uso incorrecto.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
DIR = os.path.join(RAIZ, "video", "mesa", "modulos")
CATALOGO = os.path.join(DIR, "catalogo.json")
PRUEBAS = os.path.join(RAIZ, "sesiones", "_modulos_mesa")
CLASES = ("objeto", "animacion", "cifra", "grafica", "otro", "miniatura")   # miniatura: una pieza 3D low poly (3c; three.js vía MESA_3D)
TIPOS_PARAM = ("texto", "numero", "lista", "dice", "booleano", "objeto")
ANCHO_MAX, ALTO_MAX = 791, 900   # la columna segura del 9:16 (el 4:5 la dibuja a escala 0.87)
PROHIBIDO = [
    (r"Math\.random", "Math.random: el módulo es puro (el mismo segundo da siempre el mismo cuadro)"),
    (r"\bDate\b|performance\.now", "la hora del reloj: el tiempo es el del timeline (A.tl, A.t0, A.t)"),
    (r"\bset(Timeout|Interval)\b|requestAnimationFrame", "temporizadores: todo va en A.tl (el render mueve el timeline cuadro a cuadro)"),
    (r"\bfetch\s*\(|XMLHttpRequest|\bimport\s*\(|\brequire\s*\(", "red o módulos externos (cero dependencias externas)"),
    (r"https?://", "una url (cero dependencias externas)"),
    (r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b", "un color hex: los colores van por var(--papel|--papel2|--tinta|--acento|--gris|--mesa|--mesa2|--cafe|--sepia|--sepia2|--filo)"),
    (r"\brgba?\((?!\s*0\s*,\s*0\s*,\s*0\s*[,)])", "un color rgb() que no es negro (sombras: rgba(0,0,0,a)); los demás por var(--…)"),
    (r"\bgsap\.(to|from|fromTo|set|timeline)\b", "gsap.* directo: todo va en A.tl"),
    (r"innerHTML\s*[+]?=", "innerHTML: arma el DOM con createElement y el texto de datos con textContent"),
    (r"\bdocument\.(getElementById|querySelector(All)?)\b", "buscar fuera del módulo: usa el (el contenedor) y sus hijos"),
]


def leer(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def escribir(p, obj):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write("\n")


def rel(p):
    return os.path.relpath(p, RAIZ)


def huella(mid):
    h = hashlib.sha1()
    for ext in (".js", ".json"):
        with open(os.path.join(DIR, mid + ext), "rb") as f:
            h.update(f.read())
    return h.hexdigest()[:16]


def catalogo():
    try:
        return leer(CATALOGO).get("modulos") or []
    except (OSError, ValueError):
        return []


def sonidos_catalogo():
    import sfx
    return set(sfx.IDS)


EJEMPLOS_MAX = 4   # m395: filas de la hoja (el `ejemplo` y hasta 3 más en `ejemplos`)


def ejemplos_de(fi):
    """m395: los datos de cada fila de la hoja: el `ejemplo` primero y luego cada uno de `ejemplos` (las variantes del módulo,
    p. ej. las formas `estadio` y `cuadra` de cuantasveces) → [datos]."""
    out = []
    for e in [fi.get("ejemplo")] + (fi.get("ejemplos") if isinstance(fi.get("ejemplos"), list) else []):
        if isinstance((e or {}).get("datos"), dict) and e["datos"] not in out:
            out.append(e["datos"])
    return out[:EJEMPLOS_MAX]


def fallas_ficha(mid, fi):
    f = []
    if fi.get("id") != mid:
        f.append("ficha: `id` es «%s» (el nombre del archivo)" % mid)
    if not re.match(r"^[a-z][a-z0-9]{1,30}$", mid):
        f.append("id: minúsculas y dígitos, sin tildes ni guiones (2 a 31)")
    if fi.get("clase") not in CLASES:
        f.append("ficha: `clase` es una de %s" % ", ".join(CLASES))
    for c in ("descripcion", "cuando"):
        if not (fi.get(c) or "").strip() or len(fi.get(c) or "") > 220:
            f.append("ficha: `%s` de una línea (≤ 220 caracteres): es lo que lee el realizador al elegir" % c)
    P = fi.get("parametros")
    if not isinstance(P, dict):
        f.append("ficha: `parametros` es un objeto {nombre: {tipo, requerido, descripcion}}")
        P = {}
    for k, d in P.items():
        if not isinstance(d, dict) or d.get("tipo") not in TIPOS_PARAM or not isinstance(d.get("requerido"), bool) or not (d.get("descripcion") or "").strip():
            f.append("ficha: el parámetro «%s» lleva tipo (%s), requerido (true/false) y descripcion" % (k, "|".join(TIPOS_PARAM)))
        elif k.endswith("_dice") and d.get("tipo") != "dice":
            f.append("ficha: «%s» termina en _dice: su tipo es «dice» (las palabras de la voz que lo hacen entrar)" % k)
    ej = (fi.get("ejemplo") or {}).get("datos")
    if not isinstance(ej, dict):
        f.append("ficha: `ejemplo` lleva {datos: {...}} (lo que dibuja la hoja)")
    if fi.get("ejemplos") is not None and not (isinstance(fi["ejemplos"], list) and all(isinstance((e or {}).get("datos"), dict) for e in fi["ejemplos"])
                                                and len(fi["ejemplos"]) <= EJEMPLOS_MAX):
        f.append("ficha: `ejemplos` es una lista de hasta %d {datos: {...}} (las variantes: una fila de la hoja por cada una)" % EJEMPLOS_MAX)
    for j, e in enumerate(ejemplos_de(fi)):
        falta = [k for k, d in P.items() if isinstance(d, dict) and d.get("requerido") and k not in e]
        if falta:
            f.append("ficha: al %s le faltan los requeridos %s" % ("ejemplo" if j == 0 else "ejemplo %d de `ejemplos`" % j, ", ".join(falta)))
    tm = fi.get("tamano")
    if not (isinstance(tm, list) and len(tm) == 2 and all(isinstance(x, int) for x in tm) and 160 <= tm[0] <= ANCHO_MAX and 100 <= tm[1] <= ALTO_MAX):
        f.append("ficha: `tamano` [ancho, alto] en px con 160 ≤ ancho ≤ %d y 100 ≤ alto ≤ %d (la columna segura del 9:16)" % (ANCHO_MAX, ALTO_MAX))
    if fi.get("fondo", "papel") not in ("papel", "ninguno"):
        f.append("ficha: `fondo` es «papel» (va sobre una hoja) o «ninguno» (un objeto sobre la mesa)")
    if fi.get("clase") == "miniatura" and (fi.get("motor") != "three" or fi.get("fondo") != "ninguno"):
        f.append("ficha: una miniatura lleva \"motor\": \"three\" y \"fondo\": \"ninguno\" (es un objeto 3D sobre la mesa, con su sombra)")
    if fi.get("motor") not in (None, "three") or (fi.get("motor") == "three" and fi.get("clase") != "miniatura"):
        f.append("ficha: `motor` solo existe para la clase miniatura (\"three\")")
    sids = sonidos_catalogo()
    if fi.get("sonido") is not None and fi.get("sonido") not in sids:
        f.append("ficha: `sonido` es uno del catálogo fijo (scripts/sfx.py: %s) o null; los efectos no se generan" % ", ".join(sorted(sids)))
    for s in fi.get("sonidos") or []:
        if not isinstance(s, dict) or s.get("id") not in sids or not (isinstance(s.get("en"), (int, float)) or s.get("en") in [k[:-5] for k in P if k.endswith("_dice")]):
            f.append("ficha: cada uno de `sonidos` es {id del catálogo, en: segundos desde que entra o la clave de un parámetro _dice SIN el «_dice» "
                     "(«caja2», no «caja2_dice»), si_no: segundos si el plano no trae ese _dice}")
            continue
        # m393: un sonido que se repite según los datos: `por` (un parámetro lista o numero) y `paso` o `reparte` (+ paso_min, paso_max, max)
        if "por" in s and (P.get(s["por"]) or {}).get("tipo") not in ("lista", "numero"):
            f.append("ficha: el sonido «%s»: `por` es un parámetro de tipo lista o numero (suena una vez por elemento)" % s["id"])
        malos = [c for c in ("paso", "reparte", "paso_min", "paso_max", "max") if c in s and not (isinstance(s[c], (int, float)) and not isinstance(s[c], bool) and s[c] > 0)]
        if malos:
            f.append("ficha: el sonido «%s»: %s van en segundos (max: veces) mayores que 0" % (s["id"], ", ".join(malos)))
        if not s.get("por") and any(c in s for c in ("paso", "reparte", "paso_min", "paso_max", "max")):
            f.append("ficha: el sonido «%s»: paso, reparte y max solo valen con `por`" % s["id"])
    return f


def fallas_js(mid, src, fi=None):
    f = []
    if (fi or {}).get("motor") == "three":
        if not re.search(r"\bMESA_3D\s*\(", src):
            f.append("js: una miniatura se dibuja con MESA_3D(el, A, {encuadre, mira, giro, armar(u) → upd(t, u)}) (video/mesa/miniatura.js)")
        if re.search(r"new\s+(THREE|u\.THREE)\.WebGLRenderer|\.render\s*\(", src):
            f.append("js: el lienzo, la cámara y el render los pone MESA_3D; el módulo solo arma la escena y la mueve con t")
        if re.search(r"\.rotation\.y\s*=.*\bmundo\b|\bmundo\.rotation", src):
            f.append("js: el giro del mundo lo hace MESA_3D (≤ 15° una vez al entrar): el módulo no lo toca")
    if not re.search(r"MESA_MODULOS\s*\[\s*[\"']%s[\"']\s*\]\s*=\s*function" % re.escape(mid), src):
        f.append("js: registra el módulo como MESA_MODULOS[\"%s\"] = function (el, datos, A) {…}" % mid)
    # el espacio de nombres de SVG (createElementNS) no es una dependencia: no cuenta como url
    sin_comentarios = re.sub(r"(?<![:\w\"'])//[^\n]*", "", src.replace("http://www.w3.org/2000/svg", "SVG_NS"))   # un comentario, no el «//» de una url
    for rx, que in PROHIBIDO:
        m = re.search(rx, sin_comentarios)
        if m:
            f.append("js: %s («%s»)" % (que, m.group(0)))
    r = subprocess.run(["node", "--check", os.path.join(DIR, mid + ".js")], capture_output=True, text=True)
    if r.returncode:
        f.append("js: no es JavaScript válido: %s" % (r.stderr.strip().splitlines() or ["?"])[-1])
    return f


def colores_muestra():
    """Los colores de la hoja: los de la mesa en la paleta obsidiana (los mismos que calcula el video)."""
    import video_hf as V
    tok = leer(os.path.join(RAIZ, "design", "tokens.json"))
    pal = tok["noche"]["paletas"]["obsidiana"]
    E = {"colores": {"bg": pal["fondo"], "fondo_acto2": pal["fondo_acto2"], "ink": tok["noche"]["texto"], "tinta_acento": tok["noche"]["tinta_sobre_acento"],
                     "a1": pal["acento"], "a2": pal["serie"][2], "a3": pal["serie"][3]}}
    return V.colores_v(E)


def pagina(mid, fi, salida, datos=None):
    """La página de prueba: el módulo con su ejemplo (o `datos`, una variante de `ejemplos`) sobre la mesa, con las letras y
    los colores del video."""
    from versiones import GSAP_JS
    C = colores_muestra()
    w, h = fi["tamano"]
    datos = fi["ejemplo"]["datos"] if datos is None else datos
    # los momentos de la voz: cada parámetro `dice` de la ficha recibe un tiempo de prueba (la hoja prueba el camino de la voz)
    claves = [k for k, d in (fi.get("parametros") or {}).items() if isinstance(d, dict) and d.get("tipo") == "dice"] or [c for c in datos if c.endswith("_dice")]
    tiempos = {k[:-5]: round(0.9 + 0.6 * j, 2) for j, k in enumerate(claves)}
    fuentes = os.path.join(RAIZ, "design", "fonts")
    variables = ";".join("--%s:%s" % (k, C[k]) for k in ("papel", "papel2", "tinta", "acento", "gris", "cafe", "mesa", "mesa2", "sepia", "sepia2", "filo", "filo2", "kraft")) + ";" + C["minivars"]
    tres = fi.get("motor") == "three"
    from versiones import THREE_DIR
    vend = os.path.join(THREE_DIR, "three.module.js")
    cabeza_3d = ('<script type="module">import * as T from "file://%s"; window.THREE = T;</script><script src="file://%s"></script>'
                 % (vend, os.path.join(RAIZ, "video", "mesa", "miniatura.js"))) if tres else ""
    papel = fi.get("fondo", "papel") == "papel"
    html = """<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Archivo';font-weight:100 900;font-stretch:62%% 125%%;src:url('file://%(f)s/archivo-wdth.woff2') format('woff2')}
@font-face{font-family:'JetBrains Mono';font-weight:100 800;src:url('file://%(f)s/jetbrains-mono-var.woff2') format('woff2')}
@font-face{font-family:'Instrument Serif';font-style:italic;font-weight:400;src:url('file://%(f)s/instrument-serif-400i.woff2') format('woff2')}
html,body{margin:0;background:%(mesa)s}
:root{%(vars)s}
#caja{display:inline-block;padding:40px;background:%(mesa)s;font-family:'Archivo',sans-serif;color:%(tinta)s}
#hoja{%(hoja)s}
#mod{position:relative;width:%(w)dpx;height:%(h)dpx}
</style><script src="file://%(gsap)s"></script>%(tres)s</head><body>
<div id="caja"><div id="hoja"><div id="mod"></div></div></div>
<script>%(js)s</script>
<script>
window.__tl = gsap.timeline({paused: true});
MESA_MODULOS[%(id)s](document.getElementById("mod"), %(datos)s, {tl: window.__tl, t0: 0.3, t: %(t)s, w: %(w)d, h: %(h)d, ya: false, dur: 4.0});
window.__tl.set({}, {}, 4.0);
</script></body></html>""" % {"f": fuentes, "mesa": C["mesa"], "vars": variables, "tinta": C["tinta"], "w": w, "h": h, "gsap": GSAP_JS,
                               "hoja": "background:%s;padding:18px;box-shadow:0 30px 60px rgba(0,0,0,.6)" % C["papel"] if papel else "",
                               "js": open(os.path.join(DIR, mid + ".js"), encoding="utf-8").read(), "id": json.dumps(mid),
                               "datos": json.dumps(datos, ensure_ascii=False), "t": json.dumps(tiempos), "tres": cabeza_3d}
    p = os.path.join(salida, "pagina.html")
    open(p, "w", encoding="utf-8").write(html)
    return p


def check(mid, sin_render=False):
    R = {"id": mid, "check": "falla", "fallas": [], "avisos": [], "hoja": None, "puro": None}
    fj, fx = os.path.join(DIR, mid + ".js"), os.path.join(DIR, mid + ".json")
    if not os.path.exists(fj) or not os.path.exists(fx):
        R["fallas"].append("faltan %s y %s (mesa_modulo.py nuevo %s --clase …)" % (rel(fj), rel(fx), mid))
        return 1, R
    try:
        fi = leer(fx)
    except ValueError as e:
        R["fallas"].append("ficha: JSON ilegible (%s)" % e)
        return 1, R
    R["fallas"] += fallas_ficha(mid, fi)
    R["fallas"] += fallas_js(mid, open(fj, encoding="utf-8").read(), fi)
    if R["fallas"] or sin_render:
        if sin_render and not R["fallas"]:
            R["avisos"].append("--sin-render: no se probó la pureza ni se dibujó la hoja")
            R["check"] = "ok"
        return (1 if R["fallas"] else 0), R
    salida = os.path.join(PRUEBAS, mid)
    shutil.rmtree(salida, ignore_errors=True)
    os.makedirs(salida)
    ts = [0.0, 0.45, 0.9, 1.5, 2.6, 4.0]

    def dibujar(datos, carpeta):
        os.makedirs(carpeta, exist_ok=True)
        pg = pagina(mid, fi, carpeta, datos)
        r = subprocess.run(["node", os.path.join(RAIZ, "scripts", "mesa_modulo_hoja.js"), pg, carpeta, ",".join(str(t) for t in ts)],
                           capture_output=True, text=True, timeout=180)
        try:
            return json.loads((r.stdout.strip().splitlines() or ["{}"])[-1])
        except ValueError:
            return {"error": (r.stdout + r.stderr)[-400:]}
    ejs = ejemplos_de(fi)
    out = dibujar(ejs[0], salida)
    if out.get("error"):
        R["fallas"].append("la hoja no se dibujó: %s" % out["error"][:300])
        return 1, R
    # m395: cada variante de `ejemplos`, su fila (sesiones/_modulos_mesa/<id>/ej<N>/); la pureza se prueba en cada una
    filas = [(salida, out)]
    for j, datos in enumerate(ejs[1:], 1):
        o = dibujar(datos, os.path.join(salida, "ej%d" % j))
        if o.get("error"):
            R["fallas"].append("la hoja del ejemplo %d no se dibujó: %s" % (j, o["error"][:300]))
            return 1, R
        for e in o.get("errores") or []:
            R["fallas"].append("la página del ejemplo %d dio un error: %s" % (j, e[:200]))
        if not o.get("puro") and fi.get("motor") != "three":
            R["fallas"].append("ejemplo %d: no es puro (el mismo segundo, visto dos veces, da cuadros distintos)" % j)
        filas.append((os.path.join(salida, "ej%d" % j), o))
    for e in out.get("errores") or []:
        R["fallas"].append("la página dio un error: %s" % e[:200])
    R["puro"] = bool(out.get("puro"))
    if not R["puro"] and fi.get("motor") == "three":
        # WebGL no rasteriza siempre igual las sombras suaves (m394): en una miniatura, el mismo segundo visto dos veces vale si
        # los dos cuadros son casi idénticos (PSNR ≥ PSNR_3D dB); un estado que avanza entre cuadros da diferencias grandes
        db = psnr(os.path.join(salida, "puro_a.png"), os.path.join(salida, "puro_b.png"))
        R["puro"] = db is not None and db >= PSNR_3D
        if R["puro"]:
            R["avisos"].append("pureza por tolerancia (WebGL): %.1f dB" % db)
    if not R["puro"]:
        R["fallas"].append("no es puro: el mismo segundo, visto dos veces, da cuadros distintos (todo en A.tl, nada de estado suelto)")
    cu = out.get("cuadros") or []
    if len(cu) >= 2 and open(cu[0], "rb").read() == open(cu[-1], "rb").read():
        R["fallas"].append("el cuadro del final es igual al del principio: el módulo no dibuja ni mueve nada")
    hoja = os.path.join(salida, "hoja.png")
    for j, (carpeta, o) in enumerate(filas):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-pattern_type", "glob", "-i", os.path.join(carpeta, "t*.png"),
                        "-vf", "scale=-2:420,tile=%dx1:margin=8:padding=8" % len(o.get("cuadros") or cu), "-frames:v", "1",
                        hoja if len(filas) == 1 else os.path.join(salida, "fila%d.png" % j)], check=False)
    if len(filas) > 1:   # una fila por ejemplo, una debajo de otra
        ins = [x for j in range(len(filas)) for x in ("-i", os.path.join(salida, "fila%d.png" % j))]
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error"] + ins + ["-filter_complex", "vstack=inputs=%d" % len(filas), "-frames:v", "1", hoja], check=False)
        if not os.path.exists(hoja):   # filas de anchos distintos: que al menos quede la del ejemplo
            R["avisos"].append("las filas de `ejemplos` no se pudieron apilar: la hoja muestra solo el `ejemplo` (cada fila en %s/fila<N>.png)" % rel(salida))
            shutil.copy(os.path.join(salida, "fila0.png"), hoja)
    R["hoja"] = rel(hoja) if os.path.exists(hoja) else None
    if not R["fallas"]:
        R["check"] = "ok"
        escribir(os.path.join(salida, "check.json"), {"id": mid, "huella": huella(mid), "puro": True})
    return (0 if R["check"] == "ok" else 1), R


PSNR_3D = 42.0


def psnr(a, b):
    """La PSNR (dB) entre dos PNG del mismo tamaño (ffmpeg) → float, o None."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", a, "-i", b, "-lavfi", "psnr", "-f", "null", "-"], capture_output=True, text=True)
    m = re.search(r"average:([\d.]+|inf)", r.stderr)
    return None if not m else (99.0 if m.group(1) == "inf" else float(m.group(1)))


def registrar(mid):
    fc = os.path.join(PRUEBAS, mid, "check.json")
    if not os.path.exists(fc) or leer(fc).get("huella") != huella(mid):
        print("FALLA %s: corre primero mesa_modulo.py check %s (en 0, con estos mismos archivos)" % (mid, mid))
        return 1
    fi = leer(os.path.join(DIR, mid + ".json"))
    cat = [x for x in catalogo() if x.get("id") != mid]
    cat.append(dict(fi, modulo=rel(os.path.join(DIR, mid + ".js")), huella=huella(mid)))
    escribir(CATALOGO, {"version": 1, "_comentario": "Módulos de la mesa de archivo (los escribe el mesa-constructor; lo escribe SOLO scripts/mesa_modulo.py registrar).",
                        "modulos": sorted(cat, key=lambda x: x["id"])})
    print("registrado %s (%s) → %s · %d módulo(s)" % (mid, fi.get("clase"), rel(CATALOGO), len(cat)))
    return 0


def fallas_k5():
    """K5: cada módulo del catálogo tiene su js y su ficha, y no cambiaron desde que se registró."""
    out = []
    for x in catalogo():
        mid = x.get("id") or "?"
        if not all(os.path.exists(os.path.join(DIR, mid + e)) for e in (".js", ".json")):
            out.append("K5 el módulo %s del catálogo no tiene sus archivos en %s" % (mid, rel(DIR)))
        elif x.get("huella") != huella(mid):
            out.append("K5 el módulo %s cambió desde que se registró: mesa_modulo.py check %s y registrar %s" % (mid, mid, mid))
    return out


def imprimir_catalogo(para):
    cat = catalogo()
    if not cat:
        print("(la biblioteca de módulos de la mesa está vacía)")
        return 0
    print("# Módulos de la mesa (golpe {\"tipo\": \"modulo\", \"modulo\": <id>, \"datos\": {...}, \"dice\": …})" if para == "realizador" else "# Módulos de la mesa")
    for x in cat:
        ps = ", ".join("%s%s (%s)" % (k, "*" if d.get("requerido") else "", d.get("tipo")) for k, d in (x.get("parametros") or {}).items())
        print("- %s · %s · %s\n    cuándo: %s\n    datos: %s\n    ejemplo: %s · %s×%s px · fondo %s · suena «%s»"
              % (x["id"], x.get("clase"), x.get("descripcion"), x.get("cuando"), ps or "(ninguno)", json.dumps((x.get("ejemplo") or {}).get("datos"), ensure_ascii=False),
                 (x.get("tamano") or ["?", "?"])[0], (x.get("tamano") or ["?", "?"])[1], x.get("fondo", "papel"), x.get("sonido")))
    if para == "realizador":
        print("  (* = requerido). ¿Nada de esto cuenta lo que dice la voz? Pide un módulo nuevo con un brief {\"motor\": \"mesa\", …} (referencias/roles/video-realizador/plano.md).")
    return 0


ESQUELETO_JS = """// video/mesa/modulos/%(id)s.js — módulo de la mesa (clase %(clase)s). Contrato: referencias/roles/mesa-constructor.md
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["%(id)s"] = function (el, datos, A) {
  var tl = A.tl, t0 = A.t0;
  var caja = document.createElement("div");
  caja.style.cssText = "position:absolute;left:0;top:0;width:" + A.w + "px;height:" + A.h + "px;background:var(--papel2)";
  el.appendChild(caja);
  var txt = document.createElement("div");
  txt.style.cssText = "position:absolute;left:24px;top:24px;font:800 64px/1 'Archivo',sans-serif;font-stretch:62%%;text-transform:uppercase;color:var(--tinta)";
  txt.textContent = datos.texto || "";
  caja.appendChild(txt);
  if (A.ya) return;
  tl.fromTo(txt, {opacity: 0, y: 20}, {opacity: 1, y: 0, duration: 0.4, ease: "power3.out"}, t0 + 0.2);
};
"""

ESQUELETO_3D = """// video/mesa/modulos/%(id)s.js — MINIATURA 3D de la mesa (3c). Contrato: referencias/roles/mesa-constructor.md § Miniaturas.
// MESA_3D (video/mesa/miniatura.js) pone el lienzo, la cámara isométrica, la luz, el giro único y el tiempo; aquí solo se
// arma la escena (u.caja, u.cil, u.casa, u.base…, colores por u.mat("teja") / u.c("acento")) y se mueve con t (segundos
// desde que la pieza aterriza; negativo antes).
window.MESA_MODULOS = window.MESA_MODULOS || {};
MESA_MODULOS["%(id)s"] = function (el, datos, A) {
  MESA_3D(el, A, {
    encuadre: 11, mira: 0.5, giro: 13,
    armar: function (u) {
      u.base(6, 6);
      var cubo = u.add(u.caja(2, 2, 2, u.mat("acento", {unico: true})), 0, 0, 0);
      return function (t) {
        u.cae(cubo, t, 0.2);
      };
    }
  });
};
"""


def nuevo(mid, clase):
    if not re.match(r"^[a-z][a-z0-9]{1,30}$", mid):
        print("uso: el id va en minúsculas y dígitos, sin tildes ni guiones")
        return 2
    fj, fx = os.path.join(DIR, mid + ".js"), os.path.join(DIR, mid + ".json")
    if os.path.exists(fj) or os.path.exists(fx):
        print("ya existe %s: elige otro id o edítalo" % mid)
        return 1
    os.makedirs(DIR, exist_ok=True)
    tres = clase == "miniatura"
    open(fj, "w", encoding="utf-8").write((ESQUELETO_3D if tres else ESQUELETO_JS) % {"id": mid, "clase": clase})
    fi = {"id": mid, "clase": clase, "descripcion": "", "cuando": "",
          "parametros": {"texto": {"tipo": "texto", "requerido": True, "descripcion": "…"}},
          "ejemplo": {"datos": {"texto": "…"}}, "tamano": [520, 480] if tres else [600, 320], "fondo": "ninguno" if tres else "papel",
          "sonido": "papel", "sonidos": [], "creado": "", "autor": "mesa-constructor"}
    if tres:
        fi["motor"] = "three"
    escribir(fx, fi)
    print("esqueleto: %s y %s" % (rel(fj), rel(fx)))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("accion", nargs="?", choices=["catalogo", "nuevo", "check", "registrar"])
    ap.add_argument("id", nargs="?")
    ap.add_argument("--clase", choices=CLASES, default="objeto")
    ap.add_argument("--para", choices=["realizador", "constructor"], default="constructor")
    ap.add_argument("--sin-render", action="store_true")
    ap.add_argument("--check", action="store_true", help="K5: el catálogo coincide con sus archivos")
    a = ap.parse_args()
    if a.check:
        f = fallas_k5()
        for x in f:
            print("FALLA", x)
        print("[mesa_modulo] %d módulo(s) · %d falla(s)" % (len(catalogo()), len(f)))
        return 1 if f else 0
    if a.accion == "catalogo" or not a.accion:
        return imprimir_catalogo(a.para)
    if not a.id:
        print("uso: mesa_modulo.py %s <id>" % a.accion)
        return 2
    if a.accion == "nuevo":
        return nuevo(a.id, a.clase)
    if a.accion == "registrar":
        return registrar(a.id)
    rc, R = check(a.id, a.sin_render)
    for x in R["fallas"]:
        print("FALLA", x)
    for x in R["avisos"]:
        print("AVISO", x)
    print("RETORNO", json.dumps(R, ensure_ascii=False))
    return rc


if __name__ == "__main__":
    sys.exit(main())
