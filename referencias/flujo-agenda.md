# /agenda: el content manager

`/agenda [hoy|semana|AAAA-MM-DD] [replan]` planifica de hoy al domingo qué se publica cada día, en qué plataforma y a
qué hora, y qué hay que producir para llenar cada espacio. Comando: `.claude/commands/agenda.md`; script:
`scripts/agenda.py` (el único que escribe `agenda/<AAAA-Wnn>/agenda.json` y `agenda.md`).

## Espacios por día

Sin noticieros: el usuario no los publica.

- **A · pieza fuerte**, 09:00: historia, explica, parte de serie, `/video`, `/video-3d` o el video completo de una serie
  (`youtube`, de `/youtube-long`).
- **B · pieza corta**, 19:30: «¿Sabías que…?» o departamento.
- **C · carrusel** (opcional), 13:00.
- **Extra · noticia express** (`/noticia-express` y `/noticia-express-historia`; registro con `modo: express`,
  `agenda.EXTRAS`): no ocupa espacio ni cuenta para el tope; `agenda.py hoy` la lista aparte con su hora de corte y se
  publica en cuanto está.

Como máximo 2 videos al día; cada video va a las cuatro plataformas en 9:16, con su 4:5 al feed. **Salvo las series
(2026-12-05)**: una parte de una serie nueva (`/serie` o serie 3D) va a TikTok, Instagram y Facebook, **nunca a YouTube**,
y el video completo de la serie (`/youtube-long`, 16:9) va **solo a YouTube**. Cada espacio guarda sus `plataformas`
(`agenda.plataformas_de`: `sin_youtube` en las partes) y AG8 las coteja; `publicado` cierra el espacio con las suyas.

En Facebook, cada video lleva un estilo de descripción que rota (historia, pregunta, dato, lista). La sesión la escribe
con `agenda.py facebook`, y `metricas.py rendimiento --por estilo_fb` mide cuál rinde.

## Cómo se llenan los espacios

En este orden:

1. Lo listo sin publicar, cruzando `memoria/` con `memoria/metricas.json`: lo corto al B, lo demás al A.
2. Las partes de `/serie` que ya se pueden publicar (A): la parte N se publica cuando la N+1 tiene el guion aprobado. Las
   partes de una serie 3D entran por el paso 1, en orden de parte. Después, el video completo de una serie ya entregado
   por `/youtube-long` (`memoria/youtube.json`, estado `publicable`): el primer espacio A libre tras la última parte que
   esa semana programa.
3. ≤ 2 fechas del calendario (`ideas/calendario.json`): un dato a «¿Sabías que…?» en el B, un hilo a `/video` en el A,
   nunca antes de su fecha.
4. El siguiente `/departamento` (B).
5. La mezcla: el A con ≥ 3 historias y 1 explica; el B es «¿Sabías que…?».

Lo que no tiene pieza es una **orden de producción** con su comando, su día, sus minutos y sus créditos. Los temas los
propone la sesión y **los elige el usuario**.

## De dónde salen los minutos y los créditos (m214)

Cada orden lleva la **mediana medida** de su formato cuando hay ≥ 3 mediciones y, si no, el estimado fijo de `FORMATOS`
en `scripts/agenda.py`. El espacio lo dice en `origen` y `agenda.md` lo muestra junto al número: «mediana de 13» o
«estimado».

- **Créditos de voz**: el `creditos_voz` de los registros del formato (`historias.json`, `explicaciones.json`,
  `sabias.json`, `congreso.json`, `videos3d.json`; `videos.json` partido en `video` y `departamento`; las partes
  entregadas de `series.json`).
- **Minutos**: `memoria/costos.json`, que llena `costo.py --registrar` al cerrar cada pieza (lo escribe `memoria.py
  --costo`; M22 en `validate.py`). Por pieza cuenta **lo que se trabajó de verdad** (m590, desde el 2026-12-01): la suma
  de `minutos_activos` de sus corridas y de los agentes que la sesión lanzó sueltos (la investigación; una entrada con
  workflow `sesion`) más `minutos_producir` (los pasos de `<TRABAJO>/producir.log`), sin las esperas del usuario ni las
  noches. Una pieza registrada antes (alguna entrada sin `minutos_activos`) sigue como estaba: el reloj hasta la entrega
  (`minutos_pieza`, con `--entrega`; en los registros nuevos ya no cuenta los huecos de más de 30 min) y, si no
  se midió, la suma de los minutos de sus corridas; sin `minutos_producir` o sin reloj el origen añade «solo agentes» (sin voz ni render: la
  orden tarda algo más).
- `python3 scripts/agenda.py medidas [--memoria DIR]` lista por formato el estimado fijo, cuántas mediciones hay y la
  mediana (solo lectura).

Al cerrar una pieza: `python3 scripts/costo.py --registrar --pieza <id o slug> --flujo <flujo> --run wf_a wf_b …
--entrega <carpeta de entrega>` (sin `--run`, la última corrida; `--dry-run` para ver sin escribir).

## Registrar una pieza marca su espacio (m063)

Al registrar un video (`memoria.py --video|--historia|--explica|--sabias|--congreso|--video3d`, una parte recién
entregada con `--serie`), si una agenda que no ha terminado tiene **un** espacio sin producir con ese tema (el criterio
de AG4) y de ese formato, queda `producido` con la ruta de la entrega: lo escribe `agenda.ligar_pieza`, así que
`make validate` ya no falla por M18/AG4 hasta correr `producido` a mano. Si casan varios espacios no marca ninguno y
avisa (elige con `agenda.py producido SLOT --ruta …`); si casa uno de otro formato, avisa y no marca; si no casa
ninguno, no hace nada. Nunca con `--dry-run` ni con una maqueta.

## Comandos de `scripts/agenda.py`

- `plan [--desde] [--memoria] [--dir]`: inventario de los registros cruzado con `memoria/metricas.json` (`listas`,
  `incompletas`, `calendario_en`, `series_publicables`, `departamento_siguiente`, `mezcla` por
  `metricas.rendimiento --por flujo`). Conserva lo de antes de `desde` y lo que tiene tema, está producido o publicado.
- `tema SLOT "<tema>"` (AG4) → `producido SLOT --ruta` (a mano solo si el registro no lo marcó) → `publicado SLOT
  [--plataforma]`.
- `medidas`: las medianas medidas por formato y los estimados fijos.
- `hoy`: los archivos 9:16 y 4:5 del día y los bloques de `caption.md`.
- `facebook`: la descripción de Facebook con el estilo que toca.
- `make tablero` (`memoria/publicacion.json`) manda sobre `plan`: sus fechas, lo publicado y lo omitido.
- `--check`: gates **AG1–AG9** (M18 en `validate.py`, solo semanas sin terminar).

Maqueta: `sesiones/_fixture_agenda/memoria` (registros congelados, con el `costos.json` de las corridas reales de sus
historias y videos; `make agenda-fixture` = la semana del 4 al 8 de noviembre). Pruebas: `scripts/pruebas/resto_costos.py`.
