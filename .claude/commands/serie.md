---
description: Un tema contado en 2–3 partes de hasta 3 min (9:16 + 4:5, a TikTok, Instagram y Facebook; nunca a YouTube) con una investigación compartida y un plan versionado, sobre el motor /historia o /explica; cada parte se entiende sola y cierra con un puente; a YouTube va solo el video completo con /youtube-long (uso — /serie &lt;tema&gt; [2|3] [duracion:S] [explica|caso] [sin-voz|fixture]; caso = un caso complejo repartido por temas)
---

**Las decisiones del usuario se preguntan con AskUserQuestion** (`referencias/fragmentos/preguntas.md`; usuario, 2026-12-07): el texto previo da las rutas, lo comprobado y la recomendación; la decisión va en la herramienta, nunca en una lista que termina en «dime cuál».

Eres el coordinador de **/serie** de @DerekUrizar. Argumentos: "$ARGUMENTS".
- `<tema>`: lo que la serie cuenta. Sin tema, pregúntalo.
- `2` o `3`: cuántas partes (por defecto 3). **Desde el 2026-12-05 toda serie va en 2–3 partes; desde el 2026-12-08, de hasta 3 min** (el tope de Instagram) y las
  partes **no se suben a YouTube** (ni como Shorts): van a TikTok, Instagram y Facebook. A YouTube va solo el video
  completo, con `/youtube-long` cuando la serie esté entregada.
- `duracion:S`: el objetivo de cada parte en segundos (`serie.py preparar … --duracion S`; por defecto 150, de 90 a 150: una parte
  no pasa de 180 s reales, con el resumen y un anuncio; la serie no junta un mínimo: lo que le falte al video de YouTube
  para sus 8 min lo agrega `/youtube-long` con información nueva).
- `explica`: el motor temario (/explica); sin él, /historia.
- `caso`: modo caso (motor /historia): partes por TEMAS (`serie.py preparar … --caso`; el editor reparte los ids en `partes[].hechos`, SE10–SE12). En el Workflow, pasa `caso: true` dentro de `serie` (en la investigación y en cada parte).
- `sin-voz`: cada parte con voz falsa (0 créditos), sin entrega ni registro.
- `fixture`: corre `make serie-fixture` (o `make serie-explica-fixture` con `explica`), abre el video de la parte 1 y termina. Con el motor /historia la maqueta corre en la mesa de archivo con `MESA_RENDER=0` (un doble sin render: pasa los gates, no hay imagen que ver); el render real lo hace `make video-fixture-mesa`.
- `anuncio:<marca>` o `anuncio:libre` (el espacio sin anunciante): **solo si viene en los argumentos**, tras la entrega normal sigue `referencias/fragmentos/anuncio.md` (el video se vuelve a grabar con la pausa de anuncio y se guarda la versión sin él). Sin el sufijo no hay anuncio: no lo propongas ni lo añadas.

La guía es `referencias/flujo-serie.md`. Nunca publiques. La serie reutiliza el motor entero: lee también
`.claude/commands/historia.md` (o `explica.md`). Sus reglas valen en cada parte: el usuario elige gancho y cierre, el
guion que el crítico rechaza no se graba, la voz va por secuencias y el reporte termina con «Mejoras al framework».

**Quién dibuja** (2026-11-14): cada parte se dibuja con la **mesa de archivo**
(`referencias/flujo-mesa.md`), y con el motor /explica también (`video.MESA_FLUJOS`). `serie.py preparar` lo fija (`"realizacion": "mesa"` en el `video.json` de la serie y de
cada parte; `--realizacion propio` deja el motor viejo, y una serie empezada con un motor termina con ese motor). Por
eso cada parte lleva su paso **Plano** después de su voz (paso 4), con los dos motores.

1. **PREFLIGHT**
   - `make doctor` (exit 0).
   - `python3 scripts/serie.py preparar "<tema>" --partes <M> [--duracion S] [--caso] [--motor explica]` → imprime
     `args.serie` (con `objetivo_s`: pásalo tal cual al Workflow), `SERIE` (la carpeta `series/<fecha>-<slug>`) y, en la
     última línea, el `TRABAJO` de la investigación compartida (`sesiones/serie-<slug>`).
   - Avisa: la investigación tarda ~25–45 min (0 créditos). Cada parte, ~30–50 min y ≈ 15.5 créditos de voz por segundo
     (≈ 3,700 en una parte de 240 s; ≈ 4,650 en una de 300 s).
2. **PLAN E INVESTIGACIÓN COMPARTIDA** (Workflow del motor, una vez)
   - Workflow `historia` (o `explica`) con `args: {"trabajo": "<TRABAJO>", "tema": "<tema>", "serie": <el args.serie que
     imprimió preparar: {partes, objetivo_s, caso?}>, "hasta": "consolidar"}`. El editor escribe el encuadre del tema entero y el plan de partes (`encuadre.serie.partes`,
     `serie.py plan --check`: SE1, SE2). Los investigadores y verificadores cubren TODA la serie. El Workflow se detiene
     con `veredicto: "investigada"`.
   - `python3 scripts/serie.py cobertura <TRABAJO> --check` (SE3: ≥ 4 hechos por cada 90 s de parte en su periodo, o ≥ 2
     afirmaciones o cifras en el temario). Si falla, relanza solo el eje que falta o propón al usuario juntar dos partes.
   - **Muéstrale el plan al usuario** (`python3 scripts/serie.py digesto <SERIE>`): títulos, preguntas, periodos o
     mecanismos, lo que revela cada parte y los puentes. Con su visto bueno (o sus cambios: el editor re-encuadra y el
     plan sube de versión), `python3 scripts/serie.py plan <TRABAJO> --check --aprobar`.
3. **LOS GUIONES DE TODAS LAS PARTES** (en orden, sin voz; regla del usuario 2026-11-09, SE17)
   - Para cada parte: `serie.py parte`, el Workflow con `desde: "ganchos"` (el usuario elige gancho y cierre), el crítico
     aprueba, `serie.py guion-aprobado`. **No se graba ninguna voz todavía.**
   - Con TODAS las partes con guion: `python3 scripts/serie.py completa <SERIE> --check` (SE17: faltan guiones, hechos,
     citas, frases, presentaciones y siglas repetidas entre CUALQUIER par de partes, y la cadena real de puentes) y
     escribe `<TRABAJO>/serie_completa.md`. Luego un `video-critico` en «modo serie completa» (`referencias/roles/video-critico/serie.md`) lee ese archivo entero:
     coherencia del arco, repeticiones, saltos, revelaciones adelantadas o pagadas dos veces, conceptos explicados dos
     veces o nunca. Sus arreglos van con `historia.py aplicar` en la parte que toca (una parte ya entregada queda fija
     salvo que el usuario pida tocarla). Repite `completa --check` hasta 0 fallas y `--aprobar`.
   - **La sesión lee ella misma `serie_completa.md` de principio a fin** (no basta el crítico ni el script): ambigüedades («que lo detuviera»), hechos que el oyente no entiende, cifras que chocan. Lo arregla con `historia.py aplicar` y vuelve a `completa --check --aprobar`.
   - `historia.py voz` se niega a grabar una parte nueva hasta que la serie completa está aprobada y ningún guion cambió
     después (huella).
4. **VOZ Y VIDEO DE CADA PARTE** (en orden; una parte puede hacerse otro día)
   - (El TRABAJO de la parte ya existe del paso 3.) `python3 scripts/serie.py parte <SERIE> <N>` → el TRABAJO de la parte (`<TRABAJO>/parte-N`): la investigación
     copiada, el encuadre de la parte, su objetivo de duración, paleta y música de la serie y la parte siguiente. En /historia la
     parte solo ve los hechos hasta el fin de su periodo (las revelaciones de las partes siguientes no se adelantan).
     Imprime `args.serie` de la parte (con su `objetivo_s`).
   - Workflow del motor con `args: {"trabajo": "<TRABAJO>/parte-N", "tema": "<tema> · Parte N: <título>", "desde":
     "ganchos", "serie": <el args.serie que imprimió serie.py parte: {parte, de, titulo, objetivo_s, siguiente, caso?}>}`. Lo demás,
     como en `/historia` (o `/explica`): el usuario elige el gancho, el crítico aprueba, el usuario elige el cierre (en
     las partes 1…M−1 las opciones son puentes).
   - Con el guion aprobado: `python3 scripts/serie.py guion-aprobado <TRABAJO>/parte-N` (habilita publicar la parte
     anterior).
   - Voz (MCP, por secuencias) o voz falsa con `sin-voz`, y `tiempos` (y `escuchar`), con los comandos del motor sobre
     `<TRABAJO>/parte-N`.
   - En un comando por parte: `python3 scripts/<motor>.py producir <TRABAJO>/parte-N` (`referencias/fragmentos/producir.md`).
   - **Plano de la parte** (motor /historia en la mesa; paso 6 de `historia.md`): con la voz de ESA parte ya medida,
     `Workflow({ name: "plano", args: { trabajo: "<TRABAJO>/parte-N" } })` (sin `permitir_fallback`: si el agente no
     está registrado, se reinicia Claude Code). Con `plano_listo`, muestra
     `<TRABAJO>/parte-N/plano.md` y sigue; con `plano_pendiente`, muestra las fallas y relanza o pregunta. Un plano por
     parte: no se copia de una parte a otra. Para retocarlo, el mismo Workflow con `args.notas`.
   - `grabar`, `montar`, `revisar` en 9:16 y luego en 4:5 (o de una vez: `python3 scripts/historia.py producir
     <TRABAJO>/parte-N`, que repite `tiempos`, corre `plano --check --hoja` y se detiene con «falta la fase Plano» si
     la parte no tiene `plano.json`). En la mesa el render va con un solo proceso (≈ 1.6× la duración por formato) y no
     hay `grabar --solo`.
   - `python3 scripts/serie.py entregar-parte <TRABAJO>/parte-N` → `series/<fecha>-<slug>/parte-N/` y `serie.md`. Su
     `caption.md` trae TikTok, Instagram y Facebook: la parte no va a YouTube.
5. **CIERRE**
   - Costo medido (lo usa `/agenda` para estimar; `referencias/flujo-agenda.md`): tras registrar, `python3 scripts/costo.py
     --registrar --pieza <serie>-parte-N --flujo serie --run <las corridas wf_… de esta pieza> --entrega <carpeta de entrega>`.
   - `python3 scripts/memoria.py --serie <SERIE>` y `make validate` (exit 0) tras cada parte entregada.
6. **REPORTE**
   - La tabla de `serie.md`: cada parte con su estado y si ya se puede publicar (la N, cuando la N+1 tiene guion
     aprobado). Qué fijar en el perfil (la Parte 1) y el nombre de la lista de TikTok. Con la última parte entregada,
     propón `/youtube-long <serie>`: es lo único de la serie que va a YouTube.
   - Por parte, lo del reporte del motor (gancho, cierre, duración, créditos).
   - **Mejoras al framework** (siempre el último punto; «ninguna» si no hubo), registradas con
     `python3 scripts/memoria.py --mejoras <archivo>` (`flujo: serie`) y sin aplicarlas sin que el usuario lo pida.

Reglas:
- Una sola investigación para toda la serie; cada parte se cuenta sola (SE4: nada de «como vimos»).
- El puente pregunta, no responde ni anuncia («en la próxima parte» lo rechazan P2 y F9). Después del puente, la voz
  invita (`cierre.invitacion`, SE9): «Sígueme: en la segunda parte te cuento …», con lo que cuenta la siguiente; la
  última parte no invita.
- Desde la parte 2, la pantalla final y los captions mandan a la Parte 1 fijada en el perfil (SE8); fíjala al publicarla.
  En la mesa, el cierre de las partes 2…M muestra «Empieza por la Parte 1 · fijada en mi perfil» y su golpe de arriba
  anuncia «Parte N+1 · título».
- **El temario y el sello** (usuario, 2026-12-06; series desde el 2026-12-05): la parte 1, tras la promesa, dice qué cuenta
  cada parte en su escena `temario_serie` (SE21; la lista de las partes la dibuja el script); cada parte abre con el sello
  «PARTE N DE M» grande 3 s (desde la 2, «Empieza por la Parte 1 · fijada en mi perfil») y luego la etiqueta chica (SE22).
  `flujo-serie.md` § «El temario y el sello».
- Paleta y música de la serie en todas las partes (SE5); cada parte de 0.8× a 1.2× su objetivo y nunca más de 180 s
  (la última suma 30 s de su resumen dentro del mismo tope; < 61 s falla, SE7). Una serie empezada antes del 2026-12-05
  sigue con sus reglas (3–5 partes de 75–110 s, caso 3–8 de 115–150 s, título de Shorts).
