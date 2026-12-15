#!/usr/bin/env python3
"""Pruebas sin red ni render de /noticia-express (scripts/express.py): los gates NX1–NX9 con sus negativos. El hecho,
las fuentes y las cifras son SINTÉTICOS (no son noticias reales). Salida: 0 ok · 1 falla."""
import copy
import json
import os
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
os.environ["EXPRESS_AHORA"] = "2026-03-10T15:30"
import express as NX  # noqa: E402

BASE = os.path.join(RAIZ, "sesiones", "_prueba_express")
FALLAS = []


def ok(cond, que):
    print(("ok    " if cond else "FALLA ") + que)
    if not cond:
        FALLAS.append(que)


def salta(codigo, fallas, trozo=""):
    return any(x.startswith(codigo) and trozo in x for x in fallas)


def fuente(t, dominio, nombre, texto, fecha="2026-03-10"):
    """Una página «leída»: su texto guardado en el TRABAJO y la fuente que la cita."""
    ruta = os.path.join(t, "fuentes", nombre + ".txt")
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        f.write(texto + "\n")
    return {"medio": dominio, "url": "https://%s/%s" % (dominio, nombre), "archivo": os.path.relpath(ruta, RAIZ), "cita": texto, "fecha": fecha}


def trabajo(nombre):
    t = os.path.join(BASE, nombre)
    shutil.rmtree(t, ignore_errors=True)
    os.makedirs(t)
    ins = fuente(t, "insivumeh.gob.gt", "boletin", "Se registro un sismo de magnitud 5.8 a las 13:42 horas con epicentro frente a la costa de Escuintla")
    usgs = fuente(t, "earthquake.usgs.gov", "evento", "M 6.0 - 40 km south of Puerto San Jose, Guatemala, depth 62 km")
    con = fuente(t, "conred.gob.gt", "informativo", "Hasta las 15:00 horas se reportan 12 viviendas con danos leves en Escuintla y ninguna persona fallecida")
    pl = fuente(t, "prensalibre.com", "nota-pl", "Vecinos de Escuintla evacuaron dos escuelas tras el temblor de este martes por la tarde")
    s5 = fuente(t, "soy502.com", "nota-s5", "Dos escuelas de Escuintla fueron evacuadas despues del sismo de este martes, informaron los bomberos")
    v = {"eje": "nx", "hechos": [
        {"id": "nx-h01", "fecha": "2026-03-10", "precision": "dia", "texto": "Un sismo sacudió Guatemala a las 13:42 con epicentro frente a la costa de Escuintla",
         "estado": "una_fuente", "tipo_hecho": "acto", "fuentes": [ins]},
        {"id": "nx-h02", "fecha": "2026-03-10", "precision": "dia", "texto": "Dos escuelas de Escuintla fueron evacuadas", "estado": "confirmado",
         "tipo_hecho": "acto", "fuentes": [pl, s5]},
        {"id": "nx-h03", "fecha": "2026-03-10", "precision": "dia", "texto": "Vecinos evacuaron dos escuelas", "estado": "una_fuente",
         "tipo_hecho": "acto", "fuentes": [pl]}],
        "cifras": [
        {"id": "nx-c01", "texto": "magnitud del sismo según INSIVUMEH", "valor": 5.8, "unidad": "magnitud", "anio": 2026, "estado": "una_fuente", "fuentes": [ins]},
        {"id": "nx-c02", "texto": "magnitud del sismo según el USGS", "valor": 6.0, "unidad": "magnitud", "anio": 2026, "estado": "una_fuente",
         "preliminar": True, "corte": "2026-03-10T14:10", "fuentes": [usgs]},
        {"id": "nx-c03", "texto": "viviendas con daños leves", "valor": 12, "unidad": "viviendas", "anio": 2026, "estado": "una_fuente",
         "preliminar": True, "corte": "2026-03-10T15:00", "fuentes": [con]}]}
    with open(os.path.join(t, "verificacion_nx.json"), "w", encoding="utf-8") as f:
        json.dump(v, f, ensure_ascii=False)
    E = {"tipo": "sismo", "que": "Un sismo de magnitud 5.8 sacudió el sur de Guatemala", "cuando": "2026-03-10T13:42",
         "donde": {"nombre": "frente a la costa de Escuintla", "depto": "Escuintla", "lon": -90.8, "lat": 13.6}, "central": "nx-h01",
         "personas": [], "inicio": "2026-03-10T15:05"}
    with open(os.path.join(t, "evento.json"), "w", encoding="utf-8") as f:
        json.dump(E, f, ensure_ascii=False)
    return t, v, E


def guardar(t, v=None, E=None):
    if v is not None:
        with open(os.path.join(t, "verificacion_nx.json"), "w", encoding="utf-8") as f:
            json.dump(v, f, ensure_ascii=False)
    if E is not None:
        with open(os.path.join(t, "evento.json"), "w", encoding="utf-8") as f:
            json.dump(E, f, ensure_ascii=False)


GUION = {
    "plantilla": "prueba", "aviso": "Esquema · datos preliminares 15:00", "corte_dice": "hasta las tres de la tarde",
    "mundos": {"casas": {"escala": "esquema", "piezas": [{"id": "lote", "tipo": "casaconfinada"}]},
               "pais": {"escala": "pais", "piezas": [{"id": "f", "tipo": "falla"}]}},
    "escenas": [
        {"n": 1, "tipo": "gancho", "mundo": "casas", "texto": "A la una y cuarenta y dos de la tarde tembló en Guatemala.", "hechos": ["nx-h01"],
         "eventos": [{"tipo": "sacudircasas", "pieza": "lote"}]},
        {"n": 2, "tipo": "escena", "mundo": "pais", "texto": "INSIVUMEH lo midió en cinco punto ocho frente a la costa de Escuintla.",
         "cifras": [{"dice": "cinco punto ocho", "valor": "5.8", "rotulo": "magnitud", "cifra": "nx-c01", "fuente": "INSIVUMEH"}],
         "eventos": [{"tipo": "onda", "pieza": "f"}]},
        {"n": 3, "tipo": "escena", "mundo": "casas", "texto": "Según CONRED, hasta las tres de la tarde hay doce viviendas con daños leves.",
         "cifras": [{"dice": "doce viviendas", "valor": "12", "rotulo": "viviendas con daños", "cifra": "nx-c03", "fuente": "CONRED · preliminar 15:00"}]},
        {"n": 4, "tipo": "cierre", "mundo": "casas", "texto": "Dos escuelas de Escuintla fueron evacuadas.", "hechos": ["nx-h02"], "final": "Revisa tu casa antes de volver a entrar."}],
    "caption": {"tiktok": "Tembló en Guatemala. Datos a las 15:00 del 10 de marzo.", "instagram": "Sismo en Guatemala · datos a las 15:00.",
                "facebook": "Datos a las 15:00.", "shorts": "Tembló en Guatemala\n#Shorts · datos a las 15:00"}}


def textos(g):
    out = [("escena %s" % e["n"], e.get("texto"), e["n"]) for e in g["escenas"]]
    out += [("escena %s · final" % e["n"], e.get("final"), e["n"]) for e in g["escenas"] if e.get("final")]
    out += [("caption.%s" % k, v, None) for k, v in (g.get("caption") or {}).items()]
    return out


def main():
    shutil.rmtree(BASE, ignore_errors=True)
    plant = os.path.join(BASE, "_plantillas")
    os.makedirs(plant)
    with open(os.path.join(plant, "prueba.json"), "w", encoding="utf-8") as f:
        json.dump({"tipo": "sismo", "admitida": True, "vocabulario": ["casaconfinada", "sacudircasas", "falla", "onda"], "guion": {"mundos": {"casas": {}}}}, f)
    with open(os.path.join(plant, "verde.json"), "w", encoding="utf-8") as f:
        json.dump({"tipo": "sismo", "admitida": False, "vocabulario": ["casaconfinada", "sacudircasas", "falla", "onda"]}, f)
    NX.PLANTILLAS = plant

    # ---------- los datos: evento --check ----------
    t, v, E = trabajo("sismo")
    f, a, R = NX.revisar_evento(t)
    ok(not f, "el sismo de prueba pasa NX1–NX6: %s" % f[:3])
    ok(R["nx-h01"]["oficial"] and len(R["nx-h02"]["grupos"]) == 2, "el respaldo distingue la fuente oficial y los dos grupos de prensa")
    ok(NX.formas_de_hora("2026-03-10T15:00")[0] == "las tres" and NX.formas_de_hora("2026-03-10T13:05")[0] == "la una", "la hora de corte en palabras")

    E2 = dict(E, cuando="2026-03-07T13:42")
    guardar(t, E=E2)
    ok(salta("NX1", NX.revisar_evento(t)[0], "ya no es express"), "NX1: un hecho de hace 3 días ya no es express")
    guardar(t, E=dict(E, cuando="2026-03-10"))
    ok(salta("NX1", NX.revisar_evento(t)[0], "tiene hora"), "NX1: `cuando` sin hora falla")
    guardar(t, E=dict(E, tipo="rumor"))
    ok(salta("NX1", NX.revisar_evento(t)[0], "evento.tipo"), "NX1: un tipo que no existe falla")
    v2 = copy.deepcopy(v)
    for x in v2["hechos"] + v2["cifras"]:
        for fu in x["fuentes"]:
            fu["fecha"] = "2026-02-01"
    guardar(t, v=v2, E=E)
    ok(salta("NX1", NX.revisar_evento(t)[0], "ninguna fuente"), "NX1: sin una fuente del día del hecho o del anterior, falla")

    guardar(t, v=v, E=dict(E, central="nx-h03"))
    ok(salta("NX2", NX.revisar_evento(t)[0], "una sola fuente y no es oficial"), "NX2: el hecho central con un solo medio no alcanza")
    guardar(t, E=dict(E, central="nx-h02"))
    ok(not salta("NX2", NX.revisar_evento(t)[0]), "NX2: el hecho central con dos medios de grupos distintos pasa")
    v2 = copy.deepcopy(v)
    gv = fuente(t, "guatevision.com", "nota-gv", "Dos escuelas de Escuintla fueron evacuadas por el sismo de este martes en la tarde")
    v2["hechos"][1]["fuentes"] = [v["hechos"][1]["fuentes"][0], gv]
    guardar(t, v=v2, E=E)
    ok(salta("NX2", NX.revisar_evento(t)[0], "un solo grupo"), "NX2: Prensa Libre y Guatevisión son el mismo grupo: no confirman")
    v2 = copy.deepcopy(v)
    v2["hechos"][0]["fuentes"][0]["cita"] = "Se registro un sismo de magnitud 9.9 que nadie publico en ninguna parte"
    guardar(t, v=v2)
    ok(salta("H2", NX.revisar_evento(t)[0]) and salta("NX2", NX.revisar_evento(t)[0], "ninguna de sus fuentes cuenta"), "H2/NX2: una cita que no está en el texto guardado no sostiene nada")
    guardar(t, v=v, E=dict(E, central=None))
    ok(salta("NX2", NX.revisar_evento(t)[0], "evento.central"), "NX2: sin hecho central no hay video")

    v2 = copy.deepcopy(v)
    del v2["cifras"][2]["corte"]
    guardar(t, v=v2, E=E)
    ok(salta("NX3", NX.revisar_evento(t)[0], "lleva `corte`"), "NX3: un dato preliminar sin hora de corte falla")
    v2["cifras"][2]["corte"] = "2026-03-10T18:00"
    guardar(t, v=v2)
    ok(salta("NX3", NX.revisar_evento(t)[0], "futuro"), "NX3: un corte en el futuro falla")
    v2["cifras"][2]["corte"] = "2026-03-10T09:00"
    guardar(t, v=v2)
    ok(salta("NX3", NX.revisar_evento(t)[0], "anterior al hecho"), "NX3: un corte anterior al hecho falla")

    v2 = copy.deepcopy(v)
    v2["cifras"][1].pop("preliminar")
    v2["cifras"][1].pop("corte")
    guardar(t, v=v2)
    ok(salta("NX5", NX.revisar_evento(t)[0], "no viene directo de insivumeh.gob.gt"), "NX5: la magnitud del USGS sin marcar como preliminar falla")

    guardar(t, v=v, E=dict(E, personas=[{"nombre": "Juana Ejemplo", "papel": "victima", "menor": False, "identidad": ["nx-h03"]}]))
    ok(salta("NX6", NX.revisar_evento(t)[0], "nombre de una víctima"), "NX6: una víctima nombrada por un solo medio no se nombra")
    guardar(t, E=dict(E, personas=[{"nombre": "Juana Ejemplo", "papel": "victima", "menor": False, "identidad": ["nx-h02"]}]))
    ok(not salta("NX6", NX.revisar_evento(t)[0]), "NX6: con dos medios de grupos distintos, la víctima adulta se puede nombrar")
    guardar(t, E=dict(E, personas=[{"nombre": "X", "papel": "testigo"}]))
    ok(salta("NX6", NX.revisar_evento(t)[0], "`papel`"), "NX6: un papel que no existe falla")

    # ---------- el guion: gates ----------
    guardar(t, v=v, E=E)
    f, _ = NX.gates(GUION, t, textos(GUION), 50)
    ok(not f, "el guion de prueba pasa NX3–NX9: %s" % f[:3])

    def con(cambio, estimado=50):
        g = copy.deepcopy(GUION)
        cambio(g)
        return NX.gates(g, t, textos(g), estimado)[0]
    ok(salta("NX3", con(lambda g: g.update(aviso="Esquema · no es un lugar real")), "`aviso`"), "NX3: sin el chip «Preliminar · HH:MM» en pantalla falla")
    ok(salta("NX3", con(lambda g: g.update(aviso="Esquema · datos preliminares 14:00")), "`aviso`"), "NX3: el chip con otra hora que la del último corte falla")
    ok(salta("NX3", con(lambda g: g.pop("corte_dice")), "`corte_dice`"), "NX3: la voz tiene que decir la hora de corte")
    ok(salta("NX3", con(lambda g: g.update(corte_dice="hasta las cinco de la tarde")), "`corte_dice`"), "NX3: `corte_dice` tiene que estar en la voz")
    ok(salta("NX3", con(lambda g: g["escenas"][2]["cifras"][0].update(fuente="CONRED")), "es preliminar"), "NX3: la cifra preliminar dice en pantalla de quién es y hasta cuándo")

    def una_fuente(g):
        g["escenas"][3]["hechos"] = ["nx-h03"]
    ok(salta("NX4", con(una_fuente)), "NX4: lo de un solo medio sin atribuir en la voz falla")

    def atribuido(g):
        una_fuente(g)
        g["escenas"][3]["texto"] = "Según Prensa Libre, vecinos evacuaron dos escuelas de Escuintla."
    ok(not salta("NX4", con(atribuido)), "NX4: atribuido en la voz, pasa")

    def usgs(g):
        g["escenas"][1]["texto"] = "Fue de magnitud seis frente a la costa de Escuintla."
        g["escenas"][1]["cifras"] = [{"dice": "magnitud seis", "valor": "6.0", "rotulo": "magnitud", "cifra": "nx-c02", "fuente": "USGS · preliminar 14:10"}]
    ok(salta("NX5", con(usgs), "no viene directo de INSIVUMEH"), "NX5: la magnitud del USGS dicha como propia falla")

    def dos(g):
        g["escenas"][1]["texto"] = "Fue de cinco punto ocho frente a la costa de Escuintla."   # la de INSIVUMEH, dicha como propia
        g["escenas"][2]["cifras"].append({"dice": "doce", "valor": "6.0", "rotulo": "magnitud USGS", "cifra": "nx-c02", "fuente": "USGS · preliminar 14:10"})
    ok(salta("NX5", con(dos), "no es la única"), "NX5: con dos magnitudes distintas, la de INSIVUMEH también se atribuye")

    def culpable(g):
        g["escenas"][3]["texto"] += " El asesino huyó."
    ok(salta("NX6", con(culpable), "sin sentencia firme"), "NX6: «asesino» sin sentencia firme falla")

    def morbo(g):
        g["caption"]["tiktok"] += " Hallaron un cuerpo decapitado."
    ok(salta("NX6", con(morbo), "morboso"), "NX6: el detalle morboso falla también en un caption")
    guardar(t, E=dict(E, personas=[{"nombre": "Pedrito Ejemplo", "papel": "victima", "menor": True}]))

    def menor(g):
        g["escenas"][3]["texto"] += " Entre los evacuados está Pedrito Ejemplo."
    ok(salta("NX6", con(menor), "no se nombra"), "NX6: un menor no se nombra")
    guardar(t, E=E)

    ok(salta("NX7", con(lambda g: None, estimado=70)) and salta("NX7", con(lambda g: None, estimado=30)), "NX7: 70 s y 30 s quedan fuera de 42–57")
    ok(salta("NX8", con(lambda g: g.pop("plantilla")), "`plantilla`"), "NX8: sin plantilla falla")
    ok(salta("NX8", con(lambda g: g.update(plantilla="verde")), "no está admitida"), "NX8: una plantilla sin admitir falla")
    ok(salta("NX8", con(lambda g: g["mundos"]["casas"]["piezas"].append({"id": "x", "tipo": "hidroelectrica"})), "no trae"), "NX8: una pieza fuera de la plantilla falla")
    guardar(t, E=dict(E, tipo="crimen"))
    ok(salta("NX8", con(lambda g: None), "es de sismo"), "NX8: la plantilla tiene que ser del tipo del hecho")
    guardar(t, E=dict(E, en_obra=True))
    ok(not salta("NX8", con(lambda g: g.pop("plantilla"))), "NX8: con `evento.en_obra` (se está haciendo la plantilla) solo avisa")
    # A MEDIDA (usuario, 2026-12-14): sin plantilla del tipo, el express se construye en la corrida; NX8 pasa a ser el tope de mundos
    guardar(t, E=dict(E, a_medida=True))
    ok(not salta("NX8", con(lambda g: g.pop("plantilla"))), "NX8 a medida: sin plantilla pasa (el mundo se construye en la corrida)")

    def cuatro(g):
        g.pop("plantilla")
        g["mundos"] = dict(g["mundos"], **{"extra%d" % i: copy.deepcopy(g["mundos"]["casas"]) for i in range(1, 5)})
        while len(g["mundos"]) > 4:
            g["mundos"].pop(sorted(g["mundos"])[-1])
    ok(salta("NX8", con(cuatro), "a lo más %d" % NX.MUNDOS_A_MEDIDA), "NX8 a medida: 4 mundos fallan (máximo 3)")

    def tres(g):
        cuatro(g)
        g["mundos"].pop(sorted(g["mundos"])[-1])
    ok(not salta("NX8", con(tres)), "NX8 a medida: 3 mundos pasan")
    ok(not salta("NX8", con(lambda g: (g.pop("plantilla"), g["mundos"]["casas"]["piezas"].append({"id": "x", "tipo": "hidroelectrica"})))),
       "NX8 a medida: una pieza de fuera de cualquier plantilla pasa (sin tope de piezas)")
    ok(salta("NX8", con(lambda g: g["mundos"]["casas"]["piezas"].append({"id": "x", "tipo": "hidroelectrica"})), "no trae"),
       "NX8: a medida, un guion que SÍ declara plantilla se sigue midiendo contra ella")
    ok(salta("NX7", con(lambda g: g.pop("plantilla"), estimado=70)), "NX7 a medida: la duración no se relaja")
    ok("politica" in NX.tipos_de(t), "a medida: el hecho puede ser de cualquier tipo de TIPOS_MESA")
    guardar(t, E=E)
    ok("politica" not in NX.tipos_de(t) and "sismo" in NX.tipos_de(t), "con plantilla: el 3D sigue en los tipos que pueden tenerla")
    ok(salta("NX8", con(lambda g: g.pop("plantilla")), "--a-medida"), "NX8: sin plantilla y sin `a_medida`, la falla dice las dos salidas")
    # el comando: --a-medida abre el tipo, lo anota en evento.json y en video3d.json (de ahí lo lee video3d.py)
    tc = os.path.join(BASE, "cli")
    os.makedirs(tc)
    with open(os.path.join(tc, "video3d.json"), "w", encoding="utf-8") as f:
        json.dump({"slug": "cli", "modo": "express"}, f)
    cmd = [sys.executable, os.path.join(RAIZ, "scripts", "express.py"), "evento", tc, "--tipo", "politica", "--que", "Un estudio pide retirar cabañas",
           "--cuando", "2026-03-10T13:42", "--donde", "volcán Acatenango"]
    r = subprocess.run(cmd, capture_output=True, text=True)
    ok(r.returncode == 2 and "--a-medida" in r.stderr, "evento --tipo politica en 3D sin --a-medida: uso incorrecto, y dice la salida")
    r = subprocess.run(cmd + ["--a-medida"], capture_output=True, text=True)
    ok(r.returncode == 0 and NX.evento(tc).get("a_medida") is True, "evento --a-medida anota `a_medida` en evento.json")
    ok(json.load(open(os.path.join(tc, "video3d.json"), encoding="utf-8")).get("a_medida") is True, "evento --a-medida lo anota también en video3d.json")
    for ruta_j in ("evento.json", "video3d.json"):   # tras un `sin_plantilla`: --a-medida sola, con el evento ya escrito
        d = json.load(open(os.path.join(tc, ruta_j), encoding="utf-8"))
        d.pop("a_medida")
        json.dump(d, open(os.path.join(tc, ruta_j), "w", encoding="utf-8"))
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "express.py"), "evento", tc, "--a-medida"], capture_output=True, text=True)
    ok(r.returncode == 0 and NX.evento(tc).get("a_medida") is True and NX.evento(tc).get("tipo") == "politica"
       and json.load(open(os.path.join(tc, "video3d.json"), encoding="utf-8")).get("a_medida") is True,
       "evento --a-medida sola pasa un TRABAJO ya anotado al camino sin plantilla, sin tocar lo demás: %s" % (r.stderr or r.stdout)[-200:])
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "express.py"), "reloj", tc], capture_output=True, text=True)
    ok("a medida" in r.stdout and "%d" % NX.A_MEDIDA_MIN in r.stdout, "reloj: a medida dice su referencia, no la meta de 45")
    import video3d as V3
    ok(V3.express_de_plantilla({"modo": "express"}) and not V3.express_de_plantilla({"modo": "express", "a_medida": True})
       and not V3.express_de_plantilla({"modo": None}), "video3d: solo el express de plantilla relaja los gates de calidad")
    ok(salta("NX9", con(lambda g: g["caption"].update(facebook="Tembló en Guatemala.")), "caption.facebook"), "NX9: cada caption dice la hora de corte")

    def danos(g):
        g["escenas"][2]["eventos"] = [{"tipo": "sacudircasas", "pieza": "lote", "danos": 0.7}]
        g["escenas"][2]["cifras"] = []
        g["escenas"][2]["texto"] = "Las casas se mecieron varios segundos."
    ok(salta("NX10", con(danos), "dibuja daños"), "NX10: dibujar casas dañadas sin un hecho que lo sostenga falla")

    def sin_danos(g):
        danos(g)
        g["escenas"][2]["eventos"][0]["danos"] = 0
    ok(not salta("NX10", con(sin_danos)), "NX10: con `danos: 0` (solo se mece) pasa")

    F, _ = NX.forma(t)
    ok(F and F["modo"] == "express" and "PRELIMINAR hasta 15:00" in NX.resumen(F), "forma: el resumen dice qué es preliminar y hasta cuándo")
    shutil.rmtree(BASE, ignore_errors=True)
    print("\n%d falla(s)" % len(FALLAS))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
