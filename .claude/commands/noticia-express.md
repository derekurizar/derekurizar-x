---
description: Un hecho que acaba de pasar (un temblor, una ley recién aprobada, un crimen, un desastre) en un video vertical 100 % en 3D de ≤ 60 s (9:16 + 4:5), con la información validada y lo preliminar marcado con su hora de corte; sale de una plantilla de escenario ya aprobada (≈ 45 min) o, si no hay de su tipo, se construye a medida (a lo más 3 mundos, ≈ 90 min), con una sola parada para elegir gancho y cierre (uso — /noticia-express &lt;qué pasó&gt; [sin-voz])
---

# /noticia-express $ARGUMENTS

**Las decisiones del usuario se preguntan con AskUserQuestion** (`referencias/fragmentos/preguntas.md`; usuario, 2026-12-07): el texto previo da las rutas, lo comprobado y la recomendación; la decisión va en la herramienta, nunca en una lista que termina en «dime cuál».

- `anuncio:…`: este flujo **nunca** lleva anuncio (videos de menos de 60 s); si lo piden, dilo y sigue sin él.

Guía completa: `referencias/flujo-express.md` (léela antes de empezar). Es el modo `express` de `/video-3d`
(`referencias/flujo-video3d.md`); lo propio vive en `scripts/express.py` (gates NX1–NX10). **Cada minuto cuenta**: no
abras caminos que la guía no pide.

**`tendencia:<id>`** (el video sale de `/trending`; `referencias/fragmentos/tendencia.md`): tras `preparar`, `python3
scripts/trending.py expediente <id> --trabajo <TRABAJO>`. Lo ya encontrado entra al digesto de los investigadores como
pistas que se confirman, el reloj dice para cuándo tiene que estar listo y la tendencia se marca sola al registrar la
entrega.

1. **Preflight.** `make doctor`. Decide el **tipo** del hecho (`sismo`, `ley`, `crimen`, `desastre`; a medida, también
   `justicia`, `politica`, `accidente`, `servicio`, `otro`) y mira si hay plantilla admitida: `python3 scripts/express.py
   plantillas <tipo>`. Hay **dos caminos** y los dos son 3D (usuario, 2026-12-14: la plantilla es un atajo, no un
   requisito):
   - **Con plantilla** del tipo: el mundo ya está hecho y aprobado (≈ 45 min).
   - **A medida** (no hay plantilla admitida del tipo, o el hecho es de otro tipo): el mundo se construye en la corrida,
     en **a lo más 3 mundos** y con la vara de cualquier `/video-3d`. **Dile el reloj al usuario en una línea y sigue,
     sin preguntar** («sin plantilla de este tipo: se construye a medida, ≈ 90 min; en 2D, `/noticia-express-historia`
     tarda ≈ 45»): el formato no se cambia por la prisa. Propón el 2D solo si ni el lugar ni el mecanismo se entienden
     mejor viéndolos (una renuncia, un fallo: personas y papeles).
   Para un sismo: `python3 scripts/express.py sismo` (hora, epicentro y magnitud del USGS, como apoyo).
2. **Preparar** (arranca el reloj). `python3 scripts/video3d.py preparar <slug> --tema "<qué pasó>" --modo express
   --musica-tema <tema de MUSICA_TEMAS> --duracion 50`; luego `python3 scripts/express.py evento <TRABAJO> --tipo <tipo>
   --que "<una frase>" --cuando AAAA-MM-DDTHH:MM --donde "<lugar>" [--depto … --lon … --lat …]` (**a medida, con
   `--a-medida`**) y, con plantilla, `python3 scripts/express.py plantilla <TRABAJO> <nombre>`.
3. **Con plantilla · Workflow `express`** (0 créditos; `.claude/workflows/express.js`): `{trabajo: <TRABAJO>, tema: "<qué
   pasó>", plantilla: "<nombre>"}`. Verifica (dos investigadores en paralelo y un verificador), el director rellena la
   plantilla y el crítico revisa una vez. Con `veredicto`:
   - `no_verificado`: el hecho central no tiene 1 fuente oficial ni 2 medios de grupos distintos. **No hay video.** Dile
     al usuario qué falta (las `fallas`) y cuándo valdría la pena volver a intentar.
   - `sin_plantilla`: el hecho no cabe en la plantilla (la `nota` dice por qué). Sigue **a medida** sin verificar de
     nuevo: `python3 scripts/express.py evento <TRABAJO> --a-medida`, dile el reloj al usuario y ve al Workflow
     `video3d` del paso 3b.
   - `elegir_gancho_y_cierre`: **la única parada**. Enséñale al usuario los 5 `ganchos` (titular y voz; el
     `recomendado` del crítico primero), los 5 `cierres`, la hoja del `storyboard`, las `faltas_pendientes` si quedan y
     la línea «mapa del país: X s» de `guion --check` (C3D20). Pregunta las dos cosas en UNA sola vez
     (AskUserQuestion con dos preguntas; cada una admite 4 opciones: pon el recomendado y otros tres, y escribe el
     quinto dentro de la pregunta para que lo pueda dictar en «Otro»). Si elige el gancho y el cierre que el guion ya
     trae (`gancho_del_guion`, `c1`), no hace falta reanudar: sigue a la voz. Si no, reanuda con `resumeFromRunId` y
     los args de `reanudar` (los de la corrida tal cual, con un marcador `<…>` en `gancho` y en `cierre`: llena los
     dos) → `listo_para_voz`. Las `mejoras` del crítico
     que acepte se aplican con `video3d.py aplicar` (`--voz`, `--borrar`, `--set`), antes de la voz.
   `args.auto` salta la parada con la recomendación del crítico: **solo si el usuario lo pidió**.
   Si una fase falla tras sus reparaciones y la causa se arregla fuera (un gate, un dato), **no se lanza una corrida
   nueva**: el error termina con «REANUDAR» y los args con su `reintento`, que fuerza solo esa fase (m589; en
   sismo-tiquisate una corrida nueva costó 9.4 M de tokens).
   **3b. A medida · dos Workflows** (0 créditos; `referencias/flujo-express.md` § «A medida»):
   - `express` con `{trabajo: <TRABAJO>, tema: "<qué pasó>", solo_verificar: true}`: la misma Verificación, sin
     plantilla → `no_verificado` (no hay video) o `verificado`.
   - `video3d` con `{trabajo: <TRABAJO>, tema: "<qué pasó>", modo: "express"}` (`angulo`, solo lo que pidió el usuario):
     el director diseña a lo más 3 mundos, un verificador busca la referencia visual de cada mundo de cerca, el
     `maqueta-constructor` hace lo que el catálogo no tiene y el crítico revisa con la vara de cualquier `/video-3d`
     (cada mundo de cerca ≥ 3, detalle ≥ 4). Para **una vez**, con `elegir_gancho_y_cierre`: lo mismo que arriba y,
     antes de preguntar, enséñale `ver` (el storyboard y una hoja por mundo): es la primera vez que ese mundo existe.
     `elegir_estilo` llega solo si el director duda o el estilo dominante se repite (C3D1; `/video-3d`, paso 5).
     `corregir` con `faltas_pendientes` (el crítico no llegó a la vara): **no se graba la voz**; dile qué falta y
     pregunta si das otra vuelta (`correcciones_aprobadas`) o lo cuentas en 2D. `no_es_3d`: propón
     `/noticia-express-historia`.
   - Un express a medida **nunca deja una plantilla** (usuario, 2026-12-14): si el escenario merece quedar, se hace
     aparte y sin prisa («Hacer una plantilla» en la guía).
4. **Voz.** Sigue `referencias/fragmentos/voz-mcp.md` con `<script>` = `video3d.py` y el flow «Express · <slug>»
   (`video3d.py voz <TRABAJO> --plan` imprime las llamadas; si el MCP se cae, «Si el MCP se cae a mitad» en ese
   fragmento). La escucha (V11) la corre `producir`. Con `sin-voz`: `video3d.py voz-falsa <TRABAJO>` (sin entrega).
5. **Producir.** `python3 scripts/video3d.py producir <TRABAJO>` (`tiempos` → `escuchar` → `render` → `montar` → `revisar`: lee las tiras de movimiento de `revision/`). Si
   `tiempos` falla con NX7 (más de 60 s con la voz real), acorta una frase con `video3d.py aplicar <TRABAJO> --voz N
   --cambia "…" --por-texto "…"` y regraba esa escena; un gate M3D se ajusta con `aplicar`, nunca a mano. Mira una hoja
   de cuadros del mp4 y la portada antes de entregar.
6. **Antes de entregar, la hora.** Si pasó más de una hora desde el último `corte`, vuelve a leer la fuente de cada
   dato preliminar (`express.py leer`): si cambió, **díselo al usuario antes de entregar** (el video dice su hora de
   corte, pero un dato ya superado se corrige o se entrega sabiendo que salió así).
7. **Entrega.** En un comando: `python3 scripts/video3d.py producir <TRABAJO> --entregar` (m592) encadena `python3
   scripts/video3d.py entregar <TRABAJO>` (lleva `evento.json` y cierra el reloj) → `python3 scripts/memoria.py
   --video3d <entrega>` → `python3 scripts/costo.py --registrar --pieza <id> --flujo video3d --entrega <entrega>` →
   `make validate` en 0. Nunca con voz falsa. En `/agenda` entra como **extra**, fuera del tope
   de 2 videos al día.
8. **Reporte.** Qué se entregó y dónde, la hora de corte de los datos, **los minutos del reloj** (`python3
   scripts/express.py reloj <TRABAJO>`; la meta es ≤ 45 con plantilla y ≈ 90 a medida), los créditos y «Mejoras al framework» (o «ninguna»),
   según `referencias/fragmentos/mejoras.md` (flujo `video3d`). El agente nunca publica.

`make express-fixture` corre la maqueta de prueba sin red ni créditos.
