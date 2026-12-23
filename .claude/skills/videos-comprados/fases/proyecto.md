# El proyecto: alta y propuesta

## Alta (`nuevo`)

1. Reúne lo que falte de la llamada en `videos-comprados/plantillas/brief.md`: cliente, quién aprueba, nombre y definición del
   proyecto, objetivo, público, dónde se usa, marca, lo que no debe salir y **la lista de videos** (tema, minutos, formatos,
   voz). Lo que el usuario ya dijo no se vuelve a preguntar. Pregunta con AskUserQuestion solo lo que tiene opciones
   (formatos, urgencia); lo demás, en un mensaje, todo junto.
2. Crea y agrega:
   ```bash
   python3 scripts/comprados.py nuevo "Cliente" <slug> --nombre "…" --definicion "…" --objetivo "…" --publico "…" --uso "…" --aprueba "…"
   python3 scripts/comprados.py video <slug> <slug-del-video> --duracion <s> --formato 16:9,9:16|por-definir --titulo "…" --tema "…"
   python3 scripts/comprados.py definir <slug> marca.primario=#1F4E79 marca.cierre="…" "no_debe_salir=…; …" "direccion=cómo debe sonar y abrir el guion"
   ```
3. Llena el `brief.md` del proyecto con la llamada.

Los slugs, sin nada confidencial: salen en las rutas.

## Propuesta

- `python3 scripts/comprados.py cotizar <proyecto> [--extra ID[:N][@VIDEO]] [--urgente] [--descuento Q]`. Cada video paga su tramo y se
  suman. Un descuento lo decide el usuario: nunca lo ofrezcas tú.
- Mira **todas** las páginas de `01-propuesta/png/` antes de enseñarla: nombres, montos, minutos, formatos, fechas.
- Si cambia un video o el precio, se cotiza otra vez (v2 con el mismo número).
- Aceptada por escrito y con el anticipo: `avanzar <proyecto> --pago anticipo` y `avanzar <proyecto> --aprobar`.

Después de aceptar, un video más u otra duración es una cotización nueva.
