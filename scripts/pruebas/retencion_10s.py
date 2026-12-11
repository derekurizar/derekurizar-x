#!/usr/bin/env python3
"""Pruebas de m860 (/analyze-improve, 2026-12-11; sin red, sobre una raíz temporal): AN15 (retención a 10 s bajo el tercio
inferior del canal) y la columna a 10 s de `rendimiento` y del «Rendimiento real»; `rendimiento --por escena2`; P5 avisa
antes en los TRABAJOS nuevos (sobre 6 s estimados y desde 8 s con la voz real) sin bajar la falla; C3D24 (/video-3d) avisa
cuando antes del segundo 8 no pasa nada nuevo tras el evento del gancho, y nunca falla. Exit 0 ok · 1 falla."""
import argparse
import contextlib
import io
import os
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import metricas as MT  # noqa: E402
import video as VD  # noqa: E402
import video3d as V3  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="retencion_10s_")
MT.RAIZ = TMP
MT.METRICAS = os.path.join(TMP, "memoria", "metricas.json")


def ok(cond, que):
    if not cond:
        F.append(que)


def poner(ruta, datos):
    MT.escribir(os.path.join(TMP, ruta), datos)


def callado(fn, *args):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        r = fn(*args)
    return r, buf.getvalue()


# ---------- métricas: nueve historias con la misma retención a 3 s y distinta a 10 s ----------
def curva(h10):   # 1.0 → 0.6 a los 3 s → h10 a los 10 s → plana
    c = [1.0, 0.8, 0.7, 0.6]
    c += [round(0.6 - (0.6 - h10) * k / 7, 4) for k in range(1, 8)]
    return c + [h10] * 40


H10 = [0.20, 0.25, 0.30, 0.36, 0.38, 0.40, 0.44, 0.46, 0.50]
DUR2 = [12, 11, 9, 9, 7, 7, 5, 5, 5]   # lo que dura la escena 2 de cada una
NOMBRE = ["volcán", "lago", "puente", "mercado", "tren", "banco", "café", "selva", "puerto"]   # una palabra propia por pieza: la evidencia del vínculo
poner("memoria/historias.json", {"historias": [
    {"id": "2026-12-01-h%d" % k, "slug": "h%d" % k, "tema": "la historia del %s" % NOMBRE[k], "fecha": "2026-12-01", "ruta": "historias/2026-12-01-h%d" % k,
     "duracion_s": 50.0, "frases": {"familia": "misterio" if k < 5 else "personaje", "visual": "foto"}} for k in range(9)]})
for k in range(9):
    poner("historias/2026-12-01-h%d/guion.json" % k, {"promesa": {"en": 2}, "escenas": [
        {"n": 1, "tipo": "gancho", "dur": 4.3, "voz": "El gancho."}, {"n": 2, "tipo": "foto", "dur": DUR2[k] + 0.3, "voz": "La promesa."},
        {"n": 3, "tipo": "foto", "dur": 20, "voz": "El nudo."}, {"n": 4, "tipo": "cierre", "dur": 10, "voz": "El cierre."}]})
poner("capturas/tiktok.json", {"plataforma": "tiktok", "fecha": "2026-12-11", "publicaciones": [
    {"post_id": "t%d" % k, "titulo": "La historia del %s" % NOMBRE[k], "fecha_pub": "2026-12-02T09:00", "duracion_s": 50, "views": 1000 * (k + 1),
     "avg_s": 20, "curva": curva(H10[k])} for k in range(9)]})
rc, _ = callado(MT.cmd_importar, argparse.Namespace(capturas=[os.path.join(TMP, "capturas", "tiktok.json")], dry_run=False))
rc2, _ = callado(MT.cmd_vincular, argparse.Namespace(fijar=None, ajena=None, dry_run=False))
M = MT.cargar()
ok(rc == 0 and rc2 == 0 and all(x["vinculo"] == "auto" for x in M["publicaciones"]), "preparación: las 9 publicaciones no quedaron vinculadas")
Hs, base = MT.diagnosticar(M)
an15 = {h["pieza"]: h["evidencia"] for h in Hs if h["codigo"] == "AN15"}
ok(base["hold10"] == 0.38 and base["tercio10"] == 0.36, "diagnóstico: mediana y tercio inferior a 10 s: %s %s" % (base.get("hold10"), base.get("tercio10")))
ok(set(an15) == {"historia:2026-12-01-h0", "historia:2026-12-01-h1", "historia:2026-12-01-h2"},
   "AN15: avisa bajo min(35 %%, tercio inferior) y de nadie más: %s" % sorted(an15))
ok("retención a 10 s 20%" in an15.get("historia:2026-12-01-h0", "") and "pierde 40 pts" in an15.get("historia:2026-12-01-h0", ""),
   "AN15: la evidencia dice la retención y lo perdido entre los 3 y los 10 s: %s" % an15.get("historia:2026-12-01-h0"))
ok(not any(h["codigo"] == "AN1" for h in Hs), "AN15 no depende de AN1: todas retienen 60 %% a los 3 s")
M5 = {"publicaciones": M["publicaciones"][:5]}
ok(not any(h["codigo"] == "AN15" for h in MT.diagnosticar(M5)[0]), "AN15: con menos de %d piezas no hay tercio que valga" % MT.HOLD10_MIN_PIEZAS)
R = MT.rendimiento("familia", M)
ok(R["misterio"]["hold10"] == 0.30 and R["personaje"]["hold10"] == 0.45 and R["misterio"]["hold3"] == 0.6, "rendimiento: la mediana a 10 s por categoría: %s" % {k: v.get("hold10") for k, v in R.items()})
lin = MT.lineas_rendimiento(("familia",))
ok("retención a 3 s → a 10 s" in lin[0] and "60% → 45%" in lin[0] and any("retención a 10 s es la que mejor acompaña" in x for x in lin),
   "«Rendimiento real» sin la columna a 10 s o sin su nota: %s" % lin[0][:200])
R = MT.rendimiento("escena2", M)
ok({k: v["n"] for k, v in R.items()} == {"> 10 s": 2, "8–10 s": 2, "6–8 s": 2, "< 6 s": 3} and R["< 6 s"]["hold10"] == 0.46 and R["> 10 s"]["hold10"] == 0.225,
   "rendimiento --por escena2: %s" % {k: (v["n"], v["hold10"]) for k, v in R.items()})
rc, sal = callado(MT.cmd_rendimiento, argparse.Namespace(por="escena2", md=False))
ok(rc == 0 and sal.index("< 6 s") < sal.index("6–8 s") < sal.index("8–10 s") < sal.index("> 10 s") and "hold10" in sal, "rendimiento --por escena2: en orden y con hold10:\n%s" % sal)
rc, sal = callado(MT.cmd_rendimiento, argparse.Namespace(por="plataforma", md=False))
ok(rc == 0 and "hold10 38%" in sal, "rendimiento --por plataforma sin hold10:\n%s" % sal)
rc, sal = callado(MT.cmd_diagnostico, argparse.Namespace(desde=None, mejoras=None, json=False))
ok("hold 10 s 38% (tercio inferior: bajo 36%)" in sal, "diagnostico no imprime la base a 10 s: %s" % sal.splitlines()[0])

# ---------- P5: el aviso llega antes en los TRABAJOS nuevos; la falla no se mueve ----------
ok(VD.topes_escena2("2026-12-11") == ((6.0, 12.0), (8.0, 13.0)) and VD.topes_escena2("2026-12-10") == ((8.0, 12.0), (12.0, 13.0))
   and VD.topes_escena2(None) == ((8.0, 12.0), (12.0, 13.0)), "topes_escena2: %s · %s" % (VD.topes_escena2("2026-12-11"), VD.topes_escena2(None)))


def escena(n, tipo, fin_voz):
    return {"n": n, "tipo": tipo, "fin_voz": fin_voz}


E3 = lambda s2: [escena(1, "gancho", 5.0), escena(2, "foto", s2), escena(3, "cierre", 9.0)]   # noqa: E731
VD.NO_APLICA_REAL[:] = []
f, av = VD.revisar_voz_real(E3(9.2), fecha="2026-12-11")
ok(not f and len(av) == 1 and av[0].startswith("P5 la escena 2 dura 9.20 s de voz real (va ≤ 8 s; falla por encima de 13 s"), "P5 real, TRABAJO nuevo: 9.2 s avisa: %s %s" % (f, av))
ok(VD.revisar_voz_real(E3(9.2), fecha="2026-12-10") == ([], []) and VD.revisar_voz_real(E3(9.2)) == ([], []), "P5 real: un TRABAJO anterior (o sin fecha) no avisa a los 9.2 s")
ok(VD.revisar_voz_real(E3(7.9), fecha="2026-12-11") == ([], []), "P5 real, TRABAJO nuevo: 7.9 s no avisa")
f, av = VD.revisar_voz_real(E3(13.3), fecha="2026-12-11")
ok(len(f) == 1 and f[0].startswith("P5 la escena 2 dura 13.30 s de voz real (máximo 13 s"), "P5 real: la falla sigue por encima de 13 s: %s" % f)

# ---------- C3D24: el segundo golpe en /video-3d ----------
MUNDOS = {"valle": {"escala": "ciudad"}, "mapa": {"escala": "pais"}}


def guion3d(e2, mundo2="valle", temario=False):
    return {"mundos": MUNDOS, "escenas": [
        {"n": 1, "tipo": "gancho", "mundo": "valle", "secuencia": 1, "texto": "Una ladera de Guatemala guarda agua hirviendo.",
         "eventos": [{"t": 0, "dur": 2, "tipo": "abrir", "pieza": "campo"}]},
        dict({"n": 2, "tipo": "desarrollo", "mundo": mundo2, "secuencia": 1, "texto": "Sube sola por siete pozos, sin ninguna bomba, desde lo más hondo de la ladera, y arriba la reciben los tubos de acero hasta la plataforma.",
              "eventos": e2}, **({"temario_serie": True} if temario else {})),
        {"n": 3, "tipo": "cierre", "mundo": "valle", "secuencia": 2, "texto": "Y vuelve a la tierra."}]}


def avisos(g, st=None):
    loc, _ = V3.locucion_de(g)
    return V3.revisar_segundo_golpe(g, loc, st or {"fecha": "2026-12-11"})


ok(avisos(guion3d([{"dice": "Sube sola", "dur": 3, "tipo": "subir", "pieza": "campo"}])) == [], "C3D24: un evento propio en las primeras palabras de la escena 2 no avisa")
a = avisos(guion3d([]))
ok(len(a) == 1 and a[0].startswith("C3D24 antes del segundo 8 no pasa nada nuevo") and "ningún evento nuevo" in a[0], "C3D24: sin evento en la escena 2: %s" % a)
a = avisos(guion3d([{"dice": "Sube sola", "dur": 2, "tipo": "abrir", "pieza": "campo"}]))
ok(len(a) == 1 and "ningún evento nuevo" in a[0], "C3D24: repetir el evento del gancho (mismo tipo y pieza) no cuenta: %s" % a)
a = avisos(guion3d([{"dice": "hasta la plataforma", "dur": 2, "tipo": "subir", "pieza": "campo"}]))
ok(len(a) == 1 and "llega a los ≈" in a[0], "C3D24: un evento que llega pasado el segundo 8 avisa con su segundo: %s" % a)
ok(avisos(guion3d([], mundo2="mapa")) == [], "C3D24: entrar a otro mundo ya es lo que pasa")
ok(avisos(guion3d([], temario=True)) == [], "C3D24: el temario de una serie no cuenta (S3D8)")
g = guion3d([])
MIRA = {"mundo": "valle", "mira": "centro", "dist_m": 400, "azimut": 0, "elevacion": 20}
fallas, av, _ = None, None, None
try:
    V3.revisar_segundo_golpe(g, V3.locucion_de(g)[0], {"fecha": "2026-12-11", "modo": "express"})
    V3.revisar_segundo_golpe({"escenas": g["escenas"][:2], "mundos": MUNDOS}, [], {})
except Exception as ex:   # nunca rompe el gate
    F.append("C3D24: revisar_segundo_golpe lanzó %r" % ex)
ok(isinstance(avisos(g), list) and all(isinstance(x, str) for x in avisos(g)), "C3D24 devuelve solo avisos (nunca fallas)")

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("[retención a 10 s (m860): AN15, escena2, P5 y C3D24] %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
