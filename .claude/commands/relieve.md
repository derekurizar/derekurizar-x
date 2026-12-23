---
description: "El mapa de un dato — la saga de /video-3d en modo relieve (9:16 + 4:5, 75–100 s): los 22 departamentos (o los municipios de UNO) vistos desde arriba en un gradiente, con su nombre, el peor que se levanta, los 8 de cada extremo y por qué están ahí; sin pista busca, verifica y elige el tema solo (uso — /relieve [tema|pista] [sin-voz])"
---

# /relieve $ARGUMENTS

**Las decisiones del usuario se preguntan con AskUserQuestion** (`referencias/fragmentos/preguntas.md`; usuario, 2026-12-07): el texto previo da las rutas, lo comprobado y la recomendación; la decisión va en la herramienta, nunca en una lista que termina en «dime cuál».

- `anuncio:<marca>` o `anuncio:libre` (el espacio sin anunciante): **solo si viene en los argumentos**, tras la entrega normal sigue `referencias/fragmentos/anuncio.md` (el video se vuelve a grabar con la pausa de anuncio y se guarda la versión sin él). Sin el sufijo no hay anuncio: no lo propongas ni lo añadas.

Es `/video-3d` en **modo relieve**: sigue `.claude/commands/video-3d.md` y `referencias/flujo-video3d.md` (§ «Modos
pueblo y relieve») con estas diferencias. Usuario, 2026-11-19: **sin barras**; el mapa desde arriba, cada departamento
con su forma y su nombre, y se tiene que entender cuál tiene el problema. **El país va siempre por departamento; por
municipio, el mapa entra a UN departamento en grande (nunca los 340).** La escena la elige la forma del dato
(`scripts/video3d_modos.py`): gradiente (R1), peor que el país (R2), uno por uno (R3), el peor se levanta (R4, el gancho),
mejoró o empeoró (R5, dos años), un departamento por dentro (R6, municipios) y los extremos con sus razones (R7).
Usuario, 2026-12-07: **no solo el dato: por qué.** La voz nombra **los 8 de arriba y los 8 de abajo** (por municipio, la
mitad si hay menos de 16) y explica, con hechos verificados, por qué los primeros son los primeros y los últimos los
últimos con **una razón verificada por lado** (RL5–RL6; basta una, para no alargar). **Los 3 de cada punta llevan
su valor dicho y en pantalla**; los demás del extremo, el dato en su etiqueta del mapa cuando se pueda (RL7). 75–100 s.
Usuario, 2026-12-16: **cada caption lleva la lista con todos los departamentos** (o todos los municipios), una línea
«Nombre: valor» por unidad, antes de los hashtags (RL8; `python3 scripts/video3d_modos.py lista <TRABAJO>`); **mientras se
pueda, una escena 3D de cerca que no es el mapa** (un tramo `esquema` o `ciudad`: la aldea sin red, el instituto en la
cabecera) ejemplifica la situación o la razón (RL9, aviso); y lo que se marca antes de pintar el mapa ya va a color
(oficio 6).

**`tendencia:<id>`** (el video sale de `/trending`; `referencias/fragmentos/tendencia.md`): tras `preparar`, `python3
scripts/trending.py expediente <id> --trabajo <TRABAJO>`. Lo ya encontrado entra al digesto de los investigadores como
pistas que se confirman, el reloj dice para cuándo tiene que estar listo y la tendencia se marca sola al registrar la
entrega.

1. **Tema.** Con argumento, ese es el tema (o la pista; si nombra un departamento y el dato existe por municipio, es R6).
   **Sin argumento:** lanza UN `ideas-explorador` con esta directiva: «Propón 5 indicadores de Guatemala publicados para
   los 22 departamentos en UNA misma fuente y año (INE, ENCOVI, Censo 2018, MINEDUC, MSPAS, PNC, TSE, SESAN), ideal en
   tasa o porcentaje y con el valor del país; marca los que tienen el mismo indicador en otra edición (R5) o por municipio
   (R6). Confirma con ≤ 1 fetch la tabla por departamento. No repitas los de `memoria/videos3d.json` con `modo: relieve`.
   Escribe sesiones/_ideas/<fecha>/relieve.json [{tema, indicador, fuente, url, anio, otra_edicion, por_municipio,
   interes 1–5}]». Elige el de mayor interés, díselo al usuario en una línea y sigue.
2. **Preparar:** `python3 scripts/video3d.py preparar <slug> --tema "<tema>" --modo relieve --musica-tema <tema> --duracion 90`.
3. **Investigación** (agentes de /historia), con este brief añadido: «Una cifra por departamento (los 22) o por
   municipio (todos los del departamento), de la MISMA tabla, edición y año; cada una con `serie` (id de la tabla y el
   año), `clave` (el código GT01–GT22, el nombre del departamento, o «Municipio, Departamento») y la cita de su fila
   guardada con `historia.py leer`; más la del país con `clave: nacional`. Tasa por habitante con su denominador INE del
   mismo año (`calculo`); un absoluto solo si la voz lo pide. Sin las 22 no hay mapa. Si el informe técnico y la
   presentación del mismo día difieren, manda el informe técnico: anota el otro valor en `nota` (m696). Para comparar
   dos años (R5), la cifra lleva `comparable_con` (la serie con que la fuente declara comparabilidad, con su cita): sin
   ella no hay antes y después (m695).» Suma con `datos --sumar`.
   **Y un eje `razones`** (RL6), con este brief: «Por qué los más altos están arriba y los más bajos abajo: hechos con
   fuente (estudios, informes del observatorio o la institución que publica la tabla, academia, prensa de investigación)
   que expliquen el patrón de cada extremo: geografía, rutas, economía, estructura de la población, cómo se registra el
   dato. Cada hecho lleva `razon: \"arriba\"` o `\"abajo\"`, `unidades` (los departamentos a los que aplica) y su cita
   guardada con `historia.py leer`; ≥ 2 por lado (el guion usa una). Una explicación de un analista es `una_fuente` y se atribuye («según
   …»); nunca una razón deducida del mapa. Si un extremo no tiene explicación publicada, se dice qué tienen en común sin
   causalidad.» Los extremos salen de `video3d.py forma` (corre `forma` en cuanto estén las 22 cifras).
4. **La forma:** `python3 scripts/video3d.py forma <TRABAJO>` → `forma.json` (los mapas, el ranking, los `valores` exactos
   que la pieza `mapadato` lleva y las escenas). Ids: `python3 scripts/video3d_modos.py ids [--departamento GTxx]`.
5. **Workflow `video3d`** con `modo: "relieve"`: el director lo recibe como su guía de saga
   (`referencias/roles/video3d-director/relieve.md`) y su digesto trae la forma del dato (`<TRABAJO>/forma.json`).
   `angulo` es solo para lo que pida el usuario (m585). El usuario elige gancho y cierre. `guion --check` corre además
   los gates RL (valores verificados y crudos, la otra serie de R5, cada nombre pegado a su unidad). El pie nombra
   «geoBoundaries».
6. Voz, tiempos, render, montaje, entrega, memoria y costo: igual que /video-3d (la entrega guarda `modo: relieve`).

`make relieve-fixture` corre la maqueta de prueba (el guion entregado de los homicidios por departamento por los gates
RL con voz falsa; sin red, sin render y sin créditos).
