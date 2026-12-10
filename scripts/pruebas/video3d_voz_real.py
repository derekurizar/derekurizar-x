#!/usr/bin/env python3
"""LA VOZ REAL NO SORPRENDE (ola 4 del 2026-12-10; m641 m661 m683 m746 m750 m765 m768 m806 m815, m824). Sin render ni créditos.

Sobre el guion ENTREGADO de los homicidios por departamento (sesiones/_fixture_relieve), en un temporal:

  recorte   sin las `dura` puestas a mano, un TRABAJO anterior a VOZ_DESDE falla M3D5 «a la vez en pantalla» (lo que pasaba con
            la voz real); el mismo guion en un TRABAJO nuevo ya no: cada cifra sale cuando entra la siguiente
  ritmo     en un TRABAJO nuevo el tiempo estimado va a RITMO_3D (la voz real dura 0.965 del estimado); en uno viejo, igual
  VOZ±      `guion --check` en un TRABAJO nuevo repite los gates de lo que se ve con la voz 15 % más rápida y más lenta: lo
            que solo falla así sale como AVISO VOZ±, y con --margen como FALLA (exit 1); en un TRABAJO viejo no corre
  m806      dos cifras en una oración: lo cubren el recorte, M3D5 («dura … y se lee en …») y VOZ±
  sueltos   m638 la narración y las escenas dicen lo mismo; m775 C3D10 mira el mundo en que TERMINA el cierre; m781 un
            acercamiento entre mundos de la misma escala; m792 arbolado grande con la cámara cerca; m811 «ninguna mujer»
  m765      el estimado a más del 15 % sobre el objetivo (y dentro del 20 %): aviso
  m814      una cifra cuyo valor no cabe a lo ancho falla (maquetas desde el 2026-12-10; antes, aviso)
  viejo     un TRABAJO anterior a VOZ_DESDE da la misma maqueta de siempre (ni recorte ni ritmo)
Uso: python3 scripts/pruebas/video3d_voz_real.py · exit 0 ok · 1 falla
"""
import copy
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video3d as V3  # noqa: E402

F = []
FIX = os.path.join(RAIZ, "sesiones", "_fixture_relieve")
TMP = tempfile.mkdtemp(prefix="v3d_voz_real_")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def leer(p):
    return json.load(open(p, encoding="utf-8"))


def trabajo(nombre, fecha, guion=None, **st_extra):
    t = os.path.join(TMP, nombre)
    os.makedirs(os.path.join(t, "base"))
    os.makedirs(os.path.join(t, "audio"))
    for f in os.listdir(FIX):
        if f.startswith("verificacion_") or f == "forma.json":
            shutil.copyfile(os.path.join(FIX, f), os.path.join(t, f))
    shutil.copyfile(os.path.join(FIX, "datos.json"), os.path.join(t, "base", "datos.json"))
    json.dump(dict(leer(os.path.join(FIX, "video3d.json")), fecha=fecha, **st_extra), open(os.path.join(t, "video3d.json"), "w", encoding="utf-8"), ensure_ascii=False)
    json.dump(guion or leer(os.path.join(FIX, "guion.json")), open(os.path.join(t, "guion.json"), "w", encoding="utf-8"), ensure_ascii=False)
    return t


def check(t, *extra):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "guion", t, "--check"] + list(extra), cwd=RAIZ, capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


VIEJA, NUEVA = "2026-12-09", V3.VOZ_DESDE
g0 = leer(os.path.join(FIX, "guion.json"))
sin_dura = copy.deepcopy(g0)
quitadas = 0
for e in sin_dura["escenas"]:
    for c in e.get("cifras") or []:
        quitadas += bool(c.pop("dura", None))
ok(quitadas >= 4, "la maqueta de relieve trae cifras con `dura` puesta a mano (%d)" % quitadas)

# ── recorte
rc, sal = check(trabajo("viejo-sin-dura", VIEJA, sin_dura))
ok(rc == 1 and "están a la vez en pantalla" in sal, "recorte (negativo): en un TRABAJO viejo, sin `dura`, M3D5 «a la vez en pantalla»: %s" % sal[-300:])
rc, sal = check(trabajo("nuevo-sin-dura", NUEVA, sin_dura))
ok("están a la vez en pantalla" not in sal, "recorte: en un TRABAJO nuevo ninguna cifra queda a la vez que otra: %s" % [l for l in sal.splitlines() if "a la vez" in l][:2])
T = trabajo("nuevo", NUEVA)
_, _, loc = V3.revisar_guion(g0, V3.estado(T), T)
m_n, t_n, av = V3.construir(T, g0, loc, real=False)
cif = sorted(m_n["capa"]["cifras"], key=lambda c: c["t"])
ok(all(a["hasta"] <= b["t"] + 1e-6 for a, b in zip(cif, cif[1:])), "recorte: en la maqueta nueva cada cifra termina antes de que entre la siguiente")
m_sd = V3.construir(T, sin_dura, V3.revisar_guion(sin_dura, V3.estado(T), T)[2], real=False)
ok(any("Una cifra por vez" in x for x in m_sd[2]), "recorte: `construir` lo dice en sus avisos (el rastro): %s" % m_sd[2][:1])

# ── ritmo y viejo
Tv = trabajo("viejo", VIEJA)
_, _, loc_v = V3.revisar_guion(g0, V3.estado(Tv), Tv)
m_v, t_v, _ = V3.construir(Tv, g0, loc_v, real=False)
ok(abs(t_n["total_s"] / t_v["total_s"] - V3.RITMO_3D) < 0.012, "ritmo: el estimado nuevo es RITMO_3D del viejo (%.3f)" % (t_n["total_s"] / t_v["total_s"]))
ok(V3.estimadas("uno dos tres", 0.5)[-1]["end"] == round(V3.estimadas("uno dos tres")[-1]["end"] / 2, 3) or abs(V3.estimadas("uno dos tres", 0.5)[-1]["end"] * 2 - V3.estimadas("uno dos tres")[-1]["end"]) < 0.002,
   "estimadas: el ritmo escala el tiempo de cada palabra")
ok(not V3.voz_nueva({"fecha": VIEJA}) and V3.voz_nueva({"fecha": NUEVA}) and "fecha" in m_v, "voz_nueva: por la fecha del TRABAJO")
# el viejo no recorta: con `sin_dura` sus cifras se pisan en la maqueta (lo que el gate rechaza), como siempre
m_vs = V3.construir(Tv, sin_dura, V3.revisar_guion(sin_dura, V3.estado(Tv), Tv)[2], real=False)[0]
cv = sorted(m_vs["capa"]["cifras"], key=lambda c: c["t"])
ok(any(a["hasta"] > b["t"] + 1e-6 for a, b in zip(cv, cv[1:])), "viejo: un TRABAJO anterior a VOZ_DESDE no recorta (su maqueta es la de siempre)")

# ── VOZ±
rc, sal = check(T)
ok(rc == 0 and "AVISO VOZ± (si la voz sale 15 % más rápida)" in sal and "guion --check --margen" in sal, "VOZ±: avisa lo que fallaría con otro ritmo de voz: %s" % sal[-400:])
rc2, sal2 = check(T, "--margen")
ok(rc2 == 1 and "FALLA VOZ±" in sal2, "VOZ± --margen: cuenta como falla (exit 1): rc %s" % rc2)
rc3, sal3 = check(Tv)
ok(rc3 == 0 and "VOZ±" not in sal3, "VOZ± (negativo): en un TRABAJO viejo no corre")
r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "guion", T, "--check"], cwd=RAIZ, capture_output=True, text=True, env=dict(os.environ, V3D_SIN_MARGEN="1"))
ok("VOZ±" not in r.stdout, "VOZ±: los gates de `aplicar` y `probar` (V3D_SIN_MARGEN) no lo repiten")

# ── m806, m765, m638, m775, m781, m792, m811
# m806 (dos cifras en una oración) ya no es un aviso aparte: la primera sale cuando entra la segunda y, si no alcanza a
# leerse, lo dice M3D5 antes de la voz (arriba) y VOZ± si queda justa
_, avisos0, loc0 = V3.revisar_guion(g0, V3.estado(T), T)
est = loc0["estimado_s"]
Tl = trabajo("largo", NUEVA, duracion_s=int(est / 1.17))
_, avisos_l, _ = V3.revisar_guion(g0, V3.estado(Tl), Tl)
ok(any(x.startswith("C3D9 duración") and "sobre el objetivo" in x for x in avisos_l), "m765: el estimado a +17 %% del objetivo avisa: %s" % [x for x in avisos_l if "C3D9" in x][:1])

ok(not any("m638" in x for x in avisos0), "m638 (negativo): en el guion entregado la narración y las escenas dicen lo mismo")
otra = copy.deepcopy(g0)
otra["escenas"][2]["texto"] = otra["escenas"][2]["texto"].replace(otra["escenas"][2]["texto"].split()[1], "PALABRACAMBIADA", 1)
ok(any("m638" in x and "palabracambiada" in x for x in V3.revisar_guion(otra, V3.estado(T), T)[1]), "m638: una escena retocada sin tocar la narración avisa y dice dónde")
ok(V3.mundo_final_de({"mundos": {"a": {}, "b": {}}}, {"mundo": "a", "cambios": [{"mundo": "b"}]}) == "b" and V3.mundo_final_de({"mundos": {"a": {}}}, {"mundo": "a"}) == "a",
   "m775: el mundo en que termina una escena es el de su último cambio")
ok(V3.RE_NEGADA.search("sin que lo viera ninguna ") and V3.RE_NEGADA.search("no había ni una ") and not V3.RE_NEGADA.search("la mayoría de las "), "m811: la negación antes de «mujer»")
src = open(os.path.join(RAIZ, "scripts", "video3d.py"), encoding="utf-8").read()
ok("(m781)" in src and "(m792)" in src and '"mapa_razon"' in open(os.path.join(RAIZ, "scripts", "maqueta3d.py"), encoding="utf-8").read().split('"mundo": (')[1].split(")")[0],
   "m781, m792 y mapa_razon como clave del mundo (m707, m749, m774)")

# ── m814: una cifra que no cabe a lo ancho (el valor va en un renglón)
import maqueta3d as M3  # noqa: E402
larga = copy.deepcopy(m_n)
larga["capa"]["cifras"][0]["valor"] = "US$50 millones"
f_l = M3.revisar_m(larga, ["9:16", "4:5"])[0]
ok(any("no cabe a lo ancho en 9:16" in x for x in f_l), "m814: «US$50 millones» no cabe a lo ancho en 9:16 y falla en un TRABAJO nuevo: %s" % [x[:80] for x in f_l][:2])
vieja_m = copy.deepcopy(larga)
vieja_m["fecha"] = VIEJA
f_v, a_v = M3.revisar_m(vieja_m, ["9:16", "4:5"])
ok(not any("no cabe a lo ancho" in x for x in f_v) and any("m814" in x for x in a_v), "m814 (fechado): en una maqueta anterior solo avisa")
ok(not any("no cabe a lo ancho" in x for x in M3.revisar_m(copy.deepcopy(m_n), ["9:16", "4:5"])[0]), "m814 (negativo): las cifras del guion entregado caben")

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("video3d_voz_real: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
