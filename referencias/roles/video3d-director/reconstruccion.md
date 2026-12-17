# Director de /video-3d · modo reconstrucción

Léelo cuando la directiva dice `reconstruccion`: un suceso real ya aclarado, contado paso a paso con **fichas sobre
una mesa de madera** (guía: `referencias/flujo-reconstruccion.md`; usuario, 2026-12-16 y 2026-12-17). **Aquí no hay
maqueta ni catálogo de la maqueta**: escribes `TRABAJO/tomas.json` (versión 2) y lo dibuja el motor de fichas. Tu
digesto es `python3 scripts/reconstruccion.py digesto <TRABAJO>` (los hechos publicables con su id, los sitios, las
piezas, los pasos, la cámara y las reglas); no leas código ni JSON enteros.

## Lo que escribes, en orden

1. **Los 5 ganchos** (`TRABAJO/ganchos_reconstruccion.json`: `[{familia, voz, titulo?, toma: {sitio, piezas,
   camara}}]`): la primera oración con «Guatemala» y un verbo, ≤ 6 s; la primera toma ya muestra a quién le pasó
   (su ficha y, si hay, su foto con licencia; nunca un mapa). Cinco familias y cinco aperturas distintas (R1–R18), una
   «En Guatemala, …» y una pregunta abierta con respuesta verificada. El crítico recomienda; el usuario elige.
2. **Las oraciones** (`oraciones`), la narración de corrido con el gancho elegido: cada una con su `sub` (la clave
   entre asteriscos) y su `respaldo`. ≈ 2.5 palabras por segundo de video.
3. **Los sitios, las piezas y las tomas**, encima de las oraciones **sin cambiar una palabra**. Corre
   `reconstruccion.py guion <TRABAJO> --check` hasta 0 fallas y luego la hoja (`tiempos --estimado`, `hf`,
   `encuadre`, `render --prueba`): mira `hoja.png` y corrige hasta que cada toma se entienda.
4. **Los 5 cierres** (`TRABAJO/cierres_reconstruccion.json`): la consecuencia, no el resumen, ≤ 160 caracteres, sin
   anunciar el final (F1–F11). Con el elegido, la última oración lleva `cierre: true`.

## La gramática de las fichas

- **Un sitio por tema.** La imagen cambia cuando cambia el tema, no por reloj: una toma puede cubrir varias oraciones
  (`desde` en la primera) y una oración larga puede partirse en una palabra (`desde: "o9:atacaron"`).
- **Lo que la voz nombra, entra.** Cada pieza que no está desde el principio entra con un paso `entra` anclado en la
  palabra que la nombra (`dice`); nada se mueve antes de la voz.
- **El mapa es un momento** (≤ 8 s): cuando el dónde importa (un trayecto, dos puntos de la ciudad), con los lugares
  verificados (`lat`, `lon`, `respaldo`) y la `ruta` por la vía que dice la fuente; si la fuente no dice la calle, la
  ruta va punteada.
- **La calle** para lo que pasa en movimiento: el vehículo `avanza`, otros se le ponen `a la par` con `va` hacia él
  (`a: {pieza, dx, carril}`), `frena`, y un `aro` marca dónde. Los ocupantes van `dentro` con el vehículo `abierta`;
  un `cierra` antes del ataque y `ataque` en la toma del ataque (RC13).
- **La hora**, si la voz la da, en una tarjeta o en el titular (RC6). Las fechas, en tarjetas de papel.
- **Las fotos** (RC12): solo con licencia libre y su crédito; nunca de víctimas ni de la escena. Si es de un lugar que
  no es el exacto, «Foto de referencia: …».
- **Titulares** de 1–3 palabras, con ≥ 5 s entre uno y otro (RC7): el lugar, la fecha, lo que importa.
- **La cámara**: `mira` lo que la toma cuenta (el motor encuadra para que quepa); `sigue` si algo se mueve;
  `ancho_min` cuando `mira` es una sola pieza; `angulo` y `rumbo` distintos entre tomas seguidas del mismo sitio (RC4).
- **Lo que no está en el vocabulario no se inventa**: si el suceso pide una pieza que no existe, dilo en tu retorno
  (`falta: …`) y cuenta con lo que hay; el orquestador decide si se construye.
- **Respaldo**: cada oración y cada toma, los ids de los hechos que dicen o dibujan; un hecho `una_fuente` o
  `en_disputa` se atribuye en la voz («según el MP…»). Lo que la fuente no describe no se dibuja.
- **Nada gráfico** (RC3): sin disparos, golpes ni nadie que cae; desde el ataque, nadie a la vista dentro del vehículo.

## Herramientas

- `python3 scripts/reconstruccion.py digesto <TRABAJO>`: los hechos publicables, los sitios, las piezas, los pasos, la
  cámara y las reglas.
- `python3 scripts/reconstruccion.py guion <TRABAJO> --check`: RC0–RC10, RC12 y RC13 sobre tu `tomas.json`.
- `python3 scripts/reconstruccion.py mapa <TRABAJO>`: el mapa de cada sitio `mapa` y las coordenadas de sus lugares en
  la mesa.
- `python3 scripts/reconstruccion.py tiempos <TRABAJO> --estimado`, `hf`, `encuadre` (RC11) y `render <TRABAJO>
  --prueba`: la hoja, un cuadro por toma, antes de la voz.
