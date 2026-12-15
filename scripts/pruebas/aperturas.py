#!/usr/bin/env python3
"""Pruebas de la apertura del gancho (usuario, 2026-12-15: «el En Guatemala funciona muy bien, pero no podemos tener solo
uno»): el clasificador de scripts/aperturas.py contra ganchos reales del feed, R3 sin el veto a «En Guatemala…» y R14
con el prefijo, R16 (las 5 opciones abren distinto), R17 (la rotación solo avisa), R18 (la pregunta abierta: interrogativo,
respuesta verificada, pista en la escena 2 y pago en el último tercio), los formatos de apertura fija, la fecha de corte y
`metricas.py rendimiento --por apertura`. Sin red, sin render, sin tocar memoria/. Exit 0 ok · 1 falla."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import aperturas as AP  # noqa: E402
import metricas as MT  # noqa: E402
import video as VD  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)


def con(fallas, trozo):
    return any(trozo in x for x in fallas)


# ---------- 1. el clasificador, contra ganchos que ya salieron (memoria/, 2026-12-15) ----------
REALES = (
    ("en_guatemala", "En Guatemala, dos ríos entran al lago de Atitlán y ninguno sale al mar."),
    ("en_guatemala", "En Guatemala, los tractores aplanaron una ciudad maya para hacer colonias."),
    ("en_guatemala", "En Guatemala hay barriletes de veintidós metros que no están hechos para volar."),
    ("en_guatemala", "En Guatemala: en seis meses, más de ocho mil kilos de cocaína decomisada."),
    ("lugar", "En la capital de Guatemala, los pozos tienen que bajar cada vez más hondo."),
    ("lugar", "En una ladera de Huehuetenango, Guatemala, el café empieza como una cereza roja."),
    ("lugar", "Bajo una ladera de Guatemala hay agua líquida de hasta 290 grados."),
    ("lugar", "Por la Reforma de Guatemala no pasaban carros: pasaban carruajes."),
    ("lugar", "Donde hoy está Cayalá, en Guatemala, el satélite veía árboles."),
    ("lugar", "En la Calzada Roosevelt pusieron pasos a desnivel."),
    ("deictico", "Así bajó el volcán de Fuego por esta barranca de Guatemala."),
    ("deictico", "Mira cómo se apaga, año por año, el área protegida más grande de Guatemala."),
    ("deictico", "Este lago de Alta Verapaz mueve la mayor hidroeléctrica de Guatemala."),
    ("condicional", "Si Guatemala fuera un pueblo de cien casas, más de la mitad cocinaría con leña."),
    ("condicional", "Si el Volcán de Agua soltara su ladera, Guatemala vería bajar un río de lodo."),
    ("pregunta", "¿Sabías que el cofundador de Duolingo es guatemalteco?"),
    ("sujeto", "La Cajita Feliz tiene dos creadores."),
    ("sujeto", "Guatemala compró un líquido para salvar el lago de Amatitlán."),
    ("sujeto", "A La Línea no la destapó una denuncia. La destapó una llamada grabada en Guatemala."),
    ("sujeto", "Bancafé, un banco de Guatemala, dejó bienes al caer. ¿Quién cobra primero?"),
    ("sujeto", "Casi todos los volcanes de Guatemala están en una sola fila."),
    ("sujeto", "Pavón, en Guatemala, era para novecientos sesenta presos."),
)
for esperado, texto in REALES:
    ok(AP.apertura_de(texto) == esperado, "apertura_de(«%s») = %s; se esperaba %s" % (texto[:50], AP.apertura_de(texto), esperado))
NUEVAS = (
    ("por_que", "¿Por qué la zona 20 de Guatemala no existe?"),
    ("por_que", "¿Por qué en Guatemala se le dice «chapín» a la gente?"),
    ("pregunta", "¿Quién decide cuánto cuesta el gas en Guatemala?"),
    ("pregunta", "¿De dónde viene el nombre de Guatemala?"),
    ("tu", "Si vives en la capital de Guatemala, tu agua sube de un pozo."),
    ("tu", "Tu recibo de luz en Guatemala paga un lago."),
    ("tu", "Imagina tu cuarto, hecho para uno, con tres personas adentro."),
    ("condicional", "Si los ríos de Guatemala hablaran, dirían dónde se pierde el agua."),
    # una fecha o un conector no son un lugar
    ("sujeto", "En 1976, un terremoto despertó a Guatemala."),
    ("sujeto", "En mayo de dos mil quince cayó La Línea en Guatemala."),
    ("sujeto", "Por eso el conteo de Guatemala no cierra."),
    ("sujeto", "Entre 2015 y 2020 cayeron tres bancos de Guatemala."),
)
for esperado, texto in NUEVAS:
    ok(AP.apertura_de(texto) == esperado, "apertura_de(«%s») = %s; se esperaba %s" % (texto[:50], AP.apertura_de(texto), esperado))
for k in AP.APERTURAS:
    ok(AP.apertura_de(AP.EJEMPLO[k]) == k, "el ejemplo del catálogo de «%s» no se clasifica como tal" % k)
    ok(k in AP.ROTULO, "«%s» sin rótulo" % k)
ok(AP.apertura_de("") is None and AP.apertura_de(None) is None, "sin texto no hay apertura")
ok(AP.pregunta_abierta("¿Por qué la zona 20 no existe?") and AP.pregunta_abierta("¿De dónde viene el nombre?")
   and AP.pregunta_abierta("¿A quién le paga Guatemala la luz?"), "un interrogativo (con su preposición) abre una pregunta abierta")
ok(not AP.pregunta_abierta("¿Sabías que el cofundador es guatemalteco?") and not AP.pregunta_abierta("¿Es cierto que la zona 20 no existe?")
   and not AP.pregunta_abierta("¿Te has preguntado por qué?") and not AP.pregunta_abierta("La zona 20 no existe. ¿Por qué?"),
   "ni sí/no, ni «¿Sabías…?», ni una pregunta al final son una pregunta abierta que ABRE")

# ---------- 2. R17: la racha (solo aviso) ----------
ok(AP.racha(["sujeto", "en_guatemala", "en_guatemala"]) == 2 and AP.racha([]) == 0 and AP.racha(["lugar"]) == 1, "racha")
ok(AP.repite("en_guatemala", ["sujeto", "en_guatemala", "en_guatemala"]) == "sería la 3.ª seguida", "dos seguidas: la tercera repite")
ok(AP.repite("en_guatemala", ["en_guatemala", "sujeto", "en_guatemala", "lugar", "en_guatemala"]) == "sería la 4.ª de las últimas 6",
   "tres de las cinco anteriores: la cuarta de seis repite")
ok(AP.repite("por_que", ["en_guatemala", "en_guatemala"]) is None and AP.repite("sujeto", []) is None
   and AP.repite("en_guatemala", ["en_guatemala", "sujeto"]) is None, "otra apertura, un feed vacío o una sola seguida no repiten")

# ---------- 3. R3 ya no veta «En Guatemala…» y R14 mira después del prefijo ----------
ok(not VD.APERTURAS_PROHIBIDAS.match("En Guatemala, dos ríos entran al lago de Atitlán."), "R3 ya no veta «En Guatemala, …»")
for mala in ("Según el INE, hay más motos que bebés.", "El Ministerio de Salud reportó 1,911 casos.", "En este video te cuento.",
             "Hoy les cuento lo que pasó."):
    ok(VD.APERTURAS_PROHIBIDAS.match(mala), "R3 sigue vetando «%s»" % mala)
f = VD.reglas_r14("Niñas embarazadas", "1,911 casos en 2025", "En Guatemala, 1,911 niñas quedaron embarazadas.", "En Guatemala, 1,911 niñas quedaron embarazadas.")
ok(con(f, "R14 la voz abre con la cifra"), "«En Guatemala, 1,911…» sigue fallando R14 (la cifra antes del sujeto): %s" % f)
f = VD.reglas_r14("Niñas embarazadas", "1,911 casos en 2025", "En Guatemala, las niñas embarazadas fueron 1,911.", "En Guatemala, las niñas embarazadas fueron 1,911.")
ok(not f, "«En Guatemala, las niñas… 1,911» pasa R14: %s" % f)
f = VD.reglas_r14("Zona 20", "¿por qué no existe?", "¿Te has preguntado por qué no existe la zona 20?", "¿Te has preguntado por qué no existe la zona 20?")
ok(con(f, "fórmula genérica"), "«¿Te has preguntado…?» es una fórmula genérica (R14): %s" % f)


# ---------- 4. R16: las 5 opciones abren distinto ----------
def cand(cid, texto, familia="contraste", pantalla="Zona 20", linea="en la capital de Guatemala", **mas):
    return dict({"id": cid, "familia": familia, "texto": texto, "pantalla": pantalla, "linea": linea}, **mas)


RESPALDO = {"zon-c01": "verificada", "zon-h02": "en_disputa", "zon-h03": "una_fuente"}
RESP = {"dato": "zon-c01", "texto": "El plan de 1952 numeró en espiral y dejó números sin usar."}
BUENOS = [
    cand("g1", "En Guatemala, la capital tiene zona 25 pero no zona 20."),
    cand("g2", "¿Por qué la zona 20 de Guatemala no existe?", "misterio", linea="¿por qué no existe?", respuesta=RESP),
    cand("g3", "La Ciudad de Guatemala llega a la zona 25 y le faltan tres.", "paradoja"),
    cand("g4", "Así se numeraron las zonas de la capital de Guatemala.", "resultado"),
    cand("g5", "En el mapa de la capital de Guatemala falta la zona 20.", "lugar"),
]
f, av, info = VD.reglas_apertura(BUENOS, respaldo=RESPALDO)
ok(not f and not av, "cinco opciones con cinco aperturas, una «En Guatemala» y una pregunta con respuesta pasan: %s %s" % (f, av))
ok([info[c["id"]]["apertura"] for c in BUENOS] == ["en_guatemala", "por_que", "sujeto", "deictico", "lugar"], "info trae la apertura de cada candidato: %s" % info)

todos_eg = [cand("g%d" % k, "En Guatemala, %s." % t) for k, t in enumerate(
    ("la capital tiene zona 25", "falta la zona 20", "las zonas van en espiral", "hay 22 zonas", "el mapa salta números"), 1)]
f, _, _ = VD.reglas_apertura(todos_eg, respaldo=RESPALDO)
ok(con(f, "R16") and con(f, "aperturas distintas"), "cinco «En Guatemala» fallan R16 por variedad: %s" % f)
ok(con(f, "R16") and con(f, "pregunta abierta"), "cinco «En Guatemala» fallan R16 por no traer una pregunta: %s" % f)

sin_eg = [dict(c) for c in BUENOS]
sin_eg[0]["texto"] = "Bajo la capital de Guatemala hay una zona que no existe."
f, _, _ = VD.reglas_apertura(sin_eg, respaldo=RESPALDO)
ok(con(f, "R16") and con(f, "«En Guatemala, …»"), "sin ninguna «En Guatemala» falla R16: %s" % f)
f, _, _ = VD.reglas_apertura(sin_eg, respaldo=RESPALDO, pide=("pregunta",))
ok(not f, "un flujo que no pide «En Guatemala» (/explica: el ancla es la moneda) pasa sin ella: %s" % f)

sin_q = [dict(c) for c in BUENOS]
sin_q[1] = cand("g2", "Si la capital de Guatemala tuviera zona 20, serían 23.", "misterio")
f, _, _ = VD.reglas_apertura(sin_q, respaldo=RESPALDO)
ok(con(f, "pregunta abierta"), "sin pregunta abierta falla R16: %s" % f)
f, _, _ = VD.reglas_apertura(sin_q, respaldo=RESPALDO, sin_pregunta="el digesto no trae un porqué verificado")
ok(not f, "`sin_pregunta` con su razón deja pasar sin pregunta: %s" % f)
f, _, _ = VD.reglas_apertura(sin_q, respaldo=RESPALDO, sin_pregunta="no")
ok(con(f, "sin_pregunta"), "`sin_pregunta` sin una razón de verdad no vale: %s" % f)
f, _, _ = VD.reglas_apertura(sin_q, respaldo=RESPALDO, pide=("en_guatemala",))
ok(not f, "un flujo de una sola parada (express, /congreso) no pide la pregunta: %s" % f)

# la familia `pregunta` (la que se contesta en el mismo gancho, R8) no es la pregunta abierta
cerrada = [dict(c) for c in BUENOS]
cerrada[1] = cand("g2", "¿Cuántas zonas tiene la capital de Guatemala? Son 22.", "pregunta", linea="¿cuántas zonas tiene?")
f, _, info = VD.reglas_apertura(cerrada, respaldo=RESPALDO)
ok(con(f, "pregunta abierta") and not con(f, "R18"), "la familia pregunta (cerrada, R8) no cuenta como pregunta abierta ni lleva R18: %s" % f)

# el gancho que dicta el usuario no cuenta para la variedad
con_gu = BUENOS + [cand(VD.GANCHO_USUARIO, "En Guatemala, mi zona no existe.")]
f, _, info = VD.reglas_apertura(con_gu, respaldo=RESPALDO)
ok(not f and info[VD.GANCHO_USUARIO]["apertura"] == "en_guatemala", "«gu» no cuenta para R16 y lleva su apertura: %s" % f)
cuatro = BUENOS[:4]
f, _, _ = VD.reglas_apertura(cuatro, respaldo=RESPALDO)
ok(not f, "con 4 candidatos, 4 aperturas distintas bastan: %s" % f)

# ---------- 5. R17: avisa y no tumba ----------
f, av, info = VD.reglas_apertura(BUENOS, recientes=["sujeto", "en_guatemala", "en_guatemala"], respaldo=RESPALDO)
ok(not f, "R17 nunca es falla: %s" % f)
ok(len(av) == 1 and av[0].startswith("g1: R17") and "3.ª seguida" in av[0], "R17 avisa en el candidato que repite: %s" % av)
ok(info["g1"]["repite"] == "sería la 3.ª seguida" and info["g2"]["repite"] is None, "info trae «repite» por candidato: %s" % info)

# ---------- 6. R18: la pregunta abierta ----------
def con_pregunta(**cambios):
    cs = [dict(c) for c in BUENOS]
    cs[1] = dict(cs[1], **cambios)
    return VD.reglas_apertura(cs, respaldo=RESPALDO)[0]


f = con_pregunta(texto="¿Es cierto que la zona 20 de Guatemala no existe?")
ok(con(f, "g2: R18") and con(f, "interrogativo"), "una pregunta de sí/no falla R18: %s" % f)
f = con_pregunta(linea="por qué no existe")
ok(con(f, "g2: R18") and con(f, "«?»"), "la pregunta se lee en silencio (pantalla o línea con «?»): %s" % f)
cs = [dict(c) for c in BUENOS]
cs[1].pop("respuesta")
f = VD.reglas_apertura(cs, respaldo=RESPALDO)[0]
ok(con(f, "g2: R18") and con(f, "respuesta"), "una pregunta sin `respuesta` falla R18: %s" % f)
f = con_pregunta(respuesta={"dato": "zon-c99", "texto": RESP["texto"]})
ok(con(f, "g2: R18") and con(f, "zon-c99"), "una respuesta cuyo dato no existe falla: %s" % f)
for malo in ("zon-h02", "zon-h03"):
    f = con_pregunta(respuesta={"dato": malo, "texto": RESP["texto"]})
    ok(con(f, "g2: R18") and con(f, RESPALDO[malo]), "una respuesta %s no sostiene un gancho: %s" % (RESPALDO[malo], f))
f = con_pregunta(respuesta={"dato": "zon-c01", "texto": "Sí."})
ok(con(f, "g2: R18") and con(f, "respuesta.texto"), "la respuesta se escribe entera: %s" % f)
f = con_pregunta(texto="¿Por qué la zona 20 de Guatemala no existe desde 1952?")
ok(con(f, "g2: R18") and con(f, "adelanta"), "el gancho no adelanta un número de la respuesta: %s" % f)
f = VD.reglas_apertura(BUENOS, respaldo=None)[0]
ok(not f, "sin tabla de respaldo (el flujo no la da) solo se mide la forma: %s" % f)

# en el guion: pista en la escena 2, pago en el último tercio, una sola pregunta abierta
VOCES = ["¿Por qué la zona 20 de Guatemala no existe?", "La pista está en un plano de 1952.", "La capital creció hacia el sur.",
         "Los números se repartieron de antemano.", "Algunas zonas nunca se poblaron.",
         "El plan de 1952 numeró en espiral y dejó números sin usar: la 20 es uno de ellos."]
R_OK = dict(RESP, pista_en=2, pago_en=6)
ok(VD.reglas_respuesta(R_OK, VOCES, "secreto") == [], "pista en la 2 y pago en el último tercio pasan: %s" % VD.reglas_respuesta(R_OK, VOCES, "secreto"))
f = VD.reglas_respuesta(dict(R_OK, pista_en=3), VOCES)
ok(con(f, "R18") and con(f, "pista_en"), "la pista va en la escena 2: %s" % f)
f = VD.reglas_respuesta(dict(R_OK, pago_en=3), VOCES)
ok(con(f, "R18") and con(f, "último tercio"), "el pago va en el último tercio: %s" % f)
f = VD.reglas_respuesta(dict(R_OK, pago_en=5), VOCES)
ok(con(f, "R18") and con(f, "no dice la respuesta"), "la escena del pago dice la respuesta: %s" % f)
f = VD.reglas_respuesta(R_OK, VOCES, "pregunta")
ok(con(f, "R18") and con(f, "promesa"), "con una pregunta en el gancho, la promesa no es otra pregunta: %s" % f)
f = VD.reglas_respuesta(None, VOCES)
ok(con(f, "R18") and con(f, "gancho.respuesta"), "un gancho-pregunta sin `gancho.respuesta` en el guion falla: %s" % f)

# ---------- 7. el feed: la apertura sale del texto y los formatos fijos no cuentan ----------
fr = VD.frases_feed("historia", {"frases": {"familia": "misterio", "gancho": "Algo halló la fiscalía sobre Giammattei en Guatemala."}})
ok(fr.get("apertura_gancho") == "sujeto", "frases_feed deriva la apertura del texto del gancho: %s" % fr)
fr = VD.frases_feed("video3d", {"gancho": {"familia": "ruptura", "texto": "En Guatemala, los tractores aplanaron una ciudad maya."}})
ok(fr.get("apertura_gancho") == "en_guatemala" and fr.get("familia") == "ruptura", "en /video-3d sale de gancho.texto: %s" % fr)
fr = VD.frases_feed("sabias", {"frases": {"gancho": "¿Sabías que en Guatemala hay más motos nuevas que bebés?"}})
ok(fr.get("apertura_gancho") is None, "/sabias es de apertura fija: no cuenta en la racha: %s" % fr)
fr = VD.frases_feed("video3d", {"modo": "pueblo", "gancho": {"familia": "ruptura", "texto": "Si Guatemala fuera un pueblo de cien, la pobreza lo partiría así."}})
ok(fr.get("apertura_gancho") is None, "/pueblo-100 es de apertura fija: %s" % fr)
PIEZAS = [{"slug": "a", "frases": {"apertura_gancho": "sujeto"}}, {"slug": "b", "frases": {"apertura_gancho": None}},
          {"slug": "c", "frases": {"apertura_gancho": "en_guatemala"}}, {"slug": "d", "frases": {}},
          {"slug": "e", "frases": {"apertura_gancho": "en_guatemala"}}]
ok(VD.aperturas_recientes("x", PIEZAS) == ["sujeto", "en_guatemala", "en_guatemala"], "aperturas_recientes salta lo que no tiene apertura: %s" % VD.aperturas_recientes("x", PIEZAS))
ok(len(VD.aperturas_recientes("x", [{"slug": str(k), "frases": {"apertura_gancho": "lugar"}} for k in range(9)])) == AP.VENTANA, "la ventana es de %d piezas" % AP.VENTANA)

# ---------- 8. la fecha de corte ----------
ok(VD.aperturas_rigen({"fecha": VD.APERTURAS_DESDE}) and VD.aperturas_rigen({}), "R16 y R18 rigen desde la fecha y sin fecha")
ok(not VD.aperturas_rigen({"fecha": "2026-12-14"}), "lo empezado antes conserva sus reglas")

# ---------- 9. la medición: metricas.py rendimiento --por apertura ----------
p = {"flujo": "video3d", "frases": {"gancho": "En Guatemala, dos ríos entran al lago de Atitlán."}, "reg": {}}
ok(MT.categoria(p, "apertura") == ["en_guatemala"], "metricas.categoria por apertura: %s" % MT.categoria(p, "apertura"))
p = {"flujo": "sabias", "frases": {"gancho": "¿Sabías que en Guatemala…?"}, "reg": {}}
ok(MT.categoria(p, "apertura") == ["pregunta"], "la medición sí cuenta /sabias (mide lo que se oyó): %s" % MT.categoria(p, "apertura"))
ok(MT.categoria({"flujo": "historia", "frases": {}, "reg": {}}, "apertura") == [None], "sin texto, sin categoría")

for x in F:
    print("FALLA", x)
print("aperturas: %d falla(s)" % len(F))
sys.exit(1 if F else 0)
