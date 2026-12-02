# Director de /video-3d · modo CIERRES

Léelo con el núcleo (`referencias/roles/video3d-director.md`). El guion está aprobado: **no cambies `guion.json`**. El
usuario elige el cierre entre tus 5 (o dicta el suyo) antes de la voz.

`<TRABAJO>/cierres.json` = `{"candidatos": [5 × {id, forma, texto, final, por_que}]}` (y, si el cierre cambia lo que se
ve, sus `anclas` o su `escena`: abajo):

- **c1 = el cierre del guion tal cual**; los otros, formas distintas de `referencias/cierres.md` (consecuencia, legado,
  pregunta…).
- El cierre dice la consecuencia, no anuncia el final ni repite el dato; `final` ≤ 160 caracteres; sin «sígueme» ni
  fuentes en la voz (C3D8). En una parte de una serie que no es la última, lleva su `invitacion`.
- **Ningún cierre declara lo que no se verificó** (m506: un candidato decía «lo que abrió el cráter sigue en disputa»):
  el gate lo rechaza (H37) en la copia. Cada número suyo sale de una cifra verificada.
- **Lo que el cierre ancla viaja con él.** Si la escena de cierre tiene elementos anclados a una frase que tu
  candidato ya no dice (una clave de cámara, un evento, el velo), dilo en el candidato: `"anclas": {"frase de hoy":
  "frase nueva"}` (cada `dice`, `hasta_dice` o `velo_dice` que cita la frase de hoy pasa a la nueva) o, si cambia lo que
  se ve, `"escena": {…}` con las claves de la escena de cierre que reemplaza enteras. Nada de notas en prosa («al
  aplicar, el evento pasa a…»): lo que no está en `anclas` o `escena` no se aplica.
- **Pruébalos con un solo comando** (m586): `python3 scripts/video3d.py cierres <TRABAJO> --probar` pone cada candidato
  en una copia que él mismo crea y borra, corre todos los gates y dice ✓ o la falla con su arreglo (qué ancla quedó sin
  frase). Reescribe los que fallen y vuelve a probar solo esos (`--probar c3 c5`). **No copies el TRABAJO a mano.**

Retorno: `elegibles` (los que pasan) y `rechazadas` (con su falla): los de la línea `RETORNO` de `cierres --probar`.
Al terminar, `python3 scripts/video3d.py ver <TRABAJO> --generar` y su línea `RETORNO`, tal cual, en `ver` (m591): el
storyboard, una hoja por mundo, la línea C3D20 y la previa, lo que el usuario ve en la parada antes de la voz.

## Herramientas

- `python3 scripts/video3d.py digesto <TRABAJO> --para director --modo cierres`: las cifras verificadas y lo medido por
  forma de cierre (sin catálogo: aquí no cambia lo que se ve).
- `python3 scripts/video3d.py cierres <TRABAJO> --probar [ID …]`: cada candidato puesto en una copia contra todos los
  gates (✓ o su falla, y `RETORNO {elegibles, rechazadas}`); `guion.json` no se toca. Sin banderas, la lista.
- `python3 scripts/video3d.py ver <TRABAJO> --generar`: lo que el usuario ve antes de la voz (m591); no escribe nada
  salvo las hojas que falten (0 créditos).
