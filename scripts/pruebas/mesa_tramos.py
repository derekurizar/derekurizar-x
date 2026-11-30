#!/usr/bin/env python3
"""El render por tramos de la mesa vertical (scripts/mesa_tramos.py; m216, parte A), SIN render de HyperFrames y sin tocar
ningún TRABAJO: arma el proyecto del fixture congelado (sesiones/_fixture_mesa_congelada/vertical) en un temporal.
Exit 0 ok · 1 falla (con el detalle).

  cubren       los tramos cubren [0, N) cuadros sin huecos ni solapes, ninguno queda bajo TRAMO_MIN_S, `mb` va con el
               cierre y `cortes` da lo mismo desde el E del proyecto que desde una lista de mesas {id, ini, fin}
  visibilidad  cada clip (los de la raíz y los de dentro de cada mesa) se ve en los MISMOS cuadros en su ventana que en el
               entero (se vuelven a leer data-start/data-duration de la ventana ya escrita); la ventana dura b−a cuadros,
               no trae audio, registra `main` una vez y ningún tween apunta a un destino que ya no está
  huella       dos `armar` seguidos dan las mismas huellas; mutar UN golpe cambia SOLO la huella del tramo de su mesa
  unir         tres videos de prueba (`ffmpeg -f lavfi`) unidos sin recodificar suman sus cuadros; un total que no cuadra falla
  cache        `render_proyecto` con un render de mentira: en frío renderiza todos los tramos, sin cambios 0, y tras mutar
               un golpe solo el suyo; el video unido tiene los N cuadros y la caché guarda el manifiesto actual y el anterior
  proxy        con GSAP en node (objetos planos en vez del DOM): el `tl` de la raíz detrás del proxy de cada ventana da los
               mismos valores que el entero en los mismos cuadros, también tras ir al final y volver; y con `fromTo` en el
               proxy (el fallo que dejaba llena la barra de los actos que no han llegado) el arnés lo nota; dos tweens del
               mismo destino que se pisan: el roce de redondeo se recorta y cualquier otro hace sucia la ventana
  bandera      sin `--por-tramos` ni MESA_TRAMOS, `video_hf.py render` llama a `MS.render_hf` con los argumentos de siempre
               y no entra a mesa_tramos; con la bandera (o MESA_TRAMOS=1) despacha a `mesa_tramos.render_proyecto`;
               MESA_RENDER=0 (el doble) no entra nunca a la caché; y un proyecto que no se sabe partir cae al render entero

Uso: python3 scripts/pruebas/mesa_tramos.py [cubren|visibilidad|huella|proxy|unir|cache|bandera …]
"""
import argparse
import contextlib
import io
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
FIX = os.path.join(RAIZ, "sesiones", "_fixture_mesa_congelada", "vertical")

import mesa_tramos as MT   # noqa: E402
import video_hf as VH   # noqa: E402

FALLAS = []
_TMP = []


def ok(cond, que):
    if not cond:
        FALLAS.append(que)
        print("  FALLA " + que)
    return bool(cond)


def trabajo():
    """Una copia del fixture en un temporal, con su proyecto 9:16 armado → (T, P)."""
    d = tempfile.mkdtemp(prefix="mesa_tramos_")
    _TMP.append(d)
    T = os.path.join(d, "t")
    shutil.copytree(FIX, T)
    armar(T)
    return T, os.path.join(T, "hf", "9x16")


def armar(T):
    with contextlib.redirect_stdout(io.StringIO()):
        rc = VH.armar(T, "9:16")
    if rc:
        raise SystemExit("no se pudo armar el proyecto del fixture")


def video_de_prueba(ruta, cuadros, lado=64):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=%dx%d:rate=%d" % (lado, lado, MT.FPS), "-frames:v", str(cuadros),
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", ruta], check=True)


def prueba_cubren():
    T, P = trabajo()
    E = MT.analizar_proyecto(P)
    for minimo in (None, 0.0, 1e9):
        tr = MT.tramos_de(E, minimo)
        nombre = "TRAMO_MIN_S" if minimo is None else "mínimo %g" % minimo
        ok(tr[0]["a"] == 0 and tr[-1]["b"] == E["N"], "%s: los tramos no van de 0 a N=%d" % (nombre, E["N"]))
        ok(all(tr[k]["b"] == tr[k + 1]["a"] for k in range(len(tr) - 1)), "%s: hay un hueco o un solape entre tramos" % nombre)
        ok(all(t["b"] > t["a"] and t["mesas"] for t in tr), "%s: hay un tramo vacío" % nombre)
        ok("mb" not in [t["mesas"][0] for t in tr[1:]], "%s: el bucle `mb` abre un tramo (va con el cierre)" % nombre)
        ok([m for t in tr for m in t["mesas"]] == [h["id"] for h in E["hosts"]], "%s: las mesas de los tramos no son las del proyecto, en orden" % nombre)
        if minimo is None:
            ok(len(tr) > 1, "con TRAMO_MIN_S el fixture queda en un solo tramo: la prueba no mide nada")
            ok(len(tr) == 1 or all((t["b"] - t["a"]) / MT.FPS >= MT.TRAMO_MIN_S for t in tr), "queda un tramo de menos de TRAMO_MIN_S")
        if minimo == 1e9:
            ok(len(tr) == 1, "con un mínimo enorme tendría que quedar un solo tramo")
    desde_e = [(c["a"], c["b"], c["mesas"]) for c in MT.cortes(E)]
    lista = [{"id": h["id"], "ini": h["ini"], "fin": h["ini"] + h["dur"]} for h in E["hosts"]]
    ok([(c["a"], c["b"], c["mesas"]) for c in MT.cortes(lista, total=E["D"])] == desde_e, "`cortes` no da lo mismo desde una lista de mesas que desde el proyecto")


def prueba_visibilidad():
    T, P = trabajo()
    E = MT.analizar_proyecto(P)
    for minimo in (None, 0.0):
        vistos = {}
        tr = MT.tramos_de(E, minimo)
        for t in tr:
            a, b, n = t["a"], t["b"], t["b"] - t["a"]
            V = MT.clips_de_ventana(t["texto"], {m: E["mesas_html"][m] for m in t["mesas"]})
            m = MT.RE_RAIZ.match(next(x for x in t["texto"].split("\n") if MT.RE_RAIZ.match(x)))
            d = float(m.group(2))
            ok(int(math.floor(d * MT.FPS + 0.5)) == n and int(math.ceil(d * MT.FPS - 1e-9)) == n, "la ventana [%d, %d) no dura %d cuadros (data-duration %s)" % (a, b, n, m.group(2)))
            ok("<audio" not in t["texto"], "la ventana [%d, %d) trae el audio guía" % (a, b))
            ok(t["texto"].count('window.__timelines["main"] =') == 1 and 'window.__timelines["main"] = tlTramo;' in t["texto"], "la ventana [%d, %d) no registra `main` una sola vez con el proxy" % (a, b))
            ids = set(re.findall(r'\sid="([^"]+)"', t["texto"]))
            ok(all(x in ids for x in re.findall(r'^\s*tl\.\w+\("#([A-Za-z0-9_-]+)"', t["texto"], re.M)), "la ventana [%d, %d) conserva un tween sin destino" % (a, b))
            for c in E["clips"]:
                quiero = MT._corta((c["u"], c["v"]), a, b)
                if c["audio"]:
                    continue
                if quiero == (0, 0):
                    ok(c["id"] not in V, "el clip %s no se ve en [%d, %d) y sigue en su ventana" % (c["id"], a, b))
                    continue
                if ok(V.get(c["id"]) == quiero, "el clip %s se ve en %s en la ventana [%d, %d) y en el entero en %s" % (c["id"], V.get(c["id"]), a, b, quiero)):
                    vistos[c["id"]] = vistos.get(c["id"], 0) + quiero[1] - quiero[0]
                for k, x in enumerate(c.get("dentro") or []):
                    ok(V.get("%s/%d" % (c["id"], k)) == x["uv"], "el clip %d de dentro de %s se ve en %s en su ventana y en el entero en %s" % (k, c["id"], V.get("%s/%d" % (c["id"], k)), x["uv"]))
        for c in E["clips"]:
            if not c["audio"]:
                ok(vistos.get(c["id"], 0) == c["v"] - c["u"], "el clip %s se ve %d cuadros en el entero y %d sumando los tramos" % (c["id"], c["v"] - c["u"], vistos.get(c["id"], 0)))
    ok(sum(len(c.get("dentro") or []) for c in E["clips"]) > 10, "el fixture casi no tiene clips dentro de las mesas: la prueba no mide nada")
    # la regla del runtime: un tiempo de 4 decimales cae en el filo del ajuste a cuadro; la decisión es la misma operación en doble precisión
    ok(MT.cuadros_de(0.0, 3.8667, 9999) == (0, 116), "cuadros_de(0, 3.8667) = %s (3.8667 × 30 = 116.00099…: se ajusta al cuadro 116)" % (MT.cuadros_de(0.0, 3.8667, 9999),))
    ok(MT.cuadros_de(114.2667, 120.0, 9999) == (3429, 3600), "cuadros_de(114.2667, 120) = %s (114.2667 × 30 = 3428.0010000000002: no se ajusta, entra en el 3429)" % (MT.cuadros_de(114.2667, 120.0, 9999),))
    ok(MT.cuadros_de(21.0, 30.3, 9999) == (630, 909), "cuadros_de(21, 30.3) = %s" % (MT.cuadros_de(21.0, 30.3, 9999),))


def huellas(P):
    return [(t["a"], t["b"], t["huella"], t["mesas"]) for t in MT.plan(P, "looks")[1]]


def prueba_huella():
    T, P = trabajo()
    h1 = huellas(P)
    antes = {m: MT.texto_de(os.path.join(P, "compositions", m + ".html")) for t in h1 for m in t[3]}
    armar(T)
    ok(huellas(P) == h1, "dos `armar` seguidos no dan las mismas huellas")
    ok(len({h[2] for h in h1}) == len(h1) > 1, "hay tramos con la misma huella (o uno solo)")
    ok([h[2] for h in huellas(P)] != [t["huella"] for t in MT.plan(P, "draft")[1]], "la calidad no entra en la huella")
    k, que = MT.mutar_plano(T)
    if not ok(k is not None, "no se pudo mutar el plano del fixture: %s" % que):
        return
    armar(T)
    h2 = huellas(P)
    ok([(a, b) for a, b, _, _ in h2] == [(a, b) for a, b, _, _ in h1], "mutar un texto movió los cortes")
    cambian = [i for i in range(len(h1)) if h1[i][2] != h2[i][2]]
    mesas = [m for m in antes if MT.texto_de(os.path.join(P, "compositions", m + ".html")) != antes[m]]
    ok(len(mesas) == 1, "la mutación (%s) cambió el HTML de %d mesas y se esperaba una: %s" % (que, len(mesas), mesas))
    ok(len(cambian) == 1 and set(mesas) <= set(h2[cambian[0]][3]) if cambian else False,
       "la mutación (%s) cambió las huellas de los tramos %s y se esperaba solo la del tramo de %s" % (que, [i + 1 for i in cambian], mesas))


def prueba_unir():
    d = tempfile.mkdtemp(prefix="mesa_tramos_")
    _TMP.append(d)
    partes = []
    for k, n in enumerate((15, 31, 9)):
        partes.append(os.path.join(d, "p%d.mp4" % k))
        video_de_prueba(partes[-1], n)
    out = os.path.join(d, "unido.mp4")
    bien, msg = MT.unir(partes, out, 55)
    ok(bien, "unir tres videos de 15 + 31 + 9 cuadros falló: %s" % msg)
    ok(MT.cuadros(out) == 55, "el video unido tiene %d cuadros y son 55" % MT.cuadros(out))
    bien, msg = MT.unir(partes, out, 56)
    ok(not bien and "56" in msg, "unir no falla cuando el total de cuadros no cuadra")


class Mentira:
    """`MS.render_hf` de mentira: cuenta las llamadas y deja en -o un video con los cuadros que pide la raíz del proyecto."""

    def __init__(self):
        self.llamadas = []

    def __call__(self, P, args, limite, registro):
        self.llamadas.append((P, list(args), limite, registro))
        m = next(MT.RE_RAIZ.match(x) for x in MT.texto_de(os.path.join(P, "index.html")).split("\n") if MT.RE_RAIZ.match(x))
        open(registro, "w").write("render de mentira\n")
        video_de_prueba(os.path.join(P, args[args.index("-o") + 1]), int(math.floor(float(m.group(2)) * MT.FPS + 0.5)))
        return 0, False


@contextlib.contextmanager
def parche(obj, nombre, valor):
    viejo = getattr(obj, nombre)
    setattr(obj, nombre, valor)
    try:
        yield valor
    finally:
        setattr(obj, nombre, viejo)


@contextlib.contextmanager
def entorno(**kv):
    viejo = {k: os.environ.get(k) for k in kv}
    for k, v in kv.items():
        if v is None:
            os.environ.pop(k, None)
        else:
            os.environ[k] = v
    try:
        yield
    finally:
        for k, v in viejo.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v


def callado(fn, *a, **kw):
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        return fn(*a, **kw)


def prueba_cache():
    T, P = trabajo()
    E = MT.analizar_proyecto(P)
    n_tramos = len(MT.tramos_de(E))
    falso = Mentira()
    with parche(MT.MS, "render_hf", falso), entorno(MESA_TRAMOS_GUARDAR=None):
        ok(callado(MT.render_proyecto, P, "looks") == 0, "render_proyecto en frío no salió en 0")
        ok(len(falso.llamadas) == n_tramos, "en frío se renderizaron %d tramos y son %d" % (len(falso.llamadas), n_tramos))
        ok(all(a == ["--quality", "looks", "--workers", "1", "-o", "render/tramo.mp4"] for _, a, _, _ in falso.llamadas), "un tramo no se renderiza con un proceso y la calidad pedida")
        ok(MT.cuadros(os.path.join(P, "render", "video.mp4")) == E["N"], "el video unido no tiene los %d cuadros del plano" % E["N"])
        ok(not os.path.exists(os.path.join(P, "tramos")), "quedó el proyecto derivado de un tramo en hf/9x16/tramos/")
        man = MT.leer(os.path.join(P, "render", "tramos.json"))
        ok(man["actual"]["renderizados"] == n_tramos and man["anterior"] is None, "el manifiesto en frío no dice %d renderizados sin anterior" % n_tramos)
        ok(callado(MT.render_proyecto, P, "looks") == 0 and len(falso.llamadas) == n_tramos, "sin cambios se volvió a renderizar algo")
        ok(MT.leer(os.path.join(P, "render", "tramos.json"))["actual"]["renderizados"] == 0, "sin cambios el manifiesto no dice 0 renderizados")
        k, que = MT.mutar_plano(T)
        armar(T)
        ok(callado(MT.render_proyecto, P, "looks") == 0 and len(falso.llamadas) == n_tramos + 1, "tras mutar un golpe se renderizaron %d tramos y era 1" % (len(falso.llamadas) - n_tramos))
        man2 = MT.leer(os.path.join(P, "render", "tramos.json"))
        ok(man2["anterior"] and [t["huella"] for t in man2["anterior"]["tramos"]] == [t["huella"] for t in man["actual"]["tramos"]], "el manifiesto no guarda el anterior")
        en_cache = sorted(f for f in os.listdir(os.path.join(P, "render", "tramos")) if f.endswith(".mp4"))
        ok(len(en_cache) == n_tramos + 1, "la caché guarda %d videos y son %d (los del manifiesto actual y el anterior)" % (len(en_cache), n_tramos + 1))
        shutil.copy(os.path.join(T, "plano.antes_piloto.json"), os.path.join(T, "plano.json"))   # volver atrás: todo está en la caché
        armar(T)
        ok(callado(MT.render_proyecto, P, "looks") == 0 and len(falso.llamadas) == n_tramos + 1, "volver al plano anterior renderizó algo (tenía que salir de la caché)")
        ok(MT.cuadros(os.path.join(P, "render", "video.mp4")) == E["N"], "tras volver atrás el video unido no tiene los %d cuadros" % E["N"])


def prueba_bandera():
    T, P = trabajo()
    D = VH.total_de(T, "9:16")
    out = os.path.join(P, "render", "video.mp4")

    def a(**kw):
        return argparse.Namespace(trabajo=T, formato="9:16", calidad="looks", **kw)

    def por_tramos(P_, calidad):
        visto.append((P_, calidad))
        video_de_prueba(out, int(round(D * MT.FPS)))
        return 0

    def prohibido(*x, **kw):
        raise AssertionError("no tenía que llamarse")

    class Entero(Mentira):
        def __call__(self, P_, args, limite, registro):
            self.llamadas.append((P_, list(args), limite, registro))
            video_de_prueba(os.path.join(P_, args[args.index("-o") + 1]), int(round(D * MT.FPS)))
            return 0, False

    falso = Entero()
    with parche(VH.MS, "render_hf", falso), parche(MT, "render_proyecto", prohibido), entorno(MESA_TRAMOS=None, MESA_RENDER=None):
        ok(callado(VH.cmd_render, a()) == 0, "el render de siempre no salió en 0")
        ok(len(falso.llamadas) == 1 and falso.llamadas[0][:2] == (P, ["--quality", "looks", "--workers", "1", "-o", "render/video.mp4"]),
           "sin bandera, MS.render_hf no recibe los argumentos de siempre: %s" % (falso.llamadas,))
        ok(falso.llamadas and falso.llamadas[0][2] == VH.MS.limite_render(D) and falso.llamadas[0][3] == os.path.join(P, "render", "render.log"),
           "sin bandera, el límite o el registro del render cambiaron")
        ok(callado(VH.cmd_render, a(por_tramos=False)) == 0 and len(falso.llamadas) == 2, "con --por-tramos apagado no se usa el render de siempre")
        ok(not os.path.exists(os.path.join(P, "render", "tramos")) and not os.path.exists(os.path.join(P, "render", "tramos.json")), "el render de siempre tocó la caché de tramos")
    visto = []
    with parche(VH.MS, "render_hf", prohibido), parche(MT, "render_proyecto", por_tramos), entorno(MESA_TRAMOS=None, MESA_RENDER=None):
        ok(callado(VH.cmd_render, a(por_tramos=True)) == 0 and visto == [(P, "looks")], "--por-tramos no despacha a mesa_tramos.render_proyecto")
    with parche(VH.MS, "render_hf", prohibido), parche(MT, "render_proyecto", por_tramos), entorno(MESA_TRAMOS="1", MESA_RENDER=None):
        ok(callado(VH.cmd_render, a()) == 0 and len(visto) == 2, "MESA_TRAMOS=1 no despacha a mesa_tramos.render_proyecto")
    with parche(VH.MS, "render_hf", prohibido), parche(MT, "render_proyecto", prohibido), entorno(MESA_TRAMOS="1", MESA_RENDER="0"):
        ok(callado(VH.cmd_render, a(por_tramos=True)) == 0, "MESA_RENDER=0 con --por-tramos no deja su doble")
        ok(os.path.exists(VH.sello_doble(T, "9x16")) and not os.path.exists(os.path.join(P, "render", "tramos")), "MESA_RENDER=0 entró a la caché de tramos o no dejó el sello del doble")
    falso = Entero()   # un proyecto que no se sabe partir: con la bandera, cae al render de siempre (entero)
    with parche(VH.MS, "render_hf", falso), parche(MT, "render_proyecto", lambda P_, c: MT.NO_SE_PARTE), entorno(MESA_TRAMOS=None, MESA_RENDER=None):
        ok(callado(VH.cmd_render, a(por_tramos=True)) == 0 and len(falso.llamadas) == 1 and falso.llamadas[0][1][-1] == "render/video.mp4",
           "un proyecto que no se puede partir no cae al render de siempre")
    idx = os.path.join(P, "index.html")
    texto = MT.texto_de(idx)
    with open(idx, "w", encoding="utf-8") as fh:
        fh.write(texto.replace(MT.TL_ABRE, MT.TL_ABRE + "\n      tl.addLabel(\"x\", 1);"))
    with parche(MT.MS, "render_hf", prohibido):
        ok(callado(MT.render_proyecto, P, "looks") == MT.NO_SE_PARTE, "un timeline de la raíz con una línea desconocida no devuelve NO_SE_PARTE")
    with open(idx, "w", encoding="utf-8") as fh:
        fh.write(texto)
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video_hf.py"), "render", "--help"], capture_output=True, text=True)
    ok("--por-tramos" in r.stdout, "`video_hf.py render --help` no enseña --por-tramos")


JS_PROXY = r"""
const g = require(process.argv[2]);
const gsap = g.gsap || g.default || g;
const FPS = %(fps)d;
const BASE = () => ({ opacity: 1, scaleX: 1, scale: 1, x: 0, y: 0, rotation: 0, width: 100, height: 100, backgroundColor: "rgba(0,0,0,0)",
  color: "rgba(255,255,255,1)", filter: "grayscale(1) contrast(1.2) brightness(0.84)", boxShadow: "0 0 0 0px #F6F2E8" });
function mundo(armar) {
  const O = {}, window = { __timelines: {} };
  armar((sel) => O[sel] || (O[sel] = BASE()), window);
  return [O, window.__timelines.main];
}
const numeros = (v) => typeof v === "number" ? [v] : (String(v).match(/-?\d+(\.\d+)?/g) || []).map(parseFloat);
const letras = (v) => typeof v === "number" ? "" : String(v).replace(/-?\d+(\.\d+)?/g, "#");
// iguales salvo el redondeo del reloj del proxy (GSAP pasa el tiempo con 6 decimales: 5e-7 s)
const iguales = (x, y) => { const a = numeros(x), b = numeros(y); return y !== undefined && letras(x) === letras(y) && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 0.01); };
const [OE, tlE] = mundo((el, window) => { const tl = gsap.timeline({ paused: true });
%(entero)s
  window.__timelines["main"] = tl; });
const TRAMOS = [
%(tramos)s
];
let malas = 0, vistos = 0;
for (const T of TRAMOS) {
  const [O, main] = mundo(T.armar);
  const n = T.b - T.a, cuadros = new Set([0, 1, 2, n - 2, n - 1]);
  for (let k = 0; k < n; k += 11) cuadros.add(k);
  const orden = [...cuadros].filter((k) => k >= 0 && k < n).sort((x, y) => x - y);
  // como el runtime: al final, de vuelta al principio y un cuadro suelto, antes de ir en orden
  for (const k of [n - 1, 0, Math.floor(n / 2), 0].concat(orden)) {
    main.totalTime(k / FPS, true);
    tlE.totalTime((T.a + k) / FPS, true);
    for (const id of Object.keys(O)) for (const p of Object.keys(O[id])) {
      vistos++;
      if (!iguales(O[id][p], (OE[id] || {})[p])) {
        if (malas++ < 6) console.log("DIF tramo [" + T.a + ", " + T.b + ") cuadro " + (T.a + k) + " " + id + "." + p + ": " + O[id][p] + " (por tramos) y " + (OE[id] || {})[p] + " (entero)");
      }
    }
  }
}
console.log("VISTOS " + vistos + " MALAS " + malas);
"""


def tweens_de(texto):
    """Las líneas `tl.…("#id", …)` del timeline de la raíz, con el destino como objeto plano (`el("#id")`): GSAP en node."""
    L = texto.split("\n")
    i0 = next(i for i, x in enumerate(L) if x.strip() == MT.TL_ABRE)
    out = []
    for x in L[i0 + 1:]:
        x = x.strip()
        if x.startswith("// tramo") or x in (MT.TL_CIERRA, MT.TL_CIERRA_TRAMO):
            break
        if re.match(r'tl\.(to|from|fromTo|set)\("#', x):
            out.append(re.sub(r'^(tl\.\w+\()("#[^"]+")', r"\1el(\2)", x))
    return out


def prueba_proxy():
    if not shutil.which("node"):
        print("  (sin node: la prueba del proxy de GSAP se omite; `make doctor` lo pide para la mesa)")
        return
    T, P = trabajo()
    E = MT.analizar_proyecto(P)
    tr = MT.tramos_de(E, 0.0)
    ok(len(tr) > 2, "el fixture da menos de 3 tramos con mínimo 0: la prueba del proxy no mide nada")
    def arnes(proxy_de):
        bloques = ["  { a: %d, b: %d, armar: (el, window) => { const tl = gsap.timeline({ paused: true });\n%s\n%s\n  } }," %
                   (t["a"], t["b"], "\n".join("    " + x for x in tweens_de(t["texto"])), "\n".join("    " + x for x in proxy_de(t["a"], t["b"]))) for t in tr]
        js = JS_PROXY % {"fps": MT.FPS, "entero": "\n".join("  " + x for x in tweens_de("\n".join(E["L"]))), "tramos": "\n".join(bloques)}
        f = os.path.join(os.path.dirname(T), "proxy.js")
        with open(f, "w", encoding="utf-8") as fh:
            fh.write(js)
        r = subprocess.run(["node", f, MT.VS.GSAP_JS], capture_output=True, text=True)
        fin = re.search(r"VISTOS (\d+) MALAS (\d+)", r.stdout)
        return r, (int(fin.group(1)), int(fin.group(2))) if fin and r.returncode == 0 else None

    r, fin = arnes(MT.lineas_proxy)
    if not ok(fin, "el arnés de GSAP en node falló: %s" % (r.stderr or r.stdout)[-400:]):
        return
    ok(fin[0] > 10000, "el arnés del proxy comparó muy pocos valores (%d)" % fin[0])
    ok(fin[1] == 0, "el `tl` detrás del proxy no da lo mismo que el entero en %d valores:\n    %s"
       % (fin[1], "\n    ".join(x for x in r.stdout.splitlines() if x.startswith("DIF"))))
    # dos tweens del mismo destino que se pisan: el roce de redondeo de la barra se recorta (solo en la ventana del bucle); otro, no se corta
    barra = [x for x in tweens_de("\n".join(E["L"])) if '"#bp' in x and "fromTo" in x][-1]
    ultimo, primero = tweens_de(tr[-1]["texto"]), tweens_de(tr[0]["texto"])
    ok(barra in primero and barra not in ultimo, "el fromTo de la barra del último acto no se recorta solo en la ventana del bucle")
    L = ['tl.fromTo("#x",{y:0},{y:9,duration:1.000,ease:"power2.out"},2.000);', 'tl.fromTo("#x",{y:9},{y:0,duration:.5,ease:"none"},2.500);']
    try:
        MT.sin_roces(L, [0, 1], 0, 300)
        ok(False, "dos tweens que se pisan medio segundo en la misma propiedad no hacen sucia la ventana")
    except MT.CorteSucio:
        pass
    MT.sin_roces(list(L), [0, 1], 300, 600)   # fuera de la ventana no importa
    L = ['tl.fromTo("#x",{scaleX:0},{scaleX:1,duration:1.001,ease:"none"},2.000);', 'tl.set("#x",{scaleX:0},3.000);', 'tl.fromTo("#x",{opacity:0},{opacity:1,duration:.3},2.200);']
    MT.sin_roces(L, [0, 1, 2], 0, 300)
    ok("duration:1.000," in L[0], "el roce de una milésima no se quitó recortando el primer tween: %s" % L[0])
    try:
        MT.sin_roces(["tl.add(otra, 3);"], [0], 0, 300)
        ok(False, "una línea que no es un tween con destino por id no se rechaza")
    except MT.FormatoDesconocido:
        pass
    # el negativo: con `fromTo` el startAt se revierte a tiempo 0 y la barra de los actos que no han llegado sale llena
    r2, fin2 = arnes(lambda a, b: ["const tlTramo = gsap.timeline({ paused: true });",
                                   'tlTramo.fromTo(tl, { time: %d / %d }, { time: %d / %d, duration: %d / %d, ease: "none" }, 0);' % (a, MT.FPS, b, MT.FPS, b - a, MT.FPS),
                                   MT.TL_CIERRA_TRAMO])
    ok(fin2 and fin2[1] > 0, "el arnés no distingue el proxy con `fromTo` (el que deja la barra llena) del bueno")


PRUEBAS = {"proxy": prueba_proxy, "cubren": prueba_cubren, "visibilidad": prueba_visibilidad, "huella": prueba_huella, "unir": prueba_unir, "cache": prueba_cache,
           "bandera": prueba_bandera}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Pruebas: " + ", ".join(PRUEBAS))
    ap.add_argument("pruebas", nargs="*", help="las que se corren (sin argumento, todas)")
    a = ap.parse_args()
    malas = [p for p in a.pruebas if p not in PRUEBAS]
    if malas:
        print("prueba desconocida: %s (hay: %s)" % (", ".join(malas), ", ".join(PRUEBAS)), file=sys.stderr)
        return 2
    try:
        for nombre in a.pruebas or list(PRUEBAS):
            antes = len(FALLAS)
            PRUEBAS[nombre]()
            print("%s %s" % ("ok   " if len(FALLAS) == antes else "FALLA", nombre))
    finally:
        for d in _TMP:
            shutil.rmtree(d, ignore_errors=True)
    if FALLAS:
        print("\n%d falla(s)" % len(FALLAS))
        return 1
    print("\nmesa_tramos: %d prueba(s) en 0 fallas" % len(a.pruebas or PRUEBAS))
    return 0


if __name__ == "__main__":
    sys.exit(main())
