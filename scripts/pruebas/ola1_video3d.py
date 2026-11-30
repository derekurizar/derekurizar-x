#!/usr/bin/env python3
"""Pruebas de /video-3d a la par de los demás flujos (ola 1, punto 11; sin render ni créditos): los 22 negativos del
motor (maqueta3d.negativos: cada gate M3D muerde), el caption obligatorio (V5), la estimación con video.segundos_voz, el
.srt de video.texto_srt, `escuchar` reenviado a video.py, el 4:5 y la portada exigidos al entregar, la rotación de la
familia del gancho y «Rendimiento real» en el digesto; y las mejoras del 2026-11-17 (datos --sumar con el formato del
historia-verificador, preparar sin paleta, C3D3 con lugares de pieza, C3D5 del contador, portada_t, el velo del cierre,
hechos_voz, la atribución hablada y aplicar con ELEMENTO@CLAVE y sin voz real). Exit 0 ok · 1 falla."""
import argparse
import contextlib
import copy
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import video as VD  # noqa: E402
import video3d as V3  # noqa: E402

F = []
FIX = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
TMP = tempfile.mkdtemp(prefix="ola1_video3d_")


def ok(cond, que):
    if not cond:
        F.append(que)


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def callado(fn, *args):
    """(resultado, lo que imprimió): las pruebas no ensucian la salida de make test."""
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        r = fn(*args)
    return r, buf.getvalue()


def trabajo(nombre, guion=None, **st):
    """Un TRABAJO como el que arma `make video3d-fixture` (guion, estado y cifras del fixture), en una carpeta temporal."""
    t = os.path.join(TMP, nombre)
    os.makedirs(os.path.join(t, "base"))
    os.makedirs(os.path.join(t, "audio"))
    V3.escribir(os.path.join(t, "guion.json"), guion if guion is not None else leer(os.path.join(FIX, "guion.json")))
    V3.escribir(os.path.join(t, "video3d.json"), dict(leer(os.path.join(FIX, "video3d.json")), **st))
    shutil.copyfile(os.path.join(FIX, "datos.json"), os.path.join(t, "base", "datos.json"))
    return t


G = leer(os.path.join(FIX, "guion.json"))
ST = leer(os.path.join(FIX, "video3d.json"))

# ---------- 1. los negativos del motor: cada cambio al fixture hace saltar SU gate M3D (sin render, ≈ 1 s) ----------
mal, salida = callado(M3.negativos)
ok(mal == 0, "M3D: %d negativo(s) o positivo(s) del motor no dieron lo esperado:\n%s" % (mal, salida))
ok("%d de %d muerden" % (len(M3.NEGATIVOS), len(M3.NEGATIVOS)) in salida and len(M3.NEGATIVOS) >= 22,
   "M3D: no corrieron los %d negativos del motor: %s" % (len(M3.NEGATIVOS), salida.strip()[:200]))

# ---------- 2. el caption es obligatorio y pasa V5 ----------
T0 = trabajo("base")
fallas, avisos, loc = V3.revisar_guion(G, ST, T0)
ok(not fallas and isinstance(loc, dict), "el guion del fixture debe pasar C3D + V2–V5: %s" % fallas)
sin = {k: v for k, v in G.items() if k != "caption"}
f = V3.revisar_guion(sin, ST, T0)[0]
ok(sorted(x for x in f if x.startswith("V5 falta caption.")) == sorted("V5 falta caption.%s" % k for k, _ in VD.PLATAFORMAS),
   "V5: sin caption deben faltar los %d de las plataformas: %s" % (len(VD.PLATAFORMAS), f))


# m403, m413: un video 3D largo sin ningún sfx avisa (C3D9); con uno, no (el tope bajado para el fixture de 45 s)
def _sin_sfx(x):
    if isinstance(x, dict):
        return {k: _sin_sfx(v) for k, v in x.items() if k != "sfx"}
    return [_sin_sfx(v) for v in x] if isinstance(x, list) else x


_tope, V3.SFX_AVISO_S = V3.SFX_AVISO_S, 1.0
_av_sin = V3.revisar_guion(_sin_sfx(G), ST, T0)[1]
_av_con = V3.revisar_guion(G, ST, T0)[1]
V3.SFX_AVISO_S = _tope
ok(any(a.startswith("C3D9") and "efecto de sonido" in a for a in _av_sin) and not any("efecto de sonido" in a for a in _av_con),
   "m403: sin ningún sfx debía avisar C3D9 y con sfx no: %s" % _av_sin)


def con_caption(**cambios):
    return V3.revisar_caption(dict(G, caption=dict(G["caption"], **cambios)))


ok(V3.revisar_caption(G) == [], "V5: rechaza el caption del fixture: %s" % V3.revisar_caption(G))
ok(any("caption.instagram" in x for x in con_caption(instagram="  ")), "V5: acepta un caption vacío")
ok(any("#Shorts" in x for x in con_caption(shorts="Terremoto de 1976 en Guatemala\nMagnitud 7.5")), "V5: acepta un Short sin #Shorts")
ok(any("título de YouTube" in x for x in con_caption(shorts="T" * (VD.SHORTS_TITULO + 1) + "\n#Shorts")), "V5: acepta un título de Short largo")
ok(any("cifra en palabras" in x for x in con_caption(tiktok="El terremoto costó mil seiscientos millones de quetzales en Guatemala")),
   "V5: acepta una cifra en palabras en el caption")
ok(any("anuncia el video" in x for x in con_caption(facebook="Al final verás por qué la falla sigue ahí.")), "V5: acepta un caption que anuncia el video")
ok(any("en suma" in x for x in con_caption(tiktok="En suma, la falla sigue ahí. #Guatemala")), "V5: acepta «en suma» en el caption")
# por la línea de comandos: guion --check sale 1 sin caption y nombra V5
T1 = trabajo("sin_caption", sin)
r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "guion", T1, "--check"], capture_output=True, text=True)
ok(r.returncode == 1 and "FALLA V5 falta caption.tiktok" in r.stdout and not os.path.exists(os.path.join(T1, "locucion.json")),
   "guion --check sin caption debe salir 1 con V5 y sin escribir locucion.json (salió %d): %s" % (r.returncode, r.stdout[-300:]))
# los candidatos a gancho son una sola escena: a ellos no se les pide caption
T2 = trabajo("ganchos")
e1 = G["escenas"][0]
V3.escribir(os.path.join(T2, "ganchos.json"), dict({k: G[k] for k in ("estilo", "idea_visual", "protagonista", "mundo", "pie")},
            candidatos=[{"id": "g%d" % k, "familia": fam, "escena": copy.deepcopy(e1)} for k, fam in enumerate(("ruptura", "caida", "revelacion", "escala"), 1)]))
ns = argparse.Namespace(trabajo=T2, check=True, cuadros=False, clips=False, usar=None, por="usuario", formato="9:16")
rc, salida = callado(V3.cmd_ganchos, ns)
ok(rc == 0 and "V5" not in salida, "ganchos --check no debe pedir caption a un candidato: %s" % salida[-300:])

# ---------- 3. la estimación: video.segundos_voz, sin cambiar lo que ya estaba en palabras ----------
for x in loc["escenas"]:
    ok(x["estimado_s"] == round(VD.segundos_voz(x["voz"], pausas=True) + x["cola"], 2), "estimación: E%d no usa video.segundos_voz" % x["n"])
    ok(x["estimado_s"] == round(len(x["voz"]) / VD.CPS + getattr(VD, "pausas_de_puntuacion", lambda _: 0)(VD.sin_pausas(x["voz"])) + x["cola"], 2), "estimación: E%d cambió con la voz ya en palabras" % x["n"])
ok(abs(loc["estimado_s"] - ST["duracion_s"]) <= ST["duracion_s"] * V3.TOL, "estimación: el fixture ya no cae en su objetivo (%s s)" % loc["estimado_s"])
ok(VD.segundos_voz("Fue de magnitud 7.5 en 1976.") > len("Fue de magnitud 7.5 en 1976.") / VD.CPS + 1.0,
   "estimación: video.segundos_voz no pasa las cifras a palabras")

# ---------- 4. el .srt es el de los demás flujos (video.texto_srt): por oración, ≤ 2 líneas de 42, sin solapes ----------
maqueta, tiempos, _ = V3.construir(T0, G, loc, real=False)
escenas, offs = V3.escenas_srt(maqueta, tiempos)
ok([e["n"] for e in escenas] == [e["n"] for e in tiempos["escenas"]] and offs == [e["off"] for e in tiempos["escenas"]],
   "srt: las escenas y sus desfases no son los de tiempos.json")
ok(sum(len(e["palabras"]) for e in escenas) == len(maqueta["capa"]["palabras"]) and all(e["palabras"] for e in escenas),
   "srt: se perdieron palabras al repartirlas por escena")
ok(all(-1e-6 <= w["start"] <= e_t["dur"] for e, e_t in zip(escenas, tiempos["escenas"]) for w in e["palabras"]),
   "srt: una palabra quedó fuera de su escena")
ok(escenas[1]["palabras"][0]["text"].lower().startswith("el") and escenas[-1]["palabras"][-1]["text"].endswith("pueblos."),
   "srt: las palabras no cayeron en su escena: %s" % [e["palabras"][0]["text"] for e in escenas])
# el corte va a 4 decimales y las palabras a 3: la primera palabra de una escena puede quedar medio milisegundo «antes»
e_b, _ = V3.escenas_srt({"capa": {"palabras": [{"text": "Uno.", "start": 0.0, "end": 0.4}, {"text": "Dos.", "start": 5.333, "end": 5.7}]}},
                        {"escenas": [{"n": 1, "off": 0.0, "dur": 5.3333}, {"n": 2, "off": 5.3333, "dur": 2.0}]})
ok([[w["text"] for w in e["palabras"]] for e in e_b] == [["Uno."], ["Dos."]] and e_b[1]["palabras"][0]["start"] == 0.0,
   "srt: la primera palabra de una escena cayó en la anterior por el redondeo: %s" % e_b)
B = VD.bloques_srt(escenas, offs)
ok(B and VD.revisar_srt(B) == [], "srt: solapes o líneas largas: %s" % VD.revisar_srt(B))
ok(all(len(l) <= VD.SRT_ANCHO for b in B for l in b["texto"].split("\n")) and all(b["texto"].count("\n") < VD.SRT_LINEAS for b in B),
   "srt: una línea pasa de %d caracteres o un subtítulo de %d líneas" % (VD.SRT_ANCHO, VD.SRT_LINEAS))
txt, _ = callado(VD.texto_srt, escenas, offs)
ok(txt.startswith("1\n00:00:00,") and " --> " in txt and "A las 3 de la madrugada" in txt.replace("\n", " "), "srt: el texto no tiene la forma de un .srt")
ok(not hasattr(V3, "bloques_srt") and not hasattr(V3, "ts"), "srt: video3d.py conserva su .srt propio")
ok(V3.efectos_de(T0, maqueta) == [(e["t"], e["sfx"]) for e in maqueta["eventos"] if e.get("sfx")] and len(V3.efectos_de(T0, maqueta)) == 2,
   "mezcla: los efectos no salen de los eventos de la maqueta")

# ---------- 5. escuchar (V11) se reenvía a video.py ----------
ok("escuchar" in V3.REENVIO, "escuchar no está en REENVIO")
V3.escribir(os.path.join(T0, "locucion.json"), loc)
r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "escuchar", T0, "--modelo", os.path.join(TMP, "no-existe.bin")],
                   capture_output=True, text=True)
ok(r.returncode == 0 and "AVISO V11" in r.stdout, "escuchar no llegó a video.py (salió %d): %s %s" % (r.returncode, r.stdout[-200:], r.stderr[-200:]))

# ---------- 6. entregar: sin el 4:5, sin portada o sin caption es una falla ----------
T3 = trabajo("entrega")
sal = os.path.join(T3, "salida")
os.makedirs(sal)
V3.escribir(os.path.join(T3, "tiempos.json"), dict(tiempos, real=True))
V3.escribir(os.path.join(T3, "maqueta.json"), maqueta)
VD.ff("-f", "lavfi", "-i", "color=c=black:s=108x192:r=10:d=1", "-an", "-pix_fmt", "yuv420p", os.path.join(sal, "video.mp4"))
open(os.path.join(sal, "subtitulos.srt"), "w", encoding="utf-8").write(txt)
open(os.path.join(sal, "portada.png"), "wb").write(b"\x89PNG\r\n\x1a\n")
DEST = os.path.join(TMP, "entregado", "2026-11-14-fixture")


def entregar(**kw):
    return callado(V3.cmd_entregar, argparse.Namespace(trabajo=T3, salida=DEST, sin_4x5=kw.get("sin_4x5", False)))


rc, salida = entregar()
ok(rc == 1 and "video_4x5.mp4" in salida and not os.path.exists(DEST), "entregar sin el 4:5 debe fallar sin escribir nada: %s" % salida[-300:])
os.remove(os.path.join(sal, "portada.png"))
rc, salida = entregar(sin_4x5=True)
ok(rc == 1 and "portada.png" in salida, "entregar sin portada debe fallar: %s" % salida[-300:])
open(os.path.join(sal, "portada.png"), "wb").write(b"\x89PNG\r\n\x1a\n")
V3.escribir(os.path.join(T3, "guion.json"), sin)
rc, salida = entregar(sin_4x5=True)
ok(rc == 1 and "V5 falta caption" in salida, "entregar sin caption debe fallar: %s" % salida[-300:])
V3.escribir(os.path.join(T3, "guion.json"), G)
rc, salida = entregar(sin_4x5=True)
ok(rc == 0 and all(os.path.exists(os.path.join(DEST, x)) for x in ("video.mp4", "portada.png", "caption.md", "subtitulos.srt", "tiempos.json",
                                                                 "maqueta.json", "guion.json", "fuentes.md")),
   "entregar --sin-4x5 con todo lo demás debe entregar (salió %s): %s · %s" % (rc, salida[-300:], os.listdir(DEST) if os.path.isdir(DEST) else "—"))
if os.path.isdir(DEST):
    cap = open(os.path.join(DEST, "caption.md"), encoding="utf-8").read()
    ok(all("## " + nombre in cap for _, nombre in VD.PLATAFORMAS) and "#Shorts" in cap, "caption.md sin una sección por plataforma")
    ok(leer(os.path.join(DEST, "tiempos.json"))["real"] is True, "la entrega no lleva los tiempos reales (metricas.py alinear los lee)")
shutil.copyfile(os.path.join(sal, "video.mp4"), os.path.join(sal, "video_4x5.mp4"))
rc, salida = entregar()
ok(rc == 0 and os.path.exists(os.path.join(DEST, "video_4x5.mp4")), "entregar con 9:16 y 4:5 debe pasar: %s" % salida[-300:])

# ---------- 7. rotación: la familia del gancho de los últimos 2 videos 3D ----------
reg_real = V3.REGISTRO
V3.REGISTRO = os.path.join(TMP, "videos3d.json")
V3.escribir(V3.REGISTRO, {"videos3d": [{"slug": "a", "fecha": "2026-11-01", "gancho": {"familia": "caida", "texto": "Uno."}},
                                       {"slug": "b", "fecha": "2026-11-02", "gancho": {"familia": "escala", "texto": "Dos."}},
                                       {"slug": "c", "fecha": "2026-11-03", "gancho": {"familia": "ruptura", "texto": "Tres."}}]})
real = dict(ST, fixture=False, slug="nuevo")
ok(V3.familias_recientes(real) == ["escala", "ruptura"], "rotación: las bloqueadas son las de los últimos %d: %s" % (V3.ROTACION_GANCHOS, V3.familias_recientes(real)))
ok(V3.familias_recientes(dict(real, slug="c")) == ["caida", "escala"], "rotación: el propio video no cuenta")
ok(V3.familias_recientes(ST) == [], "rotación: una maqueta de prueba no rota")
_, av, _ = V3.revisar_guion(G, real, T0)   # el fixture eligió «ruptura»
ok(any(x.startswith("G3D2") for x in av), "rotación: guion --check no avisa de la familia repetida: %s" % av)
_, av, _ = V3.revisar_guion(dict(G, gancho=dict(G["gancho"], familia="revelacion")), real, T0)
ok(not any(x.startswith("G3D2") for x in av), "rotación: avisa de una familia que no está bloqueada")
T4 = trabajo("rotacion", fixture=False, slug="nuevo")
shutil.copyfile(os.path.join(T2, "ganchos.json"), os.path.join(T4, "ganchos.json"))
rc, salida = callado(V3.cmd_ganchos, argparse.Namespace(trabajo=T4, check=True, cuadros=False, clips=False, usar=None, por="usuario", formato="9:16"))
ok(rc == 0 and "AVISO G3D2 g1" in salida and "AVISO G3D2 g4" in salida and "G3D2 g2" not in salida,
   "rotación: ganchos --check debe avisar de g1 (ruptura) y g4 (escala): %s" % salida[-400:])
rc, salida = callado(V3.cmd_ganchos, argparse.Namespace(trabajo=T4, check=False, cuadros=False, clips=False, usar="g1", por="usuario", formato="9:16"))
ok(rc == 0 and "AVISO G3D2" in salida and leer(os.path.join(T4, "guion.json"))["gancho"]["familia"] == "ruptura",
   "rotación: ganchos --usar debe avisar si el elegido repite la familia: %s" % salida[-300:])

# ---------- 8. el digesto: rotación y «Rendimiento real» ----------
rc, salida = callado(V3.cmd_digesto, argparse.Namespace(trabajo=T4))
ok(rc == 0 and "## Rendimiento real" in salida and "## Rotación del gancho" in salida, "digesto: faltan «Rendimiento real» o la rotación")
ok("`escala`, `ruptura`" in salida and salida.count("(NO REPETIR)") == 2, "digesto: no marca las familias bloqueadas: %s" % salida[-900:-500])
ok("`caption` (obligatorio, V5)" in salida, "digesto: no dice que el caption es obligatorio")
ok("- Por " in salida or "métricas" in salida, "digesto: «Rendimiento real» salió vacío")
V3.REGISTRO = reg_real

# ---------- 9. mejoras del 2026-11-17 (sin render) ----------
# m325…m367 · datos --sumar lee el verificacion_<eje>.json del historia-verificador (estado + fuentes[])
T5 = trabajo("datos")
ver = {"eje": "x", "hechos": [], "cifras": [
    {"id": "x-c01", "texto": "68 peces", "valor": 68, "unidad": "peces", "estado": "una_fuente",
     "fuentes": [{"medio": "Blog (NO CUENTA)", "url": "https://blog.example/a", "cita": "68 peces"},
                 {"medio": "USAC", "url": "https://usac.example/b", "archivo": "x.txt", "cita": "68 de 70 peces"}]},
    {"id": "x-c02", "concepto": "peces revisados", "valor": 70, "unidad": "peces", "estado": "confirmado",
     "fuentes": [{"medio": "USAC", "url": "https://usac.example/b", "cita": "68 de 70 peces"}, {"medio": "MARN", "url": "https://marn.example/c", "cita": "70 peces"}]},
    {"id": "x-c03", "valor": 44000, "estado": "en_disputa", "fuentes": [{"url": "https://agn.example/d", "cita": "44 mil"}]},
    {"id": "x-c04", "valor": 5, "estado": "una_fuente", "fuentes": [{"medio": "IPS (NO CUENTA)", "url": "https://ips.example/e", "cita": "5"}]}]}
V3.escribir(os.path.join(T5, "verificacion_x.json"), ver)
rc, salida = callado(V3.cmd_datos, argparse.Namespace(trabajo=T5, sumar=os.path.join(T5, "verificacion_x.json")))
por = {c["id"]: c for c in leer(os.path.join(T5, "base", "datos.json"))["cifras"]}
c1, c2 = por.get("x-c01") or {}, por.get("x-c02") or {}
ok(rc == 0 and c1.get("veredicto") == "verificada" and c1.get("una_fuente") is True and c1.get("url") == "https://usac.example/b"
   and c1.get("valor_final") == 68 and c1.get("concepto") == "68 peces",
   "datos --sumar: una_fuente → verificada con una_fuente, la primera fuente que cuenta y texto → concepto: %s" % c1)
ok(c2.get("veredicto") == "verificada" and not c2.get("una_fuente"), "datos --sumar: confirmado → verificada sin una_fuente: %s" % c2)
ok("x-c03" not in por and "x-c04" not in por and "x-c03 no entra" in salida and "x-c04 no entra" in salida,
   "datos --sumar: en_disputa y lo que solo tiene fuentes «NO CUENTA» quedan fuera con aviso: %s" % salida)

# m246 · preparar sin paleta falla ANTES de crear nada
T6 = os.path.join(TMP, "sin-paleta")
rc, salida = callado(V3.cmd_preparar, argparse.Namespace(slug="sin-paleta", tema="x", desde=None, paleta=None, musica_tema=None, duracion=45, trabajo=T6))
ok(rc == 1 and "falta la paleta" in salida and not os.path.exists(T6), "preparar sin paleta debe fallar sin crear el TRABAJO: %s" % salida)


def falla_con(cambio, texto, en="fallas"):
    g = copy.deepcopy(G)
    cambio(g)
    fa, av, _ = V3.revisar_guion(g, ST, T0)
    return any(texto in x for x in (fa if en == "fallas" else av)), fa, av


# m341 · C3D3 acepta un lugar que publica una pieza del mundo (<pieza>.<lugar>); una pieza ajena, no
r, fa, _ = falla_con(lambda g: g["escenas"][2]["marcas"][0].update(lugar="ruptura.norte"), "C3D3 escena 3: marca")
ok(not r, "C3D3 debe aceptar «ruptura.norte» (un lugar que publica una pieza del mundo): %s" % fa)
r, fa, _ = falla_con(lambda g: g["escenas"][2]["marcas"][0].update(lugar="nadie.norte"), "C3D3 escena 3: marca")
ok(r, "C3D3 debe rechazar «nadie.norte» (no es una pieza del mundo)")
# m355 · C3D5: cada año del contador de un correranios con su cifra verificada
r, fa, _ = falla_con(lambda g: g["escenas"][1]["eventos"].append({"tipo": "correranios", "pieza": "ruptura", "de": 2001, "a": 2003, "dur": 1.0,
                                                                   "cifra_por_anio": "anio-"}), "C3D5 escena 2: el contador")
ok(r and any("anio-2001" in x for x in fa), "C3D5 debe pedir anio-2001…2003 al contador de correranios: %s" % fa)
# m336 · portada_t: fuera del gancho falla; "evento" pasa
r, fa, _ = falla_con(lambda g: g.update(portada_t=99), "C3D6 `portada_t`")
ok(r, "C3D6 debe rechazar un portada_t fuera del gancho")
r, fa, _ = falla_con(lambda g: g.update(portada_t="evento"), "C3D6 `portada_t`")
ok(not r, "C3D6 debe aceptar portada_t: \"evento\": %s" % fa)
mq = {"duracion_s": 20.0, "eventos": [{"t": 0.0, "dur": 3.4}, {"t": 5.0, "dur": 2.0}]}
V3.escribir(os.path.join(T0, "guion.json"), dict(G, portada_t="evento"))
ok(V3.portada_t(T0, mq) == 3.4, "portada_t «evento» = el final del primer evento del gancho: %s" % V3.portada_t(T0, mq))
V3.escribir(os.path.join(T0, "guion.json"), G)
ok(V3.portada_t(T0, mq) == 0.0, "sin portada_t, la portada es el cuadro cero")
# m371 · el velo del cierre: velo_dice que la voz no dice falla; uno que sí, entra en su frase (≥ 3 s antes del final)
r, fa, _ = falla_con(lambda g: g["escenas"][3].update(velo_dice="no se dice"), "C3D2 el cierre: `velo_dice`")
ok(r, "C3D2 debe rechazar un velo_dice que la voz del cierre no dice")
g = copy.deepcopy(G)
g["escenas"][3]["velo_dice"] = "debajo"
fa, _, loc = V3.revisar_guion(g, ST, T0)
mq, _, _ = V3.construir(T0, g, loc, real=False)
mq0, _, _ = V3.construir(T0, G, loc, real=False)
ok(not fa and mq["capa"]["cierre"]["t"] > mq0["capa"]["cierre"]["t"] and mq["capa"]["cierre"]["t"] <= mq["duracion_s"] - V3.VELO_ANTES_S + 0.05,
   "velo_dice: el velo entra más tarde y ≥ 3 s antes del final (%s → %s de %s)" % (mq0["capa"]["cierre"]["t"], mq["capa"]["cierre"]["t"], mq["duracion_s"]))
# m248 · hechos_voz: un id que no está verificado falla
r, fa, _ = falla_con(lambda g: g.update(hechos_voz=["nada-h01"]), "V2 `hechos_voz`")
ok(r, "hechos_voz con un id sin verificar debe fallar")
# m339 · atribución hablada repetida: aviso
r, _, av = falla_con(lambda g: [g["escenas"][i].update(texto=g["escenas"][i]["texto"] + " Según el USGS.") for i in (1, 2)],
                     "C3D4 la voz repite «según el usgs»", en="avisos")
ok(r, "C3D4 debe avisar de «según el USGS» repetido: %s" % av)

# m348 / m326 · aplicar: ELEMENTO@CLAVE toca dos elementos en un ajuste; sin voz real (tiempos estimado) solo corre guion --check
T7 = trabajo("aplicar")
r7 = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "guion", T7, "--check"], cwd=RAIZ, capture_output=True, text=True)
rc, salida = r7.returncode, r7.stdout + r7.stderr
ok(rc == 0 and leer(os.path.join(T7, "tiempos.json"))["real"] is False, "guion --check del fixture debe pasar y dejar tiempos estimados: %s" % salida[-300:])
rc, salida = callado(V3.cmd_aplicar, argparse.Namespace(trabajo=T7, escena=1, elemento="camara:0", set=["dist_km=1060", "camara:1@dist_km=610"],
                                                        quitar=None, por="prueba", sugerir=False))
gA = leer(os.path.join(T7, "guion.json"))
ok(rc == 0 and gA["escenas"][0]["camara"][0]["dist_km"] == 1060 and gA["escenas"][0]["camara"][1]["dist_km"] == 610
   and len(gA.get("ajustes") or []) == 2 and "guion ok" in salida and "tiempos" not in salida.split("·")[-1],
   "aplicar con ELEMENTO@CLAVE y sin voz real (solo guion --check): %s" % salida[-400:])
# m415: la portada (cuadro 0) se fija con aplicar, con rastro, y un valor fuera del gancho se deshace
rc, salida = callado(V3.cmd_aplicar, argparse.Namespace(trabajo=T7, escena=None, elemento="portada_t", set=["valor=0.5"], quitar=None, por="C3D6", sugerir=False))
gP = leer(os.path.join(T7, "guion.json"))
ok(rc == 0 and gP.get("portada_t") == 0.5 and gP["ajustes"][-1]["elemento"] == "portada_t" and gP["ajustes"][-1]["cambios"] == {"portada_t": 0.5},
   "m415: aplicar --elemento portada_t --set valor=0.5 debía fijarla con rastro: %s" % salida[-300:])
rc, salida = callado(V3.cmd_aplicar, argparse.Namespace(trabajo=T7, escena=None, elemento="portada_t", set=["valor=999"], quitar=None, por="", sugerir=False))
ok(rc == 1 and leer(os.path.join(T7, "guion.json")).get("portada_t") == 0.5, "m415: una portada_t fuera del gancho debía deshacerse: %s" % salida[-300:])

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("[ola 1 · /video-3d] %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
