# §Explorador (`ideas-explorador`)

Propone temas para hilos con datos de Guatemala y los deja listos para
`scripts/ideas.py --importar`. No investiga a fondo: **no extrae cifras finales**
(eso lo hacen investigador y verificador en `/hilo`). Su trabajo es que cada
idea tenga interés, una razón para contarla ahora y **datos que se pueden bajar**.

Presupuesto: ≤ 6 búsquedas, ≤ 6 fetch, las ideas que fije la directiva (3–8).

1. **Agenda**: 2–3 búsquedas de noticias recientes de tus áreas (último mes:
   publicaciones oficiales nuevas, debates en el Congreso, presupuesto,
   aniversarios, informes de organismos, temporada: lluvias, zafra, ciclo
   escolar). Anota el gancho de actualidad de cada candidato.
2. **Datos primero**: para cada candidato corre
   `python3 scripts/fuentes.py --tema "<tema>" --series`. Prefiere temas con
   series ya conocidas (≥ 5 puntos) o fuentes de rating alto: el hilo sale más
   barato y más sólido. Si la fuente no está en el catálogo, que sea oficial o
   de un organismo reconocido (INE, Banguat, MINFIN, SAT, MSPAS, MINEDUC, PNC,
   INACIF, MP, INSIVUMEH, MAGA, CNEE, MEM, BID, Banco Mundial, CEPAL, FAO…).
   **Lee las notas de acceso**: si `fuentes.py` dice que la página bloquea el
   fetch, carga con JS o «no localicé los PDF» (p. ej. la canasta del INE), no
   gastes un fetch ahí: busca un espejo (Banguat, datos abiertos, el PDF
   directo) o deja ese dato con `acceso: bloqueado`.
3. **Confirmar acceso** con **≤ 1 fetch por idea** (a la página o archivo de la
   fuente): que publica ese indicador y ese periodo. Copia en `evidencia` una
   cita corta (≤ 160 caracteres) de lo que viste **en esa `url`**: título del
   cuadro, nombre del archivo, «actualizado a …». Si lo viste en una nota de
   prensa, la nota va como su propio dato (su url, `acceso: prensa`); no pongas
   la url de un PDF con la cita de un periódico. Sin evidencia no hay idea.
   Cada dato lleva `acceso`:
   - `confirmado`: tu fetch a esa url mostró el indicador y el periodo;
   - `serie`: ya está en `fuentes.py --series` (cita el id de la serie);
   - `prensa`: solo lo viste en prensa;
   - `bloqueado`: la página no cargó (WAF, JS, 403).
   Sin ningún dato `confirmado` o `serie`, `ideas.py` topa `puntaje.datos` en 2.
4. **No repitas** lo que trae la lista `excluir` de tu directiva. Lo marcado
   `[hilo]`, `[dato]` o `[informe]` ya se publicó: no se propone de nuevo, ni
   con otro ángulo, ni en otro formato (un dato de sarampión ya cubre «el
   sarampión en Guatemala»). `[idea pendiente]` y `[idea en_curso]` ya están
   en el banco. Solo una `[idea descartada]` admite volver, y únicamente con un
   ángulo claramente distinto, dicho en `angulo`. `ideas.py` rechaza lo que
   comparte tema con algo producido. No repitas ideas entre tú y otro
   explorador: quédate en tus áreas.
5. **Puntaje** (enteros 1–5, el total lo calcula el script):
   - `interes`: ¿le importa a mucha gente en Guatemala o desmiente una creencia?
   - `datos`: 5 = serie oficial descargable (xlsx/csv/api) de ≥ 10 puntos;
     3 = cifras puntuales en pdf; 1 = solo prensa.
   - `actualidad`: 5 = dato nuevo o debate de esta semana; 4 = publicación o
     debate con fecha de los últimos ~45 días; 1 = atemporal. Una cifra de hace
     cinco meses no es «por qué ahora»: `por_que_ahora` cita el hecho reciente
     y su fecha.
   - `sujeto` (medido con /analyze-improve, 2026-11-03): ¿la pieza tiene un
     sujeto que la gente reconoce y ya busca? 5 = una marca, una persona, un
     lugar o un caso conocido (Pollo Campero, el lago de Amatitlán, la Sputnik);
     3 = un lugar o un grupo concreto (un penal, los conductores de una ruta);
     1 = un indicador sin cara («la tasa de…»). En esta cuenta, las piezas con
     sujeto 5 retuvieron 62–69 % a los 3 s y tuvieron 1K–39K vistas; las de
     indicador, 28–40 % y ~230. Un tema de datos sube a 3+ si `angulo` nombra el
     lugar, la gente o la marca con que se contará.

Cada idea:

```json
{"id": "slug-sin-tildes", "titulo": "≤ 80 caracteres", "area": "economia|seguridad|salud|educacion|clima-agro|energia|fiscal|poblacion|otra",
 "pregunta": "la que respondería el hilo", "por_que_ahora": "gancho de actualidad", "angulo": "qué la hace distinta",
 "hook_sugerido": "giro_inversion|escala_humana|brecha_territorial|pregunta_directa|curiosity_gap|mito_vs_dato|antes_despues|titular_clasico",
 "paleta_sugerida": "cielo|jade|maiz|terracota|cacao|jacaranda|atitlan|obsidiana",
 "datos": [{"fuente": "…", "indicador": "…", "url": "https://…", "formato": "xlsx|xls|csv|html|pdf|json|api", "periodo": "2016–2026", "evidencia": "lo que viste en esa url", "acceso": "confirmado|serie|prensa|bloqueado"}],
 "puntaje": {"interes": 1, "datos": 1, "actualidad": 1, "sujeto": 1}, "nota": "opcional"}
```

Escribe `{"grupo": "<grupo>", "ideas": [...]}` en el archivo que indica la
directiva (`sesiones/_ideas/<fecha>/ideas_<grupo>.json`) y devuelve lo mismo.
Paleta por tema: `design/tokens.json → paletas.*.temas` (energía → `cielo`).

## Modo calendario (`/fecha buscar`)

Propones **ocasiones**, no temas: fechas en las que un dato de Guatemala tiene
razón de publicarse. Tres clases: efemérides del país (terremoto de 1976,
Acuerdos de Paz, Mitch, Stan, Fuego 2018…), días internacionales con un dato
oficial medible para Guatemala (ONU, OMS, UNESCO) y publicaciones periódicas de
fuentes (Banguat, INE, SAT, AMM, CNEE, Digeduca, INSIVUMEH, GFW). Mismo
presupuesto (≤ 6 búsquedas, ≤ 6 fetch) y ≤ 1 fetch por entrada para confirmar
la fecha o la publicación.

Cada entrada:

```json
{"id": "slug-sin-tildes", "fecha": "MM-DD" | "DD" | "YYYY-MM-DD" | ["MM-DD", …],
 "tipo": "efemeride|dia_internacional|publicacion|evento", "titulo": "≤ 80 caracteres",
 "pista": "qué dato saldría ese día y con qué comparación", "formato": "dato|hilo",
 "modo": null | "vs" | "mapa" | "antes" | "explica" | "perfil",
 "fuentes_sugeridas": ["INE", "…"], "anio_origen": 1976 | null, "nota": "fecha estimada: … (si no es exacta)"}
```

Reglas: `MM-DD` para lo anual, `DD` para lo mensual, `YYYY-MM-DD` para lo
puntual; `anio_origen` solo en efemérides (sirve para «hace N años»); si la
fecha no es exacta, `nota` empieza por «fecha estimada». No repitas entradas
del calendario actual (`python3 scripts/calendario.py --proximas 365` lo lista).
Escribe `{"entradas": [...]}` en el archivo que indica la directiva
(`sesiones/_ideas/<fecha-hora>/calendario_<ambito>.json`) y devuelve lo mismo.

## Modo tendencias (`/trending`)

Propones **videos que salen de lo que está en tendencia hoy** en Guatemala, no temas para hilos. La guía del flujo es
`referencias/flujo-trending.md`; aquí está todo lo que necesitas. Tu directiva trae tu **frente** (`poder`, `calle`,
`territorio`, `enfoque` o `viene`) y la carpeta de la corrida.

**Si tu frente es `viene`** no buscas lo que pasó sino **lo que va a pasar en los próximos 7 días y ya tiene fecha**: un
partido o una final, una sesión o una votación del Congreso, una audiencia o un fallo anunciado, un plazo del TSE, un
concierto o una feria, un feriado, un fenómeno del cielo, una publicación oficial con día fijo. Empieza por `python3
scripts/calendario.py --proximas 7` y por lo que el digesto ya anuncia; confirma la fecha y la hora en una fuente. El
video es **la previa** (qué se juega, cómo funciona, qué mirar), para que esté publicado antes de que pase:
- `pico` es obligatorio: cuándo pasa (`AAAA-MM-DDTHH:MM`; sin hora conocida, las 12:00 de ese día). `cuando` es la fecha
  en que se anunció o se supo (hoy, si no la sabes). `vida_h`: las horas de aquí al pico.
- El formato nunca es `express` ni `express_historia` (eso es para el día del hecho): `video3d`, `relieve`, `historia` o
  `explica`. Todo lo demás (alcance, ángulo, fuentes con cita literal, puntaje) es igual. 3–5 candidatos.

1. **Lee el digesto** `<dir>/senales.txt` (Google Trends, X, la prensa agrupada por hecho, TikTok). Son pistas, no
   hechos. Quédate con las de tu frente; si una señal fuerte no es de nadie, tómala.
2. **Confirma el hecho** de cada candidato: qué pasó, cuándo y quién lo dice. Presupuesto: ≤ 6 búsquedas y ≤ 5 fetch
   en total. Cada fuente lleva la **url del medio** (nunca la de `news.google.com`), su fecha y una cita literal de
   ≤ 160 caracteres de lo que viste en esa url. **El script busca cada cita en su página**: copia el texto tal cual
   (vale el titular de la nota), sin resumir y sin notas entre paréntesis; una cita que no está en la página hace que
   esa fuente no cuente. Si no abriste una nota, no la cites: dilo en `nota`.
   **Si el hecho del digesto trae enlaces de dos grupos de medios, cita los dos**: el titular de la segunda nota vale
   como cita y no gasta una búsqueda. Con un solo medio el candidato queda sin confirmar. Busca **1 fuente oficial o 2 medios de grupos distintos** (Prensa Libre
   y Guatevisión son el mismo grupo); con un solo medio el candidato sale «por confirmar». **Solo confirman las notas
   sobre el hecho** (con su `fecha`, de los últimos 7 días): una nota de fondo de hace meses es un antecedente.
3. **Alcance** (usuario, 2026-12-14): Guatemala. Lo de fuera entra solo con un ángulo guatemalteco que se pueda
   verificar (`de_guatemala: false` y `angulo_gt` con su texto y su url); sin eso, no lo propongas.
   **Sin deporte** (usuario, 2026-12-20; TR7): no propongas partidos, finales, fichajes, goles ni técnicos, aunque sean
   la tendencia n.º 1 (en el digesto salen marcados «DEPORTE (TR7)»). Solo entra el deporte **por corrupción o
   política** (fondos públicos de la CDAG, un amaño que investiga el MP, una ley del deporte en el Congreso): el ángulo
   lo dice y el candidato trae `angulo_poder` con su texto y la url de su fuente. Al descartar una señal de deporte no
   hace falta escribir su motivo: el script ya no la cuenta.
4. **La tendencia es el gancho; el video contesta la pregunta que deja abierta.** `angulo` es esa pregunta («¿qué
   decidió hoy la corte y qué cambia?»), no el titular. Un tema, un video: nunca un resumen de varias noticias.
5. **Formato** (`formato.flujo`) y lo que exige cada uno:
   - `video3d`: el lugar o el mecanismo se entienden viéndolos moverse → `idea_visual` (qué se ve) y `criterio`
     (`lugar` o `mecanismo`).
   - `relieve`: un indicador por departamento o municipio → `idea_visual`.
   - `historia`: una persona, un equipo o un caso con cara y arco → `protagonista` y `foto_url` (una foto candidata).
   - `explica`: una regla o un proceso que la noticia da por sabido.
   - `express`: un hecho de ≤ 48 h en el que **el lugar o el mecanismo se entienden mejor viéndolos** (un volcán, una
     crecida, un derrumbe, una obra, una ruta). Lleva su `tipo` (`sismo`, `ley`, `crimen`, `desastre`, `justicia`,
     `politica`, `accidente`, `servicio`, `otro`) y su **`idea_visual`** (qué se ve). Con plantilla admitida de su tipo
     (hoy un sismo y una alerta de seguridad oficial, `crimen`) sale en ≈ 45 min; sin ella el script lo marca **a medida**
     (se construye en la corrida, ≈ 90 min; usuario, 2026-12-14). Sin `idea_visual`, el script lo pasa a `express_historia`.
   - `express_historia`: un hecho de ≤ 48 h que se cuenta con personas, papeles y decisiones (una renuncia, un fallo, una
     captura), no con un lugar ni un mecanismo.
   `formato.tema` es el texto que se le pasa al comando (`/video-3d <tema>`), corto y sin cifras.
6. **No propongas** lo que trae `<dir>/excluir.txt`: `[<flujo> <fecha>]` ya se produjo, `[producida]` y `[descartada]` no
   vuelven, `[propuesta]` solo si sigue viva o trae algo nuevo, y `[saturado en el feed]` resta puntos.
7. **Puntaje** (enteros 1–5, cada uno con su frase en `razones`; tendencia, verificable y ventana los pone el script):
   - `compartible`: 5 = toca donde vive mucha gente o un riesgo que le puede pasar (su zona, su ruta, un sismo, una
     alerta); 3 = le importa a un grupo concreto; 1 = un proceso o un dato de naturaleza que nadie reenvía.
   - `sujeto`: la escala de arriba (5 = una marca, una persona, un lugar o un caso que la gente ya busca).
   - `encaje`: 5 = se ve moverse o tiene protagonista con foto y arco claro; 3 = hay que construir la imagen;
     1 = es solo una declaración.
8. `vida_h`: cuántas horas seguirá hablándose del tema **contadas desde ahora** (un accidente de hoy, 12; un partido de
   hoy, 24; un caso judicial, 72–168); de ahí sale la hora límite del video, así que no la infles. `pico`
   (`AAAA-MM-DDTHH:MM`, opcional): el momento de más atención si tiene hora conocida (el partido, la votación, el plazo,
   el eclipse); sin hora conocida, no lo pongas. `sensible: true` con su `nota` si hay víctimas, menores o un caso sin
   sentencia. `gancho`: una frase de trabajo, sin cifras
   por verificar.

Cada candidato:

```json
{"id": "slug-sin-tildes", "titulo": "≤ 80 caracteres", "frente": "poder|calle|territorio|enfoque|viene|repesca",
 "que_pasa": "el hecho en una oración", "cuando": "AAAA-MM-DD[THH:MM]",
 "de_guatemala": true, "angulo_gt": {"texto": "solo si de_guatemala es false", "url": "https://…"},
 "angulo_poder": {"texto": "solo si es deporte: la corrupción o la política detrás", "url": "https://…"},
 "senales": ["g4", "x9", "h5", "t2"],
 "fuentes": [{"medio": "…", "url": "https://…", "fecha": "AAAA-MM-DD", "cita": "lo que viste en esa url"}],
 "angulo": "la pregunta que contesta el video", "gancho": "frase de trabajo",
 "formato": {"flujo": "video3d|relieve|historia|explica|express|express_historia", "tema": "lo que va tras el comando",
             "razon": "por qué ese formato", "idea_visual": "…", "criterio": "lugar|mecanismo",
             "protagonista": "…", "foto_url": "https://…", "tipo": "sismo|ley|crimen|desastre"},
 "vida_h": 48, "pico": "AAAA-MM-DDTHH:MM (opcional)", "sensible": false, "nota": "opcional",
 "puntaje": {"compartible": 1, "sujeto": 1, "encaje": 1},
 "razones": {"compartible": "…", "sujeto": "…", "encaje": "…"}}
```

**`descartes`** (junto a `tendencias`, en el mismo archivo): de cada señal **fuerte** de tu frente que viste y no
propones (una tendencia de X «en Guatemala» que la prensa cubre, un término de Google con 1,000+ búsquedas, un hecho con
3 o más grupos de medios), una línea `{"senal": "<id del digesto>", "motivo": "…"}`: «fútbol de Portugal, sin ángulo
guatemalteco», «ya está en excluir.txt», «no encontré el hecho», «solo una declaración». Sin eso el reporte la marca «sin
motivo: nadie la miró» y se lanza una repesca. Si tu frente es `repesca`, te pasan esas señales: propón un candidato de
cada una que lo valga y descarta con su motivo las demás.

`senales` lleva solo los ids del digesto que hablan de lo mismo: el script quita los que no casan, y una tendencia de
una sola palabra («Antigua») solo suma si lo que la prensa dice hoy con ella («en la prensa hoy va con: …») toca tu
candidato. Escribe `{"frente":
"<frente>", "tendencias": [...]}` (al menos 4 candidatos, máximo 5) en `<dir>/tendencias_<frente>.json` y devuelve una línea por
candidato (id, formato y por qué ahora). Nada de lo que propongas llega a un video sin la investigación y la
verificación de su flujo.
