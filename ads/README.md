# ads — los anunciantes

Un folder por compañía (`ads/<id>/`, el id en minúsculas, sin tildes y con guiones). Lo usa `scripts/anuncio.py`, así
que `/inyectar-anuncio <video> anuncio:<id>` ya encuentra todo aquí. Guía: `referencias/flujo-anuncio.md`.

| Archivo | Qué es |
|---|---|
| `empresa.md` | La compañía: qué es, a quién le habla, qué quiere que se sepa, lo que no se dice, web, contacto y el trato |
| `marca.json` | El anuncio: `nombre`, `frase` (≤ 12 palabras), `donde`, `logo`, `plantilla`, `duracion_s`, `voz`, `aprobada` |
| `logo.*` | Archivo local (svg, png, jpg, webp) |
| `voz.mp3` | La frase leída por la voz; se graba una vez por marca (`referencias/fragmentos/voz-mcp.md`) |

Alta de un anunciante:

```sh
python3 scripts/anuncio.py marca nueva <id> --nombre "…" --frase "…" --donde "…" --logo ruta/al/logo.png
python3 scripts/anuncio.py previa <id> [--plantilla mesa|pantalla|clasificado|patrocinio]   # hojas en sesiones/_anuncios/<id>/
python3 scripts/anuncio.py marca aprobar <id> --por usuario                                  # con el visto bueno
```

Una marca sin aprobar no entra a ningún video. `ejemplo/` es la maqueta de las pruebas.
