# `producir`: de la voz al video, en un comando

Vale para todos los flujos de video. Con la voz ya descargada (`referencias/fragmentos/voz-mcp.md`):

```
python3 scripts/<script> producir <TRABAJO>
```

(`<script>` = `video.py`, `historia.py`, `explica.py`, `sabias.py`, `congreso.py`, `video3d.py` o `youtube.py`; todos
lo reenvían a `scripts/producir.py`.) Corre la cadena del TRABAJO, se detiene en la primera falla diciendo en qué paso
y, al repetirlo, **reanuda ahí**: no rehace lo que ya terminó con esta voz, este guion y este plano.

| TRABAJO | Cadena |
|---|---|
| mesa de archivo (`"realizacion": "mesa"`) | `tiempos` → `escuchar` → `plano --check --hoja` → `grabar` → `montar` → `revisar` → lo mismo en 4:5 |
| motor propio (trabajos viejos) | lo mismo sin `plano` |
| `/video-3d` | `tiempos` → `escuchar` → `render` → `montar` → `revisar` (las tiras de movimiento en `revision/`: se leen antes de entregar) |
| `/youtube-long` | `armar` → `plano --check --hoja` → `grabar` → `proyecto` → `revisar`; y con `--render`: `audio` → `render` → `montar` |

## El ciclo

1. `producir <TRABAJO>`.
2. **Código 3 = pausa por el plano**: el trabajo va en mesa y todavía no tiene `plano.json`. Lanza el Workflow que el
   mensaje indica (`plano` con `{trabajo}`; en el largo, `youtube` con `desde: "plano"`), muestra al usuario
   `<TRABAJO>/plano.md` y lo que dijo el juez del plano, y repite `producir`: sigue en `plano --check`.
3. **Código 1 = un paso falló**: lee su salida (la `FALLA` del gate dice qué arreglar: una retoma de voz, el plano, el
   guion con un retoque), arréglalo y repite `producir`. Lo que falle en pantalla se arregla en el plano, nunca en el
   guion ni en la voz.
4. **Código 0**: están el 9:16 y el 4:5 en `<TRABAJO>/salida`. Lee **una vez** la hoja de contacto de `revisar` y
   sigue con `entregar`. En el largo, tras el primer `producir` mira las hojas y corre `producir --render`.

## Banderas

- `--pasos`: lista la cadena de ese TRABAJO y sale.
- `--hasta PASO` / `--desde PASO`: acotan (`--hasta plano` para parar antes de grabar).
- `--todo`: rehace todo aunque conste hecho.
- `--sin-escucha`: salta `escuchar` (V11).
- `--borrador`: maquetas y `sin-voz`: usa el borrador del plano y no se detiene a esperar al realizador.
- `--solo N`: pasa `--solo N` a `grabar` (motor propio).
- `--entregar` (m592; **solo `/video-3d`**): con la cadena completa sigue con la entrega, que antes eran cuatro comandos
  a mano: `video3d.py entregar` → `memoria.py --video3d <entrega>` → `costo.py --registrar --pieza video3d-<slug> --flujo
  video3d --trabajo <TRABAJO> --entrega <entrega>` → `validate.py`. Se detiene en el primero que falle (código 1) y, al
  repetirlo, vuelve a correr los cuatro (cada uno reemplaza lo suyo). **Nunca** en una maqueta, en smoke ni con voz
  falsa: ahí no corre nada y sale 1 (regla de oro 7). En los demás flujos es uso incorrecto (código 2).

El estado queda en `<TRABAJO>/producir.json` (por paso: si terminó bien y la huella de la voz, el guion y el plano que
usó). Si cambia la voz o el guion, rehace desde `tiempos`; si cambia el plano, desde `plano`.

En `/video-3d` el paso `render` depende de lo que de verdad entra al render, **`maqueta.json`** (m576): si `tiempos` se
repite y deja la misma maqueta (un caption retocado solo cambia `guion.json`), el render ya hecho vale y no se repite
(«ya hecho con esta maqueta»); `montar` sí. `--desde render` y `--todo` lo fuerzan, y aun así lo ya grabado con lo
mismo sale de la caché (`render3d/<formato>/tramos/`): cada tramo por su huella y cada formato por las suyas, de modo
que si falló el 4:5, repetir no rehace el 9:16.

`<TRABAJO>/producir.log` (m590) guarda una línea JSON por paso corrido de verdad (`paso`, `inicio`, `fin`, `segundos`,
`codigo`), también los de la entrega y los que después se rehicieron: `costo.py --registrar` los suma a los minutos
activos de la pieza (`minutos_producir`), que es con lo que `/agenda` planifica.

Los pasos sueltos (`tiempos`, `grabar`, `montar`, `revisar`…) siguen existiendo: sirven para diagnosticar el paso que
falló o para rehacer solo uno.
