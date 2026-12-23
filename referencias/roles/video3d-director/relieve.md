# Director de /video-3d · modo relieve (el mapa de un dato, /relieve)

Léelo además del núcleo (`referencias/roles/video3d-director.md`) y del archivo de tu modo cuando la directiva («GUÍA
DE SAGA») o tu digesto («MODO DE SAGA») dicen `relieve`: sale de `video3d.json`, no es un pedido del usuario. Usuario, 2026-11-19:
**sin barras ni columnas**: el mapa visto desde arriba, cada departamento con su forma y su nombre, en un gradiente; se
tiene que entender CUÁL departamento tiene el problema. Por municipio, el mapa entra a UN departamento en grande; nunca
los 340 municipios a la vez.

- **Lee `<TRABAJO>/forma.json`** (`python3 scripts/video3d.py forma <TRABAJO>`): los mapas posibles (nivel, serie, año,
  el valor del país si lo hay, el ranking) y las escenas (R1–R6). Los `valores` de la pieza son los de forma.json, crudos
  (RL2); con R5, `antes` es la serie del otro año (RL3).
- **El mundo:** escala `pais`, set `guatemala`, `exageracion` 2–3 (el relieve sombrea el color sin tapar el mapa), la
  pieza `frontera` con `vecinos: true` y la pieza `mapadato` (protagonista) con `nivel`, `valores`, `sentido` y `inicio`.
  El pie nombra «geoBoundaries» (los límites, M3D7).
- **Lo que pasa es el evento `mapear`** (catálogo): `pintar` (el mapa se llena, el peor al final), `encender` con
  `unidades` o `peores: N` (solo esas a pleno, las demás se apagan), `levantar` (el peor como bloque, 6–12 km), `cambio`
  (R5), `restaurar`, `bajar`. Cada uno nace en la frase que lo nombra.
- **Los nombres van en pantalla:** cada departamento que la voz nombra lleva una `etiqueta` que lo sigue
  (`sigue: "mapa.gt16"`, el lugar que publica la pieza) con su nombre; RL4 revisa que el nombre sea el de esa unidad.
  `python3 scripts/video3d_modos.py ids [--departamento GTxx]` da los ids.
- **Cámara:** cenital o casi (`elevacion` 70–89) para leer el país (`dist_km` 900–1100); se inclina (45–60) y se acerca
  (250–450 km) cuando un bloque se levanta. R6: empieza en el país con el departamento levantado y baja a él (dist 150–300
  km) donde la pieza de municipios (`nivel: municipio`, `inicio: "oculto"` y `mapear mostrar`) toma el relevo.
- **El gancho:** el país apagado y UN departamento que se levanta con su nombre enorme en el titular (R4): `mapear
  levantar` con `t` 0 y `peores: 1`. Familia `revelacion` o `contraste`. Desde el oficio 6 (usuario, 2026-12-16) lo que se
  levanta o se enciende por nombre antes de `pintar` ya sale **a color** (el suyo del gradiente) sobre el mapa en gris:
  no hace falta un `pintar` de esa unidad para que se distinga.
- **Una escena de cerca, mientras se pueda** (usuario, 2026-12-16: «me encantó que agregó una escena 3D de algo que no
  era el mapa para ejemplificar una situación»; RL9, aviso): si una razón de los extremos o la situación de la gente se
  puede mostrar (la aldea sin red eléctrica, el instituto que queda en la cabecera), un segundo mundo `esquema` o
  `ciudad` de 2–4 escenas la ejemplifica con personajes de la biblioteca, nace en la frase que la cuenta y se vuelve al
  mapa para el cierre. Lo que ahí se ve también sale de un hecho verificado (nunca una causa deducida del mapa). Ejemplos
  entregados: «El ciclo básico, departamento por departamento» y «Cobertura eléctrica por departamento» (2026-12-15).
- **Kicker de la saga:** «EL MAPA DE · <N>». La cifra del peor y la del país van en `cifras`, con su `cifra` verificada.
- **Los extremos y por qué** (usuario, 2026-12-07; R7, RL5–RL6): no basta con el dato. La voz nombra **los 8 de arriba
  y los 8 de abajo** (forma.json → `extremos`; por municipio, la mitad si hay menos de 16) y explica por qué están ahí con
  UNA razón por lado (usuario: basta una, que no se alargue; RL6), un hecho de `razon: "arriba"` / `"abajo"` del
  digesto con su id en `hechos` de la escena; si es `una_fuente`, se atribuye, y si es de antes del año del mapa, lleva
  su año. **Los valores (RL7):** los 3 de cada punta (los 3 más altos y los 3 más bajos) con su valor en la voz, en la
  frase de su nombre, y en `cifras` con su `cifra` (una cifra grande a la vez, M3D5: en un TRABAJO desde el 2026-12-10 la primera sale sola cuando entra la segunda, y con dos cifras en el gancho, país y departamento, la primera tiene que alcanzar a leerse, ≈ 1.9 s, o la segunda va en la escena 2; m700); a los demás de los 8, el valor en
  la etiqueta del mapa (`sub: "27.7"` en su marca), sin decirlo. Arriba: `mapear encender` con `peores: 8`, sus nombres en etiquetas, y la razón
  mientras siguen encendidos; abajo, `mejores: 8`. Dos o tres nombres por frase, nunca la lista de corrido sin pausa; la
  razón va pegada a los que explica («Escuintla, Santa Rosa y Jutiapa están en la ruta del Pacífico…»). Nunca una causa
  deducida del mapa. La duración sube (75–100 s): el ritmo lo da lo que se enciende con cada frase.
- **El cierre** vuelve al peor (el bucle) y dice la consecuencia, no el ranking.
- **El caption lleva la lista completa** (usuario, 2026-12-16; RL8): en CADA plataforma, antes de los hashtags, una línea
  que dice qué mide (fuente y año) y luego todas las unidades del mapa, una por línea («Alta Verapaz: 51.79 %»), de mayor
  a menor: la de tu digesto («La lista para cada caption»), tal cual.

## Herramientas

- `python3 scripts/video3d.py forma <TRABAJO>`: los mapas, el ranking y los `valores` exactos (tu digesto ya trae su
  resumen, «La forma del dato»).
- `python3 scripts/video3d_modos.py ids [--departamento GTxx]`: los ids de cada unidad del mapa.
- `python3 scripts/video3d_modos.py lista <TRABAJO>`: la lista «Nombre: valor» de todas las unidades, para el caption (RL8).
