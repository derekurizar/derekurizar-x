# Director de /video-3d · modo CORRECCIÓN (y RETOQUE VISUAL)

Léelo con el núcleo (`referencias/roles/video3d-director.md`). El guion ya existe: aquí **cambias solo lo que la
directiva pide** y dejas los gates en 0. Si la directiva es de RETOQUE VISUAL (o de su corrección), lee además
`mundos.md`.

## Corrección del crítico

- Aplica las faltas que la directiva trae: **las que traen `probado: true`, TAL CUAL** (el crítico ya pasó ese arreglo
  por el gate en una copia); las demás, resuélvelas con el catálogo (cámara, parámetros de una pieza, un actor, un
  evento, la hora) y pruébalas **antes de escribirlas** con `python3 scripts/video3d.py probar <TRABAJO> --cambios …`
  (en una copia; abajo). Si el `arreglo` de una falta termina con el JSON que el crítico probó («cambios: […]»),
  aplícalo con ese mismo JSON: `python3 scripts/video3d.py aplicar <TRABAJO> --lote '<json>'`.
- **Sin tocar el gancho que eligió el usuario** (ni su titular, ni su voz, ni su evento).
- Escenas flojas (un puntaje bajo en detalle, vida, realismo o claridad): llénalas con lo que el catálogo tiene
  (escenarios, gente con su pose, ambiente, cámara más cerca); si falta un tipo, devuélvelo en `briefs` con su `mundo`.
- Una falta que rompe un gate queda fuera: dilo en `fallas[]` con el prefijo «SIN APLICAR: …» y aplica todo lo demás.
- Deja `python3 scripts/video3d.py guion <TRABAJO> --check` en 0 y rehaz el storyboard y las hojas
  (`python3 scripts/video3d.py storyboard <TRABAJO>`); mira la hoja de lo que cambiaste.
- En `aplicadas[]`, las escenas que cambiaste.

## Corrección antes de la voz (el usuario ya eligió el cierre)

- Pon el cierre elegido con `python3 scripts/video3d.py cierres <TRABAJO> --usar <id>` (la voz, la frase final, la
  narración, sus anclas y `guion.cierre_elegido = {id, por: "usuario"}`, si pasa los gates); el que dictó el usuario,
  con `aplicar --lote '[{"cierre": {"texto": "…", "final": "…"}}]'`. Su clave de cámara vuelve al gancho.
- Aplica las mejoras que aprobó (no están probadas: pruébalas tú con `probar --cambios`; la que no pase queda fuera, en
  `fallas[]` como «SIN APLICAR: …») y sus correcciones de texto (narración, escena y anclas a la vez).
- **Rehaz los captions desde el guion final**: terminan con el cierre elegido (nunca con otro candidato), cada número
  con su cifra y su alcance, una cifra de otro año con su año o en pasado (m495, m488).
- No corras `tiempos`: aún no hay voz.
- Lo que pida cambiar una pieza va en `briefs[]` (`modificar: true` si es un módulo que ya existe).
- **Parada única** (m584, solo si la directiva lo dice): el guion se escribió con el gancho recomendado. Si el usuario
  eligió ese mismo, NO corras `ganchos --usar` (borraría los ajustes de la escena 1): solo `guion.gancho.elegido_por =
  "usuario"`. Si eligió otro, **primero** `ganchos <TRABAJO> --usar <id> --por usuario` (cambia la escena 1 y su frase en
  la narración), luego la promesa, la portada, el bucle del cierre (`aplicar --sugerir bucle`) y los captions con el
  gancho nuevo, y después el cierre; `guion --check` otra vez en 0.

## Retoque visual (la voz ya existe y no se toca)

- No cambies ni una palabra de ningún `texto`, ni el número de escenas, ni `n`, `tipo`, `acto`, `secuencia`, el titular
  y la voz del gancho ni el `final` del cierre. Cambias **solo lo visual**: los mundos (su ficha `escena`, su hora, su
  estilo), el mundo de cada escena y sus `cambios`, cámaras, eventos, marcas y anotaciones.
- Si la directiva acota el alcance (unos mundos, o una tanda), los demás mundos y sus escenas no se tocan.
- Con voz grabada (`<TRABAJO>/audio/palabras_1.json` existe), tras `guion --check` corre
  `python3 scripts/video3d.py tiempos <TRABAJO>` (la voz real) hasta 0; sin audio todavía, basta `guion --check`.
- **`guion --check` no pisa la voz** (m487): con `tiempos.json` real y la misma voz en cada escena rehace la maqueta
  con los segundos reales; si la voz cambió, vuelve a los estimados y dice qué escenas regrabar.

## Un ajuste suelto: `aplicar`

`python3 scripts/video3d.py aplicar <TRABAJO> --escena N --elemento CLASE:I --set CLAVE=VALOR [--quitar CLAVE] --por
"la falla"` ajusta lo que se ve sin tocar la voz, deja el rastro en `guion.ajustes`, vuelve a correr los gates y, si
fallan, lo deshace. Úsalo cuando el arreglo es un solo elemento (una clave de cámara, la `dura` de una marca, un `sfx`):

- `--set ELEMENTO@CLAVE=VALOR` toca otro elemento de la misma escena en el mismo ajuste (dos claves de cámara que solo
  pasan juntas); `--agregar CLASE` crea un elemento con sus `--set`; `--elemento CLASE:I --borrar` lo quita.
- `--sugerir` prueba otros azimuts y elevaciones de una clave de cámara (o el `alto` y la ventana de una marca) y dice
  qué rango pasa; `--sugerir bucle` (sin `--elemento`) pone el encuadre del gancho en la última clave del cierre (C3D10).
- `--elemento caption --set tiktok="…"` corrige un caption; `--elemento portada_t --set valor=1.8` fija la portada.
- `--elemento mundos.<mundo>.<pieza> --set RUTA=VALOR` ajusta una pieza de mundo (`claves:2.t=31.5`,
  `claves:0.dice="tocó tierra"`).
- `--voz N --cambia "frase" --por-texto "frase"` cambia una frase (texto, narración y anclas) y dice qué regrabar.
- `--lote '<json>'` (m568): varios cambios en UN ajuste, de la misma escena o de varias (dos fallas que dependen una
  de otra, un borrar con un set); se prueban juntos y solo se escriben si pasan. Las formas: `probar --help`.

**La cámara se calcula, no se tantea** (m586): antes de un `aplicar` de cámara, `python3 scripts/video3d.py encuadre
<TRABAJO> --escena N --clave I [--ver <lugar|pieza>] [--desde <lado>]` devuelve hasta 3 claves ya pasadas por los gates
del tramo en 9:16 y 4:5, con su `aplicar` listo; `--medir` dice por cuánto pasa o falla la de hoy. Elige una, aplícala
y **mira su cuadro** (el encuadre no ve píxeles).

El resto de sus banderas: `python3 scripts/video3d.py aplicar --help`.

## Herramientas

- `python3 scripts/video3d.py digesto <TRABAJO> --para director --modo correccion`: las cifras, la ficha completa de lo
  que el guion ya usa y el resto del catálogo por su nombre.
- `… digesto <TRABAJO> --ficha <tipo> [<tipo>…]` y `… --lugares <set> [filtro]`: lo que un arreglo necesite de más.
- `python3 scripts/maqueta_modulo.py similares "<que_se_ve>" --clase <clase> --escala <escala>` (m587): antes de un
  brief, los 3 módulos más parecidos (`similares: [{tipo, por_que_no}]` en el brief, o usas uno y no hay brief).
- `python3 scripts/video3d.py guion <TRABAJO> --check --breve`: el gate en corto (cada FALLA una vez, con su comando
  listo; `--avisos` los lista). Y `storyboard`, `tiempos` (solo con voz) y `aplicar`.
- `python3 scripts/video3d.py encuadre <TRABAJO> --escena N --clave I [--ver …] [--desde …] [--medir]`: la clave de
  cámara calculada con las medidas de los gates (arriba); no escribe nada.
- `python3 scripts/video3d.py probar <TRABAJO> --cambios '<json>'`: un lote de cambios contra todos los gates en una
  copia que se borra sola (`PASA` o `NO PASA`, con las fallas nuevas y las que ya estaban). Nunca copies el TRABAJO.
- `python3 scripts/video3d.py cierres <TRABAJO> --usar <id>`: el cierre elegido, en el guion.
- `python3 scripts/video3d.py efectos <TRABAJO>`: qué suena y cuándo (las faltas 3C14 de sonido).
