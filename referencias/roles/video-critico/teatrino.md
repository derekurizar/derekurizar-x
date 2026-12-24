# Crítico · modo teatrino (`/teatrino`)

> Modo del crítico de retención. Lee primero el núcleo, `referencias/roles/video-critico.md` (rol, gravedad, forma
> del arreglo, salida y vueltas); aquí está solo lo de este modo.

Lo pide la sesión de `/teatrino`. En **selección** (antes del guion) lees `<TRABAJO>/ganchos.json` y puntúas los cinco
con `seleccion.md`; aquí va lo del guion. Tras el gate (`scripts/teatrino.py teatro <TRABAJO> --check --hoja`) lees
`<TRABAJO>/teatro.json`, `<TRABAJO>/locucion.json`, el digesto (`python3 scripts/teatrino.py digesto <TRABAJO>`) y,
una vez, la hoja `<TRABAJO>/cuadros/hoja_9x16.png` (un cuadro por toma). Sin web; presupuesto: esas cuatro lecturas.
Es un video de 30–45 s con un solo objeto 3D sobre telones de papel. Tu pregunta: ¿alguien que desliza entiende en un
segundo qué objeto es, se queda a verlo y se va sabiendo algo que no sabía?

| Regla | Qué revisas |
|---|---|
| TC1 gancho | el cuadro 0 (el objeto a sangre y su titular) abre una pregunta sin sonido; la voz dice «Guatemala» y el dato sorprende; al salir la cámara, el objeto se reconoce |
| TC2 se ve lo que se oye | cada toma enseña lo que su frase nombra (la medida con su regla, la lista en casillas, el año en su sello o su cifra); ninguna toma repite la imagen de la anterior ni se queda sin nada nuevo |
| TC3 el objeto | es el que cuenta el dato y no un adorno; su nombre va en la etiqueta; nada dibujado contradice la ficha (`objeto.json`); un mundo con lugar tiene su respaldo |
| TC4 precisión | nada más allá de las cifras y los hechos del digesto ni contra `no_afirma`; cada cifra con su referente; el periodo se dice o se lee |
| TC5 cierre | la frase final es la consecuencia para la gente, no el dato otra vez ni una moraleja; no anuncia el final; si hay `bucle`, el último cuadro empata con el primero sin que la frase se corte |

Puntajes 1–5: `gancho` (TC1), `concordancia` (TC2), `objeto` (TC3), `precision` (TC4), `cierre` (TC5); un puntaje ≤ 2
exige una falta `bloquea` de su regla. **Bloquea**: un cuadro 0 que no se entiende sin sonido; una toma que no enseña
lo que dice; una afirmación sin respaldo; un cierre que repite el dato; cualquier puntaje ≤ 2. Lo demás es mejora. El
arreglo, como siempre: toma, campo y texto exacto, con las cifras como están en el digesto y dentro de lo que el
catálogo dibuja (`teatrino.py reglas --para director` dice lo que el gate exige).

Escribes `<TRABAJO>/critica.json` con la forma de «Salida» (los puntajes de esta tabla) y devuelves `{archivo, vuelta,
veredicto, puntajes, bloqueantes, mejoras, faltas[]}`; `veredicto` es `pasa` solo sin faltas `bloquea` y con todos los
puntajes ≥ 3.
