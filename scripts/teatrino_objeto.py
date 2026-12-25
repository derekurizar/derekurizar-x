#!/usr/bin/env python3
"""teatrino_objeto.py — el banco de pruebas de un módulo del teatrino (lo usa el maqueta-constructor en modo teatrino).

Un módulo es `video/teatrino/<clase>/<id>.js` + su ficha `<id>.json`. Antes de entrar al catálogo
(design/teatrino/catalogo.json, que escribe SOLO `registrar`) pasa por aquí:

  1. Lint: exporta por defecto su `id` y su función (objeto: arma(T, kit, opciones) · mundo: telones(W, H, kit) · papel
     e instrumento: arma(svg, datos, kit)); sin red, sin colores escritos (#hex, 0xRRGGBB, rgb(, hsl(: llegan por
     variables), sin azar ni reloj (seek puro: el azar fijo es kit.azar), sin emoji y con todas sus clases CSS
     empezando por «tt-» (las de la capa de /video-3d no se pisan).
  2. La ficha, completa para su clase (objeto: rasgos, materiales, poses, a_sangre, diminuto, anclas, radio).
  3. Un teatro de prueba con el módulo (sin registrarlo todavía):
       · PUREZA: el mismo segundo dibujado directo y tras recorrer otros da el mismo cuadro (PSNR ≥ 45 dB).
       · QUIETUD (papeles e instrumentos): pasado su `quieto_s`, dos cuadros seguidos son el mismo.
       · LIMPIEZA (papeles e instrumentos): cuando su toma termina no queda nada suyo en pantalla.
       · objeto: cada pose medida por diferencia (el objeto como silueta clara y el cuadro sin él): una pose `a_sangre` cubre ≥ 90 % del cuadro,
         una `diminuto` mide ≤ 160 px, las demás no se cortan con el borde; y la cuenta de scripts/teatrino_geo.py
         (la que usan los gates) coincide con lo dibujado.
       · las hojas 9:16 y 4:5 y la hoja de siluetas, para mirarlas UNA vez.

Uso:
  teatrino_objeto.py check <clase>/<id> [--sin-render] [--salida DIR] [--objeto ID]
  teatrino_objeto.py registrar <clase>/<id> [--sin-render]     corre el check y, si pasa, lo escribe en el catálogo
  teatrino_objeto.py lista                                     lo que hay en disco y si está registrado y al día
        <clase>: objetos | mundos | papeles | instrumentos. Salida por defecto: sesiones/_teatrino/<clase>-<id>/.
        Última línea de check y registrar: RETORNO {json}.

Salidas: 0 bien · 1 falla · 2 uso incorrecto.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import maqueta3d as M3       # noqa: E402
import teatrino as TT        # noqa: E402
import teatrino_geo as GEO   # noqa: E402

MOTOR = os.path.join(RAIZ, "video", "teatrino")
CLASES = {"objetos": "objeto", "mundos": "mundo", "papeles": "papel", "instrumentos": "instrumento"}
FIRMA_JS = {"objetos": r"\barma\s*\(\s*T\s*,\s*kit", "mundos": r"\btelones\s*\(\s*W\s*,\s*H\s*,\s*kit",
            "papeles": r"\barma\s*\(\s*svg\s*,\s*datos\s*,\s*kit", "instrumentos": r"\barma\s*\(\s*svg\s*,\s*datos\s*,\s*kit"}
CAMPOS = {"objetos": ("que", "materiales", "radio", "rasgos", "poses", "a_sangre", "diminuto", "anclas"),
          "mundos": ("que", "afirma", "referencia", "telones"), "papeles": ("que", "datos", "ejemplo", "quieto_s"),
          "instrumentos": ("que", "sirve", "datos", "ejemplo", "quieto_s")}
PROHIBIDO = (
    (r"https?://(?!www\.w3\.org/2000/svg\b)", "una dirección de red: lo que se renderiza no depende de nada externo"),
    (r"\bfetch\s*\(|\bimport\s*\(|XMLHttpRequest", "una carga en vivo (fetch, import(), XMLHttpRequest)"),
    (r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|\b0x[0-9a-fA-F]{6}\b|\brgba?\s*\(|\bhsla?\s*\(", "un color escrito: los colores llegan por variables (kit.color, kit.css, clases de capas.css)"),
    (r"Math\.random|Date\.now|performance\.now|new\s+Date\b|setTimeout|setInterval|requestAnimationFrame", "azar o reloj: todo es función del tiempo que pide el motor (el azar fijo es kit.azar)"),
    (r"[\u2600-\u27BF\U0001F000-\U0001FAFF]", "un emoji"),
)
PSNR_MIN = 45.0
CUBRE_SANGRE = 0.90         # una pose a sangre cubre al menos esto del cuadro
DIMINUTO_PX = 160           # por debajo de este lado, el objeto pide aro (TT7)
BORDE_PX = 6


def leer(ruta, defecto=None):
    if not os.path.isfile(ruta):
        return defecto
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def rel(p):
    return os.path.relpath(p, RAIZ)


def partir(spec):
    clase, _, mid = str(spec).partition("/")
    clase = clase if clase in CLASES else next((k for k, v in CLASES.items() if v == clase), None)
    return (clase, mid) if clase and re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", mid or "") else (None, None)


def rutas(clase, mid):
    return os.path.join(MOTOR, clase, mid + ".js"), os.path.join(MOTOR, clase, mid + ".json")


def firma(clase, mid):
    h = hashlib.sha1()
    for p in rutas(clase, mid):
        with open(p, "rb") as f:
            h.update(f.read())
    return h.hexdigest()[:16]


def sin_comentarios(js):
    return re.sub(r"(?m)^\s*//.*$|(?<=[\s;{})\]])//.*$", "", re.sub(r"/\*.*?\*/", "", js, flags=re.S))


def lint(clase, mid):
    js_p, _ = rutas(clase, mid)
    with open(js_p, encoding="utf-8") as f:
        fuente = f.read()
    js, F = sin_comentarios(fuente), []
    if not re.search(r"export\s+default\s*\{", js):
        F.append("lint: el módulo exporta por defecto un objeto (`export default { id, … }`)")
    if not re.search(r'\bid:\s*"%s"' % re.escape(mid), js):
        F.append('lint: su `id` es el nombre del archivo (`id: "%s"`)' % mid)
    if not re.search(FIRMA_JS[clase], js):
        F.append("lint: falta la función de un módulo de %s (%s)" % (clase, {"objetos": "arma(T, kit, opciones)", "mundos": "telones(W, H, kit)"}.get(clase, "arma(svg, datos, kit)")))
    for patron, que in PROHIBIDO:
        m = re.search(patron, js)
        if m:
            F.append("lint: «%s»: %s" % (m.group(0), que))
    clases = " ".join(re.sub(r"\$\{[^}]*\}", " ", c) for c in re.findall(r'class="([^"]*)"|"class",\s*(?:[^"?]*\?\s*)?"([^"]*)"(?:\s*:\s*"([^"]*)")?', js) for c in c)
    ajenas = sorted({c for c in clases.split() if not c.startswith("tt-")})
    if ajenas:
        F.append("lint: la clase «%s» no empieza con «tt-»: la capa de /video-3d tiene las suyas y un nombre repetido las mezcla" % ajenas[0])
    node = shutil.which("node")
    if node:
        copia = os.path.join(RAIZ, "sesiones", "_teatrino", "_sintaxis_%s.mjs" % mid)
        os.makedirs(os.path.dirname(copia), exist_ok=True)
        shutil.copyfile(js_p, copia)
        r = subprocess.run([node, "--check", copia], capture_output=True, text=True)
        os.remove(copia)
        if r.returncode:
            F.append("lint: no es JavaScript válido (%s)" % (r.stderr.strip().splitlines() or ["?"])[-1])
    return F, js


GUION_TELONES = r"""
import modulo from %(url)s;
const azar = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const escapar = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const zonas = %(zonas)s, salida = {};
for (const formato of Object.keys(zonas)) {
  const Z = zonas[formato];
  const kit = { color: () => ({}), css: () => "", azar, textura: () => null, escapar, formato, W: Z.W, H: Z.H, zona: Z };
  salida[formato] = modulo.telones(Z.W, Z.H, kit).map((o) => ({ id: o && o.id, fondo: o && o.fondo, svg: !!(o && typeof o.svg === "string" && o.svg.trim()) }));
}
console.log(JSON.stringify(salida));
"""


def telones_del_modulo(js_p):
    """Los telones que el módulo de un mundo ARMA de verdad, en cada formato → ({formato: [{id, fondo, svg}]}, error).
    Se ejecuta en node con el kit de un mundo (sin colores ni texturas, que un telón no usa): los ids no se buscan en el
    texto del .js, porque un mundo puede armar sus telones con una función. Sin node → (None, "sin node")."""
    node = shutil.which("node")
    if not node:
        return None, "sin node"
    copia = os.path.join(RAIZ, "sesiones", "_teatrino", "_telones_%d_%s.mjs" % (os.getpid(), os.path.basename(js_p)[:-3]))
    os.makedirs(os.path.dirname(copia), exist_ok=True)
    shutil.copyfile(js_p, copia)
    try:
        guion = GUION_TELONES % {"url": json.dumps("file://" + copia), "zonas": json.dumps({f: M3.zona_de(f) for f in TT.FORMATOS})}
        r = subprocess.run([node, "--input-type=module", "-e", guion], capture_output=True, text=True, timeout=30)
    except subprocess.TimeoutExpired:
        return None, "tardó más de 30 s en armar sus telones"
    finally:
        os.remove(copia)
    if r.returncode:
        return None, (r.stderr.strip().splitlines() or ["node salió con %d" % r.returncode])[-1][:200]
    try:
        return json.loads(r.stdout.strip().splitlines()[-1]), None
    except (ValueError, IndexError):
        return None, "no devolvió una lista de telones"


def revisar_ficha(clase, mid, fi, js):
    F = []
    if not isinstance(fi, dict):
        return ["ficha: falta %s (o no es JSON)" % rel(rutas(clase, mid)[1])]
    if fi.get("id") != mid or fi.get("clase") != CLASES[clase]:
        F.append('ficha: `id` «%s» y `clase` «%s» (llegó %r, %r)' % (mid, CLASES[clase], fi.get("id"), fi.get("clase")))
    F += ["ficha: falta `%s`" % k for k in CAMPOS[clase] if k not in fi]
    F += ["ficha: la fuente «%s» no existe (`fuentes`: %s)" % (x, ", ".join(TT.FUENTES)) for x in fi.get("fuentes") or [] if x not in TT.FUENTES]
    if F:
        return F
    if len(str(fi["que"])) < 20:
        F.append("ficha: `que` dice en una oración qué es y para qué sirve")
    if clase == "objetos":
        poses = fi["poses"]
        if len(poses) < 2 or not all(isinstance(p, dict) and float(p.get("dist") or 0) > 0 and p.get("que") for p in poses.values()):
            F.append("ficha: `poses` trae al menos dos, cada una con su `dist` y su `que`")
        for k in ("a_sangre", "diminuto"):
            F += ["ficha: `%s` nombra la pose «%s», que no está en `poses`" % (k, p) for p in fi[k] if p not in poses]
        if not fi["a_sangre"] and not [k for k in (fi.get("acciones") or {}) if k != "girar"]:
            F.append("ficha: sin pose `a_sangre` ni una acción propia, el cuadro 0 no tiene con qué abrir (TT3)")
        if "centro" not in fi["anclas"] or not all(isinstance(v, list) and len(v) == 3 for v in fi["anclas"].values()):
            F.append("ficha: `anclas` son puntos [x, y, z] del objeto y traen «centro»")
        if not float(fi.get("radio") or 0) > 0:
            F.append("ficha: `radio` es el de la esfera que envuelve al objeto (> 0)")
        if not fi["rasgos"] or not all(isinstance(r, dict) and r.get("id") and r.get("que") for r in fi["rasgos"]):
            F.append("ficha: `rasgos` lista lo que el objeto dibuja ({id, que}); de ahí sale lo que TT4 pide respaldar")
        malos = [k for k, v in fi["materiales"].items() if not re.fullmatch(r"#[0-9A-Fa-f]{6}", str(v))]
        if malos:
            F.append("ficha: `materiales` van en #RRGGBB (%s)" % ", ".join(malos))
        usa = set(re.findall(r"--obj-([a-z0-9-]+)", js))
        F += ["ficha: el módulo usa --obj-%s y `materiales` no lo trae" % k for k in sorted(usa - set(fi["materiales"]))]
        for k, a in (fi.get("acciones") or {}).items():
            if not (isinstance(a, dict) and a.get("que") and (a.get("ejemplo") or {}).get("tipo") == k):
                F.append("ficha: la acción «%s» lleva `que` y un `ejemplo` con su tipo" % k)
            elif k != "girar" and not re.search(r"\b%s\s*\(" % re.escape(k), js):
                F.append("ficha: la acción «%s» no está en `acciones` del módulo" % k)
    elif clase == "mundos":
        por_formato, error = telones_del_modulo(rutas(clase, mid)[0])
        if error == "sin node":                               # sin node no se puede ejecutar: los ids escritos tal cual
            en_js = re.findall(r'\{\s*id:\s*"([a-z0-9-]+)"\s*,\s*fondo:', js)
        elif error:
            return F + ["lint: el módulo no arma sus telones con el kit de un mundo (%s)" % error]
        else:
            listas = {f: [t["id"] for t in L] for f, L in por_formato.items()}
            en_js = next(iter(listas.values()))
            if any(L != en_js for L in listas.values()):
                F.append("lint: el módulo arma telones distintos según el formato (%s): los mismos, del más lejano al más cercano, en 9:16 y en 4:5"
                         % " · ".join("%s: %s" % (f, ", ".join(map(str, L))) for f, L in listas.items()))
            malos = sorted({str(t["id"]) for L in por_formato.values() for t in L
                            if not (isinstance(t["id"], str) and re.fullmatch(r"[a-z0-9-]+", t["id"]) and isinstance(t["fondo"], (int, float))
                                    and not isinstance(t["fondo"], bool) and 0 <= t["fondo"] <= 1 and t["svg"])})
            if malos:
                F.append("lint: el telón «%s» lleva `id` (minúsculas, cifras y guiones), `fondo` de 0 (lejos) a 1 (junto al objeto) y su `svg`" % malos[0])
            if len(set(en_js)) != len(en_js):
                F.append("lint: dos telones llevan el mismo `id` (%s)" % ", ".join(sorted({x for x in en_js if en_js.count(x) > 1})))
        if sorted(map(str, en_js)) != sorted(fi["telones"]):
            F.append("ficha: `telones` %s no son los que arma el módulo %s" % (fi["telones"], en_js))
        if not (fi["afirma"] is None or len(str(fi["afirma"])) >= 12):
            F.append("ficha: `afirma` dice qué hecho afirma el lugar (o null si no es ningún lugar)")
    else:
        if (fi["ejemplo"] or {}).get("tipo") != mid:
            F.append("ficha: `ejemplo` es un uso real del módulo, con su `tipo`")
        if not float(fi.get("quieto_s") or 0) > 0:
            F.append("ficha: `quieto_s` dice a los cuántos segundos de entrar ya no se mueve")
        if clase == "instrumentos" and not fi["sirve"]:
            F.append("ficha: `sirve` dice para qué clase de cifra es (medida, foco, lista, fecha…)")
    return F


def catalogo_de_disco():
    """El catálogo que habría si todo lo que está en video/teatrino/ estuviera registrado (para probar sin registrar)."""
    real = leer(TT.CATALOGO, {}) or {}
    cat = {"version": 2, "luz": real.get("luz") or {"clave": "#FFF1DC"}}
    for clase in CLASES:
        cat[clase] = {}
        carpeta = os.path.join(MOTOR, clase)
        for f in sorted(os.listdir(carpeta)) if os.path.isdir(carpeta) else []:
            mid = f[:-5]
            if f.endswith(".json") and os.path.isfile(os.path.join(carpeta, mid + ".js")):
                fi = leer(os.path.join(carpeta, f))
                if isinstance(fi, dict):
                    previo = (real.get(clase) or {}).get(mid) or {}
                    cat[clase][mid] = dict(fi, archivo="%s/%s.js" % (clase, mid),
                                           **({"medidas": previo["medidas"]} if previo.get("medidas") and previo.get("firma") == firma(clase, mid) else {}))
    return cat


def psnr(a, b, franja=None):
    """PSNR (dB) entre dos PNG; inf si son idénticos; None si no se pudo medir. `franja` = (y0, y1): solo esas filas."""
    filtro = "psnr" if not franja else "[0:v]crop=iw:%d:0:%d[a];[1:v]crop=iw:%d:0:%d[b];[a][b]psnr" % (franja[1] - franja[0], franja[0], franja[1] - franja[0], franja[0])
    p = subprocess.run(["ffmpeg", "-v", "info", "-nostats", "-i", a, "-i", b, "-lavfi", filtro, "-f", "null", "-"], capture_output=True, text=True)
    m = re.search(r"average:(inf|[\d.]+)", p.stderr or "")
    return None if not m else (float("inf") if m.group(1) == "inf" else float(m.group(1)))


def diferencia(con, sin, mascara):
    """Lo que el objeto ocupa: la diferencia entre el cuadro con él y sin él → (fracción del cuadro, [x0, y0, x1, y1] | None)."""
    p = subprocess.run(["ffmpeg", "-v", "info", "-nostats", "-y", "-i", con, "-i", sin, "-filter_complex",
                        "[0:v][1:v]blend=all_mode=difference,format=gray,lut=y='if(gt(val,40),255,0)',bbox=min_val=128,signalstats,"
                        "metadata=mode=print:key=lavfi.signalstats.YAVG:file=-", "-frames:v", "1", mascara], capture_output=True, text=True)
    y = re.search(r"YAVG=([\d.]+)", p.stdout or "")
    b = re.search(r"x1:(\d+) x2:(\d+) y1:(\d+) y2:(\d+)", p.stderr or "")
    return (float(y.group(1)) / 255.0 if y else None), ([int(b.group(1)), int(b.group(3)), int(b.group(2)), int(b.group(4))] if b else None)


def teatro_de_prueba(clase, mid, fi, cat, objeto):
    """El teatro que ejercita el módulo → (teatro.json, {rótulo: índice de toma}, foco, quietos)."""
    ob = objeto if clase != "objetos" else mid
    fo = cat["objetos"][ob]
    de_cerca = [p for p in fo["poses"] if p not in fo["a_sangre"] and p not in fo["diminuto"]]
    mundo = mid if clase == "mundos" else ("estudio" if "estudio" in cat["mundos"] else next(iter(cat["mundos"])))
    base = {"version": 1, "motor": "teatrino", "fixture": True, "paleta": "jacaranda", "objeto": {"id": ob}, "tomas": []}
    tomas, rotulos = base["tomas"], {}
    if clase in ("objetos", "mundos"):
        for p in (list(fo["poses"]) if clase == "objetos" else de_cerca + fo["diminuto"]):
            rotulos[p] = len(tomas)
            tomas.append({"dice": "Esta es la pose %s del objeto de prueba." % p.replace("-", " "), "mundo": mundo, "camara": {"de": p, "a": p}})
        if clase == "objetos":
            for k, a in (fo.get("acciones") or {}).items():
                rotulos["accion:" + k] = len(tomas)
                tomas.append({"dice": "Y aquí hace la acción %s, despacio, de principio a fin." % k, "camara": {"de": de_cerca[0], "a": de_cerca[0]}, "accion": a["ejemplo"]})
    else:
        ej = dict(fi["ejemplo"], dura="toma")
        dices = [it.get("dice") for it in ej.get("items") or [] if it.get("dice")]
        pose = "perfil" if "perfil" in fo["poses"] and mid == "regla" else (fo["diminuto"][0] if mid == "aro" and fo["diminuto"] else de_cerca[0])
        tomas.append({"dice": "Primero el objeto, solo y quieto.", "mundo": mundo, "camara": {"de": pose, "a": pose}})
        rotulos["entra"] = 1
        tomas.append({"dice": "Ahora entra la pieza de prueba%s, y se queda quieta mientras la voz sigue hablando un buen rato más, sin ninguna prisa, hasta el final de esta frase tan larga."
                      % (" con " + ", ".join(dices) if dices else ""), ("papeles" if clase == "papeles" else "instrumentos"): [ej]})
        rotulos["fuera"] = 2
        tomas.append({"dice": "Y aquí ya no está: se fue con su frase y no dejó nada suyo en la pantalla."})
    return base, rotulos


def check(spec, sin_render=False, salida=None, objeto=None):
    clase, mid = partir(spec)
    R = {"modulo": spec, "fallas": [], "avisos": [], "pasa": False}
    if not clase:
        R["fallas"].append("uso: <clase>/<id> con clase %s y un id en minúsculas con guiones" % " | ".join(CLASES))
        return 2, R
    js_p, fi_p = rutas(clase, mid)
    if not os.path.isfile(js_p):
        R["fallas"].append("no existe %s" % rel(js_p))
        return 1, R
    R["firma"] = firma(clase, mid) if os.path.isfile(fi_p) else None
    F, js = lint(clase, mid)
    fi = leer(fi_p)
    F += revisar_ficha(clase, mid, fi, js)
    R["fallas"] += F
    dest = os.path.abspath(salida or os.path.join(RAIZ, "sesiones", "_teatrino", "%s-%s" % (clase, mid)))
    R["salida"] = rel(dest)
    if F or sin_render:
        if sin_render and not F:
            R["avisos"].append("sin render: solo lint y ficha (no vale para registrar)")
        R["pasa"] = not F and not sin_render
        return (1 if F else 0), R
    cat = catalogo_de_disco()
    objeto = objeto or next(iter(cat["objetos"]), None)
    if clase != "objetos" and objeto not in cat["objetos"]:
        R["fallas"].append("no hay objeto con qué probar (--objeto ID de video/teatrino/objetos/)")
        return 1, R
    shutil.rmtree(dest, ignore_errors=True)
    os.makedirs(dest)
    cat_p = os.path.join(dest, "catalogo.json")
    with open(cat_p, "w", encoding="utf-8") as f:
        json.dump(cat, f, ensure_ascii=False)
    real, TT.CATALOGO = TT.CATALOGO, cat_p
    try:
        teatro, rot = teatro_de_prueba(clase, mid, fi, cat, objeto)
        # las poses se miden con el objeto en su reposo: las tomas de acción van aparte (antes de su primera acción el
        # objeto ya está como ella empieza, y eso cambiaría cada silueta)
        acciones = {k: i for k, i in rot.items() if k.startswith("accion:")}
        teatro_acc = teatro if acciones else None
        if acciones:
            teatro = dict(teatro, tomas=[o for i, o in enumerate(teatro["tomas"]) if i not in acciones.values()])
            rot = {k: i for k, i in rot.items() if k not in acciones}

        def tanda(nombre, formato, tiempos, extra=None):
            d = os.path.join(dest, nombre)
            os.makedirs(d, exist_ok=True)
            with open(os.path.join(d, "teatro.json"), "w", encoding="utf-8") as f:
                json.dump(dict(teatro, **(extra or {})), f, ensure_ascii=False, indent=1)
            rc, msg, pngs = TT.cuadros(d, formato, tiempos)
            if rc:
                R["fallas"].append("render (%s): %s" % (nombre, msg))
            return pngs

        os.makedirs(os.path.join(dest, "a"))
        with open(os.path.join(dest, "a", "teatro.json"), "w", encoding="utf-8") as f:
            json.dump(teatro, f, ensure_ascii=False, indent=1)
        _, motor, _, _ = TT.resolver(os.path.join(dest, "a"), "9:16")
        tomas = motor["tomas"]
        if clase in ("objetos", "mundos"):
            marcas = {k: round((tomas[i]["t0"] + tomas[i]["t1"]) / 2, 2) if not k.startswith("accion:") else round(tomas[i]["t0"] + (tomas[i]["t1"] - tomas[i]["t0"]) * 0.55, 2)
                      for k, i in rot.items()}
            foco = list(marcas)[-1]
        else:
            t_in = (motor["papeles"] or motor["instrumentos"])[0]["t"]
            q = float(fi["quieto_s"])
            pasos = ((motor["papeles"] or motor["instrumentos"])[0]["datos"].get("tiempos") or [0.0])   # una lista: quieta cuando cayó la última
            marcas = {"entra": round(t_in + pasos[0] + 0.12, 2), "quieto": round(t_in + pasos[-1] + q + 0.2, 2), "despues": round(t_in + pasos[-1] + q + 0.9, 2),
                      "fuera": round((tomas[rot["fuera"]]["t0"] + tomas[rot["fuera"]]["t1"]) / 2, 2)}
            if marcas["despues"] > tomas[rot["entra"]]["t1"]:
                R["fallas"].append("ficha: `quieto_s` %.1f s no cabe en la toma de prueba (%.1f s): un papel o un instrumento queda quieto en menos"
                                   % (q, tomas[rot["entra"]]["t1"] - t_in))
            foco = "quieto"
        tiempos = list(marcas.values())
        A = tanda("a", "9:16", tiempos)
        if not A:
            return 1, R
        P = tanda("p", "9:16", [marcas[foco]])
        D = tanda("d", "4:5", tiempos)
        if not P or not D:
            return 1, R
        de = dict(zip(marcas, A))
        db = psnr(de[foco], P[0])
        R["pureza"] = {"t": marcas[foco], "psnr_db": "inf" if db == float("inf") else db}
        if db is None:
            R["fallas"].append("pureza: no se pudo medir (ffmpeg)")
        elif db < PSNR_MIN:
            R["fallas"].append("pureza: el segundo %.2f dibujado directo y tras recorrer otros no es el mismo cuadro (PSNR %.1f dB < %.0f): "
                               "el módulo guarda estado o usa azar; todo se calcula del tiempo que llega" % (marcas[foco], db, PSNR_MIN))
        if clase in ("papeles", "instrumentos"):
            z9 = M3.zona_de("9:16")   # sin la barra de progreso ni los subtítulos, que sí cambian con la voz
            dq = psnr(de["quieto"], de["despues"], (z9["barra_y"] + 40, z9["subs_y"] - 60))
            R["quietud"] = {"psnr_db": "inf" if dq == float("inf") else dq}
            if dq is not None and dq < PSNR_MIN:
                R["fallas"].append("quietud: %.1f s después de entrar todavía se mueve (PSNR %.1f dB entre dos cuadros): baja la animación o sube "
                                   "`quieto_s` en la ficha; entre pasos todo queda quieto" % (float(fi["quieto_s"]) + 0.2, dq))
            sin_el = json.loads(json.dumps(teatro))
            for o in sin_el["tomas"]:
                o.pop("papeles", None)
                o.pop("instrumentos", None)
            d_n = os.path.join(dest, "n")
            os.makedirs(d_n, exist_ok=True)
            with open(os.path.join(d_n, "teatro.json"), "w", encoding="utf-8") as f:
                json.dump(sin_el, f, ensure_ascii=False, indent=1)
            rc_n, msg_n, N = TT.cuadros(d_n, "9:16", [marcas["fuera"]])
            dl = psnr(de["fuera"], N[0], (z9["barra_y"] + 40, z9["subs_y"] - 60)) if not rc_n else None
            R["limpieza"] = {"psnr_db": "inf" if dl == float("inf") else dl}
            if dl is None or dl < PSNR_MIN:
                R["fallas"].append("limpieza: terminada su toma queda algo suyo en pantalla (PSNR %s dB contra el mismo cuadro sin él): todo lo que dibuja cuelga de su "
                                   "grupo y se oculta con él (un hijo con `visibility: visible` no se va con su padre: usa `inherit`)" % ("—" if dl is None else "%.1f" % dl))
        X = []
        if teatro_acc:   # cada acción, a medio camino; y la pureza otra vez, ahí donde el objeto se mueve
            for nombre in ("x", "px"):
                os.makedirs(os.path.join(dest, nombre), exist_ok=True)
                with open(os.path.join(dest, nombre, "teatro.json"), "w", encoding="utf-8") as f:
                    json.dump(teatro_acc, f, ensure_ascii=False, indent=1)
            _, motor_x, _, _ = TT.resolver(os.path.join(dest, "x"), "9:16")
            tx = [round(motor_x["tomas"][i]["t0"] + (motor_x["tomas"][i]["t1"] - motor_x["tomas"][i]["t0"]) * 0.55, 2) for i in acciones.values()]
            rc_x, msg_x, X = TT.cuadros(os.path.join(dest, "x"), "9:16", tx)
            rc_p, msg_p, PX = TT.cuadros(os.path.join(dest, "px"), "9:16", [tx[-1]])
            dx = psnr(X[-1], PX[0]) if not rc_x and not rc_p else None
            R["pureza_accion"] = {"t": tx[-1], "psnr_db": "inf" if dx == float("inf") else dx}
            if dx is None or dx < PSNR_MIN:
                R["fallas"].append("pureza de la acción «%s»: a medio camino, directo y tras recorrer no es el mismo cuadro (PSNR %s dB): la acción solo depende de u"
                                   % (list(acciones)[-1].split(":")[1], "—" if dx is None else "%.1f" % dx))
        hojas = []
        for nombre, pngs in (("hoja_9x16.png", A + X), ("hoja_4x5.png", D)):
            if not TT.hoja_de(pngs, os.path.join(dest, nombre)):
                hojas.append(rel(os.path.join(dest, nombre)))
        if clase == "objetos":
            B = tanda("b", "9:16", tiempos, {"_oculta": ["objeto"]})
            S = tanda("s", "9:16", tiempos, {"_oculta": ["silueta"]})
            if not B or not S:
                return 1, R
            zona, medidas, mascaras = M3.zona_de("9:16"), {}, []
            for k, con, sin in zip(de, S, B):
                if k.startswith("accion:"):
                    continue
                mascaras.append(os.path.join(dest, "silueta_%s.png" % k))
                cubre, caja = diferencia(con, sin, mascaras[-1])
                E = GEO.escena(fi, k, 0, zona)
                medidas[k] = {"cubre": round(cubre or 0, 4), "caja": caja}
                if cubre is None or caja is None:
                    R["fallas"].append("pose «%s»: el objeto no se ve (con y sin él, el cuadro es el mismo)" % k)
                    continue
                lado = max(caja[2] - caja[0], caja[3] - caja[1])
                if k in fi["a_sangre"]:
                    if cubre < CUBRE_SANGRE:
                        R["fallas"].append("pose «%s»: es `a_sangre` y el objeto cubre el %.0f %% del cuadro (≥ %.0f %%): acerca la cámara (`dist`) "
                                           "o quítala de `a_sangre`" % (k, cubre * 100, CUBRE_SANGRE * 100))
                    continue
                if (lado <= DIMINUTO_PX) != (k in fi["diminuto"]):
                    R["fallas"].append("pose «%s»: el objeto mide %d px y %s en `diminuto` (ahí van las poses de ≤ %d px: piden aro)"
                                       % (k, lado, "está" if k in fi["diminuto"] else "no está", DIMINUTO_PX))
                if min(caja[0], caja[1], zona["W"] - caja[2], zona["H"] - caja[3]) < BORDE_PX:
                    R["fallas"].append("pose «%s»: el objeto se corta con el borde del cuadro (caja %s): aléjala o cambia su `encuadre`, o declárala `a_sangre`" % (k, caja))
                c = [(caja[0] + caja[2]) / 2, (caja[1] + caja[3]) / 2]
                lejos = max(abs(c[0] - E["centro"][0]), abs(c[1] - E["centro"][1]))
                if lejos > max(24, 0.2 * lado) or not 0.45 <= (lado / 2) / E["radio"] <= 1.35:
                    R["fallas"].append("pose «%s»: la geometría de los gates no coincide con lo dibujado (centro medido %s y calculado %s; medio lado %d px y "
                                       "radio %d px): revisa `radio`, `rotacion` y que el módulo no gire ni mueva su grupo"
                                       % (k, [round(v) for v in c], [round(v) for v in E["centro"]], lado / 2, E["radio"]))
            R["medidas"] = {"9:16": medidas}
            if mascaras and not TT.hoja_de(mascaras, os.path.join(dest, "siluetas.png")):
                hojas.append(rel(os.path.join(dest, "siluetas.png")))
        R["hojas"] = hojas
    except TT.Falla as e:
        R["fallas"].append("teatro de prueba: %s" % e)
    finally:
        TT.CATALOGO = real
    R["pasa"] = not R["fallas"]
    with open(os.path.join(dest, "check.json"), "w", encoding="utf-8") as f:
        json.dump(R, f, ensure_ascii=False, indent=1)
    return (0 if R["pasa"] else 1), R


def imprimir(R):
    for x in R["avisos"]:
        print("AVISO " + x)
    for x in R["fallas"]:
        print("FALLA " + x)
    if R.get("pureza"):
        print("pureza t=%s · PSNR %s dB" % (R["pureza"]["t"], R["pureza"]["psnr_db"]))
    if R.get("pureza_accion"):
        print("pureza de la acción t=%s · PSNR %s dB" % (R["pureza_accion"]["t"], R["pureza_accion"]["psnr_db"]))
    if R.get("quietud"):
        print("quietud · PSNR %s dB" % R["quietud"]["psnr_db"])
    if R.get("limpieza"):
        print("limpieza · PSNR %s dB" % R["limpieza"]["psnr_db"])
    for k, m in ((R.get("medidas") or {}).get("9:16") or {}).items():
        print("pose %-8s cubre %5.1f %% · caja %s" % (k, m["cubre"] * 100, m["caja"]))
    for h in R.get("hojas") or []:
        print("hoja: " + h)
    print("%s: %s" % (R["modulo"], "pasa" if R["pasa"] else ("%d falla(s)" % len(R["fallas"]) if R["fallas"] else "sin render")))
    print("RETORNO " + json.dumps({k: R.get(k) for k in ("modulo", "pasa", "fallas", "avisos", "hojas", "salida")}, ensure_ascii=False))


def cmd_check(a):
    rc, R = check(a.modulo, a.sin_render, a.salida, a.objeto)
    imprimir(R)
    return rc


def cmd_registrar(a):
    clase, mid = partir(a.modulo)
    if not clase:
        print("uso: registrar <clase>/<id>")
        return 2
    previo_p = os.path.join(RAIZ, "sesiones", "_teatrino", "%s-%s" % (clase, mid), "check.json")
    hecho = leer(previo_p) or {}
    if a.sin_render:   # vale solo si el último check completo pasó con estos mismos archivos
        if not (hecho.get("pasa") and os.path.isfile(rutas(clase, mid)[1]) and hecho.get("firma") == firma(clase, mid)):
            print("FALLA --sin-render solo registra lo que ya pasó su check completo con estos mismos archivos: corre `check %s`" % a.modulo)
            return 1
        rc, R = 0, hecho
    else:
        rc, R = check(a.modulo, False, None, a.objeto)
    if rc or not R["pasa"]:
        imprimir(R)
        return rc or 1
    cat = leer(TT.CATALOGO, {}) or {}
    cat.setdefault("_comentario", "Catálogo del teatrino (modo de la familia /video-3d): lo que el motor video/teatrino/motor.js sabe dibujar. Lo escribe SOLO "
                   "scripts/teatrino_objeto.py registrar, desde la ficha de cada módulo (video/teatrino/<clase>/<id>.json) y lo que midió su check.")
    cat["version"] = 2
    cat.setdefault("luz", {"clave": "#FFF1DC"})
    previo = (cat.get(clase) or {}).get(mid) or {}
    entrada = dict(leer(rutas(clase, mid)[1]), archivo="%s/%s.js" % (clase, mid), firma=firma(clase, mid))
    if R.get("medidas"):
        entrada["medidas"] = R["medidas"]
    elif previo.get("medidas") and previo.get("firma") == entrada["firma"]:
        entrada["medidas"] = previo["medidas"]
    cat.setdefault(clase, {})[mid] = entrada
    with open(TT.CATALOGO, "w", encoding="utf-8") as f:
        json.dump(cat, f, ensure_ascii=False, indent=2)
        f.write("\n")
    imprimir(R)
    print("registrado: %s en %s" % (a.modulo, rel(TT.CATALOGO)))
    return 0


def cmd_lista(a):
    cat = leer(TT.CATALOGO, {}) or {}
    mal = 0
    for clase in CLASES:
        carpeta = os.path.join(MOTOR, clase)
        for f in sorted(os.listdir(carpeta)) if os.path.isdir(carpeta) else []:
            if not f.endswith(".js"):
                continue
            mid = f[:-3]
            reg = (cat.get(clase) or {}).get(mid)
            estado = "sin ficha" if not os.path.isfile(rutas(clase, mid)[1]) else ("sin registrar" if not reg else ("al día" if reg.get("firma") == firma(clase, mid) else "cambió: vuelve a registrar"))
            mal += estado != "al día"
            print("%-13s %-12s %s" % (clase, mid, estado))
    return 1 if mal else 0


def main():
    ap = argparse.ArgumentParser(description="El banco de pruebas de un módulo del teatrino (objeto, mundo, papel o instrumento).")
    sub = ap.add_subparsers(dest="cmd")
    for nombre, ayuda in (("check", "lint, ficha, pureza, quietud, medidas y hojas"), ("registrar", "check y, si pasa, al catálogo")):
        p = sub.add_parser(nombre, help=ayuda)
        p.add_argument("modulo", help="<clase>/<id>: objetos/cubesat, mundos/orbita, papeles/etiqueta, instrumentos/regla")
        p.add_argument("--sin-render", dest="sin_render", action="store_true", help="solo lint y ficha")
        p.add_argument("--objeto", help="con qué objeto se prueba un mundo, un papel o un instrumento")
        if nombre == "check":
            p.add_argument("--salida", help="dónde dejar cuadros y hojas (por defecto sesiones/_teatrino/<clase>-<id>/)")
    sub.add_parser("lista", help="los módulos en disco y si están registrados y al día")
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    return {"check": cmd_check, "registrar": cmd_registrar, "lista": cmd_lista}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
