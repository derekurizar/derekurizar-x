#!/usr/bin/env python3
"""Pruebas de m586 y m568 (sin render ni créditos): `video3d.py encuadre` (propone una clave que pasa los gates, --medir,
--mundo), las medidas de scripts/maqueta_encuadre.py frente a los gates de verdad, `guion --check --breve`,
`probar --cambios`, `aplicar --lote` y `cierres --probar | --usar`. Un positivo y un negativo por cosa, y que `encuadre`,
`probar` y `cierres --probar` no tocan el TRABAJO. Exit 0 ok · 1 falla."""
import copy
import glob
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_encuadre as EN  # noqa: E402
import video3d as V3  # noqa: E402
import video3d_probar as PR  # noqa: E402

F = []
FIX = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
TMP = tempfile.mkdtemp(prefix="video3d_probar_")
PROPIOS = ("guion.json", "maqueta.json", "locucion.json", "tiempos.json")


def ok(cond, que):
    if not cond:
        F.append(que)


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def v3(*args):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py")] + list(args), cwd=RAIZ, capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


def trabajo(nombre, cambio=None):
    t = os.path.join(TMP, nombre)
    os.makedirs(os.path.join(t, "base"))
    os.makedirs(os.path.join(t, "audio"))
    g = leer(os.path.join(FIX, "guion.json"))
    if cambio:
        cambio(g)
    V3.escribir(os.path.join(t, "guion.json"), g)
    V3.escribir(os.path.join(t, "video3d.json"), leer(os.path.join(FIX, "video3d.json")))
    V3.escribir(os.path.join(t, "base", "datos.json"), leer(os.path.join(FIX, "datos.json")))
    return t


def huella(t):
    return {n: hashlib.md5(open(os.path.join(t, n), "rb").read()).hexdigest() for n in PROPIOS if os.path.exists(os.path.join(t, n))}


def escena(g, n):
    return next(e for e in g["escenas"] if e["n"] == n)


def lejos(g):   # la clave de la escena 2 mira a otro lado: la marca «Los Amates» y el evento del epicentro quedan fuera de cuadro
    escena(g, 2)["camara"][0].update(mira=[-91.6, 14.5], dist_km=120)


# ---- 1 · las medidas no se separan de los gates: lo que el gate rechaza sale ✗, y nada de lo que pasa sale ✗ --------
def medidas_frente_a_gates(m, que):
    for info, sub in EN.partes(M3, m):
        Rs, fallas, _ = EN.revisar_tramo(M3, sub)
        for f, R in Rs.items():
            filas = EN.medir(M3, R, 0.0, R["dur"], range(len(R["camara"])))
            suyas = [msg for g, ff, msg in fallas if ff == f]
            for x in filas:
                cita = re.findall(r"«([^»]*)»", x["que"])
                if x["gate"] == "M3D4" and x["que"].startswith("marca"):
                    gate = any("marca «%s»: solo se ve bien" % cita[0] in s for s in suyas)
                elif x["gate"] == "M3D4" and " pisa " in x["que"]:
                    gate = any("las marcas «%s» y «%s» se pisan" % tuple(cita) in s for s in suyas)
                elif x["gate"] == "M3D6":
                    gate = any(s.startswith(x["que"] + ": su centro") for s in suyas)
                elif x["gate"] == "M3D3" and x["que"].startswith("vuelo"):
                    a, b = re.search(r"clave (\d+)→(\d+)", x["que"]).groups()
                    gate = any("de la clave %s a la %s" % (a, b) in s for s in suyas)
                elif x["gate"] == "M3D3":
                    gate = any("se mete en el" in s for s in suyas)
                else:
                    continue
                ok(gate == (not x["ok"]), "%s [%s, tramo %s]: la medida «%s» dice %s (%s) y el gate %s" % (que, f, info["id"], x["que"], "✓" if x["ok"] else "✗", x["texto"], "falla" if gate else "pasa"))


for ruta in sorted(glob.glob(os.path.join(RAIZ, "video", "maqueta", "fixture", "*.json"))):
    medidas_frente_a_gates(leer(ruta), os.path.basename(ruta))
MF = leer(os.path.join(RAIZ, "video", "maqueta", "fixture", "maqueta.json"))
for nombre, cambio in (("cámara lejos de sus marcas", lambda m: [k.update(mira=[-91.9, 14.2]) for k in m["camara"][1:]]),
                       ("un vuelo en medio segundo", lambda m: m["camara"][1].update(t=m["camara"][0]["t"] + 0.5)),
                       ("la cámara rasante y pegada", lambda m: [k.update(elevacion=8, dist_km=15) for k in m["camara"]])):
    m = copy.deepcopy(MF)
    cambio(m)
    ok(any(g in ("M3D3", "M3D4", "M3D6") for g, _, _ in EN.revisar_tramo(M3, m)[1]), "negativo «%s»: debía fallar algún gate de cámara" % nombre)
    medidas_frente_a_gates(m, "negativo «%s»" % nombre)

# ---- 2 · encuadre: propone a la primera una clave que pasa los gates de verdad; no toca el TRABAJO ----------------
T = trabajo("encuadre", lejos)
rc, sal = v3("guion", T, "--check")
ok(rc == 1 and "FALLA M3D4" in sal, "la clave que mira a otro lado debía fallar M3D4: %s" % sal[-400:])
antes = huella(T)
rc, sal = v3("encuadre", T, "--escena", "2", "--medir")
ok(rc == 1 and re.search(r"M3D4\s+marca «Los Amates, Izabal»\s+\d+ % ✗", sal) and "gates del tramo: " in sal, "encuadre --medir de la clave rota: la marca con ✗ y exit 1: %s" % sal[-600:])
rc, sal = v3("encuadre", T, "--escena", "2")
cmd = next((l.split("→ ", 1)[1] for l in sal.splitlines() if l.strip().startswith("→ python3 scripts/video3d.py aplicar")), None)
ok(rc == 0 and sal.count("\n#") >= 1 and "#1 PASA los gates" in sal and cmd and "nada se escribió" in sal, "encuadre debía proponer una clave que pasa, con su aplicar: %s" % sal[-900:])
ok(huella(T) == antes, "encuadre no escribe nada en el TRABAJO")
ok(len(sal.splitlines()) <= 22, "encuadre: salida corta (%d líneas)" % len(sal.splitlines()))
clave = json.loads(next(l.split("clave: ", 1)[1] for l in sal.splitlines() if l.strip().startswith("clave: "))) if "clave: " in sal else {}
if cmd:
    r = subprocess.run(cmd, shell=True, cwd=RAIZ, capture_output=True, text=True)
    ok(r.returncode == 0 and "ajuste aplicado" in r.stdout, "el aplicar que propone encuadre pasa los gates a la primera: %s" % (r.stdout + r.stderr)[-400:])
    ok(v3("guion", T, "--check")[0] == 0, "tras aplicar la propuesta, guion --check pasa")
    rc, sal = v3("encuadre", T, "--escena", "2", "--medir")
    ok(rc == 0 and "✗" not in sal and "gates del tramo: 0 FALLA" in sal, "encuadre --medir de la clave arreglada: todo ✓ y exit 0: %s" % sal[-500:])
    rc, sal = v3("encuadre", T, "--escena", "2")
    ok(rc == 0 and "nada que arreglar" in sal and "#1" not in sal, "encuadre sin nada que pedir sobre una clave que pasa: lo dice y no propone: %s" % sal[-300:])
rc, sal = v3("encuadre", T, "--escena", "2", "--ver", "epicentro", "--desde", "sur")
claves_e = [json.loads(l.split("clave: ", 1)[1]) for l in sal.splitlines() if l.strip().startswith("clave: ")]
ok(rc == 0 and "mira: epicentro (lugar)" in sal and "#1 PASA" in sal and claves_e and all(-30 <= k["azimut"] <= 30 and k["mira"] == "epicentro" and k["dist_km"] >= 100 for k in claves_e),
   "encuadre --ver <lugar> --desde sur: candidatas que miran ese lugar desde el sur (azimut ≈ 0) a una distancia de mapa: %s" % sal[-500:])
rc, sal = v3("encuadre", T, "--escena", "2", "--ver", "epicentro", "--desde", "norte")
ok(rc == 1 and "0 pasa(n)" in sal and "FALLA M3D3" in sal and "giro demasiado rápido" in sal, "encuadre --desde norte (media vuelta en dos segundos): ninguna pasa, lo dice con la falla y exit 1: %s" % sal[-400:])
rc, sal = v3("encuadre", T, "--escena", "2", "--ver", "no-existe")
ok(rc != 0 and "no es una pieza ni un lugar" in sal, "encuadre --ver con algo que no existe: error claro (%s)" % sal[-300:])
rc, sal = v3("encuadre", T, "--escena", "9")
ok(rc != 0 and "no existe o no tiene claves" in sal, "encuadre de una escena que no existe: error (%s)" % sal[-200:])
rc, sal = v3("encuadre", T, "--mundo", "principal", "--ver", "epicentro")
ok(rc == 0 and "mundo «principal» (suelto" in sal and '"dist_km"' in sal and "aplicar" not in sal.split("encuadre:")[0], "encuadre --mundo: una clave para un mundo suelto, sin aplicar: %s" % sal[-500:])
rc, sal = v3("encuadre", T, "--mundo", "principal")
ok(rc == 2 or (rc != 0 and "--ver" in sal), "encuadre --mundo sin --ver: uso incorrecto (%s)" % sal[-200:])

# ---- 3 · guion --check --breve: solo las FALLA, una vez, con su comando; sin --breve, como siempre ---------------
T = trabajo("breve", lejos)
rc_l, largo = v3("guion", T, "--check")
rc, sal = v3("guion", T, "--check", "--breve")
lineas = sal.strip().splitlines()
ok(rc == 1 and rc_l == 1, "guion --check --breve conserva el código de salida (%s, %s)" % (rc, rc_l))
ok(sum(1 for l in lineas if l.startswith("FALLA M3D4")) == 1 and largo.count("FALLA M3D4") >= 2 and "[9:16, 4:5]" in sal,
   "--breve: la misma falla en los dos formatos sale una vez (largo: %d veces): %s" % (largo.count("FALLA M3D4"), sal[-500:]))
ok(any(l.strip().startswith("→ python3 scripts/video3d.py encuadre") and "--escena 2 --clave 0" in l for l in lineas), "--breve: la falla de la marca trae su `encuadre` listo: %s" % sal[-500:])
ok(re.search(r"^guion --check: \d+ FALLA \(.*M3D4.*\) · \d+ AVISO", lineas[-1]) is not None, "--breve: una línea de totales al final (%s)" % lineas[-1])
ok(not any(l.startswith(("E1 ", "E2 ", "AVISO")) for l in lineas) and any(l.startswith("E1 ") for l in largo.splitlines()), "--breve no lista las escenas ni los avisos; sin --breve sale todo como siempre")
rc, sal = v3("guion", T, "--check", "--breve", "--avisos")
ok(any(l.startswith("AVISO") for l in sal.splitlines()), "--breve --avisos lista los avisos")
T = trabajo("breve-ok")
rc, sal = v3("guion", T, "--check", "--breve")
ok(rc == 0 and len(sal.strip().splitlines()) == 1 and sal.startswith("guion --check: 0 FALLA"), "--breve de un guion que pasa: una sola línea (%s)" % sal[-300:])
T = trabajo("breve-c3d", lambda g: escena(g, 4).pop("final"))
rc, sal = v3("guion", T, "--check", "--breve")
ok(rc == 1 and "FALLA C3D8" in sal and "→" not in sal, "--breve: una falla del guion (C3D8) sale con su texto y sin comando inventado (%s)" % sal[-300:])
T = trabajo("breve-lectura", lambda g: escena(g, 3)["marcas"][0].update(dura=0.4))
rc, sal = v3("guion", T, "--check", "--breve")
ok(rc == 1 and re.search(r"→ python3 scripts/video3d.py aplicar .* --escena 3 --elemento marcas:0 --set dura=[\d.]+", sal), "--breve: una marca que no alcanza a leerse trae su `aplicar --set dura` (%s)" % sal[-400:])

# ---- 4 · probar --cambios: el veredicto en una copia; el TRABAJO no se toca ---------------------------------------
T = trabajo("probar", lejos)
v3("guion", T, "--check")
antes = huella(T)
copias_antes = set(glob.glob(os.path.join(tempfile.gettempdir(), "v3d-probar-*")))   # m778: las de otra corrida (un Workflow en marcha) no cuentan
arreglo = [{"escena": 2, "elemento": "camara:0", "set": clave or {"mira": "epicentro", "dist_km": 250}}]
rc, sal = v3("probar", T, "--cambios", json.dumps(arreglo))
ok(rc == 0 and "probar: PASA" in sal and "el TRABAJO no se tocó" in sal, "probar con el arreglo: PASA (%s)" % sal[-400:])
ok(huella(T) == antes, "probar no toca guion.json, maqueta.json, locucion.json ni tiempos.json")
ok(not (set(glob.glob(os.path.join(tempfile.gettempdir(), "v3d-probar-*"))) - copias_antes), "probar borra su copia")
rc, sal = v3("probar", T, "--cambios", json.dumps([{"escena": 2, "elemento": "camara:0", "set": {"azimut": 40}}]))
ok(rc == 1 and "probar: NO PASA" in sal and "0 nueva(s)" in sal and "FALLA M3D4" in sal, "probar con un cambio que no arregla: NO PASA y dice que la falla ya estaba (%s)" % sal[-500:])
T2 = trabajo("probar-ok")
v3("guion", T2, "--check")
antes2 = huella(T2)
rc, sal = v3("probar", T2, "--cambios", json.dumps({"escena": 2, "elemento": "camara:0", "set": {"mira": [-91.6, 14.5], "dist_km": 120}}))
ok(rc == 1 and re.search(r"\([1-9] nueva\(s\), 0 que ya", sal) and huella(T2) == antes2, "probar con un cambio que rompe: NO PASA, falla nueva, TRABAJO intacto (%s)" % sal[-400:])
for malo, que in (("no es json", "ilegible"), (json.dumps([{"escena": 2, "elemento": "camara:7", "set": {"azimut": 1}}]), "no tiene camara:7"),
                  (json.dumps([{"escena": 2, "voz": {"cambia": "frase que no está", "por": "otra"}}]), "no dice")):
    rc, sal = v3("probar", T2, "--cambios", malo)
    ok(rc == 2 and que in sal, "probar con un cambio mal dado (%s): exit 2 (%s · %s)" % (que, rc, sal[-200:]))
rc, sal = v3("probar", T2, "--cambios", json.dumps([{"escena": 2, "voz": {"cambia": "cerca de Los Amates", "por": "junto a Los Amates"}}]))
ok(rc == 0 and huella(T2) == antes2, "probar un cambio de voz (frase, narración y anclas) en la copia: PASA (%s)" % sal[-300:])

rc, sal = v3("probar", T2, "--cambios", json.dumps([{"bucle": True}]))
ok(rc in (0, 1) and "probar: " in sal and huella(T2) == antes2, "probar el bucle del cierre (C3D10) en la copia: da su veredicto sin tocar el TRABAJO (%s)" % sal[-300:])

# ---- 5 · aplicar --lote (m568): tres cambios que solo pasan juntos; uno solo no se aplica -------------------------
# dos claves de escenas DISTINTAS que solo pasan juntas: cada giro, solo, deja un vuelo demasiado rápido con su vecina (M3D3)
A = {"escena": 1, "elemento": "camara:1", "set": {"azimut": 100}}
B = {"escena": 2, "elemento": "camara:0", "set": {"azimut": 120}}
for uno in (A, B):
    rc, sal = v3("probar", T2, "--cambios", json.dumps([uno]))
    ok(rc == 1 and "FALLA M3D3" in sal, "cada cambio del lote, solo, no pasa (escena %s): %s" % (uno["escena"], sal[-300:]))
rc, sal = v3("aplicar", T2, "--lote", json.dumps([A]), "--por", "prueba")
ok(rc == 1 and huella(T2)["guion.json"] == antes2["guion.json"], "aplicar --lote que no pasa: no escribe nada (%s)" % sal[-300:])
rc_p, sal_p = v3("probar", T2, "--cambios", json.dumps([A, B]))
rc, sal = v3("aplicar", T2, "--lote", json.dumps([A, B]), "--por", "m568: solo pasan juntos")
g2 = leer(os.path.join(T2, "guion.json"))
ok(rc_p == 0 and rc == 0 and "lote aplicado · 2 cambio(s) en un solo ajuste" in sal and escena(g2, 1)["camara"][1]["azimut"] == 100 and escena(g2, 2)["camara"][0]["azimut"] == 120
   and [(x["escena"], x["elemento"]) for x in g2.get("ajustes") or []] == [(1, "camara:1"), (2, "camara:0")] and all(x["por"] == "m568: solo pasan juntos" for x in g2["ajustes"]),
   "aplicar --lote: dos cambios que solo pasan juntos, en un ajuste y con su rastro (%s · %s)" % (sal_p[-300:], sal[-300:]))
ok(v3("guion", T2, "--check")[0] == 0, "tras el lote, guion --check pasa")
rc, sal = v3("aplicar", T2, "--lote", json.dumps([{"escena": 3, "elemento": "marcas:0", "borrar": True}, {"escena": 3, "elemento": "camara:0", "set": {"elevacion": 50}}]))
g2 = leer(os.path.join(T2, "guion.json"))
ok(rc == 0 and not escena(g2, 3).get("marcas") and escena(g2, 3)["camara"][0]["elevacion"] == 50 and g2["ajustes"][-2].get("borrado") is True,
   "aplicar --lote: un borrar junto con un set de otro elemento (m568) (%s)" % sal[-300:])

# ---- 6 · cierres: --probar en una copia, --usar en el guion ------------------------------------------------------
def con_velo(g):
    escena(g, 4)["velo_dice"] = "debajo de los mismos pueblos"


T = trabajo("cierres", con_velo)
ok(v3("guion", T, "--check")[0] == 0, "el guion con `velo_dice` en el cierre pasa")
viejo = escena(leer(os.path.join(T, "guion.json")), 4)["texto"]
V3.escribir(os.path.join(T, "cierres.json"), {"candidatos": [
    {"id": "c1", "forma": "consecuencia", "texto": viejo, "final": "La falla sigue ahí, debajo de los mismos pueblos.", "por_que": "el del guion"},
    {"id": "c2", "forma": "pregunta", "texto": "La falla sigue ahí, y nadie puede moverla.", "final": "Nadie puede moverla.", "por_que": "con sus anclas",
     "anclas": {"debajo de los mismos pueblos": "nadie puede moverla"}},
    {"id": "c3", "forma": "consecuencia", "texto": "La falla sigue ahí, y nadie la mueve.", "final": "Nadie la mueve.", "por_que": "sin anclas: el velo queda sin frase"},
    {"id": "c4", "forma": "consecuencia", "texto": "La falla sigue ahí, debajo de los mismos pueblos. Y eso es todo por hoy.", "final": "Eso es todo.", "por_que": "anuncia el final"},
    {"id": "c5", "forma": "legado", "texto": "La falla sigue ahí, debajo de los mismos pueblos y sus casas.", "final": "Debajo de los mismos pueblos y sus casas.", "por_que": "con una marca nueva",
     "escena": {"marcas": [{"dice": "sus casas", "lugar": "chimaltenango", "texto": "Chimaltenango"}],
                "camara": [{"al": "fin", "mira": "chimaltenango", "dist_km": 330, "azimut": -15, "elevacion": 46}]}}]})
antes = huella(T)
rc, sal = v3("cierres", T)
ok(rc == 0 and sal.count("\n") == 6 and "c5 · legado" in sal, "cierres sin banderas: la lista (%s)" % sal[-300:])
rc, sal = v3("cierres", T, "--probar")
ret = json.loads(sal.split("RETORNO ", 1)[1]) if "RETORNO " in sal else {}
ok(rc == 1 and ret.get("elegibles") == ["c1", "c2"] + (["c5"] if "c5" in (ret.get("elegibles") or []) else []) and {x["id"] for x in ret.get("rechazadas") or []} >= {"c3", "c4"},
   "cierres --probar: pasan el del guion y el que trae sus anclas; se rechazan el que deja un ancla sin frase y el que anuncia el final (%s)" % sal[-900:])
ok("c3 ✗" in sal and "ya no dice «debajo de los mismos pueblos»" in sal and "anclas" in sal, "cierres --probar: al candidato sin anclas le dice qué ancla quedó sin frase y cómo darla")
ok("c4 ✗" in sal and "C3D8" in sal, "cierres --probar: el que anuncia el final cae por C3D8")
ok(huella(T) == antes, "cierres --probar no toca el TRABAJO")
rc, sal = v3("cierres", T, "--probar", "c2")
ok(rc == 0 and "1 de 1" in sal, "cierres --probar ID: solo ese (%s)" % sal[-200:])
rc, sal = v3("cierres", T, "--usar", "c4")
ok(rc == 1 and huella(T)["guion.json"] == antes["guion.json"], "cierres --usar de un cierre que el gate rechaza: guion.json como estaba (%s)" % sal[-300:])
rc, sal = v3("cierres", T, "--usar", "c2")
g = leer(os.path.join(T, "guion.json"))
ce = escena(g, 4)
ok(rc == 0 and ce["texto"] == "La falla sigue ahí, y nadie puede moverla." and ce["final"] == "Nadie puede moverla." and ce["velo_dice"] == "nadie puede moverla"
   and g.get("cierre_elegido") == {"id": "c2", "por": "usuario"} and g["ajustes"][-1]["elemento"] == "cierre" and viejo not in json.dumps(g.get("narracion"), ensure_ascii=False)
   and "nadie puede moverla" in json.dumps(g.get("narracion"), ensure_ascii=False),
   "cierres --usar: la voz, la frase final, la narración, las anclas y cierre_elegido (%s)" % sal[-400:])
rc, sal = v3("cierres", T, "--usar", "c9")
ok(rc != 0 and "no está en cierres.json" in sal, "cierres --usar con un id que no existe: error")

# ---- 7 · la copia ligera: sin renders ni cuadros; con las palabras y la voz --------------------------------------
T = trabajo("copia")
os.makedirs(os.path.join(T, "render3d"))
for n in ("render3d/video.mp4", "audio/voz_1.mp3", "audio/voz_1_r.mp3", "audio/escucha_1.wav", "audio/palabras_1.json"):
    open(os.path.join(T, n), "w").write("{}")
tmp, c = PR.copia(V3, T)
ok(os.path.basename(c) == os.path.basename(T) and os.path.exists(os.path.join(c, "base", "datos.json")) and os.path.exists(os.path.join(c, "audio", "voz_1.mp3"))
   and os.path.exists(os.path.join(c, "audio", "palabras_1.json")) and not os.path.exists(os.path.join(c, "render3d"))
   and os.path.exists(os.path.join(c, "audio", "voz_1_r.mp3")) and not os.path.exists(os.path.join(c, "audio", "escucha_1.wav")),
   "la copia ligera lleva los .json, base/ y la voz de cada escena, también la apretada (voz_N_r.mp3, m791: sin ella C3D9 mide con el estimado); nada de renders ni de la escucha")
# m719: una copia vieja que dejó una corrida cortada se borra sola; una reciente (otra corrida en marcha) no se toca
vieja, nueva = tempfile.mkdtemp(prefix="v3d-probar-"), tempfile.mkdtemp(prefix="v3d-probar-")
os.utime(vieja, (0, 0))
PR.limpiar_copias_viejas()
ok(not os.path.exists(vieja) and os.path.exists(nueva), "limpiar_copias_viejas: borra la de más de 6 h y deja la reciente")
shutil.rmtree(nueva, ignore_errors=True)
shutil.rmtree(tmp, ignore_errors=True)

# ---- 8 · las guías y las directivas nombran los comandos; nadie manda copiar el TRABAJO a mano --------------------
def texto(r):
    with open(os.path.join(RAIZ, r), encoding="utf-8") as fh:
        return fh.read()


D = "referencias/roles/video3d-director/"
VIEJO = ("/tmp/v3d-cierre", "guion <copia> --check", "aplicar <copia>", "copia el TRABAJO a una carpeta temporal")
ok(any(v in "… corre python3 scripts/video3d.py guion /tmp/v3d-cierre --check" for v in VIEJO), "negativo: el procedimiento de antes se reconoce")
for r in (D + "cierres.md", D + "correccion.md", D + "guion.md", D + "direccion.md", D + "express.md", "referencias/roles/video-critico/3d.md",
          ".claude/workflows/video3d.js", ".claude/workflows/express.js", "referencias/flujo-video3d.md"):
    ok(not any(v in texto(r) for v in VIEJO), "%s todavía manda copiar el TRABAJO a mano (va `probar --cambios` o `cierres --probar`)" % r)
for r, pide in ((D + "cierres.md", ("cierres <TRABAJO> --probar", "`anclas`")), (D + "correccion.md", ("probar <TRABAJO> --cambios", "encuadre <TRABAJO>", "cierres <TRABAJO> --usar", "--lote")),
                (D + "guion.md", ("guion <TRABAJO> --check --breve", "encuadre <TRABAJO>", "probar <TRABAJO> --cambios")), (D + "direccion.md", ("encuadre <TRABAJO> --mundo",)),
                (D + "express.md", ("cierres <TRABAJO> --probar", "--check --breve")), ("referencias/roles/video-critico/3d.md", ("probar <TRABAJO> --cambios", "encuadre <TRABAJO>")),
                (".claude/workflows/video3d.js", ("cierres ${trabajo} --probar", "probar ${trabajo} --cambios", "cierres ${trabajo} --usar")),
                (".claude/workflows/express.js", ("cierres ${trabajo} --probar",)), ("referencias/flujo-video3d.md", ("Calcular antes de probar", "encuadre <TRABAJO> --escena N"))):
    for p in pide:
        ok(p in texto(r), "%s no nombra «%s» (m586)" % (r, p))

shutil.rmtree(TMP, ignore_errors=True)
if F:
    print("FALLAN %d:" % len(F))
    for x in F:
        print("  - " + x)
    sys.exit(1)
print("video3d_probar: encuadre (propone, mide, mundo suelto), medidas = gates, guion --check --breve, probar --cambios, aplicar --lote y cierres OK")
