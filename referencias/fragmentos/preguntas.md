# Preguntar al usuario

Usuario, 2026-12-07: «¿por qué haces las preguntas en modo texto y no con la tool de preguntas? arregla eso en el
framework y hazlas bien». **Toda decisión que es del usuario se pregunta con AskUserQuestion**, nunca como una lista en
texto que termina en «dime cuál». Vale en todos los comandos: el gancho y el cierre (regla 11), el estilo y las capas
del plano (C3D1), el sí al mapa (C3D20), la previa, las mejoras y correcciones del crítico, las `faltas_pendientes`, el
plan de una serie, el montaje y la miniatura de /youtube-long, la candidata de /fecha, las mejoras de /analyze-improve y
cualquier otra duda que un comando mande preguntar. `scripts/check_docs.py` (D8) exige que todo comando con una parada
del usuario cite este archivo.

## Antes de la llamada

- El texto previo es solo contexto: las rutas completas de lo que hay que mirar (hojas, storyboard, video de la previa),
  lo que comprobaste (una cita, el estado de verificación, un aviso de gate) y tu recomendación. No termina en
  pregunta: la pregunta es la herramienta.
- Mira tú las hojas (Read) antes de preguntar: el diálogo no enseña imágenes, así que el usuario decide con tu
  descripción y las rutas.

## La llamada

- **Una llamada por parada**, con las decisiones de esa parada juntas (hasta 4 preguntas). En el cierre de /video-3d:
  cierre · mapa (si hay `AVISO C3D20`) · mejoras y correcciones · previa. Si son más de 4, la segunda llamada va
  después de la primera respuesta.
- **Cada pregunta se entiende sola**: el diálogo puede tapar el texto de antes. Dice de qué video y de qué escena
  habla y trae lo mínimo para decidir (la voz que precede al cierre, los segundos del mapa…).
- `header` de ≤ 12 caracteres: «Gancho», «Cierre», «Estilo», «Mapa», «Previa», «Correcciones».
- 2–4 opciones; «Otro» lo pone la herramienta: ahí el usuario dicta su gancho o su cierre, o escribe el id de la quinta.
- **La recomendada va primero** y su `label` termina en «(Recomendado)».
- `label` corto (1–5 palabras: id + familia o forma, «g1 · recorrido»); `description` = la voz o la frase final
  **literal** y el aviso que toque: ⚠ una sola fuente, «NO REPETIR» (G3D2), bloqueado por el crítico y por qué. En un
  gancho, además, **cómo abre** («abre: «En Guatemala, …»», «abre: «¿Por qué…?»»), tal como lo imprime `ganchos
  --opciones` (en `/video-3d`, `video3d.py ganchos <TRABAJO> --check`), y «REPITE» con su motivo si la apertura ya viene seguida en el feed (R17: se avisa y el usuario decide).
- **Cinco candidatos** (gancho, cierre): 4 botones y el quinto con su texto completo en la pregunta («… o escribe c4
  en Otro»). Al texto va el más débil (el que bloquea el crítico o el que falla una comprobación); ninguno se esconde.
  Si un script ya filtró los que no pasan su gate (`cierres --opciones` de /historia ofrece solo los ✓), pregunta con
  los que quedan.
- `preview` para comparar ganchos o estilos: kicker y titular, la voz y lo que se ve, en unas líneas (el preview no
  muestra imágenes). Una pregunta con preview no puede ser `multiSelect`.
- `multiSelect: true` para mejoras y correcciones (se pueden querer varias). Que la pregunta diga qué pasa si no elige
  ninguna («si no quieres ninguna, escribe "ninguna" en Otro»).
- Un sí o no (el mapa C3D20, la previa, aprobar el montaje) también va por la herramienta, con la consecuencia de cada
  lado en `description`.

## Después

- Lo elegido pasa tal cual: el id al `reanudar` del Workflow; lo dictado en «Otro», literal (`gancho_usuario`, `cierre`
  con el texto, `correcciones_texto`). Las notas que el usuario añada a una opción también son instrucción.
- Si contesta en el chat en vez de en el diálogo, vale igual.
- Va en texto solo lo que no tiene opciones posibles (un tema libre, el texto de un anuncio, un nombre).
