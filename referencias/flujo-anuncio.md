# Anuncios en los videos

La pausa de anuncio y el mensaje fijo del cierre. Decisiones del usuario (2026-11-30); el código es `scripts/anuncio.py`,
las plantillas viven en `design/anuncios/plantillas/` y los anunciantes en **`ads/`** (un folder por compañía).

## Reglas

- **Solo si el usuario lo pide.** Un anuncio entra con `anuncio:<marca>`; el espacio sin anunciante, con `anuncio:libre`.
  Sin el sufijo no hay nada: ningún agente (guionista, crítico, realizador, director) lo propone ni lo añade (AD7).
- **Una sola pausa por video, de 6 a 10 s**, a la mitad (45–55 %; si ningún corte de escena cae ahí, 40–60 % o `--tras eN`),
  nunca tras el gancho, junto al pago ni antes del cierre.
- **Nunca en videos cortos**: solo en videos de 60 s o más; `/sabias` y `/noticia-express` nunca (AD8).
- **El amarillo es solo del anuncio** (`design/tokens.json → noche.anuncio`): el tramo de la barra de progreso, el rótulo
  «Anuncio», el filo de la tarjeta y el filo del mensaje del cierre. Ninguna paleta lo usa.
- **Rótulo y pagador a la vista**: «Anuncio» arriba y «Espacio pagado por …» abajo durante toda la pausa (AD4).
- **Se guarda la versión sin anuncio**: `salida/sin_anuncio/` y `escenas.sin_anuncio.json`.
- **Los techos de duración de cada flujo miden la historia sin el anuncio**; el de Shorts (180 s) sí lo cuenta (AD2). Una
  parte de serie desde el 2026-12-05 no va a YouTube: su techo con el anuncio es el de la parte (180 s desde el 2026-12-08).
- **La voz**: por ahora El Faraon 4 lee la frase (`voz` en la ficha de la marca, cambiable); se graba UNA vez por marca
  (`ads/<id>/voz.mp3`) y se reutiliza en cada video. Sin audio grabado, la pausa va con música.
- **El mensaje del cierre** — «Si quieres anunciarte con nosotros, mándanos mensaje.» (`anuncio.MENSAJE`) — sale bajo
  «Sígueme en» en todos los videos, con o sin anuncio. Entra con «Sígueme en» para que alcance a leerse en la cola de 2.8 s.

## Cómo se aplica

El anuncio entra **sobre un video ya producido** (también en una corrida nueva: primero el video limpio, después el
anuncio). Por eso `/inyectar-anuncio` y el sufijo `anuncio:<marca>` son el mismo camino:

1. `anuncio.py inyectar <TRABAJO> --marca <id|libre> [--plantilla id] [--tras eN]` guarda la versión sin anuncio, inserta la
   escena `anuncio` (n 900, clave `e900`) en `escenas.json`, deja su audio (`audio/voz_900_r.mp3`: silencio o la voz de la
   marca) y anota el pedido en `video.json → anuncio`.
2. `<flujo>.py producir <TRABAJO> --desde grabar` vuelve a grabar y montar 9:16 y 4:5 con la misma voz (0 créditos). Si
   `tiempos` se repite, `producir` repone el anuncio solo.
3. `anuncio.py check <TRABAJO>` deja AD1–AD8 en 0. `anuncio.py quitar <TRABAJO>` deshace.

La escena no va en el plano: la arma el script, como el cierre (`PROPIAS` en `video_hf.py`); su mesa se llama `man` y no
corre la numeración de las demás. Durante la pausa no hay subtítulos, golpe de arriba ni «Sígueme» de la mitad (que se
aparta al menos 6 s).

## Plantillas y marcas

- `design/anuncios/plantillas/`: `catalogo.json`, `anuncio.css` y un HTML por plantilla — `mesa` (por defecto), `pantalla`,
  `clasificado`, `patrocinio` y `libre`. Campos `{{rotulo}} {{cuenta}} {{avance}} {{logo}} {{marca}} {{frase}} {{donde}}
  {{pie}} {{mensaje}} {{handle}}`; `data-an` marca lo que entra, en orden; colores solo por variables (`--an…`).
- **`ads/<id>/`** es todo lo de un anunciante: `empresa.md` (qué es, a quién le habla, qué quiere decir, qué no se dice,
  contacto y trato), `logo.*`, `voz.mp3` y `marca.json`: `nombre`, `frase` (≤ 12 palabras), `donde`, `logo` (archivo local), `plantilla`,
  `duracion_s`, `voz {nombre, modelo, texto, archivo}` y `aprobada {fecha, por}`.
- `anuncio.py marca nueva <id> …` → `marca check <id>` → `previa <id>` (hojas PNG 9:16 y 4:5 en `sesiones/_anuncios/`) →
  con el visto bueno del usuario, `marca aprobar <id> --por usuario`. Una marca sin aprobar no entra a ningún video.

## Gates

| | |
|---|---|
| AD1 | Un solo anuncio por video; si `video.json` lo pide, `escenas.json` lo trae |
| AD2 | 6–10 s; con él, el video no pasa de 180 s (una parte de serie: también 180 s desde el 2026-12-08) |
| AD3 | Entre el 40 y el 60 %, lejos del gancho, del pago y del cierre |
| AD4 | Rótulo y «Espacio pagado por …» a la vista |
| AD5 | Ficha de marca completa, plantilla válida y marca aprobada |
| AD6 | Logo local; ningún enlace ni color en la ficha |
| AD7 | Solo si el usuario lo pidió (`video.json → anuncio.pedido`) |
| AD8 | Nunca en videos de menos de 60 s, ni en `/sabias` ni en `/noticia-express` |

## En /video-3d

Los tiempos de la maqueta siguen siendo los de la historia: la cámara y el mundo no saben del anuncio. `inyectar` lo anota
en `video3d.json → anuncio` (`tras`, `dur`); `tiempos` marca su tramo amarillo en la barra (`capa.progreso.anuncio`) y aparta
el «Sígueme» de la mitad; `montar` corta el render en ese segundo, mete un clip de la plantilla sobre el último cuadro
oscurecido (`render3d/<fmt>/anuncio/`) y corre la voz, los efectos y los subtítulos que siguen
(`render3d/<fmt>/video_anuncio.mp4`). Sirve igual con three.js, con Blender y con varios mundos.

## Entrega

`anuncio.py entregar <TRABAJO> [--destino DIR]`: el video con anuncio pasa a ser el de la carpeta de entrega, el que estaba
queda en `sin_anuncio/`, `caption.md` gana «Publicidad: <marca>» en cada app y queda `anuncio.json`; `memoria.py --anuncio
DIR` lo anota en el registro del video. `/youtube-long` toma las partes sin su pausa de anuncio.

## Pendiente

El 16:9 de `/youtube-long` no lleva pausa de anuncio (solo el mensaje en su pantalla final) y los trabajos viejos del
motor propio tampoco. La voz de la marca se graba aparte (una vez por marca).
