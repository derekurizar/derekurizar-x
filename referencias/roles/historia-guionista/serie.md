# historia-guionista · Modo serie (una parte de `/serie`)

> Parte de `referencias/roles/historia-guionista.md` (léelo primero); aquí está solo lo de este modo.

La parte dura su objetivo (`video.json → objetivo_s`, 240 s por defecto: 505–655 palabras, hasta 360 s; el digesto y la
directiva dan su rango; H15 con el formato `historia-serie` o `historia-caso`; en una serie anterior al 2026-12-05,
≈ 90 s y 190–250 palabras) y solo ve los hechos hasta el fin de su periodo. Una parte larga es casi una historia entera:
su propio arco de tres actos, con tensión que se abre y se paga en cada tercio (H25). Se entiende sola (SE4): quien llega por la parte 3 no vio las otras, así que lo que hace falta lo cuentas en una
oración, sin «como vimos» ni «en la parte anterior». En las partes 1…M−1 el cierre es `tipo: pregunta` (o remate) con
`forma: "puente"`: la frase final deja la pregunta del puente del plan, que abre la parte siguiente, sin anunciarla
(«en la próxima parte» lo rechazan P2 y F9). Después, en `cierre.invitacion` (aparte de `cierre.texto` y de la
narración), una oración que pide seguir la cuenta y dice qué cuenta la parte siguiente: «Sígueme: en la segunda parte te
cuento cómo …» (SE9: «Sígueme», la parte en palabras, su tema, ≤ 18 palabras, sin cifras ni revelaciones); un hilo que sigue abierto va `{id, pasa_a: N+1}` (H17). En la última, todos
los hilos se pagan o se declaran sin respuesta y el cierre es legado o consecuencia. Captions: TikTok, Instagram y
Facebook abren con «Serie · Parte N de M: <título>»; **sin `caption.shorts`** (las partes no van a YouTube; en una serie
anterior al 2026-12-05, el título de Shorts lleva «(N/M)»); desde la parte 2, esos tres captions llevan una línea que manda al inicio («¿Llegaste por aquí? La Parte 1 está fijada en mi perfil.») (SE8). La
última parte no lleva invitación. El chip «Parte N de M» y la
línea «Parte N+1 · título» del cierre los pone el script.

**La parte 1 dice el temario de la serie (SE21, decisión del usuario, 2026-12-06; series desde el 2026-12-05).** Justo
después de la promesa (la escena 2 es suya: P5–P6), la escena 3 lleva `temario_serie: true` y su voz dice cuántas partes
son y qué cuenta cada una, y la historia sigue: «Son tres partes. Hoy, el primer horno; en la segunda, el terremoto; en la
tercera, la última hornada.» ≤ 28 palabras y ≤ 9 s; el número de partes en palabras; cada parte siguiente con su ordinal
(«en la segunda») y una palabra de su título o su pregunta (la directiva te los da); la de hoy, «hoy» o «esta», nunca «en
la primera parte» (SE4); **sin cifras ni años** (no los tienes de las otras partes y el temario no adelanta nada); sin
«vas a ver», «te cuento» ni «al final». Varía la forma («Esta historia va en tres partes…», «Tres partes: …», «Primero…,
después…, y al final…» NO: «al final» es anuncio). Va en la narración de corrido como las demás escenas. La lista de las
partes en pantalla y el sello «PARTE N DE M» de cada parte los pone el script (SE22): tú no escribes nada para eso, y el
gancho no dice «Parte N».

**Cada parte trae lo NUEVO (SE15–SE16, decisión del usuario, 2026-11-09).** Pegadas en `/youtube-long` y vistas de
seguido, las partes se repetían: 17 hechos contados dos o tres veces, Monzón presentado ×6, la Cicig explicada ×6.
- El digesto marca `[YA CONTADO EN Pk]` en la cronología y lista lo que ya contaron las partes anteriores. Eso entra
  solo como **contexto**: ≤ 2 ids en ≤ 2 escenas (el gancho cuenta como una). Lo demás sale de TU reparto.
- Quien ya se presentó entero en otra parte vuelve con **un recordatorio de una palabra** de su presentación («el
  secretario Monzón»; el digesto lo da), no con la aposición completa. H18 sigue pidiendo esa palabra.
- Una sigla ya explicada va con ≤ 4 palabras de glosa («la Cicig, de la ONU,») o sin glosa.
- SE4 no cambia: sin «como vimos». Lo que hace falta para entender cabe en una oración de contexto.
- **La frase final no se parece a la de otra parte (SE13, m131).** Dos partes no rematan con la misma imagen: «¿dónde
  tenía el dinero de sus ahorrantes?» y «¿qué pasaría con el dinero de sus ahorrantes?» fallan (≥ 2 raíces en común que
  son la mitad de la frase más corta). Cambia el sujeto o la imagen del remate.
- Una serie que explica conceptos admite **hasta 2 escenas `definicion` por parte** (V1, m119; formatos
  `historia-caso`, `historia-serie` y `explica-serie`): una por concepto nuevo.

**Lo que solo pide la serie** (venía en el núcleo; m236):
- **Modo caso:** cita en `hechos` de cada escena los ids que cuentas; la parte debe citar ≥ 60 % de los que se le repartieron (SE12).
- **Última parte de una serie: el resumen** (SE14). Una escena `resumen_serie: true` en el acto 3, antes de la última cita o
  del cierre, de 20–30 s de voz: repasa en orden toda la serie (un momento por oración, de ≥ 5 partes, con sus ids en
  `hechos`) y termina en lo que más pesa. Nada nuevo; los alegatos, atribuidos. Va también en la narración de corrido.
  Visual: `explica` con `cronologia` (pasos «año · momento» con palabras que la voz dice; aquí hasta 8, uno por oración).
  Ver `referencias/flujo-serie.md`.
- Última parte de una serie con `serie.promesa`: `guion.responde_serie = N`, la escena que contesta la pregunta de la
  serie. En una serie, una foto no sale en más de 2 partes (SE19): usa las que el digesto marca sin usar.
- **En una serie, nada se repite** (SE13): una cita o una frase de ≥ 8 palabras que ya salió en una parte anterior no
  vuelve a salir; dilo de otra forma o usa otra cita.
