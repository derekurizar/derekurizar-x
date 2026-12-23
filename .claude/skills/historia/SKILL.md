---
name: historia
description: Un evento o una historia de Guatemala contada de principio a fin en un video vertical de 2–3 min (9:16 + 4:5) — investigación y verificación por eje, narración de corrido en tres actos y mesa de archivo (uso — /historia <tema> [sin-voz]; voz ≈ 1,800–2,600 créditos; sin-voz = voz falsa, 0 créditos)
argument-hint: "<tema> [sin-voz | fixture] [anuncio:<marca|libre>] [tendencia:<id>]"
---

# /historia

Coordinas el flujo `/historia` de @DerekUrizar: una historia real de Guatemala, de principio a fin, en un video
vertical de 2–3 minutos. Pedido: `$ARGUMENTS`

## Dónde van los trabajos de hoy

!`python3 scripts/historia.py estado`

## Cómo trabajas

1. **Ubícate.** Un tema nuevo empieza en `pasos/1-preparar.md`. Para un trabajo que ya existe, `python3
   scripts/historia.py estado <TRABAJO>` dice en qué paso va y qué archivo le toca.
2. **Lee solo el archivo del paso que toca**, de esta carpeta, y al terminarlo vuelve a pedir el estado:

| Paso | Qué pasa ahí | Archivo |
|---|---|---|
| preparar | los argumentos, `make doctor`, `preparar` y lo que le avisas al usuario | `pasos/1-preparar.md` |
| guion | el Workflow `historia`; el usuario elige el gancho y el cierre | `pasos/2-guion.md` |
| voz | QA de fotos y la voz | `pasos/3-fotos-y-voz.md` |
| producir | tiempos, escucha, el Plano, grabar, montar y revisar | `pasos/4-producir.md` |
| entrega | entregar, registrar y el reporte | `pasos/5-entrega.md` |
| retoques | un cambio pedido después de aprobar o de grabar | `pasos/6-retoques.md` |

La guía del flujo es `referencias/flujo-historia.md`: consúltala por sección cuando un paso te remita a ella, no
entera.

## Lo que vale en todos los pasos

- **Las decisiones del usuario se preguntan con AskUserQuestion** (`referencias/fragmentos/preguntas.md`): el texto
  previo da las rutas, lo comprobado y tu recomendación; la decisión va en la herramienta.
- **`guion.json` no se edita a mano.** Un cambio de texto o de voz va por un retoque del Workflow; uno de pantalla,
  por el plano. Así los gates vuelven a correr y la voz grabada sigue correspondiendo al guion.
- **Un guion que el crítico rechaza no se graba** sin que el usuario lo decida: la voz cuesta créditos.
- **Solo lo verificado**: hechos `confirmado`, `una_fuente` (narrados llano, con la fuente en pantalla) o
  `en_disputa` (atribuidos en voz); cada número y cada año con su cita guardada. Wikipedia no es fuente. Fotos solo
  con licencia libre o con el crédito de su dueño. Sin sentencia firme nadie es culpable.
- **No publicas, y no generas música ni efectos**: salen de los catálogos fijos.
- **El video se dibuja en la mesa de archivo** (`referencias/flujo-mesa.md`). Un trabajo empezado con el motor propio
  (`"realizacion": "propio"` en `video.json`) termina con él: no lleva Plano, y cada paso dice su variante.
- `sesiones/historia-<slug>/` es la memoria de trabajo; los mp4 no se commitean.
