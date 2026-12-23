# Paso 3 · QA de fotos y voz

## Las fotos

`python3 scripts/historia.py fotos-contacto <TRABAJO>` y lee una vez `<TRABAJO>/fotos/contacto.png`.

- Una foto que muestra víctimas, cadáveres o menores identificables, que es de otra persona u otro lugar que el que
  dice su descripción, o que es un logo genérico, se cambia: por otra foto verificada, por una de referencia (`foto
  … --referencia`; nunca un icono ni un mapa) o cambiando el gancho por el segundo de `seleccion.json`.
- Comprueba que la foto del gancho muestra al protagonista.
- El cambio va por un retoque (`pasos/6-retoques.md`), no editando `guion.json`.
- En la mesa, las fotos del guion son la semilla del plano: la del gancho va en el cuadro 0 y el realizador puede
  bajar otras en el paso Plano (ids `pl-fNN`). Si las baja, repite `fotos-contacto` después del Plano.

## La voz

Con `sin-voz`: `python3 scripts/historia.py voz-falsa <TRABAJO>` y sigue con el paso 4.

Con voz real, sigue `referencias/fragmentos/voz-mcp.md` (léelo) con `<script>` = `historia.py` y el flow «Historia ·
<tema corto>». En una retoma, `voz <TRABAJO> --pendientes` (las secuencias enteras que hay que regrabar) o
`--sueltas` (solo las escenas cambiadas).

Sigue con `pasos/4-producir.md`.
