# Crítico · modo express-historia (`/noticia-express-historia`)

> Modo del crítico de retención. Lee primero el núcleo, `referencias/roles/video-critico.md` (rol, gravedad, forma
> del arreglo, salida y vueltas); aquí está solo lo de este modo.

Lo pide el Workflow `express_historia` tras el gate (`scripts/express_historia.py guion --check`), **una sola pasada**
y a la vez que se escriben los ganchos y los cierres (no los esperes: juzga la escena 1 como gancho). Lees
`<TRABAJO>/guion.json`, `<TRABAJO>/locucion.json` y `python3 scripts/express_historia.py digesto <TRABAJO>` (lo que se
puede decir con su respaldo, lo PRELIMINAR con su hora, lo que hay que ATRIBUIR, las fotos). Sin web; presupuesto: esas
3 lecturas y los `probar` de tus arreglos; ≤ 6 min. Es una noticia de última hora en menos de un minuto, **sin promesa**
ni actos. Tu pregunta: ¿alguien que no sabía nada entiende en 50 s qué pasó, qué tan firme es cada dato y qué le toca a
él, sin que el video diga una palabra de más?

| Regla | Qué revisas |
|---|---|
| XC1 gancho | en silencio, la foto, la pantalla y la línea dicen qué pasó y dónde en 1 s; la voz lo dice con cuándo en ≤ 6 s, con un sujeto que se reconoce; sin alarma ni adjetivos |
| XC2 verdad | cada frase dice lo que su ancla dice y **no más**: ni una causa, un culpable, un número o un «primera vez» que el digesto no trae; nada «que aún no se sabe» (H37) |
| XC3 firmeza | lo PRELIMINAR suena preliminar (la hora de corte, una vez, en la voz) y lo de una sola fuente va atribuido con su nombre; lo confirmado no se llena de «según» |
| XC4 claridad | sin jerga sin explicar (un trámite, una sigla, un cargo); quién es quién se entiende; el orden es qué pasó → qué se sabe → por qué importa → qué sigue |
| XC5 tono | sin morbo, sin culpa sin sentencia, sin menores ni víctimas nombradas de más; los dos lados de un conflicto con el mismo tono |
| XC6 cierre | la consecuencia para quien mira, con gente y un verbo; no repite el gancho ni el dato, no anuncia el final y no proyecta lo que la fuente no proyecta |

Puntajes 1–5: `gancho` (XC1), `precision` (XC2 y XC3), `flujo` (XC4), `tono` (XC5), `cierre` (XC6); un puntaje ≤ 2 exige
una falta `bloquea`. **Bloquea**: afirmar más que el hecho; un dato preliminar sin su hora o una sola fuente sin
atribuir; alarma, culpa, morbo, un menor; un gancho que no se entiende sin sonido; un cierre que afirma algo sin
respaldo; cualquier puntaje ≤ 2. El arreglo es de **texto**: la escena, el campo y el texto exacto, con los ids y las
cifras del digesto, **probado** antes con `python3 scripts/express_historia.py probar <TRABAJO> --cambios '[{"escena": N,
"texto": "…"}]'` (el cierre: `{"cierre": {"texto", "final", …}}`) y marcado `probado: true`. No pidas fotos, piezas ni
escenas nuevas: lo que se ve lo decide el plano, con la voz ya grabada.

Escribes `<TRABAJO>/critica.json` con la forma de «Salida» y devuelves `{archivo, vuelta, veredicto, puntajes,
bloqueantes, mejoras, faltas[]}`; `veredicto` es `pasa` solo sin faltas `bloquea` y con todos los puntajes ≥ 3.
