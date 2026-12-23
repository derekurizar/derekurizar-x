# Paso 1 · Preparar

## Los argumentos

- `<tema>`: cualquier evento o historia de Guatemala (una marca, una empresa, una persona, un proceso, un caso de
  justicia). Sin tema, pregúntalo.
- Si el pedido dice «en menos de un minuto», «corto» o «express»: `/historia` dura 2–3 minutos y no tiene forma
  corta. Antes de empezar, pregunta si va por `/noticia-express-historia` (un hecho que acaba de pasar, ≤ 60 s en la
  mesa), `/noticia-express` (en 3D), `/sabias` (un dato en 20–30 s) o por `/historia` completa.
- `sin-voz`: todo el flujo con voz falsa (0 créditos), para revisar el video antes de gastar. No entrega ni registra.
- `fixture`: `make historia-fixture` (la maqueta, sin web ni voz) y termina. Corre en la mesa con `MESA_RENDER=0`:
  pasa los gates del plano y `hyperframes check`, pero su video es un doble sin render. Para ver el dibujo real,
  `make video-fixture-mesa` y abre `sesiones/_fixture_mesa/trabajo/salida/video.mp4`.
- `anuncio:<marca>` o `anuncio:libre`: solo si viene en los argumentos. Tras la entrega normal sigue
  `referencias/fragmentos/anuncio.md`. Sin el sufijo no hay anuncio: no lo propongas.
- `tendencia:<id>` (el video sale de `/trending`; `referencias/fragmentos/tendencia.md`): tras `preparar`, `python3
  scripts/trending.py expediente <id> --trabajo <TRABAJO>`. Lo ya encontrado entra como pistas para los
  investigadores y la tendencia se marca sola al registrar la entrega.

## Preflight

1. `make doctor` (exit 0).
2. `python3 scripts/historia.py preparar "<tema>"`: su última línea es el `TRABAJO` (`sesiones/historia-<slug>`).
   Deja `"realizacion": "mesa"`; `--realizacion propio` solo si el usuario pide el motor viejo.
   - Si avisa que la historia ya se contó, dilo y pregunta si sigue con otro ángulo.
   - Si el `TRABAJO` ya tiene `guion.json`, pregunta si se reutiliza o se empieza de nuevo.
3. Salvo con `sin-voz`, carga con ToolSearch `creative_create_flow`, `creative_add_flow_node`,
   `creative_run_flow_nodes` y `creative_get_flow_run_status` del MCP de ElevenLabs.
4. Dile al usuario qué viene: el Workflow tarda unos 20–40 minutos (investigación y verificación con web, 0
   créditos); después van la voz (≈ 1 crédito por carácter: 1,800–2,600), el Plano (un agente, 0 créditos) y el
   render (≈ 4 minutos por formato; el 9:16 y el 4:5 van en fila).

Sigue con `pasos/2-guion.md`.
