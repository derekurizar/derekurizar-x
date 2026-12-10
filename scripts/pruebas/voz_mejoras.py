#!/usr/bin/env python3
"""Pruebas de las mejoras de la voz del 2026-11-20, sin red, sin whisper y sin créditos:
  1. m409: segundos_voz suma las pausas de «;», «:» y las comas de enumeración.
  2. m424: el diccionario de grafías (design/voz/grafias.json) cambia la voz y no la pantalla.
  3. m426: los ordinales «1º»/«2ª» de whisper se leen «primero»/«segunda»; `escuchar --oido N` da por buena una escena.
  4. m436/m440: las letras pegadas a dígitos («S24», «ca2») se separan antes de cotejar.
  5. m438: «Q250 mil» se dice «doscientos cincuenta mil quetzales».
  6. m427: un tramo de audio de archivo (audio/archivo_N.json) no se acelera ni lo toca V16.
Todo lo que escribe va a un directorio temporal. Exit 0 ok · 1 falla."""
import argparse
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
import numeros_es as NE  # noqa: E402
import video as VD  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="voz_mejoras_")


def ok(cond, que):
    if not cond:
        F.append(que)


def escribir(ruta, datos):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False)


# --- 1. m409 ---
base = VD.segundos_voz("Llueve poco en Estanzuela, en Morazán, en Zacapa y en Chiquimula")
enum = VD.segundos_voz("Llueve poco en Estanzuela, en Morazán, en Zacapa y en Chiquimula", pausas=True)
ok(abs(VD.pausas_de_puntuacion("Estanzuela, poco; Morazán, nada: así") - 0.8) < 1e-9, "m409: «;» y «:» suman 0.4 s cada uno (sin enumeración)")
ok(abs(VD.pausas_de_puntuacion("en Estanzuela, en Morazán, en Zacapa") - 0.6) < 1e-9, "m409: dos comas de enumeración suman 0.3 s cada una")
ok(VD.pausas_de_puntuacion("Sí, llovió.") == 0, "m409: una coma sola no es enumeración")
ok(abs(enum - base - 0.6) < 1e-9, "m409: segundos_voz(pausas=True) suma las pausas y sin pausas no (los topes de los demás flujos)")

# --- 2. m424 ---
NE.AVISOS.clear()
pant, voz, _ = NE.convertir("La firma PBSUCCESS cobró")
ok(pant == "La firma PBSUCCESS cobró" and voz == "La firma PB Success cobró", "m424: grafía de voz: %r → %r" % (pant, voz))
segs = NE.segmentos("PBSUCCESS y la CICIG")
ok(segs[0] == {"p": "PBSUCCESS", "v": "PB Success", "num": False, "grafia": "PBSUCCESS"} and segs[-1].get("sigla") == "CICIG",
   "m424: la grafía es un segmento propio y las siglas siguen: %s" % segs)
ok(NE.convertir("pbsuccess")[1] == "pbsuccess", "m424: la clave respeta mayúsculas")

# --- 3. m426: ordinales y --oido ---
ok(VD.tokens_escucha("el 1º de mayo y la 2ª vuelta", oido=True) == ["el", "primero", "de", "mayo", "y", "la", "segunda", "vuelta"],
   "m426: ordinales a palabras: %s" % VD.tokens_escucha("el 1º de mayo y la 2ª vuelta", oido=True))
SEG1 = [{"v": "Fue el ", "num": False}, {"v": "primero", "num": True}, {"v": " de mayo.", "num": False}]
ok(VD.comparar_escucha(SEG1, "Fue el 1º de mayo.")[0] == [], "m426: «1º» oído ≡ «primero» dicho")

T = os.path.join(TMP, "escucha")
E1 = {"n": 1, "voz": "En mil novecientos setenta y seis tembló.",
      "segmentos": [{"v": "En ", "num": False}, {"v": "mil novecientos setenta y seis", "num": True}, {"v": " tembló.", "num": False}]}
escribir(os.path.join(T, "locucion.json"), {"escenas": [E1]})
os.makedirs(os.path.join(T, "audio"))
with open(os.path.join(T, "audio", "voz_1.mp3"), "wb") as fh:
    fh.write(b"voz 1")


def escuchar(oido=None):
    a = argparse.Namespace(trabajo=T, modelo=os.path.join(TMP, "m.bin"), solo=None, de_nuevo=False, oido=oido)
    listo, tr = VD.whisper_listo, VD.transcribir_whisper
    VD.whisper_listo, VD.transcribir_whisper = (lambda m: True), (lambda *x, **k: ("En 1977 tembló.", None))
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            rc = VD.cmd_escuchar(a)
    finally:
        VD.whisper_listo, VD.transcribir_whisper = listo, tr
    return rc, buf.getvalue()


rc, out = escuchar()
ok(rc == 1 and "FALLA V11" in out, "m426: sin --oido la escena falla: %s" % out)
rc, out = escuchar("1")
ok(rc == 0 and "revisada a mano" in out, "m426: --oido 1 la da por buena (aviso): rc=%s %s" % (rc, out))
rc, out = escuchar()
ok(rc == 0, "m426: lo oído a mano se recuerda mientras la voz no cambie")
with open(os.path.join(T, "audio", "voz_1.mp3"), "wb") as fh:
    fh.write(b"voz 1 retoma")
rc, out = escuchar()
ok(rc == 1, "m426: con otra voz, lo oído a mano ya no vale")

# --- 4. m436/m440 ---
ok(VD.tokens_escucha("la S24 y la ca2", oido=True) == ["la", "s", "veinticuatro", "y", "la", "ca", "dos"], "m436: letras pegadas a dígitos")
ok(VD.tokens_escucha("Q250", oido=True) == ["doscientos", "cincuenta", "quetzales"], "m436: «Q250» sigue siendo dinero")
SEG2 = [{"v": "la ", "num": False}, {"v": "Ese ", "num": False}, {"v": "veinticuatro", "num": True}, {"v": " por la CA-", "num": False},
        {"v": "dos", "num": True}]
f, av, _ = VD.comparar_escucha(SEG2, "la S24 por la ca2")
ok(f == [] and av == [], "m436/m440: «S24» ≡ «Ese veinticuatro» y «ca2» ≡ «CA-dos»: %s %s" % (f, av))

# --- 5. m438 ---
NE.AVISOS.clear()
ok(NE.convertir("Recibió Q250 mil")[1] == "Recibió doscientos cincuenta mil quetzales", "m438: %s" % NE.convertir("Recibió Q250 mil")[1])
ok(NE.convertir("Q250 mil millones")[1] == "doscientos cincuenta mil millones de quetzales", "m438: «mil millones» sigue igual")
ok(NE.convertir("US$1.5 mil")[1] == "mil quinientos dólares", "m438: con decimal")

# --- 6. m427 ---
ok(VD.tiempo_acelerado(11.0, []) == 10.0, "m427: sin tramos, todo a VELOCIDAD")
ok(abs(VD.tiempo_acelerado(4.0, [(2.2, 3.3)]) - (2.0 + 1.1 + 0.7 / 1.1)) < 1e-9, "m427: dentro del tramo corre 1:1")
ok(abs(VD.tiempo_acelerado(2.75, [(2.2, 3.3)]) - (2.0 + 0.55)) < 1e-9, "m427: a mitad del tramo")
if shutil.which("ffmpeg"):
    A = os.path.join(TMP, "m427")
    os.makedirs(os.path.join(A, "audio"))
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=6", "-ar", "44100",
                    os.path.join(A, "audio", "voz_1.mp3")], check=True)
    escribir(os.path.join(A, "audio", "palabras_1.json"), [{"text": "hola", "start": 0.2, "end": 0.6},
                                                         {"text": "archivo", "start": 2.5, "end": 4.0}])
    escribir(os.path.join(A, "audio", "archivo_1.json"), {"tramos": [[2.0, 5.0]]})
    hab, _, _ = VD.voz_de_escena(A, {"n": 1, "voz": "hola archivo", "segmentos": [{"p": "hola archivo", "v": "hola archivo", "num": False}]})
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                os.path.join(A, "audio", "voz_1_r.mp3")], capture_output=True, text=True).stdout)
    esperado = 3.0 / VD.VELOCIDAD + 3.0
    ok(abs(dur - esperado) < 0.15, "m427: 6 s con 3 s de archivo → %.2f s (esperado ≈ %.2f)" % (dur, esperado))
    ok(abs(hab[1]["end"] - hab[1]["start"] - 1.5) < 0.01, "m427: la palabra del archivo conserva su duración: %s" % hab[1])
    escribir(os.path.join(A, "audio", "archivo_1.json"), {"tramos": [[5.0, 2.0]]})
    try:
        VD.tramos_archivo(A, 1)
        ok(False, "m427: un tramo con inicio ≥ fin es un error")
    except ValueError:
        pass

# ---------- 2026-12-10 · la escucha y el texto antes de la voz (m760, m795, m728, m655, m744, m839) ----------
def oye(esperado, oido):
    NE.AVISOS.clear()
    return VD.comparar_escucha(NE.segmentos(esperado), oido)[:2]


ok(oye("La moto mide 2.016 metros de largo.", "La moto mide 2.016 metros de largo.") == ([], []), "m760: «2.016 metros» oído igual (el punto decimal) no es falta")
ok(oye("Son 2,016 casos.", "Son 2.016 casos.") == ([], []) and oye("Hay 250,000 personas.", "Hay 250.000 personas.") == ([], []), "m760: el punto de miles de whisper sigue valiendo")
ok(oye("La moto mide 2.016 metros.", "La moto mide 3.016 metros.")[0], "m760 (negativo): otra cifra con punto sigue siendo falta")
ok(oye("El 46.4 % vive ahí.", "El 46 4 por ciento vive ahí.") == ([], []), "m795: «46 4» es «cuarenta y seis punto cuatro»")
ok(oye("El 46.4 % vive ahí.", "El 46 5 por ciento vive ahí.")[0], "m795 (negativo): «46 5» no es 46.4")
ok(not oye("Son Q19,624 millones en total.", "Son 19624000000 quetzales en total.")[0], "m795: una cifra grande escrita entera en dígitos vale lo que el segmento")
ok(oye("Son Q19,624 millones en total.", "Son 19634000000 quetzales en total.")[0], "m795 (negativo): otro valor en dígitos sigue siendo falta")
ok(VD.valor_de_cifra("Q19,624.2 millones") == 19624200000.0 and VD.valor_de_cifra("Q250 mil") == 250000.0 and VD.valor_de_cifra("2016–2026") is None,
   "valor_de_cifra: la escala entra en el valor y un rango no es una sola cifra")
NE.NOTAS.clear()
NE.segmentos("La AMSCLAE y el siglo XIX; la GSMA y la CICIG; entre 1,350 y 1,479 metros; entre 5 y 10.")
av = NE.siglas_sin_lectura()
ok(len(av) == 2 and any("AMSCLAE" in x and x.startswith("V20 ") for x in av) and any("de 1,350 a 1,479" in x for x in av),
   "m655, m728: avisan la sigla sin lectura y el rango «entre X y mil…» (ni romanos, ni siglas de la tabla, ni rangos chicos): %s" % av)
ok(NE.SIGLAS.get("GSMA") == ("deletreo", "ge ese eme a") and "ge ese eme a" in NE.convertir("la GSMA dijo")[1], "m744: GSMA en SIGLAS, deletreada")
# m839: cualquier `guion --check` las imprime como AVISO al terminar (todos los flujos importan video.py)
FIX3 = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
if os.path.exists(os.path.join(FIX3, "guion.json")):
    T3 = os.path.join(TMP, "siglas")
    os.makedirs(os.path.join(T3, "base"))
    os.makedirs(os.path.join(T3, "audio"))
    g3 = json.load(open(os.path.join(FIX3, "guion.json"), encoding="utf-8"))
    cuerpo = next(e for e in g3["escenas"] if e.get("tipo") not in ("gancho", "cierre"))
    cuerpo["voz" if "voz" in cuerpo else "texto"] = (cuerpo.get("voz") or cuerpo.get("texto") or "") + " Lo dice la AMSCLAE."
    json.dump(g3, open(os.path.join(T3, "guion.json"), "w", encoding="utf-8"), ensure_ascii=False)
    shutil.copyfile(os.path.join(FIX3, "video3d.json"), os.path.join(T3, "video3d.json"))
    shutil.copyfile(os.path.join(FIX3, "datos.json"), os.path.join(T3, "base", "datos.json"))
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "guion", T3, "--check"], cwd=RAIZ, capture_output=True, text=True)
    ok("AVISO V20 la sigla «AMSCLAE» no tiene lectura" in r.stdout, "m839: guion --check dice la sigla sin lectura antes de la voz: %s" % r.stdout[-300:])

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("voz_mejoras: %d fallas" % len(F))
sys.exit(1 if F else 0)
