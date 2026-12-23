# Paso 4 · De la voz al video

## En un comando

`python3 scripts/historia.py producir <TRABAJO>` corre la cadena (tiempos → escuchar → `plano --check --hoja` →
grabar → montar → revisar, en 9:16 y luego en 4:5) y reanuda donde quedó (`referencias/fragmentos/producir.md`). Con
`sin-voz`, añade `--borrador`. Córrelo en segundo plano (`run_in_background`): el render pasa de 10 minutos.

- **Código 3**: falta el plano. Lanza el Workflow `plano` (abajo) y repite `producir`.
- **Código 1**: un paso falló; su FALLA dice qué arreglar. Arréglalo y repite.
- **Código 0**: los dos formatos están en `<TRABAJO>/salida`. Ábrelo con `open <TRABAJO>/salida/video.mp4`.

## El Plano

El guion visual es `<TRABAJO>/plano.json`: qué pieza entra con cada oración. Se escribe con la voz ya medida y antes
de grabar; no cambia el guion ni la voz y cuesta 0 créditos.

`Workflow({ name: "plano", args: { trabajo: "<TRABAJO>" } })`. Si falla con «agente no registrado», pide reiniciar
Claude Code: el plano no se relanza con `permitir_fallback`, porque un realizador sin su agente triplica el contexto.

- **`plano_listo`**: muestra al usuario `<TRABAJO>/plano.md` (la hoja de golpes). Lee `nota` (lo que el realizador
  no pudo resolver), `recursos` (si bajó fotos, repite `fotos-contacto`) y `juez` (lo que vio un espectador que solo
  leyó la hoja; lo que bloqueaba ya volvió al realizador y las mejoras que queden van al reporte).
- **`plano_pendiente`**: muestra las `fallas`. Relanza el mismo Workflow (conserva el plano y arregla lo que el gate
  marca) o, si la falla pide una decisión (no hay archivo real para un tramo, una foto de un proceso sin nombre en
  la voz), pregunta al usuario. No se graba con el gate en falla.
- **Lo que falle en pantalla se arregla en el plano**: tiempo de lectura, zona segura, tamaño, un hueco sin pieza.
  Para retocar un plano ya escrito, el mismo Workflow con `args.notas: "<lo que pidió el usuario, literal>"`.
- Con `sin-voz` corre igual sobre los tiempos de la voz falsa; si después se graba la voz real, repite `tiempos` y
  `plano <TRABAJO> --check --hoja` antes de grabar.

## Qué mirar

- **`tiempos`**: si una escena no se alinea, rehaz solo ese nodo de voz; si falla la frontera de una secuencia,
  regrábala entera o esas escenas con `voz --sueltas`.
- **`escuchar`** (con voz real): una FALLA V11 es una retoma de esa escena, una vez; si vuelve a fallar, pide al
  usuario oírla.
- **`grabar`** en la mesa corre los gates del plano, graba los tableros, arma el proyecto de HyperFrames y renderiza
  con un solo proceso. Si cambia una voz o el plano, se graba entero.
- **`revisar`**: lee una vez `revision/contacto.png` (y `contacto_4x5.png`): una pieza cortada, un texto que no se
  lee, una foto mal elegida, una mesa vacía. Se arregla con un retoque de pantalla y otro `grabar`, no acortando el
  guion.
- **Con el motor propio**: `grabar` → `montar` → `revisar`, sin Plano; lee también `revision/linea_tiempo.png`. Si
  falla V13, acorta ese texto con un retoque y repite desde `tiempos`.

Sigue con `pasos/5-entrega.md` (con `sin-voz`, solo el reporte).
