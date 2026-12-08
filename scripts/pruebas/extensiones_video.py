#!/usr/bin/env python3
"""Las extensiones de video.py: qué le deja enchufado cada flujo, congelado, y un gate que prohíbe mutarlo por fuera.
Sin render, sin red y sin tocar ningún TRABAJO (lee los fixtures; el de /historia se fabrica en un temporal).
Exit 0 ok · 1 falla (con el detalle) · 2 uso incorrecto.

  congelado   en un proceso limpio por caso se importa el flujo, se llama a su `aplicar_extension` como lo llama el
              propio flujo y se vuelcan los globales de video.py que una extensión puede tocar (más los `ORIGINALES`
              del flujo y si cada contenedor sigue siendo EL MISMO objeto). El volcado se compara con
              scripts/pruebas/extensiones_video.json. Casos: video (sin flujo), importar (los cuatro flujos importados
              y ninguno aplicado), sabias, congreso, explica, historia, historia-serie (formato de una parte de /serie)
              y apilado (los cuatro en un mismo proceso: no hay camino del framework que lo haga, pero funciona y así
              queda escrito cómo). Cada caso llama dos veces: la segunda no cambia nada (una vez por proceso).
  registro    `video.registrar_flujo` rechaza lo que no está en su lista cerrada (ValueError, sin dejar nada a medias)
              y registrar dos veces el mismo nombre no duplica nada.
  barrido     por AST: ningún scripts/*.py fuera de video.py asigna, hace `+=`, borra ni llama a un método que muta
              (`.update`, `.append`, …) sobre un global de `video`. Todo pasa por `registrar_flujo` y
              `registrar_duracion`. Lo que queda permitido está en LISTA_BLANCA, con su porqué. No mira scripts/pruebas/
              (parchean `MEMORIA_DIR`, `ff` o whisper a propósito).

Uso: python3 scripts/pruebas/extensiones_video.py [congelado|registro|barrido …]
     python3 scripts/pruebas/extensiones_video.py --congelar   # reescribe el json: solo cuando el cambio es a propósito
"""
import ast
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCRIPTS = os.path.join(RAIZ, "scripts")
CONGELADO = os.path.join(SCRIPTS, "pruebas", "extensiones_video.json")

# los globales de video.py que una extensión puede tocar (los que mutaban los flujos antes del registro explícito)
GLOBALES = ("DURACIONES", "NARRACION_VIDEO", "CIERRE_ANTES_S", "GANCHO_ORACION_S", "TIPOS", "CARACTERES", "SIN_HUECO",
            "FAMILIAS", "VISUALES", "VISUALES_DE", "ROTACION_FAMILIAS", "RE_GUATEMALA", "ICONO_TIPOS", "TRANSICIONES",
            "CONSTRUCTORES", "TRANSICION_DE", "POST_CONSTRUCTORES", "NO_APLICA_REAL",
            "validar_estructura", "reglas_gancho", "visual_del_gancho", "colores")
FLUJOS = ("historia", "explica", "congreso", "sabias", "express_historia")
CASOS = ("video", "importar", "sabias", "congreso", "explica", "historia", "historia-serie", "express_historia", "apilado")

# Lo único que puede seguir mutando un global de video.py desde otro script: (archivo, global, operación) → por qué.
LISTA_BLANCA = {
    # /video-3d mide su voz real con las funciones de video.py (ajustar_palabras deja en V20_FALLAS las siglas
    # deletreadas y la voz trabada) y vacía esa lista antes de cada medición, igual que hace video.cmd_tiempos. No es una
    # extensión (no cambia qué acepta ni cómo se comporta video.py): es el acumulador de resultados de una medición.
    ("video3d.py", "V20_FALLAS", "clear"): "vacía el acumulador de fallas de la voz real antes de medir (como video.cmd_tiempos)",
    # m586: `probar`/`encuadre` construyen la maqueta con la voz real en una copia ligera (video3d.construir vuelve a medir
    # la voz): mismo acumulador, misma razón
    ("video3d_probar.py", "V20_FALLAS", "clear"): "vacía el acumulador antes de construir con la voz real en la copia de prueba",
}
METODOS_QUE_MUTAN = ("update", "append", "extend", "insert", "add", "pop", "popitem", "remove", "discard", "clear",
                     "setdefault", "sort", "reverse", "__setitem__", "__delitem__")


# ---------- el volcado (corre en un proceso limpio: `--volcar <caso>`) ----------
def estable(v):
    """Un valor de video.py en forma estable para JSON: funciones como `modulo.nombre`, regex por su patrón y sus
    banderas, tuplas y listas tal cual (como lista), dicts tal cual (se ordenan por clave al escribir)."""
    if callable(v):
        return "%s.%s" % (getattr(v, "__module__", "?"), getattr(v, "__qualname__", repr(v)))
    if hasattr(v, "pattern") and hasattr(v, "flags"):
        return {"re": v.pattern, "flags": int(v.flags)}
    if isinstance(v, dict):
        return {str(k): estable(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [estable(x) for x in v]
    if isinstance(v, (set, frozenset)):
        return sorted(estable(x) for x in v)
    return v


def volcado(VD, ids):
    """{global: {tipo, valor[, orden][, mismo_objeto]}} + los ORIGINALES de cada flujo ya importado."""
    out = {}
    for k in GLOBALES:
        v = getattr(VD, k)
        d = {"tipo": "function" if callable(v) else type(v).__name__, "valor": estable(v)}
        if isinstance(v, dict):
            d["orden"] = [str(x) for x in v]        # el orden de inserción también es comportamiento
        if isinstance(v, (dict, list)):
            d["mismo_objeto"] = id(v) == ids[k]     # ¿se mutó en su sitio o se cambió por otro?
        out[k] = d
    out["ORIGINALES"] = {f: {k: estable(v) for k, v in sorted(sys.modules[f].ORIGINALES.items())}
                         for f in FLUJOS if f in sys.modules and hasattr(sys.modules[f], "ORIGINALES")}
    return out


def trabajo_historia(tmp, formato=None):
    """Un TRABAJO mínimo de /historia: `aplicar_extension` exige historia.json (lo escribe `consolidar`, que no está en
    el fixture de git) y lee el formato de video.json."""
    d = os.path.join(tmp, "historia" + ("-" + formato if formato else ""))
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "historia.json"), "w", encoding="utf-8") as fh:
        json.dump({"hechos": [], "fotos": {}, "citas": [], "cifras": {}}, fh)
    if formato:
        with open(os.path.join(d, "video.json"), "w", encoding="utf-8") as fh:
            json.dump({"formato": formato}, fh)
    return d


def aplicadores(caso, tmp):
    """[f() …]: cada una importa su flujo y llama a su `aplicar_extension` con lo que le pasa el propio flujo (el
    TRABAJO; /sabias no lleva argumentos)."""
    def sabias():
        import sabias as M
        M.aplicar_extension()

    def congreso():
        import congreso as M
        M.aplicar_extension(os.path.join(RAIZ, "sesiones", "_fixture_congreso"))

    def explica():
        import explica as M
        M.aplicar_extension(os.path.join(RAIZ, "sesiones", "_fixture_explica"))

    def historia(formato=None):
        import historia as M
        M.aplicar_extension(trabajo_historia(tmp, formato))

    def express_historia():
        import express_historia as M
        M.aplicar_extension(os.path.join(RAIZ, "sesiones", "_fixture_express_historia"))

    def importar():
        import historia, explica, congreso, sabias, express_historia  # noqa: F401,E401
    return {"video": [], "importar": [importar], "sabias": [sabias], "congreso": [congreso], "explica": [explica],
            "historia": [historia], "historia-serie": [lambda: historia("historia-serie")], "express_historia": [express_historia],
            "apilado": [historia, explica, congreso, sabias]}[caso]


def volcar(caso):
    sys.path.insert(0, SCRIPTS)
    import video as VD
    ids = {k: id(getattr(VD, k)) for k in GLOBALES}
    tmp = tempfile.mkdtemp(prefix="extensiones_video_")
    try:
        pasos = aplicadores(caso, tmp)
        for f in pasos:
            f()
        uno = volcado(VD, ids)
        for f in pasos:      # la segunda llamada no cambia nada: cada extensión entra una vez por proceso
            f()
        dos = volcado(VD, ids)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    if json.dumps(uno, sort_keys=True) != json.dumps(dos, sort_keys=True):
        cambiados = [k for k in uno if json.dumps(uno[k], sort_keys=True) != json.dumps(dos[k], sort_keys=True)]
        print("la segunda llamada cambió: %s" % ", ".join(cambiados), file=sys.stderr)
        return 1
    sys.stdout.write(json.dumps(uno, ensure_ascii=False, sort_keys=True))
    return 0


# ---------- las pruebas ----------
def todos_los_volcados():
    out, fallas = {}, []
    for caso in CASOS:
        r = subprocess.run([sys.executable, os.path.abspath(__file__), "--volcar", caso], cwd=RAIZ, capture_output=True, text=True)
        if r.returncode != 0:
            fallas.append("congelado · %s: el volcado falló (exit %s): %s" % (caso, r.returncode, (r.stderr or r.stdout).strip()[-600:]))
            continue
        try:
            out[caso] = json.loads(r.stdout[r.stdout.index("{"):])
        except ValueError:
            fallas.append("congelado · %s: el volcado no es JSON: %s" % (caso, r.stdout[-300:]))
    return out, fallas


def diferencias(caso, antes, ahora):
    f = []
    for k in sorted(set(antes) | set(ahora)):
        a, b = antes.get(k), ahora.get(k)
        if json.dumps(a, sort_keys=True, ensure_ascii=False) == json.dumps(b, sort_keys=True, ensure_ascii=False):
            continue
        f.append("congelado · %s · %s cambió:\n         antes %s\n         ahora %s" % (
            caso, k, json.dumps(a, sort_keys=True, ensure_ascii=False)[:700], json.dumps(b, sort_keys=True, ensure_ascii=False)[:700]))
    return f


def p_congelado():
    ahora, f = todos_los_volcados()
    if f:
        return f
    if not os.path.exists(CONGELADO):
        return ["congelado: falta %s (python3 scripts/pruebas/extensiones_video.py --congelar)" % os.path.relpath(CONGELADO, RAIZ)]
    antes = json.load(open(CONGELADO, encoding="utf-8"))
    for caso in sorted(set(antes) | set(ahora)):
        if caso not in antes or caso not in ahora:
            f.append("congelado · caso %s: %s" % (caso, "no está en el json" if caso not in antes else "ya no se vuelca"))
            continue
        f += diferencias(caso, antes[caso], ahora[caso])
    if f:
        f.append("congelado: si el cambio es a propósito (un tipo nuevo, otro rango de caracteres, una duración), "
                 "python3 scripts/pruebas/extensiones_video.py --congelar y revisa el diff del json")
    return f


CODIGO_REGISTRO = r"""
import sys
sys.path.insert(0, %r)
import video as VD
F = []
antes = {k: repr(getattr(VD, k)) for k in %r}
for mal in ({"ajustes": {"CPS": 1}}, {"reemplazos": {"cmd_guion": print}}, {"ajustes": {"TIPOS": ()}},
            {"reemplazos": {"validar_estructura": print}, "ajustes": {"NO_EXISTE": 1}}):
    try:
        VD.registrar_flujo("malo", **mal)
        F.append("registrar_flujo aceptó %%r" %% (mal,))
    except ValueError:
        pass
if {k: repr(getattr(VD, k)) for k in antes} != antes:
    F.append("un registro rechazado dejó algo cambiado")
if "malo" in VD.FLUJOS_REGISTRADOS:
    F.append("un registro rechazado quedó anotado")
def post(*a): return a
def estructura(*a): return []
kw = dict(tipos=("zz", "gancho"), caracteres={"zz": (1, 2)}, sin_hueco=("zz",), icono_tipos=("zz",), transiciones={"zz": "fade"},
          constructores={"zz": post}, transicion_de={"zz": "zz"}, post_constructores=(post,), no_aplica_real=(post,),
          visuales_de={"zz": ("cifra",)}, ajustes={"CIERRE_ANTES_S": 0.0}, reemplazos={"validar_estructura": estructura})
orig = VD.validar_estructura
r1 = VD.registrar_flujo("prueba", **kw)
foto = {k: repr(getattr(VD, k)) for k in antes}
r2 = VD.registrar_flujo("prueba", **kw)
if r1 != {"validar_estructura": orig} or r2 != r1:
    F.append("registrar_flujo no devuelve {nombre: función original}: %%r · %%r" %% (r1, r2))
if {k: repr(getattr(VD, k)) for k in antes} != foto:
    F.append("registrar dos veces el mismo flujo cambió algo")
if VD.TIPOS.count("zz") != 1 or VD.TIPOS.count("gancho") != 1:
    F.append("TIPOS repite un tipo: %%r" %% (VD.TIPOS,))
if VD.POST_CONSTRUCTORES.count(post) != 1 or VD.NO_APLICA_REAL.count(post) != 1 or VD.SIN_HUECO.count("zz") != 1:
    F.append("el segundo registro duplicó una lista")
if VD.validar_estructura is not estructura or VD.CIERRE_ANTES_S != 0.0 or VD.CONSTRUCTORES.get("zz") is not post:
    F.append("el registro no quedó aplicado")
if "prueba" not in VD.FLUJOS_REGISTRADOS:
    F.append("el flujo no quedó en FLUJOS_REGISTRADOS")
VD.registrar_duracion("zz", {"s": 10, "tarjetas": (0, 1), "golpes": (0, 1)})
if VD.DURACIONES.get("zz", {}).get("s") != 10:
    F.append("registrar_duracion no escribió DURACIONES")
print("\n".join(F))
sys.exit(1 if F else 0)
"""


def p_registro():
    r = subprocess.run([sys.executable, "-c", CODIGO_REGISTRO % (SCRIPTS, GLOBALES)], cwd=RAIZ, capture_output=True, text=True)
    if r.returncode == 0:
        return []
    return ["registro · %s" % x for x in ((r.stdout.strip() or r.stderr.strip()[-600:]).splitlines() or ["exit %s" % r.returncode])]


def alias_de_video(arbol):
    """Los nombres con que un módulo ve a video.py (`import video as VD`) y los globales que trae sueltos
    (`from video import TIPOS`)."""
    alias, sueltos = set(), set()
    for n in ast.walk(arbol):
        if isinstance(n, ast.Import):
            alias |= {a.asname or a.name for a in n.names if a.name == "video"}
        elif isinstance(n, ast.ImportFrom) and n.module == "video" and not n.level:
            sueltos |= {a.asname or a.name for a in n.names}
    return alias, sueltos


def global_de_video(n, alias, sueltos):
    """El global de video.py que hay debajo de una expresión (`VD.X`, `VD.X[k]`, `HI.VD.X[k][j]`, o `X` si vino con
    `from video import X`), o None."""
    while isinstance(n, ast.Subscript):
        n = n.value
    if isinstance(n, ast.Attribute):
        v = n.value
        if isinstance(v, ast.Name) and v.id in alias:
            return n.attr
        if isinstance(v, ast.Attribute) and v.attr in ("VD", "video"):   # a través de otro módulo: HI.VD.TIPOS
            return n.attr
    if isinstance(n, ast.Name) and n.id in sueltos:
        return n.id
    return None


def mutaciones(ruta):
    """[(línea, global, operación)] de un archivo: asignaciones, `+=`, `del`, `setattr` y métodos que mutan."""
    arbol = ast.parse(open(ruta, encoding="utf-8").read(), ruta)
    alias, sueltos = alias_de_video(arbol)
    if not alias and not sueltos and "VD." not in open(ruta, encoding="utf-8").read():
        return []
    out = []
    for n in ast.walk(arbol):
        blancos = []
        if isinstance(n, ast.Assign):
            blancos = [(t, "=") for t in n.targets]
        elif isinstance(n, ast.AnnAssign):
            blancos = [(n.target, "=")]
        elif isinstance(n, ast.AugAssign):
            blancos = [(n.target, "+=")]
        elif isinstance(n, ast.Delete):
            blancos = [(t, "del") for t in n.targets]
        elif isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr in METODOS_QUE_MUTAN:
            g = global_de_video(n.func.value, alias, sueltos)
            if g:
                out.append((n.lineno, g, n.func.attr))
        elif isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in ("setattr", "delattr") and n.args:
            a = n.args[0]
            if (isinstance(a, ast.Name) and a.id in alias) or (isinstance(a, ast.Attribute) and a.attr in ("VD", "video")):
                out.append((n.lineno, ast.unparse(n.args[1]) if len(n.args) > 1 else "?", n.func.id))
        for t, op in blancos:
            for x in (t.elts if isinstance(t, (ast.Tuple, ast.List)) else [t]):
                x = x.value if isinstance(x, ast.Starred) else x
                # un nombre suelto reasignado (`TIPOS = VD.TIPOS + …`) es un global del propio módulo, no de video
                if isinstance(x, ast.Name):
                    continue
                g = global_de_video(x, alias, sueltos)
                if g:
                    out.append((n.lineno, g, op))
    return sorted(out)


def p_barrido():
    f, usadas = [], set()
    for ruta in sorted(glob.glob(os.path.join(SCRIPTS, "*.py"))):
        base = os.path.basename(ruta)
        if base == "video.py":
            continue
        for linea, g, op in mutaciones(ruta):
            if (base, g, op) in LISTA_BLANCA:
                usadas.add((base, g, op))
                continue
            f.append("barrido · scripts/%s:%d muta video.%s (%s): va por video.registrar_flujo o video.registrar_duracion "
                     "(o a LISTA_BLANCA de esta prueba, con su porqué)" % (base, linea, g, op))
    for k in sorted(set(LISTA_BLANCA) - usadas):
        f.append("barrido · LISTA_BLANCA trae %s.%s (%s) y ya no existe: quítala" % (k[0], k[1], k[2]))
    # el barrido muerde: una mutación fabricada de cada forma tiene que salir
    tmp = tempfile.mkdtemp(prefix="extensiones_barrido_")
    try:
        ruta = os.path.join(tmp, "mutante.py")
        with open(ruta, "w", encoding="utf-8") as fh:
            fh.write("import video as VD\nimport historia as HI\nfrom video import CARACTERES\n"
                     "VD.TIPOS = ()\nVD.SIN_HUECO += ('x',)\nVD.DURACIONES['x'] = {}\nVD.CONSTRUCTORES.update(x=1)\n"
                     "VD.NO_APLICA_REAL.append(1)\nHI.VD.FAMILIAS = ()\nCARACTERES['x'] = (1, 2)\nsetattr(VD, 'colores', 1)\n"
                     "del VD.TRANSICIONES['x']\nVD.FAMILIAS, VD.VISUALES = (), ()\nTIPOS = VD.TIPOS + ('x',)\nx = VD.CPS\n")
        vistas = {(g, op) for _, g, op in mutaciones(ruta)}
        esperadas = {("TIPOS", "="), ("SIN_HUECO", "+="), ("DURACIONES", "="), ("CONSTRUCTORES", "update"),
                     ("NO_APLICA_REAL", "append"), ("FAMILIAS", "="), ("CARACTERES", "="), ("'colores'", "setattr"),
                     ("TRANSICIONES", "del"), ("VISUALES", "=")}
        if vistas != esperadas:
            f.append("barrido · el propio barrido no muerde: faltan %s · sobran %s" % (sorted(esperadas - vistas), sorted(vistas - esperadas)))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return f


PRUEBAS = {"congelado": p_congelado, "registro": p_registro, "barrido": p_barrido}


def main():
    args = sys.argv[1:]
    if args[:1] == ["--volcar"] and len(args) == 2 and args[1] in CASOS:
        return volcar(args[1])
    if args == ["--congelar"]:
        ahora, f = todos_los_volcados()
        if f:
            print("\n".join("FALLA " + x for x in f))
            return 1
        with open(CONGELADO, "w", encoding="utf-8") as fh:
            json.dump(ahora, fh, ensure_ascii=False, indent=1, sort_keys=True)
            fh.write("\n")
        print("congelado → %s (%d casos)" % (os.path.relpath(CONGELADO, RAIZ), len(ahora)))
        return 0
    if any(x not in PRUEBAS for x in args):
        print(__doc__)
        return 2
    fallas = []
    for nombre in (args or list(PRUEBAS)):
        f = PRUEBAS[nombre]()
        print("%-6s %s" % ("FALLA" if f else "ok", nombre))
        fallas += f
    for x in fallas:
        print("FALLA " + x)
    print("extensiones_video: %d falla(s)" % len(fallas))
    return 1 if fallas else 0


if __name__ == "__main__":
    sys.exit(main())
