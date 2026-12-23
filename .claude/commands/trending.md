---
description: Qué está en tendencia hoy en Guatemala que valga un video — lee Google Trends, Google Noticias, los medios y (en Chrome, solo lectura) X y TikTok, y devuelve las 5 mejores opciones con su puntuación de viralidad (0–100), su desglose, su reloj («listo en ≤ …») y el comando exacto para producir cada una (/video-3d, /historia, /explica, /relieve o express); al final pregunta cuál producir y arranca ese flujo con el expediente; con `pulso`, la versión corta de la tarde: vuelve a leer la web sin Chrome ni agentes y dice qué es nuevo, qué subió y qué venció, con puntuación (uso — /trending [pulso] [enfoque] [n] [sin-redes] [fixture])
---

**Las decisiones del usuario se preguntan con AskUserQuestion** (`referencias/fragmentos/preguntas.md`; usuario, 2026-12-07): el texto previo da lo comprobado y la recomendación; la decisión va en la herramienta, nunca en una lista que termina en «dime cuál».

Eres el coordinador de **/trending** de @DerekUrizar. Argumentos: "$ARGUMENTS".
- Un número es `n` (opciones que se muestran, 3–10; por defecto 5); el resto es el `enfoque` (un tema o un frente:
  «el Congreso», «la sequía»); vacío = los tres frentes. **Sin deporte** (usuario, 2026-12-20; TR7): el deporte solo entra
  por corrupción o política, y lo decide el código.
- `pulso`: la corrida corta (≈ 2 min; sin Chrome y sin agentes): sigue «Modo pulso», abajo, en vez de los pasos 1–7.
- `sin-redes`: no abre Chrome (solo Google Trends, Google Noticias y los medios).
- `fixture`: corre `make trending-fixture` (sin web ni Chrome), muestra su reporte y termina.

La guía es `referencias/flujo-trending.md` (léela antes de empezar: trae las fuentes, los fragmentos de Chrome, la
puntuación, el reloj y los gates TR1–TR7). **Una sola parada, al final** (usuario, 2026-12-14: «Elegir y arrancar»):
tras la lista pregunta cuál producir y arranca ese flujo. No escribe en la agenda. `ideas/trending.json` lo escribe solo
`scripts/trending.py`.

1. **PREFLIGHT.** `make doctor` (exit 0). `date +%F-%H%M%S` → `dir = sesiones/_trending/<fecha-hora>`.
   `python3 scripts/trending.py excluir --dir <dir>` → `<dir>/excluir.txt` (lo que los exploradores no deben proponer).
   Avisa: ≈ 5–8 min.
2. **SEÑALES SIN NAVEGADOR.** `python3 scripts/trending.py senales --dir <dir>`. Un «AVISO feed caído» no detiene nada;
   si sale 1 (ninguna fuente respondió), detente y dilo.
3. **SEÑALES EN CHROME** (salta con `sin-redes`). La captura es **solo lectura**: no publiques, no sigas, no des «me
   gusta», no aceptes avisos, no descargues archivos y no escribas contraseñas. Sin agentes: lo haces tú.
   - Carga las herramientas en UNA llamada a ToolSearch (`tabs_context_mcp, tabs_create_mcp, navigate, javascript_tool,
     computer, tabs_close_mcp`), `tabs_context_mcp` y abre una pestaña nueva.
   - En este orden, con los fragmentos de la guía (§ 3), una página a la vez y volcando cada una antes de la siguiente
     (textarea → `cmd+a cmd+c` → `pbpaste > <dir>/captura_<…>.json`, y comprueba que el JSON se lea): X →
     `captura_x.json`; después `python3 scripts/trending.py senales --dir <dir> --fundir` y `python3 scripts/trending.py
     consultas --dir <dir>`, que imprime las URL de TikTok de esta corrida (las 2 genéricas y **el tema de las 2
     tendencias de X más fuertes**; con `enfoque`, añade `?q=guatemala%20<enfoque>`) → `captura_tiktok.json`; TikTok
     Studio «Visto por seguidores» → `captura_seguidores.json`.
   - Antes de copiar, mira el resumen que devuelve el fragmento: si viene vacío, la página cambió o pide sesión. Tras
     2 intentos, sáltala, dilo en el reporte y propón el arreglo del fragmento como mejora (`referencias/flujo-trending.md`).
   - Cierra la pestaña. Si Chrome no responde, sigue solo con la web y dilo.
4. **FUNDIR.** `python3 scripts/trending.py senales --dir <dir> --fundir` → `senales.json` y el digesto `senales.txt`.
5. **EXPLORADORES.** Lanza en **un solo mensaje** cuatro agentes `ideas-explorador` (herramienta Agent, `subagent_type:
   "ideas-explorador"`): uno por frente (`poder`, `calle`, `territorio`) y uno para **lo que viene** (`viene`: lo que
   tiene fecha en los próximos 7 días; su directiva añade «Corre `python3 scripts/calendario.py --proximas 7`. Cada
   candidato lleva `pico`; 3–5 candidatos»). Con `enfoque`, uno solo con `frente: "enfoque"`. Directiva de cada uno: «Lee `referencias/roles/explorador.md`, sección "Modo tendencias". Fecha y hora:
   <ahora>. Tu frente: <frente> (<lo que cubre, de la tabla de la guía>)[. ENFOQUE del usuario: «…»]. Lee el digesto
   `<dir>/senales.txt` y `<dir>/excluir.txt` (lo que no debes proponer). Propón al menos 4 candidatos (máximo 5); ≤ 6
   búsquedas y ≤ 5 fetch. Las citas son literales: el script las busca en la página. De una señal fuerte de tu
   frente que NO propongas, escribe por qué en `descartes` (`[{"senal": "<id>", "motivo": "…"}]`).
   Escribe `<dir>/tendencias_<frente>.json` como `{"frente": "<frente>", "tendencias": [...]}` y devuelve una línea
   por candidato». Si falla con «agente no registrado», pide reiniciar Claude Code; no relances con otro agente.
6. **RANKING.** `python3 scripts/trending.py importar <dir> --top <n>`. Si un explorador dejó la mayoría de sus
   candidatos en TR1, devuélvele los motivos UNA vez (SendMessage) y vuelve a importar. Después `make validate` (exit 0).
   - **Repesca** (una sola vez): si el reporte termina «Tendencias que nadie cubrió» con una línea `REPESCA: …`, lanza
     **un** `ideas-explorador` con `frente: "repesca"` y esas señales (≤ 3): «Estas señales fuertes quedaron sin opción y
     sin motivo: <ids y títulos>. Para cada una: propón un candidato o escribe en `descartes` por qué no vale un video».
     Escribe `<dir>/tendencias_repesca.json` (`{"frente": "repesca", "tendencias": [...], "descartes": [...]}`) y vuelve
     a importar. Con ese archivo en la carpeta ya no se pide otra.
7. **REPORTE.** Lo que imprimió `importar`, sin recortar las opciones:
   - cuántas de las opciones están **en tendencia**, cuántas son **noticia, aún no tendencia** y cuántas son **tema
     propio** (la segunda línea del reporte; usuario, 2026-12-14: «una última noticia no quiere decir que esté trending»);
   - por cada opción: la puntuación y su desglose, su **clase** (la línea `señal:`), qué pasa y desde cuándo, el ángulo, el
     **comando exacto**, la línea **`reloj:`** entera (en cuánto tiene que estar lista, cuánto toma hoy ese formato y si
     llega: ✓ △ ✗), los avisos (última hora, ⚠ sensible, «por confirmar», «tema saturado») y lo parecido en el canal
     con sus vistas;
   - **«Lo que viene»** (V1, V2…): lo que tiene fecha en los próximos días, con su pico, lo que falta y su reloj;
   - «Ya salieron de esta lista» y «En producción» (lo que ya se produjo o se está produciendo no ocupa lugar entre las
     opciones) y, en cada opción, «mismo tema» cuando otra comparte dos nombres propios;
   - «Ya lo tienes» (hoy se habla de eso y ya se produjo: volver a subirlo toma 0 min) y las descartadas con su motivo;
   - **«Tendencias que nadie cubrió»**: las señales fuertes sin opción, con el motivo de cada una (o «sin motivo»);
   - qué fuentes se leyeron y cuáles no, y cuánto tardó la corrida;
   - una línea: la puntuación ordena opciones, no predice vistas (`python3 scripts/trending.py calibrar`).
   Si una no le interesa: `python3 scripts/trending.py marcar <id> --estado descartada` (no vuelve en 14 días).
8. **ELEGIR Y ARRANCAR.** `python3 scripts/trending.py pregunta` imprime la parada ya armada (JSON): pasa su `pregunta`
   **tal cual** a AskUserQuestion (una llamada). Trae las 3 de mayor puntuación que siguen libres y no han vencido (la
   recomendada primero: la mejor que llega a tiempo), «Ninguna por ahora» y, en el texto, las demás (4, 5, V1…). Cada
   opción dice puntuación, clase, comando, «listo en ≤ …» y su aviso más serio. **No cambies el formato por la prisa**
   (usuario, 2026-12-14): el reloj se dice y él decide. Si `pregunta` es null no queda nada libre: dilo y termina.
   - «Ninguna por ahora»: termina ahí.
   - Una elegida (por su botón, o «4», «V1»… en Otro): busca su etiqueta en `arranque` e invoca la herramienta Skill con
     su `skill` y sus `args` (ya llevan `tendencia:<id>`). Ese flujo corre `python3 scripts/trending.py expediente <id>
     --trabajo <TRABAJO>` tras su `preparar` (`referencias/fragmentos/tendencia.md`) y la tendencia se marca sola al
     registrar la entrega.
   - Lo que dicte en «Otro» (otro formato para esa tendencia, otro ángulo, dos a la vez) es su pedido: síguelo.

## Modo pulso (`/trending pulso`)

Usuario, 2026-12-14: «Manual y pulso, pero el pulso sí debería, si bien no usar Chrome, usar la web para ver las últimas
noticias también; y además debe dar un score». Para la tarde, o cuando algo acaba de pasar. Sin Chrome y **sin agentes:
lo haces tú**. Objetivo: ≤ 2 min.

1. `date +%F-%H%M%S` → `dir = sesiones/_trending/<fecha-hora>`. `python3 scripts/trending.py senales --dir <dir>` (los
   feeds otra vez: Google Trends, Google Noticias de 24 h y los medios; ≈ 10 s).
2. `python3 scripts/trending.py pulso --dir <dir>`: frente a la última corrida completa del día dice las **noticias
   nuevas** (todavía no son tendencia: el pulso no lee X ni TikTok; «YA SE BUSCA» = están en Google Trends) y lo que
   **subió** en la prensa (con su señal sobre 40: lo que pone el código) y trae las opciones de la mañana **al
   día** (sigue viva · sube · sin titulares nuevos · venció, con su puntuación y su reloj de ahora).
3. **Los candidatos de lo nuevo** (≤ 5, los de más señal que valgan un video y sean de Guatemala o traigan ángulo
   local): escribe `<dir>/tendencias_pulso.json` como `{"frente": "pulso", "tendencias": [...]}`, con el esquema de
   «Modo tendencias» de `referencias/roles/explorador.md` (la regla del ángulo, el formato, `vida_h`, `pico`, y los tres
   subpuntajes con su razón). Las fuentes salen de los enlaces que ya trae `pulso.txt`; **≤ 3 fetch** para abrir la
   nota y copiar una cita literal, y una búsqueda solo si el medio viene sin url (Google Noticias). Si nada nuevo vale
   un video, no escribas el archivo.
4. `python3 scripts/trending.py importar <dir> --pulso --top <n>` y `make validate`: una corrida `pulso` con lo nuevo y
   lo de la mañana que sigue vivo, todo en la misma escala 0–100 y con su reloj.
5. **Reporte** corto: qué cambió (noticias nuevas, subió, venció) y las opciones de ahora con su puntuación, su clase y
   su línea `reloj:`. Di que el pulso no lee X ni TikTok: lo nuevo es **noticia** hasta que una corrida con redes (o
   Google Trends) diga que es tendencia; no lo presentes como «trending». Después, la misma parada del paso 8 («¿Cuál produzco ahora?»).

`make trending-pulso` corre los pasos 1–2 en la terminal (≈ 15 s, sin Claude): las opciones al día y la señal de lo
nuevo, sin los candidatos.

Reglas:
- Un titular o una tendencia es una señal, no un hecho verificado: nada de lo que diga llega a un video sin la
  investigación y la verificación de su flujo. No presentes una cifra de un candidato como confirmada.
- Un tema, un video: nunca un resumen de varias noticias (sin noticieros).
- Las cifras del reporte salen de `trending.py`, no de leer las páginas a ojo.
