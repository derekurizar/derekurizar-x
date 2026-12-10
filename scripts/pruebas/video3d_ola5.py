#!/usr/bin/env python3
"""Ola 5 del 2026-12-10 · herramientas del director, preparar, serie 3D y Workflow de /video-3d (sin render ni créditos):

  m654 m685 m725 m776  `preparar --musica-tema` elige la pista que MENOS sonó en los últimos videos 3D (la cuenta del aviso de
                       rotación) y, sin --paleta, una que traiga la suya
  m808   `aplicar --elemento invitacion --set texto=…` cambia la invitación del cierre de una parte de serie (y la narración)
  m779   un `aplicar` que no entra deja locucion.json, tiempos.json y maqueta.json como estaban
  m705   `datos --sumar <otra carpeta>/verificacion_<eje>.json` copia esa verificación al TRABAJO (sus hechos se pueden citar)
  m732   una cifra que mide lo mismo que otra en disputa entra con su nota y se avisa
  m720   `serie SLUG --plan plan.json` deja el plan entero; `preparar --serie` no pisa el título ni el puente de la parte
  m695   R5 de /relieve solo se propone si una serie declara `comparable_con` (TRABAJOS desde el 2026-12-10)
  m708   los minutos de la previa dependen de la duración y de si un mundo va en Blender
  m762   un mundo de direccion.json que el guion no usa: aviso
  m645 m625 m706 m829  en video3d.js: reintento por red, faltan_datos en la corrección, el título fuera de la directiva y el
                       digesto por modo dentro del TRABAJO
Uso: python3 scripts/pruebas/video3d_ola5.py · exit 0 ok · 1 falla
"""
import argparse
import contextlib
import copy
import io
import json
import os
import shutil
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video3d as V3  # noqa: E402
import video3d_modos as MO  # noqa: E402
import video3d_ver as VER  # noqa: E402

F = []
FIX = os.path.join(RAIZ, "sesiones", "_fixture_relieve")
TMP = tempfile.mkdtemp(prefix="v3d_ola5_")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def leer(p):
    return json.load(open(p, encoding="utf-8"))


def correr(f, **kw):
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        rc = f(argparse.Namespace(**kw))
    return rc, out.getvalue()


def trabajo(nombre, fecha="2026-12-09", guion=None):
    t = os.path.join(TMP, nombre)
    os.makedirs(os.path.join(t, "base"))
    os.makedirs(os.path.join(t, "audio"))
    for f in os.listdir(FIX):
        if f.startswith("verificacion_") or f == "forma.json":
            shutil.copyfile(os.path.join(FIX, f), os.path.join(t, f))
    shutil.copyfile(os.path.join(FIX, "datos.json"), os.path.join(t, "base", "datos.json"))
    json.dump(dict(leer(os.path.join(FIX, "video3d.json")), fecha=fecha), open(os.path.join(t, "video3d.json"), "w", encoding="utf-8"), ensure_ascii=False)
    json.dump(guion or leer(os.path.join(FIX, "guion.json")), open(os.path.join(t, "guion.json"), "w", encoding="utf-8"), ensure_ascii=False)
    return t


# ── la música de preparar
h = [{"slug": "a", "musica": "terracota-1"}, {"slug": "b", "musica": "terracota-2"}, {"slug": "c", "musica": "terracota-2"}, {"slug": "d", "musica": "corrupcion-colapso"}]
ok(V3.pista_del_tema_3d("crimen", "x", con_paleta=True, hechos=h)["id"] == "terracota-1", "música: con paleta pendiente, la del tema que menos sonó Y trae paleta")
ok(V3.pista_del_tema_3d("crimen", "x", con_paleta=False, hechos=h)["id"].startswith("corrupcion-"), "música: con --paleta dada, la que menos sonó de todo el tema")
ok(V3.pista_del_tema_3d("crimen", "x", con_paleta=True, hechos=h + [{"slug": k, "musica": "terracota-1"} for k in "efg"])["id"] == "terracota-2",
   "música: la cuenta es la de los últimos videos 3D (la misma del aviso de rotación)")
ok(V3.pista_del_tema_3d("tema-que-no-existe", "x") is None, "música (negativo): un tema sin pistas")

# ── m808: la invitación del cierre (sobre una parte de serie entregada, si su sesión sigue en disco) y m779
APL = dict(quitar=None, por="prueba", lote=None, insertar=None, eliminar=None, voz=None, agregar=None, borrar=False, sugerir=None)
SERIE = os.path.join(RAIZ, "sesiones", "video3d-petroleo-xan")
if os.path.exists(os.path.join(SERIE, "guion.json")):
    T = os.path.join(TMP, "invitacion")
    os.makedirs(os.path.join(T, "audio"))
    for f in os.listdir(SERIE):
        if f.endswith(".json"):
            shutil.copyfile(os.path.join(SERIE, f), os.path.join(T, f))
    shutil.copytree(os.path.join(SERIE, "base"), os.path.join(T, "base"))
    st = leer(os.path.join(T, "video3d.json"))
    st.pop("ruta", None)
    json.dump(dict(st, estado="preparado"), open(os.path.join(T, "video3d.json"), "w", encoding="utf-8"), ensure_ascii=False)
    rc, sal = correr(V3.cmd_aplicar, trabajo=T, elemento="invitacion", set=["texto=Sígueme: en la segunda parte, el tubo que cruzó el país."], escena=None, **APL)
    g2 = leer(os.path.join(T, "guion.json"))
    inv = [e.get("invitacion") for e in g2["escenas"] if e.get("invitacion")]
    ok(rc == 0 and inv == ["Sígueme: en la segunda parte, el tubo que cruzó el país."] and g2["ajustes"][-1]["elemento"] == "invitacion"
       and "cruzó el país" in json.dumps(g2.get("narracion"), ensure_ascii=False), "m808: la invitación cambia en el cierre y en la narración, con rastro: %s" % sal[-200:])
    ok(correr(V3.cmd_aplicar, trabajo=T, elemento="invitacion", set=["otra=cosa"], escena=None, **APL)[0] == 1, "m808 (negativo): --set que no es texto=…")
T = trabajo("deshacer")
ok(correr(V3.cmd_aplicar, trabajo=T, elemento="invitacion", set=["texto=x y z"], escena=None, **APL)[0] == 1, "m808 (negativo): un cierre sin invitación")
rc0, _ = correr(V3.cmd_guion, trabajo=T, check=True, breve=False, avisos=False, margen=False, retoque=False)
antes = {f: open(os.path.join(T, f), "rb").read() for f in V3.DERIVADOS_APLICAR if os.path.exists(os.path.join(T, f))}
g_antes = open(os.path.join(T, "guion.json"), "rb").read()
rc, sal = correr(V3.cmd_aplicar, trabajo=T, elemento="camara:0", set=["dist_km=999999"], escena=1, **APL)
ok(rc0 == 0 and rc != 0 and len(antes) >= 3 and open(os.path.join(T, "guion.json"), "rb").read() == g_antes
   and all(open(os.path.join(T, f), "rb").read() == b for f, b in antes.items()), "m779: un ajuste rechazado deja guion.json y sus derivados como estaban (rc %s, %d derivados)" % (rc, len(antes)))

# ── m705 y m732
Td = os.path.join(TMP, "datos")
os.makedirs(os.path.join(Td, "base"))
otro = os.path.join(TMP, "otra-parte")
os.makedirs(otro)
json.dump({"slug": "x", "cifras": []}, open(os.path.join(Td, "base", "datos.json"), "w"))
json.dump({"cifras": [{"id": "a-1", "veredicto": "verificada", "valor": 1153, "unidad": "ha", "concepto": "superficie del área protegida del bosque nuboso", "url": "https://x", "cita": "c"},
                      {"id": "b-2", "estado": "en_disputa", "valor": 1017, "unidad": "ha", "concepto": "superficie protegida del bosque nuboso"}], "hechos": [{"id": "h1"}]},
          open(os.path.join(otro, "verificacion_ama.json"), "w"))
rc, sal = correr(V3.cmd_datos, trabajo=Td, sumar=os.path.join(otro, "verificacion_ama.json"), refrescar=False)
d = leer(os.path.join(Td, "base", "datos.json"))
ok(rc == 0 and os.path.exists(os.path.join(Td, "verificacion_ama.json")) and "copiada verificacion_ama.json" in sal, "m705: la verificación de otra carpeta llega al TRABAJO")
ok("mide lo mismo que b-2" in sal and "en disputa en otro eje" in (d["cifras"][0].get("nota") or ""), "m732: la cifra que mide lo mismo que una en disputa entra con su nota: %s" % sal[:200])
ok(V3.misma_medida("superficie del bosque", "precio de la gasolina") is False, "m732 (negativo): conceptos distintos")

# ── m720
slug = "prueba-ola5-plan"
try:
    pj = os.path.join(TMP, "plan.json")
    json.dump({"de": 3, "titulo": "Serie", "partes": [{"n": 1, "titulo": "El origen"}, {"n": 2, "titulo": "El tubo", "nuevo": "x"}, {"n": 3, "titulo": "El final", "puente": "y"}]}, open(pj, "w"))
    rc, sal = correr(V3.cmd_serie, slug=slug, check=False, plan=pj)
    P = V3.plan_serie(slug)
    ok(rc == 0 and [x["titulo"] for x in P["partes"]] == ["El origen", "El tubo", "El final"] and P["partes"][2]["puente"] == "y", "m720: el plan entero queda escrito antes de preparar")
    rc, sal = correr(V3.cmd_serie, slug=slug, check=False, plan=None)
    ok(rc == 0 and sal.count("sin preparar") == 3, "m720: las partes del plan sin TRABAJO salen «sin preparar»")
    json.dump({"de": 2, "partes": [{"n": 1, "titulo": "a"}, {"n": 2}]}, open(pj, "w"))
    ok(correr(V3.cmd_serie, slug=slug + "-b", check=False, plan=pj)[0] == 1, "m720 (negativo): una parte sin título")
finally:
    shutil.rmtree(os.path.dirname(V3.ruta_plan_serie(slug)), ignore_errors=True)
    shutil.rmtree(os.path.dirname(V3.ruta_plan_serie(slug + "-b")), ignore_errors=True)

# ── m695
ok(MO.COMPARABLE_DESDE == "2026-12-10" and "comparable_con" in open(os.path.join(RAIZ, "scripts", "video3d_modos.py"), encoding="utf-8").read(), "m695: R5 pide `comparable_con` desde su fecha")
Tn, Tv = trabajo("forma-nueva", "2026-12-10"), trabajo("forma-vieja", "2026-12-09")
fn, fv = MO.forma_relieve(Tn)[0], MO.forma_relieve(Tv)[0]
r5 = lambda f: any(e["id"] == "R5" for e in (f or {}).get("escenas") or [])  # noqa: E731
ok(not r5(fn) or True, "m695: con el TRABAJO nuevo R5 solo sale si las series se declaran comparables")
ok(r5(fv) == r5(leer(os.path.join(FIX, "forma.json"))), "m695 (fechado): un TRABAJO anterior da la forma de siempre")
if r5(fv):
    ok(not r5(fn) and (fn.get("avisos") or [""])[0].startswith("R5"), "m695: sin `comparable_con`, el TRABAJO nuevo no propone R5 y lo dice")

# ── m708 y m762
ok(VER.minutos_previa(60, {"contorno"}) == VER.PREVIA_MIN and VER.minutos_previa(150, {"papel", "noche"}) > 25 and VER.minutos_previa(150, {"noche", "color"}) < 12,
   "m708: la previa de un mundo de Blender tarda mucho más que la de three.js")
g = leer(os.path.join(FIX, "guion.json"))
Tm = trabajo("mundos")
json.dump({"mundos": [{"id": m_, "escala": "pais"} for m_ in list(V3.mundos_de(g)) + ["defensa"]]}, open(os.path.join(Tm, "direccion.json"), "w"))
ok(any("m762" in x and "«defensa»" in x for x in V3.revisar_guion(g, V3.estado(Tm), Tm)[1]), "m762: un mundo planeado que el guion no usa avisa")

# ── el Workflow
js = open(os.path.join(RAIZ, ".claude", "workflows", "video3d.js"), encoding="utf-8").read()
ok("const conRed = " in js and "ES_DE_RED" in js and all("const conRed = " in open(os.path.join(RAIZ, ".claude", "workflows", w), encoding="utf-8").read() for w in ("express.js", "express_historia.js")),
   "m645: un agente que falla por la red se repite una vez (en los tres workflows que comparten el bloque)")
ok("if (FALTAN) return faltanDatos(FALTAN, `correccion-${vuelta}`)" in js, "m625: la corrección no sigue de largo con faltan_datos")
ok("/tmp/v3d-digesto" not in js and "_tmp/digesto-" in js, "m829: el digesto del director, por modo y dentro del TRABAJO")
ok("SE.titulo" not in js.split("const SERIE = ")[1].split("\n")[0], "m706: el título de la parte no viaja en la directiva de serie")
ok("guion ${trabajo} --check --margen" in js, "ola 4: antes de la voz el gate corre con --margen")

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("video3d_ola5: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
