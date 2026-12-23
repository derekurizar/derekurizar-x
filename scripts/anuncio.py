#!/usr/bin/env python3
"""anuncio.py — la pausa de anuncio de los videos y el mensaje fijo del cierre (referencias/flujo-anuncio.md).

Un anuncio es UNA escena `anuncio` de 6 a 10 s a la mitad del video (45–55 %), con su tramo amarillo en la barra de
progreso, el rótulo «Anuncio» siempre a la vista y una plantilla (design/anuncios/plantillas/) rellena con la ficha de
una marca (ads/<id>/marca.json; la información de la compañía en ads/<id>/empresa.md). Solo entra si el usuario lo pidió con `anuncio:<marca>` (o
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
  entregar <TRABAJO> [--destino DIR]  la versión con anuncio pasa a la carpeta de entrega; la limpia queda en sin_anuncio/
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
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import hashtags as HT  # noqa: E402  (V5h: la publicidad va antes de los hashtags)
DIR = os.path.join(RAIZ, "design", "anuncios")
PLANTILLAS_DIR = os.path.join(DIR, "plantillas")
MARCAS_DIR = os.path.join(RAIZ, "ads")   # un folder por anunciante: marca.json (el anuncio) + empresa.md (la compañía)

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
EMPRESA = """# %(nombre)s

La información de la compañía (la lee quien arma o renueva el anuncio; no entra al video).

- **Qué es**:
- **A quién le habla**:
- **Qué quiere que se sepa**:
- **Lo que no se dice**:
- **Web y redes**:
- **Contacto**:
- **Trato** (desde, hasta, videos, precio):
"""
PROHIBIDO = re.compile(r"https?://|#[0-9a-fA-F]{3,8}\b|rgb\(|Math\.random|setTimeout|setInterval")


def techo(st):
    """AD2: el techo que el anuncio no puede pasar: 180 s (Shorts); una parte de serie desde el 2026-12-05 no va a YouTube
    y su tope es el de la parte (video.PARTE_SERIE_MAX_S). → (segundos, de qué)."""
    import video as VD   # aquí: video.py lee MENSAJE de este módulo
    return (float(VD.PARTE_SERIE_MAX_S), "una parte de serie") if VD.es_parte_serie(st or {}) else (SHORTS_MAX_S, "Shorts")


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
    f3, st3 = estado_3d(trabajo)
    if f3:
        if mid != LIBRE:
            f = revisar_marca(mid)
            if f:
                return 1, "\n".join(f)
            if not (marca(mid).get("aprobada") or {}).get("por") and not sin_aprobar:
                return 1, "AD5 la marca «%s» no está aprobada: anuncio.py previa %s, y con el visto bueno del usuario: anuncio.py marca aprobar %s --por usuario" % (mid, mid, mid)
        return inyectar_3d(trabajo, f3, st3, mid, plantilla, tras, sin_aprobar)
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
    tope, de = techo(st)
    if total + dur - TR > tope:
        return 1, "AD2 con el anuncio el video duraría %.0f s: pasa de los %d s de %s" % (total + dur - TR, tope, de)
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
    f3, st3 = estado_3d(trabajo)
    if f3:
        st3.pop("anuncio", None)
        escribir(f3, st3)
        return 0, "sin anuncio: %s (sigue: video3d.py producir %s --desde tiempos --sin-escucha)" % (rel(f3), rel(trabajo))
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
    f3, st3 = estado_3d(trabajo)
    if f3:   # /video-3d: el anuncio vive en el estado y se empalma al montar
        an, f = st3.get("anuncio"), []
        if not an:
            return f
        if an.get("pedido") != "usuario":
            f.append("AD7 el anuncio no lo pidió el usuario (video3d.json → anuncio.pedido)")
        if not DUR_MIN <= float(an.get("dur") or 0) <= DUR_MAX:
            f.append("AD2 el anuncio dura %s s: va de %g a %g s" % (an.get("dur"), DUR_MIN, DUR_MAX))
        ft = os.path.join(trabajo, "tiempos.json")
        if os.path.exists(ft):
            T = leer(ft)
            no = elegible(st3, float(T["total_s"]))
            if no:
                f.append(no)
            t = t_3d(st3, T["escenas"])
            if t is None or not VENTANA_AMPLIA[0] <= t / float(T["total_s"]) <= VENTANA_AMPLIA[1]:
                f.append("AD3 el anuncio (tras %s) no cae entre el %d y el %d %% del video" % (an.get("tras"), VENTANA_AMPLIA[0] * 100, VENTANA_AMPLIA[1] * 100))
            tope, de = techo(st3)
            if float(T["total_s"]) + float(an.get("dur") or 0) > tope:
                f.append("AD2 con el anuncio el video pasa de los %d s de %s" % (tope, de))
        if an.get("marca") != LIBRE:
            f += revisar_marca(an.get("marca") or "")
        return f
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
    tope, de = techo(st)
    if total_con > tope:
        f.append("AD2 con el anuncio el video dura %.0f s: pasa de los %d s de %s" % (total_con, tope, de))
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


# ---------- /video-3d: el anuncio se empalma sobre el render de la historia ----------
# En 3D los tiempos de la maqueta (tiempos.json, maqueta.json) siguen siendo los de la HISTORIA: la cámara y el mundo no saben
# del anuncio. `video3d.py tiempos` solo marca su tramo en la barra y aparta el «Sígueme»; `montar` corta el render en el
# segundo del anuncio, mete un clip de la plantilla sobre el último cuadro (oscurecido) y corre la voz, los efectos y los
# subtítulos que vienen después. Sirve igual para three.js, Blender y los videos de varios mundos.
SEGUIR_LEJOS_S = 6.0
BARRA3D_PX, BARRA3D_HUECO = 30, 10    # el ancho del tramo amarillo y el hueco entre tramos (video/maqueta/capa.css)
FPS = 30


def estado_3d(trabajo):
    """(ruta, estado) del trabajo si es de /video-3d; si no, (None, None)."""
    for n in ("video3d.json", "video.json"):
        f = os.path.join(trabajo, n)
        if os.path.exists(f):
            st = leer(f)
            if n == "video3d.json" or st.get("tipo") == "video3d":
                return f, st
            return None, None
    return None, None


def t_3d(st, tl):
    """El segundo de la historia en que cae el anuncio (el inicio de la escena que sigue a `tras`), o None."""
    an = (st or {}).get("anuncio") or {}
    if not an.get("tras"):
        return None
    for k, x in enumerate(tl[:-1]):
        if "e%d" % x["n"] == an["tras"]:
            return float(tl[k + 1]["off"])
    return None


def tramos_barra3d(actos, D, t):
    """La barra por actos con el tramo amarillo en `t`: [{a, z, flex} | {an: True}]. El acto donde cae se parte en dos."""
    out = []
    for k, a in enumerate(actos):
        z = actos[k + 1] if k + 1 < len(actos) else D
        if a + 0.05 < t < z - 0.05:
            out += [{"a": a, "z": t, "flex": (t - a) / (z - a)}, {"an": True}, {"a": t, "z": z, "flex": (z - t) / (z - a)}]
        else:
            if abs(a - t) <= 0.05 and k > 0:
                out.append({"an": True})
            out.append({"a": a, "z": z, "flex": 1.0})
    return out


def barra3d_px(tramos, ancho):
    """(x, ancho) del tramo amarillo dentro de la barra, en píxeles."""
    libre = ancho - BARRA3D_HUECO * (len(tramos) - 1) - BARRA3D_PX
    unidad = libre / sum(x["flex"] for x in tramos if not x.get("an"))
    x = 0.0
    for tr in tramos:
        if tr.get("an"):
            return x, BARRA3D_PX
        x += tr["flex"] * unidad + BARRA3D_HUECO
    raise ValueError("la barra no trae el tramo del anuncio")


def de_3d(st, maqueta):
    """El anuncio de un trabajo 3D ya con `tiempos` → {t, dur, marca, plantilla, actos, total} o None."""
    an = (st or {}).get("anuncio")
    if not an:
        return None
    pr = (maqueta.get("capa") or {}).get("progreso") or {}
    if not pr.get("anuncio"):
        raise SystemExit("ERROR video3d.json pide el anuncio de «%s» y maqueta.json no trae su tramo: corre `tiempos` y `render` otra vez" % an.get("marca"))
    return dict(an, t=float(pr["anuncio"]["t"]), dur=float(pr["anuncio"]["dur"]), actos=pr["actos"], total=float(maqueta["duracion_s"]))


def correr_3d(T, maqueta, efectos, an):
    """Tiempos, palabras y efectos con el hueco del anuncio (copias: en disco siguen los de la historia)."""
    import copy
    t, d = an["t"], an["dur"]
    c = lambda x: round(x + d, 4) if x >= t - 0.002 else x   # noqa: E731
    T2 = dict(T, total_s=round(T["total_s"] + d, 4),
              escenas=sorted([dict(e, off=c(e["off"])) for e in T["escenas"]] + [{"n": N_ESCENA, "off": t, "dur": d, "fin_voz": 0}], key=lambda e: e["off"]))
    m2 = copy.deepcopy(maqueta)
    m2["duracion_s"] = round(float(maqueta["duracion_s"]) + d, 4)
    m2["capa"]["palabras"] = [dict(w, start=round(c(w["start"]), 3), end=round(c(w["end"]) if w["start"] >= t - 0.002 else w["end"], 3))
                              for w in m2["capa"].get("palabras") or []]
    ef = sorted([(round(c(x), 3), i) for x, i in efectos] + [(round(t + 0.25, 3), "campanilla"), (round(t + d - 0.3, 3), "whoosh")])
    return T2, m2, ef


CLIP3D = """<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=%(W)d, height=%(H)d" />
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: %(W)dpx; height: %(H)dpx; overflow: hidden; background: %(mesa)s; }
      @font-face { font-family: 'Archivo'; font-weight: 100 900; font-stretch: 62%% 125%%; src: url('assets/fonts/archivo-wdth.woff2') format('woff2'); }
      @font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url('assets/fonts/jetbrains-mono-var.woff2') format('woff2'); }
      @font-face { font-family: 'Instrument Serif'; font-style: italic; font-weight: 400; src: url('assets/fonts/instrument-serif-400i.woff2') format('woff2'); }
      #root { position: absolute; inset: 0; font-family: 'Archivo', sans-serif; }
      #fondo, #velo { position: absolute; inset: 0; width: %(W)dpx; height: %(H)dpx; }
      #velo { background: %(mesa)s; }
      #av3 { position: absolute; left: %(x0)dpx; top: %(by)dpx; width: %(col)dpx; height: 6px; }
      #av3 i { position: absolute; top: 0; height: 6px; border-radius: 3px; overflow: hidden; background: %(filo)s; }
      #av3 i.ya { background: %(papel)s; }
      #av3 i.an { background: %(anunciofilo)s; }
      #av3 i.an b { display: block; height: 100%%; background: %(anuncio)s; }
%(css)s
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="%(D).4f" data-width="%(W)d" data-height="%(H)d">
      <img id="fondo" class="clip" data-start="0" data-duration="%(D).4f" data-track-index="0" data-layout-ignore src="assets/fondo.png" alt="" />
      <div id="velo" class="clip" data-start="0" data-duration="%(D).4f" data-track-index="1" data-layout-ignore></div>
      <div id="av3" class="clip" data-start="0" data-duration="%(D).4f" data-track-index="2" data-layout-ignore>%(barra)s</div>
      <div id="an3" class="clip an-zona" data-start="0" data-duration="%(D).4f" data-track-index="3" data-layout-allow-overlap style="left:%(x0)dpx;top:%(y0)dpx;width:%(col)dpx;height:%(alto)dpx;--an:%(anuncio)s;--an-tinta:%(anunciotinta)s;--an-filo:%(anunciofilo)s;--an-papel:%(papel)s;--an-oscuro:%(tinta)s;--an-mesa:%(mesa)s;--an-gris:%(gris)s">
        <div style="zoom:%(zoom)s;width:%(colz)dpx;height:%(altoz)dpx">%(html)s</div>
      </div>%(marco)s
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#velo",{opacity:0},{opacity:.88,duration:.3,ease:"none"},0);
      tl.fromTo("#av3-b",{scaleX:0,transformOrigin:"0%% 50%%"},{scaleX:1,duration:%(D).3f,ease:"none"},0);
%(tl)s
      tl.fromTo("#an3",{opacity:1},{opacity:0,duration:.22,ease:"none",immediateRender:false},%(sale).3f);
      tl.fromTo("#velo",{opacity:.88},{opacity:0,duration:.22,ease:"none",immediateRender:false},%(sale).3f);
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
"""
ZONA3D = {"9:16": {"id": "9x16", "y1": 1280, "zoom": 1}, "4:5": {"id": "4x5", "y1": 1010, "zoom": 0.87}}


def empalme_3d(trabajo, formato, an, st, calidad="standard"):
    """El render de la historia con el anuncio empalmado → ruta (render3d/<fmt>/video_anuncio.mp4). Se rehace solo si el
    render de la historia es más nuevo que el empalme."""
    sys.path.insert(0, os.path.join(RAIZ, "scripts"))
    import maqueta3d as M3
    import mesa as MS
    Fz, Z = ZONA3D[formato], M3.ZONAS[formato]
    base = os.path.join(trabajo, "render3d", Fz["id"])
    placa, out = os.path.join(base, "video.mp4"), os.path.join(base, "video_anuncio.mp4")
    if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(placa):
        return out
    t, d = an["t"], an["dur"]
    A = anuncio_de(an["marca"], an.get("plantilla"))
    A["dur"] = d
    P = os.path.join(base, "anuncio")
    shutil.rmtree(P, ignore_errors=True)
    os.makedirs(os.path.join(P, "assets", "fonts"))
    os.makedirs(os.path.join(P, "render"))
    # el fondo de la pausa: el último cuadro de la historia, desenfocado (los subtítulos y los rótulos que traía no se leen); la
    # barra de progreso se vuelve a dibujar encima, nítida
    ffmpeg("-ss", "%.4f" % max(0.0, t - 1.0 / FPS), "-i", placa, "-frames:v", "1", "-vf", "boxblur=22:2", os.path.join(P, "assets", "fondo.png"))
    for fnt in ("archivo-wdth.woff2", "jetbrains-mono-var.woff2", "instrument-serif-400i.woff2"):
        shutil.copyfile(os.path.join(RAIZ, "design", "fonts", fnt), os.path.join(P, "assets", "fonts", fnt))
    MS.gsap_local(P)
    logo = None
    if A.get("logo"):
        shutil.copyfile(os.path.join(marca_dir(an["marca"]), A["logo"]), os.path.join(P, "assets", A["logo"]))
        logo = "assets/" + A["logo"]
    cuerpo, n, seg = html_de(A, "an3", logo)
    tk = leer(os.path.join(RAIZ, "design", "tokens.json"))["noche"]
    q = tk["paletas"][st.get("paleta") or "obsidiana"]
    col = Z["der"] - Z["izq"]
    trs = tramos_barra3d(an["actos"], an["total"], t)
    libre_px = col - BARRA3D_HUECO * (len(trs) - 1) - BARRA3D_PX
    unidad, x_, barra = libre_px / sum(x["flex"] for x in trs if not x.get("an")), 0.0, ""
    for tr in trs:   # la misma barra que trae el render: lo ya visto, el tramo amarillo que se llena y lo que falta
        w_ = BARRA3D_PX if tr.get("an") else tr["flex"] * unidad
        barra += ('<i class="an" style="left:%.2fpx;width:%.2fpx"><b id="av3-b"></b></i>' % (x_, w_) if tr.get("an")
                  else '<i%s style="left:%.2fpx;width:%.2fpx"></i>' % (' class="ya"' if tr["z"] <= t + 0.05 else "", x_, w_))
        x_ += w_ + BARRA3D_HUECO
    y0, z = Z["barra_y"] + 48, Fz["zoom"]
    alto = Fz["y1"] - y0
    C = colores()
    marco = '\n      <div class="an-marco clip" data-start="0" data-duration="%.4f" data-track-index="4" data-layout-ignore style="--an:%s"></div>' % (d, C["anuncio"]) \
        if plantillas()[A["plantilla"]].get("marco") else ""
    open(os.path.join(P, "index.html"), "w", encoding="utf-8").write(CLIP3D % dict(
        C, W=Z["W"], H=Z["H"], D=d, mesa=q["fondo_golpe"], papel=tk["texto"], tinta=tk["tinta_sobre_acento"], gris=q["serie"][2], css=css(),
        by=Z["barra_y"], barra=barra, filo="rgba(246,242,232,.28)", x0=Z["izq"], y0=y0, col=col, alto=alto, zoom=z, colz=int(col / z), altoz=int(alto / z), html=cuerpo,
        marco=marco, tl="\n".join("      " + x for x in tweens(A, "an3", n, seg)), sale=max(0.3, d - 0.25)))
    escribir(os.path.join(P, "hyperframes.json"), {"$schema": "https://hyperframes.heygen.com/schema/hyperframes.json",
                                                    "registry": "https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry",
                                                    "paths": {"blocks": "compositions", "components": "compositions/components", "assets": "assets"},
                                                    "media": {"autoProxy": True}, "authoringSkill": "hyperframes"})
    escribir(os.path.join(P, "meta.json"), {"id": "anuncio-%s" % Fz["id"], "name": "anuncio (%s)" % formato})
    registro = os.path.join(P, "render", "render.log")
    rc, vencido = MS.render_hf(P, ["--quality", calidad, "--workers", "1", "-o", "render/video.mp4"], MS.limite_render(d), registro)
    clip = os.path.join(P, "render", "video.mp4")
    if rc or vencido or not os.path.exists(clip):
        raise RuntimeError("el clip del anuncio no se renderizó (%s)" % rel(registro))
    ffmpeg("-i", placa, "-i", clip, "-filter_complex",
           "[0:v]trim=0:%.4f,setpts=PTS-STARTPTS,fps=%d,format=yuv420p[a];[0:v]trim=start=%.4f,setpts=PTS-STARTPTS,fps=%d,format=yuv420p[c];"
           "[1:v]trim=0:%.4f,setpts=PTS-STARTPTS,fps=%d,scale=%d:%d,format=yuv420p[b];[a][b][c]concat=n=3:v=1:a=0[v]" % (t, FPS, t, FPS, d, FPS, Z["W"], Z["H"]),
           "-map", "[v]", "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-pix_fmt", "yuv420p", "-r", str(FPS), "-an", out)
    print("anuncio %s: empalmado a los %.1f s (%.1f s) → %s" % (formato, t, d, rel(out)))
    return out


def inyectar_3d(trabajo, fv, st, mid, plantilla, tras, sin_aprobar):
    ft = os.path.join(trabajo, "tiempos.json")
    if not os.path.exists(ft):
        return 1, "no hay tiempos.json en %s: el anuncio entra sobre un video ya producido" % rel(trabajo)
    T = leer(ft)
    es = T["escenas"]
    total = float(T["total_s"])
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
    tope, de = techo(st)
    if total + dur > tope:
        return 1, "AD2 con el anuncio el video duraría %.0f s: pasa de los %d s de %s" % (total + dur, tope, de)
    E = {"transicion_s": 0.0, "escenas": [{"n": e["n"], "dur": e["dur"], "tipo": "gancho" if k == 0 else "cierre" if k == len(es) - 1 else "escena"}
                                          for k, e in enumerate(es)]}
    i, fr = colocar(E, tras)
    if i is None:
        return 1, fr
    sal, sin = os.path.join(trabajo, "salida"), os.path.join(trabajo, "salida", "sin_anuncio")
    if os.path.isdir(sal) and not os.path.isdir(sin) and not st.get("anuncio"):
        os.makedirs(sin)
        for n in sorted(os.listdir(sal)):
            if os.path.isfile(os.path.join(sal, n)):
                shutil.copy2(os.path.join(sal, n), os.path.join(sin, n))
    voz_escena(trabajo, A, dur)
    st["anuncio"] = dict({"marca": mid, "plantilla": A["plantilla"], "pedido": "usuario", "tras": "e%d" % es[i]["n"], "dur": round(dur, 3)},
                         **({"sin_aprobar": True} if sin_aprobar else {}))
    escribir(fv, st)
    return 0, "anuncio «%s» (%s, %.1f s) tras e%d, al %.0f %% · el video pasa de %.1f a %.1f s · sigue: video3d.py producir %s --desde tiempos --sin-escucha" % (
        mid, A["plantilla"], dur, es[i]["n"], fr * 100, total, total + dur, rel(trabajo))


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
        emp = os.path.join(marca_dir(a.id), "empresa.md")
        if not os.path.exists(emp):
            open(emp, "w", encoding="utf-8").write(EMPRESA % {"nombre": a.nombre})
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


ARCHIVOS = ("video.mp4", "video_4x5.mp4", "subtitulos.srt")


def caption_con_publicidad(texto, nombre):
    """caption.md con la publicidad declarada: un aviso arriba y «Publicidad: <marca>» al final del bloque de cada app."""
    linea = "Publicidad: %s" % nombre
    if linea in texto:
        return texto
    out, dentro = [], False
    for ln in texto.split("\n"):
        if ln.strip() == "```":
            if dentro:
                out.append(linea)
            dentro = not dentro
        out.append(ln)
    aviso = ("**Este video lleva un anuncio de %s.** Al publicarlo, activa en cada app la etiqueta de contenido de marca o "
             "colaboración pagada. La versión sin anuncio está en `sin_anuncio/`.\n" % nombre)
    # V5h (usuario, 2026-12-13): la línea de publicidad va antes de los hashtags, que siempre cierran el bloque
    return aviso + "\n" + HT.arreglar_md("\n".join(out))


def cmd_entregar(a):
    """La versión con anuncio pasa a ser la de la carpeta de entrega; la que estaba queda en <DESTINO>/sin_anuncio/."""
    import datetime
    trabajo = os.path.abspath(a.trabajo)
    f3, st3 = estado_3d(trabajo)
    fv = os.path.join(trabajo, "video.json")
    st = st3 if f3 else (leer(fv) if os.path.exists(fv) else {})
    an = st.get("anuncio")
    if not an:
        return falla("este trabajo no tiene anuncio (anuncio.py inyectar %s --marca …)" % rel(trabajo))
    f = revisar(trabajo)
    if f:
        return falla("\n".join(f))
    destino = a.destino or st.get("ruta")
    if not destino:
        return falla("--destino: la carpeta de entrega del video (la que imprimió `entregar`)")
    destino = os.path.join(RAIZ, destino) if not os.path.isabs(destino) else destino
    sal = os.path.join(trabajo, "salida")
    if not os.path.isdir(destino) or not os.path.exists(os.path.join(destino, "video.mp4")):
        return falla("%s no es una entrega (no trae video.mp4): entrega primero el video con su flujo" % rel(destino))
    for n in ARCHIVOS[:2]:
        if not os.path.exists(os.path.join(sal, n)):
            return falla("falta salida/%s con el anuncio: vuelve a grabar y montar los dos formatos" % n)
    d_sin = duracion(os.path.join(sal, "sin_anuncio", "video.mp4")) if os.path.exists(os.path.join(sal, "sin_anuncio", "video.mp4")) else None
    d_con = duracion(os.path.join(sal, "video.mp4"))
    if d_sin is not None and d_con - d_sin < DUR_MIN - 1.0:
        return falla("salida/video.mp4 dura %.1f s y el de sin anuncio %.1f s: el video aún no se ha vuelto a montar con el anuncio" % (d_con, d_sin))
    sin = os.path.join(destino, "sin_anuncio")
    if not os.path.isdir(sin):   # la entrega que había es la versión sin anuncio: se guarda una vez
        os.makedirs(sin)
        for n in ARCHIVOS + ("caption.md",):
            if os.path.exists(os.path.join(destino, n)):
                shutil.copy2(os.path.join(destino, n), os.path.join(sin, n))
    for n in ARCHIVOS:
        if os.path.exists(os.path.join(sal, n)):
            shutil.copy2(os.path.join(sal, n), os.path.join(destino, n))
    nombre = None if an["marca"] == LIBRE else marca(an["marca"])["nombre"]
    fc = os.path.join(sin, "caption.md")
    if nombre and os.path.exists(fc):
        open(os.path.join(destino, "caption.md"), "w", encoding="utf-8").write(caption_con_publicidad(open(fc, encoding="utf-8").read(), nombre))
    fe = os.path.join(trabajo, "escenas.json")
    en = (leer(fe).get("anuncio") or {}).get("en") if os.path.exists(fe) and not f3 else None
    if f3:
        en = t_3d(st, leer(os.path.join(trabajo, "tiempos.json"))["escenas"])
    escribir(os.path.join(destino, "anuncio.json"), {"marca": an["marca"], "nombre": nombre, "plantilla": an.get("plantilla"), "en_s": en,
                                                     "dur_s": round(d_con - d_sin, 1) if d_sin is not None else None, "duracion_s": round(d_con, 1),
                                                     "fecha": datetime.date.today().isoformat(), "pedido": an.get("pedido")})
    print("entregado con anuncio en %s (%.1f s) · sin anuncio: %s · sigue: memoria.py --anuncio %s" % (rel(destino), d_con, rel(sin), rel(destino)))
    return 0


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
    p = sub.add_parser("entregar")
    p.add_argument("trabajo")
    p.add_argument("--destino", help="la carpeta de entrega (en /video-3d sale de video3d.json → ruta)")
    p.set_defaults(fn=cmd_entregar)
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
