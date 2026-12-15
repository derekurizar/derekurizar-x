# /noticia-express-historia: un hecho que acaba de pasar, en 2D y en menos de un minuto

Algo acaba de pasar y hay que contarlo ya, y es de los hechos que se cuentan con personas, papeles y decisiones más que
con un lugar o un mecanismo (`/noticia-express` es 3D: sobre una **plantilla de escenario** de su tipo, hoy `sismo` y
`alerta`, o construido a medida en ≈ 90 min). Este es su hermano en
**mesa de archivo**: un video vertical **2D** (9:16 + 4:5) de **≤ 60 s**, con la información **validada**, dibujado con
el lenguaje de `/historia` (la foto, los recortes de prensa, los documentos, las fichas, el lugar, las cifras) y sin
construir ningún mundo. Del comando a la entrega en ≈ 45 min.

Lo propio vive en `scripts/express_historia.py`; la verdad de una noticia de última hora, en `scripts/express.py`
(compartida con el 3D); el dibujo, en la mesa (`referencias/flujo-mesa.md`). Entrega en
`express-historia/<fecha>-<slug>/` y registro en `memoria/express_historia.json`, con `modo: "express"`.

Decisiones del usuario (2026-12-08):

1. **Cualquier hecho verificable** de las últimas 48 h: `sismo`, `ley`, `crimen`, `desastre` y, solo en la mesa,
   `justicia`, `politica`, `accidente`, `servicio` y `otro` (`express.TIPOS_MESA`).
2. **Foto siempre en el cuadro 0** (Portada A), en cascada: la **oficial** del hecho → la de **un medio** de la lista,
   con su crédito → una **de referencia** del lugar o de la institución, con su crédito. Nunca un icono ni un mapa.
3. **Carpeta y registro propios**, con `modo: express`: en `/agenda` es un **extra**, fuera del tope de 2 videos.

De `/noticia-express` hereda sin cambios (usuario, 2026-11-30): **una sola parada** (gancho y cierre juntos), el
**mínimo para publicar** (el hecho central con 1 fuente oficial o 2 medios de grupos distintos; un detalle de una sola
fuente, atribuido; lo que puede cambiar, «Preliminar» con su hora de corte; lo que nadie sostiene no se dice), **sin
promesa** y **sin anuncio**. No es un noticiero (`/noticias` y `/semana` siguen retirados): es **un hecho**.

## Cuándo va este y cuándo el 3D

| | `/noticia-express` (3D) | `/noticia-express-historia` (2D) |
|---|---|---|
| Sale si | el hecho se verifica (con plantilla del tipo, ≈ 45 min; sin ella, a medida, ≈ 90) | el hecho se verifica y hay una foto con crédito |
| Se ve | el lugar o el mecanismo moviéndose | el archivo: foto, recortes, documentos, cifras, mapa |
| Conviene para | lo que se entiende viéndolo (un sismo, una alerta sobre un lugar) | lo que es de personas, papeles y decisiones |

Si `/noticia-express` no tiene plantilla del tipo, sale a medida en 3D (usuario, 2026-12-14); este flujo es la opción rápida (≈ 45 min) y la que toca cuando ni el lugar ni el mecanismo se entienden mejor viéndolos.

## Gates

Los datos: `python3 scripts/express.py evento <TRABAJO> --check` (NX1–NX6) y `python3 scripts/express_historia.py
fotos <TRABAJO> --check` (XH2). El guion: `python3 scripts/express_historia.py guion <TRABAJO> --check`, que corre los
propios (XH), los de `express.py` que no dependen del motor y los de `video.py` (V1–V5, V9, R1–R15 sin R10 ni la
rotación del visual, F1–F9).

| Gate | Qué exige |
|---|---|
| XH1 | **Estructura:** 4–6 escenas más un cierre de una sola pantalla (`texto` = `final`, `resumen: []`); sin `promesa`; el gancho ancla el **hecho central** |
| XH2 | **Cuadro 0:** el gancho abre con una foto de `<TRABAJO>/fotos` con su crédito, bajada como `--protagonista` (es del hecho) o `--referencia`; toda escena `foto` o `cita` usa lo que hay en el TRABAJO |
| XH3 | **Anclas:** cada escena lleva `hechos` [ids] o `cifra` {id, texto, etiqueta, fuente; `otras`} con ids publicables de `verificacion_nx.json`; lo que nadie sostiene no se dice (H37) |
| XH4 | **Rótulo:** `aviso` («Preliminar · datos a las HH:MM») cabe en el rótulo fijo (≤ 44 caracteres); la mesa lo pinta desde el cuadro 0 hasta el cierre, en su renglón sobre la barra |
| XH5 | **Sin anuncio**, nunca (dura menos de un minuto) |
| NX1–NX6 | los de `flujo-express.md` (frescura ≤ 48 h, hecho central, preliminar con `corte`, atribución, magnitud, sensibles), sin cambios |
| NX7 | 42–57 s estimados (lo mide V4 con el rango de `express.DURACION_S`); ≤ 60 s con la voz real (`tiempos`) |
| NX9 | cada caption dice «Datos a las HH:MM» |

NX8 (plantilla) y NX10 (lo dibujado en 3D) no aplican. En su lugar, **NX6 corre también sobre el plano**: lo que una
pieza escribe en pantalla (un recorte, una ficha, un rótulo) también se afirma (`plano --check`; `express.sensibles`).

- **Preliminar, en cuatro lugares**: `aviso` (el rótulo fijo), la `fuente` de la cifra («CONRED · preliminar 15:00»),
  `corte_dice` (la frase de la voz que dice la hora, una vez) y el caption.
- **Las horas son números con respaldo**: `express_historia.py datos --sumar` deja en `base/datos.json` la hora del
  hecho y la de cada corte, con su fuente, para que V2 las acepte en la pantalla y los captions. En la voz van en
  palabras.
- **Leer** siempre con `python3 scripts/express.py leer <url> --trabajo <TRABAJO>` (copia fechada en
  `TRABAJO/fuentes/`); dice «og:image: sí» cuando la nota trae foto. Redes: `flujo-express.md` § Redes.

### La foto del cuadro 0

La baja el verificador, con `python3 scripts/historia.py foto <TRABAJO> --id nx-f01 …` y ≤ 3 descargas:

1. `--de-fuente <url de la nota oficial ya leída> --protagonista`: la og:image de la institución («Foto: <institución>»).
2. `--de-fuente <url de la nota de un medio de la lista> --protagonista`: la del medio, con su crédito.
3. `--commons "File:…" --referencia --lugar "…"` (o `--de-fuente … --referencia`): el lugar o la institución, «Foto de
   referencia: …».

Nunca una captura de redes, un cuerpo, una víctima ni un menor. La sesión mira la foto **antes** de la parada. Si
ninguna sirve, el Workflow devuelve `no_verificado` con XH2: sin foto no hay video (decisión 2).

## La corrida

| # | Paso | Comando |
|---|---|---|
| 1 | Preparar y anotar el hecho (arranca el reloj) | `express_historia.py preparar <slug> --tema "…" --musica-tema <tema>` · `express.py evento <TRABAJO> --tipo … --que … --cuando … --donde …` |
| 2 | Verificación: dos investigadores en paralelo (oficial · prensa) y un verificador, que baja la foto; sin el mínimo o sin foto, **no hay video** (`no_verificado`) | Workflow `express_historia` |
| 3 | Guion: el guionista (modo express) escribe la noticia anclada; `guion --check` en 0. Si no alcanza, `sin_material` | Workflow `express_historia` |
| 4 | En paralelo: 5 ganchos sobre el mismo cuadro 0 (g1 = la escena 1), 5 cierres probados y el crítico (una pasada, arreglos probados); lo que bloquea vuelve al guionista una vez | Workflow `express_historia` |
| 5 | **La única parada:** el usuario elige gancho y cierre (`elegir_gancho_y_cierre`) | reanudar con los args de `reanudar` → `listo_para_voz` |
| 6 | Voz (El Faraon 4, ≈ 700–800 créditos) | `referencias/fragmentos/voz-mcp.md` con `express_historia.py` |
| 7 | Tiempos, **Plano** (la mesa: `video-realizador`), render 9:16 y 4:5 y montaje | `express_historia.py producir <TRABAJO>` (código 3 → Workflow `plano` → repetir) |
| 8 | Entrega, memoria, costo y validación | `express_historia.py entregar` · `memoria.py --express-historia` · `costo.py --registrar --flujo express_historia` · `make validate` |

`express.py reloj <TRABAJO>` dice los minutos desde el paso 1; la meta es ≤ 45. El Workflow se prueba sin red con
`scripts/pruebas/express_historia_workflow.py` y los gates con `scripts/pruebas/express_historia.py`; `make
express-historia-fixture` corre la maqueta (un hecho sintético) hasta la entrega de prueba.

## Estructura del video

4–6 escenas y el cierre, ≈ 650–780 caracteres de voz, sin promesa: (1) **gancho**: qué pasó, dónde y cuándo en una
oración de ≤ 6 s, sobre la foto, sin alarma; (2) **lo que se sabe**, con lo preliminar y su corte; (3) **por qué pasa o
qué cambia**; (4) **qué sigue o qué hacer**, según la autoridad; (5) **cierre** con la consecuencia para quien mira.
Escenas del guion: `gancho`, `golpe`, `foto` y `cita`; lo que se ve con cada oración lo decide el plano. Guía del
guionista: `referencias/roles/historia-guionista/express.md`; del crítico:
`referencias/roles/video-critico/express-historia.md`.

En la mesa, una noticia tiene de dónde sacar archivo real: **cada nota leída puede ser un recorte** (el digesto del
realizador trae su titular), el comunicado o el acuerdo es un **documento**, la institución y las personas son
**fichas**, el lugar va en el **mapa** y cada cifra entra con su **fuente**. MV5 pide ≥ 4 tipos de pieza y ≥ 35 % de
archivo real: con un hecho verificado en dos fuentes, alcanza.

## Lo que queda fuera de esta versión

`actualiza:<slug>` (rehacer el video cuando cambia una cifra preliminar): hoy se corrige con `datos --sumar
--refrescar`, `aplicar` y regrabando la escena. La versión B del gancho no existe en la mesa.
