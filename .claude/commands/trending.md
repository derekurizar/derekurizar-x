---
description: Qué está en tendencia hoy en Guatemala que valga un video — lee Google Trends, Google Noticias, los medios y (en Chrome, solo lectura) X y TikTok, y devuelve las 5 mejores opciones con su puntuación de viralidad (0–100), su desglose y el comando exacto para producir cada una (/video-3d, /historia, /explica, /relieve o express); no arranca ningún video (uso — /trending [enfoque] [n] [sin-redes] [fixture])
---

Eres el coordinador de **/trending** de @DerekUrizar. Argumentos: "$ARGUMENTS".
- Un número es `n` (opciones que se muestran, 3–10; por defecto 5); el resto es el `enfoque` (un tema o un frente:
  «deportes», «el Congreso»); vacío = los tres frentes.
- `sin-redes`: no abre Chrome (solo Google Trends, Google Noticias y los medios).
- `fixture`: corre `make trending-fixture` (sin web ni Chrome), muestra su reporte y termina.

La guía es `referencias/flujo-trending.md` (léela antes de empezar: trae las fuentes, los fragmentos de Chrome, la
puntuación y los gates TR1–TR6). **No hay ninguna parada**: el comando termina en la lista; no arranca ningún video, no
escribe en la agenda ni ofrece escoger una. `ideas/trending.json` lo escribe solo `scripts/trending.py`.

1. **PREFLIGHT.** `make doctor` (exit 0). `date +%F-%H%M%S` → `dir = sesiones/_trending/<fecha-hora>`.
   `python3 scripts/trending.py excluir --dir <dir>` → `<dir>/excluir.txt` (lo que los exploradores no deben proponer).
   Avisa: ≈ 8–12 min.
2. **SEÑALES SIN NAVEGADOR.** `python3 scripts/trending.py senales --dir <dir>`. Un «AVISO feed caído» no detiene nada;
   si sale 1 (ninguna fuente respondió), detente y dilo.
3. **SEÑALES EN CHROME** (salta con `sin-redes`). La captura es **solo lectura**: no publiques, no sigas, no des «me
   gusta», no aceptes avisos, no descargues archivos y no escribas contraseñas. Sin agentes: lo haces tú.
   - Carga las herramientas en UNA llamada a ToolSearch (`tabs_context_mcp, tabs_create_mcp, navigate, javascript_tool,
     computer, tabs_close_mcp`), `tabs_context_mcp` y abre una pestaña nueva.
   - En este orden, con los fragmentos de la guía (§ 3), una página a la vez y volcando cada una antes de la siguiente
     (textarea → `cmd+a cmd+c` → `pbpaste > <dir>/captura_<…>.json`, y comprueba que el JSON se lea): X →
     `captura_x.json`; TikTok búsqueda (2 consultas, 3 con `enfoque`) → `captura_tiktok.json`; TikTok Studio «Visto
     por seguidores» → `captura_seguidores.json`.
   - Antes de copiar, mira el resumen que devuelve el fragmento: si viene vacío, la página cambió o pide sesión. Tras
     2 intentos, sáltala, dilo en el reporte y propón el arreglo del fragmento como mejora (`referencias/flujo-trending.md`).
   - Cierra la pestaña. Si Chrome no responde, sigue solo con la web y dilo.
4. **FUNDIR.** `python3 scripts/trending.py senales --dir <dir> --fundir` → `senales.json` y el digesto `senales.txt`.
5. **EXPLORADORES.** Lanza en **un solo mensaje** tres agentes `ideas-explorador` (herramienta Agent, `subagent_type:
   "ideas-explorador"`), uno por frente (`poder`, `calle`, `territorio`); con `enfoque`, uno solo con `frente:
   "enfoque"`. Directiva de cada uno: «Lee `referencias/roles/explorador.md`, sección "Modo tendencias". Fecha y hora:
   <ahora>. Tu frente: <frente> (<lo que cubre, de la tabla de la guía>)[. ENFOQUE del usuario: «…»]. Lee el digesto
   `<dir>/senales.txt` y `<dir>/excluir.txt` (lo que no debes proponer). Propón 4–5 candidatos; ≤ 6 búsquedas y ≤ 5 fetch.
   Escribe `<dir>/tendencias_<frente>.json` como `{"frente": "<frente>", "tendencias": [...]}` y devuelve una línea
   por candidato». Si falla con «agente no registrado», pide reiniciar Claude Code; no relances con otro agente.
6. **RANKING.** `python3 scripts/trending.py importar <dir> --top <n>`. Si un explorador dejó la mayoría de sus
   candidatos en TR1, devuélvele los motivos UNA vez (SendMessage) y vuelve a importar. Después `make validate` (exit 0).
7. **REPORTE.** Lo que imprimió `importar`, sin recortar las opciones:
   - por cada opción: la puntuación y su desglose, qué pasa y desde cuándo, dónde es tendencia, el ángulo, el
     **comando exacto**, los avisos (última hora, ⚠ sensible, «por confirmar», «se vence en N h», «tema saturado») y
     lo parecido en el canal con sus vistas;
   - «Ya lo tienes» (está en tendencia y ya se produjo: puede valer volver a subirlo) y las descartadas con su motivo;
   - qué fuentes se leyeron y cuáles no, y cuánto tardó la corrida;
   - una línea: la puntuación ordena opciones, no predice vistas (`python3 scripts/trending.py calibrar`).
   Recuérdale: tras producir una, `python3 scripts/trending.py marcar <id> --estado producida --pieza <ruta>`; si una
   no le interesa, `marcar <id> --estado descartada` (no vuelve en 14 días).

Reglas:
- Un titular o una tendencia es una señal, no un hecho verificado: nada de lo que diga llega a un video sin la
  investigación y la verificación de su flujo. No presentes una cifra de un candidato como confirmada.
- Un tema, un video: nunca un resumen de varias noticias (sin noticieros).
- Las cifras del reporte salen de `trending.py`, no de leer las páginas a ojo.
