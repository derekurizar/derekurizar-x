#!/usr/bin/env python3
"""mesa_tramos.py — el render de la mesa vertical POR TRAMOS CON CACHÉ (piloto opcional; mejora m216, parte A).

Hoy `video_hf.py render` renderiza el proyecto de HyperFrames de un formato (TRABAJO/hf/<9x16|4x5>/) de una pieza: cambiar
un rótulo de una mesa rehace los ≈ 5,000 cuadros. Aquí el mismo proyecto se parte en TRAMOS (una o varias mesas seguidas),
cada tramo se renderiza como un PROYECTO DERIVADO con el render normal (`--workers 1`, EN FILA, nunca en paralelo) y los
tramos se unen sin recodificar. Cada tramo tiene una HUELLA de lo que llega al renderizador: si la huella ya está en la
caché, ese tramo no se renderiza. No se toca `armar`: todo sale, por texto, del `index.html` ENTERO ya armado.

  cortes      un tramo por mesa; las de menos de TRAMO_MIN_S se unen a la vecina; `mb` (el bucle) va con el cierre; solo se
              corta en una frontera de mesa LIMPIA (ninguna mesa a caballo y la que entra empieza en su cuadro). Los tramos
              cubren [0, N) cuadros sin huecos.
  ventana     el index.html de un tramo [a, b) (en CUADROS): los clips de la raíz recortados a la ventana, solo los hosts de
              sus mesas, los tweens cuyo destino sigue vivo y el `tl` de la raíz en tiempo ABSOLUTO detrás de un proxy (un
              timeline `main` de b−a que mueve `tl.time` de a a b con ease none; con `to`, nunca `fromTo`): la barra de progreso y un subtítulo
              partido por el corte quedan iguales por construcción. La visibilidad por cuadro de cada clip se calcula con
              la misma regla del runtime de HyperFrames (ajuste a cuadro a ≤ 0.001 cuadros) y se COMPRUEBA contra el entero.
  huella      sha1 del texto de la ventana, el HTML de sus mesas, el sha1 de cada asset que citan, las versiones de
              HyperFrames y GSAP (scripts/versiones.py), calidad, FPS, W×H y el esquema de este módulo.
  caché       hf/<fmt>/render/tramos/<huella>.mp4 y hf/<fmt>/render/tramos.json (el manifiesto actual y el anterior). El
              proyecto derivado vive en hf/<fmt>/tramos/tNN/ solo mientras se renderiza (assets enlazados, no copiados).
  unir        `ffmpeg -f concat -c:v copy`; exige el total exacto de cuadros y tiempos parejos (un cuadro cada 1/FPS).
  comparar    PSNR cuadro a cuadro de dos videos (promedio y mínimo) y la hoja de costuras: los cuadros A−1, A, A+1 de cada
              corte, lado a lado (entero | por tramos).

Se pide con `video_hf.py render TRABAJO --por-tramos` (o MESA_TRAMOS=1). Sin eso, el render es el de siempre. MESA_RENDER=0
(el doble sin render) no entra nunca a la caché. MESA_TRAMOS_GUARDAR=1 conserva los proyectos derivados (para mirarlos).

Uso:
  mesa_tramos.py cortes TRABAJO [--formato 9:16]              los tramos de un proyecto ya armado, con su huella y si están en caché
  mesa_tramos.py render TRABAJO [--formato F] [--calidad looks]   lo mismo que `video_hf.py render --por-tramos`
  mesa_tramos.py comparar A.mp4 B.mp4 [--cortes 116,256] [--hoja costuras]   PSNR y hoja de costuras
  mesa_tramos.py piloto TRABAJO [--formato 9:16] [--reusar-entero]   el piloto completo sobre una COPIA en sesiones/_piloto_tramos/
Exit 0 ok · 1 fallo · 2 uso incorrecto.
"""
import argparse
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import mesa as MS   # noqa: E402
import versiones as VS   # noqa: E402

ESQUEMA = 1            # sube cuando cambia lo que escribe `ventana` o lo que entra en la huella: invalida toda la caché
TRAMO_MIN_S = 6.0      # una mesa de menos se une a la vecina (cada render paga ≈ 5–10 s fijos de arranque)
FPS = MS.FPS
AJUSTE_CUADROS = 0.001   # el runtime de HyperFrames ajusta un inicio o un fin al cuadro si está a ≤ 0.001 cuadros (dy)
EMPUJES = (0.0, 2e-6, -2e-6, 4e-6, -4e-6)   # lo que se prueba mover el inicio (o la duración) de un host para que caiga igual
PILOTO_DIR = os.path.join(RAIZ, "sesiones", "_piloto_tramos")
# el criterio de «pasa» del piloto
PSNR_PROM_MIN, PSNR_MIN_MIN = 45.0, 40.0
CALIENTE_MAX, FRIO_MAX = 0.25, 1.35
HUELLAS_MAX = 2
NO_SE_PARTE = 3        # lo que devuelve `render_proyecto` cuando el proyecto no se puede partir: el que llama renderiza entero

RE_RAIZ = re.compile(r'^(\s*<div id="root" data-composition-id="main" data-start="0" data-duration=")([0-9.]+)(" data-width=")(\d+)(" data-height=")(\d+)(">)\s*$')
RE_CLIP = re.compile(r'^(\s*<(\w+)\s+id="([^"]+)"[^>]*?\sdata-start=")([0-9.]+)(" data-duration=")([0-9.]+)(")')
RE_DENTRO = re.compile(r'<(\w+)\b[^>]*?\sdata-start="([0-9.]+)" data-duration="([0-9.]+)"')
RE_SRC = re.compile(r'data-composition-src="compositions/([^"]+)\.html"')
RE_TWEEN = re.compile(r'^\s*tl\.\w+\("#([A-Za-z0-9_-]+)"')
RE_ASSET = re.compile(r'''assets/[^"'()\s<>]+''')
TL_ABRE = "const tl = gsap.timeline({ paused: true });"
TL_CIERRA = 'window.__timelines["main"] = tl;'
TL_CIERRA_TRAMO = 'window.__timelines["main"] = tlTramo;'


class CorteSucio(Exception):
    """Una ventana que no reproduce cuadro a cuadro lo que hace el entero: ahí no se corta (el tramo se une al vecino)."""


class FormatoDesconocido(Exception):
    """El index.html no tiene la forma que escribe `video_hf.armar`: no se parte (se renderiza entero)."""


def rel(p):
    return MS.rel(p)


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def escribir(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    os.replace(tmp, p)


def texto_de(p):
    with open(p, encoding="utf-8") as fh:
        return fh.read()


# ---------- la regla de visibilidad del runtime de HyperFrames (la versión fijada en versiones.py), en cuadros ----------
def _ajusta(x):
    """`dy` del runtime: un tiempo a ≤ 0.001 cuadros de un cuadro ES ese cuadro. Mismas operaciones y mismo orden (doble
    precisión): un tiempo de 4 decimales cae justo en el filo (116.001 cuadros) y lo decide el último bit."""
    o = x * FPS
    i = math.floor(o + 0.5)
    return i / FPS if abs(o - i) <= AJUSTE_CUADROS else x


def _casi(a, b):
    return abs(a - b) <= 4 * sys.float_info.epsilon * max(1.0, abs(a), abs(b))


def _visible(t, ini, fin):
    return (t >= ini or _casi(t, ini)) and t < fin and not _casi(t, fin)


def cuadros_de(ini, fin, n):
    """Los cuadros [u, v) de [0, n) en que el runtime enseña un clip que va de `ini` a `fin` segundos → (u, v); (0, 0) si
    ninguno. El cuadro k se pide en el tiempo k/FPS."""
    ini, fin = _ajusta(ini), _ajusta(fin)
    u = max(0, int(math.floor(ini * FPS)) - 2)
    tope = u + 6
    while u < tope and not _visible(u / FPS, ini, fin):
        u += 1
    if u >= tope or u >= n:
        return (0, 0)
    v = max(u, int(math.floor(fin * FPS)) - 2)
    while v < n and _visible(v / FPS, ini, fin):
        v += 1
    v = min(v, n)
    return (u, v) if v > u else (0, 0)


def _corta(par, a, b):
    """(u, v) ∩ [a, b), en cuadros de la ventana → (u−a, v−a); (0, 0) si no se tocan."""
    u, v = max(par[0], a), min(par[1], b)
    return (u - a, v - a) if v > u else (0, 0)


# ---------- leer el index.html entero ----------
def analizar(index_html, mesas_html=None):
    """El index.html que escribe `video_hf.armar`, por texto → E: las líneas, la raíz (D, W, H), los N cuadros, cada clip de
    la raíz con los cuadros [u, v) en que se ve y, con `mesas_html` ({id: html de compositions/<id>.html}), los clips de
    dentro de cada mesa (con los suyos). Lanza FormatoDesconocido si el archivo no tiene esa forma."""
    L = index_html.split("\n")
    i_raiz = next((i for i, x in enumerate(L) if RE_RAIZ.match(x)), None)
    i_tl0 = next((i for i, x in enumerate(L) if x.strip() == TL_ABRE), None)
    i_tl1 = next((i for i, x in enumerate(L) if x.strip() == TL_CIERRA), None)
    if i_raiz is None or i_tl0 is None or i_tl1 is None or not i_raiz < i_tl0 < i_tl1:
        raise FormatoDesconocido("el index.html no trae la raíz `main`, su `tl` o su registro como los escribe video_hf.armar")
    i_fin = next((i for i in range(i_raiz + 1, i_tl0) if L[i].strip() == "</div>" and "<script>" in L[i + 1]), None)
    if i_fin is None:
        raise FormatoDesconocido("no se encontró el cierre de la raíz antes del <script> del timeline")
    m = RE_RAIZ.match(L[i_raiz])
    D, W, H = float(m.group(2)), int(m.group(4)), int(m.group(6))
    N = int(math.floor(D * FPS + 0.5))
    clips = []
    for i in range(i_raiz + 1, i_fin):
        c = RE_CLIP.match(L[i])
        if L[i].count('data-start="') != (1 if c else 0):
            raise FormatoDesconocido("la línea %d de la raíz trae un data-start que no es el de su primera etiqueta" % (i + 1))
        if not c:
            continue
        src = RE_SRC.search(L[i][:c.end()])
        ini, dur = float(c.group(4)), float(c.group(6))
        clip = {"i": i, "id": c.group(3), "ini": ini, "dur": dur, "dur_txt": c.group(6), "host": bool(src), "audio": c.group(2) == "audio",
                "bucle": c.group(3) == "mb"}
        clip["u"], clip["v"] = cuadros_de(ini, ini + dur, N)
        if src:
            if src.group(1) != clip["id"]:
                raise FormatoDesconocido("el host %s apunta a compositions/%s.html" % (clip["id"], src.group(1)))
            clip["dentro"] = []
            html = (mesas_html or {}).get(clip["id"])
            if html is not None:
                ds = list(RE_DENTRO.finditer(html))
                if len(ds) != html.count('data-start="'):
                    raise FormatoDesconocido("compositions/%s.html trae un data-start con otra forma" % clip["id"])
                for d in ds:
                    xi, xd = max(0.0, float(d.group(2))), float(d.group(3))
                    r = ini + xi
                    clip["dentro"].append({"ini": xi, "dur": xd, "video": d.group(1) in ("video", "audio"),
                                           "uv": _corta(cuadros_de(r, r + xd, N), clip["u"], clip["v"]) if clip["v"] > clip["u"] else (0, 0)})
        clips.append(clip)
    hosts = [c for c in clips if c["host"]]
    if not hosts:
        raise FormatoDesconocido("la raíz no tiene ninguna mesa (data-composition-src)")
    return {"L": L, "i_raiz": i_raiz, "i_fin": i_fin, "i_tl0": i_tl0, "i_tl1": i_tl1, "D": D, "W": W, "H": H, "N": N, "clips": clips,
            "hosts": sorted(hosts, key=lambda c: (c["ini"], c["i"])), "con_mesas": mesas_html is not None}


def analizar_proyecto(P):
    """El proyecto de un formato ya armado (TRABAJO/hf/<fmt>/) → E, con el HTML de cada mesa en E["mesas_html"]."""
    idx = texto_de(os.path.join(P, "index.html"))
    mesas_html = {m: texto_de(os.path.join(P, "compositions", m + ".html")) for m in RE_SRC.findall(idx)}
    E = analizar(idx, mesas_html)
    E["mesas_html"] = mesas_html
    return E


# ---------- los cortes ----------
def cortes(mesas, minimo=None, total=None):
    """Los tramos de un proyecto → [{"a", "b", "mesas": [id…]}] en CUADROS, cubriendo [0, N) sin huecos. `mesas` es el E de
    `analizar` o una lista de mesas ({"id", "ini", "fin"} en segundos: las de `resolver_v`, o los hosts). Un tramo por mesa;
    solo se corta en una frontera LIMPIA (ninguna mesa se ve a los dos lados del corte y la que entra empieza en su primer
    cuadro, no entre dos cuadros); `mb` (el bucle) nunca abre tramo: va con el cierre; y un tramo de menos de `minimo`
    segundos (TRAMO_MIN_S) se une a su vecino más corto."""
    minimo = TRAMO_MIN_S if minimo is None else minimo
    if isinstance(mesas, dict):
        hosts, N = mesas["hosts"], mesas["N"]
    else:
        N = int(math.floor((total if total is not None else max(M["fin"] for M in mesas)) * FPS + 0.5))
        hosts = []
        for M in sorted(mesas, key=lambda M: M["ini"]):
            u, v = cuadros_de(M["ini"], M["fin"], N)
            hosts.append({"id": M["id"], "ini": M["ini"], "u": u, "v": v, "bucle": M["id"] == "mb" or bool(M.get("_bucle"))})
    hosts = [h for h in hosts if h["v"] > h["u"]]
    lim = [0]
    for k, h in enumerate(hosts):
        A = h["u"]
        if k == 0 or h.get("bucle") or A <= lim[-1] or A >= N:
            continue
        a_caballo = any(x["u"] < A < x["v"] for x in hosts)
        en_su_cuadro = (A / FPS - h["ini"]) * FPS <= AJUSTE_CUADROS * 1.5   # empieza en A (o un pelo después): no entre dos cuadros
        if not a_caballo and en_su_cuadro:
            lim.append(A)
    lim.append(N)
    tr = [[lim[k], lim[k + 1]] for k in range(len(lim) - 1)]
    while len(tr) > 1:
        k = next((k for k, (a, b) in enumerate(tr) if (b - a) / FPS < minimo), None)
        if k is None:
            break
        j = 1 if k == 0 else k - 1 if k == len(tr) - 1 else (k - 1 if tr[k - 1][1] - tr[k - 1][0] <= tr[k + 1][1] - tr[k + 1][0] else k + 1)
        lo, hi = min(k, j), max(k, j)
        tr[lo:hi + 1] = [[tr[lo][0], tr[hi][1]]]
    return [{"a": a, "b": b, "mesas": [h["id"] for h in hosts if h["u"] < b and h["v"] > a]} for a, b in tr]


# ---------- la ventana de un tramo ----------
def _seis(x):
    return "%.6f" % x


def _host_en_ventana(c, a, b):
    """El inicio y la duración (texto, 6 decimales) de un host dentro de la ventana [a, b): conserva dónde cae respecto de la
    rejilla de cuadros (el timeline de la mesa corre igual) y se comprueba, con la regla del runtime, que el host y cada
    clip de dentro se ven en los MISMOS cuadros que en el entero; si no, se prueba a empujarlo unas millonésimas."""
    if c["u"] < a or c["v"] > b:
        raise CorteSucio("la mesa %s se ve a los dos lados del corte" % c["id"])
    n, base = b - a, c["ini"] - a / FPS
    quiero = (c["u"] - a, c["v"] - a)
    for e1 in EMPUJES:
        st = _seis(max(0.0, base + e1))
        s1 = float(st)
        for e2 in EMPUJES:
            dt = c["dur_txt"] if e2 == 0 else _seis(c["dur"] + e2)
            if cuadros_de(s1, s1 + float(dt), n) != quiero:
                continue
            if all(_corta(cuadros_de(s1 + x["ini"], s1 + x["ini"] + x["dur"], n), quiero[0], quiero[1]) == x["uv"] for x in c["dentro"]):
                return st, dt
    raise CorteSucio("la mesa %s no cae en los mismos cuadros dentro de la ventana [%d, %d)" % (c["id"], a, b))


RE_TWEEN_T = re.compile(r'^\s*tl\.(to|from|fromTo|set)\("#([A-Za-z0-9_-]+)",\s*(.*),\s*([0-9.]+)\);\s*$')
NO_SON_PROPIEDADES = ("duration", "ease", "yoyo", "repeat", "repeatDelay", "immediateRender", "delay", "overwrite", "stagger", "lazy")
ROCE_REDONDEO_S = 0.002   # dos tweens del mismo destino que se pisan esto o menos: es el redondeo a milésimas, no una intención


def leer_tween(linea):
    """Una línea `tl.to|fromTo|set("#id", {…}, POS);` de la raíz → {"id", "metodo", "ini", "dur", "fin", "props", "lineal"},
    o None si no tiene esa forma."""
    m = RE_TWEEN_T.match(linea)
    if not m:
        return None
    limpio = re.sub(r'"[^"]*"', '""', m.group(3))   # sin cadenas: "rgba(0,0,0,0)" no confunde las claves
    hasta = limpio[limpio.rfind("{"):]              # los vars de destino (en un fromTo, el segundo objeto)
    dur = re.search(r"\bduration:\s*([0-9.]+)", hasta)
    rep = re.search(r"\brepeat:\s*(\d+)", hasta)
    d = 0.0 if m.group(1) == "set" else (float(dur.group(1)) if dur else 0.5) * (1 + (int(rep.group(1)) if rep else 0))
    ini = float(m.group(4))
    return {"id": m.group(2), "metodo": m.group(1), "ini": ini, "dur": d, "fin": ini + d,
            "props": {k for k in re.findall(r"(?:^|[{,])\s*([A-Za-z_]\w*)\s*:", limpio) if k not in NO_SON_PROPIEDADES},
            "lineal": m.group(1) == "fromTo" and not rep and 'ease:"none"' in m.group(3) and bool(dur), "dur_txt": dur.group(1) if dur else None}


def sin_roces(L, idx, a, b):
    """HyperFrames deja igual, se llegue como se llegue a un cuadro, dos tweens del mismo destino que se pisan (gana el que
    empieza después); detrás del proxy el `tl` de la raíz es GSAP a secas, que al avanzar cuadro a cuadro deja ganar al
    que TERMINA después. Aquí se buscan esos roces dentro de la ventana: el de redondeo (el fromTo lineal de la barra del
    último acto termina una milésima después del `set` que la vacía para el bucle) se quita recortando el primero hasta
    donde empieza el segundo; cualquier otro hace la ventana irreproducible (CorteSucio). `idx` son las líneas de tweens
    que siguen vivas; `L` se corrige en su sitio."""
    por_id = {}
    for i in idx:
        t = leer_tween(L[i])
        if t is None:
            raise FormatoDesconocido("una línea del timeline de la raíz no es un tween con destino por id: %s" % L[i].strip()[:80])
        t["i"] = i
        por_id.setdefault(t["id"], []).append(t)
    for ts in por_id.values():
        for x in ts:
            for y in ts:
                if x is y or not (x["props"] & y["props"]) or x["dur"] <= 0:
                    continue
                pisa = (x["ini"] < y["ini"] < x["fin"] - 1e-9) or (x["ini"] == y["ini"] and y["dur"] > 0 and x["i"] < y["i"])
                if not pisa or y["ini"] >= b / FPS or x["fin"] <= a / FPS:   # no se pisan, o se pisan fuera de esta ventana
                    continue
                if x["lineal"] and x["fin"] - y["ini"] <= ROCE_REDONDEO_S and y["ini"] > x["ini"]:
                    nueva = "%.3f" % (y["ini"] - x["ini"])
                    L[x["i"]] = L[x["i"]].replace("duration:" + x["dur_txt"], "duration:" + nueva, 1)
                    x["dur"], x["fin"], x["dur_txt"] = float(nueva), x["ini"] + float(nueva), nueva
                else:
                    raise CorteSucio("dos tweens de #%s se pisan en %s entre %.3f y %.3f s: detrás del proxy no saldría igual que en el entero"
                                     % (x["id"], "/".join(sorted(x["props"] & y["props"])), y["ini"], x["fin"]))


def lineas_proxy(a, b):
    """El JavaScript que deja el `tl` de la raíz en tiempo ABSOLUTO detrás de un proxy: `tl` se pone en el cuadro a y un
    timeline `main` de b−a cuadros lo lleva hasta b con ease none. Va con `to` y NO con `fromTo`: el `startAt` de un fromTo
    se revierte al tiempo de antes (0) cuando el tween se inicia, `tl` vuelve a cero y los `fromTo` que aún no empiezan
    pierden su estado inicial (la barra de progreso salía llena en los actos que no han llegado; scripts/pruebas/mesa_tramos.py
    «proxy» lo vigila con GSAP en node)."""
    return ["// tramo [%d, %d): `tl` sigue en tiempo absoluto y `main` lo mueve de %d/%d s a %d/%d s" % (a, b, a, FPS, b, FPS),
            "tl.time(%d / %d);" % (a, FPS),
            "const tlTramo = gsap.timeline({ paused: true });",
            'tlTramo.to(tl, { time: %d / %d, duration: %d / %d, ease: "none" }, 0);' % (b, FPS, b - a, FPS),
            TL_CIERRA_TRAMO]


def _ventana(E, a, b):
    """→ (texto del index.html de la ventana, [id de sus mesas]). Lanza CorteSucio si no se puede reproducir igual."""
    if not 0 <= a < b <= E["N"]:
        raise ValueError("ventana [%s, %s) fuera de [0, %d)" % (a, b, E["N"]))
    L, n = list(E["L"]), b - a
    fuera, mesas = set(), []
    for c in E["clips"]:
        u, v = _corta((c["u"], c["v"]), a, b)
        if c["audio"] or v <= u:   # el audio guía no entra nunca al render: `montar` pone la mezcla
            fuera.add(c["i"])
            continue
        if c["host"]:
            st, dt = _host_en_ventana(c, a, b)
            mesas.append(c["id"])
        else:   # un clip de la raíz solo se enciende y se apaga: va en la rejilla, en los cuadros exactos en que se ve
            st, dt = _seis(u / FPS), _seis((v - u) / FPS)
            if cuadros_de(float(st), float(st) + float(dt), n) != (u, v):
                raise CorteSucio("el clip %s no cae en los mismos cuadros dentro de la ventana [%d, %d)" % (c["id"], a, b))
        m = RE_CLIP.match(L[c["i"]])
        L[c["i"]] = m.group(1) + st + m.group(5) + dt + m.group(7) + L[c["i"]][m.end():]
    vivos = set()
    for i in range(E["i_raiz"] + 1, E["i_fin"]):
        if i not in fuera:
            vivos.update(re.findall(r'\sid="([^"]+)"', L[i]))
    quedan = []
    for i in range(E["i_tl0"] + 1, E["i_tl1"]):
        t = RE_TWEEN.match(L[i])
        if t and t.group(1) not in vivos:   # su destino no está en esta ventana (un tween sin destino solo ensucia la huella)
            fuera.add(i)
        elif L[i].strip():
            quedan.append(i)
    sin_roces(L, quedan, a, b)
    m = RE_RAIZ.match(L[E["i_raiz"]])
    dur = math.floor(n / FPS * 1e6) / 1e6   # hacia abajo: nunca un cuadro de más por el redondeo
    L[E["i_raiz"]] = m.group(1) + _seis(dur) + m.group(3) + m.group(4) + m.group(5) + m.group(6) + m.group(7)
    sangria = L[E["i_tl1"]][:len(L[E["i_tl1"]]) - len(L[E["i_tl1"]].lstrip())]
    L[E["i_tl1"]] = "\n".join(sangria + x for x in lineas_proxy(a, b))
    return "\n".join(x for i, x in enumerate(L) if i not in fuera), mesas


def ventana(index_html, a, b, mesas_html=None):
    """El index.html de la ventana [a, b) (CUADROS) de un index.html entero (su texto, o el E de `analizar`): cada
    data-start/data-duration de la raíz recortado a la ventana (6 decimales), solo los hosts de sus mesas, los tweens cuyo
    destino sigue vivo y el `tl` en tiempo absoluto detrás de un proxy `main`. Con `mesas_html` también se comprueba que
    los clips de dentro de cada mesa caen en los mismos cuadros. Lanza CorteSucio si ahí no se puede cortar."""
    E = index_html if isinstance(index_html, dict) else analizar(index_html, mesas_html)
    return _ventana(E, a, b)[0]


def clips_de_ventana(texto, mesas_html=None):
    """Los clips de una ventana ya escrita, con los cuadros en que el runtime los enseña → {id: (u, v)} (cuadros de la
    ventana); los de dentro de una mesa, como "<mesa>/<k>". Lo usa la prueba para comparar con el entero."""
    E = analizar(texto.replace(TL_CIERRA_TRAMO, TL_CIERRA), mesas_html)
    out = {}
    for c in E["clips"]:
        out[c["id"]] = (c["u"], c["v"])
        for k, x in enumerate(c.get("dentro") or []):
            out["%s/%d" % (c["id"], k)] = x["uv"]
    return out


def tramos_de(E, minimo=None):
    """Los tramos de un proyecto con su ventana ya escrita → [{"n", "a", "b", "mesas", "texto"}]. Un corte que no se puede
    reproducir igual (CorteSucio) se quita: el tramo se une al anterior (y al final queda, si hiciera falta, uno solo)."""
    tr = [[c["a"], c["b"]] for c in cortes(E, minimo)]
    unidos = []
    while True:
        out, mala = [], None
        for k, (a, b) in enumerate(tr):
            try:
                txt, mesas = _ventana(E, a, b)
            except CorteSucio as ex:
                mala = (k, str(ex))
                break
            out.append({"n": k + 1, "a": a, "b": b, "mesas": mesas, "texto": txt})
        if mala is None:
            break
        k = mala[0]
        if len(tr) == 1:
            raise CorteSucio("ni el proyecto entero se reproduce como una sola ventana: %s" % mala[1])
        lo = k - 1 if k > 0 else 0
        unidos.append(mala[1])
        tr[lo:lo + 2] = [[tr[lo][0], tr[lo + 1][1]]]
    E["unidos"] = unidos
    return out


# ---------- la huella ----------
_SHA = {}


def sha1_archivo(p):
    """sha1 del contenido (con memoria por ruta, tamaño y fecha: un clip de video no se lee dos veces en una corrida)."""
    try:
        st = os.stat(p)
    except OSError:
        return "falta"
    k = (os.path.realpath(p), st.st_size, st.st_mtime_ns)
    if k not in _SHA:
        h = hashlib.sha1()
        with open(p, "rb") as fh:
            for trozo in iter(lambda: fh.read(1 << 20), b""):
                h.update(trozo)
        _SHA[k] = h.hexdigest()
    return _SHA[k]


def assets_de(P, tramo, mesas_html):
    """Los archivos de assets/ que cita un tramo (su ventana y sus mesas), relativos al proyecto, en orden. Un módulo de
    assets/vendor/<carpeta>/ trae su carpeta entera (three.module.js importa three.core.js)."""
    citas = set()
    for txt in [tramo["texto"]] + [mesas_html[m] for m in tramo["mesas"]]:
        for r in RE_ASSET.findall(txt):
            citas.add(r.split("?")[0].split("#")[0])
    for r in list(citas):
        partes = r.split("/")
        if len(partes) > 3 and partes[1] == "vendor":
            d = os.path.join(P, *partes[:3])
            if os.path.isdir(d):
                for raiz, _, fs in os.walk(d):
                    for f in fs:
                        citas.add(os.path.relpath(os.path.join(raiz, f), P).replace(os.sep, "/"))
    return sorted(citas)


def huella(tramo, P, mesas_html, calidad, ancho, alto):
    """sha1 de TODO lo que llega al renderizador para un tramo: la ventana, el HTML de sus mesas, el contenido de cada asset
    que citan, las versiones de HyperFrames y GSAP, la calidad, FPS, W×H y el esquema de este módulo."""
    h = hashlib.sha1()

    def mas(*xs):
        for x in xs:
            h.update(str(x).encode("utf-8"))
            h.update(b"\0")
    mas("mesa_tramos", ESQUEMA, VS.HF_VERSION, VS.GSAP_VERSION, calidad, FPS, ancho, alto, tramo["b"] - tramo["a"])
    mas(tramo["texto"])
    for m in tramo["mesas"]:
        mas(m, mesas_html[m])
    for r in assets_de(P, tramo, mesas_html):
        mas(r, sha1_archivo(os.path.join(P, r)))
    return h.hexdigest()


# ---------- el render de un tramo ----------
def paquetes(ruta):
    """Los tiempos (pts, en orden) de los cuadros de un video, sin decodificarlo → [segundos]; [] si no se puede leer."""
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", ruta],
                       capture_output=True, text=True)
    out = []
    for x in r.stdout.split():
        try:
            out.append(float(x.strip(",")))
        except ValueError:
            pass
    return sorted(out)


def cuadros(ruta):
    return len(paquetes(ruta)) if os.path.exists(ruta) else -1


def ms_del_render(ruta_log):
    """Lo que HyperFrames dice que tardó ese render, sin la espera del candado (totalElapsedMs del registro), o None."""
    try:
        x = re.findall(r'"totalElapsedMs":(\d+)', texto_de(ruta_log))
    except (OSError, UnicodeDecodeError):
        return None
    return int(x[-1]) if x else None


def espero_candado(ruta_log):
    """¿Ese render pasó tiempo en fila detrás de otro? (HyperFrames deja un render a la vez por usuario y lo dice en su
    registro): su tiempo de reloj incluye la espera y no sirve para comparar."""
    try:
        return "Waiting for another render" in texto_de(ruta_log)
    except (OSError, UnicodeDecodeError):
        return False


def render_tramo(P, tramo, mesas_html, calidad, destino, limite=None):
    """Renderiza UN tramo: su proyecto derivado en P/tramos/tNN/ (la ventana, sus mesas y los assets que citan, enlazados),
    el render normal de HyperFrames con UN proceso y su límite de tiempo, y el mp4 a `destino` (la caché). Comprueba que
    salgan los b−a cuadros. → (ok, segundos, mensaje). El proyecto derivado se borra si salió bien. `limite` (segundos):
    `render_proyecto` pasa el del video ENTERO, porque un tramo puede pasar minutos en fila detrás del render de otra
    sesión (HyperFrames deja uno a la vez por usuario) y el reloj del límite corre también mientras espera."""
    n = tramo["b"] - tramo["a"]
    Pt = os.path.join(P, "tramos", "t%02d" % tramo["n"])
    shutil.rmtree(Pt, ignore_errors=True)
    os.makedirs(os.path.join(Pt, "compositions"))
    os.makedirs(os.path.join(Pt, "render"))
    with open(os.path.join(Pt, "index.html"), "w", encoding="utf-8") as fh:
        fh.write(tramo["texto"])
    for m in tramo["mesas"]:
        MS.enlazar(os.path.join(P, "compositions", m + ".html"), os.path.join(Pt, "compositions", m + ".html"))
    for r in assets_de(P, tramo, mesas_html):
        if os.path.exists(os.path.join(P, r)):
            MS.enlazar(os.path.join(P, r), os.path.join(Pt, r))
    if os.path.exists(os.path.join(P, "hyperframes.json")):
        shutil.copy(os.path.join(P, "hyperframes.json"), os.path.join(Pt, "hyperframes.json"))
    meta = leer(os.path.join(P, "meta.json")) if os.path.exists(os.path.join(P, "meta.json")) else {"id": "mesa", "name": "mesa"}
    escribir(os.path.join(Pt, "meta.json"), {"id": "%s-t%02d" % (meta.get("id"), tramo["n"]), "name": "%s · tramo %d" % (meta.get("name"), tramo["n"])})
    registro = os.path.join(os.path.dirname(destino), "t%02d.log" % tramo["n"])
    limite = limite or MS.limite_render(n / FPS)
    t0 = time.monotonic()
    rc, vencido = MS.render_hf(Pt, ["--quality", calidad, "--workers", "1", "-o", "render/tramo.mp4"], limite, registro)
    seg = time.monotonic() - t0
    out = os.path.join(Pt, "render", "tramo.mp4")
    if vencido:
        return False, seg, MS.texto_limite("el render del tramo %d" % tramo["n"], limite, n / FPS, registro)
    if rc or not os.path.exists(out):
        return False, seg, "el render del tramo %d falló (hyperframes %s; %s)" % (tramo["n"], VS.HF_VERSION, rel(registro))
    hay = cuadros(out)
    if hay != n:
        return False, seg, "el tramo %d salió con %d cuadros y son %d (%s)" % (tramo["n"], hay, n, rel(out))
    os.replace(out, destino)
    if os.environ.get("MESA_TRAMOS_GUARDAR") != "1":
        shutil.rmtree(Pt, ignore_errors=True)
        try:
            os.rmdir(os.path.join(P, "tramos"))
        except OSError:
            pass
    return True, seg, ""


def unir(partes, destino, total):
    """Une los tramos en orden SIN recodificar (`ffmpeg -f concat -c:v copy`) → `destino`. Exige el total exacto de
    cuadros y que los tiempos queden parejos (un cuadro cada 1/FPS, sin huecos ni cuadros encimados en las costuras).
    → (ok, mensaje)."""
    lista = destino + ".lista.txt"
    with open(lista, "w", encoding="utf-8") as fh:
        fh.write("".join("file '%s'\n" % os.path.abspath(p).replace("'", "'\\''") for p in partes))
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lista, "-map", "0:v", "-c:v", "copy", "-an",
                        "-movflags", "+faststart", destino], capture_output=True, text=True)
    os.remove(lista)
    if r.returncode:
        return False, "ffmpeg no pudo unir los tramos: %s" % r.stderr.strip()[-300:]
    pts = paquetes(destino)
    if len(pts) != total:
        return False, "el video unido tiene %d cuadros y el plano pide %d" % (len(pts), total)
    saltos = [k for k in range(1, len(pts)) if abs(pts[k] - pts[k - 1] - 1.0 / FPS) > 0.002]
    if saltos:
        return False, "los tiempos del video unido no van parejos en %d cuadro(s) (el primero, el %d)" % (len(saltos), saltos[0])
    return True, ""


def plan(P, calidad):
    """El plan de un proyecto ya armado → (E, tramos): cada tramo con su `huella`, su `archivo` de la caché y `hay`."""
    E = analizar_proyecto(P)
    tr = tramos_de(E)
    cache = os.path.join(P, "render", "tramos")
    for t in tr:
        t["huella"] = huella(t, P, E["mesas_html"], calidad, E["W"], E["H"])
        t["archivo"] = os.path.join(cache, t["huella"] + ".mp4")
        t["hay"] = os.path.exists(t["archivo"]) and cuadros(t["archivo"]) == t["b"] - t["a"]
    return E, tr


def render_proyecto(P, calidad="looks", decir=print):
    """El render POR TRAMOS de un proyecto ya armado (TRABAJO/hf/<fmt>/) → código de salida (0 ok · 1 falló un render o la
    unión · NO_SE_PARTE si el proyecto no tiene la forma que se sabe partir: el que llama renderiza entero). Deja
    render/video.mp4 (lo mismo que el render entero), render/tramos/<huella>.mp4 por tramo y render/tramos.json. Los
    tramos que faltan se renderizan EN FILA con un proceso; los que ya están en la caché no se tocan."""
    try:
        E, tr = plan(P, calidad)
    except (FormatoDesconocido, CorteSucio) as ex:
        print("AVISO el proyecto no se puede partir en tramos (%s): va el render de siempre" % ex, file=sys.stderr)
        return NO_SE_PARTE
    cache = os.path.join(P, "render", "tramos")
    os.makedirs(cache, exist_ok=True)
    fm = os.path.join(P, "render", "tramos.json")
    previo = leer(fm) if os.path.exists(fm) else {}
    t0, hechos = time.monotonic(), 0
    for t in tr:
        t["segundos"], t["hf_ms"], t["espero"] = 0.0, None, False
        if t["hay"]:
            decir("  tramo %d/%d [%d, %d) %s: en caché (%s)" % (t["n"], len(tr), t["a"], t["b"], "+".join(t["mesas"]), t["huella"][:10]))
            continue
        ok, seg, msg = render_tramo(P, t, E["mesas_html"], calidad, t["archivo"], MS.limite_render(E["N"] / FPS))
        t["segundos"], t["hf_ms"] = round(seg, 1), ms_del_render(os.path.join(cache, "t%02d.log" % t["n"]))
        t["espero"] = espero_candado(os.path.join(cache, "t%02d.log" % t["n"]))
        if not ok:
            print("FALLA " + msg, file=sys.stderr)
            return 1
        hechos += 1
        decir("  tramo %d/%d [%d, %d) %s: renderizado en %.0f s (%s)" % (t["n"], len(tr), t["a"], t["b"], "+".join(t["mesas"]), seg, t["huella"][:10]))
    ok, msg = unir([t["archivo"] for t in tr], os.path.join(P, "render", "video.mp4"), E["N"])
    if not ok:
        print("FALLA " + msg, file=sys.stderr)
        return 1
    actual = {"fecha": time.strftime("%Y-%m-%d %H:%M:%S"), "esquema": ESQUEMA, "hyperframes": VS.HF_VERSION, "calidad": calidad, "fps": FPS,
              "ancho": E["W"], "alto": E["H"], "cuadros": E["N"], "renderizados": hechos, "segundos": round(time.monotonic() - t0, 1),
              "unidos": E.get("unidos") or [],
              "tramos": [{"n": t["n"], "a": t["a"], "b": t["b"], "mesas": t["mesas"], "huella": t["huella"], "renderizado": not t["hay"],
                          "segundos": t["segundos"], "hf_ms": t["hf_ms"], "espero": t["espero"]} for t in tr]}
    ant = previo.get("actual")
    if ant and [x["huella"] for x in ant.get("tramos", [])] == [t["huella"] for t in tr]:
        ant = previo.get("anterior")   # nada cambió: el anterior sigue siendo el de antes (para volver atrás sin render)
    escribir(fm, {"actual": actual, "anterior": ant})
    vivas = {x["huella"] for m in (actual, ant) if m for x in m.get("tramos", [])}
    for f in os.listdir(cache):   # la caché guarda lo del manifiesto actual y lo del anterior; lo demás se va
        if f.endswith(".mp4") and f[:-4] not in vivas:
            os.remove(os.path.join(cache, f))
    decir("render por tramos: %d tramo(s), %d renderizado(s) y %d de la caché, %d cuadros en %.0f s → %s"
          % (len(tr), hechos, len(tr) - hechos, E["N"], time.monotonic() - t0, rel(os.path.join(P, "render", "video.mp4"))))
    return 0


# ---------- comparar dos videos ----------
def comparar(ent, tra, cortes_=None, hoja=None):
    """PSNR cuadro a cuadro de dos videos (`ffmpeg -lavfi psnr`) → {"cuadros_a", "cuadros_b", "psnr_prom", "psnr_min",
    "peor_cuadro", "bajo_40", "costuras": [{"cuadro", "psnr": [A−1, A, A+1]}], "hojas": [jpg…]}. Un cuadro idéntico (inf)
    cuenta como 100 dB. Con `cortes_` (cuadros) y `hoja` (ruta sin extensión) escribe la hoja de costuras: una fila por
    corte con los cuadros A−1, A, A+1 del primero (izquierda) y del segundo (derecha), 5 cortes por hoja."""
    tmp = (hoja or ent) + ".cmp"
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.abspath(ent), "-i", os.path.abspath(tra), "-lavfi",
                    "[0:v]setpts=N/%d/TB[a];[1:v]setpts=N/%d/TB[b];[a][b]psnr=stats_file=psnr.log" % (FPS, FPS), "-f", "null", "-"], cwd=tmp, check=True)
    ps = []
    for linea in texto_de(os.path.join(tmp, "psnr.log")).splitlines():
        m = re.search(r"psnr_avg:(\S+)", linea)
        if m:
            ps.append(100.0 if m.group(1) == "inf" else min(100.0, float(m.group(1))))
    out = {"cuadros_a": cuadros(ent), "cuadros_b": cuadros(tra), "comparados": len(ps),
           "psnr_prom": round(sum(ps) / len(ps), 2) if ps else None, "psnr_min": round(min(ps), 2) if ps else None,
           "peor_cuadro": ps.index(min(ps)) if ps else None, "bajo_40": sum(1 for x in ps if x < PSNR_MIN_MIN),
           "peores": sorted(((round(x, 2), k) for k, x in enumerate(ps)))[:8], "costuras": [], "hojas": []}
    cs = [A for A in (cortes_ or []) if 0 < A < len(ps)]
    for A in cs:
        out["costuras"].append({"cuadro": A, "psnr": [round(ps[k], 2) if 0 <= k < len(ps) else None for k in (A - 1, A, A + 1)]})
    if cs and hoja:
        sel = "+".join("eq(n\\,%d)" % k for A in cs for k in (A - 1, A, A + 1))
        for nombre, v in (("e", ent), ("t", tra)):
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.abspath(v), "-vf", "select='%s',setpts=N/%d/TB,scale=216:-2" % (sel, FPS),
                            "-r", str(FPS), "%s_%%03d.png" % nombre], cwd=tmp, check=True)
        for pag in range(0, len(cs), 5):
            filas = len(cs[pag:pag + 5])
            jpg = "%s_%d.jpg" % (hoja, pag // 5 + 1)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-start_number", str(pag * 3 + 1), "-i", "e_%03d.png", "-start_number", str(pag * 3 + 1),
                            "-i", "t_%03d.png", "-filter_complex",
                            "[0:v]tile=3x%d:nb_frames=%d[e];[1:v]tile=3x%d:nb_frames=%d[t];[e]pad=iw+24:ih:0:0:color=white[e2];[e2][t]hstack" % (filas, filas * 3, filas, filas * 3),
                            "-frames:v", "1", "-q:v", "3", os.path.abspath(jpg)], cwd=tmp, check=True)
            out["hojas"].append(jpg)
    shutil.rmtree(tmp, ignore_errors=True)
    return out


# ---------- comandos ----------
def proyecto_de(trabajo, formato):
    return os.path.join(os.path.abspath(trabajo), "hf", formato.replace(":", "x"))


def cmd_cortes(a):
    P = proyecto_de(a.trabajo, a.formato)
    if not os.path.exists(os.path.join(P, "index.html")):
        return MS.falla("falta el proyecto: video_hf.py proyecto %s --formato %s" % (rel(a.trabajo), a.formato))
    try:
        E, tr = plan(P, a.calidad)
    except (FormatoDesconocido, CorteSucio) as ex:
        return MS.falla("el proyecto no se puede partir en tramos: %s" % ex)
    for t in tr:
        print("tramo %2d  [%5d, %5d)  %6.2f s  %-9s %s  %s" % (t["n"], t["a"], t["b"], (t["b"] - t["a"]) / FPS, "en caché" if t["hay"] else "falta",
                                                             t["huella"][:10], "+".join(t["mesas"])))
    for u in E.get("unidos") or []:
        print("  unido (ahí no se corta): %s" % u)
    print("%d tramo(s) · %d cuadros · %d en caché" % (len(tr), E["N"], sum(1 for t in tr if t["hay"])))
    return 0


def cmd_render(a):
    P = proyecto_de(a.trabajo, a.formato)
    if not os.path.exists(os.path.join(P, "index.html")):
        return MS.falla("falta el proyecto: video_hf.py proyecto %s --formato %s" % (rel(a.trabajo), a.formato))
    return subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video_hf.py"), "render", os.path.abspath(a.trabajo), "--formato", a.formato,
                           "--calidad", a.calidad, "--por-tramos"]).returncode


def cmd_comparar(a):
    cs = [int(x) for x in a.cortes.split(",") if x.strip()] if a.cortes else []
    r = comparar(a.a, a.b, cs, a.hoja)
    print(json.dumps(r, ensure_ascii=False, indent=1))
    return 0 if r["cuadros_a"] == r["cuadros_b"] else 1


def _vhf(*args, entorno=None):
    """Un comando de video_hf.py (el camino de siempre), con su tiempo → (rc, segundos, salida)."""
    env = dict(os.environ)
    env.pop("MESA_TRAMOS", None)
    env.pop("MESA_RENDER", None)
    env.update(entorno or {})
    t0 = time.monotonic()
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video_hf.py")] + list(args), capture_output=True, text=True, env=env)
    return r.returncode, round(time.monotonic() - t0, 1), (r.stdout + r.stderr).strip()


def mutar_plano(trabajo):
    """El cambio mínimo del piloto: UN texto de UN golpe de una mesa de en medio del plano (el pie de una foto, el rótulo
    chico de una fecha o el de una cifra). → (índice de la mesa, descripción). Guarda plano.antes_piloto.json."""
    fp = os.path.join(trabajo, "plano.json")
    P = leer(fp)
    mesas = P["mesas"]
    orden = sorted(range(len(mesas)), key=lambda k: abs(k - len(mesas) // 2))
    for k in orden:
        if mesas[k].get("maqueta") or k in (0, len(mesas) - 1):
            continue
        for g in mesas[k].get("golpes") or []:
            for campo in ("pie", "chico", "rotulo"):
                if isinstance(g.get(campo), str) and g[campo].strip() and g.get("tipo") in ("foto", "fecha", "cifra"):
                    shutil.copy(fp, os.path.join(trabajo, "plano.antes_piloto.json"))
                    antes = g[campo]
                    g[campo] = antes + " · piloto"
                    with open(fp, "w", encoding="utf-8") as fh:
                        json.dump(P, fh, ensure_ascii=False, indent=1)
                        fh.write("\n")
                    return k, "mesa %d, golpe %s: %s «%s» → «%s»" % (k + 1, g.get("tipo"), campo, antes, g[campo])
    return None, "no se encontró un golpe con un texto que cambiar"


def cmd_piloto(a):
    """El piloto que decide si el render por tramos sirve, sobre una COPIA en sesiones/_piloto_tramos/."""
    T = os.path.abspath(a.trabajo)
    if os.path.commonpath([T, PILOTO_DIR]) != PILOTO_DIR or T == PILOTO_DIR:
        return MS.falla("el piloto solo corre sobre una copia dentro de %s (nunca sobre un trabajo original)" % rel(PILOTO_DIR))
    fmt, P = a.formato, proyecto_de(T, a.formato)
    R = {"trabajo": rel(T), "formato": fmt, "calidad": a.calidad, "fecha": time.strftime("%Y-%m-%d %H:%M"), "pasos": {}, "tramo_min_s": TRAMO_MIN_S}
    fr = os.path.join(T, "piloto_tramos.json")
    ent = os.path.join(T, "piloto_entero.mp4")

    def paso(nombre, **datos):
        R["pasos"][nombre] = datos
        escribir(fr, R)
        print("[%s] %s" % (nombre, json.dumps(datos, ensure_ascii=False)), flush=True)

    def tramos_json():
        return leer(os.path.join(P, "render", "tramos.json"))["actual"]

    def suma_hf(m):
        xs = [t["hf_ms"] for t in m["tramos"] if t.get("renderizado") and t.get("hf_ms")]
        return round(sum(xs) / 1000.0, 1) if xs else 0.0

    def arranque(m):
        """Lo que cada render paga fuera de la cuenta de HyperFrames (npx, lint, navegador), medido en los tramos que no
        hicieron fila detrás de otra sesión → (segundos por tramo o None, cuántos tramos hicieron fila)."""
        libres = sorted(t["segundos"] - t["hf_ms"] / 1000.0 for t in m["tramos"] if t.get("renderizado") and t.get("hf_ms") and not t.get("espero"))
        return (round(libres[len(libres) // 2], 1) if libres else None), sum(1 for t in m["tramos"] if t.get("espero"))

    rc, s, sal = _vhf("proyecto", T, "--formato", fmt)
    if rc:
        return MS.falla("proyecto: %s" % sal[-400:])
    previo = leer(fr).get("pasos", {}).get("entero") if a.reusar_entero and os.path.exists(fr) and os.path.exists(ent) else None
    if previo:
        paso("entero", **dict(previo, reusado=True))
    else:
        rc, s, sal = _vhf("render", T, "--formato", fmt, "--calidad", a.calidad)   # (1) el camino de hoy: la línea base
        if rc:
            return MS.falla("render entero: %s" % sal[-400:])
        shutil.copy(os.path.join(P, "render", "video.mp4"), ent)
        hf = ms_del_render(os.path.join(P, "render", "render.log"))
        paso("entero", segundos=s, hf_s=round(hf / 1000.0, 1) if hf else None, cuadros=cuadros(ent), espero=espero_candado(os.path.join(P, "render", "render.log")))
    base = R["pasos"]["entero"]
    shutil.rmtree(os.path.join(P, "render", "tramos"), ignore_errors=True)   # (2) en frío: sin caché
    if os.path.exists(os.path.join(P, "render", "tramos.json")):
        os.remove(os.path.join(P, "render", "tramos.json"))
    rc, s, sal = _vhf("render", T, "--formato", fmt, "--calidad", a.calidad, "--por-tramos")
    if rc:
        paso("frio", segundos=s, falla=sal[-600:])
        return MS.falla("render por tramos en frío: %s" % sal[-600:])
    m_frio = tramos_json()
    frio = os.path.join(T, "piloto_tramos_frio.mp4")
    shutil.copy(os.path.join(P, "render", "video.mp4"), frio)
    arr, en_fila = arranque(m_frio)
    paso("frio", segundos=s, hf_s=suma_hf(m_frio), cuadros=cuadros(frio), tramos=len(m_frio["tramos"]), renderizados=m_frio["renderizados"],
         arranque_por_tramo_s=arr, tramos_en_fila=en_fila, sin_fila_s=round(suma_hf(m_frio) + arr * m_frio["renderizados"], 1) if arr is not None else None,
         unidos=m_frio.get("unidos"), detalle=[{"n": t["n"], "a": t["a"], "b": t["b"], "mesas": t["mesas"], "segundos": t["segundos"],
                                               "hf_s": round(t["hf_ms"] / 1000.0, 1) if t.get("hf_ms") else None, "espero": t.get("espero")} for t in m_frio["tramos"]])
    cs = [t["a"] for t in m_frio["tramos"][1:]]   # (3) comparar con el entero
    cmp_ = comparar(ent, frio, cs, os.path.join(T, "costuras"))
    cmp_["hojas"] = [rel(h) for h in cmp_["hojas"]]
    paso("comparar", **cmp_)
    k, que = mutar_plano(T)   # (4) cambiar UNA pieza de una mesa y rehacer: en caliente
    if k is None:
        return MS.falla(que)
    rc, s0, sal = _vhf("proyecto", T, "--formato", fmt)
    if rc:
        return MS.falla("proyecto tras el cambio: %s" % sal[-400:])
    rc, s, sal = _vhf("render", T, "--formato", fmt, "--calidad", a.calidad, "--por-tramos")
    if rc:
        paso("caliente", segundos=s, falla=sal[-600:])
        return MS.falla("render por tramos en caliente: %s" % sal[-600:])
    m_cal = tramos_json()
    antes = {t["n"]: t["huella"] for t in m_frio["tramos"]}
    cambian = [t["n"] for t in m_cal["tramos"] if antes.get(t["n"]) != t["huella"]]
    paso("caliente", cambio=que, segundos=s, hf_s=suma_hf(m_cal), proyecto_s=s0, renderizados=m_cal["renderizados"], huellas_cambiadas=cambian,
         mismos_cortes=[(t["a"], t["b"]) for t in m_cal["tramos"]] == [(t["a"], t["b"]) for t in m_frio["tramos"]],
         cuadros=cuadros(os.path.join(P, "render", "video.mp4")))
    rc, s, sal = _vhf("render", T, "--formato", fmt, "--calidad", a.calidad, "--por-tramos")   # (5) sin cambios: 0 renders
    m_rep = tramos_json() if not rc else {"renderizados": None}
    paso("repetir", segundos=s, rc=rc, renderizados=m_rep["renderizados"])
    rc, s, sal = _vhf("montar", T, "--formato", fmt)   # (6) montar
    paso("montar", segundos=s, rc=rc, salida=sal[-300:])
    c, f, q = R["pasos"]["comparar"], R["pasos"]["frio"], R["pasos"]["caliente"]   # (7) el veredicto
    usa_hf = bool(base.get("hf_s") and f.get("hf_s"))   # sin la espera del candado de HyperFrames, si los registros lo traen
    t_ent, t_frio, t_cal = (base["hf_s"], f["hf_s"], q["hf_s"]) if usa_hf else (base["segundos"], f["segundos"], q["segundos"])
    puntos = {
        "mismos_cuadros": {"pasa": base["cuadros"] == f["cuadros"] == q["cuadros"], "entero": base["cuadros"], "tramos": f["cuadros"]},
        "psnr": {"pasa": bool(c["psnr_prom"] and c["psnr_prom"] >= PSNR_PROM_MIN and c["psnr_min"] >= PSNR_MIN_MIN), "promedio": c["psnr_prom"],
                 "minimo": c["psnr_min"], "peor_cuadro": c["peor_cuadro"], "bajo_40": c["bajo_40"], "piden": [PSNR_PROM_MIN, PSNR_MIN_MIN]},
        "huellas": {"pasa": 1 <= len(q["huellas_cambiadas"]) <= HUELLAS_MAX and q["renderizados"] == len(q["huellas_cambiadas"]), "cambian": q["huellas_cambiadas"]},
        "caliente": {"pasa": t_cal <= CALIENTE_MAX * t_ent, "cociente": round(t_cal / t_ent, 3), "pide": CALIENTE_MAX,
                     "cociente_reloj": round(q["segundos"] / base["segundos"], 3)},
        "frio": {"pasa": t_frio <= FRIO_MAX * t_ent, "cociente": round(t_frio / t_ent, 3), "pide": FRIO_MAX, "cociente_reloj": round(f["segundos"] / base["segundos"], 3)},
        "sin_cambios": {"pasa": R["pasos"]["repetir"]["renderizados"] == 0, "renderizados": R["pasos"]["repetir"]["renderizados"]},
        "montar": {"pasa": R["pasos"]["montar"]["rc"] == 0},
    }
    R["tiempos"] = {"medida": "hyperframes (totalElapsedMs de cada render: sin la fila detrás de otra sesión ni el arranque de npx)" if usa_hf else "reloj",
                    "entero_s": t_ent, "frio_s": t_frio, "caliente_s": t_cal, "reloj": {"entero_s": base["segundos"], "frio_s": f["segundos"], "caliente_s": q["segundos"]},
                    "arranque_por_tramo_s": f.get("arranque_por_tramo_s"), "tramos_en_fila_en_frio": f.get("tramos_en_fila"), "frio_sin_fila_s": f.get("sin_fila_s"),
                    "frio_sin_fila_sobre_entero_reloj": round(f["sin_fila_s"] / base["segundos"], 3) if f.get("sin_fila_s") else None}
    R["criterio"] = puntos
    R["veredicto"] = "pasa" if all(p["pasa"] for p in puntos.values()) else "no pasa"
    escribir(fr, R)
    print("\nveredicto: %s" % R["veredicto"].upper())
    for k_, p in puntos.items():
        print("  %-15s %s  %s" % (k_, "pasa   " if p["pasa"] else "NO PASA", json.dumps({x: y for x, y in p.items() if x != "pasa"}, ensure_ascii=False)))
    print("→ %s · hojas de costuras: %s" % (rel(fr), ", ".join(c["hojas"]) or "ninguna"))
    return 0 if R["veredicto"] == "pasa" else 1


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Guía: referencias/flujo-mesa.md § Render por tramos (piloto).")
    sub = ap.add_subparsers(dest="cmd")
    for nombre, fn in (("cortes", cmd_cortes), ("render", cmd_render), ("piloto", cmd_piloto)):
        q = sub.add_parser(nombre)
        q.add_argument("trabajo")
        q.add_argument("--formato", default="9:16", choices=("9:16", "4:5"))
        q.add_argument("--calidad", default=os.environ.get("MESA_CALIDAD", "looks"), choices=("draft", "looks", "delivery"))
        if nombre == "piloto":
            q.add_argument("--reusar-entero", action="store_true", help="no repite el render entero si ya está piloto_entero.mp4 con su tiempo")
        q.set_defaults(fn=fn)
    q = sub.add_parser("comparar")
    q.add_argument("a")
    q.add_argument("b")
    q.add_argument("--cortes", help="los cuadros de los cortes, separados por comas")
    q.add_argument("--hoja", help="la ruta (sin extensión) de la hoja de costuras")
    q.set_defaults(fn=cmd_comparar)
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
