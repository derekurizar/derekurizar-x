#!/usr/bin/env python3
"""EL CONTRASTE DE LA CAPA de la maqueta 3D (m611, auditoría 2026-12-01): ¿se lee cada texto de la capa 2D sobre lo que
el mundo 3D pone debajo? Una medida SOBRE LOS DATOS (nunca sobre píxeles): la razón de contraste de WCAG (luminancia
relativa) entre la TINTA del texto y su FONDO EFECTIVO, en una rejilla de muestras de tiempo.

    medir(M3, m, formato)    → [muestra]: cada texto de la capa, cada medio segundo de su ventana, sobre el mundo que se ve
    gates(M3, m, formatos)   → [(nivel, "M3D5", mensaje)]: nivel «falla» (la cifra, su rótulo y las palabras ya dichas
                               del subtítulo) o «aviso» (el titular, las palabras aún no dichas, el pie); quien llama
                               (maqueta3d.revisar_m) FECHA la falla: solo con `oficio` ≥ 2; antes, aviso
    maqueta_contraste.py medir MAQUETA [--formato F] [--json]   la tabla de la medida (antes de sacar un cuadro)

CÓMO SE ESTIMA EL FONDO (es una ESTIMACIÓN, con el caso peor razonable):
  1. La caja del texto sale de la zona del formato (maqueta3d.ZONAS) y de las medidas de video/maqueta/capa.css.
  2. Una rejilla de REJILLA puntos de la caja se proyecta al mundo con la cámara de ese instante (camara_en, la inversa de
     `proyector`): cada punto cae en una COSA con volumen (maqueta_escena.cosas: su rectángulo en pantalla), en el SUELO
     (el relieve teñido por altura y el mar en un mapa; el suelo de la receta, el pavimento o el campo en un esquema) o
     en el CIELO (el degradado de fondo del estilo). El tono de cada cosa sale del estilo: `tonos()` es el espejo de
     TONOS de motor.js y de la tinta del relieve de mundos/pais.js, con la hora (`cfg.tinte`) y la bruma.
     Una pieza no dice de qué color se pinta (mezcla los tonos del estilo a su gusto): bajo una caja que cae sobre cosas con
     volumen se supone el TONO ADVERSO de las cosas de ese estilo, `capa.cosas_luz` de estilos.json (una luminancia,
     calibrada con 643 cuadros sin texto de los 31 videos entregados: el percentil 90 de lo que hubo bajo sus textos).
  3. De los puntos se toma el cuantil CUANTIL más adverso (el tono más parecido a la tinta que ocupa al menos una quinta
     parte de la caja): un borde de la caja sobre algo claro no condena al texto, media caja sí.
  4. Encima va lo que la capa pone en medio, compuesto en sRGB como lo hace el navegador: la viñeta, los degradados
     `.sombra` de arriba y de abajo con su `sombra_op` a esa altura, el velo del cierre, la placa `cifra_respaldo` (oficio
     2) y la parte del halo (`text-shadow`) que de verdad oscurece el borde de la letra (HALO, medido en cuadros).
  5. La tinta es la del estilo de la capa en ese mundo (`ink`; las palabras no dichas, a `sub_no`; el pie, al 80 %).

Lo que NO ve: las piezas que pintan algo claro u oscuro a propósito (un mapa de datos, una nube), las líneas finas, las
sombras arrojadas, la tarjeta de una marca que se mete bajo una cifra (eso ya lo mide M3D5 «tapa la marca») y los textos
de las anotaciones. Por eso el umbral se calibró contra la vista (referencias/diseno/maqueta3d.md → «El contraste de la capa»).
Python stdlib. Exit 0 ok · 1 falla · 2 uso incorrecto.
"""
import argparse
import hashlib
import json
import math
import os
import re
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)

PASO_S = 0.5             # una muestra cada medio segundo de la ventana del texto
REJILLA = (6, 3)         # puntos de la caja del texto que se proyectan al mundo (ancho × alto)
CUANTIL = 0.8            # el tono adverso que cuenta: el del cuantil 0.8 (lo que ocupa ≥ 1/5 de la caja)
ENTRA_S, SALE_S = 0.35, 0.25   # una cifra o un titular no se miden mientras entran o salen (capa.js → vida)
RACHA_S = 1.5            # el subtítulo falla si pasa este tiempo seguido bajo el umbral
PARTE_MALA = 0.3         # una cifra, un rótulo o un titular fallan si esta parte de su ventana queda bajo el umbral
# Los textos que se miden. `umbral`: la razón mínima. WCAG pide 3:1 al texto grande (y todos estos lo son a tamaño de
# teléfono, salvo el pie); se calibraron contra la vista con 24 recortes de cuadros y contra los píxeles de 643 cuadros sin
# texto (la guía trae la tabla): bajo 3:1 una cifra crema se lee mal y con la placa del oficio 2 pasa de 5.5; las no
# dichas del caso conocido miden 2.4 (mal) con oficio 1 y 3.5 (bien) con oficio 2, de ahí el 2.6.
# `halo`: la parte de la opacidad de su `text-shadow` que oscurece el borde de la letra, MEDIDA en cuadros con y sin
# texto (el anillo de 2 a 8 px alrededor de la letra: la sombra es un degradado, no una placa).
# `nivel`: falla o aviso (antes de fechar: maqueta3d.contraste_capa solo deja fallar con oficio ≥ 2).
TEXTOS = {
    "cifra":    {"que": "la cifra",                                  "nivel": "falla", "umbral": 3.0, "halo": 0.30},
    "rotulo":   {"que": "el rótulo de la cifra",                     "nivel": "falla", "umbral": 3.0, "halo": 0.17},
    "dicha":    {"que": "el subtítulo (las palabras ya dichas)",     "nivel": "falla", "umbral": 3.0, "halo": 0.16},
    "titular":  {"que": "el titular",                                "nivel": "aviso", "umbral": 3.0, "halo": 0.40},
    "no_dicha": {"que": "el subtítulo (las palabras aún no dichas)", "nivel": "aviso", "umbral": 2.6, "halo": 0.16},
    "pie":      {"que": "el pie de fuentes",                         "nivel": "aviso", "umbral": 3.0, "halo": 0.0},
}
# espejo de ESTILOS de video/maqueta/motor.js: estilo → (modo del shader, ¿escena de día?)
MODOS = {"color": (0, False), "noche": (1, False), "contorno": (2, False), "voxel": (3, False), "plano": (4, False), "dia": (0, True)}
# la huella del bloque TONOS de motor.js del que `tonos()` es espejo (scripts/pruebas/maqueta_contraste.py la coteja: si
# alguien cambia TONOS allá, la prueba pide actualizar el espejo y esta huella)
TONOS_HUELLA = "bf27bb7b8cd6"
# los degradados de capa.css (.sombra.arriba y .sombra.abajo): (posición 0–1 desde su borde, opacidad)
DEGRADADO_ARRIBA = ((0.0, 0.88), (0.42, 0.58), (0.75, 0.22), (1.0, 0.0))
DEGRADADO_ABAJO = ((0.0, 0.78), (0.22, 0.64), (0.50, 0.46), (0.76, 0.20), (1.0, 0.0))
PIE_OPACIDAD = 0.80      # capa.css → #pie: color-mix(ink 80 %)
SUB_NO = 0.38            # capa.css → #subs .no (sin `capa.sub_no` en el estilo)
COSAS_LUZ = {True: 0.75, False: 0.03}   # sin `capa.cosas_luz` en el estilo: tinta clara → casi blanco; tinta oscura → casi negro


# ---------- color: sRGB 0–1, luminancia relativa y razón de WCAG ----------
def rgb(h):
    h = str(h).strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def a_lin(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def a_srgb(c):
    return tuple(12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055 for v in (min(1.0, max(0.0, x)) for x in c))


def lum_lin(c):
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def lum(c):
    """La luminancia relativa de un color sRGB (WCAG 2)."""
    return lum_lin(a_lin(c))


def razon_lum(a, b):
    return (max(a, b) + 0.05) / (min(a, b) + 0.05)


def razon(a, b):
    """La razón de contraste de WCAG entre dos colores sRGB (1 a 21)."""
    return razon_lum(lum(a), lum(b))


def sobre(arriba, abajo, alfa):
    """`arriba` con opacidad `alfa` sobre `abajo`, en sRGB (como compone el navegador)."""
    return tuple(a * alfa + b * (1 - alfa) for a, b in zip(arriba, abajo))


def mezcla(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


def gris(l):
    """El gris sRGB de luminancia relativa l."""
    return a_srgb((l, l, l))


def suave(a, b, x):
    if a == b:
        return 0.0 if x < a else 1.0
    u = min(1.0, max(0.0, (x - a) / (b - a)))
    return u * u * (3 - 2 * u)


def en_degradado(paradas, u):
    """La opacidad de un degradado de capa.css en la posición u (0–1 desde su borde)."""
    if u <= paradas[0][0]:
        return paradas[0][1]
    for (a, va), (b, vb) in zip(paradas, paradas[1:]):
        if u <= b:
            return va + (vb - va) * (u - a) / (b - a)
    return paradas[-1][1]


def en_poligono(pol, x, y):
    dentro, n = False, len(pol)
    for i in range(n):
        (x0, y0), (x1, y1) = pol[i][:2], pol[(i + 1) % n][:2]
        if (y0 > y) != (y1 > y) and x < x0 + (x1 - x0) * (y - y0) / (y1 - y0):
            dentro = not dentro
    return dentro


# ---------- los tonos del mundo (espejo de motor.js → TONOS; en lineal, como allá) ----------
def tonos(R):
    """Los tonos de las superficies de un mundo de cerca en el estilo de R (lineales). {} en un estilo de Blender."""
    if R["estilo"] not in MODOS:
        return {}
    modo, dia = MODOS[R["estilo"]]
    C, L, T = (lambda k: a_lin(rgb(R["col"][k]))), mezcla, {}
    if modo == 1:
        T["suelo"] = L(C("exterior"), C("tierra_baja"), 0.16); T["verde"] = L(T["suelo"], C("tierra_media"), 0.2)
        T["calle"] = L(T["suelo"], C("costa"), 0.22); T["calle_mayor"] = L(T["suelo"], C("costa"), 0.5)
        T["muro"] = L(C("exterior"), C("tierra_baja"), 0.32); T["techo"] = L(C("tierra_baja"), C("tierra_media"), 0.45)
        T["asfalto"] = L(C("exterior"), C("linea"), 0.6); T["agua"] = L(C("mar"), C("costa"), 0.1)
        T["arena"] = L(C("tierra_media"), C("exterior"), 0.55); T["pavimento"] = L(T["suelo"], C("costa"), 0.08)
        T["campo"] = L(T["suelo"], C("tierra_baja"), 0.25); T["campo2"] = L(T["suelo"], C("tierra_media"), 0.3)
    elif modo == 4:
        T["suelo"] = C("tierra_baja"); T["verde"] = L(T["suelo"], C("linea"), 0.1)
        T["calle"] = L(T["suelo"], C("linea"), 0.22); T["calle_mayor"] = L(T["suelo"], C("linea"), 0.45)
        T["muro"] = L(C("tierra_baja"), C("linea"), 0.05); T["techo"] = L(C("tierra_baja"), C("linea"), 0.12)
        T["asfalto"] = L(C("tierra_baja"), C("linea"), 0.08); T["agua"] = C("mar_hondo")
        T["arena"] = L(T["suelo"], C("linea"), 0.06); T["pavimento"] = L(T["suelo"], C("linea"), 0.04)
        T["campo"] = L(T["suelo"], C("linea"), 0.05); T["campo2"] = L(T["suelo"], C("linea"), 0.1)
    elif dia:
        T["suelo"] = L(C("tierra_baja"), C("tierra_media"), 0.22); T["verde"] = C("tierra_baja")
        T["calle"] = L(C("tierra_media"), C("costa"), 0.3); T["calle_mayor"] = L(C("linea"), C("costa"), 0.55)
        T["muro"] = L(C("costa"), C("tierra_alta"), 0.18); T["techo"] = L(C("mal"), C("tierra_media"), 0.45)
        T["asfalto"] = L(C("linea"), C("costa"), 0.35); T["agua"] = C("mar")
        T["arena"] = L(C("tierra_alta"), C("costa"), 0.4); T["pavimento"] = L(C("costa"), C("linea"), 0.25)
        T["campo"] = C("tierra_baja"); T["campo2"] = L(C("tierra_baja"), C("tierra_media"), 0.4)
    else:
        T["suelo"] = L(C("tierra_media"), C("fondo"), 0.62); T["verde"] = C("tierra_baja")
        T["calle"] = L(C("fondo"), C("costa"), 0.6); T["calle_mayor"] = C("costa")
        T["muro"] = L(C("fondo"), C("linea"), 0.1); T["techo"] = L(C("fondo"), C("costa"), 0.6)
        T["asfalto"] = L(C("linea"), C("fondo"), 0.3); T["agua"] = C("mar")
        T["arena"] = L(C("tierra_media"), C("costa"), 0.45); T["pavimento"] = L(T["suelo"], C("costa"), 0.4)
        T["campo"] = C("tierra_baja"); T["campo2"] = L(C("tierra_baja"), C("tierra_media"), 0.55)
    return T


def huella_tonos(texto_motor):
    """La huella del bloque TONOS de motor.js (de `const TONOS` a `T.acento`), sin espacios: lo que `tonos()` copia."""
    mo = re.search(r"const TONOS = \(\(\) => \{(.*?)T\.acento = ", texto_motor, re.S)
    return hashlib.sha1(re.sub(r"\s+", "", mo.group(1)).encode("utf-8")).hexdigest()[:12] if mo else ""


# ---------- las cajas de los textos (px del lienzo; medidas de capa.css y de la zona del formato) ----------
def cajas_cifra(Z, o):
    """{cifra: caja del valor, rotulo: la de su rótulo} de una cifra de la capa. El bloque cuelga de `cifra_fin` y crece
    hacia arriba: la fuente (un renglón), el rótulo (los renglones que ocupe en `cifra_ancho`) y el valor encima."""
    valor, rot = str(o.get("valor") or ""), str(o.get("rotulo") or "")
    y1 = Z["cifra_fin"] - (30 if o.get("fuente") else 0)
    out = {}
    if rot:
        ancho = Z["rotulo_px"] * 0.52 * len(rot)
        renglones = max(1, int(math.ceil(ancho / Z["cifra_ancho"])))
        alto = renglones * Z["rotulo_px"] * 1.05
        out["rotulo"] = (Z["izq"], y1 - alto, Z["izq"] + min(Z["cifra_ancho"], ancho), y1)
        y1 -= alto + 10
    alto = Z["cifra_px"] * 0.84
    out["cifra"] = (Z["izq"], y1 - alto + 0.1 * alto, Z["izq"] + max(40.0, min(Z["der"] - Z["izq"], Z["cifra_px"] * 0.47 * len(valor))), y1)
    return out


def alto_kicker(Z, o):
    """Lo que ocupa sobre el texto de un titular su kicker (40 px con su margen) o, en el gancho de una parte de serie desde
    el 2026-12-06, el sello «PARTE N DE M» (capa.css .kicker.sello: su renglón condensado y su margen). El hueco del sello
    se queda toda la vida del titular aunque el sello se apague antes: el texto no salta."""
    if isinstance(o.get("sello"), dict):
        return int(round(Z.get("sello_px", 66) * 0.92 + 16 + 18))   # el renglón, su placa (9 + 7 px) y su margen
    return 40 if o.get("kicker") else 0


def caja_titular(Z, o):
    por_renglon = max(8, int((Z["der"] - Z["izq"]) / (Z["tit_px"] * 0.44)))
    n = len(str(o.get("texto") or ""))
    renglones = max(1, int(math.ceil(n / float(por_renglon))))
    y0 = Z["tit_y"] + alto_kicker(Z, o)
    return (Z["izq"], y0, Z["izq"] + min(Z["der"] - Z["izq"], Z["tit_px"] * 0.44 * min(n, por_renglon)), y0 + renglones * Z["tit_px"] * 0.94)


def caja_subs(Z):
    """El primer renglón del subtítulo (el más alto: el que menos degradado tiene detrás), sin las orillas de la columna."""
    col = Z["der"] - Z["izq"]
    return (Z["izq"] + 0.08 * col, Z["subs_y"] + 0.12 * Z["subs_px"], Z["der"] - 0.08 * col, Z["subs_y"] + 1.12 * Z["subs_px"])


def caja_pie(Z):
    return (Z["izq"], Z["pie_y"], Z["der"], Z["pie_y"] + 26)


# ---------- subtítulos: los trozos de capa.js (≤ 26 caracteres) ----------
_VACIAS = {"a", "al", "con", "de", "del", "e", "el", "en", "es", "la", "las", "lo", "los", "o", "para", "por", "que", "se", "su", "sus", "u", "un", "una", "y"}


def trocear(palabras, normal):
    """Los trozos del subtítulo, como capa.js → trocear: [[palabra, …], …]."""
    mayus = lambda w: bool(re.match(r"[A-ZÁÉÍÓÚÑÜ]", w or ""))   # noqa: E731
    largo = lambda ps: len(" ".join(p["text"] for p in ps))     # noqa: E731
    out, cur = [], []
    for p in palabras:
        if cur and largo(cur) + len(p["text"]) + 1 > 26:
            k = len(cur)
            if mayus(p["text"]):
                while k > 1 and mayus(cur[k - 1]["text"]) and not re.search(r"[.,?!:;…]$", cur[k - 1]["text"]):
                    k -= 1
            if largo(cur[k:]) + len(p["text"]) + 1 > 26:
                k = len(cur)
            if k > 1 and normal(cur[k - 1]["text"]) in _VACIAS:
                k -= 1
            if all(normal(x["text"]) in _VACIAS for x in cur[:k]):
                k = len(cur)
            lleva = cur[k:]
            out.append(cur[:k]); cur = lleva
        cur.append(p)
        if re.search(r"[.?:;…]$", p["text"]):
            out.append(cur); cur = []
    if cur:
        out.append(cur)
    return [tr for tr in out if tr]


def estado_subs(trozos, t, hasta):
    """(palabras ya dichas, palabras aún no dichas) del trozo que se ve en t; None si no hay subtítulo en pantalla."""
    act = None
    for tr in trozos:
        if tr[0]["start"] <= t + 0.02:
            act = tr
        else:
            break
    if act is None or t > act[-1]["end"] + 0.5 or t >= hasta:
        return None
    k = max([i for i, p in enumerate(act) if p["start"] <= t + 0.02] or [0])
    return k, len(act) - 1 - k


# ---------- el mundo bajo un punto del lienzo ----------
class Mundo:
    """Un mundo resuelto (R) listo para preguntarle qué tono hay bajo un punto del lienzo en t."""

    def __init__(self, M3, R, capa_estilo, of):
        self.M3, self.R, self.Z, self.S = M3, R, R["zona"], R["_set"]
        self.escala, self.blender = R["mundo"]["escala"], R["motor"] == "blender"
        self.cfg, self.col = R["estilo_cfg"], {k: a_lin(rgb(v)) for k, v in R["col"].items() if isinstance(v, str) and v.startswith("#")}
        self.modo = MODOS.get(R["estilo"], (0, False))[0]
        self.T = tonos(R)
        # 2026-12-15 (cierre con luz): las piezas que pintan el suelo (mapadato: los departamentos encendidos) dicen su tono
        # con `tono(pieza, eventos, t, colores, x, y)` de su maqueta_tipos; sin esto C3D10 medía solo el suelo del estilo
        self.tonos_pieza = []
        if not self.blender:
            for pz in R.get("piezas") or []:
                rg = M3.reglas(pz.get("tipo")) if hasattr(M3, "reglas") else None
                if rg is not None and callable(getattr(rg, "tono", None)):
                    self.tonos_pieza.append((pz, rg.tono))
        self.col_tono = {"fondo": self.col.get("fondo", (0, 0, 0)), "acento": self.col.get("acento", self.col.get("fondo", (0, 0, 0))),
                         "secundario": self.col.get("secundario", self.col.get("fondo", (0, 0, 0)))}
        self.tinte = tuple(self.cfg.get("tinte") or (1.0, 1.0, 1.0))
        self.niebla = R["mundo"]["camara"]["niebla"]
        self.caja = R["mundo"]["caja"]
        self.liso = self.cfg.get("suelo") == "liso"
        self.suelos = []
        for s in ([] if self.liso else R["mundo"].get("suelos") or []):
            xs, ys = [p[0] for p in s["puntos"]], [p[1] for p in s["puntos"]]
            self.suelos.append((min(xs), min(ys), max(xs), max(ys), s["puntos"], s["clase"]))
        self.frontera = R.get("frontera") or []
        self._fr = [(min(p[0] for p in an), min(p[1] for p in an), max(p[0] for p in an), max(p[1] for p in an)) for an in self.frontera]
        # la capa del estilo que tiñe los textos sobre ESTE mundo (con el oficio de la maqueta)
        color = lambda v: rgb(v)   # noqa: E731
        cc = R["capa_col"]
        self.ink, self.sombra = color(cc["ink"]), color(cc["sombra"])
        self.sombra_op, self.vineta_op = float(R["capa_num"]["sombra_op"]), float(R["capa_num"]["vineta_op"])
        self.sub_no = float(capa_estilo.get("sub_no", SUB_NO))
        self.respaldo = float(capa_estilo.get("cifra_respaldo", 0) or 0) if of >= 2 else 0.0
        self.velo = float(self.Z.get("velo", 0.7))
        self.clara = lum(self.ink) >= 0.5
        cl = capa_estilo.get("cosas_luz")
        self.cosas_luz = float(cl) if cl is not None else COSAS_LUZ[self.clara]
        # … a otra hora del mundo (`mundo.hora`) las cosas reciben el tinte de esa hora y un sol más bajo o más alto que el del estilo
        lam = lambda e: 0.5 + 0.62 * math.sin(math.radians(float(e)))   # noqa: E731  (motor.js → sombra(): la luz de una cara que mira arriba)
        el0 = (((M3.catalogo_estilos().get(R["estilo"]) or {}).get("cfg") or {}).get("luz") or {}).get("elevacion")
        el = (self.cfg.get("luz") or {}).get("elevacion", el0)
        self.cosas_luz = min(0.95, self.cosas_luz * lum_lin(self.tinte) * (lam(el) / lam(el0) if el0 is not None and self.cfg.get("hora") else 1.0))

    # -- tonos --
    def cielo(self, py):
        """El fondo del estilo a la altura py (motor.js → fondoEn): fondo arriba, fondo2 abajo."""
        f, f2 = self.col.get("fondo", (0, 0, 0)), self.col.get("fondo2", self.col.get("fondo", (0, 0, 0)))
        return mezcla(f2, f, suave(0.0, 1.0, 1.0 - py / float(self.Z["H"])))

    def _luz_plana(self):
        """La luz que recibe un suelo plano en un mapa (mundos/pais.js): ambiente + sol·lambert, por canal, en lineal."""
        lz = self.cfg.get("luz") or {}
        lam = math.sin(math.radians(float(lz.get("elevacion", 45))))
        amb, luz = self.col.get("ambiente", (1, 1, 1)), self.col.get("luz", (1, 1, 1))
        if self.modo == 1:
            sl = suave(-0.35, 1.0, lam)
            return tuple(a * float(lz.get("ambiente", 0)) + l * float(lz.get("fuerza", 1)) * sl * sl for a, l in zip(amb, luz))
        if self.modo == 2:
            q = 0.56 if lam < 0.22 else 0.8 if lam < 0.62 else 1.0
            return (q, q, q)
        if self.modo == 4:
            return (1.0, 1.0, 1.0)
        return tuple(a * float(lz.get("ambiente", 0)) + l * float(lz.get("fuerza", 1)) * lam for a, l in zip(amb, luz))

    def _en_pais(self, x, y):
        for an, (x0, y0, x1, y1) in zip(self.frontera, self._fr):
            if x0 <= x <= x1 and y0 <= y <= y1 and en_poligono(an, x, y):
                return True
        return not self.frontera

    def suelo(self, x, y):
        """El tono (lineal) del suelo del mundo en (x, y) y su nombre."""
        C, T = self.col, self.T
        x0, y0, x1, y1 = self.caja
        bd = min(x - x0, x1 - x, y - y0, y1 - y)
        ext = C.get("exterior", C.get("fuera", C.get("mesa", C.get("fondo", (0, 0, 0)))))
        if self.escala == "esquema":
            borde = 0.1 * (x1 - x0)
            if bd < -0.12 * (x1 - x0):
                return ext, "el plano exterior"
            base, que = T.get("suelo", ext), "el suelo"
            for sx0, sy0, sx1, sy1, pol, clase in self.suelos:
                if sx0 <= x <= sx1 and sy0 <= y <= sy1 and en_poligono(pol, x, y):
                    base, que = T.get(clase) or T.get("pavimento", base), "el suelo «%s»" % clase
            k = suave(-0.6 * borde, borde, bd)
            return mezcla(ext, base, k), que if k > 0.5 else "el plano exterior"
        if self.escala == "ciudad":
            if bd <= 0:
                return ext, "el plano exterior"
            base = tuple(v * 0.95 for v in T.get("suelo", C.get("tierra_baja", ext)))
            return mezcla(ext, base, suave(0.0, 350.0, bd)), "el suelo"
        # pais: el relieve teñido por altura (o el mar), con la luz del estilo
        if bd <= 0:
            return ext, "el plano exterior"
        metros = self.S.metros(x, y) if hasattr(self.S, "metros") else 0.0
        hN = min(1.0, max(0.0, metros / float((self.R.get("relieve") or {}).get("max_m") or 4000)))
        baja, media, alta = (C.get(k, ext) for k in ("tierra_baja", "tierra_media", "tierra_alta"))
        mar = C.get("mar", ext)
        if metros <= 0.5:
            if self.blender or self.modo in (2, 4):
                return mar, "el mar"
            lz, ml = self.cfg.get("luz") or {}, float((self.cfg.get("mar") or {}).get("luz", 0))
            sm = suave(-0.35, 1.0, math.sin(math.radians(float(lz.get("elevacion", 45)))))
            return tuple(v * (1 + ml * (0.45 + 1.1 * sm * sm - 1)) for v in mar), "el mar"
        if self.modo == 4 and not self.blender:
            return baja, "la tierra"
        if self.modo == 2 and not self.blender:
            banda = math.floor(metros / 600.0)
            base = mezcla(mezcla(baja, media, min(1.0, max(0.0, banda / 3.0))), alta, min(1.0, max(0.0, (banda - 3) / 3.0)))
        else:
            base = mezcla(mezcla(baja, media, suave(0.0, 0.38, hN)), alta, suave(0.38, 1.0, hN))
        que = "la tierra %s" % ("alta" if hN > 0.55 else "media" if hN > 0.18 else "baja")
        if self.blender:
            return base, que
        col = tuple(b * k for b, k in zip(base, self._luz_plana()))
        fuera = float(self.cfg.get("fuera", 1) or 0)
        if not self._en_pais(x, y):
            if self.modo == 1:
                g = 0.3 * col[0] + 0.5 * col[1] + 0.2 * col[2]
                col = tuple((g + (c - g) * 0.45) * fuera for c in col)
            elif self.modo == 2:
                col = mezcla(col, mezcla(col, mar, 0.35), fuera)
            else:
                col = mezcla(col, C.get("fondo", col), 1 - fuera)
            que += " (fuera del país)"
        return mezcla(ext, col, suave(0.0, float(self.cfg.get("borde_km", 1) or 1), bd)), que

    def cosas(self, t, pr):
        """Los rectángulos en pantalla de las cosas con volumen en t (maqueta_escena): [(x0, y0, x1, y1, clave)]."""
        if self.escala not in ESC.ESCALAS_CERCA:
            return []
        out = []
        for c in ESC.cosas(self.M3, self.R, t):
            if c["h"] <= 0:
                continue
            r = ESC._rect(c, pr, self.S)
            if r and (r[2] - r[0]) * (r[3] - r[1]) >= 24 * 24:
                out.append((r[0], r[1], r[2], r[3], c["clave"]))
        return out

    def bajo(self, t, caja):
        """Lo que hay bajo `caja` (x0, y0, x1, y1 en px) en el segundo t del mundo → [(tono sRGB sin capa, nombre, px, py)],
        un punto por celda de REJILLA."""
        M3, Z = self.M3, self.Z
        W, H, sube = Z["W"], Z["H"], Z["H"] / 2.0 - Z["centro_y"]
        cam = M3.camara_en(self.R["camara"], t)
        pr = M3.proyector(cam, W, H, sube)
        cosas = self.cosas(t, pr)
        ex, ey, ez = M3.ojo_de(cam)
        fx, fy, fz = cam["x"] - ex, cam["y"] - ey, cam["alt"] - ez
        n = math.sqrt(fx * fx + fy * fy + fz * fz) or 1e-9
        fx, fy, fz = fx / n, fy / n, fz / n
        rx, ry = fy, -fx
        n = math.hypot(rx, ry) or 1e-9
        rx, ry = rx / n, ry / n
        ux, uy, uz = ry * fz, -rx * fz, rx * fy - ry * fx
        foco = 1 / math.tan(math.radians(cam["fov"]) / 2)
        n0, n1 = max(self.niebla[0], cam["dist"] * self.niebla[1]), max(self.niebla[2], cam["dist"] * self.niebla[3])
        nx, ny = REJILLA
        out = []
        for j in range(ny):
            py = caja[1] + (j + 0.5) * (caja[3] - caja[1]) / ny
            b = (1 - 2 * (py + sube) / H) / foco
            for i in range(nx):
                px = caja[0] + (i + 0.5) * (caja[2] - caja[0]) / nx
                cosa = next((c for c in cosas if c[0] <= px <= c[2] and c[1] <= py <= c[3]), None)
                if cosa:
                    out.append((gris(self.cosas_luz), "«%s»" % cosa[4], px, py)); continue
                a = (2 * px / W - 1) * (W / float(H)) / foco
                dx, dy, dz = fx + a * rx + b * ux, fy + a * ry + b * uy, fz + b * uz
                m = math.sqrt(dx * dx + dy * dy + dz * dz)
                if self.blender:
                    fondo = self.col.get("fondo", (0.8, 0.8, 0.8))
                    if dz >= -1e-6:
                        out.append((a_srgb(fondo), "el fondo del estudio", px, py)); continue
                    s, z = (cam["alt"] - ez) / dz, cam["alt"]
                    for _ in range(3):
                        z = self.S.suelo(ex + dx * s, ey + dy * s)
                        s = (z - ez) / dz
                    col, que = self.suelo(ex + dx * s, ey + dy * s)
                    out.append((a_srgb(col), que, px, py)); continue
                if dz >= -1e-6:
                    out.append((a_srgb(self.cielo(py)), "el cielo", px, py)); continue
                s = (cam["alt"] - ez) / dz
                if self.escala == "esquema":
                    s = (0.0 - ez) / dz
                else:
                    for _ in range(3):
                        s = max(0.0, (self.S.suelo(ex + dx * s, ey + dy * s) - ez) / dz)
                d = s * m
                if d >= n1:
                    out.append((a_srgb(self.cielo(py)), "el horizonte", px, py)); continue
                col, que = self.suelo(ex + dx * s, ey + dy * s)
                for pz, fn in self.tonos_pieza:   # lo que una pieza pinta sobre el suelo (el relleno de un departamento)
                    r_ = fn(pz, self.R.get("eventos") or [], t, self.col_tono, ex + dx * s, ey + dy * s)
                    if r_:
                        col, que = r_
                        break
                if self.escala == "esquema" and not self.liso and "exterior" not in que:
                    col = tuple(v * (1.08 if self.clara else 0.92) for v in col)      # la textura del suelo: manchas de ±8 %
                vol = float(self.cfg.get("volumen") or 0)
                col = tuple(v * h * (1 + vol * 0.34) for v, h in zip(col, self.tinte))   # la hora y la luz del cielo sobre lo que mira arriba
                col = mezcla(col, self.cielo(py), suave(n0, n1, d))
                out.append((a_srgb(col), que, px, py))
        return out

    # -- lo que la capa pone en medio --
    def con_capa(self, c, px, py, t_video=None, cierre=None):
        """El tono c (sRGB) en (px, py) con la viñeta y los degradados de la capa encima (y el velo del cierre)."""
        Z = self.Z
        if Z.get("pieza"):
            return c
        if self.vineta_op > 0:
            r = math.hypot((px - 0.5 * Z["W"]) / (0.9 * Z["W"]), (py - 0.48 * Z["H"]) / (0.75 * Z["H"]))
            c = sobre(self.sombra, c, self.vineta_op * 0.45 * min(1.0, max(0.0, (r - 0.6) / 0.4)))
        if Z["sombra_arriba"] > 0 and py < Z["sombra_arriba"]:
            c = sobre(self.sombra, c, self.sombra_op * en_degradado(DEGRADADO_ARRIBA, py / float(Z["sombra_arriba"])))
        if Z["sombra_abajo"] > 0 and py > Z["H"] - Z["sombra_abajo"]:
            c = sobre(self.sombra, c, self.sombra_op * en_degradado(DEGRADADO_ABAJO, (Z["H"] - py) / float(Z["sombra_abajo"])))
        if cierre is not None and t_video is not None and t_video >= cierre:
            c = sobre(self.sombra, c, self.velo * min(1.0, (t_video - cierre) / 0.6))
        return c

    def medir(self, clase, t, caja, t_video=None, cierre=None):
        """Una muestra: el texto de `clase` con su caja en el segundo t del mundo → {razon, fondo, lum_fondo, que, …}."""
        X = TEXTOS[clase]
        pts = [(self.con_capa(c, px, py, t_video, cierre), que) for c, que, px, py in self.bajo(t, caja)]
        pts.sort(key=lambda q: lum(q[0]) if self.clara else -lum(q[0]))
        fondo, que = pts[min(len(pts) - 1, int(CUANTIL * (len(pts) - 1) + 0.5))]
        res = fondo
        if clase in ("cifra", "rotulo") and self.respaldo > 0:
            res = sobre(self.sombra, res, self.respaldo)
        op = self.sub_no if clase == "no_dicha" else PIE_OPACIDAD if clase == "pie" else 1.0
        if X["halo"] > 0:
            res = sobre(self.sombra, res, X["halo"] * op)
        tinta = sobre(self.ink, res, op)
        return {"clase": clase, "t": t, "razon": round(razon(tinta, res), 2), "que": que, "fondo": fondo, "lum_mundo": round(lum(fondo), 4),
                "lum_fondo": round(lum(res), 4), "caja": tuple(round(v, 1) for v in caja)}


# ---------- la medida de una maqueta ----------
def _tiempos(a, b, paso=PASO_S):
    if b <= a:
        return [(a + b) / 2.0]
    n = max(1, int((b - a) / paso))
    return [a + (b - a) * (k + 0.5) / n for k in range(n)] if n > 1 else [(a + b) / 2.0]


def medir(M3, m, formato):
    """Todas las muestras de una maqueta en un formato → [{clase, id, texto, tramo, t (del video), razon, que, …}].
    Con tramos, cada texto se mide sobre el mundo del tramo que se ve en ese segundo, con la tinta del estilo de ese
    mundo (las ventanas de tinta de la capa). Lanza M3.Falla si un mundo no resuelve. En modo pieza, []."""
    import maqueta_tramos as TR
    if M3.es_pieza(formato):
        return []
    C, of = m.get("capa") or {}, M3.oficio(m)
    if TR.es_tramos(m):
        partes = [(info["desde"], info["hasta"], info["off"], sub, "tramo %d «%s»" % (info["n"] + 1, info["id"])) for info, sub in TR.partir(m)]
    else:
        partes = [(0.0, float(m.get("duracion_s", 0) or 0), 0.0, m, None)]
    dur = float(m.get("duracion_s", 0) or 0)
    ci = C.get("cierre") or {}
    cierre = float(ci["t"]) if ci.get("t") is not None else None
    pal = [p for p in (C.get("palabras") if C.get("subs") is not False else None) or [] if isinstance(p, dict) and "text" in p and "start" in p and "end" in p]
    subs_hasta = cierre if cierre is not None and any(p["start"] >= cierre - 0.05 for p in pal) else dur + 1
    trozos = trocear([p for p in pal if p["start"] < subs_hasta], M3.normal)
    out = []
    for a, b, off, sub, tramo in partes:
        R = M3.resolver(sub, formato)
        Z = R["zona"]
        W = Mundo(M3, R, M3.capa_de(R["estilo"], of), of)

        def una(clase, ident, texto, T, caja):
            x = W.medir(clase, T - off, caja, T, cierre)
            x.update(id=ident, texto=texto, tramo=tramo, t=round(T, 2), estilo=R["estilo"], escala=R["mundo"]["escala"])
            out.append(x)
        for n, o in enumerate(C.get("cifras") or []):
            t0, t1 = max(a, float(o.get("t", 0)) + ENTRA_S), min(b, float(o.get("hasta", 0)) - SALE_S)
            if t1 <= t0:
                continue
            for clase, caja in cajas_cifra(Z, o).items():
                for T in _tiempos(t0, t1):
                    una(clase, "cifra-%d" % n, str(o.get("valor") or "") if clase == "cifra" else str(o.get("rotulo") or ""), T, caja)
        for n, o in enumerate(C.get("titulares") or []):
            t0, t1 = max(a, float(o.get("t", 0)) + (ENTRA_S if o.get("t", 0) > M3.PORTADA_T else 0)), min(b, float(o.get("hasta", 0)) - SALE_S)
            if t1 <= t0:
                continue
            for T in _tiempos(t0, t1):
                una("titular", "tit-%d" % n, str(o.get("texto") or ""), T, caja_titular(Z, o))
        if trozos:
            cs = caja_subs(Z)
            for T in _tiempos(a, min(b, subs_hasta)):
                e = estado_subs(trozos, T, subs_hasta)
                if not e:
                    continue
                if e[0] >= 1:
                    una("dicha", "subs", "", T, cs)
                if e[1] >= 1:
                    una("no_dicha", "subs", "", T, cs)
        if C.get("pie") and (not TR.es_tramos(m) or R["mundo"]["escala"] != "esquema"):   # con tramos, el pie solo sale sobre los mapas
            for T in _tiempos(a, min(b, cierre if cierre is not None else b), 2.0):
                una("pie", "pie", str(C.get("pie")), T, caja_pie(Z))
    return out


def _rachas(ts, paso=PASO_S):
    """[t, …] ordenados → [(desde, hasta)] de las rachas de muestras seguidas (a ≤ 1.5 pasos una de otra)."""
    out = []
    for t in ts:
        if out and t - out[-1][1] <= 1.5 * paso:
            out[-1][1] = t
        else:
            out.append([t, t])
    return [(a - paso / 2, b + paso / 2) for a, b in out]


ARREGLO = {
    "cifra": "mueve la cifra a una escena donde caiga sobre algo oscuro, cambia el encuadre (que bajo ella quede suelo y no una pieza clara) o la "
             "hora del mundo, o usa un estilo cuya capa le ponga respaldo (`capa.oficio.2.cifra_respaldo` en estilos.json)",
    "rotulo": "muévelo con su cifra a otra escena u otro encuadre, cambia la hora del mundo, o usa un estilo con `cifra_respaldo`",
    "dicha": "cambia el encuadre de esos segundos (que la banda del subtítulo caiga sobre suelo y no sobre una pieza clara), la hora del mundo o "
             "el estilo de ese mundo; si es del estilo, sube su `sombra_op` en `capa.oficio.2`",
    "no_dicha": "sube `sub_no` del estilo en `capa.oficio.2`, o cambia el encuadre de esos segundos",
    "titular": "mueve el titular a una escena con cielo o suelo oscuro arriba, o cambia el encuadre",
    "pie": "cambia el encuadre de esos segundos o sube `sombra_op` del estilo",
}


def resumir(muestras):
    """Las muestras de un formato → [{clase, id, texto, tramo, n, malas, minimo, mediana, que, rachas, falla}] (un renglón
    por texto y tramo): `falla` = no se lee (una cifra, un rótulo o un titular con ≥ PARTE_MALA de su ventana bajo el
    umbral; el subtítulo o el pie con una racha de ≥ RACHA_S)."""
    grupos = {}
    for x in muestras:
        grupos.setdefault((x["tramo"], x["clase"], x["id"]), []).append(x)
    out = []
    for (tramo, clase, ident), xs in grupos.items():
        U = TEXTOS[clase]["umbral"]
        xs.sort(key=lambda x: x["t"])
        malas = [x for x in xs if x["razon"] < U]
        rs = sorted(x["razon"] for x in xs)
        peor = min(xs, key=lambda x: x["razon"])
        if clase in ("dicha", "no_dicha", "pie"):
            rachas = [r for r in _rachas([x["t"] for x in malas], 2.0 if clase == "pie" else PASO_S) if r[1] - r[0] >= RACHA_S - 1e-6]
            falla = bool(rachas)
        else:
            rachas = _rachas([x["t"] for x in malas])
            falla = len(malas) >= max(1, math.ceil(PARTE_MALA * len(xs) - 1e-9)) and bool(malas)
        out.append({"clase": clase, "id": ident, "texto": xs[0]["texto"], "tramo": tramo, "n": len(xs), "malas": len(malas), "minimo": rs[0],
                    "mediana": rs[len(rs) // 2], "que": peor["que"], "rachas": [(round(a, 1), round(b, 1)) for a, b in rachas], "falla": falla,
                    "desde": xs[0]["t"], "hasta": xs[-1]["t"], "estilo": xs[0]["estilo"]})
    return out


def gates(M3, m, formatos):
    """El contraste de la capa → [(nivel, "M3D5", formato, corto, mensaje)] con nivel «falla» o «aviso» (TEXTOS); `corto`
    es el renglón de resumen. La falla va FECHADA por quien llama (maqueta3d.contraste_capa: solo con oficio ≥ 2). Un
    mundo que no resuelve no se mide (ya falla en su gate). Los segundos son los del VIDEO."""
    out = []
    for f in formatos:
        if M3.es_pieza(f):
            continue
        try:
            filas = resumir(medir(M3, m, f))
        except M3.Falla:
            continue
        except (KeyError, TypeError, ValueError, ZeroDivisionError, IndexError, AttributeError):
            continue
        for x in filas:
            if not x["falla"]:
                continue
            X = TEXTOS[x["clase"]]
            quien = X["que"] + (" «%s»" % x["texto"] if x["texto"] and x["clase"] != "pie" else "")
            donde = ", ".join("%.1f–%.1f s" % r for r in x["rachas"][:3]) + (" y %d rato(s) más" % (len(x["rachas"]) - 3) if len(x["rachas"]) > 3 else "")
            t_ver = (x["rachas"][0][0] + x["rachas"][0][1]) / 2 if x["rachas"] else x["desde"]
            corto = "%s %.1f:1 sobre %s (%s)" % (quien, x["minimo"], x["que"], "%.0f s" % t_ver)
            out.append((X["nivel"], "M3D5", f, corto,
                        "%scontraste: %s no se lee sobre %s: mide %.1f:1 en %s del video (mínimo %.1f:1; %d de %d muestras bajo el umbral; la tinta y el fondo "
                        "son los del estilo %s). Es una estimación sobre los datos, con el tono más adverso que puede quedar debajo: mira el cuadro "
                        "(maqueta3d.py cuadro … --t %.1f) y %s"
                        % ("[%s] " % x["tramo"] if x["tramo"] else "", quien, x["que"], x["minimo"], donde or "%.1f–%.1f s" % (x["desde"], x["hasta"]),
                           X["umbral"], x["malas"], x["n"], x["estilo"], t_ver, ARREGLO[x["clase"]])))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], epilog="Guía: referencias/diseno/maqueta3d.md → «El contraste de la capa». "
                                 "Exit 0 ok · 1 algún texto no se lee · 2 uso incorrecto.", formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("medir", help="la razón de contraste de cada texto de la capa sobre su fondo estimado")
    p.add_argument("maqueta")
    p.add_argument("--formato", default="ambos", choices=["9:16", "4:5", "16:9", "1:1", "ambos"])
    p.add_argument("--json", action="store_true", help="las muestras crudas (una por texto y medio segundo)")
    a = ap.parse_args()
    import maqueta3d as M3
    try:
        m = M3.cargar_json(a.maqueta)
    except (OSError, ValueError) as e:
        print("no se pudo leer %s: %s" % (a.maqueta, e)); return 2
    formatos = M3.EN3.formatos_m(m) if a.formato == "ambos" else [a.formato]
    mal, todo = 0, {}
    for f in formatos:
        try:
            ms = medir(M3, m, f)
        except M3.Falla as e:
            print("  FALLA %s %s" % e.args); return 1
        todo[f] = [dict(x, fondo=[round(v, 4) for v in x["fondo"]]) for x in ms]
        if a.json:
            continue
        print("%s · oficio %d · %d muestras" % (f, M3.oficio(m), len(ms)))
        for x in sorted(resumir(ms), key=lambda x: (x["desde"], x["clase"])):
            mal += x["falla"] and TEXTOS[x["clase"]]["nivel"] == "falla"
            print("  %s %-8s %-26s %6.1f–%-6.1f s  mín %5.2f  mediana %5.2f  (umbral %.1f; %d/%d bajo él)  sobre %s%s"
                  % ("NO" if x["falla"] else "ok", x["clase"], ("«%s»" % x["texto"][:22]) if x["texto"] else x["id"], x["desde"], x["hasta"], x["minimo"], x["mediana"],
                     TEXTOS[x["clase"]]["umbral"], x["malas"], x["n"], x["que"], " · " + x["tramo"] if x["tramo"] else ""))
    if a.json:
        print(json.dumps(todo, ensure_ascii=False))
    return 1 if mal else 0


sys.path.insert(0, AQUI)
import maqueta_escena as ESC  # noqa: E402  (las cosas con volumen y su rectángulo en pantalla)

if __name__ == "__main__":
    sys.exit(main())
