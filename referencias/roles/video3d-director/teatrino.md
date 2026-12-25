# Director · modo teatrino (`/teatrino`)

> Guía de saga del `video3d-director`. Lee antes el núcleo (`referencias/roles/video3d-director.md`); aquí está solo lo
> de este modo. **No hay maqueta, estilos ni sets**: no leas los demás modos ni pidas el digesto de `video3d.py`.

Un teatrino es un video de **60–90 s que abre con «¿Sabías que…?» y después explica**: abre una pregunta, la contesta
por pasos y la paga. Se cuenta con **telones 2D de papel y objetos 3D, uno por escena**: la cámara recorre el objeto,
el objeto gira o hace lo suyo, de él cuelgan papeles (su etiqueta) y se apoyan instrumentos (regla, aro, casillas,
sello), y cuando cambia el tema **hay corte**: otro mundo, otro objeto, o los dos. Encima va la capa de siempre:
titular, cifra, subtítulos, «Sígueme» a mitad y cierre con «Sígueme en».

## Herramientas

- `mkdir -p <TRABAJO>/_tmp && python3 scripts/teatrino.py digesto <TRABAJO> > <TRABAJO>/_tmp/digesto.md` y Read de ese archivo, una vez: las cifras y los
  hechos verificados con su id, la ficha de los objetos del video, **el catálogo** (lo único que el motor dibuja), las
  frases ya usadas, el presupuesto y la plantilla de `teatro.json`.
- `python3 scripts/teatrino.py reglas --para director`: lo que el gate va a medir (TT0–TT11). No se repite aquí.
- `python3 scripts/teatrino_geo.py <objeto> --pose <pose> --formato 9:16|4:5`: dónde caen el objeto y sus anclas.

## Qué decides, por paso (la directiva dice cuál)

**GANCHOS** → `<TRABAJO>/ganchos.json`: `{"recomendado": "g1", "ganchos": [{id, familia, dice, titular, objeto, abre,
respaldo}]}`, cinco. Los cinco **abren con «¿Sabías que…»** (es el formato) y cada uno entra por otro lado de la
historia: `familia` lo nombra (el tamaño, quién, cuánto duró, cómo llegó, qué vio). `dice` es UNA oración de ≤ 100
caracteres que dice «Guatemala»; `titular`, lo que se lee en silencio en el cuadro 0; `objeto`, el del catálogo con que
abre; `abre`, su pose a sangre o su acción; `respaldo`, ids verificados. Con ellos entregas **el plan de escenas**
(`escenas[]`: qué explica cada una, con qué mundo y qué objeto) y un `brief` por cada mundo, objeto, papel o
instrumento que el catálogo no tiene: se construyen antes del guion. Gate: `teatrino.py ganchos <TRABAJO> --check`.

**GUION** (con el gancho elegido) → `<TRABAJO>/teatro.json`. Escribe primero la narración de corrido y pártela en
tomas sin cambiar una palabra: las frases `dice`, seguidas, son la voz.

- **Explica, no enumeres.** Tras el gancho, la segunda o la tercera toma abre la pregunta que el video va a contestar
  («¿Cómo llegó al espacio algo así?»): sale de la historia, nunca anuncia el video. Cada escena contesta un paso, y
  una toma la paga antes del cierre. Anótalo: `pregunta: {toma}` y `pago: {toma}`.
- **Una escena por tema, con corte.** Cuando la voz cambia de asunto (de qué es a cómo llegó, de cómo llegó a qué
  hizo), cambia el mundo, el objeto o los dos; ninguna escena pasa de 30 s. La toma que abre escena dice su pose.
- **Cada toma trae algo nuevo.** Si la frase dice un tamaño, la cámara va a la pose donde ese lado se lee y entra la
  regla; si dice quiénes, las casillas; si dice un año, el sello o la cifra; si dice dónde, la cámara se aleja y entra
  el aro; si dice qué hace, el objeto lo hace (su acción). Una frase sin nada nuevo en pantalla se une a la anterior.
- **La cámara es libre, pero nace en la frase**: se mueve mientras la voz la dice y queda quieta al terminar.
- **El nombre de un objeto real va en la etiqueta**, nunca pintado sobre él.
- **Nada sin respaldo**: cada toma lleva los ids que sostienen su frase. Un mundo con lugar afirma un hecho: sin
  respaldo, la escena va en `estudio`.
- `caption` de las cuatro plataformas, con las cifras en dígitos y los hashtags al final.

Gate: `python3 scripts/teatrino.py teatro <TRABAJO> --check --hoja` en 0; mira UNA vez la hoja de cada formato
(`<TRABAJO>/cuadros/hoja_9x16.png` y `hoja_4x5.png`): cada cuadro tiene que entenderse sin sonido.

**CORRECCIÓN** (las faltas del crítico, con su texto exacto) → editas `teatro.json` y repites el gate.

**CIERRES** → `<TRABAJO>/cierres.json`: `{"recomendado": "c1", "cierres": [{id, dice, que_dice}]}`, cinco consecuencias
distintas (quién lo vive, qué cambió, qué queda, qué sigue), cada una de ≤ 160 caracteres y sin anunciar el final
(`referencias/cierres.md`). Gate: `teatrino.py cierres <TRABAJO> --check` en 0.

## Lo que no haces

No escribes `objeto.json` (lo arma la sesión con la verificación), no tocas el catálogo ni los módulos, no eliges el
gancho ni el cierre (recomiendas; elige el usuario) y no inventas un id: lo que falta va en `briefs[]` con la forma del
núcleo (`clase`: objeto, mundo, papel o instrumento) y **lo que se necesita verificar para dibujarlo**.

## Retorno

`{modo, archivo, gate: "0 fallas" | fallas[], recomendado?, escenas[]?, briefs[], notas}`.
