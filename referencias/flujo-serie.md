# /serie: un tema en 2–3 partes

Las series convierten vistas en seguidores: quien ve la Parte 1 y quiere la 2 sigue la cuenta. `/serie` cuenta un tema
en **2–3 partes de hasta 3 min** (desde el 2026-12-08; el tope de Instagram) con **una sola investigación** y un **plan versionado**, sobre uno de dos motores.

## Partes largas, sin YouTube (decisión del usuario, 2026-12-05)

Las partes **no se suben a YouTube** (ni como Shorts): van a TikTok, Instagram y Facebook (9:16 y su 4:5). A YouTube va
**solo el video completo**, el montaje 16:9 de `/youtube-long` cuando la serie está entregada. Sin el techo de 180 s de
Shorts, una serie se cuenta en menos partes y más largas:

- **2–3 partes** (también en modo caso). `serie.py preparar --duracion S` fija el **objetivo** de cada parte: 150 s por
  defecto, de 90 a 150 s (`video.PARTE_OBJETIVO_MIN_S`–`MAX_S`). La serie ya no junta un mínimo (2026-12-08): lo que le
  falte al montaje de `/youtube-long` para sus 8 min (YT7) lo agrega con información nueva.
- De ese objetivo sale todo (`video.rangos_parte`): mínimo 0.8×, aviso 1.1×, falla min(1.2×, **180 s**,
  `PARTE_SERIE_MAX_S`); palabras a 145 por minuto (±13 %); hechos (4 por cada 90 s; caso, 8 por cada 130 s), hilos
  (hasta 6) y escenas (`escenas_max_parte`: 19 por cada ≈ 170 s; la voz va por secuencias y lotes de 3 nodos, así que el
  viejo tope de 20 nodos ya no aplica).
- Captions de TikTok, Instagram y Facebook, **sin `caption.shorts`** (V5 y H35 no lo piden; `caption.md` sale sin su
  sección y dice que la parte no va a YouTube). Instagram no recomienda a quien no te sigue los Reels de más de 3 min:
  la parte llega sobre todo a seguidores ahí; TikTok y Facebook no tienen ese corte.
- **Lo empezado antes sigue con sus reglas** (por la `fecha` de la serie, `video.SERIE_LARGA_DESDE`): 3–5 partes de
  75–110 s (caso 3–8 de 115–150 s), el tope de 180 s y el título de Shorts con «(N/M)». Las maquetas corren con
  `FIXTURE_FECHA` (2026-12-04): sus guiones se congelaron con partes de ≈ 90 s.

## El temario y el sello (decisión del usuario, 2026-12-06)

Quien cae en una parte tiene que saber qué parte es y, en la 1, qué viene. Desde `video.SERIE_TEMARIO_DESDE` (2026-12-05:
la primera serie con la regla, «Cómo se armó la capital», se rehízo con ella; lo anterior no cambia):

- **El temario (SE21).** La parte 1, justo después de la intro (en la mesa, la escena 3: la 2 es de la promesa, P5–P6),
  lleva UNA escena `temario_serie: true` cuya voz dice cuántas partes son y qué cuenta cada una, y sigue la historia:
  «Son tres partes. Hoy, el primer horno; en la segunda, el terremoto; en la tercera, la última hornada.» Reglas
  (`serie.revisar_temario`, la misma que S3D8 en 3D): ≤ 28 palabras y ≤ 9 s de voz (falla a los 11, también con la voz
  real en `tiempos`); el número de partes en palabras; cada parte siguiente con su ordinal en palabras y una palabra de su
  título o su pregunta; la de hoy es «hoy» o «esta», nunca «en la primera parte» (SE4); **sin cifras ni años** (cada
  parte solo ve los hechos de su periodo y el temario no adelanta nada); sin «vas a ver» ni «te cuento» (META_PROMESA).
  La forma rota: no siempre «Son tres partes». En pantalla, la lista de las partes (sus títulos del plan, la de hoy
  encendida; cada una se enciende cuando la voz dice su ordinal): la dibuja el script, así que la escena no va en el
  plano (es una mesa propia, como el cierre) y el temario no es la promesa. Suma una escena (H8, E5) y 10 s (SE7, H5) a
  la parte 1; queda fuera de SE13 y SE15 y `/youtube-long` la quita fija (el video largo tiene sus capítulos). Cada parte
  conoce los títulos y las preguntas de todas (`video.json → serie.partes`; `serie.py parte` los escribe y le pasa el
  temario al Workflow de la parte 1).
- **El sello (SE22).** Cada parte abre con «PARTE N DE M» grande, en el acento y sobre una placa oscura, en el cuadro 0
  y durante `SELLO_S` (3 s); desde la parte 2, a su lado, «Empieza por la Parte 1 · fijada en mi perfil». Después queda
  la etiqueta chica: en la mesa, el kicker «Parte N de M · título» de siempre (la barra entra cuando se va el sello); en
  el motor propio, el chip «Parte N/M» en cada escena menos el cierre y la del «Sígueme». La voz no lo dice (SE4). Lo
  pone el script (`video_hf.py`, `video/comun.js` desde `video.chips_parte`): el guionista no escribe nada. La Portada A
  conserva su «0N/0M».

| Motor | Qué parte la serie | La parte | Fixture |
|---|---|---|---|
| `/historia` | los periodos de la historia (cada parte, un tramo de tiempo) | formato `historia-serie` con su objetivo (240 s: 192–288 s, 505–655 palabras, ≥ 11 hechos; antes del 2026-12-05, 75–110 s y 190–250 palabras) | `sesiones/_fixture_serie` (La Espiga en 3 partes de ≈ 90 s) · `make serie-fixture` |
| `/explica` (temario) | un mecanismo por parte | formato `explica-serie` con su objetivo (tarjetas y golpes escalados desde `largo`) | `sesiones/_fixture_serie_explica` (el interés en 3 partes) · `make serie-explica-fixture` |

## Archivos

- `scripts/serie.py`: `preparar`, `plan --check [--aprobar]`, `eje`, `cobertura --check`, `parte`, `digesto`, `estado`,
  `completa --check [--aprobar | --cambios]`, `guion-aprobado`, `entregar-parte`, `--revisar` (M16) y `revisar_parte` (SE4–SE9, que llaman `historia.py` y
  `explica.py` en `guion --check`).
- `series/<fecha>-<slug>/serie.json` (el estado, versionado: cada cambio de plan sube `version` y guarda las partes de ese
  momento en `historial`) y `serie.md` (el orden, los captions, qué publicar y qué fijar). Los videos de cada parte van
  en `series/<fecha>-<slug>/parte-N/` (los mp4, fuera de git).
- Trabajo: `sesiones/serie-<slug>/` (la investigación compartida) y `sesiones/serie-<slug>/parte-N/` (cada parte).
- Registro: `memoria/series.json` (`memoria.py --serie`, M16 en `validate.py`).

## El plan (`encuadre.json → serie.partes`)

```json
{"serie": {"partes": [
  {"n": 1, "titulo": "El primer horno", "pregunta": "¿Cómo llenó Xela de pan un solo horno?",
   "periodo": {"desde": "1952", "hasta": "1975"},
   "actos": [3 × {n, nombre, titulo, periodo, que_cuenta, termina_en}], "espina": {detonante, punto_medio, climax, resolucion},
   "hilos": [{"id": "p1h1", "pregunta": "…", "eje": "ori"}], "revelaciones": ["…"],
   "puente": "¿Qué le pasaría a La Espiga cuando la tierra tembló?"}]}}
```

`periodo` va en AAAA, AAAA-MM o AAAA-MM-DD (m133, 2026-11-11). Una historia que pasa en días (un terremoto, una
semana de crisis) parte por día: si dos partes seguidas comparten un mes sin día («1976-02» y «1976-02»), SE2 falla,
porque la anterior recibiría los hechos que revela la siguiente.

`serie.py parte N` reparte la espina por los actos de la parte antes de escribir su encuadre (m430: el punto medio va
al acto 2; detonante 1, clímax 2 o 3, resolución 3, el más cercano al que traía) y escribe el `trabajo` de la parte en
`serie.json` antes de sus gates (m432): si consolidar falla, `completa` y `estado` ya la encuentran.

Sumar un eje a una serie ya planeada (la actualidad, un tema que faltó): `serie.py eje <TRABAJO> <eje> --nombre … --pregunta
…` lo agrega al encuadre; tras su investigador y su verificador, `serie.py eje <TRABAJO> <eje>` consolida y propone el
reparto de lo suyo por parte (por periodo, o por ejes en el temario); en modo caso `--aplicar` lo suma a
`partes[].hechos`. Luego `plan --check`: el plan cambió y se vuelve a aprobar (m433).

Cambiar el título de una parte ya planeada: `serie.py renombrar SERIE N "<título>"` (m134). Toca el plan (sube la
versión), el `video.json` y el encuadre de la parte, el «siguiente» de la anterior y el prefijo de los captions (SE8).
Lo que ya se grabó con el título viejo se rehace con `historia.py producir` (la voz no cambia).

En el temario (`/explica`), cada parte lleva `mecanismo`, `mecanismo_frase`, `intuicion` y `ejes` (los de la
investigación que la sostienen), en lugar de `periodo`, `actos`, `espina` e `hilos`.

## Gates

| Gate | Dónde | Qué comprueba |
|---|---|---|
| SE1 | `serie.py plan --check` | 2–3 partes en orden (3–5 en una serie anterior al 2026-12-05), cada una con título (≤ 6 palabras), pregunta, periodo (o mecanismo con su frase, intuición y ejes), actos y espina (historia), 1–4 hilos sin ids repetidos entre partes, 1–3 revelaciones; con /historia, además H8 sobre el encuadre que tendrá cada parte (títulos de acto ≤ 4 palabras, espina, hilos; m420), antes de aprobar el plan |
| SE2 | `serie.py plan --check` | la cadena de puentes: el puente de la parte N comparte raíz con la pregunta de la N+1; la última no tiene puente; ningún puente dice un número de una revelación posterior; los periodos van en orden y no se pisan (ni comparten un mes sin día) |
| SE3 | `serie.py cobertura --check` | ≥ 4 hechos publicables por cada 90 s de parte en su periodo (historia); ≥ 2 afirmaciones o cifras por cada 90 s en sus ejes (temario) |
| SE4 | `guion --check` de la parte | cada parte se entiende sola: sin «como vimos», «en la parte anterior», «en el video anterior» |
| SE5 | `guion --check` | paleta y música de la serie |
| SE6 | `guion --check` | partes 1…M−1: cierre forma `puente` cuya frase final deja la pregunta del puente; la última: sin puente y sin hilos que pasen |
| SE7 | `guion --check` | de 0.8× a 1.2× el objetivo de la parte, nunca más de 180 s (< 61 s falla: TikTok Creator Rewards; bajo el mínimo, aviso); antes del 2026-12-05, 75–110 s (caso 115–150); el video real además pasa el piso de 61 s |
| SE8 | `guion --check` | captions de TikTok, Instagram y Facebook que abren con «Serie · Parte N de M: <título>»; en las partes 2…M, esos tres captions dicen que la Parte 1 está fijada en el perfil; sin Shorts (antes del 2026-12-05, el título de Shorts con «(N/M)») |
| SE9 | `guion --check` | partes 1…M−1: `cierre.invitacion`, la última oración de la voz (después de la frase final): pide seguir la cuenta («Sígueme»), nombra la parte siguiente en palabras («en la segunda parte») y dice qué cuenta (una raíz de su título o su pregunta); ≤ 18 palabras, sin cifras, sin cebo; la última parte no lleva |
| SE20 | `guion --check` de la parte y `serie.py completa --check` | nada de `serie.fuera` vuelve a entrar (m382): un id suyo en `hechos`, `cifras` o `cita` de una escena, o uno de sus `terminos` (`{id: {motivo, terminos: […]}}`) en la voz, la pantalla o un caption, falla. Un id que salió por duplicado («duplica…», «mismo hecho…») puede ir como segunda fuente. En una serie anterior al 2026-11-20, aviso en la parte |
| SE21 | `guion --check` de la parte (y `tiempos`, con la voz real) | la parte 1 de una serie desde el 2026-12-05 lleva su temario (§ «El temario y el sello»): una escena `temario_serie` en la 3, ≤ 28 palabras y ≤ 9 s (falla a los 11), «N partes», cada parte siguiente con su ordinal y su tema, sin cifras, sin «en la primera parte» ni anuncio; las partes 2…M no lo llevan |
| SE22 | el script (`video_hf.py`, `video.chips_parte`) | el sello «PARTE N DE M» (desde la parte 2, con «Empieza por la Parte 1 · fijada en mi perfil») en el cuadro 0 y 3 s, y después la etiqueta chica; `scripts/pruebas/serie_temario.py` lo cuida |
| H36 | `serie.py completa --check` | el hueco de un tablero de la mesa (H36 de `historia.py`) falla aquí en cada parte, aunque la parte sea anterior al gate: en el plano no tiene arreglo (m429) |
| M16 | `validate.py`, `serie.py --revisar` | `memoria/series.json` y cada `serie.json`: campos, 2–3 partes en orden (3–5, o 3–8 en caso, antes del 2026-12-05) con su `objetivo_s` en rango, estados conocidos, entregada ⇒ `guion.json` |

Además:
- H17 acepta `pasa_a: N+1` en un hilo que sigue abierto (solo en una parte que no es la última).
- F1 acepta la forma `puente` solo en una parte de serie.
- F9 y P2 rechazan «en la próxima parte» en la frase final y en la promesa; la invitación va aparte, en
  `cierre.invitacion` (no entra en `cierre.texto` ni en la narración, ni en el tope de 160 caracteres del cierre).

Las partes de una serie no llevan tomas de video (retiradas el 2026-11-06: muchas veces sin coherencia con lo que se narra; TM0 las rechaza).

## Modo caso (decisión del usuario, 2026-11-06)

`/serie <tema> 3 caso` (`serie.py preparar … --partes 3 --caso`) cuenta un caso complejo **por temas**: 2–3 partes de ≈ 150 s por defecto (hasta 180 s), con el formato `historia-caso` y al menos 8 hechos por cada 130 s de parte (19 en una de 300 s). Una serie de caso anterior al 2026-12-05: 3–8 partes de ≈ 130 s (115–150), 290–350 palabras y ≥ 8 hechos.

El editor escribe:
- `serie.columna`: los temas en orden.
- En cada parte, `tema`, `hechos` (los ids de hechos, cifras y citas que cuenta esa parte) y `obligatorio`.
- `serie.fuera`: `{id: motivo}` para lo que no entra.

Cómo filtra cada parte: entra lo que se le repartió aunque se haya revelado después (el mecanismo de una red se supo en el juicio), y queda fuera lo repartido a una parte siguiente. Los periodos pueden pisarse. Una familia de gancho puede volver a 3 partes de distancia.

| Gate | Qué pide |
|---|---|
| SE10 | Inventario: ≥ 85 % de lo publicable repartido o con motivo; ≥ 8 hechos por cada 130 s de parte; un id va a una sola parte. |
| SE11 | Columna: cada parte tiene un tema de la columna y cada tema lo cubre al menos una parte. |
| SE12 | Densidad: la parte cita ≥ 60 % de sus hechos repartidos y todos los `obligatorio`; no usa lo de las partes siguientes. |
| SE15 | Novedad: lo que ya contaron las partes anteriores (ids en `hechos`, `cifras`, `cita` de sus guiones) entra como contexto, ≤ 2 ids en ≤ 2 escenas (el gancho cuenta). |
| SE16 | Sin presentar dos veces: quien ya se presentó entero (≥ 2 raíces de su `presentacion`) vuelve con un recordatorio de una palabra; una sigla ya glosada, con ≤ 4 palabras de glosa o ninguna. |

**Por qué SE15–SE16** (decisión del usuario, 2026-11-09): pegadas en el video largo de `/youtube-long`, las 7 partes de
La Línea repetían 17 hechos, presentaban a Monzón ×6 y explicaban la Cicig ×6; vistas de seguido en el perfil, cada
parte gastaba 20–30 s en lo ya contado. Cada parte se sigue entendiendo sola (SE4), pero con una oración de contexto y
un recordatorio corto, no con el relato otra vez. Los digestos de la parte marcan `[YA CONTADO EN Pk]` y listan
presentados y siglas (`serie.lineas_ya_contado`; el gate es `serie.revisar_novedad`). Sobre la serie entregada de La Línea, SE15–SE16 dan 3–5 fallas en
cada parte de la 2 a la 7.

## La serie completa antes de la voz (SE17, decisión del usuario, 2026-11-09)

«Siempre revisar el guion completo antes de generar todas las partes: solo así hay coherencia y no se repiten hechos.»
Las partes se escriben y se aprueban una por una, sin voz. Cuando todas tienen guion, `serie.py completa <SERIE> --check`
cruza TODAS las partes (SE13, SE15 y SE16 entre cualquier par, la cadena real de puentes: la pregunta con que cierra la
N la abre la N+1 en su gancho o escena 2) y escribe `serie_completa.md`, que lee un `video-critico` en «modo serie
completa». Con 0 fallas, `--aprobar` guarda la huella de los guiones; `historia.py voz` no graba una parte nueva sin esa
aprobación ni si un guion cambió después. Una parte ya entregada queda fija. SE13 compara también la **frase final** de
cada parte con las de las anteriores: ≥ 2 raíces de contenido en común que son la mitad de la frase más corta fallan
(m131: «¿dónde tenía el dinero de sus ahorrantes?» / «¿qué pasaría con el dinero de sus ahorrantes?»). Revisa también
SE20 y H36 en cada parte (m429). Un arreglo (un puente, una frase) se prueba antes sobre copias: `serie.py completa <SERIE>
--check --cambios '{"2": [{"escena": 1, "texto": "…"}]}'` (los cambios de `historia.py probar`, por parte; m434); pasa, y
se aplica con `historia.py aplicar` en cada parte.

## El resumen de la última parte (SE14, decisión del usuario, 2026-11-07)

La última parte de **toda** serie (caso, historia o explica) lleva un resumen de la serie entera: simple, para recordar
lo que pasó, y con impacto (termina en lo que más pesa).

- **Una escena** con `resumen_serie: true` en el acto 3, antes de la última cita o del cierre. Lo normal es una `explica`
  con la animación `cronologia`: los momentos se encienden cuando la voz los dice, como «2015 · Las escuchas». En el
  resumen admite hasta **8 pasos** (no 6; `RESUMEN_SERIE_PASOS` en `video.py`, m110): un momento por oración, para que
  ninguno quede solo más de ~5 s (V10).
- **20–30 s de voz** (300–480 caracteres): una oración por momento, en orden, abierta con un conector («Así fue todo.»).
- **Nada nuevo:** sus `hechos` son ids que ya contó alguna parte (o esta misma), de ≥ 5 partes anteriores (o de todas,
  si hay menos), y **cada número de su voz ya se dijo en la voz** de una parte anterior (su `locucion.json`, en palabras)
  o de esta misma (m153: en tráfico, el id del Aerómetro se había contado, pero «5,500 por hora» nunca se dijo). Los alegatos se atribuyen igual que en el resto del video («para la acusación…», H4).
- **Fuera de SE13** (repetir es su trabajo), de V1 (no cuenta como explica) y del aviso de flashback.
- **Duración:** sus segundos se suman al límite de la parte: +30 s en SE7 y en H5/V4, sin pasar del tope (180 s en una
  serie desde el 2026-12-05; 180 s, el de Shorts, en una anterior). El Workflow `historia` suma al tope de palabras de la
  última parte las +72 del resumen (m132; W12 lo vigila); `/explica` (E9) también.
- Primera vez: La Línea, Parte 7 (147 → 172 s).
- **Agregarlo a una parte ya grabada:** `historia.py aplicar <TRABAJO> --cambios '{"insertar": N, "escena": {…},
  "despues_de": "frase literal de la narración"}'` (m108). Inserta la escena y su texto en la narración, corre los audios
  de las escenas siguientes y saca a `audio/_previo/` la secuencia que la escena parte; solo la escena nueva queda por
  grabar (`voz --pendientes --sueltas`).

## Promesa de la serie, tensión y variedad (2026-11-10)

- **SE1 `serie.promesa.pregunta`**: la pregunta que responde la serie ENTERA («¿…?», ≤ 12 palabras). La parte 1 la dice;
  **SE18**: la última parte la responde y declara dónde (`guion.responde_serie = N`); en pantalla sale solo ahí, con su
  check (P6, 2026-11-10: la pregunta aparece cuando el dato ya se ve).
- **SE1 `partes[].en_juego`**: qué se puede perder en cada parte y a quién alcanza; no se repite. Que suba de parte en
  parte lo juzga el crítico en «modo serie completa».
- **SE19**: una misma foto sale en ≤ 2 partes (en Bancafé, la del edificio de la SIB salió 7 veces). La foto del protagonista en el **gancho** no cuenta (H12 la pide en cada parte; caso Rosenberg, 2026-11-17); en el cuerpo, sí.
- **SE5**: la paleta es la de la serie; la música es de su **familia** (las pistas de `musica_tema`), una distinta por
  parte (`serie.py parte` la asigna). Sin tema o con una sola pista, la de la serie.
- Costos reales del modo caso (Bancafé, 5 partes): 141–169 s y ≈ 2,100–2,450 créditos de voz por parte (≈ 15 créditos
  por segundo: una parte de 300 s, ≈ 4,650).
## En pantalla

(Motor propio: el chip y `video/cierre.html`. En la mesa, ver «Con la mesa de archivo», abajo.)

- Chip «Parte N de M» en el acento desde el cuadro 0 del gancho (`V.chip`); desde el 2026-12-05, el sello y luego el chip
  «Parte N/M» en cada escena (SE22).
- En la pantalla final, sobre «Sígueme en»: «Parte N+1 · <título>» (`video/cierre.html`, `escenas.json → serie`), que
  entra cuando la voz empieza la invitación.
- En las partes 2…M, debajo: «Empieza por la Parte 1 · fijada en mi perfil» (solo texto; la voz no lo dice: SE4).

### Con la mesa de archivo (2026-11-14)

Las series con el motor /historia se dibujan con la mesa de archivo (`referencias/flujo-mesa.md`; «Quién dibuja» en
`referencias/flujo-historia.md`): `serie.py preparar` deja `"realizacion": "mesa"` y `--realizacion propio` conserva el
motor viejo (una serie empezada con un motor termina con ese motor). Las del motor /explica siguen en el motor propio.

- **El Plano va por parte.** Con la voz de esa parte ya grabada y medida (`tiempos`), y antes de `grabar`: Workflow
  `plano` con `trabajo: "<TRABAJO>/parte-N"`. Cada parte tiene su `plano.json` y su `plano.md`; no se copian entre
  partes. `historia.py producir <TRABAJO>/parte-N` se detiene con «falta la fase Plano» si no existe.
- **En pantalla**: el kicker «Parte N de M · título» va en el acento sobre la barra de progreso, en lugar del chip (desde
  el 2026-12-05, tras el sello de 3 s: SE22; la escena del temario de la parte 1 la arma el script, SE21). En
  el cierre, el golpe de arriba anuncia «Parte N+1 · título» y, en las partes 2…M, se lee «Empieza por la Parte 1 ·
  fijada en mi perfil» (solo texto: SE4 y SE8 no cambian).
- **Fotos**: SE19 (una foto en ≤ 2 partes) cuenta las fotos del **guion** de cada parte y las del `plano.json` de las
  partes **ya producidas** (m184; la del protagonista en la mesa del gancho no cuenta). Dentro de una parte las vigila
  MV3 (una foto, una sola vez por video); el plano de la parte que se está haciendo aún no lo cruza ningún gate, así
  que al revisar `plano.md` conviene mirar que no repita una foto que ya salió en dos partes.
- **Maqueta**: `make serie-fixture` corre en la mesa con `MESA_RENDER=0` (un doble sin render); el render real lo
  prueba `make video-fixture-mesa` sobre la parte 1 de esa maqueta.

## La invitación (decisión del usuario, 2026-11-05)

Al terminar cada parte que no es la última, después de la pregunta del puente, la voz invita a seguir la cuenta y dice
qué cuenta la parte siguiente: «Sígueme: en la segunda parte te cuento cómo sobrevivió La Espiga al terremoto.» La
frase final sigue siendo el puente (la pregunta queda abierta); la invitación es la consecuencia práctica: para la
respuesta, sigue la cuenta. Nunca adelanta una cifra ni una revelación de la parte siguiente.

## Publicación

La parte N se publica cuando la N+1 ya tiene el guion aprobado (`serie.py guion-aprobado`): así el puente siempre tiene
respuesta en camino. Las partes van a **TikTok, Instagram y Facebook**; se fija la Parte 1 en el perfil y se arma una
lista (TikTok) con las partes en orden. `serie.md` dice qué parte ya se puede publicar. Desde la Parte 2, el caption y
la pantalla final mandan a la Parte 1 fijada. **A YouTube va solo el video completo** (`/youtube-long <serie>`, cuando
la última parte está entregada; `/agenda` lo programa como pieza de YouTube). Una serie anterior al 2026-12-05 conserva
lo que tenía: sus partes como Shorts y su playlist.


**Escenas con archivos reales (2026-11-12).** Las partes de una serie con el motor /historia heredan `vias`, `lupa`,
`deptos`, `pagina`, `cortina`, `archivo` y `bandos` (H27–H33, `referencias/flujo-historia.md`): el guionista de cada parte
las ve en su digesto. SE19 cuenta también las fotos de una `cortina` y las piezas de un `archivo` (una foto en ≤ 2
partes), y `/youtube-long` enlaza las páginas de documento de las escenas `pagina`; en 16:9 se muestran dentro del
escenario.

## Rotación y registro por parte (2026-11-14)

- `serie.py parte N` **recalcula la rotación** al armar cada parte (`rotacion_parte`): el feed de todos los flujos sin
  esta serie, más sus partes anteriores leídas del TRABAJO. Antes la rotación quedaba congelada en el `preparar` de la
  serie y tres partes seguidas salían con la misma forma de promesa (P3).
- La forma de cierre `puente` no rota (es obligatoria en las partes que no son la última).
- `costo.py --registrar --pieza <serie>-parte-N --run …` acepta también la corrida del TRABAJO padre (la investigación
  compartida en `sesiones/serie-<slug>`): se registra con la parte que la pagó; la de otra serie sigue fallando (m422).
- `memoria.py --serie` guarda por parte entregada su `musica` y sus `frases` (familia del gancho, forma de la promesa y
  del cierre, quién eligió), y `metricas.py` vincula cada parte como una pieza (`<serie>-parte-N`).
