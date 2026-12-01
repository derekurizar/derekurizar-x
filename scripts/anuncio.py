#!/usr/bin/env python3
"""anuncio.py — la pausa de anuncio de los videos y el mensaje fijo del cierre (referencias/flujo-anuncio.md).

Un anuncio es UNA escena `anuncio` de 6 a 10 s a la mitad del video (45–55 %), con su tramo amarillo en la barra de
progreso, el rótulo «Anuncio» siempre a la vista y una plantilla (design/anuncios/plantillas/) rellena con la ficha de
una marca (design/anuncios/marcas/<id>/marca.json). Solo entra si el usuario lo pidió con `anuncio:<marca>` (o
`anuncio:libre`, el «sin anunciante»): ningún agente lo añade (AD7). Nunca en videos de menos de 60 s.

El anuncio se aplica SOBRE un video ya producido: `inyectar` guarda la versión sin anuncio (salida/sin_anuncio/ y
escenas.sin_anuncio.json), inserta la escena en escenas.json y deja lista la voz de la escena; después se vuelve a
grabar y montar con la misma voz del video (0 créditos). `quitar` deshace.

Subcomandos:
  plantillas                          las plantillas disponibles
  marcas                              las marcas con ficha y si están aprobadas
  marca nueva <id> --nombre … --frase … --donde … [--logo ruta] [--plantilla id]
  marca check <id>                    valida la ficha (AD5, AD6)
  marca aprobar <id> --por <quién>    el usuario aprobó la hoja de la marca
  previa <id|libre> [--plantilla id]  hoja PNG 9:16 y 4:5 de cómo se ve (sesiones/_anuncios/<id>/)
  inyectar <TRABAJO> --marca <id|libre> [--plantilla id] [--tras eN] [--sin-aprobar]
  quitar <TRABAJO>                    vuelve al video sin anuncio
  check <TRABAJO>                     AD1–AD8 sobre un trabajo
Salida: 0 ok · 1 fallo · 2 uso incorrecto."""
import argparse
import html as HTML
import json
import os
import re
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(RAIZ, "design", "anuncios")
PLANTILLAS_DIR = os.path.join(DIR, "plantillas")
MARCAS_DIR = os.path.join(DIR, "marcas")

MENSAJE = "Si quieres anunciarte con nosotros, mándanos mensaje."   # el mensaje fijo del cierre (todos los motores lo leen de aquí)
TIPO = "anuncio"            # el tipo de la escena en escenas.json
N_ESCENA = 900              # su número: fuera del rango de las escenas del guion (clave e900, audio/voz_900_r.mp3)
DUR_MIN, DUR_MAX = 6.0, 10.0
DUR_MARCA, DUR_LIBRE = 8.0, 6.0
VENTANA = (0.45, 0.55)      # dónde cae el inicio del anuncio, como fracción del video sin anuncio
VENTANA_AMPLIA = (0.40, 0.60)
VIDEO_MIN_S = 60.0          # nunca en videos cortos (usuario, 2026-11-30)
SHORTS_MAX_S = 180.0        # el techo de la plataforma sí cuenta el anuncio
NUNCA = ("sabias", "express")   # flujos que nunca llevan anuncio
FRASE_PALABRAS = 12
LIBRE = "libre"
VOZ = {"nombre": "El Faraon 4", "modelo": "eleven_multilingual_v2"}   # la voz que lee la frase (cambiable por marca: `voz`)
VOZ_ENTRA_S, VOZ_AIRE_S = 0.9, 1.3
LOGOS = (".svg", ".png", ".jpg", ".jpeg", ".webp")
PROHIBIDO = re.compile(r"https?://|#[0-9a-fA-F]{3,8}\b|rgb\(|Math\.random|setTimeout|setInterval")


def leer(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def escribir(p, d):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
        f.write("\n")


def rel(p):
    return os.path.relpath(os.path.abspath(p), RAIZ)


def falla(m):
    print("ERROR " + m, file=sys.stderr)
    return 1


def colores():
    """El amarillo del anuncio y su tinta (design/tokens.json · noche.anuncio): nunca un hex en una plantilla."""
    a = leer(os.path.join(RAIZ, "design", "tokens.json"))["noche"]["anuncio"]
    rgb = tuple(int(a["amarillo"].lstrip("#")[i:i + 2], 16) for i in (0, 2, 4))
    return {"anuncio": a["amarillo"], "anunciotinta": a["tinta"], "anunciofilo": "rgba(%d,%d,%d,.38)" % rgb}


# ---------- plantillas ----------
def plantillas():
    return {p["id"]: p for p in leer(os.path.join(PLANTILLAS_DIR, "catalogo.json"))["plantillas"]}


def plantilla_defecto(libre=False):
    return next(p["id"] for p in plantillas().values() if p.get("defecto") and (p["para"] == LIBRE) == libre)


def css():
    return open(os.path.join(PLANTILLAS_DIR, "anuncio.css"), encoding="utf-8").read()


# ---------- marcas ----------
def marca_dir(mid):
    return os.path.join(MARCAS_DIR, mid)


def marca(mid):
    f = os.path.join(marca_dir(mid), "marca.json")
    return leer(f) if os.path.exists(f) else None


def revisar_marca(mid):
    """AD5–AD6 sobre la ficha de una marca → fallas."""
    m, f = marca(mid), []
    if m is None:
        return ["AD5 no hay ficha de la marca «%s»: anuncio.py marca nueva %s --nombre … --frase … --donde …" % (mid, mid)]
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,39}", mid) or m.get("id") != mid:
        f.append("AD5 %s: el id va en minúsculas, sin tildes y con guiones, igual que su carpeta" % mid)
    for c in ("nombre", "frase", "donde"):
        if not (m.get(c) or "").strip():
            f.append("AD5 %s: falta `%s`" % (mid, c))
    if len((m.get("frase") or "").split()) > FRASE_PALABRAS:
        f.append("AD5 %s: la frase pasa de %d palabras (%d)" % (mid, FRASE_PALABRAS, len(m["frase"].split())))
    for c in ("nombre", "frase", "donde"):
        if PROHIBIDO.search(m.get(c) or ""):
            f.append("AD6 %s: `%s` no lleva enlaces ni colores" % (mid, c))
    P = plantillas()
    pl = m.get("plantilla") or plantilla_defecto()
    if pl not in P or P[pl]["para"] == LIBRE:
        f.append("AD5 %s: la plantilla «%s» no existe para una marca (%s)" % (mid, pl, ", ".join(k for k, v in P.items() if v["para"] != LIBRE)))
    lg = m.get("logo")
    if lg:
        ruta = os.path.join(marca_dir(mid), lg)
        if os.path.sep in lg or not lg.lower().endswith(LOGOS) or not os.path.isfile(ruta):
            f.append("AD6 %s: el logo es un archivo local de la carpeta de la marca (%s): %s" % (mid, ", ".join(LOGOS), lg))
        elif lg.lower().endswith(".svg") and PROHIBIDO.search(open(ruta, encoding="utf-8", errors="replace").read().replace("http://www.w3.org/", "")):
            f.append("AD6 %s: el logo SVG no puede llamar a la red ni llevar scripts de tiempo" % mid)
    d = m.get("duracion_s", DUR_MARCA)
    if not isinstance(d, (int, float)) or not DUR_MIN <= d <= DUR_MAX:
        f.append("AD2 %s: `duracion_s` va de %g a %g s" % (mid, DUR_MIN, DUR_MAX))
    v = m.get("voz")
    if v:
        if not (v.get("texto") or "").strip() or re.search(r"\d", v.get("texto") or ""):
            f.append("AD5 %s: `voz.texto` es lo que lee la voz, con las cifras en palabras" % mid)
        if v.get("archivo") and not os.path.isfile(os.path.join(marca_dir(mid), v["archivo"])):
            f.append("AD5 %s: falta el audio de la voz (%s)" % (mid, v["archivo"]))
    return f


def anuncio_de(mid, plantilla=None):
    """El bloque `anuncio` de una escena: lo que la plantilla necesita. `mid` = id de marca o «libre»."""
    P = plantillas()
    if mid == LIBRE:
        pl = plantilla or plantilla_defecto(True)
        if pl not in P or P[pl]["para"] != LIBRE:
            raise ValueError("la plantilla «%s» no es del espacio sin anunciante" % pl)
        return {"marca": LIBRE, "libre": True, "plantilla": pl, "nombre": "", "frase": MENSAJE, "donde": "", "logo": None,
                "rotulo": "Espacio disponible", "pie": "", "dur": DUR_LIBRE, "voz": None}
    m = marca(mid)
    pl = plantilla or m.get("plantilla") or plantilla_defecto()
    if pl not in P or P[pl]["para"] == LIBRE:
        raise ValueError("la plantilla «%s» no existe para una marca" % pl)
    v = m.get("voz") or None
    return {"marca": mid, "libre": False, "plantilla": pl, "nombre": m["nombre"], "frase": m["frase"], "donde": m["donde"],
            "logo": m.get("logo"), "rotulo": "Anuncio", "pie": "Espacio pagado por %s" % m["nombre"],
            "dur": float(m.get("duracion_s", DUR_MARCA)), "voz": (v.get("archivo") if v else None)}


# ---------- el dibujo (lo usan todos los motores) ----------
def html_de(A, pid, logo_src=None):
    """La plantilla rellena → (html, n_entradas, n_segundos). Las piezas que entran llevan id `<pid>-a<k>` (en orden), la
    cuenta regresiva un span por segundo `<pid>-s<j>` (j = segundos que faltan) y su barra `<pid>-av`."""
    P = plantillas()[A["plantilla"]]
    s = open(os.path.join(PLANTILLAS_DIR, P["archivo"]), encoding="utf-8").read()
    segundos = int(round(A["dur"]))
    cuenta = "".join('<span id="%s-s%d" class="an-seg">0:%02d</span>' % (pid, j, j) for j in range(segundos, 0, -1))
    logo = '<img src="%s" alt="">' % logo_src if logo_src else '<span class="an-sinlogo">%s</span>' % HTML.escape((A["nombre"] or "?")[:1].upper())
    campos = {"rotulo": HTML.escape(A["rotulo"]), "marca": HTML.escape(A["nombre"]), "frase": HTML.escape(A["frase"]),
              "donde": HTML.escape(A["donde"]), "pie": HTML.escape(A["pie"]), "mensaje": HTML.escape(MENSAJE), "logo": logo,
              "handle": HTML.escape(leer(os.path.join(RAIZ, "design", "tokens.json")).get("handle") or ""),
              "cuenta": '<span class="an-cuenta">%s</span>' % cuenta, "avance": '<i class="an-av"><b id="%s-av"></b></i>' % pid}
    for k, v in campos.items():
        s = s.replace("{{%s}}" % k, v)
    falta = re.findall(r"\{\{(\w+)\}\}", s)
    if falta:
        raise ValueError("plantilla %s: campo desconocido %s" % (A["plantilla"], falta))
    n = 0

    def _id(_):
        nonlocal n
        n += 1
        return 'id="%s-a%d"' % (pid, n)
    s = re.sub(r'data-an(?:="\d*")?', _id, s)
    return s, n, segundos


def tweens(A, pid, n, segundos, t0=0.0):
    """Los movimientos del anuncio en GSAP (tiempo local de la composición): cada pieza entra una vez y se queda quieta; la
    cuenta cambia por segundo; al final todo se va de un corte."""
    d, tl = A["dur"], []
    for k in range(1, n + 1):
        tl.append('tl.fromTo("#%s-a%d",{y:36,opacity:0},{y:0,opacity:1,duration:.4,ease:"power3.out"},%.3f);' % (pid, k, t0 + 0.25 + 0.22 * (k - 1)))
    paso = d / float(segundos)
    for i, j in enumerate(range(segundos, 0, -1)):
        tl.append('tl.set("#%s-s%d",{opacity:1},%.3f);' % (pid, j, t0 + i * paso))
        if j > 1:
            tl.append('tl.set("#%s-s%d",{opacity:0},%.3f);' % (pid, j, t0 + (i + 1) * paso))
    tl.append('tl.fromTo("#%s-av",{scaleX:0,transformOrigin:"0%% 50%%"},{scaleX:1,duration:%.3f,ease:"none"},%.3f);' % (pid, d, t0))
    return tl


# ---------- dónde va ----------
def offs_de(E):
    TR, off, out = E.get("transicion_s", 0.3), 0.0, []
    es = E["escenas"]
    for k, S in enumerate(es):
        out.append(off)
        off += S["dur"] - (TR if k < len(es) - 1 else 0.0)
    return out, off


def sin_anuncio(E):
    return dict(E, escenas=[S for S in E["escenas"] if S.get("tipo") != TIPO])


def colocar(E, tras=None):
    """Tras qué escena va el anuncio → (índice, fracción) o (None, razón). El corte de escena más cercano al 50 % dentro de
    45–55 % (si no hay, 40–60 %); nunca tras el gancho, ni antes o después del pago, ni pegado al cierre (AD3)."""
    es = E["escenas"]
    offs, total = offs_de(E)
    pago = (E.get("pago") or {}).get("n")
    cand = []
    for i in range(1, len(es) - 1):
        S, sig = es[i], es[i + 1]
        if sig["tipo"] == "cierre" or pago in (S["n"], sig["n"]) or S["tipo"] == "gancho":
            continue
        cand.append((i, offs[i + 1] / total))
    if tras:
        i = next((i for i, S in enumerate(es) if "e%d" % S["n"] == tras), None)
        if i is None or not any(i == c for c, _ in cand):
            return None, "AD3 el anuncio no puede ir tras %s (no existe, o es el gancho, el pago o la escena antes del cierre)" % tras
        return i, offs[i + 1] / total
    for a, b in (VENTANA, VENTANA_AMPLIA):
        en = [(abs(fr - 0.5), i, fr) for i, fr in cand if a <= fr <= b]
        if en:
            _, i, fr = min(en)
            return i, fr
    return None, "AD3 ningún corte de escena cae entre el %d %% y el %d %% del video: elige uno con --tras eN" % (VENTANA_AMPLIA[0] * 100, VENTANA_AMPLIA[1] * 100)


def elegible(st, total):
    """¿Este video puede llevar anuncio? → razón por la que no, o None."""
    tipo = st.get("tipo") or "video"
    if tipo in NUNCA or st.get("modo") in NUNCA or st.get("express"):
        return "AD8 /%s nunca lleva anuncio" % (tipo if tipo in NUNCA else "noticia-express")
    if total < VIDEO_MIN_S:
        return "AD8 el video dura %.0f s: el anuncio solo entra en videos de %d s o más" % (total, VIDEO_MIN_S)
    return None


# ---------- inyectar / quitar ----------
def ffmpeg(*args):
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error"] + list(args), capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError("ffmpeg: " + r.stderr.strip()[-400:])


def duracion(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True)
    return float(r.stdout.strip())


def voz_escena(trabajo, A, dur):
    """audio/voz_900_r.mp3: silencio de `dur` s o, si la marca tiene voz grabada, la frase tras VOZ_ENTRA_S."""
    out = os.path.join(trabajo, "audio", "voz_%d_r.mp3" % N_ESCENA)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if A.get("voz"):
        src = os.path.join(marca_dir(A["marca"]), A["voz"])
        ffmpeg("-i", src, "-af", "adelay=%d:all=1,apad=whole_dur=%.3f" % (int(VOZ_ENTRA_S * 1000), dur), "-t", "%.3f" % dur, "-ar", "44100", "-b:a", "192k", out)
    else:
        ffmpeg("-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", "%.3f" % dur, "-b:a", "64k", out)
    return out


def escena(A, dur, acto):
    return {"n": N_ESCENA, "tipo": TIPO, "dur": round(dur, 3), "fin_voz": 0, "palabras": [], "eventos": [], "sfx": [], "T": {}, "acto": acto,
            "cola": 0, "quieta": True, "anuncio": dict(A, dur=round(dur, 3))}


def inyectar(trabajo, mid, plantilla=None, tras=None, sin_aprobar=False):
    """Inserta la escena `anuncio` en TRABAJO/escenas.json (y guarda la versión sin anuncio). → (0, mensaje) | (1, error)."""
    fe, fv = os.path.join(trabajo, "escenas.json"), os.path.join(trabajo, "video.json")
    if not os.path.exists(fe) or not os.path.exists(fv):
        return 1, "no hay escenas.json o video.json en %s: el anuncio entra sobre un video ya producido (falta `tiempos`)" % rel(trabajo)
    st = leer(fv)
    if st.get("realizacion") != "mesa":
        return 1, "por ahora el anuncio solo se dibuja en la mesa de archivo (video.json → realizacion: mesa)"
    if mid != LIBRE:
        f = revisar_marca(mid)
        if f:
            return 1, "\n".join(f)
        if not (marca(mid).get("aprobada") or {}).get("por") and not sin_aprobar:
            return 1, "AD5 la marca «%s» no está aprobada: anuncio.py previa %s, y con el visto bueno del usuario: anuncio.py marca aprobar %s --por usuario" % (mid, mid, mid)
    E = sin_anuncio(leer(fe))
    _, total = offs_de(E)
    no = elegible(st, total)
    if no:
        return 1, no
    try:
        A = anuncio_de(mid, plantilla)
    except ValueError as ex:
        return 1, "AD5 %s" % ex
    dur = A["dur"]
    if A.get("voz"):
        dv = duracion(os.path.join(marca_dir(mid), A["voz"]))
        dur = max(dur, VOZ_ENTRA_S + dv + VOZ_AIRE_S)
        if dur > DUR_MAX:
            return 1, "AD2 la voz de la marca dura %.1f s: con su entrada y su aire el anuncio pasaría de %g s" % (dv, DUR_MAX)
    TR = E.get("transicion_s", 0.3)
    if total + dur - TR > SHORTS_MAX_S:
        return 1, "AD2 con el anuncio el video duraría %.0f s: pasa de los %d s de Shorts" % (total + dur - TR, SHORTS_MAX_S)
    i, fr = colocar(E, tras)
    if i is None:
        return 1, fr
    # la versión sin anuncio se guarda UNA vez (el original): escenas y lo que ya estaba montado
    fo = os.path.join(trabajo, "escenas.sin_anuncio.json")
    if not os.path.exists(fo):
        escribir(fo, E)
    sal, sin = os.path.join(trabajo, "salida"), os.path.join(trabajo, "salida", "sin_anuncio")
    if os.path.isdir(sal) and not os.path.isdir(sin) and not st.get("anuncio"):
        os.makedirs(sin)
        for n in sorted(os.listdir(sal)):
            if os.path.isfile(os.path.join(sal, n)):
                shutil.copy2(os.path.join(sal, n), os.path.join(sin, n))
    if A.get("logo"):
        dst = os.path.join(trabajo, "anuncio", A["logo"])
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(os.path.join(marca_dir(mid), A["logo"]), dst)
        A["logo"] = "anuncio/" + A["logo"]
    es = E["escenas"]
    es.insert(i + 1, escena(A, dur, es[i].get("acto")))
    E["total_s"] = round(offs_de(E)[1], 2)
    E["anuncio"] = {"marca": mid, "tras": "e%d" % es[i]["n"], "en": round(offs_de(E)[0][i + 1], 3), "dur": round(dur, 3)}
    voz_escena(trabajo, A, dur)
    escribir(fe, E)
    st["anuncio"] = dict({"marca": mid, "plantilla": A["plantilla"], "pedido": "usuario", "tras": "e%d" % es[i]["n"]},
                         **({"sin_aprobar": True} if sin_aprobar else {}))
    escribir(fv, st)
    return 0, "anuncio «%s» (%s, %.1f s) tras e%d, al %.0f %% · el video pasa de %.1f a %.1f s · sin anuncio: %s" % (
        mid, A["plantilla"], dur, es[i]["n"], fr * 100, total, E["total_s"], rel(sin))


def quitar(trabajo):
    fe, fo, fv = (os.path.join(trabajo, n) for n in ("escenas.json", "escenas.sin_anuncio.json", "video.json"))
    if not os.path.exists(fe):
        return 1, "no hay escenas.json en %s" % rel(trabajo)
    E = sin_anuncio(leer(fe))
    E.pop("anuncio", None)
    E["total_s"] = round(offs_de(E)[1], 2)
    escribir(fe, E)
    st = leer(fv)
    st.pop("anuncio", None)
    escribir(fv, st)
    for p in (fo, os.path.join(trabajo, "audio", "voz_%d_r.mp3" % N_ESCENA)):
        if os.path.exists(p):
            os.remove(p)
    return 0, "sin anuncio: %s (hay que volver a grabar y montar; lo ya montado sin anuncio sigue en salida/sin_anuncio/)" % rel(fe)


def revisar(trabajo):
    """AD1–AD8 sobre un trabajo → fallas."""
    fe, fv = os.path.join(trabajo, "escenas.json"), os.path.join(trabajo, "video.json")
    if not os.path.exists(fe):
        return []
    E, st = leer(fe), (leer(fv) if os.path.exists(fv) else {})
    ans = [(i, S) for i, S in enumerate(E["escenas"]) if S.get("tipo") == TIPO]
    f = []
    if not ans:
        if st.get("anuncio"):
            f.append("AD1 video.json pide el anuncio de «%s» y escenas.json no lo trae (`tiempos` lo borró): anuncio.py inyectar %s --marca %s"
                     % (st["anuncio"].get("marca"), rel(trabajo), st["anuncio"].get("marca")))
        return f
    if len(ans) > 1:
        f.append("AD1 un solo anuncio por video (hay %d)" % len(ans))
    if (st.get("anuncio") or {}).get("pedido") != "usuario":
        f.append("AD7 hay una escena `anuncio` que el usuario no pidió (video.json → anuncio): solo entra con anuncio:<marca> o anuncio:libre")
    i, S = ans[0]
    A = S.get("anuncio") or {}
    if not DUR_MIN <= S["dur"] <= DUR_MAX:
        f.append("AD2 el anuncio dura %.1f s: va de %g a %g s" % (S["dur"], DUR_MIN, DUR_MAX))
    base = sin_anuncio(E)
    _, total = offs_de(base)
    no = elegible(st, total)
    if no:
        f.append(no)
    _, total_con = offs_de(E)
    if total_con > SHORTS_MAX_S:
        f.append("AD2 con el anuncio el video dura %.0f s: pasa de los %d s de Shorts" % (total_con, SHORTS_MAX_S))
    es = E["escenas"]
    pago = (E.get("pago") or {}).get("n")
    fr = offs_de(E)[0][i] / total
    if i < 2 or i >= len(es) - 2 or pago in (es[i - 1]["n"], es[i + 1]["n"]) or not VENTANA_AMPLIA[0] <= fr <= VENTANA_AMPLIA[1]:
        f.append("AD3 el anuncio está al %.0f %% (tras e%d): va entre el %d y el %d %%, lejos del gancho, del pago y del cierre"
                 % (fr * 100, es[i - 1]["n"], VENTANA_AMPLIA[0] * 100, VENTANA_AMPLIA[1] * 100))
    if not A.get("rotulo") or (not A.get("libre") and not A.get("pie")):
        f.append("AD4 el anuncio lleva su rótulo («Anuncio») y «Espacio pagado por …» a la vista")
    if A.get("libre"):
        if A.get("plantilla") not in [k for k, v in plantillas().items() if v["para"] == LIBRE]:
            f.append("AD5 el espacio sin anunciante usa una plantilla `libre`")
    else:
        f += revisar_marca(A.get("marca") or "")
    lg = A.get("logo")
    if lg and (re.match(r"https?:", lg) or not os.path.isfile(os.path.join(trabajo, lg))):
        f.append("AD6 el logo del anuncio es un archivo local del trabajo: %s" % lg)
    return f


# ---------- la hoja previa ----------
PREVIA = """<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
@font-face{font-family:'Archivo';font-weight:100 900;font-stretch:62%% 125%%;src:url('%(fonts)s/archivo-wdth.woff2') format('woff2')}
@font-face{font-family:'JetBrains Mono';font-weight:100 800;src:url('%(fonts)s/jetbrains-mono-var.woff2') format('woff2')}
@font-face{font-family:'Instrument Serif';font-style:italic;font-weight:400;src:url('%(fonts)s/instrument-serif-400i.woff2') format('woff2')}
*{margin:0;padding:0;box-sizing:border-box}
body{width:%(W)dpx;height:%(H)dpx;overflow:hidden;background:%(mesa)s;font-family:'Archivo',sans-serif;color:%(papel)s}
#barra{position:absolute;left:%(x0)dpx;top:%(yb)dpx;width:%(col)dpx;display:flex;gap:10px;height:7px}
#barra i{display:block;height:7px;border-radius:4px;background:%(filo)s}
#barra i.hecho{background:%(papel)s}
#barra i.an-vivo{background:%(anuncio)s}
%(css)s
.an-seg{opacity:0}
</style></head><body>
<div id="barra"><i class="hecho" style="flex:6"></i><i class="hecho" style="flex:42"></i><i class="an-tramo an-vivo" style="flex:8"></i><i style="flex:44"></i></div>
<div class="an-zona" style="left:%(x0)dpx;top:%(y0)dpx;width:%(col)dpx;height:%(alto)dpx;--an:%(anuncio)s;--an-tinta:%(anunciotinta)s;--an-filo:%(anunciofilo)s;--an-papel:%(papel)s;--an-oscuro:%(tinta)s;--an-mesa:%(mesa)s;--an-gris:%(gris)s">
<div style="zoom:%(zoom)s;width:%(colz)dpx;height:%(altoz)dpx">%(html)s</div>
</div>
<style>#p-s%(mitad)d{opacity:1}#p-av{transform:scaleX(.5);transform-origin:0 50%%}</style>
</body></html>"""
FORMATOS = {"9x16": {"W": 1080, "H": 1920, "x0": 85, "col": 791, "yb": 226, "y0": 290, "y1": 1370, "zoom": 1},
            "4x5": {"W": 1080, "H": 1350, "x0": 85, "col": 910, "yb": 70, "y0": 130, "y1": 1090, "zoom": 0.87}}


def previa(mid, plantilla=None, paleta="atitlan"):
    """Hoja PNG de cómo se ve el anuncio en 9:16 y 4:5 (a mitad de la cuenta) → rutas."""
    A = anuncio_de(mid, plantilla)
    tk = leer(os.path.join(RAIZ, "design", "tokens.json"))["noche"]
    q = tk["paletas"][paleta]
    out_dir = os.path.join(RAIZ, "sesiones", "_anuncios", mid)
    os.makedirs(out_dir, exist_ok=True)
    logo = "file://" + os.path.join(marca_dir(mid), A["logo"]) if A.get("logo") else None
    cuerpo, _, segundos = html_de(A, "p", logo)
    rutas = []
    for fid, F in FORMATOS.items():
        z = F["zoom"]
        alto = F["y1"] - F["y0"]
        d = dict(F, fonts="file://" + os.path.join(RAIZ, "design", "fonts"), css=css(), html=cuerpo, mesa=q["fondo_acto2"], papel=tk["texto"],
                 tinta=tk["tinta_sobre_acento"], gris=q["serie"][2], filo="rgba(246,242,232,.22)", mitad=max(1, segundos // 2),
                 alto=alto, colz=int(F["col"] / z), altoz=int(alto / z), **colores())
        pagina = PREVIA % d
        if plantillas()[A["plantilla"]].get("marco"):
            pagina = pagina.replace("</body>", '<div class="an-marco" style="--an:%s"></div></body>' % d["anuncio"])
        fh = os.path.join(out_dir, "%s_%s.html" % (A["plantilla"], fid))
        open(fh, "w", encoding="utf-8").write(pagina)
        png = fh[:-5] + ".png"
        js = ("const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:%d,height:%d}});"
              "await p.goto('file://%s');await p.waitForTimeout(400);await p.screenshot({path:'%s'});await b.close();})()" % (F["W"], F["H"], fh, png))
        r = subprocess.run(["node", "-e", js], capture_output=True, text=True, cwd=RAIZ)
        if r.returncode:
            raise RuntimeError("no se pudo sacar la hoja (%s): %s" % (fid, r.stderr.strip()[-300:]))
        rutas.append(png)
    return rutas


# ---------- comandos ----------
def cmd_plantillas(a):
    for p in plantillas().values():
        print("%-12s %-6s %s%s" % (p["id"], p["para"], p["descripcion"], " (por defecto)" if p.get("defecto") else ""))
    return 0


def cmd_marcas(a):
    ms = sorted(d for d in os.listdir(MARCAS_DIR) if os.path.isfile(os.path.join(MARCAS_DIR, d, "marca.json"))) if os.path.isdir(MARCAS_DIR) else []
    for mid in ms:
        m = marca(mid)
        ap = (m.get("aprobada") or {}).get("fecha")
        print("%-20s %-28s %s · %s" % (mid, m.get("nombre", "")[:28], m.get("plantilla") or plantilla_defecto(), "aprobada " + ap if ap else "SIN APROBAR"))
    if not ms:
        print("ninguna marca: anuncio.py marca nueva <id> --nombre … --frase … --donde …")
    return 0


def cmd_marca(a):
    if a.accion == "nueva":
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,39}", a.id) or a.id == LIBRE:
            return falla("el id va en minúsculas, sin tildes y con guiones (y no puede ser «libre»)")
        if marca(a.id):
            return falla("la marca %s ya tiene ficha: %s" % (a.id, rel(marca_dir(a.id))))
        if not (a.nombre and a.frase and a.donde):
            return falla("faltan --nombre, --frase y --donde")
        m = {"id": a.id, "nombre": a.nombre, "frase": a.frase, "donde": a.donde, "logo": None, "plantilla": a.plantilla or plantilla_defecto(),
             "duracion_s": DUR_MARCA, "voz": dict(VOZ, texto=a.frase, archivo=None), "aprobada": None}
        if a.logo:
            if not os.path.isfile(a.logo) or not a.logo.lower().endswith(LOGOS):
                return falla("el logo es un archivo local %s" % ", ".join(LOGOS))
            m["logo"] = "logo" + os.path.splitext(a.logo)[1].lower()
            os.makedirs(marca_dir(a.id), exist_ok=True)
            shutil.copy2(a.logo, os.path.join(marca_dir(a.id), m["logo"]))
        escribir(os.path.join(marca_dir(a.id), "marca.json"), m)
        print("ficha: %s · sigue: anuncio.py previa %s" % (rel(os.path.join(marca_dir(a.id), "marca.json")), a.id))
        return 0
    f = revisar_marca(a.id)
    for x in f:
        print("FALLA " + x)
    if a.accion == "check" or f:
        if not f:
            print("ok %s" % a.id)
        return 1 if f else 0
    if not a.por:
        return falla("--por: quién aprobó la hoja (el usuario)")
    import datetime
    m = marca(a.id)
    m["aprobada"] = {"fecha": datetime.date.today().isoformat(), "por": a.por}
    escribir(os.path.join(marca_dir(a.id), "marca.json"), m)
    print("aprobada %s" % a.id)
    return 0


def cmd_previa(a):
    if a.id != LIBRE:
        f = revisar_marca(a.id)
        if f:
            return falla("\n".join(f))
    try:
        for r in previa(a.id, a.plantilla, a.paleta):
            print(rel(r))
    except (ValueError, RuntimeError) as ex:
        return falla(str(ex))
    return 0


def cmd_inyectar(a):
    c, m = inyectar(os.path.abspath(a.trabajo), a.marca, a.plantilla, a.tras, a.sin_aprobar)
    print(m, file=sys.stderr if c else sys.stdout)
    return c


def cmd_quitar(a):
    c, m = quitar(os.path.abspath(a.trabajo))
    print(m, file=sys.stderr if c else sys.stdout)
    return c


def cmd_check(a):
    f = revisar(os.path.abspath(a.trabajo))
    for x in f:
        print("FALLA " + x)
    if not f:
        print("ok anuncio %s" % rel(a.trabajo))
    return 1 if f else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")
    sub.add_parser("plantillas").set_defaults(fn=cmd_plantillas)
    sub.add_parser("marcas").set_defaults(fn=cmd_marcas)
    p = sub.add_parser("marca")
    p.add_argument("accion", choices=("nueva", "check", "aprobar"))
    p.add_argument("id")
    for o in ("--nombre", "--frase", "--donde", "--logo", "--plantilla", "--por"):
        p.add_argument(o)
    p.set_defaults(fn=cmd_marca)
    p = sub.add_parser("previa")
    p.add_argument("id")
    p.add_argument("--plantilla")
    p.add_argument("--paleta", default="atitlan")
    p.set_defaults(fn=cmd_previa)
    p = sub.add_parser("inyectar")
    p.add_argument("trabajo")
    p.add_argument("--marca", required=True)
    p.add_argument("--plantilla")
    p.add_argument("--tras")
    p.add_argument("--sin-aprobar", action="store_true", help="solo para maquetas y pruebas")
    p.set_defaults(fn=cmd_inyectar)
    p = sub.add_parser("quitar")
    p.add_argument("trabajo")
    p.set_defaults(fn=cmd_quitar)
    p = sub.add_parser("check")
    p.add_argument("trabajo")
    p.set_defaults(fn=cmd_check)
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
