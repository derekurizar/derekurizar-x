# /video-3d: la maqueta que vuela

Un video vertical 100 % en 3D (9:16 + 4:5, de 45 s a 3 min como los demás videos; `--duracion S`, 20–180, por defecto 45; C3D9 falla por encima de 180 s estimados o reales): un mundo simple (el relieve del país, una ciudad, una plaza)
que una cámara recorre mientras la voz cuenta, con una capa 2D encima (titular, pines que siguen al 3D, cifras,
subtítulos). Sirve cuando **el lugar o el mecanismo se entienden mejor viéndolos moverse** (2026-11-15; antes: «cuando el
lugar es la información»): una falla que cruza el país, una ruta, una cuenca, un cierre vial; o cómo se forma una cola,
cómo viaja una señal, cómo se llena un embalse (un mundo `esquema`, genérico, con el aviso «Esquema»). Si ni el lugar ni
el mecanismo lo piden, es otro flujo.

Decisiones del usuario (2026-11-14):

1. **Motores:** three.js dentro de HyperFrames para unos estilos, Blender + capa 2D de HyperFrames para otros. El
   estilo decide el motor. Remotion quedó fuera.
2. **Un estilo por mundo** (2026-11-16; antes «uno por video»): con varios mundos cada uno puede tener el suyo y cambia solo con el mundo. Lo elige el orquestador; si no está seguro
   (`estilo.confianza: "baja"`), le muestra al usuario el mismo cuadro en los dos o tres candidatos y pregunta.
3. **Dentro de la maqueta la cámara se mueve** (la excepción a la cámara quieta de la mesa de archivo).
4. **El gancho manda y todo concuerda:** lo que se ve es lo que la voz está diciendo.
5. Otros flujos (/historia, /serie, /explica, /youtube-long) pueden alojar una maqueta dentro de su mesa de archivo:
   el realizador la declara en `plano.json` y se renderiza con el **modo pieza** del motor (`maqueta3d.py pieza`, el
   mundo y sus pines en el lienzo que pida el anfitrión). Ver «La maqueta» en `referencias/flujo-mesa.md`. Una maqueta
   de escala `esquema` puede explicar un mecanismo dentro de la mesa (como una animación `explica`); lo que el catálogo
   no tiene, el realizador lo pide con un brief y el Workflow `plano` lo pasa al constructor una vez.
6. **Tantos mundos, eventos y escenas como la historia necesite** (usuario, 2026-11-15): un video puede pasar por varios
   mundos (la finca en esquema → la ruta en el mapa del país → el muelle) sin volver a uno a mitad del video (C3D13; el cierre sí puede volver al del gancho); cada mundo con su estilo si hace sentido.
   Contrato: «Varios mundos: tramos» en `referencias/diseno/maqueta3d.md`.
7. **«Maqueta · no a escala» no es obligatorio.** El aviso sale solo cuando el guion lo pide (`aviso`); el pie con las
   fuentes de los geodatos sí va siempre.
8. **El mapa es un momento** (usuario, 2026-11-30, sobre «Chixoy hasta tu casa»: 62 de 101 s iban sobre el mapa del
   país con líneas; «primero puede ver algo en 3D mostrando cómo es en realidad y quizá solo un momento el mapa con las
   líneas para entenderlo»). Lo que la voz nombra y tiene cuerpo (una presa, una planta, unas torres, un edificio, una
   calle) se ve **de cerca y en 3D, como es** (un mundo `esquema` o `ciudad`, con su referencia visual); el mapa del
   país (un mundo `pais`) entra después, unos segundos, para decir **dónde**. Solo se queda más cuando lo que se cuenta
   **es** el territorio: algo que lo cruza o lo cubre (una falla, una tormenta, una ruta larga, una frontera, un dato
   por departamento). Gate C3D20, abajo; `/relieve` es un mapa por definición y no entra.

Contrato del motor: `referencias/diseno/maqueta3d.md`. Scripts: `scripts/video3d.py` (guion, voz, tiempos, audio,
entrega) y `scripts/maqueta3d.py` (gates M3D, cuadros sueltos, render).

## Pasos

| # | Paso | Comando |
|---|---|---|
| 1 | Preparar (con `--desde` reutiliza las cifras verificadas de una pieza ya investigada); la paleta (`--paleta`, por el tinte del tema, H8p) o `--musica-tema` (que trae la suya) es obligatoria y se valida antes de crear nada | `video3d.py preparar <slug> --tema "…" --musica-tema <tema>` |
| 2 | Investigar y verificar lo que falte, incluidos los geodatos (qué se dibuja y de dónde sale); `historia.py digesto --para investigador\|verificador --eje <eje>` y `hechos --check` sirven en un TRABAJO 3D (sin fotos) y los agentes los corren. Brief: «El brief de la investigación», abajo | agentes de /historia; `video3d.py datos --sumar` (también los años de las fechas: `anio-AAAA`) |
| 3 | Dirección visual por frase (idea visual, criterio, escala, estilo, mundo, el verbo del catálogo por oración); lo que falta, al constructor | Workflow `video3d`: `video3d-director` → `maqueta-constructor` |
| 3b | **Referencia visual:** un verificador por mundo de cerca (cómo se ve el lugar, qué pasa ahí, con qué; lo que no se puede afirmar) → `verificacion_visual_<mundo>.json` | Workflow `video3d`: `historia-verificador` (≤ 3 a la vez) |
| 4 | Ganchos: 5 candidatos con su cuadro renderizado; el crítico recomienda y **el usuario elige** (y el estilo, si la confianza es baja) | Workflow: `ganchos --check --cuadros` → para con `elegir_gancho` |
| 5 | Guion: la narración de corrido primero; luego las escenas y el `caption` por plataforma | Workflow: el director, `guion --check` (C3D1–C3D20, V2–V5, H37, M3D1–M3D21; los dos rangos salen de `video3d.C3D_ULTIMO` y `maqueta3d.M3D_ULTIMO`, y W15 de `check_workflows.py` falla si una guía o un workflow escribe otro) |
| 6 | Storyboard: un cuadro por clave de cámara y evento (y uno en el cruce de cada fundido), más **una hoja y la medida de cada mundo** en `escenas/`; limpia sus carpetas antes de escribir | Workflow: `storyboard` (`--sin-escenas` deja solo la hoja) |
| 7 | Crítico (retención, concordancia y oficio: 3C14 con `video3d.py efectos` y la hoja 4:5) y cierre: **el usuario elige el cierre** | Workflow: `video-critico` en «Modo 3D» → 5 cierres (`elegir_cierre`) |
| 7b | **Revisión de escenas:** una hoja por mundo y su medida; el crítico puntúa detalle, vida, realismo y claridad; ≤ 2 vuelve al director o al constructor. Las mejoras probadas se aplican solas | `video3d.py storyboard` (deja también las hojas de escena, 9:16 y 4:5) · Workflow |
| — | **Retoque visual** (la voz ya existe): cambia solo lo que se ve; lo que el crítico ve se corrige en la misma corrida (una pasada del director; `correcciones` suma lo que se vio en las hojas) y, si algo cambió, el crítico vuelve a mirar solo esos mundos (`segunda_lectura`: los puntajes del retorno son los de después de corregir). Con 5 o más mundos de cerca en `mundos`, el director trabaja de 3 en 3 | Workflow con `desde: "retoque_visual"` + `notas` [+ `mundos`, `correcciones`] |
| 8 | Voz (ElevenLabs, El Faraon 4), lote por lote. La escucha independiente (V11) ya no es un paso suelto: la corre `producir` | `voz --plan` → MCP → `descargar --estado` por lote (o `--nodos` si el estado llegó en el chat); si el MCP se cae: `voz-mcp.md` § «Si el MCP se cae a mitad» |
| 9 | Tiempos reales (si un gate M3D falla, se ajusta lo que se ve con `aplicar`, nunca a mano; ver «`aplicar`», abajo) | `tiempos` · `aplicar` |
| 10 | Render en 9:16 y 4:5 | `render` |
| 11 | Montaje: voz, música del tema con ducking, efectos, −14 LUFS; `.srt` y portada | `montar` |
| 9–12 | **En un comando** (m592): la cadena de producción y, al terminar, la entrega, el registro, el costo y `validate` | `producir <TRABAJO> --entregar` (`tiempos` → `escuchar` → `render` → `montar` → `entregar` → `memoria.py --video3d` → `costo.py --registrar` → `validate.py`; nunca en una maqueta ni con voz falsa) |
| 12 | Entrega en `videos3d/<fecha>-<slug>/` y registro (M21), paso a paso | `entregar` → `memoria.py --video3d <entrega>` → `costo.py --registrar` → `make validate` |

### El brief de la investigación (paso 2)

Los agentes de /historia esperan un `encuadre.json`; en /video-3d no lo hay, así que su directiva lo dice todo (m249):

- **Investigador** (`historia-investigador`, uno por eje): «TRABAJO = sesiones/video3d-<slug>, eje `<eje>`. No hay
  encuadre.json: lo que hay que buscar es este brief. Corre `historia.py digesto <TRABAJO> --para investigador --eje
  <eje>` (en un TRABAJO 3D imprime los ids libres del eje, los dominios propios y las reglas sin fotos). Escribe
  `hallazgos_<eje>.json` con ids `<eje>-hNN` (hechos) y `<eje>-cNN` (cifras), cita literal guardada con `historia.py
  leer`.»
- **`historia.py digesto`: úsalo en la investigación, no en la referencia visual** (m594: una guía decía «úsalo» y otra
  «no lo corras»). En el paso 2 sirve a los dos agentes (`--para investigador` y, ya con `hallazgos_<eje>.json`, `--para
  verificador`). El verificador de la **referencia visual** (paso 3b) trabaja solo, sin `hallazgos_visual-<mundo>.json`:
  ahí el digesto falla, y por eso su directiva dice que no lo corra. En `/noticia-express` el digesto es el de
  `express.py`.
- **Verificador** (`historia-verificador`): «… escribe `verificacion_<eje>.json` con los MISMOS ids `<eje>-hNN` y
  `<eje>-cNN` (no inventes otros: H1 falla), cada uno con `estado` (confirmado, una_fuente, en_disputa, no_confirmado),
  `fuentes[{url, medio, archivo, cita, fecha}]`, `valor` y `unidad` en las cifras. **Cada número que la voz pueda decir
  va en su propia cifra**, aunque salga de la misma cita: el numerador, el denominador y el porcentaje («68 de 70 peces»
  y «97.14 %» son tres cifras) (m327). Una cifra derivada lleva `calculo`.»
- **Fuente propia** (m486, m507, m518): el sitio de la empresa, el gremio o la institución de la que trata el video
  (`eegsa.com`, `agies.org`, `guatecana.com`) es fuente primaria de lo que dice de sí misma y se declara con
  `video3d.py preparar --dominio-propio <dominio>` (o añadiendo la lista `dominios_propios` a `video3d.json`): `historia.py
  leer <url> --trabajo <TRABAJO>` y `hechos --check` la cuentan como «empresa». Ya no hace falta un `encuadre.json` a mano.
- **Geodatos** (m473, m493): OSM/Nominatim/Overpass solo sirven como `lugares` aproximados, nunca como fuente de un
  hecho; un geodato medido (una distancia, un largo) se respalda con el set de `design/sets3d` y su `calculo`: cifra
  `una_fuente` con `tipo_hecho: "estimacion"`, `calculo` y `fuentes: [{archivo: "design/sets3d/<set>/<capa>.json", medio}]`
  (sin cita). Un rango va como `valor: [mínimo, máximo]` (m474).
- **Sumar:** `video3d.py datos <TRABAJO> --sumar verificacion_<eje>.json` lee ese archivo tal cual (m325): `confirmado`
  y `una_fuente` entran como `verificada` (`una_fuente: true` la segunda), con `valor_final = valor` y la url, la cita y
  el archivo de la primera fuente que cuente (las marcadas «NO CUENTA» se ignoran; `texto` hace de `concepto` si falta);
  `en_disputa` y `no_confirmado` quedan fuera con un aviso. Suma también el año de cada hecho fechado (`anio-AAAA`).

### Escenarios hipotéticos («¿Qué pasaría si…?», 2026-11-18)

Un escenario que no ha ocurrido tiene sus propios agentes, para no mezclarse con las reglas de /historia (donde todo
pasó): `hipotesis-investigador` ⇢ `hipotesis-verificador` (`referencias/roles/hipotesis-*.md`). Cada hecho lleva
`escenario.papel`: `calculado` (norma, plan o estudio oficial que ya lo proyecta), `dependencia` (qué depende de qué en
Guatemala), `precedente` (lo más cerca que llegó el país, como prueba a mitad del video), `referencia` (el mismo
escenario en otro país, con su `pais`, nunca trasladado) y `proyeccion` (lo que dice un experto, atribuido). El
director lee su modo `referencias/roles/video3d-director/hipotesis.md`: el gancho va en condicional y sin la fecha de
un precedente. Los archivos son los mismos (`hallazgos_<eje>.json`, `verificacion_<eje>.json`, `datos --sumar`).

### Modos pueblo y relieve: las sagas (`/pueblo-100`, `/relieve`; usuario, 2026-11-19)

Dos sagas que se explotan sin pista: el comando busca el tema (un `ideas-explorador`), lo verifica y produce. **El tema
no elige la escena: la elige la FORMA del dato verificado** (`scripts/video3d_modos.py`, que llaman `preparar --modo`,
`video3d.py forma` y `guion --check`). Las cifras traen `serie` y `clave` (y `orden`, `flujo` o `dentro_de` cuando
aplica); `forma` escribe `<TRABAJO>/forma.json` con las escenas posibles y los números exactos que el guion usa.

| Modo | Mundo y piezas | Escenas (la forma del dato) | Gates |
|---|---|---|---|
| `pueblo` | `esquema` (receta plaza) con la pieza `pueblo` (100 personas; 1,000 si el dato es < 1 %; `objeto: casa` si es de hogares) y el evento `gente` | P1 un porcentaje · P2 partes que suman 100 (resto mayor: 100 exacto) · P3 dos grupos (dos pueblos) · P4 etapas (el embudo) · P5 hogares o de cada 1,000 · P6 un dato dentro de otro · P7 flujos de un año · P8 edades (pirámide) · P9 deciles (la fila del dinero) · P10 «tú» | PB1 hay pueblo · PB2 1,000 solo si hace falta · PB3 cada número sale de una cifra · PB4 montones de los deciles |
| `relieve` | `pais` (set guatemala, exageración 2–3) con la pieza `mapadato` (los 22 departamentos, o los municipios de UN departamento, pintados sobre el relieve) y el evento `mapear` | R1 gradiente · R2 peor que el país · R3 uno por uno · R4 el peor se levanta (gancho) · R5 mejoró o empeoró (dos años) · R6 un departamento por dentro (municipios) | RL1 hay mapa, por municipio con departamento · RL2 valores verificados y crudos · RL3 `antes` de otra serie · RL4 cada nombre pegado a su unidad |

- **Relieve sin barras** (usuario, 2026-11-19): el mapa visto desde arriba, cada unidad con su forma y su borde; el que
  tiene el problema se levanta como bloque (paredes y sombra) y lleva su nombre (anotación `etiqueta` en el lugar que
  publica la pieza, `mapa.gt16`). **Nunca los 340 municipios a la vez:** por municipio se entra a un departamento.
- Los límites salen de la capa `divisiones` del set (geoBoundaries, CC BY 3.0 IGO; 22 departamentos y 340 municipios,
  `build_set3d.py guatemala --capa divisiones`); el pie nombra «geoBoundaries». Ids: `video3d_modos.py ids`.
- El director lee su modo (`referencias/roles/video3d-director/pueblo.md` o `relieve.md`); el kicker lleva el número de
  episodio de la saga (el digesto lo cuenta de `memoria/videos3d.json → modo`). Pruebas sin render:
  `python3 scripts/pruebas/video3d_modos.py`. Lienzo de diseño aprobado: https://claude.ai/artifact/K1aJzJBTXkGSRD11enkauK.

## La orquestación (Workflow `video3d`, 2026-11-15)

Desde el 2026-11-15 la dirección, los ganchos, el guion y el `maqueta.json` no los escribe la sesión a mano (cerró m193):

| Fase | Quién | Qué deja |
|---|---|---|
| Dirección | `video3d-director` (opus; `referencias/roles/video3d-director.md`) | `direccion.json`: idea visual, criterio (`lugar` o `mecanismo`), escala (`pais`, `ciudad`, `esquema`), estilo con `razon` y `confianza`, mundo, borrador y **la dirección por frase**: para cada oración, el verbo visual del catálogo que la cuenta; `briefs[]` con lo que falta |
| Constructor | `maqueta-constructor` (opus; `referencias/roles/maqueta-constructor.md`), uno por brief, ≤ 3 a la vez | un módulo nuevo del vocabulario (`video/maqueta/<clase>/<tipo>.js` + ficha), probado con `scripts/maqueta_modulo.py check` (lint, pureza, hojas de día y de noche con la cámara que encuadra el ejemplo a su `distancia_m`; `--estilo`, `--hora`, `--mira lon,lat`; `necesita` en la ficha suma piezas al ejemplo; borra de `sesiones/_modulos/<tipo>/` solo lo suyo) y registrado (`registrar` reusa el check que pasó con los mismos archivos); o «ya existía» |
| — | el usuario | el estilo, si la confianza es baja (`elegir_estilo`, cuadros en `estilos/<id>/`) |
| Ganchos | el director (el único que tiene el estilo, el mundo y el catálogo: más simple que darle a `video-gancho` un modo 3D) | `ganchos.json` + hojas (`ganchos --check --cuadros`) |
| Selección | `video-critico` (selección del gancho 3D) | `seleccion.json`; luego **el usuario elige** (`elegir_gancho`) |
| Guion | el director | narración, `direccion.json` final, `guion.json`, `guion --check` en 0, `storyboard`; un brief nuevo va al constructor UNA vez |
| Crítica | `video-critico` en «Modo 3D» (≤ 2 pasadas; el director corrige) | `critica.json` |
| Cierres | el director | `cierres.json` (5, cada uno probado en una copia con `guion --check`); **el usuario elige** (`elegir_cierre`) |
| Antes de la voz | el director (y el constructor, una vez, si una mejora pide una pieza) | solo al reanudar con `args.cierre`, `args.mejoras_aprobadas` o `args.correcciones_texto`: el cierre elegido en el guion, las mejoras aprobadas, el caption rehecho desde ese cierre, `guion --check` y `storyboard` → `listo_para_voz`. **Al 2026-12-01 esta fase tiene 0 corridas reales** (auditoría de /video-3d, m594): es el camino, pero su primera corrida real es un piloto y hay que mirar su retorno con cuidado; su recorrido (paradas, `reanudar`, qué directivas cambian) se prueba con agentes simulados en `scripts/pruebas/video3d_workflow.py` |

Paradas y cómo se reanuda (siempre con `resumeFromRunId`):

- **`reanudar`, listo para copiar** (m589). Cada parada devuelve `reanudar`: los args de esa corrida **tal cual** más
  lo que la parada pide, con un marcador `<…>` donde decide el usuario (`{"trabajo": …, "tema": …, "gancho":
  "<el id del gancho que elija el usuario>"}`). La sesión lo copia entero, llena los marcadores y relanza; un marcador
  sin llenar detiene el Workflow con un error. Ya no se repiten los args a mano: la caché de un Workflow es posicional
  por (directiva, opciones), y si al reanudar falta un arg que entra en una directiva (`datos`, `pistas`, `estilo`),
  esa llamada y todo lo que sigue se rehacen (el guion: 7.6 M de tokens de mediana). `elegir_cierre` trae además
  `reanudar_opcional` (`mejoras_aprobadas`, `correcciones_texto`): se suman solo si el usuario los pidió.
- **`reintento`: forzar solo la fase que falló** (m589). Una fase que agota sus reparaciones repite su rechazo desde la
  caché aunque la causa ya esté arreglada fuera (un gate, un script, un dato): relanzar con los mismos args no sirve y
  una corrida nueva lo rehace todo (sismo-tiquisate: 9.4 M perdidos). El error de la fase termina con «REANUDAR» y los
  args ya armados: `reintento: {"<etiqueta>": N}` (la etiqueta del agente que falló: `guion`, `critica-1`,
  `antes-de-la-voz`…; también vale `reintento: N` con `reintento_en: "<etiqueta>"`). El Workflow suma «REINTENTO N» a
  la directiva de **esa** llamada: lo anterior sale de la caché y ella corre de nuevo. Los reintentos viajan en
  `reanudar`: no se quitan en las reanudaciones siguientes (quitarlos cambia otra vez esa directiva). Un reintento que
  no toca ninguna llamada sale en `avisos`. `faltan_datos` fuera del primer guion (con lo construido, en las
  correcciones aprobadas o antes de la voz) se reanuda así, con el reintento de esa fase ya puesto, y **no** con otro
  `args.datos` (que rehacía el guion).

- `elegir_estilo`: `args.estilo` = el id elegido, o `{mundo: estilo}` cuando va uno por mundo (la `propuesta_por_mundo`
  que devuelve la parada, tal cual); el director lo copia a `mundos.<id>.estilo` (m349).
- `faltan_datos`: la sesión suma lo verificado con `datos --sumar` y reanuda con `args.datos`.
- `construir` (m369): el guion solo falla por gates M3D que arregla una pieza (trae `briefs`); el constructor no los
  resolvió en la corrida. Se construye (o se ajusta la pieza) y se reanuda con `args.pistas` = lo que se hizo o se midió;
  `args.pistas` llega también al MODO GUION en cualquier reanudación.
- `corregir` tras la crítica (m363): el usuario revisa `faltas_pendientes`; si las aprueba, `args.correcciones_aprobadas`
  (`true`, o el texto de lo que aprobó) hace que el director las aplique en una pasada y el Workflow sigue a las mejoras
  probadas y a los 5 cierres, sin otra crítica.
- `elegir_cierre` (ola I: m469, m477, m496, m498, m505): `args.cierre` = el id (`c1`…`c5`) o el texto que dicte el
  usuario; `args.mejoras_aprobadas` = `true` o los números de las `mejoras` sin probar que aprobó; `args.correcciones_texto`
  = lo que quiera cambiar del texto. Con los demás args tal cual (los de `reanudar`), todo lo anterior sale de la caché
  y corre solo la fase «Antes de la voz», que devuelve `listo_para_voz` con `corregidas[]` y `sin_aplicar[]`.
- **Las capas de `plano` no son una parada propia** (m594): la pregunta («todas las capas o la versión limpia», abajo)
  la hace la **sesión** dentro de una parada que ya existe. Si `plano` es candidato en `elegir_estilo`, ahí, junto con
  el estilo; si el Workflow no paró por el estilo (confianza alta) y algún mundo va en `plano`, en `elegir_gancho`, que
  entonces trae `capas_plano` y un marcador en `reanudar.pistas`: la respuesta («capas de plano: limpio, sin curvas ni
  batimetría») viaja en `args.pistas` y el director la pone en `mundo.capas` al escribir el guion. Con `args.auto` no
  hay parada: decide el director.
- **Briefs** (m478, m532, m499): los que piden el mismo objeto (`tipo_sugerido`) van a un solo constructor; las piezas y
  los objetos se construyen antes que los eventos, que reciben lo ya registrado; un brief con `modificar: true` cambia
  un módulo que ya existe. Con el estilo en duda, los cuadros de `estilos/` se rehacen con las piezas ya construidas
  antes de preguntar (m538).
- **Retoque visual acotado** (m544): `args.solo_mundos` (ids, de cualquier escala) deja la crítica y sus correcciones en
  esos mundos; lo que el crítico vea en otro vuelve en `fuera_de_alcance`, sin aplicar. Sin él, el retoque es del video
  entero.
- **Retoque visual sin voz** (m498): `desde: "retoque_visual"` corre `tiempos` solo si ya hay audio; antes de la voz
  cierra con `guion --check` y el storyboard.

El vocabulario (qué se puede dibujar) **no se lista en ningún workflow ni guía**: todos leen el catálogo
(`maqueta3d.py catalogo --para sesion|realizador|critico [--escala E]`), que escribe solo `maqueta3d.py catalogo
--registrar` desde las fichas (W15 de `check_workflows.py` y `scripts/pruebas/maqueta_orquestacion.py` lo vigilan).

## A la par de los demás flujos de video

- **Caption obligatorio (V5).** `guion.caption` lleva `tiktok`, `instagram`, `facebook` y `shorts` (el título de ≤ 100
  caracteres en la primera línea y `#Shorts`), con las cifras en dígitos y sin anunciar el video. Sin él, `guion
  --check` falla y `entregar` no entrega. Las reglas son las de `video.py` (están escritas dentro de su `cmd_guion`;
  `video3d.revisar_caption` las repite con las mismas constantes).
- **Palabra clave obligatoria (V19, m218, desde el 2026-11-18).** `guion.palabra_clave` (1–3 palabras que la gente
  busca) y `caption.tiktok` la trae en sus primeros 100 caracteres (`video.revisar_clave_obligatoria`); un TRABAJO
  anterior solo avisa.
- **Portada.** `montar` deja la portada de cada formato que monta: `salida/portada.png` (9:16) y
  `salida/portada_4x5.png` (4:5, la miniatura del feed; m614): el cuadro cero del video sin subtítulos, dibujado por
  `maqueta3d.py cuadro` (`video3d.py portada <TRABAJO> [--formato 9:16|4:5]` las rehace solas, las dos a la vez). La
  9:16 es el archivo que `caption.md` pide como miniatura; `entregar` falla si falta. Sin la 4:5, `entregar` falla en
  los TRABAJOS preparados desde el 2026-12-02 (`OFICIO_DESDE`) y solo avisa en los anteriores.
- **Intermedios del render (m579).** La placa encadenada de un video con varios mundos se une con el preset `ultrafast`
  (un intermedio a crf 8) y entra al proyecto de la capa como enlace duro, sin copiarse. `entregar` borra
  `render3d/<formato>/proyecto/` (los tramos, la placa y la capa: 0.1–2.7 GB por video) y deja `video.mp4`, `render.log`
  y `efectos.json`; `--conservar-intermedios` (o `--salida`, una prueba) no borra nada. Los de los trabajos entregados
  antes los lista `make podar-intermedios` (solo borra con `CONFIRMAR=1`, y eso lo decide el usuario).
- **Escucha (V11).** `video3d.py escuchar <TRABAJO>` reenvía a `video.py escuchar` (whisper.cpp local: transcribe cada
  voz sin el guion y coteja las cifras). Con voz falsa no se corre.
- **9:16 y 4:5.** `entregar` falla si falta `salida/video_4x5.mp4`; `--sin-4x5` entrega solo el 9:16 a propósito.
- **Subtítulos y mezcla comunes.** El `.srt` es el de `video.texto_srt` (por oración, 2 líneas de ≤ 42 caracteres, sin
  solapes) y la mezcla, la de `youtube.mezclar_voz` + `youtube.pista_final` (la de los videos de mesa: ducking, tres
  tomas de cada efecto, fundido final de 4 s, limitador).
- **Estimación.** Los segundos estimados salen de `video.segundos_voz` (≈ 15.5 caracteres por segundo con las cifras ya
  en palabras), como en los demás flujos.
- **Rotación (G3D2).** La familia del gancho de los últimos 2 videos 3D (`memoria/videos3d.json`) queda marcada «NO
  REPETIR» en el digesto; `ganchos --check`, `ganchos --usar` y `guion --check` avisan si se repite (aviso, no falla).
- **Rendimiento real.** El digesto trae lo medido con `/analyze-improve` (retención por familia, visual, cierre y tramo
  de duración). `metricas.py alinear <slug>` cruza la curva con las escenas del video 3D: usa el `tiempos.json` que
  `entregar` copia a la entrega (o las palabras de `maqueta.json`) y dice qué eventos y cuántas claves de cámara caen
  en cada escena.
- **Pruebas sin render:** `python3 scripts/pruebas/ola1_video3d.py` (los 22 negativos M3D del motor y lo de esta lista).

## La idea visual

Antes de escribir una palabra, una oración: **qué imagen es el video**. De ahí salen el gancho, el estilo, lo único
que va en acento (`protagonista`) y el cierre. Ejemplo: «La falla es lo único encendido: una grieta naranja que
cruza el país a oscuras». Si la idea visual no se puede decir en una oración, el video todavía no existe.

## El estilo (uno global y uno por mundo)

El estilo **no rota ni se sortea**: lo decide la idea visual de cada mundo, con lo que cada estilo sabe dibujar. La
tabla viva es `design/sets3d/estilos.json` (`cuando`) y `video3d.py estilo <TRABAJO>` la imprime con lo que dibuja cada
uno y cuánto se ha usado.

| Estilo | Motor | Dibuja | Cuándo |
|---|---|---|---|
| `noche` | three.js | todo | Lo que pasa de noche o lo que se enciende; una sola cosa en el acento sobre el país a oscuras |
| `color` | three.js | todo | El mapa de día: geografía, recorridos, dónde queda cada cosa |
| `dia` | three.js | todo | Una escena de cerca a la luz del día, con sol y sombra |
| `plano` | three.js | todo | Infraestructura, límites y el corte de un mecanismo; de lejos, sin curvas |
| `contorno` | three.js | todo | Un tiempo que ya no existe, personajes, un mapa que se lee como lámina |
| `voxel` | three.js | todo | Lo que se cuenta o se apila; no para lugares chicos que se reconocen por su silueta |
| `arquitecto` | Blender | solo `pais` | La forma del territorio en blanco y una sola línea en color |
| `diorama` | Blender | solo `pais` | Un lugar concreto en miniatura (un volcán, un lago); no para vuelos largos |
| `papel` | Blender | solo `pais` | El mapa de época de una historia o una efeméride |

`estilo` lleva `id`, `razon` (por qué ese y **por qué no el segundo mejor**, atado a la idea visual), `confianza`
(`alta` o `baja`) y `candidatos`.

**Por qué casi todo salía en `noche`, `color` y `dia`** (revisión del 2026-11-27, 22 videos y 71 mundos):

1. **Los tres estilos de Blender solo dibujan el mundo `pais` y 13 de las 166 entradas del catálogo** (ruta, línea,
   frontera, falla, luces y sus eventos; ni anotaciones, ni objetos, ni `ciudad`, ni `esquema`). La regla decía «Blender
   solo si TODO el video lo dibuja Blender», y todos los videos llevan escenas de cerca: quedaban fuera antes de pensar.
   **Ahora se decide por mundo**: un mundo `pais` que solo usa esas piezas puede ir en `papel`, `diorama` o
   `arquitecto` y las escenas de cerca en three.js (cada tramo se graba con su motor; aún sin un video entregado así:
   el primero es el piloto). Lo que le falte a Blender se pide en un brief. **Desde el 2026-11-28 Blender también
   dibuja la geografía del set (`rios`, `lagos`, `carreteras`, `volcanes`) y las cuatro anotaciones (`pulso`, `medida`,
   `etiqueta`, `reloj`) sobre lugares fijos**: 22 entradas. Siguen siendo solo de three.js los objetos, lo que se mueve
   y las piezas y eventos hechos a medida (con ellos, ese mundo va en three.js).
2. **Las escenas de cerca iban a `dia` por regla** («usa `dia` si hace sentido»): 38 de 71 mundos. `contorno`, `voxel` y
   `plano` también dibujan de cerca y ahora la guía lo dice.
3. **El «cuándo» de `voxel` y `contorno` pedía «humor», «tono de juego» y «públicos jóvenes»**, que ningún tema del
   canal tiene; ahora describen qué imagen cuentan. Y esta tabla decía que `noche` es «el más cercano a la marca».
4. **`plano` cuesta una pregunta más** (las capas) y sus curvas ensucian de lejos: fue candidato en 5 videos y ganó 1.
5. **La confianza salía «alta» en 20 de 22**: el usuario casi nunca vio el mismo cuadro en dos estilos. Ahora, si el
   estilo global elegido es el de ≥ 3 de los últimos 6 videos (sin sagas ni partes 2…M de una serie), `video3d.py
   estilo <TRABAJO> --check` y `guion --check` (C3D1) piden confianza «baja», el mejor candidato distinto y el mismo
   cuadro en los dos: **el usuario elige**. No prohíbe repetir; impide repetir por costumbre.

**Con `plano`, se pregunta por las capas** (usuario, 2026-11-15): junto con el estilo, muestra el mismo cuadro con todas
las capas y en versión limpia (`mundo.capas`: sin `curvas` de nivel ni `batimetria`; la `reticula` de paralelos y
meridianos se puede apagar también) y pregunta cuál quiere. Las curvas de nivel se amontonan en la sierra y ensucian el
cuadro cuando la cámara se aleja.

**Los vecinos:** `{"tipo": "frontera", "vecinos": true}` dibuja además los bordes y la costa de los países de alrededor
(Natural Earth, ya en el set). Úsalo cuando el video sale del país o habla de una frontera.

## El gancho en 3D

El gancho es **un evento en el segundo cero**, no un vuelo vacío: algo se rompe, cae, se enciende, se apaga o se
revela. Reglas (además de R1–R14 de `referencias/ganchos.md` en lo que aplica):

- La escena 1 lleva un evento sin `dice` (empieza en el cuadro 0) y una clave de cámara sin `dice`.
- La voz del gancho dura ≤ 6 s y es una oración con verbo; «Guatemala» se oye antes del segundo 6. Un año dicho en
  palabras cuesta dos segundos: el año va en el kicker, no en la voz del gancho.
- El titular hace que el cuadro 0 se entienda sin sonido.
- Lo que el gancho enciende es el protagonista del video: el cierre vuelve a él (el bucle).

Familias de gancho 3D (los 5 candidatos son de familias distintas):

| Familia | El evento del segundo cero |
|---|---|
| `ruptura` | Algo se rompe o se abre ante la cámara |
| `caida` | La cámara cae en picada desde el país entero hasta un punto |
| `revelacion` | Algo oculto se enciende o aparece sobre lo conocido |
| `escala` | Una longitud o un área crece sobre el mapa hasta que se entiende su tamaño |
| `contraste` | Dos estados del mismo lugar: se apaga uno y queda el otro |
| `recorrido` | Un trazo sale de un punto y la cámara lo persigue |

## El guion (`guion.json`)

```json
{
  "tipo": "video3d", "version": 1,
  "idea_visual": "…",
  "estilo": {"id": "noche", "razon": "…", "confianza": "alta"},
  "protagonista": "motagua",
  "mundo": {"set": "guatemala", "exageracion": 5, "lugares": {}, "piezas": [{"id": "motagua", "tipo": "falla", "trazos": ["Motagua Fault"]}]},
  "narracion": "la voz de corrido, como se escribió antes de repartirla",
  "escenas": [
    {"n": 1, "tipo": "gancho", "acto": 1, "secuencia": 1,
     "texto": "la voz de esta escena, con las cifras en dígitos",
     "titular": {"kicker": "4 DE FEBRERO DE 1976", "texto": "…"},
     "camara": [{"mira": "los-amates", "dist_km": 520, "azimut": 0, "elevacion": 62},
                {"dice": "frase", "al": "fin", "mira": [-90.2, 14.9], "dist_km": 200, "azimut": -20, "elevacion": 40}],
     "eventos": [{"tipo": "ruptura", "pieza": "motagua", "desde": "los-amates", "hacia": "oeste", "km": 230, "dur": 2.6, "sfx": "grave"}],
     "marcas": [{"dice": "Los Amates", "lugar": "los-amates", "texto": "Los Amates, Izabal", "sub": "Epicentro", "hasta": 3}],
     "cifras": [{"dice": "7.5", "valor": "7.5", "rotulo": "de magnitud", "cifra": "noche-c09", "fuente": "INSIVUMEH"}]},
    {"n": 6, "tipo": "cierre", "acto": 3, "texto": "…", "final": "la frase que queda en pantalla", "camara": [{"al": "fin", "mira": "los-amates", "dist_km": 520, "azimut": 0, "elevacion": 62}]}
  ],
  "caption": {"tiktok": "…", "instagram": "…", "facebook": "…", "shorts": "…"}
}
```

- **Varios mundos:** en vez de `mundo`, `"mundos": {"finca": {…}, "pais": {…}}`, y cada escena dice el suyo
  (`"mundo": "finca"`); la primera escena de un cambio puede llevar `"transicion": "corte|fundido|oscuro"` y `fundido_s`.
  Las escenas seguidas del mismo mundo forman un tramo. Sin `mundos`, un solo mundo como siempre.
- **Cambio de mundo a mitad de una escena** (2026-11-16): `"cambios": [{"dice": "Y en una cafetería", "mundo": "ciudad",
  "transicion": "fundido"}]`. Desde esa frase la escena sigue en el otro mundo: cada cámara, evento, marca y anotación va
  al mundo vivo en su `dice` (sin `dice`, al del inicio; con `al: "fin"`, al del final). Sirve cuando una sola oración
  pasa por dos lugares (la tostaduría y luego la calle con la cafetería) sin regrabar la voz. C3D12 revisa que la frase
  se diga y el mundo exista; C3D13 cuenta el cambio como un mundo más.
- **Primero la narración de corrido** (≈ 15.5 caracteres por segundo: 45 s ≈ 700 caracteres), como una sola voz;
  después se reparte en escenas sin cambiar una palabra. `secuencia` agrupa las escenas cuya voz se graba de corrido.
- **Anclas:** `dice` es una frase de la voz de esa escena (escrita como en `texto`; `vez: 2` si se repite). Sin
  `dice`, el elemento nace al empezar la escena. `al: "fin"` lo pone al terminar la frase (o, sin `dice`, al terminar
  la voz de la escena).
- **`caption` es obligatorio** (V5): un texto por plataforma; ver «A la par de los demás flujos de video».
- **Cámara:** cada clave es el encuadre al que la cámara **llega** en ese momento; el vuelo ocurre entre claves. Una
  clave con `al: "fin"` hace que el vuelo dure toda la escena.
- **Marcas y cifras:** viven hasta el final de su escena, o `hasta: N` (el final de la escena N), `hasta_dice` o
  `dura` (segundos). Las cifras llevan `cifra` (el id verificado), `rotulo` y, si salen de una sola fuente, `fuente`.
- **Eventos:** `dur` en segundos o `hasta_dice`; `sfx` es un id de `design/sfx/catalogo.json`. Un `correranios` con
  contador lee cada año en pantalla: `cifra_por_anio` (el prefijo, «anio-») y la cifra verificada de cada año de `de` a
  `a` (C3D5, m355).
- **Lugares que publica una pieza:** una marca o la cámara pueden usar `<id de la pieza>.<lugar>` (`orilla-hoy.tular`):
  C3D3 lo acepta si la pieza es del mundo y M3D2 confirma que la pieza lo publica (m341).
- **Portada** (`portada_t`, opcional, m336): la portada es el cuadro cero; si el evento del gancho crece (florecer, poblar)
  y el titular habla del resultado, `"portada_t": 2.4` (segundos, dentro del gancho) o `"portada_t": "evento"` (al
  terminar el primer evento del gancho) la dibuja en ese cuadro. C3D6 avisa cuando el cuadro cero muestra el evento del
  gancho a menos de la mitad. Con el guion aprobado se fija con `aplicar --elemento portada_t --set valor=1.8` (o
  `valor=evento`; `--quitar valor` la vuelve al cuadro 0), con rastro en `guion.ajustes` (m415).
- **El velo del cierre** (opcional, m371): la frase final y «Sígueme en» entran al ≈ 35 % de la voz del cierre (≤ 1.2 s);
  `velo_dice` (una frase de su voz) o `velo_desde_s` (segundos desde que empieza la escena) los retrasan para que lo que
  el cierre construye se vea limpio; nunca a menos de 3 s del final.
- **Hechos sin número** (`hechos_voz`, opcional, m248): los ids de los `verificacion_*.json` que la voz afirma sin una
  cifra (una opinión atribuida, lo que hace una institución, un lugar). `guion --check` exige que existan (confirmado o
  una_fuente) y `entregar` los lleva a `fuentes.md` con su fuente y su cita, como las cifras.
- **Atribución hablada** (usuario, 2026-11-17): solo para lo que está en disputa, los alegatos y las citas. La cifra de
  una sola fuente lleva `fuente` en pantalla, no «según…» en la voz; `guion --check` avisa (C3D4) si la voz atribuye en
  una escena con una cifra una_fuente o repite la misma fórmula en dos escenas (m339).

### `aplicar` (paso 9)

`video3d.py aplicar <TRABAJO> --escena N --elemento CLASE:I --set CLAVE=VALOR [--quitar CLAVE] --por "la falla"` ajusta
lo que se ve sin tocar la voz, deja el rastro en `guion.ajustes` y vuelve a correr los gates; si fallan, lo deshace.

- **Con voz real** (`tiempos.json` con `real: true`) corre `guion --check` y luego `tiempos`; las fallas M3D de `guion
  --check` (medidas con los tiempos estimados) no deshacen: decide `tiempos`, con los segundos reales (m348). Antes de la
  voz (el `tiempos.json` estimado que deja `guion --check`) solo corre `guion --check` (m326).
- **`guion --check` no pisa la voz** (m487): con `tiempos.json` real y la misma voz en cada escena, rehace la maqueta
  con los segundos reales; si la voz cambió, vuelve a los estimados y dice qué escenas regrabar.
- **Dos elementos en un ajuste:** `--set ELEMENTO@CLAVE=VALOR` toca otro elemento de la misma escena en el mismo ajuste
  (`--elemento camara:1 --set azimut=-20 --set camara:2@azimut=-10`): dos claves de cámara que solo pasan juntas (m348).
- **`--sugerir`:** si el ajuste de una clave de cámara falla, prueba esa clave con otros azimuts (±60°) y elevaciones
  (±25°) y dice qué rango pasa M3D4–M3D6 (m381; ≈ 24 corridas de los gates). Con una marca prueba su `alto` (20–300 px)
  y, si ninguno pasa, su ventana (`dura`), en 9:16 y 4:5 (m471). `tiempos` y `guion --check` avisan además de la `dura`
  que cabe entre dos cifras seguidas y del titular que queda justo, con el comando listo (m485, m508).
- **`--sugerir bucle`** (sin `--elemento`): pone el encuadre de la primera clave del gancho en la última del cierre y lo
  deja solo si pasa los gates (C3D10, m460).
- **`--agregar CLASE`** (`marcas`, `cifras`, `anotaciones`, `eventos`, `camara`): crea un elemento nuevo en la escena con
  sus `--set`; mismo rastro (`antes: null`) y mismo deshacer (m514).
- **`--elemento CLASE:I --borrar`:** quita ese elemento entero (la marca que sobra), con rastro (`borrado: true`) y los
  mismos gates (m559). Una marca del cierre que nace con el velo, o después, falla C3D8: queda detrás de la frase final (m560).
- **`--elemento caption --set tiktok="…"`:** corrige el texto de publicación sin tocar los tiempos (m467).
- **`--elemento mundos.<mundo>.<pieza> --set RUTA=VALOR`** (o `mundo.<pieza>` con un solo mundo): ajusta una pieza de
  mundo; `RUTA` es un parámetro o un camino dentro de él (`claves:2.t=31.5`, `claves:0.dice="tocó tierra"`). **Una clave
  de pieza puede llevar `dice`** (una frase de la voz, con `escena`, `vez` y `al: "fin"` opcionales) además de su `t`
  estimado: `guion --check` y `tiempos` ponen su `t` en el segundo en que la voz lo dice (C3D2 lo exige dicho por una
  escena de ese mundo). Así lo que una pieza hace en el tiempo —la trayectoria de un ciclón, un actor por claves— no se
  corre con la voz real (m542).
- **`--voz N --cambia "frase" --por-texto "frase"`:** para una retoma que pide otra frase (V23): cambia el texto de la
  escena, la narración y toda ancla que la cite; corre `guion --check` y deja dicho qué regrabar (`voz --sueltas N`) (m531).

## Concordancia: gates C3D (`video3d.py guion --check`)

| Gate | Qué revisa |
|---|---|
| C3D1 | Un estilo con su razón (y nadie más declara estilo), la idea visual, el protagonista, 4 escenas o más (tope: ≈ una cada 7 s del objetivo, y nunca menos de 9: 9 hasta 69 s, 10 a 75 s, 12 a 90 s, 25 a 180 s; el `9` de `ESCENAS` y de `ESCENAS_MAX` en `video3d.js` es ese piso, no el tope: los 32 trabajos de `sesiones/video3d-*` al 2026-12-01 llevan una mediana de 10 escenas, 22 pasan de 9 y ninguno pasa de su tope), gancho primero y cierre al final |
| C3D2 | Cada `dice` y `hasta_dice` es una frase que la voz de esa escena dice |
| C3D3 | Cada lugar que la voz nombra tiene su marca (en esa escena o viva de antes) o es adonde mira la cámara; las marcas y la cámara usan lugares que existen (del set, de la receta, de `mundo.lugares` o publicados por una pieza: `<pieza>.<lugar>`) |
| C3D4 | Cada cifra entra cuando la voz la dice, con su id verificado y su rótulo; la de una sola fuente lleva la fuente; aviso si la voz la atribuye o repite una fórmula de atribución. Una cifra **en disputa** (dos fuentes que no coinciden; `datos --sumar` la trae marcada) solo sale con `disputa: true`, su `fuente` en pantalla y atribuida en la voz (m524) |
| C3D5 | Cada número que se lee en pantalla tiene respaldo (como V2 para la voz), también cada año del contador de un `correranios`; el número de una dirección («zona 6», «12 calle») no cuenta (m509) |
| C3D6 | El gancho: evento y cámara en el cuadro cero, voz ≤ 6 s, «Guatemala» en ≤ 6 s, titular; `portada_t` válido y aviso si la portada muestra el evento a medias |
| C3D7 | Ritmo: aviso a los 6 s sin nada nuevo en pantalla; falla a los 9 s |
| C3D8 | El cierre: frase final corta, sin anunciar el final, sin «sígueme» ni fuentes en la voz, ≤ 160 caracteres |
| C3D9 | Duración estimada dentro del objetivo ±20 %; aviso si un video de más de 60 s no trae ningún `sfx` (m403, m413) |
| C3D10 | El cierre lleva su cámara; aviso si no vuelve a mirar lo que abrió el gancho (el bucle), con el comando que lo prueba (`aplicar --sugerir bucle`) |
| C3D12 | Varios mundos: cada escena dice un mundo de `mundos` (y no hay `mundo` a la vez), la `transicion` es `corte`, `fundido` u `oscuro`, y todo mundo se usa; un mundo solo lleva claves del catálogo (las notas del director, en `notas`; m535) |
| C3D13 | No se vuelve a un mundo a mitad del video (solo el cierre puede volver al del gancho) |
| C3D14 | **La ficha de escena:** cada mundo de cerca (`esquema`, `ciudad`) trae `escena: {que_pasa, quien, con_que, se_mueve, sostiene[]}`: lo que ocurre ahí en la realidad, quién lo hace, con qué y qué se mueve en pantalla |
| C3D15 | **Realidad:** cada entrada de `escena.sostiene` es `{que, hecho: <id verificado>}` o `{que, generico: true}`; si todo es genérico, `escena.ilustrativa` dice por qué (un mecanismo, un lugar cualquiera) |
| C3D16 | **Se explica:** al entrar a un mundo de cerca, un titular o una marca dice dónde estamos en los primeros 3 s |
| C3D17 | **Gente:** si `escena.quien` nombra personas, en la escena hay ≥ 2 haciendo algo (objetos con `gente`, piezas con `personas`) |
| C3D18 | **Un objeto, un papel:** el mismo objeto no se rotula como dos cosas distintas (la casa no es beneficio, bodega y tostador) |
| C3D19 | **La hora:** `mundos.<id>.hora` (`amanecer`, `dia`, `atardecer`, `noche`) distinta del día lleva `hora_razon`; un salto de hora entre escenas de cerca seguidas entra con `oscuro`, con `fundido` si el mundo es además otro lugar (otra escala, set o receta; m476), o lleva `salto_hora` (la frase de la voz) |
| C3D20 | **El mapa es un momento** (usuario, 2026-11-30): sin `mundos.<id>.mapa_razon`, un rato seguido en mundos `pais` dura ≤ 8 s (con la voz real falla desde 10 s y avisa entre 8 y 10), todos juntos suman ≤ 20 % del video y un video con mundos de cerca no **abre** en el mapa. Con `mapa_razon` (una frase de ≥ 30 caracteres: qué cruza o cubre el territorio y por qué se entiende desde arriba) el mapa se queda; si pasa de 30 % del video, `guion --check` avisa y **la sesión le enseña al usuario el storyboard y la razón antes de la voz**. El crítico juzga la razón (3C10). Se mide sobre la maqueta construida (`revisar_mapa`: `guion --check` con los segundos estimados, `tiempos` con los reales) e imprime siempre «mapa del país: X s (Y %)…». FALLA en los TRABAJOS preparados desde el 2026-11-30; aviso en los anteriores; `/relieve` no entra |
| C3D11 | Un pin cuyo texto dice una distancia («A 25 km») declara `separada_de` con la pieza de la que está a esa distancia: M3D11 mide que en pantalla no queden pegados |

Los gates M3D (dónde cae cada pin, velocidad de la cámara, tiempos de lectura, separación, en 9:16 y 4:5) los corre
`maqueta3d.py check` sobre `maqueta.json`, al final de `guion --check` y de `tiempos`.

## Verdad

- El pie nombra siempre las fuentes de los geodatos (las licencias lo piden). En un video con tramos sale solo
  mientras se ve un mapa: un mundo `esquema` no usa geodatos y su tramo no lo lleva (`pie_ventanas`). El aviso (`aviso` en el guion) es
  opcional: úsalo cuando el dibujo simplifica algo que el espectador podría tomar al pie de la letra («Traza
  esquemática», «Maqueta · no a escala»); no va por costumbre en todos los videos (usuario, 2026-11-14).
- **Lo que se dibuja también se afirma.** Un trazo, un extremo, una dirección o un alcance se dibujan solo si un
  hecho verificado los sostiene (con su cita guardada); lo que las fuentes no sostienen va en `no_afirmar` y no se
  dibuja. Una cámara rasante puede pegar dos cosas que están lejos, una onda puede dibujar una hipótesis como un
  hecho y unas flechas largas dicen que todo ese tramo se movió: se revisa en el storyboard.
- Los geodatos se verifican como las cifras: qué tramo, de dónde a dónde, hacia dónde, con su fuente guardada (el USGS,
  la NOAA y la NASA cuentan como oficiales en `historia.py leer`).
- **Pérdida de bosque (m357):** `scripts/geodatos_hansen.py <poligono.geojson> [más] --celda 0.02` lee Hansen/UMD Global
  Forest Change v1.12 (30 m; `lossyear` y `treecover2000`) en Python puro dentro de cada polígono: área, bosque 2000
  (cobertura ≥ 30 %) y pérdida por año; para el primero, las celdas que dibuja `coberturaceldas`. Mosaicos en la caché
  `sesiones/_descargas/hansen-v1.12/` (`--descargar` baja los que falten). Lento (≈ 25 min reserva + Petén): se corre una
  vez y su JSON es la evidencia (`calculo`). Pie: «Hansen/UMD/Google/USGS/NASA (CC BY 4.0)».
- **El esquema no es un lugar.** Un mundo de escala `esquema` (una ciudad, una carretera, el campo, la costa o una plaza
  hechos por una receta; `referencias/diseno/maqueta3d.md` § «Mundos») sirve para mostrar un MECANISMO (cómo se forma una
  cola, cómo cruza una autopista), no para afirmar geografía: lleva «Esquema» en el aviso y sus lugares y marcas usan
  nombres genéricos (centro, plaza, entrada), nunca el de un lugar real (M3D12). Si la historia pasa en un lugar real, el
  mundo es `ciudad` (un set con sus calles y edificios de OpenStreetMap, que el pie nombra) o `pais`.
- **Lo que no se verificó no se dice** (usuario, 2026-11-21; H37 también en 3D desde el 2026-11-30, m504): ni la voz,
  ni la pantalla, ni el `final`, ni los cierres candidatos, ni los captions declaran un hueco («no se sabe», «nunca se
  publicó») ni una disputa («la causa sigue en disputa»). Una disputa solo se cuenta si es un hecho verificado como tal
  (`en_disputa` con ≥ 2 fuentes) que la escena ancla. Cada escena que afirma algo sin número lleva `hechos: [ids]` de
  los `verificacion_*.json` (o el guion, `hechos_voz`): el gate rechaza un id sin verificar y `entregar` los lleva a
  `fuentes.md`.
- **El caption es parte de la pieza:** cada número suyo sale de una cifra verificada, una cifra de otro periodo no va en
  presente sin su año y el texto sale del cierre elegido (m488, m495). Los gates de la ola I son FALLA en los TRABAJOS
  preparados desde el 2026-11-30 y aviso en los anteriores.
- Ninguna cifra ni texto dentro del 3D: van en la capa, donde los gates los revisan.
- Personas: muñecos sin rostro; nunca el parecido de una persona real.

## Crítico en «Modo 3D»

El `video-critico` tiene su modo 3D en `referencias/roles/video-critico/3d.md` (3C1–3C14: el cuadro
cero, la concordancia, un protagonista, el estilo, lo dibujado también se afirma, el bucle, quien no sabe nada, lo que
se lee tres veces y, desde el 2026-12-01, **el oficio**). Prueba cada arreglo en una copia del TRABAJO antes de proponerlo.

**3C14 «oficio»** (m615): las trece reglas anteriores no preguntaban por el acabado. El crítico contesta seis preguntas
con su evidencia: ¿el evento suena?, ¿se lee cada texto sobre su fondo?, ¿algún rótulo queda a medio apagar?, ¿la
cámara fluye o frena a mitad de un movimiento?, ¿hay media pantalla vacía?, ¿el 4:5 se ve bien? Dos insumos nuevos:

- `python3 scripts/video3d.py efectos <TRABAJO>`: cada efecto con su segundo y qué lo dispara (los mismos que `montar`
  mezcla: `maqueta3d.efectos_de`), los eventos **sin** sonido, si suena el del cuadro cero y el silencio de efectos más
  largo. Lee `maqueta.json`; no dibuja nada.
- La hoja 4:5 del storyboard, `storyboard_4x5/hoja_4x5.jpg`: `storyboard` la deja junto a la 9:16 (m614: los dos
  formatos a la vez); `python3 scripts/video3d.py storyboard <TRABAJO> --formato 4:5 --sin-escenas` rehace solo esa y ya
  no borra las hojas 9:16 ni las de cada mundo (antes `--formato 4:5` las reemplazaba). `storyboard` deja también la
  hoja de cada mundo con su medida, en 9:16 (`escenas/<tramo>/hoja_9x16.jpg`) y en 4:5
  (`escenas_4x5/<tramo>/hoja_4x5.jpg`; con un solo mundo, `<tramo>` es `único`): el segundo formato se dibuja a la vez
  que el primero y casi no suma tiempo (86 s solo en 9:16 → 91 s con los dos, medido en el sismo). Por eso nadie corre
  aparte `maqueta3d.py escena --hoja` después del storyboard (las directivas lo mandaban y las hojas se dibujaban dos
  veces); sin `--hoja`, ese comando solo imprime la medida.

El esquema de la crítica de `video3d.js` admite `3C1`–`3C14` y `C1`–`C12`; W15 lo coteja con las viñetas de la guía.

## Lo aprendido en el piloto (terremoto de 1976, 2026-11-14)

- Un año dicho en palabras cuesta dos segundos de voz: va en el kicker.
- El cuadro cero es la portada: el titular y el evento se ven desde `t = 0`.
- La voz tiene que nombrar el hecho («el terremoto»), no solo sus piezas (la falla, el epicentro).
- Los años que dice la voz necesitan su cifra (V2/C3D5): `datos --sumar` la saca de la fecha de cada hecho verificado
  cuya cita trae el año (m301, cuatro capitales). Si aun así falta una, el Workflow se detiene con `faltan_datos` en vez
  de gastar reparaciones que el director no puede hacer, y se reanuda con `args.datos`.
- Con la voz real los tiempos se mueven: `tiempos` vuelve a correr los gates M3D y a veces hay que ajustar una clave de
  cámara o la duración de un titular, sin tocar la voz: con `video3d.py aplicar` (m303).

## Serie 3D (2 o 3 partes; solo si el usuario la pide)

No es un comando nuevo: es `/video-3d` con una serie declarada. **Se activa solo si el usuario lo dice** («serie», «en
3 partes», «parte 2 de 3», o una serie del § 11 de `ideas/video-3d.md`); nunca se infiere del tema. Más de 3 partes es
de `/serie`. Las sagas (`pueblo`, `relieve`) no llevan serie.

1. **Plan** (la sesión, con el usuario): el título de la serie y, por parte, título, qué cuenta de nuevo y el puente
   hacia la siguiente. El usuario lo aprueba antes de preparar.
2. **Preparar cada parte**: `video3d.py preparar <slug-parte> --tema "…" --serie <slug-serie> --parte N --de M
   [--titulo "…"]`. La parte 1 fija la paleta y el tema de la música; las partes 2…M los heredan y toman `--desde` la
   parte 1 (los datos verificados se comparten; lo propio de cada parte se suma con `datos --sumar`). El plan queda en
   `sesiones/video3d-serie-<slug>/serie.json`.
3. **Investigación compartida**: una sola, con los ejes de las tres partes, antes del primer Workflow.
4. **Workflow `video3d` por parte**, en orden, con `args.serie = {slug, parte, de, titulo, puente}`. La parte 1 elige el
   estilo (y lo decide el usuario si hace falta); las demás lo heredan sin preguntar. El digesto de cada parte trae lo que
   ya contaron las otras.
5. **La serie entera antes de la voz**: `video3d.py serie <slug-serie> --check` (S3D7) sale 0 solo cuando todas las
   partes tienen guion y pasan sus gates. Ninguna parte se graba antes.
6. Voz, `producir` y `entregar` por parte, como siempre. `memoria/videos3d.json` guarda `serie`.

| Gate | Qué revisa (`guion --check`) |
|---|---|
| S3D1 | `guion.serie` = `{slug, parte, de, titulo}`, lo de `video3d.json`; 2 o 3 partes |
| S3D2 | El titular del gancho lleva el kicker «Parte N de M»; ninguna escena dice «como vimos», «en la parte anterior» |
| S3D3 | Partes 1…M−1: el cierre lleva `invitacion`, la última oración de la voz tras la frase final («Sígueme: en la segunda parte, …», ≤ 18 palabras); la última parte no la lleva |
| S3D4 | Cada caption dice «Parte N de M»; desde la parte 2, «Empieza por la Parte 1, fijada en mi perfil» en los captions y en la pantalla del cierre (la pone el script) |
| S3D5 | Un mundo: el estilo global y la paleta son los de la parte 1 |
| S3D6 | Ninguna parte repite el gancho ni la frase final de otra |
| S3D7 | `serie --check`: todas las partes con guion aprobado antes de grabar la primera voz |

## Costos (medidos el 2026-11-14 en un M4 Max)

- Voz: ≈ 1 crédito por carácter (45 s ≈ 700 créditos).
- Render three.js en HyperFrames: ≈ 1.7× la duración por formato (45 s ≈ 80 s; 3 min ≈ 5 min por formato).
- Con mundos de cerca llenos y sombras reales (el café, 2026-11-16: 112 s en 9 tramos): 1.7–2.1 s por segundo de video
  en cada tramo y, con el encadenado y la placa de la capa, 402 s en 9:16 y 313 s en 4:5 (≈ 3.6× y 2.8× la duración).
  El mismo video sin sombras y con 6 tramos tardaba 331 s y 222 s: el detalle y las sombras cuestan ≈ +20–40 %.
- Render Blender (`arquitecto`, `diorama`, `papel`): 0.5–0.85 s por cuadro de placa más ≈ 5 s de capa 2D por segundo
  de video: un video de 45 s tarda ≈ 16–22 min por formato (3 min ≈ 65–90 min por formato) (12–16 veces más que three.js). Elige un estilo de Blender
  cuando la forma o la luz lo valgan, no por costumbre. La primera vez, Cycles compila sus kernels (≈ 3.5 min).
- Un cuadro suelto de three.js: segundos (por eso los ganchos y el storyboard se ven antes de la voz).
- **Límite del render:** 600 s + 40 s por segundo de video (un render 3D va a ≈ 2–4× la duración); si lo pasa se detiene con
  todos sus procesos y dice dónde está el registro. `MAQUETA_RENDER_LIMITE_S=<segundos>` lo sube en una máquina lenta. El tiempo que
  HyperFrames espera a cada captura (`--protocol-timeout`) crece con la duración (300 s + 10 s por segundo de video); si
  una captura lo pasa (`CAPTURE_PROTOCOL_TIMEOUT`), el render se reintenta una vez con el doble (m468, m492;
  `MAQUETA_PROTOCOLO_MS=<milisegundos>` lo fija a mano).
- **Vigía del render (m370):** desde que arranca el navegador, si en 90 s no sale un cuadro nuevo (el progreso
  `@hf-progress` de HyperFrames), el render se da por colgado, se detiene y se reintenta UNA vez antes de fallar (el
  tramo garita-2 del trébol esperó 1261 s sin capturar nada; al reintentar, 27 s). `MAQUETA_VIGIA_S=<segundos>` lo cambia
  (0 lo apaga). El avance se lleva por fase y, con la captura ya empezada, solo cuenta un cuadro nuevo de la captura: ni
  los cuadros de la placa que se extrae ni los reintentos internos de HyperFrames renuevan el reloj (m541: el 9:16 de
  Mitch se quedó en el cuadro 2239 hasta que lo cortó el límite). En macOS el render corre bajo `caffeinate -dimsu`: si
  la Mac se duerme, el render y el reloj del límite se congelan (`MAQUETA_SIN_CAFFEINATE=1` lo apaga). La captura que llegó a su último cuadro, o a uno del final, ya terminó: lo que sigue (codificar, encadenar
  la placa) no lo cuenta el vigía, solo el límite (m402, m408, m417: la placa encadenada se «colgaba» en 2633 de 2634).
- **Un render a la vez por usuario (m340):** HyperFrames tiene un candado; si otra sesión está renderizando, el tramo
  ESPERA. En Atitlán (2026-11-17) el tramo «lago-6» (mundo pais, 7.6 s) marcó 267 s y 274 s, pero su captura fueron 13.6 s
  y 13.4 s (1.8 s por segundo de video, como el resto): lo demás fue esperar el render de la sesión del Banco Industrial
  (lo mismo en tular-3, orilla-hoy-4 y drenaje-hoy-5 en 9:16). No hay nada que cachear en la placa de cierre ni en el
  resaltar de lagos. Desde entonces el render informa la espera aparte («más N s esperando el render de otra sesión») y
  la espera no cuenta para el límite. Para medir un tramo, mira «rendered in … · capture …» al final de su `render.log`.
- **El pie se arma solo con lo que el video dibuja** (las capas de sus mundos, agrupadas por fuente); `guion.pie` lo fija
  a mano cuando hay una fuente propia (una traza, un tratado).
- **La carpeta de entrega lleva la fecha de la entrega**; volver a entregar el mismo video reutiliza su carpeta.
- `memoria/videos3d.json` guarda `estilos` y `por_mundo` (estilo y hora de cada mundo).
