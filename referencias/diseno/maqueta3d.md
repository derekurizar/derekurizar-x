# La maqueta 3D: contrato `maqueta.json`

La «maqueta que vuela»: un mundo 3D simple (relieve, lugares, piezas) que una cámara recorre mientras la voz cuenta,
con una capa 2D encima (titular, pines que siguen al 3D, cifras, subtítulos). Decisiones del usuario (2026-11-14):

- **Motores:** three.js dentro de HyperFrames para unos estilos y Blender + capa 2D de HyperFrames para otros. El
  estilo decide el motor. Remotion quedó fuera.
- **Un estilo por mundo** (2026-11-16; antes «un solo estilo por video»): un video de un mundo lleva un estilo; con varios mundos (tramos) cada uno puede tener el suyo, y el estilo cambia solo con el mundo. Nunca se mezclan dentro de un mundo. Lo elige el orquestador; si no está seguro, pregunta.
- **Dentro de la maqueta la cámara se mueve** (es la excepción a la cámara quieta de la mesa de archivo).
- **El gancho manda y todo concuerda:** lo que se ve es lo que la voz está diciendo.
- **El cuadro 0 es la portada:** el primer cuadro ya trae su titular completo y el evento del gancho a la vista.
- **Lienzo completo:** el mundo llega a los cuatro bordes del cuadro; el texto va encima con un degradado.

`maqueta.json` es el único insumo del motor: tiempos **absolutos en segundos**, ya resueltos (quien lo escribe es
`scripts/video3d.py`, que convierte cada `dice` del guion en su segundo con la voz real, o estimado antes de la voz).
El motor no sabe de guiones ni de voz. `scripts/maqueta3d.py` lo valida (gates M3D, sobre los datos: nunca sobre
píxeles), saca cuadros sueltos y lo renderiza **con el motor del estilo**: los dos motores leen el mismo `maqueta.json`,
pasan los mismos gates y dejan las mismas salidas (ver «Motor Blender»).

## Forma

```json
{
  "version": 1,
  "estilo": "noche",
  "paleta": "obsidiana",
  "fps": 30,
  "duracion_s": 46.2,
  "protagonista": "motagua",
  "mundo": {
    "set": "guatemala",
    "exageracion": 5.0,
    "lugares": {"mi-aldea": {"lon": -89.10, "lat": 15.32, "nombre": "Mi aldea"}},
    "piezas": [
      {"id": "motagua", "tipo": "falla", "trazos": ["Motagua Fault", "Western Motagua Fault"]},
      {"id": "traza76", "tipo": "falla", "puntos": [[-90.70722, 14.86057], [-90.60010, 14.84294], [-89.00519, 15.29326]]},
      {"id": "pueblos", "tipo": "luces", "lugares": "todos"},
      {"id": "frontera", "tipo": "frontera"},
      {"id": "ca9", "tipo": "ruta", "lugares": ["guatemala", "guastatoya", "zacapa", "puerto-barrios"]}
    ]
  },
  "camara": [
    {"t": 0.0, "mira": [-90.25, 15.75], "dist_km": 1000, "azimut": 0, "elevacion": 68},
    {"t": 5.5, "mira": "los-amates", "dist_km": 220, "azimut": -12, "elevacion": 38}
  ],
  "eventos": [
    {"t": 0.3, "dur": 4.6, "tipo": "ruptura", "pieza": "motagua", "desde": "los-amates", "km_oeste": 160, "km_este": 20, "sfx": "grave"},
    {"t": 13.5, "dur": 5.0, "tipo": "deslizar", "pieza": "motagua", "en": [-89.9, 14.95], "km": 90, "sentido": "izquierdo"},
    {"t": 24.0, "dur": 5.5, "tipo": "onda", "pieza": "motagua", "radio_km": 170},
    {"t": 25.0, "dur": 3.0, "tipo": "parpadear", "lugares": ["guatemala", "chimaltenango"]}
  ],
  "anotaciones": [
    {"t": 8.0, "hasta": 11.0, "tipo": "pulso", "sobre": ["guatemala"], "radio_m": 20000}
  ],
  "marcas": [
    {"t": 6.1, "hasta": 11.0, "lugar": "los-amates", "texto": "Los Amates, Izabal", "sub": "Epicentro"},
    {"t": 20.0, "hasta": 26.0, "lugar": "guatemala", "texto": "Ciudad de Guatemala", "sub": "A 25 km", "separada_de": "motagua"}
  ],
  "capa": {
    "titulares": [{"t": 0.0, "hasta": 5.2, "kicker": "4 DE FEBRERO DE 1976", "texto": "La madrugada del terremoto"}],
    "cifras": [{"t": 7.3, "hasta": 11.0, "valor": "7.5", "rotulo": "de magnitud", "fuente": "USGS"}],
    "palabras": [{"text": "A", "start": 0.12, "end": 0.20}],
    "progreso": {"actos": [0.0, 12.4, 33.0]},
    "seguir": {"t": 22.0, "dur": 3.0},
    "pie": "Relieve: Mapzen Terrain Tiles · Fallas: GEM (CC BY-SA 4.0) · Lugares: © OpenStreetMap",
    "handle": "@DerekUrizar",
    "cierre": {"t": 40.1, "frase": "…", "redes": [{"nombre": "TikTok", "handle": "@derekurizargt"}]}
  }
}
```

## Campos

- **`estilo`**: uno del catálogo `design/sets3d/estilos.json` (`id`, `motor: three|blender`, `cuando` usarlo, y para
  cada uno sus colores y medidas). three.js: `color`, `noche`, `contorno`, `voxel`, `plano`. Blender: `arquitecto`,
  `diorama`, `papel` (fondo claro y capa 2D en tinta; necesitan Blender instalado para `cuadro`, `render` y `pieza`, no
  para `check`).
- **`paleta`**: una de `design/tokens.json → noche.paletas`; de ahí salen el fondo, el texto crema y **el acento**.
- **`protagonista`**: el `id` de la pieza que va en el acento. **Es lo único que se pinta con el acento de la paleta**:
  una falla que no es la protagonista se enciende en crema (el color `secundario` del estilo), y la capa 2D nunca usa
  el acento (los pines, los titulares y la palabra que suena van en crema). Si falta, es la primera pieza `falla`
  (con aviso). Puede ser una falla, la frontera, una ruta o unas luces.
- **`mundo.escala`**: `pais` (por defecto: el relieve de un territorio, en km), `ciudad` (un lugar real de pocos km,
  en metros) o `esquema` (un lugar genérico hecho por una receta, en metros). Lo que cambia con la escala, la unidad de la
  cámara y lo que se puede dibujar en cada una: § «Mundos: pais, ciudad y esquema».
- **`mundo.set`** (pais y ciudad): una carpeta de `design/sets3d/<set>/` de esa escala (geodatos ya bajados con
  `scripts/build_set3d.py`, con su fuente y licencia en `fuente.json`; el render no llama a la red). `exageracion`
  multiplica la altura del relieve (5 por defecto en pais; 1.5 en ciudad, donde los edificios guardan su altura real).
- **`mundo.lugares`**: puntos con `lon`, `lat` y `nombre`; los del set (`lugares.json`: las 22 cabeceras y los ≈ 300
  pueblos de OpenStreetMap, por id en minúsculas con guiones: `guatemala`, `los-amates`, `tecpan`…) se usan sin
  declararlos. Donde el contrato pide un lugar vale también `[lon, lat]`.
- **`mundo.capas`**: las capas del dibujo del terreno que se pueden apagar: `curvas` (curvas de nivel), `batimetria`
  (líneas del fondo del mar) y `reticula` (paralelos y meridianos cada medio grado); todas encendidas por defecto, una
  clave desconocida falla M3D1. Hoy las dibuja el estilo `plano` (motor three.js). **Con `plano` se pregunta siempre al
  usuario si quiere todas las capas o una versión limpia** (usuario, 2026-11-15: en la frontera recta con México las
  curvas de la sierra de Chiapas ensuciaban el cuadro; quedó `{"curvas": false, "batimetria": false}`).
- **`mundo.piezas`**: lo que hay sobre el mundo. Ninguna pieza lleva texto ni cifras: eso va en la capa. **Los tipos, sus
  parámetros (con tipo, rango y defecto), las escalas y los motores que los dibujan están en el catálogo**
  (`design/sets3d/vocabulario.json`; legible: `python3 scripts/maqueta3d.py catalogo`); un tipo que no está ahí es FALLA
  M3D2. Notas de los tipos de hoy:
  - `falla`: `trazos` (nombres del set, `fallas.json → nombres`) **o** `puntos: [[lon, lat], …]` (un trazo propio, p. ej.
    la traza publicada de una ruptura; se suaviza con una curva por los puntos, salvo `"suave": false`), o los dos. Se
    posa sobre el relieve. Los trazos se encadenan en una sola línea ordenada de oeste a este (o de sur a norte); el
    hueco entre dos trazos no se dibuja pero el frente de la ruptura lo cruza. Dormida es una línea tenue; un evento
    `ruptura` la enciende. **No es una grieta abierta ni un escalón:** es una línea encendida sobre el terreno, con su
    brillo en el suelo.
  - `luces`: un punto de luz por lugar; `lugares` es una lista o `"todos"` (los del set); `encendidas: false` las deja
    apagadas hasta un evento `encender`. El tamaño sale del `peso` del lugar.
  - `frontera`: el borde del país del set. Con **`vecinos: true`** dibuja también, más finos y tenues, los bordes y la
    costa de los países de alrededor (México, Belice, Honduras, El Salvador y Nicaragua en el set `guatemala`; salen de
    Natural Earth con `build_set3d.py <set> --capa frontera` y quedan en `frontera.json → vecinos`), para que se entienda
    dónde queda cada cosa. Los dos motores los dibujan; nunca van en el acento.
  - `ruta`: una línea de rayas entre `lugares` (≥ 2), posada sobre el relieve.
  - `ubicacion` (2026-12-09): dónde queda un lugar. Los 22 departamentos en gris, cada uno con su borde en la tinta de las
    líneas; `departamento` (GT01–GT22) y `tambien` (hasta 2 más) se encienden en el acento con un `mapear` accion
    `encender` (que aquí también los pinta) y los demás se atenúan. Es el dibujo de `mapadato` (la declara en `usa`) sin
    dato; publica cada departamento como lugar `<pieza>.gt01…gt22`. Capa `divisiones`: el pie nombra geoBoundaries.
- **`camara`**: claves ordenadas por `t`, la primera en `t = 0`. Cada clave: `mira` (id de lugar o `[lon, lat]`; en un
  esquema, `[x, y]` en metros; o algo que se MUEVE: `{"actor": id}` o un vehículo de un flujo `{"flujo": id, "n": k}` /
  `{"flujo": id, "carril": 2, "cerca": lugar, "t": s}`, con `desfase_m` (metros por delante, o `[adelante, izquierda]`): la
  cámara lo sigue, § «La cámara que sigue»), `cenital: true` (atajo de `elevacion: 89`), `dist_km` (del ojo al punto que mira; 15–1600) en un mundo `pais`, o **`dist_m`** en
  `ciudad` (40–9000 m) y `esquema` (15–5000 m): la unidad y el rango los fija la ficha del mundo (`camara`) y M3D3 los
  revisa, `azimut` (grados; 0 = el ojo al sur del punto, mirando al norte;
  positivo gira el ojo hacia el este: el ojo queda en `mira + d·(sen az, −cos az)` en (este, norte), con `d` la distancia
  en planta. Así, `azimut: 90` pone el ojo al este mirando al oeste, `−90` al oeste mirando al este y `180` al norte
  mirando al sur; para ver de frente algo que mira hacia el rumbo `r` de una pieza (0 = este, 90 = norte), `azimut = r + 90`: el ojo queda en `mira + d·(sen az, −cos az)`, del lado hacia donde mira la pieza), `elevacion` (grados sobre el horizonte; 8–89) y `fov` opcional (vertical, 50 por
  defecto; 20–75). El punto que mira está a la altura del relieve ahí (ya exagerada). Entre claves se interpola cada
  parámetro (también esa altura) con `e = -(cos(pi*u) - 1)/2`; antes de la primera y después de la última, la cámara
  queda en esa clave. La misma función vive en `video/maqueta/motor.js` y en `maqueta3d.py` (para proyectar pines y
  eventos en los gates). Una clave puede caer al final de una escena: solo cambia su `t`.
  **La cámara continua (m596, `oficio` ≥ 2):** las claves intermedias son **puntos de paso**: la cámara pasa por ellas
  sin frenar (cada parámetro, y el logaritmo de la distancia para que el acercamiento se reparta parejo, es una Hermite
  monótona: sin sobrepaso, pico ≤ 1.5 veces la media del vuelo). Sale y llega suave en la primera y la última clave, se
  **detiene** en la que lleve **`para: true`**, junto a lo que sigue a un móvil y donde un parámetro cambia de sentido;
  dos claves iguales seguidas siguen siendo un vuelo exactamente quieto. Un movimiento largo NO necesita claves cada
  1–2 s: con dos claves (o tres, si el camino dobla) basta; pon `para: true` donde la voz pide que el plano se asiente.
  `camaraEn` (motor.js) y `camara_en` (maqueta3d.py) repiten la cuenta (`curva_tg`) y `scripts/pruebas/maqueta_camara.py`
  exige el mismo número en ≥ 200 instantes; los gates, Blender, la placa, el encuadre y el contraste usan `camara_en`. Referencia: con `fov` 50, el
  país entero cabe en 9:16 desde `dist_km` ≈ 1000–1150 con `elevacion` ≈ 68; a 150–250 km se lee un valle.
- **`eventos`**: lo que pasa en el mundo, con `t` y `dur`. Un evento puede llevar `sfx` (id de
  `design/sfx/catalogo.json`): el motor no lo suena; `maqueta3d.py render` lo lista en `efectos.json` para la mezcla
  (también el `sfx` de un titular, una cifra, una marca, `seguir` o el `cierre`). **Un evento con `t ≤ 0.1` ya se ve en
  el cuadro 0**: el motor lo dibuja como si llevara un avance (ruptura ≈ 0.25 s: el destello de origen encendido y un
  primer tramo de línea; onda: el anillo ya abierto; deslizar y resaltar: ya a plena fuerza) y termina cuando dice el
  `maqueta.json`. Cuánto avance lleva cada tipo lo dice su ficha (`adelanto`). Los tipos y sus parámetros: el catálogo
  (`maqueta3d.py catalogo`). Notas de los de hoy:
  - `ruptura`: la falla `pieza` se enciende desde el punto del trazo más cercano a `desde`. O bien `hacia:
    este|oeste|norte|sur|ambos` con `km` (con `ambos`, `km` es el largo total: la mitad a cada lado), o bien
    **`km_oeste` y `km_este`** (o `km_norte` / `km_sur`): ruptura bilateral y asimétrica, **cada frente avanza a su
    ritmo y los dos llegan en `dur`**. Si el trazo es más corto que lo pedido, llega hasta el final del trazo y `check`
    lo avisa (no falla). Lo roto queda encendido hasta el final del video. Hasta 4 rupturas.
  - `onda`: un anillo de luz que crece hasta `radio_km` desde `centro` (un lugar) o desde una falla (`pieza`: el anillo
    sale de todo el trazo). Al pasar aviva las luces de los pueblos.
  - `deslizar`: flechas a los dos lados de la falla `pieza`, en sentidos opuestos: el corrimiento lateral. `en` (lugar;
    el centro del tramo; por defecto el medio del trazo), `km` (largo del tramo, 60) y **`sentido: "izquierdo"|"derecho"`**
    (por defecto `izquierdo`: el lado norte va al oeste y el sur al este). Opcionales: `periodo_km` (7) y `vel_km_s` (6)
    de las flechas.
  - `encender` / `apagar` / `parpadear`: luces de `lugares` (lista de lugares que estén en una pieza `luces`, o
    `"todos"`, que es el valor por defecto).
  - `resaltar`: un `lugar` (un núcleo brillante con halo y dos anillos que se abren, en crema y con tamaño en
    píxeles: se lee a tamaño de teléfono con el país entero en cuadro, mucho más fuerte que las luces de los pueblos)
    o una `pieza` (sube de brillo mientras dura; una falla todavía dormida engorda y aclara su línea).
- **`marcas`**: pines pegados al 3D: un punto en el ancla proyectada, una línea y una tarjeta con `texto` (y `sub`).
  Visibles de `t` a `hasta`. `alto` (px de la línea, 110) sirve para separar dos tarjetas que se pisan. La tarjeta no
  se sale de los márgenes y se desvanece sola antes de pisar el titular o la banda de abajo. **`separada_de`** (el id
  de una pieza que sea una línea: hoy `falla`, `ruta` o `frontera`, las que traen `tramos` en sus reglas): la marca dice que está LEJOS de esa pieza («A 25 km de la falla»), así que
  no puede dibujarse pegada a ella; con la cámara rasante las distancias se aplastan y M3D11 lo detiene.
- **`anotaciones`**: la capa 2D ATADA AL 3D (clase `anotacion` del catálogo: `pulso`, `medida`, `etiqueta`, `reloj`), cada
  una con `tipo`, `t`, `hasta` y sus parámetros; sus anclas son lugares o algo que se mueve (§ «Anotaciones»). Opcional.
- **`capa`**: el cuadro 2D, de la familia de `video/comun.css` (Noche: crema, Archivo condensado, JetBrains Mono).
  - `titulares`: `kicker` + `texto` (≤ 3 renglones), arriba a la izquierda bajo la barra, de `t` a `hasta`. Un titular
    con `t ≤ 0.1` está completo desde el cuadro 0 (sin animación de entrada); los demás entran animados. El del gancho de
    una parte de serie (desde el 2026-12-05) lleva `sello: {texto, nota, hasta}` en lugar del kicker: «PARTE N DE M» en el
    acento sobre una placa oscura (y desde la parte 2, por dónde empezar); se apaga en `hasta` y su hueco se queda mientras
    viva el titular (`maqueta_contraste.alto_kicker`). Lo pone `video3d.capa_serie`, no el guion.
  - `etiqueta` (serie): `{texto: "Parte N/M", t, hasta}`, chica al final de la barra (la barra se acorta) del fin del sello
    a la pantalla final.
  - `temario` (parte 1 de una serie, S3D8): `{t, hasta, parte, kicker, partes: [{n, titulo, t_on}]}`, la lista de las
    partes en la zona del titular sobre una placa; cada una se enciende en `t_on` (cuando la voz dice su ordinal). Nada
    más va en pantalla mientras está (el titular, la cifra y la marca que venían se cortan al entrar).
  - `cifras`: `valor` grande + `rotulo` + `fuente` (se pinta «Fuente: …»), abajo a la izquierda sobre los subtítulos.
    Una a la vez.
  - `palabras`: la voz palabra por palabra (`text`, `start`, `end`), para los subtítulos (trozos de ≤ 26 caracteres,
    como `/video`).
  - `progreso.actos`: los segundos en que empieza cada acto (el primero, 0): un tramo de la barra por acto.
  - `seguir`: el botón «Sígueme» a mitad (`t`, `dur` ≥ 2 s). En 9:16 no puede coincidir con un titular largo.
    `seguir` y `cierre` son obligatorios para `check` y `render`, pero `cuadro` dibuja una maqueta sin ellos (los
    ganchos candidatos son maquetas de una sola escena).
  - `pie` (las fuentes de los geodatos, ≤ 132 caracteres; obligatorio: OpenStreetMap y las demás licencias piden
    atribución) y `handle`: fijos todo el video. `aviso` («Maqueta · no a escala») es **opcional** (usuario,
    2026-11-14: no hace falta en todos los videos): si falta no se dibuja y el `handle` ocupa su lugar.
  - `cierre`: desde `t` (≥ 3 s antes del final) un velo del fondo cubre el mundo (que sigue vivo debajo), la `frase` se
    enciende palabra por palabra (con la voz, si las últimas `palabras` son la frase; si no, a ritmo parejo) y entra
    «Sígueme en» con las `redes` (`nombre` en TikTok, Instagram, Facebook, YouTube o X para su icono, y `handle`).
    Titulares, cifras y marcas terminan antes; los subtítulos se apagan en el cierre (la pantalla ya dice la frase).

## Formatos y zonas

El mismo `maqueta.json` sale en 9:16 (1080×1920) y en 4:5 (1080×1350). La cámara es la misma (mismo `fov` vertical:
el 4:5 ve más a los lados) y la capa se recoloca. Las medidas viven en `ZONAS` de `maqueta3d.py` (de ahí salen las
variables CSS de la capa y lo que miden los gates).

**El 3D ocupa todo el lienzo**, de borde a borde: el relieve del set cubre mucho más que el país (de México a Honduras
y el fondo de los dos mares, que se insinúa), fuera de la caja sigue un plano de mar hondo y a lo lejos todo se funde
con el fondo. Encima va un degradado del color del fondo que crece hacia abajo (subtítulos, aviso y pie conservan
contraste y el terreno se sigue adivinando debajo) y uno más corto arriba, bajo la barra y el titular. **El punto que
mira la cámara no cae en el centro geométrico del lienzo sino en el centro de la zona libre** (`centro_y`: entre un
titular de dos renglones y la banda de abajo), con un desplazamiento de lente que no cambia el plano; lo aplican igual
el motor y la proyección de los gates.

| | 9:16 | 4:5 |
|---|---|---|
| Columna de texto (x) | 85–876 (iconos de la app desde x 900, y ≥ 1070) | 85–995 |
| Barra de progreso · titular | y 222 · y 256 | y 56 · y 86 |
| Zona libre para marcas | bajo el titular (o y 300) hasta y 1282 | bajo el titular (o y 120) hasta y 1008 |
| Cifra (termina en) · aviso y handle | y 1270 · y 1300 | y 1000 · y 1026 |
| Subtítulos · pie | y 1400 · y 1574 (antes del texto de la app, y 1645) | y 1100 · y 1284 |
| Donde cae el punto que mira la cámara (`centro_y`) | y 880 (el centro del lienzo es 960) | y 650 (675) |

## Gates M3D (`maqueta3d.py check`, en 9:16 y 4:5)

| Gate | Qué revisa |
|---|---|
| M3D1 | Forma y versión; `estilo` del catálogo (de motor three o blender); `set` y `paleta` existen; el `set` es de la escala del mundo |
| M3D2 | Piezas, trazos, lugares, `protagonista` y `sfx` referenciados existen; cada evento con sus campos; el mundo, cada pieza y cada evento están en el catálogo, su motor dibuja el estilo y **su ficha incluye la escala del mundo** |
| M3D3 | Cámara: claves crecientes desde `t = 0`, la distancia en la unidad de la escala (`dist_km` en pais, `dist_m` en ciudad y esquema) y en su rango, parámetros en rango, velocidad tope por tramo (paneo ≤ 0.85 de la distancia por segundo, giro ≤ 45°/s, cabeceo ≤ 30°/s, zoom ≤ ×3 por segundo; el pico de la curva es π/2 veces la media; con la cámara continua de `oficio` ≥ 2, el pico de su curva, ≤ 1.5 veces la media: `velocidades_camara`); `para` es true o false y el ojo siempre por encima del suelo (más el despeje de su escala: 1.5 km, 6 m, 4 m) |
| M3D4 (anotaciones) | Cada anotación cabe en el video, lo que dice se alcanza a leer (sus reglas → `textos`) y, si está atada al 3D (reglas → `anclas`), al menos la mitad de sus anclas está en cuadro ≥ 80 % de su ventana; ninguna sigue en pantalla cuando entra el cierre (M3D5) |
| M3D4 | Cada marca cae dentro del cuadro, con su tarjeta bajo el titular vivo y su ancla sobre la banda de abajo, ≥ 80 % de su ventana, y dura lo que se tarda en leer (0.5 s + 0.3 s por palabra, mínimo 1.2 s); ≤ 3 marcas a la vez; dos tarjetas no se pisan |
| M3D5 | Titulares y cifras: tiempo de lectura; dos titulares no se pisan; una cifra a la vez; la cifra no tapa una marca viva (≤ 20 % del tiempo que comparten y, con `oficio` ≥ 2, **nada** en los 0.5 s en que la cifra entra: m606); nada sigue en pantalla cuando entra el cierre; `seguir` no cae sobre un titular. **El contraste (m611):** cada texto de la capa contra lo que el mundo le pone debajo, estimado sobre los datos (`scripts/maqueta_contraste.py`, «El contraste de la capa»): con `oficio` ≥ 2 FALLA la cifra, su rótulo o las palabras ya dichas del subtítulo que miden menos de 3:1; el titular, las palabras aún no dichas (2.6:1) y el pie solo avisan; con oficio 1, un aviso por formato |
| M3D6 | Cada evento cabe en la duración y su centro se ve en cámara ≥ 60 % de lo que dura (en una ruptura, sus frentes) |
| M3D7 | `pie`, `handle`, `seguir` y `cierre` presentes (`aviso` es opcional); el pie nombra las fuentes de las capas del set que se usan (`fuente.json → pie_claves`): las del mundo (`capas` de su ficha: el relieve), las de las piezas (`capas` de su ficha o un parámetro con `capa`) y los lugares si hay marcas. Un set de ciudad pide «Mapzen» y «OpenStreetMap» |
| M3D8 | Un estilo por mundo (ningún `estilo` por toma, pieza o evento; con tramos, `mundos.<id>.estilo`) |
| M3D9 | El gancho es un evento que se VE en el cuadro 0: hay un evento visible en la portada (los que traen `adelanto` en su ficha: hoy `ruptura`, `onda`, `deslizar`, `resaltar`) con `t ≤ 0.1` y su origen cae dentro del cuadro en `t = 0` (aviso si ningún titular empieza en `t ≤ 0.1`: la portada saldría sin titular) |
| M3D10 | Todo lo anterior se cumple en los dos formatos (9:16 y 4:5 encuadran distinto) |
| M3D12 | Un `esquema` no se lee como un lugar real: lleva `capa.aviso` con «Esquema» (en modo pieza sin capa lo pone la mesa que lo aloja: aviso), y ni sus lugares (id y nombre, los de la receta y los de `mundo.lugares`) ni el texto de sus marcas llevan el nombre de un lugar real de `design/sets3d/guatemala/lugares.json` |
| M3D13 | Tramos (un video con varios mundos, «Varios mundos: tramos»): `mundos` es {id: mundo} y no hay `mundo`; los tramos van seguidos de 0 a `duracion_s`, sin hueco ni encime, cada uno ≥ 2.5 s, en un mundo que existe; `transicion` es `corte`, `fundido`, `oscuro` o `acercamiento` (`fundido_s` 0.3–0.8, ≤ la mitad de cada tramo vecino); cámara, eventos, marcas y anotaciones viven dentro de su tramo (junto a un `acercamiento`, la cámara llega hasta medio fundido más allá del límite, m600); todo mundo se usa. **Los cruces (m613):** ninguna marca ni anotación sigue viva (ni entra) durante un `fundido` o un `acercamiento` (medio `fundido_s` a cada lado del límite, donde se ven los dos mundos a la vez), salvo que la misma esté en los dos tramos; ninguna cifra entra o sale dentro del fundido (sí puede cruzarlo entera): FALLA con `oficio` ≥ 2, AVISO en las maquetas anteriores; con `oficio` ≥ 2 `video3d.construir` ya las aparta solo medio fundido del límite (`maqueta_tramos.recortar_cruces`) si les queda su tiempo de lectura, así que el gate solo falla por lo que no cabe o por una maqueta escrita a mano; el arreglo es acortar su `hasta` (`video3d.py guion --check` y `tiempos` imprimen el `aplicar … --set dura=X` listo) o anclarla antes. Un `oscuro` antes del segundo 8 solo avisa |
| M3D20 | El rótulo y lo que señala. **Aviso:** la tarjeta de una marca no cubre más de la mitad del tiempo que comparten en pantalla al actor que la cámara sigue, al protagonista ni a un actor que está junto a su ancla (propone subir `alto` o anclarla a un lado). **Ancla visible (m610, fechado: FALLA con `oficio` ≥ 2, aviso antes; solo en un video):** el ancla de una marca no queda detrás de un cerro, de un edificio o de otra cosa más del 30 % de su ventana (el pin se dibujaría sobre lo que la tapa). El mismo rayo de M3D18: «Lo que se mira, se ve» |
| M3D11 | Separación: una marca con `separada_de` guarda ≥ 60 px en pantalla entre su ancla y el punto más cercano de esa pieza en ≥ 80 % de su ventana (en 9:16 y 4:5, o en el lienzo de la pieza). La falla dice cuántos px hubo y propone una cámara más cenital o más cercana |

Cada falla dice el gate, el formato, la pieza y cómo arreglarlo. Los avisos (no fallan): una ruptura que pide más
kilómetros de los que tiene el trazo, un `desde` lejos del trazo, un video sin `protagonista`, una portada sin titular.

La concordancia con la voz (cada toma, evento, marca y cifra nace en una frase que la voz dice; cada lugar que la voz
nombra tiene su marca o es el foco; cada número con respaldo) la revisa `video3d.py guion --check`, que es quien
conoce el guion.

## Modo pieza: la maqueta dentro del cuadro de otro flujo

/historia, /serie y /youtube-long pueden alojar una maqueta en su propio cuadro: ellos ponen el titular, los
subtítulos, la barra y el cierre; **la maqueta solo pone el mundo y sus pines**.

- **Lienzo libre** (`--lienzo ANCHOxALTO`; lados pares de 320 a 3840 px): 950x1040 para la mesa vertical, 1120x1080 y
  1920x1080 para el 16:9. El punto que mira la cámara cae en el centro del lienzo; mismo `fov` vertical.
- **Se dibuja** el mundo, las piezas, los eventos y las `marcas`. De `capa` todo es opcional (y `capa` puede faltar
  entera): `titulares`, `cifras`, `palabras`, `progreso`, `seguir`, `cierre`, `handle`, `aviso` y `pie` se dibujan solo
  si vienen (`pie` y `aviso`, abajo y pequeños). Sin degradados para el texto: el mundo llena el lienzo y los cuatro
  bordes se funden con el fondo del anfitrión, que es el fondo de la paleta (`noche.paletas.<paleta>.fondo`).
- **Gates:** M3D1–M3D4, M3D6, M3D8 y M3D11. Las marcas guardan 40 px con los bordes del lienzo (sin bandas de titular
  ni de pie). M3D5, M3D7, M3D9 y M3D10 no aplican: el cuadro es del anfitrión. La atribución de los geodatos la pone
  el anfitrión si la maqueta no trae `pie`.
- **Salida:** `ARCHIVO.mp4` (H.264 yuv420p, sin audio, del tamaño del lienzo, `duracion_s` ± 1 cuadro, un solo
  proceso) y, junto a él, `ARCHIVO.efectos.json` (`[[t, id], …]` de los `sfx` de eventos y marcas),
  `ARCHIVO.render.log` y `ARCHIVO_proyecto/`. ≈ 1.8 s de render por segundo de video en 950x1040. Con un estilo de
  Blender la forma y las salidas son las mismas (más `ARCHIVO.blender.log`); tarda lo que dice «Motor Blender».

## Comandos (`scripts/maqueta3d.py`; 0 ok · 1 gate o paso fallido · 2 uso incorrecto)

| Comando | Qué hace |
|---|---|
| `check MAQUETA [--formato 9:16\|4:5\|ambos]` | Gates M3D1–M3D11 (sin navegador; décimas de segundo) |
| `check MAQUETA --pieza --lienzo ANCHOxALTO` | Los gates del modo pieza en ese lienzo |
| `cuadro MAQUETA --pieza --lienzo ANCHOxALTO --t S … --salida DIR [--hoja]` | Cuadros sueltos del modo pieza (`DIR/pieza_<lienzo>_tSSS.SSS.png`) |
| `pieza MAQUETA --lienzo ANCHOxALTO --salida ARCHIVO.mp4 [--borrador]` | El mp4 del modo pieza y su `ARCHIVO.efectos.json`; exige sus gates en 0 salvo `--borrador` |
| `cuadro MAQUETA --t S [--t S …] --salida DIR [--formato F] [--hoja]` | PNG de cuadros sueltos (`DIR/<9x16\|4x5>_tSSS.SSS.png`) y `hoja_<formato>.jpg`; ≈ 4–7 s en total (con un estilo de Blender, ≈ 4–5 s un cuadro y ≈ 9–11 s seis: la placa a resolución completa y con las muestras del render, más la capa 2D). No exige pasar los gates ni traer `seguir` y `cierre`: sirve para ver ganchos candidatos |
| `proyecto MAQUETA --dir DIR [--formato F]` | El proyecto de HyperFrames en `DIR/<9x16\|4x5>/proyecto/` (con un estilo de Blender, solo la capa 2D: la placa `assets/placa.mp4` la pone `render`) |
| `render MAQUETA --dir DIR [--formato F] [--borrador]` | Exige `check` en 0 (salvo `--borrador`: un candidato para mirar, nunca para entregar); `DIR/<9x16\|4x5>/video.mp4` (H.264 yuv420p, sin audio, `duracion_s` ± 1 cuadro; HyperFrames (versión en `scripts/versiones.py`) con `--workers 1`) y `DIR/efectos.json` (`[[t, id], …]`); ≈ 1.8 s por segundo de video y formato con three.js; con un estilo de Blender, ver los tiempos de «Motor Blender» |
| `estilos` · `sets` | Los catálogos |
| `catalogo [--para sesion\|realizador\|critico] [--escala E] [--motor M]` | El vocabulario legible (≤ 1 página por escala): cada pieza, evento, objeto o mundo con para qué sirve, sus parámetros y un ejemplo. Lo imprimen `video3d.py digesto` y el digesto del plano de la mesa |
| `catalogo --registrar` · `catalogo --check` | Revisa las fichas y sus módulos y escribe `design/sets3d/vocabulario.json` (su único escritor); `--check` falla si el catálogo no está al día |
| `prueba [--dir DIR]` | Sobre `video/maqueta/fixture/maqueta.json`: check, negativos y positivos de gate (también el modo pieza en tres lienzos y los tres estilos de Blender), hoja y render en los dos formatos con three.js, y al final un caso corto del motor Blender (el fixture en `arquitecto`: check y un cuadro; se salta con un aviso si Blender no está) |
| `prueba --blender-render ESTILO [--formato F]` | Solo el render completo del fixture en un estilo de Blender (minutos) |

Los geodatos: `python3 scripts/build_set3d.py guatemala [--check] [--capa relieve|fallas|frontera|lugares]`
(descargas en caché en `sesiones/_descargas/sets3d/`).

## Cómo está hecho el motor (`video/maqueta/`)

- `maqueta3d.py` **resuelve** el `maqueta.json` (lugares → km, cadenas de falla, alturas, tiempos del cierre, colores
  del estilo y de la paleta, zona del formato) y se lo entrega al motor en `assets/datos.js`: la geometría vive en un
  solo sitio y el motor solo dibuja.
- `motor.js` (three.js 0.187, `design/vendor/`) es el NÚCLEO: el fondo y el plano exterior, las cintas con ancho en
  píxeles, las superficies de mundo (`malla`, `tonos`, `sombra`), la cámara del contrato y el registro del vocabulario.
  **No sabe de relieves**: el suelo es un MUNDO (`mundos/<escala>.js`; el relieve nacional con su shader de una rama por
  estilo y las columnas de `voxel` es `mundos/pais.js`, movido sin cambiar un píxel). Las piezas y los eventos son
  **módulos** (`piezas/`, `eventos/`, `objetos/`, `anotaciones/`) que se registran solos; el proyecto copia solo los que usa la maqueta
  (`assets/modulos/`) y la plantilla los carga antes del núcleo. `capa.js` + `capa.css`: la capa 2D. `plantilla.html`:
  la composición.
- Todo es función pura del tiempo que pide HyperFrames (evento `hf-seek`): sin reloj, sin azar, sin red. El mismo
  cuadro sale byte a byte igual en dos cargas distintas.
- Ningún color escrito en el motor ni en la capa: salen de `design/sets3d/estilos.json` (con `@acento`, `@texto`,
  `@fondo3`… de la paleta) y entran como uniformes y variables CSS.

### La capa de texto con oficio 2 (m604–m607, 2026-12-01)

Todo lo de este apartado cambia cómo se ve un video, así que rige **solo si `maqueta.oficio` ≥ 2** (los TRABAJOS preparados
desde el 2026-12-02; una maqueta sin la clave se dibuja como siempre y los fixtures no cambian ni un píxel). El interruptor
vive en tres sitios y cualquier cambio futuro de la capa usa el mismo: en `capa.js`, `OF2` (de `MAQUETA.oficio`), que
además pone la clase **`oficio-2` en `<html>`**; en `capa.css`, reglas que empiezan por `.oficio-2`; y en
`estilos.json`, el bloque **`capa.oficio`** = `{"2": {clave: valor}}`, que pisa esas claves de la capa del estilo solo desde
ese oficio (`maqueta3d.capa_de(estilo, oficio)`; nunca se cambia la clave suelta: la leen los videos entregados).

- **Contraste en mundos claros (m604; ajustado por la medida de m611).** Los estilos de mundo claro con tinta crema
  (`dia`, `color`, `contorno`, `voxel`) llevan `capa.oficio.2 = {sub_no: 0.66, cifra_respaldo: 0.45}` (el `sub_no` nació
  en .58; la medida lo subió a .66, el de los estilos de Blender) y `plano` (que también dibuja grises medios) solo
  `sub_no: 0.55`. `color` y `contorno`, cuyas piezas más claras (edificios de papel, calzadas crema) dejaban las palabras
  ya dichas del subtítulo por debajo de 3:1, suben además el degradado: `sombra_op` .9 y .85 (de .75; `capa_num` del
  maqueta resuelto ya sale de `capa_de`, así que con oficio 1 siguen en .75). `sub_no` sube las palabras aún no dichas del subtítulo (`--subs-no`; antes .38: «en la ciudad.» casi
  no se leía sobre el pasto o el pavimento). `cifra_respaldo` (`--cifra-respaldo`) pone detrás de la cifra una placa del
  color de `--sombra` con esa opacidad, ceñida a su texto (`.oficio-2 .cifra::before`, con el `radio` del estilo): un
  «66» crema sobre pavimento beige no se leía. Para que la placa (y la zona ocupada de m606) no salga más ancha que lo
  que se lee, `capa.js` **ciñe la caja de la cifra a su texto** al medir (un bloque cuyo rótulo dobla renglón ocupa todo
  su ancho máximo aunque sus renglones sean más cortos). `noche` y los tres de Blender (tinta oscura, `sub_no` .66 de siempre) no
  llevan placa. Las dos variables viajan en `:root` y en cada ventana de `tinta_ventanas` (un video con tramos de
  estilos distintos: la placa aparece sobre el mundo de día y se quita sobre el de noche).
- **Un rótulo se recoloca antes de apagarse (m605).** Antes, la tarjeta de una marca que rozaba el titular bajaba de
  opacidad en una rampa de 40 px (y el ancla que caía en la banda de abajo, en 60 px): con la cámara quieta quedaba a
  medio alfa, ilegible. Con oficio 2: **el tallo se acorta** (hasta 18 px, o el suyo si era menor) para que la tarjeta
  quede bajo el titular; solo si ni así cabe se apaga, **del todo**, en 6 px de avance (dentro del margen de 14 px que el
  titular ya guardaba), y lo mismo el ancla que entra en la banda de abajo. La zona del titular **se anticipa**: pesa de 0 a 1 en
  los 0.2 s anteriores a que el titular entre y se suelta en los 0.2 s siguientes a su salida, así que la tarjeta ya
  se apartó (o se apagó, en 0.2 s) cuando el texto llega.
- **La cifra viva es zona ocupada (m606).** La caja de la cifra (medida en el navegador), con 28 px de aire, cuenta como
  el titular: la tarjeta de una marca —y la píldora de una `etiqueta`, vía `A.esquivar`, que `capa.js` solo expone con
  oficio 2— **se corre a su derecha** sin soltar el tallo (el ancla queda a ≥ 18 px de su borde) ni salirse del margen
  (junto a la columna de iconos del 9:16 casi nunca hay sitio); lo que así no libra **sube**: queda encima de la cifra,
  con el tallo más largo a su lado. Se apaga, antes de tocarla, solo lo que ni así cabe: el rótulo cuyo tallo cruzaría
  la caja (el ancla no está a su derecha) y el que tiene el punto debajo de la cifra (6 px dentro de su caja). El margen
  derecho de las tarjetas junto a los iconos se angosta de a poco (40 px), no de golpe. También se anticipa
  0.2 s. En un video con tramos las marcas viven en el tramo y la cifra en la capa global: con oficio 2 el tramo lleva
  sus cifras y, grabado en una pasada (m575, lo normal: «El render de los tramos»), las dibuja él mismo; por el camino
  de dos pasadas (`MAQUETA_CAPA_APARTE=1`) las lleva **solo para medirlas** y `capa.js` deja ahí titulares y cifras en opacidad 0 (`MAQUETA.solo_mundo`; el
  `visibility: hidden` del clip no basta, HyperFrames lo reescribe: en los videos con oficio 1 el titular de un tramo se
  dibuja dos veces, en el tramo y en la capa, uno sobre otro; con oficio 2, una). El gate **M3D5** se endurece a la par
  (arriba).
- **Sin viudas en el rótulo de la cifra (m607):** `text-wrap: balance`, como el titular.
- **Seek puro y sin saltos.** Nada se acumula entre cuadros: la posición en `t` sale de `t` (las ventanas de titulares y
  cifras se conocen de antemano) y de la proyección de ese cuadro. Frente al tiempo, todo cambia en rampas de 0.2 s;
  frente a la geometría (la cámara acerca el ancla a una zona), píxel a píxel. El límite que queda: lo que se apaga
  porque la CÁMARA lo lleva a donde no cabe lo hace en 6 px de avance, no en un tiempo fijo (con la cámara quieta
  justo en esa franja se vería a medias; la franja era de 40–60 px). Sin estado no hay otra: el motor solo proyecta el
  cuadro que se pide.
- Pruebas: `scripts/pruebas/maqueta_capa_oficio.py` (corre `capa.js` con node y un DOM de mentira: oficio 1 = la cuenta
  de siempre; oficio 2 = recolocar, apagar, anticipar, continuidad y seek puro).
- **Ancla visible (m610).** El pin de una marca cuyo ancla queda detrás de un cerro, de un edificio o de otra cosa se
  apaga en esos tramos de su ventana (`tapada`, que mide `maqueta3d.py` con el rayo de M3D20 y viaja en la marca) y
  vuelve cuando el ancla se ve, con la misma rampa de 0.2 s. Detalle en «Lo que se mira, se ve».

### El contraste de la capa (m611, 2026-12-01; `scripts/maqueta_contraste.py`, dentro de M3D5)

La capa crema sobre un mundo claro no se leía (cocinar-leña: el «66» sobre el pavimento beige; debajo-de-la-calle: «30
metros de hondo y 20» apagado sobre el gris del corte) y ningún gate lo medía. Ahora `check` estima, **sobre los datos y sin
mirar un píxel**, la razón de contraste de WCAG (luminancia relativa) de cada texto contra su fondo efectivo, cada medio
segundo de su ventana, en 9:16 y 4:5. `python3 scripts/maqueta_contraste.py medir <maqueta.json>` da la tabla (un renglón
por texto y tramo: mínimo, mediana, sobre qué) antes de sacar un cuadro; `--json`, las muestras.

**Cómo se estima el fondo.** (1) La caja del texto sale de la zona del formato y de las medidas de `capa.css`
(`cajas_cifra`, `caja_titular`, `caja_subs`, `caja_pie`). (2) Una rejilla de 6 × 3 puntos de la caja se proyecta al mundo
con la cámara de ese instante: cada punto cae en una **cosa** con volumen (`maqueta_escena.cosas` y su rectángulo en
pantalla), en el **suelo** (el relieve teñido por altura y el mar en un mapa; el suelo de la receta —pavimento, campo,
arena— o el plano exterior en un esquema) o en el **cielo** (el degradado de fondo). El tono de cada superficie es el del
estilo: `tonos()` es el espejo de `TONOS` de `motor.js` y de la tinta del relieve de `mundos/pais.js`, con la hora
(`cfg.tinte`), la luz del cielo y la bruma. (3) Cuenta el cuantil 0.8 más adverso: el tono más parecido a la tinta que
ocupa al menos una quinta parte de la caja. (4) Encima se compone, en sRGB, lo que la capa pone en medio: la viñeta, los
degradados `.sombra` con su `sombra_op` a esa altura, el velo del cierre, la placa `cifra_respaldo` (oficio 2) y la parte
del halo (`text-shadow`) que de verdad oscurece el borde de la letra (medida en cuadros con y sin texto, en el anillo de
2 a 8 px: cifra .30, rótulo .17, subtítulo .16, titular .40). (5) La tinta es `ink` del estilo de ESE mundo (con tramos,
la de la ventana de tinta); las palabras no dichas, a `sub_no`; el pie, al 80 %.

**Una pieza no dice de qué color se pinta** (mezcla los tonos del estilo a su gusto). Bajo una caja que cae sobre cosas con
volumen se supone el tono adverso del estilo, **`capa.cosas_luz`** de `estilos.json`: una luminancia relativa, el percentil
90 de lo que de verdad hubo bajo los textos en 643 cuadros sin texto de los 31 videos entregados (noche .16 · plano .20 ·
voxel .65 · dia .68 · contorno .76 · color .85; a otra hora del mundo se multiplica por su tinte y por la altura de su
sol). Un estilo de three nuevo lleva el suyo (la prueba lo exige); sin él se supone casi blanco. Es el **caso peor
razonable**, no el píxel: sobre unas casas oscuras la cifra se lee y la medida, con oficio 1, la da igual por mala.

**Qué falla y qué avisa** (`TEXTOS`). FALLA (solo con `oficio` ≥ 2; gate fechado): la **cifra** y su **rótulo** con ≥ 30 %
de su ventana bajo 3:1, y las **palabras ya dichas** del subtítulo con una racha de ≥ 1.5 s bajo 3:1. AVISO (uno por
formato, con los tres peores): el **titular** (3:1), las **palabras aún no dichas** (2.6:1) y el **pie** (3:1). Con oficio 1
todo cabe en ese aviso y `check` conserva sus fallas (las 31 entregadas: las mismas de antes). La palabra que suena va
sobre su píldora (tinta sobre `ink`, ≥ 14:1 en todos los estilos; la prueba exige 4.5) y no depende del mundo. La
falla dice el texto, los segundos del video, sobre qué cae, cuánto mide y qué hacer: otra escena u otro encuadre para la
cifra, otra hora del mundo, o el respaldo del estilo.

**Calibración** (2026-12-01). Los umbrales se fijaron mirando 24 recortes de cuadros con texto (12 que la medida daba
por ilegibles y 12 por buenos, de 13 videos) y los dos casos conocidos con oficio 1 y 2, y cotejando el modelo con los
píxeles de 643 cuadros sin texto de los 31 videos entregados (el p80 adverso de la misma caja, con la misma placa y el
mismo halo):

| Estilo | cifra, oficio 1 → 2 | subtítulo dicho, 1 → 2 | no dicho, 1 → 2 | modelo y píxeles de acuerdo, oficio 1 → 2 (cifra · dicho · no dicho) |
|---|---|---|---|---|
| noche | 13.4 (sin placa) | 15.7 | 3.3 | 100 % · 100 % · 96 % |
| plano | 6.3 (sin placa) | 9.4 | 2.7 → 4.0 | 100 % · 100 % · 60 % → 100 % |
| dia | 2.6 → 5.9 | 4.0 | 1.7 → 2.5 | 32 % → 100 % · 99 % · 96 % → 47 % |
| color | 4.1 → 7.8 | 4.6 → 5.3 | 1.8 → 3.2 | 93 % → 100 % · 98 % → 100 % · 100 % → 95 % |
| contorno | 2.8 → 6.3 | 3.2 → 3.5 | 1.5 → 2.3 | 56 % → 100 % · 58 % → 97 % · 100 % → 87 % |
| voxel | 2.9 → 6.3 | 4.4 | 1.8 → 2.7 | 83 % → 100 % · 100 % · 100 % |
| Blender (tinta oscura) | 10–15 | 10–13 | 4.4–5.2 | (sin cuadros de calibración: Cycles) |

Las razones son la mediana del modelo. Donde no hay acuerdo el modelo casi siempre es **pesimista** (en `dia`, 116 de
179 cifras con oficio 1 y 126 de 261 subtítulos no dichos con oficio 2: supone bajo la caja la pieza más clara del
estilo); optimista, 5 de 179 y 12 de 261. Con oficio 2 ninguna cifra ni rótulo queda bajo 3:1, ni en el modelo ni en los
píxeles; del subtítulo dicho, 2 de 643 cajas en el modelo y 2 en los píxeles.

Lo que se vio: por debajo de 3:1 una cifra o un rótulo crema se lee mal o no se lee («44» sobre techos blancos y «66»
sobre el pavimento 2.5, «30» sobre la calzada de `contorno` 2.3, «5.06 metros» sobre edificios de papel 2.0, «7.1»
sobre el mar claro 2.9) y con la placa del oficio 2 todos pasan de 5.5 y se leen de sobra; una cifra a 3.1 («menos de
500» sobre el mapa de `color`) se lee justa y de 4.3 para arriba, bien. Las palabras dichas entre 2.7 y 3.0 se leen con
esfuerzo. Las no dichas del caso de la calle miden 2.4 con oficio 1 (mal) y 3.5 con oficio 2 (bien), de ahí el 2.6. Los dos
casos conocidos salen mal con oficio 1 y bien con oficio 2 (la prueba lo fija): las cifras de cocinar-leña, de 2.4–2.6 a
5.5–5.8. Dos de los 12 «buenos» no lo eran (el «44» de pobreza sobre su plaza y el «600» de Mitch sobre la mancha de
lluvia): son lo que la medida no ve.

**Lo que la medida no ve** (por eso es M3D5 con arreglo «mira el cuadro», y la regla 3C14 del crítico sigue): una pieza
que pinta el suelo o el mapa de claro sin volumen (la plaza de un `pueblo` de personas, una explanada, la mancha de un
`mapadato`, las nubes de un `ciclon`, las celdas de `coberturaceldas`: ahí el modelo es optimista), las líneas finas, las
sombras arrojadas, los textos de las anotaciones y la tarjeta de una marca bajo una cifra (eso es «tapa la marca»). En
`dia` y `contorno`, sobre las piezas más claras, las palabras aún no dichas siguen en ≈ 2.1:1 con oficio 2 (aviso): para
llevarlas a 2.6 haría falta `sombra_op` 1 (se probó: oscurece media pantalla de un mundo de día; no se aplicó).

Espejos que la prueba vigila (`scripts/pruebas/maqueta_contraste.py`): los modos de `ESTILOS` y el bloque `TONOS` de
`motor.js` (`TONOS_HUELLA`: si cambia, la prueba pide actualizar `tonos()`), los degradados `.sombra` y la opacidad del
pie de `capa.css`, y el `sub_no` por defecto.

## Añadir vocabulario

El vocabulario (lo que la maqueta sabe dibujar) es un **catálogo de módulos**, como la biblioteca de animaciones de la
escena `explica`: el motor, los gates y la orquestación leen el mismo catálogo y nadie mantiene listas a mano.

**Una entrada son hasta tres archivos con el mismo nombre (`<tipo>`, minúsculas, sin tildes ni guiones):**

| Archivo | Qué es |
|---|---|
| `video/maqueta/<clase>/<tipo>.js` | El MÓDULO de motor.js (`<clase>`: `piezas`, `eventos`, `objetos`, `anotaciones`, `mundos`; las anotaciones las corre capa.js) |
| `video/maqueta/<clase>/<tipo>.json` | La FICHA: lo que el catálogo, el validador y la orquestación saben del tipo |
| `scripts/maqueta_tipos/<tipo>.py` | Opcional: las REGLAS que no caben en la ficha (resolver, topes, dónde pasa para los gates) |

**El módulo** se registra solo (es un script clásico; la plantilla lo carga antes de `motor.js`) y no importa nada:
todo le llega en `ctx`.

```js
(function (MAQ) {
  MAQ.EVENTOS.onda = {                 // MAQ.PIEZAS · MAQ.EVENTOS · MAQ.OBJETOS · MAQ.MUNDOS
    orden: 60,                         // orden de armado (los de hoy: 10–72); empate: piezas antes que eventos, luego por tipo
    armar(ctx, lista) { return estado; },          // una vez: `lista` = las piezas (o eventos) de este tipo, en orden
    inicio(t, estado, ctx) {},                     // cada cuadro, antes de los eventos (deja el estado en reposo)
    aplicar(t, e, ctx, estado) {},                 // SOLO eventos: cada evento, en el orden del maqueta.json
    en(t, estado, ctx) {},                         // cada cuadro, después de todos los eventos
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
```

Todo es opcional salvo `aplicar` en un evento. Un cuadro es: cámara → `inicio` de todos → `aplicar` de cada evento →
`en` de todos → render → capa 2D. **Seek puro**: lo que se ve en `t` se calcula de `t` (nada de acumular entre cuadros,
ni `Math.random`, ni reloj: `ctx.hash(i, k)` da el azar fijo). Sin colores escritos (`ctx.COL` y `ctx.lin`), sin red.

`ctx` (lo que comparte el núcleo): `THREE`, `M` (el maqueta.json resuelto: sus piezas YA resueltas están en
`ctx.M.piezas`, no en `ctx.M.mundo.piezas`; `ctx.M.eventos`, `ctx.M.oficio`, `ctx.M.duracion_s`. Una pieza no busca su
evento en `ctx.M.eventos`: obedece a su fase; m770, m831), `W`, `H`, `COL`, `CFG` (el estilo),
`ES` (`aditivo`, `cubos`), `EXAG`, `scene`, `renderer`, `camera`, `lin`, `clamp`, `suave`, `hash`; el MUNDO (§ «Mundos»):
`escala`, `unidad_m`, `metros(v)`, `caja`, `altura(x, y)`, `V3(x, y, lev)`, `geo(lon, lat)` (= `km`), `caminos`,
`camino(nombre)`, `enCamino(nombre, s)`, `lugares`, `puntoEnS`, `distCadena`, `proyectar(x, y, z)`; superficies de mundo:
`malla` (`nueva`, `banda`, `poligono`, `geometria`, `material`, `poner`), `tonos`, `sombra(nx, ny, nz)`; líneas:
`cinta(pts, color, ancho_px, alfa, orden, {raya, oculta})`, `pegar(polilínea, paso_km, lev)`, `geoCinta`, `VERT_CINTA`,
`registrarCinta(mat, ancho_px)` (una cinta con su propio fragmentShader sobre `VERT_CINTA`: el núcleo le ajusta el ancho a la
distancia como a las suyas; no se copia la fórmula), `linea(id, cinta)` (una línea que «resaltar» aviva por el id de su
pieza); el suelo que se VE en un mundo pais (la malla toma una celda de cada dos; en voxel, columnas): `sueloVisto(x, y)`
(sin el relieve de pieza: donde se posan conos y lagos) y `superficieVista(base)` (esa superficie sobre otra altura, p. ej.
`ctx.altura`: ríos, carreteras, lagos); la superficie (el shader del relieve):
`superficie` (sus uniformes: `uCad`, `cPieza`, `uBrillo`, `uOnda`…), `uRuptura`, `uComun()`, `GLSL_COMUN`,
`GLSL_RUPTURA`, `NR`, `NC`, `NO`; lo que publican otros módulos: `fallas`, `idxFalla(id)`, `fallas3d`, `luces` (cada
una con `pieza`, el índice, y `pieza_id`, el id de su pieza: un evento filtra por `pieza_id`); y
lo que se mueve (Fase 2): `tray` (evaluar una trayectoria T/S suavizada: `tray.nueva(T, S)`, `tray.suave(r, h, t)` → [s, v]),
`moviles` (id → (t, n) → {x, y, dx, dy, v, vis}: lo registran actor y flujo), `ancla(A, t)` (un ancla resuelta → dónde está),
`flota(tipo, n, {tamano, lev, luces, color, orden})` (n objetos de un tipo en una malla instanciada: `poner(i, x, y, dx, dy, k,
freno)` y `listo()`), `tonos.bien|medio|mal` y `tonos.vehiculos`;
`cuadro` = `{t, k, pxKm, dist, dist_km, brillo, elementos, ondas, rupturas}` (lo de este cuadro: `brillo[id]` y
`elementos[id] = [{i, k}]` los pone `resaltar`, `ondas` las pone `onda`). Lo propio del relieve nacional (`superficie`,
`uRuptura`, `GLSL_RUPTURA`, `NR`, `NC`, `NO`) lo publica el mundo `pais`: una pieza que lo usa es de escala pais.

**`voxel` de cerca (m390).** El bloque de `voxel` mide 6 × 6 celdas del relieve (≈ 4.3 km) solo donde la cámara se queda
lejos; donde baja, cada bloque se parte en columnas de 3, 2 o 1 celdas (`voxelLado(bi, bj)` en `motor.js`: a menos de
120, 60 o 30 km de distancia de cámara, en un radio de 2.5 distancias de lo que mira, muestreando la cámara cada 0.5 s).
La misma función arma las columnas (`mundos/pais.js`) y el suelo que se ve (`superficieVista`), y un lago va plano, al
nivel del tope que más pisa (`piezas/lagos.js`): un lago o un cauce chico ya no quedan partidos por dos escalones.

**`contorno` de cerca (m391).** En los mundos `ciudad` y `esquema`, `cfg.tinta` (`{px, fuerza, arista}` en
`estilos.json`) enciende el paso de tinta de `motor.js` (`pasarTinta`): la escena se pinta otra vez a un mapa de
profundidad y un filtro dibuja, en el color `linea`, la silueta y las aristas de todo lo que escribe profundidad, sin que
cada pieza traiga sus líneas (1/z es lineal en una cara plana: solo quedan saltos y quiebres); lejos de lo que mira la
cámara la línea se apaga. Un estilo sin `cfg.tinta` no cambia. `contorno` no tiene `horas` (M3D1): es siempre de día.

**Lo que el núcleo suma para los constructores (2026-11-18; todo opcional, lo de antes no cambia sin ello).**
- *Caminos con altura* (m372/m378): una cadena puede traer un quinto valor por punto, `[x, y, s, salto, z]`: la altura
  sobre el suelo del mundo (`ctx.suelo`), en unidades de la escena. La leen `flujo`, `actor` (sus vehículos suben a un
  tablero y cabecean con la rampa), `pegar` y la cámara que sigue a un móvil. `ctx.enCamino` devuelve también `z` (null sin
  ella); `ctx.zEnS(cad, s)`, `ctx.alturaEnCamino(nombre, s)` y `ctx.posarEnCamino(nombre, s, h)` → `{z, sub}`.
  `flota.poner(i, x, y, dx, dy, k, freno, vel, {z, sub, lev})`: la altura y la pendiente de ESE objeto, o metros de más.
  `trebol` publica así sus carriles y ramales.
- *Geometría* (m377): `malla.pared(acc, pts, lev0, lev1, color, {grosor, lado, paso})` (bordillos, separadores, barandas;
  `pts` [[x, y, z?]]) y `malla.caja(acc, x, y, largo, ancho, lev0, lev1, rumbo, color, {z, colorTapa})`.
- *Material* (`malla.material`): `sombra` (cuánto oscurece la sombra real sobre él; m379; también `ctx.sombraK(mat, k)`),
  `textura` y `juntas` (manchas, grano y losas fijos en el mundo; m265), `lejos` (contraste a lo lejos), `grupos: N` con
  `malla.marcarGrupo(acc, desde, g)`, `malla.hundir(mat, g, unidades)` y `malla.apagar(mat, g, 0–1)` (m306).
- *Zonas* (`{x, y, r}`, `{poligono}` o `{franja: [x0, y0, …], r, caja?}`, lo que queda a ≤ r de una polilínea;
  `ctx.enZona`, en Python `_mundo.en_zona`): una pieza publica su huella en `_recorte` (su resolver) y `calles` no
  dibuja dentro (`ctx.recortes`; m379); `arboladotraficoosm` tampoco pone nada dentro de la de una pieza que va antes
  (`_mundo.recortes(X)`; el trébol con `recorte_vias` publica una franja por vía, 2026-12-08); un evento retira lo que se
  mueve de una pieza con `ctx.ocultar(pieza, zona, k)` (la flota creada con `{pieza: id}`: actor, flujo y las que lo
  pasen; m365).
- *Relieve de pieza* (m365): un campo con `hundir: true` resta (`_relieve.hundir(c)`; la malla pais lo dibuja: `ctx.hundido`)
  y uno con `solo_caminos: [nombres]` solo vale para lo que va por esos caminos (`_relieve.solo_caminos(c, nombres)`).
- *Lugares publicados con `lev`* (m298): `_lugares` acepta `lev` (unidades sobre el suelo): marcas, cámara y anclas lo suben.
- `ctx.firme(malla)`: el terremoto no la rompe (m353). `ctx.aristas(pos, {color, px})`: aristas de ancho en px (`contorno`
  las usa con `cfg.arista_px`; m352). `ctx.sueloVisto` sigue también la malla de una ciudad (`ctx.rejillaSuelo`).
- Mundo: `mundo.suelo: "liso"` (esquema: mesa lisa, sin textura, suelos de receta ni horizonte) y `mundo.mar: "hondo" |
  "transparente"` (pais: el fondo del mar baja con su batimetría; transparente, con una lámina de agua encima) (m298).
- Vocabulario: `linea` (una línea por sus puntos, sin semántica de falla; la dibuja `trazar` con `trazo: <id>` en los dos
  motores; m245), `cumbres.solo`, `actor.pose_desde`, `edificios.quitar`, `alud.casas` (m306), `trebol.recortar_calles`.

**Lo que el núcleo suma (2026-11-20; todo opcional).**
- *Firmas que no avisan si se equivocan* (m418): `ctx.suave(a, b, x)` es smoothstep de `x` entre los BORDES `a` y `b` (el
  valor va tercero: `suave(x)` da NaN sin aviso); `ctx.cuadro.pxKm` = los píxeles que mide UNA unidad de la escena vista a
  UNA unidad de distancia (`H / (2·tan(fov/2))`): algo de tamaño `s` a distancia `d` mide `s·pxKm/d` px (unidad: km en pais,
  m en ciudad y esquema).
- *Fases de una pieza* (m412): el canal oficial por el que un evento le dice a SU pieza en qué fase va es
  `ctx.cuadro.fases[pieza][nombre]` (0–1): el evento escribe con `ctx.fase(pieza, nombre, avance)` (guarda el mayor del
  cuadro) en `aplicar` o en su `en`, y la pieza lee `ctx.fase(pieza, nombre)` (0 si nadie escribió) en su `en`, que corre
  después si su `orden` es mayor. `sombrear` escribe ahí las de su `sombralluvia` (`entrar`, `subir`, `llover`, `bajar`,
  `secar`; `ctx.cuadro.sombrear` queda como nombre de antes).
- *La pose de una flota* (m404): `op.pose` es un nombre, un objeto `{nombre, …parámetros}` o una función `(i, t)` → nombre u
  objeto (`t` = el segundo del cuadro: una instancia camina y luego habla). El actor pasa parámetros con `pose_param`
  (`{periodo, fase, mochila: 1, mesa, alto, vara…}`, números; un 0 en `banco`, `papel`, `tronco`, `taza`, `saco` apaga ese
  accesorio que dibuja otra pieza; es `mezcla`: alguno tiene que ser > 0).
- *Persona* (m404/m418): poses `empujar_vara` (el balsero; `vara` = largo), `hachar` (con su trozo; `tronco: false`),
  `empujar` (`alto` de las manos), `hablar` y `gesticular`, `sentado_escribir` (`mesa`, hoja y lápiz; `banco: false`,
  `papel: false`); accesorio `mochila` en cualquier pose.
- *Recorte de suelo* (m405): una zona de `_recorte` con `suelo: true` tapa en un esquema los suelos de la receta (las
  parcelas de `campo`, el pavimento) con el suelo liso: la pieza pone su piso a ras en vez de subirlo para taparlas.
- Vocabulario: objeto `furgon` (furgón o microbús de pasajeros con llantas que giran; m405); `pueblo` con `gente`
  `accion: "tu"`: aro en el suelo y la persona un 22 % más grande (m445); `aldeabarranca` publica `MAQ.ALDEA` (`geo`, sus
  constantes y `piezas[id]` con el terreno armado, `W2` y sus flotas) y sus vecinos y vehículos van con `pieza` (un evento
  los retira con `ctx.ocultar`; m365).
- Geodatos (`build_set3d.py`): `--capa rios_extra` suma a `rios.json` los ríos de otro país con su `pais` (guatemala:
  Hondo, Belice y Sibún hasta 18.6 N; m416); `--capa niveles` marca en el `calles.json` de una ciudad los tramos `puente` y
  `nivel` de OSM (m375); set `norte` (Guatemala + México + el sur de EE. UU., ≈ 2.2 km por celda: relieve, fallas, frontera y
  lugares; m406).

**Lo que el núcleo suma (2026-11-30; todo opcional: una maqueta que no lo usa da el mismo cuadro).**
- `ctx.faseEscrita(pieza, nombre)` → ¿alguien escribió esa fase en este cuadro? (sin `nombre`: alguna). Para «la fase manda»: una fase escrita en 0 no es una que nadie escribió. Nadie lee `ctx.cuadro.fases[id]` con `in`.
- `ctx.reloj(pieza, nombre, s)` / `ctx.reloj(pieza, nombre)` y `ctx.relojEscrito(pieza, nombre)` (m525/m539): el canal oficial para los SEGUNDOS que un evento le da a su pieza (un tramo o un circuito en marcha; guarda el mayor del cuadro; leerlo da 0 si nadie escribió). Lo usan `procesaringenio` → `ingeniocorte` y `geotermizar` → `geotermica`.
- `ctx.publicarCasas(id, [{x, y, la, lb, rumbo, alto, grupo, …}])` → `ctx.casas[id]` (m502): las casas que una pieza publica (unidades de la escena; `rumbo` en radianes; lo demás pasa tal cual, p. ej. `partes: [{malla, desde, hasta}]`, sus vértices). Un evento las lee en vez de adivinarlas.
- `tipo` en lo que devuelve `ctx.moviles[id](t, n)` (m502): el objeto que es ese móvil; lo pone quien lo registra (`actor`, `flujo`).
- `ctx.campoEn(campo, x, y)`: la altura de UN campo de `MAQUETA.mundo.alturas` (null si no lo cubre).
- `flota.adjunto(i, partes, {desfase, giro, radio_m, sombra})` → `{mesh, poner(k, desfase, giro)}` (m456): partes de objeto (metros, ejes del objeto) colgadas de UNA instancia de una flota: van con ella (lugar, giro, escala, altura) y el núcleo les pone la sombra de contacto del estilo. `pueblo` lo publica como `MAQ.PUEBLO.piezas[id].adjunto(i, partes, op)` y `cocinas` cuelga así el cilindro de gas de su casa.
- `flota.tinte(i, color, k)` (m510): lleva el color de la instancia `i` (sus partes con `tinte`) hacia `color`; no acumula (se llama en cada cuadro).
- `est.rumbo_atras(m)` / `est.rumbo_atras(m, m2)` en `pose(t, i, ctx, est)` (m528): cuánto gira el camino `m` metros atrás del objeto (o la cuerda entre dos puntos), respecto de su rumbo; lo dan `actor` y `flujo` (`flota.poner(…, {atras})`); 0 si quien lo lleva no lo dice. `camioncana` dobla con él su segundo remolque cuando la pose lo pide (`pose_param: {dobla: 1}` en el actor; por defecto va rígido). `ctx.moviles[id].n`: cuántos móviles lleva esa pieza.
- `malla.marcarLuz(acc, desde, v)`, `malla.material({luz: true})` y `malla.encender(mat, k)` (m526): una parte de una malla compartida EMITE luz (la hora de la noche no la tiñe; el resplandor la toma). Sin `luz`, el shader y los atributos de siempre. `edificios` enciende así sus ventanas de noche.
- `ctx.relieveVisto(x, y)` y `ctx.rejillaRelieve` (m533): el suelo del mundo que se ve + el relieve de pieza EXACTO en el punto, y dónde hay relieve (`[{caja, nx, ny, hundir}]`; vacía = sin él). `llover` posa ahí su mojado cuando una pieza publica relieve.
- `ctx.hueco(pieza, {x, y, r} | {x, y, radios} | null)` y la zona `hueco: true` de `_recorte` (m522): el recorte REAL del suelo de un esquema o una ciudad (el mundo lo descarta dentro: `ctx.huecoSuelo()`); la pieza da su silueta de cada cuadro (48 radios desde el este hacia el norte; null = cerrado). Hasta 4 por mundo. Lo usa la boca de `socavon` (ya sin tapón de profundidad).
- `ctx.camposAnimados`, `ctx.hundidoEn(x, y)` y `ctx.corteRelieve()` (m472): los cortes animados del relieve (§ «El relieve de pieza»).
- `MAQ.ACUIFEROCORTE.piezas[id]` (el estado de una `acuiferocorte`: `E`, `POZOS`, `EDIF`, `techo(u, v)`, `nivelBase(t)`, `kP(t)`, `zN(t, u, v)`…; lo leen `abatir` e `infiltrar`), `MAQ.PALACIONACIONAL` (las medidas del palacio; las lee `palaciokmcero`) y `MAQ.FOSAVALLE.piezas[id]` (`modo`, `cara(s, r, lev)`, `rw()`; lo lee `recargar`).

**Uniformes reservados.** `uComun()` trae `cFondo`, `cFondo2`, `uRes`, `uGrano`, `uNiebla`, `uHora`, `uT` (el segundo
del cuadro: no hace falta uno propio) y los de la sombra (`tSombra`, `uSombraM`, `uSombraK`, `uLuzW`, `uSombraTx`,
`uSombraTxW`, `uVolumen`), y `GLSL_COMUN` ya los declara. Un material que esparce `...ctx.uComun()` y declara uno de esos
nombres lo pisa sin aviso (un `uRes` propio rompe el ancho de las cintas): `maqueta_modulo.py check` lo rechaza (lee la
lista de `motor.js`).

**Lo que un módulo publica para otro del mismo tema** va en `MAQ` con un nombre propio, nunca copiado: `MAQ.FALDA`
(`alto(u, v, ph)`, `fase`, sus constantes) lo publica `piezas/faldavolcan.js` y lo usa `eventos/alud.js`.

**La ficha** (`<tipo>.json`):

```json
{"tipo": "onda", "clase": "evento",
 "cuando": "la sacudida que se propaga: un anillo que crece desde un lugar o desde toda una falla",
 "parametros": {
   "radio_km": {"tipo": "numero", "requerido": true, "rango": [1, 3000], "descripcion": "hasta dónde llega el anillo"},
   "centro": {"tipo": "lugar", "requerido": false, "descripcion": "de dónde sale (o `pieza`)"},
   "pieza": {"tipo": "pieza", "piezas": ["falla"], "requerido": false, "descripcion": "la falla de la que sale (o `centro`)"}},
 "escalas": ["pais"], "motores": ["three", "blender"], "adelanto": {"dur": 0.08},
 "ejemplo": {"t": 6.4, "dur": 2.8, "tipo": "onda", "pieza": "motagua", "radio_km": 140}}
```

- `clase`: `pieza` · `evento` · `objeto` · `mundo`. `cuando`: una línea, para qué historia sirve (es lo que lee quien elige).
- `parametros` (sin los comunes: `id`, `tipo` en una pieza; `tipo`, `t`, `dur`, `sfx` en un evento): cada uno con
  `tipo` (`numero`, `entero`, `texto`, `bool`, `lugar` (id o `[lon, lat]`), `lugares` (lista; con `"todos": true` vale
  también `"todos"`), `pieza` (id de una pieza; `piezas` restringe su tipo), `puntos` (`[[lon, lat], …]`), `lista`
  (de textos), `lista_objetos` (`[{campo: valor, …}, …]` con su esquema en `campos`: `{campo: {tipo, requerido,
  descripcion, …}}`, cada objeto validado como una ficha chica y sus lugares en km; sin anidar, m410)), `requerido`,
  `descripcion` y, si aplica, `rango`, `valores`, `defecto`, `min` (elementos de una lista) y `capa` (la capa de geodatos
  del set que usa: el pie tiene que nombrar su fuente, M3D7).
- `escalas`: `pais` · `ciudad` · `esquema`. `motores`: `three` · `blender` (un estilo cuyo motor no está aquí no puede
  usar el tipo: FALLA M3D2 «este estilo no dibuja <tipo>: usa un estilo de three.js»).
- `adelanto` (eventos): si se ve en la portada, cuánto avance lleva cuando empieza en `t ≤ 0.1` (`{"s": 0.25}` o
  `{"dur": 0.08}`); sin él, el tipo no sirve de gancho (M3D9). `usa` (opcional): otros tipos del catálogo que el módulo
  necesita en el proyecto (un objeto que una pieza dibuja).
- `ejemplo`: tal como va en el `maqueta.json`; se valida contra la propia ficha.

**Las reglas** (`scripts/maqueta_tipos/<tipo>.py`, todas opcionales; la referencia de cada función está en
`scripts/maqueta_tipos/__init__.py`): `resolver(o, X, que)` (lo que el tipo añade al maqueta.json resuelto; sin él, los
parámetros pasan tal cual con los lugares en km; lo que una pieza PUBLICA para las demás va en tres claves que no viajan
al motor con ella: `_caminos` ({nombre: cadena}: caminos que un actor o un flujo pueden seguir), `_lugares` ({id: {x, y,
nombre, peso}} en unidades de la escena: quedan como lugares del mundo con su id y siempre como «<id de la pieza>.<id>»;
uno del mismo id en `mundo.lugares` manda; sirve en esquema y en ciudad) y `_alturas` (su relieve, § «El relieve de
pieza»)); un lugar puede cambiar con el tiempo: `{tramos: [{desde_t, x, y}, …], nombre, peso}` vale el último tramo con
`desde_t ≤ t` de quien lo nombra (marca, clave, evento, anotación; antes del primero, el primero) y, con
`lev_tramos: true`, también su `lev`; `ctx.lugares` trae el primero, con `tramos` al lado (m443)); y `_cosas` (sus partes con volumen para M3D15–M3D16, con `maqueta_escena.cosas_pieza` y `agrupar`: lo pide una pieza
que se arma sobre un trazo, sin `x`/`y` ni `poligono`, como `bulevar1890` y `avenidareforma`; sin él la escena mide 0 %), `con_eventos(lista, eventos, X)` (las
piezas de su tipo con los eventos ya leídos: lo que se mueve, y los lugares que dependen de un evento, que DEVUELVE como
`{id de la pieza: {lugar: {x, y, nombre, peso} | {tramos, …}}}` y quedan publicados como los `_lugares`; nunca escribe en
`X.publicados`, m442), `cerrar(lista, X)` (reglas sobre todas las de su tipo: el tope de 4
rupturas, la simplificación de las fallas), y para los gates `tramos(pieza)` (es una línea: vale para `separada_de`,
M3D11), `centro(pieza, G)`, `puntos(evento, u, G)` (M3D6) y `origen(evento, G)` (M3D9).

**Lo que una pieza publica para sus eventos** (ola I, 2026-11-30: ningún evento copia la cuenta de su pieza). En su
`.js`, bajo `MAQ.<TIPO>`: sus constantes, sus funciones de geometría y `piezas[id]` con el estado de cada instancia
(`MAQ.ALDEA`, `MAQ.PUEBLO.piezas[id].estado(t)` → dónde está y de qué tono es cada casa, `MAQ.EDIFICIOSPERIODO`,
`MAQ.GEOTERMICA.rutas()`, `MAQ.TALUDCORTE`, `MAQ.CALLECORTE`, `MAQ.SOCAVON`, `MAQ.OBRA`, `MAQ.TABLERO`). Una ladera
publica además `MAQ.LADERAS[id]`, la interfaz común sobre la que baja `alud`. **La fase manda:** una pieza lee
`ctx.fase(id, nombre)` de modo que el evento decide (`f > 0 ? f : lo que diga su parámetro`; nunca `max`, que impide
cerrar), y nada suyo se mueve antes de que su evento llegue (A1, A2). El evento genérico `fase` (`{pieza, nombre, de,
a, dur}`) mueve cualquier fase sin escribir un evento nuevo. Un actor puede ir `junto_a` otro (`lado_m`); `persona`
tiene las poses `acostado` y `cuclillas`; `casacorte` es la casa de la saga del pueblo vista en corte (el humo bajo el
techo).

**El validador genérico** (`maqueta3d.validar_campos`) revisa cada pieza y cada evento contra su ficha (requerido,
tipo, rango, valores, mínimo, a qué pieza apunta) con la descripción del parámetro en el mensaje; lo que la ficha no
declara se avisa y se ignora. `lista_numeros` (m483) es una lista de números con `rango` por elemento y `min` de
elementos; un texto numérico («105») también vale.

**Cómo se prueba un módulo** (`maqueta_modulo.py check`; claves opcionales de la ficha): `base_prueba` = el fixture
sobre el que se arma su maqueta mínima (`"esquema_liso"`: un suelo liso, sin la autopista de `esquema_carretera`; m510)
y `camara_prueba: {mira, azimut, elevacion, dist}` = la cámara de su hoja (una pieza en corte o de frente no se lee con
azimut 0 y elevación 40; `mira` dice adónde mirar cuando la pieza no tiene `x`/`y` y el check no sabe dónde está, como
`volcanes`, y puede ser un lugar con nombre, también de los que publica la pieza: `"mira": "presa"` enseña la cortina de
un escenario grande en vez de su centro; m513, m561). El `ejemplo` tiene que verse SOLO: un evento que depende de otro (`acelerar` suelta lo que un `frenar`
detuvo) lleva un ejemplo que cambie algo sin él, y uno que actúa sobre una pieza la declara en `necesita`: el tipo
(«luces»: entra su ejemplo) o `{tipo, …}` con los parámetros que esa pieza lleva EN LA PRUEBA (las luces apagadas que
`encender` prende; el flujo sobre los carriles de la avenida que `cerrarcalle` cierra). Un evento que necesita que otro haya pasado antes lo declara en `prepara` (la lista de eventos
que van delante en su prueba: `cocinas` marca un barrio que solo existe tras un `gente` repartir). Un evento se compara
con y sin él en tres momentos (al 25 %, en el foco y al final) y cuenta el que más difiere. El check además: **ensaya en la carga** los cuadros de la hoja (la maqueta de prueba lleva
`_prueba`; un error del módulo al dibujar falla con su segundo y su mensaje, `MAQ_ERROR`, en vez de dejar la hoja vacía
y el check en ok; m512) y **compara el cuadro con y sin el módulo** (idénticos = «hoja vacía», FALLA; casi idénticos =
aviso; m453). El ambiente que un esquema se pone solo no tumba la maqueta si no cabe: avisa (m534).

**Pasos para una entrada nueva:**
1. Escribe `video/maqueta/<clase>/<tipo>.js` y su `<tipo>.json` (copia una parecida); si hace falta,
   `scripts/maqueta_tipos/<tipo>.py`.
2. `python3 scripts/maqueta3d.py catalogo --registrar`: revisa las fichas (completas, cada módulo con ficha y cada
   ficha con módulo, el módulo se registra, sin colores escritos, sin red ni azar, el ejemplo pasa su ficha) y escribe
   `design/sets3d/vocabulario.json`. Nadie más escribe ese archivo.
3. Un caso en un `maqueta.json` de prueba: `maqueta3d.py check` y `maqueta3d.py cuadro --t …` en 9:16 y 4:5.
4. `python3 scripts/pruebas/maqueta_registro.py` (el catálogo, el validador y el motor de cada tipo).

Atajo para los pasos 2 y 3 (lo usa el agente `maqueta-constructor`, que escribe las entradas nuevas cuando un video pide
algo que el catálogo no tiene): `python3 scripts/maqueta_modulo.py check <clase>/<tipo>` (lint más estricto, la ficha,
una maqueta mínima armada con el `ejemplo`, la **pureza** —el mismo segundo dibujado directo y tras recorrer otros da el
mismo cuadro—, el tiempo por cuadro y las hojas 9:16 y 4:5) y `registrar <clase>/<tipo>` (el check y luego `catalogo
--registrar --propio <tipo>`: lo que otra sesión dejó a medio hacer —un módulo sin ficha, una ficha sin módulo, unas
reglas sueltas— avisa y queda fuera en vez de bloquear el registro; y la ficha inválida de otro tipo o un `usa` ajeno
hacia algo a medias avisan también y ese tipo **conserva su entrada anterior** del catálogo (m466, m480, m511, m527).
Solo lo roto del módulo propio falla. `catalogo --check` y `--registrar` a secas siguen siendo estrictos).

Ninguna entrada nueva toca `motor.js`, `maqueta3d.py` ni otra entrada: el núcleo no conoce ningún tipo. El motor
Blender (`maqueta_blender.py`) no usa módulos: dibuja los tipos de hoy con sus propias ramas; una entrada nueva declara
`"motores": ["three"]` hasta que alguien la escriba ahí.

**Antes de escribir una entrada (m587).** `python3 scripts/maqueta_modulo.py similares "<lo que tiene que verse>" --clase X
--escala Y` da los 3 tipos del catálogo más parecidos (por su ficha: nombre, `cuando`, `contiene`, `animado`, parámetros;
TF-IDF en stdlib): el director los cita en el brief y el constructor reutiliza si uno sirve. `maqueta_modulo.py contrato
--clase pieza|evento|objeto` imprime la hoja del constructor: los trozos de esta guía que su clase necesita, sacados de
aquí (la lista vive en `CONTRATO` de `maqueta_modulo.py`; si un trozo cambia de comienzo, `contrato --check` y su prueba
fallan). Lo que se escribe aquí para los constructores va en uno de esos trozos o en la lista.

## Lo que se mueve, las líneas que se pintan y las anotaciones (Fases 2 y 3)

Para contar un MECANISMO (cómo se forma una cola, cómo viaja una señal, quién manda su ubicación): objetos que se mueven
por caminos, una línea que se pinta por tramos y lo que se dibuja encima. Todo en escala `ciudad` o `esquema` (metros) y
solo con el motor three. Caso de prueba que lo usa todo: `video/maqueta/fixture/trafico.json`; pruebas sin render:
`scripts/pruebas/maqueta_movimiento.py`.

**Objetos** (`video/maqueta/objetos/<tipo>.js`, clase `objeto`): `carro`, `bus`, `camion`, `moto`, `persona`, `casa`,
`arbol`, `torre`, `telefono`, `pin`. Low-poly con primitivas de three.js, en METROS reales (x adelante, y arriba, z a su
derecha); su ficha trae `medidas` (`largo_m`, `ancho_m`, `alto_m`: el largo separa los vehículos en la cola). El módulo da
`partes(ctx)` → `[{geo, color, tinte, luz}]` (las partes con `tinte` toman el color de la instancia, una de `variantes(ctx)`
por semilla; `luz` = brilla sola), y los vehículos `faros` y `pilotos` (puntos locales). No los recorre el núcleo: los dibuja
una pieza con `ctx.flota` (una `InstancedMesh` por tipo, con la luz del estilo en el shader porque el objeto gira; de noche,
faros cálidos con un cono tenue en el suelo y pilotos en el tono «mal» que se avivan al frenar). Colores: `ctx.tonos`
(`tonos.vehiculos`: carrocerías claras de noche, de tinta en los fondos claros), nunca escritos.

**Pieza `actor`**: un objeto que sigue un camino: `camino` (con nombre), `desde` + `hacia` (dos lugares), `puntos` o `lugar`
(quieto, mirando a `rumbo`). `claves` `[{t, s | lugar | vel_kmh}]`: con posición (`s`: metros desde el inicio del camino o
«40%»; `lugar`: su proyección) está ahí en t y entre dos claves va en línea recta en el tiempo; con `vel_kmh` sigue a esa
velocidad; tras la última, a su última velocidad, y se detiene al final del camino. El evento `mover` (`actor`, `a`: un
lugar) añade dos claves. Va orientado en la dirección del camino; el protagonista, en el acento.

**Pieza `flujo`** (el tráfico): `carriles` (caminos en el sentido de la marcha), `tipos` (`{"carro": 0.8, "bus": 0.1, …}`),
`densidad` (vehículos por km y carril), `vel_kmh`, `reaccion_s`, `suavizado_s`, `semilla`, `tamano`, `luces`. **El modelo**
(`scripts/maqueta_tipos/_movimiento.py`; lo calcula Python al resolver, una vez, y motor.js solo evalúa: así la cámara que
sigue, los gates y el dibujo ven lo mismo):
1. Cada vehículo tiene una trayectoria s(t) LINEAL POR TRAMOS (listas T y S). Lo que se dibuja es la media móvil de ±h s:
   `s̄(t) = (F(t+h) − F(t−h)) / 2h` con `F = ∫ s` (cuadrática por tramos): forma cerrada, sin pasos de simulación.
2. `libre_i(t)`: el vehículo solo en el campo de velocidades del carril, la base (que `acelerar` sin tramo cambia) y los
   TRAMOS `[a, b)` con su velocidad en el tiempo (`frenar` crea uno; `acelerar` sobre él lo suelta; cada cambio es una
   escalera de 6 escalones en `dur`). Se calcula por eventos: al cruzar un borde de tramo o al llegar un cambio de tiempo.
3. Newell (2002), que es LWR con diagrama triangular: `x_i(t) = min(libre_i(t), x_{i−1}(t − τ) − δ_i)`, del primero al
   último de cada carril (τ = `reaccion_s`; δ_i = los dos medios largos + 2 m). El mínimo de lineales por tramos es lineal por
   tramos.
4. La cola crece HACIA ATRÁS sola, a `w = δ/τ` (≈ 8 m/s con carros y τ = 0.8 s) mientras lleguen más vehículos de los que el
   tramo deja pasar, y se suelta desde adelante tras `acelerar`. Nadie atraviesa a nadie: `x_i ≤ x_{i−1}(t − τ) − δ ≤
   x_{i−1}(t) − δ`, y la media móvil (lineal y monótona) lo conserva.
5. El hueco inicial es ≥ δ + v·τ (si no, el de atrás saltaría en el arranque): la `densidad` tiene tope y M3D2 lo dice.
Un vehículo se ve mientras está sobre su carril (0 ≤ s ≤ largo); los de atrás arrancan fuera del mundo y entran por el borde.

**Eventos de lo que se mueve**: `frenar` (`flujo`, `en`: una posición sobre su primer carril, `longitud_m` hacia adelante,
`vel_kmh`, `carriles`; `dur` = lo que tardan en frenar), `acelerar` (lo mismo con `en` opcional: sin él, todo el flujo),
`aparecer` / `desaparecer` (`pieza`: un actor o un flujo; escriben `ctx.cuadro.vis[id]`, la escala 0–1, y van en el orden del
maqueta.json por t), `mover`. `frenar`, `acelerar` y `mover` no dibujan nada en motor.js: su efecto ya va en las trayectorias.

**La cámara que sigue**: `mira` acepta `{actor: id}` o un vehículo `{flujo: id, n}` / `{flujo, carril, cerca, t}` (el de ese
carril más cercano a `cerca` en el segundo `t`), con `desfase_m`. La clave resuelta lleva `sigue` (motor.js: `miraDe`) y, solo
en Python, `_pos` (t → x, y, alt; `camara_en`): entre claves se interpola igual que siempre, pero el punto de una clave que
sigue es dónde está el móvil en t (una clave fija da exactamente lo mismo que antes: los cuadros de las maquetas existentes son
idénticos byte a byte). `cenital: true` = `elevacion: 89`; con `azimut: 90` la vía este–oeste queda vertical en el 9:16.

**Pieza `trazo`** (generaliza `ruta` para ciudad y esquema): una línea brillante (núcleo + halo, que de noche suma luz) sobre
un camino, de `desde` a `hasta` (posiciones; al revés va en contra del camino), corrida `desplazar_m`, en `color` `bien` ·
`medio` · `mal` (verde, ámbar y rojo del estilo: `estilos.json → colores.bien|medio|mal`), `texto`, o `acento` solo si es el
protagonista. `trazar` la DIBUJA en `dur` (un trazo con algún trazar no se ve antes; con `adelanto`, sirve de gancho en el
cuadro 0) y `pintar` la PINTA POR TRAMOS: el color nuevo avanza como un frente de `desde` a `hasta` (de adelante hacia atrás:
la cola que crece) y se queda; el último pintado manda. `ruta` sigue igual.

**Anotaciones** (clase `anotacion`, `video/maqueta/anotaciones/<tipo>.js`, lista `anotaciones` del maqueta.json, con `t` y
`hasta`). *Arquitectura:* van en la CAPA 2D (texto nítido, crema, sin el acento) pero atadas al 3D: `maqueta3d.py` resuelve
sus anclas (lugar → `{x, y}`; algo que se mueve → `{movil, n, desfase, lev}`); el proyecto añade un clip `#anot` con una capa
SVG y una de texto; motor.js llama `window.__capa(t, proyectar, mundo)` y capa.js arma cada tipo la primera vez y le pasa `A`:
`A.ancla(ancla, t)` (dónde está en pantalla), `A.suelo(x, y, r_m)` (un círculo de r metros en el suelo, proyectado),
`A.svg(tag, clase)`, `A.div(clase, texto)`, `A.p`, `A.vida`, `A.Z`. Así una anotación nueva es un módulo más, como una pieza.
Sus reglas (`scripts/maqueta_tipos/<tipo>.py`) dicen `anclas(a)` y `textos(a, escala)` para M3D4 y el respaldo.
- `pulso`: anillos que se abren en el suelo sobre `sobre` (anclas; `{flujo, cerca, t, cuantos: k}` da k vehículos), `radio_m`,
  `periodo_s`, `anillos`.
- `medida`: un círculo de `radio_m` en el suelo alrededor de `en` (o una `regla` hacia adelante) con su rótulo («5 m»).
- `etiqueta`: una píldora que SIGUE a `sigue` («102 km/h»).
- `reloj`: una hora que corre de `de` a `a` entre `corre_desde` y `corre_hasta` (arriba, abajo o sobre un ancla).
**Cada número que muestran pasa por el respaldo de las cifras** (C3D5 en `video3d.py guion --check`, que ahora lee las
`anotaciones` de cada escena con su `dice`: `maqueta3d.textos_anotacion`; «5 m» se lee como 5 metros). Excepción: un `reloj`
`ilustrativo` sobre un ESQUEMA (no es un momento real; la voz no dice esa hora como dato).


## La escena viva (M3D15–M3D19; `scripts/maqueta_escena.py`)

Usuario, 2026-11-16: «cada escena debe tener bastantes detalles… que sea atractivo a la vista, esté bien explicado, se vea
real y similar a lo que sucede en la realidad, con animaciones». Todo tramo de un video en un mundo de cerca (`esquema` o
`ciudad`) es una **escena viva**, y eso se mide sobre los datos (nunca sobre píxeles). Los mapas (`pais`), el modo pieza
y los casos de prueba de un mundo no se miden: los gates corren cuando el maqueta.json trae `video: true` (lo pone
`video3d.py`).

**La ficha de cada pieza y objeto** declara lo que hace falta para medir (obligatorio; `catalogo --registrar` lo revisa):

| Campo | Qué dice |
|---|---|
| `nivel` | `objeto` (una cosa suelta), `escenario` (un lugar completo: finca, beneficio, tostaduría) o `fondo` (el tejido del mundo: calles, edificios genéricos, agua; no llena la escena) |
| `contiene` | Lo que muestra, en palabras («sacos de café verde», «gente que cata»); un escenario, ≥ 3. Cuenta para la variedad |
| `animado` | Qué se mueve solo (un texto), o `false` |
| `gente` | `true` si es o incluye personas que hacen algo |
| `distancia_m` | `[mín, máx]` a la que se lee |
| `caja_m` | `[largo, ancho, alto]`: cuánto cuadro ocupa (por defecto, sus `medidas`) |

**Gates** (una muestra cada 0.5 s del tramo; los umbrales están en `maqueta_escena.UMBRAL` y la vara aprobada los ajusta
en `referencias/diseno/vara3d.json`; los números de la tabla son los de partida):

**La vara** la fija un video que el usuario aprobó como referencia: `maqueta3d.py escena <su maqueta.json> --vara
<carpeta de entrega>` mide cada tramo de cerca en 9:16 y 4:5 y escribe `vara3d.json` con las medidas y los umbrales
nuevos. La regla mira el tramo más flojo de la referencia: ocupación = 70 % de su mediana (y baja de punto en punto hasta
que la referencia cumpla con 5 puntos de holgura), variedad = la suya menos 1 y la parte del tramo que cumple = la suya
menos 5 puntos (entre 70 y 90 %). La vara sube, nunca baja de los umbrales de partida; una prueba
(`scripts/pruebas/maqueta_escena.py`) exige que la referencia la siga pasando. **Vara vigente** (el café rehecho,
`videos3d/2026-11-15-cafe-huehuetenango-taza`, aprobado el 2026-11-16): cuadro lleno ≥ 46 %, ≥ 5 cosas distintas, en
≥ 77 % de las muestras de cada tramo de cerca.

| Gate | Qué exige en cada tramo de cerca |
|---|---|
| M3D15 · cuadro lleno | Las cajas de lo que no es fondo, proyectadas, cubren ≥ 35 % de la zona libre en ≥ 70 % de las muestras |
| M3D16 · variedad | En ≥ 70 % de las muestras se ven ≥ 4 cosas distintas (tipos y `contiene`; todo el fondo cuenta una) con un `escenario` o ≥ 6 objetos en cuadro |
| M3D17 · vida | En ≥ 70 % de las muestras algo en cuadro se mueve: un actor o un vehículo con velocidad, un tipo `animado` o un evento en curso |
| M3D18 · a su distancia y a la vista | Lo que la cámara mira no queda a más del doble de su `distancia_m` máxima más de la mitad del tramo (fuera de rango: aviso; **con `oficio` ≥ 2, ni una vez más: ×1**, m610) y **se ve** (m610, abajo: nada ajeno delante, ningún primer plano que no sea el sujeto, y lo que la cámara sigue no es un punto). La distancia es la de cada parte de `_cosas` (`distancia_m` en `cosas_pieza`) o la que la pieza resuelta trae en `_distancia_m`; si no, la de su ficha (m457: un pueblo de personas se lee a 20–90 m; uno de casas, hasta 260) |
| M3D19 · nada flota | Un actor levantado (`lev_m`) tiene debajo algo que lo sostiene |
| M3D21 · el borde del mundo | En ninguna muestra más de 60 % del cuadro cae, bajo el horizonte, fuera de la caja del mundo (el exterior vacío); desde 35 %, aviso. Medido sobre los 85 tramos de cerca entregados al 2026-11-30 (máximo 29 %). m519: la cámara terminó mirando un lugar sin suelo y nadie lo vio |

`python3 scripts/maqueta3d.py escena MAQUETA [--mundo ID] [--hoja --salida DIR]` imprime la medida de cada tramo (aunque el
maqueta no traiga `video`) y, con `--hoja`, 6 cuadros de cada mundo para mirarlo. Caso de prueba:
`video/maqueta/fixture/escena_viva.json`; pruebas: `scripts/pruebas/maqueta_escena.py`.

### Lo que se mira, se ve (m610, 2026-12-01)

La falta que más repetía el crítico 3D era 3C11 (37 veces en las críticas guardadas) y la encontraba a ojo: algo delante
de lo que se mira, el sujeto hecho un punto, un pin dibujado sobre el cerro que tapa su lugar. Ahora lo miden los gates,
**sobre los datos y con un mismo rayo** de la cámara al sujeto (`maqueta_escena.py`: `tapan`, `tapa`, `se_ve`, `anclas`;
umbrales en `VER`). Son gates **fechados**: FALLA con `oficio` ≥ 2 y AVISO en una maqueta anterior (los 31 videos
entregados pasan `check` con las mismas fallas; ganaron 22 avisos). Una muestra cada 0.5 s del tramo (el ancla, cada 0.25 s).

| Medida | Gate | Falla (oficio ≥ 2) si… |
|---|---|---|
| **Tapado** | M3D18 | lo que la cámara mira (el punto de `mira`, a media altura del cuerpo si es un lugar de una pieza entera) queda detrás de algo ajeno más de **1.5 s seguidos** |
| **Primer plano** | M3D18 | UNA cosa ajena, delante de lo que se mira (o un edificio del set o un árbol que lo contiene), llena **≥ 15 %** del cuadro —o de su zona libre— más de **2 s seguidos**. La parte se cuenta con una rejilla de 12 × 18 rayos contra la caja girada, no con el rectángulo que la encierra |
| **Tamaño** | M3D18 | lo que la cámara sigue, o el actor protagonista mientras está en cuadro, mide menos de **80 px** de lado mayor (una persona: **40 px** de alto) más de **2 s seguidos**. Los px son los de 9:16 (1920 de alto); en 4:5, en proporción (56 y 28) |
| Gente (solo aviso) | M3D18 | una persona puesta en el mundo (un actor con `gente`) pasa ≥ 30 % del tramo en cuadro y nunca llega a **30 px** de alto: es un punto |
| **Ancla visible** | M3D20 | el ancla de una marca queda tapada más del **30 %** de su ventana (en cualquier escala: en `pais`, por el relieve) |

**Qué tapa.** Solo lo que tiene un cuerpo que los datos conocen: los actores y las flotas (la caja de su objeto), las partes
que una pieza publica en `_cosas`, los edificios del set (la caja girada más chica que encierra su polígono; para saber si
un punto está «en» el edificio, el polígono), lo que publica la regla **`tapan(pz, um)`** de un tipo y, en `pais` y `ciudad`,
el relieve (16 puntos del rayo contra `suelo`). La pieza `ambiente` publica así sus copas, alcorques, pinos y ranchos
(`scripts/maqueta_tipos/ambiente.py → tapan`: cajas algo menores que lo que dibuja `ambiente.js`; no entran en `cosas`, así
que M3D15–M3D17 miden lo de siempre). **No tapa** la caja de la ficha de una pieza entera (`gruesa` en `cosas`: un lugar con
huecos; una grúa hace «alta» toda la estación), ni el suelo de un esquema (su relieve lo pone cada pieza y Python no lo
conoce entero), ni las palmeras, postes y lo bajo del ambiente.

**Qué es el sujeto (y por eso no tapa).** La pieza de la que es el lugar que se mira (`mira: "beneficio.patio"` → la pieza
`beneficio` y todas sus partes), la pieza entre cuyas partes cae el punto, la de la cosa de la historia que está en el punto
(la fila de volteos que la cámara recorre), la cosa que contiene el punto, lo que la cámara sigue y un actor a menos del
15 % de la distancia de la cámara (el criterio de M3D20). Una persona tampoco tapa un ancla (el pin de «Emergencia» sobre
quien espera en la puerta se lee bien).

**El mensaje** dice qué tapa a qué, desde qué segundo del tramo, cuánto, y trae `video3d.py encuadre <TRABAJO> --escena <N>
--ver <sujeto>` con el sujeto ya escrito; `guion --check --breve` le pone el TRABAJO, la escena y la clave. `encuadre
--medir` trae las mismas cuentas por escena («nada delante de lo que se mira», «primer plano que no es el sujeto», «tamaño
de …», «ancla de … a la vista») y el `tapado` de sus candidatas es este mismo rayo (más las cajas gruesas, solo para estimar).

**Calibración** (los 31 `videos3d/*/maqueta.json`: 91 tramos de cerca y 309 marcas, en 9:16 y 4:5; cada caso marcado se
confirmó mirando su cuadro):

| Medida | Umbral probado → tramos entregados que marcaría (videos) | Elegido |
|---|---|---|
| Primer plano, racha > 2 s | ≥ 12 %: 3 (acuífero, el-trébol, ingenio) · **≥ 15 %: 2** (el prisma de OSM de el-trébol e6, 21 % 4.5 s: el caso del crítico; el techo en primer plano de acuífero, tramo «pozo», 27.3–31.8 s: 27 %) · ≥ 20 %: 2 · ≥ 25 %: 1 · ≥ 30 %: 0 | 15 % |
| Tapado, racha | > 0.5 s … > 3 s: **0** en todos (con el sujeto bien definido, ningún entregado tapa lo que mira) | 1.5 s |
| Tamaño, racha > 2 s | persona < 30 px · cosa < 60: 1 (migrante) · **< 40 · < 80: 2** (embarazada e9: el carro a 200–230 m mide 67 px, el caso del crítico; migrante, tramo «camino», 55–60 s: el protagonista a 26 px) · < 50 · < 100: 2 | 40 · 80 |
| Gente que nunca se lee | < 20 px: 2 · **< 30 px: 5 tramos en 4 videos** (el-trébol 13–26 px, fuego 13 px, reforma 29 px, edificios 28 px) · < 40 px: 7 en 6 (también los vecinos ya arreglados de cocinar-leña, 31–36 px; antes del arreglo medían 14–17) | 30 px |
| Ancla tapada | > 0 %: **0 de 309 marcas** | 30 % |

Lo que la medida **no ve** (y sigue siendo del crítico): lo que una pieza monolítica tiene dentro (los pinos de
`lineatransmision` que tapaban el patio en chixoy e7, el árbol de `garitasur` en el-trébol e5, la reja de vigas del ingenio):
una pieza que quiera que sus árboles o sus muros cuenten los publica con `tapan` o en `_cosas`. Y el tamaño de lo que no es
un actor (las balsas de `orillabalsas`, los aisladores): eso lo dice su `distancia_m` (M3D18, ya sin margen con `oficio` 2).
Los casos de café (e3, e8) no se pudieron rehacer: su guion de antes no se guardó (se prueban con un caso sintético).

**En la imagen (solo `oficio` ≥ 2).** `escribir_proyecto` anota en cada marca los tramos de su ventana en que su ancla
queda tapada (`tapada: [[a, b], …]`, el mismo rayo) y `capa.js` **apaga el pin** ahí, con la rampa de 0.2 s de la capa con
oficio 2, en vez de dibujarlo sobre el cerro o el edificio (subirlo lo dejaría señalando el aire). Piloto:
`sesiones/_piloto_ancla/maqueta.json`. Pruebas: `scripts/pruebas/maqueta_se_ve.py`.

### El mismo plano y el cierre casi negro (m612, avisos de `video3d.py guion --check`)

- **C3D7 «el mismo plano».** C3D7 cuenta cada clave de cámara como algo nuevo; con la cámara de verdad
  (`maqueta_escena.planos_quietos`: respecto al primer cuadro de la ventana, Δdistancia < 15 %, Δazimut < 10°, Δelevación
  < 5° y lo que mira se corre < 15 % de la distancia), se avisa si pasan **≥ 5 s** con el mismo plano y sin que entre nada:
  ni un evento (mientras dura, algo se mueve), una marca, una anotación, una cifra o un titular. Calibración: con esos
  umbrales, 5 ventanas en 5 de los 31 entregados (biosfera 50.8–56.1 s, «siete segundos sin nada nuevo en el 3D» según su
  crítico; atitlán, reclamo, embarazada, ingenio); con 15°: 7; con 20 %/20°/6°: 8; con 25 %/25°/8°: 12. **Lo que no
  avisa, a propósito:** la cámara quieta mientras entran cosas (46 ventanas de ≥ 6 s en los 31: es la regla del usuario,
  «entra en pantalla lo que la voz nombra»), y por eso tampoco el cierre de chixoy de antes del arreglo (tres claves casi
  iguales, pero con una cifra y una marca en medio) ni los «cuadros 1–4» de volcanes; contar «≥ 3 claves seguidas con el
  mismo plano» los atrapa solo con umbrales de 25 %/25°, que marcan 28 ventanas en 18 de los 31.
- **C3D10 «el último cuadro casi negro».** La luminancia relativa esperada del último cuadro (`video3d.luz_del_cierre`:
  lo que el mundo pone bajo una rejilla del cuadro en el último instante —`maqueta_contraste.Mundo`, los tonos del estilo
  con su hora y su bruma— con la capa y el velo del cierre encima) por debajo de **1.2 %** (`CIERRE_NEGRO`). Es un aviso:
  el cierre lo elige el usuario. Calibración: < 0.8 %: 7 de 31 · **< 1.2 %: 9** (los ocho cierres en estilo `noche`, entre
  ellos carreteras-capital 0.6 % y fuego 0.7 %, y frontera-recta) · < 2 %: 11 · < 4 %: 17. avenida-reforma (4.5 %, estilo
  `dia`) no es casi negra: en su último cuadro se ven la calle, los árboles y la gente (se miró).

## La hora: amanecer, día, atardecer y noche (`mundo.hora`)

Usuario, 2026-11-16: «alternar entre día y noche si se debe». Un mundo de cerca puede ir a otra hora **sin cambiar de
estilo**: `"hora": "amanecer" | "dia" | "atardecer" | "noche"` en el mundo (con tramos, `mundos.<id>.hora`), sobre un
estilo que declare `horas` en `design/sets3d/estilos.json` (hoy, `dia`). Sin `hora`, es de día.

- **Qué cambia** (lo resuelve `maqueta3d.py` en la configuración del tramo): el cielo (`colores.fondo`, `fondo2`), de
  dónde viene la luz (`luz.azimut`, `luz.elevacion`), el **tinte** de todo lo que no emite luz (`tinte`, en lineal: el
  uniforme `uHora` de `GLSL_COMUN`, que aplica `niebla()` a cada superficie), las **luces encendidas** (`noche`) y las
  estrellas. Con el sol bajo, la sombra de contacto se alarga hacia donde no da la luz.
- **En un módulo:** `ctx.ES.noche` (o `ctx.noche`) = «las luces están encendidas» (el estilo `noche`, o la hora noche): úsalo
  para las ventanas, los faros y las pantallas (`luz` de una parte: lo que emite no se tiñe). `ES.modo === 1` queda solo
  para elegir la paleta del estilo `noche`. `ctx.hora` trae la hora y `ctx.luzDir` la dirección de la luz.
- **Gates:** una hora que el estilo no tiene es M3D1. En el guion, **C3D19**: una hora distinta de `dia` lleva
  `hora_razon` (eso pasa a esa hora, o marca el paso del tiempo), y un salto de hora entre escenas de cerca seguidas entra
  con `transicion: "oscuro"` o lleva `salto_hora` con la frase de la voz que lo dice.
- **El constructor mira las dos horas:** `maqueta_modulo.py check` dibuja además la hoja de «la otra hora»
  (`…/otra_hora/hoja_9x16.jpg`). A escala `pais` con un estilo de fondo oscuro (noche, plano) dibuja también la hoja en
  estilo `color` (`…/claro/hoja_9x16.jpg`, m411): una pieza para un video de día se revisa de día.

## Mundos ambientados, sombras reales y gente con oficio (2026-11-16)

**Un esquema nace vestido.**
- **`ambiente`** (pieza, `nivel: fondo`): vegetación, cercas, postes con cable, piedras, farolas (encendidas de noche),
  bancas, palmeras o jardineras según `ambiente: campo|ciudad|costa|plaza`, por semilla, sin pisar calles, agua, edificios
  ni las demás piezas. **Si el mundo no la trae, el resolver la añade sola** con el de su receta y pone en `evitar` las
  cajas de lo ya puesto; `"ambiente": false` en el mundo la quita.
- **`horizonte`** (parámetro del mundo esquema: `colinas`, `montanas`, `ciudad`, `mar`, `llano`; por defecto el de la
  receta): cerros o el resto de la ciudad **más allá** del mundo. Da profundidad y no mueve nada de lo puesto.
- **Cielo y suelo:** nubes que derivan de día (`cfg.nubes`), estrellas de noche, y el suelo con manchas y grano (no un color
  plano). El segundo del cuadro llega a todos los shaders en `uT` (`GLSL_COMUN`), y `ruido2()` da ruido suave.
- **Cámara de cerca:** en un esquema la distancia va de 6 m (antes 15) y el ojo puede bajar a 1.2 m del suelo; una clave
  puede mirar a una altura con **`mira_lev_m`** (la copa de un árbol, la pluma de una grúa, media ladera).
- **El relieve de pieza** (m250, m270; `scripts/maqueta_tipos/_relieve.py`): una pieza puede sumarle alturas al suelo del
  mundo y todo lo demás las pisa. Su resolver publica `_alturas`, una lista de campos en unidades de la escena:
  `RL.perfil(puntos [[x, y, z]…], ancho)` (la altura a lo largo de una línea: un camino, una rampa), `RL.plano(poligono, z)`
  (una plataforma) o `RL.malla(caja, nx, ny, f, poligono)` (cualquier otra forma, muestreada). Desde ahí `S.suelo(x, y)` en
  Python y `ctx.altura(x, y)` en el motor devuelven el suelo del mundo **más** el campo más alto que cubre el punto: un
  actor o un flujo en sus caminos sube con ellos, la gente queda de pie sobre la ladera, y la cámara (`mira`, `sigue`), las
  marcas, las anotaciones y los gates lo ven igual. Los objetos cuyo módulo dice `cabecea: true` (carro, camión, camión de
  sacos, bus, moto) van posados en sus dos ejes y se inclinan con la pendiente; `flota(…, {cabeceo: false})` lo quita. La
  pieza dueña del relieve usa `ctx.suelo(x, y)` (sin relieve) para no contarse dos veces o, posada sobre el de otra,
  `ctx.sueloBajo(id)(x, y)`. Las superficies del
  suelo (`malla.banda` y `malla.poligono`: suelos de la receta, calles, zonas, agua) y la pieza `ambiente` se quedan en el
  suelo del mundo: no se suben al relieve de otra pieza. Hoy lo publican
  `caminomontana` (su calzada: un `actor` o un `flujo` en «<id>.carril-1» / «<id>.carril-2»; `vehiculos: 0` y
  `camion: false` quitan los suyos) y `cafetal` (su ladera: ya no hace falta `lev_m` para pararse entre las hileras).
  **`mira_lev_m` se mide desde ese suelo** (en una maqueta anterior al relieve había que restarle la altura de la pieza).
- **El corte animado del relieve** (m472; solo mundo `pais`, hasta 4 por mundo): `RL.hundir(campo, fase="abrir")` marca un
  campo (malla o plano, z ≤ 0) que baja el suelo poco a poco con `ctx.fase(pieza, fase)` (la escribe un evento, o la pieza
  en su `inicio`). Es **solo visual**: `S.suelo`, `ctx.altura`, los caminos, las anclas y los gates no lo cuentan (nada medido
  cambia). Lo dibuja `mundos/pais.js`, y solo si hay campos animados (sin ellos no cambia ningún shader): una máscara por
  campo (la textura de su polígono) descarta la malla del país dentro de la huella mientras su fase > 0; un parche denso
  (≤ 0.2 km) baja `aHund × fase`; y una falda de tierra cierra la orilla. `ctx.corteRelieve()` dice si el mundo los dibuja
  (falso en `voxel` y fuera de pais: la pieza conserva su dibujo de antes) y `ctx.hundidoEn(x, y)` lo que bajan en el
  cuadro. Lo que otras piezas posan en la huella (ríos, lagos, caminos, luces) **no baja**: `RL.en_huella` lo cuenta y la
  pieza lo avisa en el check. Lo usa `fosavalle` (`frente: "hundido"`, por defecto: una cuña delante de la cara, de
  `frente_km` o de hondo / tan(elevación mínima de la cámara); `"ventana"` = el dibujo de antes), y `recargar` con `pieza`
  dibuja sobre esa cara con profundidad real. Caso de prueba: `video/maqueta/fixture/pais_corte.json`.
- **El relieve que el mundo dibuja** (m475): `RL.dibujar(campo)` marca un campo que el mundo `ciudad` dibuja (su suelo sube
  con él en un parche denso con talud). Sin la marca el campo solo se pisa y la pieza dibuja su propio piso (lo de siempre).
  Lo usa `palaciokmcero` con `podio: "terreno"` (por defecto `"muro"`).
- **El mapa también:** piezas `rios`, `lagos` y `carreteras` (escala `pais`, set `guatemala`; OpenStreetMap, ODbL: el pie
  dice «OpenStreetMap», M3D7). `nombres` elige cuáles; una segunda pieza con un solo nombre se puede `resaltar`.

**Sombras reales** (`cfg.sombras` del estilo, 0–1; hoy `dia` y sus horas, y con oficio 2 también `color`, `contorno`,
`voxel` y `plano`: «Luz, sombras y nitidez con oficio 2»; solo en mundos de cerca). Un mapa de profundidad
desde la luz (2048², ortográfico, centrado en lo que mira la cámara y alineado a su rejilla) que **todas** las superficies
leen en `niebla()` (`enSombra(pos)` en `GLSL_COMUN`): ningún módulo cambia. La normal de la cara sale de las derivadas, así
solo se oscurecen las caras que miran a la luz. Proyectan sombra las mallas opacas (ni líneas, ni puntos, ni lo
transparente; `userData.sinSombra` la quita). Es una función pura del cuadro. **Con `oficio` ≥ 3 (m659, m772, m713; 2026-12-10) lo que
una malla hunde (`malla.hundir`, `uHund` por grupo) también se hunde en el pase de sombras**: cada malla con grupos lleva un
gemelo de profundidad con sus mismos uniformes (`gemeloSombra`). Con oficio 1 y 2 el pase es el de siempre
(`scene.overrideMaterial`: lo hundido sigue proyectando la sombra entera, y los módulos de esos videos lo rodean con
una malla por casa o `sinSombra`); un módulo nuevo ya no necesita el rodeo. Con sombras reales, la de contacto baja de
fuerza. Costo medido (24 cuadros sueltos, cafetal y beneficio): ≈ +0.01 s por cuadro; en el render completo del
café (112 s, 9 tramos) el video entero tardó ≈ +20–40 % frente a la versión sin sombras (`flujo-video3d.md` → Costos).

**Luz con volumen** (`cfg.volumen`, con las sombras): el cielo aclara lo que mira hacia arriba y lo que mira al suelo
queda más oscuro (la misma normal por derivadas). **Resplandor** (`cfg.resplandor`; hoy la hora `noche` del estilo `dia`):
sobre la imagen ya dibujada se suma la escena a un cuarto de tamaño, cortada a lo más brillante y desenfocada; la imagen
de base no cambia y el cielo queda fuera. Pendiente (no hecho): dibujar a 2× y reducir, y más segmentos en los módulos
viejos (los nuevos siguen la vara del constructor).

### Luz, sombras y nitidez con oficio 2 (m597, m598, m602, m603; 2026-12-01)

Todo cambia la imagen, así que vive en el bloque **`cfg.oficio`** = `{"2": {clave: valor}}` de cada estilo en
`estilos.json`, que `maqueta3d.cfg_de(estilo, oficio)` funde sobre su `cfg` **solo** con `maqueta.oficio` ≥ 2 (un objeto se
funde: `tinta: {ss: 2}` conserva su `px`; `mundo.hora` sigue mandando encima). Una maqueta anterior recibe el cfg de siempre
y `motor.js` no hace nada nuevo sin su clave (fixtures idénticos, PSNR inf). Nada de esto toca el mapa (`pais`).

| Estilo | Con oficio 2 |
|---|---|
| `color`, `voxel` | `sombras` 0.35 (el pase de profundidad de siempre), `volumen` 0.2, `sombra_contacto` 0.16, `pie` 0.3, `hemi` 0.12 (`luz` arriba, `ambiente` abajo) |
| `contorno` | `sombras` 0.3, `sombra_contacto` 0.16, `pie` 0.25, `hemi` 0.08 (`caliente` / `mar`), `tinta.ss` 2 |
| `plano` | `sombras` 0.2 (leve: asienta las casas sobre la calle sin cambiar el plano) |
| `noche`, `dia`, Blender | igual (de noche la sombra no se lee y el resplandor ya trae su luz; `dia` ya tenía sombras y contacto: no se duplican) |

- **Sombras y contacto (m597).** Las máquinas, muros y árboles proyectan su sombra; los objetos de la flota y sus
  adjuntos llevan el disco de contacto de `dia` (`sombra_contacto`). **`pie`** (0–1): las caras verticales de
  `malla.pared` y `malla.caja` que nacen en su suelo se parten a 0.6 m y su borde de abajo se oscurece por color de vértice
  (sin pase extra; `caraPie`).
- **Luz de cielo (m603, `hemi = {k, arriba, abajo}`):** en `niebla()`, la cara que mira arriba toma el tinte del color
  `arriba` del estilo y la que mira al suelo el de `abajo`, con la luminancia normalizada (volumen, no otra paleta). Los
  colores van por su NOMBRE del estilo, nunca un hex. El contraste de la capa (M3D5) ya refleja `volumen` en el suelo; la
  luz de cielo no cambia la luminancia y las sombras solo oscurecen, así que `cosas_luz` no se movió.
- **Tinta suavizada (m598, `tinta.ss: 2`):** la profundidad de la tinta se pinta al doble de lado y la línea de cada píxel
  es el promedio de sus cuatro submuestras: se acaban los contornos escalonados y el punteado dentro de los árboles y las
  barandas. El vecino del filtro va a round(px) + ¼ de píxel: con una muestra por píxel el `px` 1.7 caía en el texel de
  2 px (una línea de ≈ 4 px) y al doble de lado caía a 1.5 px; el primer intento salió de la mitad de grosor y los objetos
  de `contorno` perdían casi todo su contorno (visto en el piloto del ingenio). No se supermuestrea el lienzo entero (`setPixelRatio`): los puntos, los anchos de línea, las estrellas y el grano
  están en píxeles y cambiarían de tamaño. El halo (`resplandor`) pinta su escena con MSAA ×4 con oficio 2.
- **El grano (m602): sigue fijo a la pantalla, medido.** Se probó atarlo al cuadro (el patrón cambia con `round(t·fps)`) y
  bajarlo fuera de `noche`, con 90 cuadros (3 s) y H.264 crf 18 (la entrega) y crf 28 (como recomprime una plataforma);
  «banda» = la corrida más larga de un mismo valor en columnas del cielo, en el crf 28:

  | Variante | dia (el-trebol, `desnivel`): crf 18 · crf 28 · banda | noche (debajo-de-la-calle, `colector`): crf 18 · crf 28 · banda |
  |---|---|---|
  | fijo (el de siempre: .012 / .022) | 2443 KB · 564 KB · 70 px | 3343 KB · 458 KB · 13 px |
  | atado al cuadro | 2228 KB · 545 KB · 94 px | 12420 KB · 341 KB · 31 px |
  | fijo, un tercio | 2125 KB · 562 KB · 84 px | 1500 KB · 354 KB · 42 px |
  | sin grano | 2007 KB · 593 KB · 83 px | 1095 KB · 406 KB · 90 px |

  Atado al cuadro, la recompresión se come el ruido que cambia y vuelven las bandas (y de noche la entrega pesa ×3.7);
  bajarlo da las mismas bandas que no tenerlo. El grano fijo es el único que tramó el degradado, y en la recompresión
  apenas cuesta. No se cambió nada.

Costo (ms por cuadro 9:16, `cuadro` de 61 cuadros menos 1, dos veces, con otros agentes en la máquina):

| Piloto (mundo, estilo) | oficio 1 | oficio 2 |
|---|---|---|
| ingenio-por-dentro (`ingenio`, contorno: sombras + tinta ss 2) | 138 | 157 (+14 %) |
| ingenio en color (`sesiones/_piloto_luz/ingenio-color`) | 460 | 452 (ruido) |
| el-trebol (`obra`, contorno, ciudad) | 116 | 118 (+2 %) |
| debajo-de-la-calle (`colector`, noche: halo con MSAA) | 380 | 387 (+2 %) |

Debajo de ≈ 20 %: todo encendido por defecto con oficio 2. Prueba: `scripts/pruebas/maqueta_luz_oficio.py`.

**Gente con oficio** (`motor.js → flota`):
- `pose(t, i, ctx, {vel, pose})`: `vel` (m/s) la pasan el actor y el tráfico (de pie no se camina); `pose` es el nombre que
  pidió quien puso el objeto: el actor con su parámetro **`pose`** (validado contra `poses` de la ficha del objeto) o una
  pieza con `ctx.flota(tipo, n, {pose: "rastrillar"})` (o `i → nombre`, o un objeto `{nombre, periodo, fase, …}` para que la
  pieza sincronice el ciclo con lo suyo o apague un accesorio: `persona` lo entiende).
- Cada grupo devuelve `[rx, ry, rz, dx, dy, dz, escala, brillo]`: `escala` 0 lo oculta (un accesorio que solo sale en una
  pose) y `brillo` multiplica lo que emite (una vitrina que titila); `pose._brillo` vale para todo el objeto.
- `ctx.flota(tipo, n, {adjuntos: [{geo, color, grupo, luz}]})`: partes de más atadas a un grupo (la herramienta en la mano).
- Partes con `tinte2` y `variantes2(ctx)`: un segundo color por instancia (el toldo aparte de la fachada).
- `persona` trae las poses con nombre (`de_pie`, `caminar`, `cosechar`, `rastrillar`, `cargar`, `sorber`, `sentado`,
  `atender`) con sus accesorios; `cosechador` y `cliente` siguen existiendo para los videos ya entregados.

**Lo que rodea** (2026-11-16): `cuadro` dibuja el cruce de un fundido como lo deja el render (los dos tramos mezclados;
en `oscuro`, el que sale apagándose o el que entra encendiéndose); `render` tiene límite de tiempo (`limite_render`,
`MAQUETA_RENDER_LIMITE_S`); `maqueta_modulo.py check` revisa la sintaxis del módulo (`node --check`) y conserva la maqueta
de prueba guardada en su carpeta; `capas_usadas()` dice qué capas usa un mundo (el gate M3D7 y el pie salen de ahí).

## Objetos articulados, estilo `dia` y M3D14 (usuario, 2026-11-16: «más detalle y dinamismo»)

- **Objeto articulado** (`video/maqueta/objetos/<tipo>.js`): las partes con `grupo` se mueven solas con el tiempo. El
  objeto declara `grupos: {brazo_d: {pivote: [x, y, z]}, …}` (metros, ejes del objeto: x adelante, y arriba, z a su
  derecha) y `pose(t, i, ctx, {vel})` → `{brazo_d: [rx, ry, rz, dx?, dy?, dz?, escala?], …}` (`vel`: m/s de quien lo lleva, lo pasa el actor; null si no se sabe) (radianes alrededor del pivote, metros de
  desplazamiento y una escala desde el pivote: 0 = el grupo no se ve), **función pura de t** (desfasa cada instancia con `i` o `ctx.hash(i)`: el actor suma a `i` una semilla
  sacada de su id, así dos cosechadores no se mueven en sincronía). Un grupo con `padre: "torso"` gira encima del giro de su
  padre (el brazo sigue al torso, el codo al brazo). La flota (`motor.js → flota`)
  hace una InstancedMesh por grupo con la misma matriz de la instancia y el giro del grupo encima. Así: una persona que
  cosecha (el brazo sube a la rama y baja al canasto), que camina (piernas), una grúa que sube un contenedor, el tambor
  de una tostadora que gira. Lo que el objeto no anima queda rígido, como siempre.
- **Estilo `dia`** (three.js): la escena de cerca a la luz del día, con el cielo en el fondo (`fondo` arriba, `fondo2` en
  el horizonte), el sol del estilo, tonos de pasto, tierra, muros claros y teja, y **sombra de contacto** bajo cada objeto
  de una flota (`cfg.sombra_contacto`, cualquier estilo puede usarla). Para mundos chicos (una finca, un taller, un
  muelle); el mapa del país puede seguir en otro estilo (estilo por mundo).
- **M3D14 · lo que la cámara sigue no se traba**: si la cámara va tras un actor (`mira: {actor: …}`) y ese actor, que se
  venía moviendo, se queda quieto más de 1.5 s con la cámara encima, falla (el barco que se detiene en medio del mar
  porque su `mover` termina antes que el tramo). Arreglo: alargar el `mover` (o las `claves`) hasta que la cámara lo suelte.

### Los objetos más usados con oficio (m601, 2026-12-01; solo con `oficio` ≥ 2)

Carro, bus, moto, árbol, persona y mujer son los objetos que más se ven y eran los más pobres. Con `maqueta.oficio` ≥ 2
(`M.oficio` en el módulo) cambian; con 1, la geometría y la pose son exactamente las de antes (los fixtures salen
idénticos). Lo que se mantiene: las **medidas exteriores** de la ficha (las leen M3D18 y la sombra de contacto), el origen
en el suelo al centro, el eje de avance en +x, los `faros`/`pilotos` de noche y todas las poses.

- **Formas por instancia.** Un objeto con `formas: [...]` declara cada forma como un **grupo sin padre** y su `pose` deja a
  escala 0 las que no son (la elegida no se toca): la forma sale de `ctx.hash(i, 601)` (instancia + semilla de la flota),
  fija en el tiempo. Carro: sedán (cofre, cabina de vidrio con el parabrisas inclinado, baúl), camioneta (cabina hasta
  atrás) y pickup (palangana abierta); comunes: llantas con aro claro, faros, pilotos, parachoques. Bus: urbano (frente
  plano, letrero de ruta, ventanas con parales, puerta) y camioneta extraurbana (nariz del motor, franja clara,
  parrilla del techo con bultos). Moto (con piloto de piernas, brazos y casco con visor): de calle, de reparto (caja
  atrás) y con pasajero. Árbol: redonda (copa de varios volúmenes), extendida (copa plana de sombrilla sobre ramas) y
  conífera, giradas y de 0.9 a 1.04 de su tamaño; la **palma** solo si la pieza la pide: `ctx.flota("arbol", n, {pose:
  "palma"})` (o el nombre de otra silueta, o una función `(i, t) → nombre`): una palma no sale al azar en una calle de
  tierra fría. Las cajas de `ambiente.py → tapan` no cambian: son de los árboles propios de `piezas/ambiente.js`.
- **Persona y mujer.** Estatura de 0.92 a 1.08 (escala del `cuerpo` desde los pies) **solo en las poses libres** (de_pie,
  caminar, hablar, gesticular, sorber: nada tiene que alcanzar un punto fijo); persona con tres siluetas (la camisa de
  siempre · gorra y complexión ancha · chumpa larga con mangas y el pelo con volumen; grupos `v_*` colgados del
  esqueleto), mujer con tres peinados (moño y trenza · suelto · cola) y una de cada tres con blusa y talle anchos (grupos
  `vm_*`). La ropa nueva lleva `tinte`/`tinte2`: en /pueblo-100 el color del evento sigue mandando. El sombrero de ala
  aparta la gorra; el delantal, la gabacha y el costal apartan la ropa ancha. Mujer y persona siguen siendo objetos
  distintos (la mujer no dibuja los `v_*`).
- **Lo que una pieza debe saber.** Con formas, la flota tiene **varias mallas**: `flota.mesh` es solo la de las partes
  comunes. Para subir un objeto a otra altura se usa `poner(…, {z})`, nunca `mesh.setMatrixAt` (así lo hace ahora
  `pasodesnivel.js` con oficio 2; con oficio 1, como antes). Quien lee `O.partes(ctx)` para armar su propia malla toma una
  sola forma: `partes.filter(p => !p.grupo || p.grupo === O.formas[0])` (`eventos/transformar.js`).
- **Costo:** `trafico` (fixture con oficio 2) de ≈ 425 a ≈ 460 ms por cuadro; el tramo de el-trebol, igual (≈ 1.65 s).
- **Blender** no dibuja objetos (las fichas son `motores: ["three"]`): nada que reconstruir.
- **Probar:** `maqueta_modulo.py check objetos/<tipo> --oficio 2` (y sin la bandera, la hoja de antes);
  `scripts/pruebas/maqueta_objetos_oficio.py` (node + three.js, sin render: oficio 1 idéntico, formas deterministas
  dentro de las medidas, estatura y siluetas, reglas de accesorios).

## Varios mundos: tramos (`scripts/maqueta_tramos.py`)

Usuario, 2026-11-15: **el orquestador usa cuantos mundos, eventos y escenas la historia necesite.** Una ruta o un proceso
pasa por varias escalas (la ladera de la finca en esquema → la ruta en el mapa del país → el muelle en esquema), y se
puede volver a un mundo ya visto. En el `maqueta.json`, en vez de `mundo`, `camara`, `eventos`, `marcas` y `anotaciones`:

```json
{"mundos": {"finca": {"escala": "esquema", "receta": "campo", "piezas": […], "protagonista": "cosecha"},
            "pais":  {"escala": "pais", "set": "guatemala", "piezas": […]}},
 "tramos": [{"id": "finca", "mundo": "finca", "desde": 0, "hasta": 9.2, "camara": […], "eventos": […], "marcas": […]},
            {"mundo": "pais", "desde": 9.2, "hasta": 31.5, "transicion": "fundido", "fundido_s": 0.6, "camara": […]}],
 "capa": {…la de siempre: una sola, continua…}}
```

- **Tiempos absolutos** del video en todo (como siempre). Cada tramo es la ventana `[desde, hasta)` de su mundo.
- **Transición** (en el tramo que entra): `corte`, `fundido` (las dos imágenes se cruzan; por defecto), `oscuro` (baja
  al oscuro y sube) o `acercamiento` (m600); `fundido_s` 0.3–0.8 s (0.5; 0.4 en un acercamiento). El cruce queda
  centrado en el límite: cada tramo se graba con medio fundido de más a cada lado y el video dura exactamente
  `duracion_s`. **Acercamiento** (del lugar al mapa y vuelta): un fundido corto (xfade `fade`) y la cámara de los dos
  tramos la pone `maqueta_tramos.acercamientos` (la llama `video3d.construir` con oficio 2): hacia la escala menor
  (mapa → lugar) entra, si no sale; el que sale queda en su última clave hasta 1.2 s antes del límite (si cae a menos de
  0.6 s, llega a ella 0.6 s antes) y vuela a ritmo parejo (0.63 en log de la distancia por segundo) con una clave de
  paso EN el límite hasta medio fundido después; el que entra parte medio fundido antes a la escala que continúa el
  movimiento, pasa por el límite y llega a su primera clave 1.2 s después (o a medio camino de la segunda). Solo cambia
  la distancia. Con la cámara continua (m596) cruza el fundido a velocidad plena; con la de siempre se detiene un
  instante en el límite; con las dos el pico (4/3 o π/2 de 0.63) pasa el tope de zoom de M3D3. M3D13 deja esas claves
  medio fundido fuera del tramo y cuenta el acercamiento como cruce.
- **Protagonista por mundo** (`mundos.<id>.protagonista`): lo único en el acento en ese mundo. Sin él, vale el global si
  es una pieza de ese mundo.
- **Estilo por mundo** (`mundos.<id>.estilo`; sin él, el global; usuario 2026-11-16). Un estilo de Blender solo dibuja `pais`: con un esquema o una ciudad,
  un estilo de three.js (M3D2 lo dice por tramo).
- **El aviso «Esquema»** (M3D12) sale solo mientras se ve un mundo esquema, nunca sobre el mapa real (`aviso_ventanas`,
  lo calcula `maqueta_tramos.capa_global`).
- **El pie** nombra las fuentes de todos los sets usados y hace lo contrario del aviso: sale solo mientras se ve un
  mapa (`pie_ventanas`, que también escribe `capa_global`); el tramo de un `esquema` no lo lleva ni M3D7 se lo pide.
- **Gates:** M3D13 revisa la forma; luego cada tramo es una maqueta de un mundo (`partir`: tiempos locales, la cámara
  ya en su primera clave) que pasa los gates de siempre (M3D1–M3D4, M3D6, M3D8, M3D11, M3D12; M3D9, el gancho en el
  cuadro 0, solo el primer tramo; de M3D5, que una cifra no tape una marca); la capa global pasa M3D5 y M3D7 una vez.
  Las fallas dicen el tramo y su desfase («[tramo 2 «ruta», 9.2–31.5 s del video; tiempos del tramo +8.90]»).
- **Render:** dos caminos, según el `oficio` de la maqueta (abajo, «El render de los tramos»). De siempre, **dos
  pasadas**: cada tramo con su motor y sin capa (solo el mundo, sus marcas y sus anotaciones: `solo_mundo`) →
  `placa.mp4` encadenada con ffmpeg (`xfade`) → la capa global en MODO PLACA encima (`placa.js`). Con `oficio` ≥ 2,
  **una pasada**: cada tramo dibuja también la capa del video y los tramos se unen con una sola codificación. En los
  dos, cada tramo se guarda por su huella y no se vuelve a grabar si nada de lo suyo cambió. `cuadro` arma cada cuadro
  como las dos pasadas (el mundo de su tramo y la capa encima); en un fundido muestra solo el tramo de ese segundo.
  `efectos.json` reúne los `sfx` de todos los tramos.
- **Cambio a mitad de escena** (`cambios: [{dice, mundo, transicion}]` en la escena): el tramo se parte en esa frase; cada
  cosa va al tramo de su ancla.
- **El guion** (`video3d.py`): `mundos` en vez de `mundo` y `mundo: <id>` en cada escena (la primera de un cambio puede
  llevar `transicion` y `fundido_s`); `construir` hace un tramo por racha de escenas del mismo mundo (C3D12).
- Caso de prueba: `video/maqueta/fixture/tramos.json` (campo → país → costa, fundido y corte); pruebas
  `scripts/pruebas/maqueta_tramos.py`.

### El render de los tramos: la caché (m576) y una sola pasada (m575)

**La caché (todos los trabajos; ningún píxel cambia).** `scripts/maqueta_cache.py`. Cada tramo grabado se guarda como
`render3d/<formato>/tramos/<huella>.mp4`, con su `indice.json`. La **huella** es el sha1 de todo lo que llega al
renderizador para ese tramo y ese formato: el proyecto de HyperFrames recién escrito (`index.html`, que lleva dentro
`plantilla.html`, `capa.css` y los clips; y `assets/`: `datos.js` = la sub-maqueta de `partir()` ya resuelta para ese
formato, `motor.js` o `placa.js`, `capa.js`, los módulos y el set que ESE tramo usa, three.js, GSAP y las fuentes), más
la versión de HyperFrames (`scripts/versiones.py`), el fps, el crf y la calidad. Retocar una marca de un tramo cambia
solo su huella; cambiar `motor.js` o `capa.js` las cambia todas; un caption (que vive en `guion.json`) no cambia
ninguna. Un tramo guardado vale si su archivo sigue ahí con los cuadros que se anotaron. `indice.json → final` anota
con qué huellas se hizo `video.mp4`: si son las mismas, el formato entero ya está hecho (repetir `render` porque falló
el 4:5 no rehace el 9:16; y un video de un solo mundo tampoco se repite). Lo que el video ya no usa se borra de la
caché al terminar bien. En un tramo de **Blender** la placa se guarda aparte (`placa-<huella>.mp4`,
`maqueta3d.huella_placa`: el mundo resuelto, la cámara, los eventos, DÓNDE están las marcas, los archivos del set,
`maqueta_blender.py` y el Blender instalado): retocar un titular o el texto de una marca no vuelve a correr Blender.
`video3d.py entregar` borra `tramos/` junto con `proyecto/` (salvo `--conservar-intermedios`) y `make
podar-intermedios` la lista en los trabajos ya entregados. En `producir`, el paso `render` depende de `maqueta.json`
(no del guion ni de la voz): un caption retocado repite `tiempos` y `montar`, no el render.

**Una pasada (solo con `oficio` ≥ 2).** La segunda pasada de HyperFrames, la que ponía la capa sobre `placa.mp4`, se
llevaba el 54–60 % del render (decodificaba la placa a PNG cuadro a cuadro). Con oficio 2 cada tramo dibuja también
la **capa del video** (titulares, cifras, subtítulos, progreso, «Sígueme», fila, pie, cierre) en su propio render, y
los tramos se unen con ffmpeg en la ÚNICA codificación con pérdida (antes: tramo crf 18 → placa crf 8 → PNG → final
crf 18; ahora: tramo crf 10 con la capa → unión a crf 18 con los parámetros de HyperFrames `delivery`).

- **El segundo del video.** `maqueta_tramos.con_capa` le pasa a cada sub-maqueta `_capa_video` = {la maqueta de
  `capa_global`, `n0`: el cuadro del video en que cae su cuadro 0, `oscuro`}. `escribir_proyecto` la resuelve y deja en
  `MAQUETA.capa` la capa del VIDEO en sus tiempos (los del video) y en `MAQUETA.capa_video` {n0, dur, velo, vars,
  oscuro}; en `capa.js`, `abs(t) = (round(t·fps) + n0) / fps` es el segundo de la capa (el MISMO número que recibe la
  pasada de la capa) y `t` sigue siendo el del mundo (cámara, marcas, anotaciones). Las marcas y las etiquetas esquivan
  titulares y cifras con el reloj de su mundo (`t + off`, el de siempre), no con el de la capa: en un tramo que entra un
  cuadro tarde se apartan en el mismo cuadro del tramo que por el camino de dos pasadas.
- **`n0` se mide, no se calcula** (`plan_union`): el mismo grafo de `encadenar` (los mismos `xfade` y `concat`, con los
  mismos offsets) corre sobre entradas de 2×2 px con los cuadros de cada tramo. Los offsets van con 4 decimales y
  `xfade` arranca en el primer cuadro cuyo tiempo llega al offset: un tramo que empieza en 4.6667 s entra en el cuadro
  141, no en el 140 (así era ya con dos pasadas; lo nuevo es que la capa lo sabe). Si HyperFrames saca otros cuadros
  que los previstos (`cuadros_hf`), el plan se rehace.
- **Los clips**, recortados a los cuadros del tramo (`ventana_local`): se ven EXACTAMENTE en los mismos cuadros del
  video que en la pasada de la capa (`cuadros_clip` repite la regla de HyperFrames; los bordes locales van a medio
  cuadro). Cada tramo lleva solo los titulares, las cifras, el «Sígueme» y el cierre que caen en su ventana (un
  titular retocado vuelve a grabar solo los tramos que lo ven) y TODAS las palabras del subtítulo (se trocean igual).
- **El orden y la tinta.** La capa del video va en su contenedor `.cg`, DESPUÉS de las marcas y las anotaciones del
  tramo (encima, como quedaba sobre la placa). Sus variables de color son las del estilo de la capa (el del primer
  tramo) y las de cada ventana de tinta, puestas en `.cg` (`maqueta3d.vars_tinta`; si la capa gana una variable por
  estilo, va ahí también); las marcas del tramo siguen con las del estilo de SU mundo, en `:root`.
- **Cruces.** En un `fundido` la capa es la misma en los dos tramos (sale del segundo del video), así que la mezcla la
  deja igual; lo del mundo (una marca viva) se cruza con él, como antes. Un **`oscuro`** se une como un fundido simple
  y el paso por negro lo pinta cada tramo SOBRE su mundo y BAJO la capa (`velos_oscuro`, `velo_de`; en `capa.js`, un
  `backdrop-filter` en `#negro`): la capa queda entera, como quedaba sobre la placa. `xfade=fadeblack` funde hacia
  Y = 0 (bajo el negro de video), no hacia negro: por eso el velo es ganancia y resta (g·RGB − c), no una opacidad.
- **Lo que no cambia.** Sin `oficio`, el camino de dos pasadas, byte a byte en lo que escribe. Un lienzo de pieza, dos
  pasadas. Un video de un solo mundo ya era una pasada; uno con `tramos` de un solo tramo se graba a crf 18 y ese
  archivo es el video. Un tramo de Blender entra en el mismo esquema: su pasada de HyperFrames (la de sus marcas)
  dibuja además la capa del video, así que el mundo pasa una vez por HyperFrames y no dos (si lo toca un `oscuro`,
  HyperFrames deja la captura rápida en ese tramo por el `backdrop-filter` y captura por pantalla: sale igual, algo más
  lento).
- **Disco.** Los tramos con capa son intermedios a crf 10 (2.5–3.3 MB por segundo de video en 9:16): menos de la mitad que la
  placa a crf 8 más los tramos del camino de dos pasadas (un video de 104 s: 285 MB frente a 626 MB en 9:16). Se borran al entregar, con `proyecto/`.
- **`MAQUETA_CAPA_APARTE=1`** fuerza las dos pasadas también con oficio 2 (la salida, si algo se ve mal, y la vara
  para comparar).
- Pruebas: `scripts/pruebas/maqueta_render_cache.py` (huellas, índice, orquestación con un grabador de mentira,
  `producir`, poda) y `scripts/pruebas/maqueta_una_pasada.py` (cuadros, proyecto, clips cuadro a cuadro frente a la
  pasada de la capa, el plan frente a una unión de verdad, el velo frente a `fadeblack`, orquestación); las dos con
  `--render` fuera de `RAPIDO`.

## Mundos: pais, ciudad y esquema

El suelo de la maqueta es un **mundo**: un módulo `video/maqueta/mundos/<escala>.js` (registrado en `MAQ.MUNDOS`) con su
ficha `<escala>.json` y sus reglas `scripts/maqueta_tipos/<escala>.py`. El maqueta.json lo elige con `mundo.escala`
(`pais` por defecto). Un mundo da a las piezas el suelo, la proyección y la escala; las piezas y los eventos declaran en
su ficha en qué `escalas` sirven (M3D2). `python3 scripts/maqueta3d.py catalogo --escala ciudad|esquema` lista lo que se
puede usar en cada una; `maqueta3d.py sets`, los sets con su escala.

| Escala | Unidad de la escena | Cámara | El suelo | Qué se dibuja (hoy) |
|---|---|---|---|---|
| `pais` | 1 km | `dist_km` 15–1600 | el relieve de un set de país (`guatemala`), con mar y máscara del país | `falla`, `luces`, `frontera`, `ruta` y todos los eventos |
| `ciudad` | 1 m | `dist_m` 40–9000 | el relieve de un set de ciudad a ≈ 15 m por celda, con su punto más bajo en 0 | `calles`, `edificios`, `agua`, `zona`, `carretera`; `resaltar`; lo que se mueve (`actor`, `flujo`), `trazo` y las anotaciones |
| `esquema` | 1 m | `dist_m` 15–5000 | plano, con los suelos de su receta (arena, campos, pavimento, el mar de la costa) | las mismas que ciudad (y lo que se mueve) |

**El contrato de un mundo** (`video/maqueta/mundos/<escala>.js`): `async cargar(ctx) → estado` (lo que baja: el
relieve.png; publica `ctx.altura(x, y)` en unidades ya exageradas y `ctx.geo(lon, lat) → [x, y]`, o `null` en un
esquema), `armar(ctx, estado)` (el suelo, antes que las piezas) y `en(t, estado, ctx)` (al final de cada cuadro). Su
ficha añade `unidad_m`, `camara` (`campo`, `unidad`, `rango`, `despeje`, `cerca`, `lejos`, `niebla`), `plano` (el plano
exterior) y `capas` (las del set que usa siempre: el pie las nombra, M3D7); sus reglas, `mundo(o, ficha, m3)` → el
objeto que el resolver y los gates usan (`suelo`, `dentro`, `punto`, `lugares`, `caminos`, `capa(nombre)`…).

**Lo que el mundo da a las piezas** (la API de la Fase 2: carros y gente que siguen caminos):
- `ctx.altura(x, y)`: la altura del suelo en unidades de la escena (ya exagerada), con el relieve que publican las piezas;
  `ctx.suelo(x, y)`: el del mundo solo; `ctx.V3(x, y, lev)` el punto en three.
- `ctx.geo(lon, lat) → [x, y]` (pais en km; ciudad en metros; `null` en esquema, donde todo va en metros desde el centro).
- `ctx.unidad_m` (metros por unidad: 1000 en pais, 1 en ciudad y esquema) y `ctx.metros(v)` (metros → unidades).
- `ctx.caja = [x0, y0, x1, y1]`.
- `ctx.caminos = {nombre: [[x, y, s, 0], …]}` (s: unidades desde el inicio; el mismo formato de las cadenas de falla, así
  que `ctx.puntoEnS(cadena, s)` vale), `ctx.camino(nombre)` y `ctx.enCamino(nombre, s) → {x, y, dx, dy}` (el punto y su
  dirección unitaria). Vienen de la receta del esquema y de cada `carretera` (`<id>`, `<id>.carril-k`).
- `ctx.lugares = {id: {x, y, nombre}}`: los del mundo (ciudad y esquema) y los de `mundo.lugares`.

**Sets de ciudad** (`scripts/build_set3d.py <set>`; `maqueta3d.py sets` los lista). Hay tres y se elige por lo que cubre:
- `capital` (1 MB): el centro de la Ciudad de Guatemala, zonas 1–5, 8–11 y 13 (El Trébol, la Reforma, el Centro Histórico,
  el puente del Incienso); siete arterias. Es el de siempre: lo que cabe en él va en él.
- `capital-norte` (0.7 MB, m503): el norte, del Centro Histórico a los barrancos del río Las Vacas (zonas 1, 2, 5, 6 y 17), con
  el **puente Belice** hacia el centro de la caja y la CA-9 Norte (arteria `atlantico`, que empieza en el estribo oeste del
  puente). Para lo que `capital` deja fuera al este de lon −90.49. Es un set aparte y no una caja más grande: ampliar
  `capital` le movería el origen y la altura base a las maquetas ya entregadas. Los dos se traslapan en las zonas 1, 2 y 5,
  pero sus metros locales no son los mismos: un mundo usa UN set (un lugar va por `lon`/`lat` o por su id).
- `cayala` (0.3 MB, 2026-12-04): Ciudad Cayalá y su entorno (zonas 15 y 16, ≈ 3.8 × 3.7 km, lon −90.505…−90.467), con los
  barrancos que la rodean; la caja más chica, para mirar calle por calle. Casi ningún edificio de OSM trae altura ahí (6 m por
  defecto): una altura que la voz o la imagen afirme se verifica aparte.

Todo en metros locales (`x = (lon − lon0)·m_lon`, `y = (lat − lat0)·m_lat`; la
proyección en `relieve.json`): `relieve.png` (Mapzen terrarium z14, ≈ 15 m por celda, `base_m`), `calles.json` (por clase y
las arterias con nombre de la receta de `design/vias/<vias>.fuente.json`, de la misma consulta y caché de
`build_vias.py`), `edificios.json` (`[altura_m, x0, y0, …]`: `height`, o `building:levels` × 3 m; sin dato, 6 m),
`agua.json`, `zonas.json` (parques y áreas verdes, con id por su nombre) y `lugares.json` (los de la receta de las vías,
los nodos con nombre y los `lugares_extra` del set: un lugar que es una VÍA y no un nodo, como `puente-belice`, cuyo punto
sale del medio de sus vías de OSM y trae sus ids, la etiqueta que lo identifica, su largo y sus dos extremos; se verifica
como una cifra y `--check` exige su tramo marcado `puente`). Cada tramo de `calles.json` lleva `puente` y `nivel` si la
fuente los trae (bridge y layer de OSM). Atribución en `fuente.json` («© OpenStreetMap», ODbL; Mapzen); el pie la nombra (M3D7). La caja de
`design/vias/capital.json` (26 × 34 km) se dejó para las vías: con calles menores y edificios pesaría decenas de MB.

**Recetas de esquema** (`mundo.receta`; `semilla`, `tamano_m`, `carriles`, `manzana_m`, `altura_max_m`). Las calcula
`scripts/maqueta_tipos/esquema.py` una vez (la misma semilla da los mismos datos) y viajan resueltas al motor, así los
gates y el dibujo ven lo mismo:
- `ciudad`: cuadrícula de manzanas (lotes con retiro, más altos cerca del centro, algún parque). Caminos `ns-<k>`, `eo-<k>`,
  `eje-ns`, `eje-eo`; lugar `parque`.
- `carretera`: una autopista de `carriles` (la mitad por sentido) que cruza una ciudad de oeste a este, con edificios más
  bajos junto a ella. Caminos `eje`, `carril-1…N` (1…N/2 hacia el este, a la derecha del eje; los demás hacia el oeste, con
  sus puntos en el sentido de la marcha), `lateral-norte|sur`; lugares `entrada`, `salida`, `puente`.
- `campo`: parcelas en dos tonos, un camino curvo (`camino`), un río (`rio`) y un pueblo; lugares `pueblo`, `puente`.
- `costa`: el mar al sur con su orilla ondulada, la playa, la costanera (`costanera`, `orilla`) y un pueblo en cuadrícula;
  lugares `playa`, `mar`.
- `plaza`: una plaza central con el edificio principal al norte; caminos `vuelta-plaza`; lugares `plaza`,
  `edificio-principal`.
Toda receta trae los lugares `centro`, `norte`, `sur`, `este`, `oeste`; `mundo.lugares` añade otros con `x` e `y` en metros.
**Un esquema no afirma geografía** (M3D12): «Esquema» en el aviso, nombres genéricos. Para un lugar real: `ciudad` o `pais`.

**Las piezas de mundo**: `calles` (por clase, bandas de su ancho real), `edificios` (extruidos con su altura; `destacar`
uno en el acento; en contorno y plano, sus aristas en línea), `agua`, `zona` (un polígono teñido: `area` de una zona del
mundo o «parques», o `puntos`), `carretera` (carriles, línea central y orillas sobre el eje de la receta o una arteria del
set). `resaltar` con `pieza` + `elemento` (un lugar) enciende en el acento el edificio o la calle de ese lugar (o la
carretera entera). Casos de prueba: `video/maqueta/fixture/esquema_carretera.json` y `ciudad_capital.json` (los revisa
`maqueta3d.py prueba`; sus negativos, `scripts/pruebas/maqueta_mundos.py`) y `ciudad_norte.json` (el puente Belice).

**El tablero de un puente** (m503; `scripts/maqueta_tipos/_tablero.py` y `MAQ.TABLERO` en `piezas/calles.js`). Una vía
posada sobre el suelo bajaría al fondo del barranco que su puente cruza. Donde la capa calles marca un tramo `puente` y
bajo la recta entre sus dos cabos quedan ≥ 6 m de claro, `calles` y `carretera` lo **tienden**: la vía va por un plano de
estribo a estribo, con su losa, sus vigas (más hondas sobre las pilas), sus pilas hasta el suelo, sus estribos y su
barandal. Sobre suelo plano (un paso a desnivel: el relieve no trae su terraplén) nada cambia.
- Las dos calzadas de un puente (paralelas a < 40 m) y la `carretera` que pasa por ellas comparten UN plano; una vía partida
  en varios tramos de OSM es una sola recta. Lo que se encima no repite barandal, vigas ni pilas.
- **El estribo.** El relieve (≈ 15–30 m por celda) redondea el borde del barranco: en el cabo del puente el suelo ya va cuesta
  abajo (en el puente Belice, 13 m por debajo del borde). El plano sale de donde el acceso deja de subir (hasta 80 m por la
  vía que sigue del puente) y entre ese punto y el cabo la vía va sobre un **terraplén** con sus muros. El tablero, sus
  pilas y su barandal van solo entre los dos cabos que da OSM: el largo del puente no se toca.
- **Lo que pasa por encima va por el tablero**: los caminos de la `carretera` («<id>», «<id>.carril-k») llevan su altura por
  punto (`[x, y, s, 0, z]`), así un `actor`, un `flujo` o un `trazo` lo cruzan; y los lugares del mundo que caen sobre el
  tablero se publican con su `lev`: una marca, la cámara o un «resaltar» que nombran `puente-belice` miran el tablero.
- El plano nunca queda bajo tierra (donde el suelo sube sobre él, la vía sigue el suelo). La altura sale del relieve: el
  video no afirma cuántos metros tiene el puente ni cuántas pilas (las pilas son genéricas, cada ≈ 42–90 m).
`trebol` lee de la misma fuente qué vía pasa arriba en cada cruce (`puente` y `nivel`, m454) y solo deduce donde no la trae.

## Motor Blender (`scripts/maqueta_blender.py` + `video/maqueta/placa.js`)

Los estilos `arquitecto`, `diorama` y `papel` no los dibuja three.js: **Blender renderiza la placa** (el mundo, sin
texto) y **la misma capa 2D de HyperFrames va encima**. El estilo decide el motor (`estilos.json → motor`); el
`maqueta.json`, los gates, los comandos y las salidas son los mismos.

```
maqueta.json ─► maqueta3d.py (resuelve: lugares → km, cadenas, cámara, colores)
   ├─► Blender -b --python scripts/maqueta_blender.py  ─► c_NNNNN.png ─► ffmpeg crf 8 ─► assets/placa.mp4
   └─► marcas proyectadas por cuadro (la misma cámara y proyección de los gates) ─► assets/datos.js → MAQUETA.anclas
proyecto de HyperFrames (plantilla.html con <video id="placa"> + capa.js + placa.js) ─► render --workers 1 ─► video.mp4
```

- **Qué necesita:** Blender ≥ 5.0 (probado con 5.3) en `/Applications/Blender.app`, en `$BLENDER` (la ruta del
  ejecutable) o como `blender` en el PATH. Corre sin ventana (`-b --factory-startup`); no usa el MCP de Blender ni la
  red. `check` no lo necesita; `cuadro`, `render` y `pieza` fallan con un mensaje claro si falta; `estilos` lo avisa.
- **Una sola geometría:** `maqueta_blender.py` importa de `maqueta3d.py` la resolución del `maqueta.json`, la función
  de cámara y la proyección. La cámara se pone **cuadro a cuadro** con `camara_en` (posición, mira, `fov`, el
  desplazamiento de lente de `centro_y`): no hay curvas de animación que Blender pueda volver a suavizar. Antes de
  renderizar compara su cámara con `proyector()` en cinco puntos y se detiene si difieren más de 1.5 px (da 0.00 px).
- **Modo placa de la capa:** `capa.js` es la misma; en lugar de la cámara de three.js recibe de `placa.js` la posición
  de cada marca **ya proyectada por cuadro** (`MAQUETA.anclas`, calculada en Python con la proyección de los gates), y
  el mundo es `#placa`: un `<video>` en el render o fotos apiladas en los cuadros sueltos. El cuadro `n` de la placa
  está en `t = n / fps`.
- **Anotaciones sobre la placa** (2026-11-28): `pulso`, `medida`, `etiqueta` y `reloj` usan sus mismos módulos de
  `video/maqueta/anotaciones/`. Como aquí no hay motor 3D en el navegador, `maqueta3d.py → mundo_placa` pone en
  `MAQUETA.placa_mundo` la cámara de cada cuadro y una rejilla con la altura del suelo bajo las anclas; `placa.js`
  repite `proyector()` y le pasa a `capa.js` ese «mundo». En un mundo de Blender las anclas son **lugares fijos** (no
  hay nada que se mueva: `actor` y `flujo` son de three.js).
- **Geografía del set** (2026-11-28): `rios` y `carreteras` (cintas por clase), `lagos` (una losa plana a la altura de
  su orilla, con la orilla en línea) y `volcanes` (una malla por macizo; en `papel`, en las mismas cartulinas del
  relieve y sin barrancas). El evento `cumbres` sigue siendo de three.js. «resaltar» las sube por su id.
- **Capa en tinta:** los tres estilos son de fondo claro, así que su bloque `capa` invierte los papeles: `ink` oscuro
  (titulares, cifras, subtítulos, pie, barra), `sombra` y el velo del cierre del color claro del estilo, `tinta` crema
  (el texto sobre lo que va en tinta: la palabra que suena, el botón). El acento sigue siendo solo del protagonista.
  **`capa.sub_no`** (0.66 en los tres; m192) es la opacidad de las palabras aún no dichas del subtítulo: con el .38 de
  `capa.css` el contraste sobre lo más claro de estos fondos era ≈ 2.3:1 y con 0.66 es ≈ 5:1 (sobre las tierras de
  color, de ≈ 2.1 a ≈ 3.7–4.3, antes de la sombra de la capa, que aclara esa banda). `maqueta3d.py` emite la variable
  `--subs-no` solo si el estilo define la clave (en `:root`, y en cada ventana de `tinta_ventanas` cuando el estilo de la
  capa o el de algún tramo la define: la de un mundo de three la devuelve a .38); un estilo de three no la lleva y no cambia.
- **Mismo cuadro, no mismos bytes:** en la prueba anterior de estos estilos (`sesiones/_video3d/antigua/estilos/
  blender/NOTAS.md`) dos renders del mismo cuadro diferían en ±1 nivel en algunos píxeles (el denoise de Cycles y la
  oclusión en pantalla de Eevee). Con este motor **no se volvió a medir**; por eso ninguna prueba compara hashes de la
  placa.
- **Placa y capa en el mismo cuadro (medido):** en el render de prueba, el cuadro N del mp4 final se parece al cuadro N
  de la placa (PSNR ≈ 42 dB en una franja sin texto) y no a sus vecinos (23–26 dB en N ± 1), en los cuadros 30, 135 y
  150, con la cámara en movimiento.

### Los tres estilos (qué se decidió)

| | `arquitecto` | `diorama` | `papel` |
|---|---|---|---|
| Motor | Cycles en GPU (Metal), 16 muestras + OpenImageDenoise | Eevee, 32 muestras, foco con jitter | Eevee, 24 muestras, oclusión en pantalla |
| Relieve (`blender.relieve`) | `liso`: malla 720×675 con sombreado suave; **el mar, un escalón de 2.5 km por debajo** de la costa (la costa se lee por su sombra) | `base`: **lo que ve la cámara en el tramo** (o la caja de la frontera más 30 km, si ve casi todo el país: ver «La base del diorama»), **recortado en una base con canto** (0.1 × el lado, de 6 a 55 km) en tres estratos, sobre un piso de estudio claro; el mar es resina (brilla) | `capas`: el relieve suavizado y **partido en cartulinas cada 600 m** (3 km de maqueta con exageración 5; el mar baja en 3 capas cada 1,500 m); el corte de cada capa ocupa ≈ 3 celdas; de cerca, una **ventana fina** (ver «`papel` de cerca») |
| Color | Todo blanco mate cálido; fuera del país y el mar, un tono más gris. **Solo el protagonista en el acento** (con luz propia: se lee igual a la sombra) | Tinta por altura de maqueta escolar (verde, paja, café); fuera del país, sin pintar | Cartulinas apagadas por nivel (salvia, paja, terracota), fuera del país crema; **canto claro** en cada corte y grano de papel |
| Luz | Sol bajo (36°) de penumbra ancha + cielo parejo, un rebote: oclusión y sombras del trazado de rayos | Luz de estudio suave; **foco en lo que mira la cámara** y apertura calculada por cuadro para ≈ 44 px de desenfoque en el infinito | Sol bajo (34°) y duro + oclusión del material: sombra de contacto en cada capa |
| Pueblos (`luces`) | Bloques blancos, como edificios de maqueta | Bloques crema con algo de luz propia | Cuadritos de cartulina |
| Líneas | Tubos finos | Tubos finos | Cintas planas (tiras de papel) |

### Lo que se ve distinto frente a three.js

- **Líneas con grosor en kilómetros, no en píxeles.** El ancho de falla, frontera, ruta y flechas se calcula en cada
  cuadro para que mida los píxeles del estilo **a la distancia del punto que mira la cámara**; con la cámara rasante,
  lo lejano se ve más fino. Son mallas con sombra: una montaña delante puede tapar un tramo (three dibuja la falla
  encendida siempre encima).
- **`ruptura`**: la línea encendida es un tubo (o una cinta) del acento que crece desde el origen, cada frente a su
  ritmo, con una bolita en cada frente. **El halo** (m192) usa las variables de three.js, `cfg.falla.suelo` (la fuerza:
  `uGlow`) y `suelo_km` (el alcance: `uSigma`), y su misma curva (`exp(−d/σ)·0.75 + exp(−d/0.22σ)·0.6`), pero va
  **pintado** en el relieve (mezcla hacia el acento si la falla es la protagonista, hacia `secundario` si no; tope 0.9),
  como la onda: sobre un fondo claro la luz sumada no se ve. Solo junto al tramo ya roto y nunca antes de que la ruptura
  empiece: la distancia es `hypot(d, max(0, lo − s, s − hi))`, con `d` y `s` (los km a lo largo del trazo del punto más
  cercano) en dos texturas a media resolución y `lo`, `hi` y la fuerza puestos por cuadro. Con `suelo: 0` no hay halo.
  No hay «recién roto más caliente» (el `cal` de three).
- **`onda`**: un anillo **pintado** sobre el relieve (mezcla hacia el color `onda` del estilo) que crece; no suma luz.
  Al pasar, los bloques de los pueblos crecen un momento.
- **`encender` / `apagar` / `parpadear`**: los pueblos son bloques, no puntos de luz: apagado es un bloque bajo y del
  color `luces_apagadas`; encendido, alto y claro; parpadear alterna entre los dos.
- **`deslizar`**: puntas de flecha en relieve a los dos lados de la falla, en sentidos opuestos (mismo `sentido`,
  `periodo_km` y `vel_km_s`).
- **`resaltar`**: un lugar es un núcleo y dos anillos **planos** que se abren (en el color `resalte`: oscuro sobre
  blanco y papel, blanco en el diorama); una pieza engorda mientras dura.
- **Sin niebla ni fondo que se funde:** el mundo termina en la mesa (`arquitecto`, `papel`: la orilla de la caja se
  funde en `borde_km` con el color de la mesa) o en el canto de la base (`diorama`).
- **La base del diorama** (m192; `maqueta3d.base_diorama`, una sola cuenta para el aviso de `check` y para la malla).
  Es la caja de las **huellas de la cámara** en todo el tramo (cada 0.25 s; la parte `blender.base_cuadro` = 0.6 del
  cuadro alrededor de lo que mira, hasta `base_alcance` = 2 veces su distancia, afinada contra el terreno y con el
  formato más ancho: la misma base en 9:16 y en 4:5) más las marcas y un margen (3 % del lado, sin pasar de
  `base_margen_km`), ajustada a celdas y recortada al set. Si esa caja cubre `base_pais` = 0.6 o más de la caja de la
  frontera, la base es **la caja de la frontera más `base_margen_km`** (antes se leía `fuente.json → caja`, que hoy es la
  caja del relieve: la base era el set entero). El canto mide 0.1 × el lado mayor, entre 6 km y `base_grosor_km`. Como
  la base guarda el 60 % del cuadro, **en el plano más abierto del tramo se ven sus cantos** (el de abajo siempre; los
  de los lados, en 4:5) y al acercarse la cámara salen de cuadro. Las líneas (falla, frontera, ruta, línea, ríos,
  carreteras) se cortan en su orilla y los pueblos de fuera no se dibujan; una marca o una clave de cámara fuera de ella
  (con la caja del país: un pueblo de Honduras lejos de la frontera) cae sobre el piso del estudio y `check` lo avisa.
  Con el país entero en 9:16 los cantos de los lados quedan fuera de cuadro (en 4:5 y en lienzos anchos se ve la base entera).
- **`papel`: las alturas van por escalones.** La superficie queda hasta 1.5 km (de maqueta) por encima o por debajo de
  la altura real, y las marcas se proyectan con la altura real: el ancla puede quedar unos píxeles fuera del suelo en
  un plano muy cercano. Las piezas sí se posan en la superficie visible.
- **`papel` de cerca: la ventana fina** (m192; `blender.fino: {desde_km: 250, px: 3, max_k: 8, max_vertices: 6000000}`,
  `maqueta_blender.ventana_fina`). La malla ya es la rejilla del relieve (celdas de 0.7 km): a menos de ≈ 250 km una
  celda mide de 6 a 24 px y el corte de las capas salía dentado; bajar `paso` no sirve, hay que interpolar. Se muestrea
  la cámara cada 0.25 s de **todo el tramo** (nunca de los cuadros pedidos: un cuadro suelto y cada proceso de
  `MAQUETA_BLENDER_PROCESOS` ven la misma malla); si alguna muestra baja de `desde_km`, la ventana es la caja de lo que
  el cuadro ve en esas muestras hasta `desde_km` del ojo, y K (2, 4 u 8) el menor factor con el que una celda mide `px`
  píxeles o menos (baja si la ventana pasa de `max_vertices`). Dentro, el relieve se sobremuestrea K veces y se suaviza
  con el mismo redondeo en km, y se recalculan niveles, canto y color; la ventana lleva su textura de color, su canto
  se lee de la normal suave, su orilla baja a la malla gruesa (que deja el hueco) y las piezas se posan en ella.
  **Con la cámara siempre a `desde_km` o más no hay ventana y la malla es exactamente la de antes** (los tramos ya
  entregados a 260 km o más salen idénticos, byte a byte). Límite: a menos de ≈ 60 km la celda fina (K = 8, 90 m) ya mide
  más de `px`, y a esa escala el relieve entero cabe en una o dos cartulinas: `papel` es un estilo de mapa, no de cerca.
- **Color (sin comprobar):** la prueba anterior midió que la cadena placa → HyperFrames → mp4 oscurecía ≈ 1.5 %. Aquí
  la placa se codifica con matriz y etiquetas BT.709 para evitarlo, pero **el color final no se cotejó contra los PNG**.
- **Sin probar:** la ruta sin Blender instalado (el mensaje de `cuadro`/`render` y el salto de `prueba`), un render
  completo en 4:5, un render completo de `arquitecto` o `diorama` en 9:16 (solo cuadros sueltos y, de `arquitecto`, un
  clip de 4 s en modo pieza), `prueba --blender-render`, otras paletas que `obsidiana`, la frontera o las luces como
  protagonista, dos fallas a la vez y `encendidas: false`. De m192 (2026-11-30): la ventana fina y la base por cámara
  se miraron en hojas de 9:16 y 4:5 (el fixture y una variante de 60 a 20 km) y la ventana, además, en un render
  completo de `papel` 9:16; quedan sin probar la ventana fina con `MAQUETA_BLENDER_PROCESOS` > 1 (la cuenta es la misma
  por construcción), con volcanes dentro (su pie toma el color de la textura gruesa), el halo de dos rupturas a la vez
  o de una falla secundaria, y el modo pieza con la base por cámara.

### Tiempos (M4 Max, 1080×1920; medidos el 2026-11-14)

| | `arquitecto` | `diorama` | `papel` |
|---|---|---|---|
| Armar la escena | 0.4 s | 0.4 s | 0.8 s |
| Primer cuadro (carga de la GPU) | ≈ 4 s | ≈ 1.7 s | ≈ 1.3 s |
| Placa, por cuadro (en tres corridas) | 0.74–0.84 s | 0.49–0.55 s | 0.65–0.77 s |
| `cuadro` de punta a punta, 1 cuadro con su capa 2D | 5.0 s | 4.3 s | 4.7 s |
| `cuadro` de punta a punta, 6 cuadros | 11.3 s | 8.7 s | 9.8 s |
| Video de 45 s en un formato (estimado: 1,350 cuadros de placa + capa 2D) | ≈ 22 min | ≈ 16 min | ≈ 20 min |

Las cifras por cuadro salen de corridas de 45, 150 y 390 cuadros con otros agentes usando la misma GPU: son un rango,
no una medida limpia. El único render completo: 13 s del piloto en `papel`, 9:16, con su capa (390 cuadros) = 381 s: la placa 310 s (0.79 s por
cuadro, con otro render corriendo en la máquina) y la capa 2D 71 s (HyperFrames extrae los cuadros del `<video>` en
PNG: ≈ 5 s por segundo de video, contra ≈ 1.8 de three.js). Un clip de 4 s en modo pieza (950x1040, `arquitecto`):
61 s (0.43 s por cuadro de placa + 9 s de capa). Frente a three.js (≈ 1.8 s por segundo de video) el motor Blender
cuesta **≈ 12–16 veces más**: un video de 45 s en los dos formatos son ≈ 30–45 min.

- **Con la ventana fina de `papel`** (medido el 2026-11-30, con la máquina cargada por otros renders): armar la escena
  pasa de 0.8 a ≈ 2 s (una ventana de 1,733 × 1,445 vértices, K = 4) y la placa cuesta ≈ 1.0 s por cuadro. El fixture
  completo en `papel`, 9:16 (13 s, 390 cuadros, cámara a 170–190 km a mitad del video): 448 s = placa 403 s (1.03 s por
  cuadro) + capa 2D 45 s; el cuadro 150 del mp4 es el mismo que el cuadro suelto 150 (PSNR 40.6 dB, contra 21.1 dB del
  vecino): un cuadro suelto y el render entero ven la misma malla. La base del diorama por cámara es más chica que el
  set: su malla (≈ 60 × 90 celdas a 20–60 km) se arma en 0.2 s.
- **La primera vez que Cycles corre en una máquina compila los kernels de Metal: ≈ 3.5 min** con Blender al 0 % de
  CPU (parece colgado; no lo es). Queda en caché: después arranca en segundos. Solo afecta a `arquitecto`. (Dato de la
  prueba anterior; en esta máquina los kernels ya estaban compilados y no se volvió a ver.)
- `MAQUETA_BLENDER_PROCESOS=N` (1–4) reparte la placa en N procesos de Blender a la vez (cada cuadro es independiente).
  Medido con 150 cuadros: en Eevee gana poco (`diorama` 0.55 → 0.42 → 0.40 s por cuadro con 1, 2 y 3 procesos;
  `papel` 0.73 → 0.62 → 0.61) y **en Cycles empeora** (`arquitecto` 0.74 → 0.92 → 1.19: la GPU ya está llena). Por
  defecto, 1.
- Los PNG de la placa (≈ 3–4 MB por cuadro) viven en `…/proyecto/_placa/` solo durante el render y se borran al armar
  `assets/placa.mp4`. El registro de Blender queda junto al de HyperFrames (`blender.log`, `ARCHIVO.blender.log`).
- `prueba` corre al final un caso corto de este motor (el fixture en `arquitecto`: `check` y un cuadro) y lo salta con
  un aviso si Blender no está. El render completo no entra (minutos): `python3 scripts/maqueta3d.py prueba
  --blender-render arquitecto|diorama|papel [--formato 9:16]`.

## El kit de explicar y el kit animar (2026-12-12)

El estándar de lo 3D (qué exige, de dónde sale y con qué se cumple) vive en `referencias/diseno/estandar3d.md`. En corto:
cuatro anotaciones señalan lo que la voz nombra sin tocar ningún módulo (`foco` apaga lo demás y se desliza de parte en
parte, `partes` rotula hasta 5 con su línea guía, `flecha` y `cota`), y el kit `animar` (`video/maqueta/kits/animar.js`)
trae las curvas y los principios del movimiento como funciones puras; lo estrenan los eventos `entrar` y `sacudir`.
`maqueta3d.py medir MAQUETA` dice lo que pesa cada mundo (triángulos, instancias, llamadas y ms de dibujo por cuadro).

## Los kits y la biblioteca de personajes (2026-12-10)

Un módulo puede pedir **kits** (`"kits": ["forma", "tela", "figura"]` en su ficha): código compartido de
`video/maqueta/kits/<kit>.js` que `modulos_de` copia antes que los módulos, con el mismo lint (sin colores escritos, sin
red, sin azar). Sobre ellos vive la biblioteca de personajes (`design/personajes/`; guía: `referencias/diseno/personajes.md`):
objetos con cuerpo torneado, vestuario por receta, telas tejidas por celdas y animales, que usan el esqueleto y las
poses de `persona`. Para eso una parte de objeto acepta tres banderas más —`suave` (conserva sus normales), `porVertice`
(el color de cada vértice de su atributo `color`) y `tinte3` (el tercer color de la instancia: `variantes3(ctx)`, que
`flota` elige por instancia y semilla o con `op.color3`)— y la pieza `actor` el parámetro `piel` (0–5). Sin esas
banderas el motor dibuja lo de siempre. La paleta `design/personajes/paleta.json` llega en `estilo_cfg.personajes` solo
a la maqueta que dibuja un tipo con kits.
