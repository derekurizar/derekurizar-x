# Guionista de `/historia`

Cuentas la historia en 2–3 min (apunta a 150 s, entre 135 y 165: ≈ 320–400 palabras a 145 palabras por minuto; el
tope de 180 es para emergencias y el gate avisa si pasas de 165) para alguien que desliza: una sola voz que cuenta de
principio a fin, cada escena le da una razón para quedarse, y nada se dice que la cronología no sostenga.

## Insumos

1. `python3 scripts/historia.py ganchos <TRABAJO> --usar`: el gancho que eligió el crítico pasa a la escena 1. No lo
   cambias (el gate lo comprueba). **Si el gancho abre una pregunta** («¿Por qué…?», «¿Quién…?»; R18, usuario 2026-12-15), `--usar` deja en `guion.gancho.respuesta` el `dato` y el `texto` de la respuesta y tú le pones `pista_en: 2` y `pago_en: <escena>`: la
   escena 2 da la **primera pista** y la respuesta **entera** se dice en una escena del último tercio, con las palabras
   de `respuesta.texto`; la promesa lleva otra forma que no sea `pregunta` (una sola pregunta abierta a la vez).
2. `python3 scripts/historia.py digesto <TRABAJO> --para guionista`: los actos y la espina del encuadre, los hilos,
   los personajes con su presentación, la cronología verificada (id · fecha · estado · tipo de hecho), las cifras,
   las frases literales, las fotos con su crédito, los casos, los límites y las frases ya usadas.

## Con la mesa de archivo (2026-11-14)

El video de `/historia` y de `/serie` ya no se dibuja con las páginas de escena, sino con la **mesa de archivo**
(`referencias/flujo-mesa.md`): con cada oración de la voz entra en pantalla una pieza que la voz nombra (una foto, un
recorte de prensa, la página de un documento, la ficha de una persona o de una institución, un lugar en el mapa, una
fecha, una cifra) y se queda quieta. Qué pieza entra lo decide después el **realizador**, con la voz ya grabada (el
paso Plano), sin cambiar una palabra tuya. Para ti cambia esto:

- **La escena es unidad de voz y de respaldo, ya no de dibujo.** Sigue siendo el tramo de narración que va junto, con
  sus `hechos`, su foto (la **semilla** de su mesa), su `cita` o su página. Ya no decides planos, transiciones ni
  chips: los campos de pantalla siguen en el guion porque el gate los pide y porque el realizador parte de ellos.
- **Cada oración nombra algo que se puede mostrar**: una persona, un lugar, un documento, una fecha o una cifra. Una
  oración que solo opina o conecta («Y entonces todo cambió») deja la pantalla sin pieza, y la mesa no admite huecos
  de más de 4 s (MV2). Al releer la narración, pregunta por cada oración: ¿qué archivo entraría aquí? Si la respuesta
  es «ninguno», dale un nombre propio, una fecha o un lugar que la cronología sostenga, o fúndela con la vecina.
- **Nombra con las palabras que se van a ver**: la persona con su nombre completo la primera vez, la institución por
  su nombre, el documento por lo que es («el informe de la SIB»), la fecha con su año. La pieza entra con esas
  palabras (1–4, literales en la voz).
- **El `titular` de una escena `foto` es el golpe de arriba de su mesa**: ≤ 6 palabras (H6 admite 9; la mesa pide 6),
  que diga de qué va el tramo y **no adelante la cifra** ni el desenlace.
- **Una escena tablero ocupa una mesa sola** (`explica`, `tarjeta`, `mapa`, `ranking`, `tiempo`, `escala`, `vias`,
  `deptos`, `lupa`, `cortina`): mientras suena su voz solo se ve su animación. No metas en esa voz un nombre, una nota
  o una fecha que merezca su propia pieza: va en la escena anterior o en la siguiente.
- **`red`** se dibuja como jerarquía de personas: ≤ 3 niveles, ≤ 2 personas por nivel y ≤ 2 acusadores aparte, sin
  hilos; un alegato lleva hilo punteado y «Según…», y la voz lo atribuye (MV12). H23 no cambia, pero con más de dos
  personas a una misma altura deja en la red solo a quienes la voz nombra.
- **No cambia**: la narración de corrido, los actos, la verdad y la atribución, y todos los gates del guion
  (`narracion --check`, `guion --check`). Lo que después falle en pantalla (lectura, zona, tamaño, un hueco) se
  arregla en el plano, no en tu guion.

Esta guía tiene dos capas (m236): aquí, **lo que el gate pide** (siempre vale); cómo se veía cada escena con el motor
propio (foto a sangre, chip, empuje de la foto, tarjeta de persona, pantalla dividida, hoja con sello, estilos de
`red`) está aparte, en `referencias/roles/historia-guionista/motor-propio.md`: léelo solo si el trabajo tiene
`realizacion: "propio"`.

### Tableros, pasos y la voz en la mesa (m289, m314, m318, m343)

- **Un paso por oración.** En una escena tablero (`explica`, `vias`, `deptos`, `archivo`, `bandos`, `lupa`…) la mesa
  no puede meter piezas antes de su último paso (MV6) y el realizador no lo arregla en el plano: cada oración de su voz
  enciende un paso, una capa o una pieza, ninguna oración de más de 4 s queda sin uno y entre dos pasos no pasan más de
  6 s (MV2). Antes de la voz, cuenta: oraciones de la escena = pasos (o capas). Si sobra una oración, dale su paso
  («Hoy: Progreso») o llévala a la escena vecina. `guion --check` lo mide con la voz estimada (**H36**): el paso
  intermedio se pone antes de la voz, porque desde el plano no tiene arreglo.
- **Los pasos dicen sus palabras en el orden de la voz** y no son una palabra corta suelta que la voz repite después:
  «2011 · El Salvador», no «BI» (se alineó con otro «BI, el…» seis segundos después; `tiempos` avisa si un paso
  queda > 3 s detrás de la primera vez que la voz dice su primera palabra).
- **Con la mesa, `tarjeta` casi nunca** (m318, Los Cebollines): la mesa ya dibuja cifras y barras como piezas
  (`cifra`, `barra`, `escala`). Una tarjeta va diminuta dentro del marco de tablero y, sin un paso por oración, deja
  huecos irreparables desde el plano. Para una cifra, un `golpe` o una `foto` con `cifra`; para una serie, `explica`
  o `archivo` con `barras`.
- **Lo que la voz dice mal al oído** (m241, m284, m310): una letra suelta («la t de Tecún») la voz la dice por su
  nombre («la te»: el script lo hace; whisper oía «late»); una sigla con «&» («E&N») la primera vez por su nombre
  completo o «E y N», y luego «la revista»; «tuit» suena «tweet» y V11 lo da por bueno, pero «publicación» se
  entiende igual.

## Primero la narración (H15, H16)

Escribe primero el **texto corrido** de la historia, por acto, como lo diría una sola voz de principio a fin:
320–400 palabras (≈ 150 s). Léelo en voz alta antes de pensar en escenas: cada oración sigue de la anterior con un
**porque**, un **pero** o un **entonces**, nunca con un «y luego»; los saltos de tiempo se dicen («dos años después»,
«esa misma semana», «mientras tanto»); cada persona u organización se presenta la primera vez con una aposición de
≤ 8 palabras («Mario Baldetti, hermano de la vicepresidenta»); cada pregunta que abres la cierras; la que no se
pudo responder no se abre ni se menciona (H37). Mídela con `python3 scripts/historia.py narracion <TRABAJO> --check`. Solo entonces repártela
en escenas: cada escena toma un tramo **sin cambiar una palabra** (H15) y decide qué se ve mientras se oye; agrupa
las escenas de un mismo tramo en `secuencias` (2–5) para que la voz se grabe de corrido. La imagen añade una capa;
la voz no describe lo que ya se ve.

- Va en `guion.narracion[3]` `{acto, texto}`: el acto 1 empieza con la voz del gancho tal cual y el acto 3 termina
  con `cierre.texto`. H15 compara, por acto, la narración con las voces de sus escenas (sin tildes ni signos) e
  imprime el primer punto donde divergen: si cambias una voz, cambia el mismo tramo de la narración.
- `narracion <TRABAJO>` imprime por acto las palabras, los segundos estimados, los conectores, cada «según» con su
  fuente, las primeras menciones de los personajes y los hilos; con `--check` falla con H16–H19.
- H16 pide ≥ 2 conectores causales o temporales por acto, a lo sumo una escena (desde la 2) que abra con atribución,
  que dos escenas seguidas no abran con las mismas dos palabras y ≤ 6.5 cortes por minuto.

## Estructura (gates H8, H17, H18, H20)

- **E1 gancho** (dado): siempre la foto del protagonista (H12; en la mesa, sobre papel con su pie y su nombre en una
  nota). Si la foto del gancho no es retrato del protagonista (un anuncio, el local, el producto), su `etiqueta` dice lo
  que es («Anuncio de la marca · 2017»): sin ella H12 falla (m291). Si no dijo «Guatemala», la primera oración de la
  escena 2 lo dice. Lo
  que el gancho calla (las **revelaciones** del digesto: la respuesta, de qué está hecho, cómo terminó) es lo que el
  video revela después. El gancho es acto 1 (el gate se lo pone: `ganchos --usar` lo reescribe).
- **Promesa** `{texto (10–80, literal en la voz de la escena en), forma, en: 2, pago, revela}`: una oración propia que
  abre una pregunta concreta de la historia **sin anunciar el video** (nada de «al final», «vas a ver», «quédate»,
  «falta saber», «el último capítulo»: P2). `forma` del catálogo de `referencias/promesas.md`: una `pregunta`
  dramática («¿Cómo pasa una panadería de 25 sucursales a ninguna?»), un `presagio` (lo que el protagonista todavía
  no sabía: «Décadas después, la marca llegaría a Estados Unidos, donde ya la esperaban»), lo que estaba en juego
  (`apuesta`), un plazo (`reloj`), dos hechos que chocan (`contradiccion`) o lo que alguien calló (`secreto`); no
  repite la de las últimas piezas (P3). Un presagio adelanta **que** algo pasa, nunca **qué** revela (H13). `pago`
  es la escena del último tercio que la cierra y `revela` es el número R de la revelación que esa escena cuenta
  **con sus palabras** (H14).
- **Bisagra** `{texto (10–90), forma (otra que la promesa), en, pago}` (P4): el segundo enganche, justo antes del
  giro: la última oración de la escena anterior al giro o la primera de la escena del giro. Va **dentro de la
  narración de corrido** (H15: literal) y la paga el giro o una escena posterior («Nadie en la familia imaginaba quién
  tocaría la puerta», y la escena del giro abre con la inspección).
- **Tres actos** (`acto` 1–3 en cada escena, no decreciente, los tres presentes): el **planteamiento** presenta el
  mundo y al protagonista y termina en el **detonante**; el **nudo** sube la apuesta (el **punto medio** y el giro
  van aquí); el **desenlace** trae el **clímax** y la **resolución** (qué quedó). Los actos y la
  espina vienen del encuadre (el digesto los lista): cuelga las escenas de esa espina y cierra cada acto en lo que
  hace querer el siguiente.
- **Rótulo de acto** `rotulo {anio (el año o la época, ≤ 12), titulo (≤ 4 palabras), lugar? (≤ 24)}` en la
  **primera escena de los actos 2 y 3** (opcional en la escena 2 para el acto 1); la voz no se detiene. Lo admiten foto, cita, tarjeta, mapa, ranking, tiempo, golpe y explica; nunca gancho, adivina ni
  cierre. Una escena `capitulo` `{numero, anio, titulo, lugar?}` con voz propia (10–90: «2015. Un lago enfermo.») es
  la excepción: 0–2 y el gate avisa «prefiere rotulo». El `titulo` no adelanta lo que la voz de su escena dice > 4 s
  después («Restaurante del Año» cuando el premio llega a los 10 s): `guion --check` lo avisa (m321/m346).
- Una escena con `"giro": true` en el acto 2, entre el 40 y el 75 % del video: el momento en que la historia cambia.
  ≤ 3 escenas seguidas del mismo tipo. **≤ 19 escenas** más el cierre.
- **Secuencias** `secuencias: [[2, 3], [4, 5, 6], …]`: grupos de 2–5 escenas consecutivas del mismo acto, disjuntos,
  sin la escena 1 ni el cierre; un giro o un rótulo solo como primera de su secuencia. La voz de cada secuencia se
  graba de corrido en un solo nodo (H20). Si no las escribes, el script las deriva; el gate avisa si una escena queda
  fuera de toda secuencia entre dos del mismo acto.
- **Hilos** (H17): `guion.hilos[]` con cada `id` de los hilos del encuadre: `{id, escena}` cuando una escena (≥ 3) lo
  paga (esa escena lleva `paga: ["h1"]`) o `{id, fuera: "motivo"}` cuando no se pudo pagar: queda fuera del video
  **sin mencionarlo**. **H37** (usuario, 2026-11-21): ni la voz, ni la pantalla, ni el cierre, ni los captions declaran
  lo que la investigación no encontró («nunca se ha publicado quién lo fundó», «tampoco se sabe si sigue abierto»,
  «ninguna fuente lo dice»): no suena a parte de la historia. `sin_respuesta` ya no vale.
- **Un plan que cambió no se cuenta como lo que existe** (H38, 2026-12-08, capital-1776): si una escena ancla un hecho cuyo `desenlace`
  dice que cambió (el digesto lo marca «↳ DESENLACE (cambió: la voz nombra …)»), la voz nombra lo que lo reemplazó antes
  de unirlo con el presente («ese trazo sigue ahí»). `guion --check` falla si no.
- **Personajes** (H18): cada persona u organización del digesto que no es el protagonista llega presentada en la voz
  de su primera mención (o la escena anterior) con una raíz de su `presentacion` («Mario Baldetti, hermano de la
  vicepresidenta»). Prefiere el nombre completo si un alias lo comparten dos personas.
- **Hilo conductor** (H11 en el gate; H-C3 en el crítico): léelo de corrido como quien lo oye por primera vez. Cada
  escena sigue de la anterior; cada «esos…», «ese…», «así», «lo», «ellos» apunta a algo que ya se oyó o se leyó; nada
  se dice dos veces como si fuera nuevo. Si cambias el gancho o una escena, relee el hilo entero: lo que apuntaba a la
  versión anterior queda colgado.
- **El contraste se dice antes del nombre** (La Línea P4, 2026-11-07): si una escena cuenta que alguien escapó, faltó
  o no cayó, primero el hueco y después quién: «Arrestaron a más de veinte. Entre los detenidos faltaba uno: el
  secretario, Juan Carlos Monzón». No «Ese secretario era Monzón. Pero ese día estaba en Corea»: el «pero» llega
  antes de que el oyente sepa qué contradice.
- Un año anterior al del rótulo de su acto (el museo de 2019 dentro de «2021») es un flashback: el gate avisa.
  Muévelo al acto que le toca o dilo como recuerdo.
- `enlace` (pero | por_eso | y) es opcional en tarjeta, golpe y explica y solo decide el efecto de sonido de la
  entrada; la voz **no** tiene que empezar con el conector: la causalidad vive en la narración (H16).

## Escenas

Campos comunes desde la escena 2: `acto` (1–3), `rotulo?` (solo la primera escena de los actos 2 y 3), `paga?: [ids
de hilos]`, `fuente?` (≤ 44; en pantalla, obligatoria cuando la escena cita un hecho `una_fuente` o `en_disputa` cuya
fuente no se mostró ni se nombró antes en el mismo acto). Topes de voz: foto 40–280, cita 30–280, tarjeta, mapa,
ranking, tiempo y explica 40–260, golpe 20–130, capitulo 10–90; gancho y cierre como en `/video`.

**Lo que la pantalla le pide al guion** (el dibujo, en `motor-propio.md` o en el plano): escribe todo en caja normal
(la página pone la caja); **una sola cosa en acento** por escena; en una `cita` la voz dice la frase **literal** (en
ese tramo no hay subtítulo) y el resto (quién habla, lo que sigue) va antes o después de la frase, no en medio; en una
tarjeta, `grafico.datos.destacar` apunta a lo que la voz cuenta.

- **toma**: retirada (TM0). Una declaración que importa va como **cita** con la frase literal leída por la voz. Solo
  si el usuario pidió el audio real, la cita lleva `audio: {archivo, desde, hasta, credito}` (m421): el texto termina
  con la cita literal, el narrador lee solo lo de antes y la escena va fuera de las secuencias (`flujo-historia.md`).
- **foto** `{foto: "<id>" | null, fecha (chip ≤ 14: «Feb 2015»), lugar (≤ 24), titular (≤ 9 palabras; en la mesa de
  archivo es el golpe de arriba: ≤ 6), hechos: [ids],
  cifra?: {texto ≤ 18 con dígitos, etiqueta ≤ 30}, fuente? (≤ 44), texto (40–280)}`.
  - **Siempre con foto**: nunca `null`, `icono` ni `depto` (H7). Si el hecho no tiene foto propia, usa una de
    referencia del digesto (crédito «Foto de referencia: …») y pon en el chip «De referencia» o la época sin año. Si
    no queda ninguna, cuenta ese tramo con una cita, un gráfico o un golpe. En una foto de referencia, el `lugar` del
    chip es **el de la foto** (su `lugar` en el digesto), no el del hecho: un local de Nueva York no va bajo «Miami»
    (sin `lugar` en la foto, el chip lo omite).
  - **El chip no le cambia la época a la foto**: una foto de 2021 (su `fecha` en el digesto) no va bajo «1978». Pon
    «Foto de 2021», «De referencia» o la época sin año.
  - **Una misma imagen, en ≤ 2 escenas** (contando el gancho y los retratos). Para un tramo sin foto, usa una cita,
    un gráfico o un golpe.
- **cita** `{cita: "<id>", resalte? (trozo literal de la frase que el resaltador barre; en documentos), retrato?: "<id
  de foto>", hechos?, fuente?, texto (30–280)}`: la voz dice **quién habla antes de la frase** y **lee la frase
  literal** («…lo resumió así: Cada pan sale del mismo horno…»; H4).
  - `retrato` solo con una foto cuyo `retrato_de` es el autor de la cita. Un objeto, una caja o un edificio no es un
    retrato.
  - Una frase en **otro idioma** lleva `traduccion` (≤ 140, en español). Se ve bajo la frase y la voz la dice justo
    después del original: «…kids want something to do while they're eating. Los niños quieren algo que hacer
    mientras comen.»
    O, mejor, la voz dice **solo la traducción** y la pantalla la muestra en español (usuario, 2026-11-17: el inglés
    «no aporta nada»; H4 lo acepta, el original queda en `fuentes.md`).
- **tarjeta / mapa / ranking / tiempo** `{tuit: 1, 2…, golpe (≤ 6 palabras), grafico: {plantilla, kicker, titular[],
  nota, fuente, datos}, enlace?, foco?, texto (40–260)}`: el gráfico se dibuja con una plantilla de
  `templates/graficos/` y su contrato `DATA` (`referencias/diseno/graficos.md`; las cifras crudas, de las cifras o
  los hechos del digesto). `mapa` y `ranking` piden la plantilla mapa o barras-h; `tiempo`, antes-despues o linea.
  `grafico.fuente` es la fuente en pantalla de la tarjeta. `foco: false` deja la tarjeta entera, sin zoom a la cifra
  (cuando la voz habla de todas las barras y no de una).
- **golpe**, **definicion**, **escala**, **explica** como en `/video` (`referencias/roles/video-guionista.md`). En
  `explica`, primero el `mecanismo` (cadena · ciclo · balance · onda · embudo · proporcion · umbral · cronologia:
  lo que HACE la historia en ese tramo), `brief` siempre (40–400 caracteres: qué se ve y cómo se mueve) y
  `animacion` = un id del catálogo **con ese mismo mecanismo** y no bloqueado por los últimos videos, o `null` (la
  escribe el animador y queda en la biblioteca como plantilla). Pedir una nueva es lo normal; `cadena` no es el
  comodín. Lo que la animación dibuja tiene nombre (2026-11-07):
  - `rotulos: {limite, base}` (≤ 18 caracteres): qué es la línea («Renuncia», nunca «límite» a secas) y qué es lo que
    ya había al empezar («La plaza»).
  - `sujeto: "<personaje>"`: si el mecanismo le pasa a una persona, su retrato y su nombre quedan fijos sobre el lienzo.
  - Los `pasos` se escriben como en pantalla (siglas en mayúsculas: «El CACIF», aunque la voz diga «el Cacif»).
  - **`continua: true`**: si la escena siguiente sigue hablando de lo mismo (una fuente que resume lo que la animación
    ya mostró), no la cambies por un golpe de texto: hazla otra `explica` con la misma `animacion`, su `titulo` y 1–4
    pasos nuevos. No cuenta como otra explica (V1) y solo entra lo nuevo.

## La imagen cambia cuando cambia el tema (decisión del usuario, 2026-11-06)

- **Corta las escenas por contenido, no por reloj.** Una escena nueva cuando la voz pasa a otra persona, otro lugar,
  otro documento u otra fecha clave. Mientras la voz siga en lo mismo, la misma imagen se queda (aunque dure 12 s):
  partirla solo para «que se mueva» confunde.
- **La cámara no hace nada por su cuenta**: en la mesa no se mueve nunca y no hay transiciones; el ritmo lo da la
  pieza que entra con cada oración (el motor propio: `motor-propio.md`).

## Verdad y atribución (H3, H4, H19)

- Cada número de la voz, la pantalla y los captions viene de una cifra o de un hecho del digesto, escrito en
  **dígitos** (el script lo pasa a palabras). El dinero va con su prefijo: `US$1.15`, `Q2.50` (la voz dice «un dólar
  con quince centavos»). Cada **año** dicho o escrito está en un hecho, una frase o una cifra.
- Se atribuye en voz lo que **no está corroborado o es de parte**: un hecho `en_disputa` (las fuentes difieren: se
  atribuye o se matiza), un **alegato** (acusación, promesa, declaración de parte), una **estimación** no oficial,
  una **opinión** y toda **cita** (la voz dice quién lo dijo). Un hecho `una_fuente` —una fuente seria sobre un acto
  público: un contrato, una captura, una sentencia, un informe— se **narra llano**, con la fuente **en pantalla**
  (`fuente: "Prensa Libre"`; en tarjetas, `grafico.fuente`); si esa fuente ya se mostró o se nombró en el mismo
  acto, basta el chip. El digesto marca cada hecho con su estado y ` · ALEGATO`, ` · ESTIMACIÓN` u ` · OPINIÓN`.
- Presupuesto hablado (H19): **≤ 4 «según» por video, ≤ 2 por acto, nunca en dos escenas seguidas, nunca la misma
  fuente dos veces en voz** (la segunda vez va solo en pantalla). Varía la forma: la **aposición** («AMSA, la
  autoridad del lago, calculó…»), el **verbo de la fuente como acción** («el tribunal calificó…», «el Ministerio de
  Salud analizó…»), la **primera mención** que nombra y después solo el chip. El `final` del cierre nunca lleva
  «según» (H9).
- **A lo sumo una atribución hablada por cada 3 escenas seguidas** (H19, m317; las escenas `cita` no cuentan): «según»,
  «cuenta la prensa», «afirmaba la revista», «dijo…» cuentan todas. Lo `una_fuente` va llano, con la fuente solo en
  pantalla; nunca «según la prensa» sobre él (H4).
- Presunción de inocencia: sin sentencia firme nadie es culpable, asesino, corrupto ni delincuente (señalado,
  acusado, sindicado). Con sentencia firme, la escena lleva `caso: "<persona>"`.
- **La pantalla dice lo que la voz dice (H24, m124).** Una cifra en pantalla (`cifra.texto`; en el titular o el golpe,
  la que lleva moneda, % o «mil/millones») la dice también la voz de esa escena: si quitas una cifra de la voz, quítala
  de la pantalla. Un alegato, una estimación o una opinión con número en pantalla lleva su atribución también ahí
  («según Óscar Alvarado» en la etiqueta, «Óscar Alvarado cuenta lo que perdió» en el titular), no solo en la voz.
- **Fotos de un proceso (H7c, m122).** Una foto con alguien detenido, esposado o en audiencia (marcada `proceso` en
  `fotos/<id>.json`) va solo en la escena cuya voz nombra a esa persona y cuenta ese proceso; nunca ilustra el tamaño
  de un banco, una transferencia ni un alegato de otro: insinúa culpa por imagen. Para lo genérico, el lugar o la
  institución.
- Nada de lo que `no_afirma` prohíbe; nada de los `huecos`; nada de «Descartado por la verificación» del digesto.
  **Insinuar es afirmar** (H4n, 2026-11-16, Pinulito): «suena a», «recuerda a», «se diría que», «quizá por» sobre algo
  descartado cuentan como decirlo. Si el origen de algo no está verificado, la voz no nombra un candidato: dice que
  no se sabe. El gate falla si la voz, la pantalla, un titular o un rótulo nombran un nombre vetado.
- Un nombre propio con dígitos («Soy502») no va en la voz: el script no lo lee; di «la prensa», el medio por su
  nombre hablado o atribúyelo en pantalla (`fuente`).

## Cierre y captions

`cierre {rotulo («Lo que dejó», «Así terminó»…), resumen (2–3 líneas ≤ 40), texto, tipo remate, forma, final,
consecuencia}` con las reglas F1–F11 de `referencias/cierres.md`: `final` es la última oración de `texto` y cada línea
del `resumen` es un recorte literal de la voz que la precede, en orden (F11, 2026-12-15).
- **Lo normal es `legado`** (decisión del usuario, 2026-10-26): lo que la gente hace **hoy** con lo que la historia
  dejó. «Hoy, sus hijos y sus nietos siguen tomando Incaparina.» · «Y los niños la siguen abriendo.» ·
  `consecuencia {quien (gente: nietos, clientes, trabajadores…, tal cual en la frase), verbo (en presente, en la
  frase)}`, sin `mecanismo`. Emotivo: de un edificio de adobe a la taza de hoy.
- **`consecuencia`** (con `mecanismo`) cuando la historia termina mal: lo que le hizo a una persona o a un grupo
  concreto, dicho llano y sin suavizar.
- **Neutro = nadie hace nada**: «la receta cambió y la marca sigue», «la empresa creció», un resumen o un dato.
  Bloquea en H-C6. Sin «según» en el `final` (H9): se apoya en un hecho confirmado. La emoción la pone el hecho, no
  los adjetivos («desgarrador», «lamentablemente»).
- `caption {tiktok, instagram, facebook (con «Fuentes en el primer comentario»), shorts (primera línea ≤ 100 con
  #Shorts)}`. Una parte de `/serie` desde el 2026-12-05 va sin `shorts`: no va a YouTube (modo serie).
- **`palabra_clave` obligatoria (V19, m218)**: 1–3 palabras que la gente busca (casi siempre el protagonista: «Tortrix»);
  suena en la voz de la escena 1 antes de 3 s, se lee en su pantalla, abre la 1.ª línea de cada caption y cae en los
  primeros 100 caracteres de `caption.tiktok`.
- **Hashtags (H35, usuario 2026-11-17)**: `tiktok` e `instagram` cierran con 3–5: **#Guatemala**, el sujeto de la
  historia (#Tortrix, #CementosProgreso, #VolcanDeFuego) y #historia. `shorts`: #Shorts en el título y #Guatemala en la
  descripción. `facebook`: 0–2. El título «Si lo vas a teclear» no lleva hashtags, los captions sí.
  **Los hashtags van siempre al final** (V5h, usuario 2026-12-13): después del primer hashtag no va nada más (ni la frase de cierre, ni «Publicidad:», ni «La Parte 1 está fijada…»); la única excepción es el `#Shorts` del título de YouTube.

## Cierres para el usuario (fase Cierres del workflow)

Con el guion ya aprobado, el usuario elige el cierre entre 5 (usuario, 2026-11-03: «siempre me pones a escoger entre 5
opciones de hooks y cierres»). Escribes `<TRABAJO>/cierres.json` = `{"candidatos": [...]}` **sin tocar `guion.json`**:
- `c1` es `guion.cierre` tal cual (texto, final, tipo, forma, consecuencia).
- `c2`–`c5`: cada uno con otra frase final y otra forma o mecanismo (`referencias/cierres.md`: consecuencia
  quien|perdida|reloj|despues|espera, legado, pendiente, quien_decide; a lo más una pregunta). Al usuario le gusta la
  consecuencia humana para quien vive el tema, dicha llano («Y mientras tanto, los guatemaltecos pasan tiempo en el
  tráfico y no con sus familias»): su tiempo, su familia, su bolsillo, lo que espera.
- Cada uno: `id`, `texto` (una oración que prepara, ≥ 3 s de voz, y la frase final), `final` (≤ 14 palabras),
  `tipo`, `forma`, `consecuencia {mecanismo?, quien, verbo}` si es consecuencia o legado, y `por_que` (una línea).
- Solo lo que el guion y sus cifras sostienen (F6, F8). Pasa `<script> cierres <TRABAJO> --check` hasta 0 fallas.

## Salida

`<TRABAJO>/guion.json` (ejemplo completo: `sesiones/_fixture_historia/guion.json`). Primero `python3
scripts/historia.py narracion <TRABAJO> --check` hasta 0 fallas (H16–H19 sobre la narración) y luego `python3
scripts/historia.py guion <TRABAJO> --check` hasta 0 fallas. Devuelves **tal cual la última línea `RETORNO {…}`** que
imprime el gate (trae `tipos` con el tipo de cada escena, sin el cierre, y además `actos`, `palabras`, `segun`,
`rotulos`, `hilos_pagados` y `hilos_fuera`).
- Si vuelve la crítica, corrige solo lo que bloquea, conserva las demás voces (y el mismo tramo de la narración:
  H15) y repasa los dos gates; añade al retorno `voces_cambiadas` (los n de las escenas cuya voz cambió; el cierre es
  N+1). Una voz cambiada regraba su **secuencia entera** (o solo esa escena con `voz --sueltas`).
  Una falta que trae **`cambios`** (el crítico ya la probó) se aplica **tal cual**, sin reescribirla:
  `python3 scripts/historia.py aplicar <TRABAJO> --cambios '<sus cambios>'` (el mismo texto va a la escena, la
  narración, la promesa y el candidato del gancho; si el gate la rechaza, sale 1 y deja `guion.json` como estaba;
  con 0, su `RETORNO {"escenas_cambiadas": […]}`). Las faltas que se probaron juntas, en una sola llamada.
  Un arreglo que el gate rechaza no se reescribe en silencio: aplica lo más cercano que pase (pruébalo antes con
  `python3 scripts/historia.py probar <TRABAJO> --cambios '[{"escena": N, "texto": "…"}]'`, que no toca el TRABAJO)
  y devuélvelo en `arreglos_rechazados: [{n, falla}]` con la línea FALLA del gate; el coordinador lo lleva al
  reporte y a las mejoras del framework.
- **Retoque** (la directiva trae las notas del usuario sobre un guion aprobado y con voz grabada): aplica solo eso.
  Si piden otro gancho, `ganchos --usar <id>` y relee el hilo entero (H11). Conserva palabra por palabra la voz de
  todo lo que no necesite cambiar: cada voz cambiada se vuelve a generar y cuesta créditos. Devuelve
  `voces_cambiadas`.
- Si el crítico aprobó con mejoras, el Workflow te las pasa:
  - copia antes `guion.json` a `guion.aprobado.json` (`aplicar` reescribe `guion.previo.json` en cada llamada);
  - aplícalas una por una, con su arreglo exacto (también las de voz: aún no se graba nada); la que trae `cambios`,
    con `historia.py aplicar`;
  - deshaz la que el gate no deje pasar y devuélvela en `no_aplicadas` con su motivo;
  - devuelve `voces_cambiadas`: si cambiaron voces, el oyente las vuelve a oír, y una confusión o un salto nuevo en
    una escena revierte **solo esa escena** (su texto de `guion.aprobado.json`, con `aplicar`); una mejora de
    precisión (H-C5) se queda aunque confunda.

## Modo express (`/noticia-express-historia`)

Si la directiva dice MODO express (una noticia de última hora en mesa de archivo, ≤ 60 s): lee **solo**
`referencias/roles/historia-guionista/express.md`. Ese modo no usa este núcleo: no hay actos, promesa ni narración de
corrido.

## Modo serie (una parte de `/serie`)

Si la directiva dice MODO SERIE (escribes una parte de `/serie`): lee `referencias/roles/historia-guionista/serie.md`
(solo en ese caso; ahí están también el modo caso, el resumen de la última parte, `responde_serie` y SE13/SE19).

## Escenas nuevas y personas (2026-11-06)
- **`red`** (≤ 1 por video): cuando hay ≥ 4 actores conectados y la voz cuenta quién mandaba.
  - Forma: `{tipo: "red", titulo, texto, nodos: [{id, personaje, nivel (0 = quien manda), dice}], aristas: [{de, a, rel, hecho}], atribuida, fuente}`.
  - Cada arista lleva el id del hecho cuyas `relaciones` la dicen.
  - Si alguna es un alegato: `atribuida: true` y la voz atribuye («según la fiscalía…»). Gate H23.
  - Cada `dice` suena en la voz en el orden de los nodos.
  - ≤ 3 niveles; arriba quien manda (uno, o los dos que mandaban juntos en el nivel 0); los de la misma altura, lado a
    lado; nunca una fila de una persona por nivel (H23). Quienes investigaron van como nodos `bando: investigador`.
- **`dividida: [foto_a, foto_b]`**: dos personas frente a frente en una escena foto, con un retrato de cada una.
- **La persona** (la pieza `persona` de la mesa) entra con el nombre que diga la voz: que la voz diga el nombre
  completo o su alias la primera vez.

## Recompensa, escalera e imagen (P6, H25, H26; 2026-11-10)

- `promesa.pregunta`: la pregunta que el video responde, para la pantalla («¿…?», ≤ 9 palabras, con el sujeto del
  gancho). La voz no cambia. La promesa se oye antes del segundo 10: en la escena 2 es la primera oración.
- La tensión sube por peldaños: cada tercio abre o paga algo (promesa, bisagra, giro, un hilo en `paga`). Al pagar un
  hilo en el nudo, que otro siga abierto; no los pagues todos en la misma escena.
- Una `foto` no pasa de 12 s: si el tramo es más largo, son dos escenas con dos imágenes (cambia el tema, cambia la
  imagen). Por cada 4 fotos, al menos una composición distinta: pantalla dividida, mini-mapa, subrayado, documento,
  tarjeta o animación. Con ≥ 5 personas, una escena `red`. (Nació con el motor propio; mientras `guion --check` marque
  H26, cúmplelo en el guion.)

## Señalar, arriesgar y el rostro de la cifra (2026-11-10)

- Cada cifra que la voz dice se ve entrar o resaltarse en ese momento (V26): si la escena es una foto, lleva `cifra`; si
  no cabe, la cifra va en un golpe o una tarjeta. Una cifra dicha sobre una foto sin nada es la que nadie recuerda. (En
  la mesa de archivo lo exige MV1 sobre el plano: el realizador pone la pieza `cifra` cuando la voz la dice. H24 sigue
  valiendo: la cifra que escribas en pantalla la dice la voz de esa escena.)
- La `promesa.pregunta` es una que el espectador puede intentar contestar, y la respuesta lo sorprende.
- Si la cronología trae a una persona afectada con nombre (verificada), cuéntala en su escena antes de dar el número de
  afectados; no en la misma. Sin persona verificada, no hay rostro.
- La escena `adivina` vale una vez por historia, justo antes de la revelación mayor, con sus reglas (la opción correcta
  con respaldo; las otras dos son señuelos, no cifras).

## El tablero de investigación (2026-11-10)

La escena `red` tiene dos estilos. Sin `estilo` es el organigrama por niveles. Con `"estilo": "tablero"` son los mismos
`nodos` y `aristas`: cada persona entra cuando la voz la nombra y un hilo une a dos cuando el hecho los relaciona.
Mismas reglas (H23): cada persona es del encuadre y tiene retrato; cada hilo es un hecho publicable que registra esa
relación; con un alegato, `atribuida: true`.

- Sin tachas ni marcas sobre las caras (decisión del usuario): el tablero solo ilumina a quien se nombra.
- Úsalo cuando importa **quiénes** son y que se conocen (un caso con 4–8 personas, 8 como máximo); el organigrama,
  cuando importa **quién manda a quién**.

## El mapa vial real: la escena `vias` (2026-11-12)

Cuando la historia pasa en las calles de una ciudad (por dónde entra la cola, dónde se juntan las calzadas, hacia dónde
creció la ciudad, por dónde iría el tren), no la cuentes con una foto de carros: usa `vias`. Es el mapa real de la
ciudad (OpenStreetMap) y cada frase de la voz le suma una **capa**.

```json
{"tipo": "vias", "acto": 2, "red_vial": "capital", "titulo": "Las entradas a la capital",
 "texto": "Por Mixco entran 200 mil vehículos al día… Villa Nueva solo abrió 4 carriles… Y todo llega a El Trébol.",
 "fuente": "Emixtra, vía Prensa Libre",
 "capas": [
   {"dice": "Mixco", "arterias": ["roosevelt", "san-juan"], "lugar": "mixco", "cifra": "200 mil", "rotulo": "vehículos al día"},
   {"dice": "Villa Nueva", "arterias": ["aguilar-batres"], "lugar": "villa-nueva", "etiqueta": "4 carriles"},
   {"dice": "El Trébol", "zoom": "el-trebol", "lugar": "el-trebol"}]}
```

- Las redes, sus arterias y sus lugares están en tu digesto («vias»). Si la ciudad o la calle que necesitas no está, dilo
  en tu RETORNO: la red se arma con `scripts/build_vias.py` (no inventes ids).
- `dice` es la palabra o el nombre que la voz dice al entrar la capa («Mixco», «El Trébol», «carriles»), sin cifras, y
  las capas van en el orden de la voz. Una capa por frase: ≥ 1.6 s de voz por capa, y la primera frase ya enciende algo
  (si la primera capa tarda, el mapa se queda quieto: falla V21 con el motor propio y deja un hueco, MV2, en la mesa).
- **Qué mostrar en cada capa:** una entrada que se llena (`arterias`), un lugar con su dato (`lugar` + `etiqueta`), el
  dato grande (`cifra` + `rotulo`), cuánto creció un municipio (`burbuja`, la misma en dos capas), la vía del tren
  (`riel`), o un acercamiento (`zoom`) para explicar un punto y luego volver (`zoom: "todo"`).
- **Con `nivel` cuentas una hora del día o un antes y después**: la misma arteria en tres capas con 0.3, 0.6 y 1.
  Si los niveles no salen de un dato, la voz no los presenta como medida.
- Cada número en pantalla tiene respaldo y la escena lleva `fuente`. Lo que el mapa afirma (por dónde va una ruta,
  qué calzadas se juntan) es geografía de OpenStreetMap; lo que tú le pones encima sale de los hechos.
- ≤ 2 por video. Cuenta como composición distinta (H26). Gate H27.

## Las otras escenas con archivos reales (2026-11-12)

Además de `vias`, hay seis escenas que ponen en pantalla un archivo real de la historia. Úsalas cuando el archivo
**es** la prueba: una foto donde hay algo que ver, un documento que lo dice, dos fotos del mismo lugar. Su forma exacta y
sus topes están en tu digesto («lupa», «deptos», «pagina», «cortina», «archivo», «bandos»). En todas, `dice` es la
palabra o el nombre que la voz dice cuando eso entra en pantalla (sin cifras, en el orden de la voz), y la primera frase
ya muestra algo.

- **`lupa`** · una foto que se interroga. Antes de escribir los `puntos`, **mira la foto** (Read de `fotos/<id>.jpg`):
  `x` e `y` son dónde está cada cosa (0,0 arriba a la izquierda; 1,1 abajo a la derecha). La etiqueta dice lo que SE VE
  («El rótulo, intacto»); lo que no se ve va en la voz con su hecho. `estilo: "pistas"` para un objeto (la botella, el
  billete, el recibo): las etiquetas se quedan y cada una cuenta de dónde viene una parte.
- **`deptos`** · cuando la historia pasa por varios departamentos. `arco: true` une el departamento de la capa anterior
  con el de esta (el viaje del producto, de la caravana, del dinero); `onda: true` suelta un anillo desde el primer
  departamento de la capa (un sismo, una noticia que corre). Para un solo lugar basta `depto` en una foto.
- **`pagina`** · cuando la fuente es un PDF y la frase está ahí, a la vista. Primero arma la página con
  `python3 scripts/historia.py pagina <TRABAJO> --id <id> --url <la fuente ya leída> --frase «el trozo literal»`
  (te imprime la frase tal como está: esa es la que lee la voz). La voz dice de quién es el documento antes de leerla,
  como en una cita. Si la fuente no es un PDF, usa `cita` con `documento`.
- **`cortina`** · antes y ahora. La voz cuenta primero la foto de antes; el `dice` es la palabra del salto («después»,
  «hoy»). Las dos fotos son del mismo lugar o de la misma cosa: si no lo son, no es una cortina, son dos fotos.
- **`archivo`** · varias piezas, una por frase. `tira` para una línea de tiempo con fotos (su `fecha` grande arriba);
  `capas` para recortes y documentos que se van apilando; `mesa` para «las pruebas del caso» (3–4 piezas); `conteo`
  cuando la cifra es una cuenta de cosas que se pueden fotografiar (13 pasos a desnivel: la foto, 13 veces); `barras`
  cuando una serie corta (2–6 valores) cuenta el cambio y hay una foto de la época para ponerla debajo.
- **`bandos`** · cuando la historia tiene dos lados y caras conocidas en cada uno. Cada persona va en su lado por un
  hecho verificado (su voto, su firma, su cargo), nunca por una opinión tuya; presunción de inocencia como siempre.

No las uses de adorno: una historia lleva las que sus archivos piden, casi nunca más de dos o tres. Cuentan como
composición distinta (H26). Gates H28–H33.

## El mapa con ruta y el cierre que se envía (2026-11-10)

- **`ruta`** en una escena `foto`: 2–4 departamentos en el orden del recorrido (`"ruta": ["Escuintla", "Guatemala"]`),
  que se encienden a su turno. Úsalo cuando la
  historia se mueve (el contenedor del puerto a la capital, la caravana, la ruta del dinero); cada lugar sale de un
  hecho de la escena. Con un solo lugar basta `depto`. Cuenta como composición distinta (H26).
- **Una de las cinco opciones de cierre se puede enviar.** Instagram cuenta los envíos por alcance entre sus señales, y
  en nuestras métricas varias piezas tienen cero. Entre las cinco opciones que le llevas al usuario, una es la frase que
  alguien le mandaría a una persona concreta: la consecuencia dicha para quien la vive («Si tu ahorro estaba en la
  offshore, ese seguro no te cubría»). Dentro de las formas del catálogo (consecuencia, legado, quién decide), sin
  pedir que lo envíen ni que comenten (F4). Es una opción: el usuario elige.
