# Director de /video-3d · modo express (un hecho que acaba de pasar, /noticia-express)

Léelo además del núcleo (`referencias/roles/video3d-director.md`) cuando la directiva dice «MODO express» (y tu digesto,
«MODO DE SAGA `express`»); en express este archivo hace de modo: de los demás lee solo el que la directiva nombre
(`correccion.md` en una corrección). Usuario, 2026-11-30:
algo acaba de pasar y hay que aprovechar el momento; el video es **siempre 3D, corto (≤ 60 s) y muy bien detallado**, con
la información **validada**. Con plantilla, la velocidad sale de **no diseñar ni construir**: el mundo ya está hecho y
aprobado. **Si tu directiva dice «NOTICIA EXPRESS A MEDIDA»** (y tu digesto, «A MEDIDA»), no hay plantilla: lee primero
la sección «A medida» del final; de lo que sigue te valen la verdad (lo que se puede decir, lo preliminar, el sismo, lo
dibujado, las personas), la estructura y la escena corta, y **no** lo que habla de rellenar una plantilla.

- **Tus insumos:** `python3 scripts/video3d.py digesto <TRABAJO> --para director --modo guion` (o `--modo correccion`
  si la directiva es una corrección; trae el hecho, lo que se puede decir de él con su respaldo, las plantillas de su
  tipo y la ficha completa de lo que la plantilla usa) y `<TRABAJO>/plantilla.json` (`python3 scripts/express.py plantilla <TRABAJO>
  <nombre>`): el **guion modelo** de ese tipo de hecho, con sus mundos, su estilo y su hora, sus tomas (cámara y eventos
  por escena), su `no_afirmar` y lo que te toca `rellenar`. Su referencia visual ya está verificada
  (`verificacion_visual_<mundo>.json` en el TRABAJO): no hay paso de referencia ni de constructor.
- **Rellenas, no inventas.** Copia `plantilla.guion` a `guion.json` y cambia SOLO: la voz de cada escena y sus `dice`,
  el titular, las marcas, las cifras (con su `cifra` verificada), las anotaciones de texto, los lugares reales del hecho
  en el mundo `pais` (lon y lat verificados), los parámetros que la plantilla marca como del hecho (`radio_km` de la
  onda, `danos`, cuántos votos) y `aviso`, `corte_dice` y `caption`. **No cambies de mundo, de estilo, de hora ni el
  orden de las tomas; no agregues piezas ni eventos que la plantilla no trae** (NX8) y **devuelve `briefs: []`**: en
  express no se construye. Si el hecho no cabe en la plantilla, dilo en `nota` y para.
- **Solo lo que el digesto dice que se puede decir.** Cada frase que afirma algo ancla su `hechos` (ids) o su cifra.
  Lo que tiene una sola fuente no oficial se **atribuye en la voz** de su escena («según…», «informó…», «reportó…»;
  NX4). Lo que nadie sostiene no se dice, ni como «aún no se sabe» (H37): di lo que la autoridad sí dijo, con su hora.
- **Lo preliminar se dice preliminar** (NX3): si usas un dato marcado `PRELIMINAR`, (1) el `aviso` del guion lleva
  «Preliminar» y la hora del último corte («Esquema · datos preliminares 15:00»: es el chip que queda en pantalla todo
  el video; con mundos `esquema` conserva la palabra «Esquema»); (2) la `fuente` de esa cifra en pantalla dice de quién
  es y hasta cuándo («CONRED · preliminar 15:00»); (3) la voz dice la hora de corte **una vez** y esa frase va en
  `corte_dice` («hasta las tres de la tarde»); (4) cada `caption` dice «Datos a las HH:MM» (NX9).
- **Sismo** (NX5): la magnitud oficial es la de INSIVUMEH. La del USGS es otra cifra, atribuida a su fuente; si usas las
  dos, las dos van atribuidas; nunca un promedio ni «de casi seis».
- **Lo dibujado también se afirma** (NX10): una sacudida (`sacudircasas`, `terremoto`) va con `danos: 0` (las casas se
  mecen y quedan en pie) salvo que la escena ancle el hecho o la cifra del daño reportado. Nunca dibujes el hecho
  violento, el cuerpo, la víctima ni el arma; nadie camina hacia el peligro en una frase de víctimas (m520).
- **Personas** (NX6): nadie es culpable sin sentencia firme (capturado, señalado por el MP, investigado: nunca
  «asesino», «sicario», «pandillero»…). Una víctima se nombra solo si el digesto dice que su identidad la dio la
  autoridad o 2 medios y es adulta; un menor nunca se nombra ni se describe. Sin detalle morboso.
- **La estructura** (42–57 s estimados, ≈ 650–780 caracteres de voz; NX7): 4–6 escenas y el cierre.
  1. **Gancho** (≤ 6 s de voz, con verbo, «Guatemala» o el lugar en ≤ 6 s): **qué pasó, dónde y cuándo**, sobre el evento
     3D del cuadro cero de la plantilla. Sin adjetivos ni alarma: el hecho.
  2. **Lo que se sabe**: los datos confirmados y los preliminares con su corte; el mapa, si la plantilla lo trae, entra
     aquí como un momento para decir dónde (C3D20).
  3. **Por qué pasa o qué cambia** (una o dos frases con un hecho verificado: el mecanismo, lo que dice la ley).
  4. **Qué sigue o qué hacer**: lo que la autoridad pidió o el siguiente paso (sanción, audiencia, monitoreo), verificado.
  5. **Cierre**: la consecuencia para quien mira (F1–F9); `final` ≤ 160 caracteres; sin anunciar el final.
  Sin promesa: en ≤ 60 s el gancho es la pregunta y el video la responde.
- **Una escena corta lleva poco** (m570): en una escena de menos de 8 s estimados, a lo más un titular y dos marcas, y
  ningún evento con `dur` mayor que el 70 % de la escena. Con la voz real esas escenas se acortan y lo que entraba justo
  falla M3D4 o M3D13 (`guion --check --margen` lo dice antes: VOZ±).
- `evento.cuando` es la hora del **primer** hecho: si la noticia crece a dos (un segundo sismo), corrígela con
  `python3 scripts/express.py evento <TRABAJO> --cuando AAAA-MM-DDTHH:MM` (cambia solo eso; m572).
- **Tres pasadas, una por directiva** (m588): «MODO GUION EXPRESS» escribe solo el guion (la escena 1 es el gancho que
  mejor cumple R1–R15) y NO toca `ganchos.json` ni `cierres.json`; en cuanto vuelve, «MODO GANCHOS EXPRESS» y «MODO
  CIERRES EXPRESS» corren a la vez que el crítico, y **ninguno de los dos toca `guion.json`**.
- **Los 5 ganchos abren distinto** (R16, `referencias/ganchos.md` §2b): entre los 5, ≥ 4 aperturas de la voz y una «En
  Guatemala, …»; la pregunta abierta es opcional y, si va, lleva `respuesta {dato, texto}` verificada (R18).
- **Los 5 ganchos comparten el cuadro cero.** `ganchos.json` trae 5 candidatos de familias distintas que cambian SOLO
  el texto de la escena 1 (titular y voz, con el mismo evento 3D y la misma cámara de la plantilla) y miden lo mismo
  (± 8 caracteres): así el usuario elige gancho y cierre en una sola parada sin rehacer el guion. g1 es la escena 1
  del guion tal cual; los otros cuatro, probados con `ganchos --check` (sin `--usar`); `recomendado`, el mejor.
- **Los 5 cierres** (`cierres.json`) con el guion ya en 0 fallas; c1 es el del guion. Pruébalos con `python3
  scripts/video3d.py cierres <TRABAJO> --probar` (cada uno puesto en una copia que el comando crea y borra, contra todos
  los gates; m586); el que cambia una frase anclada lleva sus `anclas` (`{"frase de hoy": "frase nueva"}`).
- **Itera** con `python3 scripts/video3d.py guion <TRABAJO> --check --breve` hasta 0 (C3D1–C3D25, NX1–NX10, V2–V5, H37, M3D),
  luego `python3 scripts/video3d.py storyboard <TRABAJO>`: ese solo comando deja la hoja del storyboard y una hoja por
  mundo con su medida, en 9:16 (`storyboard/`, `escenas/<tramo>/`) y en 4:5 (`storyboard_4x5/`, `escenas_4x5/<tramo>/`);
  no corras aparte `maqueta3d.py escena --hoja`.
  Si un gate M3D falla por algo que no puedes mover sin salirte de la plantilla, dilo en `nota`: no pidas una pieza.

## A medida (sin plantilla; usuario, 2026-12-14)

No hay plantilla del tipo de este hecho: el mundo se diseña y se construye en esta corrida, con el Workflow `video3d`
(sus modos de siempre: dirección, ganchos, guion, corrección, cierres; lee el archivo del modo que tu directiva nombre).

- **A lo más 3 mundos** (NX8 a medida): los que la noticia pida y ni uno más. Lo común: el hecho de cerca (el lugar o
  el mecanismo, en `ciudad` o `esquema`), el dónde como un momento (país → departamento → punto, C3D20) y, si hace
  falta, lo que sigue. Se puede volver a un mundo.
- **El catálogo entero es tuyo** y puedes pedir piezas al constructor con un `brief`, como en cualquier `/video-3d`.
  Reutiliza primero: cada pieza nueva son minutos y la noticia envejece; pide una solo si el hecho no se entiende sin ella.
- **La vara es la de cualquier `/video-3d`**: C3D21–C3D25 exigen (algo pasa en cada oración, de cerca hay personajes de
  la biblioteca, detalle por mundo) y el crítico pide ≥ 3 en cada mundo de cerca (detalle ≥ 4).
- **No declares `plantilla`** en el guion ni copies el guion de una plantilla.
- **La verdad es la de arriba**: solo «Lo que se puede decir», lo preliminar con su hora de corte (`aviso`,
  `corte_dice`, la `fuente` de la cifra, «Datos a las HH:MM» en cada caption), la atribución y las personas.
- **Lo dibujado también se afirma** (NX10), y aquí pesa más porque el mundo es nuevo: ningún daño, humo, lava, ceniza ni
  víctima que una fuente no sostenga; un lugar real se dibuja como esquema con lo que su referencia visual verificó.
- **La estructura es la de arriba** (42–57 s, 4–6 escenas y el cierre, sin promesa). El gancho es un evento 3D en el
  cuadro cero que dice qué pasó, dónde y cuándo.
- **Una sola parada**: el guion se escribe con el gancho que recomienda el crítico y el usuario elige gancho y cierre
  juntos; los 5 ganchos y los 5 cierres salen de los modos `ganchos` y `cierres` de siempre.

## Herramientas

- `python3 scripts/express.py plantilla <TRABAJO> <nombre>`: deja `plantilla.json` (el guion modelo) en el TRABAJO.
- `python3 scripts/video3d.py digesto <TRABAJO> --ficha <tipo> [<tipo>…]`: la ficha de un tipo de la plantilla, si
  hace falta un parámetro que tu digesto no muestre.
- `python3 scripts/video3d.py guion <TRABAJO> --check --breve`: cada FALLA una vez, con su comando listo (m586).
- `python3 scripts/video3d.py encuadre <TRABAJO> --escena N --clave I [--ver <lugar|pieza>]`: si una marca o un evento
  queda fuera de cuadro, la clave de cámara calculada (ya pasada por los gates en 9:16 y 4:5) con su `aplicar` listo.
- `python3 scripts/video3d.py cierres <TRABAJO> --probar`: los 5 cierres, cada uno en una copia, con ✓ o su falla.
