#!/usr/bin/env python3
"""/video: un hilo entregado → video vertical 1080×1920 narrado (TikTok / Reels / Facebook).

La sesión principal coordina (el guion lo orquesta el Workflow `video`); este script hace todo lo determinista y
los gates V1–V10 (referencias/flujo-video.md). La voz y Scribe salen del MCP de ElevenLabs; la música viene SOLO
del catálogo fijo design/musica/catalogo.json y los efectos SOLO de design/sfx/catalogo.json (/video nunca genera
música ni efectos).

Subcomandos (TRABAJO = sesiones/<slug>/video):
  preparar <hilo|ultimo> [--duracion corto|medio|largo] [--musica ID] [--trabajo DIR] [--permitir-borrador] [--sin-rotacion]
        crea TRABAJO, elige la música y escribe digesto.md para el guionista (también lo imprime); medio por defecto
  ganchos TRABAJO --check      candidatos del agente video-gancho (ganchos.json): 5 de familias distintas (+ «gu», el del
        usuario), R1–R10 cada uno
  ganchos TRABAJO --opciones   los candidatos para que el usuario elija (el recomendado del crítico, primero)
  ganchos TRABAJO --elegir ID  la elección del usuario → seleccion.json (el recomendado del crítico queda de segundo)
  ganchos TRABAJO --usar [ID] [--segundo ID]   el elegido (de seleccion.json si no se da) → escena 1 de guion.json
  probar | aplicar TRABAJO --cambios JSON|ARCHIVO   un arreglo del crítico en una copia | en el TRABAJO: el mismo texto en la
        escena y en su tramo de guion.narracion (V17), con narracion --check + guion --check (aplicar restaura si falla)
  cierres TRABAJO --check | --opciones | --usar ID | --propio TEXTO [--forma F --mecanismo M --quien Q --verbo V]
        5 cierres candidatos (cierres.json, F1–F9 cada uno) para que el usuario elija; --opciones prueba cada uno puesto en
        una copia con el gate completo del flujo (✓ solo si pasa; si no, su primera FALLA) y, en una parte de serie que no es
        la última, exige la forma «puente» (SE6); --usar (o --propio, id «cu») lo pasa a guion.cierre y a la narración
        (guion.previo.json de respaldo); después, guion --check
  guion TRABAJO --check        gate V1–V5 + V9 (estructura de retención, gancho R2–R10) sobre guion.json v2 → locucion.json
  voz TRABAJO [--pendientes | --solo N,N]   imprime JSON con la voz y el texto de cada nodo TTS (--pendientes: solo los que faltan o cambiaron)
  voz TRABAJO [--pendientes] --plan   las llamadas al MCP de voz lote por lote, cada lote descargado antes del siguiente
        (m595: si el MCP se cae a mitad, lo ya descargado queda a salvo y `voz --pendientes --plan` da lo que falta)
  variante TRABAJO [--cerrar]  versión B con el segundo gancho: variante_b/ con la voz y los clips de las demás escenas;
        imprime solo el nodo de voz de la escena 1; --cerrar copia su video a salida/video_b.mp4
  descargar TRABAJO --estado ESTADO.json [...] | --estado CARPETA/ | --estado -   el estado de creative_get_flow_run_status (voz y Scribe; si el
        MCP lo devolvió en línea, se pega tal cual —con texto alrededor, en bloques del MCP o varios seguidos— en un
        archivo o por stdin; valen las `words` en línea; lo mínimo: generations, media y transcripts) →
        audio/voz_N.mp3 (por el prompt), palabras_N.json (por el id de generación) y creditos.json (créditos cobrados)
  descargar TRABAJO --voz URLS.json | --palabras URLS.json   respaldo: {"<n>": "<url>"} → voz_N.mp3 | palabras_N.json
  voz-falsa TRABAJO [--previa | --restaurar]   tono por palabra + tiempos sintéticos (fixture, 0 créditos). Nunca pisa una
        voz real ya pagada (m595): con audio/creditos.json falla; --previa la aparta en audio.real/ y graba la falsa para ver
        el video mientras vuelve el MCP; --restaurar deja la falsa en audio.falsa/ y devuelve la real a audio/
  tiempos TRABAJO              atempo 1.1 (salvo los tramos de audio/archivo_N.json, m427), alineación por palabra (V6), eventos y efectos por escena, V10 → escenas.json;
        con la voz REAL repite V9 (el gancho: aviso de 6.0 a 6.5 s, falla por encima) y P5 (la escena 2: aviso de 8 a 13 s,
        falla por encima; en los TRABAJOS anteriores al 2026-12-11 el aviso empieza en 12 s)
  grabar TRABAJO [--fps 30] [--solo 1,3] [--formato 4:5]   clips por escena (Playwright) + V7 + V13 (zona segura); 4:5 = 1080×1350 para el feed en clips_4x5/
  montar TRABAJO [--sin-bucle]   voz + música con ducking + efectos + loudnorm en 2 pasadas (V8), cierre en bucle (el primer
        cuadro del gancho al final, con fundido), subtitulos.srt, caption.md, portada.png y portada_cierre/giro.png
  revisar TRABAJO [--formato 4:5]   revision/contacto.png (cifra completa · pico del foco · final de cada escena) y linea_tiempo.png
  entregar TRABAJO [--salida DIR]   copia a <hilo>/video/ (o DIR) con guion.json de entrega
  musica                       lista el catálogo fijo con cuántas veces y cuándo se usó cada pista

Exit: 0 ok · 1 gate o paso fallido · 2 uso incorrecto.
"""
import argparse
import array
import datetime
import difflib
import glob
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import unicodedata
import urllib.request
import wave

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import numeros_es as NE  # noqa: E402
import verificacion as VM  # noqa: E402
import departamentos as DP  # noqa: E402  (/departamento: canon, puestos y gates D1–D9)
import cierre_ab as CA  # noqa: E402  (m861: la prueba A/B de la cola del cierre)
import hashtags as HT  # noqa: E402  (V5h: los hashtags van al final del caption)
import aperturas as AP  # noqa: E402  (R16–R18: cómo abre la voz del gancho)

VOZ = {"voice_id": "8mBRP99B2Ng2QwsJMFQl", "nombre": "El Faraon 4", "modelo": "eleven_multilingual_v2", "idioma": "es"}
REDES = [{"red": "tiktok", "nombre": "TikTok", "handle": "@derekurizargt"},
         {"red": "instagram", "nombre": "Instagram", "handle": "@derekurizargt"},
         {"red": "facebook", "nombre": "Facebook", "handle": "Derek Urizar"},
         {"red": "youtube", "nombre": "YouTube", "handle": "@derekurizar"},
         {"red": "x", "nombre": "X", "handle": "@DerekUrizar"}]
# un maestro 9:16 sirve en las cuatro apps (misma zona segura, gate V13) y el 4:5 en el feed; cada plataforma lleva su
# texto (caption.md). Shorts admite hasta 3 min: un video más largo se publica en YouTube como video normal.
PLATAFORMAS = (("tiktok", "TikTok"), ("instagram", "Instagram Reels (y feed con video_4x5.mp4)"),
               ("facebook", "Facebook Reels (y feed con video_4x5.mp4)"), ("shorts", "YouTube Shorts"))
SHORTS_MAX_S, SHORTS_TITULO = 180, 100
# Series (decisión del usuario, 2026-12-05): una serie (/serie y la serie 3D) va en 2–3 partes (de hasta 3 min desde el 2026-12-08) y sus partes
# NO se suben a YouTube: van a TikTok, Instagram y Facebook; a YouTube va solo el video completo (/youtube-long, 16:9).
# Lo empezado antes de SERIE_LARGA_DESDE sigue con sus reglas (3–5 o 3–8 partes, 180 s, caption de Shorts).
SERIE_LARGA_DESDE = "2026-12-05"
# 2026-12-08 (usuario): «que no dure más de 3 mins cada parte … porque Instagram de momento nos limita a eso»: el tope de
# una parte (/serie y la serie 3D) baja de 6 min a 3; la serie ya no tiene que juntar 600 s (lo que le falte al video de
# YouTube para sus 8 min lo agrega /youtube-long con información nueva).
PARTE_SERIE_MAX_S = 180          # el tope de una parte, con el resumen SE14 y un anuncio incluidos (Instagram: 3 min)
PALABRAS_POR_MIN = 145           # la voz real (medido en /historia: 416 palabras en 172 s)
PARTE_OBJETIVO_MIN_S, PARTE_OBJETIVO_MAX_S = 90, 150   # el objetivo de una parte: su 1.2× (el máximo que el gate deja pasar) es el tope de 180 s
# El temario y el sello (decisión del usuario, 2026-12-06; /serie SE21–SE22, serie 3D S3D2 y S3D8): la parte 1 dice tras el
# gancho (en la mesa, tras la promesa: P5–P6) qué cuenta cada parte, en UNA escena `temario_serie` (voz + la lista de las
# partes en pantalla, que pone el script), y cada parte abre con el sello «PARTE N DE M» grande (desde la 2, con «Empieza
# por la Parte 1 · fijada en mi perfil») durante SELLO_S; después queda la etiqueta chica. Desde SERIE_TEMARIO_DESDE: las
# únicas partes de esa fecha son las de «Cómo se armó la capital», que se rehízo con la regla.
SERIE_TEMARIO_DESDE = "2026-12-05"
SELLO_S = 3.0                    # el sello grande se ve al menos esto (y en 3D, hasta pasado el cuadro de la portada)
TEMARIO_EXTRA_S = 10             # la escena del temario se suma al límite de la parte 1 (SE7, H5, V4, C3D9), sin pasar del tope
SELLO_RECORDATORIO = "Empieza por la Parte 1 · fijada en mi perfil"
VELOCIDAD = 1.1     # la voz se acelera con atempo (sin cambiar el tono); los tiempos de Scribe se dividen igual
# SE14 (/serie, 2026-11-07): la escena `resumen_serie` de la última parte repasa toda la serie en 20–30 s de voz: no cuenta
# como explica en V1, tiene su propio rango de caracteres y su duración se suma al presupuesto de V4
RESUMEN_SERIE_CARACTERES = (300, 480)
CPS = 15.5           # caracteres de voz por segundo ya acelerada (medido en la prueba del hilo de crimen)
COLA = 0.7           # aire tras la última palabra de cada escena
COLA_SEGUIDA = 0.3   # (= TRANSICION) dentro de una secuencia de voz: la voz de la escena siguiente arranca donde acabó esta
COLA_CIERRE = 2.8    # «Sígueme en» se queda en pantalla tras la pregunta final (la variante corta de la prueba m861: cierre_ab.py)
# secuencias de voz (/historia): grupos de 2–SECUENCIA_MAX escenas consecutivas cuya voz se genera en UN nodo TTS (la
# entonación no se reinicia en cada escena) y se corta después por escena con los tiempos de Scribe (`partir`)
SECUENCIA_MAX, SECUENCIA_CARACTERES = 5, 1200
# narración de corrido (V17–V18; las mismas reglas que H15, H16, H11 y H19 de /historia): el guion trae guion.narracion,
# 3 actos de texto corrido, y cada escena reparte un tramo sin cambiar una palabra; la causalidad vive en el texto
NARRACION_VIDEO = True             # historia.aplicar_extension lo apaga: /historia trae su propio gate (H15–H19)
CONECTORES_MIN_ACTO = {"corto": 1, "prueba": 1}   # conectores causales o temporales por acto; 2 en medio y largo
CONECTORES_MIN_ACTO_DEF = 2
SEGUN_MAX_DATO, SEGUN_MAX_ACTO_DATO = 3, 2
CORTES_MAX_POR_MIN, APERTURAS_ATRIBUIDAS_MAX = 6.5, 1
SIN_SECUENCIA = ()                 # tipos cuya voz se graba sola (la pausa de la adivina es un <break> de su prompt: entra)
# «En Guatemala» ya no se antepone a la voz del gancho (2026-10-23, decisión del usuario): abrir con contexto frena
# menos; «Guatemala» se dice o se lee en los primeros 6 s donde funcione mejor (R6, referencias/ganchos.md)
ANIO = int(os.environ.get("HILOS_ANIO") or datetime.date.today().year)   # R7: «hoy» solo con datos de este año
DURACION_DEFECTO = "medio"   # decisión del usuario (2026-10-20): en 1 min lo informativo «se siente como un resumen y corriendo»
DURACIONES = {  # objetivo en s · tarjetas y golpes (más el gancho y el cierre); «prueba» es solo para el fixture
    "corto": {"s": 60, "tarjetas": (3, 4), "golpes": (1, 2)},
    "medio": {"s": 120, "tarjetas": (6, 8), "golpes": (2, 4)},
    "largo": {"s": 240, "tarjetas": (11, 15), "golpes": (3, 6)},
    "prueba": {"s": 55, "tarjetas": (2, 3), "golpes": (0, 2), "tol": 0.18},   # holgura: las pruebas de tiempos le suman voz al fixture
}
TIPOS = ("gancho", "tarjeta", "golpe", "definicion", "adivina", "mapa", "ranking", "escala", "tiempo", "explica")   # escenas del guion; locucion.json añade "cierre"
CON_TUIT = ("tarjeta", "mapa", "ranking", "tiempo")                # escenas que llevan una tarjeta del hilo (y su golpe)
ESCENAS_TEXTO = ("golpe", "definicion", "adivina")                 # texto cinético (golpe.html); «golpes» en DURACIONES las cuenta a todas
FORMULAS = ("cifra", "contradiccion", "pregunta", "resultado")   # fórmulas de los guiones anteriores al catálogo de ganchos
# catálogo de ganchos (referencias/ganchos.md): la familia es el mecanismo que frena el scroll y el visual lo que se ve
# en el cuadro 0; los escribe el agente video-gancho (5 candidatos de familias distintas), el crítico recomienda uno y
# el usuario elige (usuario, 2026-11-03: «siempre me pones a escoger entre 5 opciones de hooks y cierres»)
FAMILIAS = ("contraste", "paradoja", "lugar", "escala", "tu", "pregunta", "ranking", "resultado")
FAMILIAS_ALIAS = {"cifra": "resultado", "contradiccion": "contraste"}   # la `formula` de un guion viejo → familia
VISUALES = ("cifra", "llenado", "pareja", "figuras", "lugar", "foto")
# «foto» (m055, /analyze-improve 2026-11-03): en TikTok, el gancho con foto a sangre retuvo 62 % a los 3 s y perdió
# 11–17 % en el primer segundo; la cifra sobre fondo oscuro, 28–40 % y 34–53 %. La foto la baja la sesión con
# `historia.py foto <TRABAJO> --id gan-fNN …` (licencia y crédito) y la lista `video.py fotos <TRABAJO>`
VISUALES_DE = {"contraste": ("llenado", "pareja", "cifra", "foto"), "paradoja": ("pareja", "figuras", "cifra", "foto"),
               "lugar": ("lugar", "llenado", "cifra", "foto"), "escala": ("figuras", "llenado", "pareja", "foto"),
               "tu": ("figuras", "llenado", "pareja", "cifra", "foto"), "pregunta": ("cifra", "pareja", "llenado", "foto"),
               "ranking": ("cifra", "lugar", "foto"), "resultado": ("cifra", "pareja", "figuras", "foto")}
CANDIDATOS = (4, 6)            # ganchos.json: el agente escribe 5 (los workflows lo exigen; 4 en sesiones viejas) + «gu»
GANCHO_USUARIO = "gu"          # id del gancho que dicta el usuario (no cuenta para las familias distintas)
CIERRES_OPCIONES = 5           # cierres.json: candidatos de cierre que el usuario elige (+ «cu», el que dicta)
CIERRE_USUARIO = "cu"
CANDIDATOS_CON_VISUAL = 2      # … y al menos estos con un visual que no sea la cifra sola
ROTACION_FAMILIAS, ROTACION_VISUALES = 2, 1   # R9: la familia no repite la de las últimas 2 piezas del feed (de cualquier flujo); el visual, la de la última
VISUAL_UNIDAD, VISUAL_ETIQUETA, LUGAR_ETIQUETA = 20, 24, 30
# R3: la voz del gancho no abre con contexto (la institución o el anuncio del tema): abre con tensión. «En Guatemala, …»
# dejó de estar aquí el 2026-12-15 (usuario; medido en 22 piezas: 60 % a los 3 s, como las demás aperturas): lo que fallaba
# en los primeros videos era la cifra suelta detrás, y eso lo frena R14, que mira lo que viene después del prefijo
APERTURAS_PROHIBIDAS = re.compile(
    r"^[¿¡«\s]*(?:seg[uú]n\b|de acuerdo con\b|hoy (?:les|te|vamos|hablamos)\b|en este video\b|"
    r"(?:les|te) (?:cuento|voy a contar|explico)\b|hablemos\b|vamos a hablar\b|(?:un|el) (?:informe|estudio|reporte)\b|"
    r"(?:el|la|los|las) (?:sistema|ministerio|gobierno|instituto|congreso|direcci[oó]n|secretar[ií]a|procuradur[ií]a|"
    r"polic[ií]a|ine|mp|organismo)\b)", re.I)
# R7: «hoy» solo con un dato del año en curso
RE_AHORA = re.compile(r"\b(?:hoy|ahora mismo|ahora|actualmente|en este momento|hoy en d[ií]a)\b", re.I)
# V5: «no tenían 2 años», «no tenía ni un año» → «eran menores de 2 años»
RE_EDAD_NEGADA = re.compile(r"\bno\s+ten[ií]an?\s+(?:ni\s+)?(\d+|un|uno|una|dos|tres|cuatro|cinco)\s+a[ñn]os?\b", re.I)
RE_GUATEMALA = re.compile(r"\bguatemal\w*|\bchap[ií]n\w*", re.I)
# R14 (2026-11-03, /analyze-improve): en TikTok los ganchos cuya pantalla es solo una cifra («430», «6 de cada 7», «Casi
# 2 mil») o una fórmula genérica («¿Sabías que…?») retuvieron 28–43 % a los 3 s; los que nombran un sujeto que se
# reconoce y abren un vacío («Dos creadores, una caja», «Líquido para el lago»), 62–69 %.
FORMULAS_GENERICAS = re.compile(r"^\s*¿?\s*(sab[ií]as\s+que|esta\s+es\s+(la|su)\s+historia|te\s+cuento|datos\s+de|mira\s+esto|"
                                r"lo\s+que\s+nadie|te\s+has\s+preguntado|alguna\s+vez\s+(?:te|has))", re.I)
RE_PREFIJO_GUATEMALA = re.compile(r"^[\s«\"“¡]*en\s+guatemala\b[\s,:;]*", re.I)   # R14 mira el sujeto DESPUÉS de «En Guatemala, …»
NO_SUJETO = set("casi solo hubo habia hay mas menos cerca unos unas cada veces mil millon millones miles cientos ciento "
                "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre ano anos dia dias "
                "mes meses semana semanas hora horas".split())
# cierre (referencias/cierres.md): lo normal es un REMATE de CONSECUENCIA (lo que la cifra le hace a la gente: «34 familias
# ya enterraron a un hijo»; el dato va en las conclusiones, no en la frase final); a veces lo pendiente o quién decide; A
# VECES una PREGUNTA (nunca dos videos seguidos). Decisiones del usuario, 2026-10-23 y 2026-10-24 («terminar con un dato
# no es un buen punch, la consecuencia de un dato sí»): los remates de dato (bucle, cuenta, escala) salen del catálogo.
# En /historia lo normal es el LEGADO: lo que la gente hace hoy con lo que la historia dejó («sus hijos y sus nietos siguen
# tomando Incaparina»; decisión del usuario, 2026-10-26); solo /historia lo usa
CIERRE_FORMAS = {"remate": ("consecuencia", "legado", "pendiente", "quien_decide", "puente"),
                 "pregunta": ("elegir", "prediccion", "decidir", "lugar", "porque", "dato_faltante", "experiencia", "puente")}
# «puente» (/serie): la frase final deja abierta la pregunta que abre la parte siguiente; solo en una parte que no es la
# última (F1 lo rechaza en otro video) y la frase final no anuncia la parte («en la próxima parte»: P2/F9). Tras ella va
# `cierre.invitacion` (decisión del usuario, 2026-11-05): una oración aparte, la última de la voz, que pide seguir la
# cuenta para la parte siguiente y dice qué cuenta («Sígueme: en la segunda parte, cómo cayó la red»); no es parte de
# cierre.texto ni de la narración (SE9 en serie.py)
CIERRE_TIPOS = tuple(CIERRE_FORMAS)          # espejo en video.js (W10)
# el mecanismo de la consecuencia: quién lo vive · lo que pierde · el reloj (mientras pasa el video, al día) · lo que
# sigue después para ellos · lo que esperan y no llega
MECANISMOS = ("quien", "perdida", "reloj", "despues", "espera")
FINAL_PALABRAS, FINAL_CARACTERES = 14, 90    # la frase final se lee sola en grande (pantalla B del cierre)
ROTACION_CIERRES = 2                         # F7: la forma no repite la de las últimas 2 piezas del feed (salvo las de
                                             # FORMAS_SIN_ROTAR; la consecuencia rota su mecanismo, que no repite el del último)
# las formas normales no rotan: la consecuencia (/video), el legado (/historia) y el puente, que es obligatorio en toda
# parte de /serie que no es la última (las partes cuentan en el feed desde el 2026-11-14)
FORMAS_SIN_ROTAR = ("consecuencia", "legado", "puente")
# F6: el sujeto de la consecuencia es gente (o lo suyo: su casa, su escuela, su milpa), no una tasa ni una institución
HUMANO = re.compile(r"\b(?:familias?|hogar(?:es)?|ni[ñn][oa]s?|beb[eé]s?|hij[oa]s?|madres?|padres?|mam[aá]s?|pap[aá]s?|"
                    r"mujer(?:es)?|hombres?|j[oó]venes|adolescentes?|personas?|gente|vecin[oa]s?|comunidad(?:es)?|pueblos?|"
                    r"aldeas?|estudiantes?|alumn[oa]s?|maestr[oa]s?|trabajador(?:a|as|es)?|agricultor(?:a|as|es)?|"
                    r"campesin[oa]s?|productor(?:a|as|es)?|pacientes?|enferm[oa]s?|conductor(?:a|as|es)?|pasajer[oa]s?|"
                    r"pres[oa]s?|reos?|v[ií]ctimas?|migrantes?|abuel[oa]s?|ancian[oa]s?|guatemaltec[oa]s?|chapines|"
                    r"usuari[oa]s?|clientes?|vendedor(?:a|as|es)?|comerciantes?|due[ñn][oa]s?|inquilin[oa]s?|"
                    r"m[eé]dicos?|enfermer[oa]s?|polic[ií]as?|agentes?|jornaler[oa]s?|cada (?:uno|una|d[ií]a|hora)|"
                    r"niet[oa]s?|generaci[oó]n(?:es)?|lector(?:a|as|es)?|fieles|descendientes?|hereder[oa]s?|seguidor(?:a|as|es)?|"
                    r"consumidor(?:a|as|es)?|comprador(?:a|as|es)?|alumnado|emplead[oa]s?|obrer[oa]s?|panader[oa]s?|"
                    r"ahorrantes?|ahorrista?s?|depositantes?|cuentahabientes?|jubilad[oa]s?|pensionad[oa]s?)\b", re.I)
PASADO = re.compile(r"(?:o|aron|ieron|aba|aban|ia|ian)$")   # F6 legado: el verbo va en presente («siguen», «abren»), no «abrieron»
# F8: un remate no afirma lo que el hilo no dice: ni fatalismo («no hay nada que hacer») ni el futuro de una pérdida
FATALISMO = re.compile(r"no hay nada que|nada que (?:se )?(?:pueda|puede) hacer|nada que hacer|nadie (?:hace|har[aá]|hizo) "
                       r"nada|no tiene soluci[oó]n|sin soluci[oó]n|nunca va a cambiar|nunca cambiar[aá]|es inevitable|"
                       r"no se puede hacer nada|a nadie le importa|est[aá]n condenad", re.I)
FUTURO = re.compile(r"\b\w{3,}(?:ar|er|ir)(?:[aá]n|[aá]s|[aá]|emos)\b", re.I)   # «perderán», «morirá», «enterrarán»
# F4: cebo de interacción (Meta baja la distribución de lo que pide comentar, etiquetar o compartir, también en el audio)
CEBO = re.compile(r"\b(?:comenta\w*|etiquet\w*|menciona a\b|comparte\w*|dale (?:like|me gusta)|deja (?:tu|un) comentario|"
                  r"escribe (?:s[ií]|no|un|una|tu|\d)\b|te le(?:o|emos)\b|cu[eé]ntame\w*)", re.I)
# F5: en un tema sensible la pregunta no expone al espectador (víctima, familia, intimidad): quien responde miente o calla
TEMA_SENSIBLE = re.compile(r"c[aá]rcel|\bpres[oa]s\b|penal|penitenciari|homicid|asesin|extorsi|violen|secuestr|abuso|"
                           r"violaci|sexual|embaraz|\bmadres?\b|migra|deport|suicid|desaparec|\btrata\b|narco|pandill", re.I)
EXPONE = re.compile(r"\b(?:tu|tus) (?:casa|familia|mam[aá]|madre|pap[aá]|padre|hij[oa]s?|pareja|herman[oa]s?|cuerpo|salud)\b|"
                    r"\b(?:has|hayas|fuiste|estuviste|te han|te ha|conoces a)\b|alguna vez", re.I)
# F3: palabras que no anclan la frase final al tema (están en cualquier video)
GENERICAS = set("personas persona guatemala guatemaltecos guatemalteca pais nacional total datos cifra cifras porcentaje "
                "numero numeros millones miles junio julio enero febrero marzo abril mayo agosto septiembre octubre noviembre "
                "diciembre semana semanas meses dias anual cuanto cuantos cuantas mucho muchos menos crees tienes".split())
ENLACES = {"pero": r"pero|sin embargo|aunque|solo que|en cambio|aun así",
           "por_eso": r"por eso|así que|entonces|el resultado|de ahí que|la consecuencia",
           "y": r"y|además|también|encima|más aún"}
RE_ENLACE = {k: re.compile(r"^[¿¡]?\s*(?:%s)\b" % v, re.I) for k, v in ENLACES.items()}
CARACTERES = {"gancho": (30, 130), "tarjeta": (40, 230), "golpe": (20, 110), "definicion": (30, 160), "adivina": (40, 200),
              "mapa": (40, 230), "ranking": (40, 230), "escala": (30, 170), "tiempo": (40, 230), "explica": (40, 230),
              "cierre": (40, 160)}  # voz ya en palabras; el cierre bajó de 200 a 160 (≈ 10 s, m057)
GOLPE_PALABRAS, GOLPE_CARACTERES = 6, 40
TERMINO_PALABRAS, TERMINO_CARACTERES, DEFINICION_CARACTERES = 3, 24, 90   # escena definicion
# la voz de una definición avisa que viene un concepto ANTES de decir el término («Para entenderlo mejor: la Fase 3+…»)
ANUNCIOS_DEFINICION = (r"para entender\w*", r"para explicar\w*", "te explico", r"explicart\w*", "antes de seguir", "un concepto",
                       "que es", "que significa", "que quiere decir", "para que quede claro", "aclaremos", "primero")
PREGUNTA_CARACTERES, OPCION_CARACTERES = 70, 14                           # escena adivina: 3 opciones con cifra
# la adivina pide al espectador que pause para responder, entre las opciones y la respuesta («Pausa el video y piénsalo.»)
PAUSA_ADIVINA = (r"pausa\w*", r"deten\w*", r"para el video", r"piensa\w*", r"respond\w*", r"contest\w*")
# la promesa es una oración propia: no empieza con un conector suelto
PROMESA_CONECTOR = re.compile(r"^[¿¡«\s]*(?:y|e|pero|así que|asi que|entonces|aunque|además|ademas)\b", re.I)
# P1–P4 (referencias/promesas.md): la intriga sale de la historia, nunca de anunciar el video («Al final vas a ver…»,
# «Quédate hasta el final…», «Ese examen va a volver al final» fueron 12 de 16 promesas); la forma rota entre piezas y
# una bisagra re-engancha justo antes del giro
PROMESA_FORMAS = ("pregunta", "presagio", "apuesta", "reloj", "contradiccion", "secreto")
ROTACION_PROMESAS = 2        # P3: la forma de la promesa no repite la de las últimas 2 piezas del feed (todos los flujos, con las partes de /serie)
BISAGRA_CARACTERES = (10, 90)
BISAGRA_TRAMO = (0.35, 0.70)  # P4 sin giro: la bisagra cae en este tramo de las escenas
META_PROMESA = re.compile(
    r"\b(?:al final|hasta el final|antes del (?:cierre|final)|más adelante|mas adelante|vas a ver|verás|veras|sabrás|"
    r"sabras|vas a saber|quédate|quedate|no te vayas|espera(?:te)?\b|te (?:lo )?(?:digo|cuento|explico)|en este video|"
    r"va a volver|(?:viene|llega) después|falta saber|el último capítulo|el ultimo capitulo|sigue viendo|ya verás|ahorita verás)", re.I)
PROMESA_PROHIBIDA = META_PROMESA   # V5 en los captions: el mismo anuncio del video
FRASES_USADAS_VIDEOS = 6   # videos anteriores cuyas frases (promesa, gancho, aperturas, pregunta) ve el digesto
# cierre en dos pantallas: conclusiones (resumen) y luego la pregunta con «Sígueme en»; la voz necesita este tiempo antes
# de la pregunta para que las conclusiones se lean
RESUMEN_LINEAS, RESUMEN_CARACTERES, CIERRE_ANTES_S = (2, 3), 40, 3.0
PANTALLA_PALABRAS, PANTALLA_CARACTERES, LINEA_PALABRAS, LINEA_CARACTERES = 4, 24, 8, 60
RITMO_MAX_S = 6.0    # V9 (estimado) y V10 (real): hueco máximo entre eventos visuales
# el gancho en 3 segundos: primera oración, promesa (si va en la escena 1) y voz entera, en segundos estimados
# GANCHO_VOZ_S bajó de 7.5 a 6.0 s (m054, /analyze-improve 2026-11-03): en TikTok, las escenas de gancho de 5.4–5.7 s
# perdieron 48 puntos; las de 7.7–8.6 s, 75–80
GANCHO_ORACION_S, PROMESA_S, GANCHO_VOZ_S = 4.0, 3.0, 6.0
# P5 (m056): la escena 2 (la promesa) perdió 9–24 puntos en 14 de 20 piezas; > 8 s es aviso y > 12 s, falla
ESCENA2_AVISO_S, ESCENA2_MAX_S = 8.0, 12.0
# Las dos medidas se repiten sobre la VOZ REAL en `tiempos` (2026-11-14): el gate del guion las estima con caracteres ÷ CPS
# y varias piezas entregadas se pasaron con la voz grabada (ganchos de 6.1–6.9 s, escenas 2 de 12.2–12.9 s). (aviso desde,
# falla por encima de), en segundos de voz sin la cola
GANCHO_REAL_S, ESCENA2_REAL_S = (GANCHO_VOZ_S, GANCHO_VOZ_S + 0.5), (ESCENA2_MAX_S, ESCENA2_MAX_S + 1.0)
# P5 avisa antes (m860, /analyze-improve del 2026-12-11, 67 piezas de TikTok): la retención a los 10 s acompaña a las vistas
# mejor que la de 3 s (correlación de rangos 0.64 frente a 0.43) y entre los 3 y los 10 s se pierden 21 puntos. En la mesa,
# las escenas 2 de menos de 6 s (un golpe) dejaron 41 % a los 10 s y las de 8 s o más, 34–36 % (30 piezas; correlación
# −0.22: débil). Por eso NO baja el tope: una prueba hacia atrás mostró que un tope de 8 s habría rechazado varios de los
# videos con más vistas del canal. En los TRABAJOS preparados desde P5_AVISO_DESDE el AVISO llega antes (sobre 6 s
# estimados y desde 8 s con la voz real); la falla sigue en 12 y 13 s. Lo que se mide después: `metricas.py rendimiento
# --por escena2`
P5_AVISO_DESDE = "2026-12-11"
ESCENA2_AVISO_NUEVO_S, ESCENA2_REAL_AVISO_NUEVO_S = 6.0, 8.0


def topes_escena2(fecha):
    """P5 según la fecha del TRABAJO → ((aviso, máximo) estimados, (aviso, máximo) con la voz real). Sin fecha (un
    TRABAJO de antes de m218) o anterior a P5_AVISO_DESDE: los avisos de 2026-11-03 (8 y 12 s)."""
    if str(fecha or "") >= P5_AVISO_DESDE:
        return (ESCENA2_AVISO_NUEVO_S, ESCENA2_MAX_S), (ESCENA2_REAL_AVISO_NUEVO_S, ESCENA2_REAL_S[1])
    return (ESCENA2_AVISO_S, ESCENA2_MAX_S), ESCENA2_REAL_S
# lo que un flujo no hereda de esas medidas: los mismos filtros con que quita de V1/V9 lo que no le toca (/sabias y
# /congreso no llevan promesa: sin P5): f(línea) → True si no aplica
NO_APLICA_REAL = []
RE_FIN_ORACION = re.compile(r"[.?!:;…](?=\s|$)")
# pausas de la voz: «[pausa]» (0.6 s) y «[pausa larga]» (1.2 s) en el texto del guion; «[pausa adivina]» (2.0 s) la
# mete el script antes de la respuesta de una adivina (da tiempo de pausar el video) → <break> SOLO en el prompt de
# ElevenLabs (Multilingual v2 lo acepta; v3/v4 no); la locución alineada y subtitulada no las lleva. Pocas: la
# documentación avisa de que el exceso acelera o ensucia la voz
RE_PAUSA = re.compile(r"\[pausa(?:\s+(?:larga|adivina))?\]", re.I)
PAUSA_S = {"corta": 0.6, "larga": 1.2, "adivina": 2.0}
BREAK = '<break time="%.1fs" />'
PAUSAS_MAX_ESCENA, PAUSAS_MAX_VIDEO = 1, 3
RE_CIFRA_ID = re.compile(r"\b([a-z]{2,6}-c\d{2,3})(?:\.(serie|partes)\[(-?\d+)\])?")
CONSTANTES_CALCULO = {7, 12, 24, 30, 31, 52, 100, 365, 1000, 1000000}
PUNTAJES = ("gancho", "bucle", "ritmo", "flujo", "escala_humana", "pago", "cierre")   # critica.json (W10 lo coteja con video.js)
TOLERANCIA = 0.10    # V4 (estimada) · V6 avisa con 0.15 sobre la real
MUSICA_VOLUMEN = 0.22  # antes del ducking: bajo la voz queda ≈ 0.075
VOZ_LUFS = -18.0       # la voz se nivela antes de usarla como llave del sidechain
DUCK = "threshold=0.02:ratio=2.5:attack=20:release=450:detection=rms:level_sc=1"
LUFS, LUFS_TOL, TP_MAX = -14.0, 1.5, -1.0
PROHIBIDO_CIERRE = re.compile(r"fuente|en el hilo|guate en datos|s[ií]gue(me|nos)", re.I)
MESES = r"(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)"
PLANTILLAS_ANIMADAS = {"antes-despues", "cifra", "barras-v", "linea", "barras-h", "waffle", "dona", "pesas",
                       "mapa", "pendiente", "divergente", "apilada", "embudo", "bullet", "agrupadas", "treemap",
                       "area-apilada", "calor", "cascada", "combinado", "dispersion", "hemiciclo", "linea-tiempo",
                       "multiples", "pictograma", "piramide"}
SFX_DIR = os.path.join(RAIZ, "design", "sfx")
# V11 escucha independiente: whisper.cpp local (brew install whisper-cpp → whisper-cli) con el modelo multilingüe
# «small» (~466 MB) en la caché del proyecto; HILOS_WHISPER apunta a otro modelo
WHISPER_URL = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin"
WHISPER_DIR = os.path.join(RAIZ, "sesiones", "_descargas", "whisper")
# V12 quietud real: diferencia media de luma (0–255) entre cuadros muestreados; la deriva da 0.1–0.9, una palabra que
# entra 0.3–1.0 y una pantalla congelada < 0.01 (medido sobre la sesión de sequía a 270 px de ancho)
QUIETUD_FPS, QUIETUD_UMBRAL, QUIETUD_S = 4, 0.02, 2.0
# transición de ENTRADA de cada escena (xfade de `montar`), por su papel y su tipo; todas del xfade de ffmpeg
PANTALLA_COMPLETA = ("mapa", "ranking", "escala", "tiempo")   # escenas con página propia a pantalla completa (≤ 1 de cada)
PLANTILLAS_DE = {"mapa": ("mapa",), "ranking": ("barras-h", "mapa"), "tiempo": ("antes-despues", "linea"),
                 "escala": ("waffle", "pictograma")}             # tarjetas que admite cada escena completa (escala: tuit opcional)
RANKING_TOP, RANKING_TOP_DEFECTO = (3, 6), 5                      # puestos de la cuenta regresiva
ESCALA_N, ESCALA_ETIQUETA = (2, 100), 40                          # «K de cada N» con N figuras; etiqueta debajo
TIEMPO_PUNTOS = 9                                                 # puntos máximos en la línea de tiempo
_NOMBRES_DEPTO = None
ANIMACIONES_DIR = os.path.join(RAIZ, "video", "animaciones")   # biblioteca de animaciones a medida (scripts/animaciones.py, K4)
# escena «explica»: una animación que explica el mecanismo (por qué o cómo), con 2–6 pasos que entran cuando la voz los dice
EXPLICA_PASOS, PASO_CARACTERES, TITULO_PALABRAS, TITULO_CARACTERES, BRIEF_CARACTERES = (2, 6), 28, 6, 40, (40, 400)
# m110 (2026-11-08): el resumen de la serie (SE14) repasa 7–8 momentos; en 6 uno se queda solo > 6 s (V10). Las
# animaciones de aquí admiten hasta ese número de pasos solo en una escena `resumen_serie` (su riel cabe).
RESUMEN_SERIE_PASOS = {"cronologia": 8}
# el mecanismo que muestra la escena explica (y cada animación del catálogo, meta.mecanismo): una animación solo se
# reutiliza para el mismo mecanismo; si ninguna lo muestra, `animacion: null` y el animador la escribe
MECANISMOS_EXPLICA = {
    "cadena": "causa → efecto lineal: A lleva a B, B a C (sin vuelta atrás)",
    "ciclo": "se retroalimenta: el último paso vuelve a empujar el primero",
    "balance": "entra contra sale: un tanque que sube o baja según cuál pesa más",
    "onda": "se propaga o se contagia: algo que empieza en un punto y viaja",
    "embudo": "etapas que filtran o descartan: entran muchos, quedan pocos",
    "proporcion": "una división: si el denominador no crece, el cociente apenas cambia",
    "umbral": "se acumula hasta cruzar un límite y entonces cambia de estado",
    "cronologia": "eventos con fecha, uno tras otro en el tiempo",
    "exponencial": "crece sobre lo acumulado: cada vuelta suma un porcentaje de todo lo que ya hay (interés compuesto, contagio)",
}
ROTACION_ANIMACIONES = 2   # una animación no repite la de los últimos 2 videos (memoria/videos.json → frases.animaciones)
ICONOS_DIR = os.path.join(RAIZ, "design", "iconos")   # biblioteca FIJA de iconos (scripts/iconos.py --importar, K3)
ICONO_TIPOS = ("gancho", "golpe", "definicion")        # escenas que admiten `icono: "<id>"` (≤ 1, acento sobre la cifra)
# extensiones de los flujos que reusan este gate y estos tiempos con escenas propias (scripts/historia.py): el
# constructor de tiempos de cada tipo propio, f(S, e, ps, pal, fin_voz, dur, g) → (eventos, efectos) o None para seguir
# con el de aquí, y su transición de entrada (clave de TRANSICIONES); SIN_HUECO = tipos sin el hueco estimado de V9
CONSTRUCTORES, TRANSICION_DE = {}, {}
# tras el constructor de CUALQUIER escena: f(S, e, ps, pal, fin_voz, dur, g, ev, sfx) → (ev, sfx) (historia: rótulo de
# acto, presupuesto de efectos y transición dentro de una secuencia)
POST_CONSTRUCTORES = []


# Ken Burns de la foto, uno por escena con foto (zoom ≥ 1.06 para que el paneo ≤ 2 % nunca deje ver el borde)
KEN_BURNS = ({"z": [1.06, 1.14], "x": [0, -2], "y": [0, -1.2]}, {"z": [1.14, 1.06], "x": [-1.5, 1], "y": [-1, 0.5]},
             {"z": [1.07, 1.15], "x": [1.5, -0.5], "y": [0.5, -1.5]}, {"z": [1.12, 1.06], "x": [0.5, -1.5], "y": [-1.5, 0]},
             {"z": [1.06, 1.13], "x": [-1, 1.5], "y": [0, -1]})


def t_gancho_foto(S, e, ps, pal, fin_voz, dur, g):
    """El gancho con visual foto (m055): video/noticia.html en modo titular, como en /historia (la foto a sangre, la
    pantalla en el chip, la línea entera desde el cuadro 0 encendiéndose con la voz). Otro visual → None (el de siempre)."""
    vis = e.get("visual") or {}
    if not isinstance(vis, dict) or vis.get("tipo") != "foto":
        return None
    cin = e.get("cinetico") or {}
    linea, _ = alinear_linea((cin.get("linea") or "").split(), pal, 0.0, max(0.4, fin_oracion_desde(pal, 0)))
    S["pagina"] = "noticia"
    S["N"] = {"modo": "titular", "foto": vis.get("foto"), "credito": vis.get("credito"), "fecha": cin.get("pantalla") or "",
              "conteo": vis.get("etiqueta") or "", "titular": linea, "kb": KEN_BURNS[0], "depto": None, "icono": None,
              "encaje": vis.get("encaje"), "familia": e.get("familia")}
    S["T"] = {"pant": {"texto": cin.get("pantalla"), "v": None, "desde": 0.0, "hasta": 0.4, "pulso": None}, "linea": linea,
              "fin": round(fin_voz, 3)}
    ev = [(0.0, "titular"), (0.4, "cifra_fin")] + [(w["start"], "linea_dicha") for w in linea if w.get("dicha")]
    if vis.get("foto") and vis.get("encaje") != "contener":
        cortes = [round(pal[k + 1]["start"], 3) for k, x in enumerate(pal[:-1]) if x["text"].endswith((".", "?", "!", ":"))]
        S["N"]["planos"], S["N"]["focos"] = planos_foto(vis.get("focos"), dur, cortes, [0.4])
        ev += [(x["t"], "plano") for x in S["N"]["planos"][1:]]
    return ev, [(0.1, "impacto")]


CONSTRUCTORES["gancho"] = t_gancho_foto
SIN_HUECO = ("cierre", "explica")


# ---------- registro explícito de extensiones (m216) ----------
# Un flujo que reusa este gate y estos tiempos (/historia, /explica, /congreso, /sabias) se enchufa SOLO por aquí:
# `registrar_duracion` al importarse y `registrar_flujo` en su `aplicar_extension`. Nadie asigna desde fuera un global de
# este módulo (lo vigila scripts/pruebas/extensiones_video.py, que además congela lo que deja enchufado cada flujo).
AJUSTABLES = ("NARRACION_VIDEO", "CIERRE_ANTES_S", "GANCHO_ORACION_S", "FAMILIAS", "VISUALES", "ROTACION_FAMILIAS", "RE_GUATEMALA",
              "APERTURAS_PIDE")
REEMPLAZABLES = ("validar_estructura", "reglas_gancho", "visual_del_gancho", "colores", "respaldo_respuesta")
FLUJOS_REGISTRADOS = {}   # nombre → {"originales": {función: la que había}, "registro": qué enchufó}, en orden de llegada


def registrar_duracion(clave, valor):
    """El formato de duración de un flujo (V4): DURACIONES[clave] = {s, tarjetas, golpes[, tol]}. Se puede volver a
    llamar con otro valor (/historia lo cambia al abrir un TRABAJO de /serie): manda el último."""
    DURACIONES[clave] = valor


def registrar_flujo(nombre, *, tipos=(), caracteres=None, sin_hueco=(), icono_tipos=(), transiciones=None, constructores=None,
                    transicion_de=None, post_constructores=(), no_aplica_real=(), visuales_de=None, ajustes=None, reemplazos=None):
    """Enchufa lo propio de un flujo y devuelve {nombre de función: la función que había} de lo reemplazado (el flujo la
    llama desde la suya). Una vez por proceso y por `nombre`: la segunda llamada no toca nada y devuelve lo mismo.

      tipos               tipos de escena propios → TIPOS (sin repetir los que ya están)
      caracteres          {tipo: (mín, máx)} de voz → CARACTERES (pisa los de /video que el flujo cambia)
      sin_hueco           tipos sin el hueco estimado de V9 → SIN_HUECO
      icono_tipos         tipos que admiten `icono` → ICONO_TIPOS
      transiciones        {clave: xfade} → TRANSICIONES
      constructores       {tipo: f(S, e, ps, pal, fin_voz, dur, g)} → CONSTRUCTORES
      transicion_de       {tipo: clave de TRANSICIONES} → TRANSICION_DE
      post_constructores  f(S, e, ps, pal, fin_voz, dur, g, ev, sfx) tras cualquier escena → POST_CONSTRUCTORES
      no_aplica_real      f(línea) → True si esa medida sobre la voz real no le toca → NO_APLICA_REAL
      visuales_de         {familia: visuales} que se mezclan con VISUALES_DE
      ajustes             {global: valor}, solo los de AJUSTABLES
      reemplazos          {función: la del flujo}, solo las de REEMPLAZABLES

    Una clave fuera de esas dos listas es ValueError y no deja nada a medias. No hay «desregistrar»: un proceso corre un
    flujo. Si en un mismo proceso se registra un segundo flujo DISTINTO, entra encima del primero (sus `originales` son
    las funciones del primero): ningún camino del framework lo hace, pero no es un error."""
    ajustes, reemplazos = dict(ajustes or {}), dict(reemplazos or {})
    post_constructores, no_aplica_real = tuple(post_constructores), tuple(no_aplica_real)
    malas = [k for k in ajustes if k not in AJUSTABLES] + [k for k in reemplazos if k not in REEMPLAZABLES]
    if malas:
        raise ValueError("registrar_flujo(%r): %s no se puede enchufar (ajustes: %s · reemplazos: %s)"
                         % (nombre, ", ".join(malas), ", ".join(AJUSTABLES), ", ".join(REEMPLAZABLES)))
    sin_llamar = [k for k, f in reemplazos.items() if not callable(f)]
    if sin_llamar:
        raise ValueError("registrar_flujo(%r): %s no es una función" % (nombre, ", ".join(sin_llamar)))
    if nombre in FLUJOS_REGISTRADOS:
        return dict(FLUJOS_REGISTRADOS[nombre]["originales"])
    G = globals()
    originales = {k: G[k] for k in reemplazos}
    G.update(ajustes)
    G["TIPOS"] = TIPOS + tuple(t for t in tipos if t not in TIPOS)
    CARACTERES.update(caracteres or {})
    G["SIN_HUECO"] = SIN_HUECO + tuple(sin_hueco)
    G["ICONO_TIPOS"] = ICONO_TIPOS + tuple(icono_tipos)
    TRANSICIONES.update(transiciones or {})
    CONSTRUCTORES.update(constructores or {})
    TRANSICION_DE.update(transicion_de or {})
    POST_CONSTRUCTORES.extend(post_constructores)
    NO_APLICA_REAL.extend(no_aplica_real)
    if visuales_de:
        G["VISUALES_DE"] = dict(VISUALES_DE, **visuales_de)
    G.update(reemplazos)
    FLUJOS_REGISTRADOS[nombre] = {"originales": originales, "registro": {
        "tipos": list(tipos), "caracteres": sorted(caracteres or {}), "sin_hueco": list(sin_hueco), "icono_tipos": list(icono_tipos),
        "transiciones": sorted(transiciones or {}), "constructores": sorted(constructores or {}),
        "transicion_de": sorted(transicion_de or {}), "post_constructores": len(post_constructores),
        "no_aplica_real": len(no_aplica_real), "visuales_de": sorted(visuales_de or {}),
        "ajustes": sorted(ajustes), "reemplazos": sorted(reemplazos)}}
    return dict(originales)


def animaciones_catalogo():
    """{id: entrada} de video/animaciones/catalogo.json (vacío si aún no hay biblioteca)."""
    ruta = os.path.join(ANIMACIONES_DIR, "catalogo.json")
    return {a["id"]: a for a in leer(ruta).get("animaciones") or []} if os.path.exists(ruta) else {}


def animaciones_recientes(slug_actual):
    """Las animaciones de las escenas explica de los últimos ROTACION_ANIMACIONES videos (memoria/videos.json →
    frases.animaciones; un registro anterior a ese campo se completa con los `usos` del catálogo)."""
    vids = os.path.join(RAIZ, "memoria", "videos.json")
    regs = [v for v in (leer(vids)["videos"] if os.path.exists(vids) else []) if v.get("slug") != slug_actual]
    regs = sorted(regs, key=lambda v: (v.get("fecha", ""), v.get("id", "")))[-ROTACION_ANIMACIONES:]
    cat = animaciones_catalogo()
    out = []
    for v in regs:
        fr = v.get("frases") or {}
        ids = fr["animaciones"] if "animaciones" in fr else [k for k, a in cat.items() if v.get("slug") in (a.get("usos") or [])]
        out += [x for x in ids if x and x not in out]
    return out


def lineas_animaciones(recientes, sin_rotacion=False):
    """El bloque del digesto para la escena explica: los mecanismos, la biblioteca por mecanismo y las recientes."""
    cat = animaciones_catalogo()
    out = ["- Escena `explica`: PRIMERO nombra el `mecanismo` del fenómeno (qué hace, no el tema): " +
           " · ".join("%s (%s)" % (k, v) for k, v in MECANISMOS_EXPLICA.items()) + ".",
           "- Reutiliza una animación SOLO si muestra ESE mecanismo y no salió en los últimos videos; si no, `animacion: null` "
           "con `brief`: el animador la escribe y queda como plantilla para otros videos (pedir una nueva es lo normal). "
           "`cadena` es solo para causa → efecto lineal, nunca el comodín."]
    for m in MECANISMOS_EXPLICA:
        ids = ["%s (%s; %d–%d pasos)" % (k, v.get("descripcion", ""), *(v.get("pasos") or EXPLICA_PASOS))
               for k, v in sorted(cat.items()) if v.get("mecanismo") == m and not v.get("pendiente")]
        out.append("  - %s: %s" % (m, " · ".join(ids) if ids else "ninguna aún (pide una nueva con `brief`)"))
    out.append("- Animaciones bloqueadas (salieron en los últimos %d videos): %s"
               % (ROTACION_ANIMACIONES, "(prueba: sin rotación)" if sin_rotacion else ", ".join(recientes) or "ninguna"))
    return out


def continua_explica(e, previa):
    """¿La escena explica `e` sigue la animación de la escena anterior (`continua: true`)? Misma animación y mismo
    mecanismo: la pantalla no cambia, solo entran los pasos nuevos sobre los de la anterior (2026-11-07)."""
    return bool(e.get("continua")) and isinstance(previa, dict) and previa.get("tipo") == "explica" \
        and previa.get("animacion") and previa.get("animacion") == e.get("animacion")


def explica_mal_armada(e, catalogo, recientes=(), previa=None):
    """V1/V9 de una escena explica: `mecanismo` declarado, `brief` siempre, animación del catálogo con ese mismo mecanismo
    que no salió en los últimos videos (o null: el animador la escribe), `titulo` corto y 2–6 `pasos`. Con
    `continua: true` sigue la animación de la escena anterior (la misma) y le suma 1–4 pasos; `rotulos` {limite, base}
    nombra lo que la animación dibuja sin texto propio y `sujeto` pone el retrato de un personaje sobre el lienzo."""
    out = []
    anim, brief = e.get("animacion"), (e.get("brief") or "").strip()
    if e.get("continua"):
        if not continua_explica(e, previa):
            out.append("«continua»: la escena anterior es una explica con la misma animación («%s»)" % anim)
        ps = e.get("pasos")
        if not (isinstance(ps, list) and 1 <= len(ps) <= 4 and all(isinstance(x, str) and x.strip() and len(x) <= PASO_CARACTERES for x in ps)):
            out.append("«continua»: 1–4 pasos nuevos de ≤ %d caracteres" % PASO_CARACTERES)
        elif anim in catalogo:
            lo, hi = catalogo[anim].get("pasos") or EXPLICA_PASOS
            if len(ps) + len((previa or {}).get("pasos") or []) > hi:
                out.append("la animación «%s» admite hasta %d pasos entre las dos escenas" % (anim, hi))
        tit = (e.get("titulo") or "").strip()
        if not tit or palabras(tit) > TITULO_PALABRAS or len(tit) > TITULO_CARACTERES:
            out.append("«titulo» de 1–%d palabras y ≤ %d caracteres" % (TITULO_PALABRAS, TITULO_CARACTERES))
        return out + rotulos_explica_mal(e)
    mec = e.get("mecanismo")
    if mec not in MECANISMOS_EXPLICA:
        out.append("«mecanismo» es uno de %s (qué hace el fenómeno, no el tema)" % "|".join(MECANISMOS_EXPLICA))
    if anim and anim not in catalogo:
        out.append("animación «%s» no está en video/animaciones/catalogo.json (usa una del digesto o deja `animacion: null` con "
                   "un `brief`)" % anim)
    elif anim and mec in MECANISMOS_EXPLICA and catalogo[anim].get("mecanismo") != mec:
        out.append("la animación «%s» muestra «%s», no «%s»: deja `animacion: null` con el `brief` y el animador escribe una "
                   "de «%s» (queda en la biblioteca para otros videos)" % (anim, catalogo[anim].get("mecanismo") or "?", mec, mec))
    elif anim and catalogo[anim].get("pendiente"):
        out.append("la animación «%s» está pendiente de rehacer (%s): deja `animacion: null` con el `brief` y el animador "
                   "escribe una nueva, o rehazla" % (anim, catalogo[anim]["pendiente"]))
    elif anim and anim in recientes:
        out.append("la animación «%s» salió en uno de los últimos %d videos: usa otra del mismo mecanismo o deja `animacion: "
                   "null` (el animador escribe una nueva)" % (anim, ROTACION_ANIMACIONES))
    if not BRIEF_CARACTERES[0] <= len(brief) <= BRIEF_CARACTERES[1]:
        out.append("«brief» de %d–%d caracteres (qué se ve y cómo se mueve), también al reutilizar una animación" % BRIEF_CARACTERES)
    tit = (e.get("titulo") or "").strip()
    if not tit or palabras(tit) > TITULO_PALABRAS or len(tit) > TITULO_CARACTERES:
        out.append("«titulo» de 1–%d palabras y ≤ %d caracteres" % (TITULO_PALABRAS, TITULO_CARACTERES))
    ps = e.get("pasos")
    tope = RESUMEN_SERIE_PASOS.get(anim) if e.get("resumen_serie") else None   # m110
    rango = (EXPLICA_PASOS[0], tope or EXPLICA_PASOS[1])
    if not (isinstance(ps, list) and rango[0] <= len(ps) <= rango[1]
            and all(isinstance(x, str) and x.strip() and len(x) <= PASO_CARACTERES for x in ps)):
        out.append("«pasos»: %d–%d cadenas de ≤ %d caracteres" % (*rango, PASO_CARACTERES))
        return out
    if anim in catalogo:
        lo, hi = catalogo[anim].get("pasos") or EXPLICA_PASOS
        hi = max(hi, tope or 0)
        if not lo <= len(ps) <= hi:
            out.append("la animación «%s» admite %d–%d pasos (llegaron %d)" % (anim, lo, hi, len(ps)))
    raices = {w[:5] for w in _plano(e.get("texto") or "").split() if len(w) >= 4}
    for x in ps:
        claves = [w for w in _plano(x).split() if len(w) >= 4 and w not in STOP and not w.isdigit()]
        if claves and not any(w[:5] in raices for w in claves):
            out.append("la voz no dice el paso «%s» (cada paso entra cuando la voz lo dice)" % x)
    return out + rotulos_explica_mal(e)


ROTULO_EXPLICA_CARACTERES = 18


def rotulos_explica_mal(e):
    r = e.get("rotulos")
    if r is None:
        return []
    if not isinstance(r, dict) or set(r) - {"limite", "base"} or \
            not all(isinstance(v, str) and 0 < len(v.strip()) <= ROTULO_EXPLICA_CARACTERES for v in r.values()):
        return ["«rotulos» = {limite?, base?}: textos de ≤ %d caracteres (qué es la línea, qué es lo que ya había)" % ROTULO_EXPLICA_CARACTERES]
    return []


def iconos_catalogo():
    """{id: palabras clave} de design/iconos/catalogo.json, o None si la biblioteca no está importada."""
    ruta = os.path.join(ICONOS_DIR, "catalogo.json")
    if not os.path.exists(ruta):
        return None
    return {ic["id"]: ic.get("claves", "") for ic in leer(ruta).get("iconos") or []}
TRANSICIONES = {"primera": "smoothleft",  # del gancho a la primera tarjeta (zoomin de xfade se ve pixelado)
                "tarjeta": "slideleft",   # tarjeta → tarjeta
                "texto": "smoothleft",    # entrada a golpe o definición
                "adivina": "circleopen",  # entrada a la adivina
                "completa": "circleopen", # entrada a una escena a pantalla completa (mapa, ranking, escala, tiempo)
                "giro": "slideup",        # la escena del giro (manda sobre el tipo)
                "cierre": "fade",         # entrada al cierre
                "seguida": "fade",        # dentro de una secuencia de voz (historia): corte suave, la voz sigue
                "avanza": "slideleft",    # /youtube-long: el año avanza (empuja hacia la izquierda, como leer)
                "retrocede": "slideright",  # /youtube-long: un flashback (empuja hacia la derecha)
                "bucle": "fade"}          # el cuadro final en bucle
RE_DE_CADA = re.compile(r"\b(\d+)\s+de\s+cada\s+(\d+)\b")
RE_POR_CADA = re.compile(r"\b(\d[\d,]*(?:\.\d+)?)\s+por\s+cada\s+(\d[\d,]*)\b", re.I)
RE_COTA = re.compile(r"\b(más\s+de|al\s+menos|por\s+lo\s+menos|menos\s+de)\s+(\d[\d,]*(?:\.\d+)?)(?!\s*(?:%|por\s+ciento))", re.I)
TRANSICION = 0.3     # deslizamiento entre escenas (xfade); los primeros 0.3 s de cada escena quedan bajo la transición
BUCLE_S, BUCLE_FUNDIDO = 0.6, 0.25   # cierre en bucle: el primer cuadro del gancho vuelve al final (TikTok repite el video)
# Quién dibuja el video (video.json → "realizacion"): «propio» = las páginas video/*.html grabadas con video_grabar.js;
# «mesa» = la mesa de archivo en HyperFrames (scripts/video_hf.py; referencias/flujo-mesa.md). La fija `preparar` al crear
# el TRABAJO: un trabajo empezado con un motor termina con ese motor. Migrar un flujo = añadir su `tipo` aquí.
MESA_FLUJOS = ("historia", "explica", "video")   # /historia, /serie y /explica; "video" = /video, /departamento, /sabias y /congreso
# (los tres últimos nacen de video.py preparar). Un video.json sin `realizacion` (un trabajo viejo) es del motor propio.
REALIZACIONES = ("propio", "mesa")
MESA_SIN_RENDER = ".maqueta_sin_render"   # MESA_RENDER=0 (maquetas): el render es un doble; `entregar` real lo rechaza


def realizacion(st):
    return (st or {}).get("realizacion") or "propio"


def es_mesa(st):
    return realizacion(st) == "mesa"


def realizacion_de(tipo, pedida=None):
    return pedida or ("mesa" if tipo in MESA_FLUJOS else "propio")


def mesa(*args):
    """Un comando de la mesa de archivo (scripts/video_hf.py), en su propio proceso. → código de salida."""
    return subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video_hf.py")] + [str(x) for x in args], cwd=RAIZ).returncode


def cmd_plano(a):
    """El guion visual de un TRABAJO en mesa (plano.json): gates MV, hoja de golpes y digesto para quien lo escribe."""
    trabajo = os.path.abspath(a.trabajo)
    if not es_mesa(estado(trabajo)):
        print("ERROR: este TRABAJO se dibuja con el motor propio (video.json sin \"realizacion\": \"mesa\"): no lleva plano", file=sys.stderr)
        return 2
    if a.digesto:
        return mesa("digesto", trabajo)
    if a.mirar:   # cómo se ve el plano antes de grabar: el proyecto y una hoja con cada mesa justo antes de replegarse o barrerse
        for h in glob.glob(os.path.join(trabajo, "revision", "mesa_9x16_*.jpg")):   # las de un plano anterior no se listan
            os.remove(h)
        cod = mesa("proyecto", trabajo) or mesa("revisar", trabajo)
        for h in sorted(glob.glob(os.path.join(trabajo, "revision", "mesa_9x16_*.jpg"))):
            print("hoja: %s" % os.path.relpath(h, RAIZ))
        return cod
    return mesa("plano", trabajo, "--auto", *(["--check"] if a.check else []), *(["--hoja"] if a.hoja else []), *(["--borrador"] if a.borrador else []))
# palabras que no anclan solas la línea de pantalla a la voz (un «de» suelto no basta para fijar su tiempo)
VACIAS = set("de del la el los las en y a o que un una al lo se".split())
STOP = set("de del en los las una uno unos unas que para con por mas sin sobre entre hasta desde cada como pero este esta "
           "estos estas ano anos mil millones casi solo hace todo toda todos todas donde cuando mientras tambien ademas "
           "segun contra entonces resultado veces".split())


def pausas_mal_puestas(texto):
    """V9: una pausa va tras puntuación fuerte o justo antes de un conector «pero», y como mucho una por escena."""
    out = []
    ms = list(RE_PAUSA.finditer(texto))
    if len(ms) > PAUSAS_MAX_ESCENA:
        out.append("%d pausas en una escena (máximo %d: el exceso de <break> ensucia la voz)" % (len(ms), PAUSAS_MAX_ESCENA))
    for m in ms:
        antes, despues = texto[:m.start()].rstrip(), texto[m.end():].lstrip()
        if not antes:
            out.append("«%s» al inicio de la escena no sirve: la escena ya empieza en silencio" % m.group(0))
        elif not (antes[-1] in ".?!:;…") and not RE_ENLACE["pero"].match(despues):
            out.append("«%s» va tras puntuación fuerte o justo antes de «pero / sin embargo / aunque / aun así», no en «…%s %s %s…»"
                       % (m.group(0), antes[-20:], m.group(0), despues[:20]))
    return out


def con_pausa_de_revelado(texto):
    """Adivina: «[pausa adivina]» (2.0 s, el tiempo de pausar el video) antes de la última oración (la respuesta); si el
    guion ya puso una pausa justo ahí, la alarga."""
    ms = list(re.finditer(r"[.?!…]\s+(?=\S)", texto))
    if not ms:
        return texto
    antes, despues = texto[:ms[-1].end()], texto[ms[-1].end():]
    m = RE_PAUSA.match(despues)
    if m:
        despues = despues[m.end():].lstrip()
    elif re.search(r"\[pausa[^\]]*\]\s*$", antes, re.I):
        antes = re.sub(r"\[pausa[^\]]*\]\s*$", "", antes, flags=re.I)
    return antes + "[pausa adivina] " + despues


def adivina_mal_armada(e):
    """V9: `pregunta` ≤ PREGUNTA_CARACTERES y termina en «?»; 3 `opciones` ≤ OPCION_CARACTERES, con cifra y distintas;
    `correcta` 0–2; la voz nombra las tres y la ÚLTIMA cifra que dice es la correcta (la respuesta cierra la escena)."""
    out = []
    preg = (e.get("pregunta") or "").strip()
    if not preg or len(preg) > PREGUNTA_CARACTERES or not preg.endswith("?"):
        out.append("«pregunta» de 1–%d caracteres que termina en «?»" % PREGUNTA_CARACTERES)
    ops = e.get("opciones")
    if not (isinstance(ops, list) and len(ops) == 3 and all(isinstance(o, str) and o.strip() for o in ops)):
        out.append("«opciones» son 3 cadenas")
        return out
    ops = [o.strip() for o in ops]
    if any(len(o) > OPCION_CARACTERES for o in ops):
        out.append("cada opción tiene ≤ %d caracteres" % OPCION_CARACTERES)
    vals = [valor_de(o) for o in ops]
    if any(v is None for v in vals) or len(set(vals)) < 3:
        out.append("las 3 opciones llevan una cifra y son distintas")
        return out
    k = e.get("correcta")
    if k not in (0, 1, 2):
        out.append("«correcta» es 0, 1 o 2")
        return out
    nums = [float(m.group().replace(",", "")) for m in re.finditer(NE.NUM, e.get("texto") or "")]
    faltan = [o for o, v in zip(ops, vals) if not any(abs(x - v) < 1e-9 for x in nums)]
    if faltan:
        out.append("la voz nombra las 3 opciones; falta: %s" % ", ".join("«%s»" % o for o in faltan))
    if not nums or abs(nums[-1] - vals[k]) > 1e-9:
        out.append("la última cifra de la voz debe ser la opción correcta «%s» (la respuesta va al final, tras la pausa)" % ops[k])
    texto = sin_pausas(e.get("texto") or "").strip()
    fins = list(re.finditer(r"[.?!…](?=\s+\S)", texto))
    preg_fin = texto.rfind("?")
    medio = texto[preg_fin + 1:fins[-1].end()] if fins and 0 <= preg_fin < fins[-1].end() else ""
    if not re.search(r"\b(%s)\b" % "|".join(PAUSA_ADIVINA), _plano(medio)):
        out.append("tras las opciones y antes de la respuesta, una oración pide pausar para responder («Pausa el video y "
                   "piénsalo.», «Detén el video y responde.»)")
    return out


def cinetico_de(tipo, e):
    """Lo que golpe.html pone en pantalla: pantalla + línea (gancho y golpe), término + definición, pregunta + opciones."""
    if tipo in ("gancho", "golpe"):
        return {"pantalla": e.get("pantalla"), "linea": e.get("linea")}
    if tipo == "definicion":
        return {"pantalla": (e.get("termino") or "").strip(), "linea": (e.get("definicion") or "").strip()}
    if tipo == "adivina":
        return {"pantalla": (e.get("pregunta") or "").strip(), "linea": " · ".join(o.strip() for o in e.get("opciones") or [])}
    if tipo == "explica":
        return {"pantalla": (e.get("titulo") or "").strip(), "linea": " · ".join(str(x).strip() for x in e.get("pasos") or [])}
    return None


def mayuscula_inicial(segs):
    """Una cifra que abre oración sale de numeros_es en minúscula («¿Cuántos tenía? cuatro mil…»): mayúscula en la
    primera letra de la voz y en la de cada oración (tras . ? ! …), en el texto hablado (`v`) de los segmentos."""
    previo = ""
    for sg in segs:
        v = sg["v"]
        if (not sin_pausas(previo).strip() or re.search(r"[.?!…]\s*$", sin_pausas(previo))) and sin_pausas(v).strip():
            k = next((j for j, ch in enumerate(v) if ch.isalpha() and not RE_PAUSA.match(v[max(0, j - 1):]) and
                      "[" not in v[:j].split("]")[-1]), len(v) - len(v.lstrip()))
            if k >= len(v):
                previo += v
                continue
            v = v[:k] + v[k].upper() + v[k + 1:]
            sg["v"] = v
        previo += v


# m310: la letra suelta en la voz («la t» → «la te») vive en numeros_es, con las cifras en palabras; /video-3d y
# /youtube-long la usan desde ahí.
RE_LETRA_MINUSCULA, RE_LETRA_TRAS_ARTICULO, letras_sueltas = NE.RE_LETRA_MINUSCULA, NE.RE_LETRA_TRAS_ARTICULO, NE.letras_sueltas


def con_breaks(voz):
    """El prompt de ElevenLabs: cada marca de pausa como <break time="…s" />."""
    def tipo(m):
        t = m.group(0).lower()
        return "adivina" if "adivina" in t else "larga" if "larga" in t else "corta"
    return RE_PAUSA.sub(lambda m: BREAK % PAUSA_S[tipo(m)], voz)


def sin_comillas(s):
    """El prompt de la voz sin comillas («», “”, ""): la voz no las pronuncia y alrededor de palabras cortas la traban."""
    return re.sub(r'"(?![^<]*>)', "", re.sub(r"[«»“”]", "", s))   # las de <break time="…"> se quedan


def sin_pausas(s):
    return re.sub(r"[ \t]*" + RE_PAUSA.pattern + r"[ \t]*", " ", s, flags=re.I)


def eco_entre_escenas(voz_anterior, voz):
    """Palabras (≥ 5 letras, sin vacías) con las que cierra una escena y abre la siguiente: «¿Y en dos mil
    veinticuatro?» → «El resultado: en dos mil veinticuatro…» se oye repetido."""
    cola = [w for w in _plano(voz_anterior).split()[-5:] if len(w) >= 5 and w not in STOP]
    cabeza = [w for w in _plano(voz).split()[:7] if len(w) >= 5 and w not in STOP]
    return [w for w in cabeza if w in cola]


def palabras_no_dichas(pantalla, voz):
    """Palabras clave de la pantalla (≥ 6 letras, sin vacías ni números) que la voz no dice: se comparan raíces de
    6 letras sin tildes («decomisados» ↔ «decomisada», «condenas» ↔ «condena»)."""
    raices = {w[:6] for w in _plano(voz).split() if len(w) >= 6}
    out = []
    for w in _plano(pantalla).split():
        if len(w) < 6 or w in STOP or w.isdigit() or w[:6] in raices:
            continue
        out.append(w)
    return out


# ---------- utilidades ----------
def leer(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def escribir(p, obj):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write("\n")


def rel(p):
    return os.path.relpath(p, RAIZ)


def falla(msg):
    print("ERROR:", msg, file=sys.stderr)
    return 1


def ffprobe_dur(p):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p],
                         capture_output=True, text=True, check=True).stdout
    return float(out)


def ff(*args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


TRABAJO_ACTUAL = None   # el TRABAJO del comando en curso (el visual foto lee sus fotos/)


def estado(trabajo):
    global TRABAJO_ACTUAL
    TRABAJO_ACTUAL = trabajo
    return leer(os.path.join(trabajo, "video.json"))


def serie_larga(fecha):
    """¿Una serie (o su parte) empezada en `fecha` va con las reglas del 2026-12-05 (2–3 partes de hasta 3 min, sin Shorts)?"""
    return str(fecha or "9") >= SERIE_LARGA_DESDE


def es_parte_serie(st):
    """¿El TRABAJO (su video.json) es una parte de una serie nueva? Esas partes no van a YouTube (SERIE_LARGA_DESDE)."""
    ser = (st or {}).get("serie")
    return isinstance(ser, dict) and bool(ser.get("de")) and serie_larga((st or {}).get("fecha"))


def serie_temario(st):
    """¿El TRABAJO es una parte de serie con el temario y el sello (SERIE_TEMARIO_DESDE)? Sin fecha, no (lo viejo sigue igual)."""
    ser = (st or {}).get("serie")
    fe = str((st or {}).get("fecha") or "")
    return isinstance(ser, dict) and bool(ser.get("de")) and bool(fe) and fe >= SERIE_TEMARIO_DESDE


def sello_de(st):
    """El sello de una parte de serie ({texto, nota, parte, de}) o None si no le toca (serie_temario)."""
    if not serie_temario(st):
        return None
    ser = st["serie"]
    n, M = int(ser.get("parte") or 0), int(ser.get("de") or 0)
    if not (n and M):
        return None
    return {"texto": "Parte %d de %d" % (n, M), "nota": SELLO_RECORDATORIO if n > 1 else "", "parte": n, "de": M,
            "etiqueta": "Parte %d/%d" % (n, M)}


def chips_parte(st, tipo, S):
    """Los chips de la parte de una serie en el motor propio (video/comun.js V.chip) → lista para S["chips"]. Desde
    SERIE_TEMARIO_DESDE: en el gancho, el sello grande «Parte N de M» (con por dónde empezar desde la parte 2) SELLO_S s y
    después el chip chico; en las demás escenas (menos el cierre y la que lleva «Sígueme», que usa ese hueco), el chip chico
    «Parte N/M». Antes: el chip «Parte N de M» solo en el gancho, desde el cuadro 0."""
    ser = serie_de(st)
    if not ser.get("parte"):
        return []
    n, M = int(ser["parte"]), int(ser.get("de") or ser["parte"])
    se = sello_de(st)
    if not se:
        return [{"texto": "Parte %d de %d" % (n, M), "tono": "acento", "pos": "arriba", "desde": 0}] if tipo == "gancho" else []
    if tipo == "gancho":
        return [{"texto": se["texto"], "tono": "acento", "pos": "arriba", "desde": 0, "hasta": SELLO_S, "sello": True, "nota": se["nota"], "id": "sello"},
                {"texto": se["etiqueta"], "tono": "acento", "pos": "arriba", "desde": SELLO_S, "id": "etq"}]
    if tipo == "cierre" or isinstance((S or {}).get("seguir"), dict):
        return []
    return [{"texto": se["etiqueta"], "tono": "tenue", "pos": "arriba", "desde": 0, "id": "etq"}]


def plataformas_de(st):
    """Las plataformas (clave, nombre) del caption de un TRABAJO: sin Shorts en una parte de serie nueva."""
    return tuple(p for p in PLATAFORMAS if not (p[0] == "shorts" and es_parte_serie(st)))


def rangos_parte(objetivo_s):
    """Los rangos de una parte de serie nueva (2026-12-05) salen de su objetivo (video.json → objetivo_s): mínimo 0.8×,
    aviso 1.1×, falla min(1.2×, PARTE_SERIE_MAX_S); palabras a PALABRAS_POR_MIN (aviso −13 %/+13 %, falla −22 %/+17 %),
    nunca más de las que caben en el tope. Las mismas claves que los FORMATOS de historia.py."""
    s = int(objetivo_s)
    duro = min(round(s * 1.2), PARTE_SERIE_MAX_S)
    w = s * PALABRAS_POR_MIN / 60.0
    tope = round((PARTE_SERIE_MAX_S - 10) * PALABRAS_POR_MIN / 60.0)   # ≈ 10 s de colas entre escenas
    return {"OBJETIVO_S": s, "OBJETIVO_MIN_S": round(s * 0.8), "OBJETIVO_AVISO_S": min(round(s * 1.1), duro),
            "OBJETIVO_DURO_S": duro, "PALABRAS": (round(w * 0.87), min(round(w * 1.13), tope)),
            "PALABRAS_DURO": (round(w * 0.78), min(round(w * 1.17), tope))}


def escala_parte(n, base_s, objetivo_s):
    """Un mínimo (o un tope) que en el formato viejo valía `n` para `base_s` segundos, llevado al objetivo de la parte."""
    return max(int(n), math.ceil(n * float(objetivo_s) / float(base_s)))


def escenas_max_parte(objetivo_s, base=19):
    """Escenas de una parte nueva: las 19 de /historia valen para ≈ 170 s (el tope de 20 nodos ya no aplica: la voz va por
    secuencias de ≤ 5 escenas y en lotes de ≤ 3 nodos; referencias/fragmentos/voz-mcp.md)."""
    return max(base, math.ceil(base * rangos_parte(objetivo_s)["OBJETIVO_DURO_S"] / 170.0))


def fotos_trabajo(trabajo=None):
    """{id: registro} de las fotos verificadas en <TRABAJO>/fotos/*.json (las baja historia.py foto, con crédito)."""
    d = os.path.join(trabajo or TRABAJO_ACTUAL or "", "fotos")
    out = {}
    for j in sorted(glob.glob(os.path.join(d, "*.json"))):
        try:
            r = leer(j)
        except (OSError, ValueError):
            continue
        if r.get("archivo") and os.path.exists(os.path.join(trabajo or TRABAJO_ACTUAL, r["archivo"])):
            out[r.get("id") or os.path.basename(j)[:-5]] = r
    return out


def cmd_fotos(a):
    """Las fotos verificadas del TRABAJO para un gancho con visual foto (id · qué muestra · crédito · tamaño)."""
    fs = fotos_trabajo(os.path.abspath(a.trabajo))
    for k, r in fs.items():
        print("%s · %s · %s · %s" % (k, r.get("descripcion") or "", r.get("credito") or "", "×".join(map(str, r.get("tamano") or []))))
    print("[fotos] %d · bájalas con: python3 scripts/historia.py foto <TRABAJO> --id gan-f01 --commons \"File:…\" --descripcion \"…\"" % len(fs))
    return 0


def titular_de(html):
    """Kicker, titular y si hay nota en la tarjeta, leídos de DATA en tuit_N.html."""
    s = open(html, encoding="utf-8").read()
    t = re.search(r'"titular":\s*\[(.*?)\]', s, re.S)
    k = re.search(r'"kicker":\s*("(?:[^"\\]|\\.)*")', s)
    nota = bool(re.search(r'"nota":\s*"(?:[^"\\]|\\.){3,}"', s))
    return (json.loads(k.group(1)) if k else "", " ".join(json.loads("[" + t.group(1) + "]")) if t else "", nota)


def contraste(c1, c2):
    def lum(h):
        r, g, b = (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
        f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4  # noqa: E731
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    a, b = sorted((lum(c1), lum(c2)), reverse=True)
    return (a + 0.05) / (b + 0.05)


def colores(paleta):
    """Colores de las escenas, estilo Noche (design/tokens.json · noche, los mismos roles que la tarjeta): fondo oscuro de
    la paleta, texto crema y el acento del tema para lo único que destaca en cada escena (la cifra, la palabra que suena,
    las figuras encendidas, la palabra que suena en el subtítulo). a2/a3 son la serie atenuada (crema y acento, ≥ 3.2:1). fondo_acto2 oscurece el acto 2 de
    /historia y fondo_golpe el golpe trágico; tinta_acento es el texto sobre el acento (subtítulo activo, píldoras)."""
    tk = leer(os.path.join(RAIZ, "design", "tokens.json"))
    n, q = tk["noche"], tk["noche"]["paletas"][paleta]
    return {"bg": q["fondo"], "ink": n["texto"], "a1": q["acento"], "a2": q["serie"][2], "a3": q["serie"][3],
            "fondo_acto2": q["fondo_acto2"], "fondo_golpe": q["fondo_golpe"], "tinta_acento": n["tinta_sobre_acento"],
            # la palabra que suena va en una caja del acento con tinta oscura (como el diseño del lienzo)
            "resalte_bg": q["acento"], "resalte_ink": n["tinta_sobre_acento"],
            "pregunta": q["acento"], "acento": q["acento"], "grafico": q["acento"]}


RE_CABECERA_VISUAL = re.compile(r"<!-- plantilla: ([\w-]+) · paleta: (\w+)")
RE_DATA_VISUAL = re.compile(r"const DATA = \{.*?\n\};\n", re.S)


def rebasar_tarjetas(hilo_dir, trabajo):
    """Rearma en TRABAJO/tarjetas/ cada tuit_N.html del hilo con la base de hoy y en estilo Noche (plantilla, paleta y
    DATA de su cabecera): un hilo entregado antes de Noche trae tarjetas de fondo plano que no casan con el fondo oscuro
    del video. La grabación y V7 usan esta carpeta (tarjetas_dir). Devuelve los avisos."""
    import nuevo_visual
    tk, avisos = nuevo_visual.tokens(), []
    dest = os.path.join(trabajo, "tarjetas")
    os.makedirs(dest, exist_ok=True)
    for html in sorted(glob.glob(os.path.join(hilo_dir, "tuit_*.html"))):
        src = open(html, encoding="utf-8").read()
        salida = os.path.join(dest, os.path.basename(html))
        cab, dat = RE_CABECERA_VISUAL.search(src), RE_DATA_VISUAL.search(src)
        if not cab or not dat:
            shutil.copyfile(html, salida)
            avisos.append("%s sin cabecera o DATA: se usa tal cual" % os.path.basename(html))
            continue
        ok, msg = nuevo_visual.ensamblar(cab.group(1), salida, cab.group(2), tk, "noche")
        if not ok:
            shutil.copyfile(html, salida)
            avisos.append("%s: %s (se usa tal cual)" % (os.path.basename(html), msg))
            continue
        base = open(salida, encoding="utf-8").read()
        nuevo, k = RE_DATA_VISUAL.subn(lambda _m: dat.group(0), base, count=1)
        if k != 1:
            shutil.copyfile(html, salida)
            avisos.append("%s: la plantilla no tiene un bloque DATA reconocible (se usa tal cual)" % os.path.basename(html))
            continue
        open(salida, "w", encoding="utf-8").write(nuevo)
    return avisos


def tarjetas_dir(trabajo, st):
    """Carpeta de las tarjetas que se graban: TRABAJO/tarjetas/ (rearmadas en Noche por preparar) o la del hilo."""
    propia = os.path.join(trabajo, "tarjetas")
    if os.path.isdir(propia) and glob.glob(os.path.join(propia, "tuit_*.html")):
        return propia
    return os.path.join(RAIZ, st["hilo"]) if st.get("hilo") else None


def palabras(s):
    return len((s or "").split())


def _plano(s):
    """Texto normalizado para comparar: minúsculas, sin tildes ni signos, espacios simples."""
    s = unicodedata.normalize("NFKD", (s or "").lower()).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", s)).strip()


def dicho(frase):
    """Una frase de ancla (`dice`, `hasta_dice`) como la dice la voz: los números en palabras («1995» → «mil novecientos
    noventa y cinco»). Es la ÚNICA conversión de anclas: la usan la mesa (`mesa.buscar`), /video-3d (`video3d.fichas`) y
    los tableros (`indice_frase`), para que un mismo `dice` resuelva igual en los tres (antes «1995» resolvía en 3D y
    fallaba en la mesa)."""
    NE.AVISOS.clear()
    try:
        d = NE.convertir(sin_pausas(frase or ""))[1]
    except ValueError:
        d = frase or ""
    NE.AVISOS.clear()
    return d


# ---------- preparar ----------
def resolver_hilo(arg):
    if arg == "ultimo":
        regs = leer(os.path.join(RAIZ, "memoria", "hilos.json"))["hilos"]
        regs = [h for h in regs if h.get("estado") in ("listo", "publicado")]
        if not regs:
            return None
        return os.path.join(RAIZ, sorted(regs, key=lambda h: (h["fecha"], h["id"]))[-1]["ruta"])
    for cand in (arg, os.path.join(RAIZ, arg), os.path.join(RAIZ, "hilos", arg)):
        if os.path.isfile(os.path.join(cand, "hilo.json")):
            return os.path.abspath(cand)
    hits = sorted(glob.glob(os.path.join(RAIZ, "hilos", "*-" + arg)))
    return hits[-1] if hits else None


# La música va por el TEMA, no por el color (decisión del usuario, 2026-11-09): cada pista de design/musica/catalogo.json
# lleva `temas` y el editor declara `musica_tema` en el encuadre; la paleta solo decide cuando no hay tema.
MUSICA_TEMAS = {
    "corrupcion": "corrupción, sobornos, redes, desvío de fondos",
    "politica": "política, poder, Congreso, gobierno, elecciones",
    "justicia": "juicios, fiscalía, cortes, procesos",
    "crimen": "crimen organizado, violencia, seguridad, cárceles",
    "finanzas": "bancos, quiebras, deuda, dinero perdido",
    "economia": "economía, precios, remesas, migración",
    "comercio": "comercio, exportaciones, industria, marcas y empresas",
    "agro": "agricultura, alimentos, lluvias, campo",
    "sociedad": "educación, juventud, sociedad, cultura",
    "salud": "salud, hospitales, enfermedades, pobreza",
    "ambiente": "ambiente, bosques, agua, lagos",
    "movimiento": "turismo, transporte, infraestructura",
    "desastre": "sismos, volcanes, tormentas, riesgo",
}


# ---------- el feed: lo que ya salió, de TODOS los flujos (música, R9, F7, P3) ----------
# El público ve un solo feed: la pista usada hace más tiempo y la rotación de familia, visual, cierre y promesa cuentan
# las piezas de todos los registros de video, no solo las del flujo propio (2026-11-14). Una serie cuenta por cada parte
# entregada. Las pruebas apuntan MEMORIA_DIR a un árbol fabricado.
MEMORIA_DIR = os.path.join(RAIZ, "memoria")
REGISTROS_FEED = (("videos", "video"), ("historias", "historia"), ("series", "serie"), ("explicaciones", "explica"),
                  ("sabias", "sabias"), ("congreso", "congreso"), ("videos3d", "video3d"),
                  ("express_historia", "express_historia"))
REGISTROS_SOLO_MUSICA = ("series", "noticias")   # la música cuenta además la pista base de cada serie y el histórico de noticieros (/noticias se retiró el 2026-11-14)
# flujos cuyo gancho lleva el visual que dicta el formato (la foto a sangre de /historia y de las partes de /serie, el
# pleno de /congreso): no bloquean el visual de la pieza siguiente (R9 rota lo que se elige)
VISUAL_FIJO = ("historia", "serie", "congreso", "express_historia")
CAMPOS_ROTACION = ("familia", "visual", "promesa", "promesa_forma", "cierre_tipo", "cierre_forma", "cierre_mecanismo")
# la apertura del gancho (R16–R18, usuario 2026-12-15: «En Guatemala, …» funciona, pero no puede ser la única). Los flujos
# y las sagas cuya primera frase es el formato mismo no rotan la apertura ni cuentan en la racha de las demás
APERTURA_FIJA = ("sabias",)                 # «¿Sabías que…?» (S2)
MODOS_3D_APERTURA_FIJA = ("pueblo",)        # «Si Guatemala fuera un pueblo de cien…» (/pueblo-100)
APERTURAS_DESDE = "2026-12-15"              # R16 y R18 son para lo que se prepara desde este día; lo empezado antes conserva sus reglas


def registros_de(archivo):
    """Las entradas de memoria/<archivo>.json ([] si el registro no existe)."""
    ruta = os.path.join(MEMORIA_DIR, archivo + ".json")
    if not os.path.exists(ruta):
        return []
    d = leer(ruta)
    lista = d if isinstance(d, list) else next((v for v in d.values() if isinstance(v, list)), [])
    return [r for r in lista if isinstance(r, dict)]


def guion_entregado(ruta):
    """El guion.json de una entrega (ruta relativa a la raíz), o {} si no está o no se lee."""
    g = os.path.join(RAIZ, ruta or "", "guion.json")
    if not ruta or not os.path.isfile(g):
        return {}
    try:
        return leer(g)
    except (ValueError, OSError):
        return {}


def frases_de_guion(g):
    """Lo que rota entre piezas, leído de un guion: el de entrega (las partes de /serie registradas antes de guardar
    `frases`; su gancho va en guion.gancho) o el de TRABAJO (el gancho es la escena 1)."""
    gan, cie, pro = (g.get(k) if isinstance(g.get(k), dict) else {} for k in ("gancho", "cierre", "promesa"))
    if not gan.get("familia"):
        gan = next((e for e in g.get("escenas") or [] if isinstance(e, dict) and e.get("tipo") == "gancho"), gan)
    return {"familia": gan.get("familia"), "visual": gan.get("visual"), "promesa": pro.get("texto") or "",
            "promesa_forma": pro.get("forma"), "cierre_tipo": cie.get("tipo"), "cierre_forma": cie.get("forma"),
            "cierre_mecanismo": (cie.get("consecuencia") or {}).get("mecanismo"),
            "gancho": voz_gancho_de(g, gan)}   # la voz del gancho: de ahí sale su apertura (R17)


def voz_gancho_de(g, gan=None):
    """La voz del gancho de un guion o de un registro: `gancho.texto` (el registro de /video-3d), la escena gancho de un
    guion de TRABAJO (`texto`) o la escena 1 de un guion de entrega (`voz`). None si no está."""
    gan = gan if isinstance(gan, dict) else (g.get("gancho") if isinstance(g.get("gancho"), dict) else {})
    escenas = [e for e in g.get("escenas") or [] if isinstance(e, dict)]
    e1 = next((e for e in escenas if e.get("tipo") == "gancho"), escenas[0] if escenas else {})
    t = gan.get("texto") or e1.get("voz") or e1.get("texto")
    return t if isinstance(t, str) and t.strip() else None


def frases_feed(flujo, r, motor=None):
    """Los campos que rotan de una pieza registrada, con la misma forma en todos los flujos. Lo que un registro no guarda
    queda en None (se salta sin fallar). /video-3d guarda el gancho y el cierre enteros, sin `frases`; un video de hilo
    anterior a los catálogos abría con la cifra y cerraba con una pregunta sobre la experiencia."""
    fr = r.get("frases") if isinstance(r.get("frases"), dict) else {}
    if flujo == "video3d":
        fr = frases_de_guion(r)
    out = {k: fr.get(k) for k in CAMPOS_ROTACION}
    if flujo == "video":
        out.update(visual=out["visual"] or "cifra", cierre_tipo=out["cierre_tipo"] or "pregunta",
                   cierre_forma=out["cierre_forma"] or "experiencia")
    if flujo in VISUAL_FIJO and motor != "explica":
        out["visual"] = None
    # R17: cómo abrió la voz (scripts/aperturas.py la deriva del texto: ningún registro la guardó). Los formatos de
    # apertura fija («¿Sabías que…?», «Si Guatemala fuera un pueblo de cien…») ni se cuentan ni cortan una racha
    fija = flujo in APERTURA_FIJA or (flujo == "video3d" and r.get("modo") in MODOS_3D_APERTURA_FIJA)
    out["apertura_gancho"] = None if fija else AP.apertura_de(fr.get("gancho") if isinstance(fr.get("gancho"), str) else None)
    return out


def piezas_feed(excluir_slug=None, excluir_serie=None):
    """Todas las piezas de video registradas, de la más vieja a la más nueva: [{flujo, id, slug, fecha, musica, frases}]
    (`frases` = frases_feed). Una serie cuenta por cada parte entregada, con la fecha de la serie y en el orden de sus
    partes; `excluir_serie` (slug) deja fuera una serie entera (serie.py pone sus partes anteriores desde el TRABAJO)."""
    out = []
    for archivo, flujo in REGISTROS_FEED:
        for r in registros_de(archivo):
            if flujo == "serie":
                if excluir_serie is not None and r.get("slug") == excluir_serie:
                    continue
                for pt in r.get("partes") or []:
                    if not isinstance(pt, dict) or pt.get("estado") != "entregada":
                        continue
                    slug = "%s-parte-%s" % (r.get("slug"), pt.get("n"))
                    if slug == excluir_slug:
                        continue
                    guardadas = pt.get("frases") if isinstance(pt.get("frases"), dict) else None
                    g = {} if guardadas and pt.get("musica") else guion_entregado(pt.get("ruta"))
                    fr_pt = dict(guardadas or frases_de_guion(g))
                    if not isinstance(fr_pt.get("gancho"), str):   # las partes viejas no guardaron la voz del gancho: está en su guion
                        fr_pt["gancho"] = frases_de_guion(g or guion_entregado(pt.get("ruta"))).get("gancho")
                    out.append({"flujo": flujo, "id": "%s-parte-%s" % (r.get("id"), pt.get("n")), "slug": slug,
                                "fecha": str(r.get("fecha") or ""), "orden": pt.get("n") or 0,
                                "musica": pt.get("musica") or g.get("musica") or r.get("musica"),
                                "frases": frases_feed(flujo, {"frases": fr_pt}, r.get("motor"))})
                continue
            if excluir_slug is not None and r.get("slug") == excluir_slug:
                continue
            out.append({"flujo": flujo, "id": str(r.get("id") or ""), "slug": r.get("slug"), "fecha": str(r.get("fecha") or ""),
                        "orden": 0, "musica": r.get("musica"), "frases": frases_feed(flujo, r)})
    return sorted(out, key=lambda x: (x["fecha"], x["id"].rsplit("-parte-", 1)[0], x["orden"], x["id"]))


def registros_con_musica(excluir_slug=None):
    """Todo lo registrado que ya sonó, con su música y su fecha: las piezas del feed (cada parte de una serie con su
    pista), la pista base de cada serie y el histórico de noticieros."""
    regs = [x for x in piezas_feed(excluir_slug) if x.get("musica")]
    for archivo in REGISTROS_SOLO_MUSICA:
        regs += [r for r in registros_de(archivo) if r.get("musica") and not (excluir_slug is not None and r.get("slug") == excluir_slug)]
    return regs


def usos_musica(excluir_slug=None):
    """{pista: la última fecha en que sonó} en cualquier flujo."""
    usos = {}
    for v in registros_con_musica(excluir_slug):
        for m in (v["musica"] if isinstance(v["musica"], list) else [v["musica"]]):
            if isinstance(m, str):
                usos[m] = max(usos.get(m, ""), str(v.get("fecha") or ""))
    return usos


def menos_usada(pistas, excluir_slug=None):
    """De esas pistas del catálogo, la usada hace más tiempo (o nunca) en cualquier flujo."""
    usos = usos_musica(excluir_slug)
    return sorted(pistas, key=lambda x: (usos.get(x["id"], ""), x["id"]))[0]


def elegir_musica_tema(tema, excluir_slug=None):
    """La pista del tema usada hace más tiempo (o nunca) en cualquier flujo; None si el tema no tiene pistas."""
    cat = [x for x in leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"] if tema in (x.get("temas") or [])]
    return menos_usada(cat, excluir_slug) if cat else None


def elegir_musica(paleta, forzada=None, excluir_slug=None):
    """La pista de un video: la forzada (--musica) o, de las de su paleta, la usada hace más tiempo (o nunca) en
    cualquier flujo. La ÚNICA función que elige por paleta: /historia, /explica, /sabias y /congreso llaman a esta."""
    cat = leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"]
    if forzada:
        p = next((x for x in cat if x["id"] == forzada), None)
        if not p:
            raise ValueError("música «%s» no está en el catálogo" % forzada)
        return p
    propias = [x for x in cat if x["paleta"] == paleta]
    if not propias:
        raise ValueError("el catálogo no tiene música para la paleta «%s»" % paleta)
    return menos_usada(propias, excluir_slug)


def frases_usadas(slug_actual, n=FRASES_USADAS_VIDEOS):
    """Las frases de voz de los últimos n videos (memoria/videos.json → frases): el guionista no las repite y el crítico
    las coteja (C11). Los ejemplos de las guías son forma, no texto: copiarlos hacía que todos los videos sonaran igual."""
    vids = os.path.join(RAIZ, "memoria", "videos.json")
    regs = [v for v in (leer(vids)["videos"] if os.path.exists(vids) else [])
            if v.get("slug") != slug_actual and v.get("frases")]
    regs = sorted(regs, key=lambda v: (v.get("fecha", ""), v.get("id", "")))[-n:]
    if not regs:
        return ["- (ningún video anterior registrado)"]
    out = ["Varía la fórmula de la promesa, la forma del gancho, cómo abres cada escena y la pregunta del cierre. "
           "Los conectores (pero / por eso / y) se repiten por fuerza; lo que no se repite es la frase que los sigue."]
    for v in reversed(regs):
        fr = v["frases"]
        out.append("- **%s** · promesa: «%s» · gancho: «%s» · cierre (%s · %s): «%s» · aperturas: %s"
                   % (v["slug"], fr.get("promesa", ""), fr.get("gancho", ""), fr.get("cierre_tipo") or "pregunta",
                      fr.get("cierre_forma") or "experiencia", fr.get("cierre") or fr.get("pregunta", ""),
                      " / ".join("«%s…»" % x for x in fr.get("aperturas", []))))
    return out


def ganchos_recientes(slug_actual, n_familias=None, n_visuales=None, piezas=None):
    """R9 sobre el feed entero: las familias de las últimas ROTACION_FAMILIAS piezas y el visual de la última
    (ROTACION_VISUALES), de cualquier flujo. Una pieza que no guarda el dato ocupa su lugar en la ventana y no bloquea
    nada. `n_familias` y `n_visuales` son la ventana de cada flujo (0 = ese flujo no rota eso)."""
    fr = [x["frases"] for x in (piezas_feed(slug_actual) if piezas is None else piezas)]
    nf = ROTACION_FAMILIAS if n_familias is None else n_familias
    nv = ROTACION_VISUALES if n_visuales is None else n_visuales
    return {"familias": [x["familia"] for x in fr[-nf:] if x.get("familia")] if nf else [],
            "visuales": [x["visual"] for x in fr[-nv:] if x.get("visual")] if nv else [],
            "aperturas": [x["apertura_gancho"] for x in fr if x.get("apertura_gancho")][-AP.VENTANA:]}   # R17 (solo aviso)


def aperturas_recientes(slug_actual, piezas=None):
    """R17 sobre el feed entero: cómo abrió la voz en las últimas AP.VENTANA piezas, de cualquier flujo, de la más vieja a
    la más nueva. Las piezas de apertura fija (/sabias, /pueblo-100) y las que no guardaron su gancho no cuentan."""
    aps = [x["frases"].get("apertura_gancho") for x in (piezas_feed(slug_actual) if piezas is None else piezas)]
    return [a for a in aps if a][-AP.VENTANA:]


def aperturas_rigen(st):
    """¿El TRABAJO va con R16 y R18? Sin fecha, sí (lo nuevo); antes de APERTURAS_DESDE, no (conserva sus reglas)."""
    return str((st or {}).get("fecha") or "9") >= APERTURAS_DESDE


def cierres_recientes(slug_actual, piezas=None):
    """F7 sobre el feed entero: el tipo de cierre de la última pieza (una pregunta no sigue a otra), las formas de las
    últimas ROTACION_CIERRES y el mecanismo de consecuencia de la última, de cualquier flujo."""
    fr = [x["frases"] for x in (piezas_feed(slug_actual) if piezas is None else piezas)]
    return {"tipos": [x["cierre_tipo"] for x in fr[-1:] if x.get("cierre_tipo")],
            "formas": [x["cierre_forma"] for x in fr[-ROTACION_CIERRES:] if x.get("cierre_forma")],
            "mecanismos": [x["cierre_mecanismo"] for x in fr[-1:] if x.get("cierre_mecanismo")]}


def final_de(cierre):
    """La frase final del cierre (el remate o la pregunta); `pregunta` es el nombre del formato anterior."""
    cierre = cierre or {}
    return (cierre.get("final") or cierre.get("pregunta") or "").strip()


# F11 (usuario, 2026-12-15: «que lo que dice la voz al final en el cierre, sea el texto del cierre también»): la frase en
# pantalla es la última oración de la voz y cada línea de las Conclusiones (`resumen`) es un recorte literal de lo que la
# voz dice antes de ella, en orden. Lo empezado antes conserva sus reglas.
CIERRE_DICHO_DESDE = "2026-12-15"
CIERRE_DICHO_SALTOS = 3   # palabras de la voz que una conclusión puede saltarse al acortarla


def cierre_dicho_rige(st):
    """¿El TRABAJO va con F11? Sin fecha, sí (lo nuevo); antes de CIERRE_DICHO_DESDE, no."""
    return str((st or {}).get("fecha") or "9") >= CIERRE_DICHO_DESDE


def cierre_dicho(cierre, cod="F11"):
    """F11: lo que el cierre muestra es lo que su voz dice. (a) `final` = la última oración de `texto` (sin la
    `invitacion` de una serie, que va aparte); (b) cada línea de `resumen`, palabras de la voz antes de la frase final, en
    el orden en que se dicen y sin solaparse (puede saltarse hasta CIERRE_DICHO_SALTOS al acortar). → fallas."""
    cierre = cierre or {}
    f = []
    texto, fin = texto_llano(cierre.get("texto")), texto_llano(final_de(cierre))
    inv = texto_llano(cierre.get("invitacion"))
    if inv and texto.endswith(inv) and not fin.endswith(inv):
        texto = texto[:len(texto) - len(inv)].strip()
    if not fin:
        return f
    if not texto.endswith(fin):
        f.append("%s la frase en pantalla «%s» tiene que ser la última oración de la voz del cierre: el espectador lee lo "
                 "que oye (cópiala tal cual al final de `texto`, o usa como `final` la última oración)" % (cod, final_de(cierre)))
        antes = texto
    else:
        antes = texto[:len(texto) - len(fin)].strip()
    pal, desde = antes.split(), 0

    def recorte(ws, ini):
        """Fin del recorte de `ws` que empieza en pal[k] (k ≥ ini): sus palabras, en orden, saltando a lo más
        CIERRE_DICHO_SALTOS de la voz (acortar «los Codedes reciben casi el doble» a «Codedes, casi el doble»)."""
        for k in range(ini, len(pal)):
            if pal[k] != ws[0]:
                continue
            j, saltos = k + 1, 0
            for w in ws[1:]:
                while j < len(pal) and pal[j] != w and saltos <= CIERRE_DICHO_SALTOS:
                    j, saltos = j + 1, saltos + 1
                if j >= len(pal) or saltos > CIERRE_DICHO_SALTOS:
                    break
                j += 1
            else:
                return j
        return None

    for r in cierre.get("resumen") or []:
        ws = texto_llano(r).split()
        if not ws:
            continue
        hasta = recorte(ws, desde)
        if hasta is None:
            f.append("%s la conclusión «%s» %s" % (cod, r, "va en el orden en que la voz la dice" if recorte(ws, 0) is not None else
                     "no es lo que dice la voz: cada línea del resumen es un recorte literal de la voz antes de la frase "
                     "final (sus palabras, en orden; se puede acortar, no reescribir)"))
            continue
        desde = hasta
    return f


def vocabulario_tema(hilo, tarjetas, cifras=None):
    """Raíces (5 letras) de las palabras con contenido del tema, la tesis, los titulares y el concepto y la unidad de cada
    cifra verificada del hilo: F3 ancla la frase final al fenómeno del video (no a lo que el guion se invente)."""
    texto = " ".join([hilo.get("tema", ""), hilo.get("tesis", "")] + [t.get("titular") or "" for t in tarjetas] +
                     ["%s %s" % (c.get("concepto", ""), c.get("unidad", "")) for c in (cifras or {}).values()])
    return {w[:5] for w in _plano(texto).split() if len(w) >= 5 and w not in STOP and w not in GENERICAS and not w.isdigit()}


# F9 (m057, /analyze-improve): la última escena perdió 3–5× la mediana en 7 piezas; la gente se va cuando el video
# anuncia que se acabó («Eso fue lo más importante de hoy», «Para terminar»). El cierre no se despide: remata.
ANUNCIA_FIN = re.compile(r"\b(eso\s+(?:fue|es)\s+(?:todo|lo\s+m[aá]s\s+importante)|(?:en\s+)?la\s+(?:pr[oó]xima|siguiente)\s+parte|"
                         r"(?:en\s+)?el\s+(?:pr[oó]ximo|siguiente)\s+(?:video|cap[ií]tulo|episodio)|para\s+(?:terminar|cerrar|finalizar)|en\s+resumen|"
                         r"resumiendo|hasta\s+aqu[ií]|hasta\s+ma[ñn]ana|ma[ñn]ana\s+(?:seguimos|te\s+cuento|volvemos)|nos\s+vemos|"
                         r"gracias\s+por\s+(?:ver|llegar)|y\s+as[ií]\s+termina|as[ií]\s+termina\s+(?:este|el)\s+video)\b", re.I)


def serie_de(st):
    """La parte de /serie de un video.json ({parte, de, titulo, siguiente…}) o {}. /departamento guarda en «serie» un
    texto («departamentos»): eso no es una parte."""
    s = (st or {}).get("serie")
    return s if isinstance(s, dict) else {}


def anuncia_fin(texto):
    """F9: la frase con que la voz del cierre anuncia que el video se acabó, o None."""
    m = ANUNCIA_FIN.search(sin_pausas(texto or ""))
    return m.group() if m else None


def reglas_cierre(cierre, st, hilo, tarjetas, numeros_gancho, cifras=None):
    """F1–F9 de la frase final del cierre (referencias/cierres.md) → fallas."""
    f = []
    fin_ = anuncia_fin(cierre.get("texto"))
    if fin_:
        f.append("F9 el cierre anuncia que el video se acabó («%s»): la gente se va en cuanto reconoce el final; remata "
                 "sin despedirte (el bucle vuelve al gancho)" % fin_)
    tipo, forma, fin = cierre.get("tipo"), cierre.get("forma"), final_de(cierre)
    if tipo not in CIERRE_FORMAS:
        return ["F1 cierre.tipo «%s» no es remate|pregunta (lo normal es remate; a veces, pregunta)" % tipo]
    if forma not in CIERRE_FORMAS[tipo]:
        f.append("F1 cierre.forma «%s» no es una forma de %s (%s)" % (forma, tipo, "|".join(CIERRE_FORMAS[tipo])))
    ser = serie_de(st)
    if forma == "puente" and not (ser.get("parte") and ser["parte"] < ser.get("de", 0)):
        f.append("F1 la forma «puente» es de una parte de /serie que no es la última (la pregunta que abre la siguiente)")
    if forma == "legado" and (hilo or {}).get("modo") != "historia":
        f.append("F1 la forma «legado» es de /historia (lo que la gente hace hoy con lo que la historia dejó); un video de datos cierra con consecuencia")
    if not fin:
        return f + ["F1 falta cierre.final (la frase con que termina la voz)"]
    if palabras(fin) > FINAL_PALABRAS or len(fin) > FINAL_CARACTERES:
        f.append("F2 la frase final «%s» tiene más de %d palabras o %d caracteres: se lee sola en grande" % (fin, FINAL_PALABRAS, FINAL_CARACTERES))
    if tipo == "pregunta" and (not fin.endswith("?") or fin.count("?") > 1):
        f.append("F2 una pregunta final: una sola y termina en «?»")
    if tipo == "remate" and "?" in fin:
        f.append("F2 un remate no es una pregunta (sin «?»); si quieres preguntar, tipo pregunta")
    vocab = vocabulario_tema(hilo, tarjetas, cifras)
    if not any(w[:5] in vocab for w in _plano(fin).split() if len(w) >= 5):
        pista = [w for w in dict.fromkeys(_plano(" ".join([hilo.get("tema", "")] + [t.get("titular") or "" for t in tarjetas])).split())
                 if len(w) >= 5 and w not in STOP and w not in GENERICAS and not w.isdigit()][:6]
        f.append("F3 «%s» no nombra nada del tema del video (%s…): la frase final habla del fenómeno del video, no de una "
                 "analogía de otro ámbito (los cuartos de una casa no son los espacios de una cárcel)" % (fin, ", ".join(pista)))
    m = CEBO.search(" ".join((fin, cierre.get("texto") or "")))
    if m:
        f.append("F4 «%s» es cebo de interacción (pedir comentar, etiquetar, compartir): Meta lo penaliza, también en el audio" % m.group())
    if tipo == "pregunta" and TEMA_SENSIBLE.search(" ".join((hilo.get("tema", ""), hilo.get("tesis", "")))):
        if forma == "experiencia":
            f.append("F5 tema sensible: la pregunta no pide la experiencia del espectador (lo expone como víctima o juzgado); "
                     "pregunta por el sistema (elegir, predicción, decidir, lugar, porqué)")
        m = EXPONE.search(fin)
        if m:
            f.append("F5 tema sensible: «%s» expone al espectador o a su familia" % m.group())
    con = cierre.get("consecuencia") or {}
    if tipo == "remate":
        # F6: un remate no termina con un dato (el dato va en las conclusiones): a lo más una cifra y nunca la del gancho
        nums = numeros_sin_anios(fin)
        if len(nums) > 1:
            f.append("F6 el remate «%s» dice %d cifras: terminar con un dato no es un remate; las cifras van en las "
                     "conclusiones y la frase final dice lo que le pasa a la gente (a lo más una cifra: cuántos lo viven)"
                     % (fin, len(nums)))
        repetidas = [v for v in numeros_gancho if escribe_numero(v, [fin])]
        if repetidas:
            f.append("F6 el remate repite la cifra del gancho (%s): eso es volver al dato; di su consecuencia (quién lo vive, "
                     "qué pierde, qué le sigue)" % ", ".join(clave(v) for v in repetidas))
    if forma in ("consecuencia", "legado"):
        if forma == "consecuencia" and con.get("mecanismo") not in MECANISMOS:
            f.append("F6 cierre.consecuencia.mecanismo «%s» no es uno de %s" % (con.get("mecanismo"), "|".join(MECANISMOS)))
        quien, verbo = (con.get("quien") or "").strip(), (con.get("verbo") or "").strip()
        if not quien or _plano(quien) not in _plano(fin):
            f.append("F6 cierre.consecuencia.quien «%s» tiene que estar en la frase final (quién vive la consecuencia)" % quien)
        elif not HUMANO.search(quien):
            f.append("F6 cierre.consecuencia.quien «%s» no es gente (familias, niños, madres, conductores, presos…): la "
                     "consecuencia le pasa a personas, no a una tasa ni a una institución" % quien)
        if not verbo or not re.search(r"\b%s\b" % re.escape(_plano(verbo)), _plano(fin)):
            f.append("F6 cierre.consecuencia.verbo «%s» tiene que estar en la frase final (lo que les pasa, conjugado)" % verbo)
        elif forma == "legado" and PASADO.search(_plano(verbo)):
            f.append("F6 legado: el verbo «%s» no está en presente; el legado es lo que hacen HOY con lo que dejó la historia "
                     "(siguen, abren, toman, encienden)" % verbo)
    if tipo == "remate":
        m = FATALISMO.search(" ".join((fin, cierre.get("texto") or "")))
        if m:
            f.append("F8 «%s» afirma lo que el hilo no dice (fatalismo): di lo que ya pasó o lo que sigue pendiente, no que "
                     "no tiene remedio" % m.group())
        m = FUTURO.search(fin)
        if m and not (con.get("proyeccion") and con["proyeccion"] in (cifras or {})):
            f.append("F8 «%s» proyecta al futuro una pérdida que la fuente no proyecta: usa lo que ya pasó («ya», «este año "
                     "van») o declara cierre.consecuencia.proyeccion con el id de una cifra que proyecte" % m.group())
    if cierre_dicho_rige(st):   # F11 (2026-12-15)
        f.extend(cierre_dicho(cierre))
    rec = st.get("cierres_recientes") or {}
    if tipo == "pregunta" and forma != "puente" and "pregunta" in (rec.get("tipos") or []):   # el puente de /serie es obligatorio
        f.append("F7 el video anterior cerró con una pregunta (la última pieza del feed, de cualquier flujo): la pregunta va "
                 "solo a veces; este cierra con un remate")
    if forma not in FORMAS_SIN_ROTAR and forma in (rec.get("formas") or []):
        f.append("F7 la forma «%s» cerró una de las últimas %d piezas (%s): usa otra" % (forma, ROTACION_CIERRES, ", ".join(rec["formas"])))
    if forma == "consecuencia" and con.get("mecanismo") in (rec.get("mecanismos") or []):
        f.append("F7 el mecanismo «%s» cerró la última pieza: usa otro (%s)"
                 % (con["mecanismo"], "|".join(m for m in MECANISMOS if m != con["mecanismo"])))
    return f


def promesas_recientes(slug_actual, n=ROTACION_PROMESAS, piezas=None):
    """P3 sobre el feed entero: las formas de promesa de las últimas n piezas que la llevan, de cualquier flujo y con las
    partes de /serie (tres partes seguidas de una serie repitieron forma cuando P3 no las veía). Una pieza anterior al
    catálogo sin `promesa_forma` cuya promesa anunciaba el video cuenta como «anuncio» (ya no es forma válida, pero
    así se ve en el digesto)."""
    out = []
    for x in (piezas_feed(slug_actual) if piezas is None else piezas):
        fr = x["frases"]
        forma = fr.get("promesa_forma") or ("anuncio" if META_PROMESA.search(fr.get("promesa") or "") else None)
        if forma:
            out.append(forma)
    return out[-n:]


AVISOS_PROMESA = []


# m409 (2026-11-19, video3d): las enumeraciones («Estanzuela, …; Morazán, …») y los dos puntos alargan la locución: se
# estimaron 74 s y la voz real duró 87.8 s. Cada «;» o «:» suma PAUSA_PUNTO_COMA_S y cada coma de una enumeración (una
# oración con dos comas o más) PAUSA_COMA_ENUM_S
PAUSA_PUNTO_COMA_S, PAUSA_COMA_ENUM_S = 0.4, 0.3


def pausas_de_puntuacion(texto):
    """m409: segundos que suman «;», «:» y las comas de enumeración (≥ 2 comas en la misma oración)."""
    t = texto or ""
    s = PAUSA_PUNTO_COMA_S * len(re.findall(r"[;:](?=\s|$)", t))
    for oracion in re.split(r"[.?!…;:](?=\s|$)", t):
        comas = len(re.findall(r",(?=\s)", oracion))
        s += PAUSA_COMA_ENUM_S * comas if comas >= 2 else 0
    return s


def segundos_voz(texto, pausas=False):
    """Segundos estimados de una voz (con las cifras ya en palabras). `pausas` (m409) suma las de «;», «:» y las
    enumeraciones: lo usa /video-3d (C3D9); los demás flujos tienen sus topes (SE7, H…) calibrados sin ellas."""
    t = sin_pausas(texto or "")
    NE.AVISOS.clear()
    try:
        n = len(NE.convertir(t)[1])
    except ValueError:
        n = len(t)
    NE.AVISOS.clear()
    return n / CPS + (pausas_de_puntuacion(t) if pausas else 0.0)


# P6 (2026-11-10, decisión del usuario): `promesa.pregunta` es la pregunta concreta que el video responde; va EN
# PANTALLA (no en la voz) SOLO en la escena que la paga, con su check, cuando el dato ya se ve (video/comun.js
# V.pregunta). Antes salía también con la promesa y en la bisagra: sin dato en pantalla no apuntaba a nada y tapaba
# la etiqueta de la foto y el mini-mapa (usuario, 2026-11-10, terremoto P1: «solo tiene sentido cuando ya muestran el
# dato»). Vale para /historia, /serie y /explica.
P6_DESDE = "2026-11-10"          # los trabajos empezados antes solo reciben aviso (sus guiones ya estaban aprobados)
PREGUNTA_PALABRAS = 9
PROMESA_ANTES_S = 10.0           # la voz de la promesa empieza antes de este segundo (ahí se pierden ≈ 25 puntos)
PREGUNTA_S = {"promesa": 4.0, "bisagra": 2.6, "pago": 3.6}   # lo que se queda en pantalla cada vez


def revisar_pregunta(g, st, p, escenas):
    if st.get("tipo") not in ("historia", "explica"):
        return []
    f = []
    q = (p.get("pregunta") or "").strip()
    if not q:
        f.append("P6 falta promesa.pregunta: la pregunta concreta que el video responde (≤ %d palabras, con su sujeto), para "
                 "la pantalla; la voz no cambia (referencias/promesas.md)" % PREGUNTA_PALABRAS)
    else:
        if not (q.startswith("¿") and q.endswith("?")):
            f.append("P6 promesa.pregunta es una pregunta («¿…?»)")
        if len(q.split()) > PREGUNTA_PALABRAS:
            f.append("P6 promesa.pregunta de ≤ %d palabras (tiene %d): se lee de un vistazo" % (PREGUNTA_PALABRAS, len(q.split())))
        if META_PROMESA.search(q):
            f.append("P6 promesa.pregunta anuncia el video («%s»): pregunta por la historia" % META_PROMESA.search(q).group(0))
        e1 = escenas[0] if escenas else {}
        de_gancho = " ".join(str(x) for x in (e1.get("texto"), e1.get("titular"), (e1.get("cinetico") or {}).get("pantalla"),
                                               (e1.get("cinetico") or {}).get("linea")) if x)
        propias = lambda t: {w for w in _plano(t).split() if len(w) > 3}
        if propias(de_gancho) and not propias(q) & propias(de_gancho):
            f.append("P6 promesa.pregunta no nombra al sujeto del gancho: quien la lee sola sabe de qué historia es")
    # la promesa se oye antes del segundo 10
    txt = (p.get("texto") or "").strip()
    if p.get("en") == 2 and txt and len(escenas) > 1 and _plano(txt) in _plano(escenas[1].get("texto")):
        antes = _plano(escenas[1].get("texto")).split(_plano(txt))[0]
        t0 = segundos_voz(escenas[0].get("texto")) + (segundos_voz(antes) if antes.strip() else 0)
        if t0 > PROMESA_ANTES_S:
            f.append("P6 la promesa empieza a los %.1f s estimados (máximo %.0f s): va antes del contexto, en la primera "
                     "oración de la escena 2" % (t0, PROMESA_ANTES_S))
    if f and str(st.get("fecha") or P6_DESDE) < P6_DESDE:
        AVISOS_PROMESA.extend(f)
        return []
    return f


def inicio_de_texto(palabras, texto, defecto=0.5):
    """Segundo en que la voz empieza a decir `texto` dentro de las palabras de una escena (o `defecto`)."""
    ws, toks = [_plano(w["text"]) for w in palabras or []], _plano(texto or "").split()
    for k in (len(toks), min(4, len(toks))):
        if k:
            for j in range(len(ws) - k + 1):
                if ws[j:j + k] == toks[:k]:
                    return palabras[j]["start"]
    return defecto


def marcar_pregunta(escenas, g, serie=None):
    """S.pregunta = {texto, desde, dur, pagada} SOLO en la escena del pago, con su check (P6: la pregunta aparece cuando
    el dato ya se ve, no antes). En una parte de /serie con promesa de serie: en la última, en la escena que la responde
    (guion.responde_serie, SE18), con su check."""
    p = g.get("promesa") or {}
    q = (p.get("pregunta") or "").strip()
    for S in escenas:
        S.pop("pregunta", None)
        # «pregunta_p6», no «pregunta»: la escena adivina tiene su propio evento «pregunta» y no se toca
        S["eventos"] = [x for x in S.get("eventos") or [] if x.get("tipo") != "pregunta_p6"]
    por_n = {S["n"]: S for S in escenas}
    serie = serie or {}
    qs = (serie.get("promesa") or "").strip()
    rs = g.get("responde_serie")
    if qs and serie.get("parte") == serie.get("de") and por_n.get(rs) and (por_n[rs].get("tipo") or "") != "cierre":
        Sr = por_n[rs]
        d0 = max(0.8, ((Sr.get("R") or {}).get("fin") or 0) + 0.2)
        # entra cuando la voz dice la respuesta: la última palabra de la pregunta que suena en la escena (terremoto P4:
        # el resumen dura 50 s y la respuesta, «mató a tantos por las paredes», va al final)
        qw = {w for w in _plano(qs).split() if len(w) > 3}
        dichas = [w["start"] for w in Sr.get("palabras") or [] if _plano(w.get("text") or "").strip(" .,;:¿?") in qw]
        if dichas:
            fin_ok = Sr["dur"] - TRANSICION - 0.3 - 1.5
            d0 = max(d0, min(dichas[-1] - 0.3, fin_ok))
        if Sr["dur"] - TRANSICION - 0.3 - d0 >= 1.5:
            Sr["pregunta"] = {"texto": qs, "desde": d0, "dur": round(min(PREGUNTA_S["pago"], Sr["dur"] - TRANSICION - 0.3 - d0), 3), "pagada": True}
    if not q:
        return 0
    n = 0
    for clave, en, texto in (("pago", p.get("pago"), None),):
        S = por_n.get(en)
        if not S or S.get("pregunta") or (S.get("tipo") or "") == "cierre" or S.get("plantilla") == "cierre":
            continue
        desde = max(0.4, inicio_de_texto(S.get("palabras"), texto) - 0.1) if texto else max(0.8, ((S.get("R") or {}).get("fin") or 0) + 0.2)
        focos = [x["t"] for x in S.get("eventos") or [] if x.get("tipo") == "foco"]
        if clave == "pago" and len(focos) > 1:
            # la tarjeta va de cifra en cifra: la pregunta entra con la cifra que la responde, la última que la voz dice
            # junto a una palabra de la pregunta (terremoto P2: «1,142 muertos» → «23,000 muertos», no «76,504 heridos»)
            ws, qw = S.get("palabras") or [], set(_plano(q).split())
            dichas = [w["start"] for i, w in enumerate(ws) if w.get("num") and i + 1 < len(ws)
                      and _plano(ws[i + 1].get("text") or "").strip() in qw]
            t_resp = dichas[-1] if dichas else focos[-1]
            desde = max(desde, min(focos, key=lambda t: abs(t - t_resp)))
        dur = min(PREGUNTA_S[clave], S["dur"] - TRANSICION - 0.3 - desde)
        if dur < 1.5:
            continue
        S["pregunta"] = {"texto": q, "desde": round(desde, 3), "dur": round(dur, 3), "pagada": clave == "pago"}
        S["eventos"] = sorted((S.get("eventos") or []) + [{"t": round(desde, 3), "tipo": "pregunta_p6"}], key=lambda x: x["t"])
        n += 1
    return n


def validar_promesa(g, st, tarjetas):
    """P1–P4: la promesa (V9: texto literal en la escena `en`, pago en el último tercio) con su forma del catálogo, sin
    anunciar el video, rotando entre piezas; y la bisagra, el segundo enganche justo antes del giro."""
    f = []
    escenas = g.get("escenas") or []
    n = len(escenas)
    p = g.get("promesa")
    if not isinstance(p, dict) or not all(k in p for k in ("texto", "en", "pago")):
        return ["V9 promesa: falta {texto, forma, en, pago} (referencias/promesas.md)"]
    txt = (p.get("texto") or "").strip()
    if not 10 <= len(txt) <= 80:
        f.append("V9 promesa.texto de 10–80 caracteres")
    if p.get("en") not in (1, 2):
        f.append("V9 promesa.en debe ser 1 o 2 (llegó %s)" % p.get("en"))
    elif txt and _plano(txt) not in _plano(escenas[p["en"] - 1].get("texto")):
        f.append("V9 promesa.texto no aparece literal en la voz de la escena %d" % p["en"])
    if txt and PROMESA_CONECTOR.match(txt):
        f.append("V9 promesa.texto empieza con un conector suelto («%s»): la promesa es una oración propia" % txt.split()[0])
    lo = math.ceil(2 * n / 3)
    if not isinstance(p.get("pago"), int) or not lo <= p["pago"] <= n or p["pago"] == p.get("en"):
        f.append("V9 promesa.pago = %s debe estar en el último tercio (escenas %d–%d) y ser distinto de «en»" % (p.get("pago"), lo, n))
    # P5 la escena 2 no es una escena quieta y larga (la promesa se cae en el segundo 5–15)
    if len(escenas) > 1:
        s2 = segundos_voz(escenas[1].get("texto"))
        (aviso2, max2), _ = topes_escena2(st.get("fecha"))
        if s2 > max2:
            f.append("P5 la escena 2 dura %.1f s estimados (máximo %.0f s): ahí se pierden 9–24 puntos; pártela o recórtala y "
                     "que pague algo nuevo (un dato, una imagen) antes de los %.0f s" % (s2, max2, ESCENA2_AVISO_S))
        elif s2 > aviso2:
            AVISOS_PROMESA.append("P5 la escena 2 dura %.1f s estimados (> %.0f s): entre los 3 y los 10 s se pierden 21 puntos y lo "
                                  "que queda a los 10 s es lo que mejor acompaña a las vistas; que cambie la imagen o entre un golpe a "
                                  "los 3–4 s, o pártela (las escenas 2 de menos de 6 s dejaron 41 %% a los 10 s; las de 8 s o más, "
                                  "34–36 %%)" % (s2, aviso2))
    # P1 forma del catálogo
    forma = p.get("forma")
    if forma not in PROMESA_FORMAS:
        f.append("P1 promesa.forma «%s»: una de %s (referencias/promesas.md)" % (forma, "|".join(PROMESA_FORMAS)))
    # P2 la promesa no anuncia el video
    m = META_PROMESA.search(txt)
    if m:
        f.append("P2 promesa.texto anuncia el video («%s»): la intriga sale de la historia (una pregunta concreta, lo que "
                 "el protagonista no sabía, lo que estaba en juego, un plazo, una contradicción, un secreto), nunca de «al "
                 "final», «vas a ver» o «quédate» (referencias/promesas.md)" % m.group(0))
    # P3 rotación entre piezas
    rec = st.get("promesas_recientes")
    if rec is None:   # un trabajo sin la rotación guardada la lee ahora; una maqueta no rota contra lo producido
        rec = [] if st.get("fixture") else promesas_recientes(st.get("slug"))
    if forma in PROMESA_FORMAS and forma in rec:
        f.append("P3 la forma «%s» abrió una de las últimas %d piezas (%s): usa otra" % (forma, ROTACION_PROMESAS, ", ".join(rec)))
    # P6 la recompensa clara: la pregunta que el video responde, en pantalla (no en la voz: P2 sigue igual)
    f += revisar_pregunta(g, st, p, escenas)
    # P4 bisagra
    b = g.get("bisagra")
    if not isinstance(b, dict) or not all(k in b for k in ("texto", "forma", "en", "pago")):
        f.append("P4 falta bisagra {texto, forma, en, pago}: el segundo enganche, justo antes del giro (referencias/promesas.md)")
        return f
    bt = (b.get("texto") or "").strip()
    if not BISAGRA_CARACTERES[0] <= len(bt) <= BISAGRA_CARACTERES[1]:
        f.append("P4 bisagra.texto de %d–%d caracteres" % BISAGRA_CARACTERES)
    if b.get("forma") not in PROMESA_FORMAS:
        f.append("P1 bisagra.forma «%s»: una de %s" % (b.get("forma"), "|".join(PROMESA_FORMAS)))
    elif b.get("forma") == forma:
        f.append("P1 bisagra.forma = promesa.forma («%s»): el segundo enganche usa otro mecanismo" % forma)
    mb = META_PROMESA.search(bt)
    if mb:
        f.append("P2 bisagra.texto anuncia el video («%s»): re-engancha con la historia misma" % mb.group(0))
    if bt and PROMESA_CONECTOR.match(bt) and not re.match(r"^[¿¡«\s]*pero\b", bt, re.I):
        f.append("P4 bisagra.texto empieza con un conector suelto («%s»)" % bt.split()[0])
    en, pago = b.get("en"), b.get("pago")
    if not isinstance(en, int) or not 2 <= en <= n:
        f.append("P4 bisagra.en = %s no es una escena del video" % en)
        return f
    if bt and _plano(bt) not in _plano(escenas[en - 1].get("texto")):
        f.append("P4 bisagra.texto no aparece literal en la voz de la escena %d" % en)
    if en == p.get("en"):
        f.append("P4 bisagra.en = promesa.en: la bisagra va a mitad del video, no con la promesa")
    beats = {x.get("n"): x.get("beat") for x in st.get("tarjetas") or [] if isinstance(x, dict)}
    giro = next((i for i, e in enumerate(escenas, 1) if e.get("giro")), None) or \
        next((i for i, e in enumerate(escenas, 1) if e.get("enlace") == "pero" and beats.get(e.get("tuit")) == "giro"), None) or \
        next((i for i, e in enumerate(escenas, 1) if i > 2 and beats.get(e.get("tuit")) == "giro"), None)
    if giro:
        if en not in (giro - 1, giro):
            f.append("P4 bisagra.en = %d: va justo antes del giro (escena %d): en la escena %d o al abrir la del giro"
                     % (en, giro, giro - 1))
    else:
        a, z = math.ceil(BISAGRA_TRAMO[0] * n), math.floor(BISAGRA_TRAMO[1] * n)
        if not a <= en <= z:
            f.append("P4 bisagra.en = %d: sin giro, va a mitad del video (escenas %d–%d)" % (en, a, z))
    # la paga el giro o una escena posterior (si abre la escena del giro, el giro mismo la paga)
    desde = max(en + (0 if en == giro else 1), giro or 0)
    if not isinstance(pago, int) or not desde <= pago <= n:
        f.append("P4 bisagra.pago = %s: la paga el giro o una escena posterior (%d–%d)" % (pago, desde, n))
    return f


def lineas_promesas(rec, sin_rotacion=False):
    """El bloque del digesto con las formas de promesa recientes (P3) y el catálogo."""
    return ["- %s" % ("(prueba: sin rotación)" if sin_rotacion else "Formas de las últimas %d piezas (bloqueadas): %s"
                      % (ROTACION_PROMESAS, ", ".join(rec) or "ninguna")),
            "- Formas: %s. Ni la promesa ni la bisagra anuncian el video («al final», «vas a ver», «quédate», «más "
            "adelante»: P2). La bisagra va justo antes del giro con otra forma (P4). Catálogo y ejemplos de forma en "
            "referencias/promesas.md." % " | ".join(PROMESA_FORMAS)]


def lineas_rendimiento_real(pors=("familia", "visual")):
    """«Rendimiento real» (memoria/metricas.json de /analyze-improve): qué familias y visuales retienen en esta cuenta.
    Informa, no bloquea: R9 sigue siendo la regla; una categoría ▼ exige un `por_que` que diga qué la hace distinta."""
    try:
        import metricas
        return metricas.lineas_rendimiento(pors)
    except Exception as e:  # unas métricas ilegibles nunca detienen un video
        return ["- (métricas ilegibles: %s)" % e]


def lineas_recientes(rec, sin_rotacion=False):
    if sin_rotacion:
        return ["- (prueba: sin rotación)"] + lineas_aperturas(rec, sin_rotacion=True)
    return ["- Familias bloqueadas (últimas %d piezas del feed, de cualquier flujo): %s" % (ROTACION_FAMILIAS, ", ".join(rec["familias"]) or "ninguna"),
            "- Visual bloqueado (última pieza): %s" % (", ".join(rec["visuales"]) or "ninguno"),
            "- Todas las familias: %s · visuales: %s (qué visual admite cada familia: referencias/ganchos.md)"
            % (", ".join(FAMILIAS), ", ".join(VISUALES))] + lineas_aperturas(rec)


def gancho_elegido(trabajo):
    """El candidato que eligió el crítico (ganchos.json → elegido), o None si el video no pasó por la fase de ganchos."""
    ruta = os.path.join(trabajo, "ganchos.json")
    if not os.path.exists(ruta):
        return None
    G = leer(ruta)
    return next((c for c in G.get("candidatos") or [] if c.get("id") == G.get("elegido")), None)


CAMPOS_GANCHO = ("familia", "visual", "visual_datos", "pantalla", "linea", "verbo", "calculo", "icono")


# Quién eligió el gancho y el cierre (regla 11: el usuario elige entre 5, el crítico solo recomienda). Se guarda para
# medir si lo que elige el usuario rinde distinto de lo que recomendaba el crítico: `usuario` (eligió una opción),
# `critico` (corrió con `auto`: quedó la recomendación) o `propio` (dictó el suyo); `recomendado` = el id que proponía
# el crítico. En el guion de TRABAJO: guion.gancho {id, elegido_por, recomendado} y los mismos tres campos dentro de
# guion.cierre (también en ganchos.json y cierres.json, por si un retoque reescribe el guion); `entregar` los copia al
# guion de entrega (gancho.* y cierre.*) y memoria.py, al registro (frases.gancho_elegido_por…)
ELEGIDO_POR = ("usuario", "critico", "propio")
CAMPOS_ELECCION = ("id", "elegido_por", "recomendado")


def eleccion_gancho(trabajo, g=None):
    """{id, elegido_por, recomendado} del gancho del TRABAJO (guion.gancho; si un retoque lo borró, ganchos.json), o {}
    si el video no guardó quién eligió (un trabajo anterior al 2026-11-14)."""
    rg = os.path.join(trabajo, "guion.json")
    if g is None:
        g = leer(rg) if os.path.exists(rg) else {}
    e = g.get("gancho") if isinstance(g.get("gancho"), dict) else {}
    if e.get("elegido_por") not in ELEGIDO_POR:
        ruta = os.path.join(trabajo, "ganchos.json")
        G = leer(ruta) if os.path.exists(ruta) else {}
        e = {"id": G.get("elegido"), "elegido_por": G.get("elegido_por"), "recomendado": G.get("recomendado")}
    return {k: e.get(k) for k in CAMPOS_ELECCION if e.get(k)} if e.get("elegido_por") in ELEGIDO_POR else {}


def eleccion_cierre(trabajo, g=None):
    """{id, elegido_por, recomendado} del cierre del TRABAJO (guion.cierre; si un retoque reescribió el cierre con la
    misma frase final, cierres.json), o {}."""
    rg = os.path.join(trabajo, "guion.json")
    if g is None:
        g = leer(rg) if os.path.exists(rg) else {}
    c = g.get("cierre") if isinstance(g.get("cierre"), dict) else {}
    e = c
    if c.get("elegido_por") not in ELEGIDO_POR:
        ruta = os.path.join(trabajo, "cierres.json")
        C = leer(ruta) if os.path.exists(ruta) else {}
        cand = next((x for x in C.get("candidatos") or [] if x.get("id") == C.get("elegido")), None)
        mismo = cand and texto_llano(final_de(cand)) == texto_llano(final_de(c))
        e = {"id": C.get("elegido"), "elegido_por": C.get("elegido_por"), "recomendado": C.get("recomendado")} if mismo else {}
    return {k: e.get(k) for k in CAMPOS_ELECCION if e.get(k)} if e.get("elegido_por") in ELEGIDO_POR else {}


def cmd_elegir(a):
    """m787 · elegir TRABAJO [--gancho ID|recomendado] [--cierre ID|recomendado] [--por usuario|critico|propio]: deja dicho
    en guion.json (y en ganchos.json / cierres.json) QUIÉN eligió el gancho y el cierre, sin tocar un solo texto. Para cuando
    la elección se aplicó con `aplicar` (el gancho recomendado más su mejora) y no con `ganchos --usar` / `cierres --usar`:
    sin esto el registro decía «gancho sin registro · cierre sin registro»."""
    trabajo = os.path.abspath(a.trabajo)
    rg = os.path.join(trabajo, "guion.json")
    g = leer(rg)
    por = a.por or "usuario"
    if not (a.gancho or a.cierre):
        print("ERROR: elegir lleva --gancho y/o --cierre (un id de sus candidatos o «recomendado»)", file=sys.stderr)
        return 2
    dicho = []
    for parte, pedido, archivo in (("gancho", a.gancho, "ganchos.json"), ("cierre", a.cierre, "cierres.json")):
        if not pedido:
            continue
        ruta = os.path.join(trabajo, archivo)
        D = leer(ruta) if os.path.exists(ruta) else {}
        rec = D.get("recomendado")
        if not rec and parte == "gancho" and os.path.exists(os.path.join(trabajo, "seleccion.json")):
            rec = leer(os.path.join(trabajo, "seleccion.json")).get("recomendado")
        eid = rec if pedido == "recomendado" else pedido
        ids = [c.get("id") for c in D.get("candidatos") or []]
        if not eid:
            return falla("elegir --%s recomendado: %s no trae `recomendado`" % (parte, archivo))
        if ids and eid not in ids and not (parte == "gancho" and eid == GANCHO_USUARIO):
            return falla("elegir --%s: «%s» no es un candidato de %s (%s)" % (parte, eid, archivo, ", ".join(map(str, ids))))
        campos = {k: v for k, v in (("id", eid), ("elegido_por", por), ("recomendado", rec)) if v}
        if parte == "gancho":
            g["gancho"] = campos
        else:
            if not isinstance(g.get("cierre"), dict):
                return falla("elegir --cierre: el guion todavía no tiene `cierre` (primero cierres --usar o el Workflow)")
            g["cierre"].update(campos)
        if D:
            D.update(elegido=eid, elegido_por=por, recomendado=rec)
            escribir(ruta, D)
        dicho.append("%s %s por %s%s" % (parte, eid, por, " (recomendado: %s)" % rec if rec else ""))
    escribir(rg, g)
    print("elección anotada: %s · no se tocó ningún texto" % " · ".join(dicho))
    return 0


def cola_trabajo(trabajo, g=None):
    """La variante de la cola del cierre de este TRABAJO (m861) → corta | larga | None (como hoy): guion.cierre.cola o, si
    un retoque reescribió el cierre y la perdió, la que `cierres --usar` dejó en cierres.json."""
    rg = os.path.join(trabajo, "guion.json")
    if g is None:
        g = leer(rg) if os.path.exists(rg) else {}
    v = CA.cola_de(g)
    if v is None:
        ruta = os.path.join(trabajo, "cierres.json")
        c = (leer(ruta) if os.path.exists(ruta) else {}).get("cola")
        v = c if c in CA.VARIANTES else None
    return v


def tiempos_cierre_cola(g, ps, k_preg, k_inv, fin_voz, cola=None):
    """Cuándo entra «Sígueme en» y cuánto dura la cola del cierre → ({"sigue": s}, cola en segundos). `ps`: las palabras
    de la voz del cierre; `k_preg`: dónde empieza la frase final; `k_inv`: dónde empieza la invitación de /serie (len(ps)
    si no hay). Como hoy (variante larga o sin anotar): «Sígueme en» entra con la invitación o al terminar la voz, y la
    cola es COLA_CIERRE. Variante corta (m861): sin invitación, entra CA.SIGUE_TRAS_FINAL_S después de la frase final,
    sobre la voz; la cola baja a CA.COLA_CORTA_S, pero nunca tanto que «Sígueme en» quede en pantalla menos que hoy."""
    corta = (cola if cola is not None else CA.cola_de(g)) == "corta"
    if k_inv < len(ps):
        sigue = ps[k_inv]["start"] - 0.05
    elif corta:
        sigue = min(fin_voz + 0.1, max(0.2, ps[k_preg]["start"] - 0.1) + CA.SIGUE_TRAS_FINAL_S)
    else:
        sigue = fin_voz + 0.1
    seg = max(CA.COLA_CORTA_S, COLA_CIERRE - (fin_voz - sigue)) if corta else COLA_CIERRE
    return {"sigue": round(sigue, 3)}, round(min(seg, COLA_CIERRE), 3)


def con_eleccion(entrega, trabajo, g=None):
    """Copia al guion de ENTREGA quién eligió el gancho y el cierre (gancho.elegido_por, gancho.recomendado, gancho.id y
    lo mismo en cierre) y la variante de la cola del cierre (cierre.cola, m861: de ahí la lee `metricas.py rendimiento
    --por cola`); sin elección guardada no toca nada (los trabajos viejos se entregan igual)."""
    for clave, e in (("gancho", eleccion_gancho(trabajo, g)), ("cierre", eleccion_cierre(trabajo, g))):
        if e and isinstance(entrega.get(clave), dict):
            entrega[clave] = dict(entrega[clave], **e)
    v = cola_trabajo(trabajo, g)
    if v and isinstance(entrega.get("cierre"), dict):
        entrega["cierre"] = dict(entrega["cierre"], cola=v)
    return entrega


def mismo_gancho(e, c, promesa=None):
    """La escena 1 es el candidato `c` tal cual; la voz puede llevar además la promesa si va en la escena 1."""
    if any((e.get(k) or None) != (c.get(k) or None) for k in CAMPOS_GANCHO):
        return False
    t, tc = _plano(e.get("texto")), _plano(c.get("texto"))
    if t == tc:
        return True
    return (promesa or {}).get("en") == 1 and t.startswith(tc) and _plano(promesa.get("texto")) in t


def sugerir_tarjetas(tuits, tarjetas, dur):
    """Orden sugerido: T1, luego giro e impacto, luego contexto con plantilla animada, luego el resto (sin el cierre)."""
    beats = {t["n"]: t.get("beat") for t in tuits}
    disp = {t["n"]: t for t in tarjetas}
    orden = [1] if 1 in disp else []
    for b in ("giro", "impacto"):
        orden += [n for n in sorted(disp) if beats.get(n) == b and n not in orden]
    orden += [n for n in sorted(disp) if n not in orden and beats.get(n) != "cierre"
              and disp[n]["plantilla"] in PLANTILLAS_ANIMADAS]
    orden += [n for n in sorted(disp) if n not in orden and beats.get(n) != "cierre"]
    return sorted(orden[:dur["tarjetas"][1]])


def escala_humana(cid, c):
    """Traducciones posibles de una cifra, con su `calculo` listo para el guion (≤ 2 líneas)."""
    out = []
    partes = [p.get("valor") for p in c.get("partes") or []]
    partes = [p for p in partes if isinstance(p, (int, float)) and not isinstance(p, bool)]
    v = c.get("valor")
    if len(partes) >= 2 and partes[0]:
        out.append("×%.1f entre las dos primeras partes (calculo: %s.partes[1]/%s.partes[0]) · %+.0f %% (calculo: (%s.partes[1]/%s.partes[0]-1)*100)"
                   " · %.0f por cada 100 (calculo: %s.partes[1]/%s.partes[0]*100; V2 acepta la base del «por cada»)"
                   % (partes[1] / partes[0], cid, cid, (partes[1] / partes[0] - 1) * 100, cid, cid, partes[1] / partes[0] * 100, cid, cid))
    u = str(c.get("unidad", "")).lower()
    if isinstance(v, (int, float)) and not isinstance(v, bool) and ("%" in u or "porcentaje" in u or "por ciento" in u) and 0 < v < 100:
        out.append("1 de cada %d (calculo: 100/%s)" % (round(100 / v), cid))
    serie = c.get("serie") or []
    v0 = serie[0].get("v") if serie else None
    if len(serie) >= 2 and isinstance(v0, (int, float)) and v0 and isinstance(v, (int, float)) and not isinstance(v, bool):
        out.append("×%.1f desde %s (calculo: %s/%s.serie[0]) · %+.0f %% (calculo: (%s/%s.serie[0]-1)*100)"
                   % (v / v0, serie[0].get("p"), cid, cid, (v / v0 - 1) * 100, cid, cid))
    return out[:2]


RE_ANIO = re.compile(r"(?:19|20)\d\d(?!\d)")


def anios_de(t, cifras):
    """Años que la tarjeta tiene como etiqueta (los `p` de la serie o los nombres de las partes de sus cifras): si la
    voz los dice, `tiempos` hace latir esa columna (T.anios) y cuenta el evento para V10. «1997-98» cuenta como 1997."""
    out = []
    for cid in t.get("cifra_ids") or []:
        c = cifras.get(cid) or {}
        etiquetas = [str(p.get("p", "")) for p in (c.get("serie_final") or c.get("serie") or [])] + \
                    [str(p.get("nombre", p.get("etiqueta", ""))) for p in (c.get("partes_final") or c.get("partes") or [])]
        for et in etiquetas:
            m = RE_ANIO.match(et.strip())
            if m and m.group() not in out:
                out.append(m.group())
    return out


def nombres_depto():
    """{GT01: «Guatemala», …} del bloque NOMBRES de templates/base.html (el mismo que usa la tarjeta de mapa)."""
    global _NOMBRES_DEPTO
    if _NOMBRES_DEPTO is None:
        base = open(os.path.join(RAIZ, "templates", "base.html"), encoding="utf-8").read()
        m = re.search(r"const NOMBRES = \{([\s\S]*?)\};", base)
        _NOMBRES_DEPTO = dict(re.findall(r'(GT\d\d):\s*"([^"]+)"', m.group(1))) if m else {}
    return _NOMBRES_DEPTO


def depto_id(nombre):
    """«Escuintla» → «GT05» (NOMBRES de templates/base.html); None si no es un departamento."""
    if not nombre:
        return None
    if re.fullmatch(r"GT\d\d", nombre):
        return nombre
    plano = _plano(nombre)
    return next((k for k, v in nombres_depto().items() if _plano(v) == plano), None)


def items_de(datos, orden=None):
    """[(nombre, valor)] de una tarjeta barras-h (`items`) o mapa (`valores` por departamento), ordenados de mayor a
    menor (o al revés con orden «asc»): los puestos de la escena ranking."""
    datos = datos or {}
    if datos.get("items"):
        its = [(str(it.get("nombre", "")), float(it["valor"])) for it in datos["items"] if it.get("valor") is not None]
    elif datos.get("valores"):
        its = [(nombres_depto().get(k, k), float(v)) for k, v in datos["valores"].items() if v is not None]
    else:
        return []
    return sorted(its, key=lambda x: x[1], reverse=(orden != "asc"))


def ranking_ventana(datos, orden, destacar):
    """/departamento: el ranking completo de una tarjeta (mapa con los 22 o barras-h) visto por una ventana → (filas,
    índice del destacado en el ranking, total) o None si el destacado no está. filas = [(puesto, nombre, valor)] con None
    donde va la fila «…»: los 2 primeros, «…», el vecino de arriba, el destacado y el de abajo (si el destacado está
    entre los 4 primeros, la lista corrida hasta su vecino de abajo)."""
    todos = items_de(datos, orden)
    cod = DP.resolver(destacar) if destacar else None
    nombre = nombres_depto().get(cod, destacar) if cod else destacar
    idx = next((k for k, (nm, _) in enumerate(todos) if _plano(nm) == _plano(nombre)), None)
    if idx is None:
        return None
    if idx <= 3:
        ks = list(range(0, min(len(todos), idx + 2)))
    else:
        ks = [0, 1, None] + [k for k in (idx - 1, idx, idx + 1) if k < len(todos)]
    return [None if k is None else (k + 1, todos[k][0], todos[k][1]) for k in ks], idx, len(todos)


def puntos_de(datos, guardar_et=(), guardar_v=()):
    """[(etiqueta, valor, sub, destacado)] de una tarjeta antes-despues (2 puntos) o linea (la serie destacada o la
    primera; si tiene más de TIEMPO_PUNTOS, el primero, el último y los que la voz dice (etiquetas `guardar_et` o
    valores `guardar_v`), y el resto de los lugares equiespaciados entre los demás): la escena tiempo. Antes se
    muestreaba sin mirar la voz y se perdía el año que la voz decía (el pico de 2019 en cárceles)."""
    datos = datos or {}
    if datos.get("antes") and datos.get("despues"):
        a, b = datos["antes"], datos["despues"]
        return [(str(a.get("etiqueta", "")), float(a["valor"]), a.get("sub"), False),
                (str(b.get("etiqueta", "")), float(b["valor"]), b.get("sub"), True)]
    if datos.get("series"):
        serie = next((x for x in datos["series"] if x.get("destacar")), datos["series"][0])
        ets, vals = datos.get("etiquetasX") or [], serie.get("valores") or []
        idx = [k for k, v in enumerate(vals) if v is not None]
        if len(idx) > TIEMPO_PUNTOS:
            et_de = lambda k: str(ets[k]) if k < len(ets) else str(k + 1)  # noqa: E731
            fijos = {idx[0], idx[-1]} | {k for k in idx if et_de(k) in set(map(str, guardar_et))
                                         or any(abs(float(vals[k]) - float(g)) < 1e-6 for g in guardar_v)}
            otros = [k for k in idx if k not in fijos]
            libres = max(0, TIEMPO_PUNTOS - len(fijos))
            elegidos = [otros[round(j * (len(otros) - 1) / max(1, libres - 1))] for j in range(libres)] if otros and libres else []
            idx = sorted(fijos | set(elegidos))
        return [(str(ets[k]) if k < len(ets) else str(k + 1), float(vals[k]), None, k == idx[-1]) for k in idx]
    return []


def pildora_texto(antes, despues, modo="factor", dec=None):
    """La píldora de antes-despues («×1.77» o «+77%»), calculada como H.pildora en templates/base.html."""
    if modo == "ninguna" or not antes:
        return None
    d = 2 if dec is None else dec
    factor = despues / antes
    if modo == "factor":
        return "×" + ("%.*f" % (d, factor))
    pct = (factor - 1) * 100
    return ("−" if pct < 0 else "+") + ("%.*f" % (0 if d > 1 else d, abs(pct))) + "%"


def datos_tarjeta(html):
    """El bloque `const DATA = {…};` de la tarjeta evaluado con node (es un literal de JS, no JSON) → dict, o None.
    Las escenas a pantalla completa (ranking, tiempo, escala) lo necesitan en `tiempos` para saber qué valores entran."""
    m = re.search(r"const DATA = (\{[\s\S]*?\n\});", html)
    if not m:
        return None
    r = subprocess.run(["node", "-e", "const D = (%s); process.stdout.write(JSON.stringify(D));" % m.group(1)],
                       capture_output=True, text=True)
    if r.returncode or not r.stdout.strip():
        return None
    try:
        return json.loads(r.stdout)
    except ValueError:
        return None


def lineas_departamento(dep, hilo, tarjetas):
    """Sección «Modo departamento» del digesto (/departamento, D1–D9; referencias/flujo-departamento.md)."""
    if not dep:
        return []
    nom, cod = dep["nombre"], dep["codigo"]
    ks = [nom] + list(dep.get("alias") or [])
    de_tuit = {c: t["n"] for t in hilo.get("tuits") or [] for c in t.get("cifra_ids") or []}
    mapas = [t["n"] for t in tarjetas if t.get("plantilla") == "mapa" and DP.valores_22(t.get("datos") or {})]
    pts = ["%s%s: puesto %d de %d (valor %s)" % (k, " (T%d)" % de_tuit[k] if k in de_tuit else "", p["puesto"], p["de"], clave(p["valor"]))
           for k, p in sorted((dep.get("puestos") or {}).items())]
    return ["", "## Modo departamento · %s (%s) — serie de los 22 (gates D1–D9, referencias/flujo-departamento.md; el crítico y el agente de ganchos leen además referencias/roles/<su rol>/departamento.md)" % (nom, cod),
            "- Gancho de identidad: familia `lugar`, `tu` o `ranking` («Si eres de %s…», «En %s…»). **%s** (o un alias: %s) "
            "suena en la voz en los primeros %.0f s (D1) y se lee en la pantalla del gancho, o el visual es `lugar` con depto "
            "%s (D2)." % (nom, nom, nom, ", ".join(ks[1:]) or "—", DP.CLAVE_S, cod),
            "- Una escena `mapa` con una tarjeta de los 22 que destaca a %s, y un `ranking` con `\"ventana\": true, \"destacar\": "
            "\"%s\"` sobre OTRA tarjeta de los 22 (D7): los 2 primeros, «…», %s con sus vecinos y «N.º X de 22». La voz dice el "
            "valor de %s; si dice su puesto, es el calculado (D6). Tarjetas de los 22: %s." % (nom, cod, nom, nom, ", ".join("T%d" % n for n in mapas) or "ninguna"),
            "- Puestos calculados (orden de mayor a menor; V2 los acepta como respaldo): %s." % ("; ".join(pts) or "—"),
            "- Cada escena con el valor de %s dice o muestra también el del país, de la misma fuente y periodo (D4)." % nom,
            "- Duración real ≥ %d s (D8): medio por defecto." % DP.PISO_S,
            "- Cierre: la frase final nombra %s (D9), sin pedir que compartan, etiqueten ni comenten (F4)." % nom,
            "- Captions: la 1.ª línea de TikTok, Instagram y Facebook y el título de Shorts nombran %s (D3); algún caption dice "
            "«Para alguien de %s» (la invitación es implícita: nunca en la voz) y el de TikTok lleva #%s."
            % (nom, nom, re.sub(r"\s+", "", nom))]


def cmd_preparar(a):
    if a.duracion not in DURACIONES:
        return falla("duración «%s»: usa corto, medio (por defecto) o largo" % a.duracion)
    hilo_dir = resolver_hilo(a.hilo)
    if not hilo_dir:
        return falla("no encuentro el hilo «%s» (slug, carpeta de hilos/ o «ultimo»)" % a.hilo)
    hilo = leer(os.path.join(hilo_dir, "hilo.json"))
    datos = leer(os.path.join(hilo_dir, "datos.json"))
    if hilo.get("estado") not in ("listo", "publicado") and not a.permitir_borrador:
        return falla("el hilo está «%s»: /video solo convierte hilos listos o publicados" % hilo.get("estado"))
    try:
        musica = elegir_musica(hilo["paleta"], a.musica)
    except (ValueError, FileNotFoundError) as e:
        return falla(str(e))
    trabajo = os.path.abspath(a.trabajo or os.path.join(RAIZ, "sesiones", hilo["slug"], "video"))
    for sub in ("audio", "clips", "segs", "revision", "salida"):
        os.makedirs(os.path.join(trabajo, sub), exist_ok=True)

    cifras = {c["id"]: c for c in datos["cifras"]}
    tarjetas, lineas = [], []
    dur = DURACIONES[a.duracion]
    for t in hilo["tuits"]:
        html = os.path.join(hilo_dir, "tuit_%d.html" % t["n"])
        if not t.get("imagen") or not os.path.exists(html):
            continue
        kicker, titular, nota = titular_de(html)
        tarjetas.append({"n": t["n"], "plantilla": t.get("plantilla"), "titular": titular, "beat": t.get("beat"), "nota": nota,
                         "anios": anios_de(t, cifras), "datos": datos_tarjeta(open(html, encoding="utf-8").read())})
        anim = "animada" if t.get("plantilla") in PLANTILLAS_ANIMADAS else "aparece entera"
        pl, dat = t.get("plantilla"), tarjetas[-1]["datos"] or {}
        if pl == "mapa":
            anim += " · o como escena `mapa` o `ranking` a pantalla completa"
        elif pl == "barras-h" and len(items_de(dat)) >= RANKING_TOP[0]:
            anim += " · o como escena `ranking` (cuenta regresiva, top %d–%d)" % (RANKING_TOP[0], min(RANKING_TOP[1], len(items_de(dat))))
        elif pl in PLANTILLAS_DE["tiempo"] and len(puntos_de(dat)) >= 2:
            anim += " · o como escena `tiempo` (línea de tiempo a pantalla completa)"
        elif pl in PLANTILLAS_DE["escala"]:
            anim += " · o como escena `escala` (figuras «K de cada N»)"
        lineas.append("\n### T%d · %s · %s (%s)" % (t["n"], t.get("beat", ""), t.get("plantilla"), anim))
        lineas.append("- kicker: %s\n- titular: %s" % (kicker, titular))
        if t.get("texto"):
            lineas.append("- texto del tuit: %s" % t["texto"].replace("\n", " "))
        lineas.append("- alt-text: %s" % t.get("alt_text", ""))
        ids_num = []
        for cid in t.get("cifra_ids") or []:
            c = cifras.get(cid)
            if not c:
                continue
            serie = ", ".join("%s: %s" % (p.get("p"), p.get("v")) for p in (c.get("serie") or [])[-8:])
            partes = ", ".join("%s: %s" % (p.get("nombre", p.get("etiqueta", "")), p.get("valor")) for p in c.get("partes") or [])
            lineas.append("- cifra %s: %s = %s %s (%s)%s%s" % (
                cid, c.get("concepto", ""), c.get("valor"), c.get("unidad", ""), c.get("periodo", ""),
                " · serie (últimos): " + serie if serie else "", " · partes: " + partes if partes else ""))
            for eh in escala_humana(cid, c):
                lineas.append("  - escala humana posible: %s" % eh)
            if isinstance(c.get("valor"), (int, float)) and not isinstance(c.get("valor"), bool):
                ids_num.append((cid, c["valor"]))
        if len(ids_num) == 2 and ids_num[0][1]:
            (c1, v1), (c2, v2) = ids_num
            lineas.append("  - escala humana posible: ×%.1f entre %s y %s (calculo: %s/%s) · %+.0f %% (calculo: (%s/%s-1)*100)"
                          % (v2 / v1, c1, c2, c2, c1, (v2 / v1 - 1) * 100, c2, c1))
    if len(tarjetas) < dur["tarjetas"][0]:
        return falla("el hilo tiene %d tarjetas y «%s» pide al menos %d: usa una duración menor"
                     % (len(tarjetas), a.duracion, dur["tarjetas"][0]))
    recientes = {"familias": [], "visuales": []} if a.sin_rotacion else ganchos_recientes(hilo["slug"])
    cierres = {"tipos": [], "formas": []} if a.sin_rotacion else cierres_recientes(hilo["slug"])
    anim_rec = [] if a.sin_rotacion else animaciones_recientes(hilo["slug"])
    promesas_rec = [] if a.sin_rotacion else promesas_recientes(hilo["slug"])
    n_max = 1 + dur["tarjetas"][1] + dur["golpes"][1]
    caracteres = int((dur["s"] - COLA * n_max - COLA_CIERRE) * CPS)
    sugeridas = sugerir_tarjetas(hilo["tuits"], tarjetas, dur)
    st = {"hilo": rel(hilo_dir), "slug": hilo["slug"], "fecha_hilo": hilo.get("fecha"), "paleta": hilo["paleta"],
          "duracion": a.duracion, "objetivo_s": dur["s"], "musica": musica["id"],
          "ganchos_recientes": recientes, "cierres_recientes": cierres, "animaciones_recientes": anim_rec,
          "promesas_recientes": promesas_rec, "tarjetas": tarjetas, "sugeridas": sugeridas}
    # /departamento: un perfil de departamento (hilo modo perfil, perfil.tipo departamento) enciende el modo solo
    dep = DP.estado_video(hilo, datos, tarjetas)
    if dep:
        st.update(departamento=dep, palabra_clave=DP.claves(dep["codigo"]), piso_s=DP.PISO_S, serie=DP.SERIE)
    previo = os.path.join(trabajo, "video.json")
    # quién dibuja: se fija al crear el TRABAJO; uno empezado con un motor termina con él (sin la clave = el motor propio)
    st["realizacion"] = getattr(a, "realizacion", None) or ((leer(previo).get("realizacion") or "propio") if os.path.exists(previo) else realizacion_de("video"))
    # m218: la fecha del TRABAJO (los gates con corte por fecha, como V19 obligatoria); uno ya empezado conserva la suya
    fecha_previa = leer(previo).get("fecha") if os.path.exists(previo) else datetime.date.today().isoformat()
    if fecha_previa:
        st["fecha"] = fecha_previa
    escribir(os.path.join(trabajo, "video.json"), st)
    for aviso in rebasar_tarjetas(hilo_dir, trabajo):
        print("AVISO tarjetas: " + aviso, file=sys.stderr)

    giros = [x["n"] for x in tarjetas if x["beat"] == "giro"]
    impactos = [x["n"] for x in tarjetas if x["beat"] == "impacto"]
    dig = ["# Digesto para el guion del video · %s" % hilo["slug"], "",
           "- Tema: %s" % hilo.get("tema", ""), "- Tesis: %s" % hilo.get("tesis", ""),
           "- Paleta: %s · modo: %s · hook_tipo: %s" % (hilo["paleta"], hilo.get("modo", "hilo"), hilo.get("hook_tipo", "")),
           "- No afirma: %s" % "; ".join(hilo.get("no_afirma") or []),
           "", "## Presupuesto",
           "- Duración: **%s** = %d s ±%d %% · gancho + %d–%d tarjetas + %d–%d escenas de texto (golpes, ≤ 1 definición, ≤ 1 adivina) + cierre · voz total ≈ %d caracteres "
           "(con las cifras ya en palabras; %.1f car/s)"
           % (a.duracion, dur["s"], TOLERANCIA * 100, *dur["tarjetas"], *dur["golpes"], caracteres, CPS),
           "- Voz por escena: gancho %d–%d · tarjeta %d–%d · golpe %d–%d · cierre %d–%d caracteres."
           % (*CARACTERES["gancho"], *CARACTERES["tarjeta"], *CARACTERES["golpe"], *CARACTERES["cierre"]),
           "- El gancho en 3 segundos: la primera oración de la voz ≤ %.0f s (≈ %d caracteres ya en palabras: el dato con su verbo "
           "y nada más); la promesa ≤ %.0f s si va en la escena 1, y si no cabe va en T1 (`en: 2`, lo normal en medio y largo); "
           "la voz entera del gancho ≤ %.0f s. La primera tarjeta entra antes de 6.5 s." % (GANCHO_ORACION_S, int(GANCHO_ORACION_S * CPS), PROMESA_S, GANCHO_VOZ_S),
           "- Pausas: escribe `[pausa]` (0.6 s) tras un punto o justo antes de un «pero» cuando el silencio ayude (el giro del "
           "gancho, antes de la cifra del pago); ≤ %d por escena y ≤ %d en el video. No cuentan como caracteres." % (PAUSAS_MAX_ESCENA, PAUSAS_MAX_VIDEO),
           "- Ritmo: dentro de cada escena, como mucho %.0f s (≈ %d caracteres) entre el inicio, el fin de la primera "
           "oración, cada cifra y el fin: la cifra, pronto." % (RITMO_MAX_S, RITMO_MAX_S * CPS),
           "- Escenas a pantalla completa (≤ 1 de cada; la misma tarjeta no va dos veces): `mapa` (tarjeta mapa); `ranking` "
           "(tarjeta barras-h o mapa; `top` %d–%d, `orden` desc|asc; los puestos entran del último al primero cuando la voz dice "
           "su valor: la voz dice al menos el del primero); `tiempo` (tarjeta antes-despues o linea: riel con los puntos, el "
           "valor salta al decirlo); `escala` (sin tuit: `de_cada: [K, N]`, `etiqueta` ≤ %d, `calculo`, y la voz dice «K de "
           "cada N»; N figuras y se encienden K)." % (*RANKING_TOP, ESCALA_ETIQUETA),
           ("- Icono (opcional, `icono: \"<id>\"` en gancho, golpe o definición; ≤ 1 por escena y solo si nombra el tema de la "
            "cifra, nunca decorativo): " + " · ".join("%s (%s)" % (k, v) for k, v in (iconos_catalogo() or {}).items()))
           if iconos_catalogo() else "- Iconos: sin biblioteca (make iconos); no uses `icono`.",
           *lineas_animaciones(anim_rec, a.sin_rotacion),
           "- «Guatemala» se dice o se lee en los primeros 6 s (R6): en la voz o la pantalla del gancho, o en la primera oración "
           "de T1. El script no antepone «En Guatemala»; abrir con «En Guatemala, …» vale (con sujeto y verbo después, nunca la cifra: "
           "R14) y es UNA de las aperturas, no la única (R16–R17). La voz no abre con la institución ni con el anuncio del tema (R3).",
           "- Música: %s (%s)" % (musica["id"], musica.get("ambiente", "")),
           "", "## Narración (V17–V18: las reglas de narración de /historia)",
           "- PRIMERO escribe `narracion`: 3 actos de texto corrido que cuentan el hilo como una historia, en una sola voz: acto 1 "
           "= el gancho tal cual, T1 y quién vive la cifra (la gente, el lugar) hasta la promesa; acto 2 = el nudo (el giro); "
           "acto 3 = el impacto, el pago y el cierre. Cada oración sigue de la anterior con un porque, un pero o un entonces "
           "(≥ %d conectores causales o temporales por acto, nunca «y luego»); los saltos de tiempo y de lugar se dicen; cada "
           "institución se presenta la primera vez; las cifras van dentro de oraciones que cuentan algo, nunca «X: cifra, cifra»; "
           "«esos N…» solo si ya se dijo; «según» ≤ %d. Mídela: `python3 scripts/video.py narracion TRABAJO --check`."
           % (CONECTORES_MIN_ACTO.get(a.duracion, CONECTORES_MIN_ACTO_DEF), SEGUN_MAX_DATO),
           "- DESPUÉS repártela en escenas SIN cambiar una palabra (cada escena con su `acto`; cada acto es la suma literal de "
           "sus voces y, en el 3, del cierre). El gate agrupa las escenas seguidas de un acto en secuencias de voz grabadas de "
           "una vez.",
           "", "## Estructura (la comprueba el gate V9)",
           "1. Escena 1 = **gancho**: lo escribe el agente `video-gancho` (4–5 candidatos en ganchos.json) y lo elige el crítico; "
           "el guionista lo copia con `video.py ganchos TRABAJO --usar` y no lo cambia. `familia` (%s), `visual` (%s), "
           "`pantalla` (una cifra o ≤ %d palabras, ≤ %d caracteres) y `linea` (≤ %d palabras, ≤ %d caracteres) cuentan el gancho "
           "**en silencio**; la voz es una oración con `verbo`. Reglas R1–R14 en referencias/ganchos.md."
           % (" | ".join(FAMILIAS), " | ".join(VISUALES), PANTALLA_PALABRAS, PANTALLA_CARACTERES, LINEA_PALABRAS, LINEA_CARACTERES),
           "2. Escena 2 = la **tarjeta T1**, sin enlace. Luego tarjetas y golpes en el orden del arco.",
           "3. `enlace` (pero | por_eso | y) es opcional desde la escena 3: solo elige el efecto de sonido. La causalidad va en "
           "la narración (un «pero» o un «por eso» puede ir en medio de la oración); marca el giro con `enlace: \"pero\"`.",
           "4. Cada tarjeta lleva `golpe` (≤ %d palabras, ≤ %d caracteres): el re-gancho que va arriba, en lenguaje llano, con la "
           "cifra si cabe; nunca el titular de la tarjeta." % (GOLPE_PALABRAS, GOLPE_CARACTERES),
           "5. Las escenas `golpe` (texto a pantalla completa) llevan `pantalla` + `linea` + `verbo`; nunca dos seguidas ni en la escena 2; "
           "sirven para traducir la cifra anterior a escala humana, pagar la promesa o re-ganchar a mitad.",
           "6. `promesa`: {texto (10–80 caracteres, LITERAL en la voz de la escena `en` = 1 o 2), forma (%s), en, pago (escena "
           "del último tercio que cierra exactamente esa brecha)}. Es una oración propia con verbo que abre una pregunta concreta "
           "del tema: no empieza con «Y», «Pero» ni «Así que» suelto y **nunca anuncia el video** («al final», «vas a ver», "
           "«quédate», «más adelante»: P2). La forma no repite la de las últimas piezas (P3, «Promesas recientes»). Y "
           "`bisagra` {texto (%d–%d, LITERAL en la voz de la escena `en`), forma (otra), en (la escena justo antes del giro, o "
           "la del giro si la anterior es la de la promesa), "
           "pago}: el segundo enganche a mitad (P4). Catálogo en referencias/promesas.md."
           % (" | ".join(PROMESA_FORMAS), *BISAGRA_CARACTERES),
           "7. `calculo` (opcional en tarjetas y gancho; obligatorio en un golpe con un número nuevo): ids del digesto (%s), literales de "
           "datos.json, constantes 7/12/24/30/31/52/100/365/1000 y + − × ÷ ( ); su resultado debe aparecer escrito en la escena "
           "(«1 de cada 3», «×5», «52%%»)." % ", ".join(sorted(cifras)[:3] + [(sorted(cifras) or ["<id>"])[0] + ".serie[0]", (sorted(cifras) or ["<id>"])[0] + ".partes[1]"]),   # sin cifras aún: /noticia-express-historia prepara antes de verificar
           "8. Escena `definicion` (opcional, ≤ 1; escena de texto): `termino` (≤ %d palabras, ≤ %d caracteres), `definicion` (≤ %d "
           "caracteres, en lenguaje llano), `enlace` y `texto` que dice el término. Para el término que la cifra necesita y el espectador "
           "no leyó (Fase 3+ de la CIF, anomalía ONI). La voz **anuncia el concepto antes de decir el término** («Para "
           "entenderlo mejor: la Fase 3+ es…», «¿Qué es la Fase 3+?», «Antes de seguir, un concepto: …»); el gate lo exige." % (TERMINO_PALABRAS, TERMINO_CARACTERES, DEFINICION_CARACTERES),
           "9. Escena `adivina` (opcional, ≤ 1, desde la escena 3; escena de texto): `pregunta` (≤ %d caracteres, termina en «?»), "
           "`opciones` (3 cadenas ≤ %d caracteres con cifra: una con respaldo o `calculo`, las otras dos señuelos plausibles del mismo "
           "formato), `correcta` (0–2), `enlace` y `texto`: la pregunta (con las mismas palabras que la `pregunta` en pantalla: se escribe al ritmo de la voz), las tres opciones y, en una oración final, la respuesta (la "
           "última cifra de la voz); el script mete la pausa antes de la respuesta. Abre un bucle a mitad del video." % (PREGUNTA_CARACTERES, OPCION_CARACTERES),
           "10. Escena `mapa` (opcional, ≤ 1; cuenta como tarjeta): `tipo: \"mapa\"` con el `tuit` de la tarjeta de mapa del hilo, `golpe`, "
           "`enlace` y `texto`. El mapa de los 22 departamentos a pantalla completa, sin columna: se encienden uno a uno, el destacado "
           "entra al final con su rótulo y cada valor que diga la voz ilumina su departamento (di 2–3 valores con su nombre). Esa tarjeta "
           "no va además como `tarjeta`. Mejor que la tarjeta cuando el hilo es medio o largo.",
           "11. Escena `explica` (opcional, ≤ 1; 2 en largo; cuenta como escena de texto): una animación que explica el MECANISMO "
           "del fenómeno (por qué o cómo pasa: cómo se forma una cola, por qué la sequía da hambre), no los datos. `mecanismo` (de la "
           "lista de arriba), `brief` SIEMPRE (%d–%d caracteres: qué se ve y cómo se mueve), `animacion` (id de una ya hecha con "
           "ese mismo mecanismo y no bloqueada) o `null` (la escribe el animador a medida), `titulo` "
           "(≤ %d palabras), `pasos` (%d–%d, ≤ %d caracteres, sin cifras salvo con respaldo), `enlace` y `texto` que dice cada paso "
           "(entra cuando la voz lo dice). Cada afirmación causal es de conocimiento general o del hilo y no contradice `no_afirma` "
           "(«uno de los factores», nunca «la causa»)." % (*BRIEF_CARACTERES, TITULO_PALABRAS, *EXPLICA_PASOS, PASO_CARACTERES),
           "12. **Cierre**: las cifras van en las conclusiones (`texto` antes de la frase final y `resumen`, cuyas líneas son "
           "recortes literales de esa voz, en orden: F11); la frase final NO "
           "es un dato sino su **consecuencia**: `tipo` remate, `forma` consecuencia (lo normal) con `consecuencia` {mecanismo "
           "%s, quien (gente: «34 familias», «los conductores de la ruta»), verbo (conjugado, en pasado o presente)} — lo que "
           "la cifra le hace a quien la vive («Este año, 34 familias ya enterraron a un hijo por desnutrición.»), sin repetir la "
           "cifra del gancho, ≤ 1 cifra, sin fatalismo («no hay nada que hacer») ni futuro que la fuente no proyecta, sin "
           "adjetivos que lloren por el espectador; a veces `pendiente` o `quien_decide`; o pregunta (a veces: nunca si el "
           "video anterior cerró con pregunta). `final` (≤ %d palabras) = la última frase de `texto`; nombra el tema del "
           "video, sin cebo y, en un tema sensible, sin preguntar por la vida del espectador. Reglas F1–F8 en "
           "referencias/cierres.md." % ("|".join(MECANISMOS), FINAL_PALABRAS),
           ] + lineas_departamento(dep, hilo, tarjetas) + [
           "", "## Ganchos recientes (R9: no repitas familia ni visual; R16–R17: las opciones abren distinto)"] + lineas_recientes(recientes, a.sin_rotacion) + [
           "", "## Rendimiento real (TikTok, YouTube; /analyze-improve)"] + lineas_rendimiento_real(("familia", "visual", "apertura", "cierre")) + [
           "", "## Cierres recientes (F7)",
           "- %s" % ("(prueba: sin rotación)" if a.sin_rotacion else "Último cierre: %s · formas bloqueadas: %s · mecanismo de "
               "consecuencia bloqueado: %s%s" % (
               ", ".join(cierres["tipos"]) or "—",
               ", ".join(x for x in cierres["formas"] if x not in FORMAS_SIN_ROTAR) or "ninguna",
               ", ".join(cierres.get("mecanismos") or []) or "ninguno",
               " · **este video cierra con un remate**" if "pregunta" in cierres["tipos"] else "")),
           "- Remates: %s (consecuencia: %s) · preguntas: %s" % (", ".join(x for x in CIERRE_FORMAS["remate"] if x != "legado"), "|".join(MECANISMOS),
                                                               ", ".join(CIERRE_FORMAS["pregunta"])),
           "", "## Promesas recientes (P3)"] + lineas_promesas(promesas_rec, a.sin_rotacion) + [
           "", "## Frases ya usadas (no las repitas: C11 del crítico)"] + frases_usadas(hilo["slug"]) + [
           "", "## Sugerencia de tarjetas (no obligatoria)",
           "- Orden sugerido: %s (T1, luego giro e impacto, luego contexto animado). Giro: %s · impacto: %s. Marca el giro como tu "
           "«pero» mayor y un impacto como pago de la promesa."
           % (", ".join("T%d" % n for n in sugeridas), ", ".join("T%d" % n for n in giros) or "—", ", ".join("T%d" % n for n in impactos) or "—"),
           "", "## Tarjetas disponibles (la escena 2 usa T1)"] + lineas
    out = os.path.join(trabajo, "digesto.md")
    open(out, "w", encoding="utf-8").write("\n".join(dig) + "\n")
    print("\n".join(dig))
    print("\n→ %s · trabajo: %s" % (rel(out), rel(trabajo)))
    return 0


# ---------- gate del guion (V1–V5, V9) ----------
def valores_respaldo(hilo_dir):
    """Como G10 de ensamblar.py, desde el entregable: `valor` ya es el final; `valor_original` no respalda.
    Devuelve (valores (número, factor), titulares, cifras verificadas por id)."""
    datos = leer(os.path.join(RAIZ, hilo_dir, "datos.json"))
    hilo = leer(os.path.join(RAIZ, hilo_dir, "hilo.json"))
    valores, por_id, cifras = set(), {}, {}
    for c in datos["cifras"]:
        if c.get("veredicto") not in ("verificada", "ajustada"):
            continue
        nums = [c.get("valor")] + [p.get("v") for p in c.get("serie") or []] + \
               [p.get("valor") for p in c.get("partes") or []]
        f = VM.factor_unidad(c.get("unidad"))
        valores |= {(round(float(x), 6), f) for x in nums if isinstance(x, (int, float)) and not isinstance(x, bool)}
        por_id[c["id"]] = c.get("valor")
        cifras[c["id"]] = c
    titulares = [por_id[i] for t in hilo["tuits"] for i in t.get("cifra_ids") or []
                 if isinstance(por_id.get(i), (int, float))]
    return sorted(valores), titulares, cifras


def con_puestos(valores, st):
    """/departamento (D6): el puesto calculado de cada desglose de los 22 y el total (22) respaldan «N.º 17 de 22» (V2)."""
    dep = st.get("departamento")
    if not dep:
        return valores
    return sorted(set(valores) | {(float(p["puesto"]), 1.0) for p in (dep.get("puestos") or {}).values()} | {(float(DP.N_DEPTOS), 1.0)})


def oracion_de_la_pantalla(texto, pantalla):
    """La oración de la voz que dice la cifra de la pantalla (o la primera si la pantalla no lleva cifra). Se corta
    en . ? ! ; … (no en «:», que en la voz encadena)."""
    oraciones = [o.strip() for o in re.split(r"(?<=[.?!;…])\s+", (texto or "").strip()) if o.strip()]
    if not oraciones:
        return ""
    for n in re.findall(NE.NUM, pantalla or ""):
        for o in oraciones:
            if re.search(r"(?<![\d,.])%s(?!\d)" % re.escape(n), o):
                return o
    return oraciones[0]


def falta_verbo(e):
    """V9: la pantalla de un gancho o golpe puede ser titular («Casi 168 al día»), la voz no: la oración que la
    dice lleva un verbo conjugado, declarado en `verbo` («En Guatemala nacen casi 168 bebés al día…»).
    Devuelve el motivo de la falla o None."""
    verbo = (e.get("verbo") or "").strip()
    oracion = oracion_de_la_pantalla(e.get("texto"), e.get("pantalla"))
    if not verbo:
        return ("falta «verbo»: el verbo conjugado de la oración «%s» (p. ej. «nacen», «llegó», «es»); la pantalla "
                "puede ser titular, la voz es una oración completa" % oracion)
    if not re.fullmatch(r"[^\W\d_]+", verbo) or _plano(verbo) in STOP:
        return "verbo «%s» debe ser una sola palabra: el verbo conjugado de la oración que dice la pantalla" % verbo
    if _plano(verbo) not in _plano(oracion).split():
        return ("la oración «%s» no lleva el verbo «%s»: la voz no es el titular de la pantalla leído en voz alta, es una "
                "oración con verbo conjugado («En Guatemala nacen casi 168 bebés al día…», no «casi 168 bebés al día…»)"
                % (oracion, verbo))
    return None


def _coincide(x, v, tol):
    return VM.coincide(x, [(v, tol)], escalas=(1,))


def resolver_calculo(expr, cifras, valores):
    """Evalúa un `calculo` del guion: ids de cifra (pre-c01, pre-c01.serie[0], pre-c04.partes[1]) → su valor; los literales
    deben estar en el respaldo, en CONSTANTES_CALCULO o ser enteros ≤ 12. Devuelve (valor, None) o (None, motivo)."""
    expr = str(expr or "")
    if not expr.strip():
        return None, "vacío"

    def sust(m):
        cid, campo, idx = m.group(1), m.group(2), m.group(3)
        c = cifras.get(cid)
        if not c:
            raise KeyError("usa la cifra %s que no existe o no está verificada" % cid)
        if campo:
            lista = c.get(campo) or []
            try:
                p = lista[int(idx)]
            except IndexError:
                raise KeyError("%s.%s[%s] no existe" % (cid, campo, idx))
            v = p.get("v") if campo == "serie" else p.get("valor")
        else:
            v = c.get("valor")
        if not isinstance(v, (int, float)) or isinstance(v, bool):
            raise KeyError("%s no tiene valor numérico" % m.group(0))
        return "(%r)" % float(v)
    try:
        sustituida = RE_CIFRA_ID.sub(sust, expr)
    except KeyError as e:
        return None, str(e)
    for m in re.finditer(NE.NUM, RE_CIFRA_ID.sub("", expr)):
        v = float(m.group().replace(",", ""))
        if v in CONSTANTES_CALCULO or (v.is_integer() and v <= 12):
            continue
        tol = 0.5 * 10 ** -VM.decimales(v)
        if any(VM.coincide(x, [(v, tol)], escalas=(f or 1.0,)) for x, f in valores):
            continue
        return None, "usa el literal %s que no está en datos.json" % m.group()
    r = VM.evaluar(sustituida)
    if r is None:
        return None, ("ilegible: ids (nar-c02, nar-c02.partes[1], nar-c02.serie[-1]), literales de datos.json, "
                      "constantes (7, 12, 24, 30, 31, 52, 100, 365, 1000) y + − × ÷ ( )")
    return r, None


def escribe_numero(r, textos):
    """True si el resultado r de un calculo aparece escrito (con su redondeo) en alguno de los textos."""
    for t in textos:
        t = VM.RE_FECHA.sub(" ", t or "")
        for m in RE_DE_CADA.finditer(t):
            a, b = float(m.group(1)), float(m.group(2))
            if a and (_coincide(r, b / a, 0.5 / a) or de_cada_pct(r, a, b)):
                return True
        for m in re.finditer(NE.NUM, t):
            v = float(m.group().replace(",", ""))
            if _coincide(r, v, 0.5 * 10 ** -VM.decimales(v)):
                return True
    return False


def de_cada_pct(r, a, b):
    """«A de cada B» como porcentaje r, con el redondeo que implica B: «7 de cada 10» vale para 65–75 % (70.74 % → 7 de
    cada 10), «71 de cada 100» para 70.5–71.5 %."""
    return _coincide(r, 100 * a / b, 50 / b)


def exentar_de_cada(texto, vals):
    """«A de cada B» deja de contar como números sueltos cuando B/A tiene respaldo en vals (o A lo tiene cuando
    B = 100): la escala humana («1 de cada 4», «77 de cada 100») se respalda por su `calculo`, no por A y B."""
    def de_cada(m):
        a, b = float(m.group(1)), float(m.group(2))
        if a and any(_coincide(x, b / a, 0.5 / a) or de_cada_pct(x, a, b) for x, f in vals):
            return " "
        return m.group(0)

    def por_cada(m):   # m048: «127 por cada 100»: con K respaldado, la base B es la del «por cada» declarado
        k, b = float(m.group(1).replace(",", "")), float(m.group(2).replace(",", ""))
        if any(_coincide(x, k, 0.5) or (k and _coincide(x, k / b, 0.5 / b)) for x, f in vals):
            return " "
        return m.group(0)

    def cota(m):   # m036: «más de N» / «al menos N» con un respaldo en [N, 2N); «menos de N» con uno en (N/2, N]
        n = float(m.group(2).replace(",", ""))
        menos = m.group(1).lower().startswith("menos")
        if n and any((n / 2 < x <= n) if menos else (n <= x < 2 * n) for x, f in vals if isinstance(x, (int, float))):
            return m.group(1) + " "
        return m.group(0)
    texto = RE_POR_CADA.sub(por_cada, texto or "")
    texto = RE_COTA.sub(cota, texto)
    return RE_DE_CADA.sub(de_cada, texto)


# m509: el número de una dirección no es una cifra: «zona 6», «avenida 7», «calle 12», «6a avenida», «12 calle» nombran un
# lugar (el rótulo «muertos en 2007, zona 6» se rechazaba por el 6). «km 52» y «ruta 9» sí pueden ser un dato: no entran.
RE_DIRECCION = re.compile(r"\b(zonas?|avenida|av\.|calle|calzada)\s+\d{1,2}(?:\s*(?:,|y)\s*\d{1,2})*\b(?![.,]\d)|\b\d{1,2}\s?(?:a\.?|ª)?\s+(avenida|calle)\b", re.I)


def sin_direcciones(texto):
    """El texto sin los números de sus direcciones (queda la palabra: «zona», «avenida», «calle»)."""
    return RE_DIRECCION.sub(lambda m: " %s " % (m.group(1) or m.group(2)), texto or "")


def sin_respaldo(texto, valores, extra=()):
    """Números de un texto de pantalla (golpe, pantalla, linea) sin respaldo: como `sueltos` con max_entero=1, y
    «A de cada B» vale si B/A está respaldado (o A lo está cuando B = 100). El número de una dirección no cuenta (m509)."""
    vals = list(valores) + [(round(float(x), 6), 1.0) for x in extra]
    return VM.sueltos(exentar_de_cada(sin_direcciones(texto), vals), vals, max_entero=1)


def es_anio_o_fecha(seg_p, siguiente):
    m = re.search(NE.NUM, seg_p)
    if not m:
        return True
    v = float(m.group().replace(",", ""))
    return (v.is_integer() and 1900 <= v <= 2100) or bool(re.match(r"de %s" % MESES, siguiente.strip().lower()))


def hueco_maximo(segs, voz):
    """Ritmo estimado de una escena: segundos entre eventos consecutivos {inicio, fin de la primera oración, fin de
    cada cifra (sin años ni fechas), fin}. Devuelve (segundos, texto antes, texto después)."""
    marcas = [0]
    m = RE_FIN_ORACION.search(voz)
    if m:
        marcas.append(m.end())
    pos = 0
    for k, s in enumerate(segs):
        pos += len(s["v"])
        if s["num"] and not es_anio_o_fecha(s["p"], "".join(x["v"] for x in segs[k + 1:k + 3])):
            marcas.append(pos)
    marcas.append(len(voz))
    marcas = sorted(set(marcas))
    a, b = max(zip(marcas, marcas[1:]), key=lambda ab: ab[1] - ab[0])
    return (b - a) / CPS, voz[max(0, a - 25):a].strip(), voz[b:b + 25].strip()


# ---------- gancho (catálogo de familias y visuales: referencias/ganchos.md) ----------
def palabras_sujeto(t):
    """Las palabras de `t` que pueden nombrar de qué o de quién se habla (ni cifras, ni vacías, ni unidades de tiempo)."""
    nombres = {_plano(w) for w in re.findall(r"\b[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2}\b", t or "")}   # Ana, Eva: nombres cortos
    return [w for w in re.findall(r"[a-zñ]+", _plano(t))
            if (len(w) >= 4 or w in nombres) and w not in STOP and w not in NO_SUJETO]


def reglas_r14(pant, lin, texto, voz_p):
    """R14 sujeto reconocible: la pantalla nombra a alguien o algo (no es solo una cifra), la voz dice el sujeto antes que
    la primera cifra y ni la pantalla ni la voz abren con una fórmula genérica. → fallas."""
    f = []
    if pant.strip() and not palabras_sujeto(pant):
        f.append("R14 la pantalla «%s» es solo una cifra: nombra el sujeto que se reconoce (la marca, la persona, el lugar, "
                 "el objeto: «Penal para 960», no «960»); la cifra va en la línea o el visual" % pant.strip())
    for campo, v in (("pantalla", pant), ("línea", lin), ("voz", texto)):
        if FORMULAS_GENERICAS.match(v or ""):
            f.append("R14 la %s abre con una fórmula genérica («%s…»): abre con el sujeto y el vacío que abre la pregunta"
                     % (campo, " ".join((v or "").split()[:3])))
    o1 = re.split(r"(?<=[.?!…])\s+", (voz_p or "").strip())[0] if voz_p else ""
    m = re.search(r"\d", o1)
    if m and not palabras_sujeto(RE_PREFIJO_GUATEMALA.sub("", o1[:m.start()])):   # «En Guatemala, 1,911…» sigue siendo abrir con la cifra
        f.append("R14 la voz abre con la cifra («%s»): di primero de quién o de qué se habla y después el número"
                 % " ".join(o1.split()[:5]))
    return f


def numeros_sin_anios(s):
    """Números de un texto sin los años (1900–2100 enteros)."""
    out = []
    for m in re.finditer(NE.NUM, VM.RE_FECHA.sub(" ", s or "")):
        v = float(m.group().replace(",", ""))
        if not (v.is_integer() and 1900 <= v <= 2100):
            out.append(v)
    return out


def valor_visual(x, cifras, valores):
    """Un número del visual: literal con respaldo en datos.json o expresión `calculo` (ids de cifra) → (valor, motivo)."""
    if isinstance(x, bool) or x is None or x == "":
        return None, "falta"
    if isinstance(x, (int, float)):
        sin = sin_respaldo(clave(float(x)), valores)
        return (None, "no tiene respaldo en datos.json (usa el id de la cifra: «pen-c02.partes[1]»)") if sin else (float(x), None)
    r, motivo = resolver_calculo(str(x), cifras, valores)
    return (None, motivo) if motivo else (r, None)


def visual_del_gancho(e, cifras, valores):
    """Datos del visual del gancho (VISUALES) resueltos, con respaldo (V2) → (resuelto, fallas). El resuelto lleva
    `numeros`: los valores que la voz o la pantalla deben decir (R4) y que V2 acepta como respaldados."""
    vis = e.get("visual") or "cifra"
    d = e.get("visual_datos") or {}
    out, f, nums = {"tipo": vis}, [], []

    def num(campo, x):
        v, motivo = valor_visual(x, cifras, valores)
        if motivo:
            f.append("visual %s: %s «%s» %s" % (vis, campo, x, motivo))
            return None
        nums.append(v)
        return v

    def etiqueta(campo, x, maximo):
        x = (x or "").strip()
        if not x or len(x) > maximo:
            f.append("visual %s: «%s» de 1–%d caracteres" % (vis, campo, maximo))
        return x
    if vis not in VISUALES:
        return out, ["visual «%s» no es %s" % (vis, "|".join(VISUALES))]
    if vis == "llenado":
        cap, tot = num("capacidad", d.get("capacidad")), num("total", d.get("total"))
        out.update(capacidad=cap, total=tot, unidad=etiqueta("unidad", d.get("unidad"), VISUAL_ETIQUETA))
        if cap is not None and tot is not None and not 0 < cap < tot:
            f.append("visual llenado: 0 < capacidad < total (llegaron %s y %s): el contenedor se desborda" % (clave(cap), clave(tot)))
    elif vis == "pareja":
        for k in ("a", "b"):
            p = d.get(k) or {}
            v = num(k + ".valor", p.get("valor"))
            out[k] = {"valor": v, "etiqueta": etiqueta(k + ".etiqueta", p.get("etiqueta"), VISUAL_ETIQUETA)}
            if v is not None and v <= 0:
                f.append("visual pareja: %s.valor debe ser mayor que 0" % k)
    elif vis == "figuras":
        dc = d.get("de_cada")
        if not (isinstance(dc, list) and len(dc) == 2 and all(isinstance(x, int) and not isinstance(x, bool) for x in dc)
                and ESCALA_N[0] <= dc[1] <= ESCALA_N[1] and 1 <= dc[0] < dc[1]):
            f.append("visual figuras: de_cada [K, N] enteros con 1 ≤ K < N y N entre %d y %d" % ESCALA_N)
            dc = None
        out.update(etiqueta=etiqueta("etiqueta", d.get("etiqueta"), ESCALA_ETIQUETA))
        if dc:
            out.update(k=dc[0], n=dc[1])
            r, motivo = resolver_calculo(d.get("calculo"), cifras, valores) if d.get("calculo") else (None, "falta: «K de cada N» se respalda con un calculo")
            if motivo:
                f.append("visual figuras: calculo «%s» %s" % (d.get("calculo") or "", motivo))
            elif not escribe_numero(r, ["%d de cada %d" % tuple(dc)]):
                f.append("visual figuras: calculo %s da %.4g y no respalda «%d de cada %d»" % (d["calculo"], r, *dc))
            else:
                nums.append(r)
    elif vis == "foto":   # sin números propios: los dicen la pantalla, la línea y la voz
        fo = fotos_trabajo().get(d.get("foto"))
        if not fo:
            f.append("visual foto: «foto» «%s» no está en <TRABAJO>/fotos (bájala con historia.py foto, con su crédito; "
                     "video.py fotos lista las que hay)" % d.get("foto"))
        et = (d.get("etiqueta") or "").strip()
        if len(et) > LUGAR_ETIQUETA:
            f.append("visual foto: «etiqueta» de ≤ %d caracteres (lugar · año)" % LUGAR_ETIQUETA)
        out.update(foto=fo and fo.get("archivo"), credito=fo and fo.get("credito"), etiqueta=et, encaje=fo and fo.get("encaje"))
    elif vis == "lugar":
        dep, nombres = (d.get("depto") or "").strip(), nombres_depto()
        cod = dep if dep in nombres else next((k for k, v in nombres.items() if _plano(v) == _plano(dep)), None)
        if not cod:
            f.append("visual lugar: «depto» «%s» no es uno de los 22 departamentos (nombre o código GTxx)" % dep)
        out.update(depto=cod, nombre=nombres.get(cod), etiqueta=etiqueta("etiqueta", d.get("etiqueta"), LUGAR_ETIQUETA))
    out["numeros"] = nums
    return out, f


def periodos_de(nums, cifras):
    """Años de los periodos de las cifras cuyos valores (valor, serie o partes) aparecen en `nums`."""
    anios = []
    for c in cifras.values():
        vals = [c.get("valor")] + [p.get("v") for p in c.get("serie") or []] + [p.get("valor") for p in c.get("partes") or []]
        vals = [float(x) for x in vals if isinstance(x, (int, float)) and not isinstance(x, bool)]
        if any(_coincide(x, v, 0.5 * 10 ** -VM.decimales(v)) for v in nums for x in vals):
            anios += [int(y) for y in RE_ANIO.findall(str(c.get("periodo", "")))]
    return anios


def reglas_gancho(e, voz_p, ctx):
    """R2–R10 del gancho (referencias/ganchos.md) sobre una escena gancho → (fallas, avisos). `voz_p` es la voz con
    las cifras en dígitos (lo que se subtitula); ctx = {cifras, valores, recientes {familias, visuales}, anio,
    e2 (voz de la escena 2 o None si aún no hay guion), visual (lo que devolvió visual_del_gancho)}."""
    f, av = [], []
    fam, vis = e.get("familia"), e.get("visual") or "cifra"
    pant, lin, texto = e.get("pantalla") or "", e.get("linea") or "", sin_pausas(e.get("texto") or "").strip()
    V_ = ctx.get("visual") or {}
    if fam not in FAMILIAS:
        f.append("familia «%s» no es %s%s" % (fam, "|".join(FAMILIAS),
                 " (`formula` es del formato viejo: usa `familia`, referencias/ganchos.md)" if e.get("formula") and not fam else ""))
        return f, av
    if vis not in VISUALES_DE[fam]:
        f.append("el visual «%s» no va con la familia %s (admite %s)" % (vis, fam, ", ".join(VISUALES_DE[fam])))
    if e.get("icono") and vis != "cifra":
        f.append("el icono va solo con el visual cifra (con %s, el visual ya nombra el tema)" % vis)
    silencio = " ".join((pant, lin))
    # R2 referente: la cifra nunca va sola
    if fam != "pregunta" and vis in ("cifra", "lugar") and len(set(numeros_sin_anios(silencio))) < 2 and not (
            RE_DE_CADA.search(silencio) or re.search(r"×\s?\d|\d\s*veces\b|\bde\s+\d[\d,]*\b|\bpor\s+(?:cada\s+)?\w+", silencio, re.I)):
        f.append("R2 la cifra va sola en pantalla («%s»): dale un referente que se lea en silencio (dos cifras, «K de cada N», "
                 "«×N», «de 209», «por lugar») o un visual llenado, pareja o figuras" % silencio.strip())
    # R3 tensión primero
    if APERTURAS_PROHIBIDAS.match(texto):
        f.append("R3 la voz abre con contexto («%s…»): abre con la tensión (el contraste, la paradoja, el lugar, la escala), "
                 "no con la institución ni con el anuncio del tema" % " ".join(texto.split()[:4]))
    # R4 triple alineación: los números del visual se dicen o se leen
    dichos = [pant, lin, voz_p]
    if vis in ("llenado", "pareja"):
        for v in [x for x in V_.get("numeros", []) if x is not None]:
            if not escribe_numero(v, dichos):
                f.append("R4 el visual %s muestra %s y ni la voz ni la pantalla lo dicen: imagen, pantalla y voz cuentan lo mismo"
                         % (vis, clave(v)))
    elif vis == "figuras" and V_.get("k"):
        if (V_["k"], V_["n"]) not in [(int(a), int(b)) for a, b in RE_DE_CADA.findall(" ".join(dichos))]:
            f.append("R4 el visual figuras muestra «%d de cada %d» y ni la voz ni la pantalla lo dicen" % (V_["k"], V_["n"]))
    elif vis == "lugar" and V_.get("nombre"):
        claves_lugar = [_plano(V_["nombre"])] + [w for w in _plano(V_.get("etiqueta")).split() if len(w) >= 4 and w not in STOP]
        if not any(c and c in _plano(" ".join(dichos)) for c in claves_lugar):
            f.append("R4 el visual lugar señala %s y ni la voz ni la pantalla nombran el lugar" % V_["nombre"])
    # R6 Guatemala en ≤ 6 s
    if not RE_GUATEMALA.search(" ".join((texto, pant, lin))):
        e2 = ctx.get("e2")
        if e2 is None:
            av.append("R6 el gancho no dice «Guatemala»: dilo en la primera oración de T1 o el gate del guion fallará")
        elif not RE_GUATEMALA.search(re.split(r"(?<=[.?!…])\s+", sin_pausas(e2).strip())[0]):
            f.append("R6 «Guatemala» no se dice ni se lee en los primeros 6 s: va en la voz o la pantalla del gancho, o en la "
                     "primera oración de T1 (ya no se antepone «En Guatemala»)")
    # R7 honestidad temporal
    etiquetas_v = " ".join(str(x) for x in (V_.get("etiqueta"), V_.get("unidad"), (V_.get("a") or {}).get("etiqueta"),
                                              (V_.get("b") or {}).get("etiqueta")) if x)
    m = RE_AHORA.search(" ".join((texto, pant, lin, etiquetas_v)))
    if m:
        anios = periodos_de(numeros_sin_anios(" ".join(dichos)) + list(V_.get("numeros") or []), ctx["cifras"])
        if not anios or max(anios) < ctx["anio"]:
            f.append("R7 «%s» con un dato de %s: di el periodo («en 2025 tenía…»), no «%s»"
                     % (m.group(), max(anios) if anios else "fecha desconocida", m.group()))
    # R8 la pregunta se contesta en el gancho
    if fam == "pregunta":
        if not (pant.rstrip().endswith("?") or lin.rstrip().endswith("?")):
            f.append("R8 familia pregunta: pantalla o línea terminan en «?»")
        q = voz_p.rfind("?")
        if q < 0 or not numeros_sin_anios(voz_p[q + 1:]):
            f.append("R8 la pregunta se contesta con una cifra en el mismo gancho (después del «?»): una pregunta sin respuesta "
                     "pronta es un titular de pregunta y rinde peor")
    # R9 rotación
    rec = ctx.get("recientes") or {}
    if fam in (rec.get("familias") or []):
        f.append("R9 la familia «%s» ya abrió una de las últimas %d piezas (%s): usa otra" % (fam, ROTACION_FAMILIAS, ", ".join(rec["familias"])))
    if vis in (rec.get("visuales") or []):
        f.append("R9 el visual «%s» abrió la pieza anterior: usa otro" % vis)
    # R10 al menos un número con respaldo en los primeros segundos
    if not (numeros_sin_anios(" ".join(dichos)) or V_.get("numeros")):
        f.append("R10 el gancho no trae ningún número (pantalla, línea, visual o voz): la cuenta es de datos")
    # R14 sujeto reconocible (medido: referencias/ganchos.md §1 «Lo que mide esta cuenta»)
    f += reglas_r14(pant, lin, texto, voz_p)
    return f, av


# ---------- la apertura del gancho: cómo abre la voz (referencias/ganchos.md §2b; R16–R18, usuario 2026-12-15) ----------
# La `familia` es el mecanismo; la APERTURA, la forma de la primera frase («En Guatemala, …», «¿Por qué…?», el sujeto
# primero, «Así…», «Si…», la segunda persona, el lugar). La deriva scripts/aperturas.py del texto: nadie la declara.
APERTURAS_MIN = 4                              # R16: entre los 5 candidatos, ≥ 4 aperturas distintas
APERTURAS_PIDE = ("en_guatemala", "pregunta")  # R16: siempre una «En Guatemala, …» y una pregunta abierta; cada flujo lo ajusta
#                                                (/explica no pide «En Guatemala»: su ancla es la moneda y nunca va junto a un
#                                                número de ejemplo; /congreso y express-historia, de una sola parada, no piden la pregunta)
FAMILIA_PREGUNTA_CERRADA = "pregunta"          # la familia que se contesta en el mismo gancho (R8): no es la pregunta abierta
SIN_PREGUNTA_MIN = 15                          # `sin_pregunta` es una razón, no un interruptor
RESPUESTA_CARACTERES = (20, 160)               # R18: la respuesta entera, como la pagará el video
RESPUESTA_NO_SOSTIENE = ("en_disputa", "una_fuente", "no_confirmada", "no_confirmado", "alegato", "estimacion", "opinion",
                         "descartado", "descartada")
RESPUESTA_PISTA_EN = 2                         # R18: la primera pista, en la escena que sigue al gancho


def raices_contenido(texto):
    """Raíces (5 letras) de las palabras con contenido de `texto`, sin cifras ni vacías."""
    return {w[:5] for w in re.findall(r"[a-zñ]+", _plano(texto)) if len(w) >= 5 and w not in STOP}


def respaldo_respuesta(trabajo, st, cifras):
    """R18: lo que puede contestar una pregunta abierta → {id: estado}. En /video, las cifras verificadas del hilo
    entregado. Cada flujo la reemplaza con lo suyo (hechos, afirmaciones); None = el flujo no tiene tabla y solo se mide
    la forma de `respuesta`."""
    return {i: c.get("veredicto") or "verificada" for i, c in (cifras or {}).items()}


def reglas_pregunta_abierta(c, respaldo=None):
    """R18 de UN candidato que abre con una pregunta abierta (no de la familia `pregunta`, que se contesta en el mismo
    gancho: R8). `respaldo` = {id: estado} de lo verificado (None: solo la forma). → fallas."""
    f = []
    texto = sin_pausas(c.get("texto") or "").strip()
    pant, lin = (c.get("pantalla") or "").rstrip(), (c.get("linea") or "").rstrip()
    if not AP.pregunta_abierta(texto):
        f.append("R18 la pregunta empieza con un interrogativo («¿Por qué…?», «¿Quién…?», «¿Cuánto…?», «¿De dónde…?»): «%s…» es de "
                 "sí o no, o una fórmula" % " ".join(texto.split()[:4]))
    if not (pant.endswith("?") or lin.endswith("?")):
        f.append("R18 la pregunta se lee en silencio: la pantalla o la línea terminan en «?»")
    r = c.get("respuesta")
    if not isinstance(r, dict) or not str(r.get("dato") or "").strip() or not str(r.get("texto") or "").strip():
        f.append("R18 falta `respuesta` {dato: <id verificado>, texto}: una pregunta abierta solo se ofrece si su respuesta ya está "
                 "verificada (lo que no se pudo verificar no se pregunta)")
        return f
    rt = str(r["texto"]).strip()
    if not RESPUESTA_CARACTERES[0] <= len(rt) <= RESPUESTA_CARACTERES[1]:
        f.append("R18 respuesta.texto de %d–%d caracteres: la respuesta entera, como la pagará el video (tiene %d)"
                 % (RESPUESTA_CARACTERES + (len(rt),)))
    if respaldo is not None:
        estado_dato = respaldo.get(str(r["dato"]))
        if estado_dato is None:
            f.append("R18 respuesta.dato «%s» no está entre lo verificado del digesto" % r["dato"])
        elif estado_dato in RESPUESTA_NO_SOSTIENE:
            f.append("R18 respuesta.dato «%s» está %s: una respuesta así no sostiene un gancho (elige otra pregunta o `sin_pregunta`)"
                     % (r["dato"], estado_dato))
    dichos = " ".join((texto, pant, lin))
    adelantados = [t for t in dict.fromkeys(re.findall(r"\d[\d.,]*\d|\d", rt)) if re.search(r"(?<![\d.,])%s(?![\d])" % re.escape(t), dichos)]
    if adelantados:
        f.append("R18 el gancho adelanta la respuesta (escribe «%s», que está en respuesta.texto): la pregunta abre, el video paga; "
                 "`respuesta.texto` dice lo que el gancho calla" % "», «".join(adelantados))
    return f


def reglas_apertura(cands, recientes=(), respaldo=None, sin_pregunta=None, pide=None):
    """R16–R18 sobre los candidatos de ganchos.json, cada uno {id, familia, texto, pantalla, linea, respuesta?} (en /video-3d,
    `pantalla` es el titular). `recientes` = las aperturas de las últimas piezas del feed; `pide`, lo que el flujo exige
    (por defecto APERTURAS_PIDE). → (fallas, avisos, {id: {apertura, repite, abierta}}).

      R16 (falla)  ≥ APERTURAS_MIN aperturas distintas entre los candidatos propios (sin «gu»), una «En Guatemala, …» y una
                   pregunta abierta, salvo `sin_pregunta` con su razón
      R17 (aviso)  el candidato cuya apertura repetiría en el feed; nunca tumba el gate: el usuario elige
      R18 (falla)  la pregunta abierta: interrogativo, se lee en silencio, respuesta verificada que el gancho no adelanta"""
    pide = APERTURAS_PIDE if pide is None else pide
    f, av, info, propios = [], [], {}, []
    for k, c in enumerate(cands or [], 1):
        cid = c.get("id") or "g%d" % k
        ap = AP.apertura_de(sin_pausas(c.get("texto") or ""))
        abierta = ap in AP.PREGUNTAS and c.get("familia") != FAMILIA_PREGUNTA_CERRADA
        rep = AP.repite(ap, recientes)
        info[cid] = {"apertura": ap, "repite": rep, "abierta": abierta}
        if rep:
            av.append("%s: R17 abre con %s y %s en el feed (aviso: el usuario elige)" % (cid, AP.ROTULO.get(ap, ap), rep))
        if abierta:
            f += ["%s: %s" % (cid, x) for x in reglas_pregunta_abierta(c, respaldo)]
        if cid != GANCHO_USUARIO:
            propios.append((cid, ap, abierta))
    aps = [ap for _, ap, _ in propios if ap]
    minimo = min(APERTURAS_MIN, len(propios))
    if propios and len(set(aps)) < minimo:
        f.append("R16 los %d candidatos abren con %d aperturas distintas (%s); van ≥ %d: el usuario elige entre formas de verdad "
                 "distintas (catálogo: %s)" % (len(propios), len(set(aps)), ", ".join("%s %s" % (c, a) for c, a, _ in propios),
                                              minimo, ", ".join(AP.APERTURAS)))
    if propios and "en_guatemala" in pide and "en_guatemala" not in aps:
        f.append("R16 ningún candidato abre con «En Guatemala, …» (sujeto y verbo después): siempre va una entre las opciones")
    if propios and "pregunta" in pide and not any(ab for _, _, ab in propios):
        razon = str(sin_pregunta or "").strip()
        if not razon:
            f.append("R16 ningún candidato abre con una pregunta abierta («¿Por qué…?», «¿Quién…?», «¿De dónde…?») con su "
                     "`respuesta` verificada; si el digesto no trae un porqué verificado, `sin_pregunta: \"<razón>\"` en ganchos.json")
        elif len(razon) < SIN_PREGUNTA_MIN:
            f.append("R16 `sin_pregunta` es la razón por la que no hay pregunta (≥ %d caracteres), no un interruptor" % SIN_PREGUNTA_MIN)
    return f, av, info


def reglas_respuesta(resp, voces, promesa_forma=None):
    """R18 en el guion de un gancho que abre con una pregunta abierta: `gancho.respuesta {dato, texto, pista_en, pago_en}`.
    La primera pista va en la escena 2 y la respuesta entera se paga en el último tercio, en una escena cuya voz la dice;
    con una pregunta ya abierta, la promesa lleva otra forma. `voces` = la voz de cada escena, en orden. → fallas."""
    if not isinstance(resp, dict) or not str(resp.get("texto") or "").strip():
        return ["R18 el gancho abre con una pregunta y el guion no trae `gancho.respuesta` {dato, texto, pista_en, pago_en} "
                "(`ganchos --usar` copia dato y texto; el guionista pone dónde va la pista y dónde se paga)"]
    f = []
    n = len(voces)
    lo = math.ceil(2 * n / 3)
    if resp.get("pista_en") != RESPUESTA_PISTA_EN:
        f.append("R18 gancho.respuesta.pista_en = %s: la primera pista va en la escena %d (quien se quedó por la pregunta "
                 "recibe algo enseguida; la respuesta entera llega después)" % (resp.get("pista_en"), RESPUESTA_PISTA_EN))
    pago = resp.get("pago_en")
    if not isinstance(pago, int) or isinstance(pago, bool) or not lo <= pago <= n:
        f.append("R18 gancho.respuesta.pago_en = %s debe estar en el último tercio (escenas %d–%d)" % (pago, lo, n))
    else:
        quiere, dice = raices_contenido(resp["texto"]), raices_contenido(sin_pausas(voces[pago - 1] or ""))
        if quiere and len(quiere & dice) < min(len(quiere), max(2, math.ceil(0.6 * len(quiere)))):
            f.append("R18 la escena %d no dice la respuesta («%s»): el pago contesta la pregunta del gancho con esas palabras"
                     % (pago, resp["texto"]))
    if promesa_forma == "pregunta":
        f.append("R18 el gancho ya abre una pregunta: la promesa lleva otra forma (no «pregunta»): una sola pregunta abierta a la vez")
    return f


def lineas_aperturas(rec, pide=None, sin_rotacion=False):
    """Las líneas de «Aperturas» para los digestos de gancho: el catálogo, lo que el flujo pide y lo que ya sonó (R16–R17)."""
    pide = APERTURAS_PIDE if pide is None else pide
    aps = [] if sin_rotacion else list((rec or {}).get("aperturas") or [])
    marca = [a for a in AP.APERTURAS if AP.repite(a, aps)]
    return ["- **Aperturas** (R16–R18; cómo ABRE la voz, aparte de la familia; el script la deriva del texto): %s"
            % " · ".join("`%s` %s" % (a, AP.ROTULO[a]) for a in AP.APERTURAS),
            "- Entre los candidatos: ≥ %d aperturas distintas%s%s (R16)" % (
                APERTURAS_MIN, ", siempre una «En Guatemala, …» (con sujeto y verbo después; nunca la cifra)" if "en_guatemala" in pide else "",
                ", y siempre una pregunta abierta («¿Por qué…?», «¿Quién…?»…) con `respuesta {dato, texto}` verificada que el gancho no "
                "adelanta; si el digesto no trae un porqué verificado, `sin_pregunta: \"<razón>\"` en ganchos.json" if "pregunta" in pide
                else "; una pregunta abierta es opcional y, si va, lleva `respuesta {dato, texto}` verificada (R18)"),
            "- Últimas aperturas del feed (de la más vieja a la más nueva): %s%s" % (
                ", ".join(aps) or "ninguna" + (" (prueba: sin rotación)" if sin_rotacion else ""),
                " · repetirían: %s (R17, solo aviso: el usuario elige; que no sean la mayoría de tus opciones)" % ", ".join(marca) if marca else "")]


FORMATOS_DOS_DEFINICIONES = ("historia-caso", "historia-serie", "explica-serie")


def validar_estructura(g, st, dur, tarjetas):
    """V1 (tipos y rangos) y V9 (estructura de retención) sobre guion.json v2."""
    f = []
    escenas = g.get("escenas") or []
    if isinstance(g.get("gancho"), str):
        f.append("V1 «gancho» ya no existe: la escena 1 es {\"tipo\": \"gancho\", \"formula\", \"pantalla\", \"linea\", \"texto\"} "
                 "(referencias/roles/video-guionista.md)")
    tipos = [e.get("tipo") for e in escenas]
    for i, t in enumerate(tipos, 1):
        if t not in TIPOS:
            f.append("V1 escena %d: tipo «%s» desconocido (%s)" % (i, t, "|".join(TIPOS)))
    n_t, n_g = sum(1 for t in tipos if t in CON_TUIT), sum(1 for t in tipos if t in ESCENAS_TEXTO or t == "explica")
    if not dur["tarjetas"][0] <= n_t <= dur["tarjetas"][1]:
        f.append("V1 %d tarjetas; «%s» pide %d–%d" % (n_t, st["duracion"], *dur["tarjetas"]))
    if not dur["golpes"][0] <= n_g <= dur["golpes"][1]:
        f.append("V1 %d escenas de texto (golpes, definición, adivina, explica); «%s» pide %d–%d" % (n_g, st["duracion"], *dur["golpes"]))
    max_exp = 2 if st["duracion"] == "largo" else 1
    # m119: una serie explica varios conceptos (una definición por concepto nuevo): hasta 2 definiciones por parte
    max_def = 2 if st["duracion"] == "largo" or st.get("formato") in FORMATOS_DOS_DEFINICIONES else 1
    if tipos.count("definicion") > max_def:
        f.append("V1 %d definiciones; máximo %d" % (tipos.count("definicion"), max_def))
    if tipos.count("adivina") > 1:
        f.append("V1 %d adivinas; máximo 1" % tipos.count("adivina"))
    # una explica que continúa la anterior (`continua`) es la misma pantalla: no cuenta aparte ni como «seguida»
    sigue = [i >= 1 and continua_explica(escenas[i], escenas[i - 1]) for i in range(len(escenas))]
    n_exp = sum(1 for i, t in enumerate(tipos) if t == "explica" and not sigue[i] and not escenas[i].get("resumen_serie"))
    if n_exp > max_exp:
        f.append("V1 %d escenas explica; máximo %d" % (n_exp, max_exp))
    if any(tipos[i] == tipos[i + 1] == "explica" and not sigue[i + 1] for i in range(len(tipos) - 1)):
        f.append("V1 dos escenas explica seguidas")
    cat_anim = animaciones_catalogo()
    for t in PANTALLA_COMPLETA:
        if tipos.count(t) > 1:
            f.append("V1 %d escenas %s; máximo 1" % (tipos.count(t), t))
    cat_iconos = iconos_catalogo()
    for i, e in enumerate(escenas, 1):   # icono: solo en escenas de texto cinético y solo de la biblioteca fija
        ic = e.get("icono")
        if not ic:
            continue
        if e.get("tipo") not in ICONO_TIPOS:
            f.append("V1 escena %d: `icono` solo va en gancho, golpe o definición (es %s)" % (i, e.get("tipo")))
        elif cat_iconos is None:
            f.append("V1 escena %d: icono «%s» sin biblioteca (make iconos)" % (i, ic))
        elif ic not in cat_iconos:
            f.append("V1 escena %d: icono «%s» no está en design/iconos/catalogo.json" % (i, ic))
    vistos = set()
    for i, e in enumerate(escenas, 1):
        tipo = e.get("tipo")
        if not (e.get("texto") or "").strip():
            f.append("V1 escena %d sin texto" % i)
        if tipo == "escala":   # «K de cada N» con N figuras; tuit opcional (waffle o pictograma)
            dc = e.get("de_cada")
            if not (isinstance(dc, list) and len(dc) == 2 and all(isinstance(x, int) and not isinstance(x, bool) for x in dc)):
                f.append("V1 escena %d: escala necesita de_cada: [K, N] (enteros)" % i)
            elif not (ESCALA_N[0] <= dc[1] <= ESCALA_N[1] and 1 <= dc[0] < dc[1]):
                f.append("V1 escena %d: de_cada [%s, %s] fuera de rango (1 ≤ K < N, N entre %d y %d)" % (i, dc[0], dc[1], *ESCALA_N))
            if len(e.get("etiqueta") or "") > ESCALA_ETIQUETA:
                f.append("V1 escena %d: etiqueta de más de %d caracteres" % (i, ESCALA_ETIQUETA))
            if not e.get("calculo"):
                f.append("V2 escena %d: la escala necesita `calculo` que respalde «K de cada N»" % i)
            if e.get("tuit") is not None and (e["tuit"] not in tarjetas or tarjetas[e["tuit"]].get("plantilla") not in PLANTILLAS_DE["escala"]):
                f.append("V1 escena %d: el tuit de una escala es una tarjeta %s" % (i, " o ".join(PLANTILLAS_DE["escala"])))
        if tipo not in CON_TUIT:
            continue
        n = e.get("tuit")
        if n not in tarjetas:
            f.append("V1 escena %d: T%s no tiene tarjeta en el hilo" % (i, n))
        elif tipo in PLANTILLAS_DE and tarjetas[n].get("plantilla") not in PLANTILLAS_DE[tipo]:
            f.append("V1 escena %d: la escena %s necesita una tarjeta %s (T%s es %s)" % (i, tipo, " o ".join(PLANTILLAS_DE[tipo]), n, tarjetas[n].get("plantilla")))
        elif tipo in ("ranking", "tiempo") and tarjetas[n].get("datos") is None:
            f.append("V1 escena %d: la escena %s necesita los DATA de T%s (video.json sin «datos»: corre preparar de nuevo)" % (i, tipo, n))
        elif tipo == "ranking" and e.get("ventana"):   # /departamento: la ventana del ranking completo alrededor del destacado
            dest = e.get("destacar") or (st.get("departamento") or {}).get("codigo")
            if not dest:
                f.append("V1 escena %d: un ranking con ventana necesita «destacar» (el código GTxx del departamento)" % i)
            elif ranking_ventana(tarjetas[n]["datos"], e.get("orden"), dest) is None:
                f.append("V1 escena %d: T%s no tiene a «%s» entre sus valores (ranking con ventana)" % (i, n, dest))
            if e.get("orden") not in (None, "desc", "asc"):
                f.append("V1 escena %d: orden «%s» (desc|asc)" % (i, e.get("orden")))
        elif tipo == "ranking":
            top = e.get("top", RANKING_TOP_DEFECTO)
            its = items_de(tarjetas[n]["datos"], e.get("orden"))
            if not (isinstance(top, int) and RANKING_TOP[0] <= top <= RANKING_TOP[1]):
                f.append("V1 escena %d: top %r fuera de %d–%d" % (i, top, *RANKING_TOP))
            elif len(its) < top:
                f.append("V1 escena %d: T%s tiene %d items y el ranking pide top %d" % (i, n, len(its), top))
            if e.get("orden") not in (None, "desc", "asc"):
                f.append("V1 escena %d: orden «%s» (desc|asc)" % (i, e.get("orden")))
        elif tipo == "tiempo" and len(puntos_de(tarjetas[n]["datos"])) < 2:
            f.append("V1 escena %d: T%s no da dos puntos para la línea de tiempo (antes/despues o series con etiquetasX)" % (i, n))
        if n in vistos:
            f.append("V1 escena %d: T%s repetida" % (i, n))
        vistos.add(n)
    if not (g.get("contexto_superior") or "").strip() or len(g.get("contexto_superior", "")) > 40:
        f.append("V1 «contexto_superior» vacío o de más de 40 caracteres")
    # secuencias de voz (forma): listas de 2–SECUENCIA_MAX escenas consecutivas, disjuntas, sin la escena 1
    secs = g.get("secuencias")
    if secs is not None:
        vistas = set()
        if not isinstance(secs, list):
            f.append("V9 «secuencias»: lista de grupos de escenas ([[2,3],[4,5,6]…])")
            secs = []
        for k, grupo in enumerate(secs, 1):
            if not isinstance(grupo, list) or not all(isinstance(n, int) and not isinstance(n, bool) for n in grupo):
                f.append("V9 secuencia %d: lista de números de escena" % k)
                continue
            if not 2 <= len(grupo) <= SECUENCIA_MAX:
                f.append("V9 secuencia %d: %d escenas; van 2–%d" % (k, len(grupo), SECUENCIA_MAX))
            if grupo != list(range(grupo[0], grupo[0] + len(grupo))) if grupo else False:
                f.append("V9 secuencia %d: escenas consecutivas (%s)" % (k, grupo))
            if any(n < 2 or n > len(escenas) for n in grupo):
                f.append("V9 secuencia %d: escenas entre 2 y %d (el gancho y el cierre van solos)" % (k, len(escenas)))
            if vistas & set(grupo):
                f.append("V9 secuencia %d: escenas repetidas en otra secuencia" % k)
            vistas |= set(grupo)
    if g.get("voz_continua") and not secs:
        f.append("V9 voz_continua exige «secuencias»")
    cierre = g.get("cierre") or {}
    for k in ("texto", "tipo", "forma", "final"):
        if not (cierre.get(k) or "").strip():
            f.append("V1 cierre sin «%s» (tipo remate|pregunta, forma del catálogo y final = la última frase de la voz)" % k)
    res = cierre.get("resumen") or []
    if not RESUMEN_LINEAS[0] <= len(res) <= RESUMEN_LINEAS[1] or any(not str(x).strip() or len(str(x)) > RESUMEN_CARACTERES for x in res):
        f.append("V1 cierre.resumen: %d–%d líneas de ≤ %d caracteres (las conclusiones, recortes de la voz: F11)" % (*RESUMEN_LINEAS, RESUMEN_CARACTERES))
    if not escenas:
        return f

    # V9: gancho
    g1 = escenas[0]
    if g1.get("tipo") != "gancho":
        f.append("V9 la escena 1 debe ser tipo gancho")
    for i, e in enumerate(escenas[1:], 2):
        if e.get("tipo") == "gancho":
            f.append("V9 solo la escena 1 puede ser gancho (escena %d)" % i)

    def cinetico(i, e, etiqueta):
        for campo, maxp, maxc, desc in (("pantalla", PANTALLA_PALABRAS, PANTALLA_CARACTERES, "una cifra o ≤ %d palabras" % PANTALLA_PALABRAS),
                                        ("linea", LINEA_PALABRAS, LINEA_CARACTERES, "≤ %d palabras" % LINEA_PALABRAS)):
            v = (e.get(campo) or "").strip()
            if not v:
                f.append("V9 %s: falta «%s»" % (etiqueta, campo))
            elif palabras(v) > maxp or len(v) > maxc:
                f.append("V9 %s: %s «%s» de más de %d palabras o %d caracteres (%s)" % (etiqueta, campo, v, maxp, maxc, desc))
    if g1.get("tipo") == "gancho":
        cinetico(1, g1, "gancho")   # familia, visual y R2–R10: reglas_gancho, en cmd_guion (necesita la voz)
    # V9: escena 2 = T1
    if len(escenas) < 2 or escenas[1].get("tipo") != "tarjeta" or escenas[1].get("tuit") != 1:
        f.append("V9 la escena 2 debe ser la tarjeta T1 (el gancho se paga con la primera tarjeta)")
    elif escenas[1].get("enlace"):
        f.append("V9 escena 2: la primera tarjeta no lleva enlace")
    # V9: enlaces (opcionales: solo eligen el efecto de sonido; la causalidad vive en la narración, V18), golpes y
    # escenas golpe
    for i, e in enumerate(escenas, 1):
        tipo = e.get("tipo")
        enl = e.get("enlace")
        if i >= 3 and tipo in CON_TUIT + ESCENAS_TEXTO + ("explica",) and enl and enl not in ENLACES:
            f.append("V9 escena %d: enlace «%s» no es pero|por_eso|y" % (i, enl))
        if tipo in CON_TUIT:
            golpe = (e.get("golpe") or "").strip()
            if not golpe:
                f.append("V9 escena %d: tarjeta sin «golpe»" % i)
            elif palabras(golpe) > GOLPE_PALABRAS or len(golpe) > GOLPE_CARACTERES:
                f.append("V9 escena %d: golpe «%s» de más de %d palabras o %d caracteres" % (i, golpe, GOLPE_PALABRAS, GOLPE_CARACTERES))
            else:
                tit = _plano(tarjetas.get(e.get("tuit"), {}).get("titular"))
                gp = _plano(golpe)
                if tit and len(gp) >= 8 and (gp in tit or tit in gp):
                    f.append("V9 escena %d: golpe repite el titular de T%s («%s»)" % (i, e.get("tuit"), golpe))
        if tipo == "ranking" and e.get("ventana") and tarjetas.get(e.get("tuit"), {}).get("datos") is not None:
            rv = ranking_ventana(tarjetas[e["tuit"]]["datos"], e.get("orden"), e.get("destacar") or (st.get("departamento") or {}).get("codigo"))
            if rv:
                (_, nm, vv) = [x for x in rv[0] if x and x[0] == rv[1] + 1][0]
                if not escribe_numero(vv, [e.get("texto")]):
                    f.append("V9 escena %d: la voz no dice el valor del destacado (%s: %s)" % (i, nm, vv))
        elif tipo == "ranking" and tarjetas.get(e.get("tuit"), {}).get("datos") is not None:
            its = items_de(tarjetas[e["tuit"]]["datos"], e.get("orden"))
            if its and not escribe_numero(its[0][1], [e.get("texto")]):
                f.append("V9 escena %d: la voz no dice el valor del primer puesto (%s: %s)" % (i, its[0][0], its[0][1]))
        if tipo == "escala":
            dc = e.get("de_cada") or [None, None]
            if [int(a) for a in dc if isinstance(a, int)] != list(dc) or (dc[0], dc[1]) not in [(int(a), int(b)) for a, b in RE_DE_CADA.findall(e.get("texto") or "")]:
                f.append("V9 escena %d: la voz no dice «%s de cada %s»" % (i, dc[0], dc[1]))
            golpe = (e.get("golpe") or "").strip()
            if golpe and (palabras(golpe) > GOLPE_PALABRAS or len(golpe) > GOLPE_CARACTERES):
                f.append("V9 escena %d: golpe «%s» de más de %d palabras o %d caracteres" % (i, golpe, GOLPE_PALABRAS, GOLPE_CARACTERES))
        if tipo == "golpe":
            cinetico(i, e, "golpe escena %d" % i)
        elif tipo == "definicion":
            termino, definicion = (e.get("termino") or "").strip(), (e.get("definicion") or "").strip()
            if not termino or palabras(termino) > TERMINO_PALABRAS or len(termino) > TERMINO_CARACTERES:
                f.append("V9 escena %d (definicion): «termino» de 1–%d palabras y ≤ %d caracteres" % (i, TERMINO_PALABRAS, TERMINO_CARACTERES))
            if not definicion or len(definicion) > DEFINICION_CARACTERES:
                f.append("V9 escena %d (definicion): «definicion» de 1–%d caracteres, en lenguaje llano" % (i, DEFINICION_CARACTERES))
        elif tipo == "adivina":
            for motivo in adivina_mal_armada(e):
                f.append("V9 escena %d (adivina): %s" % (i, motivo))
        elif tipo == "explica":
            for motivo in explica_mal_armada(e, cat_anim, st.get("animaciones_recientes") or (), escenas[i - 2] if i >= 2 else None):
                f.append("V9 escena %d (explica): %s" % (i, motivo))
        if tipo in ESCENAS_TEXTO and i >= 2 and escenas[i - 2].get("tipo") in ESCENAS_TEXTO:
            f.append("V9 escena %d: dos golpes seguidos (golpe, definición y adivina son escenas de texto: entre dos va una tarjeta)" % i)
    # V9: promesa y pago, P1–P4: forma, sin anunciar el video, rotación y bisagra
    AVISOS_PROMESA.clear()
    f += validar_promesa(g, st, tarjetas)
    for x in AVISOS_PROMESA:
        print("AVISO", x)
    return f


# ---------- piezas comunes de los flujos de monetización (Fase 0: /carrusel, /departamento, /serie) ----
PISO_DURACION_S = 61                 # TikTok Creator Rewards solo paga videos ≥ 60 s; 1 s de margen
PALABRA_CLAVE_S = 3.0                # V19: la palabra clave suena en la voz antes de este segundo
PALABRA_CLAVE_PLATAFORMAS = ("tiktok", "instagram", "facebook")


def piso_duracion(duracion_s, minimo=PISO_DURACION_S):
    """Piso de duración (TikTok Creator Rewards): → faltas. Un flujo lo activa poniendo `piso_s` en video.json; `tiempos`
    lo aplica sobre la duración real del mp4 (escenas + bucle) y falla si queda por debajo. Sin `piso_s`, no corre."""
    if duracion_s is None or minimo is None:
        return []
    if float(duracion_s) < float(minimo):
        return ["PISO duración real %.1f s: debajo del piso de %.0f s (TikTok Creator Rewards paga desde 60 s; alarga la "
                "voz o añade una escena)" % (float(duracion_s), float(minimo))]
    return []


def _tokens_clave(s):
    """Palabras comparables: minúsculas, sin tildes ni puntuación."""
    s = unicodedata.normalize("NFD", str(s or "").lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.findall(r"[a-z0-9ñ]+", s)


def _busca_clave(tokens, claves):
    """Primer índice de `tokens` donde empieza alguna de las claves (secuencia de palabras), o None."""
    mejor = None
    for c in claves:
        ct = _tokens_clave(c)
        if not ct:
            continue
        for k in range(len(tokens) - len(ct) + 1):
            if tokens[k:k + len(ct)] == ct:
                mejor = k if mejor is None else min(mejor, k)
                break
    return mejor


def palabras_clave(x):
    """`palabra_clave` del guion o de video.json (string o lista de alias) → lista sin vacíos."""
    if isinstance(x, str):
        x = [x]
    return [str(c).strip() for c in (x or []) if str(c or "").strip()]


def revisar_palabra_clave(clave, voz, pantalla_textos, captions, max_s=PALABRA_CLAVE_S, plataformas=PALABRA_CLAVE_PLATAFORMAS,
                          codigo="V19", donde="la pantalla de la escena 1"):
    """V19 (SEO; obligatoria desde m218, ver revisar_clave_obligatoria): la palabra clave (string o lista de alias; sin tildes ni mayúsculas) suena en la voz de la
    escena 1 antes de `max_s`, se lee en algún texto de pantalla de la escena 1 y abre la 1.ª línea del caption de cada
    plataforma pedida (`shorts`: su título, la 1.ª línea). `voz` es el texto hablado de la escena 1 (se estima con CPS:
    caracteres antes de la clave / CPS) o la lista de palabras con tiempos [{text, start}] (tiempos reales); `voz=None` no
    revisa la voz (una pieza sin voz: /carrusel, CA3, con su `codigo` y `donde`). → faltas."""
    claves = palabras_clave(clave)
    if not claves:
        return []
    nombre, f = "«%s»" % "» / «".join(claves), []
    if voz is None:
        t_clave, como = 0.0, "sin voz"
    elif isinstance(voz, (list, tuple)):
        ws = [w for w in voz if isinstance(w, dict)]
        toks, idx = [], []
        for j, w in enumerate(ws):
            for t in _tokens_clave(w.get("text")):
                toks.append(t)
                idx.append(j)
        k = _busca_clave(toks, claves)
        t_clave, como = (float(ws[idx[k]].get("start") or 0.0) if k is not None else None), "real"
    else:
        palabras_voz = str(voz or "").split()
        toks, idx = [], []
        for j, w in enumerate(palabras_voz):
            for t in _tokens_clave(w):
                toks.append(t)
                idx.append(j)
        k = _busca_clave(toks, claves)
        t_clave = len(" ".join(palabras_voz[:idx[k]])) / CPS if k is not None else None
        como = "estimado"
    if voz is None:
        pass
    elif t_clave is None:
        f.append(codigo + " la voz de la escena 1 no dice la palabra clave %s" % nombre)
    elif t_clave > max_s:
        f.append(codigo + " la palabra clave %s suena a los %.1f s (%s) en la voz de la escena 1: máximo %.0f s"
                 % (nombre, t_clave, como, max_s))
    if isinstance(pantalla_textos, str):
        pantalla_textos = [pantalla_textos]
    if not any(_busca_clave(_tokens_clave(x), claves) is not None for x in pantalla_textos or []):
        f.append(codigo + " la palabra clave %s no se lee en %s" % (nombre, donde))
    captions = captions or {}
    for p in plataformas:
        txt = captions.get(p) or ""
        if p == "shorts" and not txt.strip():
            txt = titulo_shorts(captions.get("tiktok") or "")
        lineas = [x for x in str(txt).splitlines() if x.strip()]
        if not lineas:
            f.append(codigo + " falta caption.%s (la palabra clave %s va en su 1.ª línea)" % (p, nombre))
        elif _busca_clave(_tokens_clave(lineas[0]), claves) is None:
            f.append(codigo + " caption.%s: la 1.ª línea%s no lleva la palabra clave %s"
                     % (p, " (el título)" if p == "shorts" else "", nombre))
    return f


# V19 obligatoria (m218, 2026-11-18): 0 de 49 guiones entregados declaraban la palabra clave y la búsqueda de TikTok pesa
# en los primeros ≈ 100 caracteres del caption. Desde V19_OBLIGATORIA_DESDE todo guion la declara (`palabra_clave`, 1–3
# palabras, la que la gente busca) y el caption de TikTok la trae en sus primeros CLAVE_CAPTION_CAR caracteres; un TRABAJO
# con fecha anterior solo recibe AVISO (sus guiones ya estaban aprobados).
V19_OBLIGATORIA_DESDE = "2026-11-18"
CLAVE_CAPTION_CAR = 100


def revisar_clave_obligatoria(clave, captions, fecha=None, codigo="V19"):
    """m218: la palabra clave declarada y en los primeros CLAVE_CAPTION_CAR caracteres de caption.tiktok → (fallas, avisos).
    Con `fecha` (la del TRABAJO) anterior a V19_OBLIGATORIA_DESDE, lo que falle sale en avisos."""
    f = []
    claves = palabras_clave(clave)
    if not claves:
        f.append(codigo + " falta `palabra_clave` en guion.json (1–3 palabras, la que la gente busca: «terremoto de 1976»; "
                 "obligatoria desde el %s, m218)" % V19_OBLIGATORIA_DESDE)
    else:
        tk = str((captions or {}).get("tiktok") or "").strip()
        if not tk:
            f.append(codigo + " falta caption.tiktok (la palabra clave va en sus primeros %d caracteres)" % CLAVE_CAPTION_CAR)
        elif _busca_clave(_tokens_clave(tk[:CLAVE_CAPTION_CAR]), claves) is None:
            f.append(codigo + " caption.tiktok: la palabra clave «%s» no está en sus primeros %d caracteres (la búsqueda de "
                     "TikTok pesa ahí; m218)" % ("» / «".join(claves), CLAVE_CAPTION_CAR))
    if f and str(fecha or "") < V19_OBLIGATORIA_DESDE:   # sin fecha = un TRABAJO de /video anterior a m218
        return [], f
    return f, []


def pantalla_escena1(e):
    """Los textos que se leen en pantalla en la escena 1 (V19): pantalla, línea, golpe, título, término, pregunta,
    el titular de una foto y el chip."""
    out = [e.get(k) for k in ("pantalla", "linea", "golpe", "titulo", "titular", "termino", "pregunta") if isinstance(e.get(k), str)]
    if isinstance(e.get("chip"), dict):
        out.append(e["chip"].get("texto") or "")
    out += [c.get("texto") or "" for c in e.get("chips") or [] if isinstance(c, dict)]
    return [x for x in out if x]


# V24 (m109, 2026-11-08): las claves que una escena de guion.json puede traer y su tipo (s texto, i entero, n número,
# b bool, l lista, d objeto; None vale como ausente). Una clave que no está aquí, o con otro tipo, falla con su nombre
# ANTES de los gates: «resumen» en una escena chocó con cierre.resumen y revisar_verdad cayó con un TypeError. Una clave
# nueva se agrega aquí junto con el código que la lee.
ESCENA_CLAVES = {
    "s": "acento ahora anio animacion antes brief calculo caso cita definicion depto destacar dice enlace estilo etiqueta familia fecha formula foto fuente "
         "golpe icono id linea lugar mecanismo mini noticia orden pagina pantalla plantilla pregunta resalte retrato sujeto termino texto "
         "red_vial tipo titular titulo toma traduccion transicion unidad verbo visual votacion voz",
    "i": "acto correcta cuenta n numero puesto top tuit",
    "n": "dur",
    "b": "atribuida continua corrige dictado_por_usuario ejemplo escucha_omitir estado foco giro intuicion "
         "resumen_serie saldo temario_serie ventana",
    "l": "afirma afirmaciones aristas barras capas de_cada diputados dividida etiquetas fases focos fotos hechos lados nodos opciones paga pasos personas piezas puntos ruta "
         "renglones sfx tomas",
    "d": "adivina audio chip cifra cinetico grafico rotulo rotulos umbral visual_datos",
}
_TIPOS_V24 = {"s": (str,), "i": (int,), "n": (int, float), "b": (bool,), "l": (list,), "d": (dict,)}
_NOMBRE_V24 = {"s": "texto", "i": "entero", "n": "número", "b": "true/false", "l": "lista", "d": "objeto"}
CLAVE_TIPO = {k: t for t, ks in ESCENA_CLAVES.items() for k in ks.split()}


def revisar_esquema(g):
    """V24: cada escena es un objeto con claves conocidas (ESCENA_CLAVES) del tipo que el código espera → [fallas]."""
    out = []
    es = g.get("escenas")
    if not isinstance(es, list):
        return ["V24 guion.escenas tiene que ser una lista de escenas"]
    for i, e in enumerate(es, 1):
        if not isinstance(e, dict):
            out.append("V24 escena %d: no es un objeto {tipo, texto, …}" % i)
            continue
        for k, v in e.items():
            t = CLAVE_TIPO.get(k)
            if t is None:
                cerca = difflib.get_close_matches(k, CLAVE_TIPO, n=1, cutoff=0.6)
                out.append("V24 escena %d: clave desconocida «%s»%s (claves válidas en ESCENA_CLAVES de scripts/video.py; "
                           "si es nueva, agrégala allí con el código que la lee)" % (i, k, " — ¿«%s»?" % cerca[0] if cerca else ""))
            elif v is not None and (not isinstance(v, _TIPOS_V24[t]) or (t in "in" and isinstance(v, bool))):
                out.append("V24 escena %d: «%s» tiene que ser %s (llegó %s)" % (i, k, _NOMBRE_V24[t], type(v).__name__))
    return out


def cmd_guion(a):
    trabajo = os.path.abspath(a.trabajo)
    st = estado(trabajo)
    try:
        g = leer(os.path.join(trabajo, "guion.json"))
    except (OSError, ValueError) as e:
        return falla("guion.json ilegible: %s" % e)
    esquema = revisar_esquema(g)
    if esquema:
        for x in esquema:
            print("FALLA", x)
        return 1
    dur = DURACIONES[st["duracion"]]
    tarjetas = {t["n"]: t for t in st["tarjetas"]}
    escenas = g.get("escenas") or []
    cierre = g.get("cierre") or {}
    if NARRACION_VIDEO and escenas and g.get("secuencias") is None and g.get("narracion"):
        # la voz de corrido: tramos del mismo acto grabados de una vez (la adivina, con su pausa, va sola)
        g["secuencias"] = secuencias_por_defecto(g, sueltas=SIN_SECUENCIA)
        g["voz_continua"] = bool(g["secuencias"])
    fallas = validar_estructura(g, st, dur, tarjetas)
    if NARRACION_VIDEO:
        fallas += revisar_narracion_video(g, st)

    # V5 reglas
    textos = [e.get("texto", "") for e in escenas] + [cierre.get("texto", "")]
    pantallas = [" ".join(filter(None, (e.get("golpe"), e.get("pantalla"), e.get("linea")))) for e in escenas]
    todo = " ".join(textos + pantallas + [" ".join(cierre.get("resumen") or []), final_de(cierre),
                                          json.dumps(g.get("caption") or {}, ensure_ascii=False)])
    if re.search(r"\ben suma\b", todo, re.I):
        fallas.append("V5 «en suma» está prohibido")
    # la edad de quien murió o enfermó no se dice «no tenía(n) N años» (usuario, 2026-10-24: «6 de cada 7 fallecidos
    # no tenían dos años» no tiene coherencia): «eran menores de N años» o «murieron antes de cumplir N años»
    for m in RE_EDAD_NEGADA.finditer(" ".join(textos + pantallas + [final_de(cierre)])):
        fallas.append("V5 «%s» no se entiende: di «eran menores de %s años» o «antes de cumplir %s años»"
                      % (m.group(), m.group(1), m.group(1)))
    if re.search(r"https?://|@\w", " ".join(textos + pantallas)):
        fallas.append("V5 la voz y la pantalla no llevan enlaces ni @handles")
    ct = (cierre.get("texto") or "").strip()
    fin = final_de(cierre)
    if fin and not ct.endswith(fin):
        fallas.append("V5 cierre.texto debe terminar con cierre.final (la frase final: el remate o la pregunta)")
    if fin and ct.endswith(fin):
        antes_preg = ct[:len(ct) - len(fin)].strip()
        NE.AVISOS.clear()
        try:
            s_antes = len(NE.convertir(sin_pausas(antes_preg))[1]) / CPS
        except ValueError:
            s_antes = len(antes_preg) / CPS
        NE.AVISOS.clear()
        if s_antes < CIERRE_ANTES_S:
            fallas.append("V9 cierre: %.1f s de voz antes de la frase final (mínimo %.0f s): las conclusiones van en su propia "
                          "pantalla y necesitan tiempo para leerse" % (s_antes, CIERRE_ANTES_S))
    cierre_pantalla = " ".join([ct, " ".join(cierre.get("resumen") or []), fin])
    if PROHIBIDO_CIERRE.search(cierre_pantalla):
        fallas.append("V5 el cierre no menciona fuentes, el hilo, la marca ni «sígueme» (va solo en pantalla)")
    for k, _ in plataformas_de(st):   # una parte de serie nueva no va a Shorts: no se pide caption.shorts (2026-12-05)
        if not ((g.get("caption") or {}).get(k) or "").strip():
            fallas.append("V5 falta caption.%s" % k)
    sh = ((g.get("caption") or {}).get("shorts") or "").strip()
    if sh and not es_parte_serie(st):
        titulo = sh.splitlines()[0].strip()
        if len(titulo) > SHORTS_TITULO:
            fallas.append("V5 caption.shorts: la primera línea es el título de YouTube (≤ %d caracteres; llegó %d)" % (SHORTS_TITULO, len(titulo)))
        if "#shorts" not in sh.lower():
            fallas.append("V5 caption.shorts lleva #Shorts")
    for k, v in (g.get("caption") or {}).items():
        if isinstance(v, str) and RE_CIFRA_EN_PALABRAS.search(v):
            fallas.append("V5 caption.%s escribe una cifra en palabras («%s»): en el texto para publicar va en dígitos "
                          "(Q1,600 millones), como en pantalla" % (k, RE_CIFRA_EN_PALABRAS.search(v).group(0)))
        if isinstance(v, str) and PROMESA_PROHIBIDA.search(v):
            fallas.append("V5 caption.%s anuncia el video («%s»): la intriga sale del tema (referencias/promesas.md)"
                          % (k, PROMESA_PROHIBIDA.search(v).group(0)))

    # V2, V3, V4 y ritmo por escena (escenas + cierre)
    valores, titulares, cifras = valores_respaldo(st["hilo"])
    valores = con_puestos(valores, st)
    loc, avisos, n_pausas, numeros_gancho = [], [], 0, []
    secuencia_de = {n: k for k, grupo in enumerate(g.get("secuencias") or [] if isinstance(g.get("secuencias"), list) else [], 1)
                    for n in (grupo if isinstance(grupo, list) else [])}
    inv = (cierre.get("invitacion") or "").strip()
    ser_ = serie_de(st)
    if inv and not (ser_.get("parte") and ser_["parte"] < ser_.get("de", 0)):
        fallas.append("V5 cierre.invitacion («Sígueme: en la segunda parte…») es solo de una parte de /serie que no es la última")
    voz_cierre = (ct + " " + inv).strip() if inv else ct
    if cierre.get("cola") is not None and cierre.get("cola") not in CA.VARIANTES:
        fallas.append("F10 cierre.cola es %s (la prueba A/B de la cola, m861; la pone `cierres --usar`)" % "|".join(CA.VARIANTES))
    elif cierre.get("cola") == "corta" and inv and segundos_voz(voz_cierre) > CA.CIERRE_SERIE_CORTA_S:
        avisos.append("F10 con la cola corta (prueba m861), el cierre de esta parte (puente + invitación) dura ≈ %.1f s: va en ≤ %.0f s "
                          "si se puede acortar sin perder el puente" % (segundos_voz(voz_cierre), CA.CIERRE_SERIE_CORTA_S))
    for i, e in enumerate(escenas + [{"tipo": "cierre", "tuit": None, "texto": voz_cierre}], 1):
        tipo = e.get("tipo") if e.get("tipo") in TIPOS else "cierre"
        texto = e.get("texto", "")
        # pausas del guion (cuentan para el límite); la adivina lleva además la suya antes de la respuesta (no cuenta)
        for motivo in pausas_mal_puestas(texto):
            fallas.append("V9 escena %d: %s" % (i, motivo))
        n_pausas += len(RE_PAUSA.findall(texto))
        if tipo == "adivina":
            texto = con_pausa_de_revelado(texto)
        NE.AVISOS.clear()
        try:
            segs = letras_sueltas(NE.segmentos(texto))   # m310: «la t» → «la te» en la voz
        except ValueError as ex:
            fallas.append("V3 escena %d: %s" % (i, ex))
            continue
        # pausas: en el prompt como <break>; fuera de la locución que se alinea (V6), se subtitula y se mide (V4)
        mayuscula_inicial(segs)   # «7 de cada 10…» → «Siete de cada diez…»; también tras «?» o «.»
        # sin comillas en lo que lee ElevenLabs: «la Dos» y «la Señora» le sacaron un titubeo («la… la Señora»; La Línea
        # P4, 2026-11-07); la pantalla y los subtítulos las conservan
        prompt = sin_comillas(con_breaks("".join(s["v"] for s in segs)))
        for s in segs:
            s["p"], s["v"] = sin_pausas(s["p"]), sin_pausas(s["v"])
        segs[0]["p"], segs[0]["v"] = segs[0]["p"].lstrip(), segs[0]["v"].lstrip()
        pantalla = "".join(s["p"] for s in segs)
        voz = "".join(s["v"] for s in segs)
        extra, valor_calculo = [], None
        if e.get("calculo"):
            valor_calculo, motivo = resolver_calculo(e["calculo"], cifras, valores)
            if motivo:
                fallas.append("V9 escena %d: calculo «%s» %s" % (i, e["calculo"], motivo))
            elif not escribe_numero(valor_calculo, [e.get("pantalla"), e.get("linea"), e.get("golpe"), pantalla]):
                fallas.append("V9 escena %d: calculo %s da %.4g y la escena no escribe ese número (pantalla/linea/golpe/texto)"
                              % (i, e["calculo"], valor_calculo))
            else:
                extra = [valor_calculo]
        # el visual del gancho: sus números (con id o calculo) respaldan lo que dice la voz y R4 exige que se digan
        vis_out = None
        if tipo == "gancho":
            vis_out, vis_f = visual_del_gancho(e, cifras, valores)
            fallas.extend("V9 gancho: " + x for x in vis_f)
            extra += [x for x in vis_out["numeros"] if x is not None]
        # adivina: la opción correcta necesita respaldo; las otras dos son señuelos de un juego (exentas de V2)
        senuelos = []
        if tipo == "adivina":
            ops, k = [o.strip() for o in e.get("opciones") or []], e.get("correcta")
            if len(ops) == 3 and k in (0, 1, 2):
                if sin_respaldo(ops[k], valores, extra):
                    fallas.append("V9 escena %d (adivina): la opción correcta «%s» no tiene respaldo en datos.json ni «calculo»" % (i, ops[k]))
                senuelos = [valor_de(o) for j, o in enumerate(ops) if j != k and valor_de(o) is not None]
        vals_v2 = valores + [(round(float(x), 6), 1.0) for x in extra + senuelos]
        sin = VM.sueltos(exentar_de_cada(pantalla, vals_v2), vals_v2, titulares)
        if sin:
            fallas.append("V2 escena %d: números sin respaldo en datos.json: %s" % (i, ", ".join(map(str, sin))))
        if tipo == "definicion":
            faltan = [w for w in _plano(e.get("termino") or "").split() if w not in _plano(pantalla).split()]
            if faltan:
                fallas.append("V9 escena %d (definicion): la voz no dice el término «%s» (falta «%s»)" % (i, e.get("termino"), "», «".join(faltan)))
            else:
                ws, t0 = _plano(pantalla).split(), (_plano(e.get("termino") or "").split() or [""])[0]
                antes = " ".join(ws[:ws.index(t0)] if t0 in ws else ws)
                if not re.search(r"\b(%s)\b" % "|".join(ANUNCIOS_DEFINICION), antes):
                    fallas.append("V9 escena %d (definicion): la voz debe anunciar el concepto antes de decir «%s» («Para entenderlo "
                                  "mejor: …», «¿Qué es …?», «Antes de seguir, un concepto: …»)" % (i, e.get("termino")))
        if tipo == "adivina":
            dichas = set(_plano(pantalla).split()) | set(_plano(voz).split())
            faltan = [w for w in _plano(e.get("pregunta") or "").split() if w not in dichas]
            if faltan:
                fallas.append("V9 escena %d (adivina): la pregunta en pantalla dice «%s» y la voz no: se escribe al ritmo de la voz, "
                              "así que las dos hacen la misma pregunta" % (i, "», «".join(faltan)))
        if tipo == "explica":
            for x in [e.get("titulo") or ""] + [p for p in e.get("pasos") or [] if isinstance(p, str)]:
                sin = sin_respaldo(x, valores, extra)
                if sin:
                    fallas.append("V2 escena %d (explica): «%s» tiene un número sin respaldo en datos.json ni «calculo»: %s"
                                  % (i, x, ", ".join(map(str, sin))))
        for campo in ("golpe", "pantalla", "linea"):
            if e.get(campo):
                sin = sin_respaldo(e[campo], valores, extra)
                if sin:
                    fallas.append("V9 escena %d: %s «%s» tiene un número sin respaldo en datos.json ni «calculo»: %s"
                                  % (i, campo, e[campo], ", ".join(map(str, sin))))
        if tipo == "gancho":   # los números del gancho (F6: el remate no los repite)
            numeros_gancho = numeros_sin_anios(" ".join((pantalla, e.get("pantalla") or "", e.get("linea") or ""))) + \
                [x for x in (vis_out or {}).get("numeros") or [] if x is not None]
        if tipo == "gancho":   # R2–R10 (referencias/ganchos.md) y que sea el gancho que eligió el crítico
            r_f, r_av = reglas_gancho(e, pantalla, {"cifras": cifras, "valores": valores, "anio": ANIO,
                                                     "recientes": st.get("ganchos_recientes"), "visual": vis_out,
                                                     "e2": escenas[1].get("texto", "") if len(escenas) > 1 else ""})
            if e.get("dictado_por_usuario"):
                r_f, r_av = dictado_por_usuario(r_f, r_av)
            fallas.extend("V9 gancho: " + x for x in r_f)
            avisos.extend("gancho: " + x for x in r_av)
            # R18 en el guion: solo una pregunta ABIERTA (empieza con un interrogativo) se paga; «¿Sabías que…?» (/sabias, de
            # apertura fija) y la familia `pregunta`, que se contesta en el mismo gancho (R8), no
            if aperturas_rigen(st) and e.get("familia") != FAMILIA_PREGUNTA_CERRADA and \
                    AP.pregunta_abierta(sin_pausas(e.get("texto") or "")) and not e.get("dictado_por_usuario"):
                fallas.extend("V9 gancho: " + x for x in reglas_respuesta(
                    (g.get("gancho") or {}).get("respuesta") if isinstance(g.get("gancho"), dict) else None,
                    [x.get("texto") or "" for x in escenas], (g.get("promesa") or {}).get("forma") if isinstance(g.get("promesa"), dict) else None))
            elegido = gancho_elegido(trabajo)
            if elegido and not mismo_gancho(e, elegido, (g.get("promesa") or {})):
                fallas.append("V9 gancho: la escena 1 no es el gancho elegido «%s» de ganchos.json (familia, visual, pantalla, "
                              "línea y voz van tal cual; corre `video.py ganchos TRABAJO --usar`)" % elegido.get("id"))
        # la pantalla y la voz cuentan lo mismo: en el gancho es falla (es el gancho), en un golpe es aviso
        if tipo in ("gancho", "golpe"):
            faltan = palabras_no_dichas(" ".join(filter(None, (e.get("pantalla"), e.get("linea")))), voz)
            if faltan and tipo == "gancho":
                fallas.append("V9 escena %d: la voz no dice «%s», que está en pantalla: la pantalla y la voz del gancho cuentan lo mismo"
                              % (i, "», «".join(faltan)))
            elif faltan:
                avisos.append("escena %d: la pantalla dice «%s» y la voz no (vale si es un sinónimo)" % (i, "», «".join(faltan)))
            motivo = falta_verbo(e)
            if motivo:
                fallas.append("V9 escena %d (%s): %s" % (i, tipo, motivo))
        # una escena no abre con las palabras que cerraron la anterior (regla del usuario: se oye repetitivo)
        if loc and tipo != "cierre":
            eco = eco_entre_escenas(loc[-1]["voz"], voz)
            if eco:
                fallas.append("V9 escena %d: empieza con «%s», que cierra la escena anterior; no repitas el cierre de una escena al "
                              "abrir la siguiente" % (i, "», «".join(eco)))
        for av in NE.AVISOS:
            fallas.append("V3 escena %d: %s" % (i, av))
        if re.search(r"\d", voz):
            fallas.append("V3 escena %d: la voz conserva dígitos: «%s»" % (i, voz))
        largo = len(voz)
        if tipo == "cierre" and inv:   # la invitación de /serie va aparte de la voz del cierre (su tope lo pone SE9)
            largo = max(0, largo - len(inv) - 1)
        rango = RESUMEN_SERIE_CARACTERES if e.get("resumen_serie") else CARACTERES[tipo]
        if not rango[0] <= largo <= rango[1]:
            fallas.append("V4 escena %d (%s%s): %d caracteres de voz (rango %d–%d)" % (i, tipo, ", resumen de la serie" if e.get("resumen_serie") else "", largo, *rango))
        if tipo == "gancho":   # el gancho en 3 segundos: una oración corta, la promesa corta o en T1
            oraciones = [o for o in re.split(r"(?<=[.?!…])\s+", voz.strip()) if o]
            o1 = oraciones[0] if oraciones else voz
            if len(o1) / CPS > GANCHO_ORACION_S:
                fallas.append("V9 gancho: la primera oración dura %.1f s estimados (máximo %.0f s ≈ %d caracteres en palabras): «%s»"
                              % (len(o1) / CPS, GANCHO_ORACION_S, int(GANCHO_ORACION_S * CPS), o1))
            if largo / CPS > GANCHO_VOZ_S:
                fallas.append("V9 gancho: la voz dura %.1f s estimados (máximo %.0f s): acorta o di la promesa en T1 (en: 2)" % (largo / CPS, GANCHO_VOZ_S))
            pr = g.get("promesa") or {}
            if pr.get("en") == 1 and pr.get("texto"):
                NE.AVISOS.clear()
                sp = len(NE.convertir(sin_pausas(pr["texto"]))[1]) / CPS
                NE.AVISOS.clear()
                if sp > PROMESA_S:
                    fallas.append("V9 gancho: la promesa dura %.1f s estimados (máximo %.0f s): acórtala o dila en T1 (en: 2)" % (sp, PROMESA_S))
        hueco, antes, despues = hueco_maximo(segs, voz) if tipo not in SIN_HUECO else (0.0, "", "")
        if hueco > RITMO_MAX_S:
            fallas.append("V9 escena %d: %.1f s sin evento entre «…%s» y «%s…» (máximo %.0f s): acorta o mueve la cifra"
                          % (i, hueco, antes, despues, RITMO_MAX_S))
        plantilla = tarjetas[e["tuit"]]["plantilla"] if tipo in CON_TUIT and e.get("tuit") in tarjetas else tipo
        cola = cola_de(tipo, secuencia_de.get(i), secuencia_de.get(i + 1))
        if tipo == "cierre":   # m861: la variante corta de la prueba A/B de la cola (`tiempos` la afina con la voz real)
            cola = CA.segundos_cola(g, cola)
        loc.append({"n": i, "tipo": tipo, "tuit": e.get("tuit") if tipo in CON_TUIT else None, "plantilla": plantilla,
                    "acto": e.get("acto") if tipo != "cierre" else None, "secuencia": secuencia_de.get(i), "cola": cola,
                    "resumen_serie": True if e.get("resumen_serie") else None,
                    "foco": e.get("foco") if tipo in CON_TUIT else None,
                    "enlace": e.get("enlace") if i >= 2 else None, "golpe": e.get("golpe") if tipo in CON_TUIT or tipo == "escala" else None,
                    "top": e.get("top", RANKING_TOP_DEFECTO) if tipo == "ranking" else None, "orden": e.get("orden") if tipo == "ranking" else None,
                    "ventana": bool(e.get("ventana")) if tipo == "ranking" else None,
                    "destacar": (e.get("destacar") or (st.get("departamento") or {}).get("codigo")) if tipo == "ranking" and e.get("ventana") else None,
                    "escala": {"de_cada": e.get("de_cada"), "etiqueta": (e.get("etiqueta") or "").strip()} if tipo == "escala" else None,
                    "cinetico": cinetico_de(tipo, e),
                    "adivina": {"pregunta": (e.get("pregunta") or "").strip(), "opciones": [o.strip() for o in e.get("opciones") or []],
                                "correcta": e.get("correcta")} if tipo == "adivina" else None,
                    "explica": {"animacion": e.get("animacion"), "mecanismo": e.get("mecanismo"), "brief": (e.get("brief") or "").strip(),
                                "titulo": (e.get("titulo") or "").strip(),
                                "pasos": [str(x).strip() for x in e.get("pasos") or []],
                                "rotulos": e.get("rotulos") if isinstance(e.get("rotulos"), dict) else {},
                                "sujeto": (e.get("sujeto") or "").strip() or None,
                                "previos": [str(x).strip() for x in escenas[i - 2].get("pasos") or []]
                                if i >= 2 and continua_explica(e, escenas[i - 2]) else [],
                                # cuántos pasos tendrá la animación contando la escena que la continúa: los niveles no
                                # cambian en el corte (la escena siguiente solo agrega)
                                "total": (len(escenas[i - 2].get("pasos") or []) if i >= 2 and continua_explica(e, escenas[i - 2]) else 0)
                                + len(e.get("pasos") or [])
                                + (len(escenas[i].get("pasos") or []) if i < len(escenas) and continua_explica(escenas[i], e) else 0)}
                    if tipo == "explica" else None,
                    "familia": e.get("familia") if tipo == "gancho" else None,
                    "visual": {k: v for k, v in vis_out.items() if k != "numeros"} if vis_out else None,
                    "icono": e.get("icono") if tipo in ICONO_TIPOS else None,
                    "chip": e.get("chip") if isinstance(e.get("chip"), dict) else None,
                    "calculo": e.get("calculo"), "valor_calculo": valor_calculo,
                    "pantalla": pantalla, "voz": voz, "prompt": prompt, "segmentos": segs,
                    "estimado_s": round(len(voz) / CPS + cola, 2),
                    "hueco_max_s": round(hueco, 2)})
    for etiqueta, txt in (("resumen", " ".join(cierre.get("resumen") or [])),
                          ("caption", json.dumps(g.get("caption") or {}, ensure_ascii=False))):
        sin = VM.sueltos(txt, valores, titulares)
        if sin:
            fallas.append("V2 %s: números sin respaldo: %s" % (etiqueta, ", ".join(map(str, sin))))

    # V19: la palabra clave SEO en la voz de la escena 1 (≤ 3 s estimados), en su pantalla y en la 1.ª línea
    # de los captions, si guion.json o video.json declaran `palabra_clave` (declararla es obligatorio desde m218, abajo)
    claves = palabras_clave(g.get("palabra_clave") or st.get("palabra_clave"))
    if claves and escenas and loc and not st.get("departamento"):
        fallas.extend(revisar_palabra_clave(claves, loc[0]["voz"], pantalla_escena1(escenas[0]), g.get("caption") or {}))
    # V19 obligatoria (m218): declarada y en los primeros 100 caracteres del caption de TikTok (trabajos desde el 2026-11-18)
    if not st.get("piezas_sueltas"):
        f_clave, av_clave = revisar_clave_obligatoria(claves, g.get("caption") or {}, st.get("fecha"))
        fallas.extend(f_clave)
        avisos.extend(av_clave)
    # V5h (usuario, 2026-12-13): los hashtags van al final de cada caption (scripts/hashtags.py)
    fallas.extend(HT.revisar_captions(g.get("caption") or {}))
    # /departamento: D1–D7 y D9 (D1–D3 son V19 con el nombre del departamento y sus alias; D8 corre en tiempos)
    if st.get("departamento"):
        d_f, d_av = DP.validar(g, st, leer(os.path.join(RAIZ, st["hilo"], "datos.json")), leer(os.path.join(RAIZ, st["hilo"], "hilo.json")),
                               voz1=loc[0]["voz"] if loc else None)
        fallas.extend(d_f)
        avisos.extend(d_av)

    # F1–F8: la frase final del cierre (remate de consecuencia o, a veces, pregunta; referencias/cierres.md)
    hilo = leer(os.path.join(RAIZ, st["hilo"], "hilo.json"))
    fallas.extend(reglas_cierre(cierre, st, hilo, st["tarjetas"], numeros_gancho, cifras))
    if n_pausas > PAUSAS_MAX_VIDEO:
        fallas.append("V9 %d pausas en el video (máximo %d: el exceso de <break> ensucia la voz)" % (n_pausas, PAUSAS_MAX_VIDEO))
    # las secuencias de voz: un prompt por grupo (las voces seguidas, cada una con su puntuación final)
    secuencias, por_sec = [], {}
    for x in loc:
        if x.get("secuencia"):
            por_sec.setdefault(x["secuencia"], []).append(x)
    for k in sorted(por_sec):
        xs = por_sec[k]
        prompt_sec = unir_secuencia([x.get("prompt") or x["voz"] for x in xs])
        car = sum(len(x["voz"]) for x in xs)
        if car > SECUENCIA_CARACTERES:
            fallas.append("V9 secuencia %d (escenas %s): %d caracteres de voz; van ≤ %d por nodo (parte la secuencia)"
                          % (k, ", ".join(str(x["n"]) for x in xs), car, SECUENCIA_CARACTERES))
        secuencias.append({"k": k, "escenas": [x["n"] for x in xs], "prompt": prompt_sec, "caracteres": car})
    # V4 presupuesto
    chars = sum(len(x["voz"]) for x in loc)
    estimado = chars / CPS + sum(x["cola"] for x in loc)
    tol = dur.get("tol", TOLERANCIA)
    lo, hi = dur["s"] * (1 - tol), dur["s"] * (1 + tol)
    hi += sum(len(x["voz"]) / CPS + x["cola"] for x in loc if x.get("resumen_serie"))   # SE14: el resumen va aparte
    if not lo <= estimado <= hi:
        fallas.append("V4 duración estimada %.0f s (%d caracteres de voz); «%s» pide %.0f–%.0f s"
                      % (estimado, chars, st["duracion"], lo, hi))
    print("escenas %d + cierre · voz %d caracteres · estimado %.0f s (objetivo %d s)"
          % (len(escenas), chars, estimado, dur["s"]))
    for x in loc:
        print("E%-2d %-7s T%-3s %-14s %5.1fs hueco %.1fs  %s" % (x["n"], x["tipo"], x["tuit"] or "-", x["plantilla"],
                                                             x["estimado_s"], x["hueco_max_s"], x["voz"]))
    for x in avisos:
        print("AVISO", x)
    if fallas:
        for f in fallas:
            print("FALLA", f)
        return 1
    escribir(os.path.join(trabajo, "locucion.json"),
             {"voz": VOZ, "caracteres": chars, "estimado_s": round(estimado, 1), "duracion": st["duracion"],
              "objetivo_s": dur["s"], "n_escenas": len(escenas), "promesa": g.get("promesa"),
              "voz_continua": bool(g.get("voz_continua")) and bool(secuencias), "secuencias": secuencias, "escenas": loc})
    print("→ %s · V1–V5, V9%s ok%s" % (rel(os.path.join(trabajo, "locucion.json")), ", V17–V18" if NARRACION_VIDEO else "",
                                     " · voz de corrido en %d secuencia(s)" % len(secuencias) if g.get("voz_continua") and secuencias else ""))
    return 0


# ---------- narración de corrido (compartida con /historia) ----------
RE_SEGUN = re.compile(r"\b(?:seg[uú]n|de acuerdo con)\b", re.I)
RE_SEGUN_FUENTE = re.compile(r"\b(?:[Ss]eg[uú]n|[Dd]e acuerdo con)\s+(?:la |el |los |las |un |una )?((?:[A-ZÁÉÍÓÚÑ][\w.&-]*)(?:\s+(?:de |del |la |y )?[A-ZÁÉÍÓÚÑ][\w.&-]*)*)")
APERTURA_ATRIBUIDA = re.compile(r"^[¿¡«\s]*(?:(?:pero|y|por eso|así que|asi que|entonces)[,\s]+)?(?:seg[uú]n|de acuerdo con)\b", re.I)
# conectores causales y temporales que hacen que la narración siga de corrido
CONECTORES_NARRACION = re.compile(
    r"\b(?:pero|sin embargo|aun así|en cambio|por eso|así que|asi que|entonces|hasta que|mientras tanto|porque|"
    r"(?:\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|doce|quince|veinte) (?:años?|meses|semanas|d[ií]as) (?:después|antes|más tarde|mas tarde)|"
    r"(?:ese|esa) (?:mismo |misma )?(?:d[ií]a|mes|año|semana|noche|tarde|mañana)|al d[ií]a siguiente|al año siguiente|"
    r"(?:poco|meses|años|semanas|décadas|decadas) después)\b", re.I)
# un demostrativo («esos 40 niños», «ese alimento») apunta a algo que ya se dijo o se leyó antes; los de tiempo no cuentan
RE_DEMOSTRATIVO = re.compile(r"\b(es[oa]s|ese|esa|aquel(?:l[oa]s?)?|dich[oa]s?)\s+(?:(\d[\d.,]*)\s+)?([a-záéíóúñü]{3,})", re.I)
HILO_LIBRES = {"año", "años", "epoca", "época", "épocas", "momento", "momentos", "vez", "veces", "fecha", "fechas", "dia",
               "día", "días", "tiempo", "tiempos", "decada", "década", "décadas", "mes", "meses", "siglo", "entonces",
               "fue", "era", "eran", "son", "sería", "que", "mismo", "misma", "mismos", "mismas", "otra", "otro", "otras",
               "otros", "sola", "solo", "parte", "forma", "manera", "idea"}


def acto_de(e, i):
    """El acto de la escena i: el gancho (escena 1) es el acto 1 (ganchos --usar lo reescribe sin el campo)."""
    return 1 if i == 1 else e.get("acto")


def narracion_de(g):
    """[(acto, texto)] de guion.narracion (3 entradas {acto, texto}); [] si no viene."""
    return [(x.get("acto"), (x.get("texto") or "").strip()) for x in g.get("narracion") or [] if isinstance(x, dict)]


def plano_voz(t):
    return _plano(sin_pausas(t or ""))


def estimado_guion_s(g):
    """Segundos estimados del guion sin locución (dígitos sin convertir): lo bastante para contar cortes por minuto."""
    es = g.get("escenas") or []
    return sum(len(sin_pausas(e.get("texto") or "")) for e in es + [g.get("cierre") or {}]) / CPS + COLA * len(es) + COLA_CIERRE


def revisar_reparto(g, cod="V17"):
    """La narración de corrido: 3 entradas {acto 1|2|3, texto} y, con escenas, cada acto es la suma EXACTA de las voces
    de sus escenas (el cierre, en el acto 3): el texto se escribe primero y se reparte sin cambiar una palabra."""
    f = []
    escenas, cierre = g.get("escenas") or [], g.get("cierre") or {}
    narr = narracion_de(g)
    if not narr or [a for a, _ in narr] != [1, 2, 3] or not all(t for _, t in narr):
        return ["%s «narracion»: 3 entradas {acto: 1|2|3, texto} con el texto corrido de cada acto (se escribe ANTES de "
                "repartirlo en escenas; cada escena toma un tramo sin cambiar una palabra)" % cod]
    actos = [acto_de(e, i) for i, e in enumerate(escenas, 1)]
    for ac, texto in (narr if escenas else []):
        voces = [e.get("texto") or "" for e, a in zip(escenas, actos) if a == ac]
        if ac == 3:
            voces.append(cierre.get("texto") or "")
        esperado, dado = plano_voz(" ".join(voces)), plano_voz(texto)
        if esperado != dado:
            k = next((j for j, (x, y) in enumerate(zip(esperado, dado)) if x != y), min(len(esperado), len(dado)))
            f.append("%s acto %d: la narración no es la suma de las voces de sus escenas%s; difieren desde «…%s» (narración) frente a "
                     "«…%s» (voces): reparte el texto tal cual o corrige la narración" % (cod, ac, " y el cierre" if ac == 3 else "",
                                                                                        dado[max(0, k - 20):k + 25], esperado[max(0, k - 20):k + 25]))
    return f


def revisar_hilo_voz(g, cod="V18", conectores_min=CONECTORES_MIN_ACTO_DEF, cortes_falla=True):
    """Flujo de la voz: ≥ conectores_min conectores causales o temporales por acto, ≤ 1 escena que abre con una
    atribución, dos escenas seguidas que no abren igual y ≤ 6.5 cortes por minuto (falla en /historia; en /video, cuyo
    ritmo cambia de escena cada pocos segundos, aviso). Sin escenas, solo los conectores."""
    f = []
    escenas, cierre = g.get("escenas") or [], g.get("cierre") or {}
    narr = narracion_de(g)
    for ac, texto in narr:
        n_c = len(CONECTORES_NARRACION.findall(sin_pausas(texto)))
        if n_c < conectores_min:
            f.append("%s acto %d: %d conector(es) causal o temporal («pero», «por eso», «entonces», «dos años después», «mientras "
                     "tanto»…); van ≥ %d: cada oración sigue de la anterior, nunca «y luego»" % (cod, ac, n_c, conectores_min))
    if not escenas:
        return f
    unidades = [sin_pausas(e.get("texto") or "").strip() for e in escenas] + [sin_pausas(cierre.get("texto") or "").strip()]
    ap = [i for i, u in enumerate(unidades[:-1], 1) if i >= 2 and APERTURA_ATRIBUIDA.match(u)]
    if len(ap) > APERTURAS_ATRIBUIDAS_MAX:
        f.append("%s %d escenas abren con una atribución («Según…», «Pero, según…»: escenas %s); va ≤ %d: la fuente en pantalla "
                 "y la voz narra" % (cod, len(ap), ", ".join(map(str, ap)), APERTURAS_ATRIBUIDAS_MAX))
    dos = [" ".join(plano_voz(u).split()[:2]) for u in unidades[:-1]]
    for i in range(1, len(dos)):
        if dos[i] and dos[i] == dos[i - 1]:
            f.append("%s escenas %d y %d abren con las mismas palabras («%s»): varía la apertura" % (cod, i, i + 1, dos[i]))
    primeras = {}
    for u in unidades[1:-1]:
        w = (plano_voz(u).split() or [""])[0]
        primeras[w] = primeras.get(w, 0) + 1
    for w, n in primeras.items():
        if n > 3 and w:
            print("AVISO %s %d escenas abren con «%s»: varía la apertura" % (cod, n, w))
    est = estimado_guion_s(g)
    cpm = (len(escenas) + 1) / max(1.0, est / 60)
    if cpm > CORTES_MAX_POR_MIN:
        msg = ("%s %.1f cortes por minuto (%d escenas más el cierre en %.0f s); van ≤ %.1f: una escena puede sostener un tramo "
               "más largo de narración" % (cod, cpm, len(escenas), est, CORTES_MAX_POR_MIN))
        if cortes_falla:
            f.append(msg)
        else:
            print("AVISO", msg)
    return f


def revisar_segun(g, cod="V18", maximo=SEGUN_MAX_DATO, por_acto_max=SEGUN_MAX_ACTO_DATO):
    """«Según» con medida: ≤ maximo en la voz, ≤ por_acto_max por acto, nunca en dos escenas seguidas, nunca la misma
    fuente dos veces en voz. Sin escenas, las unidades son los actos de la narración."""
    f = []
    escenas, cierre = g.get("escenas") or [], g.get("cierre") or {}
    narr = narracion_de(g)
    solo_narr = not escenas
    unidades = [t for _, t in narr] if solo_narr else \
        [sin_pausas(e.get("texto") or "").strip() for e in escenas] + [sin_pausas(cierre.get("texto") or "").strip()]
    actos = [acto_de(e, i) for i, e in enumerate(escenas, 1)]
    etiqueta = (lambda k: "acto %d" % (k + 1)) if solo_narr else (lambda k: "escena %d" % (k + 1))  # noqa: E731
    segs = [len(RE_SEGUN.findall(u)) for u in unidades]
    if sum(segs) > maximo:
        f.append("%s %d «según» en la voz; van ≤ %d: lo corroborado se narra llano con la fuente en pantalla; varía con una "
                 "aposición («AMSA, la autoridad del lago, …») o el verbo de la fuente («el tribunal calificó…»)" % (cod, sum(segs), maximo))
    por_acto = {}
    for k, n in enumerate(segs):
        ac = (k + 1) if solo_narr else (actos[k] if k < len(actos) else 3)
        por_acto[ac] = por_acto.get(ac, 0) + n
    for ac, n in sorted(por_acto.items(), key=lambda kv: str(kv[0])):
        if n > por_acto_max:
            f.append("%s acto %s: %d «según»; van ≤ %d por acto" % (cod, ac, n, por_acto_max))
    if not solo_narr:
        for i in range(1, len(segs)):
            if segs[i - 1] and segs[i]:
                f.append("%s escenas %d y %d: «según» en dos escenas seguidas; la segunda fuente va solo en pantalla" % (cod, i, i + 1))
    fuentes_voz = {}
    for k, u in enumerate(unidades):
        for m in RE_SEGUN_FUENTE.finditer(u):
            fuentes_voz.setdefault(_plano(m.group(1)), []).append(etiqueta(k))
    for fu, ns in fuentes_voz.items():
        if len(ns) > 1:
            f.append("%s «según %s» %d veces en voz (%s): la segunda vez va solo en pantalla" % (cod, fu, len(ns), ", ".join(ns)))
    return f


def hilo_referencias(escenas, cod="V18"):
    """Cada «esos 40 niños», «ese alimento», «esa línea» tiene su antecedente en lo que ya se oyó o se leyó antes: la cifra
    y la palabra salen en una escena anterior (voz, pantalla, línea, titular, golpe) o antes en la misma voz."""
    f, dicho = [], ""
    llano = lambda t: _plano(re.sub(r"\{([\d.,]+):\w+\}", r"\1", t or ""))  # noqa: E731
    for i, e in enumerate(escenas, 1):
        voz = e.get("texto") or ""
        for m in RE_DEMOSTRATIVO.finditer(voz):
            num, pal = m.group(2), m.group(3).lower()
            if pal in HILO_LIBRES or _plano(pal) in HILO_LIBRES:
                continue
            antes = dicho + " " + llano(voz[:m.start()])
            raiz = _plano(pal[:-1] if pal.endswith("s") and len(pal) > 4 else pal)
            falta = [x for x, ok in ((num, not num or re.search(r"\b%s\b" % re.escape(llano(num)), antes)),
                                     (pal, re.search(r"\b%s" % re.escape(raiz), antes))) if x and not ok]
            if falta:
                f.append("%s escena %d: «%s» apunta a algo que no se dijo antes (%s no sale en ninguna escena "
                         "anterior): di qué es aquí o cámbialo; si cambiaste el gancho u otra escena, relee el hilo "
                         "entero" % (cod, i, m.group(0), " ni ".join("«%s»" % x for x in falta)))
        dicho += " " + llano(" ".join(str(e.get(k) or "") for k in ("pantalla", "linea", "titular", "golpe", "titulo", "texto")))
    return f


def revisar_actos(g):
    """V17 /video: cada escena lleva su `acto` (1–3) y no baja; el gancho es del 1, y los actos 1, 2 y 3 tienen escenas
    propias (el cierre cierra el 3)."""
    f, escenas = [], g.get("escenas") or []
    actos = [acto_de(e, i) for i, e in enumerate(escenas, 1)]
    malos = [i for i, a in enumerate(actos, 1) if a not in (1, 2, 3)]
    if malos:
        return ["V17 escenas %s sin «acto» (1, 2 o 3: planteamiento, nudo, desenlace)" % ", ".join(map(str, malos))]
    if any(b < a for a, b in zip(actos, actos[1:])):
        f.append("V17 los actos no bajan: %s" % actos)
    if not {2, 3} <= set(actos[1:]):
        f.append("V17 los actos 2 y 3 llevan al menos una escena cada uno (el cierre no basta para el 3)")
    return f


def unir_secuencia(voces):
    """El prompt de una secuencia: las voces seguidas, cada una con su puntuación final. Una voz que termina en coma o
    punto y coma sigue de corrido con la siguiente (sin «,.», m031), y esa empieza en minúscula salvo un nombre propio."""
    out = ""
    for p in voces:
        p = p.strip()
        if not out:
            out = p
        elif out.endswith((",", ";")):
            primera = p.split(" ", 1)[0]
            if primera[:1].isupper() and primera.lower() in STOP | {"pero", "por", "entonces", "aun", "así", "y", "e", "o", "que", "porque", "cuando", "mientras", "ese", "esa", "eso"}:
                p = p[:1].lower() + p[1:]
            out += " " + p
        else:
            out += " " + p
        if out.endswith(":"):   # m093: una voz que termina en «dijo esto:» sigue de corrido (sin «:.» en el prompt)
            continue
        if not out.endswith((".", "?", "!", "…", ">", ",", ";")):
            out += "."
    return out[:-1] + "." if out.endswith((",", ";", ":")) else out


def secuencias_por_defecto(g, rompe=None, sueltas=()):
    """Las secuencias de voz cuando el guion no las trae: tramos de escenas consecutivas del mismo acto, de 2 a
    SECUENCIA_MAX, que se cortan donde `rompe(e)` (un giro o un rótulo en /historia); el gancho, el cierre y los tipos
    de `sueltas` (la adivina, con su pausa) van solos."""
    es = g.get("escenas") or []
    tramos, actual = [], []
    for i, e in enumerate(es, 1):
        if i == 1:
            continue
        if e.get("tipo") in sueltas:
            if actual:
                tramos.append(actual)
            actual = []
            continue
        corta = not actual or acto_de(e, i) != acto_de(es[actual[-1] - 1], actual[-1]) or (rompe and rompe(e))
        if corta and actual:
            tramos.append(actual)
            actual = []
        actual.append(i)
    if actual:
        tramos.append(actual)
    out = []
    for t in tramos:
        while len(t) > SECUENCIA_MAX:
            corte = SECUENCIA_MAX if len(t) - SECUENCIA_MAX != 1 else SECUENCIA_MAX - 1
            out.append(t[:corte])
            t = t[corte:]
        if len(t) >= 2:
            out.append(t)
    return out


def narracion_corrida(g, loc=None):
    """[(acto, texto)]: la voz de corrido por acto, en palabras (locucion.json) si ya pasó el gate; si no, guion.narracion.
    Ordena por acto (el gancho es del 1, el cierre del 3) y, dentro, por escena."""
    es = g.get("escenas") or []
    if loc and es:
        por_acto = {}
        for L in sorted(loc["escenas"], key=lambda x: x["n"]):
            ac = acto_de(es[L["n"] - 1], L["n"]) if L["n"] - 1 < len(es) else 3
            por_acto.setdefault(ac if ac in (1, 2, 3) else 2, []).append(L["voz"])
        return [(ac, " ".join(por_acto[ac])) for ac in sorted(por_acto)]
    return narracion_de(g)


def lineas_oyente(g, loc, pantalla_de):
    """El digesto del oyente ingenuo: primero la narración de corrido (para oírla como un documental, sin pantalla) y
    luego, por escena, lo que se lee (pantalla_de(e)) y lo que dice la voz. Sin fuentes, sin ids, sin datos de más."""
    es = g.get("escenas") or []
    out = ["# Lo que se oye y se lee, en orden (%d escenas + cierre, ≈ %.0f s)" % (len(es), loc["estimado_s"]), "",
           "## La narración de corrido (óyela primero, de principio a fin, sin pantalla)", ""]
    out += ["%s" % t for _, t in narracion_corrida(g, loc)]
    out += ["", "## Escena por escena (lo que se lee en pantalla y lo que dice la voz)", ""]
    for L in loc["escenas"]:
        e = es[L["n"] - 1] if L["n"] - 1 < len(es) else dict(g.get("cierre") or {}, tipo="cierre")
        pant = pantalla_de(e)
        out += ["E%d · %s%s" % (L["n"], L["tipo"], " · PANTALLA: %s" % pant if pant else ""), "   VOZ: %s" % L["voz"]]
    return out


def pantalla_video(e, tarjetas):
    """Lo que se LEE en una escena de /video (sin ids ni fuentes): el golpe y el titular de su tarjeta."""
    t = e.get("tipo")
    if t == "gancho":
        partes = [e.get("pantalla"), e.get("linea"), (e.get("visual_datos") or {}).get("etiqueta")]
    elif t in CON_TUIT or t == "escala":
        tj = tarjetas.get(e.get("tuit")) or {}
        tit = (tj.get("datos") or {}).get("titular") or tj.get("titular")
        partes = [e.get("golpe"), (tj.get("datos") or {}).get("kicker"), " ".join(tit) if isinstance(tit, list) else tit, e.get("etiqueta")]
    elif t == "explica":
        partes = [e.get("titulo")] + [str(p) for p in e.get("pasos") or []]
    elif t == "cierre":
        partes = list(e.get("resumen") or []) + [e.get("final")]
    else:   # golpe, definicion, adivina
        partes = [e.get("pantalla"), e.get("linea"), e.get("termino"), e.get("definicion"), e.get("pregunta")] + list(e.get("opciones") or [])
    return " · ".join(str(x).strip() for x in partes if x and str(x).strip())


def revisar_narracion_video(g, st):
    """V17 (actos y reparto literal) + V18 (conectores por acto, aperturas, cortes, referencias y «según») de /video."""
    conectores = CONECTORES_MIN_ACTO.get(st.get("duracion"), CONECTORES_MIN_ACTO_DEF)
    f = revisar_reparto(g) + revisar_hilo_voz(g, conectores_min=conectores, cortes_falla=False) + revisar_segun(g)
    if g.get("escenas"):
        f = revisar_actos(g) + f + hilo_referencias(g["escenas"])
    return f


def cmd_narracion(a):
    """Mide la narración de corrido (guion.narracion) ANTES de repartirla: palabras, segundos, conectores y «según» por
    acto; --check falla con V17–V18 sobre la narración sola (sin escenas)."""
    trabajo = os.path.abspath(a.trabajo)
    st = estado(trabajo)
    g = leer(os.path.join(trabajo, "guion.json"))
    narr = narracion_de(g)
    if not narr:
        return falla("guion.json sin «narracion»: escribe primero [{acto: 1, texto}, {acto: 2, texto}, {acto: 3, texto}]")
    total_p, total_s = 0, 0.0
    for ac, t in narr:
        pal, seg = palabras(t), len(sin_pausas(NE.convertir(t)[1])) / CPS
        con = CONECTORES_NARRACION.findall(sin_pausas(t))
        total_p, total_s = total_p + pal, total_s + seg
        print("acto %s · %d palabras · %.0f s · %d conector(es)%s · %d «según»"
              % (ac, pal, seg, len(con), (" (%s)" % ", ".join(c.lower() for c in con[:6])) if con else "", len(RE_SEGUN.findall(t))))
    dur = DURACIONES[st["duracion"]]
    print("total %d palabras · %.0f s de voz · «%s» pide ≈ %d s con las colas" % (total_p, total_s, st["duracion"], dur["s"]))
    if not getattr(a, "check", False):
        return 0
    f = revisar_reparto(dict(g, escenas=[])) + revisar_hilo_voz(dict(g, escenas=[]), conectores_min=CONECTORES_MIN_ACTO.get(
        st["duracion"], CONECTORES_MIN_ACTO_DEF)) + revisar_segun(dict(g, escenas=[]))
    for x in f:
        print("FALLA", x)
    print("narracion %s" % ("ok" if not f else "con %d falla(s)" % len(f)))
    return 1 if f else 0


def cmd_oyente(a):
    """El digesto del oyente ingenuo de /video (lo que se oye y se lee, en orden): necesita locucion.json."""
    trabajo = os.path.abspath(a.trabajo)
    ruta = os.path.join(trabajo, "locucion.json")
    if not os.path.exists(ruta):
        return falla("falta locucion.json: corre python3 scripts/video.py guion %s --check" % rel(trabajo))
    st = estado(trabajo)
    tarjetas = {t["n"]: t for t in st["tarjetas"]}
    print("\n".join(lineas_oyente(leer(os.path.join(trabajo, "guion.json")), leer(ruta), lambda e: pantalla_video(e, tarjetas))))
    return 0


def _avisos_de_voz_al_salir():
    for x in NE.siglas_sin_lectura():
        print("AVISO", x)


# m839: numeros_es ya anotaba las siglas sin lectura y nadie las imprimía (AMSCLAE costó una retoma de 171 créditos).
# Todos los flujos de video importan este módulo: al terminar un `guion --check` (o `ganchos --check`) se dicen como AVISO
if len(sys.argv) > 2 and sys.argv[1] in ("guion", "ganchos") and "--check" in sys.argv:
    import atexit
    atexit.register(_avisos_de_voz_al_salir)


def cola_de(tipo, secuencia, secuencia_siguiente):
    """El aire tras la voz de una escena: el del cierre; dentro de una secuencia de voz (la siguiente es de la misma),
    solo la transición; si no, COLA."""
    if tipo == "cierre":
        return COLA_CIERRE
    if secuencia and secuencia == secuencia_siguiente:
        return COLA_SEGUIDA
    return COLA


# ---------- ganchos (candidatos del agente video-gancho → elección del crítico → escena 1) ----------
def revisar_gancho(e, st, valores, cifras, titulares, e2=None):
    """Todas las reglas de una escena gancho suelta (candidato): R1 en silencio, voz en palabras (V3), presupuesto (V4),
    respaldo (V2), verbo, pantalla dicha, gancho en 3 s y R2–R10 → (fallas, avisos, voz en palabras)."""
    f = []
    for campo, maxp, maxc in (("pantalla", PANTALLA_PALABRAS, PANTALLA_CARACTERES), ("linea", LINEA_PALABRAS, LINEA_CARACTERES)):
        v = (e.get(campo) or "").strip()
        if not v or palabras(v) > maxp or len(v) > maxc:
            f.append("R1 «%s» de 1–%d palabras y ≤ %d caracteres (se lee en silencio)" % (campo, maxp, maxc))
    texto = e.get("texto") or ""
    f += ["V9 " + x for x in pausas_mal_puestas(texto)]
    NE.AVISOS.clear()
    try:
        segs = letras_sueltas(NE.segmentos(texto))   # m310
    except ValueError as ex:
        return f + ["V3 %s" % ex], [], ""
    f += ["V3 %s" % x for x in NE.AVISOS]
    NE.AVISOS.clear()
    for s_ in segs:
        s_["p"], s_["v"] = sin_pausas(s_["p"]), sin_pausas(s_["v"])
    segs[0]["v"] = segs[0]["v"].lstrip()
    mayuscula_inicial(segs)
    voz_p, voz = "".join(s_["p"] for s_ in segs).strip(), "".join(s_["v"] for s_ in segs).strip()
    if not CARACTERES["gancho"][0] <= len(voz) <= CARACTERES["gancho"][1]:
        f.append("V4 %d caracteres de voz (rango %d–%d)" % (len(voz), *CARACTERES["gancho"]))
    oraciones = [o for o in re.split(r"(?<=[.?!…])\s+", voz) if o]
    if oraciones and len(oraciones[0]) / CPS > GANCHO_ORACION_S:
        f.append("V9 la primera oración dura %.1f s estimados (máximo %.0f s): «%s»" % (len(oraciones[0]) / CPS, GANCHO_ORACION_S, oraciones[0]))
    if len(voz) / CPS > GANCHO_VOZ_S:
        f.append("V9 la voz dura %.1f s estimados (máximo %.1f s)" % (len(voz) / CPS, GANCHO_VOZ_S))
    extra = []
    if e.get("calculo"):
        r, motivo = resolver_calculo(e["calculo"], cifras, valores)
        if motivo:
            f.append("V9 calculo «%s» %s" % (e["calculo"], motivo))
        elif not escribe_numero(r, [e.get("pantalla"), e.get("linea"), voz_p]):
            f.append("V9 calculo %s da %.4g y el gancho no escribe ese número" % (e["calculo"], r))
        else:
            extra.append(r)
    vis, vf = visual_del_gancho(e, cifras, valores)
    f += vf
    extra += [x for x in vis["numeros"] if x is not None]
    vals = valores + [(round(float(x), 6), 1.0) for x in extra]
    sin = VM.sueltos(exentar_de_cada(voz_p, vals), vals, titulares)
    if sin:
        f.append("V2 números de la voz sin respaldo en datos.json: %s" % ", ".join(map(str, sin)))
    for campo in ("pantalla", "linea"):
        sin = sin_respaldo(e.get(campo) or "", valores, extra)
        if sin:
            f.append("V2 %s «%s» con un número sin respaldo: %s" % (campo, e.get(campo), ", ".join(map(str, sin))))
    faltan = palabras_no_dichas(" ".join(filter(None, (e.get("pantalla"), e.get("linea")))), voz)
    if faltan:
        f.append("V9 la voz no dice «%s», que está en pantalla" % "», «".join(faltan))
    motivo = falta_verbo(e)
    if motivo:
        f.append("V9 " + motivo)
    if e.get("icono") and e["icono"] not in (iconos_catalogo() or {}):
        f.append("V1 icono «%s» no está en design/iconos/catalogo.json" % e["icono"])
    rf, ra = reglas_gancho(e, voz_p, {"cifras": cifras, "valores": valores, "anio": ANIO, "visual": vis,
                                      "recientes": st.get("ganchos_recientes"), "e2": e2})
    if e.get("id") == GANCHO_USUARIO or e.get("dictado_por_usuario"):
        rf, ra = dictado_por_usuario(rf, ra)
    return f + rf, ra, voz


def dictado_por_usuario(fallas, avisos):
    """m037: el gancho que dicta el usuario no lo bloquean R3 (abrir con contexto, «En Guatemala…») ni R14 (sujeto
    reconocible): quedan de aviso."""
    suyo = ("R3 ", "R14 ")
    return ([x for x in fallas if not x.startswith(suyo)],
            avisos + ["%s (dictado por el usuario: aviso)" % x for x in fallas if x.startswith(suyo)])


def cmd_ganchos(a):
    """ganchos.json: --check (4–5 candidatos de familias distintas, cada uno con R1–R10) · --usar [ID] (el elegido del
    crítico, de seleccion.json si no se da ID, pasa a la escena 1 de guion.json; el segundo queda para la versión B)."""
    trabajo = os.path.abspath(a.trabajo)
    st = estado(trabajo)
    ruta = os.path.join(trabajo, "ganchos.json")
    try:
        G = leer(ruta)
    except (OSError, ValueError) as e:
        return falla("ganchos.json ilegible: %s" % e)
    cands = G.get("candidatos") or []
    valores, titulares, cifras = valores_respaldo(st["hilo"])
    valores = con_puestos(valores, st)
    fallas, por_id = [], {}
    if not CANDIDATOS[0] <= len(cands) <= CANDIDATOS[1] or (len(cands) == CANDIDATOS[1] and not any(c.get("id") == GANCHO_USUARIO for c in cands)):
        fallas.append("G %d candidatos; van 5 de familias distintas (+ «%s», el que dicta el usuario)" % (len(cands), GANCHO_USUARIO))
    # familias distintas hasta donde alcanza el catálogo: con la rotación (R9), un flujo puede quedarse con 2 familias para
    # 5 candidatos; entonces se repite familia, pero nunca la opción entera (pantalla, línea y voz). El del usuario no cuenta.
    propios = [c for c in cands if c.get("id") != GANCHO_USUARIO]
    fams = [c.get("familia") for c in propios]
    libres = [f for f in FAMILIAS if f not in ((st.get("ganchos_recientes") or {}).get("familias") or [])]
    if len(set(fams)) < min(len(fams), max(len(libres), 1)):
        fallas.append("G familias repetidas (%s) con familias libres (%s): cada candidato prueba un mecanismo distinto"
                      % (", ".join(map(str, fams)), ", ".join(f for f in libres if f not in fams) or "—"))
    voces = [texto_llano(" ".join(filter(None, (c.get("pantalla"), c.get("linea"), c.get("texto"))))) for c in cands]
    if len(set(voces)) < len(voces):
        fallas.append("G opciones repetidas (misma pantalla, línea y voz): cada una tiene que ser distinta para que el usuario elija")
    # R16–R18 la apertura: las opciones abren distinto, una pregunta abierta lleva su respuesta verificada y lo que
    # repetiría en el feed se avisa (R17 nunca tumba el gate: el usuario elige). Lo empezado antes conserva sus reglas
    f_ap, av_ap, info_ap = reglas_apertura(cands, (st.get("ganchos_recientes") or {}).get("aperturas") or [],
                                           respaldo_respuesta(trabajo, st, cifras), G.get("sin_pregunta"))
    if aperturas_rigen(st):
        fallas += f_ap
    if fotos_trabajo(trabajo) and "foto" in VISUALES and not any(c.get("visual") == "foto" for c in propios):
        fallas.append("G hay fotos verificadas en fotos/ (video.py fotos) y ningún candidato abre con una: al menos uno con "
                      "visual «foto» (m055: la foto a sangre pierde un tercio menos en el primer segundo)")
    if sum(1 for c in cands if (c.get("visual") or "cifra") != "cifra") < CANDIDATOS_CON_VISUAL:
        fallas.append("G al menos %d candidatos con un visual que no sea la cifra sola (llenado, pareja, figuras o lugar)" % CANDIDATOS_CON_VISUAL)
    for k, c in enumerate(cands, 1):
        cid = c.get("id") or "g%d" % k
        if cid in por_id:
            fallas.append("G id «%s» repetido" % cid)
        por_id[cid] = c
        f, av, voz = revisar_gancho(c, st, valores, cifras, titulares)
        pr = (c.get("promesa_sugerida") or "").strip()
        if not 10 <= len(pr) <= 80 or PROMESA_CONECTOR.match(pr) or META_PROMESA.search(pr):
            f.append("promesa_sugerida de 10–80 caracteres, oración propia, sin conector suelto ni anuncio del video "
                     "(«al final», «vas a ver», «quédate»: P2)")
        if c.get("forma_sugerida") not in PROMESA_FORMAS:
            f.append("forma_sugerida «%s»: una de %s (referencias/promesas.md)" % (c.get("forma_sugerida"), "|".join(PROMESA_FORMAS)))
        if not (c.get("por_que") or "").strip():
            f.append("falta «por_que» (mecanismo y evidencia en una línea)")
        print("%-3s %-10s %-8s %-12s %-24s · %s%s" % (cid, c.get("familia"), c.get("visual") or "cifra",
                                                     (info_ap.get(cid) or {}).get("apertura") or "—", (c.get("pantalla") or "")[:24], voz,
                                                     "" if f else "  ✓"))
        fallas += ["%s: %s" % (cid, x) for x in f]
        for x in av:
            print("AVISO %s: %s" % (cid, x))
    for x in av_ap:
        print("AVISO %s" % x)
    ruta_sel = os.path.join(trabajo, "seleccion.json")
    if getattr(a, "opciones", False):
        sel = leer(ruta_sel) if os.path.exists(ruta_sel) else {}
        rec = sel.get("recomendado") or sel.get("ganador")
        pts = sel.get("puntajes") or {}
        orden = sorted(cands, key=lambda c: (c.get("id") != rec, -sum(v for v in (pts.get(c.get("id")) or {}).values()
                                                                        if isinstance(v, (int, float)))))
        print("OPCIONES DE GANCHO (el usuario elige; recomendado del crítico: %s)" % (rec or "—"))
        for k, c in enumerate(orden, 1):
            ia = info_ap.get(c.get("id")) or {}
            print("%d. %s%s · %s/%s · abre: %s%s · pantalla «%s» · línea «%s» · voz «%s»" % (
                k, c.get("id"), " (recomendado)" if c.get("id") == rec else "", c.get("familia"), c.get("visual") or "cifra",
                AP.ROTULO.get(ia.get("apertura"), "—"), " (REPITE: %s)" % ia["repite"] if ia.get("repite") else "",
                c.get("pantalla") or "", c.get("linea") or "", c.get("texto") or ""))
        if sel.get("por_que"):
            print("por qué el crítico recomienda %s: %s" % (rec, sel["por_que"]))
        for x in fallas:
            print("FALLA", x)
        return 1 if fallas else 0
    if getattr(a, "elegir", None):
        if fallas:
            for x in fallas:
                print("FALLA", x)
            return falla("ganchos.json no pasa el gate: no se elige un candidato que no cumple las reglas")
        if a.elegir not in por_id:
            return falla("--elegir: «%s» no es un candidato de ganchos.json (%s)" % (a.elegir, ", ".join(por_id)))
        sel = leer(ruta_sel) if os.path.exists(ruta_sel) else {}
        rec = sel.get("recomendado") or sel.get("ganador")
        otro = rec if rec and rec != a.elegir else sel.get("segundo")
        if otro == a.elegir or otro not in por_id:
            otro = next((i for i in por_id if i != a.elegir and por_id[i].get("familia") != por_id[a.elegir].get("familia")),
                        next(i for i in por_id if i != a.elegir))
        sel.update(recomendado=rec, ganador=a.elegir, segundo=otro, elegido_por="usuario")
        escribir(ruta_sel, sel)
        print("→ el usuario elige %s (%s · «%s»); recomendado del crítico: %s; segundo para la versión B: %s · %s"
              % (a.elegir, por_id[a.elegir].get("familia"), por_id[a.elegir].get("pantalla"), rec or "—", otro, rel(ruta_sel)))
        if (info_ap.get(a.elegir) or {}).get("repite"):
            print("AVISO R17 el gancho elegido abre con %s: %s en el feed" % (AP.ROTULO.get(info_ap[a.elegir]["apertura"]), info_ap[a.elegir]["repite"]))
        return 0
    if a.usar is not None:
        if fallas:
            for x in fallas:
                print("FALLA", x)
            return falla("ganchos.json no pasa el gate: no se elige un candidato que no cumple las reglas")
        sel = leer(os.path.join(trabajo, "seleccion.json")) if not a.usar and os.path.exists(os.path.join(trabajo, "seleccion.json")) else {}
        gan, seg = a.usar or sel.get("ganador"), a.segundo or sel.get("segundo")
        if gan not in por_id or (seg and seg not in por_id) or gan == seg:
            return falla("--usar: el ganador «%s» y el segundo «%s» deben ser ids distintos de ganchos.json (o estar en "
                         "seleccion.json)" % (gan, seg))
        sel = leer(ruta_sel) if os.path.exists(ruta_sel) else {}
        # quién eligió: el usuario dictó el suyo (propio), eligió una opción (`ganchos --elegir`, o `--usar ID` a pedido
        # suyo) o corrió con `auto` y quedó el ganador del crítico (`--usar` sin ID y sin --elegir antes); --por lo fija
        recomendado = sel.get("recomendado") or (sel.get("ganador") if sel.get("elegido_por") != "usuario" else None)
        por = getattr(a, "por", None) or ("propio" if gan == GANCHO_USUARIO else
                                          "usuario" if a.usar or (sel.get("elegido_por") == "usuario" and sel.get("ganador") == gan) else "critico")
        G["elegido"], G["segundo"] = gan, seg
        G["elegido_por"], G["recomendado"] = por, recomendado
        escribir(ruta, G)
        escena = {"tipo": "gancho", **{k: por_id[gan][k] for k in CAMPOS_GANCHO if por_id[gan].get(k) is not None},
                  "texto": por_id[gan]["texto"]}
        if gan == GANCHO_USUARIO:
            escena["dictado_por_usuario"] = True
        # m032: la foto que el crítico sugirió en la selección para este candidato (/historia: visual foto)
        foto = (sel.get("foto_sugerida") or {}).get(gan)
        if foto and isinstance(escena.get("visual_datos"), dict) and "foto" in escena["visual_datos"]:
            escena["visual_datos"] = dict(escena["visual_datos"], foto=foto)
            print("→ foto sugerida por el crítico para %s: %s (repasa guion --check: H12)" % (gan, foto))
        # m044: un arreglo del crítico que --usar no puede aplicar solo (texto libre) no se pierde en silencio
        for x in sel.get("faltas") or []:
            if x.get("candidato") == gan:
                print("AVISO el crítico dejó a %s un arreglo sin aplicar (%s): %s → %s" % (gan, x.get("regla"), x.get("problema"), x.get("arreglo")))
        rg = os.path.join(trabajo, "guion.json")
        guion = leer(rg) if os.path.exists(rg) else {"escenas": []}
        esc = guion.get("escenas") or []
        if esc and esc[0].get("tipo") == "gancho":
            if len(esc) > 1 and texto_llano(esc[0].get("texto")) != texto_llano(escena.get("texto")):
                print("AVISO el guion ya tenía otro gancho: relee el hilo desde la escena 2 (lo que apuntaba al gancho "
                      "anterior queda colgado) y vuelve a pasar la crítica antes de grabar")
            esc[0] = escena
        else:
            esc.insert(0, escena)
        guion["escenas"] = esc
        previa = guion.get("gancho") if isinstance(guion.get("gancho"), dict) else {}
        guion["gancho"] = {k: v for k, v in (("id", gan), ("elegido_por", por), ("recomendado", recomendado)) if v}
        if (info_ap.get(gan) or {}).get("abierta") and isinstance(por_id[gan].get("respuesta"), dict):   # R18: lo que el video tiene que pagar
            r_prev = previa.get("respuesta") if previa.get("id") == gan and isinstance(previa.get("respuesta"), dict) else {}
            guion["gancho"]["respuesta"] = {**{k: r_prev[k] for k in ("pista_en", "pago_en") if k in r_prev},
                                            **{k: por_id[gan]["respuesta"][k] for k in ("dato", "texto") if k in por_id[gan]["respuesta"]}}
            print("→ el gancho abre una pregunta: el guion la paga (gancho.respuesta: pista_en = %d, pago_en en el último tercio; R18)"
                  % RESPUESTA_PISTA_EN)
        if (info_ap.get(gan) or {}).get("repite"):
            print("AVISO R17 el gancho elegido abre con %s: %s en el feed" % (AP.ROTULO.get(info_ap[gan]["apertura"]), info_ap[gan]["repite"]))
        escribir(rg, guion)
        print("→ escena 1 = %s (%s · %s); segundo para la versión B: %s · elegido por: %s%s · %s" % (
            gan, por_id[gan]["familia"], por_id[gan].get("visual") or "cifra", seg or "—", por,
            " (el crítico recomendaba %s)" % recomendado if recomendado and recomendado != gan else "", rel(rg)))
        return 0
    for x in fallas:
        print("FALLA", x)
    if fallas:
        return 1
    print("→ %s · %d candidatos · R1–R18 ok · aperturas: %s" % (rel(ruta), len(cands), ", ".join(
        dict.fromkeys(i["apertura"] for i in info_ap.values() if i.get("apertura")))))
    return 0


def leer_cambios(texto):
    """--cambios de probar y aplicar: JSON en línea o archivo; un dict suelto vale como lista de uno."""
    cambios = json.loads(texto) if texto.lstrip()[:1] in "[{" else leer(texto)
    return [cambios] if isinstance(cambios, dict) else cambios


def insertar_escena(g, c):
    """m108: inserta una escena nueva como la N (2 … cierre) en guion.json, en memoria: su texto entra en la narración de
    corrido justo después de `despues_de` (literal), las escenas N… corren un lugar (también promesa.pago y bisagra.en/pago)
    y la secuencia de voz que la escena parte deja de serlo (sus escenas conservan su voz suelta). → (0, "") · (1|2, FALLA)."""
    es, n, nueva = g.get("escenas") or [], c.get("insertar"), c.get("escena")
    if not isinstance(n, int) or not 2 <= n <= len(es) + 1 or not isinstance(nueva, dict) or not (nueva.get("texto") or "").strip():
        return 2, ("FALLA insertar: da {insertar: N (2–%d), escena: {tipo, texto, …}, despues_de: \"frase literal de la "
                   "narración\"}" % (len(es) + 1))
    ancla = (c.get("despues_de") or "").strip()
    if g.get("narracion"):
        if not ancla:
            return 2, "FALLA insertar %d: falta despues_de (la frase de la narración tras la que entra el texto)" % n
        parte = next((p for p in g["narracion"] if ancla in p.get("texto", "")), None)
        if parte is None:
            return 1, "FALLA insertar %d: «%s…» no está literal en guion.narracion" % (n, ancla[:50])
        i = parte["texto"].index(ancla) + len(ancla)
        parte["texto"] = (parte["texto"][:i].rstrip() + " " + nueva["texto"].strip() + " " + parte["texto"][i:].lstrip()).strip()
    es.insert(n - 1, nueva)
    corre = lambda x: x + 1 if isinstance(x, int) and x >= n else x   # noqa: E731
    secs = []
    for s in g.get("secuencias") or []:
        if n - 1 in s and n in s:   # la nueva cae dentro: la secuencia se rompe
            continue
        secs.append([corre(x) for x in s])
    if "secuencias" in g:
        g["secuencias"] = secs
    for clave, campos in (("promesa", ("pago",)), ("bisagra", ("en", "pago"))):
        for k in campos:
            if isinstance(g.get(clave), dict) and k in g[clave]:
                g[clave][k] = corre(g[clave][k])
    return 0, ""


AUDIO_POR_ESCENA = ("voz_%d.mp3", "voz_%d_r.mp3", "palabras_%d.json", "escucha_%d.json", "escucha_%d.wav")


def renumerar_audio(trabajo, insertadas):
    """m108: tras `aplicar` con escenas insertadas (en orden), corre los audios de las escenas N… (AUDIO_POR_ESCENA, el
    cierre incluido), escucha.json y creditos.json, y rehace audio/secuencias.json contra locucion.json: la secuencia que
    la escena nueva partió va a audio/_previo/ con su voz_sec; las demás toman su número nuevo. Las voces se conservan."""
    audio = os.path.join(trabajo, "audio")
    if not insertadas or not os.path.isdir(audio):
        return
    previo = os.path.join(audio, "_previo")
    ruta_sec = os.path.join(audio, "secuencias.json")
    reg = leer(ruta_sec) if os.path.exists(ruta_sec) else {}
    for n in insertadas:
        nums = sorted({int(m.group(1)) for f in os.listdir(audio) for m in [re.match(r"(?:voz|palabras|escucha)_(\d+)(?:_r)?\.", f)] if m}, reverse=True)
        for m in (x for x in nums if x >= n):
            for pat in AUDIO_POR_ESCENA:
                src = os.path.join(audio, pat % m)
                if os.path.exists(src):
                    os.replace(src, os.path.join(audio, pat % (m + 1)))
        ruta_esc = os.path.join(audio, "escucha.json")
        if os.path.exists(ruta_esc):
            esc = leer(ruta_esc)
            if isinstance(esc.get("escenas"), dict):
                esc["escenas"] = {str(int(k) + 1 if int(k) >= n else int(k)): v for k, v in esc["escenas"].items()}
                escribir(ruta_esc, esc)
        ruta_cred = os.path.join(audio, "creditos.json")
        if os.path.exists(ruta_cred):
            cred = leer(ruta_cred)
            for x in (cred.get("generaciones") or {}).values():
                if isinstance(x.get("n"), int) and x["n"] >= n:
                    x["n"] += 1
            escribir(ruta_cred, cred)
        for k, v in list(reg.items()):
            if n - 1 in v["escenas"] and n in v["escenas"]:
                v["roto"] = True
            v["escenas"] = [x + 1 if x >= n else x for x in v["escenas"]]
    rehacer_secuencias(trabajo, reg)
    print("renumerar_audio: escenas %s insertadas; audios corridos%s" % (", ".join(map(str, insertadas)),
          " · secuencias rotas en audio/_previo/" if os.path.isdir(previo) else ""))


def rehacer_secuencias(trabajo, reg):
    """audio/secuencias.json con las `escenas` de cada secuencia ya corridas: cada secuencia viva toma el número que le da
    locucion.json (por sus escenas); la rota (`roto`), o sin par, va a audio/_previo/ con su voz_sec, sin pisar lo que ya
    había ahí (una inserción anterior: el temario de una parte 1)."""
    audio = os.path.join(trabajo, "audio")
    previo, ruta_sec = os.path.join(audio, "_previo"), os.path.join(audio, "secuencias.json")
    loc = leer(os.path.join(trabajo, "locucion.json")) if os.path.exists(os.path.join(trabajo, "locucion.json")) else {}
    k_de = {tuple(s["escenas"]): s["k"] for s in loc.get("secuencias") or []}
    archivos = lambda k: ["voz_sec_%s.mp3" % k, "voz_sec_%s.wav" % k, "palabras_sec_%s.json" % k]  # noqa: E731
    nuevo, temporales = {}, []
    for k, v in reg.items():
        kn = None if v.pop("roto", False) else k_de.get(tuple(v["escenas"]))
        for f in archivos(k):
            src = os.path.join(audio, f)
            if not os.path.exists(src):
                continue
            if kn is None:
                os.makedirs(previo, exist_ok=True)
                dst, i = os.path.join(previo, f), 2
                while os.path.exists(dst):
                    base, ext = os.path.splitext(f)
                    dst, i = os.path.join(previo, "%s.%d%s" % (base, i, ext)), i + 1
                os.replace(src, dst)
            else:
                tmp = os.path.join(audio, "_tmp_" + f.replace("_%s." % k, "_%s." % kn))
                os.replace(src, tmp)
                temporales.append(tmp)
        if kn is not None:
            nuevo[str(kn)] = v
    for tmp in temporales:   # en dos pasos: s5→s4 no pisa la s4 que todavía no se movió
        os.replace(tmp, os.path.join(audio, os.path.basename(tmp)[5:]))
    if reg:
        escribir(ruta_sec, dict(sorted(nuevo.items(), key=lambda kv: int(kv[0]))))


def quitar_audio(trabajo, quitadas):
    """El espejo de renumerar_audio para escenas que SALEN de un guion con voz (video3d.py aplicar --eliminar): los audios
    de cada escena quitada (AUDIO_POR_ESCENA) van a audio/_quitadas/<hora>/ con su número de antes; los de las que siguen
    bajan tantas posiciones como escenas quitadas tienen antes; escucha.json y creditos.json siguen a su escena. Las
    voces se conservan: lo que queda suena igual. Las secuencias van aparte (`quitar_secuencias`, con locucion.json ya
    rehecho). → una función que lo deshace (si los gates fallan)."""
    audio = os.path.join(trabajo, "audio")
    Q = sorted(set(quitadas or []))
    if not Q or not os.path.isdir(audio):
        return lambda: None
    nuevo = lambda m: m - sum(1 for q in Q if q < m)  # noqa: E731
    destino = os.path.join(audio, "_quitadas", datetime.datetime.now().strftime("%Y%m%d-%H%M%S"))
    nums = sorted({int(m.group(1)) for f in os.listdir(audio) for m in [re.match(r"(?:voz|palabras|escucha)_(\d+)(?:_r)?\.", f)] if m})
    movidas = []
    for m in nums:   # de menor a mayor: el número al que baja cada una ya quedó libre
        for pat in AUDIO_POR_ESCENA:
            src = os.path.join(audio, pat % m)
            if not os.path.exists(src) or (m not in Q and nuevo(m) == m):
                continue
            if m in Q:
                os.makedirs(destino, exist_ok=True)
            dst = os.path.join(destino, pat % m) if m in Q else os.path.join(audio, pat % nuevo(m))
            os.replace(src, dst)
            movidas.append((src, dst))
    antes = {}
    for nombre in ("escucha.json", "creditos.json"):
        ruta = os.path.join(audio, nombre)
        if not os.path.exists(ruta):
            continue
        with open(ruta, encoding="utf-8") as f:
            antes[ruta] = f.read()
        d = json.loads(antes[ruta])
        if nombre == "escucha.json" and isinstance(d.get("escenas"), dict):
            d["escenas"] = {str(nuevo(int(k))): v for k, v in d["escenas"].items() if int(k) not in Q}
        for x in (d.get("generaciones") or {}).values() if nombre == "creditos.json" else []:
            if isinstance(x.get("n"), int) and not isinstance(x.get("n"), bool):
                x["n"] = "quitada_%d" % x["n"] if x["n"] in Q else nuevo(x["n"])
        escribir(ruta, d)

    def deshacer():
        for src, dst in reversed(movidas):
            os.replace(dst, src)
        for d in (destino, os.path.dirname(destino)):   # la carpeta de las quitadas, si quedó vacía
            if os.path.isdir(d) and not os.listdir(d):
                os.rmdir(d)
        for ruta, texto in antes.items():
            with open(ruta, "w", encoding="utf-8") as f:
                f.write(texto)
    return deshacer


def quitar_secuencias(trabajo, quitadas):
    """Tras `quitar_audio` y con locucion.json ya rehecho: en audio/secuencias.json la secuencia que perdió una escena
    queda rota (su voz_sec va a audio/_previo/) y las demás bajan sus escenas y toman su número de locucion.json."""
    ruta_sec = os.path.join(trabajo, "audio", "secuencias.json")
    Q = set(quitadas or [])
    if not Q or not os.path.exists(ruta_sec):
        return
    nuevo = lambda m: m - sum(1 for q in Q if q < m)  # noqa: E731
    reg = leer(ruta_sec)
    for v in reg.values():
        if Q & set(v["escenas"]):
            v["roto"] = True
        v["escenas"] = [nuevo(x) for x in v["escenas"] if x not in Q]
    rehacer_secuencias(trabajo, reg)


CIERRE_CAMPOS_APLICAR = ("texto", "final", "tipo", "forma", "consecuencia", "invitacion", "rotulo", "resumen")
ESCENA_COMUN = ("texto", "hechos", "acto", "rotulo", "giro", "afirma", "afirmaciones", "voz")   # sobreviven a un cambio de tipo (m128)


def aplicar_cambios(g, gan, cambios):
    """Aplica los cambios de un arreglo a guion.json (g) y ganchos.json (gan), en memoria: el mismo texto va a la
    narración de corrido, la promesa y el candidato del gancho. → (código, mensaje, escenas cambiadas): 0 ok · 1 el texto de
    antes no está literal en la narración · 2 cambio mal dado. Lo comparten probar (en una copia) y aplicar (en el TRABAJO)."""
    textos, escenas = [], set()   # (viejo, nuevo): el mismo cambio va a la narración, la promesa y el candidato del gancho
    dentro = []   # (viejo, nuevo) de la promesa o la bisagra: una frase DENTRO del texto de una escena
    gancho_tocado = False
    for c in cambios:
        if c.get("escena") == 1 and ("tipo" in c or (c.get("campo") or "texto") in CAMPOS_GANCHO):
            gancho_tocado = True
        if "insertar" in c:   # m108: {insertar: N, escena: {…, texto}, despues_de: "frase literal de la narración"}
            rc, msg = insertar_escena(g, c)
            if rc:
                return rc, msg, escenas
            escenas.add(c["insertar"])
            continue
        clave ="promesa" if "promesa" in c else "bisagra" if "bisagra" in c else None
        if clave:   # {"promesa": "…", "forma"?} · {"bisagra": "…", "forma"?, "en"?, "pago"?} (P1–P4)
            dueno = g.setdefault(clave, {})
            if dueno.get("texto") and c[clave] is not None and dueno["texto"] != c[clave]:
                dentro.append((dueno["texto"], c[clave]))   # m135: vive dentro de una escena; va después de las escenas
            if c[clave] is not None:
                dueno["texto"] = c[clave]
            dueno.update({k: c[k] for k in ("forma", "en", "pago", "pregunta") if k in c})
            continue
        if isinstance(c.get("cierre"), dict):   # m020: {"cierre": {"texto", "final", …}} cambia los campos juntos (V5)
            dueno, nuevo_c = g.setdefault("cierre", {}), c["cierre"]
            if nuevo_c.get("texto") and nuevo_c["texto"] != dueno.get("texto"):
                textos.append((dueno.get("texto"), nuevo_c["texto"]))
                escenas.add(len(g["escenas"]) + 1)
            for k, v in nuevo_c.items():   # m127: también la invitación de una parte de serie (SE9); null borra el campo
                if k not in CIERRE_CAMPOS_APLICAR:
                    return 2, "FALLA cierre.%s: aplicar cambia %s" % (k, ", ".join(CIERRE_CAMPOS_APLICAR)), escenas
                if v is None:
                    dueno.pop(k, None)
                else:
                    dueno[k] = v
            if "invitacion" in nuevo_c:
                escenas.add(len(g["escenas"]) + 1)
            continue
        n = c.get("escena")
        if "tipo" in c and "campo" not in c and isinstance(n, int) and 1 <= n <= len(g["escenas"]):
            # m128: {escena: N, tipo: "foto", foto, titular, …} rehace la escena con otro tipo: conserva lo común
            # (ESCENA_COMUN: texto, hechos, rótulo…), toma los campos dados y suelta los del tipo anterior; null borra
            viejo_e = g["escenas"][n - 1]
            nueva = {k: v for k, v in viejo_e.items() if k in ESCENA_COMUN}
            for k, v in c.items():
                if k == "escena":
                    continue
                if v is None:
                    nueva.pop(k, None)
                else:
                    nueva[k] = v
            g["escenas"][n - 1] = nueva
            if nueva.get("texto") != viejo_e.get("texto"):
                textos.append((viejo_e.get("texto"), nueva.get("texto")))
            escenas.add(n)
            continue
        cierre = "cierre" in c or n == len(g["escenas"]) + 1
        campo = c.get("campo") or "texto"
        nuevo = c.get("cierre", c.get("valor", c.get("texto")))
        borrar = "valor" in c and c["valor"] is None and campo != "texto"   # m128: {escena, campo, valor: null} quita el campo
        if (nuevo is None and not borrar) or (not cierre and not (isinstance(n, int) and 1 <= n <= len(g["escenas"]))):
            return 2, ("FALLA cambio %s: da {escena: N, texto} · {escena: N, campo, valor (null lo borra)} · {escena: N, tipo, …campos} "
                       "· {promesa} · {cierre: texto | {texto, final, invitacion, …}}" % json.dumps(c, ensure_ascii=False)), escenas
        dueno = g["cierre"] if cierre else g["escenas"][n - 1]
        if borrar:
            dueno.pop(campo, None)
            escenas.add(len(g["escenas"]) + 1 if cierre else n)
            continue
        viejo = dueno.get(campo)
        dueno[campo] = nuevo
        if cierre and campo == "texto" and isinstance(nuevo, str) and not texto_llano(nuevo).endswith(texto_llano(dueno.get("final") or "")):
            # el texto nuevo ya no termina con la frase final de antes: la final es su última oración (V5)
            dueno["final"] = [x for x in re.split(r"(?<=[.!?])\s+", nuevo.strip()) if x.strip()][-1].strip()
        if campo == "texto":
            textos.append((viejo, nuevo))
            if viejo != nuevo:
                escenas.add(len(g["escenas"]) + 1 if cierre else n)
    prom, bis = g.get("promesa") or {}, g.get("bisagra") or {}
    for viejo, nuevo in textos:
        if prom.get("texto") == viejo:
            prom["texto"] = nuevo
        if bis.get("texto") == viejo:
            bis["texto"] = nuevo
        for cand in (gan or {}).get("candidatos") or []:
            if cand.get("texto") == viejo:
                cand["texto"] = nuevo
        hallado = False
        for parte in g.get("narracion") or []:
            if viejo and viejo in parte.get("texto", ""):
                parte["texto"] = parte["texto"].replace(viejo, nuevo, 1)
                hallado = True
        if g.get("narracion") and viejo and not hallado:
            return 1, ("FALLA el texto de antes («%s…») no está literal en guion.narracion: el arreglo no se puede repartir sin "
                       "cambiar la narración de corrido" % viejo[:50]), escenas
    # m135: la promesa o la bisagra cambian la frase dentro de su escena y de la narración; si el mismo arreglo ya
    # reescribió esa escena con la frase nueva (escena + bisagra juntas), no hay nada más que reemplazar
    for viejo, nuevo in dentro:
        hallado = False
        for i, e in enumerate(g.get("escenas") or [], 1):
            if viejo in (e.get("texto") or ""):
                e["texto"] = e["texto"].replace(viejo, nuevo, 1)
                escenas.add(i)
                hallado = True
        for parte in g.get("narracion") or []:
            if viejo in parte.get("texto", ""):
                parte["texto"] = parte["texto"].replace(viejo, nuevo, 1)
                hallado = True
        narr = " ".join(x.get("texto", "") for x in g.get("narracion") or [])
        if g.get("narracion") and not hallado and _plano(nuevo) not in _plano(narr):
            return 1, ("FALLA la frase de antes («%s…») no está en ninguna escena ni en guion.narracion, y la nueva tampoco: "
                       "da también la escena que la lleva" % viejo[:50]), escenas
    # m136: un cambio de pantalla, línea o visual del gancho va también al candidato elegido de ganchos.json (V9)
    if gancho_tocado and gan and g.get("escenas"):
        e1 = g["escenas"][0]
        cand = next((x for x in gan.get("candidatos") or [] if x.get("id") == gan.get("elegido")), None)
        if cand is not None:
            for k in CAMPOS_GANCHO:
                if e1.get(k) is None:
                    cand.pop(k, None)
                else:
                    cand[k] = e1[k]
    return 0, "", escenas


def correr_gates(trabajo, script=None):
    """narracion --check y guion --check sobre un TRABAJO (con el script del flujo): imprime sus FALLA y AVISO → 0 pasa · 1 falla."""
    rc = 0
    for cmd in ("narracion", "guion"):
        r = subprocess.run([sys.executable, script or os.path.abspath(__file__), cmd, trabajo, "--check"], capture_output=True, text=True, cwd=RAIZ)
        for linea in (r.stdout + r.stderr).splitlines():
            if linea.startswith(("FALLA", "AVISO")):
                print("%s · %s" % (cmd, linea))
        rc = rc or (1 if r.returncode else 0)
    return rc


# el gate completo de cada flujo (lo que corre tras `cierres --usar`, `probar` y `aplicar`): su script y sus comandos
GATES_DE = {"historia": ("historia.py", ("narracion", "guion")), "explica": ("explica.py", ("narracion", "guion")),
            "sabias": ("sabias.py", ("guion",)), "congreso": ("congreso.py", ("guion",)),
            "express_historia": ("express_historia.py", ("guion",))}
COPIA_SIN = ("audio", "salida", "revision", "clips*", "segs*", "hf", "tablero", "variante_b", "maquetas", "nuevas", "_probar-*", "_cierres-*")


def gates_de(st):
    """(script, comandos) del gate completo del flujo de un TRABAJO: /historia y /explica (y sus partes de /serie) llevan los
    suyos (H*, E*, SE*) sobre los de video.py; lo demás, video.py."""
    script, cmds = GATES_DE.get((st or {}).get("tipo"), ("video.py", ("narracion", "guion")))
    return os.path.join(RAIZ, "scripts", script), cmds


def fallas_de_gates(trabajo, script, cmds=("narracion", "guion")):
    """Las FALLA del gate completo sobre un TRABAJO (o una copia) → lista («comando · texto»); vacía = pasa."""
    out = []
    for cmd in cmds:
        r = subprocess.run([sys.executable, script, cmd, trabajo, "--check"], capture_output=True, text=True, cwd=RAIZ)
        suyas = ["%s · %s" % (cmd, ln[len("FALLA "):].strip()) for ln in (r.stdout + r.stderr).splitlines() if ln.startswith("FALLA ")]
        if r.returncode and not suyas:
            suyas = ["%s · salió %d sin decir por qué: %s" % (cmd, r.returncode, ((r.stdout + r.stderr).strip().splitlines() or ["(sin salida)"])[-1][:200])]
        out += suyas
    return out


def cmd_probar(a):
    """m015: el crítico de /video prueba un arreglo ANTES de escribirlo (como /historia): lo aplica a una copia del TRABAJO,
    con el mismo texto en la escena y en su tramo de guion.narracion, y corre narracion --check y guion --check."""
    trabajo = os.path.abspath(a.trabajo)
    try:
        cambios = leer_cambios(a.cambios)
    except (OSError, ValueError) as ex:
        print("FALLA --cambios ilegible: %s" % ex)
        return 2
    tmp = os.path.join(os.path.dirname(trabajo), "_probar-%s-%d" % (os.path.basename(trabajo), os.getpid()))
    shutil.copytree(trabajo, tmp, ignore=shutil.ignore_patterns("audio", "salida", "revision", "clips*", "segs*", "variante_b"))
    try:
        g = leer(os.path.join(tmp, "guion.json"))
        ruta_g = os.path.join(tmp, "ganchos.json")
        gan = leer(ruta_g) if os.path.exists(ruta_g) else None
        rc, msg, _ = aplicar_cambios(g, gan, cambios)
        if rc:
            print(msg)
            return rc
        escribir(os.path.join(tmp, "guion.json"), g)
        if gan is not None:
            escribir(ruta_g, gan)
        rc = correr_gates(tmp)
        print("probar: %s" % ("pasa el gate (narracion + guion)" if rc == 0 else "el gate lo rechaza: ajusta el arreglo o dalo como mejora con esta falla"))
        return rc
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def cmd_aplicar(a):
    """Aplica en el TRABAJO real un arreglo (los mismos cambios que probar): respaldo en guion.previo.json, narracion
    --check + guion --check y, si el gate lo rechaza, restaura. → 0 (RETORNO {"escenas_cambiadas"}) · 1 rechazado · 2 mal dado."""
    trabajo = os.path.abspath(a.trabajo)
    try:
        cambios = leer_cambios(a.cambios)
    except (OSError, ValueError) as ex:
        print("FALLA --cambios ilegible: %s" % ex)
        return 2
    ruta, ruta_g = os.path.join(trabajo, "guion.json"), os.path.join(trabajo, "ganchos.json")
    g = leer(ruta)
    gan = leer(ruta_g) if os.path.exists(ruta_g) else None
    rc, msg, escenas = aplicar_cambios(g, gan, cambios)
    if rc:
        print(msg)
        return rc
    shutil.copyfile(ruta, os.path.join(trabajo, "guion.previo.json"))
    if gan is not None:
        shutil.copyfile(ruta_g, os.path.join(trabajo, "ganchos.previo.json"))
    escribir(ruta, g)
    if gan is not None:
        escribir(ruta_g, gan)
    if correr_gates(trabajo):
        shutil.copyfile(os.path.join(trabajo, "guion.previo.json"), ruta)
        if gan is not None:
            shutil.copyfile(os.path.join(trabajo, "ganchos.previo.json"), ruta_g)
        correr_gates(trabajo)
        print("aplicar: el gate lo rechaza; guion.json queda como estaba")
        return 1
    renumerar_audio(trabajo, [c["insertar"] for c in cambios if "insertar" in c])   # m108: las voces siguen a su escena
    print("aplicar: %d cambio(s) en el TRABAJO · gate ok" % len(cambios))
    print("RETORNO %s" % json.dumps({"escenas_cambiadas": sorted(escenas)}, ensure_ascii=False))
    return 0


CAMPOS_CIERRE = ("texto", "final", "tipo", "forma", "consecuencia")


def agregar_args_cierres(p):
    """Los argumentos de `cierres` (también los usan historia.py y explica.py)."""
    x = p.add_mutually_exclusive_group(required=True)
    x.add_argument("--check", action="store_true")
    x.add_argument("--opciones", action="store_true")
    x.add_argument("--usar", help="id del cierre que eligió el usuario")
    x.add_argument("--propio", help="el cierre que dicta el usuario (texto de la voz; la última oración es la frase final)")
    p.add_argument("--forma", help="forma del cierre propio (consecuencia por defecto; referencias/cierres.md)")
    p.add_argument("--mecanismo", help="consecuencia: quien|perdida|reloj|despues|espera")
    p.add_argument("--quien", help="quién vive la consecuencia, tal cual en la frase final")
    p.add_argument("--verbo", help="lo que les pasa, conjugado, tal cual en la frase final")
    p.add_argument("--por", choices=ELEGIDO_POR, help="quién eligió el cierre (se guarda para medirlo): por defecto usuario con --usar "
                   "y propio con --propio; con `auto` (se queda el del guion aprobado): --usar c1 --por critico")
    p.add_argument("--cola", choices=CA.VARIANTES, help="con --usar: la variante de la cola del cierre (prueba A/B m861); sin esto, "
                   "la que toca (cierre_ab.py estado)")


def forma_obligatoria(st):
    """(forma, por qué) cuando el gate del flujo solo acepta UNA forma de cierre, o (None, ""). Hoy: una parte de /serie que
    no es la última cierra con «puente» (SE6 en serie.py). m079, m151: sin saberlo, el agente ofrecía 4 remates que SE6 rechaza."""
    ser = serie_de(st)
    n, M = ser.get("parte"), ser.get("de")
    if isinstance(n, int) and isinstance(M, int) and n < M:
        sig = (ser.get("siguiente") or {}).get("titulo") or ""
        return "puente", "SE6 la parte %d de %d cierra con forma «puente» (la pregunta que abre la parte %d%s)" % (n, M, n + 1, ": «%s»" % sig if sig else "")
    return None, ""


def poner_cierre(g, c):
    """Pasa un cierre candidato a guion.cierre y su texto a la narración de corrido (lo que hace `cierres --usar`, y lo que
    se prueba en una copia con `--opciones`) → mensaje de error, o None."""
    cierre = g.setdefault("cierre", {})
    viejo = (cierre.get("texto") or "").strip()
    for k in CAMPOS_CIERRE:
        if c.get(k) is not None:
            cierre[k] = c[k]
    if cierre.get("forma") not in ("consecuencia", "legado"):
        cierre.pop("consecuencia", None)
    partes = g.get("narracion") or []
    if partes and viejo and viejo != cierre.get("texto"):
        ult = next((p for p in reversed(partes) if viejo in p.get("texto", "")), None)
        if not ult:
            return ("el texto del cierre de antes no está literal en guion.narracion: el cierre no se puede cambiar sin "
                    "rehacer la narración (lanza un retoque)")
        i = ult["texto"].rfind(viejo)
        ult["texto"] = ult["texto"][:i] + cierre["texto"] + ult["texto"][i + len(viejo):]
    return None


def probar_cierres(trabajo, cands, st=None, gates=None):
    """m062, m151: cada opción de cierre, puesta en una COPIA del TRABAJO, con el gate completo del flujo (narracion --check
    y guion --check del script del flujo: H16, SE6… y no solo F1–F9) → {id: [fallas]}; lista vacía = el usuario la puede elegir.
    La copia va junto al TRABAJO (una parte de serie se mide contra sus partes hermanas) y se borra. `gates(copia, script,
    comandos)` → fallas: por defecto fallas_de_gates."""
    st = st or estado(trabajo)
    script, cmds = gates_de(st)
    gates = gates or fallas_de_gates
    tmp = os.path.join(os.path.dirname(trabajo), "_cierres-%s-%d" % (os.path.basename(trabajo), os.getpid()))
    shutil.rmtree(tmp, ignore_errors=True)
    shutil.copytree(trabajo, tmp, ignore=shutil.ignore_patterns(*COPIA_SIN))
    out = {}
    try:
        ruta = os.path.join(tmp, "guion.json")
        original = open(ruta, encoding="utf-8").read()
        for k, c in enumerate(cands, 1):
            g = json.loads(original)
            error = poner_cierre(g, c)
            if error:
                out[c.get("id") or "c%d" % k] = [error]
                continue
            escribir(ruta, g)
            out[c.get("id") or "c%d" % k] = list(gates(tmp, script, cmds))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return out


CIERRES_ELEGIBLES_MIN = 3   # con menos opciones que el gate acepte, la sesión lo avisa (y el usuario puede dictar el suyo)


def cmd_cierres(a):
    """cierres.json: 5 cierres candidatos para que el usuario elija (usuario, 2026-11-03). --check (F1–F9 de cada uno,
    finales distintos y, si el flujo obliga una forma, esa: `forma_obligatoria`) · --opciones (la lista, el del guion
    aprobado primero; cada opción se PRUEBA en una copia con el gate completo del flujo: ✓ solo si pasa, y si no, su primera
    FALLA al lado; termina con RETORNO {elegibles, rechazadas, forma_obligatoria}) · --usar ID (pasa ese cierre a guion.cierre
    y su texto a la narración de corrido; guion.previo.json de respaldo) · --propio TEXTO (el que dicta el usuario, id
    «cu», casi literal; luego --usar cu). Después del --usar, la sesión corre guion --check (y narracion --check)."""
    trabajo = os.path.abspath(a.trabajo)
    st = estado(trabajo)
    ruta, rg = os.path.join(trabajo, "cierres.json"), os.path.join(trabajo, "guion.json")
    g = leer(rg)
    C = leer(ruta) if os.path.exists(ruta) else {"candidatos": []}
    cands = C.get("candidatos") or []
    if a.propio:
        texto = a.propio.strip()
        partes = [x for x in re.split(r"(?<=[.!?])\s+", texto) if x.strip()]
        actual = g.get("cierre") or {}
        if len(partes) == 1 and (actual.get("texto") or "").strip().endswith(final_de(actual)) and final_de(actual):
            # solo dictó la frase final: se queda la oración del guion que la prepara (V9: ≥ 3 s antes del final)
            previa = actual["texto"].strip()[:-len(final_de(actual))].strip()
            texto = (previa + " " + texto).strip()
        cu = {"id": CIERRE_USUARIO, "texto": texto, "final": partes[-1].strip() if partes else texto,
              "tipo": "pregunta" if texto.rstrip().endswith("?") else "remate", "forma": a.forma or "consecuencia",
              "por_que": "lo dictó el usuario"}
        if cu["forma"] in ("consecuencia", "legado"):
            cu["consecuencia"] = {k: v for k, v in (("mecanismo", a.mecanismo), ("quien", a.quien), ("verbo", a.verbo)) if v}
        cands = [c for c in cands if c.get("id") != CIERRE_USUARIO] + [cu]
        C["candidatos"] = cands
        escribir(ruta, C)
        a.usar = CIERRE_USUARIO
    hilo = leer(os.path.join(RAIZ, st["hilo"], "hilo.json"))
    _, _, cifras = valores_respaldo(st["hilo"])
    e1 = (g.get("escenas") or [{}])[0]
    numeros_gancho = numeros_sin_anios(" ".join(filter(None, (e1.get("pantalla"), e1.get("linea"))))) if e1.get("tipo") == "gancho" else []
    fallas, por_id, filas = [], {}, []
    propios = [c for c in cands if c.get("id") != CIERRE_USUARIO]
    if not a.usar and len(propios) != CIERRES_OPCIONES:
        fallas.append("C %d cierres; van %d distintos (el del guion aprobado y otros 4)" % (len(propios), CIERRES_OPCIONES))
    finales = [texto_llano(final_de(c)) for c in cands]
    if len(set(finales)) < len(finales):
        fallas.append("C frases finales repetidas: cada opción termina distinto")
    obligada, por_que = forma_obligatoria(st)
    for k, c in enumerate(cands, 1):
        cid = c.get("id") or "c%d" % k
        por_id[cid] = c
        texto = (c.get("texto") or "").strip()
        f = reglas_cierre(c, st, hilo, st["tarjetas"], numeros_gancho, cifras)
        if obligada and c.get("forma") != obligada:   # primero: es lo que hace de la opción un botón muerto (m151)
            f.insert(0, "%s; «%s» no lo es: aquí las opciones son %d cierres «%s» distintos (otra manera de dejar la misma pregunta abierta)"
                     % (por_que, c.get("forma"), CIERRES_OPCIONES, obligada))
        if not texto or not texto_llano(texto).endswith(texto_llano(final_de(c))):
            f.append("F1 la frase final tiene que ser la última de «texto» (la voz termina con ella)")
        else:
            antes = texto[:len(texto) - len(final_de(c))].strip()
            NE.AVISOS.clear()
            try:
                s_antes = len(NE.convertir(sin_pausas(antes))[1]) / CPS
            except ValueError:
                s_antes = len(antes) / CPS
            NE.AVISOS.clear()
            if s_antes < CIERRE_ANTES_S:
                f.append("V9 %.1f s de voz antes de la frase final (mínimo %.0f s, una oración que la prepare): las "
                         "conclusiones necesitan tiempo para leerse" % (s_antes, CIERRE_ANTES_S))
        fallas += ["%s: %s" % (cid, x) for x in f]
        filas.append((k, cid, c, texto, f))
    opciones = getattr(a, "opciones", False)
    if a.check or opciones:
        # --opciones: la ✓ es del gate COMPLETO del flujo con ese cierre puesto (m062: una ✓ de solo F1–F9 la rechazó H16 al
        # usarla; m151: 4 de 5 opciones eran botones muertos por SE6). --check queda en F1–F9: es el bucle rápido del agente.
        completo = probar_cierres(trabajo, [c for _, _, c, _, f in filas if not f], st) if opciones else {}
        elegibles, rechazadas = [], []
        for k, cid, c, texto, f in filas:
            mal = f or completo.get(cid) or []
            (rechazadas.append({"id": cid, "falla": mal[0]}) if mal else elegibles.append(cid))
            print("%s. %s%s · %s/%s · «%s»%s" % (k, cid, " (el del guion aprobado)" if k == 1 and cid != CIERRE_USUARIO else "",
                                               c.get("tipo"), c.get("forma"), texto,
                                               "  ✓" if not mal else ("  ✗ %s%s" % (mal[0], " (+%d)" % (len(mal) - 1) if len(mal) > 1 else "") if opciones else "")))
        if opciones:
            if obligada:
                print("forma obligatoria: %s (%s)" % (obligada, por_que))
            print("elegibles (pasan el gate completo con el cierre puesto): %s · %d de %d" % (", ".join(elegibles) or "ninguna", len(elegibles), len(filas)))
            if len(elegibles) < CIERRES_ELEGIBLES_MIN:
                print("AVISO solo %d opción(es) de cierre elegible(s) (van al menos %d): el usuario elige entre esas o dicta la suya (--propio)"
                      % (len(elegibles), CIERRES_ELEGIBLES_MIN))
            print("RETORNO " + json.dumps({"elegibles": elegibles, "rechazadas": rechazadas, "forma_obligatoria": obligada}, ensure_ascii=False))
    if a.usar:
        mias = [x for x in fallas if x.startswith(a.usar + ":")]
        if a.usar not in por_id or mias:
            for x in mias:
                print("FALLA", x)
            return falla("--usar: «%s» no está en cierres.json o no pasa F1–F8 (ajusta el texto o los campos de --propio)" % a.usar)
        c = por_id[a.usar]
        shutil.copyfile(rg, os.path.join(trabajo, "guion.previo.json"))
        error = poner_cierre(g, c)
        if error:
            return falla(error)
        cierre = g["cierre"]
        # quién eligió: el usuario dictó el suyo (propio), eligió una opción (usuario) o corrió con `auto` y quedó el del
        # guion aprobado (`--por critico`); el recomendado es el del guion que aprobó el crítico (el primero, c1)
        recomendado = C.get("recomendado") or next((x.get("id") for x in propios if x.get("id")), None)
        por = getattr(a, "por", None) or ("propio" if a.usar == CIERRE_USUARIO else "usuario")
        cierre.update({k: v for k, v in (("id", a.usar), ("elegido_por", por), ("recomendado", recomendado)) if v})
        if not recomendado:
            cierre.pop("recomendado", None)
        C["elegido"], C["elegido_por"], C["recomendado"] = a.usar, por, recomendado
        # m861: la prueba A/B de la cola del cierre: a este video le toca la variante que lleve menos entregas (o --cola)
        v_cola, nota_cola = CA.anotar(cierre, st, pedida=getattr(a, "cola", None), previa=cola_trabajo(trabajo, g))
        if v_cola:
            cierre["cola"] = C["cola"] = v_cola
        if nota_cola:
            print("→ " + nota_cola)
        escribir(ruta, C)
        escribir(rg, g)
        print("→ cierre %s en guion.json («%s») · elegido por: %s%s; corre guion --check (respaldo: guion.previo.json)"
              % (a.usar, cierre.get("final"), por, " (el del guion aprobado era %s)" % recomendado if recomendado and recomendado != a.usar else ""))
        return 0
    for x in fallas:
        print("FALLA", x)
    if fallas:
        return 1
    if a.check:
        print("→ %s · %d cierres · F1–F8 ok" % (rel(ruta), len(cands)))
    return 0


def cmd_variante(a):
    """Versión B del gancho (el segundo lugar de la selección) sobre el mismo video: arma <TRABAJO>/variante_b con el
    guion igual salvo la escena 1, reutiliza la voz, las palabras y los clips de las demás escenas e imprime el nodo de
    voz SOLO de la escena 1 (≈ 100 créditos). Con --cerrar, copia variante_b/salida/video.mp4 → salida/video_b.mp4."""
    trabajo = os.path.abspath(a.trabajo)
    vb = os.path.join(trabajo, "variante_b")
    mesa_ = es_mesa(estado(trabajo))
    if getattr(a, "plano", False):
        # la mesa de archivo: el plano de la B es el del video A con la mesa del gancho rehecha desde el borrador (la voz y los
        # tiempos de la escena 1 son otros); los tableros y las demás mesas no cambian
        if not mesa_:
            return falla("--plano es de la mesa de archivo (video.json con \"realizacion\": \"mesa\")")
        if not os.path.exists(os.path.join(vb, "escenas.json")):
            return falla("falta variante_b/escenas.json: descargar → tiempos sobre variante_b antes de --plano")
        sys.path.insert(0, os.path.join(RAIZ, "scripts"))
        import video_hf as VH
        P = leer(os.path.join(trabajo, "plano.json"))
        B = VH.borrador_v(VH.contexto_v(vb))
        nuevo = [m for m in B["mesas"] if "e1" in m.get("escenas", [])]
        P["mesas"] = nuevo + [m for m in P["mesas"] if "e1" not in m.get("escenas", [])]
        escribir(os.path.join(vb, "plano.json"), P)
        print("→ %s (la mesa del gancho rehecha; las demás, las del video A) · luego: plano --check --hoja, grabar, montar y variante --cerrar"
              % rel(os.path.join(vb, "plano.json")))
        return 0
    if a.cerrar:
        src = os.path.join(vb, "salida", "video.mp4")
        if not os.path.exists(src):
            return falla("falta %s: descargar → tiempos → grabar --solo 1 → montar sobre variante_b" % rel(src))
        shutil.copy2(src, os.path.join(trabajo, "salida", "video_b.mp4"))
        print("→ %s (versión B: el gancho «%s»)" % (rel(os.path.join(trabajo, "salida", "video_b.mp4")),
                                                    (gancho_elegido(vb) or {}).get("pantalla")))
        return 0
    G = leer(os.path.join(trabajo, "ganchos.json"))
    seg = next((c for c in G.get("candidatos") or [] if c.get("id") == G.get("segundo")), None)
    if not seg:
        return falla("ganchos.json no tiene «segundo»: la versión B usa el segundo lugar de la selección (ganchos --usar)")
    for sub in ("audio", "clips", "segs", "revision", "salida"):
        os.makedirs(os.path.join(vb, sub), exist_ok=True)
    shutil.copy2(os.path.join(trabajo, "video.json"), os.path.join(vb, "video.json"))
    g = leer(os.path.join(trabajo, "guion.json"))
    pr = g.get("promesa") or {}
    texto = seg["texto"] + (" " + pr["texto"] if pr.get("en") == 1 and pr.get("texto") else "")
    viejo = (g["escenas"][0].get("texto") or "").strip()
    g["escenas"][0] = {"tipo": "gancho", **{k: seg[k] for k in CAMPOS_GANCHO if seg.get(k) is not None}, "texto": texto}
    for parte in g.get("narracion") or []:   # la narración de corrido abre con la voz del gancho: cambia con ella
        if viejo and parte.get("acto") == 1 and viejo in (parte.get("texto") or ""):
            parte["texto"] = parte["texto"].replace(viejo, texto, 1)
    g.pop("gancho", None)   # la B usa el segundo lugar: nadie la eligió (la elección que se registra es la del video A)
    escribir(os.path.join(vb, "guion.json"), g)
    escribir(os.path.join(vb, "ganchos.json"), dict(G, elegido=seg["id"], segundo=G.get("elegido"), elegido_por=None))
    if cmd_guion(argparse.Namespace(trabajo=vb)):
        return falla("la versión B no pasa el gate del guion (variante_b/guion.json)")
    n = len(g["escenas"]) + 1
    if mesa_:   # la mesa: los tableros y las maquetas 3D ya grabados (su huella decide si sirven), las fotos y las páginas del video A
        for d_ in ("clips_tablero", "tablero", "clips_maqueta", "fotos"):
            if os.path.isdir(os.path.join(trabajo, d_)) and not os.path.exists(os.path.join(vb, d_)):
                shutil.copytree(os.path.join(trabajo, d_), os.path.join(vb, d_), symlinks=True)
        for f_ in ("paginas.json", "encuadre.json"):
            if os.path.exists(os.path.join(trabajo, f_)):
                shutil.copy2(os.path.join(trabajo, f_), os.path.join(vb, f_))
    for k in range(2, n + 1):   # la voz, las palabras y los clips de las escenas 2…cierre son los del video A
        for f in ("audio/voz_%d.mp3", "audio/palabras_%d.json", "clips/e%d.mp4"):
            if os.path.exists(os.path.join(trabajo, f % k)):
                shutil.copy2(os.path.join(trabajo, f % k), os.path.join(vb, f % k))
    loc = leer(os.path.join(vb, "locucion.json"))
    e1 = loc["escenas"][0]
    print(json.dumps({"voz": loc["voz"], "model_parameters": {"language_code": loc["voz"]["idioma"]},
                      "caracteres": len(e1["voz"]), "nodos": [{"n": 1, "prompt": e1.get("prompt") or e1["voz"]}]},
                     ensure_ascii=False, indent=1))
    if mesa_:
        print("→ %s · luego: descargar %s --estado … (solo la escena 1), tiempos, variante %s --plano, plano --check --hoja, grabar "
              "(la mesa renderiza el video entero: ≈ 1.6× su duración), montar y variante --cerrar" % (rel(vb), rel(vb), rel(trabajo)))
        return 0
    print("→ %s · luego: descargar %s --estado … (solo la escena 1), tiempos, grabar --solo 1, montar y variante --cerrar"
          % (rel(vb), rel(vb)))
    return 0


# ---------- voz ----------
def reusar_por_texto(trabajo, loc):
    """m740 · una escena que cambió de NÚMERO pero no de texto (se quitó o se insertó otra antes) no se vuelve a grabar: si
    su audio ya existe con otro número (audio/voz_M.mp3 + palabras_M.json que dicen lo mismo), se renombra. → {n: M} de
    lo que se movió. Lo derivado de esos números (voz_N_r.mp3, la escucha) se borra: se rehace solo."""
    au = os.path.join(trabajo, "audio")
    if not os.path.isdir(au):
        return {}

    def dice(m):
        try:
            return texto_llano(" ".join(w.get("text", "") for w in leer(os.path.join(au, "palabras_%d.json" % m))))
        except (OSError, ValueError, AttributeError, TypeError):
            return None
    con_audio = {}
    for f in os.listdir(au):
        mm = re.fullmatch(r"voz_(\d+)\.mp3", f)
        if mm and os.path.exists(os.path.join(au, "palabras_%s.json" % mm.group(1))):
            con_audio[int(mm.group(1))] = dice(int(mm.group(1)))
    quiere = {e["n"]: texto_llano(e["voz"]) for e in loc["escenas"]}
    bien = {n for n, t in quiere.items() if con_audio.get(n) == t}
    libres = {m: t for m, t in con_audio.items() if m not in bien and t}
    mover = {}
    for n, t in sorted(quiere.items()):
        if n in bien:
            continue
        m = next((m for m, tm in sorted(libres.items()) if tm == t), None)
        if m is not None:
            mover[n] = m
            del libres[m]
    if not mover:
        return {}
    tmp = {}
    for n, m in mover.items():   # primero a un nombre temporal: los números se cruzan (E9 → E7 mientras E7 → fuera)
        for pat in ("voz_%d.mp3", "palabras_%d.json"):
            src = os.path.join(au, pat % m)
            dst = os.path.join(au, "_mover_" + pat % n)
            shutil.copyfile(src, dst)
            tmp[dst] = os.path.join(au, pat % n)
    for n in set(mover) | set(mover.values()):
        for f in ("voz_%d_r.mp3" % n, "escucha_%d.json" % n, "escucha_%d.wav" % n):
            if os.path.exists(os.path.join(au, f)):
                os.remove(os.path.join(au, f))
    for dst, final in tmp.items():
        os.replace(dst, final)
    return mover


def nodos_pendientes(trabajo, loc):
    """Las escenas que hay que (re)generar: sin audio/voz_N.mp3 o palabras_N.json, o cuya locución ya no es lo que Scribe
    alineó (la voz cambió en un retoque). Antes, m740: lo que solo cambió de número se reusa (reusar_por_texto)."""
    movidas = reusar_por_texto(trabajo, loc)
    if movidas:
        print("voz reusada por su texto (no se regraba): %s" % ", ".join("E%d ← el audio que era E%d" % (n, m) for n, m in sorted(movidas.items())), file=sys.stderr)
    out = []
    for e in loc["escenas"]:
        n, pw = e["n"], os.path.join(trabajo, "audio", "palabras_%d.json" % e["n"])
        if not os.path.exists(os.path.join(trabajo, "audio", "voz_%d.mp3" % n)) or not os.path.exists(pw) or \
                texto_llano(" ".join(w.get("text", "") for w in leer(pw))) != texto_llano(e["voz"]):
            out.append(n)
    return out


def cmd_voz(a):
    """El JSON con la voz y el prompt de cada nodo TTS: con voz de corrido (locucion.voz_continua), un nodo por secuencia
    («s3», sus escenas seguidas) más las escenas sueltas; --pendientes (solo lo que cambió o falta: las retomas; una
    secuencia entera si cambió una de sus escenas), --sueltas (las escenas pendientes como nodos propios, retoma barata
    con costura) y --solo."""
    trabajo = os.path.abspath(a.trabajo)
    loc = leer(os.path.join(trabajo, "locucion.json"))
    escenas = loc["escenas"]
    sueltas = bool(getattr(a, "sueltas", False) or getattr(a, "solo", None))
    if getattr(a, "solo", None):
        solo = {int(x) for x in a.solo.split(",")}
        escenas = [e for e in escenas if e["n"] in solo]
    # m025: --sueltas sin --solo es una retoma: filtra como --pendientes (antes imprimía todas las escenas)
    pend = set(nodos_pendientes(trabajo, loc)) if getattr(a, "pendientes", False) or (getattr(a, "sueltas", False) and not getattr(a, "solo", None)) else None
    if pend is not None:
        escenas = [e for e in escenas if e["n"] in pend]
    parcial = pend is not None or bool(getattr(a, "solo", None))
    nodos = []
    if loc.get("voz_continua") and not sueltas:
        en_sec = {}
        for s in loc.get("secuencias") or []:
            for n in s["escenas"]:
                en_sec[n] = s
        vistas = set()
        for e in escenas:
            s = en_sec.get(e["n"])
            if s is None:
                nodos.append({"n": e["n"], "prompt": e.get("prompt") or e["voz"]})
            elif s["k"] not in vistas:
                vistas.add(s["k"])
                nodos.append({"n": "s%d" % s["k"], "escenas": s["escenas"], "prompt": s["prompt"], "caracteres": s["caracteres"]})
                if pend is not None:
                    cambiadas = [n for n in s["escenas"] if n in pend]
                    print("secuencia s%d (E%d–E%d): ≈ %d créditos; cambió E%s" % (s["k"], s["escenas"][0], s["escenas"][-1], creditos_estimados(s["caracteres"]),
                                                                                 ", E".join(map(str, cambiadas))), file=sys.stderr)
    else:
        nodos = [{"n": e["n"], "prompt": e.get("prompt") or e["voz"]} for e in escenas]
    creditos = sum(x.get("caracteres") or len(x["prompt"]) for x in nodos) if parcial else loc["caracteres"]
    if pend is not None:
        print("%d escena(s) sin cambio; %d por generar en %d nodo(s) (≈ %d créditos)" % (len(loc["escenas"]) - len(pend), len(escenas),
              len(nodos), creditos_estimados(creditos)), file=sys.stderr)   # a stderr: el JSON de stdout sigue limpio
    lotes = [[x["n"] for x in nodos[i:i + LOTE_VOZ]] for i in range(0, len(nodos), LOTE_VOZ)]
    if getattr(a, "plan", False):
        return plan_voz(trabajo, loc, nodos, lotes, creditos, "".join(" --" + k if v is True else " --%s %s" % (k, v) for k, v in (
            ("pendientes", bool(getattr(a, "pendientes", False))), ("sueltas", bool(getattr(a, "sueltas", False))), ("solo", getattr(a, "solo", None))) if v))
    if len(lotes) > 1:   # m112: ElevenLabs corre pocas generaciones a la vez; el resto queda pendiente
        print("corre los nodos en %d lotes de ≤ %d (%s): un lote, sondea hasta all_completed y sigue"
              % (len(lotes), LOTE_VOZ, " · ".join(",".join(map(str, l)) for l in lotes)), file=sys.stderr)
    print(json.dumps({"voz": loc["voz"], "model_parameters": {"language_code": loc["voz"]["idioma"]},
                      "caracteres": creditos, "nodos": nodos, "lotes": lotes}, ensure_ascii=False, indent=1))
    return 0


# Lo que ElevenLabs cobra por carácter de prompt con eleven_multilingual_v2 por el conector. Medido en lo cobrado
# (price.credits): 1,194 créditos por la voz de una historia de 160 s y 1,211 por otra de 161 s, cada una de unos 2,400
# caracteres. Antes se contaba 1 por carácter: el plan le anunciaba al usuario el doble y el registro guardaba el doble
# cuando el estado llegaba sin precio (m896, ocho veces). `descargar` anota la tasa de cada voz con precio real en
# TASA_MEDIDA y los planes siguientes la usan: si el precio cambia, la estimación lo sigue sola.
CREDITOS_POR_CARACTER = 0.5
ESTADO_VOZ = "sesiones/_descargas/voz_estado/<flow_id>"   # donde scripts/hooks/estado_voz.py guarda cada estado terminado
TASA_MEDIDA = os.path.join(RAIZ, "sesiones", "_descargas", "voz", "tasa.json")


def tasa_creditos():
    try:
        t = float(leer(TASA_MEDIDA)["creditos_por_caracter"])
    except (OSError, ValueError, KeyError, TypeError):
        return CREDITOS_POR_CARACTER
    return t if 0.05 <= t <= 5 else CREDITOS_POR_CARACTER


def creditos_estimados(caracteres):
    """Los créditos que costará (o costó, si el estado no trajo el precio) una voz de tantos caracteres."""
    return int(round((caracteres or 0) * tasa_creditos()))


def anotar_tasa(creditos, caracteres):
    """Guarda la tasa de una descarga con precio real (≥ 300 caracteres, para que una frase suelta no la mueva)."""
    if caracteres < 300 or creditos <= 0:
        return
    os.makedirs(os.path.dirname(TASA_MEDIDA), exist_ok=True)
    escribir(TASA_MEDIDA, {"creditos_por_caracter": round(creditos / caracteres, 4), "creditos": round(creditos, 2), "caracteres": caracteres,
                           "fecha": datetime.date.today().isoformat()})


def script_de_trabajo(trabajo):
    """El script del flujo de ese TRABAJO (todos reenvían `voz`, `descargar` y `voz-falsa` aquí), para escribir comandos."""
    if os.path.exists(os.path.join(trabajo, "video3d.json")):
        return "video3d.py"
    try:
        tipo = leer(os.path.join(trabajo, "video.json")).get("tipo")
    except (OSError, ValueError):
        tipo = None
    return {"historia": "historia.py", "explica": "explica.py", "sabias": "sabias.py", "congreso": "congreso.py",
            "express_historia": "express_historia.py"}.get(tipo, "video.py")


def plan_voz(trabajo, loc, nodos, lotes, creditos, banderas=""):
    """m595 · `voz --plan`: las llamadas al MCP de ElevenLabs, lote por lote, con cada lote DESCARGADO antes de empezar el
    siguiente. Si el MCP se cae a mitad, lo descargado ya está en audio/ y `voz --pendientes --plan` imprime lo que falta
    (nada se relanza: un nodo relanzado cobra otra generación). El protocolo: referencias/fragmentos/voz-mcp.md."""
    T, s, v = rel(trabajo), script_de_trabajo(trabajo), loc["voz"]
    por_n = {x["n"]: x for x in nodos}
    if not nodos:
        print("plan de voz · %s: nada por generar (la voz está completa con este guion)" % T)
        return 0
    caracteres, creditos = creditos, creditos_estimados(creditos)   # llega en caracteres; lo que se anuncia son créditos
    print("plan de voz · %s · %d nodo(s) en %d lote(s) de ≤ %d · ≈ %d créditos (%d caracteres a %.2f por carácter) · voz %s (%s) · %s"
          % (T, len(nodos), len(lotes), LOTE_VOZ, creditos, caracteres, tasa_creditos(), v.get("nombre", "?"), v["voice_id"], v["modelo"]))
    # m804: la cifra que se le dice al usuario lleva el margen de las retomas (el gancho suele pedir una o dos: V9 ≤ 6 s)
    primero = creditos_estimados(nodos[0].get("caracteres") or len(nodos[0]["prompt"]))
    margen = min(creditos, 2 * primero) if any(str(x["n"]) in ("1", "s1") for x in nodos) else round(0.1 * creditos)
    print("  dile al usuario: ≈ %d créditos (%d de este plan + ≈ %d de margen para retomas); en una serie, suma el plan de cada parte"
          % (creditos + margen, creditos, margen))
    print("  los prompts exactos: python3 scripts/%s voz %s%s   (el JSON; `nodos[].prompt`)" % (s, T, banderas))
    print("  0. creative_create_flow (el nombre que dice el comando) · UNA vez; si el flow ya existe, usa su flow_id")
    for k, lote in enumerate(lotes, 1):
        car = creditos_estimados(sum(por_n[n].get("caracteres") or len(por_n[n]["prompt"]) for n in lote))
        ids = ", ".join(str(n) for n in lote)
        print("lote %d de %d · nodos %s · ≈ %d créditos" % (k, len(lotes), ids, car))
        print("  1. creative_add_flow_node × %d (uno por nodo: node_type \"tts\", model_id \"%s\", voice_id \"%s\", model_parameters {\"language_code\": \"%s\"}, prompt EXACTO)"
              % (len(lote), v["modelo"], v["voice_id"], v["idioma"]))
        print("  2. creative_run_flow_nodes con esos %d nodo(s) y generations_count: 1 → anota sus session_ids (nunca se relanza un nodo: cobra otra vez)" % len(lote))
        print("  3. creative_get_flow_run_status SOLO con esos session_ids, hasta all_completed (para esperar, un sleep en segundo plano)")
        print("  4. con all_completed el estado se guarda solo (hook estado_voz) y la herramienta responde con su carpeta; trae cada audio y sus "
              "tiempos por palabra (`media[].words`): SIN Scribe.")
        print("       python3 scripts/%s descargar %s --estado %s" % (s, T, ESTADO_VOZ))
        print("     · si la respuesta llegó entera (una sesión sin el hook): no la copies. Solo la URL de cada audio, en cualquier orden:")
        print("       python3 scripts/%s descargar %s --urls \"<url 1>\" \"<url 2>\" …   (whisper local reconoce cada nodo; las palabras, por los silencios: ± 0.1 s)" % (s, T))
        print("     ← el lote queda a salvo antes de empezar el siguiente")
    print("al final: python3 scripts/%s voz %s --pendientes --plan   (tiene que decir «nada por generar»)" % (s, T))
    print("si el MCP se cae: no relances nada; el guion sigue aprobado y lo descargado está en %s/audio. Cuando vuelva, pide el estado con los "
          "session_ids anotados (paso 3) o repite `voz --pendientes --plan`. Para ver el video mientras tanto: python3 scripts/%s voz-falsa %s --previa"
          % (T, s, T))
    return 0


def bajar_voz(trabajo, n, url):
    dst = os.path.join(trabajo, "audio", "voz_%s.mp3" % n)
    urllib.request.urlretrieve(url, dst)
    print("voz_%s.mp3 %.2f s" % (n, ffprobe_dur(dst)))


RE_ETIQUETA = re.compile(r'^(<\S*|\S*/?>|\w+="[^"]*")$')


def sin_etiquetas(ws):
    """Scribe, conectado al nodo TTS, alinea el prompt y devuelve la etiqueta `<break time="0.6s" />` como tres
    «palabras» de duración cero: no son voz y V6 las contaría de más."""
    return [w for w in ws if not RE_ETIQUETA.match(w["text"].strip())]


def bajar_palabras(trabajo, n, url, respaldo=None):
    """`url` es la de words_download_url o, si el estado del MCP trae las palabras en línea, esa lista tal cual. `respaldo`
    (m724): las palabras en línea del mismo estado, por si la URL firmada ya no baja (403 al copiarla sin un parámetro)."""
    if isinstance(url, list):
        d = url
    else:
        try:
            with urllib.request.urlopen(url) as r:
                d = json.loads(r.read().decode("utf-8"))
        except (urllib.error.URLError, ValueError) as ex:
            if not isinstance(respaldo, list) or not respaldo:
                raise
            print("AVISO words_download_url de %s no bajó (%s): se usan las palabras en línea del estado" % (n, str(ex)[:60]))
            d = respaldo
    ws = d["words"] if isinstance(d, dict) else d
    ws = sin_etiquetas([{"text": w["text"], "start": w["start"], "end": w["end"]} for w in ws
                        if w.get("type", "word") == "word" and not w["text"].startswith("[")])
    escribir(os.path.join(trabajo, "audio", "palabras_%s.json" % n), ws)
    print("palabras_%s.json %d palabras" % (n, len(ws)))


LOTE_VOZ = 3   # m112: nodos de voz por lote en creative_run_flow_nodes (límite de concurrencia de ElevenLabs)


def texto_llano(s):
    """Para emparejar prompts con la locución: sin etiquetas <break>, minúsculas, solo letras y números."""
    return re.sub(r"[\W_]+", " ", re.sub(r"<[^>]+>", " ", s or "").lower()).strip()


def leer_estados(f):
    """Los estados de creative_get_flow_run_status que trae un archivo (o «-» = stdin), tal como llegaron: un JSON, el
    bloque pegado con texto alrededor, la lista de bloques del MCP ([{"type": "text", "text": "{…}"}]) o varios
    resultados seguidos. → [dict con generations / media / transcripts]. Lo mínimo que `descargar` usa de cada uno:
    generations[] {id, modality, status, content_url, prompt, price}, media[] {generation_id, prompt} y
    transcripts[] {text, words | words_download_url, source.url (…/content_generation/<sesión>/<generación>/…)}."""
    txt = sys.stdin.read() if f == "-" else open(f, encoding="utf-8").read()
    out = []
    for o in objetos_json(txt):
        juntar_estados(o, out)
    if not out:
        raise ValueError("%s no trae ningún estado de creative_get_flow_run_status (generations, media o transcripts)" % f)
    return out


CLAVES_ESTADO = ("generations", "transcripts", "media")


def objetos_json(t):
    """Los objetos o listas JSON de nivel superior que hay en un texto (lo de alrededor se ignora)."""
    dec, j, r = json.JSONDecoder(), 0, []
    while True:
        ks = [x for x in (t.find("{", j), t.find("[", j)) if x >= 0]
        if not ks:
            return r
        k = min(ks)
        try:
            o, j = dec.raw_decode(t, k)
            r.append(o)
        except ValueError:
            j = k + 1


def juntar_estados(o, out):
    if isinstance(o, dict):
        if any(c in o for c in CLAVES_ESTADO):
            out.append(o)
        elif isinstance(o.get("text"), str):          # bloque de contenido del MCP
            for x in objetos_json(o["text"]):
                juntar_estados(x, out)
        else:
            for v in o.values():
                if isinstance(v, (dict, list)):
                    juntar_estados(v, out)
    elif isinstance(o, list):
        for x in o:
            juntar_estados(x, out)


RE_GENERACION = re.compile(r"/content_generation/[^/]+/([^/?]+)/")


def descargar_estado(trabajo, archivos, locales=False):
    """Lee los JSON guardados de creative_get_flow_run_status (voz y Scribe, en uno o varios archivos) y baja lo que
    traigan: la voz por su prompt (= la locución de la escena; si una escena viene varias veces, la generación más
    reciente), las palabras por el id de generación de su fuente (o por el texto transcrito si la voz no viene en estos
    archivos). Los créditos cobrados van a audio/creditos.json por id de generación: una retoma suma, repetir el
    mismo archivo no."""
    loc = leer(os.path.join(trabajo, "locucion.json"))
    # cada voz se reconoce por su prompt: una escena (n) o una secuencia («sec_K», las voces seguidas)
    por_voz = {texto_llano(e["voz"]): e["n"] for e in loc["escenas"]}
    secs = {s["k"]: s for s in loc.get("secuencias") or []}
    por_escena = {e["n"]: e for e in loc["escenas"]}
    largo = {}   # caracteres de voz por nodo, para deshacer un prefijo ambiguo con la duración del audio
    textos = {}  # la voz de cada nodo tal como se dice (para poner las palabras con whisper si el estado no las trae)
    for s in secs.values():
        textos["sec_%d" % s["k"]] = " ".join(por_escena[n]["voz"] for n in s["escenas"])
        por_voz[texto_llano(textos["sec_%d" % s["k"]])] = "sec_%d" % s["k"]
        largo["sec_%d" % s["k"]] = s["caracteres"]
    for e in loc["escenas"]:
        largo[e["n"]] = len(e["voz"])
        textos[e["n"]] = e["voz"]
    gens, trans, prompt_media, media_de = [], [], {}, {}
    for d in (d for f in archivos for d in leer_estados(f)):
        gens += d.get("generations") or []
        trans += d.get("transcripts") or []
        for m in d.get("media") or []:
            if m.get("generation_id"):
                media_de[m["generation_id"]] = dict(media_de.get(m["generation_id"]) or {}, **{k: v for k, v in m.items() if v})
            if m.get("generation_id") and m.get("prompt"):
                prompt_media[m["generation_id"]] = m["prompt"]
    # EL LECTOR TOLERANTE (2026-12-10; la clase «el estado llegó de otra forma», m648 m657 m671 m693 m710 m735 m753 m769):
    # la voz sale de donde venga: generations[].content_url → media[].url → transcripts[].source.url. Un estado de SOLO
    # la voz (sin Scribe) o de SOLO Scribe (sin generations) basta; las palabras, de Scribe o de media[].words (los
    # tiempos por palabra de la propia voz: el mismo formato)
    conocidas = {g.get("id") for g in gens}
    for g in gens:
        if g.get("modality") == "audio" and g.get("status") == "completed" and not g.get("content_url") and (media_de.get(g.get("id")) or {}).get("url"):
            g["content_url"] = media_de[g["id"]]["url"]
    for gid, m in media_de.items():
        if gid not in conocidas and m.get("url") and m.get("kind", "audio") == "audio":
            gens.append({"id": gid, "modality": "audio", "status": "completed", "content_url": m["url"], "prompt": m.get("prompt"),
                         "duration_secs": m.get("duration_secs")})
            conocidas.add(gid)
    for tr in trans:
        src = tr.get("source") or {}
        mm = RE_GENERACION.search(src.get("url") or "")
        if mm and mm.group(1) not in conocidas and src.get("kind", "audio") == "audio":
            gens.append({"id": mm.group(1), "modality": "audio", "status": "completed", "content_url": src["url"], "prompt": tr.get("text"),
                         "duration_secs": tr.get("spoken_duration_secs")})
            conocidas.add(mm.group(1))

    def escena_por_prompt(p, dur_s=None):
        """El MCP recorta `generations[].prompt` a 200 caracteres (`media[].prompt` viene entero): si no casa entero,
        vale como prefijo cuando solo una escena empieza así; si una escena y su secuencia empiezan igual, decide la
        duración del audio (la voz cruda va a ≈ CPS/VELOCIDAD caracteres por segundo)."""
        if not p:
            return None
        ll = texto_llano(p)
        if ll in por_voz:
            return por_voz[ll]
        if len(p) >= 200:
            hits = [n for v, n in por_voz.items() if v.startswith(ll)]
            if len(hits) == 1:
                return hits[0]
            if hits and dur_s:
                return min(hits, key=lambda n: abs(dur_s - largo[n] / (CPS / VELOCIDAD)))
        return None
    ruta_cred = os.path.join(trabajo, "audio", "creditos.json")
    cred = leer(ruta_cred) if os.path.exists(ruta_cred) else {"generaciones": {}, "total": 0}
    escena_de_gen, voces, palabras, ajenas = {}, {}, {}, set()
    for g in gens:
        if g.get("modality") not in ("audio", None) or (g.get("modality") is None and not g.get("content_url")):
            continue   # una imagen, un video o un texto del mismo flujo
        if g.get("modality") != "audio" or g.get("status") != "completed" or not g.get("content_url"):
            # m105: nunca en silencio (un estado escrito a mano sin modality dejó las voces sin bajar)
            print("AVISO generación %s: sin modality audio, status completed o content_url (%s · %s): no se baja"
                  % (g.get("id"), g.get("modality"), g.get("status")))
            continue
        n = escena_por_prompt(prompt_media.get(g.get("id")), g.get("duration_secs"))
        if n is None:
            n = escena_por_prompt(g.get("prompt"), g.get("duration_secs"))
        if n is None:   # m129: el estado puede traer las voces de otra parte (sesiones de dos partes en un solo estado)
            ajenas.add(g.get("id"))
            continue
        escena_de_gen[g.get("id")] = n
        if n not in voces or (g.get("created_at_unix_ms") or 0) >= (voces[n].get("created_at_unix_ms") or 0):
            voces[n] = g
    sin_casar, n_ajenas, respaldo = [], 0, {}
    for tr in trans:
        m = RE_GENERACION.search((tr.get("source") or {}).get("url") or "")
        if m and m.group(1) in ajenas:   # m129: el Scribe de una voz de otro TRABAJO
            n_ajenas += 1
            continue
        n = escena_de_gen.get(m.group(1)) if m else None
        if n is None:
            n = por_voz.get(texto_llano(tr.get("text")))
        if n is None:
            sin_casar.append(tr.get("generation_id"))
            continue
        # con pocas sesiones el MCP devuelve el estado en línea y la sesión lo guarda a mano: valen las `words` en línea
        palabras[n] = tr.get("words_download_url") or tr.get("words")
        respaldo[n] = tr.get("words")
        if not palabras[n]:
            sin_casar.append(tr.get("generation_id"))
            del palabras[n]
    de_la_voz = []
    for n, g in voces.items():   # sin Scribe: los tiempos por palabra de la propia voz (media[].words)
        ws = (media_de.get(g.get("id")) or {}).get("words")
        if isinstance(ws, list) and ws:
            if n not in palabras:
                palabras[n] = ws
                de_la_voz.append(n)
            elif not respaldo.get(n):
                respaldo[n] = ws
    if de_la_voz:
        print("descargar: las palabras de %d voz(es) salen de la propia voz (media[].words), sin Scribe" % len(de_la_voz))
    if ajenas:
        print("descargar: %d voz(es) y %d transcripción(es) del estado no son de este TRABAJO (otra parte u otro video): ignoradas"
              % (len(ajenas), n_ajenas))
    orden = lambda n: (0, n) if isinstance(n, int) else (1, int(n[4:]))  # noqa: E731
    cobrado = caracteres_cobrados = 0
    for n in sorted(voces, key=orden):
        bajar_voz(trabajo, n, voces[n]["content_url"])
        c = (voces[n].get("price") or {}).get("credits")
        gid = voces[n].get("id")
        if c is not None:
            cred["generaciones"][gid] = {"n": n, "creditos": round(c, 2)}
            cobrado, caracteres_cobrados = cobrado + c, caracteres_cobrados + int(largo.get(n) or 0)
        elif gid not in cred["generaciones"]:
            # m710: el estado no trae lo cobrado (vino sin generations[]): se estima con los caracteres del nodo y la
            # tasa medida (creditos_estimados) y se marca; un estado posterior con el precio real lo corrige
            cred["generaciones"][gid] = {"n": n, "creditos": creditos_estimados(int(largo.get(n) or 0)), "estimado": True}
    anotar_tasa(cobrado, caracteres_cobrados)
    for n in sorted(palabras, key=orden):
        bajar_palabras(trabajo, n, palabras[n], respaldo.get(n))
    if locales:   # la voz llegó sin palabras: se ponen por los silencios del audio (alinear_por_silencios), y se dice
        for n in sorted((n for n in voces if n not in palabras), key=orden):
            escribir_palabras_locales(trabajo, n, textos[n])
    for n in sorted(set(voces) | set(palabras), key=orden):   # las secuencias se cortan en sus escenas
        if isinstance(n, str) and n.startswith("sec_"):
            k = int(n[4:])
            if os.path.exists(os.path.join(trabajo, "audio", "voz_sec_%d.mp3" % k)) and os.path.exists(os.path.join(trabajo, "audio", "palabras_sec_%d.json" % k)):
                rc = partir_secuencia(trabajo, k, loc)
                if rc:
                    return rc
    if cred["generaciones"]:
        cred["total"] = round(sum(x["creditos"] for x in cred["generaciones"].values()), 2)
        escribir(ruta_cred, cred)
        print("creditos.json: %s créditos en %d generación(es)" % (cred["total"], len(cred["generaciones"])))
    faltan = ["voz_%d.mp3" % e["n"] for e in loc["escenas"] if not os.path.exists(os.path.join(trabajo, "audio", "voz_%d.mp3" % e["n"]))] + \
             ["palabras_%d.json" % e["n"] for e in loc["escenas"] if not os.path.exists(os.path.join(trabajo, "audio", "palabras_%d.json" % e["n"]))]
    if faltan:
        return falla("faltan en audio/: %s (rehaz esos nodos o pasa el estado que los trae)" % ", ".join(faltan))
    if sin_casar:
        # un palabras_N.json viejo quedaría junto a una voz nueva: los tiempos saldrían mal sin avisar
        return falla("transcripción sin escena o sin palabras: %s (el estado tiene que traer la voz de cada Scribe o sus "
                     "`words`/words_download_url)" % ", ".join(map(str, sin_casar)))
    return 0


# ---------- la voz llegó sin sus palabras, o solo llegaron las URL (2026-12-10; m663 m699 m729 m759 m813) ----------
# Cuando la respuesta de creative_get_flow_run_status llega AL CHAT (y no a un archivo), copiarla entera son 30–40 KB.
# Basta la URL de cada audio: `descargar --urls URL…`. El script baja cada uno, lo ESCUCHA con whisper.cpp (el de V11) para
# saber de qué nodo es (por su texto) y pone los tiempos por palabra por los silencios del audio (alinear_por_silencios:
# ± 0.1 s de los de la propia voz): sirven para montar, y se dice.
def whisper_palabras(mp3, base, modelo):
    """Un audio → [(palabra oída, inicio, fin)] con whisper.cpp palabra por palabra (None y el error si no se pudo)."""
    hilos = str(max(1, min(8, (os.cpu_count() or 2) // 2)))
    ff("-i", mp3, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", base + ".wav")
    r = subprocess.run(["whisper-cli", "-m", modelo, "-l", "es", "-np", "-ojf", "-ml", "1", "-sow", "-of", base, "-t", hilos, "-f", base + ".wav"],
                       capture_output=True, text=True)
    if r.returncode or not os.path.exists(base + ".json"):
        return None, (r.stderr or r.stdout).strip()[-300:]
    out = []
    for x in leer(base + ".json").get("transcription") or []:
        t = (x.get("text") or "").strip()
        if t and not t.startswith("["):
            out.append((t, x["offsets"]["from"] / 1000.0, x["offsets"]["to"] / 1000.0))
    for f in (base + ".wav", base + ".json"):
        if os.path.exists(f):
            os.remove(f)
    return out, None


SILENCIO_LOCAL = (-38, 0.16)   # dB y segundos: lo que cuenta como pausa al poner las palabras sin el estado


def tramos_hablados(mp3):
    """Los tramos con voz de un audio → ([(inicio, fin)], duración), quitando los silencios (ffmpeg silencedetect)."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", mp3, "-af", "silencedetect=noise=%ddB:d=%s" % SILENCIO_LOCAL, "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    ini = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", r)]
    fin = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r)]
    dur = ffprobe_dur(mp3)
    out, t = [], 0.0
    for a, b in zip(ini, fin + [dur] * (len(ini) - len(fin))):
        a = max(0.0, a)
        if a > t + 0.02:
            out.append((t, a))
        t = max(t, b)
    if t < dur - 0.02:
        out.append((t, dur))
    return out or [(0.0, dur)], dur


def alinear_por_silencios(texto, hablados):
    """Las palabras de `texto` (la locución, tal como se dice) repartidas por letras sobre los tramos con voz →
    [{text, start, end}]. La voz va a un ritmo casi parejo por letra y las pausas quedan fuera; cada pausa se lleva al límite
    entre palabras más cercano (mejor si ahí hay un signo de puntuación): una pausa nunca cae dentro de una palabra.
    Medido el 2026-12-10 contra los tiempos de la propia voz (14 escenas, 381 palabras; cifras en la guía voz-mcp.md).
    (Los tiempos palabra por palabra de whisper.cpp se equivocan hasta 1 s junto a las pausas: no se usan.)"""
    pals = re.sub(r"<[^>]+>", " ", texto or "").split()
    if not pals:
        return []
    signo = [bool(re.search(r"[.,:;?!…]$", w)) for w in pals]
    P = [len(re.sub(r"[\W_]", "", w)) + (2 if sg else 0) + 1 for w, sg in zip(pals, signo)]
    tot, habla = float(sum(P)), sum(b - a for a, b in hablados) or 1e-9
    cum = [0.0]
    for p in P:
        cum.append(cum[-1] + p)
    # a qué límite entre palabras va cada pausa: el más cercano a su sitio en el habla (un signo tira hacia sí)
    cortes, acum = [], 0.0
    for a, b in hablados[:-1]:
        acum += b - a
        f = acum / habla
        prev = cortes[-1] if cortes else 0
        cand = range(max(1, prev), len(pals))
        i = min(cand, key=lambda i: abs(cum[i] / tot - f) - (0.04 if signo[i - 1] else 0.0)) if len(cand) else prev
        cortes.append(max(i, prev))
    cortes.append(len(pals))
    out, i0 = [], 0
    for (a, b), i1 in zip(hablados, cortes):
        if i1 > i0:
            w = cum[i1] - cum[i0]
            for i in range(i0, i1):
                out.append({"text": pals[i], "start": round(a + (b - a) * (cum[i] - cum[i0]) / w, 3),
                            "end": round(a + (b - a) * (cum[i + 1] - cum[i0] - 1) / w, 3)})
        i0 = i1
    return out


def escribir_palabras_locales(trabajo, n, texto, modelo=None):
    """audio/voz_<n>.mp3 → audio/palabras_<n>.json sin el estado: por los silencios del audio (alinear_por_silencios)."""
    mp3 = os.path.join(trabajo, "audio", "voz_%s.mp3" % n)
    ws = alinear_por_silencios(texto, tramos_hablados(mp3)[0])
    escribir(os.path.join(trabajo, "audio", "palabras_%s.json" % n), ws)
    print("palabras_%s.json %d palabras · AVISO tiempos puestos por los silencios del audio (± 0.1 s; hasta 0.3 en una frase larga): "
          "el estado no traía las palabras de esta voz" % (n, len(ws)))
    return 0


URLS_PARECIDO = 0.72   # lo oído de un audio tiene que parecerse así a la locución de su nodo (y más que a la de cualquier otro)


def descargar_urls(trabajo, urls):
    """--urls: solo las URL de los audios (en cualquier orden). Cada uno se baja, se escucha y va al nodo cuya locución dice."""
    loc = leer(os.path.join(trabajo, "locucion.json"))
    modelo = modelo_whisper()
    if not whisper_listo(modelo):
        return falla("--urls necesita whisper-cli y su modelo (brew install whisper-cpp · make whisper) para saber de qué nodo es cada audio")
    por_escena = {e["n"]: e for e in loc["escenas"]}
    textos = {e["n"]: e["voz"] for e in loc["escenas"]}
    for s in loc.get("secuencias") or []:
        textos["sec_%d" % s["k"]] = " ".join(por_escena[n]["voz"] for n in s["escenas"])
    cred_ruta = os.path.join(trabajo, "audio", "creditos.json")
    cred = leer(cred_ruta) if os.path.exists(cred_ruta) else {"generaciones": {}, "total": 0}
    hechos = {}
    for k, url in enumerate(urls, 1):
        tmp = os.path.join(trabajo, "audio", "_url_%d.mp3" % k)
        urllib.request.urlretrieve(url, tmp)
        oidas, error = whisper_palabras(tmp, os.path.join(trabajo, "audio", "_url_%d" % k), modelo)
        if oidas is None:
            os.remove(tmp)
            return falla("whisper-cli falló con la URL %d: %s" % (k, error))
        oido = tokens_escucha(" ".join(w[0] for w in oidas))
        puntos = sorted(((difflib.SequenceMatcher(None, tokens_escucha(tx), oido, autojunk=False).ratio(), n) for n, tx in textos.items()),
                        key=lambda x: -x[0])
        mejor = puntos[0]
        if mejor[0] < URLS_PARECIDO or mejor[1] in hechos:
            os.remove(tmp)
            return falla("la URL %d no es la voz de ningún nodo de este guion (lo más parecido: %s, %d %%)%s · lo oído: «%s…»"
                         % (k, mejor[1], round(100 * mejor[0]), " · ese nodo ya llegó en otra URL" if mejor[1] in hechos else "",
                            " ".join(w[0] for w in oidas)[:80]))
        n = mejor[1]
        hechos[n] = url
        os.replace(tmp, os.path.join(trabajo, "audio", "voz_%s.mp3" % n))
        print("voz_%s.mp3 %.2f s (URL %d: %d %% igual a su locución)" % (n, ffprobe_dur(os.path.join(trabajo, "audio", "voz_%s.mp3" % n)), k, round(100 * mejor[0])))
        escribir_palabras_locales(trabajo, n, textos[n])
        g = RE_GENERACION.search(url)
        gid = g.group(1) if g else "url-%s" % hashlib.sha1(url.split("?")[0].encode("utf-8")).hexdigest()[:12]
        if gid not in cred["generaciones"]:
            cred["generaciones"][gid] = {"n": n, "creditos": creditos_estimados(len(textos[n])), "estimado": True}
    for n in sorted(hechos, key=lambda n: (0, n) if isinstance(n, int) else (1, int(n[4:]))):
        if isinstance(n, str) and n.startswith("sec_"):
            rc = partir_secuencia(trabajo, int(n[4:]), loc)
            if rc:
                return rc
    cred["total"] = round(sum(x["creditos"] for x in cred["generaciones"].values()), 2)
    escribir(cred_ruta, cred)
    print("creditos.json: %s créditos en %d generación(es) (los de --urls, estimados por caracteres)" % (cred["total"], len(cred["generaciones"])))
    return 0


def estado_de_nodos(trabajo, archivo):
    """--nodos: el estado del MCP llegó EN EL CHAT y no en un archivo (pasa con pocas sesiones) y copiarlo entero a mano
    son miles de caracteres. Basta un JSON con las dos URL de cada nodo que imprimió `voz`:
    {"s1": {"voz": "<content_url del audio>", "palabras": "<words_download_url de Scribe>", "creditos": 177}, "7": {…}}
    («s1» = la secuencia 1; «7» = la escena 7). Arma con locucion.json el estado que `descargar --estado` espera (el
    prompt de cada nodo sale de la locución) y lo deja en audio/estado_nodos.json."""
    loc = leer(os.path.join(trabajo, "locucion.json"))
    secs = {s["k"]: s for s in loc.get("secuencias") or []}
    escenas = {e["n"]: e for e in loc["escenas"]}
    gens, media, trans = [], [], []
    for clave, x in leer(archivo).items():
        m = re.match(r"^s(?:ec_)?(\d+)$", str(clave))
        if m and int(m.group(1)) in secs:
            prompt = secs[int(m.group(1))]["prompt"]
        elif str(clave).isdigit() and int(clave) in escenas:
            prompt = escenas[int(clave)].get("prompt") or escenas[int(clave)]["voz"]
        else:
            raise ValueError("--nodos: «%s» no es un nodo de `voz` (sN = secuencia N; un número = esa escena)" % clave)
        if not x.get("voz"):
            raise ValueError("--nodos: el nodo «%s» lleva `voz` (la URL del audio); `palabras` (words_download_url o la lista) es opcional: "
                             "sin ella se ponen por los silencios del audio" % clave)
        g = re.search(r"/content_generation/[^/]+/([^/]+)/", x["voz"])
        gid = g.group(1) if g else "nodo-%s" % clave
        gens.append({"id": gid, "status": "completed", "modality": "audio", "prompt": prompt, "content_url": x["voz"],
                     "price": {"credits": x.get("creditos") or creditos_estimados(len(prompt))}})
        media.append({"generation_id": gid, "prompt": prompt})
        if isinstance(x.get("palabras"), list):
            trans.append({"generation_id": "scribe-%s" % gid, "text": prompt, "words": x["palabras"], "source": {"url": x["voz"]}})
        elif x.get("palabras"):
            trans.append({"generation_id": "scribe-%s" % gid, "text": prompt, "words_download_url": x["palabras"], "source": {"url": x["voz"]}})
    ruta = os.path.join(trabajo, "audio", "estado_nodos.json")
    escribir(ruta, {"generations": gens, "media": media, "transcripts": trans, "all_completed": True})
    return ruta


def cmd_descargar(a):
    trabajo = os.path.abspath(a.trabajo)
    os.makedirs(os.path.join(trabajo, "audio"), exist_ok=True)   # preparar la crea; puede faltar si se movió la carpeta
    if getattr(a, "nodos", None):
        try:
            return descargar_estado(trabajo, [estado_de_nodos(trabajo, os.path.abspath(a.nodos))], locales=True)
        except ValueError as ex:
            return falla(str(ex))
    if getattr(a, "urls", None):
        return descargar_urls(trabajo, a.urls)
    if a.estado:
        # m441: una carpeta vale por todos sus archivos (el estado de cada lote o de cada parte guardado aparte)
        archivos = []
        for f in a.estado:
            if f != "-" and os.path.isdir(f):
                archivos += sorted(os.path.join(os.path.abspath(f), x) for x in os.listdir(f) if x.endswith((".json", ".txt")))
            else:
                archivos.append(f if f == "-" else os.path.abspath(f))
        if not archivos:
            return falla("--estado: la carpeta no tiene archivos .json ni .txt")
        return descargar_estado(trabajo, archivos, locales=True)
    origen, tipo = (a.voz, "voz") if a.voz else (a.palabras, "palabras")
    for n, url in sorted(leer(origen).items(), key=lambda kv: int(kv[0])):
        (bajar_voz if tipo == "voz" else bajar_palabras)(trabajo, n, url)
    return 0


def tono_falso(textos, salida_mp3, salida_json, pausa=0.0):
    """Fixture: un tono corto por palabra (para que el ducking y los efectos se prueben) con la duración que tendría la
    voz, y palabras repartidas por longitud; varios textos seguidos (una secuencia) llevan `pausa` s entre ellos."""
    cps_crudo = CPS / VELOCIDAD
    t, ws = 0.0, []
    for j, texto in enumerate(textos):
        if j:
            t += pausa
        for w in texto.split():
            d = (len(w) + 1) / cps_crudo
            ws.append({"text": w, "start": round(t, 3), "end": round(t + d * 0.85, 3)})
            t += d
    # el tono se escribe en un WAV con la stdlib (un aevalsrc con un between() por palabra no cabe en ffmpeg cuando la
    # secuencia pasa de ~40 s) y ffmpeg solo lo codifica
    sr = 44100
    muestras = array.array("h", bytes(2 * int(math.ceil(t * sr))))
    for w in ws:
        for i in range(int(w["start"] * sr), min(len(muestras), int(w["end"] * sr))):
            muestras[i] = int(0.28 * 32767 * math.sin(2 * math.pi * 165 * i / sr))
    wav = salida_mp3[:-4] + ".tono.wav"
    with wave.open(wav, "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(sr)
        f.writeframes(muestras.tobytes())
    ff("-i", wav, "-c:a", "libmp3lame", "-b:a", "64k", salida_mp3)
    os.remove(wav)
    escribir(salida_json, ws)


def creditos_de(trabajo, carpeta="audio"):
    """Los créditos de voz ya cobrados que guarda <TRABAJO>/<carpeta>/creditos.json (0 si no hay o la voz es falsa)."""
    try:
        total = leer(os.path.join(trabajo, carpeta, "creditos.json")).get("total") or 0
    except (OSError, ValueError):
        return 0
    return int(total) if isinstance(total, (int, float)) and not isinstance(total, bool) and total > 0 else 0


def cmd_voz_falsa(a):
    """Fixture: voz falsa por escena; con voz de corrido (locucion.voz_continua), por secuencia y luego `partir` la corta
    en sus escenas: la maqueta ejercita el corte sin créditos."""
    trabajo = os.path.abspath(a.trabajo)
    loc = leer(os.path.join(trabajo, "locucion.json"))
    audio = os.path.join(trabajo, "audio")
    # m595: la voz falsa nunca pisa una voz real ya pagada. --previa la aparta en audio.real/ (para ver el video mientras
    # vuelve el MCP de voz) y --restaurar la devuelve, dejando la falsa en audio.falsa/
    real, falsa = os.path.join(trabajo, "audio.real"), os.path.join(trabajo, "audio.falsa")
    if getattr(a, "restaurar", False):
        if os.path.isdir(audio) and creditos_de(trabajo):
            return falla("audio/ ya es la voz real (%d créditos): no hay nada que restaurar" % creditos_de(trabajo))
        if os.path.isdir(audio):
            shutil.rmtree(falsa, ignore_errors=True)
            os.rename(audio, falsa)
        if os.path.isdir(real):
            os.rename(real, audio)
            print("voz real de vuelta en audio/ (%d créditos); la falsa quedó en %s. Sigue con `voz --pendientes --plan`" % (creditos_de(trabajo), rel(falsa)))
        else:
            os.makedirs(audio, exist_ok=True)
            print("la voz falsa quedó en %s y audio/ está vacía: sigue con `voz --plan` (la voz real)" % rel(falsa))
        return 0
    if creditos_de(trabajo):
        if not getattr(a, "previa", False):
            return falla("audio/ trae voz real ya pagada (%d créditos): voz-falsa la pisaría. Para una previa mientras vuelve el MCP de voz: "
                         "voz-falsa %s --previa (la aparta en audio.real/); luego voz-falsa %s --restaurar" % (creditos_de(trabajo), rel(trabajo), rel(trabajo)))
        if os.path.exists(real):
            return falla("ya hay una voz real apartada en %s: corre voz-falsa %s --restaurar antes de otra previa" % (rel(real), rel(trabajo)))
        os.rename(audio, real)
        os.makedirs(audio)
        print("voz real apartada en %s (%d créditos, intacta); esta voz es FALSA: solo para ver el video. Cuando vuelva el MCP: voz-falsa %s --restaurar"
              % (rel(real), creditos_de(os.path.join(trabajo), "audio.real"), rel(trabajo)))
    os.makedirs(audio, exist_ok=True)
    en_sec = {n for s in (loc.get("secuencias") or []) if loc.get("voz_continua") for n in s["escenas"]}
    for e in loc["escenas"]:
        if e["n"] in en_sec:
            continue
        tono_falso([e["voz"]], os.path.join(audio, "voz_%d.mp3" % e["n"]), os.path.join(audio, "palabras_%d.json" % e["n"]))
    por_escena = {e["n"]: e for e in loc["escenas"]}
    for s in (loc.get("secuencias") or []) if loc.get("voz_continua") else []:
        tono_falso([por_escena[n]["voz"] for n in s["escenas"]], os.path.join(audio, "voz_sec_%d.mp3" % s["k"]),
                   os.path.join(audio, "palabras_sec_%d.json" % s["k"]), pausa=0.35)
        rc = partir_secuencia(trabajo, s["k"], loc)
        if rc:
            return rc
    print("voz falsa: %d escenas%s" % (len(loc["escenas"]), " (%d secuencia(s) de corrido, cortadas)" % len(loc.get("secuencias") or []) if en_sec else ""))
    return 0


def partir_secuencia(trabajo, k, loc):
    """Corta la voz de una secuencia (audio/voz_sec_K.mp3 + palabras_sec_K.json de Scribe) en voz_N.mp3 y palabras_N.json
    por escena: asigna las palabras de Scribe a cada escena en orden (criterio de V6; repara un token fundido o partido en
    la frontera) y corta a mitad del silencio entre la última palabra de una escena y la primera de la siguiente, con un
    wav intermedio (el corte exacto, sin cuadros de mp3). → 0 ok · 1 falla V6 (rehaz la secuencia o `voz --sueltas`)."""
    audio = os.path.join(trabajo, "audio")
    s = next((x for x in loc.get("secuencias") or [] if x["k"] == k), None)
    if not s:
        return falla("locucion.json no tiene la secuencia %d" % k)
    por_escena = {e["n"]: e for e in loc["escenas"]}
    ws = sin_etiquetas(leer(os.path.join(audio, "palabras_sec_%d.json" % k)))
    # las palabras del guion de toda la secuencia, en orden, con su escena: un token fundido o partido por Scribe puede
    # caer justo en la frontera entre dos escenas
    toks = [(n, tok) for n in s["escenas"] for tok in re.findall(r"\S+", por_escena[n]["voz"])]
    mios, j = {n: [] for n in s["escenas"]}, 0
    for i, (n, tok) in enumerate(toks):
        if j >= len(ws):
            return falla("V6 secuencia s%d (E%d): Scribe se quedó sin palabras en «%s» · rehaz la secuencia (o voz --sueltas)" % (k, n, tok))
        a, b = _norm(tok), _norm(ws[j]["text"])
        if a == b:
            mios[n].append(ws[j])
            j += 1
        elif i + 1 < len(toks) and b == a + _norm(toks[i + 1][1]):   # Scribe fundió dos palabras («residuales.Según»)
            w, p = ws[j], len(a) / max(1, len(b))
            corte = w["start"] + (w["end"] - w["start"]) * p
            mios[n].append({"text": tok, "start": w["start"], "end": round(corte, 3)})
            ws[j] = {"text": toks[i + 1][1], "start": round(corte, 3), "end": w["end"]}
        elif j + 1 < len(ws) and a == b + _norm(ws[j + 1]["text"]):   # Scribe partió una palabra
            mios[n].append({"text": tok, "start": ws[j]["start"], "end": ws[j + 1]["end"]})
            j += 2
        else:
            return falla("V6 secuencia s%d (E%d): «%s» en el guion, «%s» en Scribe (t=%.2f) · rehaz la secuencia (o voz --sueltas)"
                         % (k, n, tok, ws[j]["text"], ws[j]["start"]))
    if j < len(ws):
        return falla("V6 secuencia s%d: Scribe oyó %d palabra(s) de más al final («%s»)" % (k, len(ws) - j, ws[j]["text"]))
    escenas_ws = [(n, mios[n]) for n in s["escenas"]]
    if any(not m for _, m in escenas_ws):
        return falla("V6 secuencia s%d: una escena quedó sin palabras" % k)
    src = os.path.join(audio, "voz_sec_%d.mp3" % k)
    wav = os.path.join(audio, "voz_sec_%d.wav" % k)
    ff("-i", src, "-ar", "44100", "-ac", "1", wav)
    total = ffprobe_dur(wav)
    cortes = [0.0]
    for (_, a_ws), (_, b_ws) in zip(escenas_ws, escenas_ws[1:]):
        cortes.append(round((a_ws[-1]["end"] + b_ws[0]["start"]) / 2, 3))
    cortes.append(round(total, 3))
    for (n, mios), a, b in zip(escenas_ws, cortes, cortes[1:]):
        ff("-i", wav, "-af", "atrim=start=%.3f:end=%.3f,asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.004,afade=t=out:st=%.3f:d=0.004" % (a, b, max(0.0, b - a - 0.004)),
           "-c:a", "libmp3lame", "-b:a", "192k", os.path.join(audio, "voz_%d.mp3" % n))
        escribir(os.path.join(audio, "palabras_%d.json" % n), [{"text": w["text"], "start": round(w["start"] - a, 3), "end": round(w["end"] - a, 3)} for w in mios])
    ruta = os.path.join(audio, "secuencias.json")
    reg = leer(ruta) if os.path.exists(ruta) else {}
    reg[str(k)] = {"escenas": s["escenas"], "cortes_s": cortes}
    escribir(ruta, reg)
    print("secuencia s%d → %s (cortes en %s s)" % (k, ", ".join("voz_%d.mp3" % n for n in s["escenas"]), ", ".join("%.2f" % c for c in cortes[1:-1])))
    return 0


def cmd_partir(a):
    """Rehace el corte de una secuencia (o de todas) sin volver a bajar nada."""
    trabajo = os.path.abspath(a.trabajo)
    loc = leer(os.path.join(trabajo, "locucion.json"))
    ks = [a.secuencia] if a.secuencia else [s["k"] for s in loc.get("secuencias") or []]
    for k in ks:
        if not os.path.exists(os.path.join(trabajo, "audio", "voz_sec_%d.mp3" % k)):
            return falla("falta audio/voz_sec_%d.mp3" % k)
        rc = partir_secuencia(trabajo, k, loc)
        if rc:
            return rc
    return 0


# ---------- tiempos (V6) ----------
def _norm(w):
    return re.sub(r"[^\wáéíóúñü]", "", w.lower())


def convertido(s):
    """¿Este segmento se dice distinto de como se lee (una cifra, una unidad, una sigla)? Una escena que empieza a media
    oración («y acércale…») solo cambia la mayúscula que `mayuscula_inicial` le pone a la voz: es texto llano."""
    return bool(s["num"]) or len(s["p"]) != len(s["v"]) or s["p"].lower() != s["v"].lower()


def alinear(e, habladas):
    """Agrupa las palabras habladas en tokens de pantalla: cada segmento convertido (cifra, unidad) es UN token
    que dura lo que se tarda en decirlo; el texto llano va palabra por palabra, como se lee."""
    segs = e["segmentos"]
    voz, vista, dueno = "", "", []
    for k, s in enumerate(segs):
        voz += s["v"]
        vista += s["v"] if convertido(s) else s["p"]         # del mismo largo: la posición sirve para las dos
        dueno += [k if convertido(s) else None] * len(s["v"])
    palabras_ = list(re.finditer(r"\S+", voz))
    if len(palabras_) != len(habladas):
        raise ValueError("E%d: el texto tiene %d palabras y Scribe %d" % (e["n"], len(palabras_), len(habladas)))
    for m, h in zip(palabras_, habladas):
        if _norm(m.group()) != _norm(h["text"]):
            raise ValueError("E%d: «%s» en el guion, «%s» en Scribe (t=%.2f)" % (e["n"], m.group(), h["text"], h["start"]))
    toks = []
    for m, h in zip(palabras_, habladas):
        unidad = next((dueno[i] for i in range(m.start(), m.end()) if dueno[i] is not None), None)
        if unidad is not None and toks and toks[-1]["unidad"] == unidad:
            toks[-1]["end"], toks[-1]["fin_c"] = h["end"], m.end()
            continue
        toks.append({"unidad": unidad, "ini_c": m.start(), "fin_c": m.end(), "start": h["start"], "end": h["end"]})
    out = []
    for t in toks:
        if t["unidad"] is None:
            texto = vista[t["ini_c"]:t["fin_c"]]
        else:  # «dos.» → «1,596.2.»: el segmento en pantalla con la puntuación pegada
            s = segs[t["unidad"]]
            ini = sum(len(x["v"]) for x in segs[:t["unidad"]])
            texto = voz[t["ini_c"]:ini] + s["p"].strip() + voz[ini + len(s["v"]):t["fin_c"]]
        out.append({"text": texto, "start": t["start"], "end": t["end"],
                    "seg": segs[t["unidad"]] if t["unidad"] is not None else None})
    return out


# ---------- el plano de una foto ----------
# Cámara quieta (decisión del usuario, 2026-11-06: nada de mover por mover; referencias/flujo-video.md «Cámara»): los
# sub-planos por reloj (un encuadre nuevo cada 3–4.5 s) y el salto de cámara en las escenas sin foto se retiraron.
PLANO_LIBRE_S = 0.4         # V22: ningún cambio de plano a ± 0.4 s de una cifra, una tarjeta de persona o el titular
TERCIOS = [{"x": 0.42, "y": 0.30, "w": 0.16, "h": 0.2}, {"x": 0.18, "y": 0.30, "w": 0.16, "h": 0.2},
           {"x": 0.66, "y": 0.30, "w": 0.16, "h": 0.2}]


def planos_foto(focos, dur, cortes=(), evitar=(), personas=(), t0=0.0):
    """Los encuadres de una foto: [{t, foco, z: amplio|cerca, corte}] (la geometría la calcula la página con el tamaño
    real de la foto: video/noticia.html → camara()). La imagen cambia cuando cambia de qué se habla, no por reloj: un
    solo movimiento lento (la deriva de la página) y, a lo más, UN corte limpio a la cara de la persona que la voz
    nombra. `personas`: [(t, índice del foco)] — la tarjeta de persona; `focos`: las caras que encontró `historia.py
    focos` (sin focos, los tercios). `cortes` y `evitar` quedan en la firma por quienes aún los pasan: no deciden nada."""
    fs = [f for f in (focos or []) if isinstance(f, dict) and "x" in f] or TERCIOS
    planos = [{"t": round(t0, 3), "foco": None, "z": "amplio", "corte": False}]
    fijo = next(((round(t, 3), i) for t, i in sorted(personas) if t0 + 1.0 < t < dur - 1.5), None)
    if fijo:
        planos.append({"t": fijo[0], "foco": fijo[1] % len(fs), "z": "cerca", "corte": True, "persona": True})
    return planos, fs


def fin_oracion_desde(pal, k0=0):
    """Fin (s) de la oración de la voz que contiene el token k0: el `end` del primer token desde k0 que termina en
    . ! ? …; si no hay, el fin del último token."""
    for p in pal[k0:]:
        if p["text"].rstrip().endswith((".", "!", "?", "…")):
            return p["end"]
    return pal[-1]["end"] if pal else 0.0


def alinear_linea(palabras_linea, pal, t_ini, t_fin):
    """La línea de pantalla palabra a palabra en sincronía con la voz: cada palabra que la voz dice literal entra
    0.05 s antes de que la voz la diga (nunca antes de t_ini); las que no dice se reparten entre los anclajes vecinos
    (o entre t_ini y t_fin). Monótona, ≥ 0.12 s entre palabras. → (lista [{text, start}], índice del último token
    anclado o None)."""
    n = len(palabras_linea)
    if not n:
        return [], None
    # alineación óptima y monótona (bloques comunes más largos primero): una búsqueda voraz anclaba un «de» de la
    # pantalla al «de» de otra oración y dejaba la línea quieta hasta ahí. Un bloque de una sola palabra vacía no ancla
    anclas, k_ult = [None] * n, None
    ln, pn = [_norm(w) for w in palabras_linea], [_norm(w["text"]) for w in pal]
    for a, b, m in difflib.SequenceMatcher(None, ln, pn, autojunk=False).get_matching_blocks():
        if m == 1 and ln[a] in VACIAS:
            continue
        for q in range(m):
            if ln[a + q]:
                anclas[a + q], k_ult = max(t_ini, pal[b + q]["start"] - 0.05), b + q
    if all(a is None for a in anclas):   # la voz no dice ninguna palabra literal: reparto hasta el fin de la oración
        return repartir(palabras_linea, t_ini, t_fin), None
    # las palabras no dichas se agrupan como frase: justo antes de la siguiente dicha (o justo después de la última)
    out, j = [None] * n, 0
    while j < n:
        if anclas[j] is not None:
            out[j] = anclas[j]
            j += 1
            continue
        j2 = j
        while j2 < n and anclas[j2] is None:
            j2 += 1
        m = j2 - j
        for q in range(m):
            out[j + q] = max(t_ini, anclas[j2] - 0.12 * (m - q)) if j2 < n else out[j - 1] + 0.12 * (q + 1)
        j = j2
    for j in range(1, n):
        out[j] = max(out[j], out[j - 1] + 0.12)
    return [{"text": w, "start": round(t, 3), **({"dicha": True} if anclas[j] is not None else {})}
            for j, (w, t) in enumerate(zip(palabras_linea, out))], k_ult


def inicios_pasos(pasos_txt, pal, ini, fin_voz, n=0):
    """Cuándo entra cada paso de una escena explica: cuando la voz lo dice; los que la voz no dice literal se reparten
    entre sus vecinos (≥ 0.3 s entre pasos). m343 (2026-11-17, Banco Industrial): cada paso se alinea POR SEPARADO y en
    orden, desde la palabra donde terminó el anterior. Alinear todos juntos hacía calzar «BI» + «El Salvador» con un «BI,
    el grupo…» seis segundos después (el bloque de dos palabras ganaba al «BI» suelto de su sitio). Avisa si un paso
    queda > 3 s después de la primera vez (desde el paso anterior) que la voz dice su primera palabra."""
    n_p = len(pasos_txt)
    starts, desde = [None] * n_p, 0
    for k, paso in enumerate(pasos_txt):
        resto = pal[desde:]
        if not paso.split() or not resto:
            continue
        al, k_ult = alinear_linea(paso.split(), resto, ini, max(ini + 0.4, fin_voz - 0.3))
        primera = next((w for w in al if w.get("dicha")), None)
        if primera is None:
            continue
        starts[k] = max(ini, primera["start"] - 0.1)
        p0 = _norm(paso.split()[0])
        antes = next((w for w in resto if p0 and _norm(w["text"]) == p0), None)
        if antes is not None and primera["start"] - antes["start"] > 3.0:
            print("AVISO E%d explica: el paso «%s» entra a %.1f s, %.1f s después de la primera vez que la voz dice «%s» "
                  "(m343: revisa que el paso diga sus palabras en el orden de la voz)"
                  % (n, paso, primera["start"], primera["start"] - antes["start"], paso.split()[0]))
        if k_ult is not None:
            desde += k_ult + 1
    for k in range(n_p):
        if starts[k] is None:
            a = next((starts[j] for j in range(k - 1, -1, -1) if starts[j] is not None), None)
            b = next(((j, starts[j]) for j in range(k + 1, n_p) if starts[j] is not None), None)
            a = ini if a is None else a
            bj, bt = b if b else (n_p, max(a + 0.6, fin_voz - 0.5))
            starts[k] = a + (bt - a) * 1 / (bj - k + 1)
    for k in range(1, n_p):
        starts[k] = max(starts[k], starts[k - 1] + 0.3)
    return starts


def indice_frase(pal, frase):
    """Índice del token de la voz donde empieza `frase` (sus 2 primeras palabras, normalizadas), o None."""
    ws = [_norm(w) for w in dicho(frase).split() if _norm(w)]
    if not ws:
        return None
    ws = ws[:2]
    for k in range(len(pal) - len(ws) + 1):
        if all(_norm(pal[k + q]["text"]) == ws[q] for q in range(len(ws))):
            return k
    return None


def clave(v):
    return ("%f" % v).rstrip("0").rstrip(".")


def valor_de(texto):
    m = re.search(NE.NUM, texto or "")
    return float(m.group().replace(",", "")) if m else None


def repartir(palabras_, t0, t1, minimo=0.18):
    """Palabras repartidas uniformemente en [t0, t1] (≥ `minimo` s por palabra, comprimiendo hacia t1 si no caben)."""
    n = max(1, len(palabras_))
    paso = max(minimo, (t1 - t0) / n) if n > 1 else 0
    ini = min(t0, max(0.0, t1 - paso * (n - 1)))
    return [{"text": w, "start": round(ini + paso * k, 3)} for k, w in enumerate(palabras_)]


UNIDADES_LLENADO = (1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 25000, 50000, 100000)
LLENADO_PUNTOS = 240   # puntos máximos del visual llenado (cada punto = u unidades)


def tiempos_visual(vis, pal, fin_1, fin_voz):
    """El visual del gancho sincronizado con la voz (gancho.html lee S.V): está entero en el cuadro 0 (R12: miniatura y
    bucle) y cada número cambia cuando la voz lo dice → (V, eventos, efectos)."""
    def dicho(v):
        w = next((x for x in pal if v is not None and x.get("clave") == clave(v)), None)
        return [w["start"], w["end"]] if w else None
    tipo, V_ = vis.get("tipo"), {k: v for k, v in vis.items()}
    ev, sfx = [(0.0, "visual")], []
    if tipo == "llenado":
        cap, tot = vis["capacidad"], vis["total"]
        u = next(x for x in UNIDADES_LLENADO + (10 ** 9,) if tot / x <= LLENADO_PUNTOS)
        d = dicho(tot)
        a = d[0] if d else max(0.6, fin_1 - 1.6)
        b = max(a + 0.9, d[1] + 0.1 if d else a + 1.3)
        V_.update(u=u, puntos=math.ceil(tot / u), dentro=max(1, round(cap / u)), desborde=[round(a, 3), round(min(b, fin_voz + 0.6), 3)])
        ev += [(a, "desborde"), (V_["desborde"][1], "desborde_fin")]
        sfx += [(a, "whoosh"), (V_["desborde"][1], "resolucion")]
    elif tipo == "pareja":
        da, db = dicho(vis["a"]["valor"]), dicho(vis["b"]["valor"])
        tb = db[0] if db else max(0.8, fin_1 - 1.0)
        V_["t_a"] = round(da[0] if da and da[0] < tb else 0.15, 3)
        V_["t_b"] = [round(tb, 3), round(max(tb + 0.9, db[1] + 0.2 if db else tb + 1.2), 3)]
        ev += [(V_["t_b"][0], "pareja"), (V_["t_b"][1], "pareja_fin")]
        sfx += [(V_["t_b"][0], "whoosh"), (V_["t_b"][1], "pulso")]
    elif tipo == "figuras":
        dk = dicho(vis["k"])
        t = dk[0] if dk else max(0.8, fin_1 - 1.2)
        V_["destacadas"] = round(t, 3)
        paso = min(0.08, 0.9 / max(1, vis["k"]))
        ev += [(t, "destacadas"), (t + paso * vis["k"], "destacadas_fin")]
        sfx += [(t + paso * j, "tic") for j in range(min(vis["k"], 10))] + [(t + paso * vis["k"] + 0.1, "resolucion")]
    elif tipo == "lugar":
        claves_l = [_plano(vis.get("nombre"))] + [w for w in _plano(vis.get("etiqueta")).split() if len(w) >= 4 and w not in STOP]
        w = next((x for x in pal if any(c and _plano(x["text"]) and c.split()[0] == _plano(x["text"]) for c in claves_l)), None)
        t = w["start"] if w else 0.8
        V_["pin"] = round(t, 3)
        ev += [(t, "pin"), (t + 0.6, "pin_fin")]
        sfx += [(t, "foco")]
    V_.pop("numeros", None)
    return V_, ev, sfx


# ---------- V16: la voz no se corta dentro de un nombre ni de una cifra ----------
APRETAR_DB, APRETAR_MIN_S, APRETAR_DEJA_S = -35, 0.06, 0.03   # silencio que cuenta; lo que queda tras apretarlo
# desde cuánto se aprieta: dentro de una palabra, más que el cierre de una oclusiva («p», «t»: ≤ 0.1 s); entre dos
# palabras de la misma cifra o el mismo nombre, más que la juntura normal del habla de corrido
APRETAR_DENTRO_S, APRETAR_ENTRE_S = 0.10, 0.08
NEXOS_NOMBRE = {"de", "del", "la", "las", "los"}               # «Pérez de Antón», «Los Angeles Times»
# m335 (2026-11-17, Litegua): siglas que la voz dice por su forma larga y que Scribe deja escritas como sigla («S.A.»
# dura lo de «sociedad anónima»): V16 mide su largo contra la forma larga y no aprieta el silencio entre sus palabras
SIGLAS_FORMA_LARGA = {"SA": "sociedad anónima", "SRL": "sociedad de responsabilidad limitada",
                      "CV": "capital variable", "Ltda": "limitada", "Cía": "compañía", "Hnos": "hermanos"}


def sigla_dicha_aparte(texto):
    """m284 y m335: ¿la palabra de Scribe es una sigla que se dice en varios golpes de voz? Una con «&» («E&N» = «e
    ene») o una de SIGLAS_FORMA_LARGA («S.A.» = «sociedad anónima»): el silencio entre sus partes es el del habla, no
    un corte de la voz, y V16 no lo aprieta."""
    t = texto or ""
    return "&" in t or re.sub(r"[^\wáéíóúñü]", "", t) in SIGLAS_FORMA_LARGA


def silencios(ruta):
    """Intervalos (s) de silencio de un audio con silencedetect."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", ruta, "-af",
                        "silencedetect=noise=%ddB:d=%.2f" % (APRETAR_DB, APRETAR_MIN_S), "-f", "null", "-"],
                       capture_output=True, text=True)
    ini, out = None, []
    for m in re.finditer(r"silence_(start|end): (-?[\d.]+)", r.stderr):
        if m.group(1) == "start":
            ini = max(0.0, float(m.group(2)))
        elif ini is not None:
            fin = float(m.group(2))
            if out and ini - out[-1][1] < 0.02:   # silencedetect parte un mismo silencio en tramos pegados
                out[-1] = (out[-1][0], fin)
            else:
                out.append((ini, fin))
            ini = None
    return out


def unidades_continuas(e, ws):
    """Por palabra de Scribe, la unidad que se dice de corrido (o None): cada cifra (segmento `convertido`, como en
    `alinear`) y cada nombre propio (palabras seguidas con mayúscula o siglas, unidas por de/del/la/las/los; la corrida
    acaba en coma, punto o dos puntos)."""
    segs = e.get("segmentos") or [{"p": e.get("voz") or "", "v": e.get("voz") or "", "num": False}]
    voz, dueno = "", []
    for k, s in enumerate(segs):
        voz += s["v"]
        dueno += [k if convertido(s) else None] * len(s["v"])
    toks = list(re.finditer(r"\S+", voz))
    if len(toks) != len(ws):
        return [None] * len(ws)   # V6 lo dirá en alinear; sin alineación no se aprieta nada
    def limpio(m):
        return m.group().strip("¿¡«»\"'()")

    uni, nombre, en_nombre = [], 0, False
    for i, m in enumerate(toks):
        cifra = next((dueno[c] for c in range(m.start(), m.end()) if dueno[c] is not None), None)
        if cifra is not None:
            uni.append(("c", cifra))
            en_nombre = False
            continue
        cap = limpio(m)[:1].isupper()
        nexo = en_nombre and limpio(m).lower() in NEXOS_NOMBRE and i + 1 < len(toks) and limpio(toks[i + 1])[:1].isupper()
        if cap or nexo:
            if not en_nombre:
                nombre += 1
            uni.append(("n", nombre))
            en_nombre = not re.search(r"[,.;:?!…»]$", m.group())
        else:
            uni.append(None)
            en_nombre = False
    return uni


def apretar_voz(src, ws, e, dst_wav, fijos=()):
    """V16: quita el silencio que la voz metió DENTRO de una palabra («B…BC») o entre dos palabras de la misma cifra o
    del mismo nombre («dos mil… dos»): lo deja en APRETAR_DEJA_S. Escribe dst_wav (sin tocar src) y devuelve las
    palabras con sus tiempos movidos, lo recortado [{palabra, quitado_s}], los avisos de palabra alargada sin silencio y
    los tramos `fijos` (m427: audio de archivo, [inicio, fin]; ahí no se aprieta ni se avisa nada) en el tiempo apretado."""
    uni = unidades_continuas(e, ws)
    cortes, recortes = [], []
    for a, b in silencios(src):
        if en_tramo(a, b, fijos):
            continue   # m427: el silencio del audio de archivo es del documento, no un corte de la voz
        dentro = next((w for w in ws if a >= w["start"] + 0.03 and b <= w["end"] - 0.05), None) if b - a >= APRETAR_DENTRO_S else None
        if dentro is not None and sigla_dicha_aparte(dentro.get("text")):
            dentro = None   # m284/m335: «e … ene», «sociedad … anónima»: la pausa es del habla, no un corte
        entre = next((i for i in range(len(ws) - 1) if uni[i] and uni[i] == uni[i + 1]
                      and ws[i]["end"] - 0.05 <= (a + b) / 2 <= ws[i + 1]["start"] + 0.05), None) if b - a >= APRETAR_ENTRE_S else None
        if dentro is None and entre is None:
            continue
        x0, x1 = a + APRETAR_DEJA_S / 2, b - APRETAR_DEJA_S / 2
        cortes.append((x0, x1))
        palabra = dentro["text"] if dentro is not None else "%s %s" % (ws[entre]["text"], ws[entre + 1]["text"])
        recortes.append({"palabra": palabra.strip(",.;:"), "quitado_s": round(x1 - x0, 3)})

    def mover(t):
        return t - sum(min(max(t - x0, 0.0), x1 - x0) for x0, x1 in cortes)

    if cortes:
        sel = "+".join("between(t,%.4f,%.4f)" % c for c in cortes)
        ff("-i", src, "-af", "aselect='not(%s)',asetpts=N/SR/TB" % sel, "-ar", "44100", dst_wav)
    else:
        ff("-i", src, "-ar", "44100", dst_wav)
    movidas = [dict(w, start=round(mover(w["start"]), 3), end=round(mover(w["end"]), 3)) for w in ws]
    # alargada sin silencio: una palabra de cifra o de nombre que dura mucho más de lo que pide su largo
    sil = silencios(dst_wav) if cortes else silencios(src)
    avisos = []
    for w, w0, u in zip(movidas, ws, uni):
        if not u or en_tramo(w0["start"], w0["end"], fijos):
            continue
        limpio = re.sub(r"[^\wáéíóúñü]", "", w["text"])
        tabla = NE.sigla_de(limpio)
        sigla = limpio.isupper() and 2 <= len(limpio) <= 5
        if limpio in SIGLAS_FORMA_LARGA:   # m335: «S.A.» dicha «sociedad anónima» dura lo de su forma larga
            esperado = 0.085 * len(SIGLAS_FORMA_LARGA[limpio].replace(" ", "")) + 0.1 * len(SIGLAS_FORMA_LARGA[limpio].split())
        elif tabla and tabla[1] == "palabra":   # V20: se dice de corrido, dura lo de una palabra
            esperado = SIGLA_S_LETRA * len(limpio) + SIGLA_S_BASE
        else:
            esperado = 0.3 * len(limpio) if sigla else 0.085 * len(limpio) + 0.1
        dur = (w["end"] - w["start"]) - sum(max(0.0, min(b, w["end"]) - max(a, w["start"])) for a, b in sil)
        if dur > 0.5 and dur > 1.6 * esperado:
            avisos.append("«%s» dura %.2f s (esperado ≈ %.2f s)" % (limpio, dur, esperado))
    return movidas, recortes, avisos, [(mover(x), mover(y)) for x, y in fijos]


# ---------- V20: una sigla que se dice como palabra («Cicig») no puede sonar deletreada ----------
SIGLA_S_LETRA, SIGLA_S_BASE = 0.12, 0.25   # medido 2026-11-06: CICIG junta 0.51–0.64 s, deletreada 0.96–1.07 s
SIGLA_S_FINAL = 0.35   # margen de V20 al final de una oración (medido: «Sat.» 0.65–0.70 s, «Cicig.» 0.91 s, dichas juntas)
V20_FALLAS = []


# ---------- V23: la voz se trabó («la… la Señora») ----------
# una palabra átona (artículo, preposición, conjunción: «la», «y», «de») que en Scribe dura más de TRABA_S sin contar
# silencios es un titubeo de ElevenLabs (repite o arrastra la sílaba). Calibrado 2026-11-07 sobre 608 escenas grabadas:
# dos casos, los dos reales («la» de La Línea P4 E10, whisper oyó «la Dos y las ea la Señora»; «si» de Volcán hora a
# hora E10, oyó «o si se»). Las siglas («CNN», «BBC») y las tónicas («ron», «Así») duran más sin trabarse: no cuentan.
TRABA_S = 0.45
ATONAS = {"la", "el", "lo", "los", "las", "un", "una", "y", "e", "o", "u", "ni", "de", "del", "a", "al", "en", "con", "por",
          "que", "se", "su", "sus", "le", "les", "si", "me", "te", "mi", "tu"}


def voz_trabada(ws, n, sil=()):
    """V23 sobre las palabras de Scribe (antes de V16 y atempo) → fallas con su retoma."""
    out = []
    for w in ws:
        limpio = re.sub(r"[^\wáéíóúñü]", "", w.get("text") or "")
        if limpio not in ATONAS:   # en minúsculas: «Y» al abrir una oración sí cuenta, «CNN» o «SA» no
            if not (limpio[:1].isupper() and limpio[1:] == limpio[1:].lower() and limpio.lower() in ATONAS):
                continue
            limpio = limpio.lower()
        dur = (w["end"] - w["start"]) - sum(max(0.0, min(b, w["end"]) - max(a, w["start"])) for a, b in sil)
        if dur > TRABA_S:
            out.append("V23 E%d: «%s» dura %.2f s: la voz se trabó (titubeo o sílaba repetida) · retoma esa escena "
                       "(borra audio/palabras_%d.json y corre voz --pendientes --sueltas)" % (n, limpio, dur, n))
    return out


def siglas_deletreadas(ws, n):
    """V20 sobre las palabras de Scribe (antes de V16 y atempo): cada sigla «palabra» de NE.SIGLAS que dura más de
    SIGLA_S_LETRA por letra + SIGLA_S_BASE se oyó deletreada → falla con su retoma."""
    out = []
    for w in ws:
        s = NE.sigla_de(w.get("text"))
        if not s or s[1] != "palabra":
            continue
        dur = w["end"] - w["start"]
        tope = SIGLA_S_LETRA * len(s[0]) + SIGLA_S_BASE
        if str(w.get("text") or "").rstrip().endswith((".", "?", "!", "…")):
            tope += SIGLA_S_FINAL   # fin de oración: Scribe mete el alargamiento final en la palabra («la Sat.» 0.70 s)
        if dur > tope:
            out.append("V20 E%d «%s» dura %.2f s (tope %.2f s): sonó deletreada · retoma esa escena (voz --sueltas %d)"
                       % (n, s[0], dur, tope, n))
    return out


# ---------- m427: tramos de audio de archivo (una cita con su audio real, m421) ----------
# `audio/archivo_N.json` = {"tramos": [[inicio_s, fin_s], …]} en segundos de voz_N.mp3 tal como quedó (antes de
# `tiempos`): lo que cae dentro no se acelera (atempo) ni se aprieta ni se mide (V16, V20, V23). Lo escribe quien mete
# el audio de archivo en voz_N.mp3 (historia.py, escena `cita` con `audio`); referencias/flujo-video.md § V16.
def tramos_archivo(trabajo, n):
    """[(inicio, fin)] ordenados de audio/archivo_N.json (vacío si no hay); un tramo mal escrito es un error."""
    ruta = os.path.join(trabajo, "audio", "archivo_%d.json" % n)
    if not os.path.exists(ruta):
        return []
    d = leer(ruta)
    tramos = d.get("tramos") if isinstance(d, dict) else d
    out = []
    for t in tramos or []:
        if not (isinstance(t, (list, tuple)) and len(t) == 2 and 0 <= float(t[0]) < float(t[1])):
            raise ValueError("%s: cada tramo es [inicio_s, fin_s] con inicio < fin (hay %r)" % (rel(ruta), t))
        out.append((float(t[0]), float(t[1])))
    return sorted(out)


def en_tramo(a, b, tramos):
    """¿El intervalo [a, b] toca algún tramo de archivo?"""
    return any(a < y and b > x for x, y in tramos)


def tiempo_acelerado(t, tramos, velocidad=VELOCIDAD):
    """El segundo t del audio apretado, en el audio final: fuera de los tramos de archivo corre a `velocidad`; dentro, 1:1."""
    out, pos = 0.0, 0.0
    for x, y in tramos:
        if t <= x:
            break
        out += (x - pos) / velocidad + (min(t, y) - x)
        pos = min(t, y)
        if t <= y:
            return out
    return out + (t - pos) / velocidad


def acelerar(wav, dst, tramos):
    """atempo a VELOCIDAD salvo en los tramos de archivo (m427), que pasan tal cual."""
    if not tramos:
        ff("-i", wav, "-af", "atempo=%s" % VELOCIDAD, "-c:a", "libmp3lame", "-b:a", "192k", dst)
        return
    cortes, pos = [], 0.0
    for x, y in tramos:
        if x > pos:
            cortes.append((pos, x, True))
        cortes.append((x, y, False))
        pos = y
    cortes.append((pos, None, True))
    partes = ["[0:a]atrim=start=%.4f%s,asetpts=PTS-STARTPTS%s[p%d]" % (a, ":end=%.4f" % b if b is not None else "",
              ",atempo=%s" % VELOCIDAD if rapido else "", k) for k, (a, b, rapido) in enumerate(cortes)]
    filtro = ";".join(partes) + ";" + "".join("[p%d]" % k for k in range(len(cortes))) + "concat=n=%d:v=0:a=1[out]" % len(cortes)
    ff("-i", wav, "-filter_complex", filtro, "-map", "[out]", "-c:a", "libmp3lame", "-b:a", "192k", dst)


def voz_de_escena(trabajo, e):
    """V16 + atempo: aprieta la voz de la escena (voz_N.mp3 queda intacto) y la acelera a VELOCIDAD en voz_N_r.mp3.
    Devuelve las palabras habladas en el tiempo final, lo recortado y los avisos (lo comparten /video y
    /historia). Los tramos de audio de archivo (audio/archivo_N.json, m427) no se aprietan, ni se aceleran, ni se miden."""
    n = e["n"]
    audio = os.path.join(trabajo, "audio")
    src, wav, dst = [os.path.join(audio, x % n) for x in ("voz_%d.mp3", "voz_%d_apretada.wav", "voz_%d_r.mp3")]
    ws = sin_etiquetas(leer(os.path.join(audio, "palabras_%d.json" % n)))
    fijos = tramos_archivo(trabajo, n)
    medibles = [w for w in ws if not en_tramo(w["start"], w["end"], fijos)]
    V20_FALLAS.extend(siglas_deletreadas(medibles, n))
    V20_FALLAS.extend(voz_trabada(medibles, n, silencios(src)))   # V23 (va en la misma lista: fallas de la voz real)
    ws, recortes, avisos, fijos = apretar_voz(src, ws, e, wav, fijos)   # fijos: ya en el tiempo del audio apretado
    acelerar(wav, dst, fijos)
    os.remove(wav)
    for r in recortes:
        print("V16 E%d «%s» −%.2f s de silencio dentro del nombre o la cifra (apretado)" % (n, r["palabra"], r["quitado_s"]))
    habladas = [dict(w, start=tiempo_acelerado(w["start"], fijos), end=tiempo_acelerado(w["end"], fijos)) for w in ws]
    return habladas, recortes, ["V16 E%d %s: suena alargada sin silencio · retoma esa escena (voz --sueltas %d)" % (n, x, n)
                                for x in avisos]


# ---------- el botón «Seguir» del cierre (video/cierre.html) ----------
SEGUIR_CLIC_S, SEGUIR_CAMPANA_S = 0.9, 0.5   # tras «Sígueme en»: el cursor toca el botón; luego suena la campana


def tiempos_seguir(S, invitacion=()):
    """T.clic (el cursor toca «Seguir» y pasa a «Siguiendo») y T.campana (la campana con su punto); con la invitación
    de /serie («Sígueme: en la segunda parte…»), el clic cae al terminar «Sígueme». Devuelve (eventos, sfx): «voto» en
    el clic y «tic» en la primera campana (las siguientes sacudidas van mudas: V22)."""
    T = S["T"]
    clic = T["sigue"] + SEGUIR_CLIC_S
    w0 = next(iter(invitacion), None)
    if w0 and _norm(w0.get("text")) == "sigueme":
        clic = max(clic, w0["end"] + 0.05)
    T["clic"] = round(clic, 3)
    T["campana"] = round(clic + SEGUIR_CAMPANA_S, 3)
    return [(T["clic"], "clic"), (T["campana"], "campana")], [(T["clic"], "voto"), (T["campana"], "tic")]


# «Sígueme» a mitad del video (decisión del usuario, 2026-11-10): sin cortar la escena, el botón animado sin cuenta
# aparece hacia la mitad, en el hueco del chip de arriba a la derecha (video/comun.js: V.seguir). Gate V25.
SEGUIR_MEDIO_MIN_S = 45.0            # un video más corto no lo lleva (/sabias)
SEGUIR_MEDIO_TRAMO = (0.40, 0.65)    # dónde puede caer, como fracción del video
SEGUIR_MEDIO_DUR_S = 3.4             # lo que dura el gesto completo (entra, clic, campana, sale)
SEGUIR_MEDIO_SIN = ("gancho", "cierre", "adivina", "toma", "capitulo")


TIC_SUELTO_CADA_S = 5.0   # un `tic` suelto (no el tren de un conteo) cada 5 s como mucho en todo el video


def ralear_tics(escenas):
    """Hasta 19 `tic` por parte sonaban en Bancafé (uno por titular, cifra, chip…). Un tic suelto (sin otro tic a < 0.6 s en
    su escena: eso es un conteo y se queda) no suena si el anterior suelto fue hace menos de TIC_SUELTO_CADA_S."""
    t, ult, quitados = 0.0, -99.0, 0
    for S in escenas:
        tics = [x["t"] for x in S.get("sfx") or [] if x["id"] == "tic"]
        out = []
        for x in S.get("sfx") or []:
            suelto = x["id"] == "tic" and not x.get("seguir") and not any(0 < abs(x["t"] - y) < 0.6 for y in tics)
            if suelto and S.get("tipo") != "cierre":
                if t + x["t"] - ult < TIC_SUELTO_CADA_S:
                    quitados += 1
                    continue
                ult = t + x["t"]
            out.append(x)
        S["sfx"] = out
        t += S["dur"] - TRANSICION
    return quitados


# V26 señalización (Mayer: resaltar lo esencial cuando se dice, 26 de 28 pruebas a favor; referencias/analisis/
# investigacion.md §1): una cifra que la voz dice se señala en pantalla en ese momento (entra, se cuenta, se resalta o
# la cámara va a ella). Los años no cuentan. Aviso: lo corrige el guion (un `cifra`, un golpe, una tarjeta).
SENAL_VENTANA_S = 0.6
SENAL_NO = ("fin", "entrada", "oracion", "seguir", "pregunta", "acto_fin", "acto_cuenta_fin")
RE_ANIO_SUELTO = re.compile(r"^\D*(1[89]|20)\d\d\D*$")


def sin_senal(S):
    """Las cifras dichas en la escena que nada señala en pantalla a ± SENAL_VENTANA_S → [(texto, segundo)]."""
    if (S.get("tipo") or "") in ("cierre", "gancho") or S.get("plantilla") == "cierre":
        return []
    ts = [x["t"] for x in S.get("eventos") or [] if x.get("tipo") not in SENAL_NO]
    out = []
    for w in S.get("palabras") or []:
        if not w.get("num") or RE_ANIO_SUELTO.match(w.get("text") or ""):
            continue
        if not any(abs(t - w["start"]) <= SENAL_VENTANA_S for t in ts):
            out.append((w["text"].strip(".,;:"), round(w["start"], 1)))
    return out


def marcar_seguir(escenas, total=None):
    """Marca UNA escena con `seguir: {desde}` (segundo local): la que contiene el 50 % del video o, si no puede llevarlo
    (gancho, cierre, adivina, toma, rótulo de capítulo, un chip en ese hueco, o no caben sus 3.4 s tras el rótulo de
    acto), la más cercana dentro del 40–65 %. Añade «voto» y «tic» si no pisan otro efecto (V22). Devuelve las fallas
    V25 ([] si quedó puesto o el video es corto)."""
    for S in escenas:
        if S.pop("seguir", None):
            S["sfx"] = [x for x in S.get("sfx") or [] if not x.get("seguir")]
            S["eventos"] = [x for x in S.get("eventos") or [] if x.get("tipo") != "seguir"]
    offs, t = [], 0.0
    for S in escenas:
        offs.append(t)
        t += S["dur"] - TRANSICION
    total = total or (t + TRANSICION if escenas else 0)
    if total < SEGUIR_MEDIO_MIN_S:
        return []
    a, b = SEGUIR_MEDIO_TRAMO[0] * total, SEGUIR_MEDIO_TRAMO[1] * total
    cands = []
    for S, off in zip(escenas, offs):
        tipo = S.get("tipo") or ("cierre" if S.get("plantilla") == "cierre" else "tarjeta")
        if tipo in SEGUIR_MEDIO_SIN or S.get("toma") or S.get("ejemplo") or S.get("n") == 1 or S.get("pregunta"):
            continue
        ch = S.get("chip") or {}
        if ch.get("texto") and ch.get("pos") != "abajo":
            continue
        t0 = max(TRANSICION + 0.3, ((S.get("R") or {}).get("fin") or 0) + 0.2)
        t1 = S["dur"] - TRANSICION - SEGUIR_MEDIO_DUR_S
        lo, hi = max(t0, a - off), min(t1, b - off)
        if lo > hi:
            continue
        desde = min(hi, max(lo, 0.5 * total - off))
        cands.append((abs(off + desde - 0.5 * total), desde, S))
    if not cands:
        return ["V25 ninguna escena entre el %d %% y el %d %% del video puede llevar el «Sígueme» de la mitad (3.4 s libres, "
                "sin chip arriba ni rótulo de acto)" % (100 * SEGUIR_MEDIO_TRAMO[0], 100 * SEGUIR_MEDIO_TRAMO[1])]
    _, desde, S = min(cands, key=lambda x: x[0])
    desde = round(desde, 3)
    S["seguir"] = {"desde": desde}
    if S.get("chips"):   # la etiqueta chica de una serie (chips_parte) le deja su hueco al «Sígueme»
        S["chips"] = [c for c in S["chips"] if c.get("id") != "etq"]
    S["eventos"] = sorted((S.get("eventos") or []) + [{"t": desde, "tipo": "seguir"}], key=lambda x: x["t"])
    sfx = list(S.get("sfx") or [])
    for dt, k in ((SEGUIR_CLIC_S, "voto"), (SEGUIR_CLIC_S + SEGUIR_CAMPANA_S, "tic")):
        tt = round(desde + dt, 3)
        if all(abs(tt - x["t"]) >= SFX_SEPARACION_S for x in sfx):
            sfx.append({"t": tt, "id": k, "seguir": True})
    S["sfx"] = sorted(sfx, key=lambda x: x["t"])
    return []


def cmd_tiempos(a):
    trabajo = os.path.abspath(a.trabajo)
    st, loc = estado(trabajo), leer(os.path.join(trabajo, "locucion.json"))
    g = leer(os.path.join(trabajo, "guion.json"))
    beats = {t["n"]: t.get("beat") for t in st["tarjetas"]}
    notas = {t["n"]: t.get("nota") for t in st["tarjetas"]}
    anios_tarjeta = {t["n"]: t.get("anios") or [] for t in st["tarjetas"]}
    datos_t = {t["n"]: t.get("datos") for t in st["tarjetas"]}
    pago_n = (loc.get("promesa") or {}).get("pago")
    promesa_en, promesa_txt = (loc.get("promesa") or {}).get("en"), (loc.get("promesa") or {}).get("texto")
    # el giro: la escena «pero» cuyo tuit tiene beat giro; si no hay, el primer «pero»
    peros = [e["n"] for e in loc["escenas"] if e.get("enlace") == "pero"]
    giro_n = next((e["n"] for e in loc["escenas"] if e.get("enlace") == "pero" and beats.get(e.get("tuit")) == "giro"),
                  next((e["n"] for e in loc["escenas"] if e["n"] > 2 and beats.get(e.get("tuit")) == "giro"), peros[0] if peros else None))
    escenas, avisos = [], []
    V20_FALLAS.clear()
    for e in loc["escenas"]:
        n, tipo = e["n"], e.get("tipo") or ("cierre" if e["plantilla"] == "cierre" else "tarjeta")
        dst = os.path.join(trabajo, "audio", "voz_%d_r.mp3" % n)
        habladas, apretado, av16 = voz_de_escena(trabajo, e)
        avisos += av16
        try:
            ps = alinear(e, habladas)
        except ValueError as ex:
            return falla("V6 %s · rehaz la voz de esa escena" % ex)
        cierre = tipo == "cierre"
        fin_voz = ps[-1]["end"]
        k_e = loc["escenas"].index(e)
        sec = e.get("secuencia")
        cola = e.get("cola") if isinstance(e.get("cola"), (int, float)) else (COLA_CIERRE if cierre else COLA)
        audio_s = ffprobe_dur(dst)
        dur = round(audio_s + cola, 3)
        pal = []
        for k, p in enumerate(ps):
            w = {"text": p["text"], "start": round(p["start"], 3), "end": round(p["end"], 3)}
            seg = p["seg"]
            if seg and seg["num"]:
                w["num"] = True
                if not es_anio_o_fecha(seg["p"], " ".join(x["text"] for x in ps[k + 1:k + 3])):
                    w["clave"] = clave(valor_de(seg["p"]))
            pal.append(w)
        S = {"n": n, "tipo": tipo, "tuit": e.get("tuit"), "plantilla": e["plantilla"], "enlace": e.get("enlace"),
             "icono": e.get("icono"), "chip": e.get("chip"), "dur": dur, "fin_voz": round(fin_voz, 3), "palabras": pal, "arriba": None,
             "acto": e.get("acto"), "secuencia": sec, "cola": cola, "apretado": apretado,
             # seguida: la anterior es de la misma secuencia (la voz viene de corrido); sigue: la siguiente lo es
             "seguida": bool(sec) and k_e > 0 and loc["escenas"][k_e - 1].get("secuencia") == sec,
             "sigue": bool(sec) and k_e + 1 < len(loc["escenas"]) and loc["escenas"][k_e + 1].get("secuencia") == sec}
        ev, sfx = [], []
        propio = CONSTRUCTORES.get(tipo)
        hecho = propio(S, e, ps, pal, fin_voz, dur, g) if propio else None
        dur = S["dur"]   # un constructor puede alargar la escena
        if hecho is not None:
            ev, sfx = hecho
        elif cierre:
            # la frase final (remate o pregunta) empieza donde la voz la dice; si no se encuentra, tras el último punto
            k_preg = indice_frase(ps, final_de(g.get("cierre")))
            if k_preg is None or k_preg == 0:
                k_preg = max([k for k, p in enumerate(ps[:-1]) if p["text"].endswith((".", "!"))] or [-1]) + 1
            # pantalla A (conclusiones): las líneas del resumen se reparten entre el inicio y la pregunta; pantalla B
            # (desde «preg»): la pregunta sola y luego «Sígueme en»
            n_r = len((g.get("cierre") or {}).get("resumen") or []) or 2
            rs = [0.1] + [ps[max(1, k_preg * q // n_r)]["start"] if k_preg > 2 else 0.6 + 0.5 * q for q in range(1, n_r)]
            # F11 (2026-12-15): cada conclusión es un recorte de la voz y entra cuando la voz dice su primera palabra; si
            # alguna no se encuentra (trabajos anteriores a F11), queda el reparto de arriba
            dichos, desde = [], 0
            for r_ in (g.get("cierre") or {}).get("resumen") or []:
                k_r = indice_frase(ps[desde:k_preg], r_)
                if k_r is None and r_.split():   # acortada: «Codedes, casi el doble» de «los Codedes reciben casi…»
                    k_r = indice_frase(ps[desde:k_preg], r_.split()[0])
                if k_r is None:
                    dichos = None
                    break
                dichos.append(max(0.1, ps[desde + k_r]["start"]))
                desde += k_r + 1
            if dichos and len(dichos) == n_r:
                rs = dichos
            # /serie: la invitación (cierre.invitacion) son las últimas palabras de la voz; «Sígueme en» y «Parte N+1 ·
            # título» entran cuando empieza, y la frase final se enciende solo hasta antes de ella
            inv = (g.get("cierre") or {}).get("invitacion") or ""
            NE.AVISOS.clear()
            n_inv = len([w for w in NE.convertir(sin_pausas(inv))[1].split() if _norm(w)]) if inv.strip() else 0
            NE.AVISOS.clear()
            k_inv = len(ps) - n_inv if 0 < n_inv < len(ps) - k_preg else len(ps)
            S["n_inv"] = len(ps) - k_inv
            # m861: con la variante corta «Sígueme en» entra sobre la última oración y la cola dura menos
            v_cola = cola_trabajo(trabajo, g)
            t_sg, cola_c = tiempos_cierre_cola(g, ps, k_preg, k_inv, fin_voz, cola=v_cola)
            if v_cola == "corta" and cola_c != cola:   # la locución estimó la cola corta; aquí se afina con la voz real
                cola = S["cola"] = cola_c
                dur = S["dur"] = round(audio_s + cola, 3)
            S["T"] = {"r": [round(x, 3) for x in rs], "r2": round(rs[1], 3), "preg": round(max(0.2, ps[k_preg]["start"] - 0.1), 3),
                      "sigue": t_sg["sigue"],
                      "fin_final": round(ps[k_inv - 1]["end"], 3)}
            ev = [(x, "r%d" % (q + 1)) for q, x in enumerate(S["T"]["r"])] + [(S["T"]["preg"], "pregunta"), (S["T"]["sigue"], "sigue")]
            sfx = [(S["T"]["preg"], "resolucion")]
            e_sg, sfx_sg = tiempos_seguir(S, ps[k_inv:] if k_inv < len(ps) else [])
            ev += e_sg
            sfx += sfx_sg
        elif tipo == "adivina":
            ad, cin = e.get("adivina") or {}, e.get("cinetico") or {}
            t0 = TRANSICION + 0.05
            k_q = next((k for k, p in enumerate(ps) if p["text"].rstrip().endswith("?")), None)
            fin_preg = ps[k_q]["end"] if k_q is not None else min(fin_voz - 1.5, t0 + 2.5)
            # la pregunta en sincronía con la voz (cada palabra que la voz dice entra al decirla; las demás, como frase)
            pregunta, _ = alinear_linea((ad.get("pregunta") or cin.get("pantalla") or "").split(), pal, t0, max(t0 + 0.4, fin_preg - 0.2))
            opciones = [{"text": op, "start": round(fin_preg + 0.25 + 0.3 * k, 3)} for k, op in enumerate(ad.get("opciones") or [])]
            # el revelado: la última cifra de la voz (la respuesta, tras la pausa)
            nums = [p for p in ps if p["seg"] and p["seg"]["num"]]
            revelado = max((opciones[-1]["start"] + 0.6) if opciones else t0 + 1.5, (nums[-1]["start"] - 0.1) if nums else fin_voz - 1.0)
            # «pausa y responde»: la píldora entra cuando la voz lo pide (tras la última «?») y se vacía hasta el revelado
            k_ult_q = max([k for k, p in enumerate(ps) if p["text"].rstrip().endswith("?")] or [-1])
            re_p = re.compile(r"^(%s)$" % "|".join(PAUSA_ADIVINA))
            k_p = next((k for k in range(k_ult_q + 1, len(ps)) if re_p.match(_plano(ps[k]["text"]))
                        or (_plano(ps[k]["text"]) == "para" and k + 2 < len(ps) and _plano(ps[k + 2]["text"]).startswith("video"))), None)
            pausa = round(max(opciones[-1]["start"] + 0.3 if opciones else t0, ps[k_p]["start"] - 0.05), 3) if k_p is not None else None
            if pausa is not None and pausa >= revelado - 0.3:
                pausa = None
            S["T"] = {"pregunta": pregunta, "opciones": opciones, "correcta": ad.get("correcta"), "revelado": round(revelado, 3),
                      "pausa": pausa, "fin": round(fin_voz, 3)}
            # la pregunta entra palabra a palabra: cuenta al empezar y al terminar (como la línea del golpe)
            ev = [(t0, "pregunta")] + ([(pregunta[-1]["start"], "pregunta_fin")] if len(pregunta) > 1 else []) + \
                 [(w["start"], "pregunta_dicha") for w in pregunta[1:-1] if w.get("dicha")] + \
                 [(o["start"], "opcion") for o in opciones] + ([(pausa, "pausa")] if pausa is not None else []) + [(revelado, "revelado")]
            sfx = [(0.0, "grave" if e.get("enlace") == "pero" else "impacto")] + [(o["start"], "tic") for o in opciones] + \
                  ([(pausa, "tic")] if pausa is not None else []) + [(revelado, "resolucion")]
        elif tipo == "explica":
            ex = e.get("explica") or {}
            S["arriba"] = [{"text": w, "start": round(TRANSICION + 0.12 * k, 3)} for k, w in enumerate((ex.get("titulo") or "").split())]
            previos = ex.get("previos") or []   # `continua`: los pasos de la escena anterior ya están dibujados
            S["animacion"] = ex.get("animacion")
            S["P"] = {"titulo": ex.get("titulo"), "pasos": previos + (ex.get("pasos") or []), "previos": len(previos),
                      "rotulos": ex.get("rotulos") or {}, "total": ex.get("total") or len(previos) + len(ex.get("pasos") or [])}
            if previos:
                S["continua"] = True
            ini = TRANSICION + 0.3
            # cada paso entra cuando la voz lo dice; los que la voz no dice literal se reparten entre sus vecinos.
            starts = inicios_pasos(ex.get("pasos") or [], pal, ini, fin_voz, n)
            pasos = [{"texto": x, "start": 0.0} for x in previos] + \
                [{"texto": x, "start": round(t, 3)} for x, t in zip(ex.get("pasos") or [], starts)]
            S["T"] = {"ini": round(ini, 3), "pasos": pasos, "fin": round(fin_voz, 3), "dur": dur}
            nuevos = pasos[len(previos):]
            ev = ([] if previos else [(ini, "lienzo")]) + [(p_["start"], "paso") for p_ in nuevos]
            sfx = ([] if previos else [(0.0, "grave" if e.get("enlace") == "pero" else "impacto")]) + [(p_["start"], "tic") for p_ in nuevos]
        elif tipo in ("gancho", "golpe", "definicion"):
            cin = e.get("cinetico") or {}
            texto_p = cin.get("pantalla") or ""
            v = None if tipo == "definicion" else valor_de(cin.get("pantalla"))  # el término no cuenta
            dicho = next((w for w in pal if v is not None and w.get("clave") == clave(v)), None)
            pulso = None
            # la cifra cuenta desde el primer cuadro (la pantalla funciona en silencio) y late cuando la voz la dice.
            # Tras la transición de entrada (no en la escena 1) empieza 0.35 s después
            t0 = 0.15 if n == 1 else TRANSICION + 0.05
            desde, hasta = t0, t0 + 0.95
            if dicho:
                pulso = [dicho["start"], dicho["end"]]
            # la línea en sincronía con la voz: cada palabra entra cuando la voz la dice; lo que la voz no dice literal se
            # reparte hasta el fin de la primera oración (en una definición, de la oración de la última palabra dicha)
            t_ini = hasta + 0.1
            fin_1 = fin_oracion_desde(pal, 0)
            linea, k_ult = alinear_linea((cin.get("linea") or "").split(), pal, t_ini, max(t_ini + 0.4, min(fin_1 - 0.1, fin_voz - 0.3)))
            if tipo == "definicion" and k_ult is not None and fin_oracion_desde(pal, k_ult) > fin_1:
                linea, k_ult = alinear_linea((cin.get("linea") or "").split(), pal, t_ini,
                                             max(t_ini + 0.4, min(fin_oracion_desde(pal, k_ult) - 0.1, fin_voz - 0.3)))
            S["T"] = {"pant": {"texto": texto_p, "v": v, "desde": round(desde, 3), "hasta": round(hasta, 3),
                               "pulso": [round(x, 3) for x in pulso] if pulso else None},
                      "linea": linea, "fin": round(fin_voz, 3)}
            # la línea entra palabra a palabra: cuenta como evento al empezar, al terminar y en cada palabra que la voz dice
            ev = [(desde, "cifra"), (hasta, "cifra_fin")] + ([(linea[0]["start"], "linea"), (linea[-1]["start"], "linea_fin")] if linea else []) + \
                 [(w["start"], "linea_dicha") for w in linea[1:-1] if w.get("dicha")] + ([(pulso[0], "pulso")] if pulso else [])
            if tipo == "gancho":
                sfx = [(0.1, "impacto"), (pulso[1] if pulso else hasta, "pulso")]
                vis = e.get("visual") or {}
                if vis.get("tipo") not in (None, "cifra"):   # gancho con visual: página gancho.html (S.V)
                    S["V"], ev_v, sfx_v = tiempos_visual(vis, pal, fin_1, fin_voz)
                    ev += ev_v
                    sfx += sfx_v
            else:
                sfx = [(0.0, "grave" if e.get("enlace") == "pero" else "impacto"), (hasta, "tic")]
        else:
            valores = {}
            for k, p in enumerate(ps):
                seg = p["seg"]
                if not seg or not seg["num"] or es_anio_o_fecha(seg["p"], " ".join(x["text"] for x in ps[k + 1:k + 3])):
                    continue
                valores.setdefault(clave(valor_de(seg["p"])), [round(p["start"] - 0.5, 3), round(p["end"], 3)])
            # años que la voz dice y la tarjeta tiene en su eje: la columna late (sin zoom) y cuenta para V10
            anios = {}
            for p in ps:
                seg = p["seg"]
                m = re.search(NE.NUM, seg["p"]) if seg and seg["num"] else None
                v = float(m.group().replace(",", "")) if m else None
                if v is not None and v.is_integer() and str(int(v)) in anios_tarjeta.get(e.get("tuit"), []):
                    anios.setdefault(str(int(v)), [round(p["start"], 3), round(min(p["end"], dur - 0.9), 3)])
            golpe = (e.get("golpe") or "").split()
            if golpe:  # el golpe entra cuando termina la transición de la escena
                S["arriba"] = [{"text": w, "start": round(TRANSICION + 0.12 * k, 3)} for k, w in enumerate(golpe)]
            # en el layout vertical no hay titular: el gráfico entra en cuanto termina la transición (el golpe, a la vez)
            tit = TRANSICION + 0.05
            ini = TRANSICION + 0.3
            fin_vals = max([w[1] for w in valores.values()] or [ini + 1.5])
            # la nota entra al terminar la última cifra o, si la primera oración sigue después, al cerrarla: el gate
            # estima el ritmo contando ese cierre como evento y aquí es la nota la que lo hace visible
            k1 = next((k for k, p in enumerate(ps[:-1]) if p["text"].endswith((".", "!", "?"))), None)
            fin_oracion = ps[k1]["end"] + 0.1 if k1 is not None else 0.0
            con_alias = dict(valores)
            for k, w in valores.items():
                for esc in (1e3, 1e6):
                    con_alias.setdefault(clave(float(k) * esc), w)
            S["T"] = {"tit": round(tit, 3), "ini": round(ini, 3), "valores": con_alias, "anios": anios,
                      "nota": round(min(max(fin_vals + 0.4, fin_oracion), dur - 1.2), 3), "linea_fin": round(fin_voz - 1.0, 3),
                      "foco": e.get("foco") is not False}   # foco: false en el guion = sin zoom a la cifra
            ev = ([(0.0, "golpe_arriba")] if golpe else []) + [(tit, "entra")]
            sfx = [(tit, "whoosh")]
            ultimo_tic = -9
            for desde, hasta in sorted(valores.values()):
                ev += [(desde, "foco"), (hasta, "conteo_fin")]
                if desde - tit >= 1.0:
                    sfx.append((desde, "foco"))
                if hasta - ultimo_tic >= 1.2:
                    sfx.append((hasta, "tic"))
                    ultimo_tic = hasta
            for desde, hasta in sorted(anios.values()):
                ev += [(desde, "anio"), (hasta, "anio_fin")]
                if desde - ultimo_tic >= 1.2:
                    sfx.append((desde, "tic"))
                    ultimo_tic = desde
            if notas.get(e.get("tuit")):
                ev.append((S["T"]["nota"], "nota"))
            if n == giro_n:
                sfx.append((0.0, "grave"))
        if tipo in ("ranking", "tiempo", "escala"):
            # escenas a pantalla completa con página propia: parten de la rama de tarjeta (valores dichos, golpe arriba)
            T = S["T"]
            T.pop("foco", None)
            T.pop("nota", None)
            ev = [x for x in ev if x[1] != "nota"]
            dat = datos_t.get(e.get("tuit")) or {}
            dicho_de = lambda v: T["valores"].get(clave(float(v)))  # noqa: E731  [inicio − 0.5, fin] de la palabra que lo dice
            if tipo == "ranking":
                ven = ranking_ventana(dat, e.get("orden"), e.get("destacar")) if e.get("ventana") else None
                if ven:   # /departamento: los 2 primeros, «…», el destacado y sus vecinos (puestos reales)
                    filas, k_hi, n_total = ven
                    sep_en = [j for j, x in enumerate(filas) if x is None]
                    filas = [x for x in filas if x is not None]
                    its, puestos_ = [(nm, v) for (_, nm, v) in filas], [p for (p, _, _) in filas]
                    hi = puestos_.index(k_hi + 1)
                else:
                    its = items_de(dat, e.get("orden"))[:(e.get("top") or RANKING_TOP_DEFECTO)]
                    sep_en, puestos_ = [], list(range(1, len(its) + 1))
                    hi = None
                top = len(its)
                if hi is None:
                    hi = dat.get("destacar") if dat.get("items") and isinstance(dat.get("destacar"), int) and 0 <= dat["destacar"] < top else 0
                # la voz manda: cada puesto que la voz dice entra al decirlo; los que no dice entran antes, del último
                # al primero, repartidos entre el inicio y el primer puesto dicho
                dichos = {k: dicho_de(valor) for k, (nombre, valor) in enumerate(its)}
                primero_dicho = min([d[0] + 0.4 for d in dichos.values() if d] or [fin_voz - 1.2])
                sin_decir = sorted((k for k in range(top) if not dichos[k]), reverse=True)
                a0 = ini + 0.6
                a1 = max(a0 + 0.3 * (len(sin_decir) - 1), primero_dicho - 0.5)
                items = []
                for k, (nombre, valor) in enumerate(its):
                    d = dichos[k]
                    j = sin_decir.index(k) if k in sin_decir else None
                    start = d[0] + 0.4 if d else a0 + (a1 - a0) * j / max(1, len(sin_decir) - 1)
                    items.append({"puesto": puestos_[k], "nombre": nombre, "valor": valor, "hi": k == hi, "start": round(start, 3),
                                  "dicho": [round(d[0] + 0.5, 3), round(d[1], 3)] if d else None})
                if ven:
                    for j in sep_en:   # la fila «…» entra con la primera de las de abajo
                        items.insert(j, {"sep": True, "start": round(min(x["start"] for x in items[j:]), 3)})
                    T["ventana"] = {"puesto": k_hi + 1, "de": n_total, "start": round(items[[x.get("hi") for x in items].index(True)]["start"] + 0.6, 3)}
                T["items"] = items
                ev += [(it["start"], "item") for it in items if not it.get("sep")]
                sfx += [(it["start"], "resolucion" if it["hi"] else "tic") for it in items if not it.get("sep")]
                if T.get("ventana"):
                    ev.append((T["ventana"]["start"], "ventana"))
            elif tipo == "tiempo":
                dichos_v = [float(k) for k in valores]   # los valores que dice la voz (sin los alias ×1000)
                pts = puntos_de(dat, T["anios"].keys(), dichos_v)
                ma, mb = ini + 0.3, max(ini + 1.5, fin_voz - 0.8)
                puntos = []
                for k, (et, v, sub, hi) in enumerate(pts):   # el marcador recorre el riel; el valor salta cuando la voz lo dice
                    llega = ma + (mb - ma) * k / max(1, len(pts) - 1)
                    d = dicho_de(v)
                    an = T["anios"].get(et) if et.isdigit() else None
                    start = d[0] + 0.4 if d else (an[0] if an else llega)
                    # el valor se rotula solo si la voz lo dice, en los extremos o en el destacado: nueve valores no caben
                    puntos.append({"etiqueta": et, "valor": v, "sub": sub, "hi": hi, "start": round(start, 3),
                                   "dicho": [round(d[0] + 0.5, 3), round(d[1], 3)] if d else None,
                                   "rotulo": bool(d) or hi or k in (0, len(pts) - 1)})
                T["puntos"], T["marcador"] = puntos, [round(ma, 3), round(mb, 3)]
                ev += [(p["start"], "punto") for p in puntos]
                sfx += [(p["start"], "resolucion" if p["hi"] else "tic") for p in puntos]
                if dat.get("antes") and dat.get("despues"):
                    txt = pildora_texto(float(dat["antes"]["valor"]), float(dat["despues"]["valor"]), dat.get("pildora") or "factor", dat.get("decimales_pildora"))
                    if txt:
                        t_p = min(max(max(p["start"] for p in puntos) + 0.7, fin_vals + 0.3), dur - 1.0)
                        T["pildora"] = {"texto": txt, "start": round(t_p, 3)}
                        ev.append((t_p, "pildora"))
                        sfx.append((t_p, "pulso"))
            else:
                K, N = e["escala"]["de_cada"]
                d = dicho_de(K)
                destacadas = d[0] + 0.5 if d else ini + 1.4
                paso_k = min(0.08, 0.9 / max(1, K))
                T.update({"k": K, "n": N, "etiqueta": e["escala"].get("etiqueta") or "", "figuras": round(ini + 0.2, 3),
                          "destacadas": round(destacadas, 3), "etiqueta_t": round(min(destacadas + paso_k * K + 0.5, dur - 1.0), 3)})
                ev += [(ini + 0.2, "figuras"), (destacadas, "destacadas"), (T["etiqueta_t"], "etiqueta")]
                sfx += [(destacadas + paso_k * j, "tic") for j in range(min(K, 10))] + [(destacadas + paso_k * K + 0.1, "resolucion")]
        # la promesa es un evento visual-sonoro (tic) donde la voz la empieza: el tramo línea → promesa no queda vacío
        if n == promesa_en and promesa_txt:
            k_pr = indice_frase(pal, promesa_txt)
            if k_pr is not None:
                ev.append((pal[k_pr]["start"], "promesa"))
                sfx.append((pal[k_pr]["start"], "tic"))
        if n == pago_n and n != 1:
            sfx.append((-2.0, "riser"))
        # transición de entrada (xfade en montar) del catálogo TRANSICIONES: por papel (giro, primera tarjeta, cierre)
        # y, si no, por tipo (texto, adivina, pantalla completa, tarjeta)
        clave_tr = None if n == 1 else (
            "giro" if n == giro_n else TRANSICION_DE[tipo] if tipo in TRANSICION_DE else "cierre" if tipo == "cierre" else "primera" if len(escenas) == 1 else
            "texto" if tipo in ("golpe", "definicion") else "adivina" if tipo == "adivina" else
            "completa" if tipo in PANTALLA_COMPLETA + ("explica",) else "tarjeta")
        S["transicion"] = TRANSICIONES[clave_tr] if clave_tr else None
        if S["seguida"] and clave_tr in ("tarjeta", "texto"):
            # dentro de una secuencia la voz viene de corrido: la tarjeta o el texto se funden y no entran con golpe de
            # efecto (el giro, el cierre, la adivina y lo que va a pantalla completa conservan su transición)
            S["transicion"] = TRANSICIONES["seguida"]
            sfx = [(t, k) for t, k in sfx if not (t <= TRANSICION + 0.1 and k in ("whoosh", "impacto"))]
        for post in POST_CONSTRUCTORES:
            ev, sfx = post(S, e, ps, pal, fin_voz, dur, g, ev, sfx)
        if S.get("continua"):   # la misma animación sigue: corte invisible, sin efecto de entrada ni rótulo nuevo
            S["transicion"] = None
            sfx = [(t, k) for t, k in sfx if not (t <= TRANSICION + 0.1 and k in ("whoosh", "impacto", "grave"))]
        S["quieta"] = True   # cámara quieta: la tarjeta, la animación y el organigrama no se acercan ni se alejan
        ev.append((dur, "fin"))
        S["eventos"] = [{"t": round(t, 3), "tipo": k} for t, k in sorted(ev, key=lambda x: x[0])]
        S["sfx"] = ralear_sfx(sfx)
        escenas.append(S)
        print("E%-2d %-7s %6.2f s  eventos=%d  %s" % (n, tipo, dur, len(S["eventos"]), json.dumps(S["T"], ensure_ascii=False)[:140]))
    total = sum(s["dur"] for s in escenas) - TRANSICION * (len(escenas) - 1)
    obj = st["objetivo_s"]
    if abs(total - obj) > obj * 0.15 and not st.get("piezas_sueltas"):   # m115: las piezas nuevas de /youtube-long no son un video
        avisos.append("V6 duración real %.1f s fuera de ±15 %% de %d s" % (total, obj))
    # V10 ritmo real: hueco máximo entre eventos consecutivos de todo el video (las escenas se solapan TRANSICION s)
    linea_t, off, pago_t = [], 0.0, None
    for s in escenas:
        if s["n"] == pago_n:
            pago_t = off
        linea_t += [(off + x["t"], x["tipo"], s["n"]) for x in s["eventos"]]
        off += s["dur"] - TRANSICION
    linea_t.sort()
    peor = max(zip(linea_t, linea_t[1:]), key=lambda ab: ab[1][0] - ab[0][0]) if len(linea_t) > 1 else None
    if peor and peor[1][0] - peor[0][0] > RITMO_MAX_S:
        avisos.append("V10 ritmo: %.1f s sin evento entre «%s» (E%d) y «%s» (E%d)"
                      % (peor[1][0] - peor[0][0], peor[0][1], peor[0][2], peor[1][1], peor[1][2]))
    e1 = loc["escenas"][0]
    ralear_tics(escenas)
    marcar_pregunta(escenas, g, serie_de(st))   # P6: la pregunta del video en pantalla, solo en el pago
    f_seguir = [] if st.get("piezas_sueltas") else marcar_seguir(escenas, total)
    if es_mesa(st):   # la mesa pone el «Sígueme» de la mitad por su cuenta (video_hf.seguir_de) y mide el ritmo sobre el plano
        f_seguir = []
    escribir(os.path.join(trabajo, "escenas.json"), {
        "version": 2, "colores": colores(st["paleta"]), "contexto_superior": g["contexto_superior"], "redes": REDES,
        "serie": {k: serie_de(st).get(k) for k in ("parte", "de", "titulo", "siguiente")} if serie_de(st).get("parte") else None,
        "gancho": {"pantalla": (e1.get("cinetico") or {}).get("pantalla"), "linea": (e1.get("cinetico") or {}).get("linea")},
        "pago": {"n": pago_n, "t": round(pago_t, 3) if pago_t is not None else None},
        "cierre": {"resumen": g["cierre"]["resumen"], "final": final_de(g["cierre"]), "pregunta": final_de(g["cierre"]),
                   "tipo": g["cierre"].get("tipo") or "pregunta", "invitacion": g["cierre"].get("invitacion")},
        "transicion_s": TRANSICION, "total_s": round(total, 2), "escenas": escenas})
    # piso de duración (opcional: `piso_s` en video.json) y V19 con los tiempos reales de la voz de la escena 1
    fallas = piso_duracion(total + BUCLE_S, st["piso_s"]) if st.get("piso_s") else []
    claves = palabras_clave(g.get("palabra_clave") or st.get("palabra_clave"))
    if st.get("departamento"):   # /departamento: D8 (el piso) y D1 con la voz real
        fallas = ["D8 " + x for x in fallas] + (DP.d1_real(st, escenas[0]["palabras"]) if escenas else [])
    elif claves and escenas and g.get("escenas"):
        fallas += [x for x in revisar_palabra_clave(claves, escenas[0]["palabras"], pantalla_escena1(g["escenas"][0]),
                                                    g.get("caption") or {}) if "voz" in x]
    fallas += V20_FALLAS + f_seguir
    if not st.get("piezas_sueltas"):   # V9 y P5 con la voz grabada (las piezas nuevas de /youtube-long no son un video)
        f_real, av_real = revisar_voz_real(escenas, loc, rel(trabajo), fecha=st.get("fecha"))
        fallas += f_real
        avisos += av_real
    if es_mesa(st):
        avisos = [x for x in avisos if not x.startswith("V10 ")] + ["la mesa de archivo mide el ritmo, las cifras y la carga sobre el plano (MV1, MV2, MV6): "
                                                                   "<flujo>.py plano TRABAJO --check"]
    for S_ in ([] if es_mesa(st) else escenas):
        avisos += sobrecarga(S_)
        for txt, t_ in sin_senal(S_):
            avisos.append("V26 E%d (%s): la voz dice «%s» a los %.1f s y nada lo señala en pantalla: que entre la cifra, un "
                          "golpe o un resalte en ese momento" % (S_["n"], S_.get("tipo") or "tarjeta", txt, t_))
    for x in avisos:
        print("AVISO", x)
    print("total %.1f s (objetivo %d s) · hueco máximo %.1f s → %s"
          % (total, obj, (peor[1][0] - peor[0][0]) if peor else 0, rel(os.path.join(trabajo, "escenas.json"))))
    for x in fallas:
        print("FALLA", x)
    return 1 if fallas else 0


def revisar_voz_real(escenas, loc=None, trabajo="TRABAJO", fecha=None):
    """V9 (la voz del gancho) y P5 (la escena 2) medidos sobre la voz REAL de escenas.json (`fin_voz`: hasta la última
    palabra, sin la cola) → (fallas, avisos). El gancho: aviso entre 6.0 y 6.5 s, falla por encima (nunca por debajo del
    tope de la oración del flujo: /sabias la deja en 6.5 s); la escena 2: aviso entre 12 y 13 s, falla por encima (con
    `fecha` del TRABAJO desde P5_AVISO_DESDE: aviso desde 8 s; `topes_escena2`). Cada
    mensaje dice cuánto duró, cuánto estimaba el guion y cómo retomar SOLO esa escena. Los flujos quitan lo que no
    heredan con NO_APLICA_REAL."""
    f, av = [], []
    est = {e["n"]: len(e.get("voz") or "") / CPS for e in (loc or {}).get("escenas") or []}

    def estimado(S):
        return "; el guion la estimó en %.1f s" % est[S["n"]] if S["n"] in est else ""
    if escenas and escenas[0].get("tipo") == "gancho":
        S = escenas[0]
        v, aviso, tope = S["fin_voz"], GANCHO_REAL_S[0], max(GANCHO_REAL_S[1], GANCHO_ORACION_S)
        retoma = ("retoma SOLO esa escena (`voz %s --solo %d`: otra toma de la misma frase suele salir más corta) o acorta su "
                  "texto (guion --check → voz --pendientes) y repite tiempos" % (trabajo, S["n"]))
        if v > tope:
            f.append("V9 gancho: la voz real dura %.2f s (máximo %.1f s con la voz grabada%s): pasados los %.0f s el gancho "
                     "pierde a quien desliza (m054); %s" % (v, tope, estimado(S), GANCHO_VOZ_S, retoma))
        elif v > aviso:
            av.append("V9 gancho: la voz real dura %.2f s (va ≤ %.0f s; falla por encima de %.1f s%s): si puedes, %s"
                      % (v, aviso, tope, estimado(S), retoma))
    if len(escenas) > 2 and escenas[1].get("tipo") != "cierre":
        S = escenas[1]
        v, (aviso, tope) = S["fin_voz"], topes_escena2(fecha)[1]
        retoma = ("retoma SOLO esa escena (`voz %s --solo %d`) o pártela o recórtala (guion --check → voz --pendientes) y "
                  "repite tiempos" % (trabajo, S["n"]))
        if v > tope:
            f.append("P5 la escena 2 dura %.2f s de voz real (máximo %g s con la voz grabada%s): ahí se pierden 9–24 "
                     "puntos (m056, m860); %s" % (v, tope, estimado(S), retoma))
        elif v > aviso:
            av.append("P5 la escena 2 dura %.2f s de voz real (va ≤ %g s; falla por encima de %g s%s): si puedes, %s"
                      % (v, aviso, tope, estimado(S), retoma))
    aplica = lambda x: not any(no(x) for no in NO_APLICA_REAL)   # noqa: E731
    return [x for x in f if aplica(x)], [x for x in av if aplica(x)]


# ---------- grabar (V7) ----------
def cmd_grabar(a):
    trabajo = os.path.abspath(a.trabajo)
    st = estado(trabajo)
    if es_mesa(st):   # la mesa de archivo: plano → tableros (motor propio, limpios) y maquetas 3D (maqueta3d.py pieza) → proyecto → check → render (un proceso)
        f = ["--formato", a.formato]
        for paso in (["plano", trabajo, "--auto", "--check", "--hoja"], ["tableros", trabajo, "--fps", a.fps], ["proyecto", trabajo] + f,
                     ["revisar", trabajo] + f, ["render", trabajo] + f):
            if mesa(*paso):
                return falla("la mesa se detuvo en «%s» (%s): corrige y vuelve a grabar" % (paso[0], a.formato))
        return 0
    hilo_dir = tarjetas_dir(trabajo, st)   # las tarjetas de /video, rearmadas en Noche (un trabajo sin hilo no las tiene)
    args = ["node", os.path.join(RAIZ, "scripts", "video_grabar.js"), "--dir", trabajo, *(["--hilo", hilo_dir] if hilo_dir else []),
            "--fps", str(a.fps), "--formato", a.formato]
    if a.solo:
        args += ["--solo", a.solo]
    if a.paralelo:
        args += ["--paralelo", str(a.paralelo)]
    rc = subprocess.run(args, cwd=RAIZ).returncode
    if rc == 3:   # los clips quedaron escritos; algo visible sale de la zona segura (revision/zona[_4x5].json)
        return falla("V13/A2 algo visible sale de la zona segura de TikTok, Reels y Shorts, o una animación muestra un paso "
                     "antes de que la voz lo diga (ver las líneas FALLA V13 / FALLA A2 y revision/zona%s.json): corrige la "
                     "escena y vuelve a grabar" % ("_4x5" if a.formato == "4:5" else ""))
    if rc:
        return falla("la grabación falló")
    # V7: el último cuadro de cada tarjeta animada es idéntico a su render estático
    esc = leer(os.path.join(trabajo, "escenas.json"))["escenas"]
    htmls = [os.path.join(hilo_dir, "tuit_%d.html" % e["tuit"]) for e in esc if e.get("tuit")] if hilo_dir else []
    if htmls and subprocess.run(["node", os.path.join(RAIZ, "scripts", "video_animar.js"), "--check", *htmls], cwd=RAIZ).returncode:
        return falla("V7 el estado final de alguna tarjeta animada no coincide con su PNG")
    return 0


# ---------- montar (V8) ----------
def musica_bucle(archivo, total, salida):
    """La pista en bucle con crossfades de 4 s hasta cubrir `total` segundos."""
    largo = ffprobe_dur(archivo)
    copias = max(1, math.ceil((total - largo) / (largo - 4)) + 1) if total > largo else 1
    entradas = sum([["-i", archivo] for _ in range(copias)], [])
    if copias == 1:
        filtro = "[0:a]atrim=0:%.3f[m]" % total
    else:
        filtro, prev = "", "[0:a]"
        for i in range(1, copias):
            out = "[x%d]" % i
            filtro += "%s[%d:a]acrossfade=d=4:c1=tri:c2=tri%s;" % (prev, i, out)
            prev = out
        filtro += "%satrim=0:%.3f[m]" % (prev, total)
    ff(*entradas, "-filter_complex", filtro, "-map", "[m]", "-ar", "48000", salida)


def medir(audio):
    """Medidas de loudnorm (input_i, input_tp, input_lra, input_thresh, target_offset) de un archivo."""
    out = subprocess.run(["ffmpeg", "-hide_banner", "-i", audio, "-af", "loudnorm=I=%s:TP=-1.5:LRA=11:print_format=json" % LUFS,
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    j = json.loads(out[out.rindex("{"):out.rindex("}") + 1])
    return {k: float(j[k]) for k in ("input_i", "input_tp", "input_lra", "input_thresh", "target_offset")}


def ts(s):
    h, r = divmod(s, 3600)
    m, s = divmod(r, 60)
    return ("%02d:%02d:%06.3f" % (h, m, s)).replace(".", ",")


def muestras(t):
    return "%dS" % round(t * 48000)


def titulo_shorts(tk):
    """Respaldo para un guion sin caption.shorts: las oraciones del caption de TikTok que caben en el título (nunca una
    palabra a medias), y #Shorts."""
    if not tk:
        return ""
    lim, titulo = SHORTS_TITULO - 9, ""
    for o in re.split(r"(?<=[.?!])\s+", tk.splitlines()[0].strip()):
        if len((titulo + " " + o).strip()) > lim:
            break
        titulo = (titulo + " " + o).strip()
    if not titulo:
        titulo = tk.splitlines()[0][:lim].rsplit(" ", 1)[0]
    return titulo + " #Shorts"


# una cifra escrita como la dice la voz («mil seiscientos millones», «veinte mil») no va en un caption
_NUM_PAL = (r"(?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|veinte|veinti\w+|treinta|"
            r"cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|\w+cientos|quinientos|mil)")
_UNI_PAL = r"(?:millones|millón|mil)"
RE_CIFRA_EN_PALABRAS = re.compile(r"\b(?:%s|%s)(?:\s+y)?(?:\s+(?:%s|%s)(?:\s+y)?){2,}\b" % ((_NUM_PAL, _UNI_PAL) * 2), re.I)

SRT_ANCHO = 42        # caracteres por línea del .srt
SRT_LINEAS = 2        # líneas por subtítulo
SRT_COLA = 0.15       # s que el subtítulo se queda tras su última palabra (nunca encima del siguiente)
SRT_SUELTAS = 2       # un subtítulo de ≤ 2 palabras se une al vecino si cabe
SRT_PAUSA = 0.9       # … y si no los separa una pausa mayor


def partir_parejo(palabras, n):
    """Parte una lista de palabras en n trozos de largo parecido (en caracteres), sin dejar ninguno vacío."""
    if n <= 1 or len(palabras) <= 1:
        return [palabras]
    total = sum(len(x["text"]) + 1 for x in palabras)
    out, cur, ac = [], [], 0
    for i, x in enumerate(palabras):
        cur.append(x)
        ac += len(x["text"]) + 1
        faltan = len(palabras) - i - 1
        if len(out) < n - 1 and faltan >= (n - 1 - len(out)) and ac >= total * (len(out) + 1) / n - len(x["text"]) / 2:
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def bloques_srt(escenas, offs, ancho=SRT_ANCHO, lineas=SRT_LINEAS):
    """Los subtítulos del .srt: por oración, en trozos parejos de ≤ ancho × lineas; las sobras de 1–2 palabras se unen
    al vecino y ningún subtítulo termina después de que empieza el siguiente."""
    tope = ancho * lineas
    largo = lambda ws: len(" ".join(x["text"] for x in ws))

    def dos(ws):   # el corte en dos líneas que deja la más larga lo más corta posible
        if largo(ws) <= ancho or len(ws) < 2:
            return [ws]
        k = min(range(1, len(ws)), key=lambda i: max(largo(ws[:i]), largo(ws[i:])))
        return [ws[:k], ws[k:]]
    cabe = lambda ws: all(largo(l) <= ancho for l in dos(ws))
    B = []
    for e, off in zip(escenas, offs):
        oraciones, cur = [], []
        for p in e.get("palabras") or []:
            cur.append(p)
            if p["text"][-1:] in ".?:;!":
                oraciones.append(cur)
                cur = []
        if cur:
            oraciones.append(cur)
        de_escena = []
        for o in oraciones:
            n = max(1, -(-largo(o) // tope))
            trozos = partir_parejo(o, n)
            while any(not cabe(t) for t in trozos) and n < len(o):
                n += 1
                trozos = partir_parejo(o, n)
            de_escena += [{"ws": t} for t in trozos]
        k = 0
        while k < len(de_escena):   # las sobras cortas, con el vecino
            b = de_escena[k]
            if len(b["ws"]) <= SRT_SUELTAS and len(de_escena) > 1:
                prev = de_escena[k - 1] if k else None
                sig = de_escena[k + 1] if k + 1 < len(de_escena) else None
                if prev and cabe(prev["ws"] + b["ws"]) and b["ws"][0]["start"] - prev["ws"][-1]["end"] <= SRT_PAUSA:
                    prev["ws"] += b["ws"]
                    de_escena.pop(k)
                    continue
                if sig and cabe(b["ws"] + sig["ws"]) and sig["ws"][0]["start"] - b["ws"][-1]["end"] <= SRT_PAUSA:
                    sig["ws"] = b["ws"] + sig["ws"]
                    de_escena.pop(k)
                    continue
            k += 1
        for b in de_escena:
            ws = b["ws"]
            B.append({"start": off + ws[0]["start"], "end": off + ws[-1]["end"] + SRT_COLA,
                      "texto": "\n".join(" ".join(x["text"] for x in l) for l in dos(ws))})
    for a_, b_ in zip(B, B[1:]):
        a_["end"] = max(a_["start"] + 0.05, min(a_["end"], b_["start"] - 0.02))
    return B


def revisar_srt(B, ancho=SRT_ANCHO, lineas=SRT_LINEAS):
    f = []
    for i, (a_, b_) in enumerate(zip(B, B[1:]), 1):
        if a_["end"] > b_["start"] + 1e-6:
            f.append("subtítulo %d termina (%.2f) después de que empieza el %d (%.2f)" % (i, a_["end"], i + 1, b_["start"]))
    for i, b in enumerate(B, 1):
        ls = b["texto"].split("\n")
        if len(ls) > lineas or any(len(l) > ancho + 6 for l in ls):
            f.append("subtítulo %d no cabe en %d líneas de %d: «%s»" % (i, lineas, ancho, b["texto"].replace("\n", " / ")))
    return f


def texto_srt(escenas, offs):
    B = bloques_srt(escenas, offs)
    for x in revisar_srt(B):
        print("AVISO srt", x)
    return "\n".join("%d\n%s --> %s\n%s\n" % (k, ts(b["start"]), ts(b["end"]), b["texto"]) for k, b in enumerate(B, 1))


TECLEAR_MAX = 60   # m215: el título para quien publica tecleando en el teléfono (17 de 20 piezas salieron con el caption a mano y con erratas)
TECLEAR_QUITA = dict.fromkeys(map(ord, "«»“”„‟\"'‘’`´*_~^|<>{}[]"), None)
TECLEAR_ESPANOL = "áéíóúüñÁÉÍÓÚÜÑ¿¡"   # lo que el teclado en español escribe sin buscarlo (y el corrector pone solo)
# con lo que un título recortado no puede terminar (sin tildes): artículos, preposiciones, conjunciones y adverbios de paso
TECLEAR_SUELTAS = set(("a al ante cada casi como con cuando de del desde donde e el en entre es esa ese esta este fue ha han hasta hay la las le les "
                       "lo los mas menos mi mientras muy ni no o para pero por que se si sin sobre solo son su sus tan tras tu u un una y ya").split())


def para_teclear(texto):
    """Un texto sin lo que cuesta teclear en el teléfono: sin hashtags, comillas («», “”), rayas (–, —), punto medio (·),
    puntos suspensivos de un solo signo ni letras con signos que no son del español (ç, à, ö → c, a, o); las tildes y la ñ
    del español se quedan (sin ellas el título queda mal escrito) y las cifras siguen en dígitos, como en el caption."""
    t = re.sub(r"#\S+", " ", str(texto or ""))
    t = t.translate(TECLEAR_QUITA)
    t = re.sub(r"\s*[–—―‒]\s*", ", ", t)
    t = re.sub(r"\s*[·•]\s*", ", ", t).replace("…", ".").replace("×", "x")
    out = []
    for ch in t:
        if ord(ch) < 128 or ch in TECLEAR_ESPANOL:
            out.append(ch)
            continue
        base = "".join(c for c in unicodedata.normalize("NFKD", ch) if not unicodedata.combining(c))
        out.append(base if base and all(ord(c) < 128 for c in base) else " ")   # un emoji o un símbolo raro: fuera
    t = re.sub(r"\s+", " ", "".join(out))
    t = re.sub(r"\s+([,.;:?!)])", r"\1", t)
    t = re.sub(r",(?:\s*,)+", ",", t)
    return t.strip(" ,;:-")


def recortar_titulo(t, tope=TECLEAR_MAX):
    """≤ `tope` caracteres sin palabras a medias: mejor en un signo (si deja al menos la mitad), si no en un espacio, y sin
    terminar en «de», «la», «y»…; los signos de apertura que quedan sin cerrar se quitan."""
    t = t.strip()
    if len(t) > tope:
        cab = t[:tope + 1]
        signos = [i for i, ch in enumerate(cab[:tope]) if ch in ".:;?!," and i + 1 >= tope // 2 and (i + 1 >= len(cab) or cab[i + 1] == " ")]
        if signos:
            i = signos[-1]
            t = cab[:i + 1] if cab[i] in "?!" else cab[:i]
        else:
            t = cab[:tope + 1].rsplit(" ", 1)[0] if " " in cab else cab[:tope]
            pal = t.split()
            if len(pal) > 1 and re.fullmatch(r"[Q$]?[\d.,]+%?", pal[-1]):   # una cifra a la que el corte le quitó lo que cuenta («y solo 102»)
                pal.pop()
            while len(pal) > 1 and _plano(pal[-1]).strip(" ,;:.%") in TECLEAR_SUELTAS | {""}:
                pal.pop()
            t = " ".join(pal)
    t = t.rstrip(" ,;:-.")
    for abre, cierra in (("¿", "?"), ("¡", "!"), ("(", ")")):
        if t.count(abre) != t.count(cierra):
            t = t.replace(abre, "").replace(cierra, "") if abre == "(" else t.replace(abre, "") if t.count(abre) > t.count(cierra) else t
    return re.sub(r"\s+", " ", t).strip()


def titulo_para_teclear(cap, clave=None, tope=TECLEAR_MAX):
    """m215: un título de ≤ 60 caracteres pensado para TECLEARLO, sacado del caption que ya existe (nada nuevo que verificar):
    el título de Shorts o la primera oración del caption de TikTok, Instagram o Facebook, pasados por `para_teclear`. Gana el
    primero que cabe entero y trae la palabra clave (si el guion la declara); si ninguno cabe, el primero con la clave,
    recortado. → (título, ¿trae la palabra clave? (None si no hay clave))."""
    claves = palabras_clave(clave)
    cands = []
    for k in ("shorts", "tiktok", "instagram", "facebook"):
        lineas = [l.strip() for l in str((cap or {}).get(k) or "").splitlines() if l.strip()]
        if not lineas:
            continue
        primera = lineas[0]
        if k != "shorts":   # la primera oración (el título de Shorts ya es una línea hecha para ser título)
            primera = re.split(r"(?<=[.?!])\s+", primera)[0]
        limpio = para_teclear(primera)
        if limpio and limpio not in cands:
            cands.append(limpio)
    if not cands:
        return "", (None if not claves else False)
    trae = lambda t: _busca_clave(_tokens_clave(t), claves) is not None if claves else True
    orden = ([t for t in cands if len(t) <= tope and trae(t)] or [t for t in cands if trae(recortar_titulo(t, tope))]
             or [t for t in cands if len(t) <= tope] or cands)
    titulo = recortar_titulo(orden[0], tope)
    return titulo, (trae(titulo) if claves else None)


def escribir_caption(ruta, cap, redes, dur, clave=None, plataformas=None):
    """caption.md: arriba, el título corto para quien lo teclea (m215) y la palabra clave si el guion la trae; después, una
    sección por plataforma (`plataformas`, por defecto PLATAFORMAS; una parte de serie nueva va sin Shorts: plataformas_de).
    Un guion anterior a los cuatro captions toma el de TikTok para Instagram y Shorts."""
    plataformas = tuple(plataformas or PLATAFORMAS)
    con_shorts = any(k == "shorts" for k, _ in plataformas)
    tk = (cap.get("tiktok") or "").strip()
    txt = {"tiktok": tk, "instagram": (cap.get("instagram") or tk).strip(), "facebook": (cap.get("facebook") or tk).strip()}
    if con_shorts:
        txt["shorts"] = (cap.get("shorts") or titulo_shorts(tk)).strip()
    if con_shorts and txt["shorts"] and len(txt["shorts"].splitlines()) == 1 and len(tk.splitlines()) > 1:
        # un Short con solo el título se publica sin descripción: lleva el cuerpo del caption de TikTok (y, en una serie,
        # su línea «La Parte 1 está fijada en mi perfil»)
        txt["shorts"] += "\n" + "\n".join(tk.splitlines()[1:])
    # V5h (usuario, 2026-12-13): en cada bloque los hashtags cierran el texto (el título de Shorts conserva su #Shorts)
    txt = {k: HT.al_final(v, titulo=(k == "shorts")) for k, v in txt.items()}
    partes = ["# Texto para publicar", ""]
    titulo, con_clave = titulo_para_teclear(txt, clave)
    claves = palabras_clave(clave)
    if titulo:
        # m215: quien publica desde el teléfono suele teclear; que al menos teclee esto (corto, sin signos raros, con la
        # palabra que la gente busca). Va antes de todo y fuera de las secciones «## <app>» (agenda.py y metricas.py las leen)
        partes += ["**Si lo vas a teclear** (en vez de copiar y pegar el bloque de la app): escribe este título tal cual. "
                   "Tiene %d caracteres (máximo %d), sin comillas ni rayas, y las cifras van en dígitos%s."
                   % (len(titulo), TECLEAR_MAX, "; en YouTube añádele #Shorts" if con_shorts else ""), "```", titulo, "```"]
        if claves:
            partes += ["Palabra clave (que no falte al teclear): **%s**%s" % (
                claves[0], "" if con_clave else " · el título corto no la trae: escríbela también")]
        partes += [""]
    partes += ["Un solo video para las %s apps: **video.mp4** (9:16). Para el feed de Facebook e Instagram, "
              "**video_4x5.mp4**. Miniatura: una de las portada_*.png (lo importante queda en el 3:4 central, que es lo "
              "que muestran las cuadrículas de perfil)." % ("cuatro" if con_shorts else "tres"), ""]
    if not con_shorts:   # una parte de serie (2026-12-05): a YouTube va solo el video completo
        partes += ["**Parte de una serie: no se sube a YouTube** (ni como Short). A YouTube va solo el video completo de la "
                   "serie (`/youtube-long`), cuando todas las partes estén entregadas.", ""]
    # m059 (/analyze-improve 2026-11-03): 17 de 20 piezas se publicaron con un título escrito a mano, sin las palabras de
    # búsqueda y con erratas del autocorrector («confundador», «coñac de fuego»)
    partes += ["**Antes de publicar** (referencias/analisis/publicacion.md): copia el bloque de cada app tal cual (no lo "
               "reescribas en el teléfono: el autocorrector cambia palabras); %suna sola subida por app." % (
                   "en YouTube Studio → Audiencia responde «No, no está hecho para niños» (sin respuesta, el Short no se "
                   "distribuye); " if con_shorts else ""), ""]
    for k, nombre in plataformas:
        partes += ["## " + nombre]
        if k == "shorts":
            partes += ["Título (primera línea, ≤ %d caracteres) y descripción." % SHORTS_TITULO]
            if dur > SHORTS_MAX_S:
                partes += ["**Este video dura %.0f s: pasa de los %d s de Shorts.** Súbelo como video normal o usa la "
                           "versión corta o media." % (dur, SHORTS_MAX_S)]
        partes += ["```", txt[k], "```", ""]   # en un bloque: se copia entero de un toque
    partes += ["Sígueme: %s" % redes]
    open(ruta, "w", encoding="utf-8").write("\n".join(partes) + "\n")


def cmd_montar(a):
    trabajo = os.path.abspath(a.trabajo)
    st = estado(trabajo)
    E = leer(os.path.join(trabajo, "escenas.json"))
    g = leer(os.path.join(trabajo, "guion.json"))
    if es_mesa(st):   # la mesa: una sola pista de audio (la del 9:16) para los dos formatos; caption y portada, del 9:16
        if a.formato != "4:5" and mesa("audio", trabajo):
            return falla("la mezcla de audio de la mesa falló")
        if mesa("montar", trabajo, "--formato", a.formato):
            return 1
        if a.formato != "4:5":
            sal = os.path.join(trabajo, "salida")
            redes = " · ".join("%s %s" % (r["nombre"], r["handle"]) for r in REDES)
            escribir_caption(os.path.join(sal, "caption.md"), g["caption"], redes, ffprobe_dur(os.path.join(sal, "video.mp4")),
                             g.get("palabra_clave") or st.get("palabra_clave"), plataformas_de(st))
            if mesa("portada", trabajo):
                return falla("la portada de la mesa no se dibujó")
        return 0
    f45 = a.formato == "4:5"   # 1080×1350 para el feed: mismos tiempos y audio, otros clips; sin subtítulos ni portadas nuevos
    segs = os.path.join(trabajo, "segs_4x5" if f45 else "segs")
    os.makedirs(segs, exist_ok=True)
    clips = [os.path.join(trabajo, "clips_4x5" if f45 else "clips", "e%d.mp4" % e["n"]) for e in E["escenas"]]
    durs = [ffprobe_dur(c) for c in clips]  # lo que grabó Playwright (round(dur·fps)/fps)
    TR = E.get("transicion_s", 0.0) if len(clips) > 1 else 0.0
    # cierre en bucle: tras el cierre, el primer cuadro del gancho (barra de progreso en 0) durante BUCLE_S, con un
    # fundido: cuando TikTok repite el video, el reinicio no se nota
    if not getattr(a, "sin_bucle", False):
        cuadro, bucle = os.path.join(segs, "bucle.png"), os.path.join(segs, "bucle.mp4")
        fps = fps_de(clips[0])
        ff("-i", clips[0], "-frames:v", "1", cuadro)
        ff("-loop", "1", "-framerate", fps, "-i", cuadro, "-t", "%.2f" % BUCLE_S, "-r", fps,
           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", bucle)
        clips.append(bucle)
        durs.append(ffprobe_dur(bucle))
    n_esc = len(E["escenas"])
    offs, off = [], 0.0
    for k, d in enumerate(durs):  # desplazamientos exactos: cada escena entra TR s antes de que acabe la anterior
        offs.append(off)
        off += d - ((BUCLE_FUNDIDO if k + 1 == n_esc < len(durs) else TR) if k < len(durs) - 1 else 0.0)
    D = off
    # 1. solo video: las escenas encadenadas con un deslizamiento (xfade) de TR s
    video_solo = os.path.join(segs, "voz_video.mp4")
    if TR > 0:
        fc, prev = "", "[0:v]"
        for k in range(1, len(clips)):
            out = "[x%d]" % k
            es_bucle = k >= n_esc
            tr = TRANSICIONES["bucle"] if es_bucle else (E["escenas"][k].get("transicion") or TRANSICIONES["tarjeta"])
            if tr not in TRANSICIONES.values():
                return falla("V8 E%d: transición «%s» fuera del catálogo (%s)" % (E["escenas"][k]["n"], tr, ", ".join(sorted(set(TRANSICIONES.values())))))
            fc += "%s[%d:v]xfade=transition=%s:duration=%.3f:offset=%.3f%s;" % (
                prev, k, tr, BUCLE_FUNDIDO if es_bucle else TR, offs[k], out)
            prev = out
        ff(*sum([["-i", c] for c in clips], []), "-filter_complex", fc.rstrip(";"), "-map", prev, "-an",
           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-preset", "medium", video_solo)
    else:
        lista = os.path.join(segs, "lista.txt")
        with open(lista, "w") as f:
            for c in clips:
                f.write("file '%s'\n" % c)
        ff("-f", "concat", "-safe", "0", "-i", lista, "-c", "copy", "-an", video_solo)
    D = ffprobe_dur(video_solo)  # el audio se corta a lo que mide el video (los clips redondean a cuadros enteros)
    # 2. la voz en una sola pista, nivelada a VOZ_LUFS (llave determinista del ducking)
    voces = [os.path.join(trabajo, "audio", "voz_%d_r.mp3" % e["n"]) for e in E["escenas"]]
    tiempos_voz = list(offs[:len(voces)])  # el bucle final no tiene voz
    fc = "".join("[%d:a]aresample=48000,aformat=channel_layouts=stereo,adelay=%s:all=1[v%d];" % (i, muestras(o), i)
                 for i, o in enumerate(tiempos_voz))
    fc += "".join("[v%d]" % i for i in range(len(voces))) + "amix=inputs=%d:duration=longest:normalize=0,apad=whole_dur=%.3f[vz]" % (len(voces), D)
    voz = os.path.join(segs, "voz.wav")
    ff(*sum([["-i", v] for v in voces], []), "-filter_complex", fc, "-map", "[vz]", "-ar", "48000", voz)
    gv = VOZ_LUFS - medir(voz)["input_i"]
    # 3. música en bucle
    pista = next(p for p in leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"]
                 if p["id"] == st["musica"])
    fondo = os.path.join(segs, "musica.wav")
    musica_bucle(os.path.join(RAIZ, "design", "musica", pista["archivo"]), D, fondo)
    # 4. efectos del catálogo fijo, en su tiempo global
    cat = {x["id"]: x for x in leer(os.path.join(SFX_DIR, "catalogo.json"))["efectos"]}
    efectos = []
    for e, o in zip(E["escenas"], offs):
        for s in e.get("sfx") or []:
            t = o + s["t"]
            if t >= 0 and s["id"] in cat:
                efectos.append((t, s["id"]))
    efectos.sort()
    # 5. mezcla: voz + música con ducking (sidechain) + efectos
    entradas = ["-i", voz, "-i", fondo] + sum([["-i", os.path.join(SFX_DIR, cat[i]["archivo"])] for _, i in efectos], [])
    fc = ("[0:a]volume=%.2fdB,asplit=2[v][k];"
          "[1:a]aformat=channel_layouts=stereo,volume=%s,afade=t=in:st=0:d=1,afade=t=out:st=%.2f:d=2.5[m0];"
          "[m0][k]sidechaincompress=%s[m1];[m1]asplit=2[m][mdbg];" % (gv, MUSICA_VOLUMEN, D - 2.5, DUCK))
    for j, (t, i) in enumerate(efectos):
        fc += "[%d:a]aformat=channel_layouts=stereo,adelay=%s:all=1,volume=%ddB[f%d];" % (j + 2, muestras(t), cat[i]["ganancia_db"], j)
    fc += "[v][m]" + "".join("[f%d]" % j for j in range(len(efectos))) + "amix=inputs=%d:duration=first:normalize=0[a]" % (len(efectos) + 2)
    mezcla = os.path.join(segs, "mezcla.wav")
    ff(*entradas, "-filter_complex", fc, "-map", "[a]", "-ar", "48000", mezcla,
       "-map", "[mdbg]", "-ar", "48000", os.path.join(segs, "musica_duck.wav"))
    # 6. loudnorm en dos pasadas (lineal: no deshace el ducking) y el video final
    m1 = medir(mezcla)
    sal = os.path.join(trabajo, "salida")
    video = os.path.join(sal, "video_4x5.mp4" if f45 else "video.mp4")
    v916 = os.path.join(sal, "video.mp4")
    if f45 and os.path.exists(v916) and abs(ffprobe_dur(v916) - D) < 0.1:
        # el feed lleva la pista ya masterizada del 9:16: el mismo sonido, sin otra pasada de AAC que mueva el pico
        ff("-i", video_solo, "-i", v916, "-map", "0:v", "-map", "1:a", "-c", "copy", "-movflags", "+faststart", video)
    else:
        ff("-i", video_solo, "-i", mezcla, "-filter_complex",
           "[1:a]loudnorm=I=%s:TP=-1.5:LRA=11:measured_I=%.2f:measured_TP=%.2f:measured_LRA=%.2f:measured_thresh=%.2f:offset=%.2f:linear=true[a]"
           % (LUFS, m1["input_i"], m1["input_tp"], m1["input_lra"], m1["input_thresh"], m1["target_offset"]),
           "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
           "-movflags", "+faststart", video)

    # V8
    pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate",
                                    "-of", "json", video], capture_output=True, text=True).stdout)["streams"]
    v = next((s for s in pr if s["codec_type"] == "video"), {})
    fallas = []
    esperado = (1080, 1350) if f45 else (1080, 1920)
    if (v.get("width"), v.get("height")) != esperado:
        fallas.append("V8 tamaño %sx%s (se espera %d×%d)" % (v.get("width"), v.get("height"), *esperado))
    if not any(s["codec_type"] == "audio" for s in pr):
        fallas.append("V8 sin audio")
    mf = medir(video)
    lufs, tp = mf["input_i"], mf["input_tp"]
    if tp > TP_MAX and not (f45 and os.path.exists(v916) and abs(ffprobe_dur(v916) - D) < 0.1):
        # el loudnorm lineal no limita: si el AAC pasa el pico, otra pasada con limitador (≈ -2 dBFS de muestra)
        print("AVISO V8 pico %.1f dBTP: se rehace la pista con limitador" % tp)
        ff("-i", video_solo, "-i", mezcla, "-filter_complex",
           "[1:a]loudnorm=I=%s:TP=-1.5:LRA=11:measured_I=%.2f:measured_TP=%.2f:measured_LRA=%.2f:measured_thresh=%.2f:offset=%.2f:linear=true,"
           "alimiter=limit=0.79:level=false[a]"
           % (LUFS, m1["input_i"], m1["input_tp"], m1["input_lra"], m1["input_thresh"], m1["target_offset"]),
           "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
           "-movflags", "+faststart", video)
        mf = medir(video)
        lufs, tp = mf["input_i"], mf["input_tp"]
    if abs(lufs - LUFS) > LUFS_TOL or tp > TP_MAX:
        fallas.append("V8 sonoridad %.1f LUFS / %.1f dBTP (se espera %.0f ±%.1f, ≤ %.0f)" % (lufs, tp, LUFS, LUFS_TOL, TP_MAX))

    if f45:  # subtítulos, caption y portadas son los del 9:16
        print("video 4:5 %.1f s · %.1f LUFS · %.1f dBTP → %s" % (ffprobe_dur(video), lufs, tp, rel(video)))
        for f in fallas:
            print("FALLA", f)
        return 1 if fallas else 0
    # subtítulos, caption y portada
    open(os.path.join(sal, "subtitulos.srt"), "w", encoding="utf-8").write(texto_srt(E["escenas"], offs))
    redes = " · ".join("%s %s" % (r["nombre"], r["handle"]) for r in REDES)
    escribir_caption(os.path.join(sal, "caption.md"), g["caption"], redes, ffprobe_dur(video), g.get("palabra_clave") or st.get("palabra_clave"),
                     plataformas_de(st))
    e1 = E["escenas"][0]
    if e1.get("tipo") in ("gancho", "golpe"):  # la portada se lee en silencio: cifra completa, línea entera y el visual completo
        fin_visual = max([x["t"] for x in e1.get("eventos") or [] if x["tipo"] in ("desborde_fin", "pareja_fin", "destacadas_fin", "pin_fin")] or [0])
        t_port = max(e1["T"]["pant"]["hasta"], (e1["T"]["linea"] or [{"start": 0}])[-1]["start"], fin_visual) + 0.35
    else:
        t_port = e1["T"]["tit"] + 1.2
    # portadas: cuadros limpios (sin subtítulos ni barra) que Playwright vuelve a dibujar en el segundo elegido: la del
    # gancho, las alternativas (pregunta del cierre, giro, adivina) y una de texto (video/portada.html) para el feed
    for f in glob.glob(os.path.join(sal, "portada_*.png")):
        os.remove(f)
    portadas = [{"nombre": "", "n": e1["n"], "t": round(min(t_port, e1["dur"] - 0.1), 2), "archivo": os.path.join(sal, "portada.png")}]
    for nombre, k, t in portadas_alternativas(E["escenas"]):
        portadas.append({"nombre": nombre, "n": E["escenas"][k]["n"], "t": round(t, 2), "archivo": os.path.join(sal, "portada_%s.png" % nombre)})
    if e1.get("tipo") == "gancho":
        portadas.append({"nombre": "texto", "pagina": "portada", "archivo": os.path.join(sal, "portada_texto.png")})
    escribir(os.path.join(segs, "portadas.json"), portadas)
    st = estado(trabajo)
    if subprocess.run(["node", os.path.join(RAIZ, "scripts", "video_grabar.js"), "--dir", trabajo, *(["--hilo", tarjetas_dir(trabajo, st)] if st.get("hilo") else []),
                       "--portadas", os.path.join(segs, "portadas.json")], cwd=RAIZ, stdout=subprocess.DEVNULL).returncode:
        return falla("las portadas no se dibujaron")
    print("video %.1f s · %.1f LUFS · %.1f dBTP · %d subtítulos · efectos %d · música %.2f con ducking → %s"
          % (ffprobe_dur(video), lufs, tp, k - 1, len(efectos), MUSICA_VOLUMEN, rel(video)))
    for f in fallas:
        print("FALLA", f)
    return 1 if fallas else 0


# ---------- revisar ----------
def cuadros_de(e):
    """Tiempos de los cuadros de revisión de una escena, según sus eventos (≤ 3)."""
    ev = e.get("eventos") or []
    primero = lambda tipo: next((x["t"] for x in ev if x["tipo"] == tipo), None)  # noqa: E731
    ultimo = lambda tipo: next((x["t"] for x in reversed(ev) if x["tipo"] == tipo), None)  # noqa: E731
    tipo = e.get("tipo")
    if tipo in ("gancho", "golpe", "definicion"):
        ts_ = [(primero("cifra_fin") or 0.5) + 0.15]
        fin_v = next((x["t"] for x in ev if x["tipo"] in ("desborde_fin", "pareja_fin", "destacadas_fin", "pin_fin")), None)
        if fin_v is not None:
            ts_.append(fin_v + 0.3)
    elif tipo == "adivina":
        ts_ = [(ultimo("opcion") or 1.0) + 0.5] + ([primero("pausa") + 0.5] if primero("pausa") is not None else []) + \
              [(primero("revelado") or e["dur"] * 0.6) + 0.4]
    elif tipo == "cierre":
        p_ = primero("pregunta") or e["dur"] * 0.5
        ts_ = [max(0.3, p_ - 0.3), p_ + 0.8]
    elif tipo == "ranking":
        ts_ = [(ultimo("item") or e["dur"] * 0.6) + 0.6]
    elif tipo == "tiempo":
        ts_ = [(primero("pildora") or ultimo("punto") or e["dur"] * 0.6) + 0.5]
    elif tipo == "escala":
        ts_ = [(primero("destacadas") or e["dur"] * 0.5) + 1.0]
    elif tipo == "foto":   # la foto de /historia: el titular entero, la cifra contada (o la fuente)
        ts_ = [(ultimo("titular") or 0.8) + 0.4] + ([primero("cifra") + 1.1] if primero("cifra") is not None else
                                                    [(primero("fuente") or e["dur"] * 0.6) + 0.5])
    elif tipo == "explica":
        pasos_ = [x["t"] for x in ev if x["tipo"] == "paso"]
        ts_ = ([pasos_[len(pasos_) // 2] + 0.5] if len(pasos_) > 2 else []) + [(pasos_[-1] if pasos_ else e["dur"] * 0.5) + 0.8]
    else:
        f, c = primero("foco"), ultimo("conteo_fin")
        ts_ = ([f + 0.6] if f is not None else []) + [(c + 0.3) if c is not None else e["dur"] * 0.5]
    rot = primero("acto_cuenta_fin")   # el rótulo de acto (historia): el año ya contado, el título entero
    if rot is not None:
        ts_.insert(0, rot + 0.3)
    ts_.append(e["dur"] - 0.35)
    return [min(t, e["dur"] - 0.35) for t in ts_]


def modelo_whisper():
    return os.environ.get("HILOS_WHISPER") or os.path.join(WHISPER_DIR, "ggml-small.bin")


_GENERO = {"uno": "un", "una": "un", "veintiuno": "veintiun", "veintiuna": "veintiun"}
_ROMANOS = {"I": 1, "V": 5, "X": 10}


def romano_a_entero(r):
    """«XIX» → 19 (solo I, V y X: los siglos y los ordinales que whisper escribe en romanos); None si no es válido."""
    total = 0
    for k, c in enumerate(r):
        v = _ROMANOS[c]
        total += -v if k + 1 < len(r) and _ROMANOS[r[k + 1]] > v else v
    return total if 0 < total < 40 else None


def clave_fonetica(texto):
    """Lo que suena igual en español, igual: sin espacios ni h muda, v → b, g ante e/i → j, ll → y, z y c ante e/i → s,
    qu → k, sin letras dobles ni s final. V11 no avisa cuando lo esperado y lo oído tienen la misma clave (Córdova y
    Córdoba, Brahva y brava, Monge y monje, «Centro Americana» y «centroamericana», «a la Gallo» y «al agallo»)."""
    t = re.sub(r"[^a-z]", "", texto.lower())
    t = re.sub(r"(?<![cs])h", "", t)
    t = t.replace("v", "b").replace("ll", "y").replace("qu", "k")
    t = re.sub(r"g(?=[ei])", "j", t)
    t = re.sub(r"c(?=[ei])", "s", t).replace("z", "s")
    t = re.sub(r"(.)\1+", r"\1", t)
    return re.sub(r"s$", "", t)


# m284 (2026-11-16, Tortrix): una sigla con «&» («E&N», «AT&T») se lee letra por letra, sin la «y»: la voz dijo «e ene» y
# la escucha esperaba «e n» (falso aviso en 6 escenas). Las vocales se dicen como suenan; las consonantes, por su nombre.
NOMBRE_LETRA_ESCUCHA = dict(NE.NOMBRES_LETRA, A="a", E="e", I="i", O="o", U="u", Y="ye")
RE_SIGLA_Y = re.compile(r"(?<![\w&])([A-ZÑ]{1,3}(?:&[A-ZÑ]{1,3})+)(?![\w&])")
# m241 (2026-11-15, Pollo Pinulito): whisper escribe en inglés lo que suena igual: la voz dice «tuit» y whisper «tweet»
OIDO_IGUAL = {"tweet": "tuit", "tweets": "tuits", "twitter": "tuiter", "tweetear": "tuitear"}


def sigla_con_y(t):
    """m284: «E&N» → «e ene», «AT&T» → «a te te» (como se dice: letra por letra, la «&» no suena)."""
    return RE_SIGLA_Y.sub(lambda m: " ".join(NOMBRE_LETRA_ESCUCHA.get(c, c) for c in m.group(1) if c != "&"), t or "")


# m426 (2026-11-19, serie): whisper escribe «el 1º de mayo» y la voz dijo «primero»: los ordinales con º/ª, a palabras
ORDINALES_ESCUCHA = ["primer", "segund", "tercer", "cuart", "quint", "sext", "séptim", "octav", "noven", "décim"]
RE_ORDINAL = re.compile(r"\b(10|[1-9])\s?([º°ª])")
# m436/m440 (2026-11-19, serie): whisper pega la letra a los dígitos («S24» por «Ese veinticuatro», «ca2» por «CA-dos»)
RE_LETRAS_DIGITOS = re.compile(r"\b(?!Q\d)([A-Za-zÑñ]{1,3})(?=\d)")   # «Q250» no: es dinero (numeros_es lo dice)


def ordinal_a_palabras(m):
    """m426: «1º» → «primero», «2ª» → «segunda», «3º» → «tercero»."""
    return ORDINALES_ESCUCHA[int(m.group(1)) - 1] + ("a" if m.group(2) == "ª" else "o")


def letra_por_nombre(toks):
    """m436: una letra suelta vale lo mismo que su nombre («s» ≡ «ese»): para cotejar «S24» con «Ese veinticuatro»."""
    return [tokens_escucha(NOMBRE_LETRA_ESCUCHA.get(w.upper(), w))[0] if len(w) == 1 and w.isalpha() else w for w in toks]


def tokens_escucha(texto, oido=False, lectura="miles"):
    """Palabras comparables: minúsculas, sin tildes ni puntuación, sin género en los numerales (una/uno → un,
    doscientas → doscientos). En lo oído, antes, el punto de miles de whisper («4.464», «12.878») se quita, la coma
    decimal («1,8») pasa a punto, los ordinales («1º», «2ª») a palabras (m426), las letras pegadas a dígitos se separan
    («S24» → «S 24», m436) y los dígitos a palabras con numeros_es, igual que la locución."""
    t = texto or ""
    if oido:
        t = RE_ORDINAL.sub(ordinal_a_palabras, t)
        t = RE_LETRAS_DIGITOS.sub(r"\1 ", t)
        # whisper escribe en romanos los siglos y los ordinales («siglo XIX»): a dígitos, y luego a palabras
        t = re.sub(r"\b[IVX]{2,}\b", lambda m: str(romano_a_entero(m.group(0)) or m.group(0)), t)
        if lectura == "espacio":   # m795: «46 4 por ciento» es «cuarenta y seis punto cuatro» (whisper no escribió el punto)
            t = re.sub(r"(?<![\d.,])(\d{1,3}) (\d)(?![\d.,])", r"\1.\2", t)
        if lectura != "decimal":   # m760: «2.016 metros» puede ser dos mil dieciséis o dos punto cero dieciséis: se prueban las dos
            t = re.sub(r"(?<![\d.])\d{1,3}(?:\.\d{3})+(?![.,]?\d)", lambda m: m.group(0).replace(".", ""), t)
        t = re.sub(r"(?<=\d),(?=\d{1,2}(?!\d))", ".", t)
        NE.AVISOS.clear()
        try:
            t = NE.convertir(t)[1]
        except ValueError:
            pass
        NE.AVISOS.clear()
    t = sigla_con_y(t)   # m284: «E&N» → «e ene» (en lo esperado y en lo oído)
    t = unicodedata.normalize("NFKD", t.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return [re.sub(r"cientas$", "cientos", _GENERO.get(w, OIDO_IGUAL.get(w, w) if oido else w))
            for w in re.findall(r"[a-z0-9]+", t)]


_PEQUENOS = {}


def hora_equivalente(esperado, oido):
    """«diez y cinco» frente a «quince»: whisper suma los dos números de una hora dicha a la antigua (m038)."""
    if not _PEQUENOS:
        for k in range(0, 60):
            try:
                _PEQUENOS[" ".join(tokens_escucha(NE.convertir(str(k))[1]))] = k
            except ValueError:
                pass
        NE.AVISOS.clear()
    if len(esperado) < 3 or "y" not in esperado:
        return False
    i = esperado.index("y")
    a, b, o = " ".join(esperado[:i]), " ".join(esperado[i + 1:]), " ".join(oido)
    return a in _PEQUENOS and b in _PEQUENOS and o in _PEQUENOS and _PEQUENOS[a] + _PEQUENOS[b] == _PEQUENOS[o] and _PEQUENOS[a] <= 12


_NUMERALES = set()


def es_numeral(tok):
    """¿Un token ya normalizado (tokens_escucha) es parte de un NÚMERO? Dígitos, unidades, decenas, centenas, «mil»,
    «millón», el «punto» o la «coma» decimal, «ciento» y «primero». La unidad («quetzales», «kilómetros», «dólares») y los
    conectores («y», «por», «con», «a») no lo son: van en el mismo segmento numérico de la locución, pero no son la cifra."""
    if not _NUMERALES:
        base = list(NE.UNIDADES) + list(NE.DECENAS.values()) + list(NE.CENTENAS.values())
        _NUMERALES.update(t for w in base for t in tokens_escucha(w))
        _NUMERALES.update("un veintiun cien ciento mil millon millones billon billones punto coma primero".split())
    return any(c.isdigit() for c in tok) or tok in _NUMERALES


ESCUCHA_PARECIDO = 0.75   # m161: lo que whisper oyó en lugar de la palabra tiene que sonar parecido (clave fonética): «que sales» por
                          # «quetzales» da 0.92; «que sales que sales» (un titubeo) 0.63 y «dólares» 0.31: esos se quedan FALLA


def solo_palabra_junto_a_cifra(esperadas, oidas):
    """m161 («quetzales» → «que sales»): ¿la diferencia de un tramo numérico está en una palabra que NO es el número y que
    whisper oyó como algo que suena parecido? Falso si entre lo esperado o lo oído hay un numeral (la cifra misma difiere:
    eso siempre es FALLA), si whisper no oyó nada en su lugar (la voz pudo saltarse la unidad) o si lo oído no se parece
    (otra palabra: «dólares» por «quetzales»)."""
    if not esperadas or not oidas or any(es_numeral(t) for t in list(esperadas) + list(oidas)):
        return False
    return difflib.SequenceMatcher(None, clave_fonetica("".join(esperadas)), clave_fonetica("".join(oidas))).ratio() >= ESCUCHA_PARECIDO


def numero_pegado_a_su_nombre(esperadas, oidas):
    """m1089: un nombre con su número («Quetzal-uno») que whisper escribe en UNA palabra («Quetzaluno»): lo oído es lo
    esperado sin espacios. El numeral esperado ya viene sin género (uno/una → un, como en tokens_escucha) y lo oído, al ir
    pegado, lo conserva: se le quita igual antes de comparar. Otro número («Quetzaldos») no casa y sigue siendo falta."""
    if len(oidas) != 1 or len(esperadas) < 2:
        return False
    junto, w = "".join(esperadas), oidas[0]
    return w == junto or any(w.endswith(con) and w[:-len(con)] + sin == junto for con, sin in _GENERO.items())


def contiene_seguido(toks, tramo):
    """¿`tramo` aparece seguido dentro de `toks`?"""
    n = len(tramo)
    return bool(n) and any(toks[k:k + n] == tramo for k in range(len(toks) - n + 1))


OIDOS = os.path.join(RAIZ, "design", "voz", "oidos.json")
_OIDOS = {}


def oidos_conocidos():
    """m238: {nombre (tokens unidos) → {lo que whisper suele escribir (tokens unidos)}} de design/voz/oidos.json. Un nombre
    propio bien dicho que whisper escribe distinto («Xela» → «Sheila») no es un aviso de la escucha."""
    if "t" not in _OIDOS:
        t = {}
        try:
            with open(OIDOS, encoding="utf-8") as fh:
                for nombre, d in (json.load(fh).get("oidos") or {}).items():
                    k = " ".join(tokens_escucha(nombre))
                    if k:
                        t[k] = {" ".join(tokens_escucha(x, oido=True)) for x in (d.get("oye") or [])}
        except (OSError, ValueError, AttributeError):
            pass
        _OIDOS["t"] = t
    return _OIDOS["t"]


ESCALAS_VALOR = (("mil millones", 1e9), ("millones", 1e6), ("millón", 1e6), ("mil", 1e3))


def valor_de_cifra(p):
    """El valor de un segmento numérico tal como va en pantalla («Q19,624.2 millones» → 19624200000.0); None si no es una
    sola cifra clara (un rango, un porcentaje con decimales que whisper no escribiría entero…)."""
    ms = re.findall(r"(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?![\d,])", p or "")
    if len(ms) != 1:
        return None
    v = float(ms[0][0].replace(",", "") + (ms[0][1] or ""))
    resto = (p or "").lower()
    for nombre, k in ESCALAS_VALOR:
        if re.search(r"\b%s\b" % nombre, resto):
            return v * k
    return v


def cifras_iguales_a_voz(oido, segmentos):
    """m795 · si whisper escribió ENTERA en dígitos una cifra grande (≥ 10,000) que la voz dijo en palabras, y su valor es el
    del segmento numérico, se cambia por la voz de ese segmento: son la misma cifra. Un valor distinto no se toca (sigue
    siendo falta)."""
    valores = {}
    for sg in segmentos:
        if sg.get("num"):
            v = valor_de_cifra(sg.get("p"))
            if v is not None and v >= 10000 and abs(v - round(v)) < 1e-6:
                valores.setdefault(int(round(v)), sg["v"])
    if not valores:
        return oido

    def cambia(m):
        crudo = m.group(0)
        if not re.fullmatch(r"\d+|\d{1,3}(?:[.,]\d{3})+", crudo):
            return crudo
        return valores.get(int(re.sub(r"[.,]", "", crudo)), crudo)
    return re.sub(r"(?<![\w.,])\d[\d.,]*\d(?![\w]|[.,]\d)", cambia, oido or "")


def comparar_escucha(segmentos, oido, omitir=None, scribe=None):
    """Compara la locución (los `segmentos` p/v/num de locucion.json) con lo que whisper oyó → (faltas, avisos,
    % de palabras distintas). Un tramo distinto que toca una palabra numérica es falta; el resto, aviso. `omitir`: una
    cita en otro idioma (whisper corre con -l es y no la transcribe): sus palabras no se comparan ni cuentan.
    `scribe` (m161): el texto que Scribe oyó en esa misma toma (audio/palabras_N.json). Una falta baja a aviso SOLO si la
    diferencia no está en el número (solo_palabra_junto_a_cifra) y Scribe trae lo esperado, con su palabra de cada lado:
    Scribe alinea el prompt, así que por sí solo no prueba nada; por eso un número distinto se queda FALLA diga lo que diga."""
    esperado, numerico = [], []
    for sg in segmentos:
        toks = tokens_escucha(sg["v"])
        esperado += toks
        numerico += [bool(sg.get("num"))] * len(toks)
    om, fuera = (tokens_escucha(omitir) if omitir else []), [False] * len(esperado)
    for k in (range(len(esperado) - len(om) + 1) if om else []):
        if esperado[k:k + len(om)] == om:
            fuera[k:k + len(om)] = [True] * len(om)
            break
    # m760, m795: lo que whisper escribe con cifras admite más de una lectura («2.016» mil o decimal; «46 4» con el punto
    # que no escribió): se queda la que más se parece a lo esperado. Si ninguna casa, la falta sigue siendo falta.
    # Y una cifra grande que whisper escribió entera en dígitos («19624200000» por «diecinueve mil seiscientos
    # veinticuatro punto dos millones») vale lo que el segmento: se cambia por su voz antes de comparar
    oido = cifras_iguales_a_voz(oido, segmentos)
    oidos = max((tokens_escucha(oido, oido=True, lectura=l) for l in ("miles", "decimal", "espacio")),
                key=lambda o: difflib.SequenceMatcher(None, esperado, o, autojunk=False).ratio())
    de_scribe = tokens_escucha(scribe, oido=True) if scribe else []
    faltas, avisos, distintos = [], [], 0
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, esperado, oidos, autojunk=False).get_opcodes():
        if op == "equal":
            continue
        resto = [i for i in range(i1, i2) if not fuera[i]]
        if (i2 > i1 and not resto) or (i1 == i2 and any(fuera[max(0, i1 - 1):i1 + 1])):
            continue   # el tramo es la cita en otro idioma (o lo que whisper oyó en su lugar): no se compara
        num = any(numerico[i] for i in resto)
        if not num and resto and j2 > j1 and clave_fonetica("".join(esperado[i] for i in resto)) == clave_fonetica("".join(oidos[j1:j2])):
            continue   # suena igual (homófonos, palabras juntas o separadas): whisper lo escribió distinto, la voz lo dijo bien
        if not num and resto and j2 > j1 and " ".join(oidos[j1:j2]) in oidos_conocidos().get(" ".join(esperado[i] for i in resto), ()):
            continue   # m238: un nombre propio que whisper escribe así cuando la voz lo dice bien (design/voz/oidos.json)
        if resto and j2 > j1 and letra_por_nombre([esperado[i] for i in resto]) == letra_por_nombre(oidos[j1:j2]):
            continue   # m436: «ese» y «s» (whisper escribió «S24» por «Ese veinticuatro»): la letra suena como su nombre
        if resto and j2 > j1 and hora_equivalente([esperado[i] for i in resto], oidos[j1:j2]):
            continue   # m038: «las diez y cinco» (la forma antigua de las 10:05) que whisper oye como «las 15»
        if num and len(resto) == i2 - i1 and numero_pegado_a_su_nombre([esperado[i] for i in resto], oidos[j1:j2]):
            continue   # m1089: «Quetzal-uno» que whisper escribe «Quetzaluno»: el nombre y su número, juntos; la cifra se dijo bien
        distintos += max(len(resto), j2 - j1) if resto else 0
        msg = "esperaba «%s», oyó «%s»" % (" ".join(esperado[i] for i in resto) or "—", " ".join(oidos[j1:j2]) or "—")
        # V11 (2026-11-07): la voz repitió lo que acaba de decir o va a decir («si se… o si se indica»): un tramo que
        # whisper oyó DE MÁS y que repite ≥ 2 palabras vecinas es un titubeo, no una grafía distinta → falta
        vecinas = esperado[max(0, i1 - 3):i2 + 3]
        if j2 - j1 > len(resto) and sum(1 for w in oidos[j1:j2] if len(w) > 1 and w in vecinas) >= 2:
            faltas.append(msg + " (la voz repitió palabras: titubeo)")
            continue
        if num and de_scribe and len(resto) == i2 - i1 and solo_palabra_junto_a_cifra([esperado[i] for i in resto], oidos[j1:j2]) \
                and contiene_seguido(de_scribe, esperado[max(0, i1 - 1):i2 + 1]):
            avisos.append(msg + " (no es la cifra: whisper oyó otra palabra junto al número, que sí coincide; Scribe oyó lo esperado)")
            continue
        (faltas if num else avisos).append(msg)
    return faltas, avisos, round(100.0 * distintos / max(1, len(esperado) - sum(fuera)), 1)


def cmd_whisper(a):
    """Baja el modelo de whisper.cpp una sola vez (make whisper)."""
    destino = modelo_whisper()
    if os.path.exists(destino):
        print("ya está: %s (%.0f MB)" % (rel(destino), os.path.getsize(destino) / 1e6))
        return 0
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    print("bajando %s → %s" % (WHISPER_URL, rel(destino)))
    ultimo = [-1]

    def avance(bloques, tam, total):
        pct = int(100 * bloques * tam / total) if total > 0 else 0
        if pct // 10 != ultimo[0] // 10:
            ultimo[0] = pct
            print("  %d %%" % pct)
    urllib.request.urlretrieve(WHISPER_URL, destino + ".parte", avance)
    os.replace(destino + ".parte", destino)
    print("listo: %s (%.0f MB)" % (rel(destino), os.path.getsize(destino) / 1e6))
    return 0


ESCUCHA_REGLAS = 3   # (3: m284 siglas con &, m241 «tweet») versión de las reglas de cotejo: al cambiarlas, lo ya oído se vuelve a cotejar (sin volver a correr whisper)
RE_NOMBRE = re.compile(r"[A-ZÁÉÍÓÚÑ][\wáéíóúñüÁÉÍÓÚÑ'’-]*")
RE_ORACION = re.compile(r"[.!?…:;]+|[¿¡«»\"“”()\[\]—–]|\n")
PARTICULAS_NOMBRE = ("de", "del", "la", "las", "los")
PROMPT_NOMBRES_MAX = 400   # caracteres del glosario para whisper (su tope es n_text_ctx/2 tokens: sobra)


def nombres_propios(textos):
    """m071 («Xela» → «Sheila», «Zacapa» → «esa capa», «Diageo» → «viajeo»): los nombres propios de la locución, para
    dárselos a whisper como glosario. Son las palabras con mayúscula que NO abren oración y las siglas, juntas si van
    seguidas («Marta Pérez», «Banco de Guatemala»). La palabra que abre una oración solo entra si en otro sitio va con
    mayúscula en medio de una. Nunca un número (ni dígitos, ni numerales, ni romanos): la escucha es «sin el guion» para
    poder cazar una cifra mal dicha, y un glosario con cifras se las dictaría a whisper. → lista en orden de aparición."""
    oraciones = []
    for t in textos:
        for o in RE_ORACION.split(t or ""):
            ws = re.findall(r"[\wáéíóúñüÁÉÍÓÚÑ'’-]+", o)
            if ws:
                oraciones.append(ws)

    def propio(w):
        if any(c.isdigit() for c in w) or re.fullmatch(r"[IVX]{2,}", w) or any(es_numeral(t) for t in tokens_escucha(w)):
            return False
        return bool(RE_NOMBRE.fullmatch(w))

    def sigla(w):
        return len(w) >= 2 and w.isupper() and propio(w)
    dentro = {w.lower() for ws in oraciones for w in ws[1:] if propio(w)}   # con mayúscula en medio de una oración
    out, vistos = [], set()

    def cerrar(grupo):
        while grupo and grupo[-1].lower() in PARTICULAS_NOMBRE and not grupo[-1][0].isupper():
            grupo.pop()
        nombre = " ".join(grupo)
        if nombre and nombre.lower() not in vistos:
            vistos.add(nombre.lower())
            out.append(nombre)
    for ws in oraciones:
        grupo = []
        for k, w in enumerate(ws):
            es = propio(w) and (k > 0 or sigla(w) or w.lower() in dentro)
            if es:
                grupo.append(w)
            elif grupo and w in PARTICULAS_NOMBRE and k + 1 < len(ws):
                grupo.append(w)   # «Banco de Guatemala»: la partícula sigue si después viene otro nombre (cerrar quita la que sobra)
            else:
                cerrar(grupo)
                grupo = []
        cerrar(grupo)
    return out


def prompt_nombres(loc):
    """El glosario que se le pasa a whisper con --prompt: SOLO nombres propios de la locución, separados por comas."""
    out, largo = [], 0
    for n in nombres_propios([e.get("voz") or "" for e in loc.get("escenas") or []]):
        if largo + len(n) + 2 > PROMPT_NOMBRES_MAX:
            break
        out.append(n)
        largo += len(n) + 2
    return ", ".join(out) + "." if out else ""


def whisper_listo(modelo):
    return bool(shutil.which("whisper-cli")) and os.path.exists(modelo)


def whisper_acepta_prompt():
    """¿Este whisper-cli tiene --prompt? (se mira en su --help una vez; una versión vieja no la trae y fallaría con ella)"""
    if not hasattr(whisper_acepta_prompt, "v"):
        try:
            r = subprocess.run(["whisper-cli", "--help"], capture_output=True, text=True, timeout=20)
            whisper_acepta_prompt.v = "--prompt" in (r.stdout or "") + (r.stderr or "")
        except (OSError, subprocess.SubprocessError):
            whisper_acepta_prompt.v = False
    return whisper_acepta_prompt.v


def transcribir_whisper(voz, base, modelo, prompt=""):
    """Una voz → (lo que whisper.cpp oyó, error). `prompt` = glosario de nombres propios (prompt_nombres), si la versión lo acepta."""
    hilos = str(max(1, min(8, (os.cpu_count() or 2) // 2)))
    ff("-i", voz, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", base + ".wav")
    cmd = ["whisper-cli", "-m", modelo, "-l", "es", "-np", "-oj", "-of", base, "-t", hilos, "-f", base + ".wav"]
    if prompt and whisper_acepta_prompt():
        cmd += ["--prompt", prompt]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode or not os.path.exists(base + ".json"):
        return None, (r.stderr or r.stdout).strip()[-300:]
    return " ".join(x.get("text", "") for x in leer(base + ".json").get("transcription") or []).strip(), None


def sha1_archivo(ruta):
    h = hashlib.sha1()
    with open(ruta, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def texto_scribe(trabajo, n):
    """Lo que Scribe oyó en la toma de la escena n (audio/palabras_N.json), como texto; "" si no hay o no se puede leer."""
    try:
        ws = leer(os.path.join(trabajo, "audio", "palabras_%d.json" % n))
        ws = ws["words"] if isinstance(ws, dict) else ws
        return " ".join(str(w.get("text") or "") for w in sin_etiquetas([w for w in ws if isinstance(w, dict) and isinstance(w.get("text"), str)])).strip()
    except (OSError, ValueError, KeyError, TypeError):
        return ""


def huellas_escucha(voz, modelo, e, scribe):
    """(huella del audio, huella de la escucha). La del audio = sha1 del mp3 + el modelo: mientras no cambie, lo que whisper
    oyó sigue valiendo. La de la escucha suma lo que se coteja (la voz esperada con sus tramos numéricos, la cita que se
    omite, lo que oyó Scribe) y la versión de las reglas: mientras no cambie, el resultado (ok o falla) es el mismo."""
    h_audio = hashlib.sha1(("%s|%s" % (sha1_archivo(voz), os.path.basename(modelo))).encode("utf-8")).hexdigest()
    segs = [[sg.get("v"), bool(sg.get("num"))] for sg in e.get("segmentos") or [{"v": e.get("voz"), "num": False}]]
    cuerpo = json.dumps([ESCUCHA_REGLAS, h_audio, segs, e.get("escucha_omitir") or "", scribe or ""], ensure_ascii=False, sort_keys=True)
    return h_audio, hashlib.sha1(cuerpo.encode("utf-8")).hexdigest()


def escuchar_escena(trabajo, e, modelo, previo, transcribir, prompt="", de_nuevo=False):
    """La escucha de una escena, con caché por huella → (registro para escucha.json, cómo salió, error).
    cómo = «cache» (nada cambió: se reusa el resultado), «oido» (la voz y el modelo son los mismos: se vuelve a cotejar lo
    que whisper ya oyó, sin correrlo) o «whisper» (se transcribe). `transcribir(voz, base, modelo, prompt)` → (oído, error)."""
    n = e["n"]
    voz = os.path.join(trabajo, "audio", "voz_%d.mp3" % n)
    scribe = texto_scribe(trabajo, n)
    h_audio, huella = huellas_escucha(voz, modelo, e, scribe)
    previo = previo if isinstance(previo, dict) else {}
    if not de_nuevo and previo.get("huella") == huella and isinstance(previo.get("faltas"), list):
        return previo, "cache", None
    if not de_nuevo and previo.get("huella_audio") == h_audio and isinstance(previo.get("oido"), str):
        oido, como = previo["oido"], "oido"
    else:
        oido, error = transcribir(voz, os.path.join(trabajo, "audio", "escucha_%d" % n), modelo, prompt)
        if oido is None:
            return None, "whisper", error
        como = "whisper"
    faltas, avisos, pct = comparar_escucha(e.get("segmentos") or [{"v": e["voz"], "num": False}], oido, e.get("escucha_omitir"), scribe=scribe)
    return {"oido": oido, "faltas": faltas, "avisos": avisos, "distinto_pct": pct, "huella": huella, "huella_audio": h_audio}, como, None


def cmd_escuchar(a):
    """V11: transcribe cada voz con whisper.cpp (sin el guion) y coteja con la locución: Scribe, conectado al nodo TTS,
    alinea el prompt y no detecta una cifra mal dicha; esto sí. Sin whisper-cli o sin modelo, avisa y sale 0.
    · Caché por huella (audio/escucha.json): una escena cuya voz, modelo y texto esperado no cambiaron no se vuelve a
      escuchar; se repite su resultado, ok o falla (`--de-nuevo` lo fuerza). `producir` reanudado y los retoques solo oyen
      lo que cambió.
    · A whisper se le pasa un glosario con los nombres propios de la locución (m071), nunca cifras ni el texto de la escena.
    · Antes de fallar se mira lo que oyó Scribe (m161): solo baja a aviso una palabra que no es la cifra (comparar_escucha)."""
    trabajo = os.path.abspath(a.trabajo)
    loc = leer(os.path.join(trabajo, "locucion.json"))
    modelo = os.path.abspath(a.modelo) if a.modelo else modelo_whisper()
    if not whisper_listo(modelo):
        print("AVISO V11: sin whisper-cli o sin modelo (%s): la escucha se salta · brew install whisper-cpp · make whisper" % rel(modelo))
        return 0
    solo = {int(x) for x in a.solo.split(",")} if a.solo else None
    a_mano = {int(x) for x in a.oido.split(",")} if getattr(a, "oido", None) else set()
    ruta = os.path.join(trabajo, "audio", "escucha.json")
    informe = leer(ruta) if os.path.exists(ruta) else {"escenas": {}}
    informe.setdefault("escenas", {})
    informe["modelo"] = os.path.basename(modelo)
    prompt = prompt_nombres(loc)
    informe["prompt"] = prompt
    con_faltas, reusadas, oidas = [], 0, 0
    for e in loc["escenas"]:
        n = e["n"]
        if solo and n not in solo:
            continue
        voz = os.path.join(trabajo, "audio", "voz_%d.mp3" % n)
        if not os.path.exists(voz):
            escribir(ruta, informe)
            return falla("falta %s" % rel(voz))
        reg, como, error = escuchar_escena(trabajo, e, modelo, informe["escenas"].get(str(n)), transcribir_whisper, prompt, getattr(a, "de_nuevo", False))
        if reg is None:
            escribir(ruta, informe)   # lo ya oído en esta corrida no se pierde
            return falla("whisper-cli falló en E%d: %s" % (n, error))
        previo = informe["escenas"].get(str(n)) or {}
        visto = reg["huella_audio"] if n in a_mano else previo.get("a_mano")
        if visto and visto == reg["huella_audio"]:   # m426: `--oido N` = esta voz ya se oyó a mano y está bien
            reg = dict(reg, a_mano=visto, faltas=[], avisos=list(reg["avisos"]) + ["revisada a mano: %s" % f for f in reg["faltas"]])
        informe["escenas"][str(n)] = reg
        reusadas += como != "whisper"
        oidas += como == "whisper"
        nota = {"cache": " · (sin volver a escuchar: nada cambió)", "oido": " · (misma voz: se cotejó lo ya oído)", "whisper": ""}[como]
        faltas, avisos, pct = reg["faltas"], reg["avisos"], reg["distinto_pct"]
        if faltas:
            con_faltas.append(n)
            for f in faltas:
                print("E%-2d FALLA V11: %s%s" % (n, f, nota))
        else:
            print("E%-2d ok · %.0f %% de palabras distintas%s%s%s" % (n, pct, " · aviso: " + " · ".join(avisos) if avisos else "",
                                                                 " · (cita en otro idioma: no se compara)" if e.get("escucha_omitir") else "", nota))
    escribir(ruta, informe)
    if reusadas:
        print("escucha: %d escena(s) con whisper, %d sin volver a escuchar (--de-nuevo las fuerza)" % (oidas, reusadas))
    if con_faltas:
        return falla("V11: rehaz la voz de %s (una retoma por escena) o escúchala tú" % ", ".join("E%d" % n for n in con_faltas))
    return 0


def movimiento_de(clip, fps=QUIETUD_FPS, recorte=None):
    """Diferencia media de luma (0–255) entre cuadros consecutivos, muestreados a `fps` y a 270 px de ancho. La media
    sale del plano Y crudo de los cuadros de diferencia, no de signalstats: con el grano fijo de Noche, x264 retoca unos
    pocos píxeles en ±1 entre cuadros de una pantalla congelada y signalstats da YAVG de 1.5–7.7 en esos cuadros casi
    negros (la media real es < 0.001), así que V12 no veía la pantalla quieta. Con movimiento, las dos medidas coinciden."""
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                        "-of", "csv=p=0", clip], capture_output=True, text=True)
    try:
        ancho, alto = (int(x) for x in r.stdout.strip().split(",")[:2])
    except ValueError:
        return []
    crop = ""
    if recorte:   # (x, y, ancho, alto) en píxeles: solo esa región (el lienzo de una animación, sin barra ni subtítulos)
        x, y, cw, chh = recorte
        cw, chh = min(cw, ancho - x), min(chh, alto - y)
        crop, ancho, alto = "crop=%d:%d:%d:%d," % (cw, chh, x, y), cw, chh
    w, h = 270, max(2, 2 * round(270 * alto / ancho / 2))   # alto par: yuv420p
    r = subprocess.run(["ffmpeg", "-v", "error", "-nostats", "-i", clip, "-vf",
                        "%sfps=%d,scale=%d:%d,tblend=all_mode=difference,format=yuv420p" % (crop, fps, w, h), "-f", "rawvideo", "-"],
                       capture_output=True)
    n, b = w * h, r.stdout
    paso = n * 3 // 2   # cada cuadro yuv420p: el plano Y (n bytes) y luego U y V a un cuarto
    return [sum(b[i:i + n]) / n for i in range(0, len(b) - paso + 1, paso)]


def ventanas_quietas(vals, fps=QUIETUD_FPS, minimo=QUIETUD_S, umbral=QUIETUD_UMBRAL, saltar=TRANSICION):
    """[(inicio_s, dur_s)] de los tramos de ≥ `minimo` s en que ningún cuadro muestreado se mueve (YAVG < umbral);
    los primeros `saltar` s (la transición de entrada) no cuentan."""
    out, ini, k0 = [], None, int(round(saltar * fps))
    for k, v in enumerate(vals + [umbral]):   # centinela: cierra el último tramo
        if k >= k0 and v < umbral:
            ini = k if ini is None else ini
        elif ini is not None:
            if (k - ini) / fps >= minimo:
                out.append((round(ini / fps, 2), round((k - ini) / fps, 2)))
            ini = None
    return out


# ---------- V21 novedad visual y V22 sobrecarga ----------
# V21: un «cambio» es la diferencia media de luma contra el cuadro de 1 s antes, dividida por lo que hay dibujado (la
# desviación media respecto del color de fondo), sobre el 70 % de arriba del cuadro (sin la franja de los subtítulos,
# que cambian a cada palabra). Medido 2026-11-06 (La Línea parte 1 y la maqueta de /historia): la deriva del Ken Burns
# da ≤ 0.12, un sub-plano o un salto de cámara 0.22–0.7, una entrada o un corte > 0.4 → NOVEDAD_UMBRAL 0.18. Un tramo
# de más de NOVEDAD_AVISO_S sin cambio avisa; de más de NOVEDAD_FALLA_S falla. El gancho, la cita y el cierre, fuera.
NOVEDAD_FPS, NOVEDAD_UMBRAL, NOVEDAD_AVISO_S, NOVEDAD_FALLA_S = 4, 0.18, 12.0, 5.0   # con la cámara quieta: aviso desde 12 s
NOVEDAD_EXENTAS = ("gancho", "cita", "cierre")
NOVEDAD_SOLO_AVISO = ("toma",)   # el clip se mueve solo; una toma de una lámina quieta (una conferencia) solo avisa
NOVEDAD_ESTRICTO = False    # desde F5 (sub-planos y saltos en toda escena): un tramo de más de 5 s sin cambio falla


def novedad_de(clip, fps=NOVEDAD_FPS):
    """Cambio relativo de cada cuadro muestreado contra el de 1 s antes (la primera s no cuenta)."""
    w, h = 96, 119
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", clip, "-vf", "crop=iw:ih*0.70:0:0,fps=%d,scale=%d:%d,format=gray"
                        % (fps, w, h), "-f", "rawvideo", "-"], capture_output=True)
    n, b = w * h, r.stdout
    F = [b[i:i + n] for i in range(0, len(b) - n + 1, n)]

    def dibujo(f):
        fondo = max(set(f), key=f.count)
        return sum(abs(x - fondo) for x in f) / n
    act = [dibujo(f) for f in F]
    return [sum(abs(x - y) for x, y in zip(F[k], F[k - fps])) / n / max(1.0, act[k], act[k - fps]) for k in range(fps, len(F))]


def tramos_sin_cambio(vals, fps=NOVEDAD_FPS, umbral=NOVEDAD_UMBRAL, minimo=NOVEDAD_AVISO_S):
    """[(inicio_s, dur_s)] de los tramos sin cambio de al menos `minimo` s (inicio relativo a la escena)."""
    out, ini = [], None
    for k, v in enumerate(vals + [umbral + 1]):
        if v < umbral:
            ini = k if ini is None else ini
        elif ini is not None:
            d = (k - ini) / fps + 1.0   # el cuadro k compara con el de 1 s antes: el tramo empezó 1 s antes
            if d >= minimo:
                out.append((round(ini / fps, 2), round(d, 2)))
            ini = None
    return out


ENTRADAS_VISUALES = ("entrada", "cifra", "fuente", "plano", "persona", "acto", "toma", "nodo")
SFX_SEPARACION_S, SFX_RITMO_S = 0.4, 2.5
SFX_CLAVE = ("resolucion", "grave", "impacto", "riser", "mazo", "sello", "pulso")


def ralear_sfx(sfx):
    """V22: los efectos de una escena en orden, sin dos a menos de SFX_SEPARACION_S (se queda el primero; el riser del
    pago, que empieza antes de la escena, no cuenta)."""
    out = []
    for t, k in sorted(sfx, key=lambda x: x[0]):
        # un tren del mismo efecto (los tics de un conteo, los votos del hemiciclo) es un solo gesto: no se ralea
        if out and t >= 0 and out[-1]["t"] >= 0 and t - out[-1]["t"] < SFX_SEPARACION_S and out[-1]["id"] != k:
            if k not in SFX_CLAVE:
                continue
            while out and out[-1]["t"] >= 0 and t - out[-1]["t"] < SFX_SEPARACION_S and out[-1]["id"] not in SFX_CLAVE:
                out.pop()   # el efecto clave (la resolución, el giro, el golpe) manda sobre el menor que lo pisaba
        out.append({"t": round(t, 3), "id": k})
    return out


def sobrecarga(S):
    """V22 sobre los eventos y efectos de una escena (el cierre tiene presupuesto propio): ≤ 2 entradas visuales en
    0.5 s; ningún cambio de plano a ± PLANO_LIBRE_S de una cifra o una tarjeta de persona; efectos ≥ 0.4 s aparte y en
    promedio uno cada ≤ 2.5 s."""
    if S.get("tipo") == "cierre" or S.get("plantilla") == "cierre":
        return []
    n, out = S.get("n"), []
    ev = sorted((x["t"], x["tipo"]) for x in S.get("eventos") or [] if x["tipo"] in ENTRADAS_VISUALES)
    for i, (t, _) in enumerate(ev):
        juntas = [k for u, k in ev[i:] if u - t <= 0.5]
        if len(juntas) > 2:
            out.append("V22 E%d %d entradas en 0.5 s desde %.1f s (%s): sepáralas" % (n, len(juntas), t, ", ".join(juntas)))
            break
    focos = [t for t, k in ev if k in ("cifra", "persona")]
    for t, k in ev:
        if k == "plano" and any(0 < abs(t - f) < PLANO_LIBRE_S for f in focos):
            out.append("V22 E%d cambio de plano a %.1f s pegado a una cifra o una tarjeta" % (n, t))
    fxs = sorted(((x["t"], x["id"]) for x in S.get("sfx") or []))
    if any(b[0] - a[0] < SFX_SEPARACION_S and a[1] != b[1] for a, b in zip(fxs, fxs[1:])):
        out.append("V22 E%d dos efectos distintos a menos de %.1f s" % (n, SFX_SEPARACION_S))
    fx = [t for i, (t, k) in enumerate(fxs) if i == 0 or k != fxs[i - 1][1] or t - fxs[i - 1][0] >= SFX_SEPARACION_S]   # un tren cuenta una vez
    if len(fx) > 1 and (S.get("dur") or 0) / len(fx) < SFX_RITMO_S:
        out.append("V22 E%d %d efectos en %.1f s (≤ 1 cada %.1f s)" % (n, len(fx), S.get("dur") or 0, SFX_RITMO_S))
    return out


PRIMER_CUADRO_MIN = 0.015   # V15: fracción mínima de la zona de contenido con algo dibujado en el cuadro 0 del gancho


def llenado_primer_cuadro(clip, f45=False):
    """V15 (R12): fracción de píxeles de la zona de contenido (bajo la barra de arriba, sobre los subtítulos) que se
    distinguen del fondo en el cuadro 0: el primer cuadro es la miniatura del feed y el del bucle."""
    w, h = (108, 135) if f45 else (108, 192)
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", clip, "-frames:v", "1", "-vf", "scale=%d:%d,format=gray" % (w, h),
                        "-f", "rawvideo", "-"], capture_output=True)
    px = r.stdout
    if len(px) < w * h:
        return None
    y0, y1 = (int(h * 0.12), int(h * 0.80)) if f45 else (int(h * 0.17), int(h * 0.71))
    zona = [px[y * w + x] for y in range(y0, y1) for x in range(int(w * 0.08), int(w * 0.81))]
    fondo = max(set(zona), key=zona.count)
    return sum(1 for v in zona if abs(v - fondo) > 24) / len(zona)


def cmd_revisar(a):
    trabajo = os.path.abspath(a.trabajo)
    if es_mesa(estado(trabajo)):   # la mesa se revisa sobre el plano (MV) y con hyperframes check al grabar; aquí, la hoja de contacto
        return mesa("contacto", trabajo, "--formato", a.formato)
    E = leer(os.path.join(trabajo, "escenas.json"))["escenas"]
    f45 = a.formato == "4:5"
    suf, clips_dir, alto = ("_4x5", "clips_4x5", 338) if f45 else ("", "clips", 480)
    rev = os.path.join(trabajo, "revision")
    for f in glob.glob(os.path.join(rev, "c%s_*.png" % suf)):
        os.remove(f)
    k = 0
    for e in E:
        for t in cuadros_de(e):
            k += 1
            ff("-ss", "%.2f" % t, "-i", os.path.join(trabajo, clips_dir, "e%d.mp4" % e["n"]),
               "-frames:v", "1", os.path.join(rev, "c%s_%03d.png" % (suf, k)))
    cols = 3 * min(len(E), 4)
    filas = math.ceil(k / cols)
    out = os.path.join(rev, "contacto%s.png" % suf)
    # la zona segura (V13, video/comun.css) dibujada encima en 9:16: el rectángulo rojo es donde va el contenido
    # (recorte lateral, barra de arriba, fin antes de los subtítulos) y la esquina sombreada, la columna de íconos
    zona = "" if f45 else ("drawbox=x=57:y=215:w=966:h=1155:color=red@0.55:t=5,"
                           "drawbox=x=900:y=1070:w=180:h=850:color=red@0.18:t=fill,")
    ff("-framerate", "1", "-i", os.path.join(rev, "c%s_%%03d.png" % suf), "-vf",
       "%sscale=270:%d,tile=%dx%d:padding=6:color=white" % (zona, alto, cols, filas), "-frames:v", "1", out)
    print("hoja de contacto (%d cuadros: cifra completa · pico del foco · final de cada escena%s) → %s"
          % (k, "" if f45 else "; en rojo, la zona segura", rel(out)))
    # línea de tiempo del video final: un cuadro cada 2 s, para verlo «de corrido» (transiciones incluidas)
    video = os.path.join(trabajo, "salida", "video%s.mp4" % suf)
    if os.path.exists(video):
        n = math.ceil(ffprobe_dur(video) / 2)
        lt = os.path.join(rev, "linea_tiempo%s.png" % suf)
        ff("-i", video, "-vf", "fps=0.5,scale=270:%d,tile=8x%d:padding=4:color=white" % (alto, math.ceil(n / 8)), "-frames:v", "1", lt)
        print("línea de tiempo (%d cuadros, uno cada 2 s) → %s" % (n, rel(lt)))
    # V12 quietud real: tramos en que nada se mueve en pantalla (la deriva cuenta como movimiento)
    quietud, avisos = {"fps": QUIETUD_FPS, "umbral": QUIETUD_UMBRAL, "minimo_s": QUIETUD_S, "escenas": {}}, []
    for e in E:
        vals = movimiento_de(os.path.join(trabajo, clips_dir, "e%d.mp4" % e["n"]))
        tramos = ventanas_quietas(vals)
        quietud["escenas"][str(e["n"])] = {"movimiento": [round(v, 3) for v in vals], "quieto": tramos}
        avisos += ["V12 quietud: E%d %.1f s sin movimiento desde %.1f s" % (e["n"], d, t0) for t0, d in tramos]
    escribir(os.path.join(rev, "quietud%s.json" % suf), quietud)
    # V21 novedad visual: tramos sin cambio de plano ni entrada (la deriva del Ken Burns no cuenta)
    novedad, fallas_v21 = {"fps": NOVEDAD_FPS, "umbral": NOVEDAD_UMBRAL, "escenas": {}}, []
    for e in E:
        tipo = e.get("tipo") or ("cierre" if e.get("plantilla") == "cierre" else "tarjeta")
        if e["n"] == 1 or tipo in NOVEDAD_EXENTAS:
            continue
        vals = novedad_de(os.path.join(trabajo, clips_dir, "e%d.mp4" % e["n"]))
        tramos = tramos_sin_cambio(vals)
        cambios = sum(1 for k, v in enumerate(vals) if v >= NOVEDAD_UMBRAL and (k == 0 or vals[k - 1] < NOVEDAD_UMBRAL))
        novedad["escenas"][str(e["n"])] = {"tipo": tipo, "dur": e.get("dur"), "cambios": cambios,
                                           "plano_medio_s": round((e.get("dur") or 0) / max(1, cambios), 2), "sin_cambio": tramos}
        for t0, d in tramos:
            (fallas_v21 if d > NOVEDAD_FALLA_S and tipo not in NOVEDAD_SOLO_AVISO else avisos).append("V21 novedad: E%d (%s) %.1f s sin cambio de plano desde %.1f s"
                                                                     % (e["n"], tipo, d, t0))
    escribir(os.path.join(rev, "novedad%s.json" % suf), novedad)
    medias = [x["plano_medio_s"] for x in novedad["escenas"].values()]
    if medias:
        print("V21 plano medio %.1f s (objetivo 3–4.5 s) · %d tramo(s) de más de %.0f s sin cambio → %s"
              % (sum(medias) / len(medias), len(fallas_v21), NOVEDAD_FALLA_S, rel(os.path.join(rev, "novedad%s.json" % suf))))
    # V15 primer cuadro (R12): el cuadro 0 del gancho ya cuenta algo (miniatura del feed y vuelta del bucle)
    lleno = llenado_primer_cuadro(os.path.join(trabajo, clips_dir, "e1.mp4"), f45)
    if lleno is not None and lleno < PRIMER_CUADRO_MIN:
        avisos.append("V15 primer cuadro: el cuadro 0 del gancho está casi vacío (%.1f %% dibujado): la cifra o el visual "
                      "van desde el primer cuadro" % (100 * lleno))
    for x in avisos:
        print("AVISO " + x)
    for x in fallas_v21:
        print(("FALLA " if NOVEDAD_ESTRICTO else "AVISO ") + x)
    # los avisos quedan escritos: así se puede contar cuáles se repiten entre piezas
    escribir(os.path.join(rev, "avisos%s.json" % suf), {"avisos": avisos, "v21": fallas_v21})
    if fallas_v21 and NOVEDAD_ESTRICTO:
        return falla("V21: %d tramo(s) de más de %.0f s sin cambio de plano: más fotos, sub-planos o partir la escena"
                     % (len(fallas_v21), NOVEDAD_FALLA_S))
    if avisos and getattr(a, "estricto", False):
        return falla("V12: %d tramo(s) quietos" % len(avisos))
    return 0


def fps_de(clip):
    """r_frame_rate del clip («30/1»), tal como lo aceptan -framerate y -r."""
    return subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate",
                           "-of", "csv=p=0", clip], capture_output=True, text=True).stdout.strip() or "30/1"


def portadas_alternativas(escenas):
    """[(nombre, índice de escena, segundo)] de las portadas además de la del gancho: «cierre» (la frase final, remate o
    pregunta, ya en pantalla) y «giro» (la escena que entra con slideup, con su cifra ya contada)."""
    out = []
    ec = escenas[-1]
    if ec.get("tipo") == "cierre" and (ec.get("T") or {}).get("preg") is not None:
        out.append(("cierre", len(escenas) - 1, min(ec["T"]["preg"] + 0.8, ec["dur"] - 0.1)))
    kg = next((k for k, e in enumerate(escenas) if e.get("transicion") == "slideup"), None)
    if kg is not None:
        eg, ev = escenas[kg], escenas[kg].get("eventos") or []
        fines = [x["t"] for x in ev if x["tipo"] in ("conteo_fin", "cifra_fin")]
        t = max(fines) + 0.3 if fines else eg["dur"] / 2
        out.append(("giro", kg, min(t, eg["dur"] - 0.1)))
    ka = next((k for k, e in enumerate(escenas) if e.get("tipo") == "adivina"), None)
    if ka is not None and (escenas[ka].get("T") or {}).get("opciones"):
        ea = escenas[ka]
        out.append(("adivina", ka, min(ea["T"]["opciones"][-1]["start"] + 0.6, ea["T"]["revelado"] - 0.1, ea["dur"] - 0.1)))
    return out


# ---------- entregar ----------
def resumen_ganchos(trabajo):
    """Para la entrega: los candidatos (familia, visual, pantalla), el elegido, el segundo (versión B) y los puntajes de
    la selección; None si el video no pasó por la fase de ganchos."""
    ruta = os.path.join(trabajo, "ganchos.json")
    if not os.path.exists(ruta):
        return None
    G = leer(ruta)
    sel = leer(os.path.join(trabajo, "seleccion.json")) if os.path.exists(os.path.join(trabajo, "seleccion.json")) else {}
    return {"elegido": G.get("elegido"), "segundo": G.get("segundo"),
            "candidatos": [{"id": c.get("id"), "familia": c.get("familia"), "visual": c.get("visual") or "cifra",
                            "pantalla": c.get("pantalla")} for c in G.get("candidatos") or []],
            "puntajes": sel.get("puntajes"),
            "version_b": os.path.exists(os.path.join(trabajo, "salida", "video_b.mp4"))}


def cmd_entregar(a):
    trabajo = os.path.abspath(a.trabajo)
    st = estado(trabajo)
    E = leer(os.path.join(trabajo, "escenas.json"))
    loc = leer(os.path.join(trabajo, "locucion.json"))
    g = leer(os.path.join(trabajo, "guion.json"))
    destino = os.path.abspath(a.salida or os.path.join(RAIZ, st["hilo"], "video"))
    if not os.path.exists(os.path.join(trabajo, "salida", "video_4x5.mp4")):
        return falla("falta salida/video_4x5.mp4: graba, monta y revisa también --formato 4:5 (el feed de Facebook e "
                     "Instagram) antes de entregar")
    if os.path.exists(os.path.join(trabajo, "salida", MESA_SIN_RENDER)) and not a.salida:
        return falla("este video es un doble sin render (MESA_RENDER=0, de maqueta): vuelve a grabar sin esa variable antes de entregar")
    dep = st.get("departamento")
    if dep:   # /departamento: D3 sobre los captions finales (los que van a caption.md)
        d3_f, d3_av = DP.d3(dep["codigo"], g.get("caption") or {})
        for x in d3_av:
            print("AVISO", x)
        if d3_f:
            for x in d3_f:
                print("FALLA", x)
            return 1
    os.makedirs(destino, exist_ok=True)
    for f in ("video.mp4", "subtitulos.srt", "caption.md", "portada.png"):
        shutil.copy2(os.path.join(trabajo, "salida", f), os.path.join(destino, f))
    for f in glob.glob(os.path.join(destino, "portada_*.png")):
        os.remove(f)
    for f in glob.glob(os.path.join(trabajo, "salida", "portada_*.png")):
        shutil.copy2(f, os.path.join(destino, os.path.basename(f)))
    for f in ("salida/video_4x5.mp4", "revision/contacto_4x5.png", "salida/video_b.mp4"):  # el 4:5 del feed y la versión B
        if os.path.exists(os.path.join(trabajo, f)):
            shutil.copy2(os.path.join(trabajo, f), os.path.join(destino, os.path.basename(f)))
    shutil.copy2(os.path.join(trabajo, "revision", "contacto.png"), os.path.join(destino, "contacto.png"))
    hilo = leer(os.path.join(RAIZ, st["hilo"], "hilo.json"))
    critica, rc = None, os.path.join(trabajo, "critica.json")
    if os.path.exists(rc):
        c = leer(rc)
        critica = {"veredicto": c.get("veredicto"), "vuelta": c.get("vuelta"),
                   "puntajes": {k: (c.get("puntajes") or {}).get(k) for k in PUNTAJES}}
    else:
        print("AVISO sin critica.json: el video se entrega sin la revisión del crítico")
    g1 = g["escenas"][0]
    ruta_cred = os.path.join(trabajo, "audio", "creditos.json")
    creditos = leer(ruta_cred)["total"] if os.path.exists(ruta_cred) else loc["caracteres"]
    entrega = {
        "id": "%s-%s" % (hilo.get("fecha"), st["slug"]), "slug": st["slug"], "hilo": st["hilo"],
        "paleta": st["paleta"], "duracion": st["duracion"], "duracion_s": round(ffprobe_dur(os.path.join(destino, "video.mp4")), 1),
        "n_escenas": len(loc["escenas"]) - 1, "musica": st["musica"], "voz": loc["voz"], "velocidad": VELOCIDAD,
        "creditos_voz": creditos, "contexto_superior": g["contexto_superior"],
        "gancho": {"familia": g1.get("familia"), "visual": g1.get("visual") or "cifra", "pantalla": g1.get("pantalla"),
                   "linea": g1.get("linea"), **({"formula": g1["formula"]} if g1.get("formula") else {})},
        "ganchos": resumen_ganchos(trabajo),
        "promesa": g.get("promesa"), "bisagra": g.get("bisagra"), "critica": critica,
        "escenas": [{"n": e["n"], "tipo": e.get("tipo"), "tuit": e["tuit"], "plantilla": e["plantilla"], "enlace": e.get("enlace"),
                     "golpe": e.get("golpe"), "cinetico": e.get("cinetico"), "adivina": e.get("adivina"), "icono": e.get("icono"), "pantalla": e["pantalla"], "voz": e["voz"],
                     **({"animacion": s.get("animacion"), "mecanismo": (e.get("explica") or {}).get("mecanismo")}
                        if e.get("tipo") == "explica" else {}),
                     "dur": s["dur"]} for e, s in zip(loc["escenas"], [s for s in E["escenas"] if s.get("tipo") != "anuncio"])],
        "cierre": g["cierre"], "caption": g["caption"],
    }
    con_eleccion(entrega, trabajo, g)
    if dep:   # /departamento: memoria.py --video registra sujeto y serie (el tablero de los 22)
        entrega.update(serie=DP.SERIE, sujeto=dep["nombre"], departamento={"codigo": dep["codigo"], "nombre": dep["nombre"],
                                                                         "canon_version": dep.get("canon_version"), "puestos": dep.get("puestos")})
    escribir(os.path.join(destino, "guion.json"), entrega)
    for aid in dict.fromkeys(x["animacion"] for x in entrega["escenas"] if x.get("animacion")):   # usos del catálogo
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "animaciones.py"), "--registrar", aid, "--video", st["slug"]],
                           capture_output=True, text=True)
        print(r.stdout.strip() if r.returncode == 0 else "AVISO no se sumó el uso de «%s» al catálogo: %s" % (aid, r.stdout.strip()))
    if es_parte_serie(st):   # 2026-12-05: las partes no van a YouTube; a YouTube, solo el video completo (/youtube-long)
        print("entregado en %s (%.1f s) · video.mp4 (TikTok, Reels, Facebook) + video_4x5.mp4 (feed) · caption.md con %d "
              "plataformas · parte de serie: no va a YouTube" % (rel(destino), entrega["duracion_s"], len(plataformas_de(st))))
    else:
        print("entregado en %s (%.1f s) · video.mp4 (TikTok, Reels, Shorts) + video_4x5.mp4 (feed) · caption.md con %d "
              "plataformas" % (rel(destino), entrega["duracion_s"], len(PLATAFORMAS)))
    if entrega["duracion_s"] > SHORTS_MAX_S and not es_parte_serie(st):
        print("AVISO dura %.0f s: pasa de los %d s de YouTube Shorts (súbelo como video normal)" % (entrega["duracion_s"], SHORTS_MAX_S))
    return 0


def cmd_musica(a):
    cat = leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"]
    usos = {}
    for v in registros_con_musica():   # los usos en cualquier flujo (cada parte de una serie cuenta con su pista)
        if v.get("flujo") is None and v.get("partes"):   # la pista base de una serie ya la cuentan sus partes
            continue
        for m in (v["musica"] if isinstance(v["musica"], list) else [v["musica"]]):
            n, f = usos.get(m, (0, ""))
            usos[m] = (n + 1, max(f, str(v.get("fecha") or "")))
    for p in cat:
        n, f = usos.get(p["id"], (0, ""))
        print("%-24s %-10s %5.0f s · %d uso(s)%s · %s · temas: %s" % (p["id"], p.get("paleta") or "—", p["duracion_s"], n,
                                                      " (último %s)" % f if f else "", p["ambiente"], ", ".join(p.get("temas") or [])))
    return 0


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "producir":   # la cadena de producción común y reanudable (scripts/producir.py)
        return subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "producir.py")] + sys.argv[2:], cwd=RAIZ).returncode
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")
    p = sub.add_parser("preparar")
    p.add_argument("hilo")
    p.add_argument("--duracion", default=DURACION_DEFECTO)
    p.add_argument("--musica")
    p.add_argument("--trabajo")
    p.add_argument("--permitir-borrador", action="store_true", help="solo para el fixture")
    p.add_argument("--sin-rotacion", action="store_true", help="pruebas: sin bloquear las familias y visuales recientes (R9)")
    p.add_argument("--realizacion", choices=REALIZACIONES, help="quién dibuja el video: mesa (la mesa de archivo en HyperFrames; por defecto) o propio")
    p = sub.add_parser("ganchos", help="ganchos.json: --check de los candidatos o --usar el elegido como escena 1")
    p.add_argument("trabajo")
    x = p.add_mutually_exclusive_group(required=True)
    x.add_argument("--check", action="store_true")
    x.add_argument("--usar", nargs="?", const="", help="id del ganador (sin id: el de seleccion.json)")
    x.add_argument("--opciones", action="store_true", help="los candidatos para que el usuario elija")
    x.add_argument("--elegir", help="id que eligió el usuario → seleccion.json")
    p.add_argument("--segundo", help="id del segundo lugar (versión B); sin él, el de seleccion.json")
    p.add_argument("--por", choices=ELEGIDO_POR, help="quién eligió el gancho (se guarda para medirlo): por defecto usuario con un ID o tras "
                   "--elegir, critico con `--usar` a secas (auto) y propio si lo dictó")
    for nombre, ayuda in (("probar", "el crítico prueba un arreglo en una copia (escena + narración) con los gates"),
                          ("aplicar", "aplica un arreglo en el TRABAJO (escena + narración); restaura si el gate lo rechaza")):
        p = sub.add_parser(nombre, help=ayuda)
        p.add_argument("trabajo")
        p.add_argument("--cambios", required=True, help="JSON en línea o archivo: [{escena, texto} | {escena, campo, valor} | {promesa} | {cierre}]")
    p = sub.add_parser("elegir", help="m787: anota en guion.json quién eligió el gancho y el cierre, sin tocar el texto (cuando se aplicó con `aplicar`)")
    p.add_argument("trabajo")
    p.add_argument("--gancho", metavar="ID|recomendado")
    p.add_argument("--cierre", metavar="ID|recomendado")
    p.add_argument("--por", choices=ELEGIDO_POR, help="quién eligió (por defecto, usuario)")
    p = sub.add_parser("cierres", help="cierres.json: 5 cierres para que el usuario elija; --usar o --propio → guion.cierre")
    p.add_argument("trabajo")
    agregar_args_cierres(p)
    p = sub.add_parser("guion")
    p.add_argument("trabajo")
    p.add_argument("--check", action="store_true", required=True)
    p = sub.add_parser("narracion", help="mide la narración de corrido (guion.narracion) antes de repartirla en escenas (V17–V18)")
    p.add_argument("trabajo")
    p.add_argument("--check", action="store_true")
    sub.add_parser("oyente", help="el digesto del oyente ingenuo: la narración de corrido y luego voz y pantalla por escena").add_argument("trabajo")
    sub.add_parser("fotos", help="las fotos verificadas del TRABAJO para el gancho con visual foto (las baja historia.py foto)").add_argument("trabajo")
    p = sub.add_parser("variante", help="versión B del gancho (el segundo lugar): solo la voz de la escena 1")
    p.add_argument("trabajo")
    p.add_argument("--cerrar", action="store_true", help="copia variante_b/salida/video.mp4 → salida/video_b.mp4")
    p.add_argument("--plano", action="store_true", help="mesa de archivo: el plano de la B (el del video A con la mesa del gancho rehecha), tras tiempos")
    p = sub.add_parser("voz", help="JSON con la voz y el prompt de cada nodo TTS")
    p.add_argument("trabajo")
    p.add_argument("--pendientes", action="store_true", help="solo las escenas sin audio o cuya voz cambió desde la última descarga (retomas)")
    p.add_argument("--sueltas", action="store_true", help="con voz de corrido: las escenas pendientes como nodos propios (sin regrabar la secuencia)")
    p.add_argument("--solo", help="escenas, p. ej. 2,5")
    p.add_argument("--plan", action="store_true", help="m595: en vez del JSON, las llamadas al MCP lote por lote, con cada lote descargado antes del siguiente")
    p = sub.add_parser("voz-falsa", help="voz de prueba (0 créditos); nunca pisa una voz real ya pagada")
    p.add_argument("trabajo")
    g = p.add_mutually_exclusive_group()
    g.add_argument("--previa", action="store_true", help="m595: aparta la voz real en audio.real/ y graba la falsa, para ver el video mientras vuelve el MCP de voz")
    g.add_argument("--restaurar", action="store_true", help="m595: deja la voz falsa en audio.falsa/ y devuelve la real a audio/")
    sub.add_parser("tiempos").add_argument("trabajo")
    p = sub.add_parser("partir", help="corta la voz de una secuencia (audio/voz_sec_K.mp3 + Scribe) en sus escenas")
    p.add_argument("trabajo")
    p.add_argument("--secuencia", type=int, help="solo esa (por defecto todas)")
    p = sub.add_parser("revisar")
    p.add_argument("trabajo")
    p.add_argument("--formato", choices=("9:16", "4:5"), default="9:16")
    p.add_argument("--estricto", action="store_true", help="un tramo quieto (V12) es fallo, no aviso")
    p = sub.add_parser("escuchar", help="V11: whisper.cpp transcribe la voz sin el guion y coteja las cifras")
    p.add_argument("trabajo")
    p.add_argument("--solo", help="escenas, p. ej. 2,5")
    p.add_argument("--modelo", help="modelo ggml (por defecto el de make whisper o HILOS_WHISPER)")
    p.add_argument("--de-nuevo", dest="de_nuevo", action="store_true", help="vuelve a escuchar también las escenas que no cambiaron (por defecto se reusa audio/escucha.json por huella)")
    p.add_argument("--oido", help="escenas que alguien oyó a mano y están bien, p. ej. 3,10 (m426): sus faltas de V11 pasan a "
                   "aviso mientras su voz no cambie (queda en audio/escucha.json como a_mano = huella del audio)")
    sub.add_parser("whisper", help="baja el modelo ggml-small de whisper.cpp una sola vez")
    p = sub.add_parser("montar")
    p.add_argument("trabajo")
    p.add_argument("--sin-bucle", action="store_true", help="sin el primer cuadro del gancho al final")
    p.add_argument("--formato", choices=("9:16", "4:5"), default="9:16", help="4:5 = 1080×1350 para el feed (clips_4x5/ → salida/video_4x5.mp4)")
    p = sub.add_parser("descargar")
    p.add_argument("trabajo")
    x = p.add_mutually_exclusive_group(required=True)
    x.add_argument("--estado", nargs="+", help="estado de creative_get_flow_run_status (uno o varios archivos, una carpeta con "
                   "ellos —m441—, o «-» = stdin): JSON tal cual o el texto pegado con lo que traiga alrededor")
    x.add_argument("--nodos", help='JSON {"s1": {"voz": url, "palabras": url|lista, "creditos": n}, "7": {…}}: la URL del audio de cada nodo de `voz` '
                   "(`palabras` es opcional: sin ella se ponen por los silencios del audio; el resto sale de locucion.json)")
    x.add_argument("--urls", nargs="+", metavar="URL", help="el estado llegó en el chat: SOLO la URL de cada audio, en cualquier orden. El script los "
                   "escucha con whisper para saber de qué nodo es cada uno y pone los tiempos por palabra por los silencios del audio (± 0.1 s)")
    x.add_argument("--voz")
    x.add_argument("--palabras")
    p = sub.add_parser("plano", help="la mesa de archivo: gates MV del plano, hoja de golpes o digesto para escribirlo (scripts/video_hf.py)")
    p.add_argument("trabajo")
    p.add_argument("--check", action="store_true")
    p.add_argument("--hoja", action="store_true")
    p.add_argument("--borrador", action="store_true", help="usa el borrador tal cual (maquetas)")
    p.add_argument("--digesto", action="store_true", help="lo que hace falta para escribir plano.json")
    p.add_argument("--mirar", action="store_true", help="las mesas en pantalla antes de grabar (≈ 30 s): arma el proyecto y deja revision/mesa_9x16_N.jpg, cada mesa con sus piezas")
    p = sub.add_parser("grabar")
    p.add_argument("trabajo")
    p.add_argument("--fps", type=int, default=30)
    p.add_argument("--solo")
    p.add_argument("--formato", choices=("9:16", "4:5"), default="9:16", help="4:5 = 1080×1350 para el feed (clips_4x5/)")
    p.add_argument("--paralelo", type=int, default=0, help="escenas a la vez (0 = automático: min(4, núcleos/4)); 1 = en serie")
    sub.add_parser("musica")
    p = sub.add_parser("entregar")
    p.add_argument("trabajo")
    p.add_argument("--salida")
    import reglas as RG   # la tabla de las reglas con código de la mesa (scripts/reglas/mesa.json): las guías no la repiten
    RG.argumentos(sub.add_parser("reglas", help="las reglas con código de la mesa de archivo (MV1–MV26): --para realizador, --gate, o sus ids"))
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    if a.cmd == "reglas":
        return RG.cmd("mesa", a)
    if a.cmd == "ganchos" and a.check:
        a.usar = None
    return {"preparar": cmd_preparar, "ganchos": cmd_ganchos, "elegir": cmd_elegir, "cierres": cmd_cierres, "probar": cmd_probar, "aplicar": cmd_aplicar, "guion": cmd_guion, "narracion": cmd_narracion, "oyente": cmd_oyente, "variante": cmd_variante, "fotos": cmd_fotos, "voz": cmd_voz, "descargar": cmd_descargar,
            "voz-falsa": cmd_voz_falsa, "partir": cmd_partir, "tiempos": cmd_tiempos, "grabar": cmd_grabar, "montar": cmd_montar,
            "revisar": cmd_revisar, "entregar": cmd_entregar, "musica": cmd_musica, "escuchar": cmd_escuchar,
            "whisper": cmd_whisper, "plano": cmd_plano}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
