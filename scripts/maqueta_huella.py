#!/usr/bin/env python3
"""m593 · La huella de los módulos de una maqueta 3D: con qué `motor.js` y con qué módulos se aprobó (y se entregó) un video.

`motor.js` y los módulos del vocabulario (video/maqueta/<clase>/<tipo>.js + su ficha .json + scripts/maqueta_tipos/<tipo>.py)
son de TODOS los videos: un brief con `modificar: true` o un cambio del núcleo cambia cómo se vería un video ya aprobado si
se vuelve a grabar, sin aviso (m548, m552, m553). Esta huella lo deja dicho:

  - `<TRABAJO>/modulos.json`: lo guarda `video3d.py guion --check` cuando pasa ANTES de la voz (el último es el de
    `listo_para_voz`); con la voz ya grabada solo SUMA los tipos nuevos (un retoque que trajo una pieza), nunca pisa los que
    ya tenía. `guardar` la rehace a mano (cuando el usuario acepta el cambio).
  - `<entrega>/modulos.json`: lo escribe `video3d.py entregar` con lo que había al entregar.
  - `producir` (/video-3d) y `video3d.py render` AVISAN (no fallan) si algo cambió desde entonces, con la lista. Sin
    registro (los entregados de antes del 2026-12-01) no avisan.

Qué entra: `motor.js` y `capa.js` (el núcleo y la capa 2D), y por cada tipo que la maqueta nombra (el mundo de cada escala,
las piezas, los eventos, las anotaciones, los objetos que una pieza pide y lo que cada ficha `usa`) sus archivos. Son los de
`maqueta3d.modulos_de` sobre la maqueta resuelta (lo que se copia al proyecto) más los que nombra el maqueta.json.
No entran los ayudantes compartidos de Python (`scripts/maqueta_tipos/_*.py`), los estilos ni los sets.

Uso:
  maqueta_huella.py ver <TRABAJO|entrega|maqueta.json>       la huella de hoy (no escribe)
  maqueta_huella.py check <TRABAJO|entrega>                  compara con su modulos.json (exit 0 siempre; AVISO por cambio)
  maqueta_huella.py guardar <TRABAJO> [--momento M]          escribe <TRABAJO>/modulos.json con la huella de hoy
Exit: 0 ok · 2 uso incorrecto.
"""
import argparse
import datetime
import hashlib
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import maqueta3d as M3  # noqa: E402  (solo se lee: este script no lo edita)

ARCHIVO = "modulos.json"
NUCLEO = ("motor.js", "capa.js")
VERSION = 2
# m821 (2026-12-10) · lo COMÚN que también cambia cómo se ve o cómo suena un video y que la huella no miraba: los estilos, la
# hoja de la capa, la plantilla, los ayudantes compartidos de las reglas (scripts/maqueta_tipos/_*.py), la mezcla, el sonido
# del mundo, el catálogo de efectos y los archivos de cada set que la maqueta nombra. Va en `comunes` (versión 2); un
# registro anterior no lo trae y por eso no avisa de ello (no hay con qué comparar).
COMUNES = ("design/sets3d/estilos.json", "video/maqueta/capa.css", "video/maqueta/plantilla.html", "video/maqueta/placa.js",
           "scripts/mezcla.py", "scripts/sonido3d.py", "design/sfx/catalogo.json")


def sets_de(m):
    """Los sets de geodatos que nombra la maqueta (el del mundo único o el de cada mundo)."""
    mundos = list((m.get("mundos") or {}).values()) if isinstance(m.get("mundos"), dict) else []
    if isinstance(m.get("mundo"), dict):
        mundos.append(m["mundo"])
    return sorted({str(x["set"]) for x in mundos if isinstance(x, dict) and isinstance(x.get("set"), str)})


def comunes_de(m):
    """Las rutas (relativas a la raíz) de lo común de una maqueta: COMUNES, los ayudantes _*.py y los archivos de sus sets."""
    rutas = list(COMUNES)
    tipos = os.path.join(RAIZ, "scripts", "maqueta_tipos")
    if os.path.isdir(tipos):
        rutas += ["scripts/maqueta_tipos/" + f for f in sorted(os.listdir(tipos)) if f.startswith("_") and f.endswith(".py")]
    for s in sets_de(m):
        d = os.path.join(RAIZ, "design", "sets3d", s)
        if os.path.isdir(d):
            rutas += ["design/sets3d/%s/%s" % (s, f) for f in sorted(os.listdir(d)) if os.path.isfile(os.path.join(d, f))]
    return rutas


def sha1(ruta):
    """sha1 del archivo, o None si no existe."""
    try:
        with open(ruta, "rb") as fh:
            return hashlib.sha1(fh.read()).hexdigest()
    except OSError:
        return None


def rel(p):
    return os.path.relpath(p, RAIZ)


def tipos_de(m, V=None):
    """Los tipos del catálogo que nombra un maqueta.json (sin resolver; con o sin tramos) y lo que sus fichas `usa`n."""
    V = V if V is not None else M3.vocabulario()
    objetos = {t for t, f in V.items() if f.get("clase") == "objeto"}
    vistos = set()

    def nombrar(t):
        if isinstance(t, str) and t in V:
            vistos.add(t)

    def objetos_en(o):   # lo que una pieza pide dibujar: «objeto»: "carro", «tipos»: {"carro": 0.8}, listas de objetos
        if isinstance(o, dict):
            for k, v in o.items():
                if k in objetos:
                    vistos.add(k)
                objetos_en(v)
        elif isinstance(o, list):
            for v in o:
                objetos_en(v)
        elif isinstance(o, str) and o in objetos:
            vistos.add(o)

    mundos = [m["mundo"]] if isinstance(m.get("mundo"), dict) else []
    mundos += [w for w in (m.get("mundos") or {}).values() if isinstance(w, dict)]
    for w in mundos:
        nombrar(w.get("escala"))
        for p in w.get("piezas") or []:
            if isinstance(p, dict):
                nombrar(p.get("tipo"))
                objetos_en(p)
    for bloque in [m] + [t for t in (m.get("tramos") or []) if isinstance(t, dict)]:
        for clave in ("eventos", "anotaciones"):
            for e in bloque.get(clave) or []:
                if isinstance(e, dict):
                    nombrar(e.get("tipo"))
                    objetos_en(e)
    return sorted(cerrar_usa(vistos, V))


def cerrar_usa(vistos, V):
    """Suma lo que cada ficha `usa` (un objeto que la pieza dibuja) y lo que eso usa. Una ficha con `usa_objetos`
    (`actor`, `flujo`: su `usa` es TODO el catálogo de objetos) no se expande: entra solo el objeto que la pieza pide."""
    vistos, pend = set(vistos), list(vistos)
    while pend:
        f = V[pend.pop()]
        for u in ([] if f.get("usa_objetos") else f.get("usa") or []):
            if u in V and u not in vistos:
                vistos.add(u)
                pend.append(u)
    return vistos


def tipos_resueltos(m, V=None):
    """Los tipos que de verdad entran al proyecto: `maqueta3d.modulos_de` sobre la maqueta resuelta (cada tramo aparte),
    que suma lo que el resolver pone solo (el `ambiente` de un esquema, el mundo `pais` por defecto, los eventos que una
    pieza genera), unidos a los que nombra el maqueta.json. Si no resuelve (le falta un archivo de su sesión), solo los
    nombrados."""
    V = V if V is not None else M3.vocabulario()
    out = set(tipos_de(m, V))
    try:
        if m.get("tramos"):
            import maqueta_tramos as TR
            subs = [s for _, s in TR.partir(m)]
        else:
            subs = [m]
        for s in subs:   # lo mismo que recorre maqueta3d.modulos_de (sin la expansión de `usa_objetos`)
            R = M3.resolver(s, "9:16", [])
            pend = [R["mundo"]["escala"]] + [p["tipo"] for p in R["piezas"]] + [e["tipo"] for e in R["eventos"]]
            pend += [o["tipo"] for o in R.get("anotaciones") or []] + [u for p in R["piezas"] for u in p.get("usa") or []]
            out |= {t for t in pend if t in V}
    except Exception:   # noqa: BLE001 — la huella no puede tumbar a quien la pide: con lo nombrado alcanza para avisar
        pass
    return sorted(cerrar_usa(out, V))


def archivos_de(tipo, V=None):
    """Los archivos de un tipo: el módulo .js, su ficha .json, los kits que pide y, si existen, sus reglas .py (rutas desde la raíz)."""
    V = V if V is not None else M3.vocabulario()
    f = V.get(tipo) or {}
    out = []
    if f.get("modulo"):
        js = os.path.join(M3.MOTOR, f["modulo"])
        out += [js, js[:-3] + ".json"]
    out += [os.path.join(M3.KITS_DIR, k + ".js") for k in f.get("kits") or []]   # los kits que pide (video/maqueta/kits/)
    py = os.path.join(AQUI, "maqueta_tipos", tipo + ".py")
    if f.get("reglas") or os.path.isfile(py):
        out.append(os.path.join(RAIZ, f["reglas"]) if f.get("reglas") else py)
    return out


def huella(m, momento=None, V=None):
    """La huella de hoy de una maqueta → {version, fecha, momento, nucleo: {ruta: sha1}, tipos: {tipo: {ruta: sha1}}}."""
    V = V if V is not None else M3.vocabulario()
    return {"version": VERSION, "fecha": datetime.datetime.now().isoformat(timespec="seconds"), "momento": momento,
            "nucleo": {rel(os.path.join(M3.MOTOR, f)): sha1(os.path.join(M3.MOTOR, f)) for f in NUCLEO},
            "tipos": {t: {rel(a): sha1(a) for a in archivos_de(t, V)} for t in tipos_resueltos(m, V)},
            "comunes": {r: sha1(os.path.join(RAIZ, r)) for r in comunes_de(m)}}


def cambios(registro, V=None):
    """Lo que cambió desde el registro → [«ruta (tipo): cambió | ya no existe»]. Solo mira lo que el registro guardó."""
    out = []
    for ruta, h in sorted((registro.get("nucleo") or {}).items()):
        ahora = sha1(os.path.join(RAIZ, ruta))
        if ahora != h:
            out.append("%s (núcleo): %s" % (ruta, "ya no existe" if ahora is None else "cambió"))
    for ruta, h in sorted((registro.get("comunes") or {}).items()):   # m821
        ahora = sha1(os.path.join(RAIZ, ruta))
        if ahora != h:
            out.append("%s (común): %s" % (ruta, "ya no existe" if ahora is None else ("apareció" if h is None else "cambió")))
    for t, arch in sorted((registro.get("tipos") or {}).items()):
        for ruta, h in sorted(arch.items()):
            ahora = sha1(os.path.join(RAIZ, ruta))
            if ahora != h:
                out.append("%s (%s): %s" % (ruta, t, "ya no existe" if ahora is None else ("apareció" if h is None else "cambió")))
    return out


def leer(ruta):
    try:
        with open(ruta, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return None


def escribir(ruta, d):
    with open(ruta, "w", encoding="utf-8") as fh:
        json.dump(d, fh, ensure_ascii=False, indent=1)
        fh.write("\n")


def registro_de(carpeta):
    """El modulos.json de un TRABAJO o de una entrega; si el TRABAJO no tiene, el de su entrega (video3d.json → ruta)."""
    st = leer(os.path.join(carpeta, "video3d.json")) or {}
    de_entrega = leer(os.path.join(RAIZ, st["ruta"], ARCHIVO)) if st.get("ruta") else None
    if st.get("estado") == "listo" and de_entrega is not None:   # m821: de un TRABAJO entregado manda la huella de la entrega
        return de_entrega
    r = leer(os.path.join(carpeta, ARCHIVO))
    return r if r is not None else de_entrega


def guardar(trabajo, momento, solo_nuevos=False):
    """Escribe <trabajo>/modulos.json con la huella de hoy. `solo_nuevos`: si ya hay uno, solo SUMA los tipos que no
    tenía (nunca pisa lo guardado: con la voz ya grabada, un cambio de un módulo tiene que seguir avisando). → la huella."""
    m = leer(os.path.join(trabajo, "maqueta.json"))
    if m is None:
        return None
    nueva = huella(m, momento)
    previa = leer(os.path.join(trabajo, ARCHIVO)) if solo_nuevos else None
    if previa and previa.get("tipos") is not None:
        suma = {t: a for t, a in nueva["tipos"].items() if t not in previa["tipos"]}
        if not suma:
            return previa
        nueva = dict(previa, tipos=dict(previa["tipos"], **suma),
                     sumados=sorted(set(previa.get("sumados") or []) | set(suma)))
    escribir(os.path.join(trabajo, ARCHIVO), nueva)
    return nueva


def avisos(carpeta):
    """Las líneas de AVISO de una carpeta (TRABAJO o entrega): [] si no hay registro o si nada cambió."""
    r = registro_de(carpeta)
    if not r:
        return []
    cs = cambios(r)
    if not cs:
        return []
    return ["AVISO m593 · %d archivo(s) del motor o de los módulos que usa esta maqueta cambiaron desde que se guardó su huella "
            "(%s, %s): %s. Un render nuevo puede no verse como el aprobado: mira el cuadro antes de entregar "
            "(maqueta3d.py cuadro <maqueta.json> --t …) y, si el cambio vale, `python3 scripts/maqueta_huella.py guardar %s`."
            % (len(cs), r.get("momento") or "?", (r.get("fecha") or "?")[:16], "; ".join(cs), rel(os.path.abspath(carpeta)))]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")
    s = sub.add_parser("ver", help="la huella de hoy (no escribe)")
    s.add_argument("ruta")
    s = sub.add_parser("check", help="compara con su modulos.json: AVISO por cambio, exit 0")
    s.add_argument("ruta")
    s = sub.add_parser("guardar", help="escribe <TRABAJO>/modulos.json con la huella de hoy")
    s.add_argument("ruta")
    s.add_argument("--momento", default="a_mano")
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    ruta = os.path.abspath(a.ruta)
    if a.cmd == "ver":
        m = leer(ruta if ruta.endswith(".json") else os.path.join(ruta, "maqueta.json"))
        if m is None:
            print("ERROR no hay maqueta.json en %s" % rel(ruta), file=sys.stderr)
            return 2
        print(json.dumps(huella(m), ensure_ascii=False, indent=1))
        return 0
    if not os.path.isdir(ruta):
        print("ERROR %s no es una carpeta (TRABAJO o entrega)" % rel(ruta), file=sys.stderr)
        return 2
    if a.cmd == "guardar":
        h = guardar(ruta, a.momento)
        if h is None:
            print("ERROR no hay maqueta.json en %s" % rel(ruta), file=sys.stderr)
            return 2
        print("huella guardada: %s (%d tipos + núcleo)" % (rel(os.path.join(ruta, ARCHIVO)), len(h["tipos"])))
        return 0
    if not registro_de(ruta):
        print("sin huella (modulos.json): nada que comparar")
        return 0
    lineas = avisos(ruta)
    for x in lineas:
        print(x)
    if not lineas:
        print("huella igual: el motor y los módulos de esta maqueta no cambiaron")
    return 0


if __name__ == "__main__":
    sys.exit(main())
