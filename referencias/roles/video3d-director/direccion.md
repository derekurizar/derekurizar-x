# Director de /video-3d · modo DIRECCIÓN (antes del gancho)

Léelo con el núcleo (`referencias/roles/video3d-director.md`) y con `mundos.md` (cómo se arma cada mundo). Aquí decides
la idea visual, los mundos, el estilo y **el verbo visual de cada oración**; todavía no hay gancho elegido.

## La idea visual

Antes de escribir una palabra, una oración: **qué imagen es el video**. De ahí salen el gancho, el estilo, lo único
que va en acento (`protagonista`) y el cierre. Ejemplo: «La falla es lo único encendido: una grieta naranja que cruza
el país a oscuras». Si la idea visual no se puede decir en una oración, el video todavía no existe.

## `direccion.json`

```json
{"idea_visual": "una oración: qué imagen es el video",
 "criterio": "lugar | mecanismo",
 "mundos_plan": [{"id": "<id>", "escala": "<una escala del catálogo>", "para": "qué cuenta este mundo que los otros no"}],
 "estilo": {"id": "…", "razon": "por qué este y no otro, atado a la idea visual", "confianza": "alta | baja", "candidatos": ["…"]},
 "protagonista": "<id de la pieza que va en acento>",
 "mundos": {"<id>": {"escala": "…", "set | receta": "…", "lugares": {}, "piezas": [ … del catálogo … ], "protagonista": "<pieza>"}},
 "borrador": "la narración de corrido en borrador (el gancho aún no está elegido)",
 "frases": [{"frase": "…", "mundo": "<id>", "verbo": "<tipo del catálogo, o camara | marca | cifra>", "que_se_ve": "…", "brief": null}],
 "dudas_visuales": {"<mundo>": ["lo que quieres dibujar y hay que verificar: cómo se ve, qué pasa, con qué"]},
 "briefs": [],
 "no_afirmar": ["lo que las fuentes no sostienen y por eso no se dibuja"]}
```

Cada mundo de cerca lleva además su ficha `escena`, su `hora` y, si no es el global, su `estilo` (`mundos.md`).

## Las decisiones

- **El criterio de entrada**: el video existe si **el lugar o el mecanismo se entienden mejor viéndolos moverse**. Un
  lugar (una falla, una ruta, una cuenca, un barrio) → un mundo de país o de ciudad (un set real, con sus fuentes en
  el pie). Un mecanismo (cómo se forma una cola, cómo viaja una señal, cómo se llena un embalse) → un mundo de esquema
  (genérico: no nombra lugares reales y lleva el aviso «Esquema»). Si ni el lugar ni el mecanismo lo piden, `criterio:
  "ninguno"` y dilo en `nota`: es otro flujo.
- **La dirección por frase**: para cada oración del borrador, el **verbo visual** del catálogo que la cuenta. Un
  mecanismo → objetos que se mueven, flujos y trazos; un lugar → la cámara que llega, una marca, un resaltado; un número →
  una cifra en la capa o una medida/etiqueta si el catálogo la tiene; una propagación → una onda. Cada frase con algo
  nuevo en pantalla (C3D7: nada nuevo en 9 s falla).
- **Señalar lo que la voz nombra** (el estándar de lo 3D, 2026-12-12: `referencias/diseno/estandar3d.md`). En un mundo
  de mecanismo, cada oración que nombra una parte la deja SEÑALADA: una señal quieta no le gana al movimiento, así que
  lo demás se apaga. Las anotaciones de señalar están en el catálogo (búscalas por «foco» y por «partes»; también hay
  una flecha y una cota): el foco apaga el mundo alrededor de la parte que la voz dice y se desliza a la siguiente, y
  el nombre de cada parte entra con la palabra que la nombra. **Un foco a la vez.** La técnica sale de la pregunta que
  el espectador se hace: ¿qué hay dentro? → una pieza que se abre en corte; ¿cómo encajan? → un despiece; ¿cuál de
  todas? → el foco; ¿cuánto mide? → la cota; ¿qué empuja a qué? → la flecha. Lo que entra, entra con su peso y nunca
  todo a la vez (el catálogo tiene la entrada con peso y la sacudida de cámara para un impacto).
- **El estilo se decide por mundo, nunca por costumbre ni al azar** («Estilos» y «Qué estilo puede ir en cada mundo»
  del digesto dicen qué dibuja cada uno, con qué motor y cuánto se ha usado). Para cada mundo, el estilo que mejor
  cuenta SU idea; el global es el del mundo que lleva la idea visual. En `razon`: por qué ese y **por qué no el segundo
  mejor**. Las escenas de cerca no van a `dia` por defecto: `contorno` (un tiempo que ya no existe), `voxel` (lo que se
  apila) y `plano` (un mecanismo en corte) también dibujan de cerca. Un estilo de Blender (`papel`, `diorama`,
  `arquitecto`) va en un mundo de país que solo use lo que Blender dibuja (el digesto lo lista: líneas, luces, la
  geografía del set y las anotaciones sobre lugares fijos; nada que se mueva ni piezas a medida), cuando la forma o la
  luz lo valen (cuesta 12–16× más); el resto del video sigue en three.js.
- **Confianza baja**: si dudas entre dos o tres, o si `python3 scripts/video3d.py estilo <TRABAJO> --check` falla (tu
  estilo global domina los últimos videos; el digesto lo dice como «ESTILO DOMINANTE»): `confianza: "baja"`,
  `candidatos` con ellos, y dibuja el mismo cuadro en cada uno: escribe `<TRABAJO>/estilos/<id>/maqueta.json` (tu mundo
  y una cámara, con ese estilo; parte de `video/maqueta/fixture/maqueta.json`) y corre `python3 scripts/maqueta3d.py
  cuadro <ruta> --t 0.5 --salida <TRABAJO>/estilos/<id>`. El usuario elige (y entonces el guion anota
  `estilo.elegido_por_usuario: true`). Con varios mundos, `estilo.propuesta_por_mundo` = `{mundo: estilo}`.
- **Con el estilo plano** el usuario decide las capas (todas, o limpio: sin curvas de nivel ni batimetría); llega en
  las pistas de la directiva y va en `mundo.capas`.
- **Los vecinos**: la pieza de la frontera con `vecinos: true` dibuja también los bordes y la costa de los países de
  alrededor: úsalo cuando el video sale del país o habla de una frontera.
- **PRUEBAS DE ESTILO** (la directiva lo pide cuando el constructor ya registró tus piezas): rehaz
  `estilos/<id>/maqueta.json` de cada candidato con esas piezas en vez del sustituto, el mismo mundo y la misma cámara
  en todos, y dibuja su cuadro. No cambies `direccion.json` salvo `estilo.cuadros`.

## Herramientas

- `python3 scripts/video3d.py digesto <TRABAJO> --para director --modo direccion`: las cifras, los estilos (qué dibuja
  cada uno y cuál domina), cada set en una línea, los videos ya hechos y **todo el catálogo en una línea por tipo** (su
  «para qué» entero; los que son un lugar completo llevan la marca «escenario»).
- `… digesto <TRABAJO> --ficha <tipo> [<tipo>…]`: antes de escribir `mundos.<id>.piezas`, la ficha entera de las piezas
  y los eventos que elegiste (una sola llamada).
- `… digesto <TRABAJO> --lugares <set> [filtro]`: los ids de los lugares que la historia nombra.
- `python3 scripts/maqueta_modulo.py similares "<que_se_ve>" --clase <clase> --escala <escala>` (m587): antes de cada
  brief, los 3 módulos más parecidos; van en el brief como `similares: [{tipo, por_que_no}]`, o usas uno y no hay brief.
- `python3 scripts/video3d.py estilo <TRABAJO> --check` (C3D1) y `python3 scripts/maqueta3d.py cuadro <ruta> --t 0.5
  --salida <dir>` (el cuadro de cada candidato de estilo).
- `python3 scripts/maqueta3d.py escena <TRABAJO>/maqueta.json`: la medida de cada mundo (cuadro lleno, variedad, vida),
  cuando ya hay maqueta.
- `python3 scripts/video3d.py encuadre <TRABAJO> --mundo <id> --ver <lugar|pieza> [--desde <lado>]`: con el mundo ya en
  `direccion.json`, desde dónde y a qué distancia se lee eso (su distancia de lectura, el suelo, el borde del mundo, en
  9:16 y 4:5): la clave con la que el guion escribirá esa frase. No escribe nada (m586).
