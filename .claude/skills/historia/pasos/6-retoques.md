# Paso 6 · Retoques

El usuario pide un cambio después de aprobar o de grabar: otro gancho, otra foto, reescribir una escena, otro
cierre, quitar una cita.

## De pantalla (otra pieza, otra foto, quitar un recorte, un texto que no da tiempo de leer)

No toca el guion ni la voz. Workflow `plano` con `args: {"trabajo": "<TRABAJO>", "notas": "<lo que pidió el usuario,
literal>"}` → `plano_listo` → muestra `plano.md` → `producir` (graba entero, en los dos formatos) → `entregar`.

## De texto o de voz

1. Workflow `historia` con `args: {"trabajo": "<TRABAJO>", "tema": "<tema>", "desde": "retoque", "notas": "<lo que
   pidió el usuario, literal>"}`. El guionista aplica solo eso y conserva las demás voces; después pasan el gate, el
   oyente y el crítico. Las faltas que traen `cambios` se aplican tal cual con `historia.py aplicar`.
2. Lee `veredicto` y `voces_cambiadas`. Si no pasa, pregunta. Si las voces que cambian cuestan créditos que el
   usuario no pidió, dilo antes de generarlas.
3. `python3 scripts/historia.py voz <TRABAJO> --pendientes` lista lo que hay que regrabar con sus créditos
   (`--sueltas` para regrabar solo esas escenas). Genera solo esos nodos (`pasos/3-fotos-y-voz.md`).
4. `producir`. En la mesa, si la voz de una escena cambió, sus golpes del plano pueden quedar sin palabra o sin
   tiempo de lectura: lo que falle se arregla con el Workflow `plano` y `notas` que digan qué escenas cambiaron. Con
   el motor propio, `grabar <TRABAJO> --solo <n,…>` regraba solo esas escenas.
5. `entregar` → `memoria.py --historia` (reemplaza el registro del mismo slug) → `make validate`.
