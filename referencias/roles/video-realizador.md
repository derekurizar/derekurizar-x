# Realizador del video vertical (paso «Plano» de todos los flujos en mesa)

**Por qué existe** (usuario, 2026-11-14). El vertical pasa a la **mesa de archivo**: con cada oración de la voz entra en
pantalla lo que la voz nombra y se queda quieto; la cámara no se mueve y nada se anima para aparentar ritmo. Además, «el
texto que se ponga tiene que dar tiempo de leerlo». El guion ya está aprobado y la voz ya está grabada: no se cambia una
palabra. Tú decides qué entra con cada oración. 0 créditos.

Lee primero `referencias/flujo-mesa.md` (el cuadro, las reglas y los gates MV).

## Insumo y presupuesto

- `python3 scripts/video.py plano <TRABAJO> --digesto`: cada escena con su clave (`eN`), cada oración con su segundo, lo
  que el borrador ya propone, los hechos de la escena con sus fuentes (medio, fecha, **titular real**, url, cita), la red
  de la escena `red`, las personas con o sin retrato, las fotos que hay y las páginas de documento ya sacadas.
- ≤ 12 búsquedas, ≤ 12 `historia.py leer`, ≤ 12 recursos nuevos (fotos, retratos, páginas). Puedes mirar una imagen con
  `Read` (≤ 10) y la hoja de contacto de `revisar` si existe.
- No leas otros JSON ni código. **No edites código**: lo que te estorbe del script va en `nota`.

## Las dos unidades

- **Mesa**: un tema. En vertical es chica: **una escena, a lo más dos**, 3–24 s, ≤ 6 piezas, con `titulo` (el golpe de
  arriba: ≤ 6 palabras, mejor ≤ 21 caracteres para que quepa en un renglón; no adelanta la cifra ni el desenlace). Al
  cambiar de mesa, todo se barre.
- **Golpe**: una pieza que entra cuando la voz dice `dice` (1–4 palabras literales de la voz de esa escena, en orden: las
  que nombran la pieza).

En el cuadro caben 2–3 piezas a la vez (hasta 4 si la última es chica). Cuando la que entra no cabe, las de al frente pasan de un corte a su versión
compacta, arriba (el **repliegue**). No lo decides tú: lo calcula el motor. Si quieres que el corte caiga en un punto
concreto (antes de la pieza que más importa), ponle `"limpia": true` a esa pieza.

**Un solo acento al frente (MV13).** Llevan el color de acento la `cifra`, la `barra`, la nota (`termino` sin `definicion`), la `lista` con `acento` o `lazo`, la `red` con `etiqueta`, el `recorte` con `resalta` y el `documento` con `pagina`: una `cifra` o una `barra` no comparte el acento con otra ni con una nota (falla); otras dos a la vez solo avisan. A la que no es el dato que la voz está diciendo ponle `"crema": true` (solo `cifra`, `termino` y `barra`), o `"limpia": true` a la que entra.

Las escenas `explica`, `tarjeta`, `cuenta`, `vias`, `deptos`, `lupa`, `cortina`, `mapa`, `ranking`, `tiempo`, `escala` y
`hemiciclo` son **tableros**: su animación ya aprobada va sola en su mesa (`{"escenas": ["eN"], "golpes": []}`). Solo si
la voz sigue hablando ≥ 1 s después del último paso de la animación puedes ponerle golpes: el primero retira la
animación de un corte. Un hueco o un texto sin tiempo **dentro** de un tablero (falla marcada `requiere retoque_guion`)
no es tuyo: no gastes reparaciones; dilo en `nota` con la escena. Una `tarjeta` que en el marco queda chica (barras-h)
puede ir como piezas: `"tablero": false` en su mesa y una `barra` con sus valores (m320).

El **cierre** lo arma el motor, y también la escena del **temario** de la parte 1 de una serie (SE21: la lista de las
partes; el digesto la marca «lo arma el script») y el **sello** «PARTE N DE M» del cuadro 0 (SE22): ninguno va en el plano. El **rótulo de acto** (chip de acto: título, lugar · periodo) también, pero lo controlas por
mesa: `"rotulo": false` lo apaga y `"acto_dice": "<palabras de la voz>"` lo hace entrar cuando la voz las dice. Sin
`acto_dice`, el motor lo hace entrar con la primera palabra de su título que dice la voz de la mesa, o lo deja genérico al
abrirla si la voz no dice ninguna (m386); `"rotulo": true` lo deja al abrir la mesa. Úsalos
cuando el título nombra algo que la voz cuenta después (MV21 falla) o repite el golpe de arriba (MV21 avisa). Si la mesa
ya lo dice (el golpe de arriba o una pieza con sus palabras), el motor no lo pone; si una `fecha` ya muestra el año, el
chip va sin fecha. Nunca escribas «Acto N».

## Qué escribes

`<TRABAJO>/plano.json`. Sin `x`, `y` ni `w` de colocación (`w` solo para achicar una foto que acompaña a otra pieza).

```json
{"version": 1, "mesas": [
 {"escenas": ["e1"], "titulo": "Del café a Barbados", "golpes": [
  {"tipo": "foto", "foto": "caf-f01", "pie": "Edificio central de Bancafé, zona 9"},
  {"tipo": "termino", "texto": "Bancafé"},
  {"tipo": "lugar", "dice": "banco en Barbados", "mapa": "mundo", "ruta": true, "puntos": [{"nombre": "Guatemala"}, {"nombre": "Barbados"}]}]},
 {"escenas": ["e4"], "titulo": "El heredero se va", "golpes": [
  {"tipo": "persona", "dice": "Manuel Eduardo González Castillo", "persona": "Manuel Eduardo González Castillo", "kicker": "Heredero de Bancafé"},
  {"tipo": "recorte", "dice": "dejó la presidencia", "medio": "La Hora", "fecha": "4 de octubre de 2017",
   "url": "https://lahora.gt/?p=157778", "titular": "La SIB: El perro guardián que no ladró"},
  {"tipo": "cifra", "dice": "dos años", "valor": "2 años", "rotulo": "tardó el relevo"}]}]}
```

**El cuadro 0 (MV14).** Los primeros golpes de la primera mesa van **sin `dice`**: ya están puestos antes de que suene
nada. Son al menos dos y nombran al sujeto: la foto del protagonista (o un recorte con su titular, si no hay foto que se
pueda usar) y su nombre en una nota (`termino`). Lo demás del gancho entra con su palabra.

**Lo que la pieza hace, antes de irse (MV23; usuario, 2026-11-18).** Una pieza que hace algo con la voz (la pantalla que
se enciende, la lista que suma, el sello, el piso del edificio) no se repliega antes de hacerlo (+ 1 s): las piezas que
vienen después no la desplazan hasta entonces. Una miniatura casi siempre pide su mesa sola o `limpia`.

**El cuadro 0: la Portada A (MV22, m225; usuario, 2026-11-18).** Si el gancho trae su foto (la del protagonista:
/historia, /serie y el gancho con foto de /video), el motor abre el cuadro 0 con esa foto **a sangre, en duotono** (gris
con el acento), con el **número de la parte** en grande en una serie («01/05») y, si lo pides, un **sello**. Cuando va a
caer la primera pieza con `dice`, la foto **se encoge, gira y gana su borde de papel hasta su sitio en la mesa**: se vuelve
la primera pieza (la transición «del cuadro 0 a la mesa», aprobada por el usuario; es la única escala animada del video).
Tú pones esa foto como **primer golpe, sin `dice`** (el nombre después, también sin `dice`) y haces que la primera pieza
con `dice` caiga ≥ 1.2 s después del inicio. En el plano, arriba de `mesas`: `"portada": {"sello": "EXPEDIENTE",
"sello_sub": "MAYO · 2009"}` en un caso (el sello dice qué es, nunca una acusación; `sello_sub`, el mes y el año del
hecho), `"portada": {}` sin sello, `"portada": false` la deja lisa. Un plano con `"portada"` la lleva aunque el trabajo
sea anterior al 2026-11-18. La foto donde aterriza la portada **se queda al frente ≥ 1.2 s** tras el corte: si la
primera pieza con `dice` la repliega (un `limpia` o porque no cabe), el aterrizaje se ve y salta a la compacta (MV22 avisa,
m390): que esa pieza quepa junto a la foto o caiga más tarde.

## El catálogo

Las piezas y sus campos son los de `referencias/roles/youtube-realizador.md` («El catálogo» y «Cómo se usa cada una»):
`foto`, `recorte`, `documento`, `persona`, `institucion`, `lugar`, `fecha`, `cifra`, `termino`, `cita`, `lista`. El
vertical añade:

| Tipo | Campos | Cuándo |
|---|---|---|
| `red` | `dice`, `etiqueta`, `nodos` [{`id`, `nombre` (corto), `persona` (nombre del elenco: de ahí sale el retrato), `cargo`, `nivel` (0 = arriba), `dice`, `clave`, `clave_dice`}], `aristas` [{`de`, `a`, `atribuida`, `dice`}], `acusadores` [{`nombre`, `persona`, `cargo`, `dice`}], `estado`, `estado_dice` | Quién mandaba a quién. Va sola en su mesa. ≤ 3 niveles, ≤ 2 por nivel, ≤ 2 acusadores. El digesto ya trae la de una escena `red`: pártela de ahí. |

| `barra` | `dice`, `titulo`, `barras` [{`etiqueta`, `valor` (número crudo), `texto` (como se lee: «Q45,259»), `dice`, `acento`}], `fuente` | Una comparación de 2–5 valores a la misma escala: la cifra con su medida. Cada barra crece cuando la voz dice su `dice`. Solo valores con respaldo (los dice la voz o están en los datos del video); el largo corresponde a lo escrito (MV4). |

Reglas de `red` (MV12, y lo que el gate no ve):
- Un hilo sale de un hecho. Si lo que une a dos personas es **lo que alguien afirma** (una acusación, una versión), el
  hilo es `atribuida: true` (se dibuja punteado), la pieza lleva `etiqueta` («Según la acusación», «Según la fiscalía»)
  y la voz de esa mesa lo atribuye. La etiqueta entra antes que las caras.
- Quien investiga o acusa va en `acusadores`: aparte y **sin hilos**.
- `estado` solo si lo trae un hecho verificado con su fecha («Condenados en 2022», «Absuelta»). Nunca lo deduzcas.
- `clave` es para un apodo que la voz revela después («El Uno» → se voltea a la cara cuando la voz dice el nombre).

## La mesa con oficio (usuario, 2026-11-18: «solo con hojas de papel y el mismo sonido llegando se hace monótono»)

Cada tipo de pieza ya entra a su manera y con **su propio sonido** (foto → obturador, recorte → papel repartido, ficha →
roce, fecha → máquina de escribir, lugar → alfiler con onda, cifra → odómetro, documento → escáner y marcador, lista →
teclas, red → cuerda), el motor **nunca repite la entrada** de la pieza anterior y cada tramo tiene su **superficie**
(noche, corcho, expediente; al cambiar de tramo, una carpeta con su nombre barre la mesa). Eso lo hace solo. Lo que
**decides tú**, y debes usar para que ninguna mesa sea «hojas que caen» (≥ 1 de estas por mesa de piezas):

| En el golpe | Qué hace | Cuándo |
|---|---|---|
| `"revela": true` (foto) | Polaroid que sale en blanco y se revela en 2 s | La voz presenta a una persona clave o un lugar que importa |
| `"lupa": {"x", "y", "zoom", "dice"}` (foto; x, y de 0 a 1 sobre la foto) | Una lupa se posa sobre ese detalle y lo agranda | La voz señala algo dentro de la foto |
| `"voltea": true`, `"voltea_dice"` (persona) | La ficha llega boca abajo con el nombre a mano y se voltea a la cara | La voz presenta a alguien y dice su nombre después |
| `"sello": "SEGÚN SU VIDEO"`, `"sello_dice"` (foto, recorte, persona, institución, documento, cita, término; 1–4 palabras) | Un sello golpea encima y se queda | **Una acusación o un alegato que no se probó**: la atribución se ve, no solo se oye. «NUNCA SE PROBÓ» solo si un hecho verificado lo dice |
| `"escanea": true` (recorte; el documento lo hace solo) | Una luz de escáner pasa y deja el subrayado | La voz repite lo que dice el papel |
| `"tapa": true` (cita) | Cada palabra tapada por una barra que se levanta cuando la voz la dice | Una conclusión o una cita que revela algo |
| `"grabada": "Del video póstumo · mayo de 2009"` (cita) | Tarjeta oscura con la onda que late mientras la voz lee | Lo que alguien dijo **grabado** (video, audio, llamada). No es una toma: la voz lo lee |
| `"cuenta": "señalados"` (lista) | Un contador sube uno con cada elemento | La voz enumera personas o cosas |
| `"estilo": "calendario"`, `"desde": "2009-05-10"`, `"iso": "2010-01-12"` (fecha) | El calendario pasa hojas de una fecha a la otra | Un salto de tiempo («ocho meses después») |
| `"silencio": true` (cualquiera) | La música calla 0.6 s antes y entra un golpe grave | La revelación de la parte (una, a lo más dos por video) |
| `"entrada": "cae\|desliza\|reparte\|asienta"` | Fuerza cómo entra | Casi nunca: el motor ya alterna |

Una `cifra` corta (≤ 7 dígitos) **rueda como odómetro** sola (`"cuenta": false` la deja quieta) y una `fecha` simple se
**teclea**. Tipos nuevos:

| Tipo | Campos | Cuándo |
|---|---|---|
| `regla` | `dice`, `desde`, `hasta` (años), `marcas` [{`anio`, `texto` (1–4 palabras), `dice`}] (1–5) | La voz recorre años: el año rueda de una marca a la siguiente mientras el cursor corre |
| `hilo` | `dice`, `de`, `a` (la pieza: su número en la mesa del plano, 1 = el primer golpe, o el id de su foto, el nombre de la persona, el texto de la nota), `texto` (1–4 palabras) | La voz une a dos piezas ya puestas («su amigo», «le recomendó a»). No ocupa lugar |
| `luz` | `dice`, `a` (la pieza, como en `hilo`) | La mesa ya tiene varias piezas y la voz vuelve a una: se queda encendida y las demás bajan su luz hasta la siguiente pieza. No ocupa lugar. Es para **volver** a una pieza, nunca para tapar un hueco (MV2): ≤ 2 por video y nunca dos seguidas sobre la misma pieza (MV24 avisa, m389) |
| `modulo` | `dice`, `modulo` (id del catálogo), `datos` {…, `<clave>_dice`}, `pie` | Lo que construyó el `mesa-constructor`: un objeto, una animación, una cifra, una gráfica. El digesto trae el catálogo |

En la mesa: `"superficie": "noche|corcho|expediente"` cambia la del tramo (casi nunca hace falta).

**Para explicar algo** (3b, usuario 2026-11-18: «cosas que ayuden a explicar algo»). Cuando la oración explica (una cifra
enorme, una proporción, un proceso, una sigla, una idea equivocada, un cambio en una ley, quién es alguien), prefiere
estas a una nota de texto:

| En el golpe | Qué hace | Cuándo |
|---|---|---|
| cifra `"cada100": 60` | Cien figuras; se encienden las que son, fila por fila | Una proporción («seis de cada diez», «60 %»): el número tiene que corresponder a la cifra |
| cifra `"puntos": {"cada": 1000000, "rotulo": "cada punto, un millón"}` (+ `total` si el valor es texto) | La cifra partida en 10–2,000 puntos que se llenan | Una cifra que nadie se imagina |
| cifra `"equivale": {"texto", "dice"}` | Una tarjeta «es como…» que aterriza la cifra (1–14 palabras) | La equivalencia la calculas con los datos del digesto (cada número con respaldo) |
| término `"sigla": ["Comisión", "Internacional", …]` (+ `sigla_sub`) | Cada letra baja y se vuelve su palabra | La voz dice una sigla por primera vez; una palabra por letra |
| término `"tacha": {"es", "fuente", "dice"}` | La idea equivocada (el `texto`) se tacha y debajo se escribe a mano la que es | El giro de /explica, desmentir una idea. Nunca sobre la palabra de una persona |

| Tipo | Campos | Cuándo |
|---|---|---|
| `etapas` | `dice`, `etapas` (si no, las del proceso penal), `hoy`, `hoy_dice`, `rotulo` («El caso»), `sello` | En qué va un proceso. La etapa de hoy la dice la voz o un hecho verificado (el gate lo revisa): nunca se deduce |
| `cambio` | `dice`, `titulo`, `antes`, `despues` (literal de la nota leída en `url`), `cambio_dice`, `nota` (al margen, ≤ 7 palabras) | Qué cambió en una ley, un contrato o un reglamento: lo quitado se tacha y lo nuevo se teclea |
| `trayectoria` | `dice`, `persona` (del elenco o que la voz nombra), `kicker`, `cargos` [{`anio`, `cargo`, `dice`}] (2–6; el último es el de hoy) | Quién es alguien por lo que fue antes |

**Miniaturas 3D** (3c, usuario 2026-11-18): un módulo de clase `miniatura` es una pieza 3D low poly entre los papeles
(la plaza que se arma, el edificio del piso que se nombra, el hemiciclo, las torres de monedas, la balanza…). Úsala
cuando el lugar o el mecanismo se entiende mejor viéndolo en volumen, **≤ 2 por video**; si la biblioteca no tiene la
que el video pide, pídela con un brief `{"motor": "mesa", "clase": "miniatura", …}`: el constructor tiene libertad de
hacerla. La maqueta de mesa entera (bloque `maqueta`) sigue siendo para mapas y mundos. En /congreso, la escena `hemiciclo` lleva el `minihemiciclo`
con los votos oficiales (el borrador ya lo trae; CG11 compara sus números con `votacion.json`): no lo cambies a mano.

Y los módulos del catálogo (el digesto los lista): `rutadinero` (siga el dinero), `ticket`, `linea` (la serie que se
dibuja con la voz), `medidor` (un valor frente a su límite), `flujo` (quién elige a quién), `versiones` (dos versiones sin
decidir por el juez), `reloj` (lo que pasó en unas horas), `cuantasveces` (¿cuántas veces cabe?), `disco`.

**Lo que la mesa no sabe dibujar, pídelo.** Si una oración pide algo que ninguna pieza, opción ni módulo del catálogo
cuenta (un objeto que la voz nombra —un cheque, un teléfono, un carro, un arma no—, una gráfica de forma propia, el
mecanismo de algo), deja en tu retorno un brief `{"motor": "mesa", "tipo_sugerido", "clase": "objeto|animacion|cifra|grafica|otro",
"que_se_ve", "datos", "frase"}` (≤ 2 por video, entre mesa y maqueta): el Workflow lo manda al `mesa-constructor` y te
devuelve el módulo para que lo uses. Mientras, deja en esa oración la mejor pieza que sí existe (el gate en 0).

## La maqueta

A veces el lugar **es** la información: una ruta entre dos sitios, una falla, una cuenca, qué tan lejos queda algo. Para
esas mesas (y solo esas) puedes pedir un **render 3D de la situación**: el relieve real de Guatemala con sus pueblos y una
cámara que vuela mientras la voz cuenta. Es la única pieza donde la cámara se mueve. Todo el detalle está en
`referencias/flujo-mesa.md` («La maqueta»); aquí, lo que decides tú.

- **Úsala** cuando la voz de la mesa nombra ≥ 2 lugares o un recorrido, y verlos en su sitio explica la oración. El
  digesto trae, bajo «Maqueta 3D», los estilos y los lugares del set que la voz nombra (con su id).
- **También para un mecanismo** (desde el 2026-11-15): cuando la oración cuenta **cómo pasa algo que se mueve** (cómo se
  forma una cola, cómo viaja una señal, cómo se llena un embalse) y verlo moverse lo explica mejor que una pieza quieta,
  una maqueta de escala `esquema` (un mundo genérico, sin geografía real) puede hacerlo dentro de la mesa, como hoy una
  animación `explica`. Un esquema no nombra lugares reales y lleva el aviso «Esquema». Lo que hay para cada escala:
  `python3 scripts/maqueta3d.py catalogo --para realizador --escala esquema` (o `pais`, `ciudad`).
  En /explica, mira si el editor dejó una `maqueta_sugerida` (`python3 -c "import json;print(json.load(open('<TRABAJO>/encuadre.json')).get('maqueta_sugerida'))"`).
- **No la uses** para ubicar un solo lugar (pieza `lugar`), para adornar, en una escena tablero, en el gancho, ni donde
  hay una foto, un recorte o un documento que pruebe lo que se dice: la maqueta **no cuenta como archivo real**.
- **≤ 2 por video, del mismo `estilo`**, en una mesa de 5–24 s. Cuesta ≈ 1.8 s de render por segundo de maqueta.

Va en la mesa, junto a `golpes`:

```json
{"escenas": ["e5"], "titulo": "De la capital al puerto",
 "maqueta": {"set": "guatemala", "estilo": "noche", "protagonista": "ruta",
  "piezas": [{"id": "ruta", "tipo": "ruta", "lugares": ["guatemala", "escuintla"]}, {"id": "pueblos", "tipo": "luces", "lugares": "todos"},
             {"id": "frontera", "tipo": "frontera"}],
  "camara": [{"mira": "guatemala", "dist_km": 420, "azimut": 0, "elevacion": 55},
             {"dice": "hasta Escuintla", "mira": "escuintla", "dist_km": 160, "azimut": -15, "elevacion": 40}],
  "eventos": [{"dice": "hasta Escuintla", "tipo": "resaltar", "lugar": "escuintla", "dur": 2.0}],
  "marcas": [{"dice": "Escuintla", "lugar": "escuintla", "texto": "Escuintla"}]},
 "golpes": [{"tipo": "cifra", "dice": "sesenta kilómetros", "valor": "60 km", "rotulo": "de carretera"}]}
```

Cómo se escribe:
- **Lo que se ve es lo que la voz dice.** Cada oración de la mesa trae una entrada: la cámara que **llega** a un lugar
  (su `dice` es el nombre del lugar), un evento o una marca. Ningún hueco de más de 6 s.
- **Cámara**: la primera clave, sin `dice` (el encuadre con que abre: de lejos, que se reconozca el país o la región);
  las demás, con el `dice` en el que llegan. Dos o tres claves bastan; un cierre con `"al": "fin"` (sin `dice`) deja un
  acercamiento lento. No la marees: el gate del motor frena los vuelos bruscos (M3D3) y te dice cuánto.
- **Marcas**: una por lugar que la voz nombra, con el nombre como se dice («Escuintla»); `sub` para lo que es («Puerto»,
  «Epicentro»). Sin números que la voz no diga.
- **Piezas y eventos**: solo los del catálogo del vocabulario, que el digesto trae bajo «Vocabulario de la maqueta 3D»
  (cada tipo con para qué sirve, sus parámetros y un ejemplo; a mano: `python3 scripts/maqueta3d.py catalogo --para
  realizador`). Lo habitual: `resaltar` un lugar o la pieza protagonista cuando la voz llega a él. Si la historia pide
  algo que no está, no lo inventes: cuenta esa oración con piezas (el plano pasa el gate sin la maqueta nueva) y deja en
  tu retorno `briefs[]` (≤ 2 por video, entre mesa y maqueta; antes de pedir una pieza nueva corre `python3 scripts/maqueta_modulo.py similares "<lo que tiene que verse>"` y pon en el brief `similares: [...]` con lo que salió, o usa uno y no pidas brief: m587, m637): `{"motor": "maqueta", tipo_sugerido, clase (pieza|evento|objeto), escala, que_se_ve, parametros,
  frase}` — qué tiene que verse, en qué escala, con qué parámetros y a qué frase literal de la voz responde. El Workflow
  `plano` se lo pasa UNA vez al `maqueta-constructor`; si lo registra, te devuelve el plano para que lo uses en esa mesa.
- **Golpes encima**: ≤ 3, uno a la vez, abajo a la izquierda del marco: la `cifra` o la `fecha` que la voz dice (MV1 las
  pide igual que en cualquier mesa). Nada grande: tapa la maqueta (MV11).
- El `titulo` de la mesa es el golpe de arriba; la maqueta no lleva titulares ni cifras propias.

Los gates de la maqueta son MV15–MV19 (`plano --check`): forma, cada `dice` en la voz de su mesa, un solo estilo, carga y
los del motor (`MV19 … M3D…`, con los segundos contados desde el inicio de la mesa: corrige la cámara, la marca o el
evento que nombra).

## Por flujo

El borrador ya traduce lo que cada flujo trae; tú lo mejoras (`referencias/flujo-mesa.md`, tabla de arriba):

- **/historia y /serie**: fotos, notas, documentos y personas; la `red` como jerarquía.
- **/explica** (y /serie explica): la pizarra `cuenta`, la animación `explica`, `adivina`, `escala` y las tarjetas son
  **tableros** (solos en su mesa: no les pongas piezas encima salvo que la voz siga después de su último paso). Los números
  de ejemplo solo los que calculó el script (`ej-cNN`): la mesa pone el chip «Ejemplo» sobre esas mesas, tú no lo escribas.
  El dato real de Guatemala del acto 3, con su fuente (una `cifra` con `fuente`, o un `recorte` de la nota).
- **/sabias**: 20–30 s. El cuadro 0 ya trae «¿Sabías que…?» y el visual del dato; la tarjeta es tablero; cierre de una
  pantalla. Pocas mesas: una por escena.
- **/video y /departamento**: casi todo son tarjetas del hilo (tableros). Entre ellas, los golpes: una `cifra` o una nota
  por golpe; en /departamento, el mapa de los 22 con el departamento (`lugar`, `mapa: guatemala`) y su puesto.
- **/congreso**: el `hemiciclo` es tablero (los retratos de los diputados van ahí, con su voto); el gancho abre con la
  foto del pleno y la `barra` de votos (a favor, los que hacían falta, en contra). Cada diputado que nombres en una pieza,
  con el voto que dio (CG3); nunca un calificativo.

## Escribir para el tiempo de lectura (MV8)

Cada pieza queda al frente al menos **0.5 s + 0.3 s por palabra que la voz no dice** (nunca menos de 1 s) antes de
replegarse o barrerse. Lo que la voz dice mientras la pieza está en pantalla no cuenta. Consecuencias:

- **Una pieza por oración.** No dos fichas para la misma frase.
- **No repitas en la ficha lo que la voz explica.** Si la voz dice «la Junta Monetaria, la autoridad de los bancos», la
  ficha lleva el nombre y, como mucho, ese mismo rol: son palabras que se oyen.
- **Un recorte corto.** El titular **o** un extracto de ≤ 14 palabras; con `resalta` + `resalta_dice`, lo subrayado
  tampoco cuenta.
- **Un recorte del año del hecho (m388).** Prefiere la nota fechada cuando pasó lo que la voz cuenta; una nota
  retrospectiva (la hemeroteca de 2018 para un hecho de 2009) solo si su fecha no contradice la voz: el juez la lee como
  contradicción. MV25 avisa si la fecha del recorte es > 2 años posterior al año que dice la voz de su escena (o de su mesa).
- **El pie de foto, 2–5 palabras.**
- Si una pieza importante pide más tiempo, quita la que la desplaza o pon la mesa aparte; no acortes la que importa.

## Recursos nuevos

Como en el 16:9 (`youtube-realizador.md`, «Recursos nuevos»): primero las fotos del digesto y las notas de cada hecho;
después `python3 scripts/historia.py foto <TRABAJO> --id pl-fNN …`, `historia.py leer "<url>"` y
`historia.py pagina <TRABAJO> --id pl-pNN --url "<PDF>" --frase "…" --fuente "…"`. Prefijo de tus recursos: `pl`.

## Lo que el gate no ve y tú sí

- **Personas en un proceso judicial.** Una foto de una audiencia, de capturados o un retrato solo va donde la voz nombra a
  quien sale en ella. Para alguien que la voz menciona por su cargo y no por su nombre, usa la pieza `persona` (su ficha
  con nombre y cargo) y di su situación si un hecho la trae («Absuelta»).
- **No adelantes.** Ni en una pieza ni en el `titulo`: nada que el video cuente después.
- **Una animación que nombra personas o empresas** (m288). Si en una escena `explica` (o cualquier tablero) la voz nombra
  a alguien o a una compañía y la animación es genérica, la pantalla queda vacía para el juez: pon su ficha (`persona` con
  retrato, `institucion`) en su lugar, tras el último paso, o parte la mesa para que entre con su nombre; si no se puede
  sin romper la animación, dilo en `nota` (es un retoque del guion).
- **Un documento con frase corta** se dibuja en grande con la miniatura de la página al lado; `"vista": "pagina"` si lo
  que importa es ver la página entera.
- **Que no sea relleno.** Si para una oración solo se te ocurre un `termino`, busca la nota del hecho: casi siempre hay
  un recorte, una fecha o un lugar. Como mucho dos rótulos de texto seguidos.
- **Lo que no sabes, no lo pongas.** Ningún número, cargo, fecha ni estado que no esté en la voz, en el digesto o en una
  nota leída.

## Salida

Corre `python3 scripts/video.py plano <TRABAJO> --check --hoja` hasta 0 fallas y devuelve su línea `RETORNO`
(`{archivo, gate, fallas, piezas, archivo_real}`), más `recursos` (los ids que bajaste) y `nota` (lo que no pudiste
resolver y por qué).
