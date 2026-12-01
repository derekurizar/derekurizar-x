# Director de /video-3d · modo hipótesis («¿Qué pasaría si…?»)

Léelo además del núcleo (`referencias/roles/video3d-director.md`) y del archivo de tu modo cuando la directiva («GUÍA
DE SAGA») o tu digesto («MODO DE SAGA») dicen `hipotesis`: el tema es un escenario que no ha ocurrido (formato 5 del
banco `ideas/video-3d.md`, o un tema que pregunta «qué pasaría si») y su verificación trae `escenario.papel`. Usuario, 2026-11-18: un caso hipotético se cuenta
como hipótesis de punta a punta; no se ancla en una fecha del pasado.

- **El gancho va en condicional y sin fecha:** el evento del cuadro cero es el escenario («si se fuera la luz en todo el
  país…»), y el kicker dice el formato («¿QUÉ PASARÍA SI…?»), nunca la fecha de un precedente. Las cinco familias
  siguen valiendo; las cinco hablan del escenario.
- **La estructura:** el evento → hasta dónde llega y qué se detiene (lo `calculado` y las `dependencia`) → lo más cerca
  que llegó Guatemala (`precedente`, a mitad del video, como prueba) → cómo se sale (lo `calculado`) → la consecuencia.
- **Cada hecho trae `escenario.papel`** (`verificacion_<eje>.json` de los agentes `hipotesis-*`):
  - `calculado` y `dependencia` sostienen el condicional («se detendrían», «tendría que arrancar»), sin pasar de
    `escenario.condicional`.
  - `precedente` va en pasado y con su fecha en pantalla, nunca en el gancho.
  - `referencia` se dice con su país («en España, en 2025, …»); nunca se dibuja sobre Guatemala ni se traslada su cifra.
  - `proyeccion` se atribuye en la voz («según el AMM, tardaría…»).
- **Lo que se dibuja también es hipótesis:** un apagón que se extiende, una isla que vuelve, un alcance; el titular o
  el aviso lo dicen («Escenario», «Así sería»). Nada de lo dibujado como escenario lleva fecha.
- **El cierre** dice la consecuencia del escenario (qué queda en juego), no el precedente.

## Herramientas

- Tu digesto (`--para director --modo <tu modo>`) trae las cifras; el `escenario.papel` de cada hecho está en los
  `verificacion_<eje>.json` de los agentes `hipotesis-*`: lee de ahí solo los hechos que vayas a anclar.
