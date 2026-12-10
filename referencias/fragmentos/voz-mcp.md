# La voz con el MCP de ElevenLabs

El paso de voz de todos los flujos de video (`/video`, `/historia`, `/serie`, `/explica`, `/sabias`, `/congreso`,
`/youtube-long`, `/video-3d`). Cada comando lo cita y dice solo lo suyo: el nombre del flow y su script
(`<script>` = `video.py`, `historia.py`, `explica.py`, `sabias.py`, `congreso.py`, `express_historia.py` o `video3d.py`;
todos reenvían `voz`, `voz-falsa`, `descargar` y `escuchar` a `video.py`, y los que graban por secuencias —historia,
explica y video3d— también `partir`). Con `sin-voz`: `python3 scripts/<script> voz-falsa
<TRABAJO>` (0 créditos) y se salta este paso.

## Antes de gastar

- Carga con **una sola** llamada a ToolSearch: `creative_create_flow`, `creative_add_flow_node`,
  `creative_run_flow_nodes` y `creative_get_flow_run_status`. **Sin Scribe** (usuario, 2026-12-10): la voz ya trae
  sus tiempos por palabra y `creative_transcribe_audio` no se llama (llegó a cobrar 165 créditos por lote, m745).
- **Qué conector** (m286, 2026-11-16): si el MCP local `elevenlabs` pide volver a iniciar sesión (solo ofrece
  `authenticate`), no te detengas: usa el conector `mcp__claude_ai_ElevenLabs__*`, que trae las mismas herramientas
  `creative_*`, con este mismo protocolo (misma voz, mismo modelo, `generations_count: 1`, lotes y `descargar`).
- Di al usuario la cifra de `voz --plan` («dile al usuario: ≈ N créditos»): los caracteres del plan (≈ 1 crédito por
  carácter) **más el margen de las retomas** del gancho; en una serie, la suma de los planes de sus partes (m804).
- `python3 scripts/<script> voz <TRABAJO>` imprime la voz (`voice_id`) y un `prompt` por **nodo**: una secuencia de
  2–5 escenas grabada de corrido (`locucion.json → secuencias`) o una escena suelta (el gancho, el cierre, las que
  no caben en ninguna). En una retoma: `voz --pendientes` (las secuencias enteras que hay que regrabar, con sus
  créditos) o `voz --sueltas` (solo las escenas cambiadas, como nodos propios).
- **`voz <TRABAJO> --plan`** (m595; también con `--pendientes`, `--sueltas` o `--solo`) imprime, en vez del JSON, **las
  llamadas al MCP lote por lote**: los nodos de cada lote, sus créditos, dónde guardar el estado
  (`audio/estado/lote_<k>.json`) y el `descargar` de ese lote. Síguelo en orden: cada lote queda descargado antes de
  empezar el siguiente.

## Generar

1. `creative_create_flow` con el nombre que dice el comando.
2. Un `creative_add_flow_node` por nodo: `node_type: "tts"`, `model_id: "eleven_multilingual_v2"`, el `voice_id` de la
   salida, `model_parameters: {"language_code": "es"}` y el `prompt` **exacto** (las cifras ya van en palabras).
3. `creative_run_flow_nodes` con **`generations_count: 1`**: la locución es determinista y el usuario ya eligió la
   voz. **Nunca** se relanza un nodo para reintentar: cobra otra generación.
4. **Lotes de ≤ 3 nodos**: ElevenLabs corre pocas generaciones a la vez y las demás quedan pendientes. Corre un lote,
   sondea `creative_get_flow_run_status` **solo con los `session_ids` pendientes** hasta `all_completed` y sigue con
   el siguiente. Para esperar, un `sleep` en segundo plano.

## Descargar

`descargar` lee **cualquier forma del estado** (el lector tolerante del 2026-12-10, que cerró la clase «el estado
llegó de otra forma»: dieciséis mejoras, de m648 a m813). No hay que armar nada a mano:

1. **La respuesta de `creative_get_flow_run_status` con `all_completed`** ya trae cada audio (`media[].url`) y sus
   tiempos por palabra (`media[].words`). Si la herramienta la guardó en un archivo (lo usual cuando es grande), se
   copia tal cual a `<TRABAJO>/audio/estado/lote_<k>.json` y
   `python3 scripts/<script> descargar <TRABAJO> --estado <TRABAJO>/audio/estado/lote_<k>.json` (una carpeta vale por
   todos sus `.json` y `.txt`; también `--estado A B …` o stdin, `--estado -`; con texto alrededor o varias respuestas
   seguidas). En una serie, un archivo de estado por parte, en la carpeta de su parte.
2. **Si la respuesta llegó al chat**, no se copia entera (son 30–40 KB): solo **la URL de cada audio**, en cualquier
   orden: `python3 scripts/<script> descargar <TRABAJO> --urls "<url 1>" "<url 2>" …`. El script baja cada audio, lo
   escucha con whisper.cpp (el de V11) para saber de qué nodo es por lo que dice, y pone las palabras **por los
   silencios del audio** (± 0.1 s: medido contra los tiempos de la propia voz en 736 palabras de tres videos, mediana
   0.06 s, 90 % bajo 0.19 s, 99 % bajo 0.47 s). Lo dice con un AVISO y marca los créditos como estimados.

De dónde saca cada cosa: **la voz**, de `generations[].content_url`, de `media[].url` o de
`transcripts[].source.url`, en ese orden; **las palabras**, de un Scribe si viene (`words_download_url` y, si esa URL
ya no baja, las `words` en línea), de `media[].words` y, si el estado no las trae, de los silencios del audio; **los
créditos**, de `price.credits` o estimados por caracteres y marcados (`"estimado": true` en `audio/creditos.json`).
Un estado de solo la voz, de solo Scribe o las dos respuestas en archivos distintos valen igual.

**Por lotes** (m595): los pasos se hacen **por lote** (`voz --plan` los escribe así, con
`audio/estado/lote_<k>.json`): repetir `descargar` con otro archivo no cobra ni suma dos veces, y lo de un lote ya
descargado no depende de que el MCP siga vivo.

`descargar` baja cada nodo por su prompt, **corta** cada secuencia en sus escenas con los tiempos por palabra
(`audio/secuencias.json`), escribe `palabras_N.json` y suma `audio/creditos.json`. Exit 1 lista lo que falta.

`nodos.json` (`descargar --nodos`) sigue valiendo cuando se quiere decir a mano qué URL es de qué nodo:
`{"s1": {"voz": "<url del audio>", "creditos": 177}, "7": {"voz": "…"}}` (`s1` una secuencia, `7` la escena 7;
`palabras`, una URL o la lista, es opcional).

**Una escena que cambió de número y no de texto no se regraba** (m740): `voz --pendientes` reconoce el audio por lo que
dice y lo renombra (tras `aplicar --eliminar` o `--insertar`).

## Si el MCP se cae a mitad

(m595; la clase «el estado llegó en el chat» se repitió 36 veces hasta el 2026-12-10: desde entonces, `descargar --urls`.)

- **No se pierde el guion ni se relanza el Workflow.** El TRABAJO sigue donde lo dejó el Workflow (`listo_para_voz`: el
  guion aprobado, con su cierre); la voz es un paso de la sesión y se retoma sola.
- **Nunca relances un nodo** para «ver si ahora sí»: cobra otra generación. Un lote que ya corrió sigue en ElevenLabs:
  cuando el MCP vuelva (o con el otro conector, «Qué conector», arriba), pide `creative_get_flow_run_status` con los
  `session_ids` que anotaste y pásala por `descargar` (el archivo `audio/estado/lote_<k>.json`, o `--urls` si llegó al chat).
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
  texto cambiado) y se pasa por `descargar` (actualiza esa escena y suma sus créditos); luego `tiempos`
  otra vez.
- Una escena que alguien oyó y está bien aunque V11 falle (whisper la escribió raro): `python3 scripts/<script>
  escuchar <TRABAJO> --oido N[,N]` (m426) la da por buena mientras su voz no cambie, sin gastar.
- Si falla la frontera de una secuencia: se regraba entera, o esas escenas con `voz --sueltas`.
- Una segunda falla de V11 en la misma escena no se insiste: va al reporte y el usuario la oye.
- Un nombre propio que la voz dice bien y whisper escribe distinto («Xela» → «Sheila»): se suma el par a
  `design/voz/oidos.json` después de oírlo (m238); la escucha lo da por igual, salvo en un número.
