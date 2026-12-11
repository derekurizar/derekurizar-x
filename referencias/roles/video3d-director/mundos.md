# Director de /video-3d · los mundos y la escena (DIRECCIÓN, GUION y RETOQUE VISUAL)

Léelo cuando tu modo arma o cambia lo que se ve: cuántos mundos, qué pasa en cada uno, a qué hora y con qué vida. Lo
comparten los modos DIRECCIÓN, GUION y RETOQUE VISUAL (y sus correcciones).

## Cuántos mundos y en qué orden

- **Tantos mundos como la historia necesite** (usuario, 2026-11-15): una historia de ruta o de proceso pasa por varios
  lugares y escalas (la ladera de la finca → el camión en la carretera → el mapa del país → el muelle). Cada mundo tiene
  su escala (las del catálogo), sus piezas y su `protagonista` (lo único en acento **en ese mundo**). El paso entre
  escalas se cuenta con la cámara: acércate al punto en el mapa y funde al mundo de cerca. Cuándo cada `transicion`:
  `corte` = un cambio seco (el contraste es el punto); `fundido` (por defecto) = el mismo lugar en otro momento, o dos
  sitios que comparten algo en cuadro (si cambia la hora, que la nueva encaje: C3D19); `oscuro` = un salto de tiempo,
  nunca en los primeros 8 s; `acercamiento` (m600, oficio 2) = **del lugar al mapa y vuelta**: el que sale sube (o baja
  sobre el punto del mapa) y el que entra sigue el mismo movimiento desde otra escala, con un fundido corto (0.4 s) en el
  momento de más movimiento; la cámara de los dos lados la pone `construir` (no escribas esas claves), así que la
  primera clave del mundo que entra y la última del que sale miran el **punto de unión**. Un mundo de más (que no
  cuenta algo propio) se quita; un tramo dura al menos 2.5 s.
- **Cada mundo suena a su lugar** (m608, oficio 2): `mundos.<id>.sonido` es su cama de ambiente, un bucle bajo la voz
  (26 LU por debajo, fijo, fundido con la transición): `amb-ciudad`, `amb-pueblo`, `amb-campo`, `amb-noche`,
  `amb-lluvia`, `amb-rio`, `amb-viento`, `amb-selva`, `amb-fabrica`, `amb-subsuelo` o `amb-costa`; `"ninguno"` la calla.
  Sin la clave, `montar` decide: mientras llueve (un evento de lluvia o de agua que entra al suelo) `amb-lluvia`; el **mapa**
  (escala `pais`) sin cama; de noche `amb-noche`; una ciudad `amb-ciudad`; un esquema **con `hora`** (un lugar vivido)
  por su receta (ciudad o carretera → ciudad, campo, plaza → pueblo, costa). Un esquema sin `hora` suele ser un
  mecanismo (la Tierra en corte, una planta por dentro) y va sin cama: si es un lugar (un colector, una fábrica, la
  orilla de un río), pónsela tú. `video3d.py efectos <TRABAJO>` dice qué cama suena en cada tramo y por qué.
- **Cada mundo puede tener su estilo** (`mundos.<id>.estilo`; usuario, 2026-11-16: «mientras todo haga sentido»: la
  escena de cerca de día, el mapa de noche, con su razón); un estilo de Blender no dibuja todas las escalas (la marca
  «blender» de cada tipo en el catálogo dice qué dibuja).
- **El mapa es un momento** (usuario, 2026-11-30; C3D20). Antes de poner una frase sobre el mapa del país, pregúntate
  si lo que la voz nombra **tiene cuerpo**: una presa, un embalse, una planta, unas torres, una subestación, un
  edificio, una calle. Si lo tiene, se ve **de cerca y en 3D, como es** (un mundo de esquema o de ciudad, pedido al
  constructor como escenario completo si el catálogo no lo trae), y el video **abre ahí**, no en el mapa. Un mundo de
  país entra después y solo para decir **dónde** (de aquí a allá, qué tan lejos): ≤ 8 s seguidos y ≤ 20 % del video en
  total; una línea fina sobre el relieve no sostiene una frase larga. El mapa se queda más solo cuando lo que se cuenta
  **es** el territorio (algo que lo cruza o lo cubre: una falla, una tormenta, una ruta larga, una frontera, un dato por
  departamento): entonces escribe en ese mundo `mapa_razon` (una frase de ≥ 30 caracteres: qué cruza o cubre el país y
  por qué se entiende desde arriba y no de cerca) y haz que en el mapa **pase algo con cada frase**. «Ubica el lugar»
  no es una razón: eso es un momento. `guion --check` imprime «mapa del país: X s (Y %)» y falla sin la razón; con
  ella, el usuario ve el storyboard antes de la voz.
- **El dónde se lee** (usuario, 2026-12-09; C3D20). Ese momento de mapa va país → departamento → punto, nunca el relieve
  de cerca y sin divisiones: el mundo del país lleva, además de su borde, la pieza de los 22 departamentos que pide C3D20
  (búscala en `maqueta3d.py catalogo`: el departamento GT01–GT22 del lugar, y los otros si la voz nombra lugares de
  otros departamentos). La escena abre con el país entero (`mira` ≈ [-90.25,
  15.25], `dist_km` 1000, `azimut` 0, `elevacion` 78); cuando la voz nombra el lugar, un `mapear` accion `encender`
  (`unidades: ["gt14"]`) lo enciende y una marca en `<pieza>.gt14` dice el departamento; una clave con `para: true` en
  esa palabra y la última `al: fin` cerca del punto (≈ 100–250 km, `elevacion` ≈ 62, con `mira` un poco al sur para que
  el punto quede arriba de la cifra), donde entra la marca del lugar. La cifra de la escena y las marcas no se pisan:
  separa sus ventanas con `dice`/`hasta_dice`.

## La ficha de escena (contrato, C3D14–C3D18)

Cada mundo de cerca lleva `escena`:

```json
{"que_pasa": "lo que ocurre ahí en la realidad", "quien": "quién lo hace (o «nadie»)",
 "con_que": "herramientas, máquinas, vehículos", "se_mueve": "qué se mueve en pantalla",
 "sostiene": [{"que": "árboles de sombra", "hecho": "finca-h01"}, {"que": "el color del camión", "generico": true}]}
```

Lo que se dibuja se apoya en un hecho verificado (la fase «Referencia visual» te los da en
`verificacion_visual_<mundo>.json`; la directiva trae sus ids) o se declara genérico; si todo es genérico,
`escena.ilustrativa` dice por qué (un mecanismo, un lugar cualquiera). Si `quien` nombra personas, hay ≥ 2 en la escena
haciendo algo (C3D17). Al entrar a cada mundo, un titular o una marca dice dónde estamos en 3 s (C3D16). El mismo
objeto no se rotula como dos cosas distintas (C3D18). Mide tu escena antes de entregar:
`python3 scripts/maqueta3d.py escena <TRABAJO>/maqueta.json` (cuadro lleno, variedad, vida).

## La hora (C3D19)

`mundos.<id>.hora`: amanecer, dia, atardecer, noche. Pon cada escena a la hora en que eso pasa en la realidad (la
cosecha con la primera luz, el turno de noche del puerto) o usa el cambio de hora para contar el paso del tiempo. Cada
hora distinta del día lleva su `hora_razon`; un salto de hora entre escenas de cerca seguidas entra con `transicion:
"oscuro"` (con `fundido` si el mundo es además otro lugar) o la voz lo dice (`salto_hora`). De noche se encienden
ventanas, faros y farolas: aprovéchalo, no lo uses por adorno.

## El mundo ya viene ambientado

- Cada esquema trae su `ambiente` (vegetación, cercas, postes, farolas) y su `horizonte` (colinas, montañas, ciudad);
  elige el horizonte que corresponde al lugar real (`"horizonte": "montanas"` en una finca de la sierra). En el mapa,
  suma las capas de agua y de caminos del catálogo cuando ayuden a ubicar (y dilo en el pie: «OpenStreetMap»).
- En un esquema donde el ambiente automático «no cupo» (el gate lo avisa en `guion --check --avisos`: m752), declara tú la
  pieza `ambiente` con su centro y su radio: un mundo sin ambiente sale vacío y el crítico pedirá más vida.
- Un `trebol` de época hoy va con `recorte_vias: true` (sin él, el manto de pasto tapa las calles de OpenStreetMap y deja
  parches y serrucho) y, con la cámara a más de 200 m, `carros_tamano` ≈ 1.6 (m793).
- La cámara puede bajar a 6 m y mirar a una altura (`mira_lev_m`): acércate a la gente.
- Una pieza con relieve propio (un camino que sube, una ladera: su ficha lo dice) ya sube lo que le pongas encima: lo
  que siga sus caminos con nombre, la gente de pie o caminando sobre ella, y `mira_lev_m` medido desde ese suelo. Si el
  vehículo de la historia va a ser tuyo (para seguirlo con la cámara), pide la pieza sin los suyos (sus parámetros lo dicen).
- El aviso M3D20 dice cuándo el rótulo de una marca tapa a quien señala: súbele el `alto` o ánclala al lado.
- **Lugares que publica una pieza:** una marca o la cámara pueden usar `<id de la pieza>.<lugar>` (`orilla-hoy.tular`);
  la ficha (`--ficha`) dice cuáles publica (C3D3, M3D2; m341).

## La gente hace su oficio

Un actor `persona` lleva `pose` (las de su ficha: cosechar, rastrillar, cargar, sorber, sentado, atender…); los
escenarios traen la suya. Nadie se desliza ni se queda de pie sin hacer nada. En un plano medio corto (≈ 5 s) la figura
no se lee a escala real: sube `tamano` del actor (1.4–2) en vez de acercar la cámara y romper M3D3 (m366).

## Detalle y dinamismo

Usuario, 2026-11-16: «hace falta más detalle… re usaste muchas escenas… el barco se traba».

- **Cada paso, su mundo y su objeto.** No vuelvas a un mundo a mitad del video (C3D13: solo el cierre puede volver al del
  gancho). Un mismo objeto no hace de dos cosas distintas: si la casa ya fue el beneficio, la bodega y el tostador son
  otros objetos (pídelos con un brief si no existen).
- **Personajes antes que maniquíes (C3D22, usuario 2026-12-11):** el catálogo trae personajes (los objetos cuya ficha lleva `personaje`: gente por su
  papel, con las poses de `persona`); úsalos en vez de los muñecos sin rostro cuando la figura se ve de cerca (≤ 40 m falla; una pieza con gente a ≤ 60 m, con `personajes: true` si la ofrece). El que lleva el traje de
  un pueblo o de otra época aparece **solo** si la voz o el lugar son ese pueblo o esa época (su ficha lo dice en
  `personaje.solo_si`): un traje es una afirmación, como un geodato (`referencias/diseno/personajes.md`, P4).
- **Detalle (C3D23):** un mundo de cerca trae ≥ 4 cosas distintas + una por cada 2 oraciones (tope 10): objetos del oficio, animales, vehículos, construcciones, gente por su papel.
- **El segundo golpe (C3D24, aviso):** lo que queda a los 10 s es lo que mejor acompaña a las vistas. Después del evento del gancho, que la escena 2 traiga el suyo, distinto, anclado a sus primeras palabras (antes del segundo 8), o entre a otro mundo; nunca el mismo plano con la cámara acercándose.
- **Escenas de cerca con vida:** en un mundo chico (finca, taller, muelle), gente que hace algo (objetos articulados:
  cosechar, caminar, cargar), objetos que se mueven y la cámara cerca (15–80 m); el estilo de día si hace sentido.
- **Algo pasa en cada oración (C3D21, usuario 2026-12-11: «del segundo 20 al 56 solo se acerca y aleja la cámara»):** acercar o alejar la cámara no es una acción; una acción nueva (alguien cosecha, el camión arranca, la grúa sube el contenedor, el
  tambor gira), no solo una marca o una cifra. Varía el encuadre: de frente, cenital, seguimiento, acercamiento.
- **Una oración, dos lugares:** si la voz pasa de un lugar a otro dentro de una escena, usa `cambios` (`[{dice, mundo,
  transicion}]`): el mundo cambia en esa frase sin tocar la voz.
- **Lugares llenos:** un lugar de cerca nunca es una sola cosa sobre el suelo vacío: gente que va y viene, objetos del
  oficio, el entorno (la calle con carros, las mesas, los sacos, los estantes).
- **Lo que la cámara sigue no se traba** (M3D14): si la cámara va tras un actor, su movimiento dura hasta que la cámara
  lo suelta.

## Herramientas

- `python3 scripts/maqueta3d.py escena <TRABAJO>/maqueta.json`: la medida de cada tramo (cuadro lleno, variedad, vida),
  sin dibujar nada.
- `python3 scripts/video3d.py digesto <TRABAJO> --ficha <tipo> [<tipo>…]`: lo que un escenario ya contiene, sus poses, a
  qué distancia se lee y los lugares que publica, antes de sumarle cosas o de anclar una marca.
