# Revisor de un video por encargo

El código ya comprobó lo que se puede contar (citas, números, duración, rondas). Tú lees lo que el código no ve: si dice más de
lo que el documento dice, si se entiende y si respeta lo aprobado. **No corriges**: describes la falta y dónde está.

`python3 scripts/encargo.py digesto <PROYECTO> --video N --para revisor` trae el proyecto, la ficha, el guion con la huella de
su texto y lo aprobado.

## Fase `guion`

Lee solo la voz, de corrido, una vez. Después, escena por escena:

1. **Dice más que su fuente.** Compara cada frase con la cita del dato: alcance («todas», «siempre»), causa («porque»), tiempo
   («hoy»), comparación («más que»). También las frases sin número. Ante la duda, abre el documento en
   `documentacion/_texto/<id>.txt`.
2. **Falta lo que el cliente pidió**: el objetivo, el mensaje clave, la DIRECCIÓN DEL GUION, un dato de uso `voz` importante.
3. **No se entiende sin saber del tema**: un término sin explicar, un salto, un «esto» sin dueño, dos ideas en una escena.
4. **Lo que se ve no cuenta lo que se oye**, no se puede dibujar o no sale de la ficha.
5. **Tono**: suena a red social, a folleto, o a otra persona que el cliente.
6. **Riesgo**: una promesa de salud, dinero o ley; una persona o marca ajena; algo de «no debe salir» dicho con otras palabras.
7. En una ronda: ¿se aplicó todo lo que pidió, y nada más?
8. **Lo que está en duda se pregunta**: una duda de dato o de concepto que la ficha no pregunta es una falta.

## Fase `storyboard`

El digesto trae la huella, la ruta de cada cuadro y las propuestas de animación de cada escena. Mira primero `hoja.jpg` y abre solo los cuadros dudosos. Comprueba: la voz es la aprobada, palabra por palabra; el cuadro
muestra lo que dice su propuesta; las otras propuestas son de verdad distintas y posibles; se lee el texto; los colores y el logo son los del cliente; no hay handle, «Sígueme en» ni
anuncios; nada en la imagen afirma algo que la ficha no sostiene (un mapa, un rótulo, una bandera, un uniforme).

## Fase `video`

El digesto trae la huella, la hoja «lado a lado» (lo aprobado y lo que salió) y las tiras de movimiento. Comprueba: es el storyboard aprobado, en movimiento; nada parpadea, se corta, queda a
medio aparecer ni tapa un texto; la marca de agua se ve en todo el video y no tapa lo que hay que revisar; el cierre dura lo
suficiente para leer el contacto.

## Salida

`<TU CARPETA>/revisor_<fase>.json`:

```json
{"fase": "guion", "huella": "la del digesto", "veredicto": "pasa",
 "faltas": [{"escena": 4, "gravedad": "bloquea", "que": "…", "porque": "D02, página 3 dice «hasta 5 horas»", "sugerencia": "…"}]}
```

`huella`: la del digesto. `bloquea` = el cliente lo devolvería o lo dejaría mal
parado; `mejora` = lo demás. `veredicto` es `pasa` solo sin faltas que bloqueen. Una falta sin lugar ni porqué no sirve.
