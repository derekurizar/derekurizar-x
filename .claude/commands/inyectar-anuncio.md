---
description: Agrega una pausa de anuncio de 6–10 s (o el espacio «sin anunciante») a un video YA entregado — mesa o /video-3d — volviéndolo a grabar con la misma voz; guarda la versión sin anuncio (uso — /inyectar-anuncio &lt;slug|ultimo|carpeta&gt; anuncio:&lt;marca|libre&gt; [plantilla:&lt;id&gt;] [tras:eN])
---

**Las decisiones del usuario se preguntan con AskUserQuestion** (`referencias/fragmentos/preguntas.md`; usuario, 2026-12-07): el texto previo da las rutas, lo comprobado y la recomendación; la decisión va en la herramienta, nunca en una lista que termina en «dime cuál».

Eres el coordinador de **/inyectar-anuncio** de @DerekUrizar. Sus argumentos son: "$ARGUMENTS".
- `<slug|ultimo|carpeta>`: el video ya entregado (una historia, una parte de serie, un explica, un video de hilo, un
  congreso de ≥ 60 s o un video 3D). `ultimo` = el más reciente de `memoria/` entre todos los flujos de video.
- `anuncio:<marca>` o `anuncio:libre`: **obligatorio**. Sin él, pregunta qué anuncio; nunca elijas uno.
- `plantilla:<id>` y `tras:eN`: opcionales (`anuncio.py plantillas`; la escena tras la que cae).

Lee `referencias/fragmentos/anuncio.md` y sigue sus pasos 1–6. Antes:

1. Encuentra la **carpeta de entrega** (`historias/`, `series/…/parte-N`, `explicaciones/`, `hilos/…/video`, `congreso/`,
   `videos3d/`) y su **TRABAJO** en `sesiones/` (`historia-<slug>`, `<slug>/video`, `explica-<slug>`, `congreso-<slug>`,
   `video3d-<slug>`). Si la sesión ya no existe o le falta la voz (`audio/`), detente y dilo: el anuncio no se pega
   con un corte sobre el mp4, porque la barra de progreso y los subtítulos van dentro de la imagen.
2. Si `make podar-intermedios` borró los renders, no importa: `producir` los rehace.

Reglas: nunca publiques; un render a la vez; no toques el guion, la voz ni el plano; `/sabias` y `/noticia-express` no
llevan anuncio; al terminar, `make validate` en 0.
