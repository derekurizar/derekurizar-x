# Flujo `/teatrino`: telones 2D y un objeto 3D

Un modo de la familia `/video-3d` con motor propio (usuario, 2026-12-24; decisiones en `referencias/historial.md`). Un
video vertical de **60–90 s** (9:16 + 4:5) que **abre con «¿Sabías que…?» y después explica**: abre una pregunta, la
contesta por pasos y la paga. Se cuenta con **telones planos de papel y objetos con volumen, uno por escena**: la
cámara recorre el objeto, de él cuelga su etiqueta, sobre él se apoyan los instrumentos que hacen ver cada cifra, y
cuando cambia el tema **hay corte** a otra escena. Comando: `.claude/commands/teatrino.md`.

## Qué lo distingue

| | Mesa de archivo | `/video-3d` | `/teatrino` |
|---|---|---|---|
| Mundo | piezas 2D sobre una mesa | maqueta 3D entera | telones 2D que solo se trasladan y escalan (paralaje) |
| Lo que tiene volumen | miniaturas (≤ 2, quietas) | todo | UN objeto por toma; cambia con la escena (≤ 4 por video) |
| Cámara | quieta | vuela por el mundo | libre alrededor del objeto; cada movimiento nace en una frase; entre escenas, corte |
| Capa 2D | la de la mesa | titular, cifra, subtítulos, cierre | **la misma de `/video-3d`**, sin cambios |

El paralaje es el oficio del modo: un telón lejano casi no se mueve y uno cercano se mueve como el objeto. Nada 2D se
ve nunca en perspectiva. Si el objeto cruza por detrás de un titular, el motor pone un velo solo.

## La cadena (la orquesta la sesión; sin Workflow)

1. **El dato**: un dato entregado de `/dato` (una pista corre `/dato` primero).
2. **`teatrino.py preparar <dato>`** → `sesiones/video3d-<slug>/` con `modo` y `motor` «teatrino» en `video3d.json` y
   las cifras verificadas del dato en `base/datos.json`.
3. **Los objetos y su ficha verificada.** Se eligen las escenas y el objeto de cada una (del catálogo, o se piden al
   constructor). Lo que se va a dibujar **se verifica como una cifra**: cada rasgo reconocible del objeto (su forma, de
   qué está hecho, lo que lleva por fuera), su nombre y, si el mundo es un lugar, que el objeto estuvo ahí. Un
   verificador lo deja en `verificacion_objeto.json` (hechos con su estado, fuente y cita; `historia.py leer` y
   `hechos --check --eje objeto --sin-fotos`) y la sesión escribe `<TRABAJO>/objeto.json`:
   `{"objetos": {"<id>": {"nombre": "…", "rasgos": {"<rasgo>": {"respaldo": ["<id>"]}}}}, "mundos": {"<mundo>":
   {"respaldo": ["<id>"]}}}`. Un rasgo opcional sin respaldo no se dibuja (`objeto.sin`); uno obligatorio sin respaldo
   pide otro objeto. Sin lugar verificado, el objeto va en `estudio`.
4. **Ganchos y plan de escenas**: el director escribe 5 ganchos, todos con «¿Sabías que…» y cada uno por otro lado
   de la historia (`ganchos.json`, TG1–TG3), y el plan de escenas con sus briefs; el crítico recomienda y **el usuario
   elige** (o dicta el suyo): `teatrino.py ganchos <TRABAJO> --usar <id> --por usuario --recomendado <id>`.
5. **Guion visual**: el director escribe `teatro.json`; `teatrino.py teatro <TRABAJO> --check --hoja` (TT0–TT11) deja la
   hoja (un cuadro por toma, en los dos formatos) y `locucion.json`.
6. **Crítica** (≤ 2 pasadas, 0 créditos; sus cambios probados entran con `teatrino.py aplicar <TRABAJO> --cambios
   <TRABAJO>/critica.json [--menos N]`) y **cierres**: 5 (`cierres.json`, TG4); el usuario elige con la hoja a la
   vista; `teatrino.py cierres <TRABAJO> --usar <id> --por usuario` lo pone en la última toma.
7. **Voz** (`referencias/fragmentos/voz-mcp.md`, con `teatrino.py` como script) o `voz-falsa`.
8. **`teatrino.py producir <TRABAJO>`**: `tiempos` → los gates con la voz grabada → render 9:16 y 4:5 (un proceso) →
   `montar`. **`entregar`** → `videos3d/<fecha>-<slug>/`; `memoria.py --video3d`, costo y `make validate`.

## `teatro.json` (versión 1)

El guion visual y la única fuente de verdad del video. La plantilla sale en `teatrino.py digesto <TRABAJO>` y las
reglas, en **`teatrino.py reglas`** (TT0–TT11: es la única tabla; aquí no se repite). Lo esencial:

- `objeto: {id, sin}` (el del cuadro 0) y `tomas[]`. **Las frases `dice`, seguidas, son la narración**.
- **Escenas**: una toma con otro `mundo` u otro `objeto` (un id del catálogo) abre escena con un **corte**: la cámara
  aparece en su pose y nada de la escena anterior lo cruza. Se heredan hasta el siguiente cambio.
- **Explica**: `pregunta: {toma}` (la que abre la pregunta, en los primeros 15 s) y `pago: {toma}` (la que la contesta).
- Una toma: `dice`, `respaldo` (ids verificados), `mundo` y `objeto` (se heredan), `acto` (abre un tramo de la barra),
  `camara {de, a, espera, mov}` (poses del objeto por su nombre), `accion` (`girar` con `grados`, o una acción de su
  ficha), `papeles[]`, `instrumentos[]`, `titular {texto}`, `cifra {valor, rotulo, fuente, respaldo}` y `cierre: true`
  en la última.
- Un papel, un instrumento, un titular o una cifra entran al empezar su toma (o cuando la cámara llega) y se van con
  ella; con `dice` entran en esa palabra de la frase y con `dura` (`mundo`, `siempre` o N tomas) se quedan.
- Las cifras de `dice` van en dígitos: la voz las pasa a palabras. Un dígito suelto en un nombre lleva su género
  (`Quetzal-{1:m}`).
- `bucle: true`: el último cuadro es el primero (TT9). `aviso` («Maqueta · no a escala», ≤ 28 caracteres) va junto al
  handle cuando un color o una proporción del objeto no consta en ninguna fuente.

## La biblioteca

`design/teatrino/catalogo.json` es lo único que el motor dibuja; lo escribe solo `teatrino_objeto.py registrar`.

- **Objetos**: su ficha trae los `rasgos` (lo que hay que verificar), las `poses` con su `que` (`a_sangre` abre el
  cuadro 0; `diminuto` pide aro), las `anclas` y las `acciones`. Las poses son datos: los gates saben dónde cae el
  objeto en cada una (`teatrino_geo.py`).
- **Mundos**: telones; cada uno dice qué lugar `afirma`. `estudio` no afirma ninguno.
- **Papeles**: `etiqueta` (el nombre de un objeto real va aquí, nunca pintado sobre él).
- **Instrumentos**: `regla` (una medida), `aro` (dónde está cuando queda diminuto), `casillas` (una lista: una por
  cosa, en su palabra) y `sello` (un año o una palabra corta). Una cifra en pantalla va siempre con uno.

Lo que falte lo escribe el `maqueta-constructor` con `referencias/roles/maqueta-constructor/teatrino.md` y pasa por
su banco (`teatrino_objeto.py check`: lint, ficha, pureza, quietud, limpieza, cada pose medida por su silueta y las
hojas). La calidad del objeto es lo que más pesa en el video: su hoja y su silueta se miran antes de la voz.

## Sonido y entrega

La música es una sola en todos: la pista `teatrino`, más presente (`MUSICA_VOLUMEN`). Los efectos salen de la ficha de cada papel e
instrumento (`sfx`), más la salida de cámara si el video abre a sangre, uno por corte de escena y el clic de
«Siguiendo» en el cierre: solo ids de `design/sfx/catalogo.json`. Lleva «Sígueme» a mitad. La entrega es de la familia `/video-3d`: `video.mp4`,
`video_4x5.mp4`, portadas (el objeto ya entero con el titular del gancho), `subtitulos.srt`, `caption.md`,
`fuentes.md` (cada cifra, cada hecho y cada rasgo con su fuente), `teatro.json`, `objeto.json` y un `guion.json` de
`tipo: "video3d"` con `modo` y `motor` «teatrino» y sus objetos. Sin anuncio por ahora (`flujo-anuncio.md` no lo conoce).

## Pruebas

`make teatrino-fixture` corre el satélite de `sesiones/_fixture_teatrino/` (datos de mentira, rotulados) por toda la
cadena con voz falsa (tres escenas, dos objetos; ≈ 4 min). `scripts/pruebas/teatrino.py` trae un negativo por regla.
Queda fuera: pedir un teatrino desde `/sabias` o `/explica`, y el tipo en `/agenda`.
