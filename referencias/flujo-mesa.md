# La mesa de archivo en vertical (9:16 y 4:5)

El video vertical dibujado como el 16:9 de `/youtube-long`: una mesa fija donde **entra lo que la voz nombra**. Decisión
del usuario (2026-11-14), tras aprobar el lienzo «Animador vertical» en Claude Design. Motor: HyperFrames
(`scripts/video_hf.py`; núcleo común con el 16:9 en `scripts/mesa.py`). El motor propio (`video/*.html` +
`scripts/video_grabar.js`) sigue vivo para los flujos sin migrar y para grabar los tableros. Lo que la mesa y
`/youtube-long` usan los dos (los tramos de voz `segmentos`, el elenco, los hechos y el respaldo de una serie, quién es
persona, el aviso de un gate sin datos) vive en `scripts/mesa_nucleo.py`, que solo necesita `video`: `mesa.py` no importa
`youtube.py` ni `historia.py`, y los tres reexportan esas funciones con su nombre de siempre (m216). La mezcla de audio
(voz, música por capítulo con ducking y efectos del plano) vive en `scripts/mezcla.py`; `youtube.py` la reexporta.

**Estado (2026-11-14).** El usuario aprobó los pilotos (Bancafé parte 1 y La Línea parte 3) y pidió aplicar lo mismo a
los demás flujos «con las reglas, animaciones y todo», sin otro piloto. Todos los flujos de video nacen en mesa (los
noticieros, que seguían en el motor propio, se retiraron del framework ese mismo día).

| Flujo | Quién dibuja | Cómo cae en la mesa |
|---|---|---|
| /historia, /serie (motor historia) | **la mesa** | Fotos, notas, documentos y personas: su lenguaje desde el principio. |
| /explica, /serie explica | **la mesa** | La pizarra `cuenta`, la animación `explica`, `adivina`, `escala` y las tarjetas son tableros; el gancho (pareja → `barra`), los golpes y las definiciones, piezas; el chip «Ejemplo» lo pone la mesa. |
| /sabias | **la mesa** | Gancho «¿Sabías que…?» con su visual ya puesto en el cuadro 0; la tarjeta del dato, tablero; cierre de una pantalla. |
| /video, /departamento | **la mesa** | Las tarjetas del hilo, `ranking`, `mapa`, `escala` y `tiempo` son tableros; gancho, golpes y definiciones, piezas (nota, cifra, `barra`, mapa de los 22). Versión B con `variante --plano`. |
| /congreso | **la mesa** | El `hemiciclo` es tablero (asientos, umbral, sello, foco con retrato); el gancho deja el portal y abre con la foto del pleno y la `barra` de votos frente al umbral. |

`realizacion` la fija `preparar` al crear el TRABAJO (`VD.MESA_FLUJOS`; `--realizacion propio|mesa` la fuerza): un trabajo
empezado con un motor termina con ese motor. Migrar un flujo es añadir su `tipo` a `MESA_FLUJOS` cuando sus piezas existan.

Pendiente en el motor: la pregunta P6 en el pago y las piezas `paso` (cronología),
`brecha`, `hoja` (la pizarra como pieza; hoy es tablero), `tabla` y `diagrama`. Mientras no existan, lo suyo va como tablero.

## 1. Reglas (lo que no se negocia)

1. **Dinamismo = piezas que entran.** Con cada oración cae una pieza que la voz nombra y se queda quieta. La cámara no se
   mueve; nada se escala, desliza ni late para aparentar ritmo. Ningún gate mide píxeles ni movimiento. Lo que una pieza
   hace AL ENTRAR (rodar, teclearse, revelarse, voltearse, un sello, un hilo, una luz) nace en una palabra de la voz y
   termina quieto (§ 3c, usuario 2026-11-18). La única escala animada es la de la portada que baja a la mesa (§ 2).
2. **El texto da tiempo de leerse (MV8).** Una pieza queda al frente al menos `0.5 s + 0.3 s × palabras que la voz no
   dice` (nunca menos de 1 s) antes de replegarse o barrerse. Lo que la voz dice mientras la pieza está en pantalla se oye
   a la vez que se ve y no cuenta; por eso la cita y el documento que la voz lee no tienen mínimo.
3. **Repliegue por corte.** En 1080×1920 caben 2–3 piezas (hasta 4 si la última es chica). Cuando la que entra no cabe, las de al frente pasan **de un
   corte** a su versión compacta, arriba y atenuadas (a lo más dos). Solo ocurre cuando entra otra pieza: nunca para dar
   ritmo, nunca animando la escala.
4. **Archivo real primero.** Foto con crédito, recorte con el titular o el extracto literal de la nota leída, página de
   documento con la frase subrayada, lugar en el mapa. Una ficha de texto es el último recurso.
5. **Personas y justicia.** La foto de alguien en un proceso solo va donde la voz lo nombra; nada de «culpable» sin
   sentencia firme; un alegato se atribuye («según la acusación»).
   **Si se tiene su foto, se agrega** (usuario, 2026-11-17): toda persona con un retrato bajado (`retrato_de`, sin
   `proceso`) entra al elenco aunque no sea personaje, y su ficha sale con su cara (`youtube.elenco_serie`); una foto de
   proceso nunca es el retrato de una ficha. Si de esa persona solo hay un retrato pequeño (≥ 300 px de lado corto, por debajo de los
   480 de H7), se baja con `historia.py foto … --retrato-de N --solo-ficha`: va solo en su ficha (≈ 210×250 px), nunca a
   sangre ni como pieza `foto` (H7, YT16).
6. Lo de siempre: colores por variables de la paleta, fuentes locales, sin red en el render (GSAP en
   `design/vendor/`), render con `--workers 1`.

## 2. El cuadro

| Elemento | 9:16 (1080×1920) | 4:5 (1080×1350) |
|---|---|---|
| Kicker de serie («Parte N de M · título») | y 222, mono 22 px, en el acento | y 66 |
| Barra de progreso (un tramo por acto y el cierre) | y 262 (226 sin serie), 7 px | y 106 |
| Golpe de arriba (`titulo` de la mesa, ≤ 6 palabras) | bajo la barra, 92 px (76 si pasa de 2 renglones) | igual |
| Mesa | desde el fin del golpe + 30 hasta y 1370; x 85–876 (hasta 1023 sobre y 1070) | hasta y 1090; x 85–995; todo a escala 0.87 |
| Subtítulos | y 1400 (1500 en el cierre), 60 px, trozos ≤ 26 caracteres; la palabra activa en caja de acento, las que faltan al 38 %; callan mientras la voz lee una cita en pantalla | y 1120 |
| «Sígueme» a mitad (V25) | hacia el 50 %, 3.4 s, arriba a la derecha de la mesa (la mesa baja 104 px) | igual |
| Cierre | pantalla 1: tres conclusiones (la última en acento), recortes de la voz que entran cuando la voz los dice (F11); pantalla 2: frase final (la última oración de la voz), «Sígueme en», logo y usuario de las cinco redes; el golpe de arriba anuncia la parte siguiente de una serie y, desde la parte 2, sale «Empieza por la Parte 1 · fijada en mi perfil» | redes en dos columnas |
| Cuadro 0: la Portada A (m225, MV22; usuario, 2026-11-18) | con la foto del gancho (la del protagonista: escena 1 con `N.foto`), el cuadro 0 es esa foto a pantalla completa **en duotono** (gris con el acento), con el **número de la parte** en grande en una serie («01/05», y 860, 460 px), el **sello** que pida el plano (`"portada": {"sello", "sello_sub"}`, y 690) y su crédito abajo; el golpe de arriba, la barra y los subtítulos encima. **Del cuadro 0 a la mesa** (aprobado por el usuario): 0.62 s antes de que caiga la primera pieza con `dice`, la portada se apaga y la foto se encoge, gira y gana su borde de papel hasta su sitio en la mesa (su golpe `foto` sin `dice`), con el obturador; es la única escala animada. Trabajos desde el 2026-11-18 (`video_hf.SANGRE_DESDE`) o con `"portada"` en el plano; `"portada": false` la deja lisa | número y 548, 340 px; sello y 420 |
| Bucle | tras el cierre, el cuadro 0 del gancho vuelve 0.6 s con la barra en cero (TikTok repite el video); con sangre, vuelve la foto a sangre | igual |
| Portada | `salida/portada.png`: con la Portada A, ella misma (antes de bajar a la mesa); si no, el cuadro del gancho con su golpe de arriba, sin subtítulos ni barra | — |

La barra va fija arriba del golpe (en las láminas iba debajo): si el golpe cambia de uno a dos renglones, la barra no
salta.

## 3. Piezas

Las del 16:9, con las medidas del vertical (`medida_v`): `foto` · `recorte` · `documento` (página con marcador o
portada) · `persona` · `institucion` · `lugar` (mundo con ruta, o Guatemala con el departamento) · `fecha` (sello o
calendario) · `cifra` (con `cuenta` y `cuadros`) · `termino` (nota, o ficha con `definicion`) · `cita` (se entinta
palabra por palabra) · `lista` (un chip por `dice`, con `lazo`).

- Letra: lectura ≥ 42 px, rótulos ≥ 28 px; créditos y fuentes en 22 px (no son lectura).
- Una pieza con `w` usa ese ancho (p. ej. una foto chica junto a una nota).
- Dos piezas chicas (≤ 470 px) caben lado a lado; una hoja a todo el ancho va sola en su renglón.
- **El rótulo de acto** de una escena (`S.R`) abre su mesa como **chip de acto** (tinta con filo café; título, y debajo
  lugar · periodo), distinto de la ficha de institución. Nunca «Acto N de M». El plano lo controla por mesa:
  `"rotulo": false` lo apaga, `"acto_dice": "<palabras de la voz>"` lo hace entrar con ellas, `"rotulo": true` lo deja
  aunque repita algo (y al abrir la mesa). Sin eso, entra con la primera palabra de su título que dice la voz de la mesa,
  o queda genérico al abrirla si no dice ninguna (m386, trabajos desde el 2026-11-20); el motor no lo pone si la mesa ya lo dice (el golpe de arriba o una pieza con sus mismas
  palabras de peso) y le quita la fecha si una `fecha` de la mesa ya la muestra (m244, m283, m311, m321, m346).
- **Documento con frase corta** (≤ 24 palabras subrayadas): la frase en grande con su marcador y, al lado, la miniatura
  de la página real con sus renglones marcados (m179). `"vista": "pagina"` deja la página entera; `"vista": "frase"`
  fuerza la frase.
- Una mesa sin golpe de arriba propio conserva el de la mesa anterior.
- **`red`: la jerarquía de personas.** Cartas por nivel (retrato, nombre corto, cargo), hilos entre ellas, quien acusa
  aparte y sin hilos, y el estado del caso si un hecho lo trae. Hilo sólido = hecho; **punteado = alegato**, con la etiqueta
  «Según…» arriba, que entra antes que las caras. Una carta con `clave` entra como apodo («El Uno») y se voltea a la cara
  cuando la voz dice el nombre. Va sola en su mesa: ≤ 3 niveles, ≤ 2 por nivel, ≤ 2 acusadores. Una escena `red` del
  guion ya la trae en el borrador.
- **`barra`: la cifra con su medida.** 2–5 barras `{etiqueta, valor, texto?, dice?, acento?}` a la misma escala (`valor`
  numérico, `texto` lo que se lee: «Q45,259»); la pieza entra con su `titulo` y cada barra crece cuando la voz dice su
  `dice`; la de `acento` (o la última) en el color de acento. MV4: el largo corresponde a lo escrito. Reemplaza al visual
  `pareja` del gancho y a la mini-votación de /congreso (a favor, los que hacían falta, en contra).
- **Texto cinético del motor propio en la mesa** (gancho, golpe, definición de /video, /sabias, /explica, /departamento,
  /congreso): la línea de pantalla es el golpe de arriba o una nota, nunca las dos; un golpe con número es una `cifra` con
  la línea como rótulo; la definición, una ficha `termino` con `definicion`; el gancho sin foto abre con dos piezas ya
  puestas (MV14): la nota y su visual (pareja → `barra`, llenado o figuras → `cifra`, lugar → `lugar` con el departamento).
- **Chip «Ejemplo»** (/explica, E3–E4): arriba a la derecha, en la línea del kicker, mientras está una mesa con números de
  ejemplo (también sobre un tablero: su clip se graba sin chip).
- `"limpia": true` en un golpe: el plano pide el repliegue justo antes de esa pieza.
- `"crema": true` en una `cifra`, una nota (`termino`) o una `barra`: se dibuja sin el color de acento (MV13: un solo
  acento al frente; § 5b).
- **Tablero**: `explica`, `tarjeta`, `cuenta`, `hemiciclo`, `vias`, `deptos`, `ranking`, `mapa`, `escala`, `tiempo`,
  `lupa`, `cortina`, `adivina` se graban limpias con el motor propio (`video_hf.py tableros`) y van solas en su mesa. Si el plano
  les pone golpes, el primero entra ≥ 1 s después del último paso y la animación le cede la mesa de un corte. Un hueco
  (MV2) o un texto sin tiempo (MV8) dentro de un tablero sale marcado `[tablero EN: requiere retoque_guion]`: lo arregla
  el guion, y el Workflow «plano» devuelve `plano_pendiente` con `requiere: "retoque_guion"` sin gastar reparaciones (m319).
- **Una `tarjeta` como piezas** (m320): su clip se graba a escala de tarjeta y en el marco 950×1040 queda chico (barras-h
  sobre todo). `"tablero": false` en su mesa la vuelve mesa de piezas: una `barra` con los valores de la tarjeta (con su
  respaldo), más lo que la voz nombre. Solo vale en la `tarjeta` (`TABLERO_PIEZAS`).
- **Sonidos** (catálogo fijo `design/sfx/`, 27): uno por tipo de pieza y por lo que hace al entrar (§ 3c).

## 3b. La maqueta

**Qué es** (usuario, 2026-11-14). A veces un video incluye un **render 3D de una situación**: el relieve real de Guatemala
con sus pueblos, una ruta, una falla o la frontera, y una cámara que lo recorre mientras la voz cuenta. Es un clip de
three.js (`scripts/maqueta3d.py` en **modo pieza**; contrato en `referencias/diseno/maqueta3d.md`) que la mesa aloja como
aloja un tablero, pero no viene del guion: lo decide el realizador **después de la voz**, a nivel de mesa. **Dentro de la
maqueta la cámara sí se mueve**: es la única excepción a la cámara quieta, y vale solo dentro de su marco (la mesa, el
golpe de arriba y las piezas siguen quietos).

**Cuándo sí.** Cuando **el lugar es la información**: una ruta entre dos sitios, una falla, una cuenca, qué tan lejos
queda algo de otra cosa, por dónde pasó, qué pueblos alcanzó. La voz nombra lugares y la oración se entiende mejor
viéndolos en su sitio. **O cuando el mecanismo se entiende mejor viéndolo moverse** (2026-11-15): cómo se forma una cola,
cómo viaja una señal, cómo se llena un embalse; para eso, una maqueta de escala `esquema` (un mundo genérico, sin
geografía real, con el aviso «Esquema»), como hoy se pide una animación `explica`. El `explica-editor` puede proponerla
en el encuadre; la decide el realizador.

**Lo que no existe se pide.** El vocabulario es el catálogo (`maqueta3d.py catalogo --para realizador [--escala E]`). Si
falta algo, el realizador cuenta la oración con piezas y deja un `brief` en su retorno (≤ 1 por video); el Workflow
`plano` lo pasa UNA vez al agente `maqueta-constructor` (`scripts/maqueta_modulo.py check` → `registrar`; guía
`referencias/roles/maqueta-constructor.md`) y, si queda registrado, el realizador lo usa en esa mesa.

**Cuándo no.** Para ubicar un solo lugar (eso es la pieza `lugar`, que es archivo y cuesta nada); para adornar una
oración que no habla de un lugar; en una escena que ya es tablero; en el gancho (el cuadro 0 es del sujeto: MV14); cuando
hay una foto, un recorte o un documento que prueban lo que se dice (la maqueta **no es archivo real**: no suma a MV5).
Es cara de mirar y de producir: **≤ 2 por video vertical** (≤ 4 en el 16:9, ≤ 2 por capítulo).

**La forma.** `maqueta` en la mesa, junto a `escenas`, `titulo` y `golpes`:

```json
{"escenas": ["e4", "e5"], "titulo": "De la capital al puerto",
 "maqueta": {"set": "guatemala", "estilo": "noche", "protagonista": "ruta",
  "piezas": [{"id": "ruta", "tipo": "ruta", "lugares": ["guatemala", "escuintla"]},
             {"id": "pueblos", "tipo": "luces", "lugares": "todos"}, {"id": "frontera", "tipo": "frontera"}],
  "lugares": {},
  "camara": [{"mira": "guatemala", "dist_km": 420, "azimut": 0, "elevacion": 55},
             {"dice": "hasta Escuintla", "mira": "escuintla", "dist_km": 160, "azimut": -15, "elevacion": 40}],
  "eventos": [{"dice": "hasta Escuintla", "tipo": "resaltar", "lugar": "escuintla", "dur": 2.0}],
  "marcas": [{"dice": "Escuintla", "lugar": "escuintla", "texto": "Escuintla"}]},
 "golpes": [{"tipo": "cifra", "dice": "sesenta kilómetros", "valor": "60 km", "rotulo": "de carretera"}]}
```

- **`set`**: los geodatos (`design/sets3d/<set>/`; hoy `guatemala`: relieve, las 22 cabeceras y ≈ 300 pueblos, fallas,
  frontera). Un lugar se nombra por su id (minúsculas, sin tildes, con guiones: `guatemala`, `puerto-barrios`), por
  `[lon, lat]`, o se declara en `lugares` (`{"mi-aldea": {"lon": …, "lat": …, "nombre": "…"}}`). El digesto del plano
  trae los lugares del set que la voz nombra.
- **`estilo`**: uno del catálogo cuyo motor renderice (`python3 scripts/maqueta3d.py estilos` los lista con su «cuándo
  usarlo»; los de three.js: `noche`, `color`, `contorno`, `voxel`, `plano`). **Un solo estilo por video**: si el plano
  trae dos maquetas, llevan el mismo.
- **`piezas`** y **`protagonista`**: lo que hay sobre el mundo y la única pieza que va en el acento. Ninguna lleva texto.
  Los tipos, sus parámetros y un ejemplo de cada uno están en el catálogo del vocabulario (el digesto del plano lo trae;
  a mano: `python3 scripts/maqueta3d.py catalogo --para realizador`). Lo que no está en el catálogo no se dibuja.
- **`camara`**: claves `{mira, dist_km, azimut, elevacion}`. **La primera va sin `dice`**: es el encuadre con que abre la
  mesa. Cada una de las demás lleva el `dice` con el que la cámara **llega** a ese encuadre (`"al": "fin"` = llega al
  terminar la frase; sin `dice` y con `"al": "fin"`, al terminar la mesa: un acercamiento lento de cierre). Entre claves
  la cámara vuela sola. Referencia: el país entero cabe desde `dist_km` ≈ 700–800 con `elevacion` ≈ 62; a 150–250 km se
  lee un valle. El punto que mira cae en el centro del marco.
- **`eventos`**: los del catálogo (`maqueta3d.py catalogo --para realizador`: cada uno con sus parámetros y un ejemplo),
  con `dice` y `dur` en segundos (o `hasta_dice`); `sfx` opcional del catálogo fijo.
- **`marcas`**: pines pegados al mundo: `dice`, `lugar`, `texto` (y `sub`). Entra 0.3 s antes de su palabra y se queda
  hasta el final de la mesa (`dura` en segundos o `hasta_dice` la acortan; a lo más 3 a la vez).
- Cada `dice` son palabras literales de la voz **de las escenas de esa mesa** (`"escena": "e5"` lo fija a una; `"vez": 2`
  = la segunda vez que se dice). Sin `dice`, al empezar la mesa.
- No lleva titulares, cifras ni subtítulos: el golpe de arriba es el `titulo` de la mesa, las cifras son **golpes** y
  los subtítulos los pone la mesa. El pie del marco (la atribución de los geodatos que usa) lo pone la mesa también; un
  aviso como «Maqueta · no a escala» o «Traza esquemática» sale solo si el bloque trae `aviso` (no va por costumbre).

**En el cuadro.** El clip ocupa el marco de un tablero (950×1040, uno para 9:16 y 4:5) todo lo que dura la mesa. Los
golpes de la mesa caen **encima**, abajo a la izquierda, **uno a la vez** (cada uno se va de un corte cuando entra el
siguiente) y sin taparle más del 35 % del alto: una `cifra`, una `fecha` o una nota corta. Por eso el lugar que importa
va en la mitad de arriba del marco (la cámara lo centra) y el número que la voz dice, en su golpe.

**Reglas (gates MV15–MV19, sobre los datos).**

| Gate | Pide |
|---|---|
| MV15 | forma: `set` que existe, `estilo` del catálogo y con motor, `piezas` con `id` y `tipo`, `protagonista` que es una pieza, cámara con sus campos y la primera clave sin `dice`, eventos con `tipo` y `dur`, marcas con `lugar` y `texto`; nada de titulares ni cifras dentro; no en una escena tablero |
| MV16 | concordancia: cada `dice` (y `hasta_dice`) lo dice la voz de esa mesa; las claves de cámara, en el orden en que la voz las dice |
| MV17 | un solo estilo de maqueta por video |
| MV18 | carga: la mesa de la maqueta dura 5–24 s; ≤ 3 golpes encima; ≤ 2 maquetas por video |
| MV19 | `maqueta3d.py check --pieza --lienzo 950x1040` en 0 fallas (M3D1–M3D4, M3D6, M3D8, M3D11: lugares y piezas que existen, velocidad de cámara, marcas dentro del cuadro y sin pisarse, eventos a la vista); el mensaje del motor llega tal cual, con sus segundos contados desde el inicio de la mesa |

Además: la cámara que llega, cada evento y cada marca cuentan como **entradas** para MV2 (cada oración trae una; ningún
hueco de más de 6 s dentro de la maqueta); cada cifra o año que la voz dice se ve en un golpe o en una marca (MV1); un
número en una marca necesita respaldo (MV4); la pieza de encima cabe y da tiempo de leerse (MV8, MV11).

**Producción.** `plano --check` escribe `TRABAJO/maquetas/<mesa>/maqueta.json` (segundos relativos al inicio de la
mesa, paleta del video) y lo valida; `grabar` (en el paso de los tableros; o `video_hf.py maquetas T`) lo renderiza a
`TRABAJO/clips_maqueta/<mesa>.mp4` con su `.efectos.json` (los `sfx` van a la mezcla con el desfase de la mesa). Solo
se renderiza la que cambió (`clips_maqueta/huellas.json`), a los fps de `grabar` (el motor acepta de 10 a 60). **Costo: ≈ 1.8 s de render por segundo de maqueta** (a 30
fps; una vez para los dos formatos verticales, otra para el 16:9). `MESA_RENDER=0` deja un doble del tamaño y la
duración exactos sin llamar al motor (un doble nunca se reusa como render). `make video-fixture-maqueta` = la maqueta
de /serie con una mesa de maqueta, de punta a punta.

## 3c. La mesa con oficio (usuario, 2026-11-18)

El usuario: «solo con hojas de papel y el mismo sonido llegando se hace monótono». Tras aprobar la propuesta «Mesa
dinámica» (lienzo de Claude Design) pidió aplicarla toda. **Desde el 2026-11-20 vale también en el 16:9 de /youtube-long**
(lo común en `scripts/mesa.py`; el tramo es el acto y la Portada A lleva el título del video: `referencias/flujo-youtube.md`).
Lo que hace el motor solo (`scripts/mesa.py`, `video_hf.py` y `youtube_hf.py`):

- **Un sonido por tipo de pieza** (`mesa.SONIDO`; catálogo fijo `design/sfx/`, 30 efectos; billetes, impresora y tictac desde el 2026-11-20 en rutadinero, ticket y reloj): foto → obturador, recorte y
  documento → papel, ficha de persona → roce, fecha → teclas (+ campanilla), lugar → alfiler, cifra → impacto (o tic y
  pulso si rueda), lista → teclas, red → cuerda en cada hilo, el escáner → escaner, la cita grabada → casete, la lupa → foco.
- **Dos entradas iguales seguidas nunca** (`mesa.ENTRADAS`: cae, desliza, reparte, asienta; `video_hf.entrada_de`): cada
  tipo tiene la suya (el recorte se reparte, la persona se desliza, la fecha y la cifra se asientan) y si coincide con la
  de la pieza anterior pasa a la siguiente del ciclo. El plano la fuerza con `entrada` (casi nunca).
- **Una superficie por tramo** (`video_hf.SUPERFICIE_ACTO`): tramo 1 noche, 2 corcho, 3 expediente, todas del tema (sin
  colores fuera de la paleta); la mesa la cambia con `superficie`. Al cambiar de tramo (el chip de acto, salvo en la
  primera mesa), **una carpeta** con su nombre en la pestaña barre la mesa en 0.9 s (sonido «carpeta»). Nunca el número.
- **La cifra corta rueda como odómetro** (≤ 7 dígitos; `"cuenta": false` la deja quieta) y **la fecha simple se teclea**.
- **El documento** (página o frase) pasa por **una luz de escáner** antes del marcador (`"escanea": false` la quita).
- **El pin del mapa** cae con una onda.

Lo que pide el plano (tabla en `referencias/roles/video-realizador.md` § «La mesa con oficio»): foto `revela` (polaroid)
y `lupa`; persona `voltea`; `sello` (la atribución que se ve: «SEGÚN SU VIDEO»); recorte `escanea`; cita `tapa` y
`grabada` (la onda que late mientras la voz lee: no es una toma); lista `cuenta` (contador); fecha calendario `desde` +
`iso` (pasa hojas); `silencio` (la música calla 0.6 s antes de la revelación, efecto `_silencio` en `youtube.pista_final`,
y entra un grave). Tipos nuevos: `regla` (años con cursor y odómetro), `hilo` y `luz` (no ocupan lugar: obran sobre
piezas ya puestas, por su número en la mesa del plano o su foto, persona o texto; si la pieza ya se replegó, van a su
compacta) y `modulo`. Gates: YT16/MV4 revisa las referencias del hilo y la luz, la regla, los datos del módulo y el
calendario; un hilo o una luz no cuentan entre las ≤ 6 piezas de la mesa ni en el archivo real.

### 3b · Piezas para explicar (usuario, 2026-11-18)

Tras la segunda tanda del lienzo («cosas que ayuden a explicar algo»), el usuario pidió agregarlas todas. En el motor
(`mesa.py`, `video_hf.py`): la cifra con `cada100` (cien figuras), `puntos` (la cifra en 10–2,000 unidades que se ven) y
`equivale` (la tarjeta «es como…»); el término con `sigla` (cada letra se vuelve su palabra) y `tacha` (la idea
equivocada tachada y la que es, escrita a mano); y los tipos `etapas` (en qué va un proceso: la etapa de hoy la dice la voz
o un hecho; `mesa.PROCESO_PENAL` por defecto), `cambio` (lo quitado tachado y lo nuevo tecleado, `despues` literal de la nota
leída) y `trayectoria` (los cargos de alguien con sus años, con su retrato). En la biblioteca de módulos (los escribió el
`mesa-constructor`): `rutadinero`, `ticket`, `linea`, `medidor`, `flujo`, `versiones`, `reloj` y `cuantasveces`. Pruebas:
`scripts/pruebas/mesa_explica.py`.

### 3c · Miniaturas 3D (usuario, 2026-11-18)

«Agrega lo de 3D para los videos que no son 3D, que tenga una librería pero que si puede hacer una nueva tenga la
libertad». Una **miniatura** es un módulo de la mesa con `"motor": "three"`: una pieza 3D low poly (300–600 px) entre los
papeles, dibujada por `video/mesa/miniatura.js` (`MESA_3D`): lienzo WebGL transparente, cámara isométrica fija, la luz y
sus sombras, y un giro único ≤ 15° al entrar (la excepción de cámara de la maqueta, dentro de su marco); después, quieta.
Todo es función pura del segundo de la mesa (un proxy en su timeline). three.js sale de `design/vendor/three-0.187.0/` y
`video_hf.py proyecto` lo copia solo si el video usa una miniatura (`tres_js`). Colores por variables: los de la mesa y
la paleta `--mini-*` (`video_hf.MINI`). ≤ 2 por video (`mesa.MINIATURAS_MAX`, YT16). La biblioteca vive en el mismo
catálogo de módulos (`mesa_modulo.py catalogo`, clase `miniatura`) y el `mesa-constructor` puede hacer una nueva con su
brief (`mesa_modulo.py nuevo <id> --clase miniatura`; la hoja de `check` espera a three.js). Diferencia con el bloque
`maqueta` (§ 3b): aquella ocupa una mesa entera (mundo o mapa, cámara propia); la miniatura es una pieza más.

### El constructor de la mesa (`mesa-constructor`)

Usuario, 2026-11-18: «como en video 3d que pueden armar nuevos objetos dependiendo del video… los agentes tienen la
libertad de crear nuevas animaciones o cifras u objetos o charts o lo que sea». Cuando una oración pide algo que ninguna
pieza ni opción cuenta, el realizador deja un brief `{"motor": "mesa", tipo_sugerido, clase, que_se_ve, datos, frase}`
(≤ 2 por video, entre mesa y maqueta) y el Workflow `plano` lo pasa al `mesa-constructor`
(`.claude/agents/mesa-constructor.md`, guía `referencias/roles/mesa-constructor.md`). El módulo vive en
`video/mesa/modulos/<id>.js` + su ficha `.json`: una función `MESA_MODULOS["<id>"](el, datos, A)` que arma su DOM y sus
tweens en el timeline de la mesa (`A.tl`, pausado: seek puro), con colores solo por `var(--…)` y sus `*_dice` como
tiempos de la voz. `scripts/mesa_modulo.py`: `catalogo`, `nuevo`, `check` (ficha, lint, `node --check`, pureza y la hoja
en `sesiones/_modulos_mesa/<id>/hoja.png`), `registrar` (el único escritor de `video/mesa/modulos/catalogo.json`) y
`--check` (K5 en `validate.py`: el catálogo coincide con sus archivos). El plano lo usa con `{"tipo": "modulo", "modulo":
<id>, "datos": {...}, "dice": …}`; el motor carga su JS una vez por mesa. Semilla: `disco`.

## 4. El plano

`TRABAJO/plano.json`, el mismo esquema del 16:9, sin `x` ni `y` (el motor coloca por regla):

```json
{"mesas": [{"escenas": ["e1"], "titulo": "Del café a Barbados", "golpes": [
  {"tipo": "foto", "foto": "caf-f01", "pie": "Edificio central de Bancafé, zona 9"},
  {"tipo": "termino", "texto": "Bancafé"},
  {"tipo": "lugar", "dice": "banco en Barbados", "mapa": "mundo", "ruta": true, "puntos": [{"nombre": "Guatemala"}, {"nombre": "Barbados"}]}]}]}
```

- Las escenas se nombran `eN`. El cierre no va en el plano (lo arma el motor).
- Los golpes sin `dice` al inicio de la primera mesa ya están puestos en el cuadro 0 (el gancho: la foto del
  protagonista y su nombre). Con la foto del gancho, esa foto va **primera** (m225, MV22): el motor abre el cuadro 0 con
  ella a sangre y la mesa aparece de un corte cuando cae la primera pieza con `dice` (que llega ≥ 1 s después).
- Escribir para el vertical: **una pieza por oración, texto corto** (lo que la voz ya dice no hace falta repetirlo en
  la ficha), mesas de una escena o dos.

## 5. Gates MV (`video_hf.py plano --check`, sobre los datos)

| Gate | Pide |
|---|---|
| MV1 | cada cifra o año que la voz dice se ve cuando se dice: la pieza que lo muestra sigue al frente o compacta en ese momento (m233; el chip de acto se va en el primer repliegue) |
| MV2 | cada oración trae una pieza, una marca o un paso; ningún hueco de más de 4 s |
| MV3 | una foto, una sola vez |
| MV4 | respaldo por tipo (ficha y crédito de la foto, nota leída del recorte, página del documento…); foto de un proceso judicial solo donde la voz nombra a alguien |
| MV5 | no relleno: ≥ 50 % de oraciones con pieza nueva, ≥ 35 % de archivo real (aviso bajo 50 %), ≥ 4 tipos, ≤ 2 rótulos de texto seguidos |
| MV6 | carga: mesa de 3–24 s y ≤ 6 piezas; entradas a ≥ 0.4 s; el golpe de un tablero, tras su último paso |
| MV7 | sin cámara |
| MV8 | lectura: `0.5 + 0.3 × palabras no dichas` s al frente (≥ 1 s) |
| MV9 | pila (no es un gate: no hay `FALLA MV9`; sale de cómo `componer` coloca las piezas): ≤ 4 piezas al frente (3 en fila, `PILA_LEGIBLES`, más una chica al lado de la tercera) y ≤ 2 compactas arriba (`PILA_COMPACTAS`) |
| MV10 | zona segura por geometría, en 9:16 y en 4:5 |
| MV11 | ninguna pieza se dibuja a menos del 72 % de su tamaño |
| MV12 | alegato: los hilos de una `red` atribuida van punteados, con `etiqueta` «Según…» y con la voz de la mesa atribuyendo; quien acusa, sin hilos |
| MV13 | un solo acento al frente a la vez: falla si una cifra o una barra comparte el acento con otra o con una nota; otras dos piezas en acento a la vez, aviso (§ 5b); `crema` solo en `cifra`, `termino` y `barra` |
| MV14 | el cuadro 0 abre con ≥ 2 piezas ya puestas (el gancho no lleva maqueta) |
| MV15–MV19 | la maqueta 3D de una mesa: forma, concordancia con la voz, un solo estilo, carga y los gates del motor (§ 3b) |
| MV20 | ninguna pieza escribe un nombre que la verificación descartó (`historia.nombres_vetados`; solo con `historia.json`); el pie de una foto de Commons u oficial que repite lo que muestra no cuenta (2026-11-16, Pinulito) |
| MV22 | el cuadro 0 a sangre (m225, trabajos desde el 2026-11-18): con la foto del gancho (escena 1 con `N.foto`: /historia, /serie y el gancho con foto de /video), la primera mesa es de piezas, abre con el golpe `foto` de esa foto sin `dice` y la primera pieza con `dice` cae ≥ 1 s después (`SANGRE_MIN_S`); si no, falla. Aviso si la foto donde aterriza la portada se repliega < 1.2 s tras el corte (`PORTADA_ATERRIZA_S`, m390). /explica, /sabias y /congreso abren con texto cinético o su tablero: sin foto del gancho, no corre |
| MV24 | la `luz` vuelve a una pieza, no tapa un hueco: aviso con más de 2 por video (`LUCES_MAX`) o dos seguidas sobre la misma pieza (m389) |
| MV25 | un recorte fechado > 2 años después del año que dice la voz de su escena (o de su mesa) se lee como contradicción: aviso; se prefiere la nota del año del hecho (m388) |
| MV26 | una escena `cita` con audio de archivo real (`historia.py cita-audio`, `grabada` en escenas.json) lleva su pieza `cita` con `grabada` (la tarjeta con la onda y el crédito): falla (m421) |
| MV23 | lo que una pieza hace con la voz (encender, sumar a la lista, sellar, voltear, cada `_dice` de un módulo) pasa ≥ 1 s antes de que se repliegue (`mesa.REMATE_S`); y el motor no empieza a revelar una foto ni a marcar un texto que no alcanza a terminar (`ventana_anim`: se acelera o no se hace). Usuario, 2026-11-18 |
| MV21 | el chip de acto no adelanta: falla si nombra algo (un trozo de su título con una palabra de peso, o un nombre propio) que la voz de su mesa dice por primera vez > 4 s después de que entra; aviso si eso pasa en otra mesa o si repite palabras del golpe de arriba. Arreglo: `acto_dice` o `"rotulo": false` (2026-11-17) |

MV1–MV7 son YT13–YT19 del núcleo con las constantes del vertical (`REGLAS`), y MV15–MV19 son YT20–YT24. `hyperframes check` añade sus propios
avisos (texto bajo 28 px, texto sin tiempo de lectura, tramos sin cambio): se leen en `video_hf.py revisar`.

### 5b. MV13: un solo acento al frente

La regla Noche («acento = una sola cosa»; `referencias/diseno/sistema.md`) en la mesa. El gate lee **los datos del plano**
(`mesa.en_acento`, lo mismo que el motor pinta con el color de acento) y los tiempos de `componer`; nunca píxeles.

| Pieza | Lo que lleva en acento | Peso |
|---|---|---|
| `cifra` | el valor (y sus `cuadros`) | dato |
| `barra` | la barra destacada (`acento`, o la última) y su valor | dato |
| `termino` sin `definicion` (la nota) | la nota entera; con `definicion` es una ficha de papel y no cuenta | bloque |
| `lista` con `acento` | el chip destacado | bloque |
| `red` con `etiqueta` o con una `clave` | la etiqueta «Según…» o la clave | bloque |
| `recorte` con `resalta` | el subrayado | marca |
| `documento` con `pagina` | el marcador sobre la página (una `portada` no lleva) | marca |
| `lista` con `lazo` (sin `acento`) | el lazo | marca |

- Se mira cuando una de esas piezas entra y otra **sigue al frente**. Una pieza replegada no cuenta (su compacta va
  atenuada, arriba); en una mesa con maqueta las piezas van de una en una y nunca coinciden.
- **Falla** si una es un **dato** y la otra es otro dato o un bloque (`mesa.acento_compite`): con una cifra en pantalla
  el acento es solo suyo (la cifra y su nota, la barra y la cifra). **Avisa** en lo demás: dos notas, una nota junto a un
  subrayado, una cifra junto a la frase subrayada de la que sale. Así salieron los dos pilotos aprobados (Bancafé parte 1 y
  La Línea parte 3: 9 coincidencias de las que avisan y ninguna de las que fallan), y el gate no rechaza la referencia
  aprobada; el aviso queda a la vista del realizador y del juez del plano.
- No cuentan las marcas chicas (los puntos de un mapa del mundo, la línea de crédito de la pestaña de un documento) ni el
  cuadro (kicker, palabra activa del subtítulo, cierre): no son piezas.
- **Cómo se arregla, en el plano:** `"crema": true` en la que no es el dato que la voz está diciendo (solo `cifra`,
  `termino` y `barra`: el motor la dibuja en crema, también replegada); `"limpia": true` en la que entra (repliega lo
  anterior); quitar el `resalta`, el `lazo` o el `acento` que sobra; o llevarla a otra mesa.
- El borrador ya lo trae resuelto donde lo causa él: en el gancho de texto cinético, la nota que acompaña a la `cifra` o a
  la `barra` va en crema, y la línea bajo un golpe, también.
- **En el 16:9 es YT25** (m237, 2026-11-18): los mismos dos niveles (`youtube_hf.revisar_acento` sobre
  `mesa.acentos_a_la_vez` y `mesa.acento_compite`); allí una pieza deja el frente cuando la atenúa el velo (tres piezas
  nuevas encima, `Mesa.cerrar`) o se barre la mesa, y su hoja de estilos dibuja `crema` en la `cifra` y la nota. MV13
  sigue en dos niveles (decisión del usuario, m237).

## 6. Cómo se produce

Los comandos son los de siempre; con `realizacion: mesa` despachan a la mesa (`VD.es_mesa`):

```
<flujo>.py tiempos T                  la voz real → escenas.json (igual que antes)
Workflow «plano» {trabajo: T}         video-realizador escribe T/plano.json desde `<flujo>.py plano T --digesto` (tras la voz);
                                      luego el juez del plano (historia-oyente, modo plano) lee plano.md con ojos frescos y lo que
                                      bloquea vuelve al realizador una vez (T/juez_plano.json; `sin_juez: true` lo salta)
<flujo>.py plano T --check --hoja     gates MV1–MV26 y la hoja de golpes (plano.md)
<flujo>.py grabar T [--formato 4:5]   plano --check → tableros limpios y maquetas 3D → proyecto → hyperframes check → render (un proceso)
<flujo>.py montar T [--formato 4:5]   una mezcla para los dos formatos (−14 LUFS), .srt, caption.md y portada.png
<flujo>.py revisar T [--formato 4:5]  hoja de contacto del video final (revision/contacto[_4x5].png)
<flujo>.py entregar T                 igual que antes
historia.py producir T                la cadena entera; se detiene si falta plano.json («falta la fase Plano»)
```

- El **borrador** (`plano.borrador.json`, `video_hf.borrador_v`) sale del código: una mesa por escena con su foto, su cita,
  sus cifras y años dichos, las personas nombradas, la página de documento, la `red`, un recorte con el titular real de la
  nota de un hecho, y el cuadro 0 con el protagonista. No pasa los gates por sí solo y no se publica: lo mejora el realizador
  (en una maqueta se usa tal cual y los gates solo avisan).
- Lo que falle en pantalla se arregla **en el plano**: no se toca el guion ni la voz. Un retoque = el Workflow «plano» con
  `notas`. Si cambia una voz: `tiempos`, `plano --check` y volver a grabar (no hay `grabar --solo`).
- Render: ≈ 1.6× la duración por formato, en fila (HyperFrames renderiza de uno en uno). `MESA_CALIDAD=draft` para probar.
- `MESA_RENDER=0` (maquetas): `grabar` hace todo menos el render y deja un doble de la duración exacta, **marcado por
  formato** (`salida/.maqueta_sin_render.<9x16|4x5>`); la marca la quita `montar` cuando monta un render de verdad de
  ese formato, y `entregar` real rechaza un trabajo con cualquier formato marcado.
- El render tiene límite de tiempo (600 s + 20 s por segundo de video; `MESA_RENDER_LIMITE_S` lo fija a mano): al
  vencer se mata el grupo de procesos entero. GSAP sale de `design/vendor/` (sin red) y las versiones de HyperFrames,
  GSAP y three.js viven en `scripts/versiones.py`.
- `make historia-fixture` y `make serie-fixture` van con `MESA_RENDER=0`; `make video-fixture-mesa` renderiza de verdad.
- `video_hf.py` también se puede llamar directo: `piloto` (copia un TRABAJO ya producido para rehacerlo en mesa),
  `importar-plano` (los golpes del 16:9 de una parte, como punto de partida), `borrador`, `digesto`, `tableros`, `maquetas`, `proyecto`,
  `revisar` (hyperframes check + hojas por mesa), `audio`, `render`, `montar`, `portada`, `contacto`.

### 6b. Render por tramos (piloto, m216)

**Qué es.** El render de siempre hace el video de un formato de una pieza: cambiar un rótulo rehace los ≈ 5,000 cuadros.
`scripts/mesa_tramos.py` parte el MISMO proyecto (`hf/<fmt>/index.html`, sin tocar `armar`) en **tramos** de una o varias
mesas, renderiza cada tramo como un proyecto derivado con el render normal (**un proceso, en fila, nunca en paralelo**) y
los une sin recodificar (`ffmpeg -f concat -c:v copy`). Cada tramo tiene una **huella**; si ya está en la caché, no se
renderiza. Es un **piloto apagado por defecto**: se pide con `video_hf.py render TRABAJO --por-tramos` o `MESA_TRAMOS=1`
(`producir` y `grabar` no lo usan). Sin eso el render es el de siempre; `MESA_RENDER=0` no entra nunca a la caché; y un
proyecto que no se sabe partir cae solo al render entero.

- **Cortes** (`cortes`): un tramo por mesa; las de menos de `TRAMO_MIN_S` (6 s) se unen a la vecina; `mb` (el bucle) va
  con el cierre. Solo se corta en una frontera **limpia**: ninguna mesa se ve a los dos lados y la que entra empieza en su
  cuadro. HyperFrames ajusta un inicio al cuadro si está a ≤ 0.001 cuadros, y los hosts van con 4 decimales (116.001
  cuadros: justo en el filo, lo decide el último bit): la mesa que no se ajusta entra un cuadro tarde (o la anterior
  se queda uno más) y ahí no se corta: 7 de 24 fronteras en los dos pilotos, todas con inicio `x.x667`. Escribir los
  hosts con 6 decimales en `armar` las dejaría todas limpias (pendiente: cambia el render de hoy).
- **Ventana** (`ventana`): del index entero, por texto: cada clip de la raíz en los cuadros exactos en que se ve dentro
  de [a, b), solo los hosts del tramo, los tweens cuyo destino sigue vivo y el `tl` de la raíz en tiempo ABSOLUTO detrás
  de un proxy (`tl.time(a)` y un `main` de b−a que lo lleva a b con `to` y ease none; con `fromTo` la barra salía llena).
  La visibilidad de cada clip (los de dentro de las mesas también) se calcula con la regla del runtime y se comprueba
  contra el entero; si no cuadra, el tramo se une al anterior. Dos tweens de la raíz que se pisan: el roce de redondeo
  (la barra del último acto y el `set` que la vacía para el bucle) se recorta; cualquier otro impide cortar.
- **Huella** (`huella`): sha1 del texto de la ventana, el HTML de sus mesas, el sha1 de cada asset que citan (fotos,
  clips de tablero y de maqueta, fuentes, GSAP, three), las versiones de HyperFrames y GSAP (`scripts/versiones.py`), la
  calidad, FPS, W×H, los cuadros del tramo y `ESQUEMA` (subirlo invalida toda la caché).
- **Caché**: `hf/<fmt>/render/tramos/<huella>.mp4` y `hf/<fmt>/render/tramos.json` (el manifiesto actual y el anterior:
  volver al plano de antes no renderiza nada); lo que no está en ninguno de los dos se borra. El proyecto derivado
  (`hf/<fmt>/tramos/tNN/`, assets enlazados) solo vive mientras se renderiza (`MESA_TRAMOS_GUARDAR=1` lo conserva) y su
  registro queda en `render/tramos/tNN.log`.
- **Unir** (`unir`) exige el total exacto de cuadros y un cuadro cada 1/30 s en las costuras. `mesa_tramos.py cortes T`
  enseña el plan (tramos, huellas, qué hay en caché) sin renderizar; `comparar A B --cortes … --hoja …` da el PSNR cuadro a
  cuadro y la hoja de costuras; `piloto T` corre la medición completa sobre una COPIA en `sesiones/_piloto_tramos/`.
- Prueba sin render: `scripts/pruebas/mesa_tramos.py` (cortes, visibilidad por cuadro, huella, proxy con GSAP en node,
  unir, caché con un render de mentira, bandera).

**Resultado del piloto** (2026-11-30, 9:16, calidad `looks`, sobre copias; la máquina cargada y otra sesión renderizando a
la vez). Tiempos de HyperFrames (`totalElapsedMs`, sin la fila detrás de la otra sesión); entre paréntesis, el reloj.

| | `historia-litegua` (165.2 s, 17 mesas, 1 maqueta, 1 tablero, 2 miniaturas) | `serie-arbenz-1954/parte-3` (133.6 s, 11 mesas, kicker) |
|---|---|---|
| Tramos | 11 (de 7.2 a 28.1 s) | 7 (de 9.7 a 27.9 s) |
| Cuadros entero / por tramos | 4957 / 4957 | 4009 / 4009 |
| Entero | 267.4 s (279.2) | 207.4 s (209.9) |
| En frío (todos los tramos) | 264.8 s = 0.99× (864.7: 9 de 11 tramos hicieron fila; sin fila ≈ 300 s = 1.07×) | 211.2 s = 1.02× (225.4 = 1.07×, sin fila) |
| En caliente (un texto de una mesa) | 21.2 s = 0.08× (24.0 = 0.09×), 1 huella de 11 | 15.9 s = 0.08× (18.5 = 0.09×), 1 huella de 7 |
| Sin cambios | 0 renders (0.9 s) | 0 renders (0.8 s) |
| PSNR entero ↔ tramos | 52.96 dB de promedio, 42.40 de mínimo (el barrido de una mesa), 0 cuadros bajo 40 | 55.66 / 43.41, 0 bajo 40 |
| Costuras (A−1, A, A+1) | 47.2–54.3 dB; en la hoja, iguales | 50.1–57.5 dB; en la hoja, iguales |
| `montar` | 0 (−14.1 LUFS) | 0 (−14.1 LUFS) |

**Pasa** los siete puntos en los dos. Cada tramo paga ≈ 2–3 s de arranque (npx, lint, navegador) fuera de la cuenta de
HyperFrames. Lo que queda antes de encenderlo por defecto: medir el 4:5 y un video con `seguir` o chip «Ejemplo» partidos
por un corte (la prueba sin render los cubre; el piloto no los tuvo), y los hosts con 6 decimales. Registros:
`sesiones/_piloto_tramos/<trabajo>/piloto_tramos.json` y `costuras_N.jpg` (fuera de git).

## 7. Qué pasa con las reglas del motor propio

- **Se conservan** (guion, voz, audio): V1–V6, V8, V9, V11, V16–V20, V23, R1–R14, P1–P6, F1–F9, H*, E*, SE*.
- **Pasan a gates MV**: V13 → MV10 · V15/R12 → MV14 · V10/V26 → MV2/MV1 · V22 → MV6 · H6/H7/H7c → MV11/MV3/MV4.
- **No corren en la mesa** (siguen en el motor propio): V12, V21, el catálogo `TRANSICIONES`, el empuje de la foto, la
  foto a sangre, A3. V7, A1 y A2 quedan para los clips de tablero.
