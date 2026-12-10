#!/usr/bin/env python3
"""El registro de mejoras y lo chico de la ola 3 del 2026-12-10 (sin render ni red; todo en un temporal):

  m767   `memoria.py --mejoras` rechaza un flujo que validate (M11) no acepta: una sola lista (scripts/mejoras_comun.py)
  m836   la misma falla no se anota dos veces: igual archivo y problema, o la misma `clase`, suman `veces`; una clase ya
         marcada hecha que vuelve se anota con `reincide` y se dice; `--marcar-mejora` acepta varias, `--commit` y `--clase`
  m837   el área se guarda en una sola forma (gate → gates, Núcleo → nucleo)
  m555   en verificacion.py «163 m» son metros; «Q163 m», «163 m de quetzales» y «163 M» siguen siendo millones
  m784   validate M21 admite el modo hipotesis
  m787   `elegir` anota quién eligió el gancho y el cierre sin tocar el texto; los flujos de mesa lo reenvían
  m726   W18 de check_workflows: un backtick dentro de una cadena dentro de ${…} (la directiva de serie de video3d.js)
Uso: python3 scripts/pruebas/registro_mejoras.py · exit 0 ok · 1 falla
"""
import argparse
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import memoria as ME  # noqa: E402
import mejoras_comun as MC  # noqa: E402
import verificacion as VM  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="registro_mejoras_")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def correr(f, *a, **kw):
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        rc = f(*a, **kw)
    return rc, out.getvalue() + err.getvalue()


def archivo(nombre, d):
    p = os.path.join(TMP, nombre)
    json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
    return p


real = ME.MEJORAS
ME.MEJORAS = os.path.join(TMP, "mejoras.json")
try:
    una = {"area": "Núcleo", "archivo": "video/maqueta/motor.js", "problema": "El pase de sombras ignora lo hundido y proyecta sombra completa.", "propuesta": "Un material de profundidad propio."}
    rc, sal = correr(ME.registrar_mejoras, archivo("a.json", {"flujo": "video3d", "pieza": "p1", "mejoras": [una, dict(una, area="gate", problema="Otro problema distinto del todo sobre las cifras.")]}))
    mm = json.load(open(ME.MEJORAS, encoding="utf-8"))["mejoras"]
    ok(rc == 0 and [m["area"] for m in mm] == ["nucleo", "gates"], "m837: el área se guarda en su forma canónica: %s" % [m["area"] for m in mm])
    rc, sal = correr(ME.registrar_mejoras, archivo("b.json", {"flujo": "inventado", "pieza": "p", "mejoras": [una]}))
    ok(rc == 2 and "flujo" in sal, "m767 (negativo): un flujo que validate no acepta no se escribe")
    rc, sal = correr(ME.registrar_mejoras, archivo("c.json", {"flujo": "video3d", "pieza": "p2", "mejoras": [una]}))
    mm = json.load(open(ME.MEJORAS, encoding="utf-8"))["mejoras"]
    ok(len(mm) == 2 and mm[0].get("veces") == 2 and mm[0]["visto"][-1]["pieza"] == "p2" and "van 2 veces" in sal, "m836: la misma (archivo y problema) suma una vez, no un id: %s" % sal)
    casi = dict(una, problema="El pase de sombras ignora lo hundido y sigue proyectando la sombra completa.")
    rc, sal = correr(ME.registrar_mejoras, archivo("d.json", {"flujo": "video3d", "pieza": "p3", "mejoras": [casi]}))
    ok("PARECIDA" in sal and "m001" in sal, "m836: una redacción casi igual se dice como PARECIDA: %s" % sal)
    con_clase = dict(una, problema="El estado de la voz llegó al chat.", clase="voz-estado-chat")
    correr(ME.registrar_mejoras, archivo("e.json", {"flujo": "video", "pieza": "p4", "mejoras": [con_clase]}))
    rc, sal = correr(ME.registrar_mejoras, archivo("f.json", {"flujo": "video", "pieza": "p5", "mejoras": [dict(con_clase, problema="Otra vez el estado en el chat, dicho de otro modo.", archivo="otro.py")]}))
    mm = json.load(open(ME.MEJORAS, encoding="utf-8"))["mejoras"]
    de_clase = [m for m in mm if m.get("clase") == "voz-estado-chat"]
    ok(len(de_clase) == 1 and de_clase[0].get("veces") == 2, "m836: la misma `clase` pendiente suma veces aunque el texto cambie: %s" % sal)
    ids = ",".join(m["id"] for m in de_clase)
    rc, sal = correr(ME.marcar_mejora, ids + "," + mm[1]["id"], "hecha", False, "abc1234", None)
    mm = json.load(open(ME.MEJORAS, encoding="utf-8"))["mejoras"]
    ok(rc == 0 and all(m.get("commit") == "abc1234" and m.get("fecha_hecha") for m in mm if m["id"] in (ids, mm[1]["id"])), "m836: --marcar-mejora con varias ids, commit y fecha_hecha")
    ok(correr(ME.marcar_mejora, ids, "hecha", False, "no-es-hash", None)[0] == 2, "m836 (negativo): un commit que no es un hash")
    ok(correr(ME.marcar_mejora, "m999", "hecha")[0] == 1, "marcar (negativo): una id que no existe")
    rc, sal = correr(ME.registrar_mejoras, archivo("g.json", {"flujo": "video", "pieza": "p6", "mejoras": [dict(con_clase, problema="Y volvió a llegar al chat.")]}))
    mm = json.load(open(ME.MEJORAS, encoding="utf-8"))["mejoras"]
    ok("VOLVIÓ la clase" in sal and mm[-1].get("reincide") == de_clase[0]["id"], "m836: una clase ya hecha que vuelve se anota con `reincide` y se dice: %s" % sal)
    rc, sal = correr(ME.marcar_mejora, mm[1]["id"], "pendiente")
    mm = json.load(open(ME.MEJORAS, encoding="utf-8"))["mejoras"]
    ok("commit" not in mm[1] and "fecha_hecha" not in mm[1], "marcar pendiente de nuevo quita el commit y la fecha de cierre")
finally:
    ME.MEJORAS = real
ok(MC.area_canonica("  Núcleo ") == "nucleo" and MC.area_canonica("gate") == "gates" and MC.area_canonica("Verificación") == "verificacion" and MC.area_canonica("voz") == "voz",
   "area_canonica")
ok(set(MC.FLUJOS) >= {"video", "video3d", "anuncio", "express_historia"} and MC.ESTADOS == ME.ESTADOS_MEJORA, "una sola lista de flujos y de estados")
import validate as VA  # noqa: E402
ok(VA.FLUJOS_MEJORA is MC.FLUJOS, "validate M11 usa la lista de mejoras_comun")
ok('"hipotesis"' in open(os.path.join(RAIZ, "scripts", "validate.py"), encoding="utf-8").read().split("M21 videos3d[%d] modo")[0][-200:], "m784: M21 admite el modo hipotesis")

# m678, m723, m742, m743, m812: fuentes que había que declarar a mano
import historia as HI  # noqa: E402
ok(HI.clasificar_dominio("https://openjicareport.jica.go.jp/pdf/x.pdf")[0] == "oficial" and HI.clasificar_dominio("https://datahub.itu.int/data/")[0] == "oficial",
   "m678, m742: JICA y la UIT cuentan como oficiales")
ok(HI.clasificar_dominio("https://dialogos.org.gt/x")[0] == "academica" and HI.clasificar_dominio("https://www.submarinecablemap.com/")[0] == "academica",
   "m723, m743: Diálogos y las referencias técnicas son fuente primaria de su tabla")
ok(HI.clasificar_dominio("https://www.startribune.com/x")[0] == "medio" and HI.clasificar_dominio("https://un-blog-cualquiera.com/x")[0] is None, "m812 y el negativo de siempre")

# m786: el titular guardado va sin el nombre del sitio; m572: `evento --cuando` solo cambia la hora
ok(HI.titular_limpio("Suspenden la devolución de finca a Giammattei | Diario de Centro América", "Diario de Centro América", "https://dca.gob.gt/x") == "Suspenden la devolución de finca a Giammattei"
   and HI.titular_limpio("Capturan a exministro - Prensa Libre", None, "https://www.prensalibre.com/x") == "Capturan a exministro", "m786: sin el sufijo del sitio")
ok(HI.titular_limpio("Guatemala - México: la frontera que nadie vigila", None, "https://www.prensalibre.com/x") == "Guatemala - México: la frontera que nadie vigila",
   "m786 (negativo): una raya que es del titular no se toca")
import express as NX  # noqa: E402
Te = os.path.join(TMP, "evento")
os.makedirs(Te)
json.dump({"tipo": "sismo", "que": "x", "cuando": "2026-12-01T10:00", "donde": {"nombre": "Tiquisate"}, "inicio": "2026-12-01T10:30"}, open(os.path.join(Te, "evento.json"), "w", encoding="utf-8"))
rc, sal = correr(NX.cmd_evento, argparse.Namespace(trabajo=Te, check=False, tipo=None, que=None, cuando="2026-12-01T09:40", donde=None, depto=None, lon=None, lat=None, en_obra=False))
ev = json.load(open(os.path.join(Te, "evento.json"), encoding="utf-8"))
ok(rc == 0 and ev["cuando"] == "2026-12-01T09:40" and ev["que"] == "x" and ev["donde"]["nombre"] == "Tiquisate", "m572: evento --cuando cambia solo la hora: %s" % sal)
ok(correr(NX.cmd_evento, argparse.Namespace(trabajo=Te, check=False, tipo=None, que=None, cuando="ayer", donde=None, depto=None, lon=None, lat=None, en_obra=False))[0] == 2, "m572 (negativo): una hora mal escrita")

# m555: metros frente a millones
vals = lambda t: sorted({round(v) for v, _ in VM.numeros(t)})  # noqa: E731
ok(163 in vals("La presa mide 163 m de alto") and 163000000 not in vals("La presa mide 163 m de alto"), "m555: «163 m» son metros: %s" % vals("La presa mide 163 m de alto"))
ok(25 in vals("un tubo de 25 mm") and 25000000 not in vals("un tubo de 25 mm"), "m555: «25 mm» son milímetros")
ok(163000000 in vals("costó Q163 m") and 163000000 in vals("costó 163 m de quetzales") and 163000000 in vals("costó 163 M") and 163000000 in vals("163 millones"),
   "m555: con moneda, «de quetzales» o en mayúscula sigue siendo millones")
ok(not VM.sueltos("La presa mide 163 m de alto.", [163.0]), "m555: `sueltos` ya no pide respaldo para 163 millones: %s" % VM.sueltos("La presa mide 163 m de alto.", [163.0]))
ok(VM.sueltos("La obra costó Q163 m.", [163.0]), "m555 (negativo): «Q163 m» sin respaldo de 163 millones sigue suelto")

# m787: `elegir` anota quién eligió el gancho y el cierre sin tocar el texto
import video as VD  # noqa: E402
T = os.path.join(TMP, "elegir")
os.makedirs(T)
json.dump({"escenas": [{"tipo": "gancho", "texto": "x"}], "cierre": {"texto": "fin"}}, open(os.path.join(T, "guion.json"), "w", encoding="utf-8"))
json.dump({"candidatos": [{"id": "g1"}, {"id": "g2"}], "recomendado": "g1"}, open(os.path.join(T, "ganchos.json"), "w", encoding="utf-8"))
json.dump({"candidatos": [{"id": "c1"}, {"id": "c3"}], "recomendado": "c3"}, open(os.path.join(T, "cierres.json"), "w", encoding="utf-8"))
rc, sal = correr(VD.cmd_elegir, argparse.Namespace(trabajo=T, gancho="recomendado", cierre="c1", por=None))
g = json.load(open(os.path.join(T, "guion.json"), encoding="utf-8"))
ok(rc == 0 and VD.eleccion_gancho(T) == {"id": "g1", "elegido_por": "usuario", "recomendado": "g1"}
   and VD.eleccion_cierre(T) == {"id": "c1", "elegido_por": "usuario", "recomendado": "c3"} and g["escenas"][0]["texto"] == "x" and g["cierre"]["texto"] == "fin",
   "m787: elegir deja la elección en el guion (el registro ya no dirá «sin registro») y no toca el texto: %s" % sal)
ok(correr(VD.cmd_elegir, argparse.Namespace(trabajo=T, gancho="g9", cierre=None, por=None))[0] == 1, "m787 (negativo): un id que no es candidato")
ok(correr(VD.cmd_elegir, argparse.Namespace(trabajo=T, gancho=None, cierre=None, por=None))[0] == 2, "m787 (negativo): sin --gancho ni --cierre")
ok(all('"elegir"' in open(os.path.join(RAIZ, "scripts", f + ".py"), encoding="utf-8").read().split("REENVIO = (")[1].split(")")[0]
       for f in ("historia", "explica", "sabias", "congreso", "express_historia")), "m787: los flujos de mesa reenvían `elegir` a video.py")

# m726 · W18: un backtick dentro de una cadena dentro de ${…} (lo que traía la directiva de serie de video3d.js)
import check_workflows as CW  # noqa: E402
ok(CW.tics_en_cadenas("const A = `x ${c ? 'el `pais` y' : ''} y`\n") == [(1, 24), (1, 29)], "W18 (negativo): detecta el backtick dentro de la cadena")
ok(CW.tics_en_cadenas("const B = `a ${b ? `anidada ${c}` : ''}`\nconst R = `${s.replace(/'/g, \"q\")}'. ` + `otra`\n// un `comentario`\n") == [],
   "W18: una plantilla anidada, una expresión regular con comilla y un comentario no cuentan")
ok(all(not CW.tics_en_cadenas(open(os.path.join(RAIZ, ".claude", "workflows", w), encoding="utf-8").read())
       for w in os.listdir(os.path.join(RAIZ, ".claude", "workflows")) if w.endswith(".js")), "W18: ningún workflow trae la construcción")
ok("const TIC = String.fromCharCode(96)" in open(os.path.join(RAIZ, ".claude", "workflows", "video3d.js"), encoding="utf-8").read(), "m726: la directiva de serie se arma con TIC")

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("registro_mejoras: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
