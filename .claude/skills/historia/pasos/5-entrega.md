# Paso 5 · Entrega y reporte

## Entregar (salvo con `sin-voz`)

1. `python3 scripts/historia.py entregar <TRABAJO>` → `historias/<fecha>-<slug>/` (`video.mp4`, `video_4x5.mp4`,
   `caption.md`, `subtitulos.srt`, portadas, `fuentes.md`, `cronologia.md` y el `guion.json` de entrega).
2. `python3 scripts/memoria.py --historia historias/<fecha>-<slug>` (`--estado incompleto` si el crítico no aprobó y
   el usuario decidió seguir).
3. `python3 scripts/costo.py --registrar --pieza <id o slug> --flujo historia --run <las corridas wf_… de esta
   pieza> --entrega <carpeta de entrega>`.
4. `make validate` (exit 0).

## El reporte

- La ruta del video (9:16 y 4:5), la duración, la paleta y la música.
- El encuadre (pregunta, arco, los tres actos, los hilos) y, por escena: acto, tipo, lo que muestra y su foto (origen
  y licencia).
- El plano: mesas, piezas, cuántas son archivo real, lo que bajó el realizador y su `nota`.
- La narración: palabras, «según» en voz y con qué fuentes, hilos pagados y los que quedaron fuera, secuencias.
- Hechos confirmados, de una fuente, en disputa y descartados por eje; casos y su estado si es de justicia.
- El gancho elegido y el segundo; los puntajes del crítico, las vueltas y las mejoras no aplicadas.
- Las animaciones reutilizadas o creadas.
- Los créditos de voz (`audio/creditos.json`), la escucha y los avisos de los gates.
- La carpeta de entrega y el registro en `memoria/historias.json`.
- **Mejoras al framework**, siempre el último punto («ninguna» si no hubo): sigue
  `referencias/fragmentos/mejoras.md` con `"flujo": "historia"`. Un arreglo del crítico que el gate rechazó
  (`arreglos_rechazados`) también cuenta.
