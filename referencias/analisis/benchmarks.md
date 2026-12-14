# Referencias externas de retención (/analyze-improve)

Lo que dice la web sobre cada problema que detectan AN1–AN12. **Ninguna plataforma publica umbrales oficiales**: casi
todo es de blogs y agencias (fuerza C de `referencias/ganchos.md` §1) y se usa como referencia junto a la **línea base
del propio canal** (`metricas.py diagnostico`), nunca como regla. Cada fila lleva la fecha en que se buscó. El comando
no vuelve a buscar una fila de menos de 30 días: la actualiza o añade filas nuevas con su fuente.

| Tema (AN) | Lo que dicen | Fuerza | Fuente · fecha |
|---|---|---|---|
| Gancho, TikTok (AN1) | Retener 70–85 % a los 3 s se cita como «bueno»; < 60 % recibe poco empuje. Otras agencias miden «thumbstop» (vistas de 3 s / impresiones) > 25 % | C | [socialync](https://www.socialync.io/blog/tiktok-viral-retention-rate-2026), [opus.pro](https://www.opus.pro/blog/tiktok-length-format-retention-data) · 2026-11-03 |
| Gancho, Shorts (AN1) | «Visto frente a deslizado» ≥ 70 % es la zona buena que se cita; < 60 % rinde mal; YouTube no publica un umbral | C | [subscribr](https://subscribr.ai/youtube-strategy/youtube-shorts-analytics-metrics-viral), [creatoressentials](https://www.creatoressentials.com/glossary/viewed-vs-swiped-away/) · 2026-11-03 |
| Completado (AN5, AN10) | 50 % es fuerte en 30 s; 25–30 % es excelente en videos de más de 1 min; el tiempo total de visionado pesa junto al completado | C | [opus.pro](https://www.opus.pro/blog/tiktok-length-format-retention-data) · 2026-11-03 |
| Medir (todas) | Comparar contra las propias piezas de los últimos 30–60 días y probar variantes de gancho entre sí vale más que un umbral genérico; reescalar las curvas para comparar | C | [Social Media Examiner](https://www.socialmediaexaminer.com/how-to-analyze-your-youtube-shorts/), [formatfinder](https://formatfinder.onepeakcreative.com/resources/how-to/analyze-your-tiktok-retention-curve) · 2026-11-03 |
| Caída de 5–15 s (AN3) | La mayoría pierde entre los 5 y los 15 s por falta de impulso tras el gancho. Lo que se repite como arreglo es un «re-gancho» en cada beat (corte + resaltado de texto + pausa breve, o un cambio de ángulo o de energía de la voz) y un solo tema por video. La cadencia citada va de 3–5 s a 15–30 s: probar contra la propia curva | C | [membership.io](https://membership.io/blog/social-media-hooks-why-yours-stopped-working-and-how-to-fix-it), [skills.sh retention-editing](https://skills.sh/thecraighewitt/skills/retention-editing), [opus.pro](https://www.opus.pro/blog/youtube-retention-graphs-explained) · 2026-11-03 |
| Caída en el cierre (AN4 cierre) | La gente se va en cuanto reconoce el final («outro»). Lo que se cita: cortar pausas de > 1 s al final, cerrar con un bucle (repetir la línea del inicio, cortar a media frase o terminar en un cuadro que case con el primero) y dejar abierto un bucle hasta el último segundo. Que la repetición pese 2–3× es una afirmación sin fuente oficial | C | [socialk.it](https://socialk.it/en/blog/tiktok-retention-watch-time-guide), [crayo.ai](https://crayo.ai/blog/how-to-make-looping-content-for-tiktok), [joyspace open loop](https://joyspace.ai/open-loop-technique-force-viewers-watch-end) · 2026-11-03 |
| Duración por plataforma (AN5, AN10) | No hay ningún estudio independiente de 60–90 s narrativos. Las guías ponen el punto dulce de TikTok en 24–60 s, el de Reels en 25–40 s (Reels admite 90 s; 3 min en beta) y el de Shorts en 30–58 s (Shorts admite hasta 3 min). En Facebook se ve mucho sin sonido. La regla útil: la duración es el tiempo que pide cumplir una promesa | C | [shortimize](https://www.shortimize.com/blog/video-length-sweet-spots-tiktok-reels-shorts), [reap.video](https://reap.video/blog/best-video-length-youtube-shorts-reels-tiktok), [quso.ai](https://quso.ai/blog/social-media-video-length-best-practices) · 2026-11-03 |
| Caption y búsqueda (AN7) | El 49 % de los usuarios ya usa TikTok como buscador (Adobe). Las guías dicen que pesan las palabras clave en los primeros ≈ 100 caracteres del caption, más que los hashtags, y que también cuentan la voz y el texto en pantalla. Desde abril de 2026, TikTok muestra al creador las palabras de búsqueda asignadas a cada video. Medir con la fuente de tráfico «Buscar» | B (Adobe) / C | [riseatseven](https://riseatseven.com/blog/tiktok-seo-statistics/), [Darkroom](https://www.darkroomagency.com/observatory/tiktok-seo), [ttcalculator](https://ttcalculator.net/guides/growth/tiktok-seo-search-ranking/) · 2026-11-03 |
| API (captura) | La API pública de TikTok no da tiempo medio ni curva por video; solo TikTok Studio (de ahí la captura con Chrome) | C | [ttcalculator](https://ttcalculator.net/guides/growth/tiktok-analytics-api-creators/) · 2026-11-03 |
| De los 3 a los 10 s (AN3) | No hay ningún estudio de plataforma sobre ese tramo. Lo que se repite: usar esos segundos para decir qué va a resolver el video en 2–4 oraciones, no contestar la pregunta del gancho antes de los 10 s y volver a enganchar según la duración (a los 15–20 s y 40–45 s en uno de 60 s; a los 20–25 s y 50–60 s en uno de 90 s o más). Las cifras de «interrupción de patrón cada 4 s» no traen método | C | [socialk.it](https://socialk.it/es/blog/tiktok-retention-watch-time-guide) (abril de 2025, sin datos primarios), [ShortsFast](https://shortsfast.com/blog/faceless-shorts-hooks-retention-2026/) · 2026-12-11 |
| Los últimos segundos (AN4 cierre) | Ninguna fuente mide el efecto de un «sígueme» al final sobre el completado. Lo que se repite: los segundos sin contenido al final bajan el completado («cortar en el pico», terminar en la última palabra que vale) y el llamado va antes del último cuadro, cuando todavía hay gente | C | [cut.pro](https://cut.pro/es/blog/completion-rate-metrica-clave-clip-2026), [megadigital](https://megadigital.ai/en/blog/tiktok-call-to-action/), [socialk.it](https://socialk.it/es/blog/tiktok-retention-watch-time-guide) · 2026-12-11 |
| Series por partes (`--por parte`) | Sin datos firmes sobre la caída entre partes. Se recomienda una parte por día en días seguidos, lista de reproducción nativa y publicar la parte 2 como respuesta en video a un comentario de la parte 1; los porcentajes que circulan no tienen fuente | C | [hilo de Jeff Bullas](https://www.jeffbullas.com/thread/how-do-you-effectively-plan-and-launch-a-multi-part-video-series-on-tiktok/), [influencers-time](https://www.influencers-time.com/serialized-creator-content-scripting-series-that-earn-repeat/) · 2026-12-11 |
| Facebook Reels (AN6, AN10) | Meta dice que su sistema predice cuánto tiempo se va a ver un reel, si se verá completo, si se le dará me gusta y si se compartirá por WhatsApp o Messenger; entre las señales están cuántas veces otros lo vieron completo, cuántas lo saltaron, su duración y si es contenido original. No dice nada de volver a subir el mismo video | A | [Meta, centro de transparencia](https://transparency.meta.com/features/explaining-ranking/fb-reels/) (actualizada el 19-jun-2026) · 2026-12-11 |
| Facebook, contenido repetido (AN6) | Guías de terceros dicen que las resubidas y los duplicados pierden alcance; Meta no lo confirma en su página | C | [socialpilot](https://www.socialpilot.co/blog/facebook-algorithms-change), [metricool](https://metricool.com/facebook-algorithm/) · 2026-12-11 |
| Caída tras una racha viral · «Parte 2» en el feed | Ninguna fuente de plataforma explica la caída después de un viral ni trata las partes de una serie de forma distinta. Lo que se repite: el feed vuelve a probar cada video con un lote nuevo; la retención de los primeros segundos decide; un viral trae público fuera del tema habitual y los siguientes videos se prueban con él; un shadowban de verdad es raro y se ve como caída pareja en todo. Sobre una «parte 2» que abre sin contexto: nada medido, solo la inferencia de que pierde a quien no vio la 1 | C | [Buffer](https://buffer.com/resources//tiktok-algorithm/), [relevantaudience](https://www.relevantaudience.com/tiktok-ads/tiktok-algorithm-for-you-feed/), [nerdtechy](https://nerdtechy.com/why-did-my-tiktok-views-suddenly-drop), [smashballoon](https://smashballoon.com/why-your-tiktok-views-look-random/) · 2026-12-13 |
| Contexto de TikTok en 2026 | Dos informes dan una caída general de vistas o impresiones en 2026 (−31 % y −48 %): las cifras no coinciden, pero una baja pareja de vistas no es por fuerza un problema del canal | C | [Tubefilter](https://tubefilter.com/2026/12/02/impressions-fell-48-on-tiktok-in-2026-it-still-beat-out-every-other-platform/) · 2026-12-11 |

## Lo que mide el propio canal (2026-11-03, 21 piezas)

- TikTok, retención a los 3 s: historias con marca o personaje 62–69 %; historias con gancho de cifra o «¿Sabías
  que…?» 42–56 %; `/video` de hilos de datos 28–40 %. Al primer segundo se va el 11–17 % en las ganadoras y el
  39–45 % en las de datos.
- Entre los 3 y los 10 s se pierden ≈ 25 puntos en todas (la escena de la promesa).
- Historias de 2:45–2:52: completado de 2.5–10 % en TikTok (tiempo medio 14–49 s), pero 47–70 % «visto» y 1:47–1:57 de
  tiempo medio en YouTube: el mismo corte rinde distinto según la plataforma.
- Facebook: los noticieros son lo que más se ve (1.2–1.5K vistas, distribución +1.9 a +2.3×); lo demás ronda 200.

## Lo que mide el propio canal (2026-12-11, 72 piezas desde el 11 de noviembre)

- TikTok, 67 piezas con curva y al menos dos días publicadas: retención mediana de 82 % a 1 s, 58 % a 3 s, 38 % a 10 s
  y 25 % a 30 s; tiempo medio de 23 s; completado de 6 %. Entre los 3 y los 10 s se pierden 21 puntos.
- **La retención a los 10 s acompaña a las vistas mejor que la de 3 s** (correlación de rangos 0.64 frente a 0.43; en
  las 37 de `/video-3d`, 0.76 frente a 0.51). Por tercios de retención a 10 s: bajo 35 % → 4,173 vistas medianas;
  35–42 % → 17,000; sobre 42 % → 39,000.
- Por flujo en TikTok (vistas medianas · retención a 10 s · seguidores por 1,000 vistas): `/video-3d` 25,000 · 40 % ·
  1.6 (n = 37); `/historia` 18,000 · 36 % · 2.1 (n = 9); partes de `/serie` 7,084 · 35 % · 3.1 (n = 20).
- El cierre: llega el 11–12 % de la audiencia. La frase de la consecuencia no ahuyenta (se va el 1.3 % por segundo, casi
  lo mismo que en los 8 s anteriores, 1.1 %); la fuga está en la segunda mitad del cierre (3.6 % por segundo) y en los
  últimos 3 s (12.6 % por segundo).
- Duración en TikTok: 60–90 s da las vistas medianas más altas (27,500, n = 12); de 120 s para arriba, 12,500–13,500,
  con más seguidores por 1,000 vistas (2.4–3.0 frente a 1.2).
- Otras plataformas: Instagram, mediana de 5,099 vistas por reel (n = 62) con un máximo de 339,113; Facebook pasó de
  ≈ 200 a seis publicaciones de 22,000–92,000 vistas desde el 6 de diciembre; YouTube Shorts, mediana de 94 vistas; el
  largo de La Línea, 49,050 vistas con 5.0 % de clics en la miniatura y 6:07 de duración media (los otros dos largos,
  239 y 87).

## Lo que mide el propio canal (2026-12-13, la caída desde el 9 de diciembre)

- TikTok, 54 piezas con curva desde el 21-nov: antes del 9-dic (n = 42) vistas medianas 28,000, retención 83 % a 1 s,
  60 % a 3 s, 39 % a 10 s, 22 % visto, 6.5 % completado, 4.4 compartidos por 1,000; desde el 9-dic (n = 12) 1,094 vistas,
  82 % · 56 % · 30 % · 18 % · 3.4 % · 1.2. El primer segundo no cambió: la fuga está entre los 3 y los 10 s.
- Siete de las doce recientes duran 128–170 s y seis son partes de dos series de 3 (presupuesto y tradiciones), todas
  con ≈ 1,000 vistas; la serie de la capital (mismo sello y temario, una sola historia) tuvo 12,000–93,000.
- Facebook: el mismo video de Kaminaljuyú, 572 vistas en la primera subida (5-dic) y 58,198 en la segunda (10-dic). Las
  piezas ya probadas en TikTok rinden en Facebook; las nuevas quedan en 350–1,100 en sus primeros dos días, que era la
  base de los 3D nuevos antes de la racha del 6 al 8 de diciembre (516–881).
