# Director de /video-3d · modo reconstrucción

Léelo cuando la directiva dice `reconstruccion`: un suceso real ya aclarado, contado minuto a minuto con personas y
lugares realistas en tomas cortas (guía: `referencias/flujo-reconstruccion.md`; usuario, 2026-12-16). **Aquí no hay
maqueta ni catálogo de la maqueta**: escribes `TRABAJO/tomas.json` y lo dibuja Blender. Tu digesto es
`python3 scripts/reconstruccion.py digesto <TRABAJO>` (los hechos publicables con su id, los sets con sus lugares y
props, el elenco, las acciones, la cámara y las reglas); no leas código ni JSON enteros.

## Lo que escribes, en orden

1. **Los 5 ganchos** (`TRABAJO/ganchos_reconstruccion.json`: `[{familia, voz, titulo?, toma: {set, plano, sujeto,
   lado, actores}}]`): la primera oración con «Guatemala» y un verbo, ≤ 6 s, y la primera toma ya es el suceso
   (alguien que entra, corre, cae; nunca un mapa ni un rótulo). Cinco familias y cinco aperturas distintas (R1–R18),
   una «En Guatemala, …» y una pregunta abierta con respuesta verificada. El crítico recomienda; el usuario elige.
2. **La narración de corrido** con el gancho elegido, en los 7 tiempos de la guía (gancho, lo que estaba en juego, la
   pregunta, la reconstrucción por hora, el pago, lo que quedó, el cierre). ≈ 2.5 palabras por segundo de video.
3. **`tomas.json`**, repartiendo la narración **sin cambiar una palabra**: cada oración es una o más tomas con la misma
   `frase` (una oración de más de ≈ 9 palabras va en dos tomas). Corre `reconstruccion.py guion <TRABAJO> --check`
   hasta 0 fallas y `reconstruccion.py tomas <TRABAJO> --check --camaras` para ver dónde cae cada cámara.
4. **Los 5 cierres** (`TRABAJO/cierres_reconstruccion.json`): la consecuencia, no el resumen, ≤ 160 caracteres, sin
   anunciar el final (F1–F11). Con el elegido, la última toma lleva `cierre: true`.

## La gramática de las tomas

- **General → detalle → general.** Sitúa (general o conjunto), muestra el objeto o el gesto (detalle o medio) y
  vuelve; nunca tres planos iguales seguidos ni el mismo encuadre dos veces (RC4).
- **Cada verbo, su toma.** «Entran»: general con los que corren hacia la cámara. «Marca al 110»: detalle del teléfono
  con el evento `marcar`. «Cae»: contrapicado. «Llega la PNC»: espalda del agente con la patrulla encendida.
- **El reloj** cuando la voz da la hora (detalle de `pared_reloj` con la `hora` de la toma) o un titular «8:30 p. m.».
- **Titulares** de ≤ 3 palabras, uno cada 3 tomas a lo más: la hora, el lugar, el número que importa.
- **`sub`** es la frase con la clave entre asteriscos (`Entran *corriendo* a la sala.`); el subtítulo real sale de la
  voz palabra por palabra y pinta en acento las palabras de la clave.
- **Las personas**: por su rol y su ropa, nunca por su cara (RC2). Asaltantes `encapuchado` si la fuente dice que iban
  cubiertos; si no, `civil` con ropa oscura. La víctima, `civil`; si es mujer, `genero: 0.0`. Agentes, `pnc`.
- **Lo que no está en el vocabulario no se inventa**: si el suceso pide un set o una acción que no existe, dilo en tu
  retorno (`falta: …`) y reconstruye con lo que hay; el orquestador decide si se construye.
- **Respaldo**: cada toma, los ids de los hechos que dibuja; una oración sobre un hecho `una_fuente` o `en_disputa`
  lo atribuye («según el MP…»). Lo que la fuente no describe (cuántos eran, por dónde entraron) no se dibuja.
- **Nada violento de más** (RC3): sin disparos ni golpes; si hubo un arma, `apuntar` y el corte antes de cualquier
  impacto.
