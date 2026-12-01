# La voz con el MCP de ElevenLabs

El paso de voz de todos los flujos de video (`/video`, `/historia`, `/serie`, `/explica`, `/sabias`, `/congreso`,
`/youtube-long`, `/video-3d`). Cada comando lo cita y dice solo lo suyo: el nombre del flow y su script
(`<script>` = `video.py`, `historia.py`, `explica.py`, `sabias.py`, `congreso.py` o `video3d.py`; todos reenvían
`voz`, `voz-falsa`, `descargar` y `partir` a `video.py`). Con `sin-voz`: `python3 scripts/<script> voz-falsa
<TRABAJO>` (0 créditos) y se salta este paso.

## Antes de gastar

- Carga con **una sola** llamada a ToolSearch: `creative_create_flow`, `creative_add_flow_node`,
  `creative_run_flow_nodes`, `creative_get_flow_run_status` y `creative_transcribe_audio`.
- **Qué conector** (m286, 2026-11-16): si el MCP local `elevenlabs` pide volver a iniciar sesión (solo ofrece
  `authenticate`), no te detengas: usa el conector `mcp__claude_ai_ElevenLabs__*`, que trae las mismas herramientas
  `creative_*`, con este mismo protocolo (misma voz, mismo modelo, `generations_count: 1`, lotes y `descargar`).
- Di al usuario los caracteres de voz (`locucion.json → caracteres`; ≈ 1 crédito por carácter).
- `python3 scripts/<script> voz <TRABAJO>` imprime la voz (`voice_id`) y un `prompt` por **nodo**: una secuencia de
  2–5 escenas grabada de corrido (`locucion.json → secuencias`) o una escena suelta (el gancho, el cierre, las que
  no caben en ninguna). En una retoma: `voz --pendientes` (las secuencias enteras que hay que regrabar, con sus
  créditos) o `voz --sueltas` (solo las escenas cambiadas, como nodos propios).
- **`voz <TRABAJO> --plan`** (m595; también con `--pendientes`, `--sueltas` o `--solo`) imprime, en vez del JSON, **las
  llamadas al MCP lote por lote**: los nodos de cada lote, sus créditos, dónde guardar el estado
  (`audio/estado/lote_<k>.json`) y el `descargar` de ese lote. Síguelo en orden: cada lote queda descargado antes de
  empezar el siguiente, y el estado se guarda siempre en un archivo (nunca se copia una URL del chat).

## Generar

1. `creative_create_flow` con el nombre que dice el comando.
2. Un `creative_add_flow_node` por nodo: `node_type: "tts"`, `model_id: "eleven_multilingual_v2"`, el `voice_id` de la
   salida, `model_parameters: {"language_code": "es"}` y el `prompt` **exacto** (las cifras ya van en palabras).
3. `creative_run_flow_nodes` con **`generations_count: 1`**: la locución es determinista y el usuario ya eligió la
   voz. **Nunca** se relanza un nodo para reintentar: cobra otra generación.
4. **Lotes de ≤ 3 nodos**: ElevenLabs corre pocas generaciones a la vez y las demás quedan pendientes. Corre un lote,
   sondea `creative_get_flow_run_status` **solo con los `session_ids` pendientes** hasta `all_completed` y sigue con
   el siguiente. Para esperar, un `sleep` en segundo plano.
5. Con la voz completa, `creative_transcribe_audio` por nodo (`eleven_scribe_v1`, `connect_from: [nodo]`; 0 créditos).

## Descargar

**El camino principal** (m441, 2026-11-20): el estado del MCP guardado en archivo, sin copiar URL a mano.

1. Con la voz completa, **todas** las transcripciones en **una sola pasada**: un `creative_transcribe_audio` por nodo,
   uno tras otro y sin sondear entre ellos (0 créditos).
2. **Una sola** `creative_get_flow_run_status` con las sesiones de voz y de Scribe (≤ 20 ids por llamada; con más, en
   lotes, la voz de cada nodo con su Scribe en el mismo lote). Si la respuesta es grande, la herramienta la guarda en
   un archivo: ese es el que se pasa. Si llega en el chat, se pega como venga en `<TRABAJO>/audio/estado/<lote>.json`
   (con texto alrededor o varias respuestas seguidas valen; se usan `generations[]`, `media[]` y `transcripts[]`).
3. `python3 scripts/<script> descargar <TRABAJO> --estado <TRABAJO>/audio/estado/` (una carpeta vale por todos sus
   `.json` y `.txt`; también archivos sueltos `--estado A B …` o stdin `--estado -`). En una serie, un archivo de estado
   por parte, cada uno en la carpeta de su parte.

Si la respuesta conjunta llega al chat y no a un archivo (m494, m529, m540), no se copian URL a mano: se pega tal cual
con `descargar <TRABAJO> --estado -` (stdin), o se pide el estado en dos llamadas (una con las sesiones de voz y otra
con las de Scribe; `--estado` acepta las dos respuestas). `nodos.json` (abajo) queda solo como respaldo.

**Por lotes** (m595): con más de un lote, los pasos 1–3 se hacen **por lote** (`voz --plan` los escribe así, con
`audio/estado/lote_<k>.json`): repetir `descargar` con otro archivo no cobra ni suma dos veces, y lo de un lote ya
descargado no depende de que el MCP siga vivo.

`descargar` baja cada nodo por su prompt, **corta** cada secuencia en sus escenas con los tiempos de Scribe
(`audio/secuencias.json`), escribe `palabras_N.json` y suma `audio/creditos.json` (repetir un archivo no suma dos
veces). Falla si una transcripción no casa con ninguna escena; exit 1 lista lo que falta.

Respaldo, cuando el estado no se puede guardar: `<TRABAJO>/audio/nodos.json` con las dos URL de cada nodo

```json
{"s1": {"voz": "<content_url>", "palabras": "<words_download_url>", "creditos": 177}, "7": {"voz": "…", "palabras": "…", "creditos": 92}}
```

(la clave es el id del nodo que imprimió `voz`: `s1` una secuencia, `7` la escena 7) y
`descargar <TRABAJO> --nodos <TRABAJO>/audio/nodos.json`; el resto sale de `locucion.json`.

## Si el MCP se cae a mitad

(m595; la clase «el estado llegó en el chat» ya se repitió cinco veces: m187, m479, m494, m529, m540.)

- **No se pierde el guion ni se relanza el Workflow.** El TRABAJO sigue donde lo dejó el Workflow (`listo_para_voz`: el
  guion aprobado, con su cierre); la voz es un paso de la sesión y se retoma sola.
- **Nunca relances un nodo** para «ver si ahora sí»: cobra otra generación. Un lote que ya corrió sigue en ElevenLabs:
  cuando el MCP vuelva (o con el otro conector, «Qué conector», arriba), pide `creative_get_flow_run_status` con los
  `session_ids` que anotaste y guarda la respuesta en `audio/estado/lote_<k>.json`.
- **Qué falta:** `python3 scripts/<script> voz <TRABAJO> --pendientes --plan` lista solo los nodos sin audio (los lotes
  ya descargados no aparecen) con sus llamadas. Cuando diga «nada por generar», la voz está completa.
- **Si no vuelve pronto, una previa con voz falsa:** `python3 scripts/<script> voz-falsa <TRABAJO> --previa` aparta la
  voz real ya descargada en `<TRABAJO>/audio.real/` (intacta, con sus créditos) y graba la falsa en `audio/`; con ella,
  `producir <TRABAJO> --sin-escucha` deja un video para que el usuario vea las imágenes y el ritmo (no se entrega: sin
  créditos, `entregar` y `producir --entregar` fallan, y nunca se registra en `memoria/`). Cuando el MCP vuelva:
  `voz-falsa <TRABAJO> --restaurar` (la falsa pasa a `audio.falsa/`, la real vuelve a `audio/`), `voz --pendientes
  --plan` y, con la voz completa, `producir`, que rehace desde `tiempos` porque la voz cambió.
- **`voz-falsa` sin `--previa` falla si `audio/` trae voz real** (`audio/creditos.json`): antes la pisaba sin avisar.
- Dilo en el reporte: qué lote quedó a medias, cuántos créditos iban y cómo se retomó.

## Grafías para la voz

`design/voz/grafias.json` (m424) dice cómo se **escribe en el prompt** una palabra que la voz lee mal: `PBSUCCESS` en
pantalla → `PB Success` en la voz (deletreada duraba 2.6 s; así, 1.2 s). La clave se busca como palabra entera y con
sus mayúsculas; `scripts/numeros_es.py` la vuelve un segmento propio (como una sigla de `SIGLAS`), así que **solo
cambia la voz**: pantalla, subtítulos y gates siguen con la clave, y V11 coteja con la grafía. Una grafía nueva se
suma con su `por_que` (fecha y lo medido) después de probarla en una retoma corta. Las siglas que se dicen como palabra
o deletreadas siguen en `SIGLAS` de `numeros_es.py` (V20).

## Retomas

- **Una retoma cambia el texto** (m423, 2026-11-20): `eleven_multilingual_v2` es determinista y el mismo prompt da el
  mismo audio (la retoma de P2 E8 por V16 costó 239 créditos y salió idéntica). Antes de regrabar se cambia la grafía
  de lo que falló (una sigla en `design/voz/grafias.json` o `SIGLAS`, una coma, el orden de la frase) con `aplicar` o
  un retoque del guion; si nada se puede cambiar, no se regraba: va al reporte y el usuario la oye. En `/video-3d`, la
  frase se cambia con `video3d.py aplicar <TRABAJO> --voz N --cambia "…" --por-texto "…"` (texto, narración y anclas;
  m531) y luego `voz --sueltas N`.
- Una escena que no se alinea en `tiempos` (V6) o falla la escucha (V11): se regraba **solo ese nodo** (1 toma, con el
  texto cambiado), se transcribe y se pasa por `descargar` (actualiza esa escena y suma sus créditos); luego `tiempos`
  otra vez.
- Una escena que alguien oyó y está bien aunque V11 falle (whisper la escribió raro): `python3 scripts/<script>
  escuchar <TRABAJO> --oido N[,N]` (m426) la da por buena mientras su voz no cambie, sin gastar.
- Si falla la frontera de una secuencia: se regraba entera, o esas escenas con `voz --sueltas`.
- Una segunda falla de V11 en la misma escena no se insiste: va al reporte y el usuario la oye.
- Un nombre propio que la voz dice bien y whisper escribe distinto («Xela» → «Sheila»): se suma el par a
  `design/voz/oidos.json` después de oírlo (m238); la escucha lo da por igual, salvo en un número.
