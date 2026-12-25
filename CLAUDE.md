# Hilos · @DerekUrizar

Framework en español para producir **piezas con datos de Guatemala**: hilos de X (una tarjeta 1080×1080 por tuit, HTML →
PNG), datos sueltos, informes en PDF, carruseles, **videos verticales narrados** (9:16 + 4:5) y videos largos de YouTube
(16:9). Agentes orquestados investigan, verifican, escriben y producen; **la publicación es manual**.

Cada flujo tiene su comando (`.claude/commands/` o `.claude/skills/`), su guía en `referencias/` (léela antes de tocar
ese flujo) y su registro en `memoria/`. Dónde vive cada cosa: **`referencias/mapa.md`**. Aquí: reglas, decisiones del
usuario y una línea por flujo.

## Flujos

Qué produce cada uno: la descripción de su comando.

| Comando | Guía | Entrega · registro |
|---|---|---|
| `/hilo [explica\|perfil]` (alias `/perfil`) | `flujo-hilo.md` | `hilos/<fecha>-<slug>/` con `redes/` · `hilos.json` |
| `/dato [vs\|mapa\|antes]` (alias `/vs`, `/mapa`, `/antes`) | `flujo-dato.md` | `datos/<fecha>-<slug>/` · `datos.json` |
| `/ideas` · `/trending` | `roles/explorador.md` · `flujo-trending.md` | `ideas/banco.json` · `ideas/trending.json` |
| `/fecha` (despacha a `/dato` o `/hilo`) | `.claude/commands/fecha.md` | `ideas/calendario.json` |
| `/investigacion` | `flujo-investigacion.md` | `investigacion/<fecha>-<slug>/` · `informes.json` |
| `/video` (un hilo entregado → video) | `flujo-video.md` | `hilos/<fecha>-<slug>/video/` · `videos.json` |
| `/historia` | `flujo-historia.md` | `historias/<fecha>-<slug>/` · `historias.json` |
| `/serie` | `flujo-serie.md` | `series/<fecha>-<slug>/parte-N` · `series.json` |
| `/explica` | `flujo-explica.md` | `explicaciones/<fecha>-<slug>/` · `explicaciones.json` |
| `/sabias` | `flujo-sabias.md` | `datos/<fecha>-<slug>/video/` · `sabias.json` |
| `/departamento` | `flujo-departamento.md` | `videos.json` (`serie`, `sujeto`) |
| `/congreso` | `flujo-congreso.md` | `congreso/<fecha>-<slug>/` · `congreso.json` |
| `/video-3d`, `/pueblo-100`, `/relieve`, `/reconstruccion`, `/teatrino` | `flujo-video3d.md`, `flujo-reconstruccion.md`, `flujo-teatrino.md` | `videos3d/<fecha>-<slug>/` · `videos3d.json` (`modo`) |
| `/noticia-express` · `/noticia-express-historia` | `flujo-express.md` · `flujo-express-historia.md` | `videos3d.json` (`modo`) · `express-historia/<fecha>-<slug>/` · `express_historia.json` |
| `/youtube-long` | `flujo-youtube.md` | `series/<fecha>-<slug>/youtube/` · `youtube.json` |
| `/inyectar-anuncio` | `flujo-anuncio.md` | `<entrega>/sin_anuncio/` · `anuncio.json` |
| `/carrusel` | `flujo-carrusel.md` | `<original>/carrusel/` · `carruseles.json` |
| `/agenda` | `flujo-agenda.md` | `agenda/<AAAA-Wnn>/` |
| `/analyze-improve` | `flujo-analisis.md` | `memoria/metricas.json` |
| `/videos-comprados` | `videos-comprados/README.md` | `videos-comprados/proyectos/` (nada del cliente va a git, redes ni `memoria/`) |

Sufijos comunes: `sin-voz` (voz falsa, 0 créditos, sin entrega), `fixture` (la maqueta del flujo, sin web ni créditos:
`make <flujo>-fixture`) y `smoke` (corrida corta con web). Los mp4 quedan fuera de git.
`/noticias` y `/semana` se retiraron (histórico en `noticias/`).

## Reglas de oro

1. **Ninguna cifra `no_confirmada` aparece en una pieza.** Solo `verificada|ajustada`, y manda `valor_final` (con
   `serie_final`/`partes_final`: el valor original de una ajustada ya no respalda nada). Cada cifra lleva evidencia
   (url, cita y archivo local) y, si es derivada, su `calculo`. El verificador busca una segunda fuente por niveles y
   cierra con `scripts/verificacion.py` en 0 fallas; tras el guion, un rechequeo adversarial revisa lo que sostiene la
   conclusión. No se inventa, no se extrapola y no se redondea lo que la fuente no redondea.
2. **Los agentes trabajan con digestos**, no con los JSON de sesión enteros ni con el código (`scripts/digesto.py`,
   `<flujo>.py digesto`, `scripts/fuentes.py`): traen solo lo publicable y caben en su contexto. Los presupuestos por
   rol están en `referencias/roles/`; un rol con modos lee su núcleo y solo el archivo de su modo
   (`referencias/roles/<rol>/<modo>.md`).
3. **`guion.json` es la fuente de verdad.** Las tarjetas se regeneran con `scripts/materializar.py`; nadie edita
   `tuit_N.html` a mano. Los visualistas escriben solo `tuit_N.ajuste.json`; consolida el productor, único escritor de
   `guion.json` desde entonces. En video, un guion aprobado se cambia con `aplicar` o con un retoque del Workflow.
4. **Lo que se renderiza no depende de nada externo**: sin `https://` ni emoji, fuentes tipográficas desde
   `design/fonts/` y colores solo por variables (ningún hex en plantillas, páginas de escena ni animaciones). El pie
   lleva «Fuente: …» y el handle. Las descargas van con `make tabla`, `make pdf` o `fetch_api.py`, cacheadas; sin
   Playwright MCP.
5. **Una paleta por pieza, elegida por tema.** El estilo no se elige: tarjetas y videos en **Noche**; `/investigacion`
   en clásico (`referencias/diseno/sistema.md`). T1 siempre con texto (40–280 de peso X, sin enlaces, gancho
   `hook_tipo`; con imagen ≤ 200) y el texto no repite la tarjeta. Los modos no crean tipos: `guion.tipo` es `hilo` o
   `dato` y `guion.modo` (tabla `MODOS` en cada workflow, espejo en `ensamblar.py`) fuerza gancho, plantillas y gates;
   `scripts/check_workflows.py` mantiene las constantes alineadas.
6. **Los gates viven en código** y miden datos, no píxeles (los workflows, `ensamblar.py --check`, `render.js --check`,
   `validate.py`, `<flujo>.py guion --check`, `plano --check`). Su mensaje de FALLA dice el arreglo, y donde existe
   `<flujo>.py reglas` esa es la tabla de lo que exigen. Una pieza que no pasa su gate de coherencia se entrega
   `incompleto`, no `listo`.
7. **El agente no publica**, y cada registro tiene un solo escritor: `memoria/` ←
   `scripts/memoria.py` (nunca en smoke ni fixture), `memoria/metricas.json` ← `scripts/metricas.py`,
   `memoria/publicacion.json` ← `scripts/tablero.py` (`make tablero`), `ideas/banco.json` ← `scripts/ideas.py`,
   `ideas/calendario.json` ← `scripts/calendario.py`, `agenda/` ← `scripts/agenda.py`.
8. **Al terminar cualquier corrida**: `make validate` sale 0; `make costo` mide la corrida y, en un video, `costo.py
   --registrar` la guarda en `memoria/costos.json` (de ahí salen las medianas de `/agenda`).
9. **En los videos**, la música y los efectos salen solo de `design/musica/catalogo.json` y `design/sfx/catalogo.json`
   (no se generan; la música se elige por tema y la biblioteca crece cuando el usuario lo pide). Cada número de la
   locución tiene respaldo. El guion pasa la estructura de retención: un gancho que se lee en silencio y dice
   «Guatemala» pronto (`referencias/ganchos.md`), una promesa que abre una pregunta de la historia y **nunca anuncia el
   video** (`referencias/promesas.md`), ninguna frase de plantilla repetida entre videos y un cierre que dice la
   consecuencia sin anunciar el final (`referencias/cierres.md`). El **crítico de retención aprueba el guion antes de
   gastar créditos**. Todo lo visible queda en la zona segura; la voz no se corta ni se pausa dentro de un nombre, una
   sigla o una cifra; cada video sale en 9:16 y 4:5 con un caption por plataforma.
10. **Al final de cada video** el reporte termina con «Mejoras al framework» (o «ninguna»): lo que se trabó y el tipo
    de arreglo que pide (`referencias/fragmentos/mejoras.md`: la causa raíz o un gate antes que una línea en una guía).
    Se registran con `memoria.py --mejoras` y **no se aplican sin que el usuario lo pida**. El crítico prueba cada
    arreglo de texto con `probar` antes de escribirlo.
11. **El usuario elige el gancho y el cierre de cada video** entre 5 opciones distintas, o dicta el suyo. Los workflows
    se detienen tras la selección (`veredicto: "elegir_gancho"`) y devuelven 5 `cierres` antes de la voz; el crítico
    solo recomienda (`args.auto` deja su recomendación). Toda decisión del usuario se pregunta con AskUserQuestion, no
    en texto (`referencias/fragmentos/preguntas.md`).

## Decisiones del usuario

Mandan sobre el criterio de cualquier agente. Cada guía trae el detalle y sus gates; las fechas, en
`referencias/historial.md`.

**Texto y verdad**
- Nunca «en suma» en hilos, datos ni informes; la sección de cierre se titula «Conclusiones».
- Lo que no se pudo verificar no se dice: ni en la voz, la pantalla, el cierre ni los captions. El hilo sin pagar
  queda fuera sin mencionarlo.
- Atribución hablada solo para lo contestado, los alegatos y las citas; lo demás va llano, con la fuente en pantalla.
- Los hilos explicativos llevan contexto (fecha, actor, cita y consecuencia por tuit) y cada hilo entrega `redes/`
  (4:5 y 9:16 por tarjeta).

**Voz y formato de video**
- Sin cara. Voz El Faraon 4 (`eleven_multilingual_v2`, cifras en palabras), barra de progreso, «Sígueme en» en el
  cierre y «Sígueme» a mitad del video, 9:16 + 4:5 (`flujo-video.md`).
- La narración se escribe de corrido por actos y después se reparte en escenas sin cambiar una palabra; la voz se
  graba por secuencias.
- Estilo Noche en tarjetas y videos. El color y la música se eligen por tema, no por costumbre.
- Sin noticieros y sin tomas de video: una declaración va como cita leída por la voz. `caption.md` va en bloques.

**Gancho, promesa y cierre**
- «En Guatemala, …» vale como apertura en todo flujo; las opciones abren distinto y traen una pregunta («¿Por qué…?»)
  de respuesta verificada; repetir apertura solo se avisa (`ganchos.md`).
- La promesa nunca anuncia el video, sus formas rotan y su pregunta sale en pantalla solo en el pago (`promesas.md`).
- El cierre no anuncia el final, cabe en 160 caracteres y se lee como se oye (`cierres.md`).
- En `/historia` el gancho nombra al protagonista y lleva su foto (obligatoria; una foto de referencia con su crédito,
  nunca un icono) y el cierre es `legado`: lo que la gente hace hoy con lo que la historia dejó.
- Cada tercio abre o paga algo; la escena 2 dura ≤ 12 s y una foto fija, ≤ 12 s.

**Imagen y ritmo**
- Cámara quieta: la imagen cambia cuando cambia el tema, no por reloj. Dinamismo es que entre en pantalla lo que la
  voz nombra; no se mueve la cámara ni se escala una escena para aparentar ritmo. Las animaciones no hacen nada antes
  de la voz y quedan quietas entre pasos. Dos escenas seguidas no repiten imagen.
- Todo video vertical va en mesa de archivo (abajo). Portada A: el cuadro 0 es la foto a sangre en duotono, con el
  número de la parte, y se encoge hasta su sitio en la mesa (la única escala animada); un sonido por tipo de pieza y
  nada entra igual dos veces seguidas.
- «Interactivo» quiere decir escenas con archivos reales (mapa vial, fotos, documentos, departamentos), no controles
  para el espectador.
- Un piloto antes de rehacer algo grande. «Revisa y mejora» incluye mejoras generales.

**Series y YouTube**
- Una serie tiene 2–3 partes de hasta 3 min, en `/serie` y en `/video-3d`: van a TikTok, Instagram y Facebook, nunca a
  YouTube. A YouTube va solo el video completo (`/youtube-long`): un montaje de escenas ya grabadas, con las uniones y
  la promesa grabadas de nuevo y, si le falta para sus 8 min, información nueva; el usuario aprueba el montaje y la
  miniatura.
- Cada parte trae lo nuevo y ninguna se graba hasta revisar la serie completa. La que no es la última cierra con un
  puente y la voz invita («Sígueme: en la segunda parte…»); desde la parte 2, «Empieza por la Parte 1 · fijada en mi
  perfil». La parte 1 dice tras la intro qué cuenta cada parte; cada parte abre con «PARTE N DE M» grande 3 s; la
  última lleva su resumen final (`flujo-serie.md`).

**`/video-3d`**
- three.js o Blender sobre HyperFrames. Un estilo por mundo: lo elige el orquestador entre ocho, nunca al azar, y
  compara ante el usuario el dominante de los últimos videos. En la maqueta la cámara sí se mueve; el gancho es
  un evento 3D en el cuadro cero y cada toma nace en una frase de la voz; los geodatos se verifican como las cifras;
  «Maqueta · no a escala» es opcional. Una serie 3D, solo si el usuario la pide (`flujo-video3d.md`).
- El mapa es un momento: lo que tiene cuerpo (una presa, unas torres) se ve primero de cerca y en 3D; el mapa del
  país entra ≤ 8 s para decir dónde (país → departamento → punto) y no abre el video, salvo que lo contado sea el
  territorio (`mapa_razon`).
- `/relieve` dice por qué: nombra los 8 de arriba y los 8 de abajo, da una razón verificada por lado y dice el valor
  de los 3 de cada punta.
- Los personajes 3D se hacen en el motor; un traje de pueblo solo se dibuja verificado y en su pueblo
  (`referencias/diseno/personajes.md`).
- `/teatrino`: telones 2D, un objeto 3D por escena, cámara libre, música única; abre «¿Sabías que…?», explica 60–90 s.

**Noticias y anuncios**
- `/noticia-express` cuenta un hecho, no un noticiero: 3D, con plantilla aprobada o a medida (≤ 3 mundos); el hecho
  central con 1 fuente oficial o 2 medios de grupos distintos; lo de una sola fuente, atribuido y «Preliminar» con su
  hora de corte; una sola parada; va como extra en `/agenda`. `/noticia-express-historia` es su versión 2D, con foto en el cuadro 0.
- Anuncios solo si el usuario escribe `anuncio:<marca>` o `anuncio:libre`: una pausa de 6–10 s a la mitad, con el
  amarillo que es solo suyo, nunca en videos de menos de 60 s, y se guarda la versión sin anuncio. Todo cierre
  «Sígueme en» muestra «Si quieres anunciarte con nosotros, mándanos mensaje.» (`flujo-anuncio.md`).

## La mesa de archivo

El lenguaje de todos los videos menos `/video-3d` (`referencias/flujo-mesa.md`; motor HyperFrames: `scripts/mesa.py`,
`video_hf.py` en vertical, `youtube_hf.py` en 16:9).

- **Con cada oración entra una pieza que la voz nombra** (foto, recorte de prensa, página de documento, ficha de
  persona o institución, lugar en el mapa, fecha, cifra con su rótulo, red de personas, barra) **y se queda quieta**.
  La cámara no se mueve.
- **Paso «Plano»**: después de la voz real (`tiempos`) y antes de `grabar`, el Workflow `plano` lanza al
  `video-realizador`, que escribe `plano.json` y deja `<flujo>.py plano <TRABAJO> --check --hoja` en 0. Lo que falle
  en pantalla se arregla en el plano, no en el guion ni en la voz.
- **Lo que no tiene pieza propia va como tablero** (`cuenta`, `explica`, `tarjeta`, `ranking`, `mapa`, `escala`,
  `tiempo`, `hemiciclo`, `vias`…), grabado limpio con el motor propio (`scripts/video_grabar.js`).
- **Repliegue por corte** solo cuando la pieza que entra no cabe.
- **Tiempo de lectura**: un texto queda al frente ≥ 0.5 s + 0.3 s por palabra que la voz no dice.
- **Maquetas y miniaturas 3D** pueden vivir dentro de una mesa (≤ 2 de cada una por video; las miniaturas, con un
  giro único ≤ 15° y quietas). Lo que la mesa no sabe dibujar lo escribe el `mesa-constructor`.
- **Render con un solo proceso** (`--workers 1`: con varios el video tiembla) y un render a la vez. Un trabajo
  termina con el motor con que empezó (`video.json → realizacion`).
- **De la voz al video en un comando**: `<flujo>.py producir <TRABAJO>` corre la cadena, se detiene con código 3 a
  esperar el plano y reanuda donde quedó (`referencias/fragmentos/producir.md`).

## Convenciones

- Todo en español; nombres de archivo en minúsculas sin tildes.
- Las cifras en `visual.datos` van crudas y en la unidad de la fuente; el formato lo pone `datos.formato`.
- Slug: minúsculas, sin tildes, guiones, sin fecha; la carpeta de entrega antepone la fecha; las rutas en retornos y
  memoria son relativas a la raíz.
- `sesiones/<slug>/` es la memoria de trabajo (fuera de git salvo las maquetas `_fixture*`); `sesiones/_descargas/` es
  la caché de descargas.
- Al cambiar el framework: `.claude/rules/mantenimiento.md`.
