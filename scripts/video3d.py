#!/usr/bin/env python3
"""/video-3d: un video vertical 100 % en 3D, la «maqueta que vuela» (9:16 + 4:5).

Un mundo 3D simple (relieve, lugares, piezas) recorrido por una cámara mientras la voz cuenta, con una capa 2D encima
(titular, pines que siguen al 3D, cifras, subtítulos). Decisiones del usuario (2026-11-14): three.js dentro de
HyperFrames o Blender + HyperFrames según el estilo; UN solo estilo por video, que elige el orquestador entre los ocho
(si no está seguro, pregunta); dentro de la maqueta la cámara se mueve; el gancho manda y todo concuerda: lo que se ve
es lo que la voz está diciendo.

Este script conoce el guion y la voz; el motor solo conoce `maqueta.json` (referencias/diseno/maqueta3d.md), que aquí se
escribe con cada `dice` del guion ya convertido en su segundo. La voz y Scribe salen del MCP de ElevenLabs con los
mismos comandos de scripts/video.py (locucion.json tiene su misma forma). Guía: referencias/flujo-video3d.md.

Subcomandos (TRABAJO = sesiones/video3d-<slug>):
  preparar SLUG --tema "…" [--desde CARPETA] [--paleta P] [--musica-tema T] [--duracion S] [--modo pueblo|relieve|express]
  forma TRABAJO                      modos pueblo y relieve: la forma del dato verificado elige la escena → forma.json
                                     (scripts/video3d_modos.py; los gates PB y RL entran en guion --check)
        crea TRABAJO; --desde copia las cifras verificadas (base/datos.json) de un trabajo o una entrega anterior
  datos TRABAJO --sumar ARCHIVO [--refrescar]   añade a base/datos.json (--refrescar: vuelve a tomar las que ya estaban)
                                     añade a base/datos.json las cifras verificadas de un verificacion_*.json y el año
                                     de cada hecho fechado (anio-AAAA, si una cita lo trae: lo que la voz dirá); lee
                                     también el formato del historia-verificador (estado confirmado|una_fuente y fuentes[])
  estilo TRABAJO [--check]           qué dibuja cada estilo, cuánto se ha usado y cuál domina; --check: C3D1 sobre direccion.json
  serie SLUG [--check]               una serie 3D (preparar --serie S --parte N --de M, 2 o 3 partes): sus partes; --check: S3D7
  digesto TRABAJO                    lo que necesita quien escribe: cifras, lugares, piezas, eventos, estilos, reglas
  digesto TRABAJO --para director --modo direccion|ganchos|guion|cierres|correccion   | --para critico
                                     m585: solo lo de ese paso (el catálogo, los lugares, los estilos y las reglas a su medida)
  digesto TRABAJO --ficha TIPO [TIPO…]   la ficha entera de esos tipos del catálogo · --lugares SET [FILTRO]: los lugares de un set
  ganchos TRABAJO --check [--cuadros] [--clips] | --usar ID
        ganchos.json (5 candidatos a escena 1): reglas del gancho; cuadros y clip mudo de cada candidato; copia el elegido;
        avisa si la familia repite la de los últimos 2 videos 3D (rotación)
  guion TRABAJO --check              gates C3D1–C3D20 (concordancia) + V2–V5 (un caption por plataforma, con sus números
                                     respaldados) + H37 (lo no verificado no se dice) → locucion.json y maqueta.json
                                     (estimado; con la voz ya grabada y sin cambios en ella, conserva los tiempos reales)
  aplicar TRABAJO --escena N --elemento CLASE:I --set [ELEMENTO@]CLAVE=VALOR [--quitar CLAVE] [--por "…"] [--sugerir]
                                     ajusta lo que se ve en una escena (marca, cámara, cifra, evento, anotación, titular)
                                     sin tocar la voz; rastro en guion.ajustes; corre guion --check (y tiempos, con voz
                                     real: tiempos.json con real: true) y deshace si fallan; --sugerir: con una clave de
                                     cámara que falla, el rango de azimut y elevación que pasa
                                     cámara que falla, el rango de azimut y elevación que pasa; con una marca, su `alto`
                                     y su ventana (m471)
  aplicar TRABAJO --escena N --agregar CLASE --set CLAVE=VALOR …   un elemento NUEVO en la escena (m514)
  aplicar TRABAJO --escena N --elemento CLASE:I --borrar            quita ese elemento entero (m559)
  aplicar TRABAJO --elemento caption --set tiktok="…"              el texto de publicación, sin tocar los tiempos (m467)
  aplicar TRABAJO --voz N --cambia "frase" --por-texto "frase"     cambia una frase de la voz y sus anclas; luego se regraba (m531)
  aplicar TRABAJO --insertar N --escena-json '{…}' --despues-de "frase"   una escena entera nueva (el temario, S3D8); luego se graba
  aplicar TRABAJO --eliminar N [--eliminar M …] [--lote JSON]   escenas enteras que salen de un guion con voz (acortar un
                                     video ya grabado): sus voces se conservan y las de después bajan; --lote, lo que solo
                                     pasa junto con el recorte (numeración nueva); luego producir --desde tiempos
  aplicar TRABAJO --sugerir bucle    el cierre termina en el encuadre del gancho, si pasa los gates (C3D10, m460)
  aplicar TRABAJO --elemento mundos.<mundo>.<pieza> --set claves:2.t=31.5      una pieza de mundo (m542); sus claves pueden
                                     llevar `dice` (una frase de la voz): `tiempos` las ancla a la voz real
  aplicar TRABAJO --elemento mundos.<mundo>.<id> --agregar pieza --set tipo=ubicacion --set departamento=GT14
                                     una pieza NUEVA en un mundo (2026-12-09; con divisiones suma geoBoundaries al pie)
  aplicar TRABAJO --elemento portada_t --set valor=S|evento [--quitar valor]   la portada (cuadro 0) con rastro (m415)
  aplicar TRABAJO --lote JSON|ARCHIVO    varios cambios en UN ajuste: se prueban juntos en una copia y solo se escriben si
                                     pasan (m568; las formas: `probar --help`)
  encuadre TRABAJO --escena N [--clave I] [--ver QUÉ[,…]] [--desde LADO] [--tam lleno|aire] [--dist D] [--fija CAMPO]
                                     CALCULA la clave de cámara en vez de probarla a ciegas (m586): 1–3 candidatas, cada una
                                     revisada con los gates de verdad del tramo en 9:16 y 4:5, con lo que miden, el
                                     fragmento de la clave y el `aplicar` listo; no escribe nada
  encuadre TRABAJO --escena N [--clave I] --medir     qué gate pasa o falla, y por cuánto, con la clave que ya tiene
  encuadre TRABAJO --mundo ID --ver QUÉ               un mundo suelto, antes del guion (de guion.json o direccion.json)
  guion TRABAJO --check --breve [--avisos]            el mismo gate en corto: cada FALLA una vez (los dos formatos juntos),
                                     con su comando listo (encuadre o aplicar), y una línea de totales
  probar TRABAJO --cambios JSON|ARCHIVO               un lote de cambios contra TODOS los gates en una copia; el TRABAJO
                                     no se toca; 0 pasa · 1 no pasa (las fallas, nuevas y de antes) · 2 mal dado
  cierres TRABAJO [--probar [ID …]] [--usar ID]      los candidatos de cierres.json: la lista; cada uno puesto en una copia
                                     contra todos los gates (RETORNO {elegibles, rechazadas}); o el elegido, en el guion
                                     (lo de m586 y m568 vive en scripts/video3d_probar.py y scripts/maqueta_encuadre.py)
  storyboard TRABAJO [--formato 9:16|4:5|ambos] [--sin-escenas]
                                     un cuadro por clave de cámara y por evento, antes de la voz, en los DOS formatos a la
                                     vez (m614): storyboard/hoja_9x16.jpg y storyboard_4x5/hoja_4x5.jpg; y una hoja
                                     por mundo con su medida en escenas/<tramo>/ y escenas_4x5/<tramo>/ (lo mismo que
                                     `maqueta3d.py escena --hoja`: no hace falta correrlo aparte)
  ver TRABAJO [--generar] [--previa]  lo que el usuario ve antes de la voz (m591): el storyboard y UNA hoja por mundo
                                     (9:16 y 4:5), la línea C3D20 y si conviene una previa con voz falsa (tema nuevo o
                                     --previa) con sus comandos sobre una copia; no escribe (--generar: dibuja lo que falte)
  efectos TRABAJO                    lo que suena y cuándo: cada efecto con su segundo y qué lo dispara, los eventos sin
                                     sonido y el silencio más largo (la lista de la regla 3C14 del crítico; m615)
  voz | voz-falsa | descargar | partir | escuchar TRABAJO […]    → scripts/video.py (los mismos comandos de /video;
                                     escuchar = V11, la escucha independiente con whisper)
  tiempos TRABAJO                    la voz real → maqueta.json con los segundos reales (V6) + gates M3D
  render TRABAJO [--formato 9:16|4:5|ambos]           → render3d/<formato>/video.mp4 (scripts/maqueta3d.py); lo ya grabado
        con lo mismo no se repite (cada tramo por su huella en render3d/<formato>/tramos/, m576: tras un retoque solo se
        graban los tramos que cambiaron, y si falló el 4:5 no se rehace el 9:16); con `oficio` ≥ 2 cada tramo dibuja
        también la capa 2D y no hay segunda pasada (m575; MAQUETA_CAPA_APARTE=1 vuelve a las dos pasadas)
  montar TRABAJO [--formato 9:16|4:5|ambos] [--sin-portada]   voz + música con ducking + efectos, −14 LUFS → salida/ (la mezcla
                                     de youtube.pista_final y el .srt de video.texto_srt: los de los demás flujos); con
                                     cada formato, su portada (salida/portada.png, salida/portada_4x5.png)
  portada TRABAJO [--formato 9:16|4:5|ambos]   el cuadro cero sin subtítulos, en 9:16 y en 4:5 → salida/portada.png y
                                     salida/portada_4x5.png (lo llama montar)
  entregar TRABAJO [--salida DIR] [--sin-4x5] [--conservar-intermedios]
        → videos3d/<fecha>-<slug>/ (video, 4:5, las dos portadas, guion, tiempos.json, fuentes.md, caption.md); sin el
        4:5 falla, salvo con --sin-4x5; al entregar borra render3d/<formato>/proyecto/ y tramos/ (los proyectos, la placa, la capa
        y la caché de tramos ya grabados: m579, m576), salvo con --conservar-intermedios o --salida

Exit: 0 ok · 1 gate o paso fallido · 2 uso incorrecto.
"""
import argparse
import copy
import datetime
import json
import os
import re
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import numeros_es as NE  # noqa: E402
import video3d_modos as MODOS_3D  # noqa: E402
import encargo3d as EN3  # noqa: E402  (modo encargo: los videos de cliente de /videos-comprados)
import verificacion as VM  # noqa: E402
import video as VD  # noqa: E402
import hashtags as HT  # noqa: E402
import maqueta3d as M3  # noqa: E402  (el catálogo del vocabulario: maqueta3d.py catalogo)
import video3d_probar as PR  # noqa: E402  (m586: encuadre, guion --check --breve, probar, cierres, aplicar --lote)
import video3d_ver as VER  # noqa: E402  (m591: lo que el usuario ve antes de la voz: hojas, C3D20 y la previa)

FPS = 30
OBJETIVO_S, TOL = 45, 0.2            # duración por defecto y tolerancia de C3D9
TOL_AVISO = 0.15                     # m765: desde aquí sobre el objetivo, C3D9 avisa (falla en TOL)
DURACION_MIN_S, DURACION_MAX_S = 20, 180   # C3D9: de 20 s a 3 min, como los demás videos (el tope de Shorts; usuario, 2026-11-15)
# una parte de una serie 3D (2026-12-05, usuario): no va a YouTube; desde el 2026-12-08 dura hasta 3 min (Instagram); solo con --serie (las
# sagas y la noticia express no llevan serie, así que no se aflojan). A YouTube va solo el video completo de la serie
DURACION_MAX_PARTE_S = VD.PARTE_SERIE_MAX_S
C3D_ULTIMO = 25                      # el último gate C3D que existe (m594): lo leen el mensaje de `guion --check`, W15 de check_workflows.py (los rangos que escriben los workflows y las guías) y scripts/pruebas/rangos_gates.py (que lo coteja con este archivo)
ESCENAS = (4, 9)                     # contando el gancho y el cierre. El 9 NO es el tope del video: es el PISO del tope (C3D1: tope = max(9, duración objetivo // SEG_POR_ESCENA) → 9 hasta 69 s, 10 a 75 s, 12 a 90 s, 25 a 180 s)
SEG_POR_ESCENA = 7                   # un video largo lleva las escenas que necesite: ≈ una cada 7 s del objetivo
GANCHO_VOZ_S = 6.0                   # la voz del gancho (medido con /analyze-improve: ≤ 6 s)
SFX_AVISO_S = 60.0                   # m403, m413: un video 3D más largo que esto sin ningún `sfx` sale mudo de efectos (C3D9 aviso)
GUATEMALA_S = 6.0                    # «Guatemala» se oye antes de este segundo
EVENTO_GANCHO_S = 1.0                # el gancho es un evento 3D: algo pasa antes de este segundo (M3D9)
RITMO_AVISO_S, RITMO_S = 6.0, 9.0    # C3D7: segundos sin nada nuevo en pantalla (la cámara sigue moviéndose)
CIERRE_VOZ = 160                     # F9: la voz del cierre, de 160 caracteres para abajo
ADELANTO = 0.25                      # marcas y cifras empiezan a entrar un poco antes de la palabra
COLA_CORTE, COLA_CIERRE = 0.45, 2.8  # aire tras una escena que cierra secuencia; «Sígueme en» se queda en pantalla
SEGUIR_S = 3.0                       # el botón «Sígueme» a mitad del video
VELO_ANTES_S = 3.0                   # m371: el velo del cierre (frase final + «Sígueme en») entra ≥ 3 s antes del final
ESTILOS = os.path.join(RAIZ, "design", "sets3d", "estilos.json")
MAQUETA3D = os.path.join(RAIZ, "scripts", "maqueta3d.py")
REENVIO = ("voz", "voz-falsa", "descargar", "partir", "escuchar")   # escuchar = V11 (whisper): solo usa locucion.json y audio/
ESTILO_DESDE = "2026-11-27"          # C3D1 del estilo dominante: solo para los TRABAJOS preparados desde ese día
ESTILO_VENTANA, ESTILO_DOMINA = 6, 3   # C3D1: un estilo global que va en ≥ 3 de los últimos 6 videos (sin sagas) se compara ante el usuario
SERIE_MAX = 3                        # una serie 3D tiene 2 o 3 partes (S3D1); solo cuando el usuario la pide
ROTACION_GANCHOS = 2                 # la familia del gancho de los últimos 2 videos 3D no se repite (aviso)
REGISTRO = os.path.join(RAIZ, "memoria", "videos3d.json")
RE_DISTANCIA = re.compile(r"\b\d[\d.,]*\s*(?:km|kil[oó]metros?|m|metros?)\b", re.I)   # C3D11: un pin que dice una distancia
HANDLE = "@DerekUrizar"
# m339: una fórmula de atribución en la voz («según Cornell», «de acuerdo con el INE»): la fórmula y su primera palabra
RE_ATRIBUCION = re.compile(r"\b(?:seg[uú]n|de acuerdo con)\s+(?:(?:el|la|los|las|un|una)\s+)?[\w-]+", re.I)


# Ola I (2026-11-30): los gates nuevos que rechazan un guion (veto de lo no verificado, números del caption, claves
# sueltas en un mundo, cifra en disputa sin atribuir) son FALLA en los TRABAJOS preparados desde ese día y AVISO en los
# anteriores (un video ya entregado se puede retocar sin rehacer su guion), como V19 (m218).
OLA_I_DESDE = "2026-11-30"
# El OFICIO de la maqueta (auditoría 2026-12-01, m596–m609): lo que cambia CÓMO SE VE un video (cámara continua, sombras en
# más estilos, objetos, grano, contraste de la capa…) solo entra en los TRABAJOS preparados desde ese día, porque
# `construir` les pone `maqueta.oficio` (maqueta3d.OFICIO_MAX). Un video anterior no lo lleva: si se vuelve a renderizar,
# sale igual que cuando se entregó (usuario, 2026-12-01: «no hay que cambiar ningún video existente»).
OFICIO_DESDE = "2026-12-02"
# m819 (2026-12-10) · un oficio por nivel, cada uno con su fecha, y CONGELADO en el TRABAJO: `preparar` guarda `oficio` en
# video3d.json y nadie lo sube solo. Subir OFICIO_MAX ya no arrastra a los entregados del nivel anterior (los 23 de oficio 2).
# Un TRABAJO sin la clave (los de antes del 2026-12-10) toma el nivel de su fecha. Todo cambio NUEVO de imagen o de audio va
# detrás de `oficio >= 3`.
OFICIOS_DESDE = {2: OFICIO_DESDE, 3: "2026-12-10", 4: "2026-12-12", 5: "2026-12-13", 6: "2026-12-16"}   # 4: el estándar de lo 3D (referencias/diseno/estandar3d.md) · 5: el mapa de /relieve sin ruido (pieza mapadato) · 6: lo marcado antes de pintar va a color (mapadato)
# LA VOZ REAL NO SORPRENDE (2026-12-10; la clase «pasó guion --check y falló con la voz real»: m641 m661 m683 m700 m746 m750
# m765 m768 m806 m815; en 17 videos el primer `tiempos` de `producir` salió con código 1). En los TRABAJOS preparados desde
# VOZ_DESDE: (1) el tiempo estimado va al ritmo medido de la voz (RITMO_3D); (2) una cifra sale de pantalla cuando entra la
# siguiente (ya no hay «dos cifras a la vez»: si no le alcanza para leerse, falla ANTES de la voz); (3) `guion --check`
# repite los gates de lo que se ve con la voz MARGEN_VOZ más rápida y más lenta («VOZ±»: aviso; con --margen, falla).
VOZ_DESDE = "2026-12-10"
RITMO_3D = 0.965     # m824: la voz real dura 0.964 del estimado (mediana por video; 23 videos, 292 escenas; p5 0.87, p95 1.09)
MARGEN_VOZ = 0.15    # ± sobre el estimado ya calibrado: cubre del percentil 5 al 95 de lo medido
RE_GATES_VOZ = re.compile(r"^M3D(4|5|6|13|15)\b")   # los gates que dependen de CUÁNDO cae cada cosa
TRANSICIONES_GUION = ("corte", "fundido", "oscuro", "acercamiento")   # m600: acercamiento solo con oficio 2 (C3D12)
# C3D20 · el mapa es un momento (usuario, 2026-11-30, sobre «Chixoy hasta tu casa»: 62 de 101 s iban sobre el mapa del
# país con líneas; «primero puede ver algo en 3D mostrando cómo es en realidad y quizá solo un momento el mapa con las
# líneas para entenderlo»). Un mundo de escala `pais` es el MAPA: sirve para decir DÓNDE, un momento, después de haber
# visto la cosa de cerca. Solo se queda más si lo que se cuenta ES el territorio y el mundo lo dice en `mapa_razon`.
MAPA_DESDE = "2026-11-30"            # FALLA en los TRABAJOS preparados desde ese día; AVISO en los anteriores
MAPA_MOMENTO_S = 8.0                 # lo que el mapa puede quedarse seguido sin `mapa_razon` (con los tiempos estimados)
MAPA_MOMENTO_REAL_S = 10.0           # … y con la voz real (que corre distinto del estimado): entre 8 y 10 s, aviso
MAPA_TOTAL = 0.20                    # lo que suman los momentos de mapa sin `mapa_razon` (parte del video)
MAPA_AVISO = 0.30                    # con `mapa_razon`, desde aquí se le enseña al usuario antes de la voz
MAPA_RAZON_MIN = 30                  # una razón es una frase, no un «sí»
# … y el dónde se lee (usuario, 2026-12-09): un momento de mapa sin `mapa_razon` va país → departamento → punto, con la
# pieza `ubicacion` (los 22 departamentos) y la primera clave con el país entero (revisar_ubicacion)
UBICAR_DESDE = "2026-12-09"          # FALLA en los TRABAJOS preparados desde ese día; AVISO en los anteriores
UBICAR_DIST_KM = 800                 # a esa distancia (elevación ≈ 78°) el 9:16 ya muestra el país entero
# C3D21–C3D23 · la escena vive (usuario, 2026-12-11, el migrante de San Marcos: «del segundo 20 al 56 la animación es solo
# acercar y alejar la cámara en una misma escena»; «ayer se crearon un montón de personajes para no usar los simples»;
# «se pueden agregar más detalles»): C3D21 algo pasa en cada oración (no solo la cámara), C3D22 de cerca se ven personajes
# de la biblioteca y no muñecos, C3D23 un mundo de cerca trae cosas distintas en proporción a lo que la voz cuenta ahí
VIDA_DESDE = "2026-12-10"            # FALLA en los TRABAJOS preparados desde ese día (el migrante entra); AVISO en los anteriores
PERSONAJE_CERCA_M = 40               # C3D22: a esta distancia o menos un `actor` se ve de cerca: personaje de la biblioteca
PIEZA_GENTE_CERCA_M = 60             # C3D22: la gente que dibuja una pieza, con la cámara a esta distancia o menos
DETALLE_MIN, DETALLE_TOPE = 4, 10    # C3D23: cosas distintas de un mundo de cerca = 4 + una por cada 2 oraciones (tope 10)
RE_ORACION = re.compile(r"[^.!?¡¿…]+[.!?…]+|[^.!?…]+$")
# C3D24 · el segundo golpe (m860, /analyze-improve del 2026-12-11): en las 37 piezas de /video-3d medidas en TikTok, la
# retención a los 10 s acompaña a las vistas (correlación de rangos 0.76; la de 3 s, 0.51: bajo 38 % → 3,883 vistas medianas,
# sobre 43 % → 59,000). Las que traían algo nuevo en el 3D antes del segundo GOLPE2_S (un evento que no repite el del
# gancho, o la entrada a otro mundo) dejaron 41.5 % a los 10 s (n = 18); las demás, 38 % (n = 19). Es una diferencia chica:
# AVISO, nunca falla. La duración de la escena 2 NO se mide aquí: en /video-3d no se asocia con la retención (−0.02) y un
# tope de 8 s habría rechazado carreteras-capital, geotermica-zunil y kaminaljuyu. El temario de una serie (S3D8) no cuenta
GOLPE2_S = 8.0
SIN_FIRMA = ("t", "dice", "vez", "dur", "hasta_dice", "sfx", "al")   # lo que no distingue un evento de otro: cuándo y cómo suena
# m504, m506 (usuario, 2026-11-21: lo que no se pudo verificar no se dice): además del veto H37 de historia.py, en 3D
# «la causa sigue en disputa», «nadie lo ha resuelto»: una disputa solo se cuenta si es un hecho verificado como tal
# (estado en_disputa con ≥ 2 fuentes) que la escena ancla en `hechos`
RE_DISPUTA = re.compile(r"\b(?:sigue|siguen|continua|continuan|esta|estan|queda|quedan|permanece|permanecen)\s+(?:aun\s+|todavia\s+)?en\s+(?:disputa|discusion|debate|duda)\b"
                        r"|\b(?:sin|no se ha|no se han)\s+(?:resolver(?:se)?|resuelto|aclarar(?:se)?|aclarado)\b|\bnadie\s+(?:lo\s+|la\s+)?(?:ha\s+)?(?:sabe|resuelto|aclarado)\b")
# m491 (usuario, 2026-11-27): si la voz habla de mujeres, las figuras que las representan son `mujer`, nunca `persona`
RE_MUJERES = re.compile(r"\b(?:mujer(?:es)?|madres?|mam[aá]s?|comadronas?|embarazadas?|parturientas?|ni[nñ]as?|abuelas?|se[nñ]oras?|esposas?|hijas?|maternas?|parto|partos|viudas?|trabajadoras?|vendedoras?|tejedoras?)\b", re.I)
RE_NEGADA = re.compile(r"\b(?:ning[uú]n[ao]?s?|sin|ni|nunca|jam[aá]s)\s+(?:\w+\s+){0,3}$", re.I)   # m811: lo que niega a quien sigue
RE_VERBO_PASADO = re.compile(r"\b(?:era|eran|fue|fueron|hab[ií]a|hab[ií]an|hubo|estaba|estaban|ten[ií]a|ten[ií]an|\w{3,}(?:aba|aban|aron|ieron|[ií]a|[ií]an|[oó]))\b", re.I)


CLAVES_MUNDO_GUION = ("estilo", "estilo_razon", "protagonista", "mapa_razon")   # lo que un mundo del GUION lleva además de lo del catálogo (estilo por mundo y su razón, su protagonista; mapa_razon: C3D20)
# en un caption «163 m» son metros (verificacion.sueltos lee «m» y «mm» como millones): la unidad abreviada se escribe entera
RE_UNIDAD_CORTA = re.compile(r"(?<=\d)\s?(mm|cm|km|m)\b(?!\.?\s*(?:de\s+)?(?:quetzales|d[oó]lares|personas|habitantes))")
UNIDAD_LARGA = {"mm": " milímetros", "cm": " centímetros", "km": " kilómetros", "m": " metros"}
RE_PRESENTE = re.compile(r"\b(?:es|son|est[aá]|est[aá]n|tiene|tienen|hay|llega|llegan|alcanza|alcanzan|cubre|cubren|suma|suman|vive|viven|mide|miden|produce|producen)\b", re.I)


def de_ola_i(st):
    return str((st or {}).get("fecha") or "") >= OLA_I_DESDE


def oficio_de(st):
    """m819 · el oficio visual del TRABAJO: el que guardó `preparar` (o `video3d.py oficio`) y, si no lo trae, el de su fecha."""
    st = st or {}
    o = st.get("oficio")
    if isinstance(o, int) and not isinstance(o, bool) and 1 <= o <= M3.OFICIO_MAX:
        return o
    f = str(st.get("fecha") or "")
    return max([n for n, d in OFICIOS_DESDE.items() if f >= d and n <= M3.OFICIO_MAX] or [1])


def entregado(trabajo, st=None):
    """m618 · un TRABAJO ya entregado (estado listo con su ruta) que vive en sesiones/: sus archivos no se pisan sin querer.
    Las copias de `probar` (carpeta temporal) no cuentan."""
    try:
        st = st if st is not None else leer(os.path.join(trabajo, "video3d.json"))
    except (OSError, ValueError):
        return False
    dentro = os.path.abspath(trabajo).startswith(os.path.join(RAIZ, "sesiones") + os.sep)
    return bool(dentro and st.get("estado") == "listo" and st.get("ruta"))


def voz_nueva(st):
    """¿El TRABAJO es de los preparados desde VOZ_DESDE? (las reglas de «la voz real no sorprende»)"""
    return str((st or {}).get("fecha") or "") >= VOZ_DESDE


def leer(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def escribir(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
        f.write("\n")


def falla(msg):
    print("ERROR: " + msg, file=sys.stderr)
    return 1


def rel(p):
    return os.path.relpath(p, RAIZ)


def cuadro(s):
    return round(round(s * FPS) / FPS, 4)


def estado(trabajo):
    return leer(os.path.join(trabajo, "video3d.json"))


# ---------- el estilo: qué puede dibujar cada uno, cuánto se ha usado y cuál domina ----------
def capacidad_estilos():
    """{motor: {"escalas": [...], "entradas": n, "piezas": [...]}} del catálogo del vocabulario: lo que cada motor sabe
    dibujar. Un estilo de Blender solo dibuja lo que su motor tiene; por eso se decide POR MUNDO."""
    cap = {}
    try:
        entradas = leer(os.path.join(RAIZ, "design", "sets3d", "vocabulario.json")).get("entradas") or []
    except (OSError, ValueError):
        return cap
    for e in entradas:
        for m in e.get("motores") or []:
            c = cap.setdefault(m, {"escalas": [], "entradas": 0, "piezas": []})
            c["entradas"] += 1
            if e.get("clase") == "mundo" and e.get("tipo") not in c["escalas"]:
                c["escalas"].append(e.get("tipo"))
            if e.get("clase") in ("pieza", "evento", "anotacion"):
                c["piezas"].append(e.get("tipo"))
    return cap


def uso_estilos(hechos):
    """{estilo: {"mundos": n, "videos": n, "ultimo": slug}} de memoria/videos3d.json (por_mundo; si falta, el global)."""
    uso = {}
    for v in hechos:
        pm = v.get("por_mundo") or {}
        ids = [(x.get("estilo") if isinstance(x, dict) else x) for x in pm.values()] or [v.get("estilo")]
        for e in ids:
            if e:
                uso.setdefault(e, {"mundos": 0, "videos": 0, "ultimo": None})["mundos"] += 1
        for e in {x for x in ids if x}:
            uso[e]["videos"] += 1
            uso[e]["ultimo"] = v.get("slug")
    return uso


def estilo_dominante(st):
    """(estilo, veces, ventana): el estilo GLOBAL que llevan ≥ ESTILO_DOMINA de los últimos ESTILO_VENTANA videos 3D (sin
    este, sin las sagas, que tienen canon, y sin las partes 2…M de una serie, que heredan). (None, 0, n) si ninguno. No
    prohíbe nada: quien lo repite le enseña al usuario el mismo cuadro en otro candidato (C3D1)."""
    if st.get("fixture"):
        return None, 0, 0
    hechos = [v for v in hechos_3d() if v.get("slug") != st.get("slug") and not v.get("modo")
              and not ((v.get("serie") or {}).get("parte") or 1) > 1][-ESTILO_VENTANA:]
    cuenta = {}
    for v in hechos:
        if v.get("estilo"):
            cuenta[v["estilo"]] = cuenta.get(v["estilo"], 0) + 1
    top = max(cuenta, key=cuenta.get) if cuenta else None
    return (top, cuenta[top], len(hechos)) if top and cuenta[top] >= ESTILO_DOMINA else (None, 0, len(hechos))


def revisar_estilo(est, st):
    """C3D1 sobre `estilo` (de direccion.json o de guion.json): la confianza baja la resuelve el usuario, y un estilo que
    domina los últimos videos no se repite sin enseñarle al usuario el mismo cuadro en otro candidato. → [fallas]"""
    f = []
    if est.get("confianza") == "baja" and not est.get("elegido_por_usuario"):
        f.append("C3D1 estilo.confianza es «baja»: pregunta al usuario cuál estilo va (con cuadros de los candidatos) y "
                 "anota estilo.elegido_por_usuario: true")
    heredado = bool(serie_de(st)) and serie_de(st)["parte"] > 1
    dom, veces, n = estilo_dominante(st)
    if (dom and est.get("id") == dom and not est.get("elegido_por_usuario") and not est.get("comparado_auto")
            and not st.get("modo") and not heredado and (st.get("fecha") or "") >= ESTILO_DESDE):
        f.append("C3D1 el estilo «%s» va en %d de los últimos %d videos 3D: no se repite por costumbre. Pon confianza «baja», "
                 "candidatos con el mejor estilo distinto que SÍ dibuja esos mundos (digesto: «Qué estilo puede ir en cada "
                 "mundo») y el mismo cuadro en cada uno (estilos/<id>/): el usuario elige (y se anota "
                 "estilo.elegido_por_usuario: true; con args.auto, estilo.comparado_auto: true)" % (dom, veces, n))
    return f


# ---------- la serie 3D (2 o 3 partes; solo si el usuario la pide) ----------
def serie_de(st):
    """{slug, parte, de, titulo} si el TRABAJO es una parte de una serie 3D; si no, None."""
    s = st.get("serie")
    return s if isinstance(s, dict) and s.get("slug") and s.get("parte") and s.get("de") else None


def voz_grabada_de(trabajo, x):
    """La voz ya grabada de ESTA escena (audio/voz_N_r.mp3) o None: lo que oyó Scribe (palabras_N.json) tiene tantas
    palabras como su voz escrita (el criterio de V6). Al insertar una escena o cambiar una frase, la voz de ese número
    todavía es la de otra (o la de antes)."""
    r, p = (os.path.join(trabajo or "", "audio", f % x["n"]) for f in ("voz_%d_r.mp3", "palabras_%d.json"))
    if not (trabajo and os.path.exists(r) and os.path.exists(p)):
        return None
    try:
        ws = leer(p)
        ws = VD.sin_etiquetas(ws["words"] if isinstance(ws, dict) else ws)
    except (OSError, ValueError, KeyError, TypeError):
        return None
    return r if len(ws) == len(re.findall(r"\S+", x.get("voz") or "")) else None


def duracion_con_voz(trabajo, loc):
    """C3D9 → (segundos, escenas con voz real): cada escena con su voz grabada (`voz_grabada_de`) cuenta lo que contará
    `tiempos` (la voz + su cola, al cuadro); la que todavía no la tiene, su estimado. Antes de la voz, el estimado."""
    total, n_real = 0.0, 0
    for x in loc:
        r = voz_grabada_de(trabajo, x)
        if r:
            total, n_real = cuadro(total) + cuadro(VD.ffprobe_dur(r) + x["cola"]), n_real + 1
        else:
            total += x["estimado_s"]
    return (cuadro(total) if n_real else total), n_real


def es_parte_3d(st):
    """¿Una parte de una serie 3D nueva (la que no va a YouTube)? Su tope (C3D9) es el de Instagram."""
    return bool(serie_de(st or {}) and VD.es_parte_serie(st))


def tope_duracion(st):
    """C3D9: el tope de un video 3D: 180 s (Shorts); una parte de serie nueva no va a YouTube: 180 s (Instagram, 2026-12-08)."""
    return DURACION_MAX_PARTE_S if es_parte_3d(st) else DURACION_MAX_S


def ruta_plan_serie(slug):
    return os.path.join(RAIZ, "sesiones", "video3d-serie-" + slug, "serie.json")


def plan_serie(slug):
    p = ruta_plan_serie(slug)
    return leer(p) if os.path.exists(p) else None


def parte_serie(plan, n):
    return next((x for x in (plan or {}).get("partes") or [] if x.get("n") == n), None)


TEMARIO_ESCENAS_3D = (2, 3)   # S3D8: el temario va justo tras el gancho (la 2), o tras la escena 2 si esa abre la promesa
SR_TEMARIO_PALABRAS = 28      # espejo de serie.TEMARIO_PALABRAS (para el digesto, sin importar serie.py)


def partes_plan(plan):
    """[{n, titulo, tema}] de las partes del plan de una serie 3D (serie.json)."""
    return [{"n": p.get("n"), "titulo": p.get("titulo"), "tema": p.get("tema")} for p in (plan or {}).get("partes") or []]


def revisar_serie(g, st, loc):
    """S3D1–S3D6 sobre el guion de una parte de una serie 3D. → (fallas, avisos)"""
    import serie as SR  # noqa: E402  (las mismas palabras de /serie: la invitación y «Parte 1 · perfil»)
    S = serie_de(st)
    f, av = [], []
    n, M = S["parte"], S["de"]
    plan = plan_serie(S["slug"])
    gs = g.get("serie") or {}
    if (gs.get("slug"), gs.get("parte"), gs.get("de")) != (S["slug"], n, M):
        f.append("S3D1 guion.serie = {\"slug\": \"%s\", \"parte\": %d, \"de\": %d, \"titulo\": …} (lo de video3d.json)" % (S["slug"], n, M))
    escenas = escenas_de(g)
    # S3D2 el gancho dice qué parte es y la parte se entiende sola. Desde el 2026-12-06 (VD.serie_temario) lo dice el SELLO, que
    # pone el script en el titular del gancho (capa_serie): el gancho lleva titular desde el cuadro 0 y su kicker no lo repite.
    # Antes, el kicker «Parte N de M» del titular del gancho.
    ti0 = (escenas[0].get("titular") or {}) if escenas else {}
    kick = ti0.get("kicker") or ""
    if VD.serie_temario(st):
        if not ti0.get("texto"):
            f.append("S3D2 el gancho lleva titular desde el cuadro 0: ahí pone el script el sello «Parte %d de %d»" % (n, M))
        elif ti0.get("dice"):
            f.append("S3D2 el titular del gancho entra en el cuadro 0 (sin `dice`): el sello «Parte %d de %d» va con él y sale en la portada" % (n, M))
        if re.search(r"\bparte\b", kick, re.I):
            f.append("S3D2 el kicker del gancho («%s») no repite la parte: el sello ya dice «Parte %d de %d»" % (kick, n, M))
        fT, aT = SR.revisar_temario(escenas, partes_plan(plan), n, M, TEMARIO_ESCENAS_3D, gate="S3D8")
        f += fT
        av += aT
        for e in escenas:
            if e.get("temario_serie"):
                sobra = [c for c in ("titular", "marcas", "cifras", "eventos", "anotaciones") if e.get(c)]
                if sobra:
                    f.append("S3D8 la escena %s (el temario) no lleva %s: lo que entra es la lista de las partes (la pone el script); "
                             "la cámara sigue en el mundo del gancho" % (e.get("n"), ", ".join(sobra)))
                if escenas and mundo_de_escena(g, e) != mundo_de_escena(g, escenas[0]):
                    f.append("S3D8 la escena %s (el temario) se queda en el mundo del gancho («%s»)" % (e.get("n"), mundo_de_escena(g, escenas[0])))
    else:
        if not re.search(r"parte\s*%d\b" % n, kick, re.I):
            f.append("S3D2 el titular del gancho lleva el kicker «Parte %d de %d» (hoy: «%s»)" % (n, M, kick))
        if any(e.get("temario_serie") for e in escenas):
            f.append("S3D8 el temario de la serie (`temario_serie`) va solo en las series desde el %s" % VD.SERIE_TEMARIO_DESDE)
    for e in escenas:
        m = SR.NO_SOLA.search(e.get("texto") or "")
        if m:
            f.append("S3D2 escena %s: «%s»: cada parte se entiende sola (recuerda el hecho en una frase, no mandes a otro video)" % (e.get("n"), m.group(0)))
    cierre = escenas[-1] if escenas and escenas[-1].get("tipo") == "cierre" else {}
    inv = (cierre.get("invitacion") or "").strip()
    if n < M:
        # S3D3 el puente: la última oración de la voz invita a seguir y dice qué cuenta la parte siguiente
        if not inv:
            f.append("S3D3 parte %d de %d: el cierre lleva `invitacion`, la última oración de la voz (tras la frase final): "
                     "«Sígueme: en la %s parte, <lo que cuenta>»" % (n, M, SR.ORDINAL.get(n + 1, "siguiente")))
        else:
            if not SR.RE_SIGUEME.search(inv):
                f.append("S3D3 la invitación pide seguir la cuenta («Sígueme: en la %s parte…»)" % SR.ORDINAL.get(n + 1, "siguiente"))
            if not re.search(r"\b(%s|siguiente|pr[oó]xima)\s+parte\b|\bparte\s+(%s|%d)\b" % (SR.ORDINAL.get(n + 1, "siguiente"), SR.CARDINAL.get(n + 1, "x"), n + 1), inv, re.I):
                f.append("S3D3 la invitación nombra la parte que sigue («en la %s parte…»)" % SR.ORDINAL.get(n + 1, "siguiente"))
            if VD.palabras(inv) > SR.INVITACION_PALABRAS:
                f.append("S3D3 la invitación tiene %d palabras; va ≤ %d" % (VD.palabras(inv), SR.INVITACION_PALABRAS))
    elif inv:
        f.append("S3D3 la última parte no lleva `invitacion`: todo se paga y el cierre es el de la serie")
    # S3D4 desde la parte 2: «Empieza por la Parte 1 · fijada en mi perfil» en pantalla (la pone el script) y en cada caption
    cap = g.get("caption") if isinstance(g.get("caption"), dict) else {}
    for k, _ in VD.plataformas_de(st):   # 2026-12-05: una parte no va a Shorts (sin caption.shorts)
        t = cap.get(k) or ""
        if t and not re.search(r"parte\s*%d\s*(de|/)\s*%d" % (n, M), t, re.I):
            f.append("S3D4 caption.%s dice «Parte %d de %d»%s" % (k, n, M, " (en Shorts, «(%d/%d)» en el título)" % (n, M) if k == "shorts" else ""))
        if t and n > 1 and not SR.RE_PARTE1_PERFIL.search(t):
            f.append("S3D4 caption.%s manda a la Parte 1: «Empieza por la Parte 1, fijada en mi perfil»" % k)
    # S3D5 un mundo: la serie comparte estilo y paleta con su parte 1
    p1 = parte_serie(plan, 1) if n > 1 else None
    if n > 1 and not plan:
        f.append("S3D5 falta %s: prepara la parte 1 primero (preparar --serie %s --parte 1 --de %d)" % (rel(ruta_plan_serie(S["slug"])), S["slug"], M))
    elif p1:
        g1 = os.path.join(RAIZ, p1.get("trabajo") or "", "guion.json")
        e1 = ((leer(g1).get("estilo") or {}).get("id")) if os.path.exists(g1) else (plan.get("estilo"))
        if e1 and (g.get("estilo") or {}).get("id") != e1:
            f.append("S3D5 la serie comparte un mundo: el estilo global es «%s», el de la parte 1 (llegó «%s»)" % (e1, (g.get("estilo") or {}).get("id")))
        if plan.get("paleta") and st.get("paleta") != plan["paleta"]:
            f.append("S3D5 la serie comparte la paleta «%s» (este TRABAJO tiene «%s»)" % (plan["paleta"], st.get("paleta")))
    # S3D6 cada parte trae lo nuevo: no repite el titular ni la frase final de otra parte
    for x in (plan or {}).get("partes") or []:
        gx = os.path.join(RAIZ, x.get("trabajo") or "", "guion.json")
        if x.get("n") == n or not os.path.exists(gx):
            continue
        ex = escenas_de(leer(gx))
        if ex and escenas and M3.normal(ex[0].get("texto") or "") == M3.normal(escenas[0].get("texto") or ""):
            f.append("S3D6 el gancho es el mismo de la parte %d: cada parte abre con lo suyo" % x["n"])
        if ex and cierre and M3.normal(ex[-1].get("final") or "") == M3.normal(cierre.get("final") or ""):
            f.append("S3D6 la frase final es la misma de la parte %d" % x["n"])
    return f, av


# ---------- datos: las cifras verificadas que respaldan cada número ----------
def cifras_ok(trabajo):
    """(valores [(número, factor)], cifras verificadas por id) de base/datos.json: lo único que respalda un número."""
    datos = leer(os.path.join(trabajo, "base", "datos.json"))
    valores, por_id = set(), {}
    for c in datos.get("cifras") or []:
        if c.get("veredicto") not in ("verificada", "ajustada"):
            continue
        v = c.get("valor_final", c.get("valor"))
        for x in (v if isinstance(v, (list, tuple)) else [v]):   # m474: un rango [min, max] respalda sus dos extremos
            if isinstance(x, (int, float)) and not isinstance(x, bool):
                valores.add((round(float(x), 6), VM.factor_unidad(c.get("unidad"))))
        por_id[c["id"]] = c
    return sorted(valores, key=lambda x: (x[0], str(x[1]))), por_id


ESCALAS_CERCA = ("esquema", "ciudad")     # los mundos de cerca: cada uno es una ESCENA VIVA (C3D14–C3D18, M3D15–M3D19)
CLAVES_ESCENA = ("que_pasa", "quien", "con_que", "se_mueve")
NADIE = ("", "nadie", "ninguno", "ninguna", "no hay")
HORAS = ("amanecer", "dia", "atardecer", "noche")   # mundo.hora (C3D19; las resuelve el estilo: design/sets3d/estilos.json → horas)
NOMBRA_S = 3.0                            # C3D16: cada tramo dice dónde estamos en sus primeros segundos


def hechos_ok(trabajo):
    """Los ids que sostienen lo que se dibuja: hechos (confirmado | una_fuente) y cifras (verificada | ajustada) de los
    verificacion_*.json del TRABAJO, más las cifras de base/datos.json."""
    return set(cifras_ok(trabajo)[1]) | set(verificados(trabajo))


def verificados(trabajo):
    """{id: hecho o cifra} de los verificacion_*.json del TRABAJO que se pueden afirmar: hechos y cifras con estado
    confirmado | una_fuente (el historia-verificador) y cifras verificada | ajustada."""
    out = {}
    try:
        nombres = sorted(n for n in os.listdir(trabajo) if n.startswith("verificacion") and n.endswith(".json"))
    except OSError:
        nombres = []
    for n in nombres:
        try:
            d = leer(os.path.join(trabajo, n))
        except (OSError, ValueError):
            continue
        for h in (d.get("hechos") or []) + (d.get("cifras") or []):
            if isinstance(h, dict) and h.get("id") and (h.get("estado") in ("confirmado", "una_fuente") or h.get("veredicto") in ("verificada", "ajustada")):
                out.setdefault(h["id"], h)
    return out


def respaldo_respuesta(trabajo):
    """R18: lo que puede contestar la pregunta abierta de un gancho 3D → {id: estado}: las cifras de base/datos.json y los
    hechos y cifras de los verificacion_*.json, cada uno con su estado (uno de parte, `en_disputa` o de `una_fuente` no
    sostiene un gancho: VD.RESPUESTA_NO_SOSTIENE)."""
    out = {i: (c.get("veredicto") or "verificada") for i, c in cifras_ok(trabajo)[1].items()}
    try:
        nombres = sorted(n for n in os.listdir(trabajo) if n.startswith("verificacion") and n.endswith(".json"))
    except OSError:
        nombres = []
    for n in nombres:
        try:
            d = leer(os.path.join(trabajo, n))
        except (OSError, ValueError):
            continue
        for h in (d.get("hechos") or []) + (d.get("cifras") or []):
            if isinstance(h, dict) and h.get("id"):
                de_parte = h.get("tipo_hecho") if h.get("tipo_hecho") in VD.RESPUESTA_NO_SOSTIENE else None
                out.setdefault(h["id"], de_parte or h.get("estado") or h.get("veredicto") or "confirmado")
    return out


# R16–R18, la apertura de la voz (referencias/ganchos.md §2b): es otra cosa que la familia 3D, que es el EVENTO del segundo
# cero. Las sagas cuya primera frase es el formato («Si Guatemala fuera un pueblo de cien…», el condicional de un
# «¿qué pasaría si…?») no rotan la apertura; una noticia express, de una sola parada, no pide la pregunta abierta
def apertura_fija(st, trabajo):
    return (st or {}).get("modo") in VD.MODOS_3D_APERTURA_FIJA or es_hipotesis(trabajo)


def aperturas_pide(st):
    return ("en_guatemala",) if (st or {}).get("modo") == "express" else VD.APERTURAS_PIDE


def candidatos_apertura(cands):
    """Los candidatos de ganchos.json de /video-3d con la forma que mide VD.reglas_apertura: la pantalla es el titular."""
    return [{"id": c.get("id"), "familia": c.get("familia"), "texto": (c.get("escena") or {}).get("texto"),
             "pantalla": ((c.get("escena") or {}).get("titular") or {}).get("texto"), "linea": "", "respuesta": c.get("respuesta")}
            for c in cands or [] if isinstance(c, dict)]


def aperturas_feed(st):
    """Cómo abrió la voz en las últimas piezas del feed (R17); una maqueta de prueba no rota."""
    return [] if (st or {}).get("fixture") else VD.aperturas_recientes((st or {}).get("slug"))


def disputas_ok(trabajo):
    """{id: hecho} de los verificacion_*.json en estado en_disputa con ≥ 2 fuentes distintas: la DISPUTA es el hecho
    verificado (dos fuentes que no coinciden); solo así la voz puede decir que algo está en disputa (m504, m524)."""
    out = {}
    try:
        nombres = sorted(n for n in os.listdir(trabajo) if n.startswith("verificacion") and n.endswith(".json"))
    except OSError:
        nombres = []
    for n in nombres:
        try:
            d = leer(os.path.join(trabajo, n))
        except (OSError, ValueError):
            continue
        for h in (d.get("hechos") or []) + (d.get("cifras") or []):
            if isinstance(h, dict) and h.get("id") and h.get("estado") == "en_disputa":
                urls = {f.get("url") for f in h.get("fuentes") or h.get("evidencia") or [] if isinstance(f, dict) and f.get("url") and not no_cuenta(f)}
                if len(urls) >= 2:
                    out.setdefault(h["id"], h)
    return out


def textos_guion(g):
    """Todo lo que el guion DICE o ESCRIBE: [(dónde, texto, n de escena o None)]. La voz y el `final` de cada escena, sus
    titulares, marcas, cifras y anotaciones, y los captions."""
    out = []
    for e in escenas_de(g):
        n = e.get("n")
        for k in ("texto", "final"):
            if isinstance(e.get(k), str) and e[k].strip():
                out.append(("escena %s (%s)" % (n, "voz" if k == "texto" else k), e[k], n))
        for clase, o in elementos(e):
            for c in ("texto", "sub", "kicker", "rotulo", "fuente"):
                if isinstance(o.get(c), str) and o[c].strip():
                    out.append(("escena %s (%s.%s)" % (n, clase, c), o[c], n))
    for k, v in (g.get("caption") if isinstance(g.get("caption"), dict) else {}).items():
        if isinstance(v, str):
            out.append(("caption.%s" % k, v, None))
    return out


def revisar_no_verificado(g, trabajo):
    """m504, m506 · V2/H37 en 3D: (1) ninguna frase declara lo que la investigación no encontró (el veto H37 de
    historia.py: «no se sabe», «nunca se ha publicado»…); (2) nada «sigue en disputa» salvo que la escena ancle en `hechos`
    un hecho verificado como disputa; (3) cada id de `escena.hechos` es un hecho que se puede afirmar. → (graves, avisos):
    las graves son FALLA en los TRABAJOS de la ola I."""
    import historia as HI   # el veto vive ahí (H37); historia no importa video3d
    graves, avisos = [], []
    ok_ids, disp = hechos_ok(trabajo), disputas_ok(trabajo)
    hechos_de = {}
    for e in escenas_de(g):
        hs = e.get("hechos")
        if hs is None:
            continue
        if not isinstance(hs, list):
            graves.append("V2 escena %s: `hechos` es una lista de ids de los verificacion_*.json (lo que esa escena afirma)" % e.get("n"))
            continue
        hechos_de[e.get("n")] = set(hs)
        malos = [i for i in hs if i not in ok_ids and i not in disp]
        if malos:
            graves.append("V2 escena %s: `hechos` %s no es un hecho confirmado, de una_fuente o una disputa con dos fuentes de los verificacion_*.json: "
                          "lo que no se verificó no se dice (usuario, 2026-11-21)" % (e.get("n"), ", ".join(map(str, malos))))
    for donde, texto, n in textos_guion(g):
        plano = VD._plano(VD.sin_pausas(texto or ""))
        m = HI.RE_HUECO.search(plano)
        if m:
            graves.append("H37 %s: «%s» declara lo que no se pudo verificar (usuario, 2026-11-21): lo que no se verificó no se dice; "
                          "quita la frase" % (donde, m.group()))
            continue
        m = RE_DISPUTA.search(plano)
        if m and not (n is not None and hechos_de.get(n, set()) & set(disp)):
            graves.append("H37 %s: «%s»: una disputa solo se cuenta si es un hecho verificado como tal (estado en_disputa con ≥ 2 fuentes) "
                          "y la escena lo ancla en `hechos`; si no, lo que no se verificó no se dice (usuario, 2026-11-21)" % (donde, m.group()))
    # H38 (capital-1776, 2026-12-08): un plan que cambió no se cuenta como lo que se construyó; la voz nombra lo que lo reemplazó
    graves += HI.revisar_desenlaces(g, verificados(trabajo))
    # lo que la voz afirma sin número: con hechos investigados y sin ningún ancla, el guion no dice qué sostiene cada frase
    hay_hechos = any(not i.startswith("anio-") for i in verificados(trabajo) if i not in cifras_ok(trabajo)[1])
    if hay_hechos and not hechos_de and not g.get("hechos_voz"):
        avisos.append("V2 la investigación trae hechos verificados y el guion no ancla ninguno: pon en cada escena que afirma algo sin número "
                      "sus `hechos` (ids de verificacion_*.json) o `guion.hechos_voz`; así el gate y el crítico cotejan hechos, no solo cifras (m504)")
    return graves, avisos


def revisar_escenas(g, MUNDOS, trabajo):
    """C3D14 la ficha de escena de cada mundo de cerca · C3D15 lo que se dibuja se sostiene · C3D17 gente · C3D18 un
    objeto, un papel. → (fallas, avisos)."""
    fallas, avisos = [], []
    ok_ids = hechos_ok(trabajo)
    papeles = {}    # objeto → {texto de la marca que lo nombra}
    for mid, mu in MUNDOS.items():
        mu = mu or {}
        if (mu.get("escala") or "pais") not in ESCALAS_CERCA:
            continue
        esc = mu.get("escena")
        if not isinstance(esc, dict) or any(not isinstance(esc.get(k), str) or not esc[k].strip() for k in CLAVES_ESCENA):
            fallas.append("C3D14 el mundo «%s» es una escena de cerca y lleva su ficha `escena`: {que_pasa (lo que ocurre ahí en la realidad), quien "
                          "(quién lo hace, o «nadie»), con_que (con qué: herramientas, máquinas, vehículos), se_mueve (qué se mueve en pantalla), "
                          "sostiene: [{que, hecho | generico}]}" % mid)
            continue
        sos = esc.get("sostiene")
        if not isinstance(sos, list) or not sos:
            fallas.append("C3D15 el mundo «%s»: `escena.sostiene` lista lo que se dibuja y qué lo sostiene ([{que, hecho: <id verificado>} | {que, generico: true}])" % mid)
        else:
            for it in sos:
                if not isinstance(it, dict) or not (it.get("que") or "").strip():
                    fallas.append("C3D15 el mundo «%s»: cada entrada de `sostiene` dice `que` se dibuja" % mid)
                elif it.get("hecho"):
                    if it["hecho"] not in ok_ids:
                        fallas.append("C3D15 el mundo «%s»: «%s» se apoya en «%s», que no es un hecho ni una cifra verificados del TRABAJO "
                                      "(verificacion_*.json, base/datos.json)" % (mid, it["que"], it["hecho"]))
                elif it.get("generico") is not True:
                    fallas.append("C3D15 el mundo «%s»: «%s» lleva `hecho` (el id que lo sostiene) o `generico: true` (ilustración que no afirma nada)" % (mid, it["que"]))
            if all(isinstance(it, dict) and it.get("generico") is True for it in sos):
                if not (esc.get("ilustrativa") or "").strip():
                    fallas.append("C3D15 el mundo «%s»: nada de lo que dibuja se apoya en un hecho verificado; o verifica cómo es el lugar (la fase "
                                  "«Referencia visual») o declara `escena.ilustrativa` con la razón (un mecanismo, un lugar cualquiera)" % mid)
        # C3D17 · gente: si alguien hace lo que pasa, se ve gente haciéndolo
        gente = 0
        for pz in mu.get("piezas") or []:
            if pz.get("tipo") == "actor":
                gente += bool((M3.ficha(pz.get("objeto"), "objeto") or {}).get("gente"))
            else:
                fp = M3.ficha(pz.get("tipo"), "pieza") or {}
                if fp.get("gente"):
                    P = fp.get("parametros") or {}
                    if "personas" not in P and "n" in P and pz.get("objeto", "persona") == "persona":   # el pueblo de 100: dibuja n
                        gente += int(pz.get("n", (P["n"] or {}).get("defecto", 1)) or 0)
                    elif "personas" not in P and ("gente" in P or "gente_techo" in P):   # piezas que dibujan su gente (trailerhacinado, trenbestia)
                        gente += sum(int(pz.get(k, (P.get(k) or {}).get("defecto", 0)) or 0) for k in ("gente", "gente_techo") if k in P)
                    else:
                        gente += int(pz.get("personas", (P.get("personas") or {}).get("defecto", 1)) or 0)
        if esc["quien"].strip().lower() not in NADIE and gente < 2:
            fallas.append("C3D17 el mundo «%s»: `escena.quien` dice «%s» y en la escena hay %d persona(s): pon al menos 2 haciendo algo "
                          "(objetos con `gente` del catálogo, o piezas con `personas`)" % (mid, esc["quien"], gente))
    # C3D18 · un objeto, un papel: el mismo objeto no se rotula como dos cosas distintas
    for e in escenas_de(g):
        mundos_e = [mundo_de_escena(g, e)] + [cb.get("mundo") for cb in e.get("cambios") or []]
        for mk in e.get("marcas") or []:
            clave = json.dumps(mk.get("lugar"), sort_keys=True)
            for mid in mundos_e:
                for pz in (MUNDOS.get(mid) or {}).get("piezas") or []:
                    if pz.get("tipo") == "actor" and pz.get("lugar") is not None and json.dumps(pz["lugar"], sort_keys=True) == clave:
                        if not (M3.ficha(pz.get("objeto"), "objeto") or {}).get("gente"):
                            papeles.setdefault(pz["objeto"], set()).add((mk.get("texto") or "").strip().lower())
    for obj, textos in sorted(papeles.items()):
        if len(textos) > 1:
            fallas.append("C3D18 el objeto «%s» hace de %d cosas distintas (%s): cada cosa de la historia, su propio objeto (pídelo al constructor "
                          "con un brief)" % (obj, len(textos), ", ".join("«%s»" % t for t in sorted(textos))))
    return fallas, avisos


def oraciones_de(texto):
    """Las oraciones de la voz de una escena (sin pausas ni marcas): cuenta lo que la voz cuenta."""
    plano = VD.sin_pausas(texto or "")
    return [o.strip() for o in RE_ORACION.findall(plano) if len(re.sub(r"\W", "", o)) > 2]


def es_personaje(objeto):
    """¿El objeto es un personaje de la biblioteca (design/personajes/: su ficha lleva `personaje`)?"""
    return bool((M3.ficha(objeto, "objeto") or {}).get("personaje"))


def revisar_segundo_golpe(g, loc, st):
    """C3D24 (m860): antes del segundo GOLPE2_S pasa algo nuevo en el 3D después del evento del gancho → avisos (nunca
    falla: ver arriba). Sobre los datos del guion y los tiempos estimados de la voz, nunca sobre píxeles."""
    avisos = []
    escenas = escenas_de(g)
    por_n = {x["n"]: x for x in loc or []}
    if len(escenas) < 3:
        return avisos
    e1, e2 = escenas[0], escenas[1]
    x1, x2 = por_n.get(e1.get("n", 1)), por_n.get(e2.get("n", 2))
    if not x1 or not x2 or e2.get("tipo") == "cierre" or e2.get("temario_serie"):
        return avisos
    firma = lambda ev: json.dumps({k: v for k, v in ev.items() if k not in SIN_FIRMA}, sort_keys=True, ensure_ascii=False)   # noqa: E731
    del_gancho = {firma(ev) for ev in e1.get("eventos") or [] if isinstance(ev, dict)}
    t0, hab = x1["estimado_s"], estimadas(x2["voz"])

    def cuando(o):   # una cosa sin `dice` entra al empezar la escena (C3D2)
        pos = buscar(hab, o["dice"], o.get("vez", 1)) if o.get("dice") else None
        return t0 + (hab[pos[0]]["start"] if pos else 0.0)
    nuevos = [cuando(ev) for ev in e2.get("eventos") or [] if isinstance(ev, dict) and firma(ev) not in del_gancho]
    nuevos += [cuando(cb) for cb in e2.get("cambios") or [] if isinstance(cb, dict)]
    if mundo_de_escena(g, e2) != mundo_de_escena(g, e1):
        nuevos.append(t0)   # se entra a otro mundo: eso ya es lo que pasa
    if not nuevos or min(nuevos) > GOLPE2_S:
        avisos.append("C3D24 antes del segundo %.0f no pasa nada nuevo en el 3D (%s): si la historia lo permite, la escena 2 lleva un "
                      "evento propio, que no repita el del gancho, anclado a sus primeras palabras (`dice`), o entra a otro mundo. Lo que "
                      "queda a los 10 s es lo que mejor acompaña a las vistas (m860)"
                      % (GOLPE2_S, "su primer evento nuevo llega a los ≈ %.1f s" % min(nuevos) if nuevos else "la escena 2 no tiene ningún evento nuevo"))
    return avisos


def express_de_plantilla(st):
    """/noticia-express sobre una plantilla aprobada: su detalle ya se garantizó al admitirla, así que los gates de calidad
    solo avisan. Un express A MEDIDA (`a_medida` en video3d.json: lo pone `express.py evento --a-medida`; usuario,
    2026-12-14) se construye en la corrida y pasa la vara de cualquier /video-3d."""
    return (st or {}).get("modo") == "express" and not (st or {}).get("a_medida")


def revisar_vida(g, MUNDOS, st):
    """C3D21 algo pasa en cada oración · C3D22 de cerca, personajes · C3D23 detalle por mundo (usuario, 2026-12-11) →
    (fallas, avisos). Sobre los datos del guion, nunca sobre píxeles."""
    fallas, avisos = [], []
    # express (una plantilla aprobada, sin constructor, una sola parada): solo avisa; lo arregla la plantilla
    out = fallas if str((st or {}).get("fecha") or "") >= VIDA_DESDE and not express_de_plantilla(st) else avisos
    escenas = escenas_de(g)
    claves = claves_con_dice(g)
    mira = lambda k: json.dumps(k.get("mira"), sort_keys=True) if isinstance(k, dict) and k.get("mira") is not None else None
    # C3D21 · algo pasa en cada oración: un evento, una clave de pieza que la voz ancla, un cambio de mundo, otro sujeto
    prev_mundo, prev_mira = None, None
    oraciones_mundo = {}
    for e in escenas:
        mid = mundo_de_escena(g, e)
        mu = MUNDOS.get(mid) or {}
        ors = oraciones_de(e.get("texto"))
        oraciones_mundo[mid] = oraciones_mundo.get(mid, 0) + len(ors)
        miras = [m for m in (mira(k) for k in e.get("camara") or []) if m]
        texto = VD._norm(e.get("texto") or "")
        acciones = len(e.get("eventos") or []) + len(e.get("cambios") or [])
        acciones += sum(1 for m2, _pz, _n, _i, k in claves if m2 == mid and VD._norm(k["dice"]) in texto)
        if mid != prev_mundo:
            acciones += 1                                   # se entra a otro mundo: eso ya es lo que pasa
            acciones += len(set(miras[1:]) - {miras[0]}) if miras else 0
        else:
            acciones += len(set(miras) - {prev_mira})       # la cámara va a otro sujeto (no solo más cerca o más lejos)
        if miras:
            prev_mira = miras[-1]
        prev_mundo = mid
        if (mu.get("escala") or "pais") not in ESCALAS_CERCA or not ors:
            continue
        if acciones == 0:
            out.append("C3D21 escena %s (mundo «%s»): la cámara solo se acerca o se aleja de lo mismo y nada pasa: cada oración, una "
                       "acción nueva en el 3D (un evento, una clave de pieza o de actor con `dice`, otro sujeto que la cámara va a ver; "
                       "una cifra o una marca no cuentan); usuario, 2026-12-11" % (e.get("n"), mid))
        elif len(ors) >= 3 and acciones < len(ors) - 1:
            out.append("C3D21 escena %s (mundo «%s»): %d oraciones y %d acción(es) en el 3D: algo pasa en cada oración (un evento o una "
                       "clave con el `dice` de esa frase)" % (e.get("n"), mid, len(ors), acciones))
        elif acciones < len(ors):
            avisos.append("C3D21 escena %s (mundo «%s»): %d oraciones y %d acción(es) en el 3D: la que no tiene la suya se ve igual que "
                          "la anterior" % (e.get("n"), mid, len(ors), acciones))
    # C3D22 · de cerca, personajes: la distancia más corta de la cámara a cada cosa del mundo (por su `mira`)
    for mid, mu in MUNDOS.items():
        mu = mu or {}
        if (mu.get("escala") or "pais") not in ESCALAS_CERCA:
            continue
        keys = [k for e in escenas if mundo_de_escena(g, e) == mid for k in e.get("camara") or [] if isinstance(k, dict)]
        keys += [k for e in escenas for cb in e.get("cambios") or [] if cb.get("mundo") == mid for k in cb.get("camara") or [] if isinstance(k, dict)]
        def cerca_de(*ids):
            ds = []
            for k in keys:
                m = k.get("mira")
                tocado = (isinstance(m, dict) and m.get("actor") in ids) or (isinstance(m, str) and (m in ids or m.split(".")[0] in ids))
                if tocado and isinstance(k.get("dist_m"), (int, float)):
                    ds.append(k["dist_m"])
            return min(ds) if ds else None
        for pz in mu.get("piezas") or []:
            if pz.get("tipo") == "actor":
                obj = pz.get("objeto")
                if not (M3.ficha(obj, "objeto") or {}).get("gente") or es_personaje(obj):
                    continue
                lug = pz.get("lugar") if isinstance(pz.get("lugar"), str) else None
                d = cerca_de(*[x for x in (pz.get("id"), lug) if x])
                if d is not None and d <= PERSONAJE_CERCA_M:
                    out.append("C3D22 el mundo «%s»: el actor «%s» es `%s` (un muñeco sin rostro) y la cámara llega a %g m: de cerca va un "
                               "personaje de la biblioteca (maqueta3d.py catalogo: los objetos con `personaje`, por su papel; "
                               "referencias/diseno/personajes.md); usuario, 2026-12-11" % (mid, pz.get("id"), obj, d))
            else:
                fp = M3.ficha(pz.get("tipo"), "pieza") or {}
                Pp = (fp.get("parametros") or {}).get("personajes")
                activo = pz.get("personajes", (Pp or {}).get("defecto")) if Pp is not None else True   # pieza vieja: opt-in
                if not fp.get("gente") or (activo and any(es_personaje(t) for t in fp.get("usa") or [])):
                    continue
                d = cerca_de(pz.get("id"))
                if d is not None and d <= PIEZA_GENTE_CERCA_M:
                    out.append("C3D22 el mundo «%s»: la pieza «%s» (%s) dibuja su gente con muñecos y la cámara llega a %g m: que use "
                               "personajes de la biblioteca (`personajes: true` si la pieza lo ofrece; si no, brief al constructor)" % (mid, pz.get("id"), pz.get("tipo"), d))
    # C3D23 · detalle: cosas distintas en el mundo, en proporción a lo que la voz cuenta ahí
    for mid, mu in MUNDOS.items():
        mu = mu or {}
        if (mu.get("escala") or "pais") not in ESCALAS_CERCA or not oraciones_mundo.get(mid):
            continue
        cosas = set()
        for pz in mu.get("piezas") or []:
            if pz.get("tipo") == "actor":
                cosas.add(("objeto", pz.get("objeto")))
            else:
                cosas.add(("pieza", pz.get("tipo")))
                # lo que la pieza dibuja dentro y su ficha declara en `detalle` ({parámetro: nombre}), si va encendido
                # (2026-12-11, tortugas: el corte del nido sin casa de relleno cuenta su sol, sensor, capas y escala)
                fi = M3.ficha(pz.get("tipo")) or {}
                params = fi.get("parametros") or {}
                for par, nombre in (fi.get("detalle") or {}).items():
                    defecto = (params.get(par) or {}).get("defecto") if isinstance(params, dict) else None
                    if pz.get(par, defecto):
                        cosas.add(("detalle", nombre))
                for campo in ("objeto", "tipos"):
                    v = pz.get(campo)
                    for t in ([v] if isinstance(v, str) else v if isinstance(v, list) else []):
                        if isinstance(t, str):
                            cosas.add(("objeto", t))
        pide = min(DETALLE_TOPE, DETALLE_MIN + (oraciones_mundo[mid] + 1) // 2)
        if len(cosas) < pide:
            out.append("C3D23 el mundo «%s»: la voz cuenta %d oraciones ahí y el mundo trae %d cosa(s) distinta(s) (%s): pon al menos %d "
                       "(objetos del oficio, animales, vehículos, construcciones, gente por su papel; lo que falte, brief al constructor); "
                       "usuario, 2026-12-11: «más detalles a las escenas»" % (mid, oraciones_mundo[mid], len(cosas),
                                                                               ", ".join(sorted(t for _, t in cosas if t)), pide))
    return fallas, avisos


def lugares_del_set(nombre_set):
    """{id: {nombre, lon, lat}} del set (design/sets3d/<set>/lugares.json; admite lista o dict)."""
    ruta = os.path.join(RAIZ, "design", "sets3d", nombre_set or "", "lugares.json")
    if not os.path.exists(ruta):
        return {}
    d = leer(ruta)
    d = d.get("lugares", d) if isinstance(d, dict) else d
    if isinstance(d, list):
        return {x["id"]: x for x in d if isinstance(x, dict) and x.get("id")}
    return {k: v for k, v in d.items() if isinstance(v, dict)}


def mundos_de(g):
    """Los mundos del guion: {id: mundo}. Un guion con un solo `mundo` es un mundo llamado «principal»; con `mundos`
    (varios mundos en un video, usuario 2026-11-15) cada escena dice el suyo con `mundo: <id>`."""
    if isinstance(g.get("mundos"), dict) and g["mundos"]:
        return g["mundos"]
    return {"principal": g.get("mundo") or {}}


def aplanar_textos(o):
    """Los textos de una narración (cadena, lista o {acto: …}) en orden."""
    if isinstance(o, str):
        return [o]
    if isinstance(o, dict):
        return [t for v in o.values() for t in aplanar_textos(v)]
    if isinstance(o, list):
        return [t for v in o for t in aplanar_textos(v)]
    return []


def mundo_final_de(g, e):
    """El mundo en que TERMINA una escena: el de su último `cambio` de mundo o, sin cambios, el suyo (m775)."""
    cb = [x.get("mundo") for x in e.get("cambios") or [] if x.get("mundo")]
    return cb[-1] if cb else mundo_de_escena(g, e)


def mundo_de_escena(g, e):
    M = mundos_de(g)
    return e.get("mundo") if isinstance(g.get("mundos"), dict) else "principal" if "principal" in M else next(iter(M))


_LUGARES_MUNDO = {}


def lugares_de_mundo(mundo, estilo_id=None):
    """{id: {nombre, …}} de un mundo: los del set (pais, ciudad) o los de su receta (esquema), más mundo.lugares."""
    clave = json.dumps([mundo.get("escala"), mundo.get("set"), mundo.get("receta"), mundo.get("semilla"), mundo.get("tamano_m"),
                        mundo.get("carriles"), mundo.get("manzana_m")], sort_keys=True)
    if clave not in _LUGARES_MUNDO:
        base = {}
        if (mundo.get("escala") or "pais") == "pais":
            base = lugares_del_set(mundo.get("set"))
        else:
            try:   # ciudad y esquema: los lugares los arma su módulo (la receta, el set de la ciudad)
                est = M3.catalogo_estilos().get(estilo_id) or next(e for e in M3.catalogo_estilos().values() if e["motor"] == "three")
                W = M3.mundo_de({k: v for k, v in mundo.items() if k not in ("lugares", "piezas", "protagonista", "capas")}, est, [])
                base = {k: dict(v) for k, v in (W.lugares or {}).items()}
            except Exception:    # noqa: BLE001 — el mundo mal declarado lo dice M3D2 en `guion --check`
                base = {}
        _LUGARES_MUNDO[clave] = base
    return dict(_LUGARES_MUNDO[clave], **(mundo.get("lugares") or {}))


def pie_de_capas(nombre_set, usadas):
    """El pie de UN set con solo las capas que el video usa (m256), agrupadas por fuente: «Lugares, ríos y lagos: ©
    OpenStreetMap». Sin fuente.json o sin capas con atribución → el pie entero del set."""
    ruta = os.path.join(RAIZ, "design", "sets3d", nombre_set or "", "fuente.json")
    if not os.path.exists(ruta):
        return ""
    capas = leer(ruta).get("capas")
    if not isinstance(capas, dict):
        return pie_del_set(nombre_set)
    por = {}
    for k, c in capas.items():
        if k in usadas and isinstance(c, dict) and ": " in (c.get("atribucion") or ""):
            etiqueta, _, fuente = c["atribucion"].partition(": ")
            por.setdefault(fuente, []).append(etiqueta)
    partes = []
    for fuente, ets in por.items():
        ets = [ets[0]] + [e[:1].lower() + e[1:] for e in ets[1:]]
        partes.append("%s: %s" % (ets[0] if len(ets) == 1 else ", ".join(ets[:-1]) + " y " + ets[-1], fuente))
    return " · ".join(partes)


def pie_del_set(nombre_set):
    ruta = os.path.join(RAIZ, "design", "sets3d", nombre_set or "", "fuente.json")
    if not os.path.exists(ruta):
        return ""
    d = leer(ruta)
    if d.get("pie"):
        return d["pie"]
    capas = d.get("capas") or d
    capas = capas.values() if isinstance(capas, dict) else capas
    return " · ".join(x["atribucion"] for x in capas if isinstance(x, dict) and x.get("atribucion"))


# ---------- la voz: texto con cifras en dígitos → pantalla, voz en palabras y prompt ----------
def segmentar(texto):
    """Como video.py: (pantalla, voz en palabras, prompt de ElevenLabs, segmentos p/v/num)."""
    NE.AVISOS.clear()
    segs = NE.letras_sueltas(NE.segmentos(texto))   # m310: «la t» → «la te» en la voz, como video.py
    VD.mayuscula_inicial(segs)
    prompt = VD.sin_comillas(VD.con_breaks("".join(s["v"] for s in segs)))
    for s in segs:
        s["p"], s["v"] = VD.sin_pausas(s["p"]), VD.sin_pausas(s["v"])
    segs[0]["p"], segs[0]["v"] = segs[0]["p"].lstrip(), segs[0]["v"].lstrip()
    return "".join(s["p"] for s in segs), "".join(s["v"] for s in segs), prompt, segs


def fichas(frase):
    """Una frase (con cifras en dígitos o en palabras) como la dice la voz: palabras normalizadas."""
    return [w for w in (VD._norm(x) for x in VD.dicho(frase).split()) if w]


def estimadas(voz, ritmo=1.0):
    """Las palabras de una voz con el tiempo que tendrían (CPS ya acelerado): lo que se usa antes de grabar. `ritmo`: el
    factor sobre ese tiempo (RITMO_3D, y ± MARGEN_VOZ para probar la voz más rápida o más lenta)."""
    t, ws = 0.0, []
    for w in voz.split():
        d = ritmo * (len(w) + 1) / VD.CPS
        ws.append({"text": w, "start": round(t, 3), "end": round(t + d * 0.85, 3)})
        t += d
    return ws


def buscar(habladas, frase, vez=1):
    """(índice inicial, índice final) de la `vez`-ésima aparición de la frase en las palabras habladas, o None."""
    toks = fichas(frase)
    if not toks:
        return None
    norm = [VD._norm(w["text"]) for w in habladas]
    vistas = 0
    for i in range(len(norm) - len(toks) + 1):
        if norm[i:i + len(toks)] == toks:
            vistas += 1
            if vistas == vez:
                return i, i + len(toks) - 1
    return None


# ---------- el guion ----------
def escenas_de(g):
    return [e for e in g.get("escenas") or [] if isinstance(e, dict)]


def elementos(e):
    """Todo lo que una escena pone en pantalla, con su clase: [(clase, objeto)]."""
    out = [("camara", x) for x in e.get("camara") or []] + [("evento", x) for x in e.get("eventos") or []]
    out += [("marca", x) for x in e.get("marcas") or []] + [("cifra", x) for x in e.get("cifras") or []]
    out += [("anotacion", x) for x in e.get("anotaciones") or []]   # pulso, medida, etiqueta, reloj (capa 2D atada al 3D)
    if e.get("titular"):
        out.append(("titular", e["titular"]))
    return out


def locucion_de(g):
    """[{n, tipo, acto, secuencia, texto, pantalla, voz, prompt, segmentos, cola}] + fallas V3."""
    loc, fallas = [], []
    escenas = escenas_de(g)
    for k, e in enumerate(escenas):
        try:
            inv = (e.get("invitacion") or "").strip() if e.get("tipo") == "cierre" else ""   # S3D3: una serie 3D
            pantalla, voz, prompt, segs = segmentar(((e.get("texto") or "") + (" " + inv if inv else "")).strip())
        except ValueError as ex:
            fallas.append("V3 escena %d: %s" % (e.get("n", k + 1), ex))
            continue
        for av in NE.AVISOS:
            fallas.append("V3 escena %d: %s" % (e.get("n", k + 1), av))
        NE.AVISOS.clear()
        sec = e.get("secuencia")
        sigue = bool(sec) and k + 1 < len(escenas) and escenas[k + 1].get("secuencia") == sec
        cola = COLA_CIERRE if e.get("tipo") == "cierre" and not g.get("sigue_capitulo") else (0.0 if sigue else COLA_CORTE)
        if e.get("tipo") == "cierre" and VD.CA.cola_de(g) == "corta":
            # m861, la variante corta de la prueba A/B: en /video-3d el velo («Sígueme en») ya entra sobre la voz del cierre
            # (≤ 1.2 s después de empezar), así que solo baja la cola; nunca tanto que el velo dure menos de lo que pide M3D7
            cola = round(max(VD.CA.COLA_CORTA_S, VELO_ANTES_S + 0.2 - max(0.0, VD.segundos_voz(voz, pausas=True) - 1.2)), 2)
        loc.append({"n": e.get("n", k + 1), "tipo": e.get("tipo") or "toma", "acto": e.get("acto"), "secuencia": sec,
                    "plantilla": "maqueta", "tuit": None, "pantalla": pantalla, "voz": voz, "prompt": prompt, "segmentos": segs,
                    "cola": cola, "estimado_s": round(VD.segundos_voz(voz, pausas=True) + cola, 2)})   # el estimador de todos los flujos, con las pausas (m409)
    return loc, fallas


def hechos_3d():
    """Los videos 3D ya registrados (memoria/videos3d.json), del más viejo al más nuevo."""
    return (leer(REGISTRO).get("videos3d") or []) if os.path.exists(REGISTRO) else []


def familias_recientes(st):
    """Las familias de gancho de los últimos ROTACION_GANCHOS videos 3D (sin contar este): no se repiten. Una maqueta de
    prueba (`fixture`) no rota."""
    if st.get("fixture"):
        return []
    hechos = [v for v in hechos_3d() if v.get("slug") != st.get("slug")]
    return [f for f in ((v.get("gancho") or {}).get("familia") for v in hechos[-ROTACION_GANCHOS:]) if f]


def texto_caption(st):
    """La línea del digesto sobre `caption` (V5): con Shorts, o sin él en una parte de serie nueva (2026-12-05)."""
    if not any(k == "shorts" for k, _ in VD.plataformas_de(st or {})):
        return ("`caption` (obligatorio, V5): tiktok, instagram y facebook, **sin shorts** (una parte de serie no va a YouTube; "
                "a YouTube va solo el video completo); las cifras en dígitos, sin anunciar el video.")
    return ("`caption` (obligatorio, V5): tiktok, instagram, facebook y shorts (título ≤ %d caracteres en la primera línea + #Shorts); "
            "las cifras en dígitos, sin anunciar el video." % VD.SHORTS_TITULO)


def revisar_caption(g, st=None):
    """V5 de los demás flujos (scripts/video.py, cmd_guion) sobre `guion.caption`: un caption por plataforma, el de Shorts
    con su título de ≤ SHORTS_TITULO caracteres en la primera línea y #Shorts, ninguna cifra en palabras, sin anunciar el
    video y sin «en suma». Las reglas están escritas dentro de video.cmd_guion (no se pueden llamar): aquí se repiten con
    sus mismas constantes. Una parte de serie nueva no va a Shorts (VD.plataformas_de). → fallas."""
    cap = g.get("caption") if isinstance(g.get("caption"), dict) else {}
    plats = VD.plataformas_de(st or {})
    fallas = ["V5 falta caption.%s" % k for k, _ in plats if not (cap.get(k) or "").strip()]
    sh = (cap.get("shorts") or "").strip()
    if sh and any(k == "shorts" for k, _ in plats):
        titulo = sh.splitlines()[0].strip()
        if len(titulo) > VD.SHORTS_TITULO:
            fallas.append("V5 caption.shorts: la primera línea es el título de YouTube (≤ %d caracteres; llegó %d)" % (VD.SHORTS_TITULO, len(titulo)))
        if "#shorts" not in sh.lower():
            fallas.append("V5 caption.shorts lleva #Shorts")
    for k, v in cap.items():
        if not isinstance(v, str):
            continue
        if VD.RE_CIFRA_EN_PALABRAS.search(v):
            fallas.append("V5 caption.%s escribe una cifra en palabras («%s»): en el texto para publicar va en dígitos, como en "
                          "pantalla" % (k, VD.RE_CIFRA_EN_PALABRAS.search(v).group(0)))
        if VD.PROMESA_PROHIBIDA.search(v):
            fallas.append("V5 caption.%s anuncia el video («%s»): la intriga sale del tema (referencias/promesas.md)"
                          % (k, VD.PROMESA_PROHIBIDA.search(v).group(0)))
        if re.search(r"\ben suma\b", v, re.I):
            fallas.append("V5 caption.%s: «en suma» está prohibido" % k)
    fallas += HT.revisar_captions(cap)   # V5h (usuario, 2026-12-13): los hashtags van al final
    return fallas


RE_NUM_CAPTION = re.compile(r"(?<![\w#@])\d[\d,]*(?:\.\d+)?")


def revisar_caption_datos(g, valores, por_id, trabajo, st):
    """m488, m495 y el defecto que destaparon (el caption 3D no cotejaba sus números): (1) cada número de un caption con
    respaldo, como «V2 caption» de /video; (2) una cifra de un periodo pasado no se escribe en presente sin su año («La
    cobertura es de 90.55 %» con un dato de 2023); (3) el caption no termina con el `final` de un cierre que no se eligió.
    → (graves, avisos)."""
    graves, avisos = [], []
    cap = g.get("caption") if isinstance(g.get("caption"), dict) else {}
    hoy = str((st or {}).get("fecha") or datetime.date.today().isoformat())[:4]
    cierre = next((e for e in escenas_de(g) if e.get("tipo") == "cierre"), {})
    elegido = VD._norm(" ".join(str(cierre.get(k) or "") for k in ("final", "texto")))
    otros = []
    ruta_c = os.path.join(trabajo, "cierres.json")
    if os.path.exists(ruta_c):
        try:
            for c in leer(ruta_c).get("candidatos") or []:
                fin = str((c or {}).get("final") or "").strip()
                if len(fin) >= 12 and VD._norm(fin) not in elegido:
                    otros.append((c.get("id"), fin))
        except (OSError, ValueError, AttributeError):
            pass
    pasadas = {}
    for c in por_id.values():
        anios = re.findall(r"\b(?:19|20)\d{2}\b", str(c.get("periodo") or ""))
        v = c.get("valor_final", c.get("valor"))
        if anios and max(anios) < hoy and isinstance(v, (int, float)) and not isinstance(v, bool) and c.get("unidad") != "año":
            pasadas[round(float(v), 6)] = max(anios)
    for k, v in cap.items():
        if not isinstance(v, str):
            continue
        cuerpo = re.sub(r"[#@][\w-]+", " ", v)   # un hashtag o un handle no es un dato
        cuerpo = re.sub(r"\b\d{1,2}:\d{2}\b", " ", cuerpo)   # ni una hora de reloj («Datos a las 12:18», NX9): la sostiene su hecho, no una cifra
        medible = RE_UNIDAD_CORTA.sub(lambda m: UNIDAD_LARGA[m.group(1)], VD.sin_direcciones(cuerpo))
        sin = VM.sueltos(VD.exentar_de_cada(medible, valores), valores, ())
        if sin:
            graves.append("V2 caption.%s: números sin respaldo: %s (cada número del texto para publicar sale de una cifra verificada de "
                          "base/datos.json, como en la voz)" % (k, ", ".join(map(str, sin))))
        for oracion in re.split(r"(?<=[.!?…])\s+|\n+", cuerpo):
            for m in RE_NUM_CAPTION.finditer(oracion):
                try:
                    x = round(float(m.group().replace(",", "")), 6)
                except ValueError:
                    continue
                if (x in pasadas and RE_PRESENTE.search(oracion) and not RE_VERBO_PASADO.search(oracion)
                        and not re.search(r"\b(?:19|20)\d{2}\b", oracion.replace(m.group(), " ", 1))):
                    avisos.append("V5 caption.%s: «%s» es un dato de %s y la oración va en presente y sin año («%s»): di el año o ponla en "
                                  "pasado (m488)" % (k, m.group(), pasadas[x], oracion.strip()[:70]))
        for cid, fin in otros:
            if VD._norm(fin) in VD._norm(v):
                avisos.append("V5 caption.%s termina con el cierre %s («%s»), que no es el elegido: el caption sale del cierre del guion (m495)"
                              % (k, cid, fin[:60]))
    return graves, avisos


def secuencias_de(loc):
    grupos, out, fallas = {}, [], []
    for x in loc:
        if x.get("secuencia"):
            grupos.setdefault(x["secuencia"], []).append(x)
    for k in sorted(grupos):
        xs = grupos[k]
        car = sum(len(x["voz"]) for x in xs)
        if car > VD.SECUENCIA_CARACTERES:
            fallas.append("V9 secuencia %d: %d caracteres de voz; van ≤ %d por nodo (parte la secuencia)" % (k, car, VD.SECUENCIA_CARACTERES))
        if [x["n"] for x in xs] != list(range(xs[0]["n"], xs[0]["n"] + len(xs))):
            fallas.append("V9 secuencia %d: sus escenas van seguidas (%s)" % (k, ", ".join(str(x["n"]) for x in xs)))
        out.append({"k": k, "escenas": [x["n"] for x in xs], "prompt": VD.unir_secuencia([x["prompt"] for x in xs]), "caracteres": car})
    return out, fallas


def publicado(ref, piezas):
    """m341 · C3D3: «<id de la pieza>.<lugar>» es un lugar que PUBLICA una pieza del mundo (`_lugares` de su resolver,
    p. ej. orilla-hoy.tular); que exista de verdad lo dice M3D2 en `maqueta3d.py check`."""
    pid, punto, lug = ref.partition(".")
    return bool(punto and lug and pid in piezas)


def tiene_sfx(x):
    """¿Algún evento, marca, cifra o clave del guion lleva `sfx`? (m403, m413)"""
    if isinstance(x, dict):
        return bool(x.get("sfx")) or any(tiene_sfx(v) for v in x.values())
    if isinstance(x, list):
        return any(tiene_sfx(v) for v in x)
    return False


def revisar_guion(g, st, trabajo):
    """C3D1–C3D19 y V2–V4 sobre guion.json → (fallas, avisos, locución). C3D20 (el mapa es un momento) se mide después,
    sobre la maqueta construida: `revisar_mapa`."""
    fallas, avisos = [], []
    if EN3.es(st):   # /videos-comprados: el texto es el que aprobó el cliente y su pronunciación vale solo aquí
        EN3.grafias(st)
        g = dict(g, sigue_capitulo=not EN3.de(st).get("ultimo"))   # solo el último capítulo deja aire para la tarjeta final
        fallas, avisos = EN3.gates(g, st)
    escenas = escenas_de(g)
    valores, por_id = cifras_ok(trabajo)
    if st.get("modo") == "pueblo":   # el nombre de la saga («El pueblo de 100», «de cada 1,000») no es un dato: no pide respaldo (C3D5)
        valores = sorted(set(valores) | {(100.0, VM.factor_unidad("personas")), (1000.0, VM.factor_unidad("personas"))}, key=lambda x: (x[0], str(x[1])))
    MUNDOS = mundos_de(g)
    est_id = (g.get("estilo") or {}).get("id")
    lug_m = {k: lugares_de_mundo(v or {}, est_id) for k, v in MUNDOS.items()}
    pie_m = {k: {p.get("id"): p for p in (v or {}).get("piezas") or []} for k, v in MUNDOS.items()}
    # C3D12 · mundos: cada escena dice un mundo que existe (con `mundos`) y cada mundo se usa
    if isinstance(g.get("mundos"), dict):
        if g.get("mundo"):
            fallas.append("C3D12 el guion trae `mundo` y `mundos`: con varios mundos van todos en `mundos` ({id: mundo})")
        for e in escenas:
            if e.get("mundo") not in MUNDOS:
                fallas.append("C3D12 escena %s: `mundo` «%s» no está en `mundos` (hay: %s)" % (e.get("n"), e.get("mundo"), ", ".join(MUNDOS)))
            if e.get("transicion") is not None and e.get("transicion") not in TRANSICIONES_GUION:
                fallas.append("C3D12 escena %s: `transicion` «%s» (hay: %s)" % (e.get("n"), e.get("transicion"), ", ".join(TRANSICIONES_GUION)))
        # m600 · `acercamiento` (del lugar al mapa y vuelta): la cámara de los dos tramos la pone `construir` con el oficio 2;
        # en un trabajo anterior no hay oficio y sería un fundido corto sin movimiento: no vale
        for e in escenas:
            for tr_a in [e.get("transicion")] + [cb.get("transicion") for cb in e.get("cambios") or []]:
                if tr_a != "acercamiento":
                    continue
                if str(st.get("fecha") or "") < OFICIO_DESDE:
                    fallas.append("C3D12 escena %s: `transicion: \"acercamiento\"` es del oficio 2 (trabajos desde %s): aquí usa fundido o corte" % (e.get("n"), OFICIO_DESDE))
        sobran = [k for k in MUNDOS if k not in {e.get("mundo") for e in escenas} | {cb.get("mundo") for e in escenas for cb in e.get("cambios") or []}]
        if sobran:
            fallas.append("C3D12 los mundos %s no se usan en ninguna escena: quítalos" % ", ".join("«%s»" % k for k in sobran))
        # C3D13 · dinamismo: no se vuelve a un mundo a mitad del video (cada paso de la historia, su mundo); solo el cierre
        # puede volver a uno ya visto (el bucle). Usuario, 2026-11-16: «re usaste muchas escenas».
        rachas, entradas = [], []   # entradas: (mundo, escena, transición con la que se entra, la escena) por racha
        for e in escenas:
            for mid_r, trans in [(e.get("mundo"), e.get("transicion"))] + [(cb.get("mundo"), cb.get("transicion")) for cb in e.get("cambios") or []]:
                if not rachas or rachas[-1][0] != mid_r:
                    rachas.append((mid_r, e.get("n"), e.get("tipo")))
                    entradas.append((mid_r, e.get("n"), trans, e))
        # C3D19 · la hora cuenta algo: una hora distinta del día lleva su razón, y un salto de hora entre escenas de cerca
        # seguidas se ve (transición `oscuro`) o se oye (`salto_hora`: la frase de la voz que lo dice)
        for mid_h, mu_h in MUNDOS.items():
            h = (mu_h or {}).get("hora")
            if h is not None and h not in HORAS:
                fallas.append("C3D19 el mundo «%s»: `hora` «%s» (hay: %s)" % (mid_h, h, ", ".join(HORAS)))
            elif h not in (None, "dia") and not ((mu_h or {}).get("hora_razon") or "").strip():
                fallas.append("C3D19 el mundo «%s» va de «%s»: di por qué en `hora_razon` (eso pasa a esa hora en la realidad, o marca el paso del tiempo)" % (mid_h, h))
        hora_prev, lugar_prev = None, None
        for mid_h, n_h, trans, e_h in entradas:
            mu_h = MUNDOS.get(mid_h) or {}
            if (mu_h.get("escala") or "pais") not in ESCALAS_CERCA:
                continue
            h = mu_h.get("hora") or "dia"
            lugar = (mu_h.get("escala"), mu_h.get("set"), mu_h.get("receta"))
            # m476: si además de la hora cambia el LUGAR (otra escala, otro set u otra receta), el fundido ya dice que es
            # otro sitio y otro momento: no hace falta pasar por negro (el cuadro negro lo marcó el crítico, 3C10)
            otro_lugar = trans in ("fundido", "acercamiento") and lugar_prev is not None and lugar != lugar_prev
            if hora_prev is not None and h != hora_prev and trans != "oscuro" and not otro_lugar:
                dicho = e_h.get("salto_hora")
                if not (dicho and VD._norm(dicho) in VD._norm(e_h.get("texto") or "")):
                    fallas.append("C3D19 escena %s: se pasa de «%s» a «%s» sin que se note: entra con `transicion: \"oscuro\"`, con `fundido` si el "
                                  "mundo es otro lugar (otra escala, set o receta), o pon en `salto_hora` la frase de la voz que lo dice" % (n_h, hora_prev, h))
            hora_prev, lugar_prev = h, lugar
        vistos = set()
        for i, (mid, n, tipo) in enumerate(rachas):
            if mid in vistos and not (i == len(rachas) - 1 and tipo == "cierre"):
                fallas.append("C3D13 escena %s vuelve al mundo «%s», ya visto: cada paso va en su mundo (solo el cierre puede volver al del "
                              "gancho, el bucle); si es otro lugar, que sea otro mundo con su propio aspecto" % (n, mid))
            vistos.add(mid)
    elif any(e.get("mundo") for e in escenas):
        fallas.append("C3D12 una escena dice `mundo` y el guion tiene uno solo: con varios mundos van en `mundos` ({id: mundo})")
    # m535: un mundo solo lleva lo que el catálogo conoce; las notas del director van en `notas` (texto libre)
    for mid_x, mu_x in MUNDOS.items():
        fm = M3.ficha((mu_x or {}).get("escala") or "pais", "mundo") or {}
        extra = [k for k in (mu_x or {}) if k not in (fm.get("parametros") or {}) and k not in M3.COMUNES["mundo"] and k not in CLAVES_MUNDO_GUION
                 and not str(k).startswith("_")]
        if extra:
            (fallas if de_ola_i(st) else avisos).append("C3D12 el mundo «%s» lleva %s, que el catálogo no conoce (maqueta3d.py catalogo --escala %s): se ignora al "
                                                       "dibujar; si es una nota, va en `notas` (texto libre); si es un parámetro, revisa su nombre"
                                                       % (mid_x, ", ".join("`%s`" % k for k in extra), (mu_x or {}).get("escala") or "pais"))
    f_esc, a_esc = revisar_escenas(g, MUNDOS, trabajo)
    fallas += f_esc
    avisos += a_esc
    f_vida, a_vida = revisar_vida(g, MUNDOS, st)
    fallas += f_vida
    avisos += a_vida
    todas = {pid: p for d in pie_m.values() for pid, p in d.items()}
    piezas, lugares, mundo = todas, {}, {}

    # C3D1 forma: un estilo con su razón, el protagonista, el gancho primero y el cierre al final
    est = g.get("estilo") or {}
    catalogo = {x["id"]: x for x in leer(ESTILOS)["estilos"]} if os.path.exists(ESTILOS) else {}
    if not est.get("id") or not (est.get("razon") or "").strip():
        fallas.append("C3D1 falta estilo.id y estilo.razon (un solo estilo por video, con el porqué)")
    elif catalogo and est["id"] not in catalogo:
        fallas.append("C3D1 estilo «%s» no está en design/sets3d/estilos.json (%s)" % (est["id"], ", ".join(sorted(catalogo))))
    fallas += revisar_estilo(est, st)
    if any("estilo" in x for e in escenas for _, x in elementos(e)) or any("estilo" in e for e in escenas):
        fallas.append("C3D1 un solo estilo por video: ninguna escena ni pieza lleva `estilo` propio")
    if not (g.get("idea_visual") or "").strip():
        fallas.append("C3D1 falta idea_visual: la imagen del video en una oración (de ahí salen el gancho, el estilo y el cierre)")
    prota = g.get("protagonista")
    protas = [(v or {}).get("protagonista") for v in MUNDOS.values() if (v or {}).get("protagonista")]
    if prota not in piezas and not protas:
        fallas.append("C3D1 protagonista «%s» no es una pieza de mundo.piezas: es lo único que va en el acento" % prota)
    for k, v in MUNDOS.items():
        pv = (v or {}).get("protagonista")
        if pv and pv not in pie_m[k]:
            fallas.append("C3D1 el protagonista «%s» del mundo «%s» no es una de sus piezas" % (pv, k))
    tope = max(ESCENAS[1], int(float(st.get("duracion_s") or OBJETIVO_S) // SEG_POR_ESCENA))   # las que el video necesite
    if not ESCENAS[0] <= len(escenas) <= tope:
        fallas.append("C3D1 %d escenas; van %d–%d contando el gancho y el cierre (≈ una cada %d s del objetivo)" % (len(escenas), ESCENAS[0], tope, SEG_POR_ESCENA))
    if escenas and (escenas[0].get("tipo") != "gancho" or escenas[-1].get("tipo") != "cierre"):
        fallas.append("C3D1 la primera escena es `gancho` y la última `cierre`")
    if [e.get("n") for e in escenas] != list(range(1, len(escenas) + 1)):
        fallas.append("C3D1 las escenas se numeran 1…N en orden (`n`)")

    loc, f3 = locucion_de(g)
    fallas += f3
    if len(loc) != len(escenas):
        return fallas, avisos, loc
    avisos += revisar_segundo_golpe(g, loc, st)   # C3D24 (m860)
    secuencias, fs = secuencias_de(loc)
    fallas += fs

    t0, cambios = 0.0, []
    vivas, mundo_prev = [], None   # marcas de escenas anteriores (del mismo mundo) que siguen en pantalla
    for e, x in zip(escenas, loc):
        n, hab = x["n"], estimadas(x["voz"])
        mid = mundo_de_escena(g, e)
        mundo, lugares, piezas = MUNDOS.get(mid) or {}, lug_m.get(mid) or {}, pie_m.get(mid) or {}
        nuevo_mundo = mid != mundo_prev
        if mid != mundo_prev:
            vivas, mundo_prev = [], mid    # al cambiar de mundo, las marcas del anterior se van
        # CAMBIOS de mundo a mitad de la escena (`cambios: [{dice, mundo, transicion?}]`): cada cosa va al mundo vivo en su frase
        cambios_e = []
        for cb in e.get("cambios") or []:
            pos = buscar(hab, cb.get("dice")) if cb.get("dice") else None
            if not pos:
                fallas.append("C3D12 escena %d: el cambio de mundo va anclado a una frase que la voz de la escena dice (`dice`; hoy «%s»)" % (n, cb.get("dice")))
            elif cb.get("mundo") not in MUNDOS:
                fallas.append("C3D12 escena %d: el cambio va al mundo «%s», que no está en `mundos`" % (n, cb.get("mundo")))
            else:
                cambios_e.append((pos[0], cb["mundo"]))
        if e.get("cambios") and not isinstance(g.get("mundos"), dict):
            fallas.append("C3D12 escena %d: `cambios` de mundo pide un guion con `mundos`" % n)
        cambios_e.sort()

        def mundo_en(o, base=mid):
            if not cambios_e:
                return base
            p_o = buscar(hab, o["dice"], o.get("vez", 1)) if o.get("dice") else None
            i_o = p_o[0] if p_o else (len(hab) if o.get("al") == "fin" else 0)
            return ([m for i, m in cambios_e if i <= i_o] or [base])[-1]
        nombres = {}
        for w_id in [mid] + [m for _, m in cambios_e]:
            for k, v in (lug_m.get(w_id) or {}).items():
                toks = tuple(fichas(v.get("nombre") or ""))
                if toks and toks != ("guatemala",):
                    nombres.setdefault(toks, set()).add(k)
        lugares_e = dict(lugares)
        for _, w_id in cambios_e:
            lugares_e.update(lug_m.get(w_id) or {})
        norm = [VD._norm(w["text"]) for w in hab]
        if e.get("temario_serie") and VD.serie_temario(st):   # S3D8: la lista de las partes entra con la escena y cada parte se enciende al nombrarla
            cambios.append((t0, "el temario E%d" % n))
            cambios += [(t0 + w["start"], "el temario E%d" % n) for w in hab if VD._norm(w["text"]) in ("segunda", "tercera")]
        # V2 cada número de la voz con respaldo
        sin = VM.sueltos(VD.sin_direcciones(x["pantalla"]), valores, ())   # m509: «zona 18» nombra un lugar, no es una cifra
        if sin:
            fallas.append("V2 escena %d: números sin respaldo en la voz: %s (falta la cifra verificada en base/datos.json)"
                          % (n, ", ".join(map(str, sin))))
        for clase, o in elementos(e):
            mid_o = mundo_en(o)
            mundo, lugares, piezas = MUNDOS.get(mid_o) or {}, lug_m.get(mid_o) or {}, pie_m.get(mid_o) or {}
            # C3D2 cada cosa que entra nace en una frase que la voz dice (o al empezar la escena)
            for clave in ("dice", "hasta_dice"):
                if o.get(clave) and not buscar(hab, o[clave], o.get("vez", 1) if clave == "dice" else 1):
                    fallas.append("C3D2 escena %d: %s con %s «%s», que la voz de esa escena no dice" % (n, clase, clave, o[clave]))
            pos = buscar(hab, o.get("dice"), o.get("vez", 1)) if o.get("dice") else None
            cambios.append((t0 + (hab[pos[0]]["start"] if pos else 0.0), "%s E%d" % (clase, n)))
            # C3D5 lo que se lee en pantalla también lleva respaldo
            textos = (M3.textos_anotacion(o, mundo.get("escala") or "pais") if clase == "anotacion"   # sus reglas dicen qué se lee
                      else [o.get(c) for c in ("texto", "sub", "kicker", "valor", "rotulo") if isinstance(o.get(c), str)])
            for texto in textos:
                if serie_de(st):   # «Parte 2 de 3» es el nombre de la parte, no un dato (S3D2)
                    texto = re.sub(r"\bparte\s*%d\s*(de|/)\s*%d\b" % (serie_de(st)["parte"], serie_de(st)["de"]), "", texto, flags=re.I)
                sin = VD.sin_respaldo(texto, valores)
                if sin:
                    fallas.append("C3D5 escena %d: «%s» lleva un número sin respaldo (%s)" % (n, texto, ", ".join(map(str, sin))))
            if clase == "camara":
                m = o.get("mira")
                if isinstance(m, str) and m not in lugares and not publicado(m, piezas):
                    fallas.append("C3D3 escena %d: la cámara mira «%s», que no es un lugar del mundo «%s» (su set o receta, o mundo.lugares)" % (n, m, mid_o))
            if clase == "marca" and isinstance(o.get("lugar"), str) and o["lugar"] not in lugares and not publicado(o["lugar"], piezas):
                fallas.append("C3D3 escena %d: marca en «%s», que no es un lugar del mundo «%s» (su set o receta, o mundo.lugares)" % (n, o.get("lugar"), mid_o))
            if clase == "marca":
                dice_distancia = RE_DISTANCIA.search("%s %s" % (o.get("texto", ""), o.get("sub", "")))
                if dice_distancia and o.get("separada_de") not in piezas:
                    fallas.append("C3D11 escena %d: la marca «%s» dice una distancia («%s»): declara `separada_de` con la pieza de la que "
                                  "está a esa distancia, para que el gate M3D11 mida que en pantalla no queden pegadas"
                                  % (n, o.get("texto"), dice_distancia.group()))
                elif o.get("separada_de") and o["separada_de"] not in piezas:
                    fallas.append("C3D11 escena %d: `separada_de` «%s» no es una pieza de mundo.piezas" % (n, o["separada_de"]))
            if clase == "evento":
                if o.get("tipo") not in M3.tipos("evento"):
                    fallas.append("C3D6 escena %d: el evento «%s» no está en el catálogo (maqueta3d.py catalogo; hay: %s); si hace falta, pídelo al "
                                  "constructor con un brief" % (n, o.get("tipo"), ", ".join(M3.tipos("evento"))))
                if not isinstance(o.get("dur"), (int, float)) and not o.get("hasta_dice"):
                    fallas.append("C3D6 escena %d: el evento %s lleva `dur` (segundos) o `hasta_dice`" % (n, o.get("tipo")))
                if o.get("pieza") and o["pieza"] not in piezas:
                    fallas.append("C3D6 escena %d: el evento usa la pieza «%s», que no está en mundo.piezas" % (n, o["pieza"]))
                # m355 · C3D5: los años que corre un contador se leen en pantalla: cada uno con su cifra verificada
                if o.get("tipo") == "correranios" and o.get("contador", True) is not False:
                    de, a_ = o.get("de"), o.get("a")
                    if isinstance(de, int) and isinstance(a_, int) and de <= a_:
                        pref = o.get("cifra_por_anio") or ""
                        faltan = [y for y in range(de, a_ + 1) if not pref or "%s%d" % (pref, y) not in por_id]
                        if faltan:
                            fallas.append("C3D5 escena %d: el contador de «correranios» muestra %d–%d y %s: cada año con su cifra verificada "
                                          "(`cifra_por_anio` + AAAA en base/datos.json; video3d.py datos --sumar)"
                                          % (n, de, a_, "le falta `cifra_por_anio`" if not pref else
                                             "faltan %s" % ", ".join("%s%d" % (pref, y) for y in faltan[:8]) + (" …" if len(faltan) > 8 else "")))
            if clase == "cifra":
                # C3D4 la cifra entra cuando la voz la dice, con su id verificado; una sola fuente va con su fuente
                c = por_id.get(o.get("cifra"))
                if not c:
                    fallas.append("C3D4 escena %d: la cifra «%s» no tiene `cifra` (id verificado de base/datos.json)" % (n, o.get("valor")))
                if not o.get("dice"):
                    fallas.append("C3D4 escena %d: la cifra «%s» lleva `dice`: entra cuando la voz la dice" % (n, o.get("valor")))
                if not (o.get("rotulo") or "").strip():
                    fallas.append("C3D4 escena %d: la cifra «%s» lleva `rotulo` (qué cuenta)" % (n, o.get("valor")))
                if c and c.get("una_fuente") and not (o.get("fuente") or "").strip():
                    fallas.append("C3D4 escena %d: «%s» sale de una sola fuente: lleva `fuente` en pantalla" % (n, o.get("valor")))
                # m524: una cifra en disputa (dos fuentes que no coinciden) solo sale declarada (`disputa: true`), con la
                # fuente en pantalla y ATRIBUIDA en la voz de su escena («según Asazgua»)
                if c and c.get("en_disputa"):
                    if o.get("disputa") is not True:
                        fallas.append("C3D4 escena %d: la cifra «%s» está en disputa (%s): decláralo con `disputa: true`" % (n, o.get("valor"), o.get("cifra")))
                    if not (o.get("fuente") or "").strip():
                        fallas.append("C3D4 escena %d: «%s» está en disputa: lleva `fuente` en pantalla (de quién es ese número)" % (n, o.get("valor")))
                    if not RE_ATRIBUCION.search(e.get("texto") or ""):
                        fallas.append("C3D4 escena %d: «%s» está en disputa: la voz de la escena la atribuye («según …»); un número discutido "
                                      "no se dice como propio" % (n, o.get("valor")))
                elif o.get("disputa"):
                    fallas.append("C3D4 escena %d: `disputa: true` en «%s», y esa cifra no está en disputa en base/datos.json (datos --sumar la trae "
                                  "marcada cuando su verificación lo dice con ≥ 2 fuentes)" % (n, o.get("valor")))
        # C3D3 cada lugar que la voz nombra tiene su marca (en esta escena o viva de antes) o es adonde mira la cámara;
        # vale la marca puesta en ese lugar o la que lo nombra en su tarjeta (varios pueblos comparten nombre)
        marcas_e = list(e.get("marcas") or []) + vivas
        ids_e = {m.get("lugar") for m in marcas_e if isinstance(m.get("lugar"), str)} | \
                {c.get("mira") for c in e.get("camara") or [] if isinstance(c.get("mira"), str)}
        rotulos = [fichas("%s %s" % (m.get("texto", ""), m.get("sub", ""))) for m in marcas_e]
        for toks, ids in nombres.items():
            toks = list(toks)
            dicho = any(norm[i:i + len(toks)] == toks for i in range(len(norm) - len(toks) + 1))
            escrito = any(r[i:i + len(toks)] == toks for r in rotulos for i in range(len(r) - len(toks) + 1))
            if dicho and not (ids & ids_e) and not escrito and not e.get("temario_serie"):   # S3D8: el temario nombra lo de las otras partes
                fallas.append("C3D3 escena %d: la voz nombra «%s» y no hay marca ni la cámara lo mira: lo que se oye se ve"
                              % (n, lugares_e[sorted(ids)[0]].get("nombre")))
        vivas = [m for m in marcas_e if isinstance(m.get("hasta"), int) and m["hasta"] > n]
        # C3D16 · se explica: cada tramo de cerca dice dónde estamos en sus primeros segundos (un titular o una marca)
        if e.get("tipo") != "cierre":
            inicios = ([(0, mid)] if nuevo_mundo else []) + list(cambios_e)
            rotulos_t = []    # (índice de la palabra en que entra, es titular)
            for clase, o in elementos(e):
                if clase in ("marca", "titular"):
                    p_o = buscar(hab, o["dice"], o.get("vez", 1)) if o.get("dice") else None
                    rotulos_t.append(p_o[0] if p_o else 0)
            for i0, w_id in inicios:
                if ((MUNDOS.get(w_id) or {}).get("escala") or "pais") not in ESCALAS_CERCA:
                    continue
                t_i = hab[i0]["start"] if i0 < len(hab) else 0.0
                if not any(i >= i0 and (hab[i]["start"] if i < len(hab) else 0.0) - t_i <= NOMBRA_S for i in rotulos_t):
                    fallas.append("C3D16 escena %d: al entrar al mundo «%s» nada dice dónde estamos en sus primeros %.0f s: un titular o una marca "
                                  "que lo nombre (y cada paso de un proceso, su rótulo)" % (n, w_id, NOMBRA_S))
        if cambios_e:   # la escena termina en otro mundo: lo que sigue vivo es de ese
            vivas, mundo_prev = [], cambios_e[-1][1]
        t0 += x["estimado_s"]

    # m339 · atribución hablada (usuario, 2026-11-17): solo para lo que está en disputa, los alegatos y las citas; una
    # cifra de una sola fuente lleva su fuente EN PANTALLA (C3D4), no en la voz, y la misma fórmula no se repite
    formulas = {}
    for e in escenas:
        texto = e.get("texto") or ""
        dichas = [" ".join(m.group(0).lower().split()) for m in RE_ATRIBUCION.finditer(texto)]
        for d in dichas:
            formulas.setdefault(d, []).append(e.get("n"))
        unicas = [o.get("cifra") for o in e.get("cifras") or [] if (por_id.get(o.get("cifra")) or {}).get("una_fuente")
                  and not re.search(r"\batribu", str((por_id.get(o.get("cifra")) or {}).get("nota") or ""), re.I)]   # m811: si la nota de la cifra ya pide atribuirla, la voz hace bien
        if any(o.get("disputa") is True for o in e.get("cifras") or []):   # m524: lo que está en disputa SÍ se atribuye en la voz
            unicas = []
        if st.get("modo") == "express":   # una noticia de última hora SÍ atribuye en la voz lo preliminar y lo de una sola fuente (NX4, NX5)
            unicas = []
        if dichas and unicas:
            avisos.append("C3D4 escena %s: la voz atribuye («%s») y la cifra %s es de una sola fuente: su fuente va en pantalla "
                          "(`fuente`), no en la voz; la atribución hablada es para lo que está en disputa, los alegatos y las citas"
                          % (e.get("n"), dichas[0], ", ".join(unicas)))
    for d, ns in formulas.items():
        if len(ns) > 1 and st.get("modo") != "express":
            avisos.append("C3D4 la voz repite «%s» en las escenas %s: una vez basta (la fuente va en pantalla)" % (d, ", ".join(map(str, ns))))

    # C3D6 el gancho: un evento en el segundo cero, voz corta y «Guatemala» pronto
    if escenas and loc:
        g1, x1 = escenas[0], loc[0]
        if not any(not ev.get("dice") for ev in g1.get("eventos") or []):
            fallas.append("C3D6 el gancho es un evento: la escena 1 lleva un evento sin `dice` (pasa en el segundo cero, "
                          "antes del segundo %.0f)" % EVENTO_GANCHO_S)
        if not g1.get("camara") or g1["camara"][0].get("dice"):
            fallas.append("C3D6 la escena 1 abre con una clave de cámara sin `dice` (el cuadro cero)")
        s1 = VD.segundos_voz(x1["voz"])
        if s1 > GANCHO_VOZ_S:
            fallas.append("C3D6 la voz del gancho dura ≈ %.1f s; va ≤ %.0f s" % (s1, GANCHO_VOZ_S))
        t, oido = 0.0, None
        for x in loc:
            for w in estimadas(x["voz"]):
                if oido is None and VD._norm(w["text"]).startswith("guatemal"):
                    oido = t + w["start"]
            t += x["estimado_s"]
        if oido is None or oido > GUATEMALA_S:
            fallas.append("C3D6 «Guatemala» se oye en los primeros %.0f s (hoy: %s)" % (GUATEMALA_S, "nunca" if oido is None else "≈ %.1f s" % oido))
        if not (g1.get("titular") or {}).get("texto"):
            fallas.append("C3D6 el gancho lleva titular: se entiende sin sonido")
        # m336: la portada es el cuadro cero; un evento que CRECE (florecer, crecer, poblar…) apenas empezó ahí y la
        # miniatura contradice su titular. `portada_t` (segundos, dentro del gancho) o "evento" (al terminar el primer
        # evento del gancho) la dibuja en otro cuadro
        pt = g.get("portada_t")
        if pt is not None and pt != "evento" and not (isinstance(pt, (int, float)) and not isinstance(pt, bool) and 0 <= pt <= x1["estimado_s"]):
            fallas.append("C3D6 `portada_t` va en segundos dentro del gancho (0–%.1f s) o \"evento\" (al terminar su primer evento)" % x1["estimado_s"])
        pe = g.get("portada_encuadre")   # m599: la cámara de la portada (solo la portada)
        if pe is not None and not (isinstance(pe, dict) and set(pe) <= {"acercar"} and isinstance(pe.get("acercar"), (int, float)) and not isinstance(pe.get("acercar"), bool)
                                   and ACERCAR_PORTADA[0] <= pe["acercar"] < ACERCAR_PORTADA[1]):
            fallas.append("C3D6 `portada_encuadre` es {acercar: K} con K de %g a menos de %g (la distancia de la cámara de la portada × K; solo la portada)" % ACERCAR_PORTADA)
        ev0 = next((ev for ev in g1.get("eventos") or [] if not ev.get("dice") and isinstance(ev.get("dur"), (int, float))), None)
        if pt is None and ev0 and ev0["dur"] > 0:
            ad = M3.adelanto_de(ev0.get("tipo"), ev0["dur"])
            if ad is not None and ad / ev0["dur"] < 0.5:
                avisos.append("C3D6 la portada (el cuadro cero) muestra el evento «%s» del gancho al %d %%: si el titular habla del "
                              "resultado, declara `portada_t` (segundos) o \"evento\" en el guion" % (ev0.get("tipo"), round(100 * ad / ev0["dur"])))

    # C3D7 ritmo: algo nuevo entra en pantalla cada pocos segundos
    cambios.sort()
    # S3D3: mientras la voz dice la invitación de una serie, la pantalla ya muestra «Sígueme en»: ese rato no cuenta
    inv_s = VD.segundos_voz((escenas[-1].get("invitacion") or "").strip()) if escenas and serie_de(st) and escenas[-1].get("invitacion") else 0.0
    for (a, qa), (b, qb) in zip(cambios, cambios[1:] + [(t0, "fin")]):
        if qb == "fin":
            b -= inv_s
        if b - a > RITMO_S:
            fallas.append("C3D7 ≈ %.0f s sin nada nuevo entre %s y %s (tope %.0f s): añade una clave de cámara, una marca o una cifra"
                          % (b - a, qa, qb, RITMO_S))
        elif b - a > RITMO_AVISO_S:
            avisos.append("C3D7 ≈ %.0f s sin nada nuevo entre %s y %s" % (b - a, qa, qb))

    # C3D8 el cierre: la consecuencia, sin despedirse, corto
    if escenas and escenas[-1].get("tipo") == "cierre":
        c, xc = escenas[-1], loc[-1]
        fin = (c.get("final") or "").strip()
        if not fin:
            fallas.append("C3D8 el cierre lleva `final`: la frase que queda en pantalla")
        elif VD.palabras(fin) > VD.FINAL_PALABRAS or len(fin) > VD.FINAL_CARACTERES:
            fallas.append("C3D8 la frase final tiene más de %d palabras o %d caracteres" % (VD.FINAL_PALABRAS, VD.FINAL_CARACTERES))
        elif fin:   # F11 (usuario, 2026-12-15): la frase en pantalla es la última oración de la voz; antes, aviso
            (fallas if VD.cierre_dicho_rige(st) else avisos).extend(VD.cierre_dicho({"texto": c.get("texto"), "final": fin,
                                                                                      "invitacion": c.get("invitacion")}, cod="C3D8"))
        anuncia = VD.anuncia_fin(c.get("texto"))
        if anuncia:
            fallas.append("C3D8 (F9) el cierre anuncia que el video se acabó («%s»)" % anuncia)
        if VD.PROHIBIDO_CIERRE.search(c.get("texto") or ""):
            fallas.append("C3D8 el cierre no nombra fuentes ni dice «sígueme»: eso va en pantalla")
        largo_inv = len((c.get("invitacion") or "").strip())   # S3D3: la invitación de una serie va aparte del tope
        if len(xc["voz"]) - largo_inv > CIERRE_VOZ + (1 if largo_inv else 0):
            fallas.append("C3D8 (F9) la voz del cierre tiene %d caracteres; va ≤ %d" % (len(xc["voz"]) - largo_inv, CIERRE_VOZ))
        if c.get("invitacion") and not serie_de(st):
            fallas.append("C3D8 `invitacion` es de una serie 3D (preparar --serie): fuera de una serie el cierre no pide seguir con la voz")
        # m371: cuándo entra el velo (opcional): una frase que la voz del cierre dice o segundos desde que empieza
        if c.get("velo_dice") and not buscar(estimadas(xc["voz"]), c["velo_dice"], c.get("velo_vez", 1)):
            fallas.append("C3D2 el cierre: `velo_dice` «%s» no es una frase que su voz dice" % c["velo_dice"])
        # m560: una marca (o una anotación con texto) del cierre que nace en la frase del velo, o después, vive entera
        # detrás de la frase final: nadie la lee (chixoy-hasta-tu-casa, 2026-11-30: los últimos 6 s). Falla en los
        # TRABAJOS de la ola I; en los anteriores, aviso
        pv = buscar(estimadas(xc["voz"]), c["velo_dice"], c.get("velo_vez", 1)) if c.get("velo_dice") else None
        for clase_v in ("marcas", "anotaciones") if pv else ():
            for i_v, o_v in enumerate(c.get(clase_v) or []):
                if not (isinstance(o_v, dict) and o_v.get("dice") and (o_v.get("texto") or "").strip()):
                    continue
                po = buscar(estimadas(xc["voz"]), o_v["dice"], o_v.get("vez", 1))
                if po and po[0] >= pv[0]:
                    (fallas if de_ola_i(st) else avisos).append(
                        "C3D8 el cierre: %s:%d «%s» nace en «%s», cuando ya entró el velo («%s»): queda detrás de la frase final. Ánclala "
                        "antes del velo, atrasa `velo_dice` o quítala (aplicar --escena %s --elemento %s:%d --borrar)"
                        % (clase_v, i_v, o_v["texto"].strip()[:40], o_v["dice"], c["velo_dice"], c.get("n"), clase_v, i_v))
        vd = c.get("velo_desde_s")
        if vd is not None and not (isinstance(vd, (int, float)) and not isinstance(vd, bool) and vd >= 0):
            fallas.append("C3D8 `velo_desde_s` va en segundos (≥ 0) desde que empieza el cierre")
        # C3D10 el bucle: el cierre vuelve a mirar lo que abrió el gancho
        m0 = ((escenas[0].get("camara") or [{}])[0]).get("mira")
        mf = ((c.get("camara") or [{}])[-1]).get("mira")
        if not c.get("camara"):
            fallas.append("C3D10 el cierre lleva su clave de cámara: el último cuadro encuadra al protagonista")
        elif mundo_de_escena(g, escenas[0]) != mundo_final_de(g, c):   # m775: el mundo del ÚLTIMO tramo (un `cambio` dentro del cierre cuenta)
            avisos.append("C3D10 el gancho abre en el mundo «%s» y el cierre termina en «%s»: el bucle se nota si el último cuadro vuelve a lo que abrió"
                          % (mundo_de_escena(g, escenas[0]), mundo_final_de(g, c)))
        elif m0 != mf:
            avisos.append("C3D10 el gancho mira «%s» y el cierre «%s»: el bucle se nota si el último cuadro vuelve al primero; pruébalo con "
                          "`python3 scripts/video3d.py aplicar %s --sugerir bucle` (pone ese encuadre en la última clave del cierre y lo deja "
                          "solo si pasa los gates; m460)" % (m0, mf, rel(trabajo)))

    # m542 · C3D2: el `dice` de una clave de pieza de mundo es una frase que dice una escena de ese mundo (o la que declara)
    voz_de = {x["n"]: estimadas(x["voz"]) for x in loc}
    for mid_k, pz_k, nombre_k, i_k, k in claves_con_dice(g):
        if not any(buscar(voz_de.get(e.get("n")) or [], k["dice"], k.get("vez", 1)) for e in escenas_para_clave(g, mid_k, k)):
            fallas.append("C3D2 mundo «%s», pieza «%s», %s[%d]: `dice` «%s» no lo dice %s" % (
                mid_k, pz_k.get("id"), nombre_k, i_k, k["dice"], "la escena %s" % k["escena"] if k.get("escena") is not None else "ninguna escena de ese mundo"))
        if not isinstance(k.get("t"), (int, float)) or isinstance(k.get("t"), bool):
            fallas.append("C3D2 mundo «%s», pieza «%s», %s[%d]: además de `dice` lleva su `t` estimado (segundos del video): `tiempos` lo corrige con la voz real"
                          % (mid_k, pz_k.get("id"), nombre_k, i_k))
    # m248: `hechos_voz` (opcional) = los ids verificados de lo que la voz afirma sin número; entregar los lleva a fuentes.md
    hv = g.get("hechos_voz")
    if hv is not None:
        if not isinstance(hv, list):
            fallas.append("V2 `hechos_voz` es una lista de ids de los verificacion_*.json (lo que la voz afirma sin número)")
        else:
            ok_ids = hechos_ok(trabajo)
            sueltos = [i for i in hv if i not in ok_ids]
            if sueltos:
                fallas.append("V2 `hechos_voz`: %s no es un hecho confirmado o de una_fuente de los verificacion_*.json del TRABAJO" % ", ".join(map(str, sueltos)))
    if serie_de(st):   # S3D1–S3D6: una parte de una serie 3D (solo si el usuario la pidió)
        f_se, a_se = revisar_serie(g, st, loc)
        fallas += f_se
        avisos += a_se
    # m504, m506: lo que no se verificó no se dice (voz, pantalla, `final` y captions) y los hechos que cada escena ancla
    g_nv, a_nv = revisar_no_verificado(g, trabajo)
    (fallas if de_ola_i(st) else avisos).extend(g_nv)
    avisos += a_nv
    # m491: la voz habla de mujeres y las figuras del mundo son `persona`
    for e in escenas:
        tx = e.get("texto") or ""
        # m811: «sin que lo viera ninguna mujer» habla de su AUSENCIA: no pide una figura
        if not any(not RE_NEGADA.search(tx[:m_.start()]) for m_ in RE_MUJERES.finditer(tx)):
            continue
        mu_e = MUNDOS.get(mundo_de_escena(g, e)) or {}
        dibujo = json.dumps([mu_e.get("piezas") or [], e.get("eventos") or []], ensure_ascii=False)
        if '"persona"' in dibujo and not re.search(r'"(?:mujer|embarazada|comadrona)"', dibujo):
            avisos.append("3C13 escena %s: la voz habla de mujeres («%s») y las figuras de su mundo son `persona`: quien las representa es el "
                          "objeto `mujer` (usuario, 2026-11-27; m491)" % (e.get("n"), RE_MUJERES.search(e.get("texto") or "").group()))
    # V5 el texto para publicar: un caption por plataforma (sin él, entregar no escribe caption.md)
    fallas += revisar_caption(g, st)
    g_cap, a_cap = revisar_caption_datos(g, valores, por_id, trabajo, st)
    (fallas if de_ola_i(st) else avisos).extend(g_cap)
    avisos += a_cap
    # V19 obligatoria (m218): `palabra_clave` declarada y en los primeros 100 caracteres de caption.tiktok (desde el 2026-11-18)
    f_clave, av_clave = VD.revisar_clave_obligatoria(g.get("palabra_clave"), g.get("caption") or {}, st.get("fecha"))
    fallas += f_clave
    avisos += av_clave
    # rotación: la familia del gancho elegido no repite la de los últimos videos 3D (aviso, como R9 en /video)
    fam = (g.get("gancho") or {}).get("familia") if isinstance(g.get("gancho"), dict) else None
    if fam and fam in familias_recientes(st):
        avisos.append("G3D2 el gancho es de la familia «%s», la de uno de los últimos %d videos 3D: no se repite (elige otro "
                      "candidato, salvo que el usuario haya elegido este a sabiendas)" % (fam, ROTACION_GANCHOS))
    # R17 (aviso) y R18: cómo abre la voz. Una pregunta abierta en el gancho se paga: pista en la escena 2 y la respuesta
    # entera en el último tercio (usuario, 2026-12-15)
    e1 = next((e for e in escenas if e.get("tipo") == "gancho"), escenas[0] if escenas else {})
    ap1 = VD.AP.apertura_de(VD.sin_pausas(e1.get("texto") or ""))
    if ap1 and not apertura_fija(st, trabajo):
        rep_ap = VD.AP.repite(ap1, aperturas_feed(st))
        if rep_ap:
            avisos.append("R17 el gancho abre con %s: %s en el feed (aviso: el usuario elige)" % (VD.AP.ROTULO.get(ap1), rep_ap))
    if VD.AP.pregunta_abierta(VD.sin_pausas(e1.get("texto") or "")) and VD.aperturas_rigen(st) and len(escenas) > 2:
        fallas += VD.reglas_respuesta((g.get("gancho") or {}).get("respuesta") if isinstance(g.get("gancho"), dict) else None,
                                      [e.get("texto") or "" for e in escenas],
                                      (g.get("promesa") or {}).get("forma") if isinstance(g.get("promesa"), dict) else None)

    # C3D9 (V4) duración. Con la voz ya grabada mide la voz real de cada escena (lo que `tiempos` medirá) y estima solo las
    # que todavía no tienen voz: el estimado se pasa ≈ 3–4 % y rechazaba un recorte que con la voz real cabe (2026-12-08)
    objetivo = st.get("duracion_s") or OBJETIVO_S
    estimado = sum(x["estimado_s"] for x in loc)
    medida, n_real = duracion_con_voz(trabajo, loc)
    como = ("con la voz real" if n_real == len(loc) else "con la voz real de %d escenas y el resto estimado" % n_real) if n_real else "estimada"
    if not objetivo * (1 - TOL) <= medida <= objetivo * (1 + TOL):
        fallas.append("C3D9 duración %s %.0f s; el objetivo es %d s (±%d %%)" % (como, medida, objetivo, TOL * 100))
    elif medida > objetivo * (1 + TOL_AVISO):   # m765: pasó con 72 s frente a 60 y nadie lo recortó
        avisos.append("C3D9 duración %s %.0f s: %d %% sobre el objetivo de %d s (falla al %d %%): recorta una frase antes de grabar"
                      % (como, medida, round(100 * (medida / objetivo - 1)), objetivo, TOL * 100))
    # m638: la narración de corrido y las escenas dicen lo mismo, palabra por palabra (se escribe primero la narración y se
    # reparte sin cambiar nada): una narración vieja junto a escenas retocadas pasaba el gate
    narr = " ".join(aplanar_textos(g.get("narracion"))) if g.get("narracion") else ""
    if narr.strip():
        de_narr = VD.texto_llano(narr).split()
        de_esc = VD.texto_llano(" ".join(((e.get("texto") or "") + " " + (e.get("invitacion") or "")) for e in escenas)).split()
        sin_inv = VD.texto_llano(" ".join((e.get("texto") or "") for e in escenas)).split()   # la invitación de una serie puede ir o no en la narración
        if de_narr != de_esc and de_narr != sin_inv:
            if len(de_narr) <= len(sin_inv):
                de_esc = sin_inv
            k = next((i for i, (x, y) in enumerate(zip(de_narr, de_esc)) if x != y), min(len(de_narr), len(de_esc)))
            avisos.append("C3D la narración (guion.narracion) y la voz de las escenas ya no dicen lo mismo desde la palabra %d: la narración sigue «…%s» y "
                          "las escenas «…%s». Deja las dos iguales (aplicar --voz cambia las dos a la vez; m638)"
                          % (k + 1, " ".join(de_narr[max(0, k - 2):k + 5]), " ".join(de_esc[max(0, k - 2):k + 5])))
    # m762: el director planeó un mundo (direccion.json) y el guion no lo usa: que la sesión se lo diga al usuario
    ruta_dir = os.path.join(trabajo, "direccion.json")
    if os.path.exists(ruta_dir):
        try:
            planeados = [str(x.get("id")) for x in leer(ruta_dir).get("mundos") or [] if isinstance(x, dict) and x.get("id")]
        except (OSError, ValueError, AttributeError):
            planeados = []
        usados = {mundo_de_escena(g, e) for e in escenas} | {cb.get("mundo") for e in escenas for cb in e.get("cambios") or []}
        sin_usar = [m_ for m_ in planeados if m_ not in usados]
        if sin_usar and usados:
            avisos.append("C3D12 la dirección planeó %s y el guion no %s usa en ninguna escena: dilo al usuario antes de que elija el cierre (m762)"
                          % (", ".join("«%s»" % m_ for m_ in sin_usar), "lo" if len(sin_usar) == 1 else "los"))
    # m781: un `acercamiento` es para pasar del mapa al lugar (o al revés): entre dos mundos de la misma escala es un fundido
    # m792: `arboladotraficoosm` con `tamano` ≥ 3 (el del mapa visto de lejos) y la cámara a menos de 500 m: carros y árboles al triple
    for a_e, b_e in zip(escenas, escenas[1:]):
        if b_e.get("transicion") == "acercamiento":
            ea, eb = ((MUNDOS.get(mundo_final_de(g, a_e)) or {}).get("escala") or "pais"), ((MUNDOS.get(mundo_de_escena(g, b_e)) or {}).get("escala") or "pais")
            if ea == eb:
                avisos.append("C3D12 escena %s: `transicion: \"acercamiento\"` une dos mundos de la misma escala (%s): el acercamiento es del mapa al "
                              "lugar; aquí va `fundido` (m781)" % (b_e.get("n"), ea))
    for e in escenas:
        mu_e = MUNDOS.get(mundo_de_escena(g, e)) or {}
        grandes = [p_.get("id") for p_ in mu_e.get("piezas") or [] if p_.get("tipo") == "arboladotraficoosm" and isinstance(p_.get("tamano"), (int, float)) and p_["tamano"] >= 3]
        cerca = [c_ for c_ in e.get("camara") or [] if (isinstance(c_.get("dist_m"), (int, float)) and c_["dist_m"] < 500)
                 or (isinstance(c_.get("dist_km"), (int, float)) and c_["dist_km"] < 0.5)]
        if grandes and cerca:
            avisos.append("C3D escena %s: la cámara baja de 500 m y «%s» (arboladotraficoosm) lleva `tamano` ≥ 3, el del mapa visto de lejos: "
                          "carros y árboles saldrán al triple; con la cámara cerca va de 1 a 1.6 (m792)" % (e.get("n"), grandes[0]))
    tope = tope_duracion(st)
    if medida > tope + (0.5 if loc and n_real == len(loc) else 0):   # con toda la voz real, la tolerancia de `tiempos`
        fallas.append("C3D9 duración %s %.*f s: %s dura a lo más %d s (%d min)" % (
            como, 1 if n_real else 0, medida, "una parte de serie 3D" if es_parte_3d(st) else "un video 3D", tope, tope // 60))
    of_g = oficio_de(st)   # el oficio que `construir` le pondrá (m819: el del TRABAJO, no el máximo)
    por_ficha = of_g >= 2 and any(M3.sfx_de(ev, of_g) for e in escenas for ev in e.get("eventos") or [])   # m608
    if estimado > SFX_AVISO_S and not tiene_sfx(escenas) and not por_ficha:
        avisos.append("C3D9 ≈ %.0f s sin ningún efecto de sonido: pon `sfx` (design/sfx/catalogo.json) al menos en el evento del gancho "
                      "y en los cambios de mundo (m403, m413)" % estimado)
    # m609: pista, paleta y primer efecto del gancho que repiten lo de los últimos videos 3D (aviso; rotar dentro del tema)
    import sonido3d as SO
    gancho_evs = sorted((e for e in (escenas[0].get("eventos") or []) if isinstance(e, dict)), key=lambda e: float(e.get("t") or 0)) if escenas else []
    avisos += SO.avisos_rotacion(st, next((x for x in (M3.sfx_de(ev, of_g) for ev in gancho_evs) if x), None))
    # PB / RL (m-2026-11-20): en una saga (modo pueblo o relieve) cada número que el pueblo o el mapa muestra sale de una
    # cifra verificada, con la escena que eligió la forma del dato (scripts/video3d_modos.py)
    f2, a2 = revisar_ubicacion(st, g, escenas)   # C3D20 · el dónde con los 22 departamentos (usuario, 2026-12-09)
    fallas += f2
    avisos += a2
    if st.get("modo") == "express":   # /noticia-express: NX1–NX9 (scripts/express.py), con todo lo que el guion dice y su duración
        import express as NX
        f2, a2 = NX.gates(g, trabajo, textos_guion(g), estimado)
        fallas += f2
        avisos += a2
    elif st.get("modo") in MODOS_3D.MODOS:
        f2, a2 = MODOS_3D.gates(g, trabajo, st["modo"])
        fallas += f2
        avisos += a2
    if EN3.es(st):
        fallas, avisos = EN3.filtrar(fallas, avisos, st)
    return fallas, avisos, {"voz": EN3.de(st).get("voz") or VD.VOZ, "caracteres": sum(len(x["voz"]) for x in loc), "estimado_s": round(estimado, 1),
                            "objetivo_s": objetivo, "n_escenas": len(loc), "voz_continua": bool(secuencias),
                            "secuencias": secuencias, "escenas": loc}


# ---------- maqueta.json: cada `dice` en su segundo ----------
def revisar_ubicacion(st, g, escenas):
    """C3D20 · el dónde se lee (usuario, 2026-12-09, sobre «Las tradiciones por dentro»: «muestras el mapa como en relieve
    pero como está tan cerca y en relieve y sin divisiones realmente no se sabe exactamente dónde está»). Un momento de
    mapa que solo dice dónde (un mundo `pais` sin `mapa_razon`) es país → departamento → punto:
      · el mundo lleva la pieza `ubicacion` (los 22 departamentos; `departamento` = el del lugar, `tambien` si la voz
        nombra lugares de otros);
      · la primera escena en ese mundo ABRE con el país entero (su primera clave de cámara a ≥ UBICAR_DIST_KM);
      · un `mapear` `encender` de esa pieza enciende el departamento cuando la voz lo nombra.
    → (fallas, avisos). FALLA en los TRABAJOS preparados desde UBICAR_DESDE; aviso en los anteriores. /relieve no entra
    (es el mapa de un dato) ni un mundo con `mapa_razon` (el territorio es lo que se cuenta)."""
    if (st or {}).get("modo") == "relieve":
        return [], []
    fallas = []
    COMO = ("país → departamento → punto: la pieza `ubicacion` (departamento GT01–GT22 del lugar), la primera clave de la escena "
            "con el país entero (dist_km ≥ %d, elevacion ≈ 78) y un `mapear` accion encender de esa pieza cuando la voz nombra el "
            "lugar; luego la cámara baja hasta el punto con el contorno del departamento visible (flujo-video3d.md, «El dónde»)" % UBICAR_DIST_KM)
    for mid, mu in mundos_de(g).items():
        mu = mu or {}
        if (mu.get("escala") or "pais") in ESCALAS_CERCA or len((mu.get("mapa_razon") or "").strip()) >= MAPA_RAZON_MIN:
            continue
        suyas = [e for e in escenas if mundo_de_escena(g, e) == mid]
        if not suyas:
            continue
        ubic = [p.get("id") for p in mu.get("piezas") or [] if p.get("tipo") == "ubicacion"]
        if not ubic:
            fallas.append("C3D20 el mundo «%s» dice dónde sin los departamentos (relieve de cerca y sin divisiones no se sabe dónde "
                          "queda): %s" % (mid, COMO))
            continue
        cam0 = next((c for c in suyas[0].get("camara") or [] if isinstance(c, dict)), {})
        if float(cam0.get("dist_km") or 0) < UBICAR_DIST_KM:
            fallas.append("C3D20 escena %s: el momento de mapa «%s» no abre con el país entero (dist_km %s; desde %d): %s"
                          % (suyas[0].get("n"), mid, cam0.get("dist_km"), UBICAR_DIST_KM, COMO))
        if not any(ev.get("tipo") == "mapear" and ev.get("pieza") in ubic and ev.get("accion") == "encender"
                   for e in suyas for ev in e.get("eventos") or [] if isinstance(ev, dict)):
            fallas.append("C3D20 el mundo «%s»: ningún `mapear` encender enciende el departamento del lugar (pieza %s)" % (mid, ubic[0]))
    if str((st or {}).get("fecha") or "") < UBICAR_DESDE:
        return [], [x + " [aviso: TRABAJO anterior al %s]" % UBICAR_DESDE for x in fallas]
    return fallas, []


SENAL_DESDE = "2026-12-13"           # C3D25 FALLA en los TRABAJOS preparados desde ese día; AVISO en los anteriores y en express
SENAL_LARGO = 7                      # una parte cuyo nombre trae una palabra de ≥ 7 letras (bocatoma, chimenea, subestación) falla; las cortas («línea», «presa») avisan: son palabras de todos los días
SENALAN = ("sobre", "sigue", "en", "de", "a", "desde")   # dónde lleva su ancla una anotación (foco, etiqueta, medida, partes, flecha, cota)


def revisar_senal(g, maqueta, st):
    """C3D25 · lo que la voz nombra queda SEÑALADO (el estándar de lo 3D; usuario, 2026-12-12: «no se ve qué se explica»)
    → (fallas, avisos). Sobre la maqueta ya construida, nunca sobre píxeles.

    En cada mundo de cerca, las piezas publican sus partes con nombre (`_lugares`: «central.bocatoma» → «Bocatoma»). Si la
    voz de ese mundo dice el nombre de una parte, algo la señala en ese mundo: un foco, su rótulo (`partes`), una flecha,
    una cota, una etiqueta o una marca puestas en ella (o que la nombran), un evento sobre ella o una clave de cámara que
    la mira. Cuándo entra cada señal lo dice su `dice` (C3D2). Un nombre largo falla; uno corto (una palabra de todos los
    días: «línea», «presa») avisa. En los TRABAJOS anteriores a SENAL_DESDE y en express, todo es aviso."""
    fallas, avisos = [], []
    if not isinstance(maqueta, dict):
        return fallas, avisos
    estricto = str((st or {}).get("fecha") or "") >= SENAL_DESDE and not express_de_plantilla(st)
    partes = M3.TR.partir(maqueta) if M3.TR.es_tramos(maqueta) else [({"mundo": None}, maqueta)]
    por_mundo = {}
    for info, sub in partes:
        mu = sub.get("mundo") or {}
        if (mu.get("escala") or "pais") not in ESCALAS_CERCA:
            continue
        d = por_mundo.setdefault(info.get("mundo"), {"lug": {}, "refs": set(), "rotulos": []})
        try:
            R = M3.resolver(sub, "9:16")
            d["lug"].update({k: v.get("nombre") for k, v in ((R.get("mundo") or {}).get("lugares") or {}).items() if "." in k and v.get("nombre")})
        except Exception:    # noqa: BLE001 — una maqueta que no resuelve la dice M3D2 en el check
            continue

        def ref(v, d=d):
            if isinstance(v, str):
                d["refs"].add(v)
            elif isinstance(v, dict) and isinstance(v.get("lugar"), str):
                d["refs"].add(v["lugar"])
        for k in sub.get("camara") or []:
            ref(k.get("mira"))
        for k in sub.get("marcas") or []:
            ref(k.get("lugar"))
            d["rotulos"].append(fichas("%s %s" % (k.get("texto", ""), k.get("sub", ""))))
        for a in sub.get("anotaciones") or []:
            for c in SENALAN:
                v = a.get(c)
                for it in (v if isinstance(v, list) else [v]):
                    if isinstance(it, dict) and "en" in it:
                        ref(it.get("en"))
                        d["rotulos"].append(fichas(str(it.get("texto", ""))))
                    else:
                        ref(it)
            d["rotulos"].append(fichas("%s %s %s" % (a.get("texto", ""), a.get("sub", ""), a.get("rotulo", ""))))
        for e in sub.get("eventos") or []:
            for v in e.values():
                for it in (v if isinstance(v, list) else [v]):
                    if isinstance(it, str) and "." in it:
                        d["refs"].add(it)
    dentro = lambda toks, lista: any(lista[i:i + len(toks)] == toks for i in range(len(lista) - len(toks) + 1))
    for mid, d in por_mundo.items():
        voz = [fichas(e.get("texto") or "") for e in escenas_de(g) if mid is None or mundo_de_escena(g, e) == mid]
        vistos = set()
        for r0, nombre in sorted(d["lug"].items()):
            toks = fichas(nombre)
            if not toks or tuple(toks) in vistos or max(len(t) for t in toks) < 5:
                continue
            vistos.add(tuple(toks))
            if not any(dentro(toks, v) for v in voz):
                continue
            mismas = {r for r, n in d["lug"].items() if fichas(n) == toks}
            if (mismas & d["refs"]) or any(r.split(".", 1)[1] in d["refs"] for r in mismas) or any(dentro(toks, rot) for rot in d["rotulos"]):
                continue
            msg = ("C3D25 mundo «%s»: la voz nombra «%s» (una parte de la pieza «%s») y nada la señala: ponle el foco, su rótulo, una flecha o "
                   "una marca con el `dice` de esa frase, o que la cámara la mire (lo que se nombra se ve; usuario, 2026-12-12)"
                   % (mid or "único", nombre, r0.split(".", 1)[0]))
            (fallas if estricto and max(len(t) for t in toks) >= SENAL_LARGO else avisos).append(msg)
    return fallas, avisos


def revisar_mapa(st, maqueta, total, real=False):
    """C3D20 · el mapa es un momento (usuario, 2026-11-30) → (fallas, avisos, línea de medida).

    Mide, sobre la maqueta ya construida (los segundos estimados o los de la voz real), cuánto tiempo pasa el video en
    mundos de escala `pais` (el mapa del país con sus líneas) y en qué rachas. Sin `mapa_razon` en el mundo:
      · ninguna racha de mapa dura más de MAPA_MOMENTO_S (MAPA_MOMENTO_REAL_S con la voz real);
      · todas juntas no pasan de MAPA_TOTAL del video;
      · un video que tiene mundos de cerca no ABRE en el mapa (primero se ve la cosa como es).
    Con `mapa_razon` (≥ MAPA_RAZON_MIN caracteres: por qué eso se entiende desde arriba y no de cerca) la racha pasa, y
    desde MAPA_AVISO del video se avisa: el storyboard y la razón se le enseñan al usuario antes de la voz. La saga
    /relieve es un mapa por definición y no entra. En los TRABAJOS anteriores a MAPA_DESDE todo es aviso."""
    if (st or {}).get("modo") == "relieve" or not total:
        return [], [], None
    mundos = maqueta.get("mundos") or {"principal": maqueta.get("mundo") or {}}
    tramos = maqueta.get("tramos") or [{"mundo": "principal", "desde": 0.0, "hasta": total}]

    def es_mapa(mid):
        return ((mundos.get(mid) or {}).get("escala") or "pais") not in ESCALAS_CERCA

    def con_razon(mid):
        return len(((mundos.get(mid) or {}).get("mapa_razon") or "").strip()) >= MAPA_RAZON_MIN
    rachas = []   # una por cada rato seguido en el mapa (aunque pase por dos mundos de `pais`)
    for i, tr in enumerate(tramos):
        if not es_mapa(tr.get("mundo")):
            continue
        if rachas and rachas[-1]["i"] == i - 1:
            rachas[-1].update(i=i, hasta=tr["hasta"])
            rachas[-1]["mundos"].append(tr["mundo"])
        else:
            rachas.append({"i": i, "desde": tr["desde"], "hasta": tr["hasta"], "mundos": [tr["mundo"]], "abre": i == 0})
    if not rachas:
        return [], [], None
    for r in rachas:
        r["dur"] = r["hasta"] - r["desde"]
        r["razon"] = all(con_razon(m) for m in r["mundos"])
        r["nombre"] = ", ".join("«%s»" % m for m in dict.fromkeys(r["mundos"]))
    suma = sum(r["dur"] for r in rachas)
    linea = "mapa del país: %.1f s (%d %% del video) en %d momento(s); el más largo, %.1f s%s" % (
        suma, round(100 * suma / total), len(rachas), max(r["dur"] for r in rachas),
        "" if all(r["razon"] for r in rachas) else " · tope sin `mapa_razon`: %.0f s seguidos y %d %% en total" % (MAPA_MOMENTO_S, round(100 * MAPA_TOTAL)))
    COMO = ("enseña de cerca y en 3D lo que la voz nombra, como es (un mundo `esquema` o `ciudad`), y deja el mapa un momento para "
            "decir dónde; solo si lo que se cuenta ES el territorio (algo que lo cruza o lo cubre: una falla, una tormenta, una ruta "
            "larga, una frontera, un dato por departamento) dilo en `mundos.<id>.mapa_razon` (una frase: por qué se entiende desde "
            "arriba y no de cerca)")
    fallas, avisos = [], []
    tope = MAPA_MOMENTO_REAL_S if real else MAPA_MOMENTO_S
    sin = [r for r in rachas if not r["razon"]]
    for r in sin:
        if r["dur"] > tope + 1e-6:
            fallas.append("C3D20 el mapa del país se queda %.1f s seguidos (%s, %.1f–%.1f s; un momento son ≤ %.0f s): %s"
                          % (r["dur"], r["nombre"], r["desde"], r["hasta"], MAPA_MOMENTO_S, COMO))
        elif r["dur"] > MAPA_MOMENTO_S + 1e-6:
            avisos.append("C3D20 con la voz real el mapa del país se queda %.1f s seguidos (%s; un momento son ≤ %.0f s): pasa por el "
                          "margen de la voz, pero mira si ese rato se sostiene" % (r["dur"], r["nombre"], MAPA_MOMENTO_S))
    suma_sin = sum(r["dur"] for r in sin)
    if len(sin) > 1 and suma_sin > max(tope, MAPA_TOTAL * total) + 1e-6:
        fallas.append("C3D20 los momentos de mapa suman %.1f s (%d %% del video; tope %d %%): quita los que no dicen dónde o %s"
                      % (suma_sin, round(100 * suma_sin / total), round(100 * MAPA_TOTAL), COMO))
    hay_cerca = any(not es_mapa(tr.get("mundo")) for tr in tramos)
    if hay_cerca and rachas[0]["abre"] and not rachas[0]["razon"]:
        fallas.append("C3D20 el video abre en el mapa del país (%s) y tiene mundos de cerca: primero se ve la cosa en 3D, como es; "
                      "el mapa viene después, un momento, para decir dónde (o di en `mapa_razon` por qué el gancho es el territorio)"
                      % rachas[0]["nombre"])
    suma_con = sum(r["dur"] for r in rachas if r["razon"])
    if suma_con > MAPA_AVISO * total:
        avisos.append("C3D20 el mapa del país ocupa %.1f s (%d %% del video) con `mapa_razon`: antes de grabar la voz, enséñale al "
                      "usuario el storyboard y la razón (%s)" % (suma_con, round(100 * suma_con / total),
                                                                 "; ".join("%s: %s" % (m, ((mundos.get(m) or {}).get("mapa_razon") or "").strip())
                                                                           for m in dict.fromkeys(x for r in rachas if r["razon"] for x in r["mundos"]))))
    for mid, mu in mundos.items():
        if (mu or {}).get("mapa_razon") is not None and es_mapa(mid) and not con_razon(mid):
            fallas.append("C3D20 el mundo «%s»: `mapa_razon` es una frase (≥ %d caracteres): qué cruza o cubre el territorio y por qué "
                          "se entiende desde arriba" % (mid, MAPA_RAZON_MIN))
    if str((st or {}).get("fecha") or "") < MAPA_DESDE:   # un video anterior a la regla se retoca sin rehacer su guion
        return [], [x + " [aviso: TRABAJO anterior al %s]" % MAPA_DESDE for x in fallas] + avisos, linea
    return fallas, avisos, linea


def linea_de_tiempo(trabajo, loc, real, ritmo=1.0):
    """Por escena: desfase global, duración, palabras habladas y fichas de pantalla (con tiempos locales). `ritmo` solo
    cuenta con tiempos estimados."""
    out, off, avisos = [], 0.0, []
    for e in loc["escenas"]:
        if real:
            habladas, _, av = VD.voz_de_escena(trabajo, e)
            avisos += av
            dur_voz = VD.ffprobe_dur(os.path.join(trabajo, "audio", "voz_%d_r.mp3" % e["n"]))
        else:
            habladas = estimadas(e["voz"], ritmo)
            dur_voz = habladas[-1]["end"] if habladas else 0.0
        pantalla = VD.alinear(e, habladas)   # ValueError = V6: lo grabado no es lo escrito
        dur = cuadro(dur_voz + e["cola"])
        out.append({"n": e["n"], "tipo": e["tipo"], "acto": e.get("acto"), "off": cuadro(off), "dur": dur, "habladas": habladas,
                    "pantalla": pantalla, "fin_voz": habladas[-1]["end"] if habladas else 0.0})
        off = cuadro(off) + dur
    return out, cuadro(off), avisos


def en_tramos(maqueta, g, segmentos, total, de_escena):
    """La maqueta de un mundo → la de varios (scripts/maqueta_tramos.py): un tramo por cada racha del mismo mundo (las
    escenas seguidas en él, partidas también donde una escena declara un `cambio` de mundo a mitad de su voz); cada cosa
    va al tramo de su ancla (el segundo en que la voz la dice) y se recorta a él."""
    rachas, mundo_seg = [], []   # mundo_seg: (escena, segundo, mundo) de cada segmento, para repartir lo de cada escena
    for t0, mid, trans, fs, n_e in segmentos:
        mundo_seg.append((n_e, t0, mid))
        if rachas and rachas[-1]["mundo"] == mid:
            continue
        if rachas and t0 - rachas[-1]["t0"] < 1e-3:   # un cambio justo al empezar su escena: manda el cambio
            rachas[-1].update(mundo=mid, trans=trans, fs=fs)
            continue
        rachas.append({"mundo": mid, "t0": t0, "trans": trans, "fs": fs})
    tramos = []
    for i, r in enumerate(rachas):
        a = 0.0 if i == 0 else r["t0"]
        b = total if i == len(rachas) - 1 else rachas[i + 1]["t0"]
        tr = {"id": "%s-%d" % (r["mundo"], i + 1), "mundo": r["mundo"], "desde": cuadro(a), "hasta": cuadro(b),
              "camara": [], "eventos": [], "marcas": [], "anotaciones": [], "_t0": a}   # _t0: sin redondear al cuadro
        if i > 0:
            tr["transicion"] = r["trans"] or "fundido"
            if r["fs"] is not None:
                tr["fundido_s"] = r["fs"]
        tramos.append(tr)

    def tramo_de(ancla):
        # el mundo de una cosa: entre los segmentos de SU escena, el último que ya empezó en su ancla (lo anclado a la frase
        # de un cambio va al mundo nuevo; la clave `al: fin` de una escena se queda en su mundo aunque caiga en el borde)
        n_e, t = ancla
        suyos = [(t0, mid) for n2, t0, mid in mundo_seg if n2 == n_e]
        mid = ([m for t0, m in suyos if t + 1e-6 >= t0] or [suyos[0][1]])[-1]
        cand = [i for i, tr in enumerate(tramos) if tr["mundo"] == mid and tr["_t0"] <= t + 1e-6]
        return cand[-1] if cand else next(i for i, tr in enumerate(tramos) if tr["mundo"] == mid)
    for clave, lista in (("camara", maqueta["camara"]), ("eventos", maqueta["eventos"]), ("marcas", maqueta["marcas"]),
                         ("anotaciones", maqueta.get("anotaciones") or [])):
        for o in lista:
            tr = tramos[tramo_de(de_escena[id(o)])]
            o = dict(o, t=cuadro(min(max(o["t"], tr["desde"]), tr["hasta"])))
            if clave == "eventos":
                lim = tr["hasta"] - o["t"]
                d = round(min(o["dur"], lim), 3)
                if d > lim:   # redondear hacia arriba lo sacaba del tramo (82.1337 > 82.1333: M3D13 con la voz real, 2026-12-06)
                    d = int(lim * 1000) / 1000   # hacia abajo (lim > 0)
                o["dur"] = max(0.1, d)
            elif "hasta" in o:
                o["hasta"] = cuadro(min(o["hasta"], tr["hasta"]))
            tr[clave].append(o)
    for tr in tramos:
        tr.pop("_t0", None)
        tr["camara"].sort(key=lambda c: c["t"])
        if tr["camara"] and tr["camara"][0]["t"] > tr["desde"]:   # el tramo abre en su primera clave
            tr["camara"].insert(0, dict(tr["camara"][0], t=tr["desde"]))
        tr["eventos"].sort(key=lambda v: v["t"])
        for k in ("marcas", "anotaciones"):
            if not tr[k]:
                tr.pop(k)
    out = {k: v for k, v in maqueta.items() if k not in ("mundo", "camara", "eventos", "marcas", "anotaciones")}
    out["mundos"] = mundos_de(g)
    out["tramos"] = tramos
    if out.get("protagonista") and not any(out["protagonista"] in {p.get("id") for p in m.get("piezas") or []} for m in out["mundos"].values()):
        out.pop("protagonista")
    return out


def claves_con_dice(g):
    """m542: las entradas {t, …, dice} de las listas de una pieza de mundo (las `claves` de un ciclón, de un actor) →
    [(id del mundo, pieza, nombre de la lista, índice, la entrada)]."""
    out = []
    for mid, mu in mundos_de(g).items():
        for pz in (mu or {}).get("piezas") or []:
            for nombre, v in pz.items():
                if isinstance(v, list):
                    out += [(mid, pz, nombre, i, k) for i, k in enumerate(v) if isinstance(k, dict) and isinstance(k.get("dice"), str) and k["dice"].strip()]
    return out


def escenas_para_clave(g, mid, k):
    """Las escenas en cuya voz se busca el `dice` de una clave de pieza: la que declara (`escena: N`) o, en orden, las que
    pasan en ese mundo (o cambian a él); si no hay ninguna, todas."""
    esc = escenas_de(g)
    if k.get("escena") is not None:
        return [e for e in esc if e.get("n") == k["escena"]]
    del_mundo = [e for e in esc if mundo_de_escena(g, e) == mid or any(cb.get("mundo") == mid for cb in e.get("cambios") or [])]
    return del_mundo or esc


def anclar_piezas(g, por_n):
    """m542: una clave de una pieza de mundo puede llevar `dice` (una frase de la voz, como las de cámara; con `escena`,
    `vez` y `al: "fin"` opcionales) además de su `t` estimado: aquí su `t` pasa a ser el segundo en que la voz lo dice, con
    los tiempos estimados o con los reales. El ciclón de Mitch tocaba tierra 3 s antes que la voz porque sus `t` eran los
    del video estimado. → una copia del guion con sus mundos anclados (el guion.json no se toca)."""
    if not claves_con_dice(g):
        return g
    g = dict(g)
    for campo in ("mundo", "mundos"):
        if g.get(campo) is not None:
            g[campo] = copy.deepcopy(g[campo])
    for mid, pz, nombre, i, k in claves_con_dice(g):
        t = None
        for e in escenas_para_clave(g, mid, k):
            x = por_n.get(e.get("n"))
            pos = buscar(x["habladas"], k["dice"], k.get("vez", 1)) if x else None
            if pos:
                t = x["off"] + (x["habladas"][pos[1]]["end"] if k.get("al") == "fin" else x["habladas"][pos[0]]["start"])
                break
        if t is None:
            raise ValueError("mundo «%s», pieza «%s», %s[%d]: la voz no dice «%s»" % (mid, pz.get("id"), nombre, i, k["dice"]))
        k["t"] = cuadro(t)
        for sobra in ("dice", "escena", "vez", "al"):
            k.pop(sobra, None)
    return g


def capa_serie(capa, g, st, tl, total, eventos=(), marcas=()):
    """El sello, la etiqueta y el temario de una parte de serie (decisión del usuario, 2026-12-06; VD.serie_temario): el
    titular del gancho lleva el sello «PARTE N DE M» (desde la parte 2, con por dónde empezar) hasta max(SELLO_S, la
    portada + 0.3 s); después, la etiqueta «Parte N/M» al final de la barra hasta la pantalla final; y en la parte 1, durante
    la escena `temario_serie`, la lista de las partes (cada una se enciende cuando la voz dice su ordinal). Lo pone el
    script: el director no lo escribe. Una parte anterior a la regla no cambia."""
    sello = VD.sello_de(st)
    if not sello:
        return
    tits = capa["titulares"]
    fin = (capa.get("cierre") or {}).get("t", total)
    ti0 = tits[0] if tits and tits[0]["t"] <= 0.1 else None
    if ti0:
        pt = g.get("portada_t")   # el segundo de la portada (portada_t): el sello tiene que salir en ella
        if pt == "evento":
            evs = [e for e in eventos if e["t"] <= EVENTO_GANCHO_S]
            pt = min(evs, key=lambda e: e["t"])["t"] + min(evs, key=lambda e: e["t"])["dur"] if evs else 0.0
        pt = float(pt) if isinstance(pt, (int, float)) and not isinstance(pt, bool) else 0.0
        ti0["sello"] = {"texto": sello["texto"], "nota": sello["nota"], "hasta": cuadro(min(ti0["hasta"], max(VD.SELLO_S, pt + 0.3)))}
        ti0["kicker"] = ""   # el sello ocupa el lugar del kicker
    tem = next((e for e in escenas_de(g) if e.get("temario_serie")), None)
    x = next((x for x in tl if tem and x["n"] == tem.get("n")), None)
    if x and sello["parte"] == 1:
        temario_capa(capa, st, sello, x, marcas)
    t_etq = ti0["sello"]["hasta"] if ti0 else 0.0
    if fin - t_etq > 0.5:
        capa["etiqueta"] = {"texto": sello["etiqueta"], "t": cuadro(t_etq), "hasta": cuadro(fin)}


def temario_capa(capa, st, sello, x, marcas):
    """S3D8: la lista de las partes durante la escena del temario (x: su entrada de la línea de tiempo)."""
    import serie as SR   # noqa: E402
    tits = capa["titulares"]
    plan = plan_serie(serie_de(st)["slug"]) or {}
    por_n = {p.get("n"): p for p in plan.get("partes") or []}
    habladas = x.get("habladas") or []
    partes = []
    for k in range(1, sello["de"] + 1):
        t_on = x["off"]
        if k > 1:
            w = next((w for w in habladas if VD._plano(w.get("text") or "").strip(".,;:") == VD._plano(SR.ORDINAL.get(k, "@"))), None)
            t_on = x["off"] + (w["start"] if w else x["dur"] * (k - 1) / sello["de"])
        partes.append({"n": k, "titulo": (por_n.get(k) or {}).get("titulo") or "Parte %d" % k, "t_on": cuadro(t_on)})
    a, b = cuadro(x["off"]), cuadro(x["off"] + x["dur"])
    capa["temario"] = {"t": a, "hasta": b, "parte": 1, "kicker": "En %s partes" % SR.CARDINAL.get(sello["de"], sello["de"]), "partes": partes}
    for ti in tits:   # nada más en pantalla mientras está la lista (M3D5): el titular que venía se va cuando entra
        if ti["t"] < a < ti["hasta"]:
            ti["hasta"] = a
            if isinstance(ti.get("sello"), dict):
                ti["sello"]["hasta"] = min(ti["sello"]["hasta"], a)
    for o in list(capa.get("cifras") or []) + list(marcas or []):   # … ni la cifra ni la marca que seguían vivas
        if o["t"] < a < o["hasta"]:
            o["hasta"] = a


def construir(trabajo, g, loc, real, solo_escenas=None, ritmo=1.0):
    """maqueta.json (referencias/diseno/maqueta3d.md) desde el guion y la línea de tiempo. `ritmo` (solo con tiempos
    estimados): la voz más rápida (< 1) o más lenta (> 1) de lo estimado, para probar el margen antes de grabar."""
    st = estado(trabajo)
    nueva = voz_nueva(st)
    tl, total, avisos = linea_de_tiempo(trabajo, loc, real, ritmo * (RITMO_3D if nueva else 1.0))
    por_n = {x["n"]: x for x in tl}
    g = anclar_piezas(g, por_n)   # m542: las claves de pieza con `dice`, al segundo en que la voz lo dice
    escenas = [e for e in escenas_de(g) if not solo_escenas or e["n"] in solo_escenas]

    def momento(x, o, clave="dice", al=None):
        # `al: "fin"`: al terminar la frase (o, sin `dice`, al terminar la voz de la escena): una clave de cámara así
        # hace que el vuelo dure toda la escena y LLEGUE a ese encuadre al final
        al = al or (o.get("al") if clave == "dice" else None) or "inicio"
        if not o.get(clave):
            return (x["off"] + (x["fin_voz"] if al == "fin" else 0.0)) if clave == "dice" else None
        pos = buscar(x["habladas"], o[clave], o.get("vez", 1) if clave == "dice" else 1)
        if not pos:
            raise ValueError("escena %d: la voz no dice «%s»" % (x["n"], o[clave]))
        return x["off"] + (x["habladas"][pos[0]]["start"] if al == "inicio" else x["habladas"][pos[1]]["end"])

    def fin_de(x, o):
        if o.get("hasta_dice"):
            return momento(x, o, "hasta_dice", "fin") + 0.4
        if isinstance(o.get("dura"), (int, float)):
            return None
        hasta = por_n.get(o["hasta"]) if isinstance(o.get("hasta"), int) else x
        return (hasta or x)["off"] + (hasta or x)["dur"]

    camara, eventos, marcas, cifras, titulares, anotaciones = [], [], [], [], [], []
    de_escena = {}   # id(objeto) → segundo de su ancla (para repartir cámara, eventos, marcas y anotaciones en tramos)
    anclas = []      # el segundo del ancla de cada cosa, en el orden en que entra (lo usa en_tramos)
    segmentos = []   # (segundo, mundo, transicion, fundido_s): dónde empieza cada mundo (la escena, o un `cambio` a mitad de ella)
    for e in escenas:
        x = por_n[e["n"]]
        segmentos.append((x["off"], mundo_de_escena(g, e), e.get("transicion"), e.get("fundido_s"), e["n"]))
        for cb in e.get("cambios") or []:   # CAMBIO DE MUNDO a mitad de la escena, anclado a una frase de su voz
            segmentos.append((momento(x, cb), cb.get("mundo"), cb.get("transicion"), cb.get("fundido_s"), e["n"]))
        antes = {k: len(v) for k, v in (("c", camara), ("e", eventos), ("m", marcas), ("a", anotaciones))}
        anclas_e = []
        for c in e.get("camara") or []:
            camara.append(dict({k: v for k, v in c.items() if k not in ("dice", "vez", "al")}, t=cuadro(momento(x, c))))
            anclas_e.append(("c", momento(x, c)))
        for ev in e.get("eventos") or []:
            anclas_e.append(("e", momento(x, ev)))
            t = max(0.0, momento(x, ev) - float(ev.get("adelanto", 0.0)))
            dur = ev["dur"] if isinstance(ev.get("dur"), (int, float)) else momento(x, ev, "hasta_dice", "fin") - t
            eventos.append(dict({k: v for k, v in ev.items() if k not in ("dice", "vez", "al", "hasta_dice", "adelanto")}, t=cuadro(t), dur=round(dur, 3)))
        for clase, lista, dst in (("marca", e.get("marcas") or [], marcas), ("cifra", e.get("cifras") or [], cifras),
                                  ("anotacion", e.get("anotaciones") or [], anotaciones)):
            for o in lista:
                if clase != "cifra":
                    anclas_e.append(({"marca": "m", "anotacion": "a"}[clase], momento(x, o)))
                t = max(x["off"], momento(x, o) - ADELANTO)
                fin = fin_de(x, o)
                fin = t + o["dura"] if fin is None else fin
                mas = {}
                if clase == "anotacion" and isinstance(o.get("de"), list) and any(isinstance(it, dict) and it.get("dice") for it in o["de"]):
                    # «partes» (2026-12-12): cada parte entra cuando la voz la NOMBRA: el `dice` de la parte se vuelve su `t`
                    mas["de"] = [dict({k: v for k, v in it.items() if k not in ("dice", "vez", "al")},
                                      **({"t": cuadro(max(t, momento(x, it) - ADELANTO))} if it.get("dice") else {})) if isinstance(it, dict) else it for it in o["de"]]
                dst.append(dict({k: v for k, v in o.items() if k not in ("dice", "vez", "al", "hasta_dice", "hasta", "dura", "cifra")},
                                t=cuadro(t), hasta=cuadro(min(fin, total)), **mas))
        for k, v in (("c", camara), ("e", eventos), ("m", marcas), ("a", anotaciones)):
            ts = [t for kk, t in anclas_e if kk == k]
            for o, ta in zip(v[antes[k]:], ts):
                de_escena[id(o)] = (e["n"], ta)
        if e.get("titular"):
            ti = e["titular"]
            t = max(x["off"], momento(x, ti) - (ADELANTO if ti.get("dice") else 0.0))
            fin = fin_de(x, ti)
            titulares.append({"t": cuadro(t), "kicker": ti.get("kicker", ""), "texto": ti["texto"],
                              "hasta": t + ti["dura"] if fin is None else fin})
    camara.sort(key=lambda c: c["t"])
    if nueva:   # una cifra sale cuando entra la siguiente (como los titulares): nunca hay dos a la vez. Si así no alcanza a
        # leerse, M3D5 lo dice («dura … y se lee en …») y se arregla en el texto, antes de la voz
        en_orden = sorted(cifras, key=lambda c: c["t"])
        for a_, b_ in zip(en_orden, en_orden[1:]):
            tope = cuadro(max(a_["t"], b_["t"]))   # se tocan, no se pisan (M3D5 mide el solape)
            if a_["hasta"] > tope:
                avisos.append("C3D la cifra «%s» sale a los %.2f s (iba hasta %.2f): entra «%s». Una cifra por vez" % (a_.get("valor"), tope, a_["hasta"], b_.get("valor")))
                a_["hasta"] = tope
    cierre_x = next((x for x in tl if x["tipo"] == "cierre"), None)
    fin_titulares = cierre_x["off"] if cierre_x and not EN3.es(st) else total   # en un encargo la última escena también lee lo suyo
    # un titular vive lo que su escena (o `hasta: N` / `dura`), nunca pisa al siguiente ni llega al cierre
    for a, b in zip(titulares, titulares[1:] + [None]):
        a["hasta"] = cuadro(min(a["hasta"], b["t"] if b else fin_titulares, fin_titulares))
    # «Sígueme» a mitad: el hueco sin titular largo más cercano al 50 % (en 9:16 el botón va a la altura del titular)
    def libre(t):
        return not any(len(ti["texto"]) > 14 and min(ti["hasta"], t + SEGUIR_S) - max(ti["t"], t) > 0 for ti in titulares)
    candidatos = [total * (0.25 + 0.01 * k) for k in range(51)]
    # la pausa de anuncio (scripts/anuncio.py; solo si el usuario la pidió): cae tras la escena `tras`, en el segundo t_an de la
    # historia. Los tiempos de la maqueta siguen siendo los de la historia: el anuncio se empalma al montar. Aquí solo se
    # aparta el «Sígueme» de la mitad y se marca su tramo en la barra
    import anuncio as AN
    t_an = AN.t_3d(st, tl)
    if t_an is not None:
        candidatos = [t for t in candidatos if t + SEGUIR_S <= t_an - AN.SEGUIR_LEJOS_S or t >= t_an + AN.SEGUIR_LEJOS_S] or candidatos
    t_seguir = min([t for t in candidatos if libre(t) and t + SEGUIR_S <= fin_titulares] or [total * 0.5], key=lambda t: abs(t - total * 0.5))
    palabras = [{"text": w["text"], "start": round(x["off"] + w["start"], 3), "end": round(x["off"] + w["end"], 3)}
                for x in tl for w in x["pantalla"]]
    actos, visto = [], set()
    for x in tl:
        if x.get("acto") not in visto:
            visto.add(x.get("acto"))
            actos.append(x["off"])
    MUNDOS = mundos_de(g)
    mundo = MUNDOS.get("principal") or next(iter(MUNDOS.values()))
    # el pie nombra SOLO las fuentes de lo que el video dibuja (m256): por set, las capas de todos sus mundos
    hay_marcas = any(e.get("marcas") for e in escenas_de(g))
    por_set = {}
    for k_m, v in MUNDOS.items():
        if (v.get("escala") or "pais") != "esquema" and v.get("set"):
            ev_m = [ev for e_ in escenas_de(g) if mundo_de_escena(g, e_) == k_m for ev in e_.get("eventos") or []]   # un evento también usa capas (llover)
            por_set.setdefault(v["set"], set()).update(M3.capas_usadas(v, v.get("escala") or "pais", hay_marcas, ev_m))
            por_set[v["set"]].update(p_.get("tipo") for p_ in v.get("piezas") or [])   # una pieza que se llama como su capa (frontera, fallas…)
    pies = list(dict.fromkeys(p for p in (pie_de_capas(s_, u) for s_, u in por_set.items()) if p))
    if len(" · ".join(pies)) > 132:
        pies = [p.replace("Mapzen Terrain Tiles", "Mapzen") for p in pies]
    capa = {"titulares": titulares, "cifras": cifras, "palabras": palabras, "progreso": {"actos": actos},
            "seguir": {"t": cuadro(t_seguir), "dur": SEGUIR_S},
            "pie": g.get("pie") or " · ".join(pies), "handle": HANDLE}
    if t_an is not None:
        capa["progreso"]["anuncio"] = {"t": cuadro(t_an), "dur": float(st["anuncio"]["dur"])}
    if (g.get("aviso") or "").strip():   # «Maqueta · no a escala», «Traza esquemática»…: solo cuando el guion lo pide
        capa["aviso"] = g["aviso"].strip()
    elif any(v.get("escala") == "esquema" for v in MUNDOS.values()):   # M3D12: un esquema no es un lugar real
        capa["aviso"] = "Esquema · no es un lugar real"
    if cierre_x:
        ce = next(e for e in escenas_de(g) if e.get("tipo") == "cierre")
        t_velo = cierre_x["off"] + min(cierre_x["fin_voz"] * 0.35, 1.2)
        # F11 (2026-12-15): la frase final es la última oración de la voz; el velo con ella entra cuando la voz la empieza
        if VD.cierre_dicho_rige(st) and (ce.get("final") or "").strip() and not VD.cierre_dicho(ce):
            try:
                t_fin = momento(cierre_x, {"dice": ce["final"].strip().rstrip(".?!"), "vez": 1})
            except Exception:
                t_fin = None
            if isinstance(t_fin, (int, float)):
                t_velo = max(t_velo, min(t_fin - 0.2, total - VELO_ANTES_S))
        # m371: el velo del cierre puede entrar más tarde (`velo_dice`: una frase de su voz; `velo_desde_s`: segundos desde
        # que empieza la escena) para que lo que el cierre construye se vea limpio; siempre ≥ VELO_ANTES_S antes del final
        if ce.get("velo_dice") or isinstance(ce.get("velo_desde_s"), (int, float)):
            t_velo = (momento(cierre_x, {"dice": ce["velo_dice"], "vez": ce.get("velo_vez", 1)}) if ce.get("velo_dice")
                      else cierre_x["off"] + float(ce["velo_desde_s"]))
            t_velo = max(cierre_x["off"], min(t_velo, total - VELO_ANTES_S))
        capa["cierre"] = {"t": cuadro(t_velo), "frase": ce.get("final", ""),
                          "redes": [{"nombre": r["nombre"], "handle": r["handle"]} for r in VD.REDES]}
        if isinstance(ce.get("velo"), (int, float)):   # 2026-12-15: el velo propio del cierre (0.4–0.9), para que lo encendido se vea
            capa["cierre"]["velo"] = float(ce["velo"])
        if serie_de(st) and serie_de(st)["parte"] > 1:   # S3D4 (como SE9 de /serie)
            capa["cierre"]["nota"] = "Empieza por la Parte 1 · fijada en mi perfil"
    velo_pedido = t_velo if cierre_x and (ce.get("velo_dice") or isinstance(ce.get("velo_desde_s"), (int, float))) else None
    capa_serie(capa, g, st, tl, total, eventos, marcas)
    maqueta = {"version": 1, "video": True, "estilo": (g.get("estilo") or {}).get("id"), "paleta": st.get("paleta"), "fps": FPS,
               "duracion_s": total, "protagonista": g.get("protagonista"), "mundo": mundo, "camara": camara,
               "eventos": sorted(eventos, key=lambda v: v["t"]), "marcas": marcas, "capa": capa}
    if st.get("fecha"):
        maqueta["fecha"] = str(st["fecha"])   # m552: los gates con fecha de la maqueta (M3D15–M3D17) miran la del TRABAJO
    if oficio_de(st) >= 2:
        maqueta["oficio"] = oficio_de(st)   # m819: el oficio del TRABAJO; ausente = 1 (como se veía hasta el 2026-12-01)
    if anotaciones:
        maqueta["anotaciones"] = anotaciones
    if EN3.es(st):   # /videos-comprados: la capa del cliente (antes de partir en tramos, que copian marcas y anotaciones)
        EN3.capa(maqueta, st, cierre_x, total, velo_pedido)
    if isinstance(g.get("mundos"), dict):   # varios mundos: las escenas seguidas del mismo mundo forman un TRAMO
        maqueta = en_tramos(maqueta, g, segmentos, total, de_escena)
        if M3.oficio(maqueta) >= 2:
            # m613: con el oficio 2, una marca, una anotación o una cifra que por defecto vive hasta el final de su escena
            # (= el límite de su tramo) termina medio fundido antes (y la que entra en el límite, medio fundido después),
            # si le queda su tiempo de lectura; lo que no cabe lo dice M3D13. Sin `oficio`, la maqueta sale como siempre
            M3.TR.recortar_cruces(maqueta, M3)
            # m600: las claves de cámara de cada `acercamiento` (el que sale vuela por el límite y el que entra lo continúa)
            M3.TR.acercamientos(maqueta)
    tiempos = {"real": real, "total_s": total,
               "escenas": [{"n": x["n"], "off": x["off"], "dur": x["dur"], "fin_voz": round(x["fin_voz"], 3)} for x in tl]}
    return maqueta, tiempos, avisos


def revisar_maqueta(ruta, formato="ambos"):
    if not os.path.exists(MAQUETA3D):
        print("AVISO: falta scripts/maqueta3d.py; no se corrieron los gates M3D")
        return 0
    return subprocess.call([sys.executable, MAQUETA3D, "check", ruta, "--formato", formato])


# ---------- comandos ----------
def pista_del_tema_3d(tema, slug, con_paleta=False, hechos=None):
    """La pista de un tema para un video 3D (m654, m685, m725, m776): la que MENOS sonó en los últimos videos 3D (la misma
    cuenta con que `sonido3d.avisos_rotacion` avisa: antes `preparar` elegía por la fecha del último uso en cualquier
    flujo y el aviso decía otra cosa) y, en el empate, la usada hace más tiempo en cualquier flujo. `con_paleta`: no se
    dio --paleta, así que se prefieren las pistas del tema que traen la suya (crimen y sociedad tienen pistas sin paleta:
    elegir una dejaba el `preparar` en «falta la paleta» según el día). None si el tema no tiene pistas."""
    import sonido3d as SO
    cat = [x for x in leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"] if tema in (x.get("temas") or [])]
    if not cat:
        return None
    if con_paleta and any(x.get("paleta") for x in cat):
        cat = [x for x in cat if x.get("paleta")]
    if hechos is None:
        hechos = (leer(REGISTRO).get("videos3d") or []) if os.path.exists(REGISTRO) else []
    previos = [v for v in hechos if v.get("slug") != slug][-SO.ROTACION_N:]
    veces = {x["id"]: sum(1 for v in previos if v.get("musica") == x["id"]) for x in cat}
    ultimo = VD.usos_musica(slug)
    return sorted(cat, key=lambda x: (veces[x["id"]], ultimo.get(x["id"], ""), x["id"]))[0]


def cmd_preparar(a):
    # una serie 3D (solo si el usuario la pidió): 2 o 3 partes que comparten investigación, paleta, música y estilo
    serie = plan = None
    for k in ("serie", "parte", "de", "titulo", "modo"):   # quien llama desde Python puede no traerlos
        if not hasattr(a, k):
            setattr(a, k, None)
    # una parte de serie no va a YouTube y dura hasta 3 min (Instagram, 2026-12-08); un video suelto, hasta 3 min (Shorts)
    tope = DURACION_MAX_PARTE_S if a.serie else DURACION_MAX_S
    if not DURACION_MIN_S <= a.duracion <= tope:
        print("ERROR: --duracion %d: %s dura de %d a %d s (%d min)%s" % (
            a.duracion, "una parte de serie 3D" if a.serie else "un video 3D", DURACION_MIN_S, tope, tope // 60,
            "" if a.serie else "; una parte de serie (--serie) llega a %d s" % DURACION_MAX_PARTE_S), file=sys.stderr)
        return 2
    if a.serie or a.parte or a.de:
        if not (a.serie and a.parte and a.de):
            print("ERROR: una serie 3D lleva --serie SLUG --parte N --de M (los tres)", file=sys.stderr)
            return 2
        if not (2 <= a.de <= SERIE_MAX and 1 <= a.parte <= a.de):
            print("ERROR: una serie 3D tiene de 2 a %d partes (--de) y --parte va de 1 a --de; un tema de más partes es de /serie" % SERIE_MAX, file=sys.stderr)
            return 2
        if a.modo:
            print("ERROR: --serie no va con --modo: las sagas (pueblo, relieve) ya son su propia serie y una noticia express es un solo video", file=sys.stderr)
            return 2
        plan = plan_serie(a.serie)
        if a.parte > 1 and not (plan and (parte_serie(plan, 1) or {}).get("trabajo")):   # m720: con el plan escrito antes, la parte 1 existe sin TRABAJO
            return falla("S3D5 la serie «%s» no tiene parte 1: prepárala primero (--serie %s --parte 1 --de %d)" % (a.serie, a.serie, a.de))
        if plan and plan.get("de") != a.de:
            return falla("la serie «%s» se planeó en %d partes (%s); --de %d no coincide" % (a.serie, plan.get("de"), rel(ruta_plan_serie(a.serie)), a.de))
        if plan and a.parte > 1:   # hereda lo que la parte 1 fijó: la paleta, el tema de la música y los datos verificados
            p1 = parte_serie(plan, 1)
            a.paleta = plan.get("paleta") or a.paleta
            a.musica_tema = a.musica_tema or plan.get("musica_tema")
            if not a.desde and p1.get("trabajo"):
                a.desde = os.path.join(RAIZ, p1["trabajo"])
        plan_parte = parte_serie(plan, a.parte) if plan else None
        serie = {"slug": a.serie, "parte": a.parte, "de": a.de, "titulo": a.titulo or (plan_parte or {}).get("titulo") or a.tema}   # m720: el título del plan manda sobre el tema
    # m246: la música, la paleta y el origen se validan ANTES de crear nada (antes quedaban audio/ y base/ a medias)
    pista = pista_del_tema_3d(a.musica_tema, a.slug, con_paleta=not a.paleta) if a.musica_tema else None
    if a.musica_tema and not pista:
        return falla("no hay música del tema «%s» (%s)" % (a.musica_tema, ", ".join(VD.MUSICA_TEMAS)))
    paletas = leer(os.path.join(RAIZ, "design", "tokens.json"))["noche"]["paletas"]
    paleta = a.paleta or (pista or {}).get("paleta")
    if paleta is None:
        return falla("falta la paleta: --paleta P (la del tinte del tema, H8p: %s)%s" % (
            ", ".join(paletas), "; la pista «%s» del tema «%s» no trae paleta propia" % (pista["id"], a.musica_tema) if pista else
            " o --musica-tema T, que trae la suya"))
    if paleta not in paletas:
        return falla("paleta «%s» no existe (%s)" % (paleta, ", ".join(paletas)))
    origen = None
    if a.desde:
        origen = next((p for p in (os.path.join(a.desde, "base", "datos.json"), os.path.join(a.desde, "datos.json")) if os.path.exists(p)), None)
        if not origen:
            return falla("«%s» no tiene base/datos.json ni datos.json" % a.desde)
    trabajo = os.path.abspath(a.trabajo or os.path.join(RAIZ, "sesiones", "video3d-" + a.slug))
    if entregado(trabajo) and not getattr(a, "de_cero", False):   # m819: antes de tocar nada (base/datos.json incluido)
        return falla("«%s» ya está entregado (%s): `preparar` no lo vuelve a preparar; para rehacerlo desde cero, --de-cero"
                     % (rel(trabajo), estado(trabajo).get("ruta")))
    os.makedirs(os.path.join(trabajo, "base"), exist_ok=True)
    os.makedirs(os.path.join(trabajo, "audio"), exist_ok=True)
    datos = os.path.join(trabajo, "base", "datos.json")
    if origen:
        shutil.copyfile(origen, datos)
    elif not os.path.exists(datos):
        escribir(datos, {"slug": a.slug, "fecha": datetime.date.today().isoformat(), "cifras": []})
    # m486, m507, m518: la fuente primaria PROPIA de una empresa, un gremio o una asociación (eegsa.com de su red, agies.org
    # de sus normas, guatecana.com del azúcar) se declara aquí; historia.py leer / hechos la cuentan como fuente propia sin
    # tener que crear un encuadre.json a mano. Un `preparar` repetido no borra los que ya estaban
    ruta_st = os.path.join(trabajo, "video3d.json")
    propios, previo = [], {}
    if os.path.exists(ruta_st):
        try:
            previo = leer(ruta_st)
            propios = [d for d in previo.get("dominios_propios") or [] if isinstance(d, str)]
        except (OSError, ValueError):
            propios, previo = [], {}
    if not isinstance(previo, dict) or getattr(a, "de_cero", False):
        previo = {}
    # m819: un `preparar` repetido NO pisa lo que el TRABAJO ya decidió: su fecha (de ella salen los gates con fecha), su
    # oficio, su estado, su ruta de entrega, su estilo ni su anuncio. Para empezar de cero: --de-cero
    for d in getattr(a, "dominio_propio", None) or []:
        d = re.sub(r"^https?://", "", str(d).strip().lower()).split("/")[0]
        d = d[4:] if d.startswith("www.") else d
        if not re.fullmatch(r"[a-z0-9-]+(\.[a-z0-9-]+)+", d):
            return falla("--dominio-propio «%s» no es un dominio (p. ej. eegsa.com)" % d)
        if d not in propios:
            propios.append(d)
    nuevo = {
        "tipo": "video3d", "slug": a.slug, "tema": a.tema, "fecha": previo.get("fecha") or datetime.date.today().isoformat(), "paleta": paleta,
        "musica": (pista or VD.elegir_musica(paleta, None))["id"], "musica_tema": a.musica_tema, "duracion_s": a.duracion,
        "desde": rel(os.path.abspath(a.desde)) if a.desde else None, "estado": previo.get("estado") or "preparado", "modo": a.modo,
        **({"dominios_propios": propios} if propios else {}),
        **({"serie": serie} if serie else {})}
    nuevo["oficio"] = oficio_de(dict(previo, fecha=nuevo["fecha"]))
    for k, v in previo.items():   # lo demás que el TRABAJO ya traía (estilo, capas_plano, anuncio, oficio_rastro…)
        nuevo.setdefault(k, v)
    escribir(ruta_st, nuevo)
    if previo:
        print("AVISO el TRABAJO ya existía: conserva su fecha (%s), su oficio (%d) y su estado (%s); --de-cero lo reinicia"
              % (nuevo["fecha"], nuevo["oficio"], nuevo["estado"]))
    if serie:   # el plan de la serie: sesiones/video3d-serie-<slug>/serie.json (qué parte es cada TRABAJO)
        plan = plan or {"version": 1, "slug": a.serie, "de": a.de, "paleta": paleta, "musica_tema": a.musica_tema,
                        "fecha": datetime.date.today().isoformat(), "partes": []}
        previa_p = next((x for x in plan["partes"] if x.get("n") == a.parte), {})   # m720: lo que el plan ya decía de la parte (nuevo, puente) se conserva
        plan["partes"] = sorted([x for x in plan["partes"] if x.get("n") != a.parte] +
                                [dict(previa_p, n=a.parte, slug=a.slug, titulo=serie["titulo"], tema=a.tema, trabajo=rel(trabajo))],
                                key=lambda x: x["n"])
        escribir(ruta_plan_serie(a.serie), plan)
        print("SERIE %s · parte %d de %d · plan %s" % (a.serie, a.parte, a.de, rel(ruta_plan_serie(a.serie))))
    print("TRABAJO %s · paleta %s · música %s · objetivo %d s%s" % (rel(trabajo), paleta, estado(trabajo)["musica"], a.duracion,
                                                               " · fuentes propias: %s" % ", ".join(propios) if propios else ""))
    import sonido3d as SO   # m609: la pista o la paleta que repiten lo de los últimos videos 3D (aviso, no falla)
    for x in SO.avisos_rotacion(estado(trabajo)):
        print("AVISO", x)
    print(rel(trabajo))
    return 0


def cmd_estilo(a):
    """estilo TRABAJO [--check]: lo que el director necesita para elegir (qué dibuja cada estilo, cuánto se ha usado, cuál
    domina) y, con --check, C3D1 sobre direccion.json ANTES de escribir los ganchos."""
    trabajo = os.path.abspath(a.trabajo)
    st = estado(trabajo)
    imprimir_estilos(st)
    if not a.check:
        return 0
    d = os.path.join(trabajo, "direccion.json")
    if not os.path.exists(d):
        return falla("falta %s" % rel(d))
    fallas = revisar_estilo((leer(d).get("estilo") or {}), st)
    for f in fallas:
        print("FALLA", f)
    if not fallas:
        print("C3D1 estilo OK")
    return 1 if fallas else 0


def serie_plan(a):
    """m720 · serie SLUG --plan plan.json: deja el plan ENTERO de la serie antes de preparar sus partes (el temario de la
    parte 1, S3D8, necesita el título de las M partes y antes había que preparar las tres primero). plan.json:
    {"de": 3, "titulo": "…", "paleta": "…", "musica_tema": "…", "partes": [{"n": 1, "titulo": "…", "nuevo": "…", "puente": "…"}, …]}.
    `preparar --serie` solo llena después el `trabajo`, el `slug` y el `tema` de cada parte: no pisa el título ni lo demás."""
    try:
        P = leer(a.plan)
    except (OSError, ValueError) as ex:
        return falla("--plan: no se pudo leer %s (%s)" % (a.plan, ex))
    partes = P.get("partes") if isinstance(P, dict) else None
    de = P.get("de") if isinstance(P, dict) else None
    if not (isinstance(de, int) and 2 <= de <= SERIE_MAX and isinstance(partes, list) and sorted(x.get("n") for x in partes if isinstance(x, dict)) == list(range(1, de + 1))):
        return falla("--plan: {de: 2…%d, partes: [{n: 1…de, titulo, nuevo?, puente?}]} con una entrada por parte" % SERIE_MAX)
    if any(not str(x.get("titulo") or "").strip() for x in partes):
        return falla("--plan: cada parte lleva su `titulo` (es lo que dice el temario de la parte 1 y el sello)")
    previo = plan_serie(a.slug) or {}
    if previo and previo.get("de") != de:
        return falla("la serie «%s» ya se planeó en %d partes; --plan trae %d" % (a.slug, previo.get("de"), de))
    por_n = {x.get("n"): x for x in previo.get("partes") or []}
    plan = dict(previo or {"version": 1, "slug": a.slug, "fecha": datetime.date.today().isoformat()}, de=de,
                **{k: P[k] for k in ("titulo", "paleta", "musica_tema") if P.get(k)})
    plan["partes"] = [dict(por_n.get(x["n"], {}), **{k: x[k] for k in ("n", "titulo", "nuevo", "puente", "tema") if x.get(k) is not None})
                      for x in sorted(partes, key=lambda x: x["n"])]
    escribir(ruta_plan_serie(a.slug), plan)
    print("SERIE %s · %d partes · plan %s" % (a.slug, de, rel(ruta_plan_serie(a.slug))))
    for x in plan["partes"]:
        print("parte %d · «%s»%s%s" % (x["n"], x["titulo"], " · %s" % x["trabajo"] if x.get("trabajo") else " · sin preparar", " · puente: %s" % x["puente"] if x.get("puente") else ""))
    return 0


def cmd_serie(a):
    """serie SLUG [--check]: el estado de una serie 3D. Con --check, S3D7: la serie entera se revisa antes de la voz
    (todas las partes preparadas y con su guion pasando `guion --check`). → 0 ok · 1 falta algo."""
    if getattr(a, "plan", None):
        return serie_plan(a)
    plan = plan_serie(a.slug)
    if not plan:
        return falla("no hay serie «%s» (%s): se crea con preparar --serie (o con serie SLUG --plan plan.json)" % (a.slug, rel(ruta_plan_serie(a.slug))))
    faltan = []
    print("SERIE %s · %d partes · paleta %s" % (plan["slug"], plan["de"], plan.get("paleta")))
    for n in range(1, plan["de"] + 1):
        x = parte_serie(plan, n)
        if not x or not x.get("trabajo"):
            print("parte %d · sin preparar%s" % (n, " («%s»)" % x["titulo"] if x and x.get("titulo") else ""))
            faltan.append("S3D7 la parte %d no está preparada" % n)
            continue
        t = os.path.join(RAIZ, x["trabajo"])
        gp = os.path.join(t, "guion.json")
        if not os.path.exists(gp):
            print("parte %d · %s · sin guion" % (n, x["trabajo"]))
            faltan.append("S3D7 la parte %d (%s) no tiene guion" % (n, x["trabajo"]))
            continue
        g = leer(gp)
        f = revisar_guion(g, estado(t), t)[0] if a.check else []
        esc = escenas_de(g)
        print("parte %d · %s · estilo %s · gancho «%s» · cierre «%s»%s" % (
            n, x["trabajo"], (g.get("estilo") or {}).get("id"), (esc[0].get("texto") or "")[:60] if esc else "",
            (esc[-1].get("final") or "") if esc else "", " · %d falla(s)" % len(f) if f else ""))
        if esc and esc[-1].get("invitacion"):
            print("         puente: %s" % esc[-1]["invitacion"])
        faltan += ["S3D7 parte %d: %s" % (n, y) for y in f[:6]]
    if a.check:
        for y in faltan:
            print("FALLA", y)
        if not faltan:
            print("S3D7 OK: la serie completa tiene guion y pasa sus gates; ya se puede grabar la voz")
        return 1 if faltan else 0
    return 0


def imprimir_estilos(st):
    """La sección de estilos del digesto: qué dibuja cada uno (por mundo), cuánto se ha usado y cuál domina."""
    if not os.path.exists(ESTILOS):
        return
    cap, hechos = capacidad_estilos(), [v for v in hechos_3d() if v.get("slug") != st.get("slug")]
    uso = uso_estilos(hechos)
    print("\n## Estilos (se decide POR MUNDO: uno global y cada mundo el suyo si hace sentido)\n")
    for e in leer(ESTILOS)["estilos"]:
        c, u = cap.get(e.get("motor")) or {}, uso.get(e["id"]) or {}
        print("- `%s` (%s): %s\n    dibuja mundos %s · %d entradas del catálogo · usado en %d mundo(s) de %d video(s)%s" % (
            e["id"], e.get("motor"), e.get("cuando", ""), "/".join(c.get("escalas") or ["?"]), c.get("entradas", 0),
            u.get("mundos", 0), u.get("videos", 0), "" if u else " · NUNCA USADO"))
    bl = cap.get("blender") or {}
    print("\n## Qué estilo puede ir en cada mundo\n")
    print("- mundo `esquema` o `ciudad` (la escena de cerca): solo estilos de three.js. `dia` no es obligatorio: `contorno` "
          "(un tiempo que ya no existe, ilustración), `voxel` (cosas que se apilan o se cuentan) y `plano` (un mecanismo en corte) también dibujan de cerca.")
    print("- mundo `pais` (el mapa): cualquier estilo de three.js; y uno de Blender (`arquitecto`, `diorama`, `papel`) SI ese "
          "mundo solo usa: %s. Dibuja la geografía del set (ríos, lagos, carreteras, volcanes) y las anotaciones sobre lugares "
          "fijos; lo demás (objetos, lo que se mueve, las piezas y los eventos hechos a medida) no: ese mundo va en three.js o lo que falta se pide en un brief." % ", ".join("`%s`" % x for x in sorted(bl.get("piezas") or [])))
    print("- Un video puede llevar un mundo `pais` en Blender (la portada, el mapa de época) y sus escenas de cerca en three.js: "
          "cada tramo se graba con su motor. Blender tarda 12–16× más: úsalo en el mundo donde la forma o la luz lo valen.")
    dom, veces, n = estilo_dominante(st)
    if dom and not st.get("modo") and not (serie_de(st) and serie_de(st)["parte"] > 1) and (st.get("fecha") or "") >= ESTILO_DESDE:
        print("\n**ESTILO DOMINANTE: `%s` es el global de %d de los últimos %d videos.** No está prohibido; si la idea visual lo "
              "pide otra vez, va con confianza «baja», el mejor candidato distinto y el mismo cuadro en los dos: el usuario "
              "elige (C3D1; `video3d.py estilo <TRABAJO> --check`)." % (dom, veces, n))


RE_ANIO_HECHO = re.compile(r"^(1[0-9]{3}|20[0-9]{2})")


def anios_de_hechos(verif):
    """m301: los años que la voz va a decir («en 1541») necesitan una cifra verificada (V2/C3D5), y la investigación los
    trae como FECHAS de hechos, no como cifras. Cada hecho publicable con fecha da una cifra `anio-AAAA` si una cita
    literal de sus fuentes trae el año: confirmado o una_fuente con una; en_disputa (el día, no el año) con dos que
    coinciden. → [cifra]"""
    out = {}
    for h in verif.get("hechos") or []:
        m = RE_ANIO_HECHO.match(str(h.get("fecha") or ""))
        est = h.get("estado")
        if not m or est not in ("confirmado", "una_fuente", "en_disputa"):
            continue
        anio = m.group(1)
        fuentes = [f for f in h.get("fuentes") or h.get("evidencia") or []
                   if f.get("url") and anio in (f.get("cita") or "")]
        if not fuentes or (est == "en_disputa" and len({f["url"] for f in fuentes}) < 2):
            continue
        cid = "anio-%s" % anio
        if cid in out:
            continue
        f0 = fuentes[0]
        out[cid] = {"id": cid, "concepto": "año (%s)" % h.get("id"), "texto": anio, "valor": int(anio), "unidad": "año",
                    "periodo": anio, "url": f0["url"], "cita": f0["cita"], "archivo": f0.get("archivo"), "fuentes": fuentes,
                    "evidencia": fuentes, "veredicto": "verificada", "valor_final": int(anio), "tipo_hecho": "acto",
                    "una_fuente": len({f["url"] for f in fuentes}) < 2, "estado": "confirmado" if est == "confirmado" else est,
                    "nota": "año de la fecha del hecho %s (%s): video3d.py datos --sumar (m301)" % (h.get("id"), est)}
    return list(out.values())


def no_cuenta(f):
    """Una fuente que el verificador marcó «NO CUENTA» (historia.py leer: no es oficial, medio de la lista, academia ni
    archivo) sirve de mapa, no de respaldo."""
    if f.get("cuenta") is False or "NO CUENTA" in "%s %s" % (f.get("medio") or "", f.get("nota") or ""):
        return True
    import historia as HI   # m493: OpenStreetMap, Nominatim y Overpass sirven para `lugares`, nunca como fuente de un hecho
    return bool(f.get("url")) and HI.es_osm(f.get("url"))


def cifra_de_historia(c):
    """m325/m337/m350/m356/m361/m367: una cifra de verificacion_<eje>.json del historia-verificador (`estado` y `fuentes[]`,
    sin veredicto) → la forma de base/datos.json: confirmado | una_fuente → verificada (una_fuente: true si lo es),
    valor_final = valor, url/cita/archivo de la primera fuente que cuente; `texto` hace de `concepto` si falta.
    → (cifra, None) o (None, por qué no entra)."""
    est = c.get("estado")
    if est not in ("confirmado", "una_fuente", "en_disputa"):
        return None, "estado «%s»" % est
    fuentes = [f for f in c.get("fuentes") or c.get("evidencia") or []
               if isinstance(f, dict) and f.get("url") and f.get("cita") and not no_cuenta(f)]
    # m473: un geodato medido sobre un set propio (design/sets3d/<set>/<capa>.json) respalda una ESTIMACIÓN con su `calculo`
    # (la CA-2 que no entra a la capital: 48.5 km del Palacio); no trae url ni cita: su archivo y el cálculo son la evidencia
    if not fuentes and est == "una_fuente" and c.get("tipo_hecho") == "estimacion" and str(c.get("calculo") or "").strip():
        import historia as HI
        geo = [(f, HI.geodato_de(f)) for f in c.get("fuentes") or c.get("evidencia") or [] if isinstance(f, dict)]
        geo = [(f, g) for f, g in geo if g and os.path.isfile(os.path.join(RAIZ, g[0]))]
        if geo:
            f0, (ruta_g, set_g) = geo[0]
            out = dict(c, veredicto="verificada", valor_final=c.get("valor_final", c.get("valor")), url=ruta_g,
                       cita="geodato medido sobre el set «%s»: %s" % (set_g, str(c["calculo"]).strip()), archivo=ruta_g,
                       evidencia=[f for f, _ in geo], una_fuente=True, geodato=True)
            if not out.get("concepto"):
                out["concepto"] = c.get("texto") or c["id"]
            return out, None
    if not fuentes:
        return None, "sin una fuente que cuente con url y cita"
    # m524: en disputa = dos fuentes que cuentan y no coinciden. Entra MARCADA (en_disputa: true): el guion solo puede
    # usarla declarándolo (`disputa: true`), con su fuente en pantalla y atribuida en la voz (C3D4)
    if est == "en_disputa" and len({f["url"] for f in fuentes}) < 2:
        return None, "estado «en_disputa» con menos de dos fuentes que cuenten"
    f0 = fuentes[0]
    out = dict(c, veredicto="verificada", valor_final=c.get("valor_final", c.get("valor")), url=f0["url"], cita=f0["cita"],
               archivo=f0.get("archivo"), evidencia=fuentes, una_fuente=bool(c.get("una_fuente")) or est == "una_fuente")
    if est == "en_disputa":
        out["en_disputa"] = True
    if not out.get("concepto"):
        out["concepto"] = c.get("texto") or c["id"]
    return out, None


def glob_verificaciones(trabajo):
    return [os.path.join(trabajo, f) for f in sorted(os.listdir(trabajo)) if re.fullmatch(r"verificacion_[\w-]+\.json", f)] if os.path.isdir(trabajo) else []


def misma_medida(a, b):
    """¿Dos conceptos de cifra hablan de lo mismo? (la mitad o más de sus palabras de contenido coinciden; m732)"""
    pa = {w for w in VD.texto_llano(a or "").split() if len(w) > 3}
    pb = {w for w in VD.texto_llano(b or "").split() if len(w) > 3}
    return bool(pa and pb) and len(pa & pb) >= 0.5 * min(len(pa), len(pb))


def cmd_datos(a):
    trabajo = os.path.abspath(a.trabajo)
    ruta = os.path.join(trabajo, "base", "datos.json")
    datos, nuevo = leer(ruta), leer(a.sumar)
    if getattr(a, "refrescar", False):   # una verificación que se AMPLÍA (/noticia-express: otro corte, otra unidad): sus ids se vuelven a tomar
        suyos = {c.get("id") for c in (nuevo.get("cifras") or [])} | {c["id"] for c in anios_de_hechos(nuevo)}
        datos["cifras"] = [c for c in datos["cifras"] if c.get("id") not in suyos]
    ids, n = {c["id"] for c in datos["cifras"]}, 0
    anios = [c for c in anios_de_hechos(nuevo) if c["id"] not in ids]
    fuera_disputa = []   # m732: lo que quedó fuera por estar en disputa (aquí o en otro eje ya sumado)
    for otro in sorted(glob_verificaciones(trabajo) + [os.path.abspath(a.sumar)]):
        try:
            fuera_disputa += [x for x in (leer(otro).get("cifras") or []) if str(x.get("estado") or x.get("veredicto") or "") == "en_disputa"]
        except (OSError, ValueError, AttributeError):
            pass
    for c in (nuevo.get("cifras") or []) + anios:
        if not c.get("id") or c["id"] in ids:
            continue
        if not c.get("veredicto") and c.get("estado"):   # el formato del historia-verificador (m325…m367)
            cid = c["id"]
            c, por = cifra_de_historia(c)
            if not c:   # en_disputa, no_confirmado o sin fuente que cuente: fuera, con aviso
                print("AVISO: %s no entra (%s)" % (cid, por))
                continue
        if c.get("veredicto") not in ("verificada", "ajustada"):
            continue
        if not (c.get("url") and c.get("cita")):
            print("AVISO: %s sin url o cita: no entra" % c["id"])
            continue
        for d in fuera_disputa:   # m732: mide lo mismo que algo que otro eje dejó en disputa
            if d.get("id") != c["id"] and str(d.get("unidad") or "") == str(c.get("unidad") or "") and misma_medida(d.get("concepto"), c.get("concepto")):
                print("AVISO: %s («%s», %s %s) mide lo mismo que %s, que quedó EN DISPUTA (%s %s): no la des por exacta; el director la recibe con "
                      "esta nota (atribúyela o di el rango)" % (c["id"], str(c.get("concepto"))[:50], c.get("valor_final", c.get("valor")), c.get("unidad") or "",
                                                              d.get("id"), d.get("valor_final", d.get("valor")), d.get("unidad") or ""))
                c["nota"] = ((c.get("nota") + " · ") if c.get("nota") else "") + "en disputa en otro eje (%s): atribuir o dar el rango" % d.get("id")
                break
        datos["cifras"].append(c)
        ids.add(c["id"])
        n += 1
    # m705: los HECHOS de esa verificación también llegan al TRABAJO (una parte 2 o 3 de serie no podía citar en `hechos` lo que
    # verificó la parte 1): si el archivo es una verificacion_<eje>.json de otra carpeta, se copia (sin pisar una que ya esté)
    base_v = os.path.basename(a.sumar)
    if re.fullmatch(r"verificacion_[\w-]+\.json", base_v) and os.path.dirname(os.path.abspath(a.sumar)) != trabajo:
        dst = os.path.join(trabajo, base_v)
        if not os.path.exists(dst):
            shutil.copyfile(a.sumar, dst)
            print("copiada %s al TRABAJO: el guion puede citar sus hechos" % base_v)
        elif open(dst, encoding="utf-8").read() != open(a.sumar, encoding="utf-8").read():
            print("AVISO: el TRABAJO ya tiene una %s distinta: no se pisó (sus hechos son los que el guion puede citar)" % base_v)
    escribir(ruta, datos)
    print("%d cifra(s) añadidas a %s (%d en total)%s" % (n, rel(ruta), len(datos["cifras"]),
                                                        " · años de las fechas: %s" % ", ".join(c["texto"] for c in anios) if anios else ""))
    return 0


# ---------- m585 · el digesto por modo: lo que quien lo pide necesita EN ESE PASO, no todo ----------
# Medido en la auditoría de /video-3d (38 corridas): el digesto entero pesa ≈ 20,000 palabras (≈ 13,000 del catálogo y
# ≈ 3,400 de los lugares de los sets), lo leía cada llamada del director (222 agentes) y no cabe en una salida de
# herramienta. `digesto <T> --para director --modo <modo>` deja lo de ese paso; `--para critico`, lo que el crítico coteja;
# sin banderas sale entero, como siempre (lo usan otros). Lo que un modo no trae se pide suelto: `--ficha`, `--lugares`.
DIGESTO_MODOS = ("direccion", "ganchos", "guion", "cierres", "correccion")
LUGARES_PRINCIPALES = 40             # de un set del trabajo, en los modos que no anclan lugares: los de más peso (y las cabeceras)
EXTRA_PALABRAS = 45                  # `--ficha`: lo que una ficha dice que contiene o que se mueve, hasta aquí
CUANDO_CORTO = 10                    # palabras de «para qué sirve» en la línea corta de un tipo que el trabajo no usa
# Por modo: estilos (todo | linea | None) · lugares (resumen: una línea por set · principales: de los sets del trabajo,
# los LUGARES_PRINCIPALES de más peso y las cabeceras · usados: completos los de los sets del trabajo · None: solo el
# buscador) · hechos (videos ya hechos y rotación del gancho) · rendimiento (qué cortes de lo
# medido) · catalogo (cómo sale lo que el trabajo NO usa, por clase: cuando = una línea con su «para qué» entero · corta =
# una línea con sus primeras CUANDO_CORTO palabras · nombre = solo el nombre; lo que el trabajo ya usa sale siempre con su
# ficha completa; None = sin catálogo; critico = `catalogo --para critico`) · reglas (los recordatorios del final).
DIGESTO_PLAN = {
    "direccion": {"estilos": "todo", "lugares": "resumen", "hechos": True, "rendimiento": (),
                  "catalogo": {"objeto": "corta", "*": "cuando"}, "reglas": ("mapa", "sonido")},
    "ganchos": {"estilos": "linea", "lugares": "principales", "hechos": True, "rendimiento": ("familia", "visual", "apertura"),
                "catalogo": {"evento": "corta", "*": "nombre"}, "reglas": ()},
    "guion": {"estilos": "linea", "lugares": "usados", "hechos": False, "rendimiento": ("cierre", "duracion"),
              "catalogo": {"evento": "corta", "anotacion": "corta", "*": "nombre"}, "reglas": ("mapa", "caption", "sonido")},
    "cierres": {"estilos": None, "lugares": None, "hechos": False, "rendimiento": ("cierre",), "catalogo": None, "reglas": ()},
    "correccion": {"estilos": "linea", "lugares": None, "hechos": False, "rendimiento": (), "catalogo": "nombre", "reglas": ("mapa", "caption")},
    "critico": {"estilos": "linea", "lugares": None, "hechos": True, "rendimiento": ("familia", "visual", "apertura", "cierre", "duracion"),
                "catalogo": "critico", "reglas": ("sonido",)},
}
SESION_CON_TIPOS = ("direccion.json", "ganchos.json", "guion.json", "plantilla.json")
GUIA_DIRECTOR = "referencias/roles/video3d-director"
TITULOS_CLASE = {"pieza": "Piezas (mundo.piezas: {id, tipo, …})", "evento": "Eventos (eventos: {t, dur, tipo, …})",
                 "objeto": "Objetos (`objeto` de actor y `tipos` de flujo)", "anotacion": "Anotaciones (la capa 2D atada al 3D)", "mundo": "Mundos"}


def sin_tildes(s):
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFD", str(s or "").lower()) if unicodedata.category(c) != "Mn")


def citados_en_sesion(trabajo):
    """(tipos del catálogo, escalas, sets) que citan direccion.json, ganchos.json, guion.json y plantilla.json del TRABAJO:
    todo valor de `tipo`, `objeto`, `verbo` y `tipo_sugerido` (un `verbo` es texto libre: se parte en palabras), las listas
    `tipos` y `vocabulario`, cada `escala` y cada `set`; más lo que la ficha de un tipo citado `necesita`."""
    V, sets_ok = M3.vocabulario(), set(M3.lista_sets())
    tipos, escalas, sets = set(), set(), set()

    def ver(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in ("tipo", "objeto", "verbo", "tipo_sugerido") and isinstance(v, str):
                    tipos.update(re.findall(r"[a-z][a-z0-9_]*", v))
                elif k in ("tipos", "vocabulario") and isinstance(v, list):
                    tipos.update(x for x in v if isinstance(x, str))
                elif k == "escala" and isinstance(v, str) and v in M3.ESCALAS:
                    escalas.add(v)
                elif k == "set" and isinstance(v, str) and v in sets_ok:
                    sets.add(v)
                    escalas.add(M3.escala_set(v))
                ver(v)
        elif isinstance(o, list):
            for x in o:
                ver(x)

    for n in SESION_CON_TIPOS:
        ruta = os.path.join(trabajo, n)
        if os.path.isfile(ruta):
            try:
                ver(leer(ruta))
            except (OSError, ValueError):
                pass
    tipos &= set(V)
    tipos |= {e for e in escalas if e in V}   # el mundo de cada escala en uso (su receta, su horizonte, su exageración)
    for t in sorted(tipos):
        for dep in V[t].get("necesita") or []:
            d = dep if isinstance(dep, str) else (dep or {}).get("tipo")
            if d in V:
                tipos.add(d)
    return tipos, escalas, sets


def fichas_completas(tipos):
    """{tipo: su línea entera de `maqueta3d.py catalogo --para sesion`} (para qué sirve, parámetros y ejemplo)."""
    por = {}
    for ln in M3.lineas_catalogo("sesion"):
        m = re.match(r"- `([a-z0-9_]+)` ", ln)
        if m and m.group(1) in tipos:
            por[m.group(1)] = ln
    return por


def extras_ficha(f, todo=False):
    """Lo que la línea del catálogo no trae y el director necesita para USAR un tipo: a qué distancia se lee, sus poses,
    los lugares que publica (`<id>.<lugar>`) y lo que necesita. Con todo=True (`--ficha`), también qué contiene, qué se
    mueve y sus medidas, cada cosa en ≤ EXTRA_PALABRAS palabras (las `notas` de la ficha son del constructor: no salen)."""
    claves = [("poses", "poses"), ("publica", "publica los lugares"), ("publica_nota", "nota"), ("necesita", "necesita"), ("ilustrativo", "ilustrativo")]
    if todo:
        claves = [("contiene", "contiene"), ("animado", "se mueve")] + claves + [("medidas", "medidas")]
    partes = []
    if todo and f.get("nivel"):
        partes.append("nivel %s" % f["nivel"])
    if f.get("distancia_m"):
        partes.append("se lee a %s–%s m" % tuple(f["distancia_m"][:2]))
    for k, nombre in claves:
        v = f.get(k)
        if v in (None, "", [], {}, False):
            continue
        if isinstance(v, list):
            v = ", ".join(x if isinstance(x, str) else json.dumps(x, ensure_ascii=False) for x in v)
        elif not isinstance(v, str):
            v = json.dumps(v, ensure_ascii=False)
        if k in ("contiene", "animado") and len(v.split()) > EXTRA_PALABRAS:
            v = " ".join(v.split()[:EXTRA_PALABRAS]) + "…"
        partes.append("%s: %s" % (nombre, v))
    return " · ".join(partes)


def linea_tipo(f, nivel):
    """Una entrada del catálogo en UNA línea: `tipo` [escalas · escenario · blender] y para qué sirve (entero, o corto)."""
    cu = f.get("cuando") or ""
    if nivel == "corta" and len(cu.split()) > CUANDO_CORTO:
        cu = " ".join(cu.split()[:CUANDO_CORTO]) + "…"
    marca = "/".join(f["escalas"]) + (" · escenario" if f.get("nivel") == "escenario" else "") + (" · blender" if "blender" in f["motores"] else "")
    return "- `%s` [%s] %s" % (f["tipo"], marca, cu)


def falta_pieza(f, usados):
    """¿Un evento EXIGE una pieza de ciertos tipos (parámetro requerido de tipo pieza con `piezas`), o `necesita` otra, y
    el TRABAJO no tiene ninguna? Entonces no lo puede usar sin sumar antes esa pieza: en el digesto sale solo su nombre."""
    for d in (f.get("parametros") or {}).values():
        if d.get("tipo") == "pieza" and d.get("requerido") and d.get("piezas") and not set(d["piezas"]) & usados:
            return True
    nec = {x if isinstance(x, str) else (x or {}).get("tipo") for x in f.get("necesita") or []}
    return bool(nec) and not nec & usados


def escalas_posibles(st):
    """Las escalas en las que un TRABAJO puede dibujar antes de tener mundos: una saga ya trae la suya."""
    return {"pueblo": ("esquema",), "relieve": ("pais",)}.get(st.get("modo")) or tuple(M3.ESCALAS)


def imprimir_catalogo_modo(trabajo, st, modo, plan, usados, escalas):
    """El catálogo de un modo: la ficha completa de lo que el TRABAJO ya usa y, de lo demás, lo que `plan` diga por clase."""
    V = M3.vocabulario()
    ref = rel(trabajo)
    if plan == "critico":
        print("\n" + "\n".join(M3.lineas_catalogo("critico")))
        return
    if plan is None:
        print("\n## Vocabulario de la maqueta 3D\n\nEn este modo no se cambia lo que se ve: no hace falta el catálogo. Si lo necesitas, la ficha de un "
              "tipo: `python3 scripts/video3d.py digesto %s --ficha <tipo> [<tipo>…]`." % ref)
        return
    nivel_de = (lambda c: plan) if isinstance(plan, str) else (lambda c: plan.get(c, plan.get("*", "nombre")))
    if express_de_plantilla(st):   # NX8: con plantilla no se agrega nada que ella no traiga (a medida, el catálogo entero)
        nivel_de = lambda c: "nombre"   # noqa: E731
    mias = [e for e in M3.ESCALAS if e in (escalas or escalas_posibles(st))]
    print("\n## Vocabulario de la maqueta 3D (design/sets3d/vocabulario.json: %d entradas; aquí, lo del modo %s)\n" % (len(V), modo))
    print("La ficha ENTERA de cualquier tipo (parámetros, ejemplo, poses, lugares que publica, qué contiene): `python3 scripts/video3d.py digesto %s "
          "--ficha <tipo> [<tipo>…]` (pide en UNA llamada todos los que vayas a usar). Nunca inventes un tipo ni un parámetro (M3D2)." % ref)
    if usados:
        por = fichas_completas(usados)
        print("\n### Lo que este trabajo ya usa: ficha completa (`*` = requerido)\n")
        for t in sorted(por):
            print(por[t])
            ex = extras_ficha(V[t])
            if ex:
                print("    " + ex)
    resto = [f for f in V.values() if f["tipo"] not in usados and any(e in mias for e in f["escalas"])]
    fuera = [f for f in V.values() if f["tipo"] not in usados and not any(e in mias for e in f["escalas"])]
    if resto:
        print("\n### Lo demás del catálogo en %s (%s)\n" % ("tus escalas" if len(mias) < len(M3.ESCALAS) else "las tres escalas", ", ".join(mias)))
        for clase in M3.CLASES:
            fs = sorted((f for f in resto if f["clase"] == clase), key=lambda f: f["tipo"])
            if not fs:
                continue
            if nivel_de(clase) == "nombre":
                print("- %s: %s" % (TITULOS_CLASE[clase], ", ".join("`%s`" % f["tipo"] for f in fs)))
                continue
            # un evento que corre sobre una pieza que el trabajo no tiene no se puede usar tal cual: solo su nombre
            ajenos = [f for f in fs if clase == "evento" and nivel_de(clase) == "corta" and falta_pieza(f, usados)]
            print("#### %s" % TITULOS_CLASE[clase])
            for f in fs:
                if f not in ajenos:
                    print(linea_tipo(f, nivel_de(clase)))
            if ajenos:
                print("- Corren sobre una pieza que este trabajo no tiene (su ficha dice cuál): %s" % ", ".join("`%s`" % f["tipo"] for f in ajenos))
    if fuera:
        print("\nFuera de %s hay %d tipos más (%s): `python3 scripts/maqueta3d.py catalogo --para sesion --escala <escala>`." % (
            ", ".join(mias), len(fuera), ", ".join(e for e in M3.ESCALAS if e not in mias)))
    for e in mias:
        mundo = next((ln for ln in M3.lineas_catalogo("sesion", e) if ln.startswith("Mundo:")), None)
        if mundo:
            print(("\n" if e == mias[0] else "") + mundo)
    print("\nLo que no está en el catálogo no se dibuja: no se inventa un tipo. Si la historia lo necesita, pídelo al constructor con un brief "
          "(qué tiene que verse y cuándo).")


def en_renglones(partes, ancho=1200):
    """Una lista larga (los lugares de un set) en renglones de ≤ `ancho` caracteres: una línea de 10,000 no se puede leer
    de una vez con Read (corta cada línea a los 2,000)."""
    out, linea = [], ""
    for x in partes:
        if linea and len(linea) + len(x) + 2 > ancho:
            out.append(linea + ",")
            linea = ""
        linea = x if not linea else linea + ", " + x
    return "\n".join(out + ([linea] if linea else []))


def resumen_set(s):
    """Un set en una línea: su escala, cuántos lugares trae, de qué clases y los de más peso."""
    lug = lugares_del_set(s)
    clases = {}
    for v in lug.values():
        clases[v.get("clase") or "?"] = clases.get(v.get("clase") or "?", 0) + 1
    top = sorted(lug.items(), key=lambda kv: -float(kv[1].get("peso") or 0))[:8]
    return "- `%s` (%s): %d lugares (%s) · los de más peso: %s" % (
        s, M3.escala_set(s), len(lug), ", ".join("%d %s" % (n, c) for c, n in sorted(clases.items(), key=lambda x: -x[1])[:4]),
        ", ".join("`%s` (%s)" % (k, v.get("nombre")) for k, v in top))


def imprimir_lugares_modo(trabajo, plan, sets_usados, express=False):
    ref = rel(trabajo)
    buscador = ("`python3 scripts/video3d.py digesto %s --lugares <set> [filtro]` (el filtro busca en el id, el nombre, la clase y el "
                "departamento; varias búsquedas en UNA llamada, separadas por coma: `--lugares guatemala amates, zacapa, puerto barrios`)" % ref)
    if plan is None:
        print("\n## Lugares de los sets\n\nNo van en este modo. Si necesitas uno: %s." % buscador)
        return
    completos = sorted(sets_usados)
    if plan == "usados" and express:   # sus lugares reales son los del hecho, con lon y lat verificados (mundo.lugares)
        plan = "principales"
    for s in completos:
        lug = lugares_del_set(s)
        if plan == "principales" and len(lug) > LUGARES_PRINCIPALES:
            top = {k for k, _ in sorted(lug.items(), key=lambda kv: -float(kv[1].get("peso") or 0))[:LUGARES_PRINCIPALES]}
            sel = {k: v for k, v in lug.items() if k in top or v.get("cabecera_de")}
            print("\n## Set `%s` (%s; lo usa este trabajo): %d de sus %d lugares (los de más peso y las cabeceras; los demás, con el buscador)\n\n%s" % (
                s, M3.escala_set(s), len(sel), len(lug), en_renglones("`%s` (%s)" % (k, v.get("nombre")) for k, v in sorted(sel.items()))))
            continue
        print("\n## Set `%s` (%s; lo usa este trabajo): %d lugares\n\n%s" % (s, M3.escala_set(s), len(lug),
                                                                        en_renglones("`%s` (%s)" % (k, v.get("nombre")) for k, v in sorted(lug.items()))))
    otros = [s for s in M3.lista_sets() if s not in completos]
    if otros:
        print("\n## %s sets (geodatos reales; un lugar se usa por su id, o va en `mundo.lugares` con lon y lat verificados)\n" % ("Los" if not completos else "Los otros"))
        for s in otros:
            print(resumen_set(s))
        print("\nTodos los lugares de un set, o los que casen con un filtro: %s." % buscador)


def estilo_del_trabajo(trabajo):
    """(id del estilo global, {mundo: estilo}) de guion.json o, si aún no existe, de direccion.json; (None, {}) sin ninguno."""
    for n in ("guion.json", "direccion.json"):
        ruta = os.path.join(trabajo, n)
        if not os.path.isfile(ruta):
            continue
        try:
            d = leer(ruta)
        except (OSError, ValueError):
            continue
        e = d.get("estilo")
        gid = e.get("id") if isinstance(e, dict) else (e if isinstance(e, str) else None)
        mundos = d.get("mundos") if isinstance(d.get("mundos"), dict) else {}
        por = {k: m["estilo"] for k, m in mundos.items() if isinstance(m, dict) and isinstance(m.get("estilo"), str)}
        if gid or por:
            return gid, por
    return None, {}


def es_hipotesis(trabajo):
    """Un escenario hipotético («¿Qué pasaría si…?»): algún hecho de sus verificacion_*.json trae `escenario.papel`
    (lo ponen los agentes hipotesis-*)."""
    for n in sorted(os.listdir(trabajo)) if os.path.isdir(trabajo) else []:
        if not re.fullmatch(r"verificacion_[a-z0-9_-]+\.json", n) or n.startswith("verificacion_visual"):
            continue
        try:
            hechos = leer(os.path.join(trabajo, n)).get("hechos") or []
        except (OSError, ValueError, AttributeError):
            continue
        if any(isinstance(h, dict) and isinstance(h.get("escenario"), dict) and h["escenario"].get("papel") for h in hechos):
            return True
    return False


def saga_del_trabajo(trabajo, st):
    """El modo de saga del TRABAJO, que el director lee como guía (no como pedido del usuario): `modo` de video3d.json
    (pueblo, relieve, express) o `hipotesis` si su verificación es la de un escenario; None si es un /video-3d suelto."""
    return st.get("modo") or ("hipotesis" if es_hipotesis(trabajo) else None)


def digesto_ficha(tipos):
    """`digesto <T> --ficha a b …`: la ficha entera de esos tipos. exit 1 si alguno no está en el catálogo."""
    import difflib
    V = M3.vocabulario()
    pedidos = [t for x in tipos for t in re.split(r"[,\s]+", x) if t]
    por, rc = fichas_completas(set(pedidos)), 0
    for t in pedidos:
        if t not in V:
            cerca = difflib.get_close_matches(t, list(V), n=4, cutoff=0.6)
            print("- `%s`: NO está en el catálogo%s. No lo inventes: lo que falta va en un brief." % (t, " (¿%s?)" % ", ".join("`%s`" % c for c in cerca) if cerca else ""))
            rc = 1
            continue
        print(por[t])
        ex = extras_ficha(V[t], todo=True)
        if ex:
            print("    " + ex)
    return rc


def digesto_lugares(args):
    """`digesto <T> --lugares <set> [filtro]`: los lugares de un set, todos o los que casen. exit 1 si no hay ninguno."""
    nombre = args[0]
    filtro = [g.split() for g in sin_tildes(" ".join(args[1:])).split(",") if g.strip()]   # coma = otra búsqueda; dentro, todas las palabras
    if nombre not in M3.lista_sets():
        print("ERROR: no existe el set «%s»; hay: %s" % (nombre, ", ".join(M3.lista_sets())), file=sys.stderr)
        return 2
    lug = lugares_del_set(nombre)
    texto = lambda k, v: sin_tildes(" ".join(str(x) for x in (k, v.get("nombre"), v.get("clase"), v.get("cabecera_de")) if x))   # noqa: E731
    sel = {k: v for k, v in lug.items() if not filtro or any(all(p in texto(k, v) for p in g) for g in filtro)}
    print("## Set `%s` (%s): %d de %d lugares%s\n" % (nombre, M3.escala_set(nombre), len(sel), len(lug), " con «%s»" % " ".join(args[1:]) if filtro else ""))
    if not sel:
        print("(ninguno: prueba otra palabra, o pon el lugar en `mundo.lugares` con su lon y lat verificados)")
        return 1
    con_coord = len(sel) <= 40
    print(en_renglones("`%s` (%s%s)" % (k, v.get("nombre"), " · %s, %s" % (v.get("lon"), v.get("lat")) if con_coord else "") for k, v in sorted(sel.items())))
    return 0


def cmd_digesto(a):
    trabajo = os.path.abspath(a.trabajo)
    if getattr(a, "ficha", None):
        return digesto_ficha(a.ficha)
    if getattr(a, "lugares", None):
        return digesto_lugares(a.lugares)
    para, modo = getattr(a, "para", None), getattr(a, "modo", None)
    if modo and not para:
        para = "director"
    if para == "director" and not modo:
        print("ERROR: --para director va con --modo %s (el digesto entero: sin --para ni --modo)" % "|".join(DIGESTO_MODOS), file=sys.stderr)
        return 2
    if para == "critico" and modo:
        print("ERROR: --para critico no lleva --modo (los modos son del director)", file=sys.stderr)
        return 2
    P = DIGESTO_PLAN[modo or para] if para else None   # None = el digesto entero, como siempre
    st = estado(trabajo)
    _, por_id = cifras_ok(trabajo)
    if P and EN3.es(st):   # un video de cliente: sin ganchos que rotar, sin métricas de redes y sin caption
        P = dict(P, hechos=False, rendimiento=None, reglas=[r for r in P["reglas"] if r != "caption"])
    print("# /video-3d · %s\n\nTema: %s · objetivo %d s (≈ %d caracteres de voz) · paleta %s · música %s\n"
          % (st["slug"], st["tema"], st["duracion_s"], st["duracion_s"] * VD.CPS, st["paleta"], st["musica"]))
    usados, escalas_uso, sets_uso = citados_en_sesion(trabajo) if P else (set(), set(), set())
    if P:
        saga = saga_del_trabajo(trabajo, st)
        print("Digesto para el %s%s (m585): trae solo lo de este paso. Lo demás se pide suelto (`--ficha <tipo>…`, `--lugares <set> [filtro]`); "
              "no recorras el digesto entero ni el catálogo con grep.\n" % ("crítico" if para == "critico" else "director", " · modo %s" % modo if modo else ""))
        if saga and para == "director":
            print("**MODO DE SAGA `%s`** (de video3d.json y de la verificación, no del usuario): tu guía de saga es `%s/%s.md`; léela además "
                  "de tu núcleo y del archivo de tu modo.\n" % (saga, GUIA_DIRECTOR, saga))
    if P and EN3.es(st):
        EN3.digesto(st, trabajo, para)
        print()
    print("## Cifras verificadas (solo estas respaldan un número)\n")
    for c in por_id.values():
        print("- `%s` · %s %s · %s%s" % (c["id"], c.get("valor_final", c.get("valor")), c.get("unidad", ""), c.get("concepto", ""),
                                       " · UNA FUENTE: lleva la fuente en pantalla" if c.get("una_fuente") else ""))
    if not P or P["estilos"] == "todo":
        imprimir_estilos(st)
    elif P["estilos"] == "linea":
        gid, por_mundo = estilo_del_trabajo(trabajo)
        print("\n## Estilo\n\n- El de este trabajo: %s%s. En este modo no se elige: se respeta (el que eligió el usuario manda)." % (
            "`%s`" % gid if gid else "aún sin decidir", " · por mundo: %s" % ", ".join("%s `%s`" % kv for kv in sorted(por_mundo.items())) if por_mundo else ""))
        if os.path.exists(ESTILOS):
            print("- Los que existen: %s (qué dibuja cada uno: `python3 scripts/video3d.py estilo %s`)." % (
                ", ".join("`%s` (%s)" % (e["id"], e.get("motor")) for e in leer(ESTILOS)["estilos"]), rel(trabajo)))
    if serie_de(st):
        S = serie_de(st)
        plan = plan_serie(S["slug"]) or {}
        print("\n## SERIE 3D «%s»: esta es la parte %d de %d (S3D1–S3D7; referencias/flujo-video3d.md § Serie)\n" % (S["slug"], S["parte"], S["de"]))
        for x in plan.get("partes") or []:
            gx = os.path.join(RAIZ, x.get("trabajo") or "", "guion.json")
            ex = escenas_de(leer(gx)) if os.path.exists(gx) else []
            print("- parte %d · %s%s%s" % (x["n"], x.get("titulo"), " (ESTA)" if x["n"] == S["parte"] else "",
                                            " · cuenta: %s" % x["tema"][:160] if x.get("tema") and VD.serie_temario(st) else ""))
            if ex and x["n"] != S["parte"]:
                print("    ya contó: gancho «%s» · final «%s»%s" % (ex[0].get("texto") or "", ex[-1].get("final") or "",
                                                              " · puente: «%s»" % ex[-1]["invitacion"] if ex[-1].get("invitacion") else ""))
                print("    estilo `%s` · mundos: %s" % ((leer(gx).get("estilo") or {}).get("id"), ", ".join(mundos_de(leer(gx)))))
        if VD.serie_temario(st):   # 2026-12-06: el sello lo pone el script; la parte 1 lleva el temario (S3D2, S3D8)
            faltan = [n_ for n_ in range(1, S["de"] + 1) if n_ not in {x.get("n") for x in plan.get("partes") or []}]
            if faltan and S["parte"] == 1:
                print("\nAVISO S3D8: faltan en serie.json las partes %s: prepáralas antes del Workflow de la parte 1 (el temario las nombra)"
                      % ", ".join(map(str, faltan)))
            print("\nReglas: el gancho lleva titular desde el cuadro 0 (sin `dice`) y su kicker NO dice la parte: el script le pone el "
                  "sello «PARTE %d DE %d»%s y después la etiqueta chica (S3D2). Se entiende sola (sin «como vimos»); comparte el estilo "
                  "global, la paleta y, si puede, el mundo `pais` de la parte 1; trae lo nuevo (≤ 2 hechos ya contados, en una frase)%s%s" % (
                      S["parte"], S["de"], " con «Empieza por la Parte 1 · fijada en mi perfil»" if S["parte"] > 1 else "",
                      "; el cierre lleva `invitacion` («Sígueme: en la … parte, …»): la última oración de la voz."
                      if S["parte"] < S["de"] else "; es la última: sin `invitacion`, todo lo que las partes abrieron se paga aquí.",
                      ("\nTEMARIO (S3D8): la escena 2 (o la 3, si la 2 abre la promesa) lleva `temario_serie: true` y su voz dice, en ≤ %d "
                       "palabras y ≈ ≤ 9 s, cuántas partes son y qué cuenta cada una: «Son %s partes. Hoy, <lo de esta>; en la segunda, "
                       "<lo de la 2>%s.» Una raíz del título o del tema de cada parte; sin cifras ni años; «hoy», nunca «en la primera parte»; "
                       "sin «vas a ver». Esa escena sigue en el mundo del gancho, con una clave de cámara lenta y sin titular, marcas, "
                       "cifras ni eventos: la lista de las partes la pone el script. Varía la forma (no siempre «Son tres partes»)."
                       % (SR_TEMARIO_PALABRAS, {2: "dos", 3: "tres"}.get(S["de"], S["de"]), "; en la tercera, <lo de la 3>" if S["de"] > 2 else ""))
                      if S["parte"] == 1 else ""))
        else:
            print("\nReglas: el kicker del gancho dice «Parte %d de %d»; se entiende sola (sin «como vimos»); comparte el estilo global, "
                  "la paleta y, si puede, el mundo `pais` de la parte 1; trae lo nuevo (≤ 2 hechos ya contados, en una frase)%s" % (
                      S["parte"], S["de"], "; el cierre lleva `invitacion` («Sígueme: en la … parte, …»): la última oración de la voz."
                      if S["parte"] < S["de"] else "; es la última: sin `invitacion`, todo lo que las partes abrieron se paga aquí."))
    sets = os.path.join(RAIZ, "design", "sets3d")
    if P:
        imprimir_lugares_modo(trabajo, P["lugares"], sets_uso, st.get("modo") == "express")
    for s in sorted(d for d in os.listdir(sets) if os.path.isdir(os.path.join(sets, d))) if os.path.isdir(sets) and not P else []:
        lug = lugares_del_set(s)
        print("\n## Set `%s`: %d lugares\n\n%s" % (s, len(lug), ", ".join("`%s` (%s)" % (k, v.get("nombre")) for k, v in sorted(lug.items()))))
    hechos = [v for v in hechos_3d() if v.get("slug") != st["slug"]]
    if st.get("modo") == "express":   # /noticia-express: el hecho, lo que se puede decir y las plantillas (scripts/express.py)
        import express as NX
        print("\n## NOTICIA EXPRESS (guía del director: referencias/roles/video3d-director/express.md)\n")
        NX.cmd_digesto(argparse.Namespace(trabajo=trabajo, para="director", eje=None))
    elif st.get("modo") in MODOS_3D.MODOS:   # una saga: el número de episodio (kicker) y la escena que eligió la forma del dato
        saga = [v for v in hechos if v.get("modo") == st["modo"]]
        print("\n## Saga «%s»: este es el episodio %d\n" % ({"pueblo": "El pueblo de 100", "relieve": "El mapa de"}[st["modo"]], len(saga) + 1))
        for v in saga[-8:]:
            print("- %s · %s · %s" % (v["fecha"], v["slug"], v.get("tema", "")))
        F, A = MODOS_3D.forma(trabajo, st["modo"])
        print("\n## La forma del dato (scripts/video3d_modos.py; guía del director: referencias/roles/video3d-director/%s.md)\n" % st["modo"])
        print(MODOS_3D.resumen(F) if F else "FALTA: " + "; ".join(A))
        if st["modo"] == "relieve":   # RL6 (2026-12-07): las razones verificadas de cada extremo, para la voz
            R = MODOS_3D.razones(trabajo)
            print("\n## Las razones de los extremos (RL6: ≥ %d por lado en `hechos` de la escena que los nombra)\n" % MODOS_3D.RAZONES_MIN)
            for lado in ("arriba", "abajo"):
                hs = [h for h in R.values() if h["razon"] == lado]
                print("- %s: %s" % (lado, "; ".join("`%s` %s%s" % (h["id"], h.get("texto", ""), " (atribuir: %s)" % ", ".join(h.get("actores") or []) if h.get("estado") == "una_fuente" else "") for h in hs) or "NINGUNA (falta investigarlas)"))
            mp = MODOS_3D.principal(F) if F else None
            if mp and str(st.get("fecha") or "") >= MODOS_3D.LISTA_DESDE:   # RL8–RL9 (usuario, 2026-12-16)
                print("\n## La lista para cada caption (RL8: en TODOS, antes de los hashtags, con una línea que diga qué mide, la fuente y el año)\n")
                print("```\n%s\n```" % "\n".join(MODOS_3D.lista_caption(mp)))
                print("\n## Una escena de cerca (RL9, aviso): si una razón o una situación se puede mostrar en 3D (la aldea sin red, el instituto "
                      "en la cabecera), un tramo `esquema` o `ciudad` de 2–4 escenas la ejemplifica; luego se vuelve al mapa")
    bloqueadas = familias_recientes(st)
    if hechos and (not P or P["hechos"]):
        print("\n## Videos 3D ya hechos (rota la familia del gancho; el estilo se elige por la idea visual, no por costumbre)\n")
        for v in hechos[-5:]:
            fam = (v.get("gancho") or {}).get("familia")
            print("- %s · %s · estilo `%s` · gancho `%s`%s: «%s»" % (v["fecha"], v["slug"], v.get("estilo"), fam,
                                                                " (NO REPETIR)" if fam in bloqueadas and v in hechos[-ROTACION_GANCHOS:] else "",
                                                                (v.get("gancho") or {}).get("texto", "")))
    if not P or P["hechos"]:
        print("\n## Rotación del gancho\n\n- Familias bloqueadas (las de los últimos %d videos 3D; `ganchos --check` y `guion --check` avisan "
              "si se repiten): %s" % (ROTACION_GANCHOS, ", ".join("`%s`" % f for f in dict.fromkeys(bloqueadas)) or
                                     ("ninguna (prueba: sin rotación)" if st.get("fixture") else "ninguna")))
        if apertura_fija(st, trabajo):
            print("- La apertura de la voz la fija el formato de esta saga (no rota: R16–R17 no aplican).")
        else:
            print("\n".join(VD.lineas_aperturas({"aperturas": aperturas_feed(st)}, aperturas_pide(st), bool(st.get("fixture")))))
            print("- La apertura es de la VOZ y no depende de la familia 3D (el evento del segundo cero): cualquier evento puede abrir con "
                  "«En Guatemala, …», con una pregunta o con el lugar. El titular de un gancho-pregunta es la pregunta (termina en «?»).")
    # lo medido con /analyze-improve: las familias y visuales son las de los demás flujos (referencia: qué retiene en esta
    # cuenta); las de los ganchos 3D aparecerán aquí cuando haya videos 3D publicados y medidos
    if P:   # m585: de lo medido, los cortes de este modo; del catálogo, lo que este paso usa; y solo sus recordatorios
        if P["rendimiento"]:
            print("\n## Rendimiento real (TikTok, YouTube; /analyze-improve)\n")
            print("\n".join(VD.lineas_rendimiento_real(P["rendimiento"])))
        # en DIRECCIÓN los mundos aún se pueden cambiar: van las escalas posibles, no solo las que ya usa
        imprimir_catalogo_modo(trabajo, st, modo or para, P["catalogo"], usados, set() if modo == "direccion" else escalas_uso)
        if "mapa" in P["reglas"]:
            print("\nEl mapa es un momento (C3D20): lo que la voz nombra y tiene cuerpo (una presa, una planta, unas torres, un edificio) se ve "
                  "de cerca y en 3D, como es. Un mundo `pais` se queda ≤ %d s seguidos y ≤ %d %% del video, y no abre un video que tiene mundos de "
                  "cerca; solo si lo que se cuenta ES el territorio, `mundos.<id>.mapa_razon` (una frase) lo deja quedarse." % (MAPA_MOMENTO_S, round(100 * MAPA_TOTAL)))
        if "sonido" in P["reglas"]:   # m608: los sonidos del mundo en pocas líneas
            import sonido3d as SO
            print("\n" + "\n".join(SO.lineas_digesto()))
        if "caption" in P["reglas"]:
            print("\n" + texto_caption(st))
        return 0
    print("\n## Rendimiento real (TikTok, YouTube; /analyze-improve)\n")
    print("\n".join(VD.lineas_rendimiento_real(("familia", "visual", "cierre", "duracion"))))
    print("\n" + "\n".join(M3.lineas_catalogo("sesion")) + "\n\nContrato de la maqueta: referencias/diseno/maqueta3d.md · reglas del guion: referencias/flujo-video3d.md"
          "\n\nEl mapa es un momento (C3D20): lo que la voz nombra y tiene cuerpo (una presa, una planta, unas torres, un edificio) se ve "
          "de cerca y en 3D, como es. Un mundo `pais` se queda ≤ %d s seguidos y ≤ %d %% del video, y no abre un video que tiene mundos de "
          "cerca; solo si lo que se cuenta ES el territorio, `mundos.<id>.mapa_razon` (una frase) lo deja quedarse."
          "\n\n%s" % (MAPA_MOMENTO_S, round(100 * MAPA_TOTAL), texto_caption(st)))
    return 0


def cmd_guion(a):
    if getattr(a, "breve", False) and a.check:   # m586: el mismo gate, dicho corto (solo las FALLA, con su comando)
        return PR.cmd_breve(sys.modules[__name__], a)
    trabajo = os.path.abspath(a.trabajo)
    g, st = leer(os.path.join(trabajo, "guion.json")), estado(trabajo)
    fallas, avisos, loc = revisar_guion(g, st, trabajo)
    if isinstance(loc, dict):
        print("escenas %d · voz %d caracteres · estimado %.0f s (objetivo %d s)" % (loc["n_escenas"], loc["caracteres"], loc["estimado_s"], loc["objetivo_s"]))
        for x in loc["escenas"]:
            print("E%-2d %-7s %5.1fs  %s" % (x["n"], x["tipo"], x["estimado_s"], x["voz"]))
    for x in avisos:
        print("AVISO", x)
    if fallas:
        for f in fallas:
            print("FALLA", f)
        return 1
    # m487: con la voz ya grabada, `guion --check` no pisa los tiempos reales. Si la voz de cada escena es la misma que se
    # grabó (un ajuste de caption, de una marca, de la cámara), la maqueta se rehace con los segundos reales; si cambió,
    # los tiempos reales ya no valen: quedan los estimados y hay que regrabar esas escenas y correr `tiempos`
    ruta_loc, ruta_t = os.path.join(trabajo, "locucion.json"), os.path.join(trabajo, "tiempos.json")
    real, cambiadas = False, []
    if os.path.exists(ruta_t) and leer(ruta_t).get("real") and os.path.exists(ruta_loc):
        antes = {x.get("n"): x.get("voz") for x in leer(ruta_loc).get("escenas") or []}
        ahora = {x.get("n"): x.get("voz") for x in loc["escenas"]}
        cambiadas = sorted(n for n in set(antes) | set(ahora) if antes.get(n) != ahora.get(n))
        real = not cambiadas
    # m618: en un TRABAJO ya entregado, `guion --check` mide pero NO escribe (locucion, maqueta, tiempos y la huella quedan
    # como se entregaron); lo escrito va a una carpeta temporal. `aplicar` y --retoque sí escriben: son el retoque
    sal, solo_medir = trabajo, False
    if entregado(trabajo, st) and not (getattr(a, "retoque", False) or os.environ.get("V3D_RETOQUE")):
        import tempfile
        sal, solo_medir = tempfile.mkdtemp(prefix="v3d-check-"), True
        print("AVISO TRABAJO entregado (%s): se mide sin escribir nada en él; para retocarlo usa `aplicar` o --retoque" % st.get("ruta"))
        ruta_loc, ruta_t = os.path.join(sal, "locucion.json"), os.path.join(sal, "tiempos.json")
    escribir(ruta_loc, loc)
    maqueta = None
    if real:
        VD.V20_FALLAS.clear()
        try:
            maqueta, tiempos, _ = construir(trabajo, g, loc, real=True)
        except ValueError as ex:
            print("AVISO la voz grabada ya no casa con el guion (%s): quedan tiempos estimados; regraba esa escena y corre tiempos" % ex)
            real = False
    if maqueta is None:
        try:
            maqueta, tiempos, _ = construir(trabajo, g, loc, real=False)
        except ValueError as ex:
            return falla("C3D2 %s" % ex)
        if cambiadas:
            print("AVISO cambió la voz de la(s) escena(s) %s y ya había voz real: los tiempos vuelven a ser estimados; regraba con "
                  "`video3d.py voz %s --sueltas %s` y corre `tiempos`" % (", ".join(map(str, cambiadas)), rel(trabajo), " ".join(map(str, cambiadas))))
    ruta = os.path.join(sal, "maqueta.json")
    escribir(ruta, maqueta)
    escribir(ruta_t, tiempos)
    for x in pistas_lectura(trabajo, g, maqueta, estimado=not real) + pistas_fundido(trabajo, g, maqueta) + pistas_plano(maqueta) + pistas_cierre(maqueta) + pistas_portada(trabajo, maqueta):
        print("AVISO", x)
    f_mapa, av_mapa, l_mapa = revisar_mapa(st, maqueta, tiempos["total_s"], real=real)   # C3D20: con los segundos de la maqueta
    if l_mapa:
        print(l_mapa)
    for x in av_mapa:
        print("AVISO", x)
    for x in f_mapa:
        print("FALLA", x)
    f_senal, av_senal = revisar_senal(g, maqueta, st)   # C3D25: lo que la voz nombra queda señalado (sobre la maqueta construida)
    for x in av_senal:
        print("AVISO", x)
    for x in f_senal:
        print("FALLA", x)
    f_mapa = f_mapa + f_senal
    print("→ %s y %s (tiempos %s) · C3D1–C3D%d, V2–V5 ok%s" % (rel(ruta_loc), rel(ruta), "reales: la voz no cambió" if real else "estimados",
                                                             C3D_ULTIMO, " salvo %s, que falla" % " y ".join(([] if not (set(f_mapa) - set(f_senal)) else ["C3D20 (el mapa)"])
                                                                                                             + (["C3D25 (señalar)"] if f_senal else [])) if f_mapa else ""))
    rc = revisar_maqueta(ruta)
    f_voz = []
    if not real and not rc and not f_mapa and voz_nueva(st) and not os.environ.get("V3D_SIN_MARGEN"):
        f_voz = margen_de_voz(trabajo, g, loc, falla_=getattr(a, "margen", False))
    rc = rc or (1 if f_voz and getattr(a, "margen", False) else 0)
    if solo_medir:
        shutil.rmtree(sal, ignore_errors=True)
    elif not (f_mapa or rc):   # m593: la huella del motor y de los módulos (antes de la voz: la de listo_para_voz)
        huella_modulos(trabajo)
    return 1 if f_mapa or rc else 0


def margen_de_voz(trabajo, g, loc, falla_=False):
    """VOZ± · los gates de lo que se ve (RE_GATES_VOZ: marcas en cuadro, cifras, eventos a la vista, lo vivo en un fundido,
    el cuadro lleno) con la voz MARGEN_VOZ más rápida y más lenta que el estimado, en memoria. → las líneas dichas. Lo
    que solo falla con otro ritmo es lo que hoy se descubre después de pagar la voz: se arregla antes dando margen (una
    `dura` más corta, un `dice` una palabra antes, una ventana más holgada, la cámara con `encuadre`)."""
    dichas = []
    for k, como in ((1.0 - MARGEN_VOZ, "más rápida"), (1.0 + MARGEN_VOZ, "más lenta")):
        try:
            m_k = construir(trabajo, g, loc, real=False, ritmo=k)[0]
        except ValueError:
            continue
        fallas = [f for f in M3.revisar_m(json.loads(json.dumps(m_k)), EN3.formatos_m(m_k))[0] if RE_GATES_VOZ.match(f)]
        vistos = set()
        for f in fallas:
            llave = re.sub(r"\[(9:16|4:5|16:9|1:1)\] ", "", re.sub(r"\d+(?:[.,]\d+)?", "#", f))
            if llave in vistos:
                continue
            vistos.add(llave)
            linea = "VOZ± (si la voz sale %d %% %s) %s" % (round(100 * MARGEN_VOZ), como, f)
            dichas.append(linea)
            print("%s %s" % ("FALLA" if falla_ else "AVISO", linea))
    if dichas and not falla_:
        print("AVISO VOZ± %d cosa(s) pasan con el tiempo estimado y fallarían con otro ritmo de voz: dales margen ANTES de grabar "
              "(`guion --check --margen` las cuenta como falla; el Workflow lo corre así antes de la voz)" % len(dichas))
    return dichas


def cmd_oficio(a):
    """oficio TRABAJO [N] (m640, m819): dice el oficio visual del TRABAJO o lo fija en video3d.json, con su rastro. Nunca en un
    TRABAJO entregado (cambiaría cómo se ve al volver a renderizarlo)."""
    trabajo = os.path.abspath(a.trabajo)
    st = estado(trabajo)
    antes = oficio_de(st)
    if a.nivel is None:
        print("oficio %d (%s) · el vigente es %d (desde %s)" % (antes, "guardado en video3d.json" if "oficio" in st else "por su fecha, %s" % st.get("fecha"),
                                                              M3.OFICIO_MAX, OFICIOS_DESDE[M3.OFICIO_MAX]))
        return 0
    if not 1 <= a.nivel <= M3.OFICIO_MAX:
        print("ERROR: el oficio va de 1 a %d" % M3.OFICIO_MAX, file=sys.stderr)
        return 2
    if entregado(trabajo, st):
        return falla("«%s» ya está entregado (%s): su oficio no se cambia" % (rel(trabajo), st.get("ruta")))
    st["oficio"] = a.nivel
    st.setdefault("oficio_rastro", []).append({"de": antes, "a": a.nivel, "fecha": datetime.date.today().isoformat(), "por": a.por or "video3d.py oficio"})
    escribir(os.path.join(trabajo, "video3d.json"), st)
    print("oficio %d → %d en %s · corre `guion --check` para rehacer la maqueta" % (antes, a.nivel, rel(os.path.join(trabajo, "video3d.json"))))
    return 0


def huella_modulos(trabajo):
    """m593 · guarda <TRABAJO>/modulos.json (scripts/maqueta_huella.py). Antes de la voz la rehace (el último `guion
    --check` que pasa es el de listo_para_voz); con la voz ya grabada solo SUMA los tipos nuevos: un módulo que cambió
    después tiene que seguir avisando en `producir`/`render`."""
    import glob
    import maqueta_huella as HU
    con_voz = bool(glob.glob(os.path.join(trabajo, "audio", "voz_*_r.mp3")))
    HU.guardar(trabajo, "con_voz" if con_voz else "antes_de_la_voz", solo_nuevos=con_voz)


MARGEN_LECTURA = 1.15   # m508: con tiempos estimados, un titular a menos de 15 % de su tiempo de lectura suele fallar M3D5 con la voz real


def pistas_lectura(trabajo, g, maqueta, estimado):
    """m485, m508: lo que M3D5 va a rechazar (o está por rechazar), con el arreglo medido. Dos cifras seguidas en una
    oración: la `dura` de la primera que cabe antes de la segunda (o «no cabe»). Con tiempos estimados, el titular que
    queda justo. → textos de aviso con el comando `aplicar` listo."""
    out = []
    capa = maqueta.get("capa") or {}
    cmd = "python3 scripts/video3d.py aplicar %s --escena %%d --elemento %%s --set %%s" % rel(trabajo)
    de_cifra = [(e["n"], i) for e in escenas_de(g) for i, _ in enumerate(e.get("cifras") or [])]
    cifras = capa.get("cifras") or []
    if len(de_cifra) == len(cifras):
        for k, (a_, b_) in enumerate(zip(cifras, cifras[1:])):
            nec = M3.lectura_s(a_.get("valor"), a_.get("rotulo"))
            hueco = b_["t"] - a_["t"]
            if a_["hasta"] <= b_["t"] + 1e-6 and a_["hasta"] - a_["t"] >= nec - 1e-6:
                continue
            n, i = de_cifra[k]
            if hueco >= nec and voz_nueva(estado(trabajo)):
                continue   # en un TRABAJO nuevo la cifra ya sale sola cuando entra la siguiente (y VOZ± dice si queda justa): m806, m815
            if hueco >= nec:
                out.append("cifra «%s» (escena %d): la siguiente («%s») entra %.1f s después y esta se lee en %.1f s: cabe con dura=%.1f → %s"
                           % (a_.get("valor"), n, b_.get("valor"), hueco, nec, int(hueco * 10 - 0.5) / 10.0, cmd % (n, "cifras:%d" % i, "dura=%.1f" % (int(hueco * 10 - 0.5) / 10.0))))
            else:
                out.append("cifra «%s» (escena %d): se lee en %.1f s y la siguiente («%s») entra a los %.1f s: no cabe; separa la frase en dos "
                           "oraciones, acorta el rótulo o deja una sola cifra en pantalla" % (a_.get("valor"), n, nec, b_.get("valor"), hueco))
    if estimado:
        con_titular = [e["n"] for e in escenas_de(g) if e.get("titular")]
        tit = capa.get("titulares") or []
        if len(con_titular) == len(tit):
            for n, o in zip(con_titular, tit):
                nec = M3.lectura_s(o.get("kicker"), o.get("texto"))
                dur = o["hasta"] - o["t"]
                if nec - 1e-6 <= dur < nec * MARGEN_LECTURA:
                    out.append("titular «%s» (escena %d): %.1f s en pantalla para %.1f s de lectura (margen < 15 %%, con tiempos estimados): con la "
                               "voz real puede fallar M3D5; dale más → %s" % (o.get("texto"), n, dur, nec, cmd % (n, "titular", "hasta=%d" % (n + 1))))
    return out


def pistas_fundido(trabajo, g, maqueta):
    """m613: lo que M3D13 encuentra vivo durante un fundido (maqueta_tramos.cruces: una marca, una anotación o una cifra
    que sigue en pantalla mientras se cruzan dos mundos), con el `aplicar` listo: la `dura` que la hace terminar medio
    fundido antes del límite, si le alcanza para leerse. Lo que ENTRA a medias no tiene arreglo de una clave (se ancla a
    una frase posterior). → textos de aviso (la falla o el aviso lo da `maqueta3d.py check`)."""
    import maqueta_tramos as TR
    if not maqueta.get("tramos"):
        return []
    lista_de = {"marca": "marcas", "anotacion": "anotaciones", "cifra": "cifras"}
    # lo que `construir` quita del elemento del guion (sus anclas) y lo que le pone (sus segundos): lo demás viaja igual
    limpio = lambda o: {k: v for k, v in o.items() if k not in ("dice", "vez", "al", "hasta_dice", "hasta", "dura", "cifra", "t")}   # noqa: E731
    out = []
    for h in TR.cruces(maqueta)[0]:
        if h["lado"] != "sale":
            continue
        clase = lista_de[h["clase"]]
        obj = (maqueta["capa"].get("cifras") or [])[h["indice"]] if h["tramo"] is None else maqueta["tramos"][h["tramo"]][clase][h["indice"]]
        donde = [(e["n"], i, o) for e in escenas_de(g) for i, o in enumerate(e.get(clase) or []) if isinstance(o, dict) and limpio(o) == limpio(obj)]
        if len(donde) != 1:
            continue   # no está en el guion tal cual (o está dos veces): se arregla a mano, con el mensaje del gate
        n, i, o = donde[0]
        dura = int(round((h["desde"] - h["t"]) * 1000) // 100) / 10.0   # hacia abajo, a décimas
        nec = M3.lectura_s(o.get("valor"), o.get("rotulo")) if h["clase"] == "cifra" else M3.lectura_s(o.get("texto"), o.get("sub"))
        que = "%s «%s» (escena %d)" % ({"marca": "marca", "anotacion": "anotación", "cifra": "cifra"}[h["clase"]], h["texto"], n)
        if dura >= max(nec, 0.5):
            out.append("%s: sigue en pantalla durante el fundido de los %.2f s (M3D13): termina medio fundido antes con dura=%.1f → "
                       "python3 scripts/video3d.py aplicar %s --escena %d --elemento %s:%d --set dura=%.1f%s --por \"M3D13 viva durante el fundido\""
                       % (que, h["limite"], dura, rel(trabajo), n, clase, i, dura, " --quitar hasta_dice" if o.get("hasta_dice") else ""))
        else:
            out.append("%s: sigue en pantalla durante el fundido de los %.2f s (M3D13) y no cabe acortarla (%.1f s antes del fundido para %.1f s "
                       "de lectura): ánclala a una frase anterior (`dice`), pásala a la escena anterior o entra al mundo siguiente por `corte`"
                       % (que, h["limite"], max(0.0, h["desde"] - h["t"]), nec))
    return out


CIERRE_NEGRO = 0.012   # m612: luminancia relativa (0–1) estimada del último cuadro por debajo de la cual es «casi negro» (≈ 28/255 en sRGB)


def pistas_plano(maqueta):
    """m612 · C3D7 con la cámara de verdad: «el mismo plano». C3D7 cuenta cada clave de cámara como algo nuevo; aquí una
    clave que casi no cambia el encuadre no cuenta (maqueta_escena.planos_quietos: Δdist < 15 %, Δazimut < 10°, Δelevación
    < 5°) y se avisa si en una de esas ventanas pasan ≥ 5 s sin que ENTRE nada: ni un evento (mientras dura, algo se
    mueve), ni una marca, una anotación, una cifra o un titular. Hasta el velo del cierre. → textos de aviso."""
    import maqueta_encuadre as EN
    C = maqueta.get("capa") or {}
    fin = float((C.get("cierre") or {}).get("t", maqueta.get("duracion_s") or 0) or 0)
    seg, out = M3.ESC.PLANO["segundos"], []
    tramos = maqueta["tramos"] if isinstance(maqueta.get("tramos"), list) else [maqueta]
    try:
        partes = EN.partes(M3, maqueta)
    except (M3.Falla, KeyError, TypeError, ValueError):
        return out
    for (info, sub), tr in zip(partes, tramos):
        try:
            R = M3.resolver(sub, "9:16", [])
        except (M3.Falla, KeyError, TypeError, ValueError):
            continue
        # lo que entra, en segundos del video: (desde, hasta) — un evento ocupa lo que dura; lo demás, un instante
        entra = [(float(e["t"]), float(e["t"]) + float(e.get("dur") or 0)) for e in tr.get("eventos") or [] if isinstance(e.get("t"), (int, float))]
        entra += [(float(o["t"]), float(o["t"])) for k in ("marcas", "anotaciones") for o in tr.get(k) or [] if isinstance(o.get("t"), (int, float))]
        entra += [(float(o["t"]), float(o["t"])) for k in ("cifras", "titulares") for o in C.get(k) or [] if isinstance(o.get("t"), (int, float))]
        if (C.get("seguir") or {}).get("t") is not None:
            entra.append((float(C["seguir"]["t"]), float(C["seguir"]["t"])))
        for a, b in M3.ESC.planos_quietos(M3, R):
            A, B = a + info["off"], min(b + info["off"], fin)
            if B - A < seg:
                continue
            cortes = sorted({A, B} | {x for e in entra for x in e if A < x < B})
            for u, v in zip(cortes, cortes[1:]):
                if v - u >= seg - 1e-6 and not any(e[0] < u + 1e-6 and e[1] > v - 1e-6 for e in entra if e[1] > e[0]):
                    out.append("C3D7 el mismo plano: de %.1f a %.1f s (%.1f s, tramo «%s») la cámara casi no cambia (menos de %d %% de distancia, %d° de giro y %d° de "
                               "elevación) y no entra nada nuevo, ni un evento, una marca o una cifra: que una clave de cámara cambie el plano de verdad (otro lado, "
                               "más cerca) o que algo entre con la voz" % (u, v, v - u, info["id"], round(100 * M3.ESC.PLANO["dist"]), M3.ESC.PLANO["azimut"], M3.ESC.PLANO["elevacion"]))
    return out


def luz_del_cierre(maqueta, formato="9:16"):
    """m612: la luminancia relativa (0–1) que se espera del ÚLTIMO cuadro, sin píxeles: lo que el mundo pone bajo una rejilla
    del cuadro en el último instante (maqueta_contraste.Mundo: los tonos del estilo, la hora, la bruma) con la capa y el
    velo del cierre encima (0.66–0.84 según el estilo). → (con el velo, el mundo solo, estilo, velo) o None si no se puede medir."""
    import maqueta_contraste as CT
    import maqueta_encuadre as EN
    ci = (maqueta.get("capa") or {}).get("cierre") or {}
    if ci.get("t") is None:
        return None
    info, sub = EN.partes(M3, maqueta)[-1]
    R = M3.resolver(sub, formato, [])
    of = M3.oficio(maqueta)
    W = CT.Mundo(M3, R, M3.capa_de(R["estilo"], of), of)
    if isinstance(ci.get("velo"), (int, float)):   # 2026-12-15: el velo propio del cierre manda sobre el del estilo
        W.velo = min(M3.VELO_CIERRE[1], max(M3.VELO_CIERRE[0], float(ci["velo"])))
    Z, dur = R["zona"], float(maqueta.get("duracion_s") or 0)
    con, sin, n = [], [], 8
    for j in range(n):
        for c, _, px, py in W.bajo(dur - info["off"] - 0.05, (0.0, Z["H"] * j / float(n), float(Z["W"]), Z["H"] * (j + 1) / float(n))):
            sin.append(CT.lum(c))
            con.append(CT.lum(W.con_capa(c, px, py, dur, float(ci["t"]))))
    return sum(con) / len(con), sum(sin) / len(sin), R["estilo"], W.velo


def pistas_cierre(maqueta):
    """m612 · C3D10: el último cuadro casi negro. Es un AVISO (el cierre lo elige el usuario): dice lo que se va a ver."""
    try:
        r = luz_del_cierre(maqueta)
    except Exception as ex:  # noqa: BLE001 (una medida estimada nunca tumba el gate; pero se dice: m825, aquí se escondió m697)
        return ["C3D10 no se pudo estimar la luz del último cuadro (%s: %s): mira el cierre en el storyboard" % (type(ex).__name__, str(ex)[:120])]
    if not r or r[0] >= CIERRE_NEGRO:
        return []
    return ["C3D10 el último cuadro queda casi negro: luminancia estimada %.1f %% (el mundo «%s» da %.1f %% y el velo del cierre lo cubre al %d %%; se avisa por "
            "debajo de %.1f %%). La frase final y «Sígueme en» se leen, pero el mundo ya no se ve: si el cierre debe dejarlo a la vista, que su última clave de cámara "
            "termine sobre algo con luz (lo encendido, el agua, la pieza del gancho)" % (100 * r[0], r[2], 100 * r[1], round(100 * r[3]), 100 * CIERRE_NEGRO)]


def tiempos_clave(maqueta):
    """Los segundos que vale la pena mirar: cada clave de cámara, la mitad de cada evento y el cierre."""
    T = maqueta.get("tramos") or [maqueta]   # con varios mundos, lo de cada tramo (y el inicio de cada uno)
    ts = [c["t"] for tr in T for c in tr.get("camara") or []] + [e["t"] + e["dur"] * 0.6 for tr in T for e in tr.get("eventos") or []]
    ts += [m["t"] + 0.6 for tr in T for m in tr.get("marcas") or []] + [tr["desde"] + 0.4 for tr in maqueta.get("tramos") or []]
    if maqueta["capa"].get("cierre"):
        ts.append(min(maqueta["duracion_s"] - 0.2, maqueta["capa"]["cierre"]["t"] + 1.5))
    out = []
    for t in sorted(min(max(0.0, t), maqueta["duracion_s"] - 0.05) for t in ts):
        if not out or t - out[-1] >= 0.8:
            out.append(round(t, 2))
    # un fundido se mira cerca de la mitad de su cruce (se ven los dos mundos); un corte o un paso por negro no tienen qué mostrar
    cruces = [round(tr["desde"] - 0.08 * float(tr.get("fundido_s", 0.5)), 2) for tr in (maqueta.get("tramos") or [])[1:]
              if tr.get("transicion", "fundido") in ("fundido", "acercamiento")]
    return sorted(set(out + cruces))


def orden_cuadros(ruta_maqueta, tiempos, salida, formato="9:16", hoja=True):
    cmd = [sys.executable, MAQUETA3D, "cuadro", ruta_maqueta, "--salida", salida, "--formato", formato] + (["--hoja"] if hoja else [])
    for t in tiempos:
        cmd += ["--t", "%.2f" % t]
    return cmd


def cuadros(ruta_maqueta, tiempos, salida, formato="9:16", hoja=True):
    return subprocess.call(orden_cuadros(ruta_maqueta, tiempos, salida, formato, hoja))


# m614 · el 4:5 se mira igual que el 9:16: la hoja del storyboard, la de cada mundo y la portada salen en los dos formatos.
# Cada formato va en SU carpeta (la del 4:5 lleva este sufijo: storyboard_4x5/, escenas_4x5/, portada_4x5/): así los dos se
# dibujan A LA VEZ sin pisarse los proyectos temporales, y el segundo formato casi no suma tiempo de reloj.
SUFIJO_FORMATO = {"9:16": "", "4:5": "_4x5", "16:9": "_16x9", "1:1": "_1x1"}


def en_paralelo(ordenes, rotulos=None):
    """Varias órdenes de maqueta3d.py a la vez (una por formato, cada una con su carpeta de salida). Lo que imprime cada
    una sale entero y en su orden cuando todas terminan (las líneas no se mezclan), con su `rotulo` delante si hay más de
    una. → el peor código de salida."""
    import concurrent.futures
    if len(ordenes) == 1:
        return subprocess.call(ordenes[0])
    sys.stdout.flush()
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(ordenes)) as pool:
        hechos = list(pool.map(lambda c: subprocess.run(c, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True), ordenes))
    for i, r in enumerate(hechos):
        if rotulos:
            print(rotulos[i])
        sys.stdout.write(r.stdout or "")
    sys.stdout.flush()
    return max(abs(r.returncode) for r in hechos)


def cmd_storyboard(a):
    """La hoja del storyboard y una hoja por mundo con su medida (lo que dibuja `maqueta3d.py escena --hoja`); en 9:16
    (storyboard/, escenas/) y en 4:5 (storyboard_4x5/, escenas_4x5/; m614, m615), los dos formatos a la vez.
    `--formato 9:16|4:5` rehace solo ese; `--sin-escenas`, solo la hoja del storyboard."""
    trabajo = os.path.abspath(a.trabajo)
    ruta = os.path.join(trabajo, "maqueta.json")
    if not os.path.exists(ruta):
        return falla("falta maqueta.json: corre guion --check primero")
    maqueta = leer(ruta)
    fmts = formatos(a)
    for x in pistas_portada(trabajo, maqueta):   # m599: la portada también se mira aquí (con oficio ≥ 2)
        print("AVISO", x)
    # las hojas de escena salen SIEMPRE (también con un solo mundo: escenas/único/): así nadie corre aparte
    # `maqueta3d.py escena --hoja` después del storyboard (los workflows lo mandaban y se dibujaban dos veces)
    con_escenas = not getattr(a, "sin_escenas", False)
    # se limpia antes de escribir: los cuadros de una versión anterior del guion no se mezclan con los de esta. Solo las
    # carpetas de los formatos que se rehacen (m615: rehacer el 4:5 no borra las hojas 9:16, ni al revés)
    for f in fmts:
        for nombre in ("storyboard", "escenas"):
            shutil.rmtree(os.path.join(trabajo, nombre + SUFIJO_FORMATO[f]), ignore_errors=True)
    rotulos = ["── %s%s ──" % (f, " (el feed: se revisa igual que el 9:16)" if f == "4:5" else "") for f in fmts] if len(fmts) > 1 else None
    ts = tiempos_clave(maqueta)
    # m581 · el storyboard y la hoja de cada mundo (6 cuadros de cada tramo, con su medida: lo que miran el director, el
    # crítico y el usuario) salen de los MISMOS snapshots: uno por tramo, a la vez entre tramos (y uno de la capa por hoja); y el
    # cuadro del mundo de un tramo que no cambió sale de la caché (render3d/<formato>/cuadros/, por la huella del tramo)
    ordenes = [orden_cuadros(ruta, ts, os.path.join(trabajo, "storyboard" + SUFIJO_FORMATO[f]), f)
               + (["--escenas", os.path.join(trabajo, "escenas" + SUFIJO_FORMATO[f])] if con_escenas else [])
               + ["--cache", os.path.join(trabajo, "render3d", M3.CARPETA[f], "cuadros")] for f in fmts]
    return en_paralelo(ordenes, rotulos)


def cmd_ganchos(a):
    """ganchos.json: {estilo, idea_visual, protagonista, mundo, candidatos: [{id, familia, porque, escena}]} donde
    `escena` es la escena 1 completa (texto, titular, camara, eventos, marcas, cifras)."""
    trabajo = os.path.abspath(a.trabajo)
    ruta = os.path.join(trabajo, "ganchos.json")
    G, st = leer(ruta), estado(trabajo)
    cands = G.get("candidatos") or []
    bloqueadas = familias_recientes(st)
    cierre = {"n": 2, "tipo": "cierre", "texto": "Y esto sigue ahí.", "final": "Esto sigue ahí.",
              "camara": [dict((c.get("escena", {}).get("camara") or [{}])[0]) for c in cands[:1]] or [{}]}
    if a.usar:
        c = next((x for x in cands if x["id"] == a.usar), None)
        if not c:
            return falla("no hay candidato «%s» (%s)" % (a.usar, ", ".join(x["id"] for x in cands)))
        rg = os.path.join(trabajo, "guion.json")
        g = leer(rg) if os.path.exists(rg) else {"tipo": "video3d", "version": 1, "escenas": []}
        for k in ("estilo", "idea_visual", "protagonista", "mundo", "mundos", "pie", "aviso"):
            if G.get(k) is not None:
                g.setdefault(k, G[k])
        esc = dict(c["escena"], n=1, tipo="gancho")
        # m584: cambiar de gancho con el guion ya escrito (la parada única) deja la narración de corrido con la voz nueva
        # (como `cierres --usar` con el cierre); el gate no coteja narracion contra las escenas
        viejo = next((e.get("texto") or "" for e in g.get("escenas") or [] if e.get("n") == 1 or e.get("tipo") == "gancho"), "")
        nuevo_t = esc.get("texto") or ""
        if viejo and nuevo_t and viejo != nuevo_t and isinstance(g.get("narracion"), (str, dict, list)):
            hecho = [False]   # solo la primera vez que aparece: el gancho abre la narración

            def narr(o):
                if isinstance(o, str):
                    i = -1 if hecho[0] else o.find(viejo)
                    if i < 0:
                        return o
                    hecho[0] = True
                    return o[:i] + nuevo_t + o[i + len(viejo):]
                if isinstance(o, dict):
                    return {k: narr(v) for k, v in o.items()}
                return [narr(v) for v in o] if isinstance(o, list) else o
            g["narracion"] = narr(g["narracion"])
        previa = g.get("gancho") if isinstance(g.get("gancho"), dict) else {}
        g["gancho"] = {"id": c["id"], "familia": c.get("familia"), "elegido_por": a.por}
        ia = VD.reglas_apertura(candidatos_apertura([c]), aperturas_feed(st), pide=())[2].get(c["id"]) or {}
        if ia.get("abierta") and isinstance(c.get("respuesta"), dict):   # R18: lo que el video tiene que pagar
            r_prev = previa.get("respuesta") if previa.get("id") == c["id"] and isinstance(previa.get("respuesta"), dict) else {}
            g["gancho"]["respuesta"] = {**{k: r_prev[k] for k in ("pista_en", "pago_en") if k in r_prev},
                                        **{k: c["respuesta"][k] for k in ("dato", "texto") if k in c["respuesta"]}}
        g["escenas"] = [esc] + [e for e in g.get("escenas") or [] if e.get("n") != 1 and e.get("tipo") != "gancho"]
        escribir(rg, g)
        print("gancho %s → escena 1 de %s" % (c["id"], rel(rg)))
        if g["gancho"].get("respuesta"):
            print("→ el gancho abre una pregunta: el guion la paga (gancho.respuesta: pista_en = %d, pago_en en el último tercio; R18)"
                  % VD.RESPUESTA_PISTA_EN)
        if ia.get("repite") and not apertura_fija(st, trabajo):
            print("AVISO R17 el gancho elegido abre con %s: %s en el feed" % (VD.AP.ROTULO.get(ia["apertura"]), ia["repite"]))
        if c.get("familia") in bloqueadas:
            print("AVISO G3D2 el gancho elegido es de la familia «%s», la de uno de los últimos %d videos 3D: no se repite"
                  % (c["familia"], ROTACION_GANCHOS))
        return 0
    fallas = []
    for c in cands:   # rotación: se avisa aquí, antes de que el usuario elija
        if c.get("familia") in bloqueadas:
            print("AVISO G3D2 %s · familia «%s»: es la de uno de los últimos %d videos 3D (no repetir)" % (c.get("id"), c["familia"], ROTACION_GANCHOS))
    if not 4 <= len(cands) <= 6:
        fallas.append("G3D1 %d candidatos; van 4–6 (5 es lo normal)" % len(cands))
    fam = [c.get("familia") for c in cands]
    if len(set(fam)) < min(len(fam), 4):
        fallas.append("G3D1 los candidatos son de familias distintas (hoy: %s)" % ", ".join(map(str, fam)))
    # R16–R18 la apertura de la voz: las opciones abren distinto, la pregunta abierta lleva su respuesta verificada y lo
    # que repetiría en el feed se avisa (nunca tumba el gate: el usuario elige). Lo empezado antes conserva sus reglas
    fija = apertura_fija(st, trabajo)
    f_ap, av_ap, info_ap = VD.reglas_apertura(candidatos_apertura(cands), [] if fija else aperturas_feed(st), respaldo_respuesta(trabajo),
                                              G.get("sin_pregunta"), () if fija else aperturas_pide(st))
    if VD.aperturas_rigen(st):
        fallas += [x for x in f_ap if not (fija and x.startswith("R16"))]
    for c in cands:
        ia = info_ap.get(c.get("id")) or {}
        print("%-3s %-11s abre: %s%s · «%s»" % (c.get("id"), c.get("familia"), VD.AP.ROTULO.get(ia.get("apertura"), "—"),
                                             " (REPITE: %s)" % ia["repite"] if ia.get("repite") else "", (c.get("escena") or {}).get("texto") or ""))
    for x in av_ap:
        print("AVISO %s" % x)
    rc = 0
    for c in cands:
        g = {"estilo": G.get("estilo"), "idea_visual": G.get("idea_visual"), "protagonista": G.get("protagonista"),
             "mundo": G.get("mundo"), "pie": G.get("pie"), "aviso": G.get("aviso"), "escenas": [dict(c["escena"], n=1, tipo="gancho", acto=1), dict(cierre, acto=1)]}
        if G.get("serie") or st.get("serie"):   # una parte de serie: el kicker del gancho (S3D2) se mide aquí; la invitación (S3D3) es del cierre real
            g["serie"] = G.get("serie") or st.get("serie")
        if isinstance(G.get("mundos"), dict):   # varios mundos: el candidato abre en el suyo (y el cierre de prueba, ahí mismo)
            mid = c["escena"].get("mundo") or next(iter(G["mundos"]))
            g = dict(g, mundos={mid: G["mundos"].get(mid) or {}}, mundo=None)
            g["escenas"][1]["mundo"] = mid
            # el cierre de prueba mira donde abre el candidato (no la cámara de g1, que puede ser de otro mundo) y el
            # estilo es el del mundo del candidato (apagón total, 2026-11-18)
            g["escenas"][1]["camara"] = [dict((c["escena"].get("camara") or [{}])[0])]
            if isinstance(G.get("mundos", {}).get(mid), dict) and G["mundos"][mid].get("estilo"):
                g["estilo"] = dict(G.get("estilo") or {}, id=G["mundos"][mid]["estilo"])
            g.pop("mundo")
        f, _, loc = revisar_guion(g, dict(st, duracion_s=0), trabajo)
        f = [x for x in f if not x.startswith(("C3D1 %d escenas" % 2, "C3D9", "C3D7", "V5 ", "V19",
                                               "NX3", "NX7", "NX8", "NX9", "S3D3 ", "S3D8 la parte 1 lleva UNA",
                                               "RL5 ", "RL6 ", "RL7 ", "RL8 "))]   # el caption, la palabra clave, la duración, el corte, la plantilla, la invitación, el temario, los extremos de /relieve con sus razones (RL5–RL7) y su lista en el caption (RL8) son del guion entero
        for x in f:
            fallas.append("%s · %s" % (c["id"], x))
        if (a.cuadros or a.clips) and not f and isinstance(loc, dict):
            maqueta, _, _ = construir(trabajo, g, loc, real=False)
            if maqueta.get("tramos"):   # un candidato abre en UN mundo: su maqueta es la de ese mundo, sin tramos
                tr = maqueta.pop("tramos")[0]
                maqueta["mundo"] = maqueta.pop("mundos")[tr["mundo"]]
                maqueta.update({k: tr.get(k) or [] for k in ("camara", "eventos", "marcas", "anotaciones")})
                maqueta["protagonista"] = maqueta["mundo"].pop("protagonista", maqueta.get("protagonista"))
                maqueta["mundo"] = {k: v for k, v in maqueta["mundo"].items()}
            carpeta = os.path.join(trabajo, "ganchos", c["id"])
            rm = os.path.join(carpeta, "maqueta.json")
            fin = loc["escenas"][0]["estimado_s"]
            # la maqueta de una sola escena: sin «Sígueme» ni cierre, y solo lo que dura el gancho
            for k in ("seguir", "cierre"):
                maqueta["capa"].pop(k, None)
            maqueta["duracion_s"] = cuadro(fin + 0.6)
            maqueta["camara"] = [k for k in maqueta["camara"] if k["t"] <= fin + 0.01]
            maqueta["capa"]["palabras"] = [w for w in maqueta["capa"]["palabras"] if w["start"] < fin]
            for lista in (maqueta["marcas"], maqueta["capa"]["cifras"], maqueta["capa"]["titulares"]):
                for o in lista:
                    o["hasta"] = min(o["hasta"], maqueta["duracion_s"])
            escribir(rm, maqueta)
            if a.clips:   # el gancho en movimiento, sin voz y con los tiempos estimados
                rc_c = subprocess.call([sys.executable, MAQUETA3D, "render", rm, "--dir", os.path.join(carpeta, "render"),
                                        "--formato", a.formato, "--borrador"])
                if not rc_c:
                    shutil.copyfile(os.path.join(carpeta, "render", FORMATOS[a.formato][0], "video.mp4"), os.path.join(carpeta, "gancho.mp4"))
                rc |= rc_c
            if a.cuadros:
                ts = sorted({0.0, round(min(1.0, fin), 2), round(fin * 0.5, 2), round(max(0.0, fin - 0.3), 2)})
                rc |= cuadros(rm, ts, carpeta, a.formato)
    for x in fallas:
        print("FALLA", x)
    if not fallas:
        print("%d candidatos ok%s" % (len(cands), " · cuadros y clips en %s" % rel(os.path.join(trabajo, "ganchos")) if a.cuadros or a.clips else ""))
    return 1 if fallas or rc else 0


def cmd_tiempos(a):
    trabajo = os.path.abspath(a.trabajo)
    g, loc = leer(os.path.join(trabajo, "guion.json")), leer(os.path.join(trabajo, "locucion.json"))
    VD.V20_FALLAS.clear()
    try:
        maqueta, tiempos, avisos = construir(trabajo, g, loc, real=True)
    except ValueError as ex:
        return falla("V6 %s · rehaz la voz de esa escena (video3d.py voz %s --sueltas N)" % (ex, rel(trabajo)))
    ruta = os.path.join(trabajo, "maqueta.json")
    escribir(ruta, maqueta)
    escribir(os.path.join(trabajo, "tiempos.json"), tiempos)
    for x in avisos + pistas_lectura(trabajo, g, maqueta, estimado=False) + pistas_fundido(trabajo, g, maqueta):
        print("AVISO", x)
    for x in VD.V20_FALLAS:
        print("FALLA", x)
    objetivo = estado(trabajo).get("duracion_s") or OBJETIVO_S
    antes_falla = False
    print("voz real: %.1f s (objetivo %d s) → %s" % (tiempos["total_s"], objetivo, rel(ruta)))
    tope = tope_duracion(estado(trabajo))
    if tiempos["total_s"] > tope + 0.5:
        print("FALLA C3D9 la voz real dura %.1f s: %s dura a lo más %d s (%d min); acorta la narración y regraba esas escenas"
              % (tiempos["total_s"], "una parte de serie 3D" if es_parte_3d(estado(trabajo)) else "un video 3D", tope, tope // 60))
        antes_falla = True   # m780: se sigue hasta revisar la maqueta: todas las fallas juntas (una M3D quedaba oculta tras C3D9)
    if VD.serie_temario(estado(trabajo)):   # S3D8 con la voz real: el temario ≤ 9 s (falla pasados los 11)
        import serie as SR   # noqa: E402
        for n, _ in SR.temario_de(escenas_de(g)):
            v = next((x["fin_voz"] for x in tiempos["escenas"] if x["n"] == n), None)
            if isinstance(v, (int, float)) and v > SR.TEMARIO_S[0]:
                print("%s S3D8 el temario (escena %d) dura %.1f s de voz real (≤ %.0f; falla a los %.0f): acórtalo (aplicar --voz) y graba solo esa escena"
                      % ("FALLA" if v > SR.TEMARIO_S[1] else "AVISO", n, v, *SR.TEMARIO_S))
                if v > SR.TEMARIO_S[1]:
                    antes_falla = True
    f_mapa, av_mapa, l_mapa = revisar_mapa(estado(trabajo), maqueta, tiempos["total_s"], real=True)   # C3D20, con la voz real
    if l_mapa:
        print(l_mapa)
    for x in av_mapa:
        print("AVISO", x)
    for x in f_mapa:
        print("FALLA", x)
    nx_largo = False
    if estado(trabajo).get("modo") == "express":   # NX7: una noticia express dura ≤ 60 s con la voz real
        import express as NX
        nx_largo = tiempos["total_s"] > NX.TECHO_REAL_S + 0.05
        if nx_largo:
            print("FALLA NX7 la voz real dura %.1f s: una noticia express dura a lo más %d s; acorta una frase con `aplicar --voz` y "
                  "regraba esa escena" % (tiempos["total_s"], NX.TECHO_REAL_S))
    rc = revisar_maqueta(ruta)
    return 1 if VD.V20_FALLAS or f_mapa or nx_largo or rc or antes_falla else 0


FORMATOS = {"9:16": ("9x16", "video.mp4", (1080, 1920)), "4:5": ("4x5", "video_4x5.mp4", (1080, 1350)),
            "16:9": ("16x9", "video_16x9.mp4", (1920, 1080)), "1:1": ("1x1", "video_1x1.mp4", (1080, 1080))}   # estos dos, solo en un encargo
AMBOS = ("9:16", "4:5")


def formatos(a):
    """Los de `--formato`; «ambos» = 9:16 y 4:5, o los que contrató el cliente en un encargo (/videos-comprados)."""
    if a.formato != "ambos":
        return [a.formato]
    try:
        st = estado(os.path.abspath(a.trabajo))
    except (OSError, ValueError):   # una carpeta suelta con su maqueta, sin video3d.json
        st = None
    return EN3.formatos(st) if EN3.es(st) else list(AMBOS)


def cmd_render(a):
    trabajo = os.path.abspath(a.trabajo)
    ruta = os.path.join(trabajo, "maqueta.json")
    if not os.path.exists(os.path.join(trabajo, "tiempos.json")) or not os.path.exists(ruta):
        return falla("no hay maqueta.json ni tiempos.json en %s: corre guion --check (y tiempos tras la voz)" % rel(trabajo))
    if not leer(os.path.join(trabajo, "tiempos.json")).get("real") and not a.estimado:
        return falla("maqueta.json tiene tiempos estimados: corre tiempos tras la voz (o render --estimado para una prueba)")
    if not os.environ.get("HUELLA_DICHA"):   # m593: avisa (no falla) si el motor o un módulo cambió desde su huella; `producir` ya lo dijo
        import maqueta_huella as HU
        for x in HU.avisos(trabajo):
            print(x)
    n = M3.PAR.cuantos(getattr(a, "paralelo", None))   # m578: 2 por defecto desde el 2026-12-12; --paralelo 1 o MAQUETA_PARALELO=1 = en fila
    if n > 1:   # los dos formatos y los tramos a la vez en UN lote (scripts/maqueta_paralelo.py)
        return subprocess.call([sys.executable, MAQUETA3D, "render", ruta, "--dir", os.path.join(trabajo, "render3d"), "--formato", a.formato, "--paralelo", str(n)])
    for f in formatos(a):
        rc = subprocess.call([sys.executable, MAQUETA3D, "render", ruta, "--dir", os.path.join(trabajo, "render3d"), "--formato", f])
        if rc:
            return rc
    return 0


def cmd_revisar(a):
    """`revisar <TRABAJO>` (el estándar de lo 3D, 2026-12-12): las TIRAS DE MOVIMIENTO del video ya montado, una por cada
    señal (anotación, marca, evento, cambio de mundo) → <TRABAJO>/revision/tira_NN.jpg. No es un gate: es lo que se MIRA
    antes de entregar (un cuadro suelto no dice si algo salta o parpadea). scripts/video3d_tiras.py"""
    import video3d_tiras as TI
    trabajo = os.path.abspath(a.trabajo)
    maqueta = os.path.join(trabajo, "maqueta.json")
    propios = EN3.formatos(leer(os.path.join(trabajo, "video3d.json"))) if os.path.exists(os.path.join(trabajo, "video3d.json")) else []
    if propios and a.formato not in propios:   # un encargo sin 9:16: las tiras salen del primer formato que contrató
        a.formato = propios[0]
    nombre = FORMATOS[a.formato][1]
    video = next((v for v in (os.path.join(trabajo, "salida", nombre), os.path.join(trabajo, "render3d", FORMATOS[a.formato][0], "video.mp4")) if os.path.exists(v)), None)
    if not video or not os.path.exists(maqueta):
        return falla("no hay video (%s) ni maqueta.json en %s: corre render y montar" % (nombre, rel(trabajo)))
    return TI.revisar(video, maqueta, os.path.join(trabajo, "revision" + SUFIJO_FORMATO[a.formato]))


def escenas_srt(maqueta, T):
    """La entrada de video.texto_srt (el .srt de todos los flujos: por oración, 2 líneas de ≤ 42 caracteres, sin solapes):
    las fichas de pantalla de `capa.palabras` (segundos del video) repartidas por escena con los cortes de tiempos.json y
    devueltas a segundos de su escena. → (escenas [{n, palabras}], desfases)."""
    cortes = [(e["n"], float(e["off"])) for e in T["escenas"]]
    escenas = [{"n": n, "palabras": []} for n, _ in cortes]
    k = 0
    for w in maqueta["capa"].get("palabras") or []:
        while k + 1 < len(cortes) and w["start"] >= cortes[k + 1][1] - 0.002:   # las palabras van a 3 decimales; el corte, a 4
            k += 1
        off = cortes[k][1] if cortes else 0.0
        escenas[k]["palabras"].append({"text": w["text"], "start": round(max(0.0, w["start"] - off), 3), "end": round(max(0.0, w["end"] - off), 3)})
    return escenas, [off for _, off in cortes]


def efectos_de(trabajo, maqueta):
    """[(segundo, id)] de los efectos del video: los que el render dejó en render3d/efectos.json o, sin render, los `sfx`
    de los eventos de la maqueta."""
    fe = os.path.join(trabajo, "render3d", "efectos.json")
    return [(t, i) for t, i in (leer(fe) if os.path.exists(fe) else M3.efectos_de(maqueta))]


def sonido_de(maqueta):
    """m615: lo que suena y lo que no, con su segundo y qué lo dispara → [{t, sfx (o None), clase, que, tramo}] en orden.
    Recorre lo mismo que M3.efectos_de (eventos, marcas y anotaciones de cada tramo; titulares, cifras, «Sígueme» y el
    cierre de la capa): los que traen `sfx` son, uno por uno, su lista (lo coteja scripts/pruebas/video3d_oficio.py)."""
    C = maqueta.get("capa") or {}
    out = []
    of = M3.oficio(maqueta)

    def sumar(o, clase, que, tramo=None):
        if isinstance(o, dict) and o.get("t") is not None:
            # m608: con oficio ≥ 2 un evento sin `sfx` suena con el de su ficha (`defecto`); «ninguno» lo calla
            sfx = M3.sfx_de(o, of, clase) if of >= 2 else (o.get("sfx") or None)
            out.append({"t": round(float(o["t"]), 3), "sfx": sfx, "clase": clase, "que": str(que or "").strip(), "tramo": tramo,
                        "defecto": bool(sfx and "sfx" not in o)})

    for tr in (maqueta.get("tramos") or [maqueta]):
        tid = tr.get("id") if maqueta.get("tramos") else None
        for e in tr.get("eventos") or []:
            sumar(e, "evento", " · ".join(str(x) for x in (e.get("tipo"), e.get("pieza")) if x), tid)
        for o in tr.get("marcas") or []:
            sumar(o, "marca", o.get("texto"), tid)
        for o in tr.get("anotaciones") or []:
            sumar(o, "anotacion", " · ".join(str(x) for x in (o.get("tipo"), o.get("texto")) if x), tid)
    for o in C.get("titulares") or []:
        sumar(o, "titular", o.get("texto"))
    for o in C.get("cifras") or []:
        sumar(o, "cifra", " ".join(str(x) for x in (o.get("valor"), o.get("rotulo")) if x))
    sumar(C.get("seguir"), "seguir", "«Sígueme» a mitad del video")
    sumar(C.get("cierre"), "cierre", "la frase final")
    return sorted(out, key=lambda x: (x["t"], x["clase"]))


def cmd_efectos(a):
    """m615 · `efectos TRABAJO`: la lista que el crítico coteja en su regla 3C14 («oficio»): cada efecto con su segundo y
    qué lo dispara, los eventos que NO suenan, si suena el evento del cuadro cero y el silencio de efectos más largo.
    Lee maqueta.json (la de `guion --check`, o la de `tiempos` con la voz real): no dibuja ni mezcla nada."""
    trabajo = os.path.abspath(a.trabajo)
    ruta = os.path.join(trabajo, "maqueta.json")
    if not os.path.exists(ruta):
        return falla("falta maqueta.json: corre guion --check primero")
    maqueta = leer(ruta)
    total = float(maqueta.get("duracion_s") or 0)
    todo = sonido_de(maqueta)
    suenan = [x for x in todo if x["sfx"]]
    mudos = [x for x in todo if x["clase"] == "evento" and not x["sfx"]]
    donde = lambda x: " [%s]" % x["tramo"] if x.get("tramo") else ""   # noqa: E731
    print("sonido · %s · %.1f s · %d efecto(s) (los que `montar` mezcla; ids de design/sfx/catalogo.json)" % (rel(trabajo), total, len(suenan)))
    for x in suenan:
        print("  %6.2f s  %-10s %s %s%s%s" % (x["t"], x["sfx"], x["clase"], x["que"], donde(x), " (el de su ficha)" if x.get("defecto") else ""))
    if mudos:
        print("eventos SIN sonido (3C14: ¿alguno debería sonar?): %d" % len(mudos))
        for x in mudos:
            print("  %6.2f s  %-10s evento %s%s" % (x["t"], "—", x["que"], donde(x)))
    else:
        print("eventos sin sonido: ninguno")
    cero = [x for x in todo if x["clase"] == "evento" and x["t"] <= EVENTO_GANCHO_S]
    if not cero:
        print("AVISO  el gancho no tiene un evento antes del segundo %g" % EVENTO_GANCHO_S)
    elif any(x["sfx"] for x in cero):
        print("gancho: el evento del cuadro cero suena (%s)" % ", ".join(x["sfx"] for x in cero if x["sfx"]))
    else:
        print("AVISO  el evento del cuadro cero NO suena (%s): el gancho entra mudo de efectos" % ", ".join(x["que"] for x in cero))
    if total > 0:
        marcas = [0.0] + [x["t"] for x in suenan] + [total]
        hueco, desde = max((b - a_, a_) for a_, b in zip(marcas, marcas[1:]))
        print("silencio de efectos más largo: %.1f s (del segundo %.1f al %.1f)" % (hueco, desde, desde + hueco))
    # m608, m609: las camas de ambiente de cada mundo y la forma de la música (solo con oficio ≥ 2)
    import sonido3d as SO
    print("\n".join(SO.lineas_sonido(maqueta)))
    if M3.oficio(maqueta) >= 2:
        ruta_t = os.path.join(trabajo, "tiempos.json")
        mom = SO.momentos(maqueta, leer(ruta_t) if os.path.exists(ruta_t) else None)
        print("música: calla %.1f s en el gancho (%s) y antes del clímax (%s); sube %g dB desde el cierre (%s)" % (
            SO.RESPIRO_S, *("%.2f s" % mom[k] if mom[k] is not None else "—" for k in ("gancho", "climax")), SO.SUBIDA_DB,
            "%.2f s" % mom["cierre"] if mom["cierre"] is not None else "—"))
    return 0


def portada_t(trabajo, maqueta):
    """m336: el segundo de la portada. Por contrato es el cuadro cero; `guion.portada_t` la mueve (segundos) o, con
    "evento", la pone al terminar el primer evento del gancho (el lago ya verde bajo «Atitlán se puso verde")."""
    ruta = os.path.join(trabajo, "guion.json")
    pt = leer(ruta).get("portada_t") if os.path.exists(ruta) else None
    if pt == "evento":
        evs = [e for tr in (maqueta.get("tramos") or [maqueta])[:1] for e in tr.get("eventos") or [] if e["t"] <= EVENTO_GANCHO_S]
        pt = min(evs, key=lambda e: e["t"])["t"] + min(evs, key=lambda e: e["t"])["dur"] if evs else 0.0
    if not isinstance(pt, (int, float)) or isinstance(pt, bool):
        return 0.0
    return round(min(max(0.0, float(pt)), float(maqueta.get("duracion_s") or 0) - 0.05), 2)


PORTADAS = {"9:16": "portada.png", "4:5": "portada_4x5.png"}   # m614: la del 4:5 es la miniatura del feed (Instagram, Facebook)
ACERCAR_PORTADA = (0.5, 1.0)   # m599: `guion.portada_encuadre.acercar`: la distancia de la cámara en la portada, × esto


def maqueta_portada(trabajo, maqueta, t, acercar=None):
    """m599 · la copia de la maqueta que dibuja la portada (con oficio ≥ 2; la de un trabajo anterior sale como siempre):
    sin subtítulos, con la zona PROPIA de cada formato (maqueta3d.zona_portada: la fila y el pie abajo, el sujeto en el
    centro del hueco entre el titular de la portada y la fila) y, si el guion declara `portada_encuadre: {acercar: k}`
    (0.5–1), la cámara del tramo de la portada k veces más cerca. Solo la portada: el video no cambia."""
    m = copy.deepcopy(maqueta)
    m["capa"] = dict(m["capa"], palabras=[])   # la portada va limpia: sin el subtítulo de la primera palabra
    if M3.oficio(m) < 2:
        return m
    tits = [o for o in (m["capa"].get("titulares") or []) if isinstance(o, dict)]
    tit = next((o for o in tits if o.get("t", 0) <= t + 1e-6 < o.get("hasta", 1e9)), tits[0] if tits else None)
    m["portada"] = {f: M3.zona_portada(f, tit) for f in AMBOS}
    ruta = os.path.join(trabajo, "guion.json")
    k = acercar if acercar is not None else ((leer(ruta).get("portada_encuadre") or {}) if os.path.exists(ruta) else {}).get("acercar")
    if isinstance(k, (int, float)) and not isinstance(k, bool) and ACERCAR_PORTADA[0] <= k < ACERCAR_PORTADA[1]:
        trs = m.get("tramos") or [m]
        tr = next((x for x in trs if x.get("desde", 0) <= t + 1e-6 < x.get("hasta", 1e9)), trs[0])
        for c in tr.get("camara") or []:
            for campo in ("dist_km", "dist_m"):
                if isinstance(c.get(campo), (int, float)):
                    c[campo] = round(c[campo] * k, 4)
    return m


def portada(trabajo, fmts=("9:16", "4:5")):
    """salida/portada.png (9:16) y salida/portada_4x5.png (4:5, m614): el cuadro cero del video (por contrato ya trae el
    titular y el evento del gancho, M3D9), sin subtítulos, dibujado por el motor (`maqueta3d.py cuadro`). La 9:16 es el
    mismo archivo que entregan los demás flujos y el que caption.md pide como miniatura. Los dos formatos se dibujan a la
    vez, cada uno en su carpeta (portada/, portada_4x5/). → 0 ok."""
    maqueta = leer(os.path.join(trabajo, "maqueta.json"))
    t = portada_t(trabajo, maqueta)
    maqueta = maqueta_portada(trabajo, maqueta, t)   # m599: sin subtítulos y, con oficio ≥ 2, compuesta para sí misma
    carpetas = {f: os.path.join(trabajo, "portada" + SUFIJO_FORMATO[f]) for f in fmts}
    for f in fmts:
        escribir(os.path.join(carpetas[f], "maqueta.json"), maqueta)
    if en_paralelo([orden_cuadros(os.path.join(carpetas[f], "maqueta.json"), [t], carpetas[f], f, hoja=False) for f in fmts]):
        return falla("la portada no se dibujó (maqueta3d.py cuadro --t %.2f)" % t)
    for f in fmts:
        png = os.path.join(carpetas[f], "%s_t%07.3f.png" % (FORMATOS[f][0], t))
        if not os.path.exists(png):
            return falla("la portada no se dibujó: falta %s" % rel(png))
        dst = os.path.join(trabajo, "salida", PORTADAS[f])
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(png, dst)
        print("portada: el cuadro cero en %s, sin subtítulos → %s" % (f, rel(dst)))
    return 0


ACERCAR_PRUEBA = (0.85, 0.7, 0.6, 0.5)   # m599: las distancias que prueba el aviso de la portada vacía, de menos a más cerca


def vacia_portada(m, t, formato):
    """m599: la parte de la franja de abajo de la portada que cae en suelo sin nada (maqueta_escena.portada_vacia), con la
    maqueta de la portada (`maqueta_portada`) en el tramo del segundo t."""
    import maqueta_encuadre as EN
    partes = EN.partes(M3, m)
    info, sub = next(((i, s_) for i, s_ in partes if i["desde"] <= t + 1e-6 < i["hasta"]), partes[0])
    R = M3.resolver(sub, formato, [])
    return M3.ESC.portada_vacia(M3, R, t - info["off"])


def pistas_portada(trabajo, maqueta):
    """m599 · AVISO «media portada vacía» (solo con oficio ≥ 2: la portada de un trabajo anterior no se recompone): con la
    zona propia de la portada, la franja de abajo cae en suelo sin nada en más de PORTADA_VACIA["aviso"] del cuadro. Dice la
    medida de cada formato y, si acercar la cámara de la portada lo arregla en los dos, el `aplicar` listo."""
    if M3.oficio(maqueta) < 2:
        return []
    try:
        t = portada_t(trabajo, maqueta)
        tope = M3.ESC.PORTADA_VACIA["aviso"]
        med = {f: vacia_portada(maqueta_portada(trabajo, maqueta, t), t, f) for f in AMBOS}
        if max(med.values()) <= tope:
            return []
        k0 = ((leer(os.path.join(trabajo, "guion.json")).get("portada_encuadre") or {}).get("acercar") or 1.0)
        arreglo = None
        for k in ACERCAR_PRUEBA:
            if k >= k0 - 1e-9:
                continue
            m2 = {f: vacia_portada(maqueta_portada(trabajo, maqueta, t, acercar=k), t, f) for f in AMBOS}
            if max(m2.values()) <= tope:
                arreglo = (k, m2)
                break
    except (M3.Falla, KeyError, TypeError, ValueError, StopIteration):
        return []
    txt = "PORTADA media portada vacía: en la portada (t = %.2f s) la franja de abajo cae en suelo sin nada en %s (se avisa desde %d %%)" % (
        t, " y ".join("%d %% en %s" % (round(100 * v), f) for f, v in med.items()), round(100 * tope))
    if arreglo:
        return [txt + ": con la cámara de la portada %g veces más cerca queda en %s → python3 scripts/video3d.py aplicar %s --elemento portada_encuadre "
                "--set acercar=%g --por \"m599 portada vacía\" (solo cambia la portada; míralo con `video3d.py portada`)"
                % (arreglo[0], " y ".join("%d %%" % round(100 * v) for v in arreglo[1].values()), rel(trabajo), arreglo[0])]
    return [txt + ": acercarla no basta; que la cámara del gancho mire más abajo o más cerca del sujeto (`video3d.py encuadre %s --escena 1 --clave 0 "
            "--ver <sujeto> --tam lleno`) o elige otro `portada_t`" % rel(trabajo)]


def cmd_portada(a):
    return portada(os.path.abspath(a.trabajo), formatos(a) if getattr(a, "formato", None) else ("9:16", "4:5"))


def cmd_montar(a):
    """La pista: la voz en su segundo, la música del tema con ducking y los efectos de la maqueta, a −14 LUFS (V8). La
    mezcla es la de los videos de mesa (youtube.mezclar_voz + youtube.pista_final: mismos fundidos, las tres tomas de cada
    efecto y el limitador) y el .srt, el de video.texto_srt."""
    import youtube as YT
    trabajo = os.path.abspath(a.trabajo)
    st, T = estado(trabajo), leer(os.path.join(trabajo, "tiempos.json"))
    maqueta = leer(os.path.join(trabajo, "maqueta.json"))
    segs, sal = os.path.join(trabajo, "segs"), os.path.join(trabajo, "salida")
    os.makedirs(segs, exist_ok=True)
    os.makedirs(sal, exist_ok=True)
    fallas = []
    maestro = os.path.join(segs, "mezcla_final.wav")
    import anuncio as AN
    an = AN.de_3d(st, maqueta)   # la pausa de anuncio: se empalma aquí, sobre el render de la historia
    efectos = efectos_de(trabajo, maqueta)
    if an:
        T, maqueta, efectos = AN.correr_3d(T, maqueta, efectos, an)
    for f in formatos(a):
        carpeta, nombre, lados = FORMATOS[f]
        mudo = os.path.join(trabajo, "render3d", carpeta, "video.mp4")
        if not os.path.exists(mudo):
            return falla("falta %s: corre render --formato %s" % (rel(mudo), f))
        if an:
            try:
                mudo = AN.empalme_3d(trabajo, f, an, st)
            except (RuntimeError, ValueError, OSError) as ex:
                return falla("el anuncio no se pudo empalmar en %s: %s" % (f, ex))
        D = VD.ffprobe_dur(mudo)
        if abs(D - T["total_s"]) > 2.0 / FPS + 0.01:
            fallas.append("V8 %s dura %.2f s y la voz %.2f s: vuelve a renderizar tras tiempos" % (f, D, T["total_s"]))
        if not os.path.exists(maestro) or f == formatos(argparse.Namespace(trabajo=trabajo, formato="ambos"))[0]:
            # 1. la voz, cada escena en su segundo
            voz = YT.mezclar_voz(trabajo, {"escenas": [{"n": e["n"]} for e in T["escenas"]]}, [e["off"] for e in T["escenas"]], D, segs)
            # 2. música del tema, en bucle
            pista = next(p for p in leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"] if p["id"] == st["musica"])
            fondo = os.path.join(segs, "musica.wav")
            VD.musica_bucle(os.path.join(RAIZ, "design", "musica", pista["archivo"]), D, fondo)
            # 3. los efectos que la maqueta declara en sus eventos y 4. la mezcla con ducking a −14 LUFS (dos pasadas de
            #    loudnorm; limitador si el pico se pasa) → segs/mezcla_final.wav
            cama = env = None
            if M3.oficio(maqueta) >= 2:
                # m608, m609 (oficio ≥ 2): la cama de ambiente de cada mundo bajo la voz y la música con forma (respiro antes
                # del gancho y del clímax, subida en el cierre). Con oficio 1, la mezcla de siempre, byte a byte
                import sonido3d as SO
                camas = SO.camas_de(maqueta)
                cama = SO.pista_cama(camas, D, (T["escenas"][0]["off"] + T["escenas"][0]["dur"]) if T.get("escenas") else None, segs, VD.ff)
                env = SO.envolvente(SO.momentos(maqueta, T), D)
                print("sonido del mundo: %s" % (", ".join("%s %.1f–%.1f s" % (c["id"], c["desde"], c["hasta"]) for c in camas if c["id"]) or "sin camas"))
            maestro, _, n_efectos = YT.pista_final(voz, fondo, efectos, D, segs, cama=cama, musica_env=env)
            print("audio: %d voces · música %s · %d efectos" % (len(T["escenas"]), st["musica"], n_efectos))
        video = os.path.join(sal, nombre)

        def muxear():
            VD.ff("-i", mudo, "-i", maestro, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                  "-shortest", "-movflags", "+faststart", video)
        muxear()
        pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height", "-of", "json", video],
                                       capture_output=True, text=True).stdout)["streams"]
        v = next((s for s in pr if s["codec_type"] == "video"), {})
        if (v.get("width"), v.get("height")) != lados:
            fallas.append("V8 %s mide %sx%s (se espera %d×%d)" % (f, v.get("width"), v.get("height"), *lados))
        mf = VD.medir(video)
        if mf["input_tp"] > VD.TP_MAX:
            # m294: la mezcla queda en −1.5 dBTP en WAV, pero el AAC puede pasar el pico (volcanes-en-fila: +1.44 dBTP).
            # Como video.py: la pista se rehace con limitador (≈ −2 dBFS de muestra) y se vuelve a muxear; el 4:5 la reusa
            print("AVISO V8 %s pico %.1f dBTP tras el AAC: se rehace la mezcla con limitador" % (f, mf["input_tp"]))
            lim = os.path.join(segs, "mezcla_final_lim.wav")
            VD.ff("-i", maestro, "-af", "alimiter=limit=0.79:level=false", "-ar", "48000", lim)
            os.replace(lim, maestro)
            muxear()
            mf = VD.medir(video)
        if abs(mf["input_i"] - VD.LUFS) > VD.LUFS_TOL or mf["input_tp"] > VD.TP_MAX:
            fallas.append("V8 %s sonoridad %.1f LUFS / %.1f dBTP (se espera %.0f ±%.1f, ≤ %.0f)" % (f, mf["input_i"], mf["input_tp"], VD.LUFS, VD.LUFS_TOL, VD.TP_MAX))
        print("video %s %.1f s · %.1f LUFS · %.1f dBTP → %s" % (f, VD.ffprobe_dur(video), mf["input_i"], mf["input_tp"], rel(video)))
    with open(os.path.join(sal, "subtitulos.srt"), "w", encoding="utf-8") as fh:
        fh.write(VD.texto_srt(*escenas_srt(maqueta, T)))
    if not a.sin_portada and not EN3.es(st) and portada(trabajo, formatos(a)):   # m614: la portada de cada formato que se monta
        fallas.append("la portada (%s) no se dibujó: video3d.py portada %s" % (", ".join("salida/" + PORTADAS[f] for f in formatos(a)), rel(trabajo)))
    for x in fallas:
        print("FALLA", x)
    return 1 if fallas else 0


RE_RUTA_SESION = re.compile(r"^sesiones/(?!_fixture)[^\s\"]+\.\w{2,8}$")   # .json, .geojson, .png…


def nombre_en_entrega(ruta):
    """m823 · el nombre con que un archivo de sesiones/ queda en <entrega>/archivos/ (la sesión va en el nombre)."""
    return re.sub(r"[^\w.-]+", "_", "_".join(ruta.split("/")[1:]))


def entrega_autocontenida(obj, destino):
    """m823 · copia a <destino>/archivos/ cada archivo de sesiones/ que `obj` (una maqueta o un guion) nombre y devuelve
    (el objeto con esas rutas reescritas hacia la entrega, [las rutas nuevas]). Lo que ya no existe se deja como está (el
    gate de la prueba entregados_estables.py git lo dirá)."""
    copiados = []

    def paso(o):
        if isinstance(o, dict):
            return {k: paso(v) for k, v in o.items()}
        if isinstance(o, list):
            return [paso(v) for v in o]
        if isinstance(o, str) and RE_RUTA_SESION.match(o) and os.path.isfile(os.path.join(RAIZ, o)):
            dst = os.path.join(destino, "archivos", nombre_en_entrega(o))
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(os.path.join(RAIZ, o)):
                shutil.copyfile(os.path.join(RAIZ, o), dst)
            if os.path.abspath(dst).startswith(RAIZ + os.sep):
                nueva = rel(dst)
                if nueva not in copiados:
                    copiados.append(nueva)
                return nueva
            return o
        return o
    return paso(obj), copiados


def cmd_entregar(a):
    trabajo = os.path.abspath(a.trabajo)
    st, g = estado(trabajo), leer(os.path.join(trabajo, "guion.json"))
    if EN3.es(st):
        return falla("es un video de cliente: no va a videos3d/ ni a la memoria de las redes; se entrega con encargo.py revision y final (/videos-comprados)")
    sal = os.path.join(trabajo, "salida")
    if not os.path.exists(os.path.join(sal, "video.mp4")):
        return falla("falta salida/video.mp4: corre montar")
    if not leer(os.path.join(trabajo, "tiempos.json")).get("real"):
        return falla("el video se montó con tiempos estimados: corre tiempos, render y montar con la voz real")
    cred = os.path.join(trabajo, "audio", "creditos.json")
    if not (os.path.exists(cred) and leer(cred).get("total")) and not a.salida:
        return falla("sin créditos de voz (voz falsa): una maqueta de prueba no se entrega; para verla usa --salida DIR")
    # un video sale en 9:16 y 4:5, con su caption por plataforma y su portada: lo que falte es una falla, no un hueco
    faltan = revisar_caption(g, st)
    if not os.path.exists(os.path.join(sal, "video_4x5.mp4")) and not a.sin_4x5:
        faltan.append("falta salida/video_4x5.mp4 (el 4:5 del feed): corre render y montar con --formato 4:5 (o entrega solo el "
                      "9:16 con --sin-4x5)")
    if not os.path.exists(os.path.join(sal, "portada.png")):
        faltan.append("falta salida/portada.png: corre montar (o video3d.py portada %s)" % rel(trabajo))
    if not os.path.exists(os.path.join(sal, "subtitulos.srt")):
        faltan.append("falta salida/subtitulos.srt: corre montar")
    # m614: el 4:5 lleva su portada (la miniatura del feed). Gate fechado: FALLA en los TRABAJOS preparados desde
    # OFICIO_DESDE; en los anteriores (su `montar` solo dibujaba la 9:16) es un AVISO y se entrega igual
    if os.path.exists(os.path.join(sal, "video_4x5.mp4")) and not os.path.exists(os.path.join(sal, PORTADAS["4:5"])):
        msg = "falta salida/%s (la portada del 4:5): python3 scripts/video3d.py portada %s --formato 4:5" % (PORTADAS["4:5"], rel(trabajo))
        if str(st.get("fecha") or "") >= OFICIO_DESDE:
            faltan.append(msg)
        else:
            print("AVISO", msg)
    if faltan:
        for x in faltan:
            print("FALLA", x)
        return 1
    # la carpeta lleva la fecha de la ENTREGA (m257); si el video ya se entregó, se vuelve a entregar en su carpeta
    base3d = os.path.join(RAIZ, "videos3d")
    previas = sorted(d for d in (os.listdir(base3d) if os.path.isdir(base3d) else []) if re.fullmatch(r"\d{4}-\d{2}-\d{2}-" + re.escape(st["slug"]), d))
    fecha_entrega = previas[-1][:10] if previas else datetime.date.today().isoformat()
    destino = os.path.abspath(a.salida or os.path.join(base3d, "%s-%s" % (fecha_entrega, st["slug"])))
    os.makedirs(destino, exist_ok=True)
    for f in ("video.mp4", "video_4x5.mp4", "subtitulos.srt", "portada.png", PORTADAS["4:5"]):
        if os.path.exists(os.path.join(sal, f)):
            shutil.copyfile(os.path.join(sal, f), os.path.join(destino, f))
    shutil.copyfile(os.path.join(trabajo, "tiempos.json"), os.path.join(destino, "tiempos.json"))   # los cortes reales por escena (metricas.py alinear)
    # m823: una entrega se basta sola. Lo que la maqueta nombre en sesiones/ (fuera de git: se pierde al podar intermedios o
    # en otra máquina) se copia a <entrega>/archivos/ y la ruta se reescribe en la maqueta y en el guion ENTREGADOS
    m_ent, copiados = entrega_autocontenida(leer(os.path.join(trabajo, "maqueta.json")), destino)
    escribir(os.path.join(destino, "maqueta.json"), m_ent)
    g_ent = entrega_autocontenida(g, destino)[0] if copiados else g
    for x in copiados:
        print("copiado a la entrega: %s" % x)
    # m593: la huella del motor y de los módulos con que se entrega (si cambiaron desde la del TRABAJO, se dice)
    import maqueta_huella as HU
    for x in ([] if os.environ.get("HUELLA_DICHA") else HU.avisos(trabajo)):
        print(x)
    HU.escribir(os.path.join(destino, HU.ARCHIVO), HU.huella(leer(os.path.join(trabajo, "maqueta.json")), "entrega"))
    estilos = {e["id"]: e for e in leer(ESTILOS)["estilos"]} if os.path.exists(ESTILOS) else {}
    nx_extra = {}
    if st.get("modo") == "express":   # /noticia-express: el hecho, su hora y el reloj de la corrida viajan con la entrega
        import express as NX
        if NX.evento(trabajo).get("en_obra") and not a.salida:
            return falla("NX8 este TRABAJO está haciendo una plantilla (`evento.en_obra`): admítela primero (python3 scripts/express.py admitir "
                         "<nombre> --desde %s --aprobada, cuando el usuario apruebe su hoja)" % rel(trabajo))
        NX.cmd_reloj(argparse.Namespace(trabajo=trabajo, fin=True))
        ev = NX.evento(trabajo)
        escribir(os.path.join(destino, "evento.json"), ev)
        cortes = sorted(x["corte"] for x in NX.items(trabajo).values() if x.get("preliminar") and NX.hora(x.get("corte")))
        nx_extra = {"evento": {"tipo": ev.get("tipo"), "que": ev.get("que"), "cuando": ev.get("cuando"), "donde": (ev.get("donde") or {}).get("nombre"),
                               "corte": cortes[-1] if cortes else None, "minutos": ev.get("minutos"), "a_medida": bool(ev.get("a_medida"))}}
    escribir(os.path.join(destino, "guion.json"), dict(g_ent, **{
        "tipo": "video3d", "id": "video3d-" + st["slug"], "slug": st["slug"], "tema": st["tema"], "fecha": fecha_entrega,
        "paleta": st["paleta"], "musica": st["musica"], "desde": st.get("desde"), "modo": st.get("modo"),
        **({"serie": serie_de(st)} if serie_de(st) else {}), **nx_extra,
        "motor": (estilos.get((g.get("estilo") or {}).get("id")) or {}).get("motor"),
        "duracion_s": round(leer(os.path.join(trabajo, "tiempos.json"))["total_s"], 1),
        "creditos_voz": leer(cred)["total"] if os.path.exists(cred) else None}))
    _, por_id = cifras_ok(trabajo)
    usadas = [c.get("cifra") for e in escenas_de(g) for c in e.get("cifras") or []] + list(g.get("cifras_voz") or [])
    lineas = ["# Fuentes · %s" % st["tema"], ""]
    if (nx_extra.get("evento") or {}).get("corte"):
        lineas += ["Datos preliminares a las %s (hora de Guatemala): pueden cambiar." % nx_extra["evento"]["corte"].replace("T", " · "), ""]
    for i in dict.fromkeys(x for x in usadas if x in por_id):
        c = por_id[i]
        lineas += ["- **%s %s** · %s · %s%s" % (c.get("valor_final", c.get("valor")), c.get("unidad", ""), c.get("concepto", ""), c.get("url", ""),
                                            "\n  > %s" % c["cita"] if c.get("cita") else "")]
    # m248: los hechos sin número que la voz afirma (una opinión atribuida, lo que hace una institución, un lugar): los
    # ids de `guion.hechos_voz`, con su fuente y su cita, como las cifras
    hv = verificados(trabajo)
    ids_h = list(g.get("hechos_voz") or []) + [i for e in escenas_de(g) for i in (e.get("hechos") if isinstance(e.get("hechos"), list) else [])]
    hechos = [hv[i] for i in dict.fromkeys(ids_h) if i in hv]
    if hechos:
        lineas += ["", "## Hechos que dice la voz", ""]
        for h in hechos:
            fs = [f for f in h.get("fuentes") or h.get("evidencia") or [] if isinstance(f, dict) and f.get("url") and not no_cuenta(f)] or \
                 ([{"url": h["url"], "cita": h.get("cita")}] if h.get("url") else [])
            f0 = fs[0] if fs else {}
            lineas += ["- **%s** · %s%s" % (h.get("texto") or h.get("concepto") or h["id"], f0.get("url", ""),
                                            "\n  > %s" % f0["cita"] if f0.get("cita") else "")]
    pie = leer(os.path.join(trabajo, "maqueta.json"))["capa"].get("pie")
    lineas += ["", "Geodatos: %s" % pie] if pie else []
    with open(os.path.join(destino, "fuentes.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lineas) + "\n")
    redes = " · ".join("%s %s" % (r["nombre"], r["handle"]) for r in VD.REDES)
    VD.escribir_caption(os.path.join(destino, "caption.md"), g["caption"], redes, VD.ffprobe_dur(os.path.join(sal, "video.mp4")),
                        clave=g.get("palabra_clave"), plataformas=VD.plataformas_de(st))
    with open(os.path.join(os.path.dirname(destino), ".gitignore"), "w") as fh:
        fh.write("*.mp4\n")
    st["estado"], st["ruta"] = "listo", rel(destino)
    escribir(os.path.join(trabajo, "video3d.json"), st)
    print("→ %s" % rel(destino))
    if not a.salida and not getattr(a, "conservar_intermedios", False):
        podar_render(trabajo)
    print("registra: python3 scripts/memoria.py --video3d %s" % rel(destino))
    return 0


def podar_render(trabajo):
    """m579, m576 · al ENTREGAR, los `render3d/<formato>/proyecto/` (los proyectos de los tramos, la placa encadenada y el
    proyecto de la capa) y `render3d/<formato>/tramos/` (la caché de tramos ya grabados) de ESTE trabajo se borran:
    0.1–2.7 GB por video, que solo sirven mientras el video se retoca (un `render` no vuelve a grabar lo que no cambió).
    Se quedan render3d/<formato>/video.mp4 (lo usan `montar` y /inyectar-anuncio), render.log y efectos.json.
    Qué es un intermedio lo dice podar_intermedios.intermedios_3d (el mismo criterio de `make podar-intermedios`, que es el
    que limpia los trabajos entregados ANTES de esta regla, cuando el usuario lo decide). → bytes liberados."""
    import podar_intermedios as PI
    libres, hechos = 0, []
    for p in PI.intermedios_3d(trabajo):
        b = PI.tamano(p)
        try:
            shutil.rmtree(p)
        except OSError as ex:
            print("AVISO no se pudo borrar %s: %s" % (rel(p), ex))
            continue
        libres += b
        hechos.append(os.path.relpath(p, trabajo))
    if hechos:
        print("intermedios del render borrados (%s): %s · quedan render3d/<formato>/video.mp4 y render.log (`entregar --conservar-intermedios` no los borra)"
              % (PI.legible(libres), ", ".join(hechos)))
    return libres


CLASES_APLICAR = ("camara", "eventos", "marcas", "cifras", "anotaciones", "titular")
CLASES_AGREGAR = ("camara", "eventos", "marcas", "cifras", "anotaciones")   # m514: lo que `aplicar --agregar` puede crear


def valor_de(texto):
    """--set CLAVE=VALOR: el VALOR como JSON si se puede (2.0, true, [1, 2], {"a": 1}); si no, texto."""
    try:
        return json.loads(texto)
    except ValueError:
        return texto


def gates_aplicar(pasos, con_voz):
    """Los gates de `aplicar`: cada paso (guion --check y, con voz real, tiempos) → (el paso que falla o None, sus líneas
    FALLA/ERROR). Con voz real, los gates M3D que valen son los de `tiempos` (los segundos reales); los de `guion --check`
    miden con los estimados y pueden rechazar un ajuste que con la voz real pasa (avenida-reforma, 2026-11-17)."""
    for paso in pasos:
        r = subprocess.run([sys.executable, os.path.abspath(__file__)] + paso, cwd=RAIZ, capture_output=True, text=True,
                           env=dict(os.environ, V3D_SIN_MARGEN="1"))   # el margen de voz no se repite en cada intento de `aplicar`
        fallas = [l.strip() for l in (r.stdout + r.stderr).splitlines() if re.search(r"\b(FALLA|ERROR)\b", l)]
        if r.returncode and con_voz and paso[0] == "guion" and fallas and all(re.search(r"FALLA M3D\d+|maqueta\.json: \d+ falla", l) for l in fallas):
            continue
        if r.returncode:
            return paso, fallas
    return None, []


SUGERIR = (("azimut", 0, range(-60, 61, 10), (-180, 180)), ("elevacion", 45, range(-25, 26, 5), (5, 89)))


def rangos(vals, paso):
    """[10, 20, 30, 50] → «10…30, 50»."""
    out, ini = [], None
    for i, v in enumerate(vals):
        ini = v if ini is None else ini
        if i + 1 == len(vals) or vals[i + 1] - v > paso:
            out.append("%g" % v if ini == v else "%g…%g" % (ini, v))
            ini = None
    return ", ".join(out)


def sugerir_camara(ruta, original, escena, idx, pasos, con_voz):
    """m381: una clave de cámara con varias marcas casi siempre choca con M3D4–M3D6. Prueba la clave con otros azimuts
    (±60° de 10 en 10) y otras elevaciones (±25° de 5 en 5), una a la vez y sin el ajuste que falló, y dice qué valores
    pasan los gates; deja guion.json como estaba."""
    print("sugerir: probando la clave camara:%d de la escena %d (≈ %d corridas de los gates)…" % (idx, escena, sum(len(d) for _, _, d, _ in SUGERIR)))
    for clave, defecto, deltas, (lo, hi) in SUGERIR:
        g = json.loads(original)
        cam = next(e for e in g["escenas"] if e.get("n") == escena)["camara"][idx]
        base = cam.get(clave, defecto)
        pasan = []
        for d in deltas:
            v = base + d
            if not lo <= v <= hi:
                continue
            cam[clave] = v
            escribir(ruta, g)
            if not gates_aplicar(pasos, con_voz)[0]:
                pasan.append(v)
        print("sugerir · %s (hoy %g): %s" % (clave, base, rangos(pasan, deltas.step) if pasan else "ningún valor de %g a %g pasa solo: prueba mover también la ventana de las marcas" % (base + deltas[0], base + deltas[-1])))
    with open(ruta, "w", encoding="utf-8") as f:
        f.write(original)


SUGERIR_ALTO = (20, 60, 110, 150, 190, 230, 260, 300)   # px sobre el ancla; 110 es el de siempre
SUGERIR_DURA = (2.0, 2.5, 3.0, 4.0)


def sugerir_marca(ruta, original, escena, idx, pasos, con_voz):
    """m471: una marca que se pisa con otra (M3D4) se arregla casi siempre con otro `alto`, pero el valor que sirve no se
    adivina (190 empeoró; pasó 20). Prueba cada `alto` y, si ninguno pasa, cada `dura` de su ventana, uno a la vez y sin
    el ajuste que falló; dice cuáles pasan los gates en 9:16 y 4:5 y deja guion.json como estaba."""
    print("sugerir: probando la marca marcas:%d de la escena %d (≈ %d corridas de los gates)…" % (idx, escena, len(SUGERIR_ALTO) + len(SUGERIR_DURA)))

    def probar(clave, valores, quita=()):
        pasan = []
        for v in valores:
            g = json.loads(original)
            mk = next(e for e in g["escenas"] if e.get("n") == escena)["marcas"][idx]
            if mk.get(clave, 110 if clave == "alto" else None) == v:
                continue
            for k in quita:
                mk.pop(k, None)
            mk[clave] = v
            escribir(ruta, g)
            if not gates_aplicar(pasos, con_voz)[0]:
                pasan.append(v)
        return pasan
    base = json.loads(original)
    hoy = next(e for e in base["escenas"] if e.get("n") == escena)["marcas"][idx]
    altos = probar("alto", SUGERIR_ALTO)
    print("sugerir · alto (hoy %s): %s" % (hoy.get("alto", 110), ", ".join("%g" % v for v in altos) if altos else "ningún `alto` pasa solo"))
    if not altos:
        duras = probar("dura", SUGERIR_DURA, quita=("hasta_dice", "hasta"))
        print("sugerir · dura (su ventana, desde su `dice`): %s" % (", ".join("%g s" % v for v in duras) if duras else
              "ninguna ventana corta pasa sola: la marca choca con el encuadre; mueve su `dice` o la clave de cámara (camara:I --sugerir)"))
    with open(ruta, "w", encoding="utf-8") as f:
        f.write(original)


CLAVES_ENCUADRE = ("mira", "azimut", "elevacion", "dist_km", "dist_m", "mira_lev_m", "mira_lev_km", "fov")


def aplicar_bucle(a, trabajo, ruta, original, g):
    """m460 · C3D10: el último cuadro vuelve a lo que abrió el gancho. Copia el encuadre de la PRIMERA clave de cámara del
    gancho en la ÚLTIMA del cierre y corre los gates; si pasan, se queda (con su rastro en guion.ajustes); si no, se
    deshace y lo dice. Solo vale si gancho y cierre están en el mismo mundo (un lugar de otro mundo no existe en este)."""
    esc = escenas_de(g)
    cierre = next((e for e in esc if e.get("tipo") == "cierre"), None)
    if not esc or not cierre or not (esc[0].get("camara") and cierre.get("camara")):
        return falla("--sugerir bucle: el gancho y el cierre llevan cada uno su clave de cámara")
    if mundo_de_escena(g, esc[0]) != mundo_de_escena(g, cierre):
        return falla("--sugerir bucle: el gancho abre en el mundo «%s» y el cierre está en «%s»: el bucle pide que el cierre vuelva a ese mundo "
                     "(C3D13 lo permite solo al cierre); eso es un cambio de guion, no de una clave" % (mundo_de_escena(g, esc[0]), mundo_de_escena(g, cierre)))
    c0, cf = esc[0]["camara"][0], cierre["camara"][-1]
    cam = {k: c0[k] for k in CLAVES_ENCUADRE if k in c0 and c0[k] != cf.get(k)}
    quita = [k for k in CLAVES_ENCUADRE if k in cf and k not in c0]
    if not cam and not quita:
        print("el cierre ya termina en el encuadre del gancho (%s): nada que aplicar" % c0.get("mira"))
        return 0
    antes = {k: cf.get(k) for k in list(cam) + quita}
    cf.update(cam)
    for k in quita:
        cf.pop(k, None)
    el = "camara:%d" % (len(cierre["camara"]) - 1)
    g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": cierre.get("n"), "elemento": el, "antes": antes,
                                        "cambios": cam, "quita": quita, "por": a.por or "C3D10: el cierre vuelve al encuadre del gancho"})
    escribir(ruta, g)
    ruta_t = os.path.join(trabajo, "tiempos.json")
    con_voz = os.path.exists(ruta_t) and bool(leer(ruta_t).get("real"))
    pasos = [["guion", trabajo, "--check"]] + ([["tiempos", trabajo]] if con_voz else [])
    paso, fallas = gates_aplicar(pasos, con_voz)
    if paso:
        print("\n".join(fallas)[:3000])
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        for p_ in pasos:
            subprocess.run([sys.executable, os.path.abspath(__file__)] + p_, cwd=RAIZ, capture_output=True)
        return falla("el encuadre del gancho no pasa los gates como último cuadro del cierre: deshecho. Prueba esa clave con "
                     "`aplicar --escena %s --elemento %s --set mira=%s --sugerir` (azimut y elevación que sí pasan)" % (cierre.get("n"), el, json.dumps(c0.get("mira"), ensure_ascii=False)))
    print("ajuste aplicado · escena %s · %s · el cierre termina en el encuadre del gancho (%s) · %s ok" % (cierre.get("n"), el, json.dumps(cam, ensure_ascii=False), " + ".join(p_[0] for p_ in pasos)))
    return 0


def aplicar_pieza(a, trabajo, ruta, original, g):
    """m542: `aplicar` no tocaba las piezas de un mundo (correr una clave del ciclón pidió un retoque del Workflow: 28 min y
    6 agentes). --elemento mundos.<mundo>.<pieza> (o mundo.<pieza> con un solo mundo) --set RUTA=VALOR, donde RUTA es un
    parámetro de la pieza o un camino dentro de él: `claves:2.t=31.5`, `claves:0.dice="tocó tierra"`, `tamano=1.2`.
    --quitar RUTA lo quita. Mismo rastro en guion.ajustes y mismo deshacer si los gates fallan."""
    partes = a.elemento.split(".")
    mundos = mundos_de(g)
    if partes[0] == "mundos" and len(partes) == 3:
        mid, pid = partes[1], partes[2]
    elif partes[0] == "mundo" and len(partes) == 2:
        mid, pid = ("principal" if "principal" in mundos else next(iter(mundos))), partes[1]
    else:
        return falla("--elemento de una pieza de mundo va mundos.<mundo>.<pieza> (o mundo.<pieza> con un solo mundo)")
    pz = next((p for p in (mundos.get(mid) or {}).get("piezas") or [] if p.get("id") == pid), None)
    if pz is None and getattr(a, "agregar", None) == "pieza":
        # una pieza NUEVA en un mundo (2026-12-09: la `ubicacion` en los momentos `pais` de videos ya grabados): se crea con
        # su id y la llenan los --set (tipo=… y sus parámetros); mismo rastro (antes: null) y mismo deshacer
        if mid not in mundos:
            return falla("el guion no tiene el mundo «%s» (hay: %s)" % (mid, ", ".join(mundos)))
        if not any(s.startswith("tipo=") for s in a.set or []):
            return falla("--agregar pieza va con --set tipo=<tipo del catálogo> y sus parámetros")
        pz = {"id": pid}
        mundos[mid].setdefault("piezas", []).append(pz)
        # la capa de divisiones pide su fuente en el pie (M3D7): se suma sola, como la pondría el director
        tipo_n = next((s.partition("=")[2].strip().strip('"') for s in a.set if s.startswith("tipo=")), "")
        if tipo_n in ("ubicacion", "mapadato") and "geoBoundaries" not in (g.get("pie") or ""):
            pie = (g.get("pie") or "").strip().replace("Mapzen Terrain Tiles", "Mapzen")
            if "Frontera: Natural Earth" in pie:   # cabe en dos renglones (≈ 132): las dos fronteras en una sola fuente
                largo = pie.replace("Frontera: Natural Earth", "Fronteras: Natural Earth y geoBoundaries")
            else:
                largo = (pie + " · Departamentos: geoBoundaries").lstrip(" ·")
            if len(largo) > 132:
                # todavía no cabe: los geodatos en un solo tramo, «Mapas: Mapzen, Natural Earth, geoBoundaries y © OpenStreetMap»
                geo = ("mapzen", "natural earth", "openstreetmap", "gem", "geoboundaries")
                segs = [s.strip() for s in pie.split(" · ") if s.strip()]
                otros = [s for s in segs if not any(k in s.lower() for k in geo)]
                mapas = [(s.partition(":")[2].strip() if ":" in s else s) for s in segs if any(k in s.lower() for k in geo)]
                osm = [m for m in mapas if "openstreetmap" in m.lower()]
                mapas = [m for m in mapas if m not in osm] + ["geoBoundaries"]
                lista = ", ".join(mapas[:-1]) + (" y " if len(mapas) > 1 else "") + mapas[-1] if not osm else ", ".join(mapas) + " y " + osm[0]
                largo = " · ".join(otros + ["Mapas: " + lista])
            g["pie"] = largo
    if pz is None:
        return falla("el mundo «%s» no tiene la pieza «%s» (hay: %s)" % (mid, pid, ", ".join(p.get("id", "?") for p in (mundos.get(mid) or {}).get("piezas") or []) or "ninguna"))

    def llegar(camino):
        """«claves:2.t» → (el contenedor, la última clave)."""
        pasos = []
        for trozo in camino.split("."):
            nombre, dos, idx = trozo.partition(":")
            pasos.append(nombre)
            if dos:
                pasos.append(int(idx))
        o = pz
        for paso_ in pasos[:-1]:
            o = o[paso_]
        return o, pasos[-1]
    antes, cambios, quita = {}, {}, []
    try:
        for par in a.set or []:
            camino, igual, val = par.partition("=")
            if not igual or not camino.strip():
                return falla("--set va RUTA=VALOR («%s»)" % par)
            o, ult = llegar(camino.strip())
            antes[camino.strip()] = o[ult] if (isinstance(o, dict) and ult in o) or (isinstance(o, list) and isinstance(ult, int) and ult < len(o)) else None
            o[ult] = valor_de(val)
            cambios[camino.strip()] = o[ult]
        for camino in a.quitar or []:
            o, ult = llegar(camino.strip())
            antes[camino.strip()] = o[ult] if isinstance(o, dict) and ult in o else None
            if isinstance(o, dict):
                o.pop(ult, None)
            else:
                del o[ult]
            quita.append(camino.strip())
    except (KeyError, IndexError, ValueError, TypeError) as ex:
        return falla("la pieza «%s» no tiene ese camino (%s): va PARAMETRO, LISTA:I o LISTA:I.CAMPO" % (pid, ex))
    if not cambios and not quita:
        return falla("nada que aplicar: --set RUTA=VALOR o --quitar RUTA")
    g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": None, "elemento": a.elemento, "antes": antes,
                                        "cambios": cambios, "quita": quita, "por": a.por or ""})
    escribir(ruta, g)
    ruta_t = os.path.join(trabajo, "tiempos.json")
    con_voz = os.path.exists(ruta_t) and bool(leer(ruta_t).get("real"))
    pasos = [["guion", trabajo, "--check"]] + ([["tiempos", trabajo]] if con_voz else [])
    paso, fallas = gates_aplicar(pasos, con_voz)
    if paso:
        print("\n".join(fallas)[:3000])
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        for p_ in pasos:
            subprocess.run([sys.executable, os.path.abspath(__file__)] + p_, cwd=RAIZ, capture_output=True)
        return falla("`%s` falla con el ajuste: deshecho (guion.json como estaba)" % paso[0])
    print("ajuste aplicado · %s · %s%s · %s ok" % (a.elemento, json.dumps(cambios, ensure_ascii=False), " · quita %s" % ", ".join(quita) if quita else "",
                                              " + ".join(p_[0] for p_ in pasos)))
    return 0


CLAVES_ANCLA = ("dice", "hasta_dice", "velo_dice", "salto_hora")


def cambiar_frase(g, esc, viejo, nuevo):
    """Cambia la frase `viejo` por `nuevo` en la voz de la escena `esc` (su `texto` y su `final`), en `guion.narracion` y en
    toda ancla de esa escena que la cite (CLAVES_ANCLA), sin correr gates → (error | None, anclas tocadas, veces en la
    narración). Lo usan `aplicar --voz` (m531) y los lotes de `probar --cambios` / `aplicar --lote` (video3d_probar.py)."""
    donde = [k for k in ("texto", "final") if isinstance(esc.get(k), str) and viejo in esc[k]]
    if not donde:
        return "la escena %s no dice «%s» (va literal, como está en su `texto`)" % (esc.get("n"), viejo), [], 0
    if sum(esc[k].count(viejo) for k in donde) > 1:
        return "la escena %s dice «%s» más de una vez: da una frase más larga para que sea única" % (esc.get("n"), viejo), [], 0
    tocadas = []

    def anclas(o, ruta_o=""):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in CLAVES_ANCLA and isinstance(v, str) and VD._norm(viejo) in VD._norm(v):
                    o[k] = re.sub(re.escape(viejo), lambda _m: nuevo, v, flags=re.I) if re.search(re.escape(viejo), v, re.I) else nuevo
                    tocadas.append("%s%s" % (ruta_o, k))
                else:
                    anclas(v, "%s%s." % (ruta_o, k))
        elif isinstance(o, list):
            for i, v in enumerate(o):
                anclas(v, "%s%d." % (ruta_o[:-1] + ":" if ruta_o.endswith(".") else ruta_o, i))
    for k in donde:
        esc[k] = esc[k].replace(viejo, nuevo)
    anclas(esc)
    en_narracion = 0

    def narracion(o):
        nonlocal en_narracion
        if isinstance(o, str):
            en_narracion += o.count(viejo)
            return o.replace(viejo, nuevo)
        if isinstance(o, dict):
            return {k: narracion(v) for k, v in o.items()}
        if isinstance(o, list):
            return [narracion(v) for v in o]
        return o
    if g.get("narracion"):
        g["narracion"] = narracion(g["narracion"])
    return None, tocadas, en_narracion


def aplicar_voz(a, trabajo, ruta, original, g):
    """m531: una retoma (V23, una palabra que la voz traba) pide cambiar la FRASE, no solo regrabarla. Cambia `--cambia`
    por `--por-texto` en el texto de la escena --voz N, en `guion.narracion` y en toda ancla de esa escena que la cite
    (`dice`, `hasta_dice`, `velo_dice`, `salto_hora`, `cambios[].dice`); corre guion --check y, si falla, lo deshace.
    No corre `tiempos`: la voz grabada ya no dice eso; después va `voz --sueltas N` y `tiempos`."""
    viejo, nuevo = (a.cambia or "").strip(), (a.por_texto or "").strip()
    if not viejo or not nuevo:
        return falla("--voz N va con --cambia \"frase de hoy\" y --por-texto \"frase nueva\"")
    esc = next((e for e in g.get("escenas") or [] if isinstance(e, dict) and e.get("n") == a.voz), None)
    if not esc:
        return falla("el guion no tiene la escena %s" % a.voz)
    error, tocadas, en_narracion = cambiar_frase(g, esc, viejo, nuevo)
    if error:
        return falla(error)
    g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": a.voz, "elemento": "voz", "antes": {"frase": viejo},
                                        "cambios": {"frase": nuevo}, "anclas": tocadas, "quita": [], "por": a.por or ""})
    escribir(ruta, g)
    paso, fallas = gates_aplicar([["guion", trabajo, "--check"]], False)
    if paso:
        print("\n".join(fallas)[:3000])
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        subprocess.run([sys.executable, os.path.abspath(__file__), "guion", trabajo, "--check"], cwd=RAIZ, capture_output=True)
        return falla("`guion --check` falla con la frase nueva: deshecho (guion.json como estaba)")
    print("voz cambiada · escena %d · «%s» → «%s» · %d ancla(s)%s%s · guion --check ok" % (a.voz, viejo, nuevo, len(tocadas), " (%s)" % ", ".join(tocadas) if tocadas else "",
                                                                                 "" if en_narracion or not g.get("narracion") else " · AVISO: `narracion` no traía la frase literal"))
    print("sigue: python3 scripts/video3d.py voz %s --pendientes --sueltas --solo %d --plan  →  regrabar esa escena  →  python3 scripts/video3d.py tiempos %s" % (rel(trabajo), a.voz, rel(trabajo)))
    return 0


def renumerar_escenas(g, desde):
    """Corre una posición las referencias a escenas N ≥ `desde` (el `n` de cada escena, los `hasta: N` de sus elementos y
    `promesa.pago`) antes de insertar una escena en `desde`."""
    for e in g.get("escenas") or []:
        if isinstance(e.get("n"), int) and e["n"] >= desde:
            e["n"] += 1
        for clase in ("titular",) + CLASES_AGREGAR:
            for o in ([e.get(clase)] if isinstance(e.get(clase), dict) else e.get(clase) or []):
                if isinstance(o, dict) and isinstance(o.get("hasta"), int) and not isinstance(o.get("hasta"), bool) and o["hasta"] >= desde:
                    o["hasta"] += 1
    pr = g.get("promesa")
    if isinstance(pr, dict) and isinstance(pr.get("pago"), int) and pr["pago"] >= desde:
        pr["pago"] += 1


def aplicar_insertar(a, trabajo, ruta, original, g):
    """Una escena ENTERA nueva en un guion que ya tiene voz (el temario de una parte 1 de serie, S3D8; el espejo de
    `historia.py aplicar` con {"insertar": N}, m108): --insertar N --escena-json '{…}' --despues-de "frase literal de la
    narración". Corre las escenas N… una posición (sus `hasta` y `promesa.pago`), mete su texto en `guion.narracion` tras
    esa frase, corre guion --check (que rehace locucion.json) y, si pasa, corre también sus voces (VD.renumerar_audio: la
    secuencia que la escena parte va a audio/_previo/); si falla, deshace. Después: `voz --sueltas N` y `producir --desde tiempos`."""
    N = a.insertar
    try:
        nueva = json.loads(open(a.escena_json, encoding="utf-8").read() if os.path.exists(a.escena_json or "") else a.escena_json or "")
    except (OSError, ValueError) as ex:
        return falla("--escena-json: %s" % ex)
    escenas = g.get("escenas") or []
    if not isinstance(nueva, dict) or not (nueva.get("texto") or "").strip():
        return falla("--escena-json es la escena entera (un objeto con su `texto`, `tipo`, `acto`, `mundo`, `camara`…)")
    if not 2 <= N <= len(escenas):
        return falla("--insertar N: de 2 a %d (el gancho es la 1 y el cierre va al final)" % len(escenas))
    despues = (a.despues_de or "").strip()
    narr = g.get("narracion")
    if isinstance(narr, str):
        if not despues or narr.count(despues) != 1:
            return falla("--despues-de: una frase de `guion.narracion`, literal y única, tras la que va el texto de la escena nueva")
        g["narracion"] = narr.replace(despues, despues + " " + nueva["texto"].strip(), 1)
    a_, b_ = escenas[N - 2], escenas[N - 1]   # la que queda antes y la que queda después
    if "secuencia" not in nueva and a_.get("secuencia") is not None and a_.get("secuencia") == b_.get("secuencia"):
        nueva["secuencia"] = a_["secuencia"]   # V9: la escena nueva va dentro de la secuencia que parte
    renumerar_escenas(g, N)
    nueva["n"] = N
    escenas.insert(N - 1, nueva)
    g["escenas"] = escenas
    g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": N, "elemento": "insertar", "antes": None,
                                        "cambios": {"escena": nueva}, "quita": [], "por": a.por or ""})
    if getattr(a, "lote", None):   # lo que solo pasa junto con la escena nueva (el kicker del gancho que el sello reemplaza), ya con la numeración nueva
        try:
            err = PR.aplicar_cambios(sys.modules[__name__], g, PR.leer_cambios(sys.modules[__name__], trabajo, a.lote), a.por or "")
        except (OSError, ValueError) as ex:
            err = "--lote ilegible: %s" % ex
        if err:
            return falla(err)
    escribir(ruta, g)
    paso, fallas = gates_aplicar([["guion", trabajo, "--check"]], False)
    if paso:
        print("\n".join(fallas)[:3000])
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        subprocess.run([sys.executable, os.path.abspath(__file__), "guion", trabajo, "--check"], cwd=RAIZ, capture_output=True)
        return falla("`guion --check` falla con la escena nueva: deshecho (guion.json como estaba)")
    VD.renumerar_audio(trabajo, [N])
    print("escena %d insertada · las de después corren una posición (voces incluidas) · guion --check ok" % N)
    print("sigue: python3 scripts/video3d.py voz %s --pendientes --sueltas --solo %d --plan  →  grabar esa escena  →  python3 scripts/video3d.py producir %s --desde tiempos"
          % (rel(trabajo), N, rel(trabajo)))
    return 0


def quitar_de_narracion(narr, texto):
    """`guion.narracion` sin el texto de una escena que sale (literal y único, con el espacio que lo separa) → (narr, error)."""
    cuenta = [0]

    def contar(o):
        if isinstance(o, str):
            cuenta[0] += o.count(texto)
        elif isinstance(o, dict):
            for v in o.values():
                contar(v)
        elif isinstance(o, list):
            for v in o:
                contar(v)
    contar(narr)
    if cuenta[0] != 1:
        return narr, "su texto aparece %d veces en `guion.narracion` (tiene que ser una, literal)" % cuenta[0]

    def quitar(o):
        if isinstance(o, str):
            if texto not in o:
                return o
            return re.sub(r"\s{2,}", " ", o.replace(texto, "", 1)).strip()
        if isinstance(o, dict):
            return {k: quitar(v) for k, v in o.items()}
        if isinstance(o, list):
            return [quitar(v) for v in o]
        return o
    return quitar(narr), None


def renumerar_escenas_quitar(g, quitadas):
    """El espejo de `renumerar_escenas` para escenas que SALEN: el `n` de cada escena que se queda, los `hasta: N` de sus
    elementos y `promesa.pago` bajan tantas posiciones como escenas quitadas tienen antes. Un `hasta` que apuntaba a una
    escena quitada se queda en la anterior que sigue en el guion (a lo más, la suya)."""
    Q = set(quitadas)
    nuevo = lambda m: m - sum(1 for q in Q if q < m)  # noqa: E731
    for e in g.get("escenas") or []:
        if not isinstance(e.get("n"), int):
            continue
        n_nuevo = nuevo(e["n"])
        for clase in ("titular",) + CLASES_AGREGAR:
            for o in ([e.get(clase)] if isinstance(e.get(clase), dict) else e.get(clase) or []):
                h = o.get("hasta") if isinstance(o, dict) else None
                if not isinstance(h, int) or isinstance(h, bool):
                    continue
                while h in Q and h > e["n"]:
                    h -= 1
                o["hasta"] = nuevo(h)
        e["n"] = n_nuevo
    pr = g.get("promesa")
    if isinstance(pr, dict) and isinstance(pr.get("pago"), int) and not isinstance(pr.get("pago"), bool):
        pr["pago"] = nuevo(pr["pago"])


def aplicar_eliminar(a, trabajo, ruta, original, g):
    """Escenas ENTERAS que salen de un guion que ya tiene voz (acortar un video entregado sin regrabarlo; el espejo de
    --insertar): --eliminar N [--eliminar M …]. Quita su texto de `guion.narracion`, baja el `n` de las que siguen (sus
    `hasta` y `promesa.pago`) y sus voces (VD.quitar_audio: las de las quitadas van a audio/_quitadas/); corre guion
    --check (C3D9 mide con la voz real) y tiempos; si fallan, deshace todo. Un mundo que solo vivía en las escenas
    quitadas sale con ellas (C3D12). No salen el gancho, el cierre, el temario
    (S3D8) ni la escena de la promesa o de su pago. Después: `producir --desde tiempos` (0 créditos)."""
    escenas = g.get("escenas") or []
    Q = sorted(set(a.eliminar))
    por_n = {e.get("n"): e for e in escenas if isinstance(e, dict)}
    pr = g.get("promesa") if isinstance(g.get("promesa"), dict) else {}
    for n in Q:
        e = por_n.get(n)
        if not e:
            return falla("--eliminar %d: el guion no tiene esa escena" % n)
        if n == 1 or e.get("tipo") in ("gancho", "cierre") or n == len(escenas):
            return falla("--eliminar %d: el gancho y el cierre no salen (se eligen con el usuario)" % n)
        if e.get("temario_serie"):
            return falla("--eliminar %d: es el temario de la serie (S3D8), no sale" % n)
        if n == pr.get("pago") or (pr.get("dice") and pr["dice"] in (e.get("texto") or "")):
            return falla("--eliminar %d: lleva la promesa o su pago (P1–P6); muévelos antes con el Workflow" % n)
        if not (e.get("texto") or "").strip():
            return falla("--eliminar %d: la escena no tiene texto" % n)
    if a.escena is not None or a.elemento or a.set or a.quitar or getattr(a, "agregar", None) or getattr(a, "insertar", None) is not None:
        return falla("--eliminar quita escenas enteras: no va con --escena, --elemento, --set, --quitar, --agregar ni --insertar "
                     "(lo que solo pasa junto con el recorte va en --lote, con la numeración nueva)")
    quitadas = [por_n[n] for n in Q]
    narr = g.get("narracion")
    for e in quitadas:
        if narr:
            narr, error = quitar_de_narracion(narr, e["texto"].strip())
            if error:
                return falla("--eliminar %d: %s" % (e["n"], error))
    if narr:
        g["narracion"] = narr
    g["escenas"] = [e for e in escenas if not (isinstance(e, dict) and e.get("n") in Q)]
    renumerar_escenas_quitar(g, Q)
    hoy = datetime.date.today().isoformat()
    for e in quitadas:
        g.setdefault("ajustes", []).append({"fecha": hoy, "escena": e["n"], "elemento": "eliminar", "antes": {"escena": e},
                                            "cambios": {}, "quita": [], "por": a.por or ""})
    # C3D12: el mundo que solo vivía en las escenas quitadas sale con ellas (con rastro); uno que ya sobraba antes, no
    de = lambda es: {e.get("mundo") for e in es} | {cb.get("mundo") for e in es for cb in e.get("cambios") or []}  # noqa: E731
    if isinstance(g.get("mundos"), dict):
        for k in [k for k in g["mundos"] if k in de(quitadas) and k not in de(g["escenas"])]:
            g["ajustes"].append({"fecha": hoy, "escena": None, "elemento": "mundos.%s" % k, "antes": g["mundos"].pop(k),
                                 "cambios": {}, "quita": [], "borrado": True, "por": "sin escenas tras --eliminar"})
            print("el mundo «%s» se queda sin escenas: sale del guion (C3D12)" % k)
    if getattr(a, "lote", None):   # lo que solo pasa junto con el recorte (un ancla que el fundido alcanza, un caption), ya con la numeración nueva
        try:
            err = PR.aplicar_cambios(sys.modules[__name__], g, PR.leer_cambios(sys.modules[__name__], trabajo, a.lote), a.por or "")
        except (OSError, ValueError) as ex:
            err = "--lote ilegible: %s" % ex
        if err:
            return falla(err)
    # el deshacer restaura de una copia: `guion --check` no reescribe locucion.json cuando falla, y el guion de antes puede
    # fallar (C3D9: lo que se está acortando), así que volver a correr los gates no lo dejaba como estaba
    copias = {}
    for nombre in ("locucion.json", "tiempos.json", "maqueta.json", "modulos.json"):
        if os.path.exists(os.path.join(trabajo, nombre)):
            with open(os.path.join(trabajo, nombre), encoding="utf-8") as f:
                copias[nombre] = f.read()
    escribir(ruta, g)
    ruta_t = os.path.join(trabajo, "tiempos.json")
    con_voz = os.path.exists(ruta_t) and bool(leer(ruta_t).get("real"))
    deshacer_audio = VD.quitar_audio(trabajo, Q) if con_voz else (lambda: None)
    pasos = [["guion", trabajo, "--check"]] + ([["tiempos", trabajo]] if con_voz else [])
    paso, fallas = gates_aplicar(pasos, con_voz)
    if paso:
        print("\n".join(fallas)[:3000])
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        deshacer_audio()
        for nombre, texto in copias.items():
            with open(os.path.join(trabajo, nombre), "w", encoding="utf-8") as f:
                f.write(texto)
        return falla("`%s` falla sin las escenas %s: deshecho (guion.json, las voces, la locución y los tiempos como estaban)" % (paso[0], ", ".join(map(str, Q))))
    if con_voz:
        VD.quitar_secuencias(trabajo, Q)
    total = leer(ruta_t).get("total_s") if con_voz else None
    print("escenas %s eliminadas · las de después bajan (voces incluidas; las quitadas en audio/_quitadas/) · %s ok%s"
          % (", ".join(map(str, Q)), " + ".join(p_[0] for p_ in pasos), " · voz real %.1f s" % total if total else ""))
    print("sigue: python3 scripts/video3d.py producir %s --desde tiempos   (0 créditos: la voz es la misma)" % rel(trabajo))
    return 0


def aplicar_caption(a, trabajo, ruta, original, g):
    """m467: el texto de publicación se corrige sin pasar por el guion ni por la voz: --elemento caption --set tiktok="…"
    (una clave por plataforma; --quitar no vale: V5 pide las cuatro). Rastro en guion.ajustes; corre guion --check (que
    con la voz real no toca los tiempos, m487) y lo deshace si falla."""
    plataformas = [k for k, _ in VD.PLATAFORMAS]
    cam = {}
    for par in a.set or []:
        k, igual, val = par.partition("=")
        if not igual or k.strip() not in plataformas:
            return falla("--elemento caption va con --set PLATAFORMA=\"texto\" (%s); llegó «%s»" % (", ".join(plataformas), par[:60]))
        cam[k.strip()] = val   # texto tal cual (un caption que empieza por un número no es JSON)
    if not cam:
        return falla("nada que aplicar: --set tiktok=\"…\" (%s)" % ", ".join(plataformas))
    cap = g.get("caption") if isinstance(g.get("caption"), dict) else {}
    antes = {k: cap.get(k) for k in cam}
    cap.update(cam)
    g["caption"] = cap
    g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": None, "elemento": "caption", "antes": antes,
                                        "cambios": cam, "quita": [], "por": a.por or ""})
    escribir(ruta, g)
    paso, fallas = gates_aplicar([["guion", trabajo, "--check"]], False)
    if paso:
        print("\n".join(fallas)[:3000])
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        subprocess.run([sys.executable, os.path.abspath(__file__), "guion", trabajo, "--check"], cwd=RAIZ, capture_output=True)
        return falla("`guion --check` falla con ese caption: deshecho (guion.json como estaba)")
    print("ajuste aplicado · caption · %s · guion --check ok" % ", ".join(cam))
    return 0


def aplicar_invitacion(a, trabajo, ruta, original, g):
    """m808: la invitación del cierre de una parte de serie (SE9/S3D3: «Sígueme: en la segunda parte, …») se corrige con
    --elemento invitacion --set texto="…" sin reanudar el Workflow. Cambia `invitacion` en la escena de cierre y, si la
    narración la traía, también ahí; rastro en guion.ajustes; corre guion --check (S3D3 mide sus palabras; H37, lo no
    verificado) y lo deshace si falla. Con la voz ya grabada hay que regrabar el cierre (el gate lo dice)."""
    cam = dict(par.partition("=")[::2] for par in a.set or [])
    if set(cam) != {"texto"} or not cam["texto"].strip():
        return falla("--elemento invitacion va con --set texto=\"…\" (la oración entera de la invitación)")
    cierre = next((e for e in reversed(escenas_de(g)) if e.get("tipo") == "cierre"), None)
    if cierre is None or not (cierre.get("invitacion") or "").strip():
        return falla("el cierre de este guion no lleva `invitacion` (solo la parte de una serie que no es la última)")
    vieja, nueva = cierre["invitacion"].strip(), cam["texto"].strip()

    def narr(o):
        if isinstance(o, str):
            return o.replace(vieja, nueva)
        if isinstance(o, dict):
            return {k: narr(v) for k, v in o.items()}
        if isinstance(o, list):
            return [narr(v) for v in o]
        return o
    cierre["invitacion"] = nueva
    if g.get("narracion"):
        g["narracion"] = narr(g["narracion"])
    g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": cierre.get("n"), "elemento": "invitacion",
                                        "antes": {"texto": vieja}, "cambios": {"texto": nueva}, "quita": [], "por": a.por or ""})
    escribir(ruta, g)
    paso, fallas = gates_aplicar([["guion", trabajo, "--check"]], False)
    if paso:
        print("\n".join(fallas)[:3000])
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        subprocess.run([sys.executable, os.path.abspath(__file__), "guion", trabajo, "--check"], cwd=RAIZ, capture_output=True, env=dict(os.environ, V3D_SIN_MARGEN="1"))
        return falla("`guion --check` falla con esa invitación: deshecho (guion.json como estaba)")
    print("ajuste aplicado · invitación del cierre (escena %s) · guion --check ok%s" % (
        cierre.get("n"), " · la voz del cierre cambió: regrábala (`voz --sueltas %s`) y corre `tiempos`" % cierre.get("n")
        if os.path.exists(os.path.join(trabajo, "audio", "voz_%s.mp3" % cierre.get("n"))) else ""))
    return 0


def aplicar_velo(a, trabajo, ruta, original, g):
    """2026-12-15 · cierre con luz: el velo propio del cierre (`velo` en la escena de cierre, 0.4–0.9) con --elemento velo
    --set valor=0.45 (--quitar valor vuelve al del estilo). No toca la voz: rastro en guion.ajustes; corre guion --check
    (C3D10 lo mide con ese velo) y lo deshace si falla."""
    import maqueta3d as M3_
    cierre = next((e for e in reversed(escenas_de(g)) if e.get("tipo") == "cierre"), None)
    if cierre is None:
        return falla("este guion no tiene escena de cierre")
    antes = {"velo": cierre.get("velo")}
    if a.quitar:
        cierre.pop("velo", None)
    else:
        cam = dict(par.partition("=")[::2] for par in a.set or [])
        try:
            v = float(cam.get("valor", ""))
        except ValueError:
            return falla("--elemento velo va con --set valor=0.45 (de %.2f a %.2f) o --quitar valor" % M3_.VELO_CIERRE)
        if set(cam) != {"valor"} or not M3_.VELO_CIERRE[0] <= v <= M3_.VELO_CIERRE[1]:
            return falla("--elemento velo va con --set valor=0.45 (de %.2f a %.2f) o --quitar valor" % M3_.VELO_CIERRE)
        cierre["velo"] = v
    g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": cierre.get("n"), "elemento": "velo",
                                        "antes": antes, "cambios": {"velo": cierre.get("velo")}, "quita": ["velo"] if a.quitar else [], "por": a.por or ""})
    escribir(ruta, g)
    paso, fallas = gates_aplicar([["guion", trabajo, "--check"]], False)
    if paso:
        print("\n".join(fallas)[:3000])
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        subprocess.run([sys.executable, os.path.abspath(__file__), "guion", trabajo, "--check"], cwd=RAIZ, capture_output=True, env=dict(os.environ, V3D_SIN_MARGEN="1"))
        return falla("`guion --check` falla con ese velo: deshecho (guion.json como estaba)")
    print("ajuste aplicado · velo del cierre (escena %s) = %s · guion --check ok · la voz no cambia: `producir --desde render`" % (cierre.get("n"), cierre.get("velo", "el del estilo")))
    return 0


def aplicar_borrar(a, trabajo, ruta, original, g):
    """m559: quita un elemento ENTERO de una escena (la marca que sobra), el espejo de --agregar: --escena N --elemento
    CLASE:I --borrar. Rastro en guion.ajustes (`antes` guarda el elemento, `borrado: true`) y los mismos gates; si fallan,
    se deshace. Con voz real se queda si solo quedan fallas que ya estaban (y al menos una menos), como un ajuste."""
    clase, _, idx = (a.elemento or "").partition(":")
    if a.escena is None or clase not in CLASES_AGREGAR or not idx.isdigit():
        return falla("--borrar va con --escena N y --elemento CLASE:I (CLASE en %s)" % ", ".join(CLASES_AGREGAR))
    if a.set or a.quitar or getattr(a, "agregar", None) or getattr(a, "sugerir", None):
        return falla("--borrar quita el elemento entero: no va con --set, --quitar, --agregar ni --sugerir")
    esc_n = next((e for e in g.get("escenas") or [] if isinstance(e, dict) and e.get("n") == a.escena), None)
    lista = (esc_n or {}).get(clase)
    if not isinstance(lista, list) or int(idx) >= len(lista):
        return falla("la escena %s no tiene %s" % (a.escena, a.elemento))
    antes = lista.pop(int(idx))
    if not lista:
        esc_n.pop(clase, None)
    g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": a.escena, "elemento": a.elemento, "antes": antes,
                                        "cambios": {}, "quita": [], "borrado": True, "por": a.por or ""})
    escribir(ruta, g)
    ruta_t = os.path.join(trabajo, "tiempos.json")
    con_voz = os.path.exists(ruta_t) and bool(leer(ruta_t).get("real"))
    pasos = [["guion", trabajo, "--check"]] + ([["tiempos", trabajo]] if con_voz else [])
    paso, fallas = gates_aplicar(pasos, con_voz)
    if paso:
        nuevo = open(ruta, encoding="utf-8").read()
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        _, previas = gates_aplicar(pasos, con_voz)   # deja locucion.json, tiempos.json y maqueta.json como estaban
        if not (con_voz and paso[0] == "tiempos" and set(fallas) < set(previas)):
            print("\n".join(fallas)[:3000])
            return falla("`%s` falla sin %s: deshecho (guion.json como estaba)" % (paso[0], a.elemento))
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(nuevo)
        gates_aplicar(pasos, con_voz)
        print("elemento borrado · escena %d · %s · arregla %d falla(s); quedan %d que ya estaban:\n%s"
              % (a.escena, a.elemento, len(set(previas) - set(fallas)), len(fallas), "\n".join(fallas)[:2000]))
        return 0
    print("elemento borrado · escena %d · %s · %s ok (los índices de %s que le seguían bajan uno)"
          % (a.escena, a.elemento, " + ".join(p_[0] for p_ in pasos), clase))
    return 0


DERIVADOS_APLICAR = ("locucion.json", "tiempos.json", "maqueta.json", "modulos.json")


def cmd_aplicar(a):
    """`aplicar` con el deshacer completo (m779): si el ajuste no entra (cualquier camino: elemento, --borrar, --voz, --insertar,
    --eliminar, --sugerir, --lote), además de guion.json vuelven a quedar COMO ESTABAN locucion.json, tiempos.json, maqueta.json
    y modulos.json. Antes se rehacían volviendo a correr los gates, y si el guion de antes ya fallaba uno quedaban a medias."""
    trabajo = os.path.abspath(a.trabajo)
    antes = {}
    for f in DERIVADOS_APLICAR:
        ruta_f = os.path.join(trabajo, f)
        if os.path.isfile(ruta_f):
            with open(ruta_f, "rb") as fh:
                antes[f] = fh.read()
    rc = _aplicar(a)
    if rc:
        for f, datos in antes.items():
            ruta_f = os.path.join(trabajo, f)
            try:
                with open(ruta_f, "rb") as fh:
                    igual = fh.read() == datos
            except OSError:
                igual = False
            if not igual:
                with open(ruta_f, "wb") as fh:
                    fh.write(datos)
    return rc


def _aplicar(a):
    """m303: un ajuste de lo que se VE en un guion que ya tiene voz (la ventana de una marca, una clave de cámara, la
    duración de un titular) sin editar guion.json a mano ni lanzar un retoque del Workflow por un campo. Solo toca los
    elementos de una escena (nunca su voz), deja el rastro en guion.ajustes y vuelve a correr los gates (guion --check y,
    con voz real, tiempos); si fallan, deshace el cambio."""
    os.environ["V3D_RETOQUE"] = "1"   # m618: `aplicar` ES el retoque: sus gates (guion --check en subproceso) sí escriben
    if getattr(a, "lote", None) and getattr(a, "insertar", None) is None and not getattr(a, "eliminar", None):   # m568: varias operaciones en un solo ajuste (scripts/video3d_probar.py)
        return PR.cmd_lote(sys.modules[__name__], a)
    trabajo = os.path.abspath(a.trabajo)
    ruta = os.path.join(trabajo, "guion.json")
    original = open(ruta, encoding="utf-8").read()
    g = json.loads(original)
    if getattr(a, "voz", None) is not None:
        return aplicar_voz(a, trabajo, ruta, original, g)
    if getattr(a, "insertar", None) is not None:
        return aplicar_insertar(a, trabajo, ruta, original, g)
    if getattr(a, "eliminar", None):
        return aplicar_eliminar(a, trabajo, ruta, original, g)
    if getattr(a, "sugerir", None) == "bucle":
        return aplicar_bucle(a, trabajo, ruta, original, g)
    if getattr(a, "borrar", False):
        return aplicar_borrar(a, trabajo, ruta, original, g)
    if getattr(a, "agregar", None) == "pieza":
        if not a.elemento or a.elemento.split(".")[0] not in ("mundo", "mundos"):
            return falla("--agregar pieza va con --elemento mundos.<mundo>.<id nuevo> y --set tipo=… (y sus parámetros)")
        return aplicar_pieza(a, trabajo, ruta, original, g)
    if getattr(a, "agregar", None):
        # m514: un elemento NUEVO (el rótulo que faltaba) sin lanzar al director: se añade vacío al final de su lista y
        # los --set lo llenan; mismo rastro (antes: null) y mismo deshacer si los gates fallan
        if a.agregar not in CLASES_AGREGAR or a.escena is None:
            return falla("--agregar va con --escena N y CLASE en %s" % ", ".join(CLASES_AGREGAR))
        if a.elemento:
            return falla("--agregar CLASE crea el elemento: no va con --elemento")
        esc_n = next((e for e in g.get("escenas") or [] if isinstance(e, dict) and e.get("n") == a.escena), None)
        if not esc_n:
            return falla("el guion no tiene la escena %s" % a.escena)
        if not a.set:
            return falla("--agregar %s va con sus --set CLAVE=VALOR (p. ej. --set texto=\"…\" --set en=lugar --set dice=\"…\")" % a.agregar)
        esc_n.setdefault(a.agregar, []).append({})
        a.elemento = "%s:%d" % (a.agregar, len(esc_n[a.agregar]) - 1)
    if not a.elemento:
        return falla("falta --elemento CLASE:I (o --agregar CLASE, --voz N, --sugerir bucle)")
    if a.elemento == "caption":
        return aplicar_caption(a, trabajo, ruta, original, g)
    if getattr(a, "elemento", None) == "invitacion":
        return aplicar_invitacion(a, trabajo, ruta, original, g)
    if a.elemento == "velo":
        return aplicar_velo(a, trabajo, ruta, original, g)
    if a.elemento.split(".")[0] in ("mundo", "mundos"):
        return aplicar_pieza(a, trabajo, ruta, original, g)
    if a.elemento == "portada_encuadre":
        # m599: la cámara de la portada (solo la portada; con oficio ≥ 2): --set acercar=K (0.5–1: la distancia × K);
        # --quitar acercar la devuelve a la del video. El rastro va en guion.ajustes como los demás
        a.escena, clase, idx = 1, "portada_encuadre", ""
        pe = dict(g.get("portada_encuadre") or {})
        cambios = {}
        for par in a.set or []:
            k, igual, val = par.partition("=")
            v = valor_de(val) if igual else None
            if k.strip() != "acercar" or not isinstance(v, (int, float)) or isinstance(v, bool) or not ACERCAR_PORTADA[0] <= v < ACERCAR_PORTADA[1]:
                return falla("--elemento portada_encuadre va con --set acercar=K (de %g a menos de %g: la distancia de la cámara de la portada × K) («%s»)" % (ACERCAR_PORTADA + (par,)))
            cambios["acercar"] = v
        quita = [k for k in (a.quitar or []) if k == "acercar"]
        if not cambios and not quita:
            return falla("nada que aplicar: --set acercar=K o --quitar acercar")
        antes = {"portada_encuadre": g.get("portada_encuadre")}
        pe.update(cambios)
        for k in quita:
            pe.pop(k, None)
        if pe:
            g["portada_encuadre"] = pe
        else:
            g.pop("portada_encuadre", None)
        g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": 1, "elemento": "portada_encuadre",
                                            "antes": antes, "cambios": cambios, "quita": quita, "por": a.por or ""})
        por_elemento = {"portada_encuadre": cambios}
        a.quitar = quita or None
    elif a.elemento == "portada_t":
        # m415: la portada (cuadro 0) es del guion, no de una escena: --set valor=S (segundos dentro del gancho) o
        # valor="evento"; --quitar valor la devuelve al cuadro 0. El rastro va en guion.ajustes como los demás
        a.escena, clase, idx = 1, "portada_t", ""
        cam = {}
        for par in a.set or []:
            k, igual, val = par.partition("=")
            if not igual or k.strip() not in ("valor", "portada_t"):
                return falla("--elemento portada_t va con --set valor=S (segundos dentro del gancho) o valor=evento («%s»)" % par)
            cam["portada_t"] = valor_de(val)
        quita = ["portada_t"] if a.quitar else []
        if not cam and not quita:
            return falla("nada que aplicar: --set valor=S o --quitar valor")
        antes = {"portada_t": g.get("portada_t")}
        g.update(cam)
        for k in quita:
            g.pop(k, None)
        g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": 1, "elemento": "portada_t",
                                            "antes": antes, "cambios": cam, "quita": quita, "por": a.por or ""})
        por_elemento = {"portada_t": cam}
        a.quitar = ["portada_t"] if quita else None
    else:
        if a.escena is None:
            return falla("--escena N va con todo --elemento salvo portada_t y portada_encuadre")
        esc = next((e for e in g.get("escenas") or [] if e.get("n") == a.escena), None)
        if not esc:
            return falla("el guion no tiene la escena %s" % a.escena)
        clase, _, idx = a.elemento.partition(":")
        if clase not in CLASES_APLICAR:
            return falla("--elemento va CLASE:I con CLASE en %s (titular, sin índice)" % ", ".join(CLASES_APLICAR))
        if clase == "titular":
            obj = esc.get("titular")
        else:
            lista = esc.get(clase) or []
            try:
                obj = lista[int(idx)]
            except (ValueError, IndexError):
                return falla("la escena %d no tiene %s:%s (hay %d)" % (a.escena, clase, idx, len(lista)))
        if not isinstance(obj, dict):
            return falla("la escena %d no tiene %s" % (a.escena, a.elemento))
        def elemento_de(nombre):
            c, _, i = nombre.partition(":")
            if c not in CLASES_APLICAR:
                return None
            if c == "titular":
                o = esc.get("titular")
            else:
                try:
                    o = (esc.get(c) or [])[int(i)]
                except (ValueError, IndexError):
                    return None
            return o if isinstance(o, dict) else None

        # --set CLAVE=VALOR va al --elemento; ELEMENTO@CLAVE=VALOR, a otro de la misma escena en el mismo ajuste (dos claves
        # de cámara que solo pasan juntas: cada una sola rompe el paneo con su vecina)
        por_elemento = {a.elemento: {}}
        for par in a.set or []:
            clave, igual, val = par.partition("=")
            if not igual or not clave.strip():
                return falla("--set va CLAVE=VALOR o ELEMENTO@CLAVE=VALOR («%s»)" % par)
            el, arroba, clave = clave.strip().rpartition("@") if "@" in clave else ("", "", clave.strip())
            el = el if arroba else a.elemento
            if elemento_de(el) is None:
                return falla("la escena %d no tiene %s" % (a.escena, el))
            por_elemento.setdefault(el, {})[clave] = valor_de(val)
        cambios = por_elemento[a.elemento]
        if not any(por_elemento.values()) and not a.quitar:
            return falla("nada que aplicar: --set CLAVE=VALOR o --quitar CLAVE")
        for el, cam in por_elemento.items():
            o = elemento_de(el)
            quita = list(a.quitar or []) if el == a.elemento else []
            if not cam and not quita:
                continue
            antes = None if getattr(a, "agregar", None) and el == a.elemento else {k: o.get(k) for k in list(cam) + quita}
            o.update(cam)
            for k in quita:
                o.pop(k, None)
            g.setdefault("ajustes", []).append({"fecha": datetime.date.today().isoformat(), "escena": a.escena, "elemento": el,
                                                "antes": antes, "cambios": cam, "quita": quita, "por": a.por or ""})
    escribir(ruta, g)
    # m326: «con voz» = tiempos.json con la voz real; el estimado que deja `guion --check` no cuenta (antes de la voz,
    # `tiempos` falla por falta de palabras_1.json y deshacía todo ajuste)
    ruta_t = os.path.join(trabajo, "tiempos.json")
    con_voz = os.path.exists(ruta_t) and bool(leer(ruta_t).get("real"))
    pasos = [["guion", trabajo, "--check"]] + ([["tiempos", trabajo]] if con_voz else [])
    paso, fallas = gates_aplicar(pasos, con_voz)
    if paso and con_voz and paso[0] == "tiempos":
        # (migrante-san-marcos, 2026-11-18) dos fallas M3D en escenas distintas: cada ajuste arreglaba la suya y se
        # deshacía porque la otra seguía. Con voz real, el ajuste se queda si solo quedan fallas que YA había antes
        # (y al menos una menos); se deshace si deja una nueva
        nuevo = open(ruta, encoding="utf-8").read()
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        _, previas = gates_aplicar(pasos, con_voz)
        llave = lambda l: re.sub(r"\d+(?:[.,]\d+)?", "#", l)   # noqa: E731  (m807: «97.5 % y 83.4 %» cambia a «96.1 %…»: es la misma falla)
        if not ({llave(l) for l in fallas} - {llave(l) for l in previas}) and len(fallas) < len(previas):
            with open(ruta, "w", encoding="utf-8") as f:
                f.write(nuevo)
            gates_aplicar(pasos, con_voz)   # deja locucion.json, tiempos.json y maqueta.json con el ajuste
            print("ajuste aplicado · escena %d · %s · arregla %d falla(s); quedan %d que ya estaban:\n%s"
                  % (a.escena, a.elemento, len(previas) - len(fallas), len(fallas), "\n".join(fallas)[:2000]))
            return 0
    if paso:
        print("\n".join(fallas)[:3000])
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(original)
        sug = getattr(a, "sugerir", None)
        if sug and getattr(a, "agregar", None):
            print("AVISO --sugerir no prueba un elemento recién agregado: agrégalo primero con valores que pasen")
        elif clase == "camara" and sug:
            sugerir_camara(ruta, original, a.escena, int(idx), pasos, con_voz)
        elif clase == "marcas" and sug:
            sugerir_marca(ruta, original, a.escena, int(idx), pasos, con_voz)
        elif sug:
            print("AVISO --sugerir prueba claves de cámara (azimut, elevación) y marcas (`alto`, ventana); para %s no hay barrido" % clase)
        for p_ in pasos:   # deja locucion.json y maqueta.json como estaban
            subprocess.run([sys.executable, os.path.abspath(__file__)] + p_, cwd=RAIZ, capture_output=True)
        if clase == "camara" and not sug and any(re.search(r"M3D[456]\b", l) for l in fallas):
            print("PISTA: con --sugerir, aplicar prueba el azimut y la elevación de esa clave y dice qué rango pasa M3D4–M3D6 (m381)")
        if clase == "marcas" and not sug and any(re.search(r"M3D4\b", l) for l in fallas):
            print("PISTA: con --sugerir, aplicar prueba otros `alto` (y ventanas) de esa marca y dice cuáles pasan M3D4 en 9:16 y 4:5 (m471)")
        return falla("`%s` falla con el ajuste: deshecho (guion.json como estaba)" % " ".join(paso[:1] + paso[2:] or paso[:1]))
    print("ajuste aplicado · escena %d · %s · %s%s · %s ok" % (a.escena, a.elemento, json.dumps({k: v for k, v in por_elemento.items() if v}, ensure_ascii=False),
                                                         " · quita %s" % ", ".join(a.quitar) if a.quitar else "",
                                                         " + ".join(p_[0] for p_ in pasos)))
    return 0


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "producir":   # la cadena de producción común y reanudable (scripts/producir.py)
        return subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "producir.py")] + sys.argv[2:], cwd=RAIZ).returncode
    if len(sys.argv) > 2 and sys.argv[1] in REENVIO:
        return subprocess.call([sys.executable, os.path.join(RAIZ, "scripts", "video.py")] + sys.argv[1:])
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd")
    s = sub.add_parser("preparar")
    s.add_argument("slug")
    s.add_argument("--tema", required=True)
    s.add_argument("--desde")
    s.add_argument("--paleta")
    s.add_argument("--musica-tema", dest="musica_tema")
    s.add_argument("--duracion", type=int, default=OBJETIVO_S)
    s.add_argument("--trabajo")
    s.add_argument("--modo", choices=MODOS_3D.MODOS, help="una saga: pueblo (/pueblo-100) o relieve (/relieve); la escena la elige `forma`. "
                   "express (/noticia-express): un hecho que acaba de pasar, ≤ 60 s, con plantilla y gates NX (scripts/express.py)")
    s.add_argument("--serie", metavar="SLUG", help="una serie 3D de 2 o 3 partes (solo si el usuario la pide): el slug de la serie; con --parte y --de")
    s.add_argument("--parte", type=int, help="qué parte es este TRABAJO (1…--de)")
    s.add_argument("--de", type=int, help="cuántas partes tiene la serie (2 o 3)")
    s.add_argument("--titulo", help="el título de esta parte (por defecto, el tema)")
    s.add_argument("--de-cero", dest="de_cero", action="store_true",
                   help="m819: olvida el video3d.json que ya hubiera (fecha, oficio, estado, estilo); sin esto, un preparar repetido los conserva")
    s.add_argument("--dominio-propio", dest="dominio_propio", action="append", metavar="DOMINIO",
                   help="la fuente primaria propia de una empresa, gremio o asociación (eegsa.com, agies.org): historia.py la cuenta en este TRABAJO; se repite (m507)")
    s = sub.add_parser("estilo", help="qué dibuja cada estilo, cuánto se ha usado y cuál domina; --check: C3D1 sobre direccion.json")
    s.add_argument("trabajo")
    s.add_argument("--check", action="store_true")
    s = sub.add_parser("serie", help="una serie 3D: sus partes; --check: S3D7, la serie entera antes de la voz")
    s.add_argument("slug")
    s.add_argument("--check", action="store_true")
    s.add_argument("--plan", metavar="ARCHIVO", help="m720: escribe el plan entero de la serie antes de preparar sus partes: {de, titulo?, paleta?, musica_tema?, "
                   "partes: [{n, titulo, nuevo?, puente?}]}")
    s = sub.add_parser("forma", help="modos pueblo y relieve: la forma del dato verificado elige la escena (TRABAJO/forma.json)")
    s.add_argument("trabajo")
    s = sub.add_parser("datos")
    s.add_argument("trabajo")
    s.add_argument("--sumar", required=True)
    s.add_argument("--refrescar", action="store_true", help="vuelve a tomar las cifras de ese archivo que ya estaban (cambió su corte, su unidad o su fuente)")
    for nombre in ("digesto", "tiempos", "entregar", "portada", "efectos"):
        s = sub.add_parser(nombre, help="m615: lo que suena y cuándo (la lista de la regla 3C14 del crítico); lee maqueta.json" if nombre == "efectos" else None)
        s.add_argument("trabajo")
        if nombre == "digesto":   # m585: sin banderas, el digesto entero; con ellas, lo de ese paso
            s.add_argument("--para", choices=("director", "critico"), help="para quién: director (con --modo) o critico (lo que coteja: cifras, rotación, rendimiento y qué hay en el catálogo)")
            s.add_argument("--modo", choices=DIGESTO_MODOS, help="el modo del director: lo que ese paso necesita (catálogo, lugares, estilos y reglas a su medida)")
            s.add_argument("--ficha", nargs="+", metavar="TIPO", help="la ficha entera de esos tipos del catálogo (parámetros, ejemplo, poses, lugares que publica)")
            s.add_argument("--lugares", nargs="+", metavar="SET [FILTRO]", help="los lugares de un set de geodatos, todos o los que casen con el filtro")
        if nombre == "portada":
            s.add_argument("--formato", default="ambos", choices=("9:16", "4:5", "ambos"), help="por defecto las dos: salida/portada.png y salida/portada_4x5.png (m614)")
        if nombre == "entregar":
            s.add_argument("--conservar-intermedios", dest="conservar_intermedios", action="store_true",
                           help="no borra render3d/<formato>/proyecto/ ni tramos/ (proyectos, placa, capa y la caché de tramos: m579, m576); sin esto se borran al entregar")
            s.add_argument("--salida")
            s.add_argument("--sin-4x5", dest="sin_4x5", action="store_true",
                           help="entrega solo el 9:16 (sin esta bandera, que falte video_4x5.mp4 es una falla)")
    s = sub.add_parser("guion")
    s.add_argument("trabajo")
    s.add_argument("--check", action="store_true")
    s.add_argument("--breve", action="store_true", help="m586 (con --check): solo las FALLA, una vez por regla y por cosa (los dos formatos juntos), "
                   "cada una con su comando listo (encuadre o aplicar) cuando lo hay, y una línea de totales; los AVISO, contados")
    s.add_argument("--avisos", action="store_true", help="con --breve: lista también los AVISO")
    s.add_argument("--margen", action="store_true", help="VOZ±: lo que fallaría con la voz 15 %% más rápida o más lenta cuenta como FALLA "
                   "(sin esto, AVISO). Solo antes de la voz y en TRABAJOS desde el 2026-12-10")
    s.add_argument("--retoque", action="store_true", help="m618: en un TRABAJO ya entregado, escribe locucion, maqueta y tiempos (sin esto solo mide)")
    s = sub.add_parser("oficio", help="m640: el oficio visual del TRABAJO (de 1 a 4); con N lo fija en video3d.json con su rastro")
    s.add_argument("trabajo")
    s.add_argument("nivel", nargs="?", type=int)
    s.add_argument("--por", help="quién o qué lo pidió (queda en oficio_rastro)")
    s = sub.add_parser("encuadre", help="m586: calcula (o mide) una clave de cámara con las medidas de los gates, antes de escribirla; no escribe nada",
                       description="Calcula la cámara de una clave: a qué mirar (--ver), desde qué lado (--desde), y devuelve 1–3 candidatas "
                       "ordenadas, cada una revisada con los gates de verdad del tramo en 9:16 y 4:5 (M3D3–M3D6, M3D11, M3D14–M3D21), con lo que miden, "
                       "el fragmento de la clave y el `aplicar` listo. Sin --ver encuadra lo que la clave ya mira más lo que la escena obliga a "
                       "tener en cuadro (sus marcas, los puntos de sus eventos). --medir: la tabla de la clave que YA tiene la escena. "
                       "--mundo ID --ver …: un mundo suelto, antes de que exista el guion (de guion.json o direccion.json). Exit 0: alguna pasa "
                       "(o, con --medir, el tramo pasa) · 1: ninguna · 2: uso.")
    s.add_argument("trabajo")
    s.add_argument("--escena", type=int, help="la escena de la clave")
    s.add_argument("--clave", type=int, help="el índice de la clave en `camara` de la escena (por defecto 0)")
    s.add_argument("--mundo", help="un mundo suelto (sin escena ni voz): su id en guion.json o en direccion.json; va con --ver")
    s.add_argument("--ver", action="append", metavar="QUÉ", help="a qué hay que mirar: un lugar (como en `mira`), el id de una pieza o de un actor "
                   "(«pieza:<id>» o «lugar:<id>» si el nombre vale para los dos), o '[x, y]'; varios con comas o repitiendo --ver")
    s.add_argument("--desde", help="desde qué lado mira la cámara: sur, este, norte, oeste (y sureste…) o los grados del azimut")
    s.add_argument("--tam", choices=("lleno", "aire"), help="solo las candidatas que llenan la zona libre (lleno) o las que dejan aire")
    s.add_argument("--dist", type=float, help="la distancia fija (en la unidad de la escala: km en pais, m en ciudad y esquema)")
    s.add_argument("--fija", action="append", choices=("azimut", "elevacion", "dist"), help="lo que no se toca de la clave de hoy; se repite")
    s.add_argument("--max", type=int, default=3, help="cuántas candidatas (por defecto 3)")
    s.add_argument("--medir", action="store_true", help="no propone: la tabla de qué gate pasa o falla, y por cuánto, con la clave que ya tiene la escena")
    s = sub.add_parser("probar", help="m586: un lote de cambios contra TODOS los gates en una copia; el TRABAJO no se toca",
                       epilog=PR.CAMBIOS, formatter_class=argparse.RawDescriptionHelpFormatter)
    s.add_argument("trabajo")
    s.add_argument("--cambios", required=True, help="JSON en línea o archivo: una lista de cambios (las formas, abajo)")
    s.add_argument("--avisos", action="store_true", help="lista también los AVISO")
    s = sub.add_parser("cierres", help="m586: los candidatos de cierres.json; --probar cada uno puesto en una copia; --usar el que eligió el usuario",
                       epilog=PR.CIERRES, formatter_class=argparse.RawDescriptionHelpFormatter)
    s.add_argument("trabajo")
    s.add_argument("--probar", nargs="*", metavar="ID", help="prueba cada candidato (o solo esos ID) puesto en una copia contra todos los gates; "
                   "guion.json no se toca; termina con RETORNO {elegibles, rechazadas}")
    s.add_argument("--usar", metavar="ID", help="pone ese cierre en guion.json (voz, frase final, narración, anclas) si pasa los gates; rastro en "
                   "guion.ajustes y guion.cierre_elegido")
    s.add_argument("--por", default="usuario", help="quién lo eligió (por defecto, usuario)")
    s.add_argument("--cola", choices=VD.CA.VARIANTES, help="con --usar: la variante de la cola del cierre (prueba A/B m861); sin esto, la que toca")
    s = sub.add_parser("ganchos")
    s.add_argument("trabajo")
    s.add_argument("--check", action="store_true")
    s.add_argument("--cuadros", action="store_true")
    s.add_argument("--clips", action="store_true")
    s.add_argument("--usar")
    s.add_argument("--por", default="usuario")
    s.add_argument("--formato", default="9:16")
    s = sub.add_parser("aplicar", help="ajusta un elemento visual de una escena (no la voz) y vuelve a correr los gates")
    s.add_argument("trabajo")
    s.add_argument("--escena", type=int, help="la escena del elemento (no va con portada_t)")
    s.add_argument("--elemento", help="CLASE:I (camara:1, marcas:0, cifras:0, eventos:2, anotaciones:0), titular, portada_t (m415: --set valor=S), caption (m467: --set tiktok=\"…\"), invitacion (m808: --set texto=\"…\", la del cierre de una parte de serie), velo (--set valor=0.45: el velo propio del cierre, 0.4–0.9) "
                   "o una pieza de un mundo: mundos.<mundo>.<pieza> (m676: --set clave=valor cambia sus parámetros; también vale como `elemento` dentro de --lote)")
    s.add_argument("--agregar", metavar="CLASE", help="m514: crea un elemento nuevo de esa clase en la escena (marcas, cifras, anotaciones, eventos, camara) con los --set; `pieza` con --elemento mundos.<mundo>.<id>: una pieza nueva del mundo (--set tipo=…)")
    s.add_argument("--borrar", action="store_true", help="m559: quita el elemento entero (--escena N --elemento CLASE:I), con rastro y los mismos gates")
    s.add_argument("--voz", type=int, metavar="N", help="m531: cambia una frase de la VOZ de la escena N (con --cambia y --por-texto) y sus anclas; después se regraba esa escena")
    s.add_argument("--insertar", type=int, metavar="N", help="una escena ENTERA nueva en la posición N (con --escena-json y --despues-de): las de "
                   "después corren una posición, sus voces también; luego `voz --sueltas N` (el temario de una parte 1, S3D8)")
    s.add_argument("--escena-json", dest="escena_json", metavar="JSON|ARCHIVO", help="con --insertar: la escena nueva entera")
    s.add_argument("--eliminar", type=int, action="append", metavar="N", help="quita la escena N ENTERA de un guion que ya tiene voz "
                   "(se repite; acortar sin regrabar): su texto sale de la narración, las de después bajan, sus voces también; "
                   "con --lote, lo que solo pasa junto con el recorte (ya con la numeración nueva); luego `producir --desde tiempos` (0 créditos)")
    s.add_argument("--despues-de", dest="despues_de", help="con --insertar: la frase de guion.narracion (literal, única) tras la que va su texto "
                   "(con --lote, los cambios que solo pasan junto con ella, ya con la numeración nueva)")
    s.add_argument("--cambia", help="con --voz: la frase de hoy, literal")
    s.add_argument("--por-texto", dest="por_texto", help="con --voz: la frase nueva")
    s.add_argument("--set", action="append", help="CLAVE=VALOR (VALOR en JSON si se puede); se repite; ELEMENTO@CLAVE=VALOR toca otro elemento de la escena en el mismo ajuste (dos claves de cámara que solo pasan juntas)")
    s.add_argument("--quitar", action="append", help="CLAVE que se quita del elemento; se repite")
    s.add_argument("--por", help="por qué (la falla del gate que lo pide: «M3D4 marca Ladera alta 76 %%»)")
    s.add_argument("--lote", metavar="JSON|ARCHIVO", help="m568: varios cambios en UN ajuste (las formas: `video3d.py probar --help`); se prueban juntos "
                   "en una copia y solo se escriben si pasan los gates")
    s.add_argument("--sugerir", nargs="?", const="auto", choices=("auto", "bucle"),
                   help="si el ajuste falla, prueba y dice qué pasa los gates: de una clave de cámara, azimuts y elevaciones (m381); de una marca, su `alto` y su ventana (m471). "
                        "`--sugerir bucle` (sin --elemento): pone el encuadre del gancho en la última clave del cierre y lo deja si pasa (C3D10, m460)")
    s = sub.add_parser("ver", help="m591: lo que el usuario ve antes de la voz (storyboard, una hoja por mundo, C3D20, previa); no escribe")
    s.add_argument("trabajo")
    s.add_argument("--generar", action="store_true", help="si falta una hoja, corre storyboard (dibuja; 0 créditos)")
    s.add_argument("--previa", action="store_true", help="el usuario pidió la previa con voz falsa: la recomienda aunque el tema no sea nuevo")
    s = sub.add_parser("storyboard")
    s.add_argument("--sin-escenas", action="store_true", help="solo la hoja del storyboard, sin la hoja ni la medida de cada mundo")
    s.add_argument("trabajo")
    s.add_argument("--formato", default="ambos", choices=(*FORMATOS, "ambos"),
                   help="por defecto los dos, a la vez: storyboard/ y escenas/ (9:16), storyboard_4x5/ y escenas_4x5/ (4:5; m614)")
    s = sub.add_parser("revisar", help="las tiras de movimiento del video ya montado, una por cada señal: lo que se mira antes de entregar (no es un gate)")
    s.add_argument("trabajo"); s.add_argument("--formato", default="9:16", choices=tuple(FORMATOS))
    for nombre in ("render", "montar"):
        s = sub.add_parser(nombre)
        s.add_argument("trabajo")
        s.add_argument("--formato", default="ambos", choices=(*FORMATOS, "ambos"))
        if nombre == "render":
            s.add_argument("--estimado", action="store_true")
            s.add_argument("--paralelo", type=int, metavar="N", help="m578: hasta N renders de HyperFrames a la vez (los dos formatos y los "
                           "tramos, cada uno con --workers 1); sin él, en fila como siempre. Las medidas: referencias/flujo-video3d.md «Un render a la vez»")
        else:
            s.add_argument("--sin-portada", dest="sin_portada", action="store_true", help="no vuelve a dibujar salida/portada.png ni salida/portada_4x5.png")
    a = p.parse_args()
    if not a.cmd:
        p.print_help()
        return 2
    return {"preparar": cmd_preparar, "datos": cmd_datos, "digesto": cmd_digesto, "guion": cmd_guion, "ganchos": cmd_ganchos,
            "storyboard": cmd_storyboard, "tiempos": cmd_tiempos, "render": cmd_render, "montar": cmd_montar, "revisar": cmd_revisar,
            "portada": cmd_portada, "entregar": cmd_entregar, "aplicar": cmd_aplicar, "efectos": cmd_efectos,
            "estilo": cmd_estilo, "serie": cmd_serie, "oficio": cmd_oficio,
            "encuadre": lambda a: PR.cmd_encuadre(sys.modules[__name__], a), "probar": lambda a: PR.cmd_probar(sys.modules[__name__], a),
            "cierres": lambda a: PR.cmd_cierres(sys.modules[__name__], a),
            "ver": lambda a: VER.cmd_ver(sys.modules[__name__], a),
            "forma": lambda a: MODOS_3D.cmd_forma(argparse.Namespace(trabajo=a.trabajo, modo=None))}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
