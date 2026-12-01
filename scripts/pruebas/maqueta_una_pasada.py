#!/usr/bin/env python3
"""La capa del video dentro de cada tramo (m575, solo con `oficio` ≥ 2), sin navegador ni créditos (≈ 20 s):

  camino      `una_pasada`: con oficio 2 sí; sin oficio, con MAQUETA_CAPA_APARTE=1 o en un lienzo de pieza, no (negativos)
  cuadros     `cuadros_hf` cuenta como HyperFrames (5.2667 s a 30 fps = 159; 13.8667 s = 416); `cuadros_clip` y
              `ventana_local` dan los cuadros de un clip y su ventana dentro de un tramo (negativo: fuera del tramo, None)
  proyecto    el proyecto de un tramo con la capa: la capa del video en su contenedor `.cg`, DESPUÉS de las marcas del
              tramo; `capa_video` en los datos (n0, duración del video, velo y variables del estilo de la capa); los
              titulares visibles; solo lo que cae en su ventana. Negativos: sin oficio 2 el `_capa_video` no cambia ni un
              byte del proyecto, y en el camino de siempre el tramo sigue sin capa
  ventanas    cuadro a cuadro: en cada tramo se ven EXACTAMENTE los mismos clips de la capa que en la pasada de la capa
              en ese cuadro del video (ni uno antes ni uno después), también con límites que no caen en cuadro
  plan        `plan_union` (el grafo de la unión sobre entradas de 2×2 px) acierta dónde cae cada tramo: se comprueba
              uniendo mp4 de verdad con `encadenar`; un offset de 4.6667 s entra un cuadro tarde (141, no 140)
  velo        `velo_de` reproduce xfade=fadeblack (medido con ffmpeg): el negro va a Y = 0; el fundido simple de los dos
              tramos con su velo da lo mismo que fadeblack sobre los mundos (≤ 1 nivel pasado el primer quinto)
  orquesta    con un grabador de mentira: 3 tramos a crf CRF_TRAMO con su `_capa_video`, ninguna pasada de capa, el
              video con sus cuadros justos; la 2.ª vez, nada; un titular retocado vuelve a grabar solo los tramos que lo
              ven; MAQUETA_CAPA_APARTE=1 vuelve a las dos pasadas; un solo tramo sale a crf 18 y es el video; si
              HyperFrames saca un cuadro de más se rehace el plan

  --render    (fuera de RAPIDO, ≈ 3 min) el fixture de tramos con oficio 2 y un `oscuro`, de verdad, por los dos caminos:
              los mismos cuadros y PSNR medio ≥ 40 dB

Uso: python3 scripts/pruebas/maqueta_una_pasada.py [--render]   · exit 0 ok · 1 falla
"""
import argparse
import copy
import json
import math
import os
import re
import shutil
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
sys.path.insert(0, AQUI)
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_cache as CA  # noqa: E402
import maqueta_tramos as TR  # noqa: E402
import maqueta_render_cache as RC  # noqa: E402  (el grabador de mentira y sus ayudas)

F, ok, TMP = RC.F, RC.ok, RC.TMP
RE_CLIP = re.compile(r'^\s*<div id="([^"]+)" class="clip ([^"]*)"(?: style="[^"]*")? data-start="([^"]+)" data-duration="([^"]+)" data-track-index="\d+">(.*)</div>$')


def con_oficio(oscuro=False, torcido=False):
    """El fixture de tramos con oficio 2, subtítulos, un mundo de otro estilo (su ventana de tinta) y, si se pide, el último
    tramo por `oscuro` y los límites fuera de cuadro (4.9667 y 11.0333 s: lo que escribe `construir` con la voz real)."""
    m = RC.fixture(2)
    m["mundos"]["pais"]["estilo"] = "color"
    m["capa"]["palabras"] = [{"text": w, "start": round(0.4 + 0.42 * i, 3), "end": round(0.4 + 0.42 * i + 0.36, 3)}
                             for i, w in enumerate("Una prueba de tres mundos seguidos, con la capa del video dentro de cada tramo y un subtítulo que cruza de uno a otro.".split())]
    if oscuro:
        m["tramos"][2].update(transicion="oscuro", fundido_s=0.5)
    if torcido:
        m["tramos"][0]["hasta"] = m["tramos"][1]["desde"] = 4.9667
        m["tramos"][1]["hasta"] = m["tramos"][2]["desde"] = 11.0333
        m["tramos"][0]["camara"][-1]["t"] = min(m["tramos"][0]["camara"][-1]["t"], 4.9667)
        m["tramos"][2]["eventos"][0]["t"] = 11.3
        m["duracion_s"] = m["tramos"][2]["hasta"] = 15.0333
    return m


def tramos_con_capa(m, fps=30):
    partes = TR.partir(m)
    plan = TR.plan_union([i for i, _ in partes], [M3.cuadros_hf(s["duracion_s"], fps) for _, s in partes], fps)
    return TR.con_capa(m, partes, plan), plan


def clips(html, solo_cg=None):
    """Los clips de un index.html → [(id, inicio, duración, lo de dentro)]; `solo_cg`: True los de la capa del video
    (dentro de .cg), False los del tramo (fuera), None todos."""
    out, dentro = [], False
    for linea in html.splitlines():
        if '<div class="cg"' in linea:
            dentro = True
            continue
        if dentro and linea.strip() == "</div>":
            dentro = False
            continue
        mm = RE_CLIP.match(linea)
        if mm and (solo_cg is None or solo_cg == dentro):
            out.append((mm.group(1), float(mm.group(3)), float(mm.group(4)), mm.group(5)))
    return out


def se_ve(t, ini, d, fps, comp):
    """La regla de HyperFrames (runtime 0.9.x) sobre los atributos tal como están escritos: ¿se ve el clip en t?"""
    def pegar(x):
        o = x * fps
        i = math.floor(o + 0.5)
        return i / fps if abs(o - i) <= 1e-3 else x
    a, b = pegar(ini), pegar(ini + d)
    casi = lambda x, y: abs(x - y) <= 4 * sys.float_info.epsilon * max(1.0, abs(x), abs(y))   # noqa: E731
    return (t >= a or casi(t, a)) and ((t < b and not casi(t, b)) or (comp > 0 and b >= comp - 1e-6))


def leer(ruta):
    with open(ruta, encoding="utf-8") as fh:
        return fh.read()


def datos_de(proy):
    return json.loads(leer(os.path.join(proy, "assets", "datos.js"))[len("window.MAQUETA = "):].rstrip().rstrip(";"))


def prueba_camino():
    m = con_oficio()
    ok(TR.una_pasada(m, "9:16", M3) and TR.una_pasada(m, "4:5", M3), "camino: con oficio 2 cada tramo dibuja la capa (una pasada)")
    ok(not TR.una_pasada(RC.fixture(), "9:16", M3), "camino (negativo): sin oficio, el camino de siempre (dos pasadas)")
    ok(not TR.una_pasada(m, "950x1040", M3), "camino (negativo): un lienzo de pieza se graba como siempre")
    os.environ[TR.ENV_DOS_PASADAS] = "1"
    try:
        ok(not TR.una_pasada(m, "9:16", M3), "camino (negativo): MAQUETA_CAPA_APARTE=1 fuerza las dos pasadas")
    finally:
        del os.environ[TR.ENV_DOS_PASADAS]
    ok(TR.CRF_TRAMO < M3.CRF_FINAL == 18 and "-crf" in TR.SALIDA_FINAL and TR.SALIDA_FINAL[TR.SALIDA_FINAL.index("-crf") + 1] == "18",
       "camino: los tramos con capa son un intermedio (crf %s) y la unión es lo que se entrega (crf 18)" % TR.CRF_TRAMO)


def prueba_cuadros():
    casos = {5.2667: 159, 13.8667: 416, 11.0: 330, 23.0: 690, 32.6666: 980, 12.9334: 389, 15.0: 450, 0.04: 2}
    mal = {d: M3.cuadros_hf(d, 30) for d, n in casos.items() if M3.cuadros_hf(d, 30) != n}
    ok(not mal, "cuadros: cuadros_hf no cuenta como HyperFrames: %s (se esperaba %s)" % (mal, {d: casos[d] for d in mal}))
    ok(M3.cuadros_clip(10.7, 22.4, 30, 52.8667) == (321, 993), "cuadros: un clip de 10.7 a 33.1 s se ve en los cuadros 321–992: %s" % (M3.cuadros_clip(10.7, 22.4, 30, 52.8667),))
    ok(M3.cuadros_clip(12.3667, 2.0, 30, 60) == (372, 432), "cuadros: data-start 12.367 no llega al cuadro 371 (12.3667 s): empieza en el 372: %s" % (M3.cuadros_clip(12.3667, 2.0, 30, 60),))
    ok(M3.cuadros_clip(45.9333, 6.9334, 30, 52.8667) == (1378, 1586) == (1378, M3.cuadros_hf(52.8667, 30)), "cuadros: un clip que llega al final se ve hasta el último cuadro: %s" % (M3.cuadros_clip(45.9333, 6.9334, 30, 52.8667),))
    v = M3.ventana_local(10.7, 22.4, 30, 52.8667, 312, 690, 23.0)
    ok(v is not None and abs(v[0] - 8.5 / 30) < 1e-5 and abs(v[0] + v[1] - 680.5 / 30) < 2e-5, "cuadros: la ventana local va a medio cuadro (8.5 → 680.5 de 30): %s" % (v,))
    ok(M3.ventana_local(0, 52.8667, 30, 52.8667, 312, 690, 23.0) == (0.0, 23.0), "cuadros: un clip de todo el video ocupa todo el tramo")
    # un tramo de 5.2667 s tiene 159 cuadros y su final cae a una milésima del cuadro 158: el clip que llega al final se ve también en el último
    v = M3.ventana_local(4.9667, 6.0666, 30, 15.0333, 0, 159, 5.2667)
    ok(v is not None and se_ve(158 / 30.0, v[0], v[1], 30, 5.2667) and se_ve(150 / 30.0, v[0], v[1], 30, 5.2667) and not se_ve(149 / 30.0, v[0], v[1], 30, 5.2667)
       and not se_ve(158 / 30.0, 4.98333, 0.28337, 30, 5.2667),
       "cuadros: el clip que llega al final de un tramo se ve en su último cuadro (y con la resta a secas, 4.98333 + 0.28337, NO se veía): %s" % (v,))
    ok(M3.ventana_local(40.0, 3.0, 30, 52.8667, 312, 690, 23.0) is None and M3.ventana_local(2.0, 3.0, 30, 52.8667, 312, 690, 23.0) is None,
       "cuadros (negativo): un clip de otro segundo no entra al tramo")


def prueba_proyecto():
    m = con_oficio(oscuro=True)
    pr, plan = tramos_con_capa(m)
    base = os.path.join(TMP, "proyecto")
    Rs = [M3.escribir_proyecto(sub, "9:16", os.path.join(base, "t%d" % k)) for k, (_, sub) in enumerate(pr)]
    htmls = [leer(os.path.join(base, "t%d" % k, "index.html")) for k in range(3)]
    d = [datos_de(os.path.join(base, "t%d" % k)) for k in range(3)]
    ok(all('<div class="cg" style="color: var(--ink)">' in h for h in htmls), "proyecto: la capa del video va en su contenedor .cg")
    ok(all(h.index('id="marca-0"') < h.index('<div class="cg"') for h in htmls[:2]), "proyecto: las marcas del tramo van ANTES (debajo) de la capa del video")
    ok(all(x.get("capa_video", {}).get("n0") == plan["n0"][k] and x["capa_video"]["dur"] == 15.0 for k, x in enumerate(d)),
       "proyecto: capa_video lleva el cuadro del video de cada tramo y la duración del VIDEO: %s" % [x.get("capa_video", {}).get("n0") for x in d])
    ok([x["capa_video"]["off"] for x in d] == [round(i["off"], 4) for i, _ in pr] and "delMundo(t)" in leer(os.path.join(M3.MOTOR, "capa.js")),
       "proyecto: capa_video lleva también el segundo en que empieza el MUNDO del tramo (con él esquivan sus marcas, como antes): %s" % [x["capa_video"].get("off") for x in d])
    G = M3.resolver(TR.capa_global(m), "9:16")
    ok(d[0]["capa_video"]["vars"] == M3.vars_tinta(G) and d[1]["capa_video"]["velo"] == G["zona"]["velo"] and set(M3.vars_tinta(G)) >= {"ink", "tinta", "sombra", "radio", "subs-no", "cifra-respaldo"},
       "proyecto: las variables de color de la capa son las del estilo de la capa del video (no las del mundo del tramo)")
    ok(len(d[0]["capa"]["titulares"]) == 1 and len(d[1]["capa"]["titulares"]) == 1 and d[2]["capa"]["titulares"] == [] and d[0]["capa"]["cifras"] == [] and len(d[1]["capa"]["cifras"]) == 1,
       "proyecto: cada tramo lleva solo los titulares y las cifras de su ventana")
    ok(d[0]["capa"]["seguir"] and not d[2]["capa"]["seguir"] and d[2]["capa"]["cierre"] and not d[0]["capa"]["cierre"] and all(len(x["capa"]["palabras"]) == len(m["capa"]["palabras"]) for x in d),
       "proyecto: «Sígueme» y el cierre solo donde caen; las palabras del subtítulo, todas (se trocean igual en cada tramo)")
    ok(len(d[1]["capa"]["tinta_ventanas"]) == 1 and d[1]["capa"]["tinta_ventanas"][0]["desde"] == 5.0 and all("visibility: hidden" not in h.split("</style>")[-1] for h in htmls),
       "proyecto: la ventana de tinta del mundo de otro estilo viaja en tiempos del video; ningún titular oculto")
    ok('id="negro"' in htmls[1] and 'id="negro"' in htmls[2] and 'id="negro"' not in htmls[0] and d[2]["capa_video"]["oscuro"][0]["k0"] == 0
       and d[1]["capa_video"]["oscuro"][0]["k0"] == plan["n0"][2] - plan["n0"][1] and htmls[2].index('id="negro"') < htmls[2].index('id="sombras"'),
       "proyecto: el velo del `oscuro` va en los dos tramos que se cruzan, bajo las sombras de la capa")
    ok(not re.search(r"background:\s*(black|#)", "".join(htmls).split("</style>")[-1]), "proyecto: el velo no trae color propio")
    # negativos: sin oficio 2 el `_capa_video` no pinta nada; y el camino de siempre no cambia
    sin = copy.deepcopy(pr[1][1])
    sin.pop("oficio")
    limpio = {k: v for k, v in sin.items() if k != "_capa_video"}
    M3.escribir_proyecto(sin, "9:16", os.path.join(base, "sin"))
    M3.escribir_proyecto(limpio, "9:16", os.path.join(base, "limpio"))
    ok(all(leer(os.path.join(base, "sin", r)) == leer(os.path.join(base, "limpio", r)) for r in ("index.html", os.path.join("assets", "datos.js")))
       and 'class="cg"' not in leer(os.path.join(base, "sin", "index.html")), "proyecto (negativo): sin oficio 2, `_capa_video` no debía cambiar ni un byte del proyecto")
    M3.escribir_proyecto(TR.partir(m)[1][1], "9:16", os.path.join(base, "dos"))
    dos = leer(os.path.join(base, "dos", "index.html"))
    ok('class="cg"' not in dos and "visibility: hidden" in dos.split("</style>")[-1] and 'id="subsc"' not in dos and "capa_video" not in leer(os.path.join(base, "dos", "assets", "datos.js")),
       "proyecto (negativo): el tramo del camino de dos pasadas sigue sin capa (titulares ocultos para medir)")
    ok(Rs[0]["solo_mundo"] and M3.capa_video_de(dict(pr[0][1]), "950x1040", M3.resolver(pr[0][1], "950x1040")) is None, "proyecto (negativo): en modo pieza un tramo no lleva la capa del video")


def prueba_ventanas():
    for nombre, m in (("en cuadro", con_oficio(oscuro=True)), ("fuera de cuadro", con_oficio(torcido=True))):
        fps, D = 30, float(m["duracion_s"])
        pr, plan = tramos_con_capa(m)
        total = M3.cuadros_hf(D, fps)
        for f in ("9:16", "4:5"):
            base = os.path.join(TMP, "ventanas", nombre.replace(" ", "_"), M3.carpeta_de(f))
            M3.escribir_proyecto(TR.capa_global(m), f, os.path.join(base, "capa"), placa_externa=True)
            de_capa = [(i, s, d, dentro) for i, s, d, dentro in clips(leer(os.path.join(base, "capa", "index.html")))]
            malos, vistos = [], 0
            for k, (info, sub) in enumerate(pr):
                R = M3.escribir_proyecto(sub, f, os.path.join(base, "t%d" % k))
                suyos = clips(leer(os.path.join(base, "t%d" % k, "index.html")), solo_cg=True)
                suyos = [c for c in suyos if c[0] != "negro"]
                N = M3.cuadros_hf(R["dur"], fps)
                for j in range(N):
                    n = plan["n0"][k] + j
                    if n >= total:
                        break
                    en_tramo = sorted(dentro for _, s, d, dentro in suyos if se_ve(j / fps, s, d, fps, R["dur"]))
                    en_capa = sorted(dentro for _, s, d, dentro in de_capa if se_ve(n / fps, s, d, fps, D))
                    vistos += 1
                    if en_tramo != en_capa and len(malos) < 3:
                        malos.append("tramo %d, cuadro %d del video (%d suyo): %d clips frente a %d" % (k + 1, n, j, len(en_tramo), len(en_capa)))
            ok(not malos and vistos >= total, "ventanas (%s, %s): los clips de la capa no se ven en los mismos cuadros que en la pasada de la capa: %s" % (nombre, f, malos))
        if nombre == "fuera de cuadro":
            ok(plan["n0"][1] == 141 and M3.cuadros_hf(pr[0][1]["duracion_s"], fps) == 159, "ventanas: el caso fuera de cuadro debía tener un tramo de 159 cuadros y el siguiente entrando en el 141: %s" % plan["n0"])
    # negativo: con el cuadro del tramo corrido en uno, la comparación SÍ lo nota (la prueba mira de verdad)
    m = con_oficio()
    pr, plan = tramos_con_capa(m)
    base = os.path.join(TMP, "ventanas", "neg")
    M3.escribir_proyecto(TR.capa_global(m), "9:16", os.path.join(base, "capa"), placa_externa=True)
    de_capa = clips(leer(os.path.join(base, "capa", "index.html")))
    sub = dict(pr[1][1], _capa_video=dict(pr[1][1]["_capa_video"], n0=plan["n0"][1] + 1))
    R = M3.escribir_proyecto(sub, "9:16", os.path.join(base, "t"))
    suyos = clips(leer(os.path.join(base, "t", "index.html")), solo_cg=True)
    distintos = sum(1 for j in range(M3.cuadros_hf(R["dur"], 30))
                    if sorted(x[3] for x in suyos if se_ve(j / 30, x[1], x[2], 30, R["dur"])) != sorted(x[3] for x in de_capa if se_ve((plan["n0"][1] + j) / 30, x[1], x[2], 30, 15.0)))
    ok(distintos >= 2, "ventanas (negativo): con el tramo corrido un cuadro debían verse clips en cuadros distintos (%d)" % distintos)


def union_real(infos, cuentas, fps, nombre):
    """Une mp4 de verdad (cada cuadro lleva en su gris su número módulo 8) con `encadenar` → el gris de cada cuadro unido."""
    base = os.path.join(TMP, "plan", nombre)
    os.makedirs(base, exist_ok=True)
    partes = []
    for i, (info, c) in enumerate(zip(infos, cuentas)):
        ruta = os.path.join(base, "t%d.mp4" % i)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "nullsrc=s=64x64:r=%d,format=yuv420p,geq=lum='40+24*mod(N\\,8)':cb=128:cr=128,trim=end_frame=%d" % (fps, c),
                        "-an", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "10", "-pix_fmt", "yuv420p", "-video_track_timescale", "90000", ruta], check=True)
        partes.append((ruta, info))
    destino = os.path.join(base, "union.mp4")
    rc, err = TR.encadenar(partes, fps, destino, final=10 ** 6)   # sin recortar: todos los cuadros que dé la unión (más los 2 de holgura)
    if rc:
        return None, err
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", destino, "-vf", "extractplanes=y,scale=1:1", "-f", "rawvideo", "-"], capture_output=True)   # el plano Y tal cual
    return list(r.stdout), ""


def prueba_plan():
    fps = 30
    fix = [i for i, _ in TR.partir(RC.fixture(2))]
    largo = [{"dur": 5.2667, "transicion": None, "fundido": 0.0}, {"dur": 6.2666, "transicion": "fundido", "fundido": 0.6}, {"dur": 5.2333, "transicion": "corte", "fundido": 0.0},
             {"dur": 7.6, "transicion": "oscuro", "fundido": 0.6}, {"dur": 4.15, "transicion": "fundido", "fundido": 0.3}]
    for nombre, infos in (("fixture", fix), ("fuera-de-cuadro", largo)):
        cuentas = [M3.cuadros_hf(i["dur"], fps) for i in infos]
        plan = TR.plan_union(infos, cuentas, fps)
        grises, err = union_real(infos, cuentas, fps, nombre)
        if not ok(grises is not None, "plan (%s): encadenar falló: %s" % (nombre, err)):
            continue
        ok(len(grises) == plan["total"] + 2, "plan (%s): la unión de verdad tiene %d cuadros (más 2 de holgura) y el plan decía %d" % (nombre, len(grises) - 2, plan["total"]))
        malos = []
        for k in range(len(infos)):
            ini = plan["n0"][k] + len(plan["cruce"][k] or []) + 1
            fin = plan["n0"][k + 1] - 1 if k + 1 < len(infos) else plan["total"]
            ok(fin - ini >= 20, "plan (%s): el tramo %d casi no se ve solo (%d cuadros)" % (nombre, k + 1, fin - ini))
            for n in range(ini, min(fin, len(grises))):
                if int(round((grises[n] - 40) / 24.0)) % 8 != (n - plan["n0"][k]) % 8:
                    malos.append((k + 1, n))
        ok(not malos, "plan (%s): el plan no dice dónde cae cada tramo en la unión de verdad: %s" % (nombre, malos[:5]))
        if nombre == "fixture":
            ok(plan["n0"] == [0, 141, 330] and plan["total"] == 450 and len(plan["cruce"][1]) == 18 and plan["cruce"][2] is None and plan["cruce"][1][0] == 1.0,
               "plan: el fixture (5.3 + 6.3 − 0.6 + 4.0 s) cae en 0, 141 y 330: %s" % plan["n0"])
        else:
            ok(plan["n0"][1] == 141, "plan: un offset de 4.6667 s (140.001 cuadros) entra un cuadro TARDE, en el 141 (xfade arranca en el primer cuadro que llega al offset): %s" % plan["n0"])
            ok(plan["n0"][2] == plan["n0"][1] + cuentas[1] and plan["cruce"][2] is None, "plan: tras un corte, el tramo empieza donde acaba el anterior: %s" % plan["n0"])
    try:
        TR.plan_union(largo, [3, 3, 3, 3, 3], fps)
        ok(False, "plan (negativo): con tramos de 3 cuadros la unión no se puede medir y debía decirlo")
    except RuntimeError:
        pass


def prueba_velo():
    # 1. lo que hace ffmpeg: xfade=fadeblack entre dos grises (Y 200 → Y 100), 18 cuadros
    r = subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=c=0xC8C8C8:s=16x16:r=30:d=2,format=yuv420p", "-f", "lavfi", "-i", "color=c=0x646464:s=16x16:r=30:d=2,format=yuv420p",
                        "-filter_complex", "[0:v]settb=AVTB[a];[1:v]settb=AVTB[b];[a][b]xfade=transition=fadeblack:duration=0.6:offset=1.0,format=yuv420p,extractplanes=y,scale=1:1",
                        "-f", "rawvideo", "-"], capture_output=True)   # como en `encadenar`: entradas 4:2:0 de video y el plano Y tal cual
    ys = list(r.stdout)
    ya, yb = ys[0], ys[-1]
    peor = 0.0
    for k in range(18):
        p = 1 - k / 18.0
        (ga, _), (gb, _) = TR.velo_de(p)
        peor = max(peor, abs(ys[30 + k] - (p * ga * ya + (1 - p) * gb * yb)))   # el negro de xfade es Y = 0: sin término de negro en Y
    ok(len(ys) == 90 and peor <= 1.01, "velo: s1 y s2 de `velo_de` no reproducen xfade=fadeblack de ffmpeg (peor diferencia %.2f niveles de Y): %s" % (peor, ys[28:50]))
    ok(min(ys[30:48]) < 16, "velo: fadeblack funde hacia Y = 0 (bajo el negro de video); si ffmpeg cambia eso, NEGRO_BAJO sobra")
    # 2. el fundido simple de los dos tramos con su velo = fadeblack sobre los mundos (en RGB, recortado en 0)
    rgb = lambda y: max(0.0, (y - 16) * 255.0 / 219.0)   # noqa: E731
    peor_tarde, peor_pronto = 0.0, 0.0
    for a_, b_ in ((235, 60), (120, 200), (30, 235), (200, 16), (90, 90)):
        for k in range(0, 181):
            p = 1 - k / 180.0
            s1, s2 = TR._suave(0.8, 1.0, p), TR._suave(0.2, 1.0, p)
            viejo = rgb(p * s1 * a_ + (1 - p) * (1 - s2) * b_)
            (ga, ca), (gb, cb) = TR.velo_de(p)
            nuevo = p * max(0.0, ga * rgb(a_) - ca) + (1 - p) * max(0.0, gb * rgb(b_) - cb)
            if p >= TR.CARGA_SALE:
                peor_pronto = max(peor_pronto, abs(viejo - nuevo))
            else:
                peor_tarde = max(peor_tarde, abs(viejo - nuevo))
    ok(peor_tarde <= 0.05, "velo: pasado el primer quinto del cruce el velo debía dar lo mismo que fadeblack (peor diferencia %.3f niveles)" % peor_tarde)
    ok(peor_pronto <= 8.0, "velo: en el primer quinto la diferencia con fadeblack está acotada por lo poco que pesa el tramo que entra (%.2f niveles)" % peor_pronto)
    ok(TR.velo_de(1.0) == ((1.0, 0.0), (0.0, 0.0)) and TR.velo_de(0.0)[1] == (1.0, 0.0) and TR.velo_de(0.5)[0][0] == 0.0, "velo: en los extremos no hay velo; a mitad el que sale ya es negro")
    # 3. velos por tramo: el que sale y el que entra, en los cuadros del cruce
    infos = [{"dur": 5.3, "transicion": None, "fundido": 0.0}, {"dur": 6.0, "transicion": "oscuro", "fundido": 0.6}, {"dur": 4.0, "transicion": "fundido", "fundido": 0.6}]
    plan = TR.plan_union(infos, [M3.cuadros_hf(i["dur"], 30) for i in infos], 30)
    v = TR.velos_oscuro(infos, plan)
    ok(len(v[0]) == 1 and len(v[1]) == 1 and v[2] == [] and v[0][0]["k0"] == plan["n0"][1] and v[1][0]["k0"] == 0 and len(v[0][0]["g"]) == len(v[1][0]["g"]) == len(plan["cruce"][1]),
       "velo: un `oscuro` deja un velo en el tramo que sale (desde su cuadro del cruce) y otro en el que entra (desde su cuadro 0); un fundido, ninguno: %s" % [[x["k0"] for x in t] for t in v])


def prueba_orquesta():
    m = con_oficio(oscuro=True)
    ruta, carpeta = RC.guardar(m, "una-pasada"), os.path.join(TMP, "una-pasada", "render3d")
    cache, final = os.path.join(carpeta, "9x16", "tramos"), os.path.join(carpeta, "9x16", "video.mp4")
    with RC.grabando() as g:
        rc, dicho = RC.render(ruta, carpeta)
        ok(rc == 0 and g.lista() == ["tramo 1", "tramo 2", "tramo 3"] and all(v["crf"] == TR.CRF_TRAMO and v["capa_video"] for v in g.vistos) and [v["n0"] for v in g.vistos] == [0, 141, 323],
           "orquesta: una pasada = 3 tramos a crf %s con su capa y NINGUNA pasada de capa: rc %s · %s · %s" % (TR.CRF_TRAMO, rc, g.vistos, dicho[-300:]))
        ok(TR._cuadros(final) == 450 and "unidos" in dicho and not os.path.exists(os.path.join(carpeta, "9x16", "proyecto", "placa.mp4")) and not os.path.exists(os.path.join(carpeta, "9x16", "proyecto", "capa")),
           "orquesta: el video unido tiene sus 450 cuadros justos y no hay placa ni proyecto de capa: %s" % TR._cuadros(final))
        ok("una pasada" in RC.callado(lambda: open(os.path.join(carpeta, "9x16", "render.log")).read())[0], "orquesta: render.log dice que fue una pasada")
    with RC.grabando() as g:
        rc, dicho = RC.render(ruta, carpeta)
        ok(rc == 0 and g.lista() == [] and "ya está hecho" in dicho, "orquesta: la segunda vez, nada: %s" % g.lista())
    m2 = copy.deepcopy(m)
    m2["capa"]["titulares"][1]["texto"] = "La ruta cruza todo el país"   # 5.6–8.6 s: solo lo ve el tramo 2
    RC.guardar(m2, "una-pasada")
    with RC.grabando() as g:
        rc, _ = RC.render(ruta, carpeta)
        ok(rc == 0 and g.lista() == ["tramo 2"], "orquesta: un titular retocado vuelve a grabar solo el tramo que lo ve: %s" % g.lista())
    with RC.grabando() as g:
        rc, dicho = RC.render(ruta, os.path.join(TMP, "una-pasada", "render3d_aparte"), env={TR.ENV_DOS_PASADAS: "1"})
        ok(rc == 0 and g.lista() == ["tramo 1", "tramo 2", "tramo 3", "capa"] and not any(v["capa_video"] for v in g.vistos) and all(v["crf"] == 18 for v in g.vistos),
           "orquesta: MAQUETA_CAPA_APARTE=1 vuelve a las dos pasadas (tramos sin capa a crf 18 y la capa encima): %s" % g.vistos)
    # sin oficio: las dos pasadas de siempre
    with RC.grabando() as g:
        rc, _ = RC.render(RC.guardar(RC.fixture(), "sin-oficio"), os.path.join(TMP, "sin-oficio", "render3d"))
        ok(rc == 0 and g.lista() == ["tramo 1", "tramo 2", "tramo 3", "capa"] and not any(v["capa_video"] for v in g.vistos), "orquesta (negativo): sin oficio, dos pasadas: %s" % g.lista())
    # un solo tramo: se graba como se entrega y ES el video
    uno = con_oficio()
    uno["tramos"] = [dict(uno["tramos"][0], hasta=15.0)]
    uno["mundos"] = {"campo": uno["mundos"]["campo"]}
    ruta1, carpeta1 = RC.guardar(uno, "un-tramo"), os.path.join(TMP, "un-tramo", "render3d")
    with RC.grabando() as g:
        rc, dicho = RC.render(ruta1, carpeta1)
        c1 = os.path.join(carpeta1, "9x16", "tramos")
        guardados = [x for x in os.listdir(c1) if x.endswith(".mp4")] if os.path.isdir(c1) else []
        ok(rc == 0 and g.lista() == ["tramo 1"] and g.vistos[0]["crf"] == 18 and g.vistos[0]["capa_video"] and len(guardados) == 1
           and os.path.samefile(os.path.join(c1, guardados[0]), os.path.join(carpeta1, "9x16", "video.mp4")),
           "orquesta: un video de un solo tramo se graba a crf 18 con su capa y ese archivo es el video (sin unión): %s · %s" % (g.vistos, dicho[-200:]))
    # HyperFrames saca un cuadro de más en el tramo 1: el cruce cambia, se rehace el plan y el video sale con sus cuadros
    with RC.grabando(de_mas={"tramo 1": 1}) as g:
        rc, dicho = RC.render(RC.guardar(con_oficio(), "de-mas"), os.path.join(TMP, "de-mas", "render3d"))
        ok(rc == 0 and TR._cuadros(os.path.join(TMP, "de-mas", "render3d", "9x16", "video.mp4")) == 450 and g.lista() == ["tramo 1", "tramo 2", "tramo 3"],
           "orquesta: con un cuadro de más en un tramo el video debía salir igual, sin volver a grabar: rc %s · %s · %s" % (rc, g.lista(), dicho[-300:]))


def prueba_render():
    """De verdad: el fixture con oficio 2 y un `oscuro`, por los dos caminos, 9:16."""
    import time
    m = con_oficio(oscuro=True)
    ruta = RC.guardar(m, "de-verdad")
    videos, seg = {}, {}
    for camino, env in (("una", None), ("dos", {TR.ENV_DOS_PASADAS: "1"})):
        t0 = time.time()
        rc, dicho = RC.render(ruta, os.path.join(TMP, "de-verdad", "render3d_" + camino), env=env)
        seg[camino] = time.time() - t0
        videos[camino] = os.path.join(TMP, "de-verdad", "render3d_" + camino, "9x16", "video.mp4")
        if not ok(rc == 0 and os.path.isfile(videos[camino]), "render (%s pasada/s): falló: %s" % (camino, dicho[-500:])):
            return
    na, nb = TR._cuadros(videos["una"]), TR._cuadros(videos["dos"])
    ok(na == nb == 450, "render: los dos caminos debían dar los mismos 450 cuadros: %d y %d" % (na, nb))
    st = os.path.join(TMP, "de-verdad", "psnr.log")
    subprocess.run(["ffmpeg", "-v", "error", "-i", videos["dos"], "-i", videos["una"], "-lavfi", "[0:v][1:v]psnr=stats_file=%s" % st, "-f", "null", "-"], check=True)
    ps = [float(x) if "inf" not in x else 100.0 for x in re.findall(r"psnr_avg:([0-9.inf]+)", leer(st))]
    media, peor = sum(ps) / len(ps), min(ps)
    ok(media >= 40.0 and peor >= 34.0, "render: PSNR entre los dos caminos: media %.2f dB (≥ 40) y mínimo %.2f dB (≥ 34) en el cuadro %d" % (media, peor, ps.index(peor)))
    print("render de verdad: una pasada %.1f s · dos pasadas %.1f s · PSNR medio %.2f dB, mínimo %.2f dB (cuadro %d)" % (seg["una"], seg["dos"], media, peor, ps.index(peor)))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--render", action="store_true", help="además, el fixture de verdad por los dos caminos (≈ 3 min; fuera de RAPIDO)")
    a = ap.parse_args()
    try:
        if a.render:
            prueba_render()
        else:
            prueba_camino()
            prueba_cuadros()
            prueba_proyecto()
            prueba_ventanas()
            prueba_plan()
            prueba_velo()
            prueba_orquesta()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("maqueta_una_pasada%s: %s" % (" --render" if a.render else "", "ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
