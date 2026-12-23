# La voz con el MCP de ElevenLabs

El paso de voz de todos los flujos de video. Cada comando lo cita y dice solo lo suyo: el nombre del flow y su script
(`<script>` = `video.py`, `historia.py`, `explica.py`, `sabias.py`, `congreso.py`, `express_historia.py` o
`video3d.py`; todos reenvían `voz`, `voz-falsa`, `descargar` y `escuchar` a `video.py`). Con `sin-voz`: `python3
scripts/<script> voz-falsa <TRABAJO>` (0 créditos) y se salta este paso.

## El camino

**`python3 scripts/<script> voz <TRABAJO> --plan`** imprime las llamadas lote por lote, con sus créditos. Síguelo en
orden: cada lote queda descargado antes de empezar el siguiente, así lo ya grabado no depende de que el MCP siga vivo.

1. Carga con una sola llamada a ToolSearch `creative_create_flow`, `creative_add_flow_node`,
   `creative_run_flow_nodes` y `creative_get_flow_run_status`. Si el MCP local `elevenlabs` pide iniciar sesión, usa
   el conector `mcp__claude_ai_ElevenLabs__*`: trae las mismas herramientas.
2. Dile al usuario la cifra del plan («dile al usuario: ≈ N créditos»): lo estimado más el margen de las retomas.
3. `creative_create_flow` con el nombre que dice el comando, una vez.
4. Un `creative_add_flow_node` por nodo: `node_type: "tts"`, `model_id: "eleven_multilingual_v2"`, el `voice_id` del
   plan, `model_parameters: {"language_code": "es"}` y el `prompt` exacto de `voz <TRABAJO>` (las cifras ya van en
   palabras). Un nodo es una secuencia de 2–5 escenas grabada de corrido o una escena suelta.
5. `creative_run_flow_nodes` con **`generations_count: 1`** y lotes de ≤ 3 nodos. La locución es determinista: un
   nodo no se relanza para «ver si ahora sí», porque cobra otra generación y sale igual.
6. `creative_get_flow_run_status` con los `session_ids` del lote hasta `all_completed`. No hace falta Scribe: la
   voz ya trae sus tiempos por palabra.
7. **El estado se guarda solo.** Un hook (`scripts/hooks/estado_voz.py`) escribe la respuesta terminada en
   `sesiones/_descargas/voz_estado/<flow_id>/` y te deja dos líneas con esa carpeta, los audios y lo cobrado. Con
   ella: `python3 scripts/<script> descargar <TRABAJO> --estado sesiones/_descargas/voz_estado/<flow_id>`. Baja
   cada audio, corta cada secuencia en sus escenas con los tiempos reales por palabra y anota los créditos cobrados.
8. Al final, `voz <TRABAJO> --pendientes --plan` tiene que decir «nada por generar».

Si la respuesta te llega entera (una sesión sin el hook), no la copies: `descargar <TRABAJO> --urls "<url 1>" "<url
2>" …` con la URL de cada audio. Reconoce cada nodo por lo que dice, pone las palabras por los silencios (± 0.1 s) y
marca los créditos como estimados. `descargar --nodos` sirve para decir a mano qué URL es de qué nodo.

## Si el MCP se cae a mitad

- El guion sigue aprobado y lo descargado está en `<TRABAJO>/audio`: no se relanza el Workflow ni ningún nodo.
- Un lote que ya corrió sigue en ElevenLabs. Cuando el MCP vuelva (o con el otro conector), pide su estado con los
  `session_ids` que anotaste y descárgalo como siempre.
- `voz <TRABAJO> --pendientes --plan` lista solo lo que falta.
- Para ver el video mientras tanto: `voz-falsa <TRABAJO> --previa` aparta la voz real en `audio.real/` y graba la
  falsa; con ella, `producir <TRABAJO> --sin-escucha` deja una previa que no se entrega ni se registra. Cuando el MCP
  vuelva, `voz-falsa <TRABAJO> --restaurar` y `voz --pendientes --plan`. Sin `--previa`, `voz-falsa` no pisa una voz
  real.
- Dilo en el reporte: qué lote quedó a medias y cómo se retomó.

## Retomas

- **Una retoma cambia el texto.** El mismo prompt da el mismo audio. Antes de regrabar se cambia la grafía de lo que
  falló (una sigla, una coma, el orden de la frase) con `aplicar` o un retoque del guion; si nada se puede cambiar,
  no se regraba: va al reporte y el usuario la oye. En `/video-3d`: `video3d.py aplicar <TRABAJO> --voz N --cambia
  "…" --por-texto "…"` y luego `voz --sueltas N`.
- `voz --pendientes` lista las secuencias enteras que hay que regrabar; `voz --sueltas`, solo las escenas cambiadas
  como nodos propios. Una escena que cambió de número y no de texto no se regraba: se reconoce por lo que dice.
- Una escena que no se alinea en `tiempos` o falla la escucha se regraba sola (con el texto cambiado) y pasa por
  `descargar`; si falla la frontera de una secuencia, la secuencia entera o esas escenas con `--sueltas`.
- Una segunda falla de la escucha en la misma escena no se insiste: va al reporte y el usuario la oye. Si alguien la
  oyó y está bien, `escuchar <TRABAJO> --oido N[,N]` la da por buena mientras su voz no cambie.

## Grafías para la voz

- `design/voz/grafias.json` dice cómo se escribe en el prompt una palabra que la voz lee mal (`PBSUCCESS` en pantalla
  → `PB Success` en la voz). Solo cambia la voz: pantalla, subtítulos y gates siguen con la clave. Una grafía nueva
  entra con su `por_que` después de probarla en una retoma corta.
- Las siglas que se dicen como palabra o deletreadas están en `SIGLAS` de `numeros_es.py`.
- Un nombre propio que la voz dice bien y whisper escribe distinto («Xela» → «Sheila») se suma a
  `design/voz/oidos.json` después de oírlo.
