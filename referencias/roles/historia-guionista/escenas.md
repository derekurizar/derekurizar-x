# Qué escena para cada tramo

La forma exacta de cada tipo, sus topes y los ids que puedes usar (fotos, redes viales, animaciones) vienen en tu
digesto, en «Límites del guion»: salen del código y siempre están al día. Aquí está lo que el digesto no dice: cuándo
conviene cada una.

## Las de todos los días

- **`foto`** — el tramo tiene una imagen propia. Siempre con una foto verificada del digesto. Si el hecho no tiene
  foto, usa una de referencia y dilo en el chip («De referencia», o la época sin año); el `lugar` del chip es el de
  la foto, no el del hecho: un local de Nueva York no va bajo «Miami». Tampoco le cambies la época: una foto de
  2021 no va bajo «1978». Su `titular` es el golpe de arriba de la mesa: dice de qué va el tramo sin adelantar la
  cifra ni el desenlace. Si no queda ninguna foto, cuenta el tramo con una cita o un golpe.
- **`cita`** — una declaración que importa. La voz dice quién habla y después lee la frase literal; lo demás va
  antes o después de la frase, no en medio. Una frase en otro idioma: la voz dice solo la traducción y la pantalla la
  muestra en español (el original queda en las fuentes). `retrato` solo con una foto de quien habla.
- **`golpe`** — una cifra o una frase corta que merece la pantalla sola.
- **`dividida: [foto_a, foto_b]`** en una foto — dos personas frente a frente, con un retrato de cada una.
- **`ruta`** en una foto — la historia se mueve entre 2–4 departamentos (el contenedor del puerto a la capital). Con
  un solo lugar basta `depto`.
- **`adivina`** — una vez por historia, justo antes de la revelación mayor.

## Los tableros

Una escena tablero (`explica`, `vias`, `deptos`, `lupa`, `cortina`, `archivo`, `bandos`, `red`) ocupa la mesa sola:
mientras suena su voz solo se ve su animación.

- **Un paso por oración.** Cada oración de su voz enciende un paso, una capa o una pieza. El realizador no puede
  meter piezas dentro de un tablero, así que una oración sin paso deja la pantalla quieta y eso no tiene arreglo
  después de grabar la voz. Antes de entregar, cuenta: oraciones de la escena = pasos. Si sobra una oración, dale su
  paso o llévala a la escena vecina.
- **Los pasos dicen sus palabras en el orden de la voz** y empiezan con una palabra que la voz dice: «2011 · El
  Salvador», no una sigla suelta que la voz repite seis segundos después.
- **No metas en esa voz un nombre, una nota o una fecha que merezca su propia pieza**: va en la escena anterior o en
  la siguiente.
- **`tarjeta` casi nunca.** La mesa ya dibuja cifras y barras como piezas. Para una cifra, un `golpe` o una `foto`
  con `cifra`; para una serie, `explica` o `archivo` con `barras`.

**`explica`** — la historia tiene un mecanismo que se entiende viéndolo. Primero nombra el `mecanismo` (lo que hace
la historia en ese tramo, no el tema); después escribe el `brief` (qué se ve y cómo se mueve). Reutiliza una
animación del catálogo solo si muestra ese mismo mecanismo; pedir una nueva (`animacion: null`) es lo normal, y
`cadena` no es el comodín. Lo que la animación dibuja lleva nombre: `rotulos {limite, base}` dice qué es la línea
(«Renuncia», no «límite») y qué había al empezar; `sujeto` si el mecanismo le pasa a una persona. Los `pasos` se
escriben como en pantalla («El CACIF», aunque la voz diga «el Cacif»). Si la escena siguiente sigue en lo mismo,
hazla otra `explica` con `continua: true`, la misma animación y solo los pasos nuevos.

**`red`** — hay cuatro o más actores conectados. Sin `estilo` es el organigrama: úsalo cuando importa quién manda a
quién (arriba quien manda; los de la misma altura, lado a lado). Con `"estilo": "tablero"`, cada persona entra cuando
la voz la nombra y un hilo une a dos cuando un hecho los relaciona: úsalo cuando importa quiénes son y que se
conocen. Cada arista es un hecho publicable; si es un alegato, la voz lo atribuye. Sin tachas ni marcas sobre las
caras. Con más de dos personas a una misma altura, deja en la red solo a quienes la voz nombra.

## Las escenas con archivos reales

Úsalas cuando el archivo es la prueba: una foto donde hay algo que ver, un documento que lo dice, dos fotos del mismo
lugar. Una historia lleva las que sus archivos piden, casi nunca más de dos o tres. En todas, `dice` es la palabra o
el nombre que la voz dice cuando eso entra (sin cifras, en el orden de la voz), y la primera frase ya muestra algo.
Sus reglas: `python3 scripts/historia.py reglas H23 H27 H28 H29 H30 H31 H32 H33` (pide solo la que uses).

- **`vias`** — la historia pasa en las calles de una ciudad: por dónde entra la cola, dónde se juntan las calzadas,
  hacia dónde creció. Es el mapa real, y cada frase le suma una capa: una entrada que se llena (`arterias`), un
  lugar con su dato (`lugar` + `etiqueta`), el dato grande (`cifra` + `rotulo`), cuánto creció un municipio
  (`burbuja`), la vía del tren (`riel`) o un acercamiento (`zoom`). Con `nivel` cuentas una hora del día o un antes y
  después; si los niveles no salen de un dato, la voz no los presenta como medida. Si la ciudad o la calle que
  necesitas no está en tu digesto, dilo en tu retorno: no inventes ids.
- **`lupa`** — una foto que se interroga. Antes de escribir los puntos, mira la foto (Read de `fotos/<id>.jpg`): `x`
  e `y` dicen dónde está cada cosa. La etiqueta dice lo que se ve; lo que no se ve va en la voz con su hecho.
  `estilo: "pistas"` para un objeto (la botella, el billete): las etiquetas se quedan.
- **`deptos`** — la historia pasa por varios departamentos. `arco` une el de la capa anterior con el de esta (el
  viaje del producto, del dinero); `onda` suelta un anillo desde el primero (un sismo, una noticia que corre).
- **`pagina`** — la fuente es un PDF y la frase está ahí, a la vista. Arma la página con `python3 scripts/historia.py
  pagina <TRABAJO> --id <id> --url <la fuente ya leída> --frase «el trozo literal»`: te imprime la frase tal como
  está, y esa es la que lee la voz, después de decir de quién es el documento. Si la fuente no es un PDF, una `cita`
  con `documento`.
- **`cortina`** — antes y ahora. La voz cuenta primero la foto de antes; `dice` es la palabra del salto («hoy»,
  «después»). Si las dos fotos no son del mismo lugar o de la misma cosa, no es una cortina: son dos fotos.
- **`archivo`** — varias piezas, una por frase: `tira` para una línea de tiempo con fotos, `capas` para recortes que
  se apilan, `mesa` para las pruebas del caso, `conteo` cuando la cifra es una cuenta de cosas que se pueden
  fotografiar, `barras` cuando una serie corta cuenta el cambio.
- **`bandos`** — la historia tiene dos lados y caras conocidas en cada uno. Cada persona va en su lado por un hecho
  verificado (su voto, su firma, su cargo), no por una opinión tuya.
