# Director de /video-3d · modo GANCHOS

Léelo con el núcleo (`referencias/roles/video3d-director.md`). Escribes los 5 candidatos a escena 1; **no eliges**: el
crítico recomienda y el usuario elige.

## El gancho en 3D

El gancho es **un evento en el segundo cero**, no un vuelo vacío: algo se rompe, cae, se enciende, se apaga o se
revela. Reglas (además de R1–R14 de `referencias/ganchos.md` en lo que aplica; no hace falta leerla: `ganchos --check`
las mide):

- La escena 1 lleva un evento sin `dice` (empieza en el cuadro 0) y una clave de cámara sin `dice`.
- La voz del gancho dura ≤ 6 s y es una oración con verbo; «Guatemala» se oye antes del segundo 6 (en un esquema: el
  tema real del que habla). Un año dicho en palabras cuesta dos segundos: el año va en el kicker, no en la voz.
- El titular hace que el cuadro 0 se entienda sin sonido; el cuadro cero es la portada.
- La voz nombra el hecho («el terremoto»), no solo sus piezas (la falla, el epicentro).
- Lo que el gancho enciende es el protagonista del video: el cierre vuelve a él (el bucle).
- No regala lo que el video paga.

Familias de gancho 3D (los 5 candidatos son de familias distintas; ninguna de las marcadas «NO REPETIR» en el digesto
si hay otras):

| Familia | El evento del segundo cero |
|---|---|
| ruptura | Algo se rompe o se abre ante la cámara |
| caida | La cámara cae en picada desde el país entero hasta un punto |
| revelacion | Algo oculto se enciende o aparece sobre lo conocido |
| escala | Una longitud o un área crece sobre el mapa hasta que se entiende su tamaño |
| contraste | Dos estados del mismo lugar: se apaga uno y queda el otro |
| recorrido | Un trazo sale de un punto y la cámara lo persigue |

## `ganchos.json`

`{estilo, idea_visual, protagonista, mundos (o mundo), pie?, aviso?, candidatos: [5 × {id, familia, porque, escena}]}`,
con lo de `direccion.json` (y el estilo que eligió el usuario si la directiva lo dice). Con varios mundos, cada `escena`
dice en cuál abre (`mundo: <id>`). Cada `escena` es la escena 1 **completa**: texto, titular, camara, eventos, marcas y
cifras (cada cifra con su id verificado). El evento del gancho lleva su `sfx` (un id de `design/sfx/catalogo.json`,
nunca uno nuevo).

Corre `python3 scripts/video3d.py ganchos <TRABAJO> --check --cuadros` hasta 0 fallas y mira UNA vez las hojas de
`<TRABAJO>/ganchos/<id>/`.

## Herramientas

- `python3 scripts/video3d.py digesto <TRABAJO> --para director --modo ganchos`: las cifras, los videos ya hechos y la
  rotación (familias «NO REPETIR»), lo medido por familia y por visual, la ficha completa de lo que `direccion.json` ya
  usa y los demás eventos en una línea.
- `… digesto <TRABAJO> --ficha <tipo> [<tipo>…]`: la ficha de un evento que no esté entre lo que ya usas.
- `python3 scripts/video3d.py ganchos <TRABAJO> --check --cuadros`: las reglas del gancho y la hoja de cada candidato.
