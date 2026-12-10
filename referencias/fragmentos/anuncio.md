# El anuncio en un comando de video

Lo leen los comandos de video cuando sus argumentos traen `anuncio:<marca>` o `anuncio:libre`, y `/inyectar-anuncio`.
La guía completa es `referencias/flujo-anuncio.md`.

- **Sin el sufijo, no hay anuncio.** No lo propongas, no lo añadas y no pidas a ningún agente que lo considere. El
  «sin anunciante» (`anuncio:libre`) tampoco entra por defecto.
- **El anuncio no cambia el flujo**: el video se investiga, se escribe, se graba, se produce y se entrega como siempre,
  sin anuncio. El anuncio es un paso más, al final, sobre el video ya entregado. Ningún agente ve el anuncio.
- **Nunca** en videos de menos de 60 s, ni en `/sabias` ni en `/noticia-express`: si lo piden ahí, dilo y entrega sin él.

## Pasos (tras la entrega normal)

1. **La marca**: `python3 scripts/anuncio.py marcas` (los anunciantes viven en `ads/<id>/`; lee su `empresa.md`). Si `<marca>` no tiene ficha, pregunta al usuario nombre, frase
   (≤ 12 palabras), dónde encontrarla y el archivo del logo; `anuncio.py marca nueva <id> …`, `anuncio.py previa <id>`,
   enséñale las hojas (`sesiones/_anuncios/<id>/`) y, con su visto bueno, `anuncio.py marca aprobar <id> --por usuario`.
   Una marca sin aprobar no entra. `anuncio:libre` no necesita ficha. Otra plantilla: `--plantilla <id>`
   (`anuncio.py plantillas`).
2. **Inyectar**: `python3 scripts/anuncio.py inyectar <TRABAJO> --marca <id|libre>`. Dice tras qué escena cae y cuánto
   dura el video con él. Si ningún corte cae a la mitad, enseña al usuario las escenas y que elija (`--tras eN`).
3. **Volver a grabar** (misma voz, 0 créditos; un render a la vez):
   - mesa: `python3 scripts/<flujo>.py producir <TRABAJO> --desde grabar`
   - `/video-3d`: `python3 scripts/video3d.py producir <TRABAJO> --desde tiempos --sin-escucha`
4. **Revisar**: `python3 scripts/anuncio.py check <TRABAJO>` en 0 fallas; mira un cuadro del anuncio en 9:16 y en 4:5.
5. **Entregar**: `python3 scripts/anuncio.py entregar <TRABAJO> --destino <carpeta de entrega>` (en `/video-3d` no hace
   falta `--destino`): el video con anuncio pasa a ser `video.mp4` y `video_4x5.mp4`, el que estaba queda en
   `sin_anuncio/`, y `caption.md` gana «Publicidad: <marca>» en cada app. Luego `python3 scripts/memoria.py --anuncio
   <carpeta de entrega>`.
6. **Reporta**: dónde cayó el anuncio, cuánto dura, las dos versiones y que al publicar se activa la etiqueta de
   contenido de marca de cada app.

Deshacer: `anuncio.py quitar <TRABAJO>` y volver a grabar; en la entrega, lo de `sin_anuncio/` vuelve a su sitio a mano.

La voz del anuncio (El Faraon 4 por ahora; `voz` en la ficha) se graba **una vez por marca** con el protocolo de
`referencias/fragmentos/voz-mcp.md`, como `ads/<id>/voz.mp3`, y se anota en `voz.archivo`. Sin ese
audio, la pausa va con música.
