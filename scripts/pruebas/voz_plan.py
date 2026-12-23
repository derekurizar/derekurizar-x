#!/usr/bin/env python3
"""Pruebas de m595: qué hacer si el MCP de voz se cae a mitad (sin MCP, sin créditos, sin render; ≈ 5 s).

Sobre una copia de la maqueta de /video-3d en un temporal (guion --check → locucion.json; la voz, siempre falsa).

  plan            `voz TRABAJO --plan` imprime las llamadas lote por lote: los nodos y los créditos de cada lote, dónde se
                  guarda su estado (audio/estado/lote_<k>.json) y el `descargar` de ese lote antes del siguiente; sin
                  --plan, `voz` sigue imprimiendo su JSON de siempre
  pendientes      con la voz completa, `voz --pendientes --plan` dice «nada por generar»; si falta una escena, solo ella
  guarda          negativo: `voz-falsa` sobre un audio/ con voz real (creditos.json) falla y no toca ni un archivo
  previa          `voz-falsa --previa` aparta la voz real en audio.real/ (intacta) y graba la falsa; negativo: una segunda
                  previa con otra voz real ya apartada falla
  restaurar       `voz-falsa --restaurar` devuelve la real a audio/ y deja la falsa en audio.falsa/; negativo: sin nada
                  que restaurar (audio/ ya es la real) falla; sin voz real apartada, deja audio/ vacía para grabarla
  guía            referencias/fragmentos/voz-mcp.md dice qué hacer si el MCP se cae y cita los comandos

Uso: python3 scripts/pruebas/voz_plan.py   · exit 0 ok · 1 falla
"""
import argparse
import contextlib
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video as VD  # noqa: E402

F = []
FIX = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
TMP = tempfile.mkdtemp(prefix="voz_plan_")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def v3(*args):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py")] + list(args), cwd=RAIZ, capture_output=True, text=True)
    return r.returncode, r.stdout, r.stderr


def trabajo(nombre):
    t = os.path.join(TMP, nombre)
    os.makedirs(os.path.join(t, "base"))
    os.makedirs(os.path.join(t, "audio"))
    shutil.copyfile(os.path.join(FIX, "guion.json"), os.path.join(t, "guion.json"))
    shutil.copyfile(os.path.join(FIX, "video3d.json"), os.path.join(t, "video3d.json"))
    shutil.copyfile(os.path.join(FIX, "datos.json"), os.path.join(t, "base", "datos.json"))
    rc, out, err = v3("guion", t, "--check")
    if rc or not os.path.exists(os.path.join(t, "locucion.json")):
        raise RuntimeError("la maqueta de /video-3d no pasa guion --check: %s" % (out + err)[-400:])
    return t


def huella(carpeta):
    h = hashlib.sha1()
    for f in sorted(os.listdir(carpeta)):
        p = os.path.join(carpeta, f)
        if os.path.isfile(p):
            h.update(f.encode() + open(p, "rb").read())
    return h.hexdigest()


def plan(t, lote=None, **kw):
    """`voz --plan` en proceso (para probar varios lotes cambiando LOTE_VOZ). → (rc, salida)."""
    viejo = VD.LOTE_VOZ
    if lote:
        VD.LOTE_VOZ = lote
    try:
        buf, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(err):
            rc = VD.cmd_voz(argparse.Namespace(**dict(dict(trabajo=t, plan=True, pendientes=False, sueltas=False, solo=None), **kw)))
        return rc, buf.getvalue()
    finally:
        VD.LOTE_VOZ = viejo


def prueba_estados(t, loc):
    """El lector tolerante de `descargar` (2026-12-10): la voz y sus palabras salen de la forma en que llegue el estado."""
    fuente = os.path.join(TMP, "fuente")
    shutil.copytree(os.path.join(t, "audio"), fuente)   # la voz falsa de cada escena: voz_N.mp3 + palabras_N.json
    escenas = [e for e in loc["escenas"]][:2]
    urls, pals = {}, {}
    for e in escenas:
        d = os.path.join(TMP, "content_generation", "ses1", "gen%d" % e["n"])
        os.makedirs(d)
        shutil.copyfile(os.path.join(fuente, "voz_%d.mp3" % e["n"]), os.path.join(d, "content.mp3"))
        urls[e["n"]] = "file://" + os.path.join(d, "content.mp3")
        pals[e["n"]] = [dict(w, type="word") for w in json.load(open(os.path.join(fuente, "palabras_%d.json" % e["n"]), encoding="utf-8"))]

    def nuevo(nombre):
        d = os.path.join(TMP, nombre)
        os.makedirs(os.path.join(d, "audio"))
        for f in ("locucion.json", "video3d.json"):
            shutil.copyfile(os.path.join(t, f), os.path.join(d, f))
        return d

    def bajar(d, estado, **kw):
        json.dump(estado, open(os.path.join(d, "estado.json"), "w", encoding="utf-8"), ensure_ascii=False)
        buf, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(err):
            rc = VD.descargar_estado(d, [os.path.join(d, "estado.json")], **kw)
        return rc, buf.getvalue() + err.getvalue()

    def tiene(d, e):
        a = os.path.join(d, "audio")
        return (os.path.exists(os.path.join(a, "voz_%d.mp3" % e["n"])) and os.path.exists(os.path.join(a, "palabras_%d.json" % e["n"]))
                and len(json.load(open(os.path.join(a, "palabras_%d.json" % e["n"]), encoding="utf-8"))) == len(pals[e["n"]]))
    prompt = lambda e: e.get("prompt") or e["voz"]   # noqa: E731
    # A · solo la voz: media[] con url y words, sin generations ni transcripts (m671 m693 m735 m753)
    d = nuevo("solo-voz")
    rc, out = bajar(d, {"all_completed": True, "media": [{"generation_id": "gen%d" % e["n"], "kind": "audio", "prompt": prompt(e), "url": urls[e["n"]],
                                                          "words": pals[e["n"]]} for e in escenas]})
    ok(all(tiene(d, e) for e in escenas) and "sin Scribe" in out, "estado de solo la voz (media[].url + media[].words): baja la voz y sus palabras: %s" % out[-300:])
    cr = json.load(open(os.path.join(d, "audio", "creditos.json"), encoding="utf-8"))
    ok(len(cr["generaciones"]) == len(escenas) and all(x.get("estimado") for x in cr["generaciones"].values()) and cr["total"] > 0,
       "m710: sin `price`, los créditos se estiman por caracteres y quedan marcados: %s" % cr)
    # B · generations sin content_url: la voz sale de media[].url (m657)
    d = nuevo("sin-content-url")
    rc, out = bajar(d, {"generations": [{"id": "gen%d" % e["n"], "modality": "audio", "status": "completed", "prompt": prompt(e)[:200], "price": {"credits": 12}} for e in escenas],
                        "media": [{"generation_id": "gen%d" % e["n"], "prompt": prompt(e), "url": urls[e["n"]], "words": pals[e["n"]]} for e in escenas]})
    ok(all(tiene(d, e) for e in escenas) and "sin modality audio" not in out, "m657: generations[] sin content_url toma media[].url: %s" % out[-300:])
    cr = json.load(open(os.path.join(d, "audio", "creditos.json"), encoding="utf-8"))
    ok(cr["total"] == 12 * len(escenas) and not any(x.get("estimado") for x in cr["generaciones"].values()), "con `price`, los créditos reales (no estimados)")
    # C · solo Scribe: la voz sale de transcripts[].source.url (m648 m710 m769)
    d = nuevo("solo-scribe")
    rc, out = bajar(d, {"transcripts": [{"generation_id": "scr%d" % e["n"], "text": e["voz"], "words": pals[e["n"]],
                                         "source": {"kind": "audio", "url": urls[e["n"]]}} for e in escenas]})
    ok(all(tiene(d, e) for e in escenas), "m648: un estado de SOLO Scribe basta (la voz, de transcripts[].source.url): %s" % out[-300:])
    # D · words_download_url que ya no baja (403): valen las palabras en línea (m724)
    d = nuevo("url-caida")
    rc, out = bajar(d, {"media": [{"generation_id": "gen%d" % e["n"], "prompt": prompt(e), "url": urls[e["n"]]} for e in escenas],
                        "transcripts": [{"generation_id": "scr%d" % e["n"], "text": e["voz"], "words_download_url": "file://" + os.path.join(TMP, "no-existe-%d.json" % e["n"]),
                                         "words": pals[e["n"]], "source": {"kind": "audio", "url": urls[e["n"]]}} for e in escenas]})
    ok(all(tiene(d, e) for e in escenas) and "se usan las palabras en línea" in out, "m724: si words_download_url no baja, las palabras en línea del estado: %s" % out[-300:])
    # negativo: una voz sin palabras en el estado y sin permiso para ponerlas con whisper → no deja un palabras viejo
    d = nuevo("sin-palabras")
    rc, out = bajar(d, {"media": [{"generation_id": "gen%d" % e["n"], "prompt": prompt(e), "url": urls[e["n"]]} for e in escenas]})
    ok(rc == 1 and "palabras_%d.json" % escenas[0]["n"] in out, "negativo: sin palabras en el estado y sin whisper local, falla y lo dice: rc %s" % rc)
    # E · las palabras sin el estado: por los silencios del audio y las letras de la locución
    al = VD.alinear_por_silencios("Uno dos. Tres cuatro", [(0.0, 1.0), (1.5, 2.5)])
    ok([w["text"] for w in al] == ["Uno", "dos.", "Tres", "cuatro"] and al[1]["end"] <= 1.0 + 1e-6 and al[2]["start"] >= 1.5 - 1e-6 and al[3]["end"] <= 2.5 + 1e-6
       and all(a["start"] <= a["end"] and a["end"] <= b["start"] + 1e-6 for a, b in zip(al, al[1:])),
       "alinear por silencios: la pausa queda entre las dos frases y nada se cruza: %s" % al)
    ok([w["text"] for w in VD.alinear_por_silencios("Hola <break time=\"0.6s\" /> mundo", [(0, 2.0)])] == ["Hola", "mundo"], "alinear: las etiquetas <break> no son palabras")
    tono = os.path.join(TMP, "tono.mp3")
    VD.ff("-f", "lavfi", "-i", "sine=frequency=220:duration=1", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-f", "lavfi", "-i", "sine=frequency=220:duration=1",
          "-filter_complex", "[1]atrim=0:0.6[s];[0][s][2]concat=n=3:v=0:a=1", tono)
    hab, dur = VD.tramos_hablados(tono)
    ok(len(hab) == 2 and abs(hab[0][1] - 1.0) < 0.1 and abs(hab[1][0] - 1.6) < 0.1 and abs(dur - 2.6) < 0.1, "tramos hablados: un tono, 0.6 s de silencio y otro tono: %s" % hab)
    # negativo→positivo: con permiso (`locales`), la voz sin palabras las recibe por los silencios y lo dice
    d = nuevo("palabras-locales")
    rc, out = bajar(d, {"media": [{"generation_id": "gen%d" % e["n"], "prompt": prompt(e), "url": urls[e["n"]]} for e in escenas]}, locales=True)
    ok(all(tiene(d, e) for e in escenas) and "por los silencios del audio" in out, "una voz sin palabras en el estado las recibe por los silencios (y lo avisa): %s" % out[-200:])
    # F · --urls: solo la URL de cada audio, en cualquier orden (whisper simulado: oye la locución de su escena)
    d = nuevo("urls")
    real_p, real_l = VD.whisper_palabras, VD.whisper_listo
    por_archivo = {}
    try:
        def oye(mp3, base, modelo):
            h = hashlib.sha1(open(mp3, "rb").read()).hexdigest()
            ws = por_archivo[h]
            return [(w["text"], w["start"], w["end"]) for w in ws], None
        for e in escenas:
            por_archivo[hashlib.sha1(open(os.path.join(fuente, "voz_%d.mp3" % e["n"]), "rb").read()).hexdigest()] = pals[e["n"]]
        VD.whisper_palabras, VD.whisper_listo = oye, lambda m: True
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            rc = VD.descargar_urls(d, [urls[e["n"]] for e in reversed(escenas)])
        distintas = len(set(por_archivo)) == len(escenas)
        ok((not distintas) or (all(tiene(d, e) for e in escenas) and "por los silencios del audio" in buf.getvalue()),
           "--urls: cada audio va a su nodo por lo que dice, en cualquier orden: rc %s · %s" % (rc, buf.getvalue()[-300:]))
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            por_archivo = {k: [{"text": "otra", "start": 0, "end": 1}, {"text": "cosa", "start": 1, "end": 2}] for k in por_archivo}
            rc = VD.descargar_urls(nuevo("urls-ajena"), [urls[escenas[0]["n"]]])
        ok(rc == 1, "--urls (negativo): un audio que no dice la locución de ningún nodo no se asigna")
    finally:
        VD.whisper_palabras, VD.whisper_listo = real_p, real_l
    # G · m740: una escena que cambió de número con el mismo texto reusa su audio
    d = nuevo("renumerar")
    a, b = escenas[0]["n"], escenas[1]["n"]
    for f in ("voz_%d.mp3", "palabras_%d.json"):   # el audio de la escena b quedó guardado con el número 97
        shutil.copyfile(os.path.join(fuente, f % b), os.path.join(d, "audio", f % 97))
        shutil.copyfile(os.path.join(fuente, f % a), os.path.join(d, "audio", f % a))
    open(os.path.join(d, "audio", "voz_%d_r.mp3" % b), "w").write("viejo")
    err = io.StringIO()
    with contextlib.redirect_stderr(err):
        pend = VD.nodos_pendientes(d, json.load(open(os.path.join(d, "locucion.json"), encoding="utf-8")))
    ok(b not in pend and a not in pend and os.path.exists(os.path.join(d, "audio", "voz_%d.mp3" % b)) and not os.path.exists(os.path.join(d, "audio", "voz_%d_r.mp3" % b))
       and "voz reusada por su texto" in err.getvalue(), "m740: el audio con otro número y el mismo texto se reusa (y lo derivado se borra): pendientes %s" % pend)


def main():
    t = trabajo("plan")
    rel = os.path.relpath(t, RAIZ)
    loc = json.load(open(os.path.join(t, "locucion.json"), encoding="utf-8"))

    # ── plan
    rc, out, err = v3("voz", t)
    j = json.loads(out)
    ok(rc == 0 and set(j) == {"voz", "model_parameters", "caracteres", "nodos", "lotes"}, "sin --plan, `voz` imprime su JSON de siempre: %s" % sorted(j))
    n_nodos = len(j["nodos"])
    rc, out, err = v3("voz", t, "--plan")
    ok(rc == 0 and out.startswith("plan de voz · %s · %d nodo(s)" % (rel, n_nodos)) and "≈ %d créditos (%d caracteres" % (VD.creditos_estimados(j["caracteres"]), j["caracteres"]) in out,
       "voz --plan abre con el trabajo, los nodos y los créditos:\n%s" % out[:300])
    ok(j["voz"]["voice_id"] in out and "generations_count: 1" in out and "nunca se relanza un nodo" in out, "el plan trae la voz, generations_count: 1 y la regla de no relanzar")
    ok("python3 scripts/video3d.py descargar %s --estado %s" % (rel, VD.ESTADO_VOZ) in out, "cada lote termina con su `descargar` de la carpeta donde el hook guarda el estado (y el script del flujo es video3d.py):\n%s" % out)
    # 2026-12-10: sin Scribe (la voz ya trae sus palabras), con el camino corto si el estado llega al chat y con el margen
    ok("creative_transcribe_audio" not in out and "media[].words" in out and "SIN Scribe" in out, "el plan ya no pide Scribe: las palabras son las de la propia voz")
    ok("descargar %s --urls" % rel in out, "el plan dice qué hacer si el estado llega entero (sin el hook): descargar --urls")
    ok("dile al usuario: ≈" in out and "de margen para retomas" in out, "m804: la cifra para el usuario lleva el margen de las retomas")
    ok("voz-falsa %s --previa" % rel in out and "voz %s --pendientes --plan" % rel in out, "el plan dice qué hacer si el MCP se cae")
    rc, out = plan(t, lote=1)
    lotes = [l for l in out.splitlines() if l.startswith("lote ")]
    ok(rc == 0 and len(lotes) == n_nodos and all("lote %d de %d" % (k, n_nodos) in l for k, l in enumerate(lotes, 1)), "con lotes de 1 nodo, un bloque por nodo: %s" % lotes)
    ok(out.count("descargar %s --estado" % rel) == n_nodos, "y cada lote se descarga antes de empezar el siguiente: %d de %d" % (out.count("descargar %s --estado" % rel), n_nodos))

    # ── pendientes: con la voz (falsa) completa no queda nada; si falta una escena, solo su nodo
    rc, out, err = v3("voz-falsa", t)
    ok(rc == 0 and os.path.exists(os.path.join(t, "audio", "voz_1.mp3")), "voz-falsa graba en un trabajo sin voz: rc %d %s" % (rc, (out + err)[-200:]))
    rc, out = plan(t, pendientes=True)
    ok(rc == 0 and "nada por generar" in out, "con la voz completa, voz --pendientes --plan dice «nada por generar»:\n%s" % out)
    ultima = loc["escenas"][-1]["n"]
    os.remove(os.path.join(t, "audio", "palabras_%d.json" % ultima))
    rc, out = plan(t, pendientes=True)
    ok(rc == 0 and "plan de voz" in out and "lote 1 de 1" in out and any("--pendientes" in l and "los prompts exactos" in l for l in out.splitlines()[:4]), "si falta una escena, el plan trae solo lo pendiente:\n%s" % out[:400])
    rc, out, err = v3("voz-falsa", t)   # vuelve a quedar completa

    # ── guarda: la voz falsa no pisa una voz real ya pagada
    audio = os.path.join(t, "audio")
    json.dump({"total": 732, "generaciones": {"g1": 732}}, open(os.path.join(audio, "creditos.json"), "w"))
    antes = huella(audio)
    rc, out, err = v3("voz-falsa", t)
    ok(rc == 1 and "voz real ya pagada (732 créditos)" in out + err and "--previa" in out + err, "negativo: voz-falsa sobre una voz real falla y dice cómo hacer la previa: rc %d · %s" % (rc, (out + err)[-300:]))
    ok(huella(audio) == antes and not os.path.exists(os.path.join(t, "audio.real")), "y no tocó ni un archivo de audio/")

    # ── previa
    rc, out, err = v3("voz-falsa", t, "--previa")
    real = os.path.join(t, "audio.real")
    ok(rc == 0 and os.path.isdir(real) and huella(real) == antes, "--previa aparta la voz real en audio.real/, intacta: rc %d · %s" % (rc, (out + err)[-300:]))
    ok(os.path.exists(os.path.join(audio, "voz_1.mp3")) and not os.path.exists(os.path.join(audio, "creditos.json")), "y deja en audio/ una voz falsa (sin creditos.json: no se puede entregar)")
    ok("voz real apartada" in out and "732 créditos" in out and "--restaurar" in out, "--previa dice dónde quedó la real y cómo volver:\n%s" % out)
    json.dump({"total": 90}, open(os.path.join(audio, "creditos.json"), "w"))   # otra voz real aparece en audio/ con una ya apartada
    rc, out, err = v3("voz-falsa", t, "--previa")
    ok(rc == 1 and "ya hay una voz real apartada" in out + err and huella(real) == antes, "negativo: una segunda previa con otra voz real ya apartada falla y no pisa audio.real/")
    os.remove(os.path.join(audio, "creditos.json"))
    rc, out, err = v3("voz-falsa", t, "--previa", "--restaurar")
    ok(rc == 2, "negativo: --previa y --restaurar juntas son uso incorrecto (2): rc %d" % rc)

    # ── restaurar
    rc, out, err = v3("voz-falsa", t, "--restaurar")
    ok(rc == 0 and huella(audio) == antes and not os.path.exists(real) and os.path.exists(os.path.join(t, "audio.falsa", "voz_1.mp3")),
       "--restaurar devuelve la real a audio/ (intacta) y deja la falsa en audio.falsa/: rc %d · %s" % (rc, (out + err)[-300:]))
    rc, out, err = v3("voz-falsa", t, "--restaurar")
    ok(rc == 1 and "no hay nada que restaurar" in out + err and huella(audio) == antes, "negativo: restaurar dos veces falla y no toca la voz real: rc %d" % rc)
    t2 = trabajo("previa-sin-real")
    v3("voz-falsa", t2)
    rc, out, err = v3("voz-falsa", t2, "--restaurar")
    ok(rc == 0 and os.path.isdir(os.path.join(t2, "audio")) and not os.listdir(os.path.join(t2, "audio")) and os.path.exists(os.path.join(t2, "audio.falsa", "voz_1.mp3")),
       "sin voz real apartada, --restaurar guarda la previa en audio.falsa/ y deja audio/ vacía para la voz real: rc %d · %s" % (rc, (out + err)[-200:]))

    prueba_estados(t, loc)

    # ── guía
    g = open(os.path.join(RAIZ, "referencias", "fragmentos", "voz-mcp.md"), encoding="utf-8").read()
    # la guía no se prueba por sus frases: se comprueba que cada sección exista y que cada bandera que nombra sea una
    # bandera real del script (lo que de verdad se rompe cuando la guía y el código se separan)
    for titulo in ("## El camino", "## Si el MCP se cae a mitad", "## Retomas", "## Grafías para la voz"):
        ok(titulo in g, "voz-mcp.md tiene la sección «%s»" % titulo[3:])
    fuente = open(os.path.join(RAIZ, "scripts", "video.py"), encoding="utf-8").read() + open(os.path.join(RAIZ, "scripts", "video3d.py"), encoding="utf-8").read() \
        + open(os.path.join(RAIZ, "scripts", "producir.py"), encoding="utf-8").read()
    import re as _re
    banderas = sorted(set(_re.findall(r"(?<![\w-])(--[a-z][a-z-]+)", g)))
    falsas = [b for b in banderas if '"%s"' % b not in fuente]
    ok(not falsas and len(banderas) >= 8, "cada bandera que voz-mcp.md nombra existe en los scripts: sobran %s (de %s)" % (falsas, banderas))
    ok("scripts/hooks/estado_voz.py" in g and os.path.isfile(os.path.join(RAIZ, "scripts", "hooks", "estado_voz.py")) and VD.ESTADO_VOZ in g,
       "voz-mcp.md dice dónde guarda el hook el estado, y el hook existe")

    shutil.rmtree(TMP, ignore_errors=True)
    # m896: los créditos se estiman con la tasa medida, no a 1 por carácter (el plan anunciaba el doble de lo cobrado)
    real, tmp_tasa = VD.TASA_MEDIDA, tempfile.mkdtemp(prefix="tasa_")
    try:
        VD.TASA_MEDIDA = os.path.join(tmp_tasa, "voz", "tasa.json")
        if VD.creditos_estimados(2423) != 1212 or VD.tasa_creditos() != VD.CREDITOS_POR_CARACTER:
            F.append("m896: sin tasa medida, 2,423 caracteres son ≈ 1,212 créditos (0.5 por carácter): %s" % VD.creditos_estimados(2423))
        VD.anotar_tasa(40, 91)   # una frase suelta no mueve la tasa
        if os.path.exists(VD.TASA_MEDIDA):
            F.append("m896: una voz de menos de 300 caracteres no anota tasa")
        VD.anotar_tasa(2000, 2000)   # el precio cambió: la estimación lo sigue
        if VD.creditos_estimados(500) != 500:
            F.append("m896: con una tasa medida de 1.0, 500 caracteres son 500 créditos: %s" % VD.creditos_estimados(500))
        json.dump({"creditos_por_caracter": 99}, open(VD.TASA_MEDIDA, "w"))
        if VD.tasa_creditos() != VD.CREDITOS_POR_CARACTER:
            F.append("m896: una tasa absurda en el archivo no se usa")
    finally:
        VD.TASA_MEDIDA = real
        shutil.rmtree(tmp_tasa, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("voz_plan: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
