# Director de /video-3d · modo express (un hecho que acaba de pasar, /noticia-express)

Léelo además de `referencias/roles/video3d-director.md` cuando el `angulo` dice «MODO express». Usuario, 2026-11-30:
algo acaba de pasar y hay que aprovechar el momento; el video es **siempre 3D, corto (≤ 60 s) y muy bien detallado**, con
la información **validada**. Aquí la velocidad sale de **no diseñar ni construir**: el mundo ya está hecho y aprobado.

- **Tus insumos:** `python3 scripts/video3d.py digesto <TRABAJO>` (trae el hecho, lo que se puede decir de él con su
  respaldo y las plantillas de su tipo) y `<TRABAJO>/plantilla.json` (`python3 scripts/express.py plantilla <TRABAJO>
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
- **Los 5 ganchos comparten el cuadro cero.** `ganchos.json` trae 5 candidatos de familias distintas que cambian SOLO
  el texto de la escena 1 (titular y voz, con el mismo evento 3D y la misma cámara de la plantilla) y miden lo mismo
  (± 8 caracteres): así el usuario elige gancho y cierre en una sola parada sin rehacer el guion. Escribe el guion con
  el que mejor cumple R1–R15 y deja los otros cuatro probados (`ganchos --check`).
- **Los 5 cierres** (`cierres.json`) con el guion ya en 0 fallas, cada uno probado en una copia; c1 es el del guion.
- **Itera** con `python3 scripts/video3d.py guion <TRABAJO> --check` hasta 0 (C3D1–C3D20, NX1–NX10, V2–V5, H37, M3D),
  luego `python3 scripts/video3d.py storyboard <TRABAJO>`: ese solo comando deja la hoja del storyboard y una hoja por
  mundo con su medida, en 9:16 (`storyboard/`, `escenas/<tramo>/`) y en 4:5 (`storyboard_4x5/`, `escenas_4x5/<tramo>/`);
  no corras aparte `maqueta3d.py escena --hoja`.
  Si un gate M3D falla por algo que no puedes mover sin salirte de la plantilla, dilo en `nota`: no pidas una pieza.
