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
  levantar` con `t` 0 y `peores: 1`. Familia `revelacion` o `contraste`.
- **Kicker de la saga:** «EL MAPA DE · <N>». La cifra del peor y la del país van en `cifras`, con su `cifra` verificada.
- **El cierre** vuelve al peor (el bucle) y dice la consecuencia, no el ranking.

## Herramientas

- `python3 scripts/video3d.py forma <TRABAJO>`: los mapas, el ranking y los `valores` exactos (tu digesto ya trae su
  resumen, «La forma del dato»).
- `python3 scripts/video3d_modos.py ids [--departamento GTxx]`: los ids de cada unidad del mapa.
