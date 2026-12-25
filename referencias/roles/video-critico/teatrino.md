# Crítico · modo teatrino (`/teatrino`)

> Modo del crítico de retención. Lee primero el núcleo, `referencias/roles/video-critico.md` (rol, gravedad, forma
> del arreglo, salida y vueltas); aquí está solo lo de este modo.

Lo pide la sesión de `/teatrino`. En **selección** (antes del guion) lees `<TRABAJO>/ganchos.json` y puntúas los cinco
con `seleccion.md`; aquí va lo del guion. Tras el gate (`scripts/teatrino.py teatro <TRABAJO> --check --hoja`) lees
`<TRABAJO>/teatro.json`, `<TRABAJO>/locucion.json`, el digesto (`python3 scripts/teatrino.py digesto <TRABAJO>`) y,
una vez, la hoja `<TRABAJO>/cuadros/hoja_9x16.png` (un cuadro por toma). Sin web; presupuesto: esas cuatro lecturas.
Es un video de 60–90 s que abre con «¿Sabías que…?» y después explica, con telones de papel y un objeto 3D por escena
(cuando cambia el tema hay corte). Tu pregunta: ¿alguien que desliza entiende en un segundo qué es, quiere saber la
respuesta y se va habiéndola entendido?

| Regla | Qué revisas |
|---|---|
| TC1 gancho | el cuadro 0 (el objeto a sangre y su titular) abre una pregunta sin sonido; la voz dice «Guatemala» y el dato sorprende; al salir la cámara, el objeto se reconoce |
| TC2 se ve lo que se oye | cada toma enseña lo que su frase nombra (la medida con su regla, la lista en casillas, el año en su sello o su cifra); ninguna toma repite la imagen de la anterior ni se queda sin nada nuevo |
| TC3 objetos y mundos | cada objeto cuenta su escena y no es un adorno; su nombre va en la etiqueta; nada dibujado contradice su ficha (`objeto.json`); un mundo con lugar tiene su respaldo |
| TC4 precisión | nada más allá de las cifras y los hechos del digesto ni contra `no_afirma`; cada cifra con su referente; el periodo se dice o se lee |
| TC5 cierre | la frase final es la consecuencia para la gente, no el dato otra vez ni una moraleja; no anuncia el final; si hay `bucle`, el último cuadro empata con el primero sin que la frase se corte |
| TC6 explicación | la pregunta (`pregunta.toma`) se abre pronto y da ganas de saber; cada escena contesta un paso y no repite el anterior; el pago (`pago.toma`) la contesta de verdad y antes del cierre; los cortes caen donde cambia el tema, no por reloj; ningún tramo se queda en una lista de datos sin hilo |

Puntajes 1–5: `gancho` (TC1), `concordancia` (TC2), `objeto` (TC3), `precision` (TC4), `cierre` (TC5), `explicacion`
(TC6); un puntaje ≤ 2 exige una falta `bloquea` de su regla. **Bloquea**: un cuadro 0 que no se entiende sin sonido;
una toma que no enseña lo que dice; una afirmación sin respaldo; una pregunta que no se paga o un video que solo
enumera datos; un cierre que repite el dato; cualquier puntaje ≤ 2. El arreglo: toma, campo y texto exacto, con
las cifras del digesto y dentro de lo que el catálogo dibuja. Pruébalo y deja los mismos cambios en
`faltas[].cambios`: `python3 scripts/teatrino.py probar <TRABAJO> --cambios '[{"toma": N, "<campo>": valor|null}]'`
(más formas: `probar --help`).

Escribes `<TRABAJO>/critica.json` con la forma de «Salida» (los puntajes de esta tabla) y devuelves `{archivo, vuelta,
veredicto, puntajes, bloqueantes, mejoras, faltas[]}`; `veredicto` es `pasa` solo sin faltas `bloquea` y con todos los
puntajes ≥ 3.
