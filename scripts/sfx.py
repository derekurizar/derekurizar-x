#!/usr/bin/env python3
"""Biblioteca FIJA de efectos de sonido de /video (design/sfx/). Se generó UNA sola vez con el nodo `sfx` de
ElevenLabs (eleven_text_to_sound_v2) y queda congelada: /video nunca genera efectos ni música.

  sfx.py --importar URLS.json   descarga cada efecto ({"whoosh": "<content_url>", …}), lo recorta (silencio inicial),
                                lo pasa a WAV mono 48 kHz 16-bit con pico común −3 dBFS y escribe/actualiza catalogo.json
                                (acepta también {"whoosh": {"url": …, "generation_id": …, "flow_id": …}}). Con
                                {"retumbo": {"archivo": "ruta/local.mp3", …}} importa un archivo LOCAL (ruta relativa al
                                JSON; `archivo_local` también vale) y lo convierte según su CLASE (ver abajo)
  sfx.py --check                K2: catálogo completo (los ids fijos de las tres clases), archivos presentes, duración y
                                nivel según su clase, la costura de cada ambiente
  sfx.py [--clase C]            lista el catálogo (o solo una clase)

Tres clases (m608, 2026-12-01: el usuario pidió que la biblioteca creciera con sonidos del mundo para /video-3d):
  interfaz  los 30 de siempre (EFECTOS): la mesa, /video y los demás flujos; 0.1–4 s, recorte de silencios, pico −3 dBFS
  evento    lo que pasa en una maqueta (MUNDO: retumbo, derrumbe…): ≤ 5 s; conversión en coma flotante, recorte solo
            del silencio inicial, pico −3 dBFS y fundido de salida corto (el de apagon, 0.6 s: no llega solo al silencio)
  ambiente  la cama de un mundo (amb-*): un bucle de 8–15 s SIN recortes ni fundidos, remuestreado envuelto para que la
            costura quede como en el original, a −23 LUFS; K2 comprueba la costura (salto y curvatura en la unión)
Los demás flujos solo conocen IDS (interfaz); /video-3d conoce TODOS.

Exit: 0 ok · 1 falla · 2 uso incorrecto.
"""
import argparse
import array
import json
import math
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
IDS = tuple(EFECTOS)   # los 30 de interfaz: lo único que conocen la mesa, /video y los demás flujos
# m608 (usuario, 2026-12-01: «la biblioteca crece»): los sonidos del MUNDO de /video-3d, generados una vez con el mismo nodo
# (flow 7AEJowX4G2lCSg7hbDj7) y elegidos por medidas. id → (clase, uso, duración pedida, prompt, prompt_influence,
# ganancia en la mezcla). Eventos: la ganancia lleva cada uno a ≈ −28 LUFS en la mezcla (la voz va a −18: ≈ 10 LU debajo).
# Ambientes: archivo a −23 LUFS y −21 dB en la mezcla = 26 LU bajo la voz (la cama de un mundo, CAMA_BAJO_VOZ en video3d.py)
MUNDO = {
    "retumbo": ("evento", "sacudida: terremoto, casas que se mecen, onda, ruptura", 4.0, "Earthquake shaking a house: windows, dishes and furniture rattling loudly and roof tiles clattering over a low ground rumble, clearly audible mid-range, swells and fades, no voices, no music", 0.6, -7),
    "derrumbe": ("evento", "deslave, alud: tierra y rocas que bajan", 4.0, "Landslide: a heavy mass of wet earth and rocks sliding and tumbling down a slope, ends in a deep thud, no voices, no music", 0.6, -7),
    "hundimiento": ("evento", "el suelo que cede: hundimiento, socavón, bus que cae", 3.0, "Ground collapsing: pavement and soil caving in with a deep hollow thud and falling debris, no voices", 0.6, -2),
    "crujido": ("evento", "grieta en un muro o en la vía", 2.0, "Concrete and masonry cracking and splitting, dry structural crack with small debris falling, close-mic, short tail", 0.65, -2),
    "crecida": ("evento", "el agua que sube o se junta: crecida, embalse, vertedero, confluencia", 4.0, "Sudden surge of rushing floodwater, heavy turbulent river swelling fast, powerful low roar, no voices, no music", 0.6, -10),
    "trueno": ("evento", "la lluvia que empieza (al inicio de llover)", 3.5, "A single thunder clap rolling away into the distance, no rain, no voices", 0.6, -9),
    "erupcion": ("evento", "erupción: flujo piroclástico, magma", 4.0, "Volcanic eruption blast: deep explosive boom followed by a roaring ash column, distant and powerful, heavy low end, no voices", 0.6, -11),
    "corriente": ("evento", "la energía que llega: energizar, transmitir", 2.0, "Electrical transformer powering up: a heavy breaker switch clunk right at the start, then a loud buzzing mains hum rising and holding, no silence at the start, no voices", 0.65, -11),
    "apagon": ("evento", "la energía que se va: apagar", 1.8, "Electric power shutting down: descending hum winding down to silence with a soft click, short", 0.65, -14),
    "turbina": ("evento", "máquina que arranca: turbina, ingenio", 3.5, "Large industrial turbine spinning up, rising mechanical whine over a heavy machinery hum, no voices", 0.6, -13),
    "frenazo": ("evento", "un vehículo que frena", 1.6, "Car tires screeching on asphalt in a short hard brake, no crash, no horn", 0.65, -17),
    "vapor": ("evento", "vapor o fuga a presión: geotermia, fuga", 2.5, "Burst of pressurized steam hissing out of a pipe, strong at first then easing, no voices", 0.6, -15),
    "filtracion": ("evento", "agua que se infiltra o recarga el suelo", 3.0, "Water seeping and trickling down through soil and gravel, soft and close, no birds, no voices", 0.6, -1),
    "amb-lluvia": ("ambiente", "cama: mientras llueve", 12.0, "Steady heavy tropical rain falling on roofs and vegetation, constant, no thunder, no voices, no music", 0.5, -21),
    "amb-rio": ("ambiente", "cama: junto a un río", 12.0, "River flowing steadily over rocks, constant water stream, natural, no birds, no voices", 0.5, -21),
    "amb-viento": ("ambiente", "cama: ladera o cumbre con viento", 12.0, "Wind blowing through tall grass and pine trees on a hillside, airy rustling whoosh with clear mid and high frequencies, steady and even, no voices, no music, no low rumble", 0.5, -21),
    "amb-ciudad": ("ambiente", "cama: ciudad de día (tráfico lejano)", 12.0, "Distant city traffic ambience: steady hum of cars and buses, an occasional far horn, daytime, no close voices, no music", 0.5, -21),
    "amb-pueblo": ("ambiente", "cama: plaza de un pueblo de día", 12.0, "Small town plaza ambience: distant people murmuring, a few birds, light daytime activity, no music, no intelligible words", 0.5, -21),
    "amb-campo": ("ambiente", "cama: campo de día", 12.0, "Countryside daytime ambience: birds singing, light breeze in the trees, a few insects, peaceful, no voices", 0.5, -21),
    "amb-noche": ("ambiente", "cama: de noche (grillos, ranas)", 12.0, "Tropical night ambience: crickets and a few frogs, calm and steady, no voices, no music", 0.5, -21),
    "amb-selva": ("ambiente", "cama: selva o bosque húmedo", 12.0, "Dense tropical rainforest ambience: insects, distant exotic birds, humid air, steady, no voices", 0.5, -21),
    "amb-fabrica": ("ambiente", "cama: dentro de una planta o fábrica", 12.0, "Industrial plant interior ambience: steady heavy machinery hum and conveyor rumble, constant, no voices, no alarms", 0.5, -21),
    "amb-subsuelo": ("ambiente", "cama: bajo tierra (túnel, colector)", 12.0, "Underground concrete tunnel room tone: steady soft air hiss with a faint constant water trickle, even level, no drone, no musical tones, no music, no voices", 0.55, -21),
    "amb-costa": ("ambiente", "cama: orilla de lago o costa en calma", 12.0, "Small lake waves lapping gently and continuously at a pebble shore, even and steady level, no big waves, no wind, no birds, no voices", 0.55, -21),
}
IDS_MUNDO = tuple(MUNDO)
TODOS = IDS + IDS_MUNDO
CLASES = ("interfaz", "evento", "ambiente")
FUNDIDO_EVENTO = {"apagon": 0.6}   # s de fundido de salida al importar (los demás, 30 ms): apagon no llega solo al silencio
# K2 por clase: duración (s); el ambiente además su nivel y su costura
DURACION_CLASE = {"interfaz": (0.1, 4.0), "evento": (0.3, 5.0), "ambiente": (8.0, 15.0)}
AMBIENTE_LUFS, AMBIENTE_LUFS_TOL = -23.0, 1.0
COSTURA_SALTO_MAX, COSTURA_CURVA_MAX = 1.0, 3.0   # el salto y la curvatura en la unión, en veces el p99.9 de los de adentro


def clase_de(sid):
    """La clase de un id de la biblioteca (None si no es de la biblioteca)."""
    return "interfaz" if sid in EFECTOS else (MUNDO[sid][0] if sid in MUNDO else None)


def ids_de(clase):
    return tuple(i for i in TODOS if clase_de(i) == clase)


def ficha_de(sid):
    """(uso, duración pedida, prompt, prompt_influence, ganancia) de cualquier id."""
    return EFECTOS[sid] if sid in EFECTOS else MUNDO[sid][1:]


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


def _tasa(ruta):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=sample_rate", "-of", "csv=p=0", ruta],
                         capture_output=True, text=True).stdout.strip()
    return int(out or 48000)


def _mono(ruta, tasa):
    """El archivo en mono (media de los dos canales), en coma flotante, a su tasa."""
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", ruta, "-f", "f32le", "-ac", "2", "-ar", str(tasa), "-"], capture_output=True, check=True)
    a = array.array("f")
    a.frombytes(r.stdout)
    return array.array("f", [(x + y) * 0.5 for x, y in zip(a[0::2], a[1::2])])


def _remuestrear(x, tasa):
    if tasa == 48000:
        return array.array("f", x)
    r = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(tasa), "-ac", "1", "-i", "-", "-af",
                        "aresample=48000:filter_size=128:cutoff=0.975", "-f", "f32le", "-ac", "1", "-"],
                       input=x.tobytes(), capture_output=True, check=True)
    a = array.array("f")
    a.frombytes(r.stdout)
    return a


def _a_wav(ruta, x):
    ints = array.array("h", [max(-32768, min(32767, int(round(v * 32767.0)))) for v in x])
    with wave.open(ruta, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(48000)
        w.writeframes(ints.tobytes())


def lufs(ruta=None, f32=None):
    """LUFS integrado de un WAV (o de muestras mono 48 kHz en coma flotante)."""
    cmd = ["ffmpeg", "-hide_banner", "-nostats"] + (["-i", ruta] if ruta else ["-f", "f32le", "-ar", "48000", "-ac", "1", "-i", "-"])
    out = subprocess.run(cmd + ["-af", "ebur128=peak=true", "-f", "null", "-"], input=f32.tobytes() if f32 is not None else None,
                         capture_output=True).stderr.decode()
    m = re.search(r"I:\s+(-?[\d.]+) LUFS", out[out.rfind("Summary:"):])
    return float(m.group(1)) if m else -70.0


def convertir_evento(fuente, final, fundido=0.03):
    """Evento: todo en coma flotante y a 16 bit al final; pico −3 dBFS, recorte del silencio inicial (< −50 dBFS ya
    normalizado, 5 ms de guarda) y fundido de salida (coseno)."""
    x = _remuestrear(_mono(fuente, _tasa(fuente)), _tasa(fuente))
    pico = max(max(x), -min(x)) or 1e-9
    g = 10 ** (PICO_DB / 20) / pico
    x = array.array("f", [v * g for v in x])
    umbral = 10 ** (-50 / 20)
    pri = next((i for i, v in enumerate(x) if abs(v) > umbral), 0)
    x = x[max(0, pri - int(0.005 * 48000)):]
    nf = min(len(x), int(fundido * 48000))
    for k in range(nf):
        x[len(x) - nf + k] *= 0.5 * (1 + math.cos(math.pi * (k + 1) / nf))
    _a_wav(final, x)


def convertir_ambiente(fuente, final):
    """Ambiente (un bucle): SIN recortes ni fundidos; se remuestrea envuelto (0.5 s de cola + archivo + 0.5 s de cabeza) y
    se corta el centro, para que la costura quede como en el original; una sola ganancia hasta −23 LUFS (sin pasar de
    −1 dBTP)."""
    tasa = _tasa(fuente)
    m = _mono(fuente, tasa)
    env = int(0.5 * tasa)
    y = _remuestrear(m[-env:] + m + m[:env], tasa)
    k, n = env * 48000 // tasa, len(m) * 48000 // tasa
    x = y[k:k + n]
    g_db = AMBIENTE_LUFS - lufs(f32=x)
    pico = max(max(x), -min(x)) or 1e-9
    g_db = min(g_db, -1.0 - 20 * math.log10(pico))
    g = 10 ** (g_db / 20)
    _a_wav(final, array.array("f", [v * g for v in x]))


def importar(ruta_urls):
    urls = leer(ruta_urls)
    base = os.path.dirname(os.path.abspath(ruta_urls))
    os.makedirs(DIR, exist_ok=True)
    cat = leer(CATALOGO) if os.path.exists(CATALOGO) else {"version": 1, "efectos": []}
    por_id = {e["id"]: e for e in cat.get("efectos", [])}
    for sid, item in urls.items():
        if sid not in TODOS:
            print("ERROR: «%s» no es un efecto de la biblioteca (%s)" % (sid, ", ".join(TODOS)), file=sys.stderr)
            return 1
        clase = clase_de(sid)
        if isinstance(item, dict) and item.get("clase") and item["clase"] != clase:
            print("ERROR: «%s» es de clase %s y el JSON dice %s" % (sid, clase, item["clase"]), file=sys.stderr)
            return 1
        local = isinstance(item, dict) and (item.get("archivo") or item.get("archivo_local"))
        url = None if local else (item["url"] if isinstance(item, dict) else item)
        uso, dur, prompt, infl, gan = ficha_de(sid)
        crudo = os.path.join(base, local) if local else os.path.join(DIR, "_%s.crudo" % sid)
        tmp = os.path.join(DIR, "_%s.tmp.wav" % sid)
        final = os.path.join(DIR, "%s.wav" % sid)
        if local and not os.path.isfile(crudo):
            print("ERROR: «%s»: no existe %s" % (sid, crudo), file=sys.stderr)
            return 1
        if url:
            urllib.request.urlretrieve(url, crudo)
        if clase == "evento":
            convertir_evento(crudo, final, FUNDIDO_EVENTO.get(sid, 0.03))
        elif clase == "ambiente":
            convertir_ambiente(crudo, final)
        else:
            # recorte del silencio inicial y final, 48 kHz mono, fade de salida de 50 ms
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", crudo, "-af",
                            "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,aresample=48000,"
                            "areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.05,"
                            "afade=t=in:st=0:d=0.05,areverse", "-ac", "1", "-c:a", "pcm_s16le", tmp], check=True)
            ajuste = PICO_DB - pico_db(tmp)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-af", "volume=%.2fdB" % ajuste,
                            "-ac", "1", "-c:a", "pcm_s16le", final], check=True)
            os.remove(tmp)
        if not local:
            os.remove(crudo)
        por_id[sid] = {"id": sid, "clase": clase, "archivo": "%s.wav" % sid, "duracion_s": round(duracion_wav(final), 3), "uso": uso,
                       "ganancia_db": gan, "prompt": prompt, "prompt_influence": infl,
                       "generation_id": item.get("generation_id") if isinstance(item, dict) else None,
                       "flow_id": item.get("flow_id") if isinstance(item, dict) else None}
        if clase == "ambiente":
            por_id[sid].update(loop=True, lufs=round(lufs(final), 1))
        print("%-12s %-8s %.2f s → %s" % (sid, clase, por_id[sid]["duracion_s"], os.path.relpath(final, RAIZ)))
    for e in por_id.values():   # m608: cada entrada dice su clase (las de antes eran todas de interfaz)
        if e.get("id") in TODOS and not e.get("clase"):
            e["clase"] = clase_de(e["id"])
    cat = {"version": 1,
           "_comentario": "Biblioteca FIJA de efectos, generada UNA vez con el nodo sfx (eleven_text_to_sound_v2) e importada con "
                          "scripts/sfx.py --importar. Tres clases: interfaz (los 30 de /video y la mesa), evento y ambiente (los "
                          "sonidos del mundo de /video-3d, m608). Ningún flujo genera efectos; para cambiar uno, reimportar otra variación.",
           "efectos": [dict({"id": i, "clase": por_id[i]["clase"]}, **{k: v for k, v in por_id[i].items() if k not in ("id", "clase")})
                       for i in TODOS if i in por_id]}
    with open(CATALOGO, "w", encoding="utf-8") as f:
        json.dump(cat, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("→ %s (%d efectos)" % (os.path.relpath(CATALOGO, RAIZ), len(cat["efectos"])))
    return 0


def costura(ruta):
    """El bucle pegado consigo mismo: (salto, curvatura) en la unión, en veces el p99.9 de los de adentro (muestra de uno
    de cada 3 para no tardar). ≤ 1 y ≤ 3: la costura no se oye como clic."""
    with wave.open(ruta, "rb") as w:
        x = array.array("h", w.readframes(w.getnframes()))
    n = len(x)
    if n < 10:
        return 99.0, 99.0
    d1 = sorted(abs(x[i + 1] - x[i]) for i in range(0, n - 1, 3))
    d2 = sorted(abs(x[i + 1] - 2 * x[i] + x[i - 1]) for i in range(1, n - 1, 3))
    p1 = d1[int(0.999 * (len(d1) - 1))] or 1
    p2 = d2[int(0.999 * (len(d2) - 1))] or 1
    curva = max(abs(x[0] - 2 * x[-1] + x[-2]), abs(x[1] - 2 * x[0] + x[-1]))
    return abs(x[0] - x[-1]) / p1, curva / p2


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
        if sid not in TODOS:
            out.append("K2 efectos[%d] id %r no es uno de los fijos (%s)" % (i, sid, ", ".join(TODOS)))
            continue
        clase = clase_de(sid)
        if e.get("clase", "interfaz" if sid in EFECTOS else None) != clase:
            out.append("K2 %s: clase %r y es de clase %s" % (sid, e.get("clase"), clase))
        ruta = os.path.join(DIR, str(e.get("archivo", "")))
        if not os.path.isfile(ruta):
            out.append("K2 %s: falta design/sfx/%s" % (sid, e.get("archivo")))
            continue
        try:
            real = duracion_wav(ruta)
        except (wave.Error, EOFError) as ex:
            out.append("K2 %s: %s no es un WAV válido (%s)" % (sid, e.get("archivo"), ex))
            continue
        lo, hi = DURACION_CLASE[clase]   # interfaz 0.1–4 (0.1: el pop de un asiento, voto, es más corto que un tic)
        if not lo <= real <= hi:
            out.append("K2 %s: dura %.2f s (un %s va de %g a %g s)" % (sid, real, clase, lo, hi))
        if clase == "ambiente":
            with wave.open(ruta, "rb") as w:
                forma = (w.getnchannels(), w.getframerate(), w.getsampwidth())
            if forma != (1, 48000, 2):
                out.append("K2 %s: un ambiente es WAV mono 48 kHz 16 bit (es %s)" % (sid, forma))
            nivel = lufs(ruta)
            if abs(nivel - AMBIENTE_LUFS) > AMBIENTE_LUFS_TOL:
                out.append("K2 %s: %.1f LUFS (un ambiente va a %g ±%g: su ganancia en la mezcla cuenta con eso)" % (sid, nivel, AMBIENTE_LUFS, AMBIENTE_LUFS_TOL))
            salto, curva = costura(ruta)
            if salto > COSTURA_SALTO_MAX or curva > COSTURA_CURVA_MAX:
                out.append("K2 %s: la costura del bucle se oiría (salto ×%.2f, curvatura ×%.2f del p99.9; máx. ×%g y ×%g): "
                           "reimpórtalo sin recortar ni fundir" % (sid, salto, curva, COSTURA_SALTO_MAX, COSTURA_CURVA_MAX))
        if abs(real - float(e.get("duracion_s") or 0)) > 0.05:
            out.append("K2 %s: duracion_s %s no coincide con el archivo (%.2f s)" % (sid, e.get("duracion_s"), real))
        if not -40 <= float(e.get("ganancia_db", 1)) <= 0:
            out.append("K2 %s: ganancia_db %s fuera de −40–0" % (sid, e.get("ganancia_db")))
    for sid in TODOS:
        if sid not in vistos:
            out.append("K2 falta el efecto «%s» (%s, %s)" % (sid, clase_de(sid), ficha_de(sid)[0]))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--importar", metavar="URLS.json")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--clase", choices=CLASES, help="solo lista los de esta clase")
    a = ap.parse_args()
    if a.importar:
        return importar(a.importar)
    if a.check:
        f = fallas_k2()
        for x in f:
            print("FALLA", x)
        print("[sfx] %d efecto(s): %s · %d falla(s)" % (len(TODOS), ", ".join("%d de %s" % (len(ids_de(c)), c) for c in CLASES), len(f)))
        return 1 if f else 0
    if not os.path.exists(CATALOGO):
        print("sin catálogo: genera los efectos una vez y corre sfx.py --importar (ver referencias/flujo-video.md)")
        return 1
    for e in leer(CATALOGO)["efectos"]:
        if a.clase and e.get("clase", "interfaz") != a.clase:
            continue
        print("%-12s %-8s %5.2f s  %+3d dB · %s" % (e["id"], e.get("clase", "interfaz"), e["duracion_s"], e["ganancia_db"], e["uso"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
