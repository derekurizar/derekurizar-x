---
description: Un video vertical 100 % en 3D, la «maqueta que vuela» (9:16 + 4:5, de 45 s a 3 min), para temas donde el lugar o el mecanismo se entienden mejor viéndolos moverse: una cámara recorre un mundo simple mientras la voz cuenta (uso — /video-3d &lt;tema|desde:&lt;pieza&gt;&gt; [serie de 2–3 partes, solo si se pide] [sin-voz])
---

# /video-3d $ARGUMENTS

- `anuncio:<marca>` o `anuncio:libre` (el espacio sin anunciante): **solo si viene en los argumentos**, tras la entrega normal sigue `referencias/fragmentos/anuncio.md` (el video se vuelve a grabar con la pausa de anuncio y se guarda la versión sin él). Sin el sufijo no hay anuncio: no lo propongas ni lo añadas.

Guía completa: `referencias/flujo-video3d.md` (léela antes de empezar). Contrato del motor:
`referencias/diseno/maqueta3d.md`. El guion lo escribe el Workflow `video3d` (director, constructor y crítico); la sesión prepara, investiga, pregunta y produce.

1. **Preflight.** `make doctor`. Decide si el tema es de 3D: **el lugar o el mecanismo se entienden mejor viéndolos
   moverse** (una falla, una ruta, un barrio; cómo se forma una cola, cómo viaja una señal). Si no, propón el flujo que sí le
   toca y no sigas.
   **¿Es una serie?** Solo si el usuario lo dice en su pedido («serie», «en 2/3 partes», «parte 2 de 3», o el nombre de
   una serie del § 11 de `ideas/video-3d.md`): nunca la infieras del tema ni la propongas a mitad de la corrida. Si la
   pide: tope 3 partes (más es de `/serie`); acuerda con él el plan (título de la serie y, por parte, título, lo nuevo y
   el puente) y sigue «Serie 3D» de la guía: `preparar … --serie <slug> --parte N --de M` por parte, una investigación
   compartida, el Workflow por parte con `args.serie = {slug, parte, de, titulo, puente}` y **`video3d.py serie <slug>
   --check` en 0 antes de grabar cualquier voz** (S3D7). Si una parte ya está entregada como video suelto, dilo: entra a
   la serie rehaciendo su gancho y su cierre, no tal cual.
2. **Preparar.** `python3 scripts/video3d.py preparar <slug> --tema "<tema>" --musica-tema <tema de MUSICA_TEMAS>
   [--desde <trabajo o entrega ya investigada>] [--duracion 45]` (de 20 a 180 s: hasta 3 min, como los demás videos; elige la duración por lo que hay que recorrer, y un estilo de Blender en un video largo tarda más de una hora por formato). Con `desde:` se reutilizan las cifras verificadas.
3. **Investigación.** Lo que falte se investiga y verifica con los agentes de /historia (`historia-investigador` ⇢
   `historia-verificador`, cita literal guardada con `historia.py leer`). **Los geodatos también se verifican**: qué
   tramo, de dónde a dónde, hacia dónde. Los agentes usan `historia.py digesto <TRABAJO> --para investigador|verificador
   --eje <eje>` y `hechos --check` también en un TRABAJO 3D (sin fotos: H7 y H12 no aplican; el brief del eje va en el
   prompt). Suma lo verificado con `video3d.py datos <TRABAJO> --sumar <archivo>` (suma también el año de cada hecho
   fechado como cifra `anio-AAAA`: lo que la voz dirá) y anota en el guion lo que NO se puede dibujar (`no_afirmar`).
   **Si el tema es hipotético** («¿Qué pasaría si…?», formato 5 de `ideas/video-3d.md`), la investigación es de los
   agentes `hipotesis-investigador` ⇢ `hipotesis-verificador` (lo calculado, las dependencias, el precedente, los casos de
   otros países y las proyecciones, cada uno con su `escenario.papel`), no de los de /historia; y el `angulo` del
   Workflow pide al director su modo hipótesis (`referencias/roles/video3d-director/hipotesis.md`: gancho en condicional
   y sin fecha). Usuario, 2026-11-18.
4. **Workflow `video3d`** (0 créditos; `.claude/workflows/video3d.js`): `{trabajo: <TRABAJO>, tema: "<tema>", angulo?}`.
   La sesión ya no escribe a mano la dirección, los ganchos, el guion ni el `maqueta.json`: el agente `video3d-director`
   escribe la **dirección visual por frase** (`direccion.json`: idea visual, criterio, escala `pais|ciudad|esquema`,
   estilo con razón y confianza, el verbo del catálogo que cuenta cada oración), un `maqueta-constructor` construye lo
   que el catálogo no tiene (sus `briefs`, ≤ 3 a la vez; `scripts/maqueta_modulo.py check` → `registrar`), el director
   escribe los 5 ganchos (`ganchos --check --cuadros`), el `video-critico` recomienda uno, el director escribe el guion
   (`guion --check`, `storyboard`), el crítico en «Modo 3D» lo revisa (≤ 2 pasadas) y el director propone 5 cierres.
   Además: un verificador por mundo de cerca busca la **referencia visual** (cómo es ese lugar en la realidad) antes de
   construir; el constructor recibe ≤ 3 encargos por mundo; y el crítico revisa **cada escena** (detalle, vida, realismo,
   claridad) con su hoja. `python3 scripts/maqueta3d.py escena <TRABAJO>/maqueta.json --hoja` la mide y la dibuja.
   **Retoque visual** (el video ya tiene voz y el usuario quiere cambiar lo que se ve): `{trabajo, tema, desde:
   "retoque_visual", notas: "<lo que pidió>"}` → `retoque_listo`; luego `video3d.py producir <TRABAJO> --desde render`.
5. **El estilo, si hay duda o si se repite el dominante** (`veredicto: "elegir_estilo"`; C3D1: un estilo global que va
   en ≥ 3 de los últimos 6 videos no se repite sin enseñarle al usuario otro candidato): muestra al usuario los cuadros de `<TRABAJO>/estilos/<id>/`
   de cada candidato con la `razon`; reanuda con `resumeFromRunId` y `args.estilo` (un id, o `{mundo: estilo}` tal cual `propuesta_por_mundo`, m349). Un estilo por mundo (con varios mundos, cada uno el suyo si hace sentido). Con `plano`, **pregunta siempre** si
   quiere todas las capas o una versión limpia (`mundo.capas`: `curvas`, `batimetria`, `reticula`), con el mismo cuadro
   en las dos. Si el video habla de una frontera o sale del país, la pieza `frontera` lleva `vecinos: true`.
6. **El gancho** (`veredicto: "elegir_gancho"`): muéstrale las hojas de `<TRABAJO>/ganchos/<id>/` y la voz de cada uno
   (y la recomendación del crítico); reanuda con `args.gancho`. Si elige una familia marcada «NO REPETIR» (G3D2), díselo.
   `args.auto` deja la recomendación del crítico (solo si el usuario lo pide).
7. **El cierre** (`veredicto: "elegir_cierre"`, `cierres`, `mejoras`): el usuario elige uno de los 5 o dicta el suyo, y
   dice cuáles de las `mejoras` sin probar del crítico quiere y qué cambiaría del texto. Reanuda con `resumeFromRunId`
   y `args.cierre` (el id `c1`…`c5` o el texto dictado), `args.mejoras_aprobadas` (`true` o sus números: 1 = la
   primera) y `args.correcciones_texto`, **repitiendo los demás args tal cual** (lo anterior sale de la caché): el
   director pone el cierre, aplica las mejoras, rehace el caption desde el cierre elegido y deja `guion --check` y el
   storyboard → `listo_para_voz` (con `sin_aplicar[]` para el reporte). Nada de eso se hace ya a mano ni con agentes
   sueltos; un ajuste suelto posterior va con `video3d.py aplicar` (también `--elemento caption`, `--agregar`, `--voz`). Con
   `veredicto: "corregir"`, decide con el usuario las `faltas_pendientes` (si las aprueba, reanuda con
   `args.correcciones_aprobadas` y el Workflow sigue a los cierres, m363); con `"construir"` (el guion solo falla por M3D que
   arregla una pieza), lanza al constructor con los `briefs` y reanuda con `args.pistas` (m369); con `"no_es_3d"`, propón el flujo de la `nota`;
   con `"faltan_datos"` (al guion le falta una cifra en `base/datos.json`, que el director no escribe), revisa las de
   `faltan` (y su `archivo_datos`, si lo trae), súmalas con `datos --sumar` y reanuda con `resumeFromRunId` y
   `args.datos` = lo que sumaste.
   Los avisos `NÚCLEO` del Workflow son cambios que el constructor no pudo hacer en `motor.js`: anótalos en «Mejoras al
   framework».
8. **Voz.** **Antes de gastar créditos, el mapa** (C3D20; usuario, 2026-11-30: el mapa del país es un momento, primero
   se ve la cosa en 3D como es): lee la línea «mapa del país: X s (Y %)» de `video3d.py guion <TRABAJO> --check`. Si
   trae `AVISO C3D20` (un mapa con `mapa_razon` que pasa de 30 % del video), enséñale al usuario el storyboard, los
   segundos y la razón, y espera su sí; si no lo convence, vuelve al Workflow con esas notas.
   Sigue `referencias/fragmentos/voz-mcp.md` con `<script>` = `video3d.py` y el flow «Video 3D · <slug>».
   Luego `python3 scripts/video3d.py escuchar <TRABAJO>` (V11: whisper transcribe la voz sin el guion; una falta se
   arregla con una retoma de esa escena). Con `sin-voz`: `video3d.py voz-falsa <TRABAJO>` (sin escucha).
9. **Tiempos, render y montaje.** En un comando: `python3 scripts/video3d.py producir <TRABAJO>` (`tiempos` → `escuchar` →
   `render` → `montar`, reanudable; `referencias/fragmentos/producir.md`). Paso a paso: `video3d.py tiempos` → `render` → `montar` (9:16 y 4:5). `montar` deja también
   `salida/subtitulos.srt` y `salida/portada.png` (el cuadro cero sin subtítulos). Mira el resultado (una hoja de
   cuadros del mp4) y la portada antes de entregar. Si un gate M3D falla con la voz real (una marca que pisa el titular,
   una clave de cámara), se ajusta lo que se VE con `video3d.py aplicar <TRABAJO> --escena N --elemento marcas:0 --set
   dura=2.0 --por "<la falla>"` (rastro en `guion.ajustes`; corre `guion --check` y `tiempos` y deshace si fallan), nunca
   editando `guion.json` a mano; luego `producir` reanuda.
10. **Entrega.** `video3d.py entregar <TRABAJO>` → `videos3d/<fecha>-<slug>/` (video, 4:5, portada, `caption.md`,
    `.srt`, `tiempos.json`, fuentes) y `python3 scripts/memoria.py --video3d <entrega>`; `make validate` sale 0; costo medido: `python3 scripts/costo.py
    --registrar --pieza <id> --flujo video3d --entrega <entrega>`. Sin
    el 4:5, sin portada o sin caption no entrega (`--sin-4x5` solo si el usuario pide entregar el 9:16 solo). Nunca
    con voz falsa.
11. **Reporte.** Qué se entregó y dónde, tiempos y créditos, y «Mejoras al framework» (o «ninguna»), registradas con
    `memoria.py --mejoras` (flujo `video3d`).

`make video3d-fixture` corre la maqueta de prueba de punta a punta sin créditos.
