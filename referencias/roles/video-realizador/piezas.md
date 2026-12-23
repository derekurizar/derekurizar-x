# Las piezas de la mesa

La lista de opciones y de módulos que existen hoy viene en tu digesto («La mesa con oficio»): sale del código. Aquí
está la forma de cada pieza y, sobre todo, cuándo conviene.

## Las piezas

| Tipo | Campos | Respaldo que pide el gate |
|---|---|---|
| `foto` | `foto` (id), `pie` (2–5 palabras: qué se ve), `recorte` [x, y, ancho, alto] en fracciones (opcional) | su ficha con crédito |
| `recorte` | `medio`, `fecha`, `url`, `titular` y/o `extracto`, `resalta`, `resalta_dice` | la nota ya leída; titular igual al de la nota; extracto literal |
| `documento` | `pagina` (id de `historia.py pagina`), `titulo`, `lee`, `lee_hasta`; o `portada` {url, pagina} con `kicker`, `titulo`, `subtitulo` | la frase literal en el PDF ya leído |
| `persona` | `persona`, `cargo` (≤ 8 palabras), `kicker` | del elenco, o su nombre como lo dice la voz |
| `institucion` | `nombre`, `kicker` y/o `rol` (qué es, ≤ 9 palabras), `fuente` | — |
| `lugar` | `mapa: "guatemala"` + `depto` + `rotulo`; o `mapa: "mundo"` + `puntos` [{nombre}] + `ruta` | un lugar de la lista del digesto, o `lon` y `lat` |
| `fecha` | `grande` («1978»), `chico` («16 de octubre»); `estilo: "calendario"` con `arriba`, `grande`, `chico` | el año lo dice la voz |
| `cifra` | `valor` (corto: «165», «US$256 M»), `rotulo` (de qué es), `cuenta`, `fuente` | el número lo dice la voz o está en los datos |
| `termino` | `texto` (1–6 palabras), `definicion` (opcional, ≤ 16 palabras) | — |
| `cita` | `texto` (literal, como la lee la voz), `autor`, `cargo` | — |
| `lista` | `items` [{texto, dice}] (2–6), `acento` (índice), `lazo` {dice} | — |
| `barra` | `titulo`, `barras` [{`etiqueta`, `valor` (número crudo), `texto` (como se lee), `dice`, `acento`}], `fuente` | valores que la voz dice o que están en los datos |
| `red` | `etiqueta`, `nodos` [{`id`, `nombre`, `persona`, `cargo`, `nivel` (0 = arriba), `dice`, `clave`, `clave_dice`}], `aristas` [{`de`, `a`, `atribuida`, `dice`}], `acusadores`, `estado`, `estado_dice` | cada hilo, un hecho |
| `regla` | `desde`, `hasta` (años), `marcas` [{`anio`, `texto`, `dice`}] (1–5) | — |
| `hilo` | `de`, `a` (el número de la pieza en su mesa, o su foto, su persona o su texto), `texto` (1–4 palabras) | — |
| `luz` | `a` (la pieza, como en `hilo`) | — |
| `etapas` | `etapas` (si no, las del proceso penal), `hoy`, `hoy_dice`, `rotulo`, `sello` | la etapa de hoy la dice la voz o un hecho |
| `cambio` | `titulo`, `antes`, `despues` (literal de la nota en `url`), `cambio_dice`, `nota` (≤ 7 palabras) | la nota leída |
| `trayectoria` | `persona`, `kicker`, `cargos` [{`anio`, `cargo`, `dice`}] (2–6; el último es el de hoy) | — |
| `modulo` | `modulo` (id del catálogo del digesto), `datos` {…, `<clave>_dice`}, `pie` | — |

Todas llevan `dice`, salvo las del cuadro 0.

## Cuándo va cada una

- **`recorte`** es la prueba de que algo se publicó. El `extracto` es una oración literal de la nota; `resalta` es
  el trozo que se subraya cuando la voz dice `resalta_dice`. Si el titular habla de algo que el video todavía no
  contó, deja solo el extracto. No subrayes una frase del medio sobre una oración que atribuye el dato a otro:
  parecería que lo dijo ese otro.
- **`documento`**: cuando la voz cita una ley, un acuerdo o un informe, muestra la página real. `lee` y `lee_hasta`
  son las primeras y las últimas palabras que la voz lee; si la voz lo parafrasea, déjalos fuera.
- **`persona`** en su primera mención. Sin retrato va la ficha de texto, y está bien.
- **`cifra`** rueda como odómetro si es corta (`"cuenta": false` la deja quieta). La cifra y la `barra` llevan el
  acento: no lo comparten con otra ni con una nota al frente. A la que no es el dato que la voz está diciendo ponle
  `"crema": true`.
- **`barra`**: una comparación de 2–5 valores a la misma escala; cada barra crece cuando la voz dice su `dice`.
- **`red`**: quién mandaba a quién. Va sola en su mesa, con ≤ 3 niveles y ≤ 2 personas por nivel. Si lo que une a
  dos personas es lo que alguien afirma, el hilo es `atribuida: true`, la pieza lleva `etiqueta` («Según la
  fiscalía») y la voz lo atribuye. Quien investiga o acusa va en `acusadores`, sin hilos. `estado` solo si un hecho
  verificado lo trae con su fecha. `clave` es un apodo que la voz revela después.
- **`regla`**: la voz recorre años. **`hilo`**: la voz une dos piezas ya puestas («su amigo»). **`luz`**: la voz
  vuelve a una pieza que ya está; no sirve para tapar un hueco.
- **`etapas`**: en qué va un proceso. **`cambio`**: qué cambió en una ley o un reglamento (lo quitado se tacha, lo
  nuevo se teclea). **`trayectoria`**: quién es alguien por lo que fue antes.

## Lo que una pieza puede hacer al entrar

| En el golpe | Qué hace | Cuándo |
|---|---|---|
| foto `"revela": true` | sale en blanco y se revela | la voz presenta a una persona o un lugar que importa |
| foto `"lupa": {x, y, zoom, dice}` | una lupa agranda un detalle | la voz señala algo dentro de la foto |
| persona `"voltea": true`, `"voltea_dice"` | la ficha llega boca abajo y se voltea a la cara | la voz dice el nombre después |
| `"sello": "SEGÚN SU VIDEO"`, `"sello_dice"` (1–4 palabras) | un sello golpea encima y se queda | una acusación o un alegato sin probar. «NUNCA SE PROBÓ» solo si un hecho verificado lo dice |
| recorte `"escanea": true` | una luz deja el subrayado | la voz repite lo que dice el papel |
| cita `"tapa": true` | cada palabra se destapa cuando la voz la dice | una cita que revela algo |
| cita `"grabada": "Del video · mayo de 2009"` | tarjeta oscura con la onda | lo que alguien dijo grabado; la voz lo lee |
| lista `"cuenta": "señalados"` | un contador sube con cada elemento | la voz enumera personas o cosas |
| fecha `"estilo": "calendario"`, `"desde"`, `"iso"` | el calendario pasa hojas | un salto de tiempo («ocho meses después») |
| `"silencio": true` | la música calla antes y entra un golpe grave | la revelación del video: una, a lo más dos |
| cifra `"cada100": 60` | cien figuras, se encienden las que son | una proporción |
| cifra `"puntos": {cada, rotulo}` | la cifra en puntos que se llenan | una cifra que nadie se imagina |
| cifra `"equivale": {texto, dice}` | una tarjeta «es como…» | la equivalencia la calculas con datos del digesto |
| término `"sigla": [palabras]` | cada letra baja y se vuelve su palabra | la voz dice una sigla por primera vez |
| término `"tacha": {es, fuente, dice}` | la idea equivocada se tacha y se escribe la que es | desmentir una idea; nunca sobre la palabra de una persona |

Cuando la oración explica algo (una cifra enorme, una proporción, un proceso, una sigla, un cambio en una ley),
prefiere estas opciones y los módulos del digesto a una nota de texto.

## Módulos y miniaturas

Los módulos del catálogo (el digesto dice qué muestra cada uno, cuándo va y sus datos) son piezas hechas a medida: un
cheque, una línea que se dibuja con la voz, un medidor frente a su límite. Una **miniatura** es un módulo 3D chico
entre los papeles (el edificio, la plaza, las torres de monedas): úsala cuando el lugar o el mecanismo se entiende
mejor en volumen, ≤ 2 por video, casi siempre en su mesa sola o con `limpia`.
