# Flujo · `/youtube-long` (una serie → un video largo de YouTube)

Una serie de `/serie` entrega 2–3 partes verticales de hasta 3 min (antes del 2026-12-05, 3–8 de 90–150 s), cada una
hecha para entenderse **sola**. `/youtube-long` las convierte en **un video 16:9 de 8–20 min** que se oye como UN
documental. **Es lo único de la serie que va a YouTube** (decisión del usuario, 2026-12-05): las partes van a TikTok,
Instagram y Facebook, nunca a YouTube ni como Shorts. Desde el 2026-12-08 las partes duran hasta 3 min (Instagram) y la
serie ya no junta 600 s: lo que le falte al montaje para sus 8 min se agrega **con información nueva** de la investigación
compartida (decisión del usuario; la pieza aún no existe en `youtube.py`: pendiente). No es un guion nuevo: es un **montaje** de
escenas ya verificadas y grabadas, con cortes y unas pocas piezas de voz nueva.

## Por qué una serie pegada se siente repetitiva

Medido en `series/2026-11-06-el-caso-la-linea` (7 partes, 17.3 min tal cual):

| Qué se repite | Cuánto | Quién lo resuelve |
|---|---|---|
| Ganchos de las partes 2–7 y cierres con «Sígueme: en la N parte…» de las partes 1–6 | 12 escenas | el script (fijo) |
| El resumen de la serie (SE14) de la última parte | 1 escena, 26 s | el script (fijo) |
| El mismo hecho contado en dos o tres partes (las capturas del 16 de abril, la escucha a Miao Miao, la sentencia…) | 23 hechos | el editor: quitar, recortar o `reprise` |
| La misma persona presentada otra vez | Monzón ×6, Velásquez ×4, Eco ×4… | el editor: `quitar` el inciso |
| La misma sigla explicada otra vez | CICIG ×6, SAT ×4 | el editor: `quitar` el inciso |
| Muletillas («Ninguna fuente explica la diferencia») | ×3 | el editor |
| Saltos atrás en el tiempo (una serie de caso va por tema) | casi en cada capítulo | el editor: un puente |

`youtube.py preparar` lo mide en código (`repeticiones.json`): hechos por id (`escenas[].hechos` de cada guion), frases
de ≥ 8 palabras, presentaciones (nombre + raíces de su `presentacion` en la misma escena) y glosas («la X, la …,»).

## Las operaciones

| Operación | Costo | Audio |
|---|---|---|
| `op: quitar` | 0 | se omite |
| `quitar: ["texto literal"]` (frase o inciso) | 0 | `voz_N_r.mp3` cortado con los tiempos por palabra de `escenas.json`, a mitad del silencio, con fundidos de 4 ms (como `partir_secuencia`); solo en silencios ≥ 80 ms y sin partir un nombre (YT6); los tiempos de la escena (palabras, eventos, efectos, titular, oraciones, rótulo, tarjetas de persona) se corren con el corte |
| `puente` (1–2 oraciones, foto, titular, hechos) | ~1 crédito por carácter | voz nueva en `nuevas/` (un TRABAJO de /historia con solo las piezas nuevas: `historia.py tiempos` arma su escena `foto`) |
| `promesa` global (una oración) | ~1 crédito por carácter | igual |
| `op: revozar` (solo `foto`, ≤ 3) | ~1 crédito por carácter | igual: la escena se vuelve a cronometrar entera |

Las marcas del formato corto también salen del render: el kicker «Serie · <tema>», el chip «Parte N de M», «Parte N+1», «Empieza por la Parte 1»,
la invitación del cierre, el bucle final, la barra de progreso y los subtítulos quemados (van en el `.srt`). Los
**rótulos de acto se quedan**: llevan el año y ubican en el tiempo, que es justo lo que un video largo necesita. Las
**tarjetas de persona** salen la primera vez y otra vez solo si pasaron ≥ 5 min.

## Estructura del video

```
0:00  gancho de la parte 1 · promesa global (voz nueva) · rótulo «Capítulo 1 de N» · escenas de la parte 1…
      rótulo «Capítulo k de N» (2.8 s, sin voz, el año cuenta, música nueva) · [puente] · escenas de la parte k…
fin   cierre de la última parte (legado) en la columna izquierda + 12 s de pantalla final para los elementos de
      YouTube en la mitad derecha
```

La música alterna las dos pistas de la paleta por capítulo, fundidas 2 s en cada rótulo. Las promesas y bisagras de
cada parte se quedan: son mini-ganchos de capítulo.

## Orquestación

1. `youtube.py preparar SERIE`: `youtube.json`, `indice.json`, `repeticiones.json`, `montaje.borrador.json` y el **paso de
   retratos** (m173): `retratos.json` y la lista «BUSCAR» de las personas del elenco sin retrato neutral con pie que las
   nombre (H21). La búsqueda la hace un agente antes del Plano (`historia.py foto <trabajo de la parte> --retrato-de …
   --retrato-evidencia …`); `youtube.py retratos TRABAJO` vuelve a medir.
2. Workflow `youtube` (0 créditos):
   - `youtube-editor` escribe `montaje.json` (gate `youtube.py montaje --check`);
   - `historia-oyente` en «Modo largo» lo oye de corrido;
   - `video-critico` en «Modo largo» (`referencias/roles/video-critico/largo.md`) lo critica (Y-C1–Y-C7, arreglos probados con `youtube.py probar`, ≤ 2 vueltas);
   - con «pasa», las mejoras que el crítico ya probó se aplican solas con `youtube.py aplicar` y el gate se repite (si
     juntas no pasan, el montaje queda como estaba y vuelven como mejoras; m113);
   - el Workflow se detiene con `aprobar_montaje`.
3. El usuario aprueba (`youtube.py resumen`) o pide un retoque.
4. `youtube.py voz` (nodos para el MCP en `lotes` de ≤ 3, o `--falsa`) → `video.py descargar <T>/nuevas --estado <archivo|->`
   (el estado pegado tal cual vale) → `youtube.py tiempos` (sin el aviso de duración V6: `nuevas/` son piezas sueltas).
5. `youtube.py armar` → Workflow `youtube` con `desde: "plano"` (un `youtube-realizador` por capítulo) → `plano --check --hoja` →
   `grabar` (solo los tableros) → `proyecto` → `revisar` → `audio` → `render` → `montar`.
6. `youtube.py miniatura` (3 opciones; el usuario elige) → `entregar` → `memoria.py --youtube`.

## El 16:9: una mesa de archivo en HyperFrames (2026-11-13)

**Qué pasó.** El 16:9 falló dos veces con Bancafé.
1. Con el motor propio era una foto por escena con un titular chico: 54 % del tiempo casi quieto, 10 fotos en 9 min.
2. El «arreglo» fue un gate que medía píxeles que cambian (el YT14 viejo). Se cumplió moviendo la cámara: de 176 tramos de
   voz, 61 recibieron un salto de escala sobre una cita, una tarjeta o una animación, 32 un plano de detalle sobre la
   misma foto, y solo 12 una foto nueva. El usuario: «pésimo… el dinamismo no implica que muevas una imagen solita de un
   lado a otro o hagas pequeña y grande una animación que ya está animada… Con dinamismo es que siempre estén
   apareciendo elementos, transiciones, datos, fotos». Era el error que ya había corregido el 2026-11-07 (CÁMARA QUIETA).

**Qué se decidió** (con un piloto de 83 s que el usuario aprobó: «todo está perfecto»):
- **Mesa de archivo.** Con cada oración cae una pieza real sobre una mesa: foto, recorte de prensa con su titular,
  página de un documento con la frase subrayada, ficha de persona o institución, lugar en el mapa, fecha, cifra con su
  rótulo. La pieza nueva queda al frente; con 3 encima, la de abajo se atenúa; al cambiar de tema, la mesa se barre.
- **La cámara no se mueve.** Una pieza que aterrizó se queda quieta. Las animaciones ya hechas (`explica`, `tarjeta`)
  van enteras y quietas dentro de un marco (el **tablero**), con las piezas a su lado.
- **HyperFrames dibuja y renderiza** el 16:9; el framework decide y verifica qué se muestra. El vertical va por el
  mismo camino desde el 2026-11-14 (en piloto: `referencias/flujo-mesa.md`, `scripts/video_hf.py`); el núcleo común es
  `scripts/mesa.py`.
- **Nunca un gate de dinamismo sobre píxeles o movimiento.** Se mide sobre los datos: cada oración tiene un golpe con
  respaldo.

**Las piezas** (todo en `scripts/youtube_hf.py`):
- `plano.json`: `{"mesas": [{"escenas": [claves], "golpes": [{"tipo", "escena", "dice", …}]}]}`. `dice` son las palabras
  literales de la voz que hacen entrar la pieza (la lógica de `historia.entradas_dice`); cae 0.3 s antes y aterriza en la
  palabra. El catálogo y el respaldo de cada tipo están en `referencias/roles/youtube-realizador.md`.
- `armar` escribe `plano.borrador.json` con lo que las escenas ya traen (su foto, su cifra, los años y las cifras que
  dice la voz, las personas que nombra). Respeta YT15 al poner la foto de cada escena y un año que la voz repite entra
  una vez por mesa (m175). La maqueta lo usa tal cual (`plano --borrador`).
- El digesto del realizador trae, bajo cada escena, los **candidatos** de sus hechos (m176): un `recorte` por nota leída
  (titular de la nota, extracto = la cita si está literal) y un `documento` por PDF o página ya sacada, listos para
  pegar; el realizador elige y ajusta `dice`. Con `--capitulo`, el `RETORNO` cuenta solo las piezas de ese capítulo.
- Los tramos de imagen (`segmentos`) parten una oración larga en la coma, en el arranque de una cláusula o, si no hay,
  cerca de la mitad pero nunca tras un artículo, un átono o una preposición ni dentro de un nombre o una cifra (m167).
- El Workflow `youtube` con `desde: "plano"` lanza un `youtube-realizador` (opus) por capítulo y un cierre.
- `plano --check` corre YT13–YT26; `plano --hoja` escribe `plano.md` («la voz dice | entra en pantalla», cada pieza en
  una sola fila) para leerla antes de renderizar.
- `grabar` solo graba los **tableros** con el motor propio (16:9 limpio, recortado al centro, un cuadro clave por
  segundo) → `clips_tablero/`.
- **La maqueta 3D** (2026-11-14): una mesa puede llevar `maqueta`, un render 3D de la situación cuando el lugar es la
  información (una ruta, una falla, dónde queda algo). La decide el realizador después de la voz, entra como un tablero
  (el clip a la izquierda, los golpes a la derecha) y es lo único donde la cámara se mueve. `plano --check` escribe
  `maquetas/<mesa>/maqueta.json` y corre YT20–YT24; `grabar` la renderiza con `scripts/maqueta3d.py` en modo pieza
  (1120×1080) → `clips_maqueta_16x9/<mesa>.mp4`, con caché por huella (≈ 1.8 s de render por segundo; `MESA_RENDER=0` =
  un doble). ≤ 2 por capítulo, ≤ 4 por video, un solo estilo; no cuenta como archivo real. La forma y las reglas:
  `referencias/flujo-mesa.md` («La maqueta») y `referencias/roles/youtube-realizador.md`.
- **La mesa con oficio** (2026-11-20, igual que el vertical: `referencias/flujo-mesa.md` § 3c): lo común vive en
  `scripts/mesa.py` (`CSS_OFICIO`, `colores_mesa`, `entrada_de`, `SUPERFICIE_ACTO`, `medida_oficio`, `tres_js`,
  `lineas_oficio`) y lo usan los dos motores. Cada pieza suena por su tipo (`mesa.SONIDO`) y nunca entra igual que la
  anterior; la superficie cambia por acto y una carpeta con el título del acto barre la mesa al empezarlo (al cambiar de
  capítulo ya está el rótulo); las opciones del plano (`revela`, `lupa`, `voltea`, `sello`, `escanea`, `tapa`,
  `grabada`, `cuenta`, `silencio`…), los tipos `regla`, `hilo`, `luz`, `modulo`, las piezas para explicar (3b) y las
  miniaturas 3D (≤ 2 por video; three.js se copia al capítulo solo si la usa) se dibujan igual. El Workflow `youtube`
  con `desde: "plano"` tiene el paso **Constructor** (≤ 2 briefs en todo el video). Pruebas:
  `scripts/pruebas/youtube_oficio.py`.
- **Portada A** (usuario, 2026-11-20): el cuadro 0 del video es la foto de la primera escena a sangre, en duotono, con el
  título del video (`montaje.json → titulo`) y, si el plano lo pide, un sello; al corte se encoge hasta ser la primera
  pieza de la primera mesa (la única escala animada). Solo en el capítulo 1, si el primer golpe de la primera mesa es esa
  foto en el cuadro 0 (YT26, aviso). `"portada": false` la quita; un TRABAJO anterior al 2026-11-20 la lleva solo si el
  plano la pide.
- `proyecto` genera un proyecto de HyperFrames **por capítulo** (`hf/cap-N/`: `index.html`, una composición por mesa,
  `assets/` con enlaces duros) y `hf/efectos.json` (un efecto del catálogo fijo por pieza: `papel`, `sello`,
  `marcador`, `impacto`, `tic`, `whoosh` al barrer). Las piezas se colocan solas (`colocar`: el sitio que menos tapa a
  las tres últimas y queda cerca de la anterior); `x`, `y`, `w` en un golpe fijan **solo esa pieza** y las demás se
  siguen acomodando alrededor, sin taparla (m451).
- `plano` une los `plano_<N>.json` (un respaldo como `plano_4.antes.json` no cuenta, m449). `youtube.py producir` repite
  `plano --check --hoja` antes de reanudar si algún `plano_<N>.json` es más nuevo que `plano.json` (m448).
- Los rótulos de capítulo y el cierre («Suscríbete», mitad derecha libre para la pantalla final de YouTube) los arma
  `proyecto`: no van en el plano.
- `revisar` corre `hyperframes check` y copia una hoja de contacto por capítulo a `revision/hf_cap-N*.jpg`; antes borra
  las hojas viejas de ese capítulo (m450: la `hf_cap-3.jpg` no se queda cuando ahora son `_1` y `_2`).
- `audio` mezcla la voz en su segundo (el de `escenas.json`: ya no se miden clips), la música por capítulo con ducking y
  los efectos, a −14 LUFS; escribe el `.srt` y los capítulos, y deja en cada proyecto su tramo como guía.
- `render` usa **un proceso por capítulo** (`--workers 1`), un capítulo tras otro (HyperFrames no deja correr dos renders a
  la vez: tiene un candado global), y los une sin recodificar. Tarda ≈ 1.6× la duración del video.
- `montar` pone la pista sobre el video (`-c:v copy`) y comprueba YT9.

**Lo medido en el piloto.**
- Render: 83 s de video en 41 s con 8 procesos y en 2 min 11 s con uno. El motor propio tardó cerca de una hora en 9 min.
- **Con varios procesos el video tiembla** («como una tele»): cada Chrome dibuja las piezas giradas con diferencias
  mínimas y los cuadros se intercalan. En un tramo quieto, la diferencia entre cuadros seguidos fue 1.9 con 8 procesos y
  0.00 con uno (90 MB frente a 24 MB). `--no-browser-gpu` no lo arregla. Por eso `--workers 1`.
- Ninguna pieza prehecha del catálogo de HyperFrames quedó en uso: las piezas son HTML y CSS propios en el estilo Noche
  (el bloque del mapa mundial bajaba datos de internet al renderizar). El mapa del mundo sale de
  `design/mapas/paises-50m.json` (Natural Earth, dominio público) y el de Guatemala de `design/mapa_geometria.svg`.

**Se retiró del motor propio** (era solo del 16:9): la grabación de todas las escenas en 16:9 y el montaje por tramos, el
margen de expediente y el tablero de los rótulos, las llamadas de cifras, la galería de fotos, los saltos de cámara y los
planos de detalle, el paso «Imágenes» (`youtube-imagenes`) y los gates de píxeles (YT12 de fondo liso y el YT14 viejo).
Las páginas conservan su layout `?f=169` porque los tableros lo usan.

## Otras reglas del largo (2026-11-10)

- **Pantalla final**: «Suscríbete» con el handle de YouTube; la mitad derecha queda libre para los elementos finales.
- **Música**: con `musica_tema` en `youtube.json`, las pistas del tema alternan por capítulo.
- **Entrega**: `fuentes.md` solo con los hechos de las escenas que quedaron y sin URL repetidas; `comentario.txt`
  (≤ 9,500 caracteres) para el comentario fijado; `caption.md` con etiquetas, playlist y miniaturas a probar (en una
  serie anterior al 2026-12-05, también los Shorts de las partes que deben enlazar al largo; desde entonces las partes no
  están en YouTube); la hoja de contacto toma un cuadro por escena en su estado final.
- **YT8** pide además la promesa antes del segundo 15 y `promesa.pregunta` (P6).

## El adelanto y el teaser (2026-11-10)

YouTube mide la intro en los primeros 30 s, y nada llevaba de los cortos al largo.

- **Adelanto** (opcional, `montaje.adelanto = {ref: "Pk.eN", texto: "…"}`): los primeros 3–9 s del video son un momento
  alto que ya está grabado (una cita, una confesión), cortado de su escena; después entra el gancho. `texto` son las
  palabras literales **como las dice la voz** (las cifras en palabras). No es voz nueva y la escena completa sigue en su
  sitio. YT8 lo revisa (escena que queda en el video, ni gancho ni cierre, duración). No anuncia nada: es la historia.
- **Teaser** (`youtube.py teaser <TRABAJO>`): un 9:16 de ≈ 20 s con el arranque de la Parte 1 ya entregada (hasta el
  final de una escena, 12–26 s) y una pantalla final «Video completo · En YouTube». Deja `salida/teaser.mp4` y
  `teaser.md` con su texto. Se publica como Reel, TikTok y Facebook el día del largo (en una serie anterior al
  2026-12-05, también como Short): a YouTube va solo el video completo.
## Gates

| Gate | Qué exige |
|---|---|
| YT1 | Cada escena de cada parte, una vez y en orden, en los capítulos de su parte. Cada parte en uno o más capítulos seguidos (2026-12-05): uno que no es el primero de su parte empieza donde empieza su acto 2 o 3, y así una serie de 2 partes junta los ≥ 3 capítulos de YouTube (el borrador ya los parte); títulos de ≤ 60 caracteres. El gancho de la parte 1 se usa. Toda op que no sea usar lleva `razon` |
| YT2 | Las marcas del formato corto se quitan. Nada de «Sígueme», «parte» con ordinal, «capítulo» ni anuncios en la voz que queda (en la voz nueva, tampoco P2/META_PROMESA) |
| YT3 | Puentes de 1–2 oraciones de ≤ 160 caracteres, con hechos `confirmado | una_fuente`, una foto de la serie y un titular de 1–7 palabras. Sus números pasan V2 |
| YT4 | Cada hecho una vez (`reprise` ≤ 3, con razón). Sin frases de ≥ 8 palabras repetidas. Una presentación y una glosa por persona y por sigla (tras 5 min, un recordatorio es aviso) |
| YT5 | Lo que sigue a un corte no abre con «Eso», «Ese», «Su»… sin `ancla` (aviso) |
| YT6 | Cortes en silencios de ≥ 80 ms, sin partir un nombre. Una cita no se recorta. ≤ 3 `revozar` |
| YT7 | 8–20 min. Cada capítulo de ≥ 60 s |
| YT8 | Promesa global de una oración, con una forma del catálogo, pagada en el último 40 % |
| YT9 | 1920×1080, márgenes del 16:9, −14 LUFS ±1.5, pico ≤ −1 dBTP |
| YT10 | Miniatura 1280×720, ≤ 5 palabras, texto ≥ 120 px a 1920 (≥ 18 px a 320×180), cifra con respaldo |
| YT11 | Título ≤ 100 caracteres. Descripción sin anuncios, ≤ 5,000 caracteres. ≥ 3 capítulos, el primero en 0:00 y cada uno de ≥ 10 s |
| YT13 | Cada cifra o año que dice la voz se ve en una pieza de la mesa, cuando se dice (`plano --check`) |
| YT14 | Cada oración trae un golpe (una pieza, un subrayado o un paso del tablero) cuyo `dice` está en la voz, y ningún hueco pasa de 6 s. La cámara y una foto repetida no cuentan |
| YT15 | Una foto ≤ 2 veces en el video y a ≥ 180 s de su otra aparición |
| YT16 | Cada pieza con su respaldo: foto con ficha y crédito; recorte con titular y extracto literales de una nota ya leída; documento con la frase en el PDF; números dichos por la voz o en los datos; uno que la voz no dice y solo sale de un hecho `una_fuente` o `en_disputa` falla: tiene que venir de un hecho `confirmado` o de una cifra verificada\|ajustada (m447, `scripts/pruebas/youtube_plano.py`). Una foto de personas en un proceso solo sobre una oración que nombra a alguien |
| YT17 | Que no sea relleno: ≥ 50 % de las oraciones con pieza nueva; ≥ 35 % de las piezas son archivo real (aviso bajo 50 %); ≥ 4 tipos por capítulo; ≤ 2 rótulos de solo texto seguidos |
| YT18 | Carga: la mesa dura 4–45 s y lleva ≤ 12 piezas; dos piezas no entran a menos de 0.3 s; un tablero va solo en su mesa; ≤ 1 documento grande por mesa y la mesa cabe a escala ≥ 0.8 sin que una pieza tape > 15 % de una de las tres anteriores (si no, se parte en dos; m172). Una pieza con `x`, `y` fija solo esa: las demás se acomodan sin taparla (m451) |
| YT19 | Ninguna escena lleva saltos de cámara |
| YT20 | Maqueta 3D, forma: `set` que existe, `estilo` del catálogo con motor disponible, `piezas`, `protagonista` que es una pieza, cámara con la primera clave sin `dice`, eventos con `dur`, marcas con `lugar` y `texto`; no en una escena tablero |
| YT21 | Maqueta 3D, concordancia: cada `dice` de su cámara, sus eventos y sus marcas lo dice la voz de esa mesa; las claves de cámara, en orden |
| YT22 | Un solo estilo de maqueta por video |
| YT23 | Maqueta 3D, carga: mesa de 5–45 s, ≤ 3 golpes; ≤ 2 maquetas por capítulo y ≤ 4 por video |
| YT24 | `maqueta3d.py check --pieza --lienzo 1120x1080` en 0 fallas (los gates M3D del motor, reenviados) |
| YT25 | Un solo acento al frente (m237, el MV13 del vertical con sus dos niveles: `youtube_hf.revisar_acento` sobre `mesa.acentos_a_la_vez` y `mesa.acento_compite`): falla si una cifra comparte el acento con otra o con un bloque (nota, chip de lista, etiqueta de red) mientras las dos siguen al frente (una pieza deja el frente con el velo de 3 piezas encima o el barrido); otras dos piezas en acento, aviso; `crema` solo en `cifra` y `termino` (el 16:9 la dibuja en crema) |

| YT26 | (aviso) Portada A: con la foto de la primera escena en fichas, el primer golpe de la primera mesa es esa foto en el cuadro 0 y se ve ≥ 1 s antes de la segunda pieza (`youtube_hf.revisar_portada`) |

YT12 (fondo liso medido en píxeles) se retiró el 2026-11-13 junto con el YT14 viejo.

## Entrega

`series/<fecha>-<slug>/youtube/` contiene:
- `video.mp4` (fuera de git);
- `miniatura.png` (y las variantes);
- `caption.md` (título y descripción con los capítulos, listos para copiar, y cómo subirlo);
- `subtitulos.srt`;
- `fuentes.md` (las de cada parte, por capítulo: para el primer comentario; con una maqueta 3D, una línea «Geodatos: …»
  con su atribución, m191);
- `montaje.json`, `capitulos.json` y `contacto.png`;
- `guion.json` (`tipo: youtube`).

Queda registrado en `memoria/youtube.json` (M20).
