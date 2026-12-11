# /analyze-improve: métricas reales → framework

El framework se juzgaba con sus propias reglas (R1–R14, V9, el crítico). `/analyze-improve` cierra el ciclo:
mide cómo les fue a las piezas publicadas, encuentra en qué segundo y en qué escena se va la gente, busca cómo se
resuelve y propone el cambio al framework con su evidencia. El usuario aprueba cada cambio (regla 10 de CLAUDE.md).

## Piezas

| Archivo | Qué hace |
|---|---|
| `.claude/commands/analyze-improve.md` | El coordinador: captura → registro y vínculo → diagnóstico → web → propuesta → reporte |
| `referencias/analisis/captura.md` | Los fragmentos de JavaScript que leen TikTok Studio, YouTube Studio, Facebook e Instagram (solo lectura) y cómo sale el JSON por el portapapeles |
| `scripts/metricas.py` | `importar`, `vincular`, `alinear`, `diagnostico` (AN1–AN15), `rendimiento`, `--check` (M17) |
| `memoria/metricas.json` | Publicaciones con su pieza, sus snapshots fechados y la última curva de retención por segundo |
| `referencias/analisis/benchmarks.md` | Lo que dice la web por problema, con fuerza, fuente y fecha, y lo que mide el propio canal |
| `referencias/analisis/publicacion.md` | La lista de publicación manual (caption de `caption.md`, la pregunta de audiencia de YouTube, restricciones, hora) |
| `sesiones/_analisis/<fecha>/` | Las capturas crudas y el borrador de mejoras de cada corrida |
| `sesiones/_fixture_analisis/` | Capturas de prueba (3 piezas) para `make analisis-fixture` |

## Qué mide cada plataforma

| Plataforma | Por publicación | Curva |
|---|---|---|
| TikTok | vistas, me gusta, comentarios, compartidos, guardados, seguidores, tiempo medio, completado, fuentes de tráfico («Para ti», «Buscar»…) y términos de búsqueda | sí, por segundo |
| YouTube | Shorts: vistas, comentarios, me gusta, compartidos, «se quedaron viendo» (visto frente a deslizado), tiempo medio · largos (`formato: largo`, m221): impresiones, CTR de la miniatura, fuentes de tráfico, tiempo medio y capítulos | largos sí, `curva_pct` (0–100 % de la duración); Shorts, opcional (se lee con la página a la vista; empieza sobre 100 % por las repeticiones) |
| Facebook | vistas, seguidores netos, distribución (×), tiempo medio, vistas de 3 s y de 1 min | no |
| Instagram | vistas, me gusta, comentarios, guardados, compartidos, seguidores; caption, fecha y duración por la API web | no |

## Alineación

El inicio de cada escena es Σ(dur − transición) de las escenas anteriores. Se toma de `escenas.json` de la sesión
(tiempos medidos tras la voz) o, si no está, del `guion.json` entregado. Por escena: la retención al entrar y al salir,
los puntos perdidos y la **tasa relativa** (qué % de quienes seguían viendo se va por segundo). La curva siempre cae más
al principio, así que en puntos absolutos toda escena temprana parecería mala.

## Detectores

| Código | Qué ve | Archivo que implica |
|---|---|---|
| AN1 | Retención a 3 s < min(60 %, la mediana del canal) | `referencias/ganchos.md` (R14) |
| AN2 | > 25 % se va en el primer segundo | `referencias/ganchos.md` (R12, cuadro 0) |
| AN3 | La escena de la promesa (`promesa.en`, si no la 2) pierde > 1.5× la mediana y ≥ 5 puntos | `referencias/promesas.md` |
| AN4 | Una escena pierde > 2× la mediana (cierre aparte) | la plantilla o la animación de la escena; `referencias/cierres.md` para el cierre |
| AN5 | Completado < 10 % en una pieza de > 90 s | `referencias/flujo-video.md` (duración) |
| AN6 | Una publicación con < 5 % de la mediana de su plataforma | `referencias/analisis/publicacion.md` |
| AN7 | Título publicado que no sale del bloque de SU plataforma en `caption.md`: escrito a mano, con una palabra cambiada, una fecha en lugar del título, o dos publicaciones de una plataforma ligadas a la misma parte de serie | `<entrega>/caption.md` |
| AN8 | Familia de gancho con mediana < 0.8× la del canal (n ≥ 2) | `referencias/ganchos.md` |
| AN9 | Cuántos llegan al cierre y seguidores por 1,000 vistas (informativo) | `referencias/cierres.md` |
| AN10 | Tiempo medio / duración ≥ 2.5× distinto entre plataformas | `referencias/flujo-video.md` |
| AN11 | Retención y vistas por flujo (historia, video, noticias, sabias…) (informativo) | `referencias/roles/explorador.md` |
| AN12 | Vistas por franja horaria, solo con ≥ 10 piezas por franja | `referencias/analisis/publicacion.md` |

## Cómo vuelve al framework

- `video.py`, `historia.py` y `explica.py` ponen **«Rendimiento real»** en el digesto del gancho y del guion
  (`metricas.lineas_rendimiento()`): la retención a 3 s, el tiempo medio y las vistas por familia, visual y cierre. Una
  categoría ▼ (< 0.8× la mediana, n ≥ 2) se puede elegir, pero su `por_que` dice qué la hace distinta esta vez.
- La regla **R14** (sujeto reconocible) nació de la primera medición (2026-11-03). Ver `referencias/ganchos.md` §1 y §4.
- Lo demás entra como mejora en `memoria/mejoras.json` (`flujo: analisis`) y se aplica cuando el usuario lo pide.

## Envíos, deslizados y el paso entre partes (2026-11-10)

- **AN13** compartidos por 1,000 vistas bajo la mitad de la mediana del canal en esa plataforma (≥ 4 piezas con ≥ 300
  vistas). Instagram dice que los envíos por alcance son una de sus tres señales de Reels.
- **AN14** YouTube Shorts con «se quedaron viendo» bajo 60 %.
- `metricas.py rendimiento --por parte`: vistas de la parte N+1 entre las de la N, por serie y plataforma. Es la medida
  del puente y de la promesa de la serie.
- Qué sostiene cada regla y con qué nivel de evidencia: `referencias/analisis/investigacion.md`.

## Partes de serie, largos, 3D y cortes nuevos (2026-11-14)

- **Piezas vinculables**: cada parte entregada de una serie es una pieza (`serie:<serie>-parte-N`, el id que usan
  `agenda.py` y `rendimiento --por parte`) y cada largo de YouTube otra (`youtube:youtube-<serie>`); antes no se podían
  medir.
- **Vinculación** (`metricas.py vincular`): para partes y largos la ventana es de −1 a +45 días (`VENTANA_SERIE`;
  `series.json` no guarda la fecha de cada parte). El título manda: «Parte 3», «cuarta parte», «Pt. 5» o «3/7» suma a
  su parte y descarta las demás. Dos partes casi iguales sin número en el título quedan `pendiente` con las dos
  candidatas (se resuelven con `--fijar`). Un largo solo casa por duración (±12 s).
- **Alineación**: un video de `/video-3d` se alinea por sus escenas (`tiempos.json` de la entrega, si no
  `capa.palabras` de la maqueta), con los eventos y las claves de cámara de cada una (`en_3d`); un largo, por capítulos.
- **`rendimiento --por duracion|promesa|plataforma`**: por tramo de duración (< 35, 35–70, 70–120, > 120 s), por la
  `forma` de la promesa y por plataforma.
- **Vistas por día de vida**: toda comparación de vistas trae la columna por día (una pieza de 2 días no se compara en
  crudo con una de 10). Los umbrales de AN1–AN14 no cambiaron.

## Vínculo con evidencia, AN7 por plataforma y /video-3d (2026-12-11, m863)

La segunda medición (262 publicaciones) dejó 7 vínculos automáticos equivocados y 19 pendientes, y AN7 dio 14 avisos, los
14 falsos. Lo que cambió:

- **`vincular` nunca liga solo por duración y fecha.** Pide evidencia: el título comparte al menos una palabra de
  contenido con la pieza, o es el comienzo de un bloque de su `caption.md` (los primeros 40 caracteres llanos). Sin eso
  queda `pendiente` y su candidata dice «solo por duración y fecha».
- **El `caption.md` de la entrega decide.** Un título que sale del caption de UNA sola pieza candidata es de esa pieza,
  aunque otra de la misma duración y del mismo día puntúe parecido; y alarga la ventana de las piezas sueltas a 45 días
  (una subida tardía o una segunda subida en Facebook).
- **Ventana de las piezas que no son de serie: −1 a +14 días** (eran 6: las historias se publican hasta dos semanas
  después de entregadas). Los días restan hasta el sexto; de ahí al 14 ya no restan más.
- La frase fija «La Parte 1 está fijada en mi perfil» no cuenta como el número de la parte.
- **AN7** compara cada título con el bloque de su plataforma (cada una lleva un caption distinto por diseño). YouTube
  muestra el título entero, así que tiene que estar completo; las demás, el comienzo. Un título parecido pero no igual
  dice qué palabra cambió («dinerovideo», debía decir «dinero»).
- **`rendimiento --por modo3d|estilo3d|formato3d`**: las piezas de `/video-3d` por saga (`maqueta`, `pueblo`, `relieve`,
  `express`), por estilo dominante y por formato (una etiqueta leída del tema: por qué · debajo de · antes y ahora ·
  recorrido · qué pasaría si · el día que · mapa de un dato · pueblo de 100 · noticia · otro).
- **`alinear`** lee la cámara y los eventos de los tramos de la maqueta («resaltar ×3 · 2 claves de cámara») y, si lo
  publicado dura distinto de lo entregado, usa `sesiones/video3d-<slug>/_version_larga/` o avisa; el diagnóstico no saca
  AN3 ni AN4 de las escenas de otra versión.

Probado contra la medición del 2026-12-11 ya revisada a mano: 253 vínculos automáticos, todos correctos, y 1 pendiente
(el Short titulado con una fecha). Prueba: `scripts/pruebas/metricas_vinculo_caption.py`.

## La retención a 10 s (2026-12-11, m860)

- **AN15**: retención a 10 s bajo el tercio inferior del canal en TikTok (y nunca sobre 35 %; hace falta una base de 6
  piezas con curva). La evidencia dice cuánto se perdió entre los 3 y los 10 s. Archivo: `referencias/promesas.md`.
- `diagnostico` imprime la mediana a 10 s y el corte del tercio inferior; `rendimiento` y «Rendimiento real» de los
  digestos llevan la columna «3 s → 10 s».
- **`rendimiento --por escena2`**: las piezas por lo que dura su escena 2 (< 6 · 6–8 · 8–10 · > 10 s), con la versión
  publicada si no es la entregada. Es la tabla que dirá si el aviso de P5 debe volverse tope: el 2026-12-11 la relación
  era débil en la mesa (−0.22) y nula en `/video-3d` (−0.02), y un tope de 8 s habría rechazado varios de los videos con
  más vistas (carreteras-capital, geotermica-zunil, kaminaljuyu). Por eso m860 dejó **avisos**: P5 avisa sobre 6 s
  estimados y desde 8 s con la voz real (la falla sigue en 12 y 13 s), y C3D24 avisa en `/video-3d` cuando antes del
  segundo 8 no pasa nada nuevo tras el evento del gancho (41.5 % frente a 38 % a los 10 s, n = 18 y 19).
- El crítico de retención revisa P7 (la pregunta de la promesa no se contesta antes de los 10 s) como mejora.

Prueba: `scripts/pruebas/retencion_10s.py`.

## La prueba A/B de la cola del cierre (2026-12-11, m861)

`scripts/cierre_ab.py` reparte los próximos videos entre la cola de hoy (2.8 s) y una corta (1.0 s, con «Sígueme en» sobre
la última oración); `cierres --usar` anota la variante en el guion y la entrega la conserva. **`rendimiento --por
cola`** compara el completado y los seguidores por 1,000 vistas de cada variante. El detalle, en
`referencias/cierres.md` §6. Mientras cada variante tenga menos de 3 piezas medidas, el reporte lo dice como hipótesis.

