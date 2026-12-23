---
description: Un video vertical 100 % en 3D, la «maqueta que vuela» (9:16 + 4:5, de 45 s a 3 min; una parte de serie, hasta 3 min y sin YouTube), para temas donde el lugar o el mecanismo se entienden mejor viéndolos moverse: una cámara recorre un mundo simple mientras la voz cuenta (uso — /video-3d &lt;tema|desde:&lt;pieza&gt;&gt; [serie de 2–3 partes, solo si se pide] [sin-voz])
---

# /video-3d $ARGUMENTS

- `anuncio:<marca>` o `anuncio:libre` (el espacio sin anunciante): **solo si viene en los argumentos**, tras la entrega normal sigue `referencias/fragmentos/anuncio.md` (el video se vuelve a grabar con la pausa de anuncio y se guarda la versión sin él). Sin el sufijo no hay anuncio: no lo propongas ni lo añadas.

Guía completa: `referencias/flujo-video3d.md` (léela antes de empezar). Contrato del motor:
`referencias/diseno/maqueta3d.md`. El guion lo escribe el Workflow `video3d` (director, constructor y crítico); la sesión prepara, investiga, pregunta y produce.
**Cada parada se pregunta con AskUserQuestion** (`referencias/fragmentos/preguntas.md`; usuario, 2026-12-07): el texto de
antes solo da las rutas, lo comprobado y la recomendación; las decisiones de la parada van juntas en una llamada.

**`tendencia:<id>`** (el video sale de `/trending`; `referencias/fragmentos/tendencia.md`): tras `preparar`, `python3
scripts/trending.py expediente <id> --trabajo <TRABAJO>`. Lo ya encontrado entra al digesto de los investigadores como
pistas que se confirman, el reloj dice para cuándo tiene que estar listo y la tendencia se marca sola al registrar la
entrega.

1. **Preflight.** `make doctor`. Decide si el tema es de 3D: **el lugar o el mecanismo se entienden mejor viéndolos
   moverse** (una falla, una ruta, un barrio; cómo se forma una cola, cómo viaja una señal). Si no, propón el flujo que sí le
   toca y no sigas.
   **¿Es una serie?** Solo si el usuario lo dice en su pedido («serie», «en 2/3 partes», «parte 2 de 3», o el nombre de
   una serie del § 11 de `ideas/video-3d.md`): nunca la infieras del tema ni la propongas a mitad de la corrida. Si la
   pide: tope 3 partes (ninguna serie pasa de 3); cada parte dura hasta 180 s (`--duracion`, con `--serie`; el tope de Instagram, 2026-12-08) y va a
   TikTok, Instagram y Facebook, **nunca a YouTube** (caption sin `shorts`); acuerda con él el plan (título de la serie y, por parte, título, lo nuevo y
   el puente) y sigue «Serie 3D» de la guía: `preparar … --serie <slug> --parte N --de M` por parte, una investigación
   compartida, el Workflow por parte con `args.serie = {slug, parte, de, titulo, puente}` y **`video3d.py serie <slug>
   --check` en 0 antes de grabar cualquier voz** (S3D7). Prepara las M partes antes del Workflow de la parte 1: su
   **temario** (S3D8, usuario 2026-12-06) nombra las otras partes tras el gancho; cada parte abre con el **sello**
   «PARTE N DE M» que pone el script (S3D2: el kicker del gancho ya no dice la parte). Si una parte ya está entregada como
   video suelto, dilo: entra a la serie rehaciendo su gancho y su cierre, no tal cual.
2. **Preparar.** `python3 scripts/video3d.py preparar <slug> --tema "<tema>" --musica-tema <tema de MUSICA_TEMAS>
   [--desde <trabajo o entrega ya investigada>] [--duracion 45]` (de 20 a 180 s: hasta 3 min, como los demás videos; una parte de serie, también hasta 180 s; elige la duración por lo que hay que recorrer, y un estilo de Blender en un video largo tarda más de una hora por formato). Con `desde:` se reutilizan las cifras verificadas.
3. **Investigación.** Lo que falte se investiga y verifica con los agentes de /historia (`historia-investigador` ⇢
   `historia-verificador`, cita literal guardada con `historia.py leer`). **Los geodatos también se verifican**: qué
   tramo, de dónde a dónde, hacia dónde. Los agentes **sí corren** `historia.py digesto <TRABAJO> --para
   investigador|verificador --eje <eje>` y `hechos --check` en un TRABAJO 3D (sin fotos: H7 y H12 no aplican; el brief
   del eje va en el prompt: «El brief de la investigación» en la guía). Solo el verificador de la referencia visual,
   dentro del Workflow, no lo corre. Suma lo verificado con `video3d.py datos <TRABAJO> --sumar <archivo>` (suma también el año de cada hecho
   fechado como cifra `anio-AAAA`: lo que la voz dirá) y anota en el guion lo que NO se puede dibujar (`no_afirmar`).
   **Si el tema es hipotético** («¿Qué pasaría si…?», formato 5 de `ideas/video-3d.md`), la investigación es de los
   agentes `hipotesis-investigador` ⇢ `hipotesis-verificador` (lo calculado, las dependencias, el precedente, los casos de
   otros países y las proyecciones, cada uno con su `escenario.papel`), no de los de /historia; y el Workflow lleva
   `modo: "hipotesis"`: el director lo lee como su guía de saga (`referencias/roles/video3d-director/hipotesis.md`:
   gancho en condicional y sin fecha), no como un pedido en `angulo`. Usuario, 2026-11-18.
4. **Workflow `video3d`** (0 créditos; `.claude/workflows/video3d.js`): `{trabajo: <TRABAJO>, tema: "<tema>", angulo?,
   modo?}`. `angulo` es solo lo que pidió el usuario; `modo` (`pueblo`, `relieve`, `hipotesis`) es el de `video3d.json` y
   le da al director su guía de saga (`express` llega solo desde `/noticia-express` a medida: a lo más 3 mundos y una
   sola parada). El director lee su núcleo y solo el archivo de su modo, y pide el digesto de ese
   modo (`video3d.py digesto <TRABAJO> --para director --modo …`, m585): no le pases la guía del flujo ni el digesto entero.
   La sesión ya no escribe a mano la dirección, los ganchos, el guion ni el `maqueta.json`: el agente `video3d-director`
   escribe la **dirección visual por frase** (`direccion.json`: idea visual, criterio, escala `pais|ciudad|esquema`,
   estilo con razón y confianza, el verbo del catálogo que cuenta cada oración), un `maqueta-constructor` construye lo
   que el catálogo no tiene (sus `briefs`, ≤ 5 a la vez; `scripts/maqueta_modulo.py check` → `registrar`), el director
   escribe los 5 ganchos (`ganchos --check --cuadros`), el `video-critico` recomienda uno, el director escribe el guion
   (`guion --check`, `storyboard`), el crítico en «Modo 3D» lo revisa (≤ 2 pasadas) y el director propone 5 cierres.
   Además: un verificador por mundo de cerca busca la **referencia visual** (cómo es ese lugar en la realidad) antes de
   construir; el constructor recibe ≤ 5 encargos por mundo; y el crítico revisa **cada escena** (detalle, vida, realismo,
   claridad) con su hoja: `video3d.py storyboard <TRABAJO>` deja una por mundo con su medida, en 9:16
   (`escenas/<tramo>/hoja_9x16.jpg`) y en 4:5 (`escenas_4x5/<tramo>/hoja_4x5.jpg`), junto a las del storyboard
   (`storyboard/`, `storyboard_4x5/`); `python3 scripts/maqueta3d.py escena <TRABAJO>/maqueta.json` solo la mide.
   **Retoque visual** (el video ya tiene voz y el usuario quiere cambiar lo que se ve): `{trabajo, tema, desde:
   "retoque_visual", notas: "<lo que pidió>"}` → `retoque_listo`; luego `video3d.py producir <TRABAJO> --desde render`.
5. **El estilo, si hay duda o si se repite el dominante** (`veredicto: "elegir_estilo"`; C3D1: un estilo global que va
   en ≥ 3 de los últimos 6 videos no se repite sin enseñarle al usuario otro candidato): muestra al usuario los cuadros de `<TRABAJO>/estilos/<id>/`
   de cada candidato con la `razon` y pregunta con AskUserQuestion (un botón por candidato, `preview` con la razón; las capas del plano, en la misma llamada); reanuda con `resumeFromRunId` y los args de `reanudar`, con `estilo` (un id, o `{mundo: estilo}` tal cual `propuesta_por_mundo`, m349). Un estilo por mundo (con varios mundos, cada uno el suyo si hace sentido). Con `plano`, **pregunta siempre** si
   quiere todas las capas o una versión limpia (`mundo.capas`: `curvas`, `batimetria`, `reticula`), con el mismo cuadro
   en las dos. **Esa pregunta no es una parada propia del Workflow** (m594): hazla aquí si `plano` es candidato, o en la
   parada del gancho si el Workflow no paró por el estilo (ahí el retorno trae `capas_plano`); la respuesta va en
   `args.pistas` («capas de plano: limpio, sin curvas ni batimetria»). Si el video habla de una frontera o sale del país, la pieza `frontera` lleva `vecinos: true`.
   **Reanudar, siempre igual** (m589): cada parada trae `reanudar`, los args de esa corrida tal cual con un marcador
   `<…>` donde decide el usuario. Cópialo entero, llena los marcadores y relanza con `resumeFromRunId`; no repitas los
   args a mano (si falta `datos` o `pistas`, el guion se rehace). Si una fase falla tras sus reparaciones y arreglas la
   causa fuera (un gate, un dato), **no lances una corrida nueva**: el error termina con «REANUDAR» y los args con su
   `reintento`, que fuerza solo esa fase.
6. **El gancho** (`veredicto: "elegir_gancho"`): da las rutas de las hojas de `<TRABAJO>/ganchos/<id>/` (míralas tú) y
   pregunta con AskUserQuestion: 4 botones con `preview` (titular, voz, lo que se ve), el recomendado del crítico
   primero, el quinto escrito en la pregunta y «Otro» para dictar el suyo (`fragmentos/preguntas.md`); la familia
   marcada «NO REPETIR» (G3D2) lo dice en su `description`. Reanuda con `reanudar` y su `gancho`.
   `args.auto` deja la recomendación del crítico (solo si el usuario lo pide).
7. **El cierre** (`veredicto: "elegir_cierre"`, `cierres`, `mejoras`): el usuario elige uno de los 5 o dicta el suyo, y
   dice cuáles de las `mejoras` sin probar del crítico quiere y qué cambiaría del texto. Reanuda con `resumeFromRunId`
   y los args de `reanudar`, con `cierre` (el id `c1`…`c5` o el texto dictado) y, si los pidió, los de
   `reanudar_opcional`: `mejoras_aprobadas` (`true` o sus números: 1 = la primera) y `correcciones_texto` (lo anterior
   sale de la caché): el director pone el cierre, aplica las mejoras, rehace el caption desde el cierre elegido y deja
   `guion --check` y el storyboard → `listo_para_voz` (con `sin_aplicar[]` para el reporte). Esta fase («Antes de la
   voz») no tiene todavía una corrida real: en la primera, mira su retorno con cuidado y anota lo que falle.
   **Antes de que elija** (m591), enséñale `ver` (el storyboard y una hoja por mundo, 9:16 y 4:5; si `ver.hojas` es
   null, `video3d.py ver <TRABAJO> --generar`) y la línea de `mapa` (C3D20); si `previa.recomendada` (tema nuevo) o él
   la pide, súmala con `previa: true` y, tras `listo_para_voz`, corre sus `comandos` (una copia, voz falsa, ≈ 7 min),
   enséñale el video y borra la copia antes de la voz real. **Una sola llamada a AskUserQuestion** con hasta 4
   preguntas: el cierre (4 botones con la frase final literal, el quinto en la pregunta), el sí al mapa si hay `AVISO
   C3D20`, las `mejoras` y correcciones (`multiSelect`) y la previa.
   **Parada única** (m584, solo si el usuario la pidió: `una_parada: true` en los args; el defecto son las dos paradas):
   el Workflow no para en el gancho y para una vez con `elegir_gancho_y_cierre` (ganchos, cierres, mejoras, `mapa`,
   `ver`, `previa`); reanuda con `reanudar` llenando `gancho` y `cierre` (`flujo-video3d.md`, «Parada única»). Nada de eso se hace ya a mano ni con agentes
   sueltos; un ajuste suelto posterior va con `video3d.py aplicar` (también `--elemento caption`, `--agregar`, `--voz`). Con
   `veredicto: "no_es_3d"`, propón el flujo de la `nota`.
   **Tres paradas ya no llegan casi nunca: el Workflow las resuelve dentro** (m583). Si al guion le falta una cifra, un
   verificador la busca, la suma con `datos --sumar` y el guion se repite (lo que no se verifica no entra); si el guion
   solo falla por M3D que arregla una pieza, el constructor tiene una vuelta más; si la última crítica solo bloquea con
   arreglos que el crítico ya probó, se aplican (`aprobado_por: "arreglos_probados"`; lo que el guion no acepte llega en
   `mejoras`). Solo si eso no alcanza vuelven: `"corregir"` (decide con el usuario las `faltas_pendientes`; si las
   aprueba, reanuda con `args.correcciones_aprobadas` y el Workflow sigue a los cierres, m363); `"construir"` (lanza al
   constructor con los `briefs`, o ajusta la pieza, y reanuda con `args.pistas`, m369); y `"faltan_datos"` (revisa las
   de `faltan`, lo que ya se buscó en `verificado_dentro` y su `archivo_datos`, súmalas con `datos --sumar` y reanuda con
   `resumeFromRunId` y los args de `reanudar` tal cual: traen el `reintento` de la fase; solo sin verificador, en un
   fixture o con `sin_web`, piden `datos` = lo que sumaste).
   Los avisos `NÚCLEO` del Workflow son cambios que el constructor no pudo hacer en `motor.js`: anótalos en «Mejoras al
   framework».
8. **Voz.** **Antes de gastar créditos, el mapa** (C3D20; usuario, 2026-11-30: el mapa del país es un momento, primero
   se ve la cosa en 3D como es): lee la línea «mapa del país: X s (Y %)» de `video3d.py guion <TRABAJO> --check`. Si
   trae `AVISO C3D20` (un mapa con `mapa_razon` que pasa de 30 % del video), enséñale al usuario el storyboard, los
   segundos y la razón, y espera su sí (AskUserQuestion; si ya lo dio en la parada del cierre, no se repite); si no lo convence, vuelve al Workflow con esas notas.
   Sigue `referencias/fragmentos/voz-mcp.md` con `<script>` = `video3d.py` y el flow «Video 3D · <slug>»: `video3d.py
   voz <TRABAJO> --plan` imprime las llamadas lote por lote, cada lote descargado antes del siguiente. Si el MCP se cae
   a mitad, no relances nada: «Si el MCP se cae a mitad» en ese fragmento (`voz --pendientes --plan`, y una previa con
   `voz-falsa --previa` si tarda). La escucha (V11: whisper transcribe la voz sin el guion; una falta se arregla con
   una retoma de esa escena) ya no se corre aquí: es el segundo paso de `producir`. Con `sin-voz`: `video3d.py voz-falsa
   <TRABAJO>` y `producir --sin-escucha` (sin entrega).
9. **Tiempos, render y montaje.** En un comando: `python3 scripts/video3d.py producir <TRABAJO>` (`tiempos` → `escuchar` →
   `render` → `montar` → `revisar`, reanudable; `referencias/fragmentos/producir.md`). Con `--entregar` sigue solo con el paso 10
   cuando la cadena termina bien (úsalo cuando ya viste una previa o el video no necesita otra mirada; si no, mira
   primero el resultado y entrega después con `producir <TRABAJO> --entregar`, que no rehace lo hecho). Paso a paso: `video3d.py tiempos` → `render` → `montar` (9:16 y 4:5). `montar` deja también
   `salida/subtitulos.srt` y `salida/portada.png` (el cuadro cero sin subtítulos; la del 4:5, `salida/portada_4x5.png`). **Mira el movimiento antes de entregar** (el estándar de lo 3D, 2026-12-12): el último paso de `producir` (`python3 scripts/video3d.py revisar
   <TRABAJO>`) saca del mp4 las tiras de movimiento (cuadros seguidos alrededor de cada señal, en `revision/`); léelas
   todas: ¿algo salta de sitio de un cuadro al siguiente, parpadea, entra de golpe o todo a la vez, o un rótulo se
   separa de su parte? Un cuadro suelto no lo dice. Mira también las dos portadas. Si un gate M3D falla con la voz real (una marca que pisa el titular,
   una clave de cámara), se ajusta lo que se VE con `video3d.py aplicar <TRABAJO> --escena N --elemento marcas:0 --set
   dura=2.0 --por "<la falla>"` (rastro en `guion.ajustes`; corre `guion --check` y `tiempos` y deshace si fallan), nunca
   editando `guion.json` a mano; luego `producir` reanuda.
10. **Entrega.** En un comando (m592): `python3 scripts/video3d.py producir <TRABAJO> --entregar` encadena `video3d.py
    entregar <TRABAJO>` → `videos3d/<fecha>-<slug>/` (video, 4:5, portada, `caption.md`, `.srt`, `tiempos.json`,
    fuentes) → `python3 scripts/memoria.py --video3d <entrega>` → costo medido: `python3 scripts/costo.py --registrar
    --pieza video3d-<slug> --flujo video3d --trabajo <TRABAJO> --entrega <entrega>` (corridas, agentes sueltos de la
    sesión y pasos de `producir.log`) → `validate.py` en 0; se detiene en el primero que falle y dice cuál. Los cuatro
    siguen existiendo sueltos. En una maqueta, en smoke o con voz falsa `--entregar` no corre nada (regla 7). Sin
    el 4:5, sin portada o sin caption no entrega (`--sin-4x5` solo si el usuario pide entregar el 9:16 solo). Nunca
    con voz falsa.
11. **Reporte.** Qué se entregó y dónde, tiempos y créditos, y «Mejoras al framework» (o «ninguna»), según
    `referencias/fragmentos/mejoras.md` (flujo `video3d`).

`make video3d-fixture` corre la maqueta de prueba de punta a punta sin créditos.
