#!/usr/bin/env python3
"""Pruebas de las mejoras de /historia aplicadas el 2026-11-20, sin red, sin créditos y sin render:
  m383  probar/aplicar aceptan {"caption": plataforma, "texto"} y pasan el mismo gate (H35 muerde en la copia).
  m385  `voz` pone el gancho en un lote propio, el primero; tiempos falla (no avisa) si la voz real del gancho pasa de 6 s.
  m414  icj-cij.org, oas.org, pressoffice.gov.bz, api.parliament.uk y asil.org cuentan en `leer`.
  m421  la cita con `audio` de archivo: su gate (TM0), las secuencias que la dejan sola, el prompt que se queda en la
        entrada del narrador y `cita-audio` sobre audio sintético (recorte, −18 LUFS, marca audio/archivo_N.json).
  m434  --help de probar/aplicar lista los campos; H19 no cuenta «cuenta» (bancaria) como atribución hablada.
  m439  aviso H36 cuando un paso de explica no comparte su primera palabra con la voz y cae antes de su oración.
Todo lo que escribe va a un directorio temporal. Exit 0 ok · 1 falla."""
import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import historia as HI  # noqa: E402
import video as VD  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="historia_mejoras_")
FIX = os.path.join(RAIZ, "sesiones", "_fixture_historia", "trabajo")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def escribir(ruta, datos):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False)


def leer(ruta):
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def historia(*args):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "historia.py")] + [str(x) for x in args], cwd=RAIZ,
                       capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


# ---------- m383 ----------
g = {"caption": {"tiktok": "viejo #Guatemala"}, "escenas": []}
rc, msg, _ = HI.aplicar_cambios(g, None, [{"caption": "tiktok", "texto": "nuevo #Guatemala #Xela #historia"}])
ok(rc == 0 and g["caption"]["tiktok"] == "nuevo #Guatemala #Xela #historia", "m383: {caption: plataforma, texto} no cambia el caption (%s)" % msg)
rc, msg, _ = HI.aplicar_cambios(g, None, [{"caption": "tiktok", "texto": "x", "otro": 1}])
ok(rc == 2, "m383: un cambio de caption mal dado no sale con 2")
if os.path.exists(os.path.join(FIX, "guion.json")) and os.path.exists(os.path.join(FIX, "locucion.json")):
    T = os.path.join(TMP, "trabajo")
    shutil.copytree(FIX, T, ignore=shutil.ignore_patterns("audio", "salida", "revision", "clips*", "segs*", "hf", "tablero"))
    rc, out = historia("probar", T, "--cambios", json.dumps([{"caption": "tiktok", "texto": "Una panadería de Xela sin hashtags."}]))
    ok(rc == 1 and "H35" in out, "m383: probar con un caption sin hashtags no cae en H35 (rc %d)\n%s" % (rc, out[-600:]))
    cap = (leer(os.path.join(T, "guion.json")).get("caption") or {}).get("tiktok") or ""
    rc, out = historia("probar", T, "--cambios", json.dumps([{"caption": "tiktok", "texto": cap}]))
    ok(rc == 0, "m383: probar con el mismo caption (ya válido) no pasa el gate (rc %d)\n%s" % (rc, out[-600:]))
else:
    print("(m383: sin la maqueta de /historia; corre make historia-fixture para la parte con el gate)")

# ---------- m385 ----------
datos = {"nodos": [{"n": 1, "prompt": "gancho"}, {"n": "s1", "escenas": [2, 3]}, {"n": "s2", "escenas": [4, 5]},
                   {"n": 6}, {"n": "s3", "escenas": [7, 8]}], "lotes": [[1, "s1", "s2"], [6, "s3"]]}
d2, gan = HI.voz_gancho_primero(json.loads(json.dumps(datos)))
ok(d2["lotes"][0] == [1] and d2["lotes"][1] == ["s1", "s2", 6] and d2["lotes"][2] == ["s3"] and gan["n"] == 1,
   "m385: el gancho no va solo en el primer lote: %s" % d2["lotes"])
d3, gan = HI.voz_gancho_primero({"nodos": [{"n": "s2", "escenas": [4, 5]}], "lotes": [["s2"]]})
ok(gan is None and d3["lotes"] == [["s2"]], "m385: una retoma sin el gancho cambia los lotes")
# m797 (2026-12-10): un solo umbral para la voz real del gancho en /video, /historia y /serie: avisa desde 6.0 s (el gate
# común de `tiempos`) y falla por encima de 6.5 s (VD.GANCHO_REAL_S). Antes /historia fallaba desde 6.0 y se contradecían
ok(HI.gancho_real_largo([{"n": 1, "tipo": "gancho", "fin_voz": 6.6}]) and "V9" in HI.gancho_real_largo([{"n": 1, "tipo": "gancho", "fin_voz": 6.6}]),
   "m385: 6.6 s de gancho real no falla")
ok(HI.gancho_real_largo([{"n": 1, "tipo": "gancho", "fin_voz": 5.9}]) is None, "m385: 5.9 s de gancho real falla")
ok(HI.gancho_real_largo([{"n": 1, "tipo": "gancho", "fin_voz": 6.29}]) is None and HI.VD.GANCHO_REAL_S == (6.0, 6.5),
   "m797: 6.29 s de gancho real ya no falla en /historia (mismo umbral que /video: aviso desde 6.0, falla sobre 6.5)")
ok("recorta" in (HI.gancho_real_largo([{"n": 1, "tipo": "gancho", "fin_voz": 6.58}]) or ""), "m385: el mensaje no pide recortar")

# ---------- m414 ----------
for url, clase in (("https://www.icj-cij.org/en/case/177", "oficial"), ("https://www.oas.org/es/x", "oficial"),
                   ("https://www.pressoffice.gov.bz/x", "oficial"), ("https://api.parliament.uk/historic-hansard/x", "oficial"),
                   ("https://www.asil.org/insights/x", "academica")):
    ok(HI.clasificar_dominio(url)[0] == clase, "m414: %s no cuenta como %s (%s)" % (url, clase, HI.clasificar_dominio(url)))

# ---------- m421 ----------
cita = {"id": "q1", "autor": "Jacobo Árbenz", "texto": "He determinado abandonar el poder"}
base_e = {"tipo": "cita", "cita": "q1", "texto": "Y entonces, Árbenz anunció: He determinado abandonar el poder.",
          "audio": {"archivo": "fuentes/tgw.mp3", "desde": 10.0, "hasta": 14.5, "credito": "Audio: Radio TGW, 27 de junio de 1954"}}
HI.TRABAJO_ACTUAL = None
ok(HI.revisar_cita_audio(3, base_e, cita, {"secuencias": [[1, 2]]}) == [], "m421: una cita con audio bien dada falla: %s"
   % HI.revisar_cita_audio(3, base_e, cita, {"secuencias": [[1, 2]]}))
for nombre, mut, sec in (("sin crédito", lambda e: e["audio"].pop("credito"), []),
                         ("desde ≥ hasta", lambda e: e["audio"].update(desde=20), []),
                         ("cita que no cierra el texto", lambda e: e.update(texto="He determinado abandonar el poder, anunció Árbenz."), []),
                         ("en una secuencia", lambda e: None, [[2, 3, 4]])):
    e = json.loads(json.dumps(base_e))
    mut(e)
    ok(any(x.startswith("TM0") for x in HI.revisar_cita_audio(3, e, cita, {"secuencias": sec})), "m421: el gate no muerde (%s)" % nombre)
g = {"escenas": [{"tipo": "gancho", "texto": "x", "acto": 1}] + [{"tipo": "foto", "texto": "x", "acto": 1} for _ in range(2)]
     + [dict(base_e, acto=1)] + [{"tipo": "foto", "texto": "x", "acto": 1} for _ in range(3)]}
secs = HI.secuencias_por_defecto(g)
ok(secs and all(4 not in s for s in secs), "m421: la cita con audio queda dentro de una secuencia: %s" % secs)
ok(VD.revisar_esquema({"escenas": [base_e]}) == [], "m421: V24 rechaza la clave audio")
# el prompt de la locución se queda en la entrada del narrador
loc_p = os.path.join(TMP, "loc", "locucion.json")
voz_full = "Y entonces, Árbenz anunció: He determinado abandonar el poder."
escribir(loc_p, {"caracteres": 200, "escenas": [{"n": 1, "voz": voz_full, "prompt": voz_full}]})
HI.marcar_citas_con_audio(loc_p, {"escenas": [base_e]}, {"citas": [cita]})
le = leer(loc_p)["escenas"][0]
ok(le["prompt"] == "Y entonces, Árbenz anunció:" and le["escucha_omitir"] == cita["texto"] and le["audio_archivo"]["credito"]
   and le["palabras_archivo"] == 5, "m421: la locución no deja el prompt en la entrada: %s" % le)
# cita-audio con audio sintético
if shutil.which("ffmpeg"):
    T = os.path.join(TMP, "cita")
    au = os.path.join(T, "audio")
    os.makedirs(au)
    os.makedirs(os.path.join(T, "fuentes"))
    VD.ff("-f", "lavfi", "-i", "sine=frequency=330:duration=2", "-ac", "1", "-ar", "44100", os.path.join(au, "voz_1.mp3"))
    VD.ff("-f", "lavfi", "-i", "sine=frequency=220:duration=20", "-af", "volume=-12dB", "-ac", "2", "-ar", "48000",
          os.path.join(T, "fuentes", "tgw.mp3"))
    escribir(os.path.join(au, "palabras_1.json"), [{"text": w, "start": 0.4 * k, "end": 0.4 * k + 0.3}
                                                    for k, w in enumerate("Y entonces, Árbenz anunció:".split())])
    escribir(os.path.join(T, "guion.json"), {"escenas": [base_e]})
    escribir(os.path.join(T, "locucion.json"), {"caracteres": 200, "escenas": [{"n": 1, "voz": voz_full, "prompt": voz_full}]})
    HI.marcar_citas_con_audio(os.path.join(T, "locucion.json"), {"escenas": [base_e]}, {"citas": [cita]})
    rc, out = historia("cita-audio", T, "--escena", 1)
    if ok(rc == 0, "m421: cita-audio falla (rc %d)\n%s" % (rc, out[-800:])):
        marca = leer(os.path.join(au, "archivo_1.json"))
        ini, fin = marca["tramos"][0]
        pal = leer(os.path.join(au, "palabras_1.json"))
        dur = VD.ffprobe_dur(os.path.join(au, "voz_1.mp3"))
        largo = (14.5 - 10.0) / (marca["detalle"][0]["precompensado"] or 1)
        ok(abs(ini - 2.4) < 0.1 and abs(fin - ini - largo) < 0.15, "m421: la marca no cuadra: %s" % marca)
        if hasattr(VD, "tramos_archivo"):   # el formato de m427: video.py la lee sin error
            ok(VD.tramos_archivo(T, 1) == [(ini, fin)], "m421: video.tramos_archivo no lee la marca")
        ok(abs(dur - (2.4 + largo)) < 0.2, "m421: voz_1.mp3 dura %.2f s (va ≈ %.2f)" % (dur, 2.4 + largo))
        ok(len(pal) == len(voz_full.split()) and pal[-1]["start"] >= ini, "m421: palabras_1.json no suma la cita (%d)" % len(pal))
        ok(abs(VD.medir(os.path.join(au, "archivo_1.wav"))["input_i"] - HI.CITA_AUDIO_LUFS) < 1.5, "m421: el tramo no queda a −18 LUFS")
        ok(os.path.exists(os.path.join(au, "voz_1.narrador.mp3")), "m421: la toma del narrador no se guarda aparte")
        rc, out = historia("cita-audio", T, "--escena", 1)   # repetir parte de la toma del narrador, no de la ya pegada
        ok(rc == 0 and abs(VD.ffprobe_dur(os.path.join(au, "voz_1.mp3")) - dur) < 0.05, "m421: repetir cita-audio no da lo mismo")
else:
    print("(m421: sin ffmpeg, se salta cita-audio)")

# ---------- m434 ----------
for t, n in (("Abrió cuenta bancaria en Panamá.", 0), ("Mendoza transfirió el dinero a una cuenta.", 0), ("Se dio cuenta tarde.", 0),
             ("Era una cuenta de ahorro.", 0), ("Cuenta la prensa que huyó.", 1), ("Lo cuenta Prensa Libre.", 1)):
    ok(len(HI.atribuciones_habladas(t)) == n, "m434: H19 cuenta %d atribuciones en «%s» (van %d)" % (len(HI.atribuciones_habladas(t)), t, n))
for cmd in ("probar", "aplicar"):
    rc, out = historia(cmd, "--help")
    ok(rc == 0 and all(x in out for x in ("caption", "campo", "titular", "insertar", "cierre", "promesa", "audio")),
       "m434: %s --help no lista los campos" % cmd)

# ---------- m439 ----------
txt = ("La reforma agraria repartió tierras. Fue a miles de familias campesinas en todo el país durante dos años largos. "
       "La ley ponía una sola condición: trabajar la tierra recibida. Y la finca Florido fue la primera.")


def avisos(pasos):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        HI.huecos_tablero([{"tipo": "explica", "pasos": pasos, "texto": txt}])
    return [x for x in buf.getvalue().splitlines() if "m439" in x]


ok(any("antes de su oración" in x for x in avisos(["Reforma agraria", "Condicionado", "Florido"])),
   "m439: un paso que cae por interpolación antes de su oración no avisa")
ok(any("ninguna palabra" in x for x in avisos(["Reforma agraria", "Requisito", "Florido"])), "m439: un paso que la voz no dice no avisa")
ok(avisos(["Reforma agraria", "Condición", "Florido"]) == [], "m439: un paso que comparte su primera palabra avisa: %s"
   % avisos(["Reforma agraria", "Condición", "Florido"]))

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("historia · mejoras 2026-11-20: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
