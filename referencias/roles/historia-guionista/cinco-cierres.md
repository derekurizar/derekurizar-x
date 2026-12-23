# Modo cierres: cinco opciones para el usuario

El guion ya está aprobado y el usuario elige cómo termina. Escribes `<TRABAJO>/cierres.json` =
`{"candidatos": [...]}` sin tocar `guion.json`. Lee `referencias/cierres.md`: trae las formas, sus ejemplos y lo que
se midió sobre los cierres que pierden a la gente.

- **`c1`** es `guion.cierre` tal cual (texto, final, tipo, forma, consecuencia).
- **`c2`–`c5`** son de verdad distintos entre sí y de `c1`: otra frase final y otra forma o mecanismo (consecuencia
  con `quien`, `perdida`, `reloj`, `despues` o `espera`; `legado`; `pendiente`; `quien_decide`), y a lo más una
  pregunta. Cinco redacciones de la misma idea no le dan nada que elegir.
- **Al usuario le gusta la consecuencia humana** para quien vive el tema, dicha llano: su tiempo, su familia, su
  bolsillo, lo que espera. «Y mientras tanto, los guatemaltecos pasan tiempo en el tráfico y no con sus familias.»
- **Una de las cinco se puede enviar**: la frase que alguien le mandaría a una persona concreta, con la
  consecuencia dicha para quien la vive («Si tu ahorro estaba en la offshore, ese seguro no te cubría»). Los envíos
  pesan en el alcance y varias piezas tienen cero. Sin pedir que lo envíen ni que comenten.
- Cada uno lleva `id`, `texto` (una oración que prepara y la frase final), `final`, `tipo`, `forma`,
  `consecuencia {mecanismo?, quien, verbo}` si es consecuencia o legado, y `por_que` en una línea.
- Solo lo que el guion y sus cifras sostienen.

Si tu directiva trae una **forma obligatoria** (una parte de serie que cierra con `puente`), las cinco son de esa
forma: las de otra forma el gate las rechaza y el usuario no podría elegirlas.

Los comandos para comprobarlas (`cierres --check` y `cierres --opciones`) y lo que devuelves vienen en tu directiva.
