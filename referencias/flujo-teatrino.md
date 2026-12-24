# Flujo `/teatrino`: telones 2D y un objeto 3D

Un modo de la familia `/video-3d` con motor propio (usuario, 2026-12-24; decisiones en `referencias/historial.md`). Un
video vertical de **30–45 s** (9:16 + 4:5) donde **un solo objeto con volumen** carga la historia sobre **telones planos
de papel**: la cámara lo recorre, de él cuelga su etiqueta y sobre él se apoyan los instrumentos que hacen ver cada
cifra. El primer formato es **«¿Sabías que…?»**: un dato verificado de Guatemala que tiene un objeto real (un satélite,
una moneda, un instrumento, una pieza). Comando: `.claude/commands/teatrino.md`.

## Qué lo distingue

| | Mesa de archivo | `/video-3d` | `/teatrino` |
|---|---|---|---|
| Mundo | piezas 2D sobre una mesa | maqueta 3D entera | telones 2D que solo se trasladan y escalan (paralaje) |
| Lo que tiene volumen | miniaturas (≤ 2, quietas) | todo | UN objeto, que es el protagonista |
| Cámara | quieta | vuela por el mundo | libre alrededor del objeto; cada movimiento nace en una frase |
| Capa 2D | la de la mesa | titular, cifra, subtítulos, cierre | **la misma de `/video-3d`**, sin cambios |

El paralaje es el oficio del modo: un telón lejano casi no se mueve y uno cercano se mueve como el objeto. Nada 2D se
ve nunca en perspectiva. Si el objeto cruza por detrás de un titular, el motor pone un velo solo.

## La cadena (la orquesta la sesión; sin Workflow)

1. **El dato**: un dato entregado de `/dato` (una pista corre `/dato` primero).
2. **`teatrino.py preparar <dato>`** → `sesiones/video3d-<slug>/` con `modo` y `motor` «teatrino» en `video3d.json` y
   las cifras verificadas del dato en `base/datos.json`.
3. **El objeto y su ficha verificada.** Se elige el objeto que cuenta el dato (del catálogo, o se pide al
   constructor). Lo que se va a dibujar **se verifica como una cifra**: cada rasgo reconocible del objeto (su forma, de
   qué está hecho, lo que lleva por fuera), su nombre y, si el mundo es un lugar, que el objeto estuvo ahí. Un
   verificador lo deja en `verificacion_objeto.json` (hechos con su estado, fuente y cita; `historia.py leer` y
   `hechos --check --eje objeto --sin-fotos`) y la sesión escribe `<TRABAJO>/objeto.json`:
   `{"id": "<catálogo>", "nombre": "…", "rasgos": {"<rasgo>": {"respaldo": ["<id>"]}}, "mundos": {"<mundo>":
   {"respaldo": ["<id>"]}}}`. Un rasgo opcional sin respaldo no se dibuja (`objeto.sin`); uno obligatorio sin respaldo
   pide otro objeto. Sin lugar verificado, el objeto va en `estudio`.
4. **Ganchos**: el director escribe 5 (`ganchos.json`, TG1–TG3), el crítico recomienda y **el usuario elige** (o dicta
   el suyo): `teatrino.py ganchos <TRABAJO> --usar <id> --por usuario --recomendado <id>`.
5. **Guion visual**: el director escribe `teatro.json`; `teatrino.py teatro <TRABAJO> --check --hoja` (TT0–TT9) deja la
   hoja (un cuadro por toma, en los dos formatos) y `locucion.json`.
6. **Crítica** (≤ 2 pasadas, 0 créditos) y **cierres**: 5 (`cierres.json`, TG4); el usuario elige con la hoja a la
   vista; `teatrino.py cierres <TRABAJO> --usar <id> --por usuario` lo pone en la última toma.
7. **Voz** (`referencias/fragmentos/voz-mcp.md`, con `teatrino.py` como script) o `voz-falsa`.
8. **`teatrino.py producir <TRABAJO>`**: `tiempos` → los gates con la voz grabada → render 9:16 y 4:5 (un proceso) →
   `montar`. **`entregar`** → `videos3d/<fecha>-<slug>/`; `memoria.py --video3d`, costo y `make validate`.

## `teatro.json` (versión 1)

El guion visual y la única fuente de verdad del video. La plantilla sale en `teatrino.py digesto <TRABAJO>` y las
reglas, en **`teatrino.py reglas`** (TT0–TT9: es la única tabla; aquí no se repite). Lo esencial:

- `objeto: {id, sin}` y `tomas[]`. **Las frases `dice`, seguidas, son la narración**: no hay otra voz que esa.
- Una toma: `dice`, `respaldo` (ids verificados), `mundo` (se hereda), `acto` (abre un tramo de la barra),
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

La música es la del tema (`preparar --musica-tema`) o la de la paleta. Los efectos salen de la ficha de cada papel e
instrumento (`sfx`), más la salida del objeto en el gancho y el clic de «Siguiendo» en el cierre: solo ids de
`design/sfx/catalogo.json`. «Sígueme» a mitad, solo desde 45 s. La entrega es de la familia `/video-3d`: `video.mp4`,
`video_4x5.mp4`, portadas (el objeto ya entero con el titular del gancho), `subtitulos.srt`, `caption.md`,
`fuentes.md` (cada cifra, cada hecho y cada rasgo con su fuente), `teatro.json`, `objeto.json` y un `guion.json` de
`tipo: "video3d"` con `modo` y `motor` «teatrino» y su `objeto`. No lleva anuncio (menos de 60 s).

## Pruebas

`make teatrino-fixture` corre el satélite de `sesiones/_fixture_teatrino/` (datos de mentira, rotulados) por toda la
cadena con voz falsa (≈ 2 min). `scripts/pruebas/teatrino.py` trae un negativo por regla. Lo que queda fuera de este
primer formato: «¿Por qué…?» con un objeto símbolo (60–75 s), pedir un teatrino desde `/sabias` o `/explica`, y el
tipo en `/agenda`.
