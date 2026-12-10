#!/usr/bin/env python3
"""Pruebas de la ola I de /video-3d (2026-11-30; sin render ni créditos): el tiempo de protocolo del render (m468, m492),
`guion --check` que no pisa los tiempos reales (m487), `aplicar` con caption, --agregar, --voz, --sugerir de marcas y
--sugerir bucle (m467, m514, m531, m471, m460), las pistas de lectura (m485, m508), direcciones sin cotejo (m509), las
claves sueltas de un mundo (m535), el veto de lo no verificado y los hechos por escena (m504, m506), el caption con
respaldo, periodo y cierre elegido (m488, m495), la cifra en disputa (m524) y el aviso de las figuras de mujer (m491).
Exit 0 ok · 1 falla."""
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
TMP = tempfile.mkdtemp(prefix="olai_video3d_")
NUEVO = V3.OLA_I_DESDE


def ok(cond, que):
    if not cond:
        F.append(que)


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def callado(fn, *args):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        r = fn(*args)
    return r, buf.getvalue()


def v3(*args):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py")] + list(args), cwd=RAIZ, capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


def trabajo(nombre, guion=None, datos=None, **st):
    t = os.path.join(TMP, nombre)
    os.makedirs(os.path.join(t, "base"))
    os.makedirs(os.path.join(t, "audio"))
    V3.escribir(os.path.join(t, "guion.json"), guion if guion is not None else leer(os.path.join(FIX, "guion.json")))
    V3.escribir(os.path.join(t, "video3d.json"), dict(leer(os.path.join(FIX, "video3d.json")), **st))
    V3.escribir(os.path.join(t, "base", "datos.json"), datos if datos is not None else leer(os.path.join(FIX, "datos.json")))
    return t


def aplicar(t, **kw):
    base = dict(trabajo=t, escena=None, elemento=None, set=None, quitar=None, por="prueba", sugerir=None, agregar=None, voz=None, cambia=None, por_texto=None)
    return callado(V3.cmd_aplicar, argparse.Namespace(**dict(base, **kw)))


G = leer(os.path.join(FIX, "guion.json"))
ST = leer(os.path.join(FIX, "video3d.json"))
ST_N = dict(ST, fecha=NUEVO)          # un TRABAJO de la ola I: los gates nuevos son FALLA
T0 = trabajo("base")


def revisar(cambio, st=ST_N, t=T0):
    g = copy.deepcopy(G)
    cambio(g)
    fa, av, _ = V3.revisar_guion(g, st, t)
    return fa, av


def hay(lista, texto):
    return any(texto in x for x in lista)


# ---- m468, m492: el tiempo de protocolo crece con la duración, se dobla en el reintento y se puede fijar a mano
ok(M3.protocolo_ms(30) == 600000 and M3.protocolo_ms(103) >= 1200000 and M3.protocolo_ms(30, 2) == 1200000,
   "protocolo_ms: 300 s + 10 s por segundo de video, y el doble en el reintento (%s, %s)" % (M3.protocolo_ms(30), M3.protocolo_ms(103)))
os.environ["MAQUETA_PROTOCOLO_MS"] = "900000"
ok(M3.protocolo_ms(30) == 900000, "MAQUETA_PROTOCOLO_MS fija el tiempo de protocolo a mano")
del os.environ["MAQUETA_PROTOCOLO_MS"]
ok(M3.RE_PROTOCOLO.search("Error: CAPTURE_PROTOCOL_TIMEOUT Page.captureScreenshot") and not M3.RE_PROTOCOLO.search("render ok"),
   "RE_PROTOCOLO reconoce la captura que pasó su tiempo")

# ---- m487: con voz real y sin cambios en la voz, guion --check conserva los tiempos reales; si la voz cambia, vuelven a estimados
T1 = trabajo("tiempos")
rc, sal = v3("guion", T1, "--check")
ok(rc == 0 and leer(os.path.join(T1, "tiempos.json"))["real"] is False, "guion --check del fixture: tiempos estimados (%s)" % sal[-300:])
rc_v, sal_v = v3("voz-falsa", T1)
rc_t, sal_t = v3("tiempos", T1)
con_voz = rc_v == 0 and rc_t == 0 and leer(os.path.join(T1, "tiempos.json")).get("real") is True
ok(con_voz, "voz falsa + tiempos debían dejar tiempos reales: %s %s" % (sal_v[-200:], sal_t[-300:]))
if con_voz:
    total = leer(os.path.join(T1, "tiempos.json"))["total_s"]
    rc, sal = v3("guion", T1, "--check")
    t1 = leer(os.path.join(T1, "tiempos.json"))
    ok(rc == 0 and t1["real"] is True and abs(t1["total_s"] - total) < 1e-6 and "reales" in sal, "m487: guion --check no pisa los tiempos reales: %s" % sal[-300:])
    # m467: el caption se corrige con rastro y sin tocar los tiempos reales
    cap = leer(os.path.join(T1, "guion.json"))["caption"]["tiktok"]
    rc, sal = aplicar(T1, elemento="caption", set=["tiktok=" + cap.replace("Magnitud", "Fue de magnitud")])
    g1 = leer(os.path.join(T1, "guion.json"))
    ok(rc == 0 and "Fue de magnitud" in g1["caption"]["tiktok"] and g1["ajustes"][-1]["elemento"] == "caption"
       and leer(os.path.join(T1, "tiempos.json"))["real"] is True, "m467: aplicar --elemento caption con rastro y tiempos reales intactos: %s" % sal[-300:])
    rc, sal = aplicar(T1, elemento="caption", set=["tiktok=En suma, tembló."])
    ok(rc == 1 and "Fue de magnitud" in leer(os.path.join(T1, "guion.json"))["caption"]["tiktok"], "m467: un caption que no pasa el gate se deshace: %s" % sal[-300:])
    rc, sal = aplicar(T1, elemento="caption", set=["telegram=hola"])
    ok(rc == 1, "m467: una plataforma que no existe se rechaza")
    # m531: cambiar una frase de la voz cambia la escena, la narración y el ancla que la cita; los tiempos vuelven a estimados
    rc, sal = aplicar(T1, voz=2, cambia="aquí", por_texto="acá")
    g1 = leer(os.path.join(T1, "guion.json"))
    ok(rc == 0 and "empezó acá" in g1["escenas"][1]["texto"] and g1["escenas"][1]["marcas"][0]["dice"] == "acá" and "empezó acá" in g1["narracion"]
       and g1["ajustes"][-1]["elemento"] == "voz" and leer(os.path.join(T1, "tiempos.json"))["real"] is False and "--sueltas --solo 2" in sal,
       "m531: aplicar --voz cambia texto, narración y anclas, y pide regrabar: %s" % sal[-400:])
    rc, sal = aplicar(T1, voz=2, cambia="una frase que no está", por_texto="otra")
    ok(rc == 1, "m531: una frase que la escena no dice se rechaza")

# ---- m514: --agregar crea un elemento nuevo con rastro (antes: null); si no pasa los gates, se deshace
T2 = trabajo("agregar")
v3("guion", T2, "--check")
n_ev = len(leer(os.path.join(T2, "guion.json"))["escenas"][2].get("eventos") or [])
rc, sal = aplicar(T2, escena=3, agregar="eventos", set=["tipo=resaltar", "pieza=ruptura", "dur=1.0", "dice=lejos"])
g2 = leer(os.path.join(T2, "guion.json"))
ok(rc == 0 and len(g2["escenas"][2]["eventos"]) == n_ev + 1 and g2["escenas"][2]["eventos"][-1]["tipo"] == "resaltar" and g2["ajustes"][-1]["antes"] is None
   and g2["ajustes"][-1]["elemento"] == "eventos:%d" % n_ev, "m514: aplicar --agregar eventos debía crear el evento con rastro: %s" % sal[-400:])
rc, sal = aplicar(T2, escena=3, agregar="eventos", set=["tipo=no-existe", "dur=1.0"])
ok(rc == 1 and len(leer(os.path.join(T2, "guion.json"))["escenas"][2]["eventos"]) == n_ev + 1, "m514: un evento que no está en el catálogo se deshace: %s" % sal[-300:])
rc, sal = aplicar(T2, escena=3, agregar="titular", set=["texto=x"])
ok(rc == 1, "m514: --agregar solo crea elementos de lista")
# ---- m559: --borrar quita un elemento entero con rastro (el espejo de --agregar); mal pedido o fuera de rango, no toca nada
rc, sal = aplicar(T2, escena=3, elemento="eventos:%d" % n_ev, borrar=True)
g2 = leer(os.path.join(T2, "guion.json"))
ok(rc == 0 and len(g2["escenas"][2].get("eventos") or []) == n_ev and g2["ajustes"][-1].get("borrado") is True
   and (g2["ajustes"][-1]["antes"] or {}).get("tipo") == "resaltar", "m559: aplicar --borrar debía quitar el evento con rastro: %s" % sal[-400:])
antes_txt = open(os.path.join(T2, "guion.json"), encoding="utf-8").read()
rc, sal = aplicar(T2, escena=3, elemento="eventos:99", borrar=True)
ok(rc != 0 and open(os.path.join(T2, "guion.json"), encoding="utf-8").read() == antes_txt, "m559: borrar un índice que no existe falla sin tocar el guion")
rc, sal = aplicar(T2, escena=3, elemento="eventos:0", borrar=True, set=["dur=1.0"])
ok(rc != 0 and open(os.path.join(T2, "guion.json"), encoding="utf-8").read() == antes_txt, "m559: --borrar no va con --set")
rc, sal = aplicar(T2, escena=3, elemento="titular", borrar=True)
ok(rc != 0, "m559: --borrar solo quita elementos de lista")
rc, sal = aplicar(T2, escena=1, elemento="camara:0", borrar=True)   # el gancho sin su primera clave de cámara no pasa los gates
ok(rc != 0 and open(os.path.join(T2, "guion.json"), encoding="utf-8").read() == antes_txt, "m559: un borrado que rompe los gates se deshace: rc %s · %s" % (rc, sal[-300:]))
# ---- m560: una marca del cierre que nace con el velo (o después) queda detrás de la frase final
def _velo(dice_marca):
    def cambio(g):
        c = next(e for e in g["escenas"] if e.get("tipo") == "cierre")
        c["velo_dice"] = "debajo de"
        c["marcas"] = [dict(copy.deepcopy(g["escenas"][1]["marcas"][0]), dice=dice_marca)]
    return cambio
fa, _ = revisar(_velo("los mismos pueblos"))
ok(hay(fa, "cuando ya entró el velo"), "m560: una marca del cierre anclada después del velo debía fallar: %s" % fa[-3:])
fa, av = revisar(_velo("los mismos pueblos"), st=ST)
ok(not hay(fa, "cuando ya entró el velo") and hay(av, "cuando ya entró el velo"), "m560: en un TRABAJO anterior a la ola I es aviso")
fa, av = revisar(_velo("La falla"))
ok(not hay(fa + av, "cuando ya entró el velo"), "m560: una marca que nace antes del velo no cuenta")
# ---- m471: --sugerir con una marca prueba otros `alto` y deja el guion como estaba
antes = open(os.path.join(T2, "guion.json"), encoding="utf-8").read()
V3.SUGERIR_ALTO, V3.SUGERIR_DURA = (60,), (2.0,)
rc, sal = aplicar(T2, escena=3, elemento="marcas:0", set=["lugar=no-existe"], sugerir="auto")
ok(rc == 1 and "sugerir · alto" in sal and open(os.path.join(T2, "guion.json"), encoding="utf-8").read() == antes,
   "m471: --sugerir con una marca debía probar su `alto` y dejar guion.json como estaba: %s" % sal[-400:])
rc, sal = aplicar(T2, escena=2, elemento="cifras:0", set=["dice=una frase que no se dice"], sugerir="auto")
ok(rc == 1 and "no hay barrido" in sal, "--sugerir con una clase sin barrido lo dice (antes se ignoraba en silencio)")
# ---- m460: --sugerir bucle pone el encuadre del gancho en la última clave del cierre, o lo deshace diciéndolo
T3 = trabajo("bucle")
v3("guion", T3, "--check")
g0 = leer(os.path.join(T3, "guion.json"))
rc, sal = aplicar(T3, sugerir="bucle")
g3 = leer(os.path.join(T3, "guion.json"))
c0, cf = g3["escenas"][0]["camara"][0], g3["escenas"][-1]["camara"][-1]
ok((rc == 0 and all(cf.get(k) == c0.get(k) for k in V3.CLAVES_ENCUADRE if k in c0)) or (rc == 1 and g3 == g0 and "deshecho" in sal),
   "m460: --sugerir bucle aplica el encuadre del gancho al cierre o lo deshace: rc %s · %s" % (rc, sal[-300:]))
av0 = V3.revisar_guion(G, ST, T0)[1]
ok(not hay(av0, "C3D10 el gancho mira") or hay(av0, "--sugerir bucle"), "m460: el aviso C3D10 dice el comando que lo prueba")

# ---- m485, m508: las pistas de lectura
mq = {"capa": {"cifras": [{"valor": "66", "rotulo": "de cada cien", "t": 10.0, "hasta": 12.7}, {"valor": "15", "rotulo": "en pobreza extrema", "t": 12.6, "hasta": 15.0}],
               "titulares": [{"kicker": "", "texto": "Una falla cruza el país", "t": 0.0, "hasta": 2.1}]}}
gp = {"escenas": [{"n": 1, "titular": {"texto": "Una falla cruza el país"}, "cifras": [{}, {}]}]}
ps = V3.pistas_lectura(T0, gp, mq, estimado=True)
ok(hay(ps, "cabe con dura=2.5") and hay(ps, "--elemento cifras:0 --set dura=2.5"), "m485: la `dura` que cabe antes de la cifra siguiente, con su comando: %s" % ps)
ok(hay(ps, "titular «Una falla cruza el país»") and hay(ps, "--elemento titular --set hasta=2"), "m508: el titular justo se avisa con tiempos estimados: %s" % ps)
ok(not hay(V3.pistas_lectura(T0, gp, mq, estimado=False), "titular"), "m508: con la voz real el titular justo ya lo mide M3D5 (sin aviso)")
mq["capa"]["cifras"][1]["t"] = 10.9
ok(hay(V3.pistas_lectura(T0, gp, mq, estimado=False), "no cabe"), "m485: si la lectura no cabe antes de la cifra siguiente, lo dice")

# ---- m509: el número de una dirección no es una cifra; «km 52» sí pide respaldo
fa, _ = revisar(lambda g: g["escenas"][1]["marcas"][0].update(sub="zona 6, 12 calle"))
ok(not hay(fa, "C3D5"), "m509: «zona 6, 12 calle» no pide respaldo: %s" % [x for x in fa if "C3D5" in x])
fa, _ = revisar(lambda g: g["escenas"][1]["marcas"][0].update(sub="km 52"))
ok(hay(fa, "C3D5 escena 2"), "m509: «km 52» sí pide su cifra verificada")

# ---- m535: un mundo solo lleva lo que el catálogo conoce; las notas, en `notas`
fa, av = revisar(lambda g: g["mundo"].update(nota_camara="mirar desde el sur"))
ok(hay(fa, "C3D12 el mundo «principal» lleva `nota_camara`"), "m535: una clave suelta en un mundo falla en un TRABAJO nuevo: %s" % fa)
fa, av = revisar(lambda g: g["mundo"].update(nota_camara="mirar desde el sur"), st=ST)
ok(not hay(fa, "C3D12 el mundo") and hay(av, "C3D12 el mundo «principal» lleva `nota_camara`"), "m535: en un TRABAJO anterior es aviso")
fa, av = revisar(lambda g: g["mundo"].update(notas="mirar desde el sur"))
ok(not hay(fa + av, "C3D12 el mundo"), "m535: `notas` es texto libre del director")

# ---- m504, m506: lo que no se verificó no se dice
fa, _ = revisar(lambda g: g["escenas"][2].update(texto=g["escenas"][2]["texto"] + " Nunca se ha publicado por qué."))
ok(hay(fa, "H37 escena 3 (voz)"), "m504: el veto H37 muerde en la voz de un guion 3D: %s" % fa)
fa, _ = revisar(lambda g: g["escenas"][3].update(final="La causa sigue en disputa."))
ok(hay(fa, "H37 escena 4 (final)"), "m506: un cierre que declara una disputa sin hecho verificado falla")
fa, av = revisar(lambda g: g["escenas"][3].update(final="La causa sigue en disputa."), st=ST)
ok(not hay(fa, "H37") and hay(av, "H37 escena 4 (final)"), "m504: en un TRABAJO anterior, el veto es aviso")
fa, _ = revisar(lambda g: g["caption"].update(facebook=g["caption"]["facebook"] + " Aún no se sabe cuántos murieron."))
ok(hay(fa, "H37 caption.facebook"), "m504: el veto también mira los captions")
fa, _ = revisar(lambda g: g["escenas"][1].update(hechos=["nada-h99"]))
ok(hay(fa, "V2 escena 2: `hechos` nada-h99"), "m504: un hecho que no está verificado no se ancla")
fa, _ = revisar(lambda g: g["escenas"][1].update(hechos=["dias-h01-n1"]))
ok(not hay(fa, "`hechos`"), "m504: una cifra o un hecho verificado sí se ancla: %s" % [x for x in fa if "hechos" in x])
ok(not hay(V3.revisar_guion(G, ST_N, T0)[0], "H37"), "el fixture no declara nada sin verificar")

# ---- m488, m495: el caption con respaldo
fa, _ = revisar(lambda g: g["caption"].update(tiktok=g["caption"]["tiktok"] + " Murieron 999 personas."))
ok(hay(fa, "V2 caption.tiktok: números sin respaldo: 999"), "m488: un número del caption sin cifra verificada falla: %s" % [x for x in fa if "caption" in x])
fa, _ = revisar(lambda g: g["caption"].update(tiktok=g["caption"]["tiktok"] + " El cráter medía 30 m en la zona 2."))
ok(hay(fa, "30 metros") or hay(fa, "números sin respaldo: 30"), "m488: «30 m» se lee como metros (no como millones) y pide respaldo: %s" % [x for x in fa if "caption" in x])
fa, av = revisar(lambda g: None)
ok(not hay(fa, "V2 caption"), "el caption del fixture tiene todos sus números respaldados: %s" % [x for x in fa if "caption" in x])
fa, av = revisar(lambda g: g["caption"].update(instagram="El terremoto de 1976 en Guatemala. La magnitud es de 7.5.\n#Guatemala"))
ok(hay(av, "V5 caption.instagram: «7.5» es un dato de"), "m488: una cifra de otro periodo en presente y sin año se avisa: %s" % [x for x in av if "caption" in x])
T4 = trabajo("cierres")
V3.escribir(os.path.join(T4, "cierres.json"), {"candidatos": [{"id": "c1", "final": G["escenas"][-1]["final"]}, {"id": "c2", "final": "El corte cede y nadie lo mira."}]})
g4 = copy.deepcopy(G)
g4["caption"]["facebook"] += "\nEl corte cede y nadie lo mira."
_, av, _ = V3.revisar_guion(g4, ST_N, T4)
ok(hay(av, "V5 caption.facebook termina con el cierre c2"), "m495: el caption con el `final` de un cierre no elegido se avisa: %s" % [x for x in av if "caption" in x])

# ---- m524: una cifra en disputa entra marcada y solo sale declarada, con fuente y atribuida en la voz
cif = {"id": "x-c1", "texto": "aumento de 11 %", "valor": 11, "unidad": "%", "estado": "en_disputa",
       "fuentes": [{"url": "https://a.gt/1", "cita": "aumentó 11 %"}, {"url": "https://b.gt/2", "cita": "cerca de 7 %"}]}
c, por = V3.cifra_de_historia(cif)
ok(c and c.get("en_disputa") is True and c["veredicto"] == "verificada", "m524: en disputa con dos fuentes entra marcada: %s %s" % (c, por))
c, por = V3.cifra_de_historia(dict(cif, fuentes=cif["fuentes"][:1]))
ok(c is None and "dos fuentes" in (por or ""), "m524: en disputa con una sola fuente no entra")
datos = leer(os.path.join(FIX, "datos.json"))
for d in datos["cifras"]:
    if d["id"] == "dias-h01-n1":
        d["en_disputa"] = True
T5 = trabajo("disputa", datos=datos)
fa, _, _ = V3.revisar_guion(G, ST_N, T5)
ok(hay(fa, "está en disputa (dias-h01-n1): decláralo") and hay(fa, "la voz de la escena la atribuye"), "m524: sin declarar ni atribuir, falla: %s" % [x for x in fa if "disputa" in x])
g5 = copy.deepcopy(G)
g5["escenas"][1]["cifras"][0]["disputa"] = True
g5["escenas"][1]["texto"] = "El terremoto empezó aquí, cerca de Los Amates. Según el USGS, fue de magnitud 7.5."
g5["narracion"] = g5["narracion"].replace("Fue de magnitud 7.5.", "Según el USGS, fue de magnitud 7.5.")
fa, av, _ = V3.revisar_guion(g5, ST_N, T5)
ok(not hay(fa, "disputa") and not hay(av, "es de una sola fuente: su fuente va en pantalla"), "m524: declarada, con fuente y atribuida, pasa sin el aviso de atribución: %s" % [x for x in fa + av if "disputa" in x or "atribuye" in x])
fa, _ = revisar(lambda g: g["escenas"][1]["cifras"][0].update(disputa=True))
ok(hay(fa, "`disputa: true`"), "m524: `disputa: true` sobre una cifra que no lo está, falla")
# m474: un rango [min, max] respalda sus dos extremos
datos = leer(os.path.join(FIX, "datos.json"))
datos["cifras"].append({"id": "x-r1", "veredicto": "verificada", "valor_final": [1.3, 1.7], "unidad": "millones de vehículos", "url": "https://x.gt", "cita": "entre 1.3 y 1.7 millones"})
T6 = trabajo("rango", datos=datos)
vals = [v for v, _ in V3.cifras_ok(T6)[0]]
ok(1.3 in vals and 1.7 in vals, "m474: los dos extremos de un rango respaldan (%s)" % vals)

# ---- m486, m507, m518: preparar --dominio-propio escribe la lista en video3d.json y un preparar repetido no la borra
import historia as HI  # noqa: E402
T8 = os.path.join(TMP, "propios")


def preparar(**kw):
    return callado(V3.cmd_preparar, argparse.Namespace(**dict(dict(slug="olai-propios", tema="prueba", desde=None, paleta="obsidiana", musica_tema=None,
                                                                   duracion=60, trabajo=T8, dominio_propio=None), **kw)))


rc, sal = preparar(dominio_propio=["https://www.EEGSA.com/informe", "agies.org"])
ok(rc == 0 and leer(os.path.join(T8, "video3d.json")).get("dominios_propios") == ["eegsa.com", "agies.org"], "m507: preparar --dominio-propio: %s" % sal[-200:])
rc, sal = preparar()
ok(rc == 0 and HI.dominios_video3d(T8) == ["eegsa.com", "agies.org"], "m507: un preparar repetido conserva los dominios propios y historia.py los lee")
rc, sal = preparar(dominio_propio=["no es un dominio"])
ok(rc == 1, "m507: un --dominio-propio que no es un dominio se rechaza")
# ---- m473, m493: un geodato de un set propio respalda una estimación con su cálculo; OSM nunca es fuente
geo = {"id": "g-c1", "texto": "48.5 km", "valor": 48.5, "unidad": "km", "estado": "una_fuente", "tipo_hecho": "estimacion",
       "calculo": "del Palacio al punto más cercano de la CA-2 en calles.json", "fuentes": [{"archivo": "design/sets3d/capital/calles.json", "medio": "set capital"}]}
c, por = V3.cifra_de_historia(geo)
ok(c and c["veredicto"] == "verificada" and c.get("geodato") is True and c["una_fuente"] is True and "calles.json" in c["url"], "m473: el geodato con cálculo entra como una_fuente: %s %s" % (c, por))
ok(V3.cifra_de_historia(dict(geo, calculo=""))[0] is None, "m473: un geodato sin `calculo` no entra")
ok(V3.cifra_de_historia(dict(geo, tipo_hecho="acto"))[0] is None, "m473: un geodato solo respalda una estimación")
ok(V3.no_cuenta({"url": "https://nominatim.openstreetmap.org/search?q=puente", "cita": "x"}) and not V3.no_cuenta({"url": "https://www.ine.gob.gt/x", "cita": "x"}),
   "m493: Nominatim/Overpass/OSM nunca cuentan como fuente")

# ---- m542: una clave de pieza de mundo con `dice` se ancla a la voz; aplicar toca piezas de mundo
loc0 = V3.revisar_guion(G, ST, T0)[2]
tl0, _, _ = V3.linea_de_tiempo(T0, loc0, False)
por_n0 = {x["n"]: x for x in tl0}
g9 = copy.deepcopy(G)
g9["mundo"]["piezas"].append({"id": "centro-ciclon", "tipo": "ciclon", "claves": [{"t": 0.0, "en": [-89.1, 15.3], "kt": 80},
                                                                                  {"t": 1.0, "dice": "cerca de Los Amates", "en": [-89.2, 15.3], "kt": 70}]})
ga = V3.anclar_piezas(g9, por_n0)
k1 = ga["mundo"]["piezas"][-1]["claves"][1]
x2 = por_n0[2]
pos = V3.buscar(x2["habladas"], "cerca de Los Amates")
ok("dice" not in k1 and abs(k1["t"] - V3.cuadro(x2["off"] + x2["habladas"][pos[0]]["start"])) < 1e-6 and g9["mundo"]["piezas"][-1]["claves"][1]["t"] == 1.0,
   "m542: la clave con `dice` toma el segundo en que la voz lo dice y el guion no se toca (%s)" % k1)
ok(V3.anclar_piezas(G, por_n0) is G, "m542: sin claves con `dice`, el guion pasa tal cual")
fa9 = V3.revisar_guion(g9, ST, T0)[0]
ok(not hay(fa9, "C3D2 mundo"), "m542: un `dice` que una escena del mundo dice pasa C3D2: %s" % [x for x in fa9 if "C3D2 mundo" in x])
g9["mundo"]["piezas"][-1]["claves"][1]["dice"] = "una frase que nadie dice"
ok(hay(V3.revisar_guion(g9, ST, T0)[0], "C3D2 mundo «principal», pieza «centro-ciclon», claves[1]"), "m542: un `dice` que ninguna escena dice falla C3D2")
T9 = trabajo("pieza")
v3("guion", T9, "--check")
p0 = leer(os.path.join(T9, "guion.json"))["mundo"]["piezas"][0]
rc, sal = aplicar(T9, elemento="mundo.%s" % p0["id"], set=["puntos:0=%s" % json.dumps(p0["puntos"][0])])
g9b = leer(os.path.join(T9, "guion.json"))
ok(rc == 0 and g9b["ajustes"][-1]["elemento"] == "mundo.%s" % p0["id"] and "puntos:0" in g9b["ajustes"][-1]["cambios"], "m542: aplicar sobre una pieza de mundo, con rastro: %s" % sal[-300:])
rc, sal = aplicar(T9, elemento="mundo.%s" % p0["id"], set=["puntos:0=[999, 999]"])
ok(rc == 1 and leer(os.path.join(T9, "guion.json"))["mundo"]["piezas"][0]["puntos"][0] == p0["puntos"][0], "m542: un ajuste de pieza que rompe los gates se deshace: %s" % sal[-200:])
rc, sal = aplicar(T9, elemento="mundo.no-existe", set=["x=1"])
ok(rc == 1, "m542: una pieza que no existe se rechaza")

# ---- m491: la voz habla de mujeres y las figuras son `persona`
def con_personas(g):
    g["escenas"][2]["texto"] = "Y 6 de cada 10 muertos estaban lejos del epicentro: en Chimaltenango, donde las comadronas atendían."
    g["mundo"]["piezas"].append({"id": "gente", "tipo": "actor", "objeto": "persona"})
_, av = revisar(con_personas)
ok(hay(av, "3C13 escena 3"), "m491: comadronas en la voz y `persona` en el mundo: aviso 3C13: %s" % [x for x in av if "3C13" in x])

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("[ola I · /video-3d] %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
