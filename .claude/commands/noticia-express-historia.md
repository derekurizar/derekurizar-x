---
description: Un hecho que acaba de pasar (una renuncia, una captura, un fallo, un accidente, un apagón, un temblor, una ley) en un video vertical 2D de ≤ 60 s sobre la mesa de archivo (9:16 + 4:5): foto, recortes de prensa, documentos y cifras, con la información validada y lo preliminar marcado con su hora de corte; cualquier hecho verificable, sin plantilla de escenario, con una sola parada para elegir gancho y cierre (uso — /noticia-express-historia &lt;qué pasó&gt; [sin-voz|fixture])
---

# /noticia-express-historia $ARGUMENTS

**Las decisiones del usuario se preguntan con AskUserQuestion** (`referencias/fragmentos/preguntas.md`; usuario, 2026-12-07): el texto previo da las rutas, lo comprobado y la recomendación; la decisión va en la herramienta, nunca en una lista que termina en «dime cuál».

- `sin-voz`: todo el flujo con voz falsa (0 créditos), sin entrega ni registro.
- `fixture`: corre `make express-historia-fixture` (la maqueta: un hecho SINTÉTICO, sin web ni voz) y termina.
- `anuncio:…`: este flujo **nunca** lleva anuncio (videos de menos de 60 s; XH5); si lo piden, dilo y sigue sin él.

Guía completa: `referencias/flujo-express-historia.md` (léela antes de empezar). Es el hermano en **mesa de archivo**
de `/noticia-express` (que es 100 % 3D: sobre una plantilla de escenario o construido a medida): la misma verdad
(`scripts/express.py`, NX1–NX7 y NX9) y el lenguaje de `/historia`. Lo propio vive en `scripts/express_historia.py`
(XH1–XH5). **Cada minuto cuenta**: no abras caminos que la guía no pide.

**`tendencia:<id>`** (el video sale de `/trending`; `referencias/fragmentos/tendencia.md`): tras `preparar`, `python3
scripts/trending.py expediente <id> --trabajo <TRABAJO>`. Lo ya encontrado entra al digesto de los investigadores como
pistas que se confirman, el reloj dice para cuándo tiene que estar listo y la tendencia se marca sola al registrar la
entrega.

1. **Preflight.** `make doctor`. Decide el **tipo** del hecho (`sismo`, `ley`, `crimen`, `desastre`, `justicia`,
   `politica`, `accidente`, `servicio`, `otro`) y el **tema de la música** (`video.MUSICA_TEMAS`; la paleta sale de la
   pista salvo que el tinte del tema pida otra: `--paleta`). Si el hecho pasó hace más de 48 h, **dilo y para**: ya no
   es express (ofrece `/historia`). Para un sismo: `python3 scripts/express.py sismo`. Salvo con `sin-voz`, carga con
   ToolSearch las herramientas de voz de `referencias/fragmentos/voz-mcp.md`.
2. **Preparar** (arranca el reloj). `python3 scripts/express_historia.py preparar <slug> --tema "<qué pasó>"
   --musica-tema <tema>` (la primera línea trae `TRABAJO`: `sesiones/express-<slug>`); luego `python3
   scripts/express.py evento <TRABAJO> --tipo <tipo> --que "<una frase>" --cuando AAAA-MM-DDTHH:MM --donde "<lugar>"
   [--depto …]`.
3. **Workflow `express_historia`** (0 créditos; `.claude/workflows/express_historia.js`): `{trabajo: <TRABAJO>, tema:
   "<qué pasó>"}`. Verifica (dos investigadores en paralelo y un verificador, que además baja la foto del cuadro 0), el
   guionista escribe la noticia y el crítico la revisa una vez. Con `veredicto`:
   - `no_verificado`: el hecho central no tiene 1 fuente oficial ni 2 medios de grupos distintos (NX2), o no hay una
     foto con crédito para el cuadro 0 (XH2). **No hay video.** Dile al usuario qué falta (las `fallas`) y cuándo
     valdría la pena volver a intentar. Si falta solo la foto y el usuario tiene una con su crédito, se baja con
     `python3 scripts/historia.py foto <TRABAJO> --id nx-f01 --url … --credito "Foto: …" --origen oficial|medio
     --descripcion "…" --protagonista` y se reanuda con el `reintento` del error.
   - `sin_material`: lo verificado no alcanza para 42 s sin rellenar (la `nota` dice qué falta). Para: ofrece esperar
     al siguiente boletín o un `/dato`.
   - `elegir_gancho_y_cierre`: **la única parada**. Corre `python3 scripts/express_historia.py fotos <TRABAJO>` y mira
     **una vez** la foto del cuadro 0 (`<TRABAJO>/fotos/<id>.jpg`): si muestra víctimas, un cuerpo, menores o no es lo
     que dice su descripción, **dilo antes de preguntar** y cámbiala (otra de la cascada). Enséñale al usuario los 5
     `ganchos` (pantalla y voz; el `recomendado` del crítico primero), los 5 `cierres`, las `faltas_pendientes` si
     quedan y la hora de corte de los datos. Pregunta las dos cosas en UNA sola vez (AskUserQuestion con dos preguntas;
     cada una admite 4 opciones: pon el recomendado y otros tres, y escribe el quinto dentro de la pregunta para que lo
     pueda dictar en «Otro»). Si elige el gancho y el cierre que el guion ya trae (`gancho_del_guion`, `c1`), no hace
     falta reanudar: sigue a la voz. Si no, reanuda con `resumeFromRunId` y los args de `reanudar` (los de la corrida
     tal cual, con un marcador `<…>` en `gancho` y en `cierre`: llena los dos) → `listo_para_voz`. Las `mejoras` del
     crítico que el usuario acepte se aplican con `python3 scripts/express_historia.py aplicar <TRABAJO> --cambios
     '<sus cambios>'`, antes de la voz.
   `args.auto` salta la parada con la recomendación del crítico: **solo si el usuario lo pidió**. Si una fase falla
   tras sus reparaciones y la causa se arregla fuera, **no se lanza una corrida nueva**: el error termina con
   «REANUDAR» y los args con su `reintento`.
   Corre tú `python3 scripts/express_historia.py guion <TRABAJO> --check` (exit 0: confirma `locucion.json`).
4. **Voz.** Sigue `referencias/fragmentos/voz-mcp.md` con `<script>` = `express_historia.py` y el flow «Express ·
   <slug>» (≈ 700–800 créditos). Con `sin-voz`: `python3 scripts/express_historia.py voz-falsa <TRABAJO>`.
5. **Producir y Plano.** En segundo plano: `python3 scripts/express_historia.py producir <TRABAJO>` (con `sin-voz`,
   `--borrador`). Se detiene con código 3 a esperar el plano: lanza `Workflow({ name: "plano", args: { trabajo:
   "<TRABAJO>" } })` (el `video-realizador` pone, con la voz ya medida, la foto, los recortes de las notas leídas, las
   cifras con su fuente, el lugar y la fecha; `referencias/flujo-mesa.md`) y repite `producir`. Con `plano_listo`,
   muestra `<TRABAJO>/plano.md`; con `plano_pendiente`, relanza o pregunta. Si `tiempos` falla con NX7 (más de 60 s
   con la voz real), acorta una frase con `aplicar` y regraba esa escena. Lee **una vez** `revision/contacto.png` y
   `revision/contacto_4x5.png`: el rótulo «Preliminar · datos a las HH:MM» arriba, ninguna pieza cortada, la foto
   bien elegida. Lo que falle en pantalla se arregla en el plano (`notas`), nunca en el guion.
6. **Antes de entregar, la hora.** Si pasó más de una hora desde el último `corte`, vuelve a leer la fuente de cada
   dato preliminar (`python3 scripts/express.py leer <url> --trabajo <TRABAJO>`): si cambió, **díselo al usuario antes
   de entregar** (el video dice su hora de corte, pero un dato ya superado se corrige o se entrega sabiendo que salió
   así).
7. **Entrega** (salvo con `sin-voz`). `python3 scripts/express_historia.py entregar <TRABAJO>` →
   `express-historia/<fecha>-<slug>/` (lleva `evento.json`, `fuentes.md` con la hora de corte y cierra el reloj) →
   `python3 scripts/memoria.py --express-historia <entrega>` → `python3 scripts/costo.py --registrar --pieza
   express-<slug> --flujo express_historia --run <las corridas wf_…> --entrega <entrega>` → `make validate` en 0. En
   `/agenda` entra como **extra**, fuera del tope de 2 videos al día.
8. **Reporte.** Qué se entregó y dónde, la hora de corte de los datos, lo que quedó atribuido a una sola fuente, **los
   minutos del reloj** (`python3 scripts/express.py reloj <TRABAJO>`; la meta es ≤ 45), los créditos y «Mejoras al
   framework» (o «ninguna»), según `referencias/fragmentos/mejoras.md` (flujo `express_historia`). El agente nunca publica.

Reglas: solo lo `confirmado` o `una_fuente` (esto, atribuido en la voz si no es oficial); lo que nadie sostiene no se
dice ni se insinúa (H37). Nadie es culpable sin sentencia firme; nunca un menor; sin detalle morboso. Las redes no son
fuente: la cuenta oficial de una institución se captura con Claude in Chrome, solo lectura (`flujo-express.md` § Redes).
