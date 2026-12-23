# Hilos · @DerekUrizar

Framework en español para producir **piezas con datos de Guatemala**: hilos de X (una tarjeta 1080×1080 por tuit, HTML →
PNG), datos sueltos, informes en PDF, carruseles, **videos verticales narrados** (9:16 + 4:5) y videos largos de YouTube
(16:9). Agentes orquestados investigan, verifican, escriben y producen; **la publicación es manual**.

Cada flujo tiene su comando en `.claude/commands/`, su guía en `referencias/` (léela antes de tocar ese flujo) y su
registro en `memoria/`. Dónde vive cada cosa: **`referencias/mapa.md`**. Aquí, solo las reglas, las
decisiones del usuario y una línea por flujo.

## Flujos

| Comando | Qué produce | Guía | Entrega · registro |
|---|---|---|---|
| `/hilo [explica\|perfil] [tema\|idea:<id>]` | Hilo de X con investigación multi-agente y una tarjeta por tuit. Modos: `explica` (sin giro) y `perfil` (un sujeto frente al país; alias `/perfil`) | `flujo-hilo.md` | `hilos/<fecha>-<slug>/` con `redes/` (4:5 y 9:16) · `hilos.json` |
| `/dato [vs\|mapa\|antes] [pista]` | Un dato impactante en UNA tarjeta con texto y alt-text (alias `/vs`, `/mapa`, `/antes`) | `flujo-dato.md` | `datos/<fecha>-<slug>/` · `datos.json` |
| `/ideas [n] [enfoque]` · `/trending` | Temas con datos descargables para el banco de ideas · lo que es tendencia hoy, con puntuación de viralidad | `roles/explorador.md` · `flujo-trending.md` | `ideas/banco.json` · `ideas/trending.json` |
| `/fecha [hoy\|fecha\|id\|texto]` | La pieza que toca según el calendario editorial; despacha a `/dato` o `/hilo` | `.claude/commands/fecha.md` | `ideas/calendario.json` |
| `/investigacion <tema\|idea:<id>\|desde:<slug>>` | Informe PDF Letter de 14–30 páginas (estilo clásico) y el hilo cuyas tarjetas son sus figuras | `flujo-investigacion.md` | `investigacion/<fecha>-<slug>/` · `informes.json` |
| `/video <slug\|ultimo> [corto\|medio\|largo]` | Un hilo entregado → video narrado (~2 min por defecto) | `flujo-video.md` | `hilos/<fecha>-<slug>/video/` · `videos.json` |
| `/historia <tema>` | Un evento o una historia de principio a fin, 2–3 min, en tres actos | `flujo-historia.md` | `historias/<fecha>-<slug>/` · `historias.json` |
| `/serie <tema> [2\|3] [explica\|caso]` | Un tema en 2–3 partes de hasta 3 min (nunca a YouTube) con investigación compartida y plan versionado | `flujo-serie.md` | `series/<fecha>-<slug>/parte-N` · `series.json` |
| `/explica <tema> [corto\|medio\|largo]` | Un concepto, un proceso o una regla en ~2 min: la pregunta, el mecanismo, en tu vida | `flujo-explica.md` | `explicaciones/<fecha>-<slug>/` · `explicaciones.json` |
| `/sabias <slug\|ultimo\|pista>` | «¿Sabías que en Guatemala…?» de 20–30 s de un `/dato` | `flujo-sabias.md` | `datos/<fecha>-<slug>/video/` · `sabias.json` |
| `/departamento <nombre\|siguiente\|tablero>` | La serie de los 22: `/perfil` con el canon de dimensiones y `/video` en modo departamento | `flujo-departamento.md` | `videos.json` (`serie`, `sujeto`) |
| `/congreso [<iniciativa N>\|<tema>]` | Una ley del Congreso en < 1 min: qué buscaba, los votos frente al umbral, diputados de cada lado | `flujo-congreso.md` | `congreso/<fecha>-<slug>/` · `congreso.json` |
| `/video-3d <tema\|desde:<pieza>>` | La maqueta que vuela: de 45 s a 3 min (también una parte de serie), 100 % en 3D, cuando el lugar o el mecanismo se entienden viéndolos moverse; tantos mundos (tramos), eventos y escenas como la historia necesite | `flujo-video3d.md` | `videos3d/<fecha>-<slug>/` · `videos3d.json` |
| `/pueblo-100 [tema]` · `/relieve [tema]` | Las sagas de `/video-3d`: «si Guatemala fuera un pueblo de 100» y el mapa de un dato (22 departamentos o los municipios de UNO); sin tema buscan, verifican y producen; la escena la elige la forma del dato | `flujo-video3d.md` | `videos3d/<fecha>-<slug>/` · `videos3d.json` (`modo`) |
| `/noticia-express <qué pasó>` · `/noticia-express-historia <qué pasó>` | Un hecho recién ocurrido en ≤ 60 s, verificado y con la hora de corte de lo preliminar; una sola parada. El primero, 100 % 3D, con plantilla aprobada o a medida; el segundo, 2D en mesa de archivo, cualquier hecho | `flujo-express.md` · `flujo-express-historia.md` | `videos3d.json` (`modo`) · `express-historia/<fecha>-<slug>/` · `express_historia.json` |
| `/youtube-long <serie\|ultima>` | Una serie entregada → UN video 16:9 de 8–20 min, lo único que va a YouTube: un montaje con la voz ya grabada | `flujo-youtube.md` | `series/<fecha>-<slug>/youtube/` · `youtube.json` |
| `/inyectar-anuncio <slug\|ultimo\|carpeta> anuncio:<marca\|libre>` | Una pausa de anuncio de 6–10 s a la mitad de un video entregado (mesa o 3D), con la misma voz; guarda la versión sin anuncio | `flujo-anuncio.md` | `<entrega>/sin_anuncio/` · `anuncio.json` |
| `/carrusel <slug\|ultimo\|carpeta> [9:16]` | 5–10 láminas 4:5 y su 9:16 desde un hilo o un dato; sin voz, créditos ni agentes | `flujo-carrusel.md` | `<original>/carrusel/` · `carruseles.json` |
| `/agenda [hoy\|semana\|AAAA-MM-DD] [replan]` | El content manager: qué se publica cada día, dónde, cuándo y qué producir | `flujo-agenda.md` | `agenda/<AAAA-Wnn>/` |
| `/analyze-improve [plataformas] [desde:…]` | Mide lo publicado (Chrome, solo lectura), lo alinea con las escenas y propone mejoras | `flujo-analisis.md` | `memoria/metricas.json` |
| `/videos-comprados [nuevo\|<proyecto> [video]]` | Videos 3D que compra un cliente, de la cotización a la entrega; nada suyo va a git, redes ni `memoria/` | `videos-comprados/README.md` | `videos-comprados/proyectos/` |

Sufijos comunes: `sin-voz` (voz falsa, 0 créditos, sin entrega), `fixture` (la maqueta
del flujo, sin web ni créditos: `make <flujo>-fixture`) y `smoke` (corrida corta con web). Los mp4 quedan fuera de git.
`/noticias` y `/semana` se retiraron el 2026-11-14 (histórico en `noticias/`).

## Reglas de oro

1. **Ninguna cifra `no_confirmada` aparece en una pieza.** Solo `verificada|ajustada`, y manda `valor_final` (y
   `serie_final`/`partes_final`: el valor original de una ajustada ya no respalda nada). Cada cifra lleva evidencia (url
   + cita + archivo local) y, si es derivada, `calculo`; el verificador busca segunda fuente por niveles y cierra con
   `scripts/verificacion.py` en 0 fallas; tras el guion, un **rechequeo** adversarial revisa lo que sostiene la
   conclusión. No inventar, extrapolar ni redondear lo que la fuente no redondea.
2. **Los agentes no leen JSON de sesión enteros ni código**: usan los digestos (`scripts/digesto.py`, `<flujo>.py
   digesto`), `scripts/fuentes.py` y los límites de su directiva. Presupuestos por rol en `referencias/roles/`; un rol
   con modos lee su núcleo y **solo el archivo de su modo** (`referencias/roles/<rol>/<modo>.md`).
3. **`guion.json` es la fuente de verdad.** Las tarjetas se regeneran con `scripts/materializar.py`; nadie edita
   `tuit_N.html` a mano. Los visualistas escriben solo `tuit_N.ajuste.json`; consolida el productor, único escritor de
   `guion.json` desde entonces. En video, un guion aprobado se cambia con `aplicar` o con un retoque del Workflow, nunca
   a mano.
4. **Cero dependencias externas en lo que se renderiza** (ni `https://` ni emoji). Fuentes tipográficas desde
   `design/fonts/`; colores solo por variables (ningún hex en plantillas, páginas de escena ni animaciones). El pie
   lleva siempre «Fuente: …» y el handle. **Sin Playwright MCP** (descargas con `make tabla`, `make pdf`,
   `fetch_api.py`, cacheadas).
5. **Una paleta por pieza**, elegida por tema. El **estilo** no se elige: tarjetas y videos en **Noche**;
   `/investigacion` en clásico (`referencias/diseno/sistema.md`). T1 siempre con texto (40–280 de peso X, sin enlaces,
   gancho `hook_tipo`); con imagen ≤ 200; el texto nunca repite la tarjeta. Los **modos** no crean tipos: `guion.tipo`
   es `hilo` o `dato` y `guion.modo` (tabla `MODOS` en cada workflow, espejo en `ensamblar.py`) fuerza gancho,
   plantillas y gates; `scripts/check_workflows.py` mantiene las constantes alineadas.
6. **Los gates viven en código** (los workflows, `ensamblar.py --check`, `render.js --check`, `validate.py`,
   `<flujo>.py guion --check`, `plano --check`), sobre los datos y nunca sobre píxeles. Una pieza que no pasa su gate
   de coherencia se entrega `incompleto`, nunca `listo`.
7. **El agente nunca publica.** `memoria/` la escribe solo `scripts/memoria.py` (un registro por flujo; nunca en
   smoke ni fixture), salvo `memoria/metricas.json`, que escribe solo `scripts/metricas.py`. `ideas/banco.json` lo
   escribe solo `scripts/ideas.py`, `ideas/calendario.json` solo `scripts/calendario.py` y `agenda/` solo
   `scripts/agenda.py`.
8. **Al terminar cualquier corrida**: `make validate` sale 0; `make costo` mide la corrida y, en un video, `costo.py
   --registrar` la guarda en `memoria/costos.json` (de ahí salen las medianas que usa `/agenda`).
9. **Los videos nunca generan música ni efectos**: solo `design/musica/catalogo.json` y `design/sfx/catalogo.json`; la
   música se elige por **tema** y la biblioteca crece solo cuando el usuario lo pide. Cada número de la locución tiene
   respaldo (V2). El guion pasa la estructura de retención (V9): un gancho que cumple R1–R18 de
   `referencias/ganchos.md` (se lee en silencio, sujeto reconocible, «Guatemala» en ≤ 6 s, voz ≤ 6 s con verbo, medida también
   sobre la voz real; familia y visual que rotan **sobre todo el feed**, no por flujo); una promesa que abre una pregunta de la historia, **nunca anuncia el video** («al final», «vas
   a ver», «quédate») y se paga en el último tercio, con su bisagra antes del giro (`referencias/promesas.md`, P1–P6);
   ninguna frase de plantilla repetida entre videos (C11); un cierre que dice la consecuencia, no anuncia el final
   y se lee como se oye (`referencias/cierres.md`, F1–F11). El **crítico de retención aprueba el guion antes de gastar créditos**. Todo lo
   visible queda en la zona segura (V13); la voz nunca se corta, estira ni pausa dentro de un nombre, una sigla o una
   cifra (V16); cada video sale en 9:16 y 4:5 con un caption por plataforma.
10. **Al final de cada video** el reporte termina con «Mejoras al framework» (o «ninguna»): lo que se trabó y el tipo
    de arreglo que pide (`referencias/fragmentos/mejoras.md`). Se registran con `memoria.py --mejoras` y **no se aplican sin que el
    usuario lo pida**. El crítico prueba cada arreglo de texto con `probar` antes de escribirlo.
11. **El usuario elige el gancho y el cierre de cada video** entre 5 opciones distintas, o dicta el suyo. Los workflows
    se detienen tras la selección (`veredicto: "elegir_gancho"`) y devuelven 5 `cierres` antes de la voz; el crítico
    solo recomienda (`args.auto` deja su recomendación). Toda decisión del usuario se pregunta con AskUserQuestion,
    nunca en texto (`referencias/fragmentos/preguntas.md`, D8).

## Decisiones del usuario

Mandan sobre el criterio de cualquier agente. La fecha dice desde cuándo; la guía trae el detalle y sus gates.

- **Nunca «en suma»** en hilos, datos ni informes; la sección de cierre se titula «Conclusiones» (G2, I3).
- **Sin cara, voz El Faraon 4** (`eleven_multilingual_v2`, cifras en palabras), barra de progreso, «Sígueme en» en el
  cierre, 9:16 + 4:5 (`flujo-video.md`).
- **2026-10-26 · /historia**: el gancho nombra al protagonista y lleva su foto (obligatoria, H10–H12); foto de
  referencia con su crédito, **nunca un icono**; cierre `legado`: lo que la gente hace hoy con lo que la historia dejó.
- **2026-10-27 · narración de corrido primero**: el guionista escribe la narración por actos y luego la reparte en
  escenas sin cambiar una palabra; la voz se graba por secuencias; atribución hablada solo para lo contestado, los
  alegatos y las citas (`flujo-historia.md`; desde entonces también en `/video` y `/explica`).
- **2026-10-28 · estilo Noche** para tarjetas y videos; `/investigacion` queda en clásico (`diseno/sistema.md`).
- **2026-11-02 · la promesa nunca anuncia el video**; sus formas rotan (`promesas.md`).
- **2026-11-03 · el usuario elige gancho y cierre** (regla 11). **Sin noticieros.** Con la primera medición
  (`/analyze-improve`): R14, escena 2 ≤ 12 s (P5), cierre de ≤ 160 caracteres que no anuncia el final (F9) y
  `caption.md` en bloques (`flujo-analisis.md`).
- **2026-11-04 · cada hilo entrega `redes/`** (4:5 y 9:16 por tarjeta, H4). Los hilos explicativos llevan contexto:
  fecha, actor, cita y consecuencia por tuit (`flujo-hilo.md`).
- **2026-11-05 · /serie**: la parte que no es la última cierra con un puente y la voz invita («Sígueme: en la segunda
  parte…»); desde la parte 2, «Empieza por la Parte 1 · fijada en mi perfil» (SE8–SE9, `flujo-serie.md`).
- **2026-11-07 · cámara quieta**: la imagen cambia cuando cambia el tema, nunca por reloj. **Sin tomas de video**: una
  declaración va como cita leída por la voz. Las animaciones no hacen nada antes de la voz (A2) y quedan quietas entre
  pasos (A1). La última parte de una serie lleva su resumen final (SE14).
- **2026-11-08 · /youtube-long es un montaje**, no un guion nuevo: escenas ya grabadas, con solo las
  uniones y la promesa grabadas de nuevo; el usuario aprueba el montaje y la miniatura (`flujo-youtube.md`).
- **2026-11-09 · en una serie cada parte trae lo nuevo** (SE15–SE16) y ninguna parte se graba hasta revisar la serie
  completa (SE17). **Color y música por tema**, no por costumbre (H8p, H8m); dos escenas seguidas nunca repiten imagen
  (H7b).
- **2026-11-10 · recompensa y tensión**: «Sígueme» a mitad del video (V25); la pregunta de la promesa sale en pantalla
  **solo en el pago** (P6); cada tercio abre o paga algo (H25); una foto fija ≤ 12 s (H26). «Revisa y mejora» incluye
  mejoras generales.
- **2026-11-12 · «interactivo» = escenas con archivos reales** (mapa vial, fotos,
  documentos, departamentos), no controles para el espectador (`flujo-historia.md`).
- **2026-11-13 · dinamismo = entra en pantalla lo que la voz nombra**; nunca mover la cámara ni escalar una escena para
  aparentar ritmo. Un piloto antes de rehacer algo grande.
- **2026-11-14 · todo video vertical va en mesa de archivo** (abajo). **/video-3d**: three.js o Blender sobre
  HyperFrames (Remotion quedó fuera); **un estilo por mundo**, lo elige el orquestador entre ocho y pregunta si no
  está seguro; dentro de la maqueta la cámara sí se mueve; el gancho es un evento 3D en el cuadro cero y cada toma nace
  en una frase de la voz; los geodatos se verifican como las cifras; «Maqueta · no a escala» es opcional
  (`flujo-video3d.md`).
- **2026-11-18 · Portada A y la mesa con oficio**: el cuadro 0 es la foto a sangre en duotono con el número de la
  parte y se encoge hasta su sitio en la mesa (la única escala animada); un sonido por tipo de pieza (30 efectos) y nada
  entra igual dos veces seguidas.
- **2026-11-21 · lo que no se pudo verificar no se dice**: ni en la voz, la pantalla, el cierre ni los captions; el hilo
  sin pagar queda fuera sin mencionarlo (H17 `fuera`, H37 en `historia.py guion --check`).
- **2026-11-27 · el estilo 3D se decide por mundo y nunca al azar**: el dominante de los últimos videos se compara
  ante el usuario (C3D1). **Serie 3D de 2 o 3 partes solo si el usuario la pide**, dentro de `/video-3d` (S3D1–S3D7,
  `flujo-video3d.md`).

- **2026-11-30 · en /video-3d el mapa es un momento**: lo que tiene cuerpo (una presa, unas torres) se ve primero de
  cerca y en 3D; el mapa del país entra ≤ 8 s para decir dónde y no abre el video, salvo que lo contado sea el territorio
  (`mapa_razon`). **2026-12-09**: ese dónde va país → departamento → punto (pieza `ubicacion`; C3D20, `flujo-video3d.md`).

- **2026-12-05 · series de 2–3 partes de hasta 6 min**, en `/serie` y en `/video-3d`: las partes van a TikTok, Instagram
  y Facebook, nunca a YouTube; a YouTube va solo el video completo (`/youtube-long`). Lo empezado antes conserva sus
  reglas (`video.SERIE_LARGA_DESDE`; `flujo-serie.md`). **2026-12-08: cada parte, hasta 3 min** (Instagram), también en 3D;
  lo que le falte al video de YouTube para sus 8 min lo agrega `/youtube-long` con información nueva.

- **2026-12-06 · el temario y el sello**: la parte 1 de una serie dice tras la intro qué cuenta cada parte (voz + lista);
  cada parte abre con «PARTE N DE M» grande 3 s (desde la 2, «Empieza por la Parte 1») y después una etiqueta chica
  (SE21–SE22, S3D2, S3D8; `flujo-serie.md`).

- **2026-12-07 · /relieve dice por qué**: la voz nombra los 8 de arriba y los 8 de abajo y explica con hechos verificados
  por qué cada extremo está ahí (una razón por lado basta); los 3 de cada punta dicen su valor y los demás lo llevan en el
  mapa (RL5–RL7, `flujo-video3d.md`).

- **2026-11-30 · /noticia-express**: un hecho, no un noticiero. Siempre 3D y bien detallado, con plantilla
  aprobada o a medida (≤ 3 mundos, 2026-12-14); el hecho central con 1 fuente oficial o 2 medios de grupos distintos; lo
  de una sola fuente, atribuido y «Preliminar» con su hora de corte; una sola parada; extra en `/agenda` (NX1–NX10).
  **2026-12-08 · /noticia-express-historia**: su versión 2D; foto siempre en el cuadro 0 (XH1–XH5).

- **2026-11-30 · anuncios**: solo si el usuario escribe `anuncio:<marca>` o `anuncio:libre` (el «sin anunciante» tampoco entra
  solo); una pausa de 6–10 s a la mitad, con el amarillo que es solo suyo; nunca en videos de menos de 60 s; se guarda
  la versión sin anuncio; todo cierre «Sígueme en» muestra «Si quieres anunciarte con nosotros, mándanos mensaje.»
  (AD1–AD8, `flujo-anuncio.md`).

- **2026-12-10 · personajes 3D** (`design/personajes/`): hechos en el motor; un traje de pueblo solo se dibuja verificado
  y en su pueblo; la piel, por instancia (`referencias/diseno/personajes.md`).

- **2026-12-15 · la apertura del gancho**: «En Guatemala, …» vale en todo flujo; las opciones abren distinto y traen
  una pregunta («¿Por qué…?») de respuesta verificada; repetir solo se avisa (R16–R18, `ganchos.md`).

## La mesa de archivo

El lenguaje de todos los videos menos `/video-3d` (`referencias/flujo-mesa.md`; motor HyperFrames: `scripts/mesa.py`,
`video_hf.py` en vertical, `youtube_hf.py` en 16:9).

- **Con cada oración entra una pieza que la voz nombra** (foto, recorte de prensa, página de documento, ficha de
  persona o institución, lugar en el mapa, fecha, cifra con su rótulo, red de personas, barra) **y se queda quieta**.
  La cámara no se mueve.
- **Paso «Plano»**: después de la voz real (`tiempos`) y antes de `grabar`, el Workflow `plano` lanza al
  `video-realizador`, que escribe `plano.json` y deja `<flujo>.py plano <TRABAJO> --check --hoja` en 0 (MV1–MV26; en
  16:9, YT13–YT26). Lo que falle en pantalla se arregla en el plano, nunca en el guion ni en la voz.
- **Lo que no tiene pieza propia va como tablero** (`cuenta`, `explica`, `tarjeta`, `ranking`, `mapa`, `escala`,
  `tiempo`, `hemiciclo`, `vias`…), grabado limpio con el motor propio (`scripts/video_grabar.js`).
- **Repliegue por corte** cuando la pieza que entra no cabe; nunca para dar ritmo, nunca animando la escala.
- **Tiempo de lectura** (MV8): un texto queda al frente ≥ 0.5 s + 0.3 s por palabra que la voz no dice.
- **Una maqueta 3D puede vivir dentro de una mesa** (bloque `maqueta` del plano; ≤ 2 por video vertical).
- **Miniaturas 3D** (2026-11-18): piezas low poly de three.js entre los papeles (módulo de clase `miniatura`, `MESA_3D`);
  hay biblioteca y el `mesa-constructor` puede hacer otras; ≤ 2 por video, giro único ≤ 15° y quietas.
- **La mesa con oficio** (2026-11-18, arriba): lo que la mesa no sabe dibujar lo escribe el `mesa-constructor`
  (`video/mesa/modulos/`, `flujo-mesa.md` § 3c). También en el 16:9 de `/youtube-long` (Portada A, YT26).
- **Render con un solo proceso** (`--workers 1`: con varios el video tiembla) y un render a la vez. Un trabajo empezado
  con un motor (`video.json → realizacion`) termina con él.
- **De la voz al video en un comando**: `<flujo>.py producir <TRABAJO>` corre la cadena, se detiene con código 3 a
  esperar el plano y reanuda donde quedó (`referencias/fragmentos/producir.md`).

## Mantenimiento

- Tras cualquier cambio: `make validate`, `python3 scripts/check_workflows.py`, `python3 scripts/armar_workflows.py
  --check`, `python3 scripts/check_docs.py` y `make test RAPIDO=1` (sin `RAPIDO`, también los renders). `make doctor`
  comprueba el entorno.
- El código común de los workflows vive en `scripts/workflow_comun.js`; `armar_workflows.py` lo copia en cada uno.
- Los agentes y los workflows se registran al arrancar Claude Code: tras crear o editar `.claude/agents/` o
  `.claude/workflows/`, **reiniciar**. Si un Workflow falla con «agente no registrado», se reinicia; no se relanza con
  `permitir_fallback` (triplica el contexto).
- La voz sale del MCP de ElevenLabs con un solo protocolo: `referencias/fragmentos/voz-mcp.md`.
- `make podar-intermedios` lista los intermedios de lo ya entregado (≈ 30 GB en `sesiones/`); solo borra con
  `CONFIRMAR=1`, y eso lo decide el usuario.
- Este archivo no pasa de ≈ 3,000 palabras (`check_docs.py`, D1): lo nuevo va a la guía de su flujo y a
  `referencias/mapa.md`; aquí, a lo más una línea.

## Convenciones

- Todo en español; nombres de archivo en minúsculas sin tildes. Scripts Python de stdlib pura con `argparse` y
  `--help`; exit 0 ok · 1 fallo · 2 uso incorrecto (· 3 pausa por el plano en `producir`).
- Las cifras en `visual.datos` van crudas y en la unidad de la fuente; el formato lo pone `datos.formato`.
- Slug: minúsculas, sin tildes, guiones, sin fecha; la carpeta de entrega antepone la fecha; las rutas en retornos y
  memoria son relativas a la raíz.
- `sesiones/<slug>/` es la memoria de trabajo (fuera de git salvo las maquetas `_fixture*`); `sesiones/_descargas/`
  es la caché de descargas.
