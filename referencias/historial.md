# Historial de decisiones

Este archivo guarda **cuándo** se tomó cada decisión del usuario y de qué corrida nació cada regla. No lo lee ningún
agente al producir: las reglas vigentes están, en presente, en `CLAUDE.md` y en la guía de cada flujo. Sirve para
responder «¿desde cuándo vale esto?» y «¿por qué?» sin cargarle esas fechas a cada corrida.

Lo que entra aquí: la fecha de una decisión, el nombre de la pieza donde se vio una falla y el id de la mejora
(`mNNN`, en `memoria/mejoras.json`). Lo que NO entra: la regla misma, que vive en su guía o en su gate.

## Decisiones del usuario, como estaban en `CLAUDE.md` hasta el 2026-12-23

Mandan sobre el criterio de cualquier agente. La fecha dice desde cuándo; la guía trae el detalle y sus gates.

- **Nunca «en suma»** en hilos, datos ni informes; la sección de cierre se titula «Conclusiones» (G2, I3).
- **Sin cara, voz El Faraon 4** (`eleven_multilingual_v2`, cifras en palabras), barra de progreso, «Sígueme en» en el
  cierre, 9:16 + 4:5 (`flujo-video.md`).
- **2026-10-26 · /historia**: el gancho nombra al protagonista y lleva su foto (obligatoria, H10–H12); foto de
  referencia con su crédito, **nunca un icono**; cierre `legado`: lo que la gente hace hoy con lo que la historia dejó.
- **2026-10-27 · narración de corrido primero**: el guionista escribe la narración por actos y luego la reparte en
  escenas sin cambiar una palabra; la voz se graba por secuencias; atribución hablada solo para lo contestado, los
  alegatos y las citas (`flujo-historia.md`; desde entonces también en `/video` y `/explica`).
- **2026-10-28 · estilo Noche** para tarjetas y videos; `/investigacion` queda en clásico (`diseno/sistema.md`).
- **2026-11-02 · la promesa nunca anuncia el video**; sus formas rotan (`promesas.md`).
- **2026-11-03 · el usuario elige gancho y cierre** (regla 11). **Sin noticieros.** Con la primera medición
  (`/analyze-improve`): R14, escena 2 ≤ 12 s (P5), cierre de ≤ 160 caracteres que no anuncia el final (F9) y
  `caption.md` en bloques (`flujo-analisis.md`).
- **2026-11-04 · cada hilo entrega `redes/`** (4:5 y 9:16 por tarjeta, H4). Los hilos explicativos llevan contexto:
  fecha, actor, cita y consecuencia por tuit (`flujo-hilo.md`).
- **2026-11-05 · /serie**: la parte que no es la última cierra con un puente y la voz invita («Sígueme: en la segunda
  parte…»); desde la parte 2, «Empieza por la Parte 1 · fijada en mi perfil» (SE8–SE9, `flujo-serie.md`).
- **2026-11-07 · cámara quieta**: la imagen cambia cuando cambia el tema, nunca por reloj. **Sin tomas de video**: una
  declaración va como cita leída por la voz. Las animaciones no hacen nada antes de la voz (A2) y quedan quietas entre
  pasos (A1). La última parte de una serie lleva su resumen final (SE14).
- **2026-11-08 · /youtube-long es un montaje**, no un guion nuevo: escenas ya grabadas, con solo las
  uniones y la promesa grabadas de nuevo; el usuario aprueba el montaje y la miniatura (`flujo-youtube.md`).
- **2026-11-09 · en una serie cada parte trae lo nuevo** (SE15–SE16) y ninguna parte se graba hasta revisar la serie
  completa (SE17). **Color y música por tema**, no por costumbre (H8p, H8m); dos escenas seguidas nunca repiten imagen
  (H7b).
- **2026-11-10 · recompensa y tensión**: «Sígueme» a mitad del video (V25); la pregunta de la promesa sale en pantalla
  **solo en el pago** (P6); cada tercio abre o paga algo (H25); una foto fija ≤ 12 s (H26). «Revisa y mejora» incluye
  mejoras generales.
- **2026-11-12 · «interactivo» = escenas con archivos reales** (mapa vial, fotos,
  documentos, departamentos), no controles para el espectador (`flujo-historia.md`).
- **2026-11-13 · dinamismo = entra en pantalla lo que la voz nombra**; nunca mover la cámara ni escalar una escena para
  aparentar ritmo. Un piloto antes de rehacer algo grande.
- **2026-11-14 · todo video vertical va en mesa de archivo** (abajo). **/video-3d**: three.js o Blender sobre
  HyperFrames (Remotion quedó fuera); **un estilo por mundo**, lo elige el orquestador entre ocho y pregunta si no
  está seguro; dentro de la maqueta la cámara sí se mueve; el gancho es un evento 3D en el cuadro cero y cada toma nace
  en una frase de la voz; los geodatos se verifican como las cifras; «Maqueta · no a escala» es opcional
  (`flujo-video3d.md`).
- **2026-11-18 · Portada A y la mesa con oficio**: el cuadro 0 es la foto a sangre en duotono con el número de la
  parte y se encoge hasta su sitio en la mesa (la única escala animada); un sonido por tipo de pieza (30 efectos) y nada
  entra igual dos veces seguidas.
- **2026-11-21 · lo que no se pudo verificar no se dice**: ni en la voz, la pantalla, el cierre ni los captions; el hilo
  sin pagar queda fuera sin mencionarlo (H17 `fuera`, H37 en `historia.py guion --check`).
- **2026-11-27 · el estilo 3D se decide por mundo y nunca al azar**: el dominante de los últimos videos se compara
  ante el usuario (C3D1). **Serie 3D de 2 o 3 partes solo si el usuario la pide**, dentro de `/video-3d` (S3D1–S3D7,
  `flujo-video3d.md`).

- **2026-11-30 · en /video-3d el mapa es un momento**: lo que tiene cuerpo (una presa, unas torres) se ve primero de
  cerca y en 3D; el mapa del país entra ≤ 8 s para decir dónde y no abre el video, salvo que lo contado sea el territorio
  (`mapa_razon`). **2026-12-09**: ese dónde va país → departamento → punto (pieza `ubicacion`; C3D20, `flujo-video3d.md`).

- **2026-12-05 · series de 2–3 partes de hasta 6 min**, en `/serie` y en `/video-3d`: las partes van a TikTok, Instagram
  y Facebook, nunca a YouTube; a YouTube va solo el video completo (`/youtube-long`). Lo empezado antes conserva sus
  reglas (`video.SERIE_LARGA_DESDE`; `flujo-serie.md`). **2026-12-08: cada parte, hasta 3 min** (Instagram), también en 3D;
  lo que le falte al video de YouTube para sus 8 min lo agrega `/youtube-long` con información nueva.

- **2026-12-06 · el temario y el sello**: la parte 1 de una serie dice tras la intro qué cuenta cada parte (voz + lista);
  cada parte abre con «PARTE N DE M» grande 3 s (desde la 2, «Empieza por la Parte 1») y después una etiqueta chica
  (SE21–SE22, S3D2, S3D8; `flujo-serie.md`).

- **2026-12-07 · /relieve dice por qué**: la voz nombra los 8 de arriba y los 8 de abajo y explica con hechos verificados
  por qué cada extremo está ahí (una razón por lado basta); los 3 de cada punta dicen su valor y los demás lo llevan en el
  mapa (RL5–RL7, `flujo-video3d.md`).

- **2026-11-30 · /noticia-express**: un hecho, no un noticiero. Siempre 3D y bien detallado, con plantilla
  aprobada o a medida (≤ 3 mundos, 2026-12-14); el hecho central con 1 fuente oficial o 2 medios de grupos distintos; lo
  de una sola fuente, atribuido y «Preliminar» con su hora de corte; una sola parada; extra en `/agenda` (NX1–NX10).
  **2026-12-08 · /noticia-express-historia**: su versión 2D; foto siempre en el cuadro 0 (XH1–XH5).

- **2026-11-30 · anuncios**: solo si el usuario escribe `anuncio:<marca>` o `anuncio:libre` (el «sin anunciante» tampoco entra
  solo); una pausa de 6–10 s a la mitad, con el amarillo que es solo suyo; nunca en videos de menos de 60 s; se guarda
  la versión sin anuncio; todo cierre «Sígueme en» muestra «Si quieres anunciarte con nosotros, mándanos mensaje.»
  (AD1–AD8, `flujo-anuncio.md`).

- **2026-12-10 · personajes 3D** (`design/personajes/`): hechos en el motor; un traje de pueblo solo se dibuja verificado
  y en su pueblo; la piel, por instancia (`referencias/diseno/personajes.md`).

- **2026-12-15 · la apertura del gancho**: «En Guatemala, …» vale en todo flujo; las opciones abren distinto y traen
  una pregunta («¿Por qué…?») de respuesta verificada; repetir solo se avisa (R16–R18, `ganchos.md`).

## Decisiones del usuario desde el 2026-12-24

- **2026-12-24 · /teatrino**: modo nuevo de la familia `/video-3d`, nacido de dos videos de referencia de
  @sabias.que.gt: telones de papel en 2D y un solo objeto en 3D. El usuario eligió el nombre «Teatrino» («diorama» ya
  era un estilo de `/video-3d`), la cámara libre como en `/video-3d` (antes que «viaja con el objeto» o quieta como en
  la mesa), empezar por el «¿Sabías que…?» de 30–45 s con un objeto real, y un comando propio (antes que una opción de
  `/sabias` y `/explica`). Quedan para después el «¿Por qué…?» con un objeto símbolo y el alta en `/agenda`. El piloto
  en movimiento que lo probó: `sesiones/piloto-teatrino/`.

- `/teatrino`, corrección del mismo día tras ver el primer video (Quetzal-1, 45 s): «dura bien poco y explica bien
  poco». El formato **abre con «¿Sabías que…?» pero después explica y muestra lo que haga falta, con dinamismo y
  cambios de escena** como los videos de referencia. Decidió 60–90 s y rehacer Quetzal-1 como prueba. Cambia: un objeto
  3D **por toma** (como decía el plan; el primer motor lo cerró a uno por video), cortes de escena, la pregunta y su
  pago (TT11), que cada toma traiga algo nuevo (TT10) y los cinco ganchos con «¿Sabías que…».

- **2026-12-25 · `/teatrino`, un solo sonido**: el usuario pidió una música «adictiva» y la misma en todos los
  teatrinos (su referencia: un piano eléctrico que muchos usan porque va de menos a más y es solo instrumental; no se
  usa, tiene dueño). Tras revisar por qué un sonido engancha (repetición y familiaridad, anticipación, un motivo corto
  que sube y baja, síncopa moderada, sonido de marca, sin letra bajo la voz), eligió entre tres pistas originales la
  marimba: `design/musica/teatrino.mp3`, en el catálogo con `uso: "teatrino"` (sin paleta ni temas: ningún otro flujo
  la elige; K1 lo admite). Va más presente que el fondo de los demás flujos (`MUSICA_VOLUMEN` 0.35 en
  `teatrino_flujo.py`, unos 12–15 dB bajo la voz) y pidió remezclar los dos ya grabados (Quetzal-1 y la moneda).
  Sale `preparar --musica-tema`; las otras dos candidatas quedaron en `sesiones/_musica_teatrino/`.

## Notas que salieron de las guías al entrar `/teatrino` (2026-12-24)

Cada núcleo de rol estaba en su techo de palabras: para citar el modo teatrino salió de cada uno una nota de historial.

- `referencias/roles/video3d-director.md`, «Modos»: m585 — cada turno del director relee todo lo que cargó; antes cada
  llamada leía los cinco modos y la guía del flujo entera. Por eso lee solo los archivos de su fila.
- `referencias/roles/maqueta-constructor.md`, «Presupuesto»: m594 — el tope de vueltas de `check` decía 3 en un sitio y
  4 en otro, y 20 de los 145 constructores medidos al 2026-12-01 necesitaron 4 o 5: el número es 5 en la guía y en
  `.claude/agents/maqueta-constructor.md`.
- `referencias/roles/video-critico.md`, «arreglo de voz probado»: m015 es la mejora que lo llevó a /video.

## Guías reescritas sin su historial

- `referencias/roles/historia-guionista.md` (2026-12-23): pasó de un archivo de 6,733 palabras con 10 de sus 19
  secciones tituladas con una fecha o un id de mejora a un núcleo y un archivo por modo. La versión anterior, con cada
  fecha y cada `mNNN`, está en git: `git show respaldo-pre-arnes:referencias/roles/historia-guionista.md`.
- La tabla de gates de `referencias/flujo-historia.md` (H1–H38, con sus fechas y sus ids) pasó a
  `scripts/reglas/historia.json` sin el historial: `git show respaldo-pre-arnes:referencias/flujo-historia.md`.
- `referencias/roles/video-realizador.md` (2026-12-23): pasó de 4,512 palabras (más `flujo-mesa.md` entero, 7,495) a un
  núcleo y cuatro archivos de modo. La versión anterior: `git show 7d461de:referencias/roles/video-realizador.md`. La
  tabla de gates MV de `flujo-mesa.md` pasó a `scripts/reglas/mesa.json`.
