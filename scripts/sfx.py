#!/usr/bin/env python3
"""Biblioteca FIJA de efectos de sonido de /video (design/sfx/). Se generó UNA sola vez con el nodo `sfx` de
ElevenLabs (eleven_text_to_sound_v2) y queda congelada: /video nunca genera efectos ni música.

  sfx.py --importar URLS.json   descarga cada efecto ({"whoosh": "<content_url>", …}), lo recorta (silencio inicial),
                                lo pasa a WAV mono 48 kHz 16-bit con pico común −3 dBFS y escribe/actualiza catalogo.json
                                (acepta también {"whoosh": {"url": …, "generation_id": …, "flow_id": …}})
  sfx.py --check                K2: catálogo completo (los 30 ids fijos), archivos presentes, duración coherente
  sfx.py                        lista el catálogo

Exit: 0 ok · 1 falla · 2 uso incorrecto.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import urllib.request
import wave

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(RAIZ, "design", "sfx")
CATALOGO = os.path.join(DIR, "catalogo.json")
PICO_DB = -3.0
# id → (uso, duración pedida, prompt, prompt_influence, ganancia relativa en la mezcla)
EFECTOS = {
    "whoosh": ("entrada de tarjeta", 0.7, "Short soft air whoosh, smooth and dry, close-mic, no tail", 0.6, -18),
    "tic": ("fin de conteo", 0.5, "Single short dry wooden tick, like a soft pencil tap on a desk, no reverb", 0.7, -14),
    "pulso": ("cifra del gancho completa", 0.6, "Single soft deep thump, muted kick-like, dry, quick decay", 0.6, -10),
    "impacto": ("escena golpe", 0.9, "Short cinematic impact with a muted low boom and a subtle tight click, dry, fast decay", 0.6, -10),
    "grave": ("giro (enlace «pero»)", 1.4, "Deep low sub-bass drop hit with a slow dark tail, cinematic, no high frequencies", 0.6, -8),
    "riser": ("2 s antes del pago", 2.0, "Two second tense filtered noise riser building steadily and cutting off cleanly at the end", 0.7, -16),
    "resolucion": ("pregunta del cierre", 1.6, "Soft warm synth pad chord swelling gently and resolving, short, calm", 0.5, -14),
    "foco": ("inicio del zoom", 0.6, "Very subtle soft airy sweep, quiet, like a slow breath, short", 0.5, -22),
    # /congreso (2026-11-04, aprobado por el usuario): el hemiciclo que se llena, el resultado y el sello
    "voto": ("cada tanda de asientos del hemiciclo", 0.25, "Single tiny soft UI pop, like a bubble click on a touchscreen, very short, dry, no tail", 0.7, -20),
    "mazo": ("resultado de la votación", 0.9, "Single wooden gavel strike on a sound block in a large hall, short natural tail", 0.7, -10),
    "sello": ("sello sobre papel", 0.6, "Single rubber stamp pressed firmly on paper on a wooden desk, dry thud, close-mic", 0.7, -12),
    # dinamismo (2026-11-06, aprobado por el usuario): transición rápida, entrada de un documento, subrayado
    "whip": ("transición rápida (whip) en un «pero»", 0.4, "Very fast short swish whip pan, airy, crisp, dry, no tail, subtle", 0.7, -18),
    "papel": ("entrada de un documento o recorte", 0.6, "Single sheet of paper slid quickly onto a wooden desk, soft dry rustle, close-mic, short", 0.7, -20),
    "marcador": ("subrayado de una fecha o cifra", 0.5, "Quick felt-tip marker stroke on paper, short soft squeak, dry, close-mic", 0.7, -24),
    # mesa con oficio (2026-11-18, aprobado por el usuario): un sonido por tipo de pieza, para que «papel» deje de
    # sonar con todo (propuesta «Mesa dinámica»)
    "obturador": ("entrada de una foto", 0.8, "Single vintage film camera shutter click with a short film advance lever, dry, close-mic, no tail", 0.7, -16),
    "polaroid": ("foto que se revela (polaroid)", 1.6, "Instant camera shutter click followed by the short motorized whir of the print ejecting, dry, close-mic", 0.7, -16),
    "teclas": ("texto que se teclea (lugar, fecha, expediente)", 1.2, "Quick burst of manual typewriter keystrokes, about eight crisp mechanical key strikes, dry, close-mic, no bell", 0.7, -18),
    "campanilla": ("fin de una línea tecleada", 0.8, "Single small typewriter carriage return bell ding, bright, short natural ring, dry", 0.7, -22),
    "cuerda": ("hilo que se tiende entre dos fotos", 0.8, "Taut thin string pulled tight and plucked once, short low twang with a slight creak, dry, close-mic", 0.7, -18),
    "hojas": ("calendario que pasa hojas (salto de tiempo)", 1.2, "Quick flurry of paper calendar pages flipping rapidly, crisp dry rustles, close-mic, short", 0.7, -18),
    "carpeta": ("carpeta de tramo (cambio de acto)", 1.0, "Thick cardboard file folder closing and sliding across a wooden desk, soft dry slap, close-mic", 0.7, -14),
    "alfiler": ("alfiler que cae en el mapa", 0.5, "Single push pin pressed into a cork board, short soft tick with a tiny thud, dry, close-mic", 0.7, -16),
    "escaner": ("luz de escáner sobre un documento", 1.4, "Short flatbed scanner light sweep, soft electronic motor hum gliding once across, quiet, dry", 0.6, -22),
    "casete": ("inicio de una cita grabada (video, audio, llamada)", 1.0, "Cassette tape recorder play button pressed with a mechanical clunk and brief soft tape hiss, dry, close-mic", 0.7, -16),
    # lampara: el primer prompt («soft … small») salió mudo (pico −42 dB); este es el segundo
    "lampara": ("luz sobre la pieza nombrada", 0.5, "Single crisp desk lamp push-button switch click, clearly audible plastic click, dry, close-mic, no tail", 0.8, -18),
    "roce": ("foto o ficha que se voltea", 0.6, "Single photo print flipped over on a wooden desk, quick soft paper swish and light tap, dry, close-mic", 0.7, -20),
    "disco": ("objeto que entra (un disco)", 1.4, "Compact disc sliding out of a paper sleeve and spinning briefly on a desk, soft plastic whirr settling to a stop, dry", 0.6, -18),
    # segunda tanda de la mesa (m397, aprobado por el usuario 2026-11-20): los tres que quedaron sin generar
    "billetes": ("billetes que pasan de mano (ruta del dinero)", 1.0, "Short stack of paper banknotes riffled quickly with the thumb, crisp dry paper flutter, close-mic, no tail", 0.7, -18),
    "impresora": ("ticket o recibo que se imprime", 1.4, "Small thermal receipt printer printing a short receipt, quick buzzing feed and a tiny paper tear, dry, close-mic", 0.7, -18),
    "tictac": ("reloj que avanza (horas que pasan)", 1.6, "Mechanical wall clock ticking four times, steady crisp tick-tock, dry, close-mic, no chime", 0.7, -18),
}
IDS = tuple(EFECTOS)


def leer(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def duracion_wav(p):
    with wave.open(p, "rb") as w:
        return w.getnframes() / float(w.getframerate())


def pico_db(p):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", "volumedetect", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    m = re.search(r"max_volume:\s*(-?[\d.]+) dB", out)
    return float(m.group(1)) if m else 0.0


def importar(ruta_urls):
    urls = leer(ruta_urls)
    os.makedirs(DIR, exist_ok=True)
    cat = leer(CATALOGO) if os.path.exists(CATALOGO) else {"version": 1, "efectos": []}
    por_id = {e["id"]: e for e in cat.get("efectos", [])}
    for sid, item in urls.items():
        if sid not in EFECTOS:
            print("ERROR: «%s» no es un efecto de la biblioteca (%s)" % (sid, ", ".join(IDS)), file=sys.stderr)
            return 1
        url = item["url"] if isinstance(item, dict) else item
        uso, dur, prompt, infl, gan = EFECTOS[sid]
        crudo = os.path.join(DIR, "_%s.crudo" % sid)
        tmp = os.path.join(DIR, "_%s.tmp.wav" % sid)
        final = os.path.join(DIR, "%s.wav" % sid)
        urllib.request.urlretrieve(url, crudo)
        # recorte del silencio inicial y final, 48 kHz mono, fade de salida de 50 ms
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", crudo, "-af",
                        "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,aresample=48000,"
                        "areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.05,"
                        "afade=t=in:st=0:d=0.05,areverse", "-ac", "1", "-c:a", "pcm_s16le", tmp], check=True)
        ajuste = PICO_DB - pico_db(tmp)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-af", "volume=%.2fdB" % ajuste,
                        "-ac", "1", "-c:a", "pcm_s16le", final], check=True)
        os.remove(crudo)
        os.remove(tmp)
        por_id[sid] = {"id": sid, "archivo": "%s.wav" % sid, "duracion_s": round(duracion_wav(final), 3), "uso": uso,
                       "ganancia_db": gan, "prompt": prompt, "prompt_influence": infl,
                       "generation_id": item.get("generation_id") if isinstance(item, dict) else None,
                       "flow_id": item.get("flow_id") if isinstance(item, dict) else None}
        print("%-11s %.2f s → %s" % (sid, por_id[sid]["duracion_s"], os.path.relpath(final, RAIZ)))
    cat = {"version": 1,
           "_comentario": "Biblioteca FIJA de efectos de /video, generada UNA vez con el nodo sfx (eleven_text_to_sound_v2) "
                          "e importada con scripts/sfx.py --importar. /video nunca genera efectos; para cambiar uno, "
                          "reimportar la url de otra variación.",
           "efectos": [por_id[i] for i in IDS if i in por_id]}
    with open(CATALOGO, "w", encoding="utf-8") as f:
        json.dump(cat, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("→ %s (%d efectos)" % (os.path.relpath(CATALOGO, RAIZ), len(cat["efectos"])))
    return 0


def fallas_k2():
    """K2: lista de fallas del catálogo de efectos (vacía si está completo y coherente)."""
    out = []
    if not os.path.exists(CATALOGO):
        return ["K2 falta design/sfx/catalogo.json (biblioteca de efectos de /video)"]
    try:
        cat = leer(CATALOGO)
    except ValueError as e:
        return ["K2 catalogo.json ilegible: %s" % e]
    vistos = {}
    for i, e in enumerate(cat.get("efectos", [])):
        sid = e.get("id")
        if sid in vistos:
            out.append("K2 efecto repetido %s" % sid)
        vistos[sid] = e
        if sid not in EFECTOS:
            out.append("K2 efectos[%d] id %r no es uno de los fijos (%s)" % (i, sid, ", ".join(IDS)))
            continue
        ruta = os.path.join(DIR, str(e.get("archivo", "")))
        if not os.path.isfile(ruta):
            out.append("K2 %s: falta design/sfx/%s" % (sid, e.get("archivo")))
            continue
        try:
            real = duracion_wav(ruta)
        except (wave.Error, EOFError) as ex:
            out.append("K2 %s: %s no es un WAV válido (%s)" % (sid, e.get("archivo"), ex))
            continue
        if not 0.1 <= real <= 4.0:   # 0.1: el pop de un asiento (voto) es más corto que un tic
            out.append("K2 %s: dura %.2f s (se espera 0.1–4 s)" % (sid, real))
        if abs(real - float(e.get("duracion_s") or 0)) > 0.05:
            out.append("K2 %s: duracion_s %s no coincide con el archivo (%.2f s)" % (sid, e.get("duracion_s"), real))
        if not -40 <= float(e.get("ganancia_db", 1)) <= 0:
            out.append("K2 %s: ganancia_db %s fuera de −40–0" % (sid, e.get("ganancia_db")))
    for sid in IDS:
        if sid not in vistos:
            out.append("K2 falta el efecto «%s» (%s)" % (sid, EFECTOS[sid][0]))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--importar", metavar="URLS.json")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    if a.importar:
        return importar(a.importar)
    if a.check:
        f = fallas_k2()
        for x in f:
            print("FALLA", x)
        print("[sfx] %d efecto(s) · %d falla(s)" % (len(IDS), len(f)))
        return 1 if f else 0
    if not os.path.exists(CATALOGO):
        print("sin catálogo: genera los efectos una vez y corre sfx.py --importar (ver referencias/flujo-video.md)")
        return 1
    for e in leer(CATALOGO)["efectos"]:
        print("%-11s %.2f s  %+3d dB · %s" % (e["id"], e["duracion_s"], e["ganancia_db"], e["uso"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
