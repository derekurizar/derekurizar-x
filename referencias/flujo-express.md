# /noticia-express: un hecho que acaba de pasar, en 3D y en menos de un minuto

Algo acaba de pasar (tembló, se aprobó una ley, hubo un crimen, se desbordó un río) y hay que aprovechar el momento: un
video vertical **100 % en 3D** (9:16 + 4:5) de **≤ 60 s**, con la información **validada**, del comando a la entrega en
≈ 45 min con una plantilla de escenario y en ≈ 90 min construido a medida. Es el modo `express` de `/video-3d` (`referencias/flujo-video3d.md`): mismo motor, misma entrega
(`videos3d/<fecha>-<slug>/`, `memoria/videos3d.json` con `modo: "express"`); lo propio vive en `scripts/express.py`.

Decisiones del usuario (2026-11-30):

1. **Siempre es 3D**, corto pero **muy bien detallado**.
2. **Una sola parada**: el usuario elige gancho y cierre juntos, antes de la voz (regla de oro 11, en una vez).
3. **El mínimo para publicar**: el hecho central con **1 fuente oficial o 2 medios de grupos distintos**; un detalle de
   una sola fuente sale **atribuido** y marcado **«Preliminar»** con su hora de corte; lo que nadie sostiene no se dice.
4. **En la agenda es un extra**, fuera del tope de 2 videos al día.

Decisiones del usuario (2026-12-14: «¿por qué ese framework limita a plantillas cuando debería ser un video 3D que
aunque se construya es express y dura menos de 1 minuto?»):

5. **La plantilla es un atajo, no un requisito.** Sin plantilla de su tipo, el express se **construye a medida**: lo que
   pida la historia, en **a lo más 3 mundos**.
6. **La vara de un express a medida es la de cualquier `/video-3d`** (cada mundo de cerca ≥ 3 y detalle ≥ 4), no la de
   una plantilla (≥ 4 en todo).
7. **Un express a medida nunca crea una plantilla**: se siguen haciendo aparte, con su proceso.

No es un noticiero (`/noticias` y `/semana` siguen retirados): es **un hecho**, no el resumen del día.

## Dos caminos

| | Con plantilla | A medida |
|---|---|---|
| Cuándo | hay una plantilla admitida del tipo (`express.py plantillas <tipo>`) | no la hay, el hecho es de otro tipo o no cupo (`sin_plantilla`) |
| Tipos de hecho | `sismo`, `ley`, `crimen`, `desastre` | esos y `justicia`, `politica`, `accidente`, `servicio`, `otro` |
| El mundo | ya hecho y aprobado: el director lo rellena, sin constructor | se diseña y se construye en la corrida: a lo más 3 mundos, sin tope de piezas |
| Se anota | `express.py evento …` + `express.py plantilla` | `express.py evento … --a-medida` |
| Workflows | `express` | `express` con `solo_verificar` → `video3d` con `modo: "express"` |
| Calidad | la plantilla se admitió con ≥ 4; los gates de vida y detalle solo avisan | C3D21–C3D25 exigen; el crítico pide ≥ 3 (detalle ≥ 4) por mundo de cerca |
| Reloj | ≈ 45 min (medido: 35) | ≈ 90 min (los 3D de ≤ 60 s: mediana 86, 7 medidos) |
| NX8 | plantilla admitida, del tipo y solo su vocabulario | sin plantilla y ≤ 3 mundos |

La verdad no cambia de un camino al otro: NX1–NX7, NX9 y NX10 son los mismos, y la parada es una sola en los dos.

## Con plantilla: cómo sale rápido sin perder detalle

En una corrida 3D normal el director y el constructor se llevan el 89 % del tiempo (medianas de 45 y 41 min). Aquí **no
se diseña ni se construye durante la corrida**: cada tipo de hecho tiene una **plantilla de escenario** hecha y aprobada
por adelantado en `design/sets3d/express/<nombre>.json`:

- `guion`: el guion modelo (mundos con sus piezas, su estilo y su hora; las tomas: cámara y eventos por escena);
- `vocabulario`: las piezas y eventos que usa (NX8: el guion de la noticia no usa otros);
- `referencia`: su referencia visual ya verificada (`design/sets3d/express/referencia/`), que `express.py plantilla` copia al TRABAJO;
- `no_afirmar` y `rellenar`: lo que el director cambia (voz, titular, marcas, cifras, lugares reales, `aviso`, captions).

**Admitir una plantilla** (`express.py admitir <nombre> --desde <TRABAJO> --tipos … [--aprobada]`): su guion pasa
`video3d.py guion --check` en 0 (M3D15–M3D19 con la vara), el crítico le da **≥ 4** en detalle, vida, realismo y
claridad a cada mundo de cerca (un video cualquiera pide 3) y **el usuario vio su hoja y la aprobó** (`--aprobada`).
Sin eso NX8 no deja usarla. El detalle se garantiza ahí, no en cada video. Lo que hoy no cabe en ninguna plantilla
sale **a medida** (abajo), también en 3D.

Todas abren de cerca y dejan el mapa del país como un momento (C3D20); solo el sismo lleva `mapa_razon` (la onda cruza
el territorio).

**Hacer una plantilla** (sin prisa, fuera de una noticia): un boceto en `design/sets3d/express/<nombre>.json` (`boceto:
true`: tipos, vocabulario, `no_afirmar`, `rellenar` y qué mundo cuenta qué), un TRABAJO con `express.py evento …
--en-obra` (NX8 solo avisa y `entregar` se niega) sobre un hecho real ya verificado, y el Workflow `express` con `notas`
que digan que la plantilla se está haciendo: el director compone el guion modelo con el catálogo, el constructor (si
hace falta un escenario) va aparte y antes, con su referencia visual. Cuando el crítico da ≥ 4 a cada mundo de cerca y
el usuario aprueba la hoja: `express.py admitir <nombre> --desde <TRABAJO> --tipos … --aprobada`.

## A medida: el mundo se construye en la corrida

Sin plantilla de su tipo, un express **es un `/video-3d` corto con la verdad de una noticia**: no copia la construcción
aquí, usa la de siempre.

1. `express.py evento <TRABAJO> … --a-medida` anota `a_medida` en `evento.json` y en `video3d.json`. Con el evento ya
   escrito (tras un `sin_plantilla`), `express.py evento <TRABAJO> --a-medida` sola cambia ese TRABAJO de camino.
2. **Verificación**: Workflow `express` con `{trabajo, tema, solo_verificar: true}`: la misma fase (dos investigadores y
   un verificador), sin pedir plantilla → `verificado` o `no_verificado`.
3. **Guion**: Workflow `video3d` con `{trabajo, tema, modo: "express"}`. El director lee `express.md` (§ «A medida») y
   su digesto, que trae «Lo que se puede decir» y la sección «A MEDIDA»; diseña **a lo más 3 mundos** (NX8), un
   verificador busca la referencia visual de cada mundo de cerca y el `maqueta-constructor` hace lo que el catálogo no
   tiene. El crítico revisa con la vara de un 3D normal más lo de «Modo express»; la promesa, que un express no lleva,
   no bloquea. **Una sola parada** (`elegir_gancho_y_cierre`), en la que el usuario ve además el storyboard y la hoja
   de cada mundo: es la primera vez que ese mundo existe.
4. Voz, `producir` y entrega, como en el otro camino. `express.py reloj` dice la referencia de ≈ 90 min; el registro
   guarda `evento.a_medida` para medir cada camino por separado.

Lo que **no** se relaja: 42–57 s estimados y ≤ 60 s con la voz real (NX7), el chip «Preliminar · HH:MM», la atribución,
lo sensible y lo dibujado (NX10: ningún daño, humo, lava ni víctima que una fuente no sostenga). Si el crítico no llega
a la vara tras sus pasadas, **no se graba la voz**: se le dice al usuario y elige otra vuelta o el 2D
(`/noticia-express-historia`). El escenario no queda como plantilla: si lo merece, se hace aparte.

## Verdad para información preliminar (NX)

Los datos los revisa `express.py evento <TRABAJO> --check`; el guion, `video3d.py guion <TRABAJO> --check`.

| Gate | Qué exige |
|---|---|
| NX1 | **Frescura:** `evento.json` con tipo (`sismo`, `ley`, `crimen`, `desastre`), qué, dónde y cuándo **con hora**; el hecho pasó hace ≤ 48 h y ≥ 1 fuente es del día del hecho o del anterior |
| NX2 | **Hecho central:** `confirmado` (2 grupos) o de **una fuente oficial**; un «confirmado» con un solo grupo es `una_fuente` |
| NX3 | **Preliminar:** lo que puede cambiar (magnitud, víctimas, daños, capturados, vigencia) lleva `preliminar: true` y `corte: "AAAA-MM-DDTHH:MM"`. En el guion: el `aviso` (el chip fijo de la pantalla) dice «Preliminar» y la hora del último corte; la `fuente` de esa cifra dice de quién es y hasta cuándo; la voz dice la hora una vez (`corte_dice`) |
| NX4 | **Atribución:** lo de una sola fuente **no oficial** se atribuye en la voz de su escena («según…», «informó…», «reportó…») |
| NX5 | **Magnitud** (sismo): la oficial es la de INSIVUMEH; la del USGS, u otra, va `preliminar` y atribuida; dos distintas, las dos atribuidas; nunca un promedio |
| NX6 | **Sensibles:** nadie es culpable sin sentencia firme (ni «asesino», «sicario», «pandillero»…); una víctima se nombra solo si es adulta y su identidad la dio la autoridad o 2 medios (`evento.personas[].identidad`); nunca un menor; sin detalle morboso |
| NX7 | **Duración:** 42–57 s estimados; ≤ 60 s con la voz real (`tiempos`) |
| NX8 | **Plantilla:** el guion declara `plantilla`, está admitida, es del tipo del hecho y no usa piezas ni eventos fuera de su vocabulario. **A medida** (`evento.a_medida`): sin plantilla y con a lo más 3 mundos |
| NX9 | **Caption:** cada plataforma dice hasta cuándo valen los datos («Datos a las HH:MM») |
| NX10 | **Lo dibujado también se afirma:** una sacudida con `danos` > 0 va en una escena que ancla el hecho o la cifra del daño; nunca el hecho violento, el cuerpo ni el arma |

- **H37 sigue igual** (usuario, 2026-11-21): «aún no se sabe» no se dice. «CONRED no reporta víctimas hasta las 15:00»
  sí: es un hecho verificado, atribuido y con su hora.
- **Leer** siempre con `express.py leer <url> --trabajo <TRABAJO>`: baja otra vez y guarda una copia fechada en
  `TRABAJO/fuentes/` (el `archivo` que cita cada fuente). `historia.py leer` sirve la versión guardada y, al volver a
  bajar, pisa la anterior: no vale para una nota que cambia cada hora.
- **Lo aprendido en el piloto** (sismo del 2026-11-30): el sitio de INSIVUMEH no publica el boletín a tiempo (su mapa
  es JavaScript) y el de CONRED responde 403; lo que dicen llega primero por **AGN** (`agn.gt`, oficial) y por la
  prensa que cita su informe preliminar. La magnitud de INSIVUMEH citada por otro va igual `preliminar` y atribuida
  («INSIVUMEH lo midió en…»); el USGS da otra cifra y otro epicentro del mismo sismo: son dos mediciones, nunca un
  promedio. `express.py sismo` mira también a los vecinos (un sismo de Chiapas o de El Salvador se siente aquí).
- **Dónde mirar primero** (`express.py fuentes [tipo]`): sismo → INSIVUMEH, USGS (`express.py sismo`), CONRED; ley →
  Congreso, Diario de Centro América (hasta que se publica no está vigente); crimen → PNC, MP, INACIF y ≥ 2 medios;
  desastre → CONRED, INSIVUMEH.

### Redes

Lo primero suele salir en la cuenta oficial de la institución, y `leer` no lee redes. Se captura con **Claude in
Chrome, solo lectura**: abrir la publicación, copiar su texto, su URL y su hora a un `.txt` en `TRABAJO/fuentes/` y
citarlo como fuente con la URL de la publicación. **Solo cuenta la cuenta oficial de la institución** (la que enlaza su
sitio `.gob.gt`); el dominio de la red no está en la lista de fuentes, así que ese dato entra como `una_fuente` y se
confirma con el boletín o con la prensa en cuanto exista. Nunca un video viral, una foto sin autor ni «usuarios
reportan».

## La corrida

| # | Paso | Comando |
|---|---|---|
| 1 | Preparar y anotar el hecho (arranca el reloj) | `video3d.py preparar <slug> --tema "…" --modo express --musica-tema <tema> --duracion 50` · `express.py evento <TRABAJO> --tipo … --que … --cuando … --donde …` |
| 2 | Traer la plantilla de su tipo (a medida: `evento … --a-medida` y, en vez de los pasos 3–6, la Verificación con `solo_verificar` y el Workflow `video3d` con `modo: "express"`) | `express.py plantillas <tipo>` · `express.py plantilla <TRABAJO> <nombre>` |
| 3 | Verificación: dos investigadores en paralelo (oficial · prensa) y un verificador; si el hecho central no alcanza, **no hay video** (`no_verificado`) | Workflow `express` |
| 4 | Guion: el director rellena la plantilla (sin constructor), `guion --check` en 0 y storyboard | Workflow `express` |
| 5 | En paralelo (m588): un director escribe los 5 ganchos sobre el mismo cuadro cero (g1 = la escena 1 del guion), otro los 5 cierres probados y el crítico hace su pasada; lo que bloquea vuelve al director una vez. Un gancho o un cierre que no sale no tumba la corrida: la parada ofrece g1 o c1 y que el usuario dicte el suyo | Workflow `express` |
| 6 | **La única parada:** el usuario elige gancho y cierre (`elegir_gancho_y_cierre`) | reanudar con los args de `reanudar` (los de la corrida, con un marcador `<…>` en `gancho` y en `cierre`: se llenan los dos) → `listo_para_voz`; una fase rechazada se fuerza con el `reintento` que trae su error, sin corrida nueva (m589: «Paradas y cómo se reanuda» en `flujo-video3d.md`) |
| 7 | Voz (El Faraon 4, ≈ 750 créditos) y escucha | `referencias/fragmentos/voz-mcp.md` con `video3d.py` |
| 8 | Tiempos, render 9:16 y 4:5 y montaje | `video3d.py producir <TRABAJO>` |
| 9 | Entrega, memoria, costo y validación | en un comando: `video3d.py producir <TRABAJO> --entregar` (m592) = `video3d.py entregar` (lleva `evento.json` y cierra el reloj) · `memoria.py --video3d` · `costo.py --registrar --flujo video3d` · `make validate` |

Los 5 ganchos cambian solo el texto de la escena 1 (mismo evento 3D, misma cámara): por eso elegir otro gancho en la
parada no rehace el guion. `args.auto` deja la recomendación del crítico sin parar, **solo si el usuario lo pide**.
`express.py reloj <TRABAJO>` dice los minutos desde el paso 1; la meta es ≤ 45 con plantilla (a medida, la referencia
es ≈ 90).
La fase de Verificación (paso 3) se prueba sin red con `scripts/pruebas/express_verificacion.py`: el Workflow con
agentes simulados (sin `sin_verificar`; `no_verificado` por NX2 o sin investigadores) y los comandos del verificador
de verdad sobre un hecho sintético (`historia.py hechos --check --eje nx`, `express.py evento --check`, `video3d.py
datos --sumar`); `sin_verificar` queda solo para probar plantillas en obra.

## Estructura del video

4–6 escenas y el cierre, ≈ 650–780 caracteres de voz, sin promesa: (1) **gancho**: qué pasó, dónde y cuándo, sobre el
evento 3D del cuadro cero, sin alarma; (2) **lo que se sabe**, con lo preliminar y su corte; el mapa, un momento; (3)
**por qué pasa o qué cambia**; (4) **qué sigue o qué hacer**, según la autoridad; (5) **cierre** con la consecuencia
para quien mira. Guía del director: `referencias/roles/video3d-director/express.md`; del crítico: «Modo express» en
`referencias/roles/video-critico/3d.md`.

## Lo que queda fuera de esta versión

`actualiza:<slug>` (rehacer el video cuando cambia una cifra preliminar) y más plantillas (accidente vial, apagón,
incendio, volcán): cada una se hace aparte; mientras no exista, ese tipo de hecho sale a medida.
