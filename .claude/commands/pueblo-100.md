---
description: «Si Guatemala fuera un pueblo de 100» — la saga de /video-3d en modo pueblo (9:16 + 4:5, 45–60 s): cien personas en una plaza que se marcan, se reparten, se van o se ordenan según la forma del dato verificado; sin pista busca, verifica y elige el tema solo (uso — /pueblo-100 [tema|pista] [sin-voz])
---

# /pueblo-100 $ARGUMENTS

**Las decisiones del usuario se preguntan con AskUserQuestion** (`referencias/fragmentos/preguntas.md`; usuario, 2026-12-07): el texto previo da las rutas, lo comprobado y la recomendación; la decisión va en la herramienta, nunca en una lista que termina en «dime cuál».

- `anuncio:<marca>` o `anuncio:libre` (el espacio sin anunciante): **solo si viene en los argumentos**, tras la entrega normal sigue `referencias/fragmentos/anuncio.md` (el video se vuelve a grabar con la pausa de anuncio y se guarda la versión sin él). Sin el sufijo no hay anuncio: no lo propongas ni lo añadas.

Es `/video-3d` en **modo pueblo**: sigue `.claude/commands/video-3d.md` y `referencias/flujo-video3d.md` (§ «Modos pueblo
y relieve») con estas diferencias. El escenario es siempre el mismo pueblo; **la escena la elige la forma del dato**
(`scripts/video3d_modos.py`), no el tema: una proporción (P1), partes que suman 100 (P2), dos grupos (P3), etapas (P4),
hogares o menos de 1 % (P5), un dato dentro de otro (P6), flujos de un año (P7), edades (P8), deciles (P9) y «tú» (P10).

1. **Tema.** Con argumento, ese es el tema (o la pista). **Sin argumento** (usuario, 2026-11-19: «busque, valide y cree»):
   lanza UN `ideas-explorador` con esta directiva: «Propón 5 temas de Guatemala que se cuenten de cada 100: un porcentaje
   NACIONAL reciente de fuente oficial (INE, ENCOVI, Censo 2018, MINEDUC, MSPAS, IGSS, BANGUAT, SAT), idealmente con su
   desglose que sume 100 o en dos grupos (urbano/rural, mujeres/hombres, indígena/no indígena), etapas o deciles.
   Confirma con ≤ 1 fetch que la fuente publica la cifra y el año. No repitas los temas de `memoria/videos3d.json` con
   `modo: pueblo`. Escribe sesiones/_ideas/<fecha>/pueblo.json [{tema, cifra, fuente, url, anio, forma, interes 1–5}]».
   Elige el de mayor interés que tenga más forma (desglose > un solo porcentaje), díselo al usuario en una línea y sigue.
2. **Preparar:** `python3 scripts/video3d.py preparar <slug> --tema "<tema>" --modo pueblo --musica-tema <tema> --duracion 50`
   (`--desde <entrega>` si el dato ya está verificado en un /dato o /hilo y sus cifras traen `serie` y `clave`).
3. **Investigación** (agentes de /historia, como /video-3d paso 3), con este brief añadido al de cada eje: «Cada cifra
   lleva `serie` (el id de su serie: misma fuente y año) y `clave` («nacional», o el grupo: «urbano», «k'iche'», «0-14»,
   «d1»…«d10», «1. primero primaria»), `orden` si es una etapa o una edad, `flujo: entran|salen` si es un flujo de un
   año, `dentro_de` si es un porcentaje de otra cifra; `unidad` «%» cuando es porcentaje. Trae TODAS las partes de un
   desglose (si suman 100, que sumen) en la misma edición de la fuente.» Suma con `video3d.py datos --sumar`.
4. **La forma:** `python3 scripts/video3d.py forma <TRABAJO>` → `forma.json` (escenas posibles y los únicos números que
   el pueblo puede mostrar). Si falla, falta forma: vuelve a la investigación por el desglose o cambia de tema.
5. **Workflow `video3d`** como en /video-3d, con `modo: "pueblo"`: el director lo recibe como su guía de saga
   (`referencias/roles/video3d-director/pueblo.md`) y su digesto trae la forma del dato (`<TRABAJO>/forma.json`) con la
   escena que eligió. `angulo` es solo para lo que pida el usuario (m585). El usuario elige gancho y cierre (regla 11). `guion --check` corre además los gates PB (cada número del pueblo sale de una cifra verificada).
6. Voz, tiempos, render, montaje, entrega, memoria y costo: igual que /video-3d (la entrega guarda `modo: pueblo`).
