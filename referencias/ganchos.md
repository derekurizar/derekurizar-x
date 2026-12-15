# Ganchos de /video: catálogo, reglas y evidencia

El gancho es la escena 1: decide en 1–3 segundos si alguien deja de deslizar. Esta guía es la fuente única para el
agente que los escribe (`video-gancho`, `referencias/roles/video-gancho.md`), el crítico que elige
(`video-critico`, «Selección de gancho») y el guionista que construye el resto del video encima. Las reglas que se pueden
medir viven en código (`scripts/video.py ganchos --check` y `guion --check`; la apertura, en `scripts/aperturas.py`); las
demás las juzga el crítico.

**Por qué existe** (2026-10-23): los cinco primeros videos abrieron igual, con «En Guatemala + una cifra suelta» (8,000
kilos, 168 bebés, 23 lugares, 2,000 vehículos, 4.7 presos). Una investigación con cuatro agentes encontró que eso
reúne los dos errores más comunes del contenido informativo: **abrir con contexto en vez de tensión** y **dar la cifra
sin un referente**.

**Corrección (2026-12-15, 110 ganchos medidos):** lo que fallaba era la cifra suelta, no las dos palabras. «En
Guatemala, …» con un sujeto y un verbo detrás retiene a los 3 s lo mismo que las demás aperturas (tabla de §1), y al
usuario le gusta: dejó de estar vetada (R3). El problema pasó a ser el contrario: abrió 21 de los últimos 30 videos 3D,
porque R9 rota la **familia** y nadie rotaba la forma de la frase. De ahí la **apertura** (§2b, R16–R18).

## 1. Lo que dice la evidencia

Fuerza de la evidencia: **A** = fuente oficial o estudio revisado · **B** = práctica documentada de creadores con
resultados · **C** = opinión o blog sin método. Casi no hay datos publicados de retención por tipo de gancho: lo firme
es poco y se usa como regla; lo demás, como criterio.

| Hallazgo | Fuerza | Fuente |
|---|---|---|
| Una cifra con su comparación (razón, ranking, cambio de unidad) se entiende, se estima y se recuerda mejor que sola; el efecto dura semanas | A | Barrio, Goldstein y Hofman, CHI 2016 ([MSR](https://microsoft.com/en-us/research/?p=215388)); Riederer y otros, CHI 2018 ([MSR](https://www.microsoft.com/en-us/research/?p=594019)); «escalas concretas», Chevalier y otros, InfoVis 2013 ([aviz](https://aviz.fr/concretescale)) |
| Cada palabra negativa sube los clics ≈ 2.3 %, cada positiva los baja ≈ 1 %; la tristeza suma, el miedo resta, la ira no cambia nada (105,000 titulares) | A (titulares, no video) | Robertson y otros 2023, *Nature Human Behaviour* ([PDF](https://epub.ub.uni-muenchen.de/94951/1/s41562-023-01538-4.pdf)) |
| Mucha gente ve sin sonido: el texto en pantalla debe contar el gancho; di de qué va el video pronto, sin cebo | A | Mosseri, Instagram ([Inman](https://news.inman.com/2025/03/07/head-of-instagram-reveals-secrets-to-social-media-success/)); guía de Meta ([Marketing Dive](https://www.marketingdive.com/news/facebook-offers-tips-for-converting-tv-ads-to-mobile/448510/)) |
| La propuesta en ≤ 3 s, el gancho en ≤ 6 s, 5–10 palabras por segundo en texto (guía para anuncios) | A (anuncios) | TikTok Ads ([guía](https://ads.tiktok.com/help/article/creative-best-practices)) |
| Desde el 31-mar-2025 cada repetición de un Short cuenta como vista: el bucle final → inicio vale | A | YouTube, vía [Brandwatch](https://social-media-management-help.brandwatch.com/hc/en-us/articles/26214254055709-YouTube-Changes-to-Views-Counts-on-Shorts) |
| La curiosidad funciona cuando la respuesta llega; un titular en forma de pregunta genera expectativas más negativas que uno que anuncia lo que viene | A (lab.) | Kang y otros 2009 ([PDF](https://www.cmu.edu/dietrich/sds/docs/loewenstein/WickCandleLearning.pdf)); Brod 2019 ([PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6803639/)); [Journalism.co.uk](https://www.journalism.co.uk/readers-perceive-question-based-headlines-more-negatively-study-shows/) |
| Texto, imagen y voz dicen lo mismo («triple hook»); 3–5 palabras grandes; contexto → «pero» → giro | B | Kallaway ([resumen](https://opentools.ai/youtube-summary/how-to-create-irresistible-hooks-and-blow-up-your-content)) |
| Entrar directo, no narrar lo que ya se ve | B | Jenny Hoyos ([Demand Curve](https://www.demandcurve.com/newsletters/growth-newsletter-187)) |
| Los explicadores en español con más vistas señalan algo concreto (un lugar, un objeto, un mapa) antes de la cifra y la traducen a escala humana en la misma oración; le hablan a una persona («usas», «tu cocina») | B (correlación) | El Orden Mundial, Johnny Harris, Vox, VisualPolitik, Curiometro (frases en §5) |
| Temas duros: entrar por el espacio o el objeto, no por los cuerpos; exhibir presos, «son animales» o el superlativo sin fuente restan credibilidad | B | críticas a Luisito Comunica en el CECOT ([Publimetro](https://www.publimetro.com.mx/entretenimiento/2024/02/09/luisito-comunica-es-criticado-por-exhibir-a-prisioneros-del-cecot/)); INDH Chile ([The Clinic](https://www.theclinic.cl/2016/10/04/gendarmes-en-picada-contra-programas-de-tv-al-interior-de-la-carcel-la-privacion-de-libertad-no-puede-ser-un-show/)) |
| Movimiento y sonido en el primer segundo, cortes cada 2–4 s, voz desde el cuadro 0 | C | consenso de guías sin método |

### Lo que mide esta cuenta (`/analyze-improve`, 2026-11-03, 21 piezas)

Fuerza **A** para esta cuenta: son sus propias curvas por segundo de TikTok Studio y el «visto» de YouTube (n pequeño:
se vuelve a medir en cada análisis; `metricas.py rendimiento` y la sección «Rendimiento real» del digesto).

| Gancho | Retención a 3 s (TikTok) | Tiempo medio | Ejemplos |
|---|---|---|---|
| Sujeto que se reconoce + vacío | 62–69 % | 35–49 s | «Dos creadores, una caja» (Cajita Feliz, 39K), «Líquido para el lago» (Amatitlán, 37K), «Molía trigo, no pollo» (Campero, 18K), «El médico del café» |
| Cifra sola o fórmula genérica | 28–43 % | 6–17 s | «6 de cada 7», «Casi 2 mil», «Solo 102 condenados», «8,402 kg», «430», «¿Sabías que…?» (Duolingo) |

- El primer segundo: con foto a sangre se va el 11–17 %; con la cifra sobre fondo oscuro, el 39–45 %.
- Por familia: misterio, personaje y paradoja (62–66 %) por encima de contraste, pregunta y escala (37–42 %). Por
  visual: foto 62 %; llenado, figuras y pareja 33–40 %. Estos números los confunde el tema (marcas frente a datos
  públicos), así que no prohíben ninguna familia. Lo que sí sale constante es el sujeto, y de ahí nace **R14**.

### Por apertura (2026-12-15, 110 piezas; `metricas.py rendimiento --por apertura`)

Cómo abre la voz (§2b), con las medianas de TikTok. La columna de solo `/video-3d` quita la diferencia entre formatos:

| Apertura | n | A 3 s | A 10 s | Vistas/día | Solo /video-3d: n · 3 s → 10 s · vistas/día |
|---|---|---|---|---|---|
| `en_guatemala` «En Guatemala, …» | 22 | 60 % | 33 % | 1,157 | 19 · 60 % → 33 % · 1,646 |
| `lugar` «Bajo una ladera de…» | 12 | 60 % | 40 % | 1,627 | 9 · 60 % → 41 % · 2,455 |
| `sujeto` «La Cajita Feliz tiene…» | 61 | 58 % | 38 % | 833 | 8 · 62 % → 40 % · 2,721 |
| `deictico` «Así… / Este… / Mira…» | 7 | 58 % | 38 % | 1,278 | 6 · 57 % → 38 % · 1,408 |
| `condicional` «Si …» | 3 | 61 % | 37 % | 247 | 3 · 61 % → 37 % · 247 |
| `pregunta` | 2 (las dos «¿Sabías que…?») | sin curva | — | 66 | — |
| `por_que`, `tu` | 0 | nunca se publicó | | | |

- **A los 3 s no hay diferencia** (57–62 %): ninguna apertura gana ni pierde el primer golpe.
- **A los 10 s «En Guatemala, …» queda abajo** (33 % frente a 38–41 %, y menos vistas por día dentro de los 3D). Es la
  retención que mejor acompaña a las vistas (`promesas.md`, P5). Con 19 piezas y temas distintos es una pista, no una
  regla: no veta nada, pero es otra razón para alternarla.
- **La pregunta abierta no tiene datos propios**: lo único medido son dos «¿Sabías que…?», una fórmula genérica (R14).
  Los primeros «¿Por qué…?» son una apuesta que se mide con este mismo corte.

Lo que **no** está probado y no se usa como regla: «el 71 % decide en 3 s», «≥ 70 % de visto frente a deslizado»,
«+18 % con un whoosh». Para saber qué funciona con esta cuenta, la **versión B** (§7) compara dos ganchos del mismo video
en «Visto frente a deslizado» de YouTube Studio.

## 2. Familias (`familia`)

Cada candidato prueba un **mecanismo** distinto. Los ejemplos son del hilo de cárceles: Pavón tiene 4,464 presos en un
penal para 960, el país 23,382 para 6,842 espacios, 16,540 (7 de cada 10) sin lugar, puesto 9 de 209 y una granja al
515 %.

| familia | Mecanismo | Plantilla | Ejemplo (pantalla · voz) | Visuales |
|---|---|---|---|---|
| `contraste` | rompe una expectativa que el propio gancho plantea | lo esperado → «pero» → lo real, con las dos cifras | «Hecha para 960» · «Esta cárcel se construyó para 960 personas. Pero en 2025 tenía 4,464.» | llenado, pareja, cifra |
| `paradoja` | una frase que choca con lo que se cree; las cifras van en pantalla | «hay más X que Y», «X baja y Y sube» | «Más presos que lugares» · «En las cárceles de Guatemala hay más presos sin lugar que con lugar.» | pareja, figuras, cifra |
| `lugar` | señala algo concreto antes de la cifra («Esto es…») | lugar u objeto → la cifra traducida | «Pavón» · «Esto es Pavón, en Fraijanes. Lo hicieron para 960 personas y tenía 4,464.» | lugar, llenado, cifra |
| `escala` | traduce la cifra a algo que se ve en 1 s | «Donde cabe 1, hay 3», «7 de cada 10» | «Presos: 7 de 10» · «En las cárceles de Guatemala, 7 de cada 10 presos no tienen un lugar en la cárcel.» | figuras, llenado, pareja |
| `tu` | segunda persona: el espectador es el protagonista; escala doméstica | «Tu…», «Si tú…», «Imagina…» y la cifra en tu escala | «1 lugar, 3 presos» · «Imagina tu cuarto, hecho para uno, con tres personas adentro: así están las cárceles de Guatemala.» | figuras, llenado, pareja, cifra |
| `pregunta` | predicción que se contesta enseguida | pregunta específica + respuesta con cifra en el mismo gancho | «Para 960. ¿Cuántos hay?» · «Un penal para 960 personas. ¿Cuántas hay adentro? 4,464.» | cifra, pareja, llenado |
| `ranking` | comparación social con fuente | «De N, solo K…», «el puesto X de N» | «Cárceles: 9 de 209» · «De 209 países, solo 8 tienen cárceles más llenas que Guatemala.» | cifra, lugar |
| `resultado` | el final primero, luego el cómo | el resultado con su referente | «Pavón ×4.7» · «Pavón tiene casi cinco presos por cada lugar: así se llegó ahí.» | cifra, pareja, figuras |

Una familia no es una frase hecha: la del ejemplo no se copia (el crítico la coteja con «Frases ya usadas», C11).

## 2b. Aperturas: cómo abre la voz

La **familia** es el mecanismo (o, en `/video-3d`, el evento del segundo cero). La **apertura** es la forma de la
primera frase que se oye, y es independiente: un contraste puede abrir con «En Guatemala, …», con una pregunta o con el
lugar. **No se declara**: `scripts/aperturas.py` la deriva del texto (`python3 scripts/aperturas.py "<voz>"`), así que
vale también para todo lo ya publicado.

| apertura | Forma | Ejemplo | Cuándo |
|---|---|---|---|
| `en_guatemala` | «En Guatemala, …» + sujeto y verbo | «En Guatemala, dos ríos entran al lago de Atitlán y ninguno sale al mar.» | el hecho es del país entero o sorprende por pasar aquí; nunca con la cifra justo detrás (R14) |
| `por_que` | «¿Por qué…?» | «¿Por qué la zona 20 de Guatemala no existe?» · «¿Por qué en Guatemala se le dice chapín a la gente?» | hay un porqué **verificado** que el video paga (R18): un nombre, una costumbre, una rareza |
| `pregunta` | otra pregunta abierta: quién, cuánto, cómo, de dónde | «¿Quién decide cuánto cuesta el gas en Guatemala?» | la respuesta es un hecho o una cifra verificados que el gancho calla (R18) |
| `sujeto` | el nombre primero | «La Cajita Feliz tiene dos creadores.» | el sujeto se reconoce solo (marca, persona, lugar famoso) |
| `deictico` | «Así…», «Este…», «Mira…» | «Así bajó el volcán de Fuego por esta barranca de Guatemala.» | lo que se nombra está en el cuadro 0 |
| `condicional` | «Si …» | «Si el Volcán de Agua soltara su ladera, Guatemala vería bajar un río de lodo.» | escenarios e hipótesis con respaldo |
| `tu` | segunda persona | «Si vives en la capital de Guatemala, tu agua sube de un pozo.» | el dato toca la vida del espectador; nunca en un tema sensible (F5) |
| `lugar` | el lugar concreto antes que el país | «Bajo una ladera de Zunil, en Guatemala, hay agua a 290 grados.» | el lugar es la imagen; «Guatemala» va dentro de la frase (R6) |

- **Entre las 5 opciones** (R16): ≥ 4 aperturas distintas, siempre una `en_guatemala` y siempre una pregunta abierta
  (`por_que` o `pregunta`). Si lo verificado no trae un porqué que contestar, `ganchos.json` lo dice con
  `"sin_pregunta": "<razón>"`: lo que no se pudo verificar no se pregunta.
- **En el feed** (R17, **solo aviso**): el digesto lista cómo abrieron las últimas 6 piezas; la opción que sería la 3.ª
  igual seguida, o la 4.ª de las últimas 6, sale marcada «REPITE» en `ganchos --opciones` y en la pregunta al usuario.
  Nada se bloquea: el usuario elige.
- **La pregunta abierta se paga** (R18): el candidato trae `respuesta {dato, texto}` (un id verificado y la respuesta
  entera, que el gancho no adelanta); en el guion, `gancho.respuesta {dato, texto, pista_en: 2, pago_en}`: la escena 2
  da la primera pista y la respuesta completa llega en el último tercio. No es la familia `pregunta` de §2, que se
  contesta dentro del mismo gancho (R8).
- **Lo que pide cada flujo**: `/video`, `/historia`, `/serie`, `/departamento` y `/video-3d`, las dos (una «En
  Guatemala» y una pregunta); `/explica`, solo la pregunta (su ancla es la moneda: «en Guatemala» nunca va junto a un
  número de ejemplo); `/congreso`, `/noticia-express` y `/noticia-express-historia`, solo la «En Guatemala» (una sola
  parada: la pregunta es opcional). De **apertura fija**, fuera de R16–R17: `/sabias` («¿Sabías que…?»), `/pueblo-100`
  («Si Guatemala fuera un pueblo de cien…») y los escenarios hipotéticos (el condicional).
- «En Guatemala, » cuesta ≈ 0.9 s de los 4 s de la primera oración: lo que sigue va corto, y la cifra en la segunda.

## 3. Visuales (`visual` y `visual_datos`)

El visual es lo que se ve en el cuadro 0 y lo que el pulgar entiende antes de leer. Todos sus números llevan respaldo:
el id de la cifra (`"pen-c02.partes[1]"`) o una expresión `calculo`; un literal solo vale si está en `datos.json`.

| visual | Qué se ve | `visual_datos` | Cuándo |
|---|---|---|---|
| `cifra` | la cifra grande y la línea (golpe.html) | — | la cifra ya trae su referente en pantalla («×4.7», «9 de 209») |
| `llenado` | un contenedor con la capacidad ya llena de puntos; al decir el total, los puntos lo desbordan y el contador sube | `{capacidad, total, unidad}` (0 < capacidad < total; `unidad` ≤ 24) | capacidad frente a ocupación, presupuesto frente a gasto, lo previsto frente a lo real |
| `pareja` | dos bloques de área proporcional; el primero entero, el segundo crece al decirlo | `{a: {valor, etiqueta}, b: {valor, etiqueta}}` (etiquetas ≤ 24) | dos magnitudes comparables: con lugar frente a sin lugar, Guatemala frente a la región |
| `figuras` | N personas; las K primeras se encienden al decir «K de cada N» | `{de_cada: [K, N], etiqueta, calculo}` (N 2–100; el `calculo` da K/N·100 o N/K) | proporciones de personas |
| `foto` | una foto a sangre del sujeto (el lugar, el objeto, la gente), con la pantalla en el chip y la línea entera desde el cuadro 0 (video/noticia.html, como en /historia) | `{foto: "gan-f01", etiqueta}` (una foto verificada en `<TRABAJO>/fotos/`, bajada con `historia.py foto`; etiqueta ≤ 30) | siempre que haya una foto con licencia: en esta cuenta retuvo 62 % a los 3 s frente a 33–40 % de los visuales de datos (m055) |
| `lugar` | los 22 departamentos; al nombrar el lugar cae el pin, el departamento se enciende y la cámara se acerca | `{depto, etiqueta}` (nombre o GTxx; etiqueta ≤ 30, p. ej. «Pavón · Fraijanes») | la familia lugar y los rankings territoriales |

El visual y la pantalla van juntos: con un visual, la pantalla es corta («Hecha para 960») y el visual cuenta el resto.
El icono (`icono`) va solo con el visual `cifra`.

**Cómo se ven** (estilo Noche, `referencias/diseno/sistema.md`; las mismas reglas en `golpe.html`, `gancho.html` y
`noticia.html`):
- Fondo casi negro de la paleta con grano fijo; el visual está entero desde el cuadro 0 (R12) y lo que la voz aún no
  dice espera en crema al 26–55 %, nunca invisible.
- **El acento es el dato del gancho, y solo él**: la cifra de la pantalla y la parte del visual que la cuenta son la
  misma cosa (en `cifra`, la cifra; en `llenado`, lo que desborda; en `pareja`, el bloque que crece; en `figuras`, las
  K encendidas; en `lugar`, el departamento del pin). Contenedor, el otro bloque, las demás figuras y el mapa van en
  crema.
- Cifras, nombres y años en Archivo condensado 900 en mayúsculas; la línea, en Archivo 800 crema, entra palabra a
  palabra con la voz; etiquetas y crédito en JetBrains Mono 600. Nada en Instrument Serif. Se escriben en caja normal:
  la página pone la caja.
- `foto` (`/historia` y `/video`): la foto **a sangre** con brillo 0.45–0.6 y una sombra del color
  del fondo arriba y abajo; la línea se enciende en el acento (`realce`) cuando la voz la dice.
- Mientras la pantalla dice lo mismo que la voz, no hay subtítulo (sin subtítulo doble).

## 4. Reglas

| # | Regla | Dónde |
|---|---|---|
| R1 | **Se cuenta en silencio**: `pantalla` (una cifra o ≤ 4 palabras, ≤ 24 caracteres) y `linea` (≤ 8 palabras, ≤ 60) se leen solas y **nombran de qué o de quién se habla** («Penal para 960», no «960 lugares»; «presos» o «cárcel» en pantalla, no solo en la voz); la familia `pregunta` termina en «?» | gate (forma) + crítico (sujeto) |
| R2 | **Referente**: la cifra nunca va sola. Pantalla y línea traen dos cifras, «K de cada N», «×N», «de 209», «por lugar», o el visual es llenado, pareja o figuras | gate |
| R3 | **Tensión primero**: la voz no abre con la institución ni con el anuncio del tema («Según…», «Hoy les cuento», «En este video», «Hablemos», «El Ministerio / La Dirección / El Sistema…»). «En Guatemala, …» **sí vale** desde el 2026-12-15 (usuario; §1): es una apertura del catálogo (§2b) | gate |
| R4 | **Triple alineación**: la voz dice las palabras clave de la pantalla y los números del visual (o la pantalla los muestra); la oración que dice la pantalla lleva verbo (`verbo`) | gate |
| R5 | **3 segundos**: primera oración ≤ 4 s (≈ 62 caracteres ya en palabras), voz del gancho ≤ 6 s (bajó de 7.5 s el 2026-11-03: las escenas de gancho de 5.4–5.7 s perdieron 48 puntos, las de 7.7–8.6 s, 75–80), T1 antes de 6.5 s | gate |
| R6 | **Guatemala en ≤ 6 s**: dicha o leída en el gancho o en la primera oración de T1; el script no antepone «En Guatemala» (abrir con ella es una decisión del gancho: §2b) | gate |
| R7 | **Honestidad temporal**: «hoy / ahora / actualmente» solo con datos del año en curso; si no, el periodo («en 2025 tenía»). El presente sin esas palabras («hay», «así están») con un dato viejo lo marca el crítico | gate + crítico |
| R8 | La `pregunta` se contesta con una cifra dentro del mismo gancho | gate |
| R9 | **Rotación sobre el feed** (2026-11-14): la familia no repite la de las últimas 2 piezas ni el visual el de la última, **de cualquier flujo** (`video.piezas_feed`: videos, historias, partes de serie, explicaciones, sabías, congreso y 3D; el público ve un solo feed; el digesto los lista). Las piezas de visual fijo (/historia, partes de serie de motor historia y /congreso, que siempre abren con foto) no bloquean el visual de la siguiente | gate |
| R10 | Cada gancho trae al menos un número con respaldo en sus primeros segundos (pantalla, línea, visual o voz) | gate |
| R11 | **Encuadre**: pérdida y tristeza sí, miedo no; sin morbo, sin deshumanizar («personas presas», no «reos peligrosos»), sin superlativo sin fuente; ninguna palabra que el dato no dice («duermen», «camas», «celdas de 3×3») | crítico |
| R12 | **Primer cuadro lleno**: la cifra o el visual están desde el cuadro 0 (miniatura del feed y vuelta del bucle) | render + aviso V15 de `revisar` |
| R14 | **Sujeto reconocible** (medido, §1): la `pantalla` nombra a alguien o algo (la marca, la persona, el lugar, el objeto), nunca es solo una cifra («Penal para 960», no «960»); la primera oración de la voz dice el sujeto antes que la primera cifra («La Cajita Feliz tiene dos creadores», no «Seis de cada siete…»); ni pantalla, ni línea ni voz abren con una fórmula genérica («¿Sabías que…?», «¿Te has preguntado…?», «Esta es la historia…», «Datos de…»). Tras «En Guatemala, …» se mide igual: «En Guatemala, 1,911 niñas…» abre con la cifra; «En Guatemala, las niñas…» no. `/sabias` exento (su pantalla es fija, S2); en un gancho dictado por el usuario queda de aviso | gate (`video.py`, `historia.py`) + crítico (que el sujeto se reconozca) |
| R13 | — retirada (2026-11-14, con el modo mito) | — |
| R15 | **Nada de parte contado llano** (m287, Tortrix): la voz, la pantalla y la línea no narran como hecho un hecho `en_disputa` ni un alegato, una estimación o una opinión («Tortrix nació para los escolares» era lo que dijeron sus gerentes); va atribuido en la misma oración («dicen sus gerentes…») o se elige otro momento. Solo en `ganchos --check` de `/historia` y de las series sobre su motor: el gancho ya elegido no se tumba en el guion | gate (`historia.py ganchos --check`) |
| R16 | **Las opciones abren distinto** (2026-12-15): entre los candidatos, ≥ 4 aperturas distintas (§2b), una «En Guatemala, …» y una pregunta abierta, o `sin_pregunta` con su razón; lo que pide cada flujo, en §2b. El gancho que dicta el usuario (`gu`) no cuenta | gate (`ganchos --check`, todos los flujos) |
| R17 | **La apertura rota, con aviso**: la que sería la 3.ª igual seguida o la 4.ª de las últimas 6 piezas del feed (cualquier flujo, sin los de apertura fija) sale marcada «REPITE». **Nunca falla**: el usuario elige (2026-12-15) | aviso (`ganchos --check`, `--opciones`, `--elegir`, `--usar`; `guion --check` en 3D) |
| R18 | **La pregunta abierta se paga**: empieza con un interrogativo (ni sí/no ni fórmula), se lee en silencio (pantalla o línea con «?»), trae `respuesta {dato, texto}` con un `dato` verificado (nunca `una_fuente`, `en_disputa` ni de parte) y no adelanta un número de la respuesta. En el guion: `gancho.respuesta.pista_en` = 2, `pago_en` en el último tercio y en una escena que dice la respuesta; la promesa no lleva la forma `pregunta` (una sola pregunta abierta a la vez) | gate (`ganchos --check` y `guion --check`) |

R16 y R18 rigen para lo preparado desde el 2026-12-15 (`video.APERTURAS_DESDE`); lo empezado antes conserva sus reglas.

La voz del gancho se oye una vez: una letra suelta la lee el script por su nombre («la t» → «la te», m310) y una sigla
con «&» va por su nombre completo o «E y N» (m284).

Fuera de reglas, para elegir entre candidatos: un gancho que funciona en la cuenta de otra persona sobre otro tema no
basta; gana el que mejor contesta **¿qué ve el pulgar en el segundo 1 y por qué se queda en el 3?**

## 5. Frases reales de referencia (forma, no texto)

- El Orden Mundial: «Rusia está dentro de Europa. Y no, no te voy a hablar de la guerra de Ucrania. Te lo explico con un
  mapa en un minuto.» (afirmación que choca + plazo; el «te lo explico» anuncia el video, y una promesa de este
  framework ya no lo hace: P2 en `referencias/promesas.md`)
- VisualPolitik: «Desde 2018 España ha ganado 2,6 millones de habitantes, pero solo ha construido 690.000 viviendas. Casi
  cuatro personas nuevas por cada casa nueva.» (contraste + escala humana en la misma oración)
- Vox: «Instant ramen… the number one sold item at prison commissaries.» (objeto cotidiano como puerta a la cárcel)
- Johnny Harris: «Quiero mostrarte este mapa de los 54 países que participaron en un programa secreto…» (mapa + cifra)
- Curiometro: «Hay una cárcel donde el Estado no te da una celda, te la vende.» (paradoja con mecanismo)
- Contraejemplo (7.9k vistas): «Los centros carcelarios han sobrepasado en un 100 % su capacidad» (contexto, cifra sin
  referente, institución como sujeto).

## 6. Cómo se elige

1. `video-gancho` escribe 5 candidatos de familias distintas en `ganchos.json`, al menos 2 con un visual que no sea
   la cifra sola, **con ≥ 4 aperturas distintas, una «En Guatemala, …» y una pregunta abierta** (R16, §2b), y pasa
   `python3 scripts/video.py ganchos <TRABAJO> --check`.
2. `video-critico` (modo selección) los mira **en silencio** (pantalla, línea y visual) y luego con la voz; puntúa
   `silencio, referente, tension, alineacion, honestidad, novedad` (1–5; `novedad` mira también la apertura: una que
   «REPITE» en el feed no es nueva) y aplica R11; escribe `seleccion.json` con el
   ganador y el segundo **recomendados**. En `/historia`, `reserva` (no regala una revelación del encuadre) sustituye a `referente`
   (ver `referencias/roles/video-critico/historia.md`).
   **El usuario elige** (2026-11-03): el workflow se detiene con los 5 y la recomendación; la sesión muestra
   `ganchos --opciones` (cada opción dice cómo abre y si «REPITE»), pregunta y escribe la elección con `ganchos --elegir <id>` (o el usuario dicta el suyo: candidato
   `gu`, `args.gancho_usuario`). `args.auto` deja la recomendación del crítico.
3. Si el crítico dejó arreglos para el ganador o el segundo, `video-gancho` los aplica (mismo id, familia y visual) y
   vuelve a pasar el gate: el guionista no puede tocar la escena 1.
4. El guionista corre `video.py ganchos <TRABAJO> --usar` (el ganador pasa a la escena 1; si abre una pregunta, su
   `respuesta` pasa a `guion.gancho.respuesta` y el guionista le pone `pista_en` y `pago_en`: R18) y escribe el resto sin
   tocar el gancho. El gate del guion comprueba que la escena 1 sea la elegida y repite R1–R10 con T1 a la vista (R6).

## 7. Versión B

El segundo lugar queda en `ganchos.json`. `python3 scripts/video.py variante <TRABAJO>` arma `variante_b/` con el mismo
video salvo la escena 1 y la voz de esa escena sola (≈ 100 créditos); al terminar, `variante --cerrar` deja
`salida/video_b.mp4` y `entregar` lo copia junto a `video.mp4`. Se publican las dos versiones y se compara «Visto frente a
deslizado» (YouTube Studio) o la retención a 3 s (TikTok): con el tiempo, esa comparación reemplaza a las reglas C.
