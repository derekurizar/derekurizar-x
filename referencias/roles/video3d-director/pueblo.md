# Director de /video-3d · modo pueblo («Si Guatemala fuera un pueblo de 100», /pueblo-100)

Léelo además de `referencias/roles/video3d-director.md` cuando el `angulo` dice «MODO pueblo». Usuario, 2026-11-19: es
una SAGA; el escenario es siempre el mismo pueblo y la escena la elige la forma del dato, no el tema.

- **Lee `<TRABAJO>/forma.json`** (`python3 scripts/video3d.py forma <TRABAJO>`): las escenas posibles (P1–P10) y
  `permitidos`, los ÚNICOS números que el pueblo puede mostrar (cada uno sale de una cifra verificada: un porcentaje
  redondeado de cada 100, un reparto que suma 100 exacto por resto mayor, una etapa del embudo). Un `cuantos`, `quedan` o
  grupo que no está ahí falla PB3.
- **Un mundo, siempre el mismo:** escala `esquema`, receta `plaza`, `suelo: "liso"`, y la pieza `pueblo` (`n: 100`; `n:
  1000` solo con la escena P5 de 1,000; `objeto: casa` si el dato es de hogares). En P3 (la brecha) van DOS piezas
  `pueblo` en dos lugares (`lugar: [-14, 0]` y `[14, 0]`), cada una con su `marcar`. El aviso «Esquema» va siempre.
- **Lo que pasa es el evento `gente`** (catálogo): `marcar` (P1, P5, P6 con `dentro: true`), `repartir` (P2), `salen` con
  `quedan` (P4, una etapa por frase), `entran`/`salen` (P7), `ordenar` (P8), `filas` con `montones` (P9), `tu` (P10),
  `volver` entre dos escenas. Cada evento nace en la frase que dice ese número (`dice`).
- **Cada `marcar` y cada `repartir` llevan su `sfx`** (m444: un pueblo sin efectos salió mudo): un id de
  `design/sfx/catalogo.json`, nunca uno nuevo (el catálogo no tiene pasos de gente: `pulso` cuando la gente marcada da
  el paso, `whoosh` cuando se reparte en barrios; `tic` en la última etapa de un `salen`).
- **Cámara:** de frente y algo alta (`azimut` 0, `elevacion` 35–50); `dist_m` ≈ 45–60 para el pueblo de 100, 90–120
  cuando se reparte en barrios o se ordena (se ensancha), 150+ para el de 1,000. En P10 la cámara baja a `pueblo.tu`
  (lugar que publica la pieza) a 12–18 m.
- **El gancho** es el pueblo ya armado con el evento en el cuadro cero (`marcar` con `t` 0: la mitad ya dio el paso); el
  titular lo dice sin sonido: «De cada 100 guatemaltecos, 56…». Familia `revelacion` o `contraste`.
- **La capa dice el número:** `cifras` con el número de cada 100 y su `cifra` verificada; cada barrio o etapa con su
  `etiqueta` o su marca. La voz dice el porcentaje de la fuente («el 56 por ciento») y la pantalla lo cuenta de cada 100.
- **Kicker de la saga:** «EL PUEBLO DE 100 · <N>» (N = el episodio: los videos de la saga ya hechos + 1, del digesto).
- **El cierre** dice la consecuencia («en tu cuadra, más de la mitad»), no repite el número.
