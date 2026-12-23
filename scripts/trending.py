#!/usr/bin/env python3
"""/trending: qué está en tendencia hoy en Guatemala que valga un video, con una puntuación de viralidad. Solo stdlib.

Es el ÚNICO escritor de ideas/trending.json. La guía es referencias/flujo-trending.md.

Señales (lo que se lee, sin verificar nada todavía):
  · sin navegador (FEEDS): Google Trends de Guatemala, la búsqueda de Google Noticias de las últimas 24 h, la portada de
    la edición GT y los feeds de los medios. Un feed caído es un aviso, no una falla.
  · con Claude in Chrome (solo lectura; fragmentos en la guía): captura_x.json, captura_tiktok.json y
    captura_seguidores.json en la carpeta de la corrida.
Los titulares que cuentan el mismo hecho se agrupan (claves de agenda.py) y se cuenta en cuántos grupos de medios
distintos salió cada uno (fuentes_web.clasificar: Prensa Libre y Guatevisión son un solo grupo). Un hecho cuyo primer
titular tiene ≤ ULTIMA_HORA_H horas es «última hora».

Candidato (lo escribe cada explorador en <dir>/tendencias_<frente>.json como {"frente", "tendencias": [...]}):
  {id, titulo, frente, que_pasa, cuando (AAAA-MM-DD[THH:MM]), de_guatemala: true | angulo_gt {texto, url},
   senales [ids de senales.json], fuentes [{medio, url, fecha, cita}], angulo (la pregunta que contesta el video),
   formato {flujo, tema, razon, idea_visual, criterio (lugar|mecanismo), protagonista, foto_url, tipo}, gancho,
   vida_h (horas que seguirá hablándose, contadas desde la corrida), pico (opcional, AAAA-MM-DDTHH:MM: el momento de más
   atención si se conoce: el partido, la votación, el plazo), sensible, nota, puntaje {compartible, sujeto, encaje}
   (1–5), razones {compartible, sujeto, encaje}}

Puntuación de viralidad (0–100): cada parte va de 1 a 5 y aporta (valor − 1) / 4 × peso (PESOS).
  tendencia 25    el código: Google Trends GT (+2), X «Tendencia en Guatemala» (+2; otra categoría +1), cobertura en
                  48 h (≥ 3 grupos de medios +2; 2 grupos o ≥ 4 dominios +1), TikTok ≤ 48 h con ≥ TIKTOK_LIKES (+1)
  compartible 20  el explorador: toca donde vive la gente o un riesgo que le puede pasar
  sujeto 15       el explorador: la escala `sujeto` de referencias/roles/explorador.md (R14)
  encaje 15       el explorador: se entiende viéndolo moverse (3D) o tiene protagonista con foto y arco (historia)
  verificable 15  el código: 1 fuente oficial o 2 grupos de medios = 5; 1 grupo y otro dominio = 3; 1 grupo = 2; ninguno = 1
  ventana 10      el código: vida_h frente al RELOJ del formato (relojes(): la mediana de `minutos_pieza` de
                  memoria/costos.json, lo que de verdad pasa hasta la entrega; sin 3 medidas, el estimado de agenda.py)
Resta PENA_SATURADO si el tema lleva ≥ SATURADO_N piezas en SATURADO_DIAS días. Es una estimación para ordenar
opciones, no una predicción: `calibrar` la compara con las vistas por día de lo que sí se produjo.

Señal más fiel (v2, ola 4):
  · la cobertura de un candidato se cuenta sobre los TITULARES CRUDOS (cobertura(): dos nombres propios en común, o uno y
    tres fichas, o cinco fichas), no sobre los «hechos»: cada medio titula distinto y casi nunca se agrupan;
  · cada término de X o de Google trae su `contexto`: las claves de lo que la prensa dice hoy con esa palabra (una
    búsqueda en Google Noticias por término de X, las notas de Google Trends y los titulares de los feeds que lo traen).
    Un término de UNA palabra («Antigua») solo suma si su contexto toca al candidato; sin contexto suma la mitad;
  · las citas de las opciones que quedan arriba se buscan en la página (comprobar_fuentes): una cita que no está no
    cuenta para `verificable`; una página que no abre queda «sin comprobar» y sí cuenta;
  · «ya lo tienes» sale también de las señales: una pieza del canal (todo el inventario) de la que hoy hablan ≥ 2 grupos
    de medios o una tendencia de dos palabras o más.

Lo que viene (v2, ola 5): el frente `viene` son hechos con fecha en los próximos VIENE_DIAS días (un partido, una
votación, un plazo, un fenómeno del cielo). Llevan `pico` obligatorio y futuro; su límite es el pico y su «mejor antes de»,
un día antes; no pueden ser express (el express es del día del hecho). Van en su propia sección del reporte, fuera de las
N opciones de hoy, y siguen saliendo («sigue · día N») hasta que pasa el pico.

Arrastre: los exploradores no vuelven a proponer lo que ya está propuesto (excluir.txt), así que una corrida completa
ARRASTRA las propuestas de los últimos DIAS_SIGUE días que no han vencido y nadie volvió a proponer (arrastrar()): su
tendencia se vuelve a medir con las señales de ahora (los términos de Google y de X que casan y traen contexto, la
cobertura por titulares, TikTok) y su ventana con la vida que queda. Así lo que nació en un pulso o en la mañana sigue
en la lista mientras siga vivo, con la puntuación al día.

Noticia no es tendencia (usuario, 2026-12-14: «una última noticia no quiere decir que esté trending»). Última hora es
OFERTA: algo acaba de pasar y un medio lo publicó. Tendencia es DEMANDA: la gente lo busca o lo habla (Google Trends, X,
TikTok). La cobertura (cuántos medios) queda en medio: dice que la prensa lo cree importante, no que a la gente le
interese. Cada opción lleva su `clase` (clase_de()):
  tendencia   tiene al menos una señal de demanda que contó (un término de Google o de X que casa, un TikTok con «me gusta»)
  noticia     sin demanda, pero es un hecho de las últimas NOTICIA_H horas o lo publican ≥ 2 grupos de medios: todavía no
              se sabe si es tendencia (en el pulso, que no lee X ni TikTok, es lo normal)
  propio      sin ninguna señal hoy: vale por el tema, no por el momento, y no depende del reloj
La clase no cambia la puntuación (con pocos videos no se sabe cuál rinde más): `calibrar` las compara con las vistas.

Verificación real (v3, ola 1). El 2026-12-14, 11 de 14 opciones salían «por confirmar» aunque la prensa las cubría de
sobra (el estado de sitio: 6 grupos de medios y verificable 2): solo contaba la nota que abrió el explorador.
  · agrupar() une los titulares por NOMBRES PROPIOS (dos en común), no por claves sueltas: el digesto enseña cada hecho
    entero, con enlaces directos de grupos distintos, y el explorador puede citar el segundo medio sin buscarlo;
  · respaldos_de(): los titulares de otros medios que hablan de lo mismo (dos nombres en común, o uno y cuatro fichas).
    Si con ellos hay ≥ 2 grupos de medios o uno oficial, `verificable` = RESPALDO (4) y el aviso ya no dice «por
    confirmar» sino «respaldo en titulares de N grupos (sin abrir)». El 5 sigue siendo solo de las fuentes citadas con
    su cita comprobada. Es respaldo del TEMA, no prueba del hecho. Viajan en el expediente como pistas.

Señales sin opción y fuerza de la demanda (v3, ola 2). El 2026-12-14 «Cristian Álvarez renuncia a CREO» estaba en X
Guatemala y en 5 grupos de medios y nadie la propuso, y el reporte no decía qué señales habían quedado fuera.
  · senales_sin_opcion(): las señales FUERTES que ninguna opción cubre (una tendencia de X «en Guatemala» con contexto en
    la prensa, un término de Google con ≥ GOOGLE_FUERTE búsquedas, un hecho con ≥ 3 grupos de medios), juntas por
    historia, con el motivo si un explorador lo dio (`descartes` [{senal, motivo}] en su archivo) → «Tendencias que
    nadie cubrió». Las que no tienen motivo piden REPESCA: un explorador más (`frente: repesca`), una sola vez;
  · un término largo (≥ 3 claves) casa con ≥ 2 claves si además su contexto toca al candidato;
  · `fuerza` (0–100): qué tan fuerte es la demanda (posición en X, tráfico de Google). SOLO DESEMPATA y se muestra: no
    entra en los 100 puntos (decisión del usuario, 2026-12-14: con dos videos producidos no hay datos para eso).

Lista y pregunta limpias (v3, ola 3). Lo que ya se produjo o está en producción no ocupa lugar entre las opciones: va en
dos renglones propios. Dos opciones que comparten dos nombres propios se dicen «mismo tema» (el express de hoy y la previa
del voto). `pregunta` arma la parada «¿Cuál produzco ahora?» lista para AskUserQuestion, con qué skill y qué args arrancar.

Medir de verdad (v3, ola 4).
  · TikTok por tema: `consultas --dir` da las búsquedas de TikTok de las tendencias de X más fuertes (además de las dos
    genéricas); cada opción guarda `tiktok` {n, likes_max, horas_min, buscado}: si ya hay videos de ≤ TIKTOK_MAX_H horas
    sobre eso, o si se buscó y nadie lo ha hecho. Se muestra; no suma más que el +1 de siempre.
  · «A tiempo» usa la PUBLICACIÓN real cuando memoria/metricas.json la trae con hora (primera_publicacion()); si no, la
    entrega, y lo dice.
  · Vida observada: trayectoria() recorre las corridas y pulsos donde salió una tendencia; `calibrar` compara la vida que
    estimó el explorador (`vida_h`) con las horas que de verdad tuvo señal de demanda (con n < 3, hipótesis).

Gates de `importar`:
  TR1 esquema del candidato (y del registro, con --check)
  TR2 el hecho tiene ≤ HECHO_MAX_DIAS días o casa con una señal viva; si no, no es tendencia
  TR3 sin 1 fuente oficial o 2 grupos de medios SOBRE EL HECHO (fechadas en los últimos FUENTE_MAX_DIAS días; una nota
      más vieja es un antecedente): verificable ≤ 3 y el aviso «por confirmar»
  TR4 lo de fuera de Guatemala sin angulo_gt con su fuente se descarta
  TR5 repite algo producido en DIAS_PRODUCIDO días (sale en «ya lo tienes»; un express de ≤ 48 h se queda, con el
      aviso) o algo descartado en DIAS_DESCARTADO días;
      lo propuesto en los últimos DIAS_SIGUE días que sigue vivo sale como «sigue · día N»
  TR6 el formato cumple lo suyo: historia con protagonista y foto_url; video3d con idea_visual y criterio; relieve con
      idea_visual; express con plantilla admitida de su tipo en design/sets3d/express/ o, sin ella, A MEDIDA (usuario,
      2026-12-14: se construye en la corrida; pide idea_visual y lleva su propio reloj; sin idea_visual pasa a
      express_historia); express* solo con el hecho de ≤ EXPRESS_MAX_H horas
  TR7 sin deporte (usuario, 2026-12-20): lo de deporte se descarta salvo que el video sea por corrupción o política (su
      ángulo lo dice y trae `angulo_poder` {texto, url}); el deporte sin ese ángulo tampoco entra en el arrastre, el
      pulso, las búsquedas de TikTok, «nadie cubrió» ni «ya lo tienes», y en el digesto sale marcado

El reloj de cada opción (decisión del usuario, 2026-12-14: «menciona en cuánto tiempo debería estar listo para que sí
funcione»; el formato no se cambia por la prisa): «límite» = corrida + vida_h (o el pico si cae después) y «mejor antes
de» = el primer tercio de esa vida (o el pico si es futuro y cae antes), los dos redondeados a 30 min hacia abajo. Es una
regla, no una medida: `calibrar` la contrasta. La línea `reloj:` del reporte se calcula contra la hora en que se imprime.

Subcomandos:
  senales --dir DIR [--fundir] [--refrescar] [--feeds-dir D]   baja los feeds (o los lee de D), funde las capturas de
                                  Chrome que haya en DIR y escribe DIR/senales.json y DIR/senales.txt (el digesto que
                                  leen los exploradores); --fundir no vuelve a bajar
  excluir [--dir DIR]             lo producido, lo descartado, lo ya propuesto y lo saturado: JSON, o DIR/excluir.txt (el
                                  archivo que leen los exploradores)
  importar DIR [--top N] [--pulso] [--sin-comprobar] [--paginas D]
                                  valida, puntúa, deduplica, ordena, escribe el registro e imprime el reporte; con
                                  --pulso la corrida es `tipo: pulso`: lo nuevo (tendencias_pulso.json, si lo hay) junto a
                                  las opciones de la corrida base que siguen vivas, vueltas a puntuar (pulso.json)
  pulso --dir DIR | --bajar [--base DIR]
                                  el pulso (usuario, 2026-12-14: sin Chrome, pero lee la web y da puntuación): compara
                                  DIR/senales.json (recién bajado con `senales`) con la última corrida completa del día:
                                  lo NUEVO y lo que SUBIÓ en la prensa, con su señal (lo que pone el código, sobre
                                  SENAL_MAX), y las opciones de esa corrida vueltas a puntuar: la ventana con la vida que
                                  queda y +1 de tendencia si ganó cobertura (sigue viva · sube · sin titulares nuevos ·
                                  venció). Escribe DIR/pulso.json y DIR/pulso.txt. Sin agentes. Con --bajar crea
                                  sesiones/_trending/<fecha-hora> y baja ahí los feeds antes (make trending-pulso).
  top [--fecha F] [--n N]         vuelve a imprimir la última corrida (o la última de esa fecha)
  marcar ID --estado producida|descartada [--pieza RUTA] [--nota "…"]
  expediente ID [--trabajo DIR]   lo que /trending ya sabe de una tendencia (qué pasa, fuentes con su cita, ángulo, reloj)
                                  para el flujo que la produce; con --trabajo deja tendencia.json y tendencia.md en la
                                  sesión del video (los digestos del investigador los leen: lineas_expediente) y anota
                                  `en_produccion`. Las fuentes son PISTAS: el flujo las abre y las verifica igual.
  consultas --dir DIR             las búsquedas de TikTok de esta corrida: las dos genéricas y una por cada una de las
                                  CONSULTAS_TEMA tendencias de X «en Guatemala» más fuertes con contexto en la prensa
                                  (corre tras `senales --fundir` con la captura de X); imprime las URL
  pregunta [--n 3] [--fecha F]    la parada final lista para AskUserQuestion (JSON): las N de mayor puntuación que
                                  siguen libres y no han vencido, la recomendada primero (la mejor que llega a tiempo),
                                  «Ninguna por ahora», las demás en el texto de la pregunta, y `arranque`: por cada
                                  etiqueta, {id, skill, args} para lanzar su flujo con tendencia:<id>
  calibrar                        puntuación frente a vistas por día de lo producido desde una tendencia
  tiempos                         el reloj hasta la entrega por formato (mediana, 1 de cada 4, si va bajando) y en qué se
                                  fue el de cada video salido de una tendencia (solo lectura)
  --check                         TR1 sobre ideas/trending.json

Marcar sola: scripts/memoria.py llama a ligar_pieza() al registrar una entrega (junto a la agenda): la tendencia cuyo
`en_produccion` es esa sesión, o la propuesta de ≤ DIAS_LIGAR días que casa por tema, queda `producida` con su pieza y su
hora de entrega; si casan varias no marca ninguna.

Opciones: --registro, --memoria (rutas, para pruebas) · --ahora AAAA-MM-DDTHH:MM · --dry-run.
Salida: 0 ok · 1 fallo · 2 uso incorrecto
"""
import argparse
import collections
import concurrent.futures
import datetime
import email.utils
import glob
import hashlib
import html
import json
import math
import os
import re
import shutil
import sys
import urllib.parse
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import agenda as AG  # noqa: E402  (claves, parecido, UMBRAL_TEMA, inventario, medidas)
import fuentes_web as FW  # noqa: E402  (clasificar, dominio, AGENTE)

REGISTRO = os.path.join(RAIZ, "ideas", "trending.json")
MEMORIA = os.path.join(RAIZ, "memoria")
PLANTILLAS_EXPRESS = os.path.join(RAIZ, "design", "sets3d", "express")
ZONA = datetime.timezone(datetime.timedelta(hours=-6))   # hora de Guatemala
# (id, clase, url). clase: trends = Google Trends · gnews = Google Noticias (el medio va en <source url>) · medio = feed propio
FEEDS = (
    ("google-trends", "trends", "https://trends.google.com/trending/rss?geo=GT"),
    ("google-noticias", "gnews", "https://news.google.com/rss/search?q=guatemala+when:1d&hl=es-419&gl=GT&ceid=GT:es-419"),
    ("google-portada", "gnews", "https://news.google.com/rss?hl=es-419&gl=GT&ceid=GT:es-419"),
    ("prensalibre", "medio", "https://www.prensalibre.com/feed/"),
    ("publinews", "medio", "https://www.publinews.gt/arc/outboundfeeds/rss/?outputType=xml"),
    ("emisorasunidas", "medio", "https://emisorasunidas.com/feed/"),
    ("lahora", "medio", "https://lahora.gt/feed/"),
    ("prensacomunitaria", "medio", "https://prensacomunitaria.org/feed/"),
    ("conred", "medio", "https://conred.gob.gt/feed/"),
)
# Sin feed útil el 2026-12-14: Guatevisión (solo trae plantillas de junio), AGN, República y Plaza Pública (404), CRN (403),
# Soy502 (sin ítems). Sus notas entran por la búsqueda de Google Noticias.
# titulares que no son un hecho (horóscopo, opinión, publirreportaje): no entran a las señales
RUIDO = re.compile(r"hor[oó]scopo|/opinion/|/columnas?/|/vida/|/estilo-de-vida/|/brandcontent|publirreportaje|/tendencias/.*(vidente|signo)| Archives$|/category/", re.I)
# medios de Guatemala cuyo dominio no termina en .gt (lo demás se reconoce por el .gt)
MEDIOS_GT = {"prensalibre.com", "guatevision.com", "soy502.com", "emisorasunidas.com", "prensacomunitaria.org", "chapintv.com",
             "canalantigua.tv", "ojoconmipisto.com", "agenciaocote.com", "epinvestiga.com", "tn23.tv"}
FRENTES = ("poder", "calle", "territorio", "enfoque", "pulso", "viene", "repesca")
# flujo → (comando, formato de agenda.py cuyo estimado se usa sin medidas; None = EXPRESS_MIN)
FLUJOS = {"video3d": ("/video-3d", "video3d"), "relieve": ("/relieve", "video3d"), "historia": ("/historia", "historia"),
          "explica": ("/explica", "explica"), "express": ("/noticia-express", None), "express_historia": ("/noticia-express-historia", None)}
# flujo → la clave de su reloj en memoria/costos.json: el `flujo` del costo y, en video3d, «video3d:<modo>» (el modo de la
# pieza en memoria/videos3d.json; «video3d» a secas = sin modo)
RELOJ_DE = {"video3d": "video3d", "relieve": "video3d:relieve", "historia": "historia", "explica": "explica", "express": "video3d:express",
            "express_historia": "express_historia"}
# /noticia-express A MEDIDA (sin plantilla del tipo; usuario, 2026-12-14): no es otro flujo (el comando es el mismo), pero
# su reloj sí es otro: se diseña y se construye en la corrida. Sale de los express a medida ya medidos; mientras no haya
# RELOJ_MIN_N, de los videos 3D de ≤ EXPRESS_MEDIDA_S segundos que también se construyeron; y si tampoco, del estimado
RELOJ_MEDIDA = "express_medida"
EXPRESS_MEDIDA_MIN = 90
EXPRESS_MEDIDA_S = 60
RELOJ_MIN_N = 3         # piezas medidas para creerle a la mediana del reloj; con menos, el estimado
RELOJ_ULTIMAS = 10      # «te toma hoy» sale de las últimas N piezas medidas (el tiempo de producción va cambiando)
EXPRESS_MIN = 45        # minutos de un express (estimado fijo: agenda.py no los mide)
MEJOR_ENTRE = 3         # «mejor antes de» = el primer tercio de la vida de la tendencia
REDONDEO_MIN = 30       # las marcas del reloj se redondean hacia abajo a estos minutos
PESOS = {"tendencia": 25, "compartible": 20, "sujeto": 15, "encaje": 15, "verificable": 15, "ventana": 10}
DEL_EXPLORADOR = ("compartible", "sujeto", "encaje")
ESTADOS = ("propuesta", "producida", "descartada")
ULTIMA_HORA_H = 6       # un hecho cuyo primer titular tiene estas horas o menos
TITULAR_MAX_H = 48      # titulares más viejos no entran a las señales
HECHO_MAX_DIAS = 7      # TR2
EXPRESS_MAX_H = 48      # TR6
FUENTE_MAX_DIAS = 7     # una fuente más vieja (o sin fecha) es un antecedente: no confirma el hecho ni cuenta como cobertura
DIAS_PRODUCIDO, DIAS_DESCARTADO, DIAS_SIGUE = 60, 14, 3   # TR5
DIAS_LIGAR = 10         # ligar_pieza: una entrega marca sola la tendencia propuesta en estos días que casa por tema
FLUJOS_QUE_LIGAN = ("video3d", "historia", "explica", "express_historia")   # los registros de memoria.py que salen de una tendencia
SATURADO_N, SATURADO_DIAS, PENA_SATURADO = 3, 7, 10
TIKTOK_LIKES, TIKTOK_PUNTUA_H, TIKTOK_MAX_H = 5000, 48, 72
VENTANA = ((24, 5), (12, 4), (6, 3), (3, 2))   # vida ÷ producción ≥ N → puntos; menos de 3 veces = 1
GUARDADAS = 10          # tendencias por corrida que quedan en el registro
VIENE_DIAS = 7          # lo que viene: el pico cae en estos días
VIENE_GUARDADAS, VIENE_TOP = 5, 3   # cuántas de «lo que viene» se guardan y cuántas se imprimen
NOTICIA_H = 48          # un hecho de estas horas es «noticia» aunque nadie lo busque todavía
CLASES = {"tendencia": "EN TENDENCIA", "noticia": "NOTICIA, AÚN NO TENDENCIA", "propio": "TEMA PROPIO"}
ENFRIA_H = 12           # pulso: una opción sin titular en estas horas sale «sin titulares nuevos» (no resta: el pulso no ve X)
PULSO_NUEVOS = 12       # pulso: hechos nuevos que se listan
ALERTAS = {"conred.gob.gt", "insivumeh.gob.gt"}   # pulso: de estas, un boletín suelto sí es noticia; de otra oficina, no
SENAL_MAX = PESOS["tendencia"] + PESOS["verificable"]   # la señal de un hecho sin candidato: solo lo que pone el código
# palabras corrientes que no dicen de qué trata una pieza: no cuentan para «tema saturado» (ya truncadas como las claves)
COMUNES = {w[:6] for w in ("hasta desde entre sobre donde cuando porque tiene tienen hacia todos todas cada este esta estos estas pero para "
                           "años parte partes primera segunda tercera nuevo nueva nuevos mismo misma menos mucho muchos otro otra otros "
                           "tras ante bajo dentro fuera antes despues ahora aqui hace hacen puede pueden video dato caso serie quien cual "
                           "cuanto cuantos mayor menor grande mejor peor hoy ayer dias semana mes").split()}
# palabras que van con mayúscula sin nombrar a nadie en particular: no cuentan como «nombre propio» al casar titulares
GENERICAS = {w[:6] for w in ("nacional cultura gobierno congreso ministerio ministro estado partido presidente presidencia presidencial policia tribunal corte "
                             "republica pais centro ciudad departamento banco liga torneo ejecutivo organismo comision consejo secretaria direccion instituto "
                             "universidad hospital iglesia mercado parque estadio aeropuerto carretera ruta calle avenida norte oriente occidente guatemalteco "
                             "guatemalteca lunes martes miercoles jueves viernes sabado domingo enero febrero marzo abril mayo junio julio agosto septiembre "
                             "octubre noviembre diciembre video fotos vivo navidad").split()}
RE_COMPUESTO = re.compile(r"\b(km|kil[oó]metro|zona|ca|rn)[\s.\-]*(\d{1,3})\b", re.I)   # «km 18», «zona 18», «CA-9»: el número solo no dice nada
RE_SIGLA = re.compile(r"\b[A-ZÁÉÍÓÚÑ]{3,6}\b")
RE_PALABRA = re.compile(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+")
INICIO_DE_FRASE = ".:;¿¡?!«»\"“”(|—–-·"
CONTEXTO_PARTE = 0.3    # una clave es «de lo que habla» un término si sale en esta parte de sus titulares (y en ≥ 2)
CONTEXTO_MAX = 20       # términos de X «en Guatemala» a los que se les busca contexto en Google Noticias
FUENTES_COMPROBADAS = 3  # fuentes por candidato cuya cita se busca en la página
GOOGLE_FUERTE = 1000    # búsquedas desde las que un término de Google Trends es una señal fuerte
HECHO_FUERTE = 3        # grupos de medios desde los que un hecho de la prensa es una señal fuerte
SIN_OPCION_MAX = 8      # señales sin opción que se guardan y se imprimen
REPESCA_MAX = 3         # señales que se le pasan al explorador de repesca
RESPALDO = 4            # `verificable` cuando lo citado no alcanza pero los titulares de otros grupos sí
RESPALDOS_MAX = 4       # titulares de respaldo que se guardan por opción
TITLE_CASE = 0.6        # un titular con más de esta parte de palabras en mayúscula no dice cuáles son nombres
CONSULTAS_GENERICAS = ("guatemala hoy", "guatemala noticias")   # las búsquedas de TikTok de siempre
CONSULTAS_TEMA = 2      # tendencias de X a las que además se les busca su tema en TikTok
YA_MAX = 5              # piezas del canal que salen en «ya lo tienes» desde las señales
YA_MIN_DIAS = 3         # una pieza de menos días no es «volver a subir»: es lo que se acaba de producir
SIN_RED = bool(os.environ.get("TRENDING_SIN_RED"))   # pruebas: nada baja de la web (ni contexto ni páginas)
# TR7 (usuario, 2026-12-20): «que se omita todo lo de deporte a menos que sea por algo de corrupción o político». Se busca
# sobre el texto sin tildes: palabras enteras, prefijos de palabra y frases; las raíces de 6 letras son las claves cortas
# del `contexto` de una tendencia. Nada que choque con otra cosa: ni «deport» (deportados), ni «estadi» (estadística), ni
# «contra», «entren» ni «jugado» (palabras de cualquier nota),
# ni «Municipal» (la municipalidad), ni «Comunicaciones» (el ministerio), ni «tenis» (los zapatos)
DEPORTE_PALABRAS = {"gol", "goles", "nba", "nfl", "mlb", "cremas", "superchivos", "mundialista"}
DEPORTE_PREFIJOS = ("futbol", "golead", "torneo", "campeon", "subcampeon", "concacaf", "fifa", "estadio", "deporte", "deportiv", "deportista",
                    "jugador", "entrenador", "delantero", "portero", "mediocampista", "arbitro", "xelaju", "boxeo", "boxeador", "beisbol", "basquet",
                    "baloncesto", "tenista", "ciclismo", "ciclista", "maraton", "atletismo", "atleta", "olimpic", "laliga", "champions", "penalti")
DEPORTE_FRASES = ("liga nacional", "liga de naciones", "seleccion nacional", "seleccion de guatemala", "copa del mundo", "mundial de futbol", "torneo apertura",
                  "torneo clausura", "real madrid", "manchester", "antigua gfc", "coban imperial", "gol del ano")
DEPORTE_RAICES6 = {"futbol", "golead", "torneo", "campeo", "concac", "xelaju", "superc", "olimpi", "beisbo", "basque", "balonc", "ciclis", "atleti"}
PODER_PALABRAS = {"ley", "leyes", "tse", "mp", "feci", "cicig", "cdag", "cog", "arevalo", "juez"}
PODER_PREFIJOS = ("corrup", "soborn", "lavado", "fraud", "malvers", "peculad", "desvi", "anomal", "amano", "amanad", "contralor", "fiscal", "jueza", "juec",
                  "juzgad", "tribunal", "captur", "allana", "congres", "diputad", "gobierno", "ministr", "viceministr", "ejecutivo", "alcald", "eleccion",
                  "electoral", "decreto", "presupuest", "politic", "impugn", "intervenc", "investigad", "acusad", "procesad", "imputad", "extradi")
PODER_FRASES = ("fondos publicos", "plazas fantasma", "comite olimpico", "presidente de la republica", "ministerio publico", "dinero publico")
PODER_RAICES6 = {"corrup", "soborn", "lavado", "fraude", "malver", "pecula", "fiscal", "congre", "diputa", "gobier", "minist", "ejecut", "alcald",
                 "elecci", "electo", "decret", "presup", "politi", "captur", "allana", "tribun", "juzgad", "acusad", "extrad", "areval"}
RE_ID = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
RE_FECHA = re.compile(r"^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$")
VACIO = {"version": 1, "_comentario": "Tendencias propuestas por /trending. Lo escribe solo scripts/trending.py.", "corridas": []}


# ---------- utilidades ----------
def leer(p, defecto=None):
    if not os.path.exists(p):
        return defecto
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def escribir(p, obj):
    os.makedirs(os.path.dirname(p) or ".", exist_ok=True)
    with open(p, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, indent=1)
        fh.write("\n")


def ahora_de(a):
    if getattr(a, "ahora", None):
        return datetime.datetime.fromisoformat(a.ahora).replace(tzinfo=ZONA)
    return datetime.datetime.now(ZONA).replace(second=0, microsecond=0)


def momento(t):
    """AAAA-MM-DD[THH:MM] → datetime con la zona de Guatemala (una fecha sola es el mediodía de ese día)."""
    t = str(t or "")
    if not RE_FECHA.match(t[:16]):
        return None
    try:
        d = datetime.datetime.fromisoformat(t[:16] if "T" in t else t[:10] + "T12:00")
    except ValueError:
        return None
    return d.replace(tzinfo=ZONA)


def horas_entre(a, b):
    return (b - a).total_seconds() / 3600.0


def numero(t):
    """«259K publicaciones» → 259000 · «4.348» → 4348 · «1,2 M» → 1200000 · «6708» → 6708; None si no hay número."""
    m = re.search(r"(\d[\d.,]*)\s*(mil\b|[KkMm]\b)?", str(t or ""))
    if not m:
        return None
    n, suf = m.group(1), (m.group(2) or "").lower()
    if suf:
        return int(round(float(n.replace(",", ".")) * {"k": 1e3, "mil": 1e3, "m": 1e6}[suf]))
    return int(re.sub(r"[.,]", "", n))


def horas_de(t, ahora):
    """La antigüedad que muestra TikTok («Hace 19 h», «Hace 2 día(s)», «11-20», «2025-11-20») en horas; None si no se lee."""
    t = str(t or "").strip().lower()
    m = re.search(r"(\d+)\s*(min|h|d[ií]a|sem)", t)
    if m:
        return int(m.group(1)) * {"min": 1 / 60.0, "h": 1, "dia": 24, "día": 24, "sem": 168}[m.group(2)]
    m = re.fullmatch(r"(?:(\d{4})-)?(\d{1,2})-(\d{1,2})", t)
    if m:
        try:
            d = datetime.datetime(int(m.group(1) or ahora.year), int(m.group(2)), int(m.group(3)), 12, tzinfo=ZONA)
        except ValueError:
            return None
        if d > ahora and not m.group(1):
            d = d.replace(year=d.year - 1)
        return max(0.0, horas_entre(d, ahora))
    return None


def es_de_guatemala(dominio):
    return dominio.endswith(".gt") or dominio in MEDIOS_GT


def _toca(textos, palabras_, prefijos, frases, raices6):
    t = " ".join(AG.plano(x) for x in textos if x)
    if any(f in t for f in frases):
        return True
    return any(w in palabras_ or w.startswith(prefijos) or (len(w) == 6 and w in raices6) for w in re.findall(r"[a-zñ0-9]+", t))


def es_deporte(*textos):
    """TR7: ¿el texto habla de deporte? (un titular, el título de un candidato, un término de X con su contexto)"""
    return _toca(textos, DEPORTE_PALABRAS, DEPORTE_PREFIJOS, DEPORTE_FRASES, DEPORTE_RAICES6)


def es_poder(*textos):
    """TR7: ¿el texto habla de corrupción o de política (un juez, el Congreso, el gobierno, fondos públicos)?"""
    return _toca(textos, PODER_PALABRAS, PODER_PREFIJOS, PODER_FRASES, PODER_RAICES6)


def deporte_fuera(*textos):
    """Una señal o una pieza de deporte que no es por corrupción ni política: TR7 la deja fuera."""
    return es_deporte(*textos) and not es_poder(*textos)


def tr7(c):
    """TR7 → el motivo del descarte (None si no es deporte, o si es deporte por corrupción o política con su fuente)."""
    texto = texto_opcion(c) + " " + str((c.get("formato") or {}).get("protagonista") or "")
    if not es_deporte(texto):
        return None
    ap = c.get("angulo_poder") if isinstance(c.get("angulo_poder"), dict) else {}
    ap_ok = len(str(ap.get("texto") or "").strip()) >= 20 and re.match(r"https?://", str(ap.get("url") or "")) and es_poder(ap.get("texto"))
    if ap_ok and es_poder(texto):
        return None
    falta = ("su ángulo no es de corrupción ni político" if not es_poder(texto) else "") + \
            (" y " if not es_poder(texto) and not ap_ok else "") + ("sin angulo_poder {texto, url} que lo respalde" if not ap_ok else "")
    return "TR7 deporte: solo entra por corrupción o política (usuario, 2026-12-20); %s" % falta


def casa_termino(termino, texto, contexto=None):
    """¿Un término de tendencia («Portillo», «coatepeque fútbol club», «CANG») habla de lo mismo que ese texto?"""
    if AG.plano(termino).strip() and re.search(r"\b%s\b" % re.escape(AG.plano(termino).strip()), AG.plano(texto)):
        return True
    # las claves con sus siglas y compuestos: «Antigua GFC» son dos («antigu», «gfc»), no una que case con cualquier Antigua
    mas = lambda t: AG.claves(t) | {AG.plano(m.group(0)) for m in RE_SIGLA.finditer(str(t or ""))} | compuestos(t)   # noqa: E731
    kt, kx = mas(termino), mas(texto)   # «Cruz Azul» no casa con «Partido Azul»: con 1 o 2 claves, todas; con más, todas menos una
    if bool(kt) and len(kt & kx) >= (len(kt) if len(kt) <= 2 else len(kt) - 1):
        return True
    # un término largo («club social y deportivo xelajú mario camposeco»): tres claves, o dos si además su contexto toca el texto
    comunes = len(kt & kx)
    return len(kt) >= 3 and (comunes >= 3 or (comunes >= 2 and bool(set(contexto or []) & (fichas(texto) - kt))))


def compuestos(texto):
    return {("km" if m.group(1).lower().startswith("k") else m.group(1).lower()) + m.group(2) for m in RE_COMPUESTO.finditer(str(texto or ""))}


def fichas(texto):
    """Las claves de un texto para casar titulares: las de agenda.py (palabras de ≥ 4 letras, a 6 caracteres) sin COMUNES,
    más las siglas (PMT, TSE, CANG) y los compuestos con número (km18, zona18, ca9)."""
    t = str(texto or "")
    return (AG.claves(t) - COMUNES) | {AG.plano(m.group(0)) for m in RE_SIGLA.finditer(t)} | compuestos(t)


def palabras(texto):
    """Las palabras enteras de un texto (sin tildes, ≥ 4 letras) más sus siglas y compuestos: contra ellas se buscan los
    nombres propios («Municipal» no es «Municipalidad», aunque su ficha de 6 letras sea la misma)."""
    t = str(texto or "")
    return {AG.plano(w) for w in RE_PALABRA.findall(t) if len(w) >= 4} | {AG.plano(m.group(0)) for m in RE_SIGLA.finditer(t)} | compuestos(t)


def entidades(*textos):
    """Los nombres propios de un texto, como PALABRAS ENTERAS: una palabra con mayúscula que no abre frase y no es genérica
    («Nacional», «Congreso»), una sigla o un compuesto con número. Se le pide a quien escribe en español corriente (un
    candidato, el tema de una pieza); un titular en «Title Case» las daría todas."""
    return set().union(*nombres(*textos)) if nombres(*textos) else set()


def nombres(*textos):
    """Los nombres propios como GRUPOS de palabras: las mayúsculas seguidas son un solo nombre («Anillo Periférico», «Nery
    Ramos»), y dos nombres en común son dos cosas distintas nombradas, no las dos palabras de una. → {frozenset(palabras)}"""
    N = set()
    for t in textos:
        t = str(t or "")
        N |= {frozenset([c]) for c in compuestos(t)}
        grupo, fin = set(), None
        for m in RE_PALABRA.finditer(t):
            w, antes = m.group(0), t[:m.start()].rstrip()
            sigla = bool(RE_SIGLA.fullmatch(w))   # una sigla es nombre donde esté, y pegada a otro es parte de él («Antigua GFC»)
            propia = sigla or (len(w) >= 4 and w[0].isupper() and bool(antes) and antes[-1] not in INICIO_DE_FRASE)
            if grupo and not (propia and fin is not None and not t[fin:m.start()].strip()):   # se cortó la racha de mayúsculas
                N.add(frozenset(grupo))
                grupo = set()
            if propia:
                k = AG.plano(w)[:6]
                if k not in GENERICAS and k not in COMUNES and AG.plano(w) not in AG.STOP:
                    grupo.add(AG.plano(w))
                fin = m.end()
        if grupo:
            N.add(frozenset(grupo))
    return N


def nombres_titular(titulo, conocidos=frozenset()):
    """Los nombres propios de un TITULAR (nombres()), con dos cuidados: un titular en «Title Case» no dice cuáles son
    (→ conjunto vacío), y su primera palabra cuenta como nombre si en otros titulares aparece con mayúscula a media
    frase (`conocidos`: «Xelajú elimina a…», «Portillo busca…»)."""
    t = str(titulo or "")
    w = RE_PALABRA.findall(t)
    if len(w) >= 4 and sum(1 for x in w if x[0].isupper()) / float(len(w)) > TITLE_CASE:
        return set()
    N = nombres(t)
    if w and len(w[0]) >= 4 and w[0][0].isupper() and AG.plano(w[0]) in conocidos and not any(AG.plano(w[0]) in n for n in N):
        N.add(frozenset([AG.plano(w[0])]))
    return N


def nombres_conocidos(titulos):
    """Las palabras que algún titular (no en Title Case) escribe con mayúscula a media frase: nombres propios seguros."""
    out = set()
    for t in titulos:
        w = RE_PALABRA.findall(str(t or ""))
        if not (len(w) >= 4 and sum(1 for x in w if x[0].isupper()) / float(len(w)) > TITLE_CASE):
            out |= set().union(*nombres(t)) if nombres(t) else set()
    return out


def nombres_en_comun(Na, pa, Nb, pb):
    """Cuántos nombres comparten dos titulares: un nombre de uno cuenta si alguna de sus palabras está en el otro titular
    y allá también es parte de un nombre."""
    de_a = sum(1 for n in Na if n & pb and any(n & m for m in Nb))
    de_b = sum(1 for m in Nb if m & pa and any(m & n for n in Na))
    return min(de_a, de_b)   # «Antigua GFC» es UN nombre aunque el otro titular lo traiga partido


def con_fichas(titulares):
    """[(titular, sus fichas, sus palabras enteras)] sin repetir url: lo que recorre cobertura()."""
    vistos, out = set(), []
    for t in titulares or []:
        k = (t.get("url") or "", t.get("titulo") or "")
        if k not in vistos:
            vistos.add(k)
            out.append((t, fichas(t.get("titulo")), palabras(t.get("titulo"))))
    return out


def casan_fichas(todas, N, kt, pt, estricto=False):
    """¿Un titular (sus fichas kt y sus palabras pt) habla de lo mismo que un texto con fichas `todas` y nombres propios
    `N` (nombres())? Dos nombres en común; o uno y tres fichas en común; o cinco fichas en común aunque ninguna sea un
    nombre. `estricto` (el tema largo de una pieza ya producida, lleno de palabras corrientes): solo los dos nombres."""
    com, e = kt & todas, sum(1 for n in N if n & pt)
    return e >= 2 or (not estricto and ((e >= 1 and len(com) >= 3) or len(com) >= 5))


def cobertura(x, TF):
    """Los titulares CRUDOS (no los «hechos»: cada medio titula distinto y no se agrupan) que hablan de un candidato o de
    una tendencia del registro → {"n", "grupos", "dominios", "ultima"}. TF = con_fichas(titulares)."""
    f = x.get("formato") or {}
    textos = (x.get("titulo"), f.get("tema"), x.get("que_pasa"))
    todas = set().union(*(fichas(t) for t in textos)) | fichas(str(x.get("id") or "").replace("-", " "))
    N = nombres(*textos)
    hits = [t for t, kt, pt in TF if casan_fichas(todas, N, kt, pt)]
    return {"n": len(hits), "grupos": sorted({t["grupo"] for t in hits if t.get("clase")}), "dominios": sorted({t["dominio"] for t in hits}),
            "ultima": max([t["fecha"] for t in hits] or [None], key=lambda v: v or "")}


def respaldos_de(x, TF, ahora):
    """Los titulares de ≤ FUENTE_MAX_DIAS días que hablan de lo mismo que un candidato (o una tendencia del registro), uno
    por grupo de medios: dos nombres propios en común, o uno y cuatro fichas. Más estricto que cobertura(): de aquí sale
    si algo deja de estar «por confirmar». → [{medio, grupo, clase, url, fecha, titular}], oficiales y directos primero."""
    f = x.get("formato") or {}
    textos = (x.get("titulo"), f.get("tema"), x.get("que_pasa"))
    todas = set().union(*(fichas(t) for t in textos)) | fichas(str(x.get("id") or "").replace("-", " "))
    N = nombres(*textos)
    hits = []
    for t, kt, pt in TF:
        e, d = sum(1 for n in N if n & pt), momento(t.get("fecha"))
        if t.get("clase") and (e >= 2 or (e >= 1 and len(kt & todas) >= 4)) and d and horas_entre(d, ahora) <= FUENTE_MAX_DIAS * 24:
            hits.append(t)
    out, vistos = [], set()
    for t in sorted(hits, key=lambda t: (t["clase"] != "oficial", "news.google.com" in t["url"], t["fecha"])):
        if t["grupo"] not in vistos:
            vistos.add(t["grupo"])
            out.append({"medio": t["medio"], "grupo": t["grupo"], "clase": t["clase"], "url": t["url"], "fecha": t["fecha"], "titular": t["titulo"]})
    return out[:RESPALDOS_MAX]


def verificable_con_respaldo(x, ahora, TF):
    """(`verificable`, respaldos): lo que dan las fuentes citadas y, si eso no llega a 4, RESPALDO cuando entre lo citado
    y los titulares de otros grupos hay ≥ 2 grupos de medios o uno oficial."""
    v = verificable(x, ahora)
    R = respaldos_de(x, TF, ahora) if TF else []
    propios = {g for cls, g, _ in fuentes_que_cuentan(x, ahora) if cls == "medio"}
    R = [r for r in R if r["grupo"] not in propios]
    if v < RESPALDO and (any(r["clase"] == "oficial" for r in R) or len(propios | {r["grupo"] for r in R if r["clase"] == "medio"}) >= 2):
        v = RESPALDO
    return v, R


def casa_claves(a, b, minimo=AG.UMBRAL_TEMA):
    """Dos textos cuentan lo mismo: parecido ≥ minimo y ≥ 2 claves en común (≥ 3 si los dos traen 4 o más)."""
    comun = len(a & b)
    return comun >= (3 if min(len(a), len(b)) >= 4 else 2) and AG.parecido(a, b) >= minimo


# ---------- señales: feeds ----------
def texto_de(bloque, etiqueta):
    m = re.search(r"<%s(?:\s[^>]*)?>(.*?)</%s>" % (etiqueta, etiqueta), bloque, re.S)
    if not m:
        return ""
    t = re.sub(r"<!\[CDATA\[(.*?)\]\]>", r"\1", m.group(1), flags=re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(t)))).strip()


def fecha_rss(t):
    try:
        return email.utils.parsedate_to_datetime(t).astimezone(ZONA)
    except (TypeError, ValueError):
        return None


def leer_trends(xml):
    out = []
    for it in re.findall(r"<item>(.*?)</item>", xml, re.S):
        termino, d = texto_de(it, "title"), fecha_rss(texto_de(it, "pubDate"))
        if not termino:
            continue
        notas = [{"titulo": texto_de(n, "ht:news_item_title"), "medio": texto_de(n, "ht:news_item_source"), "url": texto_de(n, "ht:news_item_url")}
                 for n in re.findall(r"<ht:news_item>(.*?)</ht:news_item>", it, re.S)]
        out.append({"termino": termino, "trafico": texto_de(it, "ht:approx_traffic"), "hora": d.strftime("%Y-%m-%dT%H:%M") if d else None,
                    "notas": [n for n in notas if n["titulo"]][:3]})
    return out


def leer_titulares(xml, feed, clase, url_feed, ahora):
    out = []
    for it in re.findall(r"<item>(.*?)</item>", xml, re.S):
        titulo, d = texto_de(it, "title"), fecha_rss(texto_de(it, "pubDate"))
        if not titulo or not d or not (0 <= horas_entre(d, ahora) <= TITULAR_MAX_H):
            continue
        url, medio, dom = texto_de(it, "link"), "", FW.dominio(url_feed)
        if RUIDO.search(titulo) or RUIDO.search(url):
            continue
        if clase == "gnews":
            m = re.search(r'<source url="([^"]*)">(.*?)</source>', it, re.S)
            if not m:
                continue
            dom, medio = FW.dominio(html.unescape(m.group(1))), html.unescape(m.group(2)).strip()
            if medio and titulo.endswith(" - " + medio):
                titulo = titulo[:-len(medio) - 3].strip()
        cls, grupo = FW.clasificar("https://" + dom)
        out.append({"titulo": titulo, "medio": medio or dom, "dominio": dom, "clase": cls, "grupo": grupo, "fecha": d.strftime("%Y-%m-%dT%H:%M"),
                    "url": url, "feed": feed, "de_guatemala": es_de_guatemala(dom)})
    return out


def bajar(url, destino):
    req = urllib.request.Request(url, headers={"User-Agent": FW.AGENTE, "Accept": "application/rss+xml, application/xml, text/xml, */*"})
    with urllib.request.urlopen(req, timeout=25) as r:
        cuerpo = r.read(12_000_000)
    with open(destino, "wb") as fh:
        fh.write(cuerpo)


def agrupar(titulares, ahora):
    """Los titulares que cuentan el mismo hecho → hechos [{titulo, claves, n, dominios, grupos, oficial, primera, ultima,
    ultima_hora, de_guatemala, enlaces}] (sin id todavía). Cada titular se compara con el primero de su grupo."""
    # sin repetidos y en orden de llegada
    T, vistos = [], set()
    for t in sorted(titulares, key=lambda x: x["fecha"]):
        k = (t["dominio"], t["titulo"])
        if k not in vistos and t["url"] not in vistos:
            vistos |= {k, t["url"]}
            T.append(t)
    conocidos = nombres_conocidos(t["titulo"] for t in T)
    K, N, P = [AG.claves(t["titulo"]) for t in T], [nombres_titular(t["titulo"], conocidos) for t in T], [palabras(t["titulo"]) for t in T]
    padre = list(range(len(T)))

    def raiz(i):
        while padre[i] != i:
            padre[i] = padre[padre[i]]
            i = padre[i]
        return i
    # 1) dos nombres propios en común: el mismo hecho aunque cada medio lo titule a su manera
    for i in range(len(T)):
        for j in range(i):
            if len(N[i]) >= 2 and len(N[j]) >= 2 and raiz(i) != raiz(j) and nombres_en_comun(N[i], P[i], N[j], P[j]) >= 2:
                padre[max(raiz(i), raiz(j))] = min(raiz(i), raiz(j))
    # 2) lo que quedó suelto (sin dos nombres, o en Title Case), por sus claves contra el primer titular de cada hecho
    for i in range(len(T)):
        if raiz(i) == i and not any(raiz(j) == i for j in range(len(T)) if j != i) and len(K[i]) >= 2:
            j = next((j for j in range(i) if raiz(j) == j and casa_claves(K[i], K[j])), None)
            if j is not None:
                padre[i] = j
    grupos = {}
    for i in range(len(T)):
        if len(K[i]) >= 2 or len(N[i]) >= 2:
            grupos.setdefault(raiz(i), []).append(i)
    out = []
    for idx in grupos.values():
        ts = [T[i] for i in idx]
        primera = momento(min(x["fecha"] for x in ts))
        gt = [x for x in ts if x["de_guatemala"]]
        vistos, enlaces = set(), []
        # los enlaces: de grupos distintos, los directos primero (el explorador cita el segundo medio sin buscarlo)
        for x in sorted(ts, key=lambda x: ("news.google.com" in x["url"], x["clase"] != "oficial", not x["de_guatemala"], x["clase"] is None, x["fecha"])):
            if (x["grupo"] if x["clase"] else x["dominio"]) not in vistos and len(enlaces) < 4:
                vistos.add(x["grupo"] if x["clase"] else x["dominio"])
                enlaces.append({"medio": x["medio"], "dominio": x["dominio"], "url": x["url"], "fecha": x["fecha"], "titular": x["titulo"]})
        out.append({"titulo": (gt or ts)[0]["titulo"], "claves": sorted(set().union(*(K[i] for i in idx))), "n": len(ts),
                    "dominios": sorted({x["dominio"] for x in ts}), "grupos": sorted({x["grupo"] for x in ts if x["clase"]}),
                    "oficial": any(x["clase"] == "oficial" for x in ts), "primera": min(x["fecha"] for x in ts), "ultima": max(x["fecha"] for x in ts),
                    "ultima_hora": horas_entre(primera, ahora) <= ULTIMA_HORA_H, "de_guatemala": bool(gt), "enlaces": enlaces})
    return out


def fuerza_hecho(h):
    return (len(h["grupos"]), len(h["dominios"]), h["ultima"])


# ---------- señales: capturas de Chrome ----------
def leer_x(cap):
    out = []
    for t in (cap or {}).get("tendencias", []):
        nombre = str(t.get("nombre") or "").strip()
        if not nombre:
            continue
        linea = str(t.get("linea") or "")
        out.append({"termino": nombre, "pos": t.get("pos"), "linea": linea, "de_guatemala": "guatemala" in AG.plano(linea),
                    "publicaciones": numero(t.get("extra")) if t.get("extra") else None})
    return out


def leer_tiktok(cap, ahora):
    out, vistos = [], set()
    for v in (cap or {}).get("videos", []):
        texto, h = re.sub(r"\s+", " ", str(v.get("texto") or "")).strip(), horas_de(v.get("hace"), ahora)
        if not texto or h is None or h > TIKTOK_MAX_H or texto[:60] in vistos:
            continue
        vistos.add(texto[:60])
        out.append({"texto": texto[:200], "autor": str(v.get("autor") or ""), "likes": numero(v.get("likes")) or 0, "horas": round(h, 1),
                    "consulta": str(v.get("consulta") or "")})
    return sorted(out, key=lambda v: -v["likes"])


def leer_seguidores(cap):
    out = []
    for v in (cap or {}).get("videos", []):
        texto = re.sub(r"\s+", " ", str(v.get("texto") or "")).strip()
        if texto:
            out.append({"texto": texto[:160], "vistas": numero(v.get("vistas")) or 0, "likes": numero(v.get("likes")) or 0})
    return sorted(out, key=lambda v: -v["vistas"])[:12]


def digesto(S):
    """El texto que leen los exploradores: corto, una señal por línea, cada una con su id."""
    L = ["SEÑALES DE TENDENCIA · %s %s (hora de Guatemala). Son pistas, no hechos verificados." % (S["fecha"], S["hora"]),
         "Cita en `senales` de cada candidato los ids que casan con él (g = Google Trends, x = X, h = hecho en la prensa, t = TikTok).",
         "Un medio sin enlace viene de Google Noticias: busca la nota por su titular y cita la url del medio, nunca la de news.google.com.",
         "Si un hecho trae enlaces de DOS grupos de medios, cita los dos en `fuentes` (la cita puede ser el titular de la nota, tal cual): "
         "con un solo medio el candidato queda sin confirmar.",
         "DEPORTE (TR7, usuario 2026-12-20): lo marcado DEPORTE no se propone, salvo que el video sea por corrupción o política (un juez, "
         "fondos públicos, el Congreso, la CDAG): entonces trae `angulo_poder` {texto, url} con su fuente.", ""]
    dep = lambda *t: " · DEPORTE (TR7)" if deporte_fuera(*t) else ""   # noqa: E731
    g = [t for t in S["terminos"] if t["id"].startswith("g")]
    if g:
        L.append("GOOGLE TRENDS · Guatemala (lo más buscado ahora)")
        for t in g:
            L.append("  %s «%s» · %s · %s%s" % (t["id"], t["termino"], t.get("trafico") or "—", "; ".join("%s (%s)" % (n["titulo"][:70], n["medio"]) for n in t.get("notas", [])[:2]) or "sin notas",
                                              dep(t["termino"], " ".join(t.get("contexto") or []), " ".join(n["titulo"] for n in t.get("notas", [])[:2]))))
        L.append("")
    x = [t for t in S["terminos"] if t["id"].startswith("x")]
    if x:
        L.append("X · tendencias (las «en Guatemala» son las del país; las demás, de la categoría)")
        for t in x:
            L.append("  %s «%s» · %s%s%s" % (t["id"], t["termino"], t["linea"] or "—", " · %s publicaciones" % format(t["publicaciones"], ",") if t.get("publicaciones") else "",
                                             " · en la prensa hoy va con: %s" % ", ".join(t["contexto"][:5]) if t.get("contexto") else
                                             " · una palabra suelta sin contexto en la prensa: suma la mitad" if "contexto" in t and una_palabra(t["termino"]) else "")
                     + dep(t["termino"], " ".join(t.get("contexto") or [])))
        L.append("")
    hs = sorted(S["hechos"], key=fuerza_hecho, reverse=True)
    varios = [h for h in hs if len(h["dominios"]) >= 2][:32]
    sueltos = [h for h in hs if len(h["dominios"]) < 2 and (h.get("terminos") or h["oficial"] or (h["ultima_hora"] and h["de_guatemala"]))][:14]
    if varios or sueltos:
        L.append("PRENSA · hechos de las últimas %d h (cuántos grupos de medios distintos lo publicaron)" % TITULAR_MAX_H)
        for h in varios + sueltos:
            L.append("  %s %s · %d grupo(s), %d dominio(s)%s%s%s%s\n      %s" % (
                h["id"], h["titulo"][:110], len(h["grupos"]), len(h["dominios"]), " · ÚLTIMA HORA" if h["ultima_hora"] else "", dep(h["titulo"]),
                "" if h["de_guatemala"] else " · medio de fuera", " · casa con %s" % ", ".join(h["terminos"]) if h.get("terminos") else "",
                " · ".join(e["medio"] if "news.google.com" in e["url"] else "%s %s" % (e["medio"], e["url"]) for e in h["enlaces"][:3])))
        L.append("")
    if S["videos"]:
        L.append("TIKTOK · videos de ≤ %d h sobre Guatemala (por «me gusta»)" % TIKTOK_MAX_H)
        for v in S["videos"][:14]:
            L.append("  %s %s «me gusta» · hace %s h · @%s · %s%s" % (v["id"], format(v["likes"], ","), ("%g" % v["horas"]), v["autor"][:24], v["texto"][:120], dep(v["texto"])))
        L.append("")
    if S["seguidores"]:
        L.append("LO QUE VEN LOS SEGUIDORES DEL CANAL (contexto de gustos; no es tendencia de Guatemala y no se cita en `senales`)")
        for v in S["seguidores"][:8]:
            L.append("  · %s vistas · %s" % (format(v["vistas"], ","), v["texto"][:110]))
        L.append("")
    return "\n".join(L)


def slug_de(t):
    return re.sub(r"[^a-z0-9]+", "-", AG.plano(t)).strip("-") or "termino"


def bajar_contexto(terminos, d, feeds_dir, ahora):
    """{término: [titulares]} de lo que Google Noticias trae hoy con cada término de X («<término>» guatemala, 24 h). Con
    feeds_dir (pruebas) lee <feeds_dir>/contexto/<slug>.xml; con SIN_RED no baja nada. Un término que falla se salta."""
    os.makedirs(os.path.join(d, "feeds", "contexto"), exist_ok=True)

    def uno(termino):
        url = "https://news.google.com/rss/search?q=%s&hl=es-419&gl=GT&ceid=GT:es-419" % urllib.parse.quote('"%s" guatemala when:1d' % termino.lstrip("#"))
        destino = os.path.join(d, "feeds", "contexto", slug_de(termino) + ".xml")
        try:
            if feeds_dir:
                shutil.copyfile(os.path.join(feeds_dir, "contexto", slug_de(termino) + ".xml"), destino)
            elif SIN_RED:
                return termino, None
            else:
                bajar(url, destino)
            with open(destino, encoding="utf-8", errors="replace") as fh:
                return termino, leer_titulares(fh.read(), "contexto", "gnews", url, ahora)[:30]
        except Exception:   # noqa: BLE001  (sin contexto ese término suma la mitad: no es una falla)
            return termino, None
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        return {t: ts for t, ts in ex.map(uno, terminos) if ts is not None}


def una_palabra(termino):
    return len(fichas(str(termino).lstrip("#"))) <= 1


def contexto_de(termino, propios, TF):
    """De qué habla hoy la prensa con ese término → (claves, n titulares). Sus titulares: los propios (la búsqueda de
    Google Noticias o las notas de Google Trends) y los de los feeds que traen todas sus fichas. Queda una clave si sale
    en ≥ CONTEXTO_PARTE de ellos y en ≥ 2; las del propio término y las genéricas no cuentan."""
    kt = fichas(str(termino).lstrip("#"))
    vistos, ts = set(), []
    for titulo, ks in [(x.get("titulo"), fichas(x.get("titulo"))) for x in propios or []] + [(t.get("titulo"), k) for t, k, _ in TF if kt and kt <= k]:
        if titulo and titulo not in vistos:
            vistos.add(titulo)
            ts.append(ks)
    cuenta = collections.Counter(k for ks in ts for k in ks - kt - GENERICAS)
    return [k for k, v in cuenta.most_common(8) if v >= 2 and v >= len(ts) * CONTEXTO_PARTE], len(ts)


def consultas_de_tema(S):
    """Las búsquedas de TikTok por tema: las CONSULTAS_TEMA tendencias de X «en Guatemala» más altas con contexto en la
    prensa, una por historia (dos términos cuyo contexto se cruza son la misma). → [{consulta, termino, id}]"""
    out, vistos = [], []
    for t in sorted((t for t in (S or {}).get("terminos", []) if t["id"].startswith("x") and t.get("de_guatemala") and t.get("contexto")), key=lambda t: t.get("pos") or 99):
        fk = fichas(t["termino"]) | set(t["contexto"])
        if deporte_fuera(t["termino"], " ".join(t["contexto"])):   # TR7: no se busca en TikTok lo que no puede ser opción
            continue
        if any(len(fk & v) >= 2 for v in vistos):
            continue
        vistos.append(fk)
        termino = t["termino"].lstrip("#")
        out.append({"consulta": termino if "guatemala" in AG.plano(termino) or len(termino.split()) >= 3 else termino + " guatemala", "termino": t["termino"], "id": t["id"]})
        if len(out) >= CONSULTAS_TEMA:
            break
    return out


def cmd_consultas(a):
    S = leer(os.path.join(os.path.abspath(a.dir), "senales.json"))
    if not S:
        print("[trending] falta %s/senales.json: corre primero `senales --dir %s --fundir`" % (a.dir, a.dir), file=sys.stderr)
        return 2
    temas = consultas_de_tema(S)
    print("[trending] búsquedas de TikTok de esta corrida (el mismo fragmento en cada una; PRIMERA=true solo en la primera):")
    for q in list(CONSULTAS_GENERICAS) + [t["consulta"] for t in temas]:
        print("  https://www.tiktok.com/search/video?q=%s" % urllib.parse.quote(q))
    for t in temas:
        print("  · tema: «%s» (%s, n.º %s de X)" % (t["consulta"], t["id"], next((x.get("pos") for x in S["terminos"] if x["id"] == t["id"]), "?")))
    if not temas:
        print("  · sin búsquedas de tema: X no se leyó o ninguna tendencia de Guatemala tiene contexto en la prensa")
    return 0


def tiktok_de(x, S):
    """Lo que hay en TikTok sobre una opción → {n, likes_max, horas_min, buscado} o None si no se leyó TikTok. Un video
    es del tema si su texto trae dos nombres propios de la opción o tres de sus claves. `buscado`: la búsqueda de tema
    que le toca, si se hizo (así «0 videos» quiere decir que nadie lo ha hecho, no que no se miró)."""
    if not S or (S.get("fuentes_leidas") or {}).get("tiktok") in (None, "no leída"):
        return None
    texto = texto_opcion(x)
    ks, N = AG.claves(texto), nombres(x.get("titulo"), (x.get("formato") or {}).get("tema"), x.get("que_pasa"))
    vs = [v for v in S.get("videos", []) if sum(1 for n in N if n & palabras(v["texto"])) >= 2 or len(ks & AG.claves(v["texto"])) >= 3]
    buscado = next((q for q in S.get("consultas_tiktok") or [] if q not in CONSULTAS_GENERICAS and casa_termino(re.sub(r"\s*guatemala\s*$", "", q, flags=re.I), texto)), None)
    return {"n": len(vs), "likes_max": max([v["likes"] for v in vs] or [0]), "horas_min": min([v["horas"] for v in vs] or [0]), "buscado": buscado}


def linea_tiktok(t):
    k = t.get("tiktok")
    if not k:
        return None
    if k["n"]:
        return "ya hay %d video(s) de ≤ %d h sobre esto (el mayor, %s «me gusta»; el más nuevo, hace %g h)" % (k["n"], TIKTOK_MAX_H, format(k["likes_max"], ","), k["horas_min"])
    return "se buscó «%s» y no hay videos de ≤ %d h: nadie lo ha hecho todavía" % (k["buscado"], TIKTOK_MAX_H) if k.get("buscado") else None


def cmd_senales(a):
    ahora, d = ahora_de(a), os.path.abspath(a.dir)
    os.makedirs(os.path.join(d, "feeds"), exist_ok=True)
    cache = os.path.join(d, "titulares.json")
    T = leer(cache)
    if a.fundir and not T:
        print("[trending] --fundir sin %s: corre primero `senales --dir` sin --fundir" % os.path.relpath(cache, RAIZ), file=sys.stderr)
        return 2
    if not T or (a.refrescar and not a.fundir):
        T = {"ahora": ahora.strftime("%Y-%m-%dT%H:%M"), "feeds": {}, "trends": [], "titulares": []}
        for fid, clase, url in FEEDS:
            destino = os.path.join(d, "feeds", fid + ".xml")
            try:
                if a.feeds_dir:
                    origen = os.path.join(a.feeds_dir, fid + ".xml")
                    if not os.path.exists(origen):
                        raise OSError("no está en %s" % a.feeds_dir)
                    shutil.copyfile(origen, destino)
                else:
                    bajar(url, destino)
                with open(destino, encoding="utf-8", errors="replace") as fh:
                    xml = fh.read()
                if clase == "trends":
                    T["trends"] = leer_trends(xml)
                    n = len(T["trends"])
                else:
                    ts = leer_titulares(xml, fid, clase, url, ahora)
                    T["titulares"] += ts
                    n = len(ts)
                T["feeds"][fid] = {"ok": n > 0, "n": n} if n else {"ok": False, "n": 0, "error": "sin ítems de las últimas %d h" % TITULAR_MAX_H}
            except Exception as e:   # noqa: BLE001  (un feed caído es un aviso: red, 403, XML roto)
                T["feeds"][fid] = {"ok": False, "n": 0, "error": str(e)[:120]}
        escribir(cache, T)
    ahora = momento(T["ahora"]) or ahora
    terminos = [dict(t, id="g%d" % (i + 1), fuente="google_trends", de_guatemala=True) for i, t in enumerate(T["trends"])]
    leidas = {"google_trends": len(T["trends"]), "titulares": len(T["titulares"]),
              "feeds_caidos": sorted(f for f, v in T["feeds"].items() if not v["ok"])}
    capx = leer(os.path.join(d, "captura_x.json"))
    xs = leer_x(capx)
    if xs and "contexto" not in T:   # de qué habla cada tendencia de X: una búsqueda en Google Noticias por término (una vez)
        T["contexto"] = bajar_contexto([t["termino"] for t in xs if t["de_guatemala"]][:CONTEXTO_MAX], d, a.feeds_dir, ahora)
        escribir(cache, T)
    terminos += [dict(t, id="x%d" % (i + 1), fuente="x") for i, t in enumerate(xs)]
    TF = con_fichas(T["titulares"] + [t for ts in (T.get("contexto") or {}).values() for t in ts])
    for t in terminos:
        t["contexto"], t["contexto_n"] = contexto_de(t["termino"], (T.get("contexto") or {}).get(t["termino"]) or t.get("notas"), TF)
    leidas["x"] = len(xs) if capx is not None else "no leída"
    capt = leer(os.path.join(d, "captura_tiktok.json"))
    videos = [dict(v, id="t%d" % (i + 1)) for i, v in enumerate(leer_tiktok(capt, ahora))]
    consultas_tiktok = sorted({str(v.get("consulta") or "").strip().lower() for v in (capt or {}).get("videos", []) if v.get("consulta")})
    leidas["tiktok"] = len(videos) if capt is not None else "no leída"
    caps = leer(os.path.join(d, "captura_seguidores.json"))
    seguidores = leer_seguidores(caps)
    leidas["seguidores"] = len(seguidores) if caps is not None else "no leída"
    # los titulares del contexto de X (lo que Google Noticias trae con cada tendencia) también son prensa de hoy
    hechos = sorted(agrupar(T["titulares"] + [t for ts in (T.get("contexto") or {}).values() for t in ts], ahora), key=fuerza_hecho, reverse=True)
    for i, h in enumerate(hechos):
        h["id"] = "h%d" % (i + 1)
        h["terminos"] = [t["id"] for t in terminos if casa_termino(t["termino"], h["titulo"])]
        h["videos"] = [v["id"] for v in videos if casa_claves(set(h["claves"]), AG.claves(v["texto"]), 0.5)]
    S = {"fecha": ahora.strftime("%Y-%m-%d"), "hora": ahora.strftime("%H:%M"), "ahora": ahora.strftime("%Y-%m-%dT%H:%M"), "fuentes_leidas": leidas,
         "terminos": terminos, "hechos": hechos, "videos": videos, "seguidores": seguidores, "consultas_tiktok": consultas_tiktok}
    escribir(os.path.join(d, "senales.json"), S)
    txt = digesto(S)
    with open(os.path.join(d, "senales.txt"), "w", encoding="utf-8") as fh:
        fh.write(txt + "\n")
    varios = sum(1 for h in hechos if len(h["grupos"]) >= 2)
    print("[trending] señales · Google Trends %d · titulares %d en %d hecho(s) (%d con ≥ 2 grupos de medios, %d de última hora) · X %s · TikTok %s · seguidores %s" % (
        len(T["trends"]), len(T["titulares"]), len(hechos), varios, sum(1 for h in hechos if h["ultima_hora"] and h["de_guatemala"]),
        leidas["x"], leidas["tiktok"], leidas["seguidores"]))
    for f in leidas["feeds_caidos"]:
        print("  AVISO feed caído: %s (%s)" % (f, T["feeds"][f].get("error")))
    print("  digesto para los exploradores: %s (%d líneas)" % (os.path.relpath(os.path.join(d, "senales.txt"), RAIZ), txt.count("\n") + 1))
    if not T["trends"] and not T["titulares"] and not xs and not videos:
        print("[trending] ninguna fuente respondió: no hay señales", file=sys.stderr)
        return 1
    return 0


# ---------- lo producido y el registro ----------
def piezas_recientes(memdir, ahora, dias):
    hoy = ahora.date()
    return [x for x in AG.inventario(memdir) if x.get("fecha") and 0 <= (hoy - AG.fecha(x["fecha"])).days <= dias]


def claves_saturadas(memdir, ahora):
    """{clave: [slugs]} de las claves que aparecen en ≥ SATURADO_N piezas de los últimos SATURADO_DIAS días."""
    cuenta = {}
    for x in piezas_recientes(memdir, ahora, SATURADO_DIAS):
        for k in x["claves"]:
            if k not in COMUNES:
                cuenta.setdefault(k, []).append(x["slug"])
    return {k: v for k, v in cuenta.items() if len(set(v)) >= SATURADO_N}


def vistas_por_pieza(memdir):
    """{(flujo, id): {"vistas", "por_dia"}} con la última captura de cada publicación de memoria/metricas.json."""
    out = {}
    for p in (leer(os.path.join(memdir, "metricas.json"), {}) or {}).get("publicaciones", []):
        pz, snaps = p.get("pieza"), p.get("snapshots") or []
        if not pz or not snaps:
            continue
        s = snaps[-1]
        v = int(s.get("views") or 0)
        try:
            dias = max(1, (AG.fecha(s["fecha"]) - AG.fecha(p["fecha_pub"])).days)
        except (KeyError, TypeError, ValueError):
            dias = 1
        o = out.setdefault((pz["flujo"], pz["id"]), {"vistas": 0, "por_dia": 0.0})
        o["vistas"] += v
        o["por_dia"] += v / float(dias)
    return out


def publicado_de(memdir):
    """{(flujo, id): {"plataformas": [...], "ultima": AAAA-MM-DD}} de memoria/metricas.json: dónde y cuándo se publicó."""
    out = {}
    for p in (leer(os.path.join(memdir, "metricas.json"), {}) or {}).get("publicaciones", []):
        pz = p.get("pieza")
        if not pz:
            continue
        o = out.setdefault((pz["flujo"], pz["id"]), {"plataformas": set(), "ultima": ""})
        o["plataformas"].add(str(p.get("plataforma") or "?"))
        o["ultima"] = max(o["ultima"], str(p.get("fecha_pub") or "")[:10])
    return {k: {"plataformas": sorted(v["plataformas"]), "ultima": v["ultima"]} for k, v in out.items()}


def ya_lo_tienes(previos, S, TF, inv, vistas, pubs, hoy=None):
    """«Ya lo tienes»: lo que propuso un explorador y ya estaba producido (`previos`), más las piezas del canal (todo el
    inventario) de las que hoy hablan ≥ 2 grupos de medios o una tendencia de Guatemala de dos palabras o más. Volver a
    subir una toma 0 minutos de producción."""
    out, slugs = [], set()
    for y in previos:
        slugs.add(y["slug"])
        out.append(dict(y, por=y.get("por") or "lo propuso un explorador"))
    cands = []
    for x in inv:
        if not x.get("ruta") or x["slug"] in slugs or str(x.get("estado") or "listo") not in ("listo", "entregado", "publicado"):
            continue
        if hoy and x.get("fecha") and (hoy - AG.fecha(x["fecha"])).days < YA_MIN_DIAS:
            continue
        tema = str(x.get("tema") or "") or x["slug"].replace("-", " ")
        if deporte_fuera(tema, x["slug"].replace("-", " ")):   # TR7
            continue
        todas, N = fichas(tema) | fichas(x["slug"].replace("-", " ")), nombres(tema)
        hits = [t for t, kt, pt in TF if casan_fichas(todas, N, kt, pt, estricto=True)]
        grupos = sorted({t["grupo"] for t in hits if t.get("clase")})
        terminos = [t for t in (S or {}).get("terminos", []) if t.get("de_guatemala") and not una_palabra(t["termino"]) and casa_termino(t["termino"], tema)]
        if len(grupos) < 2 and not terminos:
            continue
        v = vistas.get((x["flujo"], x["id"]))
        por = " · ".join(([("%d grupos de medios hablan de esto hoy («%s»)" % (len(grupos), hits[0]["titulo"][:70]))] if len(grupos) >= 2 else []) +
                         ["%s «%s»" % ("X" if t["id"].startswith("x") else "Google Trends", t["termino"]) for t in terminos[:2]])
        cands.append((len(grupos) + 2 * len(terminos), v["vistas"] if v else 0,
                      {"titulo": tema[:90], "slug": x["slug"], "flujo": x["flujo"], "fecha": x.get("fecha"), "vistas": v["vistas"] if v else None, "por": por, "ruta": x["ruta"]}))
    out += [y for _, _, y in sorted(cands, key=lambda c: (-c[0], -c[1]))[:YA_MAX]]
    for y in out:
        pz = next((x for x in inv if x["slug"] == y["slug"] and x["flujo"] == y["flujo"]), None)
        pub = pubs.get((pz["flujo"], pz["id"])) if pz else None
        y["publicado"] = "publicado en %s (última: %s)" % (", ".join(pub["plataformas"]), pub["ultima"]) if pub else "sin publicaciones medidas"
    return out


def texto_opcion(t):
    return " ".join(str(t.get(k) or "") for k in ("titulo", "que_pasa", "angulo")) + " " + str((t.get("formato") or {}).get("tema") or "")


def senales_sin_opcion(S, opciones, descartadas, ya, descartes, hubo_repesca=False):
    """Las señales FUERTES de esta corrida que ninguna opción cubre, juntas por historia → [{senales, titulo, fuerza,
    motivo, repesca}]. Cubre una opción (propuesta, que viene o arrastrada), un candidato que cayó en un gate (su
    motivo), algo que ya tienes, o un `descarte` que escribió un explorador. `repesca`: fuerte, sin opción y sin motivo."""
    ops = [(texto_opcion(t), fichas(texto_opcion(t)), nombres(t.get("titulo"), (t.get("formato") or {}).get("tema"), t.get("que_pasa"))) for t in opciones]
    caidas = [(str(d.get("titulo") or ""), str(d.get("motivo") or "")) for d in descartadas if d.get("titulo")]
    por_senal = {str(d.get("senal") or "").strip(): str(d.get("motivo") or "").strip() for d in descartes if isinstance(d, dict) and d.get("senal") and d.get("motivo")}

    def cubre_termino(x, texto, fk):
        if len(set(x.get("contexto") or []) & fk) >= 2:   # la opción cuenta la historia de la que habla el término, aunque no lo nombre
            return True
        return casa_termino(x["termino"], texto, x.get("contexto")) and (not una_palabra(x["termino"]) or bool(set(x.get("contexto") or []) & fk))

    def motivo_de(ids, titulo):
        m = next((por_senal[i] for i in ids if i in por_senal), None)
        if m:
            return m
        tk = fichas(titulo)
        c = next((mot for tit, mot in caidas if len(fichas(tit) & tk) >= 3), None)
        if c:
            return "un candidato sobre esto no pasó: %s" % c[:110]
        y = next((y for y in ya if len(fichas(str(y.get("titulo") or "")) & tk) >= 3), None)
        return "ya lo tienes: %s" % y["slug"] if y else None
    fuertes = []   # (ids, titulo, fuerza numérica, texto de fuerza, fichas)
    hechos = (S or {}).get("hechos", [])
    for x in (S or {}).get("terminos", []):
        es_x = x["id"].startswith("x")
        if (es_x and x.get("de_guatemala") and x.get("contexto")) or (not es_x and (numero(x.get("trafico")) or 0) >= GOOGLE_FUERTE):
            if any(cubre_termino(x, texto, fk) for texto, fk, _ in ops):
                continue
            suyos = [h for h in hechos if x["id"] in (h.get("terminos") or [])]   # su hecho: el que además habla de lo que dice su contexto
            h = next((h for h in suyos if len(set(x.get("contexto") or []) & set(h["claves"])) >= 2), None) or (suyos[0] if suyos and not x.get("contexto") else None)
            if deporte_fuera(x["termino"], " ".join(x.get("contexto") or []), h["titulo"] if h else ""):   # TR7: el deporte no es una señal que falte cubrir
                continue
            f, ftxt = fuerza_de([x])
            fuertes.append(([x["id"]] + ([h["id"]] if h else []), h["titulo"] if h else "«%s»" % x["termino"], f + (10 * len(h["grupos"]) if h else 0),
                            "%s «%s»%s%s" % ("X" if es_x else "Google Trends", x["termino"], " (%s)" % ftxt if ftxt else "", " · %d grupo(s) de medios" % len(h["grupos"]) if h else ""),
                            fichas(h["titulo"]) if h else fichas(x["termino"]) | set(x.get("contexto") or [])))
    for h in hechos:
        if len(h["grupos"]) >= HECHO_FUERTE and h.get("de_guatemala") and not any(h["id"] in ids for ids, *_ in fuertes) and not deporte_fuera(h["titulo"]):
            kt, pt = fichas(h["titulo"]), palabras(h["titulo"])
            if not any(casan_fichas(fk, N, kt, pt) or len(set(h["claves"]) & AG.claves(texto)) >= 3 for texto, fk, N in ops):
                fuertes.append(([h["id"]], h["titulo"], 10 * len(h["grupos"]), "%d grupos de medios" % len(h["grupos"]), kt))
    juntas = []
    for ids, titulo, f, ftxt, fk in sorted(fuertes, key=lambda z: -z[2]):   # varias señales de la misma historia son una
        j = next((j for j in juntas if len(j["_fk"] & fk) >= 2 or set(ids) & set(j["senales"])), None)
        if j:
            j["senales"] = list(dict.fromkeys(j["senales"] + ids))
            j["fuerza"] += " · " + ftxt if ftxt not in j["fuerza"] else ""
            j["_fk"] |= fk
        else:
            juntas.append({"senales": ids, "titulo": titulo, "fuerza": ftxt, "_fk": set(fk)})
    out = []
    for j in juntas[:SIN_OPCION_MAX]:
        m = motivo_de(j["senales"], j["titulo"])
        out.append({"senales": j["senales"], "titulo": j["titulo"][:110], "fuerza": j["fuerza"][:200], "motivo": m, "repesca": not m and not hubo_repesca})
    return out


def tendencias_previas(reg):
    """Todas las tendencias del registro con su corrida, de la más reciente a la más vieja."""
    out = []
    for c in reversed(reg.get("corridas", [])):
        for t in c.get("tendencias", []):
            out.append((c, t))
    return out


def claves_cand(c):
    f = c.get("formato") or {}
    return AG.claves(c.get("titulo"), c.get("id"), f.get("tema"))


def cmd_excluir(a):
    ahora, reg = ahora_de(a), leer(a.registro, VACIO)
    out = ["[%s %s] %s" % (x["flujo"], x["fecha"], (x["tema"] or x["slug"])[:90]) for x in piezas_recientes(a.memoria, ahora, DIAS_PRODUCIDO)]
    vistos = set()
    for c, t in tendencias_previas(reg):
        dias = (ahora.date() - AG.fecha(c["fecha"])).days
        if t["id"] in vistos:
            continue
        vistos.add(t["id"])
        if t["estado"] == "descartada" and dias <= DIAS_DESCARTADO:
            out.append("[descartada %s] %s" % (c["fecha"], t["titulo"][:90]))
        elif t["estado"] == "producida":
            out.append("[producida %s] %s" % (c["fecha"], t["titulo"][:90]))
        elif t["estado"] == "propuesta" and t.get("en_produccion"):
            out.append("[en producción desde %s] %s" % (str(t["en_produccion"].get("desde") or c["fecha"])[:10], t["titulo"][:90]))
        elif t["estado"] == "propuesta" and dias <= DIAS_SIGUE:
            out.append("[propuesta %s · vuelve solo si sigue viva o trae algo nuevo] %s" % (c["fecha"], t["titulo"][:90]))
    for k, slugs in sorted(claves_saturadas(a.memoria, ahora).items()):
        out.append("[saturado en el feed · %d piezas en %d días] «%s»: %s" % (len(set(slugs)), SATURADO_DIAS, k, ", ".join(sorted(set(slugs))[:4])))
    if a.dir:
        os.makedirs(os.path.abspath(a.dir), exist_ok=True)
        with open(os.path.join(os.path.abspath(a.dir), "excluir.txt"), "w", encoding="utf-8") as fh:
            fh.write("NO PROPONGAS (ya producido, ya producido desde una tendencia, en producción o descartado); lo [propuesta] vuelve solo si sigue vivo o trae "
                     "algo nuevo; lo [saturado en el feed] resta puntos:\n" + "\n".join(out) + "\n")
        print("[trending] excluir · %d línea(s) → %s" % (len(out), os.path.relpath(os.path.join(os.path.abspath(a.dir), "excluir.txt"), RAIZ)))
        return 0
    print(json.dumps(out, ensure_ascii=False, indent=1))
    return 0


# ---------- candidatos: gates y puntuación ----------
def tipos_express():
    tipos = set()
    for p in glob.glob(os.path.join(PLANTILLAS_EXPRESS, "*.json")):
        try:
            P = leer(p) or {}
        except ValueError:
            continue
        if P.get("admitida"):
            tipos |= set(P.get("tipos") or [P.get("tipo")])
    return {t for t in tipos if t}


def validar_candidato(c):
    """TR1: lo que le falta a un candidato para poder puntuarlo (lista vacía = válido)."""
    F = []
    if not isinstance(c, dict):
        return ["no es un objeto"]
    if not RE_ID.match(str(c.get("id") or "")):
        F.append("id no es un slug")
    for k, n in (("titulo", 8), ("que_pasa", 20), ("angulo", 12), ("gancho", 8)):
        if len(str(c.get(k) or "").strip()) < n:
            F.append("%s vacío o muy corto" % k)
    if not momento(c.get("cuando")):
        F.append("cuando no es AAAA-MM-DD[THH:MM]")
    if c.get("frente") not in FRENTES:
        F.append("frente ∉ %s" % "|".join(FRENTES))
    f = c.get("formato") if isinstance(c.get("formato"), dict) else {}
    if f.get("flujo") not in FLUJOS:
        F.append("formato.flujo ∉ %s" % "|".join(FLUJOS))
    if len(str(f.get("tema") or "").strip()) < 6:
        F.append("formato.tema vacío (lo que se le pasa al comando)")
    if not isinstance(c.get("vida_h"), (int, float)) or isinstance(c.get("vida_h"), bool) or c.get("vida_h") <= 0:
        F.append("vida_h no es un número de horas > 0")
    p, r = c.get("puntaje") if isinstance(c.get("puntaje"), dict) else {}, c.get("razones") if isinstance(c.get("razones"), dict) else {}
    for k in DEL_EXPLORADOR:
        if not isinstance(p.get(k), int) or isinstance(p.get(k), bool) or not 1 <= p[k] <= 5:
            F.append("puntaje.%s no es un entero de 1 a 5" % k)
        if len(str(r.get(k) or "").strip()) < 8:
            F.append("razones.%s vacía: cada subpuntaje dice por qué" % k)
    fu = [x for x in (c.get("fuentes") or []) if isinstance(x, dict)]
    if not any(re.match(r"https?://", str(x.get("url") or "")) and len(str(x.get("cita") or "").strip()) >= 10 for x in fu):
        F.append("ninguna fuente con url y cita (≥ 10 caracteres)")
    if not isinstance(c.get("senales", []), list):
        F.append("senales no es una lista de ids")
    if c.get("pico") not in (None, "") and not (momento(c.get("pico")) and "T" in str(c["pico"])):
        F.append("pico no es AAAA-MM-DDTHH:MM (o quítalo si no se conoce)")
    if c.get("angulo_poder") not in (None, "") and not isinstance(c.get("angulo_poder"), dict):
        F.append("angulo_poder no es {texto, url} (o quítalo)")
    if c.get("frente") == "viene" and not c.get("pico"):
        F.append("lo que viene lleva pico (AAAA-MM-DDTHH:MM: cuándo pasa)")
    return F


def texto_pagina(url, d, paginas=None):
    """{"texto" (normalizado para buscar citas), "fecha"} de una nota, con caché en DIR/paginas/. None si no abrió.
    `paginas` (pruebas): lee <paginas>/<sha1 de la url, 16>.html en vez de bajar."""
    h = hashlib.sha1(url.encode("utf-8")).hexdigest()[:16]
    cache = os.path.join(d, "paginas", h + ".json")
    if os.path.exists(cache):
        return leer(cache)
    try:
        if paginas:
            with open(os.path.join(paginas, h + ".html"), "rb") as fh:
                datos = fh.read()
        elif SIN_RED:
            return None
        else:
            datos, _ = FW.bajar(url, limite=3_000_000)
        P = FW._Texto()
        P.feed(datos.decode("utf-8", "replace"))
        out = {"texto": FW.plano_cita(" ".join([P.titulo, P.meta.get("og:title", ""), P.meta.get("description", ""), P.meta.get("og:description", "")] + P.partes)),
               "fecha": FW.fecha_de(P.meta, P.ld)}
    except Exception:   # noqa: BLE001  (403, muro de pago, caída: la fuente queda «sin comprobar»)
        return None
    escribir(cache, out)
    return out


def cita_en(cita, texto):
    """¿La cita está en el texto de la nota? Literal (sin tildes ni signos) o, si es larga, ≥ 70 % de sus tramos de 4 palabras."""
    sin_signos = lambda t: re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", t)).strip()   # noqa: E731  (una coma de más no cambia la cita)
    c, texto = sin_signos(FW.plano_cita(cita)), sin_signos(texto)
    if not c:
        return False
    if c in texto:
        return True
    w = c.split()
    tramos = [" ".join(w[i:i + 4]) for i in range(len(w) - 3)]
    return len(w) >= 8 and sum(1 for t in tramos if t in texto) >= 0.7 * len(tramos)


def comprobar_fuentes(cands, d, paginas=None):
    """Busca en su página la cita de las primeras FUENTES_COMPROBADAS fuentes de cada candidato y anota en la fuente
    `comprobada` (True · False = la cita no está · None = la página no abrió) y `fecha_pagina` si la página la dice."""
    tareas = []
    for c in cands:
        fs = [x for x in c.get("fuentes") or [] if isinstance(x, dict) and re.match(r"https?://", str(x.get("url") or ""))
              and not FW.dominio(x["url"]).endswith("google.com") and len(str(x.get("cita") or "").strip()) >= 10]
        tareas += [x for x in fs[:FUENTES_COMPROBADAS] if "comprobada" not in x]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        paginas_ = list(ex.map(lambda x: texto_pagina(x["url"], d, paginas), tareas))
    for x, P in zip(tareas, paginas_):
        x["comprobada"] = cita_en(x.get("cita"), P["texto"]) if P else None
        if P and P.get("fecha"):
            x["fecha_pagina"] = P["fecha"]
    return len(tareas)


def fuentes_que_cuentan(c, ahora):
    """Las fuentes DEL HECHO: url de un medio (no de news.google.com), cita y fecha de los últimos FUENTE_MAX_DIAS días.
    Una nota más vieja o sin fecha es un antecedente: sirve al video, no confirma lo de hoy. → [(clase, grupo, dominio)]"""
    out = []
    for x in c.get("fuentes") or []:
        url = str((x or {}).get("url") or "")
        dom, f = FW.dominio(url), momento((x or {}).get("fecha_pagina") or (x or {}).get("fecha"))   # la fecha que dice la página manda
        if not re.match(r"https?://", url) or dom.endswith("google.com") or len(str(x.get("cita") or "").strip()) < 10:
            continue
        if x.get("comprobada") is False:   # la cita no está en la nota: esa fuente no respalda nada
            continue
        if not f or not (-36 <= horas_entre(f, ahora) <= FUENTE_MAX_DIAS * 24):
            continue
        cls, grupo = FW.clasificar(url)
        out.append((cls, grupo, dom))
    return out


def verificable(c, ahora):
    fs = fuentes_que_cuentan(c, ahora)
    grupos = {g for cls, g, _ in fs if cls == "medio"}
    otros = {d for cls, _, d in fs if cls is None}
    if any(cls == "oficial" for cls, _, _ in fs) or len(grupos) >= 2:
        return 5
    if len(grupos) == 1:
        return 3 if otros else 2
    return 1


def senales_validas(c, S):
    """Los ids de `senales` que existen y de verdad casan con el candidato, y los que se quitan (con su motivo)."""
    por_id = {x["id"]: x for k in ("terminos", "hechos", "videos") for x in (S or {}).get(k, [])}
    texto = " ".join(str(c.get(k) or "") for k in ("titulo", "que_pasa", "angulo")) + " " + str((c.get("formato") or {}).get("tema") or "")
    ks, urls = AG.claves(texto), {str(x.get("url") or "") for x in c.get("fuentes") or [] if isinstance(x, dict)}
    buenas, quitadas = [], []
    c.setdefault("_senales", list(c.get("senales") or []))   # las que citó el explorador: puntuar() deja en `senales` solo las buenas
    for sid in dict.fromkeys(str(s) for s in c["_senales"]):
        x = por_id.get(sid)
        if not x:
            quitadas.append("%s no existe en senales.json" % sid)
        elif sid[0] in "gx" and not casa_termino(x["termino"], texto, x.get("contexto")):
            quitadas.append("%s «%s» no casa con el candidato" % (sid, x["termino"]))
        elif sid[0] in "gx" and una_palabra(x["termino"]) and x.get("contexto") and not set(x["contexto"]) & fichas(texto):
            quitadas.append("%s «%s» hoy habla de otra cosa en la prensa (%s)" % (sid, x["termino"], ", ".join(x["contexto"][:4])))
        elif sid[0] == "h" and not (len(ks & set(x["claves"])) >= 2 or urls & {e["url"] for e in x["enlaces"]}):
            quitadas.append("%s no casa con el candidato" % sid)
        elif sid[0] == "t" and len(ks & AG.claves(x["texto"])) < 2:
            quitadas.append("%s no casa con el candidato" % sid)
        else:
            buenas.append(sid)
    return buenas, quitadas, por_id


def fuerza_de(terminos):
    """(0–100, texto): qué tan fuerte es la demanda según los términos de Google y de X que contaron. X: la posición en
    la lista (1 → 100, 30 → 13) si es de Guatemala; Google: el tráfico (100 → 40, 1,000 → 60, 10,000 → 80). Solo ordena
    empates y se muestra: no entra en la puntuación."""
    f, partes = 0, []
    for t in terminos:
        if str(t.get("id", "")).startswith("x"):
            if t.get("de_guatemala") and isinstance(t.get("pos"), int):
                f = max(f, max(10, 103 - 3 * t["pos"]))
                partes.append((t["pos"], "n.º %d en X%s" % (t["pos"], ", %s publicaciones" % format(t["publicaciones"], ",") if t.get("publicaciones") else "")))
        else:
            n = numero(t.get("trafico")) or 0
            if n:
                f = max(f, min(100, int(round(20 * math.log10(max(10, n))))))
                partes.append((50, "%s búsquedas en Google" % str(t.get("trafico")).strip()))
    return min(100, f), " · ".join(x for _, x in sorted(partes)[:2])


def tendencia(c, buenas, por_id, ahora, cov=None):
    """La parte «tendencia» (1–5) y de dónde sale cada punto. `cov` = cobertura() sobre los titulares crudos."""
    v, donde = 1, []
    # una palabra suelta de la que la prensa no dice nada hoy no se sabe de qué habla: suma la mitad
    floja = lambda t: "contexto" in t and not t["contexto"] and una_palabra(t["termino"])   # noqa: E731
    suelta = " · palabra suelta sin contexto: +1"
    g = sorted((por_id[s] for s in buenas if s[0] == "g"), key=floja)
    if g:
        v += 1 if floja(g[0]) else 2
        donde.append("Google Trends «%s»%s%s" % (g[0]["termino"], " (%s)" % g[0]["trafico"] if g[0].get("trafico") else "", suelta if floja(g[0]) else ""))
    x = sorted((por_id[s] for s in buenas if s[0] == "x"), key=floja)
    if any(t["de_guatemala"] for t in x):
        t = next(t for t in x if t["de_guatemala"])
        v += 1 if floja(t) else 2
        donde.append("X «%s» (tendencia en Guatemala%s)%s" % (t["termino"], ", %s publicaciones" % format(t["publicaciones"], ",") if t.get("publicaciones") else "",
                                                           suelta if floja(t) else ""))
    elif x:
        v += 1
        donde.append("X «%s» (%s)" % (x[0]["termino"], x[0]["linea"] or "tendencia"))
    hs = [por_id[s] for s in buenas if s[0] == "h"]
    propias = fuentes_que_cuentan(c, ahora)
    grupos = max([len(h["grupos"]) for h in hs] + [len({gr for cls, gr, _ in propias if cls}), len((cov or {}).get("grupos") or [])])
    dominios = max([len(h["dominios"]) for h in hs] + [len({d for _, _, d in propias}), len((cov or {}).get("dominios") or [])])
    if grupos >= 3:
        v += 2
        donde.append("%d grupos de medios en %d h" % (grupos, TITULAR_MAX_H))
    elif grupos == 2 or dominios >= 4:
        v += 1
        donde.append("%d grupos de medios (%d dominios)" % (grupos, dominios))
    t = [por_id[s] for s in buenas if s[0] == "t" and por_id[s]["horas"] <= TIKTOK_PUNTUA_H and por_id[s]["likes"] >= TIKTOK_LIKES]
    if t:
        v += 1
        donde.append("TikTok: %s «me gusta» en %g h" % (format(t[0]["likes"], ","), t[0]["horas"]))
    return min(5, v), donde, any(h["ultima_hora"] for h in hs)


def relojes_por_clave(memdir):
    """{clave de RELOJ_DE: [(fecha, minutos_pieza, id de la pieza)]}: el reloj hasta la entrega de cada pieza medida en
    memoria/costos.json (una vez por pieza: su `minutos_pieza` más alto), de la más vieja a la más nueva."""
    modos = {x.get("id"): x.get("modo") for x in (leer(os.path.join(memdir, "videos3d.json"), {}) or {}).get("videos3d", [])}
    piezas = {}
    for c in (leer(os.path.join(memdir, "costos.json"), {}) or {}).get("costos", []):
        m, pz, f = c.get("minutos_pieza"), c.get("pieza"), c.get("flujo")
        if not pz or not f or not isinstance(m, (int, float)) or isinstance(m, bool) or m <= 0:
            continue
        clave = "video3d:%s" % modos[pz] if f == "video3d" and modos.get(pz) else f
        x = piezas.setdefault(pz, {"clave": clave, "min": 0.0, "fecha": ""})
        x["min"], x["fecha"] = max(x["min"], float(m)), max(x["fecha"], str(c.get("fecha") or ""))
    out = {}
    for pz, x in piezas.items():
        out.setdefault(x["clave"], []).append((x["fecha"], x["min"], pz))
    return {k: sorted(v) for k, v in out.items()}


def cuartil_alto(vals):
    """El valor que 1 de cada 4 supera (percentil 75 por posición)."""
    v = sorted(vals)
    return v[min(len(v) - 1, int(len(v) * 0.75))]


def clave_reloj(c):
    """La clave de relojes() de una opción: su flujo, salvo un express A MEDIDA, que tiene el suyo (RELOJ_MEDIDA)."""
    f = c["formato"]
    return RELOJ_MEDIDA if f.get("flujo") == "express" and f.get("a_medida") else f["flujo"]


def reloj_a_medida(memdir, por=None):
    """El reloj de un /noticia-express a medida → {"min", "p75", "n", "origen"}, como los de relojes()."""
    v3 = {x.get("id"): x for x in (leer(os.path.join(memdir, "videos3d.json"), {}) or {}).get("videos3d", [])}
    por = por if por is not None else relojes_por_clave(memdir)
    todas = sorted(x for k, v in por.items() if k == "video3d" or k.startswith("video3d:") for x in v)
    a_medida = lambda pz: bool(((v3.get(pz) or {}).get("evento") or {}).get("a_medida"))   # noqa: E731
    corto = lambda pz: 0 < float((v3.get(pz) or {}).get("duracion_s") or 0) <= EXPRESS_MEDIDA_S   # noqa: E731
    propios = [m for _, m, pz in todas if a_medida(pz)][-RELOJ_ULTIMAS:]
    # un express DE PLANTILLA no cuenta: no diseña ni construye (su reloj es el de «express»)
    cortos = [m for _, m, pz in todas if corto(pz) and ((v3.get(pz) or {}).get("modo") != "express" or a_medida(pz))][-RELOJ_ULTIMAS:]
    for vals, origen in ((propios, "los últimos %d a medida"), (cortos, "los últimos %%d videos 3D de ≤ %d s" % EXPRESS_MEDIDA_S)):
        if len(vals) >= RELOJ_MIN_N:
            return {"min": int(round(mediana(vals))), "p75": int(round(cuartil_alto(vals))), "n": len(vals), "origen": origen % len(vals)}
    return {"min": EXPRESS_MEDIDA_MIN, "p75": None, "n": len(propios), "origen": "estimado" + (", %d medido(s)" % len(propios) if propios else "")}


def relojes(memdir, med=None):
    """{flujo de FLUJOS: {"min", "p75", "n", "origen"}}: cuánto pasa de verdad hasta la entrega. Con ≥ RELOJ_MIN_N piezas
    medidas, la mediana y el cuartil alto del reloj de las últimas RELOJ_ULTIMAS; con menos, el estimado de agenda.py (o
    EXPRESS_MIN) y p75 = None."""
    med, por = med or AG.medidas(memdir), relojes_por_clave(memdir)
    out = {}
    for flujo, (_, formato) in FLUJOS.items():
        vals = [m for _, m, _ in por.get(RELOJ_DE[flujo], [])][-RELOJ_ULTIMAS:]
        if len(vals) >= RELOJ_MIN_N:
            out[flujo] = {"min": int(round(mediana(vals))), "p75": int(round(cuartil_alto(vals))), "n": len(vals),
                          "origen": "los últimos %d medidos" % len(vals)}
        else:
            fijo = (med.get(formato) or {}).get("minutos", (EXPRESS_MIN, ""))[0] if formato else EXPRESS_MIN
            out[flujo] = {"min": int(fijo), "p75": None, "n": len(vals), "origen": "estimado" + (", %d medido(s)" % len(vals) if vals else "")}
    out[RELOJ_MEDIDA] = reloj_a_medida(memdir, por)
    return out


def ventana(c, rel, corrida=None):
    """Cuántas veces cabe la producción en la vida de la tendencia: vida_h, o lo que falta para el límite si hay pico."""
    vida_min = horas_entre(corrida, marcas_crudas(c, corrida)[1]) * 60.0 if corrida and c.get("pico") else c["vida_h"] * 60.0
    veces = vida_min / max(1, rel[clave_reloj(c)]["min"])
    return next((p for n, p in VENTANA if veces >= n), 1)


def piso(d):
    """Redondea un momento hacia abajo a REDONDEO_MIN minutos."""
    return d.replace(minute=d.minute - d.minute % REDONDEO_MIN, second=0, microsecond=0)


def marcas(c, corrida):
    """(mejor_antes, limite) de una opción. límite = corrida + vida_h, o el pico si cae después; mejor antes de = el
    primer tercio de esa vida, o el pico si es futuro y cae antes."""
    mejor, limite = marcas_crudas(c, corrida)
    return piso(mejor), piso(limite)


def marcas_crudas(c, corrida):
    """Las marcas sin redondear. Lo que VIENE (frente `viene` con pico futuro) se mide contra el pico: el límite es el pico
    y lo mejor es salir un día antes (o, si falta menos de día y medio, en el primer tercio de lo que falta)."""
    pico = momento(c.get("pico"))
    if c.get("frente") == "viene" and pico and pico > corrida:
        return max(corrida + (pico - corrida) / MEJOR_ENTRE, pico - datetime.timedelta(hours=24)), pico
    limite = corrida + datetime.timedelta(hours=float(c["vida_h"]))
    mejor = corrida + datetime.timedelta(hours=float(c["vida_h"]) / MEJOR_ENTRE)
    if pico and pico > corrida:
        limite, mejor = max(limite, pico), min(mejor, pico)
    return mejor, limite


def dur(minutos):
    """«45 min» · «2 h 53» · «3 h» · «2 d 5 h»."""
    m = int(round(max(0, minutos)))
    if m < 60:
        return "%d min" % m
    if m < 48 * 60:
        return "%d h%s" % (m // 60, " %02d" % (m % 60) if m % 60 else "")
    return "%d d%s" % (m // 1440, " %d h" % (m % 1440 // 60) if m % 1440 // 60 else "")


DIAS_CORTOS = ("lun", "mar", "mié", "jue", "vie", "sáb", "dom")


def a_las(d, ahora):
    """«14:30» si es hoy · «mañana 09:00» · «jue 17, 20:00»."""
    dias = (d.date() - ahora.date()).days
    if dias == 0:
        return d.strftime("%H:%M")
    if dias == 1:
        return "mañana " + d.strftime("%H:%M")
    return "%s %d, %s" % (DIAS_CORTOS[d.weekday()], d.day, d.strftime("%H:%M"))


def linea_reloj(t, ahora, corrida=None, rel=None):
    """La línea `reloj:` de una opción contra la hora en que se imprime: en cuánto tiene que estar lista para que
    funcione, cuánto toma hoy su formato y si llega arrancando ya. Una tendencia de una corrida de antes no trae reloj:
    con `corrida` y `rel` (relojes()) sale de su hora y su vida_h; sin eso, None."""
    r = t.get("reloj") or {}
    if not r and corrida and rel:
        mejor, limite = marcas_de(t, corrida)
        x = rel[clave_reloj(t)]
        r = {"mejor_antes": mejor.strftime("%Y-%m-%dT%H:%M"), "limite": limite.strftime("%Y-%m-%dT%H:%M"), "minutos": x["min"], "p75": x["p75"], "origen": x["origen"]} if mejor else {}
    mejor, limite = momento(r.get("mejor_antes")), momento(r.get("limite"))
    if not mejor or not limite or not isinstance(r.get("minutos"), int):
        return None
    if ahora >= limite:
        return "venció (%s): ya no vale como tendencia" % a_las(limite, ahora)
    cmd, toma = FLUJOS[t["formato"]["flujo"]][0] + (" a medida" if clave_reloj(t) == RELOJ_MEDIDA else ""), r["minutos"]
    sale = ahora + datetime.timedelta(minutes=toma)
    ritmo = "un %s te toma hoy ~%s (%s%s)" % (cmd, dur(toma), "1 de cada 4, más de %s; " % dur(r["p75"]) if r.get("p75") else "", r.get("origen") or "estimado")
    if ahora < mejor:
        meta = "listo en ≤ %s (mejor antes de: %s · límite: %s)" % (dur(horas_entre(ahora, mejor) * 60), a_las(mejor, ahora), a_las(limite, ahora))
    else:
        meta = "el mejor momento ya pasó (%s): listo en ≤ %s (límite: %s)" % (a_las(mejor, ahora), dur(horas_entre(ahora, limite) * 60), a_las(limite, ahora))
    if sale <= mejor:
        llega = "si arrancas ya sale ~%s ✓" % a_las(sale, ahora)
    elif sale <= limite:
        llega = "si arrancas ya sale ~%s △ entra antes del límite, pasado el mejor momento" % a_las(sale, ahora)
    else:
        llega = "si arrancas ya sale ~%s ✗ a este ritmo no llega: hay que bajarlo a ≤ %s" % (a_las(sale, ahora), dur(horas_entre(ahora, limite) * 60))
    return "%s · %s → %s" % (meta, ritmo, llega)


def total(partes, saturado):
    return max(0, int(round(sum((partes[k] - 1) / 4.0 * w for k, w in PESOS.items()))) - (PENA_SATURADO if saturado else 0))


AVISOS_DE_FUENTES = ("por confirmar", "cita no encontrada", "se vence en ~", "respaldo en titulares")   # y «N fuente(s) no abrieron»: se recalculan al arrastrar


def avisos_de_fuentes(c, v, ahora):
    """Lo que hay que saber de las fuentes de un candidato (o de una tendencia del registro) con `verificable` = v."""
    out, fs = [], [x for x in c.get("fuentes") or [] if isinstance(x, dict)]
    if v == RESPALDO and c.get("respaldos"):
        out.append("respaldo en titulares de %d grupo(s) (sin abrir): %s" % (len(c["respaldos"]), ", ".join(r["medio"] for r in c["respaldos"])))
    if v <= 3:
        viejas = len([x for x in fs if x.get("comprobada") is not False]) - len(fuentes_que_cuentan(c, ahora))
        out.append("por confirmar: falta 1 fuente oficial o un segundo grupo de medios sobre el hecho%s" % (
            " (%d fuente(s) son antecedentes de hace más de %d días o no traen fecha)" % (viejas, FUENTE_MAX_DIAS) if viejas else ""))
    if any(x.get("comprobada") is False for x in fs):
        out.append("cita no encontrada en la nota de %s: esa fuente no cuenta" % ", ".join(str(x.get("medio") or FW.dominio(str(x.get("url")))) for x in fs if x.get("comprobada") is False))
    if any("comprobada" in x and x["comprobada"] is None for x in fs):
        out.append("%d fuente(s) no abrieron: sin comprobar" % sum(1 for x in fs if "comprobada" in x and x["comprobada"] is None))
    return out


def puntuar(c, S, rel, sat, ahora, TF=None):
    buenas, quitadas, por_id = senales_validas(c, S)
    cov = cobertura(c, TF) if TF else None
    tv, donde, ultima = tendencia(c, buenas, por_id, ahora, cov)
    vv, c["respaldos"] = verificable_con_respaldo(c, ahora, TF)
    partes = {"tendencia": tv, "verificable": vv, "ventana": ventana(c, rel, ahora)}
    partes.update({k: c["puntaje"][k] for k in DEL_EXPLORADOR})
    saturado = sorted(k for k in claves_cand(c) if k in sat)
    avisos = []
    if ultima:
        avisos.append("ÚLTIMA HORA")
    if c.get("sensible"):
        avisos.append("⚠ sensible: %s" % (str(c.get("nota") or "víctimas o un caso abierto: sin morbo y sin culpar sin sentencia")[:140]))
    avisos += avisos_de_fuentes(c, partes["verificable"], ahora)
    if saturado:
        avisos.append("tema saturado en tu feed (%s: %s) · −%d" % (", ".join(saturado), ", ".join(sorted(set(sat[saturado[0]]))[:3]), PENA_SATURADO))
    avisos += c.get("_avisos", []) + ["señal quitada: %s" % q for q in quitadas]
    mejor, limite = marcas(c, ahora)
    r = rel[clave_reloj(c)]
    c.update({"senales": buenas, "partes": partes, "viral": total(partes, saturado), "donde": donde, "avisos": avisos, "saturado": bool(saturado),
              "cobertura": {k: cov[k] for k in ("n", "grupos", "dominios")} if cov else None,
              "reloj": {"mejor_antes": mejor.strftime("%Y-%m-%dT%H:%M"), "limite": limite.strftime("%Y-%m-%dT%H:%M"), "minutos": r["min"], "p75": r["p75"],
                        "n": r["n"], "origen": r["origen"]}})
    c["clase"], c["tiktok"] = clase_de(c, ahora), tiktok_de(c, S)
    c["fuerza"], c["fuerza_txt"] = fuerza_de([por_id[x] for x in buenas if x[0] in "gx" and not ("contexto" in por_id[x] and not por_id[x]["contexto"] and una_palabra(por_id[x]["termino"]))])
    return c


def gates(c, ahora, S, producidos, reg, express_ok):
    """TR2, TR4, TR5 y TR6 → (motivo del descarte | None, pieza que ya lo cubre | None). Puede cambiar express → express_historia."""
    f, cuando = c["formato"], momento(c["cuando"])
    edad_h = horas_entre(cuando, ahora)
    buenas, _, _ = senales_validas(c, S)
    viene, pico = c.get("frente") == "viene", momento(c.get("pico"))
    if viene and not (pico and ahora < pico <= ahora + datetime.timedelta(days=VIENE_DIAS, hours=24)):
        return "TR2 lo que viene necesita un pico futuro en los próximos %d días (pico: %s)" % (VIENE_DIAS, c.get("pico")), None
    if viene and f["flujo"].startswith("express"):
        return "TR6 lo que viene no es un express (el express es del día del hecho): propón la previa como video3d, historia o explica", None
    if edad_h > HECHO_MAX_DIAS * 24 and not buenas and not viene:
        return "TR2 el hecho es del %s (más de %d días) y no casa con ninguna señal viva" % (c["cuando"][:10], HECHO_MAX_DIAS), None
    if edad_h < -24:
        return "TR2 `cuando` está en el futuro (%s)" % c["cuando"], None
    ang = c.get("angulo_gt") if isinstance(c.get("angulo_gt"), dict) else {}
    if c.get("de_guatemala") is not True and not (len(str(ang.get("texto") or "").strip()) >= 12 and re.match(r"https?://", str(ang.get("url") or ""))):
        return "TR4 no es de Guatemala y no trae angulo_gt con su fuente", None
    m7 = tr7(c)
    if m7:
        return m7, None
    ks, del_id = claves_cand(c), AG.claves(str(c["id"]).replace("-", " "))
    for x in producidos:
        # el id dice de qué trata: «acatenango-…» no repite «la erupción del volcán de Fuego» aunque comparta «volcán» y «fuego»
        if AG.parecido(ks, set(x["claves"])) >= AG.UMBRAL_TEMA and del_id & set(x["claves"]):
            if f["flujo"].startswith("express") and edad_h <= EXPRESS_MAX_H:   # un hecho de hoy no repite una pieza de antes
                c.setdefault("_avisos", []).append("en tu canal ya está %s (%s): puede valer volver a subirlo junto a este" % (x["slug"], x["fecha"]))
                break
            return "TR5 ya producido: %s (%s)" % (x["slug"], x["fecha"]), x
    for corrida, t in tendencias_previas(reg):
        dias = (ahora.date() - AG.fecha(corrida["fecha"])).days
        igual = t["id"] == c["id"] or AG.parecido(ks, AG.claves(t["titulo"], t["id"])) >= AG.UMBRAL_TEMA
        if igual and t["estado"] == "producida":
            return "TR5 ya producida desde una tendencia (%s)" % (t.get("pieza") or corrida["fecha"]), None
        if igual and t["estado"] == "descartada" and dias <= DIAS_DESCARTADO:
            return "TR5 la descartaste el %s%s" % (corrida["fecha"], ": %s" % t["nota"] if t.get("nota") else ""), None
    f.pop("a_medida", None)   # lo decide el código, no el explorador
    if f["flujo"] == "express" and str(f.get("tipo") or "") not in express_ok:
        # sin plantilla admitida de su tipo, el express 3D se construye A MEDIDA (usuario, 2026-12-14: la plantilla es un
        # atajo, no un requisito). Lo único que pide de más es saber qué se ve; sin eso, el hecho se cuenta en 2D
        if len(str(f.get("idea_visual") or "").strip()) >= 15:
            f["a_medida"] = True
            c.setdefault("_cambios", []).append("express a medida: sin plantilla de «%s», el mundo se construye en la corrida (≤ 3 mundos)" % (f.get("tipo") or "sin tipo"))
        else:
            c.setdefault("_cambios", []).append("express sin plantilla de «%s» y sin idea_visual (qué se ve) → /noticia-express-historia" % (f.get("tipo") or "sin tipo"))
            f["flujo"] = "express_historia"
    if f["flujo"].startswith("express") and edad_h > EXPRESS_MAX_H:
        return "TR6 %s con un hecho de hace %d h (máximo %d): proponlo como video3d o historia" % (f["flujo"], edad_h, EXPRESS_MAX_H), None
    if f["flujo"] == "historia" and not (str(f.get("protagonista") or "").strip() and re.match(r"https?://", str(f.get("foto_url") or ""))):
        return "TR6 historia sin protagonista o sin foto candidata (foto_url)", None
    if f["flujo"] in ("video3d", "relieve") and len(str(f.get("idea_visual") or "").strip()) < 15:
        return "TR6 %s sin idea_visual (qué se ve moverse)" % f["flujo"], None
    if f["flujo"] == "video3d" and f.get("criterio") not in ("lugar", "mecanismo"):
        return "TR6 video3d sin criterio (lugar | mecanismo)", None
    return None, None


def sigue_desde(c, reg, ahora):
    """Día N de una tendencia propuesta en los últimos DIAS_SIGUE días que vuelve a salir (None si es nueva)."""
    ks, primera = claves_cand(c), None
    for corrida, t in tendencias_previas(reg):
        dias = (ahora.date() - AG.fecha(corrida["fecha"])).days
        if 1 <= dias <= (VIENE_DIAS + 3 if c.get("frente") == "viene" else DIAS_SIGUE) and t["estado"] == "propuesta" and (t["id"] == c["id"] or AG.parecido(ks, AG.claves(t["titulo"], t["id"])) >= AG.UMBRAL_TEMA):
            primera = max(primera or 0, dias)
    return primera + 1 if primera else None


def parecido_en_canal(c, inv, vistas):
    ks, out = claves_cand(c), []
    for x in inv:
        v = vistas.get((x["flujo"], x["id"]))
        if v and AG.parecido(ks, set(x["claves"])) >= 0.5 and len(ks & set(x["claves"])) >= 1:
            out.append({"slug": x["slug"], "flujo": x["flujo"], "vistas": v["vistas"], "por_dia": int(round(v["por_dia"]))})
    return sorted(out, key=lambda o: -o["vistas"])[:2]


def comando_de(c):
    return "%s %s" % (FLUJOS[c["formato"]["flujo"]][0], re.sub(r"\s+", " ", str(c["formato"]["tema"])).strip())


def clase_de(t, ahora):
    """tendencia | noticia | propio (ver el encabezado). Sale de lo que contó en `donde`: una señal de demanda (Google
    Trends, X, TikTok; no una palabra suelta sin contexto) → tendencia; si no, prensa, última hora o un hecho reciente →
    noticia; si no, tema propio. Sirve igual para un candidato, para una opción arrastrada y para una corrida de antes."""
    donde, avisos = t.get("donde") or [], t.get("avisos") or []
    if any(d.startswith(("Google Trends", "X «", "TikTok")) and "palabra suelta" not in d for d in donde):
        return "tendencia"
    cuando = momento(t.get("cuando"))
    if any("grupos de medios" in d for d in donde) or "ÚLTIMA HORA" in avisos or (cuando and ahora and -24 <= horas_entre(cuando, ahora) <= NOTICIA_H):
        return "noticia"
    return "propio"


def linea_senal(t, ahora, pulso=False):
    """«EN TENDENCIA · X «…»; 3 grupos de medios» · «NOTICIA, AÚN NO TENDENCIA · …» · «TEMA PROPIO · …»."""
    clase, donde = t.get("clase") or clase_de(t, ahora), "; ".join(t.get("donde") or [])
    if clase == "tendencia":
        return "%s · %s%s" % (CLASES[clase], donde, " · demanda: %s" % t["fuerza_txt"] if t.get("fuerza_txt") else "")
    if clase == "noticia":
        return "%s · %s · %s" % (CLASES[clase], donde or "un hecho de las últimas %d h" % NOTICIA_H,
                                 "el pulso no lee X ni TikTok: puede que ya lo sea" if pulso else "nadie lo busca ni lo habla todavía")
    return "%s · sin señal hoy: vale por el tema, no por el momento" % CLASES[clase]


def resumen(c, corrida_fecha):
    f = c["formato"]
    return {"id": c["id"], "titulo": c["titulo"].strip(), "frente": c["frente"], "que_pasa": c["que_pasa"].strip(), "cuando": c["cuando"],
            "angulo": c["angulo"].strip(), "gancho": c["gancho"].strip(),
            "formato": {k: f[k] for k in ("flujo", "tema", "razon", "idea_visual", "criterio", "protagonista", "foto_url", "tipo", "a_medida") if f.get(k)},
            "comando": comando_de(c), "viral": c["viral"], "partes": c["partes"], "razones": {k: str(c["razones"][k])[:160] for k in DEL_EXPLORADOR},
            "donde": c["donde"], "clase": c.get("clase"), "avisos": c["avisos"] + c.get("_cambios", []), "senales": c["senales"], "vida_h": c["vida_h"],
            "pico": c.get("pico") or None, "reloj": c["reloj"], "cobertura": c.get("cobertura"), "respaldos": c.get("respaldos") or [],
            "fuerza": c.get("fuerza") or 0, "fuerza_txt": c.get("fuerza_txt") or "", "tiktok": c.get("tiktok"),
            "fuentes": [{"medio": str(x.get("medio") or FW.dominio(str(x.get("url") or ""))), "url": x["url"], "fecha": str(x.get("fecha") or "")[:16],
                         "cita": re.sub(r"\s+", " ", str(x.get("cita") or "")).strip()[:200], **({"comprobada": x["comprobada"]} if "comprobada" in x else {})}
                        for x in c["fuentes"] if isinstance(x, dict) and re.match(r"https?://", str(x.get("url") or ""))][:6],
            "en_canal": c.get("en_canal", []), "sigue": c.get("sigue"), "estado": "propuesta", "pieza": None, "nota": None, "fecha": corrida_fecha,
            **({"angulo_poder": c["angulo_poder"]} if isinstance(c.get("angulo_poder"), dict) else {})}


def mismo_tema(a, b):
    """Dos opciones hablan de lo mismo: comparten dos nombres propios (el express del estado de sitio y la previa del voto)."""
    ta, tb = (a.get("titulo"), (a.get("formato") or {}).get("tema"), a.get("que_pasa")), (b.get("titulo"), (b.get("formato") or {}).get("tema"), b.get("que_pasa"))
    return nombres_en_comun(nombres(*ta), palabras(" ".join(str(x or "") for x in ta)), nombres(*tb), palabras(" ".join(str(x or "") for x in tb))) >= 2


def repartir(corrida):
    """(hoy, viene, en_produccion, producidas): las opciones LIBRES (propuestas que nadie está produciendo) de hoy y de
    lo que viene, y aparte lo que ya salió de esta lista."""
    T = corrida.get("tendencias") or []
    libres = [t for t in T if t["estado"] == "propuesta" and not t.get("en_produccion")]
    return ([t for t in libres if t["frente"] != "viene"], [t for t in libres if t["frente"] == "viene"],
            [t for t in T if t["estado"] == "propuesta" and t.get("en_produccion")], [t for t in T if t["estado"] == "producida"])


def etiquetas(corrida, n):
    """{id: etiqueta} de lo que se imprime: «1»…«N», «V1»…, «en producción», «ya producida»."""
    hoy, viene, en_prod, hechas = repartir(corrida)
    E = {t["id"]: str(i) for i, t in enumerate(hoy[:n], 1)}
    E.update({t["id"]: "V%d" % i for i, t in enumerate(viene[:VIENE_TOP], 1)})
    E.update({t["id"]: "en producción" for t in en_prod})
    E.update({t["id"]: "ya producida" for t in hechas})
    return E


def imprimir(corrida, n, ahora, rel=None):
    L = ["[trending] %s %s%s · %d opción(es) · la puntuación ordena opciones, no predice vistas (python3 scripts/trending.py calibrar)" % (
        corrida["fecha"], corrida["hora"], " · PULSO (sin X ni TikTok; base: %s)" % corrida.get("base") if corrida.get("tipo") == "pulso" else "",
        min(n, len(corrida["tendencias"])))]
    fl = corrida.get("fuentes_leidas") or {}
    if fl:
        L.append("  leído: Google Trends %s · %s titulares · X %s · TikTok %s · seguidores %s%s" % (
            fl.get("google_trends", "—"), fl.get("titulares", "—"), fl.get("x", "—"), fl.get("tiktok", "—"), fl.get("seguidores", "—"),
            " · feeds caídos: %s" % ", ".join(fl["feeds_caidos"]) if fl.get("feeds_caidos") else ""))
    hoy, viene, en_prod, hechas = repartir(corrida)   # lo producido y lo que está en producción no ocupan lugar
    E, por_id = etiquetas(corrida, n), {t["id"]: t for t in corrida["tendencias"]}
    L[0] = L[0].replace("· %d opción(es)" % min(n, len(corrida["tendencias"])), "· %d opción(es)%s" % (min(n, len(hoy)), " y %d que viene(n)" % min(VIENE_TOP, len(viene)) if viene else ""))
    cuenta = collections.Counter(t.get("clase") or clase_de(t, ahora) for t in hoy[:n])
    L.insert(1, "  de las %d: %s (noticia no es tendencia: en tendencia = la gente lo busca o lo habla)" % (
        min(n, len(hoy)), " · ".join("%d %s" % (cuenta[k], v.lower()) for k, v in CLASES.items() if cuenta[k]) or "ninguna"))
    for i, t in [(str(i), t) for i, t in enumerate(hoy[:n], 1)] + [("V%d" % i, t) for i, t in enumerate(viene[:VIENE_TOP], 1)]:
        p = t["partes"]
        if i == "V1":
            L += ["", "Lo que viene (tiene fecha: prepáralo antes de su pico):"]
        if i.startswith("V") and momento(t.get("pico")):
            falta = horas_entre(ahora, momento(t["pico"]))
            t = dict(t, titulo="%s · pico %s (%s)" % (t["titulo"], a_las(momento(t["pico"]), ahora), "ya pasó" if falta <= 0 else "faltan %s" % dur(falta * 60)))
        L += ["", "%s. [%d] %s%s%s%s" % (i, t["viral"], t["titulo"], " · %s%s" % (t["vivo"], " (antes %d)" % t["viral_antes"] if t.get("viral_antes") not in (None, t["viral"]) else "")
                                         if t.get("vivo") else " · nuevo en el pulso" if corrida.get("tipo") == "pulso" else "",
                                         " · sigue · día %d" % t["sigue"] if t.get("sigue") else "", ""),
              "   comando: %s" % t["comando"],
              "   qué pasa: %s (%s)" % (t["que_pasa"], t["cuando"].replace("T", " ")),
              "   ángulo: %s" % t["angulo"],
              "   gancho de trabajo: %s" % t["gancho"],
              "   señal: %s" % linea_senal(t, ahora, pulso=corrida.get("tipo") == "pulso" and not t.get("vivo")),
              "   puntaje: tendencia %d/5 · compartible %d/5 (%s) · sujeto %d/5 (%s) · encaje %d/5 (%s) · verificable %d/5 · ventana %d/5" % (
                  p["tendencia"], p["compartible"], t["razones"]["compartible"], p["sujeto"], t["razones"]["sujeto"], p["encaje"], t["razones"]["encaje"],
                  p["verificable"], p["ventana"])]
        lr = linea_reloj(t, ahora, corrida, rel) if t["estado"] == "propuesta" else None
        if lr:
            L.append("   reloj: %s" % lr)
        if t["avisos"]:
            L.append("   avisos: %s" % " · ".join(t["avisos"]))
        if linea_tiktok(t):
            L.append("   TikTok: %s" % linea_tiktok(t))
        pares = [(E[o], por_id[o]) for o in E if o != t["id"] and mismo_tema(t, por_id[o])]
        if pares:
            L.append("   mismo tema: %s" % " · ".join(("%s «%s»" % (e, o["titulo"][:50]) if e[0] in "V0123456789" else "%s: «%s»" % (e, o["titulo"][:50])) for e, o in pares))
        if t.get("en_canal"):
            L.append("   en tu canal: %s" % " · ".join("%s (%s) %s vistas" % (o["slug"], o["flujo"], format(o["vistas"], ",")) for o in t["en_canal"]))
        L.append("   fuentes: %s" % " · ".join("%s%s%s %s" % (x["medio"], " (%s)" % x["fecha"][:10] if x["fecha"] else "",
                                                             {True: " ✓ cita comprobada", False: " ✗ cita no encontrada"}.get(x.get("comprobada"), ""), x["url"]) for x in t["fuentes"][:3]))
    if hechas:
        L += ["", "Ya salieron de esta lista: %s" % " · ".join("«%s» → %s" % (t["titulo"][:60], t.get("pieza") or "producida") for t in hechas)]
    if en_prod:
        L += ["" if not hechas else None, "En producción: %s" % " · ".join("«%s» (%s)" % (t["titulo"][:60], (t["en_produccion"].get("trabajo") or "")) for t in en_prod)]
        L = [x for x in L if x is not None]
    if corrida.get("ya_lo_tienes"):
        L += ["", "Ya lo tienes (hoy se habla de esto y ya lo produjiste: volver a subirlo toma 0 min de producción):"]
        L += ["  · %s → %s (%s, %s)%s%s%s" % (y["titulo"], y["slug"], y["flujo"], y["fecha"], " · %s vistas" % format(y["vistas"], ",") if y.get("vistas") else "",
                                           " · %s" % y["publicado"] if y.get("publicado") else "", " · %s" % y["por"] if y.get("por") else "") for y in corrida["ya_lo_tienes"]]
    if corrida.get("sin_opcion"):
        L += ["", "Tendencias que nadie cubrió (señales fuertes sin ninguna opción):"]
        L += ["  · %s · %s · %s" % (x["titulo"], x["fuerza"], "motivo: %s" % x["motivo"] if x.get("motivo") else
                                    "SIN MOTIVO: nadie la miró" + (" → repesca" if x.get("repesca") else "")) for x in corrida["sin_opcion"]]
        rp = [x for x in corrida["sin_opcion"] if x.get("repesca")][:REPESCA_MAX]
        if rp:
            L.append("  REPESCA: lanza UN ideas-explorador con frente `repesca` y estas señales: %s (escribe tendencias_repesca.json) y vuelve a importar"
                     % "; ".join("%s (%s)" % (", ".join(x["senales"]), x["titulo"][:50]) for x in rp))
    if corrida.get("descartadas"):
        L += ["", "Descartadas:"] + ["  · %s: %s" % (d["titulo"] or d["id"], d["motivo"]) for d in corrida["descartadas"]]
    print("\n".join(L))


def cmd_importar(a):
    d = os.path.abspath(a.dir)
    archivos = sorted(glob.glob(os.path.join(d, "tendencias_*.json")))
    P = leer(os.path.join(d, "pulso.json")) if a.pulso else None
    if a.pulso and not P:
        print("[trending] --pulso sin %s/pulso.json: corre primero `pulso --dir`" % a.dir, file=sys.stderr)
        return 2
    if not archivos and not a.pulso:
        print("[trending] no hay tendencias_*.json en %s" % a.dir, file=sys.stderr)
        return 2
    S = leer(os.path.join(d, "senales.json"), {}) or {}
    ahora = momento(S.get("ahora")) if S.get("ahora") and not a.ahora else ahora_de(a)
    reg = leer(a.registro) or json.loads(json.dumps(VACIO))
    inv, vistas, rel = AG.inventario(a.memoria), vistas_por_pieza(a.memoria), relojes(a.memoria)
    producidos = piezas_recientes(a.memoria, ahora, DIAS_PRODUCIDO)
    sat, express_ok = claves_saturadas(a.memoria, ahora), tipos_express()
    TF = con_fichas(titulares_de(d))
    m = re.match(r"(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})\d{2}$", os.path.basename(d))
    cid = "%s-%s%s" % (m.group(1), m.group(2), m.group(3)) if m else ahora.strftime("%Y-%m-%d-%H%M")
    reg["corridas"] = [c for c in reg["corridas"] if c["id"] != cid]   # importar dos veces la misma carpeta reemplaza la corrida
    buenos, descartadas, ya, descartes = [], [], [], []
    for p in archivos:
        try:
            lote = leer(p)
        except ValueError as e:
            descartadas.append({"id": os.path.basename(p), "titulo": "", "motivo": "TR1 el archivo no es JSON: %s" % e})
            continue
        descartes += [dict(x, frente=(lote or {}).get("frente")) for x in (lote or {}).get("descartes") or [] if isinstance(x, dict)]
        for c in (lote or {}).get("tendencias", []):
            if isinstance(c, dict) and not c.get("frente") and (lote or {}).get("frente") in FRENTES:
                c["frente"] = lote["frente"]
            F = validar_candidato(c)
            if F:
                descartadas.append({"id": str((c or {}).get("id") if isinstance(c, dict) else "?"), "titulo": str((c or {}).get("titulo") or "") if isinstance(c, dict) else "",
                                    "motivo": "TR1 " + "; ".join(F[:4])})
                continue
            motivo, pieza = gates(c, ahora, S, producidos, reg, express_ok)
            if pieza:
                v = vistas.get((pieza["flujo"], pieza["id"]))
                ya.append({"titulo": c["titulo"], "slug": pieza["slug"], "flujo": pieza["flujo"], "fecha": pieza["fecha"], "vistas": v["vistas"] if v else None})
            elif motivo:
                descartadas.append({"id": c["id"], "titulo": c["titulo"], "motivo": motivo})
            else:
                buenos.append(puntuar(c, S, rel, sat, ahora, TF))
    orden = lambda c: (-c["viral"], -(c.get("fuerza") or 0), -c["partes"]["tendencia"], -c["partes"]["verificable"], c["id"])   # noqa: E731  (la fuerza solo desempata)
    unicos = []
    for c in sorted(buenos, key=orden):
        igual = next((u for u in unicos if u["id"] == c["id"] or AG.parecido(claves_cand(u), claves_cand(c)) >= AG.UMBRAL_TEMA), None)
        if not igual:
            unicos.append(c)
            continue
        urls = {x.get("url") for x in igual["fuentes"]}
        igual["fuentes"] += [x for x in c["fuentes"] if isinstance(x, dict) and x.get("url") not in urls]
        igual["_senales"] = list(dict.fromkeys(igual["_senales"] + c["_senales"]))
        puntuar(igual, S, rel, sat, ahora, TF)   # con las fuentes y las señales de los dos puede subir
        descartadas.append({"id": c["id"], "titulo": c["titulo"], "motivo": "repetida entre exploradores: queda «%s» (%s)" % (igual["titulo"][:60], igual["frente"])})
    unicos.sort(key=orden)
    if not a.sin_comprobar and (a.paginas or not SIN_RED):   # las citas de las que quedan arriba se buscan en su página
        arriba = [c for c in unicos if c["frente"] != "viene"][:GUARDADAS] + [c for c in unicos if c["frente"] == "viene"][:VIENE_GUARDADAS]
        if comprobar_fuentes(arriba, d, a.paginas):
            for c in arriba:
                puntuar(c, S, rel, sat, ahora, TF)
            unicos.sort(key=orden)
    for c in unicos:
        c["en_canal"], c["sigue"] = parecido_en_canal(c, inv, vistas), sigue_desde(c, reg, ahora)
    ya = ya_lo_tienes(ya, S, TF, inv, vistas, publicado_de(a.memoria), ahora.date())
    corrida = {"id": cid, "tipo": "pulso" if a.pulso else "completa", "dir": os.path.relpath(d, RAIZ) if d.startswith(RAIZ + os.sep) else d,
               "fecha": ahora.strftime("%Y-%m-%d"), "hora": ahora.strftime("%H:%M"), "fuentes_leidas": S.get("fuentes_leidas") or {},
               "tendencias": [resumen(c, ahora.strftime("%Y-%m-%d")) for c in unicos], "ya_lo_tienes": ya, "descartadas": descartadas}
    if not a.pulso:   # lo propuesto en estos días que sigue vivo y nadie repitió entra con su puntuación al día
        corrida["tendencias"] += arrastrar(reg, unicos, ahora, S, TF, rel, cid, d, a.paginas, comprobar=not a.sin_comprobar and bool(a.paginas or not SIN_RED))
        corrida["tendencias"].sort(key=orden)
    if not a.pulso:   # lo fuerte que nadie cubrió, con su motivo si alguien lo dio; lo que no tiene motivo pide repesca
        corrida["sin_opcion"] = senales_sin_opcion(S, corrida["tendencias"], descartadas, ya, descartes,
                                                   hubo_repesca=os.path.exists(os.path.join(d, "tendencias_repesca.json")))
    if a.pulso:   # las opciones de la corrida base que siguen vivas entran con su puntuación al día
        corrida["base"] = P.get("base")
        for o in P.get("opciones") or []:
            if o["vivo"] == "venció":
                descartadas.append({"id": o["id"], "titulo": o["titulo"], "motivo": "venció: su límite era %s" % o["reloj"]["limite"].replace("T", " ")})
            elif not any(t["id"] == o["id"] or AG.parecido(AG.claves(t["titulo"], t["id"]), AG.claves(o["titulo"], o["id"])) >= AG.UMBRAL_TEMA for t in corrida["tendencias"]):
                corrida["tendencias"].append(o)
        corrida["tendencias"].sort(key=orden)
    hoy, viene = [t for t in corrida["tendencias"] if t["frente"] != "viene"][:GUARDADAS], [t for t in corrida["tendencias"] if t["frente"] == "viene"][:VIENE_GUARDADAS]
    for i, t in enumerate(hoy, 1):
        t["puesto"] = i
    for i, t in enumerate(viene, 1):
        t["puesto"] = "V%d" % i
    corrida["tendencias"] = hoy + viene
    reg["corridas"].append(corrida)
    reg["corridas"].sort(key=lambda c: c["id"])
    F = validar(reg)
    if F:
        print("\n".join("FALLA %s" % x for x in F), file=sys.stderr)
        return 1
    if not a.dry_run:
        escribir(a.registro, reg)
    if a.pulso:
        print(texto_pulso(P, momento(P["ahora"]), solo_cambios=True))
        print()
    imprimir(corrida, a.top, ahora_de(a))
    if not corrida["tendencias"]:
        print("[trending] ningún candidato pasó TR1–TR6", file=sys.stderr)
        return 1
    return 0


def titulares_de(d):
    """Todos los titulares de una corrida: los de los feeds y los del contexto de las tendencias de X (titulares.json)."""
    T = leer(os.path.join(d, "titulares.json"), {}) or {}
    return (T.get("titulares") or []) + [t for ts in (T.get("contexto") or {}).values() for t in ts]


def tendencia_de_registro(t, S, TF):
    """La parte «tendencia» (1–5) de una tendencia ya guardada frente a las señales de ahora, sin ids: los términos de
    Google y de X que la nombran (uno de una sola palabra solo si su contexto la toca), la cobertura por titulares y
    TikTok. → (valor, de dónde sale, cobertura)"""
    texto = " ".join(str(t.get(k) or "") for k in ("titulo", "que_pasa", "angulo")) + " " + str((t.get("formato") or {}).get("tema") or "")
    fk, ks = fichas(texto), AG.claves(texto)
    casan = [x for x in (S or {}).get("terminos", []) if casa_termino(x["termino"], texto, x.get("contexto"))
             and (not una_palabra(x["termino"]) or set(x.get("contexto") or []) & fk)]
    v, donde = 1, []
    g = [x for x in casan if x["id"].startswith("g")]
    if g:
        v += 2
        donde.append("Google Trends «%s»%s" % (g[0]["termino"], " (%s)" % g[0]["trafico"] if g[0].get("trafico") else ""))
    x = [x for x in casan if x["id"].startswith("x")]
    xg = [y for y in x if y.get("de_guatemala")]
    if xg:
        v += 2
        donde.append("X «%s» (tendencia en Guatemala%s)" % (xg[0]["termino"], ", %s publicaciones" % format(xg[0]["publicaciones"], ",") if xg[0].get("publicaciones") else ""))
    elif x:
        v += 1
        donde.append("X «%s» (%s)" % (x[0]["termino"], x[0].get("linea") or "tendencia"))
    cov = cobertura(t, TF)
    if len(cov["grupos"]) >= 3:
        v += 2
        donde.append("%d grupos de medios en %d h" % (len(cov["grupos"]), TITULAR_MAX_H))
    elif len(cov["grupos"]) == 2 or len(cov["dominios"]) >= 4:
        v += 1
        donde.append("%d grupos de medios (%d dominios)" % (len(cov["grupos"]), len(cov["dominios"])))
    tk = [w for w in (S or {}).get("videos", []) if w["horas"] <= TIKTOK_PUNTUA_H and w["likes"] >= TIKTOK_LIKES and len(ks & AG.claves(w["texto"])) >= 2]
    if tk:
        v += 1
        donde.append("TikTok: %s «me gusta» en %g h" % (format(tk[0]["likes"], ","), tk[0]["horas"]))
    return min(5, v), donde, cov, fuerza_de(casan)


def arrastrar(reg, actuales, ahora, S, TF, rel, cid, d=None, paginas=None, comprobar=False):
    """Las propuestas de los últimos DIAS_SIGUE días (lo que viene, hasta su pico) que no han vencido y que ningún
    candidato de esta corrida repite, con la tendencia y la ventana al día. Si esta corrida no leyó X, la tendencia no
    baja de la que tenía (no se le puede quitar lo que no se volvió a mirar)."""
    out, vistos = [], set()
    leyo_x = any(x["id"].startswith("x") for x in (S or {}).get("terminos", []))
    for c, t in tendencias_previas(reg):
        if t["id"] in vistos or c["id"] == cid:
            continue
        vistos.add(t["id"])
        dias = (ahora.date() - AG.fecha(c["fecha"])).days
        mejor, limite = marcas_de(t, c)
        if t["estado"] != "propuesta" or not limite or ahora >= limite or not 0 <= dias <= (VIENE_DIAS + 3 if t.get("frente") == "viene" else DIAS_SIGUE):
            continue
        if tr7(t):   # lo de deporte propuesto antes de TR7 (o sin su ángulo de poder) no se arrastra
            continue
        ks = AG.claves(t["titulo"], t["id"], (t.get("formato") or {}).get("tema"))
        if any(a["id"] == t["id"] or AG.parecido(claves_cand(a), ks) >= AG.UMBRAL_TEMA for a in actuales):
            continue
        tv, donde, cov, (fz, fz_txt) = tendencia_de_registro(t, S, TF)
        t = json.loads(json.dumps(t))   # una copia: lo que se anote aquí no toca la corrida de antes
        partes, saturado, r = dict(t["partes"]), t["viral"] != total(t["partes"], False), rel[clave_reloj(t)]
        if comprobar and d:   # sus citas también se buscan en la página (una vez: quedan anotadas en la fuente)
            comprobar_fuentes([t], d, paginas)
        partes["verificable"], t["respaldos"] = verificable_con_respaldo(t, ahora, TF)
        t["avisos"] = [x for x in t.get("avisos") or [] if not x.startswith(AVISOS_DE_FUENTES) and "no abrieron: sin comprobar" not in x] + avisos_de_fuentes(t, partes["verificable"], ahora)
        partes["tendencia"] = tv if leyo_x else max(tv, partes["tendencia"])
        veces = horas_entre(ahora, limite) * 60.0 / max(1, r["min"])
        partes["ventana"] = next((p for n, p in VENTANA if veces >= n), 1)
        t["donde"] = donde if leyo_x else (donde or t.get("donde") or [])   # con X leído, lo que no volvió a casar ya no se enseña
        if leyo_x or fz >= (t.get("fuerza") or 0):
            t["fuerza"], t["fuerza_txt"] = fz, fz_txt
        t["tiktok"] = tiktok_de(t, S) or t.get("tiktok")
        out.append(dict(t, partes=partes, viral=total(partes, saturado), viral_antes=t["viral"], clase=clase_de(t, ahora),
                        cobertura={k: cov[k] for k in ("n", "grupos", "dominios")}, vivo="sigue de las %s" % c["hora"] if dias == 0 else None,
                        sigue=(t.get("sigue") or 1) + dias if dias >= 1 else t.get("sigue"),
                        reloj={"mejor_antes": mejor.strftime("%Y-%m-%dT%H:%M"), "limite": limite.strftime("%Y-%m-%dT%H:%M"), "minutos": r["min"], "p75": r["p75"],
                               "n": r["n"], "origen": r["origen"]}))
    return out


# ---------- el pulso ----------
def dir_de(corrida):
    """La carpeta de una corrida: la que guardó, o (corridas de antes) la de sesiones/_trending que empieza por su id."""
    if corrida.get("dir"):
        d = corrida["dir"] if os.path.isabs(corrida["dir"]) else os.path.join(RAIZ, corrida["dir"])
        return d if os.path.isdir(d) else None
    cands = sorted(glob.glob(os.path.join(RAIZ, "sesiones", "_trending", corrida["id"] + "*")))
    return cands[0] if cands else None


def senal_hecho(h):
    """La señal de un hecho de la prensa sin candidato todavía: (puntos sobre SENAL_MAX, tendencia 1–5, verificable 1–5).
    Es la parte que pone el código, con las mismas reglas de la puntuación; X y TikTok no se leen en el pulso."""
    tv = 1 + (2 if any(str(t).startswith("g") for t in h.get("terminos") or []) else 0)
    tv += 2 if len(h["grupos"]) >= 3 else 1 if len(h["grupos"]) == 2 or len(h["dominios"]) >= 4 else 0
    vv = 5 if h.get("oficial") or len(h["grupos"]) >= 2 else 3 if len(h["grupos"]) == 1 and len(h["dominios"]) >= 2 else 2 if len(h["grupos"]) == 1 else 1
    return int(round((tv - 1) / 4.0 * PESOS["tendencia"] + (vv - 1) / 4.0 * PESOS["verificable"])), tv, vv


def texto_pulso(P, ahora, solo_cambios=False):
    L = ["[trending] PULSO · %s · frente a la corrida de las %s%s · sin X ni TikTok: la tendencia sale de Google Trends y la prensa" % (
        P["ahora"].replace("T", " "), P.get("base_hora") or "—", "" if P.get("base") else " (hoy no hay corrida completa: todo cuenta como nuevo)")]
    L += ["", "NOTICIAS NUEVAS desde las %s (todavía no se sabe si son tendencia: el pulso no lee X ni TikTok; «YA SE BUSCA» = está en Google Trends). "
              "Señal: lo que pone el código, sobre %d; el candidato y su puntuación de 0–100 salen de aquí:" % (P.get("base_hora") or "00:00", SENAL_MAX)]
    L += ["  %s [%d/%d] %s · %d grupo(s), %d dominio(s)%s%s\n      %s" % (
        h["id"], h["senal"], SENAL_MAX, h["titulo"][:110], len(h["grupos"]), len(h["dominios"]), " · ÚLTIMA HORA" if h["ultima_hora"] else "",
        " · YA SE BUSCA (casa con %s)" % ", ".join(h["terminos"]) if h.get("terminos") else "",
        " · ".join(e["medio"] if "news.google.com" in e["url"] else "%s %s (%s)" % (e["medio"], e["url"], e["fecha"][11:]) for e in h["enlaces"][:3])) for h in P["nuevos"]] or ["  nada nuevo con señal"]
    if P.get("sueltos"):
        L.append("  … y %d hecho(s) más de un solo medio, sin búsquedas (están en senales.txt)" % P["sueltos"])
    if P["subieron"]:
        L += ["", "SUBIÓ (más medios que en la mañana):"]
        L += ["  %s [%d/%d] %s · de %d a %d grupo(s)" % (h["id"], h["senal"], SENAL_MAX, h["titulo"][:110], h["grupos_antes"], len(h["grupos"])) for h in P["subieron"]]
    if P.get("terminos_nuevos"):
        L += ["", "GOOGLE TRENDS · términos nuevos: %s" % " · ".join("«%s»%s" % (t["termino"], " (%s)" % t["trafico"] if t.get("trafico") else "") for t in P["terminos_nuevos"])]
    if not solo_cambios:
        L += ["", "LAS OPCIONES DE LA CORRIDA BASE, AL DÍA:"]
        for o in sorted(P["opciones"], key=lambda o: -o["viral"]):
            lr = linea_reloj(o, ahora)
            L += ["  [%d%s] %s · %s%s · %s%s\n      %s%s" % (o["viral"], " ← %d" % o["viral_antes"] if o["viral_antes"] != o["viral"] else "",
                                                      CLASES.get(o.get("clase"), "").lower() or "sin clase", o["titulo"][:90],
                                                 " · viene (pico %s)" % a_las(momento(o["pico"]), ahora) if o.get("frente") == "viene" and momento(o.get("pico")) else "", o["vivo"],
                                               " · en producción" if o.get("en_produccion") else "", o["comando"], "\n      reloj: %s" % lr if lr else "")]
        if not P["opciones"]:
            L.append("  (ninguna propuesta en la corrida base)")
    return "\n".join(L)


def cmd_pulso(a):
    if a.bajar:
        a.dir = os.path.join(RAIZ, "sesiones", "_trending", datetime.datetime.now(ZONA).strftime("%Y-%m-%d-%H%M%S"))
        cod = cmd_senales(argparse.Namespace(dir=a.dir, fundir=False, refrescar=False, feeds_dir=None, ahora=a.ahora))
        if cod:
            return cod
        print()
    if not a.dir:
        print("[trending] pulso: falta --dir DIR (donde `senales` bajó los feeds) o --bajar", file=sys.stderr)
        return 2
    d = os.path.abspath(a.dir)
    S = leer(os.path.join(d, "senales.json"))
    if not S:
        print("[trending] falta %s/senales.json: corre primero `senales --dir %s`" % (a.dir, a.dir), file=sys.stderr)
        return 2
    ahora = momento(S["ahora"]) if not a.ahora else ahora_de(a)
    reg, rel = leer(a.registro, VACIO), relojes(a.memoria)
    base = next((c for c in reversed(reg.get("corridas", [])) if c.get("tipo", "completa") != "pulso" and c["fecha"] == ahora.strftime("%Y-%m-%d")
                 and momento("%sT%s" % (c["fecha"], c["hora"])) < ahora), None)
    bdir = os.path.abspath(a.base) if a.base else dir_de(base) if base else None
    SB = (leer(os.path.join(bdir, "senales.json")) if bdir else None) or {}
    t0 = momento("%sT%s" % (base["fecha"], base["hora"])) if base else momento(ahora.strftime("%Y-%m-%dT00:00"))
    hb = SB.get("hechos") or []
    TF, TFB = con_fichas(titulares_de(d)), con_fichas(titulares_de(bdir)) if bdir else []
    nuevos, subieron, sueltos = [], [], []
    for h in S["hechos"]:
        antes = [b for b in hb if casa_claves(set(h["claves"]), set(b["claves"]))]
        pts, tv, vv = senal_hecho(h)
        x = dict(h, senal=pts, tendencia=tv, verificable=vv)
        if deporte_fuera(h["titulo"]):   # TR7: el deporte no es noticia nueva para el canal
            continue
        if not antes and momento(h["primera"]) > t0 and (h["de_guatemala"] or h.get("terminos")):
            # un boletín suelto de una oficina no es tendencia: entra lo que ya publicaron dos, lo que se busca y las alertas
            (nuevos if tv >= 2 or len(h["dominios"]) >= 2 or set(h["dominios"]) & ALERTAS else sueltos).append(x)
        elif antes and len(h["grupos"]) >= 2 and len(h["grupos"]) > max(len(b["grupos"]) for b in antes):
            subieron.append(dict(x, grupos_antes=max(len(b["grupos"]) for b in antes)))
    orden = lambda h: (-h["senal"], -len(h["dominios"]), h["primera"])   # noqa: E731
    tb = {AG.plano(t["termino"]) for t in SB.get("terminos") or [] if t["id"].startswith("g")}
    opciones = []
    for t in (base or {}).get("tendencias") or []:
        if t["estado"] != "propuesta":
            continue
        mejor, limite = marcas_de(t, base)
        cov, cov_antes = cobertura(t, TF), cobertura(t, TFB)
        ultima = momento(cov["ultima"])
        partes, antes_sat = dict(t["partes"]), t["viral"] != total(t["partes"], False)
        grupos, grupos_antes = len(cov["grupos"]), len(cov_antes["grupos"])
        if ahora >= limite:
            vivo = "venció"
        elif ultima and horas_entre(ultima, ahora) <= ENFRIA_H:
            vivo = "sigue viva"
            if grupos >= 3 and grupos > grupos_antes:
                partes["tendencia"], vivo = min(5, partes["tendencia"] + 1), "sube (%d grupos de medios)" % grupos
        else:
            vivo = "sin titulares nuevos"
        r = rel[clave_reloj(t)]
        veces = max(0.0, horas_entre(ahora, limite)) * 60.0 / max(1, r["min"])
        partes["ventana"] = next((p for n, p in VENTANA if veces >= n), 1)
        o = dict(t, partes=partes, viral=total(partes, antes_sat), viral_antes=t["viral"], vivo=vivo, clase=t.get("clase") or clase_de(t, t0),
                 reloj={"mejor_antes": mejor.strftime("%Y-%m-%dT%H:%M"), "limite": limite.strftime("%Y-%m-%dT%H:%M"), "minutos": r["min"], "p75": r["p75"],
                        "n": r["n"], "origen": r["origen"]})
        opciones.append(o)
    P = {"ahora": ahora.strftime("%Y-%m-%dT%H:%M"), "base": base["id"] if base else None, "base_hora": base["hora"] if base else None,
         "nuevos": sorted(nuevos, key=orden)[:PULSO_NUEVOS], "subieron": sorted(subieron, key=orden)[:PULSO_NUEVOS], "sueltos": len(sueltos),
         "terminos_nuevos": [t for t in S["terminos"] if t["id"].startswith("g") and AG.plano(t["termino"]) not in tb
                             and not deporte_fuera(t["termino"], " ".join(n["titulo"] for n in t.get("notas", [])[:2]))] if SB else [],
         "opciones": opciones}
    escribir(os.path.join(d, "pulso.json"), P)
    txt = texto_pulso(P, ahora)
    with open(os.path.join(d, "pulso.txt"), "w", encoding="utf-8") as fh:
        fh.write(txt + "\n")
    print(txt)
    print("\n[trending] pulso → %s · para la puntuación de 0–100 de lo nuevo: /trending pulso (escribe los candidatos e importa con --pulso)" % os.path.relpath(os.path.join(d, "pulso.txt"), RAIZ))
    return 0


# ---------- registro: top, marcar, calibrar, --check ----------
def validar(reg):
    F = []
    if not isinstance(reg, dict) or not isinstance(reg.get("corridas"), list):
        return ["TR1 el registro no tiene `corridas`"]
    ids = set()
    for c in reg["corridas"]:
        cid = str(c.get("id") or "?")
        if cid in ids:
            F.append("TR1 corrida repetida %s" % cid)
        ids.add(cid)
        if not momento(c.get("fecha")) or not re.fullmatch(r"\d{2}:\d{2}", str(c.get("hora") or "")):
            F.append("TR1 corrida %s: fecha u hora inválida" % cid)
        vistos = set()
        for t in c.get("tendencias") or []:
            tid = "%s/%s" % (cid, t.get("id"))
            if not RE_ID.match(str(t.get("id") or "")) or t.get("id") in vistos:
                F.append("TR1 %s: id inválido o repetido en la corrida" % tid)
            vistos.add(t.get("id"))
            if not isinstance(t.get("viral"), int) or isinstance(t.get("viral"), bool) or not 0 <= t["viral"] <= 100:
                F.append("TR1 %s: viral no es un entero de 0 a 100" % tid)
            if (t.get("formato") or {}).get("flujo") not in FLUJOS or not str(t.get("comando") or "").startswith("/"):
                F.append("TR1 %s: formato.flujo o comando inválido" % tid)
            if t.get("estado") not in ESTADOS:
                F.append("TR1 %s: estado ∉ %s" % (tid, "|".join(ESTADOS)))
            if t.get("clase") not in (None,) + tuple(CLASES):
                F.append("TR1 %s: clase ∉ %s" % (tid, "|".join(CLASES)))
            if t.get("estado") == "producida" and not t.get("pieza"):
                F.append("TR1 %s: producida sin pieza" % tid)
            r = t.get("reloj")
            if r is not None and not (isinstance(r, dict) and momento(r.get("mejor_antes")) and momento(r.get("limite")) and isinstance(r.get("minutos"), int)
                                      and momento(r["mejor_antes"]) <= momento(r["limite"])):
                F.append("TR1 %s: reloj sin mejor_antes ≤ limite o sin minutos" % tid)
            p = t.get("partes") or {}
            if set(p) != set(PESOS) or any(not isinstance(v, int) or not 1 <= v <= 5 for v in p.values()):
                F.append("TR1 %s: partes no trae las seis de PESOS de 1 a 5" % tid)
            elif isinstance(t.get("viral"), int) and t["viral"] not in (total(p, False), total(p, True)):
                F.append("TR1 %s: viral %s no sale de sus partes (%d, o %d si está saturado)" % (tid, t["viral"], total(p, False), total(p, True)))
    return F


def cmd_top(a):
    reg = leer(a.registro, VACIO)
    cs = [c for c in reg.get("corridas", []) if not a.fecha or c["fecha"] == a.fecha]
    if not cs:
        print("[trending] no hay corridas%s: corre /trending" % (" del %s" % a.fecha if a.fecha else ""))
        return 1
    imprimir(cs[-1], a.n, ahora_de(a), relojes(a.memoria))
    return 0


def corto(titulo, palabras_max=5):
    """El título en pocas palabras, para el botón de la pregunta."""
    w = re.sub(r"[:;,.¿?¡!«»\"“”()]", " ", str(titulo or "")).split()
    return " ".join(w[:palabras_max])


def cmd_pregunta(a):
    reg, ahora, rel = leer(a.registro, VACIO), ahora_de(a), relojes(a.memoria)
    cs = [c for c in reg.get("corridas", []) if not a.fecha or c["fecha"] == a.fecha]
    if not cs:
        print("[trending] no hay corridas%s: corre /trending" % (" del %s" % a.fecha if a.fecha else ""), file=sys.stderr)
        return 1
    c = cs[-1]
    hoy, viene, _, _ = repartir(c)

    def ficha(t, etiqueta):
        lr = linea_reloj(t, ahora, c, rel) or ""
        if lr.startswith("venció"):
            return None
        aviso = next((x for x in t.get("avisos") or [] if x.startswith("⚠ sensible")), None) or next((x for x in t.get("avisos") or [] if x.startswith(("por confirmar", "respaldo en titulares"))), None)
        llega = "✓" if "✓" in lr else "△" if "△" in lr else "✗" if "✗" in lr else ""
        meta = (re.match(r"[^)]*\)", lr) or re.match(r"[^·]*", lr)).group(0).strip() if lr else ""   # «listo en ≤ … (mejor antes de: … · límite: …)»
        desc = " · ".join(x for x in ("%d puntos" % t["viral"], CLASES[t.get("clase") or clase_de(t, ahora)].lower(), t["comando"], meta,
                                      "✗ a este ritmo no llega" if llega == "✗" else "", aviso.split(":")[0] if aviso else "") if x)
        cmd, _, tema = t["comando"].partition(" ")
        return {"etiqueta": etiqueta, "id": t["id"], "titulo": t["titulo"], "viral": t["viral"], "llega": llega, "description": desc[:400],
                "skill": cmd.lstrip("/"), "args": "%s tendencia:%s" % (tema, t["id"])}
    fichas_ = [x for x in (ficha(t, str(i)) for i, t in enumerate(hoy, 1)) if x]
    fv = [x for x in (ficha(t, "V%d" % i) for i, t in enumerate(viene[:VIENE_TOP], 1)) if x]
    botones = fichas_[:a.n]
    if not botones and not fv:
        print(json.dumps({"corrida": c["id"], "pregunta": None, "nota": "no queda ninguna opción libre sin vencer: corre /trending o /trending pulso"}, ensure_ascii=False, indent=1))
        return 0
    rec = next((x for x in botones if x["llega"] == "✓"), botones[0] if botones else None)   # la recomendada: la mejor que llega a tiempo
    botones = ([rec] + [x for x in botones if x is not rec]) if rec else []
    otras = fichas_[a.n:a.n + 2] + fv[:2]
    opciones = [{"label": "%s · %s%s" % (x["etiqueta"], corto(x["titulo"]), " (Recomendado)" if x is rec else ""), "description": x["description"]} for x in botones]
    opciones.append({"label": "Ninguna por ahora", "description": "Termino aquí. La lista queda guardada: python3 scripts/trending.py top la vuelve a mostrar con el reloj al día."})
    pregunta = "¿Cuál produzco ahora, de la corrida de /trending de las %s?" % c["hora"]
    if otras:
        pregunta += " También puedes escribir en Otro: %s." % "; ".join("«%s» (%s, %d puntos, %s)" % (x["etiqueta"], corto(x["titulo"], 7), x["viral"], "/" + x["skill"]) for x in otras)
    print(json.dumps({"corrida": c["id"], "pregunta": {"question": pregunta, "header": "Producir", "multiSelect": False, "options": opciones},
                      "arranque": {x["etiqueta"]: {"id": x["id"], "skill": x["skill"], "args": x["args"]} for x in botones + otras}}, ensure_ascii=False, indent=1))
    return 0


def cmd_marcar(a):
    reg = leer(a.registro, VACIO)
    hit = next(((c, t) for c, t in tendencias_previas(reg) if t["id"] == a.id), None)
    if not hit:
        print("[trending] no hay ninguna tendencia con id %s" % a.id, file=sys.stderr)
        return 1
    if a.estado == "producida" and not a.pieza:
        print("[trending] producida exige --pieza <ruta de la entrega>", file=sys.stderr)
        return 2
    c, t = hit
    t["estado"], t["pieza"], t["nota"] = a.estado, a.pieza or t.get("pieza"), a.nota or t.get("nota")
    t.pop("en_produccion", None)   # producida o descartada ya no está en producción; «propuesta» es soltarla
    if a.estado == "producida":
        x = next((x for x in AG.inventario(a.memoria) if str(x.get("ruta") or "").rstrip("/") == str(a.pieza).rstrip("/")), None)
        e = entrega_de(a.memoria, x["id"] if x else None, a.pieza)
        if e:
            t["entregada"] = e.strftime("%Y-%m-%dT%H:%M")
    if not a.dry_run:
        escribir(a.registro, reg)
    print("%s → %s%s · %s (corrida %s)" % (t["id"], t["estado"], " (%s)" % t["pieza"] if t.get("pieza") else "", t["titulo"][:70], c["id"]))
    return 0


def entrega_de(memdir, pieza_id, ruta):
    """Cuándo se entregó una pieza según memoria/costos.json: el inicio de su primera corrida + su reloj (`minutos_pieza`).
    None si no se midió."""
    ruta = str(ruta or "").rstrip("/")
    cs = [c for c in (leer(os.path.join(memdir, "costos.json"), {}) or {}).get("costos", [])
          if (pieza_id and c.get("pieza") == pieza_id) or (ruta and str(c.get("entrega") or "").rstrip("/") == ruta)]
    ini = sorted(str(c["inicio"]) for c in cs if c.get("inicio"))
    reloj = max([c["minutos_pieza"] for c in cs if isinstance(c.get("minutos_pieza"), (int, float))] or [0])
    if not ini or not reloj:
        return None
    try:
        d = datetime.datetime.fromisoformat(ini[0].replace("Z", "+00:00"))
    except ValueError:
        return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=ZONA)
    return (d + datetime.timedelta(minutes=reloj)).astimezone(ZONA).replace(second=0, microsecond=0)


def marcas_de(t, corrida):
    """(mejor_antes, limite) de una tendencia del registro: las que guardó su reloj o, en una corrida de antes, las que
    salen de su hora y su vida_h."""
    r = t.get("reloj") or {}
    if momento(r.get("mejor_antes")) and momento(r.get("limite")):
        return momento(r["mejor_antes"]), momento(r["limite"])
    co = momento("%sT%s" % (corrida["fecha"], corrida["hora"]))
    return marcas(t, co) if co and isinstance(t.get("vida_h"), (int, float)) else (None, None)


def primera_publicacion(memdir):
    """{(flujo, id de la pieza): la primera `fecha_pub` CON HORA} de memoria/metricas.json (lo que capturó /analyze-improve)."""
    out = {}
    for p in (leer(os.path.join(memdir, "metricas.json"), {}) or {}).get("publicaciones", []):
        pz, f = p.get("pieza"), str(p.get("fecha_pub") or "")
        if pz and "T" in f and momento(f):
            k = (pz["flujo"], pz["id"])
            out[k] = min(out.get(k) or momento(f), momento(f))
    return out


def a_tiempo_de(t, corrida, publicada=None):
    """(«a tiempo» | «pasado el mejor momento» | «fuera de tiempo» | None, minutos de holgura frente al límite) de una
    tendencia producida: contra su PUBLICACIÓN si se da (`publicada`, de primera_publicacion()); si no, contra su entrega."""
    e, (mejor, limite) = publicada or momento(t.get("entregada")), marcas_de(t, corrida)
    if not e or not limite:
        return None, None
    return ("a tiempo" if e <= mejor else "pasado el mejor momento" if e <= limite else "fuera de tiempo"), horas_entre(e, limite) * 60


def texto_expediente(t, corrida, ahora, rel=None):
    f, lr = t["formato"], linea_reloj(t, ahora, corrida, rel)
    L = ["TENDENCIA %s · %d puntos · %s · corrida %s %s" % (t["id"], t["viral"], CLASES[t.get("clase") or clase_de(t, ahora)].lower(), corrida["fecha"], corrida["hora"]),
         "Título: %s" % t["titulo"], "Comando: %s tendencia:%s" % (t["comando"], t["id"]),
         "Qué pasa (por confirmar en el flujo): %s (%s)" % (t["que_pasa"], t["cuando"].replace("T", " ")),
         "Ángulo propuesto (la pregunta que contesta el video): %s" % t["angulo"],
         "Gancho de trabajo: %s" % t["gancho"]]
    L += ["%s: %s" % (k, f[x]) for k, x in (("Por qué este formato", "razon"), ("Idea visual", "idea_visual"), ("Protagonista", "protagonista"),
                                            ("Foto candidata", "foto_url"), ("Tipo de hecho", "tipo")) if f.get(x)]
    if t.get("pico"):
        L.append("Pico (el momento de más atención): %s" % t["pico"].replace("T", " "))
    if lr:
        L.append("Reloj: %s" % lr)
    if t.get("donde"):
        L.append("Dónde es tendencia: %s" % "; ".join(t["donde"]))
    if t.get("avisos"):
        L.append("Avisos: %s" % " · ".join(t["avisos"]))
    L.append("Fuentes ya encontradas (PISTAS: se abren y se confirman; no se dan por ciertas):")
    L += ["  - %s%s %s%s" % (x["medio"], " (%s)" % x["fecha"][:10] if x.get("fecha") else "", x["url"], " — «%s»" % x["cita"] if x.get("cita") else "") for x in t.get("fuentes") or []]
    if t.get("respaldos"):
        L.append("Titulares de otros medios sobre lo mismo (SIN ABRIR: empieza por aquí para la segunda fuente):")
        L += ["  - %s (%s) %s — «%s»" % (r["medio"], r["fecha"][:10], "busca la nota por su titular" if "news.google.com" in r["url"] else r["url"], r["titular"]) for r in t["respaldos"]]
    return "\n".join(L)


def lineas_expediente(trabajo):
    """El bloque que los digestos del investigador (historia.py, explica.py, express.py) añaden cuando la sesión salió
    de una tendencia (`expediente --trabajo` dejó tendencia.json). [] si no."""
    T = leer(os.path.join(trabajo, "tendencia.json"))
    if not isinstance(T, dict) or not T.get("id"):
        return []
    L = ["", "## Lo que ya encontró /trending (tendencia %s · corrida %s)" % (T["id"], T.get("corrida") or "—"),
         "- Son PISTAS, no hechos: abre cada url con `leer`, confirma la cita y la fecha, y busca lo que falte. No cites una que no leíste.",
         "- Qué pasa (por confirmar): %s (%s)" % (T.get("que_pasa"), str(T.get("cuando") or "").replace("T", " ")),
         "- Ángulo propuesto: %s" % T.get("angulo")]
    if (T.get("reloj") or {}).get("limite"):
        L.append("- Para que funcione como tendencia: listo antes de %s (límite %s). Cada minuto cuenta." % (
            T["reloj"]["mejor_antes"].replace("T", " "), T["reloj"]["limite"].replace("T", " ")))
    L += ["- Avisos: %s" % " · ".join(T["avisos"])] if T.get("avisos") else []
    L += ["- %s%s %s%s" % (x.get("medio"), " (%s)" % str(x["fecha"])[:10] if x.get("fecha") else "", x.get("url"), " — «%s»" % x["cita"] if x.get("cita") else "")
          for x in T.get("fuentes") or []]
    if T.get("respaldos"):
        L.append("- Titulares de otros medios sobre lo mismo, SIN ABRIR (ábrelos con `leer`: suelen dar la segunda fuente):")
        L += ["  · %s (%s) %s — «%s»" % (r.get("medio"), str(r.get("fecha"))[:10], "busca la nota por su titular" if "news.google.com" in str(r.get("url")) else r.get("url"), r.get("titular"))
              for r in T["respaldos"]]
    return L


def cmd_expediente(a):
    ahora, reg = ahora_de(a), leer(a.registro, VACIO)
    hit = next(((c, t) for c, t in tendencias_previas(reg) if t["id"] == a.id), None)
    if not hit:
        print("[trending] no hay ninguna tendencia con id %s (python3 scripts/trending.py top --n 10)" % a.id, file=sys.stderr)
        return 1
    c, t = hit
    txt = texto_expediente(t, c, ahora, relojes(a.memoria))
    if a.trabajo:
        d = os.path.abspath(a.trabajo)
        if not os.path.isdir(d):
            print("[trending] no existe la sesión %s: corre primero el `preparar` del flujo" % a.trabajo, file=sys.stderr)
            return 2
        escribir(os.path.join(d, "tendencia.json"), dict({k: t.get(k) for k in ("id", "titulo", "que_pasa", "cuando", "angulo", "gancho", "formato", "comando", "viral",
                                                                              "pico", "reloj", "avisos", "fuentes", "clase", "respaldos")}, corrida=c["id"]))
        with open(os.path.join(d, "tendencia.md"), "w", encoding="utf-8") as fh:
            fh.write(txt + "\n")
        t["en_produccion"] = {"trabajo": os.path.relpath(d, RAIZ) if d.startswith(RAIZ + os.sep) else d, "desde": ahora.strftime("%Y-%m-%dT%H:%M")}
        if not a.dry_run:
            escribir(a.registro, reg)
    print(txt)
    if a.trabajo:
        print("\n[trending] expediente → %s/tendencia.json y tendencia.md · %s queda en producción (se marca sola al registrar la entrega)" % (a.trabajo.rstrip("/"), t["id"]))
    return 0


def ligar_pieza(flujo, pieza_id, ruta, tema="", slug="", registro=None, memoria=None, ahora=None, dry_run=False):
    """La pieza que scripts/memoria.py acaba de registrar marca `producida` la tendencia de la que salió.
    → {"estado": marcada | ya | ambigua | nada, "ids": [...], "a_tiempo": texto | None}
      marcada   la tendencia cuyo `en_produccion.trabajo` es la sesión de esta pieza, o la ÚNICA propuesta de los últimos
                DIAS_LIGAR días que casa por tema (AG.UMBRAL_TEMA): queda producida con su pieza y su hora de entrega
      ya        esa pieza ya estaba ligada a una tendencia
      ambigua   casan varias por tema: no se marca ninguna (python3 scripts/trending.py marcar ID --estado producida --pieza R)
      nada      ninguna casa (o el flujo no es de los que salen de una tendencia)"""
    registro, memoria = registro or REGISTRO, memoria or MEMORIA
    ahora = ahora or datetime.datetime.now(ZONA).replace(second=0, microsecond=0)
    reg = leer(registro)
    if flujo not in FLUJOS_QUE_LIGAN or not reg:
        return {"estado": "nada", "ids": [], "a_tiempo": None}
    ruta = str(ruta or "").rstrip("/")
    vistos, cands, exacta = set(), [], None
    for c, t in tendencias_previas(reg):
        if t["id"] in vistos:
            continue
        vistos.add(t["id"])
        if t["estado"] == "producida" and str(t.get("pieza") or "").rstrip("/") == ruta:
            return {"estado": "ya", "ids": [t["id"]], "a_tiempo": None}
        if t["estado"] != "propuesta":
            continue
        base = os.path.basename(str((t.get("en_produccion") or {}).get("trabajo") or "").rstrip("/"))
        if base and (base in (slug, pieza_id) or (slug and base.endswith("-" + slug))):
            exacta = exacta or (c, t)
        elif 0 <= (ahora.date() - AG.fecha(c["fecha"])).days <= DIAS_LIGAR and \
                AG.parecido(AG.claves(tema, slug or pieza_id), AG.claves(t["titulo"], t["id"], (t.get("formato") or {}).get("tema"))) >= AG.UMBRAL_TEMA:
            cands.append((c, t))
    if not exacta and len(cands) != 1:
        return {"estado": "ambigua" if cands else "nada", "ids": [t["id"] for _, t in cands], "a_tiempo": None}
    c, t = exacta or cands[0]
    e = entrega_de(memoria, pieza_id, ruta) or ahora
    t.update({"estado": "producida", "pieza": ruta, "entregada": e.strftime("%Y-%m-%dT%H:%M")})
    t.pop("en_produccion", None)
    if not dry_run:
        escribir(registro, reg)
    return {"estado": "marcada", "ids": [t["id"]], "a_tiempo": a_tiempo_de(t, c)[0]}


def trayectoria(reg, tid):
    """Por dónde pasó una tendencia: [(momento de la corrida, clase, puntuación)] en las corridas y pulsos donde salió."""
    out = []
    for c in reg.get("corridas", []):
        t = next((t for t in c.get("tendencias") or [] if t["id"] == tid), None)
        d = momento("%sT%s" % (c["fecha"], c["hora"]))
        if t and d:
            out.append((d, t.get("clase") or clase_de(t, d), t["viral"]))
    return sorted(out, key=lambda x: x[0])


def vida_observada(reg, tid):
    """(horas con señal de demanda, cerrada) de una tendencia: desde la primera corrida en que salió hasta la última en
    que estuvo «en tendencia». `cerrada` = después volvió a salir (el arrastre la trae mientras no venza) ya sin demanda;
    si no, sigue abierta o dejó la lista por otra razón (se produjo, venció, la repropusieron) y no se cuenta. None si
    nunca tuvo demanda."""
    tr = trayectoria(reg, tid)
    con = [d for d, clase, _ in tr if clase == "tendencia"]
    if not con:
        return None
    cerrada = any(d > con[-1] and clase != "tendencia" for d, clase, _ in tr)   # salió después, ya sin demanda
    return horas_entre(tr[0][0], con[-1]), cerrada


def rangos(v):
    orden = sorted(range(len(v)), key=lambda i: v[i])
    r, i = [0.0] * len(v), 0
    while i < len(orden):
        j = i
        while j + 1 < len(orden) and v[orden[j + 1]] == v[orden[i]]:
            j += 1
        for k in range(i, j + 1):
            r[orden[k]] = (i + j) / 2.0 + 1
        i = j + 1
    return r


def spearman(x, y):
    rx, ry = rangos(x), rangos(y)
    mx, my = sum(rx) / len(rx), sum(ry) / len(ry)
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = math.sqrt(sum((a - mx) ** 2 for a in rx) * sum((b - my) ** 2 for b in ry))
    return num / den if den else 0.0


def cmd_calibrar(a):
    reg, inv, vistas = leer(a.registro, VACIO), AG.inventario(a.memoria), vistas_por_pieza(a.memoria)
    por_ruta = {str(x["ruta"]).rstrip("/"): x for x in inv if x.get("ruta")}
    pubs = primera_publicacion(a.memoria)
    filas, sin_medir, posibles, vistos = [], [], [], set()
    for c, t in tendencias_previas(reg):
        if t["id"] in vistos:
            continue
        vistos.add(t["id"])
        if t["estado"] == "producida":
            x = por_ruta.get(str(t.get("pieza") or "").rstrip("/"))
            v = vistas.get((x["flujo"], x["id"])) if x else None
            (filas if v else sin_medir).append((t, v))
        elif t["estado"] == "propuesta":
            ks = AG.claves(t["titulo"], t["id"])
            x = next((x for x in inv if x.get("fecha") and 0 <= (AG.fecha(x["fecha"]) - AG.fecha(c["fecha"])).days <= 10
                      and AG.parecido(ks, set(x["claves"])) >= AG.UMBRAL_TEMA), None)
            if x:
                posibles.append((t, x))
    print("[trending] calibrar · %d tendencia(s) producida(s) con vistas medidas" % len(filas))
    corrida_de, lados = {t["id"]: c for c, t in reversed(tendencias_previas(reg))}, {"a tiempo": [], "tarde": []}
    for t, v in sorted(filas, key=lambda f: -f[0]["viral"]):
        x = por_ruta.get(str(t.get("pieza") or "").rstrip("/"))
        pub = pubs.get((x["flujo"], x["id"])) if x else None
        co = momento("%sT%s" % (corrida_de[t["id"]]["fecha"], corrida_de[t["id"]]["hora"]))
        if pub and co and pub < co:   # una publicación anterior a la corrida no es la de este video de tendencia
            pub = None
        como, holgura = a_tiempo_de(t, corrida_de[t["id"]], pub)
        if como:
            lados["a tiempo" if como == "a tiempo" else "tarde"].append(v["por_dia"])
        print("  [%3d] %-46s %9s vistas · %7s por día · %s · %s" % (
            t["viral"], t["titulo"][:46], format(v["vistas"], ","), format(int(round(v["por_dia"])), ","),
            "%s %s (%s %s del límite%s)" % ("publicado" if pub else "entregado", como, dur(abs(holgura)), "antes" if holgura >= 0 else "después",
                                             "" if pub else "; sin publicación medida") if como else "sin hora de entrega", t["pieza"]))
    for t, _ in sin_medir:
        print("  [%3d] %s · sin métricas todavía (corre /analyze-improve)" % (t["viral"], t["titulo"][:60]))
    for t, x in posibles:
        print("  posible: «%s» se parece a %s (%s): python3 scripts/trending.py marcar %s --estado producida --pieza %s" % (t["titulo"][:50], x["slug"], x["fecha"], t["id"], x["ruta"]))
    if len(filas) >= 3:
        r = spearman([t["viral"] for t, _ in filas], [v["por_dia"] for _, v in filas])
        print("  correlación de rangos entre la puntuación y las vistas por día: %+.2f (n = %d)%s" % (r, len(filas), "" if len(filas) >= 8 else " · con pocos videos todavía es una pista"))
    else:
        print("  n = %d (< 3): todavía es una hipótesis que la puntuación ordene bien; hace falta producir desde una tendencia y marcarla" % len(filas))
    por_clase = {}
    for t, v in filas:
        por_clase.setdefault(t.get("clase") or clase_de(t, momento(corrida_de[t["id"]]["fecha"] + "T12:00")), []).append(v["por_dia"])
    if por_clase:
        print("  por clase (noticia no es tendencia): %s%s" % (
            " · ".join("%s: %s vistas por día de mediana (n = %d)" % (CLASES[k].lower(), format(int(round(mediana(por_clase[k]))), ","), len(por_clase[k])) for k in CLASES if k in por_clase),
            "" if min(len(x) for x in por_clase.values()) >= 3 and len(por_clase) >= 2 else " · con menos de 3 por clase es una hipótesis cuál rinde más"))
    vidas, vistos_v = [], set()
    for c, t in tendencias_previas(reg):
        if t["id"] in vistos_v or not isinstance(t.get("vida_h"), (int, float)):
            continue
        vistos_v.add(t["id"])
        vo = vida_observada(reg, t["id"])
        if vo and vo[1]:
            vidas.append((float(t["vida_h"]), vo[0]))
    if vidas:
        print("  vida de la tendencia: los exploradores estimaron %s de mediana y la demanda se observó %s (n = %d ya cerradas)%s" % (
            dur(mediana([e for e, _ in vidas]) * 60), dur(mediana([o for _, o in vidas]) * 60), len(vidas),
            "" if len(vidas) >= 3 else " · con menos de 3 es una hipótesis"))
    else:
        print("  vida de la tendencia: todavía no hay ninguna cerrada (hace falta que vuelva a salir en una corrida ya sin demanda)")
    if min(len(lados["a tiempo"]), len(lados["tarde"])) >= 3:
        print("  el reloj: mediana de %s vistas por día en lo que salió antes del mejor momento (n = %d) frente a %s en lo que salió después (n = %d)" % (
            format(int(round(mediana(lados["a tiempo"]))), ","), len(lados["a tiempo"]), format(int(round(mediana(lados["tarde"]))), ","), len(lados["tarde"])))
    else:
        print("  el reloj: %d a tiempo y %d después del mejor momento con vistas medidas (< 3 por lado): que salir antes rinda más sigue siendo una hipótesis" % (
            len(lados["a tiempo"]), len(lados["tarde"])))
    return 0


def mediana(vals):
    v = sorted(vals)
    return v[len(v) // 2] if len(v) % 2 else (v[len(v) // 2 - 1] + v[len(v) // 2]) / 2.0


def costos_de_pieza(memdir, pieza_id, ruta):
    """El reloj de una pieza y en qué se fue: {"reloj", "agentes", "producir", "espera", "roles": [(rol, min)]} desde
    memoria/costos.json (sus corridas por id o por carpeta de entrega); None si no se midió."""
    ruta = str(ruta or "").rstrip("/")
    cs = [c for c in (leer(os.path.join(memdir, "costos.json"), {}) or {}).get("costos", [])
          if (pieza_id and c.get("pieza") == pieza_id) or (ruta and str(c.get("entrega") or "").rstrip("/") == ruta)]
    reloj = max([c["minutos_pieza"] for c in cs if isinstance(c.get("minutos_pieza"), (int, float))] or [0])
    if not reloj:
        return None
    agentes = sum(c.get("minutos_activos") or 0 for c in cs)
    producir = max([c.get("minutos_producir") or 0 for c in cs] or [0])
    roles = {}
    for c in cs:
        for rol, v in (c.get("por_rol") or {}).items():
            roles[rol] = roles.get(rol, 0.0) + float((v or {}).get("minutos") or 0)
    return {"reloj": reloj, "agentes": agentes, "producir": producir, "espera": max(0.0, reloj - agentes - producir),
            "roles": sorted(roles.items(), key=lambda kv: -kv[1])[:3]}


def cmd_tiempos(a):
    por, rel = relojes_por_clave(a.memoria), relojes(a.memoria)
    print("[trending] tiempos · el reloj desde que arranca un video hasta su entrega (memoria/costos.json)")
    for flujo, (cmd, _) in FLUJOS.items():
        r, vals = rel[flujo], [m for _, m, _ in por.get(RELOJ_DE[flujo], [])]   # vals: todas; r: las últimas RELOJ_ULTIMAS
        if len(vals) < RELOJ_MIN_N:
            print("  %-26s ~%s · %s (hacen falta %d medidos para creerle a la mediana)" % (cmd, dur(r["min"]), r["origen"], RELOJ_MIN_N))
            continue
        linea = "  %-26s mediana %s · 1 de cada 4, más de %s · %s (de %d)" % (cmd, dur(r["min"]), dur(r["p75"]), r["origen"], len(vals))
        if len(vals) >= 10:
            ult, prev = mediana(vals[-5:]), mediana(vals[-10:-5])
            cambio = (ult - prev) / prev * 100.0 if prev else 0.0
            linea += " · últimos 5: %s frente a %s de los 5 anteriores (%s)" % (
                dur(ult), dur(prev), "igual" if abs(cambio) < 10 else "%s %d %%" % ("bajando" if cambio < 0 else "subiendo", abs(round(cambio))))
        print(linea)
    r = rel[RELOJ_MEDIDA]   # el express sin plantilla: mismo comando, otro reloj (se diseña y se construye en la corrida)
    print("  %-26s %s · %s" % ("/noticia-express a medida", "mediana %s · 1 de cada 4, más de %s" % (dur(r["min"]), dur(r["p75"])) if r["p75"] else "~%s" % dur(r["min"]), r["origen"]))
    reg, inv = leer(a.registro, VACIO), AG.inventario(a.memoria)
    por_ruta = {str(x["ruta"]).rstrip("/"): x for x in inv if x.get("ruta")}
    filas, vistos = [], set()
    for c, t in tendencias_previas(reg):
        if t["id"] in vistos or t["estado"] != "producida":
            continue
        vistos.add(t["id"])
        x = por_ruta.get(str(t.get("pieza") or "").rstrip("/"))
        filas.append((c, t, costos_de_pieza(a.memoria, x["id"] if x else None, t.get("pieza"))))
    print("  videos salidos de una tendencia: %d" % len(filas))
    for c, t, k in filas:
        if not k:
            print("    · %s · sin reloj medido (falta `costo.py --registrar` con la entrega)" % t["titulo"][:60])
            continue
        print("    · %s · reloj %s = agentes %s + producir %s + espera %s%s%s" % (
            t["titulo"][:52], dur(k["reloj"]), dur(k["agentes"]), dur(k["producir"]), dur(k["espera"]),
            " · lo más largo: %s" % ", ".join("%s %s" % (rol, dur(m)) for rol, m in k["roles"]) if k["roles"] else "",
            " · %s" % a_tiempo_de(t, c)[0] if a_tiempo_de(t, c)[0] else ""))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="TR1 sobre el registro")
    ap.add_argument("--registro", default=REGISTRO, help="otro trending.json (pruebas)")
    ap.add_argument("--memoria", default=MEMORIA, help="otra carpeta de memoria (pruebas)")
    ap.add_argument("--ahora", help="AAAA-MM-DDTHH:MM (hora de Guatemala; por defecto, ahora)")
    ap.add_argument("--dry-run", action="store_true")
    sub = ap.add_subparsers(dest="cmd")
    s = sub.add_parser("senales", help="baja los feeds, funde las capturas de Chrome y escribe senales.json y senales.txt")
    s.add_argument("--dir", required=True)
    s.add_argument("--fundir", action="store_true", help="no vuelve a bajar: solo funde las capturas")
    s.add_argument("--refrescar", action="store_true", help="vuelve a bajar aunque ya haya titulares.json")
    s.add_argument("--feeds-dir", help="lee <id>.xml de esta carpeta en vez de bajar (pruebas)")
    s = sub.add_parser("excluir", help="lo producido, lo descartado y lo ya propuesto, para los exploradores")
    s.add_argument("--dir", help="en vez de imprimir el JSON, escribe DIR/excluir.txt (lo que leen los exploradores)")
    s = sub.add_parser("importar", help="valida, puntúa, ordena y registra los candidatos de DIR")
    s.add_argument("dir")
    s.add_argument("--top", type=int, default=5)
    s.add_argument("--pulso", action="store_true", help="corrida de pulso: lo nuevo + las opciones de la corrida base que siguen vivas (pulso.json)")
    s.add_argument("--sin-comprobar", action="store_true", help="no busca las citas en las páginas de las fuentes")
    s.add_argument("--paginas", help="lee las páginas de <dir>/<sha1 de la url, 16>.html en vez de bajarlas (pruebas)")
    s = sub.add_parser("pulso", help="qué cambió en la web desde la última corrida completa del día, con puntuación (sin Chrome ni agentes)")
    s.add_argument("--dir", help="la carpeta donde `senales --dir` acaba de bajar los feeds")
    s.add_argument("--bajar", action="store_true", help="crea sesiones/_trending/<fecha-hora> y baja ahí los feeds antes de comparar")
    s.add_argument("--base", help="la carpeta de la corrida base (por defecto, la de la última corrida completa del día)")
    s = sub.add_parser("top", help="la última corrida")
    s.add_argument("--fecha")
    s.add_argument("--n", type=int, default=5)
    s = sub.add_parser("marcar", help="cambia el estado de una tendencia")
    s.add_argument("id")
    s.add_argument("--estado", required=True, choices=("producida", "descartada", "propuesta"))
    s.add_argument("--pieza")
    s.add_argument("--nota")
    s = sub.add_parser("expediente", help="lo que /trending ya sabe de una tendencia, para el flujo que la produce")
    s.add_argument("id")
    s.add_argument("--trabajo", help="la sesión del video: deja ahí tendencia.json y tendencia.md y anota en_produccion")
    s = sub.add_parser("consultas", help="las búsquedas de TikTok de esta corrida: las genéricas y las de tema")
    s.add_argument("--dir", required=True)
    s = sub.add_parser("pregunta", help="la parada «¿Cuál produzco ahora?» lista para AskUserQuestion (JSON)")
    s.add_argument("--n", type=int, default=3, help="opciones con botón (1–3; la cuarta es «Ninguna por ahora»)")
    s.add_argument("--fecha")
    sub.add_parser("calibrar", help="puntuación frente a vistas por día de lo producido")
    sub.add_parser("tiempos", help="el reloj hasta la entrega por formato y en qué se fue el de cada video salido de una tendencia")
    a = ap.parse_args()
    if a.check:
        F = validar(leer(a.registro, VACIO))
        print("\n".join("FALLA %s" % x for x in F) if F else "[trending] registro ok")
        return 1 if F else 0
    if not a.cmd:
        ap.print_usage()
        return 2
    return {"senales": cmd_senales, "excluir": cmd_excluir, "importar": cmd_importar, "top": cmd_top, "marcar": cmd_marcar, "calibrar": cmd_calibrar,
            "tiempos": cmd_tiempos, "expediente": cmd_expediente, "pulso": cmd_pulso,
            "pregunta": cmd_pregunta, "consultas": cmd_consultas}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
