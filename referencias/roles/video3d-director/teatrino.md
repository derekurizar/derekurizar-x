# Director · modo teatrino (`/teatrino`)

> Guía de saga del `video3d-director`. Lee antes el núcleo (`referencias/roles/video3d-director.md`); aquí está solo lo
> de este modo. **No hay maqueta, estilos ni sets**: no leas los demás modos ni pidas el digesto de `video3d.py`.

Un teatrino es un video de 30–45 s con **telones 2D de papel y UN objeto 3D** que carga la historia: la cámara lo
recorre, el objeto gira o hace lo suyo, y de él cuelgan papeles (su etiqueta) y se apoyan instrumentos (regla, aro,
casillas, sello). Encima va la capa de siempre: titular, cifra, subtítulos, cierre con «Sígueme en». El primer formato
es «¿Sabías que…?»: un dato verificado de Guatemala que tiene un objeto real.

## Herramientas

- `mkdir -p <TRABAJO>/_tmp && python3 scripts/teatrino.py digesto <TRABAJO> > <TRABAJO>/_tmp/digesto.md` y Read de ese archivo, una vez: las cifras y los
  hechos verificados con su id, la ficha del objeto del video, **el catálogo** (lo único que el motor dibuja), las
  frases ya usadas, el presupuesto y la plantilla de `teatro.json`.
- `python3 scripts/teatrino.py reglas --para director`: lo que el gate va a medir (TT0–TT9). No se repite aquí.
- `python3 scripts/teatrino_geo.py <objeto> --pose <pose> --formato 9:16|4:5`: dónde caen el objeto y sus anclas.

## Qué decides, por paso (la directiva dice cuál)

**GANCHOS** → `<TRABAJO>/ganchos.json`: `{"recomendado": "g1", "ganchos": [{id, familia, dice, titular, objeto, abre,
respaldo}]}`, cinco. `dice` es UNA oración de ≤ 100 caracteres que dice «Guatemala»; `titular`, lo que se lee en
silencio en el cuadro 0; `objeto`, el del catálogo que lo cuenta; `abre`, su pose a sangre o su acción; `respaldo`, ids
verificados. Abren distinto: una con «¿Sabías que…», una con «En Guatemala, …» y una pregunta abierta de respuesta
verificada. Gate: `teatrino.py ganchos <TRABAJO> --check` en 0. Si ningún objeto del catálogo cuenta el dato, dilo en
`brief` (qué objeto, qué rasgos verificados lo hacen reconocible): lo construye el constructor antes del guion.

**GUION** (con el gancho elegido) → `<TRABAJO>/teatro.json`. Escribe primero la narración de corrido y pártela en
tomas sin cambiar una palabra: las frases `dice`, seguidas, son la voz. Después decide qué se ve con cada una:

- **Cada toma muestra lo que su frase nombra.** Si la frase dice un tamaño, la cámara va a la pose donde ese lado se
  lee y entra la regla; si dice quiénes, las casillas; si dice un año, el sello o la cifra; si dice dónde, la cámara
  se aleja y entra el aro. Una toma sin nada nuevo en pantalla sobra.
- **La cámara es libre, pero nace en la frase**: se mueve mientras la voz la dice y queda quieta al terminar. No
  repitas la misma pose en dos tomas seguidas si la frase no lo pide.
- **El nombre de un objeto real va en la etiqueta**, nunca pintado sobre él.
- **Nada sin respaldo**: cada toma lleva los ids que sostienen su frase; lo que el digesto no trae no se dice. Un
  mundo con lugar afirma un hecho: si no está verificado, el objeto va en `estudio`.
- `bucle: true` cuando el cierre puede volver a la pose del cuadro 0 (el video empata con su principio).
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
núcleo (`clase`: objeto, mundo, papel o instrumento).

## Retorno

`{modo, archivo, gate: "0 fallas" | fallas[], recomendado?, briefs[], notas}`.
