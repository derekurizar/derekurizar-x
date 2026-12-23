#!/usr/bin/env python3
"""Los hashtags van siempre al final del caption (usuario, 2026-12-13; regla V5h).

En el texto para publicar de cada app (TikTok, Instagram, Facebook, YouTube Shorts) los hashtags cierran el texto:
después del primer hashtag no va nada más que hashtags. Excepción: la primera línea del caption de Shorts es el título
de YouTube y lleva su #Shorts; esa línea no cuenta.

Lo usan los gates de los guiones (video.py, video3d.py, historia.py), quien escribe caption.md (video.escribir_caption,
anuncio.py) y validate.py, que revisa todo caption.md entregado.

Uso:
  python3 scripts/hashtags.py revisar [caption.md …]   # sin archivos: todo caption.md entregado; exit 1 si alguno falla
  python3 scripts/hashtags.py arreglar caption.md …    # mueve los hashtags al final de cada bloque (escribe el archivo)
  python3 scripts/hashtags.py --vectores               # prueba los casos de este archivo
Salida: 0 ok · 1 falla · 2 uso incorrecto
"""
import argparse
import glob
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RE_HASHTAG = re.compile(r"(?<![\w&#/])#\w+")
# las carpetas de entrega (sesiones/ es memoria de trabajo y queda fuera)
ENTREGAS = ("hilos", "datos", "historias", "series", "explicaciones", "videos3d", "congreso", "express-historia",
            "investigacion")


def _es_titulo(clave):
    return "shorts" in str(clave or "").lower() or "youtube" in str(clave or "").lower()


def texto_tras_hashtags(texto, titulo=False):
    """El primer texto que no es hashtag y viene después del primer hashtag (None si los hashtags ya van al final).
    `titulo`: la primera línea es el título de Shorts y no cuenta."""
    lineas = str(texto or "").strip().splitlines()
    cuerpo = "\n".join(lineas[1:] if titulo else lineas)
    m = RE_HASHTAG.search(cuerpo)
    if not m:
        return None
    resto = RE_HASHTAG.sub(" ", cuerpo[m.end():])
    resto = re.sub(r"\s+", " ", resto).strip(" ·|,;.-—")
    return resto or None


def al_final(texto, titulo=False):
    """El texto con todos sus hashtags (sin repetir) en una última línea. El título de Shorts conserva los suyos."""
    texto = str(texto or "").strip()
    if texto_tras_hashtags(texto, titulo) is None:
        return texto
    lineas = texto.splitlines()
    cab = lineas[:1] if titulo and lineas else []
    vistos = {t.lower() for t in RE_HASHTAG.findall(cab[0])} if cab else set()
    tags = []
    for t in RE_HASHTAG.findall("\n".join(lineas[len(cab):])):
        if t.lower() not in vistos:
            vistos.add(t.lower())
            tags.append(t)
    cuerpo = []
    for ln in lineas[len(cab):]:
        limpio = re.sub(r"[ \t]{2,}", " ", RE_HASHTAG.sub("", ln)).strip()
        limpio = re.sub(r"\s+([.,;:?!])", r"\1", limpio)
        if limpio or (cuerpo and cuerpo[-1]):   # una línea que solo eran hashtags desaparece; los párrafos se conservan
            cuerpo.append(limpio)
    while cuerpo and not cuerpo[-1]:
        cuerpo.pop()
    return "\n".join(cab + cuerpo + ([" ".join(tags)] if tags else []))


def revisar_captions(cap, codigo="V5h"):
    """Sobre guion.caption ({app: texto}) → fallas."""
    f = []
    for k, v in (cap or {}).items():
        if not isinstance(v, str):
            continue
        resto = texto_tras_hashtags(v, _es_titulo(k))
        if resto:
            f.append("%s caption.%s: los hashtags van al final, y después de ellos viene «%s» (usuario, 2026-12-13)"
                     % (codigo, k, resto[:60]))
    return f


def _bloques(md):
    """(app, inicio, fin, texto) de cada bloque ``` bajo un «## <app>» de caption.md."""
    out, app, dentro, ini = [], None, False, 0
    lineas = md.split("\n")
    for i, ln in enumerate(lineas):
        if not dentro and ln.startswith("## "):
            app = ln[3:].strip()
        elif ln.strip().startswith("```"):
            if dentro:
                out.append((app, ini, i, "\n".join(lineas[ini:i])))
            else:
                ini = i + 1
            dentro = not dentro
    return out


def revisar_md(ruta):
    """Las fallas de un caption.md entregado."""
    md = open(ruta, encoding="utf-8").read()
    f = []
    for app, _, _, txt in _bloques(md):
        if app is None:
            continue   # el bloque «Si lo vas a teclear»: un título sin hashtags
        resto = texto_tras_hashtags(txt, _es_titulo(app))
        if resto:
            f.append("V5h %s · %s: texto después de los hashtags («%s»): van al final (hashtags.py arreglar)"
                     % (os.path.relpath(ruta, RAIZ), app, resto[:60]))
    return f


def arreglar_md(md):
    lineas = md.split("\n")
    for app, ini, fin, txt in reversed(_bloques(md)):
        if app is None:
            continue
        lineas[ini:fin] = al_final(txt, _es_titulo(app)).split("\n")
    return "\n".join(lineas)


def entregados():
    out = []
    for d in ENTREGAS:
        out += glob.glob(os.path.join(RAIZ, d, "**", "caption.md"), recursive=True)
    return sorted(out)


VECTORES = [
    # (texto, titulo, esperado)
    ("Uno. #Guatemala #volcanes", False, "Uno. #Guatemala #volcanes"),
    ("Uno. #Guatemala #volcanes\nDos.", False, "Uno.\nDos.\n#Guatemala #volcanes"),
    ("Uno #A.\n\nDos.\n#B #A", False, "Uno.\n\nDos.\n#A #B"),
    ("Título #Shorts\nCuerpo. #Guatemala", True, "Título #Shorts\nCuerpo. #Guatemala"),
    ("Título #Shorts\n#Guatemala\nMás. #Shorts", True, "Título #Shorts\nMás.\n#Guatemala"),
    ("#Guatemala #ríos\nPublicidad: tasas.gt", False, "Publicidad: tasas.gt\n#Guatemala #ríos"),
    ("Q1,000 & más #1", False, "Q1,000 & más #1"),
]


def main():
    ap = argparse.ArgumentParser(description="Los hashtags van al final del caption (V5h)")
    ap.add_argument("accion", nargs="?", choices=("revisar", "arreglar"))
    ap.add_argument("archivos", nargs="*")
    ap.add_argument("--vectores", action="store_true", help="prueba los casos de este archivo")
    a = ap.parse_args()
    if a.vectores:
        mal = 0
        for txt, tit, esp in VECTORES:
            got = al_final(txt, tit)
            if got != esp or texto_tras_hashtags(got, tit):
                mal += 1
                print("FALLA %r → %r (esperaba %r)" % (txt, got, esp))
        print("[hashtags] %d de %d vectores bien" % (len(VECTORES) - mal, len(VECTORES)))
        return 1 if mal else 0
    if not a.accion:
        ap.print_usage(sys.stderr)
        return 2
    if a.accion == "arreglar":
        if not a.archivos:
            print("arreglar: nombra los caption.md", file=sys.stderr)
            return 2
        for r in a.archivos:
            md = open(r, encoding="utf-8").read()
            nuevo = arreglar_md(md)
            if nuevo != md:
                open(r, "w", encoding="utf-8").write(nuevo)
                print("arreglado: %s" % os.path.relpath(os.path.abspath(r), RAIZ))
        return 0
    f = []
    for r in a.archivos or entregados():
        f += revisar_md(r)
    for x in f:
        print(x)
    print("[hashtags] %d falla(s)" % len(f))
    return 1 if f else 0


if __name__ == "__main__":
    sys.exit(main())
