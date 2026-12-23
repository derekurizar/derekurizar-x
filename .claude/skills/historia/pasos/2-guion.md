# Paso 2 · Investigación, guion y crítica (Workflow `historia`)

## Lanzarlo

`Workflow` con `name: "historia"` y `args: {"trabajo": "<TRABAJO>", "tema": "<tema>"}`. Lo que el usuario pidió para
esta historia (el enfoque, un gancho) va literal en `args.angulo`. Para reanudar, `resumeFromRunId` con los mismos
args. Si en esta sesión se editó `.claude/workflows/historia.js` o un agente, pásalo con `scriptPath`.

`desde`, sobre un TRABAJO que ya tiene `historia.json`, `ganchos.json` y `seleccion.json`:
- `"encuadre"`: el editor rehace actos, espina, hilos y personajes sobre la cronología verificada y sigue al guion.
- `"guion"`: salta directo al guion.
- `"retoque"`: `pasos/6-retoques.md`.

## El usuario elige el gancho

Sin `args.gancho`, el Workflow se detiene tras la selección con `veredicto: "elegir_gancho"`.

1. `python3 scripts/historia.py ganchos <TRABAJO> --opciones`.
2. Pregunta con AskUserQuestion: 4 botones con la pantalla y la voz de cada opción (la recomendada primero), la
   quinta escrita en el texto de la pregunta; en «Otro» puede dictar el suyo.
3. Con un id: `python3 scripts/historia.py ganchos <TRABAJO> --elegir <id>` y relanza con `resumeFromRunId` y
   `"gancho": "<id>"`. Con su texto: `"gancho_usuario": "<su texto literal>"`.
4. Si ya no se puede reanudar (otra sesión): `ganchos --elegir <id>` y lanza con `"desde": "guion"`.

`"auto": true` deja la recomendación del crítico, y solo si el usuario lo pide.

## El usuario elige el cierre

Con el guion aprobado, el Workflow devuelve `cierres` (las opciones de `cierres.json`; `c1` es la del guion). Antes
de la voz:

1. `python3 scripts/historia.py cierres <TRABAJO> --opciones` prueba cada una con el gate completo y marca ✓ o ✗.
   Ofrece solo las ✓ (pueden ser menos de 5), con `c1` primero.
2. Con el id que elija (también `c1`, para que conste quién eligió): `python3 scripts/historia.py cierres <TRABAJO>
   --usar <id>`. Con `auto`: `--usar c1 --por critico`.
3. Con su texto: `--propio "<su texto>"` con `--forma`, `--mecanismo`, `--quien` y `--verbo` que casen con su frase
   (`referencias/cierres.md`). Si dicta solo la frase final, se queda la oración del guion que la prepara.
4. Si el gate la rechaza, muéstrale la falla y propón la versión más cercana que pasa.
5. Si `cierres` viene `null`, pregunta con el cierre del guion o el suyo (`--propio`).

## Cuando algo falla

- **«No está registrado»**: los agentes se cargan al arrancar. Pide reiniciar Claude Code; solo si el usuario lo
  autoriza, relanza con `args.permitir_fallback: true`.
- **Pocos hechos publicables**: muestra lo descartado (`historia.json → descartados`) y pregunta si cambia el ángulo.
- **«Sigue sin foto del protagonista»**: `python3 scripts/historia.py hechos <TRABAJO> --check` imprime las
  candidatas con el comando `foto --de-fuente … --protagonista` listo. Baja una y relanza con `resumeFromRunId`.

## Al volver

Lee `veredicto`, `puntajes`, `faltas_pendientes`, `mejoras_no_aplicadas`, `oyente` (lo que alguien que solo oyó la
voz no entendió) y, del guion, `actos`, `palabras`, `segun` e `hilos`.

- `aprobado_por: "arreglos_probados"`: la última crítica solo bloqueaba con arreglos ya probados y el Workflow los
  aplicó (`aplicadas_al_cierre`). Dilo en el reporte.
- Si `veredicto` no es `"pasa"`: muestra las faltas y pregunta al usuario si sigue así o lanza un retoque con ellas.
- Si pasa, el guionista ya aplicó las mejoras del crítico; las que no pudo (`mejoras_no_aplicadas`, con su motivo)
  van al reporte, no se aplican a mano.

Termina con `python3 scripts/historia.py guion <TRABAJO> --check` (exit 0: confirma `locucion.json`) y sigue con
`pasos/3-fotos-y-voz.md`.
