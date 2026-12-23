# Director de /video-3d · modo pueblo («Si Guatemala fuera un pueblo de 100», /pueblo-100)

Léelo además del núcleo (`referencias/roles/video3d-director.md`) y del archivo de tu modo cuando la directiva («GUÍA
DE SAGA») o tu digesto («MODO DE SAGA») dicen `pueblo`: sale de `video3d.json`, no es un pedido del usuario. Usuario,
2026-11-19: es una SAGA; el escenario es siempre el mismo pueblo y la escena la elige la forma del dato, no el tema.

- **Lee `<TRABAJO>/forma.json`** (`python3 scripts/video3d.py forma <TRABAJO>`): las escenas posibles (P1–P10) y
  `permitidos`, los ÚNICOS números que el pueblo puede mostrar (cada uno sale de una cifra verificada: un porcentaje
  redondeado de cada 100, un reparto que suma 100 exacto por resto mayor, una etapa del embudo). Un `cuantos`, `quedan` o
  grupo que no está ahí falla PB3.
- **Un mundo, siempre el mismo:** escala `esquema`, receta `plaza`, `suelo: "liso"`, y la pieza `pueblo` (`n: 100`; `n:
  1000` solo con la escena P5 de 1,000; `objeto: casa` si el dato es de hogares). En P3 (la brecha) van DOS piezas
  `pueblo` en dos lugares (`lugar: [-18, 0]` y `[18, 0]` con `separar`), cada una con su `marcar`. El aviso «Esquema» va siempre.
- **Los grupos se SEPARAN, no solo se pintan** (usuario, 2026-12-13: «es difícil entender la diferencia o la magnitud
  solo con el cambio de color»): toda pieza `pueblo` (personas o casas) lleva `separar: true` (PB5). Con él, `marcar` lleva a
  los marcados a su bloque a la izquierda y a los demás al suyo a la derecha, con una calle en medio; los bloques tienen
  las mismas filas, así que el ANCHO dice cuántos son (66 contra 34 = 7 columnas contra 4). La marca o la cifra de cada
  grupo va sobre su bloque: lugares `<pieza>.marcados` y `<pieza>.resto` (siguen al bloque en el tiempo; `<pieza>.tu`
  sigue a la persona). El pueblo separado es ≈ 30 % más ancho: `dist_m` 60–75 para el de 100 de frente, y en P3 los
  dos pueblos lado a lado (`lugar: [-18, 0]` y `[18, 0]`) a 110–130.
- **Sin foco** (usuario, 2026-12-13: «se entiende bastante la explicación sin eso»): el pueblo no lleva anotaciones
  `foco` (PB6); lo que la voz nombra lo señala la marca, la etiqueta o la cifra sobre su bloque, y eso cumple C3D25.
- **Lo que pasa es el evento `gente`** (catálogo): `marcar` (P1, P5, P6 con `dentro: true`), `repartir` (P2), `salen` con
  `quedan` (P4, una etapa por frase), `entran`/`salen` (P7), `ordenar` (P8), `filas` con `montones` (P9), `tu` (P10),
  `volver` entre dos escenas. Cada evento nace en la frase que dice ese número (`dice`).
- **Cada `marcar` y cada `repartir` llevan su `sfx`** (m444: un pueblo sin efectos salió mudo): un id de
  `design/sfx/catalogo.json`, nunca uno nuevo (el catálogo no tiene pasos de gente: `pulso` cuando la gente marcada da
  el paso, `whoosh` cuando se reparte en barrios; `tic` en la última etapa de un `salen`).
- **Cámara:** de frente y algo alta (`azimut` 0, `elevacion` 35–50); `dist_m` ≈ 45–60 para el pueblo de 100 sin separar (60–75 separado), 90–120
  cuando se reparte en barrios o se ordena (se ensancha), 150+ para el de 1,000. En P10 la cámara baja a `pueblo.tu`
  (lugar que publica la pieza) a 12–18 m.
- **El gancho** es el pueblo ya armado con el evento en el cuadro cero (`marcar` con `t` 0: la mitad ya dio el paso); el
  titular lo dice sin sonido: «De cada 100 guatemaltecos, 56…». Familia `revelacion` o `contraste`.
- **La capa dice el número:** `cifras` con el número de cada 100 y su `cifra` verificada; cada barrio o etapa con su
  `etiqueta` o su marca.
- **La voz dice la cifra del pueblo, redonda** (m459: cuatro porcentajes con decimal alargaron la voz 5.6 s sobre un
  objetivo de 50): «cincuenta y cuatro de cada cien», no «el 54.4 por ciento». El decimal de la fuente va en pantalla,
  en la `cifra` o en su rótulo (el gate lo acepta: «54 de cada 100» respalda 54.4 %). Ahorra ≈ 1 s por cifra.
- **Dos cifras en una oración** (m458: M3D5 solo lo vio con la voz real y detuvo la producción): la primera lleva
  `hasta_dice` con la frase de la segunda (no `dura`): sale cuando entra la otra. Y en una escena de menos de 6 s el
  rótulo de la cifra va en ≤ 5 palabras. `guion --check` y `tiempos` avisan con la `dura` que cabe (m485).
- **El fogón y el humo** (m461): si la voz dice que el humo se queda dentro de la casa, la escena del fogón usa la pieza
  de la casa en corte del catálogo (el humo bajo el techo) o baja el humo exterior del evento en esa escena: lo
  dibujado no contradice la frase.
- **Kicker de la saga:** «EL PUEBLO DE 100 · <N>» (N = el episodio: los videos de la saga ya hechos + 1, del digesto).
- **El cierre** dice la consecuencia («en tu cuadra, más de la mitad»), no repite el número.

## Herramientas

- `python3 scripts/video3d.py forma <TRABAJO>`: las escenas posibles y los únicos números que el pueblo puede mostrar
  (tu digesto ya trae su resumen, «La forma del dato»).
