#!/usr/bin/env python3
"""Pruebas de m608 (el sonido del mundo de /video-3d) y m609 (la música con forma y la rotación), sin render (≈ 10 s).

  biblioteca   K2 en verde con las tres clases (30 de interfaz, 13 de evento, 11 de ambiente); `sfx.IDS` (lo que conocen la
               mesa y los demás flujos) sigue siendo solo la interfaz; negativos: un ambiente con un clic en la costura, un
               ambiente fuera de nivel, un evento de 6 s y una clase cambiada fallan K2; el importador local convierte un
               evento y un ambiente según su clase (el ambiente sin recortar: la costura queda)
  fichas       las fichas de los eventos físicos traen su `sfx` de clase evento; `sfx` de interfaz o en una ficha que no es
               evento falla la ficha; el catálogo del vocabulario al día
  sfx_de       con oficio 2 un evento sin `sfx` suena con el de su ficha; null y «ninguno» lo callan; con oficio 1 nada
               cambia (efectos_de de una maqueta y de una con tramos idéntico a lo de antes)
  gates        M3D2: `mundo.sonido` que no es una cama, una cama como efecto de un evento; «ninguno» pasa
  camas        el mapa sin cama, de noche, receta con hora, esquema sin hora sin cama, `sonido` manda, «ninguno», la lluvia que
               empieza a mitad del tramo, dos tramos con la misma cama son una, el fundido centrado en el corte (≥ 0.1 s)
  música       gancho, clímax (evento del mundo más tardío desde el 40 %) y cierre; la envolvente; sin oficio, nada
  mezcla       pista_final sin cama ni envolvente arma el grafo de siempre (3 entradas, sin `volume='…'`); con ellos, 4 y la
               envolvente; pista_cama de verdad (3 s): dura lo que el video y suena ≈ 26 LU bajo la voz
  rotación     avisos (nunca fallas) por pista, paleta y primer efecto del gancho repetidos; una prueba (fixture) no rota
  efectos      `video3d.py efectos` lista las camas y marca «(el de su ficha)»; el digesto del director trae «Sonido del mundo»
  guías        flujo-video3d.md, la guía del director y la del crítico 3D hablan del sonido del mundo

Uso: python3 scripts/pruebas/sonido3d.py   · exit 0 ok · 1 falla
"""
import array
import contextlib
import copy
import io
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import wave

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_tramos as TR  # noqa: E402
import mezcla as MZ  # noqa: E402
import sfx as SFX  # noqa: E402
import sonido3d as SO  # noqa: E402
import video as VD  # noqa: E402
import video3d as V3  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="sonido3d_")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def leer(rel):
    with open(os.path.join(RAIZ, rel), encoding="utf-8") as fh:
        return fh.read()


def wav_mono(ruta, muestras):
    with wave.open(ruta, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(48000)
        w.writeframes(array.array("h", muestras).tobytes())


def k2_con(cambio):
    """K2 sobre una copia del catálogo con `cambio(dir, cat)` aplicado."""
    d = os.path.join(TMP, "sfx_%d" % len(os.listdir(TMP)))
    shutil.copytree(SFX.DIR, d)
    cat = json.load(open(os.path.join(d, "catalogo.json")))
    cambio(d, cat)
    json.dump(cat, open(os.path.join(d, "catalogo.json"), "w"), ensure_ascii=False)
    viejo = (SFX.DIR, SFX.CATALOGO)
    SFX.DIR, SFX.CATALOGO = d, os.path.join(d, "catalogo.json")
    try:
        return SFX.fallas_k2()
    finally:
        SFX.DIR, SFX.CATALOGO = viejo


def biblioteca():
    ok(SFX.fallas_k2() == [], "K2 del catálogo real: %s" % SFX.fallas_k2()[:3])
    ok((len(SFX.ids_de("interfaz")), len(SFX.ids_de("evento")), len(SFX.ids_de("ambiente"))) == (30, 13, 11), "las tres clases: 30/13/11")
    ok(len(SFX.IDS) == 30 and all(SFX.clase_de(i) == "interfaz" for i in SFX.IDS), "sfx.IDS (la mesa) sigue siendo solo la interfaz")
    cat = {e["id"]: e for e in json.load(open(SFX.CATALOGO))["efectos"]}
    ok(all(e.get("clase") for e in cat.values()), "cada entrada del catálogo dice su clase")
    ok(all(cat[i].get("generation_id") and cat[i].get("flow_id") and cat[i].get("prompt") for i in SFX.IDS_MUNDO), "los 24 con prompt, generation_id y flow_id")

    def clic(d, cat):   # un ambiente con la costura rota: la última muestra salta al extremo
        p = os.path.join(d, "amb-lluvia.wav")
        with wave.open(p, "rb") as w:
            x = array.array("h", w.readframes(w.getnframes()))
        x[-1] = 32000 if x[0] < 0 else -32000
        wav_mono(p, x)
    ok(any("amb-lluvia" in f and "costura" in f for f in k2_con(clic)), "negativo: un clic en la costura de un ambiente falla K2")

    def bajo(d, cat):
        p = os.path.join(d, "amb-noche.wav")
        with wave.open(p, "rb") as w:
            x = array.array("h", w.readframes(w.getnframes()))
        wav_mono(p, [v // 8 for v in x])
    ok(any("amb-noche" in f and "LUFS" in f for f in k2_con(bajo)), "negativo: un ambiente 18 dB bajo falla K2")

    def largo(d, cat):
        wav_mono(os.path.join(d, "retumbo.wav"), [1000 if i % 50 < 25 else -1000 for i in range(6 * 48000)])
        next(e for e in cat["efectos"] if e["id"] == "retumbo")["duracion_s"] = 6.0
    ok(any("retumbo" in f and "evento" in f for f in k2_con(largo)), "negativo: un evento de 6 s falla K2")

    def clase(d, cat):
        next(e for e in cat["efectos"] if e["id"] == "trueno")["clase"] = "interfaz"
    ok(any("trueno" in f and "clase" in f for f in k2_con(clase)), "negativo: la clase cambiada falla K2")

    # el importador local: un evento (recorta el silencio inicial, pico −3) y un ambiente (sin recortar: la costura)
    d = os.path.join(TMP, "imp")
    os.makedirs(d)
    sr = 44100
    ev = [0] * int(0.3 * sr) + [int(9000 * math.sin(2 * math.pi * 220 * i / sr) * (1 - i / sr)) for i in range(sr)]
    am = [int(3000 * math.sin(2 * math.pi * 441 * i / sr)) for i in range(10 * sr)]   # 441 Hz: un número entero de ciclos en 10 s
    for nombre, x in (("ev", ev), ("am", am)):
        with wave.open(os.path.join(d, nombre + ".wav"), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(sr)
            w.writeframes(array.array("h", x).tobytes())
    SFX.convertir_evento(os.path.join(d, "ev.wav"), os.path.join(d, "ev_48.wav"))
    SFX.convertir_ambiente(os.path.join(d, "am.wav"), os.path.join(d, "am_48.wav"))
    ok(abs(SFX.duracion_wav(os.path.join(d, "ev_48.wav")) - 1.0) < 0.02, "importador: el evento sin el silencio inicial (≈ 1 s)")
    ok(abs(SFX.pico_db(os.path.join(d, "ev_48.wav")) + 3) < 0.2, "importador: el evento a −3 dBFS de pico")
    ok(abs(SFX.duracion_wav(os.path.join(d, "am_48.wav")) - 10.0) < 1e-3, "importador: el ambiente entero (10 s exactos)")
    s, c = SFX.costura(os.path.join(d, "am_48.wav"))
    ok(s <= SFX.COSTURA_SALTO_MAX and c <= SFX.COSTURA_CURVA_MAX, "importador: la costura del ambiente queda (×%.2f, ×%.2f)" % (s, c))
    ok(abs(SFX.lufs(os.path.join(d, "am_48.wav")) - SFX.AMBIENTE_LUFS) < 1.0, "importador: el ambiente a −23 LUFS")


def fichas():
    V = M3.vocabulario()
    ok(V.get("terremoto", {}).get("sfx") == "retumbo" and V.get("llover", {}).get("sfx") == "trueno" and V.get("socavar", {}).get("sfx") == "hundimiento",
       "fichas: terremoto → retumbo, llover → trueno, socavar → hundimiento")
    ok("sfx" not in V.get("hundir", {}) and "sfx" not in V.get("crecer", {}), "fichas: hundir (la placa) y crecer (una pila) no suenan a hundimiento ni a crecida")
    ok(all(SFX.clase_de(f["sfx"]) == "evento" for f in V.values() if f.get("sfx")), "fichas: todo `sfx` de ficha es de clase evento")
    base = json.load(open(os.path.join(M3.MOTOR, "eventos", "terremoto.json")))
    js = os.path.join(M3.MOTOR, "eventos", "terremoto.js")
    ok(not M3.revisar_ficha(base, "evento", "terremoto", js), "ficha de terremoto válida")
    mal = dict(base, sfx="whoosh")
    ok(any("`sfx`" in x for x in M3.revisar_ficha(mal, "evento", "terremoto", js)), "negativo: una ficha con `sfx` de interfaz falla")
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta3d.py"), "catalogo", "--check"], capture_output=True).returncode
    ok(r == 0, "catalogo --check en verde")


def sfx_de():
    ok(M3.sfx_de({"tipo": "terremoto", "t": 0}, 2) == "retumbo", "oficio 2: sin `sfx`, el de la ficha")
    ok(M3.sfx_de({"tipo": "terremoto", "t": 0}, 1) is None, "oficio 1: sin `sfx`, nada")
    ok(M3.sfx_de({"tipo": "terremoto", "sfx": None}, 2) is None and M3.sfx_de({"tipo": "terremoto", "sfx": "ninguno"}, 2) is None, "null y «ninguno» callan")
    ok(M3.sfx_de({"tipo": "terremoto", "sfx": "grave"}, 2) == "grave", "el suyo manda")
    ok(M3.sfx_de({"tipo": "terremoto", "t": 0}, 2, "marca") is None, "una marca no hereda nada")
    fx = json.load(open(M3.FIXTURE))
    fx["eventos"].append({"t": 3.0, "dur": 1, "tipo": "terremoto"})
    antes = M3.efectos_de(fx)
    ok(not any(s == "retumbo" for _, s in antes), "oficio 1: el terremoto sin `sfx` no suena")
    ok([3.0, "retumbo"] in M3.efectos_de(dict(fx, oficio=2)), "oficio 2: el terremoto suena con retumbo")
    tr = json.load(open(M3.FIXTURE_TRAMOS))
    tr["tramos"][0].setdefault("eventos", []).append({"t": 1.0, "dur": 1, "tipo": "llover"})
    ok(not any(s == "trueno" for _, s in M3.efectos_de(tr)), "tramos oficio 1: llover sin `sfx` mudo")
    ok([1.0, "trueno"] in M3.efectos_de(dict(tr, oficio=2)), "tramos oficio 2: llover suena con trueno")


def gates():
    base = json.load(open(M3.FIXTURE))
    f0, _ = M3.revisar_m(copy.deepcopy(base), ["9:16"])
    m = copy.deepcopy(base)
    m["mundo"]["sonido"] = "retumbo"
    f, _ = M3.revisar_m(m, ["9:16"])
    ok(any(x.startswith("M3D2 ") and "mundo.sonido" in x for x in f), "negativo M3D2: mundo.sonido que no es cama")
    m = copy.deepcopy(base)
    m["mundo"]["sonido"] = "ninguno"
    m["eventos"][1]["sfx"] = "ninguno"
    f, _ = M3.revisar_m(m, ["9:16"])
    ok(sorted(f) == sorted(f0), "«ninguno» en el mundo y en un evento pasa: %s" % [x for x in f if x not in f0][:2])
    m = copy.deepcopy(base)
    m["mundo"]["sonido"] = "amb-noche"
    f, _ = M3.revisar_m(m, ["9:16"])
    ok(sorted(f) == sorted(f0), "una cama de ambiente en mundo.sonido pasa")
    m = copy.deepcopy(base)
    m["eventos"][1]["sfx"] = "amb-lluvia"
    f, _ = M3.revisar_m(m, ["9:16"])
    ok(any(x.startswith("M3D2 ") and "cama de ambiente" in x for x in f), "negativo M3D2: una cama como efecto de un evento")


def maqueta_tramos(mundos, tramos, D, oficio=2):
    return {"oficio": oficio, "duracion_s": D, "mundos": mundos, "tramos": tramos, "capa": {"cierre": {"t": D - 3}}}


def camas():
    mundos = {"mapa": {"escala": "pais"}, "noche": {"escala": "esquema", "receta": "campo", "hora": "noche"},
              "plaza": {"escala": "esquema", "receta": "plaza", "hora": "dia"}, "corte": {"escala": "esquema", "receta": "campo"},
              "colector": {"escala": "esquema", "receta": "carretera", "sonido": "amb-subsuelo"},
              "plaza2": {"escala": "esquema", "receta": "plaza", "hora": "dia"}, "mudo": {"escala": "ciudad", "sonido": "ninguno"}}
    tramos = [{"id": "a", "mundo": "plaza", "desde": 0, "hasta": 10},
              {"id": "b", "mundo": "plaza2", "desde": 10, "hasta": 20, "transicion": "fundido", "fundido_s": 0.6},
              {"id": "c", "mundo": "mapa", "desde": 20, "hasta": 30, "transicion": "corte"},
              {"id": "d", "mundo": "noche", "desde": 30, "hasta": 40, "transicion": "fundido", "fundido_s": 0.6,
               "eventos": [{"t": 35, "dur": 3, "tipo": "llover"}]},
              {"id": "e", "mundo": "corte", "desde": 40, "hasta": 50, "transicion": "fundido", "fundido_s": 0.6},
              {"id": "f", "mundo": "colector", "desde": 50, "hasta": 60, "transicion": "oscuro", "fundido_s": 1.0},
              {"id": "g", "mundo": "mudo", "desde": 60, "hasta": 70, "transicion": "fundido", "fundido_s": 0.6}]
    m = maqueta_tramos(mundos, tramos, 70)
    ok(SO.camas_de(dict(m, oficio=1)) == [], "oficio 1: ninguna cama")
    C = SO.camas_de(m)
    ids = [c["id"] for c in C]
    ok(ids == ["amb-pueblo", None, "amb-noche", "amb-lluvia", None, "amb-subsuelo", None], "las camas por mundo: %s" % ids)
    ok(C[0]["hasta"] == 20.05, "dos tramos seguidos con la misma cama son una, y su salida se centra en el corte seco (±0.05 s): %s" % C[0]["hasta"])
    ok(C[1]["entra"] == SO.CAMA_FUNDIDO_MIN_S, "un corte seco funde %.1f s (sin clic)" % SO.CAMA_FUNDIDO_MIN_S)
    ok(abs(C[3]["desde"] - (35 - SO.CAMA_LLUVIA_FUNDIDO_S / 2)) < 1e-6, "la lluvia entra cuando empieza a llover (con su fundido)")
    ok(abs(C[5]["desde"] - 49.5) < 1e-6 and C[5]["entra"] == 1.0, "el fundido centrado en el corte con la duración de su transición (oscuro, 1 s)")
    ok(SO.cama_de({"escala": "esquema", "receta": "campo"})[0] is None, "un esquema sin hora (un mecanismo) va sin cama")
    ok(SO.cama_de({"escala": "esquema", "receta": "campo", "hora": "dia"})[0] == "amb-campo", "un esquema de campo con hora suena a campo")
    ok(SO.cama_de({"escala": "pais"}, [{"tipo": "llover"}])[0] == "amb-lluvia", "mientras llueve, también en el mapa")


def musica():
    m = {"oficio": 2, "duracion_s": 60, "mundo": {"escala": "esquema", "receta": "campo", "hora": "dia"},
         "eventos": [{"t": 0, "dur": 2, "tipo": "terremoto"}, {"t": 20, "dur": 2, "tipo": "socavar"}, {"t": 30, "dur": 2, "tipo": "llover"},
                     {"t": 40, "dur": 2, "tipo": "mover", "sfx": "grave"}, {"t": 56, "dur": 2, "tipo": "deslave"}],
         "capa": {"cierre": {"t": 55}}}
    T = {"escenas": [{"off": 0, "dur": 5}, {"off": 50, "dur": 10}]}
    mom = SO.momentos(m, T)
    ok(mom == {"gancho": 0.0, "climax": 30.0, "cierre": 50}, "momentos: el gancho, el clímax (el sonido del mundo más tardío desde el 40 %%, antes del cierre) y el cierre: %s" % mom)
    m2 = copy.deepcopy(m)
    for e in m2["eventos"]:
        e["sfx"] = "ninguno" if e["tipo"] != "mover" else "grave"
    ok(SO.momentos(m2, T)["climax"] == 40.0, "sin sonidos del mundo, el clímax es el efecto con más ganancia")
    env = SO.envolvente(mom, 60)
    ok(env and "clip((t-0.700)" in env and "(29.300-t)" in env and "(t-50.000)" in env, "la envolvente: entra tras el gancho, respira antes del clímax y sube en el cierre")
    ok(SO.envolvente({"gancho": None, "climax": None, "cierre": None}, 60) is None, "sin momentos, sin envolvente")


def mezcla():
    log = []
    viejo_ff, viejo_medir = VD.ff, VD.medir
    VD.ff = lambda *a: log.append(list(a))
    VD.medir = lambda p: {"input_i": -16.0, "input_tp": -3.0, "input_lra": 5.0, "input_thresh": -26.0, "target_offset": 0.0}
    try:
        MZ.pista_final("voz.wav", "musica.wav", [(1.0, "retumbo"), (2.0, "whoosh")], 10.0, TMP)
        sin = [x for x in log if "-filter_complex" in x and any("sidechaincompress" in str(y) for y in x)][0]
        log.clear()
        MZ.pista_final("voz.wav", "musica.wav", [(1.0, "retumbo")], 10.0, TMP, cama="cama.wav", musica_env="clip((t-0.7)/0.12,0,1)")
        con = [x for x in log if "-filter_complex" in x and any("sidechaincompress" in str(y) for y in x)][0]
    finally:
        VD.ff, VD.medir = viejo_ff, viejo_medir
    fs, fc = sin[sin.index("-filter_complex") + 1], con[con.index("-filter_complex") + 1]
    ok("amix=inputs=3" in fs and "volume='" not in fs and "cama.wav" not in sin, "sin cama ni envolvente, el grafo de siempre")
    ok("amix=inputs=4" in fc and "[3:a]" in fc and "volume='clip((t-0.7)/0.12,0,1)':eval=frame" in fc and "cama.wav" in con, "con cama y envolvente: 4 entradas")
    # la cama de verdad: 3 s, dos camas fundidas; suena ≈ 26 LU bajo la voz (que la mezcla deja a −18)
    segs = os.path.join(TMP, "segs")
    os.makedirs(segs)
    camas = [{"desde": 0, "hasta": 1.8, "id": "amb-lluvia", "entra": 0.3, "sale": 0.6}, {"desde": 1.2, "hasta": 3.0, "id": "amb-noche", "entra": 0.6, "sale": 3.0}]
    p = SO.pista_cama(camas, 3.0, None, segs, VD.ff)
    ok(p and abs(VD.ffprobe_dur(p) - 3.0) < 0.03, "pista_cama dura lo que el video")
    camas = [{"desde": 0, "hasta": 8.0, "id": "amb-lluvia", "entra": 0.3, "sale": 0.3}]
    p = SO.pista_cama(camas, 8.0, None, segs, VD.ff)
    nivel = SFX.lufs(p)
    ok(abs(nivel - (VD.VOZ_LUFS - SO.CAMA_BAJO_VOZ_LU)) < 2.5, "la cama a ≈ %d LU bajo la voz (%.1f LUFS)" % (SO.CAMA_BAJO_VOZ_LU, nivel))
    ok(SO.pista_cama([{"desde": 0, "hasta": 3, "id": None, "entra": 0.3, "sale": 3}], 3.0, None, segs, VD.ff) is None, "sin camas que suenen, sin pista")


def rotacion():
    hechos = [{"slug": "a%d" % i, "musica": "obsidiana-1", "paleta": "obsidiana", "ruta": None} for i in range(3)]
    st = {"slug": "nuevo", "musica": "obsidiana-1", "musica_tema": "desastre", "paleta": "obsidiana"}
    av = SO.avisos_rotacion(st, None, hechos)
    ok(any("música «obsidiana-1»" in x and "obsidiana-2" in x for x in av), "aviso: la pista repetida, con la otra del mismo tema")
    ok(any("paleta «obsidiana»" in x for x in av), "aviso: la paleta repetida")
    ok(SO.avisos_rotacion(dict(st, musica="obsidiana-2", paleta="jade"), None, hechos) == [], "sin repetir, sin aviso")
    ok(SO.avisos_rotacion(dict(st, fixture=True), None, hechos) == [], "una prueba no rota")


def efectos_y_digesto():
    t = os.path.join(TMP, "trabajo")
    os.makedirs(t)
    mundos = {"plaza": {"escala": "esquema", "receta": "plaza", "hora": "dia"}, "mapa": {"escala": "pais"}}
    m = maqueta_tramos(mundos, [{"id": "a", "mundo": "plaza", "desde": 0, "hasta": 10, "eventos": [{"t": 0, "dur": 2, "tipo": "terremoto"}]},
                                {"id": "b", "mundo": "mapa", "desde": 10, "hasta": 20, "transicion": "fundido", "fundido_s": 0.6}], 20)
    json.dump(m, open(os.path.join(t, "maqueta.json"), "w"))
    out = io.StringIO()
    import argparse
    with contextlib.redirect_stdout(out):
        r = V3.cmd_efectos(argparse.Namespace(trabajo=t))
    s = out.getvalue()
    ok(r == 0 and "retumbo" in s and "(el de su ficha)" in s and "amb-pueblo" in s and "música: calla" in s, "efectos: camas, el de su ficha y la música:\n" + s[-400:])
    ok("Sonido del mundo" in "\n".join(SO.lineas_digesto()) and "retumbo ← " in "\n".join(SO.lineas_digesto()), "el digesto trae el sonido del mundo")
    ok("sonido" in V3.DIGESTO_PLAN["direccion"]["reglas"] and "sonido" in V3.DIGESTO_PLAN["guion"]["reglas"] and "sonido" in V3.DIGESTO_PLAN["critico"]["reglas"],
       "el digesto por modo (dirección, guion, crítico) lo imprime")


def guias():
    ok("Sonido del mundo" in leer("referencias/flujo-video3d.md") and "mundos.<id>.sonido" in leer("referencias/flujo-video3d.md"), "flujo-video3d.md: § Sonido del mundo")
    d = "referencias/roles/video3d-director"
    ok(any("sonido" in leer(os.path.join(d, f)) and "ninguno" in leer(os.path.join(d, f)) for f in os.listdir(os.path.join(RAIZ, d)) if f.endswith(".md")),
       "la guía del director dice cómo poner la cama y callar un evento")
    ok("cama" in leer("referencias/roles/video-critico/3d.md"), "la guía del crítico 3D pregunta por la cama")
    ok("scripts/sonido3d.py" in leer("referencias/mapa.md"), "mapa.md da de alta scripts/sonido3d.py")


def main():
    for f in (biblioteca, fichas, sfx_de, gates, camas, musica, mezcla, rotacion, efectos_y_digesto, guias):
        try:
            f()
        except Exception as e:   # noqa: BLE001
            F.append("%s: %s: %s" % (f.__name__, type(e).__name__, e))
    shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("[sonido3d] %d falla(s)" % len(F))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
