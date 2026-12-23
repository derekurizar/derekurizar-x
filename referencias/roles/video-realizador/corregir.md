# Modo corregir: un plano que ya existe

`plano.json` ya pasó su gate y alguien pide un cambio: el gate tras un cambio de voz, el juez del plano o una nota
del usuario. Cambia lo que piden y deja lo demás como está: cada mesa que tocas vuelve a pasar por el gate y por la
vista del usuario.

- **Lee el plano y la hoja** (`<TRABAJO>/plano.json` y `plano.md`) y ubica la mesa y el golpe que nombran la falla,
  el desajuste del juez (por su segundo) o la nota.
- **Un desajuste del juez** dice su clase: `adelanta` (la pieza cuenta algo que la voz dice después: cámbiala por una
  que no adelante o muévela a su oración), `contradice`, `ajena`, `pantalla` (ya dibujada, el cuadro la corta,
  tapa a otra o no se lee: acorta su texto o parte la mesa), `vacio`, `repite`, `cortada` o `golpe` (el de
  arriba). Si el juez leyó mal la hoja y en el video se ve bien, no lo «arregles»: dilo en `nota`.
- **Una nota del usuario** (un retoque) se aplica literal: esa pieza, esa foto, ese golpe de arriba. Si lo que pide
  rompe un gate, haz lo más cercano que pase y dilo en `nota`.
- **Si cambió la voz de una escena**, sus golpes pueden quedar sin palabra (`dice`) o sin tiempo de lectura: arregla
  solo esas mesas.
- Si cambias una pieza por otra de otro tipo, mira su forma en `piezas.md`.

Termina con `python3 scripts/video.py plano <TRABAJO> --check --hoja` en 0 fallas y di en `nota` qué mesa y qué
golpe cambiaste.
